import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Club, MatchEvent, Player, TeamTactics } from '../../types/game';
import { FORMATION_TEMPLATES } from '../../engine/tacticsEngine';
import { formatPlayerShortName } from '../../utils/playerNameFormat';
import { getLocalizedPlayerName } from '../../i18n/playerNameLocalizer';
import { PITCH_H, PITCH_W } from './goalReplayChoreographer';
import { TacticalMotionProfile, deriveTacticalMotionProfile } from './tacticsMotionProfile';
import { resolveMatchKitColors } from './kitClashHelper';
import {
  ComboKind,
  SimPlayerPos,
  chooseNextLinkedPass,
  computeLaneBlockTarget,
  detectPassInterception
} from './livePitchTactics';
import {
  PitchRoleGroup,
  classifyPitchRole,
  computeRoleTargetPosition,
  enforceTeamDefensiveBoundsAndSpacing
} from './pitchPositionBounds';

interface LiveBroadcastPitchProps {
  homeClub: Club | undefined;
  awayClub: Club | undefined;
  homeTactics: TeamTactics;
  awayTactics: TeamTactics;
  players: Record<string, Player>;
  minute: number;
  revealedEvents: MatchEvent[];
  activeHighlightEvent: MatchEvent | null;
  matchPhase: string;
  simSpeed?: number;
  isPlaying?: boolean;
  language: 'ja' | 'en' | 'es';
  localizeDescription: (desc?: string) => string;
  onOpenEventsTab?: () => void;
}

interface StaticPlayerNode {
  id: string;
  playerId: string;
  isHome: boolean;
  baseX: number;
  baseY: number;
  depthRank: number;
  label: string;
  shirt: string;
  color: string;
  ink: string;
  isGk: boolean;
  isDefender: boolean;
  role: PitchRoleGroup;
  idx: number;
}

interface PendingAction {
  key: string;
  event: MatchEvent;
  outcome: 'goal' | 'penalty' | 'own_goal' | 'save' | 'woodwork' | 'big_chance';
  attackingIsHome: boolean;
  scorerNodeId: string | null;
  assisterNodeId: string | null;
  gkNodeId: string | null;
  scorerName: string;
  assisterName?: string;
  labelJa: string;
  labelEn: string;
  labelEs: string;
  isCorner: boolean;
  isPenalty: boolean;
  isHeader: boolean;
  isChip: boolean;
  isCurler: boolean;
  isLongRange: boolean;
  flankSign: number;
  cornerLat: number;
  stage: 'to_assister' | 'to_spot' | 'to_scorer' | 'hold_shot' | 'shot';
  stageTimer: number;
  stageDuration: number;
  /** Real live coordinate where shot/pass starts */
  fromX: number;
  fromY: number;
  /** Real target coordinate */
  targetX: number;
  targetY: number;
  curveX?: number;
  curveY?: number;
  impacted: boolean;
  gkDiveY: number;
}

/** Attacking-team relative coordinates mapped cleanly to horizontal broadcast pitch */
function attackPos(isHome: boolean, distFromGoal: number, lateral: number): { x: number; y: number } {
  const x = isHome ? 97 - distFromGoal : 3 + distFromGoal;
  const y = isHome ? 31 + lateral : 31 - lateral;
  return {
    x: Math.max(0.8, Math.min(99.2, x)),
    y: Math.max(3.5, Math.min(PITCH_H - 3.5, y))
  };
}

function parseCornerLat(desc: string, seed: number): { lat: number; high: boolean } {
  const sign = seed % 2 === 0 ? 1 : -1;
  if (desc.includes('中央')) return { lat: 0.4 * sign, high: false };
  if (desc.includes('右上')) return { lat: 3.1, high: true };
  if (desc.includes('左上')) return { lat: -3.1, high: true };
  if (desc.includes('右隅')) return { lat: 3.2, high: false };
  if (desc.includes('左隅')) return { lat: -3.2, high: false };
  if (desc.includes('ニア')) return { lat: 2.2 * sign, high: false };
  if (desc.includes('ファー')) return { lat: -2.6 * sign, high: false };
  return { lat: 2.7 * sign, high: desc.includes('ボレー') || desc.includes('カーブ') || desc.includes('ミドル') };
}

function parseFlankSign(desc: string, seed: number): number {
  if (desc.includes('左サイド')) return -1;
  if (desc.includes('右サイド')) return 1;
  return seed % 2 === 0 ? 1 : -1;
}

/**
 * Unbroken, continuous 60fps 2D football live pitch.
 * - ZERO scene cuts, ZERO replay teleports, ZERO player warping!
 * - Goals, PKs, corners, saves, and woodwork all play straight out of the CURRENT live ball position.
 * - Automatically switches Away team to their 2nd kit (or high-contrast 3rd kit) on color clash (e.g. Red vs Red).
 * - Driven by real TeamTactics.instructions (line height, pressing count/range/speed, width, compactness, tempo, counters).
 * - Exact 1x / 2x / 4x speed multiplier synced across players, ball, actions, and match clock.
 */
