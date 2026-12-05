import {
  ConfederationCode,
  FIFAWorldRankingEntry,
  GameWorldState,
  MatchFixture,
  NationalInterviewRequest,
  NationalTournamentCompetition,
  NationalTournamentGroup,
  NationalTournamentGroupRow,
  NationalTournamentStageMatch,
  WorldCupDrawState
} from '../types/game';
import { FIFA_NATION_SEEDS, getNationSeed } from '../data/fifaRankingsData';
import {
  ensureNationalWorldState,
  generateNationalSnsComments,
  recalculateFifaRankingsBatch
} from './nationalTeamEngine';

export function getNextWorldCupYear(dateStr: string): number {
  const year = parseInt(dateStr.slice(0, 4), 10) || 2026;
  // Next full World Cup cycle in this career starts at 2030 (then 2034, 2038...)
  if (year <= 2030) return 2030;
  const rem = (year - 2030) % 4;
  return rem === 0 ? year : year + (4 - rem);
}

export function getWorldCupDrawTargetDate(wcYear: number): string {
  // 7 months before June 2030 World Cup -> November of wcYear - 1
  return `${wcYear - 1}-11-15`;
}

function makeEmptyGroupRow(nationCode: string): NationalTournamentGroupRow {
  const seed = getNationSeed(nationCode);
  return {
    nationCode,
    nationName: seed?.name || nationCode,
    flag: seed?.flag || '🏳️',
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    points: 0
  };
}

/**
 * Selects 48 qualified nations balanced by continental slots based on live FIFA World Rankings.
 */
export function selectWorldCup48Participants(
  rankings: FIFAWorldRankingEntry[]
): string[] {
  const quotas: Record<ConfederationCode, number> = {
    UEFA: 16,
    CAF: 9,
    AFC: 8,
    CONMEBOL: 6,
    CONCACAF: 6,
    OFC: 1
  };
  const selected: string[] = [];
  const used = new Set<string>();

  const sorted = [...rankings].sort((a, b) => a.rank - b.rank);
  for (const confed of Object.keys(quotas) as ConfederationCode[]) {
    const cap = quotas[confed];
    let added = 0;
    for (const r of sorted) {
      if (added >= cap) break;
      if (r.confederation === confed && !used.has(r.nationCode)) {
        used.add(r.nationCode);
        selected.push(r.nationCode);
        added++;
      }
    }
  }
  for (const r of sorted) {
    if (selected.length >= 48) break;
    if (!used.has(r.nationCode)) {
      used.add(r.nationCode);
      selected.push(r.nationCode);
    }
  }
  return selected.slice(0, 48);
}

/**
 * Generates an official World Cup Draw 7 months before the tournament:
 * - 4 Seeding Pots (12 teams each) based on live FIFA World Rankings
 * - 12 Groups (A..L, 4 teams each)
 * - Enforces FIFA Confederation Separation Rules:
 *   Max 2 UEFA nations per group, Max 1 nation from any other confederation per group.
 */
