import {
  BuybackClauseRecord,
  Club,
  ClubStaffMember,
  CupKey,
  GameWorldState,
  ManagerContractInfo,
  Player,
  PlayerContractClauseConfig
} from '../types/game';
import { computeClubExactWageSpend, calculateRealisticPlayerWage } from './wageEngine';
import { assignAvailableShirtNumber } from '../data/youthGenerator';
import { addDays } from './dateEngine';

// ---------------------------------------------------------------------------
// 1. Derby & Rivalry Detection
// ---------------------------------------------------------------------------
export interface DerbyInfo {
  isDerby: boolean;
  nameJa: string;
  nameEn: string;
  nameEs: string;
  intensity: 'classic' | 'city' | 'historic';
  confidenceMultiplier: number;
  fanApprovalMultiplier: number;
  attendanceBoost: number;
}

const DERBY_PAIRS: Array<{
  clubs: [string, string];
  nameJa: string;
  nameEn: string;
  nameEs: string;
  intensity: DerbyInfo['intensity'];
}> = [
  { clubs: ['barcelona', 'real_madrid'], nameJa: 'エル・クラシコ', nameEn: 'El Clásico', nameEs: 'El Clásico', intensity: 'classic' },
  { clubs: ['real_madrid', 'atletico_madrid'], nameJa: 'マドリード・ダービー', nameEn: 'Derbi Madrileño', nameEs: 'Derbi Madrileño', intensity: 'city' },
  { clubs: ['barcelona', 'espanyol'], nameJa: 'バルセロナ・ダービー', nameEn: 'Derbi Barceloní', nameEs: 'Derbi Barceloní', intensity: 'city' },
  { clubs: ['sevilla', 'real_betis'], nameJa: 'セビージャ・ダービー', nameEn: 'El Gran Derbi', nameEs: 'El Gran Derbi', intensity: 'classic' },
  { clubs: ['arsenal', 'tottenham'], nameJa: 'ノースロンドン・ダービー', nameEn: 'North London Derby', nameEs: 'Derbi del Norte de Londres', intensity: 'classic' },
  { clubs: ['man_united', 'man_city'], nameJa: 'マンチェスター・ダービー', nameEn: 'Manchester Derby', nameEs: 'Derbi de Mánchester', intensity: 'city' },
  { clubs: ['man_united', 'liverpool'], nameJa: 'ナショナル・ダービー', nameEn: 'North West Derby', nameEs: 'Clásico Inglés', intensity: 'classic' },
  { clubs: ['liverpool', 'everton'], nameJa: 'マージーサイド・ダービー', nameEn: 'Merseyside Derby', nameEs: 'Derbi de Merseyside', intensity: 'city' },
  { clubs: ['chelsea', 'arsenal'], nameJa: 'ビッグロンドン・ダービー', nameEn: 'London Derby', nameEs: 'Derbi de Londres', intensity: 'historic' },
  { clubs: ['bayern', 'dortmund'], nameJa: 'デア・クラシカー', nameEn: 'Der Klassiker', nameEs: 'Der Klassiker', intensity: 'classic' },
  { clubs: ['milan', 'inter'], nameJa: 'ミラノ・ダービー', nameEn: 'Derby della Madonnina', nameEs: 'Derbi de Milán', intensity: 'classic' },
  { clubs: ['juventus', 'inter'], nameJa: 'イタリア・ダービー', nameEn: "Derby d'Italia", nameEs: 'Derbi de Italia', intensity: 'classic' },
  { clubs: ['roma', 'lazio'], nameJa: 'ローマ・ダービー', nameEn: 'Derby della Capitale', nameEs: 'Derbi de Roma', intensity: 'classic' },
  { clubs: ['psg', 'marseille'], nameJa: 'ル・クラスィク', nameEn: 'Le Classique', nameEs: 'Le Classique', intensity: 'classic' },
  { clubs: ['gamba-osaka', 'cerezo-osaka'], nameJa: '大阪ダービー', nameEn: 'Osaka Derby', nameEs: 'Derbi de Osaka', intensity: 'city' },
  { clubs: ['fc-tokyo', 'tokyo-verdy'], nameJa: '東京ダービー', nameEn: 'Tokyo Derby', nameEs: 'Derbi de Tokio', intensity: 'city' },
  { clubs: ['kashima-antlers', 'urawa-reds'], nameJa: 'ナショナル・ダービー', nameEn: 'J.League Classic', nameEs: 'Clásico de la J.League', intensity: 'historic' },
  { clubs: ['avispa-fukuoka', 'sagan-tosu'], nameJa: '九州ダービー', nameEn: 'Kyushu Derby', nameEs: 'Derbi de Kyushu', intensity: 'historic' },
  { clubs: ['galatasaray', 'fenerbahce'], nameJa: 'イスタンブール・ダービー', nameEn: 'Intercontinental Derby', nameEs: 'Derbi Intercontinental', intensity: 'classic' },
  { clubs: ['sl_benfica', 'fc_porto'], nameJa: 'オ・クラシコ', nameEn: 'O Clássico', nameEs: 'O Clássico', intensity: 'classic' },
  { clubs: ['afc_ajax', 'feyenoord'], nameJa: 'デ・クラシケル', nameEn: 'De Klassieker', nameEs: 'De Klassieker', intensity: 'classic' }
];

