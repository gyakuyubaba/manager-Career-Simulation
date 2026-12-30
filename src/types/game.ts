export type Position = 
  | 'GK' 
  | 'CB' | 'LB' | 'RB' | 'LWB' | 'RWB'
  | 'CDM' | 'CM' | 'CAM' | 'LM' | 'RM'
  | 'LW' | 'RW' | 'CF' | 'ST';

export type PlayerCondition = 'pink' | 'red' | 'yellow' | 'cyan' | 'purple';
// pink: 絶好調 (+8%), red: 好調 (+4%), yellow: 普通 (0%), cyan: 不調 (-4%), purple: 絶不調 (-8%)

export type PlayerPersonality = 
  | 'プロフェッショナル' // 高い練習意欲、文句が少ない
  | '野心的' // ビッグクラブ移籍やタイトルを熱望
  | '冷静沈着' // プレッシャーに強い
  | 'リーダー気質' // チーム結束力を高める
  | '出場機会重視' // 出番が減るとすぐ不満
  | '給与重視' // 契約更新で好条件を要求
  | 'タイトル至上主義' // 優勝を渇望
  | '努力家'
  | 'クラブ愛' // 忠誠心が高く移籍しにくい;

export type PlayStyle = 
  | 'ゴールゲッター'
  | 'シャドーストライカー'
  | 'ラインブレイカー'
  | 'バランス型'
  | 'チャンスメイカー'
  | '俊足ドリブラー'
  | 'スピードスター'
  | 'ターゲットマン'
  | 'ボックストゥボックス'
  | 'アンカー'
  | 'ハードタックラー'
  | 'ボール運べるCB'
  | '攻撃的SB'
  | '守備的SB'
  | '守備的GK'
  | 'ビルドアップ型GK'
  | 'ショットストッパー';

export type ManagerStyle = 
  | '戦術至上主義' 
  | '戦術家'
  | '情熱型モチベーター' 
  | '名伯楽（若手育成）' 
  | '厳格なディシプリン' 
  | '現実主義（結果重視）';

export type TacticalType = 
  | 'ゲーゲンプレス' 
  | 'ティキタカ（ポゼッション）' 
  | 'ポゼッション主導'
  | '堅守速攻（カウンター）' 
  | 'ダイレクト・カウンター'
  | 'ハイブリッドプレッシング' 
  | '5バック低重心守備' 
  | 'トータルフットボール';

export type ManagerSpecialty = 
  | '攻撃戦術' 
  | '守備構築' 
  | '若手育成' 
  | '選手マネジメント' 
  | '移籍交渉';

export type ManagerPersonality = 'calm' | 'passionate' | 'sharp' | 'humorous';
export type ManagerMediaApproach = 'polite' | 'bold' | 'reserved';
export type ManagerTransferPolicy = 'youth' | 'ready' | 'balanced';
export type ManagerPlayingCareer = 'unknown' | 'domestic_league' | 'euro_big_club' | 'national_star';
export type ManagerLicenseLevel = 'B' | 'A' | 'S' | 'Pro';
export type ManagerAmbition = 'title' | 'stability' | 'project';
export type ManagerRivalryIntensity = 'low' | 'normal' | 'fierce';

export interface ManagerTacticalSliders {
  defensiveLine: number;
  pressIntensity: number;
  buildUp: number;
  attackingWidth: number;
  tempo: number;
}

export interface ManagerProfile {
  name: string;
  nationality: string;
  age: number;
  avatar: string;
  style: ManagerStyle;
  tacticalType: TacticalType;
  specialty: ManagerSpecialty;
  reputation: number; // 1 - 100
  careerTrophies: number;
  matchesManaged: number;
  wins: number;
  draws: number;
  losses: number;
  nationalTeamOfferAvailable?: boolean;
  careerStartDate?: string;
  managerAppointmentDate?: string;
  records?: {
    winStreakBest?: number;
    unbeatenStreakBest?: number;
  };
  // Deep profile fields (optional for backwards compatibility with existing saves)
  hometown?: string;
  playingPosition?: 'GK' | 'DF' | 'MF' | 'FW';
  playingCareer?: ManagerPlayingCareer;
  license?: ManagerLicenseLevel;
  languages?: string[];
  personality?: ManagerPersonality;
  mediaApproach?: ManagerMediaApproach;
  youthTrust?: number; // 0 - 100
  transferPolicy?: ManagerTransferPolicy;
  preferredContractYears?: 1 | 2 | 3;
  personalAmbition?: ManagerAmbition;
  rivalryIntensity?: ManagerRivalryIntensity;
  preferredFormation?: string;
  tacticalSliders?: ManagerTacticalSliders;
  avatar3d?: {
    headWidth?: number;      // 0.88 - 1.14
    headHeight?: number;     // 0.90 - 1.12
    jawSharpness?: number;   // 0 - 1
    noseSize?: number;       // 0.75 - 1.3
    browHeight?: number;     // -1 - 1
    browAngle?: number;      // -1 - 1
    shoulderWidth?: number;  // 0.88 - 1.18
    hairVolume?: number;     // 0.8 - 1.35
    beardLength?: number;    // 0.5 - 1.6
    skinShine?: number;      // 0 - 1
    pose?: 'standing' | 'arms_crossed' | 'pointing';
    lighting?: 'studio' | 'stadium' | 'press';
  };
  avatarSnapshot?: string;
}

export interface PlayerRelationship {
  targetPlayerId: string;
  relation: '盟友' | '良好' | '普通' | 'ライバル' | '不仲';
}

export interface PlayerStats {
  appearances: number;
  starts: number;
  subAppearances?: number;
  minutes: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  yellowCards: number;
  redCards: number;
  avgRating: number;
  highestRating?: number;
  lowestRating?: number;
  motmAwards?: number;
  saves?: number;
  goalsConceded?: number;
}

export type MatchCompetitionType = 
  | 'preseason' 
  | 'league' 
  | 'domestic_cup' 
  | 'continental_competition' 
  | 'international';

export interface GoalDetail {
  minute: number;
  scorerId: string;
  scorerName: string;
  assistId?: string;
  assistName?: string;
  attackOrigin: 'counter' | 'possession' | 'flank_break' | 'set_piece' | 'high_press' | 'long_ball' | 'penalty' | 'own_goal';
  passType: 'through_ball' | 'cross' | 'cutback' | 'short_pass' | 'lob' | 'direct' | 'none';
  dribbleType: 'cut_inside' | 'burst_speed' | 'one_on_one' | 'feint' | 'none';
  shotType: 'volley' | 'header' | 'placed_shot' | 'power_drive' | 'chip' | 'curler' | 'tap_in' | 'penalty_kick' | 'own_goal_deflection';
  shotLocation: 'penalty_area_central' | 'penalty_area_left' | 'penalty_area_right' | 'box_edge' | 'six_yard_box' | 'long_range';
  shotFoot?: '右足' | '左足' | '頭' | '胸・その他';
  narrative: string;
}

export interface SeasonStatsHistory {
  seasonId: string;
  seasonName: string; // e.g. "2026/27"
  clubId: string;
  clubName: string;
  appearances: number;
  starts: number;
  minutes: number;
  goals: number;
  assists: number;
  avgRating: number;
  yellowCards: number;
  redCards: number;
  cleanSheets: number;
  saves: number;
  goalsConceded: number;
  competitionStats?: Record<string, PlayerStats>;
  awards?: string[];
}

export interface PlayerInjury {
  isInjured: boolean;
  type?: string;
  recoveryDays?: number;
  returnDate?: string;
  severity?: 'minor' | 'moderate' | 'severe';
  daysRemaining?: number;
}

export type CompetitionCategory = 'league' | 'domestic_cup' | 'ucl' | 'uel' | 'uecl' | 'preseason' | 'national_team';

export interface DetailedSuspensionRecord {
  id: string;
  seasonId: string;
  competitionId: string;
  competitionCategory: CompetitionCategory;
  cardType: 'yellow_accumulation' | 'red_card';
  yellowCardCount: number;
  redCardCount: number;
  suspensionMatchesRemaining: number;
  suspensionReason: string;
  matchId?: string;
  date: string;
  processedMatchIds: string[];
}

export interface PlayerSuspension {
  isSuspended: boolean;
  matchesRemaining: number;
  reason?: 'レッドカード' | '累積警告' | string;
  competitionCategory?: CompetitionCategory;
  competitionSuspensions?: Partial<Record<CompetitionCategory, number>>;
  processedMatchIds?: string[];
  seasonSuspensionCount?: number;
  careerSuspensionCount?: number;
  suspensionHistory?: DetailedSuspensionRecord[];
}

export interface Player {
  id: string;
  name: string;
  age: number;
  birthDate: string;
  nationality: string;
  position: Position;
  altPositions: Position[];
  preferredPositions?: Position[];
  secondaryPositions?: Position[];
  historicalPositions?: Position[];
  positionProficiency?: Partial<Record<Position, number>>;
  positionProficiencyProgress?: Partial<Record<Position, number>>;
  birthCountry?: string;
  eligibleNationalities?: string[];
  nationalTeamLockedCode?: string;
  preferredFoot: '右' | '左' | '両足';
  ovr: number;
  initialOvr?: number; // Starting OVR to track season net growth (+1, +2, etc.)
  seasonStartOvr?: number; // OVR at start of current season to cap annual growth
  seasonStartExactOvr?: number; // Continuous fractional OVR at start of current season
  lastSeasonGrowthDelta?: number; // Previous season's net fractional OVR change preserved across July 1 rollover
  exactOvr?: number; // Continuous fractional OVR (e.g. 78.2) for long-term growth
  ovrGrowthProgress?: number;
  matchRatingsHistory?: number[];
  potential: number;
  
  // Specific Attributes (1-99)
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  gk: number;

  marketValue: number; // in Euros (€)
  wage: number; // Weekly wage in Euros (€)
  contractYears: number; // Remaining years
  clubId: string;
  currentClubId?: string;
  canonicalPlayerId?: string;
  squadRole: '絶対的主力' | '重要選手' | 'ローテーション' | '控え・バックアップ' | '若手・育成枠';

