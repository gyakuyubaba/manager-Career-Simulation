import React, { useState, useEffect } from 'react';
import { GameWorldState, YouthProspect, NewsItem, Player } from '../../types/game';
import { 
  Trophy, 
  Award, 
  Dumbbell, 
  GraduationCap, 
  Globe, 
  ShieldAlert, 
  Save, 
  RotateCcw, 
  RefreshCw,
  Check, 
  TrendingUp,
  Settings,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import { saveGameToStorage, downloadCareerSaveFile, importSaveDataFromJSONAsync } from '../../engine/storageEngine';
import { computeSeasonFinancialSummary } from '../../engine/financialLedger';
import { computeClubExactWageSpend, formatWeeklyWageShort } from '../../engine/wageEngine';
import { ManagerCareerTimeline, HallOfFamePanel } from '../common/CareerTimelineAndLegends';
import { Download, Upload } from 'lucide-react';
import { generateRandomYouthAcademy } from '../../data/youthGenerator';
import { getDefaultTacticsForClub } from '../../data/tacticsHelper';
import { getBoardConfidenceBreakdown, calculateAppointmentInitialConfidence, isClubDismissedInSeason } from '../../engine/boardConfidenceEngine';
import { SettingsPanel } from '../SettingsPanel';
import { investInClubFacility, getFacilityUpgradeCost, ClubFacilityKey, deduplicateNewsItems } from '../../engine/dateEngine';
import {
  buildDefaultStaffMarket,
  computeMatchAttendanceAndGate,
  enforceFFPSanction,
  ensureManagerContract,
  evaluateClubFFP,
  fireClubStaffMember,
  getStaffBonuses,
  getYouthRescoutCost,
  hireClubStaffMember,
  MAX_YOUTH_RESCOUTS_PER_SEASON,
  confirmPlayerRetirementEndOfSeason,
  cancelScheduledPlayerRetirement,
  requestManagerContractRenewal
} from '../../engine/realismSystemsEngine';
import stadiumNightBackdrop from '../../assets/images/stadium_night_backdrop_1798029750299.jpg';
import {
  AbstractPlayerAvatar,
  AbilityRadarChart,
  OvrPotBar,
  PositionPictogram,
  RadarAxis,
  TrainingFocus,
  TrainingFocusDiagram
} from '../common/FootballVisuals';

function buildYouthRadarAxes(prospect: YouthProspect): RadarAxis[] {
  const seed = prospect.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const v = (offset: number) => ((seed + offset * 17) % 9) - 4;
  const base = prospect.ovr;
  const potGap = Math.max(0, prospect.potential - prospect.ovr);
  const clamp = (n: number) => Math.max(35, Math.min(99, Math.round(n)));

  if (prospect.position === 'GK') {
    return [
      { label: 'SAV', value: clamp(base + 3 + v(1)), compareValue: clamp(base + 3 + potGap) },
      { label: 'REF', value: clamp(base + 4 + v(2)), compareValue: clamp(base + 4 + potGap) },
      { label: 'POS', value: clamp(base - 1 + v(3)), compareValue: clamp(base - 1 + potGap) },
      { label: 'HAN', value: clamp(base + 1 + v(4)), compareValue: clamp(base + 1 + potGap) },
      { label: 'RUS', value: clamp(base - 3 + v(5)), compareValue: clamp(base - 3 + potGap) },
      { label: 'PAS', value: clamp(base - 6 + v(6)), compareValue: clamp(base - 6 + potGap) }
    ];
  }

  const isFW = ['LW', 'RW', 'CF', 'ST'].includes(prospect.position);
  const isDF = ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(prospect.position);

  return [
    { label: 'PAC', value: clamp(base + (isFW ? 5 : isDF ? 0 : 2) + v(1)), compareValue: clamp(base + (isFW ? 5 : 2) + potGap) },
    { label: 'SHO', value: clamp(base + (isFW ? 6 : isDF ? -14 : -2) + v(2)), compareValue: clamp(base + (isFW ? 6 : isDF ? -10 : 1) + potGap) },
    { label: 'PAS', value: clamp(base + (isDF ? -4 : isFW ? -2 : 5) + v(3)), compareValue: clamp(base + (isDF ? -2 : 5) + potGap) },
    { label: 'DRI', value: clamp(base + (isFW ? 4 : isDF ? -6 : 4) + v(4)), compareValue: clamp(base + (isFW ? 5 : 4) + potGap) },
    { label: 'DEF', value: clamp(base + (isDF ? 6 : isFW ? -22 : -4) + v(5)), compareValue: clamp(base + (isDF ? 6 : isFW ? -18 : -1) + potGap) },
    { label: 'PHY', value: clamp(base + (isDF ? 4 : -2) + v(6)), compareValue: clamp(base + (isDF ? 4 : 0) + potGap) }
  ];
}

interface Props {
  state: GameWorldState;
  onUpdateState: (newState: GameWorldState) => void;
  onPromoteYouth: (youth: YouthProspect) => void;
  onRequestReset?: () => void;
  onResetCareer: () => void;
  onReplayTutorial?: () => void;
  onOpenSeasonSummary?: (seasonId: string) => void;
  initialSubSection?: 'academy_training' | 'career_trophies' | 'finance_board' | 'settings';
}

export const ManagerCareerTab: React.FC<Props> = ({ 
  state, 
  onUpdateState, 
  onPromoteYouth,
  onRequestReset,
  onResetCareer,
  onReplayTutorial,
  onOpenSeasonSummary,
  initialSubSection
}) => {
  const { t, tx, tr, localizeNat, localizeStyle, localizeComp, localizePlayer } = useI18n();
  const [subSection, setSubSection] = useState<'academy_training' | 'career_trophies' | 'finance_board' | 'settings'>(initialSubSection || 'academy_training');
  const [confirmResign, setConfirmResign] = useState(false);
  const [confirmRetirePlayer, setConfirmRetirePlayer] = useState<Player | null>(null);

  useEffect(() => {
    if (initialSubSection) {
      setSubSection(initialSubSection);
    }
  }, [initialSubSection]);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [quickSaveNotice, setQuickSaveNotice] = useState<string | null>(null);
  const quickImportRef = React.useRef<HTMLInputElement>(null);

  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;

  const trainingOptions: {
    id: TrainingFocus;
    label: string;
    shortTag: string;
    desc: string;
    boostedAttrs: { name: string; level: 1 | 2 | 3 }[];
    fatigueLevel: 1 | 2 | 3 | 4 | 5;
    injuryRisk: 1 | 2 | 3 | 4 | 5;
    targetGroup: string;
  }[] = [
    {
      id: 'バランス総合',
      label: tx('バランス総合', 'Balanced Overall', 'Equilibrio General'),
      shortTag: 'ALL · BALANCED',
      desc: tx('全体的な戦術浸透と基礎フィットネスの向上', 'Balanced tactical familiarity and base fitness across all lines', 'Mejora táctica y física equilibrada'),
      boostedAttrs: [
        { name: 'PAS', level: 2 },
        { name: 'DRI', level: 2 },
        { name: 'DEF', level: 2 },
        { name: 'PHY', level: 2 }
      ],
      fatigueLevel: 3,
      injuryRisk: 2,
      targetGroup: tx('トップチーム全選手', 'Full First-Team Squad', 'Toda la Plantilla')
    },
    {
      id: '攻撃・連係強化',
      label: tx('攻撃・連係強化', 'Attacking & Link-up', 'Ataque y Asociación'),
      shortTag: 'SHO · PAS · DRI',
      desc: tx('パススピードとフィニッシュ精度を高める', 'Sharpen final-third combinations and finishing precision', 'Mejora pases filtrados y definición'),
      boostedAttrs: [
        { name: 'SHO', level: 3 },
        { name: 'PAS', level: 3 },
        { name: 'DRI', level: 2 },
        { name: 'PAC', level: 1 }
      ],
      fatigueLevel: 4,
      injuryRisk: 3,
      targetGroup: tx('FW / MF 攻撃ユニット', 'Attackers & Midfielders', 'Delanteros y Medios')
    },
    {
      id: '守備戦術・プレス',
      label: tx('守備戦術・プレス', 'Defensive Shape & Press', 'Defensa y Presión'),
      shortTag: 'DEF · PHY · GK',
      desc: tx('守備陣形とプレッシングの連動性を強化', 'Tighten compact defensive lines and coordinated pressing', 'Refuerza bloque defensivo y presión'),
      boostedAttrs: [
        { name: 'DEF', level: 3 },
        { name: 'PHY', level: 3 },
        { name: 'GK', level: 2 },
        { name: 'PAS', level: 1 }
      ],
      fatigueLevel: 4,
      injuryRisk: 3,
      targetGroup: tx('DF / DMF / GK 守備網', 'Defenders, DMs & GKs', 'Defensas, Pivotes y GK')
    },
    {
      id: 'コンディション回復',
      label: tx('コンディション回復', 'Condition Recovery', 'Recuperación Física'),
      shortTag: 'REC · STAMINA',
      desc: tx('疲労蓄積を大幅に解消（リカバリー重視・成長速度やや抑えめ）', 'Active recovery sessions to clear accumulated match fatigue', 'Sesiones regenerativas para eliminar fatiga'),
      boostedAttrs: [
        { name: 'STA', level: 3 },
        { name: 'REC', level: 3 },
        { name: 'CON', level: 2 }
      ],
      fatigueLevel: 1,
      injuryRisk: 1,
      targetGroup: tx('連戦疲労の主力中心', 'High-Minutes Starters', 'Titulares Cargados')
    },
    {
      id: '軽めの練習',
      label: tx('軽めの練習', 'Light Training', 'Entrenamiento Ligero'),
      shortTag: 'LIGHT · RECOVERY',
      desc: tx('負荷を抑えて疲労回復を早める（成長速度は標準の半分）', 'Reduced workload for faster stamina recovery with slower attribute growth', 'Carga reducida para recuperar antes con menor crecimiento'),
      boostedAttrs: [
        { name: 'REC', level: 2 },
        { name: 'CON', level: 2 },
        { name: 'PAS', level: 1 }
      ],
      fatigueLevel: 1,
      injuryRisk: 1,
      targetGroup: tx('連戦合間の調整', 'Between Congested Fixtures', 'Entre Partidos Seguidos')
    },
    {
      id: '休養指示',
      label: tx('休養指示', 'Rest Day', 'Día de Descanso'),
      shortTag: 'FULL REST · PEAK REC',
      desc: tx('トレーニングをオフにし疲労を最速回復（練習成長は最小限）', 'Full rest directive for maximum stamina recovery (minimal training growth)', 'Descanso total para máxima recuperación (crecimiento mínimo)'),
      boostedAttrs: [
        { name: 'REC', level: 3 },
        { name: 'STA', level: 3 }
      ],
      fatigueLevel: 1,
      injuryRisk: 1,
      targetGroup: tx('体力60%未満の主力保護', 'Fatigued Squad Recovery', 'Recuperación Total')
    },
    {
      id: '若手重点育成',
      label: tx('若手重点育成', 'Youth Development', 'Desarrollo Juvenil'),
      shortTag: 'U21 · GROWTH',
      desc: tx('21歳以下の選手の能力成長スピードがアップ', 'Accelerate technical & physical progression for U21 talents', 'Acelera progresión de talentos Sub-21'),
      boostedAttrs: [
        { name: 'POT', level: 3 },
        { name: 'DRI', level: 2 },
        { name: 'PAS', level: 2 },
        { name: 'PAC', level: 2 }
      ],
      fatigueLevel: 3,
      injuryRisk: 2,
      targetGroup: tx('21歳以下 & ユース枠', 'U21 & Academy Prospects', 'Sub-21 y Cantera')
    }
  ];

  const [selectedYouthId, setSelectedYouthId] = useState<string | null>(
    state.youthAcademy[0]?.id || null
  );
  const selectedProspect =
    state.youthAcademy.find(y => y.id === selectedYouthId) || state.youthAcademy[0] || null;
  const activeTrainingOpt =
    trainingOptions.find(o => o.id === state.trainingFocus) || trainingOptions[0];

  const getYouthGrowthBadge = (prospect: YouthProspect) => {
    if (prospect.promoted) {
      return {
        label: tx('昇格済み', 'Promoted', 'Ascendido'),
        color: 'text-slate-400',
        dot: 'bg-slate-500'
      };
    }
    const headroom = prospect.potential - prospect.ovr;
    if (prospect.ovr >= 74 || (prospect.potential >= 88 && prospect.ovr >= 70)) {
      return {
        label: tx('トップ昇格候補', 'First-Team Ready', 'Listo para Subir'),
        color: 'text-amber-300',
        dot: 'bg-amber-400'
      };
    }
    if (headroom >= 16) {
      return {
        label: tx('急成長中', 'Rapid Growth', 'Crecimiento Rápido'),
        color: 'text-emerald-400',
        dot: 'bg-emerald-400'
      };
    }
    if (headroom >= 10) {
      return {
        label: tx('成長中', 'Developing', 'En Progreso'),
        color: 'text-sky-400',
        dot: 'bg-sky-400'
      };
    }
    return {
      label: tx('成長緩やか', 'Steady', 'Estable'),
      color: 'text-slate-300',
      dot: 'bg-slate-400'
    };
  };

  const [youthScoutMessage, setYouthScoutMessage] = useState<string | null>(null);
  const youthRescoutUsed = state.youthRescoutCountBySeason?.[state.season] || 0;
  const youthRescoutRemaining = Math.max(0, MAX_YOUTH_RESCOUTS_PER_SEASON - youthRescoutUsed);
  const youthRescoutFee = getYouthRescoutCost(userClub || undefined);

  const handleScoutNewYouth = () => {
    if (youthRescoutRemaining <= 0) {
      setYouthScoutMessage(tx(
        `今季の再スカウト上限（${MAX_YOUTH_RESCOUTS_PER_SEASON}回）に達しています。来季以降に再開できます。`,
        `Seasonal youth re-scout limit (${MAX_YOUTH_RESCOUTS_PER_SEASON}) reached.`,
        `Límite anual de ojeo juvenil (${MAX_YOUTH_RESCOUTS_PER_SEASON}) alcanzado.`
      ));
      setTimeout(() => setYouthScoutMessage(null), 3500);
      return;
    }
    if (!userClub || (userClub.transferBudget || 0) < youthRescoutFee) {
      setYouthScoutMessage(tx(
        `予算が不足しています（必要: €${(youthRescoutFee / 1000).toFixed(0)}k）。`,
        `Insufficient budget (need €${(youthRescoutFee / 1000).toFixed(0)}k).`,
        `Presupuesto insuficiente (€${(youthRescoutFee / 1000).toFixed(0)}k).`
      ));
      setTimeout(() => setYouthScoutMessage(null), 3500);
      return;
    }
    const clubCountry = userClub.country || (state.manager.nationality === '日本' ? '日本' : 'イングランド');
    const newAcademy = generateRandomYouthAcademy(clubCountry, 6, state.currentDate);
    onUpdateState({
      ...state,
      clubs: {
        ...state.clubs,
        [userClub.id]: {
          ...userClub,
          transferBudget: Math.max(0, userClub.transferBudget - youthRescoutFee)
        }
      },
      youthAcademy: newAcademy,
      youthRescoutCountBySeason: {
        ...(state.youthRescoutCountBySeason || {}),
        [state.season]: youthRescoutUsed + 1
      }
    });
    setSelectedYouthId(newAcademy[0]?.id || null);
    setYouthScoutMessage(tx(
      `スカウト費用 €${(youthRescoutFee / 1000).toFixed(0)}k を投じ、新ユース候補を発掘！（今季残${youthRescoutRemaining - 1}回）`,
      `Spent €${(youthRescoutFee / 1000).toFixed(0)}k to scout new prospects (${youthRescoutRemaining - 1} left this season).`,
      `Gasto €${(youthRescoutFee / 1000).toFixed(0)}k en nueva cantera (${youthRescoutRemaining - 1} rest.).`
    ));
    setTimeout(() => setYouthScoutMessage(null), 3500);
  };

  const handleManualSave = async () => {
    try {
      const res = await saveGameToStorage(state);
      if (res.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2500);
      }
    } catch {
      // Ignore
    }
  };

  const triggerResetModal = () => {
    if (onRequestReset) {
      onRequestReset();
    } else {
      onResetCareer();
    }
  };

  return (
    <div className="space-y-5 pb-20">
      
      {/* Header with Career Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-white/[0.08] shadow-2xl bg-[#121926]">
        <img
          src={stadiumNightBackdrop}
          alt=""
          referrerPolicy="no-referrer"
          onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
          className="w-full h-40 sm:h-52 object-cover opacity-60"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
        
        <div className="absolute bottom-4 left-5 right-5 sm:bottom-6 sm:left-6 sm:right-6">
          <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold uppercase tracking-wider mb-1 font-mono">
            <Trophy className="w-3.5 h-3.5" />
            <span>{tx('OFFICIAL CAREER PROFILE & CLUB OPERATIONS', 'OFFICIAL CAREER PROFILE & CLUB OPERATIONS', 'PERFIL OFICIAL DE CARRERA Y GESTIÓN')}</span>
          </div>
          <h2 className="text-xl sm:text-3xl font-extrabold text-white tracking-tight font-display">
            {tx(`${state.manager.name} 監督`, `Manager ${state.manager.name}`, `DT ${state.manager.name}`)}
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mt-1">
            <span>{localizeNat(state.manager.nationality)} · {tx(`${state.manager.age}歳`, `Age ${state.manager.age}`, `${state.manager.age} años`)}</span>
            <span aria-hidden="true">·</span>
            <span>{tx('哲学:', 'Philosophy:', 'Filosofía:')} {tr(state.manager.style)}</span>
            <span aria-hidden="true">·</span>
            <span>{tx('名声度:', 'Reputation:', 'Reputación:')} <strong className="text-amber-400 font-mono tabular-nums">{state.manager.reputation}</strong> / 100</span>
          </div>
        </div>
      </div>

      {/* Sub navigation buttons */}
      <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setSubSection('academy_training')}
          className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            subSection === 'academy_training'
              ? 'bg-emerald-500/20 text-emerald-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {tx('ユース & 育成', 'Youth & Training', 'Cantera y Entreno')}
        </button>
        <button
          type="button"
          onClick={() => setSubSection('career_trophies')}
          className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            subSection === 'career_trophies'
              ? 'bg-emerald-500/20 text-emerald-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {tx('監督戦績 & 代表', 'Career & Honors', 'Historial y Selección')}
        </button>
        <button
          type="button"
          onClick={() => setSubSection('finance_board')}
          className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            subSection === 'finance_board'
              ? 'bg-emerald-500/20 text-emerald-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {t.clubTabBoardFinance}
        </button>
        <button
          type="button"
          onClick={() => setSubSection('settings')}
          className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
            subSection === 'settings'
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>{t.clubTabSettings}</span>
        </button>
      </div>

      {/* SUBSECTION 1: ACADEMY & TRAINING VISUAL DASHBOARD */}
      {subSection === 'academy_training' && (
        <div className="space-y-5">
          
          {/* Weekly Training Focus — Visual Tactical Selector + Inspector */}
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  {tx('週間トレーニング方針', 'Weekly Training Focus', 'Enfoque de Entrenamiento Semanal')}
                </h3>
              </div>
              <span className="text-xs font-mono text-emerald-400 font-bold">
                {activeTrainingOpt.label}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left: 5 Visual Diagram Selector Buttons */}
              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {trainingOptions.map(opt => {
                  const isActive = state.trainingFocus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateState({ ...state, trainingFocus: opt.id })}
                      className={`text-left p-3 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between min-h-[108px] ${
                        isActive
                          ? 'bg-emerald-950/45 border-emerald-500 ring-1 ring-blue-500/35 text-white'
                          : 'bg-[#0e1420]/65 border-white/[0.08] text-slate-300 hover:border-white/[0.10]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <TrainingFocusDiagram focus={opt.id} active={isActive} className="w-12 h-10 shrink-0" />
                        {isActive && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </div>
                      <div className="mt-2">
                        <div className="text-xs font-bold leading-snug">{opt.label}</div>
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">{opt.shortTag}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right: Selected Training Telemetry & Impact Panel */}
              <div className="lg:col-span-5 bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-4 space-y-3.5">
                <div className="flex items-center gap-3 pb-3 border-b border-white/[0.07]">
                  <div className="p-2 rounded-xl bg-[#121926] border border-white/[0.08] shrink-0">
                    <TrainingFocusDiagram focus={activeTrainingOpt.id} active className="w-14 h-11" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                      {tx('適用中メニュー', 'ACTIVE FOCUS', 'ENFOQUE ACTIVO')}
                    </div>
                    <h4 className="text-sm font-bold text-white truncate">{activeTrainingOpt.label}</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{activeTrainingOpt.desc}</p>
                  </div>
                </div>

                {/* Boosted Attribute Arrows */}
                <div>
                  <div className="text-[10px] font-mono text-slate-400 uppercase mb-1.5">
                    {tx('重点強化項目', 'Attribute Focus', 'Atributos Reforzados')}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1.5">
                    {activeTrainingOpt.boostedAttrs.map(attr => (
                      <div key={attr.name} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#121926] border border-white/[0.08]/90 text-xs font-mono">
                        <span className="font-bold text-slate-200">{attr.name}</span>
                        <span className="text-emerald-400 font-black tracking-tighter">
                          {'▲'.repeat(attr.level)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Fatigue & Injury Risk Meters + Target Group */}
                <div className="grid grid-cols-2 gap-3 pt-1 border-t border-white/[0.07] text-[11px]">
                  <div>
                    <div className="flex items-center justify-between text-slate-400 mb-1">
                      <span>{tx('疲労負荷', 'Fatigue Load', 'Carga Fatiga')}</span>
                      <span className="font-mono text-white tabular-nums">{activeTrainingOpt.fatigueLevel}/5</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {[1, 2, 3, 4, 5].map(step => (
                        <div
                          key={step}
                          className={`h-1.5 rounded-full ${
                            step <= activeTrainingOpt.fatigueLevel
                              ? activeTrainingOpt.fatigueLevel >= 4 ? 'bg-amber-400' : activeTrainingOpt.fatigueLevel === 1 ? 'bg-emerald-400' : 'bg-sky-400'
                              : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-slate-400 mb-1">
                      <span>{tx('負傷リスク', 'Injury Risk', 'Riesgo Lesión')}</span>
                      <span className="font-mono text-white tabular-nums">{activeTrainingOpt.injuryRisk}/5</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {[1, 2, 3, 4, 5].map(step => (
                        <div
                          key={step}
                          className={`h-1.5 rounded-full ${
                            step <= activeTrainingOpt.injuryRisk
                              ? activeTrainingOpt.injuryRisk >= 3 ? 'bg-rose-400' : 'bg-emerald-400'
                              : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/[0.07]">
                  <span className="text-slate-400">{tx('重点対象', 'Target Group', 'Grupo Objetivo')}</span>
                  <span className="font-semibold text-sky-300">{activeTrainingOpt.targetGroup}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Youth Academy Dashboard — Master-Detail Split Layout */}
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-blue-400" />
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    {tx('ユースアカデミー育成ダッシュボード', 'Youth Academy Dashboard', 'Panel de la Cantera')}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {tx(
                      '選手を選択して能力レーダーと昇格適性を確認できます',
                      'Select a prospect to inspect their radar profile and promotion readiness',
                      'Selecciona un juvenil para analizar su radar y disponibilidad de ascenso'
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-xs text-slate-400 font-mono font-bold tabular-nums">
                  {tx(`${state.youthAcademy.length} 名在籍`, `${state.youthAcademy.length} Prospects`, `${state.youthAcademy.length} Juveniles`)}
                </span>
                <button
                  type="button"
                  disabled={youthRescoutRemaining <= 0 || (userClub?.transferBudget || 0) < youthRescoutFee}
                  onClick={handleScoutNewYouth}
                  className={`min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                    youthRescoutRemaining <= 0 || (userClub?.transferBudget || 0) < youthRescoutFee
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : 'bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/20 cursor-pointer'
                  }`}
                  title={tx('費用と回数制限ありで国内・海外スカウト網を再展開します', 'Redeploy scouts (cost & seasonal cap apply)', 'Redespliega ojeadores (con coste y límite)')}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{tx(`再スカウト €${(youthRescoutFee / 1000).toFixed(0)}k (残${youthRescoutRemaining})`, `Re-Scout €${(youthRescoutFee / 1000).toFixed(0)}k (${youthRescoutRemaining})`, `Otear €${(youthRescoutFee / 1000).toFixed(0)}k (${youthRescoutRemaining})`)}</span>
                </button>
              </div>
            </div>

            {youthScoutMessage && (
              <div className="mb-3 p-3 rounded-xl bg-blue-950/80 border border-blue-500/50 text-blue-200 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                <Sparkles className="w-4 h-4 text-blue-400 shrink-0" />
                <span>{youthScoutMessage}</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Column: Compact Prospect Rows */}
              <div className="lg:col-span-7 divide-y divide-slate-800/70 bg-[#0b0f17]/50 border border-white/[0.07] rounded-2xl overflow-hidden">
                {state.youthAcademy.map(prospect => {
                  const isSelected = selectedProspect?.id === prospect.id;
                  const growth = getYouthGrowthBadge(prospect);

                  return (
                    <div
                      key={prospect.id}
                      onClick={() => setSelectedYouthId(prospect.id)}
                      className={`p-3 sm:px-4 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-950/35 ring-1 ring-inset ring-emerald-500/45'
                          : 'hover:bg-slate-800/35'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <AbstractPlayerAvatar
                          position={prospect.position}
                          shirtNumber={`U${prospect.age}`}
                          size="sm"
                          isSelected={isSelected}
                        />

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-xs sm:text-sm text-white truncate">{localizePlayer(prospect.name)}</span>
                            <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                              {prospect.position} · {tx(`${prospect.age}歳`, `${prospect.age}y`, `${prospect.age}a`)}
                            </span>
                            <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${growth.color}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${growth.dot}`} />
                              <span>{growth.label}</span>
                            </span>
                          </div>

                          <div className="max-w-xs">
                            <OvrPotBar ovr={prospect.ovr} potential={prospect.potential} compact />
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {prospect.promoted ? (
                          <span className="text-[10px] font-mono text-slate-500 font-bold whitespace-nowrap">
                            {tx('昇格済', 'Promoted', 'Ascendido')}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPromoteYouth(prospect);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-blue-500/35 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {tx('昇格', 'Promote', 'Subir')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Right Column: Sticky Prospect Visual Inspector */}
              {selectedProspect && (() => {
                const growth = getYouthGrowthBadge(selectedProspect);
                const radarAxes = buildYouthRadarAxes(selectedProspect);
                const youthTrainingActive = state.trainingFocus === '若手重点育成';

                return (
                  <div className="lg:col-span-5 bg-[#0b0f17]/85 border border-white/[0.08] rounded-2xl p-4 space-y-4 lg:sticky lg:top-20">
                    {/* Profile Header */}
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/[0.07]">
                      <div className="flex items-center gap-3 min-w-0">
                        <AbstractPlayerAvatar
                          position={selectedProspect.position}
                          shirtNumber={`U${selectedProspect.age}`}
                          size="lg"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <PositionPictogram position={selectedProspect.position} className="w-4 h-4 shrink-0" />
                            <span className="text-xs font-mono font-bold text-emerald-400">{selectedProspect.position}</span>
                            <span className="text-slate-600">·</span>
                            <span className="text-xs font-mono text-slate-400 tabular-nums">
                              {tx(`${selectedProspect.age}歳`, `Age ${selectedProspect.age}`, `${selectedProspect.age} años`)}
                            </span>
                          </div>
                          <h4 className="text-base font-extrabold text-white truncate mt-0.5">
                            {localizePlayer(selectedProspect.name)}
                          </h4>
                          <div className="text-[11px] text-slate-400 truncate">
                            {localizeNat(selectedProspect.nationality)} · {localizeStyle(selectedProspect.playstyle)}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div className="text-xl font-black text-white leading-none">{selectedProspect.ovr}</div>
                        <div className="text-[10px] text-sky-400 font-bold mt-1">POT {selectedProspect.potential}</div>
                      </div>
                    </div>

                    {/* OVR vs POT + Growth Indicator */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className={`inline-flex items-center gap-1.5 font-bold ${growth.color}`}>
                          <span className={`w-2 h-2 rounded-full ${growth.dot}`} />
                          <span>{growth.label}</span>
                        </span>
                        <span className="text-slate-400 font-mono">
                          {tr(selectedProspect.personality)}
                        </span>
                      </div>
                      <OvrPotBar ovr={selectedProspect.ovr} potential={selectedProspect.potential} />
                    </div>

                    {/* 6-Axis Radar Chart (Current vs Potential Ceiling) */}
                    <div className="flex flex-col items-center bg-[#121926]/70 border border-white/[0.07] rounded-2xl py-2 px-3">
                      <div className="w-full flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                        <span>{tx('能力レーダー (現在 vs 潜在)', 'Radar (Now vs Potential)', 'Radar (Actual vs Pot.)')}</span>
                        <span className="text-sky-400">--- POT</span>
                      </div>
                      <AbilityRadarChart axes={radarAxes} size={196} />
                    </div>

                    {/* Training Synergy & Concise Note */}
                    <div className="space-y-2 text-[11px]">
                      <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#121926] border border-white/[0.07]">
                        <span className="text-slate-400">{tx('週間育成連動', 'Training Synergy', 'Sinergia Entreno')}</span>
                        <span className={`font-bold ${youthTrainingActive ? 'text-emerald-400' : 'text-slate-300'}`}>
                          {activeTrainingOpt.label} {youthTrainingActive ? '▲▲' : ''}
                        </span>
                      </div>
                      <p className="text-slate-400 leading-relaxed px-1">
                        {tr(selectedProspect.scoutReport)}
                      </p>
                    </div>

                    {/* Promote CTA */}
                    {selectedProspect.promoted ? (
                      <div className="w-full min-h-[44px] rounded-xl bg-slate-800 text-slate-400 text-xs font-bold flex items-center justify-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{tx('トップチーム昇格済', 'Promoted to First Team', 'Ascendido al Primer Equipo')}</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onPromoteYouth(selectedProspect)}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white text-xs sm:text-sm font-extrabold transition-all shadow-md shadow-blue-600/20 cursor-pointer"
                      >
                        {tx('トップチームへ昇格させる', 'Promote to First Team', 'Subir al Primer Equipo')}
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

        </div>
      )}

      {/* SUBSECTION 2: CAREER & NATIONAL TEAM */}
      {subSection === 'career_trophies' && (
        <div className="space-y-5">
          {/* Career Record Summary */}
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl">
            <div className="flex items-center gap-2 mb-4 pb-2 border-b border-white/[0.08]">
              <Trophy className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">{tx('通算監督キャリア戦績', 'Career Managerial Record', 'Historial de Carrera')}</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              <div className="bg-[#0b0f17] p-3.5 rounded-2xl border border-white/[0.08]">
                <span className="text-xs text-slate-500 block">{tx('指揮試合数', 'Matches Managed', 'Partidos Dirigidos')}</span>
                <span className="text-xl font-bold text-white font-mono">{state.manager.matchesManaged}</span>
              </div>
              <div className="bg-[#0b0f17] p-3.5 rounded-2xl border border-white/[0.08]">
                <span className="text-xs text-slate-500 block">{tx('勝敗 (勝/分/敗)', 'Record (W/D/L)', 'Balance (G/E/P)')}</span>
                <span className="text-base sm:text-lg font-bold text-emerald-400 font-mono">
                  {tx(
                    `${state.manager.wins}勝 ${state.manager.draws}分 ${state.manager.losses}敗`,
                    `${state.manager.wins}W ${state.manager.draws}D ${state.manager.losses}L`,
                    `${state.manager.wins}G ${state.manager.draws}E ${state.manager.losses}P`
                  )}
                </span>
              </div>
              <div className="bg-[#0b0f17] p-3.5 rounded-2xl border border-white/[0.08]">
                <span className="text-xs text-slate-500 block">{tx('通算勝率', 'Win Rate', '% Victorias')}</span>
                <span className="text-xl font-bold text-white font-mono">
                  {state.manager.matchesManaged > 0 
                    ? ((state.manager.wins / state.manager.matchesManaged) * 100).toFixed(1)
                    : 0}%
                </span>
              </div>
              <div className="bg-[#0b0f17] p-3.5 rounded-2xl border border-white/[0.08]">
                <span className="text-xs text-slate-500 block">{tx('獲得メジャートロフィー', 'Major Trophies', 'Títulos Mayores')}</span>
                <span className="text-xl font-bold text-amber-300 font-mono">{(() => {
                  let archivedWins = 0;
                  for (const sum of Object.values(state.seasonSummaries || {})) {
                    if (!sum) continue;
                    if (sum.userLeagueFinish === 1) archivedWins += 1;
                    if (sum.cupChampions) {
                      for (const cup of Object.values(sum.cupChampions)) {
                        if (cup && cup.championClubId === sum.userClubId) archivedWins += 1;
                      }
                    }
                  }
                  return Math.max(state.manager.careerTrophies || 0, archivedWins);
                })()}</span>
              </div>
            </div>
          </div>

          {/* Unified Manager Career Timeline (Clubs, Finishes, Trophies, Dismissals) */}
          <ManagerCareerTimeline state={state} onOpenSeasonSummary={onOpenSeasonSummary} />

          {/* Hall of Fame & Club Legend Records */}
          <HallOfFamePanel state={state} />

          {/* Season Summary Archive */}
          {onOpenSeasonSummary && state.seasonSummaries && Object.keys(state.seasonSummaries).length > 0 && (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-white/[0.08]">
                <Award className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  {tx('シーズン総括アーカイブ', 'Season Summary Archive', 'Archivo de Resúmenes de Temporada')}
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.keys(state.seasonSummaries)
                  .sort((a, b) => b.localeCompare(a))
                  .map(seasonId => {
                    const summary = state.seasonSummaries?.[seasonId];
                    if (!summary) return null;
                    return (
                      <button
                        key={seasonId}
                        type="button"
                        onClick={() => onOpenSeasonSummary(seasonId)}
                        className="p-3.5 rounded-2xl bg-[#0b0f17] hover:bg-[#121926] border border-white/[0.08] hover:border-amber-500/40 text-left transition-all cursor-pointer flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm font-bold text-white font-mono shrink-0">{summary.season}</span>
                            {seasonId.includes('_dismissed_') && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold shrink-0">
                                {tx('解任時', 'Dismissed', 'Despedido')}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {tr(summary.userClubName)} ·{' '}
                            {summary.userLeagueFinish > 0
                              ? tx(`${summary.userLeagueFinish}位 · 評価 ${summary.managerGrade}`, `Rank #${summary.userLeagueFinish} · Grade ${summary.managerGrade}`, `Pos. #${summary.userLeagueFinish} · Nota ${summary.managerGrade}`)
                              : tx(`監督評価 ${summary.managerGrade}`, `Manager Grade ${summary.managerGrade}`, `Nota Técnico ${summary.managerGrade}`)}
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold whitespace-nowrap shrink-0">
                          {tx('総括を見る', 'View', 'Ver')}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* National Team Management Status */}
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  {tx('代表監督キャリア状況', 'National Team Career', 'Carrera en Selección Nacional')}
                </h3>
              </div>
              {state.nationalManager?.status === 'active' && (
                <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[10px] font-bold whitespace-nowrap">
                  {state.nationalManager.mode === 'sole'
                    ? tx('代表専念中', 'National Team Only', 'Dedicación Exclusiva')
                    : tx('クラブ兼任中', 'Dual Club + NT Role', 'Doble Cargo Club/Sel.')}
                </span>
              )}
            </div>

            {state.nationalManager?.status === 'active' ? (
              <div className="bg-[#0b0f17] border border-sky-500/35 rounded-2xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold text-white">
                    {state.nationalManager.flag} {localizeNat(state.nationalManager.nationName)} {tx('代表', 'National Team', 'Selección')}
                  </span>
                  <span className="font-mono text-sky-300 tabular-nums">
                    {tx('協会信頼度', 'FA Confidence', 'Confianza Fed.')} {state.nationalManager.boardConfidence}%
                  </span>
                </div>
                <div className="text-slate-300 font-mono tabular-nums">
                  {tx(
                    `指揮 ${state.nationalManager.matchesManaged}試合 (${state.nationalManager.wins}勝 ${state.nationalManager.draws}分 ${state.nationalManager.losses}敗 · 得失点 ${state.nationalManager.goalsFor}:${state.nationalManager.goalsAgainst})`,
                    `${state.nationalManager.matchesManaged} Matches (${state.nationalManager.wins}W ${state.nationalManager.draws}D ${state.nationalManager.losses}L · GD ${state.nationalManager.goalsFor}:${state.nationalManager.goalsAgainst})`,
                    `${state.nationalManager.matchesManaged} Partidos (${state.nationalManager.wins}G ${state.nationalManager.draws}E ${state.nationalManager.losses}P · Goles ${state.nationalManager.goalsFor}:${state.nationalManager.goalsAgainst})`
                  )}
                </div>
                <div className="text-[11px] text-slate-400">
                  {tx(
                    '※ 招集メンバー選考・代表戦術・W杯およびFIFA世界ランキングは下部「代表」タブから管理できます。',
                    '* Manage squad call-ups, national tactics, World Cup, and FIFA Rankings in the National Team tab.',
                    '* Gestiona convocatorias, tácticas, Mundial y Ranking FIFA desde la pestaña Selección.'
                  )}
                </div>
              </div>
            ) : (state.nationalOffers || []).some(o => o.status === 'pending') ? (
              <div className="bg-[#0b0f17] border border-blue-500/40 rounded-2xl p-4 space-y-2 text-xs">
                <div className="font-bold text-emerald-300">
                  {tx(
                    `${(state.nationalOffers || []).filter(o => o.status === 'pending').length}件の代表監督オファーが届いています`,
                    `${(state.nationalOffers || []).filter(o => o.status === 'pending').length} National Team managerial offer(s) received`,
                    `Has recibido ${(state.nationalOffers || []).filter(o => o.status === 'pending').length} oferta(s) de selección nacional`
                  )}
                </div>
                <p className="text-slate-400">
                  {tx(
                    '「代表」タブまたはスマホのメールから、代表専念／クラブ兼任を選んで就任できます。',
                    'Accept in the National Team tab or Smartphone inbox as sole NT manager or dual role.',
                    'Acepta en la pestaña Selección o correo del móvil como cargo exclusivo o dual.'
                  )}
                </p>
              </div>
            ) : (
              <div className="text-xs text-slate-400 bg-[#0b0f17] p-4 rounded-2xl border border-white/[0.08] leading-relaxed">
                {tx(
                  '代表監督のオファーは、タイトル獲得・上位進出・欧州大会出場などの監督実績を積むことで約5ヶ月周期で届きます（実績0の状態ではオファーは届きません）。',
                  'National team offers arrive roughly every 5 months once you build managerial achievements such as trophies, top finishes, or continental runs.',
                  'Las ofertas de selección llegan cada ~5 meses tras lograr títulos, buenas posiciones o torneos continentales.'
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBSECTION 3: FINANCE & BOARD & SAVE */}
      {subSection === 'finance_board' && (
        <div className="space-y-5">
          {/* Financial Breakdown */}
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl">
            <div className="flex items-center gap-2 mb-4 pb-2 border-b border-white/[0.08]">
              <ShieldAlert className="w-4 h-4 text-purple-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">{tx('クラブ財務・給与状況', 'Club Finances & Payroll', 'Finanzas y Salarios')}</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div className="bg-[#0b0f17] p-3.5 rounded-2xl border border-white/[0.08]">
                <span className="text-slate-500 block mb-1">{tx('移籍補強残高', 'Transfer Budget', 'Presupuesto Fichajes')}</span>
                <span className="text-base sm:text-lg font-bold text-white font-mono">
                  €{((userClub?.transferBudget || 0) / 1000000).toFixed(1)}M
                </span>
              </div>
              <div className="bg-[#0b0f17] p-3.5 rounded-2xl border border-white/[0.08]">
                <span className="text-slate-500 block mb-1">{tx('週給予算枠', 'Wage Budget', 'Presupuesto Salarial')}</span>
                <span className="text-base sm:text-lg font-bold text-white font-mono">
                  {formatWeeklyWageShort(userClub?.wageBudget || 0)} {tx('/週', '/wk', '/sem')}
                </span>
              </div>
              <div className="bg-[#0b0f17] p-3.5 rounded-2xl border border-white/[0.08]">
                <span className="text-slate-500 block mb-1">{tx('現在の選手給与総額', 'Current Wage Spend', 'Gasto Salarial Actual')}</span>
                <span className="text-base sm:text-lg font-bold text-slate-300 font-mono">
                  {formatWeeklyWageShort(userClub ? computeClubExactWageSpend(userClub.id, state.players) : 0)} {tx('/週', '/wk', '/sem')}
                </span>
              </div>
              <div className="bg-[#0b0f17] p-3.5 rounded-2xl border border-white/[0.08]">
                {(() => {
                  const boardBreakdown = getBoardConfidenceBreakdown(state);
                  return (
                    <>
                      <span className="text-slate-500 block mb-1">{tx('理事会支持率', 'Board Confidence', 'Confianza Directiva')}</span>
                      <span className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                        boardBreakdown.confidence >= 60 ? 'text-emerald-400' : boardBreakdown.confidence >= 40 ? 'text-amber-400' : 'text-rose-400'
                      }`}>
                        {boardBreakdown.confidence}% ({tr(boardBreakdown.stage)} · {tx(boardBreakdown.statusSummary, boardBreakdown.statusSummary)})
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Board Confidence Fluctuation Breakdown (current season only) */}
            {(() => {
              const seasonStartYear = parseInt((state.season || '2026').slice(0, 4), 10) || 2026;
              const seasonStartDate = `${seasonStartYear}-07-01`;
              const currentSeasonAudit = (state.boardConfidenceAuditLog || []).filter(
                entry => !entry.date || entry.date >= seasonStartDate
              );
              return (
                <div className="mt-4 pt-3.5 border-t border-white/[0.07] space-y-2">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    {tx('理事会信頼度の変動内訳（今季・直近6件）', 'Board Confidence Breakdown (Season · Last 6)', 'Historial de Confianza (Temporada · Últ. 6)')}
                  </h4>
                  {currentSeasonAudit.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      {tx('今季の公式戦評価はまだ記録されていません。', 'No board evaluations recorded yet this season.', 'Aún no hay evaluaciones de la directiva esta temporada.')}
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {currentSeasonAudit.slice(0, 6).map((entry, idx) => (
                        <div key={`${entry.date}_${entry.matchId || idx}`} className="flex items-start justify-between gap-3 rounded-xl bg-[#0b0f17] border border-white/[0.06] px-3 py-2 text-[11px]">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
                              <span>{entry.date}</span>
                              {entry.opponentName && <span className="text-slate-300 font-sans">vs {tr(entry.opponentName)}</span>}
                              <span className="text-slate-500">→ {entry.newConfidence}% ({tr(entry.stage)})</span>
                            </div>
                            <p className="text-slate-300 mt-0.5 leading-snug">
                              {tr((entry.reason || '').replace(/\s*\(信頼度:.*?\)\s*$/, ''))}
                            </p>
                          </div>
                          <span className={`font-mono font-bold shrink-0 tabular-nums ${
                            entry.delta > 0 ? 'text-emerald-400' : entry.delta < 0 ? 'text-rose-400' : 'text-slate-400'
                          }`}>
                            {entry.delta > 0 ? `+${entry.delta}%` : `${entry.delta}%`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Facility Investment (Budget Sink & Board Demands) */}
            <div className="mt-4 pt-4 border-t border-white/[0.07] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                  {tx('クラブ施設投資（予算使途・長期強化）', 'Facility Investments (Budget Sink)', 'Inversiones en Instalaciones')}
                </h4>
                <span className="text-[11px] font-mono text-slate-400">
                  {tx('残予算', 'Available', 'Disponible')}: €{((userClub?.transferBudget || 0) / 1_000_000).toFixed(1)}M
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {([
                  { key: 'training' as ClubFacilityKey, label: tx('練習施設', 'Training Ground', 'Entrenamiento'), effect: tx('成長速度+信頼度', 'Growth + Trust', 'Progreso') },
                  { key: 'youth' as ClubFacilityKey, label: tx('ユース施設', 'Youth Academy', 'Cantera'), effect: tx('昇格選手品質', 'Prospect Quality', 'Calidad Juvenil') },
                  { key: 'medical' as ClubFacilityKey, label: tx('メディカル', 'Medical Center', 'Centro Médico'), effect: tx('回復・負傷軽減', 'Recovery', 'Recuperación') },
                  { key: 'stadium' as ClubFacilityKey, label: tx('スタジアム設備', 'Stadium', 'Estadio'), effect: tx('週給枠+6%/信頼度', 'Wage Cap +6%', 'Límite +6%') }
                ]).map(item => {
                  const lv = state.clubFacilities?.[item.key] ?? 1;
                  const cost = getFacilityUpgradeCost(lv);
                  const canAfford = lv < 5 && (userClub?.transferBudget || 0) >= cost;
                  return (
                    <div key={item.key} className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08] flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{item.label}</span>
                          <span className="text-[11px] font-mono font-bold text-blue-400">Lv.{lv}/5</span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{item.effect}</div>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          const res = investInClubFacility(state, item.key);
                          if (res.success) {
                            onUpdateState(res.state);
                          }
                        }}
                        className={`w-full py-1.5 px-2 rounded-lg text-[11px] font-mono font-bold transition-colors ${
                          lv >= 5
                            ? 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
                            : canAfford
                              ? 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {lv >= 5 ? tx('最大Lv', 'MAX', 'MÁX') : tx(`強化 €${(cost / 1_000_000).toFixed(1)}M`, `Upgrade €${(cost / 1_000_000).toFixed(1)}M`, `Mejorar €${(cost / 1_000_000).toFixed(1)}M`)}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Club Operations & Realism Suite: Manager Contract, FFP, Ticket Pricing, Staff & Retired Legends */}
            {userClub && (() => {
              const mgrContract = ensureManagerContract(state);
              const ffp = evaluateClubFFP(state);
              const currentTicketPrice = state.ticketPriceLevel ?? (['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1'].includes(userClub.league) ? 55 : userClub.division === 3 ? 18 : userClub.division === 2 ? 28 : 38);
              const attEst = computeMatchAttendanceAndGate(userClub, currentTicketPrice, false, state.fanApproval ?? 60);
              const staffMarket = state.staffMarket && state.staffMarket.length > 0 ? state.staffMarket : buildDefaultStaffMarket(userClub, state.currentDate);
              const currentStaff = state.clubStaff || [];
              const staffBonuses = getStaffBonuses(currentStaff);
              const veteranPlayers = userClub.playerIds
                .map(id => state.players[id])
                .filter(p => p && !p.isRetired && p.age >= 32 && !p.retirementAnnounced)
                .sort((a, b) => b.age - a.age)
                .slice(0, 3);
              const retiredPool = state.retiredCoachPool || [];

              return (
                <div className="mt-4 pt-4 border-t border-white/[0.07] space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {/* Manager Contract Card */}
                    {mgrContract && (
                      <div className="p-3.5 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white">{tx('監督契約', 'Manager Contract', 'Contrato del Técnico')}</span>
                          <span className="font-mono text-emerald-400">€{(mgrContract.annualSalary / 1_000_000).toFixed(2)}M / {tx('年', 'yr', 'año')}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-3 gap-y-1 font-mono">
                          <span>{tx('残契約', 'Left', 'Rest.')}: {mgrContract.yearsRemaining}{tx('年', 'y', 'a')} ({mgrContract.endDate})</span>
                          <span>{tx('解除金', 'Clause', 'Cláusula')}: €{(mgrContract.releaseClause / 1_000_000).toFixed(2)}M</span>
                          <span>{tx('条件', 'Target', 'Objetivo')}: {tr(mgrContract.minimumTarget)}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const res = requestManagerContractRenewal(state);
                            setYouthScoutMessage(res.message);
                            if (res.ok) onUpdateState(res.state);
                            setTimeout(() => setYouthScoutMessage(null), 3500);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                        >
                          {tx('契約延長を申請（信頼度55%以上）', 'Request Contract Renewal', 'Solicitar Renovación')}
                        </button>
                      </div>
                    )}

                    {/* FFP / Wage-Ratio Regulation Card */}
                    <div className="p-3.5 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">{tx('FFP・給与比率規定', 'FFP & Wage Ratio', 'FFP y Ratio Salarial')}</span>
                        <span className={`font-mono font-bold ${
                          ffp.status === 'compliant' ? 'text-emerald-400' : ffp.status === 'warning' ? 'text-amber-400' : 'text-rose-400'
                        }`}>
                          {ffp.wageRatioPct}% · {ffp.status === 'compliant' ? tx('適合', 'Compliant', 'OK') : ffp.status === 'warning' ? tx('警告', 'Warning', 'Alerta') : ffp.status === 'registration_limit' ? tx('登録制限', 'Reg. Limit', 'Límite') : tx('制裁対象', 'Sanction', 'Sanción')}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {tx('年俸総額', 'Wages', 'Salarios')}: €{(ffp.annualWageBill / 1_000_000).toFixed(1)}M / {tx('推定売上', 'Rev', 'Ingr.')}: €{(ffp.estimatedAnnualRevenue / 1_000_000).toFixed(1)}M
                        {ffp.pointsDeduction > 0 && ` · -${ffp.pointsDeduction}pts`}
                      </div>
                      <button
                        type="button"
                        onClick={() => onUpdateState(enforceFFPSanction(state))}
                        className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        {tx('財務監査を実行', 'Run FFP Audit', 'Auditar FFP')}
                      </button>
                    </div>
                  </div>

                  {/* Ticket Pricing & Attendance Card */}
                  <div className="p-3.5 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-white">{tx('チケット価格・観客動員設定', 'Ticket Pricing & Attendance', 'Precios de Entrada y Afluencia')}</span>
                      <span className="font-mono text-emerald-300">
                        €{currentTicketPrice} · {attEst.attendance.toLocaleString()} ({attEst.fillRatePct}%) · +€{(attEst.gateReceiptPerMatch / 1_000_000).toFixed(2)}M / {tx('試合', 'match', 'part.')}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={120}
                      step={5}
                      value={currentTicketPrice}
                      onChange={e => onUpdateState({ ...state, ticketPriceLevel: Number(e.target.value) })}
                      className="w-full accent-blue-500 cursor-pointer"
                    />
                  </div>

                  {/* Staff Market & Retired Legend Coach Conversion */}
                  <div className="p-3.5 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-white">{tx('スタッフ雇用・引退選手コーチ登用', 'Staff & Retired Coach Conversion', 'Cuerpo Técnico y Leyendas')}</span>
                      <span className="font-mono text-[11px] text-sky-300">
                        {tx(
                          `成長+${staffBonuses.growthBonusPct}% / スカウト+${staffBonuses.scoutAccuracyPct}% / 回復+${staffBonuses.recoveryBonusPct}%`,
                          `Growth+${staffBonuses.growthBonusPct}% / Scout+${staffBonuses.scoutAccuracyPct}% / Rec+${staffBonuses.recoveryBonusPct}%`,
                          `Prog+${staffBonuses.growthBonusPct}% / Ojeo+${staffBonuses.scoutAccuracyPct}% / Rec+${staffBonuses.recoveryBonusPct}%`
                        )}
                      </span>
                    </div>
                    {currentStaff.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {currentStaff.map(st => (
                          <div key={st.id} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                            <span className="font-semibold text-white">{tr(st.name)}</span>
                            <span className="text-[10px] font-mono text-emerald-300">{st.role.toUpperCase()} {st.rating}</span>
                            <button
                              type="button"
                              onClick={() => onUpdateState(fireClubStaffMember(state, st.id))}
                              className="text-[10px] text-rose-300 hover:text-rose-200 cursor-pointer"
                            >
                              {tx('解任', 'Fire', 'Cesar')}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {[...retiredPool, ...staffMarket].slice(0, 4).map(cand => (
                        <div key={cand.id} className="p-2.5 rounded-lg bg-[#121926] border border-white/[0.06] flex flex-col justify-between gap-2">
                          <div>
                            <div className="font-bold text-white truncate">{tr(cand.name)} {cand.isRetiredLegend ? '★' : ''}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{cand.role.toUpperCase()} · {cand.rating} · €{(cand.monthlySalary / 1000).toFixed(0)}k/{tx('月', 'mo', 'mes')}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const res = hireClubStaffMember(state, cand);
                              if (res.ok) onUpdateState(res.state);
                            }}
                            className="w-full py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold cursor-pointer"
                          >
                            {tx('雇用', 'Hire', 'Contratar')}
                          </button>
                        </div>
                      ))}
                    </div>
                    {veteranPlayers.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
                        <span className="text-[10px] text-slate-400">{tx('引退勧告・指導者候補化:', 'Retire to Coach:', 'Retirar a Técnico:')}</span>
                        {veteranPlayers.map(vp => (
                          vp.retirementAnnounced ? (
                            <button
                              key={vp.id}
                              type="button"
                              onClick={() => {
                                const res = cancelScheduledPlayerRetirement(state, vp.id);
                                if (res.ok) onUpdateState(res.state);
                              }}
                              className="px-2 py-1 rounded bg-slate-700/60 hover:bg-slate-600/70 border border-amber-400/40 text-amber-200 text-[10px] font-bold cursor-pointer"
                            >
                              {localizePlayer(vp.name)} ({tx('今シーズン限りで引退・取消', 'Retiring · Undo', 'Retiro · Deshacer')})
                            </button>
                          ) : (
                            <button
                              key={vp.id}
                              type="button"
                              onClick={() => setConfirmRetirePlayer(vp)}
                              className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-[10px] font-bold cursor-pointer"
                            >
                              {localizePlayer(vp.name)} ({vp.age})
                            </button>
                          )
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Monthly Cashflow Breakdown */}
            {(() => {
              const history = (state.monthlyCashflowHistory || []).filter(e => e.clubId === state.userClubId);
              const latest = history[0];
              const fmtEur = (v: number) =>
                Math.abs(v) >= 1000000
                  ? `${v < 0 ? '-' : ''}€${(Math.abs(v) / 1000000).toFixed(2)}M`
                  : `${v < 0 ? '-' : ''}€${(Math.abs(v) / 1000).toFixed(0)}k`;

              return (
                <div className="mt-4 pt-4 border-t border-white/[0.07] space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      {tx('月次収支キャッシュフロー内訳', 'Monthly Cashflow Breakdown', 'Desglose Mensual de Caja')}
                    </h4>
                    {latest && (
                      <span className="text-[11px] font-mono text-slate-400">{latest.month}</span>
                    )}
                  </div>
                  {latest ? (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div className="bg-[#0e1420]/85 p-3 rounded-xl border border-white/[0.08]">
                          <span className="text-slate-500 block mb-0.5">{tx('入場料収入', 'Gate Receipts', 'Taquilla')}</span>
                          {(() => {
                            const lastActiveGate = latest.gateReceipts > 0 ? latest : history.find(h => h.gateReceipts > 0);
                            return (
                              <>
                                <span className="font-mono font-bold text-emerald-400">+{fmtEur(latest.gateReceipts)}</span>
                                {latest.gateReceipts === 0 && lastActiveGate && (
                                  <span className="block text-[10px] text-slate-400 mt-0.5 font-mono">
                                    {tx(`直近開催 (${lastActiveGate.month})`, `Last match month (${lastActiveGate.month})`, `Últ. mes con partido (${lastActiveGate.month})`)}: +{fmtEur(lastActiveGate.gateReceipts)}
                                  </span>
                                )}
                              </>
                            );
                          })()}
                        </div>
                        <div className="bg-[#0e1420]/85 p-3 rounded-xl border border-white/[0.08]">
                          <span className="text-slate-500 block mb-0.5">{tx('放映権・協賛金', 'TV & Sponsors', 'TV y Patrocinio')}</span>
                          <span className="font-mono font-bold text-sky-400">+{fmtEur(latest.tvAndSponsor)}</span>
                        </div>
                        <div className="bg-[#0e1420]/85 p-3 rounded-xl border border-white/[0.08]">
                          <span className="text-slate-500 block mb-0.5">{tx('月間選手給与支出', 'Monthly Wages', 'Salarios Mes')}</span>
                          <span className="font-mono font-bold text-rose-400">-{fmtEur(latest.wagesPaid)}</span>
                        </div>
                        <div className="bg-[#0e1420]/85 p-3 rounded-xl border border-white/[0.08]">
                          <span className="text-slate-500 block mb-0.5">{tx('月次純収支', 'Net Cashflow', 'Flujo Neto')}</span>
                          <span className={`font-mono font-bold ${latest.netCashflow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {latest.netCashflow >= 0 ? `+${fmtEur(latest.netCashflow)}` : fmtEur(latest.netCashflow)}
                          </span>
                          {typeof latest.budgetImpact === 'number' && (
                            <span className="block text-[10px] text-slate-400 mt-0.5">
                              {tx('予算反映', 'Budget Impact', 'Impacto Presup.')}: {latest.budgetImpact >= 0 ? `+${fmtEur(latest.budgetImpact)}` : fmtEur(latest.budgetImpact)}
                            </span>
                          )}
                        </div>
                      </div>
                      {history.length > 1 && (
                        <div className="flex flex-wrap gap-2 text-[11px] font-mono text-slate-400">
                          {history.slice(0, 4).map(row => (
                            <span key={row.month} className="px-2 py-1 rounded-lg bg-[#0b0f17] border border-white/[0.07]">
                              {row.month}: <span className={row.netCashflow >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{row.netCashflow >= 0 ? `+${fmtEur(row.netCashflow)}` : fmtEur(row.netCashflow)}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      {tx('毎月1日に前月分の入場料・放映権・スポンサー収入と選手給与が精算され、ここに収支内訳が記録されます。', 'Monthly gate receipts, TV/sponsor revenue, and wages settle on the 1st of each month.', 'Cada día 1 del mes se liquidan ingresos y salarios.')}
                    </p>
                  )}
                </div>
              );
            })()}

            {/* Season Income vs Expense Visual Breakdown & Financial Ledger */}
            {(() => {
              const fin = computeSeasonFinancialSummary(state, state.season, userClub || undefined);
              const fmtM = (v: number) =>
                `${v < 0 ? '-' : ''}€${(Math.abs(v) / 1_000_000).toFixed(2)}M`;
              const incomeTransfer = Math.max(0, fin.transferOutIncome || 0);
              const incomePrize = Math.max(0, fin.prizeAndSponsorIncome || 0);
              const incomeGate = Math.max(0, fin.operatingGateReceipts || 0);
              const incomeTv = Math.max(0, fin.operatingTvAndSponsor || 0);
              const totalIncome = incomeTransfer + incomePrize + incomeGate + incomeTv;

              const expenseTransfer = Math.max(0, fin.transferInSpend || 0);
              const expenseWages = Math.max(0, fin.operatingWagesPaid || 0);
              const expenseSeverance = Math.max(0, fin.severancePaid || 0);
              const expenseOther = Math.max(0, -(fin.otherBudgetDelta || 0));
              const totalExpense = expenseTransfer + expenseWages + expenseSeverance + expenseOther;
              const grandTotal = Math.max(1, totalIncome + totalExpense);
              const incomePct = Math.round((totalIncome / grandTotal) * 100);
              const expensePct = 100 - incomePct;
              const netDiff = totalIncome - totalExpense;
              const ledgerEntries = [...(state.financialLedger || [])]
                .filter(e => e && e.clubId === state.userClubId)
                .reverse()
                .slice(0, 8);

              return (
                <div className="mt-4 pt-4 border-t border-white/[0.07] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                      {tx('今季 収入・支出バランス内訳', 'Season Income & Expense Breakdown', 'Ingresos y Gastos de la Temporada')}
                    </h4>
                    <span className={`font-mono font-bold text-xs tabular-nums ${netDiff >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {tx('収支差', 'Net', 'Neto')}: {netDiff >= 0 ? `+${fmtM(netDiff)}` : fmtM(netDiff)}
                    </span>
                  </div>
                  {totalIncome === 0 && totalExpense === 0 && (() => {
                    const prevSummaryKey = Object.keys(state.seasonSummaries || {}).sort((a, b) => b.localeCompare(a))[0];
                    const prevFin = prevSummaryKey ? state.seasonSummaries?.[prevSummaryKey]?.financialSummary : null;
                    if (!prevFin) return null;
                    const pInc = (prevFin.transferOutIncome || 0) + (prevFin.prizeAndSponsorIncome || 0) + (prevFin.operatingGateReceipts || 0) + (prevFin.operatingTvAndSponsor || 0);
                    const pExp = (prevFin.transferInSpend || 0) + (prevFin.operatingWagesPaid || 0) + (prevFin.severancePaid || 0);
                    return (
                      <div className="rounded-lg bg-sky-500/10 border border-sky-500/25 px-3 py-1.5 text-[11px] text-sky-200">
                        {tx(
                          `新シーズン開始直後のため今季累計は精算前です（参考・昨季${prevSummaryKey}実績: 収入 +${fmtM(pInc)} / 支出 -${fmtM(pExp)} / 入場料 +${fmtM(prevFin.operatingGateReceipts || 0)}）`,
                          `New season just opened; settlements start next month (Ref ${prevSummaryKey}: Income +${fmtM(pInc)} / Expense -${fmtM(pExp)} / Gate +${fmtM(prevFin.operatingGateReceipts || 0)})`,
                          `Inicio de temporada; ref. ${prevSummaryKey}: Ingresos +${fmtM(pInc)} / Gastos -${fmtM(pExp)} / Taquilla +${fmtM(prevFin.operatingGateReceipts || 0)}`
                        )}
                      </div>
                    );
                  })()}

                  {/* Income vs Expense Ratio Bar */}
                  <div className="space-y-1">
                    <div className="w-full h-3 rounded-full bg-white/[0.08] overflow-hidden flex">
                      <div className="bg-emerald-500 h-full transition-all" style={{ width: `${incomePct}%` }} />
                      <div className="bg-rose-500 h-full transition-all" style={{ width: `${expensePct}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                      <span className="text-emerald-400 font-bold">{tx('総収入', 'Income', 'Ingresos')}: +{fmtM(totalIncome)} ({incomePct}%)</span>
                      <span className="text-rose-400 font-bold">{tx('総支出', 'Expense', 'Gastos')}: -{fmtM(totalExpense)} ({expensePct}%)</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                    <div className="rounded-xl bg-[#0e1420] border border-white/[0.08] p-3 space-y-1.5">
                      <div className="font-bold text-emerald-400">{tx('収入内訳', 'Income Sources', 'Fuentes de Ingreso')}</div>
                      <div className="flex justify-between font-mono"><span className="text-slate-400 font-sans">{tx('移籍売却収入', 'Player Sales', 'Ventas')}</span><span className="text-emerald-300">+{fmtM(incomeTransfer)}</span></div>
                      <div className="flex justify-between font-mono"><span className="text-slate-400 font-sans">{tx('賞金・スポンサー', 'Prizes & Sponsors', 'Premios y Patroc.')}</span><span className="text-emerald-300">+{fmtM(incomePrize)}</span></div>
                      <div className="flex justify-between font-mono"><span className="text-slate-400 font-sans">{tx('入場料収入', 'Gate Receipts', 'Taquilla')}</span><span className="text-emerald-300">+{fmtM(incomeGate)}</span></div>
                      <div className="flex justify-between font-mono"><span className="text-slate-400 font-sans">{tx('放映権・商業収入', 'TV & Commercial', 'TV y Comercial')}</span><span className="text-emerald-300">+{fmtM(incomeTv)}</span></div>
                    </div>
                    <div className="rounded-xl bg-[#0e1420] border border-white/[0.08] p-3 space-y-1.5">
                      <div className="font-bold text-rose-400">{tx('支出内訳', 'Expenses', 'Gastos')}</div>
                      <div className="flex justify-between font-mono"><span className="text-slate-400 font-sans">{tx('移籍獲得支出', 'Transfer Spend', 'Fichajes')}</span><span className="text-rose-300">-{fmtM(expenseTransfer)}</span></div>
                      <div className="flex justify-between font-mono"><span className="text-slate-400 font-sans">{tx('選手給与支払', 'Wages Paid', 'Salarios')}</span><span className="text-rose-300">-{fmtM(expenseWages)}</span></div>
                      <div className="flex justify-between font-mono"><span className="text-slate-400 font-sans">{tx('違約金・契約解除', 'Severance / Release', 'Rescisiones')}</span><span className="text-rose-300">-{fmtM(expenseSeverance)}</span></div>
                      <div className="flex justify-between font-mono"><span className="text-slate-400 font-sans">{tx('施設投資・その他', 'Facilities & Other', 'Instalac. y Otros')}</span><span className="text-rose-300">-{fmtM(expenseOther)}</span></div>
                    </div>
                  </div>

                  {ledgerEntries.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-300">
                        {tx('直近の予算変動ログ（台帳）', 'Recent Budget Ledger', 'Libro de Movimientos')}
                      </div>
                      <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                        {ledgerEntries.map(entry => (
                          <div key={entry.id} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#0b0f17] border border-white/[0.07] text-[11px]">
                            <div className="min-w-0">
                              <span className="font-mono text-slate-500 mr-2">{entry.date}</span>
                              <span className="text-slate-200 truncate">{tr(entry.description)}</span>
                            </div>
                            <span className={`font-mono font-bold tabular-nums shrink-0 ${entry.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {entry.amount >= 0 ? `+${fmtM(entry.amount)}` : fmtM(entry.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Quick Save Export / Import JSON */}
            <div className="mt-4 pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-white">{tx('セーブのエクスポート / インポート', 'Export / Import Career Save', 'Exportar / Importar Partida')}</h4>
                <p className="text-[11px] text-slate-400">
                  {tx('現在のセーブをJSONファイルとして保存・別端末へ復元できます。', 'Backup or restore your full career as a JSON file.', 'Respalda o restaura tu carrera como archivo JSON.')}
                </p>
                {quickSaveNotice && (
                  <p className="text-[11px] font-bold text-emerald-400 mt-1">{quickSaveNotice}</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    downloadCareerSaveFile(state);
                    setQuickSaveNotice(tx('JSONファイルをエクスポートしました', 'Save exported to JSON file', 'Partida exportada a JSON'));
                  }}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/[0.10] text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-blue-400" />
                  <span>{tx('エクスポート', 'Export JSON', 'Exportar')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => quickImportRef.current?.click()}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/[0.10] text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>{tx('インポート', 'Import JSON', 'Importar')}</span>
                </button>
                <input
                  ref={quickImportRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={async ev => {
                    const file = ev.target.files?.[0];
                    if (!file) return;
                    const text = await file.text();
                    const res = await importSaveDataFromJSONAsync(text);
                    if (res.success && res.state) {
                      onUpdateState(res.state);
                      setQuickSaveNotice(tx(`復元完了: ${res.state.season} (${res.state.currentDate})`, `Restored: ${res.state.season}`, `Restaurado: ${res.state.season}`));
                    } else {
                      setQuickSaveNotice(tx(`復元失敗: ${res.error || '形式エラー'}`, `Import failed: ${res.error || 'Invalid file'}`, `Error: ${res.error || 'Archivo inválido'}`));
                    }
                    ev.target.value = '';
                  }}
                />
              </div>
            </div>

            {/* Manager Resignation Action */}
            <div className="mt-4 pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-white">{tx('監督ポストの辞任', 'Resign from Club', 'Dimitir del Club')}</h4>
                <p className="text-[11px] text-slate-400">
                  {tx(
                    '現在のクラブ監督を退任してフリーエージェントとなり、他クラブからの就任オファーを待つことができます。',
                    'Step down from your current club to become a free agent and consider offers from other clubs.',
                    'Deja el cargo actual para quedar libre y recibir ofertas de otros clubes.'
                  )}
                </p>
              </div>
              {!confirmResign ? (
                <button
                  type="button"
                  onClick={() => setConfirmResign(true)}
                  className="min-h-[38px] px-4 py-2 rounded-xl bg-amber-950/60 hover:bg-amber-900 text-amber-300 border border-amber-800 text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                >
                  {tx('監督を辞任する (フリーになる)', 'Resign (Become Free Agent)', 'Dimitir (Agente Libre)')}
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-amber-300 font-bold">{tx('本当に辞任しますか？', 'Confirm resignation?', '¿Confirmar dimisión?')}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmResign(false);
                      // Generate realistic offers from other clubs
                      const otherClubs = Object.values(state.clubs).filter(
                        c => c.id !== state.userClubId && c.id !== 'free_agent' && !c.isTournamentOnly && (c.league as string) !== 'uefa-tournament' && !isClubDismissedInSeason(state, c.id)
                      );
                      const shuffled = [...otherClubs].sort(() => 0.5 - Math.random()).slice(0, 3);
                      const generatedOffers = shuffled.map(c => {
                        const wageVal = Math.max(15000, Math.round((c.reputation || 70) * 500));
                        const targetStr = c.reputation > 80 ? 'UEFAチャンピオンズリーグ出場' : c.reputation > 70 ? '欧州カップ戦出場権獲得' : 'リーグ1桁順位確保';
                        return {
                          id: `job_offer_${c.id}_${Date.now()}`,
                          clubId: c.id,
                          clubName: c.name,
                          league: c.league,
                          leagueName: c.league,
                          weeklySalary: wageVal,
                          weeklyWage: wageVal,
                          contractYears: 2,
                          transferBudget: c.transferBudget ?? 10000000,
                          wageBudget: c.wageBudget ?? 200000,
                          seasonTarget: targetStr,
                          target: targetStr,
                          message: `${c.name}取締役会より、新監督就任の正式オファーが届いています。今季目標「${targetStr}」に向けた手腕に期待が寄せられています。`,
                          status: 'pending' as const,
                          expiryDate: '2026-12-31'
                        };
                      });

                      const resignationNews: NewsItem = {
                        id: `news_res_${Date.now()}`,
                        headline: `【電撃辞任】${state.manager.name}監督が${userClub?.name || '所属クラブ'}の監督を辞任！`,
                        body: `${state.manager.name}監督がクラブ首脳陣に辞意を申し入れ、双方合意のもとで契約が解除されました。現在フリーの身となり、各クラブからの招聘を待っています。`,
                        date: state.currentDate,
                        category: 'board',
                        importance: 'high'
                      };

                      onUpdateState({
                        ...state,
                        userClubId: '',
                        isManagerFreeAgent: true,
                        managerJobOffers: generatedOffers as any,
                        news: deduplicateNewsItems([resignationNews, ...state.news]).slice(0, 150)
                      });
                    }}
                    className="min-h-[36px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {tx('辞任を実行', 'Confirm Resign', 'Confirmar')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResign(false)}
                    className="min-h-[36px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {t.cancel}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Free Agent Manager Job Offers (Requirement 18) */}
          {(state.isManagerFreeAgent || !state.userClubId) && (
            <div className="bg-[#121926] border border-blue-500/40 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-white/[0.08]">
                <Globe className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                    <span>💼 {tx('新監督就任打診・オファー一覧', 'Managerial Job Offers', 'Ofertas de Entrenador')}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-blue-500/30 whitespace-nowrap">
                      {tx('フリーエージェント中', 'Free Agent', 'Agente Libre')}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    {tx(
                      '世界各国のクラブから届いている新監督就任オファーです。受諾すると即座にそのクラブの指揮官に就任します。',
                      'Official managerial offers from clubs worldwide. Accepting immediately appoints you as head coach.',
                      'Ofertas oficiales de clubes de todo el mundo. Aceptar te nombra entrenador al instante.'
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(state.managerJobOffers || []).map((offer: any) => {
                  const targetClub = state.clubs[offer.clubId];
                  return (
                    <div key={offer.id} className="p-4 rounded-2xl bg-[#0b0f17] border border-white/[0.08] space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-bold text-white">{tr(offer.clubName || '')}</h4>
                          <span className="text-[11px] text-slate-400 font-mono">{localizeComp(offer.league)}</span>
                        </div>
                        <span className="text-xs font-bold text-emerald-400 font-mono">
                          €{(((offer.weeklyWage ?? offer.weeklySalary ?? 15000)) / 1000).toFixed(0)}k{tx('/週', '/wk', '/sem')}
                        </span>
                      </div>

                      <div className="space-y-1 text-xs text-slate-300 border-t border-white/[0.08]/60 pt-2">
                        <div className="flex justify-between">
                          <span className="text-slate-400">{tx('理事会目標:', 'Board Target:', 'Objetivo:') }</span>
                          <span className="font-semibold text-amber-300">{tr(offer.seasonTarget || offer.target || targetClub?.target || '上位進出')}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">{tx('補強予算:', 'Transfer Budget:', 'Presupuesto:')}</span>
                          <span className="font-mono text-emerald-400">€{((offer.transferBudget ?? targetClub?.transferBudget ?? 0) / 1000000).toFixed(1)}M</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">{tx('契約期間:', 'Contract Length:', 'Duración:')}</span>
                          <span className="font-semibold text-slate-200">{tx(`${offer.contractYears || 2}年契約`, `${offer.contractYears || 2}-Year Deal`, `${offer.contractYears || 2} años`)}</span>
                        </div>
                      </div>

                      {(() => {
                        const isDismissedSameSeason = isClubDismissedInSeason(state, offer.clubId);
                        return (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isDismissedSameSeason}
                              onClick={() => {
                                if (isDismissedSameSeason) return;
                                const targetClubObj = state.clubs[offer.clubId];
                                const nextClubs = { ...state.clubs };
                                if (state.userClubId && nextClubs[state.userClubId]) {
                                  nextClubs[state.userClubId] = { ...nextClubs[state.userClubId], isUserClub: false };
                                }
                                if (targetClubObj) {
                                  nextClubs[offer.clubId] = { ...targetClubObj, isUserClub: true };
                                }
                                const nextTactics = targetClubObj
                                  ? getDefaultTacticsForClub(targetClubObj, state.players)
                                  : state.tactics;
                                const appointmentNews: NewsItem = {
                                  id: `news_app_${Date.now()}`,
                                  headline: `【新監督就任】${offer.clubName}が新指揮官に${state.manager.name}氏の就任を発表！`,
                                  body: `${offer.clubName}は本日、新指揮官として${state.manager.name}監督と正式契約を結んだことを発表しました。就任直後はクラブの現行布陣（${nextTactics.formation}）をベースに戦いつつ、${state.manager.preferredFormation ? `得意の${state.manager.preferredFormation}を含む` : ''}監督の戦術的色彩に期待が集まります。目標は「${offer.seasonTarget || offer.target || '上位進出'}」です。`,
                                  date: state.currentDate,
                                  category: 'press',
                                  importance: 'high'
                                };

                                const oldClubId = state.userClubId;
                                const nextFixtures = state.fixtures.map(f => ({
                                  ...f,
                                  isUserMatch: (f.homeClubId === offer.clubId || f.awayClubId === offer.clubId) && f.status === 'upcoming'
                                }));
                                const nextYouth =
                                  oldClubId !== offer.clubId
                                    ? generateRandomYouthAcademy(targetClubObj?.country || 'イングランド', 6, state.currentDate)
                                    : state.youthAcademy;

                                onUpdateState({
                                  ...state,
                                  userClubId: offer.clubId,
                                  clubs: nextClubs,
                                  tactics: nextTactics,
                                  fixtures: nextFixtures,
                                  youthAcademy: nextYouth,
                                  isManagerFreeAgent: false,
                                  managerJobOffers: [],
                                  boardConfidence: calculateAppointmentInitialConfidence(state.manager, targetClubObj),
                                  fanApproval: Math.max(54, Math.min(70, 56 + Math.round(((state.manager.reputation || 50) - 50) * 0.25))),
                                  consecutiveLosses: 0,
                                  consecutiveWinless: 0,
                                  boardWarningIssued: false,
                                  boardWarningMatchCount: 0,
                                  boardConfidenceRollingLog: [],
                                  news: deduplicateNewsItems([appointmentNews, ...state.news]).slice(0, 150)
                                });
                              }}
                              className={`flex-1 py-2.5 rounded-xl font-black text-xs transition-all shadow-md whitespace-nowrap ${
                                isDismissedSameSeason
                                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                  : 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer'
                              }`}
                            >
                              {isDismissedSameSeason
                                ? tx('同一シーズン内は再就任不可', 'Cannot Rejoin Same Season', 'No disponible esta temporada')
                                : tx('このクラブの監督に就任する (受諾)', 'Accept Offer & Join Club', 'Aceptar y Unirse al Club')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const declineNews: NewsItem = {
                                  id: `news_dec_${Date.now()}_${offer.clubId}`,
                                  headline: `【オファー辞退】${state.manager.name}監督、${offer.clubName}の監督就任要請を辞退`,
                                  body: `${state.manager.name}監督は${offer.clubName}からの監督就任オファーを丁重に辞退しました。`,
                                  date: state.currentDate,
                                  category: 'press',
                                  importance: 'low'
                                };
                                onUpdateState({
                                  ...state,
                                  managerJobOffers: (state.managerJobOffers || []).filter((o: any) => o.id !== offer.id),
                                  news: deduplicateNewsItems([declineNews, ...state.news]).slice(0, 150)
                                });
                              }}
                              className="px-4 py-2.5 rounded-xl font-bold text-xs bg-slate-800 hover:bg-rose-950/70 hover:text-rose-200 hover:border-rose-500/50 border border-white/[0.10] text-slate-300 transition-all cursor-pointer whitespace-nowrap"
                            >
                              {tx('辞退', 'Decline', 'Rechazar')}
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Save & Reset Controls */}
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-bold text-white">{tx('キャリアセーブ管理', 'Career Save Management', 'Gestión de Guardado')}</h4>
              <p className="text-xs text-slate-400 mt-0.5">
                {tx(
                  'ゲーム状態は自動で永続ストレージに保存されますが、手動セーブも可能です。',
                  'Game progress is saved automatically to persistent storage, or you can save manually anytime.',
                  'El progreso se guarda automáticamente en almacenamiento persistente, o puedes guardar manualmente.'
                )}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleManualSave}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saveSuccess ? tx('セーブ完了！', 'Saved!', '¡Guardado!') : tx('キャリアを手動保存', 'Save Career Now', 'Guardar Carrera')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBSECTION 4: SETTINGS & DATA RESET */}
      {subSection === 'settings' && (
        <SettingsPanel
          state={state}
          onUpdateState={onUpdateState}
          onTriggerCareerReset={triggerResetModal}
          onReplayTutorial={onReplayTutorial}
        />
      )}

      {confirmRetirePlayer && (
        <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-[#121926] border border-amber-500/35 p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-white">
              {tx('引退勧告の確認', 'Confirm Retirement Recommendation', 'Confirmar Recomendación de Retiro')}
            </h3>
            <p className="text-sm text-slate-200 leading-relaxed">
              <strong className="text-amber-300">{localizePlayer(confirmRetirePlayer.name)}</strong>
              <br />
              {tx(
                '今シーズン限りで引退します。シーズン終了までは通常どおり出場できます',
                'Will retire at the end of this season. Remains available for selection until season end.',
                'Se retirará al final de esta temporada. Seguirá disponible hasta que termine la temporada.'
              )}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRetirePlayer(null)}
                className="min-h-[40px] px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                {tx('キャンセル', 'Cancel', 'Cancelar')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = confirmPlayerRetirementEndOfSeason(state, confirmRetirePlayer.id, 'coach_path');
                  setConfirmRetirePlayer(null);
                  if (res.ok) onUpdateState(res.state);
                }}
                className="min-h-[40px] px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
              >
                {tx('OK（確定する）', 'OK (Confirm)', 'OK (Confirmar)')}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