export function detectDerbyMatch(homeClubId?: string, awayClubId?: string): DerbyInfo {
  if (!homeClubId || !awayClubId) {
    return { isDerby: false, nameJa: '', nameEn: '', nameEs: '', intensity: 'historic', confidenceMultiplier: 1, fanApprovalMultiplier: 1, attendanceBoost: 0 };
  }
  const hit = DERBY_PAIRS.find(
    d => (d.clubs[0] === homeClubId && d.clubs[1] === awayClubId) || (d.clubs[1] === homeClubId && d.clubs[0] === awayClubId)
  );
  if (!hit) {
    return { isDerby: false, nameJa: '', nameEn: '', nameEs: '', intensity: 'historic', confidenceMultiplier: 1, fanApprovalMultiplier: 1, attendanceBoost: 0 };
  }
  return {
    isDerby: true,
    nameJa: hit.nameJa,
    nameEn: hit.nameEn,
    nameEs: hit.nameEs,
    intensity: hit.intensity,
    confidenceMultiplier: hit.intensity === 'classic' ? 1.65 : 1.35,
    fanApprovalMultiplier: hit.intensity === 'classic' ? 1.8 : 1.4,
    attendanceBoost: hit.intensity === 'classic' ? 0.14 : 0.09
  };
}

// ---------------------------------------------------------------------------
// 2. Injury & Medical Recovery Info
// ---------------------------------------------------------------------------
export function getMedicalRecoveryDaysEstimate(
  daysRemaining: number,
  medicalFacilityLv: number,
  staff: ClubStaffMember[] = []
): { effectiveDays: number; doctorBonusPct: number; facilityBonusPct: number } {
  const facilityBonusPct = Math.max(0, (Math.max(1, medicalFacilityLv) - 1) * 10);
  const topDoctor = staff.filter(s => s.role === 'doctor').sort((a, b) => b.rating - a.rating)[0];
  const doctorBonusPct = topDoctor ? Math.round((topDoctor.rating - 50) * 0.4) : 0;
  const speedMult = 1 + (facilityBonusPct + Math.max(0, doctorBonusPct)) / 100;
  return {
    effectiveDays: Math.max(1, Math.ceil(daysRemaining / speedMult)),
    doctorBonusPct: Math.max(0, doctorBonusPct),
    facilityBonusPct
  };
}

export function getPlayerInjuryReturnDate(currentDate: string, daysRemaining: number): string {
  return addDays(currentDate, Math.max(1, Math.round(daysRemaining)));
}

// ---------------------------------------------------------------------------
// 3. Staff Market (Coach / Scout / Doctor) + Retired Legend Conversion
// ---------------------------------------------------------------------------
export function buildDefaultStaffMarket(club: Club | undefined, seedDate: string): ClubStaffMember[] {
  const isJ = club && ['j1-league', 'j2-league', 'j3-league'].includes(club.league);
  const baseSalary = isJ ? 12_000 : club && ['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1'].includes(club.league) ? 95_000 : 38_000;
  const stamp = (seedDate || '2026-07-01').slice(0, 7);
  return [
    {
      id: `staff_coach_1_${stamp}`,
      name: isJ ? '高橋 誠一' : 'Marco Bellini',
      role: 'coach',
      rating: isJ ? 76 : 86,
      specialty: '攻撃戦術・若手育成',
      monthlySalary: Math.round(baseSalary * 1.0),
      age: 44,
      nationality: isJ ? '日本' : 'イタリア'
    },
    {
      id: `staff_coach_2_${stamp}`,
      name: isJ ? '中村 健司' : 'David Navarro',
      role: 'coach',
      rating: isJ ? 71 : 81,
      specialty: '守備組織・プレス強度',
      monthlySalary: Math.round(baseSalary * 0.8),
      age: 39,
      nationality: isJ ? '日本' : 'スペイン'
    },
    {
      id: `staff_scout_1_${stamp}`,
      name: isJ ? '佐藤 翔太' : 'Lucas Moreau',
      role: 'scout',
      rating: isJ ? 75 : 85,
      specialty: '南米・欧州U21発掘',
      monthlySalary: Math.round(baseSalary * 0.85),
      age: 41,
      nationality: isJ ? '日本' : 'フランス'
    },
    {
      id: `staff_doctor_1_${stamp}`,
      name: isJ ? '山本 優斗' : 'Dr. Henrik Lind',
      role: 'doctor',
      rating: isJ ? 78 : 88,
      specialty: '筋損傷リハビリ・予防',
      monthlySalary: Math.round(baseSalary * 1.15),
      age: 47,
      nationality: isJ ? '日本' : 'ドイツ'
    }
  ];
}

export function getStaffBonuses(staff: ClubStaffMember[] = []): {
  growthBonusPct: number;
  scoutAccuracyPct: number;
  recoveryBonusPct: number;
  monthlyPayroll: number;
} {
  const bestCoach = staff.filter(s => s.role === 'coach').sort((a, b) => b.rating - a.rating)[0];
  const bestScout = staff.filter(s => s.role === 'scout').sort((a, b) => b.rating - a.rating)[0];
  const bestDoctor = staff.filter(s => s.role === 'doctor').sort((a, b) => b.rating - a.rating)[0];
  return {
    growthBonusPct: bestCoach ? Math.max(4, Math.round((bestCoach.rating - 55) * 0.45)) : 0,
    scoutAccuracyPct: bestScout ? Math.max(5, Math.round((bestScout.rating - 55) * 0.5)) : 0,
    recoveryBonusPct: bestDoctor ? Math.max(5, Math.round((bestDoctor.rating - 55) * 0.5)) : 0,
    monthlyPayroll: staff.reduce((sum, s) => sum + (s.monthlySalary || 0), 0)
  };
}

