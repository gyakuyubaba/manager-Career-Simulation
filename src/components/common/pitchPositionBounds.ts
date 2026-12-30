export type DefensiveLineLevel = 'low' | 'normal' | 'high' | 'highest';

export type PitchRoleGroup = 'GK' | 'CB' | 'FB' | 'DMF' | 'CMF' | 'ATT';

/** Own goal line = 0, halfway line = 50, opponent goal line = 100 */
export function pitchXToTeamU(isHome: boolean, pitchX: number): number {
  return isHome ? ((pitchX - 3) / 94) * 100 : ((97 - pitchX) / 94) * 100;
}

export function teamUToPitchX(isHome: boolean, teamU: number): number {
  const clamped = Math.max(0, Math.min(100, teamU));
  return isHome ? 3 + (clamped / 100) * 94 : 97 - (clamped / 100) * 94;
}

export function classifyPitchRole(position?: string, idx?: number): PitchRoleGroup {
  const pos = (position || '').toUpperCase();
  if (pos === 'GK' || idx === 0) return 'GK';
  if (pos === 'CB' || pos === 'SW') return 'CB';
  if (pos === 'LB' || pos === 'RB' || pos === 'LWB' || pos === 'RWB') return 'FB';
  if (pos === 'CDM' || pos === 'DM') return 'DMF';
  if (pos === 'CM' || pos === 'CMF' || pos === 'LM' || pos === 'RM') return 'CMF';
  return 'ATT';
}

export interface RoleLineCaps {
  /** Absolute maximum team-relative X when team is attacking / in possession */
  atkMax: number;
  /** Maximum average team-relative X for CB unit when attacking */
  atkAvgMax: number;
  /** Absolute maximum team-relative X when opponent has the ball / defending */
  defMax: number;
  /** Maximum average team-relative X for CB unit when defending */
  defAvgMax: number;
  /** Ideal baseline team-relative X anchor during open play */
  baseAnchor: number;
}

export function getGkTargetU(
  lineLevel: DefensiveLineLevel,
  isAttacking: boolean,
  ballU: number,
  isLateLosingSetPiece: boolean
): number {
  if (isLateLosingSetPiece) {
    return 88;
  }
  const atkCap =
    lineLevel === 'low' ? 12 : lineLevel === 'normal' ? 18 : lineLevel === 'high' ? 25 : 30;
  const maxU = isAttacking ? atkCap : Math.min(18, atkCap);
  const baseByLine =
    lineLevel === 'low' ? 4.5 : lineLevel === 'normal' ? 7.5 : lineLevel === 'high' ? 11.5 : 15.0;
  // GK advances sensibly toward the cap as the ball moves upfield, retreating toward goal line on defense
  const ballPush = Math.max(0, (ballU - 30) / 70) * (maxU - baseByLine) * (isAttacking ? 0.92 : 0.45);
  const raw = isAttacking ? baseByLine + ballPush : Math.min(baseByLine * 0.78 + ballPush * 0.4, maxU);
  return Math.max(2.0, Math.min(maxU, raw));
}

