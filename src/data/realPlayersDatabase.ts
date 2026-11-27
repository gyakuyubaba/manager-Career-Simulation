import { Player, Position, PlayStyle, PlayerPersonality, PlayerCondition } from '../types/game';
import { calculatePlayerPositionProficiency, deriveRealisticAltPositions } from './playerPositionsHelper';
import { initializePlayerSkills } from '../engine/skillEngine';
import { syncPlayerGkAttributes } from '../engine/valuationEngine';

export function normalizeCompatiblePlaystyle(position: Position, rawPlaystyle?: PlayStyle | string): PlayStyle {
  const allowedByPosition: Record<Position, PlayStyle[]> = {
    GK: ['ショットストッパー', '守備的GK', 'ビルドアップ型GK'],
    CB: ['ハードタックラー', 'ボール運べるCB'],
    LB: ['攻撃的SB', '守備的SB', 'スピードスター', 'バランス型'],
    RB: ['攻撃的SB', '守備的SB', 'スピードスター', 'バランス型'],
    LWB: ['攻撃的SB', '守備的SB', 'スピードスター', 'バランス型'],
    RWB: ['攻撃的SB', '守備的SB', 'スピードスター', 'バランス型'],
    CDM: ['アンカー', 'ハードタックラー', 'ボックストゥボックス', 'チャンスメイカー', 'バランス型'],
    CM: ['ボックストゥボックス', 'チャンスメイカー', 'アンカー', 'ハードタックラー', 'バランス型'],
    CAM: ['チャンスメイカー', 'シャドーストライカー', '俊足ドリブラー', 'ボックストゥボックス', 'バランス型'],
    LM: ['俊足ドリブラー', 'チャンスメイカー', 'スピードスター', 'ボックストゥボックス', 'バランス型'],
    RM: ['俊足ドリブラー', 'チャンスメイカー', 'スピードスター', 'ボックストゥボックス', 'バランス型'],
    LW: ['俊足ドリブラー', 'スピードスター', 'シャドーストライカー', 'チャンスメイカー', 'ゴールゲッター', 'バランス型'],
    RW: ['俊足ドリブラー', 'スピードスター', 'シャドーストライカー', 'チャンスメイカー', 'ゴールゲッター', 'バランス型'],
    CF: ['ゴールゲッター', 'ラインブレイカー', 'シャドーストライカー', 'チャンスメイカー', 'ターゲットマン', 'スピードスター', 'バランス型'],
    ST: ['ゴールゲッター', 'ラインブレイカー', 'ターゲットマン', 'シャドーストライカー', 'スピードスター', 'チャンスメイカー', 'バランス型']
  };
  const allowed = allowedByPosition[position] || ['バランス型'];
  if (rawPlaystyle && (allowed as string[]).includes(rawPlaystyle)) {
    return rawPlaystyle as PlayStyle;
  }
  if (position === 'CB') {
    if (rawPlaystyle === '守備的SB' || rawPlaystyle === 'ハードタックラー' || rawPlaystyle === 'アンカー') {
      return 'ハードタックラー';
    }
    return 'ボール運べるCB';
  }
  if (['LB', 'RB', 'LWB', 'RWB'].includes(position)) {
    if (rawPlaystyle === 'チャンスメイカー' || rawPlaystyle === 'ボール運べるCB') return '攻撃的SB';
    if (rawPlaystyle === 'ハードタックラー' || rawPlaystyle === 'アンカー') return '守備的SB';
    return '攻撃的SB';
  }
  if (['LM', 'RM'].includes(position)) {
    if (rawPlaystyle === '攻撃的SB') return 'スピードスター';
    if (rawPlaystyle === '守備的SB') return 'ボックストゥボックス';
    return '俊足ドリブラー';
  }
  if (position === 'CM') {
    if (rawPlaystyle === 'ボール運べるCB') return 'チャンスメイカー';
    return 'ボックストゥボックス';
  }
  return allowed[0];
}

