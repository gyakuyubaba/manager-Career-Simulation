import React, { useState, useEffect, useRef } from 'react';
import { 
  GameWorldState, 
  ManagerProfile, 
  MatchFixture, 
  Player, 
  TeamTactics, 
  NewsItem, 
  YouthProspect,
  Club,
  TransferInterviewRequest
} from './types/game';
import { 
  createNewGameWorld, 
  getInitialClubOffers, 
  appointUserToClub, 
  loadGameState, 
  saveGameState, 
  clearGameState,
  resetGameWorldToInitial,
  loadGameFromStorage,
  saveGameToStorage,
  clearAllGameStorage
} from './engine/gameState';
import { advanceOneDay, fastForwardUntil, FastForwardTargetType, applyMatchResultToWorld, simulatePendingAIFixturesForDate, advanceDeadlineHours } from './engine/dateEngine';
import { exerciseLoanBuyOption } from './engine/transferEngine';
import { updatePlayerShirtNumber } from './engine/dataValidator';
import { initializePlayerSkills } from './engine/skillEngine';
import { recalculateDynamicMarketValue, syncPlayerGkAttributes } from './engine/valuationEngine';
import { calculatePlayerPositionProficiency } from './data/playerPositionsHelper';
import { normalizeCompatiblePlaystyle } from './data/realPlayersDatabase';
import {
  generatePreSeasonInvitations,
  initializePreSeasonTournament,
  createPreSeasonScheduleNews
} from './engine/preSeasonEngine';
import { HeaderNav } from './components/HeaderNav';
import { BottomTabBar, MainTab } from './components/BottomTabBar';
import { ManagerCreationModal } from './components/ManagerCreationModal';
import { ClubOfferModal } from './components/ClubOfferModal';
import { ResetConfirmationModal } from './components/ResetConfirmationModal';
import { HomeDashboardTab } from './components/tabs/HomeDashboardTab';
import { TacticsSquadTab } from './components/tabs/TacticsSquadTab';
import { TransferMarketTab } from './components/tabs/TransferMarketTab';
import { ScoutTab } from './components/tabs/ScoutTab';
import { CompetitionsTab } from './components/tabs/CompetitionsTab';
import { NationalTeamTab } from './components/tabs/NationalTeamTab';
import { ManagerCareerTab } from './components/tabs/ManagerCareerTab';
import { MatchSimulationView } from './components/tabs/MatchSimulationView';
import { updateNationalTeamTactics } from './engine/nationalTeamEngine';
import { PressConferenceModal, CompletedInterviewRecord } from './components/tabs/PressConferenceModal';
import { PlayerDetailModal } from './components/PlayerDetailModal';
import { SackedDismissalModal } from './components/SackedDismissalModal';
import { UnexpectedEventModal } from './components/UnexpectedEventModal';
import { BallonDorCeremonyModal } from './components/common/BallonDorCeremonyModal';
import { CalendarScheduleModal } from './components/common/CalendarScheduleModal';
import { SmartphoneModal } from './components/SmartphoneModal';
import { TeamHubModal } from './components/TeamHubModal';
import { TransferInterviewModal } from './components/tabs/TransferInterviewModal';
import { resolveUnexpectedEvent } from './engine/unexpectedEventsEngine';
import { cleanupOldClubNotificationsForClubChange, recordMatchSmartphoneUpdate } from './engine/smartphoneEngine';
import { upsertTransferRumorAndPost } from './engine/socialRumorEngine';
import { useI18n } from './i18n/LanguageContext';
import { localizeDynamicText } from './i18n/dynamicTranslator';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Bell, AlertCircle, CheckCircle, Database } from 'lucide-react';