  // Loan status & Period management
  isLoaned: boolean;
  loanFromClubId?: string;
  parentClubId?: string;
  loanClubId?: string;
  loanStartDate?: string;
  loanEndDate?: string;
  loanType?: 'permanent' | 'loan' | 'buy_option' | 'dev_loan';
  buyOptionFee?: number;
  developmentLoan?: boolean;
  loanOptionBuyFee?: number;
  loanPlayingTimeGuaranteed?: boolean;

  // Formal Squad Status
  squadStatus?: 'STARTING' | 'BENCH' | 'RESERVE' | 'OUT_OF_SQUAD';

  playstyle: PlayStyle;
  personality: PlayerPersonality;
  managerTrust: number; // 0 - 100
  relationships: PlayerRelationship[];

  condition: PlayerCondition;
  fatigue: number; // 0 (fresh) - 100 (exhausted)
  stamina?: number; // 60 - 99 natural stamina
  maxStamina?: number; // 60 - 99 individualized stamina capacity
  matchStartStamina?: number; // 0 - 100 available stamina at kickoff
  currentMatchStamina?: number; // 0 - 100 live remaining stamina
  matchEndStamina?: number; // 0 - 100 stamina immediately after full-time
  accumulatedFatigue?: number; // 0 - 100 accumulated match congestion fatigue
  recoveryState?: '万全' | '良好' | '軽度疲労' | '疲労蓄積' | '限界' | string;
  recentMinutesPlayed?: number; // Total minutes played over last ~14 days
  recentMatchesCount?: number; // Matches played over last ~6-14 days
  inMatchStamina?: number; // 0 - 100 live during match
  injuryStatus?: 'HEALTHY' | 'INJURED' | 'FIT' | 'DOUBTFUL';
  injuryStartDate?: string;
  injuryReturnDate?: string;
  injuryType?: string;
  injuryDaysRemaining?: number;
  injury: PlayerInjury;
  suspension: PlayerSuspension;

  stats: PlayerStats;
  preseasonStats?: PlayerStats;
  seasonHistory?: SeasonStatsHistory[];
  shirtNumber: number;
  isTransferListed?: boolean;
  transferListed?: boolean;
  isLoanListed?: boolean;
  loanListed?: boolean;
  contractYearsRemaining?: number;
  releaseClause?: number;
  accumulatedYellowCards?: Record<string, number>; // competition -> count
  accumulatedRedCards?: Record<string, number>;
  // Type 2 High School Player Registration (2種登録選手) & Special Designated Player (特別指定選手)
  isType2Registered?: boolean;
  isType2?: boolean;
  isSpecialDesignated?: boolean;
  specialDesignatedUniversity?: string;

  // Data Verification Status (公式データ再検証ステータス)
  isVerified?: boolean;
  verificationStatus?: 'verified' | 'unconfirmed';
  type2HighSchool?: string;
  type2UnavailableDates?: string[];
  competitionStats?: Record<string, PlayerStats>;

  // Scouting, Shortlist & Transfer Interest (Requirement 7 & 9)
  userDeclaredInterest?: boolean;
  clubInterestScore?: number; // 0 - 100
  isOnShortlist?: boolean;
  clubInterestMap?: Record<string, number>; // clubId -> 0-100 interest score

  // Aging, Retirement & Long-term injury retirement recommendation (Requirement 8, 18, 19)
  isRetired?: boolean;
  retirementAnnounced?: boolean;
  retirementDate?: string; // e.g. "2027-06-30"
  retirementReason?: string;
  recommendedRetirementOffered?: boolean;
  isYouthRegen?: boolean; // Generated youth player (Requirement 18)

  // Player Skills System (80 Normal A-H + 15 Rare)
  skills?: PlayerSkillInstance[];
  rareSkills?: PlayerSkillInstance[];
  skillHistory?: SkillHistoryEntry[];

  // Dedicated GK Attributes & Dynamic Market Value History
  gkAttributes?: GkDetailAttributes;
  marketValueHistory?: MarketValueHistoryEntry[];
  satisfaction?: number; // 0 - 100 player contract/role/playing time satisfaction
  lastMatchDate?: string;
  recentMatchDates?: string[];
  lastFatigueAppliedFixtureId?: string;
  nationalStats?: PlayerStats;
  nationalCareerStats?: PlayerStats;
  nationalCaps?: number;
  nationalGoals?: number;
  salaryPromise?: SalaryPromiseRecord;
  negotiationHistory?: ContractNegotiationEntry[];
  transferHistory?: PlayerTransferHistoryEntry[];
  growthHistory?: GrowthHistoryEntry[];
  joinedClubDate?: string;
  departureReason?: string;
}

export interface GrowthHistoryEntry {
  id: string;
  date: string;
  age: number;
  fromOvr: number;
  toOvr: number;
  delta: number;
  reason: string;
  minutesSnapshot?: number;
  avgRatingSnapshot?: number;
}

export interface PlayerTransferHistoryEntry {
  id: string;
  date: string;
  season?: string;
  fromClubId: string;
  fromClubName?: string;
  toClubId: string;
  toClubName?: string;
  fee: number;
  type: 'permanent' | 'loan' | 'loan_return' | 'buy_option' | 'dev_loan' | 'free';
  note?: string;
}

export interface SalaryPromiseRecord {
  id: string;
  createdDate: string;
  deadlineDate: string;
  requestedMinWage: number;
  promisedWage: number;
  status: 'active' | 'fulfilled' | 'expired' | 're_demanding' | 'rejected' | 'broken';
  resolvedDate?: string;
  dissatisfactionApplied?: boolean;
  reDemandCount?: number;
  lastReDemandDate?: string;
  secondDeadlineDate?: string;
  initialPenaltyApplied?: boolean;
}

export interface ContractNegotiationEntry {
  id: string;
  date: string;
  type: 'dm_promise' | 'wage_raise' | 'contract_renewal' | 'promise_fulfilled' | 'promise_broken' | 'wage_rejected';
  previousWage: number;
  newWage: number;
  note: string;
}

export type SkillCategory = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
export type SkillProficiencyTier = '通常' | '成長中' | '熟練' | '卓越';

export interface PlayerSkillDefinition {
  id: string;
  num: number;
  name: string;
  category: SkillCategory;
  categoryName: string;
  isRare: boolean;
  isGkOnly: boolean;
  description: string;
  declineResistant: boolean;
}

export interface PlayerSkillInstance {
  id: string;
  tier: SkillProficiencyTier;
  acquiredDate?: string;
  acquiredAge?: number;
  declineCount?: number;
  lastEvaluatedDate?: string;
  progressPoints?: number;
}

export interface SkillHistoryEntry {
  id: string;
  date: string;
  age: number;
  skillId: string;
  skillName: string;
  action: 'acquired' | 'upgraded' | 'declined' | 'lost';
  fromTier?: SkillProficiencyTier;
  toTier?: SkillProficiencyTier;
  reason: string;
}

export interface GkDetailAttributes {
  // Primary (6 GK specialized parameters)
  gkSaving: number;
  gkReflexes: number;
  gkPositioning: number;
  gkHandling: number;
  gkRushingOut: number;
  gkCrossClaiming: number;
  // Secondary (8 outfield-shared / physical-mental parameters)
  shortPassing: number;
  longPassing: number;
  kickingAccuracy: number;
  physical: number;
  jumping: number;
  pace: number;
  stamina: number;
  composure: number;
}

export interface MarketValueHistoryEntry {
  date: string;
  value: number;
  ovr: number;
  reason: string;
}

export type RumorCredibilityLevel =
  | '非常に高い'
  | '高い'
  | '普通'
  | '低い'
  | '誤報の可能性が高い';

export type TransferRumorScenario =
  | 'linked_rumor'
  | 'shortlist_target'
  | 'competing_clubs'
  | 'high_transfer_fee'
  | 'player_departure'
  | 'reinforcement_policy'
  | 'failed_transfer'
  | 'official_signing'
  | 'official_departure'
  | 'loan_signing'
  | 'loan_departure'
  | 'contract_extended'
  | 'contract_expired'
  | 'negotiation_started'
  | 'club_agreed'
  | 'terms_agreed'
  | 'window_closed';

export type TransferNewsStatusLabel =
  | '関心を示している'
  | '獲得候補として検討中'
  | '正式オファーを提出'
  | 'クラブ間交渉中'
  | 'クラブ間合意'
  | '選手との契約交渉中'
  | '選手との契約合意'
  | '移籍成立'
  | '移籍不成立'
  | '退団決定'
  | '契約延長'
  | '契約満了'
  | '移籍市場終了'
  | '監督コメント';

export interface TransferNewsMeta {
  playerName?: string;
  fromClubName?: string;
  toClubName?: string;
  transferTypeLabel?: string;
  feeDisplay?: string;
  contractYears?: number;
  announcedDate?: string;
}

export type TransferInterviewStance =
  | 'confirm'
  | 'deny'
  | 'evasive'
  | 'cautious'
  | 'bold'
  | 'praise_player'
  | 'respect_club'
  | 'criticize_media'
  | 'no_comment';

export interface SnsCommentAvatar {
  emoji: string;
  bgClass: string;
}

export interface SmartphoneNewsComment {
  id: string;
  author: string;
  handle: string;
  avatar?: SnsCommentAvatar;
  authorRole?: string;
  sentiment: 'positive' | 'neutral' | 'critical' | 'mixed';
  perspectiveLabel?: string;
  replyToAuthor?: string;
  text: string;
  likes: number;
  reposts?: number;
  postedAt?: string;
  wave?: number;
}

export interface SmartphoneNewsPost {
  id: string;
  date: string;
  title: string;
  summary: string;
  category: 'match' | 'transfer' | 'skill' | 'club' | 'award' | 'crisis';
  relatedClubId?: string;
  relatedPlayerId?: string;
  isRead: boolean;
  comments: SmartphoneNewsComment[];
  isTransferRumor?: boolean;
  rumorId?: string;
  rumorScenario?: TransferRumorScenario;
  rumorCredibility?: RumorCredibilityLevel;
  hasFormalOffer?: boolean;
  transferStatusLabel?: TransferNewsStatusLabel;
  transferEventKey?: string;
  transferMeta?: TransferNewsMeta;
  mediaSource?: string;
  feeText?: string;
  waveCount?: number;
  lastWaveDate?: string;
  managerStatement?: {
    stance: TransferInterviewStance;
    choiceLabel: string;
    quote: string;
    date: string;
  };
}

