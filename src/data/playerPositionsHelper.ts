import { Position, Player, PlayStyle } from '../types/game';

// Known real-world versatility registry for famous players
const FAMOUS_PLAYERS_VERSATILITY: Record<string, Position[]> = {
  // --- Japanese Stars ---
  '久保 建英': ['LW', 'CAM', 'CF', 'RM'],
  '三笘 薫': ['LM', 'RW', 'CAM'],
  '遠藤 航': ['CM', 'CB'],
  '佐野 海舟': ['CM', 'CB', 'RB'],
  '大迫 勇也': ['CF', 'CAM'],
  '武藤 嘉紀': ['ST', 'LW', 'RM', 'CF'],
  '酒井 高徳': ['LB', 'RWB', 'LWB', 'CDM'],
  '初瀬 亮': ['LWB', 'LM', 'RB'],
  '伊藤 洋輝': ['LB', 'LWB'],
  '冨安 健洋': ['RB', 'LB', 'CB'],
  '前田 大然': ['ST', 'CF', 'RW'],
  '伊東 純也': ['RM', 'LW', 'RWB'],
  '堂安 律': ['CAM', 'RM', 'LW'],
  '南野 拓実': ['LW', 'ST', 'CF', 'RW'],
  '鎌田 大地': ['CM', 'CF', 'LW'],
  '守田 英正': ['CDM', 'CAM'],
  '田中 碧': ['CDM', 'CAM'],
  '旗手 怜央': ['CAM', 'LB', 'LW'],
  '中村 敬斗': ['LM', 'ST', 'RW'],
  '小川 航基': ['CF'],
  '上田 綺世': ['CF'],
  '相馬 勇紀': ['RW', 'LM', 'LWB'],
  '細谷 真大': ['CF', 'RW'],
  '渡辺 皓太': ['CDM', 'CAM'],
  '喜田 拓也': ['CM'],
  'アンデルソン・ロペス': ['CF', 'RW'],
  'エウベル': ['RW', 'LM', 'CF'],
  'ヤン・マテウス': ['LW', 'RM'],
  'エドゥアルド': ['LB'],
  '畠中 槙之輔': ['CDM'],
  '谷口 彰悟': ['CDM'],
  '中山 雄太': ['CB', 'LWB'],
  '町田 浩樹': ['LB'],
  '渡辺 剛': ['RB'],
  '毎熊 晟矢': ['RWB', 'RM', 'RW'],
  '菅原 由勢': ['RWB', 'RM', 'RW'],
  '佐々木 大樹': ['CAM', 'CM', 'CF', 'LW'],
  '井手口 陽介': ['CDM', 'CAM'],
  '扇原 貴宏': ['CB', 'CM'],
  '宮代 大聖': ['CF', 'LW', 'RW', 'CAM'],
  '家長 昭博': ['RW', 'CAM', 'RM'],
  '脇坂 泰斗': ['CAM', 'CM', 'LW'],
  'マテウス・サヴィオ': ['CAM', 'LW', 'RW', 'CM'],
  '師岡 柊生': ['CF', 'CAM'],
  '名古 新太郎': ['CF', 'ST'],
  '三井寺 眞': ['LW', 'RW', 'CM'],

  // --- European Elite Stars ---
  'Bukayo Saka': ['RM', 'LW', 'RWB'],
  'Martin Ødegaard': ['CM', 'RW'],
  'Martin Odegaard': ['CM', 'RW'],
  'Declan Rice': ['CM', 'CB'],
  'William Saliba': ['RB'],
  'Gabriel Magalhães': ['LB'],
  'Kai Havertz': ['CF', 'CAM', 'RW'],
  'Leandro Trossard': ['CF', 'ST', 'CAM', 'RW'],
  'Gabriel Martinelli': ['ST', 'RW'],
  'Rodri': ['CM', 'CB'],
  'Kevin De Bruyne': ['CM', 'RW', 'CAM'],
  'Erling Haaland': ['CF'],
  'Phil Foden': ['RW', 'LW', 'CM', 'CAM'],
  'Bernardo Silva': ['RW', 'CAM', 'RM', 'CM'],
  'Mohamed Salah': ['ST', 'CF', 'RM'],
  'Trent Alexander-Arnold': ['RWB', 'CM', 'CDM'],
  'Jude Bellingham': ['CM', 'CF', 'ST'],
  'Vinícius Júnior': ['ST', 'CF', 'RW'],
  'Vinicius Junior': ['ST', 'CF', 'RW'],
  'Kylian Mbappé': ['LW', 'CF'],
  'Kylian Mbappe': ['LW', 'CF'],
  'Federico Valverde': ['RW', 'RM', 'RB'],
  'Eduardo Camavinga': ['CM', 'LB', 'LWB'],
  'Aurélien Tchouaméni': ['CM', 'CB'],
  'Aurelien Tchouameni': ['CM', 'CB'],
  'Dani Carvajal': ['RWB', 'CB'],
  'Lamine Yamal': ['RM', 'LW', 'CAM'],
  'Pedri': ['CAM', 'LW'],
  'Gavi': ['CAM', 'LW', 'CDM'],
  'Robert Lewandowski': ['CF'],
  'Raphinha': ['RW', 'CF', 'ST'],
  'Matheus Cunha': ['CF', 'LW'],
  'Jules Koundé': ['CB', 'RWB'],
  'Jules Kounde': ['CB', 'RWB'],
  'Alejandro Balde': ['LWB', 'LM'],
  'Jamal Musiala': ['LW', 'CM', 'RW'],
  'Florian Wirtz': ['LW', 'RW', 'CM'],
  'Harry Kane': ['CF', 'CAM'],
  'Joshua Kimmich': ['RB', 'CM', 'RWB'],
  'Alphonso Davies': ['LWB', 'LM', 'LW'],
  'Dominik Szoboszlai': ['CDM', 'RB', 'CM', 'RW'],
  'Jurriën Timber': ['RB', 'CB'],
  'Jurrien Timber': ['RB', 'CB'],
  'Son Heung-min': ['CF', 'LW', 'RW', 'ST'],
  'Cole Palmer': ['CAM', 'RW', 'RM', 'CF']
};

