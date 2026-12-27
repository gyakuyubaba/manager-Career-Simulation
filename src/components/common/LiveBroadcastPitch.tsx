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
  label: string;
  shirt: string;
  color: string;
  ink: string;
  isGk: boolean;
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

/**
 * Silky 60fps GPU-composited broadcast pitch with direct-DOM transform updates.
 * - ZERO React re-renders per frame (updates only `style.transform` & SVG trail offsets via refs).
 * - Continuous passing build-up during open play (no choppy 1-minute jumps).
 * - Multi-beat goal/PK/save/woodwork replays matching `event.goalDetail` & Japanese commentary (試合速報).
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

  const latestEvent =
    activeHighlightEvent ||
    (revealedEvents.length > 0 ? revealedEvents[revealedEvents.length - 1] : null);

  // Track active replay sequence (goal / penalty / save / woodwork / big_chance)
  const [activeReplay, setActiveReplay] = useState<ReplaySequence | null>(null);
  const [impactVisible, setImpactVisible] = useState(false);
  const lastTriggeredEventKeyRef = useRef<string>('');
  const replayStartTsRef = useRef<number>(0);
  const replayDurationRef = useRef<number>(3400);
  const activeReplayRef = useRef<ReplaySequence | null>(null);
  const impactNotifiedRef = useRef<boolean>(false);

  // Sync live refs so the 60fps rAF loop never restarts unnecessarily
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

        const baseX = isHome
          ? 5.2 + ((100 - rawY) / 100) * 44
          : 94.8 - ((100 - rawY) / 100) * 44;
        const baseY = isHome
          ? 5.5 + (rawX / 100) * (PITCH_H - 11)
          : 5.5 + ((100 - rawX) / 100) * (PITCH_H - 11);

        const shortName = formatPlayerShortName(p.name, language);
        const shirt = p.shirtNumber >= 1 && p.shirtNumber <= 99 ? String(p.shirtNumber) : '';
        list.push({
          id: `${isHome ? 'h' : 'a'}_${p.id}`,
          playerId: p.id,
          isHome,
          baseX,
          baseY,
          label: shortName,
          shirt,
          color: isHome ? homeColor : awayColor,
          ink: isHome ? homeInk : awayInk,
          isGk,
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

  // Map replay roles onto real player node IDs (fallback to position-matched players)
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

  // Trigger replay sequence whenever a new goal / penalty / save / woodwork / big_chance arrives
  useEffect(() => {
    const candidate = activeHighlightEvent || (revealedEvents.length > 0 ? revealedEvents[revealedEvents.length - 1] : null);
    if (!candidate) return;
    const key = `${candidate.minute}_${candidate.type}_${candidate.playerId || candidate.playerName || ''}_${candidate.clubId}`;
    if (key === lastTriggeredEventKeyRef.current) return;

    // Only trigger shot/save/woodwork if it just happened (within 1 min) OR it's an active highlight
    const isFresh = activeHighlightEvent !== null || Math.abs(minute - (candidate.minute || 0)) <= 1;
    if (!isFresh) return;

    const seq = buildReplaySequence(candidate, homeClub?.id);
    if (!seq) return;

    lastTriggeredEventKeyRef.current = key;
    const speedFactor = simSpeed >= 4 ? 0.52 : simSpeed >= 2 ? 0.74 : 1.0;
    const isGoalLike = seq.outcome === 'goal' || seq.outcome === 'penalty' || seq.outcome === 'own_goal';
    const dur = isGoalLike
      ? Math.max(1500, Math.round(seq.baseDurationMs * speedFactor))
      : Math.max(1200, Math.round(seq.baseDurationMs * Math.min(1, speedFactor + 0.12)));

    replayStartTsRef.current = performance.now();
    replayDurationRef.current = dur;
    activeReplayRef.current = seq;
    impactNotifiedRef.current = false;
    setImpactVisible(false);
    setActiveReplay(seq);
  }, [activeHighlightEvent, revealedEvents, minute, homeClub?.id, simSpeed]);

  // DOM refs for zero-re-render 60fps updates
  const nodeElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const ballElRef = useRef<HTMLDivElement | null>(null);
  const ballSpriteRef = useRef<HTMLSpanElement | null>(null);
  const ballShadowRef = useRef<HTMLSpanElement | null>(null);
  const trailElsRef = useRef<Array<SVGPathElement | null>>([]);
  const impactRingElRef = useRef<SVGCircleElement | null>(null);
  const netGlowLeftRef = useRef<SVGRectElement | null>(null);
  const netGlowRightRef = useRef<SVGRectElement | null>(null);

  // Persistent physics state across frames
  const physRef = useRef<{
    ballX: number;
    ballY: number;
    ballZ: number;
    nodes: Record<string, { x: number; y: number; scale: number }>;
    passTimer: number;
    passInterval: number;
    passStartX: number;
    passStartY: number;
    passEndX: number;
    passEndY: number;
    passIsLong: boolean;
    possessionHome: boolean;
    carrierId: string | null;
    simClock: number;
  }>({
    ballX: 50,
    ballY: 31,
    ballZ: 0,
    nodes: {},
    passTimer: 0,
    passInterval: 1.05,
    passStartX: 50,
    passStartY: 31,
    passEndX: 50,
    passEndY: 31,
    passIsLong: false,
    possessionHome: true,
    carrierId: null,
    simClock: 0
  });

  // Main silky 60fps GPU transform loop (never calls setState during open play!)
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTs = performance.now();

    const pickNextPass = (nodes: StaticPlayerNode[], phys: typeof physRef.current) => {
      // Occasional possession turnover (~18% chance)
      if (Math.random() < 0.18) {
        phys.possessionHome = !phys.possessionHome;
      }
      const candidates = nodes.filter(n => n.isHome === phys.possessionHome && !n.isGk && n.id !== phys.carrierId);
      if (candidates.length === 0) return;

      // Bias toward forward/lateral passes with organic randomness
      const scored = candidates.map(c => {
        const cur = phys.nodes[c.id] || { x: c.baseX, y: c.baseY };
        const dx = cur.x - phys.ballX;
        const dy = cur.y - phys.ballY;
        const dist = Math.hypot(dx, dy);
        const forward = phys.possessionHome ? dx : -dx;
        const score = (dist > 8 && dist < 34 ? 2.2 : 0.8) + (forward > 0 ? 1.0 : 0.2) + Math.random() * 2.5;
        return { c, cur, dist, score };
      });
      scored.sort((a, b) => b.score - a.score);
      const chosen = scored[Math.min(scored.length - 1, Math.floor(Math.random() * Math.min(3, scored.length)))];

      phys.carrierId = chosen.c.id;
      phys.passStartX = phys.ballX;
      phys.passStartY = phys.ballY;
      // Add slight leading target offset toward attacking goal
      const lead = phys.possessionHome ? 2.5 : -2.5;
      phys.passEndX = Math.max(9, Math.min(91, chosen.cur.x + lead));
      phys.passEndY = Math.max(6, Math.min(PITCH_H - 6, chosen.cur.y + (Math.random() - 0.5) * 3));
      phys.passIsLong = chosen.dist > 26;
      phys.passTimer = 0;
      const spd = Math.max(0.8, Math.min(3.0, simSpeedRef.current >= 4 ? 2.0 : simSpeedRef.current >= 2 ? 1.45 : 1.0));
      phys.passInterval = (chosen.dist > 26 ? 1.35 : 0.95) / spd;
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

      // Ensure every node has an initialized physics entry
      for (const n of nodes) {
        if (!phys.nodes[n.id]) {
          phys.nodes[n.id] = { x: n.baseX, y: n.baseY, scale: 1 };
        }
      }

      const isHalftimeOrIdle = phase === 'pre' || phase === 'halftime' || phase === 'et_halftime' || phase === 'finished';

      // --- MODE A: ACTIVE REPLAY CHOREOGRAPHY (matches 試合速報!) ---
      if (replay && !isHalftimeOrIdle) {
        const elapsed = now - replayStartTsRef.current;
        const rawT = Math.min(1, elapsed / Math.max(800, replayDurationRef.current));
        const t = prefersReduced ? (rawT > 0.5 ? 1 : 0.4) : rawT;

        const ballSample = sampleBallPath(replay, t);
        phys.ballX = ballSample.x;
        phys.ballY = ballSample.y;
        phys.ballZ = ballSample.z;

        const scorerPos = sampleActorPath(replay.scorerPath, t);
        const assistPos = sampleActorPath(replay.assisterPath, t);
        const gkPos = sampleActorPath(replay.gkPath, t);
        const defPos = sampleActorPath(replay.defenderPath, t);

        const shiftX = (phys.ballX - 50) * 0.28;
        const shiftY = (phys.ballY - 31) * 0.14;
        const followRate = Math.min(1, dt * 8.5);

        for (const n of nodes) {
          const cur = phys.nodes[n.id];
          let txPos = n.baseX;
          let tyPos = n.baseY;
          let tScale = 1;

          if (roles?.scorerId === n.id && scorerPos) {
            txPos = scorerPos.x;
            tyPos = scorerPos.y;
            tScale = scorerPos.scale;
          } else if (roles?.assisterId === n.id && assistPos) {
            txPos = assistPos.x;
            tyPos = assistPos.y;
            tScale = assistPos.scale;
          } else if (roles?.gkId === n.id && gkPos) {
            txPos = gkPos.x;
            tyPos = gkPos.y;
            tScale = gkPos.scale;
          } else if (roles?.defenderId === n.id && defPos) {
            txPos = defPos.x;
            tyPos = defPos.y;
            tScale = defPos.scale;
          } else if (!n.isGk) {
            txPos = Math.max(8, Math.min(92, n.baseX + shiftX + Math.sin(phys.simClock + n.idx) * 0.8));
            tyPos = Math.max(5, Math.min(PITCH_H - 5, n.baseY + shiftY + Math.cos(phys.simClock * 0.9 + n.idx) * 0.6));
          }

          cur.x += (txPos - cur.x) * (roles && (n.id === roles.scorerId || n.id === roles.assisterId || n.id === roles.gkId || n.id === roles.defenderId) ? Math.min(1, dt * 15) : followRate);
          cur.y += (tyPos - cur.y) * (roles && (n.id === roles.scorerId || n.id === roles.assisterId || n.id === roles.gkId || n.id === roles.defenderId) ? Math.min(1, dt * 15) : followRate);
          cur.scale += (tScale - cur.scale) * Math.min(1, dt * 14);
        }

        // Update SVG pass/dribble/cross/shot trail dashoffsets directly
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
              // Dashed pass/cross trails reveal progressively without erasing dash pattern
              el.style.strokeDasharray = seg.kind === 'cross' ? '1.8 1.2' : '1.4 1.0';
              el.style.strokeDashoffset = `${(1 - p) * 14}`;
              el.style.opacity = String(p * fadeOut * 0.92);
            }
          }
        });

        // Impact pulse ring + net glow right when ball hits net / GK / post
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

        const isGoalOutcome = replay.outcome === 'goal' || replay.outcome === 'penalty' || replay.outcome === 'own_goal';
        const netActive = isGoalOutcome && impactDelta >= 0;
        const rightNet = netGlowRightRef.current;
        const leftNet = netGlowLeftRef.current;
        if (rightNet) rightNet.style.opacity = netActive && replay.targetRightGoal ? String(0.55 + Math.sin(impactDelta * 45) * 0.35) : '0';
        if (leftNet) leftNet.style.opacity = netActive && !replay.targetRightGoal ? String(0.55 + Math.sin(impactDelta * 45) * 0.35) : '0';

        // Finish replay gracefully after full duration
        if (rawT >= 1) {
          activeReplayRef.current = null;
          setActiveReplay(null);
          setImpactVisible(false);
          if (rightNet) rightNet.style.opacity = '0';
          if (leftNet) leftNet.style.opacity = '0';
          if (impactRingElRef.current) impactRingElRef.current.style.opacity = '0';
        }
      } else {
        // --- MODE B: SILKY CONTINUOUS OPEN PLAY ---
        if (impactRingElRef.current) impactRingElRef.current.style.opacity = '0';
        if (netGlowRightRef.current) netGlowRightRef.current.style.opacity = '0';
        if (netGlowLeftRef.current) netGlowLeftRef.current.style.opacity = '0';

        if (isHalftimeOrIdle) {
          phys.ballX += (50 - phys.ballX) * Math.min(1, dt * 6);
          phys.ballY += (31 - phys.ballY) * Math.min(1, dt * 6);
          phys.ballZ += (0 - phys.ballZ) * Math.min(1, dt * 8);
          for (const n of nodes) {
            const cur = phys.nodes[n.id];
            cur.x += (n.baseX - cur.x) * Math.min(1, dt * 6);
            cur.y += (n.baseY - cur.y) * Math.min(1, dt * 6);
            cur.scale += (1 - cur.scale) * Math.min(1, dt * 8);
          }
        } else if (playing && !prefersReduced) {
          const speedMult = simSpeedRef.current >= 4 ? 1.85 : simSpeedRef.current >= 2 ? 1.35 : 1.0;
          phys.simClock += dt * speedMult;
          phys.passTimer += dt;

          if (!phys.carrierId || phys.passTimer >= phys.passInterval) {
            pickNextPass(nodes, phys);
          }

          const u = Math.min(1, phys.passTimer / Math.max(0.25, phys.passInterval));
          // Smooth ease-out pass trajectory
          const easeU = 1 - Math.pow(1 - u, 2.2);
          phys.ballX = phys.passStartX + (phys.passEndX - phys.passStartX) * easeU;
          phys.ballY = phys.passStartY + (phys.passEndY - phys.passStartY) * easeU;
          phys.ballZ = phys.passIsLong ? Math.sin(u * Math.PI) * 0.65 : Math.sin(u * Math.PI) * 0.14;

          const shiftX = (phys.ballX - 50) * 0.28 + Math.sin(phys.simClock * 0.45) * 2.2;
          const shiftY = (phys.ballY - 31) * 0.16;
          const damp = Math.min(1, dt * 4.5);

          for (const n of nodes) {
            const cur = phys.nodes[n.id];
            if (n.isGk) {
              const gkTrackY = 31 + Math.max(-3.5, Math.min(3.5, (phys.ballY - 31) * 0.16));
              cur.x += (n.baseX - cur.x) * damp;
              cur.y += (gkTrackY - cur.y) * damp;
              cur.scale += (1 - cur.scale) * damp;
            } else {
              const swayX = Math.sin(phys.simClock * 1.15 + n.idx * 1.7 + (n.isHome ? 0 : 2.1)) * 2.1;
              const swayY = Math.cos(phys.simClock * 0.95 + n.idx * 1.35) * 1.9;
              const isCarrier = phys.carrierId === n.id;
              const txPos = Math.max(8, Math.min(92, (isCarrier ? phys.passEndX : n.baseX + shiftX + swayX)));
              const tyPos = Math.max(5, Math.min(PITCH_H - 5, (isCarrier ? phys.passEndY : n.baseY + shiftY + swayY)));
              cur.x += (txPos - cur.x) * damp;
              cur.y += (tyPos - cur.y) * damp;
              cur.scale += ((isCarrier ? 1.09 : 1.0) - cur.scale) * Math.min(1, dt * 7);
            }
          }
        }
      }

      // --- WRITE GPU TRANSFORMS DIRECTLY TO DOM (0 React renders!) ---
      for (const n of nodes) {
        const el = nodeElsRef.current[n.id];
        if (!el) continue;
        const cur = phys.nodes[n.id];
        el.style.transform = `translate3d(${cur.x.toFixed(2)}%, ${((cur.y / PITCH_H) * 100).toFixed(2)}%, 0)`;
        const badge = el.firstElementChild as HTMLElement | null;
        if (badge) {
          badge.style.transform = `translate(-50%, -50%) scale(${cur.scale.toFixed(3)})`;
        }
      }

      if (ballElRef.current) {
        ballElRef.current.style.transform = `translate3d(${phys.ballX.toFixed(2)}%, ${((phys.ballY / PITCH_H) * 100).toFixed(2)}%, 0)`;
      }
      if (ballSpriteRef.current) {
        const liftPx = phys.ballZ * 11;
        const ballScale = 1 + phys.ballZ * 0.45;
        ballSpriteRef.current.style.transform = `translateY(${(-liftPx).toFixed(1)}px) scale(${ballScale.toFixed(2)})`;
      }
      if (ballShadowRef.current) {
        const shadowScale = 1 + phys.ballZ * 0.35;
        const shadowOpacity = Math.max(0.16, 0.42 - phys.ballZ * 0.2);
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

  const impactRingStroke =
    isGoalReplay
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
      {/* Compact Broadcast Pitch Header */}
      <div
        className="flex items-center justify-between gap-3 px-3.5 py-2 border-b text-[11px]"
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
            {matchPhase === 'finished'
              ? tx('試合終了', 'Full Time', 'Final')
              : matchPhase === 'halftime'
                ? tx('ハーフタイム', 'Half Time', 'Descanso')
                : `${minute}' ${tx('ライブピッチ', 'Live Pitch', 'Campo en vivo')}`}
          </span>
        </div>
      </div>

      {/* Horizontal Broadcast Pitch (silky 60fps direct-DOM transforms) */}
      <div className="relative w-full aspect-[100/56] sm:aspect-[100/46] max-h-[310px] pitch-pattern overflow-hidden select-none">
        {/* Pitch Markings + Live Goal Replay Trails SVG */}
        <svg
          viewBox={`0 0 ${PITCH_W} ${PITCH_H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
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

          {/* Goal Net Ripple Glow (toggled directly in rAF) */}
          <rect
            ref={netGlowLeftRef}
            x="0.4"
            y="25.5"
            width="3.2"
            height="11"
            rx="0.6"
            fill="#10b981"
            style={{ opacity: 0 }}
          />
          <rect
            ref={netGlowRightRef}
            x="96.4"
            y="25.5"
            width="3.2"
            height="11"
            rx="0.6"
            fill="#10b981"
            style={{ opacity: 0 }}
          />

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

          {/* Impact Pulse Ring (Goal / Save / Woodwork) */}
          <circle
            ref={impactRingElRef}
            cx="50"
            cy="31"
            r="1.5"
            fill="none"
            stroke={impactRingStroke}
            strokeWidth="0.9"
            style={{ opacity: 0 }}
          />
        </svg>

        {/* Subtle Replay Action Stamp inside pitch */}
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

          {/* Direct-DOM-animated Ball with height shadow */}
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
