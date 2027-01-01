import { MatchFixture, Club, LeagueKey, ManagerProfile, CupKey } from '../types/game';
import { generatePreSeasonFixtures } from './preSeasonEngine';
import { resolveEuropeanParticipantIds } from '../data/europeanCompetitionClubs2026';

/**
 * Mathematically sound Berger round-robin schedule generator.
 * Produces exactly 2 * (N - 1) rounds with exact Home/Away balance (N - 1 Home, N - 1 Away).
 * - 18 clubs: 34 matches
 * - 20 clubs: 38 matches
 * - 24 clubs: 46 matches
 */
export function generateRoundRobinPairs(clubs: Club[]): { round: number; home: Club; away: Club }[][] {
  const n = clubs.length;
  if (n < 2) return [];

  const rounds: { round: number; home: Club; away: Club }[][] = [];

  // Phase 1: First leg (n - 1 rounds)
  for (let r = 0; r < n - 1; r++) {
    const roundMatches: { round: number; home: Club; away: Club }[] = [];
    for (let i = 0; i < n / 2; i++) {
      let t1: Club;
      let t2: Club;
      if (i === 0) {
        t1 = clubs[0];
        t2 = clubs[1 + (r % (n - 1))];
      } else {
        t1 = clubs[1 + ((r + i) % (n - 1))];
        t2 = clubs[1 + ((r - i + (n - 1)) % (n - 1))];
      }
      if (r % 2 === 1) {
        roundMatches.push({ round: r + 1, home: t2, away: t1 });
      } else {
        roundMatches.push({ round: r + 1, home: t1, away: t2 });
      }
    }
    rounds.push(roundMatches);
  }

  // Phase 2: Return leg (n - 1 rounds) with reversed Home and Away
  for (let r = 0; r < n - 1; r++) {
    const returnMatches = rounds[r].map(m => ({
      round: r + n,
      home: m.away,
      away: m.home
    }));
    rounds.push(returnMatches);
  }

  return rounds;
}

export function generateBergerRoundRobin(clubCount: number): { round: number; home: number; away: number }[][] {
  const mockClubs = Array.from({ length: clubCount }, (_, i) => ({ id: `c_${i}` } as Club));
  const pairs = generateRoundRobinPairs(mockClubs);
  return pairs.map(round => round.map(m => ({
    round: m.round,
    home: parseInt(m.home.id.replace('c_', ''), 10),
    away: parseInt(m.away.id.replace('c_', ''), 10)
  })));
}

function isClubFifaBreakDate(isoDate: string, seasonYear: number): boolean {
  const sepStart = `${seasonYear}-09-21`;
  const sepEnd = `${seasonYear}-10-06`;
  const novStart = `${seasonYear}-11-09`;
  const novEnd = `${seasonYear}-11-17`;
  const marStart = `${seasonYear + 1}-03-23`;
  const marEnd = `${seasonYear + 1}-03-31`;
  return (
    (isoDate >= sepStart && isoDate <= sepEnd) ||
    (isoDate >= novStart && isoDate <= novEnd) ||
    (isoDate >= marStart && isoDate <= marEnd)
  );
}

function isUefaMidweekDate(isoDate: string, seasonYear: number): boolean {
  const uefaBlockedDates = new Set([
    `${seasonYear}-09-16`, `${seasonYear}-09-17`,
    `${seasonYear}-10-07`, `${seasonYear}-10-08`,
    `${seasonYear}-10-21`, `${seasonYear}-10-22`,
    `${seasonYear}-11-04`, `${seasonYear}-11-05`,
    `${seasonYear}-11-25`, `${seasonYear}-11-26`,
    `${seasonYear}-12-09`, `${seasonYear}-12-10`, `${seasonYear}-12-17`,
    `${seasonYear + 1}-01-20`, `${seasonYear + 1}-01-21`,
    `${seasonYear + 1}-01-28`, `${seasonYear + 1}-01-29`,
    `${seasonYear + 1}-02-16`, `${seasonYear + 1}-02-17`, `${seasonYear + 1}-02-18`,
    `${seasonYear + 1}-02-23`, `${seasonYear + 1}-02-24`, `${seasonYear + 1}-02-25`,
    `${seasonYear + 1}-03-09`, `${seasonYear + 1}-03-10`, `${seasonYear + 1}-03-11`,
    `${seasonYear + 1}-03-16`, `${seasonYear + 1}-03-17`, `${seasonYear + 1}-03-18`,
    `${seasonYear + 1}-04-06`, `${seasonYear + 1}-04-07`, `${seasonYear + 1}-04-08`,
    `${seasonYear + 1}-04-13`, `${seasonYear + 1}-04-14`, `${seasonYear + 1}-04-15`,
    `${seasonYear + 1}-04-27`, `${seasonYear + 1}-04-28`, `${seasonYear + 1}-04-29`,
    `${seasonYear + 1}-05-04`, `${seasonYear + 1}-05-05`, `${seasonYear + 1}-05-06`
  ]);
  return uefaBlockedDates.has(isoDate);
}

/**
 * Dynamically generates strictly increasing calendar dates for `roundCount` matchdays
 * spanning from early-August through mid/late-May while avoiding FIFA breaks and UEFA dates.
 */
function generateCalendarDatesForRounds(seasonYear: number, roundCount: number): string[] {
  const dates: string[] = [];
  const start = new Date(`${seasonYear}-08-08T12:00:00Z`);
  const hardEndIso = `${seasonYear + 1}-05-24`;

  let current = new Date(start);
  let safety = 0;
  while (dates.length < roundCount && safety < 350) {
    safety++;
    const iso = current.toISOString().split('T')[0];
    if (iso > hardEndIso) break;

    if (!isClubFifaBreakDate(iso, seasonYear) && !isUefaMidweekDate(iso, seasonYear)) {
      dates.push(iso);
    }

    // Mix occasional midweek rounds so 34-46 rounds finish cleanly before late-May playoffs
    const stepDays =
      roundCount >= 44
        ? (safety % 2 === 0 ? 4 : 5)
        : (dates.length === 14 || dates.length === 23 || dates.length === 31 ? 4 : 7);
    current = new Date(current.getTime() + stepDays * 24 * 3600 * 1000);

    // If the stepped date landed on a blocked UEFA/FIFA day, nudge forward by 1-2 days
    let nudge = 0;
    while (
      nudge < 14 &&
      (isClubFifaBreakDate(current.toISOString().split('T')[0], seasonYear) ||
        isUefaMidweekDate(current.toISOString().split('T')[0], seasonYear))
    ) {
      current = new Date(current.getTime() + 2 * 24 * 3600 * 1000);
      nudge++;
    }

    // Winter break breather (late December - early January if <= 38 rounds)
    if (current.getUTCMonth() === 11 && current.getUTCDate() > 28 && roundCount <= 38) {
      current = new Date(current.getTime() + 6 * 24 * 3600 * 1000);
    }
  }

  // Fallback fill if compact season still needs remaining matchdays before hardEndIso
  if (dates.length < roundCount) {
    const used = new Set(dates);
    const cursor = new Date(`${seasonYear}-08-12T12:00:00Z`);
    while (dates.length < roundCount && cursor.toISOString().split('T')[0] <= hardEndIso) {
      const iso = cursor.toISOString().split('T')[0];
      if (!used.has(iso) && !isClubFifaBreakDate(iso, seasonYear) && !isUefaMidweekDate(iso, seasonYear)) {
        used.add(iso);
        dates.push(iso);
      }
      cursor.setUTCDate(cursor.getUTCDate() + 3);
    }
    dates.sort();
  }

  return dates.slice(0, roundCount);
}

