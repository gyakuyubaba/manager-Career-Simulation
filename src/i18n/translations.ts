export type Language = 'ja' | 'en' | 'es';

export interface Translations {
  // Navigation & General
  appTitle: string;
  season: string;
  date: string;
  nextDay: string;
  simulating: string;
  skipMenu: string;
  skipNextMatch: string;
  skipTransferOpen: string;
  skipDeadline: string;
  skip7Days: string;
  skipMonthEnd: string;
  resetGameData: string;
  resetConfirmTitle: string;
  resetConfirmBody: string;
  resetTypeConfirmPrompt: string;
  cancel: string;
  close: string;
  confirmReset: string;
  resetSuccess: string;
  
  // Tabs
  tabHome: string;
  tabTactics: string;
  tabTransfers: string;
  tabFixtures: string;
  tabClub: string;

  // Header & Info
  transferBudget: string;
  wageBudget: string;
  boardConfidence: string;
  fanApproval: string;
  transferDeadlineDays: string;
  daysRemaining: string;

  // Manager Creation
  createManagerTitle: string;
  createManagerSub: string;
  managerName: string;
  nationality: string;
  age: string;
  managerIcon: string;
  managerStyle: string;
  tacticalType: string;
  specialty: string;
  createManagerSubmit: string;

  // Club Offers
  clubOffersTitle: string;
  clubOffersSub: string;
  officialOffers: string;
  browseAllClubs: string;
  reRollOffers: string;
  searchClubs: string;
  stadium: string;
  capacity: string;
  contractOffer: string;
  contractYears: string;
  managerSalary: string;
  clubTarget: string;
  fanExpectation: string;
  boardStatement: string;
  signContract: string;

  // Tactics & Squad
  tacticsTitle: string;
  formation: string;
  lineupTab: string;
  instructionsTab: string;
  rolesTab: string;
  starters: string;
  substitutes: string;
  reserves: string;
  subInstruction: string;
  subButton: string;
  captain: string;
  penaltyTaker: string;
  freeKickTaker: string;
  cornerTaker: string;

  // Instructions
  attackingStyle: string;
  defensiveStyle: string;
  pressIntensity: string;
  defensiveLine: string;
  tempo: string;
  counterUrgency: string;

  // Fatigue & Condition
  fatigue: string;
  condition: string;
  fatigueFresh: string;
  fatigueLight: string;
  fatigueModerate: string;
  fatigueHigh: string;
  fatigueExhausted: string;
  condPink: string;
  condRed: string;
  condYellow: string;
  condCyan: string;
  condPurple: string;

  // Match Simulation
  matchDay: string;
  kickoff: string;
  halftime: string;
  secondHalf: string;
  fulltime: string;
  matchFinished: string;
  matchEvents: string;
  liveTimeline: string;
  coachAdvice: string;
  motm: string;
  proceedToPress: string;
  speed: string;
  speedNormal: string;
  speedFast: string;
  speedVeryFast: string;
  speedInstant: string;
  goal: string;
  assist: string;
  ownGoal: string;
  penalty: string;
  yellowCard: string;
  redCard: string;
  substitution: string;
  injury: string;
  varCheck: string;
  bigChance: string;
  save: string;
  shots: string;
  shotsOnTarget: string;
  possession: string;
  corners: string;
  fouls: string;
  passAccuracy: string;
  expectedGoals: string;

  // Transfers & Rivalry
  marketTitle: string;
  allPositions: string;
  searchPlayers: string;
  makeOffer: string;
  marketValue: string;
  wage: string;
  rivalClubWarning: string;
  rivalBadge: string;
  clubNegotiation: string;
  playerNegotiation: string;
  bidAmount: string;
  offerWage: string;
  signingBonus: string;
  squadRole: string;
  patience: string;
  submitBid: string;
  agreeTransfer: string;
  negotiationCollapsed: string;

  // Competitions
  standings: string;
  fixtures: string;
  rank: string;
  club: string;
  played: string;
  won: string;
  drawn: string;
  lost: string;
  goalsFor: string;
  goalsAgainst: string;
  goalDiff: string;
  points: string;
  form: string;
  champSpot: string;
  uclSpot: string;
  uelSpot: string;
  relegationSpot: string;

  // Settings & Languages
  settingsTitle: string;
  languageSelect: string;
  languageJa: string;
  languageEn: string;
  languageEs: string;

  // Extended Settings Categories (6 Categories)
  settingsTabTitle: string;
  settingsCatGame: string;
  settingsCatMatch: string;
  settingsCatCareer: string;
  settingsCatNotifications: string;
  settingsCatLanguage: string;
  settingsCatData: string;
  settingsSimSpeed: string;
  settingsConfirmDialogs: string;
  settingsShowNumericRatings: string;
  settingsAutoSave: string;
  settingsDefaultMatchSpeed: string;
  settingsDefaultAutoSub: string;
  settingsInstantSkipStopHT: string;
  settingsDetailedEvents: string;
  settingsAutoTacticalAdvice: string;
  settingsInjuryFrequency: string;
  settingsFatigueAccumulation: string;
  settingsFatigueRecovery: string;
  settingsTransferDifficulty: string;
  settingsAiTransferActivity: string;
  settingsPlayerGrowthRate: string;
  settingsMatchGoalRate: string;
  settingsManagerJobDifficulty: string;
  settingsNotifySns: string;
  settingsNotifyNews: string;
  settingsNotifyTransfers: string;
  settingsNotifyFrontOffice: string;
  settingsNotifyNationalTeam: string;
  settingsResetOnlyBtn: string;
  settingsResetOnlyConfirmTitle: string;
  settingsResetOnlyConfirmBody: string;
  settingsResetOnlyConfirmAction: string;
  settingsResetOnlySuccess: string;
  settingsSavedNotice: string;
  settingsCareerResetWarning: string;

  // Match UI & Controls
  matchTabFormations: string;
  matchTabSquadCondition: string;
  matchNavFormation: string;
  matchNavPlayersFatigue: string;
  matchNavEvents: string;
  matchNavStats: string;
  matchNavSubs: string;
  matchNavTactics: string;
  matchAutoSubLabel: string;
  matchModeTapSub: string;
  matchModeSwapPos: string;
  matchModeFreePos: string;
  matchOpponentAnalysisBtn: string;
  matchPause: string;
  matchResume: string;
  matchSimulateBtn: string;
  matchBackToPre: string;
  matchReturnCareer: string;