// Helper to construct fully structured real players
export function makeRealPlayer(
  id: string,
  name: string,
  clubId: string,
  position: Position,
  age: number,
  nationality: string,
  ovr: number,
  potential: number,
  marketValue: number,
  wage: number,
  shirtNumber: number,
  preferredFoot: '右' | '左' | '両足' = '右',
  playstyle: PlayStyle = 'チャンスメイカー',
  param14?: Position[] | PlayerPersonality,
  param15?: Position[] | PlayerPersonality,
  condition: PlayerCondition = 'yellow'
): Player {
  const safePlaystyle = normalizeCompatiblePlaystyle(position, playstyle);
  const isGk = position === 'GK';
  const isDef = ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(position);
  const isMid = ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(position);
  const isFwd = ['ST', 'CF', 'LW', 'RW'].includes(position);

  let resolvedPersonality: PlayerPersonality = 'プロフェッショナル';
  let resolvedAltPositions: Position[] = [];

  if (Array.isArray(param14)) {
    resolvedAltPositions = param14;
    if (typeof param15 === 'string') {
      resolvedPersonality = param15 as PlayerPersonality;
    }
  } else if (typeof param14 === 'string') {
    resolvedPersonality = param14 as PlayerPersonality;
    if (Array.isArray(param15)) {
      resolvedAltPositions = param15;
    }
  }

  // If no alternative positions provided, procedurally derive realistic ones
  if (resolvedAltPositions.length === 0) {
    resolvedAltPositions = deriveRealisticAltPositions(position, preferredFoot, safePlaystyle, name);
  }

  // Derive realistic attributes from OVR and position
  const pace = Math.min(99, Math.max(45, isFwd ? ovr + 2 : isDef ? ovr - 4 : ovr - 2));
  const shooting = Math.min(99, Math.max(30, isFwd ? ovr : isMid ? ovr - 6 : isDef ? ovr - 25 : 18));
  const passing = Math.min(99, Math.max(35, isMid ? ovr + 1 : isFwd ? ovr - 5 : isDef ? ovr - 8 : 45));
  const dribbling = Math.min(99, Math.max(35, isFwd ? ovr + 1 : isMid ? ovr : isDef ? ovr - 12 : 25));
  const defending = Math.min(99, Math.max(25, isDef ? ovr + 2 : position === 'CDM' ? ovr : isMid ? ovr - 12 : 35));
  const physical = Math.min(99, Math.max(45, isDef || position === 'ST' ? ovr : ovr - 3));
  const gk = isGk ? ovr : 12;

  const profMap = calculatePlayerPositionProficiency({
    id,
    name,
    position,
    altPositions: resolvedAltPositions
  });

  const baseFatigue = 4 + ((id.charCodeAt(id.length - 1) + shirtNumber * 3) % 13);
  const rawBasePlayer: Player = {
    id,
    name,
    age,
    birthDate: (() => {
      const hash = (id + name).split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
      const bMonth = ((hash % 12) + 1);
      const bDay = ((hash % 28) + 1);
      // As of 2026-07-01: if birthday has already passed this year (month <= 6), birthYear = 2026 - age.
      // If birthday is later in the year (month >= 7), birthday hasn't occurred yet, so birthYear = 2026 - age - 1 = 2025 - age.
      const bYear = bMonth <= 6 ? (2026 - age) : (2025 - age);
      return `${bYear}-${String(bMonth).padStart(2, '0')}-${String(bDay).padStart(2, '0')}`;
    })(),
    nationality,
    position,
    altPositions: resolvedAltPositions,
    positionProficiency: profMap,
    preferredFoot,
    ovr,
    potential,
    pace,
    shooting,
    passing,
    dribbling,
    defending,
    physical,
    gk,
    marketValue,
    wage,
    contractYears: Math.max(1, Math.min(5, 2028 - (2025 - (id.length % 3)))),
    clubId,
    squadRole: ovr >= 85 ? '絶対的主力' : ovr >= 78 ? '重要選手' : ovr >= 73 ? 'ローテーション' : '控え・バックアップ',
    isLoaned: false,
    playstyle: safePlaystyle,
    personality: resolvedPersonality,
    managerTrust: 85,
    relationships: [],
    condition,
    fatigue: baseFatigue,
    injury: { isInjured: false },
    suspension: { isSuspended: false, matchesRemaining: 0 },
    stats: { appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0 },
    shirtNumber,
    isTransferListed: false,
    isLoanListed: false,
    accumulatedYellowCards: {},
    accumulatedRedCards: {},
    isVerified: true,
    verificationStatus: 'verified'
  };

  const withStamina = ensurePlayerStaminaProfile(rawBasePlayer);
  return syncPlayerGkAttributes(initializePlayerSkills(withStamina));
}

