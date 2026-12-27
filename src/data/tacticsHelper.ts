import { Club, FormationName, ManagerProfile, Player, Position, TeamTactics } from '../types/game';
import { FORMATION_TEMPLATES, getPositionFitOvr } from '../engine/tacticsEngine';
import { normalizePlayerNameKey } from '../engine/dataValidator';
import { CLUB_PREFERRED_STARTERS_2026, getClubTacticalProfile } from './tacticalProfiles2026';
import { getInstructionAnchorSliders, syncInstructionsFromSliders } from '../engine/tacticsSliders';

const DEF_POSITIONS: Position[] = ['CB', 'LB', 'RB', 'LWB', 'RWB'];
const MID_POSITIONS: Position[] = ['CDM', 'CM', 'CAM', 'LM', 'RM'];
const FWD_POSITIONS: Position[] = ['ST', 'CF', 'LW', 'RW'];

const SLOT_SCARCITY_ORDER: Record<Position, number> = {
  GK: 0,
  ST: 1,
  CF: 2,
  LB: 3,
  LWB: 3,
  RB: 4,
  RWB: 4,
  LW: 5,
  LM: 5,
  RW: 6,
  RM: 6,
  CDM: 7,
  CAM: 8,
  CM: 9,
  CB: 10
};

function isPlayerUnavailable(p: Player): boolean {
  return Boolean(
    p.isRetired ||
    p.injuryStatus === 'INJURED' ||
    p.injury?.isInjured ||
    p.suspension?.isSuspended
  );
}

function getAvailabilityScoreDelta(p: Player): number {
  let delta = 0;
  if (p.isRetired) delta -= 120;
  if (p.injuryStatus === 'INJURED' || p.injury?.isInjured) delta -= 48;
  if (p.suspension?.isSuspended) delta -= 48;
  const fatigue = Math.max(0, Math.min(100, p.fatigue ?? 0));
  const currSta = Math.max(0, 100 - fatigue);
  if (currSta < 80) {
    delta -= (80 - currSta) * 0.6;
  }
  if (currSta < 74) {
    delta -= (74 - currSta) * 1.4;
  }
  if (currSta < 66) {
    delta -= 10 + (66 - currSta) * 1.8;
  }
  return delta;
}

