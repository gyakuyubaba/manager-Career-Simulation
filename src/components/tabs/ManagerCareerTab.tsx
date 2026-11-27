import React, { useState, useEffect } from 'react';
import { GameWorldState, YouthProspect, NewsItem } from '../../types/game';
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
import { saveGameToStorage } from '../../engine/storageEngine';
import { generateRandomYouthAcademy } from '../../data/youthGenerator';
import { getDefaultTacticsForClub } from '../../data/squadPopulator';
import { SettingsPanel } from '../SettingsPanel';

interface Props {
  state: GameWorldState;
  onUpdateState: (newState: GameWorldState) => void;
  onPromoteYouth: (youth: YouthProspect) => void;
  onRequestReset?: () => void;
  onResetCareer: () => void;
  initialSubSection?: 'academy_training' | 'career_trophies' | 'finance_board' | 'settings';
}

export const ManagerCareerTab: React.FC<Props> = ({ 
  state, 
  onUpdateState, 
  onPromoteYouth,
  onRequestReset,
  onResetCareer,
  initialSubSection
}) => {
  const { t, tx, tr, localizeNat, localizeStyle, localizeComp } = useI18n();
  const [subSection, setSubSection] = useState<'academy_training' | 'career_trophies' | 'finance_board' | 'settings'>(initialSubSection || 'academy_training');
  const [confirmResign, setConfirmResign] = useState(false);

  useEffect(() => {
    if (initialSubSection) {
      setSubSection(initialSubSection);
    }
  }, [initialSubSection]);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;

  const trainingOptions = [
    {
      id: 'バランス総合',
      label: tx('バランス総合', 'Balanced Overall', 'Equilibrio General'),
      desc: tx('全体的な戦術浸透と基礎フィットネスの向上', 'Improve overall tactical familiarity and base fitness', 'Mejora la familiaridad táctica general y el físico base')
    },
    {
      id: '攻撃・連係強化',
      label: tx('攻撃・連係強化', 'Attacking & Link-up', 'Ataque y Asociación'),
      desc: tx('パススピードとフィニッシュ精度を高める', 'Boost passing tempo and finishing precision', 'Mejora velocidad de pase y precisión de remate')
    },
    {
      id: '守備戦術・プレス',
      label: tx('守備戦術・プレス', 'Defensive Shape & Press', 'Defensa y Presión'),
      desc: tx('守備陣形とプレッシングの連動性を強化', 'Strengthen defensive shape and coordinated pressing', 'Refuerza bloque defensivo y coordinación de presión')
    },
    {
      id: 'コンディション回復',
      label: tx('コンディション回復', 'Condition Recovery', 'Recuperación Física'),
      desc: tx('疲労蓄積を大幅に解消（リカバリー重視）', 'Significantly reduce accumulated fatigue (recovery focus)', 'Reduce notablemente la fatiga acumulada (enfoque recuperación)')
    },
    {
      id: '若手重点育成',
      label: tx('若手重点育成', 'Youth Development', 'Desarrollo Juvenil'),
      desc: tx('21歳以下の選手の能力成長スピードがアップ', 'Accelerate attribute growth for players aged 21 and under', 'Acelera la progresión de jugadores de 21 años o menos')
    }
  ] as const;

  const [youthScoutMessage, setYouthScoutMessage] = useState<string | null>(null);

  const handleScoutNewYouth = () => {
    const clubCountry = userClub?.country || (state.manager.nationality === '日本' ? '日本' : 'イングランド');
    const newAcademy = generateRandomYouthAcademy(clubCountry, 6);
    onUpdateState({
      ...state,
      youthAcademy: newAcademy
    });
    setYouthScoutMessage(tx(
      'スカウト網が新しい有望ユース選手を発掘・選出しました！',
      'Scouting network has discovered and selected new youth prospects!',
      '¡La red de ojeadores ha descubierto nuevas promesas juveniles!'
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
      <div className="relative rounded-3xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-900">
        <img
          src="/src/assets/images/trophy_celebration_1790585081399.jpg"
          alt="Trophy Celebration"
          referrerPolicy="no-referrer"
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
            <span>{tx('名声度:', 'Reputation:', 'Reputación:')} <strong className="text-amber-400 font-mono">{state.manager.reputation}</strong> / 100</span>
          </div>
        </div>
      </div>

      {/* Sub navigation buttons */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setSubSection('academy_training')}
          className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            subSection === 'academy_training'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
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
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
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
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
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

      {/* SUBSECTION 1: ACADEMY & TRAINING */}
      {subSection === 'academy_training' && (
        <div className="space-y-5">
          
          {/* Weekly Training Focus */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-800">
              <Dumbbell className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                {tx('週間トレーニング方針', 'Weekly Training Focus', 'Enfoque de Entrenamiento Semanal')}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {trainingOptions.map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateState({ ...state, trainingFocus: opt.id })}
                  className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    state.trainingFocus === opt.id
                      ? 'bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-500/30 text-white'
                      : 'bg-slate-800/40 border-slate-700/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">{opt.label}</span>
                    {state.trainingFocus === opt.id && <Check className="w-4 h-4 text-emerald-400" />}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Youth Academy Prospects */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-blue-400" />
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    {tx('ユースアカデミー発掘有望株', 'Youth Academy Wonderkids', 'Promesas de la Cantera')}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {tx(
                      '世界基準のスカウティングネットワークにより発掘されたアカデミー所属生',
                      'Academy prospects discovered through our global scouting network',
                      'Jugadores de academia descubiertos por nuestra red global de ojeadores'
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-xs text-slate-400 font-mono font-bold bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-800 whitespace-nowrap">
                  {tx(`${state.youthAcademy.length} 名`, `${state.youthAcademy.length} Players`, `${state.youthAcademy.length} Jugadores`)}
                </span>
                <button
                  type="button"
                  onClick={handleScoutNewYouth}
                  className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md shadow-blue-600/20 cursor-pointer whitespace-nowrap"
                  title={tx('世界・国内スカウト網を再展開して新しいユース選手候補を発掘します', 'Redeploy domestic and global scouts to discover new youth candidates', 'Redespliega ojeadores para descubrir nuevos talentos juveniles')}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{tx('新ユース再スカウト', 'Re-Scout Youth', 'Otear Cantera')}</span>
                </button>
              </div>
            </div>

            {youthScoutMessage && (
              <div className="mb-3 p-3 rounded-xl bg-blue-950/80 border border-blue-500/50 text-blue-200 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                <Sparkles className="w-4 h-4 text-blue-400 shrink-0" />
                <span>{youthScoutMessage}</span>
              </div>
            )}

            <div className="space-y-3">
              {state.youthAcademy.map(prospect => (
                <div 
                  key={prospect.id}
                  className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-white">{prospect.name}</span>
                      <span className="text-[10px] bg-blue-950 text-blue-300 font-mono px-1.5 py-0.5 rounded border border-blue-800">
                        {prospect.position}
                      </span>
                      <span className="text-xs text-slate-400 font-mono">{tx(`${prospect.age}歳`, `Age ${prospect.age}`, `${prospect.age} años`)} · {localizeNat(prospect.nationality)}</span>
                    </div>

                    <p className="text-xs text-slate-400 mt-1 italic">
                      {tx('スカウト寸評:', 'Scout Note:', 'Informe:')} &ldquo;{tr(prospect.scoutReport)}&rdquo;
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mt-2 font-mono">
                      <span>{tx('現在能力:', 'OVR:', 'MED:')} <strong className="text-white">{prospect.ovr}</strong></span>
                      <span>{tx('潜在ポテンシャル:', 'POT:', 'POT:')} <strong className="text-emerald-400 font-bold">{prospect.potential}</strong></span>
                      <span>{tx('プレースタイル:', 'Style:', 'Estilo:')} {localizeStyle(prospect.playstyle)}</span>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {prospect.promoted ? (
                      <span className="inline-block px-3 py-1.5 rounded-xl bg-slate-800 text-slate-400 text-xs font-bold whitespace-nowrap">
                        {tx('トップチーム昇格済', 'Promoted to First Team', 'Ascendido al Primer Equipo')}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onPromoteYouth(prospect)}
                        className="min-h-[38px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-all shadow-md shadow-emerald-500/10 cursor-pointer whitespace-nowrap"
                      >
                        {tx('トップチームへ昇格', 'Promote to First Team', 'Subir al Primer Equipo')}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* SUBSECTION 2: CAREER & NATIONAL TEAM */}
      {subSection === 'career_trophies' && (
        <div className="space-y-5">
          {/* Career Record Summary */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl">
            <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-800">
              <Trophy className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">{tx('通算監督キャリア戦績', 'Career Managerial Record', 'Historial de Carrera')}</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
                <span className="text-xs text-slate-500 block">{tx('指揮試合数', 'Matches Managed', 'Partidos Dirigidos')}</span>
                <span className="text-xl font-bold text-white font-mono">{state.manager.matchesManaged}</span>
              </div>
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
                <span className="text-xs text-slate-500 block">{tx('勝敗 (勝/分/敗)', 'Record (W/D/L)', 'Balance (G/E/P)')}</span>
                <span className="text-base sm:text-lg font-bold text-emerald-400 font-mono">
                  {tx(
                    `${state.manager.wins}勝 ${state.manager.draws}分 ${state.manager.losses}敗`,
                    `${state.manager.wins}W ${state.manager.draws}D ${state.manager.losses}L`,
                    `${state.manager.wins}G ${state.manager.draws}E ${state.manager.losses}P`
                  )}
                </span>
              </div>
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
                <span className="text-xs text-slate-500 block">{tx('通算勝率', 'Win Rate', '% Victorias')}</span>
                <span className="text-xl font-bold text-white font-mono">
                  {state.manager.matchesManaged > 0 
                    ? ((state.manager.wins / state.manager.matchesManaged) * 100).toFixed(1)
                    : 0}%
                </span>
              </div>
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
                <span className="text-xs text-slate-500 block">{tx('獲得メジャートロフィー', 'Major Trophies', 'Títulos Mayores')}</span>
                <span className="text-xl font-bold text-amber-300 font-mono">{state.manager.careerTrophies}</span>
              </div>
            </div>
          </div>

          {/* National Team Management Status */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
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
              <div className="bg-slate-950 border border-sky-500/35 rounded-2xl p-4 space-y-2 text-xs">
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
              <div className="bg-slate-950 border border-emerald-500/40 rounded-2xl p-4 space-y-2 text-xs">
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
              <div className="text-xs text-slate-400 bg-slate-950 p-4 rounded-2xl border border-slate-800 leading-relaxed">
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
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl">
            <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-800">
              <ShieldAlert className="w-4 h-4 text-purple-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">{tx('クラブ財務・給与状況', 'Club Finances & Payroll', 'Finanzas y Salarios')}</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
                <span className="text-slate-500 block mb-1">{tx('移籍補強残高', 'Transfer Budget', 'Presupuesto Fichajes')}</span>
                <span className="text-base sm:text-lg font-bold text-white font-mono">
                  €{((userClub?.transferBudget || 0) / 1000000).toFixed(1)}M
                </span>
              </div>
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
                <span className="text-slate-500 block mb-1">{tx('週給予算枠', 'Wage Budget', 'Presupuesto Salarial')}</span>
                <span className="text-base sm:text-lg font-bold text-white font-mono">
                  €{((userClub?.wageBudget || 0) / 1000).toFixed(0)}k {tx('/週', '/wk', '/sem')}
                </span>
              </div>
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
                <span className="text-slate-500 block mb-1">{tx('現在の選手給与総額', 'Current Wage Spend', 'Gasto Salarial Actual')}</span>
                <span className="text-base sm:text-lg font-bold text-slate-300 font-mono">
                  €{((userClub?.currentWageSpend || 0) / 1000).toFixed(0)}k {tx('/週', '/wk', '/sem')}
                </span>
              </div>
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
                <span className="text-slate-500 block mb-1">{tx('理事会支持率', 'Board Confidence', 'Confianza Directiva')}</span>
                <span className={`text-base sm:text-lg font-bold font-mono ${
                  state.boardConfidence >= 65 ? 'text-emerald-400' : state.boardConfidence >= 40 ? 'text-amber-400' : 'text-rose-400'
                }`}>
                  {state.boardConfidence}% ({state.boardConfidence >= 65
                    ? tx('極めて強固', 'Very Secure', 'Muy Sólida')
                    : state.boardConfidence >= 40
                      ? tx('注視中', 'Monitored', 'En Observación')
                      : tx('解任寸前・危機', 'Critical Risk', 'Riesgo Crítico')})
                </span>
              </div>
            </div>

            {/* Manager Resignation Action */}
            <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3">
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
                        c => c.id !== state.userClubId && c.id !== 'free_agent' && !c.isTournamentOnly && (c.league as string) !== 'uefa-tournament'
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
                        news: [resignationNews, ...state.news]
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
            <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
                <Globe className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                    <span>💼 {tx('新監督就任打診・オファー一覧', 'Managerial Job Offers', 'Ofertas de Entrenador')}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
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
                    <div key={offer.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-bold text-white">{offer.clubName}</h4>
                          <span className="text-[11px] text-slate-400 font-mono">{localizeComp(offer.league)}</span>
                        </div>
                        <span className="text-xs font-bold text-emerald-400 font-mono">
                          €{(((offer.weeklyWage ?? offer.weeklySalary ?? 15000)) / 1000).toFixed(0)}k{tx('/週', '/wk', '/sem')}
                        </span>
                      </div>

                      <div className="space-y-1 text-xs text-slate-300 border-t border-slate-800/60 pt-2">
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

                      <button
                        type="button"
                        onClick={() => {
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
                            body: `${offer.clubName}は本日、新指揮官として${state.manager.name}監督と正式契約を結んだことを発表しました。目標である「${offer.seasonTarget || offer.target || '上位進出'}」に向けて手腕が期待されます。`,
                            date: state.currentDate,
                            category: 'press',
                            importance: 'high'
                          };

                          onUpdateState({
                            ...state,
                            userClubId: offer.clubId,
                            clubs: nextClubs,
                            tactics: nextTactics,
                            isManagerFreeAgent: false,
                            managerJobOffers: [],
                            boardConfidence: 80,
                            consecutiveLosses: 0,
                            news: [appointmentNews, ...state.news]
                          });
                        }}
                        className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-all shadow-md cursor-pointer whitespace-nowrap"
                      >
                        {tx('このクラブの監督に就任する (受諾)', 'Accept Offer & Join Club', 'Aceptar y Unirse al Club')}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Save & Reset Controls */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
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
                className="min-h-[38px] px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saveSuccess ? tx('セーブ完了！', 'Saved!', '¡Guardado!') : tx('キャリアを手動保存', 'Save Career Now', 'Guardar Carrera')}</span>
              </button>

              <button
                type="button"
                onClick={triggerResetModal}
                className="min-h-[38px] px-4 py-2.5 rounded-xl bg-red-950/60 hover:bg-red-900 text-red-300 border border-red-800/80 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{tx('初期化', 'Reset Career', 'Reiniciar')}</span>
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
        />
      )}

    </div>
  );
};
