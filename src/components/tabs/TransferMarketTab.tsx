import React, { useState, useMemo, useEffect } from 'react';
import { GameWorldState, Player, Position, TransferNegotiation, IncomingAIOffer, Club } from '../../types/game';
import { 
  handleClubNegotiationStep, 
  handlePlayerNegotiationStep, 
  executeTransferCompletion,
  evaluateAICounterProposal,
  calculatePlayerInterestInUserClub,
  calculatePlayerValuation,
  calculateTransferWageDemand,
  createTransferNegotiation,
  evaluateTransferPackageValue,
  finalizeAgreedTransfer,
  withdrawNegotiation
} from '../../engine/transferEngine';
import { upsertTransferRumorAndPost } from '../../engine/socialRumorEngine';
import { getSkillDefinition } from '../../engine/skillEngine';
import { computeClubExactWageSpend, formatWeeklyWageShort } from '../../engine/wageEngine';
import { isTransferDeadlineDay, triggerDeadlineRushOffer, exerciseBuybackClause } from '../../engine/realismSystemsEngine';
import { 
  Search, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  SlidersHorizontal,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Star
} from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import { PlayablePositionsMap } from '../common/PlayablePositionsMap';
import {
  AbstractPlayerAvatar,
  AbilityRadarChart,
  OvrPotBar,
  StatBar,
  buildPlayerRadarAxes
} from '../common/FootballVisuals';
import { matchesPlayerSearch } from '../../utils/entitySearch';

interface Props {
  state: GameWorldState;
  onUpdateState: (newState: GameWorldState) => void;
  onSelectPlayer: (player: Player) => void;
}

const ALL_POSITIONS: Position[] = ['ST', 'CF', 'RW', 'LW', 'CAM', 'CM', 'CDM', 'RM', 'LM', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'GK'];

