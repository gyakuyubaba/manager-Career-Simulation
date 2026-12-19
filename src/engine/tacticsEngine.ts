import { Position, FormationName, TeamTactics, Player, FreeCustomPositionCoord, AutoPlacementMode } from '../types/game';
import { isPlayerSuspendedForCompetition } from './matchEngine';
import { isType2PlayerUnavailableOnDate } from './scoutEngine';

export interface FormationSlot {
  position: Position;
  pitchX: number; // 0 (left) to 100 (right)
  pitchY: number; // 0 (attack) to 100 (defense/GK)
}

// Coordinate system: X: 0-100 (horizontal), Y: 0 (opponent goal) - 90 (defense) - 95 (GK)
export const FORMATION_TEMPLATES: Record<FormationName, FormationSlot[]> = {
  '4-3-3': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CDM', pitchX: 50, pitchY: 60 },
    { position: 'CM', pitchX: 68, pitchY: 48 },
    { position: 'CM', pitchX: 32, pitchY: 48 },
    { position: 'RW', pitchX: 82, pitchY: 22 },
    { position: 'ST', pitchX: 50, pitchY: 16 },
    { position: 'LW', pitchX: 18, pitchY: 22 }
  ],
  '4-3-3 Holding': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CDM', pitchX: 62, pitchY: 62 },
    { position: 'CDM', pitchX: 38, pitchY: 62 },
    { position: 'CAM', pitchX: 50, pitchY: 40 },
    { position: 'RW', pitchX: 82, pitchY: 22 },
    { position: 'ST', pitchX: 50, pitchY: 16 },
    { position: 'LW', pitchX: 18, pitchY: 22 }
  ],
  '4-3-3 Defensive': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CDM', pitchX: 64, pitchY: 66 },
    { position: 'CDM', pitchX: 50, pitchY: 62 },
    { position: 'CDM', pitchX: 36, pitchY: 66 },
    { position: 'RW', pitchX: 82, pitchY: 24 },
    { position: 'ST', pitchX: 50, pitchY: 16 },
    { position: 'LW', pitchX: 18, pitchY: 24 }
  ],
  '4-3-3 Attacking': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CM', pitchX: 50, pitchY: 58 },
    { position: 'CAM', pitchX: 66, pitchY: 40 },
    { position: 'CAM', pitchX: 34, pitchY: 40 },
    { position: 'RW', pitchX: 84, pitchY: 20 },
    { position: 'ST', pitchX: 50, pitchY: 15 },
    { position: 'LW', pitchX: 16, pitchY: 20 }
  ],
  '4-1-2-3': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CDM', pitchX: 50, pitchY: 64 },
    { position: 'CM', pitchX: 65, pitchY: 48 },
    { position: 'CM', pitchX: 35, pitchY: 48 },
    { position: 'RW', pitchX: 82, pitchY: 22 },
    { position: 'ST', pitchX: 50, pitchY: 16 },
    { position: 'LW', pitchX: 18, pitchY: 22 }
  ],
  '4-2-4': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CM', pitchX: 62, pitchY: 54 },
    { position: 'CM', pitchX: 38, pitchY: 54 },
    { position: 'RW', pitchX: 86, pitchY: 22 },
    { position: 'ST', pitchX: 60, pitchY: 16 },
    { position: 'ST', pitchX: 40, pitchY: 16 },
    { position: 'LW', pitchX: 14, pitchY: 22 }
  ],
  '4-2-3-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CDM', pitchX: 62, pitchY: 62 },
    { position: 'CDM', pitchX: 38, pitchY: 62 },
    { position: 'CAM', pitchX: 50, pitchY: 38 },
    { position: 'RW', pitchX: 82, pitchY: 34 },
    { position: 'LW', pitchX: 18, pitchY: 34 },
    { position: 'ST', pitchX: 50, pitchY: 16 }
  ],
  '4-4-2': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'RM', pitchX: 84, pitchY: 48 },
    { position: 'CM', pitchX: 62, pitchY: 52 },
    { position: 'CM', pitchX: 38, pitchY: 52 },
    { position: 'LM', pitchX: 16, pitchY: 48 },
    { position: 'ST', pitchX: 60, pitchY: 18 },
    { position: 'ST', pitchX: 40, pitchY: 18 }
  ],
  '4-4-1-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'RM', pitchX: 84, pitchY: 48 },
    { position: 'CM', pitchX: 62, pitchY: 54 },
    { position: 'CM', pitchX: 38, pitchY: 54 },
    { position: 'LM', pitchX: 16, pitchY: 48 },
    { position: 'CAM', pitchX: 50, pitchY: 34 },
    { position: 'ST', pitchX: 50, pitchY: 16 }
  ],
  '4-1-4-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CDM', pitchX: 50, pitchY: 64 },
    { position: 'RM', pitchX: 84, pitchY: 42 },
    { position: 'CM', pitchX: 62, pitchY: 46 },
    { position: 'CM', pitchX: 38, pitchY: 46 },
    { position: 'LM', pitchX: 16, pitchY: 42 },
    { position: 'ST', pitchX: 50, pitchY: 16 }
  ],
  '4-1-3-2': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CDM', pitchX: 50, pitchY: 64 },
    { position: 'RM', pitchX: 84, pitchY: 44 },
    { position: 'CAM', pitchX: 50, pitchY: 40 },
    { position: 'LM', pitchX: 16, pitchY: 44 },
    { position: 'ST', pitchX: 60, pitchY: 18 },
    { position: 'ST', pitchX: 40, pitchY: 18 }
  ],
  '4-5-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CDM', pitchX: 50, pitchY: 66 },
    { position: 'RM', pitchX: 86, pitchY: 46 },
    { position: 'CM', pitchX: 64, pitchY: 50 },
    { position: 'CM', pitchX: 36, pitchY: 50 },
    { position: 'LM', pitchX: 14, pitchY: 46 },
    { position: 'ST', pitchX: 50, pitchY: 18 }
  ],
  '4-2-2-2': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CDM', pitchX: 62, pitchY: 62 },
    { position: 'CDM', pitchX: 38, pitchY: 62 },
    { position: 'CAM', pitchX: 72, pitchY: 38 },
    { position: 'CAM', pitchX: 28, pitchY: 38 },
    { position: 'ST', pitchX: 60, pitchY: 18 },
    { position: 'ST', pitchX: 40, pitchY: 18 }
  ],
  '4-3-1-2': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CM', pitchX: 70, pitchY: 56 },
    { position: 'CDM', pitchX: 50, pitchY: 62 },
    { position: 'CM', pitchX: 30, pitchY: 56 },
    { position: 'CAM', pitchX: 50, pitchY: 36 },
    { position: 'ST', pitchX: 60, pitchY: 18 },
    { position: 'ST', pitchX: 40, pitchY: 18 }
  ],
  '4-3-2-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CM', pitchX: 72, pitchY: 56 },
    { position: 'CDM', pitchX: 50, pitchY: 62 },
    { position: 'CM', pitchX: 28, pitchY: 56 },
    { position: 'CAM', pitchX: 62, pitchY: 35 },
    { position: 'CAM', pitchX: 38, pitchY: 35 },
    { position: 'ST', pitchX: 50, pitchY: 16 }
  ],
  '3-5-2': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 75 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'RWB', pitchX: 88, pitchY: 52 },
    { position: 'CDM', pitchX: 60, pitchY: 58 },
    { position: 'CDM', pitchX: 40, pitchY: 58 },
    { position: 'CAM', pitchX: 50, pitchY: 40 },
    { position: 'LWB', pitchX: 12, pitchY: 52 },
    { position: 'ST', pitchX: 60, pitchY: 18 },
    { position: 'ST', pitchX: 40, pitchY: 18 }
  ],
  '3-4-3': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 75 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'RM', pitchX: 88, pitchY: 50 },
    { position: 'CM', pitchX: 62, pitchY: 54 },
    { position: 'CM', pitchX: 38, pitchY: 54 },
    { position: 'LM', pitchX: 12, pitchY: 50 },
    { position: 'RW', pitchX: 80, pitchY: 22 },
    { position: 'ST', pitchX: 50, pitchY: 16 },
    { position: 'LW', pitchX: 20, pitchY: 22 }
  ],
  '3-4-2-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 75 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'RWB', pitchX: 88, pitchY: 50 },
    { position: 'CM', pitchX: 62, pitchY: 56 },
    { position: 'CM', pitchX: 38, pitchY: 56 },
    { position: 'LWB', pitchX: 12, pitchY: 50 },
    { position: 'CAM', pitchX: 64, pitchY: 34 },
    { position: 'CAM', pitchX: 36, pitchY: 34 },
    { position: 'ST', pitchX: 50, pitchY: 16 }
  ],
  '3-4-1-2': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 75 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'RM', pitchX: 88, pitchY: 50 },
    { position: 'CM', pitchX: 62, pitchY: 56 },
    { position: 'CM', pitchX: 38, pitchY: 56 },
    { position: 'LM', pitchX: 12, pitchY: 50 },
    { position: 'CAM', pitchX: 50, pitchY: 36 },
    { position: 'ST', pitchX: 60, pitchY: 18 },
    { position: 'ST', pitchX: 40, pitchY: 18 }
  ],
  '3-1-4-2': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 75 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'CDM', pitchX: 50, pitchY: 58 },
    { position: 'RM', pitchX: 88, pitchY: 46 },
    { position: 'CM', pitchX: 66, pitchY: 42 },
    { position: 'CM', pitchX: 34, pitchY: 42 },
    { position: 'LM', pitchX: 12, pitchY: 46 },
    { position: 'ST', pitchX: 60, pitchY: 18 },
    { position: 'ST', pitchX: 40, pitchY: 18 }
  ],
  '3-2-4-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 75 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'CDM', pitchX: 62, pitchY: 57 },
    { position: 'CDM', pitchX: 38, pitchY: 57 },
    { position: 'RM', pitchX: 88, pitchY: 40 },
    { position: 'CAM', pitchX: 64, pitchY: 36 },
    { position: 'CAM', pitchX: 36, pitchY: 36 },
    { position: 'LM', pitchX: 12, pitchY: 40 },
    { position: 'ST', pitchX: 50, pitchY: 16 }
  ],
  '3-3-3-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'CB', pitchX: 74, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 75 },
    { position: 'CB', pitchX: 26, pitchY: 74 },
    { position: 'RWB', pitchX: 86, pitchY: 56 },
    { position: 'CDM', pitchX: 50, pitchY: 58 },
    { position: 'LWB', pitchX: 14, pitchY: 56 },
    { position: 'RW', pitchX: 82, pitchY: 36 },
    { position: 'CAM', pitchX: 50, pitchY: 36 },
    { position: 'LW', pitchX: 18, pitchY: 36 },
    { position: 'ST', pitchX: 50, pitchY: 16 }
  ],
  '5-3-2': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RWB', pitchX: 88, pitchY: 66 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 76 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'LWB', pitchX: 12, pitchY: 66 },
    { position: 'CM', pitchX: 70, pitchY: 48 },
    { position: 'CDM', pitchX: 50, pitchY: 58 },
    { position: 'CM', pitchX: 30, pitchY: 48 },
    { position: 'ST', pitchX: 60, pitchY: 18 },
    { position: 'ST', pitchX: 40, pitchY: 18 }
  ],
  '5-4-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RWB', pitchX: 88, pitchY: 66 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 76 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'LWB', pitchX: 12, pitchY: 66 },
    { position: 'RM', pitchX: 84, pitchY: 46 },
    { position: 'CM', pitchX: 62, pitchY: 52 },
    { position: 'CM', pitchX: 38, pitchY: 52 },
    { position: 'LM', pitchX: 16, pitchY: 46 },
    { position: 'ST', pitchX: 50, pitchY: 18 }
  ],
  '5-2-3': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RWB', pitchX: 88, pitchY: 66 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 76 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'LWB', pitchX: 12, pitchY: 66 },
    { position: 'CM', pitchX: 62, pitchY: 52 },
    { position: 'CM', pitchX: 38, pitchY: 52 },
    { position: 'RW', pitchX: 80, pitchY: 24 },
    { position: 'ST', pitchX: 50, pitchY: 16 },
    { position: 'LW', pitchX: 20, pitchY: 24 }
  ],
  '5-2-2-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RWB', pitchX: 88, pitchY: 66 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 76 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'LWB', pitchX: 12, pitchY: 66 },
    { position: 'CM', pitchX: 62, pitchY: 54 },
    { position: 'CM', pitchX: 38, pitchY: 54 },
    { position: 'CAM', pitchX: 66, pitchY: 34 },
    { position: 'CAM', pitchX: 34, pitchY: 34 },
    { position: 'ST', pitchX: 50, pitchY: 16 }
  ],
  '5-3-1-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RWB', pitchX: 88, pitchY: 66 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 76 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'LWB', pitchX: 12, pitchY: 66 },
    { position: 'CM', pitchX: 70, pitchY: 50 },
    { position: 'CDM', pitchX: 50, pitchY: 58 },
    { position: 'CM', pitchX: 30, pitchY: 50 },
    { position: 'CAM', pitchX: 50, pitchY: 34 },
    { position: 'ST', pitchX: 50, pitchY: 16 }
  ],

  // =========================================================================
  // 【変則フォーメーション (Requirement 10: 各配置でピッチ座標が明確に異なる)】
  // =========================================================================
  '非対称4-3-3': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 86, pitchY: 74 },
    { position: 'CB', pitchX: 64, pitchY: 80 },
    { position: 'CB', pitchX: 38, pitchY: 80 },
    { position: 'LB', pitchX: 14, pitchY: 70 },
    { position: 'CDM', pitchX: 50, pitchY: 62 },
    { position: 'CM', pitchX: 66, pitchY: 54 },
    { position: 'CAM', pitchX: 34, pitchY: 42 },
    { position: 'RW', pitchX: 84, pitchY: 18 },
    { position: 'ST', pitchX: 48, pitchY: 16 },
    { position: 'LW', pitchX: 22, pitchY: 28 }
  ],

  '非対称4-2-3-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 86, pitchY: 78 },
    { position: 'CB', pitchX: 65, pitchY: 80 },
    { position: 'CB', pitchX: 38, pitchY: 80 },
    { position: 'LWB', pitchX: 14, pitchY: 62 },
    { position: 'CDM', pitchX: 62, pitchY: 64 },
    { position: 'CDM', pitchX: 40, pitchY: 60 },
    { position: 'CAM', pitchX: 52, pitchY: 38 },
    { position: 'RW', pitchX: 86, pitchY: 26 },
    { position: 'CAM', pitchX: 30, pitchY: 34 },
    { position: 'ST', pitchX: 50, pitchY: 16 }
  ],

  'ダイヤモンド型4-4-2': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CDM', pitchX: 50, pitchY: 65 },
    { position: 'CM', pitchX: 70, pitchY: 52 },
    { position: 'CM', pitchX: 30, pitchY: 52 },
    { position: 'CAM', pitchX: 50, pitchY: 36 },
    { position: 'ST', pitchX: 60, pitchY: 18 },
    { position: 'ST', pitchX: 40, pitchY: 18 }
  ],

  'フラット型4-5-1': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 78 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 78 },
    { position: 'RM', pitchX: 86, pitchY: 48 },
    { position: 'CM', pitchX: 68, pitchY: 50 },
    { position: 'CM', pitchX: 50, pitchY: 50 },
    { position: 'CM', pitchX: 32, pitchY: 50 },
    { position: 'LM', pitchX: 14, pitchY: 48 },
    { position: 'ST', pitchX: 50, pitchY: 18 }
  ],

  '2トップ＋トップ下型': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CM', pitchX: 70, pitchY: 54 },
    { position: 'CDM', pitchX: 50, pitchY: 62 },
    { position: 'CM', pitchX: 30, pitchY: 54 },
    { position: 'CAM', pitchX: 50, pitchY: 34 },
    { position: 'ST', pitchX: 58, pitchY: 16 },
    { position: 'ST', pitchX: 42, pitchY: 16 }
  ],

  '中央密集型': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'CB', pitchX: 70, pitchY: 73 },
    { position: 'CB', pitchX: 50, pitchY: 75 },
    { position: 'CB', pitchX: 30, pitchY: 73 },
    { position: 'RWB', pitchX: 88, pitchY: 54 },
    { position: 'LWB', pitchX: 12, pitchY: 54 },
    { position: 'CDM', pitchX: 62, pitchY: 57 },
    { position: 'CDM', pitchX: 38, pitchY: 57 },
    { position: 'CAM', pitchX: 64, pitchY: 36 },
    { position: 'CAM', pitchX: 36, pitchY: 36 },
    { position: 'CF', pitchX: 50, pitchY: 18 }
  ],

  '両ウイング高位置型': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CDM', pitchX: 50, pitchY: 60 },
    { position: 'CM', pitchX: 66, pitchY: 46 },
    { position: 'CM', pitchX: 34, pitchY: 46 },
    { position: 'RW', pitchX: 86, pitchY: 14 },
    { position: 'CF', pitchX: 50, pitchY: 16 },
    { position: 'LW', pitchX: 14, pitchY: 14 }
  ],

  '片側ウイング偏重型': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 84, pitchY: 78 },
    { position: 'CB', pitchX: 62, pitchY: 80 },
    { position: 'CB', pitchX: 38, pitchY: 80 },
    { position: 'LB', pitchX: 16, pitchY: 68 },
    { position: 'CDM', pitchX: 50, pitchY: 64 },
    { position: 'CM', pitchX: 28, pitchY: 48 },
    { position: 'CAM', pitchX: 36, pitchY: 34 },
    { position: 'LW', pitchX: 18, pitchY: 22 },
    { position: 'ST', pitchX: 50, pitchY: 18 },
    { position: 'RW', pitchX: 88, pitchY: 18 }
  ],

  // =========================================================================
  // 【名将・最新トレンド現代戦術モデル】
  // =========================================================================
  '3-2-2-3 (WM・ボックスMF)': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 75 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'CDM', pitchX: 62, pitchY: 57 },
    { position: 'CDM', pitchX: 38, pitchY: 57 },
    { position: 'CAM', pitchX: 65, pitchY: 38 },
    { position: 'CAM', pitchX: 35, pitchY: 38 },
    { position: 'RW', pitchX: 86, pitchY: 22 },
    { position: 'ST', pitchX: 50, pitchY: 16 },
    { position: 'LW', pitchX: 14, pitchY: 22 }
  ],

  '4-3-3 偽9番 (ゼロトップ)': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 80 },
    { position: 'CB', pitchX: 37, pitchY: 80 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CDM', pitchX: 50, pitchY: 62 },
    { position: 'CM', pitchX: 66, pitchY: 48 },
    { position: 'CM', pitchX: 34, pitchY: 48 },
    { position: 'RW', pitchX: 80, pitchY: 20 },
    { position: 'CF', pitchX: 50, pitchY: 34 },
    { position: 'LW', pitchX: 20, pitchY: 20 }
  ],

  '4-2-4 電撃カウンター型': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RB', pitchX: 85, pitchY: 76 },
    { position: 'CB', pitchX: 63, pitchY: 77 },
    { position: 'CB', pitchX: 37, pitchY: 77 },
    { position: 'LB', pitchX: 15, pitchY: 76 },
    { position: 'CM', pitchX: 60, pitchY: 56 },
    { position: 'CM', pitchX: 40, pitchY: 56 },
    { position: 'RW', pitchX: 88, pitchY: 20 },
    { position: 'ST', pitchX: 58, pitchY: 15 },
    { position: 'ST', pitchX: 42, pitchY: 15 },
    { position: 'LW', pitchX: 12, pitchY: 20 }
  ],

  '5-2-1-2 堅守速攻 (カテナチオ)': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'RWB', pitchX: 88, pitchY: 64 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 76 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'LWB', pitchX: 12, pitchY: 64 },
    { position: 'CDM', pitchX: 62, pitchY: 56 },
    { position: 'CDM', pitchX: 38, pitchY: 56 },
    { position: 'CAM', pitchX: 50, pitchY: 36 },
    { position: 'ST', pitchX: 58, pitchY: 18 },
    { position: 'ST', pitchX: 42, pitchY: 18 }
  ],

  '3-3-3-1 全方位プレス (ビエルサ流)': [
    { position: 'GK', pitchX: 50, pitchY: 92 },
    { position: 'CB', pitchX: 72, pitchY: 74 },
    { position: 'CB', pitchX: 50, pitchY: 75 },
    { position: 'CB', pitchX: 28, pitchY: 74 },
    { position: 'RWB', pitchX: 86, pitchY: 54 },
    { position: 'CDM', pitchX: 50, pitchY: 58 },
    { position: 'LWB', pitchX: 14, pitchY: 54 },
    { position: 'CAM', pitchX: 68, pitchY: 36 },
    { position: 'CAM', pitchX: 50, pitchY: 34 },
    { position: 'CAM', pitchX: 32, pitchY: 36 },
    { position: 'ST', pitchX: 50, pitchY: 16 }
  ]
};

