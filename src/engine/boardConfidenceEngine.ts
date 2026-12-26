/**
 * Realistic Board Confidence & Sacking Engine (理事会信頼度・解任システム)
 * 
 * Rules:
 * 1. Expectation vs Reality differential:
 *    - European 1st/2nd heavyweights losing to minnows/J-League clubs face steep confidence drops (-14% to -22% in official matches).
 *    - Pre-season friendly losses have lighter penalties (-4% to -8%), but repeated failures accumulate.
 *    - Expected wins against minnows grant minimal or zero boost (0 to +1%), preventing endless inflation.
 *    - Upset wins against heavyweights grant large boosts (+6% to +10%).
 * 2. Winless streak tracking:
 *    - Draws & losses increment winless streak. Wins reset it.
 *    - 5 matches winless: clear drop (-8%).
 *    - 6 matches winless: severe drop (-12%).
 *    - 7+ matches winless: compounding crisis (-15%+).
 * 3. Realistic sacking:
 *    - Confidence <20% dramatically raises sacking probability.
 *    - Weighted by expectations, winless streak, and club stature.
 */

import { GameWorldState, MatchFixture, Club, NewsItem, ManagerProfile } from '../types/game';

export type BoardConfidenceStage = '通常' | '注意' | '警告' | '解任危機' | '解任';

export interface BoardConfidenceAuditEntry {
  date: string;
  matchId?: string;
  opponentName?: string;
  delta: number;
  newConfidence: number;
  reason: string;
  stage: BoardConfidenceStage;
}

export function applyDiminishingTrustDelta(
  current: number,
  rawDelta: number,
  min: number = 0,
  max: number = 100
): number {
  const safeCurrent = Number.isFinite(current) ? current : 75;
  if (!Number.isFinite(rawDelta) || rawDelta === 0) {
    return Math.max(min, Math.min(max, Math.round(safeCurrent)));
  }

  let effectiveDelta = rawDelta;
  if (rawDelta > 0) {
    if (safeCurrent >= 96) {
      effectiveDelta = rawDelta >= 6 ? 1 : 0;
    } else if (safeCurrent >= 92) {
      effectiveDelta = Math.max(rawDelta >= 4 ? 1 : 0, Math.round(rawDelta * 0.22));
    } else if (safeCurrent >= 86) {
      effectiveDelta = Math.max(1, Math.round(rawDelta * 0.42));
    } else if (safeCurrent >= 78) {
      effectiveDelta = Math.max(1, Math.round(rawDelta * 0.68));
    }
  }

  return Math.max(min, Math.min(max, Math.round(safeCurrent + effectiveDelta)));
}

export function getCanonicalBoardConfidence(state: GameWorldState): number {
  return Math.max(0, Math.min(100, Math.round(state.boardConfidence ?? 75)));
}

export function getBoardConfidenceBreakdown(state: GameWorldState): {
  confidence: number;
  fanApproval: number;
  stage: BoardConfidenceStage;
  rank: number | null;
  expectedRankMax: number;
  statusSummary: string;
} {
  const confidence = getCanonicalBoardConfidence(state);
  const fanApproval = Math.max(0, Math.min(100, Math.round(state.fanApproval ?? 75)));
  const stage = state.boardConfidenceStage || getBoardConfidenceStage(confidence, state.isSacked);
  const userClub = state.userClubId ? state.clubs[state.userClubId] : undefined;
  let rank: number | null = null;
  let expectedRankMax = 10;

  if (userClub) {
    const table = state.standings?.[userClub.league] || [];
    const idx = table.findIndex(r => r.clubId === userClub.id);
    if (idx !== -1 && (table[idx]?.played || 0) > 0) rank = idx + 1;
    if (userClub.target === 'リーグ優勝') expectedRankMax = 1;
    else if (userClub.target === 'チャンピオンズリーグ出場圏') expectedRankMax = 4;
    else if (userClub.target === '欧州大会圏内' || userClub.target === '1部昇格') expectedRankMax = 6;
    else if (userClub.target === '上位進出' || userClub.target === '昇格プレーオフ進出') expectedRankMax = 7;
    else if (userClub.target === '中位安定') expectedRankMax = 12;
    else expectedRankMax = 17;
  }

  const statusSummary =
    stage === '解任'
      ? '解任決定・新天地模索'
      : stage === '解任危機'
        ? '解任危機（30%以下）・即時改善が必要'
        : stage === '警告'
          ? '警告（40%以下）・目標ラインの挽回が必要'
          : stage === '注意'
            ? '注意（50%以下）・結果の上積みが必要'
            : confidence >= 88
              ? '盤石の信頼体制'
              : '安定した協力関係';

  return { confidence, fanApproval, stage, rank, expectedRankMax, statusSummary };
}

