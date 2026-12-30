import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import {
  GameWorldState,
  ManagerProfile,
  MatchFixture,
  Player,
  TeamTactics,
  NewsItem,
  YouthProspect,
  TransferInterviewRequest,
  MatchViewingMode
} from './types/game';
import {
  getInitialClubOffers,
  saveGameState,
  clearGameState,
  loadGameFromStorage,
  saveGameToStorage,
  clearAllGameStorage,
  saveActiveLiveMatchSync,
  loadActiveLiveMatchSync,
  markLiveMatchClearedSync,
  isLiveMatchClearedSync
} from './engine/gameState';
import {
  readLiveMatchSnapshotFromIDB,
  writeLiveMatchSnapshotToIDB
} from './engine/storageEngine';
import { recordMatchDiagnostic } from './engine/matchDiagnostics';
import {
  advanceOneDay,
  FastForwardTargetType,
  FastForwardLogItem,
  createFastForwardSession,
  stepFastForwardSession,
  buildFastForwardSummaryResult,
  applyMatchResultToWorld,
  simulatePendingAIFixturesForDate,
  advanceDeadlineHours,
  calculateAge,
  applyContractRenewal
} from './engine/dateEngine';
import { recordUserSquadEvent } from './engine/squadLedger';
import {
  applyDiminishingTrustDelta,
  applyRollingMonthlyBoardDelta,
  calculateAppointmentInitialConfidence,
  getBoardConfidenceStage,
  getSeasonKeyFromDate,
  recordClubDismissalForSeason
} from './engine/boardConfidenceEngine';
import {
  assignAvailableShirtNumber,
  computeBirthDateForAge,
  computeYouthPromotionEconomics
} from './data/youthGenerator';
import { exerciseLoanBuyOption, terminatePlayerContract } from './engine/transferEngine';
import { updatePlayerShirtNumber } from './engine/dataValidator';
import { initializePlayerSkills } from './engine/skillEngine';
import { recalculateDynamicMarketValue, syncPlayerGkAttributes } from './engine/valuationEngine';
import { calculateRealisticPlayerWage, computeClubExactWageSpend } from './engine/wageEngine';
import { calculatePlayerPositionProficiency } from './data/playerPositionsHelper';
import { normalizeCompatiblePlaystyle } from './data/realPlayersDatabase';
import {
  DayTransitionOverlay,
  DayTransitionSummary,
  getSavedDayTransitionEnabled
} from './components/DayTransitionOverlay';
import {
  generatePreSeasonInvitations,
  initializePreSeasonTournament,
  createPreSeasonScheduleNews
} from './engine/preSeasonEngine';
import { HeaderNav } from './components/HeaderNav';
import { BottomTabBar, MainTab } from './components/BottomTabBar';
import { SidebarNav } from './components/SidebarNav';
import { TitleScreen } from './components/TitleScreen';
import { InaugurationPressModal, InaugurationConfirmPayload } from './components/InaugurationPressModal';
import { HomeDashboardTab } from './components/tabs/HomeDashboardTab';
import { FastForwardProgressModal } from './components/FastForwardProgressModal';
import { TutorialOverlay, TUTORIAL_STORAGE_KEY } from './components/TutorialOverlay';
import type { CompletedInterviewRecord } from './components/tabs/PressConferenceModal';
import { updateNationalTeamTactics } from './engine/nationalTeamEngine';
import { resolveUnexpectedEvent } from './engine/unexpectedEventsEngine';
import { cleanupOldClubNotificationsForClubChange, recordMatchSmartphoneUpdate, getUnreadSmartphoneCount } from './engine/smartphoneEngine';
import { upsertTransferRumorAndPost } from './engine/socialRumorEngine';
import { useI18n } from './i18n/LanguageContext';
import { localizeDynamicText } from './i18n/dynamicTranslator';
import { syncPlayerLeagueDisplayRegistry } from './i18n/playerNameLocalizer';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ThemeSwitcher } from './components/common/ThemeSwitcher';
import { Bell, Database, X } from 'lucide-react';

const ManagerCreationModal = lazy(() => import('./components/ManagerCreationModal').then(m => ({ default: m.ManagerCreationModal })));
const ClubOfferModal = lazy(() => import('./components/ClubOfferModal').then(m => ({ default: m.ClubOfferModal })));
const ResetConfirmationModal = lazy(() => import('./components/ResetConfirmationModal').then(m => ({ default: m.ResetConfirmationModal })));
const TacticsSquadTab = lazy(() => import('./components/tabs/TacticsSquadTab').then(m => ({ default: m.TacticsSquadTab })));
const TransferMarketTab = lazy(() => import('./components/tabs/TransferMarketTab').then(m => ({ default: m.TransferMarketTab })));
const ScoutTab = lazy(() => import('./components/tabs/ScoutTab').then(m => ({ default: m.ScoutTab })));
const CompetitionsTab = lazy(() => import('./components/tabs/CompetitionsTab').then(m => ({ default: m.CompetitionsTab })));
const NationalTeamTab = lazy(() => import('./components/tabs/NationalTeamTab').then(m => ({ default: m.NationalTeamTab })));
const ManagerCareerTab = lazy(() => import('./components/tabs/ManagerCareerTab').then(m => ({ default: m.ManagerCareerTab })));
const MatchSimulationView = lazy(() => import('./components/tabs/MatchSimulationView').then(m => ({ default: m.MatchSimulationView })));
const PressConferenceModal = lazy(() => import('./components/tabs/PressConferenceModal').then(m => ({ default: m.PressConferenceModal })));
const PlayerDetailModal = lazy(() => import('./components/PlayerDetailModal').then(m => ({ default: m.PlayerDetailModal })));
const SackedDismissalModal = lazy(() => import('./components/SackedDismissalModal').then(m => ({ default: m.SackedDismissalModal })));
const UnexpectedEventModal = lazy(() => import('./components/UnexpectedEventModal').then(m => ({ default: m.UnexpectedEventModal })));
const BallonDorCeremonyModal = lazy(() => import('./components/common/BallonDorCeremonyModal').then(m => ({ default: m.BallonDorCeremonyModal })));
const CalendarScheduleModal = lazy(() => import('./components/common/CalendarScheduleModal').then(m => ({ default: m.CalendarScheduleModal })));
const SmartphoneModal = lazy(() => import('./components/SmartphoneModal').then(m => ({ default: m.SmartphoneModal })));
const TeamHubModal = lazy(() => import('./components/TeamHubModal').then(m => ({ default: m.TeamHubModal })));
const TransferInterviewModal = lazy(() => import('./components/tabs/TransferInterviewModal').then(m => ({ default: m.TransferInterviewModal })));
const SeasonSummaryModal = lazy(() => import('./components/SeasonSummaryModal').then(m => ({ default: m.SeasonSummaryModal })));
const ContractRenewalModal = lazy(() => import('./components/ContractRenewalModal').then(m => ({ default: m.ContractRenewalModal })));
const ClubSquadModal = lazy(() => import('./components/ClubSquadModal').then(m => ({ default: m.ClubSquadModal })));

const STOP_IMPORTANT_MATCH_KEY = 'fm_stop_important_match';

