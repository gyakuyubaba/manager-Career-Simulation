import { GameWorldState, UnexpectedEvent, UnexpectedEventChoice, UnexpectedEventCategory, Player, NewsItem, Club, PlayerPromiseRecord, SponsorContract } from '../types/game';
import { calculateCalibratedClubTransferBudget } from './clubBudgetEngine';
import { applyDiminishingTrustDelta, applyRollingMonthlyBoardDelta } from './boardConfidenceEngine';
import { recordUserFinancialLedgerEntry } from './financialLedger';

export interface FinancialHealthSnapshot {
  baselineBudget: number;
  currentBudget: number;
  budgetRatio: number;
  weeklyWageSpend: number;
  wageBudget: number;
  wagePressure: number;
  seasonalNetTransferSpend: number;
  estimatedSeasonalRevenue: number;
  operatingSurplusRatio: number;
  scaledAidAmount: number;
  sponsorOfferAmount: number;
  isDistressed: boolean;
  reason: 'healthy' | 'negative_or_zero_liquidity' | 'low_transfer_reserve' | 'wage_cap_pressure' | 'high_net_spend_strain';
}

interface EventTemplate {
  id: string;
  category: UnexpectedEventCategory;
  categoryLabel: string;
  titleTemplate: (context: EventContext) => string;
  descriptionTemplate: (context: EventContext) => string;
  choicesGenerator: (context: EventContext) => UnexpectedEventChoice[];
  isEligible?: (context: EventContext) => boolean;
}

interface EventContext {
  state: GameWorldState;
  userClub: Club;
  baselineBudget: number;
  currentBudget: number;
  budgetRatio: number;
  wagePressure: number;
  scaledAidAmount: number;
  sponsorOfferAmount: number;
  financialHealth: FinancialHealthSnapshot;
  starPlayer?: Player;
  disgruntledPlayer?: Player;
  youngPlayer?: Player;
  veteranPlayer?: Player;
  captain?: Player;
}

function daysBetweenISO(a: string, b: string): number {
  const ta = new Date(a).getTime();
  const tb = new Date(b).getTime();
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return 999;
  return Math.floor((tb - ta) / (1000 * 60 * 60 * 24));
}

function getSeasonYearTag(dateStr: string): string {
  const y = parseInt((dateStr || '2026-07-01').slice(0, 4), 10) || 2026;
  const m = parseInt((dateStr || '2026-07-01').slice(5, 7), 10) || 7;
  const startYear = m >= 7 ? y : y - 1;
  return `${startYear}/${String(startYear + 1).slice(2)}`;
}

function roundAidAmount(raw: number): number {
  let rounded: number;
  if (raw >= 10_000_000) {
    rounded = Math.round(raw / 1_000_000) * 1_000_000;
  } else if (raw >= 1_000_000) {
    rounded = Math.round(raw / 500_000) * 500_000;
  } else {
    rounded = Math.round(raw / 100_000) * 100_000;
  }
  return Math.max(500_000, Math.min(35_000_000, rounded));
}

function computeScaledAidAmount(baselineBudget: number): number {
  return Math.min(25_000_000, roundAidAmount(Math.round(baselineBudget * 0.19)));
}

function computeSponsorOfferAmount(scaledAidAmount: number): number {
  return Math.min(35_000_000, roundAidAmount(Math.round(scaledAidAmount * 1.5)));
}

/**
 * Evaluates a club's holistic financial health across transfer budget reserve,
 * wage-to-cap pressure, seasonal net transfer spend, and projected seasonal revenue.
 * Healthy clubs (including normal J-League or Elite clubs) are never flagged distressed.
 */
export function evaluateClubFinancialHealth(state: GameWorldState, club: Club): FinancialHealthSnapshot {
  const baselineBudget = Math.max(1_000_000, calculateCalibratedClubTransferBudget(club));
  const currentBudget = club.transferBudget ?? 0;
  const budgetRatio = currentBudget / baselineBudget;

  const squadWageSum = (club.playerIds || []).reduce(
    (sum, pid) => sum + (state.players[pid]?.wage || 0),
    0
  );
  const weeklyWageSpend = club.currentWageSpend > 0 ? club.currentWageSpend : squadWageSum;
  const wageBudget = Math.max(1, club.wageBudget || weeklyWageSpend || 1);
  const wagePressure = weeklyWageSpend / wageBudget;

  const currentSeasonTag = state.season || getSeasonYearTag(state.currentDate);
  let transferOutflow = 0;
  let transferInflow = 0;
  (state.transferHistory || []).forEach(tr => {
    if (!tr || !tr.date) return;
    if (getSeasonYearTag(tr.date) !== currentSeasonTag) return;
    const fee = Math.max(0, tr.fee || 0);
    if (tr.buyerClubId === club.id) transferOutflow += fee;
    if (tr.sellerClubId === club.id) transferInflow += fee;
  });
  const seasonalNetTransferSpend = transferOutflow - transferInflow;

  const cap = Math.max(5000, club.stadiumCapacity || 18000);
  const rep = Math.max(55, Math.min(99, club.reputation || 72));
  const ticketYield =
    club.tier === 'Elite' ? 68 :
    club.tier === 'Upper' ? 46 :
    club.tier === 'Mid' ? 32 : 22;
  const matchdayRevenue = Math.round(cap * 19 * ticketYield * (0.7 + (rep - 55) / 100));
  const commercialAndBroadcastRevenue = Math.round(baselineBudget * 1.15 + wageBudget * 46);
  const estimatedSeasonalRevenue = Math.max(2_000_000, matchdayRevenue + commercialAndBroadcastRevenue);
  const annualizedWages = weeklyWageSpend * 52;
  const operatingSurplusRatio = (estimatedSeasonalRevenue - annualizedWages) / estimatedSeasonalRevenue;

  const scaledAidAmount = computeScaledAidAmount(baselineBudget);
  const sponsorOfferAmount = computeSponsorOfferAmount(scaledAidAmount);

  let isDistressed = false;
  let reason: FinancialHealthSnapshot['reason'] = 'healthy';

  if (currentBudget <= 0) {
    isDistressed = true;
    reason = 'negative_or_zero_liquidity';
  } else if (budgetRatio < 0.22) {
    isDistressed = true;
    reason = 'low_transfer_reserve';
  } else if (wagePressure >= 0.96 && budgetRatio < 0.38) {
    isDistressed = true;
    reason = 'wage_cap_pressure';
  } else if (operatingSurplusRatio < 0.08 && budgetRatio < 0.35 && seasonalNetTransferSpend > baselineBudget * 0.45) {
    isDistressed = true;
    reason = 'high_net_spend_strain';
  }

  return {
    baselineBudget,
    currentBudget,
    budgetRatio,
    weeklyWageSpend,
    wageBudget,
    wagePressure,
    seasonalNetTransferSpend,
    estimatedSeasonalRevenue,
    operatingSurplusRatio,
    scaledAidAmount,
    sponsorOfferAmount,
    isDistressed,
    reason
  };
}