export function deriveRecoveryStateLabel(fatigue: number): '万全' | '良好' | '軽度疲労' | '疲労蓄積' | '限界' {
  const f = Math.max(0, Math.min(100, fatigue || 0));
  if (f <= 12) return '万全';
  if (f <= 28) return '良好';
  if (f <= 48) return '軽度疲労';
  if (f <= 70) return '疲労蓄積';
  return '限界';
}

export function computeIndividualBaseStamina(p: Pick<Player, 'id' | 'name' | 'position' | 'ovr' | 'physical' | 'age' | 'playstyle' | 'personality'>): number {
  const seedStr = `${p.id || ''}_${p.name || ''}`;
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const variance = ((Math.abs(h) % 13) - 6); // -6 .. +6

  if (p.position === 'GK') {
    const gkBase = Math.round(((p.physical || p.ovr || 72) * 0.55) + 32 + variance * 0.7);
    return Math.max(60, Math.min(86, gkBase));
  }

  let roleOffset = 0;
  if (['LWB', 'RWB', 'CM', 'CDM', 'LM', 'RM'].includes(p.position)) roleOffset = 5;
  else if (['LB', 'RB', 'LW', 'RW'].includes(p.position)) roleOffset = 3;
  else if (p.position === 'CAM') roleOffset = 1;

  let styleOffset = 0;
  if (p.playstyle === 'ボックストゥボックス') styleOffset += 5;
  else if (['攻撃的SB', 'スピードスター', 'ラインブレイカー'].includes(p.playstyle || '')) styleOffset += 2;
  else if (['ターゲットマン', 'アンカー'].includes(p.playstyle || '')) styleOffset -= 1;

  if (p.personality === '努力家' || p.personality === 'プロフェッショナル') styleOffset += 2;

  const age = p.age || 25;
  let ageOffset = 0;
  if (age <= 20) ageOffset = -2;
  else if (age <= 27) ageOffset = 2;
  else if (age <= 30) ageOffset = 0;
  else if (age <= 33) ageOffset = -3;
  else ageOffset = -7;

  const physAnchor = p.physical ? Math.round(p.physical * 0.45 + (p.ovr || 72) * 0.50) : (p.ovr || 72);
  return Math.max(60, Math.min(98, physAnchor + roleOffset + styleOffset + ageOffset + variance));
}

export function ensurePlayerStaminaProfile(p: Player): Player {
  const naturalStamina = p.stamina ?? computeIndividualBaseStamina(p);
  const maxStamina = p.maxStamina ?? naturalStamina;
  const fatigue = Math.max(0, Math.min(100, Math.round(p.fatigue ?? 0)));
  const currentAvail = Math.max(0, Math.min(100, 100 - fatigue));
  return {
    ...p,
    stamina: naturalStamina,
    maxStamina,
    matchStartStamina: p.matchStartStamina ?? currentAvail,
    currentMatchStamina: p.currentMatchStamina ?? currentAvail,
    matchEndStamina: p.matchEndStamina ?? currentAvail,
    inMatchStamina: p.inMatchStamina ?? currentAvail,
    accumulatedFatigue: p.accumulatedFatigue ?? fatigue,
    recoveryState: deriveRecoveryStateLabel(fatigue),
    recentMinutesPlayed: p.recentMinutesPlayed ?? 0,
    recentMatchesCount: p.recentMatchesCount ?? (p.recentMatchDates?.length || 0)
  };
}