export function getRoleLineCaps(role: PitchRoleGroup, lineLevel: DefensiveLineLevel): RoleLineCaps {
  switch (role) {
    case 'GK':
      return {
        atkMax: lineLevel === 'low' ? 12 : lineLevel === 'normal' ? 18 : lineLevel === 'high' ? 25 : 30,
        atkAvgMax: lineLevel === 'low' ? 12 : lineLevel === 'normal' ? 18 : lineLevel === 'high' ? 25 : 30,
        defMax: lineLevel === 'low' ? 12 : 18,
        defAvgMax: lineLevel === 'low' ? 12 : 18,
        baseAnchor: lineLevel === 'low' ? 4.5 : lineLevel === 'normal' ? 7.5 : lineLevel === 'high' ? 11.5 : 15
      };
    case 'CB': {
      const atkAvgMax = lineLevel === 'low' ? 24 : lineLevel === 'normal' ? 32 : lineLevel === 'high' ? 40 : 45;
      const atkMax = lineLevel === 'low' ? 27 : lineLevel === 'normal' ? 35 : lineLevel === 'high' ? 43 : 48;
      const defAvgMax = lineLevel === 'low' ? 21 : lineLevel === 'normal' ? 28 : lineLevel === 'high' ? 35 : 40;
      const defMax = Math.min(42, defAvgMax + 2);
      return {
        atkMax,
        atkAvgMax,
        defMax,
        defAvgMax,
        baseAnchor: lineLevel === 'low' ? 15 : lineLevel === 'normal' ? 21 : lineLevel === 'high' ? 27 : 32
      };
    }
    case 'FB': {
      const atkMax = lineLevel === 'low' ? 42 : lineLevel === 'normal' ? 50 : lineLevel === 'high' ? 56 : 60;
      const defMax = lineLevel === 'low' ? 27 : lineLevel === 'normal' ? 34 : lineLevel === 'high' ? 41 : 45;
      return {
        atkMax,
        atkAvgMax: atkMax,
        defMax,
        defAvgMax: defMax,
        baseAnchor: lineLevel === 'low' ? 18 : lineLevel === 'normal' ? 24 : lineLevel === 'high' ? 30 : 34
      };
    }
    case 'DMF':
      return {
        atkMax: 55,
        atkAvgMax: 55,
        defMax: lineLevel === 'low' ? 36 : lineLevel === 'normal' ? 43 : 50,
        defAvgMax: 55,
        baseAnchor: lineLevel === 'low' ? 28 : lineLevel === 'normal' ? 35 : lineLevel === 'high' ? 40 : 44
      };
    case 'CMF':
      return {
        atkMax: 65,
        atkAvgMax: 65,
        defMax: lineLevel === 'low' ? 46 : lineLevel === 'normal' ? 53 : 60,
        defAvgMax: 65,
        baseAnchor: lineLevel === 'low' ? 38 : lineLevel === 'normal' ? 44 : lineLevel === 'high' ? 49 : 53
      };
    case 'ATT':
    default:
      return {
        atkMax: 95,
        atkAvgMax: 95,
        defMax: 78,
        defAvgMax: 78,
        baseAnchor: 62
      };
  }
}

export function getMaxAllowedTeamU(
  role: PitchRoleGroup,
  lineLevel: DefensiveLineLevel,
  isAttacking: boolean,
  isLateLosingSetPiece: boolean = false
): number {
  if (role === 'GK' && isLateLosingSetPiece) return 92;
  const caps = getRoleLineCaps(role, lineLevel);
  return isAttacking ? caps.atkMax : caps.defMax;
}