  // Opponent Analysis (6 Tactical Sections)
  oaTitle: string;
  oaSubtitle: string;
  oaSecBasicTactics: string;
  oaSecAttackAnalysis: string;
  oaSecDefenseAnalysis: string;
  oaSecInMatchShifts: string;
  oaSecSecondHalfSubs: string;
  oaSecWeaknessesCounters: string;
  oaDisclaimerPrediction: string;
  oaKeyAttackingZones: string;
  oaDefensiveWeakPoints: string;
  oaCounterMeasures: string;
  oaMatchupFocus: string;
  oaTrailingPlan: string;
  oaLeadingPlan: string;
  oaBalancedPlan: string;
  oaRecentFormLabel: string;

  // Stamina & Fatigue System
  staminaLabel: string;
  remainingStaminaLabel: string;
  naturalStaminaLabel: string;
  preMatchStaminaLabel: string;
  postMatchStaminaLabel: string;
  recoveryStateLabel: string;
  minutesPlayedLabel: string;

  // Front Office & Club Tabs
  clubTabBoardFinance: string;
  clubTabSettings: string;
  clubTabOverview: string;
  clubTabRecords: string;
  clubTabHistory: string;
  clubTabYouth: string;
  clubTabNational: string;
  frontOfficeTitle: string;
  frontOfficeReplyBtn: string;
  frontOfficeSendBtn: string;
  frontOfficeNoAutoWarning: string;

  // National Team & FIFA Rankings
  ntWorldRankingsTitle: string;
  ntColRank: string;
  ntColDelta: string;
  ntColCountry: string;
  ntColConfed: string;
  ntColPoints: string;
  ntColPointDelta: string;
  ntColWindowRecord: string;
  ntColLastUpdated: string;
  ntColPoolStatus: string;
  ntColStatus: string;
  ntColPrevRank: string;
  ntColPrevPoints: string;
  ntStatusOfficial: string;
  ntStatusProvisional: string;
  ntWindowUpdateNote: string;
  ntNationalTabLabel: string;

