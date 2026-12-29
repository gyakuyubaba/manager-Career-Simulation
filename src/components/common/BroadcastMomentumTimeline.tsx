import React, { useMemo } from 'react';
import { Club, MatchEvent } from '../../types/game';
import { resolveMatchKitColors } from './kitClashHelper';
import { getLocalizedPlayerName } from '../../i18n/playerNameLocalizer';

interface BroadcastMomentumTimelineProps {
  homeClub: Club | undefined;
  awayClub: Club | undefined;
  minute: number;
  maxMinute?: number;
  revealedEvents: MatchEvent[];
  homeGoalsCount: number;
  awayGoalsCount: number;
  language: 'ja' | 'en' | 'es';
  onJumpToEvents?: () => void;
}

const BUCKET_COUNT = 30;

export const BroadcastMomentumTimeline: React.FC<BroadcastMomentumTimelineProps> = ({
  homeClub,
  awayClub,
  minute,
  maxMinute = 90,
  revealedEvents,
  homeGoalsCount,
  awayGoalsCount,
  language,
  onJumpToEvents
}) => {
  const tx = (ja: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : ja;

  const effectiveMax = Math.max(90, maxMinute, minute > 90 ? 120 : 90);
  const kits = useMemo(
    () => resolveMatchKitColors(homeClub, awayClub),
    [homeClub?.primaryColor, homeClub?.secondaryColor, awayClub?.primaryColor, awayClub?.secondaryColor]
  );
  const homeColor = kits.homeColor;
  const awayColor = kits.awayColor;

  const { buckets, homePct, awayPct, momentumLabel, timelineMarkers } = useMemo(() => {
    const bucketSize = effectiveMax / BUCKET_COUNT;
    const raw = new Array<number>(BUCKET_COUNT).fill(0);

    revealedEvents.forEach(ev => {
      const m = Math.max(0, Math.min(effectiveMax - 0.01, ev.minute || 0));
      const idx = Math.floor(m / bucketSize);
      const isH = ev.clubId === homeClub?.id;
      const weight =
        ev.type === 'goal' || ev.type === 'penalty'
          ? 28
          : ev.type === 'big_chance' || ev.type === 'woodwork'
            ? 14
            : ev.type === 'save'
              ? -8
              : ev.type === 'red_card'
                ? -22
                : ev.type === 'yellow_card'
                  ? -4
                  : 0;
      if (weight === 0) return;
      const signed = isH ? weight : -weight;
      raw[idx] += signed;
      if (idx + 1 < BUCKET_COUNT) raw[idx + 1] += signed * 0.45;
      if (idx - 1 >= 0) raw[idx - 1] += signed * 0.25;
    });

    // Add gentle baseline ebb-and-flow only for elapsed buckets so quiet stretches remain visually legible
    const elapsedIdx = Math.min(BUCKET_COUNT, Math.ceil((minute / effectiveMax) * BUCKET_COUNT));
    const clamped = raw.map((val, idx) => {
      if (idx >= elapsedIdx && minute < effectiveMax) return 0;
      const ambient = Math.sin(idx * 0.85) * 4 + (homeGoalsCount - awayGoalsCount) * 1.5;
      return Math.max(-36, Math.min(36, val + ambient));
    });

    // Recent 15m summary percentage
    const recentEvs = revealedEvents.filter(ev => ev.minute >= Math.max(0, minute - 15));
    let homeM = 50 + (homeGoalsCount - awayGoalsCount) * 4;
    recentEvs.forEach(ev => {
      const isH = ev.clubId === homeClub?.id;
      const w =
        ev.type === 'goal' || ev.type === 'penalty'
          ? 14
          : ev.type === 'big_chance' || ev.type === 'woodwork'
            ? 6
            : ev.type === 'save'
              ? -3
              : ev.type === 'red_card'
                ? -12
                : ev.type === 'yellow_card'
                  ? -2
                  : 0;
      homeM += isH ? w : -w;
    });
    const hPct = Math.max(15, Math.min(85, Math.round(homeM)));
    const aPct = 100 - hPct;
    const label =
      hPct >= 60
        ? `${homeClub?.shortName || 'HOME'} ${tx('攻勢', 'on top', 'domina')}`
        : aPct >= 60
          ? `${awayClub?.shortName || 'AWAY'} ${tx('攻勢', 'on top', 'domina')}`
          : tx('拮抗', 'Balanced', 'Equilibrado');

    // Timeline pins for goals, penalties, subs, yellow & red cards
    const markers = revealedEvents
      .filter(
        ev =>
          ev.type === 'goal' ||
          ev.type === 'penalty' ||
          ev.type === 'sub' ||
          ev.type === 'yellow_card' ||
          ev.type === 'red_card'
      )
      .slice(-24)
      .map((ev, i) => {
        const isH = ev.clubId === homeClub?.id;
        const pct = Math.max(1.5, Math.min(98.5, ((ev.minute || 0) / effectiveMax) * 100));
        const symbol =
          ev.type === 'goal'
            ? '⚽'
            : ev.type === 'penalty'
              ? 'PK'
              : ev.type === 'red_card'
                ? '🟥'
                : ev.type === 'yellow_card'
                  ? '🟨'
                  : '🔄';
        const clubName = isH ? homeClub?.shortName || 'HOME' : awayClub?.shortName || 'AWAY';
        const localizedPlayer = ev.playerName ? getLocalizedPlayerName(ev.playerName, language) : '';
        const title = `${ev.minute}' ${symbol} ${localizedPlayer} (${clubName})`;
        return { key: `${ev.minute}_${ev.type}_${i}`, pct, isH, symbol, type: ev.type, title };
      });

    return { buckets: clamped, homePct: hPct, awayPct: aPct, momentumLabel: label, timelineMarkers: markers };
  }, [revealedEvents, minute, effectiveMax, homeClub?.id, homeClub?.shortName, awayClub?.shortName, homeGoalsCount, awayGoalsCount, language]);

  const playheadPct = Math.max(0, Math.min(100, (minute / effectiveMax) * 100));

  return (
    <div
      className="border-b px-3 sm:px-6 py-2 transition-colors"
      style={{
        backgroundColor: 'var(--fm-surface)',
        borderColor: 'var(--fm-border)',
        color: 'var(--fm-text)'
      }}
    >
      <div className="max-w-6xl mx-auto space-y-1.5">
        {/* Top unboxed metadata row */}
        <div className="flex items-center justify-between gap-3 text-[11px] font-mono tabular-nums">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2 h-2 rounded-sm shrink-0"
              style={{ backgroundColor: homeColor }}
              aria-hidden="true"
            />
            <span className="font-bold truncate" style={{ color: 'var(--fm-text)' }}>
              {homeClub?.shortName || 'HOME'}
            </span>
            <span className="font-black" style={{ color: 'var(--fm-text)' }}>
              {homePct}%
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] min-w-0">
            <span style={{ color: 'var(--fm-text-secondary)' }}>
              {tx('モメンタム', 'Momentum', 'Impulso')}
            </span>
            <span style={{ color: 'var(--fm-text-muted)' }} aria-hidden="true">·</span>
            <span className="font-bold truncate" style={{ color: 'var(--fm-text)' }}>
              {momentumLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <span className="font-black" style={{ color: 'var(--fm-text)' }}>
              {awayPct}%
            </span>
            <span className="font-bold truncate" style={{ color: 'var(--fm-text)' }}>
              {awayClub?.shortName || 'AWAY'}
            </span>
            <span
              className="w-2 h-2 rounded-sm shrink-0"
              style={{ backgroundColor: awayColor }}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* SVG Wave Momentum Graph (0' -> 90'/120') */}
        <div className="relative h-9 w-full">
          <svg
            viewBox={`0 0 ${BUCKET_COUNT * 10} 40`}
            preserveAspectRatio="none"
            className="w-full h-full block"
            role="img"
            aria-label={tx('試合モメンタム推移グラフ', 'Match momentum chart', 'Gráfico de impulso del partido')}
          >
            {/* Center axis */}
            <line
              x1="0"
              y1="20"
              x2={BUCKET_COUNT * 10}
              y2="20"
              stroke="var(--fm-border)"
              strokeWidth="1"
            />
            {/* HT line */}
            <line
              x1={(45 / effectiveMax) * BUCKET_COUNT * 10}
              y1="2"
              x2={(45 / effectiveMax) * BUCKET_COUNT * 10}
              y2="38"
              stroke="var(--fm-text-muted)"
              strokeOpacity="0.35"
              strokeDasharray="2 2"
              strokeWidth="0.8"
            />
            {/* Bars: Home up, Away down */}
            {buckets.map((val, idx) => {
              if (Math.abs(val) < 0.5) return null;
              const h = Math.max(2, (Math.abs(val) / 36) * 18);
              const isHome = val >= 0;
              return (
                <rect
                  key={idx}
                  x={idx * 10 + 1}
                  y={isHome ? 20 - h : 20}
                  width="8"
                  height={h}
                  rx="1.2"
                  fill={isHome ? homeColor : awayColor}
                  fillOpacity={isHome ? 0.88 : 0.82}
                />
              );
            })}
            {/* Current minute playhead */}
            <line
              x1={(playheadPct / 100) * BUCKET_COUNT * 10}
              y1="0"
              x2={(playheadPct / 100) * BUCKET_COUNT * 10}
              y2="40"
              stroke="var(--fm-text)"
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />
          </svg>
        </div>

        {/* Event Timeline Axis (Goals / PK / Subs / Cards) */}
        <div className="relative h-5 w-full flex items-center">
          <div
            className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px"
            style={{ backgroundColor: 'var(--fm-border)' }}
          />
          <span
            className="absolute left-0 text-[9px] font-mono tabular-nums"
            style={{ color: 'var(--fm-text-muted)', top: '12px' }}
          >
            0&apos;
          </span>
          <span
            className="absolute -translate-x-1/2 text-[9px] font-mono tabular-nums"
            style={{ color: 'var(--fm-text-muted)', left: `${(45 / effectiveMax) * 100}%`, top: '12px' }}
          >
            45&apos;
          </span>
          <span
            className="absolute right-0 text-[9px] font-mono tabular-nums"
            style={{ color: 'var(--fm-text-muted)', top: '12px' }}
          >
            {effectiveMax}&apos;
          </span>

          {timelineMarkers.map(m => (
            <button
              key={m.key}
              type="button"
              onClick={onJumpToEvents}
              title={m.title}
              aria-label={m.title}
              className="absolute -translate-x-1/2 -translate-y-1/2 top-1/2 flex items-center justify-center leading-none transition-transform hover:scale-125 cursor-pointer"
              style={{
                left: `${m.pct}%`,
                fontSize: m.type === 'goal' || m.type === 'red_card' ? '12px' : '10px',
                fontWeight: 800,
                color: m.type === 'penalty' ? 'var(--fm-text)' : undefined,
                backgroundColor: m.type === 'penalty' ? 'var(--fm-surface-elevated)' : 'transparent',
                border: m.type === 'penalty' ? '1px solid var(--fm-border)' : 'none',
                borderRadius: '4px',
                padding: m.type === 'penalty' ? '0 3px' : '0'
              }}
            >
              {m.symbol}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
