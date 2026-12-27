import {
  MatchFixture,
  MatchEvent,
  MatchStats,
  MatchSubstitutionRecord,
  PlayerMatchStatSummary,
  PlayerStats,
  TeamTactics,
  Player,
  Club,
  PlayerCondition,
  GoalDetail,
  CompetitionCategory,
  PenaltyShootoutResult,
  PenaltyKickerResult,
  Position
} from '../types/game';
import { addDays, getCompetitionCategory } from './dateEngine';
import { isType2PlayerUnavailableOnDate } from './scoutEngine';
import { getPlayerSkillMatchModifiers, processMatchSkillProgression } from './skillEngine';
import { recalculateDynamicMarketValue, syncPlayerGkAttributes } from './valuationEngine';
import { getPositionFitOvr } from './tacticsEngine';
import {
  computeTacticalSliderEffects,
  getInstructionAnchorSliders,
  resolveEffectiveSliders
} from './tacticsSliders';
import {
  computePlayerMatchRating,
  buildMatchRatingReason,
  computeMatchStandouts,
  getRoleCategory,
} from './matchRatingEngine';
import { applyMatchPositionProficiencyGrowth } from './positionProficiencyEngine';
import { computeIndividualBaseStamina, deriveRecoveryStateLabel } from '../data/realPlayersDatabase';

// Condition multiplier for calculations
export const CONDITION_MULTIPLIER: Record<PlayerCondition, number> = {
  pink: 1.08,    // 絶好調 (+8%)
  red: 1.04,     // 好調 (+4%)
  yellow: 1.00,  // 普通 (0%)
  cyan: 0.96,    // 不調 (-4%)
  purple: 0.92   // 絶不調 (-8%)
};

// -------------------------------------------------------------
// 【1. FINAL_MATCH_ELIGIBILITY_CHECK (試合直前・出場資格チェック)】
// -------------------------------------------------------------
export interface MatchEligibilityCheckResult {
  isEligible: boolean;
  errors: string[];
  ineligibleStarters: { player: Player; reason: string; badge: string }[];
  ineligibleBench: { player: Player; reason: string; badge: string }[];
  ineligibleAll: { player: Player; reason: string; badge: string; role: 'STARTER' | 'BENCH' }[];
  ineligiblePlayerIds: string[];
}

export function isPlayerSuspendedForCompetition(
  p: Player | undefined,
  competition?: string
): { isSuspended: boolean; matchesRemaining: number; reason: string; category?: CompetitionCategory } {
  if (!p?.suspension) {
    return { isSuspended: false, matchesRemaining: 0, reason: '' };
  }

  const compCategory: CompetitionCategory | undefined = competition
    ? getCompetitionCategory(competition)
    : undefined;

  // Preseason friendlies do not carry over competitive suspensions
  if (compCategory === 'preseason') {
    return { isSuspended: false, matchesRemaining: 0, reason: '' };
  }

  if (compCategory && p.suspension.competitionSuspensions) {
    const scopedRem = p.suspension.competitionSuspensions[compCategory];
    if (scopedRem !== undefined) {
      if (scopedRem > 0) {
        return {
          isSuspended: true,
          matchesRemaining: scopedRem,
          reason: `出場停止処分中 (${compCategory} 残${scopedRem}試合)`,
          category: compCategory,
        };
      }
      return { isSuspended: false, matchesRemaining: 0, reason: '' };
    }
  }

  const matchesRem = p.suspension.matchesRemaining ?? 0;

  if (compCategory && p.suspension.competitionCategory) {
    if (p.suspension.competitionCategory === compCategory && matchesRem > 0 && p.suspension.isSuspended) {
      return {
        isSuspended: true,
        matchesRemaining: matchesRem,
        reason: `出場停止処分中 (${compCategory} 残${matchesRem}試合)`,
        category: compCategory,
      };
    }
    return { isSuspended: false, matchesRemaining: 0, reason: '' };
  }

  // Fallback when no competition context provided: check any positive suspension counter
  const compMapVals = Object.entries(p.suspension.competitionSuspensions || {}).filter(
    ([cat, val]) => cat !== 'preseason' && (val || 0) > 0,
  );
  if (!compCategory && compMapVals.length > 0) {
    const [firstCat, firstVal] = compMapVals[0];
    return {
      isSuspended: true,
      matchesRemaining: firstVal || 1,
      reason: `出場停止処分中 (${firstCat} 残${firstVal}試合)`,
      category: firstCat as CompetitionCategory,
    };
  }

  if (p.suspension.isSuspended && matchesRem > 0) {
    return {
      isSuspended: true,
      matchesRemaining: matchesRem,
      reason: `出場停止処分中 (残${matchesRem}試合)`,
      category: p.suspension.competitionCategory,
    };
  }

  return { isSuspended: false, matchesRemaining: 0, reason: '' };
}

export function finalMatchEligibilityCheck(
  starters: string[],
  bench: string[],
  clubId: string,
  players: Record<string, Player>,
  currentDate?: string,
  competition?: string,
  options?: { isNationalMatch?: boolean; calledUpNationalIds?: Set<string>; maxBenchSize?: number }
): MatchEligibilityCheckResult {
  const errors: string[] = [];
  const ineligibleStarters: { player: Player; reason: string; badge: string }[] = [];
  const ineligibleBench: { player: Player; reason: string; badge: string }[] = [];
  const ineligibleAll: { player: Player; reason: string; badge: string; role: 'STARTER' | 'BENCH' }[] = [];
  const ineligiblePlayerIds: string[] = [];

  const checkSuspension = (p: Player) => isPlayerSuspendedForCompetition(p, competition);
  const maxBench = options?.maxBenchSize ?? (options?.isNationalMatch ? 15 : 9);

  // Check Starters
  starters.forEach(pId => {
    const p = players[pId];
    if (!p) {
      errors.push(`未登録の選手ID (${pId}) がスタメンに含まれています。`);
      ineligiblePlayerIds.push(pId);
      return;
    }

    if (!options?.isNationalMatch && p.clubId !== clubId) {
      const reason = `他クラブ所属 (${p.clubId})`;
      const badge = '【所属外】';
      errors.push(`【所属不一致】${p.name}選手は他クラブ所属のため出場できません。`);
      ineligibleStarters.push({ player: p, reason, badge });
      ineligibleAll.push({ player: p, reason, badge, role: 'STARTER' });
      ineligiblePlayerIds.push(pId);
      return;
    }

    if (!options?.isNationalMatch && options?.calledUpNationalIds?.has(pId)) {
      const reason = '代表招集中のためクラブ戦欠場';
      const badge = '【代表招集】';
      errors.push(`【代表活動中】${p.name}選手は代表招集中のためクラブの試合には出場できません。`);
      ineligibleStarters.push({ player: p, reason, badge });
      ineligibleAll.push({ player: p, reason, badge, role: 'STARTER' });
      ineligiblePlayerIds.push(pId);
      return;
    }

    const isInjured = p.injuryStatus === 'INJURED' || p.injury?.isInjured;
    const isBeforeReturnDate = currentDate && p.injuryReturnDate && p.injuryReturnDate > currentDate;

    if (isInjured || isBeforeReturnDate) {
      const returnDateStr = p.injuryReturnDate || p.injury?.returnDate || '診断中';
      const reason = `負傷中 (${p.injuryType || p.injury?.type || '負傷'} / 復帰予定: ${returnDateStr})`;
      const badge = '【負傷】';
      errors.push(`【負傷離脱中】${p.name}選手は現在負傷中のため、この試合には出場できません。(復帰予定: ${returnDateStr})`);
      ineligibleStarters.push({ player: p, reason, badge });
      ineligibleAll.push({ player: p, reason, badge, role: 'STARTER' });
      ineligiblePlayerIds.push(pId);
      return;
    }

    const suspensionCheck = checkSuspension(p);
    if (suspensionCheck.isSuspended) {
      const reason = suspensionCheck.reason;
      const badge = '【出場停止】';
      errors.push(`【出場停止中】${p.name}選手は${reason}のため出場できません。`);
      ineligibleStarters.push({ player: p, reason, badge });
      ineligibleAll.push({ player: p, reason, badge, role: 'STARTER' });
      ineligiblePlayerIds.push(pId);
      return;
    }

    if (p.squadStatus === 'OUT_OF_SQUAD') {
      p.squadStatus = 'STARTING';
    }

    // Type 2 High School availability check
    if (p.isType2Registered && isType2PlayerUnavailableOnDate(p, currentDate)) {
      const reason = `高校公式戦・選手権出場のため出場不可 (${p.type2HighSchool || '提携高校'})`;
      const badge = '【2種不出場】';
      errors.push(`【2種登録選手日程重複】${p.name}選手は高校公式戦（全国選手権・総体等）のため本試合に出場できません。`);
      ineligibleStarters.push({ player: p, reason, badge });
      ineligibleAll.push({ player: p, reason, badge, role: 'STARTER' });
      ineligiblePlayerIds.push(pId);
      return;
    }
  });

  // Check Bench
  if (bench.length > maxBench) {
    errors.push(`ベンチ登録人数が上限（最大${maxBench}名）を超えています（現在${bench.length}名）。`);
  }

  bench.forEach(pId => {
    const p = players[pId];
    if (!p) return;

    if (!options?.isNationalMatch && p.clubId !== clubId) {
      const reason = `他クラブ所属 (${p.clubId})`;
      const badge = '【所属外】';
      errors.push(`【所属不一致】ベンチの${p.name}選手は他クラブ所属のため登録できません。`);
      ineligibleBench.push({ player: p, reason, badge });
      ineligibleAll.push({ player: p, reason, badge, role: 'BENCH' });
      ineligiblePlayerIds.push(pId);
      return;
    }

    if (!options?.isNationalMatch && options?.calledUpNationalIds?.has(pId)) {
      const reason = '代表招集中のためクラブ戦欠場';
      const badge = '【代表招集】';
      errors.push(`【代表活動中】ベンチの${p.name}選手は代表招集中のため登録できません。`);
      ineligibleBench.push({ player: p, reason, badge });
      ineligibleAll.push({ player: p, reason, badge, role: 'BENCH' });
      ineligiblePlayerIds.push(pId);
      return;
    }

    const isInjured = p.injuryStatus === 'INJURED' || p.injury?.isInjured;
    const isBeforeReturnDate = currentDate && p.injuryReturnDate && p.injuryReturnDate > currentDate;

    if (isInjured || isBeforeReturnDate) {
      const returnDateStr = p.injuryReturnDate || p.injury?.returnDate || '診断中';
      const reason = `負傷中 (${p.injuryType || p.injury?.type || '負傷'} / 復帰予定: ${returnDateStr})`;
      const badge = '【負傷】';
      errors.push(`【ベンチ負傷警告】${p.name}選手は負傷中のためベンチ登録できません。(復帰予定: ${returnDateStr})`);
      ineligibleBench.push({ player: p, reason, badge });
      ineligibleAll.push({ player: p, reason, badge, role: 'BENCH' });
      ineligiblePlayerIds.push(pId);
      return;
    }

    const suspensionCheck = checkSuspension(p);
    if (suspensionCheck.isSuspended) {
      const reason = suspensionCheck.reason;
      const badge = '【出場停止】';
      errors.push(`【ベンチ停止警告】${p.name}選手は${reason}のためベンチ登録できません。`);
      ineligibleBench.push({ player: p, reason, badge });
      ineligibleAll.push({ player: p, reason, badge, role: 'BENCH' });
      ineligiblePlayerIds.push(pId);
      return;
    }

    // Type 2 High School availability check for bench
    if (p.isType2Registered && isType2PlayerUnavailableOnDate(p, currentDate)) {
      const reason = `高校公式戦のためベンチ不可 (${p.type2HighSchool || '提携高校'})`;
      const badge = '【2種不出場】';
      errors.push(`【2種登録選手日程重複】ベンチの${p.name}選手は高校公式戦のため本試合にベンチ入りできません。`);
      ineligibleBench.push({ player: p, reason, badge });
      ineligibleAll.push({ player: p, reason, badge, role: 'BENCH' });
      ineligiblePlayerIds.push(pId);
      return;
    }
  });

  return {
    isEligible: errors.length === 0,
    errors,
    ineligibleStarters,
    ineligibleBench,
    ineligibleAll,
    ineligiblePlayerIds
  };
}

// Effective player power calculation
export function calculateEffectivePlayerPower(player: Player): number {
  if (player.injuryStatus === 'INJURED' || player.injury?.isInjured || player.suspension?.isSuspended) {
    return 0;
  }
  const condMult = CONDITION_MULTIPLIER[player.condition] || 1.0;
  const availStamina = Math.max(0, Math.min(100, 100 - (player.fatigue || 0)));
  // Bug 11: Stamina >= 85 plays at full sharpness; < 85 applies mild penalty; < 70 steeper penalty
  const fatiguePenalty =
    availStamina >= 85
      ? 1.0
      : availStamina >= 70
        ? 1.0 - (85 - availStamina) * 0.004
        : Math.max(0.72, 0.94 - (70 - availStamina) * 0.0065);
  return player.ovr * condMult * fatiguePenalty;
}

// -------------------------------------------------------------
// 【2. 疲労に応じた怪我リスク計算 (FATIGUE INJURY RISK SYSTEM)】
// -------------------------------------------------------------
export function calculatePlayerInjuryRisk(
  player: Player,
  minute: number,
  pressIntensity: string,
  isCongestedSchedule: boolean = false,
  injuryFrequencySetting: 'low' | 'normal' | 'high' = 'low'
): number {
  // If already injured or suspended, skip
  if (player.injuryStatus === 'INJURED' || player.injury?.isInjured) return 0;

  // Rebalanced Base Risk per match phase check (Bug 11: stamina < 70 => fatigue > 30 elevates injury risk)
  const fatigue = Math.max(0, Math.min(100, player.fatigue || 0));
  let baseRisk = 0.00004;
  if (fatigue <= 15) {
    baseRisk = 0.00004; // スタミナ85+: 万全
  } else if (fatigue <= 30) {
    baseRisk = 0.00007; // スタミナ70-84: 通常
  } else if (fatigue <= 45) {
    baseRisk = 0.00022; // スタミナ55-69 (<70): 怪我リスク上昇
  } else if (fatigue <= 60) {
    baseRisk = 0.00048; // スタミナ40-54: 高疲労リスク
  } else if (fatigue <= 80) {
    baseRisk = 0.00095; // スタミナ20-39: かなり高疲労
  } else {
    baseRisk = 0.00170; // 極端な高疲労
  }

  let multiplier = 1.0;

  // Difficulty settings multiplier: Default to 'low' (少ない) as required
  const diffMod = injuryFrequencySetting === 'low' ? 0.35 : injuryFrequencySetting === 'high' ? 1.4 : 0.70;
  multiplier *= diffMod;

  // Age factor (>31 slightly elevated, >34 moderately elevated)
  if (player.age >= 34) {
    multiplier *= 1.25;
  } else if (player.age >= 31) {
    multiplier *= 1.12;
  }

  // Tactical press factor
  if (pressIntensity === '非常に激しい' || pressIntensity === 'ゲーゲンプレス') {
    multiplier *= 1.20;
  }

  // Match minute factor (muscular fatigue late in match)
  if (minute >= 75) {
    multiplier *= 1.25;
  } else if (minute >= 60) {
    multiplier *= 1.10;
  }

  // Congested schedule factor
  if (isCongestedSchedule) {
    multiplier *= 1.20;
  }

  // Sane strict ceiling to prevent absurd pileup of injuries
  return Math.min(0.005, baseRisk * multiplier);
}

// Authentic injury types and recovery ranges: Weighted towards minor knocks/sprains (Requirement 2)
export const INJURY_VARIETIES = [
  // 軽傷 (3日〜10日) - 大半を占める
  { name: '足首の軽い捻挫', days: 5, weight: 28 },
  { name: '打撲 (軽度)', days: 4, weight: 25 },
  { name: 'ふくらはぎの張り', days: 6, weight: 22 },
  { name: '内転筋の違和感', days: 7, weight: 18 },
  { name: '足首捻挫 (軽度)', days: 10, weight: 15 },
  // 中程度 (2週間〜4週間)
  { name: 'ハムストリング肉離れ (軽度)', days: 14, weight: 8 },
  { name: '大腿四頭筋肉離れ (軽度)', days: 16, weight: 6 },
  { name: '肩鎖関節脱臼 (軽度)', days: 18, weight: 4 },
  // 重傷 (長期離脱) - 非常に低確率 (< 3%)
  { name: '膝内側側副靭帯損傷', days: 35, weight: 1.5 },
  { name: '中足骨骨折', days: 50, weight: 0.8 }
];

export function getRandomWeightedInjury(): { name: string; days: number } {
  const total = INJURY_VARIETIES.reduce((acc, i) => acc + i.weight, 0);
  let r = Math.random() * total;
  for (const inj of INJURY_VARIETIES) {
    r -= inj.weight;
    if (r <= 0) return { name: inj.name, days: inj.days };
  }
  return { name: INJURY_VARIETIES[0].name, days: INJURY_VARIETIES[0].days };
}

/**
 * Requirement 3: レッドカードの危険性・悪質性に応じた出場停止試合数の動的判定
 * - 比較的軽い退場（2枚目警告など）：1試合
 * - 通常の退場（DOGSO・決定機阻止など）：1〜2試合
 * - 危険なプレー（危険な足裏タックル）：2〜4試合
 * - 非常に悪質な行為（乱闘・暴力行為）：5〜8試合
 * - 極めて重大な行為（審判侮辱・重大反則）：最大10試合（極めて稀・約1%）
 */
export interface RedCardDetails {
  matchesRemaining: number;
  reason: string;
  reasonEn: string;
  severity: 'minor' | 'standard' | 'dangerous' | 'violent' | 'egregious';
}

export function determineRedCardSeverityAndSuspension(isSecondYellow: boolean, rng: () => number = Math.random): RedCardDetails {
  if (isSecondYellow) {
    return {
      matchesRemaining: 1,
      reason: '累積警告（イエローカード2枚目）による退場',
      reasonEn: 'Sent off for two yellow cards (Second Caution)',
      severity: 'minor'
    };
  }

  const roll = rng();
  if (roll < 0.55) {
    const matches = rng() < 0.5 ? 1 : 2;
    return {
      matchesRemaining: matches,
      reason: '決定機阻止（DOGSO）による一発退場',
      reasonEn: 'Direct red card for denying an obvious goal-scoring opportunity (DOGSO)',
      severity: 'standard'
    };
  } else if (roll < 0.90) {
    const matches = 2 + Math.floor(rng() * 3); // 2, 3, or 4
    return {
      matchesRemaining: matches,
      reason: '危険なタックル（足裏・過度な力）による一発退場',
      reasonEn: 'Direct red card for serious foul play (Reckless studs-up challenge)',
      severity: 'dangerous'
    };
  } else if (roll < 0.99) {
    const matches = 5 + Math.floor(rng() * 4); // 5, 6, 7, or 8
    return {
      matchesRemaining: matches,
      reason: '乱闘・相手選手への暴力行為による退場処分',
      reasonEn: 'Direct red card for violent conduct / physical altercation',
      severity: 'violent'
    };
  } else {
    return {
      matchesRemaining: 10,
      reason: '主審への異議・極めて悪質な重大違反行為による長期出場停止処分',
      reasonEn: 'Direct red card for extreme gross misconduct / assaulting match officials (Max 10 matches)',
      severity: 'egregious'
    };
  }
}

// Commentary pools
const GOAL_COMMENTARIES = [
  (s: string, a?: string) => `【GOAL!!】${s}がディフェンスラインの裏へ抜け出し、冷静にGKの脇を抜く技ありゴール！${a ? ` (${a}の見事なスルーパス)` : ''}`,
  (s: string, a?: string) => `【GOAL!!】右サイドからの鋭いクロスに${s}が完璧なタイミングでヘディングを叩き込む！${a ? ` (アシスト: ${a})` : ''}`,
  (s: string, a?: string) => `【GOAL!!】混戦のペナルティエリアから${s}が電光石火の反転シュート！ネットを揺らす！${a ? ` (ラストパス: ${a})` : ''}`,
  (s: string) => `【GOAL!!】${s}がペナルティエリア外から放った強烈なミドルシュートがゴール左上隅へ突き刺さるゴラッソ！`,
  (s: string, a?: string) => `【GOAL!!】素早いカウンターが炸裂！${s}がダイレクトボレーでフィニッシュ！${a ? ` (${a}の絶妙クロス)` : ''}`,
  (s: string, a?: string) => `【GOAL!!】CKから${s}がマークを外して打点の高いヘディングシュート！ゴールネットを揺らす！${a ? ` (キッカー: ${a})` : ''}`,
  (s: string, a?: string) => `【GOAL!!】中央での流れるようなワンツーパスから${s}が抜け出し、落ち着いてゴール右隅へ流し込んだ！${a ? ` (お膳立て: ${a})` : ''}`,
  (s: string) => `【GOAL!!】直接FKのチャンス！${s}が壁の上を巻く美しい弾道で直接ネットを揺らした！芸術的な一撃！`,
  (s: string, a?: string) => `【GOAL!!】左サイド深く切れ込んだ${a || '味方'}のグラウンダーのマイナスクロスに、走り込んだ${s}が右足インサイドで確実に合わせた！`,
  (s: string) => `【GOAL!!】相手GKの弾いたこぼれ球に電光石火で詰めた${s}が押し込みゴール！泥臭く貴重な1点！`,
  (s: string, a?: string) => `【GOAL!!】ショートカウンター発動！相手DFの間を切り裂くスルーパスから${s}がGKとの1対1をループシュートで制した！${a ? ` (アシスト: ${a})` : ''}`,
  (s: string) => `【GOAL!!】${s}が自らドリブルでバイタルエリアに侵入、鋭いフェイントでDFを剥がして右足を一閃！文句なしのスーパーゴール！`,
  (s: string, a?: string) => `【GOAL!!】ファーサイドへの浮き球クロスを${s}が身体を投げ出すダイビングヘッドで叩き込んだ！スタジアム熱狂！${a ? ` (ピンポイントクロス: ${a})` : ''}`,
  (s: string) => `【PK成功！】PA内でのファウルにより獲得したPK。キッカーの${s}がプレッシャーをものともせずGKの逆を突いて成功！`
];

const WOODWORK_COMMENTARIES = [
  (p: string) => `【決定機逸】${p}がペナルティエリア中央から強烈なシュートを放つも、惜しくもクロスバー直撃！`,
  (p: string) => `【ポスト直撃！】${p}が左足を振り抜くが、ボールは左ポストを叩いて跳ね返る！スタジアムがどよめく！`,
  (p: string) => `【惜しいシュート】${p}のミドルシュートが右ポストをかすめて枠外へ。決定的なチャンスでした。`,
  (p: string) => `【バー直撃！】${p}の放ったドライブシュートが鋭く落ちるが、惜しくもバーを叩いてグラウンドへ跳ね返る！`,
  (p: string) => `【枠外の強襲！】角度のない位置から${p}が強引に狙った一撃は惜しくもサイドネットの外側を揺らす！`
];

const SAVE_COMMENTARIES = [
  (gk: string, shooter: string) => `【ファインセーブ！】${shooter}の決定的なシュートを相手守護神${gk}が驚異的な反応で横っ飛びセーブ！`,
  (gk: string, shooter: string) => `【ビッグセーブ！】1対1の絶体絶命のピンチを${gk}が足一本で防ぎ切る！`,
  (gk: string, shooter: string) => `【スーパーセーブ】至近距離からの${shooter}のヘディングシュートを${gk}が右手一本でバーの上へ弾き出す！`,
  (gk: string, shooter: string) => `【神反応！】ディフレクションした不規則なシュートを${gk}が逆を突かれながらも驚異のリカバリーで右手で掻き出した！`,
  (gk: string, shooter: string) => `【ゴールライン上の死守！】${shooter}の決定的なループシュートを${gk}がバックステップからの決死の指先タッチでCKへ逃れる！`
];