// Calculate Positional Suitability and Effective OVR
export function getPositionFitOvr(player: Player, targetPosition: Position): {
  effectiveOvr: number;
  penalty: number;
  fitGrade: 'S' | 'A' | 'B' | 'C' | 'D';
  fitSymbol: '◎' | '○' | '△' | '✕';
  description: string;
} {
  const isNago = player.id === 'JP_J1_000071' || (player.name || '').includes('名古');
  if (isNago && targetPosition === 'CM') {
    const penalty = 3;
    return { effectiveOvr: Math.max(40, player.ovr - penalty), penalty, fitGrade: 'B', fitSymbol: '○', description: '類似ポジション・戦術的起用可 (92%)' };
  }

  // Global rule: players with CF aptitude automatically have ST = S (100%)
  const hasCf = player.position === 'CF'
    || player.preferredPositions?.includes('CF')
    || player.altPositions?.includes('CF')
    || player.secondaryPositions?.includes('CF')
    || ((player.positionProficiency?.CF ?? 0) >= 0.90);
  if (targetPosition === 'ST' && hasCf && player.position !== 'GK') {
    return { effectiveOvr: player.ovr, penalty: 0, fitGrade: 'S', fitSymbol: '◎', description: '本職・CF連動ST適性 (100%)' };
  }

  // 1. Natural match (100% capacity)
  if (player.position === targetPosition || player.preferredPositions?.includes(targetPosition)) {
    return { effectiveOvr: player.ovr, penalty: 0, fitGrade: 'S', fitSymbol: '◎', description: '本職・最適正 (100%)' };
  }

  // Check explicit positionProficiency overrides
  const explicitProf = player.positionProficiency?.[targetPosition];
  if (typeof explicitProf === 'number' && player.position !== 'GK') {
    if (explicitProf >= 0.99) {
      return { effectiveOvr: player.ovr, penalty: 0, fitGrade: 'S', fitSymbol: '◎', description: '本職・最適正 (100%)' };
    }
    if (explicitProf >= 0.96) {
      const penalty = 1;
      return { effectiveOvr: Math.max(40, player.ovr - penalty), penalty, fitGrade: 'A', fitSymbol: '◎', description: `副ポジション・高い適応力 (${Math.round(explicitProf * 100)}%)` };
    }
    if (explicitProf >= 0.94) {
      const penalty = 2;
      return { effectiveOvr: Math.max(40, player.ovr - penalty), penalty, fitGrade: 'A', fitSymbol: '○', description: `過去の経験ポジション・適性あり (${Math.round(explicitProf * 100)}%)` };
    }
    if (explicitProf >= 0.90) {
      const penalty = 3;
      return { effectiveOvr: Math.max(40, player.ovr - penalty), penalty, fitGrade: 'B', fitSymbol: '○', description: `類似ポジション・戦術的起用可 (${Math.round(explicitProf * 100)}%)` };
    }
  }

  // 2. Secondary / Alternative positions (98% capacity - minor penalty only)
  const isSecondary = (player.secondaryPositions && player.secondaryPositions.includes(targetPosition)) ||
                      (player.altPositions && player.altPositions.includes(targetPosition));
  if (isSecondary) {
    const penalty = 1;
    return { effectiveOvr: Math.max(40, player.ovr - penalty), penalty, fitGrade: 'A', fitSymbol: '◎', description: '副ポジション・高い適応力 (98%)' };
  }

  // 3. Historical positions (95% capacity)
  if (player.historicalPositions && player.historicalPositions.includes(targetPosition)) {
    const penalty = 2;
    return { effectiveOvr: Math.max(40, player.ovr - penalty), penalty, fitGrade: 'A', fitSymbol: '○', description: '過去の経験ポジション・適性あり (95%)' };
  }

  // 4. Closely related tactical roles (92% capacity)
  const relatedGroups: Record<Position, Position[]> = {
    GK: [],
    CB: ['LB', 'RB', 'CDM'],
    LB: ['LWB', 'CB', 'LM'],
    RB: ['RWB', 'CB', 'RM'],
    LWB: ['LB', 'LM', 'LW'],
    RWB: ['RB', 'RM', 'RW'],
    CDM: ['CM', 'CB'],
    CM: ['CDM', 'CAM', 'LM', 'RM'],
    CAM: ['CM', 'ST', 'CF', 'LW', 'RW'],
    LM: ['LW', 'LWB', 'CM'],
    RM: ['RW', 'RWB', 'CM'],
    LW: ['LM', 'RW', 'ST', 'CAM'],
    RW: ['RM', 'LW', 'ST', 'CAM'],
    CF: ['ST', 'CAM', 'LW', 'RW'],
    ST: ['CF', 'CAM', 'LW', 'RW']
  };

  if (relatedGroups[player.position]?.includes(targetPosition)) {
    const penalty = 3;
    return { effectiveOvr: Math.max(40, player.ovr - penalty), penalty, fitGrade: 'B', fitSymbol: '○', description: '類似ポジション・戦術的起用可 (92%)' };
  }

  // 5. Outfield general category (Defenders, Midfielders, Forwards) (88% capacity)
  const isDef = (pos: Position) => ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos);
  const isMid = (pos: Position) => ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(pos);
  const isFwd = (pos: Position) => ['LW', 'RW', 'CF', 'ST'].includes(pos);

  if ((isDef(player.position) && isDef(targetPosition)) ||
      (isMid(player.position) && isMid(targetPosition)) ||
      (isFwd(player.position) && isFwd(targetPosition))) {
    const penalty = 6;
    return { effectiveOvr: Math.max(40, player.ovr - penalty), penalty, fitGrade: 'C', fitSymbol: '△', description: '同系統・柔軟起用可能 (88%)' };
  }

  // 6. Emergency Outfield Cross-Sector (e.g. Defender placed at Forward) (82% capacity)
  if (player.position !== 'GK' && targetPosition !== 'GK') {
    const penalty = 10;
    return { effectiveOvr: Math.max(38, player.ovr - penalty), penalty, fitGrade: 'C', fitSymbol: '△', description: '不慣れなポジション・緊急起用 (82%)' };
  }

  // 7. GK vs Outfield mismatch (Strict separation between GK and Field players)
  const penalty = 28;
  return { effectiveOvr: Math.max(30, player.ovr - penalty), penalty, fitGrade: 'D', fitSymbol: '✕', description: '専門外ポジション・適性なし (大幅減衰)' };
}

