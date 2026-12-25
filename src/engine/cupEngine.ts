/**
 * Comprehensive Cup Tournaments Engine
 * 
 * Supports 11 Official Tournaments:
 * - Japan: 天皇杯 (Emperor's Cup), JリーグYBCルヴァンカップ (Levain Cup)
 * - England: FAカップ (FA Cup), カラバオカップ (Carabao Cup)
 * - Spain: コパ・デル・レイ (Copa del Rey)
 * - Germany: DFBポカール (DFB-Pokal)
 * - Italy: コッパ・イタリア (Coppa Italia)
 * - France: クープ・ドゥ・フランス (Coupe de France)
 * - Europe: UEFAチャンピオンズリーグ (UCL), UEFAヨーロッパリーグ (UEL), UEFAカンファレンスリーグ (UECL)
 * 
 * STRICT COMPLIANCE:
 * - ACL (AFC Champions League) is STRICTLY PROHIBITED and NEVER generated.
 * - UCL features real 36-club League Phase table and knockout bracket.
 * - English clubs are eligible for European competitions.
 * - Tournaments start in 'not_started' state prior to their official start date.
 * - NO matches, winners, finalists, or completed rounds are fabricated before scheduled dates.
 */

import { Club, MatchFixture, CupKey, GameWorldState, StandingsRow, TournamentCompetition, TournamentRound, TournamentStatus, PenaltyShootoutResult } from '../types/game';
import { resolveEuropeanParticipantIds } from '../data/europeanCompetitionClubs2026';

export interface CupTournamentMeta {
  id: CupKey;
  name: string;
  shortName: string;
  country: string;
  logo: string;
  format: 'european-league-phase' | 'knockout-bracket';
  startDateMonthDay: string; // e.g. "09-15"
  endDateMonthDay: string;   // e.g. "05-29"
  rounds: { name: string; dateMonthDay: string; matchCount: number; isTwoLegged?: boolean }[];
}

export const SUPPORTED_CUPS: CupTournamentMeta[] = [
  // Europe
  {
    id: 'ucl',
    name: 'UEFAチャンピオンズリーグ (UCL)',
    shortName: 'UCL',
    country: '欧州',
    logo: '🏆',
    format: 'european-league-phase',
    startDateMonthDay: '09-15',
    endDateMonthDay: '05-29',
    rounds: [
      { name: 'リーグフェーズ (全8節)', dateMonthDay: '09-15', matchCount: 18 },
      { name: '決勝Tプレーオフ (2試合制)', dateMonthDay: '02-16', matchCount: 8, isTwoLegged: true },
      { name: 'ラウンド16 (2試合制)', dateMonthDay: '03-09', matchCount: 8, isTwoLegged: true },
      { name: '準々決勝 (2試合制)', dateMonthDay: '04-06', matchCount: 4, isTwoLegged: true },
      { name: '準決勝 (2試合制)', dateMonthDay: '04-27', matchCount: 2, isTwoLegged: true },
      { name: '決勝 (ミュンヘン・一発勝負)', dateMonthDay: '05-29', matchCount: 1 }
    ]
  },
  {
    id: 'uel',
    name: 'UEFAヨーロッパリーグ (UEL)',
    shortName: 'UEL',
    country: '欧州',
    logo: '🥈',
    format: 'european-league-phase',
    startDateMonthDay: '09-23',
    endDateMonthDay: '05-26',
    rounds: [
      { name: 'リーグフェーズ (全8節)', dateMonthDay: '09-23', matchCount: 18 },
      { name: '決勝Tプレーオフ (2試合制)', dateMonthDay: '02-18', matchCount: 8, isTwoLegged: true },
      { name: 'ラウンド16 (2試合制)', dateMonthDay: '03-11', matchCount: 8, isTwoLegged: true },
      { name: '準々決勝 (2試合制)', dateMonthDay: '04-08', matchCount: 4, isTwoLegged: true },
      { name: '準決勝 (2試合制)', dateMonthDay: '04-29', matchCount: 2, isTwoLegged: true },
      { name: '決勝 (ビルバオ・一発勝負)', dateMonthDay: '05-26', matchCount: 1 }
    ]
  },
  {
    id: 'uecl',
    name: 'UEFAカンファレンスリーグ (UECL)',
    shortName: 'UECL',
    country: '欧州',
    logo: '🥉',
    format: 'european-league-phase',
    startDateMonthDay: '10-01',
    endDateMonthDay: '05-27',
    rounds: [
      { name: 'リーグフェーズ (全6節)', dateMonthDay: '10-01', matchCount: 18 },
      { name: '決勝Tプレーオフ (2試合制)', dateMonthDay: '02-18', matchCount: 8, isTwoLegged: true },
      { name: 'ラウンド16 (2試合制)', dateMonthDay: '03-11', matchCount: 8, isTwoLegged: true },
      { name: '準々決勝 (2試合制)', dateMonthDay: '04-08', matchCount: 4, isTwoLegged: true },
      { name: '準決勝 (2試合制)', dateMonthDay: '04-29', matchCount: 2, isTwoLegged: true },
      { name: '決勝 (ヴロツワフ・一発勝負)', dateMonthDay: '05-27', matchCount: 1 }
    ]
  },
  // England
  {
    id: 'fa-cup',
    name: 'エミレーツ FAカップ (FA Cup)',
    shortName: 'FAカップ',
    country: 'イングランド',
    logo: '👑',
    format: 'knockout-bracket',
    startDateMonthDay: '01-09',
    endDateMonthDay: '05-15',
    rounds: [
      { name: '3回戦 (R32)', dateMonthDay: '01-09', matchCount: 16 },
      { name: '4回戦 (ベスト16)', dateMonthDay: '01-30', matchCount: 8 },
      { name: '準々決勝', dateMonthDay: '02-27', matchCount: 4 },
      { name: '準決勝 (ウェンブリー)', dateMonthDay: '04-24', matchCount: 2 },
      { name: '決勝 (ウェンブリー)', dateMonthDay: '05-15', matchCount: 1 }
    ]
  },
  {
    id: 'carabao-cup',
    name: 'カラバオカップ (EFL Cup)',
    shortName: 'カラバオ杯',
    country: 'イングランド',
    logo: '🦁',
    format: 'knockout-bracket',
    startDateMonthDay: '08-25',
    endDateMonthDay: '02-28',
    rounds: [
      { name: '2回戦 (R32)', dateMonthDay: '08-25', matchCount: 16 },
      { name: '4回戦 (ベスト16)', dateMonthDay: '10-28', matchCount: 8 },
      { name: '準々決勝', dateMonthDay: '12-16', matchCount: 4 },
      { name: '準決勝', dateMonthDay: '01-13', matchCount: 2 },
      { name: '決勝 (ウェンブリー)', dateMonthDay: '02-28', matchCount: 1 }
    ]
  },
  // Spain
  {
    id: 'copa-del-rey',
    name: 'コパ・デル・レイ (スペイン国王杯)',
    shortName: 'コパ・デル・レイ',
    country: 'スペイン',
    logo: '⚔️',
    format: 'knockout-bracket',
    startDateMonthDay: '10-29',
    endDateMonthDay: '04-25',
    rounds: [
      { name: 'ラウンド32', dateMonthDay: '10-29', matchCount: 16 },
      { name: 'ベスト16', dateMonthDay: '01-13', matchCount: 8 },
      { name: '準々決勝', dateMonthDay: '02-03', matchCount: 4 },
      { name: '準決勝', dateMonthDay: '03-04', matchCount: 2 },
      { name: '決勝 (セビージャ・カルトゥハ)', dateMonthDay: '04-25', matchCount: 1 }
    ]
  },
  // Germany
  {
    id: 'dfb-pokal',
    name: 'DFBポカール (ドイツカップ)',
    shortName: 'DFBポカール',
    country: 'ドイツ',
    logo: '🦅',
    format: 'knockout-bracket',
    startDateMonthDay: '10-28',
    endDateMonthDay: '05-22',
    rounds: [
      { name: '2回戦 (R32)', dateMonthDay: '10-28', matchCount: 16 },
      { name: 'ベスト16', dateMonthDay: '12-02', matchCount: 8 },
      { name: '準々決勝', dateMonthDay: '02-03', matchCount: 4 },
      { name: '準決勝', dateMonthDay: '04-21', matchCount: 2 },
      { name: '決勝 (ベルリン・オリンピアシュタディオン)', dateMonthDay: '05-22', matchCount: 1 }
    ]
  },
  // Italy
  {
    id: 'coppa-italia',
    name: 'コッパ・イタリア (イタリア杯)',
    shortName: 'コッパ・イタリア',
    country: 'イタリア',
    logo: '🇮🇹',
    format: 'knockout-bracket',
    startDateMonthDay: '09-23',
    endDateMonthDay: '05-19',
    rounds: [
      { name: 'ラウンド32', dateMonthDay: '09-23', matchCount: 16 },
      { name: 'ベスト16', dateMonthDay: '12-03', matchCount: 8 },
      { name: '準々決勝', dateMonthDay: '01-07', matchCount: 4 },
      { name: '準決勝', dateMonthDay: '04-01', matchCount: 2 },
      { name: '決勝 (スタディオ・オリンピコ)', dateMonthDay: '05-19', matchCount: 1 }
    ]
  },
  // France
  {
    id: 'coupe-de-france',
    name: 'クープ・ドゥ・フランス (フランス杯)',
    shortName: 'クープ・ドゥ・フランス',
    country: 'フランス',
    logo: '🐓',
    format: 'knockout-bracket',
    startDateMonthDay: '01-03',
    endDateMonthDay: '05-22',
    rounds: [
      { name: 'ラウンド32', dateMonthDay: '01-03', matchCount: 16 },
      { name: 'ベスト16', dateMonthDay: '02-04', matchCount: 8 },
      { name: '準々決勝', dateMonthDay: '03-04', matchCount: 4 },
      { name: '準決勝', dateMonthDay: '04-22', matchCount: 2 },
      { name: '決勝 (サンドニ)', dateMonthDay: '05-22', matchCount: 1 }
    ]
  },
  // Japan
  {
    id: 'emperors-cup',
    name: '天皇杯 JFA 全日本サッカー選手権',
    shortName: '天皇杯',
    country: '日本',
    logo: '🇯🇵',
    format: 'knockout-bracket',
    startDateMonthDay: '09-02',
    endDateMonthDay: '01-01',
    rounds: [
      { name: '3回戦 (R32)', dateMonthDay: '09-02', matchCount: 16 },
      { name: 'ラウンド16', dateMonthDay: '10-14', matchCount: 8 },
      { name: '準々決勝', dateMonthDay: '11-04', matchCount: 4 },
      { name: '準決勝', dateMonthDay: '12-12', matchCount: 2 },
      { name: '決勝 (国立競技場)', dateMonthDay: '01-01', matchCount: 1 }
    ]
  },
  {
    id: 'levain-cup',
    name: 'Jリーグ YBC ルヴァンカップ',
    shortName: 'ルヴァンカップ',
    country: '日本',
    logo: '🏆',
    format: 'knockout-bracket',
    startDateMonthDay: '08-26',
    endDateMonthDay: '11-18',
    rounds: [
      { name: '1stラウンド (R16)', dateMonthDay: '08-26', matchCount: 8 },
      { name: 'プライムステージ 準々決勝', dateMonthDay: '09-09', matchCount: 4 },
      { name: 'プライムステージ 準決勝', dateMonthDay: '10-24', matchCount: 2 },
      { name: '決勝 (国立競技場)', dateMonthDay: '11-18', matchCount: 1 }
    ]
  },
  // Turkey
  {
    id: 'turkey-cup',
    name: 'テュルキエ・クパス (トルコカップ)',
    shortName: 'トルコ杯',
    country: 'トルコ',
    logo: '🇹🇷',
    format: 'knockout-bracket',
    startDateMonthDay: '01-14',
    endDateMonthDay: '05-19',
    rounds: [
      { name: 'ベスト16', dateMonthDay: '01-14', matchCount: 8 },
      { name: '準々決勝', dateMonthDay: '02-11', matchCount: 4 },
      { name: '準決勝', dateMonthDay: '04-21', matchCount: 2 },
      { name: '決勝 (アタテュルク)', dateMonthDay: '05-19', matchCount: 1 }
    ]
  },
  // Portugal
  {
    id: 'taca-de-portugal',
    name: 'タッサ・デ・ポルトガル (ポルトガル杯)',
    shortName: 'タッサ杯',
    country: 'ポルトガル',
    logo: '🇵🇹',
    format: 'knockout-bracket',
    startDateMonthDay: '12-18',
    endDateMonthDay: '05-23',
    rounds: [
      { name: 'ベスト16', dateMonthDay: '12-18', matchCount: 8 },
      { name: '準々決勝', dateMonthDay: '02-11', matchCount: 4 },
      { name: '準決勝', dateMonthDay: '04-21', matchCount: 2 },
      { name: '決勝 (ジャモール)', dateMonthDay: '05-23', matchCount: 1 }
    ]
  },
  // Netherlands
  {
    id: 'knvb-beker',
    name: 'KNVBベーカー (オランダカップ)',
    shortName: 'KNVB杯',
    country: 'オランダ',
    logo: '🇳🇱',
    format: 'knockout-bracket',
    startDateMonthDay: '01-14',
    endDateMonthDay: '04-18',
    rounds: [
      { name: 'ベスト16', dateMonthDay: '01-14', matchCount: 8 },
      { name: '準々決勝', dateMonthDay: '02-04', matchCount: 4 },
      { name: '準決勝', dateMonthDay: '03-03', matchCount: 2 },
      { name: '決勝 (ロッテルダム)', dateMonthDay: '04-18', matchCount: 1 }
    ]
  },
  // Belgium
  {
    id: 'belgian-cup',
    name: 'クロッキーカップ (ベルギーカップ)',
    shortName: 'ベルギー杯',
    country: 'ベルギー',
    logo: '🇧🇪',
    format: 'knockout-bracket',
    startDateMonthDay: '12-04',
    endDateMonthDay: '05-01',
    rounds: [
      { name: 'ベスト16', dateMonthDay: '12-04', matchCount: 8 },
      { name: '準々決勝', dateMonthDay: '01-15', matchCount: 4 },
      { name: '準決勝', dateMonthDay: '02-10', matchCount: 2 },
      { name: '決勝 (ボードゥアン国王競技場)', dateMonthDay: '05-01', matchCount: 1 }
    ]
  }
];

