import React, { useMemo } from 'react';
import { Award, Crown, History, ShieldAlert, Star, Trophy, TrendingUp, Users } from 'lucide-react';
import { GameWorldState, Player, SeasonSummaryData } from '../../types/game';
import { useI18n } from '../../i18n/LanguageContext';
import { ClubEmblem } from './ClubEmblem';

interface TimelineEntry {
  id: string;
  season: string;
  clubId: string;
  clubName: string;
  finish?: number;
  wins?: number;
  draws?: number;
  losses?: number;
  points?: number;
  grade?: string;
  trophies: string[];
  status: 'active' | 'dismissed' | 'completed';
  summaryKey?: string;
}

export const ManagerCareerTimeline: React.FC<{
  state: GameWorldState;
  onOpenSeasonSummary?: (seasonId: string) => void;
}> = ({ state, onOpenSeasonSummary }) => {
  const { tx, tr } = useI18n();

  const timeline = useMemo<TimelineEntry[]>(() => {
    const entries: TimelineEntry[] = [];
    const seenSeasonClubs = new Set<string>();

    // 1. Season Summaries (most complete, includes dismissed seasons!)
    const summaries = state.seasonSummaries || {};
    for (const [key, sum] of Object.entries(summaries) as Array<[string, SeasonSummaryData]>) {
      if (!sum) continue;
      const isDismissed = key.includes('_dismissed_');
      const rec = sum.userLeagueRecord;
      const trophies: string[] = [];
      if (sum.userLeagueFinish === 1 && sum.leagueName) {
        trophies.push(sum.leagueName);
      }
      if (sum.cupChampions && typeof sum.cupChampions === 'object') {
        for (const cup of Object.values(sum.cupChampions)) {
          if (cup && cup.championClubId === sum.userClubId) {
            trophies.push(cup.competitionName || 'カップ優勝');
          }
        }
      }
      seenSeasonClubs.add(`${sum.season}_${sum.userClubId}`);
      entries.push({
        id: key,
        season: sum.season,
        clubId: sum.userClubId,
        clubName: sum.userClubName,
        finish: sum.userLeagueFinish > 0 ? sum.userLeagueFinish : undefined,
        wins: rec?.won,
        draws: rec?.drawn,
        losses: rec?.lost,
        points: sum.userLeaguePoints,
        grade: sum.managerGrade,
        trophies,
        status: isDismissed ? 'dismissed' : 'completed',
        summaryKey: key
      });
    }

    // 2. careerHistory entries not yet represented by seasonSummaries
    for (const ch of state.careerHistory || []) {
      const pairKey = `${ch.season}_${ch.clubId}`;
      if (seenSeasonClubs.has(pairKey)) continue;
      seenSeasonClubs.add(pairKey);
      entries.push({
        id: `ch_${pairKey}`,
        season: ch.season,
        clubId: ch.clubId,
        clubName: ch.clubName,
        finish: ch.leagueFinish > 0 ? ch.leagueFinish : undefined,
        wins: ch.record?.wins,
        draws: ch.record?.draws,
        losses: ch.record?.losses,
        trophies: Array.isArray(ch.trophies) ? ch.trophies : [],
        status: 'completed'
      });
    }

    // 3. Current active season row
    const curClub = state.userClubId ? state.clubs[state.userClubId] : null;
    if (curClub) {
      const standings = state.standings?.[curClub.league] || [];
      const rankIdx = standings.findIndex(r => r.clubId === curClub.id);
      const row = rankIdx >= 0 ? standings[rankIdx] : undefined;
      entries.push({
        id: `active_${state.season}_${curClub.id}`,
        season: state.season,
        clubId: curClub.id,
        clubName: curClub.name,
        finish: row && row.played > 0 ? rankIdx + 1 : undefined,
        wins: row?.won,
        draws: row?.drawn,
        losses: row?.lost,
        points: row?.points,
        trophies: [],
        status: 'active'
      });
    }

    return entries.sort((a, b) => {
      if (a.status === 'active' && b.status !== 'active') return -1;
      if (b.status === 'active' && a.status !== 'active') return 1;
      return b.season.localeCompare(a.season);
    });
  }, [state.careerHistory, state.clubs, state.season, state.seasonSummaries, state.standings, state.userClubId]);

  const dismissedCount = timeline.filter(e => e.status === 'dismissed').length;
  const distinctClubs = new Set(timeline.map(e => e.clubId)).size;
  const completedSeasons = timeline.filter(e => e.status !== 'active').length;

  return (
    <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-sky-400" />
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">
            {tx('監督キャリア年表（所属・成績・優勝・解任）', 'Manager Career Timeline', 'Cronología de Carrera')}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
          <span className="px-2 py-0.5 rounded bg-[#0e1420] border border-white/[0.08] text-slate-300">
            {tx(`指揮クラブ ${distinctClubs}`, `${distinctClubs} Clubs`, `${distinctClubs} Clubes`)}
          </span>
          <span className="px-2 py-0.5 rounded bg-[#0e1420] border border-white/[0.08] text-slate-300">
            {tx(`完了 ${completedSeasons}季`, `${completedSeasons} Seasons`, `${completedSeasons} Temp.`)}
          </span>
          <span
            className={`px-2 py-0.5 rounded border ${
              dismissedCount > 0
                ? 'bg-rose-950/60 border-rose-500/35 text-rose-300'
                : 'bg-[#0e1420] border-white/[0.08] text-slate-400'
            }`}
          >
            {tx(`解任 ${dismissedCount}回`, `Sacked ${dismissedCount}`, `Despidos ${dismissedCount}`)}
          </span>
        </div>
      </div>

      <div className="relative space-y-3 pl-4 border-l-2 border-white/[0.10]">
        {timeline.map(entry => {
          const club = state.clubs[entry.clubId];
          const hasRecord = typeof entry.wins === 'number';
          return (
            <div
              key={entry.id}
              className="relative rounded-2xl bg-[#0b0f17] border border-white/[0.08] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              {/* Timeline dot */}
              <span
                className={`absolute -left-[22px] top-5 w-3 h-3 rounded-full border-2 border-[#0b0f17] ${
                  entry.status === 'active'
                    ? 'bg-blue-500'
                    : entry.status === 'dismissed'
                      ? 'bg-rose-500'
                      : entry.trophies.length > 0
                        ? 'bg-amber-400'
                        : 'bg-emerald-500'
                }`}
              />

              <div className="flex items-center gap-3 min-w-0">
                <ClubEmblem
                  shortName={club ? tr(club.shortName) : entry.clubName.slice(0, 3)}
                  primaryColor={club?.primaryColor || '#334155'}
                  secondaryColor={club?.secondaryColor || '#f8fafc'}
                  size={38}
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-black text-xs text-slate-300 tabular-nums">
                      {entry.season}
                    </span>
                    <span className="font-bold text-sm text-white truncate">
                      {tr(entry.clubName)}
                    </span>
                    {entry.status === 'active' && (
                      <span className="px-1.5 py-0.5 rounded bg-blue-600/20 border border-blue-500/40 text-blue-300 text-[10px] font-bold">
                        {tx('在任中', 'Active', 'Activo')}
                      </span>
                    )}
                    {entry.status === 'dismissed' && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-950/60 border border-rose-500/40 text-rose-300 text-[10px] font-bold inline-flex items-center gap-0.5">
                        <ShieldAlert className="w-3 h-3" />
                        {tx('解任', 'Dismissed', 'Despedido')}
                      </span>
                    )}
                    {entry.grade && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-950/50 border border-amber-500/35 text-amber-300 font-mono text-[10px] font-bold">
                        {tx('評価', 'Grade', 'Nota')} {entry.grade}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400 tabular-nums">
                    {entry.finish ? (
                      <span className="text-slate-200 font-bold">
                        {tx(`順位 ${entry.finish}位`, `#${entry.finish}`, `${entry.finish}º`)}
                      </span>
                    ) : (
                      <span>{tx('順位 -', 'Pos -', 'Pos -')}</span>
                    )}
                    {hasRecord && (
                      <span>
                        {entry.wins}W-{entry.draws}D-{entry.losses}L
                      </span>
                    )}
                    {typeof entry.points === 'number' && (
                      <span>{entry.points} pts</span>
                    )}
                  </div>

                  {entry.trophies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {entry.trophies.map((trName, i) => (
                        <span
                          key={`${entry.id}_t_${i}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/35 text-amber-300 text-[10px] font-bold"
                        >
                          <Trophy className="w-3 h-3 shrink-0" />
                          <span>{tr(trName)}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {entry.summaryKey && onOpenSeasonSummary && (
                <button
                  type="button"
                  onClick={() => onOpenSeasonSummary(entry.summaryKey!)}
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#121926] hover:bg-slate-800 border border-white/[0.10] text-amber-300 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  {tx('総括を見る', 'View Summary', 'Ver Resumen')}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const HallOfFamePanel: React.FC<{ state: GameWorldState }> = ({ state }) => {
  const { tx, tr, localizePlayer } = useI18n();

  const stats = useMemo(() => {
    const trophies = state.manager.careerTrophies || 0;
    const wins = state.manager.wins || 0;
    const matches = state.manager.matchesManaged || 0;
    const seasonsDone = Math.max(
      Object.keys(state.seasonSummaries || {}).length,
      (state.careerHistory || []).length
    );

    const legacyScore = trophies * 120 + wins * 2 + seasonsDone * 25;
    let tierJa = '新米監督';
    let tierEn = 'Emerging Manager';
    let tierEs = 'Técnico Emergente';
    let nextGoal = 100;
    if (legacyScore >= 900) {
      tierJa = '殿堂入りレジェンド';
      tierEn = 'Hall of Fame Legend';
      tierEs = 'Leyenda del Salón de la Fama';
      nextGoal = 1200;
    } else if (legacyScore >= 550) {
      tierJa = 'クラブの象徴・名将';
      tierEn = 'Club Icon';
      tierEs = 'Ícono del Club';
      nextGoal = 900;
    } else if (legacyScore >= 300) {
      tierJa = 'ワールドクラス';
      tierEn = 'World Class';
      tierEs = 'Clase Mundial';
      nextGoal = 550;
    } else if (legacyScore >= 100) {
      tierJa = '実力派指導者';
      tierEn = 'Proven Manager';
      tierEs = 'Mánager Consolidado';
      nextGoal = 300;
    }

    const userPlayers: Player[] = state.userClubId
      ? Object.values(state.players || {}).filter(p => p && p.clubId === state.userClubId)
      : [];

    const topScorer = [...userPlayers].sort((a, b) => (b.stats?.goals || 0) - (a.stats?.goals || 0))[0];
    const topAssist = [...userPlayers].sort((a, b) => (b.stats?.assists || 0) - (a.stats?.assists || 0))[0];
    const topApps = [...userPlayers].sort((a, b) => (b.stats?.appearances || 0) - (a.stats?.appearances || 0))[0];
    const topVal = [...userPlayers].sort((a, b) => (b.marketValue || 0) - (a.marketValue || 0))[0];
    const topGrowth = [...userPlayers]
      .map(p => ({ p, delta: Math.round(((p.exactOvr ?? p.ovr) - (p.initialOvr ?? p.ovr)) * 10) / 10 }))
      .sort((a, b) => b.delta - a.delta)[0];

    const trophyList: string[] = [];
    for (const sum of Object.values(state.seasonSummaries || {}) as SeasonSummaryData[]) {
      if (!sum) continue;
      if (sum.userLeagueFinish === 1 && sum.leagueName) trophyList.push(`${sum.season} ${sum.leagueName}`);
      if (sum.cupChampions && typeof sum.cupChampions === 'object') {
        for (const cup of Object.values(sum.cupChampions)) {
          if (cup && cup.championClubId === sum.userClubId) {
            trophyList.push(`${sum.season} ${cup.competitionName || 'Cup'}`);
          }
        }
      }
    }
    const reconciledTrophies = Math.max(trophies, trophyList.length);
    const updatedLegacyScore = reconciledTrophies * 120 + wins * 2 + seasonsDone * 25;

    return {
      legacyScore: updatedLegacyScore,
      nextGoal,
      progressPct: Math.min(100, Math.round((updatedLegacyScore / nextGoal) * 100)),
      tierJa,
      tierEn,
      tierEs,
      matches,
      topScorer,
      topAssist,
      topApps,
      topVal,
      topGrowth,
      trophyList
    };
  }, [state.careerHistory, state.manager, state.players, state.seasonSummaries, state.userClubId]);

  const records = [
    {
      icon: Trophy,
      label: tx('チーム得点王（現所属）', 'Top Scorer', 'Máximo Goleador'),
      name: stats.topScorer ? localizePlayer(stats.topScorer.name) : '-',
      val: stats.topScorer ? `${stats.topScorer.stats?.goals || 0}G` : '-'
    },
    {
      icon: Award,
      label: tx('アシスト王（現所属）', 'Top Assister', 'Máximo Asistente'),
      name: stats.topAssist ? localizePlayer(stats.topAssist.name) : '-',
      val: stats.topAssist ? `${stats.topAssist.stats?.assists || 0}A` : '-'
    },
    {
      icon: Users,
      label: tx('最多出場（現所属）', 'Most Appearances', 'Más Partidos'),
      name: stats.topApps ? localizePlayer(stats.topApps.name) : '-',
      val: stats.topApps ? `${stats.topApps.stats?.appearances || 0}試` : '-'
    },
    {
      icon: TrendingUp,
      label: tx('最大成長スター', 'Biggest Growth', 'Mayor Progreso'),
      name: stats.topGrowth?.p ? localizePlayer(stats.topGrowth.p.name) : '-',
      val: stats.topGrowth ? `${stats.topGrowth.delta >= 0 ? '+' : ''}${stats.topGrowth.delta}` : '-'
    }
  ];

  return (
    <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
        <div className="flex items-center gap-2">
          <Crown className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">
            {tx('殿堂入り・レジェンド記録', 'Hall of Fame & Legends', 'Salón de la Fama y Leyendas')}
          </h3>
        </div>
        <span className="px-2.5 py-0.5 rounded bg-amber-950/60 border border-amber-500/40 text-amber-300 text-[11px] font-bold">
          {tx(stats.tierJa, stats.tierEn, stats.tierEs)}
        </span>
      </div>

      {/* Legacy Progress */}
      <div className="rounded-2xl bg-[#0b0f17] border border-white/[0.08] p-3.5 space-y-2">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-slate-300 font-sans font-semibold flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 text-amber-400" />
            {tx('レジェンド指数（優勝・勝利・在任シーズン）', 'Legacy Score', 'Índice de Legado')}
          </span>
          <span className="font-black text-amber-300 tabular-nums">
            {stats.legacyScore} / {stats.nextGoal}
          </span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all"
            style={{ width: `${stats.progressPct}%` }}
          />
        </div>
      </div>

      {/* Club Legend Records */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {records.map(rec => {
          const Icon = rec.icon;
          return (
            <div key={rec.label} className="rounded-xl bg-[#0e1420] border border-white/[0.08] p-3 space-y-1">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>{rec.label}</span>
                <Icon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              </div>
              <div className="text-xs font-bold text-white truncate">{rec.name}</div>
              <div className="text-base font-black font-mono text-emerald-400 tabular-nums">{rec.val}</div>
            </div>
          );
        })}
      </div>

      {/* Trophy Cabinet */}
      <div className="rounded-xl bg-[#0e1420] border border-white/[0.08] p-3.5 space-y-2">
        <div className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
          <Trophy className="w-3.5 h-3.5 text-amber-400" />
          <span>{tx('トロフィーキャビネット', 'Trophy Cabinet', 'Vitrina de Trofeos')}</span>
        </div>
        {stats.trophyList.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {stats.trophyList.map((name, i) => (
              <span
                key={`${name}_${i}`}
                className="px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-500/35 text-amber-300 text-[11px] font-bold"
              >
                🏆 {tr(name)}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-slate-400">
            {tx(
              'リーグ戦やカップ戦で優勝すると、ここにトロフィーと年度が永久記録されます。',
              'League and cup titles are permanently enshrined here.',
              'Los títulos de liga y copa quedarán registrados aquí.'
            )}
          </p>
        )}
      </div>
    </div>
  );
};
