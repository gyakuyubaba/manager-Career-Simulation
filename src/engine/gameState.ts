import {
  GameWorldState,
  ManagerProfile,
  Club,
  LeagueKey,
  StandingsRow,
  LiveMatchSnapshot
} from '../types/game';
import { ALL_CLUBS, ENABLE_J_LEAGUE } from '../data/clubsData';
import {
  saveGameToStorage,
  loadGameFromStorage,
  clearAllGameStorage,
  downloadCareerSaveFile,
  importSaveDataFromJSONAsync,
  validateStateIntegrity,
  normalizeLoadedStateFields
} from './storageEngine';
import { recordMatchDiagnostic } from './matchDiagnostics';

export {
  saveGameToStorage,
  loadGameFromStorage,
  clearAllGameStorage,
  downloadCareerSaveFile,
  importSaveDataFromJSONAsync,
  validateStateIntegrity
};

export const SAVE_KEY = 'fm26_career_save_v5_pure_europe';

export function createInitialStandings(clubs: Record<string, Club>): Record<LeagueKey, StandingsRow[]> {
  const standings: Record<LeagueKey, StandingsRow[]> = {
    'premier-league': [],
    'championship': [],
    'laliga': [],
    'segunda-division': [],
    'bundesliga': [],
    '2-bundesliga': [],
    'serie-a': [],
    'serie-b': [],
    'ligue-1': [],
    'ligue-2': [],
    'j1-league': [],
    'j2-league': [],
    'j3-league': [],
    'super-lig': [],
    'primeira-liga': [],
    'eredivisie': [],
    'pro-league': []
  };

  Object.values(clubs).forEach(club => {
    if (club.id === 'free_agent' || (club.league as string) === 'free-agent' || club.isTournamentOnly || (club.league as string) === 'uefa-tournament') return;
    if (standings[club.league]) {
      standings[club.league].push({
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
      });
    }
  });

  (Object.keys(standings) as LeagueKey[]).forEach(lk => {
    standings[lk].sort((a, b) => {
      const ca = clubs[a.clubId];
      const cb = clubs[b.clubId];
      const repDiff = (cb?.reputation || 0) - (ca?.reputation || 0);
      if (repDiff !== 0) return repDiff;
      return (a.clubName || '').localeCompare(b.clubName || '');
    });
  });

  return standings;
}

export { generateSeasonFixtures } from './fixtureGenerator';