export interface TransferRumor {
  id: string;
  createdDate: string;
  lastUpdatedDate: string;
  scenario: TransferRumorScenario;
  playerId?: string;
  playerName?: string;
  fromClubId?: string;
  toClubId?: string;
  credibility: RumorCredibilityLevel;
  hasFormalOffer: boolean;
  transferStatusLabel?: TransferNewsStatusLabel;
  mediaSource: string;
  headline: string;
  summary: string;
  estimatedFee?: number;
  competingClubNames?: string[];
  heatScore: number;
  status: 'rumor' | 'developing' | 'formal_talks' | 'completed' | 'collapsed' | 'debunked';
  linkedNewsPostId: string;
  managerRespondedStance?: TransferInterviewStance;
  managerResponseQuote?: string;
  managerResponseDate?: string;
}

export interface TransferInterviewChoice {
  id: string;
  label: string;
  text: string;
  stance: TransferInterviewStance;
  trustDelta: number;
  boardDelta: number;
  fanApprovalDelta: number;
  playerInterestDelta: number;
  rivalPressureDelta: number;
  effectSummary: string;
}

export interface TransferInterviewRequest {
  id: string;
  createdDate: string;
  scenario: TransferRumorScenario;
  scenarioLabel: string;
  reporterRole: string;
  mediaSource: string;
  question: string;
  contextSummary: string;
  rumorId?: string;
  linkedNewsPostId?: string;
  relatedPlayerId?: string;
  relatedPlayerName?: string;
  hasFormalOffer: boolean;
  credibility?: RumorCredibilityLevel;
  choices: TransferInterviewChoice[];
  status: 'pending' | 'answered' | 'dismissed';
  chosenChoiceId?: string;
  answerText?: string;
  answeredDate?: string;
  reactionHeadline?: string;
}

export interface SmartphoneEmailReplyOption {
  id: string;
  label: string;
  replyPreview: string;
  outcomeDescription: string;
  effectType: 'trust_up' | 'trust_down' | 'promise_minutes' | 'transfer_allow' | 'loan_allow' | 'wage_talk' | 'wage_reject' | 'acknowledge';
}

export interface SmartphoneEmail {
  id: string;
  date: string;
  senderType: 'player' | 'front_office' | 'board' | 'club_offer' | 'scout' | 'medical';
  senderId?: string;
  senderName: string;
  senderRole: string;
  subject: string;
  body: string;
  isRead: boolean;
  isReplied: boolean;
  replyChosenLabel?: string;
  replyText?: string;
  replyDate?: string;
  relatedPlayerId?: string;
  relatedClubId?: string;
  relatedOfferId?: string;
  triggerKey?: string;
  dmTopic?: 'playtime' | 'contract' | 'wage' | 'wage_redemand' | 'loan' | 'transfer' | 'role';
  replyOptions?: SmartphoneEmailReplyOption[];
}

export interface SmartphoneNotification {
  id: string;
  date: string;
  type: 'skill_growth' | 'skill_decline' | 'injury' | 'contract' | 'match' | 'transfer' | 'board' | 'job_offer';
  title: string;
  message: string;
  relatedPlayerId?: string;
  relatedClubId?: string;
  isRead: boolean;
}

export interface FrontOfficeProposedAction {
  type: 'transfer_list' | 'loan_list' | 'budget_rebalance' | 'contract_priority' | 'none';
  targetPlayerId?: string;
  targetPlayerName?: string;
  summary: string;
  requiresConfirmation: boolean;
  applied?: boolean;
}

export interface FrontOfficeRecommendation {
  category?: string;
  title?: string;
  detail?: string;
  targetPlayerId?: string;
  targetPlayerName?: string;
  playerId?: string;
  playerName?: string;
  clubName?: string;
  age?: number;
  position?: string;
  ovr?: number;
  marketValue?: number;
  estimatedFee?: number;
  merit?: string;
  reason?: string;
  fitRating?: string;
  difficulty?: string;
}

export type AiProviderType = 'gemini' | 'openai';

export type AiConnectionStatus =
  | 'connected'
  | 'connection_failed'
  | 'api_key_missing'
  | 'network_error'
  | 'generation_error'
  | 'unknown';

export type FrontOfficeTemplateCategory =
  | 'transfer'
  | 'finance'
  | 'player'
  | 'performance'
  | 'club_ops'
  | 'trouble';

export interface FrontOfficeTemplateOption {
  id: string;
  category: FrontOfficeTemplateCategory;
  label: string;
  promptText: string;
  available: boolean;
  metadata?: { targetPlayerId?: string };
  categoryLabel?: string;
  title?: string;
  text?: string;
  priority?: 'high' | 'normal';
  badgeText?: string;
}

export interface FrontOfficeMessageRecord {
  id: string;
  date: string;
  sender: 'manager' | 'front_office';
  text: string;
  category?: FrontOfficeTemplateCategory;
  templateId?: string;
  analysisSummary?: string;
  recommendations?: FrontOfficeRecommendation[];
  proposedAction?: FrontOfficeProposedAction;
  modelUsed?: string;
  providerUsed?: AiProviderType;
  isAiGenerated?: boolean;
  connectionStatus?: AiConnectionStatus;
  errorDetail?: string;
}

export interface SmartphoneState {
  newsFeed: SmartphoneNewsPost[];
  emails: SmartphoneEmail[];
  clubNotices: SmartphoneNotification[];
  notifications: SmartphoneNotification[];
  frontOfficeThread: FrontOfficeMessageRecord[];
  lastEvaluatedDate?: string;
  generatedTriggerKeys?: string[];
  lastPlayerDmDate?: string;
  lastPlayerDmPlayerId?: string;
  monthlyPlayerDmCounts?: Record<string, number>;
  playerDmCooldowns?: Record<string, string>;
}

export type LeagueKey = 
  | 'premier-league'
  | 'championship'
  | 'laliga'
  | 'segunda-division'
  | 'bundesliga'
  | '2-bundesliga'
  | 'serie-a'
  | 'serie-b'
  | 'ligue-1'
  | 'ligue-2'
  | 'j1-league'
  | 'j2-league'
  | 'j3-league'
  | 'super-lig'
  | 'primeira-liga'
  | 'eredivisie'
  | 'pro-league';

export type CupKey = 
  | 'ucl'
  | 'uel'
  | 'uecl'
  | 'fa-cup'
  | 'carabao-cup'
  | 'copa-del-rey'
  | 'dfb-pokal'
  | 'coppa-italia'
  | 'coupe-de-france'
  | 'super-cup'
  | 'levain-cup'
  | 'emperors-cup'
  | 'turkey-cup'
  | 'taca-de-portugal'
  | 'knvb-beker'
  | 'belgian-cup';

export interface Club {
  id: string;
  name: string;
  shortName: string;
  league: LeagueKey;
  division?: 1 | 2 | 3;
  country: string;
  tier: 'Elite' | 'Upper' | 'Mid' | 'Lower';
  reputation: number; // 1-100
  transferBudget: number; // €
  wageBudget: number; // € / week
  currentWageSpend: number; // € / week
  target: 'リーグ優勝' | 'チャンピオンズリーグ出場圏' | '欧州大会圏内' | '上位進出' | '中位安定' | 'リーグ残留' | 'カップ戦タイトル' | '1部昇格' | '昇格プレーオフ進出';
  fanExpectation: '極めて高い（タイトル必須）' | '高い（上位争い）' | '現実的（堅実な戦い）' | '残留最優先' | '昇格争い' | '自動昇格必須' | '上位進出' | '中位以上' | '中位安定' | 'プレーオフ進出';
  stadiumName: string;
  stadiumCapacity: number;
  primaryColor: string;
  secondaryColor: string;
  currentFormation: FormationName;
  playerIds: string[];
  rivalClubIds?: string[];
  isUserClub?: boolean;
  isTournamentOnly?: boolean;
  europeanFixedComp?: 'ucl' | 'uel' | 'uecl';
  tournamentRatings?: {
    overall: number;
    attack: number;
    midfield: number;
    defense: number;
    gk: number;
  };
  tactics?: TeamTactics;
  youthFacility?: number;
  trophies?: number;
  managerName?: string;
  pendingNextSeasonTargetBoost?: boolean;
}

export type FormationName = 
  | '4-3-3'
  | '4-3-3 Holding'
  | '4-3-3 Defensive'
  | '4-3-3 Attacking'
  | '4-2-3-1'
  | '4-2-2-2'
  | '4-4-2'
  | '4-4-1-1'
  | '4-1-4-1'
  | '4-1-2-3'
  | '4-1-3-2'
  | '4-5-1'
  | '4-3-1-2'
  | '4-3-2-1'
  | '4-2-4'
  | '3-5-2'
  | '3-4-3'
  | '3-4-2-1'
  | '3-4-1-2'
  | '3-1-4-2'
  | '3-2-4-1'
  | '3-3-3-1'
  | '5-3-2'
  | '5-4-1'
  | '5-2-3'
  | '5-2-2-1'
  | '5-3-1-1'
  | '非対称4-3-3'
  | '非対称4-2-3-1'
  | 'ダイヤモンド型4-4-2'
  | 'フラット型4-5-1'
  | '2トップ＋トップ下型'
  | '中央密集型'
  | '両ウイング高位置型'
  | '片側ウイング偏重型'
  | '3-2-2-3 (WM・ボックスMF)'
  | '4-3-3 偽9番 (ゼロトップ)'
  | '4-2-4 電撃カウンター型'
  | '5-2-1-2 堅守速攻 (カテナチオ)'
  | '3-3-3-1 全方位プレス (ビエルサ流)'
  | '3-1-3-3'
  | '4-1-2-1-2'
  | '4-2-1-3'
  | '5-2-1-2';

export interface PeriodSummary {
  startDate: string;
  endDate: string;
  matchesPlayed: number;
  userMatchesCount: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  cleanSheets: number;
  injuriesOccurred: number;
  matchDetails: {
    matchId: string;
    date: string;
    opponentName: string;
    isHome: boolean;
    score: string;
    result: 'W' | 'D' | 'L';
  }[];
}

export type AutoPlacementMode = 'overall' | 'tactical' | 'condition' | 'balanced';

export interface FreeCustomPositionCoord {
  x: number; // 0..1 normalized pitch width (0 = left touchline, 1 = right touchline)
  y: number; // 0..1 normalized pitch length (0 = opponent goal line, 1 = own goal line)
  position?: Position;
}