export interface BracketMatchNode {
  fixtureId: string;
  roundName: string;
  homeClubId: string;
  homeClubName: string;
  homeScore?: number;
  awayClubId: string;
  awayClubName: string;
  awayScore?: number;
  winnerClubId?: string;
  date: string;
  status: 'upcoming' | 'playing' | 'finished';
  isTwoLegged?: boolean;
  firstLegScore?: string;
  secondLegScore?: string;
  aggregateScore?: string;
  extraTimePlayed?: boolean;
  penaltyShootout?: PenaltyShootoutResult;
}

/**
 * Returns whether a cup is currently started, ongoing, or finished
 */
export function getTournamentStatus(
  cupId: CupKey,
  currentDate: string,
  seasonYear: number = 2026,
  championClubId?: string
): { status: TournamentStatus; startDate: string; endDate: string; statusLabel: string } {
  const meta = SUPPORTED_CUPS.find(c => c.id === cupId) || SUPPORTED_CUPS[0];
  const startMonth = parseInt(meta.startDateMonthDay.split('-')[0], 10);
  const endMonth = parseInt(meta.endDateMonthDay.split('-')[0], 10);

  const startYear = startMonth >= 7 ? seasonYear : seasonYear + 1;
  const endYear = endMonth >= 7 && endMonth <= 12 ? seasonYear : seasonYear + 1;

  const startDate = `${startYear}-${meta.startDateMonthDay}`;
  const endDate = `${endYear}-${meta.endDateMonthDay}`;

  if (championClubId) {
    return { status: 'completed', startDate, endDate, statusLabel: '大会終了 (優勝決定)' };
  }

  if (currentDate < startDate) {
    return { status: 'not_started', startDate, endDate, statusLabel: '未開始 (開幕前)' };
  }

  if (currentDate > endDate) {
    return { status: 'completed', startDate, endDate, statusLabel: '大会終了' };
  }

  return { status: 'in_progress', startDate, endDate, statusLabel: '開催中' };
}

/**
 * Generate European League Phase (36 teams) Standings
 * If tournament has NOT reached matchdays or 0 matches played, displays 0-0-0 with NO fake games.
 */
export function isFixtureInSeason(fixture: MatchFixture, seasonString: string): boolean {
  if (fixture.seasonId) return fixture.seasonId === seasonString;
  const seasonYear = parseInt(seasonString.split('/')[0], 10) || 2026;
  const startIso = `${seasonYear}-07-01`;
  const endIso = `${seasonYear + 1}-06-30`;
  return fixture.date >= startIso && fixture.date <= endIso;
}

/**
 * Generate European League Phase (36 teams) Standings
 * If tournament has NOT reached matchdays or 0 matches played, displays 0-0-0 with NO fake games.
 */
