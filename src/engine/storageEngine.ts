/**
 * Football Manager 2026/27: Permanent Storage & Save Management Engine
 * 
 * Solves critical data loss issues:
 * 1. Primary IndexedDB Storage: Eliminates 5MB LocalStorage quota limit (Game state is ~7.2MB).
 * 2. 3-Generation Rolling Backups: current_career -> backup_previous -> backup_old.
 * 3. Migration pipeline: Never deletes multi-season progress or clears saves on update.
 * 4. Legacy Key Harvester: Automatically finds and upgrades old v1-v5 LocalStorage saves.
 * 5. Concurrency protection & write queue to prevent race condition overwrites.
 * 6. File Export & Import for manual physical backups.
 */

import {
  GameWorldState,
  Club,
  Player,
  LeagueKey,
  StandingsRow,
  DEFAULT_DIFFICULTY_SETTINGS,
  DifficultySettings,
  GameSettings,
  DEFAULT_GAME_SETTINGS
} from '../types/game';
import { ALL_CLUBS, ENABLE_J_LEAGUE } from '../data/clubsData';
import { J1_20_CLUBS, J2_20_CLUBS, J3_20_CLUBS } from '../data/jLeagueData';
import { ALL_EUROPEAN_2ND_DIVISION_CLUBS } from '../data/europeanSecondDivisionClubs';
import { ALL_NEW_4_LEAGUES_CLUBS } from '../data/europeanNewLeaguesData';
import { FREE_AGENT_SUPERSTARS } from '../data/freeAgentsData';
import { calculatePlayerPositionProficiency } from '../data/playerPositionsHelper';
import { buildCompletePlayersRegistry, populateClubsWithDefaultSquads, getDefaultTacticsForClub } from '../data/squadPopulator';
import { generateRandomYouthAcademy } from '../data/youthGenerator';
import { REPAIR_SAVE_DATA_INTEGRITY, extractNameMatchTokens } from './dataValidator';
import { rebuildStandingsFromMatchResults, determineMatchOutcome, validateAndRepairSeasonSchedule } from './dateEngine';
import { initializePlayerSkills } from './skillEngine';
import { normalizeAllPlayerMarketValues, syncPlayerGkAttributes } from './valuationEngine';
import { rebalanceExistingSaveClubBudgets } from './clubBudgetEngine';
import { ensureSmartphoneState } from './smartphoneEngine';
import { generatePreSeasonInvitations } from './preSeasonEngine';
import { GROUP_B_TOURNAMENT_CLUBS, resolveEuropeanParticipantIds } from '../data/europeanCompetitionClubs2026';
import { injectGroupBRostersIntoRegistry } from '../data/europeanGroupBRosters2026';
import { ensureNationalWorldState } from './nationalTeamEngine';
import { ensurePlayerStaminaProfile, normalizeCompatiblePlaystyle } from '../data/realPlayersDatabase';
import { getSavedLanguage } from '../i18n/translations';

import { deduplicateClubShirtNumbers } from '../data/official2026_27RosterPatch';

export const CURRENT_SCHEMA_VERSION = 13;
export const CURRENT_ROSTER_DATA_VERSION = '2026_27_V10_VERIFIED_2026_12';
export const APP_CODE_VERSION = '2026.2.6';
export const DB_NAME = 'FootballManager2026_CareerDB';
export const DB_VERSION = 1;
export const STORE_NAME = 'career_saves';

export const PRIMARY_SLOT_ID = 'current_career';
export const BACKUP_PREV_SLOT_ID = 'backup_previous';
export const BACKUP_OLD_SLOT_ID = 'backup_old';
export const BACKUP_PRE_RESET_SLOT_ID = 'backup_pre_reset';
export const BACKUP_PRE_MIGRATION_SLOT_ID = 'backup_pre_migration';

export const LEGACY_STORAGE_KEYS = [
  'fm26_career_save_v5_pure_europe',
  'fm26_career_save_v5',
  'fm26_career_save_v4',
  'fm26_career_save_v3',
  'fm26_career_save_v2',
  'fm26_career_save_v1',
  'fm26_career_save',
  'fm26_save'
];

export interface SaveMetadata {
  managerName: string;
  managerAge: number;
  managerNationality: string;
  clubId: string | null;
  clubName: string;
  currentDate: string;
  season: string;
  transferBudget: number;
  careerTrophies: number;
}

export interface SaveEnvelope {
  id: string; // Slot ID
  schemaVersion: number;
  rosterDataVersion?: string;
  appVersion: string;
  savedAt: string; // ISO string
  checksum: number;
  state: GameWorldState;
  metadata: SaveMetadata;
}

// In-memory fallback for environments without IndexedDB (e.g., node test runner)
const inMemoryStore: Record<string, SaveEnvelope> = {};

/**
 * Fast 32-bit FNV-1a checksum for integrity validation
 */
export function computeStateChecksum(state: GameWorldState): number {
  const str = `${state.manager?.name || ''}:${state.userClubId || ''}:${state.currentDate}:${state.season}:${Object.keys(state.clubs || {}).length}`;
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Validates integrity of GameWorldState structure
 */
export function validateStateIntegrity(state: any): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!state || typeof state !== 'object') {
    return { isValid: false, errors: ['セーブデータが空かオブジェクトではありません'] };
  }

  if (!state.manager || typeof state.manager !== 'object' || !state.manager.name) {
    errors.push('監督プロフィール情報が欠損しています');
  }

  if (!state.currentDate || typeof state.currentDate !== 'string') {
    errors.push('ゲーム内進行日付が欠損しています');
  }

  if (!state.clubs || typeof state.clubs !== 'object' || Object.keys(state.clubs).length < 20) {
    errors.push('登録クラブデータが不足または破損しています');
  }

  if (!state.players || typeof state.players !== 'object' || Object.keys(state.players).length < 100) {
    errors.push('登録選手データが不足または破損しています');
  }

  if (!state.standings || typeof state.standings !== 'object') {
    errors.push('リーグ順位表データが破損しています');
  }

  if (!Array.isArray(state.fixtures)) {
    errors.push('試合日程データが破損しています');
  }

  return { isValid: errors.length === 0, errors };
}