export interface JLeagueWinterBreakWindow {
  start: string;
  end: string;
  lastBeforeRound: number;
  lastBeforeDate: string;
  resumeRound: number;
  resumeDate: string;
}

export function getJLeagueWinterBreak(
  leagueKey: string | undefined,
  seasonYear: number = 2026
): JLeagueWinterBreakWindow | null {
  if (leagueKey === 'j1-league') {
    return {
      start: `${seasonYear}-12-20`,
      end: `${seasonYear + 1}-02-12`,
      lastBeforeRound: 20,
      lastBeforeDate: `${seasonYear}-12-19`,
      resumeRound: 21,
      resumeDate: `${seasonYear + 1}-02-13`
    };
  }
  if (leagueKey === 'j2-league' || leagueKey === 'j3-league') {
    return {
      start: `${seasonYear}-12-14`,
      end: `${seasonYear + 1}-02-19`,
      lastBeforeRound: 22,
      lastBeforeDate: `${seasonYear}-12-13`,
      resumeRound: 23,
      resumeDate: `${seasonYear + 1}-02-20`
    };
  }
  return null;
}

export function isDateInJLeagueWinterBreak(
  isoDate: string,
  leagueKey: string | undefined,
  seasonYear?: number
): boolean {
  if (!isoDate || isoDate.length < 10 || !leagueKey) return false;
  const yr = seasonYear ?? (parseInt(isoDate.slice(5, 7), 10) >= 7 ? parseInt(isoDate.slice(0, 4), 10) : parseInt(isoDate.slice(0, 4), 10) - 1);
  const win = getJLeagueWinterBreak(leagueKey, yr);
  if (!win) return false;
  return isoDate >= win.start && isoDate <= win.end;
}

function distributeRoundDates(startIso: string, endIso: string, count: number, seasonYear?: number): string[] {
  if (count <= 0) return [];
  if (count === 1) return [startIso];
  const startMs = Date.parse(`${startIso}T12:00:00Z`);
  const endMs = Date.parse(`${endIso}T12:00:00Z`);
  const dayMs = 24 * 3600 * 1000;
  const eligible: string[] = [];
  for (let ms = startMs; ms <= endMs; ms += dayMs) {
    const iso = new Date(ms).toISOString().split('T')[0];
    if (seasonYear !== undefined && iso !== startIso && iso !== endIso && isClubFifaBreakDate(iso, seasonYear)) {
      continue;
    }
    eligible.push(iso);
  }
  if (eligible.length >= count) {
    const out: string[] = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.round((i * (eligible.length - 1)) / (count - 1));
      out.push(eligible[idx]);
    }
    return out;
  }
  const totalDays = Math.max(count - 1, Math.round((endMs - startMs) / dayMs));
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const offset = Math.round((i * totalDays) / (count - 1));
    const dt = new Date(startMs + offset * dayMs);
    out.push(dt.toISOString().split('T')[0]);
  }
  return out;
}

/**
 * Generates strictly increasing round dates for J1/J2/J3 with exact 2026/27 winter break:
 * - J1: MD20 on 12/19 -> 0 league matches 12/20..02/12 -> MD21 resumes 02/13
 * - J2/J3: MD22 on 12/13 -> 0 league matches 12/14..02/19 -> MD23 resumes 02/20
 * Also excludes all FIFA international windows (0 league matches during national breaks).
 */
export function generateJLeagueRoundDates(
  leagueKey: 'j1-league' | 'j2-league' | 'j3-league',
  seasonYear: number,
  roundCount: number
): string[] {
  const win = getJLeagueWinterBreak(leagueKey, seasonYear)!;
  const firstHalfCount = Math.min(roundCount, win.lastBeforeRound);
  const secondHalfCount = Math.max(0, roundCount - firstHalfCount);
  const firstHalf = distributeRoundDates(`${seasonYear}-08-08`, win.lastBeforeDate, firstHalfCount, seasonYear);
  const secondHalf = distributeRoundDates(win.resumeDate, `${seasonYear + 1}-05-23`, secondHalfCount, seasonYear);
  return [...firstHalf, ...secondHalf];
}

/**
 * Deterministically + variety-seeded selection of exact power-of-2 cup teams.
 * Guarantees userClubId (when eligible) and top-division / high-rep clubs are always entered.
 */
function pickSeededCupClubs(
  eligibleClubIds: string[],
  clubs: Record<string, Club>,
  userClubId: string | null,
  desiredTeamCount: number
): string[] {
  const uniqueIds = Array.from(new Set(eligibleClubIds.filter(id => Boolean(clubs[id]))));
  if (uniqueIds.length < 4) return [];

  let bracketTeams = 32;
  if (desiredTeamCount <= 16 || uniqueIds.length < 32) {
    bracketTeams = uniqueIds.length >= 16 ? 16 : uniqueIds.length >= 8 ? 8 : 4;
  }

  const chosen = new Set<string>();
  if (userClubId && uniqueIds.includes(userClubId)) {
    chosen.add(userClubId);
  }

  const isSecondDivLeague = (lg?: string) =>
    Boolean(lg && (lg.includes('2') || lg.includes('championship') || lg.includes('segunda') || lg.includes('serie-b') || lg === 'j3-league'));

  const sortedByTier = [...uniqueIds].sort((a, b) => {
    const ca = clubs[a];
    const cb = clubs[b];
    const aTier = isSecondDivLeague(ca?.league) ? 1 : 0;
    const bTier = isSecondDivLeague(cb?.league) ? 1 : 0;
    if (aTier !== bTier) return aTier - bTier;
    return (cb?.reputation || 50) - (ca?.reputation || 50);
  });

  // Always lock top tier teams up to 75% of bracket, leaving exciting cup spots for lower divisions
  const topLockedCount = Math.min(sortedByTier.length, Math.max(8, Math.floor(bracketTeams * 0.75)));
  for (let i = 0; i < topLockedCount && chosen.size < bracketTeams; i++) {
    chosen.add(sortedByTier[i]);
  }

  const remaining = uniqueIds.filter(id => !chosen.has(id)).sort(() => 0.5 - Math.random());
  for (const id of remaining) {
    if (chosen.size >= bracketTeams) break;
    chosen.add(id);
  }

  // Shuffle pairings while preserving power-of-2 count
  const arr = Array.from(chosen).sort(() => 0.5 - Math.random());
  return arr.slice(0, bracketTeams);
}