export function getEuropeanLeaguePhaseStandings(
  cupId: 'ucl' | 'uel' | 'uecl',
  clubs: Record<string, Club>,
  fixtures: MatchFixture[],
  options?: {
    seasonId?: string;
    participantClubIds?: string[];
    europeanQualifications?: {
      uclClubIds?: string[];
      uelClubIds?: string[];
      ueclClubIds?: string[];
    };
  }
): StandingsRow[] {
  let sliceClubs: Club[] = [];
  if (options?.participantClubIds && options.participantClubIds.length >= 18) {
    sliceClubs = options.participantClubIds.map(id => clubs[id]).filter(Boolean);
  } else {
    const resolved = resolveEuropeanParticipantIds(clubs, options?.europeanQualifications);
    const targetIds = cupId === 'ucl'
      ? resolved.uclClubIds
      : cupId === 'uel'
        ? resolved.uelClubIds
        : resolved.ueclClubIds;
    sliceClubs = targetIds.map(id => clubs[id]).filter(Boolean);
  }

  // Fallback for synthetic mini-test worlds with <36 clubs
  if (sliceClubs.length < 18) {
    const fallbackPool = Object.values(clubs)
      .filter(c =>
        c &&
        c.id !== 'free_agent' &&
        !c.isTournamentOnly &&
        ['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1', 'super-lig', 'primeira-liga', 'eredivisie', 'pro-league'].includes(c.league)
      )
      .sort((a, b) => (b.reputation || 50) - (a.reputation || 50));
    const used = new Set(sliceClubs.map(c => c.id));
    for (const c of fallbackPool) {
      if (sliceClubs.length >= 36) break;
      if (!used.has(c.id)) {
        used.add(c.id);
        sliceClubs.push(c);
      }
    }
  }

  // Check actual finished League Phase cup matches in fixtures (strictly exclude Play-off / Knockout rounds)
  const isKnockoutFixture = (f: MatchFixture): boolean => {
    const r = (f.round || '').toLowerCase();
    const c = (f.competitionName || '').toLowerCase();
    return (
      f.isFinal === true ||
      f.leg === 1 ||
      f.leg === 2 ||
      r.includes('play-off') ||
      r.includes('round of 16') ||
      r.includes('quarter-final') ||
      r.includes('semi-final') ||
      r === 'final' ||
      r.includes('プレーオフ') ||
      r.includes('ラウンド16') ||
      r.includes('準々決勝') ||
      r.includes('準決勝') ||
      r.includes('決勝') ||
      c.includes('プレーオフ') ||
      c.includes('ラウンド16') ||
      c.includes('準々決勝') ||
      c.includes('準決勝') ||
      (c.includes('決勝') && !c.includes('リーグフェーズ'))
    );
  };
  const cupFixtures = fixtures.filter(
    f =>
      f.competition === cupId &&
      f.status === 'finished' &&
      !isKnockoutFixture(f) &&
      (!options?.seasonId || isFixtureInSeason(f, options.seasonId))
  );

  const rows: StandingsRow[] = sliceClubs.map(club => {
    const clubMatches = cupFixtures.filter(f => f.homeClubId === club.id || f.awayClubId === club.id);
    const played = clubMatches.length;
    let won = 0;
    let drawn = 0;
    let lost = 0;
    let gf = 0;
    let ga = 0;

    clubMatches.forEach(m => {
      const isHome = m.homeClubId === club.id;
      const myScore = isHome ? (m.homeScore || 0) : (m.awayScore || 0);
      const opScore = isHome ? (m.awayScore || 0) : (m.homeScore || 0);
      gf += myScore;
      ga += opScore;
      if (myScore > opScore) won++;
      else if (myScore === opScore) drawn++;
      else lost++;
    });

    const gd = gf - ga;
    const points = won * 3 + drawn;

    return {
      clubId: club.id,
      clubName: club.name,
      played,
      won,
      drawn,
      lost,
      goalsFor: gf,
      goalsAgainst: ga,
      goalDiff: gd,
      points,
      form: []
    };
  });

  // Sort by points, goal diff, goals for, then club reputation
  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    const repA = clubs[a.clubId]?.reputation || 50;
    const repB = clubs[b.clubId]?.reputation || 50;
    return repB - repA;
  });

  return rows;
}

/**
 * Get Tournament Bracket Tree for any cup
 * STRICTLY respects tournament status: if tournament or round is before game date,
 * NO matches are marked finished, NO fake scores or winners are generated!
 */