export function hireClubStaffMember(state: GameWorldState, candidate: ClubStaffMember): { state: GameWorldState; ok: boolean; reason?: string } {
  const club = state.userClubId ? state.clubs[state.userClubId] : undefined;
  if (!club) return { state, ok: false, reason: 'no_club' };
  const currentStaff = state.clubStaff || [];
  if (currentStaff.length >= 6) return { state, ok: false, reason: 'staff_limit' };
  if (currentStaff.some(s => s.id === candidate.id)) return { state, ok: false, reason: 'already_hired' };
  const signFee = candidate.monthlySalary * 2;
  if ((club.transferBudget || 0) < signFee) return { state, ok: false, reason: 'insufficient_budget' };

  const hired: ClubStaffMember = { ...candidate, hiredDate: state.currentDate };
  return {
    ok: true,
    state: {
      ...state,
      clubs: {
        ...state.clubs,
        [club.id]: { ...club, transferBudget: Math.max(0, club.transferBudget - signFee) }
      },
      clubStaff: [...currentStaff, hired],
      staffMarket: (state.staffMarket || []).filter(s => s.id !== candidate.id),
      retiredCoachPool: (state.retiredCoachPool || []).filter(s => s.id !== candidate.id),
      news: [
        {
          id: `news_staff_hire_${state.currentDate}_${candidate.id}`,
          date: state.currentDate,
          headline: `【スタッフ契約】${candidate.name}氏が${hired.role === 'coach' ? 'コーチ' : hired.role === 'scout' ? 'スカウト' : 'チームドクター'}として就任`,
          body: `${club.name}は評価${candidate.rating}の${candidate.name}氏（専門: ${candidate.specialty}）と契約しました（契約金€${(signFee / 1000).toFixed(0)}k / 月給€${(candidate.monthlySalary / 1000).toFixed(0)}k）。`,
          category: 'board',
          relatedClubId: club.id,
          importance: 'low'
        },
        ...state.news
      ]
    }
  };
}

export function fireClubStaffMember(state: GameWorldState, staffId: string): GameWorldState {
  const currentStaff = state.clubStaff || [];
  const target = currentStaff.find(s => s.id === staffId);
  if (!target) return state;
  return {
    ...state,
    clubStaff: currentStaff.filter(s => s.id !== staffId),
    news: [
      {
        id: `news_staff_fire_${state.currentDate}_${staffId}`,
        date: state.currentDate,
        headline: `【スタッフ退任】${target.name}氏がクラブを退団`,
        body: `${target.name}氏とのスタッフ契約を終了しました。`,
        category: 'board',
        relatedClubId: state.userClubId || undefined,
        importance: 'low'
      },
      ...state.news
    ]
  };
}

// ---------------------------------------------------------------------------
// 4. Retirement Recommendation & Coach Conversion
// ---------------------------------------------------------------------------
export function recommendPlayerRetirement(state: GameWorldState, playerId: string): { state: GameWorldState; ok: boolean; reason?: string } {
  const p = state.players[playerId];
  const club = state.userClubId ? state.clubs[state.userClubId] : undefined;
  if (!p || !club || p.clubId !== club.id) return { state, ok: false, reason: 'invalid_player' };
  if (p.age < 32) return { state, ok: false, reason: 'too_young' };
  if (p.retirementAnnounced) return { state, ok: false, reason: 'already_announced' };

  const coachRating = Math.max(66, Math.min(90, Math.round(p.ovr * 0.92 + 5)));
  const monthlySalary = Math.max(15_000, Math.round((p.wage || 20_000) * 0.6));
  const coachCandidate: ClubStaffMember = {
    id: `retired_coach_${p.id}`,
    name: p.name,
    role: 'coach',
    rating: coachRating,
    specialty: p.position === 'GK' ? 'GK指導・コーチング' : p.position === 'CB' || p.position === 'CDM' ? '守備戦術・リーダーシップ' : '攻撃指導・メンタリング',
    monthlySalary,
    isRetiredLegend: true,
    formerPlayerId: p.id,
    age: p.age,
    nationality: p.nationality
  };

  return {
    ok: true,
    state: {
      ...state,
      players: {
        ...state.players,
        [playerId]: { ...p, retirementAnnounced: true }
      },
      retiredCoachPool: [
        coachCandidate,
        ...(state.retiredCoachPool || []).filter(c => c.formerPlayerId !== p.id)
      ],
      news: [
        {
          id: `news_ret_rec_${state.currentDate}_${playerId}`,
          date: state.currentDate,
          headline: `【引退勧告受諾】${p.name}が今季限りでの現役引退を決断`,
          body: `クラブからの打診を受け、${p.name}（${p.age}歳）は今季末での引退を発表しました。引退後はコーチ候補リストから指導者として登用可能です。`,
          category: 'board',
          relatedClubId: club.id,
          relatedPlayerId: playerId,
          importance: 'medium'
        },
        ...state.news
      ]
    }
  };
}

/**
 * Confirms end-of-season retirement AFTER user clicks OK in the confirmation dialog.
 * Player remains active, stays in the squad, and can play normally until season rollover.
 * Emits 1 news item and 1 smartphone SNS post ONLY upon confirmation.
 */
