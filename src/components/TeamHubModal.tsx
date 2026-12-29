import React, { useState, useMemo, useEffect } from 'react';
import { Club, GameWorldState, Player } from '../types/game';
import { recalculateDynamicMarketValue } from '../engine/valuationEngine';
import { upsertTransferRumorAndPost } from '../engine/socialRumorEngine';
import { Check, MessageSquare, Search, Shield, Users, X, Globe, AlertTriangle } from 'lucide-react';
import { isPlayerUnavailableDueToNationalDuty } from '../engine/nationalTeamEngine';
import { getExpiringContractAlerts } from '../engine/dateEngine';
import { computeClubExactWageSpend, formatWeeklyWageShort, roundRealisticWage } from '../engine/wageEngine';
import { useI18n } from '../i18n/LanguageContext';
import { localizeRecoveryState } from '../i18n/translations';
import { AbstractPlayerAvatar } from './common/FootballVisuals';
import { getPlayerStaminaPercent, getStaminaTier } from './common/FatigueGauge';
import { matchesPlayerSearch } from '../utils/entitySearch';

interface Props {
  state: GameWorldState;
  onUpdateState: (newState: GameWorldState) => void;
  onInspectPlayer: (player: Player) => void;
  onOpenBatchRenewal?: () => void;
  onClose: () => void;
}

interface HubChatEntry {
  sender: 'player' | 'user';
  text: string;
}

