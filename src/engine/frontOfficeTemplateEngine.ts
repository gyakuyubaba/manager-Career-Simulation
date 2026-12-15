import {
  Club,
  FrontOfficeMessageRecord,
  FrontOfficeProposedAction,
  FrontOfficeTemplateCategory,
  FrontOfficeTemplateOption,
  GameWorldState,
  Player
} from '../types/game';
import {
  analyzeFrontOfficeSquadContext,
  applyFrontOfficeProposedAction,
  ensureSmartphoneState
} from './smartphoneEngine';
import { applyRollingMonthlyBoardDelta } from './boardConfidenceEngine';

export const FRONT_OFFICE_CATEGORY_META: Array<{
  id: FrontOfficeTemplateCategory;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  { id: 'transfer', label: '1. 移籍方針・補強', shortLabel: '移籍方針', description: '即戦力補強・ターゲット市場・予算投資方針の相談' },
  { id: 'finance', label: '2. 選手売却・財政', shortLabel: '選手売却・財務', description: '不要戦力の売却・契約年数整理・移籍/週給枠の運用相談' },
  { id: 'player', label: '3. チーム方針・起用', shortLabel: 'チーム方針', description: '若手抜擢・ローテーション・選手ケアと序列調整' },
  { id: 'performance', label: '4. 成績・目標', shortLabel: '成績・目標', description: '目標達成見込み・戦術適合度・今後の勝ち点計画' },
  { id: 'club_ops', label: '5. クラブ施設・運営', shortLabel: '施設・運営', description: '練習/医療リカバリー施設・スカウト網・育成設備の強化要望' },
  { id: 'trouble', label: '6. 監督の意見・対応', shortLabel: '監督の意見', description: '過密日程や離脱者への意見具申・ロッカールーム統制協議' }
];

function pickVariant<T>(variants: T[], seedNum: number): T {
  return variants[Math.abs(seedNum) % variants.length];
}

function isTransferWindowOpen(dateStr: string): boolean {
  const mmdd = dateStr.slice(5, 10);
  // Summer window: Jul 01 - Aug 31, Winter window: Jan 01 - Jan 31
  return (mmdd >= '07-01' && mmdd <= '08-31') || (mmdd >= '01-01' && mmdd <= '01-31');
}

