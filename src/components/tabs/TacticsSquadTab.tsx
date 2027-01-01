import React, { useState, useMemo, useRef, useEffect } from 'react';
import { GameWorldState, TeamTactics, FormationName, Player, Position, NewsItem, AutoPlacementMode } from '../../types/game';
import { Shield, Users, Activity, Shuffle, Sliders, AlertCircle, AlertTriangle, ArrowLeftRight, CheckCircle2, Move, ZoomIn, ZoomOut, RotateCcw, Sparkles, Save, X } from 'lucide-react';
import { PlayerReplacementModal } from '../PlayerReplacementModal';
import { executePlayerReplacement, updatePlayerShirtNumber } from '../../engine/dataValidator';
import {
  getPositionFitOvr,
  FORMATION_TEMPLATES,
  updateTacticsFormation,
  syncCustomPositionsFromStarters,
  applyFreePlacementMove,
  resetFreePlacementToFormation,
  autoArrangeTacticsLineup,
  evaluateLineupConditionStatus,
  evaluateAllFormationsForSquad,
  type FormationRecommendation
} from '../../engine/tacticsEngine';
import { getPhilosophyAlignedTacticsForClub, getPreferredFormationBonus } from '../../data/tacticsHelper';
import { FatigueGauge, getPlayerStaminaPercent, getStaminaTier } from '../common/FatigueGauge';
import { AbstractPlayerAvatar, TacticalOverlaySVG, getContrastInkColor } from '../common/FootballVisuals';
import { useI18n } from '../../i18n/LanguageContext';
import { localizeRecoveryState } from '../../i18n/translations';
import { formatPlayerShortName } from '../../utils/playerNameFormat';
import { calculateDailyFatigueRecovery, daysBetweenDates, deduplicateNewsItems } from '../../engine/dateEngine';
import { getPlayablePositionsWithGrades, calculatePlayerPositionProficiency } from '../../data/playerPositionsHelper';
import { FormationPicker, CORE_22_FORMATIONS } from '../common/FormationPicker';
import { TacticalSlidersPanel } from '../common/TacticalSlidersPanel';
import {
  getInstructionAnchorSliders,
  resolveEffectiveSliders
} from '../../engine/tacticsSliders';
import { getSquadRegistrationQuotas, togglePlayerRegistration } from '../../engine/realismSystemsEngine';

const formatShirtTag = (n?: number): string => (n && n >= 1 && n <= 99 ? `#${n}` : '--');

interface Props {
  state: GameWorldState;
  onUpdateTactics: (tactics: TeamTactics) => void;
  onSelectPlayer: (player: Player) => void;
  onUpdateState?: (newState: GameWorldState) => void;
  onOpenTeamHub?: () => void;
}

const FORMATIONS: FormationName[] = [
  '4-3-3',
  '4-3-3 Holding',
  '4-3-3 Defensive',
  '4-3-3 Attacking',
  '4-2-3-1',
  '4-2-2-2',
  '4-4-2',
  '4-4-1-1',
  '4-1-4-1',
  '4-1-2-3',
  '4-1-3-2',
  '4-5-1',
  '4-3-1-2',
  '4-3-2-1',
  '4-2-4',
  '3-5-2',
  '3-4-3',
  '3-4-2-1',
  '3-4-1-2',
  '3-1-4-2',
  '3-2-4-1',
  '3-3-3-1',
  '5-3-2',
  '5-4-1',
  '5-2-3',
  '5-2-2-1',
  '5-3-1-1',
  // 変則フォーメーション (Requirement 10)
  '非対称4-3-3',
  '非対称4-2-3-1',
  'ダイヤモンド型4-4-2',
  'フラット型4-5-1',
  '2トップ＋トップ下型',
  '中央密集型',
  '両ウイング高位置型',
  '片側ウイング偏重型',
  // 名将・現代戦術モデル
  '3-2-2-3 (WM・ボックスMF)',
  '4-3-3 偽9番 (ゼロトップ)',
  '4-2-4 電撃カウンター型',
  '5-2-1-2 堅守速攻 (カテナチオ)',
  '3-3-3-1 全方位プレス (ビエルサ流)'
];