// -------------------------------------------------------------
// 【1. 最初の5クラブからのオファーを完全ランダム化】
// Dynamically randomized 5 initial offers with balanced distribution across tiers:
// - 1 Lower Tier club (relegation fight / survival)
// - 2 Mid Tier clubs (different leagues)
// - 2 Upper / Elite Tier clubs (reputable ambition)
// If J.League is enabled, ensure J1 is represented prominently among the offers.
// -------------------------------------------------------------
export function getInitialClubOffers(
  allClubs: Record<string, Club>, 
  manager?: ManagerProfile,
  isMidSeason?: boolean,
  standings?: Record<LeagueKey, StandingsRow[]>,
  excludedClubIds?: string[]
): Club[] {
  const excludedSet = new Set(excludedClubIds || []);
  const clubList = Object.values(allClubs).filter(
    c =>
      c.id !== 'free_agent' &&
      !c.isTournamentOnly &&
      (c.league as string) !== 'uefa-tournament' &&
      !excludedSet.has(c.id)
  );
  if (clubList.length === 0) return [];

  // Helper to shuffle an array randomly
  const shuffle = <T>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const picked: Club[] = [];
  const pickedIds = new Set<string>();

  const tryAdd = (club?: Club) => {
    if (club && !pickedIds.has(club.id) && picked.length < 5) {
      picked.push(club);
      pickedIds.add(club.id);
      return true;
    }
    return false;
  };

  // =========================================================================
  // REQUIREMENT 8: MATCHDAY 9 EMERGENCY TAKEOVER MODE
  // Takeover clubs must strictly be authentic struggling / relegation-zone clubs,
  // NEVER top or Elite clubs!
  // =========================================================================
  if (isMidSeason) {
    const strugglingClubIds = new Set<string>();

    if (standings) {
      // Find bottom 5 clubs in each league standings
      Object.entries(standings).forEach(([_league, rows]) => {
        if (rows && rows.length >= 6) {
          const bottomSlice = rows.slice(-5);
          bottomSlice.forEach(r => strugglingClubIds.add(r.clubId));
        }
      });
    }

    // Filter candidate clubs: must NOT be Elite, either in bottom standings or Lower tier with struggles
    const emergencyCandidates = clubList.filter(c => {
      if (c.tier === 'Elite') return false; // Never top clubs for emergency rescue!
      if (strugglingClubIds.has(c.id)) return true;
      if (c.tier === 'Lower') return true;
      if (c.target === 'リーグ残留' || c.fanExpectation === '残留最優先') return true;
      return false;
    });

    const shuffledCandidates = shuffle(emergencyCandidates);

    // If manager is Japanese, ensure 1-2 struggling J-League clubs
    if (ENABLE_J_LEAGUE) {
      const jStruggling = shuffledCandidates.filter(c => c.league === 'j1-league' || c.league === 'j2-league' || c.league === 'j3-league');
      if (jStruggling.length > 0) {
        tryAdd(jStruggling[0]);
        if (manager?.nationality === '日本' && jStruggling.length > 1) {
          tryAdd(jStruggling[1]);
        }
      }
    }

    // Fill remaining spots with struggling clubs from diverse leagues
    for (const sc of shuffledCandidates) {
      if (picked.length >= 5) break;
      const existingLeagues = picked.map(p => p.league);
      if (!existingLeagues.includes(sc.league) || shuffledCandidates.length <= 5) {
        tryAdd(sc);
      }
    }

    // Safety fallback
    for (const sc of shuffledCandidates) {
      if (picked.length >= 5) break;
      tryAdd(sc);
    }

    if (picked.length > 0) {
      return picked;
    }
  }

  // Pre-season standard balanced offers:
  // If J.League enabled, guarantee at least 1-2 J1 clubs in the initial offers
  if (ENABLE_J_LEAGUE) {
    const j1Clubs = shuffle(clubList.filter(c => c.league === 'j1-league'));
    if (j1Clubs.length > 0) {
      tryAdd(j1Clubs[0]);
      if (manager?.nationality === '日本' && j1Clubs.length > 1) {
        tryAdd(j1Clubs[1]);
      }
    }
  }

  // 1. Lower Tier clubs (survival battles)
  const lowerClubs = shuffle(clubList.filter(c => c.tier === 'Lower' && !pickedIds.has(c.id)));
  // 2. Mid Tier clubs (ambitious mid-table)
  const midClubs = shuffle(clubList.filter(c => c.tier === 'Mid' && !pickedIds.has(c.id)));
  // 3. Upper / Elite Tier clubs (title & continental contention)
  const upperClubs = shuffle(clubList.filter(c => (c.tier === 'Upper' || c.tier === 'Elite') && !pickedIds.has(c.id)));

  // Add 1 Lower Tier Club if room
  if (picked.length < 5 && lowerClubs[0]) {
    tryAdd(lowerClubs[0]);
  }

  // Add Mid Tier Clubs from different leagues if possible
  for (const mc of midClubs) {
    if (picked.length >= 3) break;
    const existingLeagues = picked.map(p => p.league);
    if (!existingLeagues.includes(mc.league) || midClubs.length <= 2) {
      tryAdd(mc);
    }
  }

  // Add Upper/Elite Clubs
  for (const uc of upperClubs) {
    if (picked.length >= 5) break;
    const existingLeagues = picked.map(p => p.league);
    if (!existingLeagues.includes(uc.league) || upperClubs.length <= 2) {
      tryAdd(uc);
    }
  }

  // Fallback if somehow still under 5: fill from any remaining shuffled clubs
  if (picked.length < 5) {
    const remaining = shuffle(clubList.filter(c => !pickedIds.has(c.id)));
    for (const c of remaining) {
      if (picked.length >= 5) break;
      tryAdd(c);
    }
  }

  return picked;
}



