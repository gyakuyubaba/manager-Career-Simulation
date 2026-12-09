import React, { useState, useEffect, useMemo } from 'react';
import { GameWorldState } from '../types/game';
import { formatDateJP, FastForwardTargetType, computeSkipPreviewInfo } from '../engine/dateEngine';
import { useI18n } from '../i18n/LanguageContext';
import { Calendar, FastForward, Play, ChevronDown, DollarSign, Activity, Globe, CheckSquare, Square } from 'lucide-react';
import { getContrastInkColor } from './common/FootballVisuals';

interface Props {
  state: GameWorldState;
  onAdvanceDay: () => void;
  onFastForward: (type: FastForwardTargetType) => void;
  onOpenCalendar?: () => void;
  onAdvanceDeadlineHours?: (hours: 1 | 2) => void;
  stopBeforeImportantMatch?: boolean;
  onToggleStopBeforeImportantMatch?: (next: boolean) => void;
  isSimulating: boolean;
}

export const HeaderNav: React.FC<Props> = ({
  state,
  onAdvanceDay,
  onFastForward,
  onOpenCalendar,
  onAdvanceDeadlineHours,
  stopBeforeImportantMatch = false,
  onToggleStopBeforeImportantMatch,
  isSimulating
}) => {
  const [showSkipMenu, setShowSkipMenu] = useState(false);
  const { language, t, tx, tr } = useI18n();

  useEffect(() => {
    if (!showSkipMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSkipMenu(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSkipMenu]);

  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;
  const activeNt = state.nationalManager?.status === 'active' ? state.nationalManager : null;
  const activeNtRank = activeNt
    ? state.fifaRankings?.find(r => r.nationCode === activeNt.activeNationCode)?.rank
    : undefined;

  const localizedBoardStage = state.boardConfidenceStage
    ? tr(state.boardConfidenceStage)
    : (state.boardConfidence >= 60
        ? tx('通常', 'Normal', 'Normal')
        : state.boardConfidence >= 40
          ? tx('警告', 'Warning', 'Alerta')
          : state.boardConfidence >= 20
            ? tx('解任危機', 'At Risk', 'En Riesgo')
            : tx('解任', 'Sacked', 'Despedido'));

  const skipPreviews = useMemo(
    () => (showSkipMenu ? computeSkipPreviewInfo(state, language) : null),
    [showSkipMenu, state.currentDate, state.fixtures.length, state.userClubId, state.nationalManager?.activeNationCode, language]
  );

  return (
    <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2">
        <div className="flex items-center justify-between gap-2 sm:gap-3">

          {/* Zone 1: Club / National Team Identity */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {userClub ? (
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 shadow-sm border border-white/15"
                style={{
                  backgroundColor: userClub.primaryColor,
                  color: getContrastInkColor(userClub.primaryColor)
                }}
              >
                {tr(userClub.shortName)}
              </div>
            ) : activeNt ? (
              <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-lg shrink-0">
                {activeNt.flag}
              </div>
            ) : null}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs sm:text-sm font-bold text-white tracking-tight truncate">
                  {userClub ? tr(userClub.name) : (activeNt ? `${tr(activeNt.nationName)}${language === 'ja' ? '代表' : ' NT'}` : tx('フリー監督', 'Unemployed', 'Sin equipo'))}
                </span>
                {activeNt && userClub && (
                  <span className="hidden md:inline-block px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-[10px] font-bold text-sky-300 shrink-0 whitespace-nowrap">
                    {activeNt.flag} {tr(activeNt.nationName)}{tx('代表兼任', ' Dual NT', ' Sel. Nac.')}
                  </span>
                )}
                {activeNt && !userClub && (
                  <span className="hidden md:inline-block px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-[10px] font-bold text-sky-300 shrink-0 whitespace-nowrap">
                    {tx('代表専念', 'Full-Time NT', 'Selección')}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-400 font-mono tabular-nums truncate">
                <span className="text-slate-200 font-semibold whitespace-nowrap">
                  {language === 'ja' ? formatDateJP(state.currentDate) : state.currentDate}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-400 whitespace-nowrap">{state.season}</span>
                {activeNt && activeNtRank && (
                  <span className="hidden md:inline text-sky-300 font-bold whitespace-nowrap">
                    · #{activeNtRank}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Zone 2: Desktop Budgets & Board */}
          {userClub ? (
            <div className="hidden lg:flex items-center gap-5 text-xs text-slate-300 shrink-0">
              <div className="flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t.transferBudget}:</span>
                <span className="font-bold text-white font-mono tabular-nums">
                  €{(userClub.transferBudget / 1000000).toFixed(1)}M
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-blue-400" />
                <span>{t.boardConfidence}:</span>
                <span className="font-bold text-emerald-400 font-mono tabular-nums">
                  {state.boardConfidence}%
                </span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                  state.boardConfidence >= 60 ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                  state.boardConfidence >= 40 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                  state.boardConfidence >= 20 ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                  'bg-red-600 text-white font-black'
                }`}>
                  {localizedBoardStage}
                </span>
              </div>
              {state.isTransferWindowOpen && (
                <div className="text-[11px] text-amber-300 font-mono tabular-nums">
                  {t.transferDeadlineDays} {state.transferWindowClosingDays}{t.daysRemaining}
                </div>
              )}
            </div>
          ) : activeNt ? (
            <div className="hidden lg:flex items-center gap-5 text-xs text-slate-300 shrink-0">
              <div className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-sky-400" />
                <span>{tx('協会信任度', 'FA Trust', 'Confianza Fed.')}:</span>
                <span className="font-bold text-sky-300 font-mono tabular-nums">
                  {activeNt.boardConfidence}%
                </span>
              </div>
              <div className="text-xs font-mono text-slate-300 tabular-nums">
                {tx(`${activeNt.wins}勝 ${activeNt.draws}分 ${activeNt.losses}敗`, `${activeNt.wins}W ${activeNt.draws}D ${activeNt.losses}L`)}
              </div>
            </div>
          ) : null}

          {/* Zone 3: Date Advance & Skip Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 relative shrink-0">
            {state.isTransferWindowOpen && state.transferWindowClosingDays === 0 && onAdvanceDeadlineHours && (
              <div className="flex items-center gap-1 bg-amber-500/10 border border-amber-500/30 rounded-xl p-1">
                <span className="text-[10px] font-bold text-amber-300 font-mono px-1 whitespace-nowrap">
                  {state.deadlineHoursRemaining ?? 14}h
                </span>
                <button
                  type="button"
                  onClick={() => onAdvanceDeadlineHours(1)}
                  disabled={isSimulating}
                  className="px-2 py-1 min-h-[32px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                >
                  +1h
                </button>
                <button
                  type="button"
                  onClick={() => onAdvanceDeadlineHours(2)}
                  disabled={isSimulating}
                  className="px-2 py-1 min-h-[32px] rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] cursor-pointer"
                >
                  +2h
                </button>
              </div>
            )}

            {onOpenCalendar && (
              <button
                type="button"
                onClick={onOpenCalendar}
                className="min-w-[40px] min-h-[40px] p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors flex items-center justify-center cursor-pointer"
                aria-label={tx('日程・カレンダーを開く', 'Open Schedule & Calendar', 'Abrir Calendario')}
                title={tx('日程・カレンダー', 'Schedule & Calendar', 'Calendario')}
              >
                <Calendar className="w-4 h-4 text-emerald-400" />
              </button>
            )}

            <button
              type="button"
              onClick={onAdvanceDay}
              disabled={isSimulating}
              className="min-h-[44px] px-3 sm:px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-extrabold text-xs sm:text-sm transition-all shadow-md shadow-emerald-500/15 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>{t.nextDay}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSkipMenu(prev => !prev)}
              disabled={isSimulating}
              aria-expanded={showSkipMenu}
              aria-haspopup="menu"
              aria-label={tx('早送りメニューを開く', 'Open Fast Forward Menu', 'Abrir menú de avance')}
              className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <FastForward className="w-4 h-4 text-emerald-400" />
              <ChevronDown className="w-3 h-3 text-slate-400 ml-0.5" />
            </button>

            {/* Backdrop & Redesigned Skip Dropdown Menu (NO Reset Button!) */}
            {showSkipMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowSkipMenu(false)}
                  aria-hidden="true"
                />
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl py-2 z-50"
                >
                  <div className="px-4 py-2 text-xs font-extrabold text-slate-300 border-b border-slate-800">
                    {tx('どこまで進めますか', 'Fast Forward To', '¿Hasta dónde avanzar?')}
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setShowSkipMenu(false); onFastForward('next_match'); }}
                    className="w-full min-h-[44px] text-left px-4 py-2.5 text-xs sm:text-sm text-slate-100 hover:bg-slate-800 hover:text-emerald-300 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-semibold">{t.skipNextMatch}</span>
                    <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
                      {skipPreviews?.next_match || '—'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setShowSkipMenu(false); onFastForward('days_7'); }}
                    className="w-full min-h-[44px] text-left px-4 py-2.5 text-xs sm:text-sm text-slate-100 hover:bg-slate-800 hover:text-emerald-300 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-semibold">{t.skip7Days}</span>
                    <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
                      {skipPreviews?.days_7 || '+7d'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setShowSkipMenu(false); onFastForward('end_of_month'); }}
                    className="w-full min-h-[44px] text-left px-4 py-2.5 text-xs sm:text-sm text-slate-100 hover:bg-slate-800 hover:text-emerald-300 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-semibold">{t.skipMonthEnd}</span>
                    <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
                      {skipPreviews?.end_of_month || 'EOM'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setShowSkipMenu(false); onFastForward('transfer_window_open'); }}
                    className="w-full min-h-[44px] text-left px-4 py-2.5 text-xs sm:text-sm text-slate-100 hover:bg-slate-800 hover:text-emerald-300 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-semibold">{t.skipTransferOpen}</span>
                    <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
                      {skipPreviews?.transfer_window_open || '1/1 · 7/1'}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setShowSkipMenu(false); onFastForward('transfer_window_close'); }}
                    className="w-full min-h-[44px] text-left px-4 py-2.5 text-xs sm:text-sm text-slate-100 hover:bg-slate-800 hover:text-emerald-300 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-semibold">{t.skipDeadline}</span>
                    <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
                      {skipPreviews?.transfer_window_close || '8/31'}
                    </span>
                  </button>

                  {onToggleStopBeforeImportantMatch && (
                    <>
                      <div className="my-1.5 border-t border-slate-800" />
                      <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={stopBeforeImportantMatch}
                        onClick={() => onToggleStopBeforeImportantMatch(!stopBeforeImportantMatch)}
                        className="w-full text-left px-4 py-2.5 hover:bg-slate-800/70 transition-colors flex items-start gap-2.5 cursor-pointer"
                      >
                        {stopBeforeImportantMatch ? (
                          <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-100">
                            {tx('重要な試合の前で止める', 'Stop before important matches', 'Detener antes de partidos clave')}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                            {tx('決勝・ダービー・優勝や降格がかかる試合', 'Finals, derbies, title or relegation deciders', 'Finales, derbis y duelos decisivos')}
                          </div>
                        </div>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

        </div>
      </div>
    </header>
  );
};