export function getTournamentBracket(
  cupId: CupKey,
  state: GameWorldState
): { roundName: string; status: TournamentStatus; matches: BracketMatchNode[] }[] {
  const meta = SUPPORTED_CUPS.find(c => c.id === cupId);
  if (!meta) return [];

  const seasonYear = parseInt(state.season?.split('/')[0], 10) || 2026;
  const currentSeasonId = `${seasonYear}/${String(seasonYear + 1).slice(2)}`;
  const existingChampId = state.tournaments?.[cupId]?.championClubId;
  const cupStatusInfo = getTournamentStatus(cupId, state.currentDate, seasonYear, existingChampId);
  void cupStatusInfo;

  // Scope fixtures strictly to this competition and active season so multi-season histories stay separate
  const cupFixtures = state.fixtures.filter(
    f => f.competition === cupId && isFixtureInSeason(f, currentSeasonId)
  );

  // Use authoritative round definitions from SUPPORTED_CUPS (16->8->4->2->1 or 8->4->2->1)
  const isEuro = meta.format === 'european-league-phase';
  const targetRounds = meta.rounds.filter(r => !r.name.includes('リーグフェーズ'));
  const counts = targetRounds.map(r => r.matchCount || 1);

  // Pick participating clubs
  let participatingClubs: Club[] = [];
  if (cupId === 'ucl' || cupId === 'uel' || cupId === 'uecl') {
    const storedIds = state.tournaments?.[cupId]?.participantClubIds;
    const resolvedIds = (storedIds && storedIds.length >= 18)
      ? storedIds
      : resolveEuropeanParticipantIds(state.clubs, state.europeanQualifications)[
          cupId === 'ucl' ? 'uclClubIds' : cupId === 'uel' ? 'uelClubIds' : 'ueclClubIds'
        ];
    participatingClubs = resolvedIds.map(id => state.clubs[id]).filter(Boolean);
  } else {
    participatingClubs = Object.values(state.clubs).filter(c => {
      if (c.id === 'free_agent' || c.isTournamentOnly || (c.league as string) === 'uefa-tournament') return false;
      if (cupId === 'emperors-cup' || cupId === 'levain-cup') {
        return c.league === 'j1-league' || c.league === 'j2-league' || c.league === 'j3-league';
      }
      if (cupId === 'fa-cup' || cupId === 'carabao-cup') {
        return c.league === 'premier-league' || c.league === 'championship';
      }
      if (cupId === 'copa-del-rey') {
        return c.league === 'laliga' || c.league === 'segunda-division';
      }
      if (cupId === 'dfb-pokal') {
        return c.league === 'bundesliga' || c.league === '2-bundesliga';
      }
      if (cupId === 'coppa-italia') {
        return c.league === 'serie-a' || c.league === 'serie-b';
      }
      if (cupId === 'coupe-de-france') {
        return c.league === 'ligue-1' || c.league === 'ligue-2';
      }
      if (cupId === 'turkey-cup') return c.league === 'super-lig';
      if (cupId === 'taca-de-portugal') return c.league === 'primeira-liga';
      if (cupId === 'knvb-beker') return c.league === 'eredivisie';
      if (cupId === 'belgian-cup') return c.league === 'pro-league';
      return ['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1'].includes(c.league);
    });
  }
  participatingClubs.sort((a, b) => (b.reputation || 50) - (a.reputation || 50));

  const resultRounds: { roundName: string; status: TournamentStatus; matches: BracketMatchNode[] }[] = [];
  const sortByMatchIndex = (arr: MatchFixture[]) =>
    [...arr].sort((a, b) => {
      const ma = parseInt(a.id.match(/_m(\d+)_/)?.[1] || '0', 10);
      const mb = parseInt(b.id.match(/_m(\d+)_/)?.[1] || '0', 10);
      return ma - mb;
    });

  targetRounds.forEach((roundMeta, rIdx) => {
    const roundMonth = parseInt(roundMeta.dateMonthDay.split('-')[0], 10);
    const roundYear = roundMonth >= 7 && roundMonth <= 12 ? seasonYear : seasonYear + 1;
    const roundDate = `${roundYear}-${roundMeta.dateMonthDay}`;

    let roundStatus: TournamentStatus = 'not_started';
    if (state.currentDate >= roundDate) {
      roundStatus = 'in_progress';
    }

    const roundPrefix = isEuro
      ? (rIdx === 0 ? 'Play-off'
        : rIdx === 1 ? 'Round of 16'
        : rIdx === 2 ? 'Quarter-Final'
        : rIdx === 3 ? 'Semi-Final'
        : 'Final')
      : roundMeta.name;

    const roundFixtures = sortByMatchIndex(cupFixtures.filter(f => {
      if (isEuro) {
        if (rIdx === 4) {
          const compStr = f.competitionName || '';
          const roundStr = f.round || '';
          const isNonFinal = /play-?off|round of 16|quarter|semi|プレーオフ|ラウンド16|準々決勝|準決勝/i.test(`${roundStr} ${compStr}`);
          return !isNonFinal && (roundStr === 'Final' || f.isFinal === true || (compStr.includes('決勝') && !compStr.includes('準')));
        }
        const isLeg2Only = f.leg === 2 || f.round?.includes('Leg 2') || f.competitionName?.includes('第2戦');
        if (isLeg2Only) return false;
        return Boolean(f.round?.startsWith(roundPrefix) || f.competitionName?.includes(roundMeta.name));
      }
      if (f.id.startsWith(`fix_${cupId}_r${rIdx + 1}_`)) return true;
      return Boolean(
        f.round === roundMeta.name ||
        f.competitionName?.includes(roundMeta.name) ||
        f.roundId?.includes(`_r${rIdx}`) ||
        (roundMeta.name.includes('準々決勝') && (f.round?.includes('Quarter-Final') || f.round?.includes('準々決勝'))) ||
        (roundMeta.name.includes('準決勝') && (f.round?.includes('Semi-Final') || f.round?.includes('準決勝'))) ||
        (roundMeta.name.includes('決勝') && !roundMeta.name.includes('準') && (f.round === 'Final' || f.isFinal || f.round?.includes('決勝')))
      );
    }));

    const matchCount = !isEuro && roundFixtures.length > 0 && roundFixtures.length <= (counts[rIdx] || 16)
      ? Math.max(roundFixtures.length, counts[rIdx] || 1)
      : (counts[rIdx] || 1);
    const matches: BracketMatchNode[] = [];

    for (let m = 0; m < matchCount; m++) {
      const canonicalId = `fix_${cupId}_r${rIdx + 1}_m${m}_${seasonYear}`;
      const matchedFixture =
        cupFixtures.find(f => f.id === canonicalId) ||
        roundFixtures.find(f => f.id.includes(`_m${m}_`)) ||
        roundFixtures[m];

      let homeClub: Club | undefined;
      let awayClub: Club | undefined;

      if (matchedFixture && matchedFixture.homeClubId !== 'tbd' && matchedFixture.awayClubId !== 'tbd' && state.clubs[matchedFixture.homeClubId] && state.clubs[matchedFixture.awayClubId]) {
        homeClub = state.clubs[matchedFixture.homeClubId];
        awayClub = state.clubs[matchedFixture.awayClubId];
      } else if (!isEuro && rIdx === 0 && participatingClubs.length >= 2) {
        homeClub = participatingClubs[(m * 2) % participatingClubs.length];
        awayClub = participatingClubs[(m * 2 + 1) % participatingClubs.length];
        if (matchedFixture && homeClub && awayClub) {
          if (!matchedFixture.homeClubId || matchedFixture.homeClubId === 'tbd') matchedFixture.homeClubId = homeClub.id;
          if (!matchedFixture.awayClubId || matchedFixture.awayClubId === 'tbd') matchedFixture.awayClubId = awayClub.id;
        }
      } else if (!isEuro || rIdx >= 2) {
        const prevRound = resultRounds[rIdx - 1];
        if (prevRound && prevRound.matches) {
          const m1 = prevRound.matches[m * 2];
          const m2 = prevRound.matches[m * 2 + 1];
          if (m1?.winnerClubId && m2?.winnerClubId) {
            homeClub = state.clubs[m1.winnerClubId];
            awayClub = state.clubs[m2.winnerClubId];
            if (matchedFixture && homeClub && awayClub) {
              if (!matchedFixture.homeClubId || matchedFixture.homeClubId === 'tbd') matchedFixture.homeClubId = homeClub.id;
              if (!matchedFixture.awayClubId || matchedFixture.awayClubId === 'tbd') matchedFixture.awayClubId = awayClub.id;
            }
          }
        }
      }

      const isFinished = matchedFixture?.status === 'finished';
      const homeScore = matchedFixture?.homeScore;
      const awayScore = matchedFixture?.awayScore;
      const extraTime = matchedFixture?.extraTimePlayed;
      const pk = matchedFixture?.penaltyShootout;
      const isTwoLegged = roundMeta.isTwoLegged || false;

      // Check if paired Leg 1 / Leg 2 fixtures exist
      let firstLegScoreStr: string | undefined = undefined;
      let secondLegScoreStr: string | undefined = undefined;
      let aggregateScoreStr: string | undefined = undefined;
      let winnerId: string | undefined = undefined;

      if (isTwoLegged && homeClub && awayClub) {
        const leg1Fix =
          cupFixtures.find(f =>
            (!isEuro || f.round === `${roundPrefix} Leg 1`) &&
            (f.leg === 1 || f.round?.includes('Leg 1') || f.competitionName?.includes('第1戦')) &&
            ((f.homeClubId === homeClub?.id && f.awayClubId === awayClub?.id) || (f.homeClubId === awayClub?.id && f.awayClubId === homeClub?.id))
          ) || matchedFixture;
        const leg2Fix = cupFixtures.find(f =>
          (!isEuro || f.round === `${roundPrefix} Leg 2`) &&
          (f.leg === 2 || f.round?.includes('Leg 2') || f.competitionName?.includes('第2戦')) &&
          ((f.homeClubId === homeClub?.id && f.awayClubId === awayClub?.id) || (f.homeClubId === awayClub?.id && f.awayClubId === homeClub?.id))
        );

        if (leg1Fix?.status === 'finished' && leg1Fix.homeScore !== undefined && leg1Fix.awayScore !== undefined) {
          firstLegScoreStr = `${leg1Fix.homeScore} - ${leg1Fix.awayScore}`;
        }
        if (leg2Fix?.status === 'finished' && leg2Fix.homeScore !== undefined && leg2Fix.awayScore !== undefined) {
          secondLegScoreStr = `${leg2Fix.homeScore} - ${leg2Fix.awayScore}`;
        }

        if (leg1Fix?.status === 'finished' && leg2Fix?.status === 'finished' &&
            leg1Fix.homeScore !== undefined && leg1Fix.awayScore !== undefined &&
            leg2Fix.homeScore !== undefined && leg2Fix.awayScore !== undefined) {
          const homeLeg1 = leg1Fix.homeClubId === homeClub.id ? leg1Fix.homeScore : leg1Fix.awayScore;
          const homeLeg2 = leg2Fix.homeClubId === homeClub.id ? leg2Fix.homeScore : leg2Fix.awayScore;
          const awayLeg1 = leg1Fix.homeClubId === awayClub.id ? leg1Fix.homeScore : leg1Fix.awayScore;
          const awayLeg2 = leg2Fix.homeClubId === awayClub.id ? leg2Fix.homeScore : leg2Fix.awayScore;
          const totalHome = homeLeg1 + homeLeg2;
          const totalAway = awayLeg1 + awayLeg2;

          aggregateScoreStr = `合計: ${totalHome} - ${totalAway}`;
          if (leg2Fix.penaltyShootout) {
            winnerId = leg2Fix.penaltyShootout.winnerClubId || (leg2Fix.penaltyShootout.homeScore > leg2Fix.penaltyShootout.awayScore
              ? leg2Fix.homeClubId
              : leg2Fix.awayClubId);
          } else if (totalHome > totalAway) {
            winnerId = homeClub.id;
          } else if (totalAway > totalHome) {
            winnerId = awayClub.id;
          } else {
            winnerId = resolveDeterministicTiebreakWinner(homeClub.id, awayClub.id, state.clubs, leg2Fix.id);
          }
        } else if (isFinished && homeScore !== undefined && awayScore !== undefined && !isTwoLegged) {
          if (pk) {
            winnerId = pk.winnerClubId || (pk.homeScore > pk.awayScore ? homeClub.id : awayClub.id);
          } else if (homeScore > awayScore) {
            winnerId = homeClub.id;
          } else if (awayScore > homeScore) {
            winnerId = awayClub.id;
          } else {
            winnerId = resolveDeterministicTiebreakWinner(homeClub.id, awayClub.id, state.clubs, matchedFixture?.id);
          }
        }
      } else if (isFinished && homeScore !== undefined && awayScore !== undefined && homeClub && awayClub) {
        if (pk) {
          winnerId = pk.winnerClubId || (pk.homeScore > pk.awayScore ? homeClub.id : awayClub.id);
        } else if (homeScore > awayScore) {
          winnerId = homeClub.id;
        } else if (awayScore > homeScore) {
          winnerId = awayClub.id;
        } else {
          winnerId = resolveDeterministicTiebreakWinner(homeClub.id, awayClub.id, state.clubs, matchedFixture?.id);
        }
      }

      matches.push({
        fixtureId: matchedFixture?.id || `bracket_${cupId}_r${rIdx}_m${m}`,
        roundName: roundMeta.name,
        homeClubId: homeClub ? homeClub.id : 'tbd',
        homeClubName: homeClub ? homeClub.name : '未定 (TBD)',
        homeScore: isFinished ? homeScore : undefined,
        awayClubId: awayClub ? awayClub.id : 'tbd',
        awayClubName: awayClub ? awayClub.name : '未定 (TBD)',
        awayScore: isFinished ? awayScore : undefined,
        winnerClubId: winnerId,
        date: matchedFixture?.date || roundDate,
        status: isFinished ? 'finished' : (state.currentDate >= roundDate ? 'playing' : 'upcoming'),
        isTwoLegged,
        firstLegScore: firstLegScoreStr,
        secondLegScore: secondLegScoreStr,
        aggregateScore: aggregateScoreStr,
        extraTimePlayed: extraTime,
        penaltyShootout: pk
      });
    }

    if (matches.length > 0 && matches.every(m => m.status === 'finished')) {
      roundStatus = 'completed';
    }

    resultRounds.push({
      roundName: roundMeta.name,
      status: roundStatus,
      matches
    });
  });

  return resultRounds;
}