/**
 * Extracts metadata for easy listing / inspection
 */
export function extractMetadata(state: GameWorldState): SaveMetadata {
  const userClub = state.userClubId && state.clubs ? state.clubs[state.userClubId] : null;
  return {
    managerName: state.manager?.name || '未設定',
    managerAge: state.manager?.age || 45,
    managerNationality: state.manager?.nationality || '日本',
    clubId: state.userClubId || null,
    clubName: userClub?.name || (state.userClubId ? state.userClubId : '無所属'),
    currentDate: state.currentDate || '2026-07-01',
    season: state.season || '2026/27',
    transferBudget: userClub?.transferBudget || 0,
    careerTrophies: state.manager?.careerTrophies || 0
  };
}

/**
 * Open IndexedDB database with error handling
 */
function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB is not supported in this environment'));
    }

    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('IndexedDB open timed out'));
      }
    }, 3000);

    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onblocked = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error('IndexedDB open blocked by another connection'));
        }
      };

      request.onsuccess = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(request.result);
        } else {
          try {
            request.result.close();
          } catch {
            // ignore
          }
        }
      };
      request.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(request.error || new Error('Failed to open IndexedDB'));
        }
      };
    } catch (err) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err instanceof Error ? err : new Error('Failed to invoke IndexedDB open'));
      }
    }
  });
}

/**
 * Low-level write to IndexedDB
 */
async function writeEnvelopeToIDB(envelope: SaveEnvelope): Promise<void> {
  try {
    const db = await openIDB();
    return await new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { db.close(); } catch {}
          reject(new Error('IDB write timed out'));
        }
      }, 3000);

      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(envelope);

      req.onsuccess = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve();
        }
      };
      req.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(req.error || new Error('IDB put failed'));
        }
      };
      tx.oncomplete = () => { try { db.close(); } catch {} };
      tx.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(tx.error || new Error('IDB transaction failed'));
        }
      };
    });
  } catch (err) {
    // Fallback to in-memory store
    inMemoryStore[envelope.id] = envelope;
  }
}

/**
 * Low-level read from IndexedDB
 */
async function readEnvelopeFromIDB(id: string): Promise<SaveEnvelope | null> {
  try {
    const db = await openIDB();
    return await new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { db.close(); } catch {}
          reject(new Error('IDB read timed out'));
        }
      }, 3000);

      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);

      req.onsuccess = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(req.result || inMemoryStore[id] || null);
        }
      };
      req.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(req.error || new Error('IDB get failed'));
        }
      };
      tx.oncomplete = () => { try { db.close(); } catch {} };
      tx.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(tx.error || new Error('IDB transaction failed'));
        }
      };
    });
  } catch (err) {
    return inMemoryStore[id] || null;
  }
}

/**
 * Low-level delete from IndexedDB
 */
async function deleteEnvelopeFromIDB(id: string): Promise<void> {
  try {
    const db = await openIDB();
    return await new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { db.close(); } catch {}
          reject(new Error('IDB delete timed out'));
        }
      }, 3000);

      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);

      req.onsuccess = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve();
        }
      };
      req.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(req.error || new Error('IDB delete failed'));
        }
      };
      tx.oncomplete = () => { try { db.close(); } catch {} };
      tx.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(tx.error || new Error('IDB transaction failed'));
        }
      };
    });
  } catch (err) {
    delete inMemoryStore[id];
  }
}

/**
 * Safe Migration: Upgrades any legacy or older schema state to CURRENT_SCHEMA_VERSION.
 * NEVER destroys career trophies, matches, tactics, or records!
 */
