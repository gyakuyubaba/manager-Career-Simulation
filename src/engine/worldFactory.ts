/**
 * Heavy World Factory & Migration Engine (Code-Split Lazy Chunk)
 *
 * Isolates multi-megabyte roster databases (squadPopulator, jLeagueData,
 * europeanNewLeaguesData, europeanGroupBRosters2026, official2026_27RosterPatch)
 * from initial boot so returning players load rapidly without parsing unused
 * player seed tables.
 */
import {
  GameWorldState,
  ManagerProfile,
  Player,
  Club,
  LeagueKey,
  MatchFixture,
  TeamTactics,
  NewsItem,
  DifficultySettings,
  DEFAULT_DIFFICULTY_SETTINGS,
  CompletedTransferRecord,
  PlayerTransferHistoryEntry,
  FormationName
} from '../types/game';
import { ALL_CLUBS, ENABLE_J_LEAGUE } from '../data/clubsData';
import { J2_20_CLUBS, J3_20_CLUBS } from '../data/jLeagueClubsData';
import { ALL_EUROPEAN_2ND_DIVISION_CLUBS } from '../data/europeanSecondDivisionClubs';
import { ALL_NEW_4_LEAGUES_CLUBS } from '../data/europeanNewLeaguesClubs';
import { FREE_AGENT_CLUB, FREE_AGENT_SUPERSTARS } from '../data/freeAgentsData';
import { generateRandomYouthAcademy } from '../data/youthGenerator';
import { deriveRealisticAltPositions, calculatePlayerPositionProficiency } from '../data/playerPositionsHelper';
import { buildCompletePlayersRegistry, populateClubsWithDefaultSquads } from '../data/squadPopulator';
import { getDefaultTacticsForClub } from '../data/tacticsHelper';
import { GROUP_B_TOURNAMENT_CLUBS, resolveEuropeanParticipantIds } from '../data/europeanCompetitionClubs2026';
import { injectGroupBRostersIntoRegistry } from '../data/europeanGroupBRosters2026';
import { ensurePlayerStaminaProfile, normalizeCompatiblePlaystyle } from '../data/realPlayersDatabase';
import { deduplicateClubShirtNumbers, EXTERNAL_SEARCHABLE_CLUBS } from '../data/official2026_27RosterPatch';
import { applySeason2026_27ClubAlignment, SEASON_2026_27_NEW_CLUBS } from '../data/season2026_27ClubAlignment';
import { getDaysUntilDeadline, calculateAge, deduplicateNewsItems, rebuildStandingsFromMatchResults, determineMatchOutcome } from './dateEngine';
import { generateSeasonFixtures } from './fixtureGenerator';
import { createPreSeasonScheduleNews, generatePreSeasonInvitations } from './preSeasonEngine';
import { generateClubVisionRoadmap } from './clubVisionEngine';
import { initializePlayerSkills } from './skillEngine';
import { normalizeAllPlayerMarketValues, syncPlayerGkAttributes } from './valuationEngine';
import { calculateCalibratedClubTransferBudget, rebalanceExistingSaveClubBudgets } from './clubBudgetEngine';
import { rebalanceAllWorldWages, syncAllClubWageSpends } from './wageEngine';
import { calculateAppointmentInitialConfidence, isClubDismissedInSeason } from './boardConfidenceEngine';
import {
  cleanupOldClubNotificationsForClubChange,
  ensureSmartphoneState,
  syncClubRostersFromPlayers
} from './smartphoneEngine';
import { initializeTournamentCompetitions } from './cupEngine';
import { ensureNationalWorldState } from './nationalTeamEngine';
import { extractNameMatchTokens, reconcilePlayerStatsFromMatchLogs } from './dataValidator';
import {
  CURRENT_ROSTER_DATA_VERSION,
  CURRENT_SCHEMA_VERSION,
  clearAllGameStorage,
  normalizeGameSettings
} from './storageEngine';
import { clearGameState, createInitialStandings, saveGameState } from './gameState';

/**
 * Ensures any active player aged 40+ reflects realistic veteran athletic decline
 * so no non-retired 40+ year old circulates at OVR 80+.
 */
function enforceOver40Decline(player: Player): Player {
  if (!player || player.isRetired || player.clubId === 'retired' || (player.age || 0) < 40) {
    return player;
  }
  const currentExact = player.exactOvr ?? player.ovr;
  if (player.ovr < 80 && currentExact < 79.5) {
    return player;
  }
  const yearsOver40 = Math.max(0, (player.age || 40) - 40);
  const cappedExact = Math.max(66, Math.min(78.0, Math.round((78.0 - yearsOver40 * 1.4) * 10) / 10));
  const cappedOvr = Math.min(78, Math.round(cappedExact));
  const scale = cappedOvr / Math.max(1, player.ovr);
  const clampAttr = (val: number, extraPenalty: number = 0) =>
    Math.max(40, Math.min(82, Math.round(val * scale - extraPenalty)));

  return {
    ...player,
    ovr: cappedOvr,
    exactOvr: cappedExact,
    potential: Math.min(player.potential ?? cappedOvr, 78),
    pace: clampAttr(player.pace, player.position === 'GK' ? 1 : 4),
    physical: clampAttr(player.physical, player.position === 'GK' ? 1 : 3),
    shooting: clampAttr(player.shooting, 0),
    passing: clampAttr(player.passing, 0),
    dribbling: clampAttr(player.dribbling, 1),
    defending: clampAttr(player.defending, 0),
    gk: clampAttr(player.gk ?? player.ovr, 0)
  };
}

/**
 * Deterministically simulates matches before mid-season takeover date
 */