export default function App() {
  const { language, setLanguage, tx } = useI18n();
  const [gameState, setGameState] = useState<GameWorldState | null>(null);
  const [isStorageReady, setIsStorageReady] = useState<boolean>(false);
  const [storageToast, setStorageToast] = useState<{ message: string; type: 'info' | 'success' | 'warn' } | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [clubSubSection, setClubSubSection] = useState<'academy_training' | 'career_trophies' | 'finance_board' | 'settings'>('academy_training');
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [showCalendar, setShowCalendar] = useState<boolean>(false);
  const finishingMatchIdRef = useRef<string | null>(null);

  // Modal overlays
  const [activeMatchFixture, setActiveMatchFixture] = useState<MatchFixture | null>(null);
  const [activePressFixture, setActivePressFixture] = useState<MatchFixture | null>(null);
  const [inspectingPlayer, setInspectingPlayer] = useState<Player | null>(null);
  const [dayAlertMessage, setDayAlertMessage] = useState<string | null>(null);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState<boolean>(false);
  const [showSmartphone, setShowSmartphone] = useState<boolean>(false);
  const [showTeamHub, setShowTeamHub] = useState<boolean>(false);
  const [activeTransferInterview, setActiveTransferInterview] = useState<TransferInterviewRequest | null>(null);

  // Initialize or load existing career safely from authoritative IndexedDB
  useEffect(() => {
    let isMounted = true;
    async function initCareerStorage() {
      try {
        const res = await loadGameFromStorage();
        if (!isMounted) return;
        if (res.state) {
          setGameState(res.state);
          if (res.state.settings?.language) {
            setLanguage(res.state.settings.language);
          }
          const savedLang = res.state.settings?.language || language;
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
  const handleManagerCreated = (profile: ManagerProfile, startMode: 'preseason' | 'midseason' = 'preseason') => {
    const newWorld = createNewGameWorld(profile, undefined, startMode);
    setGameState(newWorld);
  };

  // Step 2: Club Selection from 5 offers
  const handleClubSelected = (clubId: string) => {
    if (!gameState) return;
    const updated = appointUserToClub(gameState, clubId);
    setGameState(updated);
    setActiveTab('home');
  };

  // Date advance 1 day
  const handleAdvanceDay = () => {
    if (!gameState || isSimulating) return;

    setIsSimulating(true);
    try {
      const result = advanceOneDay(gameState);
      saveGameState(result.updatedState);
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
        setDayAlertMessage(
          tx(
            `⚽ 本日は試合日です（VS ${oppName}）。スタメンや戦術を確認の上、「試合を開始する」を押してください。`,
            `⚽ Matchday today (vs ${oppName}). Review your lineup and tactics, then press Start Match.`,
            `⚽ Hoy es día de partido (vs ${oppName}). Revisa tu alineación y táctica antes de iniciar.`
          )
        );
      } else if (result.stoppedReason) {
        setDayAlertMessage(result.stoppedReason);
      }
    } catch (err) {
      console.error('handleAdvanceDay error:', err);
      setDayAlertMessage(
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

  // Smart Fast Forward
  const handleFastForward = (type: FastForwardTargetType, options?: { targetDate?: string }) => {
    if (!gameState || isSimulating) return;

    setIsSimulating(true);
    try {
      const result = fastForwardUntil(gameState, type, options);
      saveGameState(result.updatedState);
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
        setDayAlertMessage(
          tx(
            `⚽ 試合当日に到着しました（VS ${oppName}）。スタメンや戦術を確認の上、「試合を開始する」を押してください。`,
            `⚽ Arrived on matchday (vs ${oppName}). Review your lineup and tactics, then press Start Match.`,
            `⚽ Llegaste al día de partido (vs ${oppName}). Revisa tu alineación y táctica antes de iniciar.`
          )
        );
      } else if (result.stoppedReason) {
        setDayAlertMessage(result.stoppedReason);
      }
    } catch (err) {
      console.error('handleFastForward error:', err);
      setDayAlertMessage(
        tx(
          '期間スキップ中に問題が発生しましたが、進行状況は安全に保持されています。',
          'An error occurred during fast-forward. Your progression state was safely preserved.',
          'Ocurrió un error al avanzar rápido. Tu progreso ha sido conservado.'
        )
      );
    } finally {
      setIsSimulating(false);
    }
  };

  // Update Tactics
  const handleUpdateTactics = (tactics: TeamTactics) => {
    if (!gameState) return;
    setGameState({
      ...gameState,
      tactics,
      autoSubstitutionEnabled:
        tactics.autoSubstitutionEnabled ?? gameState.autoSubstitutionEnabled ?? true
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

    setDayAlertMessage(
      `「${chosenInvitation.name}」への参戦が決定しました！グループステージ3試合を戦い、組首位で一発決勝進出・優勝賞金€${champM}Mを目指しましょう。`
    );
  };

  // Post match completion (strictly idempotent & crash-isolated)
  const handleFinishMatch = (updatedFixture: MatchFixture, updatedPlayers: Record<string, Player>) => {
    if (!gameState || !updatedFixture?.id) return;

    if (
      finishingMatchIdRef.current === updatedFixture.id ||
      (gameState.processedMatchIds || []).includes(updatedFixture.id)
    ) {
      return;
    }

    finishingMatchIdRef.current = updatedFixture.id;
    try {
      // 1. Apply single authoritative MATCH_RESULT update (club or national team)
      const stateWithMatchResult = applyMatchResultToWorld(gameState, updatedFixture, updatedPlayers);

      // 2. Simulate all other scheduled AI fixtures up to match date cleanly
      let stateWithAllMatches = stateWithMatchResult;
      try {
        stateWithAllMatches = simulatePendingAIFixturesForDate(
          stateWithMatchResult,
          updatedFixture.date || gameState.currentDate
        );
      } catch (aiErr) {
        console.warn('Non-fatal AI fixture batch error on match finish:', aiErr);
      }

      try {
        stateWithAllMatches = recordMatchSmartphoneUpdate(stateWithAllMatches, updatedFixture);
      } catch (spErr) {
        console.warn('Non-fatal smartphone update error on match finish:', spErr);
      }

      saveGameState(stateWithAllMatches);
      saveGameToStorage(stateWithAllMatches).catch(() => {});
      setGameState(stateWithAllMatches);
    } catch (err) {
      console.error('Match finish error handled cleanly:', err);
      // Fallback: ensure the user's finished fixture score and player fatigue are still preserved safely
      const fallbackProcessed = Array.from(new Set([...(gameState.processedMatchIds || []), updatedFixture.id]));
      const fallbackState: GameWorldState = {
        ...gameState,
        processedMatchIds: fallbackProcessed,
        players: updatedPlayers || gameState.players,
        fixtures: gameState.fixtures.map(f =>
          f.id === updatedFixture.id ? { ...updatedFixture, status: 'finished', isResultApplied: true } : f
        )
      };
      saveGameState(fallbackState);
      saveGameToStorage(fallbackState).catch(() => {});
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

    const nextState: GameWorldState = {
      ...gameState,
      boardConfidence: Math.min(100, Math.max(10, gameState.boardConfidence + boardDelta)),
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

    const usedNums = new Set<number>(
      Object.values(gameState.players)
        .filter(p => p.clubId === gameState.userClubId && p.shirtNumber >= 1 && p.shirtNumber <= 99)
        .map(p => p.shirtNumber)
    );
    const isGK = prospect.position === 'GK';
    const preferredPool = isGK
      ? [12, 13, 22, 23, 31, 32, 33, 40, 41, 49, 50, ...Array.from({ length: 69 }, (_, i) => i + 31)]
      : [...Array.from({ length: 70 }, (_, i) => i + 30), ...Array.from({ length: 18 }, (_, i) => i + 12), ...Array.from({ length: 10 }, (_, i) => i + 2)];
    const assignedShirtNumber = preferredPool.find(n => !usedNums.has(n)) ?? 38;

    const newPlayerId = `promoted_${prospect.id}_${Date.now()}`;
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
      age: prospect.age,
      birthDate: prospect.birthDate || `${2026 - prospect.age}-08-10`,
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
      marketValue: 2500000,
      wage: 8000,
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
      syncPlayerGkAttributes(initializePlayerSkills(draftPlayer)),
      gameState.currentDate,
      'アカデミー昇格'
    );

    const updatedPlayers = { ...gameState.players, [newPlayerId]: newPlayer };
    const updatedClubs = {
      ...gameState.clubs,
      [userClub.id]: {
        ...userClub,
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
      body: `下部組織から逸材がトップチーム入り。${prospect.position}の${prospect.name}（${prospect.age}歳・背番号${assignedShirtNumber}）がプロ契約を締結しました。指揮官は「将来を担う偉大なタレント」と太鼓判を押しています。`,
      category: 'youth',
      relatedClubId: userClub.id,
      relatedPlayerId: newPlayerId,
      importance: 'medium'
    };

    setGameState({
      ...gameState,
      clubs: updatedClubs,
      players: updatedPlayers,
      youthAcademy: updatedYouth,
      news: [promoteNews, ...gameState.news]
    });

    setDayAlertMessage(`【昇格完了】${prospect.name}（#${assignedShirtNumber}）がトップチームに登録されました！`);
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
      setDayAlertMessage(res.message);
    } else {
      setDayAlertMessage(res.message);
    }
  };

  // Complete Career Reset with Automated Verification (Requirements 9-13)
  const handleExecuteResetCareer = (): { success: boolean; error?: string } => {
    // 1. Run automated verification & reset
    const result = resetGameWorldToInitial();
    if (!result.success) {
      console.error('Reset verification failed:', result.error);
      return { success: false, error: result.error || '初期化データ検証に失敗しました。' };
    }

    // 2. Clear all active modals and alerts
    setActiveMatchFixture(null);
    setActivePressFixture(null);
    setInspectingPlayer(null);
    setDayAlertMessage(null);
    setShowSmartphone(false);
    setShowTeamHub(false);
    setActiveTab('home');

    // 3. Clear memory state & storage (creates pre-reset safety backup in IndexedDB first)
    clearAllGameStorage().catch(err => console.error('Error during storage clear:', err));
    clearGameState();
    setGameState(null);

    return { success: true };
  };

  // Direct trigger
  const handleOpenResetModal = () => {
    setShowResetConfirmModal(true);
  };

  // PHASE 0: STORAGE INITIALIZING (Prevents premature ManagerCreationModal or overwriting existing save)
  if (!isStorageReady) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6">
        <div className="flex flex-col items-center max-w-sm text-center space-y-4 animate-in fade-in">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
            <Database className="w-6 h-6 text-emerald-400 animate-pulse" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-white tracking-wide">キャリアデータ読み込み中</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              IndexedDB永続ストレージおよびセーブバックアップ世代を照会しています...
            </p>
          </div>
          <div className="w-48 h-1 bg-slate-800 rounded-full overflow-hidden">
            <div className="w-full h-full bg-emerald-500 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  // PHASE 1: NO GAME STATE YET -> CREATE MANAGER (User explicitly initiates)
  if (!gameState) {
    return (
      <ErrorBoundary fullScreen fallbackTitle="監督作成画面の表示中にエラーが発生しました">
        <ManagerCreationModal onComplete={handleManagerCreated} />
      </ErrorBoundary>
    );
  }

  // PHASE 1.5: SACKED STATE -> SHOW FORMAL DISMISSAL MODAL THEN RE-OFFER 5 CLUBS (仕様：監督解任したら、また5クラブからオファーが来る)
  if (gameState.isSacked) {
    return (
      <ErrorBoundary fullScreen fallbackTitle="解任通知画面の表示中にエラーが発生しました">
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
            const transitioned = cleanupOldClubNotificationsForClubChange(
              {
                ...gameState,
                userClubId: null, // Transitions immediately to PHASE 2: ClubOfferModal with 5 offers!
                isManagerFreeAgent: false,
                isSacked: false,
                boardConfidence: 85,
                fanApproval: 80,
                consecutiveLosses: 0,
                consecutiveWinless: 0,
                clubs: updatedClubs,
                news: [sackedNews, ...gameState.news]
              },
              oldClubId,
              null
            );
            setGameState(transitioned);
          }}
        />
      </ErrorBoundary>
    );
  }

  // PHASE 2: MANAGER CREATED, BUT NO CLUB SELECTED -> SHOW 5 OFFERS (Allow sole National Team managers & free agents to stay in main UI)
  if (!gameState.userClubId && !gameState.isManagerFreeAgent && gameState.nationalManager?.status !== 'active') {
    const offers = getInitialClubOffers(gameState.clubs, gameState.manager);
    return (
      <ErrorBoundary fullScreen fallbackTitle="クラブ選択画面の表示中にエラーが発生しました">
        <ClubOfferModal 
          manager={gameState.manager} 
          offers={offers} 
          clubs={gameState.clubs}
          players={gameState.players}
          onSelectClub={handleClubSelected}
          onBackToManagerCreation={() => {
            clearGameState();
            setGameState(null);
          }}
        />
      </ErrorBoundary>
    );
  }

  // PHASE 3: MAIN FOOTBALL MANAGER INTERFACE
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      
      {/* Top Bar Navigation */}
      <ErrorBoundary fallbackTitle={tx('ヘッダー表示エラー', 'Header Display Error', 'Error de Encabezado')} resetLabel={tx('再表示', 'Reload View', 'Recargar')}>
        <HeaderNav
          state={gameState}
          onAdvanceDay={handleAdvanceDay}
          onFastForward={handleFastForward}
          onOpenCalendar={() => setShowCalendar(true)}
          onAdvanceDeadlineHours={(hours) => {
            if (!gameState || isSimulating) return;
            setIsSimulating(true);
            try {
              const res = advanceDeadlineHours(gameState, hours);
              saveGameState(res.updatedState);
              setGameState(res.updatedState);
              if (res.isFinished) {
                setDayAlertMessage(
                  tx(
                    '移籍市場のデッドラインデイが終了しました！全移籍ウィンドウがクローズされました。',
                    'Transfer Deadline Day has ended! All transfer windows are now closed.',
                    '¡Ha terminado el cierre de mercado! Todas las ventanas están cerradas.'
                  )
                );
              }
            } catch (err) {
              console.error('advanceDeadlineHours error:', err);
            } finally {
              setIsSimulating(false);
            }
          }}
          onRequestReset={handleOpenResetModal}
          onResetCareer={handleOpenResetModal}
          isSimulating={isSimulating}
        />
      </ErrorBoundary>

      {/* Storage & Backup Restoration Toast Banner */}
      {storageToast && (
        <div className="max-w-7xl mx-auto w-full px-3.5 sm:px-6 pt-3 animate-in fade-in">
          <div className={`p-3 rounded-2xl border flex items-center justify-between text-xs font-semibold ${
            storageToast.type === 'warn'
              ? 'bg-amber-950/70 border-amber-500/50 text-amber-200'
              : 'bg-emerald-950/70 border-emerald-500/50 text-emerald-200'
          }`}>
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{storageToast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setStorageToast(null)}
              className="text-slate-400 hover:text-white px-2 py-0.5 rounded cursor-pointer text-xs"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-3.5 sm:px-6 pt-4 pb-20">
        <ErrorBoundary resetKey={activeTab} onResetView={() => setActiveTab('home')}>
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
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-4">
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
                  className="px-4 py-2.5 min-h-[40px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  {tx('代表チーム戦術を開く', 'Open National Team Tactics')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('club')}
                  className="px-4 py-2.5 min-h-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs cursor-pointer whitespace-nowrap"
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
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-4">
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
                  className="px-4 py-2.5 min-h-[40px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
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
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-4">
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
                  className="px-4 py-2.5 min-h-[40px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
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
            initialSubSection={clubSubSection}
          />
        )}
        </ErrorBoundary>
      </main>

      {/* Ergonomic Bottom Thumb Bar */}
      <ErrorBoundary fallbackTitle={tx('ナビゲーションバー表示エラー', 'Navigation Bar Error', 'Error de Barra de Navegación')} resetLabel={tx('ホームへ', 'Go Home', 'Ir al Inicio')}>
        <BottomTabBar
          activeTab={activeTab}
          onChangeTab={(t) => setActiveTab(t)}
          unreadNewsCount={0}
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
            onFinishMatch={handleFinishMatch}
            onOpenPressConference={(f) => {
              setActivePressFixture(f);
              setActiveMatchFixture(null);
            }}
            onClose={() => setActiveMatchFixture(null)}
          />
        </ErrorBoundary>
      )}

      {/* UNEXPECTED EVENTS MODAL (Requirement 10: 「予期せぬ出来事」) */}
      {gameState.activeUnexpectedEvent && !gameState.activeUnexpectedEvent.resolvedChoiceId && (
        <ErrorBoundary
          fallbackTitle={tx('イベント画面の表示エラー', 'Event Screen Error', 'Error en la Pantalla de Evento')}
          resetLabel={tx('閉じる', 'Close', 'Cerrar')}
          onResetView={() =>
            setGameState({ ...gameState, activeUnexpectedEvent: null })
          }
        >
          <UnexpectedEventModal
            event={gameState.activeUnexpectedEvent}
            onSelectChoice={(eventId, choiceId) => {
              const next = resolveUnexpectedEvent(gameState, eventId, choiceId);
              saveGameState(next);
              setGameState(next);
            }}
          />
        </ErrorBoundary>
      )}

      {/* POST-MATCH PRESS CONFERENCE MODAL */}
      {activePressFixture && (
        <ErrorBoundary
          fallbackTitle={tx('記者会見画面の表示エラー', 'Press Conference Error', 'Error en Rueda de Prensa')}
          resetLabel={tx('閉じる', 'Close', 'Cerrar')}
          onResetView={() => {
            setActivePressFixture(null);
            setActiveMatchFixture(null);
          }}
        >
          <PressConferenceModal
            fixture={activePressFixture}
            state={gameState}
            onComplete={handlePressComplete}
            onClose={() => {
              setActivePressFixture(null);
              setActiveMatchFixture(null);
            }}
          />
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
        <PlayerDetailModal
          player={liveInspectingPlayer}
          club={stateClubForPlayer(gameState, liveInspectingPlayer.clubId)}
          userClub={gameState.userClubId ? gameState.clubs[gameState.userClubId] : null}
          manager={gameState.manager}
          standings={gameState.standings}
          tournaments={gameState.tournaments}
          clubs={gameState.clubs}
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
          onClose={() => setInspectingPlayer(null)}
        />
        </ErrorBoundary>
        );
      })()}

      {/* BALLON D'OR CEREMONY MODAL */}
      {gameState?.activeBallonDorCeremony && (
        <ErrorBoundary
          fallbackTitle={tx('バロンドール授賞式の表示エラー', "Ballon d'Or Ceremony Error", 'Error en Ceremonia del Balón de Oro')}
          resetLabel={tx('閉じる', 'Close', 'Cerrar')}
          onResetView={() => setGameState({ ...gameState, activeBallonDorCeremony: null })}
        >
          <BallonDorCeremonyModal
            ceremony={gameState.activeBallonDorCeremony}
            onClose={() => {
              setGameState({
                ...gameState,
                activeBallonDorCeremony: null
              });
            }}
          />
        </ErrorBoundary>
      )}

      {/* CALENDAR SCHEDULE MODAL */}
      {showCalendar && gameState && (
        <ErrorBoundary
          fallbackTitle={tx('カレンダー画面の表示エラー', 'Calendar Screen Error', 'Error en el Calendario')}
          resetLabel={tx('閉じる', 'Close', 'Cerrar')}
          onResetView={() => setShowCalendar(false)}
        >
          <CalendarScheduleModal
            state={gameState}
            onFastForwardToDate={(targetDate) => {
              setShowCalendar(false);
              handleFastForward('target_date', { targetDate });
            }}
            onClose={() => setShowCalendar(false)}
          />
        </ErrorBoundary>
      )}

      {/* DAY PROGRESSION ALERT POPUP */}
      {dayAlertMessage && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
              <div className="flex items-center gap-2.5 text-emerald-400">
                <Bell className="w-5 h-5 text-emerald-400" />
                <h4 className="text-base font-bold text-white">
                  {tx('日程進行 注目イベント通知', 'Schedule & Event Update', 'Notificación de Calendario')}
                </h4>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {localizeDynamicText(dayAlertMessage, language)}
              </p>
              <div className="text-right pt-2">
                <button
                  type="button"
                  onClick={() => setDayAlertMessage(null)}
                  className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer shadow-md shadow-emerald-500/20"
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
          <SmartphoneModal
            state={gameState}
            onUpdateState={(ns) => {
              saveGameState(ns);
              setGameState(ns);
            }}
            onOpenTeamHub={() => setShowTeamHub(true)}
            onClose={() => setShowSmartphone(false)}
          />
        </ErrorBoundary>
      )}

      {/* TEAM HUB MODAL */}
      {showTeamHub && gameState && Boolean(gameState.userClubId) && (
        <ErrorBoundary
          fallbackTitle="チームハブの表示エラー"
          resetLabel="閉じる"
          onResetView={() => setShowTeamHub(false)}
        >
          <TeamHubModal
            state={gameState}
            onUpdateState={(ns) => {
              saveGameState(ns);
              setGameState(ns);
            }}
            onInspectPlayer={(p) => setInspectingPlayer(p)}
            onClose={() => setShowTeamHub(false)}
          />
        </ErrorBoundary>
      )}

      {/* TRANSFER INTERVIEW MODAL */}
      {activeTransferInterview && gameState && (
        <ErrorBoundary
          fallbackTitle="移籍交渉面談の表示エラー"
          resetLabel="閉じる"
          onResetView={() => setActiveTransferInterview(null)}
        >
          <TransferInterviewModal
            interview={activeTransferInterview}
            state={gameState}
            onUpdateState={(ns) => {
              saveGameState(ns);
              setGameState(ns);
            }}
            onClose={() => setActiveTransferInterview(null)}
          />
        </ErrorBoundary>
      )}

      {/* GLOBAL RESET CONFIRMATION MODAL (Root Level to prevent clipping & z-index issues) */}
      <ResetConfirmationModal
        isOpen={showResetConfirmModal}
        onClose={() => setShowResetConfirmModal(false)}
        onConfirm={handleExecuteResetCareer}
      />

    </div>
  );
}

function stateClubForPlayer(state: GameWorldState, clubId: string) {
  return state.clubs[clubId] || null;
}