export const TacticsSquadTab: React.FC<Props> = ({ state, onUpdateTactics, onSelectPlayer, onUpdateState, onOpenTeamHub }) => {
  const { t, tx, tr, localizeStyle, language, localizePlayer } = useI18n();
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [pitchZoom, setPitchZoom] = useState<number>(100);
  const [replacingPlayer, setReplacingPlayer] = useState<Player | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'lineup' | 'instructions' | 'roles'>('lineup');
  const [benchLimitError, setBenchLimitError] = useState<string | null>(null);
  const [autoPlacementMode, setAutoPlacementMode] = useState<AutoPlacementMode>('balanced');
  const [showFormationPicker, setShowFormationPicker] = useState<boolean>(false);
  const [showTacticalOverlay, setShowTacticalOverlay] = useState<boolean>(true);
  const [showQuickSliders, setShowQuickSliders] = useState<boolean>(false);

  // Free Placement Mode & Cross-Device Pointer Drag State
  const pitchRef = useRef<HTMLDivElement | null>(null);
  const [freeDraftTactics, setFreeDraftTactics] = useState<TeamTactics | null>(null);
  const [draggingPlayerId, setDraggingPlayerId] = useState<string | null>(null);
  const dragMovedRef = useRef<boolean>(false);

  const placementMode: 'formation' | 'free' = (freeDraftTactics?.placementMode || state.tactics.placementMode || 'formation');

  useEffect(() => {
    setFreeDraftTactics(null);
    setDraggingPlayerId(null);
  }, [state.userClubId]);

  // Shirt number editing state
  const [editingShirtPlayer, setEditingShirtPlayer] = useState<Player | null>(null);
  const [shirtInputNumber, setShirtInputNumber] = useState<number>(1);
  const [shirtConflict, setShirtConflict] = useState<{
    targetPlayerId: string;
    conflictPlayer: Player;
    desiredNumber: number;
  } | null>(null);

  const handleShirtNumberChange = (playerId: string, newNumber: number, forceSwap: boolean = false) => {
    if (!state.userClubId) return;
    const res = updatePlayerShirtNumber(state.players, state.clubs, state.userClubId, playerId, newNumber, forceSwap);
    if (!res.success && res.conflictPlayer) {
      setShirtConflict({
        targetPlayerId: playerId,
        conflictPlayer: res.conflictPlayer,
        desiredNumber: newNumber
      });
      return;
    }
    if (res.success && onUpdateState) {
      onUpdateState({
        ...state,
        players: res.updatedPlayers
      });
      setToastMessage(tr(res.message));
      setTimeout(() => setToastMessage(null), 4000);
      setEditingShirtPlayer(null);
      setShirtConflict(null);
    }
  };

  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;
  const tactics = state.tactics;
  const boardTactics = freeDraftTactics || tactics;
  const isFreeDirty = Boolean(freeDraftTactics);

  const handleReplacementComplete = (newTactics: TeamTactics, updatedPlayers: Record<string, Player>, message: string) => {
    if (onUpdateState) {
      const uClub = state.userClubId ? state.clubs[state.userClubId] : undefined;
      onUpdateState({
        ...state,
        tactics: newTactics,
        players: updatedPlayers,
        ...(uClub
          ? {
              clubs: {
                ...state.clubs,
                [uClub.id]: {
                  ...uClub,
                  currentFormation: newTactics.formation,
                  tactics: newTactics
                }
              }
            }
          : {})
      });
    } else {
      onUpdateTactics(newTactics);
    }
    setToastMessage(tr(message));
    setTimeout(() => setToastMessage(null), 4500);
    setSelectedPlayerId(null);
  };

  // Media reaction when a key/star player is unexpectedly excluded to OUT_OF_SQUAD (Requirement 10)
  const triggerStarPlayerBenchOutSpeculation = (p: Player) => {
    if (!p || p.ovr < 80 || p.injury?.isInjured || p.injuryStatus === 'INJURED' || p.suspension?.isSuspended) {
      return;
    }
    const headlines = [
      `【現地報道】${p.name}、まさかのベンチ外。移籍を希望しているのではないかとの憶測も`,
      `【戦術の波紋】主力${p.name}がメンバー外。監督との関係に注目集まる`
    ];
    const bodies = [
      `本日のチーム発表で主力選手である${p.name}がベンチ外となったことが判明。負傷や累積警告などの公式発表がない中でのメンバー外宣告に対し、現地メディアやファンコミュニティでは「今夏の移籍を希望しているのではないか」「監督との関係悪化の可能性も」など様々な憶測が飛び交っています。`,
      `看板選手の${p.name}が登録外に。現地記者は「首脳陣との戦術的対立や関係悪化によるものの可能性がある。今後の起用法次第では退団報道が過熱するだろう」と報じています。`
    ];
    const chosenIdx = Math.floor(Math.random() * headlines.length);
    const speculationNews: NewsItem = {
      id: `news_speculation_${Date.now()}_${p.id}`,
      date: state.currentDate,
      headline: headlines[chosenIdx],
      body: bodies[chosenIdx],
      category: 'press',
      relatedClubId: state.userClubId || undefined,
      relatedPlayerId: p.id,
      importance: 'high'
    };
    if (onUpdateState) {
      onUpdateState({
        ...state,
        news: deduplicateNewsItems([speculationNews, ...state.news]).slice(0, 150)
      });
    }
  };

  // Swap between any two players (Requirement 1: スタメン同士・ベンチ・リザーブ間の確実な交換)
  const handleSwapBetween = (playerAId: string, playerBId: string) => {
    if (!playerAId || !playerBId) return;
    if (playerAId === playerBId) {
      setSelectedPlayerId(null);
      return;
    }
    setBenchLimitError(null);

    const pA = state.players[playerAId];
    const pB = state.players[playerBId];
    const starterA = tactics.lineup.starters.find(s => s.playerId === playerAId);
    const starterB = tactics.lineup.starters.find(s => s.playerId === playerBId);

    // CRITICAL REQUIREMENT: Prevent GK from being placed in an outfield starter slot (e.g. CB)
    if (starterA && starterB) {
      const isGkA = pA?.position === 'GK' || starterA.position === 'GK';
      const isGkB = pB?.position === 'GK' || starterB.position === 'GK';
      if (isGkA !== isGkB) {
        setBenchLimitError(
          tx(
            '【GK配置制限】GKとフィールドプレイヤーのスタメン直接入れ替えはできません。正GKはゴールマウス枠専任です。',
            '[GK Restriction] Cannot directly swap a GK and an outfield starter.',
            '[Restricción GK] No se puede intercambiar directamente un portero con un jugador de campo.'
          )
        );
        setSelectedPlayerId(null);
        return;
      }
    }
    if (starterA && !starterB) {
      if (pB?.position === 'GK' && starterA.position !== 'GK') {
        setBenchLimitError(
          tx(
            `【GK配置制限】${pB.name}選手はGKのため、フィールドプレイヤー枠（${starterA.position}等）には配置できません。正GK枠と交代してください。`,
            `[GK Restriction] ${pB.name} is a GK and cannot be placed in an outfield slot (${starterA.position}).`,
            `[Restricción GK] ${pB.name} es portero y no puede ocupar la posición ${starterA.position}.`
          )
        );
        setSelectedPlayerId(null);
        return;
      }
      if (pB?.position !== 'GK' && (starterA.position === 'GK' || pA?.position === 'GK')) {
        setBenchLimitError(
          tx(
            `【GK配置制限】${pB.name}選手はフィールドプレイヤーのため、GK枠には配置できません。控えGKを選択してください。`,
            `[GK Restriction] ${pB.name} is an outfield player and cannot be placed in the GK slot.`,
            `[Restricción GK] ${pB.name} es jugador de campo y no puede ir a la portería.`
          )
        );
        setSelectedPlayerId(null);
        return;
      }
    }
    if (starterB && !starterA) {
      if (pA?.position === 'GK' && starterB.position !== 'GK') {
        setBenchLimitError(
          tx(
            `【GK配置制限】${pA.name}選手はGKのため、フィールドプレイヤー枠（${starterB.position}等）には配置できません。正GK枠と交代してください。`,
            `[GK Restriction] ${pA.name} is a GK and cannot be placed in an outfield slot (${starterB.position}).`,
            `[Restricción GK] ${pA.name} es portero y no puede ocupar la posición ${starterB.position}.`
          )
        );
        setSelectedPlayerId(null);
        return;
      }
      if (pA?.position !== 'GK' && (starterB.position === 'GK' || pB?.position === 'GK')) {
        setBenchLimitError(
          tx(
            `【GK配置制限】${pA.name}選手はフィールドプレイヤーのため、GK枠には配置できません。控えGKを選択してください。`,
            `[GK Restriction] ${pA.name} is an outfield player and cannot be placed in the GK slot.`,
            `[Restricción GK] ${pA.name} es jugador de campo y no puede ir a la portería.`
          )
        );
        setSelectedPlayerId(null);
        return;
      }
    }

    const result = executePlayerReplacement(
      tactics,
      state.players,
      state.userClubId || '',
      playerAId,
      playerBId
    );

    if (!result.success) {
      setBenchLimitError(tr(result.message || '選手の入れ替えに失敗しました。'));
      return;
    }

    if (onUpdateState) {
      const uClub = state.userClubId ? state.clubs[state.userClubId] : undefined;
      onUpdateState({
        ...state,
        tactics: result.newTactics,
        players: result.updatedPlayers,
        ...(uClub
          ? {
              clubs: {
                ...state.clubs,
                [uClub.id]: {
                  ...uClub,
                  currentFormation: result.newTactics.formation,
                  tactics: result.newTactics
                }
              }
            }
          : {})
      });
    } else {
      onUpdateTactics(result.newTactics);
    }

    setToastMessage(
      tx(
        `配置変更完了: ${pA?.name || '選手'} ⇄ ${pB?.name || '選手'}`,
        `Swapped: ${pA?.name || 'Player'} ⇄ ${pB?.name || 'Player'}`,
        `Cambio realizado: ${pA?.name || 'Jugador'} ⇄ ${pB?.name || 'Jugador'}`
      )
    );
    setTimeout(() => setToastMessage(null), 3500);
    setSelectedPlayerId(null);
  };

  // Legacy alias for handleSwap
  const handleSwap = (targetPlayerId: string) => {
    if (!selectedPlayerId) return;
    handleSwapBetween(selectedPlayerId, targetPlayerId);
  };

  // Move player from out-of-squad to bench (Strict 9-player maximum check: Requirement 11)
  const handlePromoteToBench = (playerId: string) => {
    const p = state.players[playerId];
    if (p?.injury?.isInjured || p?.injuryStatus === 'INJURED' || (state.currentDate && p?.injuryReturnDate && p.injuryReturnDate > state.currentDate)) {
      setBenchLimitError(
        tx(
          `【負傷警告】${p?.name ? localizePlayer(p.name) : 'この'}選手は負傷中のため、ベンチに登録できません。(復帰予定: ${p?.injuryReturnDate || '未定'})`,
          `[Injury Warning] ${p?.name ? localizePlayer(p.name) : 'This player'} is injured and cannot be placed on the bench. (Est. return: ${p?.injuryReturnDate || 'TBD'})`,
          `[Aviso de lesión] ${p?.name ? localizePlayer(p.name) : 'Este jugador'} está lesionado y no puede ir al banquillo. (Regreso: ${p?.injuryReturnDate || 'N/D'})`
        )
      );
      return;
    }

    let newBench = [...tactics.lineup.bench];
    if (newBench.length >= 9) {
      setBenchLimitError(tx('ベンチには最大9人まで登録できます。', 'Maximum of 9 players allowed on the bench.', 'Máximo 9 jugadores permitidos en el banquillo.'));
      return;
    }
    setBenchLimitError(null);
    newBench.push(playerId);
    const nextTac: TeamTactics = {
      ...tactics,
      lineup: {
        ...tactics.lineup,
        bench: newBench
      }
    };
    if (onUpdateState && state.players[playerId]) {
      onUpdateState({
        ...state,
        tactics: nextTac,
        players: {
          ...state.players,
          [playerId]: { ...state.players[playerId], squadStatus: 'BENCH' }
        }
      });
    } else {
      onUpdateTactics(nextTac);
    }
  };

  // Demote player from bench to out-of-squad (Requirement 10 & 12)
  const handleDemoteToOutOfSquad = (playerId: string) => {
    setBenchLimitError(null);
    const newBench = tactics.lineup.bench.filter(id => id !== playerId);
    const demoted = state.players[playerId];
    const nextTac: TeamTactics = {
      ...tactics,
      lineup: {
        ...tactics.lineup,
        bench: newBench
      }
    };
    if (demoted) {
      triggerStarPlayerBenchOutSpeculation(demoted);
    }
    if (onUpdateState && demoted) {
      onUpdateState({
        ...state,
        tactics: nextTac,
        players: {
          ...state.players,
          [playerId]: { ...demoted, squadStatus: 'OUT_OF_SQUAD' }
        }
      });
    } else {
      onUpdateTactics(nextTac);
    }
  };

  const handleFormationChange = (formation: FormationName) => {
    const baseUpdated = updateTacticsFormation(tactics, formation, state.players, userClub?.playerIds);
    const updated: TeamTactics = {
      ...baseUpdated,
      philosophyAligned: false,
      isCustomTactics: true
    };
    setFreeDraftTactics(null);
    onUpdateTactics(updated);
    setToastMessage(
      tx(
        `フォーメーションを【${tr(formation)}】に変更しました`,
        `Changed formation to [${tr(formation)}]`,
        `Formación cambiada a [${tr(formation)}]`
      )
    );
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Switch between Formation mode and Free Placement mode
  const handleSwitchPlacementMode = (mode: 'formation' | 'free') => {
    if (mode === placementMode && !freeDraftTactics) return;
    if (mode === 'free') {
      const customPositions = syncCustomPositionsFromStarters(tactics, state.players);
      const nextTac: TeamTactics = {
        ...tactics,
        placementMode: 'free',
        customPositions
      };
      setFreeDraftTactics(null);
      onUpdateTactics(nextTac);
      setToastMessage(
        tx(
          '「自由配置」モードに切り替えました。選手をドラッグして任意の位置へ配置できます。',
          'Switched to Free Placement mode. Drag players to any position on the pitch.',
          'Modo de posición libre activado. Arrastra a los jugadores a cualquier punto del campo.'
        )
      );
      setTimeout(() => setToastMessage(null), 3500);
    } else {
      setFreeDraftTactics(null);
      const nextTac: TeamTactics = {
        ...tactics,
        placementMode: 'formation'
      };
      onUpdateTactics(nextTac);
      setToastMessage(
        tx(
          '「フォーメーション配置」モードに切り替えました。',
          'Switched to Formation mode.',
          'Modo de formación estándar activado.'
        )
      );
      setTimeout(() => setToastMessage(null), 3000);
    }
  };

  const handleSaveFreePlacement = () => {
    const targetToSave: TeamTactics = freeDraftTactics
      ? { ...freeDraftTactics, placementMode: 'free' }
      : {
          ...tactics,
          placementMode: 'free',
          customPositions: syncCustomPositionsFromStarters(tactics, state.players)
        };
    onUpdateTactics(targetToSave);
    setFreeDraftTactics(null);
    setToastMessage(
      tx(
        '自由配置のポジション座標を戦術データへ保存しました！',
        'Saved custom free-placement coordinates to tactics!',
        '¡Coordenadas de posición libre guardadas!'
      )
    );
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleDiscardFreePlacement = () => {
    setFreeDraftTactics(null);
    setDraggingPlayerId(null);
    setToastMessage(tx('未保存の自由配置変更を破棄しました', 'Discarded unsaved free-placement changes', 'Cambios sin guardar descartados'));
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Free Drag Deformation (ピッチ上の任意位置への自由ドラッグ変形 - fallback for drag/drop)
  const handleMovePlayerToPitchPosition = (playerId: string, pitchX: number, pitchY: number) => {
    const p = state.players[playerId];
    const starter = boardTactics.lineup?.starters.find(s => s.playerId === playerId);
    if (!starter) return;
    const isGk = p?.position === 'GK' || starter.position === 'GK';
    const updated = applyFreePlacementMove(boardTactics, playerId, pitchX / 100, pitchY / 100, isGk, state.players);
    setFreeDraftTactics(updated);
    const movedSlot = updated.lineup.starters.find(s => s.playerId === playerId);
    setToastMessage(
      tx(
        `仮配置を更新しました (${movedSlot?.position || starter.position}) — 「保存」で確定`,
        `Draft position updated (${movedSlot?.position || starter.position}) — click Save to apply`,
        `Borrador actualizado (${movedSlot?.position || starter.position}) — pulsa Guardar para confirmar`
      )
    );
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Reset to default template coordinates
  const handleResetToTemplatePositions = () => {
    const resetTac = resetFreePlacementToFormation(boardTactics, state.players);
    setFreeDraftTactics(null);
    onUpdateTactics(resetTac);
    setToastMessage(
      tx(
        `フォーメーション【${tr(tactics.formation)}】の標準初期配置にリセットしました`,
        `Reset to default coordinates for [${tr(tactics.formation)}]`,
        `Restablecidas las posiciones por defecto para [${tr(tactics.formation)}]`
      )
    );
    setTimeout(() => setToastMessage(null), 3000);
  };

  // 4-Mode Auto-Placement into starting XI, bench & reserves
  const AUTO_MODE_LABELS: Record<AutoPlacementMode, string> = {
    overall: tx('総合能力重視', 'Best OVR', 'Mejor OVR'),
    tactical: tx('戦術適性重視', 'Tactical Fit', 'Ajuste táctico'),
    condition: tx('コンディション重視', 'Condition', 'Estado físico'),
    balanced: tx('バランス重視', 'Balanced', 'Equilibrado')
  };

  const handleAutoFitStartingXI = (modeOverride?: AutoPlacementMode) => {
    if (!state.userClubId) return;
    const club = state.clubs[state.userClubId];
    if (!club) return;
    const targetMode = modeOverride || autoPlacementMode;
    const updatedTactics = autoArrangeTacticsLineup(
      boardTactics,
      club.playerIds,
      state.players,
      targetMode,
      {
        currentDate: state.currentDate,
        competition: nextUserFixture?.competition,
        maxBenchSize: 9
      }
    );
    const condStatus = evaluateLineupConditionStatus(
      updatedTactics,
      club.playerIds,
      state.players,
      {
        competition: nextUserFixture?.competition,
        currentDate: state.currentDate
      }
    );
    setFreeDraftTactics(null);
    onUpdateTactics(updatedTactics);
    const baseMsg = tx(
      `【${AUTO_MODE_LABELS[targetMode]}】でベストメンバーを自動最適配置しました！`,
      `Auto-arranged best lineup using [${AUTO_MODE_LABELS[targetMode]}]!`,
      `¡Alineación óptima generada por [${AUTO_MODE_LABELS[targetMode]}]!`
    );
    const shortageNotice = condStatus.lowStaminaStarterCount > 0
      ? tx(
          `（※選手層不足のため体力70%未満が${condStatus.lowStaminaStarterCount}名含まれます）`,
          ` (Note: ${condStatus.lowStaminaStarterCount} starter(s) <70% stamina due to squad depth)`,
          ` (Nota: ${condStatus.lowStaminaStarterCount} titular(es) <70% por profundidad de plantilla)`
        )
      : '';
    setToastMessage(`${baseMsg}${shortageNotice}`);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const starterCounts = useMemo(() => {
    let df = 0, mf = 0, fw = 0, gk = 0;
    (tactics.lineup?.starters || []).forEach(s => {
      if (s.position === 'GK') gk++;
      else if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(s.position)) df++;
      else if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(s.position)) mf++;
      else fw++;
    });
    return { gk, df, mf, fw };
  }, [tactics.lineup?.starters]);

  const POPULAR_PRESETS: FormationName[] = [
    '4-3-3',
    '3-2-2-3 (WM・ボックスMF)',
    '4-2-3-1',
    '4-4-2',
    '4-3-3 偽9番 (ゼロトップ)',
    '3-5-2',
    '5-2-1-2 堅守速攻 (カテナチオ)',
    '4-2-4 電撃カウンター型',
    '3-4-2-1',
    '5-3-2'
  ];

  const FORMATION_GROUPS = [
    {
      group: tx('名将モデル・現代戦術系', 'Mastermind & Modern Tactics', 'Tácticas Modernas y de Autor'),
      items: [
        '3-2-2-3 (WM・ボックスMF)',
        '4-3-3 偽9番 (ゼロトップ)',
        '4-2-4 電撃カウンター型',
        '5-2-1-2 堅守速攻 (カテナチオ)',
        '3-3-3-1 全方位プレス (ビエルサ流)'
      ] as FormationName[]
    },
    {
      group: tx('4バック系（標準・バランス）', 'Back-4 Systems (Balanced)', 'Sistemas de 4 Defensas'),
      items: [
        '4-3-3', '4-3-3 Holding', '4-3-3 Defensive', '4-3-3 Attacking',
        '4-2-3-1', '4-2-2-2', '4-4-2', '4-4-1-1', '4-1-4-1', '4-1-2-3',
        '4-1-3-2', '4-5-1', '4-3-1-2', '4-3-2-1', '4-2-4'
      ] as FormationName[]
    },
    {
      group: tx('3バック系（攻撃的・幅広展開）', 'Back-3 Systems (Attacking Width)', 'Sistemas de 3 Defensas'),
      items: [
        '3-5-2', '3-4-3', '3-4-2-1', '3-4-1-2', '3-1-4-2', '3-2-4-1', '3-3-3-1'
      ] as FormationName[]
    },
    {
      group: tx('5バック系（堅守速攻・低重心）', 'Back-5 Systems (Solid Defense)', 'Sistemas de 5 Defensas'),
      items: [
        '5-3-2', '5-4-1', '5-2-3', '5-2-2-1', '5-3-1-1'
      ] as FormationName[]
    },
    {
      group: tx('変則・バリエーション戦術系', 'Asymmetric & Specialist Systems', 'Asimétricas y Variantes'),
      items: [
        '非対称4-3-3', '非対称4-2-3-1', 'ダイヤモンド型4-4-2', 'フラット型4-5-1',
        '2トップ＋トップ下型', '中央密集型', '両ウイング高位置型', '片側ウイング偏重型'
      ] as FormationName[]
    }
  ];

  const formationRecommendations = useMemo(() => {
    if (!userClub) return [] as FormationRecommendation[];
    const clubPlayers = (userClub.playerIds || []).map(id => state.players[id]).filter(Boolean);
    return evaluateAllFormationsForSquad(clubPlayers);
  }, [userClub, state.players]);

  const formationRecMap = useMemo(() => {
    const map = new Map<FormationName, FormationRecommendation>();
    formationRecommendations.forEach(r => map.set(r.formation, r));
    return map;
  }, [formationRecommendations]);

  const topRecommendedFormations = useMemo(
    () =>
      [...formationRecommendations]
        .filter(r => r.isRecommended)
        .sort((a, b) => b.xiAvgEffectiveOvr - a.xiAvgEffectiveOvr || b.naturalMatchCount - a.naturalMatchCount)
        .slice(0, 3),
    [formationRecommendations]
  );

  const renderConditionDot = (condition: Player['condition']) => {
    switch (condition) {
      case 'pink':
        return <span className="inline-block w-2.5 h-2.5 rounded-full bg-pink-500 shadow-sm shadow-pink-500/50" title={tx('絶好調 (+8%)', 'Peak Form (+8%)', 'Forma óptima (+8%)')} />;
      case 'red':
        return <span className="inline-block w-2.5 h-2.5 rounded-full bg-red-500 shadow-sm shadow-red-500/50" title={tx('好調 (+4%)', 'Good Form (+4%)', 'Buena forma (+4%)')} />;
      case 'yellow':
        return <span className="inline-block w-2.5 h-2.5 rounded-full bg-yellow-400" title={tx('普通 (0%)', 'Normal (0%)', 'Normal (0%)')} />;
      case 'cyan':
        return <span className="inline-block w-2.5 h-2.5 rounded-full bg-cyan-400" title={tx('不調 (-4%)', 'Poor Form (-4%)', 'Baja forma (-4%)')} />;
      case 'purple':
        return <span className="inline-block w-2.5 h-2.5 rounded-full bg-purple-500" title={tx('絶不調 (-8%)', 'Terrible Form (-8%)', 'Muy baja forma (-8%)')} />;
      default:
        return <span className="inline-block w-2.5 h-2.5 rounded-full bg-slate-400" />;
    }
  };

  const starters = (boardTactics.lineup?.starters || []).map((s, idx) => {
    const player = state.players[s.playerId];
    const tpl = FORMATION_TEMPLATES[boardTactics.formation] || FORMATION_TEMPLATES['4-3-3'];
    const fallbackSlot = tpl?.[idx];
    const pitchX = Number.isFinite(s.pitchX) ? s.pitchX : (fallbackSlot?.pitchX ?? 50);
    const pitchY = Number.isFinite(s.pitchY) ? s.pitchY : (fallbackSlot?.pitchY ?? 50);
    return { ...s, pitchX, pitchY, player };
  });

  const nextUserFixture = useMemo(() => {
    if (!state.userClubId) return undefined;
    const allUpcoming = state.fixtures.filter(
      f =>
        f &&
        f.status === 'upcoming' &&
        (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId) &&
        (!f.date || f.date >= state.currentDate)
    );
    allUpcoming.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    return allUpcoming[0];
  }, [state.fixtures, state.userClubId, state.currentDate]);

  const daysUntilNextMatch = useMemo(() => {
    if (!nextUserFixture?.date) return 0;
    return Math.max(0, daysBetweenDates(state.currentDate, nextUserFixture.date));
  }, [nextUserFixture, state.currentDate]);

  const getPredictedStaminaForNextMatch = (p: Player): number => {
    const currentSta = getPlayerStaminaPercent(p);
    if (daysUntilNextMatch <= 0 || currentSta >= 100) return currentSta;
    let fat = Math.max(0, Math.min(100, p.fatigue ?? 0));
    const baseTime = Date.parse(`${state.currentDate}T00:00:00Z`);
    const daysToSim = Math.min(21, daysUntilNextMatch);
    for (let d = 1; d <= daysToSim; d++) {
      const simDate = Number.isNaN(baseTime)
        ? state.currentDate
        : new Date(baseTime + d * 86400000).toISOString().slice(0, 10);
      const rec = calculateDailyFatigueRecovery(p, {
        hasMatchToday: d === daysUntilNextMatch,
        trainingFocus: state.trainingFocus,
        currentDate: simDate,
        recoveryRateSetting: state.settings?.career?.fatigueRecoveryRate
      });
      fat = Math.max(0, Math.round((fat - rec) * 10) / 10);
    }
    return Math.max(0, Math.min(100, Math.round(100 - fat)));
  };

  const starterStartersList = starters.map(s => s.player).filter((p): p is Player => Boolean(p));
  const avgPredictedStarterStamina = starterStartersList.length > 0
    ? Math.round(
        starterStartersList.reduce((acc, p) => acc + getPredictedStaminaForNextMatch(p), 0) /
          starterStartersList.length
      )
    : 100;
  const sub85PredictedCount = starterStartersList.filter(p => getPredictedStaminaForNextMatch(p) < 85).length;

  const benchPlayers = tactics.lineup.bench.map(id => state.players[id]).filter(Boolean);
  
  const starterIds = new Set(tactics.lineup.starters.map(s => s.playerId));
  const benchIds = new Set(tactics.lineup.bench);

  // Requirement 4: 正式な所属選手からスタメン・ベンチ以外を抽出 (他クラブ移籍・他クラブレンタル・重複排除)
  const isEuroClub = userClub && userClub.country !== '日本';
  const INVALID_ARSENAL_JAPANESE = new Set(['矢野 貴章', '細川 淳矢', '端戸 仁', '浅川 隼人', '藤本 憲明']);

  const reservePlayers = Object.values(state.players).filter(p => {
    if (p.clubId !== state.userClubId) return false;
    if (p.isLoaned && p.loanClubId && p.loanClubId !== state.userClubId) return false;
    if (starterIds.has(p.id) || benchIds.has(p.id)) return false;
    if (isEuroClub) {
      const stripped = p.name ? p.name.replace(/[\s\-_・·\.\,\'\"\(\)]/g, '') : '';
      if (
        INVALID_ARSENAL_JAPANESE.has(p.name) ||
        stripped === '矢野貴章' ||
        stripped === '細川淳矢' ||
        stripped === '端戸仁' ||
        stripped === '浅川隼人' ||
        stripped === '藤本憲明'
      ) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-5 pb-20">
      
      {/* Toast feedback banner */}
      {toastMessage && (
        <div className="bg-emerald-950/90 border border-emerald-500/80 rounded-2xl p-3.5 flex items-center gap-2.5 text-emerald-200 text-xs sm:text-sm font-bold shadow-lg animate-in fade-in duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header with Sub-tabs & Formation Selector */}
      <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-lg space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-white font-display">
                {tx('チーム編成・戦術司令塔', 'Squad & Tactical Command', 'Plantilla y Centro Táctico')}
              </h2>
              <span className="text-emerald-400 font-mono text-xs font-bold flex items-center gap-1 whitespace-nowrap">
                <Sparkles className="w-3 h-3" />
                {tx('ピッチ配置連動・変形対応', 'Live Pitch Sync', 'Sincronización en vivo')}
              </span>
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              {tx('所属選手', 'Squad', 'Plantilla')}: {userClub?.playerIds.length || 0}{tx('名', '', '')} · {tx('現在の配置', 'Current', 'Actual')}: <span className="text-emerald-400 font-mono font-bold">{tr(tactics.formation)}</span>（GK: {starterCounts.gk} / DF: {starterCounts.df} / MF: {starterCounts.mf} / FW: {starterCounts.fw}）
            </div>
          </div>

          {/* Team Hub + Auto-Sub Toggle + Formation dropdown */}
          <div className="flex flex-wrap items-center gap-2">
            {onOpenTeamHub && (
              <button
                type="button"
                onClick={onOpenTeamHub}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/50 text-sky-200 font-bold text-xs sm:text-sm transition-all cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Users className="w-4 h-4 text-sky-400" />
                <span>{tx('チームハブ', 'Team Hub', 'Centro del Club')}</span>
              </button>
            )}
            {(() => {
              const isAutoSubOn = state.autoSubstitutionEnabled ?? tactics.autoSubstitutionEnabled ?? true;
              return (
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !isAutoSubOn;
                    const nextTactics: TeamTactics = {
                      ...tactics,
                      autoSubstitutionEnabled: nextVal
                    };
                    onUpdateTactics(nextTactics);
                    if (onUpdateState) {
                      onUpdateState({
                        ...state,
                        tactics: nextTactics,
                        autoSubstitutionEnabled: nextVal
                      });
                    }
                    setToastMessage(
                      nextVal
                        ? tx(
                            '試合中の自動交代を ON にしました（疲労・警告時に自動で最適選手を交代します）',
                            'Auto-Substitution ON (automatically subs tired or booked players during matches)',
                            'Sustitución automática ACTIVADA (cambia jugadores cansados o amonestados)'
                          )
                        : tx(
                            '試合中の自動交代を OFF（手動交代のみ）に設定しました',
                            'Auto-Substitution OFF (Manual substitutions only)',
                            'Sustitución automática DESACTIVADA (solo cambios manuales)'
                          )
                    );
                    setTimeout(() => setToastMessage(null), 3500);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl border font-bold text-xs transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    isAutoSubOn
                      ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-blue-500/50 text-emerald-300'
                      : 'bg-slate-800 hover:bg-slate-700 border-white/[0.10] text-slate-300'
                  }`}
                  title={tx('試合中の疲労・イエローカードに応じた自動交代の有効/無効を切り替えます', 'Toggle automatic substitutions for fatigue or yellow cards during matches', 'Activar/desactivar cambios automáticos')}
                >
                  <span>
                    {isAutoSubOn
                      ? tx('自動交代: ON', 'Auto-Sub: ON', 'Cambio Auto: ON')
                      : tx('自動交代: 手動のみ', 'Auto-Sub: Manual', 'Cambio Auto: Manual')}
                  </span>
                </button>
              );
            })()}
            <span className="text-xs font-semibold text-slate-400 shrink-0">{tx('フォーメーション:', 'Formation:', 'Formación:')}</span>
            <button
              type="button"
              onClick={() => setShowFormationPicker(prev => !prev)}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md whitespace-nowrap ${
                showFormationPicker
                  ? 'bg-blue-600 border-blue-400 text-white'
                  : 'bg-slate-800 border-blue-500/50 hover:border-blue-400 text-white'
              }`}
            >
              <span className="font-mono font-black">{tr(tactics.formation)}</span>
              <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono">
                {showFormationPicker ? tx('閉じる', 'Close', 'Cerrar') : tx('全22種', '22', '22')}
              </span>
            </button>
            {(() => {
              const prefBonus = getPreferredFormationBonus(tactics.formation, state.manager?.preferredFormation);
              if (!prefBonus.preferredFormation) return null;
              if (prefBonus.isMatch) {
                return (
                  <span
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 shrink-0 whitespace-nowrap"
                    title={tx(
                      `監督の得意フォーメーション（${prefBonus.preferredFormation}）を使用中のため、攻守+2%の適性ボーナスが適用されています。`,
                      `Using manager's preferred formation (${prefBonus.preferredFormation}): +2% attack/defense aptitude bonus.`,
                      `Usando la formación preferida (${prefBonus.preferredFormation}): +2% de bonificación.`
                    )}
                  >
                    ✦ {tx(prefBonus.labelJa, prefBonus.labelEn, prefBonus.labelEs)}
                  </span>
                );
              }
              return (
                <button
                  type="button"
                  onClick={() => handleFormationChange(prefBonus.preferredFormation!)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 border border-white/[0.10] text-slate-300 hover:text-white shrink-0 whitespace-nowrap cursor-pointer transition-colors"
                  title={tx(
                    `就任直後はクラブの現行フォメを引き継ぎます。クリックで監督の得意フォメ（${prefBonus.preferredFormation}、攻守+2%適性ボーナス）に切り替えられます。`,
                    `Club default formation is kept on appointment. Click to switch to preferred (${prefBonus.preferredFormation}, +2% aptitude bonus).`,
                    `Se mantiene la formación del club al asumir. Clic para cambiar a la preferida (${prefBonus.preferredFormation}, +2%).`
                  )}
                >
                  {tx(`${prefBonus.labelJa}（+2%）`, `${prefBonus.labelEn} (+2%)`, `${prefBonus.labelEs} (+2%)`)}
                </button>
              );
            })()}
          </div>
        </div>

        {/* Squad-fit Recommended Formations */}
        {topRecommendedFormations.length > 0 && (
          <div className="pt-2 border-t border-white/[0.07] flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] text-amber-300 shrink-0 font-bold mr-1">
              {tx('おすすめ戦術:', 'Recommended:', 'Recomendadas:')}
            </span>
            {topRecommendedFormations.map(rec => {
              const isCurrent = tactics.formation === rec.formation;
              return (
                <button
                  key={rec.formation}
                  type="button"
                  onClick={() => {
                    handleFormationChange(rec.formation);
                    setShowFormationPicker(false);
                  }}
                  title={`${rec.reason} (OVR ${rec.xiAvgEffectiveOvr} · ${rec.naturalMatchCount}/11)`}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                    isCurrent
                      ? 'bg-amber-400 text-slate-950 shadow-sm ring-1 ring-amber-300'
                      : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-500/35'
                  }`}
                >
                  ★ {tr(rec.formation)} · {rec.xiAvgEffectiveOvr.toFixed(1)}
                </button>
              );
            })}
            <span className="text-[11px] text-slate-400 truncate">
              — {tr(formationRecMap.get(tactics.formation)?.reason || topRecommendedFormations[0].reason)}
            </span>
          </div>
        )}

        {/* Unified 22-Formation Mini-Pitch Picker */}
        {showFormationPicker ? (
          <div className="pt-3 border-t border-white/[0.08]">
            <FormationPicker
              value={tactics.formation}
              onChange={f => {
                handleFormationChange(f);
                setShowFormationPicker(false);
              }}
              recommendedSet={
                new Set(
                  CORE_22_FORMATIONS.filter(f => formationRecMap.get(f)?.isRecommended)
                )
              }
            />
          </div>
        ) : (
          <div className="pt-2 border-t border-white/[0.07] flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            <span className="text-[11px] text-slate-400 shrink-0 font-semibold mr-1">{tx('クイック選択:', 'Presets:', 'Rápidos:')}</span>
            {CORE_22_FORMATIONS.slice(0, 10).map(preset => {
              const isCurrent = tactics.formation === preset;
              const isRec = formationRecMap.get(preset)?.isRecommended;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleFormationChange(preset)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                    isCurrent
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 ring-1 ring-blue-400'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-white/[0.10]/60 hover:text-white'
                  }`}
                >
                  {isRec ? `★ ${preset}` : preset}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowFormationPicker(true)}
              className="px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 whitespace-nowrap cursor-pointer bg-blue-600/15 hover:bg-blue-600/25 border border-blue-500/40 text-blue-300"
            >
              {tx('全22種を表示', 'Show all 22', 'Ver las 22')}
            </button>
          </div>
        )}
      </div>

      {/* Sub-tab navigation */}
      <div className="flex items-center gap-2 border-b border-white/[0.08] pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveSubTab('lineup')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeSubTab === 'lineup'
              ? 'bg-emerald-500/20 text-emerald-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {t.lineupTab}
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('instructions')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeSubTab === 'instructions'
              ? 'bg-emerald-500/20 text-emerald-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {t.instructionsTab}
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('roles')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeSubTab === 'roles'
              ? 'bg-emerald-500/20 text-emerald-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {t.rolesTab}
        </button>
        {activeSubTab === 'lineup' && (
          <button
            type="button"
            onClick={() => setShowQuickSliders(prev => !prev)}
            className={`ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
              showQuickSliders
                ? 'bg-blue-600 text-white border-blue-400'
                : 'bg-[#0e1420] text-blue-300 border-blue-500/35 hover:bg-blue-600/20'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            {tx('戦術スライダー', 'Sliders', 'Sliders')}
          </button>
        )}
      </div>

      {/* TAB 1: LINEUP & TACTICAL BOARD */}
      {activeSubTab === 'lineup' && (
        <div className="space-y-4">
          {showQuickSliders && (
            <TacticalSlidersPanel
              tactics={tactics}
              compact
              onChange={next => onUpdateTactics(next)}
            />
          )}
          {nextUserFixture && (
            <div className="bg-[#121926]/95 border border-white/[0.08] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <Activity className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="font-bold text-slate-200">
                  {daysUntilNextMatch === 0
                    ? tx('次の試合（本日）先発平均スタミナ:', 'Next Match (Today) Avg Starter Stamina:', 'Próximo partido (Hoy) Energía media:')
                    : tx(
                        `次の試合（${daysUntilNextMatch}日後）の予測スタミナ: 先発平均`,
                        `Predicted Next Match (${daysUntilNextMatch}d) Starter Avg:`,
                        `Energía prevista próximo partido (${daysUntilNextMatch}d):`
                      )}
                </span>
                <span className={`font-mono font-black tabular-nums ${
                  avgPredictedStarterStamina >= 85 ? 'text-emerald-400' : avgPredictedStarterStamina >= 70 ? 'text-amber-300' : 'text-rose-400'
                }`}>
                  {avgPredictedStarterStamina}%
                </span>
              </div>
              {sub85PredictedCount > 0 ? (
                <span className="text-[11px] font-bold text-amber-300 bg-amber-950/60 border border-amber-700/50 px-2.5 py-0.5 rounded-lg whitespace-nowrap">
                  {tx(
                    `⚠ 先発${sub85PredictedCount}名が試合時点で予測85%未満（パフォーマンス低下注意）`,
                    `⚠ ${sub85PredictedCount} starter(s) predicted <85% (performance dip risk)`,
                    `⚠ ${sub85PredictedCount} titular(es) previstos <85%`
                  )}
                </span>
              ) : (
                <span className="text-[11px] text-emerald-400 font-semibold whitespace-nowrap">
                  {tx('全先発メンバーが85%以上で万全予測', 'All starters predicted at 85%+ (Optimal)', 'Todos los titulares previstos al 85%+')}
                </span>
              )}
            </div>
          )}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          
          {/* Tactical Pitch Board (6 cols on xl) */}
          <div className="xl:col-span-6 min-w-0 bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-3 px-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-emerald-400 uppercase tracking-wider font-mono">
                  {tx('戦術ボード', 'TACTICAL BOARD', 'PIZARRA TÁCTICA')} ({tr(tactics.formation)})
                </span>
                <span className="font-mono text-[11px] font-bold text-slate-300">
                  DF:{starterCounts.df} · MF:{starterCounts.mf} · FW:{starterCounts.fw}
                </span>
                {selectedPlayerId && (
                  <span className="text-yellow-300 font-bold text-[11px] whitespace-nowrap">
                    · {tx('入替対象を選択中', 'Selecting swap target', 'Seleccionando cambio')}
                  </span>
                )}
              </div>

              {/* Tactical Overlay Toggle + Pitch Zoom Controls */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowTacticalOverlay(prev => !prev)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                    showTacticalOverlay
                      ? 'bg-emerald-500/20 border-blue-500/40 text-emerald-300'
                      : 'bg-[#0e1420]/85 border-white/[0.08] text-slate-400 hover:text-white'
                  }`}
                  title={tx('攻撃ベクトル・守備ブロック表示切替', 'Toggle tactical vectors & defensive block', 'Mostrar vectores tácticos')}
                >
                  {tx('戦術図', 'Vectors', 'Vectores')} {showTacticalOverlay ? 'ON' : 'OFF'}
                </button>
                <div className="flex items-center gap-1 bg-[#0e1420]/85 border border-white/[0.08] rounded-xl px-2 py-1 shadow-inner">
                <button
                  type="button"
                  onClick={() => setPitchZoom(prev => Math.max(90, prev - 15))}
                  className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition cursor-pointer"
                  title={tx('ピッチ縮小', 'Zoom Out', 'Alejar')}
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono font-bold text-slate-300 min-w-[38px] text-center">
                  {pitchZoom}%
                </span>
                <button
                  type="button"
                  onClick={() => setPitchZoom(prev => Math.min(135, prev + 15))}
                  className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition cursor-pointer"
                  title={tx('ピッチ拡大', 'Zoom In', 'Acercar')}
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                {pitchZoom !== 100 && (
                  <button
                    type="button"
                    onClick={() => setPitchZoom(100)}
                    className="p-1 text-slate-500 hover:text-slate-300 rounded hover:bg-slate-800 text-[10px] cursor-pointer"
                    title={tx('100%にリセット', 'Reset Zoom (100%)', 'Restablecer (100%)')}
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
                </div>
              </div>
            </div>

            {/* Placement Mode Switcher + Action Controls (フォーメーション配置 / 自由配置 + 保存・破棄・リセット) */}
            <div className="space-y-2 mb-3">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-2.5">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#121926] border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => handleSwitchPlacementMode('formation')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                      placementMode === 'formation'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tx('フォーメーション配置', 'Formation Mode', 'Modo Formación')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchPlacementMode('free')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 whitespace-nowrap transition-all cursor-pointer ${
                      placementMode === 'free'
                        ? 'bg-indigo-500 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Move className="w-3.5 h-3.5" />
                    <span>{tx('自由配置', 'Free Mode', 'Posición Libre')}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={autoPlacementMode}
                    onChange={e => setAutoPlacementMode(e.target.value as AutoPlacementMode)}
                    className="bg-[#121926] border border-blue-500/40 rounded-lg px-2 py-1.5 text-xs font-bold text-cyan-200 focus:outline-none cursor-pointer"
                    title={tx('自動配置の基準モードを選択', 'Select auto-pick criteria', 'Seleccionar criterio automático')}
                  >
                    <option value="overall">{tx('総合能力重視', 'Best OVR', 'Mejor OVR')}</option>
                    <option value="tactical">{tx('戦術適性重視', 'Tactical Fit', 'Ajuste táctico')}</option>
                    <option value="condition">{tx('コンディション重視', 'Condition', 'Estado físico')}</option>
                    <option value="balanced">{tx('バランス重視', 'Balanced', 'Equilibrado')}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleAutoFitStartingXI()}
                    className="px-3 py-1.5 rounded-lg bg-blue-600/90 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all shadow-sm cursor-pointer"
                    title={tx('選択した方針でスタメン・ベンチを自動最適配置します', 'Auto-pick optimal Starting XI & bench based on selected mode', 'Auto-elegir XI y banquillo según el criterio')}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                    <span>{tx('自動配置', 'Auto-Pick', 'Auto-elegir')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetToTemplatePositions}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer"
                    title={tx('フォーメーション初期標準位置に整列リセット', 'Reset to default formation positions', 'Restablecer posiciones')}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{tx('リセット', 'Reset', 'Reiniciar')}</span>
                  </button>
                </div>
              </div>

              {placementMode === 'free' && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-indigo-950/40 border border-indigo-500/40 rounded-2xl px-3 py-2">
                  <div className="text-[11px] text-indigo-200 flex items-center gap-1.5">
                    <Move className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <span>
                      {isFreeDirty
                        ? tx(
                            '未保存の自由配置変更があります。試合エンジンへ反映するには保存してください。',
                            'You have unsaved position changes. Save to apply them to the match engine.',
                            'Tienes cambios de posición sin guardar. Guarda para aplicarlos.'
                          )
                        : tx(
                            '選手ピンをマウス・指で直接ドラッグしてピッチ上の自由な座標へ配置できます（GKは自陣ゴール枠内）。',
                            'Drag player pins freely across the pitch (GK stays inside the goal area).',
                            'Arrastra libremente los jugadores por el campo (el GK permanece en el área).'
                          )}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleSaveFreePlacement}
                      disabled={!isFreeDirty && tactics.placementMode === 'free'}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-black flex items-center gap-1 whitespace-nowrap cursor-pointer shadow-sm"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{tx('配置を保存', 'Save Layout', 'Guardar')}</span>
                    </button>
                    {isFreeDirty && (
                      <button
                        type="button"
                        onClick={handleDiscardFreePlacement}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{tx('破棄', 'Discard', 'Descartar')}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Instruction tooltip */}
            <div className="mb-2 px-1 text-[11px] text-slate-400 flex items-center justify-between gap-2">
              <span>
                {placementMode === 'free'
                  ? tx('✋ 自由配置モード中: ピッチ上の選手をドラッグして好きな座標へ移動（重なり自動回避）', '✋ Free Mode: Drag players anywhere on the pitch (auto-avoids overlap)', '✋ Modo Libre: Arrastra a los jugadores por el campo')
                  : selectedPlayerId 
                    ? tx('🔄 移動先のスタメンまたはベンチ選手をタップして配置入替してください', '🔄 Tap another starter or bench player to swap positions', '🔄 Toca otro jugador titular o suplente para intercambiar') 
                    : tx('💡 選手をタップまたはドラッグして別の選手の位置へ移動させると配置入替ができます', '💡 Tap or drag a player onto another slot to swap positions', '💡 Toca o arrastra un jugador sobre otro para intercambiar')}
              </span>
              {selectedPlayerId && (
                <button
                  type="button"
                  onClick={() => setSelectedPlayerId(null)}
                  className="text-xs text-yellow-400 hover:underline font-bold shrink-0 whitespace-nowrap"
                >
                  {tx('選択解除 ✕', 'Clear ✕', 'Cancelar ✕')}
                </button>
              )}
            </div>

            {/* Pitch Container with Grass Pattern (Scalable Zoom Wrapper & Drop Zone) */}
            <div className="relative w-full overflow-hidden rounded-2xl border-2 border-emerald-600/40 shadow-2xl bg-emerald-950/20">
              <div 
                ref={pitchRef}
                className="relative w-full aspect-[3/4] min-h-[460px] sm:min-h-[480px] pitch-pattern p-2 sm:p-3 transition-transform duration-200 origin-top select-none"
                style={{ transform: `scale(${pitchZoom / 100})`, touchAction: placementMode === 'free' ? 'none' : 'auto' }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                }}
                onDrop={(e) => {
                  if (placementMode !== 'free') return;
                  e.preventDefault();
                  const draggedId = e.dataTransfer.getData('text/plain') || selectedPlayerId;
                  if (!draggedId) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const rawX = ((e.clientX - rect.left) / rect.width) * 100;
                  const rawY = ((e.clientY - rect.top) / rect.height) * 100;
                  const pitchX = Math.max(6, Math.min(94, Math.round(rawX)));
                  const pitchY = Math.max(6, Math.min(95, Math.round(rawY)));
                  handleMovePlayerToPitchPosition(draggedId, pitchX, pitchY);
                }}
              >
                {/* Pitch Markings SVG Overlay (explicit viewBox for WebKit/mobile stability) */}
                <div className="absolute inset-0 pointer-events-none opacity-40">
                  <svg className="w-full h-full block" viewBox="0 0 300 400" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
                    <rect x="15" y="16" width="270" height="368" fill="none" stroke="#fff" strokeWidth="2" />
                    <line x1="15" y1="200" x2="285" y2="200" stroke="#fff" strokeWidth="2" />
                    <circle cx="150" cy="200" r="42" fill="none" stroke="#fff" strokeWidth="2" />
                    <circle cx="150" cy="200" r="4" fill="#fff" />
                    <rect x="75" y="16" width="150" height="64" fill="none" stroke="#fff" strokeWidth="2" />
                    <rect x="111" y="16" width="78" height="24" fill="none" stroke="#fff" strokeWidth="2" />
                    <rect x="75" y="320" width="150" height="64" fill="none" stroke="#fff" strokeWidth="2" />
                    <rect x="111" y="360" width="78" height="24" fill="none" stroke="#fff" strokeWidth="2" />
                  </svg>
                </div>

                {/* Tactical Overlay SVG (Defensive Line, Block Depth, Pressing Trigger, Attacking Vectors, Swap Halo) */}
                {showTacticalOverlay && (() => {
                  const selItem = selectedPlayerId ? starters.find(s => s.player?.id === selectedPlayerId) : undefined;
                  return (
                    <TacticalOverlaySVG
                      instructions={tactics.instructions}
                      sliders={resolveEffectiveSliders(tactics)}
                      selectedCoord={selItem ? { x: selItem.pitchX, y: selItem.pitchY } : null}
                      starterCoords={starters.map(s => ({ x: s.pitchX, y: s.pitchY, position: s.position }))}
                    />
                  );
                })()}

                {/* Starter Player Pins (Enlarged & Re-evaluated: Requirement 1 & 5) */}
                {starters.map((item) => {
                  const p = item.player;
                  if (!p) return null;
                  const isSelected = selectedPlayerId === p.id;
                  const isDraggingThis = draggingPlayerId === p.id;
                  const isUnavailable = Boolean(p.injury?.isInjured || p.suspension?.isSuspended);
                  const fit = getPositionFitOvr(p, item.position);

                  const initialOvr = p.initialOvr ?? p.ovr;
                  const exactOvr = p.exactOvr ?? p.ovr;
                  const seasonStartExact = p.seasonStartExactOvr ?? p.seasonStartOvr ?? exactOvr;
                  const seasonDelta = Math.round((exactOvr - seasonStartExact) * 10) / 10;
                  const growthDelta = Math.round((exactOvr - initialOvr) * 10) / 10;

                  return (
                    <div
                      key={p.id}
                      draggable={placementMode === 'formation' && !isUnavailable}
                      onDragStart={(e) => {
                        if (placementMode === 'free') {
                          e.preventDefault();
                          return;
                        }
                        e.dataTransfer.setData('text/plain', p.id);
                        setSelectedPlayerId(p.id);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                      }}
                      onDrop={(e) => {
                        if (placementMode === 'free') return;
                        e.stopPropagation();
                        e.preventDefault();
                        const draggedId = e.dataTransfer.getData('text/plain') || selectedPlayerId;
                        if (draggedId && draggedId !== p.id) {
                          handleSwapBetween(draggedId, p.id);
                        }
                      }}
                      onPointerDown={(e) => {
                        if (placementMode !== 'free') return;
                        e.stopPropagation();
                        try {
                          e.currentTarget.setPointerCapture(e.pointerId);
                        } catch {
                          // ignore if unsupported
                        }
                        dragMovedRef.current = false;
                        setDraggingPlayerId(p.id);
                      }}
                      onPointerMove={(e) => {
                        if (placementMode !== 'free' || draggingPlayerId !== p.id || !pitchRef.current) return;
                        e.stopPropagation();
                        const rect = pitchRef.current.getBoundingClientRect();
                        if (rect.width <= 0 || rect.height <= 0) return;
                        const normX = (e.clientX - rect.left) / rect.width;
                        const normY = (e.clientY - rect.top) / rect.height;
                        dragMovedRef.current = true;
                        const baseTac = freeDraftTactics || tactics;
                        const updated = applyFreePlacementMove(baseTac, p.id, normX, normY, p.position === 'GK', state.players);
                        setFreeDraftTactics(updated);
                      }}
                      onPointerUp={(e) => {
                        if (draggingPlayerId === p.id) {
                          try {
                            e.currentTarget.releasePointerCapture(e.pointerId);
                          } catch {
                            // ignore
                          }
                          setDraggingPlayerId(null);
                        }
                      }}
                      onPointerCancel={() => {
                        if (draggingPlayerId === p.id) {
                          setDraggingPlayerId(null);
                        }
                      }}
                      onClick={() => {
                        if (placementMode === 'free' && dragMovedRef.current) {
                          dragMovedRef.current = false;
                          return;
                        }
                        if (selectedPlayerId) {
                          if (selectedPlayerId === p.id) {
                            setSelectedPlayerId(null);
                          } else {
                            handleSwapBetween(selectedPlayerId, p.id);
                          }
                        } else {
                          setSelectedPlayerId(p.id);
                        }
                      }}
                      style={{
                        position: 'absolute',
                        left: `${item.pitchX}%`,
                        top: `${item.pitchY}%`,
                        transform: 'translate(-50%, -50%)',
                        touchAction: placementMode === 'free' ? 'none' : 'manipulation',
                        transition: isDraggingThis
                          ? 'none'
                          : 'left 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), top 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)'
                      }}
                      className={`group z-10 flex flex-col items-center transition-all select-none ${
                        placementMode === 'free' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                      } ${
                        isDraggingThis
                          ? 'scale-115 z-40 drop-shadow-2xl'
                          : isSelected 
                            ? 'scale-115 z-30' 
                            : 'hover:scale-105 hover:z-20'
                      }`}
                    >
                      {/* Authentic Card-Style Player Marker (Jersey + Shirt # + Position + Suitability % + Surname + OVR) */}
                      {(() => {
                        const fitPct = fit.proficiencyPercent;
                        const suitTier = fitPct >= 90 ? 'good' : fitPct >= 75 ? 'warn' : 'bad';
                        const cardBorder = isSelected
                          ? 'border-blue-400 ring-2 ring-blue-500/70'
                          : isUnavailable
                            ? 'border-red-500/85 opacity-85'
                            : suitTier === 'good'
                              ? 'border-green-500/75'
                              : suitTier === 'warn'
                                ? 'border-amber-400/85'
                                : 'border-red-500/90';
                        const badgeClass =
                          suitTier === 'good'
                            ? 'bg-green-600/90 text-white'
                            : suitTier === 'warn'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-red-600 text-white';

                        return (
                          <div
                            className={`relative flex flex-col items-center rounded-lg bg-[#0d1422]/95 border px-1.5 py-1 shadow-xl backdrop-blur-sm min-w-[62px] sm:min-w-[84px] transition-colors ${cardBorder}`}
                          >
                            {/* Top strip: Position tag + OVR */}
                            <div className="w-full flex items-center justify-between gap-1 text-[9px] sm:text-[10px] leading-none mb-0.5">
                              <span
                                className={`font-mono font-black ${
                                  item.position === 'GK'
                                    ? 'text-amber-400'
                                    : ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(item.position)
                                      ? 'text-blue-400'
                                      : ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(item.position)
                                        ? 'text-green-400'
                                        : 'text-red-400'
                                }`}
                              >
                                {item.position}
                              </span>
                              <span
                                className="font-mono font-black text-white tabular-nums"
                                title={tx(`適性: ${fit.fitGrade} (${fitPct}%) / 実効OVR: ${fit.effectiveOvr} / 表OVR: ${p.ovr}`, `Fit: ${fit.fitGrade} (${fitPct}%) / Eff. OVR: ${fit.effectiveOvr} / Base: ${p.ovr}`)}
                              >
                                <span className="text-[7px] sm:text-[8px] font-normal text-slate-400 mr-0.5">{tx('実効', 'Ef', 'Ef')}</span>
                                {fit.effectiveOvr}
                              </span>
                            </div>

                            {/* Suitability % badge (green/yellow/red) */}
                            <div className="w-full flex items-center justify-center mb-0.5">
                              <span className={`px-1.5 py-px rounded text-[8px] sm:text-[9px] font-mono font-black leading-none tabular-nums ${badgeClass}`}>
                                {fitPct}%
                              </span>
                            </div>

                            {/* Jersey + Shirt Number */}
                            <div className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center my-0.5">
                              <div className="scale-[0.65] sm:scale-[0.78] origin-center">
                                <AbstractPlayerAvatar
                                  position={item.position}
                                  shirtNumber={p.shirtNumber}
                                  primaryColor={userClub?.primaryColor}
                                  size="pitch"
                                  showPositionBadge={false}
                                  isSelected={isSelected}
                                  isUnavailable={isUnavailable}
                                />
                              </div>
                            </div>

                            {/* Player Name + Condition Dot */}
                            <div className="flex items-center justify-center gap-0.5 max-w-[66px] sm:max-w-[92px]">
                              {renderConditionDot(p.condition)}
                              <span className="text-[9.5px] sm:text-[11px] font-bold text-white truncate leading-tight">
                                {formatPlayerShortName(p.name, language)}
                              </span>
                            </div>

                            {/* Growth Delta Corner Indicator */}
                            {(seasonDelta !== 0 || growthDelta !== 0) && (
                              <span
                                className={`absolute -top-2 -right-2 px-1 py-0.5 rounded text-[8px] font-mono font-black leading-none border border-[#0b0f17] ${
                                  seasonDelta > 0 || (seasonDelta === 0 && growthDelta > 0)
                                    ? 'bg-green-600 text-white'
                                    : 'bg-red-600 text-white'
                                }`}
                              >
                                {seasonDelta !== 0 ? (seasonDelta > 0 ? `+${seasonDelta}` : seasonDelta) : (growthDelta > 0 ? `+${growthDelta}` : growthDelta)}
                              </span>
                            )}

                            {/* Fatigue Gauge */}
                            <div className="w-full mt-1">
                              <FatigueGauge fatigue={p.fatigue ?? 0} size="xs" showLabel={false} />
                            </div>
                          </div>
                        );
                      })()}

                      {!isUnavailable && getPlayerStaminaPercent(p) < 60 && (
                        <span className="text-[9px] bg-red-600 text-white font-bold px-1.5 py-0.5 rounded mt-0.5 shadow whitespace-nowrap leading-none">
                          {tx('疲労', 'Low', 'Baja')} {getPlayerStaminaPercent(p)}%
                        </span>
                      )}

                      {isUnavailable && (
                        <span className="text-[9px] bg-red-700 text-white font-bold px-1.5 py-0.5 rounded mt-0.5 shadow whitespace-nowrap leading-none">
                          {tx('出場不可', 'Out', 'Baja')}
                        </span>
                      )}

                      {p.retirementAnnounced && !p.isRetired && (
                        <span className="text-[8.5px] bg-amber-950/95 text-amber-300 border border-amber-500/60 font-bold px-1.5 py-0.5 rounded mt-0.5 shadow whitespace-nowrap leading-none">
                          {tx('今シーズン限りで引退', 'Retiring', 'Retiro')}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Action Bar for selected starter or bench player */}
            {selectedPlayerId && state.players[selectedPlayerId] && (() => {
              const selPlayer = state.players[selectedPlayerId];
              const playable = getPlayablePositionsWithGrades(selPlayer).slice(0, 6);
              return (
                <div className="mt-3 p-3 bg-[#121926] border border-blue-500/50 rounded-2xl space-y-2.5 shadow-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-lg bg-blue-600/20 text-blue-300 font-mono font-bold text-xs">
                        {selPlayer.position}
                      </span>
                      <span className="font-mono text-slate-400 text-xs">
                        {formatShirtTag(selPlayer.shirtNumber)}
                      </span>
                      <span className="font-bold text-white text-xs sm:text-sm">
                        {localizePlayer(selPlayer.name)}
                      </span>
                      <span className="text-xs text-white font-mono font-black">
                        OVR {selPlayer.ovr}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setReplacingPlayer(selPlayer)}
                        className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>{tx('一覧から変更', 'Replace', 'Cambiar')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingShirtPlayer(selPlayer);
                          setShirtInputNumber(selPlayer.shirtNumber);
                          setShirtConflict(null);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-[#0e1420] hover:bg-[#182234] text-slate-200 text-xs font-bold whitespace-nowrap cursor-pointer border border-white/[0.1]"
                        title={tx('背番号を変更する', 'Edit Shirt Number', 'Cambiar dorsal')}
                      >
                        {formatShirtTag(selPlayer.shirtNumber)} {tx('番号変更', 'Shirt #', 'Dorsal')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectPlayer(selPlayer)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#0e1420] hover:bg-[#182234] text-blue-300 text-xs font-bold whitespace-nowrap cursor-pointer border border-blue-500/35"
                      >
                        {tx('詳細・適性図', 'Details', 'Detalles')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedPlayerId(null)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-white cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  {/* Position suitability % list */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-white/[0.08]">
                    <span className="text-[10px] font-semibold text-slate-400 mr-1">
                      {tx('ポジション適性:', 'Suitability:', 'Adecuación:')}
                    </span>
                    {playable.map(item => {
                      const pct = Math.round(calculatePlayerPositionProficiency(selPlayer, item.position) * 100);
                      const cls =
                        pct >= 90
                          ? 'bg-green-600/20 border-green-500/40 text-green-300'
                          : pct >= 75
                            ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                            : 'bg-red-600/20 border-red-500/40 text-red-300';
                      return (
                        <span
                          key={item.position}
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold tabular-nums ${cls}`}
                        >
                          {item.position} {pct}%
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Lineup Tables (6 cols on xl) */}
          <div className="xl:col-span-6 min-w-0 space-y-4">
            
            {/* Starters Table */}
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl overflow-hidden">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/[0.08]">
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  {tx('先発メンバー (Starting XI)', 'Starting XI', 'XI Titular')}
                </span>
                <span className="text-xs text-slate-400 font-mono">{tx('11名', '11 Players', '11 Jugadores')}</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-slate-500 border-b border-white/[0.08] pb-1 whitespace-nowrap">
                      <th className="py-1.5 px-2">{tx('背番号', 'No.', 'N.º')}</th>
                      <th className="py-1.5 px-2">{tx('位置', 'Pos', 'Pos')}</th>
                      <th className="py-1.5 px-2">{tx('選手名', 'Player', 'Jugador')}</th>
                      <th className="py-1.5 px-1 text-center">{tx('調子', 'Form', 'Forma')}</th>
                      <th className="py-1.5 px-2 text-right">{tx('表OVR', 'Base OVR', 'OVR Base')}</th>
                      <th className="py-1.5 px-2 text-center">{tx('成長', 'Grw', 'Cr.')}</th>
                      <th className="py-1.5 px-2 text-right">{tx('疲労', 'Cond.', 'Cond.')}</th>
                      <th className="py-1.5 px-2 text-center">{tx('状態', 'Status', 'Estado')}</th>
                      <th className="py-1.5 px-2 text-center">{tx('変更', 'Swap', 'Camb.')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-medium">
                    {starters.map(({ player: p, position: slotPos }) => {
                      if (!p) return null;
                      const isSelected = selectedPlayerId === p.id;
                      const isInjured = Boolean(p.injury?.isInjured);
                      const isSuspended = Boolean(p.suspension?.isSuspended);

                      const initialOvr = p.initialOvr ?? p.ovr;
                      const exactOvr = p.exactOvr ?? p.ovr;
                      const seasonStartExact = p.seasonStartExactOvr ?? p.seasonStartOvr ?? exactOvr;
                      const seasonDelta = Math.round((exactOvr - seasonStartExact) * 10) / 10;
                      const growthDelta = Math.round((exactOvr - initialOvr) * 10) / 10;

                      return (
                        <tr 
                          key={p.id}
                          draggable={!isInjured && !isSuspended}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', p.id);
                            setSelectedPlayerId(p.id);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const draggedId = e.dataTransfer.getData('text/plain') || selectedPlayerId;
                            if (draggedId && draggedId !== p.id) {
                              handleSwapBetween(draggedId, p.id);
                            }
                          }}
                          onClick={() => {
                            if (selectedPlayerId) {
                              if (selectedPlayerId === p.id) {
                                setSelectedPlayerId(null);
                              } else {
                                handleSwapBetween(selectedPlayerId, p.id);
                              }
                            } else {
                              setSelectedPlayerId(p.id);
                            }
                          }}
                          className={`hover:bg-slate-800/60 transition-colors cursor-pointer ${
                            isSelected ? 'bg-yellow-950/40 text-yellow-200 border-l-4 border-yellow-400' : 'text-slate-200'
                          }`}
                        >
                          <td 
                            className="py-2.5 px-2 font-mono text-slate-400 hover:text-yellow-300 font-bold transition-colors cursor-pointer"
                            title={tx('クリックして背番号を変更', 'Click to edit shirt number', 'Clic para cambiar dorsal')}
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingShirtPlayer(p);
                              setShirtInputNumber(p.shirtNumber);
                              setShirtConflict(null);
                            }}
                          >
                            {formatShirtTag(p.shirtNumber)}
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap">
                            <span className="font-bold text-emerald-400 font-mono">{slotPos}</span>
                            {slotPos !== p.position && (
                              <div className="text-[9px] text-slate-400 font-mono">
                                {tx(`本職:${p.position}`, `Nat:${p.position}`, `Nat:${p.position}`)}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2">
                            <div 
                              onClick={(e) => { e.stopPropagation(); onSelectPlayer(p); }}
                              className="font-bold hover:underline text-xs sm:text-sm"
                            >
                              {localizePlayer(p.name)}
                            </div>
                            <div className="text-[10px] text-slate-500">{p.age}{tx('歳', 'y', 'a')} · {localizeStyle(p.playstyle)}</div>
                          </td>
                          <td className="py-2.5 px-1 text-center">
                            {renderConditionDot(p.condition)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono font-bold text-white text-xs sm:text-sm">
                            {p.ovr}
                          </td>
                          <td className="py-2.5 px-2 text-center" onClick={(e) => { e.stopPropagation(); onSelectPlayer(p); }}>
                            {seasonDelta !== 0 || growthDelta !== 0 ? (
                              <div
                                className="inline-flex flex-col items-center gap-0.5 cursor-pointer hover:opacity-80 transition-opacity"
                                title={tx('クリックして選手成長レポートを開く', 'Click to open player growth report', 'Clic para ver informe de progreso')}
                              >
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-bold whitespace-nowrap ${
                                    seasonDelta > 0 ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' : seasonDelta < 0 ? 'bg-rose-950 text-rose-400 border border-rose-800' : 'bg-slate-800 text-slate-400'
                                  }`}
                                >
                                  {tx('今季', 'S', 'T')} {seasonDelta > 0 ? `+${seasonDelta.toFixed(1)}` : seasonDelta.toFixed(1)}
                                </span>
                                <span
                                  className={`text-[9px] font-mono font-semibold whitespace-nowrap ${
                                    growthDelta > 0 ? 'text-cyan-300' : growthDelta < 0 ? 'text-rose-400' : 'text-slate-500'
                                  }`}
                                >
                                  {tx('累計', 'Tot', 'Tot')} {growthDelta > 0 ? `+${growthDelta.toFixed(1)}` : growthDelta.toFixed(1)}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-500 font-mono">-</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                            {(() => {
                              const remSta = getPlayerStaminaPercent(p);
                              const predSta = getPredictedStaminaForNextMatch(p);
                              const predTier = getStaminaTier(predSta);
                              const tier = getStaminaTier(remSta);
                              return (
                                <>
                                  <div className="text-[11px] font-bold whitespace-nowrap">
                                    <span className={tier.textColor}>{remSta}%</span>
                                    {daysUntilNextMatch > 0 && predSta !== remSta && (
                                      <span className={`ml-1 text-[10px] ${predTier.textColor}`}>
                                        →{predSta}%
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[9px] text-slate-400 whitespace-nowrap">
                                    STA {p.stamina ?? 75} · {localizeRecoveryState(p.recoveryState, language)}
                                  </div>
                                </>
                              );
                            })()}
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            {isInjured ? (
                              <span className="px-1.5 py-0.5 rounded bg-red-950 text-red-400 text-[10px] font-bold border border-red-800 whitespace-nowrap">
                                {tx('負傷', 'Injured', 'Lesión')}
                              </span>
                            ) : isSuspended ? (
                              <span className="px-1.5 py-0.5 rounded bg-amber-950 text-amber-400 text-[10px] font-bold border border-amber-800 whitespace-nowrap">
                                {tx('停止', 'Susp.', 'Sanc.')}
                              </span>
                            ) : getPlayerStaminaPercent(p) < 60 ? (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/50 whitespace-nowrap">
                                {tx('要休養', 'Low STA', 'Fatiga')}
                              </span>
                            ) : (
                              <span className="text-[10px] text-emerald-400 font-semibold whitespace-nowrap">{tx('良好', 'Fit', 'Apto')}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setReplacingPlayer(p)}
                              className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 text-[10px] font-bold border border-blue-500/40 cursor-pointer transition-colors flex items-center gap-1 mx-auto whitespace-nowrap"
                            >
                              <ArrowLeftRight className="w-2.5 h-2.5" />
                              <span>{tx('変更', 'Swap', 'Cambiar')}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bench Table (Strict 9-player maximum: Requirement 11) */}
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl">
              {benchLimitError && (
                <div className="mb-3 p-3 bg-red-950/80 border border-red-500 rounded-2xl flex items-center justify-between text-xs text-red-200 animate-in fade-in">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                    <span className="font-bold">{benchLimitError}</span>
                  </div>
                  <button type="button" onClick={() => setBenchLimitError(null)} className="text-red-400 hover:text-white text-xs font-bold cursor-pointer">
                    ✕
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/[0.08]">
                <div>
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    {tx(
                      `ベンチメンバー (最大9人 / 現在 ${benchPlayers.length}名)`,
                      `Substitutes Bench (Max 9 / ${benchPlayers.length})`,
                      `Banquillo (Máx. 9 / ${benchPlayers.length})`
                    )}
                  </span>
                  {selectedPlayerId && (
                    <span className="ml-2 text-[11px] text-yellow-400 font-semibold">
                      {tx('← 交代させたいベンチ選手をタップしてください', '← Tap a bench player to swap', '← Toca un suplente para cambiar')}
                    </span>
                  )}
                </div>
                <span className={`text-xs font-mono font-bold ${benchPlayers.length >= 9 ? 'text-amber-400' : 'text-slate-400'}`}>
                  {benchPlayers.length}/9{tx('名', '', '')}
                </span>
              </div>

              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {benchPlayers.map(p => {
                  const isSelected = selectedPlayerId === p.id;
                  const isInjured = p.injury?.isInjured || p.injuryStatus === 'INJURED';
                  const isSuspended = p.suspension?.isSuspended;
                  const remSta = getPlayerStaminaPercent(p);
                  const tier = getStaminaTier(remSta);

                  return (
                    <div
                      key={p.id}
                      draggable={!isInjured && !isSuspended}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', p.id);
                        setSelectedPlayerId(p.id);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const draggedId = e.dataTransfer.getData('text/plain') || selectedPlayerId;
                        if (draggedId && draggedId !== p.id) {
                          handleSwapBetween(draggedId, p.id);
                        }
                      }}
                      onClick={() => {
                        if (selectedPlayerId) {
                          if (selectedPlayerId === p.id) {
                            setSelectedPlayerId(null);
                          } else {
                            handleSwapBetween(selectedPlayerId, p.id);
                          }
                        } else {
                          setSelectedPlayerId(p.id);
                        }
                      }}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 sm:p-3 rounded-xl border transition-all cursor-pointer ${
                        isSelected 
                          ? 'border-yellow-400 bg-yellow-950/30' 
                          : selectedPlayerId
                            ? 'border-emerald-500/60 hover:bg-blue-950/25'
                            : 'border-white/[0.08] hover:border-white/[0.10] bg-[#0b0f17]/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full shrink-0">
                          <AbstractPlayerAvatar
                            position={p.position}
                            shirtNumber={p.shirtNumber}
                            primaryColor={userClub?.primaryColor}
                            size="xs"
                            showPositionBadge={false}
                            isSelected={isSelected}
                            isUnavailable={isInjured || isSuspended}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className="text-slate-400 hover:text-yellow-300 font-mono text-[11px] font-bold cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                              title={tx('クリックして背番号を変更', 'Click to edit shirt number', 'Clic para cambiar dorsal')}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingShirtPlayer(p);
                                setShirtInputNumber(p.shirtNumber);
                                setShirtConflict(null);
                              }}
                            >
                              {formatShirtTag(p.shirtNumber)}
                            </span>
                            <span
                              className="font-bold text-blue-400 font-mono text-xs shrink-0 whitespace-nowrap"
                              title={tx(`本職ポジション: ${p.position}`, `Natural position: ${p.position}`, `Posición natural: ${p.position}`)}
                            >
                              {p.position}
                            </span>
                            {(() => {
                              const selectedStarterSlot = selectedPlayerId
                                ? tactics.lineup.starters.find(s => s.playerId === selectedPlayerId)
                                : undefined;
                              const evalPos = selectedStarterSlot?.position || p.position;
                              const pct = Math.round(calculatePlayerPositionProficiency(p, evalPos) * 100);
                              const badgeCls =
                                pct >= 90
                                  ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                                  : pct >= 75
                                    ? 'bg-amber-950/70 text-amber-300 border-amber-500/40'
                                    : 'bg-rose-950/70 text-rose-300 border-rose-500/40';
                              const bestAlt = !selectedStarterSlot
                                ? (p.altPositions || []).find(ap => ap !== p.position)
                                : undefined;
                              const altPct = bestAlt
                                ? Math.min(95, Math.round(calculatePlayerPositionProficiency(p, bestAlt) * 100))
                                : null;
                              const altCls =
                                altPct !== null && altPct >= 90
                                  ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/30'
                                  : altPct !== null && altPct >= 75
                                    ? 'bg-amber-950/50 text-amber-300 border-amber-500/30'
                                    : 'bg-rose-950/50 text-rose-300 border-rose-500/30';
                              return (
                                <>
                                  <span
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold shrink-0 whitespace-nowrap tabular-nums ${badgeCls}`}
                                      title={
                                        selectedStarterSlot
                                          ? tx(`${evalPos}起用時の適性: ${pct}%`, `Fit at ${evalPos}: ${pct}%`, `Ajuste en ${evalPos}: ${pct}%`)
                                          : tx(`本職${p.position}適性: ${pct}%`, `Fit at ${p.position}: ${pct}%`, `Ajuste en ${p.position}: ${pct}%`)
                                      }
                                    >
                                      {selectedStarterSlot ? `${evalPos} ${pct}%` : tx(`適性 ${pct}%`, `${pct}%`, `${pct}%`)}
                                    </span>
                                    {bestAlt && altPct !== null && (
                                      <span
                                        className={`px-1 py-0.5 rounded border text-[10px] font-mono font-semibold shrink-0 whitespace-nowrap tabular-nums ${altCls}`}
                                        title={tx(`サブ${bestAlt}適性: ${altPct}%`, `Secondary ${bestAlt}: ${altPct}%`, `Secundaria ${bestAlt}: ${altPct}%`)}
                                      >
                                        {bestAlt} {altPct}%
                                      </span>
                                    )}
                                </>
                              );
                            })()}
                            <span className="text-xs sm:text-sm font-bold text-white truncate">{localizePlayer(p.name)}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-400 mt-0.5 font-mono tabular-nums">
                            <span className="whitespace-nowrap">{p.age}{tx('歳', 'y', 'a')}</span>
                            <span className="whitespace-nowrap">STA {p.stamina ?? 75}</span>
                            <span className={`font-bold whitespace-nowrap ${tier.textColor}`}>
                              {tx('残', 'Rem ', 'Rest. ')}{remSta}%
                              {daysUntilNextMatch > 0 && (() => {
                                const predSta = getPredictedStaminaForNextMatch(p);
                                if (predSta === remSta) return null;
                                return <span className={`ml-1 ${getStaminaTier(predSta).textColor}`}>→{predSta}%</span>;
                              })()}
                            </span>
                            {remSta < 60 && (
                              <span className="px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-sans font-bold whitespace-nowrap">
                                {tx('要休養', 'Low STA', 'Fatiga')}
                              </span>
                            )}
                            {p.retirementAnnounced && !p.isRetired && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-950/90 text-amber-300 text-[9px] font-sans font-bold border border-amber-500/50 whitespace-nowrap">
                                {tx('今シーズン限りで引退', 'Retiring End of Season', 'Retiro Fin Temp.')}
                              </span>
                            )}
                            <span className="text-slate-400 font-sans whitespace-nowrap">
                              {localizeRecoveryState(p.recoveryState, language)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t border-white/[0.06] sm:border-t-0">
                        <div className="flex items-center gap-2 shrink-0">
                          {renderConditionDot(p.condition)}
                          <span className="text-xs font-mono font-bold text-white tabular-nums">{p.ovr}</span>
                          {(() => {
                            const bInit = p.initialOvr ?? p.ovr;
                            const bExact = p.exactOvr ?? p.ovr;
                            const bSeasonStart = p.seasonStartExactOvr ?? p.seasonStartOvr ?? bExact;
                            const bSeasonDelta = Math.round((bExact - bSeasonStart) * 10) / 10;
                            const bDelta = Math.round((bExact - bInit) * 10) / 10;
                            if (bSeasonDelta === 0 && bDelta === 0) return null;
                            return (
                              <div className="flex items-center gap-1">
                                <span
                                  className={`px-1 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap ${
                                    bSeasonDelta > 0 ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' : bSeasonDelta < 0 ? 'bg-rose-950 text-rose-400 border border-rose-800' : 'bg-slate-800 text-slate-400'
                                  }`}
                                  title={tx(`今季: ${bSeasonDelta > 0 ? `+${bSeasonDelta}` : bSeasonDelta} / 累計: ${bDelta > 0 ? `+${bDelta}` : bDelta}`, `Season: ${bSeasonDelta > 0 ? `+${bSeasonDelta}` : bSeasonDelta} / Total: ${bDelta > 0 ? `+${bDelta}` : bDelta}`, `Temp: ${bSeasonDelta > 0 ? `+${bSeasonDelta}` : bSeasonDelta} / Total: ${bDelta > 0 ? `+${bDelta}` : bDelta}`)}
                                >
                                  {tx('今季', 'S', 'T')}{bSeasonDelta > 0 ? `+${bSeasonDelta.toFixed(1)}` : bSeasonDelta.toFixed(1)}
                                </span>
                                {bDelta !== bSeasonDelta && (
                                  <span className={`text-[9px] font-mono font-semibold whitespace-nowrap ${bDelta > 0 ? 'text-cyan-300' : 'text-rose-400'}`}>
                                    ({tx('累計', 'Tot', 'Tot')}{bDelta > 0 ? `+${bDelta.toFixed(1)}` : bDelta.toFixed(1)})
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                        {selectedPlayerId && selectedPlayerId !== p.id ? (
                          <button
                            type="button"
                            className="min-h-[34px] px-2.5 py-1 rounded bg-blue-600 text-white text-[10px] font-bold whitespace-nowrap"
                          >
                            {tx('入替', 'Swap', 'Cambiar')}
                          </button>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); onSelectPlayer(p); }}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] border border-white/[0.10] cursor-pointer whitespace-nowrap"
                            >
                              {tx('詳細', 'Info', 'Info')}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setReplacingPlayer(p); }}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 text-[10px] font-bold border border-blue-500/40 cursor-pointer flex items-center gap-1 whitespace-nowrap"
                              title={tx('別の選手と入れ替える', 'Replace with another player', 'Reemplazar jugador')}
                            >
                              <ArrowLeftRight className="w-2.5 h-2.5" />
                              <span>{tx('変更', 'Swap', 'Camb.')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); handleDemoteToOutOfSquad(p.id); }}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-red-300 text-[10px] border border-white/[0.10] whitespace-nowrap"
                              title={tx('ベンチ外へ移動', 'Move to Reserves', 'Enviar a reservas')}
                            >
                              {tx('外す', 'Drop', 'Bajar')}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bench-Out (OUT_OF_SQUAD / 登録外・リザーブ) (Requirements 4, 5: 拡大・詳細情報表示) */}
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-xl">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/[0.08]">
                <div>
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                    {tx('ベンチ外メンバー', 'Reserves (Out of Matchday Squad)', 'Reservas (Fuera de convocatoria)')}
                  </span>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {tx(
                      '※正式所属選手（他クラブ移籍・他クラブレンタル・重複データ排除済み）。',
                      '* Verified club-registered players (excluding outbound transfers/loans).',
                      '* Jugadores registrados oficialmente en el club.'
                    )}
                  </p>
                </div>
                <span className="text-xs text-slate-400 font-mono whitespace-nowrap shrink-0">{reservePlayers.length}{tx('名', '', '')}</span>
              </div>

              {reservePlayers.length === 0 ? (
                <div className="text-center py-4 text-xs text-slate-500">
                  {tx(
                    '現在ベンチ外の選手はいません。全選手がスタメンまたはベンチに登録されています。',
                    'No players outside the squad. Everyone is in the Starting XI or on the bench.',
                    'No hay reservas fuera de la convocatoria.'
                  )}
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {reservePlayers.map(p => {
                    const isInjured = p.injury?.isInjured || p.injuryStatus === 'INJURED';
                    const remSta = getPlayerStaminaPercent(p);
                    const tier = getStaminaTier(remSta);
                    const isLowStamina = remSta < 50;
                    const isSuspended = p.suspension?.isSuspended;
                    const isSelected = selectedPlayerId === p.id;

                    return (
                      <div
                        key={p.id}
                        draggable={!isInjured && !isSuspended}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', p.id);
                          setSelectedPlayerId(p.id);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const draggedId = e.dataTransfer.getData('text/plain') || selectedPlayerId;
                          if (draggedId && draggedId !== p.id) {
                            handleSwapBetween(draggedId, p.id);
                          }
                        }}
                        onClick={() => {
                          if (selectedPlayerId) {
                            if (selectedPlayerId === p.id) {
                              setSelectedPlayerId(null);
                            } else {
                              handleSwapBetween(selectedPlayerId, p.id);
                            }
                          } else {
                            setSelectedPlayerId(p.id);
                          }
                        }}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 sm:p-3 rounded-xl border transition-all cursor-pointer ${
                          isSelected 
                            ? 'border-yellow-400 bg-yellow-950/30'
                            : selectedPlayerId && !isInjured && !isSuspended
                              ? 'border-yellow-500/50 hover:bg-yellow-950/20'
                              : 'border-white/[0.07] bg-[#0b0f17]/40 hover:border-white/[0.10]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full shrink-0">
                            <AbstractPlayerAvatar
                              position={p.position}
                              shirtNumber={p.shirtNumber}
                              primaryColor={userClub?.primaryColor}
                              size="xs"
                              showPositionBadge={false}
                              isSelected={isSelected}
                              isUnavailable={isInjured || isSuspended}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className="text-slate-500 hover:text-yellow-300 font-mono text-[11px] font-bold cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                                title={tx('クリックして背番号を変更', 'Click to edit shirt number', 'Clic para cambiar dorsal')}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingShirtPlayer(p);
                                  setShirtInputNumber(p.shirtNumber);
                                  setShirtConflict(null);
                                }}
                              >
                                {formatShirtTag(p.shirtNumber)}
                              </span>
                              <span className="font-semibold text-slate-300 font-mono text-xs shrink-0 whitespace-nowrap">{p.position}</span>
                              <span className="text-xs sm:text-sm font-bold text-slate-100 truncate">{localizePlayer(p.name)}</span>
                              <span className="text-[11px] font-mono text-slate-400 font-normal whitespace-nowrap">({p.age}{tx('歳', 'y', 'a')})</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5">
                              {isInjured && (
                                <span className="px-1.5 py-0.2 rounded bg-red-950 text-red-400 text-[9px] font-bold border border-red-800 whitespace-nowrap">
                                  {tx(
                                    `負傷 (全治${p.injury?.recoveryDays || p.injuryDaysRemaining || 7}日)`,
                                    `Injured (${p.injury?.recoveryDays || p.injuryDaysRemaining || 7}d)`,
                                    `Lesión (${p.injury?.recoveryDays || p.injuryDaysRemaining || 7}d)`
                                  )}
                                </span>
                              )}
                              {isLowStamina && (
                                <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border whitespace-nowrap ${tier.badgeClass}`}>
                                  {tx(`残スタミナ低下 (${remSta}%)`, `Low Stamina (${remSta}%)`, `Baja Energía (${remSta}%)`)}
                                </span>
                              )}
                              {isSuspended && (
                                <span className="px-1.5 py-0.2 rounded bg-purple-950 text-purple-400 text-[9px] font-bold border border-purple-800 whitespace-nowrap">
                                  {tx('出場停止', 'Suspended', 'Sancionado')}
                                </span>
                              )}
                              {p.retirementAnnounced && !p.isRetired && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-950/90 text-amber-300 text-[9px] font-bold border border-amber-500/50 whitespace-nowrap">
                                  {tx('今シーズン限りで引退', 'Retiring End of Season', 'Retiro Fin Temp.')}
                                </span>
                              )}
                              {!isInjured && !isSuspended && (
                                <span className="px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-400 text-[9px] font-semibold border border-emerald-800/60 whitespace-nowrap">
                                  {tx('出場可', 'Available', 'Disponible')}
                                </span>
                              )}
                              <span className="text-[10px] text-slate-400 font-mono tabular-nums whitespace-nowrap">
                                STA {p.stamina ?? 75} · <span className={tier.textColor}>{remSta}%</span>
                                {daysUntilNextMatch > 0 && (() => {
                                  const predSta = getPredictedStaminaForNextMatch(p);
                                  if (predSta === remSta) return null;
                                  return <span className={`ml-1 ${getStaminaTier(predSta).textColor}`}>→{predSta}%</span>;
                                })()} ({localizeRecoveryState(p.recoveryState, language)})
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t border-white/[0.06] sm:border-t-0">
                          <div className="flex items-center gap-2 shrink-0">
                            {renderConditionDot(p.condition)}
                            <span className="text-xs font-mono font-bold text-slate-200 tabular-nums">{p.ovr}</span>
                          </div>
                          {selectedPlayerId && selectedPlayerId !== p.id ? (
                            <button
                              type="button"
                              disabled={isInjured || isSuspended}
                              className={`min-h-[34px] px-2.5 py-1 rounded text-[10px] font-bold whitespace-nowrap ${
                                isInjured || isSuspended 
                                  ? 'bg-slate-800 text-slate-600 cursor-not-allowed' 
                                  : 'bg-blue-600 text-white'
                              }`}
                            >
                              {tx('入替', 'Swap', 'Cambiar')}
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); onSelectPlayer(p); }}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] border border-white/[0.10] cursor-pointer whitespace-nowrap"
                              >
                                {tx('詳細', 'Info', 'Info')}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setReplacingPlayer(p); }}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 text-[10px] font-bold border border-blue-500/40 cursor-pointer flex items-center gap-1 whitespace-nowrap"
                                title={tx('別の選手と入れ替える', 'Replace with another player', 'Reemplazar jugador')}
                              >
                                <ArrowLeftRight className="w-2.5 h-2.5" />
                                <span>{tx('変更', 'Swap', 'Camb.')}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isInjured || isSuspended}
                                onClick={(e) => { e.stopPropagation(); handlePromoteToBench(p.id); }}
                                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[10px] border font-semibold whitespace-nowrap ${
                                  isInjured || isSuspended
                                    ? 'bg-[#121926] text-slate-600 border-white/[0.08] cursor-not-allowed'
                                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-emerald-400 border-white/[0.10]'
                                }`}
                              >
                                {isInjured ? tx('負傷中', 'Injured', 'Lesión') : isSuspended ? tx('出場停止', 'Susp.', 'Sanc.') : tx('ベンチへ', 'To Bench', 'Al banquillo')}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>

        </div>
        </div>
      )}

      {/* TAB 2: TACTICAL INSTRUCTIONS */}
      {activeSubTab === 'instructions' && (
        <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-xl space-y-6">
          <div className="border-b border-white/[0.08] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-white">
                  {tx('詳細戦術パラメータ設定', 'Tactical Instructions', 'Instrucciones Tácticas')}
                </h3>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap ${
                  tactics.philosophyAligned !== false && !tactics.isCustomTactics
                    ? 'bg-emerald-500/15 text-emerald-300 border border-blue-500/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                }`}>
                  {tactics.philosophyAligned !== false && !tactics.isCustomTactics
                    ? tx(`監督哲学と連動中: ${state.manager.tacticalType}`, `Philosophy Aligned: ${state.manager.tacticalType}`, `Filosofía activa`)
                    : tx('カスタム設定中', 'Custom Tactics', 'Táctica personalizada')}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {tx(
                  'プレースタイルや相手クラブの相性に合わせて、攻撃・守備の原則を設定します。',
                  'Configure attacking and defensive principles to match your squad profile and opponents.',
                  'Ajusta los principios ofensivos y defensivos según tu plantilla y rival.'
                )}
              </p>
            </div>
            {userClub && (
              <button
                type="button"
                onClick={() => {
                  const aligned = getPhilosophyAlignedTacticsForClub(userClub, state.players, state.manager);
                  const preservedLineupTactics: TeamTactics = {
                    ...tactics,
                    formation: aligned.formation,
                    instructions: aligned.instructions,
                    sliders: aligned.sliders,
                    philosophyAligned: true,
                    isCustomTactics: false,
                    philosophyTag: aligned.philosophyTag,
                  };
                  const withFormation = updateTacticsFormation(preservedLineupTactics, aligned.formation, state.players);
                  onUpdateTactics({
                    ...withFormation,
                    sliders: aligned.sliders,
                    philosophyAligned: true,
                    isCustomTactics: false,
                    philosophyTag: aligned.philosophyTag,
                  });
                  setToastMessage(
                    tx(
                      `監督哲学（${state.manager.tacticalType}）の基本戦術に戻しました。`,
                      `Reset to manager philosophy (${state.manager.tacticalType}).`,
                      `Restaurado a la filosofía del entrenador.`
                    )
                  );
                  setTimeout(() => setToastMessage(null), 3000);
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-bold border border-blue-500/30 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{tx('監督哲学に戻す', 'Reset to Philosophy', 'Restaurar filosofía')}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Live Tactical Diagram Preview Pitch */}
            <div className="lg:col-span-4 bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="font-bold text-emerald-400 uppercase tracking-wider">
                  {tx('戦術連動プレビュー', 'LIVE TACTICAL PREVIEW', 'VISTA TÁCTICA EN VIVO')}
                </span>
                <span className="text-slate-400">{tr(tactics.formation)}</span>
              </div>
              <div className="relative w-full aspect-[3/4] pitch-pattern rounded-xl border border-emerald-600/40 overflow-hidden select-none">
                <svg className="absolute inset-0 w-full h-full opacity-35 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
                  <rect x="5%" y="4%" width="90%" height="92%" fill="none" stroke="#fff" strokeWidth="1.5" />
                  <line x1="5%" y1="50%" x2="95%" y2="50%" stroke="#fff" strokeWidth="1.5" />
                  <circle cx="50%" cy="50%" r="14%" fill="none" stroke="#fff" strokeWidth="1.5" />
                  <rect x="25%" y="4%" width="50%" height="16%" fill="none" stroke="#fff" strokeWidth="1.5" />
                  <rect x="25%" y="80%" width="50%" height="16%" fill="none" stroke="#fff" strokeWidth="1.5" />
                </svg>
                <TacticalOverlaySVG
                  instructions={tactics.instructions}
                  sliders={resolveEffectiveSliders(tactics)}
                  starterCoords={starters.map(s => ({ x: s.pitchX, y: s.pitchY, position: s.position }))}
                />
                {starters.map(item => {
                  const p = item.player;
                  if (!p) return null;
                  const kitBg = userClub?.primaryColor || '#059669';
                  const inkCol = getContrastInkColor(kitBg);
                  const numLabel = p.shirtNumber > 0 && p.shirtNumber <= 99 ? p.shirtNumber : '--';
                  return (
                    <div
                      key={p.id}
                      style={{ left: `${item.pitchX}%`, top: `${item.pitchY}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                    >
                      <div
                        className="w-5 h-5 rounded-full border flex items-center justify-center text-[8px] font-mono font-black shadow"
                        style={{
                          backgroundColor: kitBg,
                          color: inkCol,
                          borderColor: inkCol === '#0f172a' ? 'rgba(15,23,42,0.45)' : 'rgba(255,255,255,0.8)'
                        }}
                      >
                        {numLabel}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono text-slate-400 pt-0.5">
                <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-emerald-400 inline-block" />{tx('攻撃ベクトル', 'Attack Vectors', 'Ataque')}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-sky-400 inline-block" />{tx('守備ライン・ブロック', 'Block / Line', 'Bloque')}</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400/60 inline-block" />{tx('プレスゾーン', 'Press Zone', 'Presión')}</span>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* 5-Axis Tactical Sliders Panel (placed at top so users can adjust immediately during career) */}
              <div className="sm:col-span-2">
                <TacticalSlidersPanel
                  tactics={tactics}
                  onChange={next => onUpdateTactics(next)}
                />
              </div>

            {/* Attacking Style */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300">
                {tx('攻撃スタイル (Build-up)', 'Attacking Style (Build-up)', 'Estilo ofensivo (Salida)')}
              </label>
              <select
                value={tactics.instructions.attackingStyle}
                onChange={e => {
                  const nextInstr = { ...tactics.instructions, attackingStyle: e.target.value as any };
                  const anchor = getInstructionAnchorSliders(nextInstr);
                  const cur = resolveEffectiveSliders(tactics);
                  onUpdateTactics({
                    ...tactics,
                    philosophyAligned: false,
                    isCustomTactics: true,
                    instructions: nextInstr,
                    sliders: { ...cur, buildUp: anchor.buildUp, attackingWidth: anchor.attackingWidth }
                  });
                }}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
              >
                <option value="ポゼッション・パス">{tx('ポゼッション・パス（ショートパスでじっくり崩す）', 'Possession Passing (Patient short build-up)', 'Posesión y toque (Elaboración en corto)')}</option>
                <option value="ダイレクト・カウンター">{tx('ダイレクト・カウンター（ボール奪取時即座に縦へ）', 'Direct Counter (Fast vertical transitions)', 'Contraataque directo (Transición rápida)')}</option>
                <option value="サイド攻撃・クロス">{tx('サイド攻撃・クロス（ウイング突破から中央へ放り込む）', 'Wing Play & Crosses (Stretch wide & deliver)', 'Juego por bandas y centros')}</option>
                <option value="中央突破">{tx('中央突破（バイタルエリアでワンツー連携）', 'Through the Middle (Quick central combinations)', 'Ataque por el centro (Paredes interiores)')}</option>
                <option value="偽9番・流動的ゼロトップ">{tx('偽9番・流動的ゼロトップ（CFが引いて中盤数的優位）', 'False 9 Fluid (CF drops deep to overload midfield)', 'Falso 9 fluido (Superioridad en el medio)')}</option>
                <option value="ポジショナルプレー・ハーフスペース攻略">{tx('ポジショナルプレー・ハーフスペース攻略（位置的優位とポケット侵入）', 'Positional Play (Half-space penetration)', 'Juego de posición (Medios espacios)')}</option>
                <option value="ティキタカ・超近距離パス回し">{tx('ティキタカ・超近距離パス回し（密集三角関係パスワーク）', 'Tiki-Taka (Tight triangular passing)', 'Tiki-Taka (Triángulos cortos rápidos)')}</option>
                <option value="ロングボール・ターゲットマン">{tx('ロングボール・ターゲットマン（最前線起点にセカンドボール狙い）', 'Long Ball Target Man (Direct aerial & 2nd balls)', 'Balón largo a referencia (Segundas jugadas)')}</option>
              </select>
            </div>

            {/* Defensive Style */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300">
                {tx('守備スタイル (Defensive Approach)', 'Defensive Style', 'Estilo defensivo')}
              </label>
              <select
                value={tactics.instructions.defensiveStyle}
                onChange={e => onUpdateTactics({
                  ...tactics,
                  philosophyAligned: false,
                  isCustomTactics: true,
                  instructions: { ...tactics.instructions, defensiveStyle: e.target.value as any }
                })}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
              >
                <option value="ハイプレス">{tx('ハイプレス（敵陣深くからボール狩り）', 'High Press (Hunt high up the pitch)', 'Presión alta (Robo en campo rival)')}</option>
                <option value="ミドルブロック">{tx('ミドルブロック（中盤で網を張りパスカット）', 'Mid Block (Compact midfield trap)', 'Bloque medio (Cierre en medular)')}</option>
                <option value="ローブロック・堅守">{tx('ローブロック・堅守（自陣ペナルティエリア前を固める）', 'Low Block (Protect the penalty box)', 'Bloque bajo sólido (Proteger área)')}</option>
                <option value="ゲーゲンプレス">{tx('ゲーゲンプレス（奪われた瞬間5秒以内の全力即時奪還）', 'Gegenpressing (Immediate 5-sec counter-press)', 'Gegenpressing (Presión tras pérdida)')}</option>
                <option value="オールコート・マンツーマン">{tx('オールコート・マンツーマン（全選手密着マンマーク徹底）', 'All-Pitch Man-Marking (Tight individual duels)', 'Marcaje al hombre en todo el campo')}</option>
                <option value="カテナチオ・中央完全封鎖">{tx('カテナチオ・中央完全封鎖（イタリア伝統の堅牢中央ロック）', 'Catenaccio (Lock down the central corridor)', 'Catenaccio (Cerrojo central)')}</option>
                <option value="サイド誘導トラップ">{tx('サイド誘導トラップ（外側へ追い込みタッチライン際で刈り取る）', 'Touchline Trap (Force play wide and press)', 'Trampa hacia banda (Encerrar en línea)')}</option>
              </select>
            </div>

            {/* Press Intensity */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300">
                {tx('プレッシング強度 (Pressing Intensity)', 'Pressing Intensity', 'Intensidad de presión')}
              </label>
              <select
                value={tactics.instructions.pressIntensity}
                onChange={e => {
                  const nextInstr = { ...tactics.instructions, pressIntensity: e.target.value as any };
                  const anchor = getInstructionAnchorSliders(nextInstr);
                  const cur = resolveEffectiveSliders(tactics);
                  onUpdateTactics({
                    ...tactics,
                    philosophyAligned: false,
                    isCustomTactics: true,
                    instructions: nextInstr,
                    sliders: { ...cur, pressIntensity: anchor.pressIntensity }
                  });
                }}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
              >
                <option value="非常に激しい">{tx('非常に激しい（スタミナを消費して球際激突）', 'Very Intense (High stamina drain, aggressive duels)', 'Muy intensa (Alto desgaste físico)')}</option>
                <option value="標準的">{tx('標準的（バランスの取れたプレス管理）', 'Balanced (Measured pressing)', 'Equilibrada (Presión medida)')}</option>
                <option value="自陣引き気味">{tx('自陣引き気味（スタミナ温存・省エネ守備）', 'Drop Deep (Conserve stamina)', 'Replegado (Ahorrar energía)')}</option>
                <option value="相手CB・GK限定猛プレス">{tx('相手CB・GK限定猛プレス（ビルドアップの出足を狙い撃ち）', 'Press CBs & GK (Disrupt build-up)', 'Presión a centrales y portero')}</option>
                <option value="セカンドボール回収特化">{tx('セカンドボール回収特化（ルーズボール予測で先回り奪取）', 'Second-Ball Focus (Win loose balls)', 'Especializado en segundas jugadas')}</option>
              </select>
            </div>

            {/* Defensive Line */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300">
                {tx('ディフェンスラインの高さ (Defensive Line)', 'Defensive Line Height', 'Altura de la línea defensiva')}
              </label>
              <select
                value={tactics.instructions.defensiveLine}
                onChange={e => {
                  const nextInstr = { ...tactics.instructions, defensiveLine: e.target.value as any };
                  const anchor = getInstructionAnchorSliders(nextInstr);
                  const cur = resolveEffectiveSliders(tactics);
                  onUpdateTactics({
                    ...tactics,
                    philosophyAligned: false,
                    isCustomTactics: true,
                    instructions: nextInstr,
                    sliders: { ...cur, defensiveLine: anchor.defensiveLine }
                  });
                }}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
              >
                <option value="ハイライン">{tx('ハイライン（オフサイドトラップ、コンパクト陣形）', 'High Line (Compact shape & offside trap)', 'Línea alta (Bloque compacto)')}</option>
                <option value="標準">{tx('標準（バランスの取れた位置取り）', 'Standard (Balanced depth)', 'Estándar (Profundidad equilibrada)')}</option>
                <option value="ディープライン">{tx('ディープライン（裏のスペースを警戒し深めに配置）', 'Deep Line (Guard space in behind)', 'Línea baja (Proteger la espalda)')}</option>
                <option value="超ハイライン・オフサイドトラップ特化">{tx('超ハイライン・オフサイドトラップ特化（センターライン付近まで押し上げ）', 'Ultra-High Line (Aggressive offside trap)', 'Línea muy alta (Fuera de juego agresivo)')}</option>
                <option value="可変ディフェンスライン">{tx('可変ディフェンスライン（ボール位置に応じ臨機応変に伸縮）', 'Dynamic Line (Shifts with ball position)', 'Línea adaptable (Según balón)')}</option>
              </select>
            </div>

            {/* Tempo */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300">
                {tx('試合のテンポ・ペース配分 (Tempo)', 'Match Tempo', 'Ritmo de partido')}
              </label>
              <select
                value={tactics.instructions.tempo}
                onChange={e => {
                  const nextInstr = { ...tactics.instructions, tempo: e.target.value as any };
                  const anchor = getInstructionAnchorSliders(nextInstr);
                  const cur = resolveEffectiveSliders(tactics);
                  onUpdateTactics({
                    ...tactics,
                    philosophyAligned: false,
                    isCustomTactics: true,
                    instructions: nextInstr,
                    sliders: { ...cur, tempo: anchor.tempo }
                  });
                }}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
              >
                <option value="高速テンポ">{tx('高速テンポ（素早いパス回し、攻守の切り替え最優先）', 'Fast Tempo (Quick passing & transitions)', 'Ritmo alto (Pase y transición rápidos)')}</option>
                <option value="標準">{tx('標準テンポ', 'Standard Tempo', 'Ritmo estándar')}</option>
                <option value="じっくりビルドアップ">{tx('じっくりビルドアップ（安全第一、無理な勝負は避ける）', 'Patient Build-Up (Low-risk possession)', 'Elaboración pausada (Sin riesgos)')}</option>
                <option value="電光石火・超ハイテンポ">{tx('電光石火・超ハイテンポ（1タッチ2タッチの超高速展開）', 'Hyper Tempo (1-2 touch blistering pace)', 'Ritmo vertiginoso (1-2 toques)')}</option>
                <option value="緩急コントロール・ゲーム支配">{tx('緩急コントロール・ゲーム支配（試合時間をコントロール）', 'Controlled Rhythm (Dictate match flow)', 'Control de ritmo (Dominar tiempos)')}</option>
              </select>
            </div>

            {/* Counter Urgency */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300">
                {tx('カウンター意識 (Counter Urgency)', 'Transition / Counter Approach', 'Transición ofensiva')}
              </label>
              <select
                value={tactics.instructions.counterUrgency}
                onChange={e => onUpdateTactics({
                  ...tactics,
                  philosophyAligned: false,
                  isCustomTactics: true,
                  instructions: { ...tactics.instructions, counterUrgency: e.target.value as any }
                })}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
              >
                <option value="ボール奪取時即カウンター">{tx('ボール奪取時即カウンター（前線へ矢のような速攻）', 'Counter Immediately (Direct forward thrust)', 'Contraataque inmediato')}</option>
                <option value="一度落ち着いて組み立て">{tx('一度落ち着いて組み立て（ボールを保持し陣形を整える）', 'Hold & Regroup (Keep possession first)', 'Calmar y reorganizar')}</option>
                <option value="サイド高速展開カウンター">{tx('サイド高速展開カウンター（ウイングの走力を活かした幅広カウンター）', 'Wide Fast Counter (Exploit wing pace)', 'Contra rápida por bandas')}</option>
                <option value="ファウルストップ警戒・ボールキープ">{tx('ファウルストップ警戒・ボールキープ（身体を入れて確実にファウル獲得またはキープ）', 'Shield & Keep Ball (Draw fouls, keep control)', 'Proteger balón y forzar faltas')}</option>
              </select>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ROLES & SET PIECES */}
      {activeSubTab === 'roles' && (
        <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-xl space-y-5">
          <div className="border-b border-white/[0.08] pb-3">
            <h3 className="text-base font-bold text-white">
              {tx('キャプテン & セットプレーキッカー指名', 'Captain & Set-Piece Takers', 'Capitán y Lanzadores')}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {tx(
                'リーダーシップやキック精度に応じた役割分担を決定します。',
                'Assign key on-pitch responsibilities based on leadership and technical ability.',
                'Asigna roles clave según liderazgo y precisión.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-300 mb-1 block">{tx('キャプテン (主将)', 'Captain', 'Capitán')}</label>
              <select
                value={tactics.roles.captainId || ''}
                onChange={e => onUpdateTactics({
                  ...tactics,
                  roles: { ...tactics.roles, captainId: e.target.value }
                })}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2.5 text-xs text-white"
              >
                {starters.map(({ player: p }) => p && (
                  <option key={p.id} value={p.id}>{localizePlayer(p.name)} ({p.position}, OVR {p.ovr})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 mb-1 block">{tx('PKキッカー', 'Penalty Taker', 'Lanzador de Penaltis')}</label>
              <select
                value={tactics.roles.penaltyTakerId || ''}
                onChange={e => onUpdateTactics({
                  ...tactics,
                  roles: { ...tactics.roles, penaltyTakerId: e.target.value }
                })}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2.5 text-xs text-white"
              >
                {starters.map(({ player: p }) => p && (
                  <option key={p.id} value={p.id}>{localizePlayer(p.name)} (SHO {p.shooting})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 mb-1 block">{tx('FKキッカー (直接・間接)', 'Free-Kick Taker', 'Lanzador de Faltas')}</label>
              <select
                value={tactics.roles.freeKickTakerId || ''}
                onChange={e => onUpdateTactics({
                  ...tactics,
                  roles: { ...tactics.roles, freeKickTakerId: e.target.value }
                })}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2.5 text-xs text-white"
              >
                {starters.map(({ player: p }) => p && (
                  <option key={p.id} value={p.id}>{localizePlayer(p.name)} (PAS {p.passing})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 mb-1 block">{tx('CKキッカー (コーナーキック)', 'Corner Taker', 'Lanzador de Córners')}</label>
              <select
                value={tactics.roles.cornerTakerId || ''}
                onChange={e => onUpdateTactics({
                  ...tactics,
                  roles: { ...tactics.roles, cornerTakerId: e.target.value }
                })}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2.5 text-xs text-white"
              >
                {starters.map(({ player: p }) => p && (
                  <option key={p.id} value={p.id}>{localizePlayer(p.name)} (PAS {p.passing})</option>
                ))}
              </select>
            </div>
          </div>

          {/* Set-Piece Routines & Placement Tactics */}
          <div className="mt-4 pt-4 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 mb-1 block">{tx('CKルーティン', 'Corner Routine', 'Rutina de Córner')}</label>
              <select
                value={tactics.setPieceRoutines?.cornerRoutine || 'penalty_spot'}
                onChange={e => onUpdateTactics({
                  ...tactics,
                  setPieceRoutines: {
                    cornerRoutine: e.target.value as 'near_post' | 'far_post' | 'short_corner' | 'penalty_spot',
                    freeKickRoutine: tactics.setPieceRoutines?.freeKickRoutine || 'inswinger_cross',
                    throwInRoutine: tactics.setPieceRoutines?.throwInRoutine || 'short_keep'
                  }
                })}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2 text-xs text-white"
              >
                <option value="near_post">{tx('ニアポスト狙い', 'Near Post', 'Primer Palo')}</option>
                <option value="far_post">{tx('ファーポスト折返し', 'Far Post', 'Segundo Palo')}</option>
                <option value="penalty_spot">{tx('ペナルティスポット集中', 'Penalty Spot', 'Punto de Penalti')}</option>
                <option value="short_corner">{tx('ショートコーナー', 'Short Corner', 'Córner Corto')}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 mb-1 block">{tx('FKルーティン', 'Free-Kick Routine', 'Rutina de Falta')}</label>
              <select
                value={tactics.setPieceRoutines?.freeKickRoutine || 'inswinger_cross'}
                onChange={e => onUpdateTactics({
                  ...tactics,
                  setPieceRoutines: {
                    cornerRoutine: tactics.setPieceRoutines?.cornerRoutine || 'penalty_spot',
                    freeKickRoutine: e.target.value as 'direct_shot' | 'inswinger_cross' | 'quick_short' | 'far_post_header',
                    throwInRoutine: tactics.setPieceRoutines?.throwInRoutine || 'short_keep'
                  }
                })}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2 text-xs text-white"
              >
                <option value="direct_shot">{tx('直接シュート', 'Direct Shot', 'Tiro Directo')}</option>
                <option value="inswinger_cross">{tx('インスイングクロス', 'Inswinger Cross', 'Centro Cerrado')}</option>
                <option value="far_post_header">{tx('ファー合わせヘッド', 'Far-Post Header', 'Cabeza Segundo Palo')}</option>
                <option value="quick_short">{tx('クイックリスタート', 'Quick Short', 'Rápido en Corto')}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 mb-1 block">{tx('スローイン方針', 'Throw-In Routine', 'Saque de Banda')}</label>
              <select
                value={tactics.setPieceRoutines?.throwInRoutine || 'short_keep'}
                onChange={e => onUpdateTactics({
                  ...tactics,
                  setPieceRoutines: {
                    cornerRoutine: tactics.setPieceRoutines?.cornerRoutine || 'penalty_spot',
                    freeKickRoutine: tactics.setPieceRoutines?.freeKickRoutine || 'inswinger_cross',
                    throwInRoutine: e.target.value as 'short_keep' | 'long_throw_box'
                  }
                })}
                className="w-full bg-slate-800 border border-white/[0.10] rounded-xl p-2 text-xs text-white"
              >
                <option value="short_keep">{tx('ショート保持', 'Short Keep', 'Mantener Corto')}</option>
                <option value="long_throw_box">{tx('ロングスロー投入', 'Long Throw into Box', 'Saque Largo al Área')}</option>
              </select>
            </div>
          </div>

          {/* Squad Registration Quotas Panel */}
          {userClub && onUpdateState && (() => {
            const quotas = getSquadRegistrationQuotas(userClub);
            const squadList = userClub.playerIds.map(id => state.players[id]).filter(Boolean);
            const regSet = new Set(
              state.squadRegistration?.clubId === userClub.id && state.squadRegistration?.season === state.season
                ? state.squadRegistration.registeredPlayerIds
                : squadList.slice().sort((a, b) => (b.ovr || 0) - (a.ovr || 0)).slice(0, quotas.maxSeniorSlots).map(p => p.id)
            );
            const foreignCount = squadList.filter(p => regSet.has(p.id) && p.nationality !== quotas.domesticCountry).length;
            const homegrownCount = squadList.filter(p => regSet.has(p.id) && p.nationality === quotas.domesticCountry).length;
            return (
              <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-white">{tx('リーグ選手登録枠管理', 'Squad Registration Quotas', 'Inscripción de Plantilla')}</span>
                  <span className="font-mono text-[11px] text-slate-300">
                    {tx(
                      `登録 ${regSet.size}/${quotas.maxSeniorSlots} · 外国籍 ${foreignCount}/${quotas.maxForeignSlots} · 国内育成 ${homegrownCount}/${quotas.minHomegrownSlots}`,
                      `Reg ${regSet.size}/${quotas.maxSeniorSlots} · Foreign ${foreignCount}/${quotas.maxForeignSlots} · HG ${homegrownCount}/${quotas.minHomegrownSlots}`,
                      `Insc ${regSet.size}/${quotas.maxSeniorSlots} · Extr ${foreignCount}/${quotas.maxForeignSlots} · Cantera ${homegrownCount}/${quotas.minHomegrownSlots}`
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                  {squadList.map(pl => {
                    const isReg = regSet.has(pl.id);
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => {
                          const res = togglePlayerRegistration(state, pl.id);
                          if (res.ok) onUpdateState(res.state);
                        }}
                        className={`px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                          isReg
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                            : 'bg-slate-900 border-white/[0.08] text-slate-500'
                        }`}
                      >
                        {localizePlayer(pl.name)} {pl.injury?.isInjured ? '🏥' : pl.suspension?.isSuspended ? '🟥' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* PLAYER REPLACEMENT MODAL (Requirement 1, 2, 3) */}
      {replacingPlayer && (
        <PlayerReplacementModal
          isOpen={true}
          oldPlayer={replacingPlayer}
          state={state}
          tactics={tactics}
          onCompleteReplacement={handleReplacementComplete}
          onClose={() => setReplacingPlayer(null)}
        />
      )}

      {/* SHIRT NUMBER EDIT MODAL */}
      {editingShirtPlayer && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#121926] border border-white/[0.08] rounded-2xl p-6 shadow-2xl text-left">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08] mb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>{tx('背番号編集', 'Edit Shirt Number', 'Editar Dorsal')}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono font-bold">1–99</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  <strong className="text-white">{localizePlayer(editingShirtPlayer.name)}</strong> ({tx('現在', 'Current', 'Actual')} #{editingShirtPlayer.shirtNumber})
                </p>
              </div>
              <button
                type="button"
                onClick={() => { setEditingShirtPlayer(null); setShirtConflict(null); }}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            {shirtConflict ? (
              <div className="space-y-4">
                <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-200 leading-relaxed">
                    {language === 'en' ? (
                      <>
                        <strong>#{shirtConflict.desiredNumber}</strong> is already worn by <strong className="text-white">{localizePlayer(shirtConflict.conflictPlayer.name)}</strong>.
                        <div className="mt-1 text-slate-300">
                          Swap shirt numbers so {localizePlayer(shirtConflict.conflictPlayer.name)} takes #{editingShirtPlayer.shirtNumber}?
                        </div>
                      </>
                    ) : language === 'es' ? (
                      <>
                        El dorsal <strong>#{shirtConflict.desiredNumber}</strong> ya lo lleva <strong className="text-white">{localizePlayer(shirtConflict.conflictPlayer.name)}</strong>.
                        <div className="mt-1 text-slate-300">
                          ¿Intercambiar dorsales para que {localizePlayer(shirtConflict.conflictPlayer.name)} pase a llevar el #{editingShirtPlayer.shirtNumber}?
                        </div>
                      </>
                    ) : (
                      <>
                        <strong>背番号 #{shirtConflict.desiredNumber}</strong> は既に <strong className="text-white">{localizePlayer(shirtConflict.conflictPlayer.name)}</strong> が着用しています。
                        <div className="mt-1 text-slate-300">
                          背番号をスワップ（交換）して、{localizePlayer(shirtConflict.conflictPlayer.name)} には以前の背番号 #{editingShirtPlayer.shirtNumber} を割り当てますか？
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleShirtNumberChange(shirtConflict.targetPlayerId, shirtConflict.desiredNumber, true)}
                    className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-all shadow-md cursor-pointer"
                  >
                    {tx('スワップして変更', 'Swap Numbers', 'Intercambiar')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShirtConflict(null)}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    {tx('別の番号を選ぶ', 'Choose Another', 'Elegir otro')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">{tx('新しい背番号 (1〜99)', 'New Shirt Number (1–99)', 'Nuevo Dorsal (1–99)')}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={shirtInputNumber}
                      onChange={e => setShirtInputNumber(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
                      className="w-24 bg-slate-800 border border-white/[0.10] rounded-xl px-3.5 py-2.5 text-center text-xl font-mono font-bold text-white focus:outline-none focus:border-blue-500"
                    />
                    <span className="text-xs text-slate-400">{tx('番', '', '')}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleShirtNumberChange(editingShirtPlayer.id, shirtInputNumber, false)}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md shadow-blue-600/20 cursor-pointer"
                  >
                    {tx('決定して保存', 'Save Number', 'Guardar')}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setEditingShirtPlayer(null); setShirtConflict(null); }}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    {tx('キャンセル', 'Cancel', 'Cancelar')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