export function getSeasonKeyFromDate(dateStr?: string, fallbackSeason?: string): string {
  if (fallbackSeason && /^\d{4}\/\d{2}$/.test(fallbackSeason)) return fallbackSeason;
  const iso = dateStr || '2026-07-01';
  const y = parseInt(iso.slice(0, 4), 10) || 2026;
  const m = parseInt(iso.slice(5, 7), 10) || 7;
  const startYear = m >= 7 ? y : y - 1;
  return `${startYear}/${String(startYear + 1).slice(2)}`;
}

export function isClubDismissedInSeason(state: Pick<GameWorldState, 'dismissedClubsBySeason' | 'season' | 'currentDate'>, clubId?: string | null): boolean {
  if (!clubId) return false;
  const seasonKey = getSeasonKeyFromDate(state.currentDate, state.season);
  const list = state.dismissedClubsBySeason?.[seasonKey] || [];
  return list.includes(clubId);
}

export function recordClubDismissalForSeason(
  existing: Record<string, string[]> | undefined,
  season: string | undefined,
  clubId?: string | null,
  currentDate?: string
): Record<string, string[]> {
  const map: Record<string, string[]> = { ...(existing || {}) };
  if (!clubId) return map;
  const key = getSeasonKeyFromDate(currentDate, season);
  const currentList = Array.isArray(map[key]) ? map[key] : [];
  if (!currentList.includes(clubId)) {
    map[key] = [...currentList, clubId];
  }
  return map;
}

/**
 * Computes initial board confidence (strictly 50-65%) when appointing to a new club
 * based on manager reputation, historical win rate, and trophies.
 */
export function calculateAppointmentInitialConfidence(
  manager?: Partial<ManagerProfile>,
  club?: Partial<Club> | null
): number {
  const rep = manager?.reputation ?? 50;
  const matches = manager?.matchesManaged ?? 0;
  const wins = manager?.wins ?? 0;
  const winRate = matches >= 5 ? wins / matches : 0.45;
  const trophies = manager?.careerTrophies ?? 0;

  let base = 52;
  // Reputation contribution: 50 -> +0, 70 -> +4, 90+ -> +7
  base += Math.max(0, Math.min(7, Math.round((rep - 50) * 0.18)));
  // Win rate contribution: 0..+4
  if (matches >= 5) {
    base += Math.max(0, Math.min(4, Math.round((winRate - 0.35) * 14)));
  } else {
    base += 1;
  }
  // Trophies contribution: 0..+4
  base += Math.min(4, trophies);
  // Elite clubs scrutinize new hires slightly more strictly (-2)
  if (club?.tier === 'Elite') {
    base -= 2;
  }

  return Math.max(50, Math.min(65, Math.round(base)));
}

function isoDaysDiff(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
  return Math.round((b - a) / 86400000);
}

/**
 * Clamps a requested board confidence delta to both single-step bounds and the
 * rolling 30-day cumulative +/-10 cap.
 */
export function applyRollingMonthlyBoardDelta(
  currentConfidence: number,
  requestedDelta: number,
  currentDate: string,
  rollingLog: Array<{ date: string; delta: number }> = [],
  options?: { singleStepMin?: number; singleStepMax?: number; monthlyCap?: number }
): {
  newConfidence: number;
  appliedDelta: number;
  updatedRollingLog: Array<{ date: string; delta: number }>;
} {
  const safeCurrent = Math.max(0, Math.min(100, Math.round(Number.isFinite(currentConfidence) ? currentConfidence : 65)));
  const stepMin = options?.singleStepMin ?? -3;
  const stepMax = options?.singleStepMax ?? 3;
  const monthlyCap = options?.monthlyCap ?? 10;

  const recentLog = (rollingLog || []).filter(entry => {
    if (!entry || !entry.date) return false;
    const diff = isoDaysDiff(entry.date, currentDate);
    return diff >= 0 && diff <= 30;
  });

  const rollingNet30d = recentLog.reduce((sum, entry) => sum + (Number.isFinite(entry.delta) ? entry.delta : 0), 0);
  const clampedStep = Math.max(stepMin, Math.min(stepMax, Math.round(requestedDelta)));

  // Enforce rolling 30-day window [-monthlyCap, +monthlyCap]
  const minAllowedDelta = -monthlyCap - rollingNet30d;
  const maxAllowedDelta = monthlyCap - rollingNet30d;
  let boundedDelta = clampedStep;
  if (boundedDelta > maxAllowedDelta) boundedDelta = Math.max(0, maxAllowedDelta);
  if (boundedDelta < minAllowedDelta) boundedDelta = Math.min(0, minAllowedDelta);

  const nextConfidence = Math.max(0, Math.min(100, safeCurrent + boundedDelta));
  const actualDelta = nextConfidence - safeCurrent;
  const updatedRollingLog =
    actualDelta !== 0
      ? [...recentLog, { date: currentDate, delta: actualDelta }].slice(-60)
      : recentLog.slice(-60);

  return {
    newConfidence: nextConfidence,
    appliedDelta: actualDelta,
    updatedRollingLog
  };
}