export function hashStringToNumber(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function createPRNG(seed: number) {
  let s = Math.abs(seed) % 2147483647;
  if (s === 0) s = 123456789;
  return function() {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Requirements 5, 6, 14: 選手OVRの試合活躍による長期的成長・衰退システム
 * - 1試合で急激に変化しない（78 -> 78.2 -> 79...）
 * - 複数試合・一定期間の成績（好調持続で+1〜+2、大活躍で+2〜+4、長期低調で低下）
 * - ポジション別評価（GK/DF/MF/FW）
 * - 若手(<=22歳)は成長しやすく、ベテラン(>=33歳)は緩やかな減退（活躍時は維持向上）
 */
export function getPlayerSeasonMaxGrowthCap(player: Player): number {
  const startExact = player.seasonStartExactOvr ?? player.seasonStartOvr ?? player.exactOvr ?? player.ovr;
  const potHeadroom = (player.potential || player.ovr) - startExact;
  const isBreakoutYouth = player.age <= 21 && potHeadroom >= 6;
  return isBreakoutYouth ? 2.5 : 1.5;
}

export function processPlayerPerformanceGrowth(
  player: Player,
  performance: {
    rating: number;
    minutes?: number;
    goals?: number;
    assists?: number;
    cleanSheet?: boolean;
    isMotm?: boolean;
    saves?: number;
    tackles?: number;
    passesCompleted?: number;
    isRotatedPlayer?: boolean;
    isCupMatch?: boolean;
  }
): Player {
  const currentExact = player.exactOvr ?? player.ovr;
  const history = [...(player.matchRatingsHistory || []), performance.rating].slice(-10);
  const avgRating = history.reduce((a, b) => a + b, 0) / history.length;

  const isInjured = player.injuryStatus === 'INJURED' || Boolean(player.injury?.isInjured);
  if (isInjured || (performance.minutes ?? 90) < 15) {
    return {
      ...player,
      matchRatingsHistory: history
    };
  }

  let delta = 0;

  // 1. Single-match rating contribution (calibrated for realistic +0.5~+1.5/season, max +2.5 young breakout)
  if (performance.rating >= 8.5) {
    delta += 0.015;
  } else if (performance.rating >= 7.5) {
    delta += 0.008;
  } else if (performance.rating >= 6.8) {
    delta += 0.004;
  } else if (performance.rating <= 5.5) {
    delta -= 0.006;
  }

  // 2. Position-specific performance evaluations
  const pos = player.position;
  const isGK = pos === 'GK';
  const isDF = ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos);
  const isMF = ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(pos);
  const isFW = ['ST', 'CF', 'LW', 'RW'].includes(pos);

  if (isGK) {
    if (performance.cleanSheet) delta += 0.007;
    if (performance.saves && performance.saves >= 4) delta += 0.005;
  } else if (isDF) {
    if (performance.cleanSheet) delta += 0.006;
    if (performance.tackles && performance.tackles >= 3) delta += 0.004;
    if (performance.goals && performance.goals > 0) delta += 0.006;
  } else if (isMF) {
    if (performance.assists && performance.assists > 0) delta += Math.min(0.008, performance.assists * 0.004);
    if (performance.goals && performance.goals > 0) delta += Math.min(0.008, performance.goals * 0.004);
    if (performance.passesCompleted && performance.passesCompleted >= 40) delta += 0.004;
  } else if (isFW) {
    if (performance.goals && performance.goals > 0) delta += Math.min(0.01, performance.goals * 0.005);
    if (performance.assists && performance.assists > 0) delta += Math.min(0.006, performance.assists * 0.003);
  }

  if (performance.isMotm) {
    delta += 0.007;
  }

  // Bug 11: Turnover / cup rotation sharpness bonus when non-regular or cup sub performs solidly
  if ((performance.isRotatedPlayer || performance.isCupMatch) && (performance.minutes ?? 0) >= 30 && performance.rating >= 6.8) {
    delta += 0.008;
  }

  // 3. Multi-match streak & slump evaluation
  if (history.length >= 3) {
    if (avgRating >= 7.8) {
      delta += 0.014;
    } else if (avgRating >= 7.2) {
      delta += 0.006;
    } else if (avgRating <= 5.8) {
      delta -= 0.014;
    }
  }

  // 4. Age & potential headroom scaling
  const startExact = player.seasonStartExactOvr ?? player.seasonStartOvr ?? currentExact;
  const potHeadroom = Math.max(0, (player.potential || player.ovr) - currentExact);
  if (player.age <= 22) {
    if (delta > 0) delta *= potHeadroom >= 5 ? 1.35 : 1.05;
  } else if (player.age <= 26) {
    if (delta > 0) delta *= 0.85;
  } else if (player.age <= 29) {
    if (delta > 0) delta *= 0.45;
  } else if (player.age >= 30) {
    if (delta > 0) {
      delta *= player.age >= 33 ? 0.15 : 0.25;
    } else {
      delta *= player.age >= 33 ? 1.3 : 1.05;
    }
  }

  const maxSeasonGain = getPlayerSeasonMaxGrowthCap(player);
  const seasonMaxExact = startExact + maxSeasonGain;
  const potentialCap = Math.min(99, player.potential || (player.ovr + 3));
  const upperCap = Math.max(currentExact, Math.min(potentialCap, seasonMaxExact));
  const floorCap = Math.max(50, Math.min(currentExact, startExact - 2.0));

  let newExact = currentExact + delta;
  newExact = Math.max(floorCap, Math.min(upperCap, newExact));
  const roundedExact = Math.round(newExact * 10) / 10;
  const newIntOvr = Math.round(roundedExact);

  // Sync core physical and technical attributes proportionally to OVR change
  const diff = newIntOvr - player.ovr;
  const updatedAttributes = {
    pace: player.pace,
    shooting: player.shooting,
    passing: player.passing,
    dribbling: player.dribbling,
    defending: player.defending,
    physical: player.physical,
    gk: player.gk
  };

  if (diff !== 0) {
    if (isGK) {
      updatedAttributes.gk = Math.max(50, Math.min(99, player.gk + diff));
      updatedAttributes.passing = Math.max(50, Math.min(99, player.passing + Math.round(diff * 0.5)));
    } else if (isFW) {
      updatedAttributes.shooting = Math.max(50, Math.min(99, player.shooting + diff));
      updatedAttributes.pace = Math.max(50, Math.min(99, player.pace + Math.round(diff * 0.5)));
    } else if (isMF) {
      updatedAttributes.passing = Math.max(50, Math.min(99, player.passing + diff));
      updatedAttributes.dribbling = Math.max(50, Math.min(99, player.dribbling + diff));
    } else {
      updatedAttributes.defending = Math.max(50, Math.min(99, player.defending + diff));
      updatedAttributes.physical = Math.max(50, Math.min(99, player.physical + diff));
    }
  }

  return {
    ...player,
    ...updatedAttributes,
    exactOvr: roundedExact,
    ovr: newIntOvr,
    matchRatingsHistory: history
  };
}

/**
 * Requirement 1: Generate comprehensive, concrete goal narrative and metadata
 */
export function generateGoalDetail(
  scorer: Player,
  assister: Player | undefined,
  isFoulPenalty: boolean,
  isOwnGoal: boolean,
  rng: () => number,
  minute: number,
  context?: {
    prevHomeScore?: number;
    prevAwayScore?: number;
    scoringSide?: 'home' | 'away';
    goalNumberByScorer?: number;
  }
): GoalDetail {
  const prevHome = context?.prevHomeScore;
  const prevAway = context?.prevAwayScore;
  const side = context?.scoringSide;
  let leadContextPhrase = '';
  if (typeof prevHome === 'number' && typeof prevAway === 'number' && side) {
    const newHome = side === 'home' ? prevHome + 1 : prevHome;
    const newAway = side === 'away' ? prevAway + 1 : prevAway;
    const prevTeam = side === 'home' ? prevHome : prevAway;
    const prevOpp = side === 'home' ? prevAway : prevHome;
    const newTeam = side === 'home' ? newHome : newAway;
    const newOpp = side === 'home' ? newAway : newHome;
    if (prevHome === 0 && prevAway === 0) {
      leadContextPhrase = '均衡を破る先制ゴール！';
    } else if (newTeam === newOpp) {
      leadContextPhrase = '試合を振り出しに戻す値千金の同点ゴール！';
    } else if (prevTeam <= prevOpp && newTeam > newOpp) {
      leadContextPhrase = prevTeam < prevOpp ? '試合をひっくり返す逆転ゴール！' : '待望の勝ち越しゴール！';
    } else if (newTeam > newOpp) {
      leadContextPhrase = 'リードを広げる貴重な追加点！';
    } else {
      leadContextPhrase = '反撃の狼煙を上げるゴール！';
    }
  }

  if (isFoulPenalty) {
    const shotFoot = scorer.preferredFoot === '左' ? '左足' : '右足';
    const corners = ['ゴール右隅', 'ゴール左隅', 'ゴールネット中央', 'ゴール右上', 'ゴール左上'];
    const chosenCorner = corners[Math.floor(rng() * corners.length)];
    const ctxTag = leadContextPhrase ? `${leadContextPhrase}` : '';
    const narrative = `【PK成功】${minute}分、ペナルティエリア内でのファウルにより獲得したPK。重圧がかかる場面でキッカーの${scorer.name}がGKの逆を突いて${shotFoot}で冷静に${chosenCorner}へ流し込んだ！${ctxTag}`;
    return {
      minute,
      scorerId: scorer.id,
      scorerName: scorer.name,
      attackOrigin: 'penalty',
      passType: 'none',
      dribbleType: 'none',
      shotType: 'penalty_kick',
      shotLocation: 'penalty_area_central',
      shotFoot,
      narrative
    };
  }

  if (isOwnGoal) {
    const ctxTag = leadContextPhrase ? `${leadContextPhrase}` : '';
    const narrative = `【オウンゴール】${minute}分、ゴール前への鋭いクロスが相手DFに当たってディフレクション。不運にもそのままゴールマウスへ吸い込まれた！${ctxTag}`;
    return {
      minute,
      scorerId: scorer.id,
      scorerName: `${scorer.name} (OG)`,
      attackOrigin: 'own_goal',
      passType: 'cross',
      dribbleType: 'none',
      shotType: 'own_goal_deflection',
      shotLocation: 'six_yard_box',
      shotFoot: '胸・その他',
      narrative
    };
  }

  const foot = scorer.preferredFoot === '左' ? '左足' : (scorer.preferredFoot === '右' ? '右足' : (rng() < 0.5 ? '右足' : '左足'));
  const isCB = ['CB', 'LB', 'RB'].includes(scorer.position);
  const isWinger = ['LW', 'RW', 'LM', 'RM'].includes(scorer.position);

  const roll = rng();
  let attackOrigin: GoalDetail['attackOrigin'] = 'possession';
  let passType: GoalDetail['passType'] = 'short_pass';
  let dribbleType: GoalDetail['dribbleType'] = 'none';
  let shotType: GoalDetail['shotType'] = 'placed_shot';
  let shotLocation: GoalDetail['shotLocation'] = 'penalty_area_central';
  let shotFoot: GoalDetail['shotFoot'] = foot;
  let narrative = '';
  const suffixPhrase = leadContextPhrase || `${scorer.name}のゴール！`;

  if (isCB || roll < 0.18) {
    // Set piece / Corner kick / Free kick
    attackOrigin = 'set_piece';
    passType = 'cross';
    shotLocation = roll < 0.10 ? 'six_yard_box' : 'penalty_area_central';
    shotType = 'header';
    shotFoot = '頭';
    const cornerSide = rng() < 0.5 ? 'ニアサイド' : 'ファーサイド';
    const assistText = assister ? `${assister.name}の高精度なCK` : 'CKからの正確なクロス';
    narrative = `${minute}分、${assistText}が${cornerSide}へ供給される。マークを外してフリーになった${scorer.name}が打点の高いヘディングで合わせ、豪快にゴールネットを揺らした！${suffixPhrase}`;
  } else if (roll < 0.40) {
    // Counter Attack & Through ball
    attackOrigin = 'counter';
    passType = 'through_ball';
    dribbleType = 'burst_speed';
    shotLocation = 'penalty_area_central';
    shotType = rng() < 0.3 ? 'chip' : 'placed_shot';
    const finishDesc = shotType === 'chip' 
      ? `飛び出してきたGKの頭上をふわりと越す鮮やかなループシュートを決めた！` 
      : `GKとの1対1を制して冷静にゴール隅へ流し込んだ！`;
    const assistText = assister ? `${assister.name}のディフェンスラインを切り裂く絶妙なスルーパス` : '素早いカウンターからのスルーパス';
    narrative = `${minute}分、中盤でボールを奪取したチームが電光石火のカウンターを開始。${assistText}に完璧なタイミングで抜け出した${scorer.name}が、${finishDesc}${suffixPhrase}`;
  } else if (roll < 0.65) {
    // Flank break & Cross / Cutback
    attackOrigin = 'flank_break';
    passType = rng() < 0.5 ? 'cross' : 'cutback';
    const flank = rng() < 0.5 ? '右サイド' : '左サイド';
    if (passType === 'cross') {
      shotLocation = 'penalty_area_central';
      shotType = rng() < 0.45 ? 'header' : 'volley';
      shotFoot = shotType === 'header' ? '頭' : foot;
      const shotAction = shotType === 'header' ? '頭で強烈に叩き込み' : `${shotFoot}の鮮烈なダイレクトボレーで捉え`;
      const assistText = assister ? `${flank}を単独突破した${assister.name}がゴール前へピンポイントクロス。` : `${flank}を鮮やかに崩してゴール前へクロス。`;
      narrative = `${minute}分、${assistText}中央に猛スピードで走り込んだ${scorer.name}が${shotAction}、GKの伸ばした手を弾いてネットを揺らした！${suffixPhrase}`;
    } else {
      shotLocation = 'penalty_area_central';
      shotType = 'placed_shot';
      shotFoot = foot;
      const assistText = assister ? `${flank}深くえぐった${assister.name}からの鋭いマイナスの折り返し。` : `${flank}深く切り込んだマイナスの折り返し。`;
      narrative = `${minute}分、${assistText}ペナルティエリア内に走り込んだ${scorer.name}がダイレクトで${shotFoot}を合わせ、冷静にゴール右隅へ沈めた！${suffixPhrase}`;
    }
  } else if (roll < 0.85) {
    // Cut inside / Solo dribble / Vital area drive
    attackOrigin = 'possession';
    passType = assister ? 'short_pass' : 'none';
    dribbleType = isWinger ? 'cut_inside' : 'feint';
    shotLocation = rng() < 0.5 ? 'box_edge' : 'long_range';
    shotType = rng() < 0.5 ? 'power_drive' : 'curler';
    shotFoot = foot;
    const shotDesc = shotType === 'curler' ? '美しい弧を描くコントロールカーブ' : '強烈なミドルシュート';
    const assistText = assister ? `${assister.name}から横パスを受けた` : '';
    narrative = `${minute}分、${assistText}${scorer.name}がバイタルエリアで前を向き、鋭いフェイントで相手DFを剥がして${shotFoot}を一閃。放たれた${shotDesc}がゴール枠右上隅へ突き刺さるゴラッソ！${leadContextPhrase || `${scorer.name}のスーパーゴール！`}`;
  } else {
    // High press turnover / Quick tap in
    attackOrigin = 'high_press';
    passType = assister ? 'short_pass' : 'none';
    dribbleType = 'none';
    shotLocation = 'six_yard_box';
    shotType = 'tap_in';
    shotFoot = foot;
    const assistText = assister ? `${assister.name}が相手GKとDFの連携ミスを見逃さず奪い、ラストパス。フリーの` : '相手陣内深くでの激しいハイプレスからボールを奪取。';
    narrative = `${minute}分、${assistText}${scorer.name}がこぼれ球に電光石火の反応を見せて${shotFoot}で確実に押し込んだ！${leadContextPhrase || '電光石火のゴール！'}${scorer.name}の得点！`;
  }

  return {
    minute,
    scorerId: scorer.id,
    scorerName: scorer.name,
    assistId: assister?.id,
    assistName: assister?.name,
    attackOrigin,
    passType,
    dribbleType,
    shotType,
    shotLocation,
    shotFoot,
    narrative
  };
}

// Requirement 1, 13 & 14: Check whether a fixture requires a decider (ET / PK)
export function isMatchRequiringDecider(fixture: MatchFixture): { requiresDecider: boolean; isTwoLeggedSecondLeg: boolean } {
  const compLower = (fixture.competition || '').toLowerCase();
  const compNameLower = (fixture.competitionName || '').toLowerCase();
  if (
    compLower === 'pre-season' ||
    compLower === 'preseason' ||
    compLower === 'international_friendly' ||
    compLower === 'friendly' ||
    compLower.includes('friendly') ||
    fixture.competitionType === 'preseason' ||
    (fixture.competitionType as string) === 'friendly' ||
    compNameLower.includes('friendly') ||
    (fixture.competitionName || '').includes('親善') ||
    (fixture.round || '').includes('親善')
  ) {
    return { requiresDecider: false, isTwoLeggedSecondLeg: false };
  }
  if (['premier-league', 'championship', 'laliga', 'segunda-division', 'serie-a', 'serie-b', 'bundesliga', '2-bundesliga', 'ligue-1', 'ligue-2', 'j1-league', 'j2-league', 'j3-league', 'super-lig', 'primeira-liga', 'eredivisie', 'pro-league'].includes(fixture.competition)) {
    return { requiresDecider: false, isTwoLeggedSecondLeg: false };
  }
  if (fixture.needsDecider) {
    return { requiresDecider: true, isTwoLeggedSecondLeg: false };
  }
  // League phase of European competitions or matchday fixtures
  if (fixture.round?.includes('リーグフェーズ') || fixture.round?.includes('League Phase') || (fixture.round && /第\d+節/.test(fixture.round))) {
    return { requiresDecider: false, isTwoLeggedSecondLeg: false };
  }

  // 2-legged ties (Requirements 13 & 14)
  const isLeg1 = fixture.leg === 1 ||
                 fixture.round?.includes('Leg 1') ||
                 fixture.round?.includes('1st Leg') ||
                 fixture.round?.includes('1st') ||
                 fixture.round?.includes('第1戦') ||
                 fixture.competitionName?.includes('第1戦');
  if (isLeg1) {
    return { requiresDecider: false, isTwoLeggedSecondLeg: false };
  }

  const isLeg2 = fixture.leg === 2 ||
                 fixture.round?.includes('Leg 2') ||
                 fixture.round?.includes('2nd Leg') ||
                 fixture.round?.includes('2nd') ||
                 fixture.round?.includes('第2戦') ||
                 fixture.competitionName?.includes('第2戦');
  if (isLeg2) {
    return { requiresDecider: true, isTwoLeggedSecondLeg: true };
  }

  const isCup = (fixture.competitionType as string) === 'cup' || 
                (fixture.competitionType as string) === 'tournament' ||
                fixture.competitionType === 'domestic_cup' ||
                fixture.competitionType === 'continental_competition' ||
                fixture.competition.includes('cup') || 
                fixture.competition === 'copa-del-rey' || 
                fixture.competition === 'dfb-pokal' || 
                fixture.competition === 'coppa-italia' || 
                fixture.competition === 'coupe-de-france' ||
                fixture.competition === 'ucl' ||
                fixture.competition === 'uel' ||
                fixture.competition === 'uecl' ||
                fixture.round?.includes('決勝') ||
                fixture.round?.includes('準決勝') ||
                fixture.round?.includes('準々決勝') ||
                fixture.round?.includes('回戦');
  if (isCup) {
    return { requiresDecider: true, isTwoLeggedSecondLeg: false };
  }
  return { requiresDecider: false, isTwoLeggedSecondLeg: false };
}

// -------------------------------------------------------------
// 【PK戦シミュレーション（キッカーごとの成功・失敗および勝者決定）】
// -------------------------------------------------------------
export function simulatePenaltyShootoutKickers(
  homeClub: Club,
  awayClub: Club,
  homeStarters: (Player | { id: string; name: string; shooting?: number })[],
  awayStarters: (Player | { id: string; name: string; shooting?: number })[],
  rng: () => number = Math.random
): PenaltyShootoutResult {
  const kickers: PenaltyKickerResult[] = [];
  let homeScore = 0;
  let awayScore = 0;

  const hList = homeStarters.length > 0 ? homeStarters : [{ id: 'h_1', name: `${homeClub.name} キッカー1` }];
  const aList = awayStarters.length > 0 ? awayStarters : [{ id: 'a_1', name: `${awayClub.name} キッカー1` }];

  const getGkPkBonus = (list: (Player | { id: string; name: string; shooting?: number })[]) => {
    const gk = list.find(p => (p as Player).position === 'GK') as Player | undefined;
    return gk ? getPlayerSkillMatchModifiers(gk).gkPkStopBonus : 0;
  };
  const homeGkPkBonus = getGkPkBonus(hList);
  const awayGkPkBonus = getGkPkBonus(aList);

  // 1. Regular 5 kicks
  for (let k = 1; k <= 5; k++) {
    const homePlayer = hList[(k - 1) % hList.length];
    const hShooting = homePlayer.shooting || 72;
    const hSkillMod = 'position' in homePlayer ? getPlayerSkillMatchModifiers(homePlayer as Player, { minute: 120 }) : null;
    const hPkBoost = hSkillMod ? (hSkillMod.setPieceBonus * 0.6 + hSkillMod.clutchBonus * 0.4) : 0;
    const hProb = Math.max(0.58, Math.min(0.92, 0.76 + (hShooting - 70) * 0.003 + hPkBoost - awayGkPkBonus * 0.5));
    const hScored = rng() < hProb;
    if (hScored) homeScore++;
    kickers.push({
      round: k,
      clubId: homeClub.id,
      playerId: homePlayer.id,
      playerName: homePlayer.name,
      scored: hScored,
      scoreAfter: [homeScore, awayScore]
    });

    // Check early clinch after home kick if away cannot catch up
    const awayRemainingBefore = 5 - (k - 1);
    if (homeScore > awayScore + awayRemainingBefore) break;

    const awayPlayer = aList[(k - 1) % aList.length];
    const aShooting = awayPlayer.shooting || 72;
    const aSkillMod = 'position' in awayPlayer ? getPlayerSkillMatchModifiers(awayPlayer as Player, { minute: 120 }) : null;
    const aPkBoost = aSkillMod ? (aSkillMod.setPieceBonus * 0.6 + aSkillMod.clutchBonus * 0.4) : 0;
    const aProb = Math.max(0.58, Math.min(0.92, 0.76 + (aShooting - 70) * 0.003 + aPkBoost - homeGkPkBonus * 0.5));
    const aScored = rng() < aProb;
    if (aScored) awayScore++;
    kickers.push({
      round: k,
      clubId: awayClub.id,
      playerId: awayPlayer.id,
      playerName: awayPlayer.name,
      scored: aScored,
      scoreAfter: [homeScore, awayScore]
    });

    const remKicks = 5 - k;
    if (homeScore > awayScore + remKicks || awayScore > homeScore + remKicks) {
      break;
    }
  }

  // 2. Sudden death if tied
  let currentRound = Math.floor(kickers.length / 2) + 1;
  let safetyLimit = 0;
  while (homeScore === awayScore && safetyLimit < 15) {
    safetyLimit++;
    const homePlayer = hList[(currentRound - 1) % hList.length];
    const awayPlayer = aList[(currentRound - 1) % aList.length];

    const hScored = rng() < 0.72;
    if (hScored) homeScore++;
    kickers.push({
      round: currentRound,
      clubId: homeClub.id,
      playerId: homePlayer.id,
      playerName: homePlayer.name,
      scored: hScored,
      scoreAfter: [homeScore, awayScore]
    });

    const aScored = rng() < 0.72;
    if (aScored) awayScore++;
    kickers.push({
      round: currentRound,
      clubId: awayClub.id,
      playerId: awayPlayer.id,
      playerName: awayPlayer.name,
      scored: aScored,
      scoreAfter: [homeScore, awayScore]
    });

    currentRound++;
    if (homeScore !== awayScore) break;
  }

  // 3. Fallback decider
  if (homeScore === awayScore) {
    homeScore++;
    const finalHPlayer = hList[0];
    kickers.push({
      round: currentRound,
      clubId: homeClub.id,
      playerId: finalHPlayer.id,
      playerName: finalHPlayer.name,
      scored: true,
      scoreAfter: [homeScore, awayScore]
    });
  }

  const winnerClubId = homeScore > awayScore ? homeClub.id : awayClub.id;

  return {
    homeScore,
    awayScore,
    winnerClubId,
    kickers
  };
}

// -------------------------------------------------------------
// 【純粋ヘルパー：交代・退場・負傷に伴うフォーメーション＆ベンチ即時同期】
// -------------------------------------------------------------
export function applySubstitutionToTactics(
  tactics: TeamTactics,
  outPlayerId: string,
  inPlayerId: string
): TeamTactics {
  if (!outPlayerId || !inPlayerId || outPlayerId === inPlayerId) return tactics;
  const currentStarters = tactics.lineup?.starters || [];
  const hasOut = currentStarters.some(s => s.playerId === outPlayerId);
  const newStarters = hasOut
    ? currentStarters.map(s => (s.playerId === outPlayerId ? { ...s, playerId: inPlayerId } : s))
    : currentStarters;

  // Remove BOTH incoming player and outgoing player from active selectable bench
  const newBench = (tactics.lineup?.bench || []).filter(
    id => id !== inPlayerId && id !== outPlayerId
  );

  const existingReserves = tactics.lineup?.reserves || [];
  const newReserves = existingReserves.filter(id => id !== inPlayerId && id !== outPlayerId);
  if (hasOut) {
    newReserves.push(outPlayerId);
  }

  // Preserve Free Placement customPositions by transferring outgoing player's slot coordinate to incoming sub
  let nextCustomPositions = tactics.customPositions ? { ...tactics.customPositions } : undefined;
  if (hasOut && nextCustomPositions) {
    const outSlot = currentStarters.find(s => s.playerId === outPlayerId);
    const outCoord = nextCustomPositions[outPlayerId] || (outSlot ? {
      x: Math.round(((outSlot.pitchX || 50) / 100) * 1000) / 1000,
      y: Math.round(((outSlot.pitchY || 50) / 100) * 1000) / 1000,
      position: outSlot.position
    } : undefined);
    delete nextCustomPositions[outPlayerId];
    if (outCoord) {
      nextCustomPositions[inPlayerId] = { ...outCoord };
    }
  }

  return {
    ...tactics,
    customPositions: nextCustomPositions,
    lineup: {
      starters: newStarters,
      bench: newBench,
      reserves: newReserves
    }
  };
}

export function removePlayerFromTacticsPitch(
  tactics: TeamTactics,
  playerId: string
): TeamTactics {
  if (!playerId) return tactics;
  let nextCustomPositions = tactics.customPositions;
  if (nextCustomPositions && nextCustomPositions[playerId]) {
    nextCustomPositions = { ...nextCustomPositions };
    delete nextCustomPositions[playerId];
  }
  return {
    ...tactics,
    customPositions: nextCustomPositions,
    lineup: {
      starters: (tactics.lineup?.starters || []).filter(s => s.playerId !== playerId),
      bench: (tactics.lineup?.bench || []).filter(id => id !== playerId),
      reserves: (tactics.lineup?.reserves || []).filter(id => id !== playerId)
    }
  };
}

export function applyMatchEventToTactics(
  tactics: TeamTactics,
  clubId: string,
  event: MatchEvent
): TeamTactics {
  if (!event || event.clubId !== clubId) return tactics;
  if (event.type === 'sub') {
    const outId = event.subOutPlayerId || event.playerId;
    const inId = event.subInPlayerId;
    if (outId && inId) {
      return applySubstitutionToTactics(tactics, outId, inId);
    }
    if (outId) {
      return removePlayerFromTacticsPitch(tactics, outId);
    }
    return tactics;
  }
  if (event.type === 'red_card' || event.type === 'second_yellow') {
    return removePlayerFromTacticsPitch(tactics, event.playerId);
  }
  if (event.type === 'injury') {
    // Only drop from pitch if not replaced by a sub at the same minute (10-man handling occurs via sub event or explicit)
    return tactics;
  }
  return tactics;
}

export interface SimulateMatchOptions {
  skipAutoSubsForClubId?: string;
  forcedSubMinutes?: number[];
  startMinute?: number;
  lockedEvents?: MatchEvent[];
  initialScore?: [number, number];
  subbedOutPlayerIds?: string[];
  initialHomeStarterIds?: string[];
  initialAwayStarterIds?: string[];
  fatigueRateMultiplier?: number;
  returnDeltaPlayersOnly?: boolean;
  homePreferredFormation?: string;
  awayPreferredFormation?: string;
}

function isRegularGoalEvent(e: MatchEvent): boolean {
  if (e.type === 'goal') return true;
  if (e.type === 'penalty') {
    return !(e.description && e.description.includes('PK戦'));
  }
  return false;
}

function isPositionGroupCompatible(outPos: string, inPos: string): boolean {
  if (outPos === inPos) return true;
  if (['ST', 'CF', 'LW', 'RW'].includes(outPos) && ['ST', 'CF', 'LW', 'RW'].includes(inPos)) return true;
  if (['CM', 'CAM', 'CDM', 'LM', 'RM'].includes(outPos) && ['CM', 'CAM', 'CDM', 'LM', 'RM'].includes(inPos)) return true;
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(outPos) && ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(inPos)) return true;
  return false;
}

export function finalizeMatchResultAndPlayerStats(params: {
  fixture: MatchFixture;
  homeClub: Club;
  awayClub: Club;
  initialHomeStarterIds: string[];
  initialAwayStarterIds: string[];
  homeTactics: TeamTactics;
  awayTactics: TeamTactics;
  events: MatchEvent[];
  homeScore: number;
  awayScore: number;
  extraTimePlayed: boolean;
  penaltyShootout?: PenaltyShootoutResult;
  playersRegistry: Record<string, Player>;
  rng: () => number;
  homePossession?: number;
  homeShots?: number;
  awayShots?: number;
  homeShotsOnTarget?: number;
  awayShotsOnTarget?: number;
  homeCorners?: number;
  awayCorners?: number;
  homeFouls?: number;
  awayFouls?: number;
  playerShots?: Record<string, number>;
  playerShotsOnTarget?: Record<string, number>;
  fatigueRateMultiplier?: number;
  returnDeltaPlayersOnly?: boolean;
}): {
  fixture: MatchFixture;
  updatedPlayers: Record<string, Player>;
} {
  const {
    fixture,
    homeClub,
    awayClub,
    initialHomeStarterIds,
    initialAwayStarterIds,
    homeTactics,
    awayTactics,
    events: rawEvents,
    homeScore,
    awayScore,
    extraTimePlayed,
    penaltyShootout,
    playersRegistry,
    rng,
    fatigueRateMultiplier
  } = params;

  const events = [...rawEvents].sort((a, b) => a.minute - b.minute);
  const matchEndMinute = extraTimePlayed ? 120 : 90;
  const isPreseason = fixture.competition === 'pre-season' || fixture.competitionType === 'preseason';
  const isNationalMatch = Boolean(fixture.isNationalTeamMatch || fixture.competitionType === 'international');
  const compCat: CompetitionCategory = isNationalMatch ? 'national_team' : getCompetitionCategory(fixture.competition);

  const deltaOnly = Boolean(params.returnDeltaPlayersOnly);
  const updatedPlayers: Record<string, Player> = deltaOnly ? {} : { ...playersRegistry };
  const getBasePlayer = (id: string): Player | undefined => updatedPlayers[id] ?? playersRegistry[id];

  const starterSlotPositions: Record<string, Position> = {};
  (homeTactics?.lineup?.starters || []).forEach(s => {
    if (s.playerId && s.position) starterSlotPositions[s.playerId] = s.position;
  });
  (awayTactics?.lineup?.starters || []).forEach(s => {
    if (s.playerId && s.position) starterSlotPositions[s.playerId] = s.position;
  });

  const participants: Record<string, PlayerMatchStatSummary> = {};
  const initParticipant = (pId: string, clubId: string, isStarter: boolean, enteredMinute: number) => {
    if (!pId || participants[pId]) return;
    const pObj = getBasePlayer(pId);
    participants[pId] = {
      clubId,
      isStarter,
      enteredMinute,
      exitedMinute: matchEndMinute,
      minutesPlayed: Math.max(1, matchEndMinute - enteredMinute),
      playedPosition: starterSlotPositions[pId] || pObj?.position || 'CM',
      goals: 0,
      assists: 0,
      shots: 0,
      shotsOnTarget: 0,
      passesCompleted: 0,
      passAccuracy: 78,
      keyPasses: 0,
      bigChancesCreated: 0,
      dribblesCompleted: 0,
      ballRecoveries: 0,
      tackles: 0,
      interceptions: 0,
      clearances: 0,
      errorsLeadingToGoal: 0,
      saves: 0,
      goalsConceded: 0,
      yellowCards: 0,
      redCards: 0,
      rating: 6.2,
      cleanSheet: false,
    };
  };

  initialHomeStarterIds.forEach(id => initParticipant(id, homeClub.id, true, 0));
  initialAwayStarterIds.forEach(id => initParticipant(id, awayClub.id, true, 0));

  // Track unused bench players with null rating (Requirement 【2】 unused bench player gets no rating)
  const unusedBenchMap: Record<string, PlayerMatchStatSummary> = {};
  const registerBenchUnused = (benchIds: string[], clubId: string) => {
    (benchIds || []).forEach(id => {
      if (!id || participants[id]) return;
      const pObj = getBasePlayer(id);
      if (!pObj) return;
      unusedBenchMap[id] = {
        clubId,
        isStarter: false,
        enteredMinute: 0,
        exitedMinute: 0,
        minutesPlayed: 0,
        playedPosition: pObj.position,
        goals: 0,
        assists: 0,
        shots: 0,
        shotsOnTarget: 0,
        passesCompleted: 0,
        passAccuracy: 0,
        keyPasses: 0,
        bigChancesCreated: 0,
        dribblesCompleted: 0,
        ballRecoveries: 0,
        tackles: 0,
        interceptions: 0,
        clearances: 0,
        errorsLeadingToGoal: 0,
        saves: 0,
        goalsConceded: 0,
        yellowCards: 0,
        redCards: 0,
        rating: null,
        ratingReason: '出場なし（ベンチ待機）',
        cleanSheet: false,
      };
    });
  };

  const substitutions: MatchSubstitutionRecord[] = [];
  const homePossession = params.homePossession ?? 50;

  let countedShotsHome = 0;
  let countedShotsAway = 0;
  let countedOnTargetHome = 0;
  let countedOnTargetAway = 0;
  let countedFoulsHome = 0;
  let countedFoulsAway = 0;

  events.forEach(e => {
    if (e.type === 'sub') {
      const outId = e.subOutPlayerId || e.playerId;
      const inId = e.subInPlayerId;
      let inheritedPos: Position | undefined;
      if (outId) {
        if (!participants[outId]) {
          initParticipant(outId, e.clubId, true, 0);
        }
        participants[outId].exitedMinute = Math.min(matchEndMinute, Math.max(participants[outId].enteredMinute + 1, e.minute));
        inheritedPos = participants[outId].playedPosition;
      }
      if (inId) {
        initParticipant(inId, e.clubId, false, Math.min(matchEndMinute - 1, Math.max(1, e.minute)));
        if (inheritedPos && participants[inId] && getBasePlayer(inId)?.position !== 'GK') {
          participants[inId].playedPosition = starterSlotPositions[inId] || inheritedPos;
        }
        substitutions.push({
          minute: e.minute,
          clubId: e.clubId,
          outPlayerId: outId,
          outPlayerName: e.subOutPlayerName || e.playerName || playersRegistry[outId]?.name || '',
          inPlayerId: inId,
          inPlayerName: e.subInPlayerName || playersRegistry[inId]?.name || '',
          reason: e.reason || e.description,
        });
      }
      return;
    }

    if (isRegularGoalEvent(e)) {
      if (e.playerId) {
        initParticipant(e.playerId, e.clubId, false, 0);
        const ps = participants[e.playerId];
        ps.goals += 1;
        ps.shots += 1;
        ps.shotsOnTarget += 1;
        if (e.clubId === homeClub.id) {
          countedShotsHome++;
          countedOnTargetHome++;
        } else {
          countedShotsAway++;
          countedOnTargetAway++;
        }
      }
      if (e.assistPlayerId) {
        initParticipant(e.assistPlayerId, e.clubId, false, 0);
        const aps = participants[e.assistPlayerId];
        aps.assists += 1;
        aps.keyPasses = (aps.keyPasses || 0) + 1;
        aps.bigChancesCreated = (aps.bigChancesCreated || 0) + 1;
      }
      return;
    }

    if (e.type === 'big_chance' && e.playerId) {
      initParticipant(e.playerId, e.clubId, false, 0);
      participants[e.playerId].keyPasses = (participants[e.playerId].keyPasses || 0) + 1;
      participants[e.playerId].bigChancesCreated = (participants[e.playerId].bigChancesCreated || 0) + 1;
      return;
    }

    if (e.type === 'save' && e.playerId) {
      initParticipant(e.playerId, e.clubId, false, 0);
      const gkPs = participants[e.playerId];
      gkPs.saves += 1;
      if (e.clubId === homeClub.id) {
        countedShotsAway++;
        countedOnTargetAway++;
      } else {
        countedShotsHome++;
        countedOnTargetHome++;
      }
      return;
    }

    if (e.type === 'woodwork' && e.playerId) {
      initParticipant(e.playerId, e.clubId, false, 0);
      participants[e.playerId].shots += 1;
      if (e.clubId === homeClub.id) countedShotsHome++;
      else countedShotsAway++;
      return;
    }

    if (e.type === 'yellow_card' && e.playerId) {
      initParticipant(e.playerId, e.clubId, false, 0);
      participants[e.playerId].yellowCards += 1;
      if (e.clubId === homeClub.id) countedFoulsHome++;
      else countedFoulsAway++;
      return;
    }

    if ((e.type === 'second_yellow' || e.type === 'red_card') && e.playerId) {
      initParticipant(e.playerId, e.clubId, false, 0);
      const ps = participants[e.playerId];
      if (e.type === 'second_yellow') ps.yellowCards += 1;
      ps.redCards += 1;
      ps.exitedMinute = Math.min(matchEndMinute, Math.max(ps.enteredMinute + 1, e.minute));
      if (e.clubId === homeClub.id) countedFoulsHome++;
      else countedFoulsAway++;

      const baseP = getBasePlayer(e.playerId);
      if (baseP && !isPreseason && !isNationalMatch) {
        const cardDetails = determineRedCardSeverityAndSuspension(e.type === 'second_yellow', rng);
        const existingScoped = baseP.suspension?.competitionSuspensions?.[compCat] || 0;
        if (existingScoped === 0) {
          const nextCompMap = {
            ...(baseP.suspension?.competitionSuspensions || {}),
            [compCat]: cardDetails.matchesRemaining,
          };
          const maxRemaining = Math.max(
            cardDetails.matchesRemaining,
            ...Object.values(nextCompMap).map(v => v || 0),
          );
          updatedPlayers[e.playerId] = {
            ...baseP,
            squadStatus: 'OUT_OF_SQUAD',
            suspension: {
              ...baseP.suspension,
              isSuspended: true,
              matchesRemaining: maxRemaining,
              reason: cardDetails.reason,
              competitionCategory: compCat,
              competitionSuspensions: nextCompMap,
              processedMatchIds: [...(baseP.suspension?.processedMatchIds || []), fixture.id],
            },
          };
        }
      }
      return;
    }

    if (e.type === 'injury' && e.playerId) {
      if (participants[e.playerId]) {
        participants[e.playerId].exitedMinute = Math.min(matchEndMinute, Math.max(participants[e.playerId].enteredMinute + 1, e.minute));
      }
      const baseP = getBasePlayer(e.playerId);
      if (baseP) {
        if (!baseP.injury?.isInjured && baseP.injuryStatus !== 'INJURED') {
          const chosenInj = getRandomWeightedInjury();
          const returnDate = addDays(fixture.date, chosenInj.days);
          updatedPlayers[e.playerId] = {
            ...baseP,
            injuryStatus: 'INJURED',
            injuryStartDate: fixture.date,
            injuryReturnDate: returnDate,
            injuryType: chosenInj.name,
            injuryDaysRemaining: chosenInj.days,
            injury: {
              isInjured: true,
              type: chosenInj.name,
              recoveryDays: chosenInj.days,
              returnDate,
            },
            squadStatus: 'OUT_OF_SQUAD',
          };
        }
      }
    }
  });

  // Register unused bench after processing all substitutions
  registerBenchUnused(homeTactics?.lineup?.bench || [], homeClub.id);
  registerBenchUnused(awayTactics?.lineup?.bench || [], awayClub.id);

  // Finalize minutes, rich role actions, clean sheets, and position-weighted ratings
  const playerRatings: Record<string, number> = {};
  let bestRating = 0;
  let motmId = initialHomeStarterIds[0] || Object.keys(participants)[0];

  Object.entries(participants).forEach(([pId, ps]) => {
    const pObj = getBasePlayer(pId);
    ps.minutesPlayed = Math.max(1, Math.min(matchEndMinute, ps.exitedMinute - ps.enteredMinute));

    if (params.playerShots && params.playerShots[pId]) {
      ps.shots = Math.max(ps.shots, params.playerShots[pId]);
    }
    if (params.playerShotsOnTarget && params.playerShotsOnTarget[pId]) {
      ps.shotsOnTarget = Math.max(ps.shotsOnTarget, params.playerShotsOnTarget[pId]);
    }

    const pos = ps.playedPosition || pObj?.position || 'CM';
    const role = getRoleCategory(pos);
    const isDefenderOrGk = role === 'GK' || role === 'DF';
    const concededByClub = ps.clubId === homeClub.id ? awayScore : homeScore;
    const scoredByClub = ps.clubId === homeClub.id ? homeScore : awayScore;
    ps.goalsConceded = concededByClub;
    ps.cleanSheet = isDefenderOrGk && concededByClub === 0 && ps.minutesPlayed >= 30;

    const teamPoss = ps.clubId === homeClub.id ? homePossession : 100 - homePossession;
    const posPassRate = role === 'GK' ? 0.28 : role === 'MF' ? 0.68 : role === 'DF' ? 0.56 : 0.42;
    const minFraction = ps.minutesPlayed / 90;
    const passingSkill = pObj?.passing || 72;
    const dribbleSkill = pObj?.dribbling || 72;
    const defSkill = pObj?.defending || 68;
    const physSkill = pObj?.physical || 72;

    const passAccuracyVal = Math.max(
      52,
      Math.min(96, Math.round(66 + (passingSkill - 65) * 0.48 + (rng() - 0.5) * 10)),
    );
    const passAttempts = Math.max(
      2,
      Math.round(minFraction * teamPoss * posPassRate * (0.85 + rng() * 0.3)),
    );
    ps.passesCompleted = Math.max(1, Math.round(passAttempts * (passAccuracyVal / 100)));
    ps.passAccuracy = passAccuracyVal;

    // Position-calibrated action metrics
    if (role === 'MF' || role === 'FW') {
      const extraKeyPasses = Math.floor(minFraction * ((passingSkill / 70) * (role === 'MF' ? 2.1 : 1.4)) * (0.4 + rng() * 0.9));
      ps.keyPasses = Math.max(ps.keyPasses || 0, ps.assists + extraKeyPasses);
      if (ps.assists === 0 && ps.keyPasses >= 3 && rng() < 0.42) {
        ps.bigChancesCreated = (ps.bigChancesCreated || 0) + 1;
      }
      ps.dribblesCompleted = Math.max(0, Math.round(minFraction * (dribbleSkill / 68) * (role === 'FW' ? 2.4 : 1.8) * (0.3 + rng() * 0.95)));
    } else {
      ps.dribblesCompleted = Math.max(0, Math.round(minFraction * (dribbleSkill / 85) * 0.9 * rng()));
    }

    if (role === 'DF' || role === 'MF') {
      ps.tackles = Math.max(0, Math.round(minFraction * (defSkill / 66) * (role === 'DF' ? 2.6 : 1.9) * (0.4 + rng() * 0.9)));
      ps.interceptions = Math.max(0, Math.round(minFraction * (defSkill / 68) * (role === 'DF' ? 2.2 : 1.6) * (0.35 + rng() * 0.9)));
      ps.clearances = role === 'DF' ? Math.max(0, Math.round(minFraction * (physSkill / 64) * 3.1 * (0.4 + rng() * 0.9))) : Math.round(minFraction * rng());
      ps.ballRecoveries = Math.max(0, Math.round(minFraction * ((defSkill + physSkill) / 130) * (role === 'MF' ? 4.4 : 3.6) * (0.45 + rng() * 0.8)));
    } else if (role === 'FW') {
      ps.tackles = Math.round(minFraction * 0.9 * rng());
      ps.interceptions = Math.round(minFraction * 0.6 * rng());
      ps.ballRecoveries = Math.round(minFraction * 2.1 * rng());
    } else {
      ps.ballRecoveries = Math.max(1, Math.round(minFraction * 4.5));
    }

    // Rare error leading to goal when conceding heavily
    const errorProb =
      concededByClub >= 3 && (role === 'GK' || role === 'DF')
        ? 0.09
        : concededByClub >= 2 && (role === 'GK' || role === 'DF')
          ? 0.04
          : 0.008;
    ps.errorsLeadingToGoal = ps.minutesPlayed >= 30 && rng() < errorProb ? 1 : 0;

    if (pObj) {
      const computedRating = computePlayerMatchRating({
        player: pObj,
        position: pos,
        minutesPlayed: ps.minutesPlayed,
        isStarter: ps.isStarter,
        goals: ps.goals,
        assists: ps.assists,
        shots: ps.shots,
        shotsOnTarget: ps.shotsOnTarget,
        passesCompleted: ps.passesCompleted,
        passAttempts,
        keyPasses: ps.keyPasses || 0,
        bigChancesCreated: ps.bigChancesCreated || 0,
        dribblesCompleted: ps.dribblesCompleted || 0,
        ballRecoveries: ps.ballRecoveries || 0,
        tackles: ps.tackles || 0,
        interceptions: ps.interceptions || 0,
        clearances: ps.clearances || 0,
        saves: ps.saves,
        goalsConceded: concededByClub,
        errorsLeadingToGoal: ps.errorsLeadingToGoal || 0,
        yellowCards: ps.yellowCards,
        redCards: ps.redCards,
        cleanSheet: ps.cleanSheet,
        teamGoals: scoredByClub,
        opponentGoals: concededByClub,
      });
      ps.rating = computedRating;
      ps.ratingReason = buildMatchRatingReason(pObj, ps, scoredByClub, concededByClub);
    }

    if (ps.rating !== null) {
      playerRatings[pId] = ps.rating;
      const teamWon = scoredByClub > concededByClub;
      const motmScore = ps.rating + (teamWon ? 0.15 : 0) + ps.goals * 0.08 + ps.assists * 0.05;
      if (motmScore > bestRating) {
        bestRating = motmScore;
        motmId = pId;
      }
    }
  });

  const combinedMatchStats: Record<string, PlayerMatchStatSummary> = {
    ...unusedBenchMap,
    ...participants,
  };

  const matchAwards = computeMatchStandouts({
    playerMatchStats: combinedMatchStats,
    players: deltaOnly ? playersRegistry : updatedPlayers,
    clubs: { [homeClub.id]: homeClub, [awayClub.id]: awayClub },
    homeClubId: homeClub.id,
    awayClubId: awayClub.id,
    homeScore,
    awayScore,
  });
  if (matchAwards.motm?.playerId) {
    motmId = matchAwards.motm.playerId;
  }

  // Apply cumulative stats, fatigue, position proficiency growth, and OVR growth for ALL participants
  const updateStatBucket = (
    bucket: PlayerStats | undefined,
    ps: PlayerMatchStatSummary,
    conceded: number,
    isGk: boolean,
    isMotm: boolean,
  ): PlayerStats => {
    const base: PlayerStats = bucket
      ? { ...bucket }
      : {
          appearances: 0,
          starts: 0,
          subAppearances: 0,
          minutes: 0,
          goals: 0,
          assists: 0,
          cleanSheets: 0,
          yellowCards: 0,
          redCards: 0,
          avgRating: 0,
          highestRating: 0,
          lowestRating: 0,
          motmAwards: 0,
          saves: 0,
          goalsConceded: 0,
        };
    const r = ps.rating ?? 6.5;
    const prevApps = base.appearances || 0;
    const prevAvg = base.avgRating || 6.5;
    base.appearances = prevApps + 1;
    base.starts = (base.starts || 0) + (ps.isStarter ? 1 : 0);
    base.subAppearances = (base.subAppearances || 0) + (!ps.isStarter ? 1 : 0);
    base.minutes = (base.minutes || 0) + ps.minutesPlayed;
    base.goals = (base.goals || 0) + ps.goals;
    base.assists = (base.assists || 0) + ps.assists;
    base.saves = (base.saves || 0) + ps.saves;
    base.yellowCards = (base.yellowCards || 0) + ps.yellowCards;
    base.redCards = (base.redCards || 0) + ps.redCards;
    base.avgRating = +((prevAvg * prevApps + r) / (prevApps + 1)).toFixed(2);
    if (ps.rating !== null) {
      base.highestRating = base.highestRating && base.highestRating > 0 ? Math.max(base.highestRating, ps.rating) : ps.rating;
      base.lowestRating = base.lowestRating && base.lowestRating > 0 ? Math.min(base.lowestRating, ps.rating) : ps.rating;
    }
    if (isMotm) {
      base.motmAwards = (base.motmAwards || 0) + 1;
    }
    if (ps.cleanSheet) base.cleanSheets = (base.cleanSheets || 0) + 1;
    if (isGk) {
      base.goalsConceded = (base.goalsConceded || 0) + conceded;
    }
    return base;
  };

  Object.entries(participants).forEach(([pId, ps]) => {
    const existing = getBasePlayer(pId);
    if (!existing) return;

    let updated: Player = {
      ...existing,
      stats: { ...existing.stats },
      preseasonStats: existing.preseasonStats ? { ...existing.preseasonStats } : undefined,
      competitionStats: existing.competitionStats ? { ...existing.competitionStats } : {},
    };

    const teamTactics = ps.clubId === homeClub.id ? homeTactics : awayTactics;
    const starterSlot = (teamTactics.lineup?.starters || []).find(s => s.playerId === pId);
    const matchRolePosition = ps.playedPosition || starterSlot?.position || existing.position;
    const fixtureDateStr = fixture.date || '2026-08-01';
    const recentDates = (existing.recentMatchDates || []).filter(d => {
      const diff = Math.round((new Date(fixtureDateStr).getTime() - new Date(d).getTime()) / (1000 * 3600 * 24));
      return diff > 0 && diff <= 14;
    });
    const recent6DaysCount = recentDates.filter(d => {
      const diff = Math.round((new Date(fixtureDateStr).getTime() - new Date(d).getTime()) / (1000 * 3600 * 24));
      return diff > 0 && diff <= 6;
    }).length;

    if (existing.lastFatigueAppliedFixtureId !== fixture.id) {
      const startAvailStamina = Math.max(0, Math.min(100, 100 - Math.round(existing.fatigue || 0)));
      const calculatedFatigueDelta = calculateMatchFatigueDelta(
        existing,
        ps.minutesPlayed,
        teamTactics.instructions || '標準的',
        !ps.isStarter,
        {
          matchPosition: matchRolePosition,
          congestionMatches: recent6DaysCount,
          fatigueRateMultiplier: fatigueRateMultiplier ?? 1.0
        },
      );
      const nextFatigue = Math.max(0, Math.min(100, Math.round((updated.fatigue || 0) + calculatedFatigueDelta)));
      const endAvailStamina = Math.max(0, Math.min(100, 100 - nextFatigue));
      const baseNaturalStam = existing.stamina ?? computeIndividualBaseStamina(existing);

      updated.fatigue = nextFatigue;
      updated.stamina = baseNaturalStam;
      updated.maxStamina = existing.maxStamina ?? baseNaturalStam;
      updated.matchStartStamina = startAvailStamina;
      updated.matchEndStamina = endAvailStamina;
      updated.currentMatchStamina = endAvailStamina;
      updated.inMatchStamina = endAvailStamina;
      updated.accumulatedFatigue = nextFatigue;
      updated.recoveryState = deriveRecoveryStateLabel(nextFatigue);
      updated.recentMinutesPlayed = Math.min(600, (existing.recentMinutesPlayed || 0) + ps.minutesPlayed);
      updated.recentMatchesCount = recentDates.length + 1;
      updated.lastMatchDate = fixtureDateStr;
      updated.recentMatchDates = [...recentDates, fixtureDateStr].slice(-6);
      updated.lastFatigueAppliedFixtureId = fixture.id;
    }

    const conceded = ps.clubId === homeClub.id ? awayScore : homeScore;
    const isMotm = motmId === pId;
    const isGk = existing.position === 'GK';

    if (isNationalMatch) {
      // Strictly isolate National Team stats from Club Season Stats (Requirement 【9】【15】)
      updated.nationalStats = updateStatBucket(updated.nationalStats, ps, conceded, isGk, isMotm);
      updated.nationalCareerStats = updateStatBucket(updated.nationalCareerStats, ps, conceded, isGk, isMotm);
      updated.nationalCaps = (updated.nationalCaps || 0) + 1;
      updated.nationalGoals = (updated.nationalGoals || 0) + ps.goals;
      const nationCode = ps.clubId;
      if (!updated.nationalTeamLockedCode && nationCode) {
        updated.nationalTeamLockedCode = nationCode;
      }
      updated.competitionStats = {
        ...(updated.competitionStats || {}),
        national_team: updateStatBucket(updated.competitionStats?.national_team, ps, conceded, isGk, isMotm),
      };
    } else if (isPreseason) {
      updated.preseasonStats = updateStatBucket(updated.preseasonStats, ps, conceded, isGk, isMotm);
    } else {
      updated.stats = updateStatBucket(updated.stats, ps, conceded, isGk, isMotm);
      const compKey = fixture.competition;
      updated.competitionStats![compKey] = updateStatBucket(
        updated.competitionStats![compKey],
        ps,
        conceded,
        isGk,
        isMotm,
      );
    }

    // Apply gradual position proficiency growth when played outside natural position (Requirement 【7】)
    const profRes = applyMatchPositionProficiencyGrowth(
      updated,
      matchRolePosition,
      ps.minutesPlayed,
      ps.rating,
    );
    updated = profRes.player;

    const effectiveRating = ps.rating ?? 6.5;
    const isCupMatch = compCat === 'domestic_cup' || compCat === 'ucl' || compCat === 'uel' || compCat === 'uecl';
    const isRotatedPlayer = (existing.squadStatus && existing.squadStatus !== 'STARTING') || (existing.fatigue || 0) <= 15;
    const growthResult = (!isPreseason && !isNationalMatch)
      ? processPlayerPerformanceGrowth(updated, {
          rating: effectiveRating,
          minutes: ps.minutesPlayed,
          goals: ps.goals,
          assists: ps.assists,
          cleanSheet: ps.cleanSheet,
          isMotm,
          saves: ps.saves,
          passesCompleted: ps.passesCompleted,
          isRotatedPlayer,
          isCupMatch,
        })
      : updated;
    let progressed: Player = {
      ...updated,
      pace: growthResult.pace,
      shooting: growthResult.shooting,
      passing: growthResult.passing,
      dribbling: growthResult.dribbling,
      defending: growthResult.defending,
      physical: growthResult.physical,
      gk: growthResult.gk,
      exactOvr: growthResult.exactOvr,
      ovr: growthResult.ovr,
      matchRatingsHistory: growthResult.matchRatingsHistory,
    };

    const skillClub = ps.clubId === homeClub.id ? homeClub : ps.clubId === awayClub.id ? awayClub : undefined;
    const skillProg = processMatchSkillProgression(
      progressed,
      {
        rating: effectiveRating,
        goals: ps.goals,
        assists: ps.assists,
        cleanSheet: ps.cleanSheet,
        saves: ps.saves,
        isMotm,
        minutes: ps.minutesPlayed,
      },
      fixture.date,
      skillClub,
    );
    progressed = syncPlayerGkAttributes(skillProg.player);
    progressed = recalculateDynamicMarketValue(
      progressed,
      fixture.date,
      ps.goals > 0 || effectiveRating >= 7.6 ? '公式戦での活躍に伴う市場価値上昇' : '公式戦パフォーマンス評価更新',
    );

    updatedPlayers[pId] = progressed;
  });

  // Ensure unused bench players also synchronize matchStartStamina/matchEndStamina cleanly (with zero drain)
  Object.keys(unusedBenchMap).forEach(pId => {
    const existing = getBasePlayer(pId);
    if (!existing) return;
    const avail = Math.max(0, Math.min(100, 100 - Math.round(existing.fatigue || 0)));
    updatedPlayers[pId] = {
      ...existing,
      matchStartStamina: avail,
      matchEndStamina: avail,
      currentMatchStamina: avail,
      inMatchStamina: avail,
      accumulatedFatigue: Math.round(existing.fatigue || 0),
      recoveryState: deriveRecoveryStateLabel(existing.fatigue || 0),
      lastFatigueAppliedFixtureId: fixture.id
    };
  });

  const finalHomeShots = Math.max(homeScore, params.homeShots ?? countedShotsHome);
  const finalAwayShots = Math.max(awayScore, params.awayShots ?? countedShotsAway);
  const finalHomeOnTarget = Math.max(homeScore, params.homeShotsOnTarget ?? countedOnTargetHome);
  const finalAwayOnTarget = Math.max(awayScore, params.awayShotsOnTarget ?? countedOnTargetAway);
  const homeSliderEff = computeTacticalSliderEffects(resolveEffectiveSliders(homeTactics));
  const awaySliderEff = computeTacticalSliderEffects(resolveEffectiveSliders(awayTactics));

  const finalHomeCorners = Math.max(1, params.homeCorners ?? Math.max(1, Math.round(finalHomeShots * 0.4)));
  const finalAwayCorners = Math.max(1, params.awayCorners ?? Math.max(1, Math.round(finalAwayShots * 0.4)));
  const baseHomeFouls = Math.round(8 * homeSliderEff.foulRateMult + rng() * 3);
  const baseAwayFouls = Math.round(8 * awaySliderEff.foulRateMult + rng() * 3);
  const finalHomeFouls = Math.max(4, (params.homeFouls ?? countedFoulsHome) + baseHomeFouls);
  const finalAwayFouls = Math.max(4, (params.awayFouls ?? countedFoulsAway) + baseAwayFouls);

  const homeXG = +(finalHomeOnTarget * 0.32 + (finalHomeShots - finalHomeOnTarget) * 0.06).toFixed(2);
  const awayXG = +(finalAwayOnTarget * 0.30 + (finalAwayShots - finalAwayOnTarget) * 0.06).toFixed(2);
  const homePasses = Math.max(120, Math.round(homePossession * 8.5 * homeSliderEff.passVolumeMult));
  const awayPasses = Math.max(120, Math.round((100 - homePossession) * 8.5 * awaySliderEff.passVolumeMult));
  const homePassAcc = Math.max(66, Math.min(94, Math.round(83 + rng() * 7 + homeSliderEff.passAccuracyDelta)));
  const awayPassAcc = Math.max(66, Math.min(94, Math.round(81 + rng() * 7 + awaySliderEff.passAccuracyDelta)));

  const stats: MatchStats = {
    homeScore,
    awayScore,
    possession: homePossession,
    shots: [finalHomeShots, finalAwayShots],
    shotsOnTarget: [finalHomeOnTarget, finalAwayOnTarget],
    xG: [homeXG, awayXG],
    corners: [finalHomeCorners, finalAwayCorners],
    fouls: [finalHomeFouls, finalAwayFouls],
    passesCompleted: [homePasses, awayPasses],
    passAccuracy: [homePassAcc, awayPassAcc],
    playerRatings,
    matchAwards,
    substitutions,
    playerMatchStats: combinedMatchStats,
  };

  const updatedFixture: MatchFixture = {
    ...fixture,
    status: 'finished',
    homeScore,
    awayScore,
    extraTimePlayed,
    penaltyShootout,
    events,
    stats,
    motmPlayerId: motmId,
    isResultApplied: false,
  };

  return {
    fixture: updatedFixture,
    updatedPlayers,
  };
}

// -------------------------------------------------------------
// 【3 & 4. 試合シミュレーションエンジン (0-0過多解消・時系列交代連動・時間帯展開)】
// -------------------------------------------------------------
export function simulateFullMatch(
  fixture: MatchFixture,
  homeClub: Club,
  awayClub: Club,
  homeTactics: TeamTactics,
  awayTactics: TeamTactics,
  playersRegistry: Record<string, Player>,
  forcedSeed?: number,
  options?: SimulateMatchOptions
): {
  fixture: MatchFixture;
  updatedPlayers: Record<string, Player>;
} {
  const startMinute = options?.startMinute ?? 0;
  const events: MatchEvent[] = options?.lockedEvents ? [...options.lockedEvents] : [];
  const tempPlayers = playersRegistry;

  const effectiveSeed =
    forcedSeed ??
    fixture.matchSeed ??
    hashStringToNumber(`${fixture.id}_${homeClub.id}_${awayClub.id}_${fixture.date || '2026-08-01'}_${startMinute}`);
  const rng = createPRNG(effectiveSeed);

  let effectiveHomeTactics = homeTactics;
  let effectiveAwayTactics = awayTactics;

  const isPlayerAvailableForThisFixture = (p: Player | undefined, club: Club): boolean => {
    if (!p) return false;
    if (p.injuryStatus === 'INJURED' || p.injury?.isInjured) return false;
    if (!fixture.isNationalTeamMatch && p.clubId !== club.id) return false;
    if (isPlayerSuspendedForCompetition(p, fixture.competition).isSuspended) return false;
    return true;
  };

  const sanitizeStarters = (club: Club, tactics?: TeamTactics): { starters: string[]; updatedTactics?: TeamTactics } => {
    const rawStarters = (tactics?.lineup?.starters || [])
      .map((s: any) => (typeof s === 'string' ? s : s?.playerId))
      .filter(Boolean);
    const valid: string[] = [];
    const clubPlayerIds = (club?.playerIds && club.playerIds.length > 0)
      ? club.playerIds
      : Object.values(tempPlayers).filter(p => p.clubId === club.id).map(p => p.id);

    rawStarters.forEach(pId => {
      const p = tempPlayers[pId];
      if (isPlayerAvailableForThisFixture(p, club)) {
        valid.push(pId);
      }
    });

    if (startMinute === 0 && valid.length < 11) {
      for (const pId of clubPlayerIds) {
        if (valid.length >= 11) break;
        if (!valid.includes(pId)) {
          const p = tempPlayers[pId];
          if (isPlayerAvailableForThisFixture(p, club)) {
            valid.push(pId);
          }
        }
      }
    }

    // Fallback: if club somehow had <11 healthy, fill from remaining club players so match never crashes
    if (startMinute === 0 && valid.length < 11) {
      for (const pId of clubPlayerIds) {
        if (valid.length >= 11) break;
        if (!valid.includes(pId) && tempPlayers[pId]) {
          valid.push(pId);
        }
      }
    }

    return { starters: valid };
  };

  const homeSanitized = sanitizeStarters(homeClub, homeTactics);
  const awaySanitized = sanitizeStarters(awayClub, awayTactics);
  let homePitchPlayers = homeSanitized.starters;
  let awayPitchPlayers = awaySanitized.starters;
  if (homeSanitized.updatedTactics) effectiveHomeTactics = homeSanitized.updatedTactics;
  if (awaySanitized.updatedTactics) effectiveAwayTactics = awaySanitized.updatedTactics;

  const initialHomeStarterIds =
    startMinute === 0
      ? [...homePitchPlayers]
      : options?.initialHomeStarterIds
        ? [...options.initialHomeStarterIds]
        : [...homePitchPlayers];
  const initialAwayStarterIds =
    startMinute === 0
      ? [...awayPitchPlayers]
      : options?.initialAwayStarterIds
        ? [...options.initialAwayStarterIds]
        : [...awayPitchPlayers];

  const homeStartersList = homePitchPlayers.map(id => tempPlayers[id]).filter(Boolean);
  const awayStartersList = awayPitchPlayers.map(id => tempPlayers[id]).filter(Boolean);

  const getFormationProfile = (tactics: TeamTactics, startersList: Player[]) => {
    const f = tactics.formation;
    const is5Back = f.startsWith('5-') || startersList.filter(p => ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position)).length >= 5;
    const is3Back = f.startsWith('3-');
    const is4Back = f.startsWith('4-');
    const wingCount = startersList.filter(p => ['LW', 'RW', 'LM', 'RM', 'LWB', 'RWB'].includes(p.position)).length;
    const centralCount = startersList.filter(p => ['CAM', 'CM', 'CDM', 'ST', 'CF'].includes(p.position)).length;
    const fwCount = startersList.filter(p => ['ST', 'CF', 'RW', 'LW'].includes(p.position)).length;
    const mfCount = startersList.filter(p => ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(p.position)).length;

    const coords = (tactics.lineup.starters || []).map(s => {
      const freeCoord = tactics.placementMode === 'free' ? tactics.customPositions?.[s.playerId] : undefined;
      return {
        x: freeCoord ? freeCoord.x : (s.pitchX || 50) / 100,
        y: freeCoord ? freeCoord.y : (s.pitchY || 50) / 100,
        pos: freeCoord?.position || s.position
      };
    });
    const outfieldCoords = coords.filter(c => c.pos !== 'GK');
    const avgPitchY = outfieldCoords.length > 0
      ? (outfieldCoords.reduce((acc, c) => acc + c.y, 0) / outfieldCoords.length) * 100
      : 50;
    const widthSpread = outfieldCoords.length > 0
      ? outfieldCoords.reduce((acc, c) => acc + Math.abs(c.x - 0.5), 0) / outfieldCoords.length
      : 0.22;
    const dfLineY = outfieldCoords.length > 0
      ? Math.max(...outfieldCoords.map(c => c.y))
      : 0.80;
    const fwDepthY = outfieldCoords.length > 0
      ? Math.min(...outfieldCoords.map(c => c.y))
      : 0.16;

    const pushUpBase = Math.max(0.84, Math.min(1.20, (52 - avgPitchY) * 0.012 + 1.0));
    const freeAttackFactor = tactics.placementMode === 'free'
      ? Math.max(0.92, Math.min(1.12, (0.22 - fwDepthY) * 0.35 + (widthSpread > 0.25 ? 1.03 : 1.0)))
      : 1.0;
    const freeDefenseFactor = tactics.placementMode === 'free'
      ? Math.max(0.92, Math.min(1.12, (dfLineY - 0.72) * 0.45 + (widthSpread < 0.21 ? 1.03 : 1.0)))
      : 1.0;
    const pushUpFactor = Math.max(0.84, Math.min(1.22, pushUpBase * freeAttackFactor));

    return {
      is5Back,
      is3Back,
      is4Back,
      wingCount,
      centralCount,
      fwCount,
      mfCount,
      pushUpFactor,
      freeDefenseFactor,
      isWingOriented: f === '4-3-3' || f === '4-2-4' || f === '3-4-3' || wingCount >= 4 || widthSpread >= 0.26,
      isCamDominant: f === '4-2-3-1' || f === '4-3-1-2' || f === '5-2-2-1',
      isMidfieldDominant: f === '3-5-2' || f === '4-5-1' || f === '4-1-4-1' || mfCount >= 5,
      isSolidDefense: is5Back || f === '5-3-2' || f === '5-4-1'
    };
  };

  const computeTeamRatings = (
    pitchIds: string[],
    tactics: TeamTactics,
    isHomeTeam: boolean,
    freshBoostCount: number,
    minute: number = 45,
    subbedInIds?: Set<string>,
    goalDiff: number = 0,
    clubObj?: Club
  ) => {
    const pitchList = pitchIds.map(id => tempPlayers[id]).filter(Boolean);
    const getSkillWeightedSubRating = (positions: string[], role: 'fw' | 'mf' | 'df', fallback: number): number => {
      const filtered = pitchList.filter(p => positions.includes(p.position));
      if (filtered.length === 0) return fallback;
      return filtered.reduce((acc, p) => {
        const base = calculateEffectivePlayerPower(p);
        const mods = getPlayerSkillMatchModifiers(p, {
          minute,
          isSubbedIn: subbedInIds?.has(p.id),
          isHome: isHomeTeam,
          goalDiff
        });
        const mult = role === 'fw'
          ? (mods.finishingMult * 0.45 + mods.dribbleMult * 0.35 + mods.longShotMult * 0.2) * (1 + mods.clutchBonus * 0.5)
          : role === 'mf'
            ? (mods.passMult * 0.55 + mods.crossMult * 0.25 + mods.defenseMult * 0.2) * (1 + mods.setPieceBonus * 0.4 + mods.clutchBonus * 0.4)
            : (mods.defenseMult * 0.8 + mods.passMult * 0.2) * (1 + mods.clutchBonus * 0.4);
        return acc + base * mult;
      }, 0) / filtered.length;
    };

    const fwPower = getSkillWeightedSubRating(['ST', 'CF', 'RW', 'LW'], 'fw', 72);
    const mfPower = getSkillWeightedSubRating(['CAM', 'CM', 'CDM', 'RM', 'LM'], 'mf', 72);
    const dfPower = getSkillWeightedSubRating(['CB', 'RB', 'LB', 'LWB', 'RWB'], 'df', 72);
    const gkPlayer = pitchList.find(p => p.position === 'GK');
    const gkMods = gkPlayer ? getPlayerSkillMatchModifiers(gkPlayer, { minute, isHome: isHomeTeam, goalDiff }) : null;
    const gkPower = (gkPlayer?.ovr || 72) * (gkMods ? (gkMods.gkSaveMult * 0.65 + gkMods.gk1v1Mult * 0.2 + gkMods.gkCrossMult * 0.15) : 1.0);
    const profile = getFormationProfile(tactics, pitchList);
    const freshMult = 1 + Math.min(0.06, freshBoostCount * 0.015);

    const isEuroCupComp = ['ucl', 'uel', 'uecl'].includes(fixture.competition);
    const euroPedigreeMult = isEuroCupComp && clubObj
      ? Math.max(0.90, Math.min(1.11, 1 + ((clubObj.reputation || 72) - 74) * 0.0045))
      : 1.0;

    let attack = (fwPower * 0.55 + mfPower * 0.45) * (isHomeTeam ? 1.055 : 1.0) * profile.pushUpFactor * freshMult * euroPedigreeMult;
    if (profile.isWingOriented || profile.fwCount >= 3) attack *= 1.045;
    if (profile.isMidfieldDominant) attack *= 1.025;

    let defense = (dfPower * 0.65 + gkPower * 0.35) * (isHomeTeam ? 1.03 : 1.0) * profile.freeDefenseFactor * freshMult * euroPedigreeMult;
    if (profile.isSolidDefense) defense *= 1.12;

    // Synchronize all 6 tactical instruction axes with match engine simulation
    const instr = tactics.instructions || ({} as TeamTactics['instructions']);
    const attStyle = String(instr.attackingStyle || '');
    const defStyle = String(instr.defensiveStyle || '');
    const pressInt = String(instr.pressIntensity || '');
    const defLine = String(instr.defensiveLine || '');
    const tempo = String(instr.tempo || '');
    const counterUrg = String(instr.counterUrgency || '');

    let possessionBonus = 0;
    let tempoPaceMult = 1.0;
    let counterDangerBonus = 1.0;

    if (attStyle.includes('ティキタカ')) {
      possessionBonus += 5.5;
      attack *= 1.035;
    } else if (attStyle.includes('ポゼッション')) {
      possessionBonus += 4.5;
      attack *= 1.02;
    } else if (attStyle.includes('ポジショナル') || attStyle.includes('ハーフスペース')) {
      possessionBonus += 2.5;
      attack *= 1.035;
    } else if (attStyle.includes('サイド攻撃')) {
      attack *= profile.wingCount >= 2 ? 1.045 : 1.015;
    } else if (attStyle.includes('中央突破')) {
      attack *= profile.centralCount >= 4 ? 1.04 : 1.015;
    } else if (attStyle.includes('ダイレクト・カウンター')) {
      possessionBonus -= 4.5;
      counterDangerBonus *= 1.05;
    } else if (attStyle.includes('ロングボール')) {
      possessionBonus -= 3.5;
      attack *= 1.015;
    } else if (attStyle.includes('偽9番')) {
      possessionBonus += 3.0;
      attack *= 1.025;
    }

    if (defStyle.includes('ゲーゲンプレス')) {
      attack *= 1.045;
      defense *= 0.975;
      possessionBonus += 3.0;
    } else if (defStyle.includes('ハイプレス')) {
      attack *= 1.03;
      defense *= 0.985;
      possessionBonus += 2.0;
    } else if (defStyle.includes('カテナチオ') || defStyle.includes('ローブロック')) {
      defense *= 1.07;
      attack *= 0.965;
      possessionBonus -= 4.0;
    } else if (defStyle.includes('オールコート')) {
      defense *= 1.03;
      attack *= 1.02;
    } else if (defStyle.includes('サイド誘導')) {
      defense *= 1.025;
    }

    if (pressInt.includes('非常に激しい') || pressInt.includes('相手CB・GK')) {
      possessionBonus += 2.5;
      attack *= 1.025;
      defense *= 0.985;
    } else if (pressInt.includes('激しい')) {
      possessionBonus += 1.5;
      attack *= 1.015;
    } else if (pressInt.includes('控えめ') || pressInt.includes('リトリート')) {
      defense *= 1.03;
      possessionBonus -= 2.0;
    } else if (pressInt.includes('セカンドボール')) {
      possessionBonus += 1.5;
      defense *= 1.015;
    }

    if (defLine.includes('超ハイライン')) {
      possessionBonus += 2.5;
      attack *= 1.03;
      defense *= 0.965;
    } else if (defLine.includes('ハイライン')) {
      possessionBonus += 1.5;
      attack *= 1.015;
      defense *= 0.985;
    } else if (defLine.includes('ディープライン')) {
      defense *= 1.045;
      attack *= 0.975;
      possessionBonus -= 2.5;
    }

    if (tempo.includes('超高速') || tempo.includes('ハイテンポ')) {
      tempoPaceMult = 1.06;
      attack *= 1.02;
    } else if (tempo.includes('速い')) {
      tempoPaceMult = 1.03;
    } else if (tempo.includes('落ち着') || tempo.includes('ゆっくり')) {
      tempoPaceMult = 0.96;
      possessionBonus += 2.5;
      defense *= 1.015;
    }

    if (counterUrg.includes('最優先')) {
      counterDangerBonus *= 1.05;
      possessionBonus -= 2.0;
    } else if (counterUrg.includes('自陣保持') || counterUrg.includes('ボール保持')) {
      possessionBonus += 3.0;
      counterDangerBonus *= 0.97;
    }

    // Apply continuous 5-axis tactical slider deltas relative to instruction anchor (zero double-counting)
    const sliderEffects = computeTacticalSliderEffects(resolveEffectiveSliders(tactics), {
      wingCount: profile.wingCount,
      centralCount: profile.centralCount,
      anchor: getInstructionAnchorSliders(instr)
    });
    const prefFormOpt = isHomeTeam ? options?.homePreferredFormation : options?.awayPreferredFormation;
    const prefFormationMult = prefFormOpt && tactics.formation === prefFormOpt ? 1.02 : 1.0;
    attack *= sliderEffects.attackMult * prefFormationMult;
    defense *= sliderEffects.defenseMult * prefFormationMult;
    possessionBonus += sliderEffects.possessionBonus;
    tempoPaceMult *= sliderEffects.tempoPaceMult;
    counterDangerBonus *= sliderEffects.counterDangerMult;

    return { fwPower, mfPower, dfPower, gkPower, attack, defense, possessionBonus, tempoPaceMult, counterDangerBonus, sliderEffects };
  };

  let homeScore = options?.initialScore ? options.initialScore[0] : 0;
  let awayScore = options?.initialScore ? options.initialScore[1] : 0;
  let homeShots = 0;
  let awayShots = 0;
  let homeShotsOnTarget = 0;
  let awayShotsOnTarget = 0;
  let homeCorners = 0;
  let awayCorners = 0;
  let homeFouls = 0;
  let awayFouls = 0;

  const playerGoals: Record<string, number> = {};
  const playerAssists: Record<string, number> = {};
  const playerShots: Record<string, number> = {};
  const playerShotsOnTarget: Record<string, number> = {};
  const yellowCardCounts: Record<string, number> = {};
  const subbedOutSet = new Set<string>(options?.subbedOutPlayerIds || []);
  const usedHomeBenchIds = new Set<string>();
  const usedAwayBenchIds = new Set<string>();
  const homeSubbedInIds = new Set<string>();
  const awaySubbedInIds = new Set<string>();

  // Seed card/sub tracking from prior locked events when resuming mid-match
  events.forEach(e => {
    if (e.type === 'yellow_card' && e.playerId) {
      yellowCardCounts[e.playerId] = (yellowCardCounts[e.playerId] || 0) + 1;
    } else if (e.type === 'sub') {
      const outId = e.subOutPlayerId || e.playerId;
      const inId = e.subInPlayerId;
      if (outId) subbedOutSet.add(outId);
      if (inId) {
        if (e.clubId === homeClub.id) {
          usedHomeBenchIds.add(inId);
          homeSubbedInIds.add(inId);
        } else {
          usedAwayBenchIds.add(inId);
          awaySubbedInIds.add(inId);
        }
      }
    } else if (isRegularGoalEvent(e)) {
      if (!options?.initialScore) {
        if (e.clubId === homeClub.id) homeScore++;
        else awayScore++;
      }
      if (e.playerId) {
        playerGoals[e.playerId] = (playerGoals[e.playerId] || 0) + 1;
        playerShots[e.playerId] = (playerShots[e.playerId] || 0) + 1;
        playerShotsOnTarget[e.playerId] = (playerShotsOnTarget[e.playerId] || 0) + 1;
      }
      if (e.assistPlayerId) {
        playerAssists[e.assistPlayerId] = (playerAssists[e.assistPlayerId] || 0) + 1;
      }
      if (e.clubId === homeClub.id) {
        homeShots++;
        homeShotsOnTarget++;
      } else {
        awayShots++;
        awayShotsOnTarget++;
      }
    }
  });

  const buildDynamicSubCheckpoints = (clubId: string): number[] => {
    if (options?.forcedSubMinutes && options.forcedSubMinutes.length > 0) {
      return options.forcedSubMinutes.slice().sort((a, b) => a - b);
    }
    const h = hashStringToNumber(`${clubId}_${fixture.id}_${effectiveSeed}`);
    const w2 = 60 + (h % 6);             // 60..65
    const w3 = 66 + ((h >> 3) % 5);      // 66..70
    const w4 = 71 + ((h >> 6) % 5);      // 71..75
    const w5 = 78 + ((h >> 9) % 7);      // 78..84
    return [45, w2, w3, w4, w5];
  };

  const homeSubCheckpoints = buildDynamicSubCheckpoints(homeClub.id);
  const awaySubCheckpoints = buildDynamicSubCheckpoints(awayClub.id);
  const existingHomeSubs = events.filter(e => e.type === 'sub' && e.clubId === homeClub.id);
  const existingAwaySubs = events.filter(e => e.type === 'sub' && e.clubId === awayClub.id);
  let homeSubCount = existingHomeSubs.length;
  let awaySubCount = existingAwaySubs.length;
  // Count distinct in-play second-half stoppage windows already consumed (HT 45' is free)
  let homeWindowsUsed = new Set(existingHomeSubs.filter(e => e.minute !== 45).map(e => e.minute)).size;
  let awayWindowsUsed = new Set(existingAwaySubs.filter(e => e.minute !== 45).map(e => e.minute)).size;
  const triggeredHomeSubWindows = new Set<number>();
  const triggeredAwaySubWindows = new Set<number>();

  // Prevent re-running past sub windows when resuming after minute > window
  homeSubCheckpoints.forEach(cp => {
    if (cp <= startMinute) triggeredHomeSubWindows.add(cp);
  });
  awaySubCheckpoints.forEach(cp => {
    if (cp <= startMinute) triggeredAwaySubWindows.add(cp);
  });

  const executeSingleAiSubAtMinute = (
    teamClub: Club,
    pitchIds: string[],
    tactics: TeamTactics,
    usedBenchSet: Set<string>,
    subbedInSet: Set<string>,
    minute: number,
    scoreDiff: number
  ): { didSub: boolean; newPitchIds: string[]; urgentRemaining: boolean } => {
    const benchIds = tactics.lineup?.bench || [];
    const availableBench = benchIds
      .map(id => tempPlayers[id])
      .filter(
        p =>
          p &&
          p.position !== 'GK' &&
          !p.injury?.isInjured &&
          !isPlayerSuspendedForCompetition(p, fixture.competition).isSuspended &&
          !usedBenchSet.has(p.id) &&
          !subbedOutSet.has(p.id) &&
          !pitchIds.includes(p.id)
      );

    if (availableBench.length === 0) return { didSub: false, newPitchIds: pitchIds, urgentRemaining: false };

    const candidates = pitchIds
      .map(id => tempPlayers[id])
      .filter(p => p && p.position !== 'GK' && !subbedInSet.has(p.id));

    if (candidates.length === 0) return { didSub: false, newPitchIds: pitchIds, urgentRemaining: false };

    // Club / Manager tactical substitution tendency profile
    const clubHash = hashStringToNumber(teamClub.id);
    const managerBias = (clubHash % 3); // 0: proactive/rotator, 1: balanced, 2: starter-loyal
    const pressStr = String(tactics.instructions.pressIntensity || '');
    const defLineStr = String(tactics.instructions.defensiveLine || '');
    const atkStr = String(tactics.instructions.attackingStyle || '');
    const isHighPress = pressStr.includes('激しい') || pressStr.includes('猛プレス') || pressStr === 'ハイプレス';
    const isAttackingTactic = ['ポゼッション・パス', 'ティキタカ・超近距離パス回し', 'ポジショナルプレー・ハーフスペース攻略', 'サイド攻撃・クロス', '偽9番・流動的ゼロトップ'].includes(atkStr) || atkStr.includes('ポゼッション');
    const isDefensiveTactic = defLineStr === 'ディープライン' || defLineStr === '低め' || atkStr.includes('カウンター');

    const evaluateCandidate = (p: Player) => {
      const baseFatigue = p.fatigue || 0;
      const staminaBase = p.stamina || p.maxStamina || p.physical || 75;
      const slotPos = tactics.lineup?.starters?.find(s => s.playerId === p.id)?.position || p.position;
      const liveDrain = calculateMatchFatigueDelta(p, minute, tactics.instructions, false, {
        matchPosition: slotPos,
        fatigueRateMultiplier: options?.fatigueRateMultiplier ?? 1.0
      });
      const liveFatigue = Math.min(100, baseFatigue + liveDrain);

      // 4-tier fatigue priority scoring
      let score = liveFatigue;
      if (liveFatigue >= 68 || (baseFatigue >= 55 && minute >= 45)) {
        score += 55; // Priority 1: Red zone exhaustion
      } else if (liveFatigue >= 45 || (minute >= 56 && liveFatigue >= 38 && staminaBase < 76)) {
        score += 34; // Priority 2: Fatigue noticeably hurting performance
      } else if (baseFatigue >= 26) {
        score += 14; // Priority 4: Pre-match accumulated congestion fatigue
      }

      if (staminaBase < 72 && minute >= 52) {
        score += 12; // Priority 3: Low stamina attribute
      }
      if (yellowCardCounts[p.id]) {
        // Higher risk aversion if leading or tactical manager
        score += scoreDiff >= 0 ? 27 : 22;
      }

      // Live match performance / rating impact
      const goals = playerGoals[p.id] || 0;
      const assists = playerAssists[p.id] || 0;
      const shots = playerShots[p.id] || 0;
      const perfBonus = Math.min(28, goals * 18 + assists * 12);
      if (liveFatigue < 76 && !yellowCardCounts[p.id]) {
        score -= perfBonus; // Protect in-form scorers/creators
      }

      const isForwardSlot = ['ST', 'CF', 'LW', 'RW', 'CAM'].includes(slotPos);
      const isDefOrHolding = ['CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM'].includes(slotPos);
      const isIneffectiveAttacker = isForwardSlot && minute >= 58 && goals === 0 && assists === 0 && shots === 0;
      if (isIneffectiveAttacker && scoreDiff <= 0) {
        score += 13; // Hook struggling attacker for fresh spark
      }

      // Scoreline & tactical philosophy context
      if (scoreDiff < 0 && minute >= 58) {
        if (isDefOrHolding && isAttackingTactic) score += 11;
        if (isForwardSlot && isIneffectiveAttacker) score += 6;
      } else if (scoreDiff >= 1 && minute >= 70) {
        if (isForwardSlot && goals === 0) score += 11; // Sub attacker off to tighten midfield/defense
        if (isDefensiveTactic && ['LW', 'RW', 'CAM'].includes(slotPos)) score += 6;
      }

      if (isHighPress && ['LW', 'RW', 'LM', 'RM', 'CM', 'CAM'].includes(slotPos) && minute >= 56) {
        score += 7; // High-pressing wingers & mids rotate sooner
      }
      if (managerBias === 0 && minute >= 58 && liveFatigue >= 28) score += 4;
      if (managerBias === 2 && liveFatigue < 48 && !yellowCardCounts[p.id]) score -= 5;

      // Subtle deterministic jitter so same teams vary sub order across fixtures
      const jitter = (rng() - 0.5) * 6;
      score += jitter;

      return {
        player: p,
        slotPos,
        score,
        liveFatigue,
        baseFatigue,
        hasYellow: Boolean(yellowCardCounts[p.id]),
        isIneffectiveAttacker
      };
    };

    const evaluated = candidates.map(evaluateCandidate).sort((a, b) => b.score - a.score);

    const eligibleCandidates = evaluated.filter(cand => {
      if (minute === 45) {
        return cand.liveFatigue >= 44 || cand.baseFatigue >= 32 || Boolean(cand.hasYellow);
      }
      const isForcedMin = Boolean(options?.forcedSubMinutes?.includes(minute) && cand.liveFatigue >= 26);
      const tacticalSubTrigger =
        (minute >= 60 && scoreDiff < 0 && (cand.isIneffectiveAttacker || (cand.liveFatigue >= 22 && ['CDM', 'LB', 'RB'].includes(cand.slotPos)))) ||
        (minute >= 68 && scoreDiff >= 1 && cand.liveFatigue >= 18) ||
        (minute >= 62 && managerBias === 0 && cand.liveFatigue >= 22);
      return (
        isForcedMin ||
        cand.liveFatigue >= 34 ||
        Boolean(cand.hasYellow && minute >= 60) ||
        tacticalSubTrigger ||
        (minute >= 60 && cand.liveFatigue >= 20) ||
        (minute >= 70 && (cand.liveFatigue >= 16 || scoreDiff !== 0)) ||
        (minute >= 78 && cand.liveFatigue >= 12) ||
        (minute >= 96 && cand.liveFatigue >= 16)
      );
    });

    if (eligibleCandidates.length === 0) {
      return { didSub: false, newPitchIds: pitchIds, urgentRemaining: false };
    }

    let chosenOut: typeof eligibleCandidates[0] | null = null;
    let chosenIn: Player | null = null;
    let chosenContextReason: 'chase' | 'protect' | 'spark' | 'default' = 'default';

    for (const cand of eligibleCandidates) {
      const outEffectiveOvr = getPositionFitOvr(cand.player, cand.slotPos).effectiveOvr;
      const isChasingGoal = scoreDiff < 0 && minute >= 58;
      const isProtectingLead = scoreDiff >= 1 && minute >= 70;

      const rankedBench = [...availableBench].sort((a, b) => {
        const scoreBench = (bp: Player) => {
          const fit = getPositionFitOvr(bp, cand.slotPos).effectiveOvr;
          const compatBonus = isPositionGroupCompatible(cand.slotPos, bp.position) ? 18 : 0;
          const fatiguePenalty = (bp.fatigue || 0) * 0.65;
          let contextBonus = 0;

          if (isChasingGoal && ['ST', 'CF', 'LW', 'RW', 'CAM'].includes(bp.position)) {
            contextBonus += 12 + ((bp.pace || 70) + (bp.shooting || 70) >= 150 ? 4 : 0);
          } else if (isProtectingLead && ['CB', 'CDM', 'LB', 'RB', 'LWB', 'RWB'].includes(bp.position)) {
            contextBonus += 11 + ((bp.defending || 70) >= 75 ? 4 : 0);
          } else if (scoreDiff === 0 && minute >= 65 && ((bp.pace || 70) + (bp.dribbling || 70) >= 152)) {
            contextBonus += 6; // Super-sub pace impact in tight matches
          }

          if (managerBias === 0 && (bp.age || 25) <= 22) contextBonus += 3;
          const benchJitter = (rng() - 0.5) * 4.5;
          return fit + compatBonus + contextBonus - fatiguePenalty + benchJitter;
        };
        return scoreBench(b) - scoreBench(a);
      });

      const bestBench = rankedBench.find(bp => {
        if (bp.position === 'GK') return false;
        const inFitOvr = getPositionFitOvr(bp, cand.slotPos).effectiveOvr;
        const isBenchCompatible = isPositionGroupCompatible(cand.slotPos, bp.position);
        const allowAttackingSwap = isChasingGoal && minute >= 66 && ['ST', 'CF', 'LW', 'RW', 'CAM'].includes(bp.position) && cand.slotPos !== 'CB';
        const allowDefensiveLock = isProtectingLead && minute >= 75 && ['CB', 'CDM', 'LB', 'RB'].includes(bp.position);
        if (
          !isBenchCompatible &&
          !allowAttackingSwap &&
          !allowDefensiveLock &&
          inFitOvr < outEffectiveOvr - 14 &&
          cand.liveFatigue < 72 &&
          !cand.hasYellow
        ) {
          return false;
        }
        return true;
      });

      if (bestBench) {
        chosenOut = cand;
        chosenIn = bestBench;
        if (isChasingGoal && ['ST', 'CF', 'LW', 'RW', 'CAM'].includes(bestBench.position)) {
          chosenContextReason = 'chase';
        } else if (isProtectingLead && ['CB', 'CDM', 'LB', 'RB', 'LWB', 'RWB'].includes(bestBench.position)) {
          chosenContextReason = 'protect';
        } else if (cand.isIneffectiveAttacker) {
          chosenContextReason = 'spark';
        }
        break;
      }
    }

    if (!chosenOut || !chosenIn) {
      return { didSub: false, newPitchIds: pitchIds, urgentRemaining: false };
    }

    const outPlayer = chosenOut.player;
    const inPlayer = chosenIn;

    usedBenchSet.add(inPlayer.id);
    subbedInSet.add(inPlayer.id);
    subbedOutSet.add(outPlayer.id);

    const updatedPitchIds = [...pitchIds];
    const idx = updatedPitchIds.indexOf(outPlayer.id);
    if (idx !== -1) {
      updatedPitchIds[idx] = inPlayer.id;
    }

    const subReason = chosenOut.hasYellow && chosenOut.liveFatigue < 68
      ? `イエローカード警告による退場リスク回避のため、${outPlayer.name}に代えて${inPlayer.name}を投入しました`
      : chosenOut.liveFatigue >= 58 || chosenOut.baseFatigue >= 35
      ? `疲労が大きくなったため（消耗度${Math.round(chosenOut.liveFatigue)}%）、${outPlayer.name}に代えて${inPlayer.name}を投入しました`
      : minute === 45
      ? `ハーフタイムでの戦術・コンディション調整のため、${outPlayer.name}に代えて${inPlayer.name}を投入しました`
      : chosenContextReason === 'chase'
      ? `ビハインドを挽回し攻撃力を高めるため、${outPlayer.name}に代えて${inPlayer.name}を投入しました`
      : chosenContextReason === 'protect'
      ? `リードを守り切る守備強化のため、${outPlayer.name}に代えて${inPlayer.name}を投入しました`
      : chosenContextReason === 'spark'
      ? `攻撃のリズムを活性化するため、${outPlayer.name}に代えてフレッシュな${inPlayer.name}を投入しました`
      : minute > 90
      ? `延長戦の運動量維持と勝負強さ発揮のため、${outPlayer.name}に代えて${inPlayer.name}を投入しました`
      : `終盤の運動量維持と戦術強化のため、${outPlayer.name}に代えて${inPlayer.name}を投入しました`;

    events.push({
      minute,
      type: 'sub',
      clubId: teamClub.id,
      playerId: outPlayer.id,
      playerName: outPlayer.name,
      subOutPlayerId: outPlayer.id,
      subOutPlayerName: outPlayer.name,
      subInPlayerId: inPlayer.id,
      subInPlayerName: inPlayer.name,
      reason: subReason,
      description: `【自動交代】${teamClub.name}: IN ${inPlayer.name} (${inPlayer.position}) ⇄ OUT ${outPlayer.name} (${outPlayer.position}) — ${subReason}`
    });

    const urgentRemaining = eligibleCandidates.some(
      c => c.player.id !== outPlayer.id && (c.liveFatigue >= 54 || c.hasYellow)
    );

    return { didSub: true, newPitchIds: updatedPitchIds, urgentRemaining };
  };

  // Dynamic Simulation across 20 paced match phases (every 4-5 mins)
  const timePhases = [
    { min: 4, phase: 'probing' },
    { min: 8, phase: 'probing' },
    { min: 14, phase: 'probing' },
    { min: 19, phase: 'ramp_up' },
    { min: 24, phase: 'ramp_up' },
    { min: 29, phase: 'ramp_up' },
    { min: 34, phase: 'late_first' },
    { min: 39, phase: 'late_first' },
    { min: 44, phase: 'late_first' },
    { min: 49, phase: 'restart' },
    { min: 54, phase: 'restart' },
    { min: 59, phase: 'restart' },
    { min: 64, phase: 'subs_impact' },
    { min: 69, phase: 'subs_impact' },
    { min: 74, phase: 'subs_impact' },
    { min: 78, phase: 'high_risk' },
    { min: 82, phase: 'high_risk' },
    { min: 86, phase: 'high_risk' },
    { min: 89, phase: 'high_risk' },
    { min: 92, phase: 'stoppage' }
  ];

  let homeRatings = computeTeamRatings(homePitchPlayers, effectiveHomeTactics, true, homeSubCount, 15, homeSubbedInIds, 0, homeClub);
  let awayRatings = computeTeamRatings(awayPitchPlayers, effectiveAwayTactics, false, awaySubCount, 15, awaySubbedInIds, 0, awayClub);

  timePhases.forEach(({ min, phase }) => {
    if (min <= startMinute) return;

    const jitter = Math.floor(rng() * 3) - 1;
    const eventMin = Math.max(startMinute + 1, Math.min(94, min + jitter));

    // CHRONOLOGICAL AI SUBSTITUTIONS (Max 5 subs across max 3 in-play stoppage windows + free 45' HT)
    for (const subCheckpoint of homeSubCheckpoints) {
      if (eventMin >= subCheckpoint) {
        const isHalftimeWindow = subCheckpoint === 45;
        if (
          !triggeredHomeSubWindows.has(subCheckpoint) &&
          options?.skipAutoSubsForClubId !== homeClub.id &&
          homeSubCount < 5 &&
          (isHalftimeWindow || homeWindowsUsed < 3)
        ) {
          triggeredHomeSubWindows.add(subCheckpoint);
          const subMinute = isHalftimeWindow
            ? 45
            : Math.max(startMinute + 1, Math.min(89, subCheckpoint + (Math.floor(rng() * 3) - 1)));
          let windowSubsMade = 0;
          let keepSubbing = true;
          while (keepSubbing && homeSubCount < 5 && windowSubsMade < 3) {
            const subRes = executeSingleAiSubAtMinute(
              homeClub,
              homePitchPlayers,
              effectiveHomeTactics,
              usedHomeBenchIds,
              homeSubbedInIds,
              subMinute,
              homeScore - awayScore
            );
            if (subRes.didSub) {
              homePitchPlayers = subRes.newPitchIds;
              homeSubCount++;
              windowSubsMade++;
              keepSubbing = subRes.urgentRemaining;
            } else {
              keepSubbing = false;
            }
          }
          if (windowSubsMade > 0) {
            if (!isHalftimeWindow) homeWindowsUsed++;
            homeRatings = computeTeamRatings(homePitchPlayers, effectiveHomeTactics, true, homeSubCount, eventMin, homeSubbedInIds, homeScore - awayScore, homeClub);
          }
        }
      }
    }

    for (const subCheckpoint of awaySubCheckpoints) {
      if (eventMin >= subCheckpoint) {
        const isHalftimeWindow = subCheckpoint === 45;
        if (
          !triggeredAwaySubWindows.has(subCheckpoint) &&
          options?.skipAutoSubsForClubId !== awayClub.id &&
          awaySubCount < 5 &&
          (isHalftimeWindow || awayWindowsUsed < 3)
        ) {
          triggeredAwaySubWindows.add(subCheckpoint);
          const subMinute = isHalftimeWindow
            ? 45
            : Math.max(startMinute + 1, Math.min(89, subCheckpoint + (Math.floor(rng() * 3) - 1)));
          let windowSubsMade = 0;
          let keepSubbing = true;
          while (keepSubbing && awaySubCount < 5 && windowSubsMade < 3) {
            const subRes = executeSingleAiSubAtMinute(
              awayClub,
              awayPitchPlayers,
              effectiveAwayTactics,
              usedAwayBenchIds,
              awaySubbedInIds,
              subMinute,
              awayScore - homeScore
            );
            if (subRes.didSub) {
              awayPitchPlayers = subRes.newPitchIds;
              awaySubCount++;
              windowSubsMade++;
              keepSubbing = subRes.urgentRemaining;
            } else {
              keepSubbing = false;
            }
          }
          if (windowSubsMade > 0) {
            if (!isHalftimeWindow) awayWindowsUsed++;
            awayRatings = computeTeamRatings(awayPitchPlayers, effectiveAwayTactics, false, awaySubCount, eventMin, awaySubbedInIds, awayScore - homeScore, awayClub);
          }
        }
      }
    }

    const currentHomePitch = homePitchPlayers.map(id => tempPlayers[id]).filter(Boolean);
    const currentAwayPitch = awayPitchPlayers.map(id => tempPlayers[id]).filter(Boolean);

    let phaseChanceMultiplier = 1.0;
    if (phase === 'probing') {
      phaseChanceMultiplier = 0.65;
    } else if (phase === 'ramp_up') {
      phaseChanceMultiplier = 0.95;
    } else if (phase === 'late_first') {
      phaseChanceMultiplier = 1.15;
    } else if (phase === 'restart') {
      phaseChanceMultiplier = 0.85;
    } else if (phase === 'subs_impact') {
      phaseChanceMultiplier = 1.15;
    } else if (phase === 'high_risk' || phase === 'stoppage') {
      phaseChanceMultiplier = 1.35;
    }

    let homeTrailingBonus = 1.0;
    let awayTrailingBonus = 1.0;
    if (eventMin >= 60) {
      if (homeScore < awayScore) homeTrailingBonus = 1.25;
      if (awayScore < homeScore) awayTrailingBonus = 1.25;
    }

    // --- HOME ATTACK ATTEMPT ---
    const isEuroComp = ['ucl', 'uel', 'uecl'].includes(fixture.competition);
    const leagueGoalMult = fixture.competition === 'j1-league' ? 1.09 : 1.0;
    const ratioMin = isEuroComp ? 0.56 : 0.70;
    const ratioMax = isEuroComp ? 1.65 : 1.40;
    const homeCounterMult = awayRatings.defense < homeRatings.defense ? homeRatings.counterDangerBonus : 1.0;
    const homeAttackRatio = Math.max(ratioMin, Math.min(ratioMax, (homeRatings.attack * homeCounterMult) / Math.max(40, awayRatings.defense)));
    const homeChanceThreshold = 0.36 * leagueGoalMult * homeAttackRatio * homeRatings.tempoPaceMult * phaseChanceMultiplier * homeTrailingBonus;

    if (rng() < homeChanceThreshold && currentHomePitch.length > 0) {
      homeShots++;
      const onTargetChance = 0.45 + (homeRatings.fwPower - awayRatings.gkPower) * 0.005;
      const onTarget = rng() < Math.max(0.30, Math.min(0.64, onTargetChance));

      if (onTarget) {
        homeShotsOnTarget++;
        const conversionChance = 0.295 + (homeRatings.fwPower - awayRatings.gkPower) * 0.005;
        const isGoal = rng() < Math.max(0.17, Math.min(0.45, conversionChance));

        if (isGoal) {
          homeScore++;
          const scorer = selectScorer(currentHomePitch, effectiveHomeTactics, rng);
          const assister = selectAssister(currentHomePitch, scorer.id, rng, effectiveHomeTactics);
          playerGoals[scorer.id] = (playerGoals[scorer.id] || 0) + 1;
          if (assister?.id) playerAssists[assister.id] = (playerAssists[assister.id] || 0) + 1;
          playerShots[scorer.id] = (playerShots[scorer.id] || 0) + 1;
          playerShotsOnTarget[scorer.id] = (playerShotsOnTarget[scorer.id] || 0) + 1;

          const isFoulPenalty = rng() < 0.04;
          const goalDetail = generateGoalDetail(scorer, isFoulPenalty ? undefined : assister, isFoulPenalty, false, rng, eventMin, {
            prevHomeScore: homeScore - 1,
            prevAwayScore: awayScore,
            scoringSide: 'home',
            goalNumberByScorer: playerGoals[scorer.id]
          });
          events.push({
            minute: eventMin,
            type: isFoulPenalty ? 'penalty' : 'goal',
            clubId: homeClub.id,
            playerId: scorer.id,
            playerName: scorer.name,
            assistPlayerId: isFoulPenalty ? undefined : assister?.id,
            assistPlayerName: isFoulPenalty ? undefined : assister?.name,
            description: goalDetail.narrative,
            goalDetail
          });
        } else {
          const awayGK = currentAwayPitch.find(p => p.position === 'GK') || currentAwayPitch[0] || awayStartersList[0];
          const shooter = selectScorer(currentHomePitch, homeTactics, rng);
          playerShots[shooter.id] = (playerShots[shooter.id] || 0) + 1;
          playerShotsOnTarget[shooter.id] = (playerShotsOnTarget[shooter.id] || 0) + 1;
          if (awayGK && shooter) {
            const saveFn = SAVE_COMMENTARIES[Math.floor(rng() * SAVE_COMMENTARIES.length)];
            events.push({
              minute: eventMin,
              type: 'save',
              clubId: awayClub.id,
              playerId: awayGK.id,
              playerName: awayGK.name,
              description: saveFn(awayGK.name, shooter.name)
            });
            if (rng() < homeRatings.sliderEffects.cornerRateMult) homeCorners++;
          }
        }
      } else {
        const shooter = selectScorer(currentHomePitch, homeTactics, rng);
        if (shooter) {
          playerShots[shooter.id] = (playerShots[shooter.id] || 0) + 1;
          if (rng() < 0.12) {
            const woodFn = WOODWORK_COMMENTARIES[Math.floor(rng() * WOODWORK_COMMENTARIES.length)];
            events.push({
              minute: eventMin,
              type: 'woodwork',
              clubId: homeClub.id,
              playerId: shooter.id,
              playerName: shooter.name,
              description: woodFn(shooter.name)
            });
          }
        }
      }
    }

    // --- AWAY ATTACK ATTEMPT ---
    const awayCounterMult = homeRatings.defense < awayRatings.defense ? awayRatings.counterDangerBonus : 1.0;
    const awayAttackRatio = Math.max(ratioMin, Math.min(ratioMax, (awayRatings.attack * awayCounterMult) / Math.max(40, homeRatings.defense)));
    const awayChanceThreshold = 0.34 * leagueGoalMult * awayAttackRatio * awayRatings.tempoPaceMult * phaseChanceMultiplier * awayTrailingBonus;

    if (rng() < awayChanceThreshold && currentAwayPitch.length > 0) {
      awayShots++;
      const onTargetChance = 0.45 + (awayRatings.fwPower - homeRatings.gkPower) * 0.005;
      const onTarget = rng() < Math.max(0.30, Math.min(0.64, onTargetChance));

      if (onTarget) {
        awayShotsOnTarget++;
        const conversionChance = 0.28 + (awayRatings.fwPower - homeRatings.gkPower) * 0.005;
        const isGoal = rng() < Math.max(0.16, Math.min(0.43, conversionChance));

        if (isGoal) {
          awayScore++;
          const scorer = selectScorer(currentAwayPitch, effectiveAwayTactics, rng);
          const assister = selectAssister(currentAwayPitch, scorer.id, rng, effectiveAwayTactics);
          playerGoals[scorer.id] = (playerGoals[scorer.id] || 0) + 1;
          if (assister?.id) playerAssists[assister.id] = (playerAssists[assister.id] || 0) + 1;
          playerShots[scorer.id] = (playerShots[scorer.id] || 0) + 1;
          playerShotsOnTarget[scorer.id] = (playerShotsOnTarget[scorer.id] || 0) + 1;

          const isFoulPenalty = rng() < 0.04;
          const goalDetail = generateGoalDetail(scorer, isFoulPenalty ? undefined : assister, isFoulPenalty, false, rng, eventMin, {
            prevHomeScore: homeScore,
            prevAwayScore: awayScore - 1,
            scoringSide: 'away',
            goalNumberByScorer: playerGoals[scorer.id]
          });
          events.push({
            minute: eventMin,
            type: isFoulPenalty ? 'penalty' : 'goal',
            clubId: awayClub.id,
            playerId: scorer.id,
            playerName: scorer.name,
            assistPlayerId: isFoulPenalty ? undefined : assister?.id,
            assistPlayerName: isFoulPenalty ? undefined : assister?.name,
            description: goalDetail.narrative,
            goalDetail
          });
        } else {
          const homeGK = currentHomePitch.find(p => p.position === 'GK') || currentHomePitch[0] || homeStartersList[0];
          const shooter = selectScorer(currentAwayPitch, awayTactics, rng);
          playerShots[shooter.id] = (playerShots[shooter.id] || 0) + 1;
          playerShotsOnTarget[shooter.id] = (playerShotsOnTarget[shooter.id] || 0) + 1;
          if (homeGK && shooter) {
            const saveFn = SAVE_COMMENTARIES[Math.floor(rng() * SAVE_COMMENTARIES.length)];
            events.push({
              minute: eventMin,
              type: 'save',
              clubId: homeClub.id,
              playerId: homeGK.id,
              playerName: homeGK.name,
              description: saveFn(homeGK.name, shooter.name)
            });
            if (rng() < awayRatings.sliderEffects.cornerRateMult) awayCorners++;
          }
        }
      } else {
        const shooter = selectScorer(currentAwayPitch, awayTactics, rng);
        if (shooter) {
          playerShots[shooter.id] = (playerShots[shooter.id] || 0) + 1;
          if (rng() < 0.12) {
            const woodFn = WOODWORK_COMMENTARIES[Math.floor(rng() * WOODWORK_COMMENTARIES.length)];
            events.push({
              minute: eventMin,
              type: 'woodwork',
              clubId: awayClub.id,
              playerId: shooter.id,
              playerName: shooter.name,
              description: woodFn(shooter.name)
            });
          }
        }
      }
    }

    // --- CARDS & FOULS (scaled by Press Intensity & Defensive Line sliders) ---
    const homeFoulW = homeRatings.sliderEffects.foulRateMult;
    const awayFoulW = awayRatings.sliderEffects.foulRateMult;
    const avgFoulMult = (homeFoulW + awayFoulW) * 0.5;
    if (rng() < 0.08 * avgFoulMult) {
      const isHomeFoul = rng() < (homeFoulW / Math.max(0.01, homeFoulW + awayFoulW));
      const targetClub = isHomeFoul ? homeClub : awayClub;
      const targetPitch = isHomeFoul ? currentHomePitch : currentAwayPitch;

      if (isHomeFoul) homeFouls++;
      else awayFouls++;

      if (targetPitch.length > 0) {
        const offender = targetPitch[Math.floor(rng() * targetPitch.length)];
        const priorYellows = yellowCardCounts[offender.id] || 0;

        if (priorYellows === 1) {
          yellowCardCounts[offender.id] = 2;
          const cardDetails = determineRedCardSeverityAndSuspension(true, rng);
          events.push({
            minute: eventMin,
            type: 'second_yellow',
            clubId: targetClub.id,
            playerId: offender.id,
            playerName: offender.name,
            description: `【警告退場】${offender.name}が2枚目のイエローカードを受けて退場処分！チームは残り時間を10名で戦うことになります。（${cardDetails.matchesRemaining}試合出場停止）`
          });

          if (isHomeFoul) {
            homePitchPlayers = homePitchPlayers.filter(id => id !== offender.id);
            homeRatings = computeTeamRatings(homePitchPlayers, homeTactics, true, homeSubCount);
          } else {
            awayPitchPlayers = awayPitchPlayers.filter(id => id !== offender.id);
            awayRatings = computeTeamRatings(awayPitchPlayers, awayTactics, false, awaySubCount);
          }
        } else if (priorYellows === 0) {
          const isStraightRed = rng() < 0.018;
          if (isStraightRed) {
            const cardDetails = determineRedCardSeverityAndSuspension(false, rng);
            events.push({
              minute: eventMin,
              type: 'red_card',
              clubId: targetClub.id,
              playerId: offender.id,
              playerName: offender.name,
              description: `【一発退場】${offender.name}に対し主審から直接レッドカード提示！理由: ${cardDetails.reason}（${cardDetails.matchesRemaining}試合出場停止処分）`
            });
            if (isHomeFoul) {
              homePitchPlayers = homePitchPlayers.filter(id => id !== offender.id);
              homeRatings = computeTeamRatings(homePitchPlayers, homeTactics, true, homeSubCount);
            } else {
              awayPitchPlayers = awayPitchPlayers.filter(id => id !== offender.id);
              awayRatings = computeTeamRatings(awayPitchPlayers, awayTactics, false, awaySubCount);
            }
          } else {
            yellowCardCounts[offender.id] = 1;
            events.push({
              minute: eventMin,
              type: 'yellow_card',
              clubId: targetClub.id,
              playerId: offender.id,
              playerName: offender.name,
              description: `【警告】${offender.name}が無謀なタックルにより主審からイエローカードを提示されました。`
            });
          }
        }
      }
    }

    // --- IN-MATCH INJURY RISK SYSTEM ---
    const allOnPitch = [...currentHomePitch, ...currentAwayPitch];
    const matchInjuriesCount = events.filter(e => e.type === 'injury').length;
    if (matchInjuriesCount < 2) {
      for (const player of allOnPitch) {
        const isHome = currentHomePitch.some(p => p.id === player.id);
        const teamInjuries = events.filter(
          e => e.type === 'injury' && e.clubId === (isHome ? homeClub.id : awayClub.id)
        ).length;
        if (teamInjuries >= 1) continue;

        const pressStyle = isHome
          ? homeTactics.instructions.pressIntensity
          : awayTactics.instructions.pressIntensity;
        const injSliderMult = isHome
          ? homeRatings.sliderEffects.injuryRiskMult
          : awayRatings.sliderEffects.injuryRiskMult;
        const risk = calculatePlayerInjuryRisk(player, eventMin, pressStyle) * injSliderMult;

        if (rng() < risk) {
          const chosenInj = getRandomWeightedInjury();
          const targetClub = isHome ? homeClub : awayClub;

          events.push({
            minute: eventMin,
            type: 'injury',
            clubId: targetClub.id,
            playerId: player.id,
            playerName: player.name,
            description: `【負傷発生】${player.name}がピッチ上で足を痛め倒れ込む。メディカルスタッフの初期診断：${chosenInj.name}（全治約${chosenInj.days}日・プレー続行不可）`
          });

          subbedOutSet.add(player.id);

          // AI team automatically brings on an injury sub immediately (unless skipped for user's live club)
          const skipAiSubForClub = options?.skipAutoSubsForClubId === targetClub.id;
          const isInjuredGk = player.position === 'GK';
          if (!skipAiSubForClub) {
            if (isHome && homeSubCount < 5) {
              const idx = homePitchPlayers.indexOf(player.id);
              const injuredSlotPos = homeTactics.lineup?.starters?.find(s => s.playerId === player.id)?.position || player.position;
              const benchIn = (homeTactics.lineup?.bench || [])
                .map(id => tempPlayers[id])
                .filter(
                  bp =>
                    bp &&
                    (isInjuredGk ? bp.position === 'GK' : bp.position !== 'GK') &&
                    !bp.injury?.isInjured &&
                    !isPlayerSuspendedForCompetition(bp, fixture.competition).isSuspended &&
                    !usedHomeBenchIds.has(bp.id) &&
                    !subbedOutSet.has(bp.id) &&
                    !homePitchPlayers.includes(bp.id)
                )
                .sort((a, b) => {
                  const scoreA = getPositionFitOvr(a, injuredSlotPos).effectiveOvr + (isPositionGroupCompatible(injuredSlotPos, a.position) ? 20 : 0) - (a.fatigue || 0) * 0.5;
                  const scoreB = getPositionFitOvr(b, injuredSlotPos).effectiveOvr + (isPositionGroupCompatible(injuredSlotPos, b.position) ? 20 : 0) - (b.fatigue || 0) * 0.5;
                  return scoreB - scoreA;
                })[0];
              if (idx !== -1 && benchIn) {
                homePitchPlayers[idx] = benchIn.id;
                usedHomeBenchIds.add(benchIn.id);
                homeSubbedInIds.add(benchIn.id);
                homeSubCount++;
                const injReason = `負傷（${chosenInj.name}）によりプレー続行不可のため、${player.name}に代えて${benchIn.name}を投入しました`;
                events.push({
                  minute: eventMin,
                  type: 'sub',
                  clubId: homeClub.id,
                  playerId: player.id,
                  playerName: player.name,
                  subOutPlayerId: player.id,
                  subOutPlayerName: player.name,
                  subInPlayerId: benchIn.id,
                  subInPlayerName: benchIn.name,
                  reason: injReason,
                  description: `【負傷交代】${homeClub.name}: IN ${benchIn.name} (${benchIn.position}) ⇄ OUT ${player.name} (${player.position})`
                });
                homeRatings = computeTeamRatings(homePitchPlayers, homeTactics, true, homeSubCount);
              } else {
                homePitchPlayers = homePitchPlayers.filter(id => id !== player.id);
                homeRatings = computeTeamRatings(homePitchPlayers, homeTactics, true, homeSubCount);
              }
            } else if (!isHome && awaySubCount < 5) {
              const idx = awayPitchPlayers.indexOf(player.id);
              const injuredSlotPos = awayTactics.lineup?.starters?.find(s => s.playerId === player.id)?.position || player.position;
              const benchIn = (awayTactics.lineup?.bench || [])
                .map(id => tempPlayers[id])
                .filter(
                  bp =>
                    bp &&
                    (isInjuredGk ? bp.position === 'GK' : bp.position !== 'GK') &&
                    !bp.injury?.isInjured &&
                    !isPlayerSuspendedForCompetition(bp, fixture.competition).isSuspended &&
                    !usedAwayBenchIds.has(bp.id) &&
                    !subbedOutSet.has(bp.id) &&
                    !awayPitchPlayers.includes(bp.id)
                )
                .sort((a, b) => {
                  const scoreA = getPositionFitOvr(a, injuredSlotPos).effectiveOvr + (isPositionGroupCompatible(injuredSlotPos, a.position) ? 20 : 0) - (a.fatigue || 0) * 0.5;
                  const scoreB = getPositionFitOvr(b, injuredSlotPos).effectiveOvr + (isPositionGroupCompatible(injuredSlotPos, b.position) ? 20 : 0) - (b.fatigue || 0) * 0.5;
                  return scoreB - scoreA;
                })[0];
              if (idx !== -1 && benchIn) {
                awayPitchPlayers[idx] = benchIn.id;
                usedAwayBenchIds.add(benchIn.id);
                awaySubbedInIds.add(benchIn.id);
                awaySubCount++;
                const injReason = `負傷（${chosenInj.name}）によりプレー続行不可のため、${player.name}に代えて${benchIn.name}を投入しました`;
                events.push({
                  minute: eventMin,
                  type: 'sub',
                  clubId: awayClub.id,
                  playerId: player.id,
                  playerName: player.name,
                  subOutPlayerId: player.id,
                  subOutPlayerName: player.name,
                  subInPlayerId: benchIn.id,
                  subInPlayerName: benchIn.name,
                  reason: injReason,
                  description: `【負傷交代】${awayClub.name}: IN ${benchIn.name} (${benchIn.position}) ⇄ OUT ${player.name} (${player.position})`
                });
                awayRatings = computeTeamRatings(awayPitchPlayers, awayTactics, false, awaySubCount);
              } else {
                awayPitchPlayers = awayPitchPlayers.filter(id => id !== player.id);
                awayRatings = computeTeamRatings(awayPitchPlayers, awayTactics, false, awaySubCount);
              }
            } else {
              if (isHome) homePitchPlayers = homePitchPlayers.filter(id => id !== player.id);
              else awayPitchPlayers = awayPitchPlayers.filter(id => id !== player.id);
            }
          } else {
            if (isHome) homePitchPlayers = homePitchPlayers.filter(id => id !== player.id);
            else awayPitchPlayers = awayPitchPlayers.filter(id => id !== player.id);
          }

          break;
        }
      }
    }
  });

  // Sort events chronologically
  events.sort((a, b) => a.minute - b.minute);

  // Decisive extra time and penalties if drawn in knockout fixtures
  let extraTimePlayed = false;
  let penaltyShootout: PenaltyShootoutResult | undefined = undefined;

  const { requiresDecider, isTwoLeggedSecondLeg } = isMatchRequiringDecider(fixture);
  let needsExtraTime = false;

  if (requiresDecider) {
    if (isTwoLeggedSecondLeg && fixture.leg1Score) {
      const aggHome = (fixture.leg1Score.awayScore ?? fixture.leg1Score.away ?? 0) + homeScore;
      const aggAway = (fixture.leg1Score.homeScore ?? fixture.leg1Score.home ?? 0) + awayScore;
      if (aggHome === aggAway) needsExtraTime = true;
    } else if (homeScore === awayScore) {
      needsExtraTime = true;
    }
  }

  if (needsExtraTime) {
    extraTimePlayed = true;
    // Allow 1 extra-time AI tactical/fatigue substitution window if subs remain
    const etSubMin = 99 + Math.floor(rng() * 8);
    if (options?.skipAutoSubsForClubId !== homeClub.id && homeSubCount < 5) {
      const etHomeSub = executeSingleAiSubAtMinute(
        homeClub,
        homePitchPlayers,
        effectiveHomeTactics,
        usedHomeBenchIds,
        homeSubbedInIds,
        etSubMin,
        homeScore - awayScore
      );
      if (etHomeSub.didSub) {
        homePitchPlayers = etHomeSub.newPitchIds;
        homeSubCount++;
      }
    }
    if (options?.skipAutoSubsForClubId !== awayClub.id && awaySubCount < 5) {
      const etAwaySub = executeSingleAiSubAtMinute(
        awayClub,
        awayPitchPlayers,
        effectiveAwayTactics,
        usedAwayBenchIds,
        awaySubbedInIds,
        etSubMin + 2,
        awayScore - homeScore
      );
      if (etAwaySub.didSub) {
        awayPitchPlayers = etAwaySub.newPitchIds;
        awaySubCount++;
      }
    }

    const etHomePitch = homePitchPlayers.map(id => tempPlayers[id]).filter(Boolean);
    const etAwayPitch = awayPitchPlayers.map(id => tempPlayers[id]).filter(Boolean);

    const etHomeGoals1 = rng() < 0.12 ? 1 : 0;
    const etAwayGoals1 = rng() < 0.12 ? 1 : 0;
    homeScore += etHomeGoals1;
    awayScore += etAwayGoals1;
    if (etHomeGoals1 > 0 && etHomePitch.length > 0) {
      const p = selectScorer(etHomePitch, homeTactics, rng);
      const a = selectAssister(etHomePitch, p.id, rng);
      const etDetail = generateGoalDetail(p, a, false, false, rng, 98, {
        prevHomeScore: homeScore - etHomeGoals1,
        prevAwayScore: awayScore - etAwayGoals1,
        scoringSide: 'home'
      });
      events.push({
        minute: 98,
        type: 'goal',
        clubId: homeClub.id,
        playerId: p.id,
        playerName: p.name,
        assistPlayerId: a?.id,
        assistPlayerName: a?.name,
        description: `【延長前半ゴール！】${etDetail.narrative}`,
        goalDetail: etDetail
      });
    }
    if (etAwayGoals1 > 0 && etAwayPitch.length > 0) {
      const p = selectScorer(etAwayPitch, awayTactics, rng);
      const a = selectAssister(etAwayPitch, p.id, rng);
      const etDetail = generateGoalDetail(p, a, false, false, rng, 103, {
        prevHomeScore: homeScore,
        prevAwayScore: awayScore - etAwayGoals1,
        scoringSide: 'away'
      });
      events.push({
        minute: 103,
        type: 'goal',
        clubId: awayClub.id,
        playerId: p.id,
        playerName: p.name,
        assistPlayerId: a?.id,
        assistPlayerName: a?.name,
        description: `【延長前半ゴール！】${etDetail.narrative}`,
        goalDetail: etDetail
      });
    }

    const etHomeGoals2 = rng() < 0.12 ? 1 : 0;
    const etAwayGoals2 = rng() < 0.12 ? 1 : 0;
    homeScore += etHomeGoals2;
    awayScore += etAwayGoals2;
    if (etHomeGoals2 > 0 && etHomePitch.length > 0) {
      const p = selectScorer(etHomePitch, homeTactics, rng);
      const a = selectAssister(etHomePitch, p.id, rng);
      const etDetail = generateGoalDetail(p, a, false, false, rng, 112, {
        prevHomeScore: homeScore - etHomeGoals2,
        prevAwayScore: awayScore - etAwayGoals2,
        scoringSide: 'home'
      });
      events.push({
        minute: 112,
        type: 'goal',
        clubId: homeClub.id,
        playerId: p.id,
        playerName: p.name,
        assistPlayerId: a?.id,
        assistPlayerName: a?.name,
        description: `【延長後半ゴール！】${etDetail.narrative}`,
        goalDetail: etDetail
      });
    }
    if (etAwayGoals2 > 0 && etAwayPitch.length > 0) {
      const p = selectScorer(etAwayPitch, awayTactics, rng);
      const a = selectAssister(etAwayPitch, p.id, rng);
      const etDetail = generateGoalDetail(p, a, false, false, rng, 118, {
        prevHomeScore: homeScore,
        prevAwayScore: awayScore - etAwayGoals2,
        scoringSide: 'away'
      });
      events.push({
        minute: 118,
        type: 'goal',
        clubId: awayClub.id,
        playerId: p.id,
        playerName: p.name,
        assistPlayerId: a?.id,
        assistPlayerName: a?.name,
        description: `【延長後半ゴール！】${etDetail.narrative}`,
        goalDetail: etDetail
      });
    }

    let stillTied = false;
    if (isTwoLeggedSecondLeg && fixture.leg1Score) {
      const finalAggHome = (fixture.leg1Score.awayScore ?? fixture.leg1Score.away ?? 0) + homeScore;
      const finalAggAway = (fixture.leg1Score.homeScore ?? fixture.leg1Score.home ?? 0) + awayScore;
      stillTied = finalAggHome === finalAggAway;
    } else {
      stillTied = homeScore === awayScore;
    }

    if (stillTied) {
      penaltyShootout = simulatePenaltyShootoutKickers(
        homeClub,
        awayClub,
        etHomePitch.length > 0 ? etHomePitch : homeStartersList,
        etAwayPitch.length > 0 ? etAwayPitch : awayStartersList,
        rng
      );
      const pkWinnerClub = penaltyShootout.winnerClubId === homeClub.id ? homeClub : awayClub;
      events.push({
        minute: 120,
        type: 'penalty',
        clubId: pkWinnerClub.id,
        playerId: pkWinnerClub.id === homeClub.id ? homeStartersList[0]?.id : awayStartersList[0]?.id,
        playerName: pkWinnerClub.name,
        description: `【PK戦決着】PK戦 (${penaltyShootout.homeScore} - ${penaltyShootout.awayScore}) により${pkWinnerClub.name}の勝利が決定！`
      });
    }
  }

  const rawPossession = ((homeRatings.mfPower * 0.55 + homeRatings.attack * 0.45) /
    Math.max(1, homeRatings.mfPower * 0.55 + homeRatings.attack * 0.45 + awayRatings.mfPower * 0.55 + awayRatings.attack * 0.45)) * 100
    + (homeRatings.possessionBonus - awayRatings.possessionBonus);
  const homePossession = Math.min(72, Math.max(28, Math.round(rawPossession)));

  return finalizeMatchResultAndPlayerStats({
    fixture,
    homeClub,
    awayClub,
    initialHomeStarterIds,
    initialAwayStarterIds,
    homeTactics: effectiveHomeTactics,
    awayTactics: effectiveAwayTactics,
    events,
    homeScore,
    awayScore,
    extraTimePlayed,
    penaltyShootout,
    playersRegistry: tempPlayers,
    rng,
    homePossession,
    homeShots,
    awayShots,
    homeShotsOnTarget,
    awayShotsOnTarget,
    homeCorners,
    awayCorners,
    homeFouls,
    awayFouls,
    playerShots,
    playerShotsOnTarget,
    fatigueRateMultiplier: options?.fatigueRateMultiplier,
    returnDeltaPlayersOnly: options?.returnDeltaPlayersOnly
  });
}

