import { Player, Position } from '../types/game';
import {
  calculatePlayerPositionProficiency,
  getPositionGroup,
} from '../data/playerPositionsHelper';

export interface PositionProficiencyGrowthResult {
  player: Player;
  improved: boolean;
  position: Position;
  previousValue: number;
  newValue: number;
  unlockedAltPosition: boolean;
}

const ADJACENT_POSITIONS: Record<Position, Position[]> = {
  GK: [],
  CB: ['CDM', 'LB', 'RB'],
  LB: ['LWB', 'CB', 'LM', 'RB'],
  RB: ['RWB', 'CB', 'RM', 'LB'],
  LWB: ['LB', 'LM', 'LW', 'RWB'],
  RWB: ['RB', 'RM', 'RW', 'LWB'],
  CDM: ['CM', 'CB'],
  CM: ['CDM', 'CAM', 'LM', 'RM'],
  CAM: ['CM', 'CF', 'LW', 'RW'],
  LM: ['LW', 'LWB', 'CM', 'RM'],
  RM: ['RW', 'RWB', 'CM', 'LM'],
  LW: ['LM', 'RW', 'CF', 'ST', 'CAM'],
  RW: ['RM', 'LW', 'CF', 'ST', 'CAM'],
  CF: ['ST', 'CAM', 'LW', 'RW'],
  ST: ['CF', 'LW', 'RW'],
};

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

/**
 * Computes realistic maximum achievable secondary proficiency ceiling for a player in targetPos.
 * Prevents absurd universal 100% mastery across unrelated lines (e.g., ST at CB or outfield at GK).
 */
export function getSecondaryProficiencyCeiling(player: Player, targetPos: Position): number {
  if (player.position === targetPos) return 1.0;

  // Special explicit database guard (e.g. Shintaro Nago CM cap)
  if (player.id === 'j_kashima_nago' && targetPos === 'CM') {
    return 0.92;
  }

  // Never allow outfield players to master GK or vice versa
  if (player.position === 'GK' || targetPos === 'GK') {
    return 0.25;
  }

  const naturalGroup = getPositionGroup(player.position);
  const targetGroup = getPositionGroup(targetPos);
  const isAdjacent = (ADJACENT_POSITIONS[player.position] || []).includes(targetPos);
  const alreadyAlt = (player.altPositions || []).includes(targetPos);

  let ceiling = 0.72;
  if (alreadyAlt) {
    ceiling = 0.98;
  } else if (isAdjacent) {
    ceiling = 0.96;
  } else if (naturalGroup === targetGroup) {
    ceiling = 0.94;
  } else if (
    (naturalGroup === 'MF' && (targetGroup === 'FW' || targetGroup === 'DF')) ||
    ((naturalGroup === 'FW' || naturalGroup === 'DF') && targetGroup === 'MF')
  ) {
    ceiling = 0.88;
  } else {
    // Opposite line (DF <-> FW)
    ceiling = 0.72;
  }

  // Attribute compatibility bonus/penalty
  if (targetPos === 'ST' || targetPos === 'CF') {
    if (player.shooting >= 75) ceiling += 0.02;
    if (player.shooting < 60) ceiling -= 0.05;
  } else if (targetPos === 'LW' || targetPos === 'RW' || targetPos === 'LWB' || targetPos === 'RWB') {
    if (player.pace >= 78 && player.dribbling >= 75) ceiling += 0.02;
    if (player.pace < 65) ceiling -= 0.04;
  } else if (targetPos === 'CB' || targetPos === 'CDM') {
    if (player.defending >= 75 && player.physical >= 72) ceiling += 0.02;
    if (player.defending < 55) ceiling -= 0.06;
  } else if (targetPos === 'CM' || targetPos === 'CAM') {
    if (player.passing >= 76) ceiling += 0.02;
    if (player.passing < 62) ceiling -= 0.04;
  }

  // Veterans age 32+ adapt slightly less completely to brand-new roles
  if (player.age >= 33 && !alreadyAlt) {
    ceiling -= 0.03;
  }

  return Math.round(clamp(ceiling, 0.25, 0.99) * 1000) / 1000;
}