/**
 * Generate Emperor's Cup (天皇杯) fixtures with exact 32-club halving bracket (16 -> 8 -> 4 -> 2 -> 1)
 */
export function generateEmperorsCupFixtures(
  clubs: Record<string, Club>,
  userClubId: string | null = null,
  seasonYear: number = 2026
): MatchFixture[] {
  const cupFixtures: MatchFixture[] = [];
  const jClubs = Object.values(clubs)
    .filter(c => c.league === 'j1-league' || c.league === 'j2-league' || c.league === 'j3-league')
    .map(c => c.id);
  const seeded = pickSeededCupClubs(jClubs, clubs, userClubId, 32);
  if (seeded.length < 4) return [];

  const seasonString = `${seasonYear}/${String(seasonYear + 1).slice(2)}`;
  const pairCount = Math.floor(seeded.length / 2);
  const roundDates = [
    { name: '天皇杯 JFA 全日本サッカー選手権 3回戦', round: '3回戦 (R32)', date: `${seasonYear}-09-02`, count: pairCount },
    { name: '天皇杯 ラウンド16', round: 'ラウンド16', date: `${seasonYear}-10-14`, count: Math.max(1, Math.floor(pairCount / 2)) },
    { name: '天皇杯 準々決勝', round: '準々決勝', date: `${seasonYear}-11-04`, count: Math.max(1, Math.floor(pairCount / 4)) },
    { name: '天皇杯 準決勝', round: '準決勝', date: `${seasonYear}-12-12`, count: Math.max(1, Math.floor(pairCount / 8)) },
    { name: '天皇杯 決勝 (国立競技場)', round: 'Final', date: `${seasonYear + 1}-01-01`, count: 1 }
  ];

  for (let i = 0; i < roundDates[0].count; i++) {
    const c1 = seeded[i * 2];
    const c2 = seeded[i * 2 + 1];
    cupFixtures.push({
      id: `fix_emperors-cup_r1_m${i}_${seasonYear}`,
      date: roundDates[0].date,
      competition: 'emperors-cup' as CupKey,
      competitionName: roundDates[0].name,
      seasonId: seasonString,
      round: roundDates[0].round,
      homeClubId: c1,
      awayClubId: c2,
      status: 'upcoming',
      isUserMatch: Boolean(userClubId && (c1 === userClubId || c2 === userClubId))
    });
  }

  for (let r = 1; r < roundDates.length; r++) {
    const cr = roundDates[r];
    const isFinalRound = r === roundDates.length - 1;
    for (let i = 0; i < cr.count; i++) {
      cupFixtures.push({
        id: `fix_emperors-cup_r${r + 1}_m${i}_${seasonYear}`,
        date: cr.date,
        competition: 'emperors-cup' as CupKey,
        competitionName: cr.name,
        seasonId: seasonString,
        round: cr.round,
        ...(isFinalRound ? { isFinal: true } : {}),
        homeClubId: 'tbd',
        awayClubId: 'tbd',
        status: 'upcoming',
        isUserMatch: false
      });
    }
  }

  return cupFixtures;
}

/**
 * Generate Levain Cup (Jリーグ YBC ルヴァンカップ) fixtures with exact 16-club halving bracket (8 -> 4 -> 2 -> 1)
 */
export function generateLevainCupFixtures(
  clubs: Record<string, Club>,
  userClubId: string | null = null,
  seasonYear: number = 2026
): MatchFixture[] {
  const cupFixtures: MatchFixture[] = [];
  const jClubs = Object.values(clubs)
    .filter(c => c.league === 'j1-league' || c.league === 'j2-league' || c.league === 'j3-league')
    .map(c => c.id);
  const seeded = pickSeededCupClubs(jClubs, clubs, userClubId, 16);
  if (seeded.length < 4) return [];

  const seasonString = `${seasonYear}/${String(seasonYear + 1).slice(2)}`;
  const pairCount = Math.floor(seeded.length / 2);
  const primeRounds = [
    { name: 'YBCルヴァンカップ 1stラウンド', round: '1stラウンド (R16)', date: `${seasonYear}-08-26`, count: pairCount },
    { name: 'ルヴァンカップ プライムステージ 準々決勝', round: '準々決勝', date: `${seasonYear}-09-09`, count: Math.max(1, Math.floor(pairCount / 2)) },
    { name: 'ルヴァンカップ プライムステージ 準決勝', round: '準決勝', date: `${seasonYear}-10-24`, count: Math.max(1, Math.floor(pairCount / 4)) },
    { name: 'ルヴァンカップ 決勝 (国立競技場)', round: 'Final', date: `${seasonYear}-11-18`, count: 1 }
  ];

  for (let i = 0; i < primeRounds[0].count; i++) {
    const c1 = seeded[i * 2];
    const c2 = seeded[i * 2 + 1];
    cupFixtures.push({
      id: `fix_levain-cup_r1_m${i}_${seasonYear}`,
      date: primeRounds[0].date,
      competition: 'levain-cup' as CupKey,
      competitionName: primeRounds[0].name,
      seasonId: seasonString,
      round: primeRounds[0].round,
      homeClubId: c1,
      awayClubId: c2,
      status: 'upcoming',
      isUserMatch: Boolean(userClubId && (c1 === userClubId || c2 === userClubId))
    });
  }

  for (let r = 1; r < primeRounds.length; r++) {
    const pr = primeRounds[r];
    const isFinalRound = r === primeRounds.length - 1;
    for (let i = 0; i < pr.count; i++) {
      cupFixtures.push({
        id: `fix_levain-cup_r${r + 1}_m${i}_${seasonYear}`,
        date: pr.date,
        competition: 'levain-cup' as CupKey,
        competitionName: pr.name,
        seasonId: seasonString,
        round: pr.round,
        ...(isFinalRound ? { isFinal: true } : {}),
        homeClubId: 'tbd',
        awayClubId: 'tbd',
        status: 'upcoming',
        isUserMatch: false
      });
    }
  }

  return cupFixtures;
}