/**
 * Re-simulates remaining match phases from (currentMinute + 1 .. 90+)
 * after a live tactical change, formation switch, or substitution so that newly subbed-in players
 * actively participate in subsequent events while keeping prior locked events intact.
 */
export function resimulateRemainingMatchFromMinute(
  currentMinute: number,
  lockedEvents: MatchEvent[],
  currentScore: [number, number],
  fixture: MatchFixture,
  homeClub: Club,
  awayClub: Club,
  currentHomeTactics: TeamTactics,
  currentAwayTactics: TeamTactics,
  playersRegistry: Record<string, Player>,
  options?: Omit<SimulateMatchOptions, 'startMinute' | 'lockedEvents' | 'initialScore'>
): {
  fixture: MatchFixture;
  updatedPlayers: Record<string, Player>;
} {
  return simulateFullMatch(
    fixture,
    homeClub,
    awayClub,
    currentHomeTactics,
    currentAwayTactics,
    playersRegistry,
    undefined,
    {
      ...options,
      startMinute: currentMinute,
      lockedEvents,
      initialScore: currentScore
    }
  );
}

// Helper: Realistic Scorer Selection based on position, tactical instructions, attributes, and skills
function selectScorer(pitchPlayers: Player[], tactics?: TeamTactics, rng: () => number = Math.random): Player {
  const attStyle = String(tactics?.instructions?.attackingStyle || '');
  const counterUrg = String(tactics?.instructions?.counterUrgency || '');
  const weights = pitchPlayers.map(p => {
    let w = 1.0;
    if (['ST', 'CF'].includes(p.position)) {
      w = 38.0;
    } else if (['RW', 'LW'].includes(p.position)) {
      w = 24.5;
    } else if (['CAM', 'RM', 'LM'].includes(p.position)) {
      w = 18.0;
    } else if (['CM', 'CDM'].includes(p.position)) {
      w = 10.5;
    } else if (['CB', 'RB', 'LB', 'LWB', 'RWB'].includes(p.position)) {
      w = 5.5;
    } else if (p.position === 'GK') {
      w = 0.05;
    }

    if (attStyle.includes('サイド攻撃') && ['ST', 'CF', 'RW', 'LW'].includes(p.position)) {
      w *= 1.15;
    } else if ((attStyle.includes('中央突破') || attStyle.includes('ティキタカ')) && ['CAM', 'CM', 'ST', 'CF'].includes(p.position)) {
      w *= 1.2;
    } else if (attStyle.includes('偽9番') && ['CAM', 'LW', 'RW', 'CF'].includes(p.position)) {
      w *= 1.25;
    } else if (attStyle.includes('ロングボール') && ['ST', 'CF'].includes(p.position)) {
      w *= 1.22;
    } else if (attStyle.includes('ハーフスペース') && ['CAM', 'LW', 'RW'].includes(p.position)) {
      w *= 1.18;
    }
    if ((attStyle.includes('カウンター') || counterUrg.includes('最優先')) && (p.pace || 70) >= 80 && p.position !== 'GK') {
      w *= 1.14;
    }

    const mods = getPlayerSkillMatchModifiers(p);
    w *= Math.pow(Math.max(40, p.shooting) / 75, 0.65) * ((mods.finishingMult + mods.longShotMult) * 0.5) * (1 + mods.setPieceBonus * 0.45);
    if (tactics?.roles?.penaltyTakerId === p.id) {
      w *= 1.10;
    }

    return Math.max(0.1, w);
  });

  const totalWeight = weights.reduce((acc, v) => acc + v, 0);
  let r = rng() * totalWeight;

  for (let i = 0; i < pitchPlayers.length; i++) {
    r -= weights[i];
    if (r <= 0) return pitchPlayers[i];
  }

  return pitchPlayers[0];
}