export function migrateGameState(state: GameWorldState, oldVersion: number = 1): GameWorldState {
  let migrated = { ...state };

  // 1. Ensure youth academy has realistic prospects
  if (!migrated.youthAcademy || migrated.youthAcademy.length < 5) {
    const clubCountry = migrated.userClubId && migrated.clubs[migrated.userClubId] 
      ? migrated.clubs[migrated.userClubId].country 
      : '日本';
    migrated.youthAcademy = generateRandomYouthAcademy(clubCountry, 6);
  }

  // 2. Auto-repair fixtures outcome and standings from authoritative match records (Section 6)
  if (migrated.fixtures && Array.isArray(migrated.fixtures)) {
    migrated.fixtures.forEach(f => {
      if (f.status === 'finished' && f.homeScore !== undefined && f.awayScore !== undefined) {
        if (!f.winnerClubId || !f.resultType) {
          const outcome = determineMatchOutcome({
            homeClubId: f.homeClubId,
            awayClubId: f.awayClubId,
            homeScore: f.homeScore,
            awayScore: f.awayScore,
            penaltyShootout: f.penaltyShootout
          });
          f.winnerClubId = outcome.winnerClubId;
          f.resultType = outcome.resultType;
        }
        if (f.isResultApplied === undefined) {
          f.isResultApplied = true;
        }
      }
    });

    if (migrated.clubs) {
      migrated.standings = rebuildStandingsFromMatchResults(migrated.fixtures, migrated.clubs, migrated.standings, migrated.season);
    }
  }

  // 2.5 Ensure all 12 league standings keys exist without erasing current points
  if (!migrated.standings) {
    migrated.standings = {} as any;
  }
  const allLeagueKeys: LeagueKey[] = [
    'premier-league', 'championship',
    'laliga', 'segunda-division',
    'bundesliga', '2-bundesliga',
    'serie-a', 'serie-b',
    'ligue-1', 'ligue-2',
    'j1-league', 'j2-league', 'j3-league',
    'super-lig', 'primeira-liga',
    'eredivisie', 'pro-league'
  ];

  // 2.6 Safely ensure newly added European leagues, J3 clubs, & Group B UEFA clubs exist in migrated.clubs
  if (migrated.clubs) {
    ALL_NEW_4_LEAGUES_CLUBS.forEach(c => {
      if (!migrated.clubs[c.id]) {
        migrated.clubs[c.id] = { ...c, playerIds: [] };
      }
    });
    J3_20_CLUBS.forEach(c => {
      if (!migrated.clubs[c.id]) {
        migrated.clubs[c.id] = { ...c, playerIds: [] };
      }
    });
    GROUP_B_TOURNAMENT_CLUBS.forEach(c => {
      if (!migrated.clubs[c.id]) {
        migrated.clubs[c.id] = { ...c, playerIds: [] };
      } else {
        migrated.clubs[c.id] = {
          ...migrated.clubs[c.id],
          isTournamentOnly: true,
          europeanFixedComp: c.europeanFixedComp,
          tournamentRatings: c.tournamentRatings
        };
      }
    });
  }
  allLeagueKeys.forEach(k => {
    if (!migrated.standings[k] || migrated.standings[k].length === 0) {
      const lgClubs = Object.values(migrated.clubs || {}).filter(c => c && c.league === k);
      migrated.standings[k] = lgClubs.map(c => ({
        clubId: c.id,
        clubName: c.name,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDiff: 0,
        points: 0,
        form: []
      }));
    }
  });

  // 2.7 Schema V13: Inject complete 22-25 player rosters for all 51 European Group B clubs & strip any euro_synth_* placeholders
  if (migrated.clubs && migrated.players) {
    const groupBInjected = injectGroupBRostersIntoRegistry(migrated.clubs, migrated.players, { onlyIfMissing: true });
    migrated.clubs = groupBInjected.clubs;
    migrated.players = groupBInjected.players;
  }

  // 3. Ensure domestic & Group B clubs have default tactics if missing, and backfill placementMode on user tactics
  if (migrated.clubs && migrated.players) {
    Object.values(migrated.clubs).forEach(club => {
      if (!club.tactics && (club.playerIds?.length || 0) >= 11) {
        club.tactics = getDefaultTacticsForClub(club, migrated.players);
      }
    });
  }
  if (migrated.tactics) {
    migrated.tactics = {
      ...migrated.tactics,
      placementMode: migrated.tactics.placementMode || 'formation',
      autoSubstitutionEnabled: migrated.tactics.autoSubstitutionEnabled ?? migrated.autoSubstitutionEnabled ?? true
    };
  }
  migrated.autoSubstitutionEnabled = migrated.autoSubstitutionEnabled ?? migrated.tactics?.autoSubstitutionEnabled ?? true;
  migrated.settings = normalizeGameSettings(migrated.settings, migrated.difficultySettings, migrated.autoSubstitutionEnabled);
  if (!Array.isArray(migrated.processedInternationalWindowIds)) {
    migrated.processedInternationalWindowIds = [];
  }
  if (migrated.tournaments && migrated.clubs) {
    const resolvedEuro = resolveEuropeanParticipantIds(migrated.clubs, migrated.europeanQualifications);
    const compMap = {
      ucl: resolvedEuro.uclClubIds,
      uel: resolvedEuro.uelClubIds,
      uecl: resolvedEuro.ueclClubIds
    } as const;
    (['ucl', 'uel', 'uecl'] as const).forEach(comp => {
      const t = migrated.tournaments![comp];
      if (t && (!t.participantClubIds || t.participantClubIds.length < 36)) {
        migrated.tournaments![comp] = {
          ...t,
          participantClubIds: compMap[comp]
        };
      }
    });
  }

  // 4. Ensure difficulty settings exist
  if (!migrated.difficultySettings) {
    migrated.difficultySettings = { ...DEFAULT_DIFFICULTY_SETTINGS };
  }

  // 5. Ensure V6 proficiencies, 80+15 skills, GK detail attributes, clean Free Agent English names, and サニブラウン pace=89
  if (migrated.players) {
    const freeAgentNameMap = new Map(FREE_AGENT_SUPERSTARS.map(fa => [fa.id, fa]));
    Object.entries(migrated.players).forEach(([pId, player]) => {
      if (!player) return;
      let nextP = { ...player };
      const faTemplate = freeAgentNameMap.get(pId);
      if (faTemplate) {
        nextP.name = faTemplate.name;
        nextP.altPositions = faTemplate.altPositions;
        nextP.positionProficiency = faTemplate.positionProficiency || nextP.positionProficiency;
      }
      if (pId === 'JP_J1_000277_A' || nextP.name.includes('サニブラウン')) {
        nextP.pace = 89;
      }
      nextP.playstyle = normalizeCompatiblePlaystyle(nextP.position, nextP.playstyle);
      if (nextP.isSpecialDesignated) {
        nextP.isType2Registered = false;
        nextP.isType2 = false;
      }
      nextP.positionProficiency = calculatePlayerPositionProficiency(nextP);
      nextP = initializePlayerSkills(nextP);
      nextP = syncPlayerGkAttributes(nextP);
      if (!nextP.marketValueHistory || nextP.marketValueHistory.length === 0) {
        nextP.marketValueHistory = [
          {
            date: migrated.currentDate || '2026-07-01',
            value: nextP.marketValue,
            ovr: nextP.ovr,
            reason: '引き継ぎデータ基準値'
          }
        ];
      }
      migrated.players[pId] = nextP;
    });
  }

  // 6. Ensure Smartphone Hub state exists cleanly without losing messages/offers
  migrated.smartphone = ensureSmartphoneState(migrated).smartphone;

  // 7. Normalize inflated market values individually across existing save players (Schema V11 rebalance)
  if ((oldVersion < 11 || !migrated.marketValueNormalized2026) && migrated.players) {
    const norm = normalizeAllPlayerMarketValues(
      migrated.players,
      migrated.currentDate || '2026-07-01',
      '市場価値評価システム均衡化'
    );
    migrated.players = norm.players;
    migrated.marketValueNormalized2026 = true;
  }

  // 8. Safely uplift club transfer budgets for existing saves while preserving surpluses & active deltas (Schema V9)
  if ((oldVersion < 9 || !migrated.budgetRebalanced2026) && migrated.clubs) {
    const reb = rebalanceExistingSaveClubBudgets(migrated.clubs);
    migrated.clubs = reb.clubs;
    migrated.budgetRebalanced2026 = true;
  }

  // 9. Preserve preSeasonHistory & interviewHistory and ensure active June/July Summer Tour invitations exist without wiping progress
  if (!Array.isArray(migrated.preSeasonHistory)) {
    migrated.preSeasonHistory = [];
  }
  if (migrated.interviewHistory && !Array.isArray(migrated.interviewHistory)) {
    migrated.interviewHistory = [];
  }
  const curDate = migrated.currentDate || '2026-07-01';
  const curYear = parseInt(curDate.slice(0, 4), 10) || 2026;
  const curMmDd = curDate.slice(5);
  if (
    migrated.userClubId &&
    migrated.clubs?.[migrated.userClubId] &&
    curMmDd >= '06-25' &&
    curMmDd <= '07-16' &&
    !migrated.selectedPreSeason &&
    (!migrated.preSeasonTournament || migrated.preSeasonTournament.seasonYear !== curYear)
  ) {
    const hasCurrentInv =
      Array.isArray(migrated.preSeasonInvitations) &&
      migrated.preSeasonInvitations.length > 0 &&
      migrated.preSeasonInvitations.every(inv => inv.seasonYear === curYear);
    if (!hasCurrentInv) {
      migrated.preSeasonInvitations = generatePreSeasonInvitations(
        migrated.clubs[migrated.userClubId],
        migrated.clubs,
        migrated.manager,
        curYear
      );
    }
  }

  // 10. Schema V12: Preserve & normalize expanded SNS posts, transfer rumors, and transfer interviews without altering saves
  if (!Array.isArray(migrated.transferRumors)) {
    migrated.transferRumors = [];
  }
  if (!Array.isArray(migrated.transferInterviews)) {
    migrated.transferInterviews = [];
  }
  if (!Array.isArray(migrated.emittedTransferNewsKeys)) {
    migrated.emittedTransferNewsKeys = [];
  }
  if (migrated.smartphone && Array.isArray(migrated.smartphone.newsFeed)) {
    migrated.smartphone = {
      ...migrated.smartphone,
      newsFeed: migrated.smartphone.newsFeed.map((post: any) => ({
        ...post,
        comments: Array.isArray(post.comments)
          ? post.comments.map((cmt: any, idx: number) => ({
              ...cmt,
              avatar: cmt.avatar || { emoji: '💬', bgClass: 'bg-slate-700/40 text-slate-300' },
              reposts: typeof cmt.reposts === 'number' ? cmt.reposts : Math.max(1, Math.round((cmt.likes || 10) * 0.14)),
              postedAt: cmt.postedAt || `${(idx + 1) * 7}分後`
            }))
          : []
      }))
    };
  }

  // 11. Schema V13: Normalize suspension idempotency fields, position proficiency progress, extended match rating stats, and National Team Career world state
  if (migrated.players) {
    Object.entries(migrated.players).forEach(([pId, player]) => {
      if (!player) return;
      const prevSusp = player.suspension || { isSuspended: false, matchesRemaining: 0 };
      const nextCompSusp = { ...(prevSusp.competitionSuspensions || {}) };
      if (prevSusp.isSuspended && prevSusp.matchesRemaining > 0 && prevSusp.competitionCategory) {
        if ((nextCompSusp[prevSusp.competitionCategory] || 0) === 0) {
          nextCompSusp[prevSusp.competitionCategory] = prevSusp.matchesRemaining;
        }
      }
      const prevStats = player.stats || {
        appearances: 0,
        starts: 0,
        minutes: 0,
        goals: 0,
        assists: 0,
        cleanSheets: 0,
        yellowCards: 0,
        redCards: 0,
        avgRating: 0
      };
      migrated.players[pId] = ensurePlayerStaminaProfile({
        ...player,
        positionProficiencyProgress: player.positionProficiencyProgress ? { ...player.positionProficiencyProgress } : {},
        suspension: {
          ...prevSusp,
          competitionSuspensions: nextCompSusp,
          processedMatchIds: Array.isArray(prevSusp.processedMatchIds) ? [...prevSusp.processedMatchIds] : []
        },
        stats: {
          ...prevStats,
          subAppearances: prevStats.subAppearances ?? Math.max(0, (prevStats.appearances || 0) - (prevStats.starts || 0)),
          motmAwards: prevStats.motmAwards ?? 0,
          highestRating: prevStats.highestRating,
          lowestRating: prevStats.lowestRating
        }
      });
    });
  }

  migrated = ensureNationalWorldState(migrated);
  migrated.settings = normalizeGameSettings(migrated.settings, migrated.difficultySettings, migrated.autoSubstitutionEnabled);
  migrated.schemaVersion = CURRENT_SCHEMA_VERSION;
  return migrated;
}