export interface TeamTactics {
  formation: FormationName;
  placementMode?: 'formation' | 'free';
  customPositions?: Record<string, FreeCustomPositionCoord>;
  autoSubstitutionEnabled?: boolean;
  lineup: {
    starters: { playerId: string; position: Position; pitchX: number; pitchY: number }[];
    bench: string[];
    reserves: string[];
  };
  instructions: {
    attackingStyle: 
      | 'ポゼッション・パス' 
      | 'ダイレクト・カウンター' 
      | 'サイド攻撃・クロス' 
      | '中央突破'
      | '偽9番・流動的ゼロトップ'
      | 'ポジショナルプレー・ハーフスペース攻略'
      | 'ティキタカ・超近距離パス回し'
      | 'ロングボール・ターゲットマン';
    defensiveStyle: 
      | 'ハイプレス' 
      | 'ミドルブロック' 
      | 'ローブロック・堅守' 
      | 'ゲーゲンプレス'
      | 'オールコート・マンツーマン'
      | 'カテナチオ・中央完全封鎖'
      | 'サイド誘導トラップ';
    pressIntensity: 
      | '非常に激しい' 
      | '標準的' 
      | '自陣引き気味'
      | '相手CB・GK限定猛プレス'
      | 'セカンドボール回収特化';
    defensiveLine: 
      | 'ハイライン' 
      | '標準' 
      | 'ディープライン'
      | '超ハイライン・オフサイドトラップ特化'
      | '可変ディフェンスライン';
    tempo: 
      | '高速テンポ' 
      | '標準' 
      | 'じっくりビルドアップ'
      | '電光石火・超ハイテンポ'
      | '緩急コントロール・ゲーム支配';
    counterUrgency: 
      | 'ボール奪取時即カウンター' 
      | '一度落ち着いて組み立て'
      | 'サイド高速展開カウンター'
      | 'ファウルストップ警戒・ボールキープ';
  };
  roles: {
    captainId?: string;
    penaltyTakerId?: string;
    freeKickTakerId?: string;
    cornerTakerId?: string;
  };
  sliders?: ManagerTacticalSliders;
  setPieceRoutines?: {
    cornerRoutine: 'near_post' | 'far_post' | 'short_corner' | 'penalty_spot';
    freeKickRoutine: 'direct_shot' | 'inswinger_cross' | 'quick_short' | 'far_post_header';
    throwInRoutine?: 'short_keep' | 'long_throw_box';
  };
  philosophyAligned?: boolean;
  isCustomTactics?: boolean;
  philosophyTag?: string;
}

export interface MatchEvent {
  minute: number;
  type: 'goal' | 'assist' | 'yellow_card' | 'second_yellow' | 'red_card' | 'injury' | 'sub' | 'big_chance' | 'save' | 'penalty' | 'var' | 'woodwork';
  clubId: string;
  playerId: string;
  playerName: string;
  assistPlayerId?: string;
  assistPlayerName?: string;
  subOutPlayerId?: string;
  subOutPlayerName?: string;
  subInPlayerId?: string;
  subInPlayerName?: string;
  description: string;
  reason?: string;
  goalDetail?: GoalDetail;
}

export interface MatchSubstitutionRecord {
  minute: number;
  clubId: string;
  outPlayerId: string;
  outPlayerName: string;
  inPlayerId: string;
  inPlayerName: string;
  reason?: string;
}

export interface PlayerMatchStatSummary {
  clubId: string;
  isStarter: boolean;
  enteredMinute: number;
  exitedMinute: number;
  minutesPlayed: number;
  playedPosition?: Position;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  passesCompleted: number;
  passAccuracy?: number;
  keyPasses?: number;
  bigChancesCreated?: number;
  dribblesCompleted?: number;
  ballRecoveries?: number;
  tackles?: number;
  interceptions?: number;
  clearances?: number;
  errorsLeadingToGoal?: number;
  saves: number;
  goalsConceded?: number;
  yellowCards: number;
  redCards: number;
  rating: number | null;
  ratingReason?: string;
  cleanSheet: boolean;
}

export interface MatchAwardEntry {
  playerId: string;
  playerName: string;
  clubId: string;
  clubName?: string;
  position?: Position;
  rating: number;
  reason: string;
}

export interface MatchAwardsSummary {
  motm?: MatchAwardEntry;
  topRated?: MatchAwardEntry;
  attackStandout?: MatchAwardEntry;
  defenseStandout?: MatchAwardEntry;
  overperformed?: MatchAwardEntry;
  underperformed?: MatchAwardEntry;
}

export interface MatchStats {
  homeScore: number;
  awayScore: number;
  possession?: number; // e.g. 54 for 54%
  shots?: [number, number]; // [home, away]
  shotsOnTarget?: [number, number];
  xG?: [number, number];
  corners?: [number, number];
  fouls?: [number, number];
  passesCompleted?: [number, number];
  passAccuracy?: [number, number];
  playerRatings: Record<string, number>; // playerId -> rating 1.0 - 10.0
  liveRatingsByMinute?: Record<number, Record<string, number>>;
  matchAwards?: MatchAwardsSummary;
  substitutions?: MatchSubstitutionRecord[];
  playerMatchStats?: Record<string, PlayerMatchStatSummary>;
}

export interface PenaltyKickerResult {
  round: number;
  clubId: string;
  playerId: string;
  playerName: string;
  scored: boolean;
  scoreAfter: [number, number]; // [homeScore, awayScore]
}

export interface PenaltyShootoutResult {
  homeScore: number;
  awayScore: number;
  winnerClubId?: string;
  kickers?: PenaltyKickerResult[];
}

export interface MatchFixture {
  id: string; // matchId
  date: string;
  time?: string;
  weather?: string;
  referee?: string;
  competition: LeagueKey | CupKey | 'pre-season' | string; // competitionId
  competitionType?: MatchCompetitionType;
  competitionName: string;
  seasonId?: string;
  round?: string; // e.g. Round of 32, Round of 16, Quarter-Final, Semi-Final, Final
  roundId?: string; // Unique round identifier
  matchSeed?: number; // Deterministic simulation seed
  homeClubId: string;
  awayClubId: string;
  homeClubName?: string;
  awayClubName?: string;
  status: 'upcoming' | 'playing' | 'halftime' | 'finished' | 'scheduled' | 'live';
  homeScore?: number;
  awayScore?: number;
  events?: MatchEvent[];
  stats?: MatchStats;
  motmPlayerId?: string;
  isUserMatch?: boolean;
  extraTimePlayed?: boolean;
  penaltyShootout?: PenaltyShootoutResult;
  isResultApplied?: boolean;
  isNeutralVenue?: boolean;
  isFinal?: boolean;
  needsDecider?: boolean;
  leg?: 1 | 2;
  leg1Score?: { homeScore: number; awayScore: number; home?: number; away?: number };
  winnerClubId?: string;
  resultType?: 'home_win' | 'away_win' | 'draw' | 'pk_home_win' | 'pk_away_win';
  aggregateScore?: { homeScore: number; awayScore: number; homeTotal?: number; awayTotal?: number };
  isNationalTeamMatch?: boolean;
  homeNationCode?: string;
  awayNationCode?: string;
  nationalCompetitionId?: string;
  nationalWindowId?: string;
  isFifaPointsApplied?: boolean;
  isOfficialAInternational?: boolean;
  venueName?: string;
  preSeasonMeta?: {
    tournamentId?: string;
    seasonYear?: number;
    groupId?: 'A' | 'B';
    matchday?: number;
    isGroupStage?: boolean;
    isFinal?: boolean;
  };
}

export type TournamentStatus = 'not_started' | 'in_progress' | 'completed';

export interface TournamentRound {
  roundId: string;
  roundName: string;
  roundOrder: number;
  startDate: string;
  endDate: string;
  status: TournamentStatus;
  fixtureIds: string[];
}

export interface TournamentCompetition {
  id: CupKey;
  name: string;
  shortName: string;
  country: string;
  format: 'european-league-phase' | 'knockout-bracket';
  seasonId: string;
  startDate: string;
  endDate: string;
  status: TournamentStatus;
  currentRoundId?: string;
  currentRoundName?: string;
  rounds: TournamentRound[];
  participantClubIds?: string[];
  championClubId?: string;
  runnerUpClubId?: string;
  leaguePhaseTable?: StandingsRow[];
}

export type TournamentCompetitionsState = Partial<Record<CupKey, TournamentCompetition>>;

export interface StandingsRow {
  clubId: string;
  clubName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
}

export type PlayerInterestTier = '非常に高い' | '高い' | '普通' | '低い' | '非常に低い';

export interface CompetingOffer {
  id: string;
  clubId: string;
  clubName: string;
  clubTier: Club['tier'];
  leagueKey: LeagueKey;
  leagueName: string;
  hasEuropeanFootball?: boolean;
  europeanCompetition?: 'UCL' | 'UEL' | 'UECL' | 'NONE';
  offeredFee: number;
  wageOffered: number;
  contractYearsOffered: number;
  squadRoleOffered: Player['squadRole'];
  totalPackageScore: number;
  submittedDate: string;
  status: 'active' | 'accepted_by_player' | 'rejected' | 'withdrawn';
  reason?: string;
}

export interface TransferNegotiation {
  id: string;
  playerId: string;
  sellerClubId: string;
  buyerClubId: string;
  status: 'club_negotiating' | 'club_agreed' | 'player_negotiating' | 'terms_agreed' | 'completed' | 'collapsed' | 'hijacked';
  isLoan: boolean;
  negotiationType?: 'permanent' | 'loan' | 'buy_option' | 'dev_loan';
  buyOptionFee?: number;
  cooldownUntil?: string; // 10-day renegotiation ban date after collapse
  createdDate?: string;
  lastUpdatedDate?: string;
  negotiationDeadline?: string;

  // Interest & Acquisition Likelihood
  interestTier?: PlayerInterestTier;
  interestScore?: number;
  interestReasons?: string[];
  acquisitionProbability?: number;
  competingOffers?: CompetingOffer[];
  outcomeReason?: string;
  hijackedByClubId?: string;
  hijackedByClubName?: string;
  