/**
 * Generate European Competitions Fixtures (UCL, UEL, UECL)
 * - 36-club League Phase (8 matchdays for UCL/UEL, 6 matchdays for UECL)
 * - English clubs are eligible!
 * - Knockout phase fixtures (Playoffs, R16, QF, SF, Final)
 * - STRICTLY NO ACL!
 */
export function generateEuropeanCompetitionsFixtures(
  clubs: Record<string, Club>,
  userClubId: string | null = null,
  seasonYear: number = 2026,
  europeanQualifications?: {
    uclClubIds?: string[];
    uelClubIds?: string[];
    ueclClubIds?: string[];
  }
): MatchFixture[] {
  const euroFixtures: MatchFixture[] = [];
  const seasonString = `${seasonYear}/${String(seasonYear + 1).slice(2)}`;

  const resolvedIds = resolveEuropeanParticipantIds(clubs, europeanQualifications);
  const uclClubs = resolvedIds.uclClubIds.map(id => clubs[id]).filter(Boolean);
  const uelClubs = resolvedIds.uelClubIds.map(id => clubs[id]).filter(Boolean);
  const ueclClubs = resolvedIds.ueclClubIds.map(id => clubs[id]).filter(Boolean);

  // UCL 8 Matchdays
  const uclDates = [
    `${seasonYear}-09-16`,
    `${seasonYear}-10-07`,
    `${seasonYear}-10-21`,
    `${seasonYear}-11-04`,
    `${seasonYear}-11-25`,
    `${seasonYear}-12-09`,
    `${seasonYear + 1}-01-20`,
    `${seasonYear + 1}-01-28`
  ];

  if (uclClubs.length >= 18) {
    const half = Math.floor(uclClubs.length / 2);
    uclDates.forEach((dateStr, mdIdx) => {
      const matchday = mdIdx + 1;
      for (let i = 0; i < half; i++) {
        const homeIdx = (i + mdIdx) % uclClubs.length;
        const awayIdx = (uclClubs.length - 1 - i + mdIdx) % uclClubs.length;
        const c1 = uclClubs[homeIdx];
        const c2 = uclClubs[awayIdx === homeIdx ? (awayIdx + 1) % uclClubs.length : awayIdx];
        const isUserMatch = c1.id === userClubId || c2.id === userClubId;
        euroFixtures.push({
          id: `fix_ucl_lp_md${matchday}_m${i}_${seasonYear}`,
          date: dateStr,
          competition: 'ucl',
          competitionName: `UEFAチャンピオンズリーグ リーグフェーズ 第${matchday}節`,
          seasonId: seasonString,
          round: `第${matchday}節`,
          homeClubId: c1.id,
          awayClubId: c2.id,
          status: 'upcoming',
          isUserMatch
        });
      }
    });

    const uclKnockouts = [
      { name: 'UCL 決勝Tプレーオフ 第1戦', round: 'Play-off Leg 1', date: `${seasonYear + 1}-02-16`, count: 8 },
      { name: 'UCL 決勝Tプレーオフ 第2戦', round: 'Play-off Leg 2', date: `${seasonYear + 1}-02-23`, count: 8 },
      { name: 'UCL ラウンド16 第1戦', round: 'Round of 16 Leg 1', date: `${seasonYear + 1}-03-09`, count: 8 },
      { name: 'UCL ラウンド16 第2戦', round: 'Round of 16 Leg 2', date: `${seasonYear + 1}-03-16`, count: 8 },
      { name: 'UCL 準々決勝 第1戦', round: 'Quarter-Final Leg 1', date: `${seasonYear + 1}-04-06`, count: 4 },
      { name: 'UCL 準々決勝 第2戦', round: 'Quarter-Final Leg 2', date: `${seasonYear + 1}-04-13`, count: 4 },
      { name: 'UCL 準決勝 第1戦', round: 'Semi-Final Leg 1', date: `${seasonYear + 1}-04-27`, count: 2 },
      { name: 'UCL 準決勝 第2戦', round: 'Semi-Final Leg 2', date: `${seasonYear + 1}-05-04`, count: 2 },
      { name: 'UCL 決勝 (ミュンヘン)', round: 'Final', date: `${seasonYear + 1}-05-29`, count: 1 }
    ];

    uclKnockouts.forEach(ko => {
      const leg = ko.round.includes('Leg 1') ? 1 : ko.round.includes('Leg 2') ? 2 : undefined;
      const isFinal = ko.round === 'Final';
      for (let m = 0; m < ko.count; m++) {
        euroFixtures.push({
          id: `fix_ucl_${ko.round.toLowerCase().replace(/[^a-z0-9]/g, '_')}_m${m}_${seasonYear}`,
          date: ko.date,
          competition: 'ucl',
          competitionName: ko.name,
          seasonId: seasonString,
          round: ko.round,
          ...(leg ? { leg: leg as 1 | 2 } : {}),
          ...(isFinal ? { isFinal: true } : {}),
          homeClubId: 'tbd',
          awayClubId: 'tbd',
          status: 'upcoming',
          isUserMatch: false
        });
      }
    });
  }

  // UEL 8 Matchdays
  const uelDates = [
    `${seasonYear}-09-17`,
    `${seasonYear}-10-08`,
    `${seasonYear}-10-22`,
    `${seasonYear}-11-05`,
    `${seasonYear}-11-26`,
    `${seasonYear}-12-10`,
    `${seasonYear + 1}-01-21`,
    `${seasonYear + 1}-01-29`
  ];
  if (uelClubs.length >= 18) {
    const half = Math.floor(uelClubs.length / 2);
    uelDates.forEach((dateStr, mdIdx) => {
      const matchday = mdIdx + 1;
      for (let i = 0; i < half; i++) {
        const homeIdx = (i + mdIdx) % uelClubs.length;
        const awayIdx = (uelClubs.length - 1 - i + mdIdx) % uelClubs.length;
        const c1 = uelClubs[homeIdx];
        const c2 = uelClubs[awayIdx === homeIdx ? (awayIdx + 1) % uelClubs.length : awayIdx];
        const isUserMatch = c1.id === userClubId || c2.id === userClubId;
        euroFixtures.push({
          id: `fix_uel_lp_md${matchday}_m${i}_${seasonYear}`,
          date: dateStr,
          competition: 'uel',
          competitionName: `UEFAヨーロッパリーグ リーグフェーズ 第${matchday}節`,
          seasonId: seasonString,
          round: `第${matchday}節`,
          homeClubId: c1.id,
          awayClubId: c2.id,
          status: 'upcoming',
          isUserMatch
        });
      }
    });

    const uelKnockouts = [
      { name: 'UEL 決勝Tプレーオフ 第1戦', round: 'Play-off Leg 1', date: `${seasonYear + 1}-02-18`, count: 8 },
      { name: 'UEL 決勝Tプレーオフ 第2戦', round: 'Play-off Leg 2', date: `${seasonYear + 1}-02-25`, count: 8 },
      { name: 'UEL ラウンド16 第1戦', round: 'Round of 16 Leg 1', date: `${seasonYear + 1}-03-11`, count: 8 },
      { name: 'UEL ラウンド16 第2戦', round: 'Round of 16 Leg 2', date: `${seasonYear + 1}-03-18`, count: 8 },
      { name: 'UEL 準々決勝 第1戦', round: 'Quarter-Final Leg 1', date: `${seasonYear + 1}-04-08`, count: 4 },
      { name: 'UEL 準々決勝 第2戦', round: 'Quarter-Final Leg 2', date: `${seasonYear + 1}-04-15`, count: 4 },
      { name: 'UEL 準決勝 第1戦', round: 'Semi-Final Leg 1', date: `${seasonYear + 1}-04-29`, count: 2 },
      { name: 'UEL 準決勝 第2戦', round: 'Semi-Final Leg 2', date: `${seasonYear + 1}-05-06`, count: 2 },
      { name: 'UEL 決勝 (ビルバオ)', round: 'Final', date: `${seasonYear + 1}-05-26`, count: 1 }
    ];
    uelKnockouts.forEach(ko => {
      const leg = ko.round.includes('Leg 1') ? 1 : ko.round.includes('Leg 2') ? 2 : undefined;
      const isFinal = ko.round === 'Final';
      for (let m = 0; m < ko.count; m++) {
        euroFixtures.push({
          id: `fix_uel_${ko.round.toLowerCase().replace(/[^a-z0-9]/g, '_')}_m${m}_${seasonYear}`,
          date: ko.date,
          competition: 'uel',
          competitionName: ko.name,
          seasonId: seasonString,
          round: ko.round,
          ...(leg ? { leg: leg as 1 | 2 } : {}),
          ...(isFinal ? { isFinal: true } : {}),
          homeClubId: 'tbd',
          awayClubId: 'tbd',
          status: 'upcoming',
          isUserMatch: false
        });
      }
    });
  }

  // UECL 6 Matchdays
  const ueclDates = [
    `${seasonYear}-10-08`,
    `${seasonYear}-10-22`,
    `${seasonYear}-11-05`,
    `${seasonYear}-11-26`,
    `${seasonYear}-12-10`,
    `${seasonYear}-12-17`
  ];
  if (ueclClubs.length >= 18) {
    const half = Math.floor(ueclClubs.length / 2);
    ueclDates.forEach((dateStr, mdIdx) => {
      const matchday = mdIdx + 1;
      for (let i = 0; i < half; i++) {
        const homeIdx = (i + mdIdx) % ueclClubs.length;
        const awayIdx = (ueclClubs.length - 1 - i + mdIdx) % ueclClubs.length;
        const c1 = ueclClubs[homeIdx];
        const c2 = ueclClubs[awayIdx === homeIdx ? (awayIdx + 1) % ueclClubs.length : awayIdx];
        const isUserMatch = c1.id === userClubId || c2.id === userClubId;
        euroFixtures.push({
          id: `fix_uecl_lp_md${matchday}_m${i}_${seasonYear}`,
          date: dateStr,
          competition: 'uecl',
          competitionName: `UEFAカンファレンスリーグ リーグフェーズ 第${matchday}節`,
          seasonId: seasonString,
          round: `第${matchday}節`,
          homeClubId: c1.id,
          awayClubId: c2.id,
          status: 'upcoming',
          isUserMatch
        });
      }
    });

    const ueclKnockouts = [
      { name: 'UECL 決勝Tプレーオフ 第1戦', round: 'Play-off Leg 1', date: `${seasonYear + 1}-02-18`, count: 8 },
      { name: 'UECL 決勝Tプレーオフ 第2戦', round: 'Play-off Leg 2', date: `${seasonYear + 1}-02-25`, count: 8 },
      { name: 'UECL ラウンド16 第1戦', round: 'Round of 16 Leg 1', date: `${seasonYear + 1}-03-11`, count: 8 },
      { name: 'UECL ラウンド16 第2戦', round: 'Round of 16 Leg 2', date: `${seasonYear + 1}-03-18`, count: 8 },
      { name: 'UECL 準々決勝 第1戦', round: 'Quarter-Final Leg 1', date: `${seasonYear + 1}-04-08`, count: 4 },
      { name: 'UECL 準々決勝 第2戦', round: 'Quarter-Final Leg 2', date: `${seasonYear + 1}-04-15`, count: 4 },
      { name: 'UECL 準決勝 第1戦', round: 'Semi-Final Leg 1', date: `${seasonYear + 1}-04-29`, count: 2 },
      { name: 'UECL 準決勝 第2戦', round: 'Semi-Final Leg 2', date: `${seasonYear + 1}-05-06`, count: 2 },
      { name: 'UECL 決勝 (ヴロツワフ)', round: 'Final', date: `${seasonYear + 1}-05-27`, count: 1 }
    ];
    ueclKnockouts.forEach(ko => {
      const leg = ko.round.includes('Leg 1') ? 1 : ko.round.includes('Leg 2') ? 2 : undefined;
      const isFinal = ko.round === 'Final';
      for (let m = 0; m < ko.count; m++) {
        euroFixtures.push({
          id: `fix_uecl_${ko.round.toLowerCase().replace(/[^a-z0-9]/g, '_')}_m${m}_${seasonYear}`,
          date: ko.date,
          competition: 'uecl',
          competitionName: ko.name,
          seasonId: seasonString,
          round: ko.round,
          ...(leg ? { leg: leg as 1 | 2 } : {}),
          ...(isFinal ? { isFinal: true } : {}),
          homeClubId: 'tbd',
          awayClubId: 'tbd',
          status: 'upcoming',
          isUserMatch: false
        });
      }
    });
  }

  return euroFixtures;
}