/**
 * Deterministic fallback tiebreak winner (only reached if a legacy fixture tied without shootout data).
 */
function resolveDeterministicTiebreakWinner(
  clubAId: string,
  clubBId: string,
  clubs: Record<string, Club>,
  seedStr: string = ''
): string {
  const repA = clubs[clubAId]?.reputation || 60;
  const repB = clubs[clubBId]?.reputation || 60;
  if (repA !== repB) return repA > repB ? clubAId : clubBId;
  let hash = 0;
  const key = `${clubAId}_${clubBId}_${seedStr}`;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % 1000003;
  }
  return hash % 2 === 0 ? clubAId : clubBId;
}

/**
 * Resolves the aggregate winner of a completed 2-legged European tie.
 * Uses Leg 1 + Leg 2 total goals, then Leg 2 penaltyShootout (if tied).
 * Also guarantees leg2.leg1Score is populated once Leg 1 is finished.
 */
function resolveTwoLeggedWinner(
  leg1: MatchFixture | undefined,
  leg2: MatchFixture | undefined,
  clubs: Record<string, Club>
): string | undefined {
  if (!leg1 || !leg2) return undefined;
  if (leg1.status === 'finished' && leg1.homeScore !== undefined && leg1.awayScore !== undefined && !leg2.leg1Score) {
    leg2.leg1Score = { homeScore: leg1.homeScore, awayScore: leg1.awayScore };
  }
  if (leg1.status !== 'finished' || leg2.status !== 'finished') return undefined;

  const leg1HomeGoals = leg1.homeScore ?? 0;
  const leg1AwayGoals = leg1.awayScore ?? 0;
  const leg2HomeGoals = leg2.homeScore ?? 0;
  const leg2AwayGoals = leg2.awayScore ?? 0;

  // leg2.homeClubId played away in leg1; leg2.awayClubId played home in leg1
  const leg2HomeTotal = (leg1.awayClubId === leg2.homeClubId ? leg1AwayGoals : leg1HomeGoals) + leg2HomeGoals;
  const leg2AwayTotal = (leg1.homeClubId === leg2.awayClubId ? leg1HomeGoals : leg1AwayGoals) + leg2AwayGoals;

  leg2.aggregateScore = { homeScore: leg2HomeTotal, awayScore: leg2AwayTotal };

  if (leg2.penaltyShootout) {
    return (
      leg2.penaltyShootout.winnerClubId ||
      (leg2.penaltyShootout.homeScore > leg2.penaltyShootout.awayScore ? leg2.homeClubId : leg2.awayClubId)
    );
  }
  if (leg2HomeTotal > leg2AwayTotal) return leg2.homeClubId;
  if (leg2AwayTotal > leg2HomeTotal) return leg2.awayClubId;
  return resolveDeterministicTiebreakWinner(leg2.homeClubId, leg2.awayClubId, clubs, leg2.id);
}

/**
 * Initialize tournament structures in GameWorldState
 */
export function initializeTournamentCompetitions(
  seasonYear: number,
  clubs: Record<string, Club>,
  currentDate: string = '2026-07-01',
  europeanQualifications?: {
    uclClubIds?: string[];
    uelClubIds?: string[];
    ueclClubIds?: string[];
  }
): Record<CupKey, TournamentCompetition> {
  const result: Partial<Record<CupKey, TournamentCompetition>> = {};
  const seasonString = `${seasonYear}/${String(seasonYear + 1).slice(2)}`;
  const resolvedEuro = resolveEuropeanParticipantIds(clubs, europeanQualifications);

  SUPPORTED_CUPS.forEach(meta => {
    const statusInfo = getTournamentStatus(meta.id, currentDate, seasonYear);
    const rounds: TournamentRound[] = meta.rounds.map((r, rIdx) => {
      const rMonth = parseInt(r.dateMonthDay.split('-')[0], 10);
      const rYear = rMonth >= 7 && rMonth <= 12 ? seasonYear : seasonYear + 1;
      const rDate = `${rYear}-${r.dateMonthDay}`;
      return {
        roundId: `${meta.id}_${seasonYear}_r${rIdx}`,
        roundName: r.name,
        roundOrder: rIdx + 1,
        startDate: rDate,
        endDate: rDate,
        status: currentDate >= rDate ? 'in_progress' : 'not_started',
        fixtureIds: []
      };
    });

    const participantClubIds =
      meta.id === 'ucl'
        ? resolvedEuro.uclClubIds
        : meta.id === 'uel'
          ? resolvedEuro.uelClubIds
          : meta.id === 'uecl'
            ? resolvedEuro.ueclClubIds
            : undefined;

    result[meta.id] = {
      id: meta.id,
      name: meta.name,
      shortName: meta.shortName,
      country: meta.country,
      format: meta.format,
      seasonId: seasonString,
      startDate: statusInfo.startDate,
      endDate: statusInfo.endDate,
      status: statusInfo.status,
      currentRoundId: rounds[0]?.roundId,
      currentRoundName: rounds[0]?.roundName,
      rounds,
      ...(participantClubIds ? { participantClubIds } : {})
    };
  });

  return result as Record<CupKey, TournamentCompetition>;
}

/**
 * Populates European Knockout Play-off (February) fixtures following the completion of the 36-club League Phase.
 *
 * Official UEFA League Phase Format Rules:
 * - 1st to 8th: Directly into Round of 16 (March) — 1-month bye in February.
 * - 9th to 24th: 2-legged Play-offs in February using paired seeding:
 *   - {9, 10} vs {23, 24}
 *   - {11, 12} vs {21, 22}
 *   - {13, 14} vs {19, 20}
 *   - {15, 16} vs {17, 18}
 *   - Unseeded (17th-24th) hosts Leg 1; Seeded (9th-16th) hosts Leg 2.
 *   - Same-country ties are permitted.
 * - 25th to 36th: Eliminated directly (NO drop-down to UEL or UECL).
 */