/**
 * Exact max-weight bipartite matching (Hungarian / Kuhn-Munkres) assigning `slots.length` slots
 * to unique players from `candidates` (where candidates.length >= slots.length).
 * Returns array of length `slots.length` with chosen player index in `candidates` (or -1 if none).
 */
function solveMaxWeightBipartite(weights: number[][]): number[] {
  const n = weights.length; // slots (<= 11)
  const m = n > 0 ? weights[0].length : 0; // players
  if (n === 0 || m === 0) return new Array(n).fill(-1);

  const cols = Math.max(n, m);
  // Convert maximization to minimization: cost[i][j] = maxW - w[i][j]
  let maxW = -Infinity;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      if (weights[i][j] > maxW) maxW = weights[i][j];
    }
  }
  if (!Number.isFinite(maxW)) maxW = 0;

  const INF = 1e9;
  const u = new Array(n + 1).fill(0);
  const v = new Array(cols + 1).fill(0);
  const p = new Array(cols + 1).fill(0);
  const way = new Array(cols + 1).fill(0);

  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array(cols + 1).fill(INF);
    const used = new Array(cols + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = INF;
      let j1 = 0;
      for (let j = 1; j <= cols; j++) {
        if (!used[j]) {
          const w = j <= m ? weights[i0 - 1][j - 1] : -99999;
          const cur = (maxW - w) - u[i0] - v[j];
          if (cur < minv[j]) {
            minv[j] = cur;
            way[j] = j0;
          }
          if (minv[j] < delta) {
            delta = minv[j];
            j1 = j;
          }
        }
      }
      for (let j = 0; j <= cols; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      j0 = j1;
    } while (p[j0] !== 0);

    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);
  }

  const slotToCandidate = new Array(n).fill(-1);
  for (let j = 1; j <= m; j++) {
    if (p[j] > 0 && p[j] <= n) {
      slotToCandidate[p[j] - 1] = j - 1;
    }
  }
  return slotToCandidate;
}

