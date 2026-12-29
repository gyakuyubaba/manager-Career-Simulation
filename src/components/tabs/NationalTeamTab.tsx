import React, { useState, useMemo } from 'react';
import {
  GameWorldState,
  MatchFixture,
  Player,
  TeamTactics,
  FormationName,
  AutoPlacementMode,
  ConfederationCode,
  NationalTournamentCompetition
} from '../../types/game';
import {
  acceptNationalTeamOffer,
  declineNationalTeamOffer,
  resignNationalTeamManager,
  evaluateNationalTeamOffers,
  togglePlayerInNationalCallUp,
  announceNationalSquad,
  updateNationalTeamTactics,
  answerNationalInterview,
  getCallUpGkWarning,
  getActiveInternationalWindow,
  evaluateNationalCallUpEligibility,
  filterNationalCallUpCandidates,
  generateNationalFriendlyInvitations,
  respondToNationalFriendlyInvitation,
  getNextOrActiveInternationalWindow,
  GranularNationalPositionFilter,
  LeagueRegionFilter,
  NationalCallUpSearchFilters
} from '../../engine/nationalTeamEngine';
import {
  getNextWorldCupYear,
  getWorldCupDrawTargetDate
} from '../../engine/nationalTournamentsEngine';
import {
  FORMATION_TEMPLATES,
  updateTacticsFormation,
  autoArrangeTacticsLineup,
  getPositionFitOvr
} from '../../engine/tacticsEngine';
import { executePlayerReplacement } from '../../engine/dataValidator';
import { formatDateJP } from '../../engine/dateEngine';
import { useI18n } from '../../i18n/LanguageContext';
import { matchesNationSearch } from '../../utils/entitySearch';
import {
  Globe,
  Trophy,
  Users,
  Shield,
  Award,
  Search,
  AlertTriangle,
  Check,
  Sparkles,
  Play,
  ArrowLeftRight,
  MessageSquare,
  Calendar,
  TrendingUp,
  TrendingDown,
  Lock
} from 'lucide-react';

interface Props {
  state: GameWorldState;
  onUpdateState: (nextState: GameWorldState) => void;
  onOpenMatch: (fixture: MatchFixture) => void;
  onSelectPlayer?: (player: Player) => void;
}

type NationalSubTab = 'overview' | 'callup' | 'tactics' | 'tournaments' | 'rankings';