export default function App() {
  const { language, setLanguage, tx } = useI18n();
  const [gameState, setGameState] = useState<GameWorldState | null>(null);
  syncPlayerLeagueDisplayRegistry(
    gameState?.players,
    gameState?.clubs,
    gameState ? `${gameState.currentDate}|${gameState.transferHistory?.length || 0}` : ''
  );
  const [appPhase, setAppPhase] = useState<'title' | 'create_manager' | 'select_club' | 'inauguration' | 'playing'>('title');
  const [pendingInaugurationClubId, setPendingInaugurationClubId] = useState<string | null>(null);
  const [showTitleSettings, setShowTitleSettings] = useState<boolean>(false);
  const [isStorageReady, setIsStorageReady] = useState<boolean>(false);
  const [isWorldBuilding, setIsWorldBuilding] = useState<boolean>(false);
  const [storageToast, setStorageToast] = useState<{ message: string; type: 'info' | 'success' | 'warn' } | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [clubSubSection, setClubSubSection] = useState<'academy_training' | 'career_trophies' | 'finance_board' | 'settings'>('academy_training');
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [showCalendar, setShowCalendar] = useState<boolean>(false);
  const [showTutorial, setShowTutorial] = useState<boolean>(false);
  const [stopBeforeImportantMatch, setStopBeforeImportantMatch] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage?.getItem(STOP_IMPORTANT_MATCH_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [ffProgress, setFfProgress] = useState<{
    isOpen: boolean;
    currentDate: string;
    targetDate?: string;
    targetType: FastForwardTargetType;
    daysProcessed: number;
    estimatedTotalDays: number;
    logs: FastForwardLogItem[];
    isStopping: boolean;
  } | null>(null);
  const finishingMatchIdRef = useRef<string | null>(null);
  const stopFastForwardRef = useRef<boolean>(false);
  const ffTimerRef = useRef<number | null>(null);
  const hasCheckedTutorialRef = useRef<boolean>(false);

  // Modal overlays
  const [activeMatchFixture, setActiveMatchFixture] = useState<MatchFixture | null>(null);
  const [activePressFixture, setActivePressFixture] = useState<MatchFixture | null>(null);
  const [inspectingPlayer, setInspectingPlayer] = useState<Player | null>(null);
  const [dayAlertQueue, setDayAlertQueue] = useState<string[]>([]);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState<boolean>(false);
  const [showSmartphone, setShowSmartphone] = useState<boolean>(false);
  const [showTeamHub, setShowTeamHub] = useState<boolean>(false);
  const [showContractRenewalModal, setShowContractRenewalModal] = useState<boolean>(false);
  const [inspectingClubId, setInspectingClubId] = useState<string | null>(null);
  const [activeTransferInterview, setActiveTransferInterview] = useState<TransferInterviewRequest | null>(null);
  const [dayTransitionSummary, setDayTransitionSummary] = useState<DayTransitionSummary | null>(null);

  const enqueueDayAlert = (msg: string | null | undefined) => {
    if (!msg) return;
    setDayAlertQueue(prev => (prev[prev.length - 1] === msg ? prev : [...prev, msg]));
  };
  const dismissActiveDayAlert = () => {
    setDayAlertQueue(prev => prev.slice(1));
  };

  const activeAutoDialog:
    | 'season_summary'
    | 'ballon_dor'
    | 'press_conference'
    | 'unexpected_event'
    | 'transfer_interview'
    | 'day_alert'
    | null = (() => {
    if (!gameState || activeMatchFixture || ffProgress?.isOpen || showResetConfirmModal) return null;
    if (
      gameState.pendingSeasonSummarySeasonId &&
      gameState.seasonSummaries?.[gameState.pendingSeasonSummarySeasonId]
    ) {
      return 'season_summary';
    }
    if (gameState.activeBallonDorCeremony) return 'ballon_dor';
    if (activePressFixture) return 'press_conference';
    if (gameState.activeUnexpectedEvent && !gameState.activeUnexpectedEvent.resolvedChoiceId) {
      return 'unexpected_event';
    }
    if (activeTransferInterview) return 'transfer_interview';
    if (dayAlertQueue.length > 0) return 'day_alert';
    return null;
  })();

  const findPendingLiveResumeFixture = (curState: GameWorldState): MatchFixture | null => {
    const syncLive = loadActiveLiveMatchSync();
    const cand = curState.activeLiveMatch || syncLive;
    if (
      !cand ||
      !cand.fixtureId ||
      (cand.matchPhase as string) === 'pre' ||
      (cand.matchPhase as string) === 'finished' ||
      (curState.processedMatchIds || []).includes(cand.fixtureId) ||
      isLiveMatchClearedSync(cand.fixtureId, cand.savedAt)
    ) {
      return null;
    }
    const worldFix =
      curState.fixtures.find(f => f.id === cand.fixtureId) ||
      (curState.nationalFixtures || []).find(f => f.id === cand.fixtureId);
    if (worldFix?.status === 'finished') return null;
    return worldFix || cand.fixture;
  };

  const handleToggleStopBeforeImportantMatch = (next: boolean) => {
    setStopBeforeImportantMatch(next);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STOP_IMPORTANT_MATCH_KEY, next ? '1' : '0');
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  useEffect(() => {
    if (activeAutoDialog !== 'day_alert') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissActiveDayAlert();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeAutoDialog]);

  useEffect(() => {
    return () => {
      if (ffTimerRef.current !== null) {
        window.clearTimeout(ffTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isStorageReady || !gameState || hasCheckedTutorialRef.current) return;
    if (!gameState.userClubId && gameState.nationalManager?.status !== 'active') return;
    hasCheckedTutorialRef.current = true;
    if (gameState.tutorialCompleted !== true) {
      setShowTutorial(true);
    }
  }, [isStorageReady, gameState]);

  const markTutorialDone = () => {
    setShowTutorial(false);
    setGameState(prev => {
      if (!prev || prev.tutorialCompleted === true) return prev;
      const updated: GameWorldState = { ...prev, tutorialCompleted: true };
      saveGameState(updated);
      return updated;
    });
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
      }
    } catch {
      // Ignore storage write errors
    }
  };

  // Initialize or load existing career safely from authoritative IndexedDB
  useEffect(() => {
    let isMounted = true;
    async function initCareerStorage() {
      try {
        const res = await loadGameFromStorage();
        if (!isMounted) return;
        if (res.state) {
          let loadedState = res.state;
          const syncLive = loadActiveLiveMatchSync();
          const idbLive = await readLiveMatchSnapshotFromIDB().catch(() => null);
          const stateLive = loadedState.activeLiveMatch || null;

          const candidates = [stateLive, idbLive, syncLive].filter(
            (s): s is NonNullable<typeof s> => Boolean(s && s.fixtureId && s.matchPhase && (s.matchPhase as string) !== 'pre' && (s.matchPhase as string) !== 'finished')
          );
          let recoveredLive = candidates[0] || null;
          for (const cand of candidates.slice(1)) {
            if (!recoveredLive) {
              recoveredLive = cand;
              continue;
            }
            const candMin = cand.minute ?? 0;
            const recMin = recoveredLive.minute ?? 0;
            if (candMin > recMin || (candMin === recMin && (cand.savedAt || '') > (recoveredLive.savedAt || ''))) {
              recoveredLive = cand;
            }
          }

          if (recoveredLive && recoveredLive.fixtureId) {
            const alreadyProcessed = (loadedState.processedMatchIds || []).includes(recoveredLive.fixtureId);
            const clearedSync = isLiveMatchClearedSync(recoveredLive.fixtureId, recoveredLive.savedAt);
            const liveFixInWorld =
              loadedState.fixtures.find(f => f.id === recoveredLive!.fixtureId) ||
              (loadedState.nationalFixtures || []).find(f => f.id === recoveredLive!.fixtureId);
            const isFinishedInWorld = liveFixInWorld?.status === 'finished';

            if (!alreadyProcessed && !isFinishedInWorld && !clearedSync) {
              loadedState = { ...loadedState, activeLiveMatch: recoveredLive };
              setActiveMatchFixture(liveFixInWorld || recoveredLive.fixture);
              setAppPhase('playing');
            } else {
              saveActiveLiveMatchSync(null);
              void writeLiveMatchSnapshotToIDB(null);
              loadedState = { ...loadedState, activeLiveMatch: null };
              saveGameToStorage(loadedState).catch(() => {});
            }
          }

          setGameState(loadedState);
          if (loadedState.settings?.language) {
            setLanguage(loadedState.settings.language);
          }
          const savedLang = loadedState.settings?.language || language;
          const pick = (ja: string, en: string, es: string) => savedLang === 'en' ? en : savedLang === 'es' ? es : ja;
          if (res.source.includes('backup')) {
            setStorageToast({
              message: pick(
                'セーブデータ整合性保護のため、バックアップ世代から安全に復元しました。',
                'Safely restored your career save from a protected backup snapshot.',
                'Partida restaurada de forma segura desde una copia de respaldo.'
              ),
              type: 'warn'
            });
            setTimeout(() => setStorageToast(null), 5000);
          } else if (res.migrated) {
            setStorageToast({
              message: pick(
                '2026/27シーズン公式名鑑マスターデータへの安全な自動移行が完了しました。',
                'Career save safely migrated to the 2026/27 official roster dataset.',
                'Partida migrada con éxito a la base oficial de la temporada 2026/27.'
              ),
              type: 'info'
            });
            setTimeout(() => setStorageToast(null), 4000);
          }
        }
      } catch (err) {
        console.error('Failed to load career from permanent storage:', err);
      } finally {
        if (isMounted) {
          setIsStorageReady(true);
        }
      }
    }
    initCareerStorage();
    return () => { isMounted = false; };
  }, []);

  // Safe auto-save: Only saves when storage is initialized, valid state is active, and autoSave is enabled
  useEffect(() => {
    if (isStorageReady && gameState && gameState.settings?.game?.autoSaveEnabled !== false) {
      saveGameToStorage(gameState).catch(err => {
        console.warn('Auto-save error:', err);
      });
    }
  }, [gameState, isStorageReady]);

  // Step 1: Manager Creation
  const handleManagerCreated = async (profile: ManagerProfile, startMode: 'preseason' | 'midseason' = 'preseason') => {
    setIsWorldBuilding(true);
    try {
      const { createNewGameWorld } = await import('./engine/worldFactory');
      const newWorld = createNewGameWorld(profile, undefined, startMode);
      setGameState(newWorld);
      setPendingInaugurationClubId(null);
      setAppPhase('select_club');
    } finally {
      setIsWorldBuilding(false);
    }
  };

  // Step 2: Club Selection from offers (block same-season re-appointment to dismissing club)
  const handleClubSelected = async (clubId: string) => {
    if (!gameState) return;
    const curSeasonKey = getSeasonKeyFromDate(gameState.currentDate, gameState.season);
    const dismissedThisSeason = gameState.dismissedClubsBySeason?.[curSeasonKey] || [];
    if (dismissedThisSeason.includes(clubId)) {
      enqueueDayAlert(
        tx(
          '今シーズン中に解任されたクラブへは同一シーズン内に再就任できません。',
          'You cannot rejoin a club that dismissed you within the same season.',
          'No puedes volver a un club que te despidió en la misma temporada.'
        )
      );
      return;
    }
    setPendingInaugurationClubId(clubId);
    setAppPhase('inauguration');
  };

  // Step 3: Inauguration Press Conference Confirmation -> start season on Home
  const handleConfirmInauguration = async (payload: InaugurationConfirmPayload) => {
    if (!gameState) return;
    setIsWorldBuilding(true);
    try {
      const { appointUserToClub } = await import('./engine/worldFactory');
      const appointed = appointUserToClub(gameState, payload.clubId);
      const baseConfidence = Math.round(appointed.boardConfidence ?? 55);
      const nextConfidence = Math.max(25, Math.min(90, Math.round(baseConfidence + payload.confidenceDelta)));
      const actualDelta = nextConfidence - baseConfidence;
      const inaugurationAuditEntry = {
        date: appointed.currentDate,
        delta: actualDelta,
        newConfidence: nextConfidence,
        reason: `就任会見の姿勢・方針評価 (${baseConfidence}% → ${nextConfidence}%)`,
        stage: (nextConfidence >= 50 ? '通常' : nextConfidence >= 40 ? '注意' : '警告') as '通常' | '注意' | '警告' | '解任危機' | '解任'
      };
      const welcomeNews: NewsItem = {
        id: `news_inauguration_${Date.now()}`,
        date: appointed.currentDate,
        ...payload.inaugurationNews
      };
      const appointedClub = appointed.clubs[payload.clubId];
      const annualManagerSalary = Math.max(
        180_000,
        Math.round(((appointedClub?.wageBudget || 80_000) * 52 * 0.032) / 50_000) * 50_000
      );
      const endYear = (parseInt((appointed.currentDate || '2026').slice(0, 4), 10) || 2026) + 2;
      const updated: GameWorldState = {
        ...appointed,
        boardConfidence: nextConfidence,
        boardConfidenceAuditLog: [inaugurationAuditEntry, ...(appointed.boardConfidenceAuditLog || [])].slice(0, 30),
        managerContract: {
          clubId: payload.clubId,
          annualSalary: annualManagerSalary,
          signedDate: appointed.currentDate,
          endDate: `${endYear}-06-30`,
          yearsRemaining: 2,
          releaseClause: Math.round(annualManagerSalary * 1.5),
          minimumTarget: appointedClub?.target || '中位安定',
          renewalBonus: Math.round(annualManagerSalary * 0.35),
          autoRenewIfTargetMet: true
        },
        news: [welcomeNews, ...appointed.news]
      };
      saveGameState(updated);
      setGameState(updated);
      setPendingInaugurationClubId(null);
      setActiveTab('home');
      setAppPhase('playing');
    } finally {
      setIsWorldBuilding(false);
    }
  };

  // Date advance 1 day
  const handleAdvanceDay = () => {
    if (!gameState || isSimulating) return;
    const resumeFix = findPendingLiveResumeFixture(gameState);
    if (resumeFix) {
      setActiveMatchFixture(resumeFix);
      return;
    }

    setIsSimulating(true);
    try {
      const prevDate = gameState.currentDate;
      const result = advanceOneDay(gameState, undefined, { stopBeforeImportantMatch });
      if (result.updatedState.settings?.game?.autoSaveEnabled === false) {
        saveGameState(result.updatedState);
      }
      setGameState(result.updatedState);

      const transitionEnabled =
        result.updatedState.settings?.game?.dayTransitionEnabled ??
        getSavedDayTransitionEnabled();
      const newDate = result.updatedState.currentDate;
      if (transitionEnabled && newDate !== prevDate) {
        const prevNewsIds = new Set((gameState.news || []).map(n => n.id));
        const todaysNews = (result.updatedState.news || []).filter(
          n => n.date === newDate && !prevNewsIds.has(n.id)
        );
        const matchResults = (result.updatedState.fixtures || [])
          .filter(
            f =>
              f.date === newDate &&
              f.status === 'finished' &&
              typeof f.homeScore === 'number' &&
              typeof f.awayScore === 'number'
          )
          .sort((a, b) => {
            const aUser =
              a.homeClubId === result.updatedState.userClubId ||
              a.awayClubId === result.updatedState.userClubId
                ? 0
                : 1;
            const bUser =
              b.homeClubId === result.updatedState.userClubId ||
              b.awayClubId === result.updatedState.userClubId
                ? 0
                : 1;
            return aUser - bUser;
          })
          .slice(0, 4)
          .map(f => ({
            id: f.id,
            homeName:
              result.updatedState.clubs[f.homeClubId]?.shortName ||
              result.updatedState.clubs[f.homeClubId]?.name ||
              f.homeClubName ||
              'HOME',
            awayName:
              result.updatedState.clubs[f.awayClubId]?.shortName ||
              result.updatedState.clubs[f.awayClubId]?.name ||
              f.awayClubName ||
              'AWAY',
            homeScore: f.homeScore as number,
            awayScore: f.awayScore as number,
            competition: f.competition,
            isUserMatch:
              f.homeClubId === result.updatedState.userClubId ||
              f.awayClubId === result.updatedState.userClubId
          }));

        const transfers = todaysNews
          .filter(n => n.category === 'transfer')
          .map(n => ({ id: n.id, headline: n.headline }));

        const contractAlerts = todaysNews
          .filter(
            n =>
              n.headline.includes('契約満了') ||
              n.headline.includes('満了間近') ||
              n.headline.includes('契約残り')
          )
          .map(n => ({ id: n.id, text: n.headline }));

        const usedIds = new Set([
          ...transfers.map(t => t.id),
          ...contractAlerts.map(c => c.id)
        ]);
        const otherNews = todaysNews
          .filter(n => !usedIds.has(n.id) && n.category !== 'match')
          .map(n => ({ id: n.id, headline: n.headline }));

        setDayTransitionSummary({
          date: newDate,
          prevDate,
          matchResults,
          transfers,
          contractAlerts,
          news: otherNews
        });
      }

      if (result.hasUserMatchToday && result.userMatchFixture) {
        const fx = result.userMatchFixture;
        let oppName = tx('対戦相手', 'Opponent', 'Rival');
        if (fx.isNationalTeamMatch) {
          const activeNtCode = result.updatedState.nationalManager?.activeNationCode;
          const oppCode = fx.homeNationCode === activeNtCode ? fx.awayNationCode : fx.homeNationCode;
          oppName =
            (oppCode && result.updatedState.nationalTeams?.[oppCode]?.name) ||
            (fx.homeNationCode === activeNtCode ? fx.awayClubName : fx.homeClubName) ||
            oppName;
        } else {
          const oppClub = result.updatedState.clubs[fx.homeClubId === result.updatedState.userClubId ? fx.awayClubId : fx.homeClubId];
          oppName = oppClub?.name || oppName;
        }
        enqueueDayAlert(
          tx(
            `⚽ 本日は試合日です（VS ${oppName}）。スタメンや戦術を確認の上、「試合を開始する」を押してください。`,
            `⚽ Matchday today (vs ${oppName}). Review your lineup and tactics, then press Start Match.`,
            `⚽ Hoy es día de partido (vs ${oppName}). Revisa tu alineación y táctica antes de iniciar.`
          )
        );
      } else if (result.stoppedReason) {
        enqueueDayAlert(result.stoppedReason);
      }
    } catch (err) {
      console.error('handleAdvanceDay error:', err);
      enqueueDayAlert(
        tx(
          '日程進行中に予期しない問題が発生しましたが、セーブデータは安全に保護されています。',
          'An unexpected issue occurred while advancing the day. Your career save was safely preserved.',
          'Ocurrió un problema inesperado al avanzar el día. Tus datos de carrera se han conservado.'
        )
      );
    } finally {
      setIsSimulating(false);
    }
  };

  // Non-blocking Async Fast Forward with live Progress Modal & immediate Stop/Save
  const handleFastForward = (type: FastForwardTargetType, options?: { targetDate?: string }) => {
    if (!gameState || isSimulating) return;
    const resumeFix = findPendingLiveResumeFixture(gameState);
    if (resumeFix) {
      setActiveMatchFixture(resumeFix);
      return;
    }

    stopFastForwardRef.current = false;
    setIsSimulating(true);

    let session = createFastForwardSession(gameState, type, {
      targetDate: options?.targetDate,
      stopBeforeImportantMatch
    });

    setFfProgress({
      isOpen: true,
      currentDate: session.currentState.currentDate,
      targetDate: session.targetDate,
      targetType: type,
      daysProcessed: 0,
      estimatedTotalDays: session.estimatedTotalDays,
      logs: [],
      isStopping: false
    });

    const finishSession = async (stoppedByUser: boolean) => {
      try {
        const result = buildFastForwardSummaryResult(session, stoppedByUser);
        await saveGameToStorage(result.updatedState).catch(() => {});
        setGameState(result.updatedState);

        if (result.hasUserMatchToday && result.userMatchFixture) {
          const fx = result.userMatchFixture;
          let oppName = tx('対戦相手', 'Opponent', 'Rival');
          if (fx.isNationalTeamMatch) {
            const activeNtCode = result.updatedState.nationalManager?.activeNationCode;
            const oppCode = fx.homeNationCode === activeNtCode ? fx.awayNationCode : fx.homeNationCode;
            oppName =
              (oppCode && result.updatedState.nationalTeams?.[oppCode]?.name) ||
              (fx.homeNationCode === activeNtCode ? fx.awayClubName : fx.homeClubName) ||
              oppName;
          } else {
            const oppClub = result.updatedState.clubs[fx.homeClubId === result.updatedState.userClubId ? fx.awayClubId : fx.homeClubId];
            oppName = oppClub?.name || oppName;
          }
          enqueueDayAlert(
            tx(
              `⚽ 試合当日に到着しました（VS ${oppName}）。スタメンや戦術を確認の上、「試合を開始する」を押してください。`,
              `⚽ Arrived on matchday (vs ${oppName}). Review your lineup and tactics, then press Start Match.`,
              `⚽ Llegaste al día de partido (vs ${oppName}). Revisa tu alineación y táctica antes de iniciar.`
            )
          );
        } else if (result.stoppedReason) {
          enqueueDayAlert(result.stoppedReason);
        }
      } catch (err) {
        console.error('finishFastForward error:', err);
      } finally {
        setFfProgress(null);
        setIsSimulating(false);
      }
    };

    const tick = () => {
      try {
        if (stopFastForwardRef.current || session.done || session.daysCount >= session.maxDays) {
          void finishSession(stopFastForwardRef.current && !session.done);
          return;
        }

        session = stepFastForwardSession(session);
        setFfProgress({
          isOpen: true,
          currentDate: session.currentState.currentDate,
          targetDate: session.targetDate,
          targetType: type,
          daysProcessed: session.daysCount,
          estimatedTotalDays: session.estimatedTotalDays,
          logs: session.logs,
          isStopping: stopFastForwardRef.current
        });

        if (stopFastForwardRef.current || session.done || session.daysCount >= session.maxDays) {
          void finishSession(stopFastForwardRef.current && !session.done);
          return;
        }

        ffTimerRef.current = window.setTimeout(tick, 16);
      } catch (err) {
        console.error('handleFastForward error:', err);
        saveGameState(session.currentState);
        void saveGameToStorage(session.currentState).catch(() => {});
        setGameState(session.currentState);
        setFfProgress(null);
        setIsSimulating(false);
        enqueueDayAlert(
          tx(
            '期間スキップ中に問題が発生しましたが、進行状況は安全に保持されています。',
            'An error occurred during fast-forward. Your progression state was safely preserved.',
            'Ocurrió un error al avanzar rápido. Tu progreso ha sido conservado.'
          )
        );
      }
    };

    ffTimerRef.current = window.setTimeout(tick, 16);
  };

  // Update Tactics
  const handleUpdateTactics = (tactics: TeamTactics) => {
    setGameState(prev => {
      if (!prev) return prev;
      const uClub = prev.userClubId ? prev.clubs[prev.userClubId] : undefined;
      return {
        ...prev,
        tactics,
        ...(uClub
          ? {
              clubs: {
                ...prev.clubs,
                [uClub.id]: {
                  ...uClub,
                  currentFormation: tactics.formation,
                  tactics
                }
              }
            }
          : {}),
        autoSubstitutionEnabled:
          tactics.autoSubstitutionEnabled ?? prev.autoSubstitutionEnabled ?? true
      };
    });
  };

  // Pre-season Summer Tour invitation acceptance (8 clubs, 2 groups x 4, 3 group matches + Final)
  const handleSelectPreSeason = (tournamentId: string) => {
    if (!gameState || !gameState.userClubId) return;
    const userClub = gameState.clubs[gameState.userClubId];
    if (!userClub) return;

    const seasonYear =
      parseInt(gameState.currentDate.slice(0, 4), 10) ||
      parseInt(gameState.season.split('/')[0], 10) ||
      2026;

    const existingInvitations =
      Array.isArray(gameState.preSeasonInvitations) &&
      gameState.preSeasonInvitations.length > 0 &&
      gameState.preSeasonInvitations.every(inv => inv.seasonYear === seasonYear)
        ? gameState.preSeasonInvitations
        : generatePreSeasonInvitations(userClub, gameState.clubs, gameState.manager, seasonYear);

    const chosenInvitation =
      existingInvitations.find(t => t.id === tournamentId) || existingInvitations[0];
    if (!chosenInvitation) return;

    const seasonString = `${seasonYear}/${String(seasonYear + 1).slice(2)}`;
    const { tournamentState, fixtures: tourFixtures } = initializePreSeasonTournament(
      gameState.clubs,
      userClub.id,
      chosenInvitation,
      seasonYear,
      gameState.manager
    );
    tourFixtures.forEach(f => {
      f.seasonId = seasonString;
    });

    // Replace upcoming pre-season fixtures with the 8-club tournament schedule
    const otherFixtures = gameState.fixtures.filter(
      f => f.competition !== 'pre-season' || f.status === 'finished'
    );
    const updatedFixtures = [...tourFixtures, ...otherFixtures].sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    const scheduleNews = createPreSeasonScheduleNews(
      userClub,
      tourFixtures,
      gameState.clubs,
      gameState.currentDate
    );

    const champM = (tournamentState.championPrize / 1000000).toFixed(1);
    const partM = (tournamentState.participationReward / 1000000).toFixed(1);
    const regNews: NewsItem = {
      id: `news_ps_reg_${Date.now()}`,
      date: gameState.currentDate,
      headline: `【サマーツアー参戦決定】${userClub.name}、「${chosenInvitation.name}」への出場を正式発表！`,
      body: `開催地：${chosenInvitation.hostCountry}（${chosenInvitation.startDate}〜${chosenInvitation.finalDate}）。8クラブが2グループに分かれ各3試合を戦い、各組1位のみが一発勝負の決勝戦へ進出します。優勝賞金€${champM}M・参加報酬€${partM}Mは大会終了後に順位に応じて確定付与されます。`,
      category: 'tournament',
      relatedClubId: userClub.id,
      importance: 'high'
    };

    const nextState: GameWorldState = {
      ...gameState,
      selectedPreSeason: chosenInvitation.id,
      preSeasonInvitations: existingInvitations,
      preSeasonTournament: tournamentState,
      fixtures: updatedFixtures,
      news: [regNews, scheduleNews, ...gameState.news]
    };

    saveGameState(nextState);
    setGameState(nextState);

    enqueueDayAlert(
      `「${chosenInvitation.name}」への参戦が決定しました！グループステージ3試合を戦い、組首位で一発決勝進出・優勝賞金€${champM}Mを目指しましょう。`
    );
  };

  // Post match completion (strictly idempotent & crash-isolated)
  const handleFinishMatch = (updatedFixture: MatchFixture, updatedPlayers: Record<string, Player>) => {
    if (!gameState || !updatedFixture?.id) return;

    const existingFix =
      gameState.fixtures.find(f => f.id === updatedFixture.id) ||
      (gameState.nationalFixtures || []).find(f => f.id === updatedFixture.id);
    if (
      finishingMatchIdRef.current === updatedFixture.id ||
      (gameState.processedMatchIds || []).includes(updatedFixture.id) ||
      existingFix?.status === 'finished'
    ) {
      saveActiveLiveMatchSync(null);
      void writeLiveMatchSnapshotToIDB(null);
      if (gameState.activeLiveMatch?.fixtureId === updatedFixture.id) {
        setGameState({ ...gameState, activeLiveMatch: null });
      }
      return;
    }

    finishingMatchIdRef.current = updatedFixture.id;
    markLiveMatchClearedSync(updatedFixture.id);
    saveActiveLiveMatchSync(null);
    void writeLiveMatchSnapshotToIDB(null);
    recordMatchDiagnostic({
      level: 'info',
      stage: 'apply_world',
      fixtureId: updatedFixture.id,
      playerCount: Object.keys(updatedPlayers || {}).length,
      message: `Applying match result ${updatedFixture.homeScore ?? 0}-${updatedFixture.awayScore ?? 0}`
    });
    try {
      // 1. Apply single authoritative MATCH_RESULT update (club or national team)
      const stateWithMatchResult = applyMatchResultToWorld(
        { ...gameState, activeLiveMatch: null },
        updatedFixture,
        updatedPlayers
      );

      // 2. Simulate all other scheduled AI fixtures up to match date cleanly
      let stateWithAllMatches = stateWithMatchResult;
      try {
        stateWithAllMatches = simulatePendingAIFixturesForDate(
          stateWithMatchResult,
          updatedFixture.date || gameState.currentDate
        );
      } catch (aiErr) {
        console.warn('Non-fatal AI fixture batch error on match finish:', aiErr);
        recordMatchDiagnostic({
          level: 'warn',
          stage: 'apply_world',
          fixtureId: updatedFixture.id,
          message: 'Non-fatal AI fixture batch error on match finish',
          error: aiErr
        });
      }

      try {
        stateWithAllMatches = recordMatchSmartphoneUpdate(stateWithAllMatches, updatedFixture);
      } catch (spErr) {
        console.warn('Non-fatal smartphone update error on match finish:', spErr);
      }

      stateWithAllMatches = { ...stateWithAllMatches, activeLiveMatch: null };
      if (stateWithAllMatches.settings?.game?.autoSaveEnabled === false) {
        saveGameState(stateWithAllMatches);
      }
      setGameState(stateWithAllMatches);
    } catch (err) {
      console.error('Match finish error handled cleanly:', err);
      recordMatchDiagnostic({
        level: 'error',
        stage: 'apply_world',
        fixtureId: updatedFixture.id,
        message: 'handleFinishMatch fallback engaged',
        error: err
      });
      // Fallback: ensure the user's finished fixture score and player fatigue are still preserved safely
      const fallbackProcessed = Array.from(new Set([...(gameState.processedMatchIds || []), updatedFixture.id]));
      const mergedFallbackPlayers =
        updatedPlayers && Object.keys(updatedPlayers).length < Object.keys(gameState.players).length
          ? { ...gameState.players, ...updatedPlayers }
          : (updatedPlayers || gameState.players);
      const fallbackState: GameWorldState = {
        ...gameState,
        activeLiveMatch: null,
        processedMatchIds: fallbackProcessed,
        players: mergedFallbackPlayers,
        fixtures: gameState.fixtures.map(f =>
          f.id === updatedFixture.id ? { ...updatedFixture, status: 'finished', isResultApplied: true } : f
        )
      };
      if (fallbackState.settings?.game?.autoSaveEnabled === false) {
        saveGameState(fallbackState);
      }
      setGameState(fallbackState);
    } finally {
      finishingMatchIdRef.current = null;
    }
  };

  // Press conference completion (persists news, board confidence, player trust, and interview history)
  const handlePressComplete = (
    news: NewsItem,
    trustDelta: number,
    boardDelta: number,
    interviewRecord?: CompletedInterviewRecord
  ) => {
    if (!gameState) return;

    const updatedPlayers = { ...gameState.players };
    if (gameState.userClubId && trustDelta !== 0) {
      Object.entries(updatedPlayers).forEach(([pId, p]) => {
        if (p && p.clubId === gameState.userClubId) {
          updatedPlayers[pId] = {
            ...p,
            managerTrust: Math.max(10, Math.min(100, (p.managerTrust ?? 75) + trustDelta))
          };
        }
      });
    }

    const nextInterviewHistory = interviewRecord
      ? [interviewRecord, ...(gameState.interviewHistory || [])].slice(0, 30)
      : gameState.interviewHistory;

    const fanDelta = interviewRecord?.fanDelta || 0;
    const boardRoll = applyRollingMonthlyBoardDelta(
      gameState.boardConfidence,
      Math.max(-3, Math.min(3, boardDelta)),
      gameState.currentDate,
      gameState.boardConfidenceRollingLog || [],
      { singleStepMin: -3, singleStepMax: 3, monthlyCap: 10 }
    );
    const nextBoard = boardRoll.newConfidence;
    const nextFan = applyDiminishingTrustDelta(gameState.fanApproval ?? 75, fanDelta, 10, 100);
    const nextState: GameWorldState = {
      ...gameState,
      boardConfidence: nextBoard,
      boardConfidenceRollingLog: boardRoll.updatedRollingLog,
      boardConfidenceStage: getBoardConfidenceStage(nextBoard, gameState.isSacked),
      fanApproval: nextFan,
      players: updatedPlayers,
      news: [news, ...gameState.news],
      interviewHistory: nextInterviewHistory
    };

    saveGameState(nextState);
    setGameState(nextState);
  };

  // Promote youth player to first team
  const handlePromoteYouth = (prospect: YouthProspect) => {
    if (!gameState || !gameState.userClubId) return;

    const userClub = gameState.clubs[gameState.userClubId];
    if (!userClub) return;

    const usedNums = new Set<number>();
    Object.values(gameState.players).forEach(p => {
      if (p.clubId === gameState.userClubId && typeof p.shirtNumber === 'number' && p.shirtNumber >= 1) {
        usedNums.add(p.shirtNumber);
      }
    });
    (userClub.playerIds || []).forEach(pid => {
      const p = gameState.players[pid];
      if (p && typeof p.shirtNumber === 'number' && p.shirtNumber >= 1) {
        usedNums.add(p.shirtNumber);
      }
    });
    const isGK = prospect.position === 'GK';
    const assignedShirtNumber = assignAvailableShirtNumber(usedNums, isGK, userClub.playerIds.length);

    const newPlayerId = `promoted_${prospect.id}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const resolvedBirthDate = prospect.birthDate || computeBirthDateForAge(prospect.age, gameState.currentDate);
    const resolvedAge = calculateAge(resolvedBirthDate, gameState.currentDate);
    const economics = computeYouthPromotionEconomics(prospect.ovr, prospect.potential, userClub);
    const baseStamina = prospect.stamina ?? (isGK ? 66 : 74);
    const paceVal = prospect.pace ?? (isGK ? 45 : 74);
    const shootingVal = prospect.shooting ?? (isGK ? 24 : 64);
    const passingVal = prospect.passing ?? 70;
    const dribblingVal = prospect.dribbling ?? (isGK ? 34 : 71);
    const defendingVal = prospect.defending ?? (['CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM'].includes(prospect.position) ? 69 : isGK ? 32 : 48);
    const physicalVal = prospect.physical ?? 66;
    const gkVal = prospect.gk ?? (isGK ? prospect.ovr : 14);
    const normalizedStyle = normalizeCompatiblePlaystyle(prospect.position, prospect.playstyle);

    const draftPlayer: Player = {
      id: newPlayerId,
      name: prospect.name,
      age: resolvedAge,
      birthDate: resolvedBirthDate,
      birthCountry: prospect.birthCountry,
      nationality: prospect.nationality,
      eligibleNationalities: prospect.eligibleNationalities && prospect.eligibleNationalities.length > 0
        ? prospect.eligibleNationalities
        : [prospect.nationality],
      position: prospect.position,
      altPositions: [],
      preferredFoot: prospect.preferredFoot || '右',
      ovr: prospect.ovr,
      initialOvr: prospect.ovr,
      exactOvr: prospect.ovr,
      potential: prospect.potential,
      pace: paceVal,
      shooting: shootingVal,
      passing: passingVal,
      dribbling: dribblingVal,
      defending: defendingVal,
      physical: physicalVal,
      gk: gkVal,
      stamina: baseStamina,
      maxStamina: baseStamina,
      matchStartStamina: 100,
      currentMatchStamina: 100,
      matchEndStamina: 100,
      inMatchStamina: 100,
      accumulatedFatigue: 0,
      recoveryState: '万全',
      marketValue: economics.marketValue,
      wage: economics.wage,
      contractYears: 3,
      clubId: gameState.userClubId,
      currentClubId: gameState.userClubId,
      squadRole: '若手・育成枠',
      squadStatus: 'RESERVE',
      injuryStatus: 'FIT',
      isLoaned: false,
      playstyle: normalizedStyle,
      personality: prospect.personality,
      managerTrust: 85,
      relationships: [],
      condition: 'pink',
      fatigue: 0,
      injury: { isInjured: false },
      suspension: { isSuspended: false, matchesRemaining: 0 },
      stats: { appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0 },
      shirtNumber: assignedShirtNumber,
      isYouthRegen: true
    };
    draftPlayer.positionProficiency = calculatePlayerPositionProficiency(draftPlayer);
    const newPlayer = recalculateDynamicMarketValue(
      syncPlayerGkAttributes(initializePlayerSkills({
        ...draftPlayer,
        wage: calculateRealisticPlayerWage(draftPlayer, userClub)
      })),
      gameState.currentDate,
      'アカデミー昇格'
    );

    const updatedPlayers = { ...gameState.players, [newPlayerId]: newPlayer };
    const updatedClubs = {
      ...gameState.clubs,
      [userClub.id]: {
        ...userClub,
        currentWageSpend: computeClubExactWageSpend(userClub.id, updatedPlayers),
        playerIds: userClub.playerIds.includes(newPlayerId)
          ? userClub.playerIds
          : [...userClub.playerIds, newPlayerId]
      }
    };

    const updatedYouth = gameState.youthAcademy.map(y => y.id === prospect.id ? { ...y, promoted: true } : y);

    const promoteNews: NewsItem = {
      id: `news_prom_${Date.now()}`,
      date: gameState.currentDate,
      headline: `【アカデミー昇格】${userClub.name}、期待の新星${prospect.name}のトップ昇格を発表！`,
      body: `下部組織から逸材がトップチーム入り。${prospect.position}の${prospect.name}（${resolvedAge}歳・背番号${assignedShirtNumber}）がプロ契約を締結しました。指揮官は「将来を担う偉大なタレント」と太鼓判を押しています。`,
      category: 'youth',
      relatedClubId: userClub.id,
      relatedPlayerId: newPlayerId,
      importance: 'medium'
    };

    const nextStateAfterPromotion = recordUserSquadEvent(
      {
        ...gameState,
        clubs: updatedClubs,
        players: updatedPlayers,
        youthAcademy: updatedYouth,
        news: [promoteNews, ...gameState.news]
      },
      {
        id: `sq_youth_${newPlayerId}`,
        date: gameState.currentDate,
        clubId: userClub.id,
        playerId: newPlayerId,
        playerName: prospect.name,
        position: prospect.position,
        age: resolvedAge,
        direction: 'in',
        reason: 'youth_promote',
        counterpartyName: 'ユースアカデミー'
      }
    );
    setGameState(nextStateAfterPromotion);

    enqueueDayAlert(`【昇格完了】${prospect.name}（#${assignedShirtNumber}）がトップチームに登録されました！`);
  };

  const handleToggleTransferList = (playerId: string) => {
    if (!gameState) return;
    const player = gameState.players[playerId];
    if (!player) return;
    const updated = { ...player, isTransferListed: !player.isTransferListed };
    setGameState({
      ...gameState,
      players: { ...gameState.players, [playerId]: updated }
    });
    setInspectingPlayer(updated);
  };

  const handleToggleLoanList = (playerId: string) => {
    if (!gameState) return;
    const player = gameState.players[playerId];
    if (!player) return;
    const updated = { ...player, isLoanListed: !player.isLoanListed };
    setGameState({
      ...gameState,
      players: { ...gameState.players, [playerId]: updated }
    });
    setInspectingPlayer(updated);
  };

  const handleExerciseBuyOption = (player: Player) => {
    if (!gameState) return;
    const res = exerciseLoanBuyOption(gameState, player.id);
    if (res.success) {
      setGameState(res.updatedState);
      setInspectingPlayer(res.updatedState.players[player.id]);
      enqueueDayAlert(res.message);
    } else {
      enqueueDayAlert(res.message);
    }
  };

  // Complete Career Reset with Automated Verification (Settings -> Data Management only)
  const handleExecuteResetCareer = async (): Promise<{ success: boolean; error?: string }> => {
    const { resetGameWorldToInitial } = await import('./engine/worldFactory');
    const result = await resetGameWorldToInitial();
    if (!result.success) {
      console.error('Reset verification failed:', result.error);
      return { success: false, error: result.error || tx('初期化データ検証に失敗しました。', 'Initial data validation failed.', 'Error al validar los datos iniciales.') };
    }

    setActiveMatchFixture(null);
    setActivePressFixture(null);
    setInspectingPlayer(null);
    setDayAlertQueue([]);
    setShowSmartphone(false);
    setShowTeamHub(false);
    setActiveTab('home');

    await clearAllGameStorage().catch(err => console.error('Error during storage clear:', err));
    clearGameState();
    hasCheckedTutorialRef.current = false;
    setShowTutorial(false);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(TUTORIAL_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
    setGameState(null);
    setPendingInaugurationClubId(null);
    setAppPhase('title');

    return { success: true };
  };

  // Direct trigger
  const handleOpenResetModal = () => {
    setShowResetConfirmModal(true);
  };

  const renderLazyFallback = () => (
    <div className="min-h-[260px] flex items-center justify-center p-8">
      <div className="w-8 h-8 rounded-full border-2 border-blue-500/30 border-t-blue-400 animate-spin" />
    </div>
  );

  // Compute current league rank & matchday for HUD and Title Screen
  const userLeagueInfo = (() => {
    if (!gameState || !gameState.userClubId) return { rank: null as number | null, matchday: null as number | null };
    const club = gameState.clubs[gameState.userClubId];
    if (!club) return { rank: null, matchday: null };
    const rows = gameState.standings[club.league] || [];
    const idx = rows.findIndex(r => r.clubId === club.id);
    const rank = idx >= 0 ? idx + 1 : null;
    const matchday = idx >= 0 ? rows[idx].played : null;
    return { rank, matchday };
  })();

  // PHASE 0: STORAGE INITIALIZING
  if (!isStorageReady || isWorldBuilding) {
    return (
      <div className="min-h-screen bg-[#0b0f17] text-slate-100 flex flex-col items-center justify-center p-6">
        <div className="flex flex-col items-center max-w-sm text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center">
            <Database className="w-5 h-5 text-blue-400" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-white tracking-wide">
              {isWorldBuilding
                ? tx('キャリアデータ構築中', 'Preparing Career World')
                : tx('キャリアデータ読み込み中', 'Loading Career Data')}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isWorldBuilding
                ? tx('2026/27シーズン全クラブ・選手データを初期化しています...', 'Initializing 2026/27 clubs and player registry...')
                : tx('セーブデータを確認しています...', 'Checking saved career data...')}
            </p>
          </div>
          <div className="w-48 h-1 bg-white/[0.08] rounded-full overflow-hidden">
            <div className="w-1/2 h-full bg-blue-500 rounded-full animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  // TITLE SCREEN (Always accessible first without overwriting existing save)
  if (appPhase === 'title') {
    return (
      <>
        <TitleScreen
          savedState={gameState}
          savedLeagueRank={userLeagueInfo.rank}
          savedMatchday={userLeagueInfo.matchday}
          onNewCareer={() => setAppPhase('create_manager')}
          onContinueCareer={() => {
            if (!gameState) {
              setAppPhase('create_manager');
              return;
            }
            if (gameState.isSacked || gameState.userClubId || gameState.isManagerFreeAgent || gameState.nationalManager?.status === 'active') {
              setAppPhase('playing');
            } else {
              setAppPhase('select_club');
            }
          }}
          onOpenSettings={() => setShowTitleSettings(true)}
        />
        {showTitleSettings && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="w-full max-w-md rounded-2xl bg-[#121926] border border-white/[0.12] p-5 sm:p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <h2 className="text-lg font-bold text-white">{tx('設定', 'Settings', 'Ajustes')}</h2>
                <button
                  type="button"
                  onClick={() => setShowTitleSettings(false)}
                  className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                  aria-label={tx('閉じる', 'Close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400">{tx('表示言語', 'Language')}</div>
                <div className="grid grid-cols-3 gap-2 notranslate" translate="no">
                  {([
                    { code: 'ja', label: '日本語' },
                    { code: 'en', label: 'English' },
                    { code: 'es', label: 'Español' }
                  ] as const).map(opt => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setLanguage(opt.code)}
                      className={`min-h-[42px] rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                        language === opt.code
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-[#0e1420] border-white/[0.08] text-slate-300 hover:border-white/20'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400">{tx('表示テーマ', 'Appearance Theme', 'Tema de Apariencia')}</div>
                <ThemeSwitcher variant="compact" className="w-full justify-between" />
              </div>
              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <div className="text-sm font-semibold text-white">{tx('重要試合の前で自動停止', 'Pause before key matches')}</div>
                  <div className="text-xs text-slate-400">{tx('早送り時にダービー・決勝等で止める', 'Stop fast-forward for derbies & finals')}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleStopBeforeImportantMatch(!stopBeforeImportantMatch)}
                  className={`min-w-[52px] h-7 rounded-full p-1 transition-colors cursor-pointer ${
                    stopBeforeImportantMatch ? 'bg-blue-600' : 'bg-slate-700'
                  }`}
                >
                  <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${stopBeforeImportantMatch ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
              <div className="text-right pt-2">
                <button
                  type="button"
                  onClick={() => setShowTitleSettings(false)}
                  className="min-h-[42px] px-5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold cursor-pointer"
                >
                  {tx('完了', 'Done')}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // PHASE 1: CREATE MANAGER
  if (appPhase === 'create_manager' || !gameState) {
    return (
      <ErrorBoundary
        fullScreen
        fallbackTitle={tx('監督作成画面の表示中にエラーが発生しました', 'Manager Setup Error')}
        resetLabel={tx('再読み込み', 'Reload View')}
      >
        <Suspense fallback={renderLazyFallback()}>
          <ManagerCreationModal
            onComplete={handleManagerCreated}
            onBack={() => setAppPhase('title')}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  // PHASE 1.5: SACKED STATE -> SHOW FORMAL DISMISSAL MODAL THEN RE-OFFER 5 CLUBS
  if (gameState.isSacked) {
    return (
      <ErrorBoundary
        fullScreen
        fallbackTitle={tx('解任通知画面の表示中にエラーが発生しました', 'Dismissal Notice Error', 'Error en Notificación de Despido')}
        resetLabel={tx('再読み込み', 'Reload View', 'Recargar')}
      >
        <Suspense fallback={renderLazyFallback()}>
          <SackedDismissalModal
            state={gameState}
            onProceedToNewOffers={() => {
              const oldClubId = gameState.userClubId;
              const updatedClubs = { ...gameState.clubs };
              if (oldClubId && updatedClubs[oldClubId]) {
                updatedClubs[oldClubId] = {
                  ...updatedClubs[oldClubId],
                  isUserClub: false
                };
              }
              const sackedNews: NewsItem = {
                id: `news_sacked_transition_${Date.now()}`,
                date: gameState.currentDate,
                headline: `【新天地へ】前クラブを離れた${gameState.manager.name}監督、世界5クラブから就任オファーを受領`,
                body: `退任直後にもかかわらず、国内外の複数クラブが${gameState.manager.name}監督へ熱烈なアプローチを開始。5クラブから正式オファーが届き、新たな挑戦の舞台を選択することになります。`,
                category: 'press',
                importance: 'high'
              };
              const nextDismissedMap = recordClubDismissalForSeason(
                gameState.dismissedClubsBySeason,
                gameState.season,
                oldClubId,
                gameState.currentDate
              );
              const nextInitConf = calculateAppointmentInitialConfidence(gameState.manager, null);
              const nextInitFan = Math.max(54, Math.min(70, 56 + Math.round(((gameState.manager.reputation || 50) - 50) * 0.25)));
              const transitioned = cleanupOldClubNotificationsForClubChange(
                {
                  ...gameState,
                  userClubId: null,
                  isManagerFreeAgent: false,
                  isSacked: false,
                  boardConfidence: nextInitConf,
                  fanApproval: nextInitFan,
                  consecutiveLosses: 0,
                  consecutiveWinless: 0,
                  boardWarningIssued: false,
                  boardWarningMatchCount: 0,
                  boardConfidenceRollingLog: [],
                  dismissedClubsBySeason: nextDismissedMap,
                  clubs: updatedClubs,
                  news: [sackedNews, ...gameState.news]
                },
                oldClubId,
                null
              );
              setGameState(transitioned);
            }}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  // PHASE 2.5: INAUGURATION PRESS CONFERENCE (STEP 3/3)
  if (appPhase === 'inauguration' && pendingInaugurationClubId && gameState.clubs[pendingInaugurationClubId]) {
    return (
      <ErrorBoundary
        fullScreen
        fallbackTitle={tx('就任会見画面の表示中にエラーが発生しました', 'Inauguration Screen Error')}
        resetLabel={tx('再読み込み', 'Reload View')}
      >
        <InaugurationPressModal
          club={gameState.clubs[pendingInaugurationClubId]}
          manager={gameState.manager}
          season={gameState.season}
          onBack={() => setAppPhase('select_club')}
          onStartSeason={handleConfirmInauguration}
        />
      </ErrorBoundary>
    );
  }

  // PHASE 2: MANAGER CREATED, BUT NO CLUB SELECTED -> SHOW OFFERS
  if (
    appPhase === 'select_club' ||
    (!gameState.userClubId && !gameState.isManagerFreeAgent && gameState.nationalManager?.status !== 'active')
  ) {
    const curSeasonKey = getSeasonKeyFromDate(gameState.currentDate, gameState.season);
    const dismissedThisSeason = gameState.dismissedClubsBySeason?.[curSeasonKey] || [];
    const offers = getInitialClubOffers(gameState.clubs, gameState.manager, undefined, undefined, dismissedThisSeason);
    return (
      <ErrorBoundary
        fullScreen
        fallbackTitle={tx('クラブ選択画面の表示中にエラーが発生しました', 'Club Selection Error')}
        resetLabel={tx('再読み込み', 'Reload View')}
      >
        <Suspense fallback={renderLazyFallback()}>
          <ClubOfferModal
            manager={gameState.manager}
            offers={offers}
            clubs={gameState.clubs}
            players={gameState.players}
            dismissedClubIds={dismissedThisSeason}
            onSelectClub={handleClubSelected}
            onBackToManagerCreation={() => setAppPhase('create_manager')}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  // PHASE 3: MAIN FOOTBALL MANAGER INTERFACE (Desktop Left Sidebar + Top HUD + Mobile Bottom Bar)
  const latestSummarySeasonId = (() => {
    const keys = Object.keys(gameState.seasonSummaries || {});
    return keys.length > 0 ? keys.sort().slice(-1)[0] : null;
  })();

  const hasMatchTodayShell =
    gameState.fixtures.some(
      f =>
        f.date === gameState.currentDate &&
        Boolean(gameState.userClubId) &&
        (f.homeClubId === gameState.userClubId || f.awayClubId === gameState.userClubId) &&
        f.status === 'upcoming'
    ) ||
    Boolean(
      gameState.nationalManager?.status === 'active' &&
        (gameState.nationalFixtures || []).some(
          f =>
            f.date === gameState.currentDate &&
            f.status === 'upcoming' &&
            (f.isUserMatch ||
              f.homeNationCode === gameState.nationalManager?.activeNationCode ||
              f.awayNationCode === gameState.nationalManager?.activeNationCode)
        )
    );

  const pendingNationalOffersCountShell = (gameState.nationalOffers || []).filter(o => o.status === 'pending').length;
  const unreadSmartphoneCountShell = getUnreadSmartphoneCount(gameState);

  return (
    <div className="min-h-screen bg-[#0b0f17] text-slate-100 flex">
      {/* Desktop Persistent Left Sidebar */}
      <SidebarNav
        state={gameState}
        activeTab={activeTab}
        activeClubSubSection={clubSubSection}
        onChangeTab={(t) => setActiveTab(t)}
        onOpenClubSection={(sub) => {
          setClubSubSection(sub);
          setActiveTab('club');
        }}
        onOpenSmartphone={() => setShowSmartphone(true)}
        unreadSmartphoneCount={unreadSmartphoneCountShell}
        hasLatestSummary={Boolean(latestSummarySeasonId)}
        onOpenSeasonSummary={
          latestSummarySeasonId
            ? () => setGameState(prev => (prev ? { ...prev, pendingSeasonSummarySeasonId: latestSummarySeasonId } : prev))
            : undefined
        }
        hasMatchToday={hasMatchTodayShell}
        pendingNationalOffersCount={pendingNationalOffersCountShell}
      />

      {/* Right Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar HUD */}
        <ErrorBoundary fallbackTitle={tx('ヘッダー表示エラー', 'Header Display Error')} resetLabel={tx('再表示', 'Reload View')}>
          <HeaderNav
            state={gameState}
            leagueRank={userLeagueInfo.rank}
            onAdvanceDay={handleAdvanceDay}
            onFastForward={handleFastForward}
            onOpenCalendar={() => setShowCalendar(true)}
            stopBeforeImportantMatch={stopBeforeImportantMatch}
            onToggleStopBeforeImportantMatch={handleToggleStopBeforeImportantMatch}
            onAdvanceDeadlineHours={(hours) => {
              if (!gameState || isSimulating) return;
              setIsSimulating(true);
              try {
                const res = advanceDeadlineHours(gameState, hours);
                saveGameState(res.updatedState);
                setGameState(res.updatedState);
                if (res.isFinished) {
                  enqueueDayAlert(
                    tx(
                      '移籍市場のデッドラインデイが終了しました！全移籍ウィンドウがクローズされました。',
                      'Transfer Deadline Day has ended! All transfer windows are now closed.'
                    )
                  );
                }
              } catch (err) {
                console.error('advanceDeadlineHours error:', err);
              } finally {
                setIsSimulating(false);
              }
            }}
            isSimulating={isSimulating}
          />
        </ErrorBoundary>

        {/* Storage & Backup Restoration Toast Banner */}
        {storageToast && (
          <div className="max-w-[1440px] mx-auto w-full px-3.5 sm:px-6 pt-3">
            <div className={`p-3 rounded-xl border flex items-center justify-between text-xs font-semibold ${
              storageToast.type === 'warn'
                ? 'bg-amber-950/60 border-amber-500/40 text-amber-200'
                : 'bg-blue-950/60 border-blue-500/40 text-blue-100'
            }`}>
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 shrink-0 text-blue-400" />
                <span>{storageToast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setStorageToast(null)}
                className="text-slate-400 hover:text-white px-2 py-0.5 rounded cursor-pointer text-xs"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 max-w-[1440px] mx-auto w-full px-3.5 sm:px-6 pt-4 pb-24 lg:pb-10">
          <ErrorBoundary resetKey={activeTab} onResetView={() => setActiveTab('home')}>
          <Suspense fallback={renderLazyFallback()}>
        {activeTab === 'home' && (
          <HomeDashboardTab
            state={gameState}
            onOpenMatch={(f) => setActiveMatchFixture(f)}
            onSelectPreSeason={handleSelectPreSeason}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenClubSection={(sub) => {
              setClubSubSection(sub);
              setActiveTab('club');
            }}
            onOpenSmartphone={() => setShowSmartphone(true)}
            onOpenTransferInterview={(interview, updatedState) => {
              if (updatedState) setGameState(updatedState);
              setActiveTransferInterview(interview);
            }}
            onDismissPreSeasonBanner={(year) => {
              const next = { ...gameState, dismissedPreSeasonBannerYear: year };
              saveGameState(next);
              setGameState(next);
            }}
            onSelectPlayer={(p) => setInspectingPlayer(p)}
            onOpenBatchRenewal={() => setShowContractRenewalModal(true)}
            onSelectClub={(cid) => setInspectingClubId(cid)}
          />
        )}

        {activeTab === 'tactics' && (
          gameState.userClubId ? (
            <TacticsSquadTab
              state={gameState}
              onUpdateTactics={handleUpdateTactics}
              onSelectPlayer={(p) => setInspectingPlayer(p)}
              onUpdateState={(ns) => setGameState(ns)}
              onOpenTeamHub={() => setShowTeamHub(true)}
            />
          ) : (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-6 text-center space-y-4">
              <h3 className="text-lg font-bold text-white">
                {tx('現在はクラブ未所属（代表専念監督モード）です', 'Currently Unattached (Full-Time National Team Manager)')}
              </h3>
              <p className="text-xs text-slate-400">
                {tx(
                  '代表チームのフォーメーション・メンバー招集・戦術設定は「代表」タブから行えます。クラブ監督に復帰する場合は「クラブ・設定」タブのオファー一覧を確認してください。',
                  'Manage national team formations, call-ups, and tactics from the National Team tab, or check Club offers to return to club management.'
                )}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('national')}
                  className="px-4 py-2.5 min-h-[40px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  {tx('代表チーム戦術を開く', 'Open National Team Tactics')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('club')}
                  className="px-4 py-2.5 min-h-[40px] rounded-xl bg-[#182234] hover:bg-[#202d44] text-slate-200 border border-white/[0.08] font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  {tx('クラブオファーを確認', 'View Club Offers')}
                </button>
              </div>
            </div>
          )
        )}

        {activeTab === 'transfers' && (
          gameState.userClubId ? (
            <TransferMarketTab
              state={gameState}
              onUpdateState={(ns) => setGameState(ns)}
              onSelectPlayer={(p) => setInspectingPlayer(p)}
            />
          ) : (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-6 text-center space-y-4">
              <h3 className="text-lg font-bold text-white">
                {tx('移籍市場はクラブ監督就任中に利用できます', 'Transfer Market Requires a Club Role')}
              </h3>
              <p className="text-xs text-slate-400">
                {tx(
                  '現在は代表専念（またはフリーエージェント）のため、クラブの移籍交渉は行えません。代表選手の選考は「代表」タブの招集画面から行えます。',
                  'Club transfer negotiations are unavailable while managing a national team exclusively. Manage national call-ups in the National Team tab.'
                )}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('national')}
                  className="px-4 py-2.5 min-h-[40px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  {tx('代表招集・データベースへ', 'Go to National Squad')}
                </button>
              </div>
            </div>
          )
        )}

        {activeTab === 'scout' && (
          gameState.userClubId ? (
            <ScoutTab
              state={gameState}
              onUpdateState={(ns) => setGameState(ns)}
            />
          ) : (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-6 text-center space-y-4">
              <h3 className="text-lg font-bold text-white">
                {tx('ユース・高校スカウトはクラブ所属時に利用できます', 'Youth & School Scouting Requires a Club Role')}
              </h3>
              <p className="text-xs text-slate-400">
                {tx(
                  '代表専念モード中は代表チームの視察・招集が可能です。「クラブ・設定」タブからクラブのオファーを受諾するとスカウト網も再開されます。',
                  'Accept a club offer to resume domestic youth scouting, or use the National Team tab to scout eligible internationals.'
                )}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('national')}
                  className="px-4 py-2.5 min-h-[40px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  {tx('代表チーム画面へ', 'Go to National Team')}
                </button>
              </div>
            </div>
          )
        )}

        {activeTab === 'fixtures' && (
          <CompetitionsTab
            state={gameState}
            onOpenMatch={(f) => setActiveMatchFixture(f)}
            onUpdateState={(ns) => {
              saveGameState(ns);
              setGameState(ns);
            }}
            onOpenSeasonSummary={(seasonId) => {
              setGameState(prev => (prev ? { ...prev, pendingSeasonSummarySeasonId: seasonId } : prev));
            }}
            onSelectClub={(cid) => setInspectingClubId(cid)}
          />
        )}

        {activeTab === 'national' && (
          <NationalTeamTab
            state={gameState}
            onUpdateState={(ns) => {
              saveGameState(ns);
              setGameState(ns);
            }}
            onOpenMatch={(f) => setActiveMatchFixture(f)}
            onSelectPlayer={(p) => setInspectingPlayer(p)}
          />
        )}

        {activeTab === 'club' && (
          <ManagerCareerTab
            state={gameState}
            onUpdateState={(ns) => {
              saveGameState(ns);
              setGameState(ns);
            }}
            onPromoteYouth={handlePromoteYouth}
            onRequestReset={handleOpenResetModal}
            onResetCareer={handleOpenResetModal}
            onReplayTutorial={() => setShowTutorial(true)}
            onOpenSeasonSummary={(seasonId) => {
              setGameState(prev => (prev ? { ...prev, pendingSeasonSummarySeasonId: seasonId } : prev));
            }}
            initialSubSection={clubSubSection}
          />
        )}
        </Suspense>
        </ErrorBoundary>
      </main>

      {/* Ergonomic Bottom Thumb Bar */}
      <ErrorBoundary fallbackTitle={tx('ナビゲーションバー表示エラー', 'Navigation Bar Error', 'Error de Barra de Navegación')} resetLabel={tx('ホームへ', 'Go Home', 'Ir al Inicio')}>
        <BottomTabBar
          activeTab={activeTab}
          activeClubSubSection={clubSubSection}
          onChangeTab={(t) => setActiveTab(t)}
          onOpenClubSection={(sub) => {
            setClubSubSection(sub);
            setActiveTab('club');
          }}
          onOpenSmartphone={() => setShowSmartphone(true)}
          unreadSmartphoneCount={unreadSmartphoneCountShell}
          unreadNewsCount={0}
          pendingNationalOffersCount={(gameState.nationalOffers || []).filter(o => o.status === 'pending').length}
          hasMatchToday={
            gameState.fixtures.some(
              f =>
                f.date === gameState.currentDate &&
                Boolean(gameState.userClubId) &&
                (f.homeClubId === gameState.userClubId || f.awayClubId === gameState.userClubId) &&
                f.status === 'upcoming'
            ) ||
            Boolean(
              gameState.nationalManager?.status === 'active' &&
                (gameState.nationalFixtures || []).some(
                  f =>
                    f.date === gameState.currentDate &&
                    f.status === 'upcoming' &&
                    (f.isUserMatch ||
                      f.homeNationCode === gameState.nationalManager?.activeNationCode ||
                      f.awayNationCode === gameState.nationalManager?.activeNationCode)
                )
            )
          }
          hasNationalBadge={Boolean(
            (gameState.nationalOffers || []).some(o => o.status === 'pending') ||
              (gameState.nationalInterviews || []).some(i => i.status === 'pending') ||
              (gameState.nationalManager?.status === 'active' &&
                (gameState.nationalFixtures || []).some(
                  f =>
                    f.date === gameState.currentDate &&
                    f.status === 'upcoming' &&
                    (f.isUserMatch ||
                      f.homeNationCode === gameState.nationalManager?.activeNationCode ||
                      f.awayNationCode === gameState.nationalManager?.activeNationCode)
                ))
          )}
        />
      </ErrorBoundary>

      {/* MATCH SIMULATION MODAL */}
      {activeMatchFixture && (
        <ErrorBoundary
          fallbackTitle={tx('試合画面の表示中にエラーが発生しました', 'Match Screen Error', 'Error en la Pantalla de Partido')}
          resetLabel={tx('試合画面を閉じて戻る', 'Close Match View', 'Cerrar Partido')}
          onResetView={() => setActiveMatchFixture(null)}
        >
          <Suspense fallback={renderLazyFallback()}>
            <MatchSimulationView
              fixture={activeMatchFixture}
              state={gameState}
              onUpdateTactics={(nextTactics) => {
                if (activeMatchFixture.isNationalTeamMatch) {
                  setGameState(updateNationalTeamTactics(gameState, nextTactics));
                } else {
                  handleUpdateTactics(nextTactics);
                }
              }}
              onPersistLiveMatch={(snapshot, immediateDb) => {
                // Persist ONLY to lightweight live-match IDB slot; never mutate full-world gameState or trigger 30MB+ DB clones mid-match
                if (immediateDb || snapshot === null) {
                  void writeLiveMatchSnapshotToIDB(snapshot).catch(() => {});
                }
              }}
              onFinishMatch={handleFinishMatch}
              onOpenPressConference={(f) => {
                setActivePressFixture(f);
                setActiveMatchFixture(null);
              }}
              onChangeMatchViewMode={(mode: MatchViewingMode) => {
                setGameState(prev => {
                  if (!prev) return prev;
                  const next = { ...prev, matchViewMode: mode };
                  saveGameState(next);
                  return next;
                });
              }}
              onClose={() => setActiveMatchFixture(null)}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* UNEXPECTED EVENTS MODAL */}
      {activeAutoDialog === 'unexpected_event' && gameState.activeUnexpectedEvent && !gameState.activeUnexpectedEvent.resolvedChoiceId && (
        <ErrorBoundary
          fallbackTitle={tx('イベント画面の表示エラー', 'Event Screen Error', 'Error en la Pantalla de Evento')}
          resetLabel={tx('閉じる', 'Close', 'Cerrar')}
          onResetView={() =>
            setGameState({ ...gameState, activeUnexpectedEvent: null })
          }
        >
          <Suspense fallback={null}>
            <UnexpectedEventModal
              event={gameState.activeUnexpectedEvent}
              onSelectChoice={(eventId, choiceId) => {
                const next = resolveUnexpectedEvent(gameState, eventId, choiceId);
                saveGameState(next);
                setGameState(next);
              }}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* POST-MATCH PRESS CONFERENCE MODAL */}
      {activeAutoDialog === 'press_conference' && activePressFixture && (
        <ErrorBoundary
          fallbackTitle={tx('記者会見画面の表示エラー', 'Press Conference Error', 'Error en Rueda de Prensa')}
          resetLabel={tx('閉じる', 'Close', 'Cerrar')}
          onResetView={() => {
            setActivePressFixture(null);
            setActiveMatchFixture(null);
          }}
        >
          <Suspense fallback={null}>
            <PressConferenceModal
              fixture={activePressFixture}
              state={gameState}
              onComplete={handlePressComplete}
              onClose={() => {
                setActivePressFixture(null);
                setActiveMatchFixture(null);
              }}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* PLAYER DETAILS INSPECTOR MODAL */}
      {inspectingPlayer && (() => {
        const liveInspectingPlayer = gameState.players[inspectingPlayer.id] || inspectingPlayer;
        return (
        <ErrorBoundary
          fallbackTitle={tx('選手詳細画面の表示エラー', 'Player Details Error', 'Error de Ficha del Jugador')}
          resetLabel={tx('閉じる', 'Close', 'Cerrar')}
          onResetView={() => setInspectingPlayer(null)}
        >
        <Suspense fallback={null}>
        <PlayerDetailModal
          player={liveInspectingPlayer}
          club={stateClubForPlayer(gameState, liveInspectingPlayer.clubId)}
          userClub={gameState.userClubId ? gameState.clubs[gameState.userClubId] : null}
          manager={gameState.manager}
          standings={gameState.standings}
          tournaments={gameState.tournaments}
          clubs={gameState.clubs}
          transferHistory={gameState.transferHistory}
          isUserPlayer={liveInspectingPlayer.clubId === gameState.userClubId}
          isShortlisted={Boolean(
            (gameState.shortlistPlayerIds && gameState.shortlistPlayerIds.includes(liveInspectingPlayer.id)) || liveInspectingPlayer.isOnShortlist
          )}
          hasDeclaredInterest={Boolean(
            (gameState.declaredInterestPlayerIds && gameState.declaredInterestPlayerIds.includes(liveInspectingPlayer.id)) || liveInspectingPlayer.userDeclaredInterest
          )}
          onToggleShortlist={(pId) => {
            const currentList = gameState.shortlistPlayerIds || [];
            const isNowIn = !currentList.includes(pId);
            const nextList = isNowIn ? [...currentList, pId] : currentList.filter(id => id !== pId);
            const target = gameState.players[pId];
            const updatedPlayers = target ? { ...gameState.players, [pId]: { ...target, isOnShortlist: isNowIn } } : gameState.players;
            let nextState: GameWorldState = {
              ...gameState,
              shortlistPlayerIds: nextList,
              players: updatedPlayers
            };
            if (isNowIn && target && Math.random() < 0.45) {
              nextState = upsertTransferRumorAndPost(nextState, {
                scenario: 'shortlist_target',
                player: updatedPlayers[pId],
                otherClub: nextState.clubs[target.clubId] || null,
                estimatedFee: target.marketValue
              });
            }
            setGameState(nextState);
            if (inspectingPlayer.id === pId) {
              setInspectingPlayer(updatedPlayers[pId] || inspectingPlayer);
            }
          }}
          onDeclareInterest={(pId) => {
            const currentDeclared = gameState.declaredInterestPlayerIds || [];
            if (currentDeclared.includes(pId)) return;
            const target = gameState.players[pId];
            if (!target) return;
            const boost = 15;
            const updatedInterest = Math.min(100, (target.clubInterestScore || 50) + boost);
            const updatedPlayers = {
              ...gameState.players,
              [pId]: {
                ...target,
                userDeclaredInterest: true,
                clubInterestScore: updatedInterest
              }
            };
            const userClub = gameState.userClubId ? gameState.clubs[gameState.userClubId] : null;
            const nextNews: NewsItem[] = [
              {
                id: `news_decl_${Date.now()}`,
                headline: `【獲得関心】${userClub?.name || '自クラブ'}が${target.name}への強い獲得関心を公に表明！`,
                body: `${gameState.manager.name}監督は記者会見で「${target.name}は我々のフットボール哲学に完璧に合致する素晴らしいタレントだ」と公言しました。`,
                date: gameState.currentDate,
                category: 'transfer',
                importance: 'medium'
              },
              ...gameState.news
            ];
            let nextState: GameWorldState = {
              ...gameState,
              declaredInterestPlayerIds: [...currentDeclared, pId],
              players: updatedPlayers,
              news: nextNews
            };
            nextState = upsertTransferRumorAndPost(nextState, {
              scenario: 'linked_rumor',
              player: updatedPlayers[pId],
              otherClub: nextState.clubs[target.clubId] || null,
              estimatedFee: target.marketValue
            });
            setGameState(nextState);
            setInspectingPlayer(updatedPlayers[pId]);
          }}
          onToggleTransferList={handleToggleTransferList}
          onToggleLoanList={handleToggleLoanList}
          onExerciseBuyOption={handleExerciseBuyOption}
          onUpdateShirtNumber={(playerId, newNumber, forceSwap) => {
            if (!gameState || !gameState.userClubId) return { success: false, message: 'クラブ未所属です' };
            const res = updatePlayerShirtNumber(gameState.players, gameState.clubs, gameState.userClubId, playerId, newNumber, forceSwap);
            if (res.success) {
              setGameState({
                ...gameState,
                players: res.updatedPlayers
              });
              if (inspectingPlayer.id === playerId) {
                setInspectingPlayer(res.updatedPlayers[playerId]);
              }
            }
            return res;
          }}
          onRecommendRetirement={(playerId) => {
            if (!gameState) return { accepted: false, message: 'ゲーム状態が無効です' };
            const p = gameState.players[playerId];
            if (!p) return { accepted: false, message: '選手が見つかりません' };

            const acceptProb = p.age >= 33 ? 0.85 : p.age >= 29 ? 0.45 : 0.15;
            const isAccepted = Math.random() < acceptProb;

            if (isAccepted) {
              const updatedPlayer: Player = {
                ...p,
                isRetired: true,
                retirementAnnounced: true,
                retirementDate: gameState.currentDate,
                retirementReason: `度重なる重傷（${p.injuryType || '長期離脱'}）に伴う現役引退`,
                squadStatus: 'OUT_OF_SQUAD'
              };
              const userClub = gameState.userClubId ? gameState.clubs[gameState.userClubId] : null;
              const retirementNews: NewsItem = {
                id: `news_retire_inj_${Date.now()}`,
                date: gameState.currentDate,
                headline: `【現役引退】${p.name}が度重なる怪我と戦い抜いた末、現役引退を表明`,
                body: `${userClub?.name}所属の${p.name}（${p.age}歳）が、クラブ・監督との面談を経て現役引退を正式に決断しました。${gameState.manager.name}監督は「彼のこれまでの献身と勇気ある戦いに最大の敬意を表する」とコメントしています。`,
                category: 'board',
                relatedClubId: userClub?.id,
                relatedPlayerId: p.id,
                importance: 'high'
              };
              setGameState({
                ...gameState,
                players: {
                  ...gameState.players,
                  [playerId]: updatedPlayer
                },
                news: [retirementNews, ...gameState.news].slice(0, 100)
              });
              setInspectingPlayer(updatedPlayer);
              return {
                accepted: true,
                message: tx(
                  `${p.name}選手は熟考の末、監督の言葉を受け入れて現役引退を決断しました。クラブのレジェンドとして功績が称えられます。`,
                  `After careful reflection, ${p.name} accepted your advice and decided to retire as a respected club legend.`,
                  `Tras reflexionar, ${p.name} aceptó tus palabras y decidió retirarse con todos los honores del club.`
                )
              };
            } else {
              return {
                accepted: false,
                message: tx(
                  `${p.name}選手は「まだピッチを諦めたくない。過酷なリハビリを乗り越えて必ず復帰してみせる」と語り、現役続行への強い意志を示しました。`,
                  `${p.name} insisted: "I'm not ready to give up on the pitch yet. I will overcome rehab and return stronger."`,
                  `${p.name} respondió: "No quiero rendirme todavía. Superaré la rehabilitación y volveré al campo."`
                )
              };
            }
          }}
          onTerminateContract={(playerId) => {
            if (!gameState) return { success: false, message: 'ゲーム状態が無効です' };
            const res = terminatePlayerContract(gameState, playerId);
            if (res.success) {
              setGameState(res.updatedState);
              if (res.updatedState.players[playerId]) {
                setInspectingPlayer(res.updatedState.players[playerId]);
              }
            }
            return { success: res.success, message: res.message };
          }}
          onRenewContract={(playerId, offeredWage, offeredYears) => {
            if (!gameState) return { status: 'rejected' as const, message: 'ゲーム状態が無効です' };
            const res = applyContractRenewal(gameState, playerId, offeredWage, offeredYears);
            if (res.status === 'accepted') {
              saveGameState(res.updatedState);
              setGameState(res.updatedState);
              if (res.updatedState.players[playerId]) {
                setInspectingPlayer(res.updatedState.players[playerId]);
              }
            }
            return {
              status: res.status,
              message: res.message,
              counterWage: res.counterWage,
              counterYears: res.counterYears
            };
          }}
          seasonalTerminationsUsed={gameState.seasonalTerminations?.[gameState.season] || 0}
          userClubGkCount={
            gameState.userClubId
              ? (gameState.clubs[gameState.userClubId]?.playerIds || []).filter(
                  id => gameState.players[id]?.position === 'GK'
                ).length
              : 0
          }
          onClose={() => setInspectingPlayer(null)}
        />
        </Suspense>
        </ErrorBoundary>
        );
      })()}

      {/* BALLON D'OR CEREMONY MODAL */}
      {activeAutoDialog === 'ballon_dor' && gameState?.activeBallonDorCeremony && (
        <ErrorBoundary
          fallbackTitle={tx('バロンドール授賞式の表示エラー', "Ballon d'Or Ceremony Error", 'Error en Ceremonia del Balón de Oro')}
          resetLabel={tx('閉じる', 'Close', 'Cerrar')}
          onResetView={() => setGameState({ ...gameState, activeBallonDorCeremony: null })}
        >
          <Suspense fallback={null}>
            <BallonDorCeremonyModal
              ceremony={gameState.activeBallonDorCeremony}
              onClose={() => {
                setGameState({
                  ...gameState,
                  activeBallonDorCeremony: null
                });
              }}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* CALENDAR SCHEDULE MODAL */}
      {showCalendar && gameState && (
        <ErrorBoundary
          fallbackTitle={tx('カレンダー画面の表示エラー', 'Calendar Screen Error', 'Error en el Calendario')}
          resetLabel={tx('閉じる', 'Close', 'Cerrar')}
          onResetView={() => setShowCalendar(false)}
        >
          <Suspense fallback={null}>
            <CalendarScheduleModal
              state={gameState}
              onFastForwardToDate={(targetDate) => {
                setShowCalendar(false);
                handleFastForward('target_date', { targetDate });
              }}
              onClose={() => setShowCalendar(false)}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* DAY PROGRESSION ALERT POPUP (Single queued dialog) */}
      {activeAutoDialog === 'day_alert' && dayAlertQueue[0] && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm animate-in fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="day-alert-title"
        >
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
              <button
                type="button"
                onClick={dismissActiveDayAlert}
                aria-label={tx('通知を閉じる', 'Close notification', 'Cerrar notificación')}
                className="absolute top-3.5 right-3.5 min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2.5 text-blue-400 pr-10">
                <Bell className="w-5 h-5 text-blue-400 shrink-0" />
                <h4 id="day-alert-title" className="text-base font-bold text-white">
                  {tx('日程進行 注目イベント通知', 'Schedule & Event Update', 'Notificación de Calendario')}
                </h4>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {localizeDynamicText(dayAlertQueue[0], language)}
              </p>
              <div className="text-right pt-2">
                <button
                  type="button"
                  onClick={dismissActiveDayAlert}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm cursor-pointer"
                >
                  {tx('確認して再開', 'Acknowledge & Continue', 'Confirmar y Continuar')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SMARTPHONE HUB MODAL */}
      {showSmartphone && gameState && (
        <ErrorBoundary
          fallbackTitle={tx('スマホ画面の表示中にエラーが発生しました', 'Smartphone Screen Error', 'Error en el Smartphone')}
          resetLabel={tx('スマホを閉じる', 'Close Phone', 'Cerrar Teléfono')}
          onResetView={() => setShowSmartphone(false)}
        >
          <Suspense fallback={null}>
            <SmartphoneModal
              state={gameState}
              onUpdateState={(ns) => {
                saveGameState(ns);
                setGameState(ns);
              }}
              onOpenTeamHub={() => setShowTeamHub(true)}
              onClose={() => setShowSmartphone(false)}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* TEAM HUB MODAL */}
      {showTeamHub && gameState && Boolean(gameState.userClubId) && (
        <ErrorBoundary
          fallbackTitle={tx('チームハブの表示エラー', 'Team Hub Display Error', 'Error en Centro de Equipo')}
          resetLabel={tx('閉じる', 'Close', 'Cerrar')}
          onResetView={() => setShowTeamHub(false)}
        >
          <Suspense fallback={null}>
            <TeamHubModal
              state={gameState}
              onUpdateState={(ns) => {
                saveGameState(ns);
                setGameState(ns);
              }}
              onInspectPlayer={(p) => setInspectingPlayer(p)}
              onOpenBatchRenewal={() => {
                setShowTeamHub(false);
                setShowContractRenewalModal(true);
              }}
              onClose={() => setShowTeamHub(false)}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* BATCH CONTRACT RENEWAL MODAL */}
      {showContractRenewalModal && gameState && Boolean(gameState.userClubId) && (
        <ErrorBoundary
          fallbackTitle={tx('契約一括更新の表示エラー', 'Batch Renewal Error')}
          resetLabel={tx('閉じる', 'Close')}
          onResetView={() => setShowContractRenewalModal(false)}
        >
          <Suspense fallback={null}>
            <ContractRenewalModal
              state={gameState}
              onUpdateState={(ns) => {
                saveGameState(ns);
                setGameState(ns);
              }}
              onInspectPlayer={(p) => {
                setShowContractRenewalModal(false);
                setInspectingPlayer(p);
              }}
              onClose={() => setShowContractRenewalModal(false)}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* CLUB SQUAD INSPECTOR MODAL */}
      {inspectingClubId && gameState && gameState.clubs[inspectingClubId] && (
        <ErrorBoundary
          fallbackTitle={tx('クラブ所属選手一覧の表示エラー', 'Club Squad Display Error')}
          resetLabel={tx('閉じる', 'Close')}
          onResetView={() => setInspectingClubId(null)}
        >
          <Suspense fallback={null}>
            <ClubSquadModal
              club={gameState.clubs[inspectingClubId]}
              state={gameState}
              isTopModal={!inspectingPlayer}
              onSelectPlayer={(p) => setInspectingPlayer(p)}
              onClose={() => setInspectingClubId(null)}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* TRANSFER INTERVIEW MODAL */}
      {activeAutoDialog === 'transfer_interview' && activeTransferInterview && gameState && (
        <ErrorBoundary
          fallbackTitle={tx('移籍交渉面談の表示エラー', 'Transfer Interview Error', 'Error en Entrevista de Fichaje')}
          resetLabel={tx('閉じる', 'Close', 'Cerrar')}
          onResetView={() => setActiveTransferInterview(null)}
        >
          <Suspense fallback={null}>
            <TransferInterviewModal
              interview={activeTransferInterview}
              state={gameState}
              onUpdateState={(ns) => {
                saveGameState(ns);
                setGameState(ns);
              }}
              onClose={() => setActiveTransferInterview(null)}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* ASYNC FAST-FORWARD PROGRESS MODAL */}
      {ffProgress && ffProgress.isOpen && (
        <FastForwardProgressModal
          isOpen={ffProgress.isOpen}
          currentDate={ffProgress.currentDate}
          targetDate={ffProgress.targetDate}
          targetType={ffProgress.targetType}
          daysProcessed={ffProgress.daysProcessed}
          estimatedTotalDays={ffProgress.estimatedTotalDays}
          logs={ffProgress.logs}
          isStopping={ffProgress.isStopping}
          onStop={() => {
            stopFastForwardRef.current = true;
            setFfProgress(prev => (prev ? { ...prev, isStopping: true } : prev));
          }}
        />
      )}

      {/* FIRST-WEEK INTERACTIVE TUTORIAL OVERLAY */}
      <TutorialOverlay
        isOpen={showTutorial}
        onComplete={markTutorialDone}
        onSkip={markTutorialDone}
        onNavigateTab={(tab) => setActiveTab(tab)}
      />

      {/* GLOBAL RESET CONFIRMATION MODAL (Root Level to prevent clipping & z-index issues) */}
      {showResetConfirmModal && (
        <Suspense fallback={null}>
          <ResetConfirmationModal
            isOpen={showResetConfirmModal}
            state={gameState}
            onClose={() => setShowResetConfirmModal(false)}
            onConfirm={handleExecuteResetCareer}
          />
        </Suspense>
      )}

      {/* SEASON SUMMARY MODAL (Auto-shown at end of season & revistable from Competitions/Career) */}
      {activeAutoDialog === 'season_summary' &&
        gameState.pendingSeasonSummarySeasonId &&
        gameState.seasonSummaries?.[gameState.pendingSeasonSummarySeasonId] && (
          <ErrorBoundary
            fallbackTitle={tx('シーズン総括の表示エラー', 'Season Summary Error', 'Error de Resumen de Temporada')}
            resetLabel={tx('閉じる', 'Close', 'Cerrar')}
            onResetView={() =>
              setGameState(prev => (prev ? { ...prev, pendingSeasonSummarySeasonId: null } : prev))
            }
          >
            <Suspense fallback={null}>
              <SeasonSummaryModal
                summary={gameState.seasonSummaries[gameState.pendingSeasonSummarySeasonId]}
                state={gameState}
                onClose={() => {
                  setGameState(prev => {
                    if (!prev) return prev;
                    const next = { ...prev, pendingSeasonSummarySeasonId: null };
                    saveGameState(next);
                    return next;
                  });
                }}
              />
            </Suspense>
          </ErrorBoundary>
        )}

      {/* NEXT-DAY TRANSITION OVERLAY (Skippable, ON/OFF in Settings) */}
      <DayTransitionOverlay
        summary={dayTransitionSummary}
        onDismiss={() => setDayTransitionSummary(null)}
      />

      </div>
    </div>
  );
}

function stateClubForPlayer(state: GameWorldState, clubId: string) {
  return state.clubs[clubId] || null;
}