export function computeOptimalXiForFormation(
  template: FormationSlot[],
  pool: Player[]
): {
  assignments: Array<{ slot: FormationSlot; player: Player | null; fit: ReturnType<typeof getPositionFitOvr> | null }>;
  xiAvgEffectiveOvr: number;
  naturalMatchCount: number;
  severeMismatchCount: number;
} {
  const assignments: Array<{ slot: FormationSlot; player: Player | null; fit: ReturnType<typeof getPositionFitOvr> | null }> =
    template.map(slot => ({ slot, player: null, fit: null }));

  const usedIds = new Set<string>();

  // 1. Assign GK slots first using best natural/effective GK fit
  template.forEach((slot, idx) => {
    if (slot.position !== 'GK') return;
    const bestGk = pool
      .filter(p => !usedIds.has(p.id))
      .sort((a, b) => {
        const isAGk = a.position === 'GK' ? 1 : 0;
        const isBGk = b.position === 'GK' ? 1 : 0;
        if (isBGk !== isAGk) return isBGk - isAGk;
        return getPositionFitOvr(b, 'GK').effectiveOvr - getPositionFitOvr(a, 'GK').effectiveOvr;
      })[0];
    if (bestGk) {
      usedIds.add(bestGk.id);
      assignments[idx] = { slot, player: bestGk, fit: getPositionFitOvr(bestGk, 'GK') };
    }
  });

  // 2. Optimal max-weight bipartite matching for remaining outfield slots
  const outfieldSlotIndices: number[] = [];
  template.forEach((slot, idx) => {
    if (slot.position !== 'GK') outfieldSlotIndices.push(idx);
  });

  let outfieldPool = pool.filter(p => !usedIds.has(p.id) && p.position !== 'GK');
  if (outfieldPool.length < outfieldSlotIndices.length) {
    // Fallback only if squad literally lacks 10 outfield players
    outfieldPool = pool.filter(p => !usedIds.has(p.id));
  }

  // Keep top 28 candidates by max effective OVR across outfield slots for ultra-fast deterministic matching
  if (outfieldPool.length > 28) {
    outfieldPool = [...outfieldPool]
      .sort((a, b) => {
        const bestA = Math.max(...outfieldSlotIndices.map(i => getPositionFitOvr(a, template[i].position).effectiveOvr));
        const bestB = Math.max(...outfieldSlotIndices.map(i => getPositionFitOvr(b, template[i].position).effectiveOvr));
        return bestB - bestA || (b.ovr || 0) - (a.ovr || 0);
      })
      .slice(0, 28);
  }

  if (outfieldSlotIndices.length > 0 && outfieldPool.length > 0) {
    const weights: number[][] = outfieldSlotIndices.map(slotIdx => {
      const slot = template[slotIdx];
      const slotSide = slot.pitchX < 42 ? 'L' : slot.pitchX > 58 ? 'R' : 'C';
      return outfieldPool.map(p => {
        if (p.position === 'GK') return -9999;
        const fit = getPositionFitOvr(p, slot.position);
        const severeAvoid = fit.penalty >= 18 ? -45 : 0;
        const natTie = fit.fitGrade === 'S' ? 0.08 : fit.fitGrade === 'A' ? 0.04 : 0;
        const pSide = ['LB', 'LWB', 'LM', 'LW'].includes(p.position)
          ? 'L'
          : ['RB', 'RWB', 'RM', 'RW'].includes(p.position)
            ? 'R'
            : 'C';
        const sideTie = slotSide === pSide && slotSide !== 'C' ? 0.02 : 0;
        return fit.effectiveOvr + severeAvoid + natTie + sideTie;
      });
    });

    const matchIdx = solveMaxWeightBipartite(weights);
    outfieldSlotIndices.forEach((slotIdx, rIdx) => {
      const cIdx = matchIdx[rIdx];
      if (cIdx >= 0 && cIdx < outfieldPool.length) {
        const chosen = outfieldPool[cIdx];
        usedIds.add(chosen.id);
        assignments[slotIdx] = {
          slot: template[slotIdx],
          player: chosen,
          fit: getPositionFitOvr(chosen, template[slotIdx].position)
        };
      }
    });
  }

  let totalEff = 0;
  let naturalMatchCount = 0;
  let severeMismatchCount = 0;
  assignments.forEach(a => {
    if (a.fit) {
      totalEff += a.fit.effectiveOvr;
      if (a.fit.fitGrade === 'S' || a.fit.fitGrade === 'A') naturalMatchCount++;
      if (a.fit.penalty >= 18) severeMismatchCount++;
    } else {
      totalEff += 55;
    }
  });

  const xiAvgEffectiveOvr = Math.round((totalEff / Math.max(1, template.length)) * 10) / 10;
  return { assignments, xiAvgEffectiveOvr, naturalMatchCount, severeMismatchCount };
}

// Generate updated tactics when changing formation with optimal XI slot matching
export function updateTacticsFormation(
  currentTactics: TeamTactics,
  newFormation: FormationName,
  playersMap?: Record<string, Player>,
  squadPlayerIds?: string[]
): TeamTactics {
  const template = FORMATION_TEMPLATES[newFormation];
  if (!template || template.length !== 11) return currentTactics;

  const currentStarters = [...(currentTactics.lineup?.starters || [])];

  if (currentStarters.length === 0 && (!squadPlayerIds || squadPlayerIds.length === 0)) {
    return {
      ...currentTactics,
      formation: newFormation,
      lineup: {
        ...currentTactics.lineup,
        starters: template.map(slot => ({
          playerId: '',
          position: slot.position,
          pitchX: slot.pitchX,
          pitchY: slot.pitchY
        }))
      }
    };
  }

  if (playersMap) {
    const useFullSquadPool = Array.isArray(squadPlayerIds) && squadPlayerIds.length > 0;
    const poolIdsSet = new Set<string>();
    if (useFullSquadPool) {
      squadPlayerIds.forEach(id => { if (id) poolIdsSet.add(id); });
      currentStarters.forEach(s => { if (s.playerId) poolIdsSet.add(s.playerId); });
      (currentTactics.lineup?.bench || []).forEach(id => { if (id) poolIdsSet.add(id); });
      (currentTactics.lineup?.reserves || []).forEach(id => { if (id) poolIdsSet.add(id); });
    } else {
      // Live match or starter-preserving switch: keep the exact same 11 on-pitch players
      currentStarters.forEach(s => { if (s.playerId) poolIdsSet.add(s.playerId); });
    }

    const activePoolPlayers = Array.from(poolIdsSet)
      .map(id => playersMap[id])
      .filter((p): p is Player => Boolean(p && !p.isRetired));

    const healthyPool = useFullSquadPool
      ? activePoolPlayers.filter(p => !p.injury?.isInjured && p.injuryStatus !== 'INJURED')
      : activePoolPlayers;
    const candidatePool = healthyPool.length >= 11 ? healthyPool : activePoolPlayers;

    if (candidatePool.length > 0) {
      const optimal = computeOptimalXiForFormation(template, candidatePool);
      const starterIdSet = new Set<string>();
      const newStarters = optimal.assignments.map(a => {
        if (a.player) starterIdSet.add(a.player.id);
        return {
          playerId: a.player?.id || '',
          position: a.slot.position,
          pitchX: a.slot.pitchX,
          pitchY: a.slot.pitchY
        };
      });

      const syncedCustomPositions: Record<string, FreeCustomPositionCoord> = {};
      newStarters.forEach(s => {
        if (s.playerId) {
          syncedCustomPositions[s.playerId] = {
            x: Math.round((s.pitchX / 100) * 1000) / 1000,
            y: Math.round((s.pitchY / 100) * 1000) / 1000,
            position: s.position
          };
        }
      });

      if (!useFullSquadPool) {
        return {
          ...currentTactics,
          formation: newFormation,
          placementMode: 'formation',
          customPositions: syncedCustomPositions,
          lineup: {
            ...currentTactics.lineup,
            starters: newStarters,
            bench: [...(currentTactics.lineup?.bench || [])]
          }
        };
      }

      const remainingHealthy = activePoolPlayers.filter(
        p => !starterIdSet.has(p.id) && !p.injury?.isInjured && p.injuryStatus !== 'INJURED'
      );
      const prevBenchOrder = new Map<string, number>();
      (currentTactics.lineup?.bench || []).forEach((id, idx) => prevBenchOrder.set(id, idx));

      const benchGk = remainingHealthy
        .filter(p => p.position === 'GK')
        .sort((a, b) => (b.ovr || 0) - (a.ovr || 0))[0];

      const newBench: string[] = [];
      if (benchGk) newBench.push(benchGk.id);

      const remainingOutfield = remainingHealthy
        .filter(p => p.id !== benchGk?.id && p.position !== 'GK')
        .sort((a, b) => {
          const prevA = prevBenchOrder.has(a.id) ? 1 : 0;
          const prevB = prevBenchOrder.has(b.id) ? 1 : 0;
          if (prevB !== prevA) return prevB - prevA;
          return (b.ovr || 0) - (a.ovr || 0);
        });

      for (const op of remainingOutfield) {
        if (newBench.length >= 9) break;
        newBench.push(op.id);
      }

      const benchIdSet = new Set(newBench);
      const newReserves = activePoolPlayers
        .filter(p => !starterIdSet.has(p.id) && !benchIdSet.has(p.id))
        .map(p => p.id);

      return {
        ...currentTactics,
        formation: newFormation,
        placementMode: 'formation',
        customPositions: syncedCustomPositions,
        lineup: {
          ...currentTactics.lineup,
          starters: newStarters,
          bench: newBench,
          reserves: newReserves
        }
      };
    }
  }

  // Fallback when playersMap is not supplied
  const newStarters = template.map((slot, idx) => ({
    playerId: currentStarters[idx]?.playerId || '',
    position: slot.position,
    pitchX: slot.pitchX,
    pitchY: slot.pitchY
  }));

  const syncedCustomPositions: Record<string, FreeCustomPositionCoord> = {};
  newStarters.forEach(s => {
    if (s.playerId) {
      syncedCustomPositions[s.playerId] = {
        x: Math.round((s.pitchX / 100) * 1000) / 1000,
        y: Math.round((s.pitchY / 100) * 1000) / 1000,
        position: s.position
      };
    }
  });

  return {
    ...currentTactics,
    formation: newFormation,
    placementMode: 'formation',
    customPositions: syncedCustomPositions,
    lineup: {
      ...currentTactics.lineup,
      starters: newStarters,
      bench: [...(currentTactics.lineup?.bench || [])]
    }
  };
}

