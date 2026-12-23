import { ManagerTacticalSliders, TeamTactics } from '../types/game';

export const DEFAULT_TACTICAL_SLIDERS: ManagerTacticalSliders = {
  defensiveLine: 55,
  pressIntensity: 60,
  buildUp: 35,
  attackingWidth: 55,
  tempo: 50
};

export const clampSlider = (v: number): number =>
  Math.max(10, Math.min(95, Math.round(Number.isFinite(v) ? v : 50)));

export function getInstructionAnchorSliders(
  instructions?: Partial<TeamTactics['instructions']>
): ManagerTacticalSliders {
  const defLine = String(instructions?.defensiveLine || '標準');
  const pressInt = String(instructions?.pressIntensity || '標準的');
  const attStyle = String(instructions?.attackingStyle || '');
  const defStyle = String(instructions?.defensiveStyle || '');
  const tempoStr = String(instructions?.tempo || '標準');
  const counterStr = String(instructions?.counterUrgency || '');

  let defensiveLine = 52;
  if (defLine.includes('超ハイライン')) defensiveLine = 88;
  else if (defLine.includes('ハイライン')) defensiveLine = 74;
  else if (defLine.includes('ディープライン') || defLine.includes('低め')) defensiveLine = 26;
  else if (defLine.includes('可変')) defensiveLine = 56;

  let pressIntensity = 52;
  if (pressInt.includes('非常に激しい') || pressInt.includes('相手CB・GK')) pressIntensity = 84;
  else if (pressInt.includes('セカンドボール')) pressIntensity = 64;
  else if (pressInt.includes('自陣引き気味') || pressInt.includes('控えめ')) pressIntensity = 26;
  else if (defStyle.includes('ゲーゲンプレス') || defStyle.includes('オールコート')) pressIntensity = 82;
  else if (defStyle.includes('ローブロック') || defStyle.includes('カテナチオ')) pressIntensity = 28;

  let buildUp = 48;
  if (attStyle.includes('ティキタカ')) buildUp = 18;
  else if (attStyle.includes('ポゼッション') || attStyle.includes('偽9番')) buildUp = 28;
  else if (attStyle.includes('ポジショナル')) buildUp = 35;
  else if (attStyle.includes('ロングボール')) buildUp = 86;
  else if (attStyle.includes('ダイレクト・カウンター')) buildUp = 72;
  else if (counterStr.includes('一度落ち着いて') || counterStr.includes('ボールキープ')) buildUp = 34;

  let attackingWidth = 52;
  if (attStyle.includes('サイド攻撃') || counterStr.includes('サイド高速展開')) attackingWidth = 78;
  else if (attStyle.includes('中央突破') || attStyle.includes('ティキタカ')) attackingWidth = 32;
  else if (attStyle.includes('ポジショナル') || attStyle.includes('ハーフスペース')) attackingWidth = 60;

  let tempo = 52;
  if (tempoStr.includes('電光石火') || tempoStr.includes('超ハイテンポ')) tempo = 88;
  else if (tempoStr.includes('高速テンポ') || tempoStr.includes('速い')) tempo = 72;
  else if (tempoStr.includes('じっくり')) tempo = 28;
  else if (tempoStr.includes('緩急コントロール')) tempo = 44;

  return {
    defensiveLine,
    pressIntensity,
    buildUp,
    attackingWidth,
    tempo
  };
}

export function resolveEffectiveSliders(tactics?: Partial<TeamTactics>): ManagerTacticalSliders {
  if (tactics?.sliders) {
    return {
      defensiveLine: clampSlider(tactics.sliders.defensiveLine),
      pressIntensity: clampSlider(tactics.sliders.pressIntensity),
      buildUp: clampSlider(tactics.sliders.buildUp),
      attackingWidth: clampSlider(tactics.sliders.attackingWidth),
      tempo: clampSlider(tactics.sliders.tempo)
    };
  }
  return getInstructionAnchorSliders(tactics?.instructions);
}

/**
 * Keeps categorical TeamTactics['instructions'] broadly aligned when a user drags
 * any of the 5 numeric sliders so labels, commentary, and AI previews stay coherent.
 */
export function syncInstructionsFromSliders(
  sliders: ManagerTacticalSliders,
  prev: TeamTactics['instructions']
): TeamTactics['instructions'] {
  const next = { ...prev };

  // Defensive line label sync
  if (sliders.defensiveLine >= 82) next.defensiveLine = '超ハイライン・オフサイドトラップ特化';
  else if (sliders.defensiveLine >= 64) next.defensiveLine = 'ハイライン';
  else if (sliders.defensiveLine <= 36) next.defensiveLine = 'ディープライン';
  else if (next.defensiveLine !== '可変ディフェンスライン') next.defensiveLine = '標準';

  // Press intensity label sync
  if (sliders.pressIntensity >= 76) {
    next.pressIntensity = next.pressIntensity === '相手CB・GK限定猛プレス' ? '相手CB・GK限定猛プレス' : '非常に激しい';
  } else if (sliders.pressIntensity <= 36) {
    next.pressIntensity = '自陣引き気味';
  } else if (next.pressIntensity !== 'セカンドボール回収特化') {
    next.pressIntensity = '標準的';
  }

  // Tempo label sync
  if (sliders.tempo >= 82) next.tempo = '電光石火・超ハイテンポ';
  else if (sliders.tempo >= 64) next.tempo = '高速テンポ';
  else if (sliders.tempo <= 36) next.tempo = 'じっくりビルドアップ';
  else if (next.tempo !== '緩急コントロール・ゲーム支配') next.tempo = '標準';

  return next;
}