function hasRecentFinancialSupportEvent(state: GameWorldState): boolean {
  const history = state.unexpectedEventsHistory || [];
  const currentSeason = state.season || getSeasonYearTag(state.currentDate);
  return history.some(ev => {
    const isFinancial =
      ev.templateId === 'financial_support' ||
      (ev.title && (ev.title.includes('資金支援') || ev.title.includes('緊急支援')));
    if (!isFinancial) return false;
    const evSeason = getSeasonYearTag(ev.date);
    if (evSeason === currentSeason) return true;
    return daysBetweenISO(ev.date, state.currentDate) < 120;
  });
}

function hasRecentTemplateThisSeason(state: GameWorldState, templateId: string): boolean {
  const history = state.unexpectedEventsHistory || [];
  const currentSeason = state.season || getSeasonYearTag(state.currentDate);
  return history.some(ev => {
    if (ev.templateId !== templateId) return false;
    const evSeason = getSeasonYearTag(ev.date);
    return evSeason === currentSeason || daysBetweenISO(ev.date, state.currentDate) < 120;
  });
}

const TEMPLATES: EventTemplate[] = [
  // 1. Club Internal: Playing time dispute (only low minutes/starts players complain)
  {
    id: 'playing_time_dispute',
    category: 'club_internal',
    categoryLabel: 'クラブ内部・選手関係',
    isEligible: (ctx) => Boolean(ctx.disgruntledPlayer),
    titleTemplate: (ctx) => `【選手面談】${ctx.disgruntledPlayer?.name || '選手'}が出場機会への不満を表明`,
    descriptionTemplate: (ctx) => 
      `主力格でありながら出番が限られている${ctx.disgruntledPlayer?.name || '選手'}が監督室を訪れ、「自分のキャリアにとって今が最も重要な時期。もっと先発で起用されるべきだ」と強い語気で出場機会の確約を求めてきました。`,
    choicesGenerator: (ctx) => [
      {
        id: 'promise_start',
        label: 'A: 次の試合での先発起用を約束する',
        description: '選手の不満を一時的に鎮め、信頼を高めますが、チーム内の競争意識に影響を与える可能性があります。',
        effects: {
          managerTrustDelta: +6,
          moraleDelta: +4,
          newsHeadline: `【チーム内動向】${ctx.userClub?.name}の指揮官、${ctx.disgruntledPlayer?.name || '選手'}の強い直訴に応え起用を明言`
        }
      },
      {
        id: 'fair_competition',
        label: 'B: 「ポジションは実力と練習態度で勝ち取るものだ」と説く',
        description: 'チーム規律を重視し監督の威厳を保ちます。選手のモチベーションは一時的に揺らぐかもしれません。',
        effects: {
          boardConfidenceDelta: +3,
          managerTrustDelta: -3,
          moraleDelta: 0,
          newsHeadline: `【指揮官の信念】「特別扱いはしない」${ctx.userClub?.name}指揮官、チーム内競争の徹底を宣言`
        }
      },
      {
        id: 'discuss_transfer',
        label: 'C: 「納得できないなら移籍の道も検討する」と突き放す',
        description: '不満分子に妥協しない断固たる姿勢。移籍市場での売却検討に入ります。',
        effects: {
          managerTrustDelta: -10,
          moraleDelta: -5,
          boardConfidenceDelta: -2,
          newsHeadline: `【移籍の噂】${ctx.disgruntledPlayer?.name || '主力選手'}と指揮官に不協和音か？${ctx.userClub?.name}内に緊張走る`
        }
      }
    ]
  },

  // 2. Club Internal: Youth wonderkid breakthrough
  {
    id: 'youth_breakthrough',
    category: 'club_internal',
    categoryLabel: 'クラブ内部・若手育成',
    titleTemplate: (ctx) => `【覚醒の兆候】若手有望株の${ctx.youngPlayer?.name || '若手選手'}が急成長！`,
    descriptionTemplate: (ctx) =>
      `ユース出身・若手枠の${ctx.youngPlayer?.name || '若手選手'}（${ctx.youngPlayer?.age || 19}歳）が日々のトレーニングで目覚ましい躍進を見せています。コーチ陣からも「今すぐにでも実戦で通用するレベル」と絶賛の声が上がっています。`,
    choicesGenerator: (ctx) => [
      {
        id: 'promote_lineup',
        label: 'A: 次節のトップチームベンチ入りを即決する',
        description: '若手のモチベーションが最高潮に達し、クラブの育成方針にサポーターが歓喜します。',
        effects: {
          managerTrustDelta: +8,
          moraleDelta: +6,
          boardConfidenceDelta: +4,
          newsHeadline: `【期待の新星】${ctx.userClub?.name}、急成長の${ctx.youngPlayer?.name || '若手'}をトップ戦線に抜擢へ！`
        }
      },
      {
        id: 'careful_development',
        label: 'B: 「焦らずじっくり基礎を固めよう」と慎重に指導する',
        description: '怪我やプレッシャーを防ぎ、堅実な育成プロセスを維持します。',
        effects: {
          managerTrustDelta: +4,
          moraleDelta: +2,
          boardConfidenceDelta: +2,
          newsHeadline: `【育成重視】${ctx.youngPlayer?.name || '若手'}の成長に指揮官は冷静「一歩ずつ大成させたい」`
        }
      }
    ]
  },

  // 3. Match Related: Scouting report leak / tactical preparation
  {
    id: 'tactical_counter_leak',
    category: 'match_related',
    categoryLabel: '試合・戦術分析',
    titleTemplate: () => `【戦術分析】次節の対戦相手がこちらのシステムを徹底対策しているとの情報`,
    descriptionTemplate: () =>
      `分析アナリスト陣から緊急報告。「相手監督が直近3試合の我々のビルドアップとプレス回避の癖を徹底研究し、特効戦術を用意している疑いがある」とのことです。`,
    choicesGenerator: (ctx) => [
      {
        id: 'stick_philosophy',
        label: 'A: 自分たちのスタイルを信じ、微調整にとどめて正面突破を図る',
        description: 'チーム戦術の完成度と自信を優先します。',
        effects: {
          moraleDelta: +5,
          managerTrustDelta: +3,
          newsHeadline: `【揺るがぬ哲学】相手の対策報道にも動じず、指揮官は王道の自分たちのサッカーを貫く姿勢`
        }
      },
      {
        id: 'surprise_tactic',
        label: 'B: 相手の裏をかくサプライズ配置と非対称シフトを緊急練習する',
        description: '戦術的奇襲を仕掛けます。選手の理解度にわずかなリスクを伴います。',
        effects: {
          moraleDelta: +2,
          boardConfidenceDelta: +2,
          newsHeadline: `【奇策の予兆】${ctx.userClub?.name || 'チーム'}指揮官、対戦相手の対策を打破する奇襲シフトを秘密裏にテストか`
        }
      }
    ]
  },

  // 4. Transfer Related: Mega club inquiry
  {
    id: 'mega_club_inquiry',
    category: 'transfer_related',
    categoryLabel: '移籍市場・選手動向',
    titleTemplate: (ctx) => `【電撃関心】欧州メガクラブが${ctx.starPlayer?.name || '主力選手'}の獲得を極秘打診`,
    descriptionTemplate: (ctx) =>
      `代理人を通じて欧州屈指のメガクラブから正式オファーに向けた予備接触がありました。「市場価値を大幅に上回る移籍金を用意する用意がある」とのことです。選手自身もビッグクラブへの憧れを隠しきれない様子です。`,
    choicesGenerator: (ctx) => [
      {
        id: 'not_for_sale',
        label: 'A: 「絶対に非売品だ」と完全拒否の声明を出す',
        description: '中心戦力を死守します。選手が一時的に落胆する可能性があります。',
        effects: {
          managerTrustDelta: -3,
          boardConfidenceDelta: +4,
          newsHeadline: `【断固拒否】${ctx.userClub?.name}、メガクラブからの接触を一蹴！「${ctx.starPlayer?.name || '選手'}はクラブの宝」`
        }
      },
      {
        id: 'set_high_price',
        label: 'B: 「適正な巨額移籍金（市場価値の1.5倍）なら交渉に応じる」と通告',
        description: '移籍資金確保の現実路線。大型補強への原資となる可能性があります。',
        effects: {
          boardConfidenceDelta: +3,
          budgetDelta: +Math.max(2_000_000, Math.round((ctx.baselineBudget || 20_000_000) * 0.2)),
          newsHeadline: `【移籍市場加熱】${ctx.starPlayer?.name || '選手'}にメガクラブの手が伸びる！移籍金の行方に注目`
        }
      }
    ]
  },

  // 5. Board & Management: Major Sponsor Investment (strictly for big clubs with baseline >= 60M)
  {
    id: 'major_consortium_investment',
    category: 'board_management',
    categoryLabel: 'クラブ経営・理事会',
    isEligible: (ctx) =>
      ctx.baselineBudget >= 60_000_000 &&
      ctx.currentBudget >= 50_000_000 &&
      !hasRecentTemplateThisSeason(ctx.state, 'major_consortium_investment'),
    titleTemplate: () => `【大型財政投資】グローバルコンソーシアムからの特別追加資本注入`,
    descriptionTemplate: () =>
      `クラブのブランド価値向上と国際競争力強化のため、国際戦略パートナーから€80.0M（約130億円）の追加補強資金の特別割当が理事会で正式可決されました。`,
    choicesGenerator: () => [
      {
        id: 'invest_transfer_major',
        label: 'A: 移籍・大型補強予算に全額（€80.0M）を組み入れる',
        description: '世界トップクラスのスーパースター獲得へ直結させますが、理事会からの結果要求も強まります。',
        effects: {
          budgetDelta: +80000000,
          boardConfidenceDelta: +3,
          nextSeasonTargetBoost: true,
          tradeoffLabel: '来季のタイトル期待値・目標水準が上昇',
          newsHeadline: `【大型増資】クラブへ€80Mのメガ特別支援金交付！世界トップ級の補強へ`
        }
      },
      {
        id: 'invest_facilities_split',
        label: 'B: €50Mを移籍予算、残りを育成アカデミーと最先端施設へ配分',
        description: '即戦力補強と持続的なクラブ基盤整備を両立します。',
        effects: {
          budgetDelta: +50000000,
          fatigueDelta: -15,
          moraleDelta: +10,
          boardConfidenceDelta: +6,
          newsHeadline: `【堅実経営】€80Mを補強と施設拡充へ戦略配分！持続的な黄金期創出へ`
        }
      }
    ]
  },

  // 5b. Club-scale-aware Financial Support Offer (only on real holistic financial strain, >= 120d / 1x per season cooldown)
  {
    id: 'financial_support',
    category: 'board_management',
    categoryLabel: 'クラブ経営・理事会',
    isEligible: (ctx) => {
      if (hasRecentFinancialSupportEvent(ctx.state)) return false;
      return ctx.financialHealth.isDistressed;
    },
    titleTemplate: (ctx) => {
      const aidM = (ctx.scaledAidAmount / 1_000_000).toFixed(1);
      if (ctx.baselineBudget >= 60_000_000) {
        return `ローカルパートナー連合から追加資金支援の申し出 (€${aidM}M)`;
      }
      return `地元後援会から資金支援の申し出 (€${aidM}M)`;
    },
    descriptionTemplate: (ctx) => {
      const sponsorGroup = ctx.baselineBudget >= 60_000_000 ? 'ローカルパートナー連合' : '地元後援会';
      if (ctx.financialHealth.reason === 'wage_cap_pressure') {
        return `人件費負担が賃金上限（${Math.round(ctx.financialHealth.wagePressure * 100)}%）に迫り補強余力が圧迫されている現状を受け、${sponsorGroup}からクラブ規模に応じた追加資金支援の申し出が届きました。`;
      }
      if (ctx.financialHealth.reason === 'high_net_spend_strain') {
        return `今季の移籍収支と年俸負担がクラブ収益見込みを圧迫し余力が乏しくなっているため、${sponsorGroup}がクラブ規模に見合った支援を申し出ました。`;
      }
      if (ctx.financialHealth.reason === 'negative_or_zero_liquidity') {
        return `補強資金が枯渇状態に陥ったため、${sponsorGroup}が再建に向けた緊急支援を申し出ました。`;
      }
      return `補強資金がクラブ適正基準の2割を下回ったため、${sponsorGroup}がクラブ規模に見合った支援を申し出ました。`;
    },
    choicesGenerator: (ctx) => {
      const aid = ctx.scaledAidAmount;
      const aidM = (aid / 1_000_000).toFixed(1);
      const sponsorAmt = ctx.sponsorOfferAmount;
      const sponsorM = (sponsorAmt / 1_000_000).toFixed(1);
      return [
        {
          id: 'accept_supporter_aid',
          label: 'A：受け取って補強に回す',
          description: `補強予算を即時 +€${aidM}M 拡充できますが、出資者の期待に伴い来季の観客動員・成績目標が引き上げられます。`,
          effects: {
            budgetDelta: +aid,
            nextSeasonTargetBoost: true,
            tradeoffLabel: '来季の観客動員目標が上がる',
            benefitTags: [`予算 +€${aidM}M`],
            newsHeadline: `【資金支援受諾】${ctx.userClub?.name}、後援会からの€${aidM}M支援を受け補強資金を確保`
          }
        },
        {
          id: 'decline_focus_youth',
          label: 'B：断って育成方針を示す',
          description: '外部資金に頼らず既存の若手育成と堅実経営を貫く姿勢を打ち出し、サポーターと若手選手の信頼を高めます。',
          effects: {
            fanApprovalDelta: +4,
            managerTrustDelta: +3,
            boardConfidenceDelta: +2,
            benefitTags: ['サポーター支持 +4%', '若手の信頼 +3', '理事会信頼 +2%'],
            newsHeadline: `【育成宣言】${ctx.userClub?.name}指揮官、資金支援を辞退し若手主体の堅実路線を表明`
          }
        },
        {
          id: 'negotiate_additional_sponsor',
          label: 'C：スポンサーとの追加交渉を行う',
          description: `後援会枠に留まらず主要スポンサーへ +€${sponsorM}M 規模の追加協賛を直談判します。成立すれば目標据え置きのまま大口資金を得られますが、決裂時は信頼を失います。`,
          effects: {
            isRisky: true,
            benefitTags: [`成功時: 予算 +€${sponsorM}M`, '成功時: 理事会信頼 +3%'],
            riskTag: '決裂時: 理事会 -5%・サポーター -4%',
            newsHeadline: `【スポンサー直談判】${ctx.userClub?.name}、追加協賛金獲得に向けた大型交渉を実施`
          }
        }
      ];
    }
  },

  // 5c. Stadium Maintenance (strictly for high-tier clubs with >= 60M budget & baseline >= 60M, 2 trade-off choices)
  {
    id: 'stadium_renovation',
    category: 'board_management',
    categoryLabel: 'クラブ経営・理事会',
    isEligible: (ctx) =>
      ctx.baselineBudget >= 60_000_000 &&
      ctx.currentBudget >= 60_000_000 &&
      !hasRecentTemplateThisSeason(ctx.state, 'stadium_renovation'),
    titleTemplate: () => `【特別支出】スタジアム欧州規格適合のための緊急改修費支出`,
    descriptionTemplate: () =>
      `UEFAスタジアム安全基準改定に伴い、来季国際大会開催のためスタンド免震構造・照明の大規模改修工事が必要となりました。理事会は迅速な対応方針の判断を求めています。`,
    choicesGenerator: (ctx) => {
      const currentBudget = ctx.currentBudget;
      const fullCost = Math.min(45_000_000, Math.max(10_000_000, Math.round(currentBudget * 0.45 / 1_000_000) * 1_000_000));
      const phasedCost = Math.round((fullCost * 0.5) / 1_000_000) * 1_000_000;
      const fullM = (fullCost / 1_000_000).toFixed(1);
      const phasedM = (phasedCost / 1_000_000).toFixed(1);
      return [
        {
          id: 'pay_stadium_renovation',
          label: `A: クラブ予算から一括改修費（€${fullM}M）を拠出する`,
          description: 'スタジアム基準を即時クリアし、将来の入場料収入と理事会・ファンの信頼を高めます。',
          effects: {
            budgetDelta: -fullCost,
            boardConfidenceDelta: +4,
            fanApprovalDelta: +3,
            newsHeadline: `【インフラ投資】スタジアム改修費€${fullM}Mの一括支出を承認、欧州最高峰基準へ`
          }
        },
        {
          id: 'phase_stadium_renovation',
          label: `B: 自治体協調スキームで段階施工に抑える（€${phasedM}M）`,
          description: '補強予算の流出を半減できますが、工期延長により理事会の評価がわずかに下がります。',
          effects: {
            budgetDelta: -phasedCost,
            boardConfidenceDelta: -2,
            benefitTags: ['補強予算を温存'],
            tradeoffLabel: '工期延長で理事会評価が微減',
            newsHeadline: `【段階施工】スタジアム改修を分割実施し補強予算€${phasedM}M超を温存`
          }
        }
      ];
    }
  },

  // 6. Manager Related: Press conference provocation
  {
    id: 'press_provocation',
    category: 'manager_related',
    categoryLabel: 'メディア対応・監督自身',
    titleTemplate: () => `【記者会見】著名な辛口ジャーナリストからの挑発的な質問`,
    descriptionTemplate: () =>
      `定例記者会見で、辛口コラムニストから「あなたの戦術は時代遅れで、相手に読まれているのではないか？」とあからさまな挑発質問が投げかけられました。`,
    choicesGenerator: () => [
      {
        id: 'calm_witty',
        label: 'A: 冷静かつ知的なユーモアで返答し、会見場を味方につける',
        description: '大人の風格を見せ、メディアとサポーターからの評価が上がります。',
        effects: {
          boardConfidenceDelta: +4,
          moraleDelta: +4,
          newsHeadline: `【指揮官の品格】会見場を沸かせた監督の当意即妙な返し！メディアから絶賛の嵐`
        }
      },
      {
        id: 'passion_counter',
        label: 'B: 熱意と信念を熱弁し、「ピッチ上の結果で証明してみせる」と反論',
        description: '選手たちの闘争心に火をつけ、ロッカールームの結束が高まります。',
        effects: {
          managerTrustDelta: +6,
          moraleDelta: +8,
          newsHeadline: `【闘志剥き出し】「結果を見ろ」監督の熱い反論にサポーター共鳴！チームの団結が加速`
        }
      }
    ]
  }
];