  // Club Stage
  initialAskingPrice: number;
  currentBidFee: number;
  clubAgreedFee?: number;
  clubPatience: number; // 1 to 4 warnings before walkout
  clubMessages: { sender: 'user' | 'ai'; text: string; date: string }[];

  // Player Stage
  wageOffered: number;
  wageDemanded: number;
  contractYearsOffered: number;
  squadRoleOffered: Player['squadRole'];
  signingBonusOffered: number;
  playerPatience: number;
  playerMessages: { sender: 'agent' | 'user'; text: string; date: string }[];
  joinTiming?: 'immediate' | 'next_window' | 'next_season';
  // Multi-clause transfer negotiation fields
  installmentsCount?: number;
  performanceBonusFee?: number;
  performanceBonusCondition?: string;
  sellOnPercentage?: number;
  clubStance?: '堅硬' | '標準' | '売却容認' | '宿敵警戒';
  effectivePackageValue?: number;
}

export interface IncomingAIOffer {
  id: string;
  date: string;
  buyerClubId: string;
  playerId: string;
  type: 'permanent' | 'loan' | 'buy_option' | 'dev_loan';
  fee: number;
  bonusFee?: number;
  bonusCondition?: string;
  installments?: number;
  sellOnPercentage?: number;
  buybackClause?: boolean;
  wageContribution: number;
  loanDurationMonths?: number;
  buyOptionFee?: number;
  status: 'pending' | 'accepted' | 'rejected' | 'negotiating' | 'expired';
  negotiationRounds?: number;
  aiPatience?: number;
  dialogueHistory?: { speaker: 'ai' | 'user'; message: string; termsSummary?: string }[];
}

export interface CompletedTransferRecord {
  id: string;
  date: string;
  playerId: string;
  playerName: string;
  sellerClubId: string;
  buyerClubId: string;
  fee: number;
  type: 'permanent' | 'loan' | 'loan_return' | 'buy_option' | 'dev_loan' | 'free';
  timingTag?: 'pre_appointment' | 'post_appointment' | 'preseason_history';
  managerClubId?: string;
  note?: string;
}

export interface PendingTransfer {
  id: string;
  playerId: string;
  playerName: string;
  sellerClubId: string;
  buyerClubId: string;
  fee: number;
  wage: number;
  contractYears: number;
  type: 'permanent' | 'loan' | 'buy_option' | 'dev_loan';
  agreedDate: string;
  joinDate: string;
  timingChoice: 'immediate' | 'next_window' | 'next_season';
}

export interface NewsItem {
  id: string;
  date: string;
  headline: string;
  body: string;
  category: 'transfer' | 'match' | 'injury' | 'crisis' | 'press' | 'tournament' | 'youth' | 'board';
  relatedClubId?: string;
  relatedPlayerId?: string;
  importance: 'high' | 'medium' | 'low';
}

export interface YouthProspect {
  id: string;
  name: string;
  age: number;
  birthDate?: string;
  nationality: string;
  birthCountry?: string;
  eligibleNationalities?: string[];
  preferredFoot?: '右' | '左' | '両足';
  position: Position;
  ovr: number;
  potential: number;
  pace?: number;
  shooting?: number;
  passing?: number;
  dribbling?: number;
  defending?: number;
  physical?: number;
  gk?: number;
  stamina?: number;
  playstyle: PlayStyle;
  personality: PlayerPersonality;
  scoutReport: string;
  promoted: boolean;
}

export interface SeasonHistory {
  season: string;
  clubId: string;
  clubName: string;
  leagueName: string;
  leagueFinish: number;
  cupResults: string[];
  trophies: string[];
  record: { played: number; wins: number; draws: number; losses: number };
}

export interface CareerSummary {
  profile: ManagerProfile;
  seasons: SeasonHistory[];
  totalTrophiesWon: string[];
  historyLog: string[];
}

export interface DifficultySettings {
  transferDifficulty: 'easy' | 'normal' | 'realistic'; // 簡単 / 普通 / 現実的
  injuryFrequency: 'low' | 'normal' | 'high'; // 少ない / 普通 / 多い
  playerGrowthRate: 'slow' | 'normal' | 'fast'; // 遅い / 普通 / 速い
  aiTransferActivity: 'low' | 'normal' | 'high'; // 少ない / 普通 / 活発
  matchGoalRate: 'low' | 'normal' | 'high'; // 少ない / 普通 / 多い
  managerJobDifficulty: 'lenient' | 'normal' | 'strict'; // 寛容 / 普通 / 厳格
}

export const DEFAULT_DIFFICULTY_SETTINGS: DifficultySettings = {
  transferDifficulty: 'normal',
  injuryFrequency: 'normal',
  playerGrowthRate: 'normal',
  aiTransferActivity: 'normal',
  matchGoalRate: 'normal',
  managerJobDifficulty: 'normal'
};

export interface GameSettings {
  game: {
    simulationSpeed: 'normal' | 'fast' | 'very_fast' | 'instant';
    confirmDialogs: boolean;
    showNumericRatings: boolean;
    autoSaveEnabled: boolean;
    dayTransitionEnabled?: boolean;
  };
  match: {
    defaultMatchSpeed: 1 | 2 | 4;
    defaultAutoSub: boolean;
    instantSkipStopAtHalftime: boolean;
    showDetailedEvents: boolean;
    autoTacticalAdvice: boolean;
  };
  career: {
    injuryFrequency: 'low' | 'normal' | 'high';
    fatigueAccumulationRate: 'low' | 'normal' | 'high';
    fatigueRecoveryRate: 'slow' | 'normal' | 'fast';
    transferDifficulty: 'easy' | 'normal' | 'realistic';
    aiTransferActivity: 'low' | 'normal' | 'high';
    playerGrowthRate: 'slow' | 'normal' | 'fast';
    matchGoalRate: 'low' | 'normal' | 'high';
    managerJobDifficulty: 'lenient' | 'normal' | 'strict';
  };
  notifications: {
    snsAlerts: boolean;
    newsAlerts: boolean;
    transferRumors: boolean;
    frontOfficeAlerts: boolean;
    nationalTeamAlerts: boolean;
  };
  language: 'ja' | 'en' | 'es';
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  game: {
    simulationSpeed: 'normal',
    confirmDialogs: true,
    showNumericRatings: true,
    autoSaveEnabled: true,
    dayTransitionEnabled: true
  },
  match: {
    defaultMatchSpeed: 1,
    defaultAutoSub: true,
    instantSkipStopAtHalftime: true,
    showDetailedEvents: true,
    autoTacticalAdvice: true
  },
  career: {
    injuryFrequency: 'normal',
    fatigueAccumulationRate: 'normal',
    fatigueRecoveryRate: 'normal',
    transferDifficulty: 'normal',
    aiTransferActivity: 'normal',
    playerGrowthRate: 'normal',
    matchGoalRate: 'normal',
    managerJobDifficulty: 'normal'
  },
  notifications: {
    snsAlerts: true,
    newsAlerts: true,
    transferRumors: true,
    frontOfficeAlerts: true,
    nationalTeamAlerts: true
  },
  language: 'ja'
};

export interface PreSeasonTournament {
  id: string;
  name: string;
  region: string;
  prizeMoney: number;
  participants: string[];
  matchesCount: number;
  deadline: string;
  hostCountry?: string;
  startDate?: string;
  endDate?: string;
  finalDate?: string;
  invitationReason?: string;
  eligibilityCondition?: string;
  participationReward?: number;
  runnerUpPrize?: number;
  championPrize?: number;
  seasonYear?: number;
  invitationKey?: string;
}

export interface PreSeasonGroupStanding {
  clubId: string;
  clubName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
}

export interface PreSeasonGroup {
  groupId: 'A' | 'B';
  groupName: string;
  clubIds: string[];
  standings: PreSeasonGroupStanding[];
}

export interface PreSeasonTournamentState {
  seasonYear: number;
  tournamentId: string;
  invitationKey: string;
  name: string;
  hostCountry: string;
  startDate: string;
  endDate: string;
  stage: 'group_stage' | 'final' | 'completed';
  groups: PreSeasonGroup[];
  groupFixtureIds: string[];
  finalFixtureId?: string;
  championPrize: number;
  runnerUpPrize: number;
  participationReward: number;
  championClubId?: string;
  runnerUpClubId?: string;
  userFinalPlacement?: '優勝' | '準優勝' | 'グループ敗退';
  userGroupRank?: number;
  rewardProcessed: boolean;
  prizeAwarded: number;
  budgetBefore: number;
  budgetAfter: number;
}

export interface PreSeasonHistoryRecord {
  seasonYear: number;
  tournamentId: string;
  name: string;
  hostCountry: string;
  championClubId: string;
  championClubName: string;
  runnerUpClubId?: string;
  runnerUpClubName?: string;
  userPlacement: '優勝' | '準優勝' | 'グループ敗退';
  prizeAwarded: number;
  budgetBefore: number;
  budgetAfter: number;
  completedDate: string;
}

export interface ClubRoadmapGoal {
  id: string;
  yearTarget: number; // 1 (今季), 2 (2年目), 3 (3年目), etc.
  category: 'league' | 'cup' | 'continental' | 'financial' | 'growth';
  title: string;
  description: string;
  targetCondition: string;
  achieved?: boolean;
  status: 'in_progress' | 'completed' | 'failed';
}

export interface ClubVisionRoadmap {
  clubId: string;
  clubName: string;
  leagueId: LeagueKey;
  division: 1 | 2;
  overviewPhilosophy: string;
  shortTermObjective: string; // 今季の至上命題
  midTermObjective: string;   // 2〜3年以内
  longTermObjective: string;  // 3〜5年後の到達点
  goals: ClubRoadmapGoal[];
  boardPatienceLevel: '忍耐強い' | '標準的' | '結果即時要求';
  transferPolicy: string;
  updatedAtSeason: string;
}

export interface MatchIncidentNotice {
  id: string;
  minute: number;
  type: 'injury' | 'red_card' | 'second_yellow';
  clubId: string;
  clubName?: string;
  isUserClub?: boolean;
  playerId?: string;
  playerName?: string;
  message?: string;
  requiresConfirmation?: boolean;
  injuryDetails?: {
    injuryType: string;
    severity?: 'minor' | 'moderate' | 'severe';
    daysOut?: number;
    returnDate?: string;
    canContinue?: boolean;
  };
  redCardDetails?: {
    isSecondYellow?: boolean;
    reason: string;
    severity?: string;
    matchesRemaining: number;
  };
  details?: {
    injuryType?: string;
    recoveryDays?: number;
    returnDate?: string;
    substitutionRequired?: boolean;
    cardReason?: string;
  };
  event?: MatchEvent;
}