export function confirmPlayerRetirementEndOfSeason(
  state: GameWorldState,
  playerId: string,
  reason?: string
): { state: GameWorldState; ok: boolean; message: string } {
  const p = state.players[playerId];
  if (!p) return { state, ok: false, message: '選手が見つかりません' };
  if (p.isRetired) return { state, ok: false, message: 'すでに引退済みの選手です' };
  if (p.retirementAnnounced) {
    return { state, ok: true, message: `${p.name}はすでに今シーズン限りでの引退が確定しています。` };
  }

  const seasonEndYear = Number((state.season || '2026/27').split('/')[0]) + 1;
  const retireDate = `${seasonEndYear}-06-30`;
  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;
  const updatedPlayer: Player = {
    ...p,
    isRetired: false, // stays active & playable until end of season!
    retirementAnnounced: true,
    retirementDate: retireDate,
    retirementReason: reason || `クラブ・監督との面談を経て今シーズン限りで現役引退`
  };

  const retirementNews = {
    id: `news_retire_confirm_${state.currentDate}_${playerId}`,
    date: state.currentDate,
    headline: `【現役引退表明】${p.name}（${p.age}歳）、今シーズン限りでの現役引退を確定`,
    body: `${userClub?.name || 'クラブ'}所属の${p.name}が監督との面談を経て、今シーズン終了（${retireDate}）をもって現役引退することを正式に表明しました。シーズン最終戦まではこれまで通りスカッドに残り、公式戦へ出場可能です。`,
    category: 'board' as const,
    relatedClubId: userClub?.id,
    relatedPlayerId: p.id,
    importance: 'high' as const
  };

  const dedupNews = (state.news || []).filter(
    n => !(n.relatedPlayerId === playerId && (n.id?.startsWith('news_retire_confirm_') || n.id?.startsWith('news_ret_rec_') || /現役引退表明|引退勧告受諾/.test(n.headline || '')))
  );
  const nextSmartphone = state.smartphone
    ? {
        ...state.smartphone,
        newsFeed: [
          {
            id: `sns_retire_confirm_${state.currentDate}_${playerId}`,
            date: state.currentDate,
            title: `${p.name}が今シーズン限りで現役引退へ`,
            summary: `${p.name}（${p.age}歳）はシーズン終了までは通常どおり出場を続けます。ラストシーズンを全力で見届けよう。`,
            category: 'club' as const,
            relatedClubId: userClub?.id,
            relatedPlayerId: p.id,
            comments: [
              {
                id: `cmt_ret_${playerId}_0`,
                author: 'ゴール裏のタケシ',
                handle: '@takeshi_curva',
                avatar: { emoji: '👏', bgClass: 'bg-emerald-700' },
                authorRole: '自クラブサポ',
                sentiment: 'positive' as const,
                perspectiveLabel: '感謝・労い',
                text: `最後まで${p.name}の背中を押して、最高の形で送り出そう。`,
                likes: 412,
                reposts: 68,
                postedAt: '2m',
                wave: 1 as const
              }
            ],
            isRead: false
          },
          ...(state.smartphone.newsFeed || []).filter(
            post => !(post.relatedPlayerId === playerId && post.id?.startsWith('sns_retire_confirm_'))
          )
        ].slice(0, 60)
      }
    : state.smartphone;

  return {
    ok: true,
    message: `${p.name}は今シーズン限りでの引退が確定しました。シーズン終了までは通常どおり出場できます。`,
    state: {
      ...state,
      players: {
        ...state.players,
        [playerId]: updatedPlayer
      },
      news: [retirementNews, ...dedupNews].slice(0, 100),
      smartphone: nextSmartphone
    }
  };
}

/**
 * Cancels a scheduled end-of-season retirement before season rollover.
 * Removes the retirement badge and returns the player to normal active status.
 */
export function cancelScheduledPlayerRetirement(
  state: GameWorldState,
  playerId: string
): { state: GameWorldState; ok: boolean; message: string } {
  const p = state.players[playerId];
  if (!p) return { state, ok: false, message: '選手が見つかりません' };
  if (p.isRetired) return { state, ok: false, message: 'シーズン終了後の引退処理が完了しているため取り消せません' };
  if (!p.retirementAnnounced) return { state, ok: false, message: '引退確定は設定されていません' };

  const updatedPlayer: Player = {
    ...p,
    retirementAnnounced: false,
    retirementDate: undefined,
    retirementReason: undefined
  };

  const cleanedNews = (state.news || []).filter(
    n => !(n.relatedPlayerId === playerId && (n.id?.startsWith('news_retire_confirm_') || n.id?.startsWith('news_ret_rec_') || /現役引退表明|引退勧告受諾/.test(n.headline || '')))
  );
  const cleanedSmartphone = state.smartphone
    ? {
        ...state.smartphone,
        newsFeed: (state.smartphone.newsFeed || []).filter(
          post => !(post.relatedPlayerId === playerId && post.id?.startsWith('sns_retire_confirm_'))
        )
      }
    : state.smartphone;

  return {
    ok: true,
    message: `${p.name}の今シーズン限りでの引退確定を取り消しました。通常の選手に戻ります。`,
    state: {
      ...state,
      players: {
        ...state.players,
        [playerId]: updatedPlayer
      },
      news: cleanedNews,
      smartphone: cleanedSmartphone
    }
  };
}