export function populateEuropeanKnockoutFixtures(state: GameWorldState): boolean {
  let changed = false;
  const euroCups: ('ucl' | 'uel' | 'uecl')[] = ['ucl', 'uel', 'uecl'];
  const seasonYear = parseInt(state.season?.split('/')[0], 10) || 2026;
  const currentSeasonId = `${seasonYear}/${String(seasonYear + 1).slice(2)}`;

  const sortByMatchIndex = (arr: MatchFixture[]) =>
    [...arr].sort((a, b) => {
      const ma = parseInt(a.id.match(/_m(\d+)_/)?.[1] || '0', 10);
      const mb = parseInt(b.id.match(/_m(\d+)_/)?.[1] || '0', 10);
      return ma - mb;
    });

  euroCups.forEach(cupId => {
    const cupSeasonFixtures = state.fixtures.filter(
      f => f.competition === cupId && (!f.seasonId || f.seasonId === currentSeasonId)
    );

    const lpFixtures = cupSeasonFixtures.filter(f => f.round?.includes('第') || f.round?.includes('節'));
    const allLpFinished = lpFixtures.length > 0 && lpFixtures.every(f => f.status === 'finished');
    const lpEndMonthDay = cupId === 'uecl' ? '12-18' : '01-29';
    const lpTargetYear = cupId === 'uecl' ? seasonYear : seasonYear + 1;
    const isPastLpDate = (state.currentDate || '') >= `${lpTargetYear}-${lpEndMonthDay}`;

    if (!allLpFinished && !isPastLpDate) return;

    const poLeg1Fixtures = sortByMatchIndex(
      cupSeasonFixtures.filter(
        f => f.round === 'Play-off Leg 1' || f.competitionName?.includes('プレーオフ 第1戦')
      )
    );
    const poLeg2Fixtures = sortByMatchIndex(
      cupSeasonFixtures.filter(
        f => f.round === 'Play-off Leg 2' || f.competitionName?.includes('プレーオフ 第2戦')
      )
    );

    // Ensure explicit leg flags on existing/legacy fixtures
    poLeg1Fixtures.forEach(f => { if (f.leg !== 1) f.leg = 1; });
    poLeg2Fixtures.forEach(f => { if (f.leg !== 2) f.leg = 2; });

    if (poLeg1Fixtures.length === 8 && (poLeg1Fixtures[0].homeClubId === 'tbd' || !poLeg1Fixtures[0].homeClubId)) {
      const standings = getEuropeanLeaguePhaseStandings(cupId, state.clubs, cupSeasonFixtures, {
        participantClubIds: state.tournaments?.[cupId]?.participantClubIds,
        europeanQualifications: state.europeanQualifications
      });

      if (standings.length >= 24) {
        // Official UEFA Paired Seeding Brackets:
        // Left & Right bracket paths split across {9,10}x{23,24}, {11,12}x{21,22}, {13,14}x{19,20}, {15,16}x{17,18}
        const pairs = [
          { seeded: [standings[8], standings[9]], unseeded: [standings[22], standings[23]] },   // {9,10} vs {23,24}
          { seeded: [standings[10], standings[11]], unseeded: [standings[20], standings[21]] }, // {11,12} vs {21,22}
          { seeded: [standings[12], standings[13]], unseeded: [standings[18], standings[19]] }, // {13,14} vs {19,20}
          { seeded: [standings[14], standings[15]], unseeded: [standings[16], standings[17]] }  // {15,16} vs {17,18}
        ];

        // Distribute pairs across the 2 bracket halves (slots 0..3 and 4..7) with deterministic seasonal draw variation
        const matchups: Array<{ highSeed: StandingsRow; lowSeed: StandingsRow }> = new Array(8);
        pairs.forEach((pair, pIdx) => {
          const seedSum = (pair.seeded[0]?.points || 0) + (pair.unseeded[0]?.points || 0) + seasonYear + pIdx;
          const crossMatch = seedSum % 2 === 1;
          const highA = pair.seeded[0];
          const highB = pair.seeded[1];
          const lowA = crossMatch ? pair.unseeded[1] : pair.unseeded[0];
          const lowB = crossMatch ? pair.unseeded[0] : pair.unseeded[1];
          matchups[pIdx] = { highSeed: highA, lowSeed: lowA };
          matchups[pIdx + 4] = { highSeed: highB, lowSeed: lowB };
        });

        for (let m = 0; m < 8; m++) {
          const { highSeed, lowSeed } = matchups[m];
          if (highSeed && lowSeed) {
            if (poLeg1Fixtures[m]) {
              poLeg1Fixtures[m].homeClubId = lowSeed.clubId;
              poLeg1Fixtures[m].awayClubId = highSeed.clubId;
              poLeg1Fixtures[m].leg = 1;
              poLeg1Fixtures[m].isUserMatch = Boolean(
                state.userClubId && (lowSeed.clubId === state.userClubId || highSeed.clubId === state.userClubId)
              );
              ensureResolvedCupFixtureConflictFree(poLeg1Fixtures[m], state.fixtures, state.currentDate, seasonYear);
            }
            if (poLeg2Fixtures[m]) {
              poLeg2Fixtures[m].homeClubId = highSeed.clubId;
              poLeg2Fixtures[m].awayClubId = lowSeed.clubId;
              poLeg2Fixtures[m].leg = 2;
              poLeg2Fixtures[m].isUserMatch = Boolean(
                state.userClubId && (highSeed.clubId === state.userClubId || lowSeed.clubId === state.userClubId)
              );
              ensureResolvedCupFixtureConflictFree(poLeg2Fixtures[m], state.fixtures, state.currentDate, seasonYear);
            }
            changed = true;
          }
        }

        // News notice for user club (Top 8 direct / 9-24 Play-off / 25-36 eliminated without drop-down)
        if (state.userClubId) {
          const userIdx = standings.findIndex(s => s.clubId === state.userClubId);
          if (userIdx !== -1) {
            const cupNameUpper = cupId.toUpperCase();
            const newsId = `news_lp_finish_${cupId}_${seasonYear}`;
            if (!state.news.some(n => n.id === newsId)) {
              if (userIdx < 8) {
                state.news.unshift({
                  id: newsId,
                  date: state.currentDate,
                  headline: `【${cupNameUpper}】リーグフェーズ${userIdx + 1}位！自動ベスト16進出決定（2月プレーオフ免除）`,
                  category: 'tournament',
                  importance: 'high',
                  body: `欧州${cupNameUpper}リーグフェーズ全日程が終了し、自クラブは見事${userIdx + 1}位で上位8枠に入り「自動ベスト16進出」を確定させました！2月の決勝トーナメントプレーオフは免除され、3月中旬のラウンド16まで国内リーグ戦やカップ戦に集中できます。`
                });
              } else if (userIdx < 24) {
                state.news.unshift({
                  id: newsId,
                  date: state.currentDate,
                  headline: `【${cupNameUpper}】リーグフェーズ${userIdx + 1}位で決勝Tプレーオフ進出決定！`,
                  category: 'tournament',
                  importance: 'high',
                  body: `欧州${cupNameUpper}リーグフェーズを${userIdx + 1}位で終え、2月中旬に開催される決勝トーナメントプレーオフ（ホーム＆アウェイ2試合制）への進出が決定しました。ラウンド16進出を賭けて激突します！`
                });
              } else {
                state.news.unshift({
                  id: newsId,
                  date: state.currentDate,
                  headline: `【${cupNameUpper}】リーグフェーズ${userIdx + 1}位で敗退決定`,
                  category: 'tournament',
                  importance: 'high',
                  body: `欧州${cupNameUpper}リーグフェーズ全日程が終了し、自クラブは${userIdx + 1}位（25〜36位圏）となり欧州大会からの完全敗退が確定しました。今季残りは国内タイトル獲得・上位フィニッシュに注力します。`
                });
              }
            }
          }
        }
      }
    }
  });

  return changed;
}

/**
 * Ensures a newly-resolved knockout/cup fixture never shares a date with another
 * fixture involving either participating club (or falls in the past).
 */
export function ensureResolvedCupFixtureConflictFree(
  fix: MatchFixture,
  allFixtures: MatchFixture[],
  minDateIso: string | undefined,
  seasonYear: number
): void {
  if (
    !fix ||
    fix.status !== 'upcoming' ||
    fix.isNationalTeamMatch ||
    !fix.homeClubId ||
    !fix.awayClubId ||
    fix.homeClubId === 'tbd' ||
    fix.awayClubId === 'tbd'
  ) {
    return;
  }

  const seasonStartIso = `${seasonYear}-07-01`;
  const seasonEndIso = `${seasonYear + 1}-06-15`;
  const effectiveMin = minDateIso && minDateIso > seasonStartIso ? minDateIso : seasonStartIso;

  const occupiedDates = new Set<string>();
  for (const other of allFixtures) {
    if (!other || other.id === fix.id || other.isNationalTeamMatch) continue;
    if (other.date < seasonStartIso || other.date > seasonEndIso) continue;
    if (
      other.homeClubId === fix.homeClubId ||
      other.awayClubId === fix.homeClubId ||
      other.homeClubId === fix.awayClubId ||
      other.awayClubId === fix.awayClubId
    ) {
      occupiedDates.add(other.date);
    }
  }

  if (fix.date >= effectiveMin && !occupiedDates.has(fix.date)) {
    return;
  }

  const isIntBreak = (iso: string): boolean => {
    const md = iso.slice(5);
    return (
      (md >= '09-01' && md <= '09-09') ||
      (md >= '10-06' && md <= '10-14') ||
      (md >= '11-10' && md <= '11-18') ||
      (md >= '03-22' && md <= '03-30')
    );
  };

  const baseIso = fix.date >= effectiveMin ? fix.date : effectiveMin;
  const baseMs = new Date(`${baseIso}T12:00:00Z`).getTime();
  const offsets = [1, 2, -1, 3, -2, 4, -3, 5, 6, 7, 8, 9, 10, 12, 14, -4, -5];

  for (const avoidBreak of [true, false]) {
    for (const off of offsets) {
      const candidateIso = new Date(baseMs + off * 86400000).toISOString().slice(0, 10);
      if (candidateIso < effectiveMin || candidateIso > seasonEndIso) continue;
      if (avoidBreak && isIntBreak(candidateIso)) continue;
      if (!occupiedDates.has(candidateIso)) {
        fix.date = candidateIso;
        return;
      }
    }
  }
}

/**
 * Advances ALL completed European Knockout rounds cleanly:
 * 1) Play-off (2-leg) -> Round of 16 vs Top 8 direct qualifiers (Top 8 host Leg 2)
 * 2) Round of 16 (2-leg) -> Quarter-Finals (2-leg)
 * 3) Quarter-Finals (2-leg) -> Semi-Finals (2-leg)
 * 4) Semi-Finals (2-leg) -> Final (Single leg)
 */