export interface LiveMatchSnapshot {
  fixtureId: string;
  fixture: MatchFixture;
  matchDate: string;
  matchPhase:
    | 'first_half'
    | 'halftime'
    | 'second_half'
    | 'fulltime_pause'
    | 'extra_first'
    | 'et_halftime'
    | 'extra_second'
    | 'et_fulltime'
    | 'penalty_shootout';
  minute: number;
  score: [number, number];
  revealedEvents: MatchEvent[];
  simulatedResult: {
    fixture: MatchFixture;
    updatedPlayers: Record<string, Player>;
  } | null;
  homeLiveTactics: TeamTactics;
  awayLiveTactics: TeamTactics;
  initialHomeStarterIds: string[];
  initialAwayStarterIds: string[];
  subbedOutPlayerIds: string[];
  subCount: number;
  handledIncidentKeys: string[];
  pkState?: {
    homeKicks: (boolean | null)[];
    awayKicks: (boolean | null)[];
    homeKickers: string[];
    awayKickers: string[];
    stepIndex: number;
    homeScore: number;
    awayScore: number;
    isFinished: boolean;
  };
  pausedByInstantSkip?: boolean;
  inMatchMentality?: '攻撃的' | 'バランス' | '守備的' | 'ゲーゲンプレス' | 'カウンター';
  autoSubEnabled?: boolean;
  savedAt: string;
}

export interface GameWorldState {
  schemaVersion?: number;
  currentDate: string; // ISO string e.g. "2026-07-01"
  season: string; // "2026/27" (2026/27 official database)
  rosterDataVersion?: string; // Tracks official roster updates e.g. "2026_27_V2_OFFICIAL"
  marketValueNormalized2026?: boolean;
  budgetRebalanced2026?: boolean;
  wagesRebalanced2026?: boolean;
  isTransferWindowOpen: boolean;
  transferWindowClosingDays: number;
  manager: ManagerProfile;
  managerAppointmentDate?: string;
  isMidSeasonAppointment?: boolean;
  userClubId: string | null;
  boardConfidence: number; // 0 - 100
  fanApproval: number; // 0 - 100
  consecutiveLosses: number;
  consecutiveWinless?: number; // Tracks draws + losses for realistic crisis penalty
  isSacked: boolean;
  autoSubstitutionEnabled?: boolean;
  difficultySettings: DifficultySettings;
  settings?: GameSettings;

  clubs: Record<string, Club>;
  players: Record<string, Player>;
  tactics: TeamTactics;
  fixtures: MatchFixture[];
  standings: Record<LeagueKey, StandingsRow[]>;
  negotiations: Record<string, TransferNegotiation>;
  news: NewsItem[];
  youthAcademy: YouthProspect[];
  careerHistory: SeasonHistory[];
  pastManagedClubIds?: string[];

  clubVision?: ClubVisionRoadmap; // 未来予想図・クラブ成長計画
  selectedPreSeason?: string;
  preSeasonInvitations?: PreSeasonTournament[];
  preSeasonTournament?: PreSeasonTournamentState;
  preSeasonHistory?: PreSeasonHistoryRecord[];
  trainingFocus: 'バランス総合' | '攻撃・連係強化' | '守備戦術・プレス' | 'コンディション回復' | '若手重点育成' | '軽めの練習' | '休養指示';
  incomingOffers?: IncomingAIOffer[];
  transferHistory?: CompletedTransferRecord[];
  showDeadlineSummary?: boolean;
  year2UCLQualifiedClubIds?: string[];
  europeanQualifications?: {
    uclClubIds: string[];
    uelClubIds: string[];
    ueclClubIds: string[];
  };
  lastSquadAutoChangeNotice?: {
    transferredPlayerName: string;
    replacedPlayerName: string | null;
    position: string;
    date: string;
  };

  // Board Confidence 5 Stages (50%注意 / 40%警告 / 30%解任危機) & Audit Log
  boardConfidenceStage?: '通常' | '注意' | '警告' | '解任危機' | '解任';
  boardConfidenceAuditLog?: {
    date: string;
    matchId?: string;
    opponentName?: string;
    delta: number;
    newConfidence: number;
    reason: string;
    stage: '通常' | '注意' | '警告' | '解任危機' | '解任';
  }[];
  boardConfidenceRollingLog?: Array<{ date: string; delta: number }>;
  boardWarningMatchCount?: number;
  boardWarningIssued?: boolean;
  dismissedClubsBySeason?: Record<string, string[]>;
  processedBoardConfidenceMatchIds?: string[];

  // Monthly Scout System (1/month)
  scoutMonthlyState?: {
    lastScoutedMonth?: string;
    scoutedThisMonth?: boolean;
    prospects?: ScoutProspect[];
    signedPlayerId?: string;
  };

  // Ballon d'Or November Event & Predictions
  ballonDorYear?: number;
  ballonDorNomineesAnnounced?: boolean;
  ballonDorWinnerAnnounced?: boolean;
  ballonDorWinnerId?: string;
  ballonDorRankings?: BallonDorCandidate[];

  // Tournaments State (CL, Cups)
  tournaments?: Record<CupKey, TournamentCompetition>;
  pendingTransfers?: PendingTransfer[];
  contractExpiryNotified?: Record<string, string[]>;
  clubFacilities?: {
    training: number;
    youth: number;
    medical: number;
    stadium: number;
  };
  clubTitlesHistory?: Record<string, { year: number; competitionName: string; category: string }[]>;

  // Unexpected Events System (「予期せぬ出来事」)
  activeUnexpectedEvent?: UnexpectedEvent | null;
  unexpectedEventsHistory?: UnexpectedEvent[];
  lastUnexpectedEventDate?: string;
  processedEventIds?: string[];

  // Transfer Shortlist & Interest Tracking (Requirement 9)
  shortlistPlayerIds?: string[];
  declaredInterestPlayerIds?: string[];

  // AI Transfer Repeat Offer Cooldown (Requirement 7)
  recentOffersCooldown?: Record<string, string>; // key: `${buyerClubId}_${playerId}`, value: ISO date string

  // Board Objectives & Multi-Year Stature Tracking (Requirement 11)
  consecutiveFailedObjectiveYears?: number;
  objectiveWarningIssuedSeason?: string;

  // Transfer Deadline Day Hourly Ticking (Requirement 17)
  deadlineHoursRemaining?: number; // e.g. 12, 10, 8... 0
  deadlineCurrentHour?: number;    // e.g. 10 (10:00), 12, 14, 23 (23:00)
  isManagerFreeAgent?: boolean;
  managerJobOffers?: ManagerJobOffer[];
  smartphone?: SmartphoneState;

  // Dedicated Ballon d'Or Ceremony Event (Requirement 2)
  activeBallonDorCeremony?: {
    year: number;
    date: string;
    stage: 'nominees' | 'gala' | 'awarded';
    nominees: BallonDorCandidate[];
    winner: BallonDorCandidate;
    rankings: BallonDorCandidate[];
  } | null;
  ballonDorHistory?: {
    year: number;
    winnerId: string;
    winnerName: string;
    winnerClubName: string;
    points: number;
    rankings: BallonDorCandidate[];
  }[];
  dismissedPreSeasonBannerYear?: number;
  seasonalTerminations?: Record<string, number>;
  monthlyCashflowHistory?: Array<{
    month: string;
    clubId: string;
    gateReceipts: number;
    tvAndSponsor: number;
    wagesPaid: number;
    netCashflow: number;
    budgetImpact?: number;
    closingBudget: number;
  }>;
  financialLedger?: FinancialLedgerEntry[];
  seasonStartingBudgets?: Record<string, number>;
  interviewHistory?: {
    id: string;
    fixtureId: string;
    date: string;
    opponentName: string;
    scoreStr: string;
    qa: Array<{ question: string; answer: string; category?: string }>;
    headline: string;
    trustDelta: number;
    boardDelta: number;
  }[];
  transferRumors?: TransferRumor[];
  transferInterviews?: TransferInterviewRequest[];
  emittedTransferNewsKeys?: string[];
  processedStatMatchIds?: string[];
  processedMatchIds?: string[];
  opponentAnalysisCache?: Record<string, OpponentAnalysisReport>;
  archivedFixtures?: MatchFixture[];

  // National Team Manager Career (代表監督キャリア)
  fifaRankings?: FIFAWorldRankingEntry[];
  nationalTeams?: Record<string, NationalTeamRecord>;
  nationalOffers?: NationalTeamOffer[];
  declinedNationalOffers?: Record<string, string>;
  nationalManager?: NationalTeamManagerState | null;
  nationalCompetitions?: NationalCompetitionsState;
  nationalFixtures?: MatchFixture[];
  nationalInterviews?: NationalInterviewRequest[];
  internationalWindows?: InternationalMatchWindow[];
  processedInternationalWindowIds?: string[];
  processedFifaMatchIds?: string[];
  nationalFriendlyInvitations?: NationalFriendlyInvitation[];
  lastNationalOfferEvalDate?: string;
  managerHistory?: {
    trophiesWon?: Array<{
      id: string;
      season: string;
      competition: string;
      competitionName: string;
      clubId: string;
      clubName: string;
      date: string;
    }>;
  };
  activeLiveMatch?: LiveMatchSnapshot | null;
  playerPromises?: PlayerPromiseRecord[];
  sponsorContracts?: SponsorContract[];
  seasonSummaries?: Record<string, SeasonSummaryData>;
  pendingSeasonSummarySeasonId?: string | null;
  squadEventLedger?: SquadEventRecord[];
  seasonStartingSquadCounts?: Record<string, number>;
  tutorialCompleted?: boolean;
  matchViewMode?: MatchViewingMode;