// ---------------------------------------------------------------------------
// 5. FFP / Wage Ratio Regulation & Enforcement
// ---------------------------------------------------------------------------
export interface FFPEvaluation {
  annualWageBill: number;
  estimatedAnnualRevenue: number;
  wageRatioPct: number;
  netTransferSpend: number;
  status: 'compliant' | 'warning' | 'registration_limit' | 'sanctioned';
  fineAmount: number;
  pointsDeduction: number;
}

export function evaluateClubFFP(state: GameWorldState): FFPEvaluation {
  const club = state.userClubId ? state.clubs[state.userClubId] : undefined;
  if (!club) {
    return { annualWageBill: 0, estimatedAnnualRevenue: 1, wageRatioPct: 0, netTransferSpend: 0, status: 'compliant', fineAmount: 0, pointsDeduction: 0 };
  }
  const weeklySpend = computeClubExactWageSpend(club.id, state.players);
  const annualWageBill = weeklySpend * 52;
  const isTop5 = ['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1'].includes(club.league);
  const baseAnnualRev = Math.max(
    (club.wageBudget || weeklySpend || 100_000) * 52 * 1.48,
    (club.stadiumCapacity || 18_000) * (isTop5 ? 620 : 280) * (club.reputation / 75)
  );
  const seasonTransfers = (state.transferHistory || []).filter(t => t.managerClubId === club.id || t.buyerClubId === club.id || t.sellerClubId === club.id);
  const spend = seasonTransfers.filter(t => t.buyerClubId === club.id).reduce((s, t) => s + (t.fee || 0), 0);
  const income = seasonTransfers.filter(t => t.sellerClubId === club.id).reduce((s, t) => s + (t.fee || 0), 0);
  const netTransferSpend = spend - income;
  const adjustedRev = Math.max(1, baseAnnualRev + Math.max(0, income * 0.5));
  const wageRatioPct = Math.round((annualWageBill / adjustedRev) * 1000) / 10;

  let status: FFPEvaluation['status'] = 'compliant';
  let fineAmount = 0;
  let pointsDeduction = 0;
  if (wageRatioPct >= 95) {
    status = 'sanctioned';
    fineAmount = Math.round(annualWageBill * 0.05);
    pointsDeduction = 3;
  } else if (wageRatioPct >= 85) {
    status = 'registration_limit';
    fineAmount = Math.round(annualWageBill * 0.02);
  } else if (wageRatioPct >= 75) {
    status = 'warning';
  }

  return {
    annualWageBill,
    estimatedAnnualRevenue: Math.round(adjustedRev),
    wageRatioPct,
    netTransferSpend,
    status,
    fineAmount,
    pointsDeduction
  };
}

export function enforceFFPSanction(state: GameWorldState): GameWorldState {
  const club = state.userClubId ? state.clubs[state.userClubId] : undefined;
  if (!club) return state;
  const evalRes = evaluateClubFFP(state);
  const nextStandings = { ...state.standings };
  let deducted = 0;
  if (evalRes.pointsDeduction > 0 && nextStandings[club.league]) {
    nextStandings[club.league] = nextStandings[club.league].map(r => {
      if (r.clubId === club.id) {
        deducted = evalRes.pointsDeduction;
        return { ...r, points: Math.max(0, r.points - evalRes.pointsDeduction) };
      }
      return r;
    });
  }
  const nextBudget = Math.max(0, (club.transferBudget || 0) - evalRes.fineAmount);
  return {
    ...state,
    clubs: { ...state.clubs, [club.id]: { ...club, transferBudget: nextBudget } },
    standings: nextStandings,
    ffpAudit: {
      season: state.season,
      wageRatioPct: evalRes.wageRatioPct,
      netTransferSpend: evalRes.netTransferSpend,
      status: evalRes.status,
      fineApplied: evalRes.fineAmount,
      pointsDeducted: deducted,
      lastCheckedDate: state.currentDate
    }
  };
}

// ---------------------------------------------------------------------------
// 6. Squad Registration Quotas (Foreign / Homegrown / Senior Max 25)
// ---------------------------------------------------------------------------
export function getSquadRegistrationQuotas(club: Club | undefined): {
  maxSeniorSlots: number;
  maxForeignSlots: number;
  minHomegrownSlots: number;
  domesticCountry: string;
} {
  if (!club) return { maxSeniorSlots: 25, maxForeignSlots: 5, minHomegrownSlots: 4, domesticCountry: 'イングランド' };
  const isJ = ['j1-league', 'j2-league', 'j3-league'].includes(club.league);
  if (isJ) {
    return { maxSeniorSlots: 30, maxForeignSlots: 5, minHomegrownSlots: 4, domesticCountry: '日本' };
  }
  if (club.league === 'laliga' || club.league === 'segunda-division') {
    return { maxSeniorSlots: 25, maxForeignSlots: 5, minHomegrownSlots: 4, domesticCountry: 'スペイン' };
  }
  if (club.league === 'premier-league' || club.league === 'championship') {
    return { maxSeniorSlots: 25, maxForeignSlots: 17, minHomegrownSlots: 8, domesticCountry: 'イングランド' };
  }
  return { maxSeniorSlots: 25, maxForeignSlots: 8, minHomegrownSlots: 4, domesticCountry: club.country || '' };
}