export function normalizeGameSettings(
  raw?: Partial<GameSettings> | null,
  difficulty?: Partial<DifficultySettings> | null,
  autoSubFallback?: boolean
): GameSettings {
  const savedLang = getSavedLanguage();
  return {
    game: {
      ...DEFAULT_GAME_SETTINGS.game,
      ...(raw?.game || {})
    },
    match: {
      ...DEFAULT_GAME_SETTINGS.match,
      defaultAutoSub: autoSubFallback ?? DEFAULT_GAME_SETTINGS.match.defaultAutoSub,
      ...(raw?.match || {}),
      instantSkipStopAtHalftime:
        raw?.match && typeof raw.match.instantSkipStopAtHalftime === 'boolean'
          ? raw.match.instantSkipStopAtHalftime
          : true
    },
    career: {
      ...DEFAULT_GAME_SETTINGS.career,
      ...(difficulty?.injuryFrequency ? { injuryFrequency: difficulty.injuryFrequency } : {}),
      ...(difficulty?.transferDifficulty ? { transferDifficulty: difficulty.transferDifficulty } : {}),
      ...(difficulty?.aiTransferActivity ? { aiTransferActivity: difficulty.aiTransferActivity } : {}),
      ...(difficulty?.playerGrowthRate ? { playerGrowthRate: difficulty.playerGrowthRate } : {}),
      ...(difficulty?.matchGoalRate ? { matchGoalRate: difficulty.matchGoalRate } : {}),
      ...(difficulty?.managerJobDifficulty ? { managerJobDifficulty: difficulty.managerJobDifficulty } : {}),
      ...(raw?.career || {})
    },
    notifications: {
      ...DEFAULT_GAME_SETTINGS.notifications,
      ...(raw?.notifications || {})
    },
    language: raw?.language || savedLang || DEFAULT_GAME_SETTINGS.language
  };
}

