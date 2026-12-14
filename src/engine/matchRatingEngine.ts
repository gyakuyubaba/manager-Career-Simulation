import {
  Club,
  MatchAwardEntry,
  MatchAwardsSummary,
  MatchEvent,
  Player,
  PlayerMatchStatSummary,
  Position,
} from '../types/game';
import { getPositionGroup } from '../data/playerPositionsHelper';

export interface PlayerRatingInput {
  player: Player;
  position: Position;
  minutesPlayed: number;
  isStarter: boolean;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  passesCompleted: number;
  passAttempts: number;
  keyPasses: number;
  bigChancesCreated: number;
  dribblesCompleted: number;
  ballRecoveries: number;
  tackles: number;
  interceptions: number;
  clearances: number;
  saves: number;
  goalsConceded: number;
  errorsLeadingToGoal: number;
  yellowCards: number;
  redCards: number;
  cleanSheet: boolean;
  teamGoals: number;
  opponentGoals: number;
}

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

const round1 = (val: number) => Math.round(val * 10) / 10;

export function getRoleCategory(pos: Position): 'GK' | 'DF' | 'MF' | 'FW' {
  const grp = getPositionGroup(pos);
  if (grp === 'GK') return 'GK';
  if (grp === 'DF') return 'DF';
  if (grp === 'FW') return 'FW';
  return 'MF';
}

/**
 * Calibrated realistic rating formula (0.0-10.0, unused subs => null).
 * Applies diminishing curve above 8.5 so 9.0-9.9 is rare and 10.0 is ultra-rare.
 */
