import React, { useState, useEffect, useMemo } from 'react';
import { GameWorldState, MatchFixture } from '../../types/game';
import { formatDateJP } from '../../engine/dateEngine';
import { getJLeagueWinterBreak, isDateInJLeagueWinterBreak } from '../../engine/fixtureGenerator';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X, Trophy, Clock, Play, MapPin, Award, Snowflake } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';

interface Props {
  state: GameWorldState;
  onFastForwardToDate?: (targetDate: string) => void;
  onClose: () => void;
}

export const CalendarScheduleModal: React.FC<Props> = ({ state, onFastForwardToDate, onClose }) => {
  const { tx, tr, localizeComp, language } = useI18n();
  const formatLocalizedDate = (isoDate: string) => {
    if (language === 'ja') return formatDateJP(isoDate);
    const [y, m, d] = isoDate.split('-').map(Number);
    if (!y || !m || !d) return isoDate;
    const dt = new Date(Date.UTC(y, m - 1, d));
    const locale = language === 'es' ? 'es-ES' : 'en-US';
    return dt.toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  };
  const formatMonthYear = (yr: number, mo: number) => {
    if (language === 'ja') return `${yr}年 ${mo}月`;
    const dt = new Date(Date.UTC(yr, mo - 1, 1));
    const locale = language === 'es' ? 'es-ES' : 'en-US';
    return dt.toLocaleDateString(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' });
  };
  // Parse current date to set initial month
  const [currentYearMonth, setCurrentYearMonth] = useState<string>(() => {
    const parts = state.currentDate.split('-');
    return `${parts[0]}-${parts[1]}`; // e.g. "2026-08"
  });

  const [selectedDate, setSelectedDate] = useState<string>(state.currentDate);

  const [year, month] = currentYearMonth.split('-').map(Number);

  // Month navigation helpers
  const handlePrevMonth = () => {
    let newYear = year;
    let newMonth = month - 1;
    if (newMonth < 1) {
      newMonth = 12;
      newYear -= 1;
    }
    setCurrentYearMonth(`${newYear}-${String(newMonth).padStart(2, '0')}`);
  };

  const handleNextMonth = () => {
    let newYear = year;
    let newMonth = month + 1;
    if (newMonth > 12) {
      newMonth = 1;
      newYear += 1;
    }
    setCurrentYearMonth(`${newYear}-${String(newMonth).padStart(2, '0')}`);
  };

  // Days in month
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay(); // 0 is Sunday

  const allFixtures = useMemo(
    () => [...(state.archivedFixtures || []), ...(state.fixtures || [])],
    [state.archivedFixtures, state.fixtures]
  );

  // Fixtures in this month
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const monthFixtures = useMemo(
    () => allFixtures.filter(f => f.date && f.date.startsWith(monthPrefix)),
    [allFixtures, monthPrefix]
  );

  // User fixtures map
  const userClubId = state.userClubId;
  const fixturesByDate = useMemo(() => {
    const map: Record<string, MatchFixture[]> = {};
    allFixtures.forEach(f => {
      if (!map[f.date]) map[f.date] = [];
      map[f.date].push(f);
    });
    return map;
  }, [allFixtures]);

  // Key event dates
  const isSummerDeadline = (d: string) => d.endsWith('-08-31');
  const isWinterDeadline = (d: string) => d.endsWith('-01-31');
  const isBallonDorNominees = (d: string) => d.endsWith('-11-05');
  const isBallonDorGala = (d: string) => d.endsWith('-11-28');

  // J-League Winter Break window for user's club
  const userClubLeague = userClubId ? state.clubs[userClubId]?.league : undefined;
  const seasonStartYear = parseInt((state.season || '2026/27').split('/')[0], 10) || 2026;
  const winterBreakWindow = getJLeagueWinterBreak(userClubLeague, seasonStartYear);
  const isWinterBreakDay = (d: string) =>
    Boolean(winterBreakWindow && isDateInJLeagueWinterBreak(d, userClubLeague, seasonStartYear));
  const isSelectedDateWinterBreak = isWinterBreakDay(selectedDate);

  // Days array for grid
  const daysArray: (number | null)[] = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    daysArray.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    daysArray.push(d);
  }

  // Selected date fixtures
  const selectedDateFixtures = fixturesByDate[selectedDate] || [];
  const selectedUserFixture = selectedDateFixtures.find(
    f => f.homeClubId === userClubId || f.awayClubId === userClubId
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 text-left"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-5xl bg-[#121926] border border-white/[0.08] rounded-2xl p-5 sm:p-8 shadow-2xl text-white my-6 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <CalendarIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase font-mono tracking-widest text-indigo-400 font-bold">
                  {tx('シーズン日程カレンダー', 'Season Schedule', 'Calendario de Temporada')}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-bold">
                  {tx('現在日時', 'Current Date', 'Fecha Actual')}: {formatLocalizedDate(state.currentDate)}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                {tx('公式戦日程・シーズン統合カレンダー', 'Official Fixtures & Season Calendar', 'Calendario Oficial de Partidos')}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={tx('カレンダーを閉じる', 'Close schedule calendar', 'Cerrar calendario')}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Month Navigation & Fast Jump */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="text-lg font-black font-mono px-3 py-1 bg-[#0b0f17] border border-white/[0.08] rounded-xl text-white">
              {formatMonthYear(year, month)}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap text-xs">
            <button
              type="button"
              onClick={() => {
                const parts = state.currentDate.split('-');
                setCurrentYearMonth(`${parts[0]}-${parts[1]}`);
                setSelectedDate(state.currentDate);
              }}
              className="px-3 py-1.5 rounded-xl bg-indigo-600/30 text-indigo-300 hover:bg-indigo-600/50 font-bold border border-indigo-500/40 cursor-pointer whitespace-nowrap"
            >
              {tx(`本日 (${formatLocalizedDate(state.currentDate)})`, `Today (${formatLocalizedDate(state.currentDate)})`, `Hoy (${formatLocalizedDate(state.currentDate)})`)}
            </button>
          </div>
        </div>

        {/* J-League Winter Break Notice Banner */}
        {winterBreakWindow && (
          <div className="mb-5 px-4 py-2.5 rounded-xl bg-sky-500/10 border border-sky-400/30 text-sky-200 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Snowflake className="w-4 h-4 text-sky-300 shrink-0" />
              <span>
                {tx(
                  `ウィンターブレイク（リーグ戦休止期間）: ${formatLocalizedDate(winterBreakWindow.start)} 〜 ${formatLocalizedDate(winterBreakWindow.end)}`,
                  `Winter Break (No League Matches): ${formatLocalizedDate(winterBreakWindow.start)} – ${formatLocalizedDate(winterBreakWindow.end)}`,
                  `Parón Invernal (Sin Liga): ${formatLocalizedDate(winterBreakWindow.start)} – ${formatLocalizedDate(winterBreakWindow.end)}`
                )}
              </span>
            </div>
            <span className="text-[11px] font-mono text-sky-300">
              {tx(
                `再開: 第${winterBreakWindow.resumeRound}節 (${formatLocalizedDate(winterBreakWindow.resumeDate)})`,
                `Resumes: MD${winterBreakWindow.resumeRound} (${formatLocalizedDate(winterBreakWindow.resumeDate)})`,
                `Reanuda: J${winterBreakWindow.resumeRound} (${formatLocalizedDate(winterBreakWindow.resumeDate)})`
              )}
            </span>
          </div>
        )}

        {/* Calendar Grid + Details Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Calendar Grid (7 columns) */}
          <div className="lg:col-span-7 bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-4">
            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-mono font-bold text-slate-400 pb-2 border-b border-white/[0.08] mb-2">
              <span className="text-rose-400">{tx('日', 'Sun', 'Dom')}</span>
              <span>{tx('月', 'Mon', 'Lun')}</span>
              <span>{tx('火', 'Tue', 'Mar')}</span>
              <span>{tx('水', 'Wed', 'Mié')}</span>
              <span>{tx('木', 'Thu', 'Jue')}</span>
              <span>{tx('金', 'Fri', 'Vie')}</span>
              <span className="text-blue-400">{tx('土', 'Sat', 'Sáb')}</span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {daysArray.map((dayNum, idx) => {
                if (dayNum === null) {
                  return <div key={`empty_${idx}`} className="h-16 rounded-xl bg-[#121926]/20" />;
                }

                const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                const isToday = dateStr === state.currentDate;
                const isSelected = dateStr === selectedDate;

                const dayFixtures = fixturesByDate[dateStr] || [];
                const userFixture = dayFixtures.find(
                  f => f.homeClubId === userClubId || f.awayClubId === userClubId
                );

                const hasEvent = isSummerDeadline(dateStr) || isWinterDeadline(dateStr) || isBallonDorGala(dateStr);
                const inWinterBreak = isWinterBreakDay(dateStr);

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setSelectedDate(dateStr)}
                    className={`h-16 rounded-xl p-1.5 flex flex-col justify-between text-left transition-all border cursor-pointer relative ${
                      isSelected
                        ? 'bg-indigo-600/30 border-indigo-400 ring-2 ring-indigo-500/40 shadow-lg'
                        : isToday
                        ? 'bg-blue-950/35 border-emerald-500/60'
                        : inWinterBreak
                        ? 'bg-sky-950/35 hover:bg-sky-900/40 border-sky-500/25'
                        : 'bg-[#121926]/60 hover:bg-slate-800/80 border-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-mono font-bold ${
                        isToday ? 'text-emerald-400' : isSelected ? 'text-indigo-300' : 'text-slate-300'
                      }`}>
                        {dayNum}
                      </span>
                      {isToday && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                      )}
                    </div>

                    {/* Badge on Day */}
                    <div className="space-y-0.5 overflow-hidden">
                      {userFixture && (
                        <div className={`text-[9px] font-bold px-1 py-0.5 rounded truncate ${
                          userFixture.status === 'finished'
                            ? userFixture.homeScore === userFixture.awayScore
                              ? 'bg-slate-800 text-slate-300'
                              : (userFixture.homeClubId === userClubId && (userFixture.homeScore ?? 0) > (userFixture.awayScore ?? 0)) ||
                                (userFixture.awayClubId === userClubId && (userFixture.awayScore ?? 0) > (userFixture.homeScore ?? 0))
                              ? 'bg-emerald-500/30 text-emerald-300'
                              : 'bg-rose-500/30 text-rose-300'
                            : 'bg-indigo-500/30 text-indigo-200 border border-indigo-500/40'
                        }`}>
                          {userFixture.status === 'finished'
                            ? `${userFixture.homeScore}-${userFixture.awayScore}`
                            : '⚽ MATCH'}
                        </div>
                      )}

                      {!userFixture && dayFixtures.length > 0 && (
                        <div className="text-[9px] text-slate-500 truncate">
                          {tx(`${dayFixtures.length}試合`, `${dayFixtures.length} matches`, `${dayFixtures.length} part.`)}
                        </div>
                      )}

                      {inWinterBreak && !userFixture && (
                        <div className="text-[9px] font-bold px-1 rounded bg-sky-500/20 text-sky-300 truncate">
                          {tx('❄ 休止', '❄ Break', '❄ Pausa')}
                        </div>
                      )}

                      {hasEvent && (
                        <div className="text-[9px] font-bold px-1 rounded bg-amber-500/20 text-amber-300 truncate">
                          {tx('★ 特大行事', '★ Major Event', '★ Gran Evento')}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Day Inspector & Fixtures List */}
          <div className="lg:col-span-5 bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3 mb-4">
                <div>
                  <span className="text-[10px] text-slate-400 font-mono uppercase block">{tx('選択日付', 'SELECTED DATE', 'FECHA SELECCIONADA')}</span>
                  <h3 className="text-lg font-black text-white flex items-center gap-2">
                    {formatLocalizedDate(selectedDate)}
                    {selectedDate === state.currentDate && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold border border-blue-500/30">
                        {tx('本日', 'Today', 'Hoy')}
                      </span>
                    )}
                  </h3>
                </div>

                {/* Fast forward button if selected date is in the future */}
                {selectedDate > state.currentDate && onFastForwardToDate && (
                  <button
                    type="button"
                    onClick={() => onFastForwardToDate(selectedDate)}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-indigo-500/20 whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>{tx('この日まで進める', 'Advance to Date', 'Avanzar hasta aquí')}</span>
                  </button>
                )}
              </div>

              {/* Special Events on Selected Date */}
              {isSummerDeadline(selectedDate) && (
                <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{tx('夏の移籍市場デッドラインデイ', 'Summer Transfer Deadline Day', 'Cierre del Mercado de Verano')}</span>
                </div>
              )}
              {isWinterDeadline(selectedDate) && (
                <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{tx('冬の移籍市場デッドラインデイ', 'Winter Transfer Deadline Day', 'Cierre del Mercado de Invierno')}</span>
                </div>
              )}
              {isBallonDorGala(selectedDate) && (
                <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{tx('バロンドール公式授賞式・世界年間最優秀選手発表', "Ballon d'Or Official Gala Ceremony", 'Gala Oficial del Balón de Oro')}</span>
                </div>
              )}
              {isSelectedDateWinterBreak && winterBreakWindow && (
                <div className="mb-4 p-3 rounded-xl bg-sky-500/10 border border-sky-400/30 text-sky-200 text-xs font-bold flex items-center gap-2">
                  <Snowflake className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>
                    {tx(
                      `ウィンターブレイク期間（${formatLocalizedDate(winterBreakWindow.start)}〜${formatLocalizedDate(winterBreakWindow.end)} / リーグ戦休止・疲労回復期間）`,
                      `Winter Break (${formatLocalizedDate(winterBreakWindow.start)} – ${formatLocalizedDate(winterBreakWindow.end)} / League paused, fatigue recovers)`,
                      `Parón Invernal (${formatLocalizedDate(winterBreakWindow.start)} – ${formatLocalizedDate(winterBreakWindow.end)} / Liga pausada, recuperación)`
                    )}
                  </span>
                </div>
              )}

              {/* User Match Feature Card */}
              {selectedUserFixture ? (
                <div className="mb-4 p-4 rounded-2xl bg-gradient-to-r from-indigo-950/60 to-slate-900 border border-indigo-500/30">
                  <div className="flex items-center justify-between text-[11px] text-indigo-300 font-bold mb-2">
                    <span className="flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5" />
                      <span>{localizeComp(selectedUserFixture.competitionName || selectedUserFixture.competition)}</span>
                    </span>
                    <span className="font-mono">{selectedUserFixture.round ? tr(selectedUserFixture.round) : tx('公式戦', 'Official Match', 'Partido Oficial')}</span>
                  </div>

                  <div className="flex items-center justify-between py-2 text-center">
                    <div className="flex-1 font-bold text-sm text-white">
                      {state.clubs[selectedUserFixture.homeClubId]?.name || selectedUserFixture.homeClubId}
                    </div>
                    <div className="px-3 py-1 font-mono font-black text-lg text-emerald-400 bg-[#0b0f17] rounded-xl border border-white/[0.08]">
                      {selectedUserFixture.status === 'finished'
                        ? `${selectedUserFixture.homeScore} - ${selectedUserFixture.awayScore}`
                        : 'VS'}
                    </div>
                    <div className="flex-1 font-bold text-sm text-white">
                      {state.clubs[selectedUserFixture.awayClubId]?.name || selectedUserFixture.awayClubId}
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400 text-center mt-2 flex items-center justify-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>
                      {selectedUserFixture.homeClubId === userClubId
                        ? tx('ホームゲーム (Home)', 'Home Match', 'Partido en Casa')
                        : tx('アウェイゲーム (Away)', 'Away Match', 'Partido Visitante')}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400 mb-4 p-3 rounded-xl bg-[#121926]/60 border border-white/[0.08]">
                  {tx('この日、自クラブの公式戦予定はありません。', 'No scheduled official match for your club on this date.', 'No hay partidos oficiales programados para tu club en esta fecha.')}
                </div>
              )}

              {/* Other Fixtures on Selected Date */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-300 block">
                  {tx(`同日開催の試合一覧 (${selectedDateFixtures.length}件)`, `Matches on This Date (${selectedDateFixtures.length})`, `Partidos del Día (${selectedDateFixtures.length})`)}
                </span>
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {selectedDateFixtures.length === 0 ? (
                    <div className="text-xs text-slate-500 py-4 text-center">
                      {tx('予定されている公式戦はありません。', 'No official matches scheduled.', 'No hay partidos oficiales programados.')}
                    </div>
                  ) : (
                    selectedDateFixtures.map(f => {
                      const isUserGame = f.homeClubId === userClubId || f.awayClubId === userClubId;
                      const hName = state.clubs[f.homeClubId]?.name || f.homeClubId;
                      const aName = state.clubs[f.awayClubId]?.name || f.awayClubId;
                      return (
                        <div
                          key={f.id}
                          className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                            isUserGame
                              ? 'bg-indigo-950/40 border-indigo-500/40 font-bold'
                              : 'bg-[#121926]/70 border-slate-850 text-slate-300'
                          }`}
                        >
                          <span className="truncate max-w-[130px]">{hName}</span>
                          <span className="font-mono font-bold text-emerald-400 px-2 py-0.5 rounded bg-[#0b0f17]">
                            {f.status === 'finished' ? `${f.homeScore} - ${f.awayScore}` : 'VS'}
                          </span>
                          <span className="truncate max-w-[130px] text-right">{aName}</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/[0.08] mt-4 text-right">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {tx('閉じる', 'Close', 'Cerrar')}
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
