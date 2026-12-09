import { GameWorldState, UnexpectedEvent, UnexpectedEventChoice, UnexpectedEventCategory, Player, NewsItem } from '../types/game';

import { calculateCalibratedClubTransferBudget } from './clubBudgetEngine';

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
  userClub: any;
  baselineBudget: number;
  currentBudget: number;
  budgetRatio: number;
  wagePressure: number;
  scaledAidAmount: number;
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

function computeScaledAidAmount(baselineBudget: number): number {
  const raw = Math.round(baselineBudget * 0.18);
  let rounded: number;
  if (raw >= 10_000_000) {
    rounded = Math.round(raw / 1_000_000) * 1_000_000;
  } else if (raw >= 1_000_000) {
    rounded = Math.round(raw / 500_000) * 500_000;
  } else {
    rounded = Math.round(raw / 100_000) * 100_000;
  }
  return Math.max(500_000, Math.min(25_000_000, rounded));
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

  // 5b. Club-scale-aware Financial Support Offer (only on real budget strain or wage pressure, >= 120d / 1x per season cooldown)
  {
    id: 'financial_support',
    category: 'board_management',
    categoryLabel: 'クラブ経営・理事会',
    isEligible: (ctx) => {
      if (hasRecentFinancialSupportEvent(ctx.state)) return false;
      const severeBudgetStrain = ctx.budgetRatio < 0.22;
      const wageLiquidityCrunch = ctx.wagePressure >= 0.96 && ctx.budgetRatio < 0.35;
      return severeBudgetStrain || wageLiquidityCrunch;
    },
    titleTemplate: (ctx) => {
      const aidM = (ctx.scaledAidAmount / 1_000_000).toFixed(1);
      if (ctx.baselineBudget >= 60_000_000) {
        return `ローカルパートナー連合から追加資金支援の申し出 (€${aidM}M)`;
      }
      return `地元後援会から資金支援の申し出 (€${aidM}M)`;
    },
    descriptionTemplate: (ctx) => {
      if (ctx.wagePressure >= 0.96 && ctx.budgetRatio >= 0.22) {
        return `人件費負担が賃金上限に近づき補強余力が圧迫されている現状を受け、${ctx.baselineBudget >= 60_000_000 ? 'ローカルパートナー連合' : '地元後援会'}からクラブ規模に応じた追加資金支援の申し出が届きました。`;
      }
      return `補強資金が予算基準の2割を下回ったため、${ctx.baselineBudget >= 60_000_000 ? 'クラブ支援パートナー' : '地元後援会'}がクラブ規模に見合った支援を申し出ました。`;
    },
    choicesGenerator: (ctx) => {
      const aid = ctx.scaledAidAmount;
      const aidM = (aid / 1_000_000).toFixed(1);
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
            benefitTags: ['サポーター支持 +4%', '若手の信頼 +3'],
            newsHeadline: `【育成宣言】${ctx.userClub?.name}指揮官、資金支援を辞退し若手主体の堅実路線を表明`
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
  if (state.lastUnexpectedEventDate) {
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

  const baselineBudget = Math.max(1_000_000, calculateCalibratedClubTransferBudget(userClub));
  const currentBudget = Math.max(0, userClub.transferBudget || 0);
  const budgetRatio = currentBudget / baselineBudget;
  const wagePressure = userClub.wageBudget > 0 ? (userClub.currentWageSpend || 0) / userClub.wageBudget : 0;
  const scaledAidAmount = computeScaledAidAmount(baselineBudget);

  const context: EventContext = {
    state,
    userClub,
    baselineBudget,
    currentBudget,
    budgetRatio,
    wagePressure,
    scaledAidAmount,
    starPlayer,
    disgruntledPlayer,
    youngPlayer,
    veteranPlayer,
    captain
  };

  // Pick a random eligible template
  const eligibleTemplates = TEMPLATES.filter(t => !t.isEligible || t.isEligible(context));
  if (eligibleTemplates.length === 0) return null;

  const template = eligibleTemplates[Math.floor(Math.random() * eligibleTemplates.length)];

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
 * Resolves an active unexpected event by applying choice effects to the GameWorldState
 */
export function resolveUnexpectedEvent(
  state: GameWorldState,
  eventId: string,
  choiceId: string
): GameWorldState {
  const activeEvent = state.activeUnexpectedEvent;
  if (!activeEvent || activeEvent.id !== eventId) return state;

  const choice = activeEvent.choices.find(c => c.id === choiceId);
  if (!choice) return state;

  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;
  let updatedBoardConfidence = state.boardConfidence;
  let updatedFanApproval = state.fanApproval ?? 75;
  let updatedClubs = { ...state.clubs };
  let updatedPlayers = { ...state.players };
  let updatedNews = [...state.news];

  // Apply Effects
  if (choice.effects.boardConfidenceDelta) {
    updatedBoardConfidence = Math.max(10, Math.min(100, updatedBoardConfidence + choice.effects.boardConfidenceDelta));
  }

  if (choice.effects.fanApprovalDelta) {
    updatedFanApproval = Math.max(10, Math.min(100, updatedFanApproval + choice.effects.fanApprovalDelta));
  }

  if (choice.effects.budgetDelta && userClub) {
    updatedClubs[userClub.id] = {
      ...userClub,
      transferBudget: Math.max(0, userClub.transferBudget + choice.effects.budgetDelta)
    };
  }

  // Adjust player morale and trust (especially youth players if youth-focused choice)
  if (choice.effects.managerTrustDelta || choice.effects.moraleDelta) {
    (userClub?.playerIds || []).forEach(pId => {
      const p = updatedPlayers[pId];
      if (p) {
        const nextP = { ...p };
        if (choice.effects.managerTrustDelta) {
          const bonus = choiceId === 'decline_focus_youth' && nextP.age <= 22 ? 2 : 0;
          nextP.managerTrust = Math.max(10, Math.min(100, (nextP.managerTrust || 70) + choice.effects.managerTrustDelta + bonus));
        }
        if (choice.effects.moraleDelta) {
          if (choice.effects.moraleDelta > 0 && nextP.condition === 'purple') nextP.condition = 'cyan';
          else if (choice.effects.moraleDelta > 0 && nextP.condition === 'cyan') nextP.condition = 'yellow';
          else if (choice.effects.moraleDelta > 5 && nextP.condition === 'yellow') nextP.condition = 'red';
        }
        updatedPlayers[pId] = nextP;
      }
    });
  }

  if (choice.effects.fatigueDelta) {
    (userClub?.playerIds || []).forEach(pId => {
      const p = updatedPlayers[pId];
      if (p) {
        updatedPlayers[pId] = {
          ...p,
          fatigue: Math.max(0, Math.min(100, p.fatigue + (choice.effects.fatigueDelta || 0)))
        };
      }
    });
  }

  // Generate news item
  const newsItem: NewsItem = {
    id: `news_uevent_${Date.now()}`,
    date: state.currentDate,
    headline: choice.effects.newsHeadline || activeEvent.title,
    body: `${activeEvent.description}\n\n指揮官の決断: 「${choice.label}」を選択。\n${choice.description}`,
    category: 'board',
    relatedClubId: userClub?.id,
    importance: 'medium'
  };
  updatedNews.unshift(newsItem);

  const resolvedEvent: UnexpectedEvent = {
    ...activeEvent,
    resolvedChoiceId: choiceId,
    resolvedDate: state.currentDate
  };

  const updatedHistory = [...(state.unexpectedEventsHistory || []), resolvedEvent];
  const updatedProcessedEventIds = [...(state.processedEventIds || []), eventId];

  return {
    ...state,
    boardConfidence: updatedBoardConfidence,
    fanApproval: updatedFanApproval,
    clubs: updatedClubs,
    players: updatedPlayers,
    news: updatedNews,
    activeUnexpectedEvent: null,
    unexpectedEventsHistory: updatedHistory,
    lastUnexpectedEventDate: state.currentDate,
    processedEventIds: updatedProcessedEventIds
  };
}

export const evaluateDailyUnexpectedEvent = generateUnexpectedEventDaily;