export function togglePlayerRegistration(state: GameWorldState, playerId: string): { state: GameWorldState; ok: boolean; message: string } {
  const club = state.userClubId ? state.clubs[state.userClubId] : undefined;
  if (!club) return { state, ok: false, message: 'クラブ未所属です' };
  const quotas = getSquadRegistrationQuotas(club);
  const existing = state.squadRegistration?.clubId === club.id && state.squadRegistration?.season === state.season
    ? state.squadRegistration.registeredPlayerIds
    : club.playerIds
        .map(id => state.players[id])
        .filter(Boolean)
        .sort((a, b) => (b.ovr || 0) - (a.ovr || 0))
        .slice(0, quotas.maxSeniorSlots)
        .map(p => p.id);

  const isRegistered = existing.includes(playerId);
  let nextIds: string[];
  if (isRegistered) {
    nextIds = existing.filter(id => id !== playerId);
  } else {
    const p = state.players[playerId];
    if (!p) return { state, ok: false, message: '選手が見つかりません' };
    if (existing.length >= quotas.maxSeniorSlots && p.age > 21) {
      return { state, ok: false, message: `登録上限 (${quotas.maxSeniorSlots}名) に達しています` };
    }
    nextIds = [...existing, playerId];
  }

  return {
    ok: true,
    message: isRegistered ? '登録を解除しました' : 'リーグ戦に登録しました',
    state: {
      ...state,
      squadRegistration: {
        clubId: club.id,
        season: state.season,
        registeredPlayerIds: nextIds,
        maxSeniorSlots: quotas.maxSeniorSlots,
        maxForeignSlots: quotas.maxForeignSlots,
        minHomegrownSlots: quotas.minHomegrownSlots,
        lockedAtDate: state.currentDate
      }
    }
  };
}

// ---------------------------------------------------------------------------
// 7. Attendance & Ticket Pricing
// ---------------------------------------------------------------------------
export function computeMatchAttendanceAndGate(
  club: Club,
  ticketPrice: number,
  isDerby: boolean,
  fanApproval: number
): { attendance: number; fillRatePct: number; gateReceiptPerMatch: number; fanSatisfactionImpact: number } {
  const cap = club.stadiumCapacity || 18_000;
  const isTop5 = ['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1'].includes(club.league);
  const fairPrice = isTop5 ? 55 : club.division === 3 ? 18 : club.division === 2 ? 28 : 38;
  const priceRatio = ticketPrice / Math.max(10, fairPrice);
  const pricePenalty = priceRatio > 1 ? (priceRatio - 1) * 0.42 : (priceRatio - 1) * 0.14;
  const repBase = 0.48 + ((club.reputation || 65) - 50) * 0.009;
  const fanBoost = ((fanApproval || 60) - 50) * 0.003;
  const fillRate = Math.max(0.32, Math.min(0.99, repBase + fanBoost + (isDerby ? 0.14 : 0) - pricePenalty));
  const attendance = Math.round(cap * fillRate);
  const gateReceiptPerMatch = Math.round(attendance * ticketPrice);
  const fanSatisfactionImpact = priceRatio > 1.25 ? -2 : priceRatio < 0.85 ? +1 : 0;
  return {
    attendance,
    fillRatePct: Math.round(fillRate * 1000) / 10,
    gateReceiptPerMatch,
    fanSatisfactionImpact
  };
}

// ---------------------------------------------------------------------------
// 8. Buy-Back Clause Exercise
// ---------------------------------------------------------------------------
export function exerciseBuybackClause(state: GameWorldState, clauseId: string): { state: GameWorldState; ok: boolean; reason?: string } {
  const club = state.userClubId ? state.clubs[state.userClubId] : undefined;
  const clause = (state.buybackClauses || []).find(c => c.id === clauseId && c.status === 'active');
  if (!club || !clause || clause.sellerClubId !== club.id) return { state, ok: false, reason: 'invalid_clause' };
  const player = state.players[clause.playerId];
  if (!player || player.isRetired) return { state, ok: false, reason: 'player_unavailable' };
  if ((club.transferBudget || 0) < clause.buybackFee) return { state, ok: false, reason: 'insufficient_budget' };

  const currentOwner = state.clubs[player.clubId];
  const updatedClubs = { ...state.clubs };
  const assignedNum = assignAvailableShirtNumber(
    new Set(club.playerIds.map(id => state.players[id]?.shirtNumber || 0)),
    player.position === 'GK'
  );
  const nextWage = calculateRealisticPlayerWage(player, club);
  updatedClubs[club.id] = {
    ...club,
    transferBudget: Math.max(0, club.transferBudget - clause.buybackFee),
    playerIds: Array.from(new Set([...club.playerIds, player.id])),
    currentWageSpend: (club.currentWageSpend || 0) + nextWage
  };
  if (currentOwner && currentOwner.id !== club.id) {
    updatedClubs[currentOwner.id] = {
      ...currentOwner,
      transferBudget: (currentOwner.transferBudget || 0) + clause.buybackFee,
      playerIds: currentOwner.playerIds.filter(id => id !== player.id),
      currentWageSpend: Math.max(0, (currentOwner.currentWageSpend || 0) - (player.wage || 0))
    };
  }

  return {
    ok: true,
    state: {
      ...state,
      clubs: updatedClubs,
      players: {
        ...state.players,
        [player.id]: {
          ...player,
          clubId: club.id,
          currentClubId: club.id,
          shirtNumber: assignedNum,
          wage: nextWage,
          contractYears: 4,
          contractYearsRemaining: 4
        }
      },
      buybackClauses: (state.buybackClauses || []).map(c => c.id === clauseId ? { ...c, status: 'exercised' as const } : c),
      news: [
        {
          id: `news_buyback_${state.currentDate}_${player.id}`,
          date: state.currentDate,
          headline: `【買戻し条項行使】${player.name}が${club.name}へ電撃復帰！`,
          body: `${club.name}は買戻し条項（€${(clause.buybackFee / 1_000_000).toFixed(1)}M）を行使し、${player.name}を再獲得しました。`,
          category: 'transfer',
          relatedClubId: club.id,
          relatedPlayerId: player.id,
          importance: 'high'
        },
        ...state.news
      ]
    }
  };
}