/**
 * Generates an unexpected event for today if conditions are met.
 * If forceProbability is provided (e.g. 1.0 in testing), skips cooldown and randomness.
 */
export function generateUnexpectedEventDaily(state: GameWorldState, forceProbability?: number): UnexpectedEvent | null {
  if (!state.userClubId) return null;
  const userClub = state.clubs[state.userClubId];
  if (!userClub) return null;

  // Check if there is already an unresolved active event
  if (state.activeUnexpectedEvent && !state.activeUnexpectedEvent.resolvedChoiceId) {
    return null;
  }

  // 14-day minimum cooldown check (Requirement 6)
  if (state.lastUnexpectedEventDate && forceProbability === undefined) {
    const lastDate = new Date(state.lastUnexpectedEventDate).getTime();
    const curDate = new Date(state.currentDate).getTime();
    const diffDays = Math.floor((curDate - lastDate) / (1000 * 60 * 60 * 24));
    if (diffDays < 14) {
      return null;
    }
  }

  if (forceProbability === undefined) {
    // Low-to-moderate realistic probability (4% chance per eligible day)
    const roll = Math.random();
    if (roll > 0.04) {
      return null;
    }
  }

  // Find club players for context
  const clubPlayers = (userClub.playerIds || []).map(id => state.players[id]).filter(Boolean);
  if (clubPlayers.length === 0) return null;

  // Identify candidate players
  const sortedByOvr = [...clubPlayers].sort((a, b) => (b.ovr || 70) - (a.ovr || 70));
  const starPlayer = sortedByOvr[0];
  const youngPlayer = clubPlayers.filter(p => p.age <= 21).sort((a, b) => (b.potential || 75) - (a.potential || 75))[0] || clubPlayers[clubPlayers.length - 1];
  const veteranPlayer = clubPlayers.filter(p => p.age >= 31)[0] || clubPlayers[0];
  const captain = clubPlayers[0];

  // Requirement 12: Find player who genuinely has high stature but low playing time
  const matchesPlayedByClub = (state.fixtures || []).filter(
    f => f.status === 'finished' && (f.homeClubId === userClub.id || f.awayClubId === userClub.id)
  ).length;

  const disgruntledCandidates = clubPlayers.filter(p => {
    if (p.injuryStatus === 'INJURED' || p.injury?.isInjured || p.suspension?.isSuspended) return false;
    const isHighRole = p.ovr >= 76 || p.squadRole === '絶対的主力' || p.squadRole === '重要選手';
    if (!isHighRole) return false;

    const starts = p.stats?.starts || 0;
    if (matchesPlayedByClub >= 3) {
      return (starts / matchesPlayedByClub) < 0.40;
    }
    const isCurrentlyStarting = state.tactics?.lineup?.starters?.some(s => s.playerId === p.id);
    return !isCurrentlyStarting;
  });

  const disgruntledPlayer = disgruntledCandidates.length > 0
    ? disgruntledCandidates.sort((a, b) => (b.ovr || 70) - (a.ovr || 70))[0]
    : undefined;

  const financialHealth = evaluateClubFinancialHealth(state, userClub);

  const context: EventContext = {
    state,
    userClub,
    baselineBudget: financialHealth.baselineBudget,
    currentBudget: financialHealth.currentBudget,
    budgetRatio: financialHealth.budgetRatio,
    wagePressure: financialHealth.wagePressure,
    scaledAidAmount: financialHealth.scaledAidAmount,
    sponsorOfferAmount: financialHealth.sponsorOfferAmount,
    financialHealth,
    starPlayer,
    disgruntledPlayer,
    youngPlayer,
    veteranPlayer,
    captain
  };

  // Pick a random eligible template
  const eligibleTemplates = TEMPLATES.filter(t => !t.isEligible || t.isEligible(context));
  if (eligibleTemplates.length === 0) return null;

  // When financial support is legitimately distressed & eligible, prioritize surfacing it
  const financialTpl = eligibleTemplates.find(t => t.id === 'financial_support');
  const template = financialTpl && Math.random() < 0.55
    ? financialTpl
    : eligibleTemplates[Math.floor(Math.random() * eligibleTemplates.length)];

  const eventId = `uevent_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const title = template.titleTemplate(context);
  const description = template.descriptionTemplate(context);
  const choices = template.choicesGenerator(context);

  const event: UnexpectedEvent = {
    id: eventId,
    templateId: template.id,
    date: state.currentDate,
    category: template.category,
    categoryLabel: template.categoryLabel,
    title,
    description,
    relatedPlayerId: starPlayer?.id,
    relatedPlayerName: starPlayer?.name,
    choices
  };

  return event;
}

/**
 * Generates specifically the Financial Support event if eligible (useful for targeted flows/tests).
 */
export function generateFinancialSupportEventIfEligible(state: GameWorldState): UnexpectedEvent | null {
  if (!state.userClubId) return null;
  const userClub = state.clubs[state.userClubId];
  if (!userClub) return null;
  if (hasRecentFinancialSupportEvent(state)) return null;

  const financialHealth = evaluateClubFinancialHealth(state, userClub);
  if (!financialHealth.isDistressed) return null;

  const tpl = TEMPLATES.find(t => t.id === 'financial_support');
  if (!tpl) return null;

  const context: EventContext = {
    state,
    userClub,
    baselineBudget: financialHealth.baselineBudget,
    currentBudget: financialHealth.currentBudget,
    budgetRatio: financialHealth.budgetRatio,
    wagePressure: financialHealth.wagePressure,
    scaledAidAmount: financialHealth.scaledAidAmount,
    sponsorOfferAmount: financialHealth.sponsorOfferAmount,
    financialHealth
  };

  return {
    id: `uevent_fin_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    templateId: tpl.id,
    date: state.currentDate,
    category: tpl.category,
    categoryLabel: tpl.categoryLabel,
    title: tpl.titleTemplate(context),
    description: tpl.descriptionTemplate(context),
    choices: tpl.choicesGenerator(context)
  };
}