export function conductWorldCupDraw(
  wcYear: number,
  drawDate: string,
  rankings: FIFAWorldRankingEntry[],
  userNationCode?: string
): { drawState: WorldCupDrawState; competition: NationalTournamentCompetition } {
  const participants = selectWorldCup48Participants(rankings);
  const rankMap = new Map(rankings.map(r => [r.nationCode, r]));

  // Sort participants by FIFA ranking ascending (Rank 1..48)
  const ordered = [...participants].sort(
    (a, b) => (rankMap.get(a)?.rank || 99) - (rankMap.get(b)?.rank || 99)
  );
  // Guarantee user-managed nation is included if complete & near qualification
  if (userNationCode && !ordered.includes(userNationCode) && ordered.length === 48) {
    ordered[47] = userNationCode;
  }

  const pots: { potNumber: 1 | 2 | 3 | 4; nationCodes: string[] }[] = [
    { potNumber: 1, nationCodes: ordered.slice(0, 12) },
    { potNumber: 2, nationCodes: ordered.slice(12, 24) },
    { potNumber: 3, nationCodes: ordered.slice(24, 36) },
    { potNumber: 4, nationCodes: ordered.slice(36, 48) }
  ];

  const groupLabels = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
  const groups: NationalTournamentGroup[] = groupLabels.map(lbl => ({
    groupId: `grp_${lbl}`,
    groupName: `グループ${lbl}`,
    nationCodes: [],
    standings: []
  }));

  const getConfed = (code: string): ConfederationCode =>
    rankMap.get(code)?.confederation || getNationSeed(code)?.confederation || 'UEFA';

  const canPlaceInGroup = (group: NationalTournamentGroup, nationCode: string): boolean => {
    if (group.nationCodes.length >= 4) return false;
    const conf = getConfed(nationCode);
    const sameConfCount = group.nationCodes.filter(c => getConfed(c) === conf).length;
    if (conf === 'UEFA') {
      return sameConfCount < 2;
    }
    return sameConfCount < 1;
  };

  // Place Pot 1..4 into Groups A..L strictly respecting confederation separation constraints via MRV backtracking
  for (const pot of pots) {
    const potTeams = [...pot.nationCodes].sort((a, b) => {
      const ha = ((a.charCodeAt(0) * 31 + wcYear * 17) % 97);
      const hb = ((b.charCodeAt(0) * 31 + wcYear * 17) % 97);
      return ha - hb;
    });

    const placePotTeams = (remaining: string[]): boolean => {
      if (remaining.length === 0) return true;
      let bestTeamIdx = 0;
      let bestCandidates: NationalTournamentGroup[] = [];
      for (let idx = 0; idx < remaining.length; idx++) {
        const code = remaining[idx];
        const valid = groups.filter(g => g.nationCodes.length < pot.potNumber && canPlaceInGroup(g, code));
        if (idx === 0 || valid.length < bestCandidates.length) {
          bestTeamIdx = idx;
          bestCandidates = valid;
        }
        if (bestCandidates.length === 0) return false;
      }
      const chosenCode = remaining[bestTeamIdx];
      const nextRemaining = remaining.filter((_, i) => i !== bestTeamIdx);
      const rot = (chosenCode.charCodeAt(0) + wcYear) % bestCandidates.length;
      for (let offset = 0; offset < bestCandidates.length; offset++) {
        const g = bestCandidates[(rot + offset) % bestCandidates.length];
        g.nationCodes.push(chosenCode);
        if (placePotTeams(nextRemaining)) return true;
        g.nationCodes.pop();
      }
      return false;
    };

    const solved = placePotTeams(potTeams);
    if (!solved) {
      // Defensive fallback only if custom ranking input exceeds mathematical feasibility
      for (const code of potTeams) {
        const target =
          groups.find(g => g.nationCodes.length < pot.potNumber && canPlaceInGroup(g, code)) ||
          groups.find(g => g.nationCodes.length < pot.potNumber);
        if (target) {
          target.nationCodes.push(code);
        }
      }
    }

    for (const g of groups) {
      g.standings = g.nationCodes.map(c => makeEmptyGroupRow(c));
    }
  }

  // Generate Group Stage Round 1..3 dates inside June of wcYear
  const roundDates = [
    [`${wcYear}-06-12`, `${wcYear}-06-13`],
    [`${wcYear}-06-17`, `${wcYear}-06-18`],
    [`${wcYear}-06-22`, `${wcYear}-06-23`]
  ];
  const matches: NationalTournamentStageMatch[] = [];
  groups.forEach((g, gIdx) => {
    const [t0, t1, t2, t3] = g.nationCodes;
    if (!t0 || !t1 || !t2 || !t3) return;
    const pairings: Array<[string, string, number]> = [
      [t0, t1, 0],
      [t2, t3, 0],
      [t0, t2, 1],
      [t1, t3, 1],
      [t0, t3, 2],
      [t1, t2, 2]
    ];
    pairings.forEach(([h, a, rIdx], pIdx) => {
      const d = roundDates[rIdx][(gIdx + pIdx) % 2];
      matches.push({
        id: `wc_${wcYear}_${g.groupId}_m${rIdx}_${pIdx}`,
        stage: 'group_stage',
        stageLabel: `${g.groupName} 第${rIdx + 1}節`,
        date: d,
        homeNationCode: h,
        awayNationCode: a,
        status: 'scheduled'
      });
    });
  });

  const drawState: WorldCupDrawState = {
    year: wcYear,
    drawDate,
    completed: true,
    pots,
    groups
  };

  const competition: NationalTournamentCompetition = {
    id: `world_cup_${wcYear}`,
    type: 'world_cup',
    name: `${wcYear} FIFA ワールドカップ`,
    confederation: 'FIFA',
    year: wcYear,
    startDate: `${wcYear}-06-11`,
    endDate: `${wcYear}-07-19`,
    status: 'draw_completed',
    groups,
    matches,
    participantNationCodes: ordered,
    drawState
  };

  return { drawState, competition };
}