export const LiveBroadcastPitch: React.FC<LiveBroadcastPitchProps> = ({
  homeClub,
  awayClub,
  homeTactics,
  awayTactics,
  players,
  minute,
  revealedEvents,
  activeHighlightEvent,
  matchPhase,
  simSpeed = 1,
  isPlaying = true,
  language,
  localizeDescription,
  onOpenEventsTab
}) => {
  const tx = (ja: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : ja;

  // Automatic kit clash resolution (Red vs Red -> Away 2nd kit!)
  const kits = useMemo(
    () => resolveMatchKitColors(homeClub, awayClub),
    [homeClub?.primaryColor, homeClub?.secondaryColor, awayClub?.primaryColor, awayClub?.secondaryColor]
  );

  // Real tactical motion profiles derived directly from TeamTactics.instructions
  const homeProfile = useMemo(() => deriveTacticalMotionProfile(homeTactics), [homeTactics]);
  const awayProfile = useMemo(() => deriveTacticalMotionProfile(awayTactics), [awayTactics]);

  const homeProfileRef = useRef<TacticalMotionProfile>(homeProfile);
  const awayProfileRef = useRef<TacticalMotionProfile>(awayProfile);
  homeProfileRef.current = homeProfile;
  awayProfileRef.current = awayProfile;

  const latestEvent =
    activeHighlightEvent ||
    (revealedEvents.length > 0 ? revealedEvents[revealedEvents.length - 1] : null);

  // Only lightweight UI badges use React state (never per-frame position!)
  const [activeActionBadge, setActiveActionBadge] = useState<{
    label: string;
    outcome: PendingAction['outcome'];
    scorerName: string;
    assisterName?: string;
    scored: boolean;
    scorerNodeId: string | null;
    assisterNodeId: string | null;
  } | null>(null);

  const lastQueuedKeyRef = useRef<string>('');
  const pendingQueueRef = useRef<PendingAction[]>([]);
  const activeActionRef = useRef<PendingAction | null>(null);

  const isPlayingRef = useRef(isPlaying);
  const simSpeedRef = useRef(simSpeed);
  const matchPhaseRef = useRef(matchPhase);
  const languageRef = useRef(language);
  const minuteRef = useRef(minute);
  const scoreDiffHomeRef = useRef(0);
  isPlayingRef.current = isPlaying;
  simSpeedRef.current = simSpeed;
  matchPhaseRef.current = matchPhase;
  languageRef.current = language;
  minuteRef.current = minute;
  scoreDiffHomeRef.current = revealedEvents.reduce((acc, ev) => {
    if ((ev.type === 'goal' || ev.type === 'penalty') && !ev.description?.includes('PK戦')) {
      return acc + (ev.clubId === homeClub?.id ? 1 : ev.clubId === awayClub?.id ? -1 : 0);
    }
    return acc;
  }, 0);

  // Base static player roster & formation slots using resolved clash-free kit colors
  const staticNodes: StaticPlayerNode[] = useMemo(() => {
    const list: StaticPlayerNode[] = [];
    const addSide = (tactics: TeamTactics, isHome: boolean) => {
      const template = FORMATION_TEMPLATES[tactics?.formation] || FORMATION_TEMPLATES['4-3-3'];
      const starters = (tactics?.lineup?.starters || []).slice(0, 11);
      starters.forEach((s, idx) => {
        const p = players[s.playerId];
        if (!p) return;
        const slot = template[idx] || template[0];
        const custom = tactics.customPositions?.[s.playerId];
        const rawX = typeof custom?.x === 'number' ? custom.x : slot.pitchX;
        const rawY = typeof custom?.y === 'number' ? custom.y : slot.pitchY;
        const role = classifyPitchRole(s.position, idx);
        const isGk = role === 'GK';
        const isDefender = role === 'CB' || role === 'FB';

        const baseX = isHome
          ? 5.2 + ((100 - rawY) / 100) * 44
          : 94.8 - ((100 - rawY) / 100) * 44;
        const baseY = isHome
          ? 5.5 + (rawX / 100) * (PITCH_H - 11)
          : 5.5 + ((100 - rawX) / 100) * (PITCH_H - 11);
        const depthRank = Math.max(0, Math.min(1, (100 - rawY) / 100));

        const shortName = formatPlayerShortName(p.name, language);
        const shirt = p.shirtNumber >= 1 && p.shirtNumber <= 99 ? String(p.shirtNumber) : '';
        list.push({
          id: `${isHome ? 'h' : 'a'}_${p.id}`,
          playerId: p.id,
          isHome,
          baseX,
          baseY,
          depthRank,
          label: shortName,
          shirt,
          color: isHome ? kits.homeColor : kits.awayColor,
          ink: isHome ? kits.homeInk : kits.awayInk,
          isGk,
          isDefender,
          role,
          idx
        });
      });
    };
    addSide(homeTactics, true);
    addSide(awayTactics, false);
    return list;
  }, [homeTactics, awayTactics, players, kits.homeColor, kits.homeInk, kits.awayColor, kits.awayInk, language]);

  const staticNodesRef = useRef<StaticPlayerNode[]>(staticNodes);
  staticNodesRef.current = staticNodes;

  // Enqueue real match events seamlessly into the continuous simulation (zero teleports!)
  useEffect(() => {
    const candidate =
      activeHighlightEvent ||
      (revealedEvents.length > 0 ? revealedEvents[revealedEvents.length - 1] : null);
    if (!candidate) return;
    if (!['goal', 'penalty', 'save', 'woodwork', 'big_chance'].includes(candidate.type)) return;
    const desc = candidate.description || '';
    if (desc.includes('PK戦決着')) return;

    const key = `${candidate.minute}_${candidate.type}_${candidate.playerId || candidate.playerName || ''}_${candidate.clubId}`;
    if (key === lastQueuedKeyRef.current) return;
    const isFresh = activeHighlightEvent !== null || Math.abs(minute - (candidate.minute || 0)) <= 1;
    if (!isFresh) return;

    lastQueuedKeyRef.current = key;
    const nodes = staticNodesRef.current;
    const attackingIsHome = candidate.clubId === homeClub?.id;
    const detail = candidate.goalDetail;
    const seed = (candidate.minute || 1) * 31 + (candidate.playerName?.length || 5) * 17;
    const flankSign = parseFlankSign(desc, seed);
    const corner = parseCornerLat(desc, seed);

    const isPenalty =
      candidate.type === 'penalty' || detail?.attackOrigin === 'penalty' || detail?.shotType === 'penalty_kick';
    const isOwnGoal = detail?.attackOrigin === 'own_goal' || desc.includes('オウンゴール');
    const isCorner = detail?.attackOrigin === 'set_piece' || desc.includes('CK') || desc.includes('コーナー');
    const isHeader = detail?.shotType === 'header' || desc.includes('ヘディング') || desc.includes('頭で');
    const isChip = detail?.shotType === 'chip' || desc.includes('ループ');
    const isCurler = detail?.shotType === 'curler' || desc.includes('カーブ');
    const isLongRange = detail?.shotLocation === 'long_range' || desc.includes('ミドル');
    const isCutback = detail?.passType === 'cutback' || desc.includes('折り返し');

    const outcome: PendingAction['outcome'] = isPenalty
      ? 'penalty'
      : isOwnGoal
        ? 'own_goal'
        : candidate.type === 'goal'
          ? 'goal'
          : candidate.type === 'save'
            ? 'save'
            : candidate.type === 'woodwork'
              ? 'woodwork'
              : 'big_chance';

    const atkNodes = nodes.filter(n => n.isHome === attackingIsHome && !n.isGk);
    const defNodes = nodes.filter(n => n.isHome !== attackingIsHome);
    const defGk = defNodes.find(n => n.isGk) || null;

    const scorerIdRaw = detail?.scorerId || candidate.playerId;
    const assistIdRaw = detail?.assistId || candidate.assistPlayerId;
    const scorerName = detail?.scorerName || candidate.playerName || '';
    const assisterName = detail?.assistName || candidate.assistPlayerName;

    const scorerNode =
      (scorerIdRaw && atkNodes.find(n => n.playerId === scorerIdRaw)) ||
      atkNodes.find(n => scorerName && n.label && scorerName.includes(n.label.slice(0, 2))) ||
      atkNodes[atkNodes.length - 1] ||
      null;

    const assisterNode =
      (assistIdRaw && atkNodes.find(n => n.playerId === assistIdRaw && n.id !== scorerNode?.id)) ||
      atkNodes.find(n => n.id !== scorerNode?.id && n.idx >= 5) ||
      null;

    const labelJa =
      outcome === 'penalty'
        ? 'PK'
        : outcome === 'own_goal'
          ? 'オウンゴール'
          : outcome === 'save'
            ? '好セーブ'
            : outcome === 'woodwork'
              ? 'ポスト直撃'
              : outcome === 'big_chance'
                ? '決定機'
                : isCorner
                  ? 'CK → ヘディング'
                  : isChip
                    ? 'カウンター → ループ'
                    : isCutback
                      ? '折り返しゴール'
                      : isCurler
                        ? 'カットイン → カーブ'
                        : isLongRange
                          ? 'ミドルシュート'
                          : isHeader
                            ? 'クロス → ヘッド'
                            : 'ゴール';
    const labelEn =
      outcome === 'penalty'
        ? 'PENALTY'
        : outcome === 'own_goal'
          ? 'OWN GOAL'
          : outcome === 'save'
            ? 'GREAT SAVE'
            : outcome === 'woodwork'
              ? 'WOODWORK'
              : outcome === 'big_chance'
                ? 'BIG CHANCE'
                : isCorner
                  ? 'CORNER HEADER'
                  : isChip
                    ? 'CHIP FINISH'
                    : isCutback
                      ? 'CUTBACK GOAL'
                      : isCurler
                        ? 'CURLER'
                        : 'GOAL';
    const labelEs =
      outcome === 'penalty'
        ? 'PENALTI'
        : outcome === 'own_goal'
          ? 'AUTOGOL'
          : outcome === 'save'
            ? 'PARADÓN'
            : outcome === 'woodwork'
              ? 'AL PALO'
              : outcome === 'big_chance'
                ? 'OCASIÓN'
                : isCorner
                  ? 'CÓRNER'
                  : isChip
                    ? 'VASELINA'
                    : isCutback
                      ? 'PASE ATRÁS'
                      : isCurler
                        ? 'CON ROSCA'
                        : 'GOL';

    const action: PendingAction = {
      key,
      event: candidate,
      outcome,
      attackingIsHome,
      scorerNodeId: scorerNode?.id || null,
      assisterNodeId: isPenalty ? null : assisterNode?.id || null,
      gkNodeId: defGk?.id || null,
      scorerName,
      assisterName,
      labelJa,
      labelEn,
      labelEs,
      isCorner,
      isPenalty,
      isHeader,
      isChip,
      isCurler,
      isLongRange,
      flankSign,
      cornerLat: corner.lat,
      stage: isPenalty || isCorner ? 'to_spot' : assisterNode ? 'to_assister' : 'to_scorer',
      stageTimer: 0,
      stageDuration: 0.45,
      fromX: 50,
      fromY: 31,
      targetX: 50,
      targetY: 31,
      impacted: false,
      gkDiveY: 31
    };

    // High-priority goals/PKs run next immediately after current shot finishes
    if (outcome === 'goal' || outcome === 'penalty' || outcome === 'own_goal') {
      pendingQueueRef.current = [action];
    } else if (pendingQueueRef.current.length < 2) {
      pendingQueueRef.current.push(action);
    }
  }, [activeHighlightEvent, revealedEvents, minute, homeClub?.id]);

  // DOM refs for zero-re-render 60fps updates
  const nodeElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const ballElRef = useRef<HTMLDivElement | null>(null);
  const ballSpriteRef = useRef<HTMLSpanElement | null>(null);
  const ballShadowRef = useRef<HTMLSpanElement | null>(null);
  const trailPathRef = useRef<SVGPathElement | null>(null);
  const passTrailRef = useRef<SVGPathElement | null>(null);
  const impactRingElRef = useRef<SVGCircleElement | null>(null);
  const netGlowLeftRef = useRef<SVGRectElement | null>(null);
  const netGlowRightRef = useRef<SVGRectElement | null>(null);
  const homeLineRef = useRef<SVGLineElement | null>(null);
  const awayLineRef = useRef<SVGLineElement | null>(null);
  const calloutElRef = useRef<HTMLDivElement | null>(null);
  const calloutTextRef = useRef<HTMLSpanElement | null>(null);

  // Persistent continuous world physics state
  const physRef = useRef<{
    ballX: number;
    ballY: number;
    ballZ: number;
    nodes: Record<string, { x: number; y: number; scale: number; pressing: boolean }>;
    playState: 'kickoff' | 'carry' | 'pass' | 'action' | 'celebrate' | 'kickoff_jog';
    stateTimer: number;
    stateDuration: number;
    passFromX: number;
    passFromY: number;
    passLeadX: number;
    passLeadY: number;
    passIsLong: boolean;
    possessionHome: boolean;
    possessionBlend: number;
    carrierId: string | null;
    receiverId: string | null;
    prevCarrierId: string | null;
    lastOwnerId: string | null;
    combo: ComboKind;
    oneTwoPartnerId: string | null;
    counterTimer: number;
    tackleImmunityTimer: number;
    eventWaitTimer: number;
    netGlowGoalRight: boolean | null;
    netGlowTimer: number;
    calloutTimer: number;
    calloutDuration: number;
    calloutX: number;
    calloutY: number;
    simClock: number;
  }>({
    ballX: 50,
    ballY: 31,
    ballZ: 0,
    nodes: {},
    playState: 'kickoff',
    stateTimer: 0,
    stateDuration: 0.45,
    passFromX: 50,
    passFromY: 31,
    passLeadX: 0,
    passLeadY: 0,
    passIsLong: false,
    possessionHome: true,
    possessionBlend: 0.5,
    carrierId: null,
    receiverId: null,
    prevCarrierId: null,
    lastOwnerId: null,
    combo: 'none',
    oneTwoPartnerId: null,
    counterTimer: 0,
    tackleImmunityTimer: 0,
    eventWaitTimer: 0,
    netGlowGoalRight: null,
    netGlowTimer: 0,
    calloutTimer: 0,
    calloutDuration: 0.9,
    calloutX: 50,
    calloutY: 31,
    simClock: 0
  });

  // Main silky 60fps continuous football loop (ZERO teleports, ZERO cuts, EXACT 1x/2x/4x!)
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTs = performance.now();

    const getSpeedMult = () => {
      const s = simSpeedRef.current;
      if (s === 4) return 4;
      if (s === 2) return 2;
      return 1;
    };

    const getFootPos = (node: StaticPlayerNode, cur: { x: number; y: number }) => ({
      x: Math.max(2.5, Math.min(97.5, cur.x + (node.isHome ? 1.15 : -1.15))),
      y: Math.max(4, Math.min(PITCH_H - 4, cur.y + 0.25))
    });

    const beginActionFromLivePlay = (
      action: PendingAction,
      nodes: StaticPlayerNode[],
      phys: typeof physRef.current
    ) => {
      action.fromX = phys.ballX;
      action.fromY = phys.ballY;
      action.stageTimer = 0;
      action.impacted = false;
      phys.possessionHome = action.attackingIsHome;
      phys.playState = 'action';
      phys.stateTimer = 0;
      phys.eventWaitTimer = 0;

      // Never warp! Pick realistic travel durations from the CURRENT live ball position.
      if (action.isPenalty) {
        const spot = attackPos(action.attackingIsHome, 10, 0);
        action.stage = 'to_spot';
        action.targetX = spot.x;
        action.targetY = spot.y;
        const dist = Math.hypot(spot.x - phys.ballX, spot.y - phys.ballY);
        action.stageDuration = Math.max(0.45, Math.min(1.1, dist / 42));
      } else if (action.isCorner) {
        const flag = attackPos(action.attackingIsHome, 1.0, 26.2 * action.flankSign);
        action.stage = 'to_spot';
        action.targetX = flag.x;
        action.targetY = flag.y;
        const dist = Math.hypot(flag.x - phys.ballX, flag.y - phys.ballY);
        action.stageDuration = Math.max(0.45, Math.min(1.15, dist / 44));
      } else {
        // Choose whoever is already near the ball/box if the event player is far back, or pass smoothly into them!
        const aNode = action.assisterNodeId ? nodes.find(n => n.id === action.assisterNodeId) : null;
        const sNode = action.scorerNodeId ? nodes.find(n => n.id === action.scorerNodeId) : null;
        const aCur = aNode ? phys.nodes[aNode.id] || { x: aNode.baseX, y: aNode.baseY } : null;
        const sCur = sNode ? phys.nodes[sNode.id] || { x: sNode.baseX, y: sNode.baseY } : null;

        // If the ball is already right at the scorer's feet, shoot smoothly without an extra forced pass!
        if (sCur && Math.hypot(sCur.x - phys.ballX, sCur.y - phys.ballY) < 4.5 && !action.assisterNodeId) {
          action.stage = 'to_scorer';
          action.targetX = sCur.x;
          action.targetY = sCur.y;
          action.stageDuration = 0.24;
        } else if (aNode && aCur && sNode && sNode.id !== aNode.id) {
          const dist = Math.hypot(aCur.x - phys.ballX, aCur.y - phys.ballY);
          action.stage = 'to_assister';
          action.targetX = aCur.x;
          action.targetY = aCur.y;
          action.stageDuration = Math.max(0.32, Math.min(0.9, dist / 34));
        } else if (sCur) {
          const dist = Math.hypot(sCur.x - phys.ballX, sCur.y - phys.ballY);
          action.stage = 'to_scorer';
          action.targetX = sCur.x;
          action.targetY = sCur.y;
          action.stageDuration = Math.max(0.32, Math.min(0.92, dist / 34));
        } else {
          action.stage = 'to_scorer';
          action.targetX = phys.ballX;
          action.targetY = phys.ballY;
          action.stageDuration = 0.25;
        }
      }

      activeActionRef.current = action;
      // Intentionally do NOT call setActiveActionBadge here — zero spoiler before the shot hits the net!
    };

    const localTag = (ja: string, en: string, es: string) => {
      const lang = languageRef.current;
      return lang === 'en' ? en : lang === 'es' ? es : ja;
    };

    const showCallout = (
      phys: typeof physRef.current,
      text: string,
      x: number,
      y: number,
      bgColor: string,
      textColor = '#ffffff',
      duration = 0.9
    ) => {
      phys.calloutX = Math.max(10, Math.min(90, x));
      phys.calloutY = Math.max(7, Math.min(PITCH_H - 7, y - 4.2));
      phys.calloutTimer = duration;
      phys.calloutDuration = duration;
      if (calloutTextRef.current) {
        calloutTextRef.current.textContent = text;
        calloutTextRef.current.style.backgroundColor = bgColor;
        calloutTextRef.current.style.color = textColor;
      }
      if (calloutElRef.current) {
        calloutElRef.current.style.transform = `translate3d(${phys.calloutX.toFixed(1)}%, ${((phys.calloutY / PITCH_H) * 100).toFixed(1)}%, 0)`;
        calloutElRef.current.style.opacity = '1';
      }
    };

    const buildSimPlayers = (
      nodes: StaticPlayerNode[],
      phys: typeof physRef.current
    ): SimPlayerPos[] =>
      nodes.map(n => {
        const cur = phys.nodes[n.id] || { x: n.baseX, y: n.baseY };
        return {
          id: n.id,
          isHome: n.isHome,
          isGk: n.isGk,
          isDefender: n.isDefender,
          depthRank: n.depthRank,
          baseX: n.baseX,
          baseY: n.baseY,
          x: cur.x,
          y: cur.y,
          idx: n.idx
        };
      });

    const pickNextPass = (
      nodes: StaticPlayerNode[],
      phys: typeof physRef.current,
      atkProfile: TacticalMotionProfile,
      defProfile: TacticalMotionProfile,
      simPlayers: SimPlayerPos[],
      underHeavyPressure: boolean
    ) => {
      const fromNode = phys.carrierId ? nodes.find(n => n.id === phys.carrierId) : null;
      const fromSim = fromNode ? simPlayers.find(p => p.id === fromNode.id) : null;
      const fromCur = fromNode ? phys.nodes[fromNode.id] || { x: fromNode.baseX, y: fromNode.baseY } : null;
      const originX = fromNode && fromCur ? getFootPos(fromNode, fromCur).x : phys.ballX;
      const originY = fromNode && fromCur ? getFootPos(fromNode, fromCur).y : phys.ballY;

      if (!fromSim) {
        phys.playState = 'carry';
        phys.stateTimer = 0;
        phys.stateDuration = atkProfile.carryDurationSec;
        return;
      }

      const plan = chooseNextLinkedPass(
        fromSim,
        phys.prevCarrierId,
        phys.combo,
        phys.oneTwoPartnerId,
        simPlayers,
        atkProfile,
        defProfile,
        phys.counterTimer > 0,
        underHeavyPressure
      );

      if (!plan) {
        phys.playState = 'carry';
        phys.stateTimer = 0;
        phys.stateDuration = atkProfile.carryDurationSec;
        return;
      }

      const targetX = Math.max(4, Math.min(96, plan.receiver.x + plan.leadX));
      const targetY = Math.max(4.5, Math.min(PITCH_H - 4.5, plan.receiver.y + plan.leadY));
      const effectiveDist = Math.max(4, Math.hypot(targetX - originX, targetY - originY));

      phys.lastOwnerId = phys.carrierId;
      phys.prevCarrierId = phys.carrierId;
      phys.receiverId = plan.receiver.id;
      phys.passFromX = originX;
      phys.passFromY = originY;
      phys.passLeadX = plan.leadX;
      phys.passLeadY = plan.leadY;
      phys.passIsLong = plan.isLong;
      phys.combo = plan.nextCombo;
      phys.oneTwoPartnerId = plan.nextOneTwoPartnerId;
      phys.playState = 'pass';
      phys.stateTimer = 0;

      const isTrueCounter = atkProfile.counterWindowSec >= 1.5 && phys.counterTimer > 0;
      const passSpeed =
        (plan.isLong ? 34 : plan.nextCombo === 'through_ball' || plan.nextCombo === 'one_two_return' ? 36 : 31) *
        atkProfile.tempoMult *
        (isTrueCounter ? 1.08 : 1.0);
      phys.stateDuration = Math.max(0.24, Math.min(1.05, effectiveDist / passSpeed));

      if (plan.calloutJa === 'ワンツー') {
        showCallout(phys, localTag('ワンツー', '1-2 PASS', 'PARED'), originX, originY, 'rgba(14, 165, 233, 0.92)');
      } else if (plan.calloutJa === 'スルーパス') {
        showCallout(phys, localTag('スルーパス', 'THROUGH BALL', 'PASE FILTRADO'), originX, originY, 'rgba(16, 185, 129, 0.92)');
      } else if (plan.calloutJa === 'クリア') {
        showCallout(phys, localTag('クリア', 'CLEAR', 'DESPEJE'), originX, originY, 'rgba(100, 116, 139, 0.92)');
      }
    };

    const computeTacticalTarget = (
      n: StaticPlayerNode,
      phys: typeof physRef.current,
      myProfile: TacticalMotionProfile,
      isAttacking: boolean,
      isCarrier: boolean,
      opts?: { isLateLosingSetPiece?: boolean; isDefendingSetPiece?: boolean }
    ) => {
      const atkBlend = n.isHome ? phys.possessionBlend : 1 - phys.possessionBlend;
      const swayX = Math.sin(phys.simClock * 0.85 + n.idx * 1.7 + (n.isHome ? 0 : 2.1)) * (isCarrier ? 0.7 : 1.1);
      const swayY = Math.cos(phys.simClock * 0.75 + n.idx * 1.35) * (isCarrier ? 0.7 : 1.0);
      const res = computeRoleTargetPosition({
        role: n.role,
        lineLevel: myProfile.lineLevel,
        isHome: n.isHome,
        isAttacking,
        atkBlend,
        baseX: n.baseX,
        baseY: n.baseY,
        pitchH: PITCH_H,
        ballX: phys.ballX,
        ballY: phys.ballY,
        widthMult: myProfile.widthMult,
        compactnessMult: myProfile.compactnessMult,
        attackPushMult: myProfile.attackPushMult,
        isLateLosingSetPiece: opts?.isLateLosingSetPiece,
        isDefendingSetPiece: opts?.isDefendingSetPiece,
        isCarrier,
        swayX,
        swayY,
        idx: n.idx
      });
      return { x: res.x, y: res.y };
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const nodes = staticNodesRef.current;
      const phys = physRef.current;
      const phase = matchPhaseRef.current;
      const playing = isPlayingRef.current;
      const homeProf = homeProfileRef.current;
      const awayProf = awayProfileRef.current;
      const speedMult = getSpeedMult();
      const simDt = dt * speedMult;
      const alpha = (rate: number) => 1 - Math.exp(-rate * simDt);

      for (const n of nodes) {
        if (!phys.nodes[n.id]) {
          phys.nodes[n.id] = { x: n.baseX, y: n.baseY, scale: 1, pressing: false };
        }
      }

      // Fade trails gracefully when no shot is active
      if (phys.playState !== 'action') {
        if (trailPathRef.current) trailPathRef.current.style.opacity = '0';
        if (passTrailRef.current) passTrailRef.current.style.opacity = '0';
      }

      // Net ripple decay
      if (phys.netGlowTimer > 0) {
        phys.netGlowTimer = Math.max(0, phys.netGlowTimer - simDt);
        const pulse = (0.45 + Math.sin(phys.netGlowTimer * 28) * 0.35) * Math.min(1, phys.netGlowTimer * 2);
        if (netGlowRightRef.current) {
          netGlowRightRef.current.style.opacity = phys.netGlowGoalRight === true ? pulse.toFixed(2) : '0';
        }
        if (netGlowLeftRef.current) {
          netGlowLeftRef.current.style.opacity = phys.netGlowGoalRight === false ? pulse.toFixed(2) : '0';
        }
        if (impactRingElRef.current) {
          const prog = 1 - phys.netGlowTimer / 1.25;
          if (prog >= 0 && prog < 0.7) {
            impactRingElRef.current.setAttribute('r', (1.4 + prog * 10).toFixed(2));
            impactRingElRef.current.style.opacity = ((1 - prog / 0.7) * 0.92).toFixed(2);
          } else {
            impactRingElRef.current.style.opacity = '0';
          }
        }
      } else {
        if (netGlowRightRef.current) netGlowRightRef.current.style.opacity = '0';
        if (netGlowLeftRef.current) netGlowLeftRef.current.style.opacity = '0';
        if (impactRingElRef.current) impactRingElRef.current.style.opacity = '0';
      }

      // Smooth turf micro-callout decay (zero React re-renders!)
      if (phys.calloutTimer > 0) {
        phys.calloutTimer = Math.max(0, phys.calloutTimer - dt);
        if (calloutElRef.current) {
          const prog = 1 - phys.calloutTimer / Math.max(0.2, phys.calloutDuration);
          const liftY = phys.calloutY - prog * 2.4;
          const opacity = prog < 0.7 ? 1 : Math.max(0, (1 - prog) / 0.3);
          calloutElRef.current.style.transform = `translate3d(${phys.calloutX.toFixed(1)}%, ${((liftY / PITCH_H) * 100).toFixed(1)}%, 0)`;
          calloutElRef.current.style.opacity = opacity.toFixed(2);
        }
      } else if (calloutElRef.current) {
        calloutElRef.current.style.opacity = '0';
      }

      const isHalftimeOrIdle =
        phase === 'pre' || phase === 'halftime' || phase === 'et_halftime' || phase === 'finished';

      if (isHalftimeOrIdle) {
        // Calmly glide players back to formation and ball to center spot (no popping!)
        activeActionRef.current = null;
        pendingQueueRef.current = [];
        phys.playState = 'kickoff';
        phys.stateTimer = 0;
        phys.stateDuration = 0.4;
        phys.carrierId = null;
        phys.receiverId = null;
        phys.lastOwnerId = null;
        phys.combo = 'none';
        phys.oneTwoPartnerId = null;
        phys.counterTimer = 0;
        phys.tackleImmunityTimer = 0;
        phys.eventWaitTimer = 0;
        phys.possessionBlend = 0.5;
        phys.calloutTimer = 0;
        const idleA = 1 - Math.exp(-5.0 * dt);
        phys.ballX += (50 - phys.ballX) * idleA;
        phys.ballY += (31 - phys.ballY) * idleA;
        phys.ballZ += (0 - phys.ballZ) * idleA;
        for (const n of nodes) {
          const cur = phys.nodes[n.id];
          cur.pressing = false;
          cur.x += (n.baseX - cur.x) * idleA;
          cur.y += (n.baseY - cur.y) * idleA;
          cur.scale += (1 - cur.scale) * idleA;
        }
      } else if (playing || phys.playState === 'action' || phys.playState === 'celebrate' || phys.playState === 'kickoff_jog') {
        // Wait for natural open-play flow into the attacking half before launching a shot/goal (no jarring cut!)
        if (
          pendingQueueRef.current.length > 0 &&
          (phys.playState === 'carry' || phys.playState === 'pass' || phys.playState === 'kickoff')
        ) {
          phys.eventWaitTimer += simDt;
          const nextCandidate = pendingQueueRef.current[0];
          const atkHome = nextCandidate.attackingIsHome;
          const distToGoal = atkHome ? 97 - phys.ballX : phys.ballX - 3;
          const isSetPiece = nextCandidate.isPenalty || nextCandidate.isCorner;
          const maxReach = nextCandidate.isLongRange ? 44 : 38;
          const inNaturalRange =
            isSetPiece || (phys.possessionHome === atkHome && distToGoal <= maxReach);
          const timedOut = phys.eventWaitTimer >= (isSetPiece ? 0.65 : 2.2);
          const atNaturalTouch = phys.playState !== 'pass' || phys.stateTimer >= phys.stateDuration * 0.72;

          if ((inNaturalRange && atNaturalTouch) || timedOut) {
            const nextAct = pendingQueueRef.current.shift()!;
            beginActionFromLivePlay(nextAct, nodes, phys);
          }
        } else {
          phys.eventWaitTimer = 0;
        }

        if (!prefersReduced) {
          phys.simClock += simDt;
          phys.stateTimer += simDt;
          if (phys.counterTimer > 0) phys.counterTimer = Math.max(0, phys.counterTimer - simDt);
          if (phys.tackleImmunityTimer > 0) phys.tackleImmunityTimer = Math.max(0, phys.tackleImmunityTimer - simDt);
          // Smooth team-shape transition blend (1 = Home attacking, 0 = Away attacking)
          const blendGoal = phys.playState === 'kickoff' || phys.playState === 'kickoff_jog' ? 0.5 : phys.possessionHome ? 1 : 0;
          phys.possessionBlend += (blendGoal - phys.possessionBlend) * alpha(1.35);

          // =========================================================================
          // 1. CONTINUOUS LIVE ACTION (Build-up -> Cross/Spot -> Shot -> Goal/Save/Post)
          //    Everything flows straight from the CURRENT live ball position!
          // =========================================================================
          if (phys.playState === 'action' && activeActionRef.current) {
            const act = activeActionRef.current;
            act.stageTimer += simDt;
            const atkHome = act.attackingIsHome;

            // Smoothly pull attacker/scorer/assister/GK into realistic positions while ball travels
            const scorerNode = act.scorerNodeId ? nodes.find(n => n.id === act.scorerNodeId) : null;
            const assisterNode = act.assisterNodeId ? nodes.find(n => n.id === act.assisterNodeId) : null;
            const gkNode = act.gkNodeId ? nodes.find(n => n.id === act.gkNodeId) : null;

            const shotSpot = act.isPenalty
              ? attackPos(atkHome, 10, 0)
              : act.isCorner
                ? attackPos(atkHome, 6.2, act.cornerLat * 0.4)
                : act.isLongRange
                  ? attackPos(atkHome, 22, 2.5 * act.flankSign)
                  : attackPos(atkHome, 11.5, 2.2 * act.flankSign);

            const assistSpot = act.isCorner
              ? attackPos(atkHome, 1.0, 26.2 * actionLatSign(act.flankSign))
              : attackPos(atkHome, 18, 13 * act.flankSign);

            const clampMove = (cur: { x: number; y: number }, tx: number, ty: number, rate: number, maxSpeed: number) => {
              const rx = (tx - cur.x) * alpha(rate);
              const ry = (ty - cur.y) * alpha(rate);
              const maxStep = maxSpeed * simDt;
              const d = Math.hypot(rx, ry);
              if (d > maxStep && d > 0.0001) {
                const k = maxStep / d;
                cur.x += rx * k;
                cur.y += ry * k;
              } else {
                cur.x += rx;
                cur.y += ry;
              }
            };

            for (const n of nodes) {
              const cur = phys.nodes[n.id];
              cur.pressing = false;
              const myProf = n.isHome ? homeProf : awayProf;

              if (scorerNode && n.id === scorerNode.id) {
                if (act.isPenalty) {
                  const sTarget = act.stage === 'to_spot' ? attackPos(atkHome, 13.5, 0) : shotSpot;
                  clampMove(cur, sTarget.x, sTarget.y, 3.8, 15.5);
                } else if (act.isCorner) {
                  const sTarget = act.stage === 'to_spot' ? attackPos(atkHome, 9.0, -1.5 * act.flankSign) : shotSpot;
                  clampMove(cur, sTarget.x, sTarget.y, 3.8, 16.0);
                } else {
                  // Open play: gently drift toward attacking shooting zone at capped real sprint speed (never warp!)
                  const liveTargetX = atkHome ? Math.max(cur.x, Math.min(shotSpot.x, cur.x + 8)) : Math.min(cur.x, Math.max(shotSpot.x, cur.x - 8));
                  const liveTargetY = cur.y + (shotSpot.y - cur.y) * 0.35;
                  clampMove(cur, liveTargetX, liveTargetY, 3.4, 16.0);
                }
                // Keep normal dot size during buildup so shooter is NOT spoiled before scoring!
                cur.scale += (1.0 - cur.scale) * alpha(8);
              } else if (assisterNode && n.id === assisterNode.id) {
                if (act.isCorner) {
                  clampMove(cur, assistSpot.x, assistSpot.y, 3.8, 16.0);
                } else {
                  const liveAx = atkHome ? Math.max(cur.x, Math.min(assistSpot.x, cur.x + 6)) : Math.min(cur.x, Math.max(assistSpot.x, cur.x - 6));
                  clampMove(cur, liveAx, cur.y + (assistSpot.y - cur.y) * 0.3, 3.2, 15.0);
                }
                cur.scale += (1.0 - cur.scale) * alpha(8);
              } else if (gkNode && n.id === gkNode.id) {
                const gkRestX = atkHome ? 95.6 : 4.4;
                const gkTargetY =
                  act.stage === 'shot'
                    ? act.gkDiveY
                    : 31 + Math.max(-2.5, Math.min(2.5, (phys.ballY - 31) * 0.14));
                const gkRate = act.stage === 'shot' ? 9.5 : 4.2;
                clampMove(cur, gkRestX, gkTargetY, gkRate, act.stage === 'shot' ? 22 : 11);
                cur.scale += (1.0 - cur.scale) * alpha(8);
              } else if (n.isGk && n.isHome === atkHome) {
                const isLateLosingCorner =
                  act.isCorner &&
                  minuteRef.current >= 85 &&
                  (atkHome ? scoreDiffHomeRef.current < 0 : scoreDiffHomeRef.current > 0);
                const gkTarget = computeTacticalTarget(n, phys, myProf, true, false, {
                  isLateLosingSetPiece: isLateLosingCorner
                });
                clampMove(cur, gkTarget.x, gkTarget.y, isLateLosingCorner ? 4.5 : 3.2, isLateLosingCorner ? 20 : 12);
                cur.scale += (1 - cur.scale) * alpha(8);
              } else if (!n.isGk) {
                const isDefSetPiece = (act.isCorner || act.isPenalty) && n.isHome !== atkHome;
                let target = computeTacticalTarget(n, phys, myProf, n.isHome === atkHome, false, {
                  isDefendingSetPiece: isDefSetPiece
                });
                if (act.isPenalty) {
                  const boxEdgeDist = n.isHome === atkHome ? 19.5 : 18.5;
                  target.x = atkHome ? Math.min(97 - boxEdgeDist, target.x) : Math.max(3 + boxEdgeDist, target.x);
                } else if (act.isCorner && n.isHome === atkHome && n.role !== 'CB' && n.role !== 'FB' && n.depthRank > 0.35) {
                  const boxTarget = attackPos(atkHome, 8 + (n.idx % 4) * 2.5, ((n.idx % 5) - 2) * 4.5);
                  target = boxTarget;
                }
                clampMove(cur, target.x, target.y, 2.8, 13.0);
                cur.scale += (1 - cur.scale) * alpha(6);
              }
            }

            // Stage machine (continuous ball flight, zero instant teleports, zero pre-shot spoiler trails!)
            const u = Math.min(1, act.stageTimer / Math.max(0.15, act.stageDuration));
            if (act.stage === 'to_assister' && assisterNode) {
              const target = getFootPos(assisterNode, phys.nodes[assisterNode.id]);
              const e = 1 - Math.pow(1 - u, 1.82);
              phys.ballX = act.fromX + (target.x - act.fromX) * e;
              phys.ballY = act.fromY + (target.y - act.fromY) * e;
              phys.ballZ = Math.hypot(target.x - act.fromX, target.y - act.fromY) > 22 ? Math.sin(u * Math.PI) * 0.45 : 0;
              if (passTrailRef.current) passTrailRef.current.style.opacity = '0';
              if (u >= 1) {
                act.stage = 'to_scorer';
                act.stageTimer = 0;
                act.fromX = phys.ballX;
                act.fromY = phys.ballY;
                const sDist = scorerNode
                  ? Math.hypot(phys.nodes[scorerNode.id].x - phys.ballX, phys.nodes[scorerNode.id].y - phys.ballY)
                  : 12;
                act.stageDuration = Math.max(0.3, Math.min(0.75, sDist / 34));
              }
            } else if (act.stage === 'to_spot') {
              const e = 1 - Math.pow(1 - u, 1.7);
              phys.ballX = act.fromX + (act.targetX - act.fromX) * e;
              phys.ballY = act.fromY + (act.targetY - act.fromY) * e;
              phys.ballZ = 0.15 * Math.sin(u * Math.PI);
              if (passTrailRef.current) passTrailRef.current.style.opacity = '0';
              if (u >= 1) {
                if (act.isPenalty) {
                  act.stage = 'hold_shot';
                  act.stageTimer = 0;
                  act.stageDuration = 0.65;
                  act.fromX = act.targetX;
                  act.fromY = act.targetY;
                } else {
                  act.stage = 'to_scorer';
                  act.stageTimer = 0;
                  act.fromX = phys.ballX;
                  act.fromY = phys.ballY;
                  act.stageDuration = 0.68;
                }
              }
            } else if (act.stage === 'to_scorer') {
              const target = scorerNode
                ? getFootPos(scorerNode, phys.nodes[scorerNode.id])
                : shotSpot;
              const e = 1 - Math.pow(1 - u, 1.65);
              if (act.isCorner) {
                const ctrl = attackPos(atkHome, 10, 14 * act.flankSign);
                const inv = 1 - e;
                phys.ballX = inv * inv * act.fromX + 2 * inv * e * ctrl.x + e * e * target.x;
                phys.ballY = inv * inv * act.fromY + 2 * inv * e * ctrl.y + e * e * target.y;
                phys.ballZ = Math.sin(u * Math.PI) * 0.85;
              } else {
                phys.ballX = act.fromX + (target.x - act.fromX) * e;
                phys.ballY = act.fromY + (target.y - act.fromY) * e;
                phys.ballZ = Math.sin(u * Math.PI) * 0.18;
              }
              // Neutral/no spoiler trail before the shot is struck!
              if (passTrailRef.current) passTrailRef.current.style.opacity = '0';
              if (u >= 1) {
                launchShot(act, phys);
              }
            } else if (act.stage === 'hold_shot') {
              phys.ballX = act.fromX;
              phys.ballY = act.fromY;
              phys.ballZ = 0;
              if (passTrailRef.current) passTrailRef.current.style.opacity = '0';
              if (u >= 1) {
                launchShot(act, phys);
              }
            } else if (act.stage === 'shot') {
              const e = Math.min(1, u);
              if (act.curveX !== undefined && act.curveY !== undefined) {
                const inv = 1 - e;
                phys.ballX = inv * inv * act.fromX + 2 * inv * e * act.curveX + e * e * act.targetX;
                phys.ballY = inv * inv * act.fromY + 2 * inv * e * act.curveY + e * e * act.targetY;
              } else {
                phys.ballX = act.fromX + (act.targetX - act.fromX) * e;
                phys.ballY = act.fromY + (act.targetY - act.fromY) * e;
              }
              phys.ballZ = act.isChip
                ? Math.sin(e * Math.PI) * 0.95
                : act.isHeader
                  ? (1 - e) * 0.55
                  : act.isCurler
                    ? Math.sin(e * Math.PI) * 0.42
                    : Math.sin(e * Math.PI) * 0.16;

              // Neutral white shot trail during flight so shot outcome isn't spoiled by color!
              updateTrail(trailPathRef.current, act.fromX, act.fromY, act.targetX, act.targetY, act.curveX, act.curveY, e, 'rgba(255,255,255,0.82)', false);

              if (u >= 1 && !act.impacted) {
                act.impacted = true;
                const isGoal = act.outcome === 'goal' || act.outcome === 'penalty' || act.outcome === 'own_goal';
                const impactCol =
                  act.outcome === 'save'
                    ? '#38bdf8'
                    : act.outcome === 'woodwork'
                      ? '#f59e0b'
                      : act.outcome === 'big_chance'
                        ? '#fbbf24'
                        : '#34d399';
                if (impactRingElRef.current) {
                  impactRingElRef.current.setAttribute('cx', act.targetX.toFixed(2));
                  impactRingElRef.current.setAttribute('cy', act.targetY.toFixed(2));
                  impactRingElRef.current.setAttribute('stroke', impactCol);
                  impactRingElRef.current.style.opacity = '0.95';
                }

                if (isGoal) {
                  phys.netGlowGoalRight = atkHome;
                  phys.netGlowTimer = 1.25;
                  phys.playState = 'celebrate';
                  phys.stateTimer = 0;
                  phys.stateDuration = 1.05;
                  // Reveal GOAL!! badge & scorer name ONLY AFTER ball hits the net!
                  setActiveActionBadge({
                    label: act.labelJa,
                    outcome: act.outcome,
                    scorerName: act.scorerName,
                    assisterName: act.assisterName,
                    scored: true,
                    scorerNodeId: act.scorerNodeId,
                    assisterNodeId: act.assisterNodeId
                  });
                } else if (act.outcome === 'save' || act.outcome === 'woodwork') {
                  const reboundSpot = attackPos(atkHome, act.outcome === 'woodwork' ? 11.5 : 7.5, -act.cornerLat * 1.9);
                  const defOwner = !atkHome;
                  const nearestDef = nodes
                    .filter(n => n.isHome === defOwner)
                    .map(n => ({ n, dist: Math.hypot((phys.nodes[n.id]?.x ?? n.baseX) - reboundSpot.x, (phys.nodes[n.id]?.y ?? n.baseY) - reboundSpot.y) }))
                    .sort((a, b) => a.dist - b.dist)[0];
                  phys.possessionHome = defOwner;
                  phys.carrierId = null;
                  phys.receiverId = nearestDef?.n.id || null;
                  phys.passFromX = phys.ballX;
                  phys.passFromY = phys.ballY;
                  phys.passIsLong = false;
                  phys.playState = 'pass';
                  phys.stateTimer = 0;
                  phys.stateDuration = 0.42;
                  activeActionRef.current = null;
                  setActiveActionBadge(null);
                  showCallout(
                    phys,
                    act.outcome === 'save' ? localTag('好セーブ', 'GREAT SAVE', 'PARADÓN') : localTag('ポスト', 'POST', 'AL PALO'),
                    act.targetX,
                    act.targetY,
                    act.outcome === 'save' ? 'rgba(14, 165, 233, 0.94)' : 'rgba(245, 158, 11, 0.94)'
                  );
                } else {
                  // Big chance wide → ball travels smoothly back to GK (no instant teleport!)
                  const defOwner = !atkHome;
                  const defGk = nodes.find(n => n.isHome === defOwner && n.isGk);
                  phys.possessionHome = defOwner;
                  phys.carrierId = null;
                  phys.receiverId = defGk?.id || null;
                  phys.passFromX = phys.ballX;
                  phys.passFromY = phys.ballY;
                  phys.passLeadX = 0;
                  phys.passLeadY = 0;
                  phys.passIsLong = false;
                  phys.playState = 'pass';
                  phys.stateTimer = 0;
                  phys.stateDuration = 0.48;
                  activeActionRef.current = null;
                  setActiveActionBadge(null);
                }
              }
            }
          }
          // =========================================================================
          // 2. CELEBRATION → NATURAL JOG BACK TO HALFWAY (zero teleport!)
          // =========================================================================
          else if (phys.playState === 'celebrate') {
            const act = activeActionRef.current;
            const atkHome = act?.attackingIsHome ?? true;
            const scorerNode = act?.scorerNodeId ? nodes.find(n => n.id === act.scorerNodeId) : null;
            // Gently keep ball nestled inside the goal net while scorer celebrates nearby
            phys.ballZ = 0;
            for (const n of nodes) {
              const cur = phys.nodes[n.id];
              cur.pressing = false;
              if (scorerNode && n.id === scorerNode.id) {
                const celPos = attackPos(atkHome, 5.5, 6 * (act?.flankSign ?? 1));
                cur.x += (celPos.x - cur.x) * alpha(4.5);
                cur.y += (celPos.y - cur.y) * alpha(4.5);
                cur.scale += (1.2 - cur.scale) * alpha(6);
              } else if (n.isHome === atkHome && !n.isGk && scorerNode) {
                const sCur = phys.nodes[scorerNode.id];
                if (Math.hypot(n.baseX - sCur.x, n.baseY - sCur.y) < 35) {
                  cur.x += (sCur.x + (n.idx % 3 - 1) * 3.5 - cur.x) * alpha(2.2);
                  cur.y += (sCur.y + (n.idx % 2 === 0 ? 3 : -3) - cur.y) * alpha(2.2);
                }
              }
            }
            if (phys.stateTimer >= phys.stateDuration) {
              // Transition to smooth jog back to center circle for kickoff!
              phys.possessionHome = !atkHome;
              phys.playState = 'kickoff_jog';
              phys.stateTimer = 0;
              phys.stateDuration = 1.05;
              activeActionRef.current = null;
              setActiveActionBadge(null);
            }
          } else if (phys.playState === 'kickoff_jog') {
            // Smoothly jog everyone back to their own half & roll ball smoothly to center spot!
            const jogA = alpha(4.2);
            phys.ballX += (50 - phys.ballX) * jogA;
            phys.ballY += (31 - phys.ballY) * jogA;
            phys.ballZ = 0;
            for (const n of nodes) {
              const cur = phys.nodes[n.id];
              cur.pressing = false;
              cur.x += (n.baseX - cur.x) * jogA;
              cur.y += (n.baseY - cur.y) * jogA;
              cur.scale += (1 - cur.scale) * jogA;
            }
            if (phys.stateTimer >= phys.stateDuration) {
              phys.carrierId = null;
              phys.receiverId = null;
              phys.playState = 'kickoff';
              phys.stateTimer = 0;
              phys.stateDuration = 0.25;
            }
          }
          // =========================================================================
          // 3. CONTINUOUS OPEN PLAY (kickoff -> carry -> pass + lane cuts + combos)
          // =========================================================================
          else {
            const defProfile = phys.possessionHome ? awayProf : homeProf;
            const atkProfile = phys.possessionHome ? homeProf : awayProf;
            const simPlayers = buildSimPlayers(nodes, phys);

            // Press #1 hunts the ball/carrier; Press #2 steps into the forward passing lane!
            const presserRoles = new Map<string, 'chase' | 'lane'>();
            if (phys.playState !== 'kickoff') {
              const defendingOutfield = simPlayers
                .filter(p => p.isHome !== phys.possessionHome && !p.isGk)
                .map(p => ({ p, dist: Math.hypot(p.x - phys.ballX, p.y - phys.ballY) }))
                .filter(d => d.dist <= Math.max(defProfile.pressTriggerDist, 18))
                .sort((a, b) => a.dist - b.dist);

              const maxPress = Math.min(Math.max(1, defProfile.pressCount), defendingOutfield.length);
              if (maxPress >= 1) presserRoles.set(defendingOutfield[0].p.id, 'chase');
              for (let i = 1; i < maxPress; i++) {
                presserRoles.set(defendingOutfield[i].p.id, 'lane');
              }
            }

            const laneBlockTarget =
              phys.playState !== 'kickoff'
                ? computeLaneBlockTarget(phys.ballX, phys.ballY, phys.possessionHome, simPlayers)
                : null;

            let closestPresser: { node: StaticPlayerNode; dist: number } | null = null;
            let pressersClose = 0;
            for (const n of nodes) {
              const cur = phys.nodes[n.id];
              const myProfile = n.isHome ? homeProf : awayProf;
              const isAttacking = n.isHome === phys.possessionHome;

              if (n.isGk) {
                cur.pressing = false;
                const gkTarget = computeTacticalTarget(n, phys, myProfile, isAttacking, false);
                cur.x += (gkTarget.x - cur.x) * alpha(3.6);
                cur.y += (gkTarget.y - cur.y) * alpha(4.2);
                cur.scale += (1 - cur.scale) * alpha(6);
                continue;
              }

              const isCarrier = phys.playState === 'carry' && phys.carrierId === n.id;
              const isReceiver = phys.playState === 'pass' && phys.receiverId === n.id;
              const pressRole = !isAttacking ? presserRoles.get(n.id) : undefined;
              const isPressing = pressRole !== undefined;
              const isOneTwoRunner =
                isAttacking && phys.combo === 'one_two_go' && phys.oneTwoPartnerId === n.id;
              cur.pressing = isPressing;

              let target = computeTacticalTarget(n, phys, myProfile, isAttacking, isCarrier);
              if (pressRole === 'chase') {
                const pressOffset = phys.possessionHome ? -1.1 : 1.1;
                target = {
                  x: Math.max(6.5, Math.min(93.5, phys.ballX + pressOffset)),
                  y: Math.max(4.5, Math.min(PITCH_H - 4.5, phys.ballY))
                };
              } else if (pressRole === 'lane' && laneBlockTarget) {
                target = laneBlockTarget;
              } else if (isOneTwoRunner) {
                // Passer actively darts beyond marker for the give-and-go return!
                const dir = n.isHome ? 1 : -1;
                target = {
                  x: Math.max(8, Math.min(92, cur.x + dir * 10.5)),
                  y: Math.max(5.5, Math.min(PITCH_H - 5.5, cur.y + (n.idx % 2 === 0 ? -1.8 : 1.8)))
                };
              } else if (isReceiver && (phys.combo === 'through_ball' || phys.combo === 'one_two_return' || phys.combo === 'overlap_run')) {
                target = {
                  x: Math.max(5.5, Math.min(94.5, cur.x + phys.passLeadX)),
                  y: Math.max(4.5, Math.min(PITCH_H - 4.5, cur.y + phys.passLeadY))
                };
              } else if (!isAttacking && n.isDefender) {
                // Defenders drop compactly toward goal when ball enters their penalty area
                const defGoalX = n.isHome ? 3 : 97;
                const ballInBox = Math.abs(phys.ballX - defGoalX) < 22;
                if (ballInBox) {
                  target.x = n.isHome ? Math.min(target.x, 18) : Math.max(target.x, 82);
                  target.y = target.y * 0.65 + (PITCH_H / 2 + (phys.ballY - PITCH_H / 2) * 0.5) * 0.35;
                }
              }

              const moveRate =
                pressRole === 'chase'
                  ? 3.75 * defProfile.pressSpeedMult
                  : pressRole === 'lane'
                    ? 3.45 * defProfile.pressSpeedMult
                    : isOneTwoRunner || (isReceiver && phys.combo === 'through_ball')
                      ? 4.0 * atkProfile.tempoMult
                      : isCarrier
                        ? 3.2 * atkProfile.tempoMult
                        : 2.8;
              const rawDx = (target.x - cur.x) * alpha(moveRate);
              const rawDy = (target.y - cur.y) * alpha(moveRate);
              // Physical sprint speed cap so turnovers never cause unnatural warp-speed bursts!
              const isSprinting =
                pressRole === 'chase' ||
                isOneTwoRunner ||
                (isReceiver && phys.combo === 'through_ball');
              const maxSpeed = isSprinting
                ? 17.5 * (pressRole === 'chase' ? Math.max(1, defProfile.pressSpeedMult * 0.85) : 1)
                : 13.0;
              const maxStep = maxSpeed * simDt;
              const stepDist = Math.hypot(rawDx, rawDy);
              if (stepDist > maxStep && stepDist > 0.0001) {
                const k = maxStep / stepDist;
                cur.x += rawDx * k;
                cur.y += rawDy * k;
              } else {
                cur.x += rawDx;
                cur.y += rawDy;
              }
              const targetScale = isCarrier ? 1.12 : isPressing ? 1.07 : isReceiver ? 1.06 : isOneTwoRunner ? 1.06 : 1.0;
              cur.scale += (targetScale - cur.scale) * alpha(8);

              if (!isAttacking) {
                const d = Math.hypot(cur.x - phys.ballX, cur.y - phys.ballY);
                if (d < 4.2) pressersClose += 1;
                if (!closestPresser || d < closestPresser.dist) {
                  closestPresser = { node: n, dist: d };
                }
              }
            }

            if (phys.playState === 'kickoff') {
              phys.ballX += (50 - phys.ballX) * alpha(8);
              phys.ballY += (31 - phys.ballY) * alpha(8);
              phys.ballZ = 0;
              if (phys.stateTimer >= phys.stateDuration) {
                const starter = nodes
                  .filter(n => n.isHome === phys.possessionHome && !n.isGk)
                  .map(n => ({ n, dist: Math.hypot((phys.nodes[n.id]?.x ?? n.baseX) - 50, (phys.nodes[n.id]?.y ?? n.baseY) - 31) }))
                  .sort((a, b) => a.dist - b.dist)[0];
                phys.carrierId = null;
                phys.receiverId = starter?.n.id || null;
                phys.lastOwnerId = null;
                phys.combo = 'none';
                phys.oneTwoPartnerId = null;
                phys.passFromX = 50;
                phys.passFromY = 31;
                phys.passLeadX = 0;
                phys.passLeadY = 0;
                phys.passIsLong = false;
                phys.playState = 'pass';
                phys.stateTimer = 0;
                phys.stateDuration = 0.34;
              }
            } else if (phys.playState === 'carry') {
              const carrier = phys.carrierId ? nodes.find(n => n.id === phys.carrierId) : null;
              if (!carrier || !phys.nodes[carrier.id]) {
                pickNextPass(nodes, phys, atkProfile, defProfile, simPlayers, false);
              } else {
                const foot = getFootPos(carrier, phys.nodes[carrier.id]);
                phys.ballX = foot.x;
                phys.ballY = foot.y;
                phys.ballZ = 0;

                const tackleDist = closestPresser ? closestPresser.dist : 999;
                const underHeavyPressure = tackleDist < 5.5;
                const doubleTeamBoost = pressersClose >= 2 ? 1.55 : 1.0;
                const tackleProb =
                  phys.tackleImmunityTimer <= 0 && tackleDist < 3.1
                    ? 0.52 * defProfile.pressSpeedMult * doubleTeamBoost * simDt
                    : 0;

                const distToOppGoal = phys.possessionHome ? 97 - phys.ballX : phys.ballX - 3;

                if (closestPresser && Math.random() < tackleProb) {
                  const winner = closestPresser.node;
                  phys.possessionHome = winner.isHome;
                  phys.lastOwnerId = phys.carrierId;
                  phys.prevCarrierId = phys.carrierId;
                  phys.carrierId = winner.id;
                  phys.receiverId = null;
                  phys.combo = 'none';
                  phys.oneTwoPartnerId = null;
                  phys.tackleImmunityTimer = 0.8;
                  phys.counterTimer = (winner.isHome ? homeProf : awayProf).counterWindowSec;
                  phys.playState = 'carry';
                  phys.stateTimer = 0;
                  phys.stateDuration = Math.max(0.32, (winner.isHome ? homeProf : awayProf).carryDurationSec * 0.85);
                  showCallout(
                    phys,
                    localTag('奪取', 'TACKLE', 'ROBO'),
                    phys.ballX,
                    phys.ballY,
                    'rgba(249, 115, 22, 0.94)'
                  );
                } else if (
                  distToOppGoal < 19 &&
                  pendingQueueRef.current.length === 0 &&
                  phys.stateTimer >= phys.stateDuration * 0.65 &&
                  Math.random() < 0.28 * simDt * 3.0
                ) {
                  // Organic open-play box ending (blocked shot or GK catch — never fakes a goal!)
                  const defOwner = !phys.possessionHome;
                  const defGk = nodes.find(n => n.isHome === defOwner && n.isGk);
                  const defOutfield = nodes
                    .filter(n => n.isHome === defOwner && !n.isGk)
                    .map(n => ({ n, d: Math.hypot((phys.nodes[n.id]?.x ?? n.baseX) - phys.ballX, (phys.nodes[n.id]?.y ?? n.baseY) - phys.ballY) }))
                    .sort((a, b) => a.d - b.d);

                  if (Math.random() < 0.55 && defGk) {
                    // Ball travels smoothly from current shot spot into the GK's gloves (zero jump!)
                    phys.possessionHome = defOwner;
                    phys.lastOwnerId = phys.carrierId;
                    phys.carrierId = null;
                    phys.receiverId = defGk.id;
                    phys.passFromX = phys.ballX;
                    phys.passFromY = phys.ballY;
                    phys.passLeadX = 0;
                    phys.passLeadY = 0;
                    phys.passIsLong = false;
                    phys.combo = 'none';
                    phys.oneTwoPartnerId = null;
                    phys.tackleImmunityTimer = 0.7;
                    phys.playState = 'pass';
                    phys.stateTimer = 0;
                    phys.stateDuration = Math.max(0.2, Math.min(0.42, Math.hypot(phys.nodes[defGk.id].x - phys.ballX, phys.nodes[defGk.id].y - phys.ballY) / 42));
                    showCallout(
                      phys,
                      localTag('GKキャッチ', 'GK CATCH', 'ATRAPADA'),
                      phys.nodes[defGk.id].x,
                      phys.nodes[defGk.id].y,
                      'rgba(14, 165, 233, 0.92)'
                    );
                  } else if (defOutfield[0]) {
                    // Defender blocks shot → ball deflects smoothly to the blocker (zero jump!)
                    const blocker = defOutfield[0].n;
                    phys.possessionHome = defOwner;
                    phys.lastOwnerId = phys.carrierId;
                    phys.carrierId = null;
                    phys.receiverId = blocker.id;
                    phys.passFromX = phys.ballX;
                    phys.passFromY = phys.ballY;
                    phys.passLeadX = 0;
                    phys.passLeadY = 0;
                    phys.passIsLong = false;
                    phys.combo = 'none';
                    phys.oneTwoPartnerId = null;
                    phys.tackleImmunityTimer = 0.65;
                    phys.counterTimer = (defOwner ? homeProf : awayProf).counterWindowSec;
                    phys.playState = 'pass';
                    phys.stateTimer = 0;
                    phys.stateDuration = Math.max(0.16, Math.min(0.32, Math.hypot(phys.nodes[blocker.id].x - phys.ballX, phys.nodes[blocker.id].y - phys.ballY) / 36));
                    showCallout(
                      phys,
                      localTag('ブロック', 'BLOCK', 'BLOQUEO'),
                      phys.nodes[blocker.id].x,
                      phys.nodes[blocker.id].y,
                      'rgba(245, 158, 11, 0.95)',
                      '#0f172a'
                    );
                  }
                } else if (phys.stateTimer >= phys.stateDuration) {
                  pickNextPass(nodes, phys, atkProfile, defProfile, simPlayers, underHeavyPressure);
                }
              }
            } else {
              // Live-tracked pass flight with real geometric lane interceptions!
              const receiver = phys.receiverId ? nodes.find(n => n.id === phys.receiverId) : null;
              if (!receiver || !phys.nodes[receiver.id]) {
                phys.playState = 'carry';
                phys.stateTimer = 0;
                phys.stateDuration = atkProfile.carryDurationSec;
              } else {
                const rawTarget = getFootPos(receiver, phys.nodes[receiver.id]);
                const targetX = Math.max(4, Math.min(96, rawTarget.x + phys.passLeadX * 0.45));
                const targetY = Math.max(4.5, Math.min(PITCH_H - 4.5, rawTarget.y + phys.passLeadY * 0.45));
                const u = Math.min(1, phys.stateTimer / Math.max(0.14, phys.stateDuration));
                const easeU = 1 - Math.pow(1 - u, 1.82);
                phys.ballX = phys.passFromX + (targetX - phys.passFromX) * easeU;
                phys.ballY = phys.passFromY + (targetY - phys.passFromY) * easeU;
                phys.ballZ = phys.passIsLong ? Math.sin(u * Math.PI) * 0.56 : 0;

                // Show crisp dashed lane trail on linked combos so connected play reads instantly!
                if (phys.combo !== 'none') {
                  const trailCol =
                    phys.combo === 'through_ball'
                      ? '#34d399'
                      : phys.combo === 'one_two_return' || phys.combo === 'one_two_go'
                        ? '#38bdf8'
                        : phys.combo === 'clearance'
                          ? '#e2e8f0'
                          : '#fbbf24';
                  updateTrail(
                    passTrailRef.current,
                    phys.passFromX,
                    phys.passFromY,
                    targetX,
                    targetY,
                    undefined,
                    undefined,
                    u,
                    trailCol,
                    true
                  );
                }

                // Real geometric lane interception check (realistic reaction probability, not 100% magnet!)
                const rawInterceptor = detectPassInterception(
                  phys.ballX,
                  phys.ballY,
                  u,
                  phys.passIsLong,
                  phys.possessionHome,
                  phys.lastOwnerId,
                  simPlayers,
                  defProfile
                );
                const interceptor =
                  rawInterceptor && Math.random() < 6.5 * simDt ? rawInterceptor : null;

                if (interceptor) {
                  // Interception at exact live contact point! Immediate counter opportunity!
                  phys.possessionHome = interceptor.isHome;
                  phys.lastOwnerId = phys.prevCarrierId;
                  phys.prevCarrierId = phys.carrierId;
                  phys.carrierId = interceptor.id;
                  phys.receiverId = null;
                  phys.combo = 'none';
                  phys.oneTwoPartnerId = null;
                  phys.ballZ = 0;
                  phys.tackleImmunityTimer = 0.8;
                  phys.counterTimer = (interceptor.isHome ? homeProf : awayProf).counterWindowSec;
                  phys.playState = 'carry';
                  phys.stateTimer = 0;
                  phys.stateDuration = Math.max(0.32, (interceptor.isHome ? homeProf : awayProf).carryDurationSec * 0.85);
                  if (passTrailRef.current) passTrailRef.current.style.opacity = '0';
                  showCallout(
                    phys,
                    localTag('パスカット', 'INTERCEPT', 'CORTE'),
                    phys.ballX,
                    phys.ballY,
                    'rgba(239, 68, 68, 0.94)'
                  );
                } else if (u >= 1) {
                  // Clearance landing creates a realistic second-ball duel!
                  let winnerId = receiver.id;
                  let winnerHome = phys.possessionHome;
                  if (phys.combo === 'clearance') {
                    const nearestOpp = simPlayers
                      .filter(p => p.isHome !== phys.possessionHome && !p.isGk)
                      .map(p => ({ p, d: Math.hypot(p.x - targetX, p.y - targetY) }))
                      .sort((a, b) => a.d - b.d)[0];
                    const recvDist = Math.hypot(phys.nodes[receiver.id].x - targetX, phys.nodes[receiver.id].y - targetY);
                    if (nearestOpp && nearestOpp.d < recvDist + 2.8) {
                      winnerId = nearestOpp.p.id;
                      winnerHome = nearestOpp.p.isHome;
                      phys.counterTimer = (winnerHome ? homeProf : awayProf).counterWindowSec * 0.85;
                      showCallout(
                        phys,
                        localTag('回収', 'WON BALL', 'RECUPERA'),
                        targetX,
                        targetY,
                        'rgba(249, 115, 22, 0.92)'
                      );
                    }
                  }

                  const keepOneTwo = phys.combo === 'one_two_go' && winnerHome === phys.possessionHome;
                  phys.possessionHome = winnerHome;
                  phys.carrierId = winnerId;
                  phys.receiverId = null;
                  phys.passLeadX = 0;
                  phys.passLeadY = 0;
                  phys.combo = keepOneTwo ? 'one_two_go' : 'none';
                  if (!keepOneTwo) phys.oneTwoPartnerId = null;
                  phys.ballX = targetX;
                  phys.ballY = targetY;
                  phys.ballZ = 0;
                  phys.playState = 'carry';
                  phys.stateTimer = 0;
                  phys.stateDuration = keepOneTwo
                    ? Math.max(0.22, atkProfile.carryDurationSec * 0.52)
                    : atkProfile.carryDurationSec * (0.78 + Math.random() * 0.42);
                }
              }
            }
          }
        }
      }

      // Enforce symmetric hard role caps, CB average limits, and anti-bunching spacing for BOTH teams every frame!
      const activeAct = activeActionRef.current;
      const homeLateCorner = Boolean(
        phys.playState === 'action' &&
        activeAct?.isCorner &&
        activeAct.attackingIsHome &&
        minuteRef.current >= 85 &&
        scoreDiffHomeRef.current < 0
      );
      const awayLateCorner = Boolean(
        phys.playState === 'action' &&
        activeAct?.isCorner &&
        !activeAct.attackingIsHome &&
        minuteRef.current >= 85 &&
        scoreDiffHomeRef.current > 0
      );
      enforceTeamDefensiveBoundsAndSpacing({
        isHome: true,
        lineLevel: homeProf.lineLevel,
        isAttacking: phys.possessionHome,
        isLateLosingSetPiece: homeLateCorner,
        nodes: nodes.filter(n => n.isHome),
        positions: phys.nodes,
        pitchH: PITCH_H
      });
      enforceTeamDefensiveBoundsAndSpacing({
        isHome: false,
        lineLevel: awayProf.lineLevel,
        isAttacking: !phys.possessionHome,
        isLateLosingSetPiece: awayLateCorner,
        nodes: nodes.filter(n => !n.isHome),
        positions: phys.nodes,
        pitchH: PITCH_H
      });

      // Subtle defensive line depth guide SVG lines
      const homeDefXs = nodes.filter(n => n.isHome && n.isDefender).map(n => phys.nodes[n.id]?.x ?? n.baseX);
      if (homeLineRef.current && homeDefXs.length > 0) {
        const avgX = homeDefXs.reduce((a, b) => a + b, 0) / homeDefXs.length;
        homeLineRef.current.setAttribute('x1', avgX.toFixed(1));
        homeLineRef.current.setAttribute('x2', avgX.toFixed(1));
        homeLineRef.current.style.opacity = '0.26';
      }
      const awayDefXs = nodes.filter(n => !n.isHome && n.isDefender).map(n => phys.nodes[n.id]?.x ?? n.baseX);
      if (awayLineRef.current && awayDefXs.length > 0) {
        const avgX = awayDefXs.reduce((a, b) => a + b, 0) / awayDefXs.length;
        awayLineRef.current.setAttribute('x1', avgX.toFixed(1));
        awayLineRef.current.setAttribute('x2', avgX.toFixed(1));
        awayLineRef.current.style.opacity = '0.26';
      }

      // Write GPU transforms directly to DOM (0 React re-renders per frame!)
      for (const n of nodes) {
        const el = nodeElsRef.current[n.id];
        if (!el) continue;
        const cur = phys.nodes[n.id];
        el.style.transform = `translate3d(${cur.x.toFixed(2)}%, ${((cur.y / PITCH_H) * 100).toFixed(2)}%, 0)`;
        const badge = el.firstElementChild as HTMLElement | null;
        if (badge) {
          badge.style.transform = `translate(-50%, -50%) scale(${cur.scale.toFixed(3)})`;
          // Zero pre-shot/pre-goal glow! Only keep subtle live pressing ring during open play.
          if (cur.pressing) {
            badge.style.boxShadow = '0 0 0 2.5px rgba(249, 115, 22, 0.88), 0 3px 8px rgba(0,0,0,0.45)';
          } else {
            badge.style.boxShadow = '0 2px 5px rgba(0,0,0,0.35)';
          }
        }
      }

      if (ballElRef.current) {
        ballElRef.current.style.transform = `translate3d(${phys.ballX.toFixed(2)}%, ${((phys.ballY / PITCH_H) * 100).toFixed(2)}%, 0)`;
      }
      if (ballSpriteRef.current) {
        const liftPx = phys.ballZ * 7.5;
        const ballScale = 1 + phys.ballZ * 0.35;
        ballSpriteRef.current.style.transform = `translateY(${(-liftPx).toFixed(1)}px) scale(${ballScale.toFixed(2)})`;
      }
      if (ballShadowRef.current) {
        const shadowScale = 1 + phys.ballZ * 0.25;
        const shadowOpacity = Math.max(0.18, 0.42 - phys.ballZ * 0.18);
        ballShadowRef.current.style.transform = `scale(${shadowScale.toFixed(2)})`;
        ballShadowRef.current.style.opacity = shadowOpacity.toFixed(2);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const eventTag = (() => {
    if (!latestEvent) return tx('キックオフ', 'Kickoff', 'Saque inicial');
    switch (latestEvent.type) {
      case 'goal':
        return tx('ゴール', 'Goal', 'Gol');
      case 'penalty':
        return tx('PK', 'Penalty', 'Penalti');
      case 'red_card':
        return tx('退場', 'Red Card', 'Roja');
      case 'yellow_card':
        return tx('警告', 'Yellow', 'Amarilla');
      case 'sub':
        return tx('交代', 'Sub', 'Cambio');
      case 'save':
        return tx('好セーブ', 'Save', 'Parada');
      case 'big_chance':
      case 'woodwork':
        return tx('決定機', 'Chance', 'Ocasión');
      case 'injury':
        return tx('負傷', 'Injury', 'Lesión');
      default:
        return tx('実況', 'Commentary', 'Crónica');
    }
  })();

  const eventClubName = latestEvent
    ? latestEvent.clubId === homeClub?.id
      ? homeClub?.shortName || 'HOME'
      : awayClub?.shortName || 'AWAY'
    : '';

  const isGoalBadge =
    activeActionBadge &&
    (activeActionBadge.outcome === 'goal' ||
      activeActionBadge.outcome === 'penalty' ||
      activeActionBadge.outcome === 'own_goal');

  return (
    <div
      className="rounded-2xl border overflow-hidden shadow-md transition-colors"
      style={{
        backgroundColor: 'var(--fm-surface)',
        borderColor: 'var(--fm-border)'
      }}
    >
      {/* Compact Broadcast Pitch Header (shows 2ND kit indicator automatically when clash detected!) */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b text-[11px]"
        style={{ borderColor: 'var(--fm-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0 font-bold" style={{ color: 'var(--fm-text)' }}>
          <span
            className="w-3 h-3 rounded-sm shrink-0 border border-black/20"
            style={{ backgroundColor: kits.homeColor }}
          />
          <span className="truncate">{homeClub?.shortName || 'HOME'}</span>
          <span className="font-mono text-[10px]" style={{ color: 'var(--fm-text-muted)' }}>
            {homeTactics.formation}
          </span>
          <span style={{ color: 'var(--fm-text-muted)' }}>vs</span>
          <span className="font-mono text-[10px]" style={{ color: 'var(--fm-text-muted)' }}>
            {awayTactics.formation}
          </span>
          <span className="truncate">{awayClub?.shortName || 'AWAY'}</span>
          <span
            className="w-3 h-3 rounded-sm shrink-0 border border-black/25"
            style={{ backgroundColor: kits.awayColor }}
            title={kits.awayUsingSecondKit ? tx('2ndユニ着用', 'Away 2nd Kit', '2ª Equipación') : undefined}
          />
          {kits.awayUsingSecondKit && (
            <span
              className="text-[9px] font-mono font-bold tracking-wider shrink-0"
              style={{ color: 'var(--fm-text-secondary)' }}
            >
              2ND
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {activeActionBadge && (
            <span
              className="px-2 py-0.5 rounded font-bold text-[10px] tracking-wide"
              style={{
                backgroundColor: isGoalBadge
                  ? 'rgba(16, 185, 129, 0.2)'
                  : activeActionBadge.outcome === 'woodwork'
                    ? 'rgba(245, 158, 11, 0.22)'
                    : 'rgba(56, 189, 248, 0.2)',
                color: isGoalBadge
                  ? '#10b981'
                  : activeActionBadge.outcome === 'woodwork'
                    ? '#f59e0b'
                    : '#0284c7'
              }}
            >
              {activeActionBadge.label}
            </span>
          )}
          <span className="font-mono tabular-nums text-[10px]" style={{ color: 'var(--fm-text-secondary)' }}>
            {simSpeed}x ·{' '}
            {matchPhase === 'finished'
              ? tx('試合終了', 'Full Time', 'Final')
              : matchPhase === 'halftime'
                ? tx('ハーフタイム', 'Half Time', 'Descanso')
                : `${minute}'`}
          </span>
        </div>
      </div>

      {/* Live Tactical Behavior Strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 px-3.5 py-1 border-b text-[10px]"
        style={{
          borderColor: 'var(--fm-border)',
          backgroundColor: 'var(--fm-surface-elevated)',
          color: 'var(--fm-text-secondary)'
        }}
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: kits.homeColor }} />
          <span className="truncate">
            {homeProfile.lineLabelJa} · {homeProfile.pressLabelJa} · {homeProfile.tempoLabelJa}
          </span>
        </span>
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          <span className="truncate">
            {awayProfile.lineLabelJa} · {awayProfile.pressLabelJa} · {awayProfile.tempoLabelJa}
          </span>
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0 border border-black/20"
            style={{ backgroundColor: kits.awayColor }}
          />
        </span>
      </div>

      {/* Unbroken Continuous Horizontal Broadcast Pitch */}
      <div className="relative w-full aspect-[100/56] sm:aspect-[100/46] max-h-[310px] pitch-pattern overflow-hidden select-none">
        <svg
          viewBox={`0 0 ${PITCH_W} ${PITCH_H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {/* Live defensive line depth guides */}
          <line
            ref={homeLineRef}
            x1="20"
            y1="3"
            x2="20"
            y2="59"
            stroke={kits.homeColor}
            strokeWidth="0.45"
            strokeDasharray="1.8 1.5"
            style={{ opacity: 0.25 }}
          />
          <line
            ref={awayLineRef}
            x1="80"
            y1="3"
            x2="80"
            y2="59"
            stroke={kits.awayColor}
            strokeWidth="0.45"
            strokeDasharray="1.8 1.5"
            style={{ opacity: 0.25 }}
          />

          {/* Pitch Markings */}
          <rect x="3" y="3" width="94" height="56" fill="none" stroke="rgba(255,255,255,0.68)" strokeWidth="0.45" />
          <line x1="50" y1="3" x2="50" y2="59" stroke="rgba(255,255,255,0.62)" strokeWidth="0.4" />
          <circle cx="50" cy="31" r="8.5" fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="0.4" />
          <circle cx="50" cy="31" r="0.8" fill="rgba(255,255,255,0.85)" />
          <rect x="3" y="15" width="15" height="32" fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="0.4" />
          <rect x="3" y="23" width="5.2" height="16" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.35" />
          <circle cx="13" cy="31" r="0.65" fill="rgba(255,255,255,0.8)" />
          <rect x="82" y="15" width="15" height="32" fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="0.4" />
          <rect x="91.8" y="23" width="5.2" height="16" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.35" />
          <circle cx="87" cy="31" r="0.65" fill="rgba(255,255,255,0.8)" />
          <rect x="1.1" y="26.5" width="1.9" height="9" fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.88)" strokeWidth="0.38" />
          <rect x="97" y="26.5" width="1.9" height="9" fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.88)" strokeWidth="0.38" />

          {/* Goal Net Ripple Glow */}
          <rect ref={netGlowLeftRef} x="0.4" y="25.5" width="3.2" height="11" rx="0.6" fill="#10b981" style={{ opacity: 0 }} />
          <rect ref={netGlowRightRef} x="96.4" y="25.5" width="3.2" height="11" rx="0.6" fill="#10b981" style={{ opacity: 0 }} />

          {/* Live Pass / Cross & Shot Trails */}
          <path ref={passTrailRef} d="" fill="none" strokeWidth="0.65" strokeLinecap="round" style={{ opacity: 0 }} />
          <path ref={trailPathRef} d="" fill="none" strokeWidth="0.95" strokeLinecap="round" style={{ opacity: 0 }} />
          <circle ref={impactRingElRef} cx="50" cy="31" r="1.5" fill="none" stroke="#34d399" strokeWidth="0.9" style={{ opacity: 0 }} />
        </svg>

        {/* Subtle GOAL!! Stamp on impact (no black screen cut!) */}
        {activeActionBadge?.scored && isGoalBadge && (
          <div className="absolute inset-x-0 top-3 flex justify-center pointer-events-none z-20">
            <div className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs sm:text-sm tracking-wider shadow-lg">
              GOAL!! · {getLocalizedPlayerName(activeActionBadge.scorerName, language)}
              {activeActionBadge.assisterName ? ` (${getLocalizedPlayerName(activeActionBadge.assisterName, language)})` : ''}
            </div>
          </div>
        )}

        {/* Continuous Player Dots (zero pre-shot glow/name spoiler!) */}
        <div className="absolute inset-0 overflow-hidden">
          {staticNodes.map(n => {
            const isPostGoalScorer = Boolean(activeActionBadge?.scored && activeActionBadge.scorerNodeId === n.id);
            return (
              <div
                key={n.id}
                ref={el => {
                  nodeElsRef.current[n.id] = el;
                }}
                className="absolute top-0 left-0 pointer-events-none will-change-transform"
                style={{
                  width: '100%',
                  height: '100%',
                  transform: `translate3d(${n.baseX.toFixed(2)}%, ${((n.baseY / PITCH_H) * 100).toFixed(2)}%, 0)`,
                  zIndex: isPostGoalScorer ? 16 : n.isGk ? 12 : 8
                }}
              >
                <div
                  title={n.label}
                  className="absolute top-0 left-0 pointer-events-auto w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center font-mono font-black text-[9px] sm:text-[10px] shadow-md border-2"
                  style={{
                    transform: 'translate(-50%, -50%) scale(1)',
                    backgroundColor: n.color,
                    color: n.ink,
                    borderColor: n.isGk
                      ? '#facc15'
                      : n.ink === '#0f172a'
                        ? '#0f172a'
                        : 'rgba(255,255,255,0.92)'
                  }}
                >
                  {n.shirt}
                  {isPostGoalScorer && (
                    <span
                      className="absolute left-1/2 -translate-x-1/2 top-full mt-0.5 px-1.5 py-0.2 rounded bg-slate-950/90 text-white text-[9px] font-bold whitespace-nowrap pointer-events-none shadow"
                      style={{ border: '1px solid #10b981' }}
                    >
                      {n.label}
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {/* Continuous Live Ball */}
          <div
            ref={ballElRef}
            className="absolute top-0 left-0 pointer-events-none will-change-transform z-20"
            style={{
              width: '100%',
              height: '100%',
              transform: 'translate3d(50%, 50%, 0)'
            }}
          >
            <div className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
              <span
                ref={ballShadowRef}
                className="absolute w-3 h-1.5 rounded-full bg-slate-950/45 translate-y-1.5"
                style={{ opacity: 0.4 }}
              />
              <span
                ref={ballSpriteRef}
                className="relative w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-white border-2 border-slate-900 shadow-lg flex items-center justify-center text-[8px] leading-none"
                aria-label="Ball"
              >
                ⚽
              </span>
            </div>
          </div>
          {/* Live micro-callout tag (direct DOM, zero re-renders per frame!) */}
          <div
            ref={calloutElRef}
            className="absolute top-0 left-0 pointer-events-none z-30 will-change-transform"
            style={{
              width: '100%',
              height: '100%',
              opacity: 0,
              transform: 'translate3d(50%, 40%, 0)'
            }}
          >
            <span
              ref={calloutTextRef}
              className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded font-bold text-[9px] sm:text-[10px] tracking-wide whitespace-nowrap shadow-md"
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.94)',
                color: '#ffffff'
              }}
            />
          </div>
        </div>
      </div>

      {/* Live Commentary Ticker Strip */}
      <div
        className="flex items-center justify-between gap-3 px-3.5 py-2.5 border-t text-xs"
        style={{
          backgroundColor: 'var(--fm-surface-elevated)',
          borderColor: 'var(--fm-border)',
          color: 'var(--fm-text)'
        }}
      >
        <div className="min-w-0 flex items-center gap-2.5">
          <span
            className="font-mono font-black tabular-nums shrink-0 text-[11px]"
            style={{ color: 'var(--fm-accent)' }}
          >
            {latestEvent ? `${latestEvent.minute}'` : "0'"}
          </span>
          <span
            className="font-bold shrink-0 text-[11px]"
            style={{ color: 'var(--fm-text-secondary)' }}
          >
            {eventTag}
            {eventClubName ? ` · ${eventClubName}` : ''}
          </span>
          <span className="truncate font-medium" style={{ color: 'var(--fm-text)' }}>
            {latestEvent
              ? localizeDescription(latestEvent.description) ||
                `${latestEvent.playerName ? getLocalizedPlayerName(latestEvent.playerName, language) : ''} ${eventTag}`
              : tx(
                  '試合開始。両チームがフォーメーションを組みキックオフの合図を待ちます。',
                  'Match underway. Both sides take their shapes across the pitch.',
                  'Partido en marcha. Ambos equipos toman sus posiciones.'
                )}
          </span>
        </div>
        {onOpenEventsTab && (
          <button
            type="button"
            onClick={onOpenEventsTab}
            className="text-[11px] font-bold shrink-0 whitespace-nowrap hover:underline cursor-pointer"
            style={{ color: 'var(--fm-accent)' }}
          >
            {tx('全実況', 'All', 'Todo')}
          </button>
        )}
      </div>
    </div>
  );
};

function actionLatSign(flankSign: number): number {
  return flankSign >= 0 ? 1 : -1;
}

function updateTrail(
  el: SVGPathElement | null,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number | undefined,
  cy: number | undefined,
  progress: number,
  stroke: string,
  dashed: boolean
) {
  if (!el) return;
  const d =
    cx !== undefined && cy !== undefined
      ? `M ${x1.toFixed(2)} ${y1.toFixed(2)} Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`
      : `M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  el.setAttribute('d', d);
  el.setAttribute('stroke', stroke);
  el.style.opacity = String(Math.min(1, progress * 1.4));
  if (dashed) {
    el.style.strokeDasharray = '1.8 1.2';
    el.style.strokeDashoffset = `${(1 - progress) * 14}`;
  } else {
    const len = el.getTotalLength ? el.getTotalLength() : 40;
    el.style.strokeDasharray = `${len}`;
    el.style.strokeDashoffset = `${len * (1 - progress)}`;
  }
}

function launchShot(
  act: PendingAction,
  phys: { ballX: number; ballY: number }
) {
  act.stage = 'shot';
  act.stageTimer = 0;
  act.fromX = phys.ballX;
  act.fromY = phys.ballY;

  const atkHome = act.attackingIsHome;
  const isGoal = act.outcome === 'goal' || act.outcome === 'penalty' || act.outcome === 'own_goal';

  if (isGoal) {
    const netTarget = attackPos(atkHome, -1.6, act.cornerLat);
    act.targetX = netTarget.x;
    act.targetY = netTarget.y;
    // Penalty: GK dives opposite side ("GKの逆を突いて")
    const gkLat =
      act.isPenalty
        ? Math.abs(act.cornerLat) < 1
          ? 2.6 * act.flankSign
          : -Math.sign(act.cornerLat) * 3.1
        : act.cornerLat * 0.52;
    act.gkDiveY = 31 + (atkHome ? gkLat : -gkLat);
  } else if (act.outcome === 'save') {
    const savePt = attackPos(atkHome, 1.8, act.cornerLat * 0.65);
    act.targetX = savePt.x;
    act.targetY = savePt.y;
    act.gkDiveY = savePt.y;
  } else if (act.outcome === 'woodwork') {
    const postPt = attackPos(atkHome, 0.2, 4.3 * (act.flankSign >= 0 ? -1 : 1));
    act.targetX = postPt.x;
    act.targetY = postPt.y;
    act.gkDiveY = postPt.y * 0.7 + 31 * 0.3;
  } else {
    const widePt = attackPos(atkHome, -1.2, 7.2 * (act.flankSign >= 0 ? -1 : 1));
    act.targetX = widePt.x;
    act.targetY = widePt.y;
    act.gkDiveY = 31 + (atkHome ? act.cornerLat : -act.cornerLat) * 0.6;
  }

  if (act.isCurler) {
    const midX = (act.fromX + act.targetX) / 2;
    const midY = (act.fromY + act.targetY) / 2 + (act.cornerLat >= 0 ? -4.5 : 4.5);
    act.curveX = midX;
    act.curveY = Math.max(4, Math.min(PITCH_H - 4, midY));
  } else {
    act.curveX = undefined;
    act.curveY = undefined;
  }

  const dist = Math.hypot(act.targetX - act.fromX, act.targetY - act.fromY);
  act.stageDuration = Math.max(0.32, Math.min(0.62, dist / (act.isChip ? 24 : 38)));
}