  // Common Labels
  onLabel: string;
  offLabel: string;
  lowLabel: string;
  normalLabel: string;
  highLabel: string;
  slowLabel: string;
  fastLabel: string;
  strictLabel: string;
  lenientLabel: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  ja: {
    appTitle: '2026/27:manager Career Simulation',
    season: '2026/27シーズン',
    date: '日付',
    nextDay: '次の日へ',
    simulating: 'シミュレーション中...',
    skipMenu: 'スマートスキップ',
    skipNextMatch: '次の試合まで進む',
    skipTransferOpen: '移籍市場開幕まで進む',
    skipDeadline: '移籍市場閉幕まで進む',
    skip7Days: '1週間進む（7日間）',
    skipMonthEnd: '月末まで進む',
    resetGameData: '🔄 ゲームデータを初期化',
    resetConfirmTitle: 'ゲームデータを初期化しますか？',
    resetConfirmBody: '現在の監督キャリア、試合結果、移籍履歴、選手状態、順位がすべて消去され、2026/27開始時の初期状態に完全リセットされます。実在選手やクラブの基本データは保持されます。',
    resetTypeConfirmPrompt: '確認のため「RESET」と入力してください：',
    cancel: 'キャンセル',
    close: '閉じる',
    confirmReset: '初期化を実行する',
    resetSuccess: '初期化が完了しました。新しいキャリアを開始します。',

    tabHome: 'ホーム',
    tabTactics: 'チーム編成',
    tabTransfers: '移籍市場',
    tabFixtures: '日程・順位',
    tabClub: 'クラブ・設定',

    transferBudget: '移籍予算',
    wageBudget: '週給予算',
    boardConfidence: '理事会信頼度',
    fanApproval: 'サポーター支持率',
    transferDeadlineDays: '移籍締切まで',
    daysRemaining: '日',

    createManagerTitle: 'オリジナル監督プロファイル作成',
    createManagerSub: '2026/27シーズン、世界最高峰の舞台に挑む指揮官の能力を設定してください',
    managerName: '監督名',
    nationality: '国籍',
    age: '年齢',
    managerIcon: '監督アイコン',
    managerStyle: '指導哲学・スタイル',
    tacticalType: '得意な戦術コンセプト',
    specialty: '特化スキル（得意分野）',
    createManagerSubmit: '監督登録を完了し、5クラブの就任オファーを見る',

    clubOffersTitle: '監督就任オファーの受諾・クラブ決定',
    clubOffersSub: '監督プロファイルと戦術哲学に高い関心を示すクラブからの正式就任打診です。',
    officialOffers: '★ 正式オファー（推薦5クラブ）',
    browseAllClubs: '🌍 全116クラブから自由に選択',
    reRollOffers: '🎲 別の5クラブを再抽選',
    searchClubs: 'クラブ名で検索...',
    stadium: '本拠地',
    capacity: '収容人数',
    contractOffer: '契約条件',
    contractYears: '契約期間: 3年 (2029年まで)',
    managerSalary: '提示監督年俸',
    clubTarget: 'クラブ目標',
    fanExpectation: 'ファンの期待',
    boardStatement: 'フロント・取締役会からのメッセージ',
    signContract: 'の監督就任契約にサインする',

    tacticsTitle: 'チーム編成・戦術司令塔',
    formation: 'フォーメーション',
    lineupTab: 'スタメン＆ベンチ',
    instructionsTab: '戦術指示',
    rolesTab: '役割・キッカー',
    starters: 'スターティングメンバー (11名)',
    substitutes: 'ベンチメンバー (交代枠)',
    reserves: 'リザーブ・登録枠外',
    subInstruction: '← 交代させたい選手をタップしてください',
    subButton: '交代',
    captain: '主将 (キャプテン)',
    penaltyTaker: 'PKキッカー',
    freeKickTaker: 'FKキッカー',
    cornerTaker: 'CKキッカー',

    attackingStyle: '攻撃スタイル',
    defensiveStyle: '守備スタイル',
    pressIntensity: 'プレス強度',
    defensiveLine: 'ディフェンスライン',
    tempo: '試合テンポ',
    counterUrgency: 'カウンター移行',

    fatigue: '疲労',
    condition: 'コンディション',
    fatigueFresh: 'フレッシュ',
    fatigueLight: '軽い疲労',
    fatigueModerate: '中程度の疲労',
    fatigueHigh: '疲労蓄積',
    fatigueExhausted: '限界・要休養',
    condPink: '絶好調 (+8%)',
    condRed: '好調 (+4%)',
    condYellow: '普通 (0%)',
    condCyan: '不調 (-4%)',
    condPurple: '絶不調 (-8%)',

    matchDay: 'マッチデイ',
    kickoff: 'キックオフ！試合開始',
    halftime: 'ハーフタイム',
    secondHalf: '後半開始',
    fulltime: '試合終了 (タイムアップ)',
    matchFinished: '試合終了',
    matchEvents: '試合イベントタイムライン',
    liveTimeline: 'リアルタイム経過ログ',
    coachAdvice: 'アシスタントコーチの分析',
    motm: 'MOM (マン・オブ・ザ・マッチ)',
    proceedToPress: '記者会見へ進む',
    speed: '速度',
    speedNormal: '標準 1x',
    speedFast: '速い 2x',
    speedVeryFast: '高速 4x',
    speedInstant: '即時スキップ',
    goal: 'ゴール！',
    assist: 'アシスト',
    ownGoal: 'オウンゴール',
    penalty: 'PKゴール',
    yellowCard: '警告 (イエローカード)',
    redCard: '退場 (レッドカード)',
    substitution: '選手交代',
    injury: '負傷発生',
    varCheck: 'VAR確認',
    bigChance: '決定機！',
    save: 'ファインセーブ！',
    shots: 'シュート数',
    shotsOnTarget: '枠内シュート',
    possession: 'ボール支配率',
    corners: 'コーナーキック',
    fouls: 'ファウル数',
    passAccuracy: 'パス成功率',
    expectedGoals: 'ゴール期待値 (xG)',

    marketTitle: '移籍市場・スカウティング',
    allPositions: '全ポジション',
    searchPlayers: '選手名で検索...',
    makeOffer: '獲得交渉を開始',
    marketValue: '市場価値',
    wage: '週給',
    rivalClubWarning: '【宿敵クラブ警告】ライバル関係にあるクラブとの交渉のため、移籍金・年俸の要求額が大幅に引き上げられています。',
    rivalBadge: '宿敵',
    clubNegotiation: 'クラブ間移籍金交渉',
    playerNegotiation: '選手個人契約交渉',
    bidAmount: '提示移籍金額',
    offerWage: '提示週給',
    signingBonus: '契約金 (ボーナス)',
    squadRole: 'チーム内役割',
    patience: 'クラブ忍耐度',
    submitBid: 'オファーを提示する',
    agreeTransfer: '契約合意・移籍完了！',
    negotiationCollapsed: '交渉決裂',

    standings: '順位表',
    fixtures: '対戦日程・結果',
    rank: '順位',
    club: 'クラブ',
    played: '試合',
    won: '勝',
    drawn: '分',
    lost: '敗',
    goalsFor: '得点',
    goalsAgainst: '失点',
    goalDiff: '得失差',
    points: '勝点',
    form: '直近',
    champSpot: 'リーグ優勝',
    uclSpot: '欧州CL本戦 / ACL本戦',
    uelSpot: '欧州EL出場圏',
    relegationSpot: '降格圏 (残留争い)',

    settingsTitle: 'ゲーム設定・キャリア管理',
    languageSelect: 'ゲーム内言語 (Language)',
    languageJa: '日本語 (Japanese)',
    languageEn: 'English (英語)',
    languageEs: 'Español (スペイン語)',

    settingsTabTitle: '設定',
    settingsCatGame: 'ゲーム設定',
    settingsCatMatch: '試合設定',
    settingsCatCareer: 'キャリア設定',
    settingsCatNotifications: '通知設定',
    settingsCatLanguage: '言語設定',
    settingsCatData: 'データ設定',
    settingsSimSpeed: '進行シミュレーション速度',
    settingsConfirmDialogs: '確認ダイアログ表示',
    settingsShowNumericRatings: '選手数値・能力値詳細表示',
    settingsAutoSave: '自動セーブ',
    settingsDefaultMatchSpeed: 'デフォルト試合進行速度',
    settingsDefaultAutoSub: 'デフォルト自動交代',
    settingsInstantSkipStopHT: '即時スキップ時のハーフタイム停止',
    settingsDetailedEvents: '詳細試合イベント表示',
    settingsAutoTacticalAdvice: '試合中の戦術提案表示',
    settingsInjuryFrequency: '負傷発生頻度',
    settingsFatigueAccumulation: '疲労蓄積速度',
    settingsFatigueRecovery: '疲労回復速度',
    settingsTransferDifficulty: '移籍難易度',
    settingsAiTransferActivity: 'AIクラブ補強活発度',
    settingsPlayerGrowthRate: '選手成長速度',
    settingsMatchGoalRate: '試合得点バランス',
    settingsManagerJobDifficulty: '解任・評価厳しさ',
    settingsNotifySns: 'SNS反応通知',
    settingsNotifyNews: 'ニュース通知',
    settingsNotifyTransfers: '移籍噂・成立通知',
    settingsNotifyFrontOffice: 'フロント連絡通知',
    settingsNotifyNationalTeam: '代表戦・招集通知',
    settingsResetOnlyBtn: '設定のみを初期値に戻す',
    settingsResetOnlyConfirmTitle: '設定のみを初期化しますか？',
    settingsResetOnlyConfirmBody: 'ゲーム・試合・キャリア・通知・言語の各設定を初期値に戻します。現在の監督キャリア・選手・試合結果・移籍履歴は一切消去されません。',
    settingsResetOnlyConfirmAction: '設定のみリセット',
    settingsResetOnlySuccess: '設定を初期値に戻しました（キャリアデータは保持されています）。',
    settingsSavedNotice: '設定を保存し即座に反映しました',
    settingsCareerResetWarning: '※ 下のボタンは全キャリアデータを消去します（設定リセットとは別操作です）',

    matchTabFormations: '両チームフォーメーション図',
    matchTabSquadCondition: 'メンバー表＆コンディション一覧',
    matchNavFormation: '陣形・交代',
    matchNavPlayersFatigue: '選手・疲労一覧',
    matchNavEvents: '試合イベント',
    matchNavStats: 'スタッツ',
    matchNavSubs: '交代履歴',
    matchNavTactics: 'ライブ戦術',
    matchAutoSubLabel: '自動交代',
    matchModeTapSub: 'タップ交代',
    matchModeSwapPos: 'ポジション入替',
    matchModeFreePos: '自由配置',
    matchOpponentAnalysisBtn: '対戦相手戦術分析',
    matchPause: '一時停止',
    matchResume: '再開',
    matchSimulateBtn: '試合開始 / キックオフ',
    matchBackToPre: '戦術準備へ戻る',
    matchReturnCareer: '結果確定してキャリアへ戻る',

    oaTitle: '対戦相手 戦術スカウティング分析',
    oaSubtitle: '直近試合とスカッド構成から算出した戦術傾向・対策レポート',
    oaSecBasicTactics: '① 基本戦術',
    oaSecAttackAnalysis: '② 攻撃分析',
    oaSecDefenseAnalysis: '③ 守備分析',
    oaSecInMatchShifts: '④ 試合中の戦術変更予測',
    oaSecSecondHalfSubs: '⑤ 後半の交代策予測',
    oaSecWeaknessesCounters: '⑥ 相手の弱点と攻略方法',
    oaDisclaimerPrediction: '※ 相手選手の疲労・警告・選手層に基づく戦術予測傾向であり、確定した出場選手や固定メンバーを示すものではありません。',
    oaKeyAttackingZones: '主要攻撃エリア',
    oaDefensiveWeakPoints: '守備上の弱点',
    oaCounterMeasures: '推奨対策',
    oaMatchupFocus: '注目マッチアップ・狙い所',
    oaTrailingPlan: 'ビハインド時の戦術変化',
    oaLeadingPlan: 'リード時の戦術変化',
    oaBalancedPlan: '接戦・膠着時の変化',
    oaRecentFormLabel: '直近戦績・勢い',

    staminaLabel: 'スタミナ',
    remainingStaminaLabel: '残スタミナ',
    naturalStaminaLabel: '基礎体力',
    preMatchStaminaLabel: '試合前',
    postMatchStaminaLabel: '試合後',
    recoveryStateLabel: '回復状態',
    minutesPlayedLabel: '出場時間',

    clubTabBoardFinance: 'クラブ経営 & 財務',
    clubTabSettings: '設定',
    clubTabOverview: 'クラブ概要',
    clubTabRecords: '歴代記録',
    clubTabHistory: 'シーズン履歴',
    clubTabYouth: 'ユース昇格',
    clubTabNational: '代表監督',
    frontOfficeTitle: 'フロント連絡・協議',
    frontOfficeReplyBtn: '選択肢から回答する',
    frontOfficeSendBtn: 'この方針で回答を送信',
    frontOfficeNoAutoWarning: '選択式の回答のみ送信されます（AI自動送信なし）',

    ntWorldRankingsTitle: 'FIFA 世界ランキング',
    ntColRank: '順位',
    ntColDelta: '変動',
    ntColCountry: '国・地域',
    ntColConfed: '連盟',
    ntColPoints: 'Pt',
    ntColPointDelta: 'Pt増減',
    ntColWindowRecord: '直近期間成績',
    ntColLastUpdated: '更新日',
    ntColPoolStatus: '収録状況',
    ntColStatus: '確定状態',
    ntColPrevRank: '前回順位',
    ntColPrevPoints: '前回Pt',
    ntStatusOfficial: '公式確定',
    ntStatusProvisional: '暫定反映',
    ntWindowUpdateNote: '※ 国際Aマッチ終了直後に暫定Ptが即時反映され、期間終了後に全試合分を公式確定します（順位が同じでもPtは試合結果に応じて増減します）。',
    ntNationalTabLabel: '代表監督',

    onLabel: 'ON',
    offLabel: 'OFF',
    lowLabel: '低',
    normalLabel: '標準',
    highLabel: '高',
    slowLabel: '遅め',
    fastLabel: '速め',
    strictLabel: '厳しい',
    lenientLabel: '緩め'
  },