export function getDefaultTacticsForClub(club: Club, players: Record<string, Player>): TeamTactics {
  const clubPlayers = (club.playerIds || []).map(id => players[id]).filter(Boolean);

  const requestedFormation = club.currentFormation || '4-3-3';
  const formation: FormationName = FORMATION_TEMPLATES[requestedFormation] ? requestedFormation : '4-3-3';
  const template = FORMATION_TEMPLATES[formation];

  const preferredTokens = (CLUB_PREFERRED_STARTERS_2026[club.id] || []).map(normalizePlayerNameKey).filter(Boolean);
  const preferredBonusById = new Map<string, number>();
  clubPlayers.forEach(p => {
    const pKey = normalizePlayerNameKey(p.name);
    const matchIdx = preferredTokens.findIndex(tok => pKey === tok || (tok.length >= 5 && pKey.includes(tok)));
    if (matchIdx !== -1) {
      preferredBonusById.set(p.id, 3.6 - matchIdx * 0.08);
    }
  });

  const availDeltaById = new Map<string, number>();
  const getCachedAvailDelta = (p: Player): number => {
    let v = availDeltaById.get(p.id);
    if (v === undefined) {
      v = getAvailabilityScoreDelta(p);
      availDeltaById.set(p.id, v);
    }
    return v;
  };

  const sortedAll = [...clubPlayers].sort((a, b) => {
    const scoreA = a.ovr + getCachedAvailDelta(a) + (preferredBonusById.get(a.id) || 0);
    const scoreB = b.ovr + getCachedAvailDelta(b) + (preferredBonusById.get(b.id) || 0);
    return scoreB - scoreA || a.id.localeCompare(b.id);
  });

  const gks = sortedAll.filter(p => p.position === 'GK');
  const outfield = sortedAll.filter(p => p.position !== 'GK');

  const slotScoreCache = new Map<string, number>();

  // Slot scoring helper for outfield candidates
  const scoreOutfieldSlot = (p: Player, slotPos: Position, pitchX: number): number => {
    if (p.position === 'GK' && outfield.length >= 10) return -500;
    const isLeftLane = ['LB', 'LWB', 'LM', 'LW'].includes(slotPos) || (slotPos === 'CB' && pitchX < 44);
    const isRightLane = ['RB', 'RWB', 'RM', 'RW'].includes(slotPos) || (slotPos === 'CB' && pitchX > 56);
    const laneKey = isLeftLane ? 'L' : isRightLane ? 'R' : 'C';
    const cacheKey = `${p.id}_${slotPos}_${laneKey}`;
    const cached = slotScoreCache.get(cacheKey);
    if (cached !== undefined) return cached;

    const fit = getPositionFitOvr(p, slotPos);
    let score = fit.effectiveOvr;

    const isDirectPair =
      (p.position === 'CF' && slotPos === 'ST') ||
      (p.position === 'ST' && slotPos === 'CF') ||
      (p.position === 'LWB' && slotPos === 'LB') ||
      (p.position === 'LB' && slotPos === 'LWB') ||
      (p.position === 'RWB' && slotPos === 'RB') ||
      (p.position === 'RB' && slotPos === 'RWB');
    const isCmCdmPair =
      (p.position === 'CM' && slotPos === 'CDM') ||
      (p.position === 'CDM' && slotPos === 'CM');
    const isSameBandAlt =
      (p.position === 'CM' && slotPos === 'CAM') ||
      (p.position === 'CAM' && slotPos === 'CM') ||
      (['LW', 'LM', 'RW', 'RM'].includes(p.position) && ['LW', 'LM', 'RW', 'RM'].includes(slotPos));
    const isAltMatch = Boolean(
      p.altPositions?.includes(slotPos) ||
      p.secondaryPositions?.includes(slotPos) ||
      p.preferredPositions?.includes(slotPos)
    );

    if (p.position === slotPos) {
      score += 8.5;
    } else if (isDirectPair) {
      score += 7.0;
    } else if (isCmCdmPair && isAltMatch) {
      score += 5.0;
    } else if (isCmCdmPair) {
      score += 3.2;
    } else if (isSameBandAlt && isAltMatch) {
      score += 2.6;
    } else if (isAltMatch) {
      // Cross-line altPositions (e.g. CB->RB/CDM, LW/CAM->ST) are secondary cover, not primary starters over natural specialists
      score -= 1.5;
    } else {
      // Non-natural fallback penalty so specialists beat out-of-position higher OVR stars
      score -= 6.0;
    }

    // Footedness fit on wide roles & left/right CB pairings
    if (isLeftLane) {
      if (p.preferredFoot === '左') score += 1.25;
      else if (p.preferredFoot === '両足') score += 0.7;
    } else if (isRightLane) {
      if (p.preferredFoot === '右') score += 0.85;
      else if (p.preferredFoot === '両足') score += 0.7;
    }

    score += preferredBonusById.get(p.id) || 0;
    score += getCachedAvailDelta(p);
    slotScoreCache.set(cacheKey, score);
    return score;
  };

  // Pick starter GK (index of GK slot in template, normally 0)
  const gkSlotIdx = Math.max(0, template.findIndex(s => s.position === 'GK'));
  const starterGk = gks[0] || sortedAll[0];
  const benchGk = gks.find(p => p.id !== starterGk?.id);
  const reserveGks = gks.filter(p => p.id !== starterGk?.id && p.id !== benchGk?.id);

  // Assign outfield slots using scarcity order + local pairwise/replacement optimization
  const assignedStarterPlayers: Array<Player | undefined> = new Array(template.length).fill(undefined);
  const pickedIds = new Set<string>();

  if (starterGk) {
    assignedStarterPlayers[gkSlotIdx] = starterGk;
    pickedIds.add(starterGk.id);
  }

  const outfieldSlotIndices = template
    .map((slot, idx) => ({ slot, idx }))
    .filter(entry => entry.idx !== gkSlotIdx)
    .sort((a, b) => (SLOT_SCARCITY_ORDER[a.slot.position] ?? 10) - (SLOT_SCARCITY_ORDER[b.slot.position] ?? 10));

  const candidatePool = outfield.length >= outfieldSlotIndices.length ? outfield : sortedAll;

  for (const { slot, idx } of outfieldSlotIndices) {
    let bestPlayer: Player | undefined;
    let bestScore = -Infinity;
    for (const cand of candidatePool) {
      if (pickedIds.has(cand.id)) continue;
      const sc = scoreOutfieldSlot(cand, slot.position, slot.pitchX);
      if (sc > bestScore) {
        bestScore = sc;
        bestPlayer = cand;
      }
    }
    if (bestPlayer) {
      assignedStarterPlayers[idx] = bestPlayer;
      pickedIds.add(bestPlayer.id);
    }
  }

  // Pairwise & bench swap optimization passes to maximize total XI tactical fit
  for (let pass = 0; pass < 4; pass++) {
    let improved = false;
    for (let i = 0; i < outfieldSlotIndices.length; i++) {
      const idxA = outfieldSlotIndices[i].idx;
      const slotA = template[idxA];

      for (let j = i + 1; j < outfieldSlotIndices.length; j++) {
        const idxB = outfieldSlotIndices[j].idx;
        const slotB = template[idxB];
        const pA = assignedStarterPlayers[idxA];
        const pB = assignedStarterPlayers[idxB];
        if (!pA || !pB || pA.id === pB.id) continue;

        const curr = scoreOutfieldSlot(pA, slotA.position, slotA.pitchX) + scoreOutfieldSlot(pB, slotB.position, slotB.pitchX);
        const swapped = scoreOutfieldSlot(pB, slotA.position, slotA.pitchX) + scoreOutfieldSlot(pA, slotB.position, slotB.pitchX);
        if (swapped > curr + 0.05) {
          assignedStarterPlayers[idxA] = pB;
          assignedStarterPlayers[idxB] = pA;
          improved = true;
        }
      }

      const currPlayerA = assignedStarterPlayers[idxA];
      if (!currPlayerA) continue;
      const currScoreA = scoreOutfieldSlot(currPlayerA, slotA.position, slotA.pitchX);
      for (const benchCand of candidatePool) {
        if (pickedIds.has(benchCand.id)) continue;
        const candScore = scoreOutfieldSlot(benchCand, slotA.position, slotA.pitchX);
        if (candScore > currScoreA + 0.05) {
          pickedIds.delete(currPlayerA.id);
          assignedStarterPlayers[idxA] = benchCand;
          pickedIds.add(benchCand.id);
          improved = true;
          break;
        }
      }
    }
    if (!improved) break;
  }

  const starters = template.map((slot, idx) => {
    const p = assignedStarterPlayers[idx] || sortedAll.find(cand => !pickedIds.has(cand.id)) || sortedAll[0];
    if (p) pickedIds.add(p.id);
    return {
      playerId: p?.id || '',
      position: slot.position,
      pitchX: slot.pitchX,
      pitchY: slot.pitchY
    };
  });

  // Balanced 9-player Bench: 1 Backup GK + balanced DF / MF / FW coverage
  const remainingOutfield = outfield
    .filter(p => !pickedIds.has(p.id))
    .sort((a, b) => (b.ovr + getAvailabilityScoreDelta(b)) - (a.ovr + getAvailabilityScoreDelta(a)));

  const benchIds: string[] = [];
  const benchSet = new Set<string>();
  const addToBench = (p: Player | undefined) => {
    if (!p || pickedIds.has(p.id) || benchSet.has(p.id) || benchIds.length >= 9) return;
    benchIds.push(p.id);
    benchSet.add(p.id);
  };

  if (benchGk && !isPlayerUnavailable(benchGk)) {
    addToBench(benchGk);
  } else {
    const healthyBackupGk = gks.find(g => g.id !== starterGk?.id && !isPlayerUnavailable(g));
    addToBench(healthyBackupGk || benchGk);
  }

  // Quota-based outfield bench fill (3 DF, 3 MF, 2 FW)
  remainingOutfield.filter(p => DEF_POSITIONS.includes(p.position)).slice(0, 3).forEach(addToBench);
  remainingOutfield.filter(p => MID_POSITIONS.includes(p.position)).slice(0, 3).forEach(addToBench);
  remainingOutfield.filter(p => FWD_POSITIONS.includes(p.position)).slice(0, 2).forEach(addToBench);

  for (const op of remainingOutfield) {
    if (benchIds.length >= 9) break;
    addToBench(op);
  }

  // Reserves: Reserve GKs + remaining outfielders
  const reserveIds: string[] = [];
  gks.forEach(gk => {
    if (!pickedIds.has(gk.id) && !benchSet.has(gk.id)) {
      reserveIds.push(gk.id);
    }
  });
  remainingOutfield.forEach(op => {
    if (!benchSet.has(op.id)) {
      reserveIds.push(op.id);
    }
  });

  // Realistic role assignments from chosen starters
  const starterPlayersList = starters
    .map(s => ({ s, p: players[s.playerId] }))
    .filter((item): item is { s: typeof starters[number]; p: Player } => Boolean(item.p));

  const outfieldStarters = starterPlayersList.filter(item => item.s.position !== 'GK');
  const captainPool = outfieldStarters.length > 0 ? outfieldStarters : starterPlayersList;
  const captain = [...captainPool].sort((a, b) => {
    const aScore = a.p.ovr + (a.p.age >= 27 ? 6 : a.p.age >= 24 ? 3 : 0) + (['CB', 'CDM', 'CM', 'CAM'].includes(a.p.position) ? 2 : 0);
    const bScore = b.p.ovr + (b.p.age >= 27 ? 6 : b.p.age >= 24 ? 3 : 0) + (['CB', 'CDM', 'CM', 'CAM'].includes(b.p.position) ? 2 : 0);
    return bScore - aScore;
  })[0]?.p;

  const pkTaker = [...captainPool].sort((a, b) => {
    const aScore = (a.p.shooting || a.p.ovr) * 0.65 + a.p.ovr * 0.35 + (FWD_POSITIONS.includes(a.p.position) || a.p.position === 'CAM' ? 4 : 0);
    const bScore = (b.p.shooting || b.p.ovr) * 0.65 + b.p.ovr * 0.35 + (FWD_POSITIONS.includes(b.p.position) || b.p.position === 'CAM' ? 4 : 0);
    return bScore - aScore;
  })[0]?.p;

  const fkTaker = [...captainPool].sort((a, b) => {
    const aScore = (a.p.passing || a.p.ovr) * 0.45 + (a.p.shooting || a.p.ovr) * 0.45 + (a.p.dribbling || a.p.ovr) * 0.1;
    const bScore = (b.p.passing || b.p.ovr) * 0.45 + (b.p.shooting || b.p.ovr) * 0.45 + (b.p.dribbling || b.p.ovr) * 0.1;
    return bScore - aScore;
  })[0]?.p;

  const ckTaker = [...captainPool].sort((a, b) => {
    const aScore = (a.p.passing || a.p.ovr) * 0.65 + (a.p.dribbling || a.p.ovr) * 0.35;
    const bScore = (b.p.passing || b.p.ovr) * 0.65 + (b.p.dribbling || b.p.ovr) * 0.35;
    return bScore - aScore;
  })[0]?.p;

  const defaultInstructions = getClubTacticalProfile(club);
  return {
    formation,
    lineup: {
      starters,
      bench: benchIds,
      reserves: reserveIds
    },
    instructions: defaultInstructions,
    sliders: getInstructionAnchorSliders(defaultInstructions),
    roles: {
      captainId: captain?.id || starters[0]?.playerId,
      penaltyTakerId: pkTaker?.id || starters[starters.length - 1]?.playerId,
      freeKickTakerId: fkTaker?.id || pkTaker?.id || starters[0]?.playerId,
      cornerTakerId: ckTaker?.id || fkTaker?.id || starters[0]?.playerId
    }
  };
}