/**
 * Resolves an active unexpected event by applying choice effects to the GameWorldState.
 * Accepts an optional outcomeRollOverride [0..1) for deterministic testing of risky negotiation choices.
 */
export function resolveUnexpectedEvent(
  state: GameWorldState,
  eventId: string,
  choiceId: string,
  outcomeRollOverride?: number
): GameWorldState {
  const activeEvent = state.activeUnexpectedEvent;
  if (!activeEvent || activeEvent.id !== eventId) return state;

  const choice = activeEvent.choices.find(c => c.id === choiceId);
  if (!choice) return state;

  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;
  let updatedBoardConfidence = state.boardConfidence;
  let updatedFanApproval = state.fanApproval ?? 75;
  const updatedClubs = { ...state.clubs };
  const updatedPlayers = { ...state.players };
  const updatedNews = [...state.news];

  let appliedBudgetDelta = choice.effects.budgetDelta || 0;
  let appliedBoardDelta = choice.effects.boardConfidenceDelta || 0;
  let appliedFanDelta = choice.effects.fanApprovalDelta || 0;
  let appliedTrustDelta = choice.effects.managerTrustDelta || 0;
  let appliedMoraleDelta = choice.effects.moraleDelta || 0;
  const appliedFatigueDelta = choice.effects.fatigueDelta || 0;
  let appliedTargetBoost = Boolean(choice.effects.nextSeasonTargetBoost);
  let headline = choice.effects.newsHeadline || activeEvent.title;
  let outcomeSummary = choice.description;

  let createdSponsorContract: SponsorContract | null = null;
  let createdPromise: PlayerPromiseRecord | null = null;

  // Risky Sponsor Negotiation (Choice C on financial_support) -> Multi-Year Structured Sponsor Contract
  if (choice.id === 'negotiate_additional_sponsor' && userClub) {
    const financialHealth = evaluateClubFinancialHealth(state, userClub);
    const rep = userClub.reputation || 72;
    const successProb = Math.max(
      0.35,
      Math.min(
        0.85,
        0.52 + (rep - 72) * 0.004 + ((state.boardConfidence || 70) - 65) * 0.003 + ((state.fanApproval ?? 75) - 65) * 0.002
      )
    );
    const roll = outcomeRollOverride !== undefined ? outcomeRollOverride : Math.random();
    const succeeded = roll < successProb;
    const totalContractValue = Math.max(1_000_000, Math.round(financialHealth.sponsorOfferAmount * 1.35 / 100_000) * 100_000);
    const durationYears = rep >= 80 ? 3 : 2;
    const annualPayout = Math.round((totalContractValue / durationYears) / 50_000) * 50_000;
    const objectiveBonus = Math.round((annualPayout * 0.25) / 50_000) * 50_000;
    const annualM = (annualPayout / 1_000_000).toFixed(2);
    const totalM = ((annualPayout * durationYears) / 1_000_000).toFixed(2);

    if (succeeded) {
      // Pay Year-1 annual installment immediately; remaining years pay on contract anniversary
      appliedBudgetDelta = annualPayout;
      appliedBoardDelta = 2;
      appliedFanDelta = 2;
      appliedTargetBoost = false;
      const curYear = parseInt((state.currentDate || '2026-07-01').slice(0, 4), 10) || 2026;
      const nextPayoutDate = `${curYear + 1}-${(state.currentDate || '2026-07-01').slice(5, 10)}`;
      const sponsorPrefix = userClub.tier === 'Elite' ? 'Global Horizon' : userClub.country === '日本' ? '地域産業コンソーシアム' : 'Continental Partners';
      createdSponsorContract = {
        id: `sp_contract_${Date.now()}_${userClub.id}`,
        sponsorName: `${sponsorPrefix} (${durationYears}年契約)`,
        clubId: userClub.id,
        seasonSigned: state.season || '2026/27',
        signedDate: state.currentDate,
        durationYears,
        yearsRemaining: durationYears - 1,
        annualPayout,
        totalValue: annualPayout * durationYears,
        nextPayoutDate,
        objectiveLabel: `目標順位（${userClub.target}）達成ボーナス`,
        objectiveBonus,
        paidDates: [state.currentDate],
        status: durationYears > 1 ? 'active' : 'completed'
      };
      headline = `【複数年スポンサー契約締結】${userClub.name}、${durationYears}年総額€${totalM}M（年額€${annualM}M）で合意！`;
      outcomeSummary = `追加スポンサー交渉が成立し、${durationYears}年総額€${totalM}Mの契約を締結しました（初年度分 +€${annualM}M を即時計上、残額は毎年契約更新日に自動入金・目標達成ボーナス付帯）。`;
    } else {
      appliedBudgetDelta = 0;
      appliedBoardDelta = -5;
      appliedFanDelta = -4;
      appliedTargetBoost = false;
      headline = `【スポンサー交渉決裂】${userClub.name}の追加協賛打診は見送りに`;
      outcomeSummary = `強気の条件提示が合意に至らず追加スポンサー交渉は決裂。資金上積みはなく、理事会信頼（-5%）とサポーター支持（-4%）が低下しました。`;
    }
  }

  // Persist Playing-Time Promise (next_match_starter)
  if (choice.id === 'promise_start' && userClub && activeEvent.relatedPlayerId && updatedPlayers[activeEvent.relatedPlayerId]) {
    const promisedPlayer = updatedPlayers[activeEvent.relatedPlayerId];
    createdPromise = {
      id: `prom_start_${activeEvent.id}_${promisedPlayer.id}`,
      playerId: promisedPlayer.id,
      playerName: promisedPlayer.name,
      clubId: userClub.id,
      promiseType: 'next_match_starter',
      createdDate: state.currentDate,
      targetMatches: 1,
      matchesChecked: 0,
      sourceEventId: activeEvent.id,
      status: 'active'
    };
  }

  // Apply computed effects with rolling monthly +/-10 & +/-3 step bounds
  let updatedRollingLog = state.boardConfidenceRollingLog || [];
  if (appliedBoardDelta) {
    const roll = applyRollingMonthlyBoardDelta(
      updatedBoardConfidence,
      Math.max(-3, Math.min(3, appliedBoardDelta)),
      state.currentDate,
      updatedRollingLog,
      { singleStepMin: -3, singleStepMax: 3, monthlyCap: 10 }
    );
    updatedBoardConfidence = roll.newConfidence;
    updatedRollingLog = roll.updatedRollingLog;
  }

  if (appliedFanDelta) {
    updatedFanApproval = applyDiminishingTrustDelta(updatedFanApproval, appliedFanDelta, 10, 100);
  }

  if (userClub && (appliedBudgetDelta !== 0 || appliedTargetBoost)) {
    const prevClub = updatedClubs[userClub.id] || userClub;
    updatedClubs[userClub.id] = {
      ...prevClub,
      transferBudget: Math.max(0, prevClub.transferBudget + appliedBudgetDelta),
      pendingNextSeasonTargetBoost: appliedTargetBoost ? true : prevClub.pendingNextSeasonTargetBoost
    };
  }

  // Adjust player morale and trust (especially youth players if youth-focused choice)
  if (appliedTrustDelta || appliedMoraleDelta) {
    (userClub?.playerIds || []).forEach(pId => {
      const p = updatedPlayers[pId];
      if (p) {
        const nextP = { ...p };
        if (appliedTrustDelta) {
          const bonus = choiceId === 'decline_focus_youth' && nextP.age <= 22 ? 2 : 0;
          nextP.managerTrust = Math.max(10, Math.min(100, (nextP.managerTrust || 70) + appliedTrustDelta + bonus));
        }
        if (appliedMoraleDelta) {
          if (appliedMoraleDelta > 0 && nextP.condition === 'purple') nextP.condition = 'cyan';
          else if (appliedMoraleDelta > 0 && nextP.condition === 'cyan') nextP.condition = 'yellow';
          else if (appliedMoraleDelta > 5 && nextP.condition === 'yellow') nextP.condition = 'red';
        }
        updatedPlayers[pId] = nextP;
      }
    });
  }

  if (appliedFatigueDelta) {
    (userClub?.playerIds || []).forEach(pId => {
      const p = updatedPlayers[pId];
      if (p) {
        updatedPlayers[pId] = {
          ...p,
          fatigue: Math.max(0, Math.min(100, p.fatigue + appliedFatigueDelta))
        };
      }
    });
  }

  // Generate news item
  const newsItem: NewsItem = {
    id: `news_uevent_${Date.now()}`,
    date: state.currentDate,
    headline,
    body: `${activeEvent.description}\n\n指揮官の決断: 「${choice.label}」を選択。\n${outcomeSummary}`,
    category: 'board',
    relatedClubId: userClub?.id,
    importance: 'medium'
  };
  updatedNews.unshift(newsItem);

  const resolvedEvent: UnexpectedEvent = {
    ...activeEvent,
    resolvedChoiceId: choiceId,
    resolvedDate: state.currentDate,
    resolvedOutcomeSummary: outcomeSummary
  };

  const updatedHistory = [...(state.unexpectedEventsHistory || []), resolvedEvent];
  const updatedProcessedEventIds = [...(state.processedEventIds || []), eventId];

  const nextPromises = createdPromise
    ? [...(state.playerPromises || []).filter(p => !(p.playerId === createdPromise!.playerId && p.status === 'active')), createdPromise]
    : state.playerPromises;

  const nextSponsors = createdSponsorContract
    ? [...(state.sponsorContracts || []), createdSponsorContract]
    : state.sponsorContracts;

  let nextEventState: GameWorldState = {
    ...state,
    boardConfidence: updatedBoardConfidence,
    boardConfidenceRollingLog: updatedRollingLog,
    fanApproval: updatedFanApproval,
    clubs: updatedClubs,
    players: updatedPlayers,
    news: updatedNews,
    activeUnexpectedEvent: null,
    unexpectedEventsHistory: updatedHistory,
    lastUnexpectedEventDate: state.currentDate,
    processedEventIds: updatedProcessedEventIds,
    ...(nextPromises ? { playerPromises: nextPromises } : {}),
    ...(nextSponsors ? { sponsorContracts: nextSponsors } : {})
  };
  if (userClub && appliedBudgetDelta !== 0) {
    nextEventState = recordUserFinancialLedgerEntry(nextEventState, {
      id: `led_event_${eventId}_${choiceId}`,
      date: state.currentDate,
      clubId: userClub.id,
      category: createdSponsorContract ? 'sponsor_contract' : 'event_adjustment',
      amount: appliedBudgetDelta,
      description: createdSponsorContract
        ? `スポンサー契約初年度協賛金 (${createdSponsorContract.sponsorName})`
        : `イベント収支 (${activeEvent.title})`
    });
  }
  return nextEventState;
}

