import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Club, MatchEvent, Player, TeamTactics } from '../../types/game';
import { FORMATION_TEMPLATES } from '../../engine/tacticsEngine';
import { getContrastInkColor } from './FootballVisuals';
import { formatPlayerShortName } from '../../utils/playerNameFormat';
import {
  PITCH_H,
  PITCH_W,
  ReplaySequence,
  TrailSegment,
  buildReplaySequence,
  sampleActorPath,
  sampleBallPath
} from './goalReplayChoreographer';
import { TacticalMotionProfile, deriveTacticalMotionProfile } from './tacticsMotionProfile';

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
  /** Depth fraction from own goal (0 = GK, ~0.2 = DF, ~0.5 = MF, ~0.8 = FW) */
  depthRank: number;
  label: string;
  shirt: string;
  color: string;
  ink: string;
  isGk: boolean;
  isDefender: boolean;
  idx: number;
}

function buildTrailPathD(seg: TrailSegment): string {
  const [a, b] = seg.points;
  if (!a || !b) return '';
  if (seg.curve) {
    return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} Q ${seg.curve.x.toFixed(2)} ${seg.curve.y.toFixed(2)} ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
  }
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} L ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

const DEF_POSITIONS = new Set(['CB', 'LB', 'RB', 'LWB', 'RWB', 'SW']);

