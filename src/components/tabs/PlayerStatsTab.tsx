import React, { useState, useMemo } from 'react';
import { GameWorldState, LeagueKey, Player, Position } from '../../types/game';
import { generateBallonDorCandidates } from '../../engine/ballonDorEngine';
import { 
  Trophy, Search, Shield, Zap, Flame, Award, 
  ExternalLink, X, TrendingUp, AlertTriangle
} from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import { matchesPlayerSearch } from '../../utils/entitySearch';
import { AbstractPlayerAvatar, PositionPictogram } from '../common/FootballVisuals';

interface Props {
  state: GameWorldState;
  onSelectPlayer?: (playerId: string) => void;
}

const STATS_LEAGUES: { key: LeagueKey | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'j1-league', label: 'J1' },
  { key: 'j2-league', label: 'J2' },
  { key: 'j3-league', label: 'J3' },
  { key: 'premier-league', label: 'Premier League' },
  { key: 'laliga', label: 'LaLiga' },
  { key: 'bundesliga', label: 'Bundesliga' },
  { key: 'serie-a', label: 'Serie A' },
  { key: 'ligue-1', label: 'Ligue 1' },
  { key: 'super-lig', label: 'Süper Lig' },
  { key: 'primeira-liga', label: 'Liga Portugal' },
  { key: 'eredivisie', label: 'Eredivisie' },
  { key: 'pro-league', label: 'Belgian Pro League' },
  { key: 'championship', label: 'Championship' },
  { key: 'segunda-division', label: 'Segunda División' },
  { key: '2-bundesliga', label: '2. Bundesliga' },
  { key: 'serie-b', label: 'Serie B' },
  { key: 'ligue-2', label: 'Ligue 2' }
];

export type CompetitionScope = 'total' | 'league' | 'domestic_cup' | 'ucl' | 'uel' | 'uecl' | 'national_team' | 'past' | 'career';

interface StatsRankTableProps {
  title: string;
  subtitle?: string;
  players: any[];
  highlight: 'goals' | 'assists' | 'rating' | 'minutes' | 'cards' | 'cs' | 'saves';
  onInspect: (p: Player) => void;
  userClubId?: string | null;
  clubs: Record<string, any>;
}

