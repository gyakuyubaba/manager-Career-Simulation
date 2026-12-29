import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  MatchFixture,
  GameWorldState,
  TeamTactics,
  MatchEvent,
  Player,
  FormationName,
  AutoPlacementMode,
  Position,
  PlayerMatchStatSummary,
  MatchAwardsSummary,
  LiveMatchSnapshot,
  MatchViewingMode
} from '../../types/game';
import { getActivePromisesForClub } from '../../engine/promiseEngine';
import { getDerbyMeta, getHeadToHeadRecord, getFormerPlayerReunions } from '../../engine/rivalryEngine';
import { BroadcastMomentumTimeline } from '../common/BroadcastMomentumTimeline';
import { LiveBroadcastPitch } from '../common/LiveBroadcastPitch';
import { resolveMatchKitColors } from '../common/kitClashHelper';
import {
  saveActiveLiveMatchSync,
  loadActiveLiveMatchSync,
  markLiveMatchClearedSync
} from '../../engine/gameState';
import { recordMatchDiagnostic } from '../../engine/matchDiagnostics';
import {
  simulateFullMatch,
  generateAssistantCoachAdvice,
  finalMatchEligibilityCheck,
  isPlayerSuspendedForCompetition,
  MatchEligibilityCheckResult,
  fastForwardRemainingMatch,
  isMatchRequiringDecider,
  applyMatchEventToTactics,
  applySubstitutionToTactics,
  removePlayerFromTacticsPitch,
  resimulateRemainingMatchFromMinute,
  finalizeMatchResultAndPlayerStats,
  calculateMatchFatigueDelta,
  buildPreMatchTacticalAnalysis,
  createPRNG,
  hashStringToNumber
} from '../../engine/matchEngine';
import { autoReplaceIneligiblePlayers, executePlayerReplacement } from '../../engine/dataValidator';
import { getDefaultTacticsForClub } from '../../data/tacticsHelper';
import {
  updateTacticsFormation,
  autoArrangeTacticsLineup,
  FORMATION_TEMPLATES,
  applyFreePlacementMove,
  resetFreePlacementToFormation,
  syncCustomPositionsFromStarters,
  getPositionFitOvr
} from '../../engine/tacticsEngine';
import { determineMatchOutcome } from '../../engine/dateEngine';
import { buildMatchEntitiesForNationalFixture, isPlayerUnavailableDueToNationalDuty } from '../../engine/nationalTeamEngine';
import { generateOpponentAnalysis } from '../../engine/opponentAnalysisEngine';
import { computeLiveMatchRatings, computeMatchStandouts } from '../../engine/matchRatingEngine';
import { FatigueGauge, ConditionDot, getStaminaTier } from '../common/FatigueGauge';
import { AbstractPlayerAvatar, TacticalOverlaySVG, getContrastInkColor } from '../common/FootballVisuals';
import { PlayerReplacementModal } from '../PlayerReplacementModal';
import { TacticalSlidersPanel } from '../common/TacticalSlidersPanel';
import { useI18n } from '../../i18n/LanguageContext';
import { localizeRecoveryState } from '../../i18n/translations';
import { deriveRecoveryStateLabel } from '../../data/realPlayersDatabase';
import { formatPlayerShortName } from '../../utils/playerNameFormat';
import { 
  Play, 
  Pause, 
  FastForward,
  RotateCcw, 
  Activity, 
  Shield, 
  ArrowRight, 
  MessageSquare, 
  Award, 
  Check,
  Zap,
  Clock,
  Flame,
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Trophy,
  Sparkles,
  Move
} from 'lucide-react';

interface Props {
  fixture: MatchFixture;
  state: GameWorldState;
  onUpdateTactics?: (tactics: TeamTactics) => void;
  onPersistLiveMatch?: (snapshot: LiveMatchSnapshot | null, immediateDb?: boolean) => void;
  onFinishMatch: (updatedFixture: MatchFixture, updatedPlayers: Record<string, Player>) => void;
  onOpenPressConference: (fixture: MatchFixture) => void;
  onChangeMatchViewMode?: (mode: MatchViewingMode) => void;
  onClose: () => void;
}

