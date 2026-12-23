import React, { useState } from 'react';
import { GameWorldState, MatchFixture, TransferInterviewRequest } from '../../types/game';
import { formatDateJP, addDays } from '../../engine/dateEngine';
import { generatePreSeasonInvitations } from '../../engine/preSeasonEngine';
import { loadActiveLiveMatchSync, isLiveMatchClearedSync } from '../../engine/gameState';
import { 
  Trophy, 
  Calendar, 
  ArrowRight, 
  Newspaper, 
  ShieldAlert, 
  TrendingUp, 
  DollarSign, 
  Sparkles,
  Compass,
  Target,
  Flag,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Mic,
  MessageSquare,
  X,
  Settings,
  Building2,
  Globe
} from 'lucide-react';
import { generateClubVisionRoadmap } from '../../engine/clubVisionEngine';
import { getUnreadSmartphoneCount } from '../../engine/smartphoneEngine';
import { ensureTransferPolicyInterview, getPendingTransferInterviews } from '../../engine/interviewEngine';
import { getBoardConfidenceBreakdown } from '../../engine/boardConfidenceEngine';
import { useI18n } from '../../i18n/LanguageContext';
import { PositionPictogram, extractPositionFromText, extractScoreFromText, getContrastInkColor } from '../common/FootballVisuals';

interface Props {
  state: GameWorldState;
  onOpenMatch: (fixture: MatchFixture) => void;
  onSelectPreSeason: (tournamentId: string) => void;
  onNavigateTab: (tab: 'tactics' | 'transfers' | 'fixtures' | 'national' | 'club') => void;
  onOpenClubSection?: (subSection: 'academy_training' | 'career_trophies' | 'finance_board' | 'settings') => void;
  onOpenSmartphone?: () => void;
  onOpenTransferInterview?: (interview: TransferInterviewRequest, updatedState?: GameWorldState) => void;
  onDismissPreSeasonBanner?: (year: number) => void;
}