const StatsRankTable: React.FC<StatsRankTableProps> = ({
  title,
  subtitle,
  players,
  highlight,
  onInspect,
  userClubId,
  clubs
}) => {
  const { tx, tr, localizePlayer } = useI18n();
  const maxHighlightVal = useMemo(() => {
    const getVal = (st: any) => {
      if (highlight === 'goals') return st?.goals || 0;
      if (highlight === 'assists') return st?.assists || 0;
      if (highlight === 'minutes') return st?.minutes || 0;
      if (highlight === 'cs') return st?.cleanSheets || 0;
      if (highlight === 'saves') return st?.saves || 0;
      return 1;
    };
    return Math.max(1, ...players.map(p => getVal(p.currentScopedStats)));
  }, [players, highlight]);

  return (
    <div className="bg-[#121926] border border-white/[0.08] rounded-2xl overflow-hidden shadow-xl">
      <div className="p-4 bg-[#0e1420]/65 border-b border-white/[0.08] flex items-center justify-between text-xs font-bold text-slate-300">
        <span>{title}</span>
        <span className="text-slate-500 font-mono">{subtitle || tx('選手をクリックして詳細プロフィール表示', 'Click player for profile', 'Clic para ver perfil')}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#0b0f17]/40 text-slate-400 font-mono text-[11px] border-b border-white/[0.08]">
            <tr>
              <th className="py-3 px-2 text-center w-12">{tx('順位', 'Rank', 'Pos')}</th>
              <th className="py-3 px-3">{tx('選手名', 'Player', 'Jugador')}</th>
              <th className="py-3 px-3">{tx('所属クラブ', 'Club', 'Club')}</th>
              <th className="py-3 px-2 text-center">Pos</th>
              <th className="py-3 px-2 text-center">{tx('出場', 'Apps', 'PJ')}</th>
              <th className="py-3 px-2 text-center">{tx('先発', 'Starts', 'Tit')}</th>
              <th className="py-3 px-2 text-center">{tx('途中', 'Subs', 'Sup')}</th>
              <th className="py-3 px-2 text-center">{tx('時間', 'Mins', 'Min')}</th>
              <th className={`py-3 px-2 text-center ${highlight === 'goals' ? 'text-emerald-400 font-bold' : ''}`}>{tx('得点', 'Goals', 'Goles')}</th>
              <th className={`py-3 px-2 text-center ${highlight === 'assists' ? 'text-blue-400 font-bold' : ''}`}>{tx('アシスト', 'Ast', 'Asis')}</th>
              <th className={`py-3 px-2 text-center ${highlight === 'rating' ? 'text-amber-300 font-bold' : ''}`}>{tx('評価', 'Rating', 'Nota')}</th>
              <th className="py-3 px-2 text-center text-slate-400">{tx('最高/最低', 'Hi/Lo', 'Máx/Mín')}</th>
              <th className="py-3 px-2 text-center text-amber-300">MOTM</th>
              <th className="py-3 px-1.5 text-center text-amber-300">🟨</th>
              <th className="py-3 px-1.5 text-center text-rose-400">🟥</th>
              <th className={`py-3 px-2 text-center ${highlight === 'cs' ? 'text-teal-400 font-bold' : 'text-teal-300'}`}>CS</th>
              <th className={`py-3 px-2 text-center ${highlight === 'saves' ? 'text-indigo-400 font-bold' : 'text-indigo-300'}`}>SV</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {players.slice(0, 30).map((p, idx) => {
              const club = clubs[p.clubId];
              const isUserPlayer = p.clubId === userClubId;
              const st = p.currentScopedStats || {};
              const subs = st.subAppearances ?? Math.max(0, (st.appearances || 0) - (st.starts || 0));

              return (
                <tr
                  key={p.id}
                  onClick={() => onInspect(p)}
                  className={`cursor-pointer transition-colors ${
                    isUserPlayer ? 'bg-emerald-950/20 text-emerald-300 font-semibold' : 'hover:bg-slate-800/30 text-slate-300'
                  }`}
                >
                  <td className="py-2.5 px-2 text-center font-mono font-bold tabular-nums">
                    {idx === 0 ? '🥇 1' : idx === 1 ? '🥈 2' : idx === 2 ? '🥉 3' : idx + 1}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-white hover:text-emerald-400 transition-colors whitespace-nowrap">
                        {localizePlayer(p.name)}
                      </span>
                      {p.isLoaned && (
                        <span className="text-[10px] font-mono text-sky-400">
                          · {tx('ローン', 'Loan', 'Cesión')}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300 truncate max-w-[130px]">
                    {club ? tr(club.name) : p.clubId}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono font-bold text-slate-400">
                    <span className="inline-flex items-center justify-center gap-1">
                      <PositionPictogram position={p.position} className="w-3.5 h-3.5 shrink-0" />
                      <span>{p.position}</span>
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono font-bold tabular-nums">{st.appearances || 0}</td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-400 tabular-nums">{st.starts || 0}</td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-500 tabular-nums">{subs}</td>
                  <td className={`py-2.5 px-2 text-center font-mono tabular-nums ${highlight === 'minutes' ? 'font-black text-emerald-400 text-sm' : 'text-slate-300'}`}>
                    <div>{st.minutes || 0}{tx('分', 'm', 'm')}</div>
                    {highlight === 'minutes' && (
                      <div className="w-12 h-1 bg-slate-800 rounded-full mx-auto mt-0.5 overflow-hidden">
                        <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${Math.min(100, Math.round(((st.minutes || 0) / maxHighlightVal) * 100))}%` }} />
                      </div>
                    )}
                  </td>
                  <td className={`py-2.5 px-2 text-center font-mono font-black tabular-nums ${highlight === 'goals' ? 'text-emerald-400 text-sm' : 'text-slate-200'}`}>
                    <div>{st.goals || 0}</div>
                    {highlight === 'goals' && (
                      <div className="w-10 h-1 bg-slate-800 rounded-full mx-auto mt-0.5 overflow-hidden">
                        <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${Math.min(100, Math.round(((st.goals || 0) / maxHighlightVal) * 100))}%` }} />
                      </div>
                    )}
                  </td>
                  <td className={`py-2.5 px-2 text-center font-mono font-black tabular-nums ${highlight === 'assists' ? 'text-blue-400 text-sm' : 'text-slate-200'}`}>
                    <div>{st.assists || 0}</div>
                    {highlight === 'assists' && (
                      <div className="w-10 h-1 bg-slate-800 rounded-full mx-auto mt-0.5 overflow-hidden">
                        <div className="h-full bg-blue-400 rounded-full" style={{ width: `${Math.min(100, Math.round(((st.assists || 0) / maxHighlightVal) * 100))}%` }} />
                      </div>
                    )}
                  </td>
                  <td className={`py-2.5 px-2 text-center font-mono font-bold tabular-nums ${highlight === 'rating' ? 'text-amber-300 text-sm' : 'text-slate-300'}`}>
                    {st.avgRating && st.avgRating > 0 ? st.avgRating.toFixed(2) : '-'}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                    {st.highestRating ? st.highestRating.toFixed(1) : '-'} / {st.lowestRating ? st.lowestRating.toFixed(1) : '-'}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono font-bold text-amber-300 tabular-nums">
                    {st.motmAwards || 0}
                  </td>
                  <td className={`py-2.5 px-1.5 text-center font-mono font-bold tabular-nums ${highlight === 'cards' ? 'text-amber-300 text-sm' : 'text-amber-300/80'}`}>
                    {st.yellowCards || 0}
                  </td>
                  <td className={`py-2.5 px-1.5 text-center font-mono font-bold tabular-nums ${highlight === 'cards' ? 'text-rose-400 text-sm' : 'text-rose-400/80'}`}>
                    {st.redCards || 0}
                  </td>
                  <td className={`py-2.5 px-2 text-center font-mono font-bold tabular-nums ${highlight === 'cs' ? 'text-teal-400 text-sm' : 'text-teal-300'}`}>
                    <div>{st.cleanSheets || 0}</div>
                    {highlight === 'cs' && (
                      <div className="w-10 h-1 bg-slate-800 rounded-full mx-auto mt-0.5 overflow-hidden">
                        <div className="h-full bg-teal-400 rounded-full" style={{ width: `${Math.min(100, Math.round(((st.cleanSheets || 0) / maxHighlightVal) * 100))}%` }} />
                      </div>
                    )}
                  </td>
                  <td className={`py-2.5 px-2 text-center font-mono font-bold tabular-nums ${highlight === 'saves' ? 'text-indigo-400 text-sm' : 'text-indigo-300'}`}>
                    <div>{st.saves || 0}</div>
                    {highlight === 'saves' && (
                      <div className="w-10 h-1 bg-slate-800 rounded-full mx-auto mt-0.5 overflow-hidden">
                        <div className="h-full bg-indigo-400 rounded-full" style={{ width: `${Math.min(100, Math.round(((st.saves || 0) / maxHighlightVal) * 100))}%` }} />
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const PlayerStatsTab: React.FC<Props> = ({ state, onSelectPlayer }) => {
  const { tx, tr, localizeComp, localizeNat, localizePlayer } = useI18n();
  const [selectedLeague, setSelectedLeague] = useState<LeagueKey | 'all'>('all');
  const [activeCategory, setActiveCategory] = useState<'scorers' | 'assists' | 'gk' | 'ratings' | 'minutes' | 'cards' | 'ballondor'>('scorers');
  const [competitionScope, setCompetitionScope] = useState<CompetitionScope>('total');
  const [selectedPastSeason, setSelectedPastSeason] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectingPlayer, setInspectingPlayer] = useState<Player | null>(null);

  // Discover all past seasons archived in player records
  const availablePastSeasons = useMemo(() => {
    const sSet = new Set<string>();
    Object.values(state.players).forEach(p => {
      (p.seasonHistory || []).forEach(h => {
        if (h.seasonId) sSet.add(h.seasonId);
      });
    });
    return Array.from(sSet).sort().reverse();
  }, [state.players]);

  // Set default past season if available
  React.useEffect(() => {
    if (availablePastSeasons.length > 0 && !selectedPastSeason) {
      setSelectedPastSeason(availablePastSeasons[0]);
    }
  }, [availablePastSeasons, selectedPastSeason]);

  const matchesCompetitionFilter = (compId: string, filter: 'league' | 'domestic_cup' | 'ucl' | 'uel' | 'uecl'): boolean => {
    const lower = compId.toLowerCase();
    if (filter === 'ucl') {
      return lower === 'ucl' || lower.includes('champions-league') || lower.includes('champions_league');
    }
    if (filter === 'uel') {
      return lower === 'uel' || lower.includes('europa-league') || lower.includes('europa_league');
    }
    if (filter === 'uecl') {
      return lower === 'uecl' || lower.includes('conference-league') || lower.includes('conference_league');
    }
    if (filter === 'domestic_cup') {
      return (
        !lower.includes('ucl') &&
        !lower.includes('uel') &&
        !lower.includes('uecl') &&
        !lower.includes('champions') &&
        !lower.includes('conference') &&
        (
          lower.includes('cup') ||
          lower.includes('pokal') ||
          lower.includes('copa') ||
          lower.includes('coppa') ||
          lower.includes('coupe') ||
          lower.includes('emperor') ||
          lower.includes('trophy') ||
          lower.includes('shield') ||
          lower.includes('supercup')
        )
      );
    }
    if (filter === 'league') {
      return (
        !matchesCompetitionFilter(compId, 'ucl') &&
        !matchesCompetitionFilter(compId, 'uel') &&
        !matchesCompetitionFilter(compId, 'uecl') &&
        !matchesCompetitionFilter(compId, 'domestic_cup') &&
        compId !== 'pre-season'
      );
    }
    return true;
  };

  // Helper to extract stats according to competitionScope
  const getScopedPlayerStats = (p: Player) => {
    let rawStats: {
      appearances: number;
      starts: number;
      subAppearances?: number;
      minutes: number;
      goals: number;
      assists: number;
      cleanSheets: number;
      yellowCards: number;
      redCards: number;
      avgRating: number;
      highestRating?: number;
      lowestRating?: number;
      motmAwards?: number;
      saves: number;
      goalsConceded: number;
    };

    if (competitionScope === 'national_team') {
      const nt = p.nationalStats;
      return nt
        ? {
            appearances: nt.appearances || 0,
            starts: nt.starts || 0,
            subAppearances: nt.subAppearances ?? Math.max(0, (nt.appearances || 0) - (nt.starts || 0)),
            minutes: nt.minutes || 0,
            goals: nt.goals || 0,
            assists: nt.assists || 0,
            cleanSheets: nt.cleanSheets || 0,
            yellowCards: nt.yellowCards || 0,
            redCards: nt.redCards || 0,
            avgRating: nt.avgRating || 0,
            highestRating: nt.highestRating,
            lowestRating: nt.lowestRating,
            motmAwards: nt.motmAwards || 0,
            saves: nt.saves || 0,
            goalsConceded: nt.goalsConceded || 0
          }
        : { appearances: 0, starts: 0, subAppearances: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0, motmAwards: 0, saves: 0, goalsConceded: 0 };
    }

    if (competitionScope === 'total') {
      rawStats = p.stats
        ? {
            ...p.stats,
            subAppearances: p.stats.subAppearances ?? Math.max(0, (p.stats.appearances || 0) - (p.stats.starts || 0)),
            saves: p.stats.saves || 0,
            goalsConceded: p.stats.goalsConceded || 0
          }
        : { appearances: 0, starts: 0, subAppearances: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0, motmAwards: 0, saves: 0, goalsConceded: 0 };
      return rawStats;
    }

    if (competitionScope === 'past') {
      const hist = (p.seasonHistory || []).find(h => h.seasonId === (selectedPastSeason || availablePastSeasons[0]));
      return hist ? {
        appearances: hist.appearances || 0,
        starts: hist.starts || 0,
        minutes: hist.minutes || 0,
        goals: hist.goals || 0,
        assists: hist.assists || 0,
        cleanSheets: hist.cleanSheets || 0,
        yellowCards: hist.yellowCards || 0,
        redCards: hist.redCards || 0,
        avgRating: hist.avgRating || 0,
        saves: hist.saves || 0,
        goalsConceded: hist.goalsConceded || 0
      } : { appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0, saves: 0, goalsConceded: 0 };
    }

    if (competitionScope === 'career') {
      const historyList = p.seasonHistory || [];
      const totApps = (p.stats?.appearances || 0) + historyList.reduce((acc, h) => acc + (h.appearances || 0), 0);
      const totStarts = (p.stats?.starts || 0) + historyList.reduce((acc, h) => acc + (h.starts || 0), 0);
      const totMinutes = (p.stats?.minutes || 0) + historyList.reduce((acc, h) => acc + (h.minutes || 0), 0);
      const totGoals = (p.stats?.goals || 0) + historyList.reduce((acc, h) => acc + (h.goals || 0), 0);
      const totAssists = (p.stats?.assists || 0) + historyList.reduce((acc, h) => acc + (h.assists || 0), 0);
      const totClean = (p.stats?.cleanSheets || 0) + historyList.reduce((acc, h) => acc + (h.cleanSheets || 0), 0);
      const totYellow = (p.stats?.yellowCards || 0) + historyList.reduce((acc, h) => acc + (h.yellowCards || 0), 0);
      const totRed = (p.stats?.redCards || 0) + historyList.reduce((acc, h) => acc + (h.redCards || 0), 0);
      const weightedSum = ((p.stats?.avgRating || 0) * (p.stats?.appearances || 0)) +
        historyList.reduce((acc, h) => acc + ((h.avgRating || 0) * (h.appearances || 0)), 0);
      const avgR = totApps > 0 ? +(weightedSum / totApps).toFixed(2) : 0;
      const totSaves = (p.stats?.saves || 0) + historyList.reduce((acc, h) => acc + (h.saves || 0), 0);
      const totConceded = (p.stats?.goalsConceded || 0) + historyList.reduce((acc, h) => acc + (h.goalsConceded || 0), 0);

      return {
        appearances: totApps,
        starts: totStarts,
        minutes: totMinutes,
        goals: totGoals,
        assists: totAssists,
        cleanSheets: totClean,
        yellowCards: totYellow,
        redCards: totRed,
        avgRating: avgR,
        saves: totSaves,
        goalsConceded: totConceded
      };
    }

    // Specific Competition Category (league, domestic_cup, ucl, uel, uecl)
    const compStatsMap = p.competitionStats || {};
    let filteredApps = 0;
    let filteredStarts = 0;
    let filteredMins = 0;
    let filteredGoals = 0;
    let filteredAssists = 0;
    let filteredCS = 0;
    let filteredYellow = 0;
    let filteredRed = 0;
    let weightedRating = 0;
    let filteredSaves = 0;
    let filteredConceded = 0;

    let filteredSubApps = 0;
    let filteredMotm = 0;
    let filteredHighest: number | undefined;
    let filteredLowest: number | undefined;

    Object.entries(compStatsMap).forEach(([compId, cs]) => {
      if (cs && matchesCompetitionFilter(compId, competitionScope)) {
        filteredApps += cs.appearances || 0;
        filteredStarts += cs.starts || 0;
        filteredSubApps += cs.subAppearances ?? Math.max(0, (cs.appearances || 0) - (cs.starts || 0));
        filteredMins += cs.minutes || 0;
        filteredGoals += cs.goals || 0;
        filteredAssists += cs.assists || 0;
        filteredCS += cs.cleanSheets || 0;
        filteredYellow += cs.yellowCards || 0;
        filteredRed += cs.redCards || 0;
        filteredSaves += cs.saves || 0;
        filteredConceded += cs.goalsConceded || 0;
        filteredMotm += cs.motmAwards || 0;
        if (cs.highestRating) filteredHighest = Math.max(filteredHighest || 0, cs.highestRating);
        if (cs.lowestRating) filteredLowest = filteredLowest ? Math.min(filteredLowest, cs.lowestRating) : cs.lowestRating;
        weightedRating += (cs.avgRating || 0) * (cs.appearances || 0);
      }
    });

    if (Object.keys(compStatsMap).length === 0 && competitionScope === 'league' && (p.stats?.appearances || 0) > 0) {
      rawStats = {
        ...p.stats,
        subAppearances: p.stats.subAppearances ?? Math.max(0, (p.stats.appearances || 0) - (p.stats.starts || 0)),
        saves: p.stats.saves || 0,
        goalsConceded: p.stats.goalsConceded || 0
      };
    } else {
      rawStats = {
        appearances: filteredApps,
        starts: filteredStarts,
        subAppearances: filteredSubApps,
        minutes: filteredMins,
        goals: filteredGoals,
        assists: filteredAssists,
        cleanSheets: filteredCS,
        yellowCards: filteredYellow,
        redCards: filteredRed,
        avgRating: filteredApps > 0 ? +(weightedRating / filteredApps).toFixed(2) : 0,
        highestRating: filteredHighest,
        lowestRating: filteredLowest,
        motmAwards: filteredMotm,
        saves: filteredSaves,
        goalsConceded: filteredConceded
      };
    }
    return rawStats;
  };

  // Filter players by league & search with scoped stats
  const filteredPlayers = useMemo(() => {
    return Object.values(state.players)
      .filter(p => {
        if (p.clubId === 'free_agent' || p.id.startsWith('euro_synth_') || p.id.startsWith('nt_sim_')) return false;
        const club = state.clubs[p.clubId];
        if (!club || club.id.startsWith('nt_')) return false;

        // League filter (Group B UEFA clubs shown under 'all' or european cup scopes)
        if (selectedLeague !== 'all' && club.league !== selectedLeague) {
          return false;
        }

        // Multilingual search query
        if (searchQuery.trim()) {
          const parentClubName = p.parentClubId ? state.clubs[p.parentClubId]?.name : undefined;
          return matchesPlayerSearch(searchQuery, p, club, [parentClubName]);
        }

        return true;
      })
      .map(p => ({
        ...p,
        currentScopedStats: getScopedPlayerStats(p)
      }));
  }, [state.players, state.clubs, selectedLeague, searchQuery, competitionScope, selectedPastSeason, availablePastSeasons]);

  // Rankings using currentScopedStats (tie-break by OVR so kickoff shows all leagues)
  const topScorers = useMemo(() => {
    return [...filteredPlayers]
      .filter(p => p.position !== 'GK')
      .sort((a, b) =>
        (b.currentScopedStats.goals || 0) - (a.currentScopedStats.goals || 0) ||
        (b.currentScopedStats.avgRating || 0) - (a.currentScopedStats.avgRating || 0) ||
        b.ovr - a.ovr
      );
  }, [filteredPlayers]);

  const topAssists = useMemo(() => {
    return [...filteredPlayers]
      .filter(p => p.position !== 'GK')
      .sort((a, b) =>
        (b.currentScopedStats.assists || 0) - (a.currentScopedStats.assists || 0) ||
        (b.currentScopedStats.avgRating || 0) - (a.currentScopedStats.avgRating || 0) ||
        b.ovr - a.ovr
      );
  }, [filteredPlayers]);

  const topGKs = useMemo(() => {
    return [...filteredPlayers]
      .filter(p => p.position === 'GK')
      .map(gk => {
        const apps = gk.currentScopedStats.appearances || 0;
        const cs = gk.currentScopedStats.cleanSheets || 0;
        const saves = gk.currentScopedStats.saves || Math.round(apps * 3.4);
        const conceded = gk.currentScopedStats.goalsConceded || Math.max(0, Math.round(apps * 1.2 - cs));
        const concededPerMatch = apps > 0 ? (conceded / apps).toFixed(2) : '0.00';
        return {
          ...gk,
          derivedSaves: saves,
          derivedConceded: Math.round(conceded),
          derivedConcededRate: concededPerMatch
        };
      })
      .sort((a, b) => (b.currentScopedStats.cleanSheets || 0) - (a.currentScopedStats.cleanSheets || 0) || b.derivedSaves - a.derivedSaves);
  }, [filteredPlayers]);

  const topRatings = useMemo(() => {
    return [...filteredPlayers]
      .filter(p => (p.currentScopedStats.appearances || 0) >= 1)
      .sort((a, b) => (b.currentScopedStats.avgRating || 0) - (a.currentScopedStats.avgRating || 0));
  }, [filteredPlayers]);

  const topMinutes = useMemo(() => {
    return [...filteredPlayers]
      .sort((a, b) => (b.currentScopedStats.minutes || 0) - (a.currentScopedStats.minutes || 0));
  }, [filteredPlayers]);

  const topCards = useMemo(() => {
    return [...filteredPlayers]
      .map(p => ({
        ...p,
        totalCardsScore: (p.currentScopedStats.redCards || 0) * 3 + (p.currentScopedStats.yellowCards || 0)
      }))
      .filter(p => p.totalCardsScore > 0)
      .sort((a, b) => b.totalCardsScore - a.totalCardsScore);
  }, [filteredPlayers]);

  // Ballon d'Or Candidates
  const ballonDorCandidates = useMemo(() => {
    if (state.ballonDorRankings && state.ballonDorRankings.length > 0) {
      return state.ballonDorRankings;
    }
    return generateBallonDorCandidates(state);
  }, [state.ballonDorRankings, state]);

  return (
    <div className="space-y-5 pb-20">
      
      {/* Header & Controls */}
      <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="text-xl font-bold text-white font-display">{tx('個人成績・ランキング', 'Player Stats & Rankings', 'Estadísticas y Rankings')}</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {tx(
              '得点王・アシスト・守護神GK・出場時間・警告数およびバロンドール年間オッズ予想です。',
              'Top scorers, assists, goalkeepers, minutes played, discipline, and annual Ballon d\'Or odds.',
              'Máximos goleadores, asistencias, porteros, minutos jugados, tarjetas y pronóstico del Balón de Oro.'
            )}
          </p>
        </div>

        {/* Search Input Box */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tx('選手名・クラブ名で検索...', 'Search player or club...', 'Buscar jugador o club...')}
            className="w-full bg-[#0b0f17] border border-white/[0.08] rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Competition Scopes */}
      <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-3.5 shadow-md space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-slate-400 mr-1 shrink-0">{tx('大会別成績:', 'Competition:', 'Competición:')}</span>
            {[
              { key: 'total', label: tx('今シーズン通算', 'Season Total', 'Total Temporada') },
              { key: 'league', label: tx('リーグ戦', 'League', 'Liga') },
              { key: 'domestic_cup', label: tx('国内カップ戦', 'Domestic Cup', 'Copa Nacional') },
              { key: 'ucl', label: 'CL' },
              { key: 'uel', label: 'EL' },
              { key: 'uecl', label: 'ECL' },
              { key: 'national_team', label: tx('代表戦', 'National Team', 'Selección') },
              { key: 'past', label: tx('過去シーズン', 'Past Seasons', 'Temporadas Pasadas') },
              { key: 'career', label: tx('キャリア通算', 'Career Total', 'Total Carrera') }
            ].map(tab => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCompetitionScope(tab.key as CompetitionScope)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                  competitionScope === tab.key
                    ? 'bg-blue-600 text-white shadow-md ring-1 ring-emerald-400'
                    : 'bg-[#0b0f17] text-slate-400 hover:text-white border border-white/[0.08]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {competitionScope === 'past' && availablePastSeasons.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-mono">{tx('シーズン選択:', 'Season:', 'Temporada:')}</span>
              <select
                value={selectedPastSeason}
                onChange={(e) => setSelectedPastSeason(e.target.value)}
                className="bg-[#0b0f17] border border-white/[0.10] text-white text-xs font-mono font-bold rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-blue-500"
              >
                {availablePastSeasons.map(s => (
                  <option key={s} value={s}>{tx(`${s} シーズン`, `Season ${s}`, `Temporada ${s}`)}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="text-[11px] text-slate-400 font-mono">
          {competitionScope === 'total' && tx('※ 今季の全クラブ公式戦（リーグ戦・国内カップ戦・欧州カップ戦）合算個人スタッツ', '• Combined stats across all official club competitions this season (league, domestic cups, continental cups).', '• Estadísticas combinadas de todas las competiciones oficiales de club esta temporada.')}
          {competitionScope === 'league' && tx('※ 国内リーグ戦のみの個人スタッツ', '• Domestic league competition stats only.', '• Estadísticas exclusivas de la liga nacional.')}
          {competitionScope === 'domestic_cup' && tx('※ 国内カップ戦（FAカップ、カラバオ杯、コパ等）のみの個人スタッツ', '• Domestic cup stats only (FA Cup, Carabao Cup, Copa, etc.).', '• Estadísticas exclusivas de copas nacionales.')}
          {competitionScope === 'ucl' && tx('※ UEFAチャンピオンズリーグ（CL・グループB強豪クラブ含む）のみの個人スタッツ', '• UEFA Champions League (UCL) stats only.', '• Estadísticas exclusivas de la UEFA Champions League.')}
          {competitionScope === 'uel' && tx('※ UEFAヨーロッパリーグ（EL・グループBクラブ含む）のみの個人スタッツ', '• UEFA Europa League (UEL) stats only.', '• Estadísticas exclusivas de la UEFA Europa League.')}
          {competitionScope === 'uecl' && tx('※ UEFAカンファレンスリーグ（ECL・グループBクラブ含む）のみの個人スタッツ', '• UEFA Conference League (UECL) stats only.', '• Estadísticas exclusivas de la UEFA Conference League.')}
          {competitionScope === 'national_team' && tx('※ A代表（W杯・大陸選手権・親善試合）での通算個人スタッツ（クラブ成績と完全分離）', '• Senior national team stats (World Cup, continental tournaments, friendlies), kept separate from club records.', '• Estadísticas con la selección absoluta (Mundial, torneos continentales, amistosos), separadas del club.')}
          {competitionScope === 'past' && tx('※ 過去シーズン確定アーカイブスタッツ', '• Archived stats from completed past seasons.', '• Estadísticas archivadas de temporadas pasadas.')}
          {competitionScope === 'career' && tx('※ 全キャリア通算公式戦の累計個人スタッツ', '• Cumulative official career statistics across all seasons.', '• Estadísticas oficiales acumuladas de toda la carrera.')}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveCategory('scorers')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeCategory === 'scorers' ? 'bg-blue-600 text-white shadow-md' : 'bg-[#121926] border border-white/[0.08] text-slate-300 hover:text-white'
          }`}
        >
          ⚽ {tx('得点ランキング', 'Top Scorers', 'Goleadores')}
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('assists')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeCategory === 'assists' ? 'bg-blue-600 text-white shadow-md' : 'bg-[#121926] border border-white/[0.08] text-slate-300 hover:text-white'
          }`}
        >
          🎯 {tx('アシスト', 'Assists', 'Asistencias')}
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('gk')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeCategory === 'gk' ? 'bg-blue-600 text-white shadow-md' : 'bg-[#121926] border border-white/[0.08] text-slate-300 hover:text-white'
          }`}
        >
          🧤 {tx('GKランキング', 'Goalkeepers', 'Porteros')}
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('ratings')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeCategory === 'ratings' ? 'bg-blue-600 text-white shadow-md' : 'bg-[#121926] border border-white/[0.08] text-slate-300 hover:text-white'
          }`}
        >
          ⭐ {tx('平均評価点', 'Avg Rating', 'Valoración Media')}
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('minutes')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeCategory === 'minutes' ? 'bg-blue-600 text-white shadow-md' : 'bg-[#121926] border border-white/[0.08] text-slate-300 hover:text-white'
          }`}
        >
          ⏱️ {tx('出場時間', 'Minutes Played', 'Minutos')}
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('cards')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeCategory === 'cards' ? 'bg-blue-600 text-white shadow-md' : 'bg-[#121926] border border-white/[0.08] text-slate-300 hover:text-white'
          }`}
        >
          🟨🟥 {tx('警告・退場', 'Cards', 'Tarjetas')}
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('ballondor')}
          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
            activeCategory === 'ballondor' ? 'bg-amber-400 text-slate-950 font-black shadow-lg shadow-amber-500/20' : 'bg-[#121926] border border-amber-500/30 text-amber-300 hover:bg-slate-800'
          }`}
        >
          <span>🏆</span>
          <span>{tx('バロンドール予想・オッズ', "Ballon d'Or Odds", 'Balón de Oro')}</span>
        </button>
      </div>

      {/* Sub-Filters: League Selector (ALL 17 leagues including J3, Süper Lig, Portugal, Netherlands, Belgium, 2nd divisions) */}
      {activeCategory !== 'ballondor' && (
        <div className="flex flex-col gap-2.5 bg-[#0e1420] p-3 rounded-2xl border border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-400 shrink-0">
              {tx('対象リーグ', 'League', 'Liga')} ({STATS_LEAGUES.length - 1})
            </span>
            <select
              value={selectedLeague}
              onChange={(e) => setSelectedLeague(e.target.value as LeagueKey | 'all')}
              className="bg-[#121926] border border-white/[0.1] text-white text-xs font-semibold rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500 max-w-[230px]"
            >
              {STATS_LEAGUES.map(l => (
                <option key={l.key} value={l.key}>
                  {l.key === 'all' ? tx('全リーグ', 'All Leagues', 'Todas las Ligas') : localizeComp(l.key)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {STATS_LEAGUES.map(l => (
              <button
                key={l.key}
                type="button"
                onClick={() => setSelectedLeague(l.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  selectedLeague === l.key
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#121926] border border-white/[0.06] text-slate-400 hover:text-white'
                }`}
              >
                {l.key === 'all' ? tx('全リーグ', 'All', 'Todas') : localizeComp(l.key)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 1. TOP SCORERS */}
      {activeCategory === 'scorers' && (
        <StatsRankTable
          title={tx('得点ランキング TOP 30 (ゴール数・決定力)', 'Top Scorers TOP 30 (Goals & Finishing)', 'Máximos Goleadores TOP 30')}
          subtitle={tx('選手をクリックして詳細プロフィール表示', 'Click a player to view profile', 'Haz clic en un jugador para ver su perfil')}
          players={topScorers}
          highlight="goals"
          onInspect={setInspectingPlayer}
          userClubId={state.userClubId}
          clubs={state.clubs}
        />
      )}

      {/* 2. TOP ASSISTS */}
      {activeCategory === 'assists' && (
        <StatsRankTable
          title={tx('アシストランキング TOP 30 (チャンスメイク・パス配給)', 'Top Assists TOP 30 (Playmaking)', 'Máximos Asistentes TOP 30')}
          subtitle={tx('選手をクリックして詳細プロフィール表示', 'Click a player to view profile', 'Haz clic en un jugador para ver su perfil')}
          players={topAssists}
          highlight="assists"
          onInspect={setInspectingPlayer}
          userClubId={state.userClubId}
          clubs={state.clubs}
        />
      )}

      {/* 3. GK RANKING */}
      {activeCategory === 'gk' && (
        <StatsRankTable
          title={tx('GKランキング TOP 30 (クリーンシート数・セーブ数・守護神)', 'Goalkeeper Ranking TOP 30 (Clean Sheets & Saves)', 'Ranking de Porteros TOP 30')}
          subtitle={tx('選手をクリックして詳細プロフィール表示', 'Click a player to view profile', 'Haz clic en un jugador para ver su perfil')}
          players={topGKs}
          highlight="cs"
          onInspect={setInspectingPlayer}
          userClubId={state.userClubId}
          clubs={state.clubs}
        />
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* 4. BALLON D'OR PREDICTIONS & ODDS (バロンドール予想・オッズ) */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {activeCategory === 'ballondor' && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-amber-950/40 via-slate-900 to-amber-950/40 border border-amber-500/40 rounded-2xl p-5 shadow-2xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-3xl shadow-inner">
                  🏆
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-black text-white font-display">{tx('バロンドール年間予想・オッズ', "Ballon d'Or Predictions & Odds", 'Predicciones y Cuotas del Balón de Oro')}</h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-400 text-slate-950 whitespace-nowrap">
                      {tx('欧州30名ノミネート', '30 European Nominees', '30 Nominados de Europa')}
                    </span>
                  </div>
                  <p className="text-xs text-amber-200/80 mt-1">
                    {tx(
                      '欧州主要リーグ所属選手を対象に、ゴール・アシスト・平均評価点・タイトル獲得実績からAIが受賞確率（％）をリアルタイム算出。',
                      'Real-time award probabilities calculated from goals, assists, average rating, and trophies across major European leagues.',
                      'Probabilidades calculadas en tiempo real según goles, asistencias, valoración media y títulos en ligas europeas.'
                    )}
                  </p>
                </div>
              </div>

              {state.ballonDorWinnerAnnounced && (
                <div className="bg-amber-400/10 border border-amber-400/40 px-4 py-2 rounded-2xl flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-400" />
                  <div>
                    <span className="text-[10px] text-amber-300 block font-bold">{tx('年間最優秀選手（バロンドール受賞）', "Ballon d'Or Winner", 'Ganador del Balón de Oro')}</span>
                    <span className="text-xs font-black text-white">
                      {state.players[state.ballonDorWinnerId || '']?.name
                        ? localizePlayer(state.players[state.ballonDorWinnerId || ''].name)
                        : tx('発表済み', 'Announced', 'Anunciado')}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Candidates Table */}
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl overflow-hidden shadow-xl">
            <div className="p-4 bg-[#0e1420]/65 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-amber-300">{tx('バロンドール候補者30名一覧（Jリーグ選手は対象外）', '30 Nominees (Top European Leagues)', 'Lista de 30 Nominados al Balón de Oro')}</span>
              <span className="text-slate-400 font-mono">{tx('11月下旬 パリ・シャトレ座にて授賞式開催', 'Ceremony: Late November · Théâtre du Châtelet, Paris', 'Ceremonia: Finales de noviembre · París')}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#0e1420]/85 text-slate-400 font-mono text-[11px] border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-3 text-center w-12">{tx('予想順位', 'Rank', 'Pos')}</th>
                    <th className="py-3 px-4">{tx('候補選手', 'Player', 'Jugador')}</th>
                    <th className="py-3 px-4">{tx('所属クラブ', 'Club', 'Club')}</th>
                    <th className="py-3 px-3 text-center">{tx('国籍', 'Nat', 'Nac')}</th>
                    <th className="py-3 px-3 text-center">Pos</th>
                    <th className="py-3 px-3 text-center">OVR</th>
                    <th className="py-3 px-3 text-center text-emerald-400 font-bold">{tx('得点', 'Goals', 'Goles')}</th>
                    <th className="py-3 px-3 text-center text-blue-400 font-bold">{tx('アシスト', 'Ast', 'Asist')}</th>
                    <th className="py-3 px-3 text-center">{tx('平均採点', 'Avg', 'Med')}</th>
                    <th className="py-3 px-4 text-center font-black text-amber-300 text-sm">{tx('受賞確率 (%)', 'Win Prob (%)', 'Prob. (%)')}</th>
                    <th className="py-3 px-4">{tx('現地評価・総括', 'Summary', 'Resumen')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {ballonDorCandidates.map((c) => {
                    const isWinner = state.ballonDorWinnerAnnounced && state.ballonDorWinnerId === c.playerId;

                    return (
                      <tr
                        key={c.playerId}
                        className={`transition-colors ${
                          isWinner
                            ? 'bg-amber-950/40 text-amber-200 border-l-4 border-l-amber-400 font-bold'
                            : c.rank <= 3
                            ? 'bg-amber-950/15 text-slate-200 font-semibold'
                            : 'hover:bg-slate-800/30 text-slate-300'
                        }`}
                      >
                        <td className="py-3 px-3 text-center font-mono font-bold text-sm">
                          {c.rank === 1 ? '🥇 1' : c.rank === 2 ? '🥈 2' : c.rank === 3 ? '🥉 3' : c.rank}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white">{localizePlayer(c.playerName)}</span>
                            {isWinner && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-400 text-slate-950 font-black whitespace-nowrap">
                                {tx('受賞決定', 'Winner', 'Ganador')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-300">{tr(c.clubName)}</td>
                        <td className="py-3 px-3 text-center text-slate-400">{localizeNat(c.nationality)}</td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-slate-400">{c.position}</td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-emerald-400">{c.ovr}</td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-emerald-400">{c.goals}</td>
                        <td className="py-3 px-3 text-center font-mono font-bold text-blue-400">{c.assists}</td>
                        <td className="py-3 px-3 text-center font-mono font-semibold">{c.avgRating.toFixed(2)}</td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <span className="font-mono font-black text-amber-300 text-sm">
                              {c.winProbability}%
                            </span>
                            <div className="w-16 bg-[#0b0f17] rounded-full h-1.5 overflow-hidden border border-white/[0.08]">
                              <div
                                className="bg-amber-400 h-full rounded-full"
                                style={{ width: `${Math.min(100, c.winProbability * 2.5)}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[11px] text-slate-400 truncate max-w-[240px]">
                          {tr(c.summary)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. RATINGS / MINUTES / CARDS TABLES */}
      {activeCategory === 'ratings' && (
        <StatsRankTable
          title={tx('平均評価点ランキング TOP 30 (安定した高パフォーマンス)', 'Average Rating TOP 30 (Consistency)', 'Mejor Valoración Media TOP 30')}
          subtitle={tx('選手をクリックして詳細プロフィール表示', 'Click a player to view profile', 'Haz clic en un jugador para ver su perfil')}
          players={topRatings}
          highlight="rating"
          onInspect={setInspectingPlayer}
          userClubId={state.userClubId}
          clubs={state.clubs}
        />
      )}

      {activeCategory === 'minutes' && (
        <StatsRankTable
          title={tx('総出場時間ランキング TOP 30 (鉄人・チームの中核)', 'Total Minutes Played TOP 30', 'Minutos Jugados TOP 30')}
          subtitle={tx('選手をクリックして詳細プロフィール表示', 'Click a player to view profile', 'Haz clic en un jugador para ver su perfil')}
          players={topMinutes}
          highlight="minutes"
          onInspect={setInspectingPlayer}
          userClubId={state.userClubId}
          clubs={state.clubs}
        />
      )}

      {activeCategory === 'cards' && (
        <StatsRankTable
          title={tx('警告・退場数ランキング TOP 30 (激しい守備・規律管理)', 'Cards & Discipline TOP 30', 'Tarjetas y Disciplina TOP 30')}
          subtitle={tx('選手をクリックして詳細プロフィール表示', 'Click a player to view profile', 'Haz clic en un jugador para ver su perfil')}
          players={topCards}
          highlight="cards"
          onInspect={setInspectingPlayer}
          userClubId={state.userClubId}
          clubs={state.clubs}
        />
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* PLAYER DETAIL MODAL */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {inspectingPlayer && (
        <div className="fixed inset-0 bg-[#0e1420]/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl max-w-lg w-full p-6 shadow-2xl relative space-y-4">
            <button
              type="button"
              onClick={() => setInspectingPlayer(null)}
              className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Profile Header */}
            <div className="flex items-center gap-4">
              <AbstractPlayerAvatar
                position={inspectingPlayer.position}
                shirtNumber={inspectingPlayer.shirtNumber}
                primaryColor={state.clubs[inspectingPlayer.clubId]?.primaryColor}
                size="lg"
              />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white">{localizePlayer(inspectingPlayer.name)}</h3>
                  <span className="font-mono text-xs text-slate-400">
                    {inspectingPlayer.shirtNumber >= 1 && inspectingPlayer.shirtNumber <= 99 ? `#${inspectingPlayer.shirtNumber}` : '--'}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {state.clubs[inspectingPlayer.clubId]?.name ? tr(state.clubs[inspectingPlayer.clubId].name) : inspectingPlayer.clubId}
                  {inspectingPlayer.isLoaned && inspectingPlayer.parentClubId && (
                    <span className="text-blue-400 ml-1">
                      ({tx('所属元:', 'Parent Club:', 'Club origen:')} {state.clubs[inspectingPlayer.parentClubId]?.name ? tr(state.clubs[inspectingPlayer.parentClubId].name) : inspectingPlayer.parentClubId})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                  <span>{localizeNat(inspectingPlayer.nationality)}</span>
                  <span>·</span>
                  <span>{tx(`${inspectingPlayer.age}歳`, `Age ${inspectingPlayer.age}`, `${inspectingPlayer.age} años`)} ({inspectingPlayer.birthDate})</span>
                  <span>·</span>
                  <span>{tx('利き足:', 'Foot:', 'Pie:')} {tr(inspectingPlayer.preferredFoot)}</span>
                </div>
              </div>
            </div>

            {/* Attributes Grid */}
            <div className="grid grid-cols-4 gap-2 bg-[#0b0f17] p-3 rounded-2xl border border-white/[0.08] text-center font-mono">
              <div>
                <span className="text-[10px] text-slate-500 block">{tx('総合値 (OVR)', 'OVR', 'MED')}</span>
                <span className="text-base font-black text-emerald-400">{inspectingPlayer.ovr}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">{tx('潜在能力 (POT)', 'POT', 'POT')}</span>
                <span className="text-base font-black text-amber-300">{inspectingPlayer.potential}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">{tx('市場価値', 'Value', 'Valor')}</span>
                <span className="text-xs font-bold text-white">€{((inspectingPlayer.marketValue ?? 0) / 1000000).toFixed(1)}M</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">{tx('週給', 'Wage', 'Salario')}</span>
                <span className="text-xs font-bold text-slate-300">€{((inspectingPlayer.wage ?? 0) / 1000).toFixed(0)}k</span>
              </div>
            </div>

            {/* Stats Breakdown */}
            {(() => {
              const curStats = getScopedPlayerStats(inspectingPlayer);
              const scopeTitles: Record<CompetitionScope, string> = {
                total: tx('2026/27 今シーズン全公式戦通算', '2026/27 All Official Competitions', '2026/27 Todas las Competiciones'),
                league: tx('国内リーグ戦', 'Domestic League', 'Liga Nacional'),
                domestic_cup: tx('国内カップ戦', 'Domestic Cups', 'Copas Nacionales'),
                ucl: 'UEFA Champions League (CL)',
                uel: 'UEFA Europa League (EL)',
                uecl: 'UEFA Conference League (ECL)',
                national_team: tx('代表戦公式記録', 'National Team Official Stats', 'Estadísticas con la Selección'),
                past: tx(`${selectedPastSeason || availablePastSeasons[0] || '過去'} シーズン公式戦アーカイブ`, `${selectedPastSeason || availablePastSeasons[0] || 'Past'} Season Archive`, `Archivo ${selectedPastSeason || availablePastSeasons[0] || 'Pasado'}`),
                career: tx('生涯通算スタッツ (全シーズン公式戦累計)', 'Career Total Official Stats', 'Estadísticas Totales de Carrera')
              };
              const scopeTitle = scopeTitles[competitionScope] || tx('公式戦スタッツ', 'Official Stats', 'Estadísticas Oficiales');

              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-300">{scopeTitle}</h4>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {competitionScope}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-[#0e1420]/65 p-3 rounded-xl border border-white/[0.07] text-xs font-mono">
                    <div>
                      <span className="text-slate-500 text-[10px] block">{tx('出場試合', 'Apps', 'PJ')}</span>
                      <span className="font-bold text-white">{curStats.appearances}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 text-[10px] block">{tx('ゴール', 'Goals', 'Goles')}</span>
                      <span className="font-bold text-emerald-400">{curStats.goals}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 text-[10px] block">{tx('アシスト', 'Assists', 'Asist.')}</span>
                      <span className="font-bold text-blue-400">{curStats.assists}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 text-[10px] block">{tx('平均採点', 'Avg Rating', 'Val. Media')}</span>
                      <span className="font-bold text-white">
                        {curStats.avgRating && curStats.avgRating > 0 ? curStats.avgRating.toFixed(2) : '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 text-[10px] block">{tx('クリーンシート', 'Clean Sheets', 'P. Imbatidas')}</span>
                      <span className="font-bold text-amber-300">{curStats.cleanSheets}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 text-[10px] block">{tx('出場時間', 'Minutes', 'Minutos')}</span>
                      <span className="font-bold text-slate-300">{curStats.minutes} {tx('分', 'm', 'm')}</span>
                    </div>
                  </div>

                  {/* Past Season History Mini Table if present */}
                  {inspectingPlayer.seasonHistory && inspectingPlayer.seasonHistory.length > 0 && (
                    <div className="mt-2 bg-[#0b0f17] p-2.5 rounded-xl border border-white/[0.08] space-y-1">
                      <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">{tx('過去シーズン履歴:', 'Past Season History:', 'Historial de Temporadas:')}</span>
                      <div className="max-h-28 overflow-y-auto divide-y divide-slate-800 text-[11px] font-mono">
                        {inspectingPlayer.seasonHistory.map(h => (
                          <div key={h.seasonId} className="py-1 flex items-center justify-between text-slate-300">
                            <span className="font-bold text-slate-400">{h.seasonId} ({h.clubName || h.clubId})</span>
                            <span>{h.appearances}{tx('試', 'm', 'PJ')} {h.goals}G {h.assists}A ({tx('評:', 'R:', 'Val:')} {h.avgRating > 0 ? h.avgRating.toFixed(1) : '-'})</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Loan info, Special Designated Player, or Type 2 Info */}
            {inspectingPlayer.isSpecialDesignated ? (
              <div className="p-3 bg-cyan-950/20 border border-cyan-500/30 rounded-xl text-xs text-cyan-200">
                <span className="font-bold block mb-1">{tx('特別指定選手情報', 'Special Designated Player', 'Jugador Designado Especial')}</span>
                <span>{tx('所属元:', 'University/Club:', 'Universidad/Club:')} {inspectingPlayer.specialDesignatedUniversity || tx('大学サッカー部', 'University Team', 'Equipo Universitario')}</span>
                <span className="block text-[11px] text-cyan-300/80 mt-1">
                  {tx('JFA・Jリーグ特別指定選手として登録されています（2種登録とは別区分）。', 'Registered as a JFA/J.League Special Designated Player (distinct from Type-2 youth registration).', 'Registrado como Jugador Designado Especial JFA/J.League.')}
                </span>
              </div>
            ) : inspectingPlayer.isType2Registered ? (
              <div className="p-3 bg-purple-950/20 border border-purple-500/30 rounded-xl text-xs text-purple-300">
                <span className="font-bold block mb-1">{tx('2種登録選手情報', 'Type-2 Youth Registration', 'Registro Juvenil Tipo 2')}</span>
                <span>{tx('所属育成組織・高校:', 'Academy / High School:', 'Academia / Instituto:')} {inspectingPlayer.type2HighSchool || tx('クラブU-18 / 提携高校', 'Club U-18 / Partner High School', 'Club Sub-18 / Instituto')}</span>
                <span className="block text-[11px] text-purple-400/80 mt-1">
                  {tx('高校公式戦（選手権予選・総体）と日程が重複する試合には出場できません。', 'Cannot play in senior matches that conflict with official high school tournament dates.', 'No puede jugar cuando hay conflicto con torneos escolares oficiales.')}
                </span>
              </div>
            ) : null}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectingPlayer(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                {tx('閉じる', 'Close', 'Cerrar')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