export function processSponsorContractsDaily(state: GameWorldState, currentDate: string): GameWorldState {
  const contracts = state.sponsorContracts;
  if (!contracts || contracts.length === 0 || !state.userClubId) return state;
  const userClub = state.clubs[state.userClubId];
  if (!userClub) return state;

  let changed = false;
  let budgetAdded = 0;
  const addedNews: NewsItem[] = [];

  const nextContracts = contracts.map(contract => {
    if (contract.status !== 'active' || contract.yearsRemaining <= 0) return contract;
    if (contract.clubId !== userClub.id) return contract;
    if (currentDate < contract.nextPayoutDate) return contract;
    if ((contract.paidDates || []).includes(contract.nextPayoutDate)) return contract;

    changed = true;
    const payout = contract.annualPayout;
    budgetAdded += payout;
    const remaining = Math.max(0, contract.yearsRemaining - 1);
    const nextY = (parseInt(contract.nextPayoutDate.slice(0, 4), 10) || 2027) + 1;
    const nextDateStr = `${nextY}-${contract.nextPayoutDate.slice(5, 10)}`;

    addedNews.push({
      id: `news_sponsor_payout_${contract.id}_${currentDate}`,
      date: currentDate,
      headline: `【複数年スポンサー入金】${contract.sponsorName} 年次協賛金 +€${(payout / 1_000_000).toFixed(2)}M を計上`,
      body: `${contract.sponsorName}との複数年契約に基づき、今年度分の協賛金 +€${(payout / 1_000_000).toFixed(2)}M がクラブ補強・運営予算に入金されました（残契約年数: ${remaining}年）。`,
      category: 'board',
      relatedClubId: userClub.id,
      importance: 'medium'
    });

    return {
      ...contract,
      yearsRemaining: remaining,
      nextPayoutDate: nextDateStr,
      paidDates: [...(contract.paidDates || []), contract.nextPayoutDate],
      status: remaining === 0 ? ('completed' as const) : ('active' as const)
    };
  });

  if (!changed) return state;

  let nextSponsorState: GameWorldState = {
    ...state,
    clubs: {
      ...state.clubs,
      [userClub.id]: {
        ...userClub,
        transferBudget: Math.max(0, userClub.transferBudget + budgetAdded)
      }
    },
    sponsorContracts: nextContracts,
    news: [...addedNews, ...(state.news || [])].slice(0, 150)
  };
  if (budgetAdded !== 0) {
    nextSponsorState = recordUserFinancialLedgerEntry(nextSponsorState, {
      id: `led_sponsor_daily_${currentDate}_${userClub.id}`,
      date: currentDate,
      clubId: userClub.id,
      category: 'sponsor_contract',
      amount: budgetAdded,
      description: `複数年スポンサー年次協賛金`
    });
  }
  return nextSponsorState;
}

export const evaluateDailyUnexpectedEvent = generateUnexpectedEventDaily;