  en: {
    appTitle: '2026/27:manager Career Simulation',
    season: '2026/27 Season',
    date: 'Date',
    nextDay: 'Next Day',
    simulating: 'Simulating...',
    skipMenu: 'Fast Forward',
    skipNextMatch: 'Until Next Match',
    skipTransferOpen: 'Until Transfer Window Opens',
    skipDeadline: 'Until Transfer Deadline',
    skip7Days: 'Advance 1 Week (7 Days)',
    skipMonthEnd: 'Until End of Month',
    resetGameData: '🔄 Reset Career Data',
    resetConfirmTitle: 'Reset All Career Data?',
    resetConfirmBody: 'This will erase all current manager career history, match results, transfers, player conditions, and standings, returning the world state to 2026/27 pre-season. Base database of real clubs and players will remain intact.',
    resetTypeConfirmPrompt: 'Type "RESET" to confirm:',
    cancel: 'Cancel',
    close: 'Close',
    confirmReset: 'Execute Reset',
    resetSuccess: 'Career data successfully reset. Starting a new career.',

    tabHome: 'Home',
    tabTactics: 'Tactics & Squad',
    tabTransfers: 'Transfers',
    tabFixtures: 'Fixtures & Tables',
    tabClub: 'Club & Settings',

    transferBudget: 'Transfer Budget',
    wageBudget: 'Wage Budget',
    boardConfidence: 'Board Confidence',
    fanApproval: 'Fan Approval',
    transferDeadlineDays: 'Transfer Window Closes in',
    daysRemaining: 'days',

    createManagerTitle: 'Create Manager Profile',
    createManagerSub: 'Configure your attributes to begin your journey across world football in the 2026/27 season.',
    managerName: 'Manager Name',
    nationality: 'Nationality',
    age: 'Age',
    managerIcon: 'Manager Avatar',
    managerStyle: 'Managerial Philosophy',
    tacticalType: 'Tactical Preference',
    specialty: 'Specialty Area',
    createManagerSubmit: 'Confirm Profile & View 5 Club Offers',

    clubOffersTitle: 'Official Managerial Proposals',
    clubOffersSub: 'Select your starting club from five distinct, balanced projects that match your profile.',
    officialOffers: '★ 5 Official Offers',
    browseAllClubs: '🌍 Browse All 116 Clubs',
    reRollOffers: '🎲 Re-roll 5 Random Offers',
    searchClubs: 'Search club...',
    stadium: 'Stadium',
    capacity: 'Capacity',
    contractOffer: 'Contract Offer',
    contractYears: 'Contract Duration: 3 Years (until 2029)',
    managerSalary: 'Offered Salary',
    clubTarget: 'Board Objective',
    fanExpectation: 'Supporter Expectations',
    boardStatement: 'Board of Directors Message',
    signContract: 'Sign Managerial Contract with',

    tacticsTitle: 'Tactical Board & Squad Selection',
    formation: 'Formation',
    lineupTab: 'Starting XI & Bench',
    instructionsTab: 'Tactical Instructions',
    rolesTab: 'Roles & Set Pieces',
    starters: 'Starting Lineup (11 Players)',
    substitutes: 'Substitutes',
    reserves: 'Reserves',
    subInstruction: '← Tap a player on the bench to substitute',
    subButton: 'Sub',
    captain: 'Team Captain',
    penaltyTaker: 'Penalty Taker',
    freeKickTaker: 'Free Kick Taker',
    cornerTaker: 'Corner Taker',

    attackingStyle: 'Attacking Style',
    defensiveStyle: 'Pressing Style',
    pressIntensity: 'Press Intensity',
    defensiveLine: 'Defensive Line',
    tempo: 'Match Tempo',
    counterUrgency: 'Transition / Counter',

    fatigue: 'Fatigue',
    condition: 'Condition',
    fatigueFresh: 'Fresh',
    fatigueLight: 'Light Fatigue',
    fatigueModerate: 'Moderate Fatigue',
    fatigueHigh: 'Fatigued',
    fatigueExhausted: 'Exhausted',
    condPink: 'Superb (+8%)',
    condRed: 'Good (+4%)',
    condYellow: 'Normal (0%)',
    condCyan: 'Poor (-4%)',
    condPurple: 'Terrible (-8%)',

    matchDay: 'Matchday',
    kickoff: 'Kickoff! Match Underway',
    halftime: 'Half Time',
    secondHalf: 'Second Half Begins',
    fulltime: 'Full Time',
    matchFinished: 'Match Finished',
    matchEvents: 'Match Events Timeline',
    liveTimeline: 'Live Match Log',
    coachAdvice: 'Assistant Coach Assessment',
    motm: 'Player of the Match (MOTM)',
    proceedToPress: 'Proceed to Press Conference',
    speed: 'Speed',
    speedNormal: 'Normal 1x',
    speedFast: 'Fast 2x',
    speedVeryFast: 'Very Fast 4x',
    speedInstant: 'Instant Skip',
    goal: 'GOAL!',
    assist: 'Assist',
    ownGoal: 'Own Goal',
    penalty: 'Penalty Goal',
    yellowCard: 'Yellow Card',
    redCard: 'Red Card',
    substitution: 'Substitution',
    injury: 'Injury Sustained',
    varCheck: 'VAR Check',
    bigChance: 'Big Chance!',
    save: 'Great Save!',
    shots: 'Total Shots',
    shotsOnTarget: 'Shots on Target',
    possession: 'Possession',
    corners: 'Corners',
    fouls: 'Fouls Committed',
    passAccuracy: 'Pass Accuracy',
    expectedGoals: 'Expected Goals (xG)',

    marketTitle: 'Transfer Market & Scouting',
    allPositions: 'All Positions',
    searchPlayers: 'Search player name...',
    makeOffer: 'Submit Transfer Bid',
    marketValue: 'Market Value',
    wage: 'Wage',
    rivalClubWarning: '【Rival Club Warning】Negotiating with a fierce rival! Transfer fee and wage expectations are substantially increased.',
    rivalBadge: 'RIVAL',
    clubNegotiation: 'Club-to-Club Fee Negotiation',
    playerNegotiation: 'Player Personal Terms',
    bidAmount: 'Offered Transfer Fee',
    offerWage: 'Offered Weekly Wage',
    signingBonus: 'Signing Bonus',
    squadRole: 'Squad Role',
    patience: 'Club Patience',
    submitBid: 'Send Official Bid',
    agreeTransfer: 'Agreement Reached & Transfer Finalized!',
    negotiationCollapsed: 'Negotiations Collapsed',

    standings: 'League Table',
    fixtures: 'Fixtures & Results',
    rank: 'Pos',
    club: 'Club',
    played: 'P',
    won: 'W',
    drawn: 'D',
    lost: 'L',
    goalsFor: 'GF',
    goalsAgainst: 'GA',
    goalDiff: 'GD',
    points: 'Pts',
    form: 'Form',
    champSpot: 'Champions',
    uclSpot: 'Champions League',
    uelSpot: 'Europa League',
    relegationSpot: 'Relegation Zone',

    settingsTitle: 'Game Settings & Career Control',
    languageSelect: 'In-Game Language',
    languageJa: '日本語 (Japanese)',
    languageEn: 'English',
    languageEs: 'Español (Spanish)',

    settingsTabTitle: 'Settings',
    settingsCatGame: 'Game Settings',
    settingsCatMatch: 'Match Settings',
    settingsCatCareer: 'Career Settings',
    settingsCatNotifications: 'Notifications',
    settingsCatLanguage: 'Language',
    settingsCatData: 'Data & Saves',
    settingsSimSpeed: 'Calendar Simulation Speed',
    settingsConfirmDialogs: 'Confirmation Dialogs',
    settingsShowNumericRatings: 'Detailed Numeric Ratings',
    settingsAutoSave: 'Auto-Save',
    settingsDefaultMatchSpeed: 'Default Match Speed',
    settingsDefaultAutoSub: 'Default Auto-Substitution',
    settingsInstantSkipStopHT: 'Pause at Halftime on Instant Skip',
    settingsDetailedEvents: 'Detailed Match Commentary',
    settingsAutoTacticalAdvice: 'In-Match Tactical Advice',
    settingsInjuryFrequency: 'Injury Frequency',
    settingsFatigueAccumulation: 'Fatigue Accumulation Rate',
    settingsFatigueRecovery: 'Fatigue Recovery Rate',
    settingsTransferDifficulty: 'Transfer Negotiation Difficulty',
    settingsAiTransferActivity: 'AI Transfer Market Activity',
    settingsPlayerGrowthRate: 'Player Development Speed',
    settingsMatchGoalRate: 'Match Scoring Balance',
    settingsManagerJobDifficulty: 'Board & Job Security Strictness',
    settingsNotifySns: 'Fan Social Feed Alerts',
    settingsNotifyNews: 'News Bulletins',
    settingsNotifyTransfers: 'Transfer Rumor & Deal Alerts',
    settingsNotifyFrontOffice: 'Board & Front Office Messages',
    settingsNotifyNationalTeam: 'National Team Call-Up & Match Alerts',
    settingsResetOnlyBtn: 'Reset Settings to Default',
    settingsResetOnlyConfirmTitle: 'Reset Settings Only?',
    settingsResetOnlyConfirmBody: 'Resets Game, Match, Career, Notification, and Language preferences back to defaults. Your active career progress, players, fixtures, and transfers will remain untouched.',
    settingsResetOnlyConfirmAction: 'Reset Settings Only',
    settingsResetOnlySuccess: 'Settings restored to defaults (career save data preserved).',
    settingsSavedNotice: 'Settings saved and applied immediately',
    settingsCareerResetWarning: 'Warning: The button below erases all career save data (separate from resetting settings).',

    matchTabFormations: 'Both Formations',
    matchTabSquadCondition: 'Lineups & Condition',
    matchNavFormation: 'Formation',
    matchNavPlayersFatigue: 'Players & Fatigue',
    matchNavEvents: 'Match Events',
    matchNavStats: 'Match Stats',
    matchNavSubs: 'Substitutions',
    matchNavTactics: 'Live Tactics',
    matchAutoSubLabel: 'Auto-Sub',
    matchModeTapSub: 'Tap Sub',
    matchModeSwapPos: 'Swap Pos',
    matchModeFreePos: 'Free Move',
    matchOpponentAnalysisBtn: 'Opponent Analysis',
    matchPause: 'Pause',
    matchResume: 'Resume',
    matchSimulateBtn: 'Kick Off Match',
    matchBackToPre: 'Back to Preparation',
    matchReturnCareer: 'Confirm & Return to Career',

    oaTitle: 'Opponent Tactical Scouting Report',
    oaSubtitle: 'Tactical profile and counter-plan based on recent matches & squad structure',
    oaSecBasicTactics: '1. Basic Tactics',
    oaSecAttackAnalysis: '2. Attacking Analysis',
    oaSecDefenseAnalysis: '3. Defensive Analysis',
    oaSecInMatchShifts: '4. In-Match Tactical Shifts',
    oaSecSecondHalfSubs: '5. Second-Half Substitution Tendencies',
    oaSecWeaknessesCounters: '6. Weaknesses & Counter-Tactics',
    oaDisclaimerPrediction: 'Note: Second-half substitution tendencies reflect tactical scenarios (fatigue, bookings, bench depth), not guaranteed player selections.',
    oaKeyAttackingZones: 'Key Attacking Zones',
    oaDefensiveWeakPoints: 'Defensive Vulnerabilities',
    oaCounterMeasures: 'Recommended Counter-Plan',
    oaMatchupFocus: 'Key Tactical Focus',
    oaTrailingPlan: 'When Trailing',
    oaLeadingPlan: 'When Leading',
    oaBalancedPlan: 'When Level / Tight',
    oaRecentFormLabel: 'Recent Form & Momentum',

    staminaLabel: 'Stamina',
    remainingStaminaLabel: 'Rem. Stamina',
    naturalStaminaLabel: 'Base Stamina',
    preMatchStaminaLabel: 'Pre-Match',
    postMatchStaminaLabel: 'Post-Match',
    recoveryStateLabel: 'Recovery State',
    minutesPlayedLabel: 'Minutes Played',

    clubTabBoardFinance: 'Club & Finance',
    clubTabSettings: 'Settings',
    clubTabOverview: 'Club Profile',
    clubTabRecords: 'Club Records',
    clubTabHistory: 'Season History',
    clubTabYouth: 'Youth Academy',
    clubTabNational: 'National Team',
    frontOfficeTitle: 'Front Office Communications',
    frontOfficeReplyBtn: 'Reply via Choice Templates',
    frontOfficeSendBtn: 'Send Selected Response',
    frontOfficeNoAutoWarning: 'Strict choice-based reply only (no AI auto-send)',

    ntWorldRankingsTitle: 'FIFA World Rankings',
    ntColRank: 'Rank',
    ntColDelta: 'Move',
    ntColCountry: 'Nation',
    ntColConfed: 'Confed',
    ntColPoints: 'Pts',
    ntColPointDelta: 'Pt Δ',
    ntColWindowRecord: 'Window Record',
    ntColLastUpdated: 'Updated',
    ntColPoolStatus: 'Pool',
    ntColStatus: 'Status',
    ntColPrevRank: 'Prev Rank',
    ntColPrevPoints: 'Prev Pts',
    ntStatusOfficial: 'Official',
    ntStatusProvisional: 'Provisional',
    ntWindowUpdateNote: 'Provisional points update immediately after each official A-match and are confirmed at the close of each International Window (points can change even if rank remains unchanged).',
    ntNationalTabLabel: 'National Team',

    onLabel: 'ON',
    offLabel: 'OFF',
    lowLabel: 'Low',
    normalLabel: 'Normal',
    highLabel: 'High',
    slowLabel: 'Slow',
    fastLabel: 'Fast',
    strictLabel: 'Strict',
    lenientLabel: 'Lenient'
  },

