import { TeamTactics } from '../../types/game';

export interface TacticalMotionProfile {
  /** 4-tier defensive line height level used for strict role coordinate bounds */
  lineLevel: 'low' | 'normal' | 'high' | 'highest';
  /** Vertical defensive line shift in pitch units (+ = higher up pitch, - = deeper toward own GK) */
  lineShift: number;
  /** How many non-GK outfield players actively sprint to press the ball carrier (0..3) */
  pressCount: number;
  /** Distance from ball within which pressing players aggressively close down */
  pressTriggerDist: number;
  /** Pressing sprint responsiveness multiplier */
  pressSpeedMult: number;
  /** How aggressively team advances vertically when attacking (0.5..1.4) */
  attackPushMult: number;
  /** Lateral spread multiplier (>1 hugs touchlines, <1 packs center) */
  widthMult: number;
  /** Vertical block compactness (<1 squeezes lines closer together) */
  compactnessMult: number;
  /** Pass rhythm multiplier driven by tempo instruction */
  tempoMult: number;
  /** Hold/dribble time before releasing a pass (seconds at 1x) */
  carryDurationSec: number;
  /** Maximum normal open-play pass distance (prevents teleport-like cross-field whips) */
  maxPassDist: number;
  /** Bias toward forward passes vs patient retention */
  forwardBias: number;
  /** Bias toward wide/flank passes (for wing attacks / crosses) */
  wingBias: number;
  /** Immediate sprint vertical rush after turnover (seconds at 1x) */
  counterWindowSec: number;
  /** Short readable tactical tags for the pitch status strip */
  lineLabelJa: string;
  pressLabelJa: string;
  tempoLabelJa: string;
}

/**
 * Translates TeamTactics.instructions into concrete animation & positioning behavior
 * on the live broadcast pitch (defensive line height, pressing intensity/count,
 * team width/compactness, passing tempo, max pass distance, counter bursts).
 */
