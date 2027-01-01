import React, { useMemo, useState } from 'react';
import { GameWorldState, MatchFixture, Player, TransferInterviewRequest } from '../../types/game';
import { formatDateJP, addDays, deduplicateNewsItems, getExpiringContractAlerts, isNewsRelevantToUserClub } from '../../engine/dateEngine';
import { generatePreSeasonInvitations } from '../../engine/preSeasonEngine';
import { loadActiveLiveMatchSync, isLiveMatchClearedSync } from '../../engine/gameState';
import { generateClubVisionRoadmap } from '../../engine/clubVisionEngine';
import { getUnreadSmartphoneCount } from '../../engine/smartphoneEngine';
import { ensureTransferPolicyInterview, getPendingTransferInterviews } from '../../engine/interviewEngine';
import { getBoardConfidenceBreakdown } from '../../engine/boardConfidenceEngine';
import { useI18n } from '../../i18n/LanguageContext';
import { extractScoreFromText } from '../common/FootballVisuals';
import { ClubEmblem } from '../common/ClubEmblem';
import { ThemeSwitcher } from '../common/ThemeSwitcher';
import { getDerbyMeta, getHeadToHeadRecord, getFormerPlayerReunions } from '../../engine/rivalryEngine';
import {
  ArrowRight,
  ChevronRight,
  Mic,
  Smartphone,
  Trophy,
  X,
  CheckCircle2,
  Globe
} from 'lucide-react';

interface Props {
  state: GameWorldState;
  onOpenMatch: (fixture: MatchFixture) => void;
  onSelectPreSeason: (tournamentId: string) => void;
  onNavigateTab: (tab: 'tactics' | 'transfers' | 'fixtures' | 'national' | 'club') => void;
  onOpenClubSection?: (subSection: 'academy_training' | 'career_trophies' | 'finance_board' | 'settings') => void;
  onOpenSmartphone?: () => void;
  onOpenTransferInterview?: (interview: TransferInterviewRequest, updatedState?: GameWorldState) => void;
  onDismissPreSeasonBanner?: (year: number) => void;
  onSelectPlayer?: (player: Player) => void;
  onOpenBatchRenewal?: () => void;
  onSelectClub?: (clubId: string) => void;
}

const WEEKDAY_JA = ['日', '月', '火', '水', '木', '金', '土'];