export function isNagoShintaro(player: { id?: string; name?: string }): boolean {
  const n = player.name || '';
  return player.id === 'JP_J1_000071' || n.includes('名古') || n.toLowerCase().includes('shintaro nago');
}

export function playerHasCfAptitude(player: {
  position: Position;
  altPositions?: Position[];
  secondaryPositions?: Position[];
  preferredPositions?: Position[];
  positionProficiency?: Partial<Record<Position, number>>;
}): boolean {
  if (player.position === 'CF') return true;
  if (player.preferredPositions?.includes('CF') || player.preferredPositions?.includes('ST')) return true;
  if (player.altPositions?.includes('ST') || player.secondaryPositions?.includes('ST')) return true;
  if ((player.positionProficiency?.CF ?? 0) >= 0.96) return true;
  return false;
}

/**
 * Procedurally derive realistic alternative positions based on player attributes, position, foot, and playstyle
 */
export function deriveRealisticAltPositions(
  position: Position,
  preferredFoot: '右' | '左' | '両足' = '右',
  playstyle?: PlayStyle,
  playerName?: string
): Position[] {
  // 1. Check known stars dictionary first
  if (playerName) {
    for (const [key, alts] of Object.entries(FAMOUS_PLAYERS_VERSATILITY)) {
      if (playerName.includes(key) || key.includes(playerName)) {
        return alts.filter(p => p !== position);
      }
    }
  }

  // 2. Procedural realistic positions based on tactical archetype
  const alts: Position[] = [];

  switch (position) {
    case 'GK':
      return []; // Goalkeepers only play GK

    case 'CB':
      // Center backs frequently cover full-back or defensive midfield
      if (preferredFoot === '左') {
        alts.push('LB');
        if (playstyle === 'ボール運べるCB' || playstyle === 'アンカー') {
          alts.push('CDM');
        }
      } else {
        if (playstyle === 'ボール運べるCB' || playstyle === 'アンカー') {
          alts.push('CDM', 'RB');
        } else {
          alts.push('RB', 'CDM');
        }
      }
      break;

    case 'LB':
      // Left backs naturally play Left Wing Back and Left Midfield
      alts.push('LWB');
      if (playstyle === '守備的SB' || playstyle === 'ボール運べるCB') {
        alts.push('CB');
      } else {
        alts.push('LM');
        if (preferredFoot === '右' || preferredFoot === '両足') {
          alts.push('RB');
        }
      }
      break;

    case 'RB':
      // Right backs naturally play Right Wing Back and Right Midfield
      alts.push('RWB');
      if (playstyle === '守備的SB' || playstyle === 'ボール運べるCB') {
        alts.push('CB');
      } else {
        alts.push('RM');
        if (preferredFoot === '左' || preferredFoot === '両足') {
          alts.push('LB');
        }
      }
      break;

    case 'LWB':
      alts.push('LB', 'LM', 'LW');
      break;

    case 'RWB':
      alts.push('RB', 'RM', 'RW');
      break;

    case 'CDM':
      alts.push('CM');
      if (playstyle === 'アンカー' || playstyle === 'ボール運べるCB') {
        alts.push('CB');
      } else {
        alts.push('CAM');
      }
      break;

    case 'CM':
      alts.push('CDM', 'CAM');
      if (playstyle === 'ボックストゥボックス') {
        alts.push('LM', 'RM');
      }
      break;

    case 'CAM':
      alts.push('CM', 'CF');
      if (playstyle === 'チャンスメイカー') {
        alts.push('LW', 'RW');
      } else if (playstyle === 'ゴールゲッター' || playstyle === 'シャドーストライカー') {
        alts.push('ST');
      }
      break;

    case 'LM':
      alts.push('LW', 'LWB', 'CM');
      if (preferredFoot === '右' || preferredFoot === '両足') {
        alts.push('RM');
      }
      break;

    case 'RM':
      alts.push('RW', 'RWB', 'CM');
      if (preferredFoot === '左' || preferredFoot === '両足') {
        alts.push('LM');
      }
      break;

    case 'LW':
      // Modern wingers are highly versatile across flanks and attack
      alts.push('RW', 'LM', 'CF');
      if (playstyle === 'ゴールゲッター' || playstyle === 'ラインブレイカー') {
        alts.push('ST');
      } else {
        alts.push('CAM');
      }
      break;

    case 'RW':
      alts.push('LW', 'RM', 'CAM');
      if (playstyle === 'ゴールゲッター' || playstyle === 'ラインブレイカー') {
        alts.push('ST');
      } else {
        alts.push('CF');
      }
      break;

    case 'CF':
      alts.push('ST', 'CAM', 'LW', 'RW');
      break;

    case 'ST':
      alts.push('CF');
      if (playstyle === '俊足ドリブラー' || playstyle === 'スピードスター' || playstyle === 'ラインブレイカー') {
        alts.push('LW', 'RW');
      } else if (playstyle === 'チャンスメイカー' || playstyle === 'シャドーストライカー') {
        alts.push('CAM');
      }
      break;
  }

  // Remove own position and duplicates
  return Array.from(new Set(alts)).filter(p => p !== position);
}