  es: {
    appTitle: '2026/27:manager Career Simulation',
    season: 'Temporada 2026/27',
    date: 'Fecha',
    nextDay: 'Siguiente día',
    simulating: 'Simulando...',
    skipMenu: 'Avance rápido',
    skipNextMatch: 'Hasta el próximo partido',
    skipTransferOpen: 'Hasta apertura de mercado',
    skipDeadline: 'Hasta cierre de mercado',
    skip7Days: 'Avanzar 1 semana (7 días)',
    skipMonthEnd: 'Hasta final de mes',
    resetGameData: '🔄 Reiniciar datos del juego',
    resetConfirmTitle: '¿Reiniciar todos los datos?',
    resetConfirmBody: 'Se eliminarán la carrera del entrenador, resultados de partidos, fichajes, estados de jugadores y clasificaciones. Se restablecerá el estado al inicio de la temporada 2026/27. La base de datos de clubes y jugadores reales se mantendrá intacta.',
    resetTypeConfirmPrompt: 'Escribe "RESET" para confirmar:',
    cancel: 'Cancelar',
    close: 'Cerrar',
    confirmReset: 'Confirmar reinicio',
    resetSuccess: 'Datos reiniciados con éxito. Comenzando nueva carrera.',

    tabHome: 'Inicio',
    tabTactics: 'Táctica y Plantilla',
    tabTransfers: 'Fichajes',
    tabFixtures: 'Partidos y Tabla',
    tabClub: 'Club y Ajustes',

    transferBudget: 'Presupuesto de fichajes',
    wageBudget: 'Presupuesto salarial',
    boardConfidence: 'Confianza directiva',
    fanApproval: 'Aprobación de la afición',
    transferDeadlineDays: 'Cierre de mercado en',
    daysRemaining: 'días',

    createManagerTitle: 'Crear Perfil de Entrenador',
    createManagerSub: 'Configura tus atributos para iniciar tu carrera en la élite del fútbol mundial en la temporada 2026/27.',
    managerName: 'Nombre del entrenador',
    nationality: 'Nacionalidad',
    age: 'Edad',
    managerIcon: 'Avatar',
    managerStyle: 'Filosofía de gestión',
    tacticalType: 'Preferencia táctica',
    specialty: 'Especialidad',
    createManagerSubmit: 'Confirmar perfil y ver ofertas de 5 clubes',

    clubOffersTitle: 'Ofertas Oficiales de Clubes',
    clubOffersSub: 'Elige tu club de inicio entre cinco proyectos equilibrados según tu perfil táctico.',
    officialOffers: '★ 5 Ofertas Oficiales',
    browseAllClubs: '🌍 Explorar los 116 Clubes',
    reRollOffers: '🎲 Sortear 5 ofertas distintas',
    searchClubs: 'Buscar club...',
    stadium: 'Estadio',
    capacity: 'Capacidad',
    contractOffer: 'Oferta de contrato',
    contractYears: 'Duración: 3 Años (hasta 2029)',
    managerSalary: 'Salario propuesto',
    clubTarget: 'Objetivo de la directiva',
    fanExpectation: 'Expectativas de la afición',
    boardStatement: 'Mensaje de la directiva',
    signContract: 'Firmar contrato de entrenador con',

    tacticsTitle: 'Pizarra Táctica y Plantilla',
    formation: 'Alineación',
    lineupTab: 'Once Titular y Suplentes',
    instructionsTab: 'Instrucciones Tácticas',
    rolesTab: 'Roles y Balón Parado',
    starters: 'Once Titular (11 Jugadores)',
    substitutes: 'Banquillo',
    reserves: 'Reservas',
    subInstruction: '← Toca a un jugador del banquillo para sustituir',
    subButton: 'Cambio',
    captain: 'Capitán del equipo',
    penaltyTaker: 'Lanzador de penaltis',
    freeKickTaker: 'Tiros libres',
    cornerTaker: 'Lanzador de córners',

    attackingStyle: 'Estilo de ataque',
    defensiveStyle: 'Estilo de presión',
    pressIntensity: 'Intensidad de presión',
    defensiveLine: 'Línea defensiva',
    tempo: 'Ritmo de juego',
    counterUrgency: 'Transición / Contraataque',

    fatigue: 'Fatiga',
    condition: 'Forma física',
    fatigueFresh: 'Fresco',
    fatigueLight: 'Fatiga leve',
    fatigueModerate: 'Moderada',
    fatigueHigh: 'Fatiga alta',
    fatigueExhausted: 'Agotado',
    condPink: 'Excelente (+8%)',
    condRed: 'Buena (+4%)',
    condYellow: 'Normal (0%)',
    condCyan: 'Baja (-4%)',
    condPurple: 'Muy baja (-8%)',

    matchDay: 'Jornada de Partido',
    kickoff: '¡Comienza el partido!',
    halftime: 'Descanso',
    secondHalf: 'Comienza la segunda parte',
    fulltime: 'Final del partido',
    matchFinished: 'Partido Finalizado',
    matchEvents: 'Cronología de Eventos',
    liveTimeline: 'Registro en Vivo',
    coachAdvice: 'Análisis del segundo entrenador',
    motm: 'Jugador del Partido (MVP)',
    proceedToPress: 'Ir a Rueda de Prensa',
    speed: 'Velocidad',
    speedNormal: 'Normal 1x',
    speedFast: 'Rápido 2x',
    speedVeryFast: 'Muy Rápido 4x',
    speedInstant: 'Salto directo',
    goal: '¡GOL!',
    assist: 'Asistencia',
    ownGoal: 'Gol en propia puerta',
    penalty: 'Gol de penalti',
    yellowCard: 'Tarjeta Amarilla',
    redCard: 'Tarjeta Roja',
    substitution: 'Sustitución',
    injury: 'Lesión',
    varCheck: 'Revisión del VAR',
    bigChance: '¡Ocasión clara!',
    save: '¡Paradón!',
    shots: 'Tiros totales',
    shotsOnTarget: 'Tiros a puerta',
    possession: 'Posesión',
    corners: 'Córners',
    fouls: 'Faltas cometidas',
    passAccuracy: 'Precisión de pase',
    expectedGoals: 'Goles esperados (xG)',

    marketTitle: 'Mercado de Fichajes y Ojeo',
    allPositions: 'Todas las posiciones',
    searchPlayers: 'Buscar jugador...',
    makeOffer: 'Iniciar negociación',
    marketValue: 'Valor de mercado',
    wage: 'Salario',
    rivalClubWarning: '【Aviso de Rivalidad】¡Negociando con un máximo rival! El precio de traspaso y el sueldo exigido son considerablemente más altos.',
    rivalBadge: 'RIVAL',
    clubNegotiation: 'Negociación entre clubes',
    playerNegotiation: 'Condiciones del jugador',
    bidAmount: 'Oferta de traspaso',
    offerWage: 'Salario semanal ofrecido',
    signingBonus: 'Prima de fichaje',
    squadRole: 'Rol en el equipo',
    patience: 'Paciencia del club',
    submitBid: 'Enviar oferta oficial',
    agreeTransfer: '¡Acuerdo alcanzado y fichaje completado!',
    negotiationCollapsed: 'Negociación rota',

    standings: 'Clasificación',
    fixtures: 'Calendario y Resultados',
    rank: 'Pos',
    club: 'Club',
    played: 'PJ',
    won: 'PG',
    drawn: 'PE',
    lost: 'PP',
    goalsFor: 'GF',
    goalsAgainst: 'GC',
    goalDiff: 'DG',
    points: 'Pts',
    form: 'Racha',
    champSpot: 'Campeón',
    uclSpot: 'Liga de Campeones',
    uelSpot: 'Liga Europa',
    relegationSpot: 'Zona de descenso',

    settingsTitle: 'Gestión de Carrera e Idioma',
    languageSelect: 'Idioma del juego',
    languageJa: '日本語 (Japonés)',
    languageEn: 'English (Inglés)',
    languageEs: 'Español',

    settingsTabTitle: 'Ajustes',
    settingsCatGame: 'Juego',
    settingsCatMatch: 'Partido',
    settingsCatCareer: 'Carrera',
    settingsCatNotifications: 'Notificaciones',
    settingsCatLanguage: 'Idioma',
    settingsCatData: 'Datos y Guardado',
    settingsSimSpeed: 'Velocidad de simulación',
    settingsConfirmDialogs: 'Diálogos de confirmación',
    settingsShowNumericRatings: 'Mostrar valoraciones numéricas',
    settingsAutoSave: 'Autoguardado',
    settingsDefaultMatchSpeed: 'Velocidad predeterminada del partido',
    settingsDefaultAutoSub: 'Cambios automáticos predeterminados',
    settingsInstantSkipStopHT: 'Pausa al descanso en salto directo',
    settingsDetailedEvents: 'Eventos detallados del partido',
    settingsAutoTacticalAdvice: 'Consejos tácticos en vivo',
    settingsInjuryFrequency: 'Frecuencia de lesiones',
    settingsFatigueAccumulation: 'Acumulación de fatiga',
    settingsFatigueRecovery: 'Recuperación de fatiga',
    settingsTransferDifficulty: 'Dificultad de fichajes',
    settingsAiTransferActivity: 'Actividad de fichajes IA',
    settingsPlayerGrowthRate: 'Velocidad de progresión',
    settingsMatchGoalRate: 'Balance goleador',
    settingsManagerJobDifficulty: 'Exigencia de la directiva',
    settingsNotifySns: 'Alertas de redes sociales',
    settingsNotifyNews: 'Alertas de noticias',
    settingsNotifyTransfers: 'Alertas de rumores y fichajes',
    settingsNotifyFrontOffice: 'Mensajes de la directiva',
    settingsNotifyNationalTeam: 'Alertas de selección nacional',
    settingsResetOnlyBtn: 'Restablecer solo ajustes',
    settingsResetOnlyConfirmTitle: '¿Restablecer solo los ajustes?',
    settingsResetOnlyConfirmBody: 'Restablece las preferencias de juego, partido, carrera, notificaciones e idioma sin borrar tu progreso profesional.',
    settingsResetOnlyConfirmAction: 'Restablecer ajustes',
    settingsResetOnlySuccess: 'Ajustes restablecidos correctamente.',
    settingsSavedNotice: 'Ajustes guardados y aplicados',
    settingsCareerResetWarning: 'Aviso: El botón inferior borra todos los datos de la carrera.',

    matchTabFormations: 'Alineaciones',
    matchTabSquadCondition: 'Plantilla y Estado',
    matchNavFormation: 'Formación',
    matchNavPlayersFatigue: 'Jugadores y Fatiga',
    matchNavEvents: 'Eventos',
    matchNavStats: 'Estadísticas',
    matchNavSubs: 'Cambios',
    matchNavTactics: 'Táctica en Vivo',
    matchAutoSubLabel: 'Auto-Cambio',
    matchModeTapSub: 'Cambio táctil',
    matchModeSwapPos: 'Intercambiar',
    matchModeFreePos: 'Posición libre',
    matchOpponentAnalysisBtn: 'Análisis Rival',
    matchPause: 'Pausa',
    matchResume: 'Reanudar',
    matchSimulateBtn: 'Iniciar Partido',
    matchBackToPre: 'Volver a preparación',
    matchReturnCareer: 'Confirmar y volver',

    oaTitle: 'Informe Táctico del Rival',
    oaSubtitle: 'Análisis táctico basado en partidos recientes y plantilla',
    oaSecBasicTactics: '1. Táctica Base',
    oaSecAttackAnalysis: '2. Análisis Ofensivo',
    oaSecDefenseAnalysis: '3. Análisis Defensivo',
    oaSecInMatchShifts: '4. Ajustes Tácticos en Partido',
    oaSecSecondHalfSubs: '5. Tendencias de Cambios en 2ª Parte',
    oaSecWeaknessesCounters: '6. Debilidades y Contramedidas',
    oaDisclaimerPrediction: 'Nota: Tendencias tácticas previstas según fatiga, tarjetas y banquillo.',
    oaKeyAttackingZones: 'Zonas ofensivas clave',
    oaDefensiveWeakPoints: 'Puntos débiles defensivos',
    oaCounterMeasures: 'Plan recomendado',
    oaMatchupFocus: 'Foco del partido',
    oaTrailingPlan: 'Si va perdiendo',
    oaLeadingPlan: 'Si va ganando',
    oaBalancedPlan: 'Con empate',
    oaRecentFormLabel: 'Forma reciente',

    staminaLabel: 'Resistencia',
    remainingStaminaLabel: 'Resistencia rest.',
    naturalStaminaLabel: 'Resistencia base',
    preMatchStaminaLabel: 'Pre-partido',
    postMatchStaminaLabel: 'Post-partido',
    recoveryStateLabel: 'Estado recuperación',
    minutesPlayedLabel: 'Minutos jugados',

    clubTabBoardFinance: 'Directiva y Finanzas',
    clubTabSettings: 'Ajustes',
    clubTabOverview: 'Resumen del Club',
    clubTabRecords: 'Récords',
    clubTabHistory: 'Historial',
    clubTabYouth: 'Cantera',
    clubTabNational: 'Selección',
    frontOfficeTitle: 'Comunicación con Directiva',
    frontOfficeReplyBtn: 'Responder con plantilla',
    frontOfficeSendBtn: 'Enviar respuesta',
    frontOfficeNoAutoWarning: 'Solo respuestas seleccionadas manualmente',

    ntWorldRankingsTitle: 'Ranking Mundial FIFA',
    ntColRank: 'Pos',
    ntColDelta: 'Var',
    ntColCountry: 'País',
    ntColConfed: 'Confed',
    ntColPoints: 'Pts',
    ntColPointDelta: 'Δ Pts',
    ntColWindowRecord: 'Ventana',
    ntColLastUpdated: 'Actualizado',
    ntColPoolStatus: 'Plantilla',
    ntColStatus: 'Estado',
    ntColPrevRank: 'Pos. Ant.',
    ntColPrevPoints: 'Pts Ant.',
    ntStatusOfficial: 'Oficial',
    ntStatusProvisional: 'Provisional',
    ntWindowUpdateNote: 'Los puntos provisionales se actualizan tras cada partido oficial y se confirman al cierre de la ventana FIFA (los puntos pueden variar aunque no cambie el puesto).',
    ntNationalTabLabel: 'Selección',

    onLabel: 'ON',
    offLabel: 'OFF',
    lowLabel: 'Baja',
    normalLabel: 'Normal',
    highLabel: 'Alta',
    slowLabel: 'Lento',
    fastLabel: 'Rápido',
    strictLabel: 'Estricto',
    lenientLabel: 'Flexible'
  }
};

