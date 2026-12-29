import React, { useState, useEffect, useMemo } from 'react';
import { GameWorldState } from '../types/game';
import { formatDateJP, FastForwardTargetType, computeSkipPreviewInfo } from '../engine/dateEngine';
import { useI18n } from '../i18n/LanguageContext';
import { Calendar, FastForward, Play, ChevronDown, Globe, CheckSquare, Square } from 'lucide-react';
import { ClubEmblem } from './common/ClubEmblem';
import { getBoardConfidenceBreakdown } from '../engine/boardConfidenceEngine';

interface Props {
  state: GameWorldState;
  leagueRank?: number | null;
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
  leagueRank,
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

  const userStandingsRow = userClub
    ? (state.standings?.[userClub.league] || []).find(r => r.clubId === userClub.id)
    : undefined;
  const isPreSeasonNoGames = Boolean(userClub && (userStandingsRow?.played || 0) === 0);
  const boardBreakdown = getBoardConfidenceBreakdown(state);
  const confidenceVal = boardBreakdown.confidence;
  const confidenceColor =
    confidenceVal >= 60 ? 'text-green-400' : confidenceVal >= 40 ? 'text-amber-400' : 'text-red-400';

  const skipPreviews = useMemo(
    () => (showSkipMenu ? computeSkipPreviewInfo(state, language) : null),
    [showSkipMenu, state.currentDate, state.fixtures.length, state.userClubId, state.nationalManager?.activeNationCode, language]
  );

  return (
    <header className="sticky top-0 z-30 bg-[#0e1420]/95 backdrop-blur-md border-b border-white/[0.08]">
      <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-2">
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Mobile club crest + Date & Season */}
          <div className="flex items-center gap-2.5 min-w-0 shrink">
            {userClub ? (
              <div className="lg:hidden shrink-0">
                <ClubEmblem
                  shortName={tr(userClub.shortName)}
                  primaryColor={userClub.primaryColor}
                  secondaryColor={userClub.secondaryColor}
                  size={34}
                />
              </div>
            ) : activeNt ? (
              <div className="lg:hidden w-8 h-8 rounded-md bg-[#182234] border border-white/[0.08] flex items-center justify-center text-base shrink-0">
                {activeNt.flag}
              </div>
            ) : null}