/**
 * Safely updates player and club rosters to the official 2026/27 season master database
 * WITHOUT destroying active user progress, manager trophies, career match results,
 * bank finances, or transfers completed by the user in-game.
 */
export function merge2026_27MasterRosterIntoSave(savedState: GameWorldState): {
  state: GameWorldState;
  updatedCount: number;
  addedCount: number;
} {
  const masterPlayers = buildCompletePlayersRegistry();
  const nextPlayers: Record<string, Player> = { ...savedState.players };
  let updatedCount = 0;
  let addedCount = 0;

  // Build a set of players who were transferred during game simulation
  const inGameTransferredPlayerIds = new Set<string>();
  if (Array.isArray(savedState.transferHistory)) {
    savedState.transferHistory.forEach(rec => inGameTransferredPlayerIds.add(rec.playerId));
  }

  // Iterate over 2026/27 official master database players
  Object.values(masterPlayers).forEach(masterPlayer => {
    const existing = nextPlayers[masterPlayer.id];
    if (existing) {
      // Player already exists in save
      const wasTransferredInGame = inGameTransferredPlayerIds.has(masterPlayer.id);

      // Retain in-game club if transferred in-game, otherwise update to 2026/27 official club
      const targetClubId = wasTransferredInGame ? existing.clubId : masterPlayer.clubId;

      const mergedPlayer: Player = {
        ...existing,
        name: masterPlayer.name,
        clubId: targetClubId,
        currentClubId: targetClubId,
        isLoaned: wasTransferredInGame ? existing.isLoaned : masterPlayer.isLoaned,
        loanFromClubId: wasTransferredInGame ? existing.loanFromClubId : masterPlayer.loanFromClubId,
        parentClubId: wasTransferredInGame ? existing.parentClubId : masterPlayer.parentClubId,
        position: masterPlayer.position,
        altPositions: masterPlayer.altPositions || existing.altPositions,
        positionProficiency: calculatePlayerPositionProficiency({
          id: masterPlayer.id,
          name: masterPlayer.name,
          position: masterPlayer.position,
          altPositions: masterPlayer.altPositions || existing.altPositions || [],
          positionProficiency: masterPlayer.positionProficiency || existing.positionProficiency
        }),
        nationality: masterPlayer.nationality,
        shirtNumber: wasTransferredInGame ? existing.shirtNumber : masterPlayer.shirtNumber,
        playstyle: normalizeCompatiblePlaystyle(masterPlayer.position, masterPlayer.playstyle || existing.playstyle),
        preferredFoot: masterPlayer.preferredFoot || existing.preferredFoot,
        pace: masterPlayer.id === 'JP_J1_000277_A' || masterPlayer.name.includes('サニブラウン') ? 89 : Math.max(existing.pace, masterPlayer.pace),
        ovr: Math.max(existing.ovr, masterPlayer.ovr),
        exactOvr: Math.max(existing.exactOvr || existing.ovr, masterPlayer.exactOvr || masterPlayer.ovr),
        initialOvr: masterPlayer.initialOvr || masterPlayer.ovr,
        potential: Math.max(existing.potential, masterPlayer.potential),
        birthDate: masterPlayer.birthDate || existing.birthDate,
        age: masterPlayer.age,
        isSpecialDesignated: masterPlayer.isSpecialDesignated ?? existing.isSpecialDesignated,
        specialDesignatedUniversity: masterPlayer.specialDesignatedUniversity ?? existing.specialDesignatedUniversity,
        isType2Registered: (masterPlayer.isSpecialDesignated ?? existing.isSpecialDesignated)
          ? false
          : (masterPlayer.isType2Registered ?? existing.isType2Registered),
        isType2: (masterPlayer.isSpecialDesignated ?? existing.isSpecialDesignated)
          ? false
          : (masterPlayer.isType2 ?? existing.isType2),
        type2HighSchool: (masterPlayer.isSpecialDesignated ?? existing.isSpecialDesignated)
          ? undefined
          : (masterPlayer.type2HighSchool ?? existing.type2HighSchool),
        isVerified: true,
        verificationStatus: 'verified'
      };
      nextPlayers[masterPlayer.id] = syncPlayerGkAttributes(initializePlayerSkills(mergedPlayer));
      updatedCount++;
    } else {
      // New official 2026/27 player not present in old save
      nextPlayers[masterPlayer.id] = syncPlayerGkAttributes(initializePlayerSkills({
        ...masterPlayer,
        playstyle: normalizeCompatiblePlaystyle(masterPlayer.position, masterPlayer.playstyle)
      }));
      addedCount++;
    }
  });

  // Safely prune obsolete unconfirmed placeholder slots, name clones, and departed official players from pre-V5 saves
  // while preserving in-game transferred players, youth regen graduates, Type-2 HS players, and scouted prospects.
  const masterTokenToId = new Map<string, string>();
  Object.values(masterPlayers).forEach(mp => {
    extractNameMatchTokens(mp.name).forEach(tok => {
      if (tok && !masterTokenToId.has(tok)) {
        masterTokenToId.set(tok, mp.id);
      }
    });
  });

  Object.entries(nextPlayers).forEach(([pId, p]) => {
    if (masterPlayers[pId] || inGameTransferredPlayerIds.has(pId)) return;
    if (
      p.isYouthRegen ||
      p.isType2Registered ||
      p.isSpecialDesignated ||
      pId.startsWith('youth_') ||
      pId.startsWith('gen_') ||
      pId.startsWith('signed_') ||
      pId.startsWith('promoted_') ||
      pId.startsWith('academy_')
    ) {
      return;
    }

    if (!p.isVerified || p.name.includes('[未確認')) {
      delete nextPlayers[pId];
      return;
    }

    const tokens = extractNameMatchTokens(p.name);
    const canonicalId = tokens.map(tok => masterTokenToId.get(tok)).find(Boolean);
    if (canonicalId && canonicalId !== pId && nextPlayers[canonicalId]) {
      delete nextPlayers[pId];
      return;
    }

    // Prune retired / departed official players removed in the verified 2026/27 master database
    delete nextPlayers[pId];
  });

  // Deduplicate shirt numbers safely without modifying transferred player ownership
  deduplicateClubShirtNumbers(nextPlayers);

  // Re-synchronize each club's playerIds array to prevent duplicate or missing assignments
  const nextClubs: Record<string, Club> = {};
  Object.entries(savedState.clubs || {}).forEach(([cId, club]) => {
    nextClubs[cId] = {
      ...club,
      playerIds: []
    };
  });

  // Ensure all official master clubs exist in nextClubs
  const allMasterClubs: Club[] = [
    ...ALL_CLUBS,
    ...(ENABLE_J_LEAGUE ? J2_20_CLUBS : []),
    ...(ENABLE_J_LEAGUE ? J3_20_CLUBS : []),
    ...ALL_EUROPEAN_2ND_DIVISION_CLUBS,
    ...ALL_NEW_4_LEAGUES_CLUBS,
    ...GROUP_B_TOURNAMENT_CLUBS
  ];
  allMasterClubs.forEach(c => {
    if (!nextClubs[c.id]) {
      nextClubs[c.id] = { ...c, playerIds: [] };
    } else if (c.isTournamentOnly) {
      nextClubs[c.id] = {
        ...nextClubs[c.id],
        isTournamentOnly: true,
        europeanFixedComp: c.europeanFixedComp,
        tournamentRatings: c.tournamentRatings,
        playerIds: []
      };
    }
  });

  Object.values(nextPlayers).forEach(p => {
    if (p.clubId && nextClubs[p.clubId]) {
      if (!nextClubs[p.clubId].playerIds.includes(p.id)) {
        nextClubs[p.clubId].playerIds.push(p.id);
      }
    }
  });

  // Ensure user club lineup references valid players currently at user club
  let nextTactics = { ...savedState.tactics };
  if (savedState.userClubId && nextClubs[savedState.userClubId]) {
    const userClubPlayerIds = new Set(nextClubs[savedState.userClubId].playerIds);
    const validStarters = (nextTactics.lineup?.starters || []).filter(s => userClubPlayerIds.has(s.playerId));
    const validBench = (nextTactics.lineup?.bench || []).filter(bId => userClubPlayerIds.has(bId));
    
    // Fill missing starters if any were transferred away
    const availablePlayers = nextClubs[savedState.userClubId].playerIds.filter(
      pId => !validStarters.some(s => s.playerId === pId) && !validBench.includes(pId)
    );

    while (validStarters.length < 11 && availablePlayers.length > 0) {
      const fillId = availablePlayers.shift()!;
      const fillPlayer = nextPlayers[fillId];
      validStarters.push({
        playerId: fillId,
        position: fillPlayer ? fillPlayer.position : 'CM',
        pitchX: 50,
        pitchY: 50
      });
    }

    nextTactics = {
      ...nextTactics,
      lineup: {
        starters: validStarters,
        bench: validBench,
        reserves: availablePlayers
      }
    };
  }

  // Ensure J3 and other new league standings are initialized if missing in old save
  const nextStandings = { ...(savedState.standings || {}) };
  if (!nextStandings['j3-league']) {
    nextStandings['j3-league'] = J3_20_CLUBS.map(club => ({
      clubId: club.id,
      clubName: club.name,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
      form: []
    }));
  }

  const baseMergedState: GameWorldState = {
    ...savedState,
    season: savedState.season || '2026/27',
    rosterDataVersion: CURRENT_ROSTER_DATA_VERSION,
    autoSubstitutionEnabled: savedState.autoSubstitutionEnabled ?? savedState.tactics?.autoSubstitutionEnabled ?? true,
    players: nextPlayers,
    clubs: nextClubs,
    standings: nextStandings,
    tactics: {
      ...nextTactics,
      autoSubstitutionEnabled: nextTactics.autoSubstitutionEnabled ?? savedState.autoSubstitutionEnabled ?? true
    }
  };

  const nextState: GameWorldState = {
    ...baseMergedState,
    smartphone: ensureSmartphoneState(baseMergedState).smartphone
  };

  return {
    state: nextState,
    updatedCount,
    addedCount
  };
}