// ---------------------------------------------------------------------------
// 9. Contract Clauses (Auto-extend on Apps / Relegation Release)
// ---------------------------------------------------------------------------
export function evaluateContractClauses(state: GameWorldState, isRelegated: boolean = false): { state: GameWorldState; triggeredCount: number } {
  const club = state.userClubId ? state.clubs[state.userClubId] : undefined;
  if (!club || !state.playerContractClauses) return { state, triggeredCount: 0 };
  let triggeredCount = 0;
  const nextPlayers = { ...state.players };
  const nextClauses: Record<string, PlayerContractClauseConfig> = { ...state.playerContractClauses };

  for (const [pid, cfg] of Object.entries(state.playerContractClauses)) {
    const p = nextPlayers[pid];
    if (!p || p.clubId !== club.id) continue;
    if (
      typeof cfg.autoExtendAppsThreshold === 'number' &&
      cfg.autoExtendedSeason !== state.season &&
      (p.stats?.appearances || 0) >= cfg.autoExtendAppsThreshold
    ) {
      const addY = cfg.autoExtendYears || 1;
      nextPlayers[pid] = {
        ...p,
        contractYears: (p.contractYears || 1) + addY,
        contractYearsRemaining: (p.contractYearsRemaining || p.contractYears || 1) + addY
      };
      nextClauses[pid] = { ...cfg, autoExtendedSeason: state.season };
      triggeredCount += 1;
    }
    if (isRelegated && cfg.relegationReleaseFee && !cfg.relegationClauseTriggered) {
      nextClauses[pid] = { ...nextClauses[pid], relegationClauseTriggered: true };
      nextPlayers[pid] = { ...nextPlayers[pid], releaseClause: cfg.relegationReleaseFee };
      triggeredCount += 1;
    }
  }
  return { state: { ...state, players: nextPlayers, playerContractClauses: nextClauses }, triggeredCount };
}

// ---------------------------------------------------------------------------
// 10. Cup Draw Ceremony Generator (Persisted Pairings)
// ---------------------------------------------------------------------------
export function runCupDrawCeremony(
  state: GameWorldState,
  cupId: CupKey,
  cupName: string,
  roundLabel: string = 'Round of 16'
): { state: GameWorldState; pairings: Array<{ homeClubId: string; awayClubId: string; homeName: string; awayName: string }> } {
  const userClub = state.userClubId ? state.clubs[state.userClubId] : undefined;
  const eligible = Object.values(state.clubs)
    .filter(c => {
      if (!c || c.id === 'free_agent' || c.isTournamentOnly) return false;
      if (cupId === 'ucl' || cupId === 'uel' || cupId === 'uecl') return !['j1-league', 'j2-league', 'j3-league'].includes(c.league);
      if (userClub) return c.country === userClub.country;
      return true;
    })
    .sort((a, b) => (b.reputation || 0) - (a.reputation || 0))
    .slice(0, 16);

  const pool = [...eligible];
  if (userClub && !pool.some(c => c.id === userClub.id) && pool.length >= 16) {
    pool[pool.length - 1] = userClub;
  }

  // Deterministic seeded shuffle by date + cupId
  let seed = 0;
  const seedStr = `${state.currentDate}_${cupId}_${roundLabel}`;
  for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const pairings: Array<{ homeClubId: string; awayClubId: string; homeName: string; awayName: string }> = [];
  for (let i = 0; i + 1 < pool.length; i += 2) {
    pairings.push({
      homeClubId: pool[i].id,
      awayClubId: pool[i + 1].id,
      homeName: pool[i].name,
      awayName: pool[i + 1].name
    });
  }

  const drawRecord = {
    cupId,
    cupName,
    roundLabel,
    drawnDate: state.currentDate,
    pairings
  };

  return {
    pairings,
    state: {
      ...state,
      cupDrawHistory: {
        ...(state.cupDrawHistory || {}),
        [cupId]: drawRecord
      },
      news: [
        {
          id: `news_cup_draw_${state.currentDate}_${cupId}`,
          date: state.currentDate,
          headline: `【抽選会結果】${cupName} ${roundLabel} 対戦カード決定！`,
          body: pairings.slice(0, 4).map(p => `${p.homeName} vs ${p.awayName}`).join(' / '),
          category: 'tournament',
          relatedClubId: state.userClubId || undefined,
          importance: 'medium'
        },
        ...state.news
      ]
    }
  };
}

// ---------------------------------------------------------------------------
// 11. Youth Rescout Cost & Seasonal Limit
// ---------------------------------------------------------------------------
export const MAX_YOUTH_RESCOUTS_PER_SEASON = 3;

export function getYouthRescoutCost(club: Club | undefined): number {
  if (!club) return 150_000;
  if (['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1'].includes(club.league)) return 500_000;
  if (['j1-league', 'j2-league', 'j3-league'].includes(club.league)) return 100_000;
  return 250_000;
}