            <div className="min-w-0">
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="text-sm sm:text-[15px] font-bold text-white font-mono tabular-nums whitespace-nowrap">
                  {language === 'ja' ? formatDateJP(state.currentDate) : state.currentDate}
                </span>
                <span className="hidden sm:inline text-xs text-slate-400 font-mono whitespace-nowrap">
                  {state.season}
                </span>
              </div>
              <div className="lg:hidden flex items-center gap-2 text-[11px] text-slate-400 font-mono tabular-nums truncate">
                {userClub ? (
                  <>
                    <span className="text-slate-200 font-semibold truncate">{tr(userClub.shortName)}</span>
                    <span className="text-white font-bold whitespace-nowrap">
                      {isPreSeasonNoGames ? tx('開幕前', 'Pre', 'Prev.') : leagueRank ? tx(`${leagueRank}位`, `#${leagueRank}`, `${leagueRank}º`) : '—'}
                    </span>
                    <span className="whitespace-nowrap">€{(userClub.transferBudget / 1_000_000).toFixed(1)}M</span>
                    <span className={`${confidenceColor} font-bold whitespace-nowrap`}>{confidenceVal}%</span>
                  </>
                ) : activeNt ? (
                  <>
                    <span className="truncate">{tr(activeNt.nationName)}</span>
                    <span className="text-blue-400 font-bold">{activeNt.boardConfidence}%</span>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          {/* Center: Desktop Always-On HUD Metrics (順位 / 予算 / 信頼度) */}
          {userClub ? (
            <div className="hidden lg:flex items-center divide-x divide-white/[0.08] shrink-0">
              <div className="px-4 flex items-baseline gap-2">
                <span className="text-[11px] font-semibold text-slate-400">{tx('順位', 'Rank', 'Pos.')}</span>
                <span className="text-xl font-bold text-white font-num leading-none whitespace-nowrap">
                  {isPreSeasonNoGames ? tx('開幕前', 'Pre-season', 'Pretemporada') : leagueRank ? tx(`${leagueRank}位`, `#${leagueRank}`, `${leagueRank}º`) : '—'}
                </span>
              </div>
              <div className="px-4 flex items-baseline gap-2">
                <span className="text-[11px] font-semibold text-slate-400">{tx('予算', 'Budget', 'Presup.')}</span>
                <span className="text-xl font-bold text-white font-num leading-none">
                  €{(userClub.transferBudget / 1_000_000).toFixed(1)}M
                </span>
              </div>
              <div className="px-4 flex items-baseline gap-2">
                <span className="text-[11px] font-semibold text-slate-400">{tx('信頼度', 'Trust', 'Conf.')}</span>
                <span className={`text-xl font-bold font-num leading-none ${confidenceColor}`}>
                  {confidenceVal}%
                </span>
              </div>
              {state.isTransferWindowOpen && (
                <div className="pl-4 flex items-baseline gap-1.5 text-xs text-blue-300 font-mono tabular-nums whitespace-nowrap">
                  <span className="text-slate-400">{t.transferDeadlineDays}</span>
                  <span className="font-bold text-white">{state.transferWindowClosingDays}{t.daysRemaining}</span>
                </div>
              )}
            </div>
          ) : activeNt ? (
            <div className="hidden lg:flex items-center divide-x divide-white/[0.08] shrink-0">
              <div className="px-4 flex items-baseline gap-2">
                <Globe className="w-3.5 h-3.5 text-blue-400 self-center" />
                <span className="text-[11px] font-semibold text-slate-400">{tx('協会信任', 'FA Trust', 'Conf. Fed.')}</span>
                <span className="text-xl font-bold text-white font-num leading-none">{activeNt.boardConfidence}%</span>
              </div>
              {activeNtRank && (
                <div className="px-4 flex items-baseline gap-2">
                  <span className="text-[11px] font-semibold text-slate-400">FIFA</span>
                  <span className="text-xl font-bold text-white font-num leading-none">#{activeNtRank}</span>
                </div>
              )}
              <div className="pl-4 text-xs font-mono text-slate-300 tabular-nums">
                {tx(`${activeNt.wins}勝 ${activeNt.draws}分 ${activeNt.losses}敗`, `${activeNt.wins}W ${activeNt.draws}D ${activeNt.losses}L`, `${activeNt.wins}V ${activeNt.draws}E ${activeNt.losses}D`)}
              </div>
            </div>
          ) : null}

          {/* Right: Calendar + Next Day CTA + Skip Dropdown */}
          <div className="flex items-center gap-1.5 relative shrink-0">
            {state.isTransferWindowOpen && state.transferWindowClosingDays === 0 && onAdvanceDeadlineHours && (
              <div className="hidden sm:flex items-center gap-1 bg-[#182234] border border-white/[0.1] rounded-lg p-1 mr-1">
                <span className="text-[10px] font-bold text-amber-300 font-mono px-1 whitespace-nowrap">
                  {state.deadlineHoursRemaining ?? 14}h
                </span>
                <button
                  type="button"
                  onClick={() => onAdvanceDeadlineHours(1)}
                  disabled={isSimulating}
                  className="px-2 py-1 min-h-[28px] rounded bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] cursor-pointer"
                >
                  +1h
                </button>
                <button
                  type="button"
                  onClick={() => onAdvanceDeadlineHours(2)}
                  disabled={isSimulating}
                  className="px-2 py-1 min-h-[28px] rounded bg-blue-700 hover:bg-blue-600 text-white font-bold text-[11px] cursor-pointer"
                >
                  +2h
                </button>
              </div>
            )}

            {onOpenCalendar && (
              <button
                type="button"
                onClick={onOpenCalendar}
                className="min-w-[40px] min-h-[40px] p-2 rounded-lg bg-[#182234] hover:bg-[#202d44] text-slate-200 border border-white/[0.08] transition-colors flex items-center justify-center cursor-pointer"
                aria-label={tx('日程・カレンダーを開く', 'Open Schedule & Calendar', 'Abrir Calendario')}
                title={tx('日程・カレンダー', 'Schedule & Calendar', 'Calendario')}
              >
                <Calendar className="w-4 h-4 text-slate-300" />
              </button>
            )}

            <button
              type="button"
              onClick={onAdvanceDay}
              disabled={isSimulating}
              data-tutorial-target="header-advance-day"
              className="min-h-[40px] sm:min-h-[42px] px-3 sm:px-4 rounded-lg bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-bold text-xs sm:text-sm transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>{t.nextDay}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSkipMenu(prev => !prev)}
              disabled={isSimulating}
              data-tutorial-target="header-fast-forward"
              aria-expanded={showSkipMenu}
              aria-haspopup="menu"
              aria-label={tx('早送りメニューを開く', 'Open Fast Forward Menu', 'Abrir Menú de Avance')}
              className="min-w-[40px] min-h-[40px] sm:min-h-[42px] px-2 rounded-lg bg-[#182234] hover:bg-[#202d44] text-slate-200 border border-white/[0.08] transition-colors flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <FastForward className="w-4 h-4 text-blue-400" />
              <ChevronDown className="w-3 h-3 text-slate-400 ml-0.5" />
            </button>

            {showSkipMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowSkipMenu(false)}
                  aria-hidden="true"
                />
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-[#121926] border border-white/[0.12] rounded-xl shadow-2xl py-1.5 z-50"
                >
                  <div className="px-4 py-2 text-xs font-bold text-slate-300 border-b border-white/[0.08]">
                    {tx('どこまで進めますか', 'Fast Forward To', 'Avanzar Hasta')}
                  </div>

                  {[
                    { type: 'next_match' as FastForwardTargetType, label: t.skipNextMatch, meta: skipPreviews?.next_match || '—' },
                    { type: 'days_7' as FastForwardTargetType, label: t.skip7Days, meta: skipPreviews?.days_7 || '+7d' },
                    { type: 'end_of_month' as FastForwardTargetType, label: t.skipMonthEnd, meta: skipPreviews?.end_of_month || 'EOM' },
                    { type: 'transfer_window_open' as FastForwardTargetType, label: t.skipTransferOpen, meta: skipPreviews?.transfer_window_open || '1/1 · 7/1' },
                    { type: 'transfer_window_close' as FastForwardTargetType, label: t.skipDeadline, meta: skipPreviews?.transfer_window_close || '8/31' },
                    { type: 'season_end' as FastForwardTargetType, label: tx('シーズン終了まで', 'End of Season', 'Fin de Temporada'), meta: skipPreviews?.season_end || '6/30' }
                  ].map(item => (
                    <button
                      key={item.type}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowSkipMenu(false);
                        onFastForward(item.type);
                      }}
                      className="w-full min-h-[44px] text-left px-4 py-2.5 text-xs sm:text-sm text-slate-100 hover:bg-white/[0.05] hover:text-blue-300 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="font-semibold">{item.label}</span>
                      <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0">{item.meta}</span>
                    </button>
                  ))}

                  {onToggleStopBeforeImportantMatch && (
                    <>
                      <div className="my-1.5 border-t border-white/[0.08]" />
                      <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={stopBeforeImportantMatch}
                        onClick={() => onToggleStopBeforeImportantMatch(!stopBeforeImportantMatch)}
                        className="w-full text-left px-4 py-2.5 hover:bg-white/[0.04] transition-colors flex items-start gap-2.5 cursor-pointer"
                      >
                        {stopBeforeImportantMatch ? (
                          <CheckSquare className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-100">
                            {tx('重要な試合の前で止める', 'Stop before important matches', 'Detener antes de partidos clave')}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                            {tx('決勝・ダービー・優勝や降格がかかる試合', 'Finals, derbies, title or relegation deciders', 'Finales, derbis y partidos decisivos')}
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