/**
 * Silky 60fps direct-DOM animated broadcast pitch with:
 * - True tactical motion (defensive line height, pressing count/range/speed, width, compactness, tempo, counters).
 * - Strict zone-coherent ball continuity (no sudden penalty-area-to-opponent-half warps).
 * - Physically earned turnovers (only when a pressing opponent reaches close range of the ball carrier).
 * - Exact 1x / 2x / 4x speed multiplier across open play, pressing, passing, AND goal replays.
 * - Clean broadcast cut indicator when jumping into a highlight replay from a distant zone.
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

  const homeColor = homeClub?.primaryColor || '#2563eb';
  const awayColor = awayClub?.primaryColor || '#dc2626';
  const homeInk = getContrastInkColor(homeColor);
  const awayInk = getContrastInkColor(awayColor);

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

  // Replay tracking state
  const [activeReplay, setActiveReplay] = useState<ReplaySequence | null>(null);
  const [impactVisible, setImpactVisible] = useState(false);
  const lastTriggeredEventKeyRef = useRef<string>('');
  const replayProgressRef = useRef<number>(0);
  const replayBaseSecRef = useRef<number>(3.6);
  const activeReplayRef = useRef<ReplaySequence | null>(null);
  const impactNotifiedRef = useRef<boolean>(false);
  const cutFlashRef = useRef<number>(0);

  // Sync live refs so the 60fps loop responds instantly to speed/pause/phase changes
  const isPlayingRef = useRef(isPlaying);
  const simSpeedRef = useRef(simSpeed);
  const matchPhaseRef = useRef(matchPhase);
  isPlayingRef.current = isPlaying;
  simSpeedRef.current = simSpeed;
  matchPhaseRef.current = matchPhase;

  // Base static player roster & formation slots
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
        const isGk = s.position === 'GK' || idx === 0;
        const isDefender = !isGk && DEF_POSITIONS.has(s.position);

        // Horizontal broadcast pitch mapping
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
          color: isHome ? homeColor : awayColor,
          ink: isHome ? homeInk : awayInk,
          isGk,
          isDefender,
          idx
        });
      });
    };
    addSide(homeTactics, true);
    addSide(awayTactics, false);
    return list;
  }, [homeTactics, awayTactics, players, homeColor, awayColor, homeInk, awayInk, language]);

  const staticNodesRef = useRef<StaticPlayerNode[]>(staticNodes);
  staticNodesRef.current = staticNodes;

  // Map replay roles onto real player node IDs
  const roleMapping = useMemo(() => {
    if (!activeReplay) return null;
    const atkNodes = staticNodes.filter(n => n.isHome === activeReplay.attackingIsHome && !n.isGk);
    const defNodes = staticNodes.filter(n => n.isHome !== activeReplay.attackingIsHome);
    const defGk = defNodes.find(n => n.isGk) || null;
    const defOutfield = defNodes.filter(n => !n.isGk);

    const scorerNode =
      (activeReplay.scorerId && atkNodes.find(n => n.playerId === activeReplay.scorerId)) ||
      atkNodes.find(n => activeReplay.scorerName && n.label && activeReplay.scorerName.includes(n.label.slice(0, 2))) ||
      atkNodes[atkNodes.length - 1] ||
      null;

    const assisterNode = activeReplay.assisterPath
      ? (activeReplay.assisterId && atkNodes.find(n => n.playerId === activeReplay.assisterId && n.id !== scorerNode?.id)) ||
        atkNodes.find(n => n.id !== scorerNode?.id && n.idx >= 5) ||
        atkNodes.find(n => n.id !== scorerNode?.id) ||
        null
      : null;

    const defenderNode = activeReplay.defenderPath
      ? defOutfield[1] || defOutfield[0] || null
      : null;

    return {
      scorerId: scorerNode?.id || null,
      assisterId: assisterNode?.id || null,
      gkId: defGk?.id || null,
      defenderId: defenderNode?.id || null
    };
  }, [activeReplay, staticNodes]);

  const roleMappingRef = useRef(roleMapping);
  roleMappingRef.current = roleMapping;

  // Trigger highlight replay sequence when a new goal / PK / save / woodwork / big_chance arrives
  useEffect(() => {
    const candidate =
      activeHighlightEvent ||
      (revealedEvents.length > 0 ? revealedEvents[revealedEvents.length - 1] : null);
    if (!candidate) return;
    const key = `${candidate.minute}_${candidate.type}_${candidate.playerId || candidate.playerName || ''}_${candidate.clubId}`;
    if (key === lastTriggeredEventKeyRef.current) return;

    const isFresh = activeHighlightEvent !== null || Math.abs(minute - (candidate.minute || 0)) <= 1;
    if (!isFresh) return;

    const seq = buildReplaySequence(candidate, homeClub?.id);
    if (!seq) return;

    lastTriggeredEventKeyRef.current = key;
    const isGoalLike = seq.outcome === 'goal' || seq.outcome === 'penalty' || seq.outcome === 'own_goal';
    // Base duration at 1x speed (matches MatchSimulationView's 3600ms goal pause cleanly)
    replayBaseSecRef.current = isGoalLike ? 3.5 : 2.1;
    replayProgressRef.current = 0;
    activeReplayRef.current = seq;
    impactNotifiedRef.current = false;

    // Show subtle broadcast cut flash whenever replay jumps to a different zone of the pitch
    const startPt = seq.ballPath[0];
    if (startPt && Math.hypot(physRef.current.ballX - startPt.x, physRef.current.ballY - startPt.y) > 14) {
      cutFlashRef.current = 1.0;
    }

    setImpactVisible(false);
    setActiveReplay(seq);
  }, [activeHighlightEvent, revealedEvents, minute, homeClub?.id]);

  // DOM refs for zero-re-render 60fps updates
  const nodeElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const ballElRef = useRef<HTMLDivElement | null>(null);
  const ballSpriteRef = useRef<HTMLSpanElement | null>(null);
  const ballShadowRef = useRef<HTMLSpanElement | null>(null);
  const trailElsRef = useRef<Array<SVGPathElement | null>>([]);
  const impactRingElRef = useRef<SVGCircleElement | null>(null);
  const netGlowLeftRef = useRef<SVGRectElement | null>(null);
  const netGlowRightRef = useRef<SVGRectElement | null>(null);
  const homeLineRef = useRef<SVGLineElement | null>(null);
  const awayLineRef = useRef<SVGLineElement | null>(null);
  const cutOverlayRef = useRef<HTMLDivElement | null>(null);

  // Persistent physics state machine
  const physRef = useRef<{
    ballX: number;
    ballY: number;
    ballZ: number;
    nodes: Record<string, { x: number; y: number; scale: number; pressing: boolean }>;
    playState: 'kickoff' | 'carry' | 'pass';
    stateTimer: number;
    stateDuration: number;
    passFromX: number;
    passFromY: number;
    passIsLong: boolean;
    possessionHome: boolean;
    carrierId: string | null;
    receiverId: string | null;
    prevCarrierId: string | null;
    lastReplayId: string | null;
    counterTimer: number;
    simClock: number;
  }>({
    ballX: 50,
    ballY: 31,
    ballZ: 0,
    nodes: {},
    playState: 'kickoff',
    stateTimer: 0,
    stateDuration: 0.55,
    passFromX: 50,
    passFromY: 31,
    passIsLong: false,
    possessionHome: true,
    carrierId: null,
    receiverId: null,
    prevCarrierId: null,
    lastReplayId: null,
    counterTimer: 0,
    simClock: 0
  });

  // Main silky 60fps GPU transform loop (frame-rate independent + EXACT 1x/2x/4x speed scaling!)
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTs = performance.now();

    // Exact speed multiplier: 1x -> 1.0, 2x -> 2.0, 4x -> 4.0
    const getSpeedMult = () => {
      const s = simSpeedRef.current;
      if (s === 4) return 4;
      if (s === 2) return 2;
      return 1;
    };

    const getFootPos = (node: StaticPlayerNode, cur: { x: number; y: number }) => ({
      x: Math.max(4, Math.min(96, cur.x + (node.isHome ? 1.2 : -1.2))),
      y: Math.max(4.5, Math.min(PITCH_H - 4.5, cur.y + 0.25))
    });

    const pickNextPass = (
      nodes: StaticPlayerNode[],
      phys: typeof physRef.current,
      atkProfile: TacticalMotionProfile
    ) => {
      const fromNode = phys.carrierId ? nodes.find(n => n.id === phys.carrierId) : null;
      const fromCur = fromNode ? phys.nodes[fromNode.id] || { x: fromNode.baseX, y: fromNode.baseY } : null;
      const originX = fromNode && fromCur ? getFootPos(fromNode, fromCur).x : phys.ballX;
      const originY = fromNode && fromCur ? getFootPos(fromNode, fromCur).y : phys.ballY;

      const distToOppGoal = phys.possessionHome ? 97 - originX : originX - 3;
      const isInFinalThird = distToOppGoal < 28;

      // Zone-coherent candidate filtering: NEVER whip the ball 45m backward out of the penalty box!
      const rawMates = nodes.filter(
        n => n.isHome === phys.possessionHome && !n.isGk && n.id !== phys.carrierId
      );
      if (rawMates.length === 0) {
        phys.playState = 'carry';
        phys.stateTimer = 0;
        phys.stateDuration = atkProfile.carryDurationSec;
        return;
      }

      const scored = rawMates
        .map(n => {
          const cur = phys.nodes[n.id] || { x: n.baseX, y: n.baseY };
          const dx = cur.x - originX;
          const dy = cur.y - originY;
          const dist = Math.hypot(dx, dy);
          const forward = phys.possessionHome ? dx : -dx;
          const mateDistToOppGoal = phys.possessionHome ? 97 - cur.x : cur.x - 3;

          // Strongly penalize huge cross-field jumps & deep backward clearances from the box
          const withinRange = dist <= atkProfile.maxPassDist ? 3.5 : dist <= atkProfile.maxPassDist + 6 ? 0.5 : -10;
          const zoneStayBonus = isInFinalThird ? (mateDistToOppGoal < 36 ? 2.5 : -8.0) : 0;
          const minSpaceBonus = dist >= 5 ? 1.0 : -1.5;
          const backToPrevPenalty = n.id === phys.prevCarrierId ? -1.4 : 0;
          const counterBonus = phys.counterTimer > 0 && forward > 4 ? 2.4 : 0;
          const wingBonus = atkProfile.wingBias > 0 && (cur.y < 18 || cur.y > PITCH_H - 18) ? atkProfile.wingBias : 0;
          const forwardScore = (forward > 0 ? 1.0 : forward > -8 ? 0.45 : -0.6) * atkProfile.forwardBias;

          return {
            n,
            dist,
            score: withinRange + zoneStayBonus + minSpaceBonus + backToPrevPenalty + counterBonus + wingBonus + forwardScore + Math.random() * 1.4
          };
        })
        .sort((a, b) => b.score - a.score);

      const pool = scored.slice(0, Math.min(2, scored.length));
      const chosen = pool[Math.floor(Math.random() * pool.length)];

      // Hard physical cap on pass speed so the ball never warps even if forced to pass back
      const effectiveDist = Math.max(4, chosen.dist);
      phys.prevCarrierId = phys.carrierId;
      phys.receiverId = chosen.n.id;
      phys.passFromX = originX;
      phys.passFromY = originY;
      phys.passIsLong = effectiveDist > 22;
      phys.playState = 'pass';
      phys.stateTimer = 0;
      // Pass travel speed obeys attacking tempo! (base ~30..45 pitch-units/sec at 1x)
      const passSpeed = 30 * atkProfile.tempoMult * (phys.counterTimer > 0 ? 1.25 : 1.0);
      phys.stateDuration = Math.max(0.28, Math.min(0.95, effectiveDist / passSpeed));
    };

    const computeTacticalTarget = (
      n: StaticPlayerNode,
      phys: typeof physRef.current,
      myProfile: TacticalMotionProfile,
      isAttacking: boolean,
      isCarrier: boolean
    ) => {
      const dir = n.isHome ? 1 : -1;
      const ballRel = (phys.ballX - 50) * dir; // + = ball in opp half, - = ball in own half

      // 1. Apply REAL defensive line height shift (+ pushes up pitch, - drops deep)
      const linePush = isAttacking
        ? myProfile.lineShift * 0.72 * myProfile.attackPushMult
        : myProfile.lineShift;

      // 2. Vertical shift following the ball, scaled by team compactness
      const ballFollow = ballRel * (isAttacking ? 0.34 : 0.30);
      const compactPull = (0.5 - n.depthRank) * (1 - myProfile.compactnessMult) * 16;

      // 3. Counter-attack vertical burst after winning possession!
      const counterSprint =
        isAttacking && phys.counterTimer > 0 && n.depthRank >= 0.45
          ? 7.5 * (phys.counterTimer / Math.max(0.5, myProfile.counterWindowSec))
          : 0;

      // 4. Dribble progression when carrying the ball
      const dribbleLead = isCarrier ? 3.2 : 0;

      // 5. Lateral width scaling (wing tactics hug touchlines, central overload tucks in)
      const baseLat = n.baseY - PITCH_H / 2;
      const latScaled = baseLat * myProfile.widthMult;
      const ballLatShift = (phys.ballY - PITCH_H / 2) * (isAttacking ? 0.18 : 0.24);

      // Subtle living motion
      const swayX = Math.sin(phys.simClock * 0.85 + n.idx * 1.7 + (n.isHome ? 0 : 2.1)) * (isCarrier ? 0.8 : 1.4);
      const swayY = Math.cos(phys.simClock * 0.75 + n.idx * 1.35) * (isCarrier ? 0.9 : 1.2);

      const xRaw = n.baseX + dir * (linePush + ballFollow + compactPull + counterSprint + dribbleLead) + swayX;
      const yRaw = PITCH_H / 2 + latScaled + ballLatShift + swayY;

      return {
        x: Math.max(6.5, Math.min(93.5, xRaw)),
        y: Math.max(4.5, Math.min(PITCH_H - 4.5, yRaw))
      };
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const nodes = staticNodesRef.current;
      const phys = physRef.current;
      const phase = matchPhaseRef.current;
      const playing = isPlayingRef.current;
      const replay = activeReplayRef.current;
      const roles = roleMappingRef.current;
      const homeProf = homeProfileRef.current;
      const awayProf = awayProfileRef.current;
      const speedMult = getSpeedMult();

      // Frame-rate-independent exponential smoothing scaled by exact speedMult
      const alpha = (rate: number) => 1 - Math.exp(-rate * speedMult * dt);

      // Initialize missing node physics entries
      for (const n of nodes) {
        if (!phys.nodes[n.id]) {
          phys.nodes[n.id] = { x: n.baseX, y: n.baseY, scale: 1, pressing: false };
        }
      }

      // Broadcast cut flash fade-out
      if (cutFlashRef.current > 0) {
        cutFlashRef.current = Math.max(0, cutFlashRef.current - dt * 3.8);
      }
      if (cutOverlayRef.current) {
        cutOverlayRef.current.style.opacity = cutFlashRef.current.toFixed(2);
      }

      const isHalftimeOrIdle =
        phase === 'pre' || phase === 'halftime' || phase === 'et_halftime' || phase === 'finished';

      // --- MODE A: ACTIVE REPLAY CHOREOGRAPHY (matches 試合速報 & exact speedMult!) ---
      if (replay && !isHalftimeOrIdle) {
        // Accumulate progress using live speedMult so 2x = 2.0x and 4x = 4.0x even mid-replay!
        replayProgressRef.current = Math.min(
          1,
          replayProgressRef.current + (dt * speedMult) / Math.max(0.8, replayBaseSecRef.current)
        );
        const rawT = replayProgressRef.current;
        const t = prefersReduced ? (rawT > 0.5 ? 1 : 0.4) : rawT;

        const ballSample = sampleBallPath(replay, t);
        phys.ballX = ballSample.x;
        phys.ballY = ballSample.y;
        phys.ballZ = ballSample.z;

        const scorerPos = sampleActorPath(replay.scorerPath, t);
        const assistPos = sampleActorPath(replay.assisterPath, t);
        const gkPos = sampleActorPath(replay.gkPath, t);
        const defPos = sampleActorPath(replay.defenderPath, t);

        const isFreshCut = phys.lastReplayId !== replay.id;
        phys.lastReplayId = replay.id;
        const followA = isFreshCut ? 1 : alpha(6.5);

        for (const n of nodes) {
          const cur = phys.nodes[n.id];
          cur.pressing = false;
          if (roles?.scorerId === n.id && scorerPos) {
            cur.x = scorerPos.x;
            cur.y = scorerPos.y;
            cur.scale = scorerPos.scale;
          } else if (roles?.assisterId === n.id && assistPos) {
            cur.x = assistPos.x;
            cur.y = assistPos.y;
            cur.scale = assistPos.scale;
          } else if (roles?.gkId === n.id && gkPos) {
            cur.x = gkPos.x;
            cur.y = gkPos.y;
            cur.scale = gkPos.scale;
          } else if (roles?.defenderId === n.id && defPos) {
            cur.x = defPos.x;
            cur.y = defPos.y;
            cur.scale = defPos.scale;
          } else if (!n.isGk) {
            const prof = n.isHome ? homeProf : awayProf;
            const target = computeTacticalTarget(n, phys, prof, n.isHome === replay.attackingIsHome, false);
            cur.x += (target.x - cur.x) * followA;
            cur.y += (target.y - cur.y) * followA;
            cur.scale += (1 - cur.scale) * followA;
          }
        }

        // Animate SVG pass/dribble/cross/shot trail lines
        replay.trails.forEach((seg, idx) => {
          const el = trailElsRef.current[idx];
          if (!el) return;
          const totalLen = el.getTotalLength ? el.getTotalLength() : 60;
          if (t < seg.tStart) {
            el.style.opacity = '0';
            el.style.strokeDashoffset = `${totalLen}`;
          } else {
            const p = Math.min(1, (t - seg.tStart) / Math.max(0.05, seg.tEnd - seg.tStart));
            const fadeOut = t > 0.9 ? Math.max(0.25, 1 - (t - 0.9) * 5) : 1;
            el.style.opacity = String(fadeOut);
            if (seg.kind === 'shot' || seg.kind === 'save' || seg.kind === 'post') {
              el.style.strokeDasharray = `${totalLen}`;
              el.style.strokeDashoffset = `${totalLen * (1 - p)}`;
            } else {
              el.style.strokeDasharray = seg.kind === 'cross' ? '1.8 1.2' : '1.4 1.0';
              el.style.strokeDashoffset = `${(1 - p) * 14}`;
              el.style.opacity = String(p * fadeOut * 0.92);
            }
          }
        });

        // Impact pulse ring + net glow
        const impactDelta = t - replay.impactT;
        if (impactDelta >= 0 && !impactNotifiedRef.current) {
          impactNotifiedRef.current = true;
          setImpactVisible(true);
        }
        if (impactRingElRef.current) {
          if (impactDelta >= 0 && impactDelta < 0.25) {
            const p = impactDelta / 0.25;
            impactRingElRef.current.setAttribute('cx', replay.impactPos.x.toFixed(2));
            impactRingElRef.current.setAttribute('cy', replay.impactPos.y.toFixed(2));
            impactRingElRef.current.setAttribute('r', (1.2 + p * 7.5).toFixed(2));
            impactRingElRef.current.style.opacity = String((1 - p) * 0.95);
          } else {
            impactRingElRef.current.style.opacity = '0';
          }
        }

        const isGoalOutcome =
          replay.outcome === 'goal' || replay.outcome === 'penalty' || replay.outcome === 'own_goal';
        const netActive = isGoalOutcome && impactDelta >= 0;
        if (netGlowRightRef.current) {
          netGlowRightRef.current.style.opacity =
            netActive && replay.targetRightGoal ? String(0.55 + Math.sin(impactDelta * 45) * 0.35) : '0';
        }
        if (netGlowLeftRef.current) {
          netGlowLeftRef.current.style.opacity =
            netActive && !replay.targetRightGoal ? String(0.55 + Math.sin(impactDelta * 45) * 0.35) : '0';
        }

        // End of replay → clean center-spot kickoff (goals) or local continuation (save/post/chance)
        if (rawT >= 1) {
          const concedingIsHome = !replay.attackingIsHome;
          if (isGoalOutcome) {
            cutFlashRef.current = 0.65;
            phys.ballX = 50;
            phys.ballY = 31;
            phys.ballZ = 0;
            phys.possessionHome = concedingIsHome;
            phys.carrierId = null;
            phys.receiverId = null;
            phys.prevCarrierId = null;
            phys.counterTimer = 0;
            phys.playState = 'kickoff';
            phys.stateTimer = 0;
            phys.stateDuration = 0.65;
            for (const n of nodes) {
              phys.nodes[n.id] = { x: n.baseX, y: n.baseY, scale: 1, pressing: false };
            }
          } else {
            const nearestDef = nodes
              .filter(n => n.isHome === concedingIsHome)
              .map(n => ({
                n,
                dist: Math.hypot((phys.nodes[n.id]?.x ?? n.baseX) - phys.ballX, (phys.nodes[n.id]?.y ?? n.baseY) - phys.ballY)
              }))
              .sort((a, b) => a.dist - b.dist)[0];
            phys.possessionHome = concedingIsHome;
            phys.carrierId = null;
            phys.receiverId = nearestDef?.n.id || null;
            phys.passFromX = phys.ballX;
            phys.passFromY = phys.ballY;
            phys.passIsLong = false;
            phys.playState = 'pass';
            phys.stateTimer = 0;
            phys.stateDuration = 0.35;
          }

          phys.lastReplayId = null;
          activeReplayRef.current = null;
          setActiveReplay(null);
          setImpactVisible(false);
          if (netGlowRightRef.current) netGlowRightRef.current.style.opacity = '0';
          if (netGlowLeftRef.current) netGlowLeftRef.current.style.opacity = '0';
          if (impactRingElRef.current) impactRingElRef.current.style.opacity = '0';
        }
      } else {
        // --- MODE B: TACTICALLY-DRIVEN OPEN PLAY (scaled by EXACT simSpeed!) ---
        if (impactRingElRef.current) impactRingElRef.current.style.opacity = '0';
        if (netGlowRightRef.current) netGlowRightRef.current.style.opacity = '0';
        if (netGlowLeftRef.current) netGlowLeftRef.current.style.opacity = '0';

        if (isHalftimeOrIdle) {
          phys.playState = 'kickoff';
          phys.stateTimer = 0;
          phys.stateDuration = 0.5;
          phys.carrierId = null;
          phys.receiverId = null;
          phys.counterTimer = 0;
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
        } else if (playing && !prefersReduced) {
          // Advance ALL match clocks by exact dt * speedMult (2x = 2.0x, 4x = 4.0x!)
          const simDt = dt * speedMult;
          phys.simClock += simDt;
          phys.stateTimer += simDt;
          if (phys.counterTimer > 0) {
            phys.counterTimer = Math.max(0, phys.counterTimer - simDt);
          }

          const defProfile = phys.possessionHome ? awayProf : homeProf;
          const atkProfile = phys.possessionHome ? homeProf : awayProf;

          // Identify active PRESSERS on the defending team based on `defProfile.pressCount` & `pressTriggerDist`
          const presserIds = new Set<string>();
          if (phys.playState !== 'kickoff') {
            const defendingOutfield = nodes
              .filter(n => n.isHome !== phys.possessionHome && !n.isGk)
              .map(n => {
                const cur = phys.nodes[n.id] || { x: n.baseX, y: n.baseY };
                return { id: n.id, dist: Math.hypot(cur.x - phys.ballX, cur.y - phys.ballY) };
              })
              .filter(d => d.dist <= defProfile.pressTriggerDist)
              .sort((a, b) => a.dist - b.dist);

            for (let i = 0; i < Math.min(defProfile.pressCount, defendingOutfield.length); i++) {
              presserIds.add(defendingOutfield[i].id);
            }
          }

          // Update every player's position using real tactical profiles + pressing sprint!
          let closestPresser: { node: StaticPlayerNode; dist: number } | null = null;
          for (const n of nodes) {
            const cur = phys.nodes[n.id];
            const myProfile = n.isHome ? homeProf : awayProf;
            const isAttacking = n.isHome === phys.possessionHome;

            if (n.isGk) {
              cur.pressing = false;
              const gkTrackY = 31 + Math.max(-3.6, Math.min(3.6, (phys.ballY - 31) * 0.16));
              // Sweeper-keeper steps higher on high line!
              const sweeperX = n.baseX + (n.isHome ? 1 : -1) * Math.max(0, myProfile.lineShift * 0.28);
              const gkA = alpha(4.5);
              cur.x += (sweeperX - cur.x) * gkA;
              cur.y += (gkTrackY - cur.y) * gkA;
              cur.scale += (1 - cur.scale) * gkA;
              continue;
            }

            const isCarrier = phys.playState === 'carry' && phys.carrierId === n.id;
            const isReceiver = phys.playState === 'pass' && phys.receiverId === n.id;
            const isPressing = !isAttacking && presserIds.has(n.id);
            cur.pressing = isPressing;

            let target = computeTacticalTarget(n, phys, myProfile, isAttacking, isCarrier);

            if (isPressing) {
              // Sprint aggressively right at the ball carrier / passing lane!
              const pressOffset = phys.possessionHome ? -1.4 : 1.4;
              target = {
                x: Math.max(7, Math.min(93, phys.ballX + pressOffset)),
                y: Math.max(5, Math.min(PITCH_H - 5, phys.ballY + ((n.idx % 2 === 0 ? 1 : -1) * 0.8)))
              };
            }

            const moveRate = isPressing ? 3.8 * defProfile.pressSpeedMult : isCarrier ? 3.2 * atkProfile.tempoMult : 3.0;
            const a = alpha(moveRate);
            cur.x += (target.x - cur.x) * a;
            cur.y += (target.y - cur.y) * a;
            const targetScale = isCarrier ? 1.12 : isPressing ? 1.07 : isReceiver ? 1.05 : 1.0;
            cur.scale += (targetScale - cur.scale) * alpha(8.0);

            if (isPressing) {
              const d = Math.hypot(cur.x - phys.ballX, cur.y - phys.ballY);
              if (!closestPresser || d < closestPresser.dist) {
                closestPresser = { node: n, dist: d };
              }
            }
          }

          // --- DRIVE BALL CONTINUOUSLY (carry -> pass / physically earned press turnover!) ---
          if (phys.playState === 'kickoff') {
            const kA = alpha(10.0);
            phys.ballX += (50 - phys.ballX) * kA;
            phys.ballY += (31 - phys.ballY) * kA;
            phys.ballZ = 0;
            if (phys.stateTimer >= phys.stateDuration) {
              const starter = nodes
                .filter(n => n.isHome === phys.possessionHome && !n.isGk)
                .map(n => ({
                  n,
                  dist: Math.hypot((phys.nodes[n.id]?.x ?? n.baseX) - 50, (phys.nodes[n.id]?.y ?? n.baseY) - 31)
                }))
                .sort((a, b) => a.dist - b.dist)[0];
              phys.carrierId = null;
              phys.receiverId = starter?.n.id || null;
              phys.passFromX = 50;
              phys.passFromY = 31;
              phys.passIsLong = false;
              phys.playState = 'pass';
              phys.stateTimer = 0;
              phys.stateDuration = 0.36;
            }
          } else if (phys.playState === 'carry') {
            const carrier = phys.carrierId ? nodes.find(n => n.id === phys.carrierId) : null;
            if (!carrier || !phys.nodes[carrier.id]) {
              pickNextPass(nodes, phys, atkProfile);
            } else {
              // Ball physically stays at carrier's foot while they dribble!
              const foot = getFootPos(carrier, phys.nodes[carrier.id]);
              phys.ballX = foot.x;
              phys.ballY = foot.y;
              phys.ballZ = 0;

              // Physically EARNED turnover: ONLY if a pressing defender reaches within close tackle range!
              const tackleDist = closestPresser ? closestPresser.dist : 999;
              const tackleProb = tackleDist < 4.5 ? 0.55 * defProfile.pressSpeedMult * simDt : 0;
              if (closestPresser && Math.random() < tackleProb) {
                const winner = closestPresser.node;
                phys.possessionHome = winner.isHome;
                phys.prevCarrierId = phys.carrierId;
                phys.carrierId = winner.id;
                phys.receiverId = null;
                phys.counterTimer = (winner.isHome ? homeProf : awayProf).counterWindowSec;
                phys.playState = 'carry';
                phys.stateTimer = 0;
                phys.stateDuration = Math.max(0.22, (winner.isHome ? homeProf : awayProf).carryDurationSec * 0.7);
              } else if (phys.stateTimer >= phys.stateDuration) {
                pickNextPass(nodes, phys, atkProfile);
              }
            }
          } else {
            // Live-tracked pass flight straight into the receiver's CURRENT foot position!
            const receiver = phys.receiverId ? nodes.find(n => n.id === phys.receiverId) : null;
            if (!receiver || !phys.nodes[receiver.id]) {
              phys.playState = 'carry';
              phys.stateTimer = 0;
              phys.stateDuration = atkProfile.carryDurationSec;
            } else {
              const target = getFootPos(receiver, phys.nodes[receiver.id]);
              const u = Math.min(1, phys.stateTimer / Math.max(0.14, phys.stateDuration));
              const easeU = 1 - Math.pow(1 - u, 1.85);
              phys.ballX = phys.passFromX + (target.x - phys.passFromX) * easeU;
              phys.ballY = phys.passFromY + (target.y - phys.passFromY) * easeU;
              phys.ballZ = phys.passIsLong ? Math.sin(u * Math.PI) * 0.5 : 0;

              if (u >= 1) {
                phys.carrierId = receiver.id;
                phys.receiverId = null;
                phys.ballX = target.x;
                phys.ballY = target.y;
                phys.ballZ = 0;
                phys.playState = 'carry';
                phys.stateTimer = 0;
                phys.stateDuration = atkProfile.carryDurationSec * (0.8 + Math.random() * 0.45);
              }
            }
          }
        }
      }

      // --- UPDATE SUBTLE BACK-LINE GUIDE SVG LINES (visually shows line height tactics!) ---
      const homeDefXs = nodes
        .filter(n => n.isHome && n.isDefender)
        .map(n => phys.nodes[n.id]?.x ?? n.baseX);
      if (homeLineRef.current && homeDefXs.length > 0) {
        const avgX = homeDefXs.reduce((a, b) => a + b, 0) / homeDefXs.length;
        homeLineRef.current.setAttribute('x1', avgX.toFixed(1));
        homeLineRef.current.setAttribute('x2', avgX.toFixed(1));
        homeLineRef.current.style.opacity = replay ? '0' : '0.28';
      }
      const awayDefXs = nodes
        .filter(n => !n.isHome && n.isDefender)
        .map(n => phys.nodes[n.id]?.x ?? n.baseX);
      if (awayLineRef.current && awayDefXs.length > 0) {
        const avgX = awayDefXs.reduce((a, b) => a + b, 0) / awayDefXs.length;
        awayLineRef.current.setAttribute('x1', avgX.toFixed(1));
        awayLineRef.current.setAttribute('x2', avgX.toFixed(1));
        awayLineRef.current.style.opacity = replay ? '0' : '0.28';
      }

      // --- WRITE GPU TRANSFORMS DIRECTLY TO DOM (0 React renders per frame!) ---
      for (const n of nodes) {
        const el = nodeElsRef.current[n.id];
        if (!el) continue;
        const cur = phys.nodes[n.id];
        el.style.transform = `translate3d(${cur.x.toFixed(2)}%, ${((cur.y / PITCH_H) * 100).toFixed(2)}%, 0)`;
        const badge = el.firstElementChild as HTMLElement | null;
        if (badge) {
          badge.style.transform = `translate(-50%, -50%) scale(${cur.scale.toFixed(3)})`;
          // Subtle press ring visually signals active pressing players!
          if (!replay && cur.pressing) {
            badge.style.boxShadow = '0 0 0 2.5px rgba(249, 115, 22, 0.85), 0 3px 8px rgba(0,0,0,0.45)';
          } else if (!replay) {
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

  const replayLabel = activeReplay
    ? tx(activeReplay.labelJa, activeReplay.labelEn, activeReplay.labelEs)
    : null;

  const isGoalReplay =
    activeReplay &&
    (activeReplay.outcome === 'goal' || activeReplay.outcome === 'penalty' || activeReplay.outcome === 'own_goal');

  const impactRingStroke = isGoalReplay
    ? '#34d399'
    : activeReplay?.outcome === 'woodwork'
      ? '#f59e0b'
      : '#38bdf8';

  return (
    <div
      className="rounded-2xl border overflow-hidden shadow-md transition-colors"
      style={{
        backgroundColor: 'var(--fm-surface)',
        borderColor: 'var(--fm-border)'
      }}
    >
      {/* Compact Broadcast Pitch Header + Live Tactical Shape Readout */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b text-[11px]"
        style={{ borderColor: 'var(--fm-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0 font-bold" style={{ color: 'var(--fm-text)' }}>
          <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: homeColor }} />
          <span className="truncate">{homeClub?.shortName || 'HOME'}</span>
          <span className="font-mono text-[10px]" style={{ color: 'var(--fm-text-muted)' }}>
            {homeTactics.formation}
          </span>
          <span style={{ color: 'var(--fm-text-muted)' }}>vs</span>
          <span className="font-mono text-[10px]" style={{ color: 'var(--fm-text-muted)' }}>
            {awayTactics.formation}
          </span>
          <span className="truncate">{awayClub?.shortName || 'AWAY'}</span>
          <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: awayColor }} />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {replayLabel && (
            <span
              className="px-2 py-0.5 rounded font-bold text-[10px] tracking-wide"
              style={{
                backgroundColor: isGoalReplay
                  ? 'rgba(16, 185, 129, 0.2)'
                  : activeReplay?.outcome === 'woodwork'
                    ? 'rgba(245, 158, 11, 0.22)'
                    : 'rgba(56, 189, 248, 0.2)',
                color: isGoalReplay
                  ? '#10b981'
                  : activeReplay?.outcome === 'woodwork'
                    ? '#f59e0b'
                    : '#0284c7'
              }}
            >
              {replayLabel}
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

      {/* Unboxed Live Tactical Behavior Indicator */}
      <div
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 px-3.5 py-1 border-b text-[10px]"
        style={{
          borderColor: 'var(--fm-border)',
          backgroundColor: 'var(--fm-surface-elevated)',
          color: 'var(--fm-text-secondary)'
        }}
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: homeColor }} />
          <span className="truncate">
            {homeProfile.lineLabelJa} · {homeProfile.pressLabelJa} · {homeProfile.tempoLabelJa}
          </span>
        </span>
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          <span className="truncate">
            {awayProfile.lineLabelJa} · {awayProfile.pressLabelJa} · {awayProfile.tempoLabelJa}
          </span>
          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: awayColor }} />
        </span>
      </div>

      {/* Horizontal Broadcast Pitch (silky 60fps direct-DOM transforms) */}
      <div className="relative w-full aspect-[100/56] sm:aspect-[100/46] max-h-[310px] pitch-pattern overflow-hidden select-none">
        {/* Crisp Pitch Markings + Defensive Line Guides + Replay Trails SVG */}
        <svg
          viewBox={`0 0 ${PITCH_W} ${PITCH_H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {/* Subtle live defensive line depth guides (shows high vs deep line immediately!) */}
          <line
            ref={homeLineRef}
            x1="20"
            y1="3"
            x2="20"
            y2="59"
            stroke={homeColor}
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
            stroke={awayColor}
            strokeWidth="0.45"
            strokeDasharray="1.8 1.5"
            style={{ opacity: 0.25 }}
          />

          {/* Outer touchline */}
          <rect x="3" y="3" width="94" height="56" fill="none" stroke="rgba(255,255,255,0.68)" strokeWidth="0.45" />
          {/* Halfway line & center circle */}
          <line x1="50" y1="3" x2="50" y2="59" stroke="rgba(255,255,255,0.62)" strokeWidth="0.4" />
          <circle cx="50" cy="31" r="8.5" fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="0.4" />
          <circle cx="50" cy="31" r="0.8" fill="rgba(255,255,255,0.85)" />
          {/* Left penalty box & 6-yard box */}
          <rect x="3" y="15" width="15" height="32" fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="0.4" />
          <rect x="3" y="23" width="5.2" height="16" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.35" />
          <circle cx="13" cy="31" r="0.65" fill="rgba(255,255,255,0.8)" />
          {/* Right penalty box & 6-yard box */}
          <rect x="82" y="15" width="15" height="32" fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="0.4" />
          <rect x="91.8" y="23" width="5.2" height="16" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.35" />
          <circle cx="87" cy="31" r="0.65" fill="rgba(255,255,255,0.8)" />
          {/* Goals */}
          <rect x="1.1" y="26.5" width="1.9" height="9" fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.88)" strokeWidth="0.38" />
          <rect x="97" y="26.5" width="1.9" height="9" fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.88)" strokeWidth="0.38" />

          {/* Goal Net Ripple Glow */}
          <rect ref={netGlowLeftRef} x="0.4" y="25.5" width="3.2" height="11" rx="0.6" fill="#10b981" style={{ opacity: 0 }} />
          <rect ref={netGlowRightRef} x="96.4" y="25.5" width="3.2" height="11" rx="0.6" fill="#10b981" style={{ opacity: 0 }} />

          {/* Broadcast Replay Pass / Dribble / Cross / Shot Trails */}
          {activeReplay?.trails.map((seg, idx) => {
            const stroke =
              seg.kind === 'shot'
                ? isGoalReplay
                  ? '#34d399'
                  : '#fbbf24'
                : seg.kind === 'save'
                  ? '#38bdf8'
                  : seg.kind === 'post'
                    ? '#f59e0b'
                    : seg.kind === 'cross'
                      ? '#fde047'
                      : seg.kind === 'dribble'
                        ? '#a7f3d0'
                        : '#ffffff';
            const width = seg.kind === 'shot' || seg.kind === 'save' || seg.kind === 'post' ? 0.95 : 0.65;
            return (
              <path
                key={`${activeReplay.id}_t_${idx}`}
                ref={el => {
                  trailElsRef.current[idx] = el;
                }}
                d={buildTrailPathD(seg)}
                fill="none"
                stroke={stroke}
                strokeWidth={width}
                strokeLinecap="round"
                style={{ opacity: 0 }}
              />
            );
          })}

          {/* Impact Pulse Ring */}
          <circle ref={impactRingElRef} cx="50" cy="31" r="1.5" fill="none" stroke={impactRingStroke} strokeWidth="0.9" style={{ opacity: 0 }} />
        </svg>

        {/* Crisp Broadcast Cut Flash when cutting to a highlight replay from a distant zone */}
        <div
          ref={cutOverlayRef}
          className="absolute inset-0 bg-slate-950/60 flex items-center justify-center pointer-events-none z-30"
          style={{ opacity: 0 }}
        >
          <span className="px-3 py-1 rounded bg-white text-slate-950 font-black text-xs tracking-widest">
            {activeReplay ? tx('リプレイ', 'REPLAY', 'REPETICIÓN') : tx('キックオフ', 'KICKOFF', 'SAQUE')}
          </span>
        </div>

        {/* Replay Goal Banner */}
        {activeReplay && impactVisible && isGoalReplay && (
          <div className="absolute inset-x-0 top-3 flex justify-center pointer-events-none z-20">
            <div className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs sm:text-sm tracking-wider shadow-lg">
              GOAL!! · {activeReplay.scorerName}
              {activeReplay.assisterName ? ` (${activeReplay.assisterName})` : ''}
            </div>
          </div>
        )}

        {/* Direct-DOM-animated player dots */}
        <div className="absolute inset-0 overflow-hidden">
          {staticNodes.map(n => {
            const isScorer = roleMapping?.scorerId === n.id;
            const isAssister = roleMapping?.assisterId === n.id;
            const isActiveActor = isScorer || isAssister;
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
                  zIndex: isScorer ? 16 : isAssister ? 14 : n.isGk ? 12 : 8
                }}
              >
                <div
                  title={n.label}
                  className="absolute top-0 left-0 pointer-events-auto w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center font-mono font-black text-[9px] sm:text-[10px] shadow-md border-2"
                  style={{
                    transform: 'translate(-50%, -50%) scale(1)',
                    backgroundColor: n.color,
                    color: n.ink,
                    borderColor: isScorer
                      ? '#fde047'
                      : isAssister
                        ? '#38bdf8'
                        : n.isGk
                          ? '#facc15'
                          : 'rgba(255,255,255,0.9)',
                    boxShadow: isScorer
                      ? '0 0 0 3px rgba(250, 204, 21, 0.55), 0 4px 10px rgba(0,0,0,0.45)'
                      : isAssister
                        ? '0 0 0 3px rgba(56, 189, 248, 0.5), 0 4px 10px rgba(0,0,0,0.4)'
                        : undefined
                  }}
                >
                  {n.shirt}
                  {isActiveActor && (
                    <span
                      className="absolute left-1/2 -translate-x-1/2 top-full mt-0.5 px-1.5 py-0.2 rounded bg-slate-950/90 text-white text-[9px] font-bold whitespace-nowrap pointer-events-none shadow"
                      style={{
                        border: isScorer ? '1px solid #fde047' : '1px solid #38bdf8'
                      }}
                    >
                      {n.label}
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {/* Direct-DOM-animated Ball with grounded shadow */}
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
                `${latestEvent.playerName || ''} ${eventTag}`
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