export function clampFreePitchCoord(
  x: number,
  y: number,
  isGk: boolean = false
): { x: number; y: number } {
  const safeX = Number.isFinite(x) ? x : 0.5;
  const safeY = Number.isFinite(y) ? y : isGk ? 0.92 : 0.5;
  if (isGk) {
    return {
      x: Math.round(Math.max(0.35, Math.min(0.65, safeX)) * 1000) / 1000,
      y: Math.round(Math.max(0.85, Math.min(0.96, safeY)) * 1000) / 1000
    };
  }
  return {
    x: Math.round(Math.max(0.06, Math.min(0.94, safeX)) * 1000) / 1000,
    y: Math.round(Math.max(0.06, Math.min(0.87, safeY)) * 1000) / 1000
  };
}

export function inferPositionFromNormalizedCoords(
  x: number,
  y: number,
  currentPos: Position,
  isGk: boolean = false
): Position {
  if (isGk || currentPos === 'GK') return 'GK';

  if (y <= 0.27) {
    if (x < 0.30) return 'LW';
    if (x > 0.70) return 'RW';
    return currentPos === 'CF' ? 'CF' : 'ST';
  }
  if (y <= 0.43) {
    if (x < 0.25) return 'LW';
    if (x > 0.75) return 'RW';
    return 'CAM';
  }
  if (y <= 0.58) {
    if (x < 0.24) return 'LM';
    if (x > 0.76) return 'RM';
    return 'CM';
  }
  if (y <= 0.70) {
    if (x < 0.24) return 'LWB';
    if (x > 0.76) return 'RWB';
    return 'CDM';
  }
  if (x < 0.27) return 'LB';
  if (x > 0.73) return 'RB';
  return 'CB';
}

export function resolveFreePlacementCollisions(
  positions: Record<string, FreeCustomPositionCoord>,
  anchorPlayerId?: string,
  gkPlayerId?: string
): Record<string, FreeCustomPositionCoord> {
  const ids = Object.keys(positions);
  if (ids.length <= 1) return positions;

  const working: Record<string, FreeCustomPositionCoord> = {};
  ids.forEach(id => {
    working[id] = { ...positions[id] };
  });

  const minDist = 0.078;
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const idA = ids[i];
        const idB = ids[j];
        const a = working[idA];
        const b = working[idB];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);

        if (dist < minDist) {
          const overlap = (minDist - dist) + 0.004;
          const angle = dist > 0.0001 ? Math.atan2(dy, dx) : ((i + j) % 2 === 0 ? 0 : Math.PI / 2);
          const ux = Math.cos(angle);
          const uy = Math.sin(angle);

          const aFixed = idA === anchorPlayerId || idA === gkPlayerId;
          const bFixed = idB === anchorPlayerId || idB === gkPlayerId;

          let pushA = 0.5;
          let pushB = 0.5;
          if (aFixed && !bFixed) {
            pushA = 0.1;
            pushB = 0.9;
          } else if (bFixed && !aFixed) {
            pushA = 0.9;
            pushB = 0.1;
          }

          const clampedA = clampFreePitchCoord(a.x - ux * overlap * pushA, a.y - uy * overlap * pushA, idA === gkPlayerId || a.position === 'GK');
          const clampedB = clampFreePitchCoord(b.x + ux * overlap * pushB, b.y + uy * overlap * pushB, idB === gkPlayerId || b.position === 'GK');

          working[idA] = { ...a, x: clampedA.x, y: clampedA.y };
          working[idB] = { ...b, x: clampedB.x, y: clampedB.y };
        }
      }
    }
  }

  return working;
}

export function syncCustomPositionsFromStarters(
  tactics: TeamTactics,
  playersMap?: Record<string, Player>
): Record<string, FreeCustomPositionCoord> {
  const existing = tactics.customPositions || {};
  const result: Record<string, FreeCustomPositionCoord> = {};

  (tactics.lineup?.starters || []).forEach(s => {
    if (!s.playerId) return;
    const isGk = playersMap?.[s.playerId]?.position === 'GK' || s.position === 'GK';
    const prev = existing[s.playerId];
    if (prev && Number.isFinite(prev.x) && Number.isFinite(prev.y)) {
      const clamped = clampFreePitchCoord(prev.x, prev.y, isGk);
      result[s.playerId] = {
        x: clamped.x,
        y: clamped.y,
        position: prev.position || s.position
      };
    } else {
      const clamped = clampFreePitchCoord((s.pitchX || 50) / 100, (s.pitchY || 50) / 100, isGk);
      result[s.playerId] = {
        x: clamped.x,
        y: clamped.y,
        position: s.position
      };
    }
  });

  return result;
}

export function applyFreePlacementMove(
  tactics: TeamTactics,
  playerId: string,
  normX: number,
  normY: number,
  isGk: boolean,
  playersMap?: Record<string, Player>
): TeamTactics {
  const baseCustom = syncCustomPositionsFromStarters(tactics, playersMap);
  const starter = (tactics.lineup?.starters || []).find(s => s.playerId === playerId);
  const clamped = clampFreePitchCoord(normX, normY, isGk);
  const inferredPos = inferPositionFromNormalizedCoords(clamped.x, clamped.y, starter?.position || (isGk ? 'GK' : 'CM'), isGk);

  baseCustom[playerId] = {
    x: clamped.x,
    y: clamped.y,
    position: inferredPos
  };

  const gkStarter = (tactics.lineup?.starters || []).find(s =>
    playersMap?.[s.playerId]?.position === 'GK' || s.position === 'GK'
  );
  const resolved = resolveFreePlacementCollisions(baseCustom, playerId, gkStarter?.playerId);

  const nextStarters = (tactics.lineup?.starters || []).map(s => {
    const coord = resolved[s.playerId];
    if (!coord) return s;
    const sIsGk = playersMap?.[s.playerId]?.position === 'GK' || s.position === 'GK';
    return {
      ...s,
      pitchX: Math.round(coord.x * 1000) / 10,
      pitchY: Math.round(coord.y * 1000) / 10,
      position: s.playerId === playerId ? (coord.position || s.position) : (sIsGk ? 'GK' : s.position)
    };
  });

  return {
    ...tactics,
    placementMode: 'free',
    customPositions: resolved,
    lineup: {
      ...tactics.lineup,
      starters: nextStarters
    }
  };
}

export function resetFreePlacementToFormation(
  tactics: TeamTactics,
  playersMap?: Record<string, Player>
): TeamTactics {
  const template = FORMATION_TEMPLATES[tactics.formation];
  if (!template || template.length !== 11) return tactics;

  const synced = updateTacticsFormation(
    { ...tactics, placementMode: 'formation', customPositions: undefined },
    tactics.formation,
    playersMap
  );
  const resetCoords = syncCustomPositionsFromStarters(
    { ...synced, customPositions: undefined },
    playersMap
  );
  return {
    ...synced,
    customPositions: resetCoords,
    placementMode: tactics.placementMode || 'formation'
  };
}