function simulatePreAppointmentMatches(
  fixtures: MatchFixture[],
  clubs: Record<string, Club>,
  players: Record<string, Player>,
  cutoffDate: string
): MatchFixture[] {
  return fixtures.map(f => {
    if (f.date >= cutoffDate || f.status === 'finished') {
      return f;
    }
    const seed = Math.abs(f.id.split('').reduce((acc, c) => (acc * 31 + c.charCodeAt(0)) | 0, 0));
    const pseudoRand = (offset: number) => {
      const x = Math.sin(seed + offset) * 10000;
      return x - Math.floor(x);
    };

    let homeClub = clubs[f.homeClubId];
    let awayClub = clubs[f.awayClubId];
    let resolvedHomeClubId = f.homeClubId;
    let resolvedAwayClubId = f.awayClubId;

    if (!homeClub || !awayClub) {
      if (f.homeClubId === 'tbd' || f.awayClubId === 'tbd') {
        const j1Clubs = Object.values(clubs).filter(c => c.league === 'j1-league');
        const hIdx = seed % j1Clubs.length;
        const aIdx = (seed + 5) % j1Clubs.length;
        homeClub = homeClub || j1Clubs[hIdx];
        awayClub = awayClub || (hIdx === aIdx ? j1Clubs[(aIdx + 1) % j1Clubs.length] : j1Clubs[aIdx]);
        resolvedHomeClubId = homeClub.id;
        resolvedAwayClubId = awayClub.id;
      } else {
        return {
          ...f,
          status: 'finished' as const,
          isResultApplied: true
        };
      }
    }

    const homeOvr = homeClub.reputation || 75;
    const awayOvr = awayClub.reputation || 75;
    const diff = (homeOvr + 2 - awayOvr) / 10;
    const baseHomeExp = Math.max(0.4, 1.4 + diff * 0.4);
    const baseAwayExp = Math.max(0.3, 1.1 - diff * 0.4);

    const homeGoals = Math.min(5, Math.max(0, Math.round(baseHomeExp + (pseudoRand(1) - 0.5) * 2.2)));
    const awayGoals = Math.min(5, Math.max(0, Math.round(baseAwayExp + (pseudoRand(2) - 0.5) * 2.2)));

    const events: any[] = [];
    const homePlayerIds = homeClub.playerIds || [];
    const awayPlayerIds = awayClub.playerIds || [];

    const homeStarters = homePlayerIds.slice(0, 11);
    const awayStarters = awayPlayerIds.slice(0, 11);
    const isHomeCleanSheet = awayGoals === 0;
    const isAwayCleanSheet = homeGoals === 0;

    homeStarters.forEach(pId => {
      const p = players[pId];
      if (p) {
        p.stats.appearances += 1;
        p.stats.starts += 1;
        p.stats.minutes += 90;
        if (isHomeCleanSheet && (p.position === 'GK' || ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position))) {
          p.stats.cleanSheets += 1;
        }
      }
    });

    awayStarters.forEach(pId => {
      const p = players[pId];
      if (p) {
        p.stats.appearances += 1;
        p.stats.starts += 1;
        p.stats.minutes += 90;
        if (isAwayCleanSheet && (p.position === 'GK' || ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position))) {
          p.stats.cleanSheets += 1;
        }
      }
    });

    for (let g = 0; g < homeGoals; g++) {
      const min = Math.floor(pseudoRand(10 + g) * 88) + 2;
      const scorerId = homePlayerIds.length > 0 ? homePlayerIds[Math.floor(pseudoRand(20 + g) * homePlayerIds.length)] : undefined;
      const assistId = homePlayerIds.length > 1 && pseudoRand(60 + g) > 0.3
        ? homePlayerIds.filter(id => id !== scorerId)[Math.floor(pseudoRand(70 + g) * (homePlayerIds.length - 1))]
        : undefined;

      if (scorerId && players[scorerId]) {
        players[scorerId].stats.goals += 1;
      }
      if (assistId && players[assistId]) {
        players[assistId].stats.assists += 1;
      }

      events.push({
        id: `ev_pre_${f.id}_h${g}`,
        minute: min,
        type: 'goal',
        clubId: homeClub.id,
        playerId: scorerId,
        assistPlayerId: assistId,
        playerName: scorerId && players[scorerId] ? players[scorerId].name : `${homeClub.shortName}選手`,
        assistPlayerName: assistId && players[assistId] ? players[assistId].name : undefined,
        description: `⚽ ゴール！ ${homeClub.shortName}が得点 (${min}分)`
      });
    }

    for (let g = 0; g < awayGoals; g++) {
      const min = Math.floor(pseudoRand(30 + g) * 88) + 2;
      const scorerId = awayPlayerIds.length > 0 ? awayPlayerIds[Math.floor(pseudoRand(40 + g) * awayPlayerIds.length)] : undefined;
      const assistId = awayPlayerIds.length > 1 && pseudoRand(80 + g) > 0.3
        ? awayPlayerIds.filter(id => id !== scorerId)[Math.floor(pseudoRand(90 + g) * (awayPlayerIds.length - 1))]
        : undefined;

      if (scorerId && players[scorerId]) {
        players[scorerId].stats.goals += 1;
      }
      if (assistId && players[assistId]) {
        players[assistId].stats.assists += 1;
      }

      events.push({
        id: `ev_pre_${f.id}_a${g}`,
        minute: min,
        type: 'goal',
        clubId: awayClub.id,
        playerId: scorerId,
        assistPlayerId: assistId,
        playerName: scorerId && players[scorerId] ? players[scorerId].name : `${awayClub.shortName}選手`,
        assistPlayerName: assistId && players[assistId] ? players[assistId].name : undefined,
        description: `⚽ ゴール！ ${awayClub.shortName}が得点 (${min}分)`
      });
    }

    events.sort((a, b) => a.minute - b.minute);

    const ratingsMap: Record<string, number> = {};
    [...homeStarters, ...awayStarters].forEach((pId, idx) => {
      ratingsMap[pId] = Number((6.2 + pseudoRand(idx + 50) * 1.6).toFixed(1));
    });

    return {
      ...f,
      homeClubId: resolvedHomeClubId,
      awayClubId: resolvedAwayClubId,
      homeScore: homeGoals,
      awayScore: awayGoals,
      status: 'finished' as const,
      isResultApplied: true,
      events,
      stats: {
        homeScore: homeGoals,
        awayScore: awayGoals,
        possession: 50 + Math.round((pseudoRand(5) - 0.5) * 16),
        shots: [homeGoals + Math.floor(pseudoRand(6) * 7) + 3, awayGoals + Math.floor(pseudoRand(7) * 7) + 2],
        shotsOnTarget: [homeGoals + Math.floor(pseudoRand(8) * 3), awayGoals + Math.floor(pseudoRand(9) * 3)],
        xG: [Number((homeGoals * 0.7 + pseudoRand(1) * 0.8).toFixed(2)), Number((awayGoals * 0.7 + pseudoRand(2) * 0.8).toFixed(2))],
        corners: [Math.floor(pseudoRand(12) * 5) + 2, Math.floor(pseudoRand(13) * 5) + 2],
        fouls: [Math.floor(pseudoRand(10) * 6) + 4, Math.floor(pseudoRand(11) * 6) + 4],
        passesCompleted: [420 + Math.floor(pseudoRand(14) * 80), 380 + Math.floor(pseudoRand(15) * 80)],
        passAccuracy: [82 + Math.floor(pseudoRand(16) * 8), 79 + Math.floor(pseudoRand(17) * 8)],
        playerRatings: ratingsMap
      }
    };
  });
}