export function getAvailableFrontOfficeTemplates(
  state: GameWorldState
): Record<FrontOfficeTemplateCategory, FrontOfficeTemplateOption[]> {
  const withSp = ensureSmartphoneState(state);
  const userClub: Club | null = withSp.userClubId ? withSp.clubs[withSp.userClubId] : null;
  const squad: Player[] = userClub
    ? (userClub.playerIds || []).map(id => withSp.players?.[id]).filter(p => p && !p.isRetired)
    : [];

  const threadLen = withSp.smartphone?.frontOfficeThread?.length || 0;
  const daySeed = parseInt((withSp.currentDate || '2026-07-01').slice(8, 10), 10) || 1;
  const variantSeed = threadLen + daySeed;

  const injuredPlayers = squad.filter(p => p.injuryStatus === 'INJURED' || !!p.injury?.isInjured);
  const suspendedPlayers = squad.filter(p => p.suspension?.isSuspended && (p.suspension.matchesRemaining || 0) > 0);
  const expiringPlayers = squad
    .filter(p => (p.contractYearsRemaining ?? p.contractYears ?? 3) <= 1)
    .sort((a, b) => b.ovr - a.ovr);
  const unhappyPlayers = squad
    .filter(p => (p.satisfaction ?? 75) < 60 || (p.managerTrust ?? 70) < 60)
    .sort((a, b) => (a.satisfaction ?? 75) - (b.satisfaction ?? 75));
  const fringeHighEarners = squad
    .filter(p => p.squadStatus !== 'STARTING' && !p.isTransferListed)
    .sort((a, b) => b.wage - a.wage || a.ovr - b.ovr);
  const veteranSellCandidates = squad
    .filter(p => p.age >= 30 && p.squadStatus !== 'STARTING' && !p.isTransferListed)
    .sort((a, b) => b.marketValue - a.marketValue);
  const loanProspects = squad
    .filter(p => p.age <= 22 && p.squadStatus !== 'STARTING' && !p.isLoanListed && !p.isLoaned)
    .sort((a, b) => b.potential - a.potential);

  const windowOpen = isTransferWindowOpen(withSp.currentDate || '2026-07-01');
  const budgetM = ((userClub?.transferBudget || 0) / 1000000).toFixed(1);
  const availWage = userClub ? Math.max(0, userClub.wageBudget - userClub.currentWageSpend) : 0;
  const losingStreak = withSp.consecutiveLosses || 0;
  const winlessStreak = withSp.consecutiveWinless || 0;
  const boardConf = withSp.boardConfidence ?? 75;
  const tiredCount = squad.filter(p => (p.fatigue ?? 0) >= 45).length;

  // 1. 移籍方針・補強
  const transferOptions: FrontOfficeTemplateOption[] = [
    {
      id: 'fo_tr_weakness_scout',
      category: 'transfer',
      label: windowOpen ? '弱点ポジションの即戦力補強リストを要請する' : '次回移籍市場に向けた弱点ポジションの事前リストアップを依頼する',
      promptText: pickVariant([
        `現在のスカッド編成における弱点ポジションを精査し、${windowOpen ? '今すぐ獲得交渉に入れる' : '次の移籍市場へ向けた'}現実的な補強ターゲットを提案してください。`,
        `フォーメーションと選手層を踏まえ、予算内（€${budgetM}M）で獲得可能な優先補強候補をピックアップしてほしい。`,
        `戦力バランスを高めるため、${windowOpen ? '閉幕前に狙える' : '次期ウィンドウで最優先すべき'}補強ポイントと注目選手リストを共有してほしい。`
      ], variantSeed),
      available: true
    },
    {
      id: 'fo_tr_investment_policy',
      category: 'transfer',
      label: 'クラブの中長期補強方針（即戦力優先 vs 若手発掘重視）をすり合わせる',
      promptText: pickVariant([
        `現在の資金規模（€${budgetM}M）とチーム年齢構成を踏まえ、今は即戦力獲得に投資すべきか、将来性あるU23選手を優先すべきかフロントの見解を聞きたい。`,
        `今シーズン以降の競争力維持に向けて、移籍市場での投資配分とターゲット層の方針を確認したい。`
      ], variantSeed + 2),
      available: true
    }
  ];

  if (fringeHighEarners.length > 0) {
    const sellCandidate = fringeHighEarners[0];
    transferOptions.push({
      id: `fo_tr_sell_${sellCandidate.id}`,
      category: 'transfer',
      label: `出場機会の少ない選手（${sellCandidate.name}ら）の売却・移籍リスト登録を相談する`,
      promptText: pickVariant([
        `給与枠の整理と戦力見直しのため、${sellCandidate.name}（${sellCandidate.position} / OVR ${sellCandidate.ovr}）の放出・移籍リスト登録についてフロントの見解を聞きたい。`,
        `スカッド適正化に向け、控えに回っている${sellCandidate.name}の売却オファー募集を進めるべきか相談したい。`
      ], variantSeed + 1),
      available: true,
      metadata: { targetPlayerId: sellCandidate.id }
    });
  }

  if (loanProspects.length > 0) {
    const loanTarget = loanProspects[0];
    transferOptions.push({
      id: `fo_tr_loan_${loanTarget.id}`,
      category: 'transfer',
      label: `若手（${loanTarget.name}）のレンタル移籍による武者修行を提案する`,
      promptText: `将来有望な${loanTarget.name}（${loanTarget.age}歳 / POT ${loanTarget.potential}）に実戦経験を積ませるため、レンタル移籍リスト登録を進めたい。`,
      available: true,
      metadata: { targetPlayerId: loanTarget.id }
    });
  }

  // 2. 選手売却・財政関連
  const financeOptions: FrontOfficeTemplateOption[] = [
    {
      id: 'fo_fin_status_check',
      category: 'finance',
      label: '現在の移籍予算・週給枠・売却余地の詳細報告を求める',
      promptText: pickVariant([
        '現時点での移籍予算残高・週給上限に対する余力・今期の財務バランスについて最新レポートを提出してほしい。',
        '今後の補強計画および契約更改に向けて、クラブの給与構造と資金余力の見通しを確認したい。'
      ], variantSeed),
      available: true
    },
    {
      id: 'fo_fin_wage_structure',
      category: 'finance',
      label: '選手売却による資金捻出・給与構造健全化の提案を受ける',
      promptText: pickVariant([
        'クラブの財政健全性を保ちつつ次の補強資金を確保するため、売却価値の高い控え選手や高給取りの整理方針を提案してほしい。',
        '週給コストの見直しと移籍金回収の観点から、売却検討すべき対象リストを算出してほしい。'
      ], variantSeed + 3),
      available: true
    }
  ];

  if (veteranSellCandidates.length > 0) {
    const vetTarget = veteranSellCandidates[0];
    financeOptions.push({
      id: `fo_fin_sell_vet_${vetTarget.id}`,
      category: 'finance',
      label: `ベテラン控え（${vetTarget.name}）の売却・現金化プランを協議する`,
      promptText: `${vetTarget.name}（${vetTarget.age}歳 / OVR ${vetTarget.ovr} / 推定€${(vetTarget.marketValue / 1000000).toFixed(1)}M）の今後の起用見込みを踏まえ、市場価値が残るうちの売却を検討したい。`,
      available: true,
      metadata: { targetPlayerId: vetTarget.id }
    });
  }

  if ((userClub?.transferBudget || 0) >= 2000000) {
    financeOptions.push({
      id: 'fo_fin_rebalance_wage',
      category: 'finance',
      label: '移籍予算の一部を週給予算枠へ再配分（契約延長・高年俸対応）する',
      promptText: `現在の移籍予算（€${budgetM}M）の一部を週給予算枠へ振り替え、主力との契約更改や年俸枠の余力（現在空き€${availWage.toLocaleString()}/週）を確保したい。`,
      available: true
    });
  }

  if (boardConf >= 72 || losingStreak === 0) {
    financeOptions.push({
      id: 'fo_fin_budget_boost',
      category: 'finance',
      label: 'ボードへ補強予算・運営資金の追加支援を打診する',
      promptText: `シーズン目標の達成確率を高めるため、取締役会へ追加の強化予算またはボーナス枠の検討を申し入れたい。`,
      available: true
    });
  }

  // 3. チーム方針・選手起用
  const playerOptions: FrontOfficeTemplateOption[] = [];
  if (expiringPlayers.length > 0) {
    const exp = expiringPlayers[0];
    playerOptions.push({
      id: `fo_pl_contract_${exp.id}`,
      category: 'player',
      label: `契約残り1年以下の主力（${exp.name}ら${expiringPlayers.length}名）の延長方針を確認する`,
      promptText: `${exp.name}（${exp.position} / OVR ${exp.ovr}）をはじめ契約満了が近い選手${expiringPlayers.length}名の引き留め優先度と適正提示条件について確認したい。`,
      available: true,
      metadata: { targetPlayerId: exp.id }
    });
  } else {
    playerOptions.push({
      id: 'fo_pl_contract_healthy',
      category: 'player',
      label: 'チーム全体の契約バランスと主力コアの評価を確認する',
      promptText: '現在の契約期間構成と主力メンバーの市場価値推移について、強化部側の評価を共有してほしい。',
      available: true
    });
  }

  if (unhappyPlayers.length > 0) {
    const unhappy = unhappyPlayers[0];
    playerOptions.push({
      id: `fo_pl_morale_${unhappy.id}`,
      category: 'player',
      label: `不満・信頼低下が見られる選手（${unhappy.name}）へのフォローを相談する`,
      promptText: `${unhappy.name}の満足度（${Math.round(unhappy.satisfaction ?? 65)}）・監督信頼度（${Math.round(unhappy.managerTrust ?? 65)}）に低下傾向が見られるため、フロントと連動した対話・役割見直しを検討したい。`,
      available: true,
      metadata: { targetPlayerId: unhappy.id }
    });
  }

  playerOptions.push(
    {
      id: 'fo_pl_youth_promotion',
      category: 'player',
      label: '若手選手・ユース出身株のトップチーム起用と成長見込みを確認する',
      promptText: 'チーム内のU23選手およびポジション適性成長が見込める若手について、起用価値が高い注目株を報告してほしい。',
      available: true
    },
    {
      id: 'fo_pl_rotation_policy',
      category: 'player',
      label: `主力の疲労管理とターンオーバー方針（疲労警戒 ${tiredCount}名）を共有する`,
      promptText: `現在の疲労蓄積状況（疲労45%以上 ${tiredCount}名）を踏まえ、カップ戦や下位戦でのローテーション起用に対するフロントの理解と基準を確認したい。`,
      available: true
    }
  );

  // 4. 成績・目標関連
  const performanceOptions: FrontOfficeTemplateOption[] = [
    {
      id: 'fo_perf_season_review',
      category: 'performance',
      label: boardConf >= 75 ? '順調なチーム成績に対するボード評価と目標ラインを確認する' : '直近の試合結果と取締役会の信頼度について協議する',
      promptText: pickVariant([
        `目標「${userClub?.target || '上位進出'}」に対する現在の達成見込みと、ボードが最も重視している評価ポイントを共有してほしい。`,
        `ここまでの戦いぶり（ボード信頼度 ${boardConf}%）を踏まえ、今後の連戦に向けた目標基準とフロントの温度感を確認したい。`
      ], variantSeed),
      available: true
    },
    {
      id: 'fo_perf_tactical_alignment',
      category: 'performance',
      label: '戦術スタイルと現有戦力の噛み合わせについて強化部の分析を求める',
      promptText: `現在の基本フォーメーション（${withSp.tactics?.formation || '4-3-3'}）と選手構成の適性バランスについて、データ面からの客観評価を出してほしい。`,
      available: true
    },
    {
      id: 'fo_perf_target_milestone',
      category: 'performance',
      label: '今後1ヶ月の勝ち点ノルマとファン期待値の推移を確認する',
      promptText: `サポーター支持率（${withSp.fanApproval ?? 75}%）と目標達成に必要な勝ち点ペースについて、フロント側のシミュレーション見通しを確認したい。`,
      available: true
    }
  ];

  // 5. クラブ施設・運営関連
  const clubOpsOptions: FrontOfficeTemplateOption[] = [
    {
      id: 'fo_ops_medical_recovery',
      category: 'club_ops',
      label: '過密日程に備えたメディカル・リカバリー体制の強化を要請する',
      promptText: pickVariant([
        '連戦による主力の疲労蓄積を抑えるため、メディカルスタッフの回復ケアとコンディション管理サポートを強化してほしい。',
        '後半戦の怪我リスクを最小限に抑えるため、選手個別のフィジカルケアとローテーション指針についてフロント側の協力を得たい。'
      ], variantSeed),
      available: true
    },
    {
      id: 'fo_ops_scouting_focus',
      category: 'club_ops',
      label: 'スカウト網の重点ターゲット地域・年代の再設定を行う',
      promptText: '中長期的なチーム強化に向けて、スカウトチームが重点的に調査すべきポジションと市場規模の優先順位を共有したい。',
      available: true
    },
    {
      id: 'fo_ops_training_facility',
      category: 'club_ops',
      label: '練習設備・分析スタッフおよびユース育成インフラの改善を提案する',
      promptText: pickVariant([
        '選手の怪我予防・成長速度・戦術浸透を高めるため、トレーニング設備とパフォーマンス分析班の拡充を検討してほしい。',
        'アカデミーからトップチームへの一貫育成体制を強化すべく、育成スタッフ・施設環境の改善要望を提出したい。'
      ], variantSeed + 1),
      available: true
    }
  ];

  // 6. 監督の意見・緊急対応
  const troubleOptions: FrontOfficeTemplateOption[] = [];
  if (injuredPlayers.length > 0 || suspendedPlayers.length > 0) {
    const absentees = [...injuredPlayers, ...suspendedPlayers].sort((a, b) => b.ovr - a.ovr);
    const keyAbsent = absentees[0];
    troubleOptions.push({
      id: 'fo_trb_absence_cover',
      category: 'trouble',
      label: `緊急離脱対応（負傷${injuredPlayers.length}名・出場停止${suspendedPlayers.length}名）の代替案を協議する`,
      promptText: `${keyAbsent.name}（${keyAbsent.position} / OVR ${keyAbsent.ovr}）を含む${absentees.length}名の離脱者発生に伴い、内部代替または緊急補強オプションを検討したい。`,
      available: true,
      metadata: { targetPlayerId: keyAbsent.id }
    });
  }
  if (losingStreak >= 2 || winlessStreak >= 3) {
    troubleOptions.push({
      id: 'fo_trb_slump_crisis',
      category: 'trouble',
      label: `連敗・不振（${losingStreak >= 2 ? `${losingStreak}連敗中` : `${winlessStreak}戦未勝利`}）からの立て直し緊急協議`,
      promptText: '直近の成績低迷を受けて、ロッカールームの士気回復とフロントとの一枚岩のサポート体制を確認したい。',
      available: true
    });
  }
  troubleOptions.push(
    {
      id: 'fo_trb_locker_stability',
      category: 'trouble',
      label: '規律・カード累積リスクとロッカールーム統制の確認を行う',
      promptText: '累積警告や出場停止リスクを抱える選手のマネジメント、およびチーム内の規律・不満の芽について最新状況を把握したい。',
      available: true
    },
    {
      id: 'fo_trb_manager_vision',
      category: 'trouble',
      label: '監督としてクラブ強化・日程運営に対する正式な意見を伝える',
      promptText: pickVariant([
        `現場指揮官として、現在のチーム編成と今後の強化プロセスに関する所感および要望をボードへ正式に伝達しておきたい。`,
        `チームの長期的な競争力と選手コンディションを守るため、監督側から見た課題と優先対応事項を提案したい。`
      ], variantSeed),
      available: true
    }
  );

  return {
    transfer: transferOptions,
    finance: financeOptions,
    player: playerOptions,
    performance: performanceOptions,
    club_ops: clubOpsOptions,
    trouble: troubleOptions
  };
}