  // 16 Realism Systems state (all optional for full backward compatibility)
  clubStaff?: ClubStaffMember[];
  staffMarket?: ClubStaffMember[];
  retiredCoachPool?: ClubStaffMember[];
  ticketPriceLevel?: number; // €15 - €120 avg ticket price override
  youthRescoutCountBySeason?: Record<string, number>;
  squadRegistration?: {
    clubId: string;
    season: string;
    registeredPlayerIds: string[];
    maxSeniorSlots: number;
    maxForeignSlots: number;
    minHomegrownSlots: number;
    lockedAtDate?: string;
  };
  buybackClauses?: BuybackClauseRecord[];
  playerContractClauses?: Record<string, PlayerContractClauseConfig>;
  managerContract?: ManagerContractInfo;
  ffpAudit?: {
    season: string;
    wageRatioPct: number;
    netTransferSpend: number;
    status: 'compliant' | 'warning' | 'registration_limit' | 'sanctioned';
    fineApplied: number;
    pointsDeducted: number;
    lastCheckedDate: string;
  };
  cupDrawHistory?: Record<string, {
    cupId: string;
    cupName: string;
    roundLabel: string;
    drawnDate: string;
    pairings: Array<{ homeClubId: string; awayClubId: string; homeName: string; awayName: string }>;
  }>;
  deadlineRushOffersTriggeredDate?: string;
}

export interface ClubStaffMember {
  id: string;
  name: string;
  role: 'coach' | 'scout' | 'doctor';
  rating: number; // 1-100
  specialty: string;
  monthlySalary: number;
  hiredDate?: string;
  isRetiredLegend?: boolean;
  formerPlayerId?: string;
  age: number;
  nationality: string;
}

export interface BuybackClauseRecord {
  id: string;
  playerId: string;
  playerName: string;
  sellerClubId: string; // club holding the buy-back right
  buyerClubId: string;
  buybackFee: number;
  expiresDate: string;
  agreedDate: string;
  status: 'active' | 'exercised' | 'expired';
}

export interface PlayerContractClauseConfig {
  autoExtendAppsThreshold?: number;
  autoExtendYears?: number;
  relegationReleaseFee?: number;
  autoExtendedSeason?: string;
  relegationClauseTriggered?: boolean;
}

export interface ManagerContractInfo {
  clubId: string;
  annualSalary: number;
  signedDate: string;
  endDate: string;
  yearsRemaining: number;
  releaseClause: number;
  minimumTarget: string;
  renewalBonus: number;
  autoRenewIfTargetMet: boolean;
}

export type MatchViewingMode = 'normal' | 'highlights_only' | 'instant_result';

export type FinancialLedgerCategory =
  | 'transfer_in'
  | 'transfer_out'
  | 'severance'
  | 'preseason_reward'
  | 'sponsor_contract'
  | 'prize_bonus'
  | 'monthly_operating'
  | 'event_adjustment'
  | 'budget_rebalance'
  | 'season_adjustment';

export interface FinancialLedgerEntry {
  id: string;
  date: string;
  season: string;
  clubId: string;
  category: FinancialLedgerCategory;
  amount: number;
  balanceAfter: number;
  description: string;
  relatedPlayerId?: string;
  relatedClubId?: string;
  meta?: {
    gateReceipts?: number;
    tvAndSponsor?: number;
    wagesPaid?: number;
    netCashflow?: number;
    grossTransferFee?: number;
  };
}

export interface PlayerPromiseRecord {
  id: string;
  playerId: string;
  playerName: string;
  clubId: string;
  promiseType: 'next_match_starter' | 'playing_time_minutes';
  createdDate: string;
  deadlineDate?: string;
  targetMinutes?: number;
  accumulatedMinutes?: number;
  targetMatches?: number;
  matchesChecked?: number;
  sourceEventId?: string;
  sourceEmailId?: string;
  status: 'active' | 'fulfilled' | 'broken' | 'excused';
  resolvedDate?: string;
  resolutionNote?: string;
}

export interface SponsorContract {
  id: string;
  sponsorName: string;
  clubId: string;
  seasonSigned: string;
  signedDate: string;
  durationYears: number;
  yearsRemaining: number;
  annualPayout: number;
  totalValue: number;
  nextPayoutDate: string;
  objectiveLabel: string;
  objectiveBonus: number;
  paidDates: string[];
  status: 'active' | 'completed';
}

export interface SeasonSummaryAwardPlayer {
  playerId: string;
  playerName: string;
  clubId: string;
  clubName: string;
  position: Position;
  slotPosition?: Position;
  shirtNumber?: number;
  isMvp?: boolean;
  ovr: number;
  appearances: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  avgRating: number;
}

export interface LeagueBestXiSnapshot {
  leagueKey: string;
  leagueName: string;
  formation: FormationName;
  criteria: string;
  mvpPlayerId?: string;
  players: SeasonSummaryAwardPlayer[];
}

export interface SeasonSummaryData {
  season: string;
  userClubId: string;
  userClubName: string;
  leagueKey: LeagueKey;
  leagueName: string;
  userLeagueFinish: number;
  userLeaguePoints: number;
  userLeagueRecord: { played: number; won: number; drawn: number; lost: number; goalsFor: number; goalsAgainst: number };
  leagueChampions: Record<string, { leagueName: string; clubId: string; clubName: string; points: number }>;
  cupChampions: Record<string, { competitionId: string; competitionName: string; championClubId: string; championClubName: string; runnerUpClubId?: string; runnerUpClubName?: string }>;
  emperorsCupChampion?: { clubId: string; clubName: string; runnerUpClubName?: string; finalScore?: string };
  emperorsCupMvp?: SeasonSummaryAwardPlayer;
  emperorsCupBestXi?: SeasonSummaryAwardPlayer[];
  leagueMvp?: SeasonSummaryAwardPlayer;
  leagueTopScorer?: SeasonSummaryAwardPlayer;
  leagueTopAssister?: SeasonSummaryAwardPlayer;
  leagueYoungPlayer?: SeasonSummaryAwardPlayer;
  leagueBestXi?: SeasonSummaryAwardPlayer[];
  leagueBestXiFormation?: FormationName;
  leagueBestXiByLeague?: Record<string, LeagueBestXiSnapshot>;
  leagueAwardsByLeague?: Record<string, {
    leagueMvp?: SeasonSummaryAwardPlayer;
    leagueTopScorer?: SeasonSummaryAwardPlayer;
    leagueTopAssister?: SeasonSummaryAwardPlayer;
    leagueYoungPlayer?: SeasonSummaryAwardPlayer;
  }>;
  growthHighlights?: Array<{
    playerId: string;
    playerName: string;
    position: string;
    age: number;
    ovr: number;
    delta: number;
  }>;
  clubTopScorer?: {
    playerId: string;
    playerName: string;
    position: string;
    goals: number;
    assists: number;
    appearances: number;
  };
  clubLeagueTopScorer?: {
    playerId: string;
    playerName: string;
    position: string;
    goals: number;
    assists: number;
    appearances: number;
  };
  clubCupResult?: {
    competitionName: string;
    roundLabel: string;
    lastOpponentName?: string;
    lastScore?: string;
    isChampion?: boolean;
  };
  clubCupResults?: Array<{
    competitionId: string;
    competitionName: string;
    roundLabel: string;
    lastOpponentName?: string;
    lastScore?: string;
    isChampion: boolean;
  }>;
  finalStandingsTop10?: StandingsRow[];
  financialSummary: {
    startingBudget: number;
    endingBudget: number;
    endingBudgetBeforeBonus?: number;
    rolloverPrizeAdjustment?: number;
    rolloverPrizeBonus?: number;
    rolloverMaintenanceDeduction?: number;
    rolloverPrizeLabel?: string;
    nextSeasonStartingBudget?: number;
    transferInSpend: number;
    transferOutIncome: number;
    prizeAndSponsorIncome: number;
    weeklyWageBill: number;
    severancePaid?: number;
    operatingGateReceipts?: number;
    operatingTvAndSponsor?: number;
    operatingWagesPaid?: number;
    operatingNetCashflow?: number;
    monthlyBudgetImpact?: number;
    otherBudgetDelta?: number;
    usedLedger?: boolean;
  };
  managerGrade: 'S' | 'A+' | 'A' | 'B+' | 'B' | 'C' | 'D';
  managerComment: string;
  isRelegated?: boolean;
  isPromoted?: boolean;
  departures?: Array<{
    playerId: string;
    playerName: string;
    position: string;
    age: number;
    reason: '移籍' | '契約満了' | '契約解除' | '引退' | 'レンタル満了' | '編成調整';
    destinationName: string;
    date: string;
  }>;
  squadAudit?: {
    prevCount: number;
    arrivals: number;
    departures: number;
    rescued: number;
    transferIns?: number;
    loanIns?: number;
    freeIns?: number;
    scoutSignings?: number;
    youthPromotions?: number;
    unexplained?: number;
    currentCount: number;
    reconciled: boolean;
  };
  generatedAt: string;
}

export type SquadEventReason =
  | 'transfer_in'
  | 'loan_in'
  | 'free_in'
  | 'scout_sign'
  | 'youth_promote'
  | 'rescue'
  | 'transfer_out'
  | 'loan_out'
  | 'loan_return'
  | 'release'
  | 'contract_expiry'
  | 'retirement'
  | 'squad_adjust';

export interface SquadEventRecord {
  id: string;
  season: string;
  date: string;
  clubId: string;
  playerId: string;
  playerName: string;
  position: string;
  age: number;
  direction: 'in' | 'out';
  reason: SquadEventReason;
  counterpartyName?: string;
}

export interface ManagerJobOffer {
  id: string;
  date: string;
  clubId: string;
  clubName: string;
  leagueKey: LeagueKey;
  leagueName: string;
  tier: 'Elite' | 'Upper' | 'Mid' | 'Lower';
  weeklyWage: number;
  contractYears: number;
  transferBudget: number;
  wageBudget: number;
  target: string;
  fanExpectation: string;
  status: 'pending' | 'accepted' | 'declined';
  message: string;
  reason?: string;
  reputationRequired?: number;
  negotiationCount?: number;
  wageNegotiated?: boolean;
}

export type UnexpectedEventCategory = 'club_internal' | 'match_related' | 'transfer_related' | 'board_management' | 'manager_related';

export interface UnexpectedEventChoice {
  id: string;
  label: string;
  description: string;
  effects: {
    moraleDelta?: number;
    managerTrustDelta?: number;
    boardConfidenceDelta?: number;
    fanApprovalDelta?: number;
    budgetDelta?: number;
    fatigueDelta?: number;
    nextSeasonTargetBoost?: boolean;
    tradeoffLabel?: string;
    riskTag?: string;
    isRisky?: boolean;
    benefitTags?: string[];
    newsHeadline?: string;
  };
}