export function createNewGameWorld(
  manager: ManagerProfile,
  difficultySettings?: DifficultySettings,
  startMode: 'preseason' | 'midseason' = 'preseason'
): GameWorldState {
  const initialClubsMap: Record<string, Club> = {};
  const allClubsList = [
    ...ALL_CLUBS,
    ...(ENABLE_J_LEAGUE ? J2_20_CLUBS : []),
    ...(ENABLE_J_LEAGUE ? J3_20_CLUBS : []),
    ...ALL_EUROPEAN_2ND_DIVISION_CLUBS,
    ...ALL_NEW_4_LEAGUES_CLUBS,
    ...SEASON_2026_27_NEW_CLUBS,
    ...GROUP_B_TOURNAMENT_CLUBS,
    ...EXTERNAL_SEARCHABLE_CLUBS,
    FREE_AGENT_CLUB
  ];
  allClubsList.forEach(c => {
    const calibratedBudget = calculateCalibratedClubTransferBudget(c);
    initialClubsMap[c.id] = { ...c, transferBudget: calibratedBudget, playerIds: [] };
  });
  applySeason2026_27ClubAlignment(initialClubsMap);

  const playersRegistry = buildCompletePlayersRegistry();
  const { clubs, players } = populateClubsWithDefaultSquads(initialClubsMap, playersRegistry);
  // Differentiate flat default stamina=80 values realistically by position, physical rating, age, and deterministic hash
  Object.values(players).forEach(p => {
    const rawSta = p.stamina ?? 80;
    if (rawSta === 80) {
      let h = 2166136261;
      const key = `${p.id}:${p.name}`;
      for (let i = 0; i < key.length; i++) {
        h ^= key.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      const jitter = (Math.abs(h) % 13) - 6; // -6 .. +6
      const posBase =
        p.position === 'GK' ? 72 :
        ['CM', 'CDM', 'LM', 'RM', 'LWB', 'RWB'].includes(p.position) ? 84 :
        ['LB', 'RB'].includes(p.position) ? 82 :
        ['CAM', 'LW', 'RW'].includes(p.position) ? 79 :
        p.position === 'CB' ? 76 : 75;
      const ageAdj = p.age >= 33 ? -6 : p.age >= 30 ? -3 : p.age <= 24 ? 2 : 0;
      const physAdj = Math.round(((p.physical ?? 72) - 72) * 0.3);
      const differentiated = Math.max(60, Math.min(94, posBase + ageAdj + physAdj + jitter));
      p.stamina = differentiated;
      p.maxStamina = differentiated;
    }
  });

  // Disperse initial contract expiry years evenly across 1–5 years per club
  // so no club suffers massive simultaneous expirations in year 3.
  Object.values(clubs).forEach(club => {
    if (!club || club.id === 'free_agent') return;
    const clubPlayers = (club.playerIds || [])
      .map(id => players[id])
      .filter((p): p is Player => Boolean(p && !p.isRetired && !p.isLoaned));
    if (clubPlayers.length < 10) return;

    // Sort deterministically by age descending then id so veterans take shorter deals
    const sorted = [...clubPlayers].sort((a, b) => (b.age - a.age) || a.id.localeCompare(b.id));
    const n = sorted.length;
    // Target capacities across [1, 2, 3, 4, 5] years: balanced ~18%, ~20%, ~22%, ~22%, ~18%
    const rawTargets = [
      Math.max(1, Math.round(n * 0.16)),
      Math.max(1, Math.round(n * 0.21)),
      Math.max(1, Math.round(n * 0.23)),
      Math.max(1, Math.round(n * 0.22)),
      Math.max(1, Math.round(n * 0.18)),
    ];
    let sum = rawTargets.reduce((a, b) => a + b, 0);
    let idxAdj = 2;
    while (sum < n) {
      rawTargets[idxAdj % 5] += 1;
      sum += 1;
      idxAdj += 1;
    }
    while (sum > n) {
      const decIdx = idxAdj % 5;
      if (rawTargets[decIdx] > 1) {
        rawTargets[decIdx] -= 1;
        sum -= 1;
      }
      idxAdj += 1;
    }
    const yearAssignments: number[] = [];
    rawTargets.forEach((count, i) => {
      for (let k = 0; k < count; k++) yearAssignments.push(i + 1);
    });
    sorted.forEach((p, idx) => {
      // Keep youth stars (<=21 with high OVR/potential) out of 1y deals if possible by reversing bucket mapping slightly via age sort
      const y = yearAssignments[idx] ?? 3;
      p.contractYears = y;
      p.contractYearsRemaining = y;
    });
  });

  const initialTactics: TeamTactics = {
    formation: '4-2-3-1',
    placementMode: 'formation',
    autoSubstitutionEnabled: true,
    customPositions: {},
    lineup: { starters: [], bench: [], reserves: [] },
    instructions: {
      attackingStyle: 'ポゼッション・パス',
      defensiveStyle: 'ハイプレス',
      pressIntensity: '標準的',
      defensiveLine: 'ハイライン',
      tempo: '高速テンポ',
      counterUrgency: 'ボール奪取時即カウンター'
    },
    roles: {}
  };

  const isMidSeason = startMode === 'midseason';
  const initialDate = isMidSeason ? '2026-10-15' : '2026-07-01';

  const updatedManagerProfile: ManagerProfile = {
    ...manager,
    careerStartDate: initialDate,
    managerAppointmentDate: initialDate
  };

  const welcomeNews: NewsItem = {
    id: isMidSeason ? 'news_welcome_midseason' : 'news_welcome_1',
    date: initialDate,
    headline: isMidSeason
      ? `【2026/27シーズン第9節終了】欧州＆Jリーグ混戦模様！各クラブの情勢と新体制募集`
      : `【2026/27シーズン開幕】2026/27公式選手名鑑・最新データ基準の全クラブ始動！`,
    body: isMidSeason
      ? `2026年10月15日現在、2026/27シーズンは第8〜10節まで消化。序盤の混戦から各リーグの順位表が形作られ、下位に沈むクラブや期待値に届かない名門クラブで監督交代の動きが活発化しています。再建を託された新指揮官の選考が始まります。`
      : `2026/27監督キャリアが正式スタート。2026/27シーズン公式選手名鑑および登録データを基準に、明治安田J1百年構想リーグ（20クラブ）、J2（20クラブ）、欧州5大リーグおよび2部ディビジョン（全クラブ）の実名選手が完全集結。夏の移籍市場、プレシーズン国際ツアーが開幕しました。`,
    category: isMidSeason ? 'press' : 'tournament',
    importance: 'high'
  };

  let initialStandings = createInitialStandings(clubs);
  let fixtures: MatchFixture[] = [];

  if (isMidSeason) {
    const fullFixtures = generateSeasonFixtures(clubs, null, 2026, updatedManagerProfile);
    fixtures = simulatePreAppointmentMatches(fullFixtures, clubs, players, initialDate);
    initialStandings = rebuildStandingsFromMatchResults(fixtures, clubs, initialStandings);
  }

  Object.values(clubs).forEach(c => {
    c.playerIds = [];
  });
  Object.values(players).forEach(p => {
    if (clubs[p.clubId]) {
      if (!clubs[p.clubId].playerIds.includes(p.id)) {
        clubs[p.clubId].playerIds.push(p.id);
      }
    }
  });

  const rebalancedWorldWages = rebalanceAllWorldWages(players, clubs);
  const finalPlayers = rebalancedWorldWages.players;
  const finalClubs = rebalancedWorldWages.clubs;

  return ensureNationalWorldState({
    schemaVersion: CURRENT_SCHEMA_VERSION,
    currentDate: initialDate,
    season: '2026/27',
    rosterDataVersion: CURRENT_ROSTER_DATA_VERSION,
    marketValueNormalized2026: true,
    budgetRebalanced2026: true,
    wagesRebalanced2026: true,
    isTransferWindowOpen: !isMidSeason,
    transferWindowClosingDays: isMidSeason ? 0 : getDaysUntilDeadline(initialDate),
    manager: updatedManagerProfile,
    managerAppointmentDate: initialDate,
    isMidSeasonAppointment: isMidSeason,
    userClubId: null,
    boardConfidence: calculateAppointmentInitialConfidence(updatedManagerProfile, null),
    fanApproval: 62,
    consecutiveLosses: 0,
    boardConfidenceRollingLog: [],
    boardWarningIssued: false,
    boardWarningMatchCount: 0,
    dismissedClubsBySeason: {},
    isSacked: false,
    autoSubstitutionEnabled: true,
    difficultySettings: difficultySettings || { ...DEFAULT_DIFFICULTY_SETTINGS },
    settings: normalizeGameSettings(undefined, difficultySettings, true),
    processedInternationalWindowIds: [],
    clubs: finalClubs,
    players: (() => {
      Object.entries(finalPlayers).forEach(([id, p]) => {
        if (p.birthDate) {
          p.age = calculateAge(p.birthDate, initialDate);
        }
        p.playstyle = normalizeCompatiblePlaystyle(p.position, p.playstyle);
        if (!p.initialOvr) p.initialOvr = p.ovr;
        if (!p.exactOvr) p.exactOvr = p.ovr;
        if (p.seasonStartOvr === undefined) p.seasonStartOvr = p.ovr;
        if (p.seasonStartExactOvr === undefined) p.seasonStartExactOvr = p.exactOvr ?? p.ovr;
        if (!p.altPositions || p.altPositions.length === 0) {
          p.altPositions = deriveRealisticAltPositions(p.position, p.preferredFoot, p.playstyle, p.name);
        }
        p.positionProficiency = calculatePlayerPositionProficiency(p);
        let enriched = initializePlayerSkills(p, finalClubs[p.clubId]);
        enriched = enforceOver40Decline(enriched);
        enriched = syncPlayerGkAttributes(enriched);
        enriched = ensurePlayerStaminaProfile(enriched);
        if (!enriched.marketValueHistory || enriched.marketValueHistory.length === 0) {
          enriched.marketValueHistory = [
            {
              date: initialDate,
              value: enriched.marketValue,
              ovr: enriched.ovr,
              reason: 'シーズン開幕時評価'
            }
          ];
        }
        finalPlayers[id] = enriched;
      });
      return finalPlayers;
    })(),
    transferHistory: (() => {
      const seedDeals: Array<{
        id: string;
        date: string;
        playerId: string;
        sellerClubId: string;
        buyerClubId: string;
        fee: number;
        type: CompletedTransferRecord['type'];
        note?: string;
      }> = [
        {
          id: 'pre_tr_rashford_loan_2025',
          date: '2025-07-23',
          playerId: 'man_united_11_marcusrash',
          sellerClubId: 'man_united',
          buyerClubId: 'barcelona',
          fee: 0,
          type: 'loan',
          note: 'FCバルセロナへの期限付き移籍（2025/26）'
        },
        {
          id: 'pre_tr_rashford_return_2026',
          date: '2026-06-30',
          playerId: 'man_united_11_marcusrash',
          sellerClubId: 'barcelona',
          buyerClubId: 'man_united',
          fee: 0,
          type: 'loan_return',
          note: 'レンタル期間満了に伴いマンチェスター・ユナイテッドへ復帰'
        },
        {
          id: 'pre_tr_lammens_2026',
          date: '2026-07-01',
          playerId: 'royal_antwerp_new26_1_sennelamme',
          sellerClubId: 'royal_antwerp',
          buyerClubId: 'man_united',
          fee: 20000000,
          type: 'permanent',
          note: '2026/27シーズン開幕登録'
        },
        {
          id: 'pre_tr_dorgu_2026',
          date: '2026-07-01',
          playerId: 'lecce_ita26_10_patrickdor',
          sellerClubId: 'lecce',
          buyerClubId: 'man_united',
          fee: 30000000,
          type: 'permanent',
          note: '2026/27シーズン加入'
        },
        {
          id: 'pre_tr_sesko_2026',
          date: '2026-07-01',
          playerId: 'rb_leipzig_11_benjaminek',
          sellerClubId: 'rb_leipzig',
          buyerClubId: 'man_united',
          fee: 65000000,
          type: 'permanent',
          note: '2026/27シーズン大型補強'
        },
        {
          id: 'pre_tr_cunha_2026',
          date: '2026-07-01',
          playerId: 'wolves_eur26_13_matheuscun',
          sellerClubId: 'wolves',
          buyerClubId: 'man_united',
          fee: 62500000,
          type: 'permanent',
          note: '2026/27シーズン加入'
        },
        {
          id: 'pre_tr_mbeumo_2026',
          date: '2026-07-01',
          playerId: 'brentford_eur26_13_bryanmbeum',
          sellerClubId: 'brentford',
          buyerClubId: 'man_united',
          fee: 65000000,
          type: 'permanent',
          note: '2026/27シーズン加入'
        },
        {
          id: 'pre_tr_baleba_2026',
          date: '2026-07-01',
          playerId: 'bha_baleba',
          sellerClubId: 'brighton',
          buyerClubId: 'man_united',
          fee: 60000000,
          type: 'permanent',
          note: '2026/27シーズン加入'
        },
        {
          id: 'pre_tr_joan_garcia_2026',
          date: '2026-07-01',
          playerId: 'espanyol_esp26_1_joangarca',
          sellerClubId: 'espanyol',
          buyerClubId: 'barcelona',
          fee: 25000000,
          type: 'permanent',
          note: '2026/27シーズン加入'
        },
        {
          id: 'pre_tr_rodri_2026',
          date: '2026-07-01',
          playerId: 'mci_rodri',
          sellerClubId: 'man_city',
          buyerClubId: 'barcelona',
          fee: 95000000,
          type: 'permanent',
          note: '2026/27シーズン大型補強'
        },
        {
          id: 'pre_tr_gordon_2026',
          date: '2026-07-01',
          playerId: 'newcastle_9_anthonygor',
          sellerClubId: 'newcastle',
          buyerClubId: 'barcelona',
          fee: 70000000,
          type: 'permanent',
          note: '2026/27シーズン加入'
        },
        {
          id: 'pre_tr_adeyemi_2026',
          date: '2026-07-01',
          playerId: 'dortmund_10_karimadeye',
          sellerClubId: 'dortmund',
          buyerClubId: 'barcelona',
          fee: 48000000,
          type: 'permanent',
          note: '2026/27シーズン加入'
        },
        {
          id: 'pre_tr_terstegen_loan_2026',
          date: '2026-07-01',
          playerId: 'bar_terstegen',
          sellerClubId: 'barcelona',
          buyerClubId: 'afc_ajax',
          fee: 0,
          type: 'loan',
          note: 'AFCアヤックスへの期限付き移籍'
        }
      ];

      const validRecords: CompletedTransferRecord[] = [];
      seedDeals.forEach(d => {
        const p = finalPlayers[d.playerId];
        if (!p || !finalClubs[d.sellerClubId] || !finalClubs[d.buyerClubId]) return;
        const rec: CompletedTransferRecord = {
          id: d.id,
          date: d.date,
          playerId: d.playerId,
          playerName: p.name,
          sellerClubId: d.sellerClubId,
          buyerClubId: d.buyerClubId,
          fee: d.fee,
          type: d.type,
          timingTag: 'preseason_history',
          note: d.note
        };
        validRecords.push(rec);

        const entry: PlayerTransferHistoryEntry = {
          id: d.id,
          date: d.date,
          season: '2026/27',
          fromClubId: d.sellerClubId,
          fromClubName: finalClubs[d.sellerClubId].name,
          toClubId: d.buyerClubId,
          toClubName: finalClubs[d.buyerClubId].name,
          fee: d.fee,
          type: d.type,
          note: d.note
        };
        const prev = Array.isArray(p.transferHistory) ? p.transferHistory : [];
        if (!prev.some(item => item.id === entry.id)) {
          p.transferHistory = [entry, ...prev].sort((a, b) => b.date.localeCompare(a.date));
        }
      });

      // Attach verified player-level career history for Cancelo & Eric García if present
      Object.values(finalPlayers).forEach(p => {
        if (p.clubId === 'barcelona' && p.name.includes('Cancelo')) {
          const prev = Array.isArray(p.transferHistory) ? p.transferHistory : [];
          if (!prev.some(item => item.id === 'pre_tr_cancelo_barca_2026')) {
            p.transferHistory = [
              {
                id: 'pre_tr_cancelo_barca_2026',
                date: '2026-07-01',
                season: '2026/27',
                fromClubId: 'free_agent',
                fromClubName: 'Al-Hilal',
                toClubId: 'barcelona',
                toClubName: finalClubs['barcelona']?.name || 'FC Barcelona',
                fee: 0,
                type: 'permanent',
                note: 'FCバルセロナへ復帰加入（2026/27）'
              },
              ...prev
            ];
          }
        }
        if (p.clubId === 'barcelona' && p.name.includes('Eric García')) {
          const prev = Array.isArray(p.transferHistory) ? p.transferHistory : [];
          if (!prev.some(item => item.id === 'pre_tr_ericgarcia_barca_2024')) {
            p.transferHistory = [
              {
                id: 'pre_tr_ericgarcia_barca_2024',
                date: '2024-06-30',
                season: '2024/25',
                fromClubId: 'girona',
                fromClubName: finalClubs['girona']?.name || 'Girona FC',
                toClubId: 'barcelona',
                toClubName: finalClubs['barcelona']?.name || 'FC Barcelona',
                fee: 0,
                type: 'loan_return',
                note: 'ジローナでのローン満了後バルセロナに定着（#24）'
              },
              ...prev
            ];
          }
        }
      });

      return validRecords.sort((a, b) => b.date.localeCompare(a.date));
    })(),
    tactics: initialTactics,
    fixtures,
    standings: initialStandings,
    tournaments: initializeTournamentCompetitions(2026, finalClubs, initialDate),
    negotiations: {},
    news: [welcomeNews],
    youthAcademy: generateRandomYouthAcademy(manager.nationality === '日本' ? '日本' : 'イングランド', 6, initialDate),
    careerHistory: [],
    trainingFocus: 'バランス総合',
    contractExpiryNotified: {},
    clubFacilities: { training: 1, youth: 1, medical: 1, stadium: 1 },
    opponentAnalysisCache: {},
    smartphone: ensureSmartphoneState({
      currentDate: initialDate,
      season: '2026/27',
      manager: updatedManagerProfile,
    clubs: finalClubs,
    players: finalPlayers,
    news: [welcomeNews]
  } as GameWorldState).smartphone
  });
}

export function migrateJLeagueIntoExistingState(state: GameWorldState): GameWorldState {
  if (!ENABLE_J_LEAGUE) return state;
  const initialClubsMap: Record<string, Club> = {};
  const allClubsList = [
    ...ALL_CLUBS,
    ...J2_20_CLUBS,
    ...J3_20_CLUBS,
    ...ALL_EUROPEAN_2ND_DIVISION_CLUBS,
    ...ALL_NEW_4_LEAGUES_CLUBS,
    ...GROUP_B_TOURNAMENT_CLUBS,
    FREE_AGENT_CLUB
  ];
  allClubsList.forEach(c => {
    initialClubsMap[c.id] = state.clubs[c.id] ? { ...state.clubs[c.id] } : { ...c, playerIds: [] };
  });

  const registry = buildCompletePlayersRegistry();
  const { clubs, players } = populateClubsWithDefaultSquads(initialClubsMap, { ...state.players, ...registry });

  FREE_AGENT_SUPERSTARS.forEach(fa => {
    if (!players[fa.id]) {
      players[fa.id] = { ...fa };
      if (clubs['free_agent'] && !clubs['free_agent'].playerIds.includes(fa.id)) {
        clubs['free_agent'].playerIds.push(fa.id);
      }
    }
  });

  const updatedStandings = { ...state.standings };
  const allLeagueKeys: LeagueKey[] = [
    'premier-league', 'championship',
    'laliga', 'segunda-division',
    'bundesliga', '2-bundesliga',
    'serie-a', 'serie-b',
    'ligue-1', 'ligue-2',
    'j1-league', 'j2-league'
  ];
  allLeagueKeys.forEach(k => {
    if (!updatedStandings[k] || updatedStandings[k].length === 0) {
      const lgClubs = Object.values(clubs).filter(c => c.league === k);
      updatedStandings[k] = lgClubs.map(c => ({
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

  let userTactics = state.tactics;
  if (state.userClubId && clubs[state.userClubId]) {
    const userClub = clubs[state.userClubId];
    const startersValid = userTactics?.lineup?.starters?.length === 11 &&
      userTactics.lineup.starters.every(s => s.playerId && !!players[s.playerId]);
    if (!startersValid) {
      userTactics = getDefaultTacticsForClub(userClub, players);
    }
  }

  let fixtures = state.fixtures || [];
  if (state.userClubId && fixtures.length === 0) {
    fixtures = generateSeasonFixtures(clubs, state.userClubId);
  }

  const updated: GameWorldState = {
    ...state,
    clubs,
    players,
    tactics: userTactics,
    fixtures,
    standings: updatedStandings
  };
  saveGameState(updated);
  return updated;
}

export function appointUserToClub(state: GameWorldState, chosenClubId: string): GameWorldState {
  if (isClubDismissedInSeason(state, chosenClubId)) {
    return state;
  }
  let updatedClubs = { ...state.clubs };
  let updatedPlayers = { ...state.players };

  if (!updatedClubs[chosenClubId] || (updatedClubs[chosenClubId].playerIds?.length || 0) < 15) {
    const migrated = migrateJLeagueIntoExistingState(state);
    updatedClubs = migrated.clubs;
    updatedPlayers = migrated.players;
  }

  updatedClubs = syncClubRostersFromPlayers(updatedClubs, updatedPlayers);
  Object.values(updatedClubs).forEach(c => {
    c.isUserClub = c.id === chosenClubId;
  });

  const chosenClub = updatedClubs[chosenClubId] || ALL_CLUBS.find(c => c.id === chosenClubId) || J2_20_CLUBS.find(c => c.id === chosenClubId);

  Object.entries(updatedPlayers).forEach(([id, p]) => {
    if (p.birthDate) {
      p.age = calculateAge(p.birthDate, state.currentDate);
    }
    if (!p.initialOvr) p.initialOvr = p.ovr;
    if (!p.exactOvr) p.exactOvr = p.ovr;
    if (!p.altPositions || p.altPositions.length === 0) {
      p.altPositions = deriveRealisticAltPositions(p.position, p.preferredFoot, p.playstyle, p.name);
    }
    p.positionProficiency = calculatePlayerPositionProficiency(p);
    let enriched = initializePlayerSkills(p, updatedClubs[p.clubId]);
    enriched = enforceOver40Decline(enriched);
    enriched = syncPlayerGkAttributes(enriched);
    updatedPlayers[id] = enriched;
  });

  const userTactics = getDefaultTacticsForClub(chosenClub, updatedPlayers);
  const isMidSeason = state.isMidSeasonAppointment || state.currentDate > '2026-07-25';
  let fixtures: MatchFixture[];
  const psNews: NewsItem | null = null;
  void createPreSeasonScheduleNews;

  if (state.fixtures && state.fixtures.length > 0) {
    fixtures = state.fixtures.map(f => ({
      ...f,
      isUserMatch: (f.homeClubId === chosenClubId || f.awayClubId === chosenClubId) && f.status === 'upcoming'
    }));
  } else {
    fixtures = generateSeasonFixtures(updatedClubs, chosenClubId, 2026, state.manager);
  }

  const clubCountry = chosenClub?.country || 'イングランド';
  const isClubSwitch = Boolean(state.userClubId && state.userClubId !== chosenClubId);
  const youthMatchesClubCountry = Boolean(
    !isClubSwitch &&
    state.youthAcademy &&
    state.youthAcademy.length >= 5 &&
    !state.youthAcademy.some(y => y.id === 'youth_1' || y.name.includes('高橋 蓮') || y.name.includes('(')) &&
    state.youthAcademy.some(y => y.nationality === clubCountry)
  );
  const customYouth = youthMatchesClubCountry
    ? state.youthAcademy
    : generateRandomYouthAcademy(clubCountry, 6, state.currentDate);

  let midSeasonText = '';
  if (isMidSeason) {
    const leagueRows = state.standings[chosenClub.league] || [];
    const rankIdx = leagueRows.findIndex(r => r.clubId === chosenClubId);
    const clubRow = rankIdx >= 0 ? leagueRows[rankIdx] : null;
    const rankStr = rankIdx >= 0 ? `第${rankIdx + 1}位` : '中位';
    const played = clubRow?.played || 0;
    const wins = clubRow?.won || 0;
    const draws = clubRow?.drawn || 0;
    const losses = clubRow?.lost || 0;
    const points = clubRow?.points || 0;
    midSeasonText = `現在リーグ戦${played}試合を消化し、${rankStr}（${wins}勝${draws}分${losses}敗、勝点${points}）。フロント陣は「${state.manager.name}監督の卓越した${state.manager.specialty}と${state.manager.style}の手腕による早期の立て直しと目標達成」に期待を寄せています。`;
  }

  const appointNews: NewsItem = {
    id: `news_appoint_${Date.now()}`,
    date: state.currentDate,
    headline: isMidSeason
      ? `【緊急就任】${chosenClub.name}、シーズン途中での再建を託し${state.manager.name}監督を招聘！`
      : `【新体制発足】${chosenClub.name}、新指揮官に${state.manager.name}氏の就任を発表！`,
    body: isMidSeason
      ? `${chosenClub.name}は本日、新指揮官として${state.manager.name}監督（${state.manager.age}歳、${state.manager.nationality}）の就任を電撃発表しました。まずはクラブの現行布陣（${userTactics.formation}）を基盤に戦いつつ、${state.manager.preferredFormation ? `得意の${state.manager.preferredFormation}など` : ''}指揮官の色をどう落とし込むかが注目されます。${midSeasonText}`
      : `${chosenClub.name}は本日、チームの新たな舵取り役として${state.manager.name}監督（${state.manager.age}歳、${state.manager.nationality}）の招聘を正式に発表しました。会見でフロント陣は「${state.manager.name}監督の卓越した${state.manager.specialty}と${state.manager.style}の手腕がクラブを次なる高みへ導いてくれると確信している」とコメント。チームはまずクラブの現行フォーメーション（${userTactics.formation}）で始動し、${state.manager.preferredFormation ? `監督の得意布陣である${state.manager.preferredFormation}の要素を徐々に融合させていく方針です。` : '新時代の幕開けに大きな期待が寄せられています。'}`,
    category: 'press',
    relatedClubId: chosenClub.id,
    importance: 'high'
  };

  const clubVision = generateClubVisionRoadmap(chosenClub, state.season);

  const updatedManagerProfile: ManagerProfile = {
    ...state.manager,
    managerAppointmentDate: state.currentDate,
    careerStartDate: state.manager.careerStartDate || (isMidSeason ? state.currentDate : '2026-07-01')
  };

  const seasonStartYear = parseInt(state.currentDate.slice(0, 4), 10) || parseInt(state.season.split('/')[0], 10) || 2026;
  const initialInvitations = !isMidSeason
    ? generatePreSeasonInvitations(chosenClub, updatedClubs, updatedManagerProfile, seasonStartYear)
    : state.preSeasonInvitations;

  const baseNextState: GameWorldState = {
    ...state,
    manager: updatedManagerProfile,
    managerAppointmentDate: state.currentDate,
    isMidSeasonAppointment: isMidSeason,
    userClubId: chosenClubId,
    isManagerFreeAgent: false,
    clubs: updatedClubs,
    players: updatedPlayers,
    tactics: userTactics,
    fixtures,
    preSeasonInvitations: initialInvitations,
    preSeasonHistory: state.preSeasonHistory || [],
    news: [appointNews, ...(psNews ? [psNews] : []), ...state.news],
    youthAcademy: customYouth,
    boardConfidence: calculateAppointmentInitialConfidence(updatedManagerProfile, chosenClub),
    fanApproval: Math.max(54, Math.min(70, 56 + Math.round(((updatedManagerProfile.reputation || 50) - 50) * 0.25))),
    consecutiveLosses: 0,
    consecutiveWinless: 0,
    boardWarningIssued: false,
    boardWarningMatchCount: 0,
    boardConfidenceRollingLog: [],
    clubVision
  };

  const previousClubId = state.userClubId;
  const cleanedBaseState = previousClubId && previousClubId !== chosenClubId
    ? cleanupOldClubNotificationsForClubChange(baseNextState, previousClubId, chosenClubId)
    : baseNextState;

  const nextState: GameWorldState = {
    ...cleanedBaseState,
    seasonStartingBudgets: {
      ...(cleanedBaseState.seasonStartingBudgets || {}),
      ...(chosenClub && cleanedBaseState.seasonStartingBudgets?.[cleanedBaseState.season] === undefined
        ? { [cleanedBaseState.season]: chosenClub.transferBudget }
        : {})
    },
    seasonStartingSquadCounts: {
      ...(cleanedBaseState.seasonStartingSquadCounts || {}),
      ...(chosenClub && cleanedBaseState.seasonStartingSquadCounts?.[cleanedBaseState.season] === undefined
        ? { [cleanedBaseState.season]: (chosenClub.playerIds || []).length }
        : {})
    },
    tutorialCompleted: cleanedBaseState.tutorialCompleted ?? false,
    smartphone: ensureSmartphoneState(cleanedBaseState).smartphone
  };

  saveGameState(nextState);
  return nextState;
}

export function validateInitialWorldState(state: GameWorldState): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  const clubCount = Object.keys(state.clubs || {}).length;
  if (clubCount < 96) {
    errors.push(`欧州クラブ数が不足しています (現在: ${clubCount}/96)`);
  }

  const playerCount = Object.keys(state.players || {}).length;
  if (playerCount < 1000) {
    errors.push(`選手データ数が不足しています (現在: ${playerCount})`);
  }

  if (state.currentDate !== '2026-07-01') {
    errors.push(`開始日付が正しくありません (現在: ${state.currentDate})`);
  }

  const leagues: LeagueKey[] = ['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1', ...(ENABLE_J_LEAGUE ? ['j1-league' as LeagueKey] : [])];
  leagues.forEach(l => {
    if (!state.standings[l] || state.standings[l].length === 0) {
      errors.push(`リーグ順位表が存在しません (${l})`);
    }
  });

  return {
    valid: errors.length === 0,
    errors
  };
}

export async function resetGameWorldToInitial(): Promise<{
  success: boolean;
  newState: GameWorldState | null;
  error?: string;
}> {
  try {
    await clearAllGameStorage();
    clearGameState();

    const dummyManager: ManagerProfile = {
      name: '',
      nationality: '日本',
      age: 42,
      avatar: '👔',
      style: '戦術至上主義',
      tacticalType: 'ゲーゲンプレス',
      specialty: '攻撃戦術',
      reputation: 75,
      careerTrophies: 0,
      matchesManaged: 0,
      wins: 0,
      draws: 0,
      losses: 0
    };

    const freshWorld = createNewGameWorld(dummyManager);

    const validation = validateInitialWorldState(freshWorld);
    if (!validation.valid) {
      console.error('Validation failed after reset:', validation.errors);
      return {
        success: false,
        newState: null,
        error: `データ検証エラー: ${validation.errors.join(', ')}`
      };
    }

    return {
      success: true,
      newState: freshWorld
    };
  } catch (err: any) {
    console.error('Failed to reset game world:', err);
    return {
      success: false,
      newState: null,
      error: err?.message || '初期化処理中にエラーが発生しました'
    };
  }
}

export function migrateGameState(state: GameWorldState, oldVersion: number = 1): GameWorldState {
  let migrated = { ...state };

  if (!migrated.youthAcademy || migrated.youthAcademy.length < 5) {
    const clubCountry = migrated.userClubId && migrated.clubs[migrated.userClubId]
      ? migrated.clubs[migrated.userClubId].country
      : '日本';
    migrated.youthAcademy = generateRandomYouthAcademy(clubCountry, 6, migrated.currentDate || '2026-07-01');
  }

  if (Array.isArray(migrated.news) && migrated.news.length > 1) {
    migrated.news = deduplicateNewsItems(migrated.news);
  }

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
    applySeason2026_27ClubAlignment(migrated.clubs, migrated.players);
  }
  allLeagueKeys.forEach(k => {
    const lgClubs = Object.values(migrated.clubs || {}).filter(c => c && c.league === k && !c.isTournamentOnly);
    const existingRows = migrated.standings[k] || [];
    const existingIds = new Set(existingRows.map(r => r.clubId));
    const lgIds = new Set(lgClubs.map(c => c.id));
    const needsRebuild =
      existingRows.length === 0 ||
      existingRows.length !== lgClubs.length ||
      existingRows.some(r => !lgIds.has(r.clubId)) ||
      lgClubs.some(c => !existingIds.has(c.id));
    if (needsRebuild) {
      const keptById = new Map(existingRows.filter(r => lgIds.has(r.clubId)).map(r => [r.clubId, r]));
      migrated.standings[k] = lgClubs.map(c => keptById.get(c.id) || {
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
      });
    }
  });

  if (migrated.clubs && migrated.players) {
    const groupBInjected = injectGroupBRostersIntoRegistry(migrated.clubs, migrated.players, { onlyIfMissing: true });
    migrated.clubs = groupBInjected.clubs;
    migrated.players = groupBInjected.players;
  }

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

  if (!migrated.difficultySettings) {
    migrated.difficultySettings = { ...DEFAULT_DIFFICULTY_SETTINGS };
  }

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
      if (pId === 'liv_szoboszlai' || (nextP.name || '').toLowerCase().includes('szoboszlai')) {
        nextP.altPositions = Array.from(new Set([...(nextP.altPositions || []), 'CDM', 'RB', 'CM', 'RW']));
        nextP.secondaryPositions = Array.from(new Set([...(nextP.secondaryPositions || []), 'CDM', 'RB', 'CM', 'RW']));
        nextP.positionProficiency = {
          ...(nextP.positionProficiency || {}),
          CAM: 1.0,
          CDM: Math.max(nextP.positionProficiency?.CDM ?? 0, 0.98),
          RB: Math.max(nextP.positionProficiency?.RB ?? 0, 0.98),
          CM: Math.max(nextP.positionProficiency?.CM ?? 0, 0.98),
          RW: Math.max(nextP.positionProficiency?.RW ?? 0, 0.98)
        };
      }
      nextP.playstyle = normalizeCompatiblePlaystyle(nextP.position, nextP.playstyle);
      if (nextP.isSpecialDesignated) {
        nextP.isType2Registered = false;
        nextP.isType2 = false;
      }
      nextP.positionProficiency = calculatePlayerPositionProficiency(nextP);
      nextP = initializePlayerSkills(nextP, migrated.clubs?.[nextP.clubId]);
      nextP = enforceOver40Decline(nextP);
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
      if (nextP.seasonStartOvr === undefined) {
        nextP.seasonStartOvr = nextP.ovr;
      }
      if (nextP.seasonStartExactOvr === undefined) {
        nextP.seasonStartExactOvr = nextP.exactOvr ?? nextP.ovr;
      }
      migrated.players[pId] = nextP;
    });
  }

  migrated.smartphone = ensureSmartphoneState(migrated).smartphone;

  if ((oldVersion < 11 || !migrated.marketValueNormalized2026 || !(migrated as any).jLeagueMarketValueCalibrated2026) && migrated.players) {
    const norm = normalizeAllPlayerMarketValues(
      migrated.players,
      migrated.currentDate || '2026-07-01',
      '市場価値評価システム均衡化',
      migrated.clubs
    );
    migrated.players = norm.players;
    migrated.marketValueNormalized2026 = true;
    (migrated as any).jLeagueMarketValueCalibrated2026 = true;
  }

  if ((oldVersion < 9 || !migrated.budgetRebalanced2026) && migrated.clubs) {
    const reb = rebalanceExistingSaveClubBudgets(migrated.clubs);
    migrated.clubs = reb.clubs;
    migrated.budgetRebalanced2026 = true;
  }

  if (migrated.players && migrated.clubs) {
    if (!migrated.wagesRebalanced2026) {
      const wageReb = rebalanceAllWorldWages(migrated.players, migrated.clubs);
      migrated.players = wageReb.players;
      migrated.clubs = wageReb.clubs;
      migrated.wagesRebalanced2026 = true;
    } else {
      migrated.clubs = syncAllClubWageSpends(migrated.clubs, migrated.players);
    }
  }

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
    curMmDd <= '07-15' &&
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

  if (!Array.isArray(migrated.playerPromises)) {
    migrated.playerPromises = [];
  }
  if (!Array.isArray(migrated.sponsorContracts)) {
    migrated.sponsorContracts = [];
  }
  if (!migrated.seasonSummaries || typeof migrated.seasonSummaries !== 'object') {
    migrated.seasonSummaries = {};
  }
  if (!migrated.matchViewMode) {
    migrated.matchViewMode = 'normal';
  }
  if (!(migrated as any).statsReconciledPhase2) {
    migrated = reconcilePlayerStatsFromMatchLogs(migrated).state;
    (migrated as any).statsReconciledPhase2 = true;
  }

  if (!migrated.dismissedClubsBySeason || typeof migrated.dismissedClubsBySeason !== 'object') {
    migrated.dismissedClubsBySeason = {};
  }
  if (!Array.isArray(migrated.boardConfidenceRollingLog)) {
    migrated.boardConfidenceRollingLog = [];
  }
  migrated = ensureNationalWorldState(migrated);
  migrated.settings = normalizeGameSettings(migrated.settings, migrated.difficultySettings, migrated.autoSubstitutionEnabled);
  migrated.schemaVersion = CURRENT_SCHEMA_VERSION;
  return migrated;
}

export function merge2026_27MasterRosterIntoSave(savedState: GameWorldState): {
  state: GameWorldState;
  updatedCount: number;
  addedCount: number;
} {
  const masterPlayers = buildCompletePlayersRegistry();
  const nextPlayers: Record<string, Player> = { ...savedState.players };
  let updatedCount = 0;
  let addedCount = 0;

  const inGameTransferredPlayerIds = new Set<string>();
  if (Array.isArray(savedState.transferHistory)) {
    savedState.transferHistory.forEach(rec => {
      if (rec.timingTag !== 'preseason_history') {
        inGameTransferredPlayerIds.add(rec.playerId);
      }
    });
  }

  Object.values(masterPlayers).forEach(masterPlayer => {
    const existing = nextPlayers[masterPlayer.id];
    if (existing) {
      const wasTransferredInGame = inGameTransferredPlayerIds.has(masterPlayer.id);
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
      nextPlayers[masterPlayer.id] = syncPlayerGkAttributes(
        enforceOver40Decline(initializePlayerSkills(mergedPlayer, savedState.clubs?.[mergedPlayer.clubId]))
      );
      updatedCount++;
    } else {
      const preparedNew = initializePlayerSkills(
        {
          ...masterPlayer,
          playstyle: normalizeCompatiblePlaystyle(masterPlayer.position, masterPlayer.playstyle)
        },
        savedState.clubs?.[masterPlayer.clubId]
      );
      nextPlayers[masterPlayer.id] = syncPlayerGkAttributes(enforceOver40Decline(preparedNew));
      addedCount++;
    }
  });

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

    delete nextPlayers[pId];
  });

  deduplicateClubShirtNumbers(nextPlayers);

  const nextClubs: Record<string, Club> = {};
  Object.entries(savedState.clubs || {}).forEach(([cId, club]) => {
    nextClubs[cId] = {
      ...club,
      playerIds: []
    };
  });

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

  let nextTactics = { ...savedState.tactics };
  if (savedState.userClubId && nextClubs[savedState.userClubId]) {
    const userClubPlayerIds = new Set(nextClubs[savedState.userClubId].playerIds);
    const validStarters = (nextTactics.lineup?.starters || []).filter(s => userClubPlayerIds.has(s.playerId));
    const validBench = (nextTactics.lineup?.bench || []).filter(bId => userClubPlayerIds.has(bId));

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