export const TransferMarketTab: React.FC<Props> = ({ state, onUpdateState, onSelectPlayer }) => {
  const { t, tx, tr, localizeComp, localizeNat, localizeStyle, localizePlayer, language } = useI18n();
  // 1. Text Search
  const [searchTerm, setSearchTerm] = useState('');
  
  // 2. Positions (multi-select)
  const [selectedPositions, setSelectedPositions] = useState<Position[]>([]);
  
  // 3. Include Secondary/Historical positions
  const [includeSecondary, setIncludeSecondary] = useState(true);

  // 4. Playstyle
  const [playstyleFilter, setPlaystyleFilter] = useState<string>('ALL');

  // 5. Age range
  const [minAge, setMinAge] = useState<number>(15);
  const [maxAge, setMaxAge] = useState<number>(42);

  // 6. OVR range
  const [minOvr, setMinOvr] = useState<number>(50);
  const [maxOvr, setMaxOvr] = useState<number>(99);

  // 7. Potential range
  const [minPotential, setMinPotential] = useState<number>(50);
  const [maxPotential, setMaxPotential] = useState<number>(99);

  // 8. Max Market Value (in Millions)
  const [maxMarketValueM, setMaxMarketValueM] = useState<number>(200);

  // 9. Max Wage (in Thousands)
  const [maxWageK, setMaxWageK] = useState<number>(600);

  // 10. League
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');

  // 11. Club
  const [clubFilter, setClubFilter] = useState<string>('ALL');

  // 12. Nationality
  const [nationalityFilter, setNationalityFilter] = useState<string>('ALL');

  // 13. Free Agent Only
  const [freeAgentOnly, setFreeAgentOnly] = useState<boolean>(false);

  // 14. Transfer Listed Only
  const [transferListedOnly, setTransferListedOnly] = useState<boolean>(false);

  // 15. Loan Listed Only
  const [loanListedOnly, setLoanListedOnly] = useState<boolean>(false);

  // Shortlist (Favorites) Only filter
  const [shortlistOnly, setShortlistOnly] = useState<boolean>(false);

  // 16. Contract Expiring
  const [expiringFilter, setExpiringFilter] = useState<'ALL' | '1year' | '6months'>('ALL');

  // 17. Affordable transfer fee
  const [affordableOnly, setAffordableOnly] = useState<boolean>(false);

  // 18. Affordable wage
  const [affordableWageOnly, setAffordableWageOnly] = useState<boolean>(false);

  // 19. Negotiation ready (cooldown 0)
  const [negotiationReadyOnly, setNegotiationReadyOnly] = useState<boolean>(false);

  // 20. Sort Order
  const [sortBy, setSortBy] = useState<'ovr_desc' | 'ovr_asc' | 'pot_desc' | 'age_asc' | 'age_desc' | 'val_desc' | 'val_asc' | 'wage_desc'>('ovr_desc');

  // UI state
  const [marketViewTab, setMarketViewTab] = useState<'market' | 'shortlist' | 'negotiations'>('market');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(false);
  const [displayLimit, setDisplayLimit] = useState<number>(60);
  const [activeNegotiation, setActiveNegotiation] = useState<TransferNegotiation | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // Negotiation input states
  const [negotiationType, setNegotiationType] = useState<'permanent' | 'loan' | 'buy_option' | 'dev_loan'>('permanent');
  const [buyOptionFee, setBuyOptionFee] = useState<number>(0);
  const [bidFee, setBidFee] = useState<number>(0);
  const [installmentsCount, setInstallmentsCount] = useState<1 | 2 | 3>(1);
  const [performanceBonusFee, setPerformanceBonusFee] = useState<number>(0);
  const [sellOnPercentage, setSellOnPercentage] = useState<number>(0);
  const [wageOffer, setWageOffer] = useState<number>(0);
  const [contractYears, setContractYears] = useState<number>(3);
  const [squadRole, setSquadRole] = useState<Player['squadRole']>('重要選手');
  const [signingBonus, setSigningBonus] = useState<number>(500000);
  const [joinTimingChoice, setJoinTimingChoice] = useState<'immediate' | 'next_window' | 'next_season'>('immediate');
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [showSummaryModal, setShowSummaryModal] = useState<boolean>(false);
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(null);

  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;

  const shortlistSet = useMemo(() => {
    const ids = new Set<string>(state.shortlistPlayerIds || []);
    Object.values(state.players).forEach(p => {
      if (p.isOnShortlist) ids.add(p.id);
    });
    return ids;
  }, [state.shortlistPlayerIds, state.players]);

  const shortlistPlayers = useMemo(() => {
    return Array.from(shortlistSet)
      .map(id => state.players[id])
      .filter((p): p is Player => Boolean(p && p.clubId !== state.userClubId))
      .sort((a, b) => b.ovr - a.ovr);
  }, [shortlistSet, state.players, state.userClubId]);

  const negotiationsList = useMemo(() => {
    const statusOrder: Record<TransferNegotiation['status'], number> = {
      terms_agreed: 0,
      player_negotiating: 1,
      club_agreed: 2,
      club_negotiating: 3,
      hijacked: 4,
      collapsed: 5,
      completed: 6
    };
    return Object.values(state.negotiations || {})
      .filter((n): n is TransferNegotiation => Boolean(n && state.players[n.playerId]))
      .sort((a, b) => {
        const oa = statusOrder[a.status] ?? 9;
        const ob = statusOrder[b.status] ?? 9;
        if (oa !== ob) return oa - ob;
        return (b.lastUpdatedDate || '').localeCompare(a.lastUpdatedDate || '');
      });
  }, [state.negotiations, state.players]);

  const toggleShortlist = (playerId: string) => {
    const currentList = state.shortlistPlayerIds || [];
    const isCurrentlyIn = shortlistSet.has(playerId);
    const nextList = isCurrentlyIn
      ? currentList.filter(id => id !== playerId)
      : Array.from(new Set([...currentList, playerId]));
    const target = state.players[playerId];
    const updatedPlayers = target
      ? { ...state.players, [playerId]: { ...target, isOnShortlist: !isCurrentlyIn } }
      : state.players;
    let nextState: GameWorldState = {
      ...state,
      shortlistPlayerIds: nextList,
      players: updatedPlayers
    };
    if (!isCurrentlyIn && target && Math.random() < 0.45) {
      nextState = upsertTransferRumorAndPost(nextState, {
        scenario: 'shortlist_target',
        player: updatedPlayers[playerId],
        otherClub: nextState.clubs[target.clubId] || null,
        estimatedFee: target.marketValue
      });
    }
    onUpdateState(nextState);
  };

  const getCooldownDays = (playerId: string): number => {
    const neg = state.negotiations[playerId];
    if (!neg || !neg.cooldownUntil) return 0;
    const diff = Math.ceil((new Date(neg.cooldownUntil).getTime() - new Date(state.currentDate).getTime()) / (1000 * 3600 * 24));
    return Math.max(0, diff);
  };

  // Dynamic dropdown options derived from live database
  const availablePlaystyles = useMemo(() => {
    return Array.from(new Set(Object.values(state.players).map(p => p.playstyle).filter(Boolean))).sort();
  }, [state.players]);

  const availableNationalities = useMemo(() => {
    return Array.from(new Set(Object.values(state.players).map(p => p.nationality).filter(Boolean))).sort();
  }, [state.players]);

  const availableClubs = useMemo(() => {
    return Object.values(state.clubs)
      .filter(c =>
        c.id !== 'free_agent' &&
        !c.id.startsWith('nt_') &&
        !c.isTournamentOnly &&
        (c.league as string) !== 'uefa-tournament' &&
        (c.league as string) !== 'non-league-searchable' &&
        (leagueFilter === 'ALL' || c.league === leagueFilter)
      )
      .sort((a, b) => tr(a.name).localeCompare(tr(b.name), language));
  }, [state.clubs, leagueFilter, tr, language]);

  // Comprehensive 20-Criteria Filter & Sort
  const allTargetPlayers = useMemo(() => {
    const filtered = Object.values(state.players).filter(p => {
      // 1. Exclude own club, retired players, NT virtual teams & legacy ephemeral IDs
      if (p.isRetired) return false;
      if (p.clubId === state.userClubId) return false;
      if (p.id.startsWith('euro_synth_') || p.id.startsWith('nt_sim_')) return false;
      if (p.clubId && p.clubId.startsWith('nt_')) return false;

      // 2. Multilingual search term (name, club, nationality, Japanese/English/Spanish/romaji)
      if (searchTerm.trim()) {
        const club = state.clubs[p.clubId];
        if (!matchesPlayerSearch(searchTerm, p, club)) {
          return false;
        }
      }

      // 3. Position filter (multi-select + secondary support)
      if (selectedPositions.length > 0) {
        if (includeSecondary) {
          const playable = [
            p.position,
            ...(p.preferredPositions || []),
            ...(p.secondaryPositions || []),
            ...(p.historicalPositions || []),
            ...(p.altPositions || [])
          ];
          if (!selectedPositions.some(pos => playable.includes(pos))) {
            return false;
          }
        } else {
          if (!selectedPositions.includes(p.position)) {
            return false;
          }
        }
      }

      // 4. Playstyle
      if (playstyleFilter !== 'ALL' && p.playstyle !== playstyleFilter) {
        return false;
      }

      // 5. Age range
      if (p.age < minAge || p.age > maxAge) {
        return false;
      }

      // 6. OVR range
      if (p.ovr < minOvr || p.ovr > maxOvr) {
        return false;
      }

      // 7. Potential range
      const pot = p.potential ?? (p.ovr + 3);
      if (pot < minPotential || pot > maxPotential) {
        return false;
      }

      // 8. Market Value Max
      if (maxMarketValueM < 200 && p.marketValue > maxMarketValueM * 1000000) {
        return false;
      }

      // 9. Wage Max
      if (maxWageK < 600 && p.wage > maxWageK * 1000) {
        return false;
      }

      // 10. League
      if (leagueFilter !== 'ALL') {
        const club = state.clubs[p.clubId];
        if (!club || club.league !== leagueFilter) return false;
      }

      // 11. Club
      if (clubFilter !== 'ALL' && p.clubId !== clubFilter) {
        return false;
      }

      // 12. Nationality
      if (nationalityFilter !== 'ALL' && p.nationality !== nationalityFilter) {
        return false;
      }

      // 13. Free agent only
      if (freeAgentOnly && p.clubId !== 'free_agent' && p.clubId !== '') {
        return false;
      }

      // 14. Transfer listed only
      if (transferListedOnly && !p.transferListed) {
        return false;
      }

      // 15. Loan listed only
      if (loanListedOnly && !p.loanListed) {
        return false;
      }

      // Shortlist only
      if (shortlistOnly) {
        const isShortlisted = (state.shortlistPlayerIds && state.shortlistPlayerIds.includes(p.id)) || p.isOnShortlist;
        if (!isShortlisted) return false;
      }

      // 16. Expiring contract
      if (expiringFilter === '1year' && (p.contractYearsRemaining || 3) > 1) {
        return false;
      }
      if (expiringFilter === '6months' && (p.contractYearsRemaining || 3) > 0.5) {
        return false;
      }

      // 17. Affordable transfer budget
      if (affordableOnly && userClub && p.marketValue > userClub.transferBudget) {
        return false;
      }

      // 18. Affordable wage budget
      if (affordableWageOnly && userClub && p.wage > userClub.wageBudget) {
        return false;
      }

      // 19. Negotiation ready (cooldown === 0)
      if (negotiationReadyOnly) {
        const cooldown = getCooldownDays(p.id);
        if (cooldown > 0) return false;
      }

      return true;
    });

    // 20. Sort (strict numeric comparison with stable tie-breakers)
    filtered.sort((a, b) => {
      const ovrA = Number(a.ovr ?? 0);
      const ovrB = Number(b.ovr ?? 0);
      const potA = Number(a.potential ?? ovrA);
      const potB = Number(b.potential ?? ovrB);
      const ageA = Number(a.age ?? 25);
      const ageB = Number(b.age ?? 25);
      const valA = Number(a.marketValue ?? 0);
      const valB = Number(b.marketValue ?? 0);
      const wageA = Number(a.wage ?? 0);
      const wageB = Number(b.wage ?? 0);
      switch (sortBy) {
        case 'ovr_desc': return (ovrB - ovrA) || (potB - potA) || a.id.localeCompare(b.id);
        case 'ovr_asc': return (ovrA - ovrB) || (ageA - ageB) || a.id.localeCompare(b.id);
        case 'pot_desc': return (potB - potA) || (ovrB - ovrA) || a.id.localeCompare(b.id);
        case 'age_asc': return (ageA - ageB) || (ovrB - ovrA) || a.id.localeCompare(b.id);
        case 'age_desc': return (ageB - ageA) || (ovrB - ovrA) || a.id.localeCompare(b.id);
        case 'val_desc': return (valB - valA) || (ovrB - ovrA) || a.id.localeCompare(b.id);
        case 'val_asc': return (valA - valB) || (ovrB - ovrA) || a.id.localeCompare(b.id);
        case 'wage_desc': return (wageB - wageA) || (ovrB - ovrA) || a.id.localeCompare(b.id);
        default: return (ovrB - ovrA) || (potB - potA) || a.id.localeCompare(b.id);
      }
    });

    return filtered;
  }, [
    state.players, 
    state.clubs, 
    state.userClubId, 
    userClub,
    searchTerm, 
    selectedPositions, 
    includeSecondary, 
    playstyleFilter, 
    minAge, 
    maxAge, 
    minOvr, 
    maxOvr, 
    minPotential, 
    maxPotential, 
    maxMarketValueM, 
    maxWageK, 
    leagueFilter, 
    clubFilter, 
    nationalityFilter, 
    freeAgentOnly, 
    transferListedOnly, 
    loanListedOnly,
    shortlistOnly,
    state.shortlistPlayerIds,
    state.negotiations,
    state.currentDate,
    expiringFilter, 
    affordableOnly, 
    affordableWageOnly, 
    negotiationReadyOnly, 
    sortBy
  ]);

  const inspectedPlayer = useMemo(() => {
    if (allTargetPlayers.length === 0) return null;
    return allTargetPlayers.find(p => p.id === inspectedPlayerId) || allTargetPlayers[0];
  }, [allTargetPlayers, inspectedPlayerId]);

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedPositions([]);
    setIncludeSecondary(true);
    setPlaystyleFilter('ALL');
    setMinAge(15);
    setMaxAge(42);
    setMinOvr(50);
    setMaxOvr(99);
    setMinPotential(50);
    setMaxPotential(99);
    setMaxMarketValueM(200);
    setMaxWageK(600);
    setLeagueFilter('ALL');
    setClubFilter('ALL');
    setNationalityFilter('ALL');
    setFreeAgentOnly(false);
    setTransferListedOnly(false);
    setLoanListedOnly(false);
    setExpiringFilter('ALL');
    setAffordableOnly(false);
    setAffordableWageOnly(false);
    setNegotiationReadyOnly(false);
    setSortBy('ovr_desc');
  };

  const persistNegotiationInState = (neg: TransferNegotiation, baseState: GameWorldState = state): GameWorldState => {
    const nextState: GameWorldState = {
      ...baseState,
      negotiations: {
        ...(baseState.negotiations || {}),
        [neg.playerId]: neg
      }
    };
    onUpdateState(nextState);
    return nextState;
  };

  const syncInputsFromNegotiation = (neg: TransferNegotiation, targetPlayer: Player) => {
    setNegotiationType(neg.negotiationType || (neg.isLoan ? 'loan' : 'permanent'));
    setBuyOptionFee(neg.buyOptionFee ?? Math.round(targetPlayer.marketValue * 1.25));
    setBidFee(neg.currentBidFee);
    const inst = neg.installmentsCount;
    setInstallmentsCount(inst === 2 ? 2 : inst === 3 ? 3 : 1);
    setPerformanceBonusFee(neg.performanceBonusFee || 0);
    setSellOnPercentage(neg.sellOnPercentage || 0);
    setWageOffer(neg.wageOffered);
    setContractYears(neg.contractYearsOffered);
    setSquadRole(neg.squadRoleOffered);
    setSigningBonus(neg.signingBonusOffered);
    setJoinTimingChoice(neg.joinTiming || (state.isTransferWindowOpen ? 'immediate' : 'next_window'));
    setBudgetError(null);
  };

  const startNegotiation = (targetPlayer: Player) => {
    setActionFeedback(null);
    const existing = state.negotiations?.[targetPlayer.id];
    if (
      existing &&
      existing.playerId === targetPlayer.id &&
      ['club_negotiating', 'club_agreed', 'player_negotiating', 'terms_agreed'].includes(existing.status)
    ) {
      // Refresh interest readout and resume persisted negotiation
      const refreshedInterest = calculatePlayerInterestInUserClub(
        targetPlayer,
        userClub,
        state.manager,
        Boolean(targetPlayer.userDeclaredInterest || state.declaredInterestPlayerIds?.includes(targetPlayer.id)),
        { standings: state.standings, tournaments: state.tournaments, clubs: state.clubs, currentDate: state.currentDate }
      );
      const resumed: TransferNegotiation = {
        ...existing,
        interestTier: refreshedInterest.level,
        interestScore: refreshedInterest.score,
        interestReasons: refreshedInterest.reasons
      };
      syncInputsFromNegotiation(resumed, targetPlayer);
      setActiveNegotiation(resumed);
      return;
    }

    const cooldown = getCooldownDays(targetPlayer.id);
    if (cooldown > 0) {
      setActionFeedback({
        type: 'error',
        message: tx(
          `${targetPlayer.name}との再交渉は10日間ルールによりあと ${cooldown} 日間待機が必要です。`,
          `Under the 10-day rule, you must wait ${cooldown} more days before renegotiating with ${targetPlayer.name}.`,
          `Por la regla de 10 días, debes esperar ${cooldown} días para volver a negociar con ${targetPlayer.name}.`
        )
      });
      return;
    }

    const isFreeAgent = targetPlayer.clubId === 'free_agent' || targetPlayer.clubId === '';
    const sellerClub = state.clubs[targetPlayer.clubId] || state.clubs['free_agent'];
    if (!userClub) return;
    if (!sellerClub && !isFreeAgent) return;

    const initialNegotiation = createTransferNegotiation(state, targetPlayer);
    syncInputsFromNegotiation(initialNegotiation, targetPlayer);
    persistNegotiationInState(initialNegotiation);
    setActiveNegotiation(initialNegotiation);
  };

  const submitClubBid = () => {
    if (!activeNegotiation || !userClub) return;
    const targetPlayer = state.players[activeNegotiation.playerId];
    const sellerClub = state.clubs[activeNegotiation.sellerClubId];
    if (!targetPlayer || !sellerClub) return;

    if (bidFee > userClub.transferBudget) {
      setBudgetError(
        tx(
          `移籍予算が不足しています (所持予算: €${(userClub.transferBudget / 1000000).toFixed(1)}M / 提示額: €${(bidFee / 1000000).toFixed(1)}M)`,
          `Insufficient transfer budget (Available: €${(userClub.transferBudget / 1000000).toFixed(1)}M / Offer: €${(bidFee / 1000000).toFixed(1)}M)`,
          `Presupuesto insuficiente (Disponible: €${(userClub.transferBudget / 1000000).toFixed(1)}M / Oferta: €${(bidFee / 1000000).toFixed(1)}M)`
        )
      );
      return;
    }
    setBudgetError(null);

    const updatedWithMode: TransferNegotiation = {
      ...activeNegotiation,
      isLoan: negotiationType !== 'permanent',
      negotiationType,
      buyOptionFee: negotiationType === 'buy_option' ? buyOptionFee : undefined,
      installmentsCount,
      performanceBonusFee,
      sellOnPercentage
    };

    const res = handleClubNegotiationStep(
      updatedWithMode,
      bidFee,
      sellerClub,
      targetPlayer,
      state.currentDate,
      { installmentsCount, performanceBonusFee, sellOnPercentage }
    );

    if (res.isAgreed) {
      const updatedWithPlayerStage: TransferNegotiation = {
        ...res.updatedNegotiation,
        status: 'player_negotiating',
        playerMessages:
          res.updatedNegotiation.playerMessages && res.updatedNegotiation.playerMessages.length > 0
            ? res.updatedNegotiation.playerMessages
            : [
                {
                  sender: 'agent',
                  text: `「${targetPlayer.name}の公認代理人です。クラブ間合意の報告を受けました。本人の希望条件は週給${formatWeeklyWageShort(res.updatedNegotiation.wageDemanded || targetPlayer.wage * 1.15)}前後、契約年数、および明確なチーム内役割です。」`,
                  date: state.currentDate
                }
              ]
      };
      setActiveNegotiation(updatedWithPlayerStage);
      let nextState: GameWorldState = {
        ...state,
        negotiations: {
          ...(state.negotiations || {}),
          [updatedWithPlayerStage.playerId]: updatedWithPlayerStage
        }
      };
      const isHighFee = bidFee >= 45000000 || bidFee >= targetPlayer.marketValue * 1.25;
      nextState = upsertTransferRumorAndPost(nextState, {
        scenario: isHighFee ? 'high_transfer_fee' : 'club_agreed',
        player: targetPlayer,
        otherClub: sellerClub,
        estimatedFee: bidFee,
        exactStatusLabel: 'クラブ間合意',
        transferEventKey: `club_agreed:${targetPlayer.id}:${state.currentDate}`,
        isMajorStory: true
      });
      onUpdateState(nextState);
    } else {
      setActiveNegotiation(res.updatedNegotiation);
      let nextState: GameWorldState = {
        ...state,
        negotiations: {
          ...(state.negotiations || {}),
          [res.updatedNegotiation.playerId]: res.updatedNegotiation
        }
      };
      if (res.isCollapsed) {
        nextState = upsertTransferRumorAndPost(nextState, {
          scenario: 'failed_transfer',
          player: targetPlayer,
          otherClub: sellerClub,
          estimatedFee: bidFee,
          transferEventKey: `club_collapsed:${targetPlayer.id}:${state.currentDate}`,
          forceCreateInterview: true,
          isMajorStory: true
        });
      } else {
        nextState = upsertTransferRumorAndPost(nextState, {
          scenario: 'negotiation_started',
          player: targetPlayer,
          otherClub: sellerClub,
          estimatedFee: bidFee,
          transferEventKey: `neg_start:${targetPlayer.id}:${state.currentDate}`
        });
      }
      onUpdateState(nextState);
    }
  };

  const submitPlayerContractBid = () => {
    if (!activeNegotiation || !userClub) return;
    const targetPlayer = state.players[activeNegotiation.playerId];
    if (!targetPlayer) return;

    const liveWageSpend = computeClubExactWageSpend(userClub.id, state.players);
    const availableWage = userClub.wageBudget - liveWageSpend;
    if (wageOffer > availableWage) {
      setBudgetError(
        tx(
          `週給予算が不足しています (空き週給枠: ${formatWeeklyWageShort(Math.max(0, availableWage))} / 提示週給: ${formatWeeklyWageShort(wageOffer)})`,
          `Insufficient wage budget (Available: ${formatWeeklyWageShort(Math.max(0, availableWage))}/wk / Offer: ${formatWeeklyWageShort(wageOffer)}/wk)`,
          `Presupuesto salarial insuficiente (Disponible: ${formatWeeklyWageShort(Math.max(0, availableWage))}/sem / Oferta: ${formatWeeklyWageShort(wageOffer)}/sem)`
        )
      );
      return;
    }
    setBudgetError(null);

    const res = handlePlayerNegotiationStep(
      activeNegotiation,
      wageOffer,
      contractYears,
      squadRole,
      signingBonus,
      targetPlayer,
      userClub,
      state.currentDate
    );

    const chosenTiming = state.isTransferWindowOpen
      ? joinTimingChoice
      : (joinTimingChoice === 'immediate' ? 'next_window' : joinTimingChoice);

    const nextNegotiation: TransferNegotiation = {
      ...res.updatedNegotiation,
      joinTiming: chosenTiming
    };

    setActiveNegotiation(nextNegotiation);
    let nextState: GameWorldState = {
      ...state,
      negotiations: {
        ...(state.negotiations || {}),
        [nextNegotiation.playerId]: nextNegotiation
      }
    };

    if (res.isTermsAgreed) {
      nextState = upsertTransferRumorAndPost(nextState, {
        scenario: 'terms_agreed',
        player: targetPlayer,
        otherClub: state.clubs[targetPlayer.clubId] || null,
        estimatedFee: nextNegotiation.currentBidFee,
        contractYears,
        transferTypeLabel: nextNegotiation.isLoan ? 'レンタル個人合意' : '個人条件合意',
        transferEventKey: `terms_agreed:${targetPlayer.id}:${state.currentDate}`,
        forceCreateInterview: true,
        isMajorStory: true
      });
      setActionFeedback({
        type: 'info',
        message: tx(
          `${targetPlayer.name}と個人条件に合意しました。内容を確認し「契約を最終確定する」を押すと入団が確定します。`,
          `Agreed personal terms with ${targetPlayer.name}. Review the contract and click "Finalize Contract" to complete the signing.`,
          `Términos acordados con ${targetPlayer.name}. Revisa el contrato y pulsa "Finalizar contrato" para completar el fichaje.`
        )
      });
    } else if (res.isCollapsed) {
      nextState = upsertTransferRumorAndPost(nextState, {
        scenario: 'failed_transfer',
        player: targetPlayer,
        otherClub: state.clubs[targetPlayer.clubId] || null,
        estimatedFee: nextNegotiation.currentBidFee,
        transferEventKey: `player_collapsed:${targetPlayer.id}:${state.currentDate}`,
        forceCreateInterview: true,
        isMajorStory: true
      });
    }

    onUpdateState(nextState);
  };

  const handleFinalizeNegotiation = (playerId: string, chosenTiming?: 'immediate' | 'next_window' | 'next_season') => {
    const res = finalizeAgreedTransfer(state, playerId, chosenTiming);
    if (!res.success) {
      const msg = tr(res.message);
      setBudgetError(msg);
      setActionFeedback({ type: 'error', message: msg });
      return;
    }
    setBudgetError(null);
    onUpdateState(res.updatedState);
    const completedNeg = res.updatedState.negotiations?.[playerId] || null;
    if (activeNegotiation?.playerId === playerId) {
      setActiveNegotiation(completedNeg);
    }
    setActionFeedback({ type: 'success', message: tr(res.message) });
  };

  const handleWithdrawNegotiation = (playerId: string) => {
    const nextState = withdrawNegotiation(state, playerId);
    onUpdateState(nextState);
    if (activeNegotiation?.playerId === playerId) {
      setActiveNegotiation(null);
    }
    setActionFeedback({
      type: 'info',
      message: tx('交渉リストから削除しました。', 'Removed from negotiation list.', 'Eliminado de la lista de negociaciones.')
    });
  };

  // Handle incoming AI offer action (Accept / Reject)
  const handleIncomingOfferAction = (offerId: string, action: 'accept' | 'reject') => {
    const offer = state.incomingOffers?.find(o => o.id === offerId);
    if (!offer || !userClub) return;

    if (action === 'reject') {
      const updatedOffers = state.incomingOffers?.map(o => o.id === offerId ? { ...o, status: 'rejected' as const } : o);
      onUpdateState({ ...state, incomingOffers: updatedOffers });
      return;
    }

    // Accept transfer / loan (guard against double-sell)
    const targetPlayer = state.players[offer.playerId];
    const buyerClub = state.clubs[offer.buyerClubId];
    if (!targetPlayer || !buyerClub) return;
    if (
      targetPlayer.clubId !== userClub.id ||
      !userClub.playerIds.includes(targetPlayer.id) ||
      (state.pendingTransfers || []).some(pt => pt.playerId === targetPlayer.id)
    ) {
      const cleaned = (state.incomingOffers || []).map(o =>
        o.playerId === offer.playerId && o.status === 'pending'
          ? { ...o, status: 'expired' as const }
          : o
      );
      onUpdateState({ ...state, incomingOffers: cleaned });
      setDirectNegotiatingOfferId(null);
      return;
    }

    const mockNeg: TransferNegotiation = {
      id: `in_neg_${Date.now()}`,
      playerId: targetPlayer.id,
      sellerClubId: userClub.id,
      buyerClubId: buyerClub.id,
      status: 'completed',
      isLoan: offer.type !== 'permanent',
      negotiationType: offer.type,
      buyOptionFee: offer.buyOptionFee,
      initialAskingPrice: offer.fee,
      currentBidFee: offer.fee,
      clubPatience: 3,
      clubMessages: [],
      wageOffered: targetPlayer.wage,
      wageDemanded: targetPlayer.wage,
      contractYearsOffered: 3,
      squadRoleOffered: '重要選手',
      signingBonusOffered: 0,
      playerPatience: 3,
      playerMessages: []
    };

    const nextState = executeTransferCompletion(state, mockNeg);
    const updatedOffers = (nextState.incomingOffers || []).map(o => {
      if (o.id === offerId) return { ...o, status: 'accepted' as const };
      if (o.playerId === offer.playerId && o.status === 'pending') {
        return {
          ...o,
          status: 'expired' as const,
          dialogueHistory: [
            ...(o.dialogueHistory || []),
            { speaker: 'ai' as const, message: `${buyerClub.name}への移籍が成立したため自動失効しました。` }
          ]
        };
      }
      return o;
    });
    onUpdateState({ ...nextState, incomingOffers: updatedOffers });
    setDirectNegotiatingOfferId(null);
  };

  // Direct Negotiation for incoming offers (Requirements 5, 6, 7)
  const [directNegotiatingOfferId, setDirectNegotiatingOfferId] = useState<string | null>(null);

  useEffect(() => {
    if (!directNegotiatingOfferId && !activeNegotiation) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (directNegotiatingOfferId) {
          setDirectNegotiatingOfferId(null);
        } else if (activeNegotiation) {
          setActiveNegotiation(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [directNegotiatingOfferId, activeNegotiation]);
  const [proposedFee, setProposedFee] = useState<number>(0);
  const [proposedFeeInput, setProposedFeeInput] = useState<string>('0');
  const [proposedBonus, setProposedBonus] = useState<number>(0);
  const [installments, setInstallments] = useState<number>(1);
  const [counterSellOnPercentage, setCounterSellOnPercentage] = useState<number>(0);
  const [buybackClause, setBuybackClause] = useState<boolean>(false);
  const [negotiationAgreed, setNegotiationAgreed] = useState<boolean>(false);

  const startDirectNegotiation = (offer: IncomingAIOffer) => {
    setDirectNegotiatingOfferId(offer.id);
    setProposedFee(offer.fee);
    setProposedFeeInput(String(offer.fee));
    setProposedBonus(offer.bonusFee || 0);
    setInstallments(offer.installments || 1);
    setCounterSellOnPercentage(offer.sellOnPercentage || 0);
    setBuybackClause(offer.buybackClause || false);
    setNegotiationAgreed(false);
  };

  const handleSendCounterProposal = (offer: IncomingAIOffer) => {
    const targetPlayer = state.players[offer.playerId];
    const buyerClub = state.clubs[offer.buyerClubId];
    if (!targetPlayer || !buyerClub) return;

    const result = evaluateAICounterProposal(
      offer,
      targetPlayer,
      buyerClub,
      proposedFee,
      proposedBonus,
      installments,
      counterSellOnPercentage,
      buybackClause
    );

    const updatedDialogue = [
      ...(offer.dialogueHistory || []),
      {
        speaker: 'user' as const,
        message: `監督/クラブ提示: 「移籍金 €${(proposedFee / 1000000).toFixed(1)}M${proposedBonus > 0 ? ` ＋ 活躍ボーナス €${(proposedBonus / 1000000).toFixed(1)}M` : ''}${installments > 1 ? ` (${installments}回分割)` : ''}${counterSellOnPercentage > 0 ? ` (次回売却益${counterSellOnPercentage}%)` : ''}${buybackClause ? ` (買戻し特約)` : ''} を提案する。」`,
        termsSummary: `移籍金: €${(proposedFee / 1000000).toFixed(1)}M`
      },
      {
        speaker: 'ai' as const,
        message: `${buyerClub.name}: ${result.aiMessage}`,
        termsSummary: result.decision === 'counter' ? `再提示: €${((result.counterFee || proposedFee) / 1000000).toFixed(1)}M` : undefined
      }
    ];

    if (result.decision === 'accept') {
      setNegotiationAgreed(true);
      const updatedOffer: IncomingAIOffer = {
        ...offer,
        fee: proposedFee,
        bonusFee: proposedBonus,
        installments,
        sellOnPercentage: counterSellOnPercentage,
        buybackClause,
        aiPatience: result.newPatience,
        dialogueHistory: updatedDialogue
      };
      const updatedOffers = state.incomingOffers?.map(o => o.id === offer.id ? updatedOffer : o);
      onUpdateState({ ...state, incomingOffers: updatedOffers });
    } else if (result.decision === 'reject') {
      const updatedOffer: IncomingAIOffer = {
        ...offer,
        status: 'rejected',
        aiPatience: 0,
        dialogueHistory: updatedDialogue
      };
      const updatedOffers = state.incomingOffers?.map(o => o.id === offer.id ? updatedOffer : o);
      onUpdateState({ ...state, incomingOffers: updatedOffers });
    } else {
      // Counter offer from AI
      if (result.counterFee) {
        setProposedFee(result.counterFee);
        setProposedFeeInput(String(result.counterFee));
      }
      if (result.counterBonus !== undefined) setProposedBonus(result.counterBonus);
      const updatedOffer: IncomingAIOffer = {
        ...offer,
        fee: result.counterFee || offer.fee,
        bonusFee: result.counterBonus || offer.bonusFee,
        aiPatience: result.newPatience,
        negotiationRounds: (offer.negotiationRounds || 0) + 1,
        dialogueHistory: updatedDialogue
      };
      const updatedOffers = state.incomingOffers?.map(o => o.id === offer.id ? updatedOffer : o);
      onUpdateState({ ...state, incomingOffers: updatedOffers });
    }
  };

  const targetPlayerInNeg = activeNegotiation ? state.players[activeNegotiation.playerId] : null;
  const sellerClubInNeg = activeNegotiation 
    ? (state.clubs[activeNegotiation.sellerClubId] || { id: 'free_agent', name: tx('フリーエージェント (無所属)', 'Free Agent (Unattached)', 'Agente Libre') } as Club) 
    : null;

  return (
    <div className="space-y-5 pb-20">
      
      {/* Header & Market Status */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-xl font-bold text-white font-display">{t.marketTitle}</h2>
              <span className="text-xs font-semibold text-emerald-400 tabular-nums">
                {state.isTransferWindowOpen
                  ? tx(`移籍期間開口中 (残${state.transferWindowClosingDays}日)`, `Window Open (${state.transferWindowClosingDays}d left)`)
                  : tx('移籍期間外', 'Window Closed')}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {tx(
                '世界各国の実在選手を検索し、お気に入り登録・クラブ間交渉・個人条件合意を経て最終契約を確定します。',
                'Scout global real-world players, manage shortlists, negotiate club fees, and finalize personal contract terms.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowSummaryModal(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {tx('移籍市場まとめ', 'Market Summary', 'Resumen')}
            </button>
            <div className="bg-slate-950/80 border border-slate-800 px-4 py-2 rounded-xl text-right tabular-nums">
              <div className="text-[11px] text-slate-400">{t.transferBudget}</div>
              <div className="text-base sm:text-lg font-bold text-emerald-400 font-mono">
                €{((userClub?.transferBudget || 0) / 1000000).toFixed(1)}M
              </div>
            </div>
          </div>
        </div>

        {/* Deadline Day Countdown & Buy-back Clauses */}
        {(isTransferDeadlineDay(state.currentDate) || (state.buybackClauses || []).some(c => c.status === 'active')) && (
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            {isTransferDeadlineDay(state.currentDate) && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-bold text-rose-200">
                  {tx(
                    `⏰ 移籍デッドラインデー！残り ${state.deadlineHoursRemaining ?? 12} 時間`,
                    `⏰ Transfer Deadline Day! ${state.deadlineHoursRemaining ?? 12}h remaining`,
                    `⏰ ¡Último día de fichajes! Quedan ${state.deadlineHoursRemaining ?? 12}h`
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const res = triggerDeadlineRushOffer(state);
                    if (res.ok) onUpdateState(res.state);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-bold cursor-pointer"
                >
                  {tx('駆け込みオファー受信', 'Check Rush Offers', 'Ver Ofertas Urgentes')}
                </button>
              </div>
            )}
            {(state.buybackClauses || []).filter(c => c.status === 'active').length > 0 && (
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/35 space-y-2 text-xs">
                <div className="font-bold text-sky-300">{tx('有効な買戻し条項', 'Active Buy-Back Clauses', 'Cláusulas de Recompra Activas')}</div>
                <div className="flex flex-wrap gap-2">
                  {(state.buybackClauses || []).filter(c => c.status === 'active').map(cl => (
                    <div key={cl.id} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0b0f17] border border-white/[0.08]">
                      <span className="font-semibold text-white">{cl.playerName}</span>
                      <span className="font-mono text-sky-300">€{(cl.buybackFee / 1_000_000).toFixed(1)}M</span>
                      <button
                        type="button"
                        onClick={() => {
                          const res = exerciseBuybackClause(state, cl.id);
                          if (res.ok) onUpdateState(res.state);
                        }}
                        className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        {tx('行使', 'Exercise', 'Ejercer')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Segmented Sub-Tabs: Market | Shortlist | Negotiation List */}
        <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => setMarketViewTab('market')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              marketViewTab === 'market'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
            }`}
          >
            {t.tabTransfers}
          </button>
          <button
            type="button"
            onClick={() => setMarketViewTab('shortlist')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors tabular-nums cursor-pointer ${
              marketViewTab === 'shortlist'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
            }`}
          >
            ★ {tx('お気に入りリスト', 'Shortlist', 'Favoritos')} ({shortlistPlayers.length})
          </button>
          <button
            type="button"
            onClick={() => setMarketViewTab('negotiations')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors tabular-nums cursor-pointer ${
              marketViewTab === 'negotiations'
                ? 'bg-blue-500 text-white'
                : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
            }`}
          >
            {tx('交渉リスト', 'Negotiations', 'Negociaciones')} ({negotiationsList.length})
          </button>
        </div>

        {actionFeedback && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs flex items-center justify-between gap-2 border ${
              actionFeedback.type === 'success'
                ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                : actionFeedback.type === 'error'
                ? 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                : 'bg-blue-950/50 border-blue-500/40 text-blue-200'
            }`}
          >
            <span>{actionFeedback.message}</span>
            <button
              type="button"
              onClick={() => setActionFeedback(null)}
              className="text-slate-400 hover:text-white px-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* INCOMING AI OFFERS SECTION (Requirement 7) */}
      {state.incomingOffers && state.incomingOffers.filter(o => o.status === 'pending').length > 0 && (
        <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-3xl p-4 sm:p-5 shadow-lg space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <h3 className="text-sm font-bold text-emerald-300">
                {tx(
                  `他クラブから届いている移籍オファー (${state.incomingOffers.filter(o => o.status === 'pending').length}件)`,
                  `Incoming Transfer Offers (${state.incomingOffers.filter(o => o.status === 'pending').length})`,
                  `Ofertas entrantes (${state.incomingOffers.filter(o => o.status === 'pending').length})`
                )}
              </h3>
            </div>
            <span className="text-[11px] text-slate-400">
              {tx(
                '受諾時は移籍金の95%がクラブ資金へ即時反映（仲介・連盟売却手数料5%差引）',
                'Accepting immediately credits 95% of fee to club funds (5% sale fee deducted)',
                'Al aceptar se acredita el 95% al presupuesto (comisión de venta del 5%)'
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {state.incomingOffers.filter(o => o.status === 'pending').map(offer => {
              const targetPlayer = state.players[offer.playerId];
              const buyer = state.clubs[offer.buyerClubId];
              if (!targetPlayer || !buyer) return null;

              const isLoan = offer.type !== 'permanent';
              return (
                <div key={offer.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-bold text-white">{targetPlayer.name} ({targetPlayer.position})</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-blue-950 text-blue-300 font-mono font-bold whitespace-nowrap">
                        {offer.type === 'dev_loan'
                          ? tx('育成レンタル', 'Dev. Loan', 'Cesión Form.')
                          : isLoan
                          ? tx('レンタル', 'Loan', 'Cesión')
                          : tx('完全移籍', 'Permanent', 'Traspaso')}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300">
                      {tx('買い手', 'Buyer', 'Comprador')}: <strong className="text-emerald-400">{buyer.name}</strong>
                    </div>
                    <div className="text-xs font-mono font-bold text-emerald-400 mt-1">
                      {tx('提示額', 'Offer', 'Oferta')}: €{(offer.fee / 1000000).toFixed(1)}M {offer.buyOptionFee ? `(${tx('買取OP', 'Buy Opt.', 'Op. compra')} €${(offer.buyOptionFee / 1000000).toFixed(1)}M)` : ''}
                    </div>
                    {!isLoan && offer.fee > 0 && (
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5 tabular-nums">
                        {tx('売却手数料(5%)', 'Fee(5%)', 'Comisión(5%)')}: -€{((offer.fee - Math.round(offer.fee * 0.95)) / 1000000).toFixed(2)}M · {tx('手取り(95%)', 'Net(95%)', 'Neto(95%)')}: <span className="text-emerald-300 font-bold">€{(Math.round(offer.fee * 0.95) / 1000000).toFixed(2)}M</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => handleIncomingOfferAction(offer.id, 'accept')}
                      className="flex-1 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 text-xs font-bold whitespace-nowrap transition-all shadow-sm cursor-pointer"
                    >
                      {tx('受諾', 'Accept', 'Aceptar')}
                    </button>
                    <button
                      type="button"
                      onClick={() => startDirectNegotiation(offer)}
                      className="flex-1 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white text-xs font-bold whitespace-nowrap transition-all shadow-sm cursor-pointer"
                    >
                      {tx('直接交渉', 'Negotiate', 'Negociar')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleIncomingOfferAction(offer.id, 'reject')}
                      className="flex-1 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer"
                    >
                      {tx('拒否', 'Reject', 'Rechazar')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* DIRECT NEGOTIATION MODAL (Requirements 5, 6, 7 & 28) */}
      {directNegotiatingOfferId && (() => {
        const offer = state.incomingOffers?.find(o => o.id === directNegotiatingOfferId);
        if (!offer) return null;
        const targetPlayer = state.players[offer.playerId];
        const buyerClub = state.clubs[offer.buyerClubId];
        if (!targetPlayer || !buyerClub) return null;

        const isRejected = offer.status === 'rejected';

        return (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-6 overflow-y-auto">
            <div className="bg-slate-900 border-2 border-slate-700/80 rounded-[28px] max-w-2xl w-full shadow-2xl overflow-hidden my-auto">
              
              {/* Smartphone Messenger Header Bar */}
              <div className="bg-slate-950/95 px-4 sm:px-6 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white font-black text-xs shrink-0 shadow-md border border-white/15"
                    style={{ backgroundColor: buyerClub.primaryColor || '#2563eb' }}
                  >
                    {buyerClub.shortName?.slice(0, 3) || 'CLB'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-bold">
                        {tx('交渉チャット', 'Negotiation Chat', 'Chat de Negociación')}
                      </span>
                      <span className="text-[11px] text-amber-400 font-mono tabular-nums">
                        {tx('忍耐度', 'Patience', 'Paciencia')} {'★'.repeat(offer.aiPatience ?? 3)}{'☆'.repeat(Math.max(0, 3 - (offer.aiPatience ?? 3)))}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-white truncate mt-0.5">
                      {buyerClub.name} {tx('強化担当', 'Sporting Dept.', 'Dirección Dep.')}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDirectNegotiatingOfferId(null)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                  aria-label={tx('交渉チャットを閉じる', 'Close negotiation chat', 'Cerrar chat de negociación')}
                >
                  ✕
                </button>
              </div>

              <div className="p-4 sm:p-6 space-y-4">
                {/* Player Profile Summary Pill-free Card */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 block">{tx('交渉対象選手', 'Target Player', 'Jugador objetivo')}</span>
                    <span className="text-sm font-bold text-white truncate block">{targetPlayer.name} ({targetPlayer.position}, {targetPlayer.age}{tx('歳', 'y', 'a')})</span>
                    <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                      OVR <strong className="text-emerald-400">{targetPlayer.ovr}</strong> · {tx('市場価値', 'Market Value', 'Valor')} <strong className="text-white">€{(targetPlayer.marketValue / 1000000).toFixed(1)}M</strong>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] text-slate-400 block">{tx('相手移籍予算', 'Buyer Budget', 'Presupuesto rival')}</span>
                    <span className="text-sm font-mono font-bold text-blue-400 tabular-nums">€{(buyerClub.transferBudget / 1000000).toFixed(1)}M</span>
                    <span className="text-[10px] text-slate-500 block">{tx('格', 'Tier', 'Nivel')}: {buyerClub.tier}</span>
                  </div>
                </div>

                {/* Smartphone Messaging Chat Feed */}
                <div className="space-y-3 max-h-56 overflow-y-auto p-3.5 bg-slate-950 border border-slate-800 rounded-2xl text-xs">
                  {(offer.dialogueHistory || []).length === 0 ? (
                    <div className="flex justify-start">
                      <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-slate-900 border border-slate-800 px-3.5 py-2.5 text-slate-200 shadow-sm">
                        <span className="text-[10px] text-blue-400 font-bold block mb-1">{buyerClub.shortName} {tx('強化部', 'Recruitment', 'Dirección Dep.')}</span>
                        <p className="leading-relaxed">
                          {tx(
                            `${targetPlayer.name}の獲得について€${(offer.fee / 1000000).toFixed(1)}Mの正式オファーをお送りしました。ご希望条件をご返信ください。`,
                            `We have submitted an official €${(offer.fee / 1000000).toFixed(1)}M offer for ${targetPlayer.name}. Please let us know your terms.`,
                            `Hemos enviado una oferta oficial de €${(offer.fee / 1000000).toFixed(1)}M por ${targetPlayer.name}. Indíquenos sus condiciones.`
                          )}
                        </p>
                      </div>
                    </div>
                  ) : (
                    (offer.dialogueHistory || []).map((diag, idx) => {
                      const isUser = diag.speaker === 'user';
                      return (
                        <div key={idx} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl shadow-sm ${
                              isUser
                                ? 'rounded-tr-sm bg-emerald-600/25 border border-emerald-500/40 text-emerald-100'
                                : 'rounded-tl-sm bg-slate-900 border border-slate-800 text-slate-200'
                            }`}
                          >
                            <span className={`text-[10px] font-bold block mb-1 ${isUser ? 'text-emerald-300 text-right' : 'text-blue-400'}`}>
                              {isUser ? tx('あなた（監督）', 'You (Manager)', 'Tú (Mánager)') : `${buyerClub.shortName} ${tx('強化部', 'Recruitment', 'Dirección Dep.')}`}
                            </span>
                            <div className="leading-relaxed">{tr(diag.message)}</div>
                            {diag.termsSummary && (
                              <div className="text-[10px] text-slate-300/90 mt-1.5 pt-1 border-t border-white/10 font-mono tabular-nums">
                                {tr(diag.termsSummary)}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Negotiation Terms Input Form (if not rejected) */}
                {!isRejected ? (
                  <div className="space-y-3.5 bg-slate-950/60 border border-slate-800 rounded-2xl p-4">
                    {/* Fee proposal */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5 flex-wrap gap-2">
                        <span className="font-bold text-slate-300">{tx('① 基本移籍金（固定支払額）', '1. Base Transfer Fee', '1. Tarifa de traspaso base')}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-slate-400 font-mono">{tx('直接数値入力: €', 'Exact: €', 'Importe: €')}</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={proposedFeeInput}
                            onFocus={e => e.currentTarget.select()}
                            onChange={e => {
                              const raw = e.target.value.replace(/[^\d]/g, '');
                              setProposedFeeInput(raw);
                              if (raw) {
                                const parsed = Math.min(500000000, Number(raw));
                                if (Number.isFinite(parsed)) setProposedFee(parsed);
                              }
                            }}
                            onBlur={() => {
                              const raw = proposedFeeInput.replace(/[^\d]/g, '');
                              const clamped = Math.max(100000, Math.min(500000000, Number(raw) || offer.fee || 1000000));
                              setProposedFee(clamped);
                              setProposedFeeInput(String(clamped));
                            }}
                            className="w-36 bg-slate-900 border border-slate-700 focus:border-emerald-500 rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold text-emerald-400 text-right tabular-nums"
                          />
                          <span className="font-mono font-bold text-emerald-400 text-xs tabular-nums">
                            (€{(proposedFee / 1000000).toFixed(1)}M)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[-5000000, -2000000, 2000000, 5000000, 10000000].map(delta => (
                          <button
                            key={delta}
                            type="button"
                            onClick={() => {
                              setProposedFee(prev => {
                                const next = Math.max(1000000, prev + delta);
                                setProposedFeeInput(String(next));
                                return next;
                              });
                            }}
                            className="min-h-[38px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono cursor-pointer tabular-nums"
                          >
                            {delta > 0 ? `+€${delta / 1000000}M` : `-€${Math.abs(delta) / 1000000}M`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Bonus conditions */}
                    <div>
                      <span className="text-xs font-bold text-slate-300 block mb-1">{tx('② 成果インセンティブ・ボーナス', '2. Performance Add-ons', '2. Variables por objetivos')}</span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
                        {[
                          { label: tx('ボーナスなし', 'No Bonus', 'Sin variables'), fee: 0 },
                          { label: tx('欧州圏進出時 (+€3M)', 'Europe Qual. (+€3M)', 'Clasif. Europa (+€3M)'), fee: 3000000 },
                          { label: tx('公式戦20試合 (+€5M)', '20 Apps (+€5M)', '20 Partidos (+€5M)'), fee: 5000000 },
                          { label: tx('リーグ優勝時 (+€8M)', 'League Title (+€8M)', 'Título Liga (+€8M)'), fee: 8000000 }
                        ].map(b => (
                          <button
                            key={b.fee}
                            type="button"
                            onClick={() => setProposedBonus(b.fee)}
                            className={`min-h-[44px] p-2 rounded-xl border text-left transition-all cursor-pointer ${
                              proposedBonus === b.fee
                                ? 'bg-blue-600/30 border-blue-500 text-white font-bold'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                            }`}
                          >
                            {b.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Installments & Clauses */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="text-slate-400 block mb-1">{tx('③ 支払分割', '3. Installments', '3. Plazos de pago')}</span>
                        <select
                          value={installments}
                          onChange={e => setInstallments(Number(e.target.value))}
                          className="w-full min-h-[44px] bg-slate-900 border border-slate-800 rounded-xl p-2 text-white"
                        >
                          <option value={1}>{tx('一括払い (即時受取)', 'Upfront (Immediate)', 'Pago único')}</option>
                          <option value={2}>{tx('2回分割払い (翌季受取)', '2 Installments', '2 plazos')}</option>
                          <option value={3}>{tx('3回分割払い', '3 Installments', '3 plazos')}</option>
                        </select>
                      </div>

                      <div>
                        <span className="text-slate-400 block mb-1">{tx('④ 次回売却時パーセンテージ', '4. Sell-On Clause', '4. Porcentaje futura venta')}</span>
                        <select
                          value={counterSellOnPercentage}
                          onChange={e => setCounterSellOnPercentage(Number(e.target.value))}
                          className="w-full min-h-[44px] bg-slate-900 border border-slate-800 rounded-xl p-2 text-white"
                        >
                          <option value={0}>{tx('条項なし (0%)', 'None (0%)', 'Ninguno (0%)')}</option>
                          <option value={10}>{tx('売却益 10% 還元', '10% Sell-on', '10% de futura venta')}</option>
                          <option value={15}>{tx('売却益 15% 還元', '15% Sell-on', '15% de futura venta')}</option>
                          <option value={20}>{tx('売却益 20% 還元', '20% Sell-on', '20% de futura venta')}</option>
                        </select>
                      </div>

                      <div>
                        <span className="text-slate-400 block mb-1">{tx('⑤ 買戻し条項', '5. Buyback Clause', '5. Opción de recompra')}</span>
                        <select
                          value={buybackClause ? 'yes' : 'no'}
                          onChange={e => setBuybackClause(e.target.value === 'yes')}
                          className="w-full min-h-[44px] bg-slate-900 border border-slate-800 rounded-xl p-2 text-white"
                        >
                          <option value="no">{tx('付帯しない', 'None', 'Sin cláusula')}</option>
                          <option value="yes">{tx(`2年以内 €${(targetPlayer.marketValue * 1.5 / 1000000).toFixed(1)}M 買戻し権`, `2-Yr €${(targetPlayer.marketValue * 1.5 / 1000000).toFixed(1)}M Buyback`, `Recompra 2 años €${(targetPlayer.marketValue * 1.5 / 1000000).toFixed(1)}M`)}</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-red-950/50 border border-red-800 rounded-2xl p-4 text-center text-red-300 text-xs">
                    <strong>{tx('交渉は決裂しました。', 'Negotiations have collapsed.', 'Las negociaciones se rompieron.')}</strong>
                    <p className="mt-1 text-slate-400">
                      {tx('相手クラブは提示条件に反発し、オファーを取り下げました。', 'The buying club rejected the terms and withdrew their offer.', 'El club comprador rechazó los términos y retiró su oferta.')}
                    </p>
                  </div>
                )}

                {/* Sale Commission Breakdown Strip */}
                {!isRejected && offer.type === 'permanent' && offer.fee > 0 && (
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-950/70 border border-slate-800 px-3 py-2 text-[11px] font-mono tabular-nums">
                    <div>
                      <span className="text-[10px] text-slate-400 font-sans block">{tx('現在提示額（総額）', 'Gross Offer', 'Oferta Bruta')}</span>
                      <span className="text-white font-bold">€{(offer.fee / 1000000).toFixed(2)}M</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-sans block">{tx('売却手数料（5%）', 'Sale Fee (5%)', 'Comisión (5%)')}</span>
                      <span className="text-rose-400 font-bold">-€{((offer.fee - Math.round(offer.fee * 0.95)) / 1000000).toFixed(2)}M</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-sans block">{tx('クラブ手取り（95%）', 'Net Proceeds (95%)', 'Neto Club (95%)')}</span>
                      <span className="text-emerald-400 font-bold">€{(Math.round(offer.fee * 0.95) / 1000000).toFixed(2)}M</span>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                  {!isRejected ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleIncomingOfferAction(offer.id, 'reject')}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        {tx('交渉打ち切り・拒否', 'Walk Away / Reject', 'Rechazar oferta')}
                      </button>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSendCounterProposal(offer)}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white text-xs font-bold whitespace-nowrap shadow-md shadow-blue-500/20 cursor-pointer"
                        >
                          {tx('条件メッセージを送信', 'Send Counter-Offer', 'Enviar contraoferta')}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleIncomingOfferAction(offer.id, 'accept')}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 text-xs font-black whitespace-nowrap shadow-md shadow-emerald-500/20 cursor-pointer"
                        >
                          {negotiationAgreed
                            ? tx('★ 合意内容で移籍成立！', '★ Confirm Agreed Transfer!', '★ ¡Confirmar traspaso!')
                            : tx('提示条件で受諾', 'Accept Current Offer', 'Aceptar oferta actual')}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="w-full text-right">
                      <button
                        type="button"
                        onClick={() => setDirectNegotiatingOfferId(null)}
                        className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                      >
                        {tx('閉じる', 'Close', 'Cerrar')}
                      </button>
                    </div>
                  )}
                </div>
              </div>

            </div>
          </div>
        );
      })()}

      {/* Filter and Search Bar with 20-Criteria Capabilities */}
      {marketViewTab === 'market' && (
      <>
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl space-y-4">
        {/* Top Row: Search Term, Sort, Toggle Advanced, Reset */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder={tx(
                '選手名またはクラブ名で検索 (例: 久保, Saka, Haaland, 三笘, Brighton...)',
                'Search by player or club name (e.g. Saka, Haaland, Kubo, Brighton...)',
                'Buscar por jugador o club (ej: Saka, Haaland, Kubo, Brighton...)'
              )}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-2xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Sort Dropdown */}
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
            >
              <option value="ovr_desc">{tx('総合値 OVR (高い順)', 'OVR (High to Low)', 'OVR (Mayor a menor)')}</option>
              <option value="ovr_asc">{tx('総合値 OVR (低い順)', 'OVR (Low to High)', 'OVR (Menor a mayor)')}</option>
              <option value="pot_desc">{tx('ポテンシャル (高い順)', 'Potential (High to Low)', 'Potencial (Mayor a menor)')}</option>
              <option value="val_desc">{tx('市場価値 (高い順)', 'Market Value (High to Low)', 'Valor de Mercado (Mayor)')}</option>
              <option value="val_asc">{tx('市場価値 (安い順)', 'Market Value (Low to High)', 'Valor de Mercado (Menor)')}</option>
              <option value="wage_desc">{tx('週給 (高い順)', 'Weekly Wage (High to Low)', 'Salario (Mayor a menor)')}</option>
              <option value="age_asc">{tx('年齢 (若い順)', 'Age (Youngest First)', 'Edad (Más joven)')}</option>
              <option value="age_desc">{tx('年齢 (ベテラン順)', 'Age (Oldest First)', 'Edad (Más veterano)')}</option>
            </select>

            {/* Toggle Detailed Filter Drawer */}
            <button
              type="button"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                showAdvancedFilters
                  ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{tx('詳細フィルタ (20項目)', 'Advanced Filters (20)', 'Filtros Avanzados (20)')}</span>
              {showAdvancedFilters ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {/* Reset Button */}
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-300 border border-slate-700 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              title={tx('全条件をリセット', 'Reset all filters', 'Restablecer filtros')}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{tx('リセット', 'Reset', 'Restablecer')}</span>
            </button>
          </div>
        </div>

        {/* Position Filter Multi-Select Pills */}
        <div className="pt-2 border-t border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-[11px] font-semibold text-slate-400">
              {tx('ポジション選択 (複数選択可):', 'Positions (Multi-select):', 'Posiciones (Selección múltiple):')}
            </span>
            <label className="flex items-center gap-1.5 cursor-pointer text-xs text-slate-300">
              <input
                type="checkbox"
                checked={includeSecondary}
                onChange={e => setIncludeSecondary(e.target.checked)}
                className="w-3.5 h-3.5 rounded bg-slate-800 border-slate-700 text-emerald-500 focus:ring-0"
              />
              <span className="text-[11px] text-emerald-300 font-semibold">
                {tx('適性・副ポジションを含める', 'Include Secondary Positions', 'Incluir posiciones secundarias')}
              </span>
            </label>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            <button
              type="button"
              onClick={() => setSelectedPositions([])}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 font-mono ${
                selectedPositions.length === 0
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700/60'
              }`}
            >
              {tx('ALL (全位置)', 'ALL', 'TODAS')}
            </button>

            {ALL_POSITIONS.map(pos => {
              const isSelected = selectedPositions.includes(pos);
              return (
                <button
                  key={pos}
                  type="button"
                  onClick={() => {
                    if (isSelected) {
                      setSelectedPositions(selectedPositions.filter(p => p !== pos));
                    } else {
                      setSelectedPositions([...selectedPositions, pos]);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 font-mono ${
                    isSelected
                      ? 'bg-emerald-500 text-slate-950 shadow-sm ring-1 ring-emerald-400'
                      : 'bg-slate-800/80 text-slate-400 hover:text-white border border-slate-700/60'
                  }`}
                >
                  {pos}
                </button>
              );
            })}
          </div>
        </div>

        {/* Advanced Filters Expandable Drawer (20 Criteria) */}
        {showAdvancedFilters && (
          <div className="pt-3 border-t border-slate-800 space-y-4 animate-in fade-in duration-200">
            {/* Row 1: League, Club, Nationality, Playstyle */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">{tx('所属リーグ', 'League', 'Liga')}</label>
                <select
                  value={leagueFilter}
                  onChange={e => { setLeagueFilter(e.target.value); setClubFilter('ALL'); }}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value="ALL">{tx('全リーグ (世界中)', 'All Leagues (Worldwide)', 'Todas las Ligas')}</option>
                  <option value="premier-league">🏴󠁧󠁢󠁥󠁮󠁧󠁿 {tx('プレミアリーグ (英1部)', 'Premier League (ENG 1)', 'Premier League (ING 1)')}</option>
                  <option value="championship">🏴󠁧󠁢󠁥󠁮󠁧󠁿 {tx('チャンピオンシップ (英2部)', 'Championship (ENG 2)', 'Championship (ING 2)')}</option>
                  <option value="laliga">🇪🇸 {tx('ラ・リーガ (西1部)', 'La Liga (ESP 1)', 'LaLiga (ESP 1)')}</option>
                  <option value="segunda-division">🇪🇸 {tx('セグンダ (西2部)', 'Segunda División (ESP 2)', 'Segunda División (ESP 2)')}</option>
                  <option value="bundesliga">🇩🇪 {tx('ブンデスリーガ (独1部)', 'Bundesliga (GER 1)', 'Bundesliga (ALE 1)')}</option>
                  <option value="2-bundesliga">🇩🇪 {tx('2.ブンデスリーガ (独2部)', '2. Bundesliga (GER 2)', '2. Bundesliga (ALE 2)')}</option>
                  <option value="serie-a">🇮🇹 {tx('セリエA (伊1部)', 'Serie A (ITA 1)', 'Serie A (ITA 1)')}</option>
                  <option value="serie-b">🇮🇹 {tx('セリエB (伊2部)', 'Serie B (ITA 2)', 'Serie B (ITA 2)')}</option>
                  <option value="ligue-1">🇫🇷 {tx('リーグ・アン (仏1部)', 'Ligue 1 (FRA 1)', 'Ligue 1 (FRA 1)')}</option>
                  <option value="ligue-2">🇫🇷 {tx('リーグ・ドゥ (仏2部)', 'Ligue 2 (FRA 2)', 'Ligue 2 (FRA 2)')}</option>
                  <option value="primeira-liga">🇵🇹 {tx('プリメイラ・リーガ (葡1部)', 'Primeira Liga (POR 1)', 'Primeira Liga (POR 1)')}</option>
                  <option value="eredivisie">🇳🇱 {tx('エールディヴィジ (蘭1部)', 'Eredivisie (NED 1)', 'Eredivisie (NED 1)')}</option>
                  <option value="super-lig">🇹🇷 {tx('スュペル・リグ (土1部)', 'Süper Lig (TUR 1)', 'Süper Lig (TUR 1)')}</option>
                  <option value="pro-league">🇧🇪 {tx('ベルギー・プロ・リーグ (白1部)', 'Belgian Pro League (BEL 1)', 'Pro League Belga (BEL 1)')}</option>
                  <option value="j1-league">🇯🇵 {tx('明治安田J1百年構想リーグ', 'Meiji Yasuda J1 League', 'Meiji Yasuda J1 League')}</option>
                  <option value="j2-league">🇯🇵 {tx('明治安田J2リーグ', 'Meiji Yasuda J2 League', 'Meiji Yasuda J2 League')}</option>
                  <option value="j3-league">🇯🇵 {tx('明治安田J3リーグ', 'Meiji Yasuda J3 League', 'Meiji Yasuda J3 League')}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">{tx('所属クラブ', 'Club', 'Club')}</label>
                <select
                  value={clubFilter}
                  onChange={e => setClubFilter(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value="ALL">{tx('全クラブ', 'All Clubs', 'Todos los Clubes')}</option>
                  {availableClubs.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">{tx('国籍', 'Nationality', 'Nacionalidad')}</label>
                <select
                  value={nationalityFilter}
                  onChange={e => setNationalityFilter(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value="ALL">{tx('全国籍', 'All Nationalities', 'Todas')}</option>
                  {availableNationalities.map(nat => (
                    <option key={nat} value={nat}>{localizeNat(nat)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">{tx('プレイスタイル', 'Playstyle', 'Estilo de Juego')}</label>
                <select
                  value={playstyleFilter}
                  onChange={e => setPlaystyleFilter(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value="ALL">{tx('全スタイル', 'All Styles', 'Todos los Estilos')}</option>
                  {availablePlaystyles.map(ps => (
                    <option key={ps} value={ps}>{localizeStyle(ps)}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 2: Age, OVR, Potential ranges */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300 mb-1">
                  <span>{tx('年齢範囲', 'Age Range', 'Rango de Edad')}</span>
                  <span className="font-mono text-emerald-400">
                    {tx(`${minAge}歳 〜 ${maxAge}歳`, `${minAge} – ${maxAge} yrs`, `${minAge} – ${maxAge} años`)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={15}
                    max={42}
                    value={minAge}
                    onChange={e => setMinAge(Math.min(Number(e.target.value), maxAge))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                  <input
                    type="range"
                    min={15}
                    max={42}
                    value={maxAge}
                    onChange={e => setMaxAge(Math.max(Number(e.target.value), minAge))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300 mb-1">
                  <span>{tx('能力値 (OVR) 範囲', 'OVR Range', 'Rango OVR')}</span>
                  <span className="font-mono text-emerald-400">{minOvr} – {maxOvr}</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={50}
                    max={99}
                    value={minOvr}
                    onChange={e => setMinOvr(Math.min(Number(e.target.value), maxOvr))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                  <input
                    type="range"
                    min={50}
                    max={99}
                    value={maxOvr}
                    onChange={e => setMaxOvr(Math.max(Number(e.target.value), minOvr))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300 mb-1">
                  <span>{tx('将来性 (潜在ポテンシャル)', 'Potential Range', 'Rango Potencial')}</span>
                  <span className="font-mono text-cyan-400">{minPotential} – {maxPotential}</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={50}
                    max={99}
                    value={minPotential}
                    onChange={e => setMinPotential(Math.min(Number(e.target.value), maxPotential))}
                    className="w-full accent-cyan-500 cursor-pointer"
                  />
                  <input
                    type="range"
                    min={50}
                    max={99}
                    value={maxPotential}
                    onChange={e => setMaxPotential(Math.max(Number(e.target.value), minPotential))}
                    className="w-full accent-cyan-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Row 3: Financial Limits & Contract Expiry */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300 mb-1">
                  <span>{tx('上限移籍金 (推定市場価値)', 'Max Market Value', 'Valor Máximo')}</span>
                  <span className="font-mono text-emerald-400">
                    {maxMarketValueM >= 200 ? tx('無制限', 'No Limit', 'Sin límite') : `≤ €${maxMarketValueM}M`}
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={200}
                  step={5}
                  value={maxMarketValueM}
                  onChange={e => setMaxMarketValueM(Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300 mb-1">
                  <span>{tx('上限週給', 'Max Weekly Wage', 'Salario Máximo')}</span>
                  <span className="font-mono text-emerald-400">
                    {maxWageK >= 600 ? tx('無制限', 'No Limit', 'Sin límite') : `≤ €${maxWageK}k/${tx('週', 'wk', 'sem')}`}
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={600}
                  step={10}
                  value={maxWageK}
                  onChange={e => setMaxWageK(Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">{tx('契約残り期間', 'Contract Remaining', 'Contrato Restante')}</label>
                <select
                  value={expiringFilter}
                  onChange={e => setExpiringFilter(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value="ALL">{tx('全選手 (契約期間問わず)', 'All Players (Any Contract)', 'Todos los Jugadores')}</option>
                  <option value="1year">{tx('契約残り1年以内 (お買い得/移籍金低下)', '≤ 1 Year Left (Discounted Fee)', '≤ 1 Año (Precio Reducido)')}</option>
                  <option value="6months">{tx('契約残り半年以内 (フリー獲得視野)', '≤ 6 Months Left (Free Targets)', '≤ 6 Meses (Pre-contrato)')}</option>
                </select>
              </div>
            </div>

            {/* Row 4: Status Toggles */}
            <div className="flex items-center flex-wrap gap-2 pt-1 text-xs">
              <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border cursor-pointer transition-colors ${
                shortlistOnly ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-300'
              }`}>
                <input
                  type="checkbox"
                  checked={shortlistOnly}
                  onChange={e => setShortlistOnly(e.target.checked)}
                  className="rounded text-amber-500 focus:ring-0"
                />
                <span className="font-semibold">{tx('★ 移籍リスト・お気に入り', '★ Shortlisted Only', '★ Solo Favoritos')}</span>
              </label>

              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={freeAgentOnly}
                  onChange={e => setFreeAgentOnly(e.target.checked)}
                  className="rounded text-emerald-500 focus:ring-0"
                />
                <span className="text-slate-300 font-semibold">{tx('フリーエージェントのみ', 'Free Agents Only', 'Solo Agentes Libres')}</span>
              </label>

              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={transferListedOnly}
                  onChange={e => setTransferListedOnly(e.target.checked)}
                  className="rounded text-emerald-500 focus:ring-0"
                />
                <span className="text-slate-300 font-semibold">{tx('移籍リスト掲載中', 'Transfer Listed', 'En Lista Transferibles')}</span>
              </label>

              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={loanListedOnly}
                  onChange={e => setLoanListedOnly(e.target.checked)}
                  className="rounded text-emerald-500 focus:ring-0"
                />
                <span className="text-slate-300 font-semibold">{tx('レンタルリスト掲載中', 'Loan Listed', 'En Lista de Cedibles')}</span>
              </label>

              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={affordableOnly}
                  onChange={e => setAffordableOnly(e.target.checked)}
                  className="rounded text-emerald-500 focus:ring-0"
                />
                <span className="text-emerald-300 font-semibold">{tx('クラブ移籍予算内', 'Within Transfer Budget', 'Dentro del Presupuesto')}</span>
              </label>

              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={affordableWageOnly}
                  onChange={e => setAffordableWageOnly(e.target.checked)}
                  className="rounded text-emerald-500 focus:ring-0"
                />
                <span className="text-emerald-300 font-semibold">{tx('給与予算内', 'Within Wage Budget', 'Dentro del Límite Salarial')}</span>
              </label>

              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={negotiationReadyOnly}
                  onChange={e => setNegotiationReadyOnly(e.target.checked)}
                  className="rounded text-emerald-500 focus:ring-0"
                />
                <span className="text-slate-300 font-semibold">{tx('即交渉可能 (冷却期間外)', 'Available Now (No Cooldown)', 'Disponibles Ahora')}</span>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Players List & Visual Inspector Master-Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Compact Target List */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl">
          <div className="text-xs text-slate-400 mb-3 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-white font-mono text-sm tabular-nums">
                {tx(`検索該当: ${allTargetPlayers.length} 名`, `Matches: ${allTargetPlayers.length}`, `Resultados: ${allTargetPlayers.length}`)}
              </span>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {tx(`(表示中: ${Math.min(allTargetPlayers.length, displayLimit)} 名)`, `(Showing ${Math.min(allTargetPlayers.length, displayLimit)})`, `(Mostrando ${Math.min(allTargetPlayers.length, displayLimit)})`)}
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              {tx('行クリックで右パネルに詳細分析を表示', 'Click row to inspect radar & fit', 'Clic para ver radar y aptitud')}
            </span>
          </div>

          {allTargetPlayers.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs">
              <div className="text-base mb-1">{tx('該当する選手が見つかりませんでした', 'No matching players found', 'No se encontraron jugadores')}</div>
              <p>{tx('フィルター条件を緩めるか、「リセット」を押して検索条件を初期化してください。', 'Relax your filter criteria or click Reset to clear filters.', 'Ajusta los filtros o pulsa Restablecer para ver más jugadores.')}</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {allTargetPlayers.slice(0, displayLimit).map(p => {
                const club = state.clubs[p.clubId];
                const potentialVal = p.potential ?? (p.ovr + (p.age <= 21 ? 6 : p.age <= 26 ? 3 : 0));
                const isShortlisted = shortlistSet.has(p.id);
                const existingNeg = state.negotiations?.[p.id];
                const cooldownDays = getCooldownDays(p.id);
                const isActiveNeg = existingNeg && ['club_negotiating', 'club_agreed', 'player_negotiating'].includes(existingNeg.status);
                const isTermsAgreed = existingNeg?.status === 'terms_agreed';
                const isInspected = inspectedPlayer?.id === p.id;

                return (
                  <div
                    key={p.id}
                    onClick={() => setInspectedPlayerId(p.id)}
                    className={`py-3 px-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl transition-colors cursor-pointer ${
                      isInspected
                        ? 'bg-blue-600/15 ring-1 ring-inset ring-blue-500/50'
                        : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    {/* Left: Extra-Large OVR + Kit Avatar + Core Info */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div
                        className="w-11 text-center shrink-0 border-r border-white/[0.08] pr-2.5"
                        title={`OVR ${p.ovr} / POT ${potentialVal}`}
                      >
                        <div className="text-3xl font-black text-white font-num leading-none tracking-tight">
                          {p.ovr}
                        </div>
                        <div className="text-[9px] text-slate-500 font-mono leading-none mt-0.5">
                          POT {potentialVal}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPlayer(p);
                        }}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full shrink-0 cursor-pointer hover:scale-105 transition-transform focus:outline-none focus:ring-2 focus:ring-blue-400"
                        title={tx(`${localizePlayer(p.name)}の詳細を開く`, `Inspect ${localizePlayer(p.name)}`, `Ver ${localizePlayer(p.name)}`)}
                        aria-label={tx(`${localizePlayer(p.name)}の詳細を開く`, `Inspect ${localizePlayer(p.name)}`, `Ver ${localizePlayer(p.name)}`)}
                      >
                        <AbstractPlayerAvatar
                          position={p.position}
                          shirtNumber={p.shirtNumber}
                          primaryColor={club?.primaryColor}
                          size="sm"
                          isSelected={isInspected}
                        />
                      </button>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectPlayer(p);
                            }}
                            className="font-bold text-sm text-white hover:text-blue-300 transition-colors text-left cursor-pointer truncate"
                          >
                            {localizePlayer(p.name)}
                          </button>
                          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                            <span className="text-blue-400 font-bold">{p.position}</span> · {tx(`${p.age}歳`, `${p.age}y`, `${p.age}a`)}
                          </span>
                          {p.transferListed && (
                            <span className="text-[10px] text-amber-300 font-semibold">{tx('移籍リスト', 'Listed', 'Transf.')}</span>
                          )}
                          {p.loanListed && (
                            <span className="text-[10px] text-blue-300 font-semibold">{tx('レンタル可', 'Loan', 'Cesión')}</span>
                          )}
                          {(p.clubId === 'free_agent' || !p.clubId) && (
                            <span className="text-[10px] text-amber-300 font-bold">{tx('無所属', 'FREE', 'LIBRE')}</span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 flex-wrap">
                          <div className="w-24 sm:w-28 shrink-0">
                            <OvrPotBar ovr={p.ovr} potential={potentialVal} compact />
                          </div>
                          <span className="text-[11px] text-slate-400 truncate">
                            {p.clubId === 'free_agent' || !p.clubId ? tx('フリー', 'Free Agent', 'Libre') : tr(club?.shortName || club?.name || '')}
                          </span>
                          {p.rareSkills && p.rareSkills.length > 0 && (
                            <span className="text-[10px] font-semibold text-slate-200 truncate max-w-[180px]">
                              {p.rareSkills.map(rs => tr(getSkillDefinition(rs.id)?.name || rs.id)).join(' · ')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Valuation, Shortlist Star & Make Bid Button */}
                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <div className="text-right tabular-nums mr-1">
                        <div className={`text-sm sm:text-base font-bold font-mono ${p.marketValue > (userClub?.transferBudget ?? Infinity) ? 'text-red-400' : 'text-white'}`}>
                          €{(p.marketValue / 1000000).toFixed(1)}M
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {formatWeeklyWageShort(p.wage)}/w · {tx(`${p.contractYears}y`, `${p.contractYears}y`, `${p.contractYears}a`)}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleShortlist(p.id);
                        }}
                        title={isShortlisted ? tx('お気に入りリストから解除', 'Remove from shortlist', 'Quitar de favoritos') : tx('お気に入りリストに追加', 'Add to shortlist', 'Añadir a favoritos')}
                        aria-label={isShortlisted ? tx('お気に入り解除', 'Remove shortlist', 'Quitar favorito') : tx('お気に入り登録', 'Add shortlist', 'Añadir favorito')}
                        className={`min-h-[40px] min-w-[40px] px-2 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                          isShortlisted
                            ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                            : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-amber-300'
                        }`}
                      >
                        <Star className={`w-4 h-4 ${isShortlisted ? 'fill-amber-300' : ''}`} />
                      </button>

                      {cooldownDays > 0 ? (
                        <button
                          type="button"
                          disabled
                          className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-800 text-slate-500 text-xs font-bold cursor-not-allowed opacity-60 whitespace-nowrap font-mono tabular-nums"
                        >
                          {tx(`残${cooldownDays}日`, `${cooldownDays}d`, `${cooldownDays}d`)}
                        </button>
                      ) : isTermsAgreed ? (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); startNegotiation(p); }}
                          className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold transition-all bg-emerald-400 hover:bg-emerald-300 text-slate-950 whitespace-nowrap cursor-pointer"
                        >
                          {tx('契約確定', 'Finalize', 'Cerrar')}
                        </button>
                      ) : isActiveNeg ? (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); startNegotiation(p); }}
                          className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold transition-all bg-blue-600 hover:bg-blue-500 text-white whitespace-nowrap cursor-pointer"
                        >
                          {tx('交渉再開', 'Resume', 'Reanudar')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); startNegotiation(p); }}
                          className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                            p.clubId === 'free_agent' || !p.clubId
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          }`}
                        >
                          {p.clubId === 'free_agent' || !p.clubId
                            ? tx('フリー交渉', 'Free Bid', 'Fichar Libre')
                            : tx('交渉開始', 'Offer', 'Ofertar')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Load more button if results exceed displayLimit */}
          {allTargetPlayers.length > displayLimit && (
            <div className="pt-4 text-center border-t border-slate-800/80 mt-4">
              <button
                type="button"
                onClick={() => setDisplayLimit(prev => prev + 60)}
                className="min-h-[40px] px-6 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all border border-slate-700 cursor-pointer"
              >
                {tx(
                  `さらに60名を表示する (残り ${allTargetPlayers.length - displayLimit} 名)`,
                  `Show 60 More (${allTargetPlayers.length - displayLimit} left)`,
                  `Mostrar 60 más (${allTargetPlayers.length - displayLimit} restantes)`
                )}
              </button>
            </div>
          )}
        </div>

        {/* Right: Sticky Target Visual Inspector */}
        {inspectedPlayer && (() => {
          const club = state.clubs[inspectedPlayer.clubId];
          const potVal = inspectedPlayer.potential ?? (inspectedPlayer.ovr + (inspectedPlayer.age <= 21 ? 6 : inspectedPlayer.age <= 26 ? 3 : 0));
          const isShortlisted = shortlistSet.has(inspectedPlayer.id);
          const interest = calculatePlayerInterestInUserClub(
            inspectedPlayer,
            userClub,
            state.manager,
            Boolean(inspectedPlayer.userDeclaredInterest || state.declaredInterestPlayerIds?.includes(inspectedPlayer.id)),
            { standings: state.standings, tournaments: state.tournaments, clubs: state.clubs, currentDate: state.currentDate }
          );
          const radarAxes = buildPlayerRadarAxes(inspectedPlayer, true);
          const cooldownDays = getCooldownDays(inspectedPlayer.id);
          const keyStats = inspectedPlayer.position === 'GK' && inspectedPlayer.gkAttributes
            ? [
                { label: 'SAV', val: inspectedPlayer.gkAttributes.gkSaving },
                { label: 'REF', val: inspectedPlayer.gkAttributes.gkReflexes },
                { label: 'POS', val: inspectedPlayer.gkAttributes.gkPositioning },
                { label: 'HAN', val: inspectedPlayer.gkAttributes.gkHandling },
                { label: 'PAS', val: inspectedPlayer.gkAttributes.shortPassing },
                { label: 'PHY', val: inspectedPlayer.gkAttributes.physical }
              ]
            : [
                { label: 'PAC', val: inspectedPlayer.pace },
                { label: 'SHO', val: inspectedPlayer.shooting },
                { label: 'PAS', val: inspectedPlayer.passing },
                { label: 'DRI', val: inspectedPlayer.dribbling },
                { label: 'DEF', val: inspectedPlayer.defending },
                { label: 'PHY', val: inspectedPlayer.physical }
              ];

          return (
            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl space-y-4 lg:sticky lg:top-20">
              {/* Target Identity Header */}
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectPlayer(inspectedPlayer)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full shrink-0 cursor-pointer hover:scale-105 transition-transform focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    title={tx(`${localizePlayer(inspectedPlayer.name)}の詳細を開く`, `Inspect ${localizePlayer(inspectedPlayer.name)}`, `Ver ${localizePlayer(inspectedPlayer.name)}`)}
                    aria-label={tx(`${localizePlayer(inspectedPlayer.name)}の詳細を開く`, `Inspect ${localizePlayer(inspectedPlayer.name)}`, `Ver ${localizePlayer(inspectedPlayer.name)}`)}
                  >
                    <AbstractPlayerAvatar
                      position={inspectedPlayer.position}
                      shirtNumber={inspectedPlayer.shirtNumber}
                      primaryColor={club?.primaryColor}
                      size="lg"
                    />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                      <span className="font-bold text-emerald-400">{inspectedPlayer.position}</span>
                      <span>·</span>
                      <span>{tx(`${inspectedPlayer.age}歳`, `Age ${inspectedPlayer.age}`, `${inspectedPlayer.age}a`)}</span>
                      <span>·</span>
                      <span className="truncate">{localizeNat(inspectedPlayer.nationality)}</span>
                    </div>
                    <h3 className="text-base font-extrabold text-white truncate mt-0.5">{localizePlayer(inspectedPlayer.name)}</h3>
                    <div className="text-[11px] text-slate-300 truncate">
                      {inspectedPlayer.clubId === 'free_agent' || !inspectedPlayer.clubId ? tx('フリーエージェント', 'Free Agent', 'Agente Libre') : tr(club?.name || tx('無所属', 'Free Agent', 'Libre'))}
                      {' · '}
                      <span className="text-slate-400">{localizeStyle(inspectedPlayer.playstyle)}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="text-xl font-black text-white leading-none">{inspectedPlayer.ovr}</div>
                  <div className="text-[10px] text-sky-400 font-bold mt-1">POT {potVal}</div>
                </div>
              </div>

              {/* Financial & Contract Strip */}
              <div className="grid grid-cols-3 gap-2 text-center bg-slate-950/70 border border-slate-800/80 rounded-2xl p-2.5 font-mono tabular-nums">
                <div>
                  <span className="text-[10px] text-slate-500 block">{tx('市場価値', 'Value', 'Valor')}</span>
                  <span className="text-xs sm:text-sm font-black text-emerald-400">€{(inspectedPlayer.marketValue / 1000000).toFixed(1)}M</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">{tx('週給', 'Wage', 'Salario')}</span>
                  <span className="text-xs sm:text-sm font-bold text-white">{formatWeeklyWageShort(inspectedPlayer.wage)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">{tx('契約残', 'Contract', 'Contrato')}</span>
                  <span className="text-xs sm:text-sm font-bold text-sky-300">{tx(`${inspectedPlayer.contractYears}年`, `${inspectedPlayer.contractYears}y`, `${inspectedPlayer.contractYears}a`)}</span>
                </div>
              </div>

              {/* Interest Gauge */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">{tx('初期関心度（交渉前）', 'Initial Interest', 'Interés Inicial')}</span>
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">
                    {tr(interest.level)} · {interest.score}/100 ({tx(`交渉前推定 ${interest.acquisitionProbability}%`, `Base ${interest.acquisitionProbability}%`, `Base ${interest.acquisitionProbability}%`)})
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                    style={{ width: `${Math.max(8, Math.min(100, interest.score))}%` }}
                  />
                </div>
              </div>

              {/* 6-Axis Radar + Key Attribute Bars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center bg-slate-950/70 border border-slate-800/80 rounded-2xl p-3">
                <div className="flex justify-center">
                  <AbilityRadarChart axes={radarAxes} size={172} />
                </div>
                <div className="space-y-2">
                  {keyStats.map(s => (
                    <StatBar key={s.label} label={s.label} value={s.val} />
                  ))}
                </div>
              </div>

              {/* Playable Positions Map */}
              <PlayablePositionsMap player={inspectedPlayer} compact />

              {/* Rare Skills (Overseas Elite Traits) */}
              {inspectedPlayer.rareSkills && inspectedPlayer.rareSkills.length > 0 && (
                <div className="bg-amber-950/20 border border-amber-500/30 rounded-2xl p-3 space-y-1.5">
                  <div className="text-[10px] font-bold text-amber-300 uppercase tracking-wider">
                    ★ {tx('希少レアスキル', 'Rare Traits', 'Rasgos Raros')}
                  </div>
                  <div className="space-y-1">
                    {inspectedPlayer.rareSkills.map(rs => {
                      const def = getSkillDefinition(rs.id);
                      return (
                        <div key={rs.id} className="text-[11px] flex items-center justify-between gap-2 text-amber-100">
                          <span className="font-bold truncate">★ {def?.name ? tr(def.name) : rs.id}</span>
                          <span className="text-[10px] text-amber-300 font-mono shrink-0">{tr(rs.tier)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quick Inspector Actions */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onSelectPlayer(inspectedPlayer)}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {tx('詳細プロフィール', 'Full Profile', 'Ficha Completa')}
                </button>
                <button
                  type="button"
                  onClick={() => toggleShortlist(inspectedPlayer.id)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap ${
                    isShortlisted
                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-amber-300'
                  }`}
                >
                  {isShortlisted ? '★' : '☆'}
                </button>
                <button
                  type="button"
                  disabled={cooldownDays > 0}
                  onClick={() => startNegotiation(inspectedPlayer)}
                  className={`flex-1 min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap ${
                    cooldownDays > 0
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer shadow-md shadow-emerald-500/20'
                  }`}
                >
                  {cooldownDays > 0
                    ? tx(`冷却中 (${cooldownDays}日)`, `Cooldown (${cooldownDays}d)`, `Espera (${cooldownDays}d)`)
                    : tx('獲得交渉を開始', 'Make Offer', 'Hacer Oferta')}
                </button>
              </div>
            </div>
          );
        })()}
      </div>
      </>
      )}

      {/* FAVORITES SHORTLIST TAB */}
      {marketViewTab === 'shortlist' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-white">
                {tx(`お気に入りリスト (${shortlistPlayers.length}名)`, `Shortlist (${shortlistPlayers.length})`, `Lista de Favoritos (${shortlistPlayers.length})`)}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {tx(
                  '登録中の注目選手は他クラブも動向を注視しており、移籍期間中は競合オファーや横取りオファーが発生する場合があります。',
                  'Rival clubs also monitor shortlisted targets—competing bids or hijacks may happen during transfer windows.',
                  'Otros clubes también siguen a estos jugadores; pueden surgir ofertas rivales o robos durante el mercado.'
                )}
              </p>
            </div>
          </div>

          {shortlistPlayers.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs space-y-2">
              <p className="text-sm font-bold text-slate-300">
                {tx('お気に入りリストに選手が登録されていません', 'No players in your shortlist', 'No hay jugadores en tu lista de favoritos')}
              </p>
              <p>
                {tx(
                  '移籍市場の選手行や選手詳細画面の「☆」ボタンから候補選手を登録できます。',
                  'Use the "☆" button in the transfer market or player profile to add targets.',
                  'Usa el botón "☆" en el mercado o en la ficha del jugador para añadir objetivos.'
                )}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {shortlistPlayers.map(p => {
                const club = state.clubs[p.clubId];
                const neg = state.negotiations?.[p.id];
                const interest = calculatePlayerInterestInUserClub(
                  p,
                  userClub,
                  state.manager,
                  Boolean(p.userDeclaredInterest || state.declaredInterestPlayerIds?.includes(p.id)),
                  { standings: state.standings, tournaments: state.tournaments, clubs: state.clubs, currentDate: state.currentDate }
                );
                const askVal = club && club.id !== 'free_agent' ? calculatePlayerValuation(p, club, userClub?.id) : 0;
                const competingCount = neg?.competingOffers?.length || 0;
                const cooldownDays = getCooldownDays(p.id);

                return (
                  <div key={p.id} className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-2 hover:bg-slate-800/30 rounded-xl">
                    <div onClick={() => onSelectPlayer(p)} className="flex items-start gap-3 cursor-pointer min-w-0 flex-1">
                      <div className="w-11 h-11 rounded-xl bg-slate-800 border border-slate-700 flex flex-col items-center justify-center font-mono shrink-0 tabular-nums">
                        <span className="text-sm font-black text-white">{p.ovr}</span>
                        <span className="text-[9px] text-cyan-400">P{p.potential ?? p.ovr}</span>
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-white hover:text-emerald-300">{localizePlayer(p.name)}</span>
                          <span className="text-xs font-mono font-bold text-blue-300">{p.position}</span>
                          <span className="text-xs text-slate-400 tabular-nums">
                            {tx(`${p.age}歳`, `${p.age} yrs`, `${p.age} años`)} · {club?.name ? tr(club.name) : tx('フリー', 'Free Agent', 'Agente Libre')}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {tx('初期関心度:', 'Initial Interest:', 'Interés Inicial:')}{' '}
                          <strong className="text-slate-200">{tr(interest.level)} ({interest.score}/100)</strong>
                          {' · '}
                          {tx('交渉前推定', 'Base Prob.', 'Prob. Base')}{' '}
                          <strong className="text-emerald-400">{interest.acquisitionProbability}%</strong>
                          {' · '}
                          {tx('市場価値', 'Value', 'Valor')} €{(p.marketValue / 1000000).toFixed(1)}M
                          {askVal > 0 && ` · ${tx('予想要求額', 'Est. Asking', 'Precio Est.')} €${(askVal / 1000000).toFixed(1)}M`}
                        </div>
                        {competingCount > 0 && (
                          <div className="text-[11px] text-amber-300 font-semibold">
                            {tx(`競合オファーあり (${competingCount}クラブ):`, `Competing Offers (${competingCount} clubs):`, `Ofertas Rivales (${competingCount} clubes):`)}{' '}
                            {neg!.competingOffers!.map(o => `${o.clubName}(€${(o.offeredFee / 1000000).toFixed(1)}M)`).join(' · ')}
                          </div>
                        )}
                        {neg?.outcomeReason && (
                          <div className="text-[11px] text-slate-300">{tr(neg.outcomeReason)}</div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {cooldownDays > 0 ? (
                        <button
                          type="button"
                          disabled
                          className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 text-slate-500 text-xs font-bold cursor-not-allowed whitespace-nowrap"
                        >
                          {tx(`冷却中 (残${cooldownDays}日)`, `Cooldown (${cooldownDays}d left)`, `Espera (${cooldownDays}d)`)}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startNegotiation(p)}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          {neg?.status === 'terms_agreed'
                            ? tx('契約確定へ進む', 'Finalize Contract', 'Cerrar Contrato')
                            : neg && ['club_negotiating', 'club_agreed', 'player_negotiating'].includes(neg.status)
                            ? tx('交渉を再開', 'Resume Talks', 'Reanudar Negociación')
                            : tx('獲得交渉を開始', 'Start Talks', 'Iniciar Negociación')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleShortlist(p.id)}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        {tx('★ お気に入り解除', '★ Remove', '★ Quitar')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PERSISTENT NEGOTIATION LIST TAB */}
      {marketViewTab === 'negotiations' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-white">
                {tx(`交渉リスト (${negotiationsList.length}件)`, `Negotiations (${negotiationsList.length})`, `Negociaciones (${negotiationsList.length})`)}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {tx(
                  '進行中の交渉は日付を進めても維持され、条件改善・最終契約確定・取り下げ・再交渉をここから操作できます。',
                  'Active negotiations persist as days advance. Improve terms, finalize deals, withdraw, or reopen talks here.',
                  'Las negociaciones activas se mantienen al avanzar los días. Mejora ofertas, cierra fichajes o retira propuestas aquí.'
                )}
              </p>
            </div>
          </div>

          {negotiationsList.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs space-y-2">
              <p className="text-sm font-bold text-slate-300">
                {tx('現在進行中または履歴の交渉はありません', 'No ongoing or recorded negotiations', 'No hay negociaciones activas ni registradas')}
              </p>
              <p>
                {tx(
                  '移籍市場またはお気に入りリストから「獲得交渉を開始」を押すと、ここに交渉が保存されます。',
                  'Click "Start Talks" from the market or your shortlist to track negotiations here.',
                  'Pulsa "Iniciar Negociación" en el mercado o favoritos para seguir las conversaciones aquí.'
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {negotiationsList.map(neg => {
                const player = state.players[neg.playerId];
                if (!player) return null;
                const currentClub = state.clubs[player.clubId];
                const interest = calculatePlayerInterestInUserClub(
                  player,
                  userClub,
                  state.manager,
                  Boolean(player.userDeclaredInterest || state.declaredInterestPlayerIds?.includes(player.id)),
                  {
                    standings: state.standings,
                    tournaments: state.tournaments,
                    clubs: state.clubs,
                    offeredWage: neg.wageOffered,
                    offeredRole: neg.squadRoleOffered,
                    offeredYears: neg.contractYearsOffered,
                    currentDate: state.currentDate
                  }
                );
                const cooldownDays = getCooldownDays(player.id);
                const statusLabel =
                  neg.status === 'terms_agreed'
                    ? tx('個人条件合意済（最終確定待ち）', 'Personal Terms Agreed (Pending Sign-off)', 'Condiciones Acordadas (Pendiente de Firma)')
                    : neg.status === 'player_negotiating'
                    ? tx('個人条件交渉中', 'Negotiating Personal Terms', 'Negociando Condiciones Personales')
                    : neg.status === 'club_agreed'
                    ? tx('クラブ間合意済', 'Club Fee Agreed', 'Acuerdo entre Clubes')
                    : neg.status === 'club_negotiating'
                    ? tx('クラブ間交渉中', 'Club-to-Club Talks', 'Negociación entre Clubes')
                    : neg.status === 'hijacked'
                    ? tx(
                        `横取り移籍により不成立 (${neg.hijackedByClubName || '競合クラブ'})`,
                        `Hijacked by Rival (${neg.hijackedByClubName || 'Rival Club'})`,
                        `Robado por Rival (${neg.hijackedByClubName || 'Club Rival'})`
                      )
                    : neg.status === 'collapsed'
                    ? tx('交渉破談', 'Talks Collapsed', 'Negociación Rota')
                    : tx('契約完了', 'Completed', 'Completado');

                const statusTextColor =
                  neg.status === 'terms_agreed' || neg.status === 'completed'
                    ? 'text-emerald-400'
                    : neg.status === 'hijacked' || neg.status === 'collapsed'
                    ? 'text-rose-400'
                    : 'text-blue-400';

                const isOngoing = ['club_negotiating', 'club_agreed', 'player_negotiating', 'terms_agreed'].includes(neg.status);

                return (
                  <div key={neg.id} className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                      <div onClick={() => onSelectPlayer(player)} className="cursor-pointer min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-white hover:text-emerald-300">{localizePlayer(player.name)}</span>
                          <span className="text-xs font-mono text-blue-300 font-bold">{player.position} · OVR {player.ovr}</span>
                          <span className={`text-xs font-bold ${statusTextColor}`}>{statusLabel}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          {tx('現所属:', 'Current Club:', 'Club actual:')} {currentClub?.name ? tr(currentClub.name) : tx('フリー', 'Free Agent', 'Agente Libre')}
                          {' · '}
                          {tx('初期関心度:', 'Initial Interest:', 'Interés Inicial:')} {tr(neg.interestTier || interest.level)} ({interest.score}/100)
                          {' · '}
                          {tx('交渉成立確率（提示条件反映）:', 'Success Prob. (Offer):', 'Prob. Éxito (Oferta):')}{' '}
                          <strong className="text-slate-200">{neg.acquisitionProbability ?? interest.acquisitionProbability}%</strong>
                          {neg.negotiationDeadline && ` · ${tx('交渉期限:', 'Deadline:', 'Límite:')} ${neg.negotiationDeadline}`}
                        </div>
                      </div>

                      <div className="text-xs font-mono text-slate-300 tabular-nums shrink-0">
                        {tx('提示:', 'Offer:', 'Oferta:')} €{(neg.currentBidFee / 1000000).toFixed(1)}M · {tx('週給', 'Wage', 'Salario')} {formatWeeklyWageShort(neg.wageOffered)} · {tx(`${neg.contractYearsOffered}年`, `${neg.contractYearsOffered}y`, `${neg.contractYearsOffered}a`)} · {tr(neg.squadRoleOffered)}
                      </div>
                    </div>

                    {neg.competingOffers && neg.competingOffers.length > 0 && (
                      <div className="bg-amber-950/30 border border-amber-500/30 rounded-xl p-2.5 text-[11px] text-amber-200 space-y-1 tabular-nums">
                        <div className="font-bold">
                          {tx('競合クラブからの獲得オファー（お気に入り競合）:', 'Competing Rival Club Offers:', 'Ofertas de Clubes Rivales:')}
                        </div>
                        {neg.competingOffers.map(co => (
                          <div key={co.id}>
                            {co.clubName} ({co.clubTier}) — {tx('移籍金', 'Fee', 'Traspaso')} €{(co.offeredFee / 1000000).toFixed(1)}M · {tx('週給', 'Wage', 'Salario')} {formatWeeklyWageShort(co.wageOffered)} · {tr(co.squadRoleOffered)}
                          </div>
                        ))}
                      </div>
                    )}

                    {neg.outcomeReason && (
                      <div className="text-xs text-slate-300 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2">
                        {tx('結果理由:', 'Details:', 'Detalles:')} {tr(neg.outcomeReason)}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {neg.status === 'terms_agreed' && (
                        <button
                          type="button"
                          onClick={() => handleFinalizeNegotiation(player.id, neg.joinTiming)}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          {tx('契約を最終確定する', 'Finalize Contract', 'Confirmar Contrato')}
                        </button>
                      )}

                      {isOngoing && (
                        <button
                          type="button"
                          onClick={() => startNegotiation(player)}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          {neg.status === 'terms_agreed'
                            ? tx('条件を確認・変更', 'Review / Edit Terms', 'Revisar / Editar')
                            : tx('交渉を開く / 条件改善', 'Open / Improve Offer', 'Abrir / Mejorar Oferta')}
                        </button>
                      )}

                      {neg.status === 'collapsed' && (
                        cooldownDays > 0 ? (
                          <span className="text-xs text-amber-400 font-mono tabular-nums px-2">
                            {tx(`あと ${cooldownDays} 日で再交渉可`, `Re-negotiate in ${cooldownDays}d`, `Reabrir en ${cooldownDays}d`)}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startNegotiation(player)}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                          >
                            {tx('再交渉を試みる', 'Retry Talks', 'Reintentar Negociación')}
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        onClick={() => handleWithdrawNegotiation(player.id)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        {isOngoing ? tx('交渉取り下げ', 'Withdraw Offer', 'Retirar Oferta') : tx('履歴から削除', 'Remove Entry', 'Eliminar Registro')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2-STAGE TRANSFER NEGOTIATION MODAL (Smartphone Messaging Chat UI) */}
      {activeNegotiation && targetPlayerInNeg && sellerClubInNeg && activeNegotiation.playerId === targetPlayerInNeg.id && (
        <div key={activeNegotiation.playerId} className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md">
          <div className="flex min-h-full items-start justify-center p-2 sm:p-6">
            <div className="w-full max-w-2xl bg-slate-900 border-2 border-slate-700/80 rounded-[28px] shadow-2xl my-3 sm:my-6 text-left overflow-hidden">
            
            {/* Smartphone Messenger Header */}
            <div className="bg-slate-950/95 px-4 sm:px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center font-black text-xs text-white shrink-0 border border-white/15 shadow-md"
                  style={{
                    backgroundColor:
                      activeNegotiation.status === 'player_negotiating'
                        ? '#10b981'
                        : sellerClubInNeg.primaryColor || '#334155'
                  }}
                >
                  {activeNegotiation.status === 'player_negotiating'
                    ? targetPlayerInNeg.position
                    : sellerClubInNeg.shortName?.slice(0, 3) || 'CLB'}
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-emerald-400 uppercase tracking-wider font-bold font-mono block">
                    {activeNegotiation.sellerClubId === 'free_agent' || (activeNegotiation.status === 'player_negotiating' && activeNegotiation.currentBidFee === 0)
                      ? tx('フリー獲得ダイレクトチャット（移籍金 €0）', 'FREE AGENT DIRECT CHAT (€0 FEE)', 'CHAT DIRECTO AGENTE LIBRE (€0)')
                      : (activeNegotiation.status === 'club_negotiating'
                        ? tx(`STAGE 1 · ${sellerClubInNeg.name} 交渉チャット`, `STAGE 1 · ${sellerClubInNeg.name} TALKS`, `FASE 1 · NEGOCIACIÓN ${sellerClubInNeg.name}`)
                        : activeNegotiation.status === 'player_negotiating'
                        ? tx(`STAGE 2 · ${targetPlayerInNeg.name} 代理人チャット`, `STAGE 2 · ${targetPlayerInNeg.name} AGENT CHAT`, `FASE 2 · AGENTE DE ${targetPlayerInNeg.name}`)
                        : 'TRANSFER CHAT')}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-white truncate">
                    {targetPlayerInNeg.name} ({targetPlayerInNeg.position}, {tx(`${targetPlayerInNeg.age}歳`, `${targetPlayerInNeg.age}y`, `${targetPlayerInNeg.age}a`)} · OVR {targetPlayerInNeg.ovr})
                  </h3>
                  <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                    {tx('現所属:', 'Current Club:', 'Club:')} {sellerClubInNeg.name} · {tx('市場価値', 'Value', 'Valor')} €{(targetPlayerInNeg.marketValue / 1000000).toFixed(1)}M
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveNegotiation(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                aria-label={tx('交渉モーダルを閉じる', 'Close negotiation modal', 'Cerrar ventana de negociación')}
              >
                ✕
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              {/* Current Transfer Budget Bar */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  {tx('自クラブ利用可能 移籍予算 / 空き週給', 'Available Transfer / Wage Budget', 'Presupuesto Fichajes / Salarios')}
                </span>
                <span className="font-mono font-bold text-emerald-400 text-xs sm:text-sm tabular-nums">
                  €{((userClub?.transferBudget || 0) / 1000000).toFixed(1)}M · {tx('週給枠', 'Wage', 'Salario')} €{Math.max(0, Math.round(((userClub?.wageBudget || 0) - (userClub ? computeClubExactWageSpend(userClub.id, state.players) : 0)) / 1000))}k
                </span>
              </div>

              {/* Budget Error Banner */}
              {budgetError && (
                <div className="bg-red-950/40 border border-red-500/50 rounded-2xl p-3 text-xs text-red-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{budgetError}</span>
                </div>
              )}

              {/* STAGE 1: CLUB NEGOTIATION */}
              {activeNegotiation.status === 'club_negotiating' && (
                <div className="space-y-4">
                  {/* Contract Type Selector */}
                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-300 font-semibold block">
                      {tx('移籍・レンタル契約形式', 'Transfer / Loan Structure', 'Tipo de Operación')}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => { setNegotiationType('permanent'); setBidFee(targetPlayerInNeg.marketValue); }}
                        className={`min-h-[44px] py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          negotiationType === 'permanent' ? 'bg-emerald-500 text-slate-950 shadow' : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        {tx('完全移籍', 'Permanent', 'Traspaso')}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setNegotiationType('loan'); setBidFee(Math.round(targetPlayerInNeg.marketValue * 0.12)); }}
                        className={`min-h-[44px] py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          negotiationType === 'loan' ? 'bg-emerald-500 text-slate-950 shadow' : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        {tx('期限付き移籍', 'Loan', 'Cesión')}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setNegotiationType('buy_option'); setBidFee(Math.round(targetPlayerInNeg.marketValue * 0.15)); }}
                        className={`min-h-[44px] py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          negotiationType === 'buy_option' ? 'bg-emerald-500 text-slate-950 shadow' : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        {tx('買取OP付き', 'Loan + Option', 'Cesión + Opción')}
                      </button>
                      <button
                        type="button"
                        disabled={targetPlayerInNeg.age > 22}
                        onClick={() => { setNegotiationType('dev_loan'); setBidFee(Math.round(targetPlayerInNeg.marketValue * 0.08)); }}
                        className={`min-h-[44px] py-2 px-2.5 rounded-xl text-xs font-bold transition-all ${
                          negotiationType === 'dev_loan' 
                            ? 'bg-emerald-500 text-slate-950 shadow cursor-pointer' 
                            : targetPlayerInNeg.age > 22 
                            ? 'bg-slate-900/40 text-slate-600 border border-slate-800 cursor-not-allowed'
                            : 'bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer'
                        }`}
                      >
                        {tx('育成型レンタル', 'Dev. Loan', 'Cesión Formativa')}
                      </button>
                    </div>
                  </div>

                  {negotiationType === 'buy_option' && (
                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
                      <label className="text-xs text-slate-300 block">
                        {tx('付帯 買取オプション設定額 (€)', 'Optional Buyout Clause (€)', 'Opción de Compra (€)')}
                      </label>
                      <input
                        type="number"
                        step={1000000}
                        value={buyOptionFee}
                        onChange={e => setBuyOptionFee(Number(e.target.value))}
                        className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-white tabular-nums"
                      />
                    </div>
                  )}

                  {/* Smartphone Chat Bubbles for Club Negotiation */}
                  <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 max-h-56 overflow-y-auto space-y-3">
                    {activeNegotiation.clubMessages.map((msg, i) => {
                      const isUser = msg.sender === 'user';
                      return (
                        <div key={i} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-sm ${
                              isUser
                                ? 'rounded-tr-sm fm-neg-bubble-user bg-emerald-600/25 border border-emerald-500/40 text-emerald-100'
                                : 'rounded-tl-sm bg-slate-900 border border-slate-800 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3 mb-1">
                              <span className={`text-[10px] font-bold ${isUser ? 'text-emerald-300' : 'text-blue-400'}`}>
                                {isUser
                                  ? tx('あなた（監督）', 'You (Manager)', 'Tú (Entrenador)')
                                  : tx(`${sellerClubInNeg.shortName || sellerClubInNeg.name} 強化担当`, `${sellerClubInNeg.shortName || sellerClubInNeg.name} Sporting Dir.`, `${sellerClubInNeg.shortName || sellerClubInNeg.name} Dir. Dep.`)}
                              </span>
                              <span className="text-[9px] text-slate-500 font-mono">{msg.date}</span>
                            </div>
                            <p>{tr(msg.text)}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="bg-slate-800/60 rounded-2xl p-4 border border-slate-700/80 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-300">
                        {tx('提示移籍金 (オファー額)', 'Transfer Fee Offer', 'Oferta de Traspaso')}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 font-mono">{tx('直接数値入力: €', 'Exact: €', 'Exacto: €')}</span>
                        <input
                          type="number"
                          step={500000}
                          min={0}
                          max={500000000}
                          value={bidFee === 0 ? '' : bidFee}
                          placeholder="0"
                          onFocus={e => e.currentTarget.select()}
                          onChange={e => {
                            const cleaned = e.target.value.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '');
                            const parsed = cleaned === '' ? 0 : Math.min(500000000, parseInt(cleaned, 10) || 0);
                            setBidFee(parsed);
                          }}
                          className="w-36 min-h-[40px] bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-2.5 py-1 text-xs font-mono font-bold text-emerald-400 text-right tabular-nums"
                        />
                        <span className="font-mono text-emerald-400 font-bold text-sm tabular-nums">
                          (€{(bidFee / 1000000).toFixed(1)}M)
                        </span>
                      </div>
                    </div>

                    <input
                      type="range"
                      min={Math.floor((targetPlayerInNeg.marketValue * 0.4) / 500000) * 500000}
                      max={Math.ceil((targetPlayerInNeg.marketValue * 2.5) / 500000) * 500000}
                      step={500000}
                      value={bidFee}
                      onChange={e => setBidFee(Number(e.target.value))}
                      className="w-full accent-emerald-500 cursor-pointer"
                    />

                    {bidFee > (userClub?.transferBudget || 0) && (
                      <div className="p-3 bg-rose-950/60 border border-rose-500 rounded-xl text-xs text-rose-300 flex items-center gap-2 font-bold">
                        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>
                          {tx(
                            `移籍予算オーバー警告: 提示額（€${bidFee.toLocaleString()}）がクラブ移籍予算（€${(userClub?.transferBudget || 0).toLocaleString()}）を超過しています。`,
                            `Budget Warning: Offer (€${bidFee.toLocaleString()}) exceeds transfer budget (€${(userClub?.transferBudget || 0).toLocaleString()}).`,
                            `Aviso de presupuesto: La oferta (€${bidFee.toLocaleString()}) supera el presupuesto (€${(userClub?.transferBudget || 0).toLocaleString()}).`
                          )}
                        </span>
                      </div>
                    )}

                    {negotiationType === 'permanent' && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-700/60">
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">
                            {tx('支払方法', 'Installments', 'Plazos')}
                          </label>
                          <select
                            value={installmentsCount}
                            onChange={e => setInstallmentsCount(Number(e.target.value) as 1 | 2 | 3)}
                            className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2.5 text-xs text-slate-200 font-semibold"
                          >
                            <option value={1}>{tx('一括払い', 'Upfront (1x)', 'Al contado')}</option>
                            <option value={2}>{tx('2回分割払い', '2 Installments', '2 Plazos')}</option>
                            <option value={3}>{tx('3回分割払い', '3 Installments', '3 Plazos')}</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">
                            {tx('出場/優勝ボーナス', 'Add-on Bonus', 'Variables')}
                          </label>
                          <select
                            value={performanceBonusFee}
                            onChange={e => setPerformanceBonusFee(Number(e.target.value))}
                            className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2.5 text-xs text-slate-200 font-mono tabular-nums"
                          >
                            <option value={0}>€0</option>
                            <option value={500000}>+€0.5M</option>
                            <option value={1000000}>+€1.0M</option>
                            <option value={2500000}>+€2.5M</option>
                            <option value={5000000}>+€5.0M</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">
                            {tx('次回売却条項', 'Sell-on %', 'Cláusula reventa')}
                          </label>
                          <select
                            value={sellOnPercentage}
                            onChange={e => setSellOnPercentage(Number(e.target.value))}
                            className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-xl px-2.5 text-xs text-slate-200 font-mono tabular-nums"
                          >
                            <option value={0}>0%</option>
                            <option value={10}>10%</option>
                            <option value={15}>15%</option>
                            <option value={20}>20%</option>
                          </select>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
                      <span>
                        {tx('相場目安:', 'Est. Range:', 'Rango est.:')} €{(targetPlayerInNeg.marketValue * 0.4 / 1000000).toFixed(1)}M – €{(targetPlayerInNeg.marketValue * 2 / 1000000).toFixed(1)}M
                      </span>
                      {negotiationType === 'permanent' && (
                        <span className="text-emerald-300">
                          {tx('実質パッケージ評価:', 'Package Value:', 'Valor Paquete:')} €{(evaluateTransferPackageValue(
                            bidFee,
                            targetPlayerInNeg.marketValue,
                            targetPlayerInNeg.age,
                            { installmentsCount, performanceBonusFee, sellOnPercentage }
                          ).effectivePackageValue / 1000000).toFixed(2)}M
                        </span>
                      )}
                      <span>
                        {tx('残忍耐度:', 'Patience:', 'Paciencia:')}{' '}
                        <strong className="text-amber-400">{'★'.repeat(activeNegotiation.clubPatience)} ({activeNegotiation.clubPatience})</strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveNegotiation(null)}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700 cursor-pointer"
                    >
                      {tx('チャットを閉じて戻る', 'Close & Return', 'Cerrar y Volver')}
                    </button>

                    <button
                      type="button"
                      onClick={submitClubBid}
                      disabled={bidFee > (userClub?.transferBudget || 0)}
                      className={`min-h-[44px] px-6 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md ${
                        bidFee > (userClub?.transferBudget || 0)
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20 cursor-pointer'
                      }`}
                    >
                      {bidFee > (userClub?.transferBudget || 0)
                        ? tx('移籍予算不足', 'Insufficient Budget', 'Presupuesto Insuficiente')
                        : tx(`€${(bidFee / 1000000).toFixed(1)}M の条件メッセージを送信`, `Send €${(bidFee / 1000000).toFixed(1)}M Offer`, `Enviar Oferta de €${(bidFee / 1000000).toFixed(1)}M`)}
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 2: PLAYER CONTRACT NEGOTIATION */}
              {activeNegotiation.status === 'player_negotiating' && (
                <div className="space-y-4">
                  <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-2xl p-3 text-xs text-emerald-300 flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      {tx(
                        'クラブ間合意完了！選手本人および代理人と個人条件を直接メッセージ交渉します。',
                        'Club fee agreed! Negotiate personal terms directly with the player and their agent.',
                        '¡Acuerdo entre clubes cerrado! Negocia las condiciones personales con el jugador y su agente.'
                      )}
                    </span>
                  </div>

                  {/* Smartphone Chat Bubbles for Player/Agent Negotiation */}
                  <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 max-h-56 overflow-y-auto space-y-3">
                    {activeNegotiation.playerMessages.map((msg, i) => {
                      const isUser = msg.sender === 'user';
                      return (
                        <div key={i} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-sm ${
                              isUser
                                ? 'rounded-tr-sm bg-emerald-600/25 border border-emerald-500/40 text-emerald-100'
                                : 'rounded-tl-sm bg-slate-900 border border-slate-800 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3 mb-1">
                              <span className={`text-[10px] font-bold ${isUser ? 'text-emerald-300' : 'text-amber-300'}`}>
                                {isUser
                                  ? tx('あなた（監督）', 'You (Manager)', 'Tú (Entrenador)')
                                  : tx(`${targetPlayerInNeg.name} 公認代理人`, `${targetPlayerInNeg.name}'s Agent`, `Agente de ${targetPlayerInNeg.name}`)}
                              </span>
                              <span className="text-[9px] text-slate-500 font-mono">{msg.date}</span>
                            </div>
                            <p>{tr(msg.text)}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Contract Options Inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-slate-800/60 rounded-2xl p-4 border border-slate-700/80">
                    <div>
                      <label className="text-xs text-slate-300 block mb-1">{tx('提示週給 (Weekly Wage)', 'Offered Weekly Wage', 'Salario Semanal Ofertado')}</label>
                      <input
                        type="number"
                        step={500}
                        min={0}
                        max={Math.max(2000000, (targetPlayerInNeg.wage || 10000) * 5)}
                        value={wageOffer === 0 ? '' : wageOffer}
                        placeholder="0"
                        onFocus={e => e.currentTarget.select()}
                        onChange={e => {
                          const maxWage = Math.max(2000000, (targetPlayerInNeg.wage || 10000) * 5);
                          const cleaned = e.target.value.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '');
                          const parsed = cleaned === '' ? 0 : Math.min(maxWage, parseInt(cleaned, 10) || 0);
                          setWageOffer(parsed);
                        }}
                        className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white tabular-nums"
                      />
                      {(() => {
                        const demand = userClub
                          ? calculateTransferWageDemand(
                              targetPlayerInNeg,
                              userClub,
                              activeNegotiation.interestScore ?? 55,
                              squadRole,
                              state.clubs[activeNegotiation.sellerClubId]?.league
                            )
                          : null;
                        return (
                          <div className="mt-1 space-y-0.5 text-[10px] text-slate-400 font-mono tabular-nums">
                            <div>{tx('現在給与:', 'Current Wage:', 'Salario actual:')} €{targetPlayerInNeg.wage.toLocaleString()} {tx('/週', '/wk', '/sem')}</div>
                            {demand && (
                              <div className="text-emerald-300">
                                {tx('希望目安:', 'Expected:', 'Esperado:')} {formatWeeklyWageShort(demand.wageDemand)}/週 ({tx('最低', 'Min')} {formatWeeklyWageShort(demand.minAcceptableWage)})
                                {demand.minRequiredBonus > 0 ? ` · ${tx('最低契約金', 'Min Bonus')} €${(demand.minRequiredBonus / 1000000).toFixed(2)}M` : ''}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <div>
                      <label className="text-xs text-slate-300 block mb-1">
                        {activeNegotiation.isLoan
                          ? tx('レンタル期間 (最大1シーズン制限)', 'Loan Length (Max 1 Season)', 'Duración de Cesión (Máx. 1 Temp.)')
                          : tx('契約期間', 'Contract Length', 'Duración del Contrato')}
                      </label>
                      {activeNegotiation.isLoan ? (
                        <select
                          value={contractYears}
                          onChange={e => setContractYears(Number(e.target.value))}
                          className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option value={0.5}>{tx('半年間 (6ヶ月)', '6 Months', '6 Meses')}</option>
                          <option value={1}>{tx('1年間 (1シーズン)', '1 Year (1 Season)', '1 Año (1 Temporada)')}</option>
                        </select>
                      ) : (
                        <select
                          value={contractYears}
                          onChange={e => setContractYears(Number(e.target.value))}
                          className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option value={1}>{tx('1年間', '1 Year', '1 Año')}</option>
                          <option value={2}>{tx('2年間', '2 Years', '2 Años')}</option>
                          <option value={3}>{tx('3年間 (標準)', '3 Years (Standard)', '3 Años (Estándar)')}</option>
                          <option value={4}>{tx('4年間', '4 Years', '4 Años')}</option>
                          <option value={5}>{tx('5年間 (長期大型契約)', '5 Years (Long-Term)', '5 Años (Largo Plazo)')}</option>
                        </select>
                      )}
                    </div>

                    <div>
                      <label className="text-xs text-slate-300 block mb-1">{tx('チーム内での役割 (Squad Role)', 'Squad Role', 'Rol en la Plantilla')}</label>
                      <select
                        value={squadRole}
                        onChange={e => setSquadRole(e.target.value as any)}
                        className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        <option value="絶対的主力">{tx('絶対的主力 (Key Player)', 'Key Player', 'Jugador Clave')}</option>
                        <option value="重要選手">{tx('重要選手 (Important)', 'Important First-Team', 'Jugador Importante')}</option>
                        <option value="ローテーション">{tx('ローテーション (Rotation)', 'Squad Rotation', 'Rotación')}</option>
                        <option value="控え・バックアップ">{tx('控え・バックアップ (Backup)', 'Backup / Depth', 'Suplente')}</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs text-slate-300 block mb-1">{tx('契約ボーナス (Signing Bonus)', 'Signing Bonus', 'Prima de Fichaje')}</label>
                      <input
                        type="number"
                        step={100000}
                        min={0}
                        max={50000000}
                        value={signingBonus === 0 ? '' : signingBonus}
                        placeholder="0"
                        onFocus={e => e.currentTarget.select()}
                        onChange={e => {
                          const cleaned = e.target.value.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '');
                          const parsed = cleaned === '' ? 0 : Math.min(50000000, parseInt(cleaned, 10) || 0);
                          setSigningBonus(parsed);
                        }}
                        className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white tabular-nums"
                      />
                    </div>

                    {/* Join Timing Selection */}
                    <div className="sm:col-span-2 pt-2 border-t border-slate-700/60">
                      <label className="text-xs text-slate-300 font-bold block mb-1.5 flex items-center justify-between">
                        <span>{tx('加入時期の選択 (Join Timing)', 'Join Timing', 'Fecha de Incorporación')}</span>
                        {!state.isTransferWindowOpen && (
                          <span className="text-[10px] text-amber-400 font-normal">
                            {tx('※現在は移籍期間外です（即時加入不可）', '* Window closed (Immediate join unavailable)', '* Mercado cerrado (Sin incorporación inmediata)')}
                          </span>
                        )}
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <label className={`min-h-[48px] p-2.5 rounded-xl border text-xs flex items-center gap-2 cursor-pointer transition-all ${
                          joinTimingChoice === 'immediate' 
                            ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200 shadow-sm' 
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        } ${!state.isTransferWindowOpen ? 'opacity-40 cursor-not-allowed' : ''}`}>
                          <input
                            type="radio"
                            name="joinTimingChoice"
                            value="immediate"
                            disabled={!state.isTransferWindowOpen}
                            checked={joinTimingChoice === 'immediate'}
                            onChange={() => setJoinTimingChoice('immediate')}
                            className="text-emerald-500"
                          />
                          <div>
                            <span className="font-bold block">{tx('即時加入', 'Immediate', 'Inmediata')}</span>
                            <span className="text-[10px] text-slate-400 block">
                              {state.isTransferWindowOpen
                                ? tx('成立後即座に合流', 'Joins immediately on sign-off', 'Se une al cerrar el acuerdo')
                                : tx('移籍期間外のため不可', 'Unavailable outside window', 'No disponible fuera de mercado')}
                            </span>
                          </div>
                        </label>

                        <label className={`min-h-[48px] p-2.5 rounded-xl border text-xs flex items-center gap-2 cursor-pointer transition-all ${
                          joinTimingChoice === 'next_window' 
                            ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200 shadow-sm' 
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}>
                          <input
                            type="radio"
                            name="joinTimingChoice"
                            value="next_window"
                            checked={joinTimingChoice === 'next_window'}
                            onChange={() => setJoinTimingChoice('next_window')}
                            className="text-emerald-500"
                          />
                          <div>
                            <span className="font-bold block">{tx('次の移籍期間に加入', 'Next Window', 'Próximo Mercado')}</span>
                            <span className="text-[10px] text-slate-400 block">{tx('1月または7月に合流', 'Arrives Jan or Jul', 'Llega en Enero o Julio')}</span>
                          </div>
                        </label>

                        <label className={`min-h-[48px] p-2.5 rounded-xl border text-xs flex items-center gap-2 cursor-pointer transition-all ${
                          joinTimingChoice === 'next_season' 
                            ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200 shadow-sm' 
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}>
                          <input
                            type="radio"
                            name="joinTimingChoice"
                            value="next_season"
                            checked={joinTimingChoice === 'next_season'}
                            onChange={() => setJoinTimingChoice('next_season')}
                            className="text-emerald-500"
                          />
                          <div>
                            <span className="font-bold block">{tx('次のシーズンに加入', 'Next Season', 'Próxima Temporada')}</span>
                            <span className="text-[10px] text-slate-400 block">{tx('来年7月1日に合流', 'Arrives July 1 next year', 'Llega el 1 de julio')}</span>
                          </div>
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <span className="text-[11px] text-slate-400 font-mono">
                      {tx('代理人忍耐度:', 'Agent Patience:', 'Paciencia Agente:')} {'★'.repeat(activeNegotiation.playerPatience)} ({activeNegotiation.playerPatience})
                    </span>

                    <button
                      type="button"
                      onClick={submitPlayerContractBid}
                      disabled={wageOffer > ((userClub?.wageBudget || 0) - (userClub ? computeClubExactWageSpend(userClub.id, state.players) : 0))}
                      className={`min-h-[44px] px-6 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md ${
                        wageOffer > ((userClub?.wageBudget || 0) - (userClub ? computeClubExactWageSpend(userClub.id, state.players) : 0))
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20 cursor-pointer'
                      }`}
                    >
                      {wageOffer > ((userClub?.wageBudget || 0) - (userClub ? computeClubExactWageSpend(userClub.id, state.players) : 0))
                        ? tx('給与予算超過', 'Over Wage Budget', 'Excede Límite Salarial')
                        : tx('個人条件メッセージを送信', 'Send Contract Offer', 'Enviar Oferta de Contrato')}
                    </button>
                  </div>
                </div>
              )}

              {/* TERMS AGREED - WAITING FOR EXPLICIT FINALIZATION */}
              {activeNegotiation.status === 'terms_agreed' && (
                <div className="space-y-4 py-2">
                  <div className="bg-emerald-950/35 border border-emerald-500/40 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                      <CheckCircle className="w-5 h-5 shrink-0" />
                      <span>{tx('個人条件合意完了 — 最終契約確定待ち', 'Terms Agreed — Awaiting Final Confirmation', 'Condiciones Acordadas — Pendiente de Firma')}</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {tx(
                        'クラブ間条件および個人契約条件の双方が合意に達しました。以下の契約内容を確認し、「最終契約を確定して獲得する」を押すことで正式加入が確定します。',
                        'Both club and player terms are agreed. Review the summary below and click Confirm Signing to complete the transfer.',
                        'Tanto el acuerdo entre clubes como el contrato están listos. Revisa el resumen y pulsa Confirmar Fichaje.'
                      )}
                    </p>
                  </div>

                  {activeNegotiation.competingOffers && activeNegotiation.competingOffers.length > 0 && (
                    <div className="bg-amber-950/35 border border-amber-500/40 rounded-2xl p-3 text-xs text-amber-200 space-y-1">
                      <div className="font-bold">{tx('競合注意（お気に入り登録選手の横取りリスク）', 'Hijack Risk Warning', 'Aviso de Oferta Rival')}</div>
                      <div>
                        {activeNegotiation.competingOffers.map(co => `${co.clubName} (€${(co.offeredFee / 1000000).toFixed(1)}M / ${tx('週給', 'Wage', 'Sal.')} ${formatWeeklyWageShort(co.wageOffered)})`).join(' · ')}{' '}
                        {tx(
                          'が並行オファーを提示しています。確定を先延ばしにすると横取りされる可能性があります。',
                          'have submitted rival bids. Delaying final confirmation risks losing this player.',
                          'han presentado ofertas paralelas. Retrasar la firma podría hacer que pierdas al jugador.'
                        )}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950 border border-slate-800 rounded-2xl p-4 text-xs tabular-nums">
                    <div>
                      <span className="text-slate-400 block">{tx('合意移籍金', 'Agreed Fee', 'Traspaso Acordado')}</span>
                      <span className="font-mono font-bold text-white">€{(activeNegotiation.currentBidFee / 1000000).toFixed(1)}M</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{tx('提示週給', 'Weekly Wage', 'Salario Semanal')}</span>
                      <span className="font-mono font-bold text-emerald-400">{formatWeeklyWageShort(activeNegotiation.wageOffered)} {tx('/週', '/wk', '/sem')}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{tx('契約年数 / 役割', 'Years / Role', 'Años / Rol')}</span>
                      <span className="font-bold text-white">{tx(`${activeNegotiation.contractYearsOffered}年`, `${activeNegotiation.contractYearsOffered}y`, `${activeNegotiation.contractYearsOffered}a`)} · {tr(activeNegotiation.squadRoleOffered)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{tx('交渉成立確率（提示条件反映）', 'Success Prob. (Offer)', 'Prob. Éxito (Oferta)')}</span>
                      <span className="font-mono font-bold text-cyan-400">{activeNegotiation.acquisitionProbability ?? 85}%</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveNegotiation(null)}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      {tx('後で確定する（交渉リストに保存）', 'Save for Later', 'Guardar para Después')}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleFinalizeNegotiation(activeNegotiation.playerId, joinTimingChoice)}
                      className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      {tx('最終契約を確定して獲得する', 'Confirm & Complete Signing', 'Confirmar y Completar Fichaje')}
                    </button>
                  </div>
                </div>
              )}

              {/* COMPLETED SUCCESS */}
              {activeNegotiation.status === 'completed' && (
                <div className="text-center py-6 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center mx-auto text-emerald-400">
                    <CheckCircle className="w-8 h-8" />
                  </div>
                  <h3 className="text-2xl font-bold text-white font-display">
                    TRANSFER COMPLETED!
                  </h3>
                  <p className="text-sm text-slate-300 max-w-md mx-auto">
                    {tx(
                      `${targetPlayerInNeg.name} の契約手続きが完了しました！背番号やスタメン起用は「戦術・編成」タブにて設定可能です。`,
                      `Contract finalized for ${targetPlayerInNeg.name}! Assign shirt numbers and starting roles in Tactics & Squad.`,
                      `¡Contrato cerrado para ${targetPlayerInNeg.name}! Puedes asignar dorsal y titularidad en Tácticas y Plantilla.`
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveNegotiation(null)}
                    className="min-h-[44px] px-8 py-3 rounded-2xl bg-emerald-500 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    {tx('完了してスカッドを確認する', 'Done — View Squad', 'Listo — Ver Plantilla')}
                  </button>
                </div>
              )}

              {/* HIJACKED BY RIVAL CLUB */}
              {activeNegotiation.status === 'hijacked' && (
                <div className="text-center py-6 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-rose-500/20 border-2 border-rose-500 flex items-center justify-center mx-auto text-rose-400">
                    <AlertTriangle className="w-8 h-8" />
                  </div>
                  <h3 className="text-2xl font-bold text-white font-display">
                    {tx('他クラブへ電撃移籍成立（ハイジャック）', 'TRANSFER HIJACKED', 'FICHAJE ROBADO POR OTRO CLUB')}
                  </h3>
                  <p className="text-sm text-slate-300 max-w-md mx-auto">
                    {activeNegotiation.outcomeReason
                      ? tr(activeNegotiation.outcomeReason)
                      : tx(
                          `${activeNegotiation.hijackedByClubName || '競合クラブ'}がより魅力的なオファーを提示し、契約が成立しました。`,
                          `${activeNegotiation.hijackedByClubName || 'A rival club'} submitted a stronger offer and completed the signing.`,
                          `${activeNegotiation.hijackedByClubName || 'Un club rival'} presentó una oferta superior y cerró el fichaje.`
                        )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveNegotiation(null)}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-semibold text-xs cursor-pointer"
                  >
                    {tx('閉じる', 'Close', 'Cerrar')}
                  </button>
                </div>
              )}

              {/* COLLAPSED FAILURE */}
              {activeNegotiation.status === 'collapsed' && (
                <div className="text-center py-6 space-y-4">
                  <div className="w-16 h-16 rounded-full bg-red-500/20 border-2 border-red-500 flex items-center justify-center mx-auto text-red-400">
                    <XCircle className="w-8 h-8" />
                  </div>
                  <h3 className="text-2xl font-bold text-white font-display">
                    {tx('交渉破談 (NEGOTIATION FAILED)', 'NEGOTIATION FAILED', 'NEGOCIACIÓN ROTA')}
                  </h3>
                  <p className="text-sm text-slate-400 max-w-md mx-auto">
                    {activeNegotiation.outcomeReason
                      ? tr(activeNegotiation.outcomeReason)
                      : tx(
                          '提示条件が相手側の許容水準を満たさず、交渉は打ち切られました。10日間ルールにより、この選手・クラブとの再交渉は10日間凍結されます。',
                          'The proposed terms did not meet expectations and talks broke down. Under the 10-day cooldown rule, talks are frozen for 10 days.',
                          'Las condiciones no cumplieron sus expectativas y se rompieron las negociaciones. Habrá un enfriamiento de 10 días.'
                        )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveNegotiation(null)}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-semibold text-xs cursor-pointer"
                  >
                    {tx('閉じる', 'Close', 'Cerrar')}
                  </button>
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
      )}

      {/* TRANSFER DEADLINE SUMMARY MODAL (Requirement 29) */}
      {(showSummaryModal || state.showDeadlineSummary) && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md">
          <div className="flex min-h-full items-start justify-center p-3 sm:p-6">
            <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-7 shadow-2xl my-4 sm:my-8 text-left pb-10">
              
              <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
                <div>
                  <span className="text-xs text-emerald-400 uppercase tracking-wider font-semibold font-mono">
                    {tx('公式移籍総括', 'OFFICIAL TRANSFER RECAP', 'RESUMEN OFICIAL DEL MERCADO')}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
                    {tx('移籍市場まとめ (全クラブ移籍・レンタル一覧)', 'Transfer Window Summary (All Deals)', 'Resumen del Mercado (Todos los Traspasos)')}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    {tx('自クラブおよび世界AIクラブ間で成立した全公式移籍ディールの一覧です。', 'All official transfers and loans completed across all clubs.', 'Todos los traspasos y cesiones oficiales cerrados entre clubes.')}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowSummaryModal(false);
                    if (state.showDeadlineSummary) {
                      onUpdateState({ ...state, showDeadlineSummary: false });
                    }
                  }}
                  className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              </div>

              {(!state.transferHistory || state.transferHistory.length === 0) ? (
                <div className="text-center py-12 text-slate-500 text-sm">
                  {tx('成立した移籍・レンタル取引はまだありません。', 'No completed transfers or loans yet.', 'Aún no hay traspasos ni cesiones completados.')}
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[60vh]">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-950 text-slate-400 uppercase font-mono sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3">{tx('選手', 'Player', 'Jugador')}</th>
                        <th className="py-2.5 px-3">{tx('移籍元', 'From', 'Origen')}</th>
                        <th className="py-2.5 px-3">{tx('移籍先', 'To', 'Destino')}</th>
                        <th className="py-2.5 px-3 text-right">{tx('移籍金', 'Fee', 'Traspaso')}</th>
                        <th className="py-2.5 px-3 text-center">{tx('形式', 'Type', 'Tipo')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {state.transferHistory.map(deal => {
                        const seller = state.clubs[deal.sellerClubId];
                        const buyer = state.clubs[deal.buyerClubId];
                        const timingLabel = deal.timingTag === 'pre_appointment'
                          ? tx('就任前', 'Pre-Appt.', 'Pre-Cargo')
                          : deal.timingTag === 'post_appointment'
                          ? tx('就任後', 'In-Tenure', 'En Cargo')
                          : deal.timingTag === 'preseason_history'
                          ? tx('開幕前履歴', 'Pre-Season', 'Pretemporada')
                          : null;
                        return (
                          <tr key={deal.id} className="hover:bg-slate-800/40">
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-white">{localizePlayer(deal.playerName)}</div>
                              <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-400">
                                <span className="font-mono tabular-nums">{deal.date}</span>
                                {timingLabel && (
                                  <span className={`px-1.5 py-0.2 rounded border text-[9px] font-bold ${
                                    deal.timingTag === 'pre_appointment'
                                      ? 'bg-slate-800/80 text-slate-300 border-slate-700'
                                      : deal.timingTag === 'preseason_history'
                                      ? 'bg-amber-950/70 text-amber-300 border-amber-800/70'
                                      : 'bg-cyan-950/70 text-cyan-300 border-cyan-800/70'
                                  }`}>
                                    {timingLabel}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-300">{seller?.shortName || deal.sellerClubId}</td>
                            <td className="py-2.5 px-3 text-emerald-400 font-semibold">{buyer?.shortName || deal.buyerClubId}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-white">
                              {deal.fee > 0 ? `€${(deal.fee / 1000000).toFixed(1)}M` : tx('€0 (復帰/フリー)', '€0 (Free/Return)', '€0 (Libre/Regreso)')}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                deal.type === 'dev_loan'
                                  ? 'bg-purple-950 text-purple-300 border border-purple-800'
                                  : deal.type === 'loan'
                                  ? 'bg-blue-950 text-blue-300 border border-blue-800'
                                  : deal.type === 'loan_return'
                                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-800'
                                  : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                              }`}>
                                {deal.type === 'dev_loan'
                                  ? tx('育成レンタル', 'Dev. Loan', 'Cesión Form.')
                                  : deal.type === 'loan'
                                  ? tx('レンタル', 'Loan', 'Cesión')
                                  : deal.type === 'loan_return'
                                  ? tx('レンタル復帰', 'Loan Return', 'Regreso')
                                  : deal.type === 'buy_option'
                                  ? tx('買取OP', 'Buy Option', 'Op. Compra')
                                  : tx('完全移籍', 'Permanent', 'Traspaso')}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="text-right pt-4 border-t border-slate-800 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowSummaryModal(false);
                    if (state.showDeadlineSummary) {
                      onUpdateState({ ...state, showDeadlineSummary: false });
                    }
                  }}
                  className="px-6 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
                >
                  {tx('閉じる', 'Close', 'Cerrar')}
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
};