export function getBoardConfidenceStage(confidence: number, isSacked: boolean = false): BoardConfidenceStage {
  if (isSacked) return '解任';
  if (confidence <= 30) return '解任危機';
  if (confidence <= 40) return '警告';
  if (confidence <= 50) return '注意';
  return '通常';
}

export interface BoardEvaluationResult {
  delta: number;
  newConfidence: number;
  newConsecutiveLosses: number;
  newConsecutiveWinless: number;
  fanApprovalDelta: number;
  newFanApproval: number;
  sackTriggered: boolean;
  reason: string;
  stage: BoardConfidenceStage;
  auditEntry?: BoardConfidenceAuditEntry;
  newsItem?: NewsItem;
  updatedRollingLog?: Array<{ date: string; delta: number }>;
  newBoardWarningMatchCount?: number;
  newBoardWarningIssued?: boolean;
}

export function calculateClubStature(club: Club): number {
  let score = club.reputation || 50;

  // Tier bonus
  if (club.tier === 'Elite') score += 25;
  else if (club.tier === 'Upper') score += 15;
  else if (club.tier === 'Mid') score += 5;

  // League hierarchy
  if (['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1'].includes(club.league)) {
    score += 15;
  } else if (['championship', 'segunda-division', '2-bundesliga', 'serie-b', 'ligue-2'].includes(club.league)) {
    score += 5;
  } else if (club.league === 'j1-league') {
    score += 0;
  } else if (club.league === 'j2-league') {
    score -= 10;
  }

  return Math.max(20, Math.min(100, score));
}