export function buildContinentalCupCompetition(
  type: NationalTournamentCompetition['type'],
  year: number,
  rankings: FIFAWorldRankingEntry[]
): NationalTournamentCompetition {
  const confedMap: Partial<Record<NationalTournamentCompetition['type'], { name: string; confed: ConfederationCode; count: number; start: string; end: string }>> = {
    euro: { name: `UEFA EURO ${year}`, confed: 'UEFA', count: 24, start: `${year}-06-14`, end: `${year}-07-14` },
    copa_america: { name: `コパ・アメリカ ${year}`, confed: 'CONMEBOL', count: 12, start: `${year}-06-20`, end: `${year}-07-14` },
    asian_cup: { name: `AFC アジアカップ ${year}`, confed: 'AFC', count: 16, start: `${year}-01-12`, end: `${year}-02-10` },
    afcon: { name: `アフリカネイションズカップ ${year}`, confed: 'CAF', count: 16, start: `${year}-01-15`, end: `${year}-02-14` },
    gold_cup: { name: `CONCACAF ゴールドカップ ${year}`, confed: 'CONCACAF', count: 12, start: `${year}-06-15`, end: `${year}-07-08` },
    ofc_nations_cup: { name: `OFC ネイションズカップ ${year}`, confed: 'OFC', count: 6, start: `${year}-06-15`, end: `${year}-06-30` }
  };

  const spec = confedMap[type] || { name: `国際大会 ${year}`, confed: 'UEFA' as ConfederationCode, count: 16, start: `${year}-06-14`, end: `${year}-07-14` };
  const confedTeams = rankings
    .filter(r => r.confederation === spec.confed)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, spec.count)
    .map(r => r.nationCode);

  const groupSize = 4;
  const numGroups = Math.max(1, Math.floor(confedTeams.length / groupSize));
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const groups: NationalTournamentGroup[] = [];
  for (let g = 0; g < numGroups; g++) {
    const groupTeams: string[] = [];
    for (let slot = 0; slot < groupSize; slot++) {
      const idx = slot * numGroups + g;
      if (confedTeams[idx]) groupTeams.push(confedTeams[idx]);
    }
    groups.push({
      groupId: `${type}_${year}_grp_${letters[g] || g}`,
      groupName: `グループ${letters[g] || g + 1}`,
      nationCodes: groupTeams,
      standings: groupTeams.map(makeEmptyGroupRow)
    });
  }

  const startMonth = spec.start.slice(0, 7);
  const matches: NationalTournamentStageMatch[] = [];
  groups.forEach(g => {
    const [t0, t1, t2, t3] = g.nationCodes;
    if (!t0 || !t1 || !t2 || !t3) return;
    const pairs: Array<[string, string, number]> = [
      [t0, t1, 15],
      [t2, t3, 15],
      [t0, t2, 19],
      [t1, t3, 19],
      [t0, t3, 23],
      [t1, t2, 23]
    ];
    pairs.forEach(([h, a, dayNum], idx) => {
      matches.push({
        id: `${type}_${year}_${g.groupId}_m${idx}`,
        stage: 'group_stage',
        stageLabel: `${g.groupName} 第${Math.floor(idx / 2) + 1}節`,
        date: `${startMonth}-${String(dayNum).padStart(2, '0')}`,
        homeNationCode: h,
        awayNationCode: a,
        status: 'scheduled'
      });
    });
  });

  return {
    id: `${type}_${year}`,
    type,
    name: spec.name,
    confederation: spec.confed,
    year,
    startDate: spec.start,
    endDate: spec.end,
    status: 'upcoming',
    groups,
    matches,
    participantNationCodes: confedTeams
  };
}