// Helper: Realistic Assister Selection based on position, tactical instructions, passing, and playmaking skills
function selectAssister(pitchPlayers: Player[], scorerId: string, rng: () => number = Math.random, tactics?: TeamTactics): Player | undefined {
  const eligible = pitchPlayers.filter(p => p.id !== scorerId && p.position !== 'GK');
  if (eligible.length === 0) return undefined;

  if (rng() > 0.78) return undefined;

  const attStyle = String(tactics?.instructions?.attackingStyle || '');
  const weights = eligible.map(p => {
    let w = 1.0;
    if (['CAM', 'CM'].includes(p.position)) {
      w = 38.0;
    } else if (['LW', 'RW', 'LM', 'RM'].includes(p.position)) {
      w = 34.0;
    } else if (['LB', 'RB', 'LWB', 'RWB'].includes(p.position)) {
      w = 16.0;
    } else if (['ST', 'CF'].includes(p.position)) {
      w = 14.0;
    } else if (['CDM', 'CB'].includes(p.position)) {
      w = 6.0;
    } else if (p.position === 'GK') {
      w = 0.2;
    }

    if (attStyle.includes('サイド攻撃') && ['LW', 'RW', 'LM', 'RM', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position)) {
      w *= 1.45;
    } else if ((attStyle.includes('中央突破') || attStyle.includes('ティキタカ')) && ['CAM', 'CM', 'CDM'].includes(p.position)) {
      w *= 1.38;
    } else if (attStyle.includes('ロングボール') && ['CB', 'CDM', 'CM', 'LB', 'RB'].includes(p.position)) {
      w *= 1.35;
    } else if (attStyle.includes('ハーフスペース') && ['CAM', 'CM', 'LW', 'RW'].includes(p.position)) {
      w *= 1.28;
    }

    const sliderWideMult = tactics
      ? computeTacticalSliderEffects(resolveEffectiveSliders(tactics)).wideAssistMult
      : 1.0;
    if (['LW', 'RW', 'LM', 'RM', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position)) {
      w *= sliderWideMult;
    } else if (['CAM', 'CM', 'CDM'].includes(p.position)) {
      // Narrower attacking width shifts creative load toward central midfield
      w *= Math.max(0.8, 2.0 - sliderWideMult * 0.85);
    }

    const mods = getPlayerSkillMatchModifiers(p);
    w *= (p.passing / 70) * ((mods.passMult * 0.65) + (mods.crossMult * 0.35));
    return Math.max(0.1, w);
  });

  const totalWeight = weights.reduce((acc, v) => acc + v, 0);
  let r = rng() * totalWeight;

  for (let i = 0; i < eligible.length; i++) {
    r -= weights[i];
    if (r <= 0) return eligible[i];
  }

  return eligible[0];
}