/**
 * Concurrency Mutex & Queue for Saves
 */
class StorageSaveManager {
  private isProcessing = false;
  private pendingState: GameWorldState | null = null;
  private pendingResolvers: Array<(res: { success: boolean; error?: string }) => void> = [];

  public async requestSave(state: GameWorldState): Promise<{ success: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.pendingState = state;
      this.pendingResolvers.push(resolve);
      this.processQueue();
    });
  }

  private async processQueue() {
    if (this.isProcessing) return;
    if (!this.pendingState) return;

    this.isProcessing = true;
    const currentStateToSave = this.pendingState;
    this.pendingState = null;
    const resolvers = [...this.pendingResolvers];
    this.pendingResolvers = [];

    let result: { success: boolean; error?: string } = { success: false };
    try {
      result = await executePhysicalSave(currentStateToSave);
    } catch (err: any) {
      result = { success: false, error: err?.message || 'セーブ処理中に例外が発生しました' };
    } finally {
      this.isProcessing = false;
      resolvers.forEach(r => r(result));
      if (this.pendingState) {
        this.processQueue();
      }
    }
  }
}

const saveManagerInstance = new StorageSaveManager();

/**
 * Executes the actual physical save with 3-generation rolling backup
 */
async function executePhysicalSave(state: GameWorldState): Promise<{ success: boolean; error?: string }> {
  // 1. Validate state integrity
  const validation = validateStateIntegrity(state);
  if (!validation.isValid) {
    return { success: false, error: `整合性エラー: ${validation.errors.join(', ')}` };
  }

  try {
    const now = new Date().toISOString();
    const checksum = computeStateChecksum(state);
    const metadata = extractMetadata(state);

    // 2. Rolling backup: read current primary if exists
    const currentPrimary = await readEnvelopeFromIDB(PRIMARY_SLOT_ID);
    if (currentPrimary && currentPrimary.state) {
      // Move previous to backup_old
      const prevBackup = await readEnvelopeFromIDB(BACKUP_PREV_SLOT_ID);
      if (prevBackup) {
        await writeEnvelopeToIDB({ ...prevBackup, id: BACKUP_OLD_SLOT_ID });
      }
      // Move primary to backup_previous
      await writeEnvelopeToIDB({ ...currentPrimary, id: BACKUP_PREV_SLOT_ID });
    }

    // 3. Write new envelope into primary
    const envelope: SaveEnvelope = {
      id: PRIMARY_SLOT_ID,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      rosterDataVersion: CURRENT_ROSTER_DATA_VERSION,
      appVersion: APP_CODE_VERSION,
      savedAt: now,
      checksum,
      state: {
        ...state,
        season: state.season || '2026/27',
        rosterDataVersion: CURRENT_ROSTER_DATA_VERSION
      },
      metadata
    };

    await writeEnvelopeToIDB(envelope);

    // 4. Update memory cache & compact metadata in localStorage
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem('fm26_last_save_meta', JSON.stringify({
          updatedAt: now,
          managerName: metadata.managerName,
          clubName: metadata.clubName,
          season: metadata.season,
          currentDate: metadata.currentDate
        }));
      } catch (e) {
        // Safe to ignore metadata quota
      }
    }

    return { success: true };
  } catch (err: any) {
    console.error('executePhysicalSave failed:', err);
    return { success: false, error: err?.message || 'セーブデータの書き込みに失敗しました' };
  }
}