/**
 * Generate Major European Domestic Cups:
 * - FA Cup, Carabao Cup (England)
 * - Copa del Rey (Spain)
 * - DFB-Pokal (Germany)
 * - Coppa Italia (Italy)
 * - Coupe de France (France)
 */
export function generateDomesticCupFixtures(
  clubs: Record<string, Club>,
  userClubId: string | null = null,
  seasonYear: number = 2026
): MatchFixture[] {
  const domesticFixtures: MatchFixture[] = [];
  const seasonString = `${seasonYear}/${String(seasonYear + 1).slice(2)}`;

  const addCupTournament = (
    cupKey: CupKey,
    cupName: string,
    eligibleClubIds: string[],
    rounds: { name: string; round: string; date: string; count: number }[]
  ) => {
    const r1 = rounds[0];
    const desiredTeams = Math.max(4, r1.count * 2);
    const seeded = pickSeededCupClubs(eligibleClubIds, clubs, userClubId, desiredTeams);
    if (seeded.length < 4) return;

    const actualPairsR1 = Math.floor(seeded.length / 2);
    for (let i = 0; i < actualPairsR1; i++) {
      const c1Id = seeded[i * 2];
      const c2Id = seeded[i * 2 + 1];
      domesticFixtures.push({
        id: `fix_${cupKey}_r1_m${i}_${seasonYear}`,
        date: r1.date,
        competition: cupKey,
        competitionName: `${cupName} ${r1.name}`,
        seasonId: seasonString,
        round: r1.round,
        homeClubId: c1Id,
        awayClubId: c2Id,
        status: 'upcoming',
        isUserMatch: Boolean(userClubId && (c1Id === userClubId || c2Id === userClubId))
      });
    }

    // Strict 2:1 halving progression so every winner always feeds r+1 without deadlocks
    let prevCount = actualPairsR1;
    for (let r = 1; r < rounds.length; r++) {
      const rnd = rounds[r];
      const nextCount = Math.max(1, Math.floor(prevCount / 2));
      const isFinalRound = r === rounds.length - 1 || rnd.round === 'Final';
      for (let m = 0; m < nextCount; m++) {
        domesticFixtures.push({
          id: `fix_${cupKey}_r${r + 1}_m${m}_${seasonYear}`,
          date: rnd.date,
          competition: cupKey,
          competitionName: `${cupName} ${rnd.name}`,
          seasonId: seasonString,
          round: rnd.round,
          ...(isFinalRound ? { isFinal: true } : {}),
          homeClubId: 'tbd',
          awayClubId: 'tbd',
          status: 'upcoming',
          isUserMatch: false
        });
      }
      prevCount = nextCount;
    }
  };

  // 1. FA Cup (England) - Exact 32->16->8->4->2->1 bracket (5 rounds: 16 -> 8 -> 4 -> 2 -> 1)
  const engClubs = Object.values(clubs).filter(c => c.league === 'premier-league' || c.league === 'championship').map(c => c.id);
  addCupTournament('fa-cup', 'FAカップ', engClubs, [
    { name: '3回戦 (R32)', round: 'Round of 32', date: `${seasonYear + 1}-01-09`, count: 16 },
    { name: '4回戦 (ベスト16)', round: 'Round of 16', date: `${seasonYear + 1}-01-30`, count: 8 },
    { name: '準々決勝', round: 'Quarter-Final', date: `${seasonYear + 1}-02-27`, count: 4 },
    { name: '準決勝 (ウェンブリー)', round: 'Semi-Final', date: `${seasonYear + 1}-04-24`, count: 2 },
    { name: '決勝 (ウェンブリー)', round: 'Final', date: `${seasonYear + 1}-05-15`, count: 1 }
  ]);

  // 2. Carabao Cup (England) - Exact 32->16->8->4->2->1 bracket
  addCupTournament('carabao-cup', 'カラバオカップ', engClubs, [
    { name: '2回戦 (R32)', round: 'Round of 32', date: `${seasonYear}-08-25`, count: 16 },
    { name: '4回戦 (ベスト16)', round: 'Round of 16', date: `${seasonYear}-10-28`, count: 8 },
    { name: '準々決勝', round: 'Quarter-Final', date: `${seasonYear}-12-16`, count: 4 },
    { name: '準決勝', round: 'Semi-Final', date: `${seasonYear + 1}-01-13`, count: 2 },
    { name: '決勝 (ウェンブリー)', round: 'Final', date: `${seasonYear + 1}-02-28`, count: 1 }
  ]);

  // 3. Copa del Rey (Spain) - Exact 32->16->8->4->2->1 bracket
  const espClubs = Object.values(clubs).filter(c => c.league === 'laliga' || c.league === 'segunda-division').map(c => c.id);
  addCupTournament('copa-del-rey', 'コパ・デル・レイ', espClubs, [
    { name: 'ラウンド32', round: 'Round of 32', date: `${seasonYear}-10-29`, count: 16 },
    { name: 'ベスト16', round: 'Round of 16', date: `${seasonYear + 1}-01-13`, count: 8 },
    { name: '準々決勝', round: 'Quarter-Final', date: `${seasonYear + 1}-02-03`, count: 4 },
    { name: '準決勝', round: 'Semi-Final', date: `${seasonYear + 1}-03-04`, count: 2 },
    { name: '決勝 (セビージャ)', round: 'Final', date: `${seasonYear + 1}-04-25`, count: 1 }
  ]);

  // 4. DFB-Pokal (Germany) - Exact 32->16->8->4->2->1 bracket
  const gerClubs = Object.values(clubs).filter(c => c.league === 'bundesliga' || c.league === '2-bundesliga').map(c => c.id);
  addCupTournament('dfb-pokal', 'DFBポカール', gerClubs, [
    { name: '2回戦 (R32)', round: 'Round of 32', date: `${seasonYear}-10-28`, count: 16 },
    { name: 'ベスト16', round: 'Round of 16', date: `${seasonYear}-12-02`, count: 8 },
    { name: '準々決勝', round: 'Quarter-Final', date: `${seasonYear + 1}-02-03`, count: 4 },
    { name: '準決勝', round: 'Semi-Final', date: `${seasonYear + 1}-04-21`, count: 2 },
    { name: '決勝 (ベルリン)', round: 'Final', date: `${seasonYear + 1}-05-22`, count: 1 }
  ]);

  // 5. Coppa Italia (Italy) - Exact 32->16->8->4->2->1 bracket
  const itaClubs = Object.values(clubs).filter(c => c.league === 'serie-a' || c.league === 'serie-b').map(c => c.id);
  addCupTournament('coppa-italia', 'コッパ・イタリア', itaClubs, [
    { name: 'ラウンド32', round: 'Round of 32', date: `${seasonYear}-09-23`, count: 16 },
    { name: 'ベスト16', round: 'Round of 16', date: `${seasonYear}-12-03`, count: 8 },
    { name: '準々決勝', round: 'Quarter-Final', date: `${seasonYear + 1}-01-07`, count: 4 },
    { name: '準決勝', round: 'Semi-Final', date: `${seasonYear + 1}-04-01`, count: 2 },
    { name: '決勝 (ローマ)', round: 'Final', date: `${seasonYear + 1}-05-19`, count: 1 }
  ]);

  // 6. Coupe de France (France) - Exact 32->16->8->4->2->1 bracket
  const fraClubs = Object.values(clubs).filter(c => c.league === 'ligue-1' || c.league === 'ligue-2').map(c => c.id);
  addCupTournament('coupe-de-france', 'クープ・ドゥ・フランス', fraClubs, [
    { name: 'ラウンド32', round: 'Round of 32', date: `${seasonYear + 1}-01-03`, count: 16 },
    { name: 'ベスト16', round: 'Round of 16', date: `${seasonYear + 1}-02-04`, count: 8 },
    { name: '準々決勝', round: 'Quarter-Final', date: `${seasonYear + 1}-03-04`, count: 4 },
    { name: '準決勝', round: 'Semi-Final', date: `${seasonYear + 1}-04-22`, count: 2 },
    { name: '決勝 (サンドニ)', round: 'Final', date: `${seasonYear + 1}-05-22`, count: 1 }
  ]);

  // 7. Türkiye Kupası (Turkey) - Exact 16->8->4->2->1 bracket
  const turkClubs = Object.values(clubs).filter(c => c.league === 'super-lig').map(c => c.id);
  addCupTournament('turkey-cup', 'テュルキエ・クパス', turkClubs, [
    { name: 'ベスト16', round: 'Round of 16', date: `${seasonYear + 1}-01-14`, count: 8 },
    { name: '準々決勝', round: 'Quarter-Final', date: `${seasonYear + 1}-02-11`, count: 4 },
    { name: '準決勝', round: 'Semi-Final', date: `${seasonYear + 1}-04-21`, count: 2 },
    { name: '決勝 (アタテュルク)', round: 'Final', date: `${seasonYear + 1}-05-19`, count: 1 }
  ]);

  // 8. Taça de Portugal (Portugal) - Exact 16->8->4->2->1 bracket
  const porClubs = Object.values(clubs).filter(c => c.league === 'primeira-liga').map(c => c.id);
  addCupTournament('taca-de-portugal', 'タッサ・デ・ポルトガル', porClubs, [
    { name: 'ベスト16', round: 'Round of 16', date: `${seasonYear}-12-18`, count: 8 },
    { name: '準々決勝', round: 'Quarter-Final', date: `${seasonYear + 1}-02-11`, count: 4 },
    { name: '準決勝', round: 'Semi-Final', date: `${seasonYear + 1}-04-21`, count: 2 },
    { name: '決勝 (ジャモール)', round: 'Final', date: `${seasonYear + 1}-05-23`, count: 1 }
  ]);

  // 9. KNVB Beker (Netherlands) - Exact 16->8->4->2->1 bracket
  const nedClubs = Object.values(clubs).filter(c => c.league === 'eredivisie').map(c => c.id);
  addCupTournament('knvb-beker', 'KNVBカップ', nedClubs, [
    { name: 'ベスト16', round: 'Round of 16', date: `${seasonYear + 1}-01-14`, count: 8 },
    { name: '準々決勝', round: 'Quarter-Final', date: `${seasonYear + 1}-02-04`, count: 4 },
    { name: '準決勝', round: 'Semi-Final', date: `${seasonYear + 1}-03-03`, count: 2 },
    { name: '決勝 (ロッテルダム)', round: 'Final', date: `${seasonYear + 1}-04-18`, count: 1 }
  ]);

  // 10. Croky Cup (Belgian Cup) - Exact 16->8->4->2->1 bracket
  const belClubs = Object.values(clubs).filter(c => c.league === 'pro-league').map(c => c.id);
  addCupTournament('belgian-cup', 'ベルギーカップ (Croky Cup)', belClubs, [
    { name: 'ベスト16', round: 'Round of 16', date: `${seasonYear}-12-04`, count: 8 },
    { name: '準々決勝', round: 'Quarter-Final', date: `${seasonYear + 1}-01-15`, count: 4 },
    { name: '準決勝', round: 'Semi-Final', date: `${seasonYear + 1}-02-10`, count: 2 },
    { name: '決勝 (ボードゥアン)', round: 'Final', date: `${seasonYear + 1}-05-01`, count: 1 }
  ]);

  return domesticFixtures;
}