export function computeRoleTargetPosition(params: {
  role: PitchRoleGroup;
  lineLevel: DefensiveLineLevel;
  isHome: boolean;
  isAttacking: boolean;
  atkBlend: number;
  baseX: number;
  baseY: number;
  pitchH: number;
  ballX: number;
  ballY: number;
  widthMult: number;
  compactnessMult: number;
  attackPushMult: number;
  isLateLosingSetPiece?: boolean;
  isDefendingSetPiece?: boolean;
  isCarrier?: boolean;
  swayX?: number;
  swayY?: number;
  idx?: number;
}): { x: number; y: number; teamU: number } {
  const {
    role,
    lineLevel,
    isHome,
    isAttacking,
    atkBlend,
    baseX,
    baseY,
    pitchH,
    ballX,
    ballY,
    widthMult,
    compactnessMult,
    attackPushMult,
    isLateLosingSetPiece = false,
    isDefendingSetPiece = false,
    isCarrier = false,
    swayX = 0,
    swayY = 0,
    idx = 0
  } = params;

  const ballU = pitchXToTeamU(isHome, ballX);
  const ballLatRel = ballY - pitchH / 2;

  // Defending a corner / FK / penalty: GK & defenders pack the own penalty box cleanly
  if (isDefendingSetPiece) {
    if (role === 'GK') {
      const targetU = 2.8;
      return {
        x: teamUToPitchX(isHome, targetU),
        y: pitchH / 2 + Math.max(-2.2, Math.min(2.2, ballLatRel * 0.08)),
        teamU: targetU
      };
    }
    if (role === 'CB' || role === 'FB') {
      const boxU = role === 'CB' ? 7.5 + (idx % 2) * 3.0 : 10.5 + (idx % 2) * 2.5;
      const latSlot = ((baseY - pitchH / 2) * 0.42) + ballLatRel * 0.12;
      return {
        x: teamUToPitchX(isHome, boxU),
        y: Math.max(10, Math.min(pitchH - 10, pitchH / 2 + latSlot)),
        teamU: boxU
      };
    }
  }

  // GK dedicated sweeper-keeper formula strictly capped by line level & possession
  if (role === 'GK') {
    const gkU = getGkTargetU(lineLevel, isAttacking, ballU, isLateLosingSetPiece);
    const gkY = isLateLosingSetPiece
      ? pitchH / 2 + ((idx % 2 === 0 ? -1 : 1) * 2.5)
      : pitchH / 2 + Math.max(-3.6, Math.min(3.6, ballLatRel * 0.15));
    return {
      x: teamUToPitchX(isHome, gkU),
      y: gkY,
      teamU: gkU
    };
  }

  const caps = getRoleLineCaps(role, lineLevel);
  const baseU = pitchXToTeamU(isHome, baseX);

  // Smooth attack/defense vertical push strictly bounded inside role window
  const atkTargetU = Math.min(
    caps.atkMax,
    caps.baseAnchor +
      (role === 'ATT' ? Math.max(0, baseU - 45) * 0.55 + 10 : 0) +
      Math.max(-10, (ballU - 42) * (role === 'CB' ? 0.24 : role === 'FB' ? 0.36 : role === 'DMF' ? 0.28 : 0.32)) *
        (role === 'ATT' ? attackPushMult : 1.0)
  );
  const defBallDrop = Math.max(0, (48 - ballU) * (role === 'CB' ? 0.32 : role === 'FB' ? 0.34 : 0.28));
  const defTargetU = Math.max(
    role === 'CB' ? 7 : role === 'FB' ? 9 : 14,
    Math.min(
      caps.defMax,
      caps.baseAnchor * (role === 'CB' ? 0.90 : 0.86) -
        defBallDrop +
        Math.max(0, (ballU - 60) * 0.14)
    )
  );

  // Blend cleanly between defending and attacking positions (no instant warps)
  const rawU = defTargetU + (atkTargetU - defTargetU) * atkBlend;
  const compactAdj = role === 'ATT' ? (0.55 - 0.8) * (1 - compactnessMult) * 10 : (0.35 - 0.25) * (1 - compactnessMult) * 6;
  const carryLead = isCarrier ? 2.6 : 0;
  const maxAllowed = getMaxAllowedTeamU(role, lineLevel, isAttacking, isLateLosingSetPiece);
  // Keep hard envelope strictly respected at every frame (including swaying)
  const minAllowed = role === 'CB' ? 5.5 : role === 'FB' ? 7.5 : role === 'DMF' ? 12 : 16;
  const finalU = Math.max(minAllowed, Math.min(maxAllowed, rawU + compactAdj + carryLead + swayX * 0.55));

  // Lateral positioning: keep formation width; players far from the ball keep shape (no magnet bunching!)
  const baseLat = baseY - pitchH / 2;
  const defWidth = Math.max(0.78, widthMult * 0.88);
  const latScaled = baseLat * (defWidth + (widthMult - defWidth) * atkBlend);
  const distXFromBall = Math.abs(finalU - ballU);
  // Dampen ball attraction when far from the ball so shape stays clean
  const ballPullWeight = distXFromBall > 35 ? 0.08 : distXFromBall > 20 ? 0.14 : 0.22;
  const finalY = Math.max(4.5, Math.min(pitchH - 4.5, pitchH / 2 + latScaled + ballLatRel * ballPullWeight + swayY * 0.55));

  return {
    x: teamUToPitchX(isHome, finalU),
    y: finalY,
    teamU: finalU
  };
}