export function getPhilosophyAlignedTacticsForClub(
  club: Club,
  players: Record<string, Player>,
  manager?: ManagerProfile
): TeamTactics {
  const clubProfile = getClubTacticalProfile(club);
  if (!manager) {
    const base = getDefaultTacticsForClub(club, players);
    return {
      ...base,
      philosophyAligned: true,
      isCustomTactics: false,
      philosophyTag: club.name ? `${club.name} 標準哲学` : '標準戦術',
    };
  }

  let preferredFormation: FormationName = club.currentFormation || '4-3-3';
  const instructions: TeamTactics['instructions'] = { ...clubProfile };

  switch (manager.tacticalType) {
    case 'ゲーゲンプレス':
      preferredFormation = '4-2-3-1';
      instructions.attackingStyle = 'ダイレクト・カウンター';
      instructions.defensiveStyle = 'ゲーゲンプレス';
      instructions.pressIntensity = '非常に激しい';
      instructions.defensiveLine = 'ハイライン';
      instructions.tempo = '高速テンポ';
      instructions.counterUrgency = 'ボール奪取時即カウンター';
      break;
    case 'ティキタカ（ポゼッション）':
      preferredFormation = '4-3-3';
      instructions.attackingStyle = 'ティキタカ・超近距離パス回し';
      instructions.defensiveStyle = 'ハイプレス';
      instructions.pressIntensity = '相手CB・GK限定猛プレス';
      instructions.defensiveLine = 'ハイライン';
      instructions.tempo = '緩急コントロール・ゲーム支配';
      instructions.counterUrgency = '一度落ち着いて組み立て';
      break;
    case 'ポゼッション主導':
      preferredFormation = '4-3-3 Holding';
      instructions.attackingStyle = 'ポジショナルプレー・ハーフスペース攻略';
      instructions.defensiveStyle = 'ミドルブロック';
      instructions.pressIntensity = '標準的';
      instructions.defensiveLine = 'ハイライン';
      instructions.tempo = 'じっくりビルドアップ';
      instructions.counterUrgency = '一度落ち着いて組み立て';
      break;
    case '堅守速攻（カウンター）':
      preferredFormation = '4-4-2';
      instructions.attackingStyle = 'ダイレクト・カウンター';
      instructions.defensiveStyle = 'ローブロック・堅守';
      instructions.pressIntensity = '自陣引き気味';
      instructions.defensiveLine = 'ディープライン';
      instructions.tempo = '標準';
      instructions.counterUrgency = 'ボール奪取時即カウンター';
      break;
    case 'ダイレクト・カウンター':
      preferredFormation = '4-2-4';
      instructions.attackingStyle = 'ダイレクト・カウンター';
      instructions.defensiveStyle = 'ミドルブロック';
      instructions.pressIntensity = '標準的';
      instructions.defensiveLine = '標準';
      instructions.tempo = '高速テンポ';
      instructions.counterUrgency = 'サイド高速展開カウンター';
      break;
    case 'ハイブリッドプレッシング':
      preferredFormation = '4-2-3-1';
      instructions.attackingStyle = '中央突破';
      instructions.defensiveStyle = 'サイド誘導トラップ';
      instructions.pressIntensity = 'セカンドボール回収特化';
      instructions.defensiveLine = '可変ディフェンスライン';
      instructions.tempo = '緩急コントロール・ゲーム支配';
      instructions.counterUrgency = 'サイド高速展開カウンター';
      break;
    case '5バック低重心守備':
      preferredFormation = '5-3-2';
      instructions.attackingStyle = 'ロングボール・ターゲットマン';
      instructions.defensiveStyle = 'カテナチオ・中央完全封鎖';
      instructions.pressIntensity = '自陣引き気味';
      instructions.defensiveLine = 'ディープライン';
      instructions.tempo = 'じっくりビルドアップ';
      instructions.counterUrgency = 'ボール奪取時即カウンター';
      break;
    case 'トータルフットボール':
      preferredFormation = '3-4-3';
      instructions.attackingStyle = 'ポジショナルプレー・ハーフスペース攻略';
      instructions.defensiveStyle = 'オールコート・マンツーマン';
      instructions.pressIntensity = '非常に激しい';
      instructions.defensiveLine = '超ハイライン・オフサイドトラップ特化';
      instructions.tempo = '電光石火・超ハイテンポ';
      instructions.counterUrgency = 'ボール奪取時即カウンター';
      break;
  }

  // Specialty fine-tuning
  if (manager.specialty === '攻撃戦術' && instructions.pressIntensity === '自陣引き気味') {
    instructions.pressIntensity = '標準的';
  } else if (manager.specialty === '守備構築' && instructions.defensiveLine === '超ハイライン・オフサイドトラップ特化') {
    instructions.defensiveLine = '標準';
  }

  const resolvedFormation: FormationName = FORMATION_TEMPLATES[preferredFormation]
    ? preferredFormation
    : (club.currentFormation && FORMATION_TEMPLATES[club.currentFormation] ? club.currentFormation : '4-3-3');

  const alignedClub: Club = {
    ...club,
    currentFormation: resolvedFormation,
  };
  const baseTactics = getDefaultTacticsForClub(alignedClub, players);
  const managerSliders = manager.tacticalSliders
    ? { ...manager.tacticalSliders }
    : getInstructionAnchorSliders(instructions);
  const finalInstructions = manager.tacticalSliders
    ? syncInstructionsFromSliders(managerSliders, instructions)
    : instructions;

  return {
    ...baseTactics,
    formation: resolvedFormation,
    instructions: finalInstructions,
    sliders: managerSliders,
    philosophyAligned: true,
    isCustomTactics: false,
    philosophyTag: `${manager.tacticalType} (${manager.style})`,
  };
}