/**
 * Derives historical positions a player has played earlier in their career
 */
export function deriveRealisticHistoricalPositions(
  position: Position,
  altPositions: Position[] = [],
  age: number = 25,
  name?: string
): Position[] {
  if (position === 'GK') return [];

  const historical: Position[] = [];

  // 1. Check known historical stars transitions
  if (name) {
    if (name.includes('久保') || name.includes('Kubo')) historical.push('CAM', 'ST');
    if (name.includes('三笘') || name.includes('Mitoma')) historical.push('LWB', 'ST');
    if (name.includes('遠藤') || name.includes('Endo')) historical.push('CB', 'RB');
    if (name.includes('冨安') || name.includes('Tomiyasu')) historical.push('CB', 'CDM');
    if (name.includes('菅原') || name.includes('Sugawara')) historical.push('CB', 'RM');
    if (name.includes('堂安') || name.includes('Doan')) historical.push('CAM', 'ST');
    if (name.includes('南野') || name.includes('Minamino')) historical.push('ST', 'LW');
    if (name.includes('Haaland')) historical.push('LW');
    if (name.includes('Mbappé') || name.includes('Mbappe')) historical.push('RW', 'ST');
    if (name.includes('Rice')) historical.push('CB');
    if (name.includes('Bellingham')) historical.push('CDM', 'ST');
    if (name.includes('Alexander-Arnold')) historical.push('CM');
    if (name.includes('Saka')) historical.push('LB', 'LWB');
    if (name.includes('Davies')) historical.push('LW', 'LM');
  }

  // 2. Realistic football career progression archetypes for experienced players
  if (age >= 23) {
    switch (position) {
      case 'CB':
        historical.push('CDM');
        break;
      case 'LB':
      case 'RB':
        historical.push('LM', 'RM');
        break;
      case 'CDM':
        historical.push('CM', 'CB');
        break;
      case 'CM':
        historical.push('CAM', 'CDM');
        break;
      case 'CAM':
        historical.push('CM', 'CF', 'LW', 'RW');
        break;
      case 'LW':
      case 'RW':
        historical.push('LM', 'RM', 'CAM');
        break;
      case 'ST':
      case 'CF':
        historical.push('LW', 'RW', 'CAM');
        break;
      case 'LM':
      case 'RM':
        historical.push('LW', 'RW', 'LB', 'RB');
        break;
    }
  }

  // Filter out primary and existing alternative positions
  const excludeSet = new Set([position, ...altPositions]);
  return Array.from(new Set(historical)).filter(p => !excludeSet.has(p));
}

