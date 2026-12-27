import { PITCH_H } from './goalReplayChoreographer';
import { TacticalMotionProfile } from './tacticsMotionProfile';

export interface SimPlayerPos {
  id: string;
  isHome: boolean;
  isGk: boolean;
  isDefender: boolean;
  depthRank: number;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  idx: number;
}

export type ComboKind = 'none' | 'one_two_go' | 'one_two_return' | 'overlap_run' | 'through_ball' | 'clearance';

/**
 * Checks whether an opposing defender/midfielder physically cuts a live ground pass.
 * Returns the intercepting player and exact contact coordinate, or null if the lane stays clear.
 */
export function detectPassInterception(
  ballX: number,
  ballY: number,
  u: number,
  passIsLong: boolean,
  attackingIsHome: boolean,
  lastOwnerId: string | null,
  players: SimPlayerPos[],
  defProfile: TacticalMotionProfile,
  interceptRadius = 1.95
): SimPlayerPos | null {
  // Too early (still on passer's boot) or already arriving on receiver's boot
  if (u < 0.22 || u > 0.85) return null;
  // Lofted passes sail over midfield heads (only challengeable near landing)
  if (passIsLong && u < 0.78) return null;

  const effectiveRadius =
    interceptRadius * (defProfile.pressSpeedMult >= 1.35 ? 1.15 : defProfile.pressSpeedMult <= 0.92 ? 0.9 : 1.0);

  let closest: { p: SimPlayerPos; d: number } | null = null;
  for (const p of players) {
    if (p.isHome === attackingIsHome || p.isGk) continue;
    if (p.id === lastOwnerId) continue;
    const d = Math.hypot(p.x - ballX, p.y - ballY);
    if (d <= effectiveRadius && (!closest || d < closest.d)) {
      closest = { p, d };
    }
  }
  return closest ? closest.p : null;
}