export function advanceEuropeanKnockoutBrackets(state: GameWorldState): boolean {
  let changed = false;
  const euroCups: ('ucl' | 'uel' | 'uecl')[] = ['ucl', 'uel', 'uecl'];
  const seasonYear = parseInt(state.season?.split('/')[0], 10) || 2026;
  const currentSeasonId = `${seasonYear}/${String(seasonYear + 1).slice(2)}`;

  const sortByMatchIndex = (arr: MatchFixture[]) =>
    [...arr].sort((a, b) => {
      const ma = parseInt(a.id.match(/_m(\d+)_/)?.[1] || '0', 10);
      const mb = parseInt(b.id.match(/_m(\d+)_/)?.[1] || '0', 10);
      return ma - mb;
    });

  euroCups.forEach(cupId => {
    const cupSeasonFixtures = state.fixtures.filter(
      f => f.competition === cupId && (!f.seasonId || f.seasonId === currentSeasonId)
    );

    const getLegs = (leg1Round: string, leg2Round: string, jpLabel: string) => ({
      leg1: sortByMatchIndex(cupSeasonFixtures.filter(f => f.round === leg1Round || f.competitionName?.includes(`${jpLabel} 第1戦`))),
      leg2: sortByMatchIndex(cupSeasonFixtures.filter(f => f.round === leg2Round || f.competitionName?.includes(`${jpLabel} 第2戦`)))
    });

    const po = getLegs('Play-off Leg 1', 'Play-off Leg 2', 'プレーオフ');
    const r16 = getLegs('Round of 16 Leg 1', 'Round of 16 Leg 2', 'ラウンド16');
    const qf = getLegs('Quarter-Final Leg 1', 'Quarter-Final Leg 2', '準々決勝');
    const sf = getLegs('Semi-Final Leg 1', 'Semi-Final Leg 2', '準決勝');
    const isNonFinalEuroFixture = (f: MatchFixture) =>
      /play-?off|round of 16|quarter|semi|プレーオフ|ラウンド16|準々決勝|準決勝/i.test(`${f.round || ''} ${f.competitionName || ''}`);
    // Repair any erroneously stamped isFinal flag on playoff/R16/QF/SF fixtures
    [...po.leg1, ...po.leg2, ...r16.leg1, ...r16.leg2, ...qf.leg1, ...qf.leg2, ...sf.leg1, ...sf.leg2].forEach(f => {
      if (f.isFinal) f.isFinal = false;
    });
    const finalFixtures = sortByMatchIndex(
      cupSeasonFixtures.filter(f => {
        if (isNonFinalEuroFixture(f)) return false;
        return (
          f.round === 'Final' ||
          f.round === '決勝' ||
          f.isFinal === true ||
          Boolean(f.competitionName?.includes('決勝') && !f.competitionName?.includes('準'))
        );
      })
    );

    // Ensure explicit leg flags on all rounds
    [...po.leg1, ...r16.leg1, ...qf.leg1, ...sf.leg1].forEach(f => { if (f.leg !== 1) f.leg = 1; });
    [...po.leg2, ...r16.leg2, ...qf.leg2, ...sf.leg2].forEach(f => { if (f.leg !== 2) f.leg = 2; });
    finalFixtures.forEach(f => { if (!f.isFinal) f.isFinal = true; });

    // Always sync finished Leg 1 -> Leg 2 leg1Score so Leg 2 ET/PK works seamlessly
    [po, r16, qf, sf].forEach(stage => {
      for (let m = 0; m < stage.leg1.length; m++) {
        const l1 = stage.leg1[m];
        const l2 = stage.leg2[m];
        if (l1?.status === 'finished' && l1.homeScore !== undefined && l1.awayScore !== undefined && l2 && !l2.leg1Score) {
          l2.leg1Score = { homeScore: l1.homeScore, awayScore: l1.awayScore };
        }
      }
    });

    // 1. Play-off -> Round of 16 (matched cleanly with paired Top 8 direct qualifiers)
    if (
      po.leg1.length === 8 &&
      po.leg2.length === 8 &&
      po.leg2.every(f => f.status === 'finished') &&
      r16.leg1.length === 8 &&
      (r16.leg1[0].homeClubId === 'tbd' || !r16.leg1[0].homeClubId)
    ) {
      const standings = getEuropeanLeaguePhaseStandings(cupId, state.clubs, cupSeasonFixtures, {
        participantClubIds: state.tournaments?.[cupId]?.participantClubIds,
        europeanQualifications: state.europeanQualifications
      });

      // Pair Top 8 against Playoff winners symmetrically:
      // m=0 (PO 9/10a vs 23/24a) meets 7th/8th; m=1 meets 5th/6th; m=2 meets 3rd/4th; m=3 meets 1st/2nd
      const top8SeedOrder = [7, 5, 3, 1, 6, 4, 2, 0];

      for (let m = 0; m < 8; m++) {
        const top8Club = standings[top8SeedOrder[m]] || standings[m];
        const playoffWinnerId = resolveTwoLeggedWinner(po.leg1[m], po.leg2[m], state.clubs);

        if (r16.leg1[m] && top8Club && playoffWinnerId) {
          r16.leg1[m].homeClubId = playoffWinnerId;
          r16.leg1[m].awayClubId = top8Club.clubId;
          r16.leg1[m].leg = 1;
          r16.leg1[m].isUserMatch = Boolean(state.userClubId && (playoffWinnerId === state.userClubId || top8Club.clubId === state.userClubId));
          ensureResolvedCupFixtureConflictFree(r16.leg1[m], state.fixtures, state.currentDate, seasonYear);
        }
        if (r16.leg2[m] && top8Club && playoffWinnerId) {
          r16.leg2[m].homeClubId = top8Club.clubId;
          r16.leg2[m].awayClubId = playoffWinnerId;
          r16.leg2[m].leg = 2;
          r16.leg2[m].isUserMatch = Boolean(state.userClubId && (playoffWinnerId === state.userClubId || top8Club.clubId === state.userClubId));
          ensureResolvedCupFixtureConflictFree(r16.leg2[m], state.fixtures, state.currentDate, seasonYear);
        }
        changed = true;
      }

      if (state.userClubId) {
        const isInR16 = r16.leg1.some(f => f.homeClubId === state.userClubId || f.awayClubId === state.userClubId);
        if (isInR16) {
          const newsId = `news_r16_draw_${cupId}_${seasonYear}`;
          if (!state.news.some(n => n.id === newsId)) {
            state.news.unshift({
              id: newsId,
              date: state.currentDate,
              headline: `【${cupId.toUpperCase()}】決勝Tプレーオフ終了！ラウンド16の対戦カードが正式決定`,
              category: 'tournament',
              importance: 'high',
              body: `欧州${cupId.toUpperCase()}の2月プレーオフ全試合が終了し、勝ち上がった8クラブとリーグフェーズ上位8クラブによる「ラウンド16」の全対戦カードが確定しました！3月中旬より激闘が再開されます。`
            });
          }
        }
      }
    }

    // 2. Round of 16 -> Quarter-Finals
    if (
      r16.leg1.length === 8 &&
      r16.leg2.length === 8 &&
      r16.leg2.every(f => f.status === 'finished') &&
      qf.leg1.length === 4 &&
      (qf.leg1[0].homeClubId === 'tbd' || !qf.leg1[0].homeClubId)
    ) {
      for (let m = 0; m < 4; m++) {
        const w1 = resolveTwoLeggedWinner(r16.leg1[m * 2], r16.leg2[m * 2], state.clubs);
        const w2 = resolveTwoLeggedWinner(r16.leg1[m * 2 + 1], r16.leg2[m * 2 + 1], state.clubs);
        if (w1 && w2) {
          if (qf.leg1[m]) {
            qf.leg1[m].homeClubId = w1;
            qf.leg1[m].awayClubId = w2;
            qf.leg1[m].leg = 1;
            qf.leg1[m].isUserMatch = Boolean(state.userClubId && (w1 === state.userClubId || w2 === state.userClubId));
            ensureResolvedCupFixtureConflictFree(qf.leg1[m], state.fixtures, state.currentDate, seasonYear);
          }
          if (qf.leg2[m]) {
            qf.leg2[m].homeClubId = w2;
            qf.leg2[m].awayClubId = w1;
            qf.leg2[m].leg = 2;
            qf.leg2[m].isUserMatch = Boolean(state.userClubId && (w1 === state.userClubId || w2 === state.userClubId));
            ensureResolvedCupFixtureConflictFree(qf.leg2[m], state.fixtures, state.currentDate, seasonYear);
          }
          changed = true;
        }
      }
    }

    // 3. Quarter-Finals -> Semi-Finals
    if (
      qf.leg1.length === 4 &&
      qf.leg2.length === 4 &&
      qf.leg2.every(f => f.status === 'finished') &&
      sf.leg1.length === 2 &&
      (sf.leg1[0].homeClubId === 'tbd' || !sf.leg1[0].homeClubId)
    ) {
      for (let m = 0; m < 2; m++) {
        const w1 = resolveTwoLeggedWinner(qf.leg1[m * 2], qf.leg2[m * 2], state.clubs);
        const w2 = resolveTwoLeggedWinner(qf.leg1[m * 2 + 1], qf.leg2[m * 2 + 1], state.clubs);
        if (w1 && w2) {
          if (sf.leg1[m]) {
            sf.leg1[m].homeClubId = w1;
            sf.leg1[m].awayClubId = w2;
            sf.leg1[m].leg = 1;
            sf.leg1[m].isUserMatch = Boolean(state.userClubId && (w1 === state.userClubId || w2 === state.userClubId));
            ensureResolvedCupFixtureConflictFree(sf.leg1[m], state.fixtures, state.currentDate, seasonYear);
          }
          if (sf.leg2[m]) {
            sf.leg2[m].homeClubId = w2;
            sf.leg2[m].awayClubId = w1;
            sf.leg2[m].leg = 2;
            sf.leg2[m].isUserMatch = Boolean(state.userClubId && (w1 === state.userClubId || w2 === state.userClubId));
            ensureResolvedCupFixtureConflictFree(sf.leg2[m], state.fixtures, state.currentDate, seasonYear);
          }
          changed = true;
        }
      }
    }

    // 4. Semi-Finals -> Final (Single match)
    if (
      sf.leg1.length === 2 &&
      sf.leg2.length === 2 &&
      sf.leg2.every(f => f.status === 'finished') &&
      finalFixtures[0] &&
      (finalFixtures[0].homeClubId === 'tbd' || !finalFixtures[0].homeClubId)
    ) {
      const w1 = resolveTwoLeggedWinner(sf.leg1[0], sf.leg2[0], state.clubs);
      const w2 = resolveTwoLeggedWinner(sf.leg1[1], sf.leg2[1], state.clubs);
      if (w1 && w2) {
        finalFixtures[0].homeClubId = w1;
        finalFixtures[0].awayClubId = w2;
        finalFixtures[0].isFinal = true;
        finalFixtures[0].isUserMatch = Boolean(state.userClubId && (w1 === state.userClubId || w2 === state.userClubId));
        ensureResolvedCupFixtureConflictFree(finalFixtures[0], state.fixtures, state.currentDate, seasonYear);
        changed = true;
      }
    }

    // 5. Completed Final -> persist championClubId & completed status
    const finalFix = finalFixtures[0];
    if (finalFix && finalFix.status === 'finished' && finalFix.homeScore !== undefined && finalFix.awayScore !== undefined) {
      const championId = finalFix.winnerClubId || (
        finalFix.penaltyShootout
          ? (finalFix.penaltyShootout.winnerClubId || (finalFix.penaltyShootout.homeScore > finalFix.penaltyShootout.awayScore ? finalFix.homeClubId : finalFix.awayClubId))
          : finalFix.homeScore > finalFix.awayScore
            ? finalFix.homeClubId
            : finalFix.awayScore > finalFix.homeScore
              ? finalFix.awayClubId
              : resolveDeterministicTiebreakWinner(finalFix.homeClubId, finalFix.awayClubId, state.clubs, finalFix.id)
      );
      const loserId = championId === finalFix.homeClubId ? finalFix.awayClubId : finalFix.homeClubId;
      if (championId && state.tournaments) {
        finalFix.winnerClubId = championId;
        const existingTour = state.tournaments[cupId];
        if (!existingTour || existingTour.championClubId !== championId || existingTour.runnerUpClubId !== loserId) {
          state.tournaments[cupId] = {
            ...(existingTour || {
              id: cupId,
              name: finalFix.competitionName || cupId,
              shortName: cupId.toUpperCase(),
              country: '欧州',
              format: 'european-league-phase' as const,
              seasonId: finalFix.seasonId || state.season,
              startDate: finalFix.date,
              endDate: finalFix.date,
              participantClubIds: []
            }),
            championClubId: championId,
            runnerUpClubId: loserId,
            status: 'completed'
          };
          changed = true;
        }
      }
    }
  });

  return changed;
}

