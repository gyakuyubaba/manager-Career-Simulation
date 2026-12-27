import React from 'react';
import { Player } from '../../types/game';
import { useI18n } from '../../i18n/LanguageContext';

interface ChartPoint {
  label: string;
  value: number;
  subLabel?: string;
}

function buildLineSeriesSvg(
  points: ChartPoint[],
  opts: {
    width?: number;
    height?: number;
    stroke: string;
    fill: string;
    formatValue: (v: number) => string;
  }
) {
  const width = opts.width ?? 380;
  const height = opts.height ?? 138;
  const padL = 42;
  const padR = 16;
  const padT = 22;
  const padB = 24;

  const vals = points.map(p => p.value);
  const minRaw = Math.min(...vals);
  const maxRaw = Math.max(...vals);
  const padSpan = maxRaw === minRaw ? Math.max(1, Math.abs(maxRaw) * 0.12) : (maxRaw - minRaw) * 0.18;
  const minVal = Math.max(0, minRaw - padSpan);
  const maxVal = maxRaw + padSpan;
  const span = Math.max(0.001, maxVal - minVal);

  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const toX = (idx: number) =>
    points.length <= 1 ? padL + innerW / 2 : padL + (idx / (points.length - 1)) * innerW;
  const toY = (v: number) => padT + innerH - ((v - minVal) / span) * innerH;

  const lineCoords = points.map((pt, i) => `${toX(i).toFixed(1)},${toY(pt.value).toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 1
      ? `M ${toX(0).toFixed(1)},${(padT + innerH).toFixed(1)} L ${points
          .map((pt, i) => `${toX(i).toFixed(1)},${toY(pt.value).toFixed(1)}`)
          .join(' L ')} L ${toX(points.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} Z`
      : '';

  const gridLevels = [0, 0.5, 1];
  const labelIndexes =
    points.length <= 4
      ? points.map((_, i) => i)
      : [0, Math.floor((points.length - 1) / 2), points.length - 1];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none" role="img">
      {gridLevels.map(lvl => {
        const val = minVal + lvl * span;
        const y = toY(val);
        return (
          <g key={lvl}>
            <line
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke="var(--fm-chart-grid)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <text
              x={padL - 6}
              y={y + 3}
              textAnchor="end"
              fill="var(--fm-chart-muted)"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
            >
              {opts.formatValue(val)}
            </text>
          </g>
        );
      })}
      {areaPath && <path d={areaPath} fill={opts.fill} />}
      {points.length > 1 && (
        <polyline
          fill="none"
          stroke={opts.stroke}
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={lineCoords}
        />
      )}
      {points.map((pt, idx) => {
        const cx = toX(idx);
        const cy = toY(pt.value);
        const showDotLabel = idx === 0 || idx === points.length - 1 || points.length <= 4;
        return (
          <g key={`${pt.label}_${idx}`}>
            <circle
              cx={cx}
              cy={cy}
              r={idx === points.length - 1 ? 4.5 : 3.2}
              fill={opts.stroke}
              stroke="var(--fm-chart-dot-stroke)"
              strokeWidth="1.5"
            />
            {showDotLabel && (
              <text
                x={cx}
                y={Math.max(12, cy - 8)}
                textAnchor="middle"
                fill="var(--fm-chart-value)"
                fontSize="9.5"
                fontWeight="800"
                fontFamily="JetBrains Mono, monospace"
              >
                {opts.formatValue(pt.value)}
              </text>
            )}
            {labelIndexes.includes(idx) && (
              <text
                x={cx}
                y={height - 6}
                textAnchor={idx === 0 ? 'start' : idx === points.length - 1 ? 'end' : 'middle'}
                fill="var(--fm-chart-label)"
                fontSize="8.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {pt.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export const PlayerOvrTrendChart: React.FC<{ player: Player }> = ({ player }) => {
  const { tx } = useI18n();
  const points: ChartPoint[] = [];

  const initOvr = player.initialOvr ?? player.seasonStartOvr ?? player.ovr;
  const currentOvr = Math.round((player.exactOvr ?? player.ovr) * 10) / 10;

  points.push({ label: tx('開始', 'Start', 'Inicio'), value: initOvr });

  const ghList = Array.isArray(player.growthHistory)
    ? [...player.growthHistory].sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    : [];

  for (const gh of ghList.slice(-8)) {
    const shortDate = (gh.date || '').slice(2, 7).replace('-', '/');
    points.push({ label: shortDate || '•', value: gh.toOvr });
  }

  if (
    typeof player.seasonStartOvr === 'number' &&
    points.length === 1 &&
    player.seasonStartOvr !== initOvr
  ) {
    points.push({ label: tx('期首', 'Open', 'Aper.'), value: player.seasonStartOvr });
  }

  const lastPt = points[points.length - 1];
  if (!lastPt || Math.abs(lastPt.value - currentOvr) >= 0.05 || points.length === 1) {
    points.push({ label: tx('現在', 'Now', 'Actual'), value: currentOvr });
  }

  const delta = Math.round((currentOvr - initOvr) * 10) / 10;

  return (
    <div className="rounded-xl bg-[#121926] border border-white/[0.07] p-2.5 space-y-1">
      <div className="flex items-center justify-between text-[11px] font-mono">
        <span className="text-slate-400 font-sans font-semibold">
          {tx('OVR 成長推移グラフ', 'OVR Growth Trend', 'Evolución de Media (OVR)')}
        </span>
        <span
          className={`font-bold tabular-nums ${
            delta > 0 ? 'text-emerald-400' : delta < 0 ? 'text-rose-400' : 'text-slate-300'
          }`}
        >
          {Math.round(initOvr)} → {Math.round(currentOvr)} ({delta > 0 ? `+${delta}` : delta})
        </span>
      </div>
      {buildLineSeriesSvg(points, {
        stroke: delta >= 0 ? '#38bdf8' : '#f43f5e',
        fill: delta >= 0 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(244, 63, 94, 0.14)',
        formatValue: v => `${Math.round(v)}`
      })}
    </div>
  );
};

export const PlayerMarketValueChart: React.FC<{ player: Player }> = ({ player }) => {
  const { tx } = useI18n();
  const rawList = Array.isArray(player.marketValueHistory)
    ? [...player.marketValueHistory].sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    : [];

  const points: ChartPoint[] = rawList.slice(-10).map(e => ({
    label: (e.date || '').slice(2, 7).replace('-', '/') || '•',
    value: (e.value || 0) / 1_000_000
  }));

  const currentM = (player.marketValue || 0) / 1_000_000;
  if (points.length === 0) {
    points.push({ label: tx('開始', 'Start', 'Inicio'), value: currentM });
    points.push({ label: tx('現在', 'Now', 'Actual'), value: currentM });
  } else {
    const last = points[points.length - 1];
    if (Math.abs(last.value - currentM) >= 0.05) {
      points.push({ label: tx('現在', 'Now', 'Actual'), value: currentM });
    }
  }

  const firstVal = points[0].value;
  const pct = firstVal > 0 ? Math.round(((currentM - firstVal) / firstVal) * 100) : 0;

  return (
    <div className="rounded-xl bg-[#121926] border border-white/[0.07] p-2.5 space-y-1">
      <div className="flex items-center justify-between text-[11px] font-mono">
        <span className="text-slate-400 font-sans font-semibold">
          {tx('市場価値推移グラフ', 'Market Value Trend', 'Evolución del Valor')}
        </span>
        <span
          className={`font-bold tabular-nums ${
            pct > 0 ? 'text-emerald-400' : pct < 0 ? 'text-rose-400' : 'text-slate-300'
          }`}
        >
          €{firstVal.toFixed(1)}M → €{currentM.toFixed(1)}M ({pct > 0 ? `+${pct}%` : `${pct}%`})
        </span>
      </div>
      {buildLineSeriesSvg(points, {
        stroke: pct >= 0 ? '#10b981' : '#f43f5e',
        fill: pct >= 0 ? 'rgba(16, 185, 129, 0.14)' : 'rgba(244, 63, 94, 0.14)',
        formatValue: v => `€${v.toFixed(v >= 10 ? 0 : 1)}M`
      })}
    </div>
  );
};