function getRoleAttributeScore(player: Player, slotPos: Position): number {
  const stamina = player.stamina ?? Math.round((player.physical || 75) * 0.92 + 6);
  const pace = player.pace || 70;
  const shooting = player.shooting || 70;
  const passing = player.passing || 70;
  const dribbling = player.dribbling || 70;
  const defending = player.defending || 70;
  const physical = player.physical || 70;
  const gkStat = player.gk || 65;

  if (slotPos === 'GK') {
    return gkStat * 0.78 + passing * 0.12 + physical * 0.10;
  }
  if (slotPos === 'CB') {
    return defending * 0.54 + physical * 0.28 + passing * 0.10 + pace * 0.08;
  }
  if (['LB', 'RB', 'LWB', 'RWB'].includes(slotPos)) {
    return pace * 0.25 + defending * 0.30 + stamina * 0.20 + passing * 0.15 + dribbling * 0.10;
  }
  if (slotPos === 'CDM') {
    return defending * 0.38 + passing * 0.24 + physical * 0.22 + stamina * 0.16;
  }
  if (slotPos === 'CM') {
    return passing * 0.32 + stamina * 0.24 + dribbling * 0.20 + defending * 0.14 + shooting * 0.10;
  }
  if (slotPos === 'CAM') {
    return passing * 0.34 + dribbling * 0.30 + shooting * 0.24 + pace * 0.12;
  }
  if (['LM', 'RM', 'LW', 'RW'].includes(slotPos)) {
    return pace * 0.28 + dribbling * 0.28 + passing * 0.22 + shooting * 0.14 + stamina * 0.08;
  }
  return shooting * 0.42 + physical * 0.20 + pace * 0.18 + dribbling * 0.15 + passing * 0.05;
}

function getTacticalInstructionAffinity(
  player: Player,
  slotPos: Position,
  instructions?: TeamTactics['instructions']
): number {
  if (!instructions || slotPos === 'GK') return 0;
  const stamina = player.stamina ?? Math.round((player.physical || 75) * 0.92 + 6);
  let bonus = 0;

  const press = instructions.pressIntensity || '';
  const defStyle = instructions.defensiveStyle || '';
  const atkStyle = instructions.attackingStyle || '';
  const defLine = instructions.defensiveLine || '';

  if (press.includes('激') || defStyle.includes('プレス') || defStyle.includes('マン')) {
    bonus += (stamina - 70) * 0.35 + (player.pace - 70) * 0.15;
  }
  if (atkStyle.includes('ポゼッション') || atkStyle.includes('ティキタカ') || atkStyle.includes('ハーフスペース')) {
    bonus += (player.passing - 70) * 0.35 + (player.dribbling - 70) * 0.20;
  } else if (atkStyle.includes('カウンター') || atkStyle.includes('サイド')) {
    bonus += (player.pace - 70) * 0.35 + (player.shooting - 70) * 0.15;
  }
  if (defStyle.includes('ローブロック') || defStyle.includes('カテナチオ')) {
    bonus += (player.defending - 70) * 0.30 + (player.physical - 70) * 0.25;
  }
  if (defLine.includes('ハイ') && ['CB', 'LB', 'RB', 'CDM'].includes(slotPos)) {
    bonus += (player.pace - 70) * 0.28;
  }
  return bonus;
}

function getConditionFreshnessScore(player: Player): number {
  const condMap: Record<Player['condition'], number> = {
    pink: 100,
    red: 85,
    yellow: 68,
    cyan: 44,
    purple: 22
  };
  const condScore = condMap[player.condition] ?? 68;
  const fatigue = Math.max(0, Math.min(100, player.fatigue ?? 0));
  const freshness = 100 - fatigue;
  const stamina = player.stamina ?? 75;
  return freshness * 0.58 + condScore * 0.30 + stamina * 0.12;
}

export function scorePlayerForAutoSlot(
  player: Player,
  slotPos: Position,
  mode: AutoPlacementMode,
  instructions?: TeamTactics['instructions']
): number {
  const isPlayerGk = player.position === 'GK';
  const isSlotGk = slotPos === 'GK';
  if (isPlayerGk !== isSlotGk) {
    return -999999;
  }

  const fit = getPositionFitOvr(player, slotPos);
  const roleAttr = getRoleAttributeScore(player, slotPos);
  const tactAffinity = getTacticalInstructionAffinity(player, slotPos, instructions);
  const fatigue = Math.max(0, Math.min(100, player.fatigue ?? 0));
  const staminaPct = 100 - fatigue;

  const fitFactorMap: Record<typeof fit.fitGrade, number> = {
    S: player.position === slotPos ? 1.04 : 1.02,
    A: 0.97,
    B: 0.90,
    C: 0.68,
    D: 0.48
  };
  const positionFitFactor = fitFactorMap[fit.fitGrade] ?? 0.68;

  let staminaFactor = 1.0;
  if (mode === 'overall') {
    staminaFactor = staminaPct >= 75 ? 1.0 : staminaPct >= 60 ? 0.96 : 0.90;
  } else if (mode === 'condition') {
    if (staminaPct >= 85) staminaFactor = 1.02;
    else if (staminaPct >= 80) staminaFactor = 0.97 + (staminaPct - 80) * 0.010;
    else if (staminaPct >= 70) staminaFactor = 0.80 + (staminaPct - 70) * 0.017;
    else if (staminaPct >= 60) staminaFactor = 0.50 + (staminaPct - 60) * 0.020;
    else staminaFactor = Math.max(0.24, 0.28 + (staminaPct / 60) * 0.20);
  } else if (mode === 'tactical') {
    if (staminaPct >= 85) staminaFactor = 1.00;
    else if (staminaPct >= 75) staminaFactor = 0.92 + (staminaPct - 75) * 0.008;
    else if (staminaPct >= 65) staminaFactor = 0.80 + (staminaPct - 65) * 0.012;
    else staminaFactor = Math.max(0.45, 0.45 + (staminaPct / 65) * 0.30);
  } else {
    // 'balanced': multiplicative quality x stamina x fit so tired starters rotate out for rested backups without forcing weak <66 OVR players
    if (staminaPct >= 85) staminaFactor = 1.00;
    else if (staminaPct >= 80) staminaFactor = 0.965 + (staminaPct - 80) * 0.007;
    else if (staminaPct >= 70) staminaFactor = 0.83 + (staminaPct - 70) * 0.0135;
    else if (staminaPct >= 60) staminaFactor = 0.56 + (staminaPct - 60) * 0.018;
    else staminaFactor = Math.max(0.28, 0.30 + (staminaPct / 60) * 0.22);
  }

  const condFactorMap: Record<Player['condition'], number> = {
    pink: 1.025,
    red: 1.012,
    yellow: 1.0,
    cyan: 0.985,
    purple: 0.965
  };
  const condFactor = mode === 'overall' ? 1.0 : (condFactorMap[player.condition] ?? 1.0);

  const coreQuality =
    (mode === 'overall' ? Math.max(player.ovr, fit.effectiveOvr) : fit.effectiveOvr) *
    staminaFactor *
    positionFitFactor *
    condFactor;

  const roleBonus = (roleAttr - 70) * 0.12;
  const tactBonus =
    mode === 'tactical'
      ? tactAffinity * 0.42
      : mode === 'balanced'
        ? tactAffinity * 0.14
        : 0;

  return coreQuality + roleBonus + tactBonus;
}

export interface LineupConditionStatus {
  lowStaminaStarterCount: number;
  sub80StarterCount: number;
  minStarterStamina: number;
  mismatchStarterCount: number;
  isShortageForced: boolean;
}

export function evaluateLineupConditionStatus(
  tactics: TeamTactics,
  clubPlayerIds: string[],
  playersMap: Record<string, Player>,
  options?: { competition?: string; currentDate?: string }
): LineupConditionStatus {
  const starters = tactics.lineup?.starters || [];
  let lowStaminaStarterCount = 0;
  let sub80StarterCount = 0;
  let minStarterStamina = 100;
  let mismatchStarterCount = 0;

  starters.forEach(s => {
    const p = s.playerId ? playersMap[s.playerId] : undefined;
    if (!p) return;
    const sta = Math.max(0, Math.min(100, Math.round(100 - (p.fatigue ?? 0))));
    if (sta < minStarterStamina) minStarterStamina = sta;
    if (sta < 70) lowStaminaStarterCount++;
    if (sta < 80) sub80StarterCount++;
    const fit = getPositionFitOvr(p, s.position);
    if (fit.fitGrade === 'C' || fit.fitGrade === 'D') {
      mismatchStarterCount++;
    }
  });

  const healthyRestedOutfield70 = clubPlayerIds.filter(id => {
    const p = playersMap[id];
    if (!p || p.position === 'GK') return false;
    if (p.injury?.isInjured || p.injuryStatus === 'INJURED') return false;
    if (options?.currentDate && p.injuryReturnDate && p.injuryReturnDate > options.currentDate) return false;
    if (isPlayerSuspendedForCompetition(p, options?.competition).isSuspended) return false;
    if (p.isType2Registered && isType2PlayerUnavailableOnDate(p, options?.currentDate)) return false;
    return 100 - (p.fatigue ?? 0) >= 70;
  }).length;

  return {
    lowStaminaStarterCount,
    sub80StarterCount,
    minStarterStamina,
    mismatchStarterCount,
    isShortageForced: lowStaminaStarterCount > 0 && healthyRestedOutfield70 < 10
  };
}