export const TeamHubModal: React.FC<Props> = ({
  state,
  onUpdateState,
  onInspectPlayer,
  onOpenBatchRenewal,
  onClose
}) => {
  const { tx, tr, t, language, localizePlayer } = useI18n();
  const localizeRole = (role: Player['squadRole']) => {
    switch (role) {
      case '絶対的主力': return tx('絶対的主力', 'Crucial Starter', 'Titular Indiscutible');
      case '重要選手': return tx('重要選手', 'Important Player', 'Jugador Importante');
      case 'ローテーション': return tx('ローテーション', 'Rotation', 'Rotación');
      case '若手・育成枠': return tx('若手・育成枠', 'Prospect / Youth', 'Joven Promesa');
      case '控え・バックアップ': return tx('控え・バックアップ', 'Backup / Fringe', 'Suplente');
      default: return tr(role);
    }
  };
  const userClub: Club | null = state.userClubId ? state.clubs[state.userClubId] : null;
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [negotiatingPlayerId, setNegotiatingPlayerId] = useState<string | null>(null);
  const [proposedWage, setProposedWage] = useState<number>(20000);
  const [proposedWageInput, setProposedWageInput] = useState<string>('20000');
  const [proposedYears, setProposedYears] = useState<number>(3);
  const [proposedRole, setProposedRole] = useState<Player['squadRole']>('重要選手');
  const [chatHistory, setChatHistory] = useState<HubChatEntry[]>([]);
  const [negotiationDone, setNegotiationDone] = useState<boolean>(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [statsScope, setStatsScope] = useState<'club' | 'national_team'>('club');

  const squadPlayers = useMemo(() => {
    if (!userClub) return [];
    const list = userClub.playerIds
      .map(id => state.players[id])
      .filter(Boolean)
      .sort((a, b) => b.ovr - a.ovr);
    if (!searchQuery.trim()) return list;
    return list.filter(p => matchesPlayerSearch(searchQuery, p, userClub));
  }, [userClub, state.players, searchQuery]);

  const negotiatingPlayer = negotiatingPlayerId ? state.players[negotiatingPlayerId] : null;

  const openContractNegotiation = (p: Player) => {
    setNegotiatingPlayerId(p.id);
    const activeProm =
      p.salaryPromise && (p.salaryPromise.status === 'active' || p.salaryPromise.status === 'expired' || p.salaryPromise.status === 're_demanding')
        ? p.salaryPromise
        : null;
    const defaultSuggested = roundRealisticWage((p.wage || 500) * 1.1);
    const initialWage = activeProm ? Math.max(defaultSuggested, roundRealisticWage(activeProm.promisedWage)) : defaultSuggested;
    setProposedWage(initialWage);
    setProposedWageInput(String(initialWage));
    setProposedYears(Math.min(5, Math.max(2, (p.contractYears || 2) + 1)));
    setProposedRole(p.squadRole);
    setNegotiationDone(false);
    setFeedbackBanner(null);
    const pName = localizePlayer(p.name);
    setChatHistory([
      {
        sender: 'player',
        text: activeProm
          ? tx(
              `${pName}（${p.age}歳 / OVR ${p.ovr}）の代理人です。先日約束された昇給交渉（目標週給目安 €${activeProm.requestedMinWage.toLocaleString()}以上 / 期限 ${activeProm.deadlineDate}）について正式な条件をご提示ください。現在の週給は €${p.wage.toLocaleString()}です。`,
              `Agent for ${pName} (Age ${p.age} / OVR ${p.ovr}). Regarding your promised wage review (target €${activeProm.requestedMinWage.toLocaleString()}+/wk by ${activeProm.deadlineDate}), current wage is €${p.wage.toLocaleString()}/wk. Please share your offer.`,
              `Representante de ${pName} (${p.age} años / OVR ${p.ovr}). Respecto a la revisión salarial prometida (objetivo €${activeProm.requestedMinWage.toLocaleString()}+/sem antes del ${activeProm.deadlineDate}), su salario actual es €${p.wage.toLocaleString()}/sem.`
            )
          : tx(
              `${pName}（${p.age}歳 / OVR ${p.ovr}）の代理人です。現在の週給は €${p.wage.toLocaleString()}、契約残年数は ${p.contractYears}年、チーム内の役割は「${localizeRole(p.squadRole)}」です。契約更新・役割見直しのご提案をお聞かせください。`,
              `I am the agent for ${pName} (Age ${p.age} / OVR ${p.ovr}). Current wage is €${p.wage.toLocaleString()}/wk with ${p.contractYears} yr(s) left and role "${localizeRole(p.squadRole)}". Let us hear your renewal proposal.`,
              `Soy el representante de ${pName} (${p.age} años / OVR ${p.ovr}). Su salario actual es €${p.wage.toLocaleString()}/sem, le quedan ${p.contractYears} año(s) y su rol es "${localizeRole(p.squadRole)}". Escuchamos su propuesta de renovación.`
            )
      }
    ]);
  };

  const handleSubmitContractProposal = () => {
    if (!negotiatingPlayer || !userClub || negotiationDone) return;

    const currentWage = negotiatingPlayer.wage;
    const wageDelta = proposedWage - currentWage;
    const liveWageSpend = computeClubExactWageSpend(userClub.id, state.players);
    const availableWageRoom = Math.max(0, userClub.wageBudget - liveWageSpend);

    if (wageDelta > availableWageRoom) {
      setChatHistory(prev => [
        ...prev,
        {
          sender: 'user',
          text: tx(
            `週給 €${proposedWage.toLocaleString()} / 契約${proposedYears}年 / 役割「${localizeRole(proposedRole)}」を提案したい。`,
            `We would like to propose €${proposedWage.toLocaleString()}/wk for ${proposedYears} yr(s) with role "${localizeRole(proposedRole)}".`,
            `Queremos proponer €${proposedWage.toLocaleString()}/sem por ${proposedYears} año(s) con rol "${localizeRole(proposedRole)}".`
          )
        },
        {
          sender: 'player',
          text: tx(
            `クラブの週給予算空き枠（残り €${availableWageRoom.toLocaleString()}/週）を超過しているため、財務部門の承認が得られません。もう少し抑えた金額で再提示してください。`,
            `This exceeds the club's remaining wage room (€${availableWageRoom.toLocaleString()}/wk) and will not be approved by finance. Please adjust the offer.`,
            `Esto supera el margen salarial disponible (€${availableWageRoom.toLocaleString()}/sem) y finanzas no lo aprobará. Por favor, reduzca la oferta.`
          )
        }
      ]);
      return;
    }

    const roleRanks: Record<Player['squadRole'], number> = {
      '絶対的主力': 5,
      '重要選手': 4,
      'ローテーション': 3,
      '若手・育成枠': 2,
      '控え・バックアップ': 1
    };

    const trust = negotiatingPlayer.managerTrust ?? 70;
    const expectedWage = roundRealisticWage(
      currentWage * (negotiatingPlayer.age >= 32 ? 0.92 : negotiatingPlayer.ovr >= 82 ? 1.12 : 1.05)
    );
    const roleDowngraded = roleRanks[proposedRole] < roleRanks[negotiatingPlayer.squadRole];

    const userMsg: HubChatEntry = {
      sender: 'user',
      text: tx(
        `新しい条件として週給 €${proposedWage.toLocaleString()}、契約期間 ${proposedYears}年、チーム内役割「${localizeRole(proposedRole)}」を提示する。`,
        `New terms offered: €${proposedWage.toLocaleString()}/wk, ${proposedYears} yr(s), squad role "${localizeRole(proposedRole)}".`,
        `Nuevas condiciones: €${proposedWage.toLocaleString()}/sem, ${proposedYears} año(s), rol "${localizeRole(proposedRole)}".`
      )
    };

    if (proposedWage < expectedWage * 0.85 || (roleDowngraded && proposedWage <= currentWage)) {
      const counterWage = Math.max(expectedWage, roundRealisticWage(currentWage * 1.08));
      setChatHistory(prev => [
        ...prev,
        userMsg,
        {
          sender: 'player',
          text: tx(
            `${roleDowngraded ? '役割の引き下げが含まれるため慎重にならざるを得ません。' : '選手の評価に見合うもう少し高い週給を希望しています。'} 週給 €${counterWage.toLocaleString()} 前後であれば前向きにサインできます。`,
            `${roleDowngraded ? 'Because this lowers his squad role, we must be cautious. ' : 'We expect a higher wage matching his value. '}Around €${counterWage.toLocaleString()}/wk would let us sign positively.`,
            `${roleDowngraded ? 'Al reducir su rol debemos ser cautelosos. ' : 'Esperamos un salario acorde a su nivel. '}Alrededor de €${counterWage.toLocaleString()}/sem sería aceptable para firmar.`
          )
        }
      ]);
      setProposedWage(counterWage);
      setProposedWageInput(String(counterWage));
      return;
    }

    // Agreement reached -> atomically update player, wage spend, salary promise fulfillment, negotiation history & market value
    const activePromise =
      negotiatingPlayer.salaryPromise &&
      (negotiatingPlayer.salaryPromise.status === 'active' ||
        negotiatingPlayer.salaryPromise.status === 'expired' ||
        negotiatingPlayer.salaryPromise.status === 're_demanding')
        ? negotiatingPlayer.salaryPromise
        : undefined;
    const isPromiseFulfilled = Boolean(
      activePromise && (proposedWage >= activePromise.requestedMinWage || proposedWage >= Math.round(currentWage * 1.05))
    );
    const nextPromise = isPromiseFulfilled && activePromise
      ? {
          ...activePromise,
          status: 'fulfilled' as const,
          resolvedDate: state.currentDate
        }
      : negotiatingPlayer.salaryPromise;

    const historyEntry = {
      id: `neg_${negotiatingPlayer.id}_${state.currentDate}_${Date.now()}`,
      date: state.currentDate,
      type: (isPromiseFulfilled ? 'promise_fulfilled' : wageDelta > 0 ? 'wage_raise' : 'contract_renewal') as
        | 'promise_fulfilled'
        | 'wage_raise'
        | 'contract_renewal',
      previousWage: currentWage,
      newWage: proposedWage,
      note: isPromiseFulfilled
        ? `昇給約束を達成（週給 €${currentWage.toLocaleString()} → €${proposedWage.toLocaleString()} / ${proposedYears}年）`
        : `契約・条件改定合意（週給 €${currentWage.toLocaleString()} → €${proposedWage.toLocaleString()} / ${proposedYears}年 / ${proposedRole}）`
    };

    const updatedPlayerRaw: Player = {
      ...negotiatingPlayer,
      wage: proposedWage,
      contractYears: proposedYears,
      contractYearsRemaining: proposedYears,
      squadRole: proposedRole,
      managerTrust: Math.min(100, trust + (isPromiseFulfilled ? 12 : 8)),
      satisfaction: Math.min(100, (negotiatingPlayer.satisfaction ?? 75) + (isPromiseFulfilled ? 15 : 10)),
      salaryPromise: nextPromise,
      negotiationHistory: [historyEntry, ...(negotiatingPlayer.negotiationHistory || [])].slice(0, 20)
    };
    const revaluedPlayer = recalculateDynamicMarketValue(
      updatedPlayerRaw,
      state.currentDate,
      isPromiseFulfilled ? `昇給約束達成・契約更新（${proposedYears}年）` : `契約更新・役割見直し（${proposedYears}年）`
    );

    const updatedPlayersMap = {
      ...state.players,
      [revaluedPlayer.id]: revaluedPlayer
    };
    const updatedClub: Club = {
      ...userClub,
      currentWageSpend: computeClubExactWageSpend(userClub.id, updatedPlayersMap)
    };

    const nextCooldownDate = (() => {
      const base = new Date(`${state.currentDate}T00:00:00Z`);
      base.setUTCDate(base.getUTCDate() + 180);
      return base.toISOString().slice(0, 10);
    })();

    const updatedSmartphone = state.smartphone
      ? {
          ...state.smartphone,
          playerDmCooldowns: {
            ...(state.smartphone.playerDmCooldowns || {}),
            [`${revaluedPlayer.id}_wage`]: nextCooldownDate,
            [`${revaluedPlayer.id}_contract`]: nextCooldownDate
          }
        }
      : state.smartphone;

    let nextState: GameWorldState = {
      ...state,
      players: {
        ...state.players,
        [revaluedPlayer.id]: revaluedPlayer
      },
      clubs: {
        ...state.clubs,
        [updatedClub.id]: updatedClub
      },
      smartphone: updatedSmartphone
    };

    nextState = upsertTransferRumorAndPost(nextState, {
      scenario: 'contract_extended',
      player: revaluedPlayer,
      otherClub: updatedClub,
      contractYears: proposedYears,
      transferTypeLabel: `${proposedYears}年契約延長`,
      transferEventKey: `contract_ext:${revaluedPlayer.id}:${state.currentDate}:${proposedYears}`,
      isMajorStory: true
    });

    onUpdateState(nextState);
    setNegotiationDone(true);
    setChatHistory(prev => [
      ...prev,
      userMsg,
      {
        sender: 'player',
        text: tx(
          `素晴らしい誠意あるオファーに感謝します！週給 €${proposedWage.toLocaleString()}・${proposedYears}年契約・役割「${localizeRole(proposedRole)}」にて合意・サインいたしました！`,
          `Thank you for this sincere offer! We have agreed and signed for €${proposedWage.toLocaleString()}/wk over ${proposedYears} yr(s) as "${localizeRole(proposedRole)}"!`,
          `¡Gracias por esta oferta sincera! ¡Hemos acordado y firmado por €${proposedWage.toLocaleString()}/sem durante ${proposedYears} año(s) como "${localizeRole(proposedRole)}"!`
        )
      }
    ]);
    setFeedbackBanner(
      tx(
        `${localizePlayer(revaluedPlayer.name)}との契約・役割交渉が成立しました！`,
        `Contract & role agreement completed with ${localizePlayer(revaluedPlayer.name)}!`,
        `¡Renovación y acuerdo de rol completados con ${localizePlayer(revaluedPlayer.name)}!`
      )
    );
  };

  useEffect(() => {
    if (!userClub) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [userClub, onClose]);

  if (!userClub) return null;

  const liveWageSpend = computeClubExactWageSpend(userClub.id, state.players);
  const availWage = Math.max(0, userClub.wageBudget - liveWageSpend);
  const expiringAlerts = getExpiringContractAlerts(state);
  const expiringByPlayerId = new Map(expiringAlerts.map(a => [a.playerId, a]));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl bg-[#121926] border border-white/[0.08] rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
        
        {/* Header */}
        <div className="bg-[#0b0f17]/95 px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-blue-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-white truncate">
                {tx('チームハブ', 'Team Hub', 'Centro del Equipo')} — {tr(userClub.name)}
              </h3>
              <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                {tx(`所属 ${squadPlayers.length}名`, `${squadPlayers.length} Players`, `${squadPlayers.length} Jugadores`)} · {tx(`空き週給枠 €${availWage.toLocaleString()} / 週`, `Wage Room €${availWage.toLocaleString()}/wk`, `Margen €${availWage.toLocaleString()}/sem`)} · {t.transferBudget} €{(userClub.transferBudget / 1000000).toFixed(1)}M
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
            aria-label={tx('チームハブを閉じる', 'Close Team Hub', 'Cerrar Centro del Equipo')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {feedbackBanner && (
            <div className="p-3 rounded-2xl bg-emerald-950/80 border border-blue-500/50 text-emerald-200 text-xs font-bold flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{feedbackBanner}</span>
            </div>
          )}

          {negotiatingPlayer ? (
            /* In-Club Contract/Wage/Role Chat View */
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                <div>
                  <span className="text-[10px] text-emerald-400 font-mono uppercase font-bold">
                    {tx('クラブ契約・役割交渉', 'CLUB CONTRACT & ROLE NEGOTIATION', 'NEGOCIACIÓN DE CONTRATO Y ROL')}
                  </span>
                  <h4 className="text-base font-bold text-white">
                    {localizePlayer(negotiatingPlayer.name)} ({negotiatingPlayer.position}, {tx(`${negotiatingPlayer.age}歳`, `Age ${negotiatingPlayer.age}`, `${negotiatingPlayer.age} años`)} · OVR {negotiatingPlayer.ovr})
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setNegotiatingPlayerId(null)}
                  className="min-h-[40px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  {tx('選手一覧へ戻る', 'Back to Squad', 'Volver a Plantilla')}
                </button>
              </div>

              {negotiatingPlayer.salaryPromise &&
                (negotiatingPlayer.salaryPromise.status === 'active' ||
                  negotiatingPlayer.salaryPromise.status === 'expired' ||
                  negotiatingPlayer.salaryPromise.status === 're_demanding') && (
                <div className={`p-3 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                  negotiatingPlayer.salaryPromise.status === 'active'
                    ? 'bg-amber-950/50 border-amber-500/40'
                    : 'bg-orange-950/60 border-orange-500/50'
                }`}>
                  <span className="font-bold text-amber-200">
                    {negotiatingPlayer.salaryPromise.status === 'active'
                      ? tx(
                          `昇給交渉の約束が有効（目標目安: €${negotiatingPlayer.salaryPromise.requestedMinWage.toLocaleString()}/週以上）`,
                          `Active Salary Promise (Target: €${negotiatingPlayer.salaryPromise.requestedMinWage.toLocaleString()}+/wk)`,
                          `Promesa salarial activa (Objetivo: €${negotiatingPlayer.salaryPromise.requestedMinWage.toLocaleString()}+/sem)`
                        )
                      : tx(
                          `昇給約束が${negotiatingPlayer.salaryPromise.status === 're_demanding' ? '再要求中' : '期限切れ'}（目標目安: €${negotiatingPlayer.salaryPromise.requestedMinWage.toLocaleString()}/週以上）`,
                          `Salary Promise ${negotiatingPlayer.salaryPromise.status === 're_demanding' ? 'Re-demanding' : 'Expired'} (Target: €${negotiatingPlayer.salaryPromise.requestedMinWage.toLocaleString()}+/wk)`,
                          `Promesa salarial ${negotiatingPlayer.salaryPromise.status === 're_demanding' ? 'reclamada' : 'expirada'}`
                        )}
                  </span>
                  <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                    {tx('期限', 'Due', 'Plazo')}: {negotiatingPlayer.salaryPromise.secondDeadlineDate || negotiatingPlayer.salaryPromise.deadlineDate}
                  </span>
                </div>
              )}

              {/* Chat Dialogue Bubbles */}
              <div className="space-y-2.5 max-h-56 overflow-y-auto p-3.5 rounded-2xl bg-[#0b0f17] border border-white/[0.08]">
                {chatHistory.map((msg, idx) => {
                  const isUser = msg.sender === 'user';
                  return (
                    <div key={idx} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                          isUser
                            ? 'rounded-tr-sm bg-emerald-600/25 border border-blue-500/40 text-emerald-100'
                            : 'rounded-tl-sm bg-[#121926] border border-white/[0.08] text-slate-200'
                        }`}
                      >
                        <span className={`text-[10px] font-bold block mb-0.5 ${isUser ? 'text-emerald-300' : 'text-amber-300'}`}>
                          {isUser
                            ? tx('あなた（監督）', 'You (Manager)', 'Tú (Mánager)')
                            : tx(`${localizePlayer(negotiatingPlayer.name)} / 代理人`, `${localizePlayer(negotiatingPlayer.name)} / Agent`, `${localizePlayer(negotiatingPlayer.name)} / Agente`)}
                        </span>
                        <p>{tr(msg.text)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Proposal Controls */}
              {!negotiationDone && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#0e1420]/75 border border-white/[0.08] rounded-2xl p-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">{tx('提示週給 (€)', 'Proposed Wage (€/wk)', 'Salario Propuesto (€/sem)')}</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={proposedWageInput}
                      onFocus={e => e.currentTarget.select()}
                      onChange={e => {
                        const raw = e.target.value.replace(/[^\d]/g, '');
                        setProposedWageInput(raw);
                        if (raw) {
                          const parsed = Math.min(2000000, Number(raw));
                          if (Number.isFinite(parsed)) setProposedWage(parsed);
                        }
                      }}
                      onBlur={() => {
                        const raw = proposedWageInput.replace(/[^\d]/g, '');
                        const clamped = Math.max(1000, Math.min(2000000, Number(raw) || negotiatingPlayer.wage || 5000));
                        setProposedWage(clamped);
                        setProposedWageInput(String(clamped));
                      }}
                      className="w-full min-h-[44px] bg-[#121926] border border-white/[0.10] rounded-xl px-3 text-xs font-mono font-bold text-emerald-400 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">{tx('契約年数', 'Contract Length', 'Duración')}</label>
                    <select
                      value={proposedYears}
                      onChange={e => setProposedYears(Number(e.target.value))}
                      className="w-full min-h-[44px] bg-[#121926] border border-white/[0.10] rounded-xl px-3 text-xs text-white"
                    >
                      <option value={1}>{tx('1年', '1 Year', '1 Año')}</option>
                      <option value={2}>{tx('2年', '2 Years', '2 Años')}</option>
                      <option value={3}>{tx('3年', '3 Years', '3 Años')}</option>
                      <option value={4}>{tx('4年', '4 Years', '4 Años')}</option>
                      <option value={5}>{tx('5年', '5 Years', '5 Años')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">{tx('チーム内役割', 'Squad Role', 'Rol en Plantilla')}</label>
                    <select
                      value={proposedRole}
                      onChange={e => setProposedRole(e.target.value as Player['squadRole'])}
                      className="w-full min-h-[44px] bg-[#121926] border border-white/[0.10] rounded-xl px-3 text-xs text-white"
                    >
                      <option value="絶対的主力">{tx('絶対的主力', 'Crucial Starter', 'Titular Indiscutible')}</option>
                      <option value="重要選手">{tx('重要選手', 'Important Player', 'Jugador Importante')}</option>
                      <option value="ローテーション">{tx('ローテーション', 'Rotation', 'Rotación')}</option>
                      <option value="若手・育成枠">{tx('若手・育成枠', 'Prospect / Youth', 'Joven Promesa')}</option>
                      <option value="控え・バックアップ">{tx('控え・バックアップ', 'Backup / Fringe', 'Suplente')}</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3 flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleSubmitContractProposal}
                      className="min-h-[44px] px-6 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs cursor-pointer shadow-md whitespace-nowrap"
                    >
                      {tx('新契約条件を提示する', 'Submit Contract Offer', 'Enviar Oferta')}
                    </button>
                  </div>
                </div>
              )}

              {(negotiatingPlayer.negotiationHistory || []).length > 0 && (
                <div className="bg-[#0e1420]/75 border border-white/[0.08] rounded-2xl p-3.5 space-y-2">
                  <div className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                    {tx('交渉・約束履歴', 'Negotiation & Promise History', 'Historial de Negociaciones')}
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {(negotiatingPlayer.negotiationHistory || []).slice(0, 6).map(entry => (
                      <div key={entry.id} className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-white/[0.06] last:border-b-0">
                        <span className="text-slate-300 truncate">{tr(entry.note)}</span>
                        <span className="font-mono text-slate-500 shrink-0 tabular-nums">{entry.date}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Squad List Overview */
            <>
              {(() => {
                const simPlayers = expiringAlerts
                  .map(a => state.players[a.playerId])
                  .filter((pl): pl is Player => Boolean(pl && !pl.isRetired && !pl.isLoaned));
                const simDelta = simPlayers.reduce((sum, pl) => {
                  const baseW = roundRealisticWage(pl.wage || 500);
                  const nextW = roundRealisticWage(baseW * 1.1);
                  return sum + Math.max(0, nextW - baseW);
                }, 0);
                const projectedSpend = liveWageSpend + simDelta;
                const fitsBudget = userClub.wageBudget <= 0 || projectedSpend <= userClub.wageBudget;
                return (
                  <div className={`rounded-2xl border p-3.5 space-y-2.5 ${
                    expiringAlerts.length > 0
                      ? 'bg-amber-950/45 border-amber-500/40'
                      : 'bg-[#0e1420]/85 border-white/[0.08]'
                  }`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
                        <AlertTriangle className={`w-4 h-4 shrink-0 ${expiringAlerts.length > 0 ? 'text-amber-400' : 'text-emerald-400'}`} />
                        <span className={expiringAlerts.length > 0 ? 'text-amber-200' : 'text-slate-200'}>
                          {expiringAlerts.length > 0
                            ? tx(
                                `契約満了12ヶ月以内の選手: ${expiringAlerts.length}名（未更新だと退団）`,
                                `${expiringAlerts.length} player(s) expiring within 12 months`,
                                `${expiringAlerts.length} jugador(es) vencen en 12 meses`
                              )
                            : tx(
                                '契約満了12ヶ月以内の選手: 0名（全員契約安定）',
                                '0 players expiring within 12 months',
                                '0 jugadores vencen en 12 meses'
                              )}
                        </span>
                      </div>
                      {onOpenBatchRenewal && (
                        <button
                          type="button"
                          onClick={onOpenBatchRenewal}
                          className="min-h-[36px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          {tx('一括更新シミュレーション', 'Batch Renewal Sim', 'Simular Renovación')}
                        </button>
                      )}
                    </div>

                    {/* Live Wage Simulation Summary */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
                      <div className="rounded-xl bg-[#0b0f17]/80 border border-white/[0.07] px-2.5 py-1.5">
                        <span className="text-[10px] text-slate-400 font-sans block">{tx('現在週給総額', 'Current Payroll', 'Masa Actual')}</span>
                        <span className="text-white font-bold">{formatWeeklyWageShort(liveWageSpend)}</span>
                      </div>
                      <div className="rounded-xl bg-[#0b0f17]/80 border border-white/[0.07] px-2.5 py-1.5">
                        <span className="text-[10px] text-slate-400 font-sans block">{tx('週給予算空き枠', 'Wage Room', 'Margen')}</span>
                        <span className="text-emerald-400 font-bold">{formatWeeklyWageShort(availWage)}</span>
                      </div>
                      <div className="rounded-xl bg-[#0b0f17]/80 border border-white/[0.07] px-2.5 py-1.5">
                        <span className="text-[10px] text-slate-400 font-sans block">{tx('全員+10%更新試算', 'All +10% Est.', 'Est. +10%')}</span>
                        <span className="text-amber-300 font-bold">+€{(simDelta / 1000).toFixed(simDelta % 1000 === 0 ? 0 : 1)}k/{tx('週', 'wk', 'sem')}</span>
                      </div>
                      <div className="rounded-xl bg-[#0b0f17]/80 border border-white/[0.07] px-2.5 py-1.5">
                        <span className="text-[10px] text-slate-400 font-sans block">{tx('予算枠判定', 'Cap Check', 'Límite')}</span>
                        <span className={`font-bold ${fitsBudget ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {fitsBudget ? tx('予算内OK', 'Within Cap', 'OK') : tx('超過注意', 'Over Cap', 'Exceso')}
                        </span>
                      </div>
                    </div>

                    {expiringAlerts.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {expiringAlerts.slice(0, 8).map(a => (
                          <span
                            key={a.playerId}
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-mono tabular-nums ${
                              a.tier === '3m'
                                ? 'bg-rose-950/70 border-rose-500/40 text-rose-300'
                                : a.tier === '6m'
                                  ? 'bg-amber-950/70 border-amber-500/40 text-amber-300'
                                  : 'bg-blue-950/70 border-blue-500/40 text-blue-300'
                            }`}
                          >
                            {localizePlayer(a.playerName)} · {a.daysRemaining <= 0
                              ? tx('満了当日', 'Today', 'Hoy')
                              : a.daysRemaining < 30
                                ? tx(`残${a.daysRemaining}日`, `${a.daysRemaining}d`, `${a.daysRemaining}d`)
                                : tx(`残${a.monthsRemaining}ヶ月`, `${a.monthsRemaining}m`, `${a.monthsRemaining}m`)}
                          </span>
                        ))}
                        {expiringAlerts.length > 8 && (
                          <span className="px-2 py-0.5 text-[10px] text-amber-300/90 font-mono">
                            +{expiringAlerts.length - 8}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder={t.searchPlayers}
                    className="w-full min-h-[44px] bg-[#0b0f17] border border-white/[0.08] rounded-2xl pl-10 pr-4 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#0b0f17] border border-white/[0.08] shrink-0">
                  <button
                    type="button"
                    onClick={() => setStatsScope('club')}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                      statsScope === 'club' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tx('クラブ成績', 'Club Stats', 'Club')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatsScope('national_team')}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                      statsScope === 'national_team' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tx('代表成績', 'National Stats', 'Selección')}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {squadPlayers.map(p => {
                  const isNtAway = isPlayerUnavailableDueToNationalDuty(state, p.id, state.currentDate, false);
                  const st = statsScope === 'national_team' ? p.nationalStats : p.stats;
                  const apps = st?.appearances || 0;
                  const starts = st?.starts || 0;
                  const subs = st?.subAppearances ?? Math.max(0, apps - starts);
                  const remSta = getPlayerStaminaPercent(p);
                  const tier = getStaminaTier(remSta);
                  return (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-2xl bg-[#0e1420]/85 border border-white/[0.08] flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => onInspectPlayer(p)}
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full shrink-0 cursor-pointer hover:scale-105 transition-transform focus:outline-none focus:ring-2 focus:ring-blue-400"
                            title={tx(`${localizePlayer(p.name)}の詳細を開く`, `Inspect ${localizePlayer(p.name)}`, `Ver ${localizePlayer(p.name)}`)}
                            aria-label={tx(`${localizePlayer(p.name)}の詳細を開く`, `Inspect ${localizePlayer(p.name)}`, `Ver ${localizePlayer(p.name)}`)}
                          >
                            <AbstractPlayerAvatar
                              position={p.position}
                              shirtNumber={p.shirtNumber}
                              primaryColor={userClub.primaryColor}
                              size="sm"
                              isUnavailable={p.injury?.isInjured || p.suspension?.isSuspended}
                            />
                          </button>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-1.5 py-0.5 rounded bg-blue-950 text-blue-300 text-[10px] font-mono font-bold border border-blue-800">
                                {p.position}
                              </span>
                              <span className="font-bold text-sm text-white truncate">{localizePlayer(p.name)}</span>
                              {p.salaryPromise?.status === 'active' && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold whitespace-nowrap">
                                  {tx('約束中', 'Promised', 'Prometido')}
                                </span>
                              )}
                              {p.salaryPromise?.status === 'fulfilled' && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-blue-500/40 text-emerald-300 text-[10px] font-bold whitespace-nowrap">
                                  {tx('履行済み', 'Fulfilled', 'Cumplida')}
                                </span>
                              )}
                              {p.salaryPromise?.status === 'expired' && (
                                <span className="px-1.5 py-0.5 rounded bg-orange-500/20 border border-orange-500/40 text-orange-300 text-[10px] font-bold whitespace-nowrap">
                                  {tx('期限切れ', 'Expired', 'Expirada')}
                                </span>
                              )}
                              {p.salaryPromise?.status === 're_demanding' && (
                                <span className="px-1.5 py-0.5 rounded bg-orange-500/25 border border-orange-400/50 text-orange-200 text-[10px] font-bold whitespace-nowrap">
                                  {tx('再要求中', 'Re-demanding', 'Reclamando')}
                                </span>
                              )}
                              {(p.salaryPromise?.status === 'rejected' || p.salaryPromise?.status === 'broken') && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold whitespace-nowrap">
                                  {tx(p.salaryPromise.status === 'rejected' ? '拒否済み' : '未履行', p.salaryPromise.status === 'rejected' ? 'Rejected' : 'Broken', 'Rechazada')}
                                </span>
                              )}
                              {isNtAway && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[10px] font-bold">
                                  <Globe className="w-2.5 h-2.5" /> {tx('代表招集中', 'Intl Duty', 'Convocado')}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                              {tx(`${p.age}歳`, `Age ${p.age}`, `${p.age} años`)} · {tx('役割', 'Role', 'Rol')}: <span className="text-slate-200 font-sans">{localizeRole(p.squadRole)}</span> · {tx('信頼', 'Trust', 'Confianza')} {p.managerTrust ?? 75}%
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-lg font-mono font-black text-emerald-400 tabular-nums">{p.ovr}</div>
                          <div className="text-[10px] text-slate-500 font-mono tabular-nums">POT {p.potential}</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-5 gap-1.5 py-2 px-2.5 rounded-xl bg-[#121926]/85 border border-white/[0.07] text-center text-[10px] font-mono tabular-nums">
                        <div>
                          <span className="text-slate-500 block">{tx('出場', 'Apps', 'PJ')}</span>
                          <span className="text-white font-bold">{apps} <span className="text-slate-500">({starts}/{subs})</span></span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">G / A</span>
                          <span className="text-emerald-400 font-bold">{st?.goals || 0}/{st?.assists || 0}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">{tx('平均点', 'Avg', 'Prom')}</span>
                          <span className="text-amber-300 font-bold">{st?.avgRating ? st.avgRating.toFixed(2) : '-'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">{tx('最高/最低', 'Hi/Lo', 'Máx/Mín')}</span>
                          <span className="text-slate-200 font-semibold">{st?.highestRating ? st.highestRating.toFixed(1) : '-'}/{st?.lowestRating ? st.lowestRating.toFixed(1) : '-'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">MOTM</span>
                          <span className="text-amber-300 font-bold">{st?.motmAwards || 0}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300 font-mono tabular-nums pt-1 border-t border-white/[0.07] flex-wrap">
                        <span>{t.wage} €{p.wage.toLocaleString()}</span>
                        {(() => {
                          const expAlert = expiringByPlayerId.get(p.id);
                          const yrs = p.contractYears ?? 0;
                          const cls =
                            expAlert?.tier === '3m' || yrs <= 0
                              ? 'bg-rose-950/70 border-rose-500/40 text-rose-300'
                              : expAlert || yrs <= 1
                                ? 'bg-amber-950/70 border-amber-500/40 text-amber-300'
                                : 'bg-[#121926] border-white/[0.08] text-slate-300';
                          return (
                            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${cls}`}>
                              {expAlert
                                ? expAlert.daysRemaining <= 0
                                  ? tx('満了当日', 'Expires Today', 'Expira Hoy')
                                  : expAlert.daysRemaining < 30
                                    ? tx(`残${expAlert.daysRemaining}日`, `${expAlert.daysRemaining}d left`, `${expAlert.daysRemaining}d`)
                                    : tx(`残${expAlert.monthsRemaining}ヶ月`, `${expAlert.monthsRemaining}m left`, `${expAlert.monthsRemaining}m`)
                                : tx(`残${yrs}年`, `${yrs}y left`, `${yrs}a`)}
                            </span>
                          );
                        })()}
                        <span>STA {p.stamina ?? 75} (<span className={`font-bold ${tier.textColor}`}>{remSta}%</span>)</span>
                        <span className="text-slate-400 font-sans text-[10px]">{localizeRecoveryState(p.recoveryState, language)}</span>
                        <span className="text-emerald-400">€{(p.marketValue / 1000000).toFixed(1)}M</span>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openContractNegotiation(p)}
                          className="flex-1 min-h-[44px] px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-blue-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{tx('契約・年俸交渉', 'Contract / Role Talk', 'Renovar Contrato')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspectPlayer(p)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/[0.10] text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          <span>{tx('詳細', 'Details', 'Detalles')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

      </div>
    </div>
  );
};