export function computePlayerMatchRating(input: PlayerRatingInput): number | null {
  if (!input.minutesPlayed || input.minutesPlayed <= 0) {
    return null;
  }

  const role = getRoleCategory(input.position);
  const passAccuracy =
    input.passAttempts > 0 ? clamp((input.passesCompleted / input.passAttempts) * 100, 35, 99) : 78;

  const won = input.teamGoals > input.opponentGoals;
  const drew = input.teamGoals === input.opponentGoals;
  const lost = input.teamGoals < input.opponentGoals;
  const goalDiff = input.teamGoals - input.opponentGoals;

  // Shorter cameo sub baseline slightly lower unless impactful
  const minuteScale = clamp(input.minutesPlayed / 75, 0.35, 1.0);
  let raw = input.minutesPlayed < 15 ? 6.05 : 6.22;

  if (role === 'FW') {
    // Attackers evaluated on goals, assists, shots accuracy, chances created, dribbles, involvement
    const goalBonus =
      input.goals <= 0
        ? 0
        : input.goals === 1
          ? 1.05
          : input.goals === 2
            ? 1.95
            : 2.75 + (input.goals - 3) * 0.45;
    raw += goalBonus;
    raw += input.assists * 0.62;
    raw += input.bigChancesCreated * 0.3;
    raw += Math.min(4, input.keyPasses) * 0.12;
    raw += Math.min(4, input.shotsOnTarget) * 0.11;
    raw += Math.min(5, input.dribblesCompleted) * 0.08;
    raw += Math.min(4, input.ballRecoveries) * 0.04;
    if (passAccuracy >= 84) raw += 0.16;
    else if (passAccuracy < 64 && input.minutesPlayed >= 45) raw -= 0.22;
    if (input.shots >= 4 && input.goals === 0 && input.assists === 0) raw -= 0.22;
  } else if (role === 'MF') {
    // Midfielders evaluated on passing control, key passes, creation, recoveries, tackles, goals/assists
    raw += Math.min(3, input.goals) * 0.92 + Math.max(0, input.goals - 3) * 0.4;
    raw += input.assists * 0.66;
    raw += input.bigChancesCreated * 0.32;
    raw += Math.min(5, input.keyPasses) * 0.2;
    if (passAccuracy >= 90) raw += 0.38;
    else if (passAccuracy >= 84) raw += 0.22;
    else if (passAccuracy < 68 && input.minutesPlayed >= 45) raw -= 0.34;
    raw += Math.min(5, input.dribblesCompleted) * 0.09;
    raw += Math.min(7, input.ballRecoveries) * 0.07;
    raw += Math.min(5, input.tackles) * 0.09;
    raw += Math.min(5, input.interceptions) * 0.09;
    if (input.cleanSheet && input.minutesPlayed >= 60) raw += 0.2;
  } else if (role === 'DF') {
    // Defenders evaluated on clean sheet, tackles, interceptions, clearances, recoveries, low errors
    if (input.cleanSheet && input.minutesPlayed >= 55) raw += 0.72;
    raw += Math.min(6, input.tackles) * 0.15;
    raw += Math.min(6, input.interceptions) * 0.15;
    raw += Math.min(7, input.clearances) * 0.08;
    raw += Math.min(6, input.ballRecoveries) * 0.08;
    if (passAccuracy >= 86) raw += 0.22;
    else if (passAccuracy < 66 && input.minutesPlayed >= 45) raw -= 0.28;
    raw += input.goals * 0.95;
    raw += input.assists * 0.56;
    raw += input.keyPasses * 0.12;
    // Conceded goals penalty scaled to minutes
    if (input.goalsConceded >= 2) {
      raw -= Math.min(1.25, (input.goalsConceded - 1) * 0.32 * minuteScale);
    } else if (input.goalsConceded === 1 && lost) {
      raw -= 0.12;
    }
  } else {
    // GK: saves, clean sheet, goals conceded, distribution
    if (input.cleanSheet && input.minutesPlayed >= 60) raw += 0.78;
    raw += Math.min(9, input.saves) * 0.24;
    if (passAccuracy >= 82) raw += 0.18;
    else if (passAccuracy < 58 && input.minutesPlayed >= 45) raw -= 0.22;
    if (input.goalsConceded >= 1) {
      raw -= Math.min(1.45, input.goalsConceded * 0.27);
    }
  }

  // Team result & margin impact
  if (won) raw += 0.22 + Math.min(0.22, Math.max(0, goalDiff - 1) * 0.07);
  else if (drew) raw += 0.04;
  else if (lost) raw -= 0.2 + Math.min(0.32, Math.max(0, -goalDiff - 1) * 0.08);

  // Disciplinary & errors
  raw -= input.errorsLeadingToGoal * (role === 'GK' ? 1.15 : role === 'DF' ? 0.92 : 0.75);
  raw -= input.yellowCards * 0.18;
  raw -= input.redCards * 1.45;

  // Apply realistic non-linear compression at the upper tail so 9.0+ is genuinely rare & 10.0 is ultra-rare
  let calibrated = raw;
  if (calibrated > 8.2) {
    calibrated = 8.2 + (calibrated - 8.2) * 0.62;
  }
  if (calibrated > 9.3) {
    calibrated = 9.3 + (calibrated - 9.3) * 0.42;
  }

  // Only allow true 10.0 on extraordinary match-defining performances
  const qualifiesForTen =
    (input.goals >= 3 && input.assists >= 1 && won && input.redCards === 0 && input.errorsLeadingToGoal === 0) ||
    (role === 'GK' && input.cleanSheet && input.saves >= 8 && won && input.errorsLeadingToGoal === 0) ||
    (input.goals >= 2 && input.assists >= 2 && input.keyPasses >= 4 && won && input.redCards === 0);

  const ceiling = qualifiesForTen ? 10.0 : 9.8;
  return round1(clamp(calibrated, 2.5, ceiling));
}