export const MatchSimulationView: React.FC<Props> = ({ 
  fixture, 
  state, 
  onUpdateTactics,
  onPersistLiveMatch,
  onFinishMatch, 
  onOpenPressConference,
  onChangeMatchViewMode,
  onClose 
}) => {
  const { t, tx, tr, localizeComp, localizeStyle, localizeInjury, localizeTactic, language, localizePlayer } = useI18n();
  const fatigueRateSetting = state.settings?.career?.fatigueAccumulationRate;
  const fatigueRateMultiplier =
    fatigueRateSetting === 'low' ? 0.78 : fatigueRateSetting === 'high' ? 1.25 : 1.0;

  const isNationalMatch = Boolean(fixture.isNationalTeamMatch || fixture.competitionType === 'international');
  const ntEntities = useMemo(
    () => (isNationalMatch ? buildMatchEntitiesForNationalFixture(state, fixture) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isNationalMatch, fixture.id, state.currentDate, state.nationalManager?.activeNationCode, state.nationalManager?.tactics, state.nationalManager?.calledUpPlayerIds]
  );

  const homeClub = ntEntities ? ntEntities.homeClub : state.clubs?.[fixture.homeClubId];
  const awayClub = ntEntities ? ntEntities.awayClub : state.clubs?.[fixture.awayClubId];
  const effectiveUserClubId = isNationalMatch
    ? (state.nationalManager?.activeNationCode ? `nt_${state.nationalManager.activeNationCode}` : (state.userClubId || ''))
    : (state.userClubId || '');
  const isUserHome = fixture.homeClubId === effectiveUserClubId;
  const fallbackMatchClub = homeClub || awayClub || Object.values(state.clubs || {})[0];
  const baseUserTactics: TeamTactics =
    isNationalMatch && state.nationalManager?.tactics
      ? state.nationalManager.tactics
      : (state.tactics || (fallbackMatchClub ? getDefaultTacticsForClub(fallbackMatchClub, state.players) : {
          formation: '4-3-3',
          mentality: 'バランス',
          instructions: { attackingStyle: 'バランス', defensiveStyle: 'ミドルブロック', passingStyle: 'ミックス', pressIntensity: '標準的', defensiveLine: '標準' },
          lineup: { starters: [], bench: [], reserves: [] }
        }));

  // Scoped participant player pool (~45-60 players) so match simulations/snapshots never clone all ~9,631 world players
  const simPlayers: Record<string, Player> = useMemo(() => {
    if (ntEntities) return ntEntities.mergedPlayers;
    const pool: Record<string, Player> = {};
    const addId = (pid?: string | null) => {
      if (!pid || pool[pid]) return;
      const p = state.players?.[pid];
      if (p) pool[pid] = p;
    };
    (homeClub?.playerIds || []).forEach(addId);
    (awayClub?.playerIds || []).forEach(addId);
    (baseUserTactics?.lineup?.starters || []).forEach(s => addId(s.playerId));
    (baseUserTactics?.lineup?.bench || []).forEach(addId);
    (baseUserTactics?.lineup?.reserves || []).forEach(addId);
    (homeClub?.tactics?.lineup?.starters || []).forEach(s => addId(s.playerId));
    (homeClub?.tactics?.lineup?.bench || []).forEach(addId);
    (awayClub?.tactics?.lineup?.starters || []).forEach(s => addId(s.playerId));
    (awayClub?.tactics?.lineup?.bench || []).forEach(addId);
    (fixture.events || []).forEach(ev => {
      addId(ev.playerId);
      addId(ev.assistPlayerId);
      addId(ev.subInPlayerId);
      addId(ev.subOutPlayerId);
    });
    return pool;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ntEntities, homeClub?.id, awayClub?.id, fixture.id, state.players, baseUserTactics]);

  const userNationCalledUpIds = useMemo(
    () => (ntEntities ? Array.from(ntEntities.calledUpUserIds) : []),
    [ntEntities]
  );
  const calledUpNationalIdsSet = useMemo(() => {
    const set = new Set<string>();
    Object.keys(simPlayers).forEach(pid => {
      if (isPlayerUnavailableDueToNationalDuty(state, pid, state.currentDate, isNationalMatch)) {
        set.add(pid);
      }
    });
    return set;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simPlayers, state.currentDate, isNationalMatch, state.internationalWindows, state.nationalTeams]);
  const eligibilityOptions = useMemo(
    () => ({
      isNationalMatch,
      calledUpNationalIds: calledUpNationalIdsSet,
      maxBenchSize: isNationalMatch ? 15 : 9
    }),
    [isNationalMatch, calledUpNationalIdsSet]
  );

  const opponentAnalysis = useMemo(
    () => generateOpponentAnalysis(state, fixture, language),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fixture.id, state.currentDate, state.userClubId, language]
  );

  const [matchRuntimeError, setMatchRuntimeError] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
    };
  }, []);

  // Manual player replacement modal target (Requirement 1, 2, 3)
  const [manualReplaceTarget, setManualReplaceTarget] = useState<Player | null>(null);

  // Helper: Deep clone TeamTactics so match-only mutations (B) NEVER touch permanent club tactics (A)
  const cloneTacticsDeep = (src: TeamTactics): TeamTactics => ({
    ...src,
    customPositions: src.customPositions
      ? Object.fromEntries(Object.entries(src.customPositions).map(([k, v]) => [k, { ...v }]))
      : undefined,
    lineup: {
      starters: (src.lineup?.starters || []).map(s => ({ ...s })),
      bench: [...(src.lineup?.bench || [])],
      reserves: [...(src.lineup?.reserves || [])]
    },
    instructions: { ...(src.instructions || {}) },
    roles: { ...(src.roles || {}) }
  });

  // Resolve persisted mid-match snapshot for exact reload recovery (prevents reload exploit)
  const resolvedInitialSnap = useMemo<LiveMatchSnapshot | null>(() => {
    if (fixture.status === 'finished' || (state.processedMatchIds || []).includes(fixture.id)) {
      return null;
    }
    const stateSnap = state.activeLiveMatch?.fixtureId === fixture.id ? state.activeLiveMatch : null;
    const syncRaw = loadActiveLiveMatchSync();
    const syncSnap = syncRaw && syncRaw.fixtureId === fixture.id ? syncRaw : null;
    if (stateSnap && syncSnap) {
      if ((syncSnap.minute ?? 0) > (stateSnap.minute ?? 0)) return syncSnap;
      if ((syncSnap.savedAt || '') > (stateSnap.savedAt || '')) return syncSnap;
      return stateSnap;
    }
    return syncSnap || stateSnap;
  }, [fixture.id]);

  const isFixtureAlreadyFinished =
    fixture.status === 'finished' || (state.processedMatchIds || []).includes(fixture.id);
  const restoredFixtureIdRef = useRef<string | null>(
    resolvedInitialSnap && !isFixtureAlreadyFinished ? fixture.id : null
  );
  const [wasRestoredMidMatch] = useState<boolean>(() => Boolean(resolvedInitialSnap && !isFixtureAlreadyFinished));
  const [showResumeInterstitial, setShowResumeInterstitial] = useState<boolean>(
    () => Boolean(resolvedInitialSnap && !isFixtureAlreadyFinished)
  );

  // Match progression states
  const [matchPhase, setMatchPhase] = useState<
    'pre' | 'first_half' | 'halftime' | 'second_half' | 'fulltime_pause' | 'extra_first' | 'et_halftime' | 'extra_second' | 'et_fulltime' | 'penalty_shootout' | 'finished'
  >(() => {
    if (isFixtureAlreadyFinished) return 'finished';
    if (resolvedInitialSnap) return resolvedInitialSnap.matchPhase;
    return 'pre';
  });
  const matchPhaseRef = useRef(matchPhase);
  useEffect(() => {
    matchPhaseRef.current = matchPhase;
  }, [matchPhase]);

  const [minute, setMinute] = useState<number>(() => {
    if (isFixtureAlreadyFinished) return fixture.extraTimePlayed ? 120 : 90;
    if (resolvedInitialSnap) return resolvedInitialSnap.minute ?? 0;
    return 0;
  });
  const minuteRef = useRef<number>(minute);
  const hasCompletedMatchRef = useRef<boolean>(isFixtureAlreadyFinished);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [matchViewMode, setMatchViewMode] = useState<MatchViewingMode>(state.matchViewMode || 'normal');
  const handleSelectMatchViewMode = (mode: MatchViewingMode) => {
    setMatchViewMode(mode);
    onChangeMatchViewMode?.(mode);
  };
  const [simSpeed, setSimSpeed] = useState<number>(() => {
    const def = state.settings?.match?.defaultMatchSpeed as unknown;
    return def === 4 || def === '4x' ? 4 : def === 2 || def === '2x' ? 2 : 1;
  }); // 1x, 2x, 4x
  
  // Highlight overlay for dramatic events (Goal, Red Card, Penalty)
  const [activeHighlightEvent, setActiveHighlightEvent] = useState<MatchEvent | null>(null);

  // Active view tab in match view
  const [activeTab, setActiveTab] = useState<'formation' | 'pitch' | 'events' | 'stats' | 'subs' | 'tactics'>('formation');
  // Dedicated pre-match preparation tab
  const [preMatchTab, setPreMatchTab] = useState<'formation' | 'squad' | 'tactics' | 'analysis' | 'preview'>('formation');
  const [inMatchTacticsToast, setInMatchTacticsToast] = useState<string | null>(null);
  const [preMatchToast, setPreMatchToast] = useState<string | null>(null);
  const [autoPlacementMode, setAutoPlacementMode] = useState<AutoPlacementMode>('balanced');
  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string>('opp_def_weakness');
  const [savedPostMatchFormation, setSavedPostMatchFormation] = useState<boolean>(false);

  // Free Placement & Pitch Interaction State (Pre-Match & In-Match)
  const preUserPitchRef = useRef<HTMLDivElement | null>(null);
  const liveUserPitchRef = useRef<HTMLDivElement | null>(null);
  const [draggingPrePlayerId, setDraggingPrePlayerId] = useState<string | null>(null);
  const [draggingLivePlayerId, setDraggingLivePlayerId] = useState<string | null>(null);
  const preDragMovedRef = useRef<boolean>(false);
  const liveDragMovedRef = useRef<boolean>(false);
  const latestDragTacticsRef = useRef<TeamTactics | null>(null);
  const [selectedPrePitchPlayerId, setSelectedPrePitchPlayerId] = useState<string | null>(null);
  const [selectedLivePitchPlayerId, setSelectedLivePitchPlayerId] = useState<string | null>(null);
  const [savedPreMatchFormation, setSavedPreMatchFormation] = useState<boolean>(false);
  const [livePitchInteractionMode, setLivePitchInteractionMode] = useState<'sub' | 'swap' | 'free'>(() =>
    baseUserTactics?.placementMode === 'free' ? 'free' : 'sub'
  );

  // Track players who have already been subbed off to strictly forbid re-entry
  const [subbedOutPlayerIds, setSubbedOutPlayerIds] = useState<string[]>(() =>
    resolvedInitialSnap?.subbedOutPlayerIds ? [...resolvedInitialSnap.subbedOutPlayerIds] : []
  );

  // Persisted Auto-Substitution toggle (synced with Match Settings & Career Tactics)
  const [autoSubEnabled, setAutoSubEnabled] = useState<boolean>(() => {
    if (resolvedInitialSnap?.autoSubEnabled !== undefined) {
      return resolvedInitialSnap.autoSubEnabled;
    }
    return (
      state.settings?.match?.defaultAutoSub ??
      state.autoSubstitutionEnabled ??
      baseUserTactics?.autoSubstitutionEnabled ??
      true
    );
  });
  const autoSubEnabledRef = useRef<boolean>(autoSubEnabled);
  const getSkipAutoSubsClubId = (enabled: boolean = autoSubEnabledRef.current): string | undefined =>
    !enabled ? (effectiveUserClubId || undefined) : undefined;

  // In-match user tactical instructions & live pitch state (B: Match-Only Live Tactics, isolated from A: state.tactics)
  const [homeLiveTactics, setHomeLiveTactics] = useState<TeamTactics>(() =>
    resolvedInitialSnap?.homeLiveTactics
      ? cloneTacticsDeep(resolvedInitialSnap.homeLiveTactics)
      : cloneTacticsDeep(ntEntities ? ntEntities.homeTactics : (isUserHome ? baseUserTactics : (homeClub ? getDefaultTacticsForClub(homeClub, simPlayers) : baseUserTactics)))
  );
  const [awayLiveTactics, setAwayLiveTactics] = useState<TeamTactics>(() =>
    resolvedInitialSnap?.awayLiveTactics
      ? cloneTacticsDeep(resolvedInitialSnap.awayLiveTactics)
      : cloneTacticsDeep(ntEntities ? ntEntities.awayTactics : (!isUserHome ? baseUserTactics : (awayClub ? getDefaultTacticsForClub(awayClub, simPlayers) : baseUserTactics)))
  );
  const [tactics, setTactics] = useState<TeamTactics>(() =>
    resolvedInitialSnap
      ? cloneTacticsDeep(isUserHome ? resolvedInitialSnap.homeLiveTactics : resolvedInitialSnap.awayLiveTactics)
      : cloneTacticsDeep(baseUserTactics)
  );
  const homeLiveTacticsRef = useRef<TeamTactics>(homeLiveTactics);
  const awayLiveTacticsRef = useRef<TeamTactics>(awayLiveTactics);
  const initialHomeStarterIdsRef = useRef<string[]>(
    resolvedInitialSnap?.initialHomeStarterIds?.length
      ? [...resolvedInitialSnap.initialHomeStarterIds]
      : homeLiveTactics.lineup.starters.map(s => s.playerId).filter(Boolean)
  );
  const initialAwayStarterIdsRef = useRef<string[]>(
    resolvedInitialSnap?.initialAwayStarterIds?.length
      ? [...resolvedInitialSnap.initialAwayStarterIds]
      : awayLiveTactics.lineup.starters.map(s => s.playerId).filter(Boolean)
  );
  const subbedOutPlayerIdsRef = useRef<string[]>(
    resolvedInitialSnap?.subbedOutPlayerIds ? [...resolvedInitialSnap.subbedOutPlayerIds] : []
  );

  const [inMatchMentality, setInMatchMentality] = useState<'攻撃的' | 'バランス' | '守備的' | 'ゲーゲンプレス' | 'カウンター'>(
    resolvedInitialSnap?.inMatchMentality || 'バランス'
  );

  // Pre-simulated full events & stats pool
  const [simulatedResult, setSimulatedResult] = useState<any>(() => {
    if (resolvedInitialSnap?.simulatedResult) {
      const mergedPlayers: Record<string, Player> = { ...simPlayers };
      Object.entries(resolvedInitialSnap.simulatedResult.updatedPlayers || {}).forEach(([pid, up]: [string, any]) => {
        if (!up) return;
        mergedPlayers[pid] = mergedPlayers[pid] ? { ...mergedPlayers[pid], ...up } : up;
      });
      return {
        ...resolvedInitialSnap.simulatedResult,
        updatedPlayers: mergedPlayers
      };
    }
    return isFixtureAlreadyFinished ? { fixture, updatedPlayers: {} } : null;
  });
  const simulatedResultRef = useRef<any>(simulatedResult);
  const [currentScore, setCurrentScore] = useState<[number, number]>(() =>
    isFixtureAlreadyFinished
      ? [fixture.homeScore ?? 0, fixture.awayScore ?? 0]
      : resolvedInitialSnap?.score
      ? [resolvedInitialSnap.score[0], resolvedInitialSnap.score[1]]
      : [0, 0]
  );
  const [revealedEvents, setRevealedEvents] = useState<MatchEvent[]>(() =>
    isFixtureAlreadyFinished
      ? (fixture.events || [])
      : resolvedInitialSnap?.revealedEvents
      ? [...resolvedInitialSnap.revealedEvents]
      : []
  );
  const [subCount, setSubCount] = useState<number>(() => resolvedInitialSnap?.subCount ?? 0);
  const scoreRef = useRef<[number, number]>(currentScore);
  const revealedEventsRef = useRef<MatchEvent[]>(revealedEvents);
  const completedFinalFixtureRef = useRef<MatchFixture | null>(isFixtureAlreadyFinished ? fixture : null);
  const completedUpdatedPlayersRef = useRef<Record<string, Player> | null>(null);

  const isRegularGoal = (e: MatchEvent) =>
    e.type === 'goal' || (e.type === 'penalty' && !(e.description && e.description.includes('PK戦')));

  const syncUserAndLiveTactics = (nextUserTactics: TeamTactics, isPreMatchUpdate: boolean = false) => {
    setTactics(nextUserTactics);
    if (isUserHome) {
      homeLiveTacticsRef.current = nextUserTactics;
      setHomeLiveTactics(nextUserTactics);
      if (isPreMatchUpdate) {
        initialHomeStarterIdsRef.current = nextUserTactics.lineup.starters.map(s => s.playerId).filter(Boolean);
      }
    } else {
      awayLiveTacticsRef.current = nextUserTactics;
      setAwayLiveTactics(nextUserTactics);
      if (isPreMatchUpdate) {
        initialAwayStarterIdsRef.current = nextUserTactics.lineup.starters.map(s => s.playerId).filter(Boolean);
      }
    }
  };

  const getLiveInMatchFatigue = (
    p: Player,
    clubId: string,
    currentMin: number,
    eventsList: MatchEvent[],
    tacticsOrPress: string | TeamTactics['instructions'] = '標準的',
    matchPosition?: Position | string
  ): number => {
    // Prevent double-adding post-match delta once the match has already finalized fatigue on state.players
    if (matchPhase === 'finished' || p.lastFatigueAppliedFixtureId === fixture.id) {
      const resolved = (matchPhase === 'finished' && completedUpdatedPlayersRef.current?.[p.id]) || p;
      return Math.min(100, Math.round(resolved.fatigue ?? 0));
    }
    const subInEv = eventsList.find(
      e => e.type === 'sub' && e.clubId === clubId && e.subInPlayerId === p.id
    );
    const subOutEv = eventsList.find(
      e =>
        e.clubId === clubId &&
        ((e.type === 'sub' && (e.subOutPlayerId === p.id || e.playerId === p.id)) ||
          ((e.type === 'red_card' || e.type === 'second_yellow') && e.playerId === p.id))
    );
    const enteredMin = subInEv ? subInEv.minute : 0;
    const endMin = subOutEv ? Math.min(currentMin, subOutEv.minute) : currentMin;
    const playedMins = Math.max(0, endMin - enteredMin);
    if (playedMins <= 0) return Math.min(100, Math.round(p.fatigue ?? 0));
    const delta = calculateMatchFatigueDelta(
      p,
      playedMins,
      tacticsOrPress,
      Boolean(subInEv),
      {
        ...(matchPosition ? { matchPosition } : {}),
        fatigueRateMultiplier
      }
    );
    return Math.min(100, Math.round((p.fatigue ?? 0) + delta));
  };

  const applyPreMatchTacticsUpdate = (nextTac: TeamTactics, toastText: string) => {
    // Match-specific change ONLY updates B (tactics / live tactics), NEVER auto-mutates permanent club tactics A.
    syncUserAndLiveTactics(nextTac, true);
    setSavedPreMatchFormation(false);
    const newCheck = finalMatchEligibilityCheck(
      nextTac.lineup.starters.map(s => s.playerId),
      nextTac.lineup.bench,
      effectiveUserClubId,
      simPlayers,
      state.currentDate,
      fixture.competition,
      eligibilityOptions
    );
    setEligibilityResult(newCheck.isEligible ? null : newCheck);

    if (matchPhase === 'pre' && homeClub && awayClub) {
      const nextRes = simulateFullMatch(
        fixture,
        homeClub,
        awayClub,
        isUserHome ? nextTac : homeLiveTacticsRef.current,
        !isUserHome ? nextTac : awayLiveTacticsRef.current,
        simPlayers,
        undefined,
        {
          skipAutoSubsForClubId: getSkipAutoSubsClubId(),
          initialHomeStarterIds: initialHomeStarterIdsRef.current,
          initialAwayStarterIds: initialAwayStarterIdsRef.current,
          fatigueRateMultiplier
        }
      );
      simulatedResultRef.current = nextRes;
      setSimulatedResult(nextRes);
    }
    setPreMatchToast(toastText);
    setTimeout(() => setPreMatchToast(null), 3200);
  };

  const handlePreMatchPitchSwap = (playerAId: string, playerBId: string) => {
    if (!effectiveUserClubId || playerAId === playerBId) {
      setSelectedPrePitchPlayerId(null);
      return;
    }
    const res = executePlayerReplacement(
      tactics,
      simPlayers,
      effectiveUserClubId,
      playerAId,
      playerBId,
      fixture.competition,
      isNationalMatch ? { isNationalMatch: true, eligiblePoolIds: ntEntities?.calledUpUserIds } : undefined
    );
    setSelectedPrePitchPlayerId(null);
    if (!res.success) {
      setPreMatchToast(
        res.message
          ? tr(res.message)
          : tx('ポジションを入れ替えられませんでした', 'Could not swap positions', 'No se pudieron intercambiar las posiciones')
      );
      setTimeout(() => setPreMatchToast(null), 3200);
      return;
    }
    const pA = simPlayers[playerAId];
    const pB = simPlayers[playerBId];
    applyPreMatchTacticsUpdate(
      res.newTactics,
      tx(
        `ポジション入替: ${pA?.name || '選手'} ⇄ ${pB?.name || '選手'}`,
        `Position swap: ${pA?.name || 'Player'} ⇄ ${pB?.name || 'Player'}`,
        `Cambio de posición: ${pA?.name || 'Jugador'} ⇄ ${pB?.name || 'Jugador'}`
      )
    );
  };

  const applyEventsToLiveTactics = (eventsToApply: MatchEvent[]) => {
    if (!homeClub || !awayClub || eventsToApply.length === 0) return;
    let nextHomeTac = homeLiveTacticsRef.current;
    let nextAwayTac = awayLiveTacticsRef.current;
    let nextSubbedOut = subbedOutPlayerIdsRef.current;
    let homeChanged = false;
    let awayChanged = false;
    let subOutChanged = false;
    let userSubEventsAdded = 0;

    eventsToApply.forEach(ev => {
      if (homeClub && ev.clubId === homeClub.id) {
        const updated = applyMatchEventToTactics(nextHomeTac, homeClub.id, ev);
        if (updated !== nextHomeTac) {
          nextHomeTac = updated;
          homeChanged = true;
        }
      } else if (awayClub && ev.clubId === awayClub.id) {
        const updated = applyMatchEventToTactics(nextAwayTac, awayClub.id, ev);
        if (updated !== nextAwayTac) {
          nextAwayTac = updated;
          awayChanged = true;
        }
      }
      if (ev.type === 'sub') {
        if (ev.clubId === effectiveUserClubId) {
          userSubEventsAdded++;
        }
        const outId = ev.subOutPlayerId || ev.playerId;
        if (outId && !nextSubbedOut.includes(outId)) {
          nextSubbedOut = [...nextSubbedOut, outId];
          subOutChanged = true;
        }
      }
    });

    if (homeChanged) {
      homeLiveTacticsRef.current = nextHomeTac;
      setHomeLiveTactics(nextHomeTac);
      if (isUserHome) setTactics(nextHomeTac);
    }
    if (awayChanged) {
      awayLiveTacticsRef.current = nextAwayTac;
      setAwayLiveTactics(nextAwayTac);
      if (!isUserHome) setTactics(nextAwayTac);
    }
    if (subOutChanged) {
      subbedOutPlayerIdsRef.current = nextSubbedOut;
      setSubbedOutPlayerIds(nextSubbedOut);
    }
    if (userSubEventsAdded > 0) {
      setSubCount(c => Math.min(5, c + userSubEventsAdded));
    }
  };

  const triggerRemainingResim = (
    atMinute: number,
    lockedEvts: MatchEvent[],
    currScore: [number, number]
  ) => {
    if (!homeClub || !awayClub || matchPhaseRef.current === 'finished' || atMinute >= 90) return;
    try {
      const resim = resimulateRemainingMatchFromMinute(
        atMinute,
        lockedEvts,
        currScore,
        fixture,
        homeClub,
        awayClub,
        homeLiveTacticsRef.current,
        awayLiveTacticsRef.current,
        simPlayers,
        {
          skipAutoSubsForClubId: getSkipAutoSubsClubId(),
          subbedOutPlayerIds: subbedOutPlayerIdsRef.current,
          initialHomeStarterIds: initialHomeStarterIdsRef.current,
          initialAwayStarterIds: initialAwayStarterIdsRef.current,
          fatigueRateMultiplier
        }
      );
      simulatedResultRef.current = resim;
      setSimulatedResult(resim);
    } catch (err) {
      console.error('triggerRemainingResim failed:', err);
      recordMatchDiagnostic({
        level: 'error',
        stage: 'resim',
        fixtureId: fixture.id,
        minute: atMinute,
        phase: matchPhaseRef.current,
        message: 'triggerRemainingResim failed',
        error: err
      });
      setIsPlaying(false);
      setMatchRuntimeError(tx('試合の再計算中にエラーが発生しました。進行状況は保持されています。', 'Match recalculation encountered an error. Progress is preserved.', 'Error al recalcular el partido.'));
    }
  };

  // Pause modals (Requirements 1 & 2) — Halftime pauses inline cleanly without a blocking overlay
  const [pausedByInstantSkip, setPausedByInstantSkip] = useState<boolean>(() => Boolean(resolvedInitialSnap?.pausedByInstantSkip));
  const pausedByInstantSkipRef = useRef<boolean>(Boolean(resolvedInitialSnap?.pausedByInstantSkip));
  const [showFulltimeModal, setShowFulltimeModal] = useState<boolean>(() => resolvedInitialSnap?.matchPhase === 'fulltime_pause');
  const [showEtHalftimeModal, setShowEtHalftimeModal] = useState<boolean>(() => resolvedInitialSnap?.matchPhase === 'et_halftime');
  const [showEtFulltimeModal, setShowEtFulltimeModal] = useState<boolean>(() => resolvedInitialSnap?.matchPhase === 'et_fulltime');
  const [showChampionshipCelebration, setShowChampionshipCelebration] = useState<boolean>(false);
  const [showRunnerUpModal, setShowRunnerUpModal] = useState<boolean>(false);

  // PK Shootout state (Requirement 1: 5 kicks + sudden death)
  const [pkState, setPkState] = useState<{
    homeKicks: (boolean | null)[];
    awayKicks: (boolean | null)[];
    homeKickers: string[];
    awayKickers: string[];
    stepIndex: number;
    homeScore: number;
    awayScore: number;
    isFinished: boolean;
  }>(() =>
    resolvedInitialSnap?.pkState
      ? resolvedInitialSnap.pkState
      : {
          homeKicks: [null, null, null, null, null],
          awayKicks: [null, null, null, null, null],
          homeKickers: [],
          awayKickers: [],
          stepIndex: 0,
          homeScore: 0,
          awayScore: 0,
          isFinished: false
        }
  );

  // In-match substitution selector
  const [subPlayerOffId, setSubPlayerOffId] = useState<string | null>(null);
  const [subPlayerOnId, setSubPlayerOnId] = useState<string | null>(null);
  const [formerClubInterviewAnswer, setFormerClubInterviewAnswer] = useState<number | null>(null);

  // Unified In-match incident modal state (Requirement 1: 負傷およびレッドカード発生時の即座一時停止)
  const [activeIncidentNotice, setActiveIncidentNotice] = useState<{
    id: string;
    minute: number;
    type: 'injury' | 'red_card' | 'second_yellow';
    player: Player | { id: string; name: string; position?: string; shirtNumber?: number; clubId?: string };
    clubId: string;
    clubName: string;
    isUserClub: boolean;
    injuryDetails?: {
      type: string;
      recoveryDays: number;
      returnDate: string;
      needsSub: boolean;
    };
    redCardDetails?: {
      isSecondYellow: boolean;
      reason: string;
    };
    event: MatchEvent;
  } | null>(null);
  const handledIncidentsRef = useRef<Set<string>>(
    new Set(resolvedInitialSnap?.handledIncidentKeys || [])
  );
  const [injurySubChoiceId, setInjurySubChoiceId] = useState<string | null>(null);

  const logsEndRef = useRef<HTMLDivElement>(null);

  const buildLiveSnapshot = (overrides?: Partial<LiveMatchSnapshot>): LiveMatchSnapshot | null => {
    const phase = overrides?.matchPhase ?? matchPhaseRef.current;
    if (phase === 'pre' || (phase as string) === 'finished' || hasCompletedMatchRef.current) {
      return null;
    }
    const sim = simulatedResultRef.current;
    const trimmedPlayers: Record<string, Player> = {};
    if (sim?.updatedPlayers) {
      const relevantIds = new Set<string>([
        ...(homeClub?.playerIds || []),
        ...(awayClub?.playerIds || []),
        ...initialHomeStarterIdsRef.current,
        ...initialAwayStarterIdsRef.current,
        ...(homeLiveTacticsRef.current?.lineup?.bench || []),
        ...(awayLiveTacticsRef.current?.lineup?.bench || []),
        ...((sim.fixture?.events || []).map((e: any) => e?.playerId).filter(Boolean) as string[]),
        ...((sim.fixture?.events || []).map((e: any) => e?.assistPlayerId).filter(Boolean) as string[])
      ]);
      relevantIds.forEach(pid => {
        const p = sim.updatedPlayers[pid];
        if (p) {
          const {
            seasonHistory: _sh,
            transferHistory: _th,
            marketValueHistory: _mh,
            skillHistory: _skh,
            negotiationHistory: _nh,
            competitionStats: _cs,
            preseasonStats: _ps,
            recentMatchDates: _rmd,
            gkAttributes: _gka,
            positionProficiency: _pp,
            ...compactPlayer
          } = p as any;
          trimmedPlayers[pid] = compactPlayer as Player;
        }
      });
    }
    let compactSimFixture = sim?.fixture;
    if (compactSimFixture?.stats?.liveRatingsByMinute) {
      const { liveRatingsByMinute: _ignoredLiveRatings, ...restStats } = compactSimFixture.stats;
      compactSimFixture = { ...compactSimFixture, stats: restStats };
    }
    return {
      fixtureId: fixture.id,
      fixture,
      matchDate: fixture.date || state.currentDate,
      matchPhase: phase as LiveMatchSnapshot['matchPhase'],
      minute: overrides?.minute ?? minuteRef.current,
      score: overrides?.score ?? [scoreRef.current[0], scoreRef.current[1]],
      revealedEvents: overrides?.revealedEvents ?? [...revealedEventsRef.current],
      simulatedResult: sim
        ? {
            fixture: compactSimFixture,
            updatedPlayers: trimmedPlayers
          }
        : null,
      homeLiveTactics: cloneTacticsDeep(homeLiveTacticsRef.current),
      awayLiveTactics: cloneTacticsDeep(awayLiveTacticsRef.current),
      initialHomeStarterIds: [...initialHomeStarterIdsRef.current],
      initialAwayStarterIds: [...initialAwayStarterIdsRef.current],
      subbedOutPlayerIds: [...subbedOutPlayerIdsRef.current],
      subCount: overrides?.subCount ?? subCount,
      handledIncidentKeys: Array.from(handledIncidentsRef.current),
      pkState: overrides?.pkState ?? pkState,
      pausedByInstantSkip: overrides?.pausedByInstantSkip ?? pausedByInstantSkipRef.current,
      inMatchMentality,
      autoSubEnabled: autoSubEnabledRef.current,
      savedAt: new Date().toISOString()
    };
  };

  const persistLiveSnapshot = (overrides?: Partial<LiveMatchSnapshot>, immediateDb = false) => {
    try {
      const currentMin = overrides?.minute ?? minuteRef.current;
      const shouldPersist = immediateDb || currentMin % 5 === 0;
      if (!shouldPersist) return;
      const snap = buildLiveSnapshot(overrides);
      if (!snap) return;
      saveActiveLiveMatchSync(snap);
      if (onPersistLiveMatch && immediateDb) {
        onPersistLiveMatch(snap, true);
      }
    } catch (err) {
      recordMatchDiagnostic({
        level: 'warn',
        stage: 'live_save',
        fixtureId: fixture.id,
        minute: minuteRef.current,
        phase: matchPhaseRef.current,
        message: 'persistLiveSnapshot failed cleanly',
        error: err
      });
    }
  };

  const persistLiveSnapshotRef = useRef(persistLiveSnapshot);
  persistLiveSnapshotRef.current = persistLiveSnapshot;

  useEffect(() => {
    const flushLive = () => {
      if (!hasCompletedMatchRef.current && matchPhaseRef.current !== 'pre' && matchPhaseRef.current !== 'finished') {
        persistLiveSnapshotRef.current(undefined, true);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushLive();
      }
    };
    window.addEventListener('pagehide', flushLive);
    window.addEventListener('beforeunload', flushLive);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushLive);
      window.removeEventListener('beforeunload', flushLive);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Complete match once per fixture and evaluate championship / runner up if final
  const handleCompleteMatch = (
    explicitScore?: [number, number],
    explicitEvents?: MatchEvent[],
    customPenaltyShootout?: { homeScore: number; awayScore: number; winnerClubId?: string; kickers?: any[] }
  ) => {
    if (hasCompletedMatchRef.current) return;
    hasCompletedMatchRef.current = true;
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
    setActiveHighlightEvent(null);
    isHighlightPausedRef.current = false;
    markLiveMatchClearedSync(fixture.id);
    saveActiveLiveMatchSync(null);
    if (onPersistLiveMatch) {
      onPersistLiveMatch(null, false);
    }
    setShowResumeInterstitial(false);
    setIsPlaying(false);
    setMatchPhase('finished');
    matchPhaseRef.current = 'finished';

    const finalScore: [number, number] = explicitScore || scoreRef.current;
    const finalEvents: MatchEvent[] = explicitEvents || revealedEventsRef.current;

    scoreRef.current = finalScore;
    revealedEventsRef.current = finalEvents;
    setCurrentScore(finalScore);
    setRevealedEvents(finalEvents);

    try {
      const activeSim = simulatedResultRef.current || simulatedResult;
      if (activeSim && homeClub && awayClub) {
        const isQuarterOrSemi = Boolean(
          (fixture.round && (
            fixture.round.includes('準') || 
            fixture.round.includes('Quarter') || 
            fixture.round.includes('Semi') || 
            fixture.round.includes('Play-off') ||
            fixture.round.includes('1/4') ||
            fixture.round.includes('1/2')
          ))
        );
        const isFinal = !isQuarterOrSemi && Boolean(
          fixture.isFinal ||
          fixture.round === '決勝' ||
          fixture.round === 'Final' ||
          (fixture.round && fixture.round.endsWith('決勝') && !fixture.round.includes('準'))
        );
        const finalPk = customPenaltyShootout;

        const outcome = determineMatchOutcome({
          homeClubId: homeClub.id,
          awayClubId: awayClub.id,
          homeScore: finalScore[0],
          awayScore: finalScore[1],
          penaltyShootout: finalPk
        });

        const effectiveSeed =
          activeSim.fixture.matchSeed ??
          fixture.matchSeed ??
          hashStringToNumber(`${fixture.id}_${homeClub.id}_${awayClub.id}_${fixture.date || '2026-08-01'}`);

        // Prepare clean scoped registry preserving any explicit in-match medical injury diagnosis recorded live
        const registryForFinal: Record<string, Player> = { ...simPlayers };
        Object.entries(activeSim.updatedPlayers || {}).forEach(([pId, up]: [string, any]) => {
          if (up?.injury?.isInjured && registryForFinal[pId] && !registryForFinal[pId].injury?.isInjured) {
            registryForFinal[pId] = {
              ...registryForFinal[pId],
              injuryStatus: up.injuryStatus,
              injuryStartDate: up.injuryStartDate,
              injuryReturnDate: up.injuryReturnDate,
              injuryType: up.injuryType,
              injuryDaysRemaining: up.injuryDaysRemaining,
              injury: up.injury,
              squadStatus: up.squadStatus
            };
          }
        });

        const finalized = finalizeMatchResultAndPlayerStats({
          fixture: activeSim.fixture,
          homeClub,
          awayClub,
          initialHomeStarterIds: initialHomeStarterIdsRef.current,
          initialAwayStarterIds: initialAwayStarterIdsRef.current,
          homeTactics: homeLiveTacticsRef.current,
          awayTactics: awayLiveTacticsRef.current,
          events: finalEvents,
          homeScore: finalScore[0],
          awayScore: finalScore[1],
          extraTimePlayed: minuteRef.current > 90 || activeSim.fixture.extraTimePlayed,
          penaltyShootout: finalPk as any,
          playersRegistry: registryForFinal,
          rng: createPRNG(effectiveSeed),
          homePossession: activeSim.fixture.stats?.possession,
          homeShots: activeSim.fixture.stats?.shots?.[0],
          awayShots: activeSim.fixture.stats?.shots?.[1],
          homeShotsOnTarget: activeSim.fixture.stats?.shotsOnTarget?.[0],
          awayShotsOnTarget: activeSim.fixture.stats?.shotsOnTarget?.[1],
          homeCorners: activeSim.fixture.stats?.corners?.[0],
          awayCorners: activeSim.fixture.stats?.corners?.[1],
          homeFouls: activeSim.fixture.stats?.fouls?.[0],
          awayFouls: activeSim.fixture.stats?.fouls?.[1],
          fatigueRateMultiplier,
          returnDeltaPlayersOnly: true
        });

        const finalFixture: MatchFixture = {
          ...finalized.fixture,
          status: 'finished',
          homeScore: finalScore[0],
          awayScore: finalScore[1],
          winnerClubId: outcome.winnerClubId,
          resultType: outcome.resultType,
          extraTimePlayed: minuteRef.current > 90 || activeSim.fixture.extraTimePlayed,
          penaltyShootout: finalPk,
          events: finalEvents,
          isResultApplied: false
        };

        completedFinalFixtureRef.current = finalFixture;
        completedUpdatedPlayersRef.current = finalized.updatedPlayers;
        simulatedResultRef.current = { fixture: finalFixture, updatedPlayers: finalized.updatedPlayers };
        setSimulatedResult({ fixture: finalFixture, updatedPlayers: finalized.updatedPlayers });
        recordMatchDiagnostic({
          level: 'info',
          stage: 'complete',
          fixtureId: fixture.id,
          minute: minuteRef.current,
          phase: 'finished',
          playerCount: Object.keys(finalized.updatedPlayers || {}).length,
          message: `Completed match ${finalScore[0]}-${finalScore[1]}`
        });
        try {
          onFinishMatch(finalFixture, finalized.updatedPlayers);
        } catch (err) {
          console.error('Failed to persist completed match state:', err);
          recordMatchDiagnostic({
            level: 'error',
            stage: 'complete',
            fixtureId: fixture.id,
            message: 'onFinishMatch threw',
            error: err
          });
        }

        if (isFinal) {
          if (outcome.winnerClubId === effectiveUserClubId) {
            setShowChampionshipCelebration(true);
          } else if (outcome.winnerClubId) {
            setShowRunnerUpModal(true);
          }
        }
      }
    } catch (err) {
      console.error('handleCompleteMatch unexpected error:', err);
      recordMatchDiagnostic({
        level: 'error',
        stage: 'complete',
        fixtureId: fixture.id,
        minute: minuteRef.current,
        message: 'handleCompleteMatch unexpected error',
        error: err
      });
      setMatchRuntimeError(tx('試合結果の確定処理中にエラーが発生しました。セーブデータは保護されています。', 'An error occurred while finalizing match stats. Your save is safe.', 'Ocurrió un error al finalizar el partido. Tu partida está segura.'));
    }
  };

  // Initialize simulation pool on mount / fixture switch (StrictMode-safe: preserve hydrated live match on reload!)
  useEffect(() => {
    if (isFixtureAlreadyFinished) {
      hasCompletedMatchRef.current = true;
      return;
    }
    if (restoredFixtureIdRef.current === fixture.id && simulatedResultRef.current) {
      recordMatchDiagnostic({
        level: 'info',
        stage: 'restore',
        fixtureId: fixture.id,
        minute: minuteRef.current,
        phase: matchPhaseRef.current,
        playerCount: Object.keys(simPlayers).length,
        message: `Restored mid-match snapshot at ${minuteRef.current}' (${matchPhaseRef.current})`
      });
      return;
    }
    restoredFixtureIdRef.current = null;
    hasCompletedMatchRef.current = false;
    minuteRef.current = 0;
    if (!homeClub || !awayClub) {
      recordMatchDiagnostic({
        level: 'error',
        stage: 'view_mount',
        fixtureId: fixture.id,
        message: `Missing club entity on match mount: home=${fixture.homeClubId} away=${fixture.awayClubId}`
      });
      return;
    }
    try {
      const homeTac = homeLiveTacticsRef.current;
      const awayTac = awayLiveTacticsRef.current;

      const result = simulateFullMatch(fixture, homeClub, awayClub, homeTac, awayTac, simPlayers, undefined, {
        skipAutoSubsForClubId: getSkipAutoSubsClubId(),
        initialHomeStarterIds: initialHomeStarterIdsRef.current,
        initialAwayStarterIds: initialAwayStarterIdsRef.current,
        fatigueRateMultiplier,
        returnDeltaPlayersOnly: true,
        homePreferredFormation: homeClub.id === state.userClubId ? state.manager?.preferredFormation : undefined,
        awayPreferredFormation: awayClub.id === state.userClubId ? state.manager?.preferredFormation : undefined
      });
      simulatedResultRef.current = result;
      setSimulatedResult(result);
      recordMatchDiagnostic({
        level: 'info',
        stage: 'view_mount',
        fixtureId: fixture.id,
        playerCount: Object.keys(simPlayers).length,
        message: `Initialized match sim (${homeClub.id} vs ${awayClub.id})`
      });
    } catch (err) {
      console.error('Initial match simulation failed:', err);
      recordMatchDiagnostic({
        level: 'error',
        stage: 'view_mount',
        fixtureId: fixture.id,
        playerCount: Object.keys(simPlayers).length,
        message: 'Initial simulateFullMatch failed',
        error: err
      });
      setMatchRuntimeError(tx('試合の初期化中に問題が発生しました。', 'Failed to initialize match simulation.', 'Error al inicializar la simulación del partido.'));
    }
  }, [fixture.id]);

  const isHighlightPausedRef = useRef<boolean>(false);

  // Helper to trigger incident pause and modal
  const triggerIncidentPause = (e: MatchEvent, eventMin: number) => {
    const key = `${e.minute}_${e.type}_${e.playerId || 'unknown'}`;
    if (handledIncidentsRef.current.has(key)) return false;
    handledIncidentsRef.current.add(key);

    isHighlightPausedRef.current = false;
    setIsPlaying(false);

    const isUserTeam = e.clubId === effectiveUserClubId;
    const targetClub = (homeClub && e.clubId === homeClub.id ? homeClub : awayClub && e.clubId === awayClub.id ? awayClub : state.clubs?.[e.clubId]);
    const p = simPlayers[e.playerId || ''] || simulatedResult?.updatedPlayers?.[e.playerId || ''] || {
      id: e.playerId || 'unknown',
      name: e.playerName ? localizePlayer(e.playerName) : tx('選手', 'Player', 'Jugador'),
      position: 'MF',
      shirtNumber: 10,
      clubId: e.clubId
    };
    const updatedP = simulatedResult?.updatedPlayers?.[e.playerId || ''] || p;

    if (e.type === 'injury') {
      const injuryType = updatedP?.injury?.type || '足首捻挫';
      const recoveryDays = updatedP?.injury?.recoveryDays || 14;
      const returnDate = updatedP?.injury?.returnDate || tx('未定', 'TBD', 'Por definir');

      setActiveIncidentNotice({
        id: key,
        minute: eventMin,
        type: 'injury',
        player: p,
        clubId: e.clubId,
        clubName: targetClub?.name || tx('チーム', 'Team', 'Equipo'),
        isUserClub: isUserTeam,
        injuryDetails: {
          type: injuryType,
          recoveryDays,
          returnDate,
          needsSub: true
        },
        event: e
      });
      setInjurySubChoiceId(null);
      return true;
    } else if (e.type === 'red_card' || e.type === 'second_yellow') {
      const isSecondYellow = e.type === 'second_yellow';
      const reason = isSecondYellow
        ? tx('累積警告（イエローカード2枚目）による退場', 'Sent off for a second yellow card', 'Expulsado por doble tarjeta amarilla')
        : tx('危険なプレーによる直接レッドカード', 'Direct red card for a dangerous challenge', 'Tarjeta roja directa por entrada peligrosa');

      setActiveIncidentNotice({
        id: key,
        minute: eventMin,
        type: e.type,
        player: p,
        clubId: e.clubId,
        clubName: targetClub?.name || tx('チーム', 'Team', 'Equipo'),
        isUserClub: isUserTeam,
        redCardDetails: {
          isSecondYellow,
          reason
        },
        event: e
      });
      return true;
    }
    return false;
  };

  // Timer loop for paced live match simulation (StrictMode-safe: zero side effects inside React state updaters)
  useEffect(() => {
    if (!isPlaying || !homeClub || !awayClub) return;

    const intervalTime =
      matchViewMode === 'highlights_only'
        ? 45
        : simSpeed === 4
        ? 300
        : simSpeed === 2
        ? 600
        : 1200;

    const interval = setInterval(() => {
      try {
        if (isHighlightPausedRef.current || hasCompletedMatchRef.current) return;
        const activePhase = matchPhaseRef.current;
        if (activePhase === 'pre' || activePhase === 'finished') return;

        const nextMin = minuteRef.current + 1;
        minuteRef.current = nextMin;
        setMinute(nextMin);

        // Check for events in this minute
        const activeSimEvents = simulatedResultRef.current?.fixture?.events;
        let hadMajorEvent = false;
        if (activeSimEvents) {
          const newEvents = activeSimEvents.filter((e: MatchEvent) => e.minute === nextMin);
          if (newEvents.length > 0) {
            const incident = newEvents.find((e: MatchEvent) =>
              (e.type === 'injury' || e.type === 'red_card' || e.type === 'second_yellow') &&
              !handledIncidentsRef.current.has(`${e.minute}_${e.type}_${e.playerId || 'unknown'}`)
            );

            revealedEventsRef.current = [...revealedEventsRef.current, ...newEvents];
            setRevealedEvents(revealedEventsRef.current);
            applyEventsToLiveTactics(newEvents);
            newEvents.forEach((e: MatchEvent) => {
              if (isRegularGoal(e)) {
                hadMajorEvent = true;
                if (e.clubId === homeClub.id) {
                  scoreRef.current = [scoreRef.current[0] + 1, scoreRef.current[1]];
                } else {
                  scoreRef.current = [scoreRef.current[0], scoreRef.current[1] + 1];
                }
                setCurrentScore(scoreRef.current);

                isHighlightPausedRef.current = true;
                setActiveHighlightEvent(e);
                if (highlightTimerRef.current !== null) {
                  window.clearTimeout(highlightTimerRef.current);
                }
                const pauseDuration = simSpeed === 4 ? 900 : simSpeed === 2 ? 1800 : 3600;
                highlightTimerRef.current = window.setTimeout(() => {
                  highlightTimerRef.current = null;
                  setActiveHighlightEvent(null);
                  isHighlightPausedRef.current = false;
                }, pauseDuration);
              } else if (
                e.type === 'yellow_card' ||
                e.type === 'red_card' ||
                e.type === 'second_yellow' ||
                e.type === 'injury' ||
                e.type === 'sub' ||
                e.type === 'save' ||
                e.type === 'woodwork' ||
                e.type === 'big_chance' ||
                e.type === 'penalty'
              ) {
                hadMajorEvent = true;
              }
            });

            if (incident) {
              triggerIncidentPause(incident, nextMin);
              persistLiveSnapshotRef.current({ minute: nextMin }, true);
              return;
            }
          }
        }

        // Halftime at 45' (inline non-blocking pause)
        if (nextMin === 45 && activePhase === 'first_half') {
          minuteRef.current = 45;
          setMinute(45);
          setIsPlaying(false);
          setMatchPhase('halftime');
          matchPhaseRef.current = 'halftime';
          persistLiveSnapshotRef.current({ matchPhase: 'halftime', minute: 45 }, true);
          return;
        }

        // Pause Point ①: Full time at 90'
        if (nextMin === 90 && activePhase === 'second_half') {
          minuteRef.current = 90;
          setMinute(90);
          setIsPlaying(false);
          const { requiresDecider, isTwoLeggedSecondLeg } = isMatchRequiringDecider(fixture);
          let isTiedAt90 = false;
          if (requiresDecider) {
            if (isTwoLeggedSecondLeg && fixture.leg1Score) {
              const aggHome = (fixture.leg1Score.awayScore ?? fixture.leg1Score.away ?? 0) + scoreRef.current[0];
              const aggAway = (fixture.leg1Score.homeScore ?? fixture.leg1Score.home ?? 0) + scoreRef.current[1];
              isTiedAt90 = (aggHome === aggAway);
            } else {
              isTiedAt90 = (scoreRef.current[0] === scoreRef.current[1]);
            }
          }

          if (isTiedAt90) {
            setMatchPhase('fulltime_pause');
            matchPhaseRef.current = 'fulltime_pause';
            setShowFulltimeModal(true);
            persistLiveSnapshotRef.current({ matchPhase: 'fulltime_pause', minute: 90 }, true);
          } else {
            handleCompleteMatch(scoreRef.current, revealedEventsRef.current);
          }
          return;
        }

        // Pause Point ②: Extra time halftime at 105'
        if (nextMin === 105 && activePhase === 'extra_first') {
          minuteRef.current = 105;
          setMinute(105);
          setIsPlaying(false);
          setMatchPhase('et_halftime');
          matchPhaseRef.current = 'et_halftime';
          setShowEtHalftimeModal(true);
          persistLiveSnapshotRef.current({ matchPhase: 'et_halftime', minute: 105 }, true);
          return;
        }

        // Pause Point ③: Extra time full time at 120'
        if (nextMin >= 120 && activePhase === 'extra_second') {
          minuteRef.current = 120;
          setMinute(120);
          setIsPlaying(false);
          const { requiresDecider, isTwoLeggedSecondLeg } = isMatchRequiringDecider(fixture);
          let stillTiedAfterET = false;
          if (requiresDecider) {
            if (isTwoLeggedSecondLeg && fixture.leg1Score) {
              const aggHome = (fixture.leg1Score.awayScore ?? fixture.leg1Score.away ?? 0) + scoreRef.current[0];
              const aggAway = (fixture.leg1Score.homeScore ?? fixture.leg1Score.home ?? 0) + scoreRef.current[1];
              stillTiedAfterET = (aggHome === aggAway);
            } else {
              stillTiedAfterET = (scoreRef.current[0] === scoreRef.current[1]);
            }
          }

          if (stillTiedAfterET) {
            setMatchPhase('et_fulltime');
            matchPhaseRef.current = 'et_fulltime';
            setShowEtFulltimeModal(true);
            persistLiveSnapshotRef.current({ matchPhase: 'et_fulltime', minute: 120 }, true);
          } else {
            handleCompleteMatch(scoreRef.current, revealedEventsRef.current);
          }
          return;
        }

        // Persist strictly at key milestones or every 5 match minutes (never every 180ms tick)
        if (hadMajorEvent || nextMin % 5 === 0) {
          persistLiveSnapshotRef.current({ minute: nextMin }, hadMajorEvent);
        }
      } catch (err) {
        console.error('Match tick error handled safely:', err);
        setIsPlaying(false);
        recordMatchDiagnostic({
          level: 'error',
          stage: 'tick',
          fixtureId: fixture.id,
          minute: minuteRef.current,
          phase: matchPhaseRef.current,
          message: 'Match simulation tick error',
          error: err
        });
        setMatchRuntimeError(tx('試合進行中にエラーが発生したため一時停止しました。', 'Match simulation paused due to an error. Your progress is preserved.', 'La simulación se pausó por un error.'));
      }
    }, intervalTime);

    return () => clearInterval(interval);
  }, [isPlaying, simSpeed, matchViewMode, matchPhase, homeClub?.id, awayClub?.id]);

  // Auto scroll commentary
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [revealedEvents]);

  const [eligibilityResult, setEligibilityResult] = useState<MatchEligibilityCheckResult | null>(() => {
    return finalMatchEligibilityCheck(
      tactics.lineup.starters.map(s => s.playerId),
      tactics.lineup.bench,
      effectiveUserClubId,
      simPlayers,
      state.currentDate,
      fixture.competition,
      eligibilityOptions
    );
  });
  const [dateAlert, setDateAlert] = useState<string | null>(null);

  const handleAutoReplaceIneligible = () => {
    const res = autoReplaceIneligiblePlayers(
      tactics.lineup.starters.map(s => s.playerId),
      tactics.lineup.bench,
      effectiveUserClubId,
      simPlayers,
      state.currentDate,
      fixture.competition,
      calledUpNationalIdsSet,
      isNationalMatch ? { isNationalMatch: true, eligiblePoolIds: ntEntities?.calledUpUserIds, maxBenchSize: 15 } : undefined
    );

    const newStarters = res.starters.map((pId, idx) => ({
      ...tactics.lineup.starters[idx],
      playerId: pId
    }));

    const newTactics: TeamTactics = {
      ...tactics,
      lineup: {
        ...tactics.lineup,
        starters: newStarters,
        bench: res.bench
      }
    };

    // Match-specific change updates B only; permanent A stays untouched unless explicitly saved.
    syncUserAndLiveTactics(newTactics, matchPhase === 'pre');
    setSavedPreMatchFormation(false);

    if (matchPhase === 'pre' && homeClub && awayClub) {
      const resSim = simulateFullMatch(
        fixture,
        homeClub,
        awayClub,
        homeLiveTacticsRef.current,
        awayLiveTacticsRef.current,
        simPlayers,
        undefined,
        {
          skipAutoSubsForClubId: getSkipAutoSubsClubId(),
          initialHomeStarterIds: initialHomeStarterIdsRef.current,
          initialAwayStarterIds: initialAwayStarterIdsRef.current,
          fatigueRateMultiplier
        }
      );
      simulatedResultRef.current = resSim;
      setSimulatedResult(resSim);
    }

    const check = finalMatchEligibilityCheck(
      res.starters,
      res.bench,
      effectiveUserClubId,
      simPlayers,
      state.currentDate,
      fixture.competition,
      eligibilityOptions
    );
    setEligibilityResult(check.isEligible ? null : check);
  };

  const handleStartKickoff = () => {
    try {
      if (!homeClub || !awayClub) {
        setMatchRuntimeError(tx('対戦クラブのデータが見つかりませんでした。', 'Match club data could not be loaded.', 'No se encontraron los datos de los clubes.'));
        return;
      }
      // 1. Match date check (Requirement 12)
      if (fixture.date > state.currentDate) {
        setDateAlert(
          tx(
            `この試合はまだ開始できません。(試合予定日: ${fixture.date} / 現在ゲーム日: ${state.currentDate})`,
            `This match cannot start yet. (Scheduled: ${fixture.date} / Current Date: ${state.currentDate})`,
            `Este partido aún no puede comenzar. (Fecha programada: ${fixture.date} / Fecha actual: ${state.currentDate})`
          )
        );
        return;
      }
      setDateAlert(null);

      // 2. FINAL_MATCH_ELIGIBILITY_CHECK (Requirement 1, 9, 10)
      const check = finalMatchEligibilityCheck(
        tactics.lineup.starters.map(s => s.playerId),
        tactics.lineup.bench,
        effectiveUserClubId,
        simPlayers,
        state.currentDate,
        fixture.competition,
        eligibilityOptions
      );

      if (!check.isEligible) {
        setEligibilityResult(check);
        return;
      }

      // Ensure simulation pool exists before kickoff
      if (!simulatedResultRef.current) {
        const result = simulateFullMatch(fixture, homeClub, awayClub, homeLiveTacticsRef.current, awayLiveTacticsRef.current, simPlayers, undefined, {
          skipAutoSubsForClubId: getSkipAutoSubsClubId(),
          initialHomeStarterIds: initialHomeStarterIdsRef.current,
          initialAwayStarterIds: initialAwayStarterIdsRef.current,
          fatigueRateMultiplier,
          returnDeltaPlayersOnly: true,
          homePreferredFormation: homeClub.id === state.userClubId ? state.manager?.preferredFormation : undefined,
          awayPreferredFormation: awayClub.id === state.userClubId ? state.manager?.preferredFormation : undefined
        });
        simulatedResultRef.current = result;
        setSimulatedResult(result);
      }

      setEligibilityResult(null);
      setMatchRuntimeError(null);
      setMatchPhase('first_half');
      matchPhaseRef.current = 'first_half';
      setIsPlaying(true);
      recordMatchDiagnostic({
        level: 'info',
        stage: 'kickoff',
        fixtureId: fixture.id,
        minute: 0,
        phase: 'first_half',
        playerCount: Object.keys(simPlayers).length,
        message: 'Kickoff started'
      });
      persistLiveSnapshotRef.current({ matchPhase: 'first_half', minute: 0 }, true);
    } catch (err) {
      console.error('handleStartKickoff error:', err);
      recordMatchDiagnostic({
        level: 'error',
        stage: 'kickoff',
        fixtureId: fixture.id,
        message: 'handleStartKickoff failed',
        error: err
      });
      setMatchRuntimeError(tx('キックオフ開始処理でエラーが発生しました。', 'An error occurred at kickoff.', 'Error al iniciar el partido.'));
    }
  };

  // Mode C: Instant Result — runs full simulation engine and jumps straight to final result (or ET prompt if tied in knockout)
  const handleInstantResultMatch = () => {
    try {
      if (!homeClub || !awayClub) return;
      if (fixture.date > state.currentDate) {
        setDateAlert(
          tx(
            `この試合はまだ開始できません。(試合予定日: ${fixture.date} / 現在ゲーム日: ${state.currentDate})`,
            `This match cannot start yet. (Scheduled: ${fixture.date} / Current Date: ${state.currentDate})`,
            `Este partido aún no puede comenzar. (Fecha programada: ${fixture.date} / Fecha actual: ${state.currentDate})`
          )
        );
        return;
      }
      const targetClubObj = isUserHome ? homeClub : awayClub;
      const rotatedTactics = autoArrangeTacticsLineup(
        tactics,
        isNationalMatch ? Array.from(ntEntities?.calledUpUserIds || targetClubObj.playerIds) : targetClubObj.playerIds,
        simPlayers,
        'balanced',
        {
          currentDate: state.currentDate,
          competition: fixture.competition,
          excludedPlayerIds: isNationalMatch ? [] : Array.from(calledUpNationalIdsSet),
          maxBenchSize: isNationalMatch ? 15 : 9
        }
      );

      if (isUserHome) {
        homeLiveTacticsRef.current = rotatedTactics;
        initialHomeStarterIdsRef.current = rotatedTactics.lineup.starters.map(s => s.playerId).filter(Boolean);
      } else {
        awayLiveTacticsRef.current = rotatedTactics;
        initialAwayStarterIdsRef.current = rotatedTactics.lineup.starters.map(s => s.playerId).filter(Boolean);
      }
      if (!isNationalMatch && onUpdateTactics) {
        onUpdateTactics(rotatedTactics);
      }
      simulatedResultRef.current = null;

      const check = finalMatchEligibilityCheck(
        rotatedTactics.lineup.starters.map(s => s.playerId),
        rotatedTactics.lineup.bench,
        effectiveUserClubId,
        simPlayers,
        state.currentDate,
        fixture.competition,
        eligibilityOptions
      );
      if (!check.isEligible) {
        setEligibilityResult(check);
        return;
      }
      setEligibilityResult(null);
      setDateAlert(null);
      setMatchRuntimeError(null);

      const fullRes = simulateFullMatch(
        fixture,
        homeClub,
        awayClub,
        homeLiveTacticsRef.current,
        awayLiveTacticsRef.current,
        simPlayers,
        undefined,
        {
          skipAutoSubsForClubId: getSkipAutoSubsClubId(),
          initialHomeStarterIds: initialHomeStarterIdsRef.current,
          initialAwayStarterIds: initialAwayStarterIdsRef.current,
          fatigueRateMultiplier,
          returnDeltaPlayersOnly: false
        }
      );
      simulatedResultRef.current = fullRes;
      setSimulatedResult(fullRes);

      const isNonPkMatchEvent = (e: MatchEvent) =>
        !(e.type === 'penalty' && e.description && e.description.includes('PK戦決着'));
      const allFullEvents = (fullRes.fixture.events || []).filter(isNonPkMatchEvent);
      applyEventsToLiveTactics(allFullEvents);
      let hScore = typeof fullRes.fixture.homeScore === 'number' ? fullRes.fixture.homeScore : 0;
      let aScore = typeof fullRes.fixture.awayScore === 'number' ? fullRes.fixture.awayScore : 0;
      if (typeof fullRes.fixture.homeScore !== 'number' || typeof fullRes.fixture.awayScore !== 'number') {
        hScore = 0;
        aScore = 0;
        allFullEvents.forEach((e: MatchEvent) => {
          if (isRegularGoal(e)) {
            if (e.clubId === homeClub.id) hScore++;
            else aScore++;
          }
        });
      }

      const maxEvMinute = allFullEvents.reduce((acc: number, e: MatchEvent) => Math.max(acc, e.minute || 0), 90);
      const finalMin = fullRes.fixture.extraTimePlayed || maxEvMinute > 90 ? 120 : 90;

      scoreRef.current = [hScore, aScore];
      revealedEventsRef.current = allFullEvents;
      setCurrentScore([hScore, aScore]);
      setRevealedEvents(allFullEvents);
      minuteRef.current = finalMin;
      setMinute(finalMin);
      setIsPlaying(false);

      handleCompleteMatch([hScore, aScore], allFullEvents, fullRes.fixture.penaltyShootout);
    } catch (err) {
      console.error('handleInstantResultMatch failed:', err);
      setMatchRuntimeError(tx('試合結果処理中にエラーが発生しました。', 'Failed to compute instant match result.'));
    }
  };

  const handleResumeSecondHalf = (resumeSkipIfActive: boolean = true) => {
    const shouldResumeSkip = resumeSkipIfActive && pausedByInstantSkipRef.current;
    pausedByInstantSkipRef.current = false;
    setPausedByInstantSkip(false);
    minuteRef.current = 45;
    setMinute(45);
    setMatchPhase('second_half');
    matchPhaseRef.current = 'second_half';
    persistLiveSnapshotRef.current({ matchPhase: 'second_half', minute: 45, pausedByInstantSkip: false }, true);
    if (shouldResumeSkip) {
      handleInstantSkip({ overrideMinute: 45, resumeFromHalftime: true });
    } else {
      setIsPlaying(true);
    }
  };

  const handleStartExtraFirstHalf = () => {
    setShowFulltimeModal(false);
    setMatchPhase('extra_first');
    matchPhaseRef.current = 'extra_first';
    setIsPlaying(true);
    persistLiveSnapshotRef.current({ matchPhase: 'extra_first' }, true);
  };

  const handleStartExtraSecondHalf = () => {
    setShowEtHalftimeModal(false);
    setMatchPhase('extra_second');
    matchPhaseRef.current = 'extra_second';
    setIsPlaying(true);
    persistLiveSnapshotRef.current({ matchPhase: 'extra_second' }, true);
  };

  const handleStartPenaltyShootout = () => {
    setShowEtFulltimeModal(false);
    setMatchPhase('penalty_shootout');
    matchPhaseRef.current = 'penalty_shootout';
    const homePlayersOnPitch = homeLiveTacticsRef.current.lineup.starters
      .map(s => simPlayers[s.playerId])
      .filter(p => p && p.position !== 'GK');
    const awayPlayersOnPitch = awayLiveTacticsRef.current.lineup.starters
      .map(s => simPlayers[s.playerId])
      .filter(p => p && p.position !== 'GK');
    const homeShooters = homePlayersOnPitch.map(p => p.name).slice(0, 5);
    const awayShooters = awayPlayersOnPitch.map(p => p.name).slice(0, 5);
    const nextPkState = {
      homeKicks: [null, null, null, null, null],
      awayKicks: [null, null, null, null, null],
      homeKickers: homeShooters,
      awayKickers: awayShooters,
      stepIndex: 0,
      homeScore: 0,
      awayScore: 0,
      isFinished: false
    };
    setPkState(nextPkState);
    persistLiveSnapshotRef.current({ matchPhase: 'penalty_shootout', pkState: nextPkState }, true);
  };

  const handleInstantPkShootout = () => {
    if (!homeClub || !awayClub) return;
    try {
      let pHome = 0;
      let pAway = 0;
      const hKicks: boolean[] = [];
      const aKicks: boolean[] = [];
      const homeKickersPool = homeLiveTacticsRef.current.lineup.starters
        .map(s => simPlayers[s.playerId])
        .filter(p => p && p.position !== 'GK');
      const awayKickersPool = awayLiveTacticsRef.current.lineup.starters
        .map(s => simPlayers[s.playerId])
        .filter(p => p && p.position !== 'GK');
      const kickers: Array<{ clubId: string; playerId: string; playerName: string; scored: boolean }> = [];

      const recordKick = (isHome: boolean, idx: number, scored: boolean) => {
        const pool = isHome ? homeKickersPool : awayKickersPool;
        const fallbackNames = isHome ? pkState.homeKickers : pkState.awayKickers;
        const p = pool[idx % Math.max(1, pool.length)];
        kickers.push({
          clubId: isHome ? homeClub.id : awayClub.id,
          playerId: p?.id || `${isHome ? 'h' : 'a'}_pk_${idx}`,
          playerName: p?.name || fallbackNames[idx] || tx(`キッカー ${idx + 1}`, `Taker ${idx + 1}`, `Lanzador ${idx + 1}`),
          scored
        });
      };

      for (let k = 0; k < 5; k++) {
        const hSucc = Math.random() < 0.76;
        if (hSucc) pHome++;
        hKicks.push(hSucc);
        recordKick(true, k, hSucc);

        const remainingH = 4 - k;
        const remainingA = 5 - k;
        if (pAway > pHome + remainingH || pHome > pAway + remainingA) {
          break;
        }

        const aSucc = Math.random() < 0.76;
        if (aSucc) pAway++;
        aKicks.push(aSucc);
        recordKick(false, k, aSucc);

        if (pHome > pAway + (4 - k) || pAway > pHome + (4 - k)) {
          break;
        }
      }
      let sdRound = 5;
      while (pHome === pAway) {
        const hSucc = Math.random() < 0.70;
        const aSucc = sdRound > 20 && hSucc ? false : Math.random() < 0.70;
        if (hSucc) pHome++;
        if (aSucc) pAway++;
        hKicks.push(hSucc);
        aKicks.push(aSucc);
        recordKick(true, sdRound, hSucc);
        recordKick(false, sdRound, aSucc);
        sdRound++;
        if (pHome !== pAway) break;
      }

      const pkWinnerClubId = pHome > pAway ? homeClub.id : awayClub.id;
      const pkWinnerClub = pHome > pAway ? homeClub : awayClub;
      const pkSummaryEvent: MatchEvent = {
        minute: 120,
        type: 'penalty',
        clubId: pkWinnerClubId,
        playerId: '',
        playerName: pkWinnerClub.name,
        description: `【PK戦決着】PK戦 (${pHome} - ${pAway}) により${pkWinnerClub.name}の勝利が決定！`
      };
      const finalEventsWithPk = [...revealedEventsRef.current, pkSummaryEvent];

      setPkState({
        homeKicks: hKicks,
        awayKicks: aKicks,
        homeKickers: pkState.homeKickers,
        awayKickers: pkState.awayKickers,
        stepIndex: hKicks.length * 2,
        homeScore: pHome,
        awayScore: pAway,
        isFinished: true
      });
      handleCompleteMatch(scoreRef.current, finalEventsWithPk, {
        homeScore: pHome,
        awayScore: pAway,
        winnerClubId: pkWinnerClubId,
        kickers
      });
    } catch (err) {
      console.error('handleInstantPkShootout failed:', err);
      recordMatchDiagnostic({
        level: 'error',
        stage: 'complete',
        fixtureId: fixture.id,
        minute: 120,
        phase: 'penalty_shootout',
        message: 'handleInstantPkShootout failed',
        error: err
      });
      setMatchRuntimeError(tx('PK戦の処理中にエラーが発生しました。', 'An error occurred during the penalty shootout.', 'Error en la tanda de penaltis.'));
    }
  };

  // Skip simulation to end of current phase (respects instantSkipStopAtHalftime & auto-sub setting)
  const handleInstantSkip = (skipOpts?: { overrideMinute?: number; resumeFromHalftime?: boolean }) => {
    if (!homeClub || !awayClub) return;
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
    setActiveHighlightEvent(null);
    isHighlightPausedRef.current = false;
    try {
    const effectiveMin = skipOpts?.overrideMinute ?? minute;

    if (matchPhaseRef.current === 'pre' && !skipOpts?.resumeFromHalftime) {
      if (fixture.date > state.currentDate) {
        setDateAlert(
          tx(
            `この試合はまだ開始できません。(試合予定日: ${fixture.date} / 現在ゲーム日: ${state.currentDate})`,
            `This match cannot start yet. (Scheduled: ${fixture.date} / Current Date: ${state.currentDate})`,
            `Este partido aún no puede comenzar. (Fecha programada: ${fixture.date} / Fecha actual: ${state.currentDate})`
          )
        );
        return;
      }
      const check = finalMatchEligibilityCheck(
        tactics.lineup.starters.map(s => s.playerId),
        tactics.lineup.bench,
        effectiveUserClubId,
        simPlayers,
        state.currentDate,
        fixture.competition,
        eligibilityOptions
      );
      if (!check.isEligible) {
        setEligibilityResult(check);
        return;
      }
      setEligibilityResult(null);
      setDateAlert(null);
      setMatchPhase('first_half');
      matchPhaseRef.current = 'first_half';
    }

    const stopAtHalftime = state.settings?.match?.instantSkipStopAtHalftime ?? true;
    let targetMin = 45;
    if (effectiveMin < 45) targetMin = stopAtHalftime ? 45 : 90;
    else if (effectiveMin < 90) targetMin = 90;
    else if (effectiveMin < 105) targetMin = 105;
    else targetMin = 120;

    const currentSim = simulatedResultRef.current || simulatedResult;
    const allEvents: MatchEvent[] = currentSim?.fixture?.events || [];

    // Search ahead for any unhandled incident
    const upcomingIncidents = allEvents.filter(
      (e: MatchEvent) =>
        e.minute > effectiveMin &&
        e.minute <= targetMin &&
        (e.type === 'injury' || e.type === 'red_card' || e.type === 'second_yellow') &&
        !handledIncidentsRef.current.has(`${e.minute}_${e.type}_${e.playerId || 'unknown'}`)
    ).sort((a, b) => a.minute - b.minute);

    if (upcomingIncidents.length > 0) {
      const incident = upcomingIncidents[0];
      const stopMin = incident.minute;
      const newlyRevealed = allEvents.filter((e: MatchEvent) => e.minute > effectiveMin && e.minute <= stopMin);
      const eventsUpToStop = [...revealedEventsRef.current, ...newlyRevealed];
      
      let hScore = 0;
      let aScore = 0;
      eventsUpToStop.forEach((e: MatchEvent) => {
        if (isRegularGoal(e)) {
          if (e.clubId === homeClub.id) hScore++;
          else aScore++;
        }
      });
      applyEventsToLiveTactics(newlyRevealed);
      scoreRef.current = [hScore, aScore];
      revealedEventsRef.current = eventsUpToStop;
      setCurrentScore([hScore, aScore]);
      setRevealedEvents(eventsUpToStop);
      minuteRef.current = stopMin;
      setMinute(stopMin);
      setIsPlaying(false);
      triggerIncidentPause(incident, stopMin);
      persistLiveSnapshotRef.current({ minute: stopMin }, true);
      return;
    }

    const homeTac = homeLiveTacticsRef.current;
    const awayTac = awayLiveTacticsRef.current;
    // スキップ時も設定（自動交代 ON / 手動のみ）と疲労倍率に完全連動させる
    const ffOptions = {
      skipAutoSubsForClubId: getSkipAutoSubsClubId(),
      initialHomeStarterIds: initialHomeStarterIdsRef.current,
      initialAwayStarterIds: initialAwayStarterIdsRef.current,
      subbedOutPlayerIds: subbedOutPlayerIdsRef.current,
      forceResimulateRemaining: true,
      fatigueRateMultiplier
    };

    const isNonPkMatchEvent = (e: MatchEvent) =>
      !(e.type === 'penalty' && e.description && e.description.includes('PK戦決着'));

    if (effectiveMin < 45 && stopAtHalftime) {
      const res = fastForwardRemainingMatch(
        effectiveMin,
        revealedEventsRef.current,
        scoreRef.current,
        fixture,
        homeClub,
        awayClub,
        homeTac,
        awayTac,
        simPlayers,
        currentSim,
        ffOptions
      );

      simulatedResultRef.current = res;
      setSimulatedResult(res);
      const firstHalfEvents = (res.fixture.events || []).filter((e: MatchEvent) => e.minute <= 45 && isNonPkMatchEvent(e));
      const newlyRevealed = firstHalfEvents.filter((e: MatchEvent) => e.minute > effectiveMin);
      applyEventsToLiveTactics(newlyRevealed);
      let hScore = 0;
      let aScore = 0;
      firstHalfEvents.forEach((e: MatchEvent) => {
        if (isRegularGoal(e)) {
          if (e.clubId === homeClub.id) hScore++;
          else aScore++;
        }
      });
      scoreRef.current = [hScore, aScore];
      revealedEventsRef.current = firstHalfEvents;
      setCurrentScore([hScore, aScore]);
      setRevealedEvents(firstHalfEvents);
      minuteRef.current = 45;
      setMinute(45);
      setIsPlaying(false);
      pausedByInstantSkipRef.current = true;
      setPausedByInstantSkip(true);
      setMatchPhase('halftime');
      matchPhaseRef.current = 'halftime';
      persistLiveSnapshotRef.current({ matchPhase: 'halftime', minute: 45, pausedByInstantSkip: true }, true);
    } else if (effectiveMin < 90) {
      const res = fastForwardRemainingMatch(
        effectiveMin,
        revealedEventsRef.current,
        scoreRef.current,
        fixture,
        homeClub,
        awayClub,
        homeTac,
        awayTac,
        simPlayers,
        currentSim,
        ffOptions
      );

      simulatedResultRef.current = res;
      setSimulatedResult(res);
      const events90 = (res.fixture.events || []).filter((e: MatchEvent) => e.minute <= 90 && isNonPkMatchEvent(e));
      const newlyRevealed = events90.filter((e: MatchEvent) => e.minute > effectiveMin);
      applyEventsToLiveTactics(newlyRevealed);
      let hScore = 0;
      let aScore = 0;
      events90.forEach((e: MatchEvent) => {
        if (isRegularGoal(e)) {
          if (e.clubId === homeClub.id) hScore++;
          else aScore++;
        }
      });
      scoreRef.current = [hScore, aScore];
      revealedEventsRef.current = events90;
      setCurrentScore([hScore, aScore]);
      setRevealedEvents(events90);
      minuteRef.current = 90;
      setMinute(90);
      setIsPlaying(false);

      const { requiresDecider, isTwoLeggedSecondLeg } = isMatchRequiringDecider(fixture);
      let isTiedAt90 = false;
      if (requiresDecider) {
        if (isTwoLeggedSecondLeg && fixture.leg1Score) {
          const aggHome = (fixture.leg1Score.awayScore ?? fixture.leg1Score.away ?? 0) + hScore;
          const aggAway = (fixture.leg1Score.homeScore ?? fixture.leg1Score.home ?? 0) + aScore;
          isTiedAt90 = (aggHome === aggAway);
        } else {
          isTiedAt90 = (hScore === aScore);
        }
      }

      if (isTiedAt90) {
        setMatchPhase('fulltime_pause');
        matchPhaseRef.current = 'fulltime_pause';
        setShowFulltimeModal(true);
        persistLiveSnapshotRef.current({ matchPhase: 'fulltime_pause', minute: 90 }, true);
      } else {
        handleCompleteMatch([hScore, aScore], events90);
      }
    } else if (effectiveMin < 105) {
      minuteRef.current = 105;
      setMinute(105);
      setIsPlaying(false);
      setMatchPhase('et_halftime');
      matchPhaseRef.current = 'et_halftime';
      setShowEtHalftimeModal(true);
      persistLiveSnapshotRef.current({ matchPhase: 'et_halftime', minute: 105 }, true);
    } else {
      const res = fastForwardRemainingMatch(
        effectiveMin,
        revealedEventsRef.current,
        scoreRef.current,
        fixture,
        homeClub,
        awayClub,
        homeTac,
        awayTac,
        simPlayers,
        currentSim,
        ffOptions
      );

      simulatedResultRef.current = res;
      setSimulatedResult(res);
      const events120 = (res.fixture.events || []).filter((e: MatchEvent) => e.minute <= 120 && isNonPkMatchEvent(e));
      const newlyRevealed = events120.filter((e: MatchEvent) => e.minute > effectiveMin);
      applyEventsToLiveTactics(newlyRevealed);
      let hScore = 0;
      let aScore = 0;
      events120.forEach((e: MatchEvent) => {
        if (isRegularGoal(e)) {
          if (e.clubId === homeClub.id) hScore++;
          else aScore++;
        }
      });
      scoreRef.current = [hScore, aScore];
      revealedEventsRef.current = events120;
      setCurrentScore([hScore, aScore]);
      setRevealedEvents(events120);
      minuteRef.current = 120;
      setMinute(120);
      setIsPlaying(false);

      const { requiresDecider, isTwoLeggedSecondLeg } = isMatchRequiringDecider(fixture);
      let stillTied = false;
      if (requiresDecider) {
        if (isTwoLeggedSecondLeg && fixture.leg1Score) {
          const aggHome = (fixture.leg1Score.awayScore ?? fixture.leg1Score.away ?? 0) + hScore;
          const aggAway = (fixture.leg1Score.homeScore ?? fixture.leg1Score.home ?? 0) + aScore;
          stillTied = (aggHome === aggAway);
        } else {
          stillTied = (hScore === aScore);
        }
      }

      if (stillTied) {
        setMatchPhase('et_fulltime');
        matchPhaseRef.current = 'et_fulltime';
        setShowEtFulltimeModal(true);
        persistLiveSnapshotRef.current({ matchPhase: 'et_fulltime', minute: 120 }, true);
      } else {
        handleCompleteMatch([hScore, aScore], events120);
      }
    }
    } catch (err) {
      console.error('handleInstantSkip error:', err);
      recordMatchDiagnostic({
        level: 'error',
        stage: 'resim',
        fixtureId: fixture.id,
        minute: minuteRef.current,
        phase: matchPhaseRef.current,
        message: 'handleInstantSkip failed',
        error: err
      });
      setIsPlaying(false);
      setMatchRuntimeError(tx('試合スキップ処理中にエラーが発生しました。進行状況は保持されています。', 'An error occurred during match skip. Progress is preserved.', 'Error al saltar el partido.'));
    }
  };

  // Perform substitution
  const handleExecuteSub = () => {
    if (!subPlayerOffId || !subPlayerOnId || subCount >= 5) return;
    if (subbedOutPlayerIdsRef.current.includes(subPlayerOnId)) return; // Strictly forbid re-entry of subbed off player
    try {
      const offPlayer = simPlayers[subPlayerOffId] || state.players[subPlayerOffId];
      const onPlayer = simPlayers[subPlayerOnId] || state.players[subPlayerOnId];
      const subEvent: MatchEvent = {
        minute,
        type: 'sub',
        clubId: effectiveUserClubId,
        playerId: offPlayer?.id || subPlayerOffId,
        playerName: offPlayer?.name || '',
        subOutPlayerId: offPlayer?.id || subPlayerOffId,
        subOutPlayerName: offPlayer?.name || '',
        subInPlayerId: onPlayer?.id || subPlayerOnId,
        subInPlayerName: onPlayer?.name || '',
        description: `🔄 選手交代: OUT: ${offPlayer?.name || ''} (${offPlayer?.position || ''}) ➔ IN: ${onPlayer?.name || ''} (${onPlayer?.position || ''})`
      };

      const nextRevealed = [...revealedEventsRef.current, subEvent];
      revealedEventsRef.current = nextRevealed;
      setRevealedEvents(nextRevealed);
      const nextSubCount = subCount + 1;
      setSubCount(nextSubCount);

      const nextSubbedOut = [...subbedOutPlayerIdsRef.current, subPlayerOffId];
      subbedOutPlayerIdsRef.current = nextSubbedOut;
      setSubbedOutPlayerIds(nextSubbedOut);

      const nextUserTactics = applySubstitutionToTactics(tactics, subPlayerOffId, subPlayerOnId);
      syncUserAndLiveTactics(nextUserTactics, false);
      triggerRemainingResim(minute, nextRevealed, scoreRef.current);

      setSubPlayerOffId(null);
      setSubPlayerOnId(null);
      persistLiveSnapshotRef.current({ subCount: nextSubCount }, true);
    } catch (err) {
      console.error('handleExecuteSub failed:', err);
      recordMatchDiagnostic({
        level: 'error',
        stage: 'resim',
        fixtureId: fixture.id,
        minute: minuteRef.current,
        message: 'handleExecuteSub failed',
        error: err
      });
      setMatchRuntimeError(tx('選手交代処理でエラーが発生しました。', 'An error occurred executing substitution.', 'Error al realizar el cambio.'));
    }
  };

  // Confirm Incident (Injury or Red Card) and resume (Requirement 1: 負傷・レッドカード共通の停止と再開)
  const handleConfirmIncident = (resumeMatch = true) => {
    if (!activeIncidentNotice) return;
    try {
      const inc = activeIncidentNotice;
      let needsRemainingResim = false;
      let nextRevealed = revealedEventsRef.current;

      if (inc.type === 'injury') {
        const injuredPlayer = inc.player as Player;
        const injuryType = inc.injuryDetails?.type || '足首捻挫';
        const recoveryDays = inc.injuryDetails?.recoveryDays || 14;
        const returnDate = inc.injuryDetails?.returnDate || '未定';

        if (inc.isUserClub) {
          needsRemainingResim = true;
          if (!subbedOutPlayerIdsRef.current.includes(injuredPlayer.id)) {
            const nextOut = [...subbedOutPlayerIdsRef.current, injuredPlayer.id];
            subbedOutPlayerIdsRef.current = nextOut;
            setSubbedOutPlayerIds(nextOut);
          }

          if (injurySubChoiceId && subCount < 5) {
            const subInPlayer = simPlayers[injurySubChoiceId] || state.players[injurySubChoiceId];
            const subEvent: MatchEvent = {
              minute: inc.minute,
              type: 'sub',
              clubId: effectiveUserClubId,
              playerId: injuredPlayer.id,
              playerName: injuredPlayer.name,
              subOutPlayerId: injuredPlayer.id,
              subOutPlayerName: injuredPlayer.name,
              subInPlayerId: subInPlayer?.id || injurySubChoiceId,
              subInPlayerName: subInPlayer?.name,
              description: `🔄 負傷交代 (${inc.minute}分): OUT: ${injuredPlayer.name} (負傷退場・全治${recoveryDays}日) ➔ IN: ${subInPlayer?.name || ''} (${subInPlayer?.position || ''})`
            };

            nextRevealed = [...revealedEventsRef.current, subEvent];
            revealedEventsRef.current = nextRevealed;
            setRevealedEvents(nextRevealed);
            setSubCount(c => c + 1);

            const nextUserTactics = applySubstitutionToTactics(tactics, injuredPlayer.id, injurySubChoiceId);
            syncUserAndLiveTactics(nextUserTactics, false);
          } else {
            const tenManEvent: MatchEvent = {
              minute: inc.minute,
              type: 'sub',
              clubId: effectiveUserClubId,
              playerId: injuredPlayer.id,
              playerName: injuredPlayer.name,
              subOutPlayerId: injuredPlayer.id,
              subOutPlayerName: injuredPlayer.name,
              description: `🚑 負傷退場 (${inc.minute}分): ${injuredPlayer.name}が負傷によりピッチを去りました（交代枠なし・10名で試合続行）`
            };
            nextRevealed = [...revealedEventsRef.current, tenManEvent];
            revealedEventsRef.current = nextRevealed;
            setRevealedEvents(nextRevealed);

            const nextUserTactics = removePlayerFromTacticsPitch(tactics, injuredPlayer.id);
            syncUserAndLiveTactics(nextUserTactics, false);
          }
        }

        const activeSim = simulatedResultRef.current || simulatedResult;
        if (activeSim?.updatedPlayers?.[injuredPlayer.id]) {
          activeSim.updatedPlayers[injuredPlayer.id].injury = {
            isInjured: true,
            type: injuryType,
            recoveryDays,
            returnDate
          };
          activeSim.updatedPlayers[injuredPlayer.id].injuryStatus = 'INJURED';
          activeSim.updatedPlayers[injuredPlayer.id].injuryReturnDate = returnDate;
          activeSim.updatedPlayers[injuredPlayer.id].squadStatus = 'OUT_OF_SQUAD';
        }
      } else if (inc.type === 'red_card' || inc.type === 'second_yellow') {
        if (inc.isUserClub) {
          needsRemainingResim = true;
          if (!subbedOutPlayerIdsRef.current.includes(inc.player.id)) {
            const nextOut = [...subbedOutPlayerIdsRef.current, inc.player.id];
            subbedOutPlayerIdsRef.current = nextOut;
            setSubbedOutPlayerIds(nextOut);
          }
          const nextUserTactics = removePlayerFromTacticsPitch(tactics, inc.player.id);
          syncUserAndLiveTactics(nextUserTactics, false);
        }
      }

      if (needsRemainingResim) {
        triggerRemainingResim(inc.minute, nextRevealed, scoreRef.current);
      }

      setActiveIncidentNotice(null);
      setInjurySubChoiceId(null);
      persistLiveSnapshotRef.current(undefined, true);
      if (resumeMatch) {
        setIsPlaying(true);
      }
    } catch (err) {
      console.error('handleConfirmIncident failed:', err);
      recordMatchDiagnostic({
        level: 'error',
        stage: 'resim',
        fixtureId: fixture.id,
        minute: minuteRef.current,
        message: 'handleConfirmIncident failed',
        error: err
      });
      setActiveIncidentNotice(null);
      setIsPlaying(false);
    }
  };

  // Extract all goals scored so far for header display
  const homeGoals = revealedEvents.filter(e => isRegularGoal(e) && e.clubId === homeClub?.id);
  const awayGoals = revealedEvents.filter(e => isRegularGoal(e) && e.clubId === awayClub?.id);

  const displayPlayers = useMemo(() => {
    if (matchPhase === 'finished' && completedUpdatedPlayersRef.current) {
      return { ...simPlayers, ...completedUpdatedPlayersRef.current };
    }
    return simPlayers;
  }, [matchPhase, simPlayers, simulatedResult]);

  // User club and opponent starters for lineup and fatigue view (always live)
  const userStarters = tactics.lineup.starters.map(s => displayPlayers[s.playerId]).filter(Boolean);
  const userBench = tactics.lineup.bench.map(id => displayPlayers[id]).filter(Boolean);

  const homeTactics = homeLiveTactics;
  const awayTactics = awayLiveTactics;

  const homeStartersList = homeTactics.lineup.starters.map(s => ({
    ...s,
    player: displayPlayers[s.playerId]
  })).filter(s => Boolean(s.player));

  const awayStartersList = awayTactics.lineup.starters.map(s => ({
    ...s,
    player: displayPlayers[s.playerId]
  })).filter(s => Boolean(s.player));

  const homeBenchList = (homeTactics.lineup.bench || []).map(id => displayPlayers[id]).filter(Boolean);
  const awayBenchList = (awayTactics.lineup.bench || []).map(id => displayPlayers[id]).filter(Boolean);

  // Live Match Ratings (0.0 - 10.0) updated dynamically during live play, locked to canonical finalized stats at FT
  const liveMatchRatings = useMemo(() => {
    if (matchPhase === 'pre' || !homeClub || !awayClub) return {};
    if (matchPhase === 'finished') {
      const postFixture = completedFinalFixtureRef.current || simulatedResult?.fixture || fixture;
      const finalStats = postFixture?.stats?.playerMatchStats as Record<string, PlayerMatchStatSummary> | undefined;
      if (finalStats && Object.keys(finalStats).length > 0) {
        const canonicalRatings: Record<string, number> = {};
        for (const [pid, stat] of Object.entries(finalStats)) {
          if (stat && typeof stat.rating === 'number') {
            canonicalRatings[pid] = Math.round(stat.rating * 10) / 10;
          }
        }
        return canonicalRatings;
      }
    }
    const homeActive = new Set(homeTactics.lineup.starters.map(s => s.playerId).filter(Boolean));
    const awayActive = new Set(awayTactics.lineup.starters.map(s => s.playerId).filter(Boolean));
    const activePlayerIds = new Set<string>([...homeActive, ...awayActive]);
    const starterIds = new Set<string>([
      ...initialHomeStarterIdsRef.current,
      ...initialAwayStarterIdsRef.current
    ]);
    const playedPositionMap: Record<string, Position> = {};
    const playedMinutesMap: Record<string, number> = {};
    const ratingPlayersMap: Record<string, Player> = {};

    const allParticipants = new Set<string>([...activePlayerIds, ...starterIds]);
    revealedEvents.forEach(ev => {
      if (ev.playerId) allParticipants.add(ev.playerId);
      if (ev.subInPlayerId) allParticipants.add(ev.subInPlayerId);
      if (ev.subOutPlayerId) allParticipants.add(ev.subOutPlayerId);
    });

    homeTactics.lineup.starters.forEach(s => {
      if (s.playerId && s.position) playedPositionMap[s.playerId] = s.position;
    });
    awayTactics.lineup.starters.forEach(s => {
      if (s.playerId && s.position) playedPositionMap[s.playerId] = s.position;
    });

    allParticipants.forEach(pid => {
      const baseP = simPlayers[pid];
      if (!baseP) return;
      const inHome = homeActive.has(pid) || initialHomeStarterIdsRef.current.includes(pid) ||
        revealedEvents.some(e => e.clubId === homeClub?.id && (e.playerId === pid || e.subInPlayerId === pid));
      const teamCid = inHome ? homeClub.id : awayClub.id;
      ratingPlayersMap[pid] = baseP.clubId === teamCid ? baseP : { ...baseP, clubId: teamCid };

      const subInEv = revealedEvents.find(e => e.type === 'sub' && e.subInPlayerId === pid);
      const exitEv = revealedEvents.find(
        e =>
          (e.type === 'sub' && (e.subOutPlayerId === pid || e.playerId === pid)) ||
          ((e.type === 'red_card' || e.type === 'second_yellow') && e.playerId === pid)
      );
      const startM = starterIds.has(pid) ? 0 : (subInEv ? subInEv.minute : 0);
      const endM = exitEv ? Math.min(minute, exitEv.minute) : minute;
      playedMinutesMap[pid] = Math.max(0, endM - startM);
    });

    return computeLiveMatchRatings({
      minute: Math.max(1, minute),
      homeClubId: homeClub.id,
      awayClubId: awayClub.id,
      homeScore: currentScore[0],
      awayScore: currentScore[1],
      events: revealedEvents,
      activePlayerIds,
      playedMinutesMap,
      playedPositionMap,
      starterIds,
      players: ratingPlayersMap
    });
  }, [matchPhase, minute, currentScore, revealedEvents, homeClub, awayClub, homeTactics, awayTactics, simPlayers, simulatedResult, fixture]);

  if (!homeClub || !awayClub) {
    return (
      <div className="fixed inset-0 z-50 fm-match-sim-root bg-black/90 backdrop-blur-md flex items-center justify-center p-4 text-slate-100">
        <div className="max-w-md w-full bg-[#121926] border border-rose-500/40 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
          <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
          <h3 className="text-base font-bold text-white">
            {tx('試合データの読み込みに問題が発生しました', 'Match data unavailable', 'Datos de partido no disponibles')}
          </h3>
          <p className="text-xs text-slate-400">
            {tx('クラブ情報が見つからないため試合画面を開けません。セーブデータは安全に保持されています。', 'Club entities for this fixture could not be resolved. Your career save is safe.', 'No se pudieron cargar los clubes del partido.')}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs cursor-pointer"
          >
            {tx('ホームへ戻る', 'Return Home', 'Volver al inicio')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto fm-match-sim-root bg-black/90 backdrop-blur-md flex flex-col text-slate-100">
      {matchRuntimeError && (
        <div className="bg-rose-950/90 border-b border-rose-500/40 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-rose-200 z-50">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{matchRuntimeError}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMatchRuntimeError(null)}
              className="px-2.5 py-1 rounded-lg bg-rose-900 hover:bg-rose-800 text-white font-bold cursor-pointer"
            >
              {tx('閉じる', 'Dismiss', 'Cerrar')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
            >
              {tx('ホームへ', 'Exit', 'Salir')}
            </button>
          </div>
        </div>
      )}
      
      {/* BROADCAST SCOREBOARD (Always-on, Dark/Light theme-aware) */}
      <div
        className="sticky top-0 z-40 border-b shadow-lg backdrop-blur-md px-3 sm:px-6 py-2.5 transition-colors"
        style={{
          backgroundColor: 'var(--fm-surface)',
          borderColor: 'var(--fm-border)',
          color: 'var(--fm-text)'
        }}
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 sm:gap-5">
          {/* Home Club */}
          <div className="flex items-center gap-2 sm:gap-3 flex-1 justify-end text-right min-w-0">
            <div className="min-w-0">
              <div
                className="text-xs sm:text-base font-extrabold truncate flex items-center gap-1.5 justify-end"
                style={{ color: 'var(--fm-text)' }}
              >
                <span className="truncate">{homeClub?.name}</span>
                {isUserHome && (
                  <span className="text-[10px] font-bold text-blue-500 shrink-0" aria-label="User club">
                    {tx('自', 'YOU', 'TÚ')}
                  </span>
                )}
              </div>
              <div
                className="text-[10px] font-mono tabular-nums truncate"
                style={{ color: 'var(--fm-text-secondary)' }}
              >
                {homeGoals.map(g => `${localizePlayer(g.playerName)} ${g.minute}'`).join(' · ')}
              </div>
            </div>
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center font-black text-xs sm:text-sm shrink-0 shadow-sm border"
              style={{
                backgroundColor: homeClub?.primaryColor,
                color: getContrastInkColor(homeClub?.primaryColor),
                borderColor: 'var(--fm-border)'
              }}
            >
              {homeClub?.shortName}
            </div>
          </div>

          {/* Score & Match Clock Centerpiece */}
          <div
            className="flex flex-col items-center justify-center px-3.5 sm:px-5 py-1.5 rounded-xl border shrink-0 min-w-[120px] sm:min-w-[164px]"
            style={{
              backgroundColor: 'var(--fm-surface-elevated)',
              borderColor: 'var(--fm-border)'
            }}
          >
            <div
              className="text-2xl sm:text-4xl font-black font-num tracking-tight flex items-center gap-2 leading-none tabular-nums"
              style={{ color: 'var(--fm-text)' }}
            >
              <span>{currentScore[0]}</span>
              <span className="text-lg sm:text-xl opacity-45">-</span>
              <span>{currentScore[1]}</span>
            </div>

            {matchPhase === 'penalty_shootout' ? (
              <div className="text-[11px] font-bold text-amber-500 font-mono tabular-nums mt-0.5">
                PK {pkState.homeScore} - {pkState.awayScore}
              </div>
            ) : matchPhase === 'finished' && completedFinalFixtureRef.current?.penaltyShootout ? (
              <div className="text-[11px] font-bold text-amber-500 font-mono tabular-nums mt-0.5">
                PK {completedFinalFixtureRef.current.penaltyShootout.homeScore} - {completedFinalFixtureRef.current.penaltyShootout.awayScore}
              </div>
            ) : null}

            {simulatedResult?.fixture?.firstLegScore && (
              <div className="text-[10px] text-blue-500 font-mono font-bold mt-0.5">
                1st {simulatedResult.fixture.firstLegScore} · {tx('合計', 'Agg')} {simulatedResult.fixture.aggregateScore}
              </div>
            )}

            <div
              className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums mt-1"
              style={{ color: 'var(--fm-text-secondary)' }}
            >
              <Clock className="w-3 h-3 text-blue-500 shrink-0" />
              <span className="font-bold text-blue-500">
                {String(minute).padStart(2, '0')}:00
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[84px] sm:max-w-none font-sans font-semibold">
                {matchPhase === 'pre'
                  ? t.matchDay
                  : matchPhase === 'halftime'
                    ? t.halftime
                    : matchPhase === 'fulltime_pause'
                      ? tx('90分終了', "FT 90'")
                      : matchPhase === 'extra_first'
                        ? tx('延長前半', 'ET 1H')
                        : matchPhase === 'et_halftime'
                          ? tx('延長HT', 'ET HT')
                          : matchPhase === 'extra_second'
                            ? tx('延長後半', 'ET 2H')
                            : matchPhase === 'et_fulltime'
                              ? tx('延長終了', 'AET')
                              : matchPhase === 'penalty_shootout'
                                ? tx('PK戦', 'PEN')
                                : matchPhase === 'finished'
                                  ? t.matchFinished
                                  : minute <= 45
                                    ? tx('前半', '1H')
                                    : tx('後半', '2H')}
              </span>
            </div>
          </div>

          {/* Away Club */}
          <div className="flex items-center gap-2 sm:gap-3 flex-1 justify-start text-left min-w-0">
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center font-black text-xs sm:text-sm shrink-0 shadow-sm border"
              style={(() => {
                const resolved = resolveMatchKitColors(homeClub, awayClub);
                return {
                  backgroundColor: resolved.awayColor,
                  color: resolved.awayInk,
                  borderColor: 'var(--fm-border)'
                };
              })()}
            >
              {awayClub?.shortName}
            </div>
            <div className="min-w-0">
              <div
                className="text-xs sm:text-base font-extrabold truncate flex items-center gap-1.5"
                style={{ color: 'var(--fm-text)' }}
              >
                <span className="truncate">{awayClub?.name}</span>
                {!isUserHome && (
                  <span className="text-[10px] font-bold text-blue-500 shrink-0" aria-label="User club">
                    {tx('自', 'YOU', 'TÚ')}
                  </span>
                )}
              </div>
              <div
                className="text-[10px] font-mono tabular-nums truncate"
                style={{ color: 'var(--fm-text-secondary)' }}
              >
                {awayGoals.map(g => `${localizePlayer(g.playerName)} ${g.minute}'`).join(' · ')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MOMENTUM WAVE + EVENT TIMELINE */}
      <BroadcastMomentumTimeline
        homeClub={homeClub}
        awayClub={awayClub}
        minute={minute}
        maxMinute={minute > 90 || matchPhase === 'extra_first' || matchPhase === 'extra_second' ? 120 : 90}
        revealedEvents={revealedEvents}
        homeGoalsCount={homeGoals.length}
        awayGoalsCount={awayGoals.length}
        language={language}
        onJumpToEvents={() => setActiveTab('events')}
      />

      {/* DRAMATIC HIGHLIGHT CALLOUT (Goal / Penalty / Red Card / VAR / Save) */}
      {activeHighlightEvent && (
        <div
          className={`py-4 px-4 shadow-xl animate-in slide-in-from-top duration-300 z-30 flex items-center justify-center gap-3 ${
            activeHighlightEvent.type === 'goal'
              ? 'bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-600 text-slate-950 font-display'
              : activeHighlightEvent.type === 'penalty'
                ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-display'
                : activeHighlightEvent.type === 'red_card'
                  ? 'bg-gradient-to-r from-red-700 via-rose-600 to-red-700 text-white'
                  : activeHighlightEvent.type === 'var'
                    ? 'bg-gradient-to-r from-indigo-700 via-purple-600 to-indigo-700 text-white'
                    : activeHighlightEvent.type === 'save'
                      ? 'bg-gradient-to-r from-blue-700 via-sky-600 to-blue-700 text-white'
                      : 'bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 text-slate-950'
          }`}
          role="alert"
        >
          {activeHighlightEvent.type === 'goal' ? (
            <div className="flex items-center gap-3.5 text-center sm:text-left max-w-3xl">
              <span className="text-4xl animate-bounce shrink-0" aria-hidden="true">⚽</span>
              <div>
                <div className="text-xs sm:text-sm font-black tracking-widest uppercase">
                  {tx('GOAL!! 得点速報', 'GOAL!!', '¡GOOOOL!')} · {activeHighlightEvent.minute}&apos;
                </div>
                <div className="text-lg sm:text-2xl font-black leading-tight">
                  {localizePlayer(activeHighlightEvent.playerName)}
                  {activeHighlightEvent.assistPlayerName
                    ? ` (${tx('アシスト', 'Assist', 'Asist.')}: ${localizePlayer(activeHighlightEvent.assistPlayerName)})`
                    : ''}
                </div>
                <p className="text-xs sm:text-sm font-bold mt-1 leading-snug line-clamp-2">
                  {tr(activeHighlightEvent.description)}
                </p>
              </div>
            </div>
          ) : activeHighlightEvent.type === 'penalty' ? (
            <div className="flex items-center gap-3.5 text-center sm:text-left max-w-3xl">
              <span className="text-4xl shrink-0" aria-hidden="true">🎯</span>
              <div>
                <div className="text-xs sm:text-sm font-black tracking-widest uppercase">
                  {tx('PENALTY!! PK', 'PENALTY!!', '¡PENALTI!')} · {activeHighlightEvent.minute}&apos;
                </div>
                <div className="text-lg sm:text-2xl font-black leading-tight">
                  {localizePlayer(activeHighlightEvent.playerName)}
                </div>
                <p className="text-xs sm:text-sm font-bold mt-1 leading-snug line-clamp-2">
                  {tr(activeHighlightEvent.description)}
                </p>
              </div>
            </div>
          ) : activeHighlightEvent.type === 'red_card' ? (
            <div className="flex items-center gap-3.5 text-center sm:text-left max-w-3xl">
              <span className="text-4xl shrink-0" aria-hidden="true">🟥</span>
              <div>
                <div className="text-xs sm:text-sm font-black uppercase tracking-widest">
                  {tx('RED CARD! 一発退場', 'RED CARD!', '¡TARJETA ROJA!')} · {activeHighlightEvent.minute}&apos;
                </div>
                <div className="font-black text-lg sm:text-2xl leading-tight">
                  {tx(
                    `${localizePlayer(activeHighlightEvent.playerName)} が退場処分`,
                    `${localizePlayer(activeHighlightEvent.playerName)} sent off`,
                    `${localizePlayer(activeHighlightEvent.playerName)} expulsado`
                  )}
                </div>
                <p className="text-xs sm:text-sm font-semibold mt-1 leading-snug line-clamp-2 opacity-95">
                  {tr(activeHighlightEvent.description)}
                </p>
              </div>
            </div>
          ) : activeHighlightEvent.type === 'var' ? (
            <div className="flex items-center gap-3">
              <span className="text-3xl" aria-hidden="true">📺</span>
              <div>
                <div className="text-xs uppercase font-extrabold tracking-wider opacity-90">
                  VAR REVIEW ({activeHighlightEvent.minute}&apos;)
                </div>
                <div className="font-black text-sm sm:text-base">
                  {tr(activeHighlightEvent.description)}
                </div>
              </div>
            </div>
          ) : activeHighlightEvent.type === 'save' ? (
            <div className="flex items-center gap-3">
              <span className="text-3xl" aria-hidden="true">🧤</span>
              <div>
                <div className="text-xs uppercase font-extrabold tracking-wider opacity-90">
                  {tx('好セーブ / 決定機', 'BIG SAVE / CHANCE', '¡GRAN PARADA / OCASIÓN!')} ({activeHighlightEvent.minute}&apos;)
                </div>
                <div className="font-black text-sm sm:text-base">
                  {tr(activeHighlightEvent.description)}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-2xl" aria-hidden="true">🚑</span>
              <div className="font-bold text-sm sm:text-base">
                {activeHighlightEvent.minute}&apos; {t.injury}: {localizePlayer(activeHighlightEvent.playerName)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* BLOCKING MID-MATCH RESUME INTERSTITIAL (Prevents silent reset & accidental reload exploit) */}
      {showResumeInterstitial && matchPhase !== 'pre' && (matchPhase as string) !== 'finished' && (
        <div
          className="fixed inset-0 z-[70] bg-[#0b0f17]/92 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mid-match-resume-title"
        >
          <div className="w-full max-w-md bg-[#121926] border border-white/[0.10] rounded-2xl p-6 sm:p-7 shadow-2xl text-center space-y-6">
            <div className="space-y-2">
              <h2 id="mid-match-resume-title" className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {tx('試合が途中で止まっています', 'Match Interrupted', 'Partido Interrumpido')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 font-medium">
                {localizeComp(fixture.competitionName || fixture.competition)}
                {fixture.round ? ` · ${tr(fixture.round)}` : ''}
              </p>
            </div>

            <div className="py-5 px-4 rounded-2xl bg-[#0e1420]/85 border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-center gap-4 sm:gap-5">
                <span className="text-sm sm:text-base font-bold text-slate-200 truncate max-w-[34%]">
                  {tr(homeClub?.shortName || homeClub?.name || '')}
                </span>
                <span className="text-3xl sm:text-4xl font-black font-mono text-white tracking-wider shrink-0">
                  {currentScore[0]} - {currentScore[1]}
                </span>
                <span className="text-sm sm:text-base font-bold text-slate-200 truncate max-w-[34%]">
                  {tr(awayClub?.shortName || awayClub?.name || '')}
                </span>
              </div>

              <div className="text-xs sm:text-sm text-slate-300 font-medium">
                {matchPhase === 'halftime'
                  ? tx('前半終了（45:00）から再開します', 'Resuming from Half Time (45:00)', 'Reanudando desde el Descanso (45:00)')
                  : matchPhase === 'fulltime_pause'
                    ? tx('後半終了（90:00）延長戦前から再開します', 'Resuming before Extra Time (90:00)', 'Reanudando antes de la Prórroga (90:00)')
                    : matchPhase === 'et_halftime'
                      ? tx('延長前半終了（105:00）から再開します', 'Resuming from ET Half Time (105:00)', 'Reanudando desde Descanso de Prórroga (105:00)')
                      : matchPhase === 'et_fulltime'
                        ? tx('延長戦終了（120:00）PK戦前から再開します', 'Resuming before Penalty Shootout (120:00)', 'Reanudando antes de Penaltis (120:00)')
                        : matchPhase === 'penalty_shootout'
                          ? tx('PK戦から再開します', 'Resuming Penalty Shootout', 'Reanudando Tanda de Penaltis')
                          : matchPhase === 'first_half'
                            ? tx(`前半（${minute}分）から再開します`, `Resuming 1st Half (${minute}')`, `Reanudando 1.ª Parte (${minute}')`)
                            : matchPhase === 'second_half'
                              ? tx(`後半（${minute}分）から再開します`, `Resuming 2nd Half (${minute}')`, `Reanudando 2.ª Parte (${minute}')`)
                              : matchPhase === 'extra_first'
                                ? tx(`延長前半（${minute}分）から再開します`, `Resuming ET 1st Half (${minute}')`, `Reanudando Prórroga 1.ª Parte (${minute}')`)
                                : tx(`延長後半（${minute}分）から再開します`, `Resuming ET 2nd Half (${minute}')`, `Reanudando Prórroga 2.ª Parte (${minute}')`)}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowResumeInterstitial(false);
                if (
                  matchPhase === 'first_half' ||
                  matchPhase === 'second_half' ||
                  matchPhase === 'extra_first' ||
                  matchPhase === 'extra_second'
                ) {
                  setIsPlaying(true);
                }
              }}
              className="w-full min-h-[48px] px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-black text-sm sm:text-base shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
            >
              {tx('続きから再開する', 'Resume Match', 'Reanudar Partido')}
            </button>
          </div>
        </div>
      )}

      {/* MAIN SIMULATION WORKSPACE */}
      <div className="flex-1 max-w-5xl mx-auto w-full px-3.5 sm:px-6 py-4 space-y-4">
        {wasRestoredMidMatch && !showResumeInterstitial && matchPhase !== 'pre' && matchPhase !== 'finished' && (
          <div className="bg-sky-950/75 border border-sky-500/45 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-sky-200">
            <span className="font-semibold">
              {tx(
                `進行中の試合データを復元しました（${minute}分 ${currentScore[0]}-${currentScore[1]}）。`,
                `Resumed saved live match (${minute}' · ${currentScore[0]}-${currentScore[1]}).`,
                `Partido en curso restaurado (${minute}' · ${currentScore[0]}-${currentScore[1]}).`
              )}
            </span>
          </div>
        )}
        
        {/* Pre-Match Eligibility or Date Alert Banner (Requirements 9, 10, 12) */}
        {matchPhase === 'pre' && (
          <>
            {(fixture.date > state.currentDate || dateAlert) && (
              <div className="bg-amber-950/80 border border-amber-600/60 rounded-2xl p-4 flex items-center justify-between gap-3 text-amber-200">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
                  <span className="text-xs sm:text-sm font-semibold">
                    {dateAlert || tx(
                      `この試合はまだ開始できません。試合予定日: ${fixture.date} (現在ゲーム日: ${state.currentDate})`,
                      `Match cannot start yet. Scheduled date: ${fixture.date} (Current Date: ${state.currentDate})`,
                      `El partido aún no puede empezar. Fecha programada: ${fixture.date} (Fecha actual: ${state.currentDate})`
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shrink-0 whitespace-nowrap cursor-pointer"
                >
                  {tx('日程に戻る', 'Back to Schedule', 'Volver al calendario')}
                </button>
              </div>
            )}

            {eligibilityResult && !eligibilityResult.isEligible && (
              <div className="bg-red-950/90 border-2 border-red-500/80 rounded-2xl p-4 text-red-200 shadow-xl space-y-3 animate-in fade-in duration-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-red-800/60 pb-2.5">
                  <div className="flex items-center gap-2.5 text-red-400 font-bold text-sm sm:text-base">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <span>{tx('出場できない選手が含まれています', 'Ineligible players detected in squad', 'Hay jugadores no elegibles en la convocatoria')}</span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        const firstIneligible = eligibilityResult.ineligibleStarters[0]?.player || eligibilityResult.ineligibleBench[0]?.player;
                        if (firstIneligible) setManualReplaceTarget(firstIneligible);
                      }}
                      className="min-h-[38px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 text-xs font-black shadow-md shadow-amber-500/30 cursor-pointer shrink-0 whitespace-nowrap transition-transform flex items-center justify-center gap-1.5"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                      <span>{tx('選手を変更', 'Replace Player', 'Cambiar jugador')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAutoReplaceIneligible}
                      className="min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-white/[0.10] cursor-pointer shrink-0 whitespace-nowrap transition-colors"
                    >
                      <span>{tx('自動最適化', 'Auto-Fix Lineup', 'Auto-optimizar')}</span>
                    </button>
                  </div>
                </div>
                
                <p className="text-xs text-red-300">
                  {tx(
                    '※負傷中・出場停止処分中の選手は試合への出場・ベンチ入りが禁止されています。「選手を変更」から交代選手を直接選択してください。',
                    'Note: Injured or suspended players cannot be in the starting XI or bench. Use "Replace Player" to select a replacement.',
                    'Nota: Los jugadores lesionados o sancionados no pueden jugar ni ir al banquillo. Usa "Cambiar jugador" para sustituirlos.'
                  )}
                </p>

                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {eligibilityResult.ineligibleAll.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 bg-black/40 px-3 py-2 rounded-xl text-xs border border-red-900/50">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded bg-red-900 text-red-200 font-bold text-[10px] shrink-0">
                          {tr(item.badge)}
                        </span>
                        <span className="font-bold text-white">{localizePlayer(item.player.name)}</span>
                        <span className="text-slate-400 text-[11px]">
                          ({item.role === 'STARTER' ? tx('スタメン', 'Starter', 'Titular') : tx('ベンチ', 'Bench', 'Banquillo')})
                        </span>
                        <span className="text-red-300 text-[11px] font-medium ml-1">{tr(item.reason)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setManualReplaceTarget(item.player)}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold border border-amber-500/40 cursor-pointer transition-colors flex items-center gap-1 shrink-0 whitespace-nowrap"
                      >
                        <ArrowLeftRight className="w-3 h-3 shrink-0" />
                        <span>{tx('選手を変更', 'Replace', 'Cambiar')}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pre-Match Active Promise Reminder Banner with 1-Click Starter Swap */}
            {!isNationalMatch && (() => {
              const activePromises = getActivePromisesForClub(state, effectiveUserClubId);
              if (activePromises.length === 0) return null;
              const starterSet = new Set(tactics.lineup.starters.map(s => s.playerId));
              const actionablePromises = activePromises.filter(prom => {
                const p = simPlayers[prom.playerId];
                return p && p.clubId === effectiveUserClubId && p.injuryStatus !== 'INJURED' && !p.injury?.isInjured;
              });
              if (actionablePromises.length === 0) return null;

              const handleQuickStartPromisedPlayer = (promisedPlayerId: string) => {
                const promisedP = simPlayers[promisedPlayerId];
                if (!promisedP || starterSet.has(promisedPlayerId)) return;
                const isGk = promisedP.position === 'GK';
                const candidateStarters = tactics.lineup.starters
                  .map(s => ({ slot: s, player: simPlayers[s.playerId] }))
                  .filter(item => item.player && (isGk ? item.slot.position === 'GK' || item.player.position === 'GK' : item.slot.position !== 'GK'));
                candidateStarters.sort((a, b) => {
                  const aScore = (a.player?.ovr ?? 70) + (actionablePromises.some(pr => pr.playerId === a.player?.id) ? 50 : 0);
                  const bScore = (b.player?.ovr ?? 70) + (actionablePromises.some(pr => pr.playerId === b.player?.id) ? 50 : 0);
                  return aScore - bScore;
                });
                const swapOut = candidateStarters[0]?.player;
                if (!swapOut) return;
                const rep = executePlayerReplacement(
                  tactics,
                  simPlayers,
                  effectiveUserClubId,
                  swapOut.id,
                  promisedPlayerId,
                  fixture.competition
                );
                if (rep.success) {
                  applyPreMatchTacticsUpdate(
                    rep.newTactics,
                    tx(
                      `約束選手 ${localizePlayer(promisedP.name)} を先発に起用しました（${localizePlayer(swapOut.name)} と入替）`,
                      `Moved promised player ${localizePlayer(promisedP.name)} into Starting XI (replaced ${localizePlayer(swapOut.name)})`
                    )
                  );
                }
              };

              return (
                <div className="bg-amber-950/50 border border-amber-500/45 rounded-2xl p-3.5 sm:p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{tx('出場機会の約束（契約・DM）', 'Active Playing Time Promises')}</span>
                    </span>
                    <span className="text-[11px] font-mono text-amber-200/80 tabular-nums">
                      {actionablePromises.length} {tx('件', 'active')}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {actionablePromises.map(prom => {
                      const p = simPlayers[prom.playerId];
                      if (!p) return null;
                      const isStarting = starterSet.has(prom.playerId);
                      return (
                        <div key={prom.id} className="flex flex-wrap items-center justify-between gap-2 bg-[#0e1420]/85 border border-white/[0.08] rounded-xl px-3 py-2 text-xs">
                          <div className="min-w-0">
                            <span className="font-bold text-white">{localizePlayer(p.name)}</span>
                            <span className="text-slate-400 ml-2 font-mono">{p.position} · OVR {p.ovr}</span>
                            <div className="text-[11px] text-amber-200/80 truncate">
                              {prom.resolutionNote ||
                                (prom.promiseType === 'next_match_starter'
                                  ? tx('次戦の先発出場を約束', 'Promised to start next match')
                                  : tx(
                                      `出場機会の約束（目標 ${prom.targetMinutes || 90}分）`,
                                      `Playing time promise (${prom.targetMinutes || 90}' target)`
                                    ))}
                            </div>
                          </div>
                          {isStarting ? (
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-blue-500/30 text-emerald-300 text-[11px] font-bold whitespace-nowrap shrink-0">
                              ✓ {tx('先発メンバー入り済', 'In Starting XI')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickStartPromisedPlayer(prom.playerId)}
                              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {tx('先発に起用する', 'Move to Starting XI')}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </>
        )}

        {/* INLINE HALFTIME BANNER & QUICK ACTIONS (Non-blocking unified workspace) */}
        {matchPhase === 'halftime' && (
          <div className="bg-gradient-to-r from-emerald-950/75 via-slate-900 to-slate-900 border-2 border-emerald-500/60 rounded-2xl p-4 shadow-lg space-y-3 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-blue-500/40 flex items-center justify-center text-emerald-300 font-mono font-black text-sm shrink-0 tabular-nums">
                  45:00
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
                      {tx('HALF TIME · ハーフタイム', 'HALF TIME', 'DESCANSO')}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#0b0f17] border border-white/[0.08] text-xs font-mono font-bold text-white tabular-nums">
                      {homeClub?.shortName} {currentScore[0]} - {currentScore[1]} {awayClub?.shortName}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                    {tx(
                      `前半終了。画面内でそのまま選手交代・フォーメーション・戦術を調整してから後半を開始できます（残り交代枠: ${5 - subCount}）。`,
                      `First half ended. Adjust tactics, formations, or substitutions directly below before starting the 2nd half (Subs remaining: ${5 - subCount}).`,
                      `Fin de la 1.ª parte. Ajusta táctica, formación o cambios abajo antes de iniciar la 2.ª parte (Cambios restantes: ${5 - subCount}).`
                    )}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('subs')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/[0.10] text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {tx('選手交代・ベンチ', 'Subs & Bench', 'Cambios')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('tactics')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/[0.10] text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {tx('戦術指示', 'Tactics', 'Tácticas')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Speed & Timeline Playback Controls (Requirement 3) */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#121926] border border-white/[0.08] rounded-2xl p-3 shadow-md">
          {/* Play / Pause / Kickoff Button */}
          <div className="flex flex-wrap items-center gap-2">
            {matchPhase === 'pre' && (
              <button
                type="button"
                onClick={matchViewMode === 'instant_result' ? handleInstantResultMatch : handleStartKickoff}
                disabled={fixture.date > state.currentDate || (eligibilityResult !== null && !eligibilityResult.isEligible)}
                className={`min-h-[40px] px-5 py-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  fixture.date > state.currentDate || (eligibilityResult !== null && !eligibilityResult.isEligible)
                    ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-white/[0.10]'
                    : matchViewMode === 'instant_result'
                    ? 'bg-sky-500 hover:bg-sky-400 active:scale-[0.98] text-slate-950 shadow-sky-500/20'
                    : 'bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white shadow-blue-600/20'
                }`}
              >
                {matchViewMode === 'instant_result' ? <Zap className="w-4 h-4 fill-current shrink-0" /> : <Play className="w-4 h-4 fill-current shrink-0" />}
                <span>
                  {fixture.date > state.currentDate 
                    ? tx(`開始不可 (${fixture.date})`, `Unavailable (${fixture.date})`, `No disponible (${fixture.date})`)
                    : (eligibilityResult && !eligibilityResult.isEligible)
                    ? tx('出場資格エラー（選手を変更）', 'Ineligible Squad (Replace Players)', 'Plantilla no elegible')
                    : matchViewMode === 'instant_result'
                    ? tx('試合結果へ即進 (Instant)', 'Simulate Instant Result', 'Resultado Instantáneo')
                    : t.kickoff}
                </span>
              </button>
            )}

            {(matchPhase === 'first_half' || matchPhase === 'second_half' || matchPhase === 'extra_first' || matchPhase === 'extra_second') && (
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                  isPlaying 
                    ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20' 
                    : 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                }`}
              >
                {isPlaying ? <Pause className="w-4 h-4 shrink-0" /> : <Play className="w-4 h-4 fill-current shrink-0" />}
                <span>{isPlaying ? tx('一時停止', 'Pause', 'Pausar') : tx('再開', 'Resume', 'Reanudar')}</span>
              </button>
            )}

            {matchPhase === 'halftime' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleResumeSecondHalf(true)}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-blue-600/20 whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>
                    {pausedByInstantSkip
                      ? tx('後半開始（スキップ再開）', 'Start 2nd Half (Resume Skip)', 'Iniciar 2.ª parte (Reanudar salto)')
                      : t.secondHalf}
                  </span>
                </button>
                {pausedByInstantSkip && (
                  <button
                    type="button"
                    onClick={() => handleResumeSecondHalf(false)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/[0.10] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 shrink-0" />
                    <span>{tx('後半を通常進行', 'Play 2nd Half Live', 'Jugar 2.ª parte en vivo')}</span>
                  </button>
                )}
              </div>
            )}

            {matchPhase === 'fulltime_pause' && (
              <button
                type="button"
                onClick={handleStartExtraFirstHalf}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-500/20 whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>{tx('延長戦を開始する', 'Start Extra Time', 'Iniciar prórroga')}</span>
              </button>
            )}

            {matchPhase === 'et_halftime' && (
              <button
                type="button"
                onClick={handleStartExtraSecondHalf}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-500/20 whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>{tx('延長後半を開始する', 'Start ET 2nd Half', 'Iniciar 2.ª parte prórroga')}</span>
              </button>
            )}

            {matchPhase === 'et_fulltime' && (
              <button
                type="button"
                onClick={handleStartPenaltyShootout}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 active:scale-[0.98] text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-rose-500/20 animate-pulse whitespace-nowrap shrink-0"
              >
                <Zap className="w-4 h-4 fill-current shrink-0" />
                <span>{tx('PK戦を開始する', 'Start Penalties', 'Iniciar penaltis')}</span>
              </button>
            )}

            {/* Auto-Substitution Match-Only Toggle (B) */}
            {matchPhase !== 'finished' && (
              <button
                type="button"
                onClick={() => {
                  const nextVal = !autoSubEnabled;
                  autoSubEnabledRef.current = nextVal;
                  setAutoSubEnabled(nextVal);
                  if (matchPhase === 'pre' && homeClub && awayClub) {
                    const nextRes = simulateFullMatch(
                      fixture,
                      homeClub,
                      awayClub,
                      homeLiveTacticsRef.current,
                      awayLiveTacticsRef.current,
                      simPlayers,
                      undefined,
                      {
                        skipAutoSubsForClubId: getSkipAutoSubsClubId(nextVal),
                        initialHomeStarterIds: initialHomeStarterIdsRef.current,
                        initialAwayStarterIds: initialAwayStarterIdsRef.current,
                        fatigueRateMultiplier
                      }
                    );
                    simulatedResultRef.current = nextRes;
                    setSimulatedResult(nextRes);
                  } else if (minute < 90) {
                    triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                  }
                  setInMatchTacticsToast(
                    nextVal
                      ? tx('自動交代: ON（疲労・警告時に自動交代）', 'Auto-Sub: ON (Automatic fatigue & card subs)', 'Cambios automáticos: ON (por fatiga o tarjetas)')
                      : tx('自動交代: OFF（手動交代のみ）', 'Auto-Sub: OFF (Manual subs only)', 'Cambios automáticos: OFF (solo manual)')
                  );
                  setTimeout(() => setInMatchTacticsToast(null), 2600);
                }}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer border whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 transition-colors ${
                  autoSubEnabled
                    ? 'bg-emerald-500/20 border-blue-500/50 text-emerald-300'
                    : 'bg-slate-800 border-white/[0.10] text-slate-300 hover:text-white'
                }`}
                title={tx('この試合の自動交代ON/OFFを切り替えます', 'Toggle automatic substitutions for this match', 'Activar/desactivar cambios automáticos para este partido')}
              >
                <span>
                  {t.matchAutoSubLabel}: {autoSubEnabled ? t.onLabel : t.offLabel}
                </span>
              </button>
            )}

            {/* Instant Skip Button */}
            {matchPhase !== 'finished' && (
              <button
                type="button"
                onClick={() => handleInstantSkip()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer border border-white/[0.10] flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                title={t.speedInstant}
              >
                <FastForward className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>{t.speedInstant}</span>
              </button>
            )}
          </div>

          {/* Simulation Speed & Viewing Mode Controls (Unified Broadcast Control) */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Primary 3-way speed selector: Normal / Fast Forward / Instant Result */}
            {matchPhase !== 'finished' && (
              <div
                className="flex items-center gap-1 p-1 rounded-xl border overflow-x-auto max-w-full"
                style={{
                  backgroundColor: 'var(--fm-surface-elevated)',
                  borderColor: 'var(--fm-border)'
                }}
                role="group"
                aria-label={tx('試合速度の切替', 'Match speed control', 'Control de velocidad')}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMatchViewMode('normal');
                    setSimSpeed(1);
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    matchViewMode === 'normal' && simSpeed === 1
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'hover:opacity-80'
                  }`}
                  style={
                    matchViewMode === 'normal' && simSpeed === 1
                      ? undefined
                      : { color: 'var(--fm-text-secondary)' }
                  }
                >
                  {tx('通常', 'Normal', 'Normal')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMatchViewMode('normal');
                    setSimSpeed(4);
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    matchViewMode === 'normal' && simSpeed >= 2
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'hover:opacity-80'
                  }`}
                  style={
                    matchViewMode === 'normal' && simSpeed >= 2
                      ? undefined
                      : { color: 'var(--fm-text-secondary)' }
                  }
                >
                  {tx('早送り', 'Fast', 'Rápido')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (matchPhase === 'pre') {
                      handleSelectMatchViewMode('instant_result');
                    } else {
                      handleInstantSkip();
                    }
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    matchViewMode === 'instant_result'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'hover:opacity-80'
                  }`}
                  style={
                    matchViewMode === 'instant_result'
                      ? undefined
                      : { color: 'var(--fm-text-secondary)' }
                  }
                >
                  {tx('結果だけ', 'Result Only', 'Solo resultado')}
                </button>
              </div>
            )}

            {/* Secondary viewing option: Highlights Only + 2x Fine Speed */}
            {matchPhase !== 'finished' && (
              <div
                className="flex items-center gap-1 p-1 rounded-xl border overflow-x-auto max-w-full"
                style={{
                  backgroundColor: 'var(--fm-surface-elevated)',
                  borderColor: 'var(--fm-border)'
                }}
              >
                <button
                  type="button"
                  onClick={() => handleSelectMatchViewMode('highlights_only')}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    matchViewMode === 'highlights_only'
                      ? 'bg-sky-500 text-slate-950 shadow-sm'
                      : 'hover:opacity-80'
                  }`}
                  style={
                    matchViewMode === 'highlights_only'
                      ? undefined
                      : { color: 'var(--fm-text-secondary)' }
                  }
                >
                  {tx('ハイライト', 'Highlights', 'Resumen')}
                </button>
                {[
                  { val: 2, label: '2x' },
                  { val: 4, label: '4x' }
                ].map(s => (
                  <button
                    key={s.val}
                    type="button"
                    onClick={() => {
                      setMatchViewMode('normal');
                      setSimSpeed(s.val);
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      matchViewMode === 'normal' && simSpeed === s.val
                        ? 'bg-blue-600 text-white'
                        : 'hover:opacity-80'
                    }`}
                    style={
                      matchViewMode === 'normal' && simSpeed === s.val
                        ? undefined
                        : { color: 'var(--fm-text-secondary)' }
                    }
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* PRE-MATCH PREPARATION WORKSPACE (Requirement 9) */}
        {matchPhase === 'pre' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => setPreMatchTab('formation')}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 ${
                  preMatchTab === 'formation'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-[#121926] text-slate-400 hover:text-white border border-white/[0.08]'
                }`}
              >
                <span>🏟️ {t.matchTabFormations}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreMatchTab('squad')}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 ${
                  preMatchTab === 'squad'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-[#121926] text-slate-400 hover:text-white border border-white/[0.08]'
                }`}
              >
                <span>📋 {t.matchTabSquadCondition}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreMatchTab('tactics')}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 ${
                  preMatchTab === 'tactics'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-[#121926] text-slate-400 hover:text-white border border-white/[0.08]'
                }`}
              >
                <span>⚙️ {tx('チーム戦術情報', 'Team Tactics', 'Táctica del equipo')}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreMatchTab('analysis')}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 ${
                  preMatchTab === 'analysis'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-[#121926] text-slate-400 hover:text-white border border-white/[0.08]'
                }`}
              >
                <span>🔍 {t.matchOpponentAnalysisBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreMatchTab('preview')}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 ${
                  preMatchTab === 'preview'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-[#121926] text-slate-400 hover:text-white border border-white/[0.08]'
                }`}
              >
                <span>ℹ️ {tx('試合・会場情報', 'Match Info', 'Información del partido')}</span>
              </button>
            </div>

            {/* Rivalry / Derby Special Broadcast Banner & Former Player Reunions */}
            {(() => {
              const userClubId = state.userClubId;
              const oppClub = isUserHome ? awayClub : homeClub;
              if (!userClubId || !homeClub || !awayClub || !oppClub) return null;
              const derby = getDerbyMeta(homeClub, awayClub);
              const h2h = getHeadToHeadRecord(state, userClubId, oppClub.id);
              const reunions = getFormerPlayerReunions(state, userClubId, oppClub.id);
              if (!derby && h2h.played === 0 && reunions.length === 0) return null;
              return (
                <div className={`rounded-2xl p-4 border shadow-lg space-y-2.5 ${
                  derby
                    ? 'bg-gradient-to-r from-rose-950/60 via-slate-900 to-amber-950/40 border-rose-500/45'
                    : 'bg-[#121926] border-white/[0.08]'
                }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {derby && (
                        <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-black tracking-wide">
                          🔥 {tx(derby.derbyNameJa, derby.derbyNameEn, derby.derbyNameEs)}
                        </span>
                      )}
                      <span className="text-xs font-bold text-white">
                        {tx(
                          derby?.intensity === 'legendary'
                            ? '世界が注目する伝統の一戦'
                            : derby
                              ? '宿命のライバル直接対決'
                              : '過去の対戦記録・因縁',
                          derby?.intensity === 'legendary'
                            ? 'Legendary Rivalry Clash'
                            : derby
                              ? 'Fierce Derby Fixture'
                              : 'Head-to-Head History',
                          derby?.intensity === 'legendary'
                            ? 'Clásico de Máxima Rivalidad'
                            : derby
                              ? 'Derbi de Alta Tensión'
                              : 'Historial Directo'
                        )}
                      </span>
                    </div>
                    {h2h.played > 0 && (
                      <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                        <span className="text-emerald-400 font-bold">{h2h.wins}W</span>
                        <span className="text-slate-400 font-bold">{h2h.draws}D</span>
                        <span className="text-rose-400 font-bold">{h2h.losses}L</span>
                        <span className="text-slate-400">({h2h.goalsFor}-{h2h.goalsAgainst})</span>
                      </div>
                    )}
                  </div>
                  {h2h.recentMeetings.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                      <span className="text-slate-400 font-sans font-semibold mr-1">
                        {tx('直近対戦:', 'Recent:', 'Recientes:')}
                      </span>
                      {h2h.recentMeetings.map((m, idx) => (
                        <span
                          key={`${m.date}_${idx}`}
                          className={`px-2 py-0.5 rounded border tabular-nums font-bold ${
                            m.outcome === 'W'
                              ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-300'
                              : m.outcome === 'L'
                                ? 'bg-rose-950/60 border-rose-500/35 text-rose-300'
                                : 'bg-[#0e1420] border-white/[0.08] text-slate-300'
                          }`}
                        >
                          {m.scoreStr} ({m.outcome})
                        </span>
                      ))}
                    </div>
                  )}
                  {reunions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/[0.07] text-[11px]">
                      <span className="font-bold text-amber-300">
                        {tx('元所属選手との再会:', 'Former Player Reunion:', 'Reencuentro con Exjugadores:')}
                      </span>
                      {reunions.map(r => (
                        <span
                          key={r.player.id}
                          className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/35 text-amber-200 font-semibold"
                        >
                          {localizePlayer(r.player.name)} ({r.side === 'opponent_ex_user' ? tx('相手所属・元自軍', 'Ex-Yours', 'Exclub') : tx('自軍所属・元相手', 'Ex-Opp', 'Exrival')})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Former Club Pre-Match Press Interview (Requirement 3) */}
            {(() => {
              const oppClub = isUserHome ? awayClub : homeClub;
              const oppClubId = oppClub?.id;
              const isFormerClub = Boolean(
                oppClubId && (
                  state.pastManagedClubIds?.includes(oppClubId) || 
                  state.careerHistory?.some(h => h.clubId === oppClubId)
                )
              );
              if (!isFormerClub) return null;

              return (
                <div className="bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 border border-purple-500/40 rounded-2xl p-4 sm:p-5 shadow-xl space-y-3 animate-in fade-in">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">🎙️</span>
                      <div>
                        <span className="text-[10px] font-bold text-purple-300 uppercase tracking-wider">
                          {tx('古巣対戦前 特別メディア会見', 'Pre-Match Former Club Press Briefing', 'Rueda de prensa previa ante tu exequipo')}
                        </span>
                        <h4 className="text-sm font-bold text-white">
                          {tx(
                            `「かつて指揮した古巣 ${oppClub?.name} との激突。監督、今の心境は？」`,
                            `"Facing your former club ${oppClub?.name}. How are you feeling ahead of kickoff?"`,
                            `"Te enfrentas a tu exclub ${oppClub?.name}. ¿Qué sensaciones tienes antes del partido?"`
                          )}
                        </h4>
                      </div>
                    </div>
                    <span className="text-[10px] bg-purple-500/20 text-purple-300 px-2.5 py-0.5 rounded-full border border-purple-500/30 font-bold shrink-0 whitespace-nowrap">
                      {tx('古巣対決', 'Former Club', 'Exclub')}
                    </span>
                  </div>
                  {formerClubInterviewAnswer === null ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setFormerClubInterviewAnswer(1)}
                        className="p-3 rounded-2xl bg-[#0e1420]/85 hover:bg-purple-950/50 border border-white/[0.08] hover:border-purple-500/50 text-left cursor-pointer transition-all space-y-1"
                      >
                        <div className="text-xs font-bold text-purple-300">
                          {tx('① 恩義と全力勝負', '1. Respect & Full Effort', '1. Respeto y entrega total')}
                        </div>
                        <div className="text-[11px] text-slate-300">
                          {tx(
                            '「古巣への恩義とリスペクトを胸に、今日持てる全力を尽くして勝利を掴む」',
                            '"With deep gratitude and respect for my former club, we will give everything to win today."',
                            '"Con gratitud y respeto hacia mi exclub, hoy lo daremos todo para llevarnos la victoria."'
                          )}
                        </div>
                        <div className="text-[10px] text-emerald-400 font-mono">
                          {tx('効果: フロント＆ファン信頼度UP', 'Effect: Board & Fan Confidence +', 'Efecto: Confianza Directiva y Afición +')}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormerClubInterviewAnswer(2)}
                        className="p-3 rounded-2xl bg-[#0e1420]/85 hover:bg-purple-950/50 border border-white/[0.08] hover:border-purple-500/50 text-left cursor-pointer transition-all space-y-1"
                      >
                        <div className="text-xs font-bold text-purple-300">
                          {tx('② 闘志と集中力', '2. Fierce Focus', '2. Máxima ambición')}
                        </div>
                        <div className="text-[11px] text-slate-300">
                          {tx(
                            '「感傷に浸るつもりはない。我々の目標は勝ち点3のみ。弱点は把握している」',
                            '"No room for sentiment. Our sole target is three points, and we know their weaknesses."',
                            '"Sin sentimentalismos. Nuestro único objetivo son los tres puntos y conocemos sus puntos débiles."'
                          )}
                        </div>
                        <div className="text-[10px] text-cyan-400 font-mono">
                          {tx('効果: チーム闘志＆サポーター熱気UP', 'Effect: Team Fire & Fan Passion +', 'Efecto: Moral y Pasión de Grada +')}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormerClubInterviewAnswer(3);
                        }}
                        className="p-3 rounded-2xl bg-[#0e1420]/85 hover:bg-purple-950/50 border border-white/[0.08] hover:border-purple-500/50 text-left cursor-pointer transition-all space-y-1"
                      >
                        <div className="text-xs font-bold text-purple-300">
                          {tx('③ 冷静沈着', '3. Calm & Composed', '3. Calma profesional')}
                        </div>
                        <div className="text-[11px] text-slate-300">
                          {tx(
                            '「特別な感情はない。1シーズンの中の重要な1試合として普段通り戦うだけだ」',
                            '"It is business as usual. We approach this as another vital match in a long season."',
                            '"Es un partido importante más dentro de la temporada. Competiremos con total normalidad."'
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {tx('効果: 選手の重圧緩和', 'Effect: Reduces Player Pressure', 'Efecto: Reduce presión del vestuario')}
                        </div>
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 bg-purple-950/30 rounded-2xl border border-purple-500/30 text-xs text-purple-200 flex items-center justify-between gap-2">
                      <span>
                        {tx(
                          '会見での発言がメディアで大きく報じられ、チームとサポーターの結束が高まりました。',
                          'Your remarks made headlines and boosted unity across the squad and supporters.',
                          'Tus declaraciones tuvieron gran eco mediático y reforzaron la unión entre equipo y afición.'
                        )}
                      </span>
                      <span className="text-emerald-400 font-bold shrink-0 whitespace-nowrap">
                        {tx('会見終了 ✓', 'Completed ✓', 'Finalizada ✓')}
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* PRE-MATCH TAB 1: DUAL FORMATIONS + FORMATION/AUTO-PLACEMENT + FREE PLACEMENT */}
            {preMatchTab === 'formation' && (
              <div className="space-y-4">
                <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-3.5 sm:p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-300">
                        {tx('試合前フォーメーション変更:', 'Pre-Match Formation:', 'Formación previa:')}
                      </span>
                      <select
                        value={tactics.formation}
                        onChange={e => {
                          const newForm = e.target.value as FormationName;
                          const updated = updateTacticsFormation(tactics, newForm, simPlayers);
                          setSelectedPrePitchPlayerId(null);
                          setLivePitchInteractionMode('sub');
                          applyPreMatchTacticsUpdate(
                            updated,
                            tx(
                              `試合前フォーメーションを【${newForm}】に変更しました`,
                              `Pre-match formation changed to ${tr(newForm)}`,
                              `Formación previa cambiada a ${tr(newForm)}`
                            )
                          );
                        }}
                        className="bg-slate-800 border border-blue-500/50 rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-none cursor-pointer"
                      >
                        {(Object.keys(FORMATION_TEMPLATES) as FormationName[]).map(f => (
                          <option key={f} value={f}>{tr(f)}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={autoPlacementMode}
                        onChange={e => setAutoPlacementMode(e.target.value as AutoPlacementMode)}
                        className="bg-[#0b0f17] border border-blue-500/40 rounded-lg px-2 py-1.5 text-xs font-bold text-cyan-200 cursor-pointer"
                      >
                        <option value="overall">{tx('総合能力重視', 'Best OVR', 'Mejor OVR')}</option>
                        <option value="tactical">{tx('戦術適性重視', 'Tactical Fit', 'Ajuste táctico')}</option>
                        <option value="condition">{tx('コンディション重視', 'Condition/Freshness', 'Estado físico')}</option>
                        <option value="balanced">{tx('バランス重視', 'Balanced', 'Equilibrado')}</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const poolIds = isNationalMatch
                            ? userNationCalledUpIds
                            : (effectiveUserClubId && state.clubs[effectiveUserClubId] ? state.clubs[effectiveUserClubId].playerIds : []);
                          if (poolIds.length === 0) return;
                          const arranged = autoArrangeTacticsLineup(
                            tactics,
                            poolIds,
                            simPlayers,
                            autoPlacementMode,
                            {
                              currentDate: state.currentDate,
                              competition: fixture.competition,
                              excludedPlayerIds: isNationalMatch ? [] : Array.from(calledUpNationalIdsSet)
                            }
                          );
                          const modeNames: Record<AutoPlacementMode, string> = {
                            overall: tx('総合能力重視', 'Best OVR', 'Mejor OVR'),
                            tactical: tx('戦術適性重視', 'Tactical Fit', 'Ajuste táctico'),
                            condition: tx('コンディション重視', 'Condition Focus', 'Estado físico'),
                            balanced: tx('バランス重視', 'Balanced', 'Equilibrado')
                          };
                          setSelectedPrePitchPlayerId(null);
                          applyPreMatchTacticsUpdate(
                            arranged,
                            tx(
                              `【${modeNames[autoPlacementMode]}】で自動配置を実行しました`,
                              `Auto-picked lineup (${modeNames[autoPlacementMode]})`,
                              `Alineación automática aplicada (${modeNames[autoPlacementMode]})`
                            )
                          );
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-blue-600/90 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        <span>{tx('自動配置実行', 'Auto Pick', 'Autoalinear')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Pre-Match Placement Mode Bar (フォーメーション配置 / 自由配置 / リセット) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.07]">
                    <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0b0f17] border border-white/[0.08] overflow-x-auto max-w-full">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPrePitchPlayerId(null);
                          setLivePitchInteractionMode('sub');
                          applyPreMatchTacticsUpdate(
                            { ...tactics, placementMode: 'formation' },
                            tx('「フォーメーション配置」モードに切り替えました', 'Switched to Formation Grid mode', 'Modo Formación estándar activado')
                          );
                        }}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                          (tactics.placementMode || 'formation') === 'formation'
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {tx('フォーメーション配置', 'Formation Grid', 'Formación fija')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPrePitchPlayerId(null);
                          setLivePitchInteractionMode('free');
                          const customPositions = syncCustomPositionsFromStarters(tactics, simPlayers);
                          applyPreMatchTacticsUpdate(
                            { ...tactics, placementMode: 'free', customPositions },
                            tx(
                              '「自由配置」モードに切り替えました。ピッチ上の選手をドラッグして自由な座標へ配置できます！',
                              'Free Placement enabled! Drag any player on the pitch to customize coordinates.',
                              '¡Colocación libre activada! Arrastra a los jugadores por el campo para ajustar sus posiciones.'
                            )
                          );
                        }}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                          tactics.placementMode === 'free'
                            ? 'bg-indigo-500 text-white shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Move className="w-3.5 h-3.5 shrink-0" />
                        <span>{tx('自由配置', 'Free Placement', 'Colocación libre')}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-slate-400 hidden sm:inline">
                        {tactics.placementMode === 'free'
                          ? tx('✋ 選手をドラッグで自由移動 / 2名タップで入替', 'Drag players freely / Tap 2 to swap', 'Arrastra jugadores / Toca 2 para intercambiar')
                          : tx('💡 2名タップでスタメン入替 / 「自由配置」で任意座標へ', 'Tap 2 starters to swap / Switch to Free mode to drag', 'Toca 2 titulares para cambiarlos / Usa Libre para arrastrar')}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPrePitchPlayerId(null);
                          const resetTac = resetFreePlacementToFormation(tactics, simPlayers);
                          applyPreMatchTacticsUpdate(
                            resetTac,
                            tx(
                              `フォーメーション【${tactics.formation}】の標準位置にリセットしました`,
                              `Reset positions to default ${tr(tactics.formation)} layout`,
                              `Posiciones restablecidas a ${tr(tactics.formation)}`
                            )
                          );
                        }}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer border border-white/[0.10] whitespace-nowrap shrink-0"
                        title={tx('標準フォーメーション座標にリセット', 'Reset to standard formation coordinates', 'Restablecer posiciones estándar')}
                      >
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                        <span>{tx('標準位置へリセット', 'Reset Positions', 'Restablecer')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Pre-Match Lineup Separation Banner (A: Permanent Squad vs B: Match-Specific Squad) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.07] text-xs">
                    <span className="text-slate-400">
                      {tx(
                        '※ここでの配置変更はこの試合専用（通常編成には自動上書きされません）',
                        '* Match-only lineup: permanent club formation is NOT overwritten automatically.',
                        '* Alineación solo para este partido: no sobrescribe la táctica habitual.'
                      )}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const resetB = cloneTacticsDeep(baseUserTactics);
                            setSelectedPrePitchPlayerId(null);
                            applyPreMatchTacticsUpdate(
                              resetB,
                              tx('通常のチーム編成（基本設定）に戻しました', 'Restored permanent team lineup', 'Alineación habitual restaurada')
                            );
                          }}
                          className="min-h-[34px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer border border-white/[0.10] whitespace-nowrap"
                        >
                          {tx('通常編成に戻す', 'Restore Permanent', 'Restaurar habitual')}
                        </button>
                        {onUpdateTactics && (
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateTactics(cloneTacticsDeep(tactics));
                              setSavedPreMatchFormation(true);
                              setPreMatchToast(
                                tx('この設定を通常のチーム編成にも保存しました', 'Saved this lineup to permanent team tactics', 'Guardado también en la táctica habitual del club')
                              );
                              setTimeout(() => setPreMatchToast(null), 3200);
                            }}
                            className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer border whitespace-nowrap transition-colors ${
                              savedPreMatchFormation
                                ? 'bg-blue-950/45 text-emerald-300 border-blue-500/40'
                                : 'bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-300 border-cyan-500/40'
                            }`}
                          >
                            {savedPreMatchFormation
                              ? tx('✓ 通常編成にも保存済み', '✓ Saved to Permanent', '✓ Guardado en habitual')
                              : tx('通常のチーム編成にも保存', 'Save to Permanent Squad', 'Guardar en táctica habitual')}
                          </button>
                        )}
                      </div>
                    </div>

                    {preMatchToast && (
                      <div className="text-xs font-bold text-emerald-300 bg-blue-950/45 border border-blue-500/40 rounded-xl px-3 py-1.5 flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{preMatchToast}</span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Home Pitch */}
                    {(() => {
                      const isEditableHome = isUserHome;
                      const isFree = isEditableHome && tactics.placementMode === 'free';
                      return (
                        <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl space-y-3">
                          <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-4 rounded-full" style={{ backgroundColor: homeClub?.primaryColor }} />
                              <span className="font-bold text-white text-sm">{homeClub?.name}</span>
                              {isUserHome && <span className="text-[10px] bg-blue-600 text-white font-bold px-1 rounded">YOU</span>}
                              {isFree && (
                                <span className="text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-bold px-1.5 py-0.5 rounded">
                                  {tx('自由配置中', 'Free Mode', 'Libre')}
                                </span>
                              )}
                            </div>
                            <span className="text-xs font-mono font-bold text-emerald-400 bg-blue-950/45 px-2 py-0.5 rounded-lg border border-blue-500/30">
                              {homeTactics.formation}
                            </span>
                          </div>
                          {isEditableHome && (
                            <div className="flex items-center justify-between text-[11px] text-slate-400 px-0.5">
                              <span>
                                {isFree
                                  ? tx('✋ ドラッグで自由配置（GK枠制限・重なり自動回避）', 'Drag players freely (GK box & spacing guarded)', 'Arrastra libremente (portero y separación protegidos)')
                                  : selectedPrePitchPlayerId
                                    ? tx('🔄 入替先の選手をタップしてください', 'Tap another player to swap positions', 'Toca al otro jugador para intercambiar')
                                    : tx('💡 選手を2名タップでポジション入替', 'Tap 2 players to swap positions', 'Toca 2 jugadores para intercambiarlos')}
                              </span>
                              {selectedPrePitchPlayerId && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedPrePitchPlayerId(null)}
                                  className="text-amber-400 font-bold hover:underline cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  {tx('選択解除 ✕', 'Clear ✕', 'Deseleccionar ✕')}
                                </button>
                              )}
                            </div>
                          )}
                        <div
                          ref={isEditableHome ? preUserPitchRef : undefined}
                          style={{ touchAction: isFree ? 'none' : 'auto' }}
                          className={`fm-pitch-surface relative w-full ${isEditableHome ? 'h-96 sm:h-[410px]' : 'h-80 md:h-[410px]'} bg-emerald-950/80 rounded-2xl border-2 ${
                            isFree ? 'border-indigo-500/60' : 'border-emerald-600/40'
                          } overflow-hidden shadow-inner select-none`}
                        >
                          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-blue-500/30 pointer-events-none" />
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full border border-blue-500/30 pointer-events-none" />
                          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-14 border-b border-x border-blue-500/30 pointer-events-none" />
                          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-32 h-14 border-t border-x border-blue-500/30 pointer-events-none" />
                          <TacticalOverlaySVG
                            instructions={homeTactics.instructions}
                            starterCoords={homeStartersList.map(st => ({ x: st.pitchX, y: st.pitchY, position: st.position }))}
                            selectedCoord={
                              isEditableHome && selectedPrePitchPlayerId
                                ? (() => {
                                    const sel = homeStartersList.find(st => st.player?.id === selectedPrePitchPlayerId);
                                    return sel ? { x: sel.pitchX, y: sel.pitchY } : null;
                                  })()
                                : null
                            }
                          />
                          {homeStartersList.map((s, idx) => {
                            const p = s.player;
                            const isDraggingThis = isEditableHome && draggingPrePlayerId === p.id;
                            const isSelected = isEditableHome && selectedPrePitchPlayerId === p.id;
                            const fit = isEditableHome ? getPositionFitOvr(p, s.position) : null;
                            return (
                              <div
                                key={p.id || idx}
                                style={{
                                  left: `${s.pitchX}%`,
                                  top: `${s.pitchY}%`,
                                  touchAction: isFree ? 'none' : 'manipulation',
                                  transition: isDraggingThis
                                    ? 'none'
                                    : 'left 0.25s ease-out, top 0.25s ease-out'
                                }}
                                onPointerDown={(e) => {
                                  if (!isFree) return;
                                  e.stopPropagation();
                                  try {
                                    e.currentTarget.setPointerCapture(e.pointerId);
                                  } catch {
                                    // ignore
                                  }
                                  preDragMovedRef.current = false;
                                  latestDragTacticsRef.current = tactics;
                                  setDraggingPrePlayerId(p.id);
                                }}
                                onPointerMove={(e) => {
                                  if (!isFree || draggingPrePlayerId !== p.id || !preUserPitchRef.current) return;
                                  e.stopPropagation();
                                  const rect = preUserPitchRef.current.getBoundingClientRect();
                                  if (rect.width <= 0 || rect.height <= 0) return;
                                  const normX = (e.clientX - rect.left) / rect.width;
                                  const normY = (e.clientY - rect.top) / rect.height;
                                  preDragMovedRef.current = true;
                                  const baseTac = latestDragTacticsRef.current || tactics;
                                  const updated = applyFreePlacementMove(
                                    baseTac,
                                    p.id,
                                    normX,
                                    normY,
                                    p.position === 'GK' || s.position === 'GK',
                                    simPlayers
                                  );
                                  latestDragTacticsRef.current = updated;
                                  syncUserAndLiveTactics(updated, true);
                                }}
                                onPointerUp={(e) => {
                                  if (!isEditableHome || draggingPrePlayerId !== p.id) return;
                                  try {
                                    e.currentTarget.releasePointerCapture(e.pointerId);
                                  } catch {
                                    // ignore
                                  }
                                  setDraggingPrePlayerId(null);
                                  if (preDragMovedRef.current && latestDragTacticsRef.current) {
                                    const committed = latestDragTacticsRef.current;
                                    latestDragTacticsRef.current = null;
                                    const movedSlot = committed.lineup.starters.find(st => st.playerId === p.id);
                                    applyPreMatchTacticsUpdate(
                                      committed,
                                      tx(
                                        `自由配置を更新しました（${formatPlayerShortName(p.name, language)}: ${movedSlot?.position || s.position}）`,
                                        `Updated free position (${formatPlayerShortName(p.name, language)}: ${movedSlot?.position || s.position})`,
                                        `Posición libre actualizada (${formatPlayerShortName(p.name, language)}: ${movedSlot?.position || s.position})`
                                      )
                                    );
                                  }
                                }}
                                onPointerCancel={() => {
                                  if (isEditableHome && draggingPrePlayerId === p.id) {
                                    setDraggingPrePlayerId(null);
                                    latestDragTacticsRef.current = null;
                                  }
                                }}
                                onClick={() => {
                                  if (!isEditableHome) return;
                                  if (isFree && preDragMovedRef.current) {
                                    preDragMovedRef.current = false;
                                    return;
                                  }
                                  if (!selectedPrePitchPlayerId) {
                                    setSelectedPrePitchPlayerId(p.id);
                                  } else if (selectedPrePitchPlayerId === p.id) {
                                    setSelectedPrePitchPlayerId(null);
                                  } else {
                                    handlePreMatchPitchSwap(selectedPrePitchPlayerId, p.id);
                                  }
                                }}
                                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center ${
                                  isDraggingThis ? 'z-40 scale-115 drop-shadow-2xl' : isSelected ? 'z-30 scale-110' : 'z-10'
                                } ${
                                  isFree
                                    ? 'cursor-grab active:cursor-grabbing'
                                    : isEditableHome
                                      ? 'cursor-pointer hover:scale-105'
                                      : ''
                                }`}
                              >
                                {isEditableHome && fit && (
                                  <div className="flex items-center gap-0.5 mb-0.5 shadow-sm">
                                    <span className="px-1 rounded-l text-[8px] font-black bg-[#0b0f17]/95 text-emerald-400 border-l border-y border-white/[0.10]">
                                      {s.position}
                                    </span>
                                    <span className={`px-1 rounded-r text-[8px] font-black border-r border-y border-white/[0.10] ${
                                      fit.fitGrade === 'S' ? 'bg-emerald-600 text-white' :
                                      fit.fitGrade === 'A' ? 'bg-blue-600 text-white' :
                                      fit.fitGrade === 'B' ? 'bg-amber-600 text-white' :
                                      fit.fitGrade === 'C' ? 'bg-orange-600 text-white' : 'bg-red-700 text-white'
                                    }`}>
                                      {fit.fitGrade}
                                    </span>
                                  </div>
                                )}
                                <AbstractPlayerAvatar
                                  position={s.position}
                                  shirtNumber={p.shirtNumber}
                                  primaryColor={homeClub?.primaryColor || '#10b981'}
                                  size="xs"
                                  showPositionBadge={false}
                                  isSelected={isSelected || isDraggingThis}
                                />
                                <div className="bg-[#0b0f17]/90 text-white text-[9px] font-bold px-1 rounded border border-white/[0.10] mt-0.5 truncate max-w-[68px] text-center">
                                  {formatPlayerShortName(p.name, language)}
                                </div>
                                <div className="w-11 mt-0.5">
                                  <FatigueGauge fatigue={p.fatigue ?? 0} size="xs" showLabel={false} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Away Pitch */}
                  {(() => {
                    const isEditableAway = !isUserHome;
                    const isFree = isEditableAway && tactics.placementMode === 'free';
                    return (
                      <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl space-y-3">
                        <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded-full" style={{ backgroundColor: awayClub?.primaryColor }} />
                            <span className="font-bold text-white text-sm">{awayClub?.name}</span>
                            {!isUserHome && <span className="text-[10px] bg-blue-600 text-white font-bold px-1 rounded">YOU</span>}
                            {isFree && (
                              <span className="text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-bold px-1.5 py-0.5 rounded">
                                {tx('自由配置中', 'Free Mode', 'Libre')}
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-mono font-bold text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded-lg border border-blue-500/30">
                            {awayTactics.formation}
                          </span>
                        </div>
                        {isEditableAway && (
                          <div className="flex items-center justify-between text-[11px] text-slate-400 px-0.5">
                            <span>
                              {isFree
                                ? tx('✋ ドラッグで自由配置（GK枠制限・重なり自動回避）', 'Drag players freely (GK box & spacing guarded)', 'Arrastra libremente (portero y separación protegidos)')
                                : selectedPrePitchPlayerId
                                  ? tx('🔄 入替先の選手をタップしてください', 'Tap another player to swap positions', 'Toca al otro jugador para intercambiar')
                                  : tx('💡 選手を2名タップでポジション入替', 'Tap 2 players to swap positions', 'Toca 2 jugadores para intercambiarlos')}
                            </span>
                            {selectedPrePitchPlayerId && (
                              <button
                                type="button"
                                onClick={() => setSelectedPrePitchPlayerId(null)}
                                className="text-amber-400 font-bold hover:underline cursor-pointer whitespace-nowrap shrink-0"
                              >
                                {tx('選択解除 ✕', 'Clear ✕', 'Deseleccionar ✕')}
                              </button>
                            )}
                          </div>
                        )}
                        <div
                          ref={isEditableAway ? preUserPitchRef : undefined}
                          style={{ touchAction: isFree ? 'none' : 'auto' }}
                          className={`fm-pitch-surface relative w-full ${isEditableAway ? 'h-96 sm:h-[410px]' : 'h-80 md:h-[410px]'} bg-emerald-950/80 rounded-2xl border-2 ${
                            isFree ? 'border-indigo-500/60' : 'border-emerald-600/40'
                          } overflow-hidden shadow-inner select-none`}
                        >
                          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-blue-500/30 pointer-events-none" />
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full border border-blue-500/30 pointer-events-none" />
                          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-14 border-b border-x border-blue-500/30 pointer-events-none" />
                          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-32 h-14 border-t border-x border-blue-500/30 pointer-events-none" />
                          <TacticalOverlaySVG
                            instructions={awayTactics.instructions}
                            starterCoords={awayStartersList.map(st => ({ x: st.pitchX, y: st.pitchY, position: st.position }))}
                            selectedCoord={
                              isEditableAway && selectedPrePitchPlayerId
                                ? (() => {
                                    const sel = awayStartersList.find(st => st.player?.id === selectedPrePitchPlayerId);
                                    return sel ? { x: sel.pitchX, y: sel.pitchY } : null;
                                  })()
                                : null
                            }
                          />
                          {awayStartersList.map((s, idx) => {
                            const p = s.player;
                            const isDraggingThis = isEditableAway && draggingPrePlayerId === p.id;
                            const isSelected = isEditableAway && selectedPrePitchPlayerId === p.id;
                            const fit = isEditableAway ? getPositionFitOvr(p, s.position) : null;
                            return (
                              <div
                                key={p.id || idx}
                                style={{
                                  left: `${s.pitchX}%`,
                                  top: `${s.pitchY}%`,
                                  touchAction: isFree ? 'none' : 'manipulation',
                                  transition: isDraggingThis
                                    ? 'none'
                                    : 'left 0.25s ease-out, top 0.25s ease-out'
                                }}
                                onPointerDown={(e) => {
                                  if (!isFree) return;
                                  e.stopPropagation();
                                  try {
                                    e.currentTarget.setPointerCapture(e.pointerId);
                                  } catch {
                                    // ignore
                                  }
                                  preDragMovedRef.current = false;
                                  latestDragTacticsRef.current = tactics;
                                  setDraggingPrePlayerId(p.id);
                                }}
                                onPointerMove={(e) => {
                                  if (!isFree || draggingPrePlayerId !== p.id || !preUserPitchRef.current) return;
                                  e.stopPropagation();
                                  const rect = preUserPitchRef.current.getBoundingClientRect();
                                  if (rect.width <= 0 || rect.height <= 0) return;
                                  const normX = (e.clientX - rect.left) / rect.width;
                                  const normY = (e.clientY - rect.top) / rect.height;
                                  preDragMovedRef.current = true;
                                  const baseTac = latestDragTacticsRef.current || tactics;
                                  const updated = applyFreePlacementMove(
                                    baseTac,
                                    p.id,
                                    normX,
                                    normY,
                                    p.position === 'GK' || s.position === 'GK',
                                    simPlayers
                                  );
                                  latestDragTacticsRef.current = updated;
                                  syncUserAndLiveTactics(updated, true);
                                }}
                                onPointerUp={(e) => {
                                  if (!isEditableAway || draggingPrePlayerId !== p.id) return;
                                  try {
                                    e.currentTarget.releasePointerCapture(e.pointerId);
                                  } catch {
                                    // ignore
                                  }
                                  setDraggingPrePlayerId(null);
                                  if (preDragMovedRef.current && latestDragTacticsRef.current) {
                                    const committed = latestDragTacticsRef.current;
                                    latestDragTacticsRef.current = null;
                                    const movedSlot = committed.lineup.starters.find(st => st.playerId === p.id);
                                      applyPreMatchTacticsUpdate(
                                        committed,
                                        tx(
                                          `自由配置を更新しました（${formatPlayerShortName(p.name, language)}: ${movedSlot?.position || s.position}）`,
                                          `Updated free position (${formatPlayerShortName(p.name, language)}: ${movedSlot?.position || s.position})`,
                                          `Posición libre actualizada (${formatPlayerShortName(p.name, language)}: ${movedSlot?.position || s.position})`
                                        )
                                      );
                                  }
                                }}
                                onPointerCancel={() => {
                                  if (isEditableAway && draggingPrePlayerId === p.id) {
                                    setDraggingPrePlayerId(null);
                                    latestDragTacticsRef.current = null;
                                  }
                                }}
                                onClick={() => {
                                  if (!isEditableAway) return;
                                  if (isFree && preDragMovedRef.current) {
                                    preDragMovedRef.current = false;
                                    return;
                                  }
                                  if (!selectedPrePitchPlayerId) {
                                    setSelectedPrePitchPlayerId(p.id);
                                  } else if (selectedPrePitchPlayerId === p.id) {
                                    setSelectedPrePitchPlayerId(null);
                                  } else {
                                    handlePreMatchPitchSwap(selectedPrePitchPlayerId, p.id);
                                  }
                                }}
                                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center ${
                                  isDraggingThis ? 'z-40 scale-115 drop-shadow-2xl' : isSelected ? 'z-30 scale-110' : 'z-10'
                                } ${
                                  isFree
                                    ? 'cursor-grab active:cursor-grabbing'
                                    : isEditableAway
                                      ? 'cursor-pointer hover:scale-105'
                                      : ''
                                }`}
                              >
                                {isEditableAway && fit && (
                                  <div className="flex items-center gap-0.5 mb-0.5 shadow-sm">
                                    <span className="px-1 rounded-l text-[8px] font-black bg-[#0b0f17]/95 text-emerald-400 border-l border-y border-white/[0.10]">
                                      {s.position}
                                    </span>
                                    <span className={`px-1 rounded-r text-[8px] font-black border-r border-y border-white/[0.10] ${
                                      fit.fitGrade === 'S' ? 'bg-emerald-600 text-white' :
                                      fit.fitGrade === 'A' ? 'bg-blue-600 text-white' :
                                      fit.fitGrade === 'B' ? 'bg-amber-600 text-white' :
                                      fit.fitGrade === 'C' ? 'bg-orange-600 text-white' : 'bg-red-700 text-white'
                                    }`}>
                                      {fit.fitGrade}
                                    </span>
                                  </div>
                                )}
                                <AbstractPlayerAvatar
                                  position={s.position}
                                  shirtNumber={p.shirtNumber}
                                  primaryColor={awayClub?.primaryColor || '#3b82f6'}
                                  size="xs"
                                  showPositionBadge={false}
                                  isSelected={isSelected || isDraggingThis}
                                />
                                <div className="bg-[#0b0f17]/90 text-white text-[9px] font-bold px-1 rounded border border-white/[0.10] mt-0.5 truncate max-w-[68px] text-center">
                                  {formatPlayerShortName(p.name, language)}
                                </div>
                                <div className="w-11 mt-0.5">
                                  <FatigueGauge fatigue={p.fatigue ?? 0} size="xs" showLabel={false} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* PRE-MATCH TAB 2: SQUAD AND CONDITION LIST */}
            {preMatchTab === 'squad' && (
              <div className="space-y-4">
                {/* Starters */}
                <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-6 shadow-xl space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>⚽ {isUserHome ? homeClub?.name : awayClub?.name} {tx('先発メンバー (11名)', 'Starting XI (11)', 'Once Inicial (11)')}</span>
                    </h3>
                    <span className="text-xs font-mono text-emerald-400 font-bold">{tx('先発 XI', 'Starting XI', 'Titulares')}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {userStarters.map(p => {
                      const isSuspended = isPlayerSuspendedForCompetition(p, fixture.competition).isSuspended;
                      const isInjured = p.injuryStatus === 'INJURED' || p.injury?.isInjured;
                      const isNtAway = calledUpNationalIdsSet.has(p.id);

                      return (
                        <div key={p.id} className="p-3 rounded-2xl bg-[#0e1420]/85 border border-white/[0.08] space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[10px] text-slate-500 font-mono">#{p.shirtNumber}</span>
                              <span className="text-xs font-bold text-blue-400 font-mono w-7 shrink-0">{p.position}</span>
                              <span className="text-xs font-bold text-white truncate">{localizePlayer(p.name)}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isSuspended ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-red-900/80 text-red-200 border border-red-700 font-bold whitespace-nowrap">
                                  {tx('出場停止', 'Suspended', 'Sancionado')}
                                </span>
                              ) : isInjured ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-rose-900/80 text-rose-200 border border-rose-700 font-bold whitespace-nowrap">
                                  {tx('負傷', 'Injured', 'Lesionado')}
                                </span>
                              ) : isNtAway ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-sky-900/80 text-sky-200 border border-sky-700 font-bold whitespace-nowrap">
                                  {tx('代表招集中', 'Int\'l Duty', 'Con su selección')}
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 font-semibold whitespace-nowrap">
                                  {tx('出場可', 'Available', 'Disponible')}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setManualReplaceTarget(p)}
                                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 border border-white/[0.10] cursor-pointer whitespace-nowrap"
                              >
                                {tx('変更', 'Swap', 'Cambiar')}
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                            <div className="flex items-center gap-2">
                              <span>OVR {p.ovr}</span>
                              <span>STA {p.stamina || 75}</span>
                            </div>
                            <ConditionDot condition={p.condition} showLabel />
                          </div>
                          <FatigueGauge fatigue={p.fatigue} size="sm" showFraction />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Bench */}
                <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-6 shadow-xl space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>💺 {tx(`ベンチ入りメンバー (${userBench.length}名)`, `Bench (${userBench.length})`, `Banquillo (${userBench.length})`)}</span>
                    </h3>
                    <span className="text-xs font-mono text-slate-400">{tx('控え', 'Subs', 'Suplentes')}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {userBench.map(p => {
                      const isSuspended = isPlayerSuspendedForCompetition(p, fixture.competition).isSuspended;
                      const isInjured = p.injuryStatus === 'INJURED' || p.injury?.isInjured;
                      const isNtAway = calledUpNationalIdsSet.has(p.id);

                      return (
                        <div key={p.id} className="p-3 rounded-2xl bg-[#0e1420]/65 border border-white/[0.08] space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[10px] text-slate-500 font-mono">#{p.shirtNumber}</span>
                              <span className="text-xs font-bold text-slate-400 font-mono w-7 shrink-0">{p.position}</span>
                              <span className="text-xs font-bold text-slate-200 truncate">{localizePlayer(p.name)}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isSuspended ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-red-900/80 text-red-200 border border-red-700 font-bold whitespace-nowrap">
                                  {tx('出場停止', 'Suspended', 'Sancionado')}
                                </span>
                              ) : isInjured ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-rose-900/80 text-rose-200 border border-rose-700 font-bold whitespace-nowrap">
                                  {tx('負傷', 'Injured', 'Lesionado')}
                                </span>
                              ) : isNtAway ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-sky-900/80 text-sky-200 border border-sky-700 font-bold whitespace-nowrap">
                                  {tx('代表招集中', 'Int\'l Duty', 'Con su selección')}
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 font-semibold whitespace-nowrap">
                                  {tx('出場可', 'Available', 'Disponible')}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setManualReplaceTarget(p)}
                                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 border border-white/[0.10] cursor-pointer whitespace-nowrap"
                              >
                                {tx('変更', 'Swap', 'Cambiar')}
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                            <div className="flex items-center gap-2">
                              <span>OVR {p.ovr}</span>
                              <span>STA {p.stamina || 75}</span>
                            </div>
                            <ConditionDot condition={p.condition} showLabel />
                          </div>
                          <FatigueGauge fatigue={p.fatigue} size="sm" showFraction />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* PRE-MATCH TAB 3: TACTICS INFO & INTERACTIVE PRE-MATCH ANALYSIS */}
            {preMatchTab === 'tactics' && (
              <div className="space-y-4">
                <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-4">
                  <div className="border-b border-white/[0.08] pb-2">
                    <h3 className="text-sm font-bold text-white">
                      {tx('チーム戦術詳細比較', 'Team Tactical Comparison', 'Comparativa Táctica de Equipos')}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {tx(
                        '両チームのフォーメーション、攻撃・守備スタイル、プレス強度です。',
                        'Formations, attacking/defensive styles, and pressing intensity for both sides.',
                        'Formaciones, estilos ofensivos/defensivos e intensidad de presión de ambos equipos.'
                      )}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Home Club */}
                    <div className="p-4 rounded-2xl bg-[#0b0f17] border border-white/[0.08] space-y-3">
                      <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                        <span className="font-bold text-white text-sm">{homeClub?.name}</span>
                        <span className="text-xs font-mono font-bold text-emerald-400">{homeTactics.formation}</span>
                      </div>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1 border-b border-white/[0.08]/40">
                          <span className="text-slate-400">{t.attackingStyle}</span>
                          <span className="font-bold text-slate-200">{localizeTactic(homeTactics.instructions?.attackingStyle || 'ポゼッション・パス')}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-white/[0.08]/40">
                          <span className="text-slate-400">{t.defensiveStyle}</span>
                          <span className="font-bold text-slate-200">{localizeTactic(homeTactics.instructions?.defensiveStyle || 'ハイプレス')}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-white/[0.08]/40">
                          <span className="text-slate-400">{t.pressIntensity}</span>
                          <span className="font-bold text-slate-200">{localizeTactic(homeTactics.instructions?.pressIntensity || '非常に激しい')}</span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-slate-400">{t.defensiveLine}</span>
                          <span className="font-bold text-slate-200">{localizeTactic(homeTactics.instructions?.defensiveLine || 'ハイライン')}</span>
                        </div>
                      </div>
                    </div>

                    {/* Away Club */}
                    <div className="p-4 rounded-2xl bg-[#0b0f17] border border-white/[0.08] space-y-3">
                      <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                        <span className="font-bold text-white text-sm">{awayClub?.name}</span>
                        <span className="text-xs font-mono font-bold text-blue-400">{awayTactics.formation}</span>
                      </div>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1 border-b border-white/[0.08]/40">
                          <span className="text-slate-400">{t.attackingStyle}</span>
                          <span className="font-bold text-slate-200">{localizeTactic(awayTactics.instructions?.attackingStyle || 'ダイレクト・カウンター')}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-white/[0.08]/40">
                          <span className="text-slate-400">{t.defensiveStyle}</span>
                          <span className="font-bold text-slate-200">{localizeTactic(awayTactics.instructions?.defensiveStyle || 'ミドルブロック')}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-white/[0.08]/40">
                          <span className="text-slate-400">{t.pressIntensity}</span>
                          <span className="font-bold text-slate-200">{localizeTactic(awayTactics.instructions?.pressIntensity || '標準的')}</span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-slate-400">{t.defensiveLine}</span>
                          <span className="font-bold text-slate-200">{localizeTactic(awayTactics.instructions?.defensiveLine || '標準')}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Multi-Angle Interactive Pre-Match Tactical Analysis Panel */}
                {homeClub && awayClub && (() => {
                  const userClubObj = isUserHome ? homeClub : awayClub;
                  const oppClubObj = isUserHome ? awayClub : homeClub;
                  const oppTacObj = isUserHome ? awayTactics : homeTactics;
                  const analysisOptions = buildPreMatchTacticalAnalysis({
                    fixture,
                    userClub: userClubObj,
                    oppClub: oppClubObj,
                    userTactics: tactics,
                    oppTactics: oppTacObj,
                    players: simPlayers,
                    language
                  });
                  const activeOption = analysisOptions.find(o => o.id === selectedAnalysisId) || analysisOptions[0];

                  return (
                    <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
                        <div>
                          <h3 className="text-sm font-bold text-white flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-emerald-400" />
                            <span>
                              {tx(
                                '試合前 戦術アナリスト分析（全10観点・戦術反映可）',
                                'Pre-Match Tactical Analyst Brief (10 Angles · One-Click Apply)',
                                'Informe del Analista Táctico (10 Claves · Aplicable)'
                              )}
                            </span>
                          </h3>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {tx(
                              '相手データ・自チームの疲労や相性から確認したい分析項目を選択してください。',
                              'Select an analysis topic to inspect matchup edges, fatigue risks, and recommended adjustments.',
                              'Selecciona un punto de análisis para revisar emparejamientos, fatiga y ajustes tácticos.'
                            )}
                          </p>
                        </div>
                        {preMatchToast && (
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-blue-500/40 text-emerald-300 text-xs font-bold">
                            {preMatchToast}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {analysisOptions.map(opt => {
                          const isSelected = opt.id === activeOption?.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setSelectedAnalysisId(opt.id)}
                              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                                isSelected
                                  ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-sm'
                                  : 'bg-[#0e1420]/75 border-white/[0.08] text-slate-300 hover:border-slate-600'
                              }`}
                            >
                              <span className="inline-block text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300">
                                {tr(opt.badge)}
                              </span>
                              <div className="text-[11px] font-bold leading-snug line-clamp-2">{tr(opt.title)}</div>
                            </button>
                          );
                        })}
                      </div>

                      {activeOption && (
                        <div className="rounded-2xl bg-[#0b0f17]/90 border border-blue-500/30 p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-emerald-400">{tr(activeOption.questionPrompt)}</span>
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-blue-500/30 text-[10px] font-bold shrink-0">
                              {tr(activeOption.badge)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-200 leading-relaxed">{tr(activeOption.analysisReport)}</p>
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.07]">
                            <div className="text-xs text-slate-300">
                              {tx('推奨戦術プラン', 'Recommended Plan', 'Plan Recomendado')}: <strong className="text-amber-300">{tr(activeOption.tacticalProposalLabel)}</strong>
                            </div>
                            {activeOption.recommendedAdjustment && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextTac: TeamTactics = {
                                    ...tactics,
                                    instructions: {
                                      ...tactics.instructions,
                                      ...activeOption.recommendedAdjustment
                                    }
                                  };
                                  applyPreMatchTacticsUpdate(
                                    nextTac,
                                    tx(
                                      `分析提案「${activeOption.tacticalProposalLabel}」を戦術へ適用しました`,
                                      `Applied plan: "${tr(activeOption.tacticalProposalLabel)}"`,
                                      `Plan aplicado: "${tr(activeOption.tacticalProposalLabel)}"`
                                    )
                                  );
                                }}
                                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold cursor-pointer shadow-sm whitespace-nowrap"
                              >
                                {tx('この提案を戦術に反映', 'Apply Plan to Tactics', 'Aplicar a la táctica')}
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

            {/* PRE-MATCH TAB 4: OPPONENT TACTICAL SCOUTING REPORT (6 SECTIONS, NO PREDICTED XI) */}
            {preMatchTab === 'analysis' && opponentAnalysis && (
              <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>{t.oaTitle} · {opponentAnalysis.opponentName}</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">{t.oaSubtitle}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-1 rounded bg-[#0b0f17] border border-white/[0.10] text-xs font-mono font-bold text-emerald-400 tabular-nums">
                      {tx('分析信頼度', 'Report Confidence', 'Fiabilidad del informe')}: {opponentAnalysis.confidenceScore}% ({opponentAnalysis.confidenceLabel})
                    </span>
                    <span className="px-2.5 py-1 rounded bg-[#0b0f17] border border-white/[0.10] text-xs font-mono text-cyan-300">
                      {opponentAnalysis.confirmedInfo?.[1] || `${t.oaRecentFormLabel}: ${opponentAnalysis.updatedDate}`}
                    </span>
                  </div>
                </div>

                {/* 1 & 2: Basic Tactics + Attack Analysis */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#0e1420]/85 border border-blue-500/30 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-emerald-400">{t.oaSecBasicTactics}</div>
                      <span className="px-2 py-0.5 rounded bg-emerald-950/80 border border-blue-500/30 text-[10px] font-mono text-emerald-300">
                        {(opponentAnalysis.basicTactics?.possessionVsDirect || '').split('（')[0].split(' (')[0] || 'Tactical Profile'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 rounded-lg bg-[#121926] border border-white/[0.08]">
                        <span className="text-slate-500 block text-[10px]">{t.attackingStyle}</span>
                        <span className="text-white font-semibold">{opponentAnalysis.basicTactics?.attackingStyle}</span>
                      </div>
                      <div className="p-2 rounded-lg bg-[#121926] border border-white/[0.08]">
                        <span className="text-slate-500 block text-[10px]">{t.defensiveStyle}</span>
                        <span className="text-white font-semibold">{opponentAnalysis.basicTactics?.defensiveStyle}</span>
                      </div>
                      <div className="p-2 rounded-lg bg-[#121926] border border-white/[0.08]">
                        <span className="text-slate-500 block text-[10px]">{t.tempo}</span>
                        <span className="text-white font-semibold">{opponentAnalysis.basicTactics?.transitionTendency}</span>
                      </div>
                      <div className="p-2 rounded-lg bg-[#121926] border border-white/[0.08]">
                        <span className="text-slate-500 block text-[10px]">{t.defensiveLine}</span>
                        <span className="text-white font-semibold">{opponentAnalysis.basicTactics?.defensiveLineHeight}</span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{opponentAnalysis.basicTactics?.summary}</p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0e1420]/85 border border-cyan-500/30 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-cyan-300">{t.oaSecAttackAnalysis}</div>
                      <span className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/30 text-[10px] font-mono text-cyan-200 max-w-[60%] truncate">
                        {(opponentAnalysis.attackAnalysis?.centerVsFlank || '').split('（')[0].split(' (')[0]}
                      </span>
                    </div>
                    <div className="text-[11px] space-y-1.5 text-slate-300">
                      <div>
                        <span className="text-slate-400 font-semibold">{tx('ビルドアップ', 'Build-Up', 'Salida de balón')}: </span>
                        <span>{opponentAnalysis.attackAnalysis?.buildUpRoute}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-semibold">{tx('崩し・フィニッシュ', 'Chance Creation', 'Creación de ocasiones')}: </span>
                        <span>{opponentAnalysis.attackAnalysis?.fastBreakVsPossession}</span>
                      </div>
                      <div className="pt-1">
                        <span className="text-cyan-300 font-semibold block mb-1">{t.oaKeyAttackingZones}:</span>
                        <ul className="space-y-1">
                          {(opponentAnalysis.attackAnalysis?.highlights || []).map((zone, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="text-cyan-400 font-mono">•</span>
                              <span>{zone}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="pt-1 border-t border-white/[0.07] text-slate-400">
                        {tx('クロス・裏狙い傾向', 'Cross & Direct Threat', 'Centros y juego directo')}: {opponentAnalysis.attackAnalysis?.crossFrequency}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3 & 4: Defense Analysis + In-Match Tactical Shifts */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#0e1420]/85 border border-amber-500/30 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-amber-300">{t.oaSecDefenseAnalysis}</div>
                      <span className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-500/30 text-[10px] font-mono text-amber-200 max-w-[60%] truncate">
                        {opponentAnalysis.defenseAnalysis?.markType?.split('（')[0].split(' (')[0]}
                      </span>
                    </div>
                    <div className="text-[11px] space-y-1.5 text-slate-300">
                      <div>
                        <span className="text-slate-400 font-semibold">{tx('プレストリガー', 'Press Trigger', 'Detonante de presión')}: </span>
                        <span>{opponentAnalysis.defenseAnalysis?.pressTrigger}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-semibold">{tx('ブロック形状', 'Block Shape', 'Altura del bloque')}: </span>
                        <span>{opponentAnalysis.defenseAnalysis?.blockHeight}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-semibold">{tx('ネガティブトランジション', 'Transition Defense', 'Transición defensiva')}: </span>
                        <span>{opponentAnalysis.defenseAnalysis?.counterVulnerability}</span>
                      </div>
                      <div className="pt-1">
                        <span className="text-amber-300 font-semibold block mb-1">{t.oaDefensiveWeakPoints}:</span>
                        <ul className="space-y-1">
                          {(opponentAnalysis.defenseAnalysis?.highlights || []).map((wk, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="text-amber-400 font-mono">•</span>
                              <span>{wk}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0e1420]/85 border border-indigo-500/30 space-y-2.5">
                    <div className="text-xs font-bold text-indigo-300">{t.oaSecInMatchShifts}</div>
                    <div className="space-y-2 text-[11px] text-slate-300">
                      <div className="p-2 rounded-lg bg-[#121926] border border-white/[0.08]">
                        <span className="text-rose-300 font-bold block">{t.oaTrailingPlan}</span>
                        <span>{opponentAnalysis.inMatchTacticalShifts?.whenTrailing}</span>
                      </div>
                      <div className="p-2 rounded-lg bg-[#121926] border border-white/[0.08]">
                        <span className="text-emerald-300 font-bold block">{t.oaLeadingPlan}</span>
                        <span>{opponentAnalysis.inMatchTacticalShifts?.whenLeading}</span>
                      </div>
                      <div className="p-2 rounded-lg bg-[#121926] border border-white/[0.08]">
                        <span className="text-sky-300 font-bold block">{t.oaBalancedPlan}</span>
                        <span>{opponentAnalysis.inMatchTacticalShifts?.balanceChanges}</span>
                      </div>
                      {opponentAnalysis.inMatchTacticalShifts?.secondHalfPressShift && (
                        <div className="p-2 rounded-lg bg-[#121926] border border-white/[0.08] text-slate-300">
                          {opponentAnalysis.inMatchTacticalShifts.secondHalfPressShift}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 5 & 6: Second-Half Sub Predictions + Weaknesses & Counters */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#0e1420]/85 border border-purple-500/30 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-purple-300">{t.oaSecSecondHalfSubs}</div>
                      <span className="px-2 py-0.5 rounded bg-purple-950/80 border border-purple-500/30 text-[10px] font-mono text-purple-200 shrink-0">
                        60&apos; - 85&apos;
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {opponentAnalysis.secondHalfSubPredictions?.headline}
                    </p>
                    <ul className="space-y-1.5 text-[11px] text-slate-300">
                      {(opponentAnalysis.secondHalfSubPredictions?.predictedImpactProfiles || []).map((item, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-purple-400 font-mono">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-1.5 border-t border-white/[0.08] text-[10px] text-slate-400">
                      {opponentAnalysis.secondHalfSubPredictions?.fatigueCoverTendency}
                    </div>
                    <div className="p-2 rounded-lg bg-purple-950/30 border border-purple-500/20 text-[10px] text-purple-200/90">
                      {opponentAnalysis.secondHalfSubPredictions?.noteDisclaimer || t.oaDisclaimerPrediction}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0e1420]/85 border border-blue-500/40 space-y-2.5">
                    <div className="text-xs font-bold text-emerald-300">{t.oaSecWeaknessesCounters}</div>
                    <div>
                      <span className="text-[11px] font-bold text-rose-300 block mb-1">
                        {tx('突くべき弱点', 'Exploitable Weaknesses', 'Puntos débiles explotables')}
                      </span>
                      <ul className="space-y-1 text-[11px] text-slate-300">
                        {(opponentAnalysis.weaknessesAndCounters?.weaknesses || []).map((w, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="text-rose-400 font-mono">•</span>
                            <span>{w}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="pt-1">
                      <span className="text-[11px] font-bold text-emerald-300 block mb-1">{t.oaCounterMeasures}</span>
                      <ul className="space-y-1 text-[11px] text-slate-200">
                        {[
                          ...(opponentAnalysis.weaknessesAndCounters?.recommendedAttackRoutes || []),
                          ...(opponentAnalysis.weaknessesAndCounters?.recommendedTacticalCounters || [])
                        ].map((c, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="text-emerald-400 font-mono">✓</span>
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-2.5 rounded-lg bg-blue-950/35 border border-blue-500/30 text-[11px] text-emerald-200 space-y-1">
                      <strong className="block text-[10px] text-emerald-400">{t.oaMatchupFocus}</strong>
                      {(opponentAnalysis.weaknessesAndCounters?.defensivePrecautions || []).map((p, idx) => (
                        <div key={idx}>• {p}</div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PRE-MATCH TAB 5: MATCH PREVIEW */}
            {preMatchTab === 'preview' && (
              <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-4">
                <div className="border-b border-white/[0.08] pb-2">
                  <h3 className="text-sm font-bold text-white">
                    {tx('試合・会場インフォメーション', 'Match & Venue Information', 'Información del Partido y Estadio')}
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-[#0b0f17] rounded-2xl border border-white/[0.08] space-y-1">
                    <span className="text-slate-500 font-mono text-[11px] block">
                      {tx('大会 / ラウンド', 'Competition / Round', 'Competición / Ronda')}
                    </span>
                    <span className="text-white font-bold">
                      {localizeComp(fixture.competitionName || fixture.competition)} · {fixture.round ? tr(fixture.round) : tx('公式戦', 'Official Match', 'Partido Oficial')}
                    </span>
                  </div>
                  <div className="p-3 bg-[#0b0f17] rounded-2xl border border-white/[0.08] space-y-1">
                    <span className="text-slate-500 font-mono text-[11px] block">
                      {tx('試合日程', 'Kickoff Schedule', 'Fecha y Hora')}
                    </span>
                    <span className="text-emerald-400 font-mono font-bold">{fixture.date} ({fixture.time || '15:00'})</span>
                  </div>
                  <div className="p-3 bg-[#0b0f17] rounded-2xl border border-white/[0.08] space-y-1">
                    <span className="text-slate-500 font-mono text-[11px] block">
                      {tx('スタジアム / 会場', 'Stadium / Venue', 'Estadio / Sede')}
                    </span>
                    <span className="text-white font-bold">
                      {fixture.isNeutralVenue
                        ? tx('中立地スタジアム', 'Neutral Venue', 'Estadio Neutral')
                        : (homeClub?.stadiumName || tx(`${homeClub?.name} スタジアム`, `${homeClub?.name} Stadium`, `Estadio ${homeClub?.name}`))}
                    </span>
                  </div>
                  <div className="p-3 bg-[#0b0f17] rounded-2xl border border-white/[0.08] space-y-1">
                    <span className="text-slate-500 font-mono text-[11px] block">
                      {tx('天候 / 主審', 'Weather / Referee', 'Clima / Árbitro')}
                    </span>
                    <span className="text-slate-200 font-medium">
                      {fixture.weather ? tr(fixture.weather) : tx('晴れ (微風)', 'Clear (Light Breeze)', 'Despejado (Brisa suave)')} · {tx('主審', 'Referee', 'Árbitro')}: {fixture.referee || tx('公式担当審判', 'Official Match Referee', 'Árbitro Oficial')}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Lightweight Animated Broadcast Pitch + Live Commentary Strip (shown during live play) */}
        {matchPhase !== 'pre' && matchPhase !== 'finished' && (
          <LiveBroadcastPitch
            homeClub={homeClub}
            awayClub={awayClub}
            homeTactics={homeTactics}
            awayTactics={awayTactics}
            players={displayPlayers}
            minute={minute}
            revealedEvents={revealedEvents}
            activeHighlightEvent={activeHighlightEvent}
            matchPhase={matchPhase}
            simSpeed={simSpeed}
            isPlaying={isPlaying}
            language={language}
            localizeDescription={desc => tr(desc || '')}
            onOpenEventsTab={() => setActiveTab('events')}
          />
        )}

        {/* In-Match View Switcher Tabs: Pitch Lineup / Events Log / Live Stats / Substitutions */}
        {matchPhase !== 'pre' && (
          <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('formation')}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'formation'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'bg-[#121926] text-slate-400 hover:text-white border border-white/[0.08]'
              }`}
            >
              <span>🏟️ {t.matchNavFormation}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pitch')}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'pitch'
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#121926] text-slate-400 hover:text-white border border-white/[0.08]'
              }`}
            >
              <span>📋 {t.matchNavPlayersFatigue}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('events')}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 relative ${
                activeTab === 'events'
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#121926] text-slate-400 hover:text-white border border-white/[0.08]'
              }`}
            >
              <span>⏱️ {t.matchNavEvents} ({revealedEvents.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('stats')}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                activeTab === 'stats'
                  ? 'bg-blue-600 text-white'
                  : 'bg-[#121926] text-slate-400 hover:text-white border border-white/[0.08]'
              }`}
            >
              <span>📊 {t.matchNavStats}</span>
            </button>
            {matchPhase !== 'finished' && (
              <button
                type="button"
                onClick={() => setActiveTab('subs')}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeTab === 'subs'
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#121926] text-slate-400 hover:text-white border border-white/[0.08]'
                }`}
              >
                <span>🔄 {t.matchNavSubs} ({subCount}/5)</span>
              </button>
            )}
            {matchPhase !== 'finished' && (
              <button
                type="button"
                onClick={() => setActiveTab('tactics')}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeTab === 'tactics'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-[#121926] text-slate-400 hover:text-white border border-white/[0.08]'
                }`}
              >
                <span>⚙️ {t.matchNavTactics}</span>
              </button>
            )}
          </div>
        )}

        {/* IN-MATCH TAB 0: REAL-TIME DUAL FORMATIONS + LIVE FREE PLACEMENT */}
        {activeTab === 'formation' && matchPhase !== 'pre' && (
          <div className="space-y-4">
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <span>🏟️ {tx('試合中フォーメーション・自由配置', 'Live Formations & Free Placement')}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-400 border border-blue-500/30 whitespace-nowrap">
                      {minute}&apos; {tx('リアルタイム連動', 'Live')}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {matchPhase === 'finished'
                      ? tx('試合終了後の最終布陣を表示しています。', 'Displaying final post-match lineups.')
                      : livePitchInteractionMode === 'free'
                        ? tx('✋ 自由配置中: 選手をドラッグで好きな位置へ移動・即時再計算（通常チームの編成は維持）', 'Free Move: drag players to reposition dynamically for this match only.')
                        : livePitchInteractionMode === 'swap'
                          ? tx('🔀 入替モード: スタメン2名をタップしてポジション入替（交代枠消費なし）', 'Swap Mode: tap two starters to swap roles without using a sub.')
                          : tx(`🔄 交代モード: 自クラブ選手をタップしてベンチ選手と交代（交代枠: 残り ${5 - subCount}名）`, `Sub Mode: tap a player to substitute (${5 - subCount} remaining).`)}
                  </p>
                </div>
                {matchPhase !== 'finished' && subCount < 5 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('subs')}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all cursor-pointer shadow-md flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                    <span>{tx('選手交代リストを開く', 'Open Sub List')}</span>
                  </button>
                )}
              </div>

              {matchPhase !== 'finished' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.07]">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0b0f17] border border-white/[0.08] overflow-x-auto max-w-full">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLivePitchPlayerId(null);
                        setLivePitchInteractionMode('sub');
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1 ${
                        livePitchInteractionMode === 'sub'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>🔄 {t.matchModeTapSub}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLivePitchPlayerId(null);
                        setLivePitchInteractionMode('swap');
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1 ${
                        livePitchInteractionMode === 'swap'
                          ? 'bg-cyan-500 text-slate-950 shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>🔀 {t.matchModeSwapPos}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLivePitchPlayerId(null);
                        setLivePitchInteractionMode('free');
                        const customPositions = syncCustomPositionsFromStarters(tactics, simPlayers);
                        const nextFree: TeamTactics = {
                          ...tactics,
                          placementMode: 'free',
                          customPositions
                        };
                        syncUserAndLiveTactics(nextFree, false);
                        setInMatchTacticsToast(
                          tx(
                            '試合中「自由配置」を有効にしました。自クラブ選手をドラッグして任意座標へ移動できます',
                            'Live Free Placement enabled! Drag your players anywhere on the pitch.',
                            '¡Colocación libre en vivo activada! Arrastra a tus jugadores por el campo.'
                          )
                        );
                        setTimeout(() => setInMatchTacticsToast(null), 3200);
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                        livePitchInteractionMode === 'free'
                          ? 'bg-indigo-500 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Move className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.matchModeFreePos}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={tactics.formation}
                      onChange={e => {
                        const newForm = e.target.value as FormationName;
                        const updated = updateTacticsFormation(tactics, newForm, simPlayers);
                        setSelectedLivePitchPlayerId(null);
                        setLivePitchInteractionMode('sub');
                        syncUserAndLiveTactics(updated, false);
                        triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                        setInMatchTacticsToast(
                          tx(
                            `この試合のフォーメーションを ${newForm} に変更しました`,
                            `Live formation changed to ${tr(newForm)}`,
                            `Formación en vivo cambiada a ${tr(newForm)}`
                          )
                        );
                        setTimeout(() => setInMatchTacticsToast(null), 3000);
                      }}
                      className="bg-slate-800 border border-blue-500/40 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      {(Object.keys(FORMATION_TEMPLATES) as FormationName[]).map(f => (
                        <option key={f} value={f}>{tr(f)}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLivePitchPlayerId(null);
                        const resetTac = resetFreePlacementToFormation(tactics, simPlayers);
                        syncUserAndLiveTactics(resetTac, false);
                        triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                        setInMatchTacticsToast(
                          tx(
                            `試合中配置を【${tactics.formation}】標準位置にリセットしました`,
                            `Reset live positions to ${tr(tactics.formation)} defaults`,
                            `Posiciones en vivo restablecidas a ${tr(tactics.formation)}`
                          )
                        );
                        setTimeout(() => setInMatchTacticsToast(null), 3000);
                      }}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer border border-white/[0.10] whitespace-nowrap shrink-0"
                      title={tx('現在フォーメーションの標準位置へリセット', 'Reset to default formation coordinates', 'Restablecer posiciones estándar')}
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>{tx('標準位置リセット', 'Reset Positions', 'Restablecer')}</span>
                    </button>
                  </div>
                </div>
              )}

              {inMatchTacticsToast && (
                <div className="bg-emerald-950/90 border border-emerald-500/80 rounded-xl px-3 py-2 text-emerald-200 text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{tr(inMatchTacticsToast)}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Home Pitch */}
              {(() => {
                const isEditableHome = isUserHome && matchPhase !== 'finished';
                const isFree = isEditableHome && livePitchInteractionMode === 'free';
                const isSwap = isEditableHome && livePitchInteractionMode === 'swap';
                return (
                  <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl space-y-3">
                    <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full" style={{ backgroundColor: homeClub?.primaryColor }} />
                        <span className="font-bold text-white text-sm">{homeClub?.name}</span>
                        {isUserHome && <span className="text-[10px] bg-blue-600 text-white font-bold px-1 rounded">YOU</span>}
                        {isFree && (
                          <span className="text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-bold px-1.5 py-0.5 rounded">
                            {tx('自由配置', 'Free', 'Libre')}
                          </span>
                        )}
                        <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${homeStartersList.length < 11 ? 'bg-red-900/70 text-red-300' : 'bg-slate-800 text-slate-300'}`}>
                          {tx(`${homeStartersList.length}人`, `${homeStartersList.length}`, `${homeStartersList.length}`)}
                        </span>
                      </div>
                      <span className="text-xs font-mono font-bold text-emerald-400 bg-blue-950/45 px-2 py-0.5 rounded-lg border border-blue-500/30">
                        {homeTactics.formation}
                      </span>
                    </div>
                    {isEditableHome && selectedLivePitchPlayerId && (isFree || isSwap) && (
                      <div className="flex items-center justify-between text-[11px] text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-lg px-2.5 py-1">
                        <span>
                          {tx(
                            `🔄 入替先の選手をタップしてください（${localizePlayer(simPlayers[selectedLivePitchPlayerId]?.name || '')} を選択中）`,
                            `Tap target player to swap with ${localizePlayer(simPlayers[selectedLivePitchPlayerId]?.name || '')}`,
                            `Toca al jugador para intercambiar con ${localizePlayer(simPlayers[selectedLivePitchPlayerId]?.name || '')}`
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedLivePitchPlayerId(null)}
                          className="font-bold hover:underline cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {tx('解除 ✕', 'Clear ✕', 'Quitar ✕')}
                        </button>
                      </div>
                    )}
                    <div
                      ref={isEditableHome ? liveUserPitchRef : undefined}
                      style={{ touchAction: isFree ? 'none' : 'auto' }}
                      className={`fm-pitch-surface relative w-full ${isEditableHome ? 'h-96 sm:h-[410px]' : 'h-84 md:h-[410px]'} bg-emerald-950/80 rounded-2xl border-2 ${
                        isFree ? 'border-indigo-500/60' : 'border-emerald-600/40'
                      } overflow-hidden shadow-inner select-none`}
                    >
                      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-blue-500/30 pointer-events-none" />
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full border border-blue-500/30 pointer-events-none" />
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-14 border-b border-x border-blue-500/30 pointer-events-none" />
                      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-32 h-14 border-t border-x border-blue-500/30 pointer-events-none" />
                      <TacticalOverlaySVG
                        instructions={homeTactics.instructions}
                        starterCoords={homeStartersList.map(st => ({ x: st.pitchX, y: st.pitchY, position: st.position }))}
                        selectedCoord={
                          isEditableHome && selectedLivePitchPlayerId
                            ? (() => {
                                const sel = homeStartersList.find(st => st.player?.id === selectedLivePitchPlayerId);
                                return sel ? { x: sel.pitchX, y: sel.pitchY } : null;
                              })()
                            : null
                        }
                      />
                      {homeStartersList.map((s, idx) => {
                        const p = s.player;
                        const dynamicFatigue = getLiveInMatchFatigue(p, homeClub?.id || '', minute, revealedEvents, homeTactics.instructions, s.position);
                        const isUserPlayer = isUserHome;
                        const isSubIn = !initialHomeStarterIdsRef.current.includes(p.id);
                        const isDraggingThis = isEditableHome && draggingLivePlayerId === p.id;
                        const isSelected = isEditableHome && selectedLivePitchPlayerId === p.id;
                        const fit = isEditableHome ? getPositionFitOvr(p, s.position) : null;
                        return (
                          <div
                            key={p.id || idx}
                            style={{
                              left: `${s.pitchX}%`,
                              top: `${s.pitchY}%`,
                              touchAction: isFree ? 'none' : 'manipulation',
                              transition: isDraggingThis
                                ? 'none'
                                : 'left 0.25s ease-out, top 0.25s ease-out'
                            }}
                            onPointerDown={(e) => {
                              if (!isFree) return;
                              e.stopPropagation();
                              try {
                                e.currentTarget.setPointerCapture(e.pointerId);
                              } catch {
                                // ignore
                              }
                              liveDragMovedRef.current = false;
                              latestDragTacticsRef.current = tactics;
                              setDraggingLivePlayerId(p.id);
                            }}
                            onPointerMove={(e) => {
                              if (!isFree || draggingLivePlayerId !== p.id || !liveUserPitchRef.current) return;
                              e.stopPropagation();
                              const rect = liveUserPitchRef.current.getBoundingClientRect();
                              if (rect.width <= 0 || rect.height <= 0) return;
                              const normX = (e.clientX - rect.left) / rect.width;
                              const normY = (e.clientY - rect.top) / rect.height;
                              liveDragMovedRef.current = true;
                              const baseTac = latestDragTacticsRef.current || tactics;
                              const updated = applyFreePlacementMove(
                                baseTac,
                                p.id,
                                normX,
                                normY,
                                  p.position === 'GK' || s.position === 'GK',
                                  simPlayers
                                );
                                latestDragTacticsRef.current = updated;
                                syncUserAndLiveTactics(updated, false);
                              }}
                              onPointerUp={(e) => {
                                if (!isEditableHome || draggingLivePlayerId !== p.id) return;
                                try {
                                  e.currentTarget.releasePointerCapture(e.pointerId);
                                } catch {
                                  // ignore
                                }
                                setDraggingLivePlayerId(null);
                                if (liveDragMovedRef.current && latestDragTacticsRef.current) {
                                  const committed = latestDragTacticsRef.current;
                                  latestDragTacticsRef.current = null;
                                  syncUserAndLiveTactics(committed, false);
                                  triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                                  const movedSlot = committed.lineup.starters.find(st => st.playerId === p.id);
                                  setInMatchTacticsToast(
                                    tx(
                                      `試合中自由配置を更新しました（${formatPlayerShortName(p.name, language)}: ${movedSlot?.position || s.position}・残り試合へ反映）`,
                                      `Live free position updated (${formatPlayerShortName(p.name, language)}: ${movedSlot?.position || s.position})`,
                                      `Posición libre actualizada (${formatPlayerShortName(p.name, language)}: ${movedSlot?.position || s.position})`
                                    )
                                  );
                                  setTimeout(() => setInMatchTacticsToast(null), 3000);
                                }
                              }}
                              onPointerCancel={() => {
                                if (isEditableHome && draggingLivePlayerId === p.id) {
                                  setDraggingLivePlayerId(null);
                                  latestDragTacticsRef.current = null;
                                }
                              }}
                              onClick={() => {
                                if (!isUserPlayer || matchPhase === 'finished') return;
                                if (isFree && liveDragMovedRef.current) {
                                  liveDragMovedRef.current = false;
                                  return;
                                }
                                if (livePitchInteractionMode === 'sub') {
                                  setSubPlayerOffId(p.id);
                                  setActiveTab('subs');
                                  return;
                                }
                                if (!selectedLivePitchPlayerId) {
                                  setSelectedLivePitchPlayerId(p.id);
                                } else if (selectedLivePitchPlayerId === p.id) {
                                  setSelectedLivePitchPlayerId(null);
                                } else if (effectiveUserClubId) {
                                  const res = executePlayerReplacement(
                                    tactics,
                                    simPlayers,
                                    effectiveUserClubId,
                                    selectedLivePitchPlayerId,
                                    p.id,
                                    fixture.competition,
                                    isNationalMatch ? { isNationalMatch: true, eligiblePoolIds: ntEntities?.calledUpUserIds } : undefined
                                  );
                                  setSelectedLivePitchPlayerId(null);
                                  if (!res.success) {
                                    setInMatchTacticsToast(
                                      res.message
                                        ? tr(res.message)
                                        : tx('ポジションを入替できませんでした', 'Could not swap positions', 'No se pudieron intercambiar las posiciones')
                                    );
                                    setTimeout(() => setInMatchTacticsToast(null), 3000);
                                    return;
                                  }
                                  syncUserAndLiveTactics(res.newTactics, false);
                                  triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                                  setInMatchTacticsToast(
                                    tx(
                                      `ポジション入替完了: ${formatPlayerShortName(simPlayers[selectedLivePitchPlayerId]?.name, language)} ⇄ ${formatPlayerShortName(p.name, language)}`,
                                      `Position swap: ${formatPlayerShortName(simPlayers[selectedLivePitchPlayerId]?.name, language)} ⇄ ${formatPlayerShortName(p.name, language)}`,
                                      `Cambio de posición: ${formatPlayerShortName(simPlayers[selectedLivePitchPlayerId]?.name, language)} ⇄ ${formatPlayerShortName(p.name, language)}`
                                    )
                                  );
                                  setTimeout(() => setInMatchTacticsToast(null), 3000);
                                }
                              }}
                              className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center ${
                                isDraggingThis ? 'z-40 scale-115 drop-shadow-2xl' : isSelected ? 'z-30 scale-110' : 'z-10'
                              } ${
                                isFree
                                  ? 'cursor-grab active:cursor-grabbing'
                                  : isUserPlayer && matchPhase !== 'finished'
                                    ? 'cursor-pointer group hover:scale-110 transition-transform'
                                    : ''
                              }`}
                            >
                              {isEditableHome && fit && (
                                <div className="flex items-center gap-0.5 mb-0.5 shadow-sm">
                                  <span className="px-1 rounded-l text-[8px] font-black bg-[#0b0f17]/95 text-emerald-400 border-l border-y border-white/[0.10]">
                                    {s.position}
                                  </span>
                                  <span className={`px-1 rounded-r text-[8px] font-black border-r border-y border-white/[0.10] ${
                                    fit.fitGrade === 'S' ? 'bg-emerald-600 text-white' :
                                    fit.fitGrade === 'A' ? 'bg-blue-600 text-white' :
                                    fit.fitGrade === 'B' ? 'bg-amber-600 text-white' :
                                    fit.fitGrade === 'C' ? 'bg-orange-600 text-white' : 'bg-red-700 text-white'
                                  }`}>
                                    {fit.fitGrade}
                                  </span>
                                </div>
                              )}
                              <div className="relative">
                                <AbstractPlayerAvatar
                                  position={s.position}
                                  shirtNumber={p.shirtNumber}
                                  primaryColor={homeClub?.primaryColor || '#10b981'}
                                  size="xs"
                                  showPositionBadge={false}
                                  isSelected={isSelected || isDraggingThis}
                                />
                                {isUserPlayer && matchPhase !== 'finished' && livePitchInteractionMode === 'sub' && (
                                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-slate-950" />
                                )}
                                {isSubIn && (
                                  <span className="absolute -bottom-1 -right-1 px-1 rounded bg-amber-400 text-slate-950 text-[7px] font-black">IN</span>
                                )}
                              </div>
                              <div className="flex items-center gap-0.5 mt-0.5">
                                <div className="bg-[#0b0f17]/95 text-white text-[9px] font-bold px-1 rounded border border-white/[0.10] truncate max-w-[60px] text-center shadow-xs">
                                  {formatPlayerShortName(p.name, language)}
                                </div>
                                {liveMatchRatings[p.id] !== undefined && (
                                  <span className={`px-1 rounded text-[8px] font-mono font-black tabular-nums border ${
                                    liveMatchRatings[p.id] >= 7.5
                                      ? 'bg-blue-600 text-white border-emerald-400'
                                      : liveMatchRatings[p.id] >= 6.5
                                        ? 'bg-sky-600 text-white border-sky-500'
                                        : liveMatchRatings[p.id] >= 5.8
                                          ? 'bg-slate-800 text-slate-200 border-slate-600'
                                          : 'bg-rose-700 text-white border-rose-500'
                                  }`}>
                                    {liveMatchRatings[p.id].toFixed(1)}
                                  </span>
                                )}
                              </div>
                              <div className="w-11 mt-0.5">
                                <FatigueGauge fatigue={dynamicFatigue} size="xs" showLabel={false} />
                              </div>
                            </div>
                          );
                        })}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1">
                      <span>{tx(`控え待機: ${homeBenchList.length}名`, `Bench: ${homeBenchList.length}`, `Banquillo: ${homeBenchList.length}`)}</span>
                      <span>
                        {tx('交代', 'Subs', 'Cambios')}: {revealedEvents.filter(e => e.type === 'sub' && e.clubId === homeClub?.id && e.subInPlayerId).length}/5
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Away Pitch */}
              {(() => {
                const isEditableAway = !isUserHome && matchPhase !== 'finished';
                const isFree = isEditableAway && livePitchInteractionMode === 'free';
                const isSwap = isEditableAway && livePitchInteractionMode === 'swap';
                return (
                  <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl space-y-3">
                    <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full" style={{ backgroundColor: awayClub?.primaryColor }} />
                        <span className="font-bold text-white text-sm">{awayClub?.name}</span>
                        {!isUserHome && <span className="text-[10px] bg-blue-600 text-white font-bold px-1 rounded">YOU</span>}
                        {isFree && (
                          <span className="text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-bold px-1.5 py-0.5 rounded">
                            {tx('自由配置', 'Free', 'Libre')}
                          </span>
                        )}
                        <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${awayStartersList.length < 11 ? 'bg-red-900/70 text-red-300' : 'bg-slate-800 text-slate-300'}`}>
                          {tx(`${awayStartersList.length}人`, `${awayStartersList.length}`, `${awayStartersList.length}`)}
                        </span>
                      </div>
                      <span className="text-xs font-mono font-bold text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded-lg border border-blue-500/30">
                        {awayTactics.formation}
                      </span>
                    </div>
                    {isEditableAway && selectedLivePitchPlayerId && (isFree || isSwap) && (
                      <div className="flex items-center justify-between text-[11px] text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-lg px-2.5 py-1">
                        <span>
                          {tx(
                            `🔄 入替先の選手をタップしてください（${localizePlayer(simPlayers[selectedLivePitchPlayerId]?.name || '')} を選択中）`,
                            `Tap target player to swap with ${localizePlayer(simPlayers[selectedLivePitchPlayerId]?.name || '')}`,
                            `Toca al jugador para intercambiar con ${localizePlayer(simPlayers[selectedLivePitchPlayerId]?.name || '')}`
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedLivePitchPlayerId(null)}
                          className="font-bold hover:underline cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {tx('解除 ✕', 'Clear ✕', 'Quitar ✕')}
                        </button>
                      </div>
                    )}
                    <div
                      ref={isEditableAway ? liveUserPitchRef : undefined}
                      style={{ touchAction: isFree ? 'none' : 'auto' }}
                      className={`fm-pitch-surface relative w-full ${isEditableAway ? 'h-96 sm:h-[410px]' : 'h-84 md:h-[410px]'} bg-emerald-950/80 rounded-2xl border-2 ${
                        isFree ? 'border-indigo-500/60' : 'border-emerald-600/40'
                      } overflow-hidden shadow-inner select-none`}
                    >
                      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-blue-500/30 pointer-events-none" />
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full border border-blue-500/30 pointer-events-none" />
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-14 border-b border-x border-blue-500/30 pointer-events-none" />
                      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-32 h-14 border-t border-x border-blue-500/30 pointer-events-none" />
                      <TacticalOverlaySVG
                        instructions={awayTactics.instructions}
                        starterCoords={awayStartersList.map(st => ({ x: st.pitchX, y: st.pitchY, position: st.position }))}
                        selectedCoord={
                          isEditableAway && selectedLivePitchPlayerId
                            ? (() => {
                                const sel = awayStartersList.find(st => st.player?.id === selectedLivePitchPlayerId);
                                return sel ? { x: sel.pitchX, y: sel.pitchY } : null;
                              })()
                            : null
                        }
                      />
                      {awayStartersList.map((s, idx) => {
                        const p = s.player;
                        const dynamicFatigue = getLiveInMatchFatigue(p, awayClub?.id || '', minute, revealedEvents, awayTactics.instructions, s.position);
                        const isUserPlayer = !isUserHome;
                        const isSubIn = !initialAwayStarterIdsRef.current.includes(p.id);
                        const isDraggingThis = isEditableAway && draggingLivePlayerId === p.id;
                        const isSelected = isEditableAway && selectedLivePitchPlayerId === p.id;
                        const fit = isEditableAway ? getPositionFitOvr(p, s.position) : null;
                        return (
                          <div
                            key={p.id || idx}
                            style={{
                              left: `${s.pitchX}%`,
                              top: `${s.pitchY}%`,
                              touchAction: isFree ? 'none' : 'manipulation',
                              transition: isDraggingThis
                                ? 'none'
                                : 'left 0.25s ease-out, top 0.25s ease-out'
                            }}
                            onPointerDown={(e) => {
                              if (!isFree) return;
                              e.stopPropagation();
                              try {
                                e.currentTarget.setPointerCapture(e.pointerId);
                              } catch {
                                // ignore
                              }
                              liveDragMovedRef.current = false;
                              latestDragTacticsRef.current = tactics;
                              setDraggingLivePlayerId(p.id);
                            }}
                            onPointerMove={(e) => {
                              if (!isFree || draggingLivePlayerId !== p.id || !liveUserPitchRef.current) return;
                              e.stopPropagation();
                              const rect = liveUserPitchRef.current.getBoundingClientRect();
                              if (rect.width <= 0 || rect.height <= 0) return;
                              const normX = (e.clientX - rect.left) / rect.width;
                              const normY = (e.clientY - rect.top) / rect.height;
                              liveDragMovedRef.current = true;
                              const baseTac = latestDragTacticsRef.current || tactics;
                              const updated = applyFreePlacementMove(
                                baseTac,
                                p.id,
                                normX,
                                normY,
                                p.position === 'GK' || s.position === 'GK',
                                simPlayers
                              );
                              latestDragTacticsRef.current = updated;
                              syncUserAndLiveTactics(updated, false);
                            }}
                            onPointerUp={(e) => {
                              if (!isEditableAway || draggingLivePlayerId !== p.id) return;
                              try {
                                e.currentTarget.releasePointerCapture(e.pointerId);
                              } catch {
                                // ignore
                              }
                              setDraggingLivePlayerId(null);
                              if (liveDragMovedRef.current && latestDragTacticsRef.current) {
                                const committed = latestDragTacticsRef.current;
                                latestDragTacticsRef.current = null;
                                syncUserAndLiveTactics(committed, false);
                                triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                                const movedSlot = committed.lineup.starters.find(st => st.playerId === p.id);
                                setInMatchTacticsToast(
                                  tx(
                                    `試合中自由配置を更新しました（${formatPlayerShortName(p.name, language)}: ${movedSlot?.position || s.position}・残り試合へ反映）`,
                                    `Live free position updated (${formatPlayerShortName(p.name, language)}: ${movedSlot?.position || s.position})`,
                                    `Posición libre actualizada (${formatPlayerShortName(p.name, language)}: ${movedSlot?.position || s.position})`
                                  )
                                );
                                setTimeout(() => setInMatchTacticsToast(null), 3000);
                              }
                            }}
                            onPointerCancel={() => {
                              if (isEditableAway && draggingLivePlayerId === p.id) {
                                setDraggingLivePlayerId(null);
                                latestDragTacticsRef.current = null;
                              }
                            }}
                            onClick={() => {
                              if (!isUserPlayer || matchPhase === 'finished') return;
                              if (isFree && liveDragMovedRef.current) {
                                liveDragMovedRef.current = false;
                                return;
                              }
                              if (livePitchInteractionMode === 'sub') {
                                setSubPlayerOffId(p.id);
                                setActiveTab('subs');
                                return;
                              }
                              if (!selectedLivePitchPlayerId) {
                                setSelectedLivePitchPlayerId(p.id);
                              } else if (selectedLivePitchPlayerId === p.id) {
                                setSelectedLivePitchPlayerId(null);
                              } else if (effectiveUserClubId) {
                                const res = executePlayerReplacement(
                                  tactics,
                                  simPlayers,
                                  effectiveUserClubId,
                                  selectedLivePitchPlayerId,
                                  p.id,
                                  fixture.competition,
                                  isNationalMatch ? { isNationalMatch: true, eligiblePoolIds: ntEntities?.calledUpUserIds } : undefined
                                );
                                setSelectedLivePitchPlayerId(null);
                                if (!res.success) {
                                  setInMatchTacticsToast(
                                    res.message
                                      ? tr(res.message)
                                      : tx('ポジションを入替できませんでした', 'Could not swap positions', 'No se pudieron intercambiar las posiciones')
                                  );
                                  setTimeout(() => setInMatchTacticsToast(null), 3000);
                                  return;
                                }
                                syncUserAndLiveTactics(res.newTactics, false);
                                triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                                setInMatchTacticsToast(
                                  tx(
                                    `ポジション入替完了: ${formatPlayerShortName(simPlayers[selectedLivePitchPlayerId]?.name, language)} ⇄ ${formatPlayerShortName(p.name, language)}`,
                                    `Position swap: ${formatPlayerShortName(simPlayers[selectedLivePitchPlayerId]?.name, language)} ⇄ ${formatPlayerShortName(p.name, language)}`,
                                    `Cambio de posición: ${formatPlayerShortName(simPlayers[selectedLivePitchPlayerId]?.name, language)} ⇄ ${formatPlayerShortName(p.name, language)}`
                                  )
                                );
                                setTimeout(() => setInMatchTacticsToast(null), 3000);
                              }
                            }}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center ${
                              isDraggingThis ? 'z-40 scale-115 drop-shadow-2xl' : isSelected ? 'z-30 scale-110' : 'z-10'
                            } ${
                              isFree
                                ? 'cursor-grab active:cursor-grabbing'
                                : isUserPlayer && matchPhase !== 'finished'
                                  ? 'cursor-pointer group hover:scale-110 transition-transform'
                                  : ''
                            }`}
                          >
                            {isEditableAway && fit && (
                              <div className="flex items-center gap-0.5 mb-0.5 shadow-sm">
                                <span className="px-1 rounded-l text-[8px] font-black bg-[#0b0f17]/95 text-emerald-400 border-l border-y border-white/[0.10]">
                                  {s.position}
                                </span>
                                <span className={`px-1 rounded-r text-[8px] font-black border-r border-y border-white/[0.10] ${
                                  fit.fitGrade === 'S' ? 'bg-emerald-600 text-white' :
                                  fit.fitGrade === 'A' ? 'bg-blue-600 text-white' :
                                  fit.fitGrade === 'B' ? 'bg-amber-600 text-white' :
                                  fit.fitGrade === 'C' ? 'bg-orange-600 text-white' : 'bg-red-700 text-white'
                                }`}>
                                  {fit.fitGrade}
                                </span>
                              </div>
                            )}
                            <div className="relative">
                              <AbstractPlayerAvatar
                                position={s.position}
                                shirtNumber={p.shirtNumber}
                                primaryColor={awayClub?.primaryColor || '#3b82f6'}
                                size="xs"
                                showPositionBadge={false}
                                isSelected={isSelected || isDraggingThis}
                              />
                              {isUserPlayer && matchPhase !== 'finished' && livePitchInteractionMode === 'sub' && (
                                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-slate-950" />
                              )}
                              {isSubIn && (
                                <span className="absolute -bottom-1 -right-1 px-1 rounded bg-amber-400 text-slate-950 text-[7px] font-black">IN</span>
                              )}
                            </div>
                            <div className="flex items-center gap-0.5 mt-0.5">
                              <div className="bg-[#0b0f17]/95 text-white text-[9px] font-bold px-1 rounded border border-white/[0.10] truncate max-w-[60px] text-center shadow-xs">
                                {formatPlayerShortName(p.name, language)}
                              </div>
                              {liveMatchRatings[p.id] !== undefined && (
                                <span className={`px-1 rounded text-[8px] font-mono font-black tabular-nums border ${
                                  liveMatchRatings[p.id] >= 7.5
                                    ? 'bg-blue-600 text-white border-emerald-400'
                                    : liveMatchRatings[p.id] >= 6.5
                                      ? 'bg-sky-600 text-white border-sky-500'
                                      : liveMatchRatings[p.id] >= 5.8
                                        ? 'bg-slate-800 text-slate-200 border-slate-600'
                                        : 'bg-rose-700 text-white border-rose-500'
                                }`}>
                                  {liveMatchRatings[p.id].toFixed(1)}
                                </span>
                              )}
                            </div>
                            <div className="w-11 mt-0.5">
                              <FatigueGauge fatigue={dynamicFatigue} size="xs" showLabel={false} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1">
                      <span>{tx(`控え待機: ${awayBenchList.length}名`, `Bench: ${awayBenchList.length}`, `Banquillo: ${awayBenchList.length}`)}</span>
                      <span>
                        {tx('交代', 'Subs', 'Cambios')}: {revealedEvents.filter(e => e.type === 'sub' && e.clubId === awayClub?.id && e.subInPlayerId).length}/5
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* TAB 1: PITCH & SQUAD FATIGUE GAUGES (Requirements 6 & 7) */}
        {activeTab === 'pitch' && matchPhase !== 'pre' && (
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {tx('出場選手のスタミナ・疲労・回復状態一覧', 'Player Stamina, Fatigue & Recovery Status', 'Resistencia, Fatiga y Recuperación')}
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {tx(
                    '※途中交代で退いた選手・途中出場の選手を含む出場者全員を表示し、試合前→試合後を同期します。',
                    'Shows ALL players who appeared (incl. subbed-off & subbed-on) with accurate pre→post stamina.',
                    'Muestra a TODOS los jugadores participantes con resistencia exacta pre→post.'
                  )}
                </p>
              </div>
              {(() => {
                const initIds = isUserHome ? initialHomeStarterIdsRef.current : initialAwayStarterIdsRef.current;
                const subIds = new Set<string>();
                revealedEvents.forEach(ev => {
                  if (ev.type === 'sub' && ev.clubId === effectiveUserClubId) {
                    if (ev.subInPlayerId || ev.playerId) subIds.add(ev.subInPlayerId || ev.playerId!);
                    if (ev.subOutPlayerId) subIds.add(ev.subOutPlayerId);
                  }
                });
                const allIds = Array.from(new Set([
                  ...initIds,
                  ...tactics.lineup.starters.map(s => s.playerId),
                  ...subIds
                ])).filter(id => Boolean(simPlayers[id] || completedUpdatedPlayersRef.current?.[id]));
                return <span className="text-xs font-mono text-emerald-400 font-bold">{allIds.length} Players</span>;
              })()}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
              {(() => {
                const initIds = isUserHome ? initialHomeStarterIdsRef.current : initialAwayStarterIdsRef.current;
                const slotByPid = new Map<string, Position>();
                tactics.lineup.starters.forEach(s => slotByPid.set(s.playerId, s.position));
                const subInIds = new Set<string>();
                const subOutIds = new Set<string>();
                revealedEvents.forEach(ev => {
                  if (ev.type === 'sub' && ev.clubId === effectiveUserClubId) {
                    if (ev.subInPlayerId || ev.playerId) subInIds.add(ev.subInPlayerId || ev.playerId!);
                    if (ev.subOutPlayerId) subOutIds.add(ev.subOutPlayerId);
                  }
                });
                const orderedIds: string[] = [];
                const pushId = (id: string) => {
                  if (id && !orderedIds.includes(id) && (simPlayers[id] || completedUpdatedPlayersRef.current?.[id])) {
                    orderedIds.push(id);
                  }
                };
                initIds.forEach(pushId);
                tactics.lineup.starters.forEach(s => pushId(s.playerId));
                subOutIds.forEach(pushId);
                subInIds.forEach(pushId);

                return orderedIds.map(pid => {
                  const baseP = simPlayers[pid];
                  const postP = completedUpdatedPlayersRef.current?.[pid];
                  const p = matchPhase === 'finished' && postP ? postP : baseP;
                  if (!p) return null;
                  const slotPos = slotByPid.get(pid) || p.position;
                  const dynamicFatigue =
                    matchPhase === 'finished' && postP
                      ? (postP.fatigue ?? 0)
                      : getLiveInMatchFatigue(p, effectiveUserClubId, minute, revealedEvents, tactics.instructions, slotPos);
                  const remainingStamina = Math.max(0, Math.min(100, Math.round(100 - dynamicFatigue)));
                  const preStamina =
                    typeof postP?.matchStartStamina === 'number'
                      ? postP.matchStartStamina
                      : typeof baseP?.matchStartStamina === 'number'
                        ? baseP.matchStartStamina
                        : Math.max(0, Math.min(100, Math.round(100 - (baseP?.fatigue ?? 0))));
                  const naturalSta = p.stamina ?? 75;
                  const recState = localizeRecoveryState(p.recoveryState || deriveRecoveryStateLabel(dynamicFatigue), language);
                  const isSubbedOut = subOutIds.has(pid) && !slotByPid.has(pid);
                  const isSubbedIn = subInIds.has(pid);

                  return (
                    <div key={p.id} className="p-3 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[10px] text-slate-500 font-mono">
                            {p.shirtNumber >= 1 && p.shirtNumber <= 99 ? `#${p.shirtNumber}` : '--'}
                          </span>
                          <span className="text-xs font-bold text-blue-400 font-mono w-7 shrink-0">{p.position}</span>
                          <span className="text-xs font-bold text-white truncate">{localizePlayer(p.name)}</span>
                          {isSubbedOut && (
                            <span className="text-[9px] px-1 py-0.5 rounded bg-slate-800 text-amber-300 border border-amber-500/30 shrink-0">{tx('交代済', 'OFF', 'SALE')}</span>
                          )}
                          {isSubbedIn && (
                            <span className="text-[9px] px-1 py-0.5 rounded bg-blue-950/70 text-blue-300 border border-blue-500/30 shrink-0">{tx('途中出場', 'SUB', 'ENTRA')}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <ConditionDot condition={p.condition} showLabel />
                          <span className="text-xs font-mono font-bold text-slate-300 tabular-nums">OVR {p.ovr}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
                        <span>{t.naturalStaminaLabel}: <strong className="text-slate-200">{naturalSta}</strong></span>
                        <span>{t.remainingStaminaLabel}: <strong className={getStaminaTier(remainingStamina).textColor}>{remainingStamina}%</strong></span>
                        <span>{t.preMatchStaminaLabel} {preStamina}% → {remainingStamina}%</span>
                        <span className="px-1.5 py-0.5 rounded bg-[#121926] border border-white/[0.08] text-slate-300">{recState}</span>
                      </div>

                      <FatigueGauge 
                        fatigue={dynamicFatigue}
                        size="sm"
                        showFraction
                      />
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        )}

        {/* TAB 2: DETAILED MATCH EVENT TIMELINE & LOGS (Requirements 4 & 5) */}
        {activeTab === 'events' && (
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>⏱️ {t.liveTimeline}</span>
              </h3>
              <span className="text-xs font-mono text-slate-500">{revealedEvents.length} Events</span>
            </div>

            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-2">
              {revealedEvents.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  {tx('キックオフ後に試合イベントが順次記録されます...', 'Match events will appear here after kickoff...', 'Los eventos del partido aparecerán tras el saque inicial...')}
                </div>
              ) : (
                revealedEvents.map((e, idx) => {
                  const isHome = e.clubId === homeClub.id;
                  const club = isHome ? homeClub : awayClub;

                  return (
                    <div 
                      key={idx}
                      className={`p-3 rounded-2xl border transition-all text-xs flex items-start gap-3 ${
                        e.type === 'goal'
                          ? 'bg-blue-950/35 border-emerald-500/60 shadow-md shadow-emerald-500/10'
                          : e.type === 'red_card'
                          ? 'bg-red-950/40 border-red-500/60'
                          : e.type === 'yellow_card'
                          ? 'bg-amber-950/30 border-amber-500/40'
                          : 'bg-[#0e1420]/65 border-white/[0.08]'
                      }`}
                    >
                      {/* Minute badge */}
                      <span className="font-mono font-extrabold text-xs text-emerald-400 bg-[#121926] px-2 py-1 rounded-lg border border-white/[0.08] shrink-0">
                        {e.minute}&apos;
                      </span>

                      {/* Event icon & description */}
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5 font-bold text-white">
                          <span className="text-sm">
                            {e.type === 'goal' ? '⚽ GOAL!' :
                             e.type === 'yellow_card' ? '🟨 YELLOW' :
                             e.type === 'red_card' ? '🟥 RED' :
                             e.type === 'injury' ? '🚑 INJURY' :
                             e.type === 'sub' ? '🔄 SUB' : '⚠️ CHANCE'}
                          </span>
                          <span>·</span>
                          <span className="text-slate-300">{club?.name}</span>
                        </div>

                        {/* Player & Scorer info */}
                        <div className="mt-1 font-semibold text-slate-200">
                          {e.type === 'goal' || e.type === 'penalty' ? (
                            <div className="space-y-1.5">
                              <div>
                                <span className="text-emerald-300 font-bold text-sm">{localizePlayer(e.playerName)}</span>
                                {e.assistPlayerName && (
                                  <span className="text-slate-400 text-[11px] ml-2 font-normal">
                                    ({t.assist}: {localizePlayer(e.assistPlayerName)})
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-300 leading-relaxed bg-black/40 p-2.5 rounded-xl border border-emerald-900/40">
                                {tr(e.description)}
                              </p>
                            </div>
                          ) : (
                            <div>{tr(e.description)}</div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={logsEndRef} />
            </div>
          </div>
        )}

        {/* TAB 3: LIVE MATCH STATS */}
        {activeTab === 'stats' && (() => {
          const finalStats =
            (matchPhase === 'finished' ? (completedFinalFixtureRef.current?.stats || fixture.stats) : undefined) ||
            (minute >= 90 ? simulatedResult?.fixture?.stats : undefined);

          const progress = Math.max(0.05, Math.min(1, (minute || 0) / 90));
          const fullStats = simulatedResult?.fixture?.stats;

          const countEvents = (cid: string | undefined, types: MatchEvent['type'][]) =>
            cid ? revealedEvents.filter(e => e.clubId === cid && types.includes(e.type)).length : 0;

          const homeGoalCnt = currentScore[0];
          const awayGoalCnt = currentScore[1];
          const homeSaves = countEvents(awayClub?.id, ['save']);
          const awaySaves = countEvents(homeClub?.id, ['save']);
          const homeBig = countEvents(homeClub?.id, ['big_chance', 'woodwork']);
          const awayBig = countEvents(awayClub?.id, ['big_chance', 'woodwork']);
          const homeCards = countEvents(homeClub?.id, ['yellow_card', 'second_yellow', 'red_card']);
          const awayCards = countEvents(awayClub?.id, ['yellow_card', 'second_yellow', 'red_card']);

          const tacPossDelta =
            (homeLiveTactics.instructions.tempo === 'じっくりビルドアップ' ? 4 : homeLiveTactics.instructions.tempo === '高速テンポ' || homeLiveTactics.instructions.tempo === '電光石火・超ハイテンポ' ? -2 : 0) -
            (awayLiveTactics.instructions.tempo === 'じっくりビルドアップ' ? 4 : awayLiveTactics.instructions.tempo === '高速テンポ' || awayLiveTactics.instructions.tempo === '電光石火・超ハイテンポ' ? -2 : 0) +
            (homeLiveTactics.instructions.attackingStyle === 'ポゼッション・パス' || homeLiveTactics.instructions.attackingStyle === 'ティキタカ・超近距離パス回し' ? 3 : homeLiveTactics.instructions.attackingStyle === 'ダイレクト・カウンター' ? -3 : 0) -
            (awayLiveTactics.instructions.attackingStyle === 'ポゼッション・パス' || awayLiveTactics.instructions.attackingStyle === 'ティキタカ・超近距離パス回し' ? 3 : awayLiveTactics.instructions.attackingStyle === 'ダイレクト・カウンター' ? -3 : 0);

          const rawPoss = finalStats?.possession ??
            (fullStats?.possession
              ? Math.round(50 + (fullStats.possession - 50) * progress + tacPossDelta * 0.4)
              : Math.max(32, Math.min(68, Math.round(50 + tacPossDelta + (homeBig - awayBig) * 1.5))));
          const homePoss = Math.max(28, Math.min(72, Math.round(rawPoss)));
          const awayPoss = 100 - homePoss;

          const liveHomeOnTarget = finalStats?.shotsOnTarget?.[0] ?? Math.max(
            homeGoalCnt + awaySaves,
            fullStats?.shotsOnTarget?.[0] !== undefined ? Math.round(fullStats.shotsOnTarget[0] * progress) : homeGoalCnt + awaySaves
          );
          const liveAwayOnTarget = finalStats?.shotsOnTarget?.[1] ?? Math.max(
            awayGoalCnt + homeSaves,
            fullStats?.shotsOnTarget?.[1] !== undefined ? Math.round(fullStats.shotsOnTarget[1] * progress) : awayGoalCnt + homeSaves
          );

          const liveHomeShots = finalStats?.shots?.[0] ?? Math.max(
            liveHomeOnTarget + homeBig,
            fullStats?.shots?.[0] !== undefined ? Math.round(fullStats.shots[0] * progress) : liveHomeOnTarget + homeBig + Math.floor((homePoss / 20) * progress)
          );
          const liveAwayShots = finalStats?.shots?.[1] ?? Math.max(
            liveAwayOnTarget + awayBig,
            fullStats?.shots?.[1] !== undefined ? Math.round(fullStats.shots[1] * progress) : liveAwayOnTarget + awayBig + Math.floor((awayPoss / 20) * progress)
          );

          const liveHomeXg = finalStats?.xG?.[0] ?? Number((liveHomeOnTarget * 0.32 + Math.max(0, liveHomeShots - liveHomeOnTarget) * 0.06 + homeBig * 0.14).toFixed(2));
          const liveAwayXg = finalStats?.xG?.[1] ?? Number((liveAwayOnTarget * 0.30 + Math.max(0, liveAwayShots - liveAwayOnTarget) * 0.06 + awayBig * 0.14).toFixed(2));

          const liveHomeCorners = finalStats?.corners?.[0] ?? Math.max(0, fullStats?.corners?.[0] !== undefined ? Math.round(fullStats.corners[0] * progress) : Math.round(liveHomeShots * 0.38));
          const liveAwayCorners = finalStats?.corners?.[1] ?? Math.max(0, fullStats?.corners?.[1] !== undefined ? Math.round(fullStats.corners[1] * progress) : Math.round(liveAwayShots * 0.38));

          const liveHomeFouls = finalStats?.fouls?.[0] ?? Math.max(homeCards * 2, fullStats?.fouls?.[0] !== undefined ? Math.round(fullStats.fouls[0] * progress) : Math.round(progress * 7) + homeCards);
          const liveAwayFouls = finalStats?.fouls?.[1] ?? Math.max(awayCards * 2, fullStats?.fouls?.[1] !== undefined ? Math.round(fullStats.fouls[1] * progress) : Math.round(progress * 7) + awayCards);

          return (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-bold text-white pb-2 border-b border-white/[0.08]">
                📊 {tx('試合統計 (Match Statistics)', 'Match Statistics', 'Estadísticas del Partido')}
              </h3>

              <div className="space-y-4 max-w-lg mx-auto py-2 text-xs">
                {/* Possession */}
                <div>
                  <div className="flex justify-between font-mono font-bold mb-1 tabular-nums">
                    <span>{homeClub?.shortName} {homePoss}%</span>
                    <span className="text-slate-400 font-sans">{t.possession}</span>
                    <span>{awayPoss}% {awayClub?.shortName}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 flex overflow-hidden">
                    <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${homePoss}%` }} />
                    <div className="h-full bg-red-500 transition-all duration-300" style={{ width: `${awayPoss}%` }} />
                  </div>
                </div>

                {/* Shots on Target */}
                <div className="flex justify-between items-center py-2 border-b border-white/[0.07] tabular-nums">
                  <span className="font-mono font-bold text-white text-sm">{liveHomeOnTarget}</span>
                  <span className="text-slate-400">{t.shotsOnTarget}</span>
                  <span className="font-mono font-bold text-white text-sm">{liveAwayOnTarget}</span>
                </div>

                {/* Total Shots */}
                <div className="flex justify-between items-center py-2 border-b border-white/[0.07] tabular-nums">
                  <span className="font-mono font-bold text-white text-sm">{liveHomeShots}</span>
                  <span className="text-slate-400">{t.shots}</span>
                  <span className="font-mono font-bold text-white text-sm">{liveAwayShots}</span>
                </div>

                {/* Expected Goals (xG) */}
                <div className="flex justify-between items-center py-2 border-b border-white/[0.07] tabular-nums">
                  <span className="font-mono font-bold text-emerald-400 text-sm">{liveHomeXg.toFixed(2)}</span>
                  <span className="text-slate-400">{t.expectedGoals}</span>
                  <span className="font-mono font-bold text-emerald-400 text-sm">{liveAwayXg.toFixed(2)}</span>
                </div>

                {/* Corners */}
                <div className="flex justify-between items-center py-2 border-b border-white/[0.07] tabular-nums">
                  <span className="font-mono font-bold text-white text-sm">{liveHomeCorners}</span>
                  <span className="text-slate-400">{t.corners}</span>
                  <span className="font-mono font-bold text-white text-sm">{liveAwayCorners}</span>
                </div>

                {/* Fouls */}
                <div className="flex justify-between items-center py-2 tabular-nums">
                  <span className="font-mono font-bold text-white text-sm">{liveHomeFouls}</span>
                  <span className="text-slate-400">{tx('ファウル', 'Fouls', 'Faltas')}</span>
                  <span className="font-mono font-bold text-white text-sm">{liveAwayFouls}</span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* TAB 4: IN-MATCH SUBSTITUTIONS */}
        {activeTab === 'subs' && matchPhase !== 'finished' && (
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {tx('戦術介入・選手交代 (Substitutions)', 'Tactical Substitutions', 'Sustituciones Tácticas')}
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {tx(
                    `交代枠: 残り ${5 - subCount}名 / OUT選手とIN選手を選択して交代を実行します。`,
                    `Remaining subs: ${5 - subCount} / Select a player OUT and a player IN to confirm.`,
                    `Cambios disponibles: ${5 - subCount} / Selecciona jugador que sale y jugador que entra.`
                  )}
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-400 whitespace-nowrap shrink-0">
                {subCount} / 5 {tx('完了', 'Used', 'Usados')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Select Player to Sub OFF (from Starters) */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-red-400">
                  {tx('OUT (ベンチへ下げる選手)', 'OUT (Player Off)', 'SALE (Al banquillo)')}
                </label>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {tactics.lineup.starters.map(slot => {
                    const p = simPlayers[slot.playerId];
                    if (!p) return null;
                    const isSelected = subPlayerOffId === p.id;
                    const dynamicFatigue = getLiveInMatchFatigue(p, effectiveUserClubId, minute, revealedEvents, tactics.instructions, slot.position);

                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSubPlayerOffId(p.id)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-red-950/60 border-red-500 ring-1 ring-red-500/40'
                            : 'bg-[#0e1420]/65 border-white/[0.08] hover:border-white/[0.10]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-blue-400 font-mono w-7">{p.position}</span>
                            <span className="text-xs font-bold text-white">{localizePlayer(p.name)}</span>
                          </div>
                          <span className="text-[11px] font-mono font-bold text-slate-300">OVR {p.ovr}</span>
                        </div>
                        <FatigueGauge fatigue={dynamicFatigue} size="xs" showFraction />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Select Player to Sub ON (from Bench) */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-emerald-400">
                  {tx('IN (ピッチへ投入する選手)', 'IN (Player On)', 'ENTRA (Al campo)')}
                </label>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {userBench.map(p => {
                    const isSelected = subPlayerOnId === p.id;
                    const isInjured = p.injury?.isInjured || p.injuryStatus === 'INJURED' || (state.currentDate && p.injuryReturnDate && p.injuryReturnDate > state.currentDate);
                    const isSuspended = p.suspension?.isSuspended;
                    const isSubbedOff = subbedOutPlayerIds.includes(p.id);
                    const isUnavailable = isInjured || isSuspended || isSubbedOff;

                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={isUnavailable}
                        onClick={() => setSubPlayerOnId(p.id)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-blue-950/45 border-emerald-500 ring-1 ring-blue-500/40'
                            : isUnavailable
                            ? 'opacity-40 bg-[#0b0f17] border-slate-900 cursor-not-allowed'
                            : 'bg-[#0e1420]/65 border-white/[0.08] hover:border-white/[0.10]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-blue-400 font-mono w-7">{p.position}</span>
                            <span className="text-xs font-bold text-white">{localizePlayer(p.name)}</span>
                            {isInjured && (
                              <span className="px-1.5 py-0.2 rounded bg-red-900 text-red-200 text-[9px] font-bold">
                                {tx('【負傷】', '[INJ]', '[LES]')}
                              </span>
                            )}
                            {isSuspended && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-900 text-amber-200 text-[9px] font-bold">
                                {tx('【停止】', '[SUSP]', '[SANC]')}
                              </span>
                            )}
                            {isSubbedOff && (
                              <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 text-[9px] font-bold">
                                {tx('【交代済】', '[SUBBED]', '[CAMBIADO]')}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono font-bold text-slate-300">OVR {p.ovr}</span>
                        </div>
                        <FatigueGauge fatigue={p.fatigue} size="xs" showFraction />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Execute Sub Button */}
            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={handleExecuteSub}
                disabled={!subPlayerOffId || !subPlayerOnId || subCount >= 5}
                className="min-h-[40px] px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer shadow-lg shadow-blue-600/20 whitespace-nowrap"
              >
                {tx('交代を実行する', 'Confirm Substitution', 'Confirmar cambio')}
              </button>
            </div>
          </div>
        )}

        {/* IN-MATCH TAB 5: REAL-TIME TACTICS & FORMATION ADJUSTMENT */}
        {activeTab === 'tactics' && matchPhase !== 'pre' && (
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-white/[0.08] gap-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                  <span>⚙️ {tx('試合中戦術・フォーメーション即時変更', 'Live Match Tactics & Formation', 'Tácticas y Formación en Vivo')}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-400 border border-blue-500/30 whitespace-nowrap">
                    {minute}&apos; {tx('リアルタイム反映', 'Live Sync', 'Tiempo real')}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {tx(
                    'スコアや相手の出方に合わせ、試合中にフォーメーションや戦術指示を即座に切り替えます（※通常チームのフォーメーション・自由配置は変更されません）。',
                    'Switch formation and tactical instructions dynamically during the match (permanent club tactics remain unchanged).',
                    'Cambia formación e instrucciones durante el partido (la táctica habitual del club no se modifica).'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('formation')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-white/[0.10] transition-colors flex items-center gap-1.5 self-start sm:self-auto cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>🏟️ {tx('ピッチ配置を確認', 'View Pitch', 'Ver campo')}</span>
              </button>
            </div>

            {inMatchTacticsToast && (
              <div className="bg-emerald-950/90 border border-emerald-500/80 rounded-2xl p-3 text-emerald-200 text-xs font-bold shadow-lg flex items-center gap-2 animate-in fade-in duration-200">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{inMatchTacticsToast}</span>
              </div>
            )}

            {/* Formation Selector & Quick Presets */}
            <div className="p-4 rounded-2xl bg-[#0e1420]/85 border border-white/[0.08] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-300">
                    {tx('フォーメーション変更:', 'Formation:', 'Formación:')}
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-400 bg-blue-950/45 px-2 py-0.5 rounded-lg border border-blue-500/30">
                    {tx('現在:', 'Current:', 'Actual:')} {tr(tactics.formation)}
                  </span>
                </div>
                <select
                  value={tactics.formation}
                  onChange={e => {
                    const newForm = e.target.value as FormationName;
                    const updated = updateTacticsFormation(tactics, newForm, simPlayers);
                    setSelectedLivePitchPlayerId(null);
                    setLivePitchInteractionMode('sub');
                    syncUserAndLiveTactics(updated, false);
                    triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                    setInMatchTacticsToast(
                      tx(
                        `この試合のフォーメーションを ${newForm} に変更しました（クラブ基本戦術は維持）`,
                        `Match formation changed to ${tr(newForm)} (club base tactics kept)`,
                        `Formación del partido cambiada a ${tr(newForm)} (táctica base intacta)`
                      )
                    );
                    setTimeout(() => setInMatchTacticsToast(null), 3000);
                  }}
                  className="bg-slate-800 border border-blue-500/50 hover:border-emerald-400 rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-none cursor-pointer"
                >
                  <optgroup label={tx('名将モデル・現代戦術系', 'Modern Masterclass Systems', 'Sistemas Modernos')} className="bg-[#121926] text-slate-300 font-bold">
                    <option value="3-2-2-3 (WM・ボックスMF)">{tx('3-2-2-3 (WM・ボックスMF / シティ型)', '3-2-2-3 (Box Midfield / WM)', '3-2-2-3 (Cuadrado en medio / WM)')}</option>
                    <option value="4-3-3 偽9番 (ゼロトップ)">{tx('4-3-3 偽9番 (ゼロトップ / スペイン流動型)', '4-3-3 False 9 (Fluid Zero-Top)', '4-3-3 Falso 9 (Fluido)')}</option>
                    <option value="4-2-4 電撃カウンター型">{tx('4-2-4 電撃カウンター型 (超攻撃2トップ)', '4-2-4 Blitz Counter (Ultra Attack)', '4-2-4 Contra Relámpago')}</option>
                    <option value="5-2-1-2 堅守速攻 (カテナチオ)">{tx('5-2-1-2 堅守速攻 (カテナチオ / 5バック堅守)', '5-2-1-2 Catenaccio (5-Back Counter)', '5-2-1-2 Catenaccio (5 defensas)')}</option>
                    <option value="3-3-3-1 全方位プレス (ビエルサ流)">{tx('3-3-3-1 全方位プレス (ビエルサ流マンマーク)', '3-3-3-1 Total Press (Man-Oriented)', '3-3-3-1 Presión Total (Marcaje al hombre)')}</option>
                  </optgroup>
                  <optgroup label={tx('4バック系（標準・バランス）', '4-Back Systems (Balanced)', 'Sistemas de 4 Defensas')} className="bg-[#121926] text-slate-300 font-bold">
                    <option value="4-3-3">{tx('4-3-3（標準・ウイング）', '4-3-3 (Standard Wings)', '4-3-3 (Extremos estándar)')}</option>
                    <option value="4-3-3 Holding">{tx('4-3-3 Holding（ダブルボランチ）', '4-3-3 Holding (Anchor Pivot)', '4-3-3 Contención')}</option>
                    <option value="4-3-3 Attacking">{tx('4-3-3 Attacking（攻撃的インサイドハーフ）', '4-3-3 Attacking (CAM)', '4-3-3 Ofensivo (MCO)')}</option>
                    <option value="4-2-3-1">{tx('4-2-3-1（トップ下司令塔型）', '4-2-3-1 (Playmaker #10)', '4-2-3-1 (Mediapunta)')}</option>
                    <option value="4-4-2">{tx('4-4-2（クラシック2トップ）', '4-4-2 (Classic Two Strikers)', '4-4-2 (Clásico 2 Puntas)')}</option>
                    <option value="4-1-2-3">{tx('4-1-2-3（アンカー＋2インサイド）', '4-1-2-3 (Anchor + 2 Mezzalas)', '4-1-2-3 (Pivote + Interiores)')}</option>
                    <option value="4-5-1">{tx('4-5-1（中盤密集型）', '4-5-1 (Compact Midfield)', '4-5-1 (Mediocampo compacto)')}</option>
                    <option value="4-2-4">{tx('4-2-4（4トップ急襲型）', '4-2-4 (4-Forward Blitz)', '4-2-4 (Ataque directo)')}</option>
                  </optgroup>
                  <optgroup label={tx('3バック系（攻撃的・幅広展開）', '3-Back Systems (Wide Attack)', 'Sistemas de 3 Defensas')} className="bg-[#121926] text-slate-300 font-bold">
                    <option value="3-5-2">{tx('3-5-2（幅広ウイングバック＋2トップ）', '3-5-2 (Wing-Backs + 2 Strikers)', '3-5-2 (Carrileros + 2 Puntas)')}</option>
                    <option value="3-4-3">{tx('3-4-3（ダイナミック3トップ）', '3-4-3 (Dynamic Front 3)', '3-4-3 (Tridente dinámico)')}</option>
                    <option value="3-4-2-1">{tx('3-4-2-1（シャドー2枚）', '3-4-2-1 (Dual #10 Shadows)', '3-4-2-1 (Doble mediapunta)')}</option>
                    <option value="3-2-4-1">{tx('3-2-4-1（中盤4枚支配型）', '3-2-4-1 (Box Midfield Control)', '3-2-4-1 (Dominio interior)')}</option>
                  </optgroup>
                  <optgroup label={tx('5バック系（堅守速攻・逃げ切り）', '5-Back Systems (Park the Bus)', 'Sistemas de 5 Defensas')} className="bg-[#121926] text-slate-300 font-bold">
                    <option value="5-3-2">{tx('5-3-2（強固な中央封鎖）', '5-3-2 (Central Lockdown)', '5-3-2 (Cerrojo central)')}</option>
                    <option value="5-4-1">{tx('5-4-1（ペナルティエリア鉄壁ブロック）', '5-4-1 (Ultra Low Block)', '5-4-1 (Bloque bajo férreo)')}</option>
                    <option value="5-2-3">{tx('5-2-3（5バック＋3トップ速攻）', '5-2-3 (5-Back Counter Front 3)', '5-2-3 (5 defensas + contragolpe)')}</option>
                  </optgroup>
                  <optgroup label={tx('変則戦術系', 'Asymmetric / Specialist', 'Sistemas Especiales')} className="bg-[#121926] text-slate-300 font-bold">
                    <option value="非対称4-3-3">{tx('非対称4-3-3（片側偏重型）', 'Asymmetric 4-3-3 (Flank Overload)', '4-3-3 Asimétrico')}</option>
                    <option value="ダイヤモンド型4-4-2">{tx('ダイヤモンド型4-4-2（中盤中央支配）', '4-4-2 Diamond (Narrow Control)', '4-4-2 en Rombo')}</option>
                  </optgroup>
                </select>
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
                <span className="text-[11px] text-slate-400 shrink-0 font-semibold mr-1">
                  {tx('ワンタッチ切替:', 'Quick Presets:', 'Atajos:')}
                </span>
                {[
                  { key: '4-3-3', label: '4-3-3' },
                  { key: '3-2-2-3 (WM・ボックスMF)', label: tx('3-2-2-3 (WM・ボックスMF)', '3-2-2-3 (WM)', '3-2-2-3 (WM)') },
                  { key: '4-2-3-1', label: '4-2-3-1' },
                  { key: '4-4-2', label: '4-4-2' },
                  { key: '4-3-3 偽9番 (ゼロトップ)', label: tx('4-3-3 偽9番 (ゼロトップ)', '4-3-3 False 9', '4-3-3 Falso 9') },
                  { key: '5-4-1', label: '5-4-1' },
                  { key: '5-2-1-2 堅守速攻 (カテナチオ)', label: tx('5-2-1-2 堅守速攻 (カテナチオ)', '5-2-1-2 Catenaccio', '5-2-1-2 Catenaccio') },
                  { key: '4-2-4 電撃カウンター型', label: tx('4-2-4 電撃カウンター型', '4-2-4 Blitz', '4-2-4 Relámpago') }
                ].map(preset => {
                  const isCurrent = tactics.formation === preset.key;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => {
                        const updated = updateTacticsFormation(tactics, preset.key as FormationName, simPlayers);
                        setSelectedLivePitchPlayerId(null);
                        setLivePitchInteractionMode('sub');
                        syncUserAndLiveTactics(updated, false);
                        triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                        setInMatchTacticsToast(
                          tx(
                            `この試合のフォーメーションを ${preset.key} に変更しました`,
                            `Match formation changed to ${preset.label}`,
                            `Formación cambiada a ${preset.label}`
                          )
                        );
                        setTimeout(() => setInMatchTacticsToast(null), 3000);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer whitespace-nowrap ${
                        isCurrent
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-white/[0.10]/60'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* In-match 4-Mode Auto-Placement on active on-pitch players */}
              <div className="pt-2 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-cyan-300">
                  {tx(
                    'ピッチ内メンバー自動最適再配置（現在の出場選手のみ・交代枠消費なし）:',
                    'Auto-optimize current XI positions (no sub used):',
                    'Reubicación automática de los 11 en campo (sin gastar cambios):'
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {([
                    { mode: 'overall', label: tx('総合能力重視', 'Best OVR', 'Mejor OVR') },
                    { mode: 'tactical', label: tx('戦術適性重視', 'Tactical Fit', 'Ajuste táctico') },
                    { mode: 'condition', label: tx('コンディション重視', 'Condition Focus', 'Estado físico') },
                    { mode: 'balanced', label: tx('バランス重視', 'Balanced', 'Equilibrado') }
                  ] as const).map(item => (
                    <button
                      key={item.mode}
                      type="button"
                      onClick={() => {
                        const poolIds = isNationalMatch
                          ? userNationCalledUpIds
                          : (effectiveUserClubId && state.clubs[effectiveUserClubId] ? state.clubs[effectiveUserClubId].playerIds : []);
                        if (poolIds.length === 0) return;
                        const arranged = autoArrangeTacticsLineup(
                          tactics,
                          poolIds,
                          simPlayers,
                          item.mode,
                          {
                            liveMatchPitchOnly: true,
                            excludedPlayerIds: [
                              ...subbedOutPlayerIdsRef.current,
                              ...(isNationalMatch ? [] : Array.from(calledUpNationalIdsSet))
                            ],
                            currentDate: state.currentDate,
                            competition: fixture.competition
                          }
                        );
                        setSelectedLivePitchPlayerId(null);
                        syncUserAndLiveTactics(arranged, false);
                        triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                        setInMatchTacticsToast(
                          tx(
                            `ピッチ上の出場選手を【${item.label}】で最適再配置しました`,
                            `Re-arranged active XI (${item.label})`,
                            `Once reordenado automáticamente (${item.label})`
                          )
                        );
                        setTimeout(() => setInMatchTacticsToast(null), 3000);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-blue-600/80 hover:bg-blue-500 text-white text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Match 5-Axis Tactical Sliders */}
            <TacticalSlidersPanel
              tactics={tactics}
              compact
              title={tx('試合中の戦術スライダー調整（残り時間に即時反映）', 'Live Tactical Sliders (Applies Immediately)', 'Sliders Tácticos en Vivo (Efecto Inmediato)')}
              onChange={updated => {
                syncUserAndLiveTactics(updated, false);
                triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
              }}
            />

            {/* Tactical Instructions Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Attacking Style */}
              <div className="p-3.5 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08] space-y-1.5">
                <label className="text-xs font-bold text-slate-300">{t.attackingStyle}</label>
                <select
                  value={tactics.instructions.attackingStyle}
                  onChange={e => {
                    const updated: TeamTactics = {
                      ...tactics,
                      instructions: { ...tactics.instructions, attackingStyle: e.target.value as any }
                    };
                    syncUserAndLiveTactics(updated, false);
                    triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                    setInMatchTacticsToast(
                      tx(
                        `攻撃スタイルを「${e.target.value}」に変更`,
                        `Attacking style set to ${localizeTactic(e.target.value)}`,
                        `Estilo ofensivo: ${localizeTactic(e.target.value)}`
                      )
                    );
                    setTimeout(() => setInMatchTacticsToast(null), 2500);
                  }}
                  className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="ポゼッション・パス">{tx('ポゼッション・パス（ショートパス主体）', 'Possession & Short Passing', 'Posesión y Pase Corto')}</option>
                  <option value="ダイレクト・カウンター">{tx('ダイレクト・カウンター（即座に縦へ）', 'Direct Counter-Attack', 'Contraataque Directo')}</option>
                  <option value="サイド攻撃・クロス">{tx('サイド攻撃・クロス（ウイングから放り込む）', 'Wing Play & Crosses', 'Juego por Bandas y Centros')}</option>
                  <option value="中央突破">{tx('中央突破（バイタルワンツー）', 'Central Penetration', 'Juego Interior')}</option>
                  <option value="偽9番・流動的ゼロトップ">{tx('偽9番・流動的ゼロトップ（CF引いて優位）', 'False 9 Fluid Overloads', 'Falso 9 y Movilidad')}</option>
                  <option value="ポジショナルプレー・ハーフスペース攻略">{tx('ポジショナルプレー・ハーフスペース攻略', 'Positional Half-Space Play', 'Juego de Posición')}</option>
                  <option value="ティキタカ・超近距離パス回し">{tx('ティキタカ・超近距離パス回し', 'Tiki-Taka Tight Triangles', 'Tiki-Taka')}</option>
                  <option value="ロングボール・ターゲットマン">{tx('ロングボール・ターゲットマン', 'Long Ball Target Man', 'Balón Largo al Referente')}</option>
                </select>
              </div>

              {/* Defensive Style */}
              <div className="p-3.5 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08] space-y-1.5">
                <label className="text-xs font-bold text-slate-300">{t.defensiveStyle}</label>
                <select
                  value={tactics.instructions.defensiveStyle}
                  onChange={e => {
                    const updated: TeamTactics = {
                      ...tactics,
                      instructions: { ...tactics.instructions, defensiveStyle: e.target.value as any }
                    };
                    syncUserAndLiveTactics(updated, false);
                    triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                    setInMatchTacticsToast(
                      tx(
                        `守備スタイルを「${e.target.value}」に変更`,
                        `Defensive style set to ${localizeTactic(e.target.value)}`,
                        `Estilo defensivo: ${localizeTactic(e.target.value)}`
                      )
                    );
                    setTimeout(() => setInMatchTacticsToast(null), 2500);
                  }}
                  className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="ハイプレス">{tx('ハイプレス（敵陣深くからボール狩り）', 'High Press', 'Presión Alta')}</option>
                  <option value="ミドルブロック">{tx('ミドルブロック（中盤で網を張り奪還）', 'Mid Block', 'Bloque Medio')}</option>
                  <option value="ローブロック・堅守">{tx('ローブロック・堅守（自陣PA前を固める）', 'Low Block & Compact', 'Bloque Bajo Compacto')}</option>
                  <option value="ゲーゲンプレス">{tx('ゲーゲンプレス（5秒以内全力即時奪還）', 'Gegenpress (5s Counter-Press)', 'Gegenpressing')}</option>
                  <option value="オールコート・マンツーマン">{tx('オールコート・マンツーマン（密着マーク徹底）', 'All-Out Man-to-Man', 'Marcaje al Hombre')}</option>
                  <option value="カテナチオ・中央完全封鎖">{tx('カテナチオ・中央完全封鎖（鉄壁ブロック）', 'Catenaccio Central Lock', 'Catenaccio Central')}</option>
                  <option value="サイド誘導トラップ">{tx('サイド誘導トラップ（タッチライン際で刈り取る）', 'Touchline Pressing Trap', 'Trampa en Banda')}</option>
                </select>
              </div>

              {/* Press Intensity */}
              <div className="p-3.5 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08] space-y-1.5">
                <label className="text-xs font-bold text-slate-300">{t.pressIntensity}</label>
                <select
                  value={tactics.instructions.pressIntensity}
                  onChange={e => {
                    const updated: TeamTactics = {
                      ...tactics,
                      instructions: { ...tactics.instructions, pressIntensity: e.target.value as any }
                    };
                    syncUserAndLiveTactics(updated, false);
                    triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                    setInMatchTacticsToast(
                      tx(
                        `プレス強度を「${e.target.value}」に変更`,
                        `Pressing intensity set to ${localizeTactic(e.target.value)}`,
                        `Intensidad de presión: ${localizeTactic(e.target.value)}`
                      )
                    );
                    setTimeout(() => setInMatchTacticsToast(null), 2500);
                  }}
                  className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="非常に激しい">{tx('非常に激しい（スタミナ消費大・球際激突）', 'Extreme (High Stamina Drain)', 'Muy Intensa')}</option>
                  <option value="標準的">{tx('標準的（バランスの取れたプレス管理）', 'Standard (Balanced Press)', 'Estándar')}</option>
                  <option value="自陣引き気味">{tx('自陣引き気味（スタミナ温存・省エネ守備）', 'Conservative (Save Stamina)', 'Conservadora')}</option>
                  <option value="相手CB・GK限定猛プレス">{tx('相手CB・GK限定猛プレス（出足を狙い撃ち）', 'Target CB & GK Build-up', 'Presionar Centrales y Portero')}</option>
                  <option value="セカンドボール回収特化">{tx('セカンドボール回収特化（ルーズボール予測）', 'Second-Ball Recovery Focus', 'Segunda Jugada')}</option>
                </select>
              </div>

              {/* Defensive Line */}
              <div className="p-3.5 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08] space-y-1.5">
                <label className="text-xs font-bold text-slate-300">{t.defensiveLine}</label>
                <select
                  value={tactics.instructions.defensiveLine}
                  onChange={e => {
                    const updated: TeamTactics = {
                      ...tactics,
                      instructions: { ...tactics.instructions, defensiveLine: e.target.value as any }
                    };
                    syncUserAndLiveTactics(updated, false);
                    triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                    setInMatchTacticsToast(
                      tx(
                        `ライン高さを「${e.target.value}」に変更`,
                        `Defensive line set to ${localizeTactic(e.target.value)}`,
                        `Línea defensiva: ${localizeTactic(e.target.value)}`
                      )
                    );
                    setTimeout(() => setInMatchTacticsToast(null), 2500);
                  }}
                  className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="ハイライン">{tx('ハイライン（オフサイドトラップ）', 'High Line (Offside Trap)', 'Línea Alta')}</option>
                  <option value="標準">{tx('標準（バランスの取れた位置取り）', 'Standard Line', 'Línea Media')}</option>
                  <option value="ディープライン">{tx('ディープライン（裏のスペース警戒）', 'Deep Line (Protect Space Behind)', 'Línea Baja')}</option>
                  <option value="超ハイライン・オフサイドトラップ特化">{tx('超ハイライン・オフサイドトラップ特化', 'Ultra High Offside Line', 'Línea Muy Alta')}</option>
                  <option value="可変ディフェンスライン">{tx('可変ディフェンスライン（ボール位置に応じ伸縮）', 'Dynamic Adaptive Line', 'Línea Adaptable')}</option>
                </select>
              </div>

              {/* Tempo */}
              <div className="p-3.5 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08] space-y-1.5">
                <label className="text-xs font-bold text-slate-300">{t.tempo}</label>
                <select
                  value={tactics.instructions.tempo}
                  onChange={e => {
                    const updated: TeamTactics = {
                      ...tactics,
                      instructions: { ...tactics.instructions, tempo: e.target.value as any }
                    };
                    syncUserAndLiveTactics(updated, false);
                    triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                    setInMatchTacticsToast(
                      tx(
                        `テンポを「${e.target.value}」に変更`,
                        `Match tempo set to ${localizeTactic(e.target.value)}`,
                        `Ritmo de partido: ${localizeTactic(e.target.value)}`
                      )
                    );
                    setTimeout(() => setInMatchTacticsToast(null), 2500);
                  }}
                  className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="高速テンポ">{tx('高速テンポ（素早いパス・攻守切替最優先）', 'High Tempo (Quick Transitions)', 'Ritmo Alto')}</option>
                  <option value="標準">{tx('標準テンポ', 'Standard Tempo', 'Ritmo Estándar')}</option>
                  <option value="じっくりビルドアップ">{tx('じっくりビルドアップ（安全第一）', 'Patient Build-Up', 'Construcción Pausada')}</option>
                  <option value="電光石火・超ハイテンポ">{tx('電光石火・超ハイテンポ（超高速展開）', 'Ultra-Fast Blitz Tempo', 'Ritmo Frenético')}</option>
                  <option value="緩急コントロール・ゲーム支配">{tx('緩急コントロール・ゲーム支配', 'Control Tempo & Dictate Flow', 'Control del Ritmo')}</option>
                </select>
              </div>

              {/* Counter Urgency */}
              <div className="p-3.5 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08] space-y-1.5">
                <label className="text-xs font-bold text-slate-300">{t.counterUrgency}</label>
                <select
                  value={tactics.instructions.counterUrgency}
                  onChange={e => {
                    const updated: TeamTactics = {
                      ...tactics,
                      instructions: { ...tactics.instructions, counterUrgency: e.target.value as any }
                    };
                    syncUserAndLiveTactics(updated, false);
                    triggerRemainingResim(minute, revealedEventsRef.current, scoreRef.current);
                    setInMatchTacticsToast(
                      tx(
                        `カウンター意識を「${e.target.value}」に変更`,
                        `Counter urgency set to ${localizeTactic(e.target.value)}`,
                        `Urgencia al contragolpe: ${localizeTactic(e.target.value)}`
                      )
                    );
                    setTimeout(() => setInMatchTacticsToast(null), 2500);
                  }}
                  className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="ボール奪取時即カウンター">{tx('ボール奪取時即カウンター（前線へ矢の速攻）', 'Immediate Vertical Counter', 'Contraataque Inmediato')}</option>
                  <option value="一度落ち着いて組み立て">{tx('一度落ち着いて組み立て（ボール保持・陣形整備）', 'Calm Regroup & Retain Ball', 'Calma y Posesión')}</option>
                  <option value="サイド高速展開カウンター">{tx('サイド高速展開カウンター（ウイング走力活用）', 'Rapid Wing Counter-Attack', 'Contraataque por Bandas')}</option>
                  <option value="ファウルストップ警戒・ボールキープ">{tx('ファウルストップ警戒・ボールキープ', 'Hold Ball & Manage Lead', 'Mantener Posesión')}</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* FINISHED STATE OVERVIEW (Post-match summary, MOTM, Proceed to Press Conference) */}
        {matchPhase === 'finished' && (
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 sm:p-7 shadow-2xl space-y-5">
            <div className="text-center pb-4 border-b border-white/[0.08] space-y-2">
              <div className="text-xs text-emerald-400 font-bold uppercase tracking-wider">
                {tx('試合結果 (FULL TIME RESULT)', 'FULL TIME RESULT', 'RESULTADO FINAL')}
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white font-mono">
                {homeClub?.name} {currentScore[0]} - {currentScore[1]} {awayClub?.name}
              </h2>

              {/* Extra Time and Penalty Shootout Detailed Breakdown */}
              {(fixture.extraTimePlayed || minute > 90 || simulatedResult?.fixture?.extraTimePlayed) && (
                <div className="text-xs sm:text-sm font-semibold text-amber-300 font-mono">
                  {tx('延長戦：', 'After Extra Time: ', 'Tras Prórroga: ')}{currentScore[0]} - {currentScore[1]}
                </div>
              )}

              {completedFinalFixtureRef.current?.penaltyShootout && (() => {
                const pk = completedFinalFixtureRef.current!.penaltyShootout!;
                return (
                <div className="mt-3 p-4 bg-[#0b0f17] rounded-2xl border border-rose-500/40 text-center space-y-2">
                  <div className="text-lg sm:text-xl font-black text-rose-400 font-mono">
                    {tx('PK戦：', 'Penalties: ', 'Penaltis: ')}{pk.homeScore} - {pk.awayScore}
                  </div>
                  <div className="text-sm font-extrabold text-emerald-400">
                    {tx('勝者：', 'Winner: ', 'Ganador: ')}{
                      pk.winnerClubId === homeClub?.id 
                        ? `${homeClub?.name} (${homeClub?.shortName})`
                        : `${awayClub?.name} (${awayClub?.shortName})`
                    }
                  </div>

                  {/* Kicker by Kicker Results */}
                  {pk.kickers && pk.kickers.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-white/[0.08] text-left max-w-xl mx-auto">
                      <div className="text-xs font-bold text-slate-300 mb-2 flex items-center justify-between">
                        <span>🎯 {tx('PK戦キッカー詳細', 'Penalty Shootout Breakdown', 'Detalle de la Tanda de Penaltis')}</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {pk.homeScore} - {pk.awayScore}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {/* Home Kickers */}
                        <div className="p-2.5 rounded-xl bg-[#121926]/90 border border-white/[0.08]">
                          <div className="font-bold text-slate-200 mb-1.5 flex items-center gap-1.5 border-b border-white/[0.08] pb-1">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: homeClub?.primaryColor }} />
                            <span>{homeClub?.shortName || homeClub?.name}</span>
                          </div>
                          <div className="space-y-1">
                            {pk.kickers
                              .filter((k: any) => k.clubId === homeClub?.id)
                              .map((k: any, i: number) => (
                                <div key={i} className="flex items-center justify-between text-[11px] font-mono py-0.5">
                                  <span className="truncate pr-1 text-slate-300">{i + 1}. {localizePlayer(k.playerName)}</span>
                                  <span className={k.scored ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                    {k.scored ? tx('⭕ 成功', '⭕ Scored', '⭕ Gol') : tx('❌ 失敗', '❌ Missed', '❌ Fallado')}
                                  </span>
                                </div>
                              ))}
                          </div>
                        </div>

                        {/* Away Kickers */}
                        <div className="p-2.5 rounded-xl bg-[#121926]/90 border border-white/[0.08]">
                          <div className="font-bold text-slate-200 mb-1.5 flex items-center gap-1.5 border-b border-white/[0.08] pb-1">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: awayClub?.primaryColor }} />
                            <span>{awayClub?.shortName || awayClub?.name}</span>
                          </div>
                          <div className="space-y-1">
                            {pk.kickers
                              .filter((k: any) => k.clubId === awayClub?.id)
                              .map((k: any, i: number) => (
                                <div key={i} className="flex items-center justify-between text-[11px] font-mono py-0.5">
                                  <span className="truncate pr-1 text-slate-300">{i + 1}. {localizePlayer(k.playerName)}</span>
                                  <span className={k.scored ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                    {k.scored ? tx('⭕ 成功', '⭕ Scored', '⭕ Gol') : tx('❌ 失敗', '❌ Missed', '❌ Fallado')}
                                  </span>
                                </div>
                              ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                );
              })()}
            </div>

            {/* Scorer Summary (Requirement 4) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#0e1420]/85 border border-white/[0.08] text-xs">
              <div>
                <div className="font-bold text-white mb-1.5 flex items-center gap-1.5">
                  <span>⚽ {homeClub?.name} {tx('得点者', 'Scorers', 'Goleadores')}</span>
                </div>
                {homeGoals.length === 0 ? (
                  <div className="text-slate-500">{tx('得点なし', 'No goals', 'Sin goles')}</div>
                ) : (
                  homeGoals.map((g, i) => (
                    <div key={i} className="text-slate-300 py-1 border-b border-white/[0.08]/40 last:border-0">
                      <div className="flex items-center gap-1 font-mono">
                        <span className="font-bold text-emerald-400">{localizePlayer(g.playerName)}</span> ({g.minute}&apos;)
                        {g.assistPlayerName && (
                          <span className="text-slate-500 text-[11px] ml-1.5 font-sans">
                            {tx('アシスト:', 'Assist:', 'Asistencia:')} {localizePlayer(g.assistPlayerName)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-300 font-sans mt-0.5 leading-snug">
                        {tr(g.description)}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <div>
                <div className="font-bold text-white mb-1.5 flex items-center gap-1.5">
                  <span>⚽ {awayClub?.name} {tx('得点者', 'Scorers', 'Goleadores')}</span>
                </div>
                {awayGoals.length === 0 ? (
                  <div className="text-slate-500">{tx('得点なし', 'No goals', 'Sin goles')}</div>
                ) : (
                  awayGoals.map((g, i) => (
                    <div key={i} className="text-slate-300 py-1 border-b border-white/[0.08]/40 last:border-0">
                      <div className="flex items-center gap-1 font-mono">
                        <span className="font-bold text-emerald-400">{localizePlayer(g.playerName)}</span> ({g.minute}&apos;)
                        {g.assistPlayerName && (
                          <span className="text-slate-500 text-[11px] ml-1.5 font-sans">
                            {tx('アシスト:', 'Assist:', 'Asistencia:')} {localizePlayer(g.assistPlayerName)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-300 font-sans mt-0.5 leading-snug">
                        {tr(g.description)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Post-Match 6-Category Standouts & Full Player Ratings Table */}
            {(() => {
              const postFixture = completedFinalFixtureRef.current || simulatedResult?.fixture || fixture;
              const rawStatsRecord: Record<string, PlayerMatchStatSummary> = postFixture?.stats?.playerMatchStats || {};
              const statEntries = Object.entries(rawStatsRecord);
              if (statEntries.length === 0) return null;

              const standouts: MatchAwardsSummary =
                postFixture?.stats?.matchAwards ||
                computeMatchStandouts({
                  playerMatchStats: rawStatsRecord,
                  players: displayPlayers,
                  clubs: state.clubs,
                  homeClubId: homeClub?.id || fixture.homeClubId,
                  awayClubId: awayClub?.id || fixture.awayClubId,
                  homeScore: currentScore[0],
                  awayScore: currentScore[1],
                  teamLabels: {
                    [homeClub?.id || fixture.homeClubId]: homeClub?.name || 'HOME',
                    [awayClub?.id || fixture.awayClubId]: awayClub?.name || 'AWAY'
                  }
                });

              const matchStatsList = statEntries.map(([playerId, stat]) => ({
                ...stat,
                playerId,
                playerName: displayPlayers[playerId]?.name || tx('選手', 'Player', 'Jugador'),
                isMotm: postFixture?.motmPlayerId === playerId || standouts.motm?.playerId === playerId
              }));

              const standoutItems = [
                { key: 'motm', item: standouts.motm, label: tx('マン・オブ・ザ・マッチ', 'Man of the Match', 'Jugador del Partido'), tone: 'border-amber-500/40 bg-amber-950/20 text-amber-300' },
                { key: 'topRated', item: standouts.topRated, label: tx('最高評価選手', 'Highest Rated', 'Mejor Valorado'), tone: 'border-blue-500/40 bg-emerald-950/20 text-emerald-300' },
                { key: 'attackStandout', item: standouts.attackStandout, label: tx('攻撃のMVP', 'Attack Standout', 'Destacado en Ataque'), tone: 'border-cyan-500/40 bg-cyan-950/20 text-cyan-300' },
                { key: 'defenseStandout', item: standouts.defenseStandout, label: tx('守備のMVP', 'Defense Standout', 'Destacado en Defensa'), tone: 'border-blue-500/40 bg-blue-950/20 text-blue-300' },
                { key: 'overperformed', item: standouts.overperformed, label: tx('期待以上の活躍', 'Exceeded Expectations', 'Por Encima de lo Esperado'), tone: 'border-blue-500/30 bg-[#0b0f17] text-emerald-300' },
                { key: 'underperformed', item: standouts.underperformed, label: tx('不発だった選手', 'Below Par', 'Por Debajo del Nivel'), tone: 'border-rose-500/30 bg-rose-950/20 text-rose-300' }
              ].filter(entry => Boolean(entry.item));

              const homeStats = matchStatsList
                .filter(ps => ps.clubId === homeClub?.id)
                .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
              const awayStats = matchStatsList
                .filter(ps => ps.clubId === awayClub?.id)
                .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));

              return (
                <div className="space-y-4">
                  {standoutItems.length > 0 && (
                    <div className="p-4 rounded-2xl bg-[#0e1420]/85 border border-white/[0.08] space-y-3">
                      <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
                        <span className="text-xs font-bold text-white flex items-center gap-1.5">
                          <Award className="w-4 h-4 text-amber-400" />
                          <span>{tx('試合選手評価・活躍サマリー', 'Match Performance Awards & Standouts', 'Premios y Destacados del Partido')}</span>
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">{tx('10点満点評価', '0-10 Rating', 'Nota 0-10')}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {standoutItems.map(entry => {
                          const s = entry.item!;
                          return (
                            <div key={entry.key} className={`p-3 rounded-xl border space-y-1 ${entry.tone}`}>
                              <div className="flex items-center justify-between text-[11px] font-bold">
                                <span>{entry.label}</span>
                                <span className={`font-mono font-black tabular-nums px-1.5 py-0.5 rounded bg-[#0e1420]/85 ${
                                  (s.rating ?? 0) >= 9.0 ? 'text-amber-300' : ''
                                }`}>
                                  {typeof s.rating === 'number' ? s.rating.toFixed(1) : '—'}
                                </span>
                              </div>
                              <div className="text-xs font-bold text-white truncate">
                                <span className="font-mono text-[10px] text-slate-400 mr-1">{s.position}</span>
                                {localizePlayer(s.playerName)}
                                <span className="text-[10px] text-slate-400 font-normal ml-1.5">({tr(s.clubName)})</span>
                              </div>
                              <p className="text-[11px] text-slate-300 leading-snug">{tr(s.reason)}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Full Match Player Ratings Table (Home & Away) */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {[
                      {
                        label: homeClub?.name || 'HOME',
                        list: homeStats,
                        color: homeClub?.primaryColor || '#10b981',
                        starterSet: new Set(initialHomeStarterIdsRef.current)
                      },
                      {
                        label: awayClub?.name || 'AWAY',
                        list: awayStats,
                        color: awayClub?.primaryColor || '#3b82f6',
                        starterSet: new Set(initialAwayStarterIdsRef.current)
                      }
                    ].map(team => {
                      const playedCount = team.list.filter(ps => ps.minutesPlayed > 0).length;
                      const xiMatchedCount = team.list.filter(ps => team.starterSet.has(ps.playerId) && ps.minutesPlayed > 0).length;
                      return (
                      <div
                        key={team.label}
                        className="p-4 rounded-2xl border space-y-2.5"
                        style={{
                          backgroundColor: 'var(--fm-surface)',
                          borderColor: 'var(--fm-border)'
                        }}
                      >
                        <div
                          className="flex items-center justify-between border-b pb-2"
                          style={{ borderColor: 'var(--fm-border)' }}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: team.color }} />
                            <span className="text-xs font-bold truncate" style={{ color: 'var(--fm-text)' }}>
                              {team.label} {tx('全選手評価', 'Player Ratings', 'Valoraciones')}
                            </span>
                          </div>
                          <span
                            className="text-[11px] font-mono tabular-nums shrink-0"
                            style={{ color: 'var(--fm-text-secondary)' }}
                          >
                            XI {xiMatchedCount}/{team.starterSet.size || 11} · {tx(`出場${playedCount}名`, `${playedCount} played`, `${playedCount} jugaron`)}
                          </span>
                        </div>
                        <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
                          {team.list.map(ps => {
                            const hasPlayed = ps.minutesPlayed > 0 && ps.rating !== null;
                            const isStarter = team.starterSet.has(ps.playerId);
                            const isNinePlus = (ps.rating ?? 0) >= 9.0;
                            return (
                              <div
                                key={ps.playerId}
                                className="px-2.5 py-1.5 rounded-lg border text-xs flex items-center justify-between gap-2"
                                style={{
                                  backgroundColor: isNinePlus ? 'rgba(245, 158, 11, 0.12)' : 'var(--fm-surface-elevated)',
                                  borderColor: isNinePlus ? 'rgba(245, 158, 11, 0.45)' : 'var(--fm-border)',
                                  opacity: hasPlayed ? 1 : 0.72
                                }}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono text-[10px] font-bold text-blue-500 w-7 shrink-0">{ps.playedPosition}</span>
                                    <span className="font-bold truncate" style={{ color: 'var(--fm-text)' }}>{localizePlayer(ps.playerName)}</span>
                                    <span
                                      className="text-[9px] font-mono font-bold shrink-0"
                                      style={{ color: isStarter ? 'var(--fm-accent)' : 'var(--fm-text-muted)' }}
                                    >
                                      {isStarter ? 'XI' : hasPlayed ? 'SUB' : tx('控', 'BN', 'SUP')}
                                    </span>
                                    {ps.isMotm && (
                                      <span className="px-1 py-0.2 rounded bg-amber-500 text-slate-950 text-[9px] font-black shrink-0">MOTM</span>
                                    )}
                                  </div>
                                  <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--fm-text-secondary)' }}>
                                    {hasPlayed ? (
                                      <span>
                                        {ps.minutesPlayed}&apos;
                                        {ps.goals > 0 ? ` · ${ps.goals}G` : ''}
                                        {ps.assists > 0 ? ` · ${ps.assists}A` : ''}
                                        {ps.ratingReason ? ` · ${tr(ps.ratingReason)}` : ''}
                                      </span>
                                    ) : (
                                      <span>{ps.ratingReason ? tr(ps.ratingReason) : tx('出場なし（ベンチ待機）', 'Unused Substitute', 'Sin minutos (Banquillo)')}</span>
                                    )}
                                  </div>
                                </div>
                                <div
                                  className="font-mono font-black text-sm tabular-nums shrink-0 px-2 py-0.5 rounded border"
                                  style={
                                    !hasPlayed
                                      ? { color: 'var(--fm-text-muted)', backgroundColor: 'var(--fm-surface)', borderColor: 'var(--fm-border)' }
                                      : ps.rating! >= 9.0
                                        ? { color: '#020617', backgroundColor: '#f59e0b', borderColor: '#d97706' }
                                        : ps.rating! >= 7.5
                                          ? { color: 'var(--fm-win)', backgroundColor: 'rgba(22, 163, 74, 0.14)', borderColor: 'rgba(22, 163, 74, 0.35)' }
                                          : ps.rating! >= 6.5
                                            ? { color: 'var(--fm-accent)', backgroundColor: 'rgba(37, 99, 235, 0.12)', borderColor: 'rgba(37, 99, 235, 0.3)' }
                                            : ps.rating! >= 5.5
                                              ? { color: 'var(--fm-text)', backgroundColor: 'var(--fm-surface)', borderColor: 'var(--fm-border)' }
                                              : { color: 'var(--fm-loss)', backgroundColor: 'rgba(220, 38, 38, 0.14)', borderColor: 'rgba(220, 38, 38, 0.35)' }
                                  }
                                >
                                  {ps.rating !== null ? ps.rating.toFixed(1) : '—'}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Optional explicit post-match opt-in to save in-match formation to club baseline */}
            {onUpdateTactics && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl border text-xs"
                style={{
                  backgroundColor: 'var(--fm-surface)',
                  borderColor: 'var(--fm-border)'
                }}
              >
                <span style={{ color: 'var(--fm-text-secondary)' }}>
                  {tx(
                    `試合中のフォーメーション（${tactics.formation}）はクラブの通常編成には自動上書きされていません。`,
                    `Match formation (${tr(tactics.formation)}) has NOT overwritten your permanent club tactics.`,
                    `La formación del partido (${tr(tactics.formation)}) no ha sobrescrito tu táctica habitual.`
                  )}
                </span>
                <button
                  type="button"
                  disabled={savedPostMatchFormation}
                  onClick={() => {
                    onUpdateTactics(cloneTacticsDeep(tactics));
                    setSavedPostMatchFormation(true);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    savedPostMatchFormation
                      ? 'bg-blue-950/45 text-emerald-300 border border-blue-500/40'
                      : 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-white/[0.10]'
                  }`}
                >
                  {savedPostMatchFormation
                    ? tx('✓ 通常編成へ保存済み', '✓ Saved to Permanent', '✓ Guardado en habitual')
                    : tx('この試合の形を通常編成に保存', 'Save Shape to Permanent Tactics', 'Guardar táctica en habitual')}
                </button>
              </div>
            )}

            {/* Bottom Proceed Button */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3">
              <button
                type="button"
                onClick={() => {
                  if (!hasCompletedMatchRef.current && completedFinalFixtureRef.current && completedUpdatedPlayersRef.current) {
                    hasCompletedMatchRef.current = true;
                    try {
                      onFinishMatch(completedFinalFixtureRef.current, completedUpdatedPlayersRef.current);
                    } catch (err) {
                      console.error('Failed to finalize on close:', err);
                    }
                  }
                  onClose();
                }}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                {tx('ホーム画面へ戻る', 'Return to Home', 'Volver al Inicio')}
              </button>

              <button
                type="button"
                onClick={() => onOpenPressConference(completedFinalFixtureRef.current || fixture)}
                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-xl shadow-blue-600/20 cursor-pointer"
              >
                <span>{t.proceedToPress}</span>
                <ArrowRight className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          </div>
        )}

        {/* UNIFIED IN-MATCH INCIDENT MODAL (Requirement 1: Injury & Red Card Immediate Pause) */}
        {activeIncidentNotice && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-[#121926] border-2 border-red-500/80 rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-2xl space-y-4 animate-in zoom-in-95">
              
              {/* Header */}
              <div className="flex items-center gap-3 border-b border-red-500/30 pb-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-lg shrink-0 ${
                  activeIncidentNotice.type === 'injury'
                    ? 'bg-red-500/20 border border-red-500/40 text-red-400'
                    : 'bg-rose-600/30 border border-rose-500 text-rose-300'
                }`}>
                  {activeIncidentNotice.type === 'injury' ? '🚑' : '🟥'}
                </div>
                <div>
                  <span className="text-xs font-bold text-red-400 uppercase tracking-wider block">
                    {activeIncidentNotice.type === 'injury' 
                      ? tx(`負傷発生による試合一時停止 (${activeIncidentNotice.minute}分)`, `Match Paused: Injury (${activeIncidentNotice.minute}')`, `Partido pausado por lesión (${activeIncidentNotice.minute}')`)
                      : tx(`退場処分による試合一時停止 (${activeIncidentNotice.minute}分)`, `Match Paused: Dismissal (${activeIncidentNotice.minute}')`, `Partido pausado por expulsión (${activeIncidentNotice.minute}')`)}
                  </span>
                  <h3 className="text-lg font-black text-white">
                    {localizePlayer(activeIncidentNotice.player.name)} ({activeIncidentNotice.clubName})
                  </h3>
                </div>
              </div>

              {/* Incident Details Card */}
              {activeIncidentNotice.type === 'injury' ? (
                <div className="p-3.5 rounded-2xl bg-red-950/40 border border-red-800/60 space-y-1.5">
                  <div className="text-sm font-bold text-red-300 flex items-center gap-2">
                    <span>❌</span>
                    <span>
                      {tx(
                        `${localizePlayer(activeIncidentNotice.player.name)} 選手はプレー続行不可能です`,
                        `${localizePlayer(activeIncidentNotice.player.name)} cannot continue playing`,
                        `${localizePlayer(activeIncidentNotice.player.name)} no puede continuar`
                      )}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300">
                    {tx('初期診断：', 'Initial Assessment: ', 'Diagnóstico inicial: ')}
                    <strong className="text-white">{localizeInjury(activeIncidentNotice.injuryDetails?.type || '')}</strong>
                    {tx(
                      `（全治約${activeIncidentNotice.injuryDetails?.recoveryDays}日・復帰予定日: ${activeIncidentNotice.injuryDetails?.returnDate}）`,
                      ` (~${activeIncidentNotice.injuryDetails?.recoveryDays} days out · Expected return: ${activeIncidentNotice.injuryDetails?.returnDate})`,
                      ` (~${activeIncidentNotice.injuryDetails?.recoveryDays} días de baja · Regreso: ${activeIncidentNotice.injuryDetails?.returnDate})`
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {tx(
                      `所属: ${activeIncidentNotice.clubName} ${activeIncidentNotice.isUserClub ? '（自クラブ）' : '（対戦相手）'} · 次節以降の公式戦も欠場となります。`,
                      `Club: ${activeIncidentNotice.clubName} ${activeIncidentNotice.isUserClub ? '(Your Club)' : '(Opponent)'} · Will miss upcoming official fixtures.`,
                      `Club: ${activeIncidentNotice.clubName} ${activeIncidentNotice.isUserClub ? '(Tu club)' : '(Rival)'} · Se perderá los próximos partidos.`
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-800/60 space-y-1.5">
                  <div className="text-sm font-bold text-rose-300 flex items-center gap-2">
                    <span>🟥</span>
                    <span>
                      {activeIncidentNotice.redCardDetails?.isSecondYellow
                        ? tx('イエローカード2枚目（警告退場処分）', 'Second Yellow Card (Sent Off)', 'Doble amarilla (Expulsado)')
                        : tx('一発レッドカード（即座退場処分）', 'Straight Red Card (Sent Off)', 'Tarjeta roja directa (Expulsado)')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300">
                    {tx('退場理由：', 'Reason: ', 'Motivo: ')}
                    <strong className="text-white">{tr(activeIncidentNotice.redCardDetails?.reason)}</strong>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {tx(
                      `${activeIncidentNotice.clubName}は残り時間を10名で戦うことになります。次節も出場停止処分となります。`,
                      `${activeIncidentNotice.clubName} will play with 10 men for the remainder of the match and face a suspension next fixture.`,
                      `${activeIncidentNotice.clubName} jugará con 10 el resto del partido y será sancionado para el próximo encuentro.`
                    )}
                  </div>
                </div>
              )}

              {/* Substitution selection if user club injury */}
              {activeIncidentNotice.type === 'injury' && activeIncidentNotice.isUserClub && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200">
                      {tx(
                        `交代選手を選択してください (ベンチメンバー / 残り交代枠: ${5 - subCount})`,
                        `Select a replacement (Bench · Subs remaining: ${5 - subCount})`,
                        `Elige sustituto (Banquillo · Cambios restantes: ${5 - subCount})`
                      )}
                    </span>
                    <span className="text-slate-400 font-mono">
                      {tx(`${userBench.length}名 待機中`, `${userBench.length} available`, `${userBench.length} disponibles`)}
                    </span>
                  </div>

                  {subCount < 5 && userBench.length > 0 ? (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      {userBench.map(p => {
                        const isSelected = injurySubChoiceId === p.id;
                        const isInj = p.injury?.isInjured || p.injuryStatus === 'INJURED';
                        return (
                          <button
                            key={p.id}
                            type="button"
                            disabled={isInj}
                            onClick={() => setInjurySubChoiceId(p.id)}
                            className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-blue-950/45 border-emerald-500 ring-2 ring-blue-500/40'
                                : isInj
                                ? 'opacity-40 bg-[#0b0f17] border-slate-900 cursor-not-allowed'
                                : 'bg-[#0e1420]/85 border-white/[0.08] hover:border-white/[0.10]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5">
                                <span className="w-5 text-slate-500 font-mono text-[11px]">#{p.shirtNumber}</span>
                                <span className="w-8 font-bold text-blue-400 font-mono text-xs">{p.position}</span>
                                <div>
                                  <div className="text-xs font-bold text-white">{localizePlayer(p.name)}</div>
                                  <div className="text-[10px] text-slate-400">
                                    {tx(`${p.age}歳`, `${p.age} yrs`, `${p.age} años`)} · {localizeStyle(p.playstyle)}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-mono font-bold text-emerald-400">OVR {p.ovr}</span>
                                <span className="text-[10px] text-slate-400">
                                  {tx('疲労', 'Fatigue', 'Fatiga')} {p.fatigue}%
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08] text-xs text-amber-300">
                      {tx(
                        '交代枠上限(5枠)に達しているかベンチが不在のため、残り時間を10名で戦います。',
                        'No substitutions remaining or no available bench players — continuing with 10 men.',
                        'Sin cambios disponibles o sin suplentes — el equipo continuará con 10 jugadores.'
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Opponent injury notice */}
              {activeIncidentNotice.type === 'injury' && !activeIncidentNotice.isUserClub && (
                <div className="p-3 rounded-xl bg-[#0b0f17] border border-white/[0.08] text-xs text-slate-300">
                  {tx(
                    '相手チームのメディカルスタッフがピッチへ入り、負傷選手を搬送しました。相手ベンチは交代カードを切って試合を再開します。',
                    'Opponent medical staff escorted the injured player off the pitch. Their bench prepares a substitution.',
                    'Los servicios médicos del rival retiran al lesionado y preparan un cambio para reanudar.'
                  )}
                </div>
              )}

              {/* Action button */}
              <div className="pt-2 flex justify-end">
                {activeIncidentNotice.type === 'injury' && activeIncidentNotice.isUserClub ? (
                  <button
                    type="button"
                    onClick={() => handleConfirmIncident(true)}
                    disabled={subCount < 5 && userBench.length > 0 && !injurySubChoiceId}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 active:scale-[0.98] text-white font-bold text-xs sm:text-sm cursor-pointer shadow-lg shadow-red-600/30 transition-all"
                  >
                    {subCount < 5 && userBench.length > 0
                      ? (injurySubChoiceId ? tx('交代を実行して試合再開', 'Confirm Sub & Resume', 'Confirmar cambio y reanudar') : tx('交代選手を選択してください', 'Select a Substitute', 'Selecciona un sustituto'))
                      : tx('10人で試合を再開する', 'Resume with 10 Men', 'Reanudar con 10 jugadores')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleConfirmIncident(true)}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-extrabold text-xs sm:text-sm cursor-pointer shadow-lg shadow-blue-600/20 transition-all"
                  >
                    {tx('内容を確認して試合を再開する', 'Acknowledge & Resume Match', 'Confirmar y reanudar partido')}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PK SHOOTOUT ARENA (Requirement 1: 5 kicks + sudden death) */}
        {matchPhase === 'penalty_shootout' && (
          <div className="bg-[#121926] border-2 border-rose-500/80 rounded-2xl p-5 sm:p-7 shadow-2xl space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">⚽</span>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white">
                    {tx('PK戦 (PENALTY SHOOTOUT)', 'PENALTY SHOOTOUT', 'TANDA DE PENALTIS')}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {tx(
                      '延長戦終了時同点のためPK戦にて勝者を決定します (5本＋サドンデス)',
                      'Level after extra time — winner decided by penalty shootout (Best of 5 + Sudden Death)',
                      'Empate tras prórroga — se decide por penaltis (5 lanzamientos + muerte súbita)'
                    )}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-2xl sm:text-3xl font-black font-mono text-emerald-400">
                  {pkState.homeScore} - {pkState.awayScore}
                </span>
              </div>
            </div>

            {/* Scoreboard of kicks */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Home Team Kicks */}
              <div className="p-3.5 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span>{homeClub?.name}</span>
                  <span className="font-mono text-emerald-400">
                    {pkState.homeScore} {tx('成功', 'Scored', 'Anotados')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {pkState.homeKicks.map((res, i) => (
                    <div
                      key={i}
                      className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs border ${
                        res === true
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                          : res === false
                          ? 'bg-rose-500/20 border-rose-500 text-rose-400'
                          : 'bg-[#121926] border-white/[0.08] text-slate-600'
                      }`}
                    >
                      {res === true ? '◯' : res === false ? '✕' : (i + 1)}
                    </div>
                  ))}
                </div>
              </div>

              {/* Away Team Kicks */}
              <div className="p-3.5 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span>{awayClub?.name}</span>
                  <span className="font-mono text-emerald-400">
                    {pkState.awayScore} {tx('成功', 'Scored', 'Anotados')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {pkState.awayKicks.map((res, i) => (
                    <div
                      key={i}
                      className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs border ${
                        res === true
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                          : res === false
                          ? 'bg-rose-500/20 border-rose-500 text-rose-400'
                          : 'bg-[#121926] border-white/[0.08] text-slate-600'
                      }`}
                    >
                      {res === true ? '◯' : res === false ? '✕' : (i + 1)}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Shootout Control Actions */}
            <div className="flex items-center justify-between gap-2 pt-2 flex-wrap">
              <span className="text-xs text-slate-400 font-mono">
                {pkState.homeKicks.length > 5
                  ? tx('【サドンデス方式】決着がつくまで1本ずつ進行中', 'SUDDEN DEATH IN PROGRESS', 'MUERTE SÚBITA EN CURSO')
                  : tx(
                      `第${Math.min(5, Math.floor(pkState.stepIndex / 2) + 1)}巡目`,
                      `Round ${Math.min(5, Math.floor(pkState.stepIndex / 2) + 1)}`,
                      `Ronda ${Math.min(5, Math.floor(pkState.stepIndex / 2) + 1)}`
                    )}
              </span>

              <button
                type="button"
                onClick={handleInstantPkShootout}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm cursor-pointer shadow-lg shadow-blue-600/20 flex items-center gap-2 transition-transform active:scale-95"
              >
                <span>{tx('PK戦の勝敗を決着させる', 'Simulate Penalty Shootout', 'Resolver tanda de penaltis')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Halftime pauses inline cleanly inside the match workspace above */}

        {/* PAUSE POINT ①: 90 MIN FULLTIME MODAL */}
        {!showResumeInterstitial && showFulltimeModal && matchPhase === 'fulltime_pause' && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-[#121926] border-2 border-amber-500/80 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 animate-in zoom-in-95">
              <div className="flex items-center gap-3 border-b border-amber-500/30 pb-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-lg text-amber-400 shrink-0">
                  ⏱️
                </div>
                <div>
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block">
                    {tx('試合一時停止 (PAUSE POINT 1)', 'EXTRA TIME PAUSE', 'PAUSA ANTES DE LA PRÓRROGA')}
                  </span>
                  <h3 className="text-lg font-black text-white">
                    {tx('後半終了 (90分) - 延長戦突入', 'Full Time (90\') — Heading to Extra Time', 'Final de los 90\' — Vamos a la Prórroga')}
                  </h3>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#0e1420]/85 border border-white/[0.08] text-center space-y-2">
                <div className="text-xs text-slate-400">{tx('90分スコア', 'Score After 90\'', 'Marcador tras 90\'')}</div>
                <div className="text-3xl font-black font-mono text-white">
                  {homeClub?.shortName} {currentScore[0]} - {currentScore[1]} {awayClub?.shortName}
                </div>
                <p className="text-xs text-amber-300">
                  {tx(
                    '※本大会のレギュレーションにより、同点のため前後半各15分の延長戦を実施します。',
                    'Per competition rules, two 15-minute extra time halves will be played.',
                    'Según el reglamento, se disputará una prórroga de dos partes de 15 minutos.'
                  )}
                </p>
                <div className="text-[11px] text-slate-400">
                  {tx(
                    `交代枠残り: ${5 - subCount}名 / 一時停止中に戦術変更や選手交代が可能です。`,
                    `Remaining subs: ${5 - subCount} · Adjust tactics or substitute players before extra time.`,
                    `Cambios restantes: ${5 - subCount} · Ajusta tácticas o realiza cambios antes de la prórroga.`
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setShowFulltimeModal(false);
                    setActiveTab('subs');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                >
                  {tx('戦術・交代を確認する', 'Tactics & Subs', 'Táctica y cambios')}
                </button>
                <button
                  type="button"
                  onClick={handleStartExtraFirstHalf}
                  className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer shadow-lg shadow-amber-500/20 transition-all"
                >
                  {tx('延長戦を開始する (延長前半へ)', 'Start Extra Time (ET 1st Half)', 'Iniciar Prórroga (1.ª Parte)')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PAUSE POINT ②: 105 MIN EXTRA TIME HALFTIME MODAL */}
        {!showResumeInterstitial && showEtHalftimeModal && matchPhase === 'et_halftime' && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-[#121926] border-2 border-amber-500/80 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 animate-in zoom-in-95">
              <div className="flex items-center gap-3 border-b border-amber-500/30 pb-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-lg text-amber-400 shrink-0">
                  ⏱️
                </div>
                <div>
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block">
                    {tx('試合一時停止 (PAUSE POINT 2)', 'EXTRA TIME HALF-TIME', 'DESCANSO DE LA PRÓRROGA')}
                  </span>
                  <h3 className="text-lg font-black text-white">
                    {tx('延長前半終了 (105分)', 'ET Half Time (105\')', 'Descanso de Prórroga (105\')')}
                  </h3>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#0e1420]/85 border border-white/[0.08] text-center space-y-2">
                <div className="text-xs text-slate-400">{tx('105分時点スコア', 'Score at 105\'', 'Marcador al 105\'')}</div>
                <div className="text-3xl font-black font-mono text-white">
                  {homeClub?.shortName} {currentScore[0]} - {currentScore[1]} {awayClub?.shortName}
                </div>
                <p className="text-xs text-slate-300">
                  {tx(
                    '選手の疲労蓄積が進んでいます。残り15分の延長後半に向けて指示を出してください。',
                    'Player fatigue is high. Give final instructions for the remaining 15 minutes of extra time.',
                    'El cansancio es elevado. Da las últimas instrucciones para los últimos 15 minutos.'
                  )}
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setShowEtHalftimeModal(false);
                    setActiveTab('subs');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                >
                  {tx('交代・戦術を修正', 'Tactics & Subs', 'Táctica y cambios')}
                </button>
                <button
                  type="button"
                  onClick={handleStartExtraSecondHalf}
                  className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer shadow-lg shadow-amber-500/20 transition-all"
                >
                  {tx('延長後半を開始する (106-120分)', 'Start ET 2nd Half (106\'-120\')', 'Iniciar 2.ª Parte Prórroga (106\'-120\')')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PAUSE POINT ③: 120 MIN PRE-PK CONFIRMATION MODAL */}
        {!showResumeInterstitial && showEtFulltimeModal && matchPhase === 'et_fulltime' && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-[#121926] border-2 border-rose-500/80 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 animate-in zoom-in-95">
              <div className="flex items-center gap-3 border-b border-rose-500/30 pb-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-lg text-rose-400 shrink-0">
                  🎯
                </div>
                <div>
                  <span className="text-xs font-bold text-rose-400 uppercase tracking-wider block">
                    {tx('試合一時停止 (PAUSE POINT 3)', 'END OF EXTRA TIME', 'FIN DE LA PRÓRROGA')}
                  </span>
                  <h3 className="text-lg font-black text-white">
                    {tx('延長後半終了 (120分) - PK戦突入確認', 'End of Extra Time (120\') — Penalties Next', 'Final de Prórroga (120\') — Penaltis')}
                  </h3>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#0e1420]/85 border border-white/[0.08] text-center space-y-2">
                <div className="text-xs text-slate-400">{tx('120分最終スコア', 'Score After 120\'', 'Marcador tras 120\'')}</div>
                <div className="text-3xl font-black font-mono text-white">
                  {homeClub?.shortName} {currentScore[0]} - {currentScore[1]} {awayClub?.shortName}
                </div>
                <p className="text-xs text-rose-300 font-bold">
                  {tx(
                    '【PK戦突入】120分の激闘を終えて決着がつかず、勝敗はPK戦（ペナルティシュートアウト）に委ねられます。',
                    'Still level after 120 minutes — this tie will be decided by a penalty shootout.',
                    'Empate tras 120 minutos: la eliminatoria se decidirá en la tanda de penaltis.'
                  )}
                </p>
                <div className="text-[11px] text-slate-400">
                  {tx(
                    '※PK戦の得点は通常試合スコアや個人得点、得失点差には加算されず、別枠で記録されます。',
                    'Note: Shootout goals are recorded separately and do not count toward match score or goal difference.',
                    'Nota: Los goles de penaltis se registran aparte y no suman al marcador ni a la diferencia de goles.'
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleStartPenaltyShootout}
                  className="w-full sm:w-auto px-8 py-3 rounded-xl bg-rose-500 hover:bg-rose-400 active:scale-95 text-white font-black text-sm cursor-pointer shadow-lg shadow-rose-500/30 transition-all flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4" />
                  <span>{tx('PK戦を開始する', 'Proceed to Penalty Shootout', 'Ir a la Tanda de Penaltis')}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CHAMPIONSHIP VICTORY CELEBRATION MODAL */}
        {showChampionshipCelebration && (
          <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-amber-950/30 border-2 border-amber-400 rounded-2xl max-w-xl w-full p-6 sm:p-8 shadow-2xl text-center space-y-5 animate-in zoom-in-95 duration-300">
              <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center mx-auto text-amber-300 shadow-xl shadow-amber-500/30 animate-bounce">
                <Trophy className="w-10 h-10" />
              </div>

              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold uppercase tracking-widest">
                  <Sparkles className="w-3.5 h-3.5" />
                  {tx('CHAMPIONS · 大会制覇', 'CHAMPIONS', '¡CAMPEONES!')}
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white font-display">
                  {effectiveUserClubId && state.clubs[effectiveUserClubId]?.name
                    ? state.clubs[effectiveUserClubId]?.name
                    : isUserHome
                      ? homeClub?.name
                      : awayClub?.name} {tx('優勝決定！', 'ARE CHAMPIONS!', '¡CAMPEÓN!')}
                </h2>
                <div className="text-sm font-bold text-amber-400">
                  {localizeComp(fixture.competitionName || fixture.competition)} {tx('制覇', 'Winners', 'Campeones')}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#0e1420]/85 border border-amber-500/30 space-y-2">
                <div className="text-xs text-slate-400">{tx('決勝戦結果', 'Final Result', 'Resultado de la Final')}</div>
                <div className="text-2xl font-black font-mono text-white">
                  {homeClub?.name} {currentScore[0]} - {currentScore[1]} {awayClub?.name}
                  {completedFinalFixtureRef.current?.penaltyShootout && (
                    <span className="text-amber-400 text-base ml-2">
                      (PK {completedFinalFixtureRef.current.penaltyShootout.homeScore} - {completedFinalFixtureRef.current.penaltyShootout.awayScore})
                    </span>
                  )}
                </div>

                {/* Season titles count */}
                <div className="pt-2 border-t border-white/[0.08] text-xs text-emerald-400 font-bold">
                  🏆 {isNationalMatch
                    ? tx('代表チーム主要大会タイトル獲得！歴史的快挙を達成しました！', 'Major international trophy secured! A historic triumph!', '¡Título internacional conquistado! ¡Un triunfo histórico!')
                    : tx(
                        `今シーズン獲得タイトル: ${(effectiveUserClubId && state.clubTitlesHistory?.[effectiveUserClubId]?.length || 0) >= 3 ? '3冠（トレブル）の歴史的偉業達成！' : (effectiveUserClubId && state.clubTitlesHistory?.[effectiveUserClubId]?.length || 0) === 2 ? '今季2冠達成！' : '今季タイトル獲得！'}`,
                        `Season Silverware: ${(effectiveUserClubId && state.clubTitlesHistory?.[effectiveUserClubId]?.length || 0) >= 3 ? 'Historic Treble Achieved!' : (effectiveUserClubId && state.clubTitlesHistory?.[effectiveUserClubId]?.length || 0) === 2 ? 'Season Double Achieved!' : 'Trophy Secured!'}`,
                        `Títulos de la temporada: ${(effectiveUserClubId && state.clubTitlesHistory?.[effectiveUserClubId]?.length || 0) >= 3 ? '¡Triplete Histórico!' : (effectiveUserClubId && state.clubTitlesHistory?.[effectiveUserClubId]?.length || 0) === 2 ? '¡Doblete!' : '¡Trofeo Conquistado!'}`
                      )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowChampionshipCelebration(false);
                    onOpenPressConference(fixture);
                  }}
                  className="w-full sm:w-auto px-7 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/20 cursor-pointer transition-all flex items-center justify-center gap-2"
                >
                  <span>{tx('優勝記者会見へ進む', 'Champions Press Conference', 'Ir a Rueda de Prensa de Campeones')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowChampionshipCelebration(false);
                    onClose();
                  }}
                  className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs sm:text-sm cursor-pointer"
                >
                  {tx('閉じる (ダッシュボードへ)', 'Close (Dashboard)', 'Cerrar (Panel)')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* RUNNER-UP MODAL */}
        {showRunnerUpModal && (
          <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-[#121926] border-2 border-white/[0.10] rounded-2xl max-w-lg w-full p-6 text-center space-y-4 animate-in zoom-in-95">
              <div className="w-16 h-16 rounded-full bg-slate-800 border-2 border-slate-600 flex items-center justify-center mx-auto text-slate-300">
                🥈
              </div>
              <h3 className="text-xl font-bold text-white">
                {tx('準優勝 (Runner-up)', 'Runners-Up', 'Subcampeones')}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {tx(
                  '惜しくも決勝で敗れ、タイトル獲得には届きませんでしたが、大会準優勝という素晴らしい足跡を残しました。',
                  'We fell just short in the final, but reaching the showpiece as runners-up remains a proud achievement.',
                  'Caímos en la final por muy poco, pero alcanzar el subcampeonato sigue siendo un gran logro.'
                )}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowRunnerUpModal(false);
                    onClose();
                  }}
                  className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                >
                  {t.close}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MANUAL PRE-MATCH PLAYER REPLACEMENT MODAL (Requirement 1, 2, 3) */}
        {manualReplaceTarget && (
          <PlayerReplacementModal
            isOpen={true}
            oldPlayer={manualReplaceTarget}
            state={state}
            tactics={tactics}
            fixtureCompetition={fixture.competition}
            unavailablePlayerIds={calledUpNationalIdsSet}
            isNationalMatch={isNationalMatch}
            eligiblePoolIds={isNationalMatch ? userNationCalledUpIds : undefined}
            playersRegistry={simPlayers}
            effectiveClubId={effectiveUserClubId}
            onCompleteReplacement={(newTactics, updatedPlayers) => {
              // Pre-match replacement modifies match squad (B) ONLY; permanent A remains untouched.
              syncUserAndLiveTactics(newTactics, true);
              setSavedPreMatchFormation(false);
              
              // Re-check eligibility
              const newCheck = finalMatchEligibilityCheck(
                newTactics.lineup.starters.map(s => s.playerId),
                newTactics.lineup.bench,
                effectiveUserClubId,
                updatedPlayers,
                state.currentDate,
                fixture.competition,
                eligibilityOptions
              );
              setEligibilityResult(newCheck.isEligible ? null : newCheck);
              setManualReplaceTarget(null);

              // Re-initialize simulatedResult with new valid lineup
              if (homeClub && awayClub) {
                const newRes = simulateFullMatch(
                  fixture,
                  homeClub,
                  awayClub,
                  isUserHome ? newTactics : homeLiveTacticsRef.current,
                  !isUserHome ? newTactics : awayLiveTacticsRef.current,
                  updatedPlayers,
                  undefined,
                  {
                    skipAutoSubsForClubId: getSkipAutoSubsClubId(),
                    initialHomeStarterIds: initialHomeStarterIdsRef.current,
                    initialAwayStarterIds: initialAwayStarterIdsRef.current,
                    fatigueRateMultiplier
                  }
                );
                simulatedResultRef.current = newRes;
                setSimulatedResult(newRes);
              }
            }}
            onClose={() => setManualReplaceTarget(null)}
          />
        )}

      </div>
    </div>
  );
};