// -------------------------------------------------------------
// 【21. 自動整合性チェック (Runtime Data Integrity Guardian)】
// -------------------------------------------------------------
export function validateGameWorldIntegrity(state: GameWorldState): {
  isValid: boolean;
  repairedIssues: string[];
} {
  const issues: string[] = [];

  // 1. Verify 1 Player per Club & Strict Unique Affiliation
  const playerSeenInClubs = new Map<string, string>();
  Object.values(state.clubs).forEach(club => {
    const validSquad: string[] = [];
    (club.playerIds || []).forEach(pId => {
      const p = state.players[pId];
      if (!p) return;
      if (playerSeenInClubs.has(pId)) {
        issues.push(`重複所属検知: ${p.name} (Club: ${club.name}) - 修正済`);
      } else {
        playerSeenInClubs.set(pId, club.id);
        p.clubId = club.id;
        validSquad.push(pId);
      }
    });
    club.playerIds = validSquad;
  });

  // 2. Ensure all players belong to their registered club (never dump into Arsenal)
  Object.values(state.players).forEach(p => {
    if (!p.clubId || !state.clubs[p.clubId]) {
      p.clubId = 'free_agent';
      if (state.clubs['free_agent'] && !state.clubs['free_agent'].playerIds.includes(p.id)) {
        state.clubs['free_agent'].playerIds.push(p.id);
      }
      issues.push(`孤立選手所属修復: ${p.name} ➔ フリーエージェント`);
    }
  });

  // 3. Keep squadStatus in sync with active lineups
  if (state.userClubId && state.tactics?.lineup) {
    const starters = state.tactics.lineup.starters || [];
    const bench = state.tactics.lineup.bench || [];
    starters.forEach(st => {
      const p = state.players[st.playerId];
      if (p) p.squadStatus = 'STARTING';
    });
    bench.forEach(pId => {
      const p = state.players[pId];
      if (p) p.squadStatus = 'BENCH';
    });
    // Set all remaining players to OUT_OF_SQUAD
    const starterSet = new Set(starters.map(s => s.playerId));
    const benchSet = new Set(bench);
    Object.values(state.players).forEach(p => {
      if (p.clubId === state.userClubId && !starterSet.has(p.id) && !benchSet.has(p.id)) {
        p.squadStatus = 'OUT_OF_SQUAD';
      }
    });
  }

  return {
    isValid: issues.length === 0,
    repairedIssues: issues
  };
}



let inMemoryStateCache: GameWorldState | null = null;

export function saveGameState(state: GameWorldState): boolean {
  try {
    inMemoryStateCache = state;
    // Asynchronously persist to authoritative IndexedDB with rolling backups.
    // Avoid synchronous 20-60MB JSON.stringify into localStorage (quota is 5MB and causes WebKit memory spikes).
    saveGameToStorage(state).catch(err => {
      console.warn('Background saveGameToStorage error:', err);
    });
    return true;
  } catch (err) {
    console.error('Failed to save game state:', err);
    return false;
  }
}

export function loadGameState(): GameWorldState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return inMemoryStateCache;
    }
    let raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) {
      for (const k of ['fm26_career_save_v5', 'fm26_career_save_v4', 'fm26_career_save_v3', 'fm26_career_save_v2', 'fm26_career_save_v1', 'fm26_career_save']) {
        const found = window.localStorage.getItem(k);
        if (found) {
          raw = found;
          break;
        }
      }
    }
    if (!raw) {
      return null;
    }

    const state: GameWorldState = JSON.parse(raw);
    const check = validateStateIntegrity(state);
    if (!check.isValid) {
      console.warn('LocalStorage save failed integrity check:', check.errors);
      return null;
    }

    return normalizeLoadedStateFields(state);
  } catch (err) {
    console.error('Failed to load game state from LocalStorage:', err);
    return null;
  }
}