function simulateAiNationalMatch(
  homeCode: string,
  awayCode: string,
  rankings: FIFAWorldRankingEntry[],
  date: string,
  allowDraw: boolean
): { homeScore: number; awayScore: number; winnerCode?: string; penH?: number; penA?: number } {
  const hRank = rankings.find(r => r.nationCode === homeCode);
  const aRank = rankings.find(r => r.nationCode === awayCode);
  const hPts = hRank?.points ?? getNationSeed(homeCode)?.points ?? 1400;
  const aPts = aRank?.points ?? getNationSeed(awayCode)?.points ?? 1400;

  let hash = 2166136261;
  const seedStr = `${date}_${homeCode}_${awayCode}`;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const r1 = ((hash >>> 0) % 1000) / 1000;
  const r2 = (((hash >>> 10) >>> 0) % 1000) / 1000;

  const strengthDiff = (hPts - aPts) / 180;
  const expH = Math.max(0.35, Math.min(3.1, 1.35 + strengthDiff * 0.65));
  const expA = Math.max(0.35, Math.min(3.1, 1.2 - strengthDiff * 0.65));

  const sampleGoals = (exp: number, u: number) => {
    const threshold1 = Math.exp(-exp);
    const threshold2 = threshold1 + exp * Math.exp(-exp);
    const threshold3 = threshold2 + (exp * exp / 2) * Math.exp(-exp);
    const threshold4 = threshold3 + (exp * exp * exp / 6) * Math.exp(-exp);
    if (u < threshold1) return 0;
    if (u < threshold2) return 1;
    if (u < threshold3) return 2;
    if (u < threshold4) return 3;
    return 4;
  };

  let homeScore = sampleGoals(expH, r1);
  let awayScore = sampleGoals(expA, r2);

  let penH: number | undefined;
  let penA: number | undefined;
  let winnerCode: string | undefined;

  if (!allowDraw && homeScore === awayScore) {
    if (hPts + (r1 * 80 - 40) >= aPts) {
      penH = 5;
      penA = 4;
      winnerCode = homeCode;
    } else {
      penH = 4;
      penA = 5;
      winnerCode = awayCode;
    }
  } else if (homeScore > awayScore) {
    winnerCode = homeCode;
  } else if (awayScore > homeScore) {
    winnerCode = awayCode;
  }

  return { homeScore, awayScore, winnerCode, penH, penA };
}

function advanceGroupStandings(
  comp: NationalTournamentCompetition,
  match: NationalTournamentStageMatch,
  homeScore: number,
  awayScore: number
) {
  for (const g of comp.groups) {
    const hRow = g.standings.find(r => r.nationCode === match.homeNationCode);
    const aRow = g.standings.find(r => r.nationCode === match.awayNationCode);
    if (hRow && aRow) {
      hRow.played += 1;
      aRow.played += 1;
      hRow.goalsFor += homeScore;
      hRow.goalsAgainst += awayScore;
      aRow.goalsFor += awayScore;
      aRow.goalsAgainst += homeScore;
      hRow.goalDiff = hRow.goalsFor - hRow.goalsAgainst;
      aRow.goalDiff = aRow.goalsFor - aRow.goalsAgainst;

      if (homeScore > awayScore) {
        hRow.won += 1;
        hRow.points += 3;
        aRow.lost += 1;
      } else if (awayScore > homeScore) {
        aRow.won += 1;
        aRow.points += 3;
        hRow.lost += 1;
      } else {
        hRow.drawn += 1;
        aRow.drawn += 1;
        hRow.points += 1;
        aRow.points += 1;
      }

      g.standings.sort((x, y) => y.points - x.points || y.goalDiff - x.goalDiff || y.goalsFor - x.goalsFor);
      break;
    }
  }
}

