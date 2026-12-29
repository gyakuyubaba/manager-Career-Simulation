import React, { useMemo, useState, useEffect } from 'react';
import { GameWorldState, LeagueBestXiSnapshot, LeagueKey, SeasonSummaryAwardPlayer, SeasonSummaryData } from '../types/game';
import { Trophy, X, Crown } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { BestXiPitchView } from './common/BestXiPitchView';
import { ALL_BEST_XI_LEAGUES } from '../engine/bestXiBuilder';

interface Props {
  summary: SeasonSummaryData;
  state?: GameWorldState;
  onClose: () => void;
}

const formatMillions = (val: number): string => {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}€${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}€${Math.round(abs / 1_000)}K`;
  return `${sign}€${Math.round(abs)}`;
};

export const SeasonSummaryModal: React.FC<Props> = ({ summary: initialSummary, state, onClose }) => {
  const { tx, tr, language, localizePlayer } = useI18n();

  // Build ordered list of all archived seasons (newest first), keeping dismissed + new-club summaries distinct
  const seasonOptions = useMemo(() => {
    const entries: Array<{ key: string; summary: SeasonSummaryData; isDismissed: boolean; label: string }> = [];
    const seenKeys = new Set<string>();
    if (state?.seasonSummaries) {
      Object.entries(state.seasonSummaries).forEach(([key, s]) => {
        if (!s || !s.season) return;
        const isDismissed = key.includes('_dismissed_');
        const label = isDismissed
          ? `${s.season} · ${tr(s.userClubName)} (${tx('解任時', 'Dismissed', 'Despedido')})`
          : `${s.season} · ${tr(s.userClubName)}`;
        entries.push({ key, summary: s, isDismissed, label });
        seenKeys.add(key);
      });
    }
    const initialKey =
      entries.find(e => e.summary === initialSummary)?.key ||
      entries.find(e => e.summary.season === initialSummary.season && e.summary.userClubId === initialSummary.userClubId)?.key ||
      initialSummary.season;
    if (initialSummary?.season && !seenKeys.has(initialKey)) {
      entries.push({
        key: initialKey,
        summary: initialSummary,
        isDismissed: initialKey.includes('_dismissed_'),
        label: `${initialSummary.season} · ${tr(initialSummary.userClubName)}`
      });
    }
    return entries.sort((a, b) => {
      const seasonCmp = b.summary.season.localeCompare(a.summary.season);
      if (seasonCmp !== 0) return seasonCmp;
      return Number(a.isDismissed) - Number(b.isDismissed);
    });
  }, [state?.seasonSummaries, initialSummary, tr, tx]);

  const initialOptionKey = useMemo(() => {
    return (
      seasonOptions.find(e => e.summary === initialSummary)?.key ||
      seasonOptions.find(e => e.summary.season === initialSummary.season && e.summary.userClubId === initialSummary.userClubId)?.key ||
      seasonOptions[0]?.key ||
      initialSummary.season
    );
  }, [seasonOptions, initialSummary]);

  const [selectedSeasonId, setSelectedSeasonId] = useState<string>(initialOptionKey);
  const [selectedLeagueKey, setSelectedLeagueKey] = useState<LeagueKey>(initialSummary.leagueKey);

  useEffect(() => {
    setSelectedSeasonId(initialOptionKey);
    setSelectedLeagueKey(initialSummary.leagueKey);
  }, [initialOptionKey, initialSummary.leagueKey]);

  const summary = useMemo(
    () => seasonOptions.find(e => e.key === selectedSeasonId)?.summary || initialSummary,
    [seasonOptions, selectedSeasonId, initialSummary]
  );

  // Frozen Best XI snapshot for selected season x league (never mutated retroactively)
  const activeBestXiSnapshot = useMemo<LeagueBestXiSnapshot | null>(() => {
    const archivedMap = summary.leagueBestXiByLeague;
    if (archivedMap && archivedMap[selectedLeagueKey] && archivedMap[selectedLeagueKey].players.length > 0) {
      return archivedMap[selectedLeagueKey];
    }
    // Graceful legacy fallback only for the summary's own league when older saves predate multi-league snapshots
    if (selectedLeagueKey === summary.leagueKey && summary.leagueBestXi && summary.leagueBestXi.length > 0) {
      const mvpId = summary.leagueMvp?.playerId || summary.leagueBestXi.find(p => p.isMvp)?.playerId || summary.leagueBestXi[0]?.playerId;
      return {
        leagueKey: summary.leagueKey,
        leagueName: summary.leagueName,
        formation: summary.leagueBestXiFormation || '4-3-3',
        criteria: tx('シーズン保存データ（各ポジション1名・重複なし）', 'Archived season Best XI (1 player per slot)', 'Once ideal guardado (1 jugador por puesto)'),
        mvpPlayerId: mvpId,
        players: summary.leagueBestXi.map((p, idx) => ({
          ...p,
          isMvp: p.isMvp ?? (mvpId ? p.playerId === mvpId : idx === 0)
        }))
      };
    }
    return null;
  }, [summary, selectedLeagueKey, tx]);

  // Compute league finish trend series (real cumulative PPG trajectory -> mapped across 1..N teams)
  const trendSeries = useMemo(() => {
    const finish = summary.userLeagueFinish > 0 ? summary.userLeagueFinish : 10;
    const totalMatches = summary.userLeagueRecord.won + summary.userLeagueRecord.drawn + summary.userLeagueRecord.lost;
    const clubFixtures = state?.fixtures
      ? state.fixtures
          .filter(
            f =>
              f.status === 'finished' &&
              (f.competitionType === 'league' || f.competition === state.clubs[summary.userClubId]?.league) &&
              (f.homeClubId === summary.userClubId || f.awayClubId === summary.userClubId)
          )
          .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
      : [];

    const maxRank = Math.max(20, finish + 2);
    if (clubFixtures.length >= 4) {
      let pts = 0;
      return clubFixtures.map((fx, idx) => {
        const isHome = fx.homeClubId === summary.userClubId;
        const gf = isHome ? fx.homeScore ?? 0 : fx.awayScore ?? 0;
        const ga = isHome ? fx.awayScore ?? 0 : fx.homeScore ?? 0;
        if (gf > ga) pts += 3;
        else if (gf === ga) pts += 1;
        const ppg = pts / (idx + 1);
        const estRank = Math.max(1, Math.min(maxRank, Math.round(maxRank - (ppg / 2.4) * (maxRank - 1))));
        return { md: idx + 1, rank: idx === clubFixtures.length - 1 ? finish : estRank };
      });
    }

    // Fallback monotonic trend ending at exact final finish
    const count = Math.max(6, Math.min(12, totalMatches || 8));
    const startRank = Math.max(1, Math.min(maxRank, Math.round(maxRank * 0.55)));
    return Array.from({ length: count }, (_, i) => {
      const ratio = i / (count - 1);
      const r = Math.round(startRank + (finish - startRank) * ratio);
      return { md: i + 1, rank: i === count - 1 ? finish : Math.max(1, Math.min(maxRank, r)) };
    });
  }, [summary, state]);

  // Frozen player growth snapshot from season end (never mutates when opened years later)
  const growthHighlights = useMemo(() => {
    if (summary.growthHighlights && summary.growthHighlights.length > 0) {
      return summary.growthHighlights.map(item => ({
        player: {
          id: item.playerId,
          name: item.playerName,
          position: item.position,
          age: item.age,
          ovr: item.ovr
        },
        delta: item.delta
      }));
    }
    // Legacy save fallback only when no frozen snapshot exists
    if (!state?.players || !summary.userClubId) return [];
    return Object.values(state.players)
      .filter(p => p.clubId === summary.userClubId)
      .map(p => {
        const exact = p.exactOvr ?? p.ovr;
        const prev = typeof p.lastSeasonGrowthDelta === 'number'
          ? p.lastSeasonGrowthDelta
          : Math.round((exact - (p.seasonStartExactOvr ?? p.seasonStartOvr ?? exact)) * 10) / 10;
        return { player: p, delta: prev };
      })
      .filter(item => item.delta !== 0)
      .sort((a, b) => b.delta - a.delta)
      .slice(0, 6);
  }, [summary.growthHighlights, summary.userClubId, state]);

  const activeAwards = useMemo(() => {
    const byLg = summary.leagueAwardsByLeague?.[selectedLeagueKey];
    if (byLg) return byLg;
    if (selectedLeagueKey === summary.leagueKey) {
      return {
        leagueMvp: summary.leagueMvp,
        leagueTopScorer: summary.leagueTopScorer,
        leagueTopAssister: summary.leagueTopAssister,
        leagueYoungPlayer: summary.leagueYoungPlayer
      };
    }
    // Derive fallback MVP from Best XI snapshot if legacy save lacks leagueAwardsByLeague
    if (activeBestXiSnapshot?.players?.length) {
      const mvp = activeBestXiSnapshot.players.find(p => p.isMvp) || activeBestXiSnapshot.players[0];
      const topG = [...activeBestXiSnapshot.players].sort((a, b) => b.goals - a.goals)[0];
      const topA = [...activeBestXiSnapshot.players].sort((a, b) => b.assists - a.assists)[0];
      return {
        leagueMvp: mvp,
        leagueTopScorer: topG,
        leagueTopAssister: topA,
        leagueYoungPlayer: undefined
      };
    }
    return null;
  }, [summary, selectedLeagueKey, activeBestXiSnapshot]);

  const isJLeagueSummary = ['j1-league', 'j2-league', 'j3-league'].includes(summary.leagueKey);

  const renderAwardRow = (label: string, player?: SeasonSummaryAwardPlayer) => {
    if (!player) return null;
    return (
      <div className="p-3.5 rounded-xl bg-[#0e1420] border border-white/[0.06] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-blue-400">{label}</div>
          <div className="text-sm font-bold text-white truncate mt-0.5">{localizePlayer(player.playerName)}</div>
          <div className="text-[11px] text-slate-400 truncate">
            {player.position} · {tr(player.clubName)}
          </div>
        </div>
        <div className="text-right shrink-0 font-mono tabular-nums">
          <div className="text-base font-bold text-white">
            {player.avgRating > 0 ? player.avgRating.toFixed(2) : `OVR ${player.ovr}`}
          </div>
          <div className="text-[11px] text-slate-400">
            {player.goals}G {player.assists}A · {player.appearances}P
          </div>
        </div>
      </div>
    );
  };

  const mainLeagueOrder = [
    'premier-league',
    'championship',
    'laliga',
    'segunda-division',
    'serie-a',
    'serie-b',
    'bundesliga',
    '2-bundesliga',
    'ligue-1',
    'ligue-2',
    'j1-league',
    'j2-league',
    'j3-league',
    'super-lig',
    'primeira-liga',
    'eredivisie',
    'pro-league'
  ];

  const orderedLeagueChampions = Object.entries(summary.leagueChampions || {}).sort((a, b) => {
    const ia = mainLeagueOrder.indexOf(a[0]);
    const ib = mainLeagueOrder.indexOf(b[0]);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a[0].localeCompare(b[0]);
  });

  const cupList = Object.values(summary.cupChampions || {});
  const netTransfer = (summary.financialSummary.transferOutIncome || 0) - (summary.financialSummary.transferInSpend || 0);
  const opsDelta =
    (summary.financialSummary.monthlyBudgetImpact || 0) +
    (summary.financialSummary.otherBudgetDelta || 0) -
    (summary.financialSummary.severancePaid || 0);

  // SVG chart coordinates
  const chartW = 560;
  const chartH = 140;
  const padX = 28;
  const padY = 16;
  const maxRankPlot = Math.max(20, ...trendSeries.map(d => d.rank));
  const pointsStr = trendSeries
    .map((d, i) => {
      const x = padX + (i / Math.max(1, trendSeries.length - 1)) * (chartW - padX * 2);
      const y = padY + ((d.rank - 1) / Math.max(1, maxRankPlot - 1)) * (chartH - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const areaPath = trendSeries.length > 0
    ? `M ${padX},${chartH - padY} L ${pointsStr.split(' ').join(' L ')} L ${chartW - padX},${chartH - padY} Z`
    : '';

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="season-summary-title"
    >
      <div className="flex min-h-full items-center justify-center p-3 sm:p-6">
        <div className="relative w-full max-w-4xl bg-[#121926] border border-white/[0.12] rounded-2xl shadow-2xl overflow-hidden my-auto">
          {/* Header */}
          <div className="px-5 py-5 sm:px-7 bg-[#0e1420] border-b border-white/[0.08] flex items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-blue-400 text-xs font-bold tracking-wider uppercase font-mono">
                <Trophy className="w-4 h-4 shrink-0" />
                <span>{tx(`${summary.season} シーズン総括`, `${summary.season} Season Review`, `Resumen ${summary.season}`)}</span>
                {seasonOptions.length > 1 && (
                  <select
                    value={selectedSeasonId}
                    onChange={e => setSelectedSeasonId(e.target.value)}
                    aria-label={tx('シーズン切替', 'Select Season', 'Seleccionar Temporada')}
                    className="ml-1 px-2 py-0.5 rounded bg-[#121926] border border-blue-500/40 text-white text-[11px] font-mono cursor-pointer focus:outline-none focus:border-blue-400"
                  >
                    {seasonOptions.map(opt => (
                      <option key={opt.key} value={opt.key} className="bg-[#121926] text-white">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <h2 id="season-summary-title" className="text-xl sm:text-2xl font-black text-white truncate">
                {tr(summary.userClubName)} — {tr(summary.leagueName)}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">{tr(summary.managerComment)}</p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <div className="text-[10px] font-semibold text-slate-400 uppercase">{tx('評価', 'Grade', 'Nota')}</div>
                <div className="text-3xl font-black text-white font-num leading-none">{summary.managerGrade}</div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={tx('閉じる', 'Close', 'Cerrar')}
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-7 space-y-6 max-h-[75vh] overflow-y-auto">
            {/* Hero Final Finish + Record KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="col-span-2 sm:col-span-1 p-4 rounded-xl bg-[#0e1420] border border-blue-500/35">
                <span className="text-[11px] text-blue-400 font-semibold block">{tx('最終順位', 'Final Finish', 'Posición Final')}</span>
                <span className="text-5xl font-black text-white font-num leading-none mt-1 block">
                  {summary.userLeagueFinish > 0 ? tx(`${summary.userLeagueFinish}位`, `#${summary.userLeagueFinish}`, `${summary.userLeagueFinish}º`) : '—'}
                </span>
              </div>
              <div className="p-4 rounded-xl bg-[#0e1420] border border-white/[0.06]">
                <span className="text-[11px] text-slate-400 block">{tx('獲得勝点', 'Points', 'Puntos')}</span>
                <span className="text-3xl font-black text-white font-num mt-1 block">{summary.userLeaguePoints}</span>
              </div>
              <div className="p-4 rounded-xl bg-[#0e1420] border border-white/[0.06]">
                <span className="text-[11px] text-slate-400 block">{tx('勝 / 分 / 敗', 'W / D / L', 'V / E / D')}</span>
                <span className="text-xl font-bold text-white font-num mt-1 block">
                  {summary.userLeagueRecord.won}W {summary.userLeagueRecord.drawn}D {summary.userLeagueRecord.lost}L
                </span>
              </div>
              <div className="p-4 rounded-xl bg-[#0e1420] border border-white/[0.06]">
                <span className="text-[11px] text-slate-400 block">{tx('得点 / 失点', 'GF / GA', 'GF / GC')}</span>
                <span className="text-xl font-bold text-white font-num mt-1 block">
                  {summary.userLeagueRecord.goalsFor} / {summary.userLeagueRecord.goalsAgainst}
                </span>
              </div>
            </div>

            {/* League Position Trend SVG Chart */}
            <section className="rounded-xl bg-[#0e1420] border border-white/[0.06] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white">{tx('シーズン順位推移', 'League Position Trend', 'Evolución en Liga')}</span>
                <span className="text-[11px] text-slate-400 font-mono">
                  {tx('1位（上）〜下位（下）', '1st (Top) – Bottom', '1º (Arriba) – Último')}
                </span>
              </div>
              <div className="w-full overflow-hidden">
                <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-36" role="img" aria-label="League position trend">
                  {[1, Math.round(maxRankPlot / 2), maxRankPlot].map(r => {
                    const y = padY + ((r - 1) / Math.max(1, maxRankPlot - 1)) * (chartH - padY * 2);
                    return (
                      <g key={r}>
                        <line x1={padX} y1={y} x2={chartW - padX} y2={y} stroke="var(--fm-chart-grid)" strokeDasharray="3 4" />
                        <text x={4} y={y + 4} fill="var(--fm-chart-muted)" fontSize="10" fontFamily="JetBrains Mono, monospace">
                          {r}
                        </text>
                      </g>
                    );
                  })}
                  <path d={areaPath} fill="rgba(37,99,235,0.16)" />
                  <polyline fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinejoin="round" points={pointsStr} />
                  {trendSeries.length > 0 && (() => {
                    const last = trendSeries[trendSeries.length - 1];
                    const lx = chartW - padX;
                    const ly = padY + ((last.rank - 1) / Math.max(1, maxRankPlot - 1)) * (chartH - padY * 2);
                    return <circle cx={lx} cy={ly} r="4.5" fill="var(--fm-chart-dot-stroke)" stroke="#2563eb" strokeWidth="2.5" />;
                  })()}
                </svg>
              </div>
            </section>

            {/* Financial Summary */}
            <section className="rounded-xl bg-[#0e1420] border border-white/[0.06] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-white/[0.06] pb-2">
                <span className="font-bold text-white">{tx('財務収支', 'Financial Summary', 'Resumen Financiero')}</span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {tx('期首', 'Start', 'Inicio')}: {formatMillions(summary.financialSummary.startingBudget)} → {tx('期末', 'End', 'Final')}: {formatMillions(summary.financialSummary.endingBudget)}
                </span>
              </div>
              {typeof summary.financialSummary.rolloverPrizeAdjustment === 'number' && summary.financialSummary.rolloverPrizeAdjustment !== 0 && (
                <div className="px-3 py-2 rounded-lg bg-blue-950/35 border border-blue-500/30 space-y-1 text-[11px] font-mono tabular-nums">
                  {(summary.financialSummary.rolloverPrizeBonus ?? 0) > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-blue-200 font-sans font-semibold">{tx('順位・優勝賞金', 'League Prize Bonus', 'Premio de Liga')}</span>
                      <span className="text-emerald-400 font-bold">+{formatMillions(summary.financialSummary.rolloverPrizeBonus || 0)}</span>
                    </div>
                  )}
                  {(summary.financialSummary.rolloverMaintenanceDeduction ?? 0) < 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-blue-200 font-sans font-semibold">{tx('年次施設維持・強制投資調整', 'Annual Maintenance / Upkeep', 'Mantenimiento Anual')}</span>
                      <span className="text-rose-400 font-bold">{formatMillions(summary.financialSummary.rolloverMaintenanceDeduction || 0)}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-1">
                    <span className="text-blue-200 font-sans font-semibold">
                      {tr(summary.financialSummary.rolloverPrizeLabel || tx('順位賞金・年次維持調整', 'Ranking Prize / Annual Adjustment', 'Ajuste Anual y Premios'))}
                    </span>
                    <span className="text-white">
                      {formatMillions(summary.financialSummary.endingBudgetBeforeBonus ?? summary.financialSummary.endingBudget)}
                      {' '}
                      <span className={summary.financialSummary.rolloverPrizeAdjustment >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {summary.financialSummary.rolloverPrizeAdjustment >= 0 ? '+' : ''}
                        {formatMillions(summary.financialSummary.rolloverPrizeAdjustment)}
                      </span>
                      {' '}→{' '}
                      {tx('翌季期首', 'Next Start', 'Inicio Sig.')} <span className="font-bold text-blue-300">{formatMillions(summary.financialSummary.nextSeasonStartingBudget ?? summary.financialSummary.endingBudget)}</span>
                    </span>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                <div className="p-3 rounded-lg bg-[#121926] border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block">{tx('移籍支出', 'Transfer Spend', 'Gasto Fichajes')}</span>
                  <span className="font-mono font-bold text-red-400 tabular-nums mt-0.5 block">
                    {summary.financialSummary.transferInSpend > 0 ? `-${formatMillions(summary.financialSummary.transferInSpend)}` : formatMillions(0)}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-[#121926] border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block">{tx('移籍売却収入', 'Transfer Income', 'Ingresos Ventas')}</span>
                  <span className="font-mono font-bold text-green-400 tabular-nums mt-0.5 block">
                    {summary.financialSummary.transferOutIncome > 0 ? `+${formatMillions(summary.financialSummary.transferOutIncome)}` : formatMillions(0)}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-[#121926] border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block">{tx('純移籍収支', 'Net Transfer', 'Balance Fichajes')}</span>
                  <span className={`font-mono font-bold tabular-nums mt-0.5 block ${netTransfer >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {netTransfer >= 0 ? `+${formatMillions(netTransfer)}` : formatMillions(netTransfer)}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-[#121926] border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block">{tx('賞金・スポンサー', 'Prize & Sponsor', 'Premios y Patroc.')}</span>
                  <span className="font-mono font-bold text-white tabular-nums mt-0.5 block">
                    {summary.financialSummary.prizeAndSponsorIncome >= 0 ? `+${formatMillions(summary.financialSummary.prizeAndSponsorIncome)}` : formatMillions(summary.financialSummary.prizeAndSponsorIncome)}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-[#121926] border border-white/[0.06]">
                  <span className="text-[10px] text-slate-400 block">{tx('運営・違約金等', 'Ops / Severance', 'Operación / Indem.')}</span>
                  <span className={`font-mono font-bold tabular-nums mt-0.5 block ${opsDelta >= 0 ? 'text-slate-200' : 'text-red-400'}`}>
                    {opsDelta >= 0 ? `+${formatMillions(opsDelta)}` : formatMillions(opsDelta)}
                  </span>
                </div>
              </div>
            </section>

            {/* User Club Season Highlights (Domestic Cups & Separated Top Scorers) */}
            {(summary.clubCupResult || (summary.clubCupResults && summary.clubCupResults.length > 0) || summary.clubTopScorer || summary.clubLeagueTopScorer) && (
              <section className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(summary.clubCupResults && summary.clubCupResults.length > 0
                    ? summary.clubCupResults
                    : summary.clubCupResult
                      ? [{ competitionId: 'primary_cup', ...summary.clubCupResult, isChampion: Boolean(summary.clubCupResult.isChampion) }]
                      : []
                  ).map(cup => (
                    <div key={cup.competitionId} className="p-4 rounded-xl bg-[#0e1420] border border-white/[0.08] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-blue-400">
                          {['ucl', 'uel', 'uecl'].includes(cup.competitionId)
                            ? tx('自クラブ 欧州大会成績', 'Club European Competition', 'Competición Europea')
                            : tx('自クラブ 国内カップ成績', 'Club Domestic Cup', 'Copa Nacional')}
                        </div>
                        <div className="text-sm font-bold text-white truncate mt-0.5">{tr(cup.competitionName)}</div>
                        {(cup.lastOpponentName || cup.lastScore) && (
                          <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                            {cup.lastOpponentName ? `vs ${tr(cup.lastOpponentName)}` : ''} {cup.lastScore || ''}
                          </div>
                        )}
                      </div>
                      <span className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold shrink-0 ${
                        cup.isChampion ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40' : 'bg-[#121926] text-slate-200 border border-white/[0.08]'
                      }`}>
                        {tr(cup.roundLabel)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {summary.clubLeagueTopScorer && (
                    <div className="p-4 rounded-xl bg-[#0e1420] border border-white/[0.08] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-emerald-400">{tx('クラブ得点王（リーグ戦）', 'Club Top Scorer (League)', 'Goleador del Club (Liga)')}</div>
                        <div className="text-sm font-bold text-white truncate mt-0.5">
                          {localizePlayer(summary.clubLeagueTopScorer.playerName)}
                          <span className="ml-1.5 text-[11px] font-mono text-slate-400">{summary.clubLeagueTopScorer.position}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div className="text-base font-bold text-white">{summary.clubLeagueTopScorer.goals}{tx('得点', 'G', 'G')}</div>
                        <div className="text-[10px] text-slate-400">{summary.clubLeagueTopScorer.assists}A · {summary.clubLeagueTopScorer.appearances}{tx('試合', ' Apps', ' PJ')}</div>
                      </div>
                    </div>
                  )}
                  {summary.clubTopScorer && (
                    <div className="p-4 rounded-xl bg-[#0e1420] border border-white/[0.08] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-blue-400">{tx('クラブ得点王（全大会）', 'Club Top Scorer (All Comps)', 'Goleador del Club (Total)')}</div>
                        <div className="text-sm font-bold text-white truncate mt-0.5">
                          {localizePlayer(summary.clubTopScorer.playerName)}
                          <span className="ml-1.5 text-[11px] font-mono text-slate-400">{summary.clubTopScorer.position}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div className="text-base font-bold text-white">{summary.clubTopScorer.goals}{tx('得点', 'G', 'G')}</div>
                        <div className="text-[10px] text-slate-400">{summary.clubTopScorer.assists}A · {summary.clubTopScorer.appearances}{tx('試合', ' Apps', ' PJ')}</div>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Squad Count Reconciliation Breakdown Table */}
            {summary.squadAudit && (
              <section className="rounded-xl bg-[#0e1420] border border-white/[0.08] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
                  <span className="text-xs font-bold text-white">{tx('スカッド人数増減内訳（完全突合）', 'Squad Headcount Breakdown', 'Desglose de Plantilla')}</span>
                  <span className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded border ${
                    summary.squadAudit.reconciled
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                      : 'bg-red-950/60 border-red-500/40 text-red-300'
                  }`}>
                    {summary.squadAudit.reconciled
                      ? tx('人数一致・説明なし減少0名', 'Reconciled (0 unexplained)', 'Cuadrado (0 sin explicar)')
                      : tx(`要確認（差分 ${summary.squadAudit.unexplained ?? 0}名）`, `Check (diff ${summary.squadAudit.unexplained ?? 0})`, `Revisar (dif ${summary.squadAudit.unexplained ?? 0})`)}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono tabular-nums">
                  <div className="p-2.5 rounded-lg bg-[#121926] border border-white/[0.06]">
                    <span className="text-[10px] text-slate-400 block font-sans">{tx('期首人数', 'Start', 'Inicio')}</span>
                    <span className="text-base font-bold text-white">{summary.squadAudit.prevCount}{tx('名', '', '')}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#121926] border border-white/[0.06]">
                    <span className="text-[10px] text-slate-400 block font-sans">{tx('加入・昇格合計', 'Arrivals Total', 'Altas Totales')}</span>
                    <span className="text-base font-bold text-emerald-400">+{summary.squadAudit.arrivals}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#121926] border border-white/[0.06]">
                    <span className="text-[10px] text-slate-400 block font-sans">{tx('退団合計', 'Departures', 'Bajas')}</span>
                    <span className="text-base font-bold text-red-400">-{summary.squadAudit.departures}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#121926] border border-blue-500/35">
                    <span className="text-[10px] text-blue-300 block font-sans">{tx('期末人数', 'End', 'Final')}</span>
                    <span className="text-base font-bold text-white">{summary.squadAudit.currentCount}{tx('名', '', '')}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
                  <span>
                    {tx('加入内訳:', 'In:', 'Altas:')} {tx('移籍', 'TR', 'TR')} {summary.squadAudit.transferIns ?? 0} · {tx('ローン', 'LN', 'CE')} {summary.squadAudit.loanIns ?? 0} · {tx('フリー', 'FA', 'AL')} {summary.squadAudit.freeIns ?? 0} · {tx('スカウト', 'SC', 'SC')} {summary.squadAudit.scoutSignings ?? 0} · {tx('ユース', 'YA', 'CA')} {summary.squadAudit.youthPromotions ?? 0} · {tx('補充', 'RS', 'RS')} {summary.squadAudit.rescued}
                  </span>
                  <span>
                    {summary.squadAudit.prevCount} + {summary.squadAudit.arrivals} − {summary.squadAudit.departures} = {summary.squadAudit.prevCount + summary.squadAudit.arrivals - summary.squadAudit.departures}
                  </span>
                </div>
                {summary.departures && summary.departures.length > 0 && (
                  <div className="max-h-40 overflow-y-auto border-t border-white/[0.06] pt-2">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="text-slate-500 border-b border-white/[0.06]">
                          <th className="py-1 pr-2">{tx('選手名', 'Player', 'Jugador')}</th>
                          <th className="py-1 pr-2">{tx('Pos', 'Pos', 'Pos')}</th>
                          <th className="py-1 pr-2">{tx('理由', 'Reason', 'Motivo')}</th>
                          <th className="py-1">{tx('行き先', 'Destination', 'Destino')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summary.departures.map((d, i) => (
                          <tr key={`${d.playerId}_${i}`} className="border-b border-white/[0.04] last:border-b-0">
                            <td className="py-1 pr-2 text-white font-semibold truncate">{localizePlayer(d.playerName)}</td>
                            <td className="py-1 pr-2 font-mono text-slate-400">{d.position}</td>
                            <td className="py-1 pr-2 text-amber-300 font-semibold">{d.reason}</td>
                            <td className="py-1 text-slate-400 truncate">{tr(d.destinationName)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* Player Growth Highlights */}
            {growthHighlights.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="text-sm font-bold text-white">{tx('選手成長ハイライト', 'Player Growth Highlights', 'Progreso de Jugadores')}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {growthHighlights.map(({ player: p, delta }) => (
                    <div key={p.id} className="p-3 rounded-xl bg-[#0e1420] border border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{localizePlayer(p.name)}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{p.position} · {p.age}{tx('歳', 'y', 'a')} · OVR {p.ovr}</div>
                      </div>
                      <span className={`font-mono font-bold text-sm shrink-0 ${delta > 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Emperor's Cup Highlight (J-League clubs only) */}
            {isJLeagueSummary && (summary.emperorsCupChampion || summary.emperorsCupMvp || (summary.emperorsCupBestXi && summary.emperorsCupBestXi.length > 0)) && (
              <section className="p-4 rounded-xl bg-[#0e1420] border border-white/[0.08] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
                  <div className="flex items-center gap-2 text-white font-bold text-sm">
                    <Crown className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>{tx('天皇杯 総括', "Emperor's Cup Summary", 'Resumen Copa Emperador')}</span>
                  </div>
                  {summary.emperorsCupChampion && (
                    <span className="text-xs font-mono font-bold text-slate-200 tabular-nums">
                      {tx('優勝', 'Winner', 'Campeón')}: {tr(summary.emperorsCupChampion.clubName)}
                      {summary.emperorsCupChampion.finalScore ? ` (${summary.emperorsCupChampion.finalScore})` : ''}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>{renderAwardRow(tx('大会MVP', 'MVP', 'MVP'), summary.emperorsCupMvp)}</div>
                  {summary.emperorsCupBestXi && summary.emperorsCupBestXi.length > 0 && (
                    <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
                      {summary.emperorsCupBestXi.map((p, idx) => (
                        <div key={`${p.playerId}_${idx}`} className="px-2.5 py-1.5 rounded-lg bg-[#121926] border border-white/[0.06] flex items-center justify-between gap-1">
                          <span className="truncate text-slate-200">
                            <span className="text-blue-400 font-mono mr-1">{p.position}</span>
                            {localizePlayer(p.playerName)}
                          </span>
                          <span className="font-mono text-slate-400 shrink-0">{p.avgRating > 0 ? p.avgRating.toFixed(1) : p.ovr}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* League Individual Awards & Pitch-Diagram Best XI (Season x All 17 Leagues) */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">
                  {tx('リーグ個人賞・ベストイレブン', 'League Awards & Best XI', 'Premios y Once Ideal')}
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Season Switcher */}
                  <select
                    value={selectedSeasonId}
                    onChange={e => setSelectedSeasonId(e.target.value)}
                    aria-label={tx('シーズン選択', 'Season', 'Temporada')}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#0e1420] border border-white/[0.12] text-xs font-mono font-bold text-white cursor-pointer focus:outline-none focus:border-blue-500"
                  >
                    {seasonOptions.map(opt => (
                      <option key={opt.key} value={opt.key} className="bg-[#0e1420] text-white">
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  {/* League Switcher (All 17 playable leagues) */}
                  <select
                    value={selectedLeagueKey}
                    onChange={e => setSelectedLeagueKey(e.target.value as LeagueKey)}
                    aria-label={tx('リーグ選択', 'League', 'Liga')}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#0e1420] border border-blue-500/40 text-xs font-bold text-white cursor-pointer focus:outline-none focus:border-blue-400 max-w-[200px]"
                  >
                    {ALL_BEST_XI_LEAGUES.map(lg => (
                      <option key={lg.key} value={lg.key} className="bg-[#0e1420] text-white">
                        {language === 'en' ? lg.labelEn : language === 'es' ? lg.labelEs : lg.labelJa}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {activeAwards && (activeAwards.leagueMvp || activeAwards.leagueTopScorer || activeAwards.leagueTopAssister || activeAwards.leagueYoungPlayer) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {renderAwardRow(tx('年間MVP（リーグ戦基準）', 'MVP (League)', 'MVP (Liga)'), activeAwards.leagueMvp)}
                  {renderAwardRow(tx('リーグ得点王（リーグ戦基準）', 'Top Scorer (League)', 'Pichichi (Liga)'), activeAwards.leagueTopScorer)}
                  {renderAwardRow(tx('リーグアシスト王（リーグ戦基準）', 'Top Assister (League)', 'Máximo Asistente (Liga)'), activeAwards.leagueTopAssister)}
                  {renderAwardRow(tx('最優秀若手賞 (U-21・リーグ戦)', 'Young Player (U-21)', 'Mejor Joven (Sub-21)'), activeAwards.leagueYoungPlayer)}
                </div>
              )}

              {/* Scrollable league quick chips for fast switching */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {ALL_BEST_XI_LEAGUES.map(lg => {
                  const active = selectedLeagueKey === lg.key;
                  const hasArchived = Boolean(summary.leagueBestXiByLeague?.[lg.key]?.players?.length);
                  const isLegacyMatch = !hasArchived && lg.key === summary.leagueKey && Boolean(summary.leagueBestXi?.length);
                  return (
                    <button
                      key={lg.key}
                      type="button"
                      onClick={() => setSelectedLeagueKey(lg.key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 whitespace-nowrap border transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : hasArchived || isLegacyMatch
                            ? 'bg-[#0e1420] border-white/[0.1] text-slate-200 hover:border-blue-400/50'
                            : 'bg-[#0e1420]/60 border-white/[0.06] text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {language === 'en' ? lg.labelEn : language === 'es' ? lg.labelEs : lg.shortJa}
                    </button>
                  );
                })}
              </div>

              {activeBestXiSnapshot ? (
                <BestXiPitchView snapshot={activeBestXiSnapshot} seasonLabel={summary.season} />
              ) : (
                <div className="p-6 rounded-xl bg-[#0e1420] border border-white/[0.06] text-center text-xs text-slate-400">
                  {tx(
                    `${summary.season} シーズンの「${ALL_BEST_XI_LEAGUES.find(l => l.key === selectedLeagueKey)?.labelJa || selectedLeagueKey}」ベストイレブン記録はまだ保存されていません（新シーズン終了時に全17リーグ分が自動保存されます）。`,
                    `No archived Best XI record saved for ${ALL_BEST_XI_LEAGUES.find(l => l.key === selectedLeagueKey)?.labelEn || selectedLeagueKey} in ${summary.season}.`,
                    `No hay registro del Once Ideal para ${ALL_BEST_XI_LEAGUES.find(l => l.key === selectedLeagueKey)?.labelEs || selectedLeagueKey} en ${summary.season}.`
                  )}
                </div>
              )}
            </section>

            {/* Champions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#0e1420] border border-white/[0.06] space-y-2">
                <div className="text-xs font-bold text-white border-b border-white/[0.06] pb-2">
                  {tx('主要リーグ優勝', 'League Champions', 'Campeones de Liga')}
                </div>
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1 text-xs">
                  {orderedLeagueChampions.map(([lk, ch]) => {
                    const meta = ALL_BEST_XI_LEAGUES.find(l => l.key === lk);
                    const rawName = (ch.leagueName || '').trim();
                    const translatedRaw = rawName && rawName !== lk ? (tr(rawName) || '').trim() : '';
                    const resolvedLabel =
                      (meta ? tx(meta.labelJa, meta.labelEn, meta.labelEs) : '') ||
                      translatedRaw ||
                      rawName ||
                      lk;
                    return (
                      <div key={lk} className="grid grid-cols-[minmax(120px,auto)_minmax(0,1fr)] items-center gap-3 py-1 border-b border-white/[0.04] last:border-b-0">
                        <span className="text-slate-300 font-medium shrink-0 whitespace-nowrap notranslate" translate="no">{resolvedLabel}</span>
                        <span className="font-bold text-white min-w-0 truncate text-right font-mono tabular-nums">
                          {tr(ch.clubName)} <span className="text-slate-400">({ch.points})</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#0e1420] border border-white/[0.06] space-y-2">
                <div className="text-xs font-bold text-white border-b border-white/[0.06] pb-2">
                  {tx('カップ・大陸大会王者', 'Cup & Continental Winners', 'Campeones de Copa y Europa')}
                </div>
                {cupList.length > 0 ? (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1 text-xs">
                    {cupList.map(cup => (
                      <div key={cup.competitionId} className="flex items-center justify-between gap-2 py-1 border-b border-white/[0.04] last:border-b-0">
                        <span className="text-slate-400 truncate">{tr(cup.competitionName)}</span>
                        <span className="font-bold text-white shrink-0">{tr(cup.championClubName)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">{tx('該当する確定記録はありません。', 'No completed cup finals recorded.', 'No hay finales registradas.')}</p>
                )}
              </div>
            </div>
          </div>

          {/* Footer CTA */}
          <div className="px-5 py-4 sm:px-7 bg-[#0e1420] border-t border-white/[0.08] flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">
              {tx('このレポートはサイドバー「総括・記録」からいつでも確認できます。', 'Revisit anytime under Summary & Records.', 'Puedes consultarlo en Resumen y Registros.')}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-6 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              {tx('閉じる', 'Continue', 'Cerrar')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