export const NationalTeamTab: React.FC<Props> = ({
  state,
  onUpdateState,
  onOpenMatch,
  onSelectPlayer
}) => {
  const { t, tx, tr, localizeNat, localizeComp, language, localizePlayer } = useI18n();
  const fmtDate = (d: string) => (language === 'ja' ? formatDateJP(d) : d);
  const [subTab, setSubTab] = useState<NationalSubTab>('overview');
  const [statusMessage, setStatusMessage] = useState<{ type: 'info' | 'warn'; text: string } | null>(null);
  const [squadMaxSize, setSquadMaxSize] = useState<23 | 26>(23);
  const [callUpFilters, setCallUpFilters] = useState<NationalCallUpSearchFilters>({
    playerQuery: '',
    clubQuery: '',
    clubId: 'ALL',
    league: 'ALL',
    region: 'ALL',
    agePreset: 'ALL',
    position: 'ALL',
    includeAltPositions: false,
    availability: 'ALL',
    condition: 'ALL',
    sortBy: 'ovr'
  });
  const [inviteTab, setInviteTab] = useState<'active' | 'history'>('active');
  const [rankingConfed, setRankingConfed] = useState<'ALL' | ConfederationCode>('ALL');
  const [rankingSearch, setRankingSearch] = useState('');
  const [autoMode, setAutoMode] = useState<AutoPlacementMode>('balanced');
  const [selectedTacticSwapId, setSelectedTacticSwapId] = useState<string | null>(null);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);

  const nm = state.nationalManager;
  const isActive = nm?.status === 'active';
  const activeNt = isActive ? state.nationalTeams?.[nm.activeNationCode] : undefined;
  const activeRank = isActive
    ? state.fifaRankings?.find(r => r.nationCode === nm.activeNationCode)
    : undefined;
  const activeWindow = getActiveInternationalWindow(state, state.currentDate);
  const targetWindow = getNextOrActiveInternationalWindow(state, state.currentDate);

  const pendingOffers = useMemo(
    () => (state.nationalOffers || []).filter(o => o.status === 'pending'),
    [state.nationalOffers]
  );
  const pendingInterviews = useMemo(
    () => (state.nationalInterviews || []).filter(i => i.status === 'pending'),
    [state.nationalInterviews]
  );
  const friendlyInvitations = useMemo(
    () => state.nationalFriendlyInvitations || [],
    [state.nationalFriendlyInvitations]
  );
  const activeFriendlyInvitations = useMemo(
    () => friendlyInvitations.filter(i => i.status === 'pending' || i.status === 'held'),
    [friendlyInvitations]
  );
  const historyFriendlyInvitations = useMemo(
    () => friendlyInvitations.filter(i => i.status === 'accepted' || i.status === 'declined'),
    [friendlyInvitations]
  );

  const upcomingNtFixtures = useMemo(
    () =>
      (state.nationalFixtures || [])
        .filter(f => f.status === 'upcoming')
        .sort((a, b) => a.date.localeCompare(b.date)),
    [state.nationalFixtures]
  );
  const recentNtFixtures = useMemo(
    () =>
      (state.nationalFixtures || [])
        .filter(f => f.status === 'finished')
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 8),
    [state.nationalFixtures]
  );

  const calledUpIds = nm?.calledUpPlayerIds || [];
  const gkWarning = isActive ? getCallUpGkWarning(calledUpIds, state.players) : null;

  const eligiblePoolPlayers = useMemo(() => {
    if (!activeNt) return [];
    return (activeNt.squadPlayerIds || [])
      .map(id => state.players[id])
      .filter((p): p is Player => Boolean(p))
      .sort((a, b) => b.ovr - a.ovr);
  }, [activeNt, state.players]);

  const poolClubOptions = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number }>();
    eligiblePoolPlayers.forEach(p => {
      const cId = p.clubId || 'free_agent';
      const cName = state.clubs?.[cId]?.name || tx('無所属・フリー', 'Free Agent', 'Agente libre');
      const existing = counts.get(cId);
      if (existing) existing.count += 1;
      else counts.set(cId, { id: cId, name: cName, count: 1 });
    });
    return Array.from(counts.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [eligiblePoolPlayers, state.clubs, language]);

  const filteredPool = useMemo(() => {
    return filterNationalCallUpCandidates(state, eligiblePoolPlayers, callUpFilters);
  }, [state, eligiblePoolPlayers, callUpFilters]);

  const filteredRankings = useMemo(() => {
    return (state.fifaRankings || [])
      .filter(r => {
        if (rankingConfed !== 'ALL' && r.confederation !== rankingConfed) return false;
        if (rankingSearch.trim()) {
          return matchesNationSearch(
            rankingSearch,
            r.nationName,
            r.nationCode,
            localizeNat(r.nationName)
          );
        }
        return true;
      })
      .sort((a, b) => a.rank - b.rank);
  }, [state.fifaRankings, rankingConfed, rankingSearch, language]);

  const tournaments = useMemo<NationalTournamentCompetition[]>(() => {
    const nc = state.nationalCompetitions;
    if (!nc) return [];
    return [
      ...Object.values(nc.worldCups || {}),
      ...Object.values(nc.continentalCups || {}),
      ...Object.values(nc.qualifiers || {})
    ];
  }, [state.nationalCompetitions]);
  const nextWcYear = getNextWorldCupYear(state.currentDate);
  const nextWcDrawDate = getWorldCupDrawTargetDate(nextWcYear);
  const selectedTournament: NationalTournamentCompetition | undefined =
    tournaments.find(t => t.id === selectedTournamentId) ||
    tournaments.find(t => t.type === 'world_cup') ||
    tournaments[0];

  const showToast = (type: 'info' | 'warn', text: string) => {
    setStatusMessage({ type, text });
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleAcceptOffer = (offerId: string, mode: 'sole' | 'dual') => {
    const res = acceptNationalTeamOffer(state, offerId, mode);
    if (!res.success) {
      showToast('warn', tr(res.message));
      return;
    }
    onUpdateState(res.state);
    showToast('info', tr(res.message));
  };

  const handleCheckOffers = () => {
    const next = evaluateNationalTeamOffers(state, { forceCheck: true, ignoreThrottle: true });
    onUpdateState(next);
    const added = (next.nationalOffers || []).length - (state.nationalOffers || []).length;
    if (added > 0) {
      showToast('info', tx(`${added}件の代表監督就任オファーが届きました。`, `Received ${added} national team managerial offer(s).`, `Has recibido ${added} oferta(s) de selección.`));
    } else if ((next.nationalOffers || []).length > 0) {
      showToast('info', tx('現在受信中のオファーをご確認ください。', 'Please review your pending national team offers.', 'Revisa tus ofertas pendientes de selección.'));
    } else {
      showToast(
        'warn',
        tx(
          'まだ代表監督オファーは届いていません。クラブでの上位フィニッシュやタイトル獲得など監督実績を積むことで強豪国・各国協会から打診が届きます。',
          'No national team offers yet. Build your reputation with strong league finishes and trophies to attract international approaches.',
          'Aún no hay ofertas de selección. Mejora tu reputación ganando títulos para recibir propuestas.'
        )
      );
    }
  };

  const renderNationFlagAndName = (nationCode: string) => {
    const rec = state.fifaRankings?.find(r => r.nationCode === nationCode);
    const nt = state.nationalTeams?.[nationCode];
    const name = rec?.nationName || nt?.name || nationCode;
    return `${rec?.flag || nt?.flag || ''} ${localizeNat(name)}`.trim();
  };

  return (
    <div className="space-y-4">
      {/* Top Header & Mode Summary */}
      <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[#0b0f17] border border-white/[0.08] flex items-center justify-center text-2xl shrink-0">
            {isActive ? nm.flag : <Globe className="w-6 h-6 text-sky-400" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                {isActive
                  ? `${localizeNat(nm.nationName)}${tx('代表チーム', ' National Team', ' Selección')}`
                  : tx('代表監督キャリア・国際サッカー', 'National Team Career & International Football', 'Carrera Internacional y Selecciones')}
              </h2>
              {isActive && (
                <span className="text-xs font-semibold text-sky-300 whitespace-nowrap">
                  · {nm.mode === 'dual' ? tx('クラブ兼任モード', 'Dual Role (Club + NT)', 'Doble Cargo') : tx('代表専念モード', 'National Team Only', 'Solo Selección')}
                </span>
              )}
              {activeWindow && (
                <span className="text-xs font-semibold text-emerald-300 whitespace-nowrap">
                  · {tx('国際Aマッチ期間中', 'Intl Window Open', 'Fecha FIFA')}: {tr(activeWindow.label)}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {isActive
                ? `${tx('FIFAランク', 'FIFA Rank', 'Ranking FIFA')} #${activeRank?.rank ?? '—'} · ${nm.confederation} · ${tx('協会信任度', 'FA Trust', 'Confianza')} ${nm.boardConfidence}% · ${tx(`招集 ${calledUpIds.length}名`, `Squad ${calledUpIds.length}`, `Convocados ${calledUpIds.length}`)}`
                : tx(
                    '実績に応じた代表監督オファーの受諾（クラブ兼任 / 代表専念）、115ヶ国FIFAランキング、ワールドカップ・大陸選手権を統括します。',
                    'Manage international offers (Dual or Sole role), 115-nation FIFA World Rankings, World Cup, and Continental Championships.',
                    'Gestiona ofertas internacionales, el Ranking FIFA de 115 países, el Mundial y torneos continentales.'
                  )}
            </p>
          </div>
        </div>

        {/* Subtab Switcher */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {(
            [
              { id: 'overview', label: tx('概要・オファー', 'Overview & Offers', 'Resumen'), badge: pendingOffers.length + pendingInterviews.length + activeFriendlyInvitations.length },
              { id: 'callup', label: tx('代表招集', 'Squad Call-Up', 'Convocatoria') },
              { id: 'tactics', label: tx('代表戦術', 'NT Tactics', 'Táctica') },
              { id: 'tournaments', label: tx('W杯・国際大会', 'World Cup & Cups', 'Torneos') },
              { id: 'rankings', label: tx('FIFAランク(115)', 'FIFA Rankings (115)', 'Ranking FIFA') }
            ] as { id: NationalSubTab; label: string; badge?: number }[]
          ).map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer ${
                subTab === tab.id
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-[#0b0f17] text-slate-300 hover:text-white border border-white/[0.08]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 text-[10px] font-mono font-black tabular-nums">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Transient Status Toast */}
      {statusMessage && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            statusMessage.type === 'warn'
              ? 'bg-amber-950/70 border-amber-500/40 text-amber-200'
              : 'bg-blue-950/50 border-blue-500/40 text-emerald-200'
          }`}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-white cursor-pointer px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* SUBTAB 1: OVERVIEW / OFFERS / INTERVIEWS */}
      {subTab === 'overview' && (
        <div className="space-y-4">
          {isActive ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Active National Record */}
              <div className="lg:col-span-2 bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>{nm.flag} {localizeNat(nm.nationName)}{tx('代表 監督レポート', ' National Team Report', ' - Informe del Seleccionador')}</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {tx('就任日:', 'Appointed:', 'Nombramiento:')} {fmtDate(nm.appointedDate)} · {tx('指揮形態:', 'Role:', 'Cargo:')} {nm.mode === 'dual' ? tx('クラブ監督との兼任', 'Dual Role (Club + NT)', 'Doble Cargo') : tx('代表専任監督', 'National Team Only', 'Solo Selección')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = resignNationalTeamManager(state);
                      onUpdateState(next);
                      showToast('info', tx(`${nm.nationName}代表監督を退任しました。`, `Resigned as ${localizeNat(nm.nationName)} manager.`, `Dimitiste como seleccionador de ${localizeNat(nm.nationName)}.`));
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-500/40 text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    {tx('代表監督を退任する', 'Resign NT Post', 'Dimitir')}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08]">
                    <div className="text-[11px] text-slate-400">{tx('FIFAランク', 'FIFA Rank', 'Ranking FIFA')}</div>
                    <div className="text-xl font-mono font-black text-sky-400 tabular-nums mt-0.5">
                      #{activeRank?.rank ?? '—'}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                      {activeRank ? `${activeRank.points.toFixed(1)} pt` : ''}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08]">
                    <div className="text-[11px] text-slate-400">{tx('通算戦績', 'Record', 'Balance')}</div>
                    <div className="text-xl font-mono font-black text-white tabular-nums mt-0.5">
                      {nm.wins}{tx('勝', 'W', 'G')} {nm.draws}{tx('分', 'D', 'E')} {nm.losses}{tx('敗', 'L', 'P')}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                      {tx(`得点 ${nm.goalsFor} / 失点 ${nm.goalsAgainst}`, `GF ${nm.goalsFor} / GA ${nm.goalsAgainst}`, `GF ${nm.goalsFor} / GC ${nm.goalsAgainst}`)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08]">
                    <div className="text-[11px] text-slate-400">{tx('協会信任度', 'FA Trust', 'Confianza')}</div>
                    <div className="text-xl font-mono font-black text-emerald-400 tabular-nums mt-0.5">
                      {nm.boardConfidence}%
                    </div>
                    <div className="text-[11px] text-slate-400">{tx('安定評価', 'Board Rating', 'Evaluación')}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08]">
                    <div className="text-[11px] text-slate-400">{tx('招集状況', 'Call-Up Status', 'Convocatoria')}</div>
                    <div className="text-xl font-mono font-black text-white tabular-nums mt-0.5">
                      {calledUpIds.length}{tx('名', '', '')}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {nm.isSquadAnnounced ? tx('公式発表済み', 'Announced', 'Oficial') : tx('未発表（調整可）', 'Draft (Editable)', 'Borrador')}
                    </div>
                  </div>
                </div>

                {/* Next Match Quick Launch */}
                {upcomingNtFixtures.length > 0 && (
                  <div className="p-4 rounded-xl bg-[#0b0f17] border border-sky-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-bold text-sky-300">{tx('次回の代表戦', 'Next International Match', 'Próximo Partido')}</div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        {renderNationFlagAndName(upcomingNtFixtures[0].homeNationCode || '')} vs{' '}
                        {renderNationFlagAndName(upcomingNtFixtures[0].awayNationCode || '')}
                      </div>
                      <div className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                        {upcomingNtFixtures[0].date} · {localizeComp(upcomingNtFixtures[0].competitionName || '')}
                      </div>
                    </div>
                    {upcomingNtFixtures[0].date <= state.currentDate ? (
                      <button
                        type="button"
                        onClick={() => onOpenMatch(upcomingNtFixtures[0])}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>{tx('代表戦を指揮する', 'Manage Match', 'Dirigir Partido')}</span>
                      </button>
                    ) : (
                      <span className="px-3 py-1.5 rounded-lg bg-[#121926] border border-white/[0.08] text-xs font-mono text-slate-300 tabular-nums whitespace-nowrap">
                        {tx('開催まで日程進行してください', 'Advance date to matchday', 'Avanza al día del partido')}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Representative Achievements & Trophies */}
              <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2 border-b border-white/[0.08] pb-2.5">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span>{tx('代表タイトル・主要大会成績', 'Honours & Tournament History', 'Palmarés Internacional')}</span>
                </h3>
                {(nm.trophies || []).length === 0 ? (
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {tx('まだ代表での主要大会タイトルはありません。ワールドカップおよび大陸選手権での頂点を目指しましょう。', 'No major international trophies yet. Aim for World Cup and Continental glory!', 'Aún no hay títulos internacionales. ¡Ve a por el Mundial y la copa continental!')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {nm.trophies.map((titleName, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-[#0b0f17] border border-amber-500/30 text-xs">
                        <div className="font-bold text-amber-300">{tr(titleName)}</div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {localizeNat(nm.nationName)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {((nm.worldCupHistory || []).length > 0 || (nm.continentalHistory || []).length > 0) && (
                  <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-400">{tx('主要大会成績', 'Major Tournaments', 'Grandes Torneos')}</div>
                    {nm.worldCupHistory.slice(0, 3).map((hist, idx) => (
                      <div key={`wc_${idx}`} className="text-xs flex items-center justify-between text-slate-300 font-mono tabular-nums">
                        <span className="font-sans">{tx('W杯', 'World Cup', 'Mundial')} {hist.year} ({tr(hist.finish)})</span>
                        <span>{hist.record}</span>
                      </div>
                    ))}
                    {nm.continentalHistory.slice(0, 3).map((hist, idx) => (
                      <div key={`cc_${idx}`} className="text-xs flex items-center justify-between text-slate-300 font-mono tabular-nums">
                        <span className="font-sans">{localizeComp(hist.tournamentName)} ({hist.year})</span>
                        <span>{tr(hist.finish)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white">{tx('代表監督オファーについて', 'National Team Job Offers', 'Ofertas de Selección Nacional')}</h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {tx(
                      '代表監督のオファーは開始直後には無条件で届きません。クラブでの勝利実績・上位順位・タイトル獲得や監督評価の上昇に応じて、選手データが揃った各国協会から正式オファーが到着します。',
                      'National team offers are earned through club results, league finishes, trophies, and manager reputation. Top federations will approach you as your career progresses.',
                      'Las ofertas de selecciones llegan según tus logros, clasificación y reputación como entrenador.'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCheckOffers}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {tx('現在の評価でオファー照会', 'Check Available Offers', 'Buscar Ofertas')}
                </button>
              </div>
            </div>
          )}

          {/* Opponent Country Friendly Match Invitations (対戦国申し込み) */}
          {isActive && (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Globe className="w-4 h-4 text-emerald-400" />
                    <span>
                      {tx(
                        `対戦国申し込み（国際親善試合オファー: ${activeFriendlyInvitations.length}件）`,
                        `Opponent Match Requests (Friendlies: ${activeFriendlyInvitations.length})`,
                        `Solicitudes de Amistosos (${activeFriendlyInvitations.length})`
                      )}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {tx(
                      '国際Aマッチ期間の空き日程に対する各国協会からの親善試合申し込みを受諾・保留・辞退できます（公式大会日程は上書きされません）。',
                      'Accept, hold, or decline friendly match requests from opponent FAs for open FIFA window slots (official tournament fixtures are protected).',
                      'Acepta, pospón o rechaza invitaciones de amistosos para fechas FIFA libres (torneos oficiales protegidos).'
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-1 bg-[#0b0f17] p-1 rounded-xl border border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setInviteTab('active')}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                        inviteTab === 'active' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tx(`受付・保留 (${activeFriendlyInvitations.length})`, `Active (${activeFriendlyInvitations.length})`, `Activas (${activeFriendlyInvitations.length})`)}
                    </button>
                    <button
                      type="button"
                      onClick={() => setInviteTab('history')}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                        inviteTab === 'history' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tx(`履歴 (${historyFriendlyInvitations.length})`, `History (${historyFriendlyInvitations.length})`, `Historial (${historyFriendlyInvitations.length})`)}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = generateNationalFriendlyInvitations(state, { forceGenerate: true });
                      onUpdateState(next);
                      const diff = (next.nationalFriendlyInvitations || []).length - (state.nationalFriendlyInvitations || []).length;
                      showToast(
                        'info',
                        diff > 0
                          ? tx(`新たに${diff}件の対戦申し込みが届きました。`, `Received ${diff} new friendly invitation(s).`, `Se recibieron ${diff} nueva(s) solicitud(es).`)
                          : tx('現在募集可能な期間の申し込みはすべて届いています。', 'All available open window requests are already listed.', 'Ya tienes todas las solicitudes disponibles.')
                      );
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/[0.10] text-xs font-bold text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    {tx('新規申し込み照会', 'Check Requests', 'Buscar Rivales')}
                  </button>
                </div>
              </div>

              {(() => {
                const list = inviteTab === 'active' ? activeFriendlyInvitations : historyFriendlyInvitations;
                if (list.length === 0) {
                  return (
                    <div className="p-4 rounded-xl bg-[#0b0f17] border border-white/[0.08] text-xs text-slate-400">
                      {inviteTab === 'active'
                        ? tx('現在届いている親善試合の対戦申し込みはありません。「新規申し込み照会」または日程進行で他国からオファーが届きます。', 'No pending friendly invitations right now. Advance days or check for new requests.', 'No hay solicitudes de amistosos pendientes por ahora.')
                        : tx('対応済みの親善試合申し込み履歴はまだありません。', 'No responded friendly invitations yet.', 'Aún no hay historial de solicitudes.')}
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {list.map(inv => {
                      const statusText =
                        inv.status === 'held'
                          ? tx('保留中', 'On Hold', 'En espera')
                          : inv.status === 'accepted'
                            ? tx('受諾確定', 'Accepted', 'Aceptado')
                            : inv.status === 'declined'
                              ? tx('辞退済み', 'Declined', 'Rechazado')
                              : tx('未回答', 'Pending', 'Pendiente');
                      return (
                        <div key={inv.id} className="p-4 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate">
                                {inv.requestingFlag} {localizeNat(inv.requestingNationName)}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                                {fmtDate(inv.proposedDate)} · FIFA #{inv.opponentFifaRank} · {inv.confederation}
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-bold shrink-0 ${
                                inv.status === 'accepted'
                                  ? 'text-emerald-400'
                                  : inv.status === 'held'
                                    ? 'text-amber-300'
                                    : inv.status === 'declined'
                                      ? 'text-slate-500'
                                      : 'text-sky-300'
                              }`}
                            >
                              {statusText}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-300">
                            {inv.hostType === 'home' ? tx('ホーム開催', 'Home', 'Local') : tx('アウェイ遠征', 'Away', 'Visitante')} · {tr(inv.hostCity)} · {tx('国際親善試合', 'Friendly', 'Amistoso')} · {tr(inv.reasonSummary)}
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">{tr(inv.message)}</p>
                          {(inv.status === 'pending' || inv.status === 'held') && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const res = respondToNationalFriendlyInvitation(state, inv.id, 'accepted');
                                  if (!res.success) {
                                    showToast('warn', tr(res.message));
                                    return;
                                  }
                                  onUpdateState(res.state);
                                  showToast('info', tr(res.message));
                                }}
                                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
                              >
                                {tx('受諾して試合を組む', 'Accept & Schedule', 'Aceptar')}
                              </button>
                              {inv.status !== 'held' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const res = respondToNationalFriendlyInvitation(state, inv.id, 'held');
                                    onUpdateState(res.state);
                                    showToast('info', tr(res.message));
                                  }}
                                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-950/60 hover:bg-amber-900/70 text-amber-200 border border-amber-500/40 text-xs font-bold whitespace-nowrap cursor-pointer"
                                >
                                  {tx('保留', 'Hold', 'Posponer')}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  const res = respondToNationalFriendlyInvitation(state, inv.id, 'declined');
                                  onUpdateState(res.state);
                                  showToast('info', tr(res.message));
                                }}
                                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold whitespace-nowrap cursor-pointer"
                              >
                                {tx('辞退', 'Decline', 'Rechazar')}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Pending National Team Offers */}
          {pendingOffers.length > 0 && (
            <div className="bg-[#121926] border border-sky-500/40 rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
                <h3 className="text-sm font-bold text-white">{tx(`届いている代表監督オファー (${pendingOffers.length}件)`, `Incoming National Team Offers (${pendingOffers.length})`, `Ofertas Recibidas (${pendingOffers.length})`)}</h3>
                <span className="text-[11px] text-sky-300 font-semibold">{tx('クラブ兼任 / 代表専念を選択可能', 'Choose Dual Role or Sole Post', 'Elige Doble Cargo o Exclusiva')}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pendingOffers.map(offer => (
                  <div key={offer.id} className="p-4 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">
                          {offer.flag} {localizeNat(offer.nationName)}{tx('代表', ' NT', '')}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                          {tx('FIFAランク', 'FIFA Rank', 'Ranking')} #{offer.fifaRank} · {offer.confederation} · {tx(`契約 ${offer.contractYears}年`, `${offer.contractYears}y Contract`, `Contrato ${offer.contractYears}a`)}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-[10px] font-bold text-sky-300 whitespace-nowrap">
                        {tx('公式オファー', 'Official Offer', 'Oferta Oficial')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{tr(offer.offerReason)}</p>
                    <div className="text-[11px] text-emerald-300 font-semibold">{tx('目標:', 'Target:', 'Objetivo:')} {tr(offer.targetObjective)}</div>
                    <div className="flex flex-wrap items-center gap-2 pt-1 relative z-10">
                      {state.userClubId && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAcceptOffer(offer.id, 'dual');
                          }}
                          className="min-h-[40px] px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
                        >
                          {tx('クラブ兼任で就任', 'Accept (Dual Role)', 'Aceptar (Doble Cargo)')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAcceptOffer(offer.id, 'sole');
                        }}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold whitespace-nowrap cursor-pointer"
                      >
                        {tx('代表専念で就任', 'Accept (NT Only)', 'Aceptar (Solo Selección)')}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateState(declineNationalTeamOffer(state, offer.id));
                          showToast('info', tx(`${offer.nationName}代表からのオファーを辞退しました。`, `Declined offer from ${localizeNat(offer.nationName)}.`, `Rechazaste la oferta de ${localizeNat(offer.nationName)}.`));
                        }}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        {tx('辞退', 'Decline', 'Rechazar')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pending National Team Interviews */}
          {pendingInterviews.length > 0 && (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2.5">
                <MessageSquare className="w-4 h-4 text-sky-400" />
                <h3 className="text-sm font-bold text-white">{tx(`代表公式メディア会見 (${pendingInterviews.length}件)`, `Official NT Press Conferences (${pendingInterviews.length})`, `Ruedas de Prensa (${pendingInterviews.length})`)}</h3>
              </div>
              <div className="space-y-4">
                {pendingInterviews.map(interview => (
                  <div key={interview.id} className="p-4 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-sky-300">
                        {localizeNat(state.nationalTeams?.[interview.nationCode]?.name || interview.nationCode)} {tx('代表 記者会見', 'Press Conference', 'Rueda de Prensa')}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">{interview.date}</span>
                    </div>
                    <p className="text-sm font-bold text-white">{tr(interview.question)}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {interview.choices.map(choice => (
                        <button
                          key={choice.id}
                          type="button"
                          onClick={() => {
                            onUpdateState(answerNationalInterview(state, interview.id, choice.id));
                            showToast('info', tx('代表会見への回答がメディアに報道されました。', 'Your press conference response has been published.', 'Tu respuesta ha sido publicada en prensa.'));
                          }}
                          className="p-3 rounded-xl bg-[#121926] hover:bg-slate-800 border border-white/[0.08] hover:border-sky-500/40 text-left space-y-1 cursor-pointer transition-colors"
                        >
                          <div className="text-xs font-bold text-sky-300">{tr(choice.label)}</div>
                          <div className="text-[11px] text-slate-300 leading-snug">{tr(choice.quote)}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: NATIONAL SQUAD CALL-UP (23/26 + LOCK + GK WARNING) */}
      {subTab === 'callup' && (
        <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          {!isActive || !activeNt ? (
            <div className="text-center py-8 text-xs text-slate-400">
              {tx('代表監督に就任すると、国籍選手プールからの代表メンバー招集（23〜26名）を行えます。', 'Take charge of a national team to select your 23-26 man international squad.', 'Asume el cargo de una selección para convocar a 23-26 jugadores.')}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                    <Users className="w-4 h-4 text-sky-400" />
                    <span>{activeNt.flag} {localizeNat(activeNt.name)} {tx('代表 メンバー招集', 'Squad Selection', 'Convocatoria')}</span>
                    {nm.isSquadAnnounced && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold text-amber-300 flex items-center gap-1 whitespace-nowrap">
                        <Lock className="w-3 h-3" /> {tx('公式発表済み', 'Squad Locked', 'Lista Oficial')}
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {nm.isSquadAnnounced
                      ? tx('公式メンバー発表後は負傷・引退選手の代替入替のみ変更できます。', 'After announcement, only injured or retired players can be replaced.', 'Tras el anuncio oficial, solo puedes sustituir lesionados o retirados.')
                      : tx(`国際大会・代表活動に向けて招集するメンバー（最大${squadMaxSize}名）を選考してください。`, `Select up to ${squadMaxSize} players for the upcoming international window.`, `Selecciona hasta ${squadMaxSize} jugadores para la convocatoria.`)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 bg-[#0b0f17] p-1 rounded-xl border border-white/[0.08]">
                    {([23, 26] as const).map(cap => (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => setSquadMaxSize(cap)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold whitespace-nowrap cursor-pointer ${
                          squadMaxSize === cap ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {tx(`${cap}名枠`, `${cap} Players`, `${cap} Jug.`)}
                      </button>
                    ))}
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-[#0b0f17] border border-white/[0.08] text-xs font-mono font-bold text-white tabular-nums whitespace-nowrap">
                    {tx('招集:', 'Selected:', 'Convocados:')} {calledUpIds.length} / {squadMaxSize}
                  </span>
                  {!nm.isSquadAnnounced && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = announceNationalSquad(state, squadMaxSize, activeWindow?.id);
                        if (!res.success) {
                          showToast('warn', tr(res.message));
                          return;
                        }
                        onUpdateState(res.state);
                        showToast(res.gkWarning ? 'warn' : 'info', tr(res.message));
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
                    >
                      {tx('招集メンバーを公式発表', 'Announce Official Squad', 'Anunciar Convocatoria')}
                    </button>
                  )}
                </div>
              </div>

              {gkWarning && (
                <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{tr(gkWarning)}</span>
                </div>
              )}

              {/* Multi-Filter Call-Up Search Controls */}
              <div className="p-3.5 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={callUpFilters.playerQuery || ''}
                      onChange={e => setCallUpFilters(f => ({ ...f, playerQuery: e.target.value }))}
                      placeholder={tx('選手名 (日/英/西)...', 'Player name (JA/EN/ES)...', 'Nombre jugador...')}
                      className="w-full min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <input
                    type="text"
                    value={callUpFilters.clubQuery || ''}
                    onChange={e => setCallUpFilters(f => ({ ...f, clubQuery: e.target.value }))}
                    placeholder={tx('所属クラブ名検索...', 'Club name...', 'Buscar club...')}
                    className="w-full min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                  />
                  <select
                    value={callUpFilters.clubId || 'ALL'}
                    onChange={e => setCallUpFilters(f => ({ ...f, clubId: e.target.value }))}
                    className="w-full min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-white cursor-pointer"
                  >
                    <option value="ALL">{tx('所属クラブ: すべて', 'Club: All', 'Club: Todos')}</option>
                    {poolClubOptions.map(co => (
                      <option key={co.id} value={co.id}>
                        {co.name} ({co.count})
                      </option>
                    ))}
                  </select>
                  <select
                    value={callUpFilters.league || 'ALL'}
                    onChange={e => setCallUpFilters(f => ({ ...f, league: e.target.value }))}
                    className="w-full min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-white cursor-pointer"
                  >
                    <option value="ALL">{tx('所属リーグ: すべて', 'League: All', 'Liga: Todas')}</option>
                    <option value="j1-league">{tx('J1リーグ', 'J1 League', 'J1 League')}</option>
                    <option value="j2-league">{tx('J2リーグ', 'J2 League', 'J2 League')}</option>
                    <option value="j3-league">{tx('J3リーグ', 'J3 League', 'J3 League')}</option>
                    <option value="premier-league">{tx('プレミアリーグ', 'Premier League', 'Premier League')}</option>
                    <option value="championship">{tx('チャンピオンシップ', 'Championship', 'Championship')}</option>
                    <option value="laliga">{tx('ラ・リーガ', 'La Liga', 'LaLiga')}</option>
                    <option value="segunda-division">{tx('セグンダ', 'Segunda División', 'Segunda')}</option>
                    <option value="serie-a">{tx('セリエA', 'Serie A', 'Serie A')}</option>
                    <option value="serie-b">{tx('セリエB', 'Serie B', 'Serie B')}</option>
                    <option value="bundesliga">{tx('ブンデスリーガ', 'Bundesliga', 'Bundesliga')}</option>
                    <option value="2-bundesliga">{tx('2.ブンデスリーガ', '2. Bundesliga', '2. Bundesliga')}</option>
                    <option value="ligue-1">{tx('リーグ・アン', 'Ligue 1', 'Ligue 1')}</option>
                    <option value="ligue-2">{tx('リーグ・ドゥ', 'Ligue 2', 'Ligue 2')}</option>
                    <option value="eredivisie">{tx('エールディヴィジ', 'Eredivisie', 'Eredivisie')}</option>
                    <option value="primeira-liga">{tx('リーガ・ポルトガル', 'Primeira Liga', 'Primeira Liga')}</option>
                    <option value="super-lig">{tx('スュペル・リグ', 'Süper Lig', 'Süper Lig')}</option>
                    <option value="pro-league">{tx('ベルギー・プロ', 'Pro League', 'Pro League')}</option>
                    <option value="free_agent">{tx('無所属', 'Free Agent', 'Sin club')}</option>
                  </select>
                  <select
                    value={callUpFilters.region || 'ALL'}
                    onChange={e => setCallUpFilters(f => ({ ...f, region: e.target.value as LeagueRegionFilter }))}
                    className="w-full min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-white cursor-pointer"
                  >
                    <option value="ALL">{tx('地域区分: すべて', 'Region: All', 'Región: Todas')}</option>
                    <option value="j_league">{tx('Jリーグ所属', 'J.League Only', 'Solo J.League')}</option>
                    <option value="non_j_league">{tx('Jリーグ以外', 'Outside J.League', 'Fuera de J.League')}</option>
                    <option value="europe">{tx('欧州所属', 'Europe', 'Europa')}</option>
                    <option value="asia">{tx('アジア所属', 'Asia', 'Asia')}</option>
                    <option value="south_america">{tx('南米所属', 'South America', 'Sudamérica')}</option>
                    <option value="north_america">{tx('北米所属', 'North America', 'Norteamérica')}</option>
                    <option value="other">{tx('その他の地域', 'Other Regions', 'Otras regiones')}</option>
                  </select>
                </div>

                {/* Row 2: Age, Availability, OVR/POT/Condition/Stamina, Sort */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                  <select
                    value={callUpFilters.agePreset || 'ALL'}
                    onChange={e =>
                      setCallUpFilters(f => ({
                        ...f,
                        agePreset: e.target.value as NationalCallUpSearchFilters['agePreset'],
                        minAge: undefined,
                        maxAge: undefined
                      }))
                    }
                    className="min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-white cursor-pointer"
                  >
                    <option value="ALL">{tx('年齢帯: 全て', 'Age: All', 'Edad: Todas')}</option>
                    <option value="u20">{tx('10代', 'Teens (<20)', 'Sub-20')}</option>
                    <option value="20_24">{tx('20〜24歳', '20-24 yrs', '20-24 años')}</option>
                    <option value="25_29">{tx('25〜29歳', '25-29 yrs', '25-29 años')}</option>
                    <option value="30_plus">{tx('30代以上', '30+ yrs', '30+ años')}</option>
                  </select>
                  <input
                    type="number"
                    min={15}
                    max={45}
                    value={callUpFilters.minAge ?? ''}
                    onChange={e =>
                      setCallUpFilters(f => ({
                        ...f,
                        agePreset: 'custom',
                        minAge: e.target.value ? Number(e.target.value) : undefined
                      }))
                    }
                    placeholder={tx('最小年齢', 'Min Age', 'Edad mín.')}
                    className="min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-white placeholder-slate-500 font-mono tabular-nums"
                  />
                  <input
                    type="number"
                    min={15}
                    max={45}
                    value={callUpFilters.maxAge ?? ''}
                    onChange={e =>
                      setCallUpFilters(f => ({
                        ...f,
                        agePreset: 'custom',
                        maxAge: e.target.value ? Number(e.target.value) : undefined
                      }))
                    }
                    placeholder={tx('最大年齢', 'Max Age', 'Edad máx.')}
                    className="min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-white placeholder-slate-500 font-mono tabular-nums"
                  />
                  <select
                    value={callUpFilters.availability || 'ALL'}
                    onChange={e =>
                      setCallUpFilters(f => ({
                        ...f,
                        availability: e.target.value as NationalCallUpSearchFilters['availability']
                      }))
                    }
                    className="min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-white cursor-pointer"
                  >
                    <option value="ALL">{tx('状態: すべて', 'Status: All', 'Estado: Todos')}</option>
                    <option value="callable">{tx('招集可能のみ', 'Callable Only', 'Disponibles')}</option>
                    <option value="injured">{tx('負傷中', 'Injured', 'Lesionados')}</option>
                    <option value="suspended">{tx('出場停止中', 'Suspended', 'Sancionados')}</option>
                    <option value="club_unavailable">{tx('クラブ事情', 'Club Hold', 'Club')}</option>
                  </select>
                  <input
                    type="number"
                    min={40}
                    max={99}
                    value={callUpFilters.minOvr ?? ''}
                    onChange={e => setCallUpFilters(f => ({ ...f, minOvr: e.target.value ? Number(e.target.value) : undefined }))}
                    placeholder={tx('最低OVR', 'Min OVR', 'OVR mín.')}
                    className="min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-white placeholder-slate-500 font-mono tabular-nums"
                  />
                  <input
                    type="number"
                    min={40}
                    max={99}
                    value={callUpFilters.minPotential ?? ''}
                    onChange={e => setCallUpFilters(f => ({ ...f, minPotential: e.target.value ? Number(e.target.value) : undefined }))}
                    placeholder={tx('最低POT', 'Min POT', 'POT mín.')}
                    className="min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-white placeholder-slate-500 font-mono tabular-nums"
                  />
                  <select
                    value={callUpFilters.condition || 'ALL'}
                    onChange={e => setCallUpFilters(f => ({ ...f, condition: e.target.value as NationalCallUpSearchFilters['condition'] }))}
                    className="min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-white cursor-pointer"
                  >
                    <option value="ALL">{tx('調子: 全て', 'Form: All', 'Forma: Todas')}</option>
                    <option value="絶好調">{tx('絶好調', 'Peak Form', 'Óptima')}</option>
                    <option value="好調">{tx('好調', 'Good Form', 'Buena')}</option>
                    <option value="普通">{tx('普通', 'Normal', 'Normal')}</option>
                    <option value="不調">{tx('不調', 'Poor Form', 'Baja')}</option>
                    <option value="絶不調">{tx('絶不調', 'Terrible Form', 'Pésima')}</option>
                  </select>
                  <select
                    value={callUpFilters.sortBy || 'ovr'}
                    onChange={e => setCallUpFilters(f => ({ ...f, sortBy: e.target.value as NationalCallUpSearchFilters['sortBy'] }))}
                    className="min-h-[40px] bg-[#121926] border border-white/[0.08] rounded-xl px-2.5 py-2 text-xs text-white cursor-pointer"
                  >
                    <option value="ovr">{tx('並替: OVR順', 'Sort: OVR', 'Orden: OVR')}</option>
                    <option value="potential">{tx('並替: 潜在能力', 'Sort: Potential', 'Orden: Potencial')}</option>
                    <option value="age">{tx('並替: 年齢昇順', 'Sort: Age', 'Orden: Edad')}</option>
                    <option value="club">{tx('並替: 所属クラブ', 'Sort: Club', 'Orden: Club')}</option>
                    <option value="caps">{tx('並替: 代表出場数', 'Sort: Caps', 'Orden: Int.')}</option>
                  </select>
                </div>

                {/* Row 3: Granular Positions + Alt Position Toggle + Count & Reset */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.07]">
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      ['ALL', 'GK', 'CB', 'RSB', 'LSB', 'DMF', 'CMF', 'OMF', 'RMF', 'LMF', 'RWG', 'LWG', 'ST', 'CF'] as GranularNationalPositionFilter[]
                    ).map(pos => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => setCallUpFilters(f => ({ ...f, position: pos }))}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold whitespace-nowrap cursor-pointer ${
                          (callUpFilters.position || 'ALL') === pos
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-[#121926] text-slate-400 hover:text-white border border-white/[0.08]'
                        }`}
                      >
                        {pos === 'ALL' ? tx('全POS', 'ALL', 'TODO') : pos}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(callUpFilters.includeAltPositions)}
                        onChange={e => setCallUpFilters(f => ({ ...f, includeAltPositions: e.target.checked }))}
                        className="accent-sky-500 cursor-pointer"
                      />
                      <span>{tx('サブ適性含む', 'Alt Pos', 'Pos. Alt.')}</span>
                    </label>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {tx(`一致 ${filteredPool.length} / ${eligiblePoolPlayers.length}名`, `Showing ${filteredPool.length} / ${eligiblePoolPlayers.length}`, `${filteredPool.length} / ${eligiblePoolPlayers.length}`)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCallUpFilters({
                          playerQuery: '',
                          clubQuery: '',
                          clubId: 'ALL',
                          league: 'ALL',
                          region: 'ALL',
                          agePreset: 'ALL',
                          minAge: undefined,
                          maxAge: undefined,
                          position: 'ALL',
                          includeAltPositions: false,
                          availability: 'ALL',
                          minOvr: undefined,
                          minPotential: undefined,
                          condition: 'ALL',
                          minStamina: undefined,
                          sortBy: 'ovr'
                        })
                      }
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold whitespace-nowrap cursor-pointer"
                    >
                      {tx('条件リセット', 'Reset Filters', 'Limpiar')}
                    </button>
                  </div>
                </div>
              </div>

              {/* Player Pool Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
                {filteredPool.map(p => {
                  const isCalled = calledUpIds.includes(p.id);
                  const elig = evaluateNationalCallUpEligibility(state, p, targetWindow);
                  const clubName = state.clubs[p.clubId]?.name || tx('無所属', 'Free Agent', 'Libre');
                  const blocked = !elig.canCallUp;

                  return (
                    <div
                      key={p.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        isCalled
                          ? 'bg-sky-950/30 border-sky-500/40'
                          : blocked
                            ? 'bg-[#0e1420]/65 border-white/[0.07] opacity-85'
                            : 'bg-[#0b0f17] border-white/[0.08]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-[11px] text-cyan-300 w-9 shrink-0">
                            {p.position}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSelectPlayer?.(p)}
                            className="font-bold text-white text-xs sm:text-sm truncate hover:underline cursor-pointer text-left"
                          >
                            {localizePlayer(p.name)}
                          </button>
                          {elig.status === 'injured' && (
                            <span className="text-[11px] font-bold text-rose-400 shrink-0">
                              · {tx('負傷中', 'Injured', 'Lesionado')}{elig.returnDate ? ` (${elig.returnDate})` : ''}
                            </span>
                          )}
                          {elig.status === 'suspended' && (
                            <span className="text-[11px] font-bold text-rose-400 shrink-0">
                              · {tx('出場停止', 'Suspended', 'Sancionado')}
                            </span>
                          )}
                          {elig.status === 'club_unavailable' && (
                            <span className="text-[11px] font-bold text-amber-400 shrink-0">
                              · {tx('クラブ事情', 'Club Hold', 'Club')}
                            </span>
                          )}
                          {elig.status === 'conditional_return' && (
                            <span className="text-[11px] font-bold text-amber-300 shrink-0">
                              · {tx('復帰見込可', 'Fit by Window', 'Apto p/ fecha')}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate font-mono tabular-nums">
                          {clubName} · {tx(`${p.age}歳`, `${p.age}y`, `${p.age}a`)} · OVR {p.ovr} / POT {p.potential} · {tx(`代表 ${p.nationalCaps || 0}試 ${p.nationalGoals || 0}G`, `${p.nationalCaps || 0}C/${p.nationalGoals || 0}G`, `${p.nationalCaps || 0}P/${p.nationalGoals || 0}G`)}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={blocked && !isCalled}
                        title={elig.reason ? tr(elig.reason) : undefined}
                        onClick={() => {
                          const res = togglePlayerInNationalCallUp(state, p.id, squadMaxSize);
                          if (res.error) {
                            showToast('warn', tr(res.error));
                            return;
                          }
                          onUpdateState(res.state);
                        }}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                          isCalled
                            ? blocked
                              ? 'bg-rose-900/70 text-rose-100 hover:bg-rose-800 border border-rose-500/50 cursor-pointer'
                              : 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
                            : blocked
                              ? 'bg-[#121926] text-slate-500 border border-white/[0.08] cursor-not-allowed'
                              : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-white/[0.10] cursor-pointer'
                        }`}
                      >
                        {isCalled
                          ? blocked
                            ? tx('外す (不可)', 'Drop (Unavail)', 'Quitar')
                            : tx('招集済み ✓', 'Called Up ✓', 'Convocado ✓')
                          : blocked
                            ? tx('招集不可', 'Blocked', 'No disp.')
                            : tx('招集する', 'Call Up', 'Convocar')}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* SUBTAB 3: NATIONAL TEAM TACTICS */}
      {subTab === 'tactics' && (
        <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          {!isActive || !nm || !nm.tactics ? (
            <div className="text-center py-8 text-xs text-slate-400">
              {tx(
                '代表監督に就任すると、代表チームのフォーメーションと基本戦術を編成できます。',
                'Once appointed as national team manager, you can configure the formation and core tactics.',
                'Al asumir como seleccionador, podrás configurar la formación y tácticas del equipo.'
              )}
            </div>
          ) : (
            (() => {
              const ntTactics = nm.tactics;
              const calledSet = new Set(calledUpIds);
              const commitNtTactics = (nextTac: TeamTactics, msg: string) => {
                onUpdateState(updateNationalTeamTactics(state, nextTac));
                showToast('info', msg);
              };

              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <Shield className="w-4 h-4 text-sky-400" />
                        <span>
                          {localizeNat(nm.nationName)} {tx('代表 戦術・スタメン設定', 'NT Tactics & Starting XI', 'Táctica y XI Titular')}
                        </span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {tx(
                          `招集メンバー（${calledUpIds.length}名）の中から先発11名とベンチ・戦術指示を設定します。`,
                          `Select the Starting XI, bench, and tactical instructions from the ${calledUpIds.length}-man squad.`,
                          `Elige el XI titular, banquillo e instrucciones tácticas de los ${calledUpIds.length} convocados.`
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={ntTactics.formation}
                        onChange={e => {
                          const next = updateTacticsFormation(ntTactics, e.target.value as FormationName, state.players);
                          setSelectedTacticSwapId(null);
                          commitNtTactics(
                            next,
                            tx(
                              `代表フォーメーションを ${e.target.value} に変更しました。`,
                              `Changed NT formation to ${tr(e.target.value)}.`,
                              `Formación de la selección cambiada a ${tr(e.target.value)}.`
                            )
                          );
                        }}
                        className="min-h-[40px] bg-slate-800 border border-sky-500/40 rounded-xl px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        {(Object.keys(FORMATION_TEMPLATES) as FormationName[]).map(f => (
                          <option key={f} value={f}>{tr(f)}</option>
                        ))}
                      </select>

                      <select
                        value={autoMode}
                        onChange={e => setAutoMode(e.target.value as AutoPlacementMode)}
                        className="min-h-[40px] bg-[#0b0f17] border border-white/[0.10] rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
                      >
                        <option value="balanced">{tx('バランス重視', 'Balanced', 'Equilibrado')}</option>
                        <option value="overall">{tx('総合能力重視', 'Best OVR', 'Mejor OVR')}</option>
                        <option value="tactical">{tx('戦術適性重視', 'Tactical Fit', 'Ajuste táctico')}</option>
                        <option value="condition">{tx('コンディション重視', 'Condition', 'Estado físico')}</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          const arranged = autoArrangeTacticsLineup(
                            ntTactics,
                            calledUpIds,
                            state.players,
                            autoMode,
                            { currentDate: state.currentDate, competition: 'world_cup' }
                          );
                          setSelectedTacticSwapId(null);
                          commitNtTactics(
                            arranged,
                            tx(
                              '招集メンバーから代表スタメンを自動最適配置しました。',
                              'Auto-arranged the optimal NT Starting XI from the called-up squad.',
                              'Alineación titular óptima generada automáticamente.'
                            )
                          );
                        }}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{tx('自動配置', 'Auto-Pick', 'Auto-elegir')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Tactical Instructions */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      {
                        key: 'attackingStyle' as const,
                        label: tx('攻撃スタイル', 'Attacking Style', 'Estilo ofensivo'),
                        options: [
                          { value: 'ポゼッション・パス', label: tx('ポゼッション・パス', 'Possession Passing', 'Posesión y toque') },
                          { value: 'サイドアタック', label: tx('サイドアタック', 'Wing Play', 'Juego por bandas') },
                          { value: 'ダイレクト・カウンター', label: tx('ダイレクト・カウンター', 'Direct Counter', 'Contraataque directo') },
                          { value: '縦に速い攻撃', label: tx('縦に速い攻撃', 'Fast Vertical Attack', 'Ataque vertical rápido') }
                        ]
                      },
                      {
                        key: 'defensiveStyle' as const,
                        label: tx('守備スタイル', 'Defensive Style', 'Estilo defensivo'),
                        options: [
                          { value: 'ハイプレス', label: tx('ハイプレス', 'High Press', 'Presión alta') },
                          { value: 'ミドルブロック', label: tx('ミドルブロック', 'Mid Block', 'Bloque medio') },
                          { value: '堅守・撤退守備', label: tx('堅守・撤退守備', 'Low Block Defense', 'Bloque bajo sólido') }
                        ]
                      },
                      {
                        key: 'pressIntensity' as const,
                        label: tx('プレス強度', 'Press Intensity', 'Intensidad de presión'),
                        options: [
                          { value: '非常に激しい', label: tx('非常に激しい', 'Very Intense', 'Muy intensa') },
                          { value: '標準的', label: tx('標準的', 'Standard', 'Estándar') },
                          { value: 'セーブ（省エネ）', label: tx('セーブ（省エネ）', 'Conserve Energy', 'Ahorro de energía') }
                        ]
                      },
                      {
                        key: 'defensiveLine' as const,
                        label: tx('DFライン', 'Defensive Line', 'Línea defensiva'),
                        options: [
                          { value: 'ハイライン', label: tx('ハイライン', 'High Line', 'Línea alta') },
                          { value: '標準', label: tx('標準', 'Standard', 'Estándar') },
                          { value: 'リトリート（低め）', label: tx('リトリート（低め）', 'Deep Line', 'Línea retrasada') }
                        ]
                      }
                    ].map(item => (
                      <div key={item.key} className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-400 block">{item.label}</label>
                        <select
                          value={(ntTactics.instructions?.[item.key] as string) || item.options[0].value}
                          onChange={e => {
                            const next: TeamTactics = {
                              ...ntTactics,
                              instructions: { ...ntTactics.instructions, [item.key]: e.target.value }
                            };
                            const chosenLabel = item.options.find(o => o.value === e.target.value)?.label || tr(e.target.value);
                            commitNtTactics(
                              next,
                              tx(
                                `${item.label}を「${chosenLabel}」に更新しました。`,
                                `Updated ${item.label} to "${chosenLabel}".`,
                                `${item.label} actualizado a "${chosenLabel}".`
                              )
                            );
                          }}
                          className="w-full bg-[#121926] border border-white/[0.10] rounded-lg px-2 py-1.5 text-xs text-white cursor-pointer"
                        >
                          {item.options.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  {selectedTacticSwapId && (
                    <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between gap-2">
                      <span>
                        <ArrowLeftRight className="w-3.5 h-3.5 inline mr-1.5" />
                        {tx(
                          `入れ替え先選手を選択してください（現在選択中: ${state.players[selectedTacticSwapId]?.name ? localizePlayer(state.players[selectedTacticSwapId].name) : ''}）`,
                          `Select a player to swap with (Selected: ${state.players[selectedTacticSwapId]?.name ? localizePlayer(state.players[selectedTacticSwapId].name) : ''})`,
                          `Elige un jugador para intercambiar (Seleccionado: ${state.players[selectedTacticSwapId]?.name ? localizePlayer(state.players[selectedTacticSwapId].name) : ''})`
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedTacticSwapId(null)}
                        className="font-bold hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        {tx('解除', 'Clear', 'Cancelar')}
                      </button>
                    </div>
                  )}

                  {/* Starters & Bench Two-Column */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-2">
                      <div className="text-xs font-bold text-emerald-400 border-b border-white/[0.08] pb-2">
                        {tx('先発メンバー XI（タップで入替）', 'Starting XI (Tap to swap)', 'XI Titular (Toca para cambiar)')}
                      </div>
                      <div className="space-y-1.5">
                        {ntTactics.lineup.starters.map((slot, idx) => {
                          const p = state.players[slot.playerId];
                          if (!p) return null;
                          const fit = getPositionFitOvr(p, slot.position);
                          const isSelected = selectedTacticSwapId === p.id;
                          return (
                            <button
                              key={p.id || idx}
                              type="button"
                              onClick={() => {
                                if (!selectedTacticSwapId) {
                                  setSelectedTacticSwapId(p.id);
                                } else if (selectedTacticSwapId === p.id) {
                                  setSelectedTacticSwapId(null);
                                } else {
                                  const res = executePlayerReplacement(
                                    ntTactics,
                                    state.players,
                                    `nt_${nm.activeNationCode}`,
                                    selectedTacticSwapId,
                                    p.id,
                                    'world_cup',
                                    { isNationalMatch: true, eligiblePoolIds: calledSet }
                                  );
                                  setSelectedTacticSwapId(null);
                                  if (!res.success) {
                                    showToast('warn', tr(res.message || '入替できませんでした。'));
                                    return;
                                  }
                                  commitNtTactics(
                                    res.newTactics,
                                    tx('代表スターティングメンバーを入れ替えました。', 'Updated NT Starting XI.', 'XI titular de la selección actualizado.')
                                  );
                                }
                              }}
                              className={`w-full p-2.5 rounded-lg border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-amber-950/40 border-amber-400'
                                  : 'bg-[#121926] border-white/[0.08] hover:border-slate-600'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-[11px] font-bold text-sky-400 w-8 shrink-0">{slot.position}</span>
                                <span className="text-xs font-bold text-white truncate">{localizePlayer(p.name)}</span>
                              </div>
                              <div className="flex items-center gap-2 font-mono text-xs tabular-nums shrink-0">
                                <span className="text-slate-400 text-[10px]">{tx('適性', 'Fit', 'Aj.')} {fit.fitGrade}</span>
                                <span className="font-bold text-emerald-400">{p.ovr}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-2">
                      <div className="text-xs font-bold text-slate-300 border-b border-white/[0.08] pb-2">
                        {tx('ベンチ・招集控えメンバー（タップでスタメンと入替）', 'Bench & Reserves (Tap to swap)', 'Banquillo y reservas (Toca para cambiar)')}
                      </div>
                      <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
                        {calledUpIds
                          .filter(id => !ntTactics.lineup.starters.some(s => s.playerId === id))
                          .map(id => state.players[id])
                          .filter((p): p is Player => Boolean(p))
                          .map(p => {
                            const isSelected = selectedTacticSwapId === p.id;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  if (!selectedTacticSwapId) {
                                    setSelectedTacticSwapId(p.id);
                                  } else if (selectedTacticSwapId === p.id) {
                                    setSelectedTacticSwapId(null);
                                  } else {
                                    const res = executePlayerReplacement(
                                      ntTactics,
                                      state.players,
                                      `nt_${nm.activeNationCode}`,
                                      selectedTacticSwapId,
                                      p.id,
                                      'world_cup',
                                      { isNationalMatch: true, eligiblePoolIds: calledSet }
                                    );
                                    setSelectedTacticSwapId(null);
                                    if (!res.success) {
                                      showToast('warn', tr(res.message || '入替できませんでした。'));
                                      return;
                                    }
                                    commitNtTactics(
                                      res.newTactics,
                                      tx('代表メンバー配置を更新しました。', 'Updated NT lineup.', 'Alineación nacional actualizada.')
                                    );
                                  }
                                }}
                                className={`w-full p-2.5 rounded-lg border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-amber-950/40 border-amber-400'
                                    : 'bg-[#121926] border-white/[0.08] hover:border-slate-600'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono text-[11px] font-bold text-slate-400 w-8 shrink-0">{p.position}</span>
                                  <span className="text-xs font-bold text-slate-200 truncate">{localizePlayer(p.name)}</span>
                                </div>
                                <span className="font-mono text-xs font-bold text-slate-300 tabular-nums shrink-0">{p.ovr}</span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  </div>
                </>
              );
            })()
          )}
        </div>
      )}

      {/* SUBTAB 4: WORLD CUP (4-YEAR CYCLE + 7-MONTH DRAW), CONTINENTAL CUPS & FIXTURES */}
      {subTab === 'tournaments' && (
        <div className="space-y-4">
          {/* Cycle Overview & Selector */}
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-400" />
                  <span>{tx('国際大会スケジュール（4年周期ワールドカップ・大陸選手権）', 'International Tournaments (4-Year World Cup & Continental Cups)', 'Torneos Internacionales (Mundial y Copas Continentales)')}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {tx(
                    `次回FIFAワールドカップ ${nextWcYear}年大会 · 本大会組み合わせ抽選予定日: ${nextWcDrawDate}（約7ヶ月前）`,
                    `Next FIFA World Cup ${nextWcYear} · Official Draw Date: ${nextWcDrawDate} (~7 months prior)`,
                    `Próximo Mundial FIFA ${nextWcYear} · Sorteo oficial: ${nextWcDrawDate} (~7 meses antes)`
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tournaments.map(tItem => (
                  <button
                    key={tItem.id}
                    type="button"
                    onClick={() => setSelectedTournamentId(tItem.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      selectedTournament?.id === tItem.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0b0f17] text-slate-300 border border-white/[0.08] hover:text-white'
                    }`}
                  >
                    {localizeComp(tItem.name)}
                  </button>
                ))}
              </div>
            </div>

            {selectedTournament && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08]">
                    <div className="text-slate-400">{tx('大会ステータス', 'Status', 'Estado')}</div>
                    <div className="font-bold text-white mt-0.5">
                      {selectedTournament.status === 'upcoming'
                        ? tx('開催待機（抽選前）', 'Upcoming (Pre-Draw)', 'Próximo (Pre-sorteo)')
                        : selectedTournament.status === 'draw_completed'
                          ? tx('組み合わせ抽選完了', 'Draw Completed', 'Sorteo completado')
                          : selectedTournament.status === 'group_stage'
                            ? tx('グループステージ進行中', 'Group Stage', 'Fase de grupos')
                            : selectedTournament.status === 'knockout'
                              ? tx('決勝トーナメント', 'Knockout Stage', 'Eliminatorias')
                              : selectedTournament.status === 'completed'
                                ? tx('大会終了', 'Completed', 'Finalizado')
                                : tx('予選進行中', 'Qualifiers', 'Clasificatorias')}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08]">
                    <div className="text-slate-400">{tx('開催期間', 'Dates', 'Fechas')}</div>
                    <div className="font-mono font-bold text-emerald-400 tabular-nums mt-0.5">
                      {fmtDate(selectedTournament.startDate)} - {fmtDate(selectedTournament.endDate)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08]">
                    <div className="text-slate-400">{tx('参加国数', 'Participants', 'Participantes')}</div>
                    <div className="font-mono font-bold text-white tabular-nums mt-0.5">
                      {tx(`${selectedTournament.participantNationCodes.length}ヶ国`, `${selectedTournament.participantNationCodes.length} Nations`, `${selectedTournament.participantNationCodes.length} Selecciones`)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08]">
                    <div className="text-slate-400">{tx('優勝国', 'Champion', 'Campeón')}</div>
                    <div className="font-bold text-amber-300 mt-0.5">
                      {selectedTournament.championNationCode
                        ? renderNationFlagAndName(selectedTournament.championNationCode)
                        : tx('未決定', 'TBD', 'Por definir')}
                    </div>
                  </div>
                </div>

                {/* Draw Pots (7-month pre-tournament draw) */}
                {selectedTournament.drawState?.completed && selectedTournament.drawState.pots.length > 0 && (
                  <div className="p-4 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-300">
                        {tx(
                          `組み合わせ抽選ポット編成（抽選実施日: ${fmtDate(selectedTournament.drawState.drawDate)}）`,
                          `Draw Pots (Draw Date: ${fmtDate(selectedTournament.drawState.drawDate)})`,
                          `Bombos del sorteo (Fecha: ${fmtDate(selectedTournament.drawState.drawDate)})`
                        )}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {tx('同一大陸連盟制約適用済み', 'Confederation separation rules applied', 'Regla de separación por confederación aplicada')}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {selectedTournament.drawState.pots.map(pot => (
                        <div key={pot.potNumber} className="p-2.5 rounded-lg bg-[#121926] border border-white/[0.08] space-y-1">
                          <div className="text-[11px] font-bold text-sky-300 border-b border-white/[0.08] pb-1">
                            POT {pot.potNumber} ({tx(`${pot.nationCodes.length}ヶ国`, `${pot.nationCodes.length} Nations`, `${pot.nationCodes.length} países`)})
                          </div>
                          <div className="text-[11px] text-slate-300 space-y-0.5 max-h-32 overflow-y-auto">
                            {pot.nationCodes.map(code => (
                              <div key={code} className={code === nm?.activeNationCode ? 'text-emerald-400 font-bold' : ''}>
                                {renderNationFlagAndName(code)}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Groups & Standings */}
                {(selectedTournament.groups || []).length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {(selectedTournament.groups || []).map(grp => (
                      <div key={grp.groupName} className="p-3.5 rounded-xl bg-[#0b0f17] border border-white/[0.08] space-y-2">
                        <div className="text-xs font-bold text-white border-b border-white/[0.08] pb-1.5">
                          GROUP {grp.groupName}
                        </div>
                        <div className="space-y-1 text-[11px] font-mono tabular-nums">
                          {(grp.standings || []).map((row, idx) => {
                            const isUserNation = row.nationCode === nm?.activeNationCode;
                            const gd = row.goalDiff ?? 0;
                            return (
                              <div
                                key={row.nationCode}
                                className={`flex items-center justify-between gap-2 px-1.5 py-1 rounded ${
                                  isUserNation ? 'bg-sky-500/20 text-sky-200 font-bold' : 'text-slate-300'
                                }`}
                              >
                                <span className="font-sans truncate">
                                  {idx + 1}. {renderNationFlagAndName(row.nationCode)}
                                </span>
                                <span className="shrink-0">
                                  {row.played ?? 0}{tx('試', 'P', 'PJ')} {row.points ?? 0}pt ({gd >= 0 ? `+${gd}` : gd})
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#0b0f17] border border-white/[0.08] text-xs text-slate-400">
                    {tx(
                      'この大会のグループ分けはまだ抽選前です。大会開始約7ヶ月前の公式抽選日まで日程を進めると、ポット分けと全グループ組み合わせが確定します。',
                      'Groups for this tournament have not been drawn yet. Advance to the official draw (~7 months before kick-off) to reveal the pots and groups.',
                      'Los grupos aún no se han sorteado. Avanza hasta el sorteo oficial (~7 meses antes del torneo) para ver bombos y grupos.'
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* User National Team Fixtures */}
          {isActive && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-white border-b border-white/[0.08] pb-2">
                  {tx(
                    `今後の代表戦スケジュール (${upcomingNtFixtures.length}試合)`,
                    `Upcoming NT Fixtures (${upcomingNtFixtures.length})`,
                    `Próximos partidos (${upcomingNtFixtures.length})`
                  )}
                </h3>
                {upcomingNtFixtures.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    {tx('現在予定されている今後の代表戦はありません。', 'No upcoming international fixtures scheduled.', 'No hay partidos internacionales programados.')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {upcomingNtFixtures.slice(0, 6).map(fx => (
                      <div key={fx.id} className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {renderNationFlagAndName(fx.homeNationCode || '')} vs {renderNationFlagAndName(fx.awayNationCode || '')}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                            {fmtDate(fx.date)} · {localizeComp(fx.competitionName)}
                          </div>
                        </div>
                        {fx.date <= state.currentDate && (
                          <button
                            type="button"
                            onClick={() => onOpenMatch(fx)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
                          >
                            {tx('試合開始', 'Kick Off', 'Iniciar')}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-white border-b border-white/[0.08] pb-2">
                  {tx(
                    `直近の代表戦結果 (${recentNtFixtures.length}試合)`,
                    `Recent NT Results (${recentNtFixtures.length})`,
                    `Resultados recientes (${recentNtFixtures.length})`
                  )}
                </h3>
                {recentNtFixtures.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    {tx('まだ代表戦の試合結果はありません。', 'No national team match results yet.', 'Aún no hay resultados de la selección.')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recentNtFixtures.map(fx => (
                      <div key={fx.id} className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">
                            {renderNationFlagAndName(fx.homeNationCode || '')}{' '}
                            <span className="font-mono text-emerald-400 tabular-nums">
                              {fx.homeScore ?? 0} - {fx.awayScore ?? 0}
                            </span>{' '}
                            {renderNationFlagAndName(fx.awayNationCode || '')}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                            {fmtDate(fx.date)} · {localizeComp(fx.competitionName)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 5: 115-NATION FIFA WORLD RANKINGS */}
      {subTab === 'rankings' && (
        <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-sky-400" />
                <span>{t.ntWorldRankingsTitle} ({state.fifaRankings?.length || 115})</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {t.ntWindowUpdateNote}
              </p>
            </div>
            <div className="relative sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={rankingSearch}
                onChange={e => setRankingSearch(e.target.value)}
                placeholder={tx('国名・コード検索...', 'Search country or code...', 'Buscar país...')}
                className="w-full bg-[#0b0f17] border border-white/[0.08] rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(['ALL', 'UEFA', 'AFC', 'CONMEBOL', 'CAF', 'CONCACAF', 'OFC'] as const).map(conf => (
              <button
                key={conf}
                type="button"
                onClick={() => setRankingConfed(conf)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                  rankingConfed === conf
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-[#0b0f17] text-slate-300 border border-white/[0.08] hover:text-white'
                }`}
              >
                {conf === 'ALL' ? tx('全連盟', 'All Confederations', 'Todas') : conf}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto max-h-[560px] overflow-y-auto border border-white/[0.08] rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0b0f17] text-slate-400 border-b border-white/[0.08] sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">{t.ntColRank}</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">{t.ntColPrevRank}</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">{t.ntColDelta}</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">{t.ntColCountry}</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">{t.ntColConfed}</th>
                  <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">{t.ntColPoints}</th>
                  <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">{t.ntColPrevPoints}</th>
                  <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">{t.ntColPointDelta}</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">{t.ntColStatus}</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">{t.ntColWindowRecord}</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">{t.ntColLastUpdated}</th>
                  <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">{t.ntColPoolStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredRankings.map(row => {
                  const ntRec = state.nationalTeams?.[row.nationCode];
                  const isPoolComplete = ntRec?.poolStatus === 'complete';
                  const isManaged = nm?.status === 'active' && nm.activeNationCode === row.nationCode;
                  const ptDelta = row.pointDelta ?? 0;
                  const isProvisional = row.rankingStatus === 'provisional';
                  const prevPts = row.previousPoints ?? row.points;

                  return (
                    <tr key={row.nationCode} className={isManaged ? 'bg-sky-950/30' : 'hover:bg-[#0e1420]/65'}>
                      <td className="py-2 px-3 font-mono font-black text-white tabular-nums">#{row.rank}</td>
                      <td className="py-2 px-3 font-mono text-slate-400 tabular-nums">#{row.previousRank ?? row.rank}</td>
                      <td className="py-2 px-3 font-mono tabular-nums">
                        {row.rankDelta > 0 ? (
                          <span className="text-emerald-400 flex items-center gap-0.5">
                            <TrendingUp className="w-3 h-3" />+{row.rankDelta}
                          </span>
                        ) : row.rankDelta < 0 ? (
                          <span className="text-rose-400 flex items-center gap-0.5">
                            <TrendingDown className="w-3 h-3" />{row.rankDelta}
                          </span>
                        ) : (
                          <span className="text-slate-500">±0</span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-bold text-white whitespace-nowrap">
                        <span>{row.flag} {localizeNat(row.nationName)}</span>
                        {isManaged && (
                          <span className="ml-2 text-[10px] font-black text-sky-400">
                            · {tx('指揮中', 'Managed', 'Dirigido')}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-400">{row.confederation}</td>
                      <td className="py-2 px-3 font-mono font-bold text-emerald-400 text-right tabular-nums">
                        {row.points.toFixed(1)}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-400 text-right tabular-nums">
                        {prevPts.toFixed(1)}
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-right tabular-nums whitespace-nowrap">
                        {ptDelta > 0.05 ? (
                          <span className="text-emerald-400">+{ptDelta.toFixed(1)}</span>
                        ) : ptDelta < -0.05 ? (
                          <span className="text-rose-400">{ptDelta.toFixed(1)}</span>
                        ) : (
                          <span className="text-slate-500">±0.0</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-[11px] font-bold whitespace-nowrap">
                        <span className={isProvisional ? 'text-amber-300' : 'text-emerald-300'}>
                          {isProvisional ? t.ntStatusProvisional : t.ntStatusOfficial}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                        {(() => {
                          if (isProvisional && row.lastMatchResultSummary) {
                            return row.lastMatchResultSummary;
                          }
                          const rec = row.lastWindowRecord as unknown;
                          if (typeof rec === 'string' && rec.trim().length > 0) return rec;
                          if (rec && typeof rec === 'object') {
                            const r = rec as { wins?: number; draws?: number; losses?: number; matches?: number };
                            if ((r.matches ?? 0) > 0) {
                              return `${r.wins ?? 0}W-${r.draws ?? 0}D-${r.losses ?? 0}L`;
                            }
                          }
                          return row.lastMatchResultSummary || (row.recentForm || []).slice(-5).join(' ') || '—';
                        })()}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                        {row.lastUpdatedDate || '—'}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap text-[11px] font-bold">
                        {isPoolComplete ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <Check className="w-3 h-3" />
                            {tx(`指揮可能 (${ntRec?.squadPlayerIds.length || 0}名)`, `Playable (${ntRec?.squadPlayerIds.length || 0})`, `Disponible (${ntRec?.squadPlayerIds.length || 0})`)}
                          </span>
                        ) : (
                          <span className="text-slate-500">
                            {tx('データ不足', 'Unavailable', 'No disp.')}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
