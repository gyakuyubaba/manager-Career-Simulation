import React, { useState, useMemo, useEffect } from 'react';
import { GameWorldState, Player, TeamTactics, Position } from '../types/game';
import { executePlayerReplacement } from '../engine/dataValidator';
import { isPlayerSuspendedForCompetition } from '../engine/matchEngine';
import { ConditionDot } from './common/FatigueGauge';
import { 
  ArrowLeftRight, 
  Search, 
  AlertTriangle, 
  X
} from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { matchesPlayerSearch } from '../utils/entitySearch';
import { getPositionFitOvr } from '../engine/tacticsEngine';

interface Props {
  isOpen: boolean;
  oldPlayer: Player | null;
  state: GameWorldState;
  tactics: TeamTactics;
  fixtureCompetition?: string;
  unavailablePlayerIds?: Set<string>;
  isNationalMatch?: boolean;
  eligiblePoolIds?: string[];
  playersRegistry?: Record<string, Player>;
  effectiveClubId?: string;
  onCompleteReplacement: (newTactics: TeamTactics, updatedPlayers: Record<string, Player>, message: string) => void;
  onClose: () => void;
}

export const PlayerReplacementModal: React.FC<Props> = ({
  isOpen,
  oldPlayer,
  state,
  tactics,
  fixtureCompetition,
  unavailablePlayerIds,
  isNationalMatch = false,
  eligiblePoolIds,
  playersRegistry,
  effectiveClubId,
  onCompleteReplacement,
  onClose
}) => {
  const { tx, tr, localizeStyle, localizeNat, localizePlayer } = useI18n();
  const isOldGk = oldPlayer?.position === 'GK';
  const [selectedFilter, setSelectedFilter] = useState<'ALL' | 'GK' | 'DF' | 'MF' | 'FW'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedFilter(oldPlayer?.position === 'GK' ? 'GK' : 'ALL');
      setSearchQuery('');
      setErrorMessage(null);
    }
  }, [isOpen, oldPlayer]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const activePlayers = playersRegistry || state.players;
  const activeClubId = effectiveClubId || state.userClubId || '';
  const userClub = isNationalMatch
    ? {
        id: activeClubId,
        name: state.nationalManager?.nationName
          ? `${localizeNat(state.nationalManager.nationName)} ${tx('代表', 'National Team', 'Selección')}`
          : tx('代表チーム', 'National Team', 'Selección Nacional')
      }
    : (activeClubId ? state.clubs[activeClubId] : null);
  const eligiblePoolSet = useMemo(() => new Set(eligiblePoolIds || []), [eligiblePoolIds]);

  const candidatePlayers = useMemo(() => {
    if (!userClub || !oldPlayer) return [];
    
    return Object.values(activePlayers)
      .filter((p): p is Player => {
        if (!p || p.id === oldPlayer.id) return false;
        if (isNationalMatch) {
          if (eligiblePoolSet.size > 0 && !eligiblePoolSet.has(p.id)) return false;
        } else {
          if (p.clubId !== activeClubId) return false;
          if (p.isLoaned && p.loanClubId && p.loanClubId !== activeClubId) return false;
        }
        // CRITICAL REQUIREMENT: Strict separation between GK and Outfield
        if (isOldGk && p.position !== 'GK') return false;
        if (!isOldGk && p.position === 'GK') return false;
        return true;
      })
      .sort((a, b) => {
        // Priority 1: Same position as oldPlayer
        const aSamePos = a.position === oldPlayer.position;
        const bSamePos = b.position === oldPlayer.position;
        if (aSamePos && !bSamePos) return -1;
        if (!aSamePos && bSamePos) return 1;

        // Priority 2: Alternative position matches
        const aAltMatches = a.altPositions?.includes(oldPlayer.position);
        const bAltMatches = b.altPositions?.includes(oldPlayer.position);
        if (aAltMatches && !bAltMatches) return -1;
        if (!aAltMatches && bAltMatches) return 1;

        // Priority 3: OVR descending
        return b.ovr - a.ovr;
      });
  }, [userClub, oldPlayer, activePlayers, activeClubId, isOldGk, isNationalMatch, eligiblePoolSet]);

  if (!isOpen || !oldPlayer || !userClub) return null;

  // Starter / Bench status check for candidate
  const isStarter = (pId: string) => tactics.lineup.starters.some(s => s.playerId === pId);
  const isBench = (pId: string) => tactics.lineup.bench.includes(pId);

  // Position category filter
  const matchesCategory = (pos: Position) => {
    if (selectedFilter === 'ALL') return true;
    if (selectedFilter === 'GK') return pos === 'GK';
    if (selectedFilter === 'DF') return ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos);
    if (selectedFilter === 'MF') return ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(pos);
    if (selectedFilter === 'FW') return ['ST', 'CF', 'LW', 'RW'].includes(pos);
    return true;
  };

  const filteredCandidates = candidatePlayers.filter(p => {
    if (!matchesCategory(p.position)) return false;
    if (searchQuery.trim()) {
      return matchesPlayerSearch(searchQuery, p, state.clubs[p.clubId]);
    }
    return true;
  });

  const handleSelectCandidate = (candidate: Player) => {
    setErrorMessage(null);

    // Strict validation
    const candLabel = localizePlayer(candidate.name);
    if (candidate.injury?.isInjured || candidate.injuryStatus === 'INJURED') {
      setErrorMessage(tx(
        `【選択不可】${candLabel}選手は負傷中のため選択できません。(復帰予定: ${candidate.injuryReturnDate || '未定'})`,
        `[Ineligible] ${candLabel} is injured and unavailable (Return: ${candidate.injuryReturnDate || 'TBD'}).`,
        `[No elegible] ${candLabel} está lesionado (Regreso: ${candidate.injuryReturnDate || 'Por definir'}).`
      ));
      return;
    }
    const suspCheck = isPlayerSuspendedForCompetition(candidate, fixtureCompetition);
    if (suspCheck.isSuspended) {
      setErrorMessage(tx(
        `【選択不可】${candLabel}選手は出場停止処分中のため選択できません。(${suspCheck.reason})`,
        `[Ineligible] ${candLabel} is suspended (${tr(suspCheck.reason)}).`,
        `[No elegible] ${candLabel} está sancionado (${tr(suspCheck.reason)}).`
      ));
      return;
    }
    if (unavailablePlayerIds?.has(candidate.id)) {
      setErrorMessage(tx(
        `【選択不可】${candLabel}選手は代表活動または登録制限のためこの試合には出場できません。`,
        `[Ineligible] ${candLabel} is unavailable due to international duty or registration rules.`,
        `[No elegible] ${candLabel} no está disponible por selección o registro.`
      ));
      return;
    }
    if (!isNationalMatch && candidate.clubId !== activeClubId) {
      setErrorMessage(tx('【選択不可】他クラブ所属の選手は選択できません。', '[Ineligible] Cannot select players from other clubs.', '[No elegible] No puedes elegir jugadores de otro club.'));
      return;
    }
    if (!isNationalMatch && candidate.isLoaned && candidate.loanClubId !== activeClubId) {
      setErrorMessage(tx('【選択不可】レンタル移籍中の選手は選択できません。', '[Ineligible] Cannot select players currently out on loan.', '[No elegible] Jugador cedido en otro club.'));
      return;
    }

    if (isOldGk && candidate.position !== 'GK') {
      setErrorMessage(tx('【GK配置制限】GK枠にはフィールドプレイヤーを配置できません。控えGKを選択してください。', '[GK Slot] Outfield players cannot fill the GK slot. Select a goalkeeper.', '[Solo POR] Un jugador de campo no puede ocupar el puesto de portero.'));
      return;
    }
    if (!isOldGk && candidate.position === 'GK') {
      setErrorMessage(tx('【GK配置制限】GKはフィールドプレイヤー枠には配置できません。正GK枠と交代してください。', '[GK Restriction] Goalkeepers cannot fill an outfield slot.', '[Restricción POR] Un portero no puede jugar en posición de campo.'));
      return;
    }

    const result = executePlayerReplacement(
      tactics,
      activePlayers,
      activeClubId,
      oldPlayer.id,
      candidate.id,
      fixtureCompetition,
      isNationalMatch ? { isNationalMatch: true, eligiblePoolIds: eligiblePoolSet } : undefined
    );

    if (!result.success) {
      setErrorMessage(result.message ? tr(result.message) : tx('選手の入れ替えに失敗しました。', 'Failed to swap players.', 'Error al intercambiar jugadores.'));
      return;
    }

    const msg = tx(
      `選手を入れ替えました: 「${localizePlayer(oldPlayer.name)} (${oldPlayer.position}) ➔ ${candLabel} (${candidate.position})」即座に保存されました。`,
      `Swapped: ${localizePlayer(oldPlayer.name)} (${oldPlayer.position}) ➔ ${candLabel} (${candidate.position}) — saved.`,
      `Cambio guardado: ${localizePlayer(oldPlayer.name)} (${oldPlayer.position}) ➔ ${candLabel} (${candidate.position}).`
    );
    onCompleteReplacement(result.newTactics, result.updatedPlayers, msg);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#121926] border border-white/[0.10] rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-blue-500/30 flex items-center justify-center">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span>{tx('選手変更・配置の直接入れ替え', 'Swap / Replace Player', 'Cambiar / Sustituir Jugador')}</span>
              </h3>
              <p className="text-xs text-slate-400">
                {tx(
                  '選択した選手と入れ替える選手をクラブ一覧から選択してください（即時保存）',
                  'Select a squad player to swap into this slot (saved immediately)',
                  'Elige un jugador de la plantilla para intercambiar (se guarda al instante)'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx('閉じる', 'Close', 'Cerrar')}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Current Replaced Player Banner */}
        <div className="px-4 sm:px-5 pt-4">
          <div className="bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-3 sm:p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xs text-slate-400 font-bold whitespace-nowrap">{tx('変更対象:', 'Replacing:', 'Sustituir a:')}</span>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-blue-500/30 font-mono font-bold text-xs">
                  {oldPlayer.position}
                </span>
                <span className="font-mono text-slate-400 text-xs">#{oldPlayer.shirtNumber}</span>
                <span className="font-bold text-white text-sm">{localizePlayer(oldPlayer.name)}</span>
                <span className="text-xs text-slate-400 font-mono">OVR {oldPlayer.ovr}</span>
              </div>
            </div>
            
            <div className="flex items-center gap-1.5 shrink-0">
              {oldPlayer.injury?.isInjured ? (
                <span className="px-2 py-0.5 rounded bg-red-950 text-red-300 border border-red-800 text-[10px] font-bold whitespace-nowrap">
                  {tx('負傷中', 'Injured', 'Lesionado')}
                </span>
              ) : isPlayerSuspendedForCompetition(oldPlayer, fixtureCompetition).isSuspended ? (
                <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800 text-[10px] font-bold whitespace-nowrap">
                  {tx('出場停止中', 'Suspended', 'Sancionado')}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-bold whitespace-nowrap">
                  {isStarter(oldPlayer.id)
                    ? tx('スタメン', 'Starter', 'Titular')
                    : isBench(oldPlayer.id)
                      ? tx('ベンチ', 'Bench', 'Suplente')
                      : tx('控え', 'Reserve', 'Reserva')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mx-4 sm:mx-5 mt-3 p-3 bg-red-950/90 border border-red-600/80 rounded-2xl text-red-200 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-red-400 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="px-4 sm:px-5 pt-3 pb-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
          {/* Position Tabs */}
          <div className="flex items-center gap-1 bg-[#0b0f17] p-1 rounded-xl border border-white/[0.08] overflow-x-auto">
            {(isOldGk ? (['GK'] as const) : (['ALL', 'DF', 'MF', 'FW'] as const)).map(tab => (
              <button
                key={tab}
                type="button"
                onClick={() => setSelectedFilter(tab)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  selectedFilter === tab
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab === 'ALL' ? tx('すべて', 'ALL', 'TODOS') : tab}
              </button>
            ))}
          </div>

          {/* Search box */}
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={tx('選手名で検索...', 'Search player name...', 'Buscar jugador...')}
              className="w-full bg-[#0b0f17] border border-white/[0.08] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Candidates List */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-2 space-y-2">
          {filteredCandidates.length === 0 ? (
            <div className="text-center py-8 text-slate-500 text-xs">
              {tx('該当する選手が見つかりませんでした。', 'No matching players found.', 'No se encontraron jugadores.')}
            </div>
          ) : (
            filteredCandidates.map(candidate => {
              const isInjured = candidate.injury?.isInjured || candidate.injuryStatus === 'INJURED';
              const isSuspended = isPlayerSuspendedForCompetition(candidate, fixtureCompetition).isSuspended;
              const isOtherClub = !isNationalMatch && candidate.clubId !== activeClubId;
              const isLoanedOut = !isNationalMatch && candidate.isLoaned && candidate.loanClubId !== activeClubId;
              const isNtBlocked = Boolean(unavailablePlayerIds?.has(candidate.id));
              const isSelectable = !isInjured && !isSuspended && !isOtherClub && !isLoanedOut && !isNtBlocked;

              const candidateIsStarter = isStarter(candidate.id);
              const candidateIsBench = isBench(candidate.id);
              const isExactPos = candidate.position === oldPlayer.position;
              const fitInfo = getPositionFitOvr(candidate, oldPlayer.position);
              const fitPct = fitInfo.proficiencyPercent;
              const fitBadgeCls =
                fitPct >= 90
                  ? 'bg-emerald-950/90 text-emerald-300 border-emerald-700/80'
                  : fitPct >= 75
                    ? 'bg-amber-950/90 text-amber-300 border-amber-600/80'
                    : 'bg-red-950/90 text-red-300 border-red-700/80';

              return (
                <div
                  key={candidate.id}
                  className={`p-3 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    !isSelectable
                      ? 'bg-[#0b0f17]/40 border-white/[0.08]/50 opacity-60'
                      : 'bg-[#0e1420]/85 border-white/[0.08] hover:border-blue-500/50 hover:bg-[#0b0f17]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 font-mono text-xs text-slate-500 text-right">
                      #{candidate.shirtNumber}
                    </span>
                    <span className={`w-9 text-center py-0.5 rounded text-xs font-mono font-bold ${
                      isExactPos 
                        ? 'bg-emerald-500/20 text-emerald-400 border border-blue-500/30' 
                        : 'bg-slate-800 text-slate-300'
                    }`}>
                      {candidate.position}
                    </span>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white text-xs sm:text-sm">{localizePlayer(candidate.name)}</span>
                        <ConditionDot condition={candidate.condition} />
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold border tabular-nums ${fitBadgeCls}`}>
                          {isExactPos
                            ? tx(`適性 ${fitPct}%（本職）`, `Fit ${fitPct}% (Natural)`, `Ajuste ${fitPct}%`)
                            : tx(`適性 ${fitPct}%`, `Fit ${fitPct}%`, `Ajuste ${fitPct}%`)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5 flex-wrap">
                        <span>{tx(`${candidate.age}歳`, `Age ${candidate.age}`, `${candidate.age} años`)}</span>
                        <span>·</span>
                        <span>{localizeStyle(candidate.playstyle)}</span>
                        <span>·</span>
                        <span className="text-slate-500">
                          {candidateIsStarter
                            ? tx('現在スタメン', 'Starter', 'Titular')
                            : candidateIsBench
                              ? tx('現在ベンチ', 'On Bench', 'Suplente')
                              : tx('控え・ベンチ外', 'Reserves', 'Reserva')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-xs font-bold text-white">
                        {tx('実効', 'Eff', 'Ef.')}{' '}
                        <span className={fitPct >= 90 ? 'text-emerald-400' : fitPct >= 75 ? 'text-amber-300' : 'text-red-400'}>
                          {fitInfo.effectiveOvr}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {tx('表OVR', 'Base', 'Base')} {candidate.ovr} · {tx('疲労', 'Fat.', 'Fat.')} {candidate.fatigue}%
                      </div>
                    </div>

                    {!isSelectable ? (
                      <span className="px-3 py-1.5 rounded-xl bg-red-950/60 border border-red-800/60 text-red-300 text-xs font-bold text-center whitespace-nowrap">
                        {isInjured 
                          ? tx('負傷中 (選択不可)', 'Injured', 'Lesionado')
                          : isSuspended 
                            ? tx('出場停止中 (選択不可)', 'Suspended', 'Sancionado')
                            : isNtBlocked
                              ? tx('代表招集中 (選択不可)', 'On Int. Duty', 'Con Selección')
                            : isOtherClub 
                              ? tx('他クラブ所属', 'Other Club', 'Otro Club')
                              : tx('選択不可', 'Unavailable', 'No disponible')}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSelectCandidate(candidate)}
                        className="min-h-[36px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white text-xs font-bold shadow-md shadow-blue-600/20 cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>{tx('この選手と交代', 'Swap Player', 'Seleccionar')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/[0.08] flex items-center justify-between text-xs text-slate-400">
          <span>{tx('※選択と同時にフォーメーションと登録が保存されます。', '* Formation and squad changes are saved immediately.', '* Los cambios se guardan automáticamente.')}</span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer whitespace-nowrap"
          >
            {tx('閉じる', 'Close', 'Cerrar')}
          </button>
        </div>

      </div>
    </div>
  );
};