export const HomeDashboardTab: React.FC<Props> = ({ 
  state, 
  onOpenMatch, 
  onSelectPreSeason,
  onNavigateTab,
  onOpenClubSection,
  onOpenSmartphone,
  onOpenTransferInterview,
  onDismissPreSeasonBanner
}) => {
  const { t: i18n, tx, tr, language, localizeComp, localizeNewsCat, localizeNat } = useI18n();
  const fmtDate = (d: string) => (language === 'ja' ? formatDateJP(d) : d);
  const [expandedNewsIds, setExpandedNewsIds] = useState<Record<string, boolean>>({});
  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;
  const activeNt = state.nationalManager?.status === 'active' ? state.nationalManager : null;
  const activeNtRank = activeNt
    ? state.fifaRankings?.find(r => r.nationCode === activeNt.activeNationCode)?.rank
    : undefined;
  const pendingNtOffersCount = (state.nationalOffers || []).filter(o => o.status === 'pending').length;
  const pendingNtInterviewsCount = (state.nationalInterviews || []).filter(i => i.status === 'pending').length;
  const unreadSmartphone = getUnreadSmartphoneCount(state);

  // Next upcoming user club fixture (chronologically earliest)
  const nextFixture = state.userClubId
    ? [...state.fixtures]
        .filter(f => (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId) && f.status === 'upcoming')
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''))[0]
    : undefined;

  // Next upcoming National Team fixture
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
  const opponentClub = nextFixture && state.userClubId
    ? state.clubs[nextFixture.homeClubId === state.userClubId ? nextFixture.awayClubId : nextFixture.homeClubId]
    : null;

  const isHomeMatch = nextFixture?.homeClubId === state.userClubId;
  const boardBreakdown = getBoardConfidenceBreakdown(state);

  // Dynamic multi-year Pre-Season Summer Tour check (works in 2026, 2027, 2028...)
  const currentYearNum = parseInt((state.currentDate || '2026-07-01').slice(0, 4), 10) || 2026;
  const currentMmDd = (state.currentDate || '2026-07-01').slice(5);
  const isInPreSeasonWindow = currentMmDd >= '06-25' && currentMmDd <= '07-15';
  const activeTour =
    state.preSeasonTournament && state.preSeasonTournament.seasonYear === currentYearNum
      ? state.preSeasonTournament
      : undefined;
  const isPreSeasonOpen = isInPreSeasonWindow && !state.selectedPreSeason && !activeTour;

  const tourInvitations = isPreSeasonOpen
    ? (Array.isArray(state.preSeasonInvitations) &&
      state.preSeasonInvitations.length > 0 &&
      state.preSeasonInvitations.every(inv => inv.seasonYear === currentYearNum)
        ? state.preSeasonInvitations
        : userClub
          ? generatePreSeasonInvitations(userClub, state.clubs, state.manager, currentYearNum)
          : [])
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
  const isWithinPostTourGrace = Boolean(
    activeTour && state.currentDate <= addDays(activeTour.endDate, 1)
  );
  const shouldShowActiveTourPanel = Boolean(
    activeTour &&
      (activeTour.stage !== 'completed' ||
        (!isTourBannerDismissed && !hasPlayedPostTourMatch && isWithinPostTourGrace))
  );

  return (
    <div className="space-y-5 pb-20">
      
      {/* Clean Club Hero Card (High Readability, Dark Emerald Theme) */}
      <div className="rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/60 via-slate-900 to-slate-900 p-4 sm:p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            {userClub ? (
              <div
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center font-black text-base sm:text-lg shrink-0 shadow-lg border border-white/15"
                style={{
                  backgroundColor: userClub.primaryColor,
                  color: getContrastInkColor(userClub.primaryColor)
                }}
              >
                {tr(userClub.shortName)}
              </div>
            ) : activeNt ? (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-3xl shrink-0">
                {activeNt.flag}
              </div>
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                <Sparkles className="w-6 h-6 text-emerald-400" />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-emerald-300 font-semibold">
                <span className="font-mono tabular-nums">{fmtDate(state.currentDate)}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>{state.season} {tx('シーズン', 'Season', 'Temporada')}</span>
                {activeNt && userClub && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-[11px] font-bold text-sky-300">
                    {activeNt.flag} {tr(activeNt.nationName)}{tx('代表兼任', ' Dual NT', ' Sel. Nac.')}
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight font-display leading-snug break-words">
                {userClub ? tr(userClub.name) : activeNt ? `${activeNt.flag} ${tr(activeNt.nationName)}` : tx('フリーエージェント監督', 'Free Agent Manager', 'Entrenador Libre')}
              </h1>
            </div>
          </div>

          {onOpenSmartphone && (
            <button
              type="button"
              onClick={onOpenSmartphone}
              aria-label={tx('スマホSNS・メッセージを開く', 'Open Manager Phone & SNS', 'Abrir Teléfono y Redes')}
              className="relative inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-emerald-500/45 text-white font-bold text-xs sm:text-sm shadow-lg transition-all active:scale-[0.98] cursor-pointer shrink-0"
            >
              <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{tx('スマホ', 'Phone', 'Móvil')}</span>
              {unreadSmartphone > 0 && (
                <span className="px-1.5 py-0.5 min-w-[20px] rounded-md bg-rose-500 text-white text-[11px] font-black font-mono tabular-nums text-center">
                  {unreadSmartphone > 99 ? '99+' : unreadSmartphone}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Clean Board / Objectives Summary Strip */}
        {userClub ? (
          <div className="pt-3 border-t border-emerald-500/20 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs sm:text-sm">
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between sm:block">
              <span className="text-slate-400 text-xs block">{tx('目標', 'Target', 'Objetivo')}</span>
              <span className="font-bold text-white sm:mt-0.5 block">{tr(userClub.target)}</span>
            </div>
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between sm:block">
              <span className="text-slate-400 text-xs block">{i18n.boardConfidence}</span>
              <span className="font-black text-emerald-400 font-mono tabular-nums text-sm sm:text-base sm:mt-0.5 block">
                {boardBreakdown.confidence}%
              </span>
            </div>
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between sm:block">
              <span className="text-slate-400 text-xs block">{i18n.fanApproval}</span>
              <span className="font-black text-sky-400 font-mono tabular-nums text-sm sm:text-base sm:mt-0.5 block">
                {boardBreakdown.fanApproval}%
              </span>
            </div>
          </div>
        ) : activeNt ? (
          <div className="pt-3 border-t border-sky-500/20 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl px-3 py-2">
              <span className="text-slate-400 block">{tx('目標', 'Target', 'Objetivo')}</span>
              <span className="font-bold text-white mt-0.5 block">{tr(activeNt.targetObjective)}</span>
            </div>
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl px-3 py-2">
              <span className="text-slate-400 block">{tx('協会信任', 'FA Trust', 'Confianza Fed.')}</span>
              <span className="font-black text-sky-400 font-mono tabular-nums mt-0.5 block">{activeNt.boardConfidence}%</span>
            </div>
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl px-3 py-2">
              <span className="text-slate-400 block">{tx('FIFAランク', 'FIFA Rank', 'Ranking FIFA')}</span>
              <span className="font-black text-white font-mono tabular-nums mt-0.5 block">#{activeNtRank || '--'}</span>
            </div>
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-xl px-3 py-2">
              <span className="text-slate-400 block">{tx('通算成績', 'Record', 'Balance')}</span>
              <span className="font-bold text-emerald-300 font-mono tabular-nums mt-0.5 block">
                {activeNt.wins}W-{activeNt.draws}D-{activeNt.losses}L
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Quick Access Strip: Club Management & Finance + Settings */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            if (onOpenClubSection) {
              onOpenClubSection('finance_board');
            } else {
              onNavigateTab('club');
            }
          }}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{i18n.clubTabBoardFinance}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (onOpenClubSection) {
              onOpenClubSection('settings');
            } else {
              onNavigateTab('club');
            }
          }}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-blue-500/40 text-blue-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Settings className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span>{i18n.clubTabSettings}</span>
        </button>
      </div>

      {/* Pending National Team Offer / Interview Alert Banner */}
      {(pendingNtOffersCount > 0 || pendingNtInterviewsCount > 0) && (
        <div className="bg-sky-950/50 border border-sky-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-sky-100">
            <Globe className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-white">
                {pendingNtOffersCount > 0
                  ? tx(`代表監督就任オファーが ${pendingNtOffersCount} 件届いています`, `${pendingNtOffersCount} National Team Manager Offer(s) Received`, `Tienes ${pendingNtOffersCount} oferta(s) de selección nacional`)
                  : tx(`代表監督会見の未回答リクエストが ${pendingNtInterviewsCount} 件あります`, `${pendingNtInterviewsCount} Pending National Team Press Request(s)`, `Tienes ${pendingNtInterviewsCount} entrevista(s) de selección pendientes`)}
              </div>
              <div className="text-sky-200/80 mt-0.5">
                {tx('「代表」タブでオファーへの回答（兼任／専念／辞退）や取材対応を行えます。', 'Open the National Team tab to accept (dual/sole), decline, or respond to press.', 'Abre la pestaña Selección para responder ofertas o atender a la prensa.')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('national')}
            className="px-4 py-2 min-h-[40px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold whitespace-nowrap cursor-pointer self-start sm:self-center"
          >
            {tx('代表タブを確認 →', 'Open National Tab →', 'Ir a Selección →')}
          </button>
        </div>
      )}

      {/* Multi-Year Pre-Season Summer Tour Invitations Banner */}
      {isPreSeasonOpen && tourInvitations.length > 0 && (
        <div className="bg-gradient-to-br from-amber-950/60 via-slate-900 to-slate-900 border border-amber-500/35 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider mb-1">
                <Trophy className="w-4 h-4" />
                <span>
                  {tx(
                    `${currentYearNum}年プレシーズン・サマーツアー招待状（申込締切: ${currentYearNum}年7月15日）`,
                    `${currentYearNum} Pre-Season Summer Tour Invitations (Deadline: Jul 15, ${currentYearNum})`,
                    `Invitaciones Gira de Verano ${currentYearNum} (Límite: 15 jul ${currentYearNum})`
                  )}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                {tx(
                  '8クラブ・2グループ（各3試合）＋各組首位による一発決勝戦のサマーツアー招待状が届いています。参加大会を選択してください。',
                  'Choose a Summer Tour tournament: 8 clubs split into 2 groups of 4 (3 matches each) plus a single-leg Final between group winners.',
                  'Elige un torneo de pretemporada: 8 clubes en 2 grupos (3 partidos cada uno) y final directa entre los líderes.'
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {tourInvitations.map(t => {
              const peerNames = (t.participants || [])
                .filter(id => id !== state.userClubId)
                .slice(0, 4)
                .map(id => tr(state.clubs[id]?.shortName || state.clubs[id]?.name || id))
                .join(' / ');
              return (
                <div
                  key={t.id}
                  className="rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-amber-500/50 p-3.5 flex flex-col justify-between gap-3 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs sm:text-sm font-bold text-white leading-snug">{tr(t.name)}</h3>
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold shrink-0">
                        {localizeNat(t.hostCountry || '')}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{tr(t.invitationReason)}</p>
                    <div className="text-[10px] text-slate-400 space-y-0.5 pt-1 border-t border-slate-800/80 font-mono">
                      <div>{tx('開催期間', 'Dates', 'Fechas')}: {t.startDate} ~ {t.finalDate}</div>
                      <div>{tx('参加形態', 'Format', 'Formato')}: {tr(t.eligibilityCondition)}</div>
                      {peerNames && <div className="truncate">{tx('主な参加', 'Teams', 'Clubes')}: {peerNames}</div>}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 pt-1.5 text-center text-[10px] font-mono">
                      <div className="bg-slate-900 rounded-lg py-1 px-1.5 border border-slate-800">
                        <div className="text-slate-500">{tx('参加報酬', 'Appearance', 'Participación')}</div>
                        <div className="text-slate-200 font-bold">€{((t.participationReward ?? 0) / 1000000).toFixed(1)}M</div>
                      </div>
                      <div className="bg-slate-900 rounded-lg py-1 px-1.5 border border-slate-800">
                        <div className="text-slate-500">{tx('準優勝', 'Runner-Up', 'Subcampeón')}</div>
                        <div className="text-cyan-300 font-bold">€{((t.runnerUpPrize ?? 0) / 1000000).toFixed(1)}M</div>
                      </div>
                      <div className="bg-amber-950/40 rounded-lg py-1 px-1.5 border border-amber-500/30">
                        <div className="text-amber-300">{tx('優勝賞金', 'Winner', 'Campeón')}</div>
                        <div className="text-amber-200 font-black">€{((t.championPrize ?? t.prizeMoney ?? 0) / 1000000).toFixed(1)}M</div>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectPreSeason(t.id)}
                    className="w-full px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    {tx('このツアーに参戦する', 'Enter This Tour', 'Participar en la Gira')}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active / Completed Summer Tour Group Standings & Reward Summary Panel */}
      {shouldShowActiveTourPanel && activeTour && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
                <Trophy className="w-4 h-4" />
                <span>{tr(activeTour.name)} · {localizeNat(activeTour.hostCountry)}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
                {tx(
                  `方式: グループA/B（各3試合）→ 各組1位のみ決勝進出（${activeTour.startDate} 〜 ${activeTour.endDate}）`,
                  `Format: Groups A/B (3 matches each) -> Group winners advance to Final (${activeTour.startDate} – ${activeTour.endDate})`,
                  `Formato: Grupos A/B (3 partidos) -> Líderes a la Final (${activeTour.startDate} – ${activeTour.endDate})`
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                activeTour.stage === 'completed'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : activeTour.stage === 'final'
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                    : 'bg-sky-500/15 text-sky-300 border-sky-500/40'
              }`}>
                {activeTour.stage === 'completed'
                  ? tx('大会終了', 'Completed', 'Finalizado')
                  : activeTour.stage === 'final'
                    ? tx('決勝戦ステージ', 'Final Stage', 'Fase Final')
                    : tx('グループリーグ進行中', 'Group Stage Active', 'Fase de Grupos')}
              </span>
              {activeTour.stage === 'completed' && onDismissPreSeasonBanner && (
                <button
                  type="button"
                  onClick={() => onDismissPreSeasonBanner(currentYearNum)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors cursor-pointer"
                  title={tx('大会結果は大会タブ・ニュースに保持されます', 'Results remain saved in Competitions & News')}
                >
                  <X className="w-3 h-3" />
                  <span>{tx('ホーム表示を閉じる', 'Dismiss Banner', 'Cerrar aviso')}</span>
                </button>
              )}
            </div>
          </div>

          {activeTour.stage === 'completed' && (
            <div className="rounded-2xl bg-gradient-to-r from-emerald-950/60 via-slate-950 to-amber-950/40 border border-emerald-500/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>
                    {tx('大会閉幕！優勝', 'Tournament Complete! Champions', '¡Torneo Finalizado! Campeón')}: {state.clubs[activeTour.championClubId || '']?.name || activeTour.championClubId}
                    {finalTourFixture && finalTourFixture.homeScore !== undefined
                      ? ` (${tx('決勝', 'Final', 'Final')} ${finalTourFixture.homeScore} - ${finalTourFixture.awayScore})`
                      : ''}
                  </span>
                </div>
                <div className="text-xs text-slate-300">
                  {tx('最終順位', 'Final Finish', 'Puesto Final')}: <strong className="text-amber-300">{tr(activeTour.userFinalPlacement)}</strong>
                  {' · '}
                  {tx('獲得報酬', 'Prize Earned', 'Premio')}: <strong className="text-emerald-400 font-mono">€{(activeTour.prizeAwarded / 1000000).toFixed(2)}M</strong>
                </div>
              </div>
              {activeTour.rewardProcessed && (
                <div className="text-xs font-mono bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2 shrink-0">
                  <div className="text-[10px] text-slate-400">{tx('移籍予算反映', 'Budget Updated', 'Presupuesto')}</div>
                  <div className="text-white font-bold">
                    €{(activeTour.budgetBefore / 1000000).toFixed(1)}M → <span className="text-emerald-400">€{(activeTour.budgetAfter / 1000000).toFixed(1)}M</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {finalTourFixture && finalTourFixture.homeClubId !== 'tbd' && (
            <div className="rounded-2xl bg-amber-950/25 border border-amber-500/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-amber-300">{tx('決勝戦（各組首位対決）', 'Final (Group Winners)', 'Final (Líderes de Grupo)')}</span>
              <span className="font-bold text-white">
                {state.clubs[finalTourFixture.homeClubId]?.name}
                <span className="mx-2 font-mono text-amber-300">
                  {finalTourFixture.status === 'finished'
                    ? `${finalTourFixture.homeScore} - ${finalTourFixture.awayScore}`
                    : 'VS'}
                </span>
                {state.clubs[finalTourFixture.awayClubId]?.name}
              </span>
              <span className="text-[11px] font-mono text-slate-400">{fmtDate(finalTourFixture.date)}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeTour.groups.map(grp => (
              <div key={grp.groupId} className="rounded-2xl bg-slate-950/70 border border-slate-800 overflow-hidden">
                <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200">{tr(grp.groupName)}</span>
                  <span className="text-[10px] text-emerald-400 font-semibold">{tx('1位のみ決勝進出', '1st advances to Final', '1.º pasa a la Final')}</span>
                </div>
                <table className="w-full text-[11px] text-left">
                  <thead className="text-slate-500 font-mono border-b border-slate-800/80">
                    <tr>
                      <th className="py-1.5 px-2 text-center w-7">#</th>
                      <th className="py-1.5 px-2">{i18n.club}</th>
                      <th className="py-1.5 px-1.5 text-center">{tx('試', 'P', 'PJ')}</th>
                      <th className="py-1.5 px-1.5 text-center">{tx('勝', 'W', 'V')}</th>
                      <th className="py-1.5 px-1.5 text-center">{tx('分', 'D', 'E')}</th>
                      <th className="py-1.5 px-1.5 text-center">{tx('負', 'L', 'D')}</th>
                      <th className="py-1.5 px-1.5 text-center">{tx('差', 'GD', 'DG')}</th>
                      <th className="py-1.5 px-2 text-center font-bold text-slate-300">{i18n.points}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {grp.standings.map((row, idx) => {
                      const isUser = row.clubId === state.userClubId;
                      return (
                        <tr
                          key={row.clubId}
                          className={
                            idx === 0
                              ? 'bg-emerald-950/25 text-emerald-200'
                              : isUser
                                ? 'bg-slate-800/40 text-white'
                                : 'text-slate-300'
                          }
                        >
                          <td className="py-1.5 px-2 text-center font-mono font-bold">{idx + 1}</td>
                          <td className="py-1.5 px-2 truncate max-w-[130px] font-semibold">
                            {row.clubName}
                            {isUser && <span className="ml-1 text-[9px] text-emerald-400">{tx('(自)', '(You)', '(Tú)')}</span>}
                          </td>
                          <td className="py-1.5 px-1.5 text-center font-mono">{row.played}</td>
                          <td className="py-1.5 px-1.5 text-center font-mono">{row.won}</td>
                          <td className="py-1.5 px-1.5 text-center font-mono">{row.drawn}</td>
                          <td className="py-1.5 px-1.5 text-center font-mono">{row.lost}</td>
                          <td className="py-1.5 px-1.5 text-center font-mono">{row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}</td>
                          <td className="py-1.5 px-2 text-center font-mono font-black text-white">{row.points}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Next Match Card */}
      {nextFixture && homeClub && awayClub ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-4 pb-3 border-b border-slate-800">
            <span className="font-semibold text-emerald-400 uppercase tracking-wider font-mono">
              {tx('NEXT FIXTURE', 'NEXT FIXTURE', 'PRÓXIMO PARTIDO')} · {localizeComp(nextFixture.competitionName)}
            </span>
            <span className="font-mono text-slate-300 tabular-nums">{fmtDate(nextFixture.date)}</span>
          </div>

          <div className="grid grid-cols-3 items-center py-2 sm:py-4">
            {/* Home Team (Always Left) */}
            <div className="flex flex-col items-center text-center">
              <div 
                className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center font-bold text-base sm:text-xl shadow-lg mb-2 border border-white/15"
                style={{
                  backgroundColor: homeClub.primaryColor,
                  color: getContrastInkColor(homeClub.primaryColor)
                }}
              >
                {tr(homeClub.shortName || '')}
              </div>
              <div className="text-xs sm:text-sm font-bold text-white">
                {tr(homeClub.name || '')}
              </div>
              <span className="text-xs text-slate-400 mt-0.5">
                HOME{homeClub.id === state.userClubId ? ` (${tx('自クラブ', 'YOU', 'TÚ')})` : ''}
              </span>
            </div>

            {/* Match VS / Time */}
            <div className="flex flex-col items-center text-center">
              {(() => {
                const syncSnap = loadActiveLiveMatchSync();
                const liveSnap =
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
                const hasLive = Boolean(liveSnap && !(state.processedMatchIds || []).includes(nextFixture.id));
                return hasLive && liveSnap ? (
                  <div className="flex flex-col items-center">
                    <span className="px-2.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-bold mb-1">
                      {tx(`試合中断 ${liveSnap.minute}分`, `IN PROGRESS ${liveSnap.minute}'`, `EN CURSO ${liveSnap.minute}'`)}
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-white font-mono tabular-nums">
                      {liveSnap.score[0]} - {liveSnap.score[1]}
                    </span>
                  </div>
                ) : (
                  <span className="text-xl sm:text-2xl font-black text-slate-400 tracking-wider font-display">
                    VS
                  </span>
                );
              })()}
              <span className="text-xs text-slate-400 mt-1">
                {tx('会場', 'Stadium', 'Estadio')}:{' '}
                {nextFixture.venueName
                  ? tr(nextFixture.venueName)
                  : nextFixture.isNeutralVenue
                    ? tx('中立地スタジアム', 'Neutral Venue', 'Estadio Neutral')
                    : tr(homeClub.stadiumName || '')}
              </span>
              {nextFixture.date === state.currentDate && (
                <span className="mt-2 px-2.5 py-0.5 rounded bg-red-500/20 text-red-400 border border-red-500/30 text-xs font-bold">
                  {tx('本日キックオフ', 'MATCHDAY TODAY', 'HOY SE JUEGA')}
                </span>
              )}
            </div>

            {/* Away Team (Always Right) */}
            <div className="flex flex-col items-center text-center">
              <div 
                className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center font-bold text-base sm:text-xl shadow-lg mb-2 border border-white/15"
                style={{
                  backgroundColor: awayClub.primaryColor,
                  color: getContrastInkColor(awayClub.primaryColor)
                }}
              >
                {tr(awayClub.shortName || '')}
              </div>
              <div className="text-xs sm:text-sm font-bold text-white">
                {tr(awayClub.name || '')}
              </div>
              <span className="text-xs text-slate-400 mt-0.5">
                AWAY{awayClub.id === state.userClubId ? ` (${tx('自クラブ', 'YOU', 'TÚ')})` : ''}
              </span>
            </div>
          </div>

          {/* Action Row */}
          <div className="mt-4 pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-slate-400">
              {tx('※スタメン選定や戦術変更は「チーム編成」タブから調整できます。', 'Adjust your starting XI and tactics in the Squad tab.', 'Ajusta tu once titular y tácticas en la pestaña Plantilla.')}
            </div>
            <button
              type="button"
              onClick={() => onOpenMatch(nextFixture)}
              className="w-full sm:w-auto px-6 py-2.5 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-bold text-xs sm:text-sm transition-all shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>
                {(() => {
                  const syncSnap = loadActiveLiveMatchSync();
                  const liveSnap =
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
                  return liveSnap && !(state.processedMatchIds || []).includes(nextFixture.id)
                    ? tx(`試合を再開する (${liveSnap.minute}分)`, `Resume Match (${liveSnap.minute}')`, `Reanudar Partido (${liveSnap.minute}')`)
                    : nextFixture.date === state.currentDate
                      ? tx('試合を開始する (Kickoff)', 'Go to Matchday (Kickoff)', 'Ir al Partido (Inicio)')
                      : tx('試合プレビュー・出場確認', 'Match Preview & Lineup', 'Previa del Partido');
                })()}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : !nextNtFixture ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center text-slate-400 text-sm">
          {tx('現在予定されている直近の公式戦はありません。「次の日へ」または期間スキップで日程を進めてください。', 'No upcoming official match scheduled right now. Advance the calendar to continue.', 'No hay partidos oficiales próximos. Avanza el calendario para continuar.')}
        </div>
      ) : null}

      {/* Next National Team Match Card (Active in both sole & dual mode when scheduled) */}
      {nextNtFixture && activeNt && (() => {
        const homeNt = nextNtFixture.homeNationCode ? state.nationalTeams?.[nextNtFixture.homeNationCode] : undefined;
        const awayNt = nextNtFixture.awayNationCode ? state.nationalTeams?.[nextNtFixture.awayNationCode] : undefined;
        const isNtHome = nextNtFixture.homeNationCode === activeNt.activeNationCode;
        return (
          <div className="bg-slate-900 border border-sky-500/35 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-4 pb-3 border-b border-slate-800">
              <span className="font-semibold text-sky-400 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>INTERNATIONAL MATCH · {localizeComp(nextNtFixture.competitionName)}</span>
              </span>
              <span className="font-mono text-slate-300 tabular-nums">{fmtDate(nextNtFixture.date)}</span>
            </div>

            <div className="grid grid-cols-3 items-center py-2">
              <div className="flex flex-col items-center text-center">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-2xl sm:text-3xl mb-2">
                  {homeNt?.flag || '🏳️'}
                </div>
                <div className={`text-xs sm:text-sm font-bold ${isNtHome ? 'text-sky-300' : 'text-white'}`}>
                  {tr(nextNtFixture.homeClubName || homeNt?.name || 'HOME')}
                </div>
                <span className="text-[11px] text-slate-400 mt-0.5">HOME</span>
              </div>

              <div className="flex flex-col items-center text-center">
                <span className="text-xl font-black text-slate-400 font-display">VS</span>
                {nextNtFixture.date === state.currentDate && (
                  <span className="mt-2 px-2.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40 text-[10px] font-bold">
                    {tx('本日代表戦キックオフ', 'INTL MATCHDAY TODAY', 'PARTIDO INTERNACIONAL HOY')}
                  </span>
                )}
              </div>

              <div className="flex flex-col items-center text-center">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-2xl sm:text-3xl mb-2">
                  {awayNt?.flag || '🏳️'}
                </div>
                <div className={`text-xs sm:text-sm font-bold ${!isNtHome ? 'text-sky-300' : 'text-white'}`}>
                  {tr(nextNtFixture.awayClubName || awayNt?.name || 'AWAY')}
                </div>
                <span className="text-[11px] text-slate-400 mt-0.5">AWAY</span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('national')}
                className="text-xs text-sky-400 hover:text-sky-300 font-semibold cursor-pointer"
              >
                {tx('招集メンバー・代表戦術を確認 →', 'Review Squad Call-Ups & Tactics →', 'Ver Convocatoria y Tácticas →')}
              </button>
              <button
                type="button"
                onClick={() => onOpenMatch(nextNtFixture)}
                className="w-full sm:w-auto px-6 py-2.5 min-h-[40px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{nextNtFixture.date === state.currentDate ? tx('代表戦を開始する (Kickoff)', 'Start International Match', 'Iniciar Partido') : tx('代表戦プレビュー・編成', 'Match Preview & Lineup', 'Previa del Partido')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* Quick Status Bento Grid */}
      {userClub ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Transfer Budget */}
          <div 
            onClick={() => onNavigateTab('transfers')}
            className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 cursor-pointer hover:border-slate-700 transition-colors"
          >
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              <span>{i18n.transferBudget}</span>
            </div>
            <div className="text-lg sm:text-xl font-bold text-white font-mono tabular-nums">
              €{(userClub.transferBudget / 1000000).toFixed(1)}M
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{tx('市場探査・補強交渉へ →', 'Scout & Sign Players →', 'Explorar Mercado →')}</div>
          </div>

          {/* Squad Status */}
          <div 
            onClick={() => onNavigateTab('tactics')}
            className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 cursor-pointer hover:border-slate-700 transition-colors"
          >
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <TrendingUp className="w-3.5 h-3.5 text-blue-400" />
              <span>{tx('スカッド構成', 'Squad Size', 'Plantilla')}</span>
            </div>
            <div className="text-lg sm:text-xl font-bold text-white font-mono tabular-nums">
              {userClub.playerIds.length} {tx('名', 'Players', 'Jugadores')}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{i18n.formation}: {tr(state.tactics.formation)} →</div>
          </div>

          {/* Board Confidence */}
          <div 
            onClick={() => onNavigateTab('club')}
            className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 cursor-pointer hover:border-slate-700 transition-colors"
          >
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <ShieldAlert className="w-3.5 h-3.5 text-purple-400" />
              <span>{i18n.boardConfidence}</span>
            </div>
            <div className="text-lg sm:text-xl font-bold text-emerald-400 font-mono tabular-nums">
              {boardBreakdown.confidence}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{tx('解任リスク', 'Sack Risk', 'Riesgo de Cese')}: {boardBreakdown.confidence >= 50 ? tx('低い', 'Low', 'Bajo') : tx('注意', 'High', 'Alto')}</div>
          </div>

          {/* Transfer Window Status */}
          <div 
            onClick={() => onNavigateTab('transfers')}
            className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 cursor-pointer hover:border-slate-700 transition-colors"
          >
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              <span>{tx('移籍市場状況', 'Transfer Window', 'Mercado')}</span>
            </div>
            <div className="text-sm font-bold text-amber-300 tabular-nums">
              {state.isTransferWindowOpen
                ? tx(`開口中 (残${state.transferWindowClosingDays}日)`, `Open (${state.transferWindowClosingDays}d left)`, `Abierto (${state.transferWindowClosingDays}d)`)
                : tx('閉塞中', 'Closed', 'Cerrado')}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {(() => {
                const m = Number((state.currentDate || '2026-07-01').slice(5, 7)) || 7;
                if (m === 1) return tx('1月31日デッドライン', 'Jan 31 Deadline', 'Cierre: 31 Ene');
                if (m === 7 || m === 8) return tx('8月31日デッドライン', 'Aug 31 Deadline', 'Cierre: 31 Ago');
                if (m >= 2 && m <= 6) return tx('次回：7月1日 夏市場開幕', 'Next: Jul 1 Summer Window', 'Próx: 1 Jul (Verano)');
                return tx('次回：1月1日 冬市場開幕', 'Next: Jan 1 Winter Window', 'Próx: 1 Ene (Invierno)');
              })()}
            </div>
          </div>
        </div>
      ) : activeNt ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div
            onClick={() => onNavigateTab('national')}
            className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 cursor-pointer hover:border-sky-500/40 transition-colors"
          >
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <Globe className="w-3.5 h-3.5 text-sky-400" />
              <span>{tx('FIFAランキング', 'FIFA Ranking', 'Ranking FIFA')}</span>
            </div>
            <div className="text-lg sm:text-xl font-bold text-white font-mono tabular-nums">
              #{activeNtRank || '--'}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{tx('世界順位表を確認 →', 'View World Rankings →', 'Ver Ranking Mundial →')}</div>
          </div>

          <div
            onClick={() => onNavigateTab('national')}
            className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 cursor-pointer hover:border-sky-500/40 transition-colors"
          >
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              <span>{tx('代表招集メンバー', 'National Call-Ups', 'Convocatoria')}</span>
            </div>
            <div className="text-lg sm:text-xl font-bold text-white font-mono tabular-nums">
              {activeNt.calledUpPlayerIds.length} {tx('名', 'Players', 'Jugadores')}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {activeNt.isSquadAnnounced ? tx('公式発表済み', 'Announced', 'Oficial') : tx('発表前（調整可能）', 'Draft (Editable)', 'Borrador')}
            </div>
          </div>

          <div
            onClick={() => onNavigateTab('national')}
            className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 cursor-pointer hover:border-sky-500/40 transition-colors"
          >
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <ShieldAlert className="w-3.5 h-3.5 text-purple-400" />
              <span>{tx('協会信任度', 'FA Confidence', 'Confianza Fed.')}</span>
            </div>
            <div className="text-lg sm:text-xl font-bold text-sky-400 font-mono tabular-nums">
              {activeNt.boardConfidence}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{tx('目標', 'Target', 'Objetivo')}: {tr(activeNt.targetObjective)}</div>
          </div>

          <div
            onClick={() => onNavigateTab('club')}
            className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 cursor-pointer hover:border-sky-500/40 transition-colors"
          >
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              <span>{tx('クラブ監督オファー', 'Club Job Offers', 'Ofertas de Clubes')}</span>
            </div>
            <div className="text-sm font-bold text-white">{tx('代表専念中', 'National Team Only', 'Solo Selección')}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">{tx('新クラブ就任オファーを見る →', 'View Club Offers →', 'Ver Ofertas →')}</div>
          </div>
        </div>
      ) : null}

      {/* Club Vision & Roadmap */}
      {userClub && (() => {
        const vision = state.clubVision || generateClubVisionRoadmap(userClub, state.season);
        const isDiv2 = vision.division === 2 || userClub.division === 2 || userClub.league === 'j2-league';
        return (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400">
                  <Compass className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-bold text-white uppercase tracking-wider">
                      {tx('クラブの未来予想図 (Club Vision & Roadmap)', 'Club Vision & Long-Term Roadmap', 'Visión del Club')}
                    </h3>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      isDiv2 ? 'bg-amber-950 text-amber-300 border border-amber-800' : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    }`}>
                      {isDiv2 ? tx('【2部リーグ所属】昇格・地盤構築プラン', '[Div 2] Promotion & Core Plan', '[2.ª Div] Plan de Ascenso') : tx('【1部リーグ所属】国内・大陸コンペ挑戦プラン', '[Top Flight] Domestic & Continental Plan', '[1.ª Div] Plan Nacional y Continental')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 font-medium">
                    {tx('理事会期待値', 'Board Expectations', 'Expectativa Directiva')}: [{tr(vision.boardPatienceLevel)}] · {tx('補強方針', 'Transfer Policy', 'Política de Fichajes')}: {tr(vision.transferPolicy)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400">{i18n.boardConfidence}:</span>
                <span className={`px-2.5 py-1 rounded-lg font-bold text-xs tabular-nums ${
                  boardBreakdown.confidence >= 70 ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' :
                  boardBreakdown.confidence >= 40 ? 'bg-amber-950 text-amber-300 border border-amber-800' :
                  'bg-rose-950 text-rose-300 border border-rose-800'
                }`}>
                  {boardBreakdown.confidence}% ({tr(boardBreakdown.stage)})
                </span>
              </div>
            </div>

            {/* Philosophy Banner */}
            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/90 text-xs text-slate-300 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-white block mb-0.5">{tx('クラブの指導・育成哲学', 'Club Identity & Philosophy', 'Filosofía del Club')}</span>
                <span>{tr(vision.overviewPhilosophy)}</span>
              </div>
            </div>

            {/* Yearly Roadmap Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { year: 1, title: tx('今季の至上命題 (Year 1)', 'Primary Objective (Year 1)', 'Objetivo Clave (Año 1)'), objective: tr(vision.shortTermObjective), isPrimary: true },
                { year: 2, title: tx('中期プラン (Year 2)', 'Medium-Term Plan (Year 2)', 'Plan a Medio Plazo (Año 2)'), objective: tr(vision.midTermObjective), isPrimary: false },
                { year: 3, title: tx('長期ビジョン (Year 3〜5)', 'Long-Term Vision (Years 3–5)', 'Visión a Largo Plazo (Años 3-5)'), objective: tr(vision.longTermObjective), isPrimary: false }
              ].map(item => (
                <div 
                  key={item.year}
                  className={`p-3.5 rounded-2xl border flex flex-col justify-between transition-all ${
                    item.isPrimary 
                      ? 'bg-slate-950 border-purple-500/50 ring-1 ring-purple-500/20' 
                      : 'bg-slate-950/60 border-slate-800/80'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-800/60">
                      <span className={`text-xs font-bold font-mono px-2 py-0.5 rounded ${
                        item.isPrimary ? 'bg-purple-900/60 text-purple-200' : 'bg-slate-800 text-slate-300'
                      }`}>
                        {item.title}
                      </span>
                    </div>

                    <div className="text-xs text-slate-200 leading-relaxed font-medium">
                      {item.objective}
                    </div>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">{tx('進捗状況', 'Status', 'Estado')}</span>
                    <span className="text-emerald-400 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{item.isPrimary ? tx('進行中', 'In Progress', 'En Curso') : tx('次期フェーズ', 'Upcoming Phase', 'Siguiente Fase')}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Individual Concrete Goals */}
            {vision.goals && vision.goals.length > 0 && (
              <div className="pt-2 border-t border-slate-800/60">
                <span className="text-[11px] font-bold text-slate-400 block mb-2">{tx('【具体的な達成条件・ロードマップ目標】', 'Key Milestones & Board Targets', 'Hitos y Metas Específicas')}</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {vision.goals.map(g => (
                    <div key={g.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-start gap-2">
                      <Target className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>{tr(g.title)}</span>
                          <span className="text-[10px] text-purple-300 font-mono">({tx(`${g.yearTarget}年目`, `Yr ${g.yearTarget}`, `Año ${g.yearTarget}`)})</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{tr(g.description)}</div>
                        <div className="text-[10px] text-emerald-400 font-mono mt-1">{tx('条件', 'Condition', 'Condición')}: {tr(g.targetCondition)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Squad Growth Spotlight Widget */}
      {userClub && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                {tx('選手成長ハイライト (Squad Development Spotlight)', 'Squad Development Spotlight', 'Progreso de Plantilla')}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('tactics')}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 cursor-pointer"
            >
              <span>{tx('戦術ボードで全選手確認', 'View Squad & Tactics', 'Ver Plantilla')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {Object.values(state.players)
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
              .sort((a, b) => (b.seasonDelta - a.seasonDelta) || (b.cumDelta - a.cumDelta))
              .slice(0, 4)
              .map(({ player: p, seasonDelta, cumDelta, showPrevSeason }) => (
                <div 
                  key={p.id}
                  onClick={() => onNavigateTab('tactics')}
                  className="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-3 cursor-pointer hover:border-emerald-500/50 transition-all flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-sky-300">
                      <PositionPictogram position={p.position} className="w-3.5 h-3.5" />
                      <span>{p.position}</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <span 
                        className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                          seasonDelta > 0 
                            ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' 
                            : seasonDelta < 0
                              ? 'bg-rose-950 text-rose-400 border border-rose-800'
                              : 'bg-slate-900 text-slate-400'
                        }`}
                      >
                        {showPrevSeason ? tx('前季', 'Prev', 'Ant') : tx('今季', 'Ssn', 'Tmp')} {seasonDelta > 0 ? `+${seasonDelta.toFixed(1)}` : seasonDelta < 0 ? `${seasonDelta.toFixed(1)}` : '±0.0'}
                      </span>
                      {cumDelta !== seasonDelta && (
                        <span className="text-[10px] font-mono text-slate-400 px-1 py-0.5 rounded bg-slate-900 border border-slate-800">
                          {tx('累計', 'Tot', 'Tot')} {cumDelta > 0 ? `+${cumDelta.toFixed(1)}` : cumDelta.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="my-2">
                    <h4 className="text-sm font-bold text-white truncate">{tr(p.name)}</h4>
                    <p className="text-xs text-slate-400 mt-0.5">{p.age} {tx('歳', 'yrs', 'años')} · POT {p.potential || (p.ovr + 5)}</p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-900 text-xs">
                    <span className="text-slate-400 text-xs">{tx('現在能力', 'Current OVR', 'Media Actual')}</span>
                    <span className="font-mono font-black text-white text-sm">OVR {p.ovr}</span>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Transfer Rumors & Media Interview Overview */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-sky-400" />
            <h3 className="text-base font-bold text-white">
              {tx('移籍の噂・SNS世論・メディア取材', 'Transfer Rumors, Fan SNS & Media', 'Rumores y Prensa')}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {onOpenSmartphone && (
              <button
                type="button"
                onClick={onOpenSmartphone}
                className="min-h-[38px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer transition-colors"
              >
                {tx('スマホSNS反応を見る →', 'Open Fan SNS →', 'Ver Redes →')}
              </button>
            )}
            {onOpenTransferInterview && (() => {
              const pendingList = getPendingTransferInterviews(state);
              const targetReq = pendingList[0];
              return (
                <button
                  type="button"
                  onClick={() => {
                    if (targetReq) {
                      onOpenTransferInterview(targetReq);
                    } else {
                      const next = ensureTransferPolicyInterview(state);
                      const created = getPendingTransferInterviews(next)[0];
                      if (created) onOpenTransferInterview(created, next);
                    }
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>{pendingList.length > 0 ? tx(`記者インタビューに回答 (${pendingList.length}件)`, `Answer Press (${pendingList.length})`, `Responder Prensa (${pendingList.length})`) : tx('補強方針の囲み取材を受ける', 'Give Transfer Briefing', 'Rueda de Fichajes')}</span>
                </button>
              );
            })()}
          </div>
        </div>

        {(state.transferRumors || []).length === 0 ? (
          <p className="text-xs text-slate-400">
            {tx(
              '現在大きな移籍報道はありません。移籍市場でお気に入り登録やオファー、日程進行を行うと、メディア報道やSNS上の反応（10〜30件以上）が展開されます。',
              'No major transfer rumors yet. Shortlist targets, submit bids, or advance days to trigger media coverage and 10–30+ fan SNS reactions.',
              'Sin rumores destacados aún. Añade jugadores a seguimiento, presenta ofertas o avanza días para activar reacciones.'
            )}
          </p>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {(state.transferRumors || []).slice(0, 4).map(rumor => (
              <div key={rumor.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                  <span>
                    {tr(rumor.mediaSource)}
                    {' · '}
                    <strong className={rumor.hasFormalOffer ? 'text-emerald-400' : 'text-amber-300'}>
                      {rumor.hasFormalOffer ? tx('正式オファーあり', 'Formal Bid', 'Oferta Formal') : tx('噂・関心段階', 'Rumor / Interest', 'Rumor / Interés')}
                    </strong>
                    {' · '}
                    <span className="text-slate-200">{tx('信頼度', 'Credibility', 'Fiabilidad')}: {tr(rumor.credibility)}</span>
                  </span>
                  <span className="tabular-nums">{fmtDate(rumor.lastUpdatedDate)}</span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-white">{tr(rumor.headline)}</div>
                <p className="text-xs text-slate-400 leading-relaxed">{tr(rumor.summary)}</p>
                {rumor.managerResponseQuote && (
                  <div className="text-[11px] text-sky-300 pt-0.5">
                    🎤 {tx('監督発言反映済み', 'Manager Quote', 'Declaración')}: {language === 'ja' ? `「${tr(rumor.managerResponseQuote)}」` : `"${tr(rumor.managerResponseQuote)}"`}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Breaking News Feed (Linked to Game Events) */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Newspaper className="w-4 h-4 text-emerald-400" />
            <h3 className="text-base font-bold text-white">{tx('ゲーム連動型 最新ニュース & 移籍速報', 'Breaking News & Transfer Headlines', 'Noticias y Fichajes')}</h3>
          </div>
          <span className="text-xs text-slate-500 font-mono">{state.news.length}</span>
        </div>

        <div className="divide-y divide-slate-800/80">
          {state.news.slice(0, 5).map(item => {
            const headlineText = tr(item.headline);
            const bodyText = tr(item.body);
            const score = item.category === 'match' ? extractScoreFromText(`${headlineText} ${bodyText}`) : null;
            const pos = extractPositionFromText(`${headlineText} ${bodyText}`);
            const isExpanded = !!expandedNewsIds[item.id];
            return (
              <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1 font-mono tabular-nums">
                    <span className="text-slate-300">{fmtDate(item.date)}</span>
                    <span>·</span>
                    <span className="uppercase text-emerald-400 font-semibold">{localizeNewsCat(item.category)}</span>
                    {pos && (
                      <span className="inline-flex items-center gap-1 text-slate-300">
                        <span>·</span>
                        <PositionPictogram position={pos} className="w-3.5 h-3.5" />
                        <span>{pos}</span>
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-white leading-snug">
                    {headlineText}
                  </h4>
                  <p className={`text-xs text-slate-400 mt-1 leading-relaxed ${isExpanded ? '' : 'line-clamp-1'}`}>
                    {bodyText}
                  </p>
                  {bodyText.length > 52 && (
                    <button
                      type="button"
                      onClick={() => setExpandedNewsIds(prev => ({ ...prev, [item.id]: !isExpanded }))}
                      className="mt-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                    >
                      {isExpanded ? tx('閉じる ▲', 'Show less ▲', 'Menos ▲') : tx('詳細を読む ▼', 'Read more ▼', 'Leer más ▼')}
                    </button>
                  )}
                </div>
                {score && (
                  <div className="shrink-0 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-emerald-500/35 text-center font-mono tabular-nums">
                    <span className="text-[9px] text-slate-500 block uppercase">FT</span>
                    <span className="text-sm font-black text-emerald-400 whitespace-nowrap">
                      {score.home} - {score.away}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
};