/**
 * Public asynchronous API to save game state safely
 */
export async function saveGameToStorage(state: GameWorldState): Promise<{ success: boolean; error?: string }> {
  return saveManagerInstance.requestSave(state);
}

/**
 * Checks all legacy LocalStorage keys for un-migrated saves
 */
function harvestLegacyLocalStorage(): GameWorldState | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;

  for (const key of LEGACY_STORAGE_KEYS) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        const check = validateStateIntegrity(parsed);
        if (check.isValid) {
          console.info(`Found legacy save under key "${key}". Migrating to permanent IndexedDB storage.`);
          return parsed as GameWorldState;
        }
      }
    } catch (e) {
      // Continue searching
    }
  }
  return null;
}

function normalizeLoadedStateFields(state: GameWorldState): GameWorldState {
  let next: GameWorldState = { ...state };
  next.autoSubstitutionEnabled = next.autoSubstitutionEnabled ?? next.tactics?.autoSubstitutionEnabled ?? true;
  next.settings = normalizeGameSettings(next.settings, next.difficultySettings, next.autoSubstitutionEnabled);
  if (next.tactics) {
    next.tactics = {
      ...next.tactics,
      placementMode: next.tactics.placementMode || 'formation',
      autoSubstitutionEnabled: next.tactics.autoSubstitutionEnabled ?? next.autoSubstitutionEnabled ?? true
    };
  }
  if (!Array.isArray(next.processedInternationalWindowIds)) {
    next.processedInternationalWindowIds = [];
  }
  if (!Array.isArray(next.processedFifaMatchIds)) {
    next.processedFifaMatchIds = [];
  }
  if (!Array.isArray(next.nationalFriendlyInvitations)) {
    next.nationalFriendlyInvitations = [];
  }
  if (!Array.isArray(next.news)) {
    next.news = [];
  }
  next = ensureSmartphoneState(next);
  next = ensureNationalWorldState(next);
  return next;
}

/**
 * Public asynchronous API to load game state with automatic fallback & recovery
 */