export interface PreferredFormationBonusResult {
  isMatch: boolean;
  preferredFormation: FormationName | null;
  bonusMult: number;
  bonusPct: number;
  labelJa: string;
  labelEn: string;
  labelEs: string;
}

/**
 * Returns the subtle aptitude bonus granted when the active formation
 * matches the manager's preferredFormation (flavor & familiarity bonus,
 * never overriding the club's initial formation on appointment).
 */
export function getPreferredFormationBonus(
  activeFormation: string | undefined,
  preferredFormation: string | undefined
): PreferredFormationBonusResult {
  const pref = preferredFormation && FORMATION_TEMPLATES[preferredFormation as FormationName]
    ? (preferredFormation as FormationName)
    : null;
  const isMatch = Boolean(pref && activeFormation && activeFormation === pref);
  return {
    isMatch,
    preferredFormation: pref,
    bonusMult: isMatch ? 1.02 : 1.0,
    bonusPct: isMatch ? 2 : 0,
    labelJa: isMatch ? `得意フォメ適性 +2%` : pref ? `得意フォメ: ${pref}` : '',
    labelEn: isMatch ? `Preferred Formation +2%` : pref ? `Preferred: ${pref}` : '',
    labelEs: isMatch ? `Formación preferida +2%` : pref ? `Preferida: ${pref}` : ''
  };
}