/** Distance from point (px, py) to segment (ax, ay)-(bx, by) for passing-lane awareness */
function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 0.001) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0.15, Math.min(0.88, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

/**
 * Computes where a supporting defender (Press #2) should step to cut off the
 * carrier's most dangerous forward passing lane instead of blindly chasing the ball.
 */
export function computeLaneBlockTarget(
  ballX: number,
  ballY: number,
  attackingIsHome: boolean,
  players: SimPlayerPos[]
): { x: number; y: number } {
  // Find the nearest forward attacking teammate as the likely pass target
  const dir = attackingIsHome ? 1 : -1;
  let bestTarget: { p: SimPlayerPos; score: number } | null = null;
  for (const p of players) {
    if (p.isHome !== attackingIsHome || p.isGk) continue;
    const dx = (p.x - ballX) * dir;
    const dist = Math.hypot(p.x - ballX, p.y - ballY);
    if (dist < 6 || dist > 30) continue;
    const score = (dx > 0 ? dx * 1.1 : dx * 0.4) - dist * 0.35;
    if (!bestTarget || score > bestTarget.score) {
      bestTarget = { p, score };
    }
  }

  if (bestTarget) {
    // Sit right on the passing lane ~42% from the ball toward the dangerous receiver!
    return {
      x: Math.max(7, Math.min(93, ballX + (bestTarget.p.x - ballX) * 0.42)),
      y: Math.max(5, Math.min(PITCH_H - 5, ballY + (bestTarget.p.y - ballY) * 0.42))
    };
  }

  return {
    x: Math.max(7, Math.min(93, ballX + dir * 5)),
    y: Math.max(5, Math.min(PITCH_H - 5, ballY))
  };
}

/**
 * Picks a realistic linked play (ワンツー / サイド展開 / スルーパス / クリア / 通常つなぎ)
 * so both teams show genuinely connected football rather than isolated random passes.
 */
export function chooseNextLinkedPass(
  carrier: SimPlayerPos,
  prevCarrierId: string | null,
  currentCombo: ComboKind,
  oneTwoPartnerId: string | null,
  players: SimPlayerPos[],
  atkProfile: TacticalMotionProfile,
  defProfile: TacticalMotionProfile,
  counterActive: boolean,
  underHeavyPressure: boolean,
  rng: () => number = Math.random
): {
  receiver: SimPlayerPos;
  nextCombo: ComboKind;
  nextOneTwoPartnerId: string | null;
  leadX: number;
  leadY: number;
  isLong: boolean;
  calloutJa?: string;
} | null {
  const dir = carrier.isHome ? 1 : -1;
  const distToOwnGoal = carrier.isHome ? carrier.x - 3 : 97 - carrier.x;
  const distToOppGoal = carrier.isHome ? 97 - carrier.x : carrier.x - 3;
  const mates = players.filter(p => p.isHome === carrier.isHome && !p.isGk && p.id !== carrier.id);
  if (mates.length === 0) return null;

  // 1. Complete a GIVE-AND-GO (ワンツー return pass!)
  if (currentCombo === 'one_two_go' && oneTwoPartnerId) {
    const partner = mates.find(m => m.id === oneTwoPartnerId);
    if (partner) {
      const forwardLead = dir * 6.5;
      const dist = Math.hypot(partner.x - carrier.x, partner.y - carrier.y);
      if (dist <= 24) {
        return {
          receiver: partner,
          nextCombo: 'one_two_return',
          nextOneTwoPartnerId: null,
          leadX: forwardLead,
          leadY: 0,
          isLong: false,
          calloutJa: 'ワンツー'
        };
      }
    }
  }

  // 2. Under heavy pressure deep in own third → realistic CLEARANCE upfield (second-ball contest!)
  if (underHeavyPressure && distToOwnGoal < 24 && rng() < (defProfile.pressSpeedMult >= 1.3 ? 0.55 : 0.35)) {
    const upfield = mates
      .map(m => ({ m, fwd: (m.x - carrier.x) * dir, dist: Math.hypot(m.x - carrier.x, m.y - carrier.y) }))
      .filter(o => o.fwd > 12 && o.dist <= 44)
      .sort((a, b) => b.fwd - a.fwd);
    if (upfield.length > 0) {
      const target = upfield[Math.floor(rng() * Math.min(2, upfield.length))].m;
      return {
        receiver: target,
        nextCombo: 'clearance',
        nextOneTwoPartnerId: null,
        leadX: dir * 4,
        leadY: (rng() - 0.5) * 4,
        isLong: true,
        calloutJa: 'クリア'
      };
    }
  }

  // 3. Evaluate teammates for connected progression
  const isInFinalThird = distToOppGoal < 28;
  const scored = mates
    .map(m => {
      const dx = (m.x - carrier.x) * dir;
      const dy = m.y - carrier.y;
      const dist = Math.hypot(dx, dy);
      const mateDistToOppGoal = m.isHome ? 97 - m.x : m.x - 3;

      const withinRange =
        dist <= atkProfile.maxPassDist
          ? 3.6
          : dist <= atkProfile.maxPassDist + 6
            ? 0.6
            : -11;
      const zoneStayBonus = isInFinalThird ? (mateDistToOppGoal < 35 ? 2.8 : -8.5) : 0;
      const minSpaceBonus = dist >= 5.5 ? 1.0 : -1.8;
      const notPrevBonus = m.id === prevCarrierId ? -1.8 : 0;
      const counterBonus = counterActive && dx > 4 ? 2.8 : 0;
      const wingBonus = atkProfile.wingBias > 0 && (m.y < 18 || m.y > PITCH_H - 18) ? atkProfile.wingBias : 0;
      const forwardScore = (dx > 0 ? 1.25 : dx > -7 ? 0.45 : -0.5) * atkProfile.forwardBias;
      // Avoid crowding passes directly into marked mates OR straight across a blocked lane!
      let pressurePenalty = 0;
      let lanePenalty = 0;
      for (const opp of players) {
        if (opp.isHome === carrier.isHome || opp.isGk) continue;
        if (Math.hypot(opp.x - m.x, opp.y - m.y) < 4.5) pressurePenalty -= 2.2;
        if (dist <= 22) {
          const laneDist = pointToSegmentDist(opp.x, opp.y, carrier.x, carrier.y, m.x, m.y);
          if (laneDist < 2.2) lanePenalty -= 7.5;
          else if (laneDist < 3.6) lanePenalty -= 3.2;
        }
      }
      return {
        m,
        dx,
        dy,
        dist,
        score: withinRange + zoneStayBonus + minSpaceBonus + notPrevBonus + counterBonus + wingBonus + forwardScore + pressurePenalty + lanePenalty + rng() * 1.4
      };
    })
    .sort((a, b) => b.score - a.score);

  const chosen = scored[Math.floor(rng() * Math.min(2, scored.length))];
  if (!chosen) return null;

  // Decide if this starts a linked combo!
  let nextCombo: ComboKind = 'none';
  let nextOneTwoPartnerId: string | null = null;
  let leadX = dir * (chosen.dx > 2 ? 2.6 : 0.8);
  let leadY = 0;
  let calloutJa: string | undefined;

  if (
    chosen.dx > 1.5 &&
    chosen.dx < 18 &&
    chosen.dist < 20 &&
    distToOppGoal < 66 &&
    rng() < (atkProfile.tempoMult >= 1.2 ? 0.36 : 0.25)
  ) {
    // Initiate GIVE-AND-GO (ワンツー): carrier will dart past marker!
    nextCombo = 'one_two_go';
    nextOneTwoPartnerId = carrier.id;
  } else if (
    chosen.dx > 6 &&
    distToOppGoal < 58 &&
    (counterActive || rng() < 0.28)
  ) {
    // Penetrating THROUGH-BALL into space ahead of the runner!
    nextCombo = 'through_ball';
    leadX = dir * 5.8;
    calloutJa = 'スルーパス';
  } else if (
    Math.abs(chosen.m.y - PITCH_H / 2) > 16 &&
    chosen.dx > 0 &&
    distToOppGoal < 54 &&
    rng() < 0.34
  ) {
    nextCombo = 'overlap_run';
    leadX = dir * 4.2;
    leadY = chosen.m.y < PITCH_H / 2 ? -1.5 : 1.5;
  }

  return {
    receiver: chosen.m,
    nextCombo,
    nextOneTwoPartnerId,
    leadX,
    leadY,
    isLong: chosen.dist > 22,
    calloutJa
  };
}