function buildDeterministicTemplateResponse(
  state: GameWorldState,
  option: FrontOfficeTemplateOption
): {
  reply: string;
  analysisSummary?: string;
  recommendations?: FrontOfficeMessageRecord['recommendations'];
  proposedAction?: FrontOfficeProposedAction;
  boardConfidenceDelta?: number;
} {
  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;
  const squad = userClub ? userClub.playerIds.map(id => state.players[id]).filter(Boolean) : [];
  const ctx = analyzeFrontOfficeSquadContext(state);
  const seed = (state.smartphone?.frontOfficeThread.length || 0) + (userClub?.reputation || 0);
  const id = option.id;

  // Transfer - weakness scouting
  if (id === 'fo_tr_weakness_scout') {
    const picks = [...ctx.marketTargets].sort((a, b) => b.ovr - a.ovr).slice(0, 3);
    const intro = pickVariant([
      `強化部データ班の精査結果をご報告します。現在の課題は「${ctx.weaknessesSummary}」です。`,
      `現有スカッド（${ctx.formation}）の構造分析では「${ctx.weaknessesSummary}」が優先課題として浮かび上がりました。`
    ], seed);
    return {
      reply: `${intro} 移籍予算 €${((userClub?.transferBudget || 0) / 1000000).toFixed(1)}M 内で現実的に獲得検討できる候補を3名抽出しました。移籍市場タブからオファー条件をご確認ください。`,
      analysisSummary: `編成診断: ${ctx.weaknessesSummary}`,
      recommendations: picks.map(p => ({
        category: 'reinforce',
        title: `${p.name} (${p.clubName})`,
        detail: `${p.position} · ${p.age}歳 · OVR ${p.ovr} (POT ${p.potential}) · €${(p.marketValue / 1000000).toFixed(1)}M`,
        targetPlayerId: p.id,
        targetPlayerName: p.name
      }))
    };
  }

  // Transfer - investment policy
  if (id === 'fo_tr_investment_policy') {
    const avgAge = squad.length > 0 ? squad.reduce((s, p) => s + p.age, 0) / squad.length : 26;
    const u23Count = squad.filter(p => p.age <= 23).length;
    return {
      reply: `現在の平均年齢は ${avgAge.toFixed(1)}歳（U23選手 ${u23Count}名）です。フロントとしては「${
        avgAge >= 27.5
          ? '将来を見据えたU23若手への投資比重を増やしつつ、即戦力は1〜2名に厳選する'
          : '若いコアが育ちつつあるため、勝負所で効く実績ある即戦力をピンポイントで加える'
      }」方針を推奨します。`,
      analysisSummary: `チーム平均年齢 ${avgAge.toFixed(1)}歳 / U23比率 ${u23Count}/${squad.length}`
    };
  }

  // Transfer - sell candidate
  if (id.startsWith('fo_tr_sell_') || id.startsWith('fo_fin_sell_vet_')) {
    const pid = option.metadata?.targetPlayerId;
    const p = (pid && state.players[pid]) || squad.sort((a, b) => a.ovr - b.ovr)[0];
    if (p) {
      return {
        reply: `ご提案の通り、${p.name}（${p.position} / OVR ${p.ovr} / 週給 €${p.wage.toLocaleString()}）は現在の序列・市場価値推移を踏まえると売却による資金・給与枠の確保が合理的な選択肢です。下の承認ボタンで正式に移籍リストへ登録できます。`,
        analysisSummary: `売却見込み額 €${(p.marketValue / 1000000).toFixed(1)}M / 週給枠圧縮 €${p.wage.toLocaleString()}/週`,
        recommendations: [{
          category: 'squad',
          title: `移籍リスト候補: ${p.name}`,
          detail: `${p.position} · OVR ${p.ovr} · 推定市場価値 €${(p.marketValue / 1000000).toFixed(1)}M`,
          targetPlayerId: p.id,
          targetPlayerName: p.name
        }],
        proposedAction: {
          type: 'transfer_list',
          targetPlayerId: p.id,
          targetPlayerName: p.name,
          summary: `${p.name} を移籍リストに登録する`,
          requiresConfirmation: true
        }
      };
    }
  }

  // Transfer - loan candidate
  if (id.startsWith('fo_tr_loan_')) {
    const pid = option.metadata?.targetPlayerId;
    const p = pid ? state.players[pid] : undefined;
    if (p) {
      return {
        reply: `${p.name}（${p.age}歳 / POT ${p.potential}）は実戦出場時間の確保が成長に直結する段階です。他クラブからのレンタルオファーを募るため、リスト登録をご承認ください。`,
        proposedAction: {
          type: 'loan_list',
          targetPlayerId: p.id,
          targetPlayerName: p.name,
          summary: `${p.name} をレンタルリストに登録する`,
          requiresConfirmation: true
        }
      };
    }
  }

  // Finance - status check
  if (id === 'fo_fin_status_check') {
    const availWage = userClub ? Math.max(0, userClub.wageBudget - userClub.currentWageSpend) : 0;
    const totalWageSpend = squad.reduce((s, p) => s + (p.wage || 0), 0);
    return {
      reply: `最新の財務状況をご報告します。残移籍予算は €${((userClub?.transferBudget || 0) / 1000000).toFixed(1)}M、チーム総週給は €${totalWageSpend.toLocaleString()}（予算上限に対する余力: €${availWage.toLocaleString()}/週）となっております。計画的な補強・契約延長が可能です。`,
      analysisSummary: `移籍予算 €${((userClub?.transferBudget || 0) / 1000000).toFixed(1)}M / 週給空き枠 €${availWage.toLocaleString()}`
    };
  }

  // Finance - rebalance
  if (id === 'fo_fin_rebalance_wage') {
    return {
      reply: `財務部門にて試算を完了しました。移籍予算の10%（上限€2.0M）を週給予算枠へ振り替えることが可能です。契約延長や年俸交渉に備える場合は、下のボタンで実行を承認してください。`,
      proposedAction: {
        type: 'budget_rebalance',
        summary: '移籍予算の10%（最大€2.0M）を週給予算枠へ再配分する',
        requiresConfirmation: true
      }
    };
  }

  // Finance - wage structure & sell candidates
  if (id === 'fo_fin_wage_structure') {
    const sellCandidates = squad
      .filter(p => p.squadStatus !== 'STARTING' && !p.isTransferListed)
      .sort((a, b) => b.marketValue - a.marketValue)
      .slice(0, 3);
    const estIncome = sellCandidates.reduce((s, p) => s + p.marketValue, 0);
    return {
      reply: sellCandidates.length > 0
        ? `出場機会が限られている選手のうち、${sellCandidates.map(s => `${s.name}(€${(s.marketValue / 1000000).toFixed(1)}M)`).join('、')}の整理で総額約€${(estIncome / 1000000).toFixed(1)}Mの資金捻出が見込めます。移籍市場・チームハブから移籍リスト設定が可能です。`
        : '現在、給与圧迫要因となる余剰戦力は少なく、スカッドの費用対効果は良好です。',
      recommendations: sellCandidates.map(p => ({
        category: 'squad',
        title: `現金化検討: ${p.name}`,
        detail: `${p.position} · ${p.age}歳 · 週給 €${p.wage.toLocaleString()} · 価値 €${(p.marketValue / 1000000).toFixed(1)}M`,
        targetPlayerId: p.id,
        targetPlayerName: p.name
      }))
    };
  }

  // Finance - budget boost request
  if (id === 'fo_fin_budget_boost') {
    const boardConf = state.boardConfidence ?? 75;
    if (boardConf >= 82 && (state.consecutiveLosses || 0) === 0) {
      return {
        reply: `取締役会へ監督のご要望を共有しました。現在の好調なチーム運営（ボード信頼度 ${boardConf}%）が評価されており、次の決算・移籍市場査定において前向きな予算上乗せが検討対象となっております。`
      };
    }
    return {
      reply: `取締役会へ申し入れましたが、現行予算枠内（€${((userClub?.transferBudget || 0) / 1000000).toFixed(1)}M）でのやりくりをまずは優先してほしいとの回答でした。不要選手の売却や成績向上による信頼度アップ後の再打診をお勧めします。`
    };
  }

  // Player - contracts
  if (id.startsWith('fo_pl_contract_')) {
    const expiring = squad
      .filter(p => (p.contractYearsRemaining ?? p.contractYears ?? 3) <= 1)
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 3);
    if (expiring.length > 0) {
      return {
        reply: `契約残り1年以下の選手について優先度評価をまとめました。特に${expiring[0].name}（OVR ${expiring[0].ovr}）はフリー流出リスクがあるため、チームハブから早期の契約延長交渉を推奨します。`,
        recommendations: expiring.map(p => ({
          category: 'contract',
          title: `${p.name} (残${p.contractYearsRemaining ?? p.contractYears}年)`,
          detail: `${p.position} · OVR ${p.ovr} · 現週給 €${p.wage.toLocaleString()}`,
          targetPlayerId: p.id,
          targetPlayerName: p.name
        }))
      };
    }
    const core = [...squad].sort((a, b) => b.ovr - a.ovr).slice(0, 3);
    return {
      reply: `現在、契約残り1年未満の主戦力は発生しておらず、契約構造は健全です。主力コア（${core.map(c => c.name).join('、')}）の価値も安定推移しています。`
    };
  }

  // Player - morale follow up
  if (id.startsWith('fo_pl_morale_')) {
    const pid = option.metadata?.targetPlayerId;
    const target = pid ? state.players[pid] : undefined;
    if (target) {
      return {
        reply: `${target.name}についてはフロント側でも代理人経由でフォローを入れておきます。監督からも出場機会の明確化やポジション役割の調整を行っていただくことで、ロッカールームの不安定化を防げます。`,
        recommendations: [{
          category: 'squad',
          title: `フォロー推奨: ${target.name}`,
          detail: `満足度 ${Math.round(target.satisfaction ?? 65)} / 信頼度 ${Math.round(target.managerTrust ?? 65)} · 役割: ${target.squadRole}`,
          targetPlayerId: target.id,
          targetPlayerName: target.name
        }]
      };
    }
  }

  // Player - youth promotion
  if (id === 'fo_pl_youth_promotion') {
    const youngStars = squad
      .filter(p => p.age <= 22)
      .sort((a, b) => b.potential - a.potential || b.ovr - a.ovr)
      .slice(0, 3);
    return {
      reply: youngStars.length > 0
        ? `育成・スカウト評価では、${youngStars.map(p => `${p.name}(${p.position}/${p.age}歳/POT${p.potential})`).join('、')}が最も伸び代が高い有望株です。主戦以外の実戦投入はポジション適性成長にも好影響を与えます。`
        : '現在U22のトップ登録選手が少ないため、下部組織や移籍市場からの若手確保をご検討ください。',
      recommendations: youngStars.map(p => ({
        category: 'squad',
        title: `注目若手: ${p.name}`,
        detail: `${p.position} · ${p.age}歳 · OVR ${p.ovr} → POT ${p.potential}`,
        targetPlayerId: p.id,
        targetPlayerName: p.name
      }))
    };
  }

  // Player - rotation policy
  if (id === 'fo_pl_rotation_policy') {
    const tiredList = squad.filter(p => (p.fatigue ?? 0) >= 40).sort((a, b) => (b.fatigue ?? 0) - (a.fatigue ?? 0)).slice(0, 3);
    return {
      reply: tiredList.length > 0
        ? `疲労が蓄積している選手（${tiredList.map(t => `${t.name}:${Math.round(t.fatigue ?? 0)}%`).join('、')}）については、連戦中のターンオーバー起用をフロントとしても全面的に支持します。コンディション低下による長期離脱を防ぐことが目標達成への近道です。`
        : '現在大きな疲労蓄積は見られませんが、過密日程時の計画的なローテーションはクラブ方針として推奨しています。',
      recommendations: tiredList.map(t => ({
        category: 'squad',
        title: `休養推奨: ${t.name}`,
        detail: `${t.position} · 疲労 ${Math.round(t.fatigue ?? 0)}% · 残スタミナ ${Math.round(100 - (t.fatigue ?? 0))}%`,
        targetPlayerId: t.id,
        targetPlayerName: t.name
      }))
    };
  }

  // Performance
  if (id === 'fo_perf_season_review') {
    const conf = state.boardConfidence ?? 75;
    const wins = state.manager.wins || 0;
    const managed = state.manager.matchesManaged || 0;
    return {
      reply: `現在のボード信頼度は ${conf}%（通算 ${managed}戦 ${wins}勝 / 目標「${userClub?.target || '上位進出'}」）です。${
        conf >= 75
          ? '取締役会は監督の手腕を高く信頼しており、現行方針を全面的に支持しています。'
          : '直近の勝ち点積み上げが課題視されていますが、フロントとしては引き続きチーム補強・裏方支援で支える方針です。'
      }`,
      analysisSummary: `ボード信頼度 ${conf}% / 目標: ${userClub?.target || '未設定'}`
    };
  }

  if (id === 'fo_perf_tactical_alignment') {
    return {
      reply: `基本布陣（${ctx.formation}）に対する現スカッドの適合度を確認しました。現状の編成ポイント：${ctx.weaknessesSummary}。試合前分析画面の相手傾向と照らし合わせ、サブポジション適性の育成も活用してみてください。`,
      analysisSummary: `戦術適合分析（${ctx.formation}）`
    };
  }

  if (id === 'fo_perf_target_milestone') {
    const fanApp = state.fanApproval ?? 75;
    return {
      reply: `現在のサポーター支持率は ${fanApp}%、クラブ目標は「${userClub?.target || '上位進出'}」です。向こう4〜5試合で勝ち点率60%以上を維持できれば、ボード信頼・ファン期待値ともに安定圏をキープできる見通しです。`,
      analysisSummary: `サポーター支持率 ${fanApp}% / 目標「${userClub?.target || '上位進出'}」`
    };
  }

  // Club ops
  if (id === 'fo_ops_medical_recovery') {
    const tired = squad.filter(p => (p.fatigue ?? 0) >= 55).length;
    return {
      reply: `メディカル部門へリカバリーセッションの優先配分を指示しました。現在疲労蓄積（55%以上）の選手は${tired}名です。試合間のターンオーバーとトレーニング強度の調整を併せてご活用ください。`
    };
  }

  if (id === 'fo_ops_scouting_focus') {
    return {
      reply: `スカウト網の重点調査対象を現在の不足箇所（${ctx.weaknessesSummary}）に合わせて再調整しました。移籍市場タブでの最新レポートにも順次反映されます。`
    };
  }

  if (id === 'fo_ops_training_facility') {
    return {
      reply: `トレーニング設備および分析・育成環境の拡充要望を取締役会のアジェンダに登録しました。収益と予算バランスを見極めながら、段階的な設備投資（パフォーマンス分析・ユース育成連携）を進めてまいります。`
    };
  }

  // Trouble / Manager opinions
  if (id === 'fo_trb_absence_cover') {
    const absentees = squad.filter(
      p => p.injuryStatus === 'INJURED' || !!p.injury?.isInjured || (p.suspension?.isSuspended && (p.suspension.matchesRemaining || 0) > 0)
    );
    const replacements = squad
      .filter(p => p.injuryStatus !== 'INJURED' && !p.injury?.isInjured && !(p.suspension?.isSuspended && (p.suspension.matchesRemaining || 0) > 0) && p.squadStatus !== 'STARTING')
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 3);
    return {
      reply: `現在${absentees.length}名の離脱者が発生しております。戦術画面の「選手を変更」または「自動最適化」を使えば、出場可能な最適代替メンバー（${replacements.map(r => `${r.name}(${r.position}/OVR${r.ovr})`).join('、') || 'リザーブ陣'}）を即座に配置できます。`,
      recommendations: replacements.map(r => ({
        category: 'squad',
        title: `代替候補: ${r.name}`,
        detail: `${r.position} · OVR ${r.ovr} · 疲労 ${Math.round(r.fatigue ?? 0)}%`,
        targetPlayerId: r.id,
        targetPlayerName: r.name
      }))
    };
  }

  if (id === 'fo_trb_slump_crisis') {
    return {
      reply: `厳しい結果が続いておりますが、強化部・フロントも全面的にバックアップします。過密日程による疲労・負傷・戦術の噛み合わせを整理し、ホーム戦での堅実な勝ち点確保からリズムを取り戻しましょう。`
    };
  }

  if (id === 'fo_trb_manager_vision') {
    return {
      reply: `${state.manager.name}監督からの正式なご意見を受領いたしました。現場の視点をクラブ運営と中長期強化計画へ反映し、フロント・現場一体となって目標達成を目指します。`
    };
  }

  const warningRisk = squad.filter(p => (p.stats?.yellowCards || 0) >= 3).sort((a, b) => (b.stats?.yellowCards || 0) - (a.stats?.yellowCards || 0)).slice(0, 3);
  return {
    reply: warningRisk.length > 0
      ? `カード累積リスクがある選手は ${warningRisk.map(w => `${w.name}(黄${w.stats?.yellowCards})`).join('、')} です。次戦での出場停止回避に向け、プレー強度や交代タイミングにご留意ください。`
      : '現在、累積警告による出場停止直前の選手は見当たらず、チーム内の規律面は良好に保たれています。'
  };
}