export interface UnexpectedEvent {
  id: string;
  templateId?: string;
  date: string;
  category: UnexpectedEventCategory;
  categoryLabel: string;
  title: string;
  description: string;
  relatedPlayerId?: string;
  relatedPlayerName?: string;
  choices: UnexpectedEventChoice[];
  resolvedChoiceId?: string;
  resolvedDate?: string;
  resolvedOutcomeSummary?: string;
}

export interface ScoutProspect {
  id: string;
  name: string;
  age: number;
  birthDate: string;
  nationality: string;
  originRegion: string;
  schoolOrAcademy?: string;
  position: Position;
  altPositions: Position[];
  preferredFoot: '右' | '左' | '両足';
  ovr: number;
  potential: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  gk: number;
  marketValue: number;
  wage: number;
  playstyle: PlayStyle;
  personality: PlayerPersonality;
  scoutReport: string;
  isGenerationalTalent?: boolean;
  isType2Eligible?: boolean;
}

export interface BallonDorCandidate {
  rank: number;
  playerId: string;
  playerName: string;
  clubId: string;
  clubName: string;
  nationality: string;
  position: Position;
  age: number;
  ovr: number;
  goals: number;
  assists: number;
  avgRating: number;
  trophiesCount: number;
  winProbability: number;
  summary: string;
  points?: number;
}

// =====================================================================
// Pre-Match Opponent Analysis (試合前 対戦相手分析)
// =====================================================================
export interface OpponentAnalysisReport {
  fixtureId: string;
  opponentClubId: string;
  opponentName: string;
  updatedDate: string;
  isNationalTeamMatch?: boolean;
  confidenceScore: number; // 0-100
  confidenceLabel: '高' | '中' | '低' | 'High' | 'Medium' | 'Low' | 'Alta' | 'Media' | 'Baja';
  // 1. 基本戦術 (Basic Tactics)
  basicTactics: {
    attackingStyle: string;
    defensiveStyle: string;
    buildUpRoute: string;
    pressingIntensity: string;
    defensiveLineHeight: string;
    transitionTendency: string;
    possessionVsDirect: string;
    summary: string;
  };
  // 2. 攻撃分析 (Attack Analysis)
  attackAnalysis: {
    centerVsFlank: string;
    crossFrequency: string;
    longBallBehindLine: string;
    fastBreakVsPossession: string;
    buildUpRoute: string;
    highlights: string[];
  };
  // 3. 守備分析 (Defense Analysis)
  defenseAnalysis: {
    pressTrigger: string;
    blockHeight: string;
    markType: string;
    centralVsFlankProtection: string;
    counterVulnerability: string;
    highlights: string[];
  };
  // 4. 試合中の戦術変更予測 (In-Match Tactical Shift Predictions)
  inMatchTacticalShifts: {
    whenLeading: string;
    whenTrailing: string;
    secondHalfPressShift: string;
    balanceChanges: string;
    scenarios: string[];
  };
  // 5. 後半の交代策予測 (Second-Half Substitution Tendency Predictions)
  secondHalfSubPredictions: {
    headline: string;
    noteDisclaimer: string;
    offensiveTendency: string;
    defensiveTendency: string;
    speedAndHeightTendency: string;
    fatigueCoverTendency: string;
    predictedImpactProfiles: string[];
  };
  // 6. 相手の弱点と攻略方法 (Weaknesses & Tactical Countermeasures)
  weaknessesAndCounters: {
    weaknesses: string[];
    recommendedAttackRoutes: string[];
    defensivePrecautions: string[];
    recommendedTacticalCounters: string[];
  };
  confirmedInfo: string[];
  predictedInfo: string[];
}

// =====================================================================
// National Team Manager Career & World Competitions (代表監督キャリア)
// =====================================================================
export type ConfederationCode = 'UEFA' | 'CONMEBOL' | 'AFC' | 'CAF' | 'CONCACAF' | 'OFC';

export interface FIFAWorldRankingEntry {
  nationCode: string;
  nationName: string;
  flag: string;
  confederation: ConfederationCode;
  points: number;
  previousPoints?: number;
  pointDelta?: number;
  rank: number;
  previousRank: number;
  rankDelta: number; // +up, -down
  matchesPlayed: number;
  lastWindowRecord?: { wins: number; draws: number; losses: number; matches: number };
  lastUpdatedDate?: string;
  rankingStatus?: 'provisional' | 'official';
  provisionalPointsDelta?: number;
  lastMatchResultSummary?: string;
  recentForm: ('W' | 'D' | 'L')[];
  history: { date: string; rank: number; points: number }[];
}

export interface NationalFriendlyInvitation {
  id: string;
  createdDate: string;
  windowId: string;
  windowLabel: string;
  proposedDate: string;
  requestingNationCode: string;
  requestingNationName: string;
  requestingFlag: string;
  confederation: ConfederationCode;
  opponentFifaRank: number;
  hostType: 'home' | 'away';
  hostCity: string;
  matchType: 'friendly';
  message: string;
  reasonSummary: string;
  status: 'pending' | 'held' | 'accepted' | 'declined';
  fixtureId?: string;
}

export interface NationalTeamRecord {
  code: string;
  name: string;
  shortName: string;
  flag: string;
  confederation: ConfederationCode;
  primaryColor: string;
  secondaryColor: string;
  currentManagerName: string;
  formation: FormationName;
  tactics: TeamTactics;
  squadPlayerIds: string[];
  announcedPlayerIds?: string[];
  isSquadAnnounced?: boolean;
  poolStatus?: 'complete' | 'partial' | 'non_playable_template';
  reputation: number;
  expectation: string;
}

export interface NationalTeamOffer {
  id: string;
  date: string;
  nationCode: string;
  nationName: string;
  flag: string;
  confederation: ConfederationCode;
  fifaRank: number;
  currentManagerName: string;
  squadStrengthOvr: number;
  targetObjective: string;
  contractYears: number;
  offerReason: string;
  expectedResult: string;
  tier: 'elite' | 'strong' | 'mid' | 'developing';
  status: 'pending' | 'accepted_sole' | 'accepted_dual' | 'declined' | 'expired';
}

export interface InternationalMatchWindow {
  id: string;
  label: string;
  seasonId: string;
  startDate: string;
  endDate: string;
  matchDates: string[];
  purpose: 'friendly' | 'world_cup_qualifiers' | 'continental_qualifiers' | 'nations_league' | 'world_cup' | 'continental_cup';
  maxSquadSize: 23 | 26;
  announcementDeadline: string;
}

export interface NationalTeamManagerState {
  activeNationCode: string;
  nationName: string;
  flag: string;
  confederation: ConfederationCode;
  mode: 'sole' | 'dual';
  appointedDate: string;
  contractEndDate: string;
  targetObjective: string;
  boardConfidence: number;
  matchesManaged: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  startingFifaRank: number;
  trophies: string[];
  worldCupHistory: { year: number; finish: string; record: string }[];
  continentalHistory: { year: number; tournamentName: string; finish: string }[];
  tactics: TeamTactics;
  calledUpPlayerIds: string[];
  isSquadAnnounced: boolean;
  announcedWindowId?: string;
  status: 'active' | 'resigned' | 'dismissed' | 'expired';
}

export interface NationalTournamentGroupRow {
  nationCode: string;
  nationName: string;
  flag: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
}

export interface NationalTournamentGroup {
  groupId: string;
  groupName: string;
  nationCodes: string[];
  standings: NationalTournamentGroupRow[];
}

export interface NationalTournamentStageMatch {
  id: string;
  stage: 'qualifiers' | 'group_stage' | 'r16' | 'qf' | 'sf' | 'third_place' | 'final';
  stageLabel: string;
  date: string;
  homeNationCode: string;
  awayNationCode: string;
  homeScore?: number;
  awayScore?: number;
  winnerNationCode?: string;
  penaltyHome?: number;
  penaltyAway?: number;
  status: 'scheduled' | 'finished';
  fixtureId?: string;
}

export interface WorldCupDrawState {
  year: number;
  drawDate: string;
  completed: boolean;
  pots: { potNumber: 1 | 2 | 3 | 4; nationCodes: string[] }[];
  groups: NationalTournamentGroup[];
}

export interface NationalTournamentCompetition {
  id: string;
  type: 'world_cup' | 'world_cup_qualifiers' | 'euro' | 'euro_qualifiers' | 'nations_league' | 'asian_cup' | 'asian_cup_qualifiers' | 'afcon' | 'afcon_qualifiers' | 'copa_america' | 'gold_cup' | 'gold_cup_qualifiers' | 'ofc_nations_cup';
  name: string;
  confederation?: ConfederationCode | 'FIFA';
  year: number;
  startDate: string;
  endDate: string;
  status: 'upcoming' | 'draw_completed' | 'qualifiers' | 'group_stage' | 'knockout' | 'completed';
  groups: NationalTournamentGroup[];
  matches: NationalTournamentStageMatch[];
  participantNationCodes: string[];
  championNationCode?: string;
  runnerUpNationCode?: string;
  thirdPlaceNationCode?: string;
  goldenBootPlayer?: { playerId?: string; playerName: string; nationName: string; goals: number };
  mvpPlayer?: { playerId?: string; playerName: string; nationName: string; rating: number };
  drawState?: WorldCupDrawState;
}

export interface NationalCompetitionsState {
  worldCups: Record<number, NationalTournamentCompetition>;
  continentalCups: Record<string, NationalTournamentCompetition>;
  qualifiers: Record<string, NationalTournamentCompetition>;
  activeCompetitionId?: string;
}

export interface NationalInterviewChoice {
  id: string;
  label: string;
  quote: string;
  moraleDelta: number;
  confidenceDelta: number;
  effectSummary: string;
}

export interface NationalInterviewRequest {
  id: string;
  date: string;
  nationCode: string;
  topic: 'squad_announcement' | 'omitted_star' | 'world_cup_expectations' | 'post_match_defeat' | 'draw_reaction';
  question: string;
  mediaSource: string;
  choices: NationalInterviewChoice[];
  status: 'pending' | 'answered';
  chosenLabel?: string;
  answerQuote?: string;
}