export function processDailyNationalCompetitions(
  state: GameWorldState,
  nextDate: string
): GameWorldState {
  let working = ensureNationalWorldState(state);
  const comps = {
    worldCups: { ...(working.nationalCompetitions?.worldCups || {}) },
    continentalCups: { ...(working.nationalCompetitions?.continentalCups || {}) },
    qualifiers: { ...(working.nationalCompetitions?.qualifiers || {}) }
  };

  const wcYear = getNextWorldCupYear(nextDate);
  const drawTargetDate = getWorldCupDrawTargetDate(wcYear);
  let nextNews = [...working.news];
  let nextInterviews = [...(working.nationalInterviews || [])];
  let nextSp = working.smartphone;

  // 1. Conduct World Cup Draw 7 months prior (on drawTargetDate or once reached)
  if (!comps.worldCups[wcYear] && nextDate >= drawTargetDate) {
    const userCode = working.nationalManager?.status === 'active' ? working.nationalManager.activeNationCode : undefined;
    const { drawState, competition } = conductWorldCupDraw(
      wcYear,
      nextDate,
      working.fifaRankings || [],
      userCode
    );
    comps.worldCups[wcYear] = competition;

    const userGroup = userCode ? drawState.groups.find(g => g.nationCodes.includes(userCode)) : undefined;
    const groupText = userGroup
      ? `${working.nationalManager!.nationName}は${userGroup.groupName}（${userGroup.nationCodes.map(c => getNationSeed(c)?.name || c).join('・')}）に入りました。`
      : `全12グループ（計48ヶ国）の組み合わせが確定しました。`;

    const drawTitle = `【${wcYear}W杯 組み合わせ抽選会】本大会7ヶ月前に運命のグループ決定！`;
    nextNews = [
      {
        id: `news_wc_draw_${wcYear}`,
        date: nextDate,
        headline: drawTitle,
        body: `FIFAワールドカップ${wcYear}の組み合わせ抽選会が実施されました。FIFAランキングに基づくPot1〜4と地域連盟制限をクリアし、${groupText}`,
        category: 'board',
        importance: 'high'
      },
      ...nextNews
    ];

    if (nextSp) {
      const comments = generateNationalSnsComments(
        drawTitle,
        userGroup ? working.nationalManager!.nationName : '日本代表',
        working.manager.name,
        nextDate,
        `wc_draw_${wcYear}`
      );
      nextSp = {
        ...nextSp,
        newsFeed: [
          {
            id: `sp_news_wc_draw_${wcYear}`,
            date: nextDate,
            title: drawTitle,
            summary: groupText,
            category: 'club' as const,
            isRead: false,
            comments
          },
          ...nextSp.newsFeed
        ].slice(0, 60)
      };
    }

    if (userCode && userGroup && working.nationalManager?.status === 'active') {
      const iv: NationalInterviewRequest = {
        id: `nt_iv_draw_${wcYear}`,
        date: nextDate,
        nationCode: userCode,
        topic: 'draw_reaction',
        mediaSource: `${working.nationalManager.nationName}共同記者会見`,
        question: `W杯本大会で${userGroup.groupName}（${userGroup.nationCodes.map(c => getNationSeed(c)?.name || c).join('、')}）に入りました。この組分けをどう受け止めていますか？`,
        choices: [
          {
            id: 'confident',
            label: 'どの相手でも自分たちのサッカーを貫く',
            quote: 'タフなグループですが、我々のスタイルで堂々とグループ首位突破を目指します。',
            moraleDelta: 5,
            confidenceDelta: 4,
            effectSummary: 'チームの自信と期待感 +5'
          },
          {
            id: 'respect',
            label: '各国をリスペクトし一戦必勝で準備する',
            quote: '7ヶ月後の本大会に向け、対戦国を徹底分析して万全の準備を整えます。',
            moraleDelta: 3,
            confidenceDelta: 3,
            effectSummary: '協会信頼度 +3 / 堅実評価'
          }
        ],
        status: 'pending'
      };
      nextInterviews = [iv, ...nextInterviews].slice(0, 15);
    }
  }

  // 2. Initialize Continental Cups in scheduled tournament years
  const yearNum = parseInt(nextDate.slice(0, 4), 10) || 2026;
  const continentalSpecs: Array<{ type: NationalTournamentCompetition['type']; matchYear: boolean }> = [
    { type: 'asian_cup', matchYear: yearNum % 4 === 3 }, // 2027, 2031
    { type: 'afcon', matchYear: yearNum % 2 === 1 },     // 2027, 2029
    { type: 'gold_cup', matchYear: yearNum % 2 === 1 },  // 2027, 2029
    { type: 'euro', matchYear: yearNum % 4 === 0 && yearNum >= 2028 && (yearNum - 2028) % 4 === 0 }, // 2028, 2032
    { type: 'copa_america', matchYear: yearNum % 4 === 0 && yearNum >= 2028 && (yearNum - 2028) % 4 === 0 },
    { type: 'ofc_nations_cup', matchYear: yearNum % 4 === 0 && yearNum >= 2028 && (yearNum - 2028) % 4 === 0 }
  ];

  for (const cs of continentalSpecs) {
    if (!cs.matchYear) continue;
    const key = `${cs.type}_${yearNum}`;
    if (!comps.continentalCups[key]) {
      comps.continentalCups[key] = buildContinentalCupCompetition(cs.type, yearNum, working.fifaRankings || []);
    }
  }

  // 3. Process AI matches occurring on nextDate across World Cup & Continental Cups, and schedule user NT matches if active
  let nextRankings = [...(working.fifaRankings || [])];
  const nextNationalFixtures = [...(working.nationalFixtures || [])];
  const userNation = working.nationalManager?.status === 'active' ? working.nationalManager.activeNationCode : undefined;

  const allActiveComps: NationalTournamentCompetition[] = [
    ...Object.values(comps.worldCups),
    ...Object.values(comps.continentalCups)
  ];

  for (const comp of allActiveComps) {
    if (nextDate >= comp.startDate && comp.status !== 'completed') {
      if (comp.status === 'upcoming' || comp.status === 'draw_completed') {
        comp.status = 'group_stage';
      }

      // Schedule any user tournament matches onto state.nationalFixtures so user can play them live
      if (userNation) {
        for (const m of comp.matches) {
          if (
            m.status === 'scheduled' &&
            (m.homeNationCode === userNation || m.awayNationCode === userNation) &&
            !nextNationalFixtures.some(f => f.id === (m.fixtureId || `nt_comp_${m.id}`))
          ) {
            const hSeed = getNationSeed(m.homeNationCode);
            const aSeed = getNationSeed(m.awayNationCode);
            const fxId = `nt_comp_${m.id}`;
            m.fixtureId = fxId;
            nextNationalFixtures.push({
              id: fxId,
              competition: comp.type,
              competitionName: `${comp.name} ${m.stageLabel}`,
              date: m.date,
              homeClubId: `nt_${m.homeNationCode}`,
              awayClubId: `nt_${m.awayNationCode}`,
              homeClubName: `${hSeed?.flag || ''} ${hSeed?.name || m.homeNationCode}代表`,
              awayClubName: `${aSeed?.flag || ''} ${aSeed?.name || m.awayNationCode}代表`,
              status: 'upcoming',
              isUserMatch: true,
              isNationalTeamMatch: true,
              homeNationCode: m.homeNationCode,
              awayNationCode: m.awayNationCode,
              nationalCompetitionId: comp.id
            });
          }
        }
      }

      // Simulate AI vs AI tournament matches on nextDate
      for (const m of comp.matches) {
        if (m.status === 'scheduled' && m.date === nextDate) {
          const involvesUser = userNation && (m.homeNationCode === userNation || m.awayNationCode === userNation);
          if (involvesUser) continue; // User plays this on matchday!

          const allowDraw = m.stage === 'group_stage';
          const sim = simulateAiNationalMatch(m.homeNationCode, m.awayNationCode, nextRankings, nextDate, allowDraw);
          m.homeScore = sim.homeScore;
          m.awayScore = sim.awayScore;
          m.winnerNationCode = sim.winnerCode;
          m.penaltyHome = sim.penH;
          m.penaltyAway = sim.penA;
          m.status = 'finished';

          if (m.stage === 'group_stage') {
            advanceGroupStandings(comp, m, sim.homeScore, sim.awayScore);
          }
        }
      }

      // Check progression from Group Stage -> Knockout Final Stage (Top group winners/runners-up into QF/SF/Final)
      const allGroupFinished = comp.groups.length > 0 && comp.matches.every(m => m.status === 'finished');
      if (allGroupFinished && comp.status === 'group_stage') {
        const qualifiers = comp.groups
          .flatMap(g => g.standings.slice(0, 2))
          .slice(0, comp.type === 'world_cup' ? 16 : 8)
          .map(r => r.nationCode);

        if (qualifiers.length >= 4) {
          comp.status = 'knockout';
          const koDate = comp.endDate;
          const koMatches: NationalTournamentStageMatch[] = [];
          if (qualifiers.length >= 8) {
            for (let i = 0; i < 4; i++) {
              koMatches.push({
                id: `${comp.id}_qf_${i}`,
                stage: 'qf',
                stageLabel: `準々決勝 #${i + 1}`,
                date: nextDate >= koDate ? nextDate : `${comp.year}-07-04`,
                homeNationCode: qualifiers[i * 2],
                awayNationCode: qualifiers[i * 2 + 1],
                status: 'scheduled'
              });
            }
          } else {
            koMatches.push(
              {
                id: `${comp.id}_sf_0`,
                stage: 'sf',
                stageLabel: '準決勝 #1',
                date: nextDate,
                homeNationCode: qualifiers[0],
                awayNationCode: qualifiers[3],
                status: 'scheduled'
              },
              {
                id: `${comp.id}_sf_1`,
                stage: 'sf',
                stageLabel: '準決勝 #2',
                date: nextDate,
                homeNationCode: qualifiers[1],
                awayNationCode: qualifiers[2],
                status: 'scheduled'
              }
            );
          }
          comp.matches.push(...koMatches);
        } else {
          comp.status = 'completed';
        }
      } else if (comp.status === 'knockout') {
        const qfs = comp.matches.filter(m => m.stage === 'qf');
        const sfs = comp.matches.filter(m => m.stage === 'sf');
        const finals = comp.matches.filter(m => m.stage === 'final');

        if (qfs.length === 4 && qfs.every(m => m.status === 'finished') && sfs.length === 0) {
          comp.matches.push(
            {
              id: `${comp.id}_sf_0`,
              stage: 'sf',
              stageLabel: '準決勝 #1',
              date: `${comp.year}-07-09`,
              homeNationCode: qfs[0].winnerNationCode || qfs[0].homeNationCode,
              awayNationCode: qfs[1].winnerNationCode || qfs[1].homeNationCode,
              status: 'scheduled'
            },
            {
              id: `${comp.id}_sf_1`,
              stage: 'sf',
              stageLabel: '準決勝 #2',
              date: `${comp.year}-07-10`,
              homeNationCode: qfs[2].winnerNationCode || qfs[2].homeNationCode,
              awayNationCode: qfs[3].winnerNationCode || qfs[3].homeNationCode,
              status: 'scheduled'
            }
          );
        } else if (sfs.length === 2 && sfs.every(m => m.status === 'finished') && finals.length === 0) {
          const w1 = sfs[0].winnerNationCode || sfs[0].homeNationCode;
          const w2 = sfs[1].winnerNationCode || sfs[1].homeNationCode;
          const l1 = w1 === sfs[0].homeNationCode ? sfs[0].awayNationCode : sfs[0].homeNationCode;
          const l2 = w2 === sfs[1].homeNationCode ? sfs[1].awayNationCode : sfs[1].homeNationCode;
          comp.matches.push(
            {
              id: `${comp.id}_third`,
              stage: 'third_place',
              stageLabel: '3位決定戦',
              date: `${comp.year}-07-13`,
              homeNationCode: l1,
              awayNationCode: l2,
              status: 'scheduled'
            },
            {
              id: `${comp.id}_final`,
              stage: 'final',
              stageLabel: '決勝',
              date: comp.endDate,
              homeNationCode: w1,
              awayNationCode: w2,
              status: 'scheduled'
            }
          );
        } else if (finals.length === 1 && finals[0].status === 'finished') {
          const fin = finals[0];
          const third = comp.matches.find(m => m.stage === 'third_place');
          comp.championNationCode = fin.winnerNationCode || fin.homeNationCode;
          comp.runnerUpNationCode = comp.championNationCode === fin.homeNationCode ? fin.awayNationCode : fin.homeNationCode;
          comp.thirdPlaceNationCode = third?.winnerNationCode;
          comp.status = 'completed';

          const champSeed = getNationSeed(comp.championNationCode);
          nextNews = [
            {
              id: `news_nt_champ_${comp.id}`,
              date: nextDate,
              headline: `【${comp.name} 優勝】${champSeed?.flag || ''} ${champSeed?.name || comp.championNationCode}が頂点に輝く！`,
              body: `${comp.name}決勝が行われ、${champSeed?.name || comp.championNationCode}が見事優勝を果たしました！`,
              category: 'board',
              importance: 'high'
            },
            ...nextNews
          ];

          // If this tournament's dates do not fall inside an international window that will batch-process it on comp.endDate,
          // run a batch FIFA ranking update right on tournament completion.
          const hasCoveringWindow = (working.internationalWindows || []).some(
            w => comp.startDate >= w.startDate && comp.endDate <= w.endDate
          );
          const compBatchKey = `comp_batch_${comp.id}`;
          const alreadyProcessed = (working.processedInternationalWindowIds || []).includes(compBatchKey);
          const processedFifaSet = new Set(working.processedFifaMatchIds || []);
          if (!hasCoveringWindow && !alreadyProcessed) {
            const newlySettled = comp.matches.filter(m => {
              if (m.status !== 'finished') return false;
              const matchKey = m.fixtureId || `nt_comp_${m.id}`;
              return !processedFifaSet.has(matchKey) && !processedFifaSet.has(m.id);
            });
            const batchInputs = newlySettled.map(m => ({
              homeNationCode: m.homeNationCode,
              awayNationCode: m.awayNationCode,
              homeScore: m.homeScore ?? 0,
              awayScore: m.awayScore ?? 0,
              compType: comp.type
            }));
            if (batchInputs.length > 0) {
              const batchResult = recalculateFifaRankingsBatch(nextRankings, batchInputs, nextDate);
              nextRankings = batchResult.rankings.map(r => ({
                ...r,
                rankingStatus: 'official' as const,
                provisionalPointsDelta: 0
              }));
            } else {
              nextRankings = nextRankings.map(r => ({
                ...r,
                rankingStatus: 'official' as const,
                provisionalPointsDelta: 0
              }));
            }
            const addedMatchKeys = comp.matches
              .filter(m => m.status === 'finished')
              .map(m => m.fixtureId || `nt_comp_${m.id}`)
              .filter(k => !processedFifaSet.has(k));
            working = {
              ...working,
              processedInternationalWindowIds: [...(working.processedInternationalWindowIds || []), compBatchKey],
              processedFifaMatchIds: [...(working.processedFifaMatchIds || []), ...addedMatchKeys]
            };
          }

          if (working.nationalManager?.status === 'active' && working.nationalManager.activeNationCode === comp.championNationCode) {
            working = {
              ...working,
              manager: {
                ...working.manager,
                careerTrophies: (working.manager.careerTrophies || 0) + 1
              },
              nationalManager: {
                ...working.nationalManager,
                trophies: [...working.nationalManager.trophies, comp.name]
              }
            };
          }
        }
      }
    }
  }

  return {
    ...working,
    fifaRankings: nextRankings,
    nationalCompetitions: comps,
    nationalFixtures: nextNationalFixtures.sort((a, b) => a.date.localeCompare(b.date)),
    nationalInterviews: nextInterviews,
    news: nextNews,
    smartphone: nextSp
  };
}