export const LIVE_MATCH_STORAGE_KEY = 'fm26_active_live_match_v1';
export const CLEARED_LIVE_MATCH_STORAGE_KEY = 'fm26_cleared_live_match_v1';

export function markLiveMatchClearedSync(fixtureId: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage || !fixtureId) return;
    window.localStorage.setItem(
      CLEARED_LIVE_MATCH_STORAGE_KEY,
      JSON.stringify({ fixtureId, clearedAt: new Date().toISOString() })
    );
  } catch {
    // non-fatal
  }
}

export function isLiveMatchClearedSync(fixtureId: string, snapSavedAt?: string): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage || !fixtureId) return false;
    const raw = window.localStorage.getItem(CLEARED_LIVE_MATCH_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { fixtureId?: string; clearedAt?: string };
    if (parsed?.fixtureId !== fixtureId) return false;
    if (snapSavedAt && parsed.clearedAt && snapSavedAt > parsed.clearedAt) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function saveActiveLiveMatchSync(snapshot: LiveMatchSnapshot | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (!snapshot) {
      window.localStorage.removeItem(LIVE_MATCH_STORAGE_KEY);
      return;
    }
    const clearedRaw = window.localStorage.getItem(CLEARED_LIVE_MATCH_STORAGE_KEY);
    if (clearedRaw) {
      try {
        const c = JSON.parse(clearedRaw);
        if (c?.fixtureId === snapshot.fixtureId) {
          window.localStorage.removeItem(CLEARED_LIVE_MATCH_STORAGE_KEY);
        }
      } catch {
        window.localStorage.removeItem(CLEARED_LIVE_MATCH_STORAGE_KEY);
      }
    }
    const serialized = JSON.stringify(snapshot);
    if (serialized.length > 2_000_000) {
      // Fallback: strip simulatedResult pool so localStorage never blows quota
      const minimalSnap: LiveMatchSnapshot = {
        ...snapshot,
        simulatedResult: null
      };
      window.localStorage.setItem(LIVE_MATCH_STORAGE_KEY, JSON.stringify(minimalSnap));
      recordMatchDiagnostic({
        level: 'warn',
        stage: 'live_save',
        fixtureId: snapshot.fixtureId,
        minute: snapshot.minute,
        phase: snapshot.matchPhase,
        snapBytes: serialized.length,
        message: 'Live snapshot exceeded 2MB in localStorage; saved compact version while IDB holds full snapshot'
      });
      return;
    }
    window.localStorage.setItem(LIVE_MATCH_STORAGE_KEY, serialized);
  } catch (err) {
    console.warn('saveActiveLiveMatchSync warning:', err);
    recordMatchDiagnostic({
      level: 'warn',
      stage: 'live_save',
      fixtureId: snapshot?.fixtureId,
      minute: snapshot?.minute,
      phase: snapshot?.matchPhase,
      message: 'saveActiveLiveMatchSync localStorage quota/error',
      error: err
    });
  }
}

export function loadActiveLiveMatchSync(): LiveMatchSnapshot | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(LIVE_MATCH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveMatchSnapshot;
    if (!parsed || typeof parsed !== 'object' || !parsed.fixtureId || !parsed.matchPhase) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearGameState(): void {
  try {
    saveActiveLiveMatchSync(null);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(CLEARED_LIVE_MATCH_STORAGE_KEY);
    }
    clearAllGameStorage().catch(err => console.error('clearAllGameStorage error:', err));
  } catch (err) {
    console.error('Failed to clear game state:', err);
  }
}
