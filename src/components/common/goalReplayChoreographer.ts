import { MatchEvent } from '../../types/game';

export const PITCH_W = 100;
export const PITCH_H = 62;

export interface Vec2 {
  x: number;
  y: number;
}

export interface BallKeyframe {
  /** Normalized replay progress 0..1 */
  t: number;
  x: number;
  y: number;
  /** Visual height 0 (turf) .. 1 (high cross / chip / header arc) */
  z?: number;
}

export interface ActorKeyframe {
  t: number;
  x: number;
  y: number;
  /** Visual emphasis/jump scale (e.g. header leap or diving GK) */
  scale?: number;
}

export interface TrailSegment {
  /** Keyframe range where this trail becomes visible */
  tStart: number;
  tEnd: number;
  kind: 'pass' | 'dribble' | 'shot' | 'cross' | 'save' | 'post';
  points: Vec2[];
  /** Quadratic curve control point for curled shots/crosses/chips */
  curve?: Vec2;
}

export type ReplayOutcome = 'goal' | 'penalty' | 'own_goal' | 'save' | 'woodwork' | 'big_chance';

export interface ReplaySequence {
  id: string;
  event: MatchEvent;
  outcome: ReplayOutcome;
  attackingIsHome: boolean;
  labelJa: string;
  labelEn: string;
  labelEs: string;
  /** 0..1 moment when the ball crosses the line / hits GK / hits post */
  impactT: number;
  /** Exact coordinate of the shot impact (goal mouth / post / GK gloves) */
  impactPos: Vec2;
  /** Which goal side (true = right goal at x=97, false = left goal at x=3) */
  targetRightGoal: boolean;
  /** Duration in ms at 1x speed */
  baseDurationMs: number;
  /** Ordered ball keyframes */
  ballPath: BallKeyframe[];
  /** Optional quadratic bend per segment index (len = ballPath.length - 1) */
  ballCurves: Array<Vec2 | undefined>;
  /** Scorer/shooter movement path */
  scorerPath: ActorKeyframe[];
  /** Assister/passer movement path (when applicable) */
  assisterPath?: ActorKeyframe[];
  /** Defending goalkeeper movement/dive path */
  gkPath: ActorKeyframe[];
  /** Optional nearest defender movement path (e.g., beaten CB, OG deflector) */
  defenderPath?: ActorKeyframe[];
  /** Visual broadcast trails drawn on the SVG overlay */
  trails: TrailSegment[];
  /** Scorer ID / name fallback */
  scorerId?: string;
  assisterId?: string;
  scorerName: string;
  assisterName?: string;
}

/**
 * Maps attacking-team relative coordinates to horizontal broadcast pitch space.
 * - `distFromGoal`: 0 = goal line, negative = inside net, 10 = penalty spot, 47 = halfway line
 * - `lateral`: 0 = center, positive = attacking team's RIGHT flank (右サイド), negative = LEFT flank (左サイド)
 */
function attackPos(isHome: boolean, distFromGoal: number, lateral: number): Vec2 {
  const x = isHome ? 97 - distFromGoal : 3 + distFromGoal;
  const y = isHome ? 31 + lateral : 31 - lateral;
  return {
    x: Math.max(0.8, Math.min(99.2, x)),
    y: Math.max(3.5, Math.min(PITCH_H - 3.5, y))
  };
}

/** Smoothly samples a polyline with optional quadratic curve bend */
export function sampleBallPath(seq: ReplaySequence, progress: number): { x: number; y: number; z: number } {
  const t = Math.max(0, Math.min(1, progress));
  const kf = seq.ballPath;
  if (kf.length === 0) return { x: 50, y: 31, z: 0 };
  if (t <= kf[0].t) return { x: kf[0].x, y: kf[0].y, z: kf[0].z || 0 };
  const last = kf[kf.length - 1];
  if (t >= last.t) return { x: last.x, y: last.y, z: last.z || 0 };

  for (let i = 0; i < kf.length - 1; i++) {
    const a = kf[i];
    const b = kf[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = Math.max(0.0001, b.t - a.t);
      const u = (t - a.t) / span;
      const ctrl = seq.ballCurves[i];
      const z = (a.z || 0) + ((b.z || 0) - (a.z || 0)) * u;
      if (ctrl) {
        const inv = 1 - u;
        return {
          x: inv * inv * a.x + 2 * inv * u * ctrl.x + u * u * b.x,
          y: inv * inv * a.y + 2 * inv * u * ctrl.y + u * u * b.y,
          z
        };
      }
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        z
      };
    }
  }
  return { x: last.x, y: last.y, z: last.z || 0 };
}

export function sampleActorPath(path: ActorKeyframe[] | undefined, progress: number): { x: number; y: number; scale: number } | null {
  if (!path || path.length === 0) return null;
  const t = Math.max(0, Math.min(1, progress));
  if (t <= path[0].t) return { x: path[0].x, y: path[0].y, scale: path[0].scale ?? 1 };
  const last = path[path.length - 1];
  if (t >= last.t) return { x: last.x, y: last.y, scale: last.scale ?? 1 };

  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = Math.max(0.0001, b.t - a.t);
      const rawU = (t - a.t) / span;
      // Smoothstep easing for natural acceleration/deceleration
      const u = rawU * rawU * (3 - 2 * rawU);
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        scale: (a.scale ?? 1) + ((b.scale ?? 1) - (a.scale ?? 1)) * u
      };
    }
  }
  return { x: last.x, y: last.y, scale: last.scale ?? 1 };
}