export const HomeDashboardTab: React.FC<Props> = ({
  state,
  onOpenMatch,
  onSelectPreSeason,
  onNavigateTab,
  onOpenClubSection,
  onOpenSmartphone,
  onOpenTransferInterview,
  onDismissPreSeasonBanner,
  onSelectPlayer,
  onOpenBatchRenewal,
  onSelectClub
}) => {
  const { t: i18n, tx, tr, language, localizeComp, localizeNewsCat, localizeNat, localizePlayer } = useI18n();
  const fmtDate = (d: string) => (language === 'ja' ? formatDateJP(d) : d);
  const [expandedNewsIds, setExpandedNewsIds] = useState<Record<string, boolean>>({});
  const [showTrustBreakdown, setShowTrustBreakdown] = useState<boolean>(true);
  const [inboxFilter, setInboxFilter] = useState<'all' | 'news' | 'rumors'>('all');

  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;
  const activeNt = state.nationalManager?.status === 'active' ? state.nationalManager : null;
  const activeNtRank = activeNt
    ? state.fifaRankings?.find(r => r.nationCode === activeNt.activeNationCode)?.rank
    : undefined;
  const pendingNtOffersCount = (state.nationalOffers || []).filter(o => o.status === 'pending').length;
  const pendingNtInterviewsCount = (state.nationalInterviews || []).filter(i => i.status === 'pending').length;
  const unreadSmartphone = getUnreadSmartphoneCount(state);

  const nextFixture = state.userClubId
    ? [...state.fixtures]
        .filter(f => (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId) && f.status === 'upcoming')
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''))[0]
    : undefined;

  const nextNtFixture = activeNt
    ? [...(state.nationalFixtures || [])]
        .filter(
          f =>
            f.status === 'upcoming' &&
            (f.isUserMatch ||
              f.homeNationCode === activeNt.activeNationCode ||
              f.awayNationCode === activeNt.activeNationCode)
        )
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''))[0]
    : undefined;

  const homeClub = nextFixture ? state.clubs[nextFixture.homeClubId] : null;
  const awayClub = nextFixture ? state.clubs[nextFixture.awayClubId] : null;
  const boardBreakdown = getBoardConfidenceBreakdown(state);

  // League standings for user club
  const leagueStandings = userClub ? state.standings[userClub.league] || [] : [];
  const userRankIdx = userClub ? leagueStandings.findIndex(r => r.clubId === userClub.id) : -1;
  const userStandingsPlayed = userRankIdx >= 0 ? (leagueStandings[userRankIdx]?.played || 0) : 0;
  const isPreSeasonNoGames = Boolean(userClub && userStandingsPlayed === 0);
  const userRank = userRankIdx >= 0 && !isPreSeasonNoGames ? userRankIdx + 1 : null;
  const relegationStartRank = leagueStandings.length >= 16 ? leagueStandings.length - 2 : leagueStandings.length + 1;

  // Slice around user club for compact overview table (top 3 + user context + bottom zone)
  const displayStandings = useMemo(() => {
    if (leagueStandings.length <= 8) return leagueStandings.map((row, idx) => ({ row, rank: idx + 1 }));
    if (userRankIdx < 0) return leagueStandings.slice(0, 8).map((row, idx) => ({ row, rank: idx + 1 }));
    const indices = new Set<number>([0, 1, 2]);
    for (let i = Math.max(0, userRankIdx - 1); i <= Math.min(leagueStandings.length - 1, userRankIdx + 1); i++) {
      indices.add(i);
    }
    for (let i = Math.max(0, leagueStandings.length - 3); i < leagueStandings.length; i++) {
      indices.add(i);
    }
    return Array.from(indices)
      .sort((a, b) => a - b)
      .map(i => ({ row: leagueStandings[i], rank: i + 1 }));
  }, [leagueStandings, userRankIdx]);

  // Recent finished user results (last 5)
  const recentResults = useMemo(() => {
    if (!state.userClubId) return [];
    return [...state.fixtures]
      .filter(f => (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId) && f.status === 'finished')
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 5);
  }, [state.fixtures, state.userClubId]);

  // 7-day calendar strip centered near current date
  const weekDays = useMemo(() => {
    const base = state.currentDate || '2026-07-01';
    const userFixDates = new Map<string, MatchFixture>();
    for (const f of state.fixtures) {
      if (state.userClubId && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)) {
        userFixDates.set(f.date, f);
      }
    }
    return Array.from({ length: 7 }, (_, i) => {
      const dateStr = addDays(base, i);
      const dt = new Date(`${dateStr}T12:00:00Z`);
      const dayNum = Number(dateStr.slice(8, 10));
      const weekday = WEEKDAY_JA[dt.getUTCDay()] || '';
      const fix = userFixDates.get(dateStr) || null;
      return { dateStr, dayNum, weekday, isToday: i === 0, fix };
    });
  }, [state.currentDate, state.fixtures, state.userClubId]);

  // Dynamic Pre-Season Summer Tour check
  const currentYearNum = parseInt((state.currentDate || '2026-07-01').slice(0, 4), 10) || 2026;
  const currentMmDd = (state.currentDate || '2026-07-01').slice(5);
  const isInPreSeasonWindow = currentMmDd >= '06-25' && currentMmDd <= '07-15';
  const activeTour =
    state.preSeasonTournament && state.preSeasonTournament.seasonYear === currentYearNum
      ? state.preSeasonTournament
      : undefined;
  const isPreSeasonOpen = isInPreSeasonWindow && !state.selectedPreSeason && !activeTour;

  const tourInvitations = isPreSeasonOpen
    ? Array.isArray(state.preSeasonInvitations) &&
      state.preSeasonInvitations.length > 0 &&
      state.preSeasonInvitations.every(inv => inv.seasonYear === currentYearNum)
      ? state.preSeasonInvitations
      : userClub
        ? generatePreSeasonInvitations(userClub, state.clubs, state.manager, currentYearNum)
        : []
    : [];

  const finalTourFixture = activeTour?.finalFixtureId
    ? state.fixtures.find(f => f.id === activeTour.finalFixtureId)
    : undefined;
  const hasPlayedPostTourMatch = Boolean(
    activeTour &&
      state.fixtures.some(
        f =>
          f.status === 'finished' &&
          f.competition !== 'pre-season' &&
          (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId) &&
          f.date >= activeTour.endDate &&
          f.date.startsWith(String(currentYearNum))
      )
  );
  const isTourBannerDismissed = state.dismissedPreSeasonBannerYear === currentYearNum;
  const isWithinPostTourGrace = Boolean(activeTour && state.currentDate <= addDays(activeTour.endDate, 1));
  const shouldShowActiveTourPanel = Boolean(
    activeTour && (activeTour.stage !== 'completed' || (!isTourBannerDismissed && !hasPlayedPostTourMatch && isWithinPostTourGrace))
  );

  // Squad growth spotlight (preserving prev-season fallback logic verbatim!)
  const growthSpotlight = useMemo(() => {
    if (!state.userClubId) return [];
    return Object.values(state.players)
      .filter(p => p.clubId === state.userClubId)
      .map(p => {
        const initOvr = p.initialOvr ?? p.ovr;
        const exactOvr = p.exactOvr ?? p.ovr;
        const seasonBase = p.seasonStartExactOvr ?? p.seasonStartOvr ?? exactOvr;
        const rawSeasonDelta = Math.round((exactOvr - seasonBase) * 10) / 10;
        const showPrevSeason =
          rawSeasonDelta === 0 &&
          (p.stats?.appearances || 0) === 0 &&
          typeof p.lastSeasonGrowthDelta === 'number' &&
          p.lastSeasonGrowthDelta !== 0;
        const seasonDelta = showPrevSeason ? (p.lastSeasonGrowthDelta as number) : rawSeasonDelta;
        const cumDelta = Math.round((exactOvr - initOvr) * 10) / 10;
        return { player: p, seasonDelta, cumDelta, showPrevSeason };
      })
      .sort((a, b) => b.seasonDelta - a.seasonDelta || b.cumDelta - a.cumDelta)
      .slice(0, 4);
  }, [state.players, state.userClubId]);

  const vision = userClub ? state.clubVision || generateClubVisionRoadmap(userClub, state.season) : null;
  const confVal = boardBreakdown.confidence;
  const confClass = confVal >= 60 ? 'text-green-400' : confVal >= 40 ? 'text-amber-400' : 'text-red-400';

  // Live match detection helper
  const liveSnapForNext = (() => {
    if (!nextFixture) return null;
    const syncSnap = loadActiveLiveMatchSync();
    const cand =
      (state.activeLiveMatch &&
      state.activeLiveMatch.fixtureId === nextFixture.id &&
      !isLiveMatchClearedSync(nextFixture.id, state.activeLiveMatch.savedAt)
        ? state.activeLiveMatch
        : null) ||
      (syncSnap &&
      syncSnap.fixtureId === nextFixture.id &&
      (syncSnap.matchPhase as string) !== 'pre' &&
      (syncSnap.matchPhase as string) !== 'finished' &&
      !isLiveMatchClearedSync(nextFixture.id, syncSnap.savedAt)
        ? syncSnap
        : null);
    return cand && !(state.processedMatchIds || []).includes(nextFixture.id) ? cand : null;
  })();

  const pendingInterviews = getPendingTransferInterviews(state);

  return (
    <div className="space-y-5 pb-6">
      {/* Compact Theme Utility Bar */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="text-[11px] font-semibold text-slate-400">
          {tx('テーマ', 'Theme', 'Tema')}
        </span>
        <ThemeSwitcher variant="compact" />
      </div>

      {/* Top Row: Hero Next Match + Club KPI Trio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Featured Next Match Broadcast Card */}
        <div
          data-tutorial-target="home-next-match"
          className="xl:col-span-8 rounded-2xl bg-[#121926] border border-white/[0.08] overflow-hidden flex flex-col justify-between"
        >
          {nextFixture && homeClub && awayClub ? (
            <>
              <div className="px-5 py-3 bg-[#0e1420] border-b border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-blue-400 tracking-wider uppercase font-mono shrink-0">
                    {tx('次戦', 'NEXT MATCH', 'PRÓXIMO PARTIDO')}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-200 font-semibold truncate">
                    {localizeComp(nextFixture.competitionName)}
                  </span>
                </div>
                <span className="font-mono text-slate-300 tabular-nums shrink-0">{fmtDate(nextFixture.date)}</span>
              </div>

              <div className="px-5 py-6 sm:px-8 sm:py-7 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
                {/* Home */}
                <div className="flex flex-col sm:flex-row items-center sm:justify-end gap-2.5 sm:gap-4 text-center sm:text-right min-w-0">
                  <div className="min-w-0 order-2 sm:order-1">
                    <div className="text-sm sm:text-xl font-black text-white truncate">
                      {tr(homeClub.name)}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      {tx('ホーム', 'HOME', 'LOCAL')}{homeClub.id === state.userClubId ? ` · ${tx('自クラブ', 'YOU', 'TÚ')}` : ''}
                    </div>
                  </div>
                  <ClubEmblem
                    shortName={tr(homeClub.shortName)}
                    primaryColor={homeClub.primaryColor}
                    secondaryColor={homeClub.secondaryColor}
                    size={54}
                    className="order-1 sm:order-2"
                  />
                </div>

                {/* Center Score/VS */}
                <div className="flex flex-col items-center justify-center text-center px-2">
                  {liveSnapForNext ? (
                    <>
                      <span className="text-[11px] font-bold text-amber-400 font-mono mb-1">
                        {tx(`中断 ${liveSnapForNext.minute}'`, `${liveSnapForNext.minute}' LIVE`, `${liveSnapForNext.minute}' VIVO`)}
                      </span>
                      <div className="text-3xl sm:text-4xl font-black text-white font-num leading-none tracking-tight">
                        {liveSnapForNext.score[0]} - {liveSnapForNext.score[1]}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-2xl sm:text-3xl font-black text-slate-400 font-num tracking-wider">VS</div>
                      {nextFixture.date === state.currentDate && (
                        <span className="text-[11px] font-bold text-blue-400 mt-1 whitespace-nowrap">
                          {tx('本日試合日', 'MATCHDAY', 'JORNADA')}
                        </span>
                      )}
                    </>
                  )}
                </div>

                {/* Away */}
                <div className="flex flex-col sm:flex-row items-center sm:justify-start gap-2.5 sm:gap-4 text-center sm:text-left min-w-0">
                  <ClubEmblem
                    shortName={tr(awayClub.shortName)}
                    primaryColor={awayClub.primaryColor}
                    secondaryColor={awayClub.secondaryColor}
                    size={54}
                  />
                  <div className="min-w-0">
                    <div className="text-sm sm:text-xl font-black text-white truncate">
                      {tr(awayClub.name)}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      AWAY{awayClub.id === state.userClubId ? ` · ${tx('自クラブ', 'YOU')}` : ''}
                    </div>
                  </div>
                </div>
              </div>

              {(() => {
                if (!state.userClubId) return null;
                const oppClub = homeClub.id === state.userClubId ? awayClub : homeClub;
                const derby = getDerbyMeta(homeClub, awayClub);
                const h2h = getHeadToHeadRecord(state, state.userClubId, oppClub.id);
                const reunions = getFormerPlayerReunions(state, state.userClubId, oppClub.id);
                if (!derby && h2h.played === 0 && reunions.length === 0) return null;
                return (
                  <div className={`px-5 py-2.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                    derby ? 'bg-rose-950/35' : 'bg-[#0b0f17]/50'
                  }`}>
                    <div className="flex flex-wrap items-center gap-2">
                      {derby && (
                        <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-black tracking-wide uppercase">
                          🔥 {tx(derby.derbyNameJa, derby.derbyNameEn, derby.derbyNameEs)}
                        </span>
                      )}
                      {h2h.played > 0 && (
                        <span className="font-mono font-bold text-slate-300 tabular-nums">
                          {tx(
                            `対戦成績: ${h2h.wins}勝 ${h2h.draws}分 ${h2h.losses}敗`,
                            `H2H: ${h2h.wins}W-${h2h.draws}D-${h2h.losses}L`,
                            `H2H: ${h2h.wins}G-${h2h.draws}E-${h2h.losses}P`
                          )}
                        </span>
                      )}
                    </div>
                    {reunions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-amber-300 font-semibold">
                        <span>{tx('元所属の再会:', 'Reunion:', 'Reencuentro:')}</span>
                        {reunions.slice(0, 2).map(r => (
                          <span key={r.player.id} className="px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-500/35 text-[10px]">
                            {localizePlayer(r.player.name)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="px-5 py-3.5 bg-[#0e1420] border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-400 truncate">
                  {tx('会場', 'Venue')}:{' '}
                  <span className="text-slate-200">
                    {nextFixture.venueName
                      ? tr(nextFixture.venueName)
                      : nextFixture.isNeutralVenue
                        ? tx('中立地スタジアム', 'Neutral Venue')
                        : tr(homeClub.stadiumName || '')}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('tactics')}
                    className="min-h-[42px] px-4 rounded-lg bg-[#182234] hover:bg-[#202d44] border border-white/[0.08] text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {tx('布陣確認', 'Lineup')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenMatch(nextFixture)}
                    className="flex-1 sm:flex-none min-h-[42px] px-5 rounded-lg bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {liveSnapForNext
                        ? tx(`試合を再開 (${liveSnapForNext.minute}')`, `Resume (${liveSnapForNext.minute}')`)
                        : nextFixture.date === state.currentDate
                          ? tx('試合を開始する', 'Kickoff Match')
                          : tx('試合プレビュー', 'Match Preview')}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center gap-2">
              <div className="text-sm font-bold text-white">
                {userClub ? tr(userClub.name) : activeNt ? tr(activeNt.nationName) : tx('フリー監督', 'Unattached')}
              </div>
              <p className="text-xs text-slate-400">
                {tx('直近の予定試合はありません。上部の「次の日へ」または早送りで日程を進めてください。', 'No upcoming club fixtures right now. Advance the day to continue.')}
              </p>
            </div>
          )}
        </div>

        {/* Right 3 Big KPI Metrics + Phone Quick Access */}
        <div className="xl:col-span-4 grid grid-cols-3 xl:grid-cols-1 gap-3">
          {userClub ? (
            <>
              <button
                type="button"
                onClick={() => onNavigateTab('fixtures')}
                className="rounded-xl bg-[#121926] border border-white/[0.08] hover:border-white/20 p-4 text-left flex flex-col justify-between cursor-pointer transition-colors"
              >
                <span className="text-[11px] font-semibold text-slate-400">{tx('リーグ順位', 'League Rank')}</span>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span className="text-2xl sm:text-4xl font-black text-white font-num leading-none whitespace-nowrap">
                    {isPreSeasonNoGames ? tx('開幕前', 'Pre-season') : userRank ? tx(`${userRank}位`, `#${userRank}`) : '—'}
                  </span>
                  {userRankIdx >= 0 && !isPreSeasonNoGames && (
                    <span className="hidden sm:inline text-xs font-mono text-slate-400">
                      {leagueStandings[userRankIdx].points} pts
                    </span>
                  )}
                </div>
              </button>

              <button
                type="button"
                data-tutorial-target="home-budget"
                onClick={() => onNavigateTab('transfers')}
                className="rounded-xl bg-[#121926] border border-white/[0.08] hover:border-white/20 p-4 text-left flex flex-col justify-between cursor-pointer transition-colors"
              >
                <span className="text-[11px] font-semibold text-slate-400">{tx('移籍予算', 'Budget')}</span>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span className="text-2xl sm:text-4xl font-black text-white font-num leading-none">
                    €{(userClub.transferBudget / 1_000_000).toFixed(1)}M
                  </span>
                  <span className="hidden sm:inline text-[11px] font-mono text-slate-400">
                    {state.isTransferWindowOpen ? tx(`残${state.transferWindowClosingDays}日`, `${state.transferWindowClosingDays}d`) : tx('閉鎖中', 'Closed')}
                  </span>
                </div>
              </button>

              <button
                type="button"
                data-tutorial-target="home-board-trust"
                onClick={() => (onOpenClubSection ? onOpenClubSection('finance_board') : onNavigateTab('club'))}
                className="rounded-xl bg-[#121926] border border-white/[0.08] hover:border-white/20 p-4 text-left flex flex-col justify-between cursor-pointer transition-colors"
              >
                <span className="text-[11px] font-semibold text-slate-400">{tx('取締役会信頼度', 'Board Trust')}</span>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span className={`text-3xl sm:text-4xl font-black font-num leading-none ${confClass}`}>
                    {confVal}%
                  </span>
                  <span className="hidden sm:inline text-[11px] text-slate-400 truncate">{tr(boardBreakdown.stage)}</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400 mt-1">
                  {tx('50%注意 · 40%警告 · 30%解任', '50% Watch · 40% Warn · 30% Sack')}
                </span>
              </button>
            </>
          ) : activeNt ? (
            <>
              <div className="rounded-xl bg-[#121926] border border-white/[0.08] p-4">
                <span className="text-[11px] text-slate-400 block">{tx('FIFAランク', 'FIFA Rank')}</span>
                <span className="text-3xl font-black text-white font-num">#{activeNtRank || '--'}</span>
              </div>
              <div className="rounded-xl bg-[#121926] border border-white/[0.08] p-4">
                <span className="text-[11px] text-slate-400 block">{tx('協会信任度', 'FA Trust')}</span>
                <span className="text-3xl font-black text-blue-400 font-num">{activeNt.boardConfidence}%</span>
              </div>
              <div className="rounded-xl bg-[#121926] border border-white/[0.08] p-4">
                <span className="text-[11px] text-slate-400 block">{tx('通算成績', 'Record')}</span>
                <span className="text-xl font-black text-white font-num">
                  {activeNt.wins}-{activeNt.draws}-{activeNt.losses}
                </span>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Squad Minimum Alert & Auto-Replenishment Proposals */}
      {userClub && userClub.playerIds.length < 22 && (
        <div className="rounded-xl bg-rose-950/35 border border-rose-500/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-bold text-rose-300">
              {tx(`スカッド最低人数アラート（現在 ${userClub.playerIds.length}名 / 推奨22名以上）`, `Low Squad Size Alert (${userClub.playerIds.length} / min 22 recommended)`, `Alerta de Plantilla Reducida (${userClub.playerIds.length})`)}
            </div>
            <p className="text-[11px] text-rose-200/80">
              {tx('負傷・出場停止時にベンチが組めなくなる恐れがあります。ユース昇格またはフリー選手の獲得で補充してください。', 'Risk of failing to fill a full bench. Promote youth players or sign free agents.', 'Riesgo de no completar banquillo. Asciende juveniles o ficha libres.')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => (onOpenClubSection ? onOpenClubSection('academy_training') : onNavigateTab('club'))}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {tx('ユース昇格へ', 'Youth Academy', 'Cantera')}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('transfers')}
              className="px-3 py-1.5 rounded-lg bg-[#121926] hover:bg-[#1a2436] border border-white/[0.15] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {tx('フリー獲得へ', 'Free Agents', 'Libres')}
            </button>
          </div>
        </div>
      )}

      {/* Contract Expiry Advance Notices (12m / 6m / 3m) */}
      {(() => {
        const expiringAll = getExpiringContractAlerts(state);
        const expiring = expiringAll.slice(0, 5);
        if (!userClub || expiringAll.length === 0) return null;
        return (
          <div
            data-tutorial-target="home-contract-renewal"
            className="rounded-xl bg-[#121926] border border-amber-500/35 p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-amber-300">
                {tx(`契約満了の事前通知（更新しないと退団）· ${expiringAll.length}名`, `Contract Expiry Alerts (${expiringAll.length})`, `Avisos de Fin de Contrato (${expiringAll.length})`)}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">
                  {tx('12ヶ月 / 6ヶ月 / 3ヶ月前通知', '12m / 6m / 3m Notices', 'Avisos 12m / 6m / 3m')}
                </span>
                {onOpenBatchRenewal && (
                  <button
                    type="button"
                    onClick={onOpenBatchRenewal}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    {tx('満了選手を一括更新', 'Batch Renew')}
                  </button>
                )}
              </div>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {expiring.map(alert => {
                const pObj = state.players[alert.playerId];
                const tierColor =
                  alert.tier === '3m'
                    ? 'bg-rose-950/70 text-rose-300 border-rose-500/40'
                    : alert.tier === '6m'
                      ? 'bg-amber-950/70 text-amber-300 border-amber-500/40'
                      : 'bg-blue-950/70 text-blue-300 border-blue-500/40';
                return (
                  <div key={alert.playerId} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold shrink-0 ${tierColor}`}>
                        {alert.daysRemaining <= 0
                          ? tx('満了当日', 'Expires Today', 'Expira Hoy')
                          : alert.daysRemaining < 30
                            ? tx(`残${alert.daysRemaining}日`, `${alert.daysRemaining}d`, `${alert.daysRemaining}d`)
                            : tx(`残${alert.monthsRemaining}ヶ月`, `${alert.monthsRemaining}m`, `${alert.monthsRemaining}m`)}
                      </span>
                      <span className="font-mono text-slate-400 text-[11px] shrink-0">{alert.position}</span>
                      <span className="font-bold text-white truncate">{localizePlayer(alert.playerName)}</span>
                      <span className="text-[11px] font-mono text-slate-400 hidden sm:inline">
                        {tx(`満了日 ${alert.expiryDate}`, `Exp. ${alert.expiryDate}`, `Fin ${alert.expiryDate}`)}
                      </span>
                    </div>
                    {onSelectPlayer && pObj && (
                      <button
                        type="button"
                        onClick={() => onSelectPlayer(pObj)}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                      >
                        {tx('契約更新交渉へ', 'Renew Contract', 'Renovar')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Weekly Calendar Strip */}
      <div className="rounded-xl bg-[#121926] border border-white/[0.08] p-3 overflow-x-auto no-scrollbar">
        <div className="grid grid-cols-7 gap-1.5 min-w-[330px]">
          {weekDays.map(day => {
            const hasFix = Boolean(day.fix);
            const oppClub = day.fix && state.userClubId
              ? state.clubs[day.fix.homeClubId === state.userClubId ? day.fix.awayClubId : day.fix.homeClubId]
              : null;
            return (
              <div
                key={day.dateStr}
                className={`rounded-lg px-2 py-2 text-center border transition-colors ${
                  day.isToday
                    ? 'bg-blue-600/20 border-blue-500/60'
                    : hasFix
                      ? 'bg-[#182234] border-white/[0.1]'
                      : 'bg-[#0e1420] border-white/[0.04]'
                }`}
              >
                <div className="text-[10px] font-medium text-slate-400">{day.weekday}</div>
                <div className={`text-base font-bold font-num leading-tight ${day.isToday ? 'text-white' : 'text-slate-200'}`}>
                  {day.dayNum}
                </div>
                <div className="text-[10px] truncate mt-0.5 min-h-[14px]">
                  {hasFix ? (
                    <span className="text-blue-400 font-bold">{oppClub ? tr(oppClub.shortName) : tx('試合', 'MAT')}</span>
                  ) : (
                    <span className="text-slate-600">—</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Action Alerts: National Team Offers / Pre-Season Tour */}
      {(pendingNtOffersCount > 0 || pendingNtInterviewsCount > 0) && (
        <div className="rounded-xl bg-[#121926] border border-blue-500/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Globe className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-white">
                {pendingNtOffersCount > 0
                  ? tx(`代表監督オファーが ${pendingNtOffersCount} 件届いています`, `${pendingNtOffersCount} National Team Offer(s)`)
                  : tx(`代表監督取材リクエストが ${pendingNtInterviewsCount} 件あります`, `${pendingNtInterviewsCount} National Press Request(s)`)}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {tx('「代表監督」画面で回答できます。', 'Respond in the National Team section.')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('national')}
            className="min-h-[40px] px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            {tx('確認する', 'Open')}
          </button>
        </div>
      )}

      {nextNtFixture && activeNt && (
        <div className="rounded-xl bg-[#121926] border border-blue-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-[11px] font-bold text-blue-400 font-mono">
              {tx('次回代表戦', 'NEXT INTERNATIONAL')} · {fmtDate(nextNtFixture.date)}
            </div>
            <div className="text-sm font-bold text-white">
              {tr(nextNtFixture.homeClubName || 'HOME')} VS {tr(nextNtFixture.awayClubName || 'AWAY')}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenMatch(nextNtFixture)}
            className="min-h-[40px] px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            {nextNtFixture.date === state.currentDate ? tx('代表戦を開始', 'Kickoff') : tx('代表戦プレビュー', 'Preview')}
          </button>
        </div>
      )}

      {/* Pre-Season Tour Invitations */}
      {isPreSeasonOpen && tourInvitations.length > 0 && (
        <section className="rounded-2xl bg-[#121926] border border-white/[0.08] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Trophy className="w-4 h-4 text-blue-400" />
              <span>{tx(`${currentYearNum}年 プレシーズン・サマーツアー招待`, `${currentYearNum} Pre-Season Summer Tours`)}</span>
            </div>
            <span className="text-xs font-mono text-slate-400">{tx(`締切 ${currentYearNum}/7/15`, `Due 7/15/${currentYearNum}`)}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {tourInvitations.map(t => (
              <div key={t.id} className="rounded-xl bg-[#0e1420] border border-white/[0.08] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="text-sm font-bold text-white">{tr(t.name)}</div>
                  <div className="text-xs text-slate-400">{localizeNat(t.hostCountry || '')} · {t.startDate} ~ {t.finalDate}</div>
                  <div className="text-xs font-mono text-slate-200 pt-1">
                    {tx('優勝賞金', 'Winner')}: €{((t.championPrize ?? t.prizeMoney ?? 0) / 1_000_000).toFixed(1)}M
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPreSeason(t.id)}
                  className="w-full min-h-[40px] rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
                >
                  {tx('参加する', 'Enter Tour')}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Active / Completed Summer Tour */}
      {shouldShowActiveTourPanel && activeTour && (
        <section className="rounded-2xl bg-[#121926] border border-white/[0.08] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <div>
              <h3 className="text-sm font-bold text-white">{tr(activeTour.name)}</h3>
              <p className="text-xs text-slate-400 font-mono mt-0.5">{activeTour.startDate} ~ {activeTour.endDate}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-blue-400">
                {activeTour.stage === 'completed' ? tx('大会終了', 'Completed') : activeTour.stage === 'final' ? tx('決勝ステージ', 'Final') : tx('グループ進行中', 'Group Stage')}
              </span>
              {activeTour.stage === 'completed' && onDismissPreSeasonBanner && (
                <button
                  type="button"
                  onClick={() => onDismissPreSeasonBanner(currentYearNum)}
                  className="p-1.5 rounded-lg bg-[#182234] hover:bg-[#202d44] text-slate-300 cursor-pointer"
                  aria-label={tx('閉じる', 'Dismiss')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          {activeTour.stage === 'completed' && (
            <div className="rounded-xl bg-[#0e1420] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-white font-semibold">
                <CheckCircle2 className="w-4 h-4 text-green-400" />
                <span>
                  {tx('優勝', 'Champion')}: {state.clubs[activeTour.championClubId || '']?.name || activeTour.championClubId}
                  {finalTourFixture && finalTourFixture.homeScore !== undefined ? ` (${finalTourFixture.homeScore}-${finalTourFixture.awayScore})` : ''}
                </span>
              </div>
              <span className="font-mono text-slate-300">
                {tx('報酬', 'Prize')}: €{(activeTour.prizeAwarded / 1_000_000).toFixed(2)}M
              </span>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeTour.groups.map(grp => (
              <div key={grp.groupId} className="rounded-xl bg-[#0e1420] border border-white/[0.06] overflow-hidden">
                <div className="px-3 py-2 border-b border-white/[0.06] text-xs font-bold text-slate-200">{tr(grp.groupName)}</div>
                <table className="w-full text-[11px]">
                  <thead className="text-slate-500 border-b border-white/[0.06]">
                    <tr>
                      <th className="py-1.5 px-2 text-center w-6">#</th>
                      <th className="py-1.5 px-2 text-left">{i18n.club}</th>
                      <th className="py-1.5 px-1 text-center">{tx('試', 'P')}</th>
                      <th className="py-1.5 px-1 text-center">{tx('勝', 'W')}</th>
                      <th className="py-1.5 px-1 text-center">{tx('差', 'GD')}</th>
                      <th className="py-1.5 px-2 text-center">{i18n.points}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {grp.standings.map((row, idx) => (
                      <tr key={row.clubId} className={row.clubId === state.userClubId ? 'bg-blue-600/15 text-white' : 'text-slate-300'}>
                        <td className="py-1.5 px-2 text-center font-mono">{idx + 1}</td>
                        <td className="py-1.5 px-2 font-semibold truncate max-w-[140px]">{row.clubName}</td>
                        <td className="py-1.5 px-1 text-center font-mono">{row.played}</td>
                        <td className="py-1.5 px-1 text-center font-mono">{row.won}</td>
                        <td className="py-1.5 px-1 text-center font-mono">{row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}</td>
                        <td className="py-1.5 px-2 text-center font-mono font-bold text-white">{row.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main 2-Column Workspace: Inbox + Growth | Standings + Recent Results + Board */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (7 cols): Inbox & News + Squad Growth */}
        <div className="lg:col-span-7 space-y-5">
          {/* Inbox */}
          <section className="rounded-2xl bg-[#121926] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-4">
                <h2 className="text-base font-bold text-white">{tx('受信箱', 'Inbox')}</h2>
                <div className="flex items-center gap-1 text-xs">
                  {([
                    { id: 'all', label: tx('すべて', 'All') },
                    { id: 'news', label: tx('ニュース', 'News') },
                    { id: 'rumors', label: tx('噂・移籍', 'Rumors') }
                  ] as const).map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInboxFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                        inboxFilter === tab.id ? 'bg-blue-600/20 text-blue-300' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {onOpenSmartphone && (
                  <button
                    type="button"
                    onClick={onOpenSmartphone}
                    className="min-h-[34px] px-3 rounded-lg bg-[#182234] hover:bg-[#202d44] border border-white/[0.08] text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5 text-blue-400" />
                    <span>{tx('SNS', 'Phone')}</span>
                    {unreadSmartphone > 0 && (
                      <span className="text-blue-400 font-mono font-bold">{unreadSmartphone > 99 ? '99+' : unreadSmartphone}</span>
                    )}
                  </button>
                )}
                {onOpenTransferInterview && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetReq = pendingInterviews[0];
                      if (targetReq) {
                        onOpenTransferInterview(targetReq);
                      } else {
                        const next = ensureTransferPolicyInterview(state);
                        const created = getPendingTransferInterviews(next)[0];
                        if (created) onOpenTransferInterview(created, next);
                      }
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#182234] hover:bg-[#202d44] border border-white/[0.08] text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5 text-blue-400" />
                    <span>{pendingInterviews.length > 0 ? tx(`取材(${pendingInterviews.length})`, `Press(${pendingInterviews.length})`) : tx('取材', 'Press')}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {/* Transfer Rumors when viewing All or Rumors */}
              {(inboxFilter === 'all' || inboxFilter === 'rumors') &&
                (state.transferRumors || []).slice(0, inboxFilter === 'rumors' ? 6 : 2).map(rumor => (
                  <div key={rumor.id} className="px-5 py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                      <span className="truncate">
                        <span className={rumor.hasFormalOffer ? 'text-blue-400 font-bold' : 'text-slate-300'}>
                          {rumor.hasFormalOffer ? tx('正式オファー', 'BID') : tx('移籍情報', 'RUMOR')}
                        </span>
                        {' · '}
                        {tr(rumor.mediaSource)}
                      </span>
                      <span className="tabular-nums shrink-0">{fmtDate(rumor.lastUpdatedDate)}</span>
                    </div>
                    <div className="text-sm font-bold text-white leading-snug">{tr(rumor.headline)}</div>
                    <p className="text-xs text-slate-400 leading-relaxed">{tr(rumor.summary)}</p>
                  </div>
                ))}

              {/* News Feed (filtered by relevance to user club country/competitions) */}
              {(inboxFilter === 'all' || inboxFilter === 'news') &&
                deduplicateNewsItems(state.news.filter(n => isNewsRelevantToUserClub(n, userClub)))
                  .slice(0, inboxFilter === 'news' ? 8 : 5)
                  .map(item => {
                  const headlineText = tr(item.headline);
                  const bodyText = tr(item.body);
                  const score = item.category === 'match' ? extractScoreFromText(`${headlineText} ${bodyText}`) : null;
                  const isExpanded = !!expandedNewsIds[item.id];
                  return (
                    <div key={item.id} className="px-5 py-3.5 flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono tabular-nums mb-1">
                          <span className="text-blue-400 font-semibold">{localizeNewsCat(item.category)}</span>
                          <span>·</span>
                          <span>{fmtDate(item.date)}</span>
                        </div>
                        <div className="text-sm font-bold text-white leading-snug">{headlineText}</div>
                        <p className={`text-xs text-slate-400 mt-1 leading-relaxed ${isExpanded ? '' : 'line-clamp-2'}`}>
                          {bodyText}
                        </p>
                        {bodyText.length > 60 && (
                          <button
                            type="button"
                            onClick={() => setExpandedNewsIds(prev => ({ ...prev, [item.id]: !isExpanded }))}
                            className="mt-1 text-[11px] font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
                          >
                            {isExpanded ? tx('閉じる', 'Less') : tx('全文を見る', 'Read more')}
                          </button>
                        )}
                      </div>
                      {score && (
                        <div className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#0e1420] border border-white/[0.08] text-center font-mono tabular-nums">
                          <span className="text-[9px] text-slate-500 block">FT</span>
                          <span className="text-sm font-bold text-white whitespace-nowrap">{score.home}-{score.away}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>

          {/* Squad Growth Spotlight */}
          {userClub && growthSpotlight.length > 0 && (
            <section className="rounded-2xl bg-[#121926] border border-white/[0.08] p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white">{tx('選手成長ハイライト', 'Development Spotlight')}</h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('tactics')}
                  className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-0.5 cursor-pointer"
                >
                  <span>{tx('編成へ', 'Squad')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {growthSpotlight.map(({ player: p, seasonDelta, cumDelta, showPrevSeason }) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onNavigateTab('tactics')}
                    className="rounded-xl bg-[#0e1420] border border-white/[0.06] hover:border-white/20 p-3.5 text-left flex items-center justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                        <span className="text-blue-400 font-bold">{p.position}</span>
                        <span>{p.age}{tx('歳', 'y')}</span>
                      </div>
                      <div className="text-sm font-bold text-white truncate mt-0.5">{localizePlayer(p.name)}</div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        {showPrevSeason ? tx('前季', 'Prev') : tx('今季', 'Ssn')}{' '}
                        <span className={seasonDelta > 0 ? 'text-green-400 font-bold' : seasonDelta < 0 ? 'text-red-400 font-bold' : 'text-slate-300'}>
                          {seasonDelta > 0 ? `+${seasonDelta.toFixed(1)}` : seasonDelta < 0 ? seasonDelta.toFixed(1) : '±0.0'}
                        </span>
                        {cumDelta !== seasonDelta && (
                          <span className="ml-2 text-slate-500">
                            {tx('累計', 'Tot')} {cumDelta > 0 ? `+${cumDelta.toFixed(1)}` : cumDelta.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[10px] text-slate-500 font-mono">OVR</div>
                      <div className="text-2xl font-black text-white font-num leading-none">{p.ovr}</div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Column (5 cols): Standings + Recent Results + Board Evaluation */}
        <div className="lg:col-span-5 space-y-5">
          {/* Compact League Standings */}
          {userClub && leagueStandings.length > 0 && (
            <section className="rounded-2xl bg-[#121926] border border-white/[0.08] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white truncate">{localizeComp(userClub.league)}</h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('fixtures')}
                  className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-0.5 cursor-pointer shrink-0"
                >
                  <span>{tx('全順位', 'Full Table')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <table className="w-full text-xs">
                <thead className="text-[11px] text-slate-400 bg-[#0e1420] border-b border-white/[0.06]">
                  <tr>
                    <th className="py-2 px-3 text-center w-8">#</th>
                    <th className="py-2 px-2 text-left">{i18n.club}</th>
                    <th className="py-2 px-1.5 text-center">{tx('試', 'P')}</th>
                    <th className="py-2 px-1.5 text-center">{tx('差', 'GD')}</th>
                    <th className="py-2 px-3 text-right">{i18n.points}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {displayStandings.map(({ row, rank }, idx) => {
                    const isUser = row.clubId === userClub.id;
                    const isRelZone = rank >= relegationStartRank;
                    const prevRank = idx > 0 ? displayStandings[idx - 1].rank : 0;
                    const showGap = prevRank > 0 && rank - prevRank > 1;
                    return (
                      <React.Fragment key={row.clubId}>
                        {showGap && (
                          <tr className="bg-[#0e1420]">
                            <td colSpan={5} className="py-1 text-center text-[10px] text-slate-600 font-mono">•••</td>
                          </tr>
                        )}
                        <tr
                          onClick={() => onSelectClub?.(row.clubId)}
                          title={tx('タップして所属選手一覧を見る', 'Tap to view squad')}
                          className={`transition-colors ${onSelectClub ? 'cursor-pointer hover:bg-white/[0.06]' : ''} ${isUser ? 'bg-blue-600/20 text-white' : isRelZone ? 'bg-red-950/20 text-slate-300' : 'text-slate-300'}`}
                        >
                          <td className="py-2 px-3 text-center font-mono font-bold tabular-nums">
                            <span className={isRelZone ? 'text-red-400' : isUser ? 'text-blue-400' : 'text-slate-400'}>
                              {rank}
                            </span>
                          </td>
                          <td className="py-2 px-2 font-semibold truncate max-w-[150px]">
                            {tr(state.clubs[row.clubId]?.name || row.clubName)}
                          </td>
                          <td className="py-2 px-1.5 text-center font-mono tabular-nums">{row.played}</td>
                          <td className="py-2 px-1.5 text-center font-mono tabular-nums">{row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-white tabular-nums">{row.points}</td>
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
              <div className="px-4 py-2 bg-[#0e1420] border-t border-white/[0.06] flex items-center justify-between text-[10px] text-slate-500">
                <span>{tx('赤行：降格圏', 'Red: Relegation zone')}</span>
                <span className="font-mono">{leagueStandings.length}{tx('クラブ', ' clubs')}</span>
              </div>
            </section>
          )}

          {/* Recent Results */}
          {userClub && (
            <section className="rounded-2xl bg-[#121926] border border-white/[0.08] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
                <h2 className="text-base font-bold text-white">{tx('直近の試合結果', 'Recent Results')}</h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('fixtures')}
                  className="text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  {tx('日程一覧', 'All')}
                </button>
              </div>
              {recentResults.length === 0 ? (
                <div className="p-5 text-xs text-slate-400">{tx('まだ終了した試合はありません。', 'No completed matches yet.')}</div>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {recentResults.map(fx => {
                    const isHome = fx.homeClubId === userClub.id;
                    const opp = state.clubs[isHome ? fx.awayClubId : fx.homeClubId];
                    const gf = isHome ? (fx.homeScore ?? 0) : (fx.awayScore ?? 0);
                    const ga = isHome ? (fx.awayScore ?? 0) : (fx.homeScore ?? 0);
                    const outcome = gf > ga ? 'W' : gf < ga ? 'L' : 'D';
                    const outcomeClass =
                      outcome === 'W'
                        ? 'bg-green-600/20 text-green-400 border-green-500/30'
                        : outcome === 'L'
                          ? 'bg-red-600/20 text-red-400 border-red-500/30'
                          : 'bg-white/[0.06] text-slate-300 border-white/[0.1]';
                    return (
                      <button
                        key={fx.id}
                        type="button"
                        onClick={() => onOpenMatch(fx)}
                        className="w-full px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.03] text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`w-6 h-6 rounded text-[11px] font-bold font-mono border flex items-center justify-center shrink-0 ${outcomeClass}`}>
                            {outcome === 'W' ? tx('勝', 'W') : outcome === 'L' ? tx('敗', 'L') : tx('分', 'D')}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {isHome ? 'H' : 'A'} vs {opp ? tr(opp.name) : fx.awayClubName}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">{fmtDate(fx.date)}</div>
                          </div>
                        </div>
                        <span className="text-base font-black text-white font-num shrink-0">{gf}-{ga}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Board Evaluation & Club Vision */}
          {userClub && vision && (
            <section className="rounded-2xl bg-[#121926] border border-white/[0.08] p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white">{tx('取締役会評価', 'Board Evaluation')}</h2>
                <button
                  type="button"
                  onClick={() => (onOpenClubSection ? onOpenClubSection('finance_board') : onNavigateTab('club'))}
                  className="text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  {tx('詳細', 'Details')}
                </button>
              </div>
              <div className="space-y-2">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-slate-400">{tr(boardBreakdown.stage)}</span>
                  <span className={`font-mono font-bold ${confClass}`}>{confVal}%</span>
                </div>
                <div className="relative h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      confVal > 50 ? 'bg-emerald-500' : confVal > 40 ? 'bg-yellow-400' : confVal > 30 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.max(4, Math.min(100, confVal))}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-rose-400"
                    style={{ left: '30%' }}
                    title={tx('解任危機ライン 30%', 'Crisis / Sack line 30%')}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-amber-400"
                    style={{ left: '40%' }}
                    title={tx('警告ライン 40%', 'Warning line 40%')}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-yellow-300/80"
                    style={{ left: '50%' }}
                    title={tx('注意ライン 50%', 'Caution line 50%')}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span className="text-rose-400">{tx('30%解任', '30% Sack')}</span>
                  <span className="text-amber-400">{tx('40%警告', '40% Warn')}</span>
                  <span className="text-yellow-300">{tx('50%注意', '50% Watch')}</span>
                  <span>100%</span>
                </div>
              </div>
              <div className="pt-2 border-t border-white/[0.08] space-y-2 text-xs">
                <div>
                  <span className="text-slate-400 block">{tx('今季目標', 'Season Objective')}</span>
                  <span className="text-white font-bold mt-0.5 block">{tr(userClub.target)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">{tx('クラブ方針', 'Club Vision')}</span>
                  <span className="text-slate-300 mt-0.5 block leading-relaxed">{tr(vision.shortTermObjective)}</span>
                </div>
                {(state.boardConfidenceAuditLog || []).length > 0 && (
                  <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setShowTrustBreakdown(v => !v)}
                      className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                    >
                      <span>{tx('信頼度の変動内訳（直近）', 'Recent Trust Breakdown', 'Desglose reciente')}</span>
                      <span className="text-blue-400">{showTrustBreakdown ? tx('隠す', 'Hide') : tx('表示', 'Show')}</span>
                    </button>
                    {showTrustBreakdown && (
                      <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                        {(state.boardConfidenceAuditLog || []).slice(0, 5).map((entry, idx) => (
                          <div key={`${entry.date}_${entry.matchId || idx}`} className="flex items-start justify-between gap-2 text-[10px] py-1 border-b border-white/[0.04] last:border-b-0">
                            <div className="min-w-0">
                              <span className="text-slate-500 font-mono mr-1.5">{entry.date.slice(5)}</span>
                              <span className="text-slate-300 truncate">{tr((entry.reason || '').replace(/\s*\(信頼度:.*?\)\s*$/, ''))}</span>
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
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