export function sendFrontOfficeTemplateMessage(
  state: GameWorldState,
  option: FrontOfficeTemplateOption
): { updatedState: GameWorldState; replyMessage: FrontOfficeMessageRecord } {
  const withSp = ensureSmartphoneState(state);
  const sp = withSp.smartphone!;

  const userMsg: FrontOfficeMessageRecord = {
    id: `fo_u_${Date.now()}_${option.id}`,
    date: withSp.currentDate,
    sender: 'manager',
    text: option.promptText,
    category: option.category,
    templateId: option.id
  };

  const replyData = buildDeterministicTemplateResponse(withSp, option);

  const foMsg: FrontOfficeMessageRecord = {
    id: `fo_r_${Date.now() + 1}_${option.id}`,
    date: withSp.currentDate,
    sender: 'front_office',
    text: replyData.reply,
    category: option.category,
    templateId: option.id,
    analysisSummary: replyData.analysisSummary,
    recommendations: replyData.recommendations,
    proposedAction: replyData.proposedAction
  };

  const boardRoll = replyData.boardConfidenceDelta
    ? applyRollingMonthlyBoardDelta(
        withSp.boardConfidence ?? 75,
        Math.max(-3, Math.min(3, replyData.boardConfidenceDelta)),
        withSp.currentDate,
        withSp.boardConfidenceRollingLog || [],
        { singleStepMin: -3, singleStepMax: 3, monthlyCap: 10 }
      )
    : null;
  const nextConfidence = boardRoll ? boardRoll.newConfidence : withSp.boardConfidence;

  const updatedState: GameWorldState = {
    ...withSp,
    boardConfidence: nextConfidence,
    boardConfidenceRollingLog: boardRoll ? boardRoll.updatedRollingLog : withSp.boardConfidenceRollingLog,
    smartphone: {
      ...sp,
      frontOfficeThread: [...sp.frontOfficeThread, userMsg, foMsg].slice(-50)
    }
  };

  return { updatedState, replyMessage: foMsg };
}

export { applyFrontOfficeProposedAction };