/**
 * Updates position proficiency gradually when a player plays outside their natural position.
 * Keeps natural primary position intact at 1.0 and persists growth into player.positionProficiency.
 */
export function applyMatchPositionProficiencyGrowth(
  player: Player,
  playedPosition: Position | undefined,
  minutesPlayed: number,
  rating: number | null,
  trainingFocus?: string,
): PositionProficiencyGrowthResult {
  if (!playedPosition || playedPosition === player.position || minutesPlayed < 15) {
    const cur = playedPosition ? calculatePlayerPositionProficiency(player, playedPosition) : 1.0;
    return {
      player,
      improved: false,
      position: playedPosition || player.position,
      previousValue: cur,
      newValue: cur,
      unlockedAltPosition: false,
    };
  }

  if (player.position === 'GK' || playedPosition === 'GK') {
    const cur = calculatePlayerPositionProficiency(player, playedPosition);
    return {
      player,
      improved: false,
      position: playedPosition,
      previousValue: cur,
      newValue: cur,
      unlockedAltPosition: false,
    };
  }

  const currentProf = calculatePlayerPositionProficiency(player, playedPosition);
  const ceiling = getSecondaryProficiencyCeiling(player, playedPosition);
  if (currentProf >= ceiling) {
    return {
      player,
      improved: false,
      position: playedPosition,
      previousValue: currentProf,
      newValue: currentProf,
      unlockedAltPosition: false,
    };
  }

  // Compute gradual realistic growth step
  const minuteFactor = clamp(minutesPlayed / 90, 0.2, 1.0);
  const perfFactor =
    rating === null
      ? 0.9
      : rating >= 7.6
        ? 1.45
        : rating >= 7.0
          ? 1.2
          : rating >= 6.4
            ? 1.0
            : 0.7;
  const ageFactor = player.age <= 22 ? 1.35 : player.age <= 27 ? 1.08 : player.age <= 31 ? 0.85 : 0.62;
  const focusFactor =
    trainingFocus === '若手重点育成' || trainingFocus === 'バランス総合'
      ? 1.15
      : 1.0;

  // Diminishing returns near high mastery (0.94+)
  const diminishing =
    currentProf >= 0.95 ? 0.28 : currentProf >= 0.9 ? 0.45 : currentProf >= 0.82 ? 0.72 : 1.0;

  // Raw step (~0.008 - 0.028 per 90 mins depending on fit/age/perf)
  const baseStep = 0.014 * minuteFactor * perfFactor * ageFactor * focusFactor * diminishing;
  const nextProf = Math.min(ceiling, Math.round((currentProf + baseStep) * 1000) / 1000);

  if (nextProf <= currentProf) {
    return {
      player,
      improved: false,
      position: playedPosition,
      previousValue: currentProf,
      newValue: currentProf,
      unlockedAltPosition: false,
    };
  }

  const nextProficiencyMap: Partial<Record<Position, number>> = {
    ...(player.positionProficiency || {}),
    [player.position]: 1.0,
    [playedPosition]: nextProf,
  };

  const prevProgress = player.positionProficiencyProgress?.[playedPosition] || 0;
  const nextProgressMap: Partial<Record<Position, number>> = {
    ...(player.positionProficiencyProgress || {}),
    [playedPosition]: Math.min(100, Math.round((prevProgress + baseStep * 400) * 10) / 10),
  };

  let nextAltPositions = [...(player.altPositions || [])];
  let unlockedAltPosition = false;
  if (nextProf >= 0.82 && !nextAltPositions.includes(playedPosition)) {
    nextAltPositions.push(playedPosition);
    unlockedAltPosition = true;
  }

  const updatedPlayer: Player = {
    ...player,
    positionProficiency: nextProficiencyMap,
    positionProficiencyProgress: nextProgressMap,
    altPositions: nextAltPositions,
  };

  return {
    player: updatedPlayer,
    improved: true,
    position: playedPosition,
    previousValue: currentProf,
    newValue: nextProf,
    unlockedAltPosition,
  };
}
