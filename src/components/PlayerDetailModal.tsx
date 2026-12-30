import React, { useState, useEffect } from 'react';
import { Player, Club, LeagueKey, StandingsRow, TournamentCompetitionsState, CompletedTransferRecord, PlayerTransferHistoryEntry } from '../types/game';
import { FatigueGauge, ConditionDot, getPlayerStaminaPercent, getStaminaTier } from './common/FatigueGauge';
import { PlayablePositionsMap } from './common/PlayablePositionsMap';
import { PlayerGrowthView } from './common/PlayerGrowthView';
import { PlayerMarketValueChart, PlayerOvrTrendChart } from './common/PlayerHistoryCharts';
import {
  AbstractPlayerAvatar,
  AbilityRadarChart,
  OvrPotBar,
  StatBar,
  buildPlayerRadarAxes
} from './common/FootballVisuals';
import { useI18n } from '../i18n/LanguageContext';
import { localizeRecoveryState } from '../i18n/translations';
import { getSkillDefinition, SKILL_CATEGORY_LABELS } from '../engine/skillEngine';
import { explainPlayerMarketValue, syncPlayerGkAttributes } from '../engine/valuationEngine';
import { calculatePlayerInterestInUserClub, calculateContractTerminationFee } from '../engine/transferEngine';
import { formatWeeklyWageShort } from '../engine/wageEngine';
import { Shield, Heart, Zap, Award, AlertTriangle, Calendar, DollarSign, X, TrendingUp, UserCheck, ArrowRightLeft } from 'lucide-react';

interface Props {
  player: Player | null;
  club: Club | null;
  userClub?: Club | null;
  manager?: { reputation: number };
  standings?: Record<LeagueKey, StandingsRow[]>;
  tournaments?: TournamentCompetitionsState;
  clubs?: Record<string, Club>;
  transferHistory?: CompletedTransferRecord[];
  isUserPlayer?: boolean;
  isShortlisted?: boolean;
  hasDeclaredInterest?: boolean;
  onToggleShortlist?: (playerId: string) => void;
  onDeclareInterest?: (playerId: string) => void;
  onToggleTransferList?: (playerId: string) => void;
  onToggleLoanList?: (playerId: string) => void;
  onExerciseBuyOption?: (player: Player) => void;
  onUpdateShirtNumber?: (playerId: string, newNumber: number, forceSwap: boolean) => { success: boolean; message: string; conflictPlayer?: Player };
  onRecommendRetirement?: (playerId: string) => { accepted: boolean; message: string };
  onCancelRetirement?: (playerId: string) => { ok: boolean; message: string };
  onTerminateContract?: (playerId: string) => { success: boolean; message: string };
  onRenewContract?: (
    playerId: string,
    offeredWage: number,
    offeredYears: number
  ) => { status: 'accepted' | 'counter' | 'rejected'; message: string; counterWage?: number; counterYears?: number };
  seasonalTerminationsUsed?: number;
  userClubGkCount?: number;
  onClose: () => void;
}