function parseGoalCornerLateral(text: string, fallbackSign: number): { lateral: number; high: boolean } {
  if (text.includes('中央')) return { lateral: 0.4 * fallbackSign, high: false };
  if (text.includes('右上')) return { lateral: 3.1, high: true };
  if (text.includes('左上')) return { lateral: -3.1, high: true };
  if (text.includes('右隅')) return { lateral: 3.2, high: false };
  if (text.includes('左隅')) return { lateral: -3.2, high: false };
  if (text.includes('ニア')) return { lateral: 2.3 * fallbackSign, high: false };
  if (text.includes('ファー')) return { lateral: -2.6 * fallbackSign, high: false };
  return { lateral: 2.8 * fallbackSign, high: text.includes('ボレー') || text.includes('カーブ') || text.includes('ミドル') };
}

function parseFlankSign(text: string, seed: number): number {
  if (text.includes('左サイド')) return -1;
  if (text.includes('右サイド')) return 1;
  return seed % 2 === 0 ? 1 : -1;
}

/**
 * Builds a deterministic, broadcast-style multi-beat replay sequence
 * directly matching `event.goalDetail` and `event.description` (試合速報).
 */
export function buildReplaySequence(event: MatchEvent, homeClubId: string | undefined): ReplaySequence | null {
  const type = event.type;
  if (!['goal', 'penalty', 'save', 'woodwork', 'big_chance'].includes(type)) return null;

  const attackingIsHome = event.clubId === homeClubId;
  const targetRightGoal = attackingIsHome;
  const desc = event.description || '';
  const detail = event.goalDetail;
  const seed = (event.minute || 1) * 31 + (event.playerName?.length || 5) * 17;
  const fallbackSign = seed % 2 === 0 ? 1 : -1;
  const flankSign = parseFlankSign(desc, seed);
  const corner = parseGoalCornerLateral(desc, fallbackSign);
  const id = `${event.minute}_${type}_${event.playerId || event.playerName || 'ev'}_${event.clubId}`;
  const scorerName = detail?.scorerName || event.playerName || '';
  const assisterName = detail?.assistName || event.assistPlayerName;
  const scorerId = detail?.scorerId || event.playerId;
  const assisterId = detail?.assistId || event.assistPlayerId;

  // --- 1. PENALTY KICK (PK成功) ---
  if (type === 'penalty' || detail?.attackOrigin === 'penalty' || detail?.shotType === 'penalty_kick') {
    // Only animate PK shootout winning label differently if it's a shootout summary
    if (desc.includes('PK戦決着')) {
      return null;
    }
    const spot = attackPos(attackingIsHome, 10, 0);
    const runStart = attackPos(attackingIsHome, 15.5, -1.6 * fallbackSign);
    const netTarget = attackPos(attackingIsHome, -1.6, corner.lateral);
    const gkStart = attackPos(attackingIsHome, 0.9, 0);
    // "GKの逆を突いて" → GK dives opposite to ball corner!
    const gkDiveLat = Math.abs(corner.lateral) < 1 ? 2.6 * fallbackSign : -Math.sign(corner.lateral) * 3.1;
    const gkDive = attackPos(attackingIsHome, 1.3, gkDiveLat);
    const shotCtrl = attackPos(attackingIsHome, 4.5, corner.lateral * (corner.high ? 0.4 : 0.65));

    return {
      id,
      event,
      outcome: 'penalty',
      attackingIsHome,
      labelJa: 'PK成功',
      labelEn: 'PENALTY GOAL',
      labelEs: 'GOL DE PENALTI',
      impactT: 0.78,
      impactPos: attackPos(attackingIsHome, 0, corner.lateral),
      targetRightGoal,
      baseDurationMs: 3400,
      ballPath: [
        { t: 0, x: spot.x, y: spot.y, z: 0 },
        { t: 0.46, x: spot.x, y: spot.y, z: 0 },
        { t: 0.78, x: netTarget.x, y: netTarget.y, z: corner.high ? 0.5 : 0.15 },
        { t: 1, x: netTarget.x, y: netTarget.y, z: 0 }
      ],
      ballCurves: [undefined, shotCtrl, undefined],
      scorerPath: [
        { t: 0, x: runStart.x, y: runStart.y, scale: 1.05 },
        { t: 0.44, x: spot.x + (attackingIsHome ? -0.9 : 0.9), y: spot.y, scale: 1.15 },
        { t: 0.58, x: spot.x + (attackingIsHome ? 1.2 : -1.2), y: spot.y + 0.8 * fallbackSign, scale: 1.08 },
        { t: 1, x: attackPos(attackingIsHome, 5.5, 4 * fallbackSign).x, y: attackPos(attackingIsHome, 5.5, 4 * fallbackSign).y, scale: 1.12 }
      ],
      gkPath: [
        { t: 0, x: gkStart.x, y: gkStart.y, scale: 1 },
        { t: 0.46, x: gkStart.x, y: gkStart.y + 0.4, scale: 1 },
        { t: 0.72, x: gkDive.x, y: gkDive.y, scale: 1.08 },
        { t: 1, x: gkDive.x, y: gkDive.y, scale: 0.98 }
      ],
      trails: [
        { tStart: 0.46, tEnd: 0.82, kind: 'shot', points: [spot, netTarget], curve: shotCtrl }
      ],
      scorerId,
      scorerName
    };
  }

  // --- 2. OWN GOAL ---
  if (detail?.attackOrigin === 'own_goal' || desc.includes('オウンゴール')) {
    const crossStart = attackPos(attackingIsHome, 6, 22 * flankSign);
    const deflectPos = attackPos(attackingIsHome, 5.5, 1.8 * flankSign);
    const netTarget = attackPos(attackingIsHome, -1.6, -1.9 * flankSign);
    const gkStart = attackPos(attackingIsHome, 1.1, 1.5 * flankSign);
    const gkWrong = attackPos(attackingIsHome, 1.3, 3.3 * flankSign);
    return {
      id,
      event,
      outcome: 'own_goal',
      attackingIsHome,
      labelJa: 'オウンゴール',
      labelEn: 'OWN GOAL',
      labelEs: 'AUTOGOL',
      impactT: 0.80,
      impactPos: attackPos(attackingIsHome, 0, -1.9 * flankSign),
      targetRightGoal,
      baseDurationMs: 3200,
      ballPath: [
        { t: 0, x: attackPos(attackingIsHome, 18, 20 * flankSign).x, y: attackPos(attackingIsHome, 18, 20 * flankSign).y, z: 0 },
        { t: 0.30, x: crossStart.x, y: crossStart.y, z: 0 },
        { t: 0.56, x: deflectPos.x, y: deflectPos.y, z: 0.35 },
        { t: 0.80, x: netTarget.x, y: netTarget.y, z: 0.1 },
        { t: 1, x: netTarget.x, y: netTarget.y, z: 0 }
      ],
      ballCurves: [undefined, attackPos(attackingIsHome, 2, 12 * flankSign), undefined, undefined],
      scorerPath: [
        { t: 0, x: attackPos(attackingIsHome, 12, -3 * flankSign).x, y: attackPos(attackingIsHome, 12, -3 * flankSign).y },
        { t: 0.58, x: deflectPos.x + (attackingIsHome ? 1.2 : -1.2), y: deflectPos.y + 1.2 * flankSign },
        { t: 1, x: deflectPos.x + (attackingIsHome ? 2 : -2), y: deflectPos.y + 1.5 * flankSign }
      ],
      defenderPath: [
        { t: 0, x: attackPos(attackingIsHome, 8, -2 * flankSign).x, y: attackPos(attackingIsHome, 8, -2 * flankSign).y },
        { t: 0.56, x: deflectPos.x, y: deflectPos.y, scale: 1.15 },
        { t: 1, x: attackPos(attackingIsHome, 4, 2 * flankSign).x, y: attackPos(attackingIsHome, 4, 2 * flankSign).y }
      ],
      gkPath: [
        { t: 0, x: gkStart.x, y: gkStart.y },
        { t: 0.52, x: gkStart.x, y: gkStart.y + 0.5 * flankSign },
        { t: 0.82, x: gkWrong.x, y: gkWrong.y, scale: 1.05 },
        { t: 1, x: gkWrong.x, y: gkWrong.y }
      ],
      trails: [
        { tStart: 0.30, tEnd: 0.58, kind: 'cross', points: [crossStart, deflectPos], curve: attackPos(attackingIsHome, 2, 12 * flankSign) },
        { tStart: 0.56, tEnd: 0.84, kind: 'shot', points: [deflectPos, netTarget] }
      ],
      scorerId,
      scorerName
    };
  }

  // --- 3. GOAL REPLAYS MATCHING `goalDetail` ---
  if (type === 'goal') {
    const origin = detail?.attackOrigin || 'possession';
    const isHeader = detail?.shotType === 'header' || desc.includes('ヘディング') || desc.includes('頭で');
    const isChip = detail?.shotType === 'chip' || desc.includes('ループ');
    const isCurler = detail?.shotType === 'curler' || desc.includes('カーブ');
    const isPower = detail?.shotType === 'power_drive' || desc.includes('ミドル');
    const isCutback = detail?.passType === 'cutback' || desc.includes('折り返し');
    const isCorner = origin === 'set_piece' || desc.includes('CK') || desc.includes('コーナー');

    // 3A. Corner kick / Set piece header
    if (isCorner) {
      const ckFlag = attackPos(attackingIsHome, 0.8, 26.8 * flankSign);
      const headerSpot = desc.includes('ニア')
        ? attackPos(attackingIsHome, 6.2, 3.2 * flankSign)
        : attackPos(attackingIsHome, 6.5, -2.5 * flankSign);
      const netTarget = attackPos(attackingIsHome, -1.6, corner.lateral);
      const curveCtrl = attackPos(attackingIsHome, 11.5, 16 * flankSign);
      const runStart = attackPos(attackingIsHome, 14.5, -5 * flankSign);
      const gkStart = attackPos(attackingIsHome, 1.5, 0.8 * flankSign);
      const gkDive = attackPos(attackingIsHome, 1.2, corner.lateral * 0.55);
      return {
        id,
        event,
        outcome: 'goal',
        attackingIsHome,
        labelJa: 'CK → ヘディング弾',
        labelEn: 'CORNER HEADER',
        labelEs: 'CABEZAZO DE CÓRNER',
        impactT: 0.82,
        impactPos: attackPos(attackingIsHome, 0, corner.lateral),
        targetRightGoal,
        baseDurationMs: 3600,
        ballPath: [
          { t: 0, x: ckFlag.x, y: ckFlag.y, z: 0 },
          { t: 0.22, x: ckFlag.x, y: ckFlag.y, z: 0 },
          { t: 0.58, x: headerSpot.x, y: headerSpot.y, z: 0.9 },
          { t: 0.82, x: netTarget.x, y: netTarget.y, z: 0.35 },
          { t: 1, x: netTarget.x, y: netTarget.y, z: 0 }
        ],
        ballCurves: [undefined, curveCtrl, undefined, undefined],
        scorerPath: [
          { t: 0, x: runStart.x, y: runStart.y, scale: 1 },
          { t: 0.52, x: headerSpot.x, y: headerSpot.y, scale: 1.12 },
          { t: 0.60, x: headerSpot.x, y: headerSpot.y, scale: 1.28 },
          { t: 1, x: attackPos(attackingIsHome, 5, -7 * flankSign).x, y: attackPos(attackingIsHome, 5, -7 * flankSign).y, scale: 1.1 }
        ],
        assisterPath: [
          { t: 0, x: attackPos(attackingIsHome, -0.2, 28 * flankSign).x, y: attackPos(attackingIsHome, -0.2, 28 * flankSign).y },
          { t: 0.24, x: ckFlag.x, y: ckFlag.y, scale: 1.1 },
          { t: 1, x: attackPos(attackingIsHome, 5, 22 * flankSign).x, y: attackPos(attackingIsHome, 5, 22 * flankSign).y }
        ],
        gkPath: [
          { t: 0, x: gkStart.x, y: gkStart.y },
          { t: 0.56, x: attackPos(attackingIsHome, 2.4, 1.5 * flankSign).x, y: attackPos(attackingIsHome, 2.4, 1.5 * flankSign).y },
          { t: 0.84, x: gkDive.x, y: gkDive.y, scale: 1.06 },
          { t: 1, x: gkDive.x, y: gkDive.y }
        ],
        trails: [
          { tStart: 0.22, tEnd: 0.60, kind: 'cross', points: [ckFlag, headerSpot], curve: curveCtrl },
          { tStart: 0.58, tEnd: 0.85, kind: 'shot', points: [headerSpot, netTarget] }
        ],
        scorerId,
        assisterId,
        scorerName,
        assisterName
      };
    }

    // 3B. Counter attack & Through ball (1v1 / Chip)
    if (origin === 'counter' || detail?.passType === 'through_ball' || desc.includes('カウンター') || desc.includes('スルーパス')) {
      const startMid = attackPos(attackingIsHome, 44, -4 * flankSign);
      const passPos = attackPos(attackingIsHome, 33, -6 * flankSign);
      const receivePos = attackPos(attackingIsHome, 16, 2.2 * flankSign);
      const shotSpot = attackPos(attackingIsHome, isChip ? 11.5 : 8.5, 1.2 * flankSign);
      const netTarget = attackPos(attackingIsHome, -1.6, isChip ? 0.5 * flankSign : corner.lateral);
      const gkStart = attackPos(attackingIsHome, 1.5, 0);
      const gkRush = attackPos(attackingIsHome, isChip ? 7.2 : 4.2, 0.8 * flankSign);
      const gkFinal = isChip ? gkRush : attackPos(attackingIsHome, 3.0, -corner.lateral * 0.55);
      const shotCtrl = isChip ? attackPos(attackingIsHome, 5.2, 0.8 * flankSign) : undefined;
      return {
        id,
        event,
        outcome: 'goal',
        attackingIsHome,
        labelJa: isChip ? 'カウンター → ループ弾' : 'カウンター → 抜け出し',
        labelEn: isChip ? 'COUNTER CHIP' : 'COUNTER BREAK',
        labelEs: isChip ? 'CONTRA Y VASELINA' : 'CONTRAGOLPE',
        impactT: 0.83,
        impactPos: attackPos(attackingIsHome, 0, isChip ? 0.5 * flankSign : corner.lateral),
        targetRightGoal,
        baseDurationMs: 3600,
        ballPath: [
          { t: 0, x: startMid.x, y: startMid.y, z: 0 },
          { t: 0.22, x: passPos.x, y: passPos.y, z: 0 },
          { t: 0.45, x: receivePos.x, y: receivePos.y, z: 0.1 },
          { t: 0.62, x: shotSpot.x, y: shotSpot.y, z: 0 },
          { t: 0.83, x: netTarget.x, y: netTarget.y, z: isChip ? 0.95 : 0.15 },
          { t: 1, x: netTarget.x, y: netTarget.y, z: 0 }
        ],
        ballCurves: [undefined, undefined, undefined, shotCtrl, undefined],
        scorerPath: [
          { t: 0, x: attackPos(attackingIsHome, 31, 6 * flankSign).x, y: attackPos(attackingIsHome, 31, 6 * flankSign).y },
          { t: 0.44, x: receivePos.x, y: receivePos.y, scale: 1.1 },
          { t: 0.62, x: shotSpot.x, y: shotSpot.y, scale: 1.15 },
          { t: 1, x: attackPos(attackingIsHome, 4, 9 * flankSign).x, y: attackPos(attackingIsHome, 4, 9 * flankSign).y, scale: 1.1 }
        ],
        assisterPath: [
          { t: 0, x: startMid.x, y: startMid.y },
          { t: 0.24, x: passPos.x, y: passPos.y, scale: 1.08 },
          { t: 1, x: attackPos(attackingIsHome, 21, -5 * flankSign).x, y: attackPos(attackingIsHome, 21, -5 * flankSign).y }
        ],
        gkPath: [
          { t: 0, x: gkStart.x, y: gkStart.y },
          { t: 0.42, x: attackPos(attackingIsHome, 3.0, 0.4 * flankSign).x, y: attackPos(attackingIsHome, 3.0, 0.4 * flankSign).y },
          { t: 0.64, x: gkRush.x, y: gkRush.y },
          { t: 0.86, x: gkFinal.x, y: gkFinal.y, scale: 1.04 },
          { t: 1, x: gkFinal.x, y: gkFinal.y }
        ],
        defenderPath: [
          { t: 0, x: attackPos(attackingIsHome, 28, -2 * flankSign).x, y: attackPos(attackingIsHome, 28, -2 * flankSign).y },
          { t: 0.62, x: attackPos(attackingIsHome, 13.5, -1.5 * flankSign).x, y: attackPos(attackingIsHome, 13.5, -1.5 * flankSign).y },
          { t: 1, x: attackPos(attackingIsHome, 9, -2 * flankSign).x, y: attackPos(attackingIsHome, 9, -2 * flankSign).y }
        ],
        trails: [
          { tStart: 0.22, tEnd: 0.46, kind: 'pass', points: [passPos, receivePos] },
          { tStart: 0.45, tEnd: 0.62, kind: 'dribble', points: [receivePos, shotSpot] },
          { tStart: 0.62, tEnd: 0.86, kind: 'shot', points: [shotSpot, netTarget], curve: shotCtrl }
        ],
        scorerId,
        assisterId,
        scorerName,
        assisterName
      };
    }

    // 3C. Flank break & Cross / Cutback
    if (origin === 'flank_break' || detail?.passType === 'cross' || isCutback) {
      const flankStart = attackPos(attackingIsHome, 26, 20 * flankSign);
      const byline = attackPos(attackingIsHome, isCutback ? 4.2 : 9.0, isCutback ? 17 * flankSign : 23 * flankSign);
      const finishSpot = attackPos(attackingIsHome, isCutback ? 10.5 : 6.8, -0.5 * flankSign);
      const netTarget = attackPos(attackingIsHome, -1.6, isCutback ? 3.0 : corner.lateral);
      const passCtrl = isCutback ? undefined : attackPos(attackingIsHome, 5.5, 11 * flankSign);
      const gkStart = attackPos(attackingIsHome, 1.3, 2.2 * flankSign);
      const gkDive = attackPos(attackingIsHome, 1.2, -1.2 * flankSign);
      return {
        id,
        event,
        outcome: 'goal',
        attackingIsHome,
        labelJa: isCutback ? '突破 → マイナス折り返し' : isHeader ? 'クロス → ヘディング弾' : 'クロス → ボレー弾',
        labelEn: isCutback ? 'CUTBACK FINISH' : isHeader ? 'CROSS HEADER' : 'CROSS VOLLEY',
        labelEs: isCutback ? 'PASE ATRÁS' : 'CENTRO Y REMATE',
        impactT: 0.82,
        impactPos: attackPos(attackingIsHome, 0, isCutback ? 3.0 : corner.lateral),
        targetRightGoal,
        baseDurationMs: 3600,
        ballPath: [
          { t: 0, x: flankStart.x, y: flankStart.y, z: 0 },
          { t: 0.34, x: byline.x, y: byline.y, z: 0 },
          { t: 0.60, x: finishSpot.x, y: finishSpot.y, z: isCutback ? 0 : 0.72 },
          { t: 0.82, x: netTarget.x, y: netTarget.y, z: isCutback ? 0.12 : 0.38 },
          { t: 1, x: netTarget.x, y: netTarget.y, z: 0 }
        ],
        ballCurves: [undefined, passCtrl, undefined, undefined],
        scorerPath: [
          { t: 0, x: attackPos(attackingIsHome, 18, -3 * flankSign).x, y: attackPos(attackingIsHome, 18, -3 * flankSign).y },
          { t: 0.56, x: finishSpot.x, y: finishSpot.y, scale: 1.12 },
          { t: 0.63, x: finishSpot.x, y: finishSpot.y, scale: isHeader ? 1.26 : 1.18 },
          { t: 1, x: attackPos(attackingIsHome, 5, -8 * flankSign).x, y: attackPos(attackingIsHome, 5, -8 * flankSign).y, scale: 1.08 }
        ],
        assisterPath: [
          { t: 0, x: flankStart.x, y: flankStart.y },
          { t: 0.34, x: byline.x, y: byline.y, scale: 1.1 },
          { t: 1, x: attackPos(attackingIsHome, 7, 16 * flankSign).x, y: attackPos(attackingIsHome, 7, 16 * flankSign).y }
        ],
        gkPath: [
          { t: 0, x: gkStart.x, y: gkStart.y },
          { t: 0.45, x: attackPos(attackingIsHome, 1.8, 2.6 * flankSign).x, y: attackPos(attackingIsHome, 1.8, 2.6 * flankSign).y },
          { t: 0.84, x: gkDive.x, y: gkDive.y, scale: 1.06 },
          { t: 1, x: gkDive.x, y: gkDive.y }
        ],
        trails: [
          { tStart: 0.0, tEnd: 0.35, kind: 'dribble', points: [flankStart, byline] },
          { tStart: 0.34, tEnd: 0.62, kind: isCutback ? 'pass' : 'cross', points: [byline, finishSpot], curve: passCtrl },
          { tStart: 0.60, tEnd: 0.85, kind: 'shot', points: [finishSpot, netTarget] }
        ],
        scorerId,
        assisterId,
        scorerName,
        assisterName
      };
    }

    // 3D. High press turnover / tap-in
    if (origin === 'high_press' || detail?.shotType === 'tap_in' || desc.includes('ハイプレス') || desc.includes('こぼれ球')) {
      const stealPos = attackPos(attackingIsHome, 15, 7 * flankSign);
      const tapPos = attackPos(attackingIsHome, 5.2, -0.5 * flankSign);
      const netTarget = attackPos(attackingIsHome, -1.6, 2.1 * -flankSign);
      const gkStart = attackPos(attackingIsHome, 2.5, 2.8 * flankSign);
      const gkLate = attackPos(attackingIsHome, 1.5, -0.4 * flankSign);
      return {
        id,
        event,
        outcome: 'goal',
        attackingIsHome,
        labelJa: 'ハイプレス → 押し込み',
        labelEn: 'HIGH PRESS GOAL',
        labelEs: 'PRESIÓN ALTA',
        impactT: 0.79,
        impactPos: attackPos(attackingIsHome, 0, 2.1 * -flankSign),
        targetRightGoal,
        baseDurationMs: 3300,
        ballPath: [
          { t: 0, x: attackPos(attackingIsHome, 11, 10 * flankSign).x, y: attackPos(attackingIsHome, 11, 10 * flankSign).y, z: 0 },
          { t: 0.28, x: stealPos.x, y: stealPos.y, z: 0 },
          { t: 0.54, x: tapPos.x, y: tapPos.y, z: 0 },
          { t: 0.79, x: netTarget.x, y: netTarget.y, z: 0.1 },
          { t: 1, x: netTarget.x, y: netTarget.y, z: 0 }
        ],
        ballCurves: [undefined, undefined, undefined, undefined],
        scorerPath: [
          { t: 0, x: attackPos(attackingIsHome, 14, -5 * flankSign).x, y: attackPos(attackingIsHome, 14, -5 * flankSign).y },
          { t: 0.54, x: tapPos.x, y: tapPos.y, scale: 1.15 },
          { t: 1, x: attackPos(attackingIsHome, 3, -7 * flankSign).x, y: attackPos(attackingIsHome, 3, -7 * flankSign).y, scale: 1.08 }
        ],
        assisterPath: [
          { t: 0, x: attackPos(attackingIsHome, 20, 9 * flankSign).x, y: attackPos(attackingIsHome, 20, 9 * flankSign).y },
          { t: 0.28, x: stealPos.x, y: stealPos.y, scale: 1.1 },
          { t: 1, x: attackPos(attackingIsHome, 9, 10 * flankSign).x, y: attackPos(attackingIsHome, 9, 10 * flankSign).y }
        ],
        gkPath: [
          { t: 0, x: gkStart.x, y: gkStart.y },
          { t: 0.55, x: attackPos(attackingIsHome, 1.8, 1.5 * flankSign).x, y: attackPos(attackingIsHome, 1.8, 1.5 * flankSign).y },
          { t: 0.82, x: gkLate.x, y: gkLate.y, scale: 1.04 },
          { t: 1, x: gkLate.x, y: gkLate.y }
        ],
        trails: [
          { tStart: 0.28, tEnd: 0.55, kind: 'pass', points: [stealPos, tapPos] },
          { tStart: 0.54, tEnd: 0.82, kind: 'shot', points: [tapPos, netTarget] }
        ],
        scorerId,
        assisterId,
        scorerName,
        assisterName
      };
    }

    // 3E. Possession / Cut inside / Long-range curler or power drive (ゴラッソ!)
    const startDist = detail?.shotLocation === 'long_range' ? 27 : 22;
    const assistStart = attackPos(attackingIsHome, 29, -9 * flankSign);
    const receivePos = attackPos(attackingIsHome, startDist, 10 * flankSign);
    const shotSpot = attackPos(attackingIsHome, startDist - 4, 2.2 * flankSign);
    const targetLat = desc.includes('右上') ? 3.1 : desc.includes('左上') ? -3.1 : corner.lateral;
    const netTarget = attackPos(attackingIsHome, -1.6, targetLat);
    const shotCtrl = isCurler
      ? attackPos(attackingIsHome, (startDist - 4) * 0.45, targetLat * -0.95)
      : undefined;
    const gkStart = attackPos(attackingIsHome, 1.4, 0.5 * flankSign);
    const gkDive = attackPos(attackingIsHome, 1.1, targetLat * 0.65);

    return {
      id,
      event,
      outcome: 'goal',
      attackingIsHome,
      labelJa: isCurler ? 'カットイン → カーブ弾' : isPower ? 'ミドルシュート弾' : 'コンビネーション弾',
      labelEn: isCurler ? 'CURLER GOLAZO' : isPower ? 'LONG-RANGE SCREAMER' : 'TEAM GOAL',
      labelEs: isCurler ? 'GOLAZO CON ROSCA' : isPower ? 'MISIL LEJANO' : 'GOL EN JUGADA',
      impactT: 0.82,
      impactPos: attackPos(attackingIsHome, 0, targetLat),
      targetRightGoal,
      baseDurationMs: 3600,
      ballPath: [
        { t: 0, x: assistStart.x, y: assistStart.y, z: 0 },
        { t: 0.28, x: receivePos.x, y: receivePos.y, z: 0 },
        { t: 0.56, x: shotSpot.x, y: shotSpot.y, z: 0 },
        { t: 0.82, x: netTarget.x, y: netTarget.y, z: isCurler || isPower ? 0.62 : 0.25 },
        { t: 1, x: netTarget.x, y: netTarget.y, z: 0 }
      ],
      ballCurves: [undefined, attackPos(attackingIsHome, startDist - 1.5, 8.2 * flankSign), shotCtrl, undefined],
      scorerPath: [
        { t: 0, x: attackPos(attackingIsHome, startDist + 1, 13 * flankSign).x, y: attackPos(attackingIsHome, startDist + 1, 13 * flankSign).y },
        { t: 0.28, x: receivePos.x, y: receivePos.y, scale: 1.08 },
        { t: 0.56, x: shotSpot.x, y: shotSpot.y, scale: 1.18 },
        { t: 1, x: attackPos(attackingIsHome, 11, -3 * flankSign).x, y: attackPos(attackingIsHome, 11, -3 * flankSign).y, scale: 1.1 }
      ],
      assisterPath: [
        { t: 0, x: assistStart.x, y: assistStart.y },
        { t: 0.22, x: assistStart.x, y: assistStart.y, scale: 1.05 },
        { t: 1, x: attackPos(attackingIsHome, 24, -6 * flankSign).x, y: attackPos(attackingIsHome, 24, -6 * flankSign).y }
      ],
      gkPath: [
        { t: 0, x: gkStart.x, y: gkStart.y },
        { t: 0.58, x: attackPos(attackingIsHome, 1.5, 1.1 * flankSign).x, y: attackPos(attackingIsHome, 1.5, 1.1 * flankSign).y },
        { t: 0.84, x: gkDive.x, y: gkDive.y, scale: 1.08 },
        { t: 1, x: gkDive.x, y: gkDive.y }
      ],
      trails: [
        { tStart: 0.0, tEnd: 0.30, kind: 'pass', points: [assistStart, receivePos] },
        { tStart: 0.28, tEnd: 0.57, kind: 'dribble', points: [receivePos, shotSpot], curve: attackPos(attackingIsHome, startDist - 1.5, 8.2 * flankSign) },
        { tStart: 0.56, tEnd: 0.86, kind: 'shot', points: [shotSpot, netTarget], curve: shotCtrl }
      ],
      scorerId,
      assisterId,
      scorerName,
      assisterName
    };
  }

  // --- 4. SAVE / WOODWORK / BIG CHANCE ---
  const shootPos = attackPos(attackingIsHome, type === 'save' ? 14 : 16, 4 * flankSign);
  const startPos = attackPos(attackingIsHome, 24, 9 * flankSign);
  if (type === 'save') {
    const saveSpot = attackPos(attackingIsHome, 1.8, 2.3 * -flankSign);
    const parrySpot = attackPos(attackingIsHome, 5.5, 11.5 * -flankSign);
    return {
      id,
      event,
      outcome: 'save',
      attackingIsHome,
      labelJa: '決定機 → 好セーブ',
      labelEn: 'GREAT SAVE',
      labelEs: 'PARADÓN',
      impactT: 0.68,
      impactPos: saveSpot,
      targetRightGoal,
      baseDurationMs: 1900,
      ballPath: [
        { t: 0, x: startPos.x, y: startPos.y, z: 0 },
        { t: 0.32, x: shootPos.x, y: shootPos.y, z: 0 },
        { t: 0.68, x: saveSpot.x, y: saveSpot.y, z: 0.3 },
        { t: 1, x: parrySpot.x, y: parrySpot.y, z: 0.2 }
      ],
      ballCurves: [undefined, undefined, undefined],
      scorerPath: [
        { t: 0, x: startPos.x, y: startPos.y },
        { t: 0.35, x: shootPos.x, y: shootPos.y, scale: 1.12 },
        { t: 1, x: attackPos(attackingIsHome, 11, 2 * flankSign).x, y: attackPos(attackingIsHome, 11, 2 * flankSign).y }
      ],
      gkPath: [
        { t: 0, x: attackPos(attackingIsHome, 1.4, 0).x, y: attackPos(attackingIsHome, 1.4, 0).y },
        { t: 0.68, x: saveSpot.x, y: saveSpot.y, scale: 1.22 },
        { t: 1, x: saveSpot.x, y: saveSpot.y, scale: 1.04 }
      ],
      trails: [
        { tStart: 0.32, tEnd: 0.72, kind: 'save', points: [shootPos, saveSpot] }
      ],
      scorerId,
      scorerName
    };
  }

  if (type === 'woodwork') {
    const postSpot = attackPos(attackingIsHome, 0.2, 4.3 * -flankSign);
    const rebound = attackPos(attackingIsHome, 12, 1.5 * flankSign);
    return {
      id,
      event,
      outcome: 'woodwork',
      attackingIsHome,
      labelJa: 'ポスト／バー直撃！',
      labelEn: 'OFF THE WOODWORK',
      labelEs: 'AL PALO',
      impactT: 0.65,
      impactPos: postSpot,
      targetRightGoal,
      baseDurationMs: 1900,
      ballPath: [
        { t: 0, x: startPos.x, y: startPos.y, z: 0 },
        { t: 0.30, x: shootPos.x, y: shootPos.y, z: 0 },
        { t: 0.65, x: postSpot.x, y: postSpot.y, z: 0.45 },
        { t: 1, x: rebound.x, y: rebound.y, z: 0.2 }
      ],
      ballCurves: [undefined, undefined, undefined],
      scorerPath: [
        { t: 0, x: startPos.x, y: startPos.y },
        { t: 0.32, x: shootPos.x, y: shootPos.y, scale: 1.12 },
        { t: 1, x: attackPos(attackingIsHome, 12, 3 * flankSign).x, y: attackPos(attackingIsHome, 12, 3 * flankSign).y }
      ],
      gkPath: [
        { t: 0, x: attackPos(attackingIsHome, 1.2, 0.5 * flankSign).x, y: attackPos(attackingIsHome, 1.2, 0.5 * flankSign).y },
        { t: 0.72, x: attackPos(attackingIsHome, 1.1, 3.4 * -flankSign).x, y: attackPos(attackingIsHome, 1.1, 3.4 * -flankSign).y, scale: 1.1 },
        { t: 1, x: attackPos(attackingIsHome, 1.1, 2.5 * -flankSign).x, y: attackPos(attackingIsHome, 1.1, 2.5 * -flankSign).y }
      ],
      trails: [
        { tStart: 0.30, tEnd: 0.70, kind: 'post', points: [shootPos, postSpot] }
      ],
      scorerId,
      scorerName
    };
  }

  // Big chance wide
  const wideSpot = attackPos(attackingIsHome, -1.2, 7.2 * -flankSign);
  return {
    id,
    event,
    outcome: 'big_chance',
    attackingIsHome,
    labelJa: '決定機（枠外）',
    labelEn: 'BIG CHANCE',
    labelEs: 'GRAN OCASIÓN',
    impactT: 0.80,
    impactPos: wideSpot,
    targetRightGoal,
    baseDurationMs: 1800,
    ballPath: [
      { t: 0, x: startPos.x, y: startPos.y, z: 0 },
      { t: 0.35, x: shootPos.x, y: shootPos.y, z: 0 },
      { t: 0.85, x: wideSpot.x, y: wideSpot.y, z: 0.2 },
      { t: 1, x: wideSpot.x, y: wideSpot.y, z: 0 }
    ],
    ballCurves: [undefined, undefined, undefined],
    scorerPath: [
      { t: 0, x: startPos.x, y: startPos.y },
      { t: 0.38, x: shootPos.x, y: shootPos.y, scale: 1.1 },
      { t: 1, x: attackPos(attackingIsHome, 10, 1 * flankSign).x, y: attackPos(attackingIsHome, 10, 1 * flankSign).y }
    ],
    gkPath: [
      { t: 0, x: attackPos(attackingIsHome, 1.2, 0).x, y: attackPos(attackingIsHome, 1.2, 0).y },
      { t: 0.85, x: attackPos(attackingIsHome, 1.2, 3.0 * -flankSign).x, y: attackPos(attackingIsHome, 1.2, 3.0 * -flankSign).y }
    ],
    trails: [
      { tStart: 0.35, tEnd: 0.85, kind: 'shot', points: [shootPos, wideSpot] }
    ],
    scorerId,
    scorerName
  };
}