export function evaluateMatchBoardConfidence(
  state: GameWorldState,
  fixture: MatchFixture,
  userScore: number,
  oppScore: number
): BoardEvaluationResult {
  if (!state.userClubId) {
    return {
      delta: 0,
      newConfidence: state.boardConfidence,
      newConsecutiveLosses: 0,
      newConsecutiveWinless: 0,
      fanApprovalDelta: 0,
      newFanApproval: state.fanApproval,
      sackTriggered: false,
      reason: 'No user club',
      stage: getBoardConfidenceStage(state.boardConfidence, state.isSacked)
    };
  }

  const userClub = state.clubs[state.userClubId];
  const oppClubId = fixture.homeClubId === state.userClubId ? fixture.awayClubId : fixture.homeClubId;
  const oppClub = state.clubs[oppClubId];

  if (!userClub || !oppClub) {
    return {
      delta: 0,
      newConfidence: state.boardConfidence,
      newConsecutiveLosses: state.consecutiveLosses,
      newConsecutiveWinless: state.consecutiveWinless || 0,
      fanApprovalDelta: 0,
      newFanApproval: state.fanApproval,
      sackTriggered: false,
      reason: 'Club data missing',
      stage: getBoardConfidenceStage(state.boardConfidence, state.isSacked)
    };
  }

  const isPreSeason = fixture.competition === 'pre-season';
  const isOfficial = !isPreSeason;
  const isFinal = Boolean(fixture.isFinal || fixture.round?.includes('決勝') || fixture.round?.toLowerCase() === 'final');
  const isUserHome = fixture.homeClubId === userClub.id;
  const isCleanSheet = oppScore === 0;

  const userStature = calculateClubStature(userClub);
  const oppStature = calculateClubStature(oppClub);
  const statureDiff = userStature - oppStature; // positive = user is expected to be superior

  const isEuropeanTopLeague = ['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1'].includes(userClub.league);

  // League table expectation adjustment (Board cares about standings vs target)
  const rawTable = state.standings?.[userClub.league] || [];
  const table = [...rawTable].sort(
    (a, b) => (b.points - a.points) || (b.goalDiff - a.goalDiff) || (b.goalsFor - a.goalsFor) || a.clubName.localeCompare(b.clubName)
  );
  const rankIdx = table.findIndex(r => r.clubId === userClub.id);
  const userRow = rankIdx !== -1 ? table[rankIdx] : undefined;
  const currentRank = rankIdx !== -1 && (userRow?.played || 0) > 0 ? rankIdx + 1 : null;
  let expectedRankMax = 10;
  if (userClub.target === 'リーグ優勝') expectedRankMax = 1;
  else if (userClub.target === 'チャンピオンズリーグ出場圏') expectedRankMax = 4;
  else if (userClub.target === '欧州大会圏内' || userClub.target === '1部昇格') expectedRankMax = 6;
  else if (userClub.target === '上位進出' || userClub.target === '昇格プレーオフ進出') expectedRankMax = 7;
  else if (userClub.target === '中位安定') expectedRankMax = 12;
  else expectedRankMax = 17;

  const playedMatches = userRow?.played || 0;
  const isEarlySeason = playedMatches < 12;
  const isTopThree = currentRank !== null && currentRank <= 3;
  const rankGap = currentRank !== null ? currentRank - expectedRankMax : 0; // positive = below target
  const isBelowTarget = currentRank !== null && !isTopThree && playedMatches >= 10 && rankGap > 0;
  const isUnderperformingRank = currentRank !== null && !isTopThree && playedMatches >= 10 && rankGap >= 2;
  const isSevereUnderperforming = currentRank !== null && !isTopThree && playedMatches >= 14 && rankGap >= 4;
  const isOverachievingRank = currentRank !== null && playedMatches >= 5 && currentRank <= Math.max(1, expectedRankMax - 2);

  let rawBoardDelta = 0;
  let rawFanDelta = 0;
  let newConsecutiveLosses = state.consecutiveLosses || 0;
  let newConsecutiveWinless = state.consecutiveWinless || 0;
  let reason = '';
  let specialNews: NewsItem | undefined;

  // -------------------------------------------------------------
  // Case A: User Lost
  // -------------------------------------------------------------
  if (userScore < oppScore) {
    newConsecutiveLosses += 1;
    newConsecutiveWinless += 1;
    const goalDiff = oppScore - userScore;

    // Check for giant-killing upset loss (ONLY when European top league heavyweight loses to minnow/J-League)
    const isGiantKillingLoss = isEuropeanTopLeague && (
      statureDiff >= 20 || (userStature >= 75 && (oppClub.league === 'j1-league' || oppClub.league === 'j2-league'))
    );

    if (isGiantKillingLoss) {
      if (isOfficial) {
        rawBoardDelta = -2;
        rawFanDelta = -4;
        reason = `【格下に手痛い敗戦】圧倒的優位と目された${oppClub.name}戦での敗北。理事会は懸念を表明。`;
      } else {
        rawBoardDelta = -1;
        rawFanDelta = -2;
        reason = `【プレシーズン番狂わせ敗戦】${oppClub.name}に不覚。新シーズンに向けた仕上がりに懸念の声。`;
      }
    } else if (statureDiff <= -15) {
      rawBoardDelta = isOfficial ? -1 : 0;
      rawFanDelta = isOfficial ? (userScore >= 2 ? 0 : -1) : 0;
      reason = `強豪${oppClub.name}相手の善戦及ばず敗戦。理事会は内容も踏まえ冷静に評価。`;
    } else {
      const baseLossDrop = isEarlySeason ? (goalDiff >= 3 ? -2 : -1) : (goalDiff >= 3 || isUnderperformingRank ? -2 : -2);
      rawBoardDelta = isOfficial ? baseLossDrop : -1;
      rawFanDelta = isOfficial ? (isUserHome && goalDiff >= 2 ? -3 : -2) : -1;
      reason = `${oppClub.name}に競り負け（${userScore}-${oppScore}）。`;
    }
  }
  // -------------------------------------------------------------
  // Case B: User Drew
  // -------------------------------------------------------------
  else if (userScore === oppScore) {
    newConsecutiveLosses = 0;
    newConsecutiveWinless += 1;

    const isMinnowDraw = isEuropeanTopLeague && (
      statureDiff >= 18 || (userStature >= 75 && (oppClub.league === 'j1-league' || oppClub.league === 'j2-league'))
    );

    if (isMinnowDraw && isOfficial) {
      rawBoardDelta = playedMatches < 6 ? 0 : -1;
      rawFanDelta = -1;
      reason = `格下${oppClub.name}相手に勝ち点2を取りこぼし。決定力不足が指摘される。`;
    } else if (statureDiff <= -18 && isOfficial) {
      rawBoardDelta = +1;
      rawFanDelta = userScore >= 2 ? +2 : +1;
      reason = `強豪${oppClub.name}から貴重な勝ち点1を獲得。戦術的な規律が評価される。`;
    } else {
      rawBoardDelta = isOfficial && !isEarlySeason && isUnderperformingRank && isUserHome ? -1 : 0;
      rawFanDelta = userScore >= 2 ? 1 : 0;
      reason = `${oppClub.name}と痛み分けのドロー。`;
    }
  }
  // -------------------------------------------------------------
  // Case C: User Won!
  // -------------------------------------------------------------
  else {
    newConsecutiveLosses = 0;
    newConsecutiveWinless = 0;
    const winMargin = userScore - oppScore;

    const isExpectedWin = isEuropeanTopLeague && (
      statureDiff >= 18 || (userStature >= 75 && (oppClub.league === 'j1-league' || oppClub.league === 'j2-league'))
    );

    if (isExpectedWin) {
      rawBoardDelta = isOfficial ? (isFinal ? 10 : 1) : 0;
      rawFanDelta = isFinal ? 5 : winMargin >= 3 ? 2 : 1;
      reason = isFinal
        ? `【タイトル獲得】${oppClub.name}を下して決勝戦を制覇！理事会の信頼が大きく回復しました。`
        : `${oppClub.name}に順当な勝利。理事会の期待通りの結果。`;
    } else if (statureDiff <= -20) {
      rawBoardDelta = isOfficial ? (isFinal ? 10 : 3) : 2;
      rawFanDelta = isOfficial ? 5 : 3;
      reason = isFinal
        ? `【歴史的タイトル獲得】強豪${oppClub.name}を決勝で撃破！理事会・サポーターから絶賛の嵐。`
        : `強豪${oppClub.name}を見事撃破！戦術的勝利に理事会とサポーターから称賛の声。`;
    } else {
      let winBoost = isOfficial ? 2 : 1;
      if (isOfficial && (isOverachievingRank || (!isUserHome && winMargin >= 2))) {
        winBoost = 3;
      }
      if (isOfficial && isFinal) {
        winBoost = 10;
      }
      rawBoardDelta = isOfficial && isFinal ? 10 : Math.min(3, winBoost);

      rawFanDelta = isOfficial ? 2 : 1;
      if (userScore >= 3) rawFanDelta += 1;
      if (isCleanSheet) rawFanDelta += 1;
      if (isFinal) rawFanDelta += 2;
      rawFanDelta = Math.min(5, rawFanDelta);

      reason = isFinal
        ? `【タイトル獲得】${oppClub.name}との決勝戦に勝利し優勝！理事会信頼度が大きく上昇。`
        : `${oppClub.name}に勝利し勝ち点を積み上げる。`;
    }
  }

  // Top-3 recovery boost: when sitting in the top 3 with depressed trust (<65%), wins clearly restore confidence
  if (isOfficial && userScore > oppScore && isTopThree && (state.boardConfidence ?? 65) < 65 && !isFinal) {
    rawBoardDelta = Math.max(rawBoardDelta, 2);
    reason += `（上位${currentRank}位圏内での勝利により信頼回復）`;
  }

  // -------------------------------------------------------------
  // Target-rank gap linkage: board confidence reflects distance vs objective
  // after an early-season grace period (matchday 10-14+)
  // -------------------------------------------------------------
  const isTitleTargetDeepSlump =
    isOfficial &&
    userClub.target === 'リーグ優勝' &&
    currentRank !== null &&
    playedMatches >= 12 &&
    currentRank >= 5;

  if (isOfficial && isBelowTarget && !isFinal) {
    if (isTitleTargetDeepSlump) {
      const deepDrop =
        userScore < oppScore
          ? (currentRank! >= 8 ? -2 : -1)
          : userScore === oppScore
            ? -1
            : 1;
      rawBoardDelta = userScore > oppScore ? Math.max(1, Math.min(rawBoardDelta, 1)) : Math.min(rawBoardDelta, deepDrop);
      reason += `（優勝目標に対し現在${currentRank}位・理事会が挽回を期待）`;
    } else if (userScore > oppScore) {
      if (isSevereUnderperforming) {
        rawBoardDelta = Math.min(rawBoardDelta, 1);
        reason += `（目標${expectedRankMax}位以内に対し現在${currentRank}位のため控えめな評価）`;
      } else if (isUnderperformingRank) {
        rawBoardDelta = Math.min(rawBoardDelta, 1);
        reason += `（目標${expectedRankMax}位以内に対し現在${currentRank}位のため控えめな評価）`;
      }
    } else if (userScore === oppScore) {
      rawBoardDelta = Math.min(rawBoardDelta, isSevereUnderperforming ? -1 : 0);
      reason += `（目標圏外の現在${currentRank}位でのドローを理事会が注視）`;
    } else {
      rawBoardDelta = isSevereUnderperforming ? -2 : Math.min(rawBoardDelta, -1);
      reason += `（目標${expectedRankMax}位以内に対し現在${currentRank}位と低迷）`;
    }
  }

  // Consecutive Winless Nudge
  // -------------------------------------------------------------
  const isTopClub = userClub.tier === 'Elite' || userClub.reputation >= 80;
  if (isOfficial && userScore <= oppScore) {
    if (isTopClub && newConsecutiveWinless >= 5) {
      rawBoardDelta = Math.min(rawBoardDelta, -2);
      rawFanDelta = Math.min(rawFanDelta, -2);
      reason += `（未勝利継続により改善圧力が高まる）`;
    } else if (!isTopClub && newConsecutiveWinless >= 6) {
      rawBoardDelta = Math.min(rawBoardDelta, -2);
      rawFanDelta = Math.min(rawFanDelta, -2);
      reason += `（未勝利が続き理事会が危機感を強める）`;
    }
  }

  const isCupTrophyWin = isOfficial && isFinal && userScore > oppScore;
  const matchDate = fixture.date || state.currentDate;
  let newConfidence = Math.max(0, Math.min(100, Math.round(state.boardConfidence ?? 65)));
  let appliedDelta = 0;
  let updatedRollingLog = state.boardConfidenceRollingLog || [];

  if (isCupTrophyWin) {
    // Winning a cup final grants an immediate +10 trophy boost, bypassing normal +/-3 & monthly caps
    const prevConf = Math.max(0, Math.min(100, Math.round(state.boardConfidence ?? 65)));
    newConfidence = Math.max(0, Math.min(100, prevConf + 10));
    appliedDelta = newConfidence - prevConf;
    updatedRollingLog = (state.boardConfidenceRollingLog || []).slice(-60);
  } else {
    const diminishedCandidate = rawBoardDelta > 0
      ? applyDiminishingTrustDelta(state.boardConfidence, rawBoardDelta, 0, 100) - Math.round(state.boardConfidence ?? 65)
      : rawBoardDelta;

    const allowSteepDrop = isTitleTargetDeepSlump || isSevereUnderperforming;
    const monthlyCapVal = isEarlySeason && rawBoardDelta < 0 ? 5 : allowSteepDrop ? 7 : 6;
    const monthlyRoll = applyRollingMonthlyBoardDelta(
      state.boardConfidence,
      Math.max(isEarlySeason ? -1 : -2, Math.min(3, diminishedCandidate)),
      matchDate,
      state.boardConfidenceRollingLog || [],
      { singleStepMin: isEarlySeason ? -1 : -2, singleStepMax: 3, monthlyCap: monthlyCapVal }
    );
    newConfidence = monthlyRoll.newConfidence;
    appliedDelta = monthlyRoll.appliedDelta;
    updatedRollingLog = monthlyRoll.updatedRollingLog;
  }

  const newFanApproval = applyDiminishingTrustDelta(state.fanApproval ?? 65, Math.max(-4, Math.min(5, rawFanDelta)), 0, 100);
  const appliedFanDelta = newFanApproval - Math.round(state.fanApproval ?? 65);

  // -------------------------------------------------------------
  // Sacking Evaluation:
  // Warning MUST precede dismissal, and sacking ONLY occurs after prolonged low confidence
  // without recovery across subsequent matches.
  // -------------------------------------------------------------
  let warningIssued = Boolean(state.boardWarningIssued);
  let warningMatches = state.boardWarningMatchCount || 0;
  let sackTriggered = false;

  const crisisThreshold = 30;
  const warningThreshold = 40;
  const recoveryThreshold = 46;

  if (isOfficial) {
    if (isCupTrophyWin) {
      warningIssued = false;
      warningMatches = 0;
    } else {
      const inCrisisBand = newConfidence <= crisisThreshold;
      const inWarningBand =
        newConfidence <= warningThreshold ||
        (isTopClub && newConsecutiveWinless >= 6 && newConfidence <= 45);

      if (userScore > oppScore && newConfidence >= recoveryThreshold && newConsecutiveWinless === 0) {
        warningIssued = false;
        warningMatches = 0;
      } else if (inCrisisBand) {
        if (!warningIssued) {
          warningIssued = true;
          warningMatches = 1;
          specialNews = {
            id: `news_board_warning_${Date.now()}`,
            date: matchDate,
            headline: `【解任警告】${userClub.name}理事会、${state.manager.name}監督に最後通告・結果改善を強く要求`,
            body: `直近の成績不振により信頼度が${newConfidence}%（解任危険圏・30%以下）に低下。${userClub.name}取締役会は公式に「解任警告」を発出しました。`,
            category: 'board',
            relatedClubId: userClub.id,
            importance: 'high'
          };
        } else {
          warningMatches += 1;
          // Trigger dismissal ONLY after prolonged low confidence without recovery
          if (warningMatches >= 6 && newConfidence <= 25) {
            sackTriggered = true;
          } else if (warningMatches >= 8 && newConfidence <= crisisThreshold) {
            sackTriggered = true;
          }
        }
      } else if (inWarningBand && !warningIssued) {
        warningIssued = true;
        warningMatches = 1;
        specialNews = {
          id: `news_winless_warning_${Date.now()}`,
          date: matchDate,
          headline: `【解任警告】成績低迷続く${userClub.name}、理事会が${state.manager.name}監督へ早期挽回を通達`,
          body: `直近の勝ち点取りこぼしにより理事会信頼度が${newConfidence}%（警告ライン40%以下）へ低下。今後数試合での立て直しが求められます。`,
          category: 'board',
          relatedClubId: userClub.id,
          importance: 'high'
        };
      } else if (warningIssued && userScore <= oppScore) {
        warningMatches += 1;
      }
    }
  }

  if (sackTriggered) {
    specialNews = {
      id: `news_sacked_${Date.now()}`,
      date: matchDate,
      headline: `【電撃解任】${userClub.name}、長期の不振改善が見られず${state.manager.name}監督を解任`,
      body: `解任警告後も状況の好転が見られず（信頼度 ${newConfidence}%）、${userClub.name}取締役会は${state.manager.name}監督との契約解除を正式決定しました。`,
      category: 'board',
      relatedClubId: userClub.id,
      importance: 'high'
    };
  }

  const stage = getBoardConfidenceStage(newConfidence, sackTriggered);
  const auditEntry: BoardConfidenceAuditEntry = {
    date: matchDate,
    matchId: fixture.id,
    opponentName: oppClub.name,
    delta: appliedDelta,
    newConfidence,
    reason: `${reason} (信頼度: ${appliedDelta > 0 ? '+' : ''}${appliedDelta}% → ${newConfidence}%, 状態: ${stage})`,
    stage
  };

  return {
    delta: appliedDelta,
    newConfidence,
    newConsecutiveLosses,
    newConsecutiveWinless,
    fanApprovalDelta: appliedFanDelta,
    newFanApproval,
    sackTriggered,
    reason,
    stage,
    auditEntry,
    newsItem: specialNews,
    updatedRollingLog,
    newBoardWarningMatchCount: warningMatches,
    newBoardWarningIssued: warningIssued
  };
}

