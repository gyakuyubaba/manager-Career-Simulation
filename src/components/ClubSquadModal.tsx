import React, { useEffect, useMemo, useState } from 'react';
import { Club, GameWorldState, Player, Position } from '../types/game';
import { useI18n } from '../i18n/LanguageContext';
import { ClubEmblem } from './common/ClubEmblem';
import { X, Users, ChevronRight } from 'lucide-react';

interface Props {
  club: Club;
  state: GameWorldState;
  isTopModal?: boolean;
  onSelectPlayer: (player: Player) => void;
  onClose: () => void;
}

type PosFilter = 'ALL' | 'GK' | 'DF' | 'MF' | 'FW';
type SortKey = 'position' | 'ovr' | 'age' | 'value' | 'name';

const POS_ORDER: Record<Position, number> = {
  GK: 0,
  CB: 1, LB: 2, RB: 3, LWB: 4, RWB: 5,
  CDM: 6, CM: 7, LM: 8, RM: 9, CAM: 10,
  LW: 11, RW: 12, CF: 13, ST: 14
};

function getPosGroup(pos: Position): 'GK' | 'DF' | 'MF' | 'FW' {
  if (pos === 'GK') return 'GK';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'DF';
  if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(pos)) return 'MF';
  return 'FW';
}

function getPosBadgeClass(pos: Position): string {
  const g = getPosGroup(pos);
  if (g === 'GK') return 'bg-amber-950/70 text-amber-300 border-amber-500/40';
  if (g === 'DF') return 'bg-blue-950/70 text-blue-300 border-blue-500/40';
  if (g === 'MF') return 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40';
  return 'bg-rose-950/70 text-rose-300 border-rose-500/40';
}