/**
 * Enforces hard per-player role limits, CB unit average caps, and anti-bunching separation
 * on live node coordinates AFTER movement updates. Guarantees caps are never violated even during turnovers.
 */
export function enforceTeamDefensiveBoundsAndSpacing(params: {
  isHome: boolean;
  lineLevel: DefensiveLineLevel;
  isAttacking: boolean;
  isLateLosingSetPiece?: boolean;
  nodes: Array<{ id: string; role: PitchRoleGroup; baseY: number }>;
  positions: Record<string, { x: number; y: number }>;
  pitchH: number;
}): void {
  const { isHome, lineLevel, isAttacking, isLateLosingSetPiece = false, nodes, positions, pitchH } = params;

  const cbNodes: Array<{ id: string; u: number; y: number }> = [];
  const fbNodes: Array<{ id: string; u: number; y: number }> = [];

  for (const n of nodes) {
    const pos = positions[n.id];
    if (!pos) continue;
    const maxU = getMaxAllowedTeamU(n.role, lineLevel, isAttacking, isLateLosingSetPiece);
    const minU = n.role === 'GK' ? 1.5 : 4.5;
    let u = pitchXToTeamU(isHome, pos.x);
    if (u > maxU) u = maxU;
    if (u < minU) u = minU;
    pos.x = teamUToPitchX(isHome, u);

    if (n.role === 'CB') cbNodes.push({ id: n.id, u, y: pos.y });
    if (n.role === 'FB') fbNodes.push({ id: n.id, u, y: pos.y });
  }

  // Enforce CB unit average cap (attacking <= 45 at highest, defending <= 40)
  if (cbNodes.length > 0) {
    const cbCaps = getRoleLineCaps('CB', lineLevel);
    const avgCap = isAttacking ? cbCaps.atkAvgMax : cbCaps.defAvgMax;
    const curAvg = cbNodes.reduce((s, c) => s + c.u, 0) / cbNodes.length;
    if (curAvg > avgCap) {
      const pullBack = curAvg - avgCap;
      for (const c of cbNodes) {
        c.u = Math.max(5.5, c.u - pullBack);
        positions[c.id].x = teamUToPitchX(isHome, c.u);
      }
    }
  }

  // Prevent CB-CB lateral overlap (minimum 7.2 units apart)
  if (cbNodes.length >= 2) {
    cbNodes.sort((a, b) => a.y - b.y);
    const minCbGap = 7.2;
    for (let i = 1; i < cbNodes.length; i++) {
      const prev = cbNodes[i - 1];
      const curr = cbNodes[i];
      if (curr.y - prev.y < minCbGap) {
        const push = (minCbGap - (curr.y - prev.y)) * 0.5;
        prev.y = Math.max(8, prev.y - push);
        curr.y = Math.min(pitchH - 8, curr.y + push);
        positions[prev.id].y = prev.y;
        positions[curr.id].y = curr.y;
      }
    }
  }

  // Prevent FB/WB from overlapping the nearest CB laterally (minimum 6.4 units)
  for (const fb of fbNodes) {
    for (const cb of cbNodes) {
      const distX = Math.abs(fb.u - cb.u);
      const distY = Math.abs(fb.y - cb.y);
      if (distX < 8.5 && distY < 6.4) {
        const pushSign = fb.y >= cb.y ? 1 : -1;
        fb.y = Math.max(4.5, Math.min(pitchH - 4.5, cb.y + pushSign * 6.4));
        positions[fb.id].y = fb.y;
      }
    }
  }
}