export function buildMatchRatingReason(
  player: Player,
  summary: PlayerMatchStatSummary,
  teamGoals: number,
  opponentGoals: number,
): string {
  const rating = summary.rating;
  if (rating === null || summary.minutesPlayed <= 0) {
    return '出場なし（ベンチ待機）';
  }
  const role = getRoleCategory(summary.playedPosition || player.position);
  const won = teamGoals > opponentGoals;
  const drew = teamGoals === opponentGoals;

  if (summary.redCards > 0) {
    return `${rating.toFixed(1)}：退場処分が響き、チームに厳しい時間帯を与えた。`;
  }
  if ((summary.errorsLeadingToGoal || 0) > 0 && rating < 6.2) {
    return `${rating.toFixed(1)}：失点に直結するミスがあり、集中を欠く場面が目立った。`;
  }

  if (summary.goals >= 2 && summary.assists >= 1) {
    return `${rating.toFixed(1)}：${summary.goals}ゴール${summary.assists}アシストの圧巻の活躍。決定的な仕事で試合を支配した。`;
  }
  if (summary.goals >= 2) {
    return `${rating.toFixed(1)}：${summary.goals}ゴールの活躍で攻撃を牽引。高い決定力を見せた。`;
  }
  if (summary.goals === 1 && summary.assists >= 1) {
    return `${rating.toFixed(1)}：1ゴール${summary.assists}アシスト。攻撃の中心としてチームを${won ? '勝利へ導いた' : '支えた'}。`;
  }

  if (role === 'GK') {
    if (summary.cleanSheet && summary.saves >= 4) {
      return `${rating.toFixed(1)}：${summary.saves}セーブでクリーンシートを達成。守護神としてゴールに鍵をかけた。`;
    }
    if (summary.cleanSheet) {
      return `${rating.toFixed(1)}：安定した判断とポジショニングで無失点に貢献した。`;
    }
    if (summary.saves >= 5) {
      return `${rating.toFixed(1)}：${summary.saves}本の好セーブで大量失点を防ぐ奮闘を見せた。`;
    }
    if (rating < 5.9) {
      return `${rating.toFixed(1)}：複数失点を許し、セーブとビルドアップで安定感を欠いた。`;
    }
  }

  if (role === 'DF') {
    const defActions = (summary.tackles || 0) + (summary.interceptions || 0);
    if (summary.cleanSheet && defActions >= 4) {
      return `${rating.toFixed(1)}：クリーンシート達成。${defActions}回の奪取・カットで最終ラインを統率した。`;
    }
    if (summary.goals > 0 && summary.cleanSheet) {
      return `${rating.toFixed(1)}：値千金の得点に加え無失点守備。攻守両面で存在感を示した。`;
    }
    if (defActions >= 5) {
      return `${rating.toFixed(1)}：対人守備とインターセプトで相手の攻撃を繰り返し遮断した。`;
    }
    if (rating < 5.9) {
      return `${rating.toFixed(1)}：背後やスペースを突かれ、対人対応で後手に回った。`;
    }
  }

  if (summary.assists >= 2) {
    return `${rating.toFixed(1)}：${summary.assists}アシストを記録。高精度のラストパスで好機を演出し続けた。`;
  }
  if (summary.goals === 1) {
    return `${rating.toFixed(1)}：価値ある1ゴールをマーク。${won ? '勝利を引き寄せる一撃を決めた。' : drew ? '引き分けに持ち込む働きを見せた。' : '一矢報いる得点を記録した。'}`;
  }
  if (summary.assists === 1 || (summary.keyPasses || 0) >= 3) {
    return `${rating.toFixed(1)}：チャンスクリエイト${summary.keyPasses || 2}回。攻撃のリズムを生み出した。`;
  }

  if (role === 'MF') {
    const passAcc = summary.passAccuracy ?? 80;
    if (passAcc >= 88 && (summary.ballRecoveries || 0) >= 4) {
      return `${rating.toFixed(1)}：パス成功率${passAcc}%と高い回収力で中盤の主導権を握った。`;
    }
  }

  if (rating >= 7.2) {
    return `${rating.toFixed(1)}：攻守に安定したパフォーマンスを発揮し、チームの完成度を高めた。`;
  }
  if (rating < 5.9) {
    return `${rating.toFixed(1)}：試合の流れに乗り切れず、持ち味を発揮する機会が限られた。`;
  }
  if (summary.minutesPlayed < 20) {
    return `${rating.toFixed(1)}：終盤からの途中出場で規律あるプレーを見せた。`;
  }
  return `${rating.toFixed(1)}：求められるタスクを堅実にこなし、チーム戦術の中で役割を果たした。`;
}