export function generateAssistantCoachAdvice(
  homeScore: number,
  awayScore: number,
  isUserHome: boolean,
  stats: Partial<MatchStats>,
  tactics: TeamTactics
): string {
  const userScore = isUserHome ? homeScore : awayScore;
  const oppScore = isUserHome ? awayScore : homeScore;

  if (userScore > oppScore) {
    return '「前半はプラン通り優勢に進んでいます。相手は後半、より攻撃的に前がかりに出てくるはずです。中盤のスペースを消しつつ、隙を見て鋭いカウンターで追加点を狙いましょう。」';
  } else if (userScore === oppScore) {
    return '「拮抗した展開です。ボール保持率は悪くありませんが、バイタルエリアでのラストパスの精度をもう少し高めたいところです。ウイングの突破からクロスを増やすか、テンポを一段階上げて揺さぶりをかけましょう。」';
  } else {
    return '「ビハインドを背負っています。相手の素早い攻守の切り替えに後手を踏んでいます。プレスの強度を一段階引き上げ、前線からアグレッシブにボールを奪いに行く修正をお勧めします。疲労の見える選手は早めの交代を検討してください。」';
  }
}

export interface MatchFatigueContext {
  defensiveStyle?: string;
  pressIntensity?: string;
  defensiveLine?: string;
  attackingStyle?: string;
  tempo?: string;
  counterUrgency?: string;
  matchPosition?: Position | string;
  congestionMatches?: number;
  fatigueRateMultiplier?: number;
}