export function localizeRecoveryState(stateLabel: string | undefined, lang: Language): string {
  if (lang === 'ja') return stateLabel || 'フレッシュ';
  if (lang === 'es') {
    if (stateLabel === '限界・要休養') return 'Agotado';
    if (stateLabel === '疲労蓄積') return 'Fatiga alta';
    if (stateLabel === '中程度の疲労') return 'Fatiga moderada';
    if (stateLabel === '軽い疲労') return 'Fatiga leve';
    return 'Fresco';
  }
  if (stateLabel === '限界・要休養') return 'Exhausted (Rest Needed)';
  if (stateLabel === '疲労蓄積') return 'Fatigued';
  if (stateLabel === '中程度の疲労') return 'Moderate Fatigue';
  if (stateLabel === '軽い疲労') return 'Light Fatigue';
  return 'Fresh';
}

export function localizeFrontOfficeCategory(id: string, jaTitle: string, lang: Language): string {
  if (lang === 'ja') return jaTitle;
  const esMap: Record<string, string> = {
    transfer: '1. Política de Fichajes',
    finance: '2. Ventas y Finanzas',
    player: '3. Plantilla y Selecciones',
    performance: '4. Resultados y Objetivos',
    club_ops: '5. Instalaciones y Club',
    trouble: '6. Opinión y Situaciones'
  };
  const enMap: Record<string, string> = {
    transfer: '1. Transfer Policy & Recruitment',
    finance: '2. Player Sales & Finances',
    player: '3. Team Policy & Selection',
    performance: '4. Results & Objectives',
    club_ops: '5. Club Facilities & Operations',
    trouble: '6. Manager Opinion & Response'
  };
  if (lang === 'es') return esMap[id] || enMap[id] || jaTitle;
  return enMap[id] || jaTitle;
}

const LANG_KEY = 'fm26_app_language';
let memoryLanguage: Language = 'ja';

export function getSavedLanguage(): Language {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'en' || saved === 'es' || saved === 'ja') {
        return saved;
      }
    }
  } catch (e) {
    // Ignore
  }
  return memoryLanguage;
}

export function saveLanguage(lang: Language): void {
  memoryLanguage = lang;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LANG_KEY, lang);
    }
  } catch (e) {
    // Ignore
  }
}