export interface TacticalSliderEffects {
  /** Multiplicative modifier on team attack rating (neutral = 1.0) */
  attackMult: number;
  /** Multiplicative modifier on team defense rating (neutral = 1.0) */
  defenseMult: number;
  /** Additive possession percentage points (neutral = 0) */
  possessionBonus: number;
  /** Multiplicative modifier on match chance/shot frequency (neutral = 1.0) */
  tempoPaceMult: number;
  /** Multiplicative modifier on counter-attack danger (neutral = 1.0) */
  counterDangerMult: number;
  /** Multiplicative modifier on match stamina consumption (neutral = 1.0) */
  fatigueMult: number;
  /** Multiplicative modifier on injury risk (neutral = 1.0) */
  injuryRiskMult: number;
  /** Multiplicative modifier on team foul probability (neutral = 1.0) */
  foulRateMult: number;
  /** Multiplicative modifier on team corner generation (neutral = 1.0) */
  cornerRateMult: number;
  /** Additive pass accuracy percentage points (neutral = 0) */
  passAccuracyDelta: number;
  /** Multiplicative modifier on completed pass count (neutral = 1.0) */
  passVolumeMult: number;
  /** Multiplicative weight for wide players (LW/RW/LM/RM/LB/RB/LWB/RWB) in assists */
  wideAssistMult: number;
}

/**
 * Computes continuous, balanced match simulation modifiers from the 5 sliders.
 * When `anchor` is supplied (the instruction preset's baseline anchor), the effect
 * reflects only the fine delta from that anchor to prevent double-counting with
 * categorical instruction bonuses and preserve calibrated global scorelines.
 */
export function computeTacticalSliderEffects(
  sliders: ManagerTacticalSliders,
  context?: {
    wingCount?: number;
    centralCount?: number;
    anchor?: ManagerTacticalSliders;
  }
): TacticalSliderEffects {
  const ref = context?.anchor || {
    defensiveLine: 52,
    pressIntensity: 52,
    buildUp: 50,
    attackingWidth: 52,
    tempo: 52
  };

  // Normalized deltas in roughly [-1, +1]
  const dLine = (clampSlider(sliders.defensiveLine) - ref.defensiveLine) / 40;
  const dPress = (clampSlider(sliders.pressIntensity) - ref.pressIntensity) / 40;
  const dBuild = (clampSlider(sliders.buildUp) - ref.buildUp) / 40; // negative = short, positive = long
  const dWidth = (clampSlider(sliders.attackingWidth) - ref.attackingWidth) / 40; // negative = narrow, positive = wide
  const dTempo = (clampSlider(sliders.tempo) - ref.tempo) / 40;

  // Absolute normalized values relative to league midpoint 52 (for fatigue, fouls, pass accuracy, corners, etc.)
  const absLine = (clampSlider(sliders.defensiveLine) - 52) / 40;
  const absPress = (clampSlider(sliders.pressIntensity) - 52) / 40;
  const absBuild = (clampSlider(sliders.buildUp) - 50) / 40;
  const absWidth = (clampSlider(sliders.attackingWidth) - 52) / 40;
  const absTempo = (clampSlider(sliders.tempo) - 52) / 40;

  const wingSynergy = (context?.wingCount ?? 2) >= 2 && absWidth > 0 ? 0.015 * absWidth : 0;
  const centralSynergy = (context?.centralCount ?? 4) >= 4 && absWidth < 0 ? 0.015 * Math.abs(absWidth) : 0;

  const attackMult = Math.max(
    0.91,
    Math.min(1.09, 1 + dLine * 0.025 + dPress * 0.022 + dTempo * 0.018 + wingSynergy + centralSynergy)
  );
  const defenseMult = Math.max(
    0.91,
    Math.min(1.09, 1 - dLine * 0.032 - dPress * 0.015)
  );
  const possessionBonus = Math.max(
    -8,
    Math.min(8, dLine * 2.1 + dPress * 2.0 - dBuild * 3.8 - dWidth * 1.1 - dTempo * 1.4)
  );
  const tempoPaceMult = Math.max(0.92, Math.min(1.10, 1 + dTempo * 0.055 + Math.max(0, dPress) * 0.015));
  const counterDangerMult = Math.max(0.92, Math.min(1.10, 1 + dBuild * 0.045 + dTempo * 0.022));

  // Absolute physical & statistical match metrics (used directly without double-counting)
  const fatigueMult = Math.max(
    0.85,
    Math.min(1.18, 1 + absPress * 0.11 + absLine * 0.045 + absTempo * 0.065)
  );
  const injuryRiskMult = Math.max(0.88, Math.min(1.22, 1 + absPress * 0.14 + Math.max(0, absTempo) * 0.06));
  const foulRateMult = Math.max(0.75, Math.min(1.38, 1 + absPress * 0.28 + Math.max(0, absLine) * 0.08));
  const cornerRateMult = Math.max(0.78, Math.min(1.32, 1 + absWidth * 0.24));
  const passAccuracyDelta = Math.max(-7, Math.min(7, -absBuild * 4.5 - absTempo * 2.2));
  const passVolumeMult = Math.max(0.86, Math.min(1.16, 1 - absBuild * 0.09 - absTempo * 0.03 + absPress * 0.02));
  const wideAssistMult = Math.max(0.65, Math.min(1.45, 1 + absWidth * 0.35));

  return {
    attackMult,
    defenseMult,
    possessionBonus,
    tempoPaceMult,
    counterDangerMult,
    fatigueMult,
    injuryRiskMult,
    foulRateMult,
    cornerRateMult,
    passAccuracyDelta,
    passVolumeMult,
    wideAssistMult
  };
}