function formatMarketValue(val?: number): string {
  const v = val || 0;
  if (v >= 1_000_000) return `€${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `€${Math.round(v / 1_000)}k`;
  return `€${v}`;
}

export const ClubSquadModal: React.FC<Props> = ({ club, state, isTopModal = true, onSelectPlayer, onClose }) => {
  const { tx, tr, localizeComp, localizeNat, localizePlayer, language } = useI18n();
  const [posFilter, setPosFilter] = useState<PosFilter>('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('ovr');

  useEffect(() => {
    if (!isTopModal) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, isTopModal]);

  const squadPlayers = useMemo(() => {
    const byId = new Map<string, Player>();
    (club.playerIds || []).forEach(id => {
      const p = state.players[id];
      if (p && !p.isRetired) byId.set(p.id, p);
    });
    // Fallback in case any player has clubId matching but missing from playerIds
    Object.values(state.players).forEach(p => {
      if (p && !p.isRetired && p.clubId === club.id && !byId.has(p.id)) {
        byId.set(p.id, p);
      }
    });
    return Array.from(byId.values());
  }, [club.id, club.playerIds, state.players]);

  const filteredAndSorted = useMemo(() => {
    const list = posFilter === 'ALL'
      ? squadPlayers
      : squadPlayers.filter(p => getPosGroup(p.position) === posFilter);

    return [...list].sort((a, b) => {
      if (sortBy === 'position') {
        return (POS_ORDER[a.position] ?? 99) - (POS_ORDER[b.position] ?? 99) || b.ovr - a.ovr;
      }
      if (sortBy === 'age') {
        return a.age - b.age || b.ovr - a.ovr;
      }
      if (sortBy === 'value') {
        return (b.marketValue || 0) - (a.marketValue || 0) || b.ovr - a.ovr;
      }
      if (sortBy === 'name') {
        return localizePlayer(a.name).localeCompare(localizePlayer(b.name), language);
      }
      return b.ovr - a.ovr || (POS_ORDER[a.position] ?? 99) - (POS_ORDER[b.position] ?? 99);
    });
  }, [squadPlayers, posFilter, sortBy, localizePlayer, language]);

  const leagueTable = state.standings?.[club.league] || [];
  const rankIdx = leagueTable.findIndex(r => r.clubId === club.id);
  const rankRow = rankIdx >= 0 ? leagueTable[rankIdx] : undefined;
  const avgOvr = squadPlayers.length > 0
    ? Math.round(squadPlayers.reduce((sum, p) => sum + (p.ovr || 0), 0) / squadPlayers.length)
    : 0;
  const isUserClub = club.id === state.userClubId;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-2.5 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={tr(club.name)}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-[#121926] border border-white/[0.12] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-4 border-b border-white/[0.08] bg-[#0e1420] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ClubEmblem
              shortName={tr(club.shortName)}
              primaryColor={club.primaryColor}
              secondaryColor={club.secondaryColor}
              size={44}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-white truncate">{tr(club.name)}</h2>
                {isUserClub && (
                  <span className="px-1.5 py-0.5 rounded bg-blue-600/20 text-blue-300 border border-blue-500/40 text-[10px] font-bold shrink-0">
                    {tx('自クラブ', 'You', 'Tu Club')}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                <span className="font-sans">{localizeComp(club.league)}</span>
                {rankRow && rankRow.played > 0 && (
                  <span>
                    {tx(`${rankIdx + 1}位`, `#${rankIdx + 1}`)} · {rankRow.points}pts ({rankRow.won}-{rankRow.drawn}-{rankRow.lost})
                  </span>
                )}
                <span>{tx(`平均OVR ${avgOvr}`, `Avg OVR ${avgOvr}`)}</span>
                <span>{tx(`${squadPlayers.length}名`, `${squadPlayers.length} players`)}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-[#182234] hover:bg-[#223048] border border-white/[0.08] text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
            aria-label={tx('閉じる', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filters & Sort */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-white/[0.08] bg-[#121926] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(['ALL', 'GK', 'DF', 'MF', 'FW'] as PosFilter[]).map(grp => (
              <button
                key={grp}
                type="button"
                onClick={() => setPosFilter(grp)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  posFilter === grp
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#182234] text-slate-400 hover:text-white'
                }`}
              >
                {grp === 'ALL' ? tx('すべて', 'All', 'Todos') : grp}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 text-[11px]">
            <span className="text-slate-500 hidden sm:inline mr-1">{tx('並び順:', 'Sort:', 'Orden:')}</span>
            {([
              { id: 'ovr', label: 'OVR' },
              { id: 'position', label: tx('Pos', 'Pos') },
              { id: 'age', label: tx('年齢', 'Age') },
              { id: 'value', label: tx('市場価値', 'Value') },
              { id: 'name', label: tx('名前', 'Name', 'Nombre') }
            ] as { id: SortKey; label: string }[]).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`px-2 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                  sortBy === opt.id
                    ? 'bg-white/[0.12] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Player List */}
        <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
          {filteredAndSorted.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400 flex flex-col items-center gap-2">
              <Users className="w-6 h-6 text-slate-600" />
              <span>{tx('該当する所属選手がいません', 'No players found in this category')}</span>
            </div>
          ) : (
            filteredAndSorted.map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPlayer(p)}
                className="w-full px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2 sm:gap-3 hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <span className="w-6 text-right text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                    {p.shirtNumber || '—'}
                  </span>
                  <span className={`w-10 text-center py-0.5 rounded border text-[10px] font-mono font-bold shrink-0 ${getPosBadgeClass(p.position)}`}>
                    {p.position}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs sm:text-sm font-bold text-white truncate">{localizePlayer(p.name)}</span>
                      {p.isLoaned && (
                        <span className="px-1 py-0.2 rounded bg-sky-950/70 text-sky-300 border border-sky-500/30 text-[9px] font-bold shrink-0">
                          {tx('レンタル', 'Loan')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 text-[10px] text-slate-400 font-mono tabular-nums mt-0.5">
                      <span>{p.age}{tx('歳', 'y')}</span>
                      <span className="font-sans truncate max-w-[90px]">{localizeNat(p.nationality)}</span>
                      <span className="hidden sm:inline">
                        {tx(`残${p.contractYears ?? 1}年`, `${p.contractYears ?? 1}Y`)}
                      </span>
                      {(p.stats?.appearances || 0) > 0 && (
                        <span className="text-slate-300">
                          {p.stats.appearances}{tx('試', 'A')} {p.stats.goals}G {p.stats.assists}A
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 sm:gap-4 shrink-0 font-mono tabular-nums">
                  <div className="hidden sm:block text-right">
                    <div className="text-[11px] font-semibold text-slate-200">{formatMarketValue(p.marketValue)}</div>
                  </div>
                  <div className="w-9 text-right">
                    <span className={`text-sm sm:text-base font-black ${
                      p.ovr >= 84 ? 'text-emerald-400' : p.ovr >= 76 ? 'text-white' : p.ovr >= 68 ? 'text-slate-200' : 'text-slate-400'
                    }`}>
                      {p.ovr}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                </div>
              </button>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-2.5 border-t border-white/[0.08] bg-[#0e1420] flex items-center justify-between text-[11px] text-slate-400">
          <span>{tx('選手をタップすると詳細画面・関心表明を開けます', 'Tap a player to view profile & transfer options')}</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-lg bg-[#182234] hover:bg-[#223048] text-slate-200 font-bold cursor-pointer"
          >
            {tx('閉じる', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