/**
 * Advances completed domestic cup rounds (R1 -> R2 -> ... -> Final) deterministically,
 * populates next-round teams, updates isUserMatch, and records championClubId on Finals.
 */
export function advanceDomesticCupBrackets(state: GameWorldState): boolean {
  let changed = false;
  const seasonYear = parseInt(state.season?.split('/')[0], 10) || 2026;
  const currentSeasonId = `${seasonYear}/${String(seasonYear + 1).slice(2)}`;
  const domesticCups = SUPPORTED_CUPS.filter(c => c.format === 'knockout-bracket');

  const resolveSingleWinner = (f: MatchFixture): string | undefined => {
    if (f.status !== 'finished') return undefined;
    if (f.winnerClubId && state.clubs[f.winnerClubId]) return f.winnerClubId;
    if (f.penaltyShootout) {
      return (
        f.penaltyShootout.winnerClubId ||
        (f.penaltyShootout.homeScore > f.penaltyShootout.awayScore ? f.homeClubId : f.awayClubId)
      );
    }
    if ((f.homeScore ?? 0) > (f.awayScore ?? 0)) return f.homeClubId;
    if ((f.awayScore ?? 0) > (f.homeScore ?? 0)) return f.awayClubId;
    return resolveDeterministicTiebreakWinner(f.homeClubId, f.awayClubId, state.clubs, f.id);
  };

  domesticCups.forEach(meta => {
    const cupFixtures = state.fixtures.filter(
      f => f.competition === meta.id && isFixtureInSeason(f, currentSeasonId)
    );
    if (cupFixtures.length === 0) return;

    const fixtureMap = new Map<string, MatchFixture>();
    cupFixtures.forEach(f => fixtureMap.set(f.id, f));

    for (let r = 1; r < meta.rounds.length; r++) {
      const nextCount = meta.rounds[r].matchCount;
      for (let m = 0; m < nextCount; m++) {
        const nextFix = fixtureMap.get(`fix_${meta.id}_r${r + 1}_m${m}_${seasonYear}`);
        if (!nextFix) continue;
        const prev1 = fixtureMap.get(`fix_${meta.id}_r${r}_m${m * 2}_${seasonYear}`);
        const prev2 = fixtureMap.get(`fix_${meta.id}_r${r}_m${m * 2 + 1}_${seasonYear}`);

        const w1 = prev1 ? resolveSingleWinner(prev1) : undefined;
        const w2 = prev2 ? resolveSingleWinner(prev2) : undefined;

        let newlyPopulated = false;
        if (w1 && (!nextFix.homeClubId || nextFix.homeClubId === 'tbd')) {
          nextFix.homeClubId = w1;
          changed = true;
          newlyPopulated = true;
        }
        if (w2 && (!nextFix.awayClubId || nextFix.awayClubId === 'tbd')) {
          nextFix.awayClubId = w2;
          changed = true;
          newlyPopulated = true;
        }
        if (
          nextFix.status === 'upcoming' &&
          nextFix.homeClubId &&
          nextFix.homeClubId !== 'tbd' &&
          nextFix.awayClubId &&
          nextFix.awayClubId !== 'tbd' &&
          (newlyPopulated || !nextFix.date || nextFix.date <= state.currentDate)
        ) {
          ensureResolvedCupFixtureConflictFree(nextFix, state.fixtures, state.currentDate, seasonYear);
        }
        if (state.userClubId && nextFix.status === 'upcoming') {
          const shouldUser = nextFix.homeClubId === state.userClubId || nextFix.awayClubId === state.userClubId;
          if (Boolean(nextFix.isUserMatch) !== shouldUser) {
            nextFix.isUserMatch = shouldUser;
            changed = true;
          }
        }
      }
    }

    const finalFix = fixtureMap.get(`fix_${meta.id}_r${meta.rounds.length}_m0_${seasonYear}`) ||
      cupFixtures.find(f => f.isFinal || f.round === 'Final');
    if (finalFix && finalFix.status === 'finished') {
      const champId = resolveSingleWinner(finalFix);
      const loserId = champId === finalFix.homeClubId ? finalFix.awayClubId : finalFix.homeClubId;
      if (champId && state.tournaments) {
        finalFix.winnerClubId = champId;
        const existingTour = state.tournaments[meta.id];
        if (!existingTour || existingTour.championClubId !== champId || existingTour.runnerUpClubId !== loserId) {
          state.tournaments[meta.id] = {
            ...(existingTour || {
              id: meta.id,
              name: meta.name || finalFix.competitionName || meta.id,
              shortName: meta.shortName || meta.id,
              country: meta.country || '国内',
              format: 'knockout-bracket' as const,
              seasonId: finalFix.seasonId || state.season,
              startDate: finalFix.date,
              endDate: finalFix.date,
              participantClubIds: []
            }),
            championClubId: champId,
            runnerUpClubId: loserId,
            status: 'completed'
          };
          changed = true;
        }
      }
    }
  });

  return changed;
}

/**
 * Backward-compatible alias preserved for external imports.
 */
export function advanceEuropeanPlayoffWinnersToRoundOf16(state: GameWorldState): boolean {
  return advanceEuropeanKnockoutBrackets(state);
}