/**
 * Resolves any exact same-day club double-bookings by moving lower-priority concrete fixtures
 * to the nearest conflict-free date for both participating clubs.
 */
export function deconflictClubFixtureDates(fixtures: MatchFixture[], seasonYear: number): MatchFixture[] {
  const priorityScore = (comp: string): number => {
    if (comp === 'ucl' || comp === 'uel' || comp === 'uecl') return 4;
    if (
      comp.includes('cup') ||
      ['copa-del-rey', 'coppa-italia', 'dfb-pokal', 'coupe-de-france', 'taca-de-portugal', 'knvb-beker'].includes(comp)
    ) {
      return 3;
    }
    if (comp === 'pre-season') return 1;
    return 2;
  };

  const occupiedDatesByClub = new Map<string, Set<string>>();
  const addOccupied = (clubId: string, date: string) => {
    if (!clubId || clubId === 'tbd') return;
    if (!occupiedDatesByClub.has(clubId)) occupiedDatesByClub.set(clubId, new Set());
    occupiedDatesByClub.get(clubId)!.add(date);
  };
  const isOccupied = (clubId: string, date: string) =>
    Boolean(clubId && clubId !== 'tbd' && occupiedDatesByClub.get(clubId)?.has(date));

  const sorted = [...fixtures].sort((a, b) => {
    const pDiff = priorityScore(b.competition) - priorityScore(a.competition);
    if (pDiff !== 0) return pDiff;
    return a.date.localeCompare(b.date);
  });

  const parseDayNumFast = (iso: string): number => {
    if (!iso || iso.length < 10) return NaN;
    const y = (iso.charCodeAt(0) - 48) * 1000 + (iso.charCodeAt(1) - 48) * 100 + (iso.charCodeAt(2) - 48) * 10 + (iso.charCodeAt(3) - 48);
    const m = (iso.charCodeAt(5) - 48) * 10 + (iso.charCodeAt(6) - 48);
    const d = (iso.charCodeAt(8) - 48) * 10 + (iso.charCodeAt(9) - 48);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  };
  const formatDayNumFast = (dayNum: number): string => {
    const dt = new Date(dayNum * 86400000);
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth() + 1;
    const d = dt.getUTCDate();
    return `${y}-${m < 10 ? '0' : ''}${m}-${d < 10 ? '0' : ''}${d}`;
  };

  const hardMaxIso = `${seasonYear + 1}-06-15`;
  const hardMinIso = `${seasonYear}-07-01`;
  const offsets = [1, 2, -1, 3, -2, 4, -3, 5, 6, 7];

  for (const fix of sorted) {
    if (fix.status === 'finished' || !fix.homeClubId || !fix.awayClubId || fix.homeClubId === 'tbd' || fix.awayClubId === 'tbd') {
      addOccupied(fix.homeClubId, fix.date);
      addOccupied(fix.awayClubId, fix.date);
      continue;
    }

    if (!isOccupied(fix.homeClubId, fix.date) && !isOccupied(fix.awayClubId, fix.date)) {
      addOccupied(fix.homeClubId, fix.date);
      addOccupied(fix.awayClubId, fix.date);
      continue;
    }

    const isJLeagueFix = fix.competition === 'j1-league' || fix.competition === 'j2-league' || fix.competition === 'j3-league';
    const baseDayNum = parseDayNumFast(fix.date);
    if (!Number.isNaN(baseDayNum)) {
      for (let i = 0; i < offsets.length; i++) {
        const iso = formatDayNumFast(baseDayNum + offsets[i]);
        if (iso < hardMinIso || iso > hardMaxIso) continue;
        if (isClubFifaBreakDate(iso, seasonYear)) continue;
        if (isJLeagueFix && isDateInJLeagueWinterBreak(iso, fix.competition, seasonYear)) continue;
        if (!isOccupied(fix.homeClubId, iso) && !isOccupied(fix.awayClubId, iso)) {
          fix.date = iso;
          break;
        }
      }
    }
    addOccupied(fix.homeClubId, fix.date);
    addOccupied(fix.awayClubId, fix.date);
  }

  sorted.sort((a, b) => a.date.localeCompare(b.date));
  return sorted;
}