export function deriveTacticalMotionProfile(tactics: TeamTactics | undefined): TacticalMotionProfile {
  const ins = tactics?.instructions;
  const defLine = ins?.defensiveLine || '標準';
  const defStyle = ins?.defensiveStyle || 'ミドルブロック';
  const pressInt = ins?.pressIntensity || '標準的';
  const atkStyle = ins?.attackingStyle || 'ポゼッション・パス';
  const tempo = ins?.tempo || '標準';
  const counter = ins?.counterUrgency || '一度落ち着いて組み立て';

  // 1. Defensive Line height (shifted visibly up/down the pitch, strictly capped by role bounds)
  let lineLevel: 'low' | 'normal' | 'high' | 'highest' = 'normal';
  let lineShift = 0;
  let lineLabelJa = '標準ライン';
  if (defLine === '超ハイライン・オフサイドトラップ特化') {
    lineLevel = 'highest';
    lineShift = 10.5;
    lineLabelJa = '超ハイライン';
  } else if (defLine === 'ハイライン') {
    lineLevel = 'high';
    lineShift = 6.5;
    lineLabelJa = 'ハイライン';
  } else if (defLine === 'ディープライン') {
    lineLevel = 'low';
    lineShift = -7.5;
    lineLabelJa = 'ディープライン';
  } else if (defLine === '可変ディフェンスライン') {
    lineLevel = 'normal';
    lineShift = 1.5;
    lineLabelJa = '可変ライン';
  }

  // 2. Pressing count, trigger range & speed (from BOTH defensiveStyle and pressIntensity)
  let pressCount = 1;
  let pressTriggerDist = 18;
  let pressSpeedMult = 1.0;
  let compactnessMult = 1.0;
  let pressLabelJa = '標準プレス';

  if (
    defStyle === 'ゲーゲンプレス' ||
    defStyle === 'オールコート・マンツーマン' ||
    pressInt === '非常に激しい' ||
    pressInt === '相手CB・GK限定猛プレス'
  ) {
    pressCount = defStyle === 'オールコート・マンツーマン' ? 3 : 2;
    pressTriggerDist = 34;
    pressSpeedMult = 1.65;
    compactnessMult = 0.86;
    lineShift += defStyle === 'ゲーゲンプレス' ? 3.0 : 1.5;
    pressLabelJa = '猛プレス';
  } else if (
    defStyle === 'ハイプレス' ||
    defStyle === 'サイド誘導トラップ' ||
    pressInt === 'セカンドボール回収特化'
  ) {
    pressCount = 2;
    pressTriggerDist = 26;
    pressSpeedMult = 1.35;
    compactnessMult = 0.90;
    lineShift += defStyle === 'ハイプレス' ? 2.5 : 0.5;
    pressLabelJa = defStyle === 'サイド誘導トラップ' ? 'サイド誘導' : 'ハイプレス';
  } else if (
    defStyle === 'ローブロック・堅守' ||
    defStyle === 'カテナチオ・中央完全封鎖' ||
    pressInt === '自陣引き気味'
  ) {
    pressCount = 1;
    pressTriggerDist = 11;
    pressSpeedMult = 0.9;
    compactnessMult = 0.78;
    lineShift -= 4.5;
    pressLabelJa = 'ローブロック';
  }

  // 3. Attacking style (width, pass length, progression bias)
  let attackPushMult = 1.0;
  let widthMult = 1.0;
  let maxPassDist = 24;
  let forwardBias = 1.0;
  let wingBias = 0;

  switch (atkStyle) {
    case 'ティキタカ・超近距離パス回し':
      maxPassDist = 16;
      compactnessMult *= 0.88;
      widthMult = 0.92;
      forwardBias = 0.65;
      attackPushMult = 1.15;
      break;
    case 'ポゼッション・パス':
    case 'ポジショナルプレー・ハーフスペース攻略':
      maxPassDist = 22;
      widthMult = 1.05;
      forwardBias = 0.85;
      attackPushMult = 1.1;
      break;
    case 'サイド攻撃・クロス':
      maxPassDist = 26;
      widthMult = 1.24;
      wingBias = 2.2;
      forwardBias = 1.05;
      break;
    case '中央突破':
    case '偽9番・流動的ゼロトップ':
      maxPassDist = 20;
      widthMult = 0.78;
      forwardBias = 1.15;
      attackPushMult = 1.12;
      break;
    case 'ダイレクト・カウンター':
      maxPassDist = 30;
      forwardBias = 2.0;
      attackPushMult = 1.28;
      break;
    case 'ロングボール・ターゲットマン':
      maxPassDist = 33;
      forwardBias = 2.2;
      attackPushMult = 1.18;
      break;
    default:
      break;
  }

  // 4. Tempo (passing & dribbling speed rhythm)
  let tempoMult = 1.0;
  let carryDurationSec = 0.56;
  let tempoLabelJa = '標準テンポ';
  if (tempo === '電光石火・超ハイテンポ') {
    tempoMult = 1.5;
    carryDurationSec = 0.28;
    tempoLabelJa = '超ハイテンポ';
  } else if (tempo === '高速テンポ') {
    tempoMult = 1.28;
    carryDurationSec = 0.38;
    tempoLabelJa = '高速テンポ';
  } else if (tempo === 'じっくりビルドアップ') {
    tempoMult = 0.76;
    carryDurationSec = 0.82;
    tempoLabelJa = 'じっくり';
  } else if (tempo === '緩急コントロール・ゲーム支配') {
    tempoMult = 0.94;
    carryDurationSec = 0.64;
    tempoLabelJa = '緩急支配';
  }

  // 5. Counter urgency (immediate post-turnover vertical sprint)
  let counterWindowSec = 0.6;
  if (counter === 'ボール奪取時即カウンター' || counter === 'サイド高速展開カウンター') {
    counterWindowSec = 2.3;
    forwardBias += 0.6;
  } else if (counter === 'ファウルストップ警戒・ボールキープ') {
    counterWindowSec = 0.2;
    forwardBias = Math.max(0.4, forwardBias - 0.3);
  }

  return {
    lineLevel,
    lineShift: Math.max(-13, Math.min(15, lineShift)),
    pressCount,
    pressTriggerDist,
    pressSpeedMult,
    attackPushMult,
    widthMult,
    compactnessMult,
    tempoMult,
    carryDurationSec,
    maxPassDist,
    forwardBias,
    wingBias,
    counterWindowSec,
    lineLabelJa,
    pressLabelJa,
    tempoLabelJa
  };
}