/**
 * Calculates continuous position proficiency ratio (0.0 to 1.0)
 */
export function getPositionGroup(pos: Position): 'GK' | 'DF' | 'MF' | 'FW' {
  if (pos === 'GK') return 'GK';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'DF';
  if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(pos)) return 'MF';
  return 'FW';
}

type ProficiencyPlayerInput = {
  id?: string;
  name?: string;
  position: Position;
  altPositions?: Position[];
  secondaryPositions?: Position[];
  preferredPositions?: Position[];
  historicalPositions?: Position[];
  positionProficiency?: Partial<Record<Position, number>>;
};

export function calculatePlayerPositionProficiency(
  player: ProficiencyPlayerInput
): Partial<Record<Position, number>>;
export function calculatePlayerPositionProficiency(
  player: ProficiencyPlayerInput,
  targetPos: Position
): number;
export function calculatePlayerPositionProficiency(
  player: ProficiencyPlayerInput,
  targetPos?: Position
): Partial<Record<Position, number>> | number {
  if (player.position === 'GK') {
    if (targetPos) {
      return targetPos === 'GK' ? 1.0 : 0.25;
    }
    return { GK: 1.0 };
  }

  if (targetPos) {
    if (targetPos === 'GK') return 0.25;
    if (targetPos === player.position) return 1.0;
    const precomputed = player.positionProficiency?.[targetPos];
    if (typeof precomputed === 'number') {
      if (targetPos === 'CM' && isNagoShintaro(player)) return Math.min(precomputed, 0.92);
      if (targetPos === 'ST' && playerHasCfAptitude(player)) return Math.min(0.95, Math.max(precomputed, 0.95));
      return Math.min(0.95, precomputed);
    }
  }

  const hashSeed = (str: string): number => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  };
  const microJitter = (pos: Position, span: number = 3): number => {
    const h = hashSeed(`${player.id || player.name}:${pos}`);
    return (h % span) * 0.01; // 0.00 .. (span-1)*0.01
  };

  const map: Partial<Record<Position, number>> = {};

  // 1. Primary position (100% capacity)
  map[player.position] = 1.0;

  // Preserve any explicitly pre-seeded non-uniform proficiencies from roster data (clamped <= 95% for non-primary)
  if (player.positionProficiency) {
    (Object.entries(player.positionProficiency) as [Position, number][]).forEach(([pos, val]) => {
      if (pos !== 'GK' && typeof val === 'number') {
        map[pos] = pos === player.position ? 1.0 : Math.min(0.95, val);
      }
    });
  }

  const isDefPos = (p: Position) => ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p);
  const isMidPos = (p: Position) => ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(p);
  const isFwdPos = (p: Position) => ['LW', 'RW', 'CF', 'ST'].includes(p);

  const sectorOf = (p: Position): 'DEF' | 'MID' | 'FWD' | 'GK' =>
    p === 'GK' ? 'GK' : isDefPos(p) ? 'DEF' : isMidPos(p) ? 'MID' : 'FWD';

  const posDistance = (a: Position, b: Position): number => {
    const coords: Record<Position, [number, number]> = {
      GK: [50, 96],
      CB: [50, 78], LB: [16, 74], RB: [84, 74], LWB: [12, 62], RWB: [88, 62],
      CDM: [50, 62], CM: [50, 48], LM: [16, 46], RM: [84, 46], CAM: [50, 34],
      LW: [18, 26], RW: [82, 26], CF: [50, 22], ST: [50, 14]
    };
    const [ax, ay] = coords[a];
    const [bx, by] = coords[b];
    return Math.hypot(ax - bx, ay - by);
  };

  // 2. Alternative positions (differentiated per player, NOT flat 98%)
  const alts = (player.altPositions && player.altPositions.length > 0)
    ? player.altPositions
    : (player.secondaryPositions || []);
  alts.forEach((pos, idx) => {
    if (pos === 'GK' || map[pos] !== undefined) return;
    const dist = posDistance(player.position, pos);
    const sameSec = sectorOf(player.position) === sectorOf(pos);
    // Closest primary sub-pos ~93-95%, 2nd alt ~90-93%, wider/farther alt ~84-90%
    let base = sameSec ? 0.95 : 0.92;
    if (idx === 1) base -= 0.02;
    else if (idx >= 2) base -= 0.04;
    if (dist > 45) base -= 0.03;
    else if (dist > 30) base -= 0.01;
    const val = Math.max(0.84, Math.min(0.95, Math.round((base - microJitter(pos, 2)) * 100) / 100));
    map[pos] = val;
  });

  // 3. Historical positions (89% - 94%)
  const historical = player.historicalPositions || [];
  historical.forEach((pos, idx) => {
    if (pos === 'GK' || map[pos] !== undefined) return;
    const val = Math.max(0.86, Math.min(0.94, Math.round((0.92 - Math.min(idx, 2) * 0.02 - microJitter(pos, 2)) * 100) / 100));
    map[pos] = val;
  });

  // 4. Closely related compatible positions (86% - 92%, NOT automatic 100% for CAM->ST)
  const relatedRoles: Record<Position, Position[]> = {
    GK: [],
    CB: ['LB', 'RB', 'CDM'],
    LB: ['LWB', 'LM', 'CB'],
    RB: ['RWB', 'RM', 'CB'],
    LWB: ['LB', 'LM', 'LW'],
    RWB: ['RB', 'RM', 'RW'],
    CDM: ['CM', 'CB'],
    CM: ['CDM', 'CAM', 'LM', 'RM'],
    CAM: ['CM', 'LW', 'RW', 'CF', 'ST'],
    LM: ['LW', 'LWB', 'CM'],
    RM: ['RW', 'RWB', 'CM'],
    LW: ['LM', 'RW', 'CF', 'CAM'],
    RW: ['RM', 'LW', 'CF', 'CAM'],
    CF: ['ST', 'CAM', 'LW', 'RW'],
    ST: ['CF', 'LW', 'RW']
  };

  const related = relatedRoles[player.position] || [];
  related.forEach((pos, idx) => {
    if (pos === 'GK' || map[pos] !== undefined) return;
    const sameSec = sectorOf(player.position) === sectorOf(pos);
    // Adjacent same-sector ~89-92%, adjacent cross-sector (e.g. CAM->ST, CB->CDM) ~86-90%
    let base = sameSec ? 0.91 : 0.88;
    if (idx >= 2) base -= 0.02;
    const val = Math.max(0.83, Math.min(0.92, Math.round((base - microJitter(pos, 2)) * 100) / 100));
    map[pos] = val;
  });

  // 5. Remaining positions with strict sector & distance penalties (severe mismatch <= 74% RED!)
  const mySec = sectorOf(player.position);
  const ALL_POSITIONS: Position[] = ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'CF', 'ST'];
  ALL_POSITIONS.forEach(pos => {
    if (pos === 'GK' || map[pos] !== undefined) return;
    const targetSec = sectorOf(pos);
    const dist = posDistance(player.position, pos);
    let score: number;
    if (mySec === targetSec) {
      // Same sector but not listed as alt/related (e.g., LB->RB or CDM->CAM)
      score = dist > 55 ? 0.79 : dist > 35 ? 0.82 : 0.85;
    } else if ((mySec === 'DEF' && targetSec === 'FWD') || (mySec === 'FWD' && targetSec === 'DEF')) {
      // Severe out-of-position (CB<->ST, RW<->CB, LW<->CB, RB<->ST, etc.) -> RED (60% - 71%)
      score = dist > 70 ? 0.61 : dist > 55 ? 0.64 : 0.68;
      // Wing-back vs same-flank winger slightly less catastrophic than CB<->ST
      if (
        (player.position === 'LWB' && pos === 'LW') || (player.position === 'LW' && pos === 'LWB') ||
        (player.position === 'RWB' && pos === 'RW') || (player.position === 'RW' && pos === 'RWB')
      ) {
        score = 0.78;
      } else if (
        (player.position === 'LB' && pos === 'LW') || (player.position === 'LW' && pos === 'LB') ||
        (player.position === 'RB' && pos === 'RW') || (player.position === 'RW' && pos === 'RB')
      ) {
        score = 0.76;
      }
    } else {
      // Adjacent sector (DEF<->MID or MID<->FWD)
      if (dist > 60) {
        score = 0.71; // e.g., CB->LM/RM, LB->CAM, CDM->RW => RED
      } else if (dist > 45) {
        score = 0.74; // e.g., CB->CAM, CDM->ST => RED/borderline
      } else {
        score = 0.79; // e.g., CM->LW/RW, LB->CDM => YELLOW
      }
    }
    map[pos] = Math.max(0.58, Math.min(0.86, Math.round((score - microJitter(pos, 2)) * 100) / 100));
  });

  // Global rule: Players with CF aptitude get high ST aptitude (95% non-primary cap, 100% if primary ST)
  if (playerHasCfAptitude({ ...player, positionProficiency: map })) {
    map.ST = player.position === 'ST' ? 1.0 : 0.95;
  }

  // Specific rule: Shintaro Nago CM proficiency capped at B (<= 0.92)
  if (isNagoShintaro(player)) {
    map.CM = Math.min(map.CM ?? 0.92, 0.92);
  }

  // Strict global cap: every non-primary position <= 0.95
  (Object.keys(map) as Position[]).forEach(pos => {
    if (pos !== player.position && typeof map[pos] === 'number') {
      map[pos] = Math.min(0.95, map[pos] as number);
    }
  });

  if (targetPos) {
    return map[targetPos] ?? (targetPos === player.position ? 1.0 : 0.65);
  }

  return map;
}