/**
 * Main Schedule Generator: Generates all league and cup fixtures for the season.
 * Guarantees exact 2*(N-1) matchdays for each league without discrepancy.
 */
export function generateSeasonFixtures(
  clubs: Record<string, Club>, 
  userClubId: string | null,
  seasonYear: number = 2026,
  manager?: ManagerProfile,
  selectedTourId?: string,
  europeanQualifications?: {
    uclClubIds?: string[];
    uelClubIds?: string[];
    ueclClubIds?: string[];
  }
): MatchFixture[] {
  const fixtures: MatchFixture[] = [];
  const seasonString = `${seasonYear}/${String(seasonYear + 1).slice(2)}`;

  // 1. Pre-Season matches for user club (July 10, 20, 30 of every seasonYear)
  if (userClubId && clubs[userClubId]) {
    const psFixtures = generatePreSeasonFixtures(clubs, userClubId, seasonYear, manager, selectedTourId);
    psFixtures.forEach(f => { f.seasonId = seasonString; });
    fixtures.push(...psFixtures);
  }

  // 2. Group domestic clubs by league (exclude free_agent and UEFA tournament-only Group B clubs)
  const leagues: Record<string, Club[]> = {};
  Object.values(clubs).forEach(c => {
    if (!c || c.id === 'free_agent' || c.isTournamentOnly || (c.league as string) === 'uefa-tournament') return;
    if (!leagues[c.league]) leagues[c.league] = [];
    leagues[c.league].push(c);
  });

  // 3. Generate mathematically exact round-robin schedule for each league
  Object.entries(leagues).forEach(([leagueKey, leagueClubs]) => {
    const n = leagueClubs.length;
    if (n < 2) return;

    const adjustedClubs = [...leagueClubs];
    if (adjustedClubs.length % 2 !== 0) {
      adjustedClubs.pop();
    }

    const roundCount = 2 * (adjustedClubs.length - 1);
    const roundDates =
      leagueKey === 'j1-league' || leagueKey === 'j2-league' || leagueKey === 'j3-league'
        ? generateJLeagueRoundDates(leagueKey, seasonYear, roundCount)
        : generateCalendarDatesForRounds(seasonYear, roundCount);
    const roundPairs = generateRoundRobinPairs(adjustedClubs);

    roundPairs.forEach((matches, roundIdx) => {
      const matchDate = roundDates[roundIdx] || roundDates[roundDates.length - 1];
      const matchdayNumber = roundIdx + 1;

      matches.forEach((m, matchIdx) => {
        const isUserMatch = m.home.id === userClubId || m.away.id === userClubId;
        const leagueDisplayName = m.home.league.toUpperCase().replace('-', ' ');

        fixtures.push({
          id: `fix_${leagueKey}_s${seasonYear}_r${matchdayNumber}_m${matchIdx}`,
          date: matchDate,
          competition: leagueKey as LeagueKey,
          competitionName: `${leagueDisplayName} 第${matchdayNumber}節`,
          seasonId: seasonString,
          round: `第${matchdayNumber}節`,
          homeClubId: m.home.id,
          awayClubId: m.away.id,
          status: 'upcoming',
          isUserMatch
        });
      });
    });
  });

  // 4. J-League Domestic Cups: Emperor's Cup and Levain Cup
  const emperorsFixtures = generateEmperorsCupFixtures(clubs, userClubId, seasonYear);
  emperorsFixtures.forEach(f => { f.seasonId = seasonString; });
  fixtures.push(...emperorsFixtures);

  const levainFixtures = generateLevainCupFixtures(clubs, userClubId, seasonYear);
  levainFixtures.forEach(f => { f.seasonId = seasonString; });
  fixtures.push(...levainFixtures);

  // 5. European Competitions: UCL, UEL, UECL (STRICTLY NO ACL!)
  const euroFixtures = generateEuropeanCompetitionsFixtures(clubs, userClubId, seasonYear, europeanQualifications);
  fixtures.push(...euroFixtures);

  // 6. European Domestic Cups: FA Cup, Carabao, Copa, Pokal, Coppa, Coupe, etc.
  const domCupsFixtures = generateDomesticCupFixtures(clubs, userClubId, seasonYear);
  fixtures.push(...domCupsFixtures);

  // 7. De-conflict same-day club double-bookings & Sort chronologically
  return deconflictClubFixtureDates(fixtures, seasonYear);
}