export async function loadGameFromStorage(): Promise<{
  state: GameWorldState | null;
  source: 'indexeddb_primary' | 'indexeddb_backup_1' | 'indexeddb_backup_2' | 'legacy_localstorage' | 'none';
  migrated: boolean;
  error?: string;
}> {
  try {
    // 1. Try Primary Slot
    const primary = await readEnvelopeFromIDB(PRIMARY_SLOT_ID);
    if (primary && primary.state) {
      const check = validateStateIntegrity(primary.state);
      if (check.isValid) {
        let state = primary.state;
        let migrated = false;

        const needsSchemaMigration = (primary.schemaVersion || 0) < CURRENT_SCHEMA_VERSION;
        const needsRosterUpdate = !primary.rosterDataVersion || 
                                  primary.rosterDataVersion !== CURRENT_ROSTER_DATA_VERSION || 
                                  !state.rosterDataVersion || 
                                  state.rosterDataVersion !== CURRENT_ROSTER_DATA_VERSION;

        if (needsSchemaMigration || needsRosterUpdate) {
          await writeEnvelopeToIDB({ ...primary, id: BACKUP_PRE_MIGRATION_SLOT_ID });

          if (needsSchemaMigration) {
            state = migrateGameState(state, primary.schemaVersion || 0);
          }

          if (needsRosterUpdate) {
            const rosterMerge = merge2026_27MasterRosterIntoSave(state);
            state = rosterMerge.state;
          }

          migrated = true;
          await saveGameToStorage(state);
        }
        state = normalizeLoadedStateFields(state);
        const repaired = REPAIR_SAVE_DATA_INTEGRITY(state);
        const scheduleRepaired = validateAndRepairSeasonSchedule(repaired.state);
        return { state: scheduleRepaired.state, source: 'indexeddb_primary', migrated };
      } else {
        console.warn('Primary save failed integrity check, falling back to backup 1:', check.errors);
      }
    }

    // 2. Try Backup 1 (Previous)
    const backup1 = await readEnvelopeFromIDB(BACKUP_PREV_SLOT_ID);
    if (backup1 && backup1.state) {
      const check = validateStateIntegrity(backup1.state);
      if (check.isValid) {
        console.info('Restored game state from Backup Generation 1.');
        let state = backup1.state;
        if (!state.rosterDataVersion || state.rosterDataVersion !== CURRENT_ROSTER_DATA_VERSION) {
          state = merge2026_27MasterRosterIntoSave(state).state;
          await saveGameToStorage(state);
        }
        state = normalizeLoadedStateFields(state);
        const repaired = REPAIR_SAVE_DATA_INTEGRITY(state);
        const scheduleRepaired = validateAndRepairSeasonSchedule(repaired.state);
        return { state: scheduleRepaired.state, source: 'indexeddb_backup_1', migrated: true };
      }
    }

    // 3. Try Backup 2 (Old)
    const backup2 = await readEnvelopeFromIDB(BACKUP_OLD_SLOT_ID);
    if (backup2 && backup2.state) {
      const check = validateStateIntegrity(backup2.state);
      if (check.isValid) {
        console.info('Restored game state from Backup Generation 2.');
        let state = backup2.state;
        if (!state.rosterDataVersion || state.rosterDataVersion !== CURRENT_ROSTER_DATA_VERSION) {
          state = merge2026_27MasterRosterIntoSave(state).state;
          await saveGameToStorage(state);
        }
        state = normalizeLoadedStateFields(state);
        const repaired = REPAIR_SAVE_DATA_INTEGRITY(state);
        const scheduleRepaired = validateAndRepairSeasonSchedule(repaired.state);
        return { state: scheduleRepaired.state, source: 'indexeddb_backup_2', migrated: true };
      }
    }

    // 4. Try Legacy LocalStorage keys
    const legacyState = harvestLegacyLocalStorage();
    if (legacyState) {
      let migratedState = migrateGameState(legacyState, 1);
      migratedState = merge2026_27MasterRosterIntoSave(migratedState).state;
      const repaired = REPAIR_SAVE_DATA_INTEGRITY(migratedState);
      migratedState = validateAndRepairSeasonSchedule(repaired.state).state;
      // Migrate permanently into IndexedDB so it's immune to quota
      await saveGameToStorage(migratedState);
      return { state: migratedState, source: 'legacy_localstorage', migrated: true };
    }

    // 5. No save found anywhere
    return { state: null, source: 'none', migrated: false };
  } catch (err: any) {
    console.error('loadGameFromStorage critical error:', err);
    return { state: null, source: 'none', migrated: false, error: err?.message };
  }
}

/**
 * Completely clears save data with safe pre-reset backup
 */
export async function clearAllGameStorage(): Promise<boolean> {
  try {
    // 1. Create a pre-reset backup so accidents can be reversed
    const current = await readEnvelopeFromIDB(PRIMARY_SLOT_ID);
    if (current) {
      await writeEnvelopeToIDB({ ...current, id: BACKUP_PRE_RESET_SLOT_ID });
    }

    // 2. Delete primary and active backups
    await deleteEnvelopeFromIDB(PRIMARY_SLOT_ID);
    await deleteEnvelopeFromIDB(BACKUP_PREV_SLOT_ID);
    await deleteEnvelopeFromIDB(BACKUP_OLD_SLOT_ID);

    // 3. Clean legacy keys in localStorage
    if (typeof window !== 'undefined' && window.localStorage) {
      LEGACY_STORAGE_KEYS.forEach(k => {
        try { window.localStorage.removeItem(k); } catch (e) {}
      });
      try { window.localStorage.removeItem('fm26_last_save_meta'); } catch (e) {}
    }

    return true;
  } catch (err) {
    console.error('clearAllGameStorage failed:', err);
    return false;
  }
}

/**
 * Export career save as JSON string (for downloading backup file)
 */
export function exportSaveDataAsJSON(state: GameWorldState): string {
  const envelope: SaveEnvelope = {
    id: 'export_file',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appVersion: APP_CODE_VERSION,
    savedAt: new Date().toISOString(),
    checksum: computeStateChecksum(state),
    state,
    metadata: extractMetadata(state)
  };
  return JSON.stringify(envelope, null, 2);
}

/**
 * Triggers a browser file download of the career save JSON
 */
export function downloadCareerSaveFile(state: GameWorldState): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const jsonStr = exportSaveDataAsJSON(state);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');

  const meta = extractMetadata(state);
  const safeName = (meta.managerName || 'career').replace(/[^a-zA-Z0-9_\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/g, '_');
  const filename = `FM26_${safeName}_${meta.currentDate}.json`;

  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Imports a career save from a JSON string with full validation
 */
export function importSaveDataFromJSON(jsonString: string): { success: boolean; state?: GameWorldState; error?: string } {
  try {
    const parsed = JSON.parse(jsonString);
    const candidateState = parsed.state || parsed;
    const validation = validateStateIntegrity(candidateState);

    if (!validation.isValid) {
      return { success: false, error: `インポート失敗: ${validation.errors.join(', ')}` };
    }

    let migratedState = migrateGameState(candidateState, parsed.schemaVersion || 1);
    const saveRosterVer = parsed.rosterDataVersion || migratedState.rosterDataVersion;
    if (!saveRosterVer || saveRosterVer !== CURRENT_ROSTER_DATA_VERSION) {
      migratedState = merge2026_27MasterRosterIntoSave(migratedState).state;
    }
    migratedState = normalizeLoadedStateFields(migratedState);
    migratedState = REPAIR_SAVE_DATA_INTEGRITY(migratedState).state;
    migratedState = validateAndRepairSeasonSchedule(migratedState).state;
    return { success: true, state: migratedState };
  } catch (err: any) {
    return { success: false, error: `JSONパース失敗: ${err?.message || '無効なファイル形式です'}` };
  }
}