/**
 * 4-Mode Auto-Placement Solver:
 * - 'overall': 総合能力重視
 * - 'tactical': 戦術適性重視
 * - 'condition': コンディション重視
 * - 'balanced': バランス重視
 *
 * Strictly preserves natural player.position, separates GK vs outfield,
 * avoids <70% stamina and C/D out-of-position picks whenever S/A/B rested options exist,
 * and supports liveMatchPitchOnly (rearranging only the active on-pitch players during a live match).
 */
export function autoArrangeTacticsLineup(
  currentTactics: TeamTactics,
  clubPlayerIds: string[],
  playersMap: Record<string, Player>,
  mode: AutoPlacementMode = 'balanced',
  options?: {
    liveMatchPitchOnly?: boolean;
    excludedPlayerIds?: string[];
    competition?: string;
    currentDate?: string;
    maxBenchSize?: number;
  }
): TeamTactics {
  const template = FORMATION_TEMPLATES[currentTactics.formation] || FORMATION_TEMPLATES['4-3-3'];
  if (!template || template.length !== 11) return currentTactics;

  const excludedSet = new Set(options?.excludedPlayerIds || []);
  const liveMatchPitchOnly = Boolean(options?.liveMatchPitchOnly);
  const maxBench = options?.maxBenchSize ?? 9;

  if (liveMatchPitchOnly) {
    const activePitchIds = (currentTactics.lineup?.starters || [])
      .map(s => s.playerId)
      .filter(id => id && Boolean(playersMap[id]) && !excludedSet.has(id));

    if (activePitchIds.length === 0) return currentTactics;

    const assignedPlayerIds = new Set<string>();
    const assignedSlotIndices = new Set<number>();
    const newStarters: Array<{ playerId: string; position: Position; pitchX: number; pitchY: number }> = [];

    // 1. GK slot first
    const gkSlotIdx = template.findIndex(s => s.position === 'GK');
    if (gkSlotIdx !== -1) {
      const gkSlot = template[gkSlotIdx];
      let bestGkId = activePitchIds.find(id => playersMap[id]?.position === 'GK');
      if (!bestGkId) {
        bestGkId = activePitchIds[0];
      }
      if (bestGkId) {
        assignedPlayerIds.add(bestGkId);
        assignedSlotIndices.add(gkSlotIdx);
        newStarters[gkSlotIdx] = {
          playerId: bestGkId,
          position: gkSlot.position,
          pitchX: gkSlot.pitchX,
          pitchY: gkSlot.pitchY
        };
      }
    }

    // 2. Optimal global greedy bipartite pairing of remaining active pitch players -> template outfield slots
    while (assignedPlayerIds.size < activePitchIds.length && assignedSlotIndices.size < template.length) {
      let bestPairScore = -Infinity;
      let bestPId = '';
      let bestSlotIdx = -1;

      for (const pId of activePitchIds) {
        if (assignedPlayerIds.has(pId)) continue;
        const p = playersMap[pId];
        if (!p) continue;
        for (let sIdx = 0; sIdx < template.length; sIdx++) {
          if (assignedSlotIndices.has(sIdx)) continue;
          const s = scorePlayerForAutoSlot(p, template[sIdx].position, mode, currentTactics.instructions);
          if (s > bestPairScore) {
            bestPairScore = s;
            bestPId = pId;
            bestSlotIdx = sIdx;
          }
        }
      }

      if (!bestPId || bestSlotIdx === -1) break;
      assignedPlayerIds.add(bestPId);
      assignedSlotIndices.add(bestSlotIdx);
      const slot = template[bestSlotIdx];
      newStarters[bestSlotIdx] = {
        playerId: bestPId,
        position: slot.position,
        pitchX: slot.pitchX,
        pitchY: slot.pitchY
      };
    }

    const compactStarters = newStarters.filter(Boolean);
    const syncedCustom: Record<string, FreeCustomPositionCoord> = {};
    compactStarters.forEach(s => {
      if (s.playerId) {
        syncedCustom[s.playerId] = {
          x: Math.round((s.pitchX / 100) * 1000) / 1000,
          y: Math.round((s.pitchY / 100) * 1000) / 1000,
          position: s.position
        };
      }
    });

    return {
      ...currentTactics,
      customPositions: currentTactics.placementMode === 'free' ? syncedCustom : currentTactics.customPositions,
      lineup: {
        ...currentTactics.lineup,
        starters: compactStarters
      }
    };
  }

  // Full Squad Selection (Pre-match / Tactics Squad Tab / Fast-Forward / Instant Result)
  const squadPlayers = clubPlayerIds
    .map(id => playersMap[id])
    .filter((p): p is Player => Boolean(p) && !excludedSet.has(p.id));

  const isPlayerEligibleForAuto = (p: Player): boolean => {
    if (p.injury?.isInjured || p.injuryStatus === 'INJURED') return false;
    if (options?.currentDate && p.injuryReturnDate && p.injuryReturnDate > options.currentDate) return false;
    if (isPlayerSuspendedForCompetition(p, options?.competition).isSuspended) return false;
    if (p.isType2Registered && isType2PlayerUnavailableOnDate(p, options?.currentDate)) return false;
    return true;
  };

  const healthyEligible = squadPlayers.filter(isPlayerEligibleForAuto);
  const candidatePool = healthyEligible.length >= 11 ? healthyEligible : squadPlayers;
  const applyStaminaDiscipline = mode === 'balanced' || mode === 'condition';
  const applyFitDiscipline = mode !== 'overall';

  const healthyGks = candidatePool.filter(p => p.position === 'GK');
  const restedGks70 = healthyGks.filter(p => 100 - (p.fatigue ?? 0) >= 70);
  const restedGks60 = healthyGks.filter(p => 100 - (p.fatigue ?? 0) >= 60);
  const gkPool =
    applyStaminaDiscipline && restedGks70.length >= 1
      ? restedGks70
      : applyStaminaDiscipline && restedGks60.length >= 1
        ? restedGks60
        : healthyGks;

  const healthyOutfield = candidatePool.filter(p => p.position !== 'GK');

  const assignedIds = new Set<string>();
  const assignedSlotIndices = new Set<number>();
  const newStarters: Array<{ playerId: string; position: Position; pitchX: number; pitchY: number }> = new Array(11);

  // 1. Strict GK slot assignment
  const gkSlotIdx = template.findIndex(s => s.position === 'GK');
  if (gkSlotIdx !== -1) {
    const gkSlot = template[gkSlotIdx];
    const gkCandidates = [...gkPool].sort(
      (a, b) =>
        scorePlayerForAutoSlot(b, 'GK', mode, currentTactics.instructions) -
        scorePlayerForAutoSlot(a, 'GK', mode, currentTactics.instructions)
    );
    const chosenGk = gkCandidates[0] || candidatePool[0];
    if (chosenGk) {
      assignedIds.add(chosenGk.id);
      assignedSlotIndices.add(gkSlotIdx);
      newStarters[gkSlotIdx] = {
        playerId: chosenGk.id,
        position: gkSlot.position,
        pitchX: gkSlot.pitchX,
        pitchY: gkSlot.pitchY
      };
    }
  }

  // 2. Optimal max-weight bipartite pairing for remaining outfield slots
  const outfieldSlotIndices: number[] = [];
  template.forEach((slot, sIdx) => {
    if (slot.position !== 'GK' && !assignedSlotIndices.has(sIdx)) {
      outfieldSlotIndices.push(sIdx);
    }
  });

  if (outfieldSlotIndices.length > 0 && healthyOutfield.length > 0) {
    const getBipartiteWeight = (p: Player, slotPos: Position): number => {
      const base = scorePlayerForAutoSlot(p, slotPos, mode, currentTactics.instructions);
      const fit = getPositionFitOvr(p, slotPos);
      const sta = 100 - (p.fatigue ?? 0);
      let penalty = 0;

      // Avoid C/D out-of-position picks whenever S/A/B assignments exist
      if (applyFitDiscipline && (fit.fitGrade === 'C' || fit.fitGrade === 'D')) {
        penalty += fit.fitGrade === 'C' ? 500 : 700;
      }
      // Strictly avoid <70% stamina when healthy >=70% candidates exist
      if (applyStaminaDiscipline && sta < 70) {
        penalty += sta < 50 ? 600 : 260 + (70 - sta) * 4;
      } else if (applyStaminaDiscipline && sta < 80) {
        penalty += (80 - sta) * 0.45;
      }

      return base - penalty;
    };

    const rankedOutfield =
      healthyOutfield.length > 28
        ? [...healthyOutfield]
            .sort((a, b) => {
              const bestA = Math.max(...outfieldSlotIndices.map(i => getBipartiteWeight(a, template[i].position)));
              const bestB = Math.max(...outfieldSlotIndices.map(i => getBipartiteWeight(b, template[i].position)));
              return bestB - bestA;
            })
            .slice(0, 28)
        : healthyOutfield;

    const weights = outfieldSlotIndices.map(sIdx => {
      const slot = template[sIdx];
      return rankedOutfield.map(p => getBipartiteWeight(p, slot.position));
    });
    const matched = solveMaxWeightBipartite(weights);
    outfieldSlotIndices.forEach((sIdx, rIdx) => {
      const cIdx = matched[rIdx];
      if (cIdx >= 0 && cIdx < rankedOutfield.length) {
        const chosen = rankedOutfield[cIdx];
        if (!assignedIds.has(chosen.id)) {
          assignedIds.add(chosen.id);
          assignedSlotIndices.add(sIdx);
          const slot = template[sIdx];
          newStarters[sIdx] = {
            playerId: chosen.id,
            position: slot.position,
            pitchX: slot.pitchX,
            pitchY: slot.pitchY
          };
        }
      }
    });
  }

  // Fill any remaining unassigned outfield slots greedily from candidatePool
  while (assignedSlotIndices.size < template.length) {
    let bestScore = -Infinity;
    let bestCandidate: Player | null = null;
    let bestSlotIdx = -1;

    for (const p of candidatePool) {
      if (assignedIds.has(p.id) || p.position === 'GK') continue;
      for (let sIdx = 0; sIdx < template.length; sIdx++) {
        if (assignedSlotIndices.has(sIdx)) continue;
        const slot = template[sIdx];
        if (slot.position === 'GK') continue;
        const fit = getPositionFitOvr(p, slot.position);
        const sta = 100 - (p.fatigue ?? 0);
        const fitPen = applyFitDiscipline && (fit.fitGrade === 'C' || fit.fitGrade === 'D') ? 500 : 0;
        const staPen = applyStaminaDiscipline && sta < 70 ? 250 : 0;
        const sc = scorePlayerForAutoSlot(p, slot.position, mode, currentTactics.instructions) - fitPen - staPen;
        if (sc > bestScore) {
          bestScore = sc;
          bestCandidate = p;
          bestSlotIdx = sIdx;
        }
      }
    }

    if (!bestCandidate || bestSlotIdx === -1) break;
    assignedIds.add(bestCandidate.id);
    assignedSlotIndices.add(bestSlotIdx);
    const slot = template[bestSlotIdx];
    newStarters[bestSlotIdx] = {
      playerId: bestCandidate.id,
      position: slot.position,
      pitchX: slot.pitchX,
      pitchY: slot.pitchY
    };
  }

  // Fill any edge empty slot ONLY from eligible players
  for (let sIdx = 0; sIdx < template.length; sIdx++) {
    if (!newStarters[sIdx]) {
      const slot = template[sIdx];
      const fallback = candidatePool.find(p => !assignedIds.has(p.id) && (slot.position === 'GK' ? p.position === 'GK' : p.position !== 'GK'));
      if (fallback) assignedIds.add(fallback.id);
      newStarters[sIdx] = {
        playerId: fallback?.id || '',
        position: slot.position,
        pitchX: slot.pitchX,
        pitchY: slot.pitchY
      };
    }
  }

  // 3. Build Balanced Bench (guarantee 1 GK + DF/MF/FW coverage, preferring rested bench impact)
  const remainingHealthy = candidatePool.filter(p => !assignedIds.has(p.id));
  const benchGk = remainingHealthy
    .filter(p => p.position === 'GK')
    .sort((a, b) => scorePlayerForAutoSlot(b, 'GK', mode) - scorePlayerForAutoSlot(a, 'GK', mode))[0];

  const newBench: string[] = [];
  if (benchGk) {
    newBench.push(benchGk.id);
    assignedIds.add(benchGk.id);
  }

  const getBroadLine = (pos: Position): 'DF' | 'MF' | 'FW' => {
    if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'DF';
    if (['ST', 'CF', 'LW', 'RW'].includes(pos)) return 'FW';
    return 'MF';
  };

  const remainingOutfield = remainingHealthy
    .filter(p => p.position !== 'GK' && !assignedIds.has(p.id))
    .sort((a, b) => {
      const aScore = scorePlayerForAutoSlot(a, a.position, mode === 'overall' ? 'overall' : 'balanced', currentTactics.instructions);
      const bScore = scorePlayerForAutoSlot(b, b.position, mode === 'overall' ? 'overall' : 'balanced', currentTactics.instructions);
      return bScore - aScore;
    });

  for (const neededLine of ['DF', 'MF', 'FW'] as const) {
    if (newBench.length >= maxBench) break;
    const bestForLine = remainingOutfield.find(op => !assignedIds.has(op.id) && getBroadLine(op.position) === neededLine);
    if (bestForLine) {
      newBench.push(bestForLine.id);
      assignedIds.add(bestForLine.id);
    }
  }

  for (const op of remainingOutfield) {
    if (newBench.length >= maxBench) break;
    if (assignedIds.has(op.id)) continue;
    newBench.push(op.id);
    assignedIds.add(op.id);
  }

  const newReserves = squadPlayers.filter(p => !assignedIds.has(p.id)).map(p => p.id);

  const syncedCustomPositions: Record<string, FreeCustomPositionCoord> = {};
  newStarters.forEach(s => {
    if (s.playerId) {
      syncedCustomPositions[s.playerId] = {
        x: Math.round((s.pitchX / 100) * 1000) / 1000,
        y: Math.round((s.pitchY / 100) * 1000) / 1000,
        position: s.position
      };
    }
  });

  return {
    ...currentTactics,
    placementMode: currentTactics.placementMode || 'formation',
    customPositions: currentTactics.placementMode === 'free' ? syncedCustomPositions : currentTactics.customPositions,
    lineup: {
      starters: newStarters,
      bench: newBench,
      reserves: newReserves
    }
  };
}