export interface PlayablePositionGrade {
  position: Position;
  grade: 'S' | 'A' | 'B' | 'C';
  symbol: '◎' | '○' | '△';
  label: string;
  category: '本職' | 'サブ適性' | '過去の経験ポジション' | '類似・起用可能';
  proficiencyPercent: number;
}

/**
 * Returns all playable positions for a player with football-realistic grades
 */
export function getPlayablePositionsWithGrades(player: Player): PlayablePositionGrade[] {
  const result: PlayablePositionGrade[] = [];
  const nagoFlag = isNagoShintaro(player);
  const hasCf = playerHasCfAptitude(player);

  const addOrUpgradeGrade = (entry: PlayablePositionGrade) => {
    // Shintaro Nago CM cap: strictly B max
    if (nagoFlag && entry.position === 'CM') {
      entry = {
        position: 'CM',
        grade: 'B',
        symbol: '△',
        label: '類似ポジション・戦術的起用可 (92%)',
        category: '類似・起用可能',
        proficiencyPercent: 92
      };
    }
    const idx = result.findIndex(r => r.position === entry.position);
    if (idx === -1) {
      result.push(entry);
    } else {
      const rank = { S: 4, A: 3, B: 2, C: 1 };
      if (rank[entry.grade] > rank[result[idx].grade]) {
        result[idx] = entry;
      }
    }
  };

  // 1. Primary position (◎ 本職 - Grade S)
  addOrUpgradeGrade({
    position: player.position,
    grade: 'S',
    symbol: '◎',
    label: '本職・最高適性 (100%)',
    category: '本職',
    proficiencyPercent: 100
  });

  // Global rule: CF aptitude -> ST is Grade A (95% non-primary cap; Grade S only if primary ST)
  if (hasCf && player.position !== 'GK' && player.position !== 'ST') {
    addOrUpgradeGrade({
      position: 'ST',
      grade: 'A',
      symbol: '◎',
      label: 'サブ適性・CF連動ST適性 (95%)',
      category: 'サブ適性',
      proficiencyPercent: 95
    });
  }

  // Explicit positionProficiency overrides (>= 0.90), strictly capped at 95% for non-primary
  if (player.position !== 'GK' && player.positionProficiency) {
    (Object.entries(player.positionProficiency) as [Position, number][]).forEach(([pos, val]) => {
      if (pos === 'GK' || pos === player.position || typeof val !== 'number') return;
      const capped = Math.min(0.95, val);
      const pct = Math.round(capped * 100);
      if (capped >= 0.94) {
        addOrUpgradeGrade({
          position: pos,
          grade: 'A',
          symbol: '◎',
          label: `サブ適性・高い適応力 (${pct}%)`,
          category: 'サブ適性',
          proficiencyPercent: pct
        });
      } else if (capped >= 0.92) {
        addOrUpgradeGrade({
          position: pos,
          grade: 'A',
          symbol: '○',
          label: `過去の起用実績・経験ポジション (${pct}%)`,
          category: '過去の経験ポジション',
          proficiencyPercent: pct
        });
      } else if (capped >= 0.90) {
        addOrUpgradeGrade({
          position: pos,
          grade: 'B',
          symbol: '△',
          label: `類似ポジション・戦術的起用可 (${pct}%)`,
          category: '類似・起用可能',
          proficiencyPercent: pct
        });
      }
    });
  }

  // 2. Alternative positions (◎ サブ適性 - Grade A)
  const rawAlts = (player.secondaryPositions && player.secondaryPositions.length > 0)
    ? player.secondaryPositions
    : (player.altPositions && player.altPositions.length > 0)
      ? player.altPositions
      : deriveRealisticAltPositions(player.position, player.preferredFoot, player.playstyle, player.name);

  const alts = nagoFlag ? rawAlts.filter(p => p !== 'CM') : rawAlts;

  const getExactPct = (pos: Position): number => {
    const profMap = player.positionProficiency || calculatePlayerPositionProficiency(player);
    const raw = profMap[pos];
    if (typeof raw === 'number' && raw > 0) {
      return Math.round(raw * 100);
    }
    return 0;
  };

  alts.forEach(pos => {
    if (pos !== player.position && !(nagoFlag && pos === 'CM')) {
      const pct = getExactPct(pos) || 95;
      addOrUpgradeGrade({
        position: pos,
        grade: 'A',
        symbol: '◎',
        label: `サブ適性・高い適応力 (${pct}%)`,
        category: 'サブ適性',
        proficiencyPercent: pct
      });
    }
  });

  // 3. Historical positions (○ 過去の経験ポジション)
  const rawHistorical = (player.historicalPositions && player.historicalPositions.length > 0)
    ? player.historicalPositions
    : deriveRealisticHistoricalPositions(player.position, alts, player.age, player.name);
  const historical = nagoFlag ? rawHistorical.filter(p => p !== 'CM') : rawHistorical;

  historical.forEach(pos => {
    if (pos !== player.position && !(nagoFlag && pos === 'CM')) {
      const pct = getExactPct(pos) || 92;
      addOrUpgradeGrade({
        position: pos,
        grade: 'A',
        symbol: '○',
        label: `過去の起用実績・経験ポジション (${pct}%)`,
        category: '過去の経験ポジション',
        proficiencyPercent: pct
      });
    }
  });

  // 4. Closely related compatible roles (△ 類似・起用可能 - Grade B)
  const relatedRoles: Record<Position, Position[]> = {
    GK: [],
    CB: ['LB', 'RB', 'CDM'],
    LB: ['LWB', 'LM', 'CB'],
    RB: ['RWB', 'RM', 'CB'],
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

  const compatibles = relatedRoles[player.position] || [];
  compatibles.forEach(pos => {
    const pct = getExactPct(pos) || 85;
    addOrUpgradeGrade({
      position: pos,
      grade: 'B',
      symbol: '△',
      label: `類似ポジション・戦術的起用可 (${pct}%)`,
      category: '類似・起用可能',
      proficiencyPercent: pct
    });
  });

  if (nagoFlag) {
    const cmIdx = result.findIndex(r => r.position === 'CM');
    const cmPct = Math.min(92, getExactPct('CM') || 92);
    const cappedCm: PlayablePositionGrade = {
      position: 'CM',
      grade: 'B',
      symbol: '△',
      label: `類似ポジション・戦術的起用可 (${cmPct}%)`,
      category: '類似・起用可能',
      proficiencyPercent: cmPct
    };
    if (cmIdx >= 0) result[cmIdx] = cappedCm;
    else result.push(cappedCm);
  }

  return result;
}

/**
 * Ensures player object has complete position flexibility fields populated
 */
export function ensurePlayerRealisticAltPositions(player: Player): Player {
  const nagoFlag = isNagoShintaro(player);
  const rawAlts = (player.altPositions && player.altPositions.length > 0)
    ? player.altPositions
    : deriveRealisticAltPositions(player.position, player.preferredFoot, player.playstyle, player.name);

  const alts = nagoFlag ? rawAlts.filter(p => p !== 'CM') : rawAlts;

  const rawHistorical = (player.historicalPositions && player.historicalPositions.length > 0)
    ? player.historicalPositions
    : deriveRealisticHistoricalPositions(player.position, alts, player.age, player.name);
  const historical = nagoFlag ? rawHistorical.filter(p => p !== 'CM') : rawHistorical;

  const profMap = calculatePlayerPositionProficiency({
    id: player.id,
    name: player.name,
    position: player.position,
    altPositions: alts,
    secondaryPositions: nagoFlag ? (player.secondaryPositions || alts).filter(p => p !== 'CM') : player.secondaryPositions,
    preferredPositions: player.preferredPositions,
    historicalPositions: historical,
    positionProficiency: player.positionProficiency
  });

  return {
    ...player,
    preferredPositions: player.preferredPositions || [player.position],
    secondaryPositions: nagoFlag ? (player.secondaryPositions || alts).filter(p => p !== 'CM') : (player.secondaryPositions || alts),
    historicalPositions: historical,
    positionProficiency: profMap,
    altPositions: alts
  };
}