// ---------------------------------------------------------------------------
// 12. Manager Contract Renewal
// ---------------------------------------------------------------------------
export function ensureManagerContract(state: GameWorldState): ManagerContractInfo | null {
  const club = state.userClubId ? state.clubs[state.userClubId] : undefined;
  if (!club) return null;
  if (state.managerContract && state.managerContract.clubId === club.id) return state.managerContract;
  const annualSalary = Math.max(180_000, Math.round(((club.wageBudget || 80_000) * 52 * 0.032) / 50_000) * 50_000);
  const startYr = parseInt((state.currentDate || '2026').slice(0, 4), 10) || 2026;
  return {
    clubId: club.id,
    annualSalary,
    signedDate: state.managerAppointmentDate || state.currentDate,
    endDate: `${startYr + 2}-06-30`,
    yearsRemaining: 2,
    releaseClause: Math.round(annualSalary * 1.5),
    minimumTarget: club.target || '中位安定',
    renewalBonus: Math.round(annualSalary * 0.35),
    autoRenewIfTargetMet: true
  };
}

export function requestManagerContractRenewal(state: GameWorldState): { state: GameWorldState; ok: boolean; message: string } {
  const club = state.userClubId ? state.clubs[state.userClubId] : undefined;
  if (!club) return { state, ok: false, message: 'クラブ未所属です' };
  const current = ensureManagerContract(state)!;
  const conf = state.boardConfidence ?? 55;
  if (conf < 55) {
    return { state, ok: false, message: `理事会信頼度が不足しています（現在${conf}% / 必要55%以上）` };
  }
  const raiseMult = conf >= 80 ? 1.25 : conf >= 68 ? 1.15 : 1.06;
  const newSalary = Math.round((current.annualSalary * raiseMult) / 50_000) * 50_000;
  const endYr = (parseInt((state.currentDate || '2026').slice(0, 4), 10) || 2026) + 3;
  const renewed: ManagerContractInfo = {
    ...current,
    annualSalary: newSalary,
    signedDate: state.currentDate,
    endDate: `${endYr}-06-30`,
    yearsRemaining: 3,
    releaseClause: Math.round(newSalary * 1.6),
    renewalBonus: Math.round(newSalary * 0.4)
  };
  return {
    ok: true,
    message: `契約延長合意！年俸€${(newSalary / 1_000_000).toFixed(2)}M（3年契約）`,
    state: {
      ...state,
      managerContract: renewed,
      news: [
        {
          id: `news_mgr_renew_${state.currentDate}`,
          date: state.currentDate,
          headline: `【監督契約更新】${state.manager.name}監督が${club.name}と3年延長合意`,
          body: `安定した成績が評価され、年俸€${(newSalary / 1_000_000).toFixed(2)}M・契約解除金€${(renewed.releaseClause / 1_000_000).toFixed(2)}Mでの契約延長が成立しました。`,
          category: 'board',
          relatedClubId: club.id,
          importance: 'medium'
        },
        ...state.news
      ]
    }
  };
}

// ---------------------------------------------------------------------------
// 13. Transfer Deadline Day Helper
// ---------------------------------------------------------------------------
export function isTransferDeadlineDay(currentDate: string): boolean {
  const md = (currentDate || '').slice(5, 10);
  return md === '08-31' || md === '09-01' || md === '01-31' || md === '02-01';
}

export function triggerDeadlineRushOffer(state: GameWorldState): { state: GameWorldState; ok: boolean; playerName?: string } {
  const club = state.userClubId ? state.clubs[state.userClubId] : undefined;
  if (!club) return { state, ok: false };
  const candidates = club.playerIds
    .map(id => state.players[id])
    .filter(p => p && !p.isRetired && !p.isLoaned)
    .sort((a, b) => (b.marketValue || 0) - (a.marketValue || 0));
  const target = candidates[Math.min(2, Math.max(0, candidates.length - 1))];
  const buyer = Object.values(state.clubs).find(
    c => c.id !== club.id && c.id !== 'free_agent' && !c.isTournamentOnly && c.league === club.league
  );
  if (!target || !buyer) return { state, ok: false };
  const rushFee = Math.round(((target.marketValue || 5_000_000) * 1.18) / 100_000) * 100_000;
  const offerId = `rush_offer_${state.currentDate}_${target.id}`;
  return {
    ok: true,
    playerName: target.name,
    state: {
      ...state,
      deadlineHoursRemaining: Math.max(1, (state.deadlineHoursRemaining ?? 12) - 2),
      deadlineRushOffersTriggeredDate: state.currentDate,
      incomingOffers: [
        {
          id: offerId,
          date: state.currentDate,
          buyerClubId: buyer.id,
          playerId: target.id,
          type: 'permanent',
          fee: rushFee,
          wageContribution: 100,
          buybackClause: true,
          status: 'pending'
        },
        ...(state.incomingOffers || [])
      ],
      news: [
        {
          id: `news_deadline_rush_${offerId}`,
          date: state.currentDate,
          headline: `【デッドライン速報】${buyer.name}が${target.name}へ€${(rushFee / 1_000_000).toFixed(1)}Mの駆け込みオファー！`,
          body: `移籍市場閉幕直前、${buyer.name}が${target.name}の獲得に向けて高額オファーを提示しました。`,
          category: 'transfer',
          relatedClubId: club.id,
          relatedPlayerId: target.id,
          importance: 'high'
        },
        ...state.news
      ]
    }
  };
}