export function calculateMatchFatigueDelta(
  player: Player,
  minutesPlayed: number,
  pressOrTactics: string | TeamTactics['instructions'] = '標準的',
  isSubbedIn: boolean = false,
  context?: MatchFatigueContext
): number {
  if (minutesPlayed <= 0) return 0;

  const playerStamina = player.stamina ?? player.maxStamina ?? Math.round((player.physical || 75) * 0.92 + 6);
  const staminaFactor = Math.max(0.56, Math.min(1.46, 1.0 - (playerStamina - 75) * 0.016));

  const age = player.age || 25;
  let ageFactor = 1.0;
  if (age <= 20) ageFactor = 1.04;
  else if (age <= 27) ageFactor = 0.95;
  else if (age <= 30) ageFactor = 1.0;
  else if (age <= 33) ageFactor = 1.11;
  else ageFactor = 1.24;

  const effectivePos = (context?.matchPosition || player.position || 'CM') as Position;
  let positionWorkrate = 1.0;
  if (['LWB', 'RWB'].includes(effectivePos)) {
    positionWorkrate = 1.15;
  } else if (['LM', 'RM'].includes(effectivePos)) {
    positionWorkrate = 1.10;
  } else if (['LB', 'RB'].includes(effectivePos)) {
    positionWorkrate = 1.09;
  } else if (effectivePos === 'CM') {
    positionWorkrate = 1.08;
  } else if (effectivePos === 'CDM') {
    positionWorkrate = 1.04;
  } else if (['LW', 'RW'].includes(effectivePos)) {
    positionWorkrate = 1.07;
  } else if (effectivePos === 'CAM') {
    positionWorkrate = 1.02;
  } else if (['ST', 'CF'].includes(effectivePos)) {
    positionWorkrate = 1.00;
  } else if (effectivePos === 'CB') {
    positionWorkrate = 0.94;
  } else if (effectivePos === 'GK') {
    positionWorkrate = 0.22;
  }

  const instructionsObj = typeof pressOrTactics === 'object' && pressOrTactics !== null ? pressOrTactics : undefined;
  const pressIntensity =
    context?.pressIntensity ||
    instructionsObj?.pressIntensity ||
    (typeof pressOrTactics === 'string' ? pressOrTactics : '標準的');
  const defensiveStyle = context?.defensiveStyle || instructionsObj?.defensiveStyle || 'ミドルブロック';
  const defensiveLine = context?.defensiveLine || instructionsObj?.defensiveLine || '標準';
  const attackingStyle = context?.attackingStyle || instructionsObj?.attackingStyle || 'ポゼッション・パス';
  const tempo = context?.tempo || instructionsObj?.tempo || '標準';
  const counterUrgency = context?.counterUrgency || instructionsObj?.counterUrgency || '一度落ち着いて組み立て';

  let pressMultiplier = 1.0;
  if (pressIntensity === '非常に激しい' || pressIntensity === '相手CB・GK限定猛プレス') {
    pressMultiplier = 1.18;
  } else if (pressIntensity === 'セカンドボール回収特化') {
    pressMultiplier = 1.08;
  } else if (pressIntensity === '自陣引き気味') {
    pressMultiplier = 0.84;
  }

  let styleMult = 1.0;
  if (defensiveStyle === 'ゲーゲンプレス' || defensiveStyle === 'オールコート・マンツーマン') {
    styleMult *= 1.12;
  } else if (defensiveStyle === 'ハイプレス' || defensiveStyle === 'サイド誘導トラップ') {
    styleMult *= 1.06;
  } else if (defensiveStyle === 'ローブロック・堅守' || defensiveStyle === 'カテナチオ・中央完全封鎖') {
    styleMult *= 0.88;
  }

  if (defensiveLine === '超ハイライン・オフサイドトラップ特化' || defensiveLine === 'ハイライン') {
    styleMult *= 1.05;
  } else if (defensiveLine === 'ディープライン') {
    styleMult *= 0.94;
  }

  if (tempo === '電光石火・超ハイテンポ' || tempo === '高速テンポ') {
    styleMult *= 1.06;
  } else if (tempo === 'じっくりビルドアップ') {
    styleMult *= 0.94;
  }

  if (attackingStyle === 'ダイレクト・カウンター' || attackingStyle === 'サイド攻撃・クロス') {
    styleMult *= 1.04;
  } else if (attackingStyle === 'ポゼッション・パス' || attackingStyle === 'ティキタカ・超近距離パス回し') {
    styleMult *= 0.97;
  }

  if (counterUrgency === 'ボール奪取時即カウンター' || counterUrgency === 'サイド高速展開カウンター') {
    styleMult *= 1.03;
  } else if (counterUrgency === 'ファウルストップ警戒・ボールキープ') {
    styleMult *= 0.96;
  }

  let sprintWorkloadMult = 1.0;
  const styleStr = player.playstyle || '';
  if (['ボックストゥボックス', 'スピードスター', '俊足ドリブラー', '攻撃的SB', 'ハードタックラー', 'ラインブレイカー'].includes(styleStr)) {
    sprintWorkloadMult += 0.05;
  } else if (['アンカー', 'ターゲットマン', '守備的SB', '守備的GK', 'ビルドアップ型GK'].includes(styleStr)) {
    sprintWorkloadMult -= 0.03;
  }
  const paceVal = player.pace || 75;
  if (effectivePos !== 'GK') {
    sprintWorkloadMult += (paceVal - 75) * 0.0015;
  }

  // Individual micro-variance seeded cleanly on player.id so identical teammates still diverge realistically
  const idHash = (player.id || 'p').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const microVariance = 0.96 + (idHash % 9) * 0.01; // 0.96 .. 1.04

  const congestionMult = 1 + Math.min(0.12, (context?.congestionMatches || 0) * 0.06);
  const timeFactor =
    minutesPlayed <= 90
      ? Math.max(0, minutesPlayed) / 90
      : minutesPlayed <= 102
        ? 1.0
        : Math.min(1.35, 1.0 + (minutesPlayed - 102) / 90);
  const subFreshMult = isSubbedIn && minutesPlayed <= 45 ? 0.92 : 1.0;
  const preMatchPenaltyMult = (player.fatigue || 0) >= 50 ? 1.04 : 1.0;
  const rateMult = context?.fatigueRateMultiplier ?? 1.0;

  const skillMods = getPlayerSkillMatchModifiers(player, {
    minute: minutesPlayed,
    isSubbedIn
  });

  // Continuous 5-axis slider fatigue adjustment (kept inside 25..30 tanh envelope for outfield)
  const sliderFatigueMult = instructionsObj
    ? computeTacticalSliderEffects(
        resolveEffectiveSliders({ instructions: instructionsObj } as Partial<TeamTactics>)
      ).fatigueMult
    : 1.0;

  // Calibrated 90-min baseline with smooth tanh compression (25..30 outfield, 5..9 GK) before time & setting scaling
  const isGk = effectivePos === 'GK';
  const raw90Delta =
    ((isGk ? 7.0 : 27.5) *
      staminaFactor *
      ageFactor *
      (isGk ? 1.0 : positionWorkrate) *
      (isGk ? 0.5 + 0.5 * pressMultiplier : pressMultiplier) *
      (isGk ? 1.0 : styleMult * sliderFatigueMult) *
      sprintWorkloadMult *
      microVariance *
      congestionMult *
      subFreshMult *
      preMatchPenaltyMult) /
    Math.max(1.0, skillMods.staminaRetentionMult);

  const compressed90 = isGk
    ? Math.max(5.0, Math.min(9.0, 7.0 + 2.0 * Math.tanh((raw90Delta - 7.0) / 3.5)))
    : Math.max(25.0, Math.min(30.0, 27.5 + 2.5 * Math.tanh((raw90Delta - 27.5) / 14.0)));

  const finalDelta = compressed90 * timeFactor * rateMult;
  return Math.max(1, Math.min(56, Math.round(finalDelta)));
}