function hashStringToUnit(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export function computeLiveMatchRatings(params: {
  minute: number;
  homeClubId: string;
  awayClubId: string;
  homeScore: number;
  awayScore: number;
  events: MatchEvent[];
  activePlayerIds: Set<string>;
  playedMinutesMap: Record<string, number>;
  playedPositionMap: Record<string, Position>;
  starterIds: Set<string>;
  players: Record<string, Player>;
}): Record<string, number> {
  const {
    minute,
    homeClubId,
    awayClubId,
    homeScore,
    awayScore,
    events,
    activePlayerIds,
    playedMinutesMap,
    playedPositionMap,
    starterIds,
    players,
  } = params;

  const liveRatings: Record<string, number> = {};
  const participantIds = new Set<string>([...starterIds, ...Object.keys(playedMinutesMap), ...activePlayerIds]);
  const phaseBucket = Math.floor(Math.max(0, minute) / 5);

  for (const pid of participantIds) {
    const p = players[pid];
    if (!p) continue;
    const mins = playedMinutesMap[pid] ?? (starterIds.has(pid) ? Math.max(1, minute) : 0);
    if (mins <= 0) continue;

    const isHome = p.clubId === homeClubId || (p.clubId !== awayClubId && homeClubId === p.clubId);
    const teamGoals = isHome ? homeScore : awayScore;
    const oppGoals = isHome ? awayScore : homeScore;

    let goals = 0;
    let assists = 0;
    let saves = 0;
    let yellows = 0;
    let reds = 0;
    let bigChances = 0;

    for (const ev of events) {
      if (ev.minute > minute) continue;
      if (ev.type === 'goal' || ev.type === 'penalty') {
        if (ev.playerId === pid) goals++;
        if (ev.assistPlayerId === pid) assists++;
      } else if (ev.type === 'save' && ev.playerId === pid) {
        saves++;
      } else if (ev.type === 'big_chance' && ev.playerId === pid) {
        bigChances++;
      } else if (ev.type === 'yellow_card' && ev.playerId === pid) {
        yellows++;
      } else if ((ev.type === 'red_card' || ev.type === 'second_yellow') && ev.playerId === pid) {
        reds++;
      }
    }

    const pos = playedPositionMap[pid] || p.position;
    const role = getRoleCategory(pos);
    const phaseUnit = hashStringToUnit(`${pid}_${phaseBucket}`);
    const playerBaseUnit = hashStringToUnit(`${pid}_base`);
    const estPassAcc = clamp(69 + (p.passing - 62) * 0.45 + (phaseUnit - 0.5) * 6, 56, 96);
    const estPassAttempts = Math.max(3, Math.round(mins * (role === 'MF' ? 0.72 : role === 'DF' ? 0.58 : role === 'GK' ? 0.30 : 0.38)));
    const estPassesCompleted = Math.round(estPassAttempts * (estPassAcc / 100));

    const minFraction = mins / 90;
    const estShots = goals + bigChances + (role === 'FW' ? Math.round(minFraction * (1.2 + (p.shooting - 65) * 0.04 + phaseUnit * 1.1)) : 0);
    const estDribbles = (role === 'FW' || role === 'MF')
      ? Math.round(minFraction * (1.4 + (p.dribbling - 68) * 0.05 + phaseUnit * 1.3))
      : 0;
    const estRecoveries = (role === 'MF' || role === 'DF')
      ? Math.round(minFraction * (2.6 + (p.defending - 66) * 0.06 + phaseUnit * 1.8))
      : Math.round(minFraction * 0.8);
    const estTackles = (role === 'DF' || role === 'MF')
      ? Math.round(minFraction * (2.0 + (p.defending - 66) * 0.05 + phaseUnit * 1.4))
      : 0;
    const estInterceptions = (role === 'DF' || role === 'MF')
      ? Math.round(minFraction * (1.7 + (p.defending - 66) * 0.045 + phaseUnit * 1.2))
      : 0;
    const estClearances = role === 'DF'
      ? Math.round(minFraction * (2.4 + (p.physical - 66) * 0.05 + phaseUnit * 1.5))
      : 0;
    const estKeyPasses = assists + bigChances + (role === 'MF' || role === 'FW'
      ? Math.round(minFraction * ((p.passing - 68) * 0.055 + phaseUnit * 1.2))
      : 0);

    const baseRating = computePlayerMatchRating({
      player: p,
      position: pos,
      minutesPlayed: mins,
      isStarter: starterIds.has(pid),
      goals,
      assists,
      shots: estShots,
      shotsOnTarget: goals + Math.min(2, bigChances),
      passesCompleted: estPassesCompleted,
      passAttempts: estPassAttempts,
      keyPasses: Math.max(0, estKeyPasses),
      bigChancesCreated: assists + (bigChances > 0 && role === 'MF' ? 1 : 0),
      dribblesCompleted: Math.max(0, estDribbles),
      ballRecoveries: Math.max(0, estRecoveries),
      tackles: Math.max(0, estTackles),
      interceptions: Math.max(0, estInterceptions),
      clearances: Math.max(0, estClearances),
      saves,
      goalsConceded: role === 'GK' || role === 'DF' ? oppGoals : 0,
      errorsLeadingToGoal: 0,
      yellowCards: yellows,
      redCards: reds,
      cleanSheet: oppGoals === 0 && mins >= 55,
      teamGoals,
      opponentGoals: oppGoals,
    });

    if (baseRating !== null) {
      // Smooth gradual clean-sheet progression (15-55 mins) + subtle attribute/momentum oscillation
      const partialCleanSheetAdj =
        oppGoals === 0 && mins >= 12 && mins < 55 && (role === 'GK' || role === 'DF' || role === 'MF')
          ? ((mins - 12) / 43) * (role === 'MF' ? 0.14 : 0.34)
          : 0;
      const ovrFormDelta = ((p.ovr - 72) * 0.012) + ((playerBaseUnit - 0.5) * 0.24) + ((phaseUnit - 0.5) * 0.32);
      const timeProgression = mins < 10 ? 0 : Math.min(0.18, (mins / 90) * 0.18) * (teamGoals >= oppGoals ? 1 : -0.4);
      const adjusted = round1(clamp(baseRating + partialCleanSheetAdj + ovrFormDelta + timeProgression, 3.0, 10.0));
      liveRatings[pid] = adjusted;
    }
  }

  return liveRatings;
}

export function computeMatchStandouts(params: {
  playerMatchStats: Record<string, PlayerMatchStatSummary>;
  players: Record<string, Player>;
  clubs: Record<string, Club>;
  homeClubId: string;
  awayClubId: string;
  homeScore: number;
  awayScore: number;
  teamLabels?: Record<string, string>;
}): MatchAwardsSummary {
  const { playerMatchStats, players, clubs, homeClubId, awayClubId, homeScore, awayScore, teamLabels } = params;

  const entries: Array<{
    playerId: string;
    player: Player;
    stat: PlayerMatchStatSummary;
    rating: number;
    role: 'GK' | 'DF' | 'MF' | 'FW';
    isWinnerTeam: boolean;
  }> = [];

  for (const [playerId, stat] of Object.entries(playerMatchStats)) {
    if (stat.rating === null || stat.rating === undefined || stat.minutesPlayed <= 0) continue;
    const player = players[playerId];
    if (!player) continue;
    const isHome = stat.clubId === homeClubId;
    const isWinnerTeam =
      (isHome && homeScore > awayScore) || (!isHome && awayScore > homeScore);
    entries.push({
      playerId,
      player,
      stat,
      rating: stat.rating,
      role: getRoleCategory(stat.playedPosition || player.position),
      isWinnerTeam,
    });
  }

  if (entries.length === 0) return {};

  const toAward = (item: (typeof entries)[number], customReason?: string): MatchAwardEntry => {
    const teamGoals = item.stat.clubId === homeClubId ? homeScore : awayScore;
    const oppGoals = item.stat.clubId === homeClubId ? awayScore : homeScore;
    const clubName = teamLabels?.[item.stat.clubId] || clubs[item.stat.clubId]?.shortName || clubs[item.stat.clubId]?.name || '';
    return {
      playerId: item.playerId,
      playerName: item.player.name,
      clubId: item.stat.clubId,
      clubName,
      position: item.stat.playedPosition || item.player.position,
      rating: item.rating,
      reason: customReason || item.stat.ratingReason || buildMatchRatingReason(item.player, item.stat, teamGoals, oppGoals),
    };
  };

  // MOTM: highest weighted match impact (winning side gets slight tiebreaker)
  const motmSorted = [...entries].sort((a, b) => {
    const scoreA = a.rating + (a.isWinnerTeam ? 0.15 : 0) + a.stat.goals * 0.08 + a.stat.assists * 0.05;
    const scoreB = b.rating + (b.isWinnerTeam ? 0.15 : 0) + b.stat.goals * 0.08 + b.stat.assists * 0.05;
    return scoreB - scoreA;
  });
  const motm = motmSorted[0];

  // 最高評価選手: pure highest rating
  const topRatedSorted = [...entries].sort((a, b) => b.rating - a.rating || b.stat.goals - a.stat.goals);
  const topRated = topRatedSorted[0];

  // 攻撃のMVP: qualifying attacking performer (>= 7.0 and positive attacking output)
  const attackCandidates = entries
    .filter((e) => {
      const impact = e.stat.goals * 2 + e.stat.assists + (e.stat.bigChancesCreated || 0) * 0.5 + (e.stat.keyPasses || 0) * 0.35;
      return e.rating >= 7.0 && (e.role === 'FW' || e.role === 'MF') && impact >= 1.0;
    })
    .sort((a, b) => {
      const attA = a.rating + a.stat.goals * 0.35 + a.stat.assists * 0.25 + (a.stat.keyPasses || 0) * 0.06;
      const attB = b.rating + b.stat.goals * 0.35 + b.stat.assists * 0.25 + (b.stat.keyPasses || 0) * 0.06;
      return attB - attA;
    });
  const attackStandout = attackCandidates[0];

  // 守備のMVP: qualifying defensive performer (GK/DF/CDM, rating >= 6.9, saves/tackles/CS)
  const defenseCandidates = entries
    .filter((e) => {
      const isDefRole = e.role === 'GK' || e.role === 'DF' || (e.stat.playedPosition || e.player.position) === 'CDM';
      const defWork = (e.stat.tackles || 0) + (e.stat.interceptions || 0) + (e.stat.saves || 0) + (e.stat.cleanSheet ? 3 : 0);
      return isDefRole && e.rating >= 6.9 && defWork >= 3;
    })
    .sort((a, b) => {
      const defA = a.rating + (a.stat.cleanSheet ? 0.25 : 0) + ((a.stat.tackles || 0) + (a.stat.interceptions || 0) + (a.stat.saves || 0)) * 0.04;
      const defB = b.rating + (b.stat.cleanSheet ? 0.25 : 0) + ((b.stat.tackles || 0) + (b.stat.interceptions || 0) + (b.stat.saves || 0)) * 0.04;
      return defB - defA;
    });
  const defenseStandout = defenseCandidates[0];

  // 期待以上の活躍: rating exceeds OVR-derived baseline by >= 0.9 & >= 7.3
  const overCandidates = entries
    .filter((e) => {
      const baseline = 6.2 + clamp((e.player.ovr - 70) * 0.025, -0.2, 0.55);
      return e.rating >= 7.3 && e.rating - baseline >= 0.9 && e.stat.minutesPlayed >= 20;
    })
    .sort((a, b) => {
      const diffA = a.rating - (6.2 + clamp((a.player.ovr - 70) * 0.025, -0.2, 0.55));
      const diffB = b.rating - (6.2 + clamp((b.player.ovr - 70) * 0.025, -0.2, 0.55));
      return diffB - diffA;
    });
  const overperformed = overCandidates[0];

  // 不発だった選手: played >= 45 min with rating <= 5.9 (or high-OVR starter <= 6.0) — omit if none qualifies!
  const underCandidates = entries
    .filter(
      (e) =>
        e.stat.minutesPlayed >= 45 &&
        (e.rating <= 5.8 || (e.player.ovr >= 78 && e.rating <= 5.95)),
    )
    .sort((a, b) => a.rating - b.rating);
  const underperformed = underCandidates[0];

  const awards: MatchAwardsSummary = {};
  if (motm) awards.motm = toAward(motm);
  if (topRated) awards.topRated = toAward(topRated);
  if (attackStandout) awards.attackStandout = toAward(attackStandout);
  if (defenseStandout) awards.defenseStandout = toAward(defenseStandout);
  if (overperformed) {
    awards.overperformed = toAward(
      overperformed,
      `${overperformed.rating.toFixed(1)}：事前評価(OVR${overperformed.player.ovr})を大きく上回るパフォーマンスを披露した。`,
    );
  }
  if (underperformed) {
    awards.underperformed = toAward(underperformed);
  }
  return awards;
}