export const PlayerDetailModal: React.FC<Props> = ({ 
  player, 
  club, 
  userClub = null,
  manager,
  standings,
  tournaments,
  clubs,
  transferHistory,
  isUserPlayer = false,
  isShortlisted = false,
  hasDeclaredInterest = false,
  onToggleShortlist,
  onDeclareInterest,
  onToggleTransferList,
  onToggleLoanList,
  onExerciseBuyOption,
  onUpdateShirtNumber,
  onRecommendRetirement,
  onCancelRetirement,
  onTerminateContract,
  onRenewContract,
  seasonalTerminationsUsed = 0,
  userClubGkCount,
  onClose 
}) => {
  const { t, tx, tr, localizeNat, localizeStyle, localizeInjury, localizeComp, language, localizePlayer } = useI18n();
  const [modalTab, setModalTab] = useState<'positions' | 'growth' | 'season_stats'>('positions');
  const [selectedSeasonScope, setSelectedSeasonScope] = useState<string>('current');
  const [selectedCompScope, setSelectedCompScope] = useState<'total' | 'league' | 'domestic_cup' | 'ucl' | 'uel' | 'uecl'>('total');
  const [isEditingNumber, setIsEditingNumber] = useState(false);
  const [shirtNumInput, setShirtNumInput] = useState(player?.shirtNumber || 1);
  const [shirtMsg, setShirtMsg] = useState<string | null>(null);
  const [conflict, setConflict] = useState<Player | null>(null);
  const [retirementMsg, setRetirementMsg] = useState<string | null>(null);
  const [showRetireConfirmDialog, setShowRetireConfirmDialog] = useState(false);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const [releaseMsg, setReleaseMsg] = useState<{ success: boolean; text: string } | null>(null);
  const [showRenewalPanel, setShowRenewalPanel] = useState<boolean>(Boolean(player && (player.contractYears ?? 2) <= 1));
  const [offerWage, setOfferWage] = useState<number>(Math.max(2000, Math.round(((player?.wage || 5000) * 1.1) / 500) * 500));
  const [offerWageInput, setOfferWageInput] = useState<string>(String(Math.max(2000, Math.round(((player?.wage || 5000) * 1.1) / 500) * 500)));
  const [offerYears, setOfferYears] = useState<number>(player && player.age >= 33 ? 1 : player && player.age >= 30 ? 2 : 3);
  const [renewalResult, setRenewalResult] = useState<{
    status: 'accepted' | 'counter' | 'rejected';
    message: string;
    counterWage?: number;
    counterYears?: number;
  } | null>(null);

  useEffect(() => {
    if (!player) return;
    const initialW = Math.max(2000, Math.round(((player.wage || 5000) * 1.1) / 500) * 500);
    setOfferWage(initialW);
    setOfferWageInput(String(initialW));
    setOfferYears(player.age >= 33 ? 1 : player.age >= 30 ? 2 : 3);
    setRenewalResult(null);
    setShowRenewalPanel((player.contractYears ?? 2) <= 1);
  }, [player?.id]);

  useEffect(() => {
    if (!player) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [player, onClose]);

  if (!player) return null;

  const handleSaveNumber = (forceSwap: boolean = false) => {
    if (!onUpdateShirtNumber) return;
    const res = onUpdateShirtNumber(player.id, shirtNumInput, forceSwap);
    if (!res.success && res.conflictPlayer) {
      setConflict(res.conflictPlayer);
      return;
    }
    setShirtMsg(res.message);
    setConflict(null);
    setIsEditingNumber(false);
    setTimeout(() => setShirtMsg(null), 3000);
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex min-h-full items-start justify-center p-3 sm:p-6">
        <div className="w-full max-w-2xl bg-[#121926] border border-white/[0.08] rounded-2xl p-5 sm:p-7 shadow-2xl my-4 sm:my-8 transition-all text-left pb-10">
        
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/[0.08] pb-4 mb-4">
          <div className="flex items-center gap-3.5">
            <AbstractPlayerAvatar
              position={player.position}
              shirtNumber={player.shirtNumber}
              primaryColor={club?.primaryColor}
              size="lg"
            />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xl font-bold text-white">{localizePlayer(player.name)}</h3>
                <span className="text-xs font-mono tabular-nums font-black text-emerald-400">
                  OVR {player.ovr}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-xs font-mono tabular-nums font-bold text-sky-400">
                  POT {player.potential}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-[11px] font-mono font-bold text-slate-300">
                  {player.verificationStatus === 'verified' || player.isVerified
                    ? tx('実在確認済', 'Verified', 'Verificado')
                    : tx('未確認・U21枠', 'Unverified / U21', 'Sin verificar / Sub-21')}
                </span>
                
                {isUserPlayer && onUpdateShirtNumber ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-yellow-300 font-mono font-bold">
                      {player.shirtNumber >= 1 && player.shirtNumber <= 99 ? `#${player.shirtNumber}` : '--'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingNumber(!isEditingNumber);
                        setShirtNumInput(player.shirtNumber >= 1 && player.shirtNumber <= 99 ? player.shirtNumber : 1);
                        setConflict(null);
                      }}
                      className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 border border-white/[0.10] cursor-pointer whitespace-nowrap"
                    >
                      {tx('背番号変更', 'Change #', 'Cambiar #')}
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-slate-400 font-mono">
                    {player.shirtNumber >= 1 && player.shirtNumber <= 99 ? `#${player.shirtNumber}` : '--'}
                  </span>
                )}
              </div>

              {isEditingNumber && (
                <div className="mt-2 p-2.5 bg-[#0b0f17] border border-white/[0.08] rounded-xl space-y-2">
                  {conflict ? (
                    <div className="text-[11px] text-amber-300">
                      {tx(`背番号 #${shirtNumInput} は既に ${localizePlayer(conflict.name)} が着用しています。`, `Shirt #${shirtNumInput} is already worn by ${localizePlayer(conflict.name)}.`, `El dorsal #${shirtNumInput} ya lo lleva ${localizePlayer(conflict.name)}.`)}
                      <div className="mt-1 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSaveNumber(true)}
                          className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[10px] whitespace-nowrap"
                        >
                          {tx('スワップして変更', 'Swap Numbers', 'Intercambiar')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConflict(null)}
                          className="px-2 py-1 rounded bg-slate-800 text-slate-300 text-[10px] whitespace-nowrap"
                        >
                          {tx('別の番号にする', 'Choose Another', 'Elegir otro')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={shirtNumInput}
                        onChange={e => setShirtNumInput(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
                        className="w-16 bg-slate-800 border border-white/[0.10] rounded-lg px-2 py-1 text-xs font-mono font-bold text-white text-center"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveNumber(false)}
                        className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[10px] whitespace-nowrap"
                      >
                        {tx('保存', 'Save', 'Guardar')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingNumber(false)}
                        className="px-2 py-1 rounded-lg bg-slate-800 text-slate-400 text-[10px] whitespace-nowrap"
                      >
                        {tx('取消', 'Cancel', 'Cancelar')}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {shirtMsg && (
                <div className="text-[11px] text-emerald-400 mt-1 font-semibold">{tr(shirtMsg)}</div>
              )}

              <div className="text-xs text-slate-400 mt-1 flex items-center flex-wrap gap-x-2 gap-y-0.5">
                <span>
                  {tx(`${player.age}歳`, `Age ${player.age}`, `${player.age} años`)} · {localizeNat(player.nationality)} · {tx('利き足:', 'Foot:', 'Pie:')} {tr(player.preferredFoot)} · {tx('所属:', 'Club:', 'Club:')} <strong className="text-slate-200">{club?.name || tx('フリー', 'Free Agent', 'Libre')}</strong>
                </span>
                {player.isSpecialDesignated ? (
                  <span className="text-cyan-300 font-semibold">
                    · {tx('特別指定選手', 'Special Designated', 'Designado Especial')}{player.specialDesignatedUniversity ? ` (${player.specialDesignatedUniversity})` : ''}
                  </span>
                ) : player.isType2Registered ? (
                  <span className="text-purple-300 font-semibold">
                    · {tx('2種登録選手', 'Type-2 Youth', 'Juvenil Tipo 2')}{player.type2HighSchool ? ` (${player.type2HighSchool})` : ''}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={tx('選手詳細を閉じる', 'Close player details', 'Cerrar detalles del jugador')}
            className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Navigation Tabs */}
        <div className="flex items-center gap-2 mb-4 border-b border-white/[0.08] pb-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setModalTab('positions')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              modalTab === 'positions'
                ? 'bg-emerald-500/20 text-emerald-300 border border-blue-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white bg-[#0e1420]/65 border border-white/[0.08]'
            }`}
          >
            <Shield className="w-3.5 h-3.5 text-emerald-400" />
            <span>{tx('守れるポジション・能力詳細', 'Positions & Attributes', 'Posiciones y Atributos')}</span>
          </button>

          <button
            type="button"
            onClick={() => setModalTab('growth')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              modalTab === 'growth'
                ? 'bg-emerald-500/20 text-emerald-300 border border-blue-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white bg-[#0e1420]/65 border border-white/[0.08]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
            <span>{tx('選手成長の可視化・能力推移', 'Development & Progression', 'Progresión')}</span>
          </button>

          <button
            type="button"
            onClick={() => setModalTab('season_stats')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              modalTab === 'season_stats'
                ? 'bg-emerald-500/20 text-emerald-300 border border-blue-500/40 shadow-sm'
                : 'text-slate-400 hover:text-white bg-[#0e1420]/65 border border-white/[0.08]'
            }`}
          >
            <Award className="w-3.5 h-3.5 text-amber-400" />
            <span>{tx('個人成績（今季・過去・通算）', 'Player Stats (Season & Career)', 'Estadísticas')}</span>
          </button>
        </div>

        {modalTab === 'growth' ? (
          <div className="mb-5">
            <PlayerGrowthView player={player} />
          </div>
        ) : modalTab === 'season_stats' ? (
          <div className="space-y-4 mb-5">
            {/* Season Selector Bar */}
            <div className="bg-[#0b0f17] p-3 rounded-2xl border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-300">{tx('表示対象シーズン:', 'Season Scope:', 'Temporada:')}</span>
                <select
                  value={selectedSeasonScope}
                  onChange={(e) => setSelectedSeasonScope(e.target.value)}
                  className="bg-[#121926] border border-white/[0.10] text-white text-xs font-bold rounded-xl px-3 py-1.5 focus:outline-none focus:border-blue-500"
                >
                  <option value="current">{tx('今季（公式戦記録）', 'Current Season (Official)', 'Temporada Actual (Oficial)')}</option>
                  {(player.seasonHistory || []).map(h => (
                    <option key={h.seasonId} value={h.seasonId}>
                      {h.seasonId} ({h.clubName || h.clubId})
                    </option>
                  ))}
                  <option value="career">{tx('生涯通算成績 (キャリア合計)', 'Career Total', 'Total de Carrera')}</option>
                </select>
              </div>

              <div className="text-[11px] text-slate-400 font-mono">
                {selectedSeasonScope === 'current'
                  ? tx('※ プレシーズンは除外された、公式戦記録です', '• Official match stats (pre-season excluded)', '• Estadísticas oficiales (sin pretemporada)')
                  : selectedSeasonScope === 'career'
                  ? tx('※ 確定済み全シーズンの合算数値です', '• Combined stats across all completed seasons', '• Estadísticas acumuladas de toda la carrera')
                  : tx('※ 過去シーズンの確定アーカイブ記録です', '• Archived stats from a past season', '• Archivo oficial de temporada pasada')}
              </div>
            </div>

            {/* Competition Sub-Filter for Current Season */}
            {selectedSeasonScope === 'current' && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                <span className="font-bold text-slate-400 mr-1 shrink-0 text-[11px]">{tx('大会別絞り込み:', 'Competition:', 'Competición:')}</span>
                {[
                  { id: 'total', label: tx('今シーズン通算', 'Season Total', 'Total') },
                  { id: 'league', label: tx('リーグ戦', 'League', 'Liga') },
                  { id: 'domestic_cup', label: tx('国内カップ戦', 'Domestic Cup', 'Copa Nac.') },
                  { id: 'ucl', label: 'CL' },
                  { id: 'uel', label: 'EL' },
                  { id: 'uecl', label: 'ECL' },
                ].map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCompScope(c.id as any)}
                    className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer text-xs ${
                      selectedCompScope === c.id
                        ? 'bg-blue-600 text-white shadow-md ring-1 ring-emerald-400'
                        : 'bg-[#0b0f17] text-slate-400 hover:text-white border border-white/[0.08]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}

            {/* Resolved Stats Numbers */}
            {(() => {
              const matchesCompFilter = (compId: string, filter: 'league' | 'domestic_cup' | 'ucl' | 'uel' | 'uecl'): boolean => {
                const lower = compId.toLowerCase();
                if (filter === 'ucl') return lower === 'ucl' || lower.includes('champions-league') || lower.includes('champions_league');
                if (filter === 'uel') return lower === 'uel' || lower.includes('europa-league') || lower.includes('europa_league');
                if (filter === 'uecl') return lower === 'uecl' || lower.includes('conference-league') || lower.includes('conference_league');
                if (filter === 'domestic_cup') {
                  return (
                    !lower.includes('ucl') && !lower.includes('uel') && !lower.includes('uecl') &&
                    !lower.includes('champions') && !lower.includes('conference') &&
                    (lower.includes('cup') || lower.includes('pokal') || lower.includes('copa') || lower.includes('coppa') || lower.includes('coupe') || lower.includes('emperor') || lower.includes('trophy') || lower.includes('shield') || lower.includes('supercup'))
                  );
                }
                if (filter === 'league') {
                  return !matchesCompFilter(compId, 'ucl') && !matchesCompFilter(compId, 'uel') && !matchesCompFilter(compId, 'uecl') && !matchesCompFilter(compId, 'domestic_cup') && compId !== 'pre-season';
                }
                return true;
              };

              let dispStats = {
                appearances: player.stats?.appearances || 0,
                starts: player.stats?.starts || 0,
                minutes: player.stats?.minutes || 0,
                goals: player.stats?.goals || 0,
                assists: player.stats?.assists || 0,
                cleanSheets: player.stats?.cleanSheets || 0,
                yellowCards: player.stats?.yellowCards || 0,
                redCards: player.stats?.redCards || 0,
                avgRating: player.stats?.avgRating || 0,
                saves: player.stats?.saves || 0,
                goalsConceded: player.stats?.goalsConceded || 0,
                clubName: club?.name || player.clubId
              };

              if (selectedSeasonScope === 'current' && selectedCompScope !== 'total') {
                const compStatsMap = player.competitionStats || {};
                let fApps = 0;
                let fStarts = 0;
                let fMins = 0;
                let fGoals = 0;
                let fAssists = 0;
                let fCS = 0;
                let fYellow = 0;
                let fRed = 0;
                let fRatingSum = 0;
                let fSaves = 0;
                let fConceded = 0;

                Object.entries(compStatsMap).forEach(([cId, cs]) => {
                  if (cs && matchesCompFilter(cId, selectedCompScope)) {
                    fApps += cs.appearances || 0;
                    fStarts += cs.starts || 0;
                    fMins += cs.minutes || 0;
                    fGoals += cs.goals || 0;
                    fAssists += cs.assists || 0;
                    fCS += cs.cleanSheets || 0;
                    fYellow += cs.yellowCards || 0;
                    fRed += cs.redCards || 0;
                    fSaves += cs.saves || 0;
                    fConceded += cs.goalsConceded || 0;
                    fRatingSum += (cs.avgRating || 0) * (cs.appearances || 0);
                  }
                });

                if (Object.keys(compStatsMap).length === 0 && selectedCompScope === 'league' && (player.stats?.appearances || 0) > 0) {
                  // Fallback to overall stats for league if not fragmented yet
                  dispStats = {
                    appearances: player.stats?.appearances || 0,
                    starts: player.stats?.starts || 0,
                    minutes: player.stats?.minutes || 0,
                    goals: player.stats?.goals || 0,
                    assists: player.stats?.assists || 0,
                    cleanSheets: player.stats?.cleanSheets || 0,
                    yellowCards: player.stats?.yellowCards || 0,
                    redCards: player.stats?.redCards || 0,
                    avgRating: player.stats?.avgRating || 0,
                    saves: player.stats?.saves || 0,
                    goalsConceded: player.stats?.goalsConceded || 0,
                    clubName: club?.name || player.clubId
                  };
                } else {
                  dispStats = {
                    appearances: fApps,
                    starts: fStarts,
                    minutes: fMins,
                    goals: fGoals,
                    assists: fAssists,
                    cleanSheets: fCS,
                    yellowCards: fYellow,
                    redCards: fRed,
                    avgRating: fApps > 0 ? +(fRatingSum / fApps).toFixed(2) : 0,
                    saves: fSaves,
                    goalsConceded: fConceded,
                    clubName: club?.name || player.clubId
                  };
                }
              } else if (selectedSeasonScope === 'career') {
                const historyList = player.seasonHistory || [];
                const totApps = (player.stats?.appearances || 0) + historyList.reduce((acc, h) => acc + (h.appearances || 0), 0);
                const totStarts = (player.stats?.starts || 0) + historyList.reduce((acc, h) => acc + (h.starts || 0), 0);
                const totMinutes = (player.stats?.minutes || 0) + historyList.reduce((acc, h) => acc + (h.minutes || 0), 0);
                const totGoals = (player.stats?.goals || 0) + historyList.reduce((acc, h) => acc + (h.goals || 0), 0);
                const totAssists = (player.stats?.assists || 0) + historyList.reduce((acc, h) => acc + (h.assists || 0), 0);
                const totClean = (player.stats?.cleanSheets || 0) + historyList.reduce((acc, h) => acc + (h.cleanSheets || 0), 0);
                const totYellow = (player.stats?.yellowCards || 0) + historyList.reduce((acc, h) => acc + (h.yellowCards || 0), 0);
                const totRed = (player.stats?.redCards || 0) + historyList.reduce((acc, h) => acc + (h.redCards || 0), 0);
                const weightedRatingSum = ((player.stats?.avgRating || 0) * (player.stats?.appearances || 0)) +
                  historyList.reduce((acc, h) => acc + ((h.avgRating || 0) * (h.appearances || 0)), 0);
                const avgR = totApps > 0 ? (weightedRatingSum / totApps) : 0;

                dispStats = {
                  appearances: totApps,
                  starts: totStarts,
                  minutes: totMinutes,
                  goals: totGoals,
                  assists: totAssists,
                  cleanSheets: totClean,
                  yellowCards: totYellow,
                  redCards: totRed,
                  avgRating: avgR,
                  saves: player.stats?.saves || 0,
                  goalsConceded: player.stats?.goalsConceded || 0,
                  clubName: tx('通算', 'Career', 'Carrera')
                };
              } else if (selectedSeasonScope !== 'current') {
                const hist = (player.seasonHistory || []).find(h => h.seasonId === selectedSeasonScope);
                if (hist) {
                  dispStats = {
                    appearances: hist.appearances || 0,
                    starts: hist.starts || 0,
                    minutes: hist.minutes || 0,
                    goals: hist.goals || 0,
                    assists: hist.assists || 0,
                    cleanSheets: hist.cleanSheets || 0,
                    yellowCards: hist.yellowCards || 0,
                    redCards: hist.redCards || 0,
                    avgRating: hist.avgRating || 0,
                    saves: 0,
                    goalsConceded: 0,
                    clubName: hist.clubName || hist.clubId
                  };
                }
              }

              return (
                <div className="space-y-4">
                  {/* Primary Stats Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="bg-[#0b0f17] p-3 rounded-xl border border-white/[0.08] text-center">
                      <span className="text-[10px] text-slate-500 block uppercase font-mono">{tx('出場 (先発/途中)', 'Apps (Start/Sub)', 'PJ (Tit/Sup)')}</span>
                      <span className="text-lg font-bold text-white font-mono tabular-nums">
                        {dispStats.appearances} <span className="text-xs text-slate-400 font-normal">({dispStats.starts}/{Math.max(0, dispStats.appearances - dispStats.starts)})</span>
                      </span>
                    </div>

                    <div className="bg-[#0b0f17] p-3 rounded-xl border border-white/[0.08] text-center">
                      <span className="text-[10px] text-slate-500 block uppercase font-mono">{tx('出場時間', 'Minutes', 'Minutos')}</span>
                      <span className="text-lg font-bold text-slate-200 font-mono tabular-nums">
                        {dispStats.minutes.toLocaleString()} <span className="text-xs text-slate-400 font-normal">{tx('分', 'm', 'm')}</span>
                      </span>
                    </div>

                    <div className="bg-[#0b0f17] p-3 rounded-xl border border-white/[0.08] text-center">
                      <span className="text-[10px] text-slate-500 block uppercase font-mono">{tx('得点 / アシスト', 'Goals / Assists', 'Goles / Asist')}</span>
                      <span className="text-lg font-bold text-emerald-400 font-mono tabular-nums">
                        {dispStats.goals} <span className="text-xs text-blue-400 font-bold">/ {dispStats.assists}</span>
                      </span>
                    </div>

                    <div className="bg-[#0b0f17] p-3 rounded-xl border border-white/[0.08] text-center">
                      <span className="text-[10px] text-slate-500 block uppercase font-mono">{tx('平均評価点 / MOTM', 'Avg Rating / MOTM', 'Media / MVP')}</span>
                      <span className="text-lg font-bold text-amber-400 font-mono tabular-nums">
                        {dispStats.avgRating > 0 ? dispStats.avgRating.toFixed(2) : '-'}
                        <span className="text-xs text-slate-400 ml-1">({player.stats?.motmAwards || 0})</span>
                      </span>
                    </div>
                  </div>

                  {/* Visual Bars: Minutes Played & Goals/Assists Ratio */}
                  {(() => {
                    const seasonMinsTarget = selectedSeasonScope === 'career' ? Math.max(3420, dispStats.minutes || 3420) : 3420;
                    const minsPct = Math.min(100, Math.round((dispStats.minutes / seasonMinsTarget) * 100));
                    const gaTotal = dispStats.goals + dispStats.assists;
                    const goalsPct = gaTotal > 0 ? Math.round((dispStats.goals / gaTotal) * 100) : 50;
                    const assistsPct = gaTotal > 0 ? 100 - goalsPct : 50;
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="bg-[#0b0f17] p-3 rounded-xl border border-white/[0.08] space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                            <span className="text-slate-400 font-semibold">{tx('出場稼働率 (3,420分基準)', 'Minutes Load (3,420m cap)', 'Carga de Minutos')}</span>
                            <span className="text-emerald-400 font-bold">{minsPct}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                            <div className="h-full rounded-full bg-emerald-500 transition-all duration-300" style={{ width: `${minsPct}%` }} />
                          </div>
                        </div>
                        <div className="bg-[#0b0f17] p-3 rounded-xl border border-white/[0.08] space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                            <span className="text-slate-400 font-semibold">{tx('攻撃貢献比 (G vs A)', 'Goal / Assist Share', 'Ratio Goles / Asist.')}</span>
                            <span className="text-slate-200 font-bold">
                              <span className="text-emerald-400">{dispStats.goals}G</span> · <span className="text-sky-400">{dispStats.assists}A</span>
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden flex">
                            {gaTotal > 0 ? (
                              <>
                                <div className="h-full bg-emerald-500" style={{ width: `${goalsPct}%` }} />
                                <div className="h-full bg-sky-400" style={{ width: `${assistsPct}%` }} />
                              </>
                            ) : (
                              <div className="h-full w-full bg-slate-700/40" />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Secondary Details Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="bg-[#0b0f17] p-2.5 rounded-xl border border-white/[0.08] text-center">
                      <span className="text-[10px] text-slate-500 block font-mono">{tx('最高 / 最低評価', 'High / Low Rating', 'Val. Máx / Mín')}</span>
                      <span className="text-sm font-bold text-white font-mono tabular-nums">
                        {player.stats?.highestRating ? player.stats.highestRating.toFixed(1) : '-'} / {player.stats?.lowestRating ? player.stats.lowestRating.toFixed(1) : '-'}
                      </span>
                    </div>
                    <div className="bg-[#0b0f17] p-2.5 rounded-xl border border-white/[0.08] text-center">
                      <span className="text-[10px] text-slate-500 block font-mono">{tx('クリーンシート', 'Clean Sheets', 'P. Imbatidas')}</span>
                      <span className="text-sm font-bold text-amber-300 font-mono tabular-nums">{dispStats.cleanSheets} {tx('試合', '', '')}</span>
                    </div>
                    <div className="bg-[#0b0f17] p-2.5 rounded-xl border border-white/[0.08] text-center">
                      <span className="text-[10px] text-slate-500 block font-mono">{tx('警告 / 退場', 'Yellow / Red', 'Amarillas / Rojas')}</span>
                      <span className="text-sm font-bold text-white font-mono tabular-nums">
                        🟨 {dispStats.yellowCards} · 🟥 {dispStats.redCards}
                      </span>
                    </div>
                    {player.position === 'GK' && (
                      <>
                        <div className="bg-[#0b0f17] p-2.5 rounded-xl border border-white/[0.08] text-center">
                          <span className="text-[10px] text-slate-500 block font-mono">{tx('セーブ数', 'Saves', 'Paradas')}</span>
                          <span className="text-sm font-bold text-cyan-400 font-mono tabular-nums">{dispStats.saves || Math.round(dispStats.appearances * 3.2)}</span>
                        </div>
                        <div className="bg-[#0b0f17] p-2.5 rounded-xl border border-white/[0.08] text-center">
                          <span className="text-[10px] text-slate-500 block font-mono">{tx('失点 / 1試合平均', 'Conceded / Match', 'Encajados / PJ')}</span>
                          <span className="text-sm font-bold text-rose-400 font-mono tabular-nums">
                            {dispStats.goalsConceded || Math.max(0, Math.round(dispStats.appearances * 1.1))} ({dispStats.appearances > 0 ? ((dispStats.goalsConceded || Math.round(dispStats.appearances * 1.1)) / dispStats.appearances).toFixed(2) : '0.00'})
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  {/* National Team vs Club Separate Record */}
                  <div className="bg-[#0b0f17] p-3.5 rounded-2xl border border-sky-500/25 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-sky-300">{tx('代表通算成績 (A代表キャリア・クラブ通算とは別集計)', 'National Team Career (Separate from Club Stats)', 'Carrera Internacional (Separada del Club)')}</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {tx('代表資格:', 'Eligibility:', 'Elegibilidad:')} {localizeNat(player.nationalTeamLockedCode || player.nationality)}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2 text-center text-xs font-mono tabular-nums">
                      <div className="bg-[#121926]/85 p-2 rounded-lg border border-white/[0.08]">
                        <span className="text-[10px] text-slate-500 block">{tx('キャップ', 'Caps', 'Int.')}</span>
                        <span className="font-bold text-white">{player.nationalStats?.appearances ?? player.nationalCaps ?? 0}</span>
                      </div>
                      <div className="bg-[#121926]/85 p-2 rounded-lg border border-white/[0.08]">
                        <span className="text-[10px] text-slate-500 block">{tx('ゴール', 'Goals', 'Goles')}</span>
                        <span className="font-bold text-emerald-400">{player.nationalStats?.goals ?? player.nationalGoals ?? 0}</span>
                      </div>
                      <div className="bg-[#121926]/85 p-2 rounded-lg border border-white/[0.08]">
                        <span className="text-[10px] text-slate-500 block">{tx('アシスト', 'Assists', 'Asist.')}</span>
                        <span className="font-bold text-blue-400">{player.nationalStats?.assists ?? 0}</span>
                      </div>
                      <div className="bg-[#121926]/85 p-2 rounded-lg border border-white/[0.08]">
                        <span className="text-[10px] text-slate-500 block">{tx('平均評価', 'Rating', 'Val.')}</span>
                        <span className="font-bold text-amber-300">
                          {player.nationalStats?.avgRating ? player.nationalStats.avgRating.toFixed(2) : '-'}
                        </span>
                      </div>
                      <div className="bg-[#121926]/85 p-2 rounded-lg border border-white/[0.08]">
                        <span className="text-[10px] text-slate-500 block">MOTM</span>
                        <span className="font-bold text-amber-300">{player.nationalStats?.motmAwards ?? 0}</span>
                      </div>
                    </div>
                  </div>

                  {/* Chronological Season History Table */}
                  <div className="bg-[#0b0f17] rounded-2xl border border-white/[0.08] overflow-hidden">
                    <div className="p-3 bg-[#121926] border-b border-white/[0.08] text-xs font-bold text-slate-300">
                      {tx('歴代シーズン戦績アーカイブ (Season-by-Season History)', 'Season-by-Season History', 'Historial por Temporada')}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#0e1420]/85 text-slate-400 font-mono text-[10px] uppercase border-b border-white/[0.08]">
                          <tr>
                            <th className="py-2.5 px-3">{tx('シーズン', 'Season', 'Temp.')}</th>
                            <th className="py-2.5 px-3">{tx('所属クラブ', 'Club', 'Club')}</th>
                            <th className="py-2.5 px-2 text-center">{tx('出場', 'App', 'PJ')}</th>
                            <th className="py-2.5 px-2 text-center">{tx('先発', 'St', 'Tit')}</th>
                            <th className="py-2.5 px-2 text-center text-emerald-400">{tx('得点', 'G', 'G')}</th>
                            <th className="py-2.5 px-2 text-center text-blue-400">{tx('アシスト', 'A', 'A')}</th>
                            <th className="py-2.5 px-2 text-center text-amber-300">CS</th>
                            <th className="py-2.5 px-2 text-center text-yellow-400">{tx('警告', 'YC', 'TA')}</th>
                            <th className="py-2.5 px-2 text-center">{tx('平均点', 'Avg', 'Med')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 font-mono">
                          {/* Current Season */}
                          <tr className="bg-emerald-950/20 text-slate-200">
                            <td className="py-2.5 px-3 font-bold text-emerald-400">{tx('今季（公式戦）', 'Current Season', 'Temp. Actual')}</td>
                            <td className="py-2.5 px-3 font-sans">{club?.name || player.clubId}</td>
                            <td className="py-2.5 px-2 text-center font-bold text-white">{player.stats?.appearances || 0}</td>
                            <td className="py-2.5 px-2 text-center">{player.stats?.starts || 0}</td>
                            <td className="py-2.5 px-2 text-center font-bold text-emerald-400">{player.stats?.goals || 0}</td>
                            <td className="py-2.5 px-2 text-center font-bold text-blue-400">{player.stats?.assists || 0}</td>
                            <td className="py-2.5 px-2 text-center">{player.stats?.cleanSheets || 0}</td>
                            <td className="py-2.5 px-2 text-center">{player.stats?.yellowCards || 0}</td>
                            <td className="py-2.5 px-2 text-center font-bold">
                              {player.stats?.avgRating && player.stats.avgRating > 0 ? player.stats.avgRating.toFixed(2) : '-'}
                            </td>
                          </tr>

                          {/* Past Seasons */}
                          {(player.seasonHistory || []).map(h => (
                            <tr key={h.seasonId} className="hover:bg-[#121926]/40 text-slate-300">
                              <td className="py-2.5 px-3 font-semibold">{h.seasonId}</td>
                              <td className="py-2.5 px-3 font-sans">{h.clubName || h.clubId}</td>
                              <td className="py-2.5 px-2 text-center font-bold text-white">{h.appearances}</td>
                              <td className="py-2.5 px-2 text-center">{h.starts}</td>
                              <td className="py-2.5 px-2 text-center font-bold text-emerald-400">{h.goals}</td>
                              <td className="py-2.5 px-2 text-center font-bold text-blue-400">{h.assists}</td>
                              <td className="py-2.5 px-2 text-center">{h.cleanSheets}</td>
                              <td className="py-2.5 px-2 text-center">{h.yellowCards}</td>
                              <td className="py-2.5 px-2 text-center font-bold">
                                {h.avgRating > 0 ? h.avgRating.toFixed(2) : '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Suspension Tracking & History Breakdown */}
                  <div className="bg-[#0b0f17] p-4 rounded-2xl border border-white/[0.08] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                        <span className="text-xs font-bold text-white">{tx('大会別出場停止ステータス・処分履歴', 'Suspension Status & History', 'Estado de Sanciones e Historial')}</span>
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-400">
                        {tx(`今季停止: ${player.suspension?.seasonSuspensionCount || 0}回 · 通算: ${player.suspension?.careerSuspensionCount || 0}回`, `Season: ${player.suspension?.seasonSuspensionCount || 0} · Career: ${player.suspension?.careerSuspensionCount || 0}`, `Temp: ${player.suspension?.seasonSuspensionCount || 0} · Carrera: ${player.suspension?.careerSuspensionCount || 0}`)}
                      </span>
                    </div>

                    {/* Active Suspension Alert or Healthy Status */}
                    <div className="p-3 rounded-xl bg-[#121926] border border-white/[0.08] text-xs">
                      {player.suspension && (
                        (player.suspension.matchesRemaining > 0 && player.suspension.isSuspended) ||
                        (player.suspension.competitionSuspensions && Object.values(player.suspension.competitionSuspensions).some(v => (v || 0) > 0))
                      ) ? (
                        <div className="space-y-1.5 text-red-300">
                          <div className="font-bold flex items-center gap-1.5 text-red-400">
                            <span>⚠️ {tx('現在消化中の出場停止処分があります', 'Player is currently serving a suspension', 'El jugador cumple actualmente una sanción')}</span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-300">
                            {tx('対象大会カテゴリ:', 'Competition:', 'Competición:')} <strong className="text-white">{localizeComp(player.suspension.competitionCategory || '公式戦')}</strong>
                          </div>
                          <div className="text-[11px] font-mono text-slate-300">
                            {tx('残り消化試合数:', 'Matches Remaining:', 'Partidos restantes:')} <strong className="text-red-400">{player.suspension.matchesRemaining || 1} {tx('試合', 'matches', 'partidos')}</strong>
                          </div>
                          {player.suspension.reason && (
                            <div className="text-[11px] text-slate-400">
                              {tx('処分事由:', 'Reason:', 'Motivo:')} {tr(player.suspension.reason)}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-emerald-400 font-semibold flex items-center gap-1.5">
                          <UserCheck className="w-4 h-4" />
                          <span>{tx('現在消化中の出場停止処分はありません（公式戦出場可能）', 'No active suspensions (eligible for all official matches)', 'Sin sanciones activas (disponible para jugar)')}</span>
                        </div>
                      )}
                    </div>

                    {/* Competition-Specific Suspensions Breakdown */}
                    {player.suspension?.competitionSuspensions && Object.keys(player.suspension.competitionSuspensions).length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
                        {[
                          { key: 'league', label: tx('リーグ戦', 'League', 'Liga') },
                          { key: 'domestic_cup', label: tx('国内カップ', 'Dom. Cup', 'Copa Nac.') },
                          { key: 'ucl', label: 'CL' },
                          { key: 'uel', label: 'EL' },
                          { key: 'uecl', label: 'ECL' }
                        ].map(c => {
                          const remaining = (player.suspension?.competitionSuspensions as any)?.[c.key] || 0;
                          return (
                            <div key={c.key} className="p-2 rounded-xl bg-[#121926] border border-white/[0.08]">
                              <span className="text-[10px] text-slate-400 block">{c.label}</span>
                              <span className={`text-xs font-mono font-bold ${remaining > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                                {remaining > 0 ? tx(`残${remaining}試合`, `${remaining} left`, `${remaining} rest.`) : tx('出場可', 'Eligible', 'Disponible')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Detailed Suspension History Log */}
                    {player.suspension?.suspensionHistory && player.suspension.suspensionHistory.length > 0 ? (
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[11px] text-slate-400 font-bold block">{tx('出場停止処分履歴 (今シーズン)', 'Suspension Log (This Season)', 'Historial de Sanciones')}</span>
                        <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                          {player.suspension.suspensionHistory.map((h, i) => (
                            <div key={i} className="flex items-center justify-between text-[11px] p-2 rounded-lg bg-[#121926] border border-white/[0.07]">
                              <div className="flex items-center gap-2">
                                <span className="text-slate-500 font-mono">{h.date}</span>
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-slate-800 text-slate-300 font-bold">
                                  {localizeComp(h.competitionCategory)}
                                </span>
                                <span className="text-slate-200">{tr(h.suspensionReason)}</span>
                              </div>
                              <span className="font-mono text-slate-400 text-[10px]">
                                {h.suspensionMatchesRemaining > 0 ? tx(`残${h.suspensionMatchesRemaining}試合`, `${h.suspensionMatchesRemaining} left`, `${h.suspensionMatchesRemaining} rest.`) : tx('消化済', 'Served', 'Cumplida')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 italic">
                        {tx('※ 過去の処分履歴はありません。', '• No suspension history this season.', '• Sin historial de sanciones esta temporada.')}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          <>
            {/* Status Highlights: Individualized Stamina, Fatigue & Condition */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <div className="bg-[#0b0f17] p-3.5 rounded-2xl border border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  <span>{t.remainingStaminaLabel} / {t.fatigue}</span>
                  <span className="font-mono text-emerald-300 tabular-nums">
                    {t.naturalStaminaLabel}: {player.stamina ?? 75} / {player.maxStamina ?? 100}
                  </span>
                </div>
                <FatigueGauge fatigue={player.fatigue} size="md" showFraction showLabel />
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] text-slate-400 font-mono tabular-nums border-t border-white/[0.06]">
                  <span>
                    {t.recoveryStateLabel}: <strong className="text-slate-200">{localizeRecoveryState(player.recoveryState, language)}</strong>
                  </span>
                  <span>
                    {t.minutesPlayedLabel}: <strong className="text-slate-200">{player.recentMinutesPlayed ?? 0}&apos;</strong>
                  </span>
                </div>
              </div>

              <div className="bg-[#0b0f17] p-3.5 rounded-2xl border border-white/[0.08] space-y-2">
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  {t.condition} (Match Form)
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <ConditionDot condition={player.condition} showLabel />
                </div>
                {(player.matchStartStamina !== undefined || player.matchEndStamina !== undefined) && (
                  <div className="text-[10px] text-slate-400 font-mono tabular-nums pt-1 border-t border-white/[0.06] flex items-center justify-between">
                    <span>{t.preMatchStaminaLabel}: {Math.round(player.matchStartStamina ?? 100)}%</span>
                    <span className={getStaminaTier(Math.round(player.matchEndStamina ?? getPlayerStaminaPercent(player))).textColor}>
                      {t.postMatchStaminaLabel}: {Math.round(player.matchEndStamina ?? getPlayerStaminaPercent(player))}%
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Contract, Health, and Trust Status Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
              <div className="bg-[#0b0f17] p-3 rounded-xl border border-white/[0.08]">
                <span className="text-[10px] text-slate-500 block">{tx('契約年数・役割', 'Contract & Role', 'Contrato y Rol')}</span>
                <div className="text-xs font-bold text-white mt-0.5">
                  {tx(`残${player.contractYears}年`, `${player.contractYears}y left`, `${player.contractYears}a rest.`)} · {tr(player.squadRole)}
                </div>
              </div>

              <div className="bg-[#0b0f17] p-3 rounded-xl border border-white/[0.08]">
                <span className="text-[10px] text-slate-500 block">{tx('市場価値・週給', 'Market Value & Wage', 'Valor y Salario')}</span>
                <div className="text-xs font-bold text-emerald-400 font-mono mt-0.5">
                  €{((player.marketValue ?? 0) / 1000000).toFixed(1)}M ({tx(`週給${formatWeeklyWageShort(player.wage ?? 0)}`, `${formatWeeklyWageShort(player.wage ?? 0)}/wk`, `${formatWeeklyWageShort(player.wage ?? 0)}/sem`)})
                </div>
              </div>

              <div className="bg-[#0b0f17] p-3 rounded-xl border border-white/[0.08]">
                <span className="text-[10px] text-slate-500 block">{tx('健康状態・出場資格', 'Health & Eligibility', 'Salud y Disponibilidad')}</span>
                <div className="text-xs font-bold mt-0.5">
                  {player.injuryStatus === 'INJURED' || player.injury?.isInjured ? (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-red-400 font-black">
                        <span className="px-1.5 py-0.5 rounded bg-red-950 border border-red-800 text-[10px]">{tx('【負傷】', 'INJURED', 'LESIONADO')}</span>
                        <span>{tx('負傷中', 'Injured', 'Lesionado')}（{localizeInjury(player.injuryType || player.injury?.type || '負傷')}）</span>
                      </div>
                      <div className="text-[11px] text-red-300 font-mono">
                        {tx('復帰予定：', 'Return: ', 'Regreso: ')}{player.injuryReturnDate || player.injury?.returnDate || tx('診断中', 'TBD', 'Pendiente')}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {tx(`あと ${player.injuryDaysRemaining || player.injury?.recoveryDays || 0} 日`, `${player.injuryDaysRemaining || player.injury?.recoveryDays || 0} days left`, `${player.injuryDaysRemaining || player.injury?.recoveryDays || 0} días`)}
                      </div>
                    </div>
                  ) : player.suspension?.isSuspended ? (
                    <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                      <span className="px-1.5 py-0.5 rounded bg-amber-950 border border-amber-800 text-[10px]">{tx('【出場停止】', 'SUSPENDED', 'SANCIONADO')}</span>
                      <span>{tx(`停止中 (残${player.suspension.matchesRemaining}試合)`, `Suspended (${player.suspension.matchesRemaining}m left)`, `Sancionado (${player.suspension.matchesRemaining}p)`)}</span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <span className="text-emerald-400 font-bold flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        {tx('HEALTHY (出場可能)', 'HEALTHY (Available)', 'APTO (Disponible)')}
                      </span>
                      {getPlayerStaminaPercent(player) < 25 && (
                        <div className="text-[10px] text-rose-400 font-bold">
                          {tx(`【残スタミナ低下警告: ${getPlayerStaminaPercent(player)}%】負傷リスク上昇中`, `[Low Stamina Warning: ${getPlayerStaminaPercent(player)}%] High Injury Risk`, `[Alerta Energía: ${getPlayerStaminaPercent(player)}%] Alto Riesgo`)}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {(player.salaryPromise || (player.negotiationHistory && player.negotiationHistory.length > 0)) && (
              <div className="bg-[#0b0f17]/90 border border-white/[0.08] rounded-2xl p-3.5 mb-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                    {tx('昇給約束・契約交渉履歴', 'Salary Promise & Contract Log', 'Promesa Salarial e Historial')}
                  </span>
                  {player.salaryPromise && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded border whitespace-nowrap ${
                        player.salaryPromise.status === 'active'
                          ? 'bg-amber-950/70 text-amber-300 border-amber-700/60'
                          : player.salaryPromise.status === 'fulfilled'
                          ? 'bg-blue-950/50 text-emerald-300 border-emerald-700/60'
                          : player.salaryPromise.status === 'expired' || player.salaryPromise.status === 're_demanding'
                          ? 'bg-orange-950/70 text-orange-300 border-orange-700/60'
                          : 'bg-rose-950/70 text-rose-300 border-rose-700/60'
                      }`}
                    >
                      {player.salaryPromise.status === 'active'
                        ? tx(`約束中 (期限: ${player.salaryPromise.deadlineDate})`, `Promised (Due ${player.salaryPromise.deadlineDate})`, `Promesa Activa (${player.salaryPromise.deadlineDate})`)
                        : player.salaryPromise.status === 'fulfilled'
                        ? tx('履行済み', 'Fulfilled', 'Cumplida')
                        : player.salaryPromise.status === 'expired'
                        ? tx(`期限切れ (${player.salaryPromise.deadlineDate})`, `Expired (${player.salaryPromise.deadlineDate})`, `Expirada (${player.salaryPromise.deadlineDate})`)
                        : player.salaryPromise.status === 're_demanding'
                        ? tx(`再要求中 (再期限: ${player.salaryPromise.secondDeadlineDate || player.salaryPromise.deadlineDate})`, `Re-demanding (Due ${player.salaryPromise.secondDeadlineDate || player.salaryPromise.deadlineDate})`, `Reclamando`)
                        : player.salaryPromise.status === 'rejected'
                        ? tx('拒否済み', 'Rejected', 'Rechazada')
                        : tx('未履行', 'Broken', 'Incumplida')}
                    </span>
                  )}
                </div>
                {player.salaryPromise && (
                  <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-3 font-mono tabular-nums">
                    <span>
                      {tx('約束目標週給', 'Promised Target')}:{' '}
                      <strong className="text-emerald-400">
                        €{(((player.salaryPromise.promisedWage || player.salaryPromise.requestedMinWage) || 0) / 1000).toFixed(0)}k/wk
                      </strong>
                    </span>
                    <span className="text-slate-500">·</span>
                    <span>
                      {tx('合意日', 'Promised')}: {player.salaryPromise.createdDate}
                    </span>
                    {player.salaryPromise.resolvedDate && (
                      <>
                        <span className="text-slate-500">·</span>
                        <span>
                          {tx('確定日', 'Resolved')}: {player.salaryPromise.resolvedDate}
                        </span>
                      </>
                    )}
                  </div>
                )}
                {player.negotiationHistory && player.negotiationHistory.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-white/[0.07] max-h-36 overflow-y-auto">
                    {player.negotiationHistory.slice(0, 6).map(entry => (
                      <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                        <span className="text-slate-200">{tr(entry.note)}</span>
                        <span className="text-[10px] font-mono text-slate-500 tabular-nums">{entry.date}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Playable Positions Map (守れるポジション・適性一覧) */}
            <div className="mb-4">
              <PlayablePositionsMap player={player} />
            </div>

            {/* Detailed Attributes: Radar + Color-Coded StatBars */}
            <div className="bg-[#0e1420]/75 border border-white/[0.08] rounded-2xl p-4 mb-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2">
                <div className="text-xs font-bold text-white uppercase tracking-wider">
                  {tx('能力プロファイル・パラメータ詳細', 'Ability Radar & Detailed Attributes', 'Radar y Atributos Detallados')}
                </div>
                <div className="flex items-center gap-3 text-[10px] font-mono text-slate-400">
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                    {tx('現在値', 'Current', 'Actual')}
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
                    {tx('潜在上限', 'Potential', 'Potencial')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-5 flex flex-col items-center justify-center bg-[#121926]/60 border border-white/[0.07] rounded-2xl p-3">
                  <AbilityRadarChart axes={buildPlayerRadarAxes(player, true)} size={215} />
                  <div className="w-full mt-2 px-1">
                    <OvrPotBar ovr={player.ovr} potential={player.potential} compact />
                  </div>
                </div>
                <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
                  <StatBar label={tx('PAC · スピード', 'PAC · Pace', 'RIT · Ritmo')} value={player.pace} />
                  <StatBar label={tx('SHO · 決定力', 'SHO · Shooting', 'TIR · Tiro')} value={player.shooting} />
                  <StatBar label={tx('PAS · パス', 'PAS · Passing', 'PAS · Pase')} value={player.passing} />
                  <StatBar label={tx('DRI · ドリブル', 'DRI · Dribbling', 'REG · Regate')} value={player.dribbling} />
                  <StatBar label={tx('DEF · 守備力', 'DEF · Defending', 'DEF · Defensa')} value={player.defending} />
                  <StatBar label={tx('PHY · フィジカル', 'PHY · Physical', 'FIS · Físico')} value={player.physical} />
                </div>
              </div>
            </div>

            {/* GK Dedicated Attributes Section (6 Primary + 8 Secondary) */}
            {player.position === 'GK' && (() => {
              const gkAttrs = player.gkAttributes || syncPlayerGkAttributes(player).gkAttributes;
              if (!gkAttrs) return null;
              return (
                <div className="bg-[#0e1420]/85 border border-cyan-500/30 rounded-2xl p-4 mb-4 space-y-4">
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                    <div className="text-xs font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-cyan-400" />
                      <span>{tx('GK専用能力詳細（主要6項目＋補助8項目）', 'Goalkeeper Attributes (6 Core + 8 Secondary)', 'Atributos de Portero')}</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums">{tx('GK総合', 'GK OVR', 'POR MED')} {player.gk || player.ovr}</span>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider block mb-2">{tx('主要GK能力 (6項目)', 'Core GK Attributes (6)', 'Atributos Principales (6)')}</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                      {[
                        { label: tx('セービング', 'Saving', 'Paradas'), val: gkAttrs.gkSaving },
                        { label: tx('GK反応', 'Reflexes', 'Reflejos'), val: gkAttrs.gkReflexes },
                        { label: tx('GKポジショニング', 'Positioning', 'Posicionamiento'), val: gkAttrs.gkPositioning },
                        { label: tx('ハンドリング', 'Handling', 'Manejo'), val: gkAttrs.gkHandling },
                        { label: tx('飛び出し', 'Rushing Out', 'Salidas'), val: gkAttrs.gkRushingOut },
                        { label: tx('クロス対応', 'Cross Claiming', 'Juego Aéreo'), val: gkAttrs.gkCrossClaiming }
                      ].map(item => (
                        <StatBar key={item.label} label={item.label} value={item.val} />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">{tx('GK補助能力 (8項目)', 'Secondary GK Attributes (8)', 'Atributos Secundarios (8)')}</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                      {[
                        { label: tx('ショートパス', 'Short Passing', 'Pase Corto'), val: gkAttrs.shortPassing },
                        { label: tx('ロングパス', 'Long Passing', 'Pase Largo'), val: gkAttrs.longPassing },
                        { label: tx('キック精度', 'Kicking', 'Saque'), val: gkAttrs.kickingAccuracy },
                        { label: tx('フィジカル', 'Physical', 'Físico'), val: gkAttrs.physical },
                        { label: tx('ジャンプ', 'Jumping', 'Salto'), val: gkAttrs.jumping },
                        { label: tx('スピード', 'Pace', 'Ritmo'), val: gkAttrs.pace },
                        { label: tx('スタミナ', 'Stamina', 'Resistencia'), val: gkAttrs.stamina },
                        { label: tx('冷静さ', 'Composure', 'Compostura'), val: gkAttrs.composure }
                      ].map(item => (
                        <StatBar key={item.label} label={item.label} value={item.val} />
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Player Skills & Rare Skills Section */}
            <div className="bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-4 mb-4 space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-400" />
                  <span>{tx('選手スキル・特殊レアスキル', 'Player Skills & Rare Traits', 'Habilidades y Rasgos Especiales')}</span>
                </div>
                <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                  {tx(`通常 ${(player.skills || []).length} / レア ${(player.rareSkills || []).length}`, `Regular ${(player.skills || []).length} / Rare ${(player.rareSkills || []).length}`, `Normal ${(player.skills || []).length} / Raras ${(player.rareSkills || []).length}`)}
                </span>
              </div>

              {(player.rareSkills && player.rareSkills.length > 0) && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">★ {tx('希少レアスキル', 'Rare Traits', 'Rasgos Raros')}</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {player.rareSkills.map(rs => {
                      const def = getSkillDefinition(rs.id);
                      return (
                        <div key={rs.id} className="p-2.5 rounded-xl bg-amber-950/25 border border-amber-500/40 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-amber-200">{def?.name ? tr(def.name) : rs.id}</span>
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/30">
                              {tr(rs.tier)}
                            </span>
                          </div>
                          {def && (
                            <p className="text-[10px] text-slate-300 leading-relaxed">{tr(def.description)}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {(player.skills && player.skills.length > 0) ? (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{tx('所持スキル（A〜H分類・習熟度）', 'Acquired Skills & Mastery', 'Habilidades Adquiridas')}</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {player.skills.map(sk => {
                      const def = getSkillDefinition(sk.id);
                      const tierStyle =
                        sk.tier === '卓越' ? 'bg-purple-500/20 text-purple-200 border-purple-500/40' :
                        sk.tier === '熟練' ? 'bg-emerald-500/20 text-emerald-300 border-blue-500/40' :
                        sk.tier === '成長中' ? 'bg-blue-500/20 text-blue-300 border-blue-500/40' :
                        'bg-slate-800 text-slate-300 border-white/[0.10]';
                      return (
                        <div key={sk.id} className="p-2.5 rounded-xl bg-[#121926] border border-white/[0.08] space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[10px] text-slate-500 block font-mono">
                                {def ? `${def.category}. ${tr(SKILL_CATEGORY_LABELS[def.category])}` : 'SKILL'}
                              </span>
                              <span className="text-xs font-bold text-white truncate block">{def?.name ? tr(def.name) : sk.id}</span>
                            </div>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0 ${tierStyle}`}>
                              {tr(sk.tier)} ({Math.round(sk.progressPoints || 0)}%)
                            </span>
                          </div>
                          {def && (
                            <p className="text-[10px] text-slate-400 leading-relaxed">{tr(def.description)}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500">{tx('まだ通常スキルを習得していません。公式戦での活躍により新規習得します。', 'No skills learned yet. Strong performances in official matches unlock new skills.', 'Aún no ha aprendido habilidades. Destaca en partidos oficiales para desbloquearlas.')}</div>
              )}
            </div>

            {/* Dynamic Market Value Breakdown */}
            {(() => {
              const mvExplain = explainPlayerMarketValue(player, club?.league);
              return (
                <div className="bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-4 mb-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4 text-emerald-400" />
                      <span>{tx('リアルタイム市場価値推移', 'Live Market Value History', 'Evolución del Valor de Mercado')}</span>
                    </span>
                    <span className="font-mono font-black text-emerald-400 text-sm tabular-nums">
                      €{((player.marketValue ?? 0) / 1000000).toFixed(1)}M
                    </span>
                  </div>
                  <PlayerMarketValueChart player={player} />
                  <div className="rounded-xl bg-[#121926] border border-white/[0.07] p-2.5 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-200">
                      {tx('変動要因: ', 'Drivers: ', 'Factores: ')}
                      <span className="text-sky-300">{tx(mvExplain.summaryJa, mvExplain.summaryEn, mvExplain.summaryEs)}</span>
                    </div>
                    {mvExplain.factors.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {mvExplain.factors.map(f => (
                          <span
                            key={f.key}
                            className={`px-2 py-0.5 rounded border text-[10px] font-mono tabular-nums ${
                              f.deltaPct > 0
                                ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-300'
                                : 'bg-rose-950/60 border-rose-500/35 text-rose-300'
                            }`}
                          >
                            {tx(f.labelJa, f.labelEn, f.labelEs)} {f.deltaPct > 0 ? '+' : ''}{f.deltaPct}%
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  {player.marketValueHistory && player.marketValueHistory.length > 0 ? (
                    <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                      {player.marketValueHistory.slice(-4).reverse().map((entry, idx) => (
                        <div key={idx} className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-[#121926] border border-white/[0.07]">
                          <span className="text-slate-400 font-mono tabular-nums">{entry.date} · {tr(entry.reason)}</span>
                          <span className="font-mono font-bold text-emerald-300 tabular-nums">€{((entry.value ?? 0) / 1000000).toFixed(1)}M</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      {tx(
                        '同じ日・同じ条件では同一の評価値になり、成績・年齢・残契約・需要の変化に応じて更新されます。',
                        'Values stay consistent on the same day and update with form, age, remaining contract, and market demand.',
                        'El valor se mantiene igual el mismo día y cambia según rendimiento, edad, contrato restante y demanda.'
                      )}
                    </p>
                  )}
                </div>
              );
            })()}

            {/* Calibrated OVR Growth Progress & History */}
            {(player.ovrGrowthProgress !== undefined || (player.growthHistory && player.growthHistory.length > 0)) && (
              <div className="bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-4 mb-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-sky-400" />
                    <span>{tx('成長・衰えゲージ & 履歴', 'OVR Growth Progress & History', 'Progreso de Media')}</span>
                  </span>
                  <span className="text-[11px] font-mono font-bold text-sky-300 tabular-nums">
                    {Math.round(player.ovrGrowthProgress ?? 0)} / 100
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#121926] overflow-hidden border border-white/[0.08]">
                  <div
                    className={`h-full transition-all ${
                      (player.ovrGrowthProgress ?? 0) < 0 ? 'bg-rose-500' : 'bg-sky-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.abs(player.ovrGrowthProgress ?? 0))}%` }}
                  />
                </div>
                <PlayerOvrTrendChart player={player} />
                {player.growthHistory && player.growthHistory.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                    {player.growthHistory.slice(-4).reverse().map((gh, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-[#121926] border border-white/[0.07] gap-2">
                        <span className="text-slate-400 truncate">{gh.date} · {tr(gh.reason)}</span>
                        <span className={`font-mono font-bold tabular-nums shrink-0 ${gh.delta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {gh.fromOvr} → {gh.toOvr} ({gh.delta >= 0 ? `+${gh.delta}` : gh.delta})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Personality & Playstyle */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <div className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08]">
                <span className="text-[10px] text-slate-500 block">{tx('プレースタイル', 'Playstyle', 'Estilo de Juego')}</span>
                <span className="text-xs font-bold text-blue-300 mt-0.5 block">{localizeStyle(player.playstyle)}</span>
              </div>
              <div className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08]">
                <span className="text-[10px] text-slate-500 block">{tx('パーソナリティ (性格)', 'Personality', 'Personalidad')}</span>
                <span className="text-xs font-bold text-purple-300 mt-0.5 block">{tr(player.personality)}</span>
              </div>
            </div>

            {/* Player Transfer History */}
            {(() => {
              const directEntries: PlayerTransferHistoryEntry[] = Array.isArray(player.transferHistory) ? player.transferHistory : [];
              const seenIds = new Set(directEntries.map(e => e.id));
              const worldEntries: PlayerTransferHistoryEntry[] = (transferHistory || [])
                .filter(rec => rec.playerId === player.id && !seenIds.has(rec.id))
                .map(rec => ({
                  id: rec.id,
                  date: rec.date,
                  fromClubId: rec.sellerClubId,
                  fromClubName: clubs?.[rec.sellerClubId]?.name,
                  toClubId: rec.buyerClubId,
                  toClubName: clubs?.[rec.buyerClubId]?.name,
                  fee: rec.fee,
                  type: rec.type,
                  note: rec.note
                }));
              const mergedTransfers = [...directEntries, ...worldEntries].sort((a, b) => b.date.localeCompare(a.date));
              if (mergedTransfers.length === 0) return null;

              return (
                <div className="bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-4 mb-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <ArrowRightLeft className="w-4 h-4 text-sky-400" />
                      <span>{tx('移籍履歴・ローン経歴', 'Transfer & Loan History', 'Historial de Traspasos')}</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums">{mergedTransfers.length}</span>
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {mergedTransfers.map(item => {
                      const fromLabel = clubs?.[item.fromClubId]?.shortName || clubs?.[item.fromClubId]?.name || item.fromClubName || item.fromClubId;
                      const toLabel = clubs?.[item.toClubId]?.shortName || clubs?.[item.toClubId]?.name || item.toClubName || item.toClubId;
                      const badgeLabel =
                        item.type === 'loan'
                          ? tx('ローン', 'Loan', 'Cesión')
                          : item.type === 'loan_return'
                          ? tx('ローン復帰', 'Loan Return', 'Regreso')
                          : item.type === 'dev_loan'
                          ? tx('育成ローン', 'Dev Loan', 'Cesión Form.')
                          : item.type === 'buy_option'
                          ? tx('買取OP', 'Buy Option', 'Op. Compra')
                          : tx('完全移籍', 'Permanent', 'Traspaso');
                      const badgeClass =
                        item.type === 'loan' || item.type === 'dev_loan'
                          ? 'bg-blue-950/80 text-blue-300 border-blue-800/70'
                          : item.type === 'loan_return'
                          ? 'bg-cyan-950/80 text-cyan-300 border-cyan-800/70'
                          : 'bg-emerald-950/80 text-emerald-300 border-emerald-800/70';

                      return (
                        <div key={item.id} className="p-2.5 rounded-xl bg-[#121926] border border-white/[0.07] text-[11px] space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-[10px] text-slate-400 tabular-nums">{item.date}</span>
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${badgeClass}`}>{badgeLabel}</span>
                              <span className="text-slate-200 font-semibold">
                                {fromLabel} → <span className="text-emerald-300">{toLabel}</span>
                              </span>
                            </div>
                            <span className="font-mono font-bold text-emerald-400 tabular-nums">
                              {item.fee > 0 ? `€${(item.fee / 1000000).toFixed(1)}M` : tx('€0 / 復帰', '€0 / Return', '€0')}
                            </span>
                          </div>
                          {item.note && (
                            <div className="text-[10px] text-slate-400">{tr(item.note)}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {player.isSpecialDesignated ? (
              <div className="p-3.5 rounded-xl bg-cyan-950/25 border border-cyan-500/30 mb-4 text-xs text-cyan-200 space-y-1">
                <div className="font-bold text-cyan-300">{tx('JFA・Jリーグ特別指定選手', 'JFA / J.League Special Designated Player', 'Jugador Designado Especial JFA')}</div>
                <div>
                  {tx('所属元:', 'University:', 'Universidad:')} <strong className="text-white">{player.specialDesignatedUniversity || tx('提携大学サッカー部', 'Partner University Team', 'Equipo Universitario')}</strong>
                </div>
                <p className="text-[11px] text-slate-300">
                  {tx(
                    '大学サッカー部に所属したままJリーグ公式戦への出場資格が付与された特別指定選手です（高校生対象の2種登録選手とは別枠）。',
                    'Eligible to play in official J.League matches while registered with a university team (distinct from Type-2 youth registration).',
                    'Elegible para jugar en la J.League mientras pertenece a un club universitario.'
                  )}
                </p>
              </div>
            ) : player.isType2Registered ? (
              <div className="p-3.5 rounded-xl bg-purple-950/25 border border-purple-500/30 mb-4 text-xs text-purple-200 space-y-1">
                <div className="font-bold text-purple-300">{tx('2種登録選手', 'Type-2 Youth Registered Player', 'Jugador Juvenil Tipo 2')}</div>
                <div>
                  {tx('登録区分:', 'Affiliation:', 'Afiliación:')} <strong className="text-white">{player.type2HighSchool || tx('クラブU-18 / 提携高校', 'Club U-18 / High School', 'Club Sub-18 / Instituto')}</strong>
                </div>
                <p className="text-[11px] text-slate-300">
                  {tx(
                    'ユース（U-18）または高校年代に在籍しながらトップチーム公式戦へ出場可能な2種登録選手です。高校公式戦重複日は出場できません。',
                    'U-18 or high school player eligible for senior official matches, except on dates overlapping with official high school tournaments.',
                    'Jugador juvenil elegible para el primer equipo salvo conflictos con torneos escolares oficiales.'
                  )}
                </p>
              </div>
            ) : null}
          </>
        )}

        {/* Transfer & Loan Listing Operations */}
        {isUserPlayer && (
          <div className="bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-4 mb-4 space-y-3">
            <div className="text-xs font-bold text-white uppercase tracking-wider flex flex-wrap items-center justify-between gap-2">
              <span>{tx('移籍・レンタル リスト管理', 'Transfer & Loan Listing', 'Lista de Transferibles y Cedibles')}</span>
              <span className="text-[10px] text-slate-400 font-normal">{tx('リスト登録するとAIクラブからオファーが届きやすくなります', 'Listing makes AI clubs more likely to send offers', 'Ponerlo en lista atrae más ofertas')}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleTransferList && onToggleTransferList(player.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  player.isTransferListed
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/[0.10]'
                }`}
              >
                {player.isTransferListed ? tx('✓ 移籍リストから除外', '✓ Remove from Transfer List', '✓ Quitar de Transferibles') : tx('＋ 移籍リストに追加', '+ Add to Transfer List', '+ Poner en Transferibles')}
              </button>

              <button
                type="button"
                onClick={() => onToggleLoanList && onToggleLoanList(player.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  player.isLoanListed
                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/[0.10]'
                }`}
              >
                {player.isLoanListed ? tx('✓ 期限付き移籍リストから除外', '✓ Remove from Loan List', '✓ Quitar de Cedibles') : tx('＋ 期限付き移籍リストに追加', '+ Add to Loan List', '+ Poner como Cedible')}
              </button>

              {player.isLoaned && player.loanOptionBuyFee && onExerciseBuyOption && (
                <button
                  type="button"
                  onClick={() => onExerciseBuyOption(player)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 whitespace-nowrap cursor-pointer"
                >
                  {tx(`買取オプションを行使 (€${(player.loanOptionBuyFee / 1000000).toFixed(1)}M)`, `Trigger Buy Option (€${(player.loanOptionBuyFee / 1000000).toFixed(1)}M)`, `Ejecutar Opción de Compra (€${(player.loanOptionBuyFee / 1000000).toFixed(1)}M)`)}
                </button>
              )}

              {isUserPlayer && !player.isRetired && !player.isLoaned && onRenewContract && (
                <button
                  type="button"
                  onClick={() => setShowRenewalPanel(v => !v)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer border ${
                    showRenewalPanel
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-emerald-950/50 hover:bg-emerald-900/50 text-emerald-300 border-emerald-500/40'
                  }`}
                >
                  {tx('契約更新交渉', 'Renew Contract', 'Renovar Contrato')}
                </button>
              )}
            </div>

            {/* Interactive Contract Renewal Negotiation Panel */}
            {isUserPlayer && !player.isRetired && !player.isLoaned && onRenewContract && showRenewalPanel && (() => {
              const curWage = Math.max(2000, player.wage || 5000);
              const ageFactor = player.age <= 24 ? 1.12 : player.age <= 29 ? 1.08 : player.age <= 33 ? 1.0 : 0.9;
              const ovrFactor = player.ovr >= 86 ? 1.12 : player.ovr >= 80 ? 1.08 : player.ovr >= 74 ? 1.04 : 1.0;
              const expectedWage = Math.max(2000, Math.round((curWage * ageFactor * ovrFactor * ((player.contractYears ?? 2) <= 1 ? 1.03 : 1.0)) / 500) * 500);
              const preferredYears = player.age >= 33 ? 1 : player.age >= 30 ? 2 : player.age >= 26 ? 3 : 4;
              const minWage = Math.max(1000, Math.round(curWage * 0.6 / 500) * 500);
              const maxWage = Math.max(expectedWage * 1.6, curWage * 1.8, 20000);
              const wageRatio = offerWage / expectedWage;
              const yearDiff = Math.abs(offerYears - preferredYears);
              let est = 55;
              if (wageRatio >= 1.15) est += 35;
              else if (wageRatio >= 1.05) est += 26;
              else if (wageRatio >= 0.98) est += 16;
              else if (wageRatio >= 0.9) est -= 5;
              else if (wageRatio >= 0.8) est -= 24;
              else est -= 45;
              est -= yearDiff * 7;
              est += Math.round(((player.managerTrust ?? 70) - 65) * 0.35);
              if ((player.contractYears ?? 2) <= 1 && wageRatio >= 1.0) est += 8;
              const estPct = Math.max(5, Math.min(98, Math.round(est)));
              const estColor = estPct >= 68 ? 'text-emerald-400' : estPct >= 40 ? 'text-amber-300' : 'text-rose-400';

              return (
                <div className="w-full mt-3 p-4 bg-[#0b0f17] border border-emerald-500/35 rounded-2xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-emerald-300">
                        {tx('契約更新交渉', 'Contract Renewal Negotiation')}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                        {tx('現在契約', 'Current')}: {player.contractYears ?? 1}{tx('年', 'y')} · €{(curWage / 1000).toFixed(1)}k/{tx('週', 'wk')}
                        {' · '}
                        {tx('希望目安', 'Expected')}: {preferredYears}{tx('年', 'y')} / €{(expectedWage / 1000).toFixed(1)}k
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className="text-[10px] text-slate-400 block">{tx('実受諾確率（抽選判定）', 'Acceptance Prob.')}</span>
                      <span className={`text-lg font-black ${estColor}`}>{estPct}%</span>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {tx(
                      `提示時の受諾確率 ${estPct}% で即決合意判定を行います（不成立時はカウンター提示または拒否）。`,
                      `Live probabilistic check at ${estPct}% chance to sign immediately (counter or reject otherwise).`
                    )}
                  </div>

                  {/* Wage Slider + Input */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-300 font-semibold">{tx('提示週給 (€)', 'Weekly Wage (€)')}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={offerWageInput}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^\d]/g, '');
                          setOfferWageInput(raw);
                          if (raw) {
                            const parsed = Math.min(Math.round(maxWage), Number(raw));
                            if (Number.isFinite(parsed)) setOfferWage(parsed);
                          }
                        }}
                        onBlur={() => {
                          const raw = offerWageInput.replace(/[^\d]/g, '');
                          const clamped = Math.max(minWage, Math.min(Math.round(maxWage), Number(raw) || curWage));
                          setOfferWage(clamped);
                          setOfferWageInput(String(clamped));
                        }}
                        className="w-32 px-2.5 py-1 rounded-lg bg-[#121926] border border-white/[0.14] text-right font-mono font-bold text-white text-xs"
                      />
                    </div>
                    <input
                      type="range"
                      min={minWage}
                      max={Math.round(maxWage)}
                      step={500}
                      value={Math.min(Math.round(maxWage), Math.max(minWage, offerWage))}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setOfferWage(v);
                        setOfferWageInput(String(v));
                      }}
                      className="w-full accent-emerald-500 cursor-pointer"
                    />
                  </div>

                  {/* Contract Years */}
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-300 font-semibold">{tx('契約年数', 'Contract Length')}</div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 4, 5].map(y => (
                        <button
                          key={y}
                          type="button"
                          onClick={() => setOfferYears(y)}
                          className={`py-2 rounded-lg text-xs font-mono font-bold border cursor-pointer transition-colors ${
                            offerYears === y
                              ? 'bg-emerald-600 text-white border-emerald-500'
                              : 'bg-[#121926] text-slate-300 border-white/[0.08] hover:border-white/20'
                          }`}
                        >
                          {y}{tx('年', 'Y')}
                        </button>
                      ))}
                    </div>
                  </div>

                  {renewalResult && (
                    <div className={`p-3 rounded-xl border text-xs space-y-2 ${
                      renewalResult.status === 'accepted'
                        ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                        : renewalResult.status === 'counter'
                          ? 'bg-amber-950/50 border-amber-500/40 text-amber-200'
                          : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                    }`}>
                      <p className="font-semibold">{renewalResult.message}</p>
                      {renewalResult.status === 'counter' && renewalResult.counterWage && renewalResult.counterYears && (
                        <button
                          type="button"
                          onClick={() => {
                            const res = onRenewContract(player.id, renewalResult.counterWage!, renewalResult.counterYears!);
                            setOfferWage(renewalResult.counterWage!);
                            setOfferWageInput(String(renewalResult.counterWage!));
                            setOfferYears(renewalResult.counterYears!);
                            setRenewalResult(res);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                        >
                          {tx(
                            `カウンター条件を受諾 (${renewalResult.counterYears}年 / €${(renewalResult.counterWage / 1000).toFixed(1)}k)`,
                            `Accept Counter (${renewalResult.counterYears}Y / €${(renewalResult.counterWage / 1000).toFixed(1)}k)`
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRenewalPanel(false)}
                      className="px-3.5 py-2 rounded-lg bg-[#182234] hover:bg-[#223048] text-slate-300 text-xs font-bold cursor-pointer"
                    >
                      {tx('閉じる', 'Close')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const res = onRenewContract(player.id, offerWage, offerYears);
                        setRenewalResult(res);
                      }}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                    >
                      {tx('更新オファーを提示', 'Submit Renewal Offer')}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Scheduled End-of-Season Retirement Banner & Recommendation with Confirmation Dialog */}
            {isUserPlayer && !player.isRetired && (player.retirementAnnounced || player.age >= 32 || player.injuryStatus === 'INJURED' || (player.injuryDaysRemaining || 0) >= 180 || (player.injury?.recoveryDays || 0) >= 180 || player.injuryType?.includes('前十字') || player.injuryType?.includes('アキレス腱')) && onRecommendRetirement && (
              <div className={`w-full mt-4 p-4 rounded-2xl space-y-2 border ${player.retirementAnnounced ? 'bg-amber-950/40 border-amber-500/50' : 'bg-rose-950/40 border-rose-500/40'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className={`flex items-center gap-2 text-xs font-bold ${player.retirementAnnounced ? 'text-amber-300' : 'text-rose-300'}`}>
                    <AlertTriangle className={`w-4 h-4 ${player.retirementAnnounced ? 'text-amber-400' : 'text-rose-400'}`} />
                    <span>
                      {player.retirementAnnounced
                        ? tx('今シーズン限りで引退', 'Retiring at End of Season', 'Se retira al final de temporada')
                        : tx('キャリア面談（引退勧告）', 'Career Consultation (Retirement Advice)', 'Consulta de Carrera (Retiro)')}
                    </span>
                  </div>
                  {player.retirementAnnounced && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-bold">
                      {tx('今シーズン限りで引退', 'Retiring End of Season', 'Retiro Fin Temp.')}
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {player.retirementAnnounced
                    ? tx(
                        `${localizePlayer(player.name)}は今シーズン限りで引退します。シーズン終了まではスカッドに残り、通常どおり試合へ出場できます。`,
                        `${localizePlayer(player.name)} will retire at the end of the season. They remain in the squad and eligible to play until rollover.`,
                        `${localizePlayer(player.name)} se retirará al final de la temporada. Seguirá disponible para jugar hasta el final.`
                      )
                    : tx(
                        `選手に今シーズン限りでの現役引退を推奨します。ボタンを押してもすぐには確定せず、確認ダイアログでOKを押した場合のみ確定します。`,
                        `Recommend end-of-season retirement. Nothing changes until you confirm inside the dialog.`,
                        `Sugiere el retiro al final de la temporada. Nada cambiará hasta que confirmes en el cuadro.`
                      )}
                </p>

                {retirementMsg && (
                  <div className="p-3 rounded-xl bg-[#121926] border border-white/[0.10] text-xs text-white">
                    {tr(retirementMsg)}
                  </div>
                )}

                {player.retirementAnnounced ? (
                  onCancelRetirement && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = onCancelRetirement(player.id);
                        setRetirementMsg(res.message);
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold transition-all cursor-pointer whitespace-nowrap border border-white/15"
                    >
                      {tx('引退確定を取り消す', 'Cancel Scheduled Retirement', 'Cancelar Retiro Programado')}
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowRetireConfirmDialog(true)}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all shadow-md shadow-rose-600/20 cursor-pointer whitespace-nowrap"
                  >
                    {tx('現役引退を推奨する', 'Recommend Retirement', 'Recomendar Retiro')}
                  </button>
                )}

                {showRetireConfirmDialog && (
                  <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
                    <div className="w-full max-w-md rounded-2xl bg-[#111827] border border-rose-500/40 p-5 space-y-4 shadow-2xl">
                      <div className="flex items-center gap-2 text-rose-300 font-bold text-sm">
                        <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
                        <span>{tx('引退勧告の確認', 'Confirm Retirement Recommendation', 'Confirmar Retiro')}</span>
                      </div>
                      <div className="text-xs text-slate-200 leading-relaxed space-y-2">
                        <p className="font-bold text-white text-sm">{localizePlayer(player.name)}</p>
                        <p>
                          {tx(
                            '今シーズン限りで引退します。シーズン終了までは通常どおり出場できます。',
                            'This player will retire at the end of the season. They can play normally until the season ends.',
                            'Se retirará al final de la temporada. Podrá jugar con normalidad hasta el cierre.'
                          )}
                        </p>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setShowRetireConfirmDialog(false)}
                          className="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-bold cursor-pointer"
                        >
                          {tx('キャンセル', 'Cancel', 'Cancelar')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowRetireConfirmDialog(false);
                            const res = onRecommendRetirement(player.id);
                            setRetirementMsg(res.message);
                          }}
                          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                        >
                          {tx('OK（引退を確定）', 'OK (Confirm Retirement)', 'OK (Confirmar Retiro)')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Mutual Release / Contract Termination */}
            {isUserPlayer && !player.isRetired && player.clubId !== 'free_agent' && onTerminateContract && (() => {
              const severanceFee = calculateContractTerminationFee(player);
              const squadCount = club?.playerIds?.length || 0;
              const gkCount = userClubGkCount ?? (club?.playerIds?.length || 0);
              const isGkGuard = player.position === 'GK' && gkCount <= 2;
              const isSquadGuard = squadCount <= 18;
              const isSeasonCapReached = seasonalTerminationsUsed >= 3;
              const isBudgetShort = (club?.transferBudget || 0) < severanceFee;
              const blockReason = player.isLoaned
                ? tx('期限付き移籍中の選手は契約解除できません', 'Loaned players cannot be released', 'No se puede rescindir a jugadores cedidos')
                : isSquadGuard
                  ? tx('トップチーム最低人数（18名）を下回るため解除不可', 'Blocked: minimum squad size is 18 players', 'Bloqueado: mínimo 18 jugadores')
                  : isGkGuard
                    ? tx('GK最低人数（2名）を下回るため解除不可', 'Blocked: minimum 2 GKs required', 'Bloqueado: mínimo 2 porteros')
                    : isSeasonCapReached
                      ? tx('今シーズンの契約解除上限（3名）に達しています', 'Season limit of 3 mutual releases reached', 'Límite de 3 rescisiones alcanzado')
                      : isBudgetShort
                        ? tx('違約金を支払う補強・運営予算が不足しています', 'Insufficient budget for severance fee', 'Presupuesto insuficiente para indemnización')
                        : null;

              return (
                <div className="w-full mt-3 p-3.5 bg-[#0b0f17]/75 border border-white/[0.08] rounded-2xl space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-200">
                      {tx('契約解除・双方合意退団 (フリー移籍)', 'Mutual Contract Termination (Release)', 'Rescisión de Mutuo Acuerdo')}
                    </span>
                    <span className="text-[11px] font-mono text-amber-300 tabular-nums">
                      {tx('違約金目安', 'Severance', 'Indemnización')}: €{severanceFee >= 1000000 ? `${(severanceFee / 1000000).toFixed(2)}M` : `${(severanceFee / 1000).toFixed(0)}k`}
                      {' · '}
                      {tx('週給削減', 'Wage freed', 'Salario liberado')}: €{((player.wage || 0) / 1000).toFixed(1)}k/w
                      {' · '}
                      ({seasonalTerminationsUsed}/3)
                    </span>
                  </div>

                  {releaseMsg && (
                    <div className={`p-2.5 rounded-xl text-xs font-semibold ${releaseMsg.success ? 'bg-blue-950/45 text-emerald-300 border border-emerald-700/50' : 'bg-rose-950/60 text-rose-300 border border-rose-700/50'}`}>
                      {releaseMsg.text}
                    </div>
                  )}

                  {blockReason ? (
                    <p className="text-[11px] text-slate-500">{blockReason}</p>
                  ) : confirmRelease ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-[11px] text-amber-300 font-bold">
                        {tx(`${localizePlayer(player.name)}との契約を解除しますか？（違約金 €${(severanceFee / 1000).toFixed(0)}k）`, `Release ${localizePlayer(player.name)} for €${(severanceFee / 1000).toFixed(0)}k?`, `¿Rescindir a ${localizePlayer(player.name)} por €${(severanceFee / 1000).toFixed(0)}k?`)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const res = onTerminateContract(player.id);
                          setConfirmRelease(false);
                          if (res.success) {
                            onClose();
                          } else {
                            setReleaseMsg({ success: res.success, text: res.message });
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        {tx('契約解除を確定', 'Confirm Release', 'Confirmar Rescisión')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRelease(false)}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        {tx('キャンセル', 'Cancel', 'Cancelar')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRelease(true)}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/80 text-rose-300 border border-rose-800/50 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {tx('双方合意で契約解除する', 'Terminate Contract (Mutual Release)', 'Rescindir Contrato')}
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* External Player Operations: 5-Tier Interest Gauge & Shortlist / Declare Interest */}
        {!isUserPlayer && (() => {
          const interest = calculatePlayerInterestInUserClub(
            player,
            userClub ?? null,
            manager || { reputation: 50 },
            hasDeclaredInterest,
            { standings, tournaments, clubs }
          );
          const tierColorClass =
            interest.level === '非常に高い'
              ? 'text-emerald-400'
              : interest.level === '高い'
              ? 'text-cyan-400'
              : interest.level === '普通'
              ? 'text-blue-400'
              : interest.level === '低い'
              ? 'text-amber-400'
              : 'text-rose-400';
          const barColorClass =
            interest.level === '非常に高い'
              ? 'bg-emerald-500'
              : interest.level === '高い'
              ? 'bg-cyan-500'
              : interest.level === '普通'
              ? 'bg-blue-500'
              : interest.level === '低い'
              ? 'bg-amber-500'
              : 'bg-rose-500';

          return (
            <div className="bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-4 mb-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{tx('自クラブへの初期関心度 (5段階・交渉前)', 'Initial Interest in Joining (Pre-Offer)', 'Interés Inicial (Pre-Oferta)')}</span>
                <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
                  <span className={tierColorClass}>{tr(interest.level)}</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-300 font-mono">{interest.score}/100</span>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-300 font-mono">{tx('交渉前推定', 'Base Chance', 'Base')} {interest.acquisitionProbability}%</span>
                </div>
              </div>

              {/* Interest Bar */}
              <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${barColorClass}`}
                  style={{ width: `${Math.max(5, Math.min(100, interest.score))}%` }}
                />
              </div>

              <p className="text-[11px] text-slate-300 leading-relaxed">{tr(interest.reason)}</p>
              {interest.reasons.length > 0 && (
                <div className="text-[11px] text-slate-400 leading-relaxed">
                  {tx('主な判断材料:', 'Key Factors:', 'Factores Clave:')} {interest.reasons.map(r => tr(r)).join(' · ')}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onToggleShortlist && onToggleShortlist(player.id)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    isShortlisted
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/[0.10]'
                  }`}
                >
                  <span>{isShortlisted ? tx('★ お気に入り登録中（解除）', '★ Shortlisted (Remove)', '★ En Favoritos (Quitar)') : tx('☆ お気に入りリストに追加', '☆ Add to Shortlist', '☆ Añadir a Favoritos')}</span>
                </button>

                <button
                  type="button"
                  disabled={hasDeclaredInterest}
                  onClick={() => onDeclareInterest && onDeclareInterest(player.id)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                    hasDeclaredInterest
                      ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30 cursor-default'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer'
                  }`}
                >
                  <span>{hasDeclaredInterest ? tx('✓ 獲得関心を表明済み', '✓ Interest Declared', '✓ Interés Declarado') : tx('獲得への関心を公に表明する', 'Declare Transfer Interest', 'Declarar Interés Público')}</span>
                </button>
              </div>
            </div>
          );
        })()}

        <div className="text-right pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
          >
            {tx('閉じる', 'Close', 'Cerrar')}
          </button>
        </div>

      </div>
    </div>
  </div>
  );
};