/**
 * Requirement 11: Evaluate season objective achievement for Elite / top clubs.
 * Sacking & steep confidence drops when failing objectives (e.g. Arsenal/Real Madrid finishing 8th-10th).
 */
export function evaluateSeasonObjectivesBoardConfidence(
  state: GameWorldState
): {
  updatedState: GameWorldState;
  isSacked: boolean;
  failedObjectives: boolean;
  confidenceDelta: number;
  reason: string;
} {
  if (!state.userClubId) {
    return { updatedState: state, isSacked: false, failedObjectives: false, confidenceDelta: 0, reason: '' };
  }

  const userClub = state.clubs[state.userClubId];
  if (!userClub) {
    return { updatedState: state, isSacked: false, failedObjectives: false, confidenceDelta: 0, reason: '' };
  }

  const rawStandings = state.standings[userClub.league] || [];
  const standings = [...rawStandings].sort(
    (a, b) => (b.points - a.points) || (b.goalDiff - a.goalDiff) || (b.goalsFor - a.goalsFor) || a.clubName.localeCompare(b.clubName)
  );
  const rankIdx = standings.findIndex(r => r.clubId === userClub.id);
  const finishRank = rankIdx !== -1 ? rankIdx + 1 : 10;

  let failedObjectives = false;
  let confidenceDelta = 0;
  let reason = '';

  // Elite clubs (Arsenal, Real Madrid, Barcelona, Bayern, Man City, PSG, Inter, etc.)
  const wonSeasonTrophy = Object.values(state.seasonSummaries?.[state.season]?.cupChampions || {}).some(
    c => c.championClubId === userClub.id
  );
  if (userClub.tier === 'Elite') {
    if (finishRank > 4) {
      failedObjectives = true;
      if (finishRank >= 8) {
        confidenceDelta = -8;
        reason = `【目標未達】名門${userClub.name}において今季リーグ${finishRank}位でフィニッシュ。CL出場権を逃し改善が求められます。`;
      } else {
        confidenceDelta = -5;
        reason = `【目標未達】${userClub.name}の目標であるチャンピオンズリーグ（トップ4）出場権を逃しリーグ${finishRank}位。`;
      }
    } else if (userClub.target === 'リーグ優勝' && finishRank >= 2 && !wonSeasonTrophy) {
      failedObjectives = true;
      const consec = (state.consecutiveFailedObjectiveYears || 0) + 1;
      confidenceDelta = finishRank >= 4 ? -6 : finishRank === 3 ? -5 : consec >= 2 ? -5 : -3;
      reason = `【優勝目標未達】「リーグ優勝」を掲げた${userClub.name}が無冠かつリーグ${finishRank}位に終わりました。`;
    }
  } else if (userClub.tier === 'Upper') {
    if (finishRank > 7) {
      failedObjectives = true;
      confidenceDelta = -5;
      reason = `【目標未達】欧州カップ戦出場権獲得ラインを下回り、リーグ${finishRank}位で終了。`;
    }
  }

  if (!failedObjectives) {
    return {
      updatedState: {
        ...state,
        consecutiveFailedObjectiveYears: 0
      },
      isSacked: false,
      failedObjectives: false,
      confidenceDelta: 0,
      reason: '目標達成'
    };
  }

  const consecutiveFailed = (state.consecutiveFailedObjectiveYears || 0) + 1;
  const roll = applyRollingMonthlyBoardDelta(
    state.boardConfidence,
    confidenceDelta,
    state.currentDate,
    state.boardConfidenceRollingLog || [],
    { singleStepMin: -8, singleStepMax: 3, monthlyCap: 10 }
  );
  const newConfidence = roll.newConfidence;
  const appliedSeasonDelta = roll.appliedDelta;

  let isSacked = false;
  let newsTitle = '';
  let newsBody = '';

  const alreadyWarned = Boolean(state.boardWarningIssued || state.objectiveWarningIssuedSeason);
  if ((consecutiveFailed >= 2 && newConfidence <= 25) || (alreadyWarned && newConfidence <= 20)) {
    isSacked = true;
    newsTitle = `【解任決定】${userClub.name}、複数年の目標未達と信任低下を受け${state.manager.name}監督を解任`;
    newsBody = `${userClub.name}取締役会は緊急会合を開き、継続的な目標未達（リーグ${finishRank}位）および理事会信頼度の長期低迷（${newConfidence}%）を重く受け止め、${state.manager.name}監督との契約解除を正式決定しました。`;
  } else {
    newsTitle = `【解任警告】${userClub.name}首脳陣、今季目標未達を受け${state.manager.name}監督へ厳重警告`;
    newsBody = `リーグ${finishRank}位という不本意な成績を受け、理事会信頼度は${appliedSeasonDelta}%調整され${newConfidence}%へ低下。取締役会は「来季の序盤戦で明確な挽回が示されない場合、進退判断を下す」とする公式警告を通達しました。`;
  }

  const newsItem: NewsItem = {
    id: `news_board_obj_${Date.now()}`,
    date: state.currentDate,
    headline: newsTitle,
    body: newsBody,
    category: 'board',
    relatedClubId: userClub.id,
    importance: 'high'
  };

  const newStage: BoardConfidenceStage = getBoardConfidenceStage(newConfidence, isSacked);

  const updatedState: GameWorldState = {
    ...state,
    boardConfidence: newConfidence,
    boardConfidenceRollingLog: roll.updatedRollingLog,
    boardWarningIssued: isSacked ? true : true,
    boardWarningMatchCount: isSacked ? (state.boardWarningMatchCount || 0) + 1 : Math.max(1, state.boardWarningMatchCount || 1),
    dismissedClubsBySeason: isSacked
      ? recordClubDismissalForSeason(state.dismissedClubsBySeason, state.season, userClub.id, state.currentDate)
      : state.dismissedClubsBySeason,
    isSacked: isSacked || state.isSacked,
    consecutiveFailedObjectiveYears: consecutiveFailed,
    objectiveWarningIssuedSeason: state.season,
    boardConfidenceStage: newStage,
    news: [newsItem, ...state.news]
  };

  return {
    updatedState,
    isSacked,
    failedObjectives: true,
    confidenceDelta: appliedSeasonDelta,
    reason
  };
}