export function getCanonicalPlayerOvr(player: Player): number {
  return Math.max(40, Math.min(99, Math.round(player.exactOvr ?? player.ovr)));
}

export interface FormationRecommendation {
  formation: FormationName;
  score: number;
  xiAvgEffectiveOvr: number;
  naturalMatchCount: number;
  isRecommended: boolean;
  reason: string;
}

export function evaluateAllFormationsForSquad(clubPlayers: Player[]): FormationRecommendation[] {
  const activePool = clubPlayers.filter(p => !p.isRetired);
  const formationKeys = Object.keys(FORMATION_TEMPLATES) as FormationName[];

  const hasExactFit = (p: Player, pos: Position) => {
    const fit = getPositionFitOvr(p, pos);
    return fit.fitGrade === 'S' || fit.fitGrade === 'A';
  };

  const countCapable = (positions: Position[]) =>
    activePool.filter(p => !p.injury?.isInjured && positions.some(pos => hasExactFit(p, pos))).length;

  const cbDepth = countCapable(['CB']);
  const wingDepth = countCapable(['LW', 'RW', 'LM', 'RM']);
  const wbDepth = countCapable(['LWB', 'RWB', 'LB', 'RB']);
  const midDepth = countCapable(['CDM', 'CM', 'CAM']);
  const stDepth = countCapable(['ST', 'CF']);

  const scored: FormationRecommendation[] = formationKeys.map(formation => {
    const template = FORMATION_TEMPLATES[formation];
    const pool = activePool.filter(p => !p.injury?.isInjured && p.injuryStatus !== 'INJURED');
    const fallbackPool = pool.length >= 11 ? pool : activePool;

    const optimal = computeOptimalXiForFormation(template, fallbackPool);
    const xiAvg = optimal.xiAvgEffectiveOvr;
    const naturalCount = optimal.naturalMatchCount;

    const slotCb = template.filter(s => s.position === 'CB').length;
    const slotWing = template.filter(s => ['LW', 'RW', 'LM', 'RM'].includes(s.position)).length;
    const slotSt = template.filter(s => s.position === 'ST' || s.position === 'CF').length;
    const slotMid = template.filter(s => ['CDM', 'CM', 'CAM'].includes(s.position)).length;

    let depthBonus = 0;
    if (slotCb >= 3 && cbDepth < 3) depthBonus -= 3.5;
    else if (slotCb >= 3 && cbDepth >= 4) depthBonus += 0.8;
    if (slotSt >= 2 && stDepth < 2) depthBonus -= 2.5;
    else if (slotSt >= 2 && stDepth >= 3) depthBonus += 0.9;
    if (slotWing >= 2 && wingDepth >= 3) depthBonus += 0.8;
    if (slotMid >= 4 && midDepth >= 5) depthBonus += 0.7;

    const fitBonus = naturalCount * 0.65 - Math.max(0, 11 - naturalCount) * 0.9 - optimal.severeMismatchCount * 1.5;
    const totalScore = Math.round((xiAvg + fitBonus + depthBonus) * 10) / 10;

    let reason = '現在の主力メンバー構成と高適性バランス';
    if (slotCb >= 3 && cbDepth >= 4 && wbDepth >= 2) {
      reason = 'CB層・WB適性選手を活かせる布陣';
    } else if (slotSt >= 2 && stDepth >= 3) {
      reason = '2トップの得点力を最大化する布陣';
    } else if (slotWing >= 2 && wingDepth >= 3) {
      reason = 'ウイング・サイドの層が厚いスカッドに適合';
    } else if (slotMid >= 4 && midDepth >= 5) {
      reason = '中盤の選手層を活かして主導権を握れる布陣';
    } else if (naturalCount >= 10) {
      reason = `先発${naturalCount}/11名が本職・高適性で機能`;
    }

    return {
      formation,
      score: totalScore,
      xiAvgEffectiveOvr: xiAvg,
      naturalMatchCount: naturalCount,
      isRecommended: false,
      reason
    };
  });

  // Sort strictly descending by displayed xiAvgEffectiveOvr so top recommendations always appear in decreasing OVR order
  scored.sort((a, b) => b.xiAvgEffectiveOvr - a.xiAvgEffectiveOvr || b.naturalMatchCount - a.naturalMatchCount || b.score - a.score);
  for (let i = 0; i < Math.min(3, scored.length); i++) {
    scored[i].isRecommended = true;
  }
  return scored;
}