export interface PreMatchTacticalAnalysisOption {
  id: string;
  category:
    | 'opp_defense_weakness'
    | 'opp_attack_trait'
    | 'ace_countermeasure'
    | 'flank_vs_center'
    | 'set_piece'
    | 'formation_matchup'
    | 'pressing_counter'
    | 'self_balance'
    | 'condition_check'
    | 'match_flow';
  title: string;
  badge: string;
  questionPrompt: string;
  analysisReport: string;
  tacticalProposalLabel: string;
  recommendedAdjustment?: Partial<TeamTactics['instructions']>;
}

export function buildPreMatchTacticalAnalysis(params: {
  fixture: MatchFixture;
  userClub: Club;
  oppClub: Club;
  userTactics: TeamTactics;
  oppTactics: TeamTactics;
  players: Record<string, Player>;
  language?: 'ja' | 'en' | 'es';
}): PreMatchTacticalAnalysisOption[] {
  const { userClub, oppClub, userTactics, oppTactics, players, language = 'ja' } = params;
  const pick = (ja: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : ja;

  const getStarterPlayers = (club: Club, tac: TeamTactics): Player[] => {
    const ids = (tac.lineup?.starters || []).map(s => s.playerId).filter(Boolean);
    const resolved = ids.map(id => players[id]).filter(Boolean);
    if (resolved.length > 0) return resolved;
    return (club.playerIds || []).map(id => players[id]).filter(Boolean).slice(0, 11);
  };

  const userStarters = getStarterPlayers(userClub, userTactics);
  const oppStarters = getStarterPlayers(oppClub, oppTactics);

  const oppSortedByOvr = [...oppStarters].sort((a, b) => b.ovr - a.ovr);
  const oppAce = oppSortedByOvr[0];
  const oppDefenders = oppStarters.filter(p => ['CB', 'LB', 'RB', 'LWB', 'RWB', 'GK'].includes(p.position));
  const avgOppDef = oppDefenders.length > 0
    ? Math.round(oppDefenders.reduce((s, p) => s + p.ovr, 0) / oppDefenders.length)
    : oppClub.reputation || 74;
  const oppSlowDef = [...oppDefenders].filter(p => p.position !== 'GK').sort((a, b) => a.pace - b.pace)[0];

  const userTired = userStarters.filter(p => (p.fatigue || 0) >= 35).sort((a, b) => (b.fatigue || 0) - (a.fatigue || 0));
  const userBestForm = [...userStarters].sort((a, b) => {
    const scoreMap: Record<string, number> = { pink: 5, red: 4, yellow: 3, cyan: 2, purple: 1 };
    return (scoreMap[b.condition] || 3) - (scoreMap[a.condition] || 3) || b.ovr - a.ovr;
  })[0];

  const oppForm = oppTactics.formation || '4-3-3';
  const oppIs3Back = oppForm.startsWith('3-') || oppForm.startsWith('5-');
  const oppAttackStyle = oppTactics.instructions?.attackingStyle || 'ダイレクト・カウンター';
  const oppDefStyle = oppTactics.instructions?.defensiveStyle || 'ミドルブロック';
  const oppDefLine = oppTactics.instructions?.defensiveLine || '標準';

  const locStyle = (v: string): string => {
    if (language === 'ja') return v;
    const map: Record<string, [string, string]> = {
      'ポゼッション・パス': ['Possession & Passing', 'Posesión y Pase Corto'],
      'ダイレクト・カウンター': ['Direct Counter', 'Contraataque Directo'],
      'サイド攻撃・クロス': ['Wing Play & Crosses', 'Bandas y Centros'],
      '中央突破': ['Central Penetration', 'Juego Interior'],
      'ロングボール': ['Long Ball', 'Balón Largo'],
      'ハイプレス': ['High Press', 'Presión Alta'],
      'ミドルブロック': ['Mid Block', 'Bloque Medio'],
      'ローブロック': ['Low Block', 'Bloque Bajo'],
      'ゲーゲンプレス': ['Gegenpress', 'Gegenpressing'],
      'ハイライン': ['High Line', 'Línea Alta'],
      '標準': ['Standard', 'Estándar'],
      'ディープライン': ['Deep Line', 'Línea Baja']
    };
    const hit = map[v];
    if (hit) return language === 'en' ? hit[0] : hit[1];
    return v;
  };

  const oppStrength = oppClub.reputation || 75;
  const userStrength = userClub.reputation || 75;

  return [
    {
      id: 'opp_def_weakness',
      category: 'opp_defense_weakness',
      title: pick('相手の守備ラインの弱点分析', 'Backline Vulnerability', 'Debilidad Defensiva Rival'),
      badge: pick('守備攻略', 'Defense Crack', 'Ataque a Línea'),
      questionPrompt: pick(
        `${oppClub.name}の守備組織で狙うべき弱点はどこか？`,
        `Where can we exploit ${oppClub.name}'s defensive structure?`,
        `¿Dónde podemos atacar la defensa de ${oppClub.name}?`
      ),
      analysisReport: pick(
        `${oppClub.name}の最終ライン平均評価は${avgOppDef}前後、ライン設定は「${oppDefLine}」です。${
          oppSlowDef
            ? `${oppSlowDef.name}（SPD ${oppSlowDef.pace} / DEF ${oppSlowDef.defending}）周辺の背後のスペースが狙い目となります。`
            : '横スライドの遅れから発生するハーフスペースの攻略が有効です。'
        }`,
        `${oppClub.name}'s backline averages ~${avgOppDef} OVR with a "${locStyle(oppDefLine)}" line height. ${
          oppSlowDef
            ? `Targeting space behind ${oppSlowDef.name} (PAC ${oppSlowDef.pace} / DEF ${oppSlowDef.defending}) looks highly promising.`
            : 'Exploiting half-spaces during horizontal defensive shifts is our cleanest route.'
        }`,
        `La zaga de ${oppClub.name} promedia ${avgOppDef} de media con altura "${locStyle(oppDefLine)}". ${
          oppSlowDef
            ? `Atacar la espalda de ${oppSlowDef.name} (RIT ${oppSlowDef.pace} / DEF ${oppSlowDef.defending}) ofrece claras ventajas.`
            : 'Aprovechar los pasillos interiores en las basculaciones será clave.'
        }`
      ),
      tacticalProposalLabel: oppDefLine.includes('ハイ')
        ? pick('縦に速いカウンターで背後を突く', 'Fast Direct Counter Behind High Line', 'Contraataque Directo a la Espalda')
        : pick('サイドからの揺さぶりでブロックを崩す', 'Stretch the Block via Wide Flanks', 'Abrir la Defensa por Bandas'),
      recommendedAdjustment: oppDefLine.includes('ハイ')
        ? { attackingStyle: 'ダイレクト・カウンター', counterUrgency: 'ボール奪取時即カウンター' }
        : { attackingStyle: 'サイド攻撃・クロス', tempo: '高速テンポ' }
    },
    {
      id: 'opp_attack_trait',
      category: 'opp_attack_trait',
      title: pick('相手の攻撃パターン警戒', 'Attacking Threat Warning', 'Amenaza Ofensiva Rival'),
      badge: pick('攻撃対策', 'Containment', 'Contención'),
      questionPrompt: pick(
        `${oppClub.name}が最も得意とする攻撃ルートと対策は？`,
        `What is ${oppClub.name}'s primary attacking pattern and how do we stop it?`,
        `¿Cuál es el principal patrón ofensivo de ${oppClub.name}?`
      ),
      analysisReport: pick(
        `${oppClub.name}の攻撃スタイルは「${oppAttackStyle}」（${oppForm}）。奪った直後の縦への意識が高く、ペナルティエリア付近でのファーストタッチに警戒が必要です。`,
        `${oppClub.name} favors "${locStyle(oppAttackStyle)}" (${oppForm}). They progress vertically after winning possession and punish loose marking around the box.`,
        `${oppClub.name} apuesta por "${locStyle(oppAttackStyle)}" (${oppForm}). Buscan progresar rápido tras robo y castigan cualquier espacio en el área.`
      ),
      tacticalProposalLabel: oppAttackStyle.includes('サイド')
        ? pick('サイド誘導トラップでクロス封じ', 'Force Wide & Deny Crosses', 'Cerrar Bandas y Evitar Centros')
        : pick('ミドルブロックで中央ルート閉鎖', 'Mid-Block Central Containment', 'Bloque Medio para Cerrar el Centro'),
      recommendedAdjustment: oppAttackStyle.includes('サイド')
        ? { defensiveStyle: 'サイド誘導トラップ', defensiveLine: '標準' }
        : { defensiveStyle: 'ミドルブロック', pressIntensity: '標準的' }
    },
    {
      id: 'ace_countermeasure',
      category: 'ace_countermeasure',
      title: pick('相手エース選手の封じ込め策', 'Stopping Opponent Star', 'Frenar al Jugador Clave'),
      badge: pick('キーマン対策', 'Key Threat', 'Marcaje Clave'),
      questionPrompt: pick(
        `${oppAce ? `${oppAce.name}（${oppAce.position} / OVR ${oppAce.ovr}）` : '相手主力'}をどう封じるか？`,
        `How should we neutralize ${oppAce ? `${oppAce.name} (${oppAce.position} / OVR ${oppAce.ovr})` : 'their key player'}?`,
        `¿Cómo neutralizar a ${oppAce ? `${oppAce.name} (${oppAce.position} / OVR ${oppAce.ovr})` : 'su estrella'}?`
      ),
      analysisReport: oppAce
        ? pick(
            `相手最大の脅威は${oppAce.name}（シュート${oppAce.shooting}・ドリブル${oppAce.dribbling}）。ボールが入る前のパスコース遮断と、ダブルチームでの即時ケアが失点抑止の鍵です。`,
            `Their biggest threat is ${oppAce.name} (SHO ${oppAce.shooting} / DRI ${oppAce.dribbling}). Cutting supply lanes early and doubling up when he receives is essential.`,
            `Su mayor peligro es ${oppAce.name} (TIR ${oppAce.shooting} / REG ${oppAce.dribbling}). Cortar líneas de pase y hacer ayudas rápidas evitará ocasiones.`
          )
        : pick(
            '相手前線の中心選手へ自由な前向きターンを許さない距離感の維持が不可欠です。',
            'Maintain compact spacing so their main forward cannot turn freely between the lines.',
            'Mantener líneas juntas para impedir que su referente reciba cómodo de cara.'
          ),
      tacticalProposalLabel: pick(
        '中盤と最終ラインで挟み込み徹底監視',
        'Trap Between Midfield & Backline',
        'Encerrar Entre Líneas'
      ),
      recommendedAdjustment: { pressIntensity: 'セカンドボール回収特化', counterUrgency: 'ファウルストップ警戒・ボールキープ' }
    },
    {
      id: 'flank_vs_center',
      category: 'flank_vs_center',
      title: pick('サイド攻撃 vs 中央突破の比較', 'Flanks vs Central Corridor', 'Bandas vs Juego Interior'),
      badge: pick('攻撃ルート', 'Attack Route', 'Ruta Ofensiva'),
      questionPrompt: pick(
        `${oppClub.name}の陣形（${oppForm}）にはサイドと中央のどちらが有効か？`,
        `Against ${oppForm}, should we attack wide flanks or central corridors?`,
        `Ante el ${oppForm} de ${oppClub.name}, ¿es mejor atacar por banda o por dentro?`
      ),
      analysisReport: oppIs3Back
        ? pick(
            `相手は「${oppForm}」で中央にCBを3枚揃えています。中央に人数をかけすぎるより、ウイングバック背後のタッチライン際・ワイドエリアを突くサイド攻撃が効果的です。`,
            `With ${oppForm} packing three CBs centrally, overloading wide areas behind their wing-backs will stretch their backline far more effectively.`,
            `Con el ${oppForm} y tres centrales en el eje, atacar la espalda de sus carrileros por banda es mucho más efectivo.`
          )
        : pick(
            `相手は4バック布陣（${oppForm}）を採用。SBとCBの間のポケット、またはアンカー脇のハーフスペースを活用した中央突破〜ワンツーが刺さりやすい配置です。`,
            `Their back-four (${oppForm}) leaves gaps in the fullback-CB channels and beside the holding midfielder for sharp central combinations.`,
            `Su defensa de cuatro (${oppForm}) deja espacios entre lateral y central ideales para paredes y rupturas interiores.`
          ),
      tacticalProposalLabel: oppIs3Back
        ? pick('サイド攻撃・クロス主軸に切替', 'Switch to Wing Play & Crosses', 'Cambiar a Bandas y Centros')
        : pick('中央突破・ハーフスペース攻略に切替', 'Exploit Half-Spaces Centrally', 'Atacar Pasillos Interiores'),
      recommendedAdjustment: oppIs3Back
        ? { attackingStyle: 'サイド攻撃・クロス', counterUrgency: 'サイド高速展開カウンター' }
        : { attackingStyle: 'ポジショナルプレー・ハーフスペース攻略', tempo: '高速テンポ' }
    },
    {
      id: 'set_piece',
      category: 'set_piece',
      title: pick('セットプレー攻防ポイント', 'Set-Piece Edge & Focus', 'Balón Parado'),
      badge: pick('セットプレー', 'Set Pieces', 'Estrategia'),
      questionPrompt: pick(
        'FK・CKなどセットプレーでの優位性と注意点は？',
        'What are our set-piece advantages and defensive priorities?',
        '¿Qué ventajas y riesgos hay a balón parado?'
      ),
      analysisReport: pick(
        `均衡した展開ではセットプレー1本が勝敗を分けます。${userClub.name}はキッカー精度を活かしたニアサイドへの速いボール、守備時はゾーン＋マンツーマンの併用が推奨されます。`,
        `In tight matches, one set piece decides everything. ${userClub.name} should attack the near post with pace while defending with a hybrid zonal-man system.`,
        `En partidos cerrados, el balón parado decide. ${userClub.name} debe buscar el primer palo y defender con marcaje mixto.`
      ),
      tacticalProposalLabel: pick(
        '攻守の集中維持・規律あるライン管理',
        'Disciplined Line & Game Control',
        'Control y Disciplina Táctica'
      ),
      recommendedAdjustment: { defensiveLine: '標準', tempo: '緩急コントロール・ゲーム支配' }
    },
    {
      id: 'formation_matchup',
      category: 'formation_matchup',
      title: pick('フォーメーション相性と噛み合わせ', 'Formation Matchup', 'Duelo de Esquemas'),
      badge: pick('陣形相性', 'Matchup', 'Esquema'),
      questionPrompt: pick(
        `自陣「${userTactics.formation}」と相手「${oppForm}」の相性は？`,
        `How does our ${userTactics.formation} match up against their ${oppForm}?`,
        `¿Cómo encaja nuestro ${userTactics.formation} frente a su ${oppForm}?`
      ),
      analysisReport: pick(
        `${userTactics.formation} 対 ${oppForm} の構図では、中盤の数的優位をどちらが握れるかが焦点です。アンカー・インサイドハーフの立ち位置調整でビルドアップ出口を確保できます。`,
        `In ${userTactics.formation} vs ${oppForm}, midfield superiority is decisive. Smart positioning from our holding and central midfielders guarantees clean progression.`,
        `En ${userTactics.formation} contra ${oppForm}, dominar la medular es decisivo. Ajustar los apoyos interiores asegurará la salida de balón.`
      ),
      tacticalProposalLabel: pick(
        'ポゼッション重視で中盤の主導権掌握',
        'Possession Focus to Control Midfield',
        'Posesión para Dominar el Centro'
      ),
      recommendedAdjustment: { attackingStyle: 'ポゼッション・パス', tempo: 'じっくりビルドアップ' }
    },
    {
      id: 'pressing_counter',
      category: 'pressing_counter',
      title: pick('相手のプレスへの回避策', 'Beating Their Press', 'Superar la Presión'),
      badge: pick('ビルドアップ', 'Build-Up', 'Salida'),
      questionPrompt: pick(
        `相手（${oppDefStyle}）のプレッシャーをどう剥がすか？`,
        `How do we bypass their "${locStyle(oppDefStyle)}" defensive pressure?`,
        `¿Cómo superar su presión "${locStyle(oppDefStyle)}"?`
      ),
      analysisReport: oppDefStyle.includes('プレス') || oppDefStyle.includes('マン')
        ? pick(
            `相手は積極的な前線プレス（${oppDefStyle}）を仕掛けてきます。無理な自陣パス回しは危険なロストにつながるため、素早い縦パスかGKからのミドルレンジ配球が安全かつ有効です。`,
            `They press aggressively (${locStyle(oppDefStyle)}). Avoid risky short passes inside our box; direct vertical outlets or mid-range keeper distribution bypass the trap.`,
            `Presionan muy arriba (${locStyle(oppDefStyle)}). Evita pérdidas cerca del área y busca salidas directas hacia referencias ofensivas.`
          )
        : pick(
            `相手は比較的ブロックを敷く傾向（${oppDefStyle}）。焦らずボランチを経由して左右に振り、相手を動かしてギャップを作りましょう。`,
            `They prefer a structured block (${locStyle(oppDefStyle)}). Switch play patiently through midfield to pull markers out of shape.`,
            `Esperan en bloque (${locStyle(oppDefStyle)}). Mueve el balón de lado a lado con paciencia para abrir huecos.`
          ),
      tacticalProposalLabel: oppDefStyle.includes('プレス')
        ? pick('奪取即カウンター・縦への逃がし徹底', 'Direct Outlets & Fast Counter', 'Salidas Directas y Contraataque')
        : pick('丁寧なパス回しで相手守備を引き出す', 'Patient Passing to Pull Markers', 'Posesión Pausada para Abrir Espacios'),
      recommendedAdjustment: oppDefStyle.includes('プレス')
        ? { attackingStyle: 'ロングボール・ターゲットマン', counterUrgency: 'ボール奪取時即カウンター' }
        : { attackingStyle: 'ティキタカ・超近距離パス回し', tempo: 'じっくりビルドアップ' }
    },
    {
      id: 'self_balance',
      category: 'self_balance',
      title: pick('自チームの強み・弱みチェック', 'Our Strengths & Risks', 'Fortalezas y Riesgos'),
      badge: pick('戦力診断', 'Squad Check', 'Balance'),
      questionPrompt: pick(
        '現在の自クラブ構成における最大の武器と注意点は？',
        'What are our main strengths and tactical watchouts today?',
        '¿Cuáles son nuestras mayores armas y precauciones hoy?'
      ),
      analysisReport: pick(
        `${userBestForm ? `好調の${userBestForm.name}（${userBestForm.position} / OVR ${userBestForm.ovr}）を中心とした攻撃参加` : '中盤からの推進力'}が今日のストロングポイントです。反面、攻守切替時のカウンター被弾スペースには要注意。`,
        `${userBestForm ? `In-form ${userBestForm.name} (${userBestForm.position} / OVR ${userBestForm.ovr}) spearheading attacks` : 'Midfield thrust'} is our top weapon, though we must guard against counters during transitions.`,
        `${userBestForm ? `El gran momento de ${userBestForm.name} (${userBestForm.position} / OVR ${userBestForm.ovr})` : 'La llegada desde segunda línea'} es nuestro punto fuerte, vigilando las transiciones rivales.`
      ),
      tacticalProposalLabel: pick(
        '攻守バランス最適化（標準プレス＋奪還）',
        'Balanced Mid-Block & Press',
        'Equilibrio con Bloque Medio'
      ),
      recommendedAdjustment: { defensiveStyle: 'ミドルブロック', pressIntensity: '標準的' }
    },
    {
      id: 'condition_check',
      category: 'condition_check',
      title: pick('選手コンディション・疲労警戒レポート', 'Fitness & Fatigue Check', 'Estado Físico y Fatiga'),
      badge: pick('疲労診断', 'Fatigue', 'Fatiga'),
      questionPrompt: pick(
        '試合開始時点でのスタミナ・疲労面の懸念点は？',
        'Are there stamina or fatigue concerns heading into kickoff?',
        '¿Hay alertas de fatiga antes del inicio?'
      ),
      analysisReport: userTired.length > 0
        ? pick(
            `先発メンバーのうち${userTired.slice(0, 2).map(p => `${p.name}(疲労${p.fatigue}%)`).join('・')}らに疲労蓄積が見られます。激しいプレスを90分続けると終盤の失速・怪我リスクが高まるため、省エネ管理か60分前後での交代を推奨。`,
            `Starters including ${userTired.slice(0, 2).map(p => `${p.name} (Fatigue ${p.fatigue}%)`).join(', ')} carry elevated fatigue. Conserve energy or plan substitutions around 60'.`,
            `Titulares como ${userTired.slice(0, 2).map(p => `${p.name} (Fatiga ${p.fatigue}%)`).join(', ')} acumulan cansancio. Conviene dosificar esfuerzos o cambiar en el 60'.`
          )
        : pick(
            '先発メンバーの疲労値は良好な範囲内に収まっています。序盤から主導権を握るアグレッシブな入りが可能です。',
            'Starting XI fatigue levels are healthy across the board — we can press aggressively from the opening whistle.',
            'El nivel físico del once titular es óptimo; podemos salir a presionar con intensidad desde el inicio.'
          ),
      tacticalProposalLabel: userTired.length > 0
        ? pick('自陣引き気味・体力温存プランへ調整', 'Energy-Saving Deep Block Plan', 'Plan Conservador para Ahorrar Energía')
        : pick('ハイプレスで序盤から圧倒', 'Aggressive High Press Start', 'Presión Alta Desde el Inicio'),
      recommendedAdjustment: userTired.length > 0
        ? { pressIntensity: '自陣引き気味', defensiveStyle: 'ローブロック・堅守', tempo: 'じっくりビルドアップ' }
        : { pressIntensity: '非常に激しい', defensiveStyle: 'ハイプレス' }
    },
    {
      id: 'match_flow',
      category: 'match_flow',
      title: pick('試合展開予想・勝敗分岐シナリオ', 'Match Flow Forecast', 'Guion Previsto del Partido'),
      badge: pick('展開予測', 'Forecast', 'Previsión'),
      questionPrompt: pick(
        'この一戦の予想される流れと勝負の時間帯は？',
        'How is this match likely to unfold and when will it be decided?',
        '¿Cómo se desarrollará el partido y en qué fase se decidirá?'
      ),
      analysisReport: userStrength >= oppStrength + 4
        ? pick(
            `${userClub.name}がボールを支配し押し込む時間帯が長くなる予想です。引いた相手を前に焦れず、前半1点・後半追加点のゲームメイクが理想。`,
            `${userClub.name} should dominate possession for long spells. Stay patient against a low block and strike clinically across both halves.`,
            `${userClub.name} llevará la iniciativa. Paciencia ante un bloque bajo y eficacia para sentenciar.`
          )
        : oppStrength >= userStrength + 4
          ? pick(
              `実力上位の${oppClub.name}（戦力評価${oppStrength}）が攻勢に出る展開が濃厚。前半を無失点で耐え、60分以降のカウンターで一刺しする現実的プランが勝利への近道です。`,
              `Stronger ${oppClub.name} (Rating ${oppStrength}) will likely control territory. Stay compact early and hit on the break after 60'.`,
              `Un ${oppClub.name} superior (Valoración ${oppStrength}) dominará al principio. Resistir sin encajar y contragolpear tras el 60'.`
            )
          : pick(
              '力関係が拮抗した好勝負。60〜75分の選手交代と戦術チェンジが勝点3の行方を左右します。',
              'A finely balanced contest where substitutions and tactical adjustments between 60\' and 75\' will decide the three points.',
              'Duelo muy igualado donde los cambios y ajustes tácticos entre el 60\' y el 75\' decidirán los tres puntos.'
            ),
      tacticalProposalLabel: oppStrength >= userStrength + 4
        ? pick('堅守速攻プラン適用', 'Apply Compact Counter Plan', 'Aplicar Bloque Compacto y Contra')
        : pick('ゲーム支配コントロール適用', 'Apply Controlled Tempo Plan', 'Aplicar Control de Ritmo'),
      recommendedAdjustment: oppStrength >= userStrength + 4
        ? { defensiveStyle: 'ローブロック・堅守', counterUrgency: 'ボール奪取時即カウンター' }
        : { tempo: '緩急コントロール・ゲーム支配' }
    }
  ];
}

/**
 * Requirement 7: 「試合中の結果」と「即時スキップ」を完全同期
 * - 前半2-0で即時スキップした場合、前半の2-0を絶対に消さず、残り時間だけを追加計算
 * - AI交代出場選手の記録・ゴール・アシスト・シュート・セーブ・出場時間・疲労・評価点も完全反映
 * - forceResimulateRemaining: true 時（即時スキップ）は現在分から残りをAI自動交代込みで再計算
 */
export function fastForwardRemainingMatch(
  currentMinute: number,
  currentEvents: MatchEvent[],
  currentScore: [number, number],
  fixture: MatchFixture,
  homeClub: Club,
  awayClub: Club,
  homeTactics: TeamTactics,
  awayTactics: TeamTactics,
  playersRegistry: Record<string, Player>,
  simulatedResult?: { fixture: MatchFixture; updatedPlayers: Record<string, Player> },
  options?: {
    initialHomeStarterIds?: string[];
    initialAwayStarterIds?: string[];
    skipAutoSubsForClubId?: string;
    subbedOutPlayerIds?: string[];
    forceResimulateRemaining?: boolean;
    fatigueRateMultiplier?: number;
  }
): {
  fixture: MatchFixture;
  updatedPlayers: Record<string, Player>;
} {
  const initialHomeStarterIds =
    options?.initialHomeStarterIds ||
    (homeTactics.lineup?.starters || []).map(s => s.playerId).filter(Boolean);
  const initialAwayStarterIds =
    options?.initialAwayStarterIds ||
    (awayTactics.lineup?.starters || []).map(s => s.playerId).filter(Boolean);

  if (options?.forceResimulateRemaining || !simulatedResult) {
    return resimulateRemainingMatchFromMinute(
      currentMinute,
      currentEvents,
      currentScore,
      fixture,
      homeClub,
      awayClub,
      homeTactics,
      awayTactics,
      playersRegistry,
      {
        skipAutoSubsForClubId: options?.skipAutoSubsForClubId,
        initialHomeStarterIds,
        initialAwayStarterIds,
        subbedOutPlayerIds: options?.subbedOutPlayerIds,
        fatigueRateMultiplier: options?.fatigueRateMultiplier
      }
    );
  }

  const fullResult = simulatedResult;

  const lockedEvents = [...currentEvents];
  const remainingEvents = (fullResult.fixture.events || []).filter(e => e.minute > currentMinute);

  const remainingHomeGoals = remainingEvents.filter(e => isRegularGoalEvent(e) && e.clubId === homeClub.id).length;
  const remainingAwayGoals = remainingEvents.filter(e => isRegularGoalEvent(e) && e.clubId === awayClub.id).length;

  const finalHomeScore = currentScore[0] + remainingHomeGoals;
  const finalAwayScore = currentScore[1] + remainingAwayGoals;
  let allFinalEvents = [...lockedEvents, ...remainingEvents].sort((a, b) => a.minute - b.minute);

  let extraTimePlayed = fullResult.fixture.extraTimePlayed || false;
  let penaltyShootout = fullResult.fixture.penaltyShootout;
  const { requiresDecider, isTwoLeggedSecondLeg } = isMatchRequiringDecider(fixture);

  let isTiedForDecider = false;
  if (requiresDecider) {
    if (isTwoLeggedSecondLeg && fixture.leg1Score) {
      const aggHome = (fixture.leg1Score.awayScore ?? fixture.leg1Score.away ?? 0) + finalHomeScore;
      const aggAway = (fixture.leg1Score.homeScore ?? fixture.leg1Score.home ?? 0) + finalAwayScore;
      isTiedForDecider = aggHome === aggAway;
    } else {
      isTiedForDecider = finalHomeScore === finalAwayScore;
    }
  }

  const effectiveSeed =
    fixture.matchSeed ??
    hashStringToNumber(`${fixture.id}_${homeClub.id}_${awayClub.id}_${fixture.date || '2026-08-01'}`);
  const rng = createPRNG(effectiveSeed + 17);

  if (!isTiedForDecider) {
    // Ensure no stale pre-simulated ET/PK result or PK event remains if match was decided in 90'
    extraTimePlayed = false;
    penaltyShootout = undefined;
    allFinalEvents = allFinalEvents.filter(e => !(e.type === 'penalty' && e.description?.includes('PK戦')));
  } else if (!penaltyShootout) {
    extraTimePlayed = true;
    let liveHomeTac = homeTactics;
    let liveAwayTac = awayTactics;
    allFinalEvents.forEach(ev => {
      liveHomeTac = applyMatchEventToTactics(liveHomeTac, homeClub.id, ev);
      liveAwayTac = applyMatchEventToTactics(liveAwayTac, awayClub.id, ev);
    });
    const hStarters = (liveHomeTac.lineup?.starters || []).map(s => playersRegistry[s.playerId]).filter(Boolean);
    const aStarters = (liveAwayTac.lineup?.starters || []).map(s => playersRegistry[s.playerId]).filter(Boolean);
    penaltyShootout = simulatePenaltyShootoutKickers(homeClub, awayClub, hStarters, aStarters, rng);
    const pkWinnerClub = penaltyShootout.winnerClubId === homeClub.id ? homeClub : awayClub;
    allFinalEvents.push({
      minute: 120,
      type: 'penalty',
      clubId: pkWinnerClub.id,
      playerId: pkWinnerClub.id === homeClub.id ? hStarters[0]?.id : aStarters[0]?.id,
      playerName: pkWinnerClub.name,
      description: `【PK戦決着】PK戦 (${penaltyShootout.homeScore} - ${penaltyShootout.awayScore}) により${pkWinnerClub.name}の勝利が決定！`
    });
  }

  return finalizeMatchResultAndPlayerStats({
    fixture,
    homeClub,
    awayClub,
    initialHomeStarterIds,
    initialAwayStarterIds,
    homeTactics,
    awayTactics,
    events: allFinalEvents,
    homeScore: finalHomeScore,
    awayScore: finalAwayScore,
    extraTimePlayed,
    penaltyShootout,
    playersRegistry,
    rng: createPRNG(effectiveSeed),
    homePossession: fullResult.fixture.stats?.possession,
    homeShots: fullResult.fixture.stats?.shots?.[0],
    awayShots: fullResult.fixture.stats?.shots?.[1],
    homeShotsOnTarget: fullResult.fixture.stats?.shotsOnTarget?.[0],
    awayShotsOnTarget: fullResult.fixture.stats?.shotsOnTarget?.[1],
    homeCorners: fullResult.fixture.stats?.corners?.[0],
    awayCorners: fullResult.fixture.stats?.corners?.[1],
    homeFouls: fullResult.fixture.stats?.fouls?.[0],
    awayFouls: fullResult.fixture.stats?.fouls?.[1],
    fatigueRateMultiplier: options?.fatigueRateMultiplier
  });
}
