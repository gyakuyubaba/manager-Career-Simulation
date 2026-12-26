import React, { useId } from 'react';
import { GameWorldState, ManagerTacticalSliders, Player, Position, TeamTactics } from '../../types/game';
import type { Language } from '../../i18n/translations';

export type TrainingFocus = GameWorldState['trainingFocus'];

export type PositionGroup = 'GK' | 'DF' | 'MF' | 'FW';

export function getPositionGroup(pos?: string): PositionGroup {
  if (!pos) return 'MF';
  if (pos === 'GK') return 'GK';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'DF';
  if (['LW', 'RW', 'CF', 'ST'].includes(pos)) return 'FW';
  return 'MF';
}

export function getContrastInkColor(hex?: string): '#0f172a' | '#ffffff' {
  if (!hex || typeof hex !== 'string') return '#ffffff';
  const cleaned = hex.trim().replace('#', '');
  let fullHex = cleaned;
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    fullHex = cleaned.split('').map(c => c + c).join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(fullHex)) return '#ffffff';
  const rRaw = parseInt(fullHex.slice(0, 2), 16) / 255;
  const gRaw = parseInt(fullHex.slice(2, 4), 16) / 255;
  const bRaw = parseInt(fullHex.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const lum = 0.2126 * toLinear(rRaw) + 0.7152 * toLinear(gRaw) + 0.0722 * toLinear(bRaw);
  return lum > 0.52 ? '#0f172a' : '#ffffff';
}

export function getPosGroupAccent(group: PositionGroup): {
  stroke: string;
  fill: string;
  text: string;
  bgSoft: string;
  borderSoft: string;
} {
  switch (group) {
    case 'GK':
      return {
        stroke: '#f59e0b',
        fill: '#d97706',
        text: 'text-amber-400',
        bgSoft: 'bg-amber-500/15',
        borderSoft: 'border-amber-500/35'
      };
    case 'DF':
      return {
        stroke: '#38bdf8',
        fill: '#0284c7',
        text: 'text-sky-400',
        bgSoft: 'bg-sky-500/15',
        borderSoft: 'border-sky-500/35'
      };
    case 'MF':
      return {
        stroke: '#10b981',
        fill: '#059669',
        text: 'text-emerald-400',
        bgSoft: 'bg-emerald-500/15',
        borderSoft: 'border-blue-500/35'
      };
    case 'FW':
      return {
        stroke: '#fb7185',
        fill: '#e11d48',
        text: 'text-rose-400',
        bgSoft: 'bg-rose-500/15',
        borderSoft: 'border-rose-500/35'
      };
  }
}

export const PositionPictogram: React.FC<{
  position?: Position | string;
  className?: string;
}> = ({ position, className = 'w-4 h-4' }) => {
  const group = getPositionGroup(position);
  const accent = getPosGroupAccent(group);

  if (group === 'GK') {
    // Goalpost + glove silhouette
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M4 19V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12" stroke={accent.stroke} strokeWidth="2" strokeLinecap="round" />
        <path d="M8 14.5c0-1.5 1-2.5 2-2.5s1.2.6 2 .6 1-.6 2-.6 2 1 2 2.5v2.5H8v-2.5z" fill={accent.stroke} fillOpacity="0.3" stroke={accent.stroke} strokeWidth="1.6" />
      </svg>
    );
  }
  if (group === 'DF') {
    // Defensive shield
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 3L4.5 6.2v5.4c0 4.6 3.2 8.4 7.5 9.4 4.3-1 7.5-4.8 7.5-9.4V6.2L12 3z"
          fill={accent.stroke}
          fillOpacity="0.22"
          stroke={accent.stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M12 7v10M8.5 11.5h7" stroke={accent.stroke} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (group === 'MF') {
    // Playmaker passing compass / connected nodes
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="7.5" stroke={accent.stroke} strokeWidth="1.6" strokeDasharray="3 2" />
        <circle cx="12" cy="12" r="2.5" fill={accent.stroke} />
        <circle cx="12" cy="4.5" r="1.5" fill={accent.stroke} />
        <circle cx="18.5" cy="15.5" r="1.5" fill={accent.stroke} />
        <circle cx="5.5" cy="15.5" r="1.5" fill={accent.stroke} />
      </svg>
    );
  }
  // FW: Forward strike arrow & target
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="7" stroke={accent.stroke} strokeWidth="1.6" strokeOpacity="0.5" />
      <path d="M12 18V5M12 5l-4 4M12 5l4 4" stroke={accent.stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

interface AbstractPlayerAvatarProps {
  position?: Position | string;
  shirtNumber?: number | string;
  primaryColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'pitch';
  showPositionBadge?: boolean;
  isSelected?: boolean;
  isUnavailable?: boolean;
  className?: string;
}

/**
 * Strictly non-identifying abstract player silhouette + numbered jersey SVG token.
 * Never renders realistic faces or likenesses.
 */
export const AbstractPlayerAvatar: React.FC<AbstractPlayerAvatarProps> = ({
  position = 'CM',
  shirtNumber,
  primaryColor,
  size = 'md',
  showPositionBadge = true,
  isSelected = false,
  isUnavailable = false,
  className = ''
}) => {
  const group = getPositionGroup(position);
  const accent = getPosGroupAccent(group);
  const kitColor = isUnavailable ? '#7f1d1d' : primaryColor || (group === 'GK' ? '#b45309' : '#065f46');
  const strokeColor = isSelected ? '#facc15' : isUnavailable ? '#ef4444' : accent.stroke;
  const inkColor = getContrastInkColor(kitColor);
  const isLightKit = inkColor === '#0f172a';
  const jerseyStroke = isLightKit ? '#64748b' : '#e2e8f0';
  const textHaloStroke = isLightKit ? 'rgba(255,255,255,0.5)' : 'rgba(15,23,42,0.65)';

  const sizeClasses: Record<NonNullable<AbstractPlayerAvatarProps['size']>, string> = {
    xs: 'w-8 h-8',
    sm: 'w-10 h-10',
    md: 'w-12 h-12',
    lg: 'w-16 h-16',
    pitch: 'w-11 h-11 sm:w-12 sm:h-12'
  };

  const hasValidNum =
    shirtNumber !== undefined &&
    shirtNumber !== null &&
    String(shirtNumber).trim() !== '' &&
    (typeof shirtNumber === 'number' ? shirtNumber > 0 && shirtNumber <= 99 : !Number.isNaN(Number(shirtNumber)) ? Number(shirtNumber) > 0 && Number(shirtNumber) <= 99 : true);

  const displayLabel = hasValidNum
    ? String(shirtNumber).trim()
    : shirtNumber !== undefined
      ? '--'
      : position;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${sizeClasses[size]} ${className}`}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-md" aria-hidden="true">
        {/* Background tactical medallion */}
        <circle
          cx="32"
          cy="32"
          r="29"
          fill="#0f172a"
          stroke={strokeColor}
          strokeWidth={isSelected ? '3' : '2'}
          strokeOpacity={isSelected ? '1' : '0.8'}
        />
        {/* Abstract head silhouette (strictly geometric, faceless) */}
        <circle cx="32" cy="16" r="6.5" fill="#94a3b8" fillOpacity="0.45" />
        {/* Stylized football jersey silhouette */}
        <path
          d="M17 26.5L23.5 22.5H27.5C28.5 24.5 30 25.5 32 25.5C34 25.5 35.5 24.5 36.5 22.5H40.5L47 26.5L49.5 34.5L43.5 37V51.5H20.5V37L14.5 34.5L17 26.5Z"
          fill={kitColor}
          stroke={jerseyStroke}
          strokeOpacity="0.78"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Kit collar trim */}
        <path
          d="M27.5 22.5C28.5 25 30 26.2 32 26.2C34 26.2 35.5 25 36.5 22.5"
          fill="none"
          stroke={accent.stroke}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Number / Role Code on Jersey */}
        <text
          x="32"
          y="42.5"
          textAnchor="middle"
          fill={inkColor}
          stroke={textHaloStroke}
          strokeWidth="1.5"
          paintOrder="stroke"
          fontSize={displayLabel.length >= 3 ? '10' : '13'}
          fontWeight="900"
          fontFamily="JetBrains Mono, ui-monospace, monospace"
        >
          {displayLabel}
        </text>
      </svg>

      {showPositionBadge && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 px-1 py-0 rounded bg-[#0b0f17] border ${accent.borderSoft} ${accent.text} text-[8px] font-mono font-black leading-tight`}
        >
          {position}
        </span>
      )}
    </div>
  );
};

export interface RadarAxis {
  label: string;
  value: number;
  compareValue?: number;
}

export function buildPlayerRadarAxes(player: Pick<Player, 'position' | 'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical' | 'gk' | 'gkAttributes' | 'ovr' | 'potential'>, potentialMode = false): RadarAxis[] {
  const potGap = potentialMode ? Math.max(0, (player.potential ?? player.ovr) - player.ovr) : 0;
  const clamp = (n: number) => Math.max(1, Math.min(99, Math.round(n)));

  if (player.position === 'GK') {
    const gkA = player.gkAttributes;
    if (gkA) {
      return [
        { label: 'SAV', value: gkA.gkSaving, compareValue: potentialMode ? clamp(gkA.gkSaving + potGap) : undefined },
        { label: 'REF', value: gkA.gkReflexes, compareValue: potentialMode ? clamp(gkA.gkReflexes + potGap) : undefined },
        { label: 'POS', value: gkA.gkPositioning, compareValue: potentialMode ? clamp(gkA.gkPositioning + potGap) : undefined },
        { label: 'HAN', value: gkA.gkHandling, compareValue: potentialMode ? clamp(gkA.gkHandling + potGap) : undefined },
        { label: 'RUS', value: gkA.gkRushingOut, compareValue: potentialMode ? clamp(gkA.gkRushingOut + potGap) : undefined },
        { label: 'PAS', value: Math.round((gkA.shortPassing + gkA.longPassing) / 2), compareValue: potentialMode ? clamp((gkA.shortPassing + gkA.longPassing) / 2 + potGap) : undefined }
      ];
    }
    return [
      { label: 'GK', value: player.gk, compareValue: potentialMode ? clamp(player.gk + potGap) : undefined },
      { label: 'PAS', value: player.passing, compareValue: potentialMode ? clamp(player.passing + potGap) : undefined },
      { label: 'PHY', value: player.physical, compareValue: potentialMode ? clamp(player.physical + potGap) : undefined },
      { label: 'DEF', value: player.defending, compareValue: potentialMode ? clamp(player.defending + potGap) : undefined },
      { label: 'PAC', value: player.pace, compareValue: potentialMode ? clamp(player.pace + potGap) : undefined },
      { label: 'DRI', value: player.dribbling, compareValue: potentialMode ? clamp(player.dribbling + potGap) : undefined }
    ];
  }

  return [
    { label: 'PAC', value: player.pace, compareValue: potentialMode ? clamp(player.pace + potGap) : undefined },
    { label: 'SHO', value: player.shooting, compareValue: potentialMode ? clamp(player.shooting + potGap) : undefined },
    { label: 'PAS', value: player.passing, compareValue: potentialMode ? clamp(player.passing + potGap) : undefined },
    { label: 'DRI', value: player.dribbling, compareValue: potentialMode ? clamp(player.dribbling + potGap) : undefined },
    { label: 'DEF', value: player.defending, compareValue: potentialMode ? clamp(player.defending + potGap) : undefined },
    { label: 'PHY', value: player.physical, compareValue: potentialMode ? clamp(player.physical + potGap) : undefined }
  ];
}

export const AbilityRadarChart: React.FC<{
  axes: RadarAxis[];
  size?: number;
  accentColor?: string;
  compareColor?: string;
  showValues?: boolean;
  className?: string;
}> = ({
  axes,
  size = 210,
  accentColor = '#10b981',
  compareColor = '#38bdf8',
  showValues = true,
  className = ''
}) => {
  const cx = 120;
  const cy = 120;
  const maxR = 76;
  const count = axes.length || 6;

  const getPoint = (idx: number, val: number) => {
    const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
    const ratio = Math.max(0.08, Math.min(1, val / 99));
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio
    };
  };

  const ringLevels = [33, 66, 99];
  const mainPoints = axes.map((a, i) => getPoint(i, a.value)).map(pt => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
  const hasCompare = axes.some(a => typeof a.compareValue === 'number');
  const comparePoints = hasCompare
    ? axes.map((a, i) => getPoint(i, a.compareValue ?? a.value)).map(pt => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ')
    : '';

  return (
    <svg
      viewBox="0 0 240 240"
      style={{ width: size, height: size }}
      className={`max-w-full h-auto select-none ${className}`}
      role="img"
      aria-label="Ability Radar Chart"
    >
      {/* Concentric Hex Grids */}
      {ringLevels.map(lvl => {
        const pts = axes
          .map((_, i) => getPoint(i, lvl))
          .map(pt => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
          .join(' ');
        return (
          <polygon
            key={lvl}
            points={pts}
            fill={lvl === 99 ? 'var(--fm-chart-grid)' : 'none'}
            fillOpacity={lvl === 99 ? 0.22 : 0}
            stroke="var(--fm-chart-spoke)"
            strokeWidth={lvl === 99 ? '1.3' : '0.8'}
            strokeDasharray={lvl === 99 ? undefined : '2 2'}
          />
        );
      })}

      {/* Spokes */}
      {axes.map((_, i) => {
        const edge = getPoint(i, 99);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={edge.x}
            y2={edge.y}
            stroke="var(--fm-chart-spoke)"
            strokeWidth="0.9"
          />
        );
      })}

      {/* Optional Compare / Potential Polygon */}
      {hasCompare && (
        <polygon
          points={comparePoints}
          fill={compareColor}
          fillOpacity="0.1"
          stroke={compareColor}
          strokeWidth="1.5"
          strokeDasharray="4 2"
        />
      )}

      {/* Primary Ability Polygon */}
      <polygon
        points={mainPoints}
        fill={accentColor}
        fillOpacity="0.28"
        stroke={accentColor}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Vertex Dots */}
      {axes.map((a, i) => {
        const pt = getPoint(i, a.value);
        return (
          <circle
            key={a.label}
            cx={pt.x}
            cy={pt.y}
            r="3"
            fill={accentColor}
            stroke="var(--fm-chart-dot-stroke)"
            strokeWidth="1"
          />
        );
      })}

      {/* Axis Labels & Numeric Values */}
      {axes.map((a, i) => {
        const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
        const labelR = maxR + 22;
        const lx = cx + Math.cos(angle) * labelR;
        const ly = cy + Math.sin(angle) * labelR;
        return (
          <g key={a.label}>
            <text
              x={lx}
              y={showValues ? ly - 3 : ly + 3}
              textAnchor="middle"
              fill="var(--fm-chart-label)"
              fontSize="10"
              fontWeight="700"
              fontFamily="JetBrains Mono, ui-monospace, monospace"
            >
              {a.label}
            </text>
            {showValues && (
              <text
                x={lx}
                y={ly + 10}
                textAnchor="middle"
                fill="var(--fm-chart-value)"
                fontSize="10.5"
                fontWeight="800"
                fontFamily="JetBrains Mono, ui-monospace, monospace"
              >
                {a.value}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

export const OvrPotBar: React.FC<{
  ovr: number;
  potential: number;
  compact?: boolean;
  labelOvr?: string;
  labelPot?: string;
}> = ({ ovr, potential, compact = false, labelOvr = 'OVR', labelPot = 'POT' }) => {
  const safePot = Math.max(ovr, potential);
  const ovrPct = Math.max(8, Math.min(100, ovr));
  const potPct = Math.max(ovrPct, Math.min(100, safePot));
  const headroom = safePot - ovr;

  return (
    <div className="space-y-1 w-full">
      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
        <span className="text-slate-300 font-bold">
          {labelOvr} <strong className="text-white">{ovr}</strong>
        </span>
        <span className="text-sky-400 font-bold">
          {labelPot} <strong>{safePot}</strong>
          {headroom > 0 && <span className="text-emerald-400 ml-1">(+{headroom})</span>}
        </span>
      </div>
      <div className={`w-full ${compact ? 'h-1.5' : 'h-2'} rounded-full bg-slate-800 relative overflow-hidden`}>
        {/* Potential Ceiling Track */}
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-sky-500/35"
          style={{ width: `${potPct}%` }}
        />
        {/* Current OVR Fill */}
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${ovrPct}%` }}
        />
      </div>
    </div>
  );
};

export const StatBar: React.FC<{
  label: string;
  value: number;
  max?: number;
  delta?: number;
}> = ({ label, value, max = 99, delta }) => {
  const pct = Math.max(4, Math.min(100, (value / max) * 100));
  const colorClass =
    value >= 85
      ? 'bg-emerald-400 text-emerald-300'
      : value >= 75
        ? 'bg-sky-400 text-sky-300'
        : value >= 65
          ? 'bg-amber-400 text-amber-300'
          : 'bg-slate-500 text-slate-400';

  const barBg = colorClass.split(' ')[0];
  const textCol = colorClass.split(' ')[1];

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
        <span className="text-slate-400 font-semibold">{label}</span>
        <span className="flex items-center gap-1.5">
          {typeof delta === 'number' && delta !== 0 && (
            <span className={`text-[10px] font-bold ${delta > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {delta > 0 ? `+${delta}` : delta}
            </span>
          )}
          <strong className={`text-xs ${textCol}`}>{value}</strong>
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div className={`h-full rounded-full ${barBg} transition-all duration-300`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

export const TrainingFocusDiagram: React.FC<{
  focus: TrainingFocus;
  active?: boolean;
  className?: string;
}> = ({ focus, active = false, className = 'w-14 h-12' }) => {
  const stroke = active ? '#10b981' : '#94a3b8';

  if (focus === 'バランス総合') {
    return (
      <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
        <polygon points="32,6 50,15 50,33 32,42 14,33 14,15" stroke={stroke} strokeOpacity="0.45" strokeWidth="1.5" />
        <polygon points="32,12 45,18 43,31 32,37 21,31 19,18" fill="#10b981" fillOpacity={active ? '0.28' : '0.12'} stroke="#10b981" strokeWidth="1.8" />
        <circle cx="32" cy="24" r="2.2" fill="#10b981" />
      </svg>
    );
  }
  if (focus === '攻撃・連係強化') {
    return (
      <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
        <rect x="6" y="6" width="52" height="36" rx="4" stroke={stroke} strokeOpacity="0.35" strokeWidth="1.4" />
        <rect x="20" y="6" width="24" height="10" stroke={stroke} strokeOpacity="0.35" strokeWidth="1.2" />
        <path d="M16 36 C18 24, 24 18, 30 14" stroke="#fb7185" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 2" />
        <path d="M48 36 C46 24, 40 18, 34 14" stroke="#fb7185" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 2" />
        <path d="M32 38 V12 M32 12 L27 17 M32 12 L37 17" stroke="#10b981" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (focus === '守備戦術・プレス') {
    return (
      <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
        <rect x="6" y="6" width="52" height="36" rx="4" stroke={stroke} strokeOpacity="0.35" strokeWidth="1.4" />
        <rect x="12" y="21" width="40" height="14" rx="4" fill="#38bdf8" fillOpacity="0.14" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 2" />
        <circle cx="19" cy="28" r="2.6" fill="#38bdf8" />
        <circle cx="28" cy="28" r="2.6" fill="#38bdf8" />
        <circle cx="36" cy="28" r="2.6" fill="#38bdf8" />
        <circle cx="45" cy="28" r="2.6" fill="#38bdf8" />
        <path d="M32 11 V19 M32 19 L28 15 M32 19 L36 15" stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (focus === 'コンディション回復') {
    return (
      <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
        <rect x="10" y="13" width="38" height="22" rx="5" fill="#10b981" fillOpacity="0.1" stroke="#34d399" strokeWidth="1.8" />
        <path d="M48 20H52V28H48" stroke="#34d399" strokeWidth="2" strokeLinecap="round" />
        <path d="M16 25H23L26 18L30 30L34 21L37 25H43" stroke="#10b981" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (focus === '軽めの練習') {
    return (
      <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
        <path d="M12 31C20 21, 28 21, 36 28C42 33, 48 28, 52 21" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="32" cy="18" r="5" fill="#38bdf8" fillOpacity="0.18" stroke="#38bdf8" strokeWidth="1.6" />
        <path d="M12 38H52" stroke={stroke} strokeOpacity="0.35" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (focus === '休養指示') {
    return (
      <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
        <path d="M36 11A13 13 0 1 0 49 27A10 10 0 1 1 36 11Z" fill="#34d399" fillOpacity="0.2" stroke="#34d399" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M16 33H24L16 40H24" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  // 若手育成
  return (
    <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
      <path d="M10 38H54" stroke={stroke} strokeOpacity="0.35" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M12 34 C22 33, 30 25, 48 11" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M48 11H40M48 11V19" stroke="#10b981" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="22" cy="30" r="2.5" fill="#38bdf8" />
      <circle cx="35" cy="21" r="2.5" fill="#10b981" />
    </svg>
  );
};

export const GrowthTrajectoryChart: React.FC<{
  initialOvr: number;
  currentOvr: number;
  exactOvr: number;
  potential: number;
  age: number;
  language: Language;
}> = ({ initialOvr, currentOvr, exactOvr, potential, age, language }) => {
  const safePot = Math.max(currentOvr, potential);
  const minVal = Math.max(40, Math.min(initialOvr, exactOvr, currentOvr) - 5);
  const maxVal = Math.min(99, Math.max(safePot, exactOvr, currentOvr) + 3);
  const span = Math.max(8, maxVal - minVal);

  const midTarget = age <= 23
    ? exactOvr + (safePot - exactOvr) * 0.55
    : exactOvr + (safePot - exactOvr) * 0.25;

  const points = [
    { label: language === 'en' ? 'Start' : language === 'es' ? 'Inicio' : '加入時', val: initialOvr, x: 40 },
    { label: language === 'en' ? 'Now' : language === 'es' ? 'Actual' : '現在', val: Number(exactOvr.toFixed(1)), x: 140 },
    { label: language === 'en' ? '+1 Yr' : language === 'es' ? '+1 Año' : '1年後予測', val: Number(Math.min(99, midTarget).toFixed(1)), x: 240 },
    { label: language === 'en' ? 'Ceiling' : language === 'es' ? 'Techo' : '最大潜在', val: safePot, x: 340 }
  ];

  const toY = (v: number) => 110 - ((v - minVal) / span) * 82;
  const solidPath = `M ${points[0].x} ${toY(points[0].val).toFixed(1)} L ${points[1].x} ${toY(points[1].val).toFixed(1)}`;
  const projPath = `M ${points[1].x} ${toY(points[1].val).toFixed(1)} Q 240 ${toY(points[2].val).toFixed(1)}, ${points[3].x} ${toY(points[3].val).toFixed(1)}`;

  return (
    <svg viewBox="0 0 380 135" className="w-full h-auto select-none" role="img" aria-label="Growth Trajectory">
      {/* Horizontal guide lines */}
      {[0, 0.5, 1].map((r, idx) => {
        const y = 110 - r * 82;
        const val = Math.round(minVal + r * span);
        return (
          <g key={idx}>
            <line x1="28" y1={y} x2="360" y2={y} stroke="var(--fm-chart-grid)" strokeWidth="1" />
            <text x="22" y={y + 3} textAnchor="end" fill="var(--fm-chart-muted)" fontSize="9" fontFamily="JetBrains Mono, monospace">
              {val}
            </text>
          </g>
        );
      })}

      {/* Projected dashed path */}
      <path d={projPath} fill="none" stroke="#38bdf8" strokeWidth="2.2" strokeDasharray="5 4" strokeLinecap="round" />

      {/* Actual realized path */}
      <path d={solidPath} fill="none" stroke="#10b981" strokeWidth="3" strokeLinecap="round" />

      {/* Milestone points */}
      {points.map((pt, idx) => {
        const y = toY(pt.val);
        const col = idx <= 1 ? '#10b981' : '#38bdf8';
        return (
          <g key={pt.label}>
            <circle cx={pt.x} cy={y} r={idx === 1 ? 5 : 4} fill={col} stroke="var(--fm-chart-dot-stroke)" strokeWidth="1.5" />
            <text x={pt.x} y={y - 9} textAnchor="middle" fill="var(--fm-chart-value)" fontSize="10" fontWeight="800" fontFamily="JetBrains Mono, monospace">
              {pt.val}
            </text>
            <text x={pt.x} y="128" textAnchor="middle" fill="var(--fm-chart-label)" fontSize="9" fontWeight="600">
              {pt.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const MatchRatingSparkline: React.FC<{
  ratings: number[];
}> = ({ ratings }) => {
  const recent = ratings.slice(-12);
  if (recent.length === 0) return null;

  const width = 360;
  const height = 84;
  const barW = Math.min(22, Math.floor((width - 24) / Math.max(1, recent.length)) - 4);
  const gap = 4;
  const startX = 14;
  const toY = (r: number) => 66 - Math.max(0, Math.min(1, (r - 4.5) / 5.5)) * 52;
  const baseLineY = toY(6.5);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none" role="img" aria-label="Match Rating History">
      {/* 6.5 baseline */}
      <line x1="8" y1={baseLineY} x2={width - 8} y2={baseLineY} stroke="var(--fm-chart-spoke)" strokeWidth="1" strokeDasharray="3 3" />
      {recent.map((r, i) => {
        const x = startX + i * (barW + gap);
        const y = toY(r);
        const barH = Math.max(6, 68 - y);
        const color = r >= 7.5 ? '#10b981' : r >= 6.5 ? '#38bdf8' : r >= 5.8 ? '#64748b' : '#f43f5e';
        return (
          <g key={i}>
            <rect x={x} y={y} width={barW} height={barH} rx="3" fill={color} fillOpacity="0.88" />
            <text
              x={x + barW / 2}
              y={Math.max(10, y - 3)}
              textAnchor="middle"
              fill="var(--fm-chart-value-soft)"
              fontSize="8.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {r.toFixed(1)}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

/**
 * Renders tactical overlays (defensive block band, pressing trigger zones, attacking vectors,
 * and optional swap/selection highlight line) over a football pitch.
 */
export const TacticalOverlaySVG: React.FC<{
  instructions?: TeamTactics['instructions'];
  sliders?: ManagerTacticalSliders;
  selectedCoord?: { x: number; y: number } | null;
  starterCoords?: Array<{ x: number; y: number; position: string }>;
  className?: string;
}> = ({ instructions, sliders, selectedCoord, starterCoords, className = '' }) => {
  const rawId = useId().replace(/:/g, '');
  const attMarkerId = `tactical-arrow-att-${rawId}`;
  const counterMarkerId = `tactical-arrow-counter-${rawId}`;

  if (!instructions && !selectedCoord) return null;

  const defLine = String(instructions?.defensiveLine || '標準');
  const defStyle = String(instructions?.defensiveStyle || 'ミドルブロック');
  const press = String(instructions?.pressIntensity || '標準的');
  const attStyle = String(instructions?.attackingStyle || 'ポゼッション・パス');
  const tempo = String(instructions?.tempo || '標準');
  const counterUrg = String(instructions?.counterUrgency || '一度落ち着いて組み立て');
  const extraInstructions = instructions as Record<string, unknown> | undefined;
  const passingStyle = String(extraInstructions?.passingStyle || '');
  const widthSetting = String(extraInstructions?.width || '');

  // Helper to convert pitch % (0-100) to SVG viewBox (0-300 x 0-400)
  const toSvgX = (px: number) => Math.max(18, Math.min(282, (px / 100) * 300));
  const toSvgY = (py: number) => Math.max(30, Math.min(370, (py / 100) * 400));

  const defs = (starterCoords || []).filter(s => ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(s.position));
  const mids = (starterCoords || []).filter(s => ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(s.position));
  const fwds = (starterCoords || []).filter(s => ['ST', 'CF', 'LW', 'RW'].includes(s.position));

  const avgDefY = defs.length > 0 ? defs.reduce((acc, s) => acc + toSvgY(s.y), 0) / defs.length : 284;

  // Defensive line Y (0=opponent goal, 400=own goal) — smoothly driven by defensiveLine slider when provided
  const isVariableLine = defLine.includes('可変');
  let lineY = Math.round(avgDefY * 0.4 + 272 * 0.6);
  if (sliders) {
    // 10 (deep) -> 322, 52 (mid) -> 272, 95 (ultra high) -> 206
    const clampedLine = Math.max(10, Math.min(95, sliders.defensiveLine));
    lineY = Math.round(322 - ((clampedLine - 10) / 85) * 116);
  } else if (defLine.includes('超ハイライン')) lineY = Math.min(212, Math.round(avgDefY - 38));
  else if (defLine.includes('ハイライン')) lineY = Math.min(242, Math.round(avgDefY - 18));
  else if (defLine.includes('ディープライン') || defLine.includes('低め')) lineY = Math.max(308, Math.round(avgDefY + 14));
  else if (isVariableLine) lineY = Math.round(avgDefY - 8);

  const sliderPressVal = sliders ? Math.max(10, Math.min(95, sliders.pressIntensity)) : undefined;
  const isLowBlock = defStyle.includes('ローブロック') || defStyle.includes('カテナチオ') || defStyle.includes('引いて') || (sliderPressVal !== undefined && sliderPressVal <= 30);
  const isHighPress =
    (sliderPressVal !== undefined && sliderPressVal >= 68) ||
    defStyle.includes('ハイプレス') ||
    defStyle.includes('ゲーゲン') ||
    defStyle.includes('オールコート') ||
    press.includes('非常に激しい') ||
    press.includes('相手CB・GK');
  const isMiddleBlock = !isLowBlock && !isHighPress;

  const blockHeight = isHighPress ? 96 : isLowBlock ? 50 : 76;
  const blockTop = Math.max(46, lineY - blockHeight);

  const isSecondBall = press.includes('セカンドボール');
  const isRetreatPress = press.includes('控えめ') || press.includes('リトリート') || press.includes('引き気味');
  const isManMarking = defStyle.includes('マンツーマン');
  const isTouchlineTrap = defStyle.includes('サイド誘導');

  const isLongCounter =
    attStyle.includes('ロングボール') ||
    attStyle.includes('ロングカウンター') ||
    passingStyle.includes('ロング') ||
    passingStyle.includes('ダイレクトロング');
  const isWideCounter = counterUrg.includes('サイド高速展開');
  const isDirectCounter =
    !isLongCounter &&
    (attStyle.includes('ダイレクト・カウンター') ||
      attStyle.includes('堅守速攻') ||
      counterUrg.includes('即カウンター') ||
      counterUrg.includes('最優先'));
  const isHoldBall = counterUrg.includes('ボールキープ') || counterUrg.includes('一度落ち着いて');
  const isWingPlay = attStyle.includes('サイド攻撃') || widthSetting.includes('広め') || widthSetting.includes('ワイド') || (sliders !== undefined && sliders.attackingWidth >= 68);
  const isCentralBreakthrough =
    attStyle.includes('中央突破') ||
    widthSetting.includes('狭め') ||
    widthSetting.includes('中央圧縮') ||
    (sliders !== undefined && sliders.attackingWidth <= 35);
  const isHalfSpace = attStyle.includes('ハーフスペース') || attStyle.includes('ポジショナル');
  const isTikiTaka = attStyle.includes('ティキタカ');
  const isFalse9 = attStyle.includes('偽9番');
  const isPossession =
    isTikiTaka ||
    isHalfSpace ||
    isFalse9 ||
    attStyle.includes('ポゼッション') ||
    passingStyle.includes('ショート') ||
    (sliders !== undefined && sliders.buildUp <= 35);

  const isFastTempo = tempo.includes('高速') || tempo.includes('ハイテンポ') || tempo.includes('電光石火') || tempo.includes('速い');
  const isSlowTempo = tempo.includes('じっくり') || tempo.includes('緩急') || tempo.includes('落ち着') || tempo.includes('ゆっくり');

  const topFwd = fwds.length > 0 ? [...fwds].sort((a, b) => a.y - b.y)[0] : { x: 50, y: 20, position: 'ST' };
  const targetFwdX = toSvgX(topFwd.x);
  const targetFwdY = toSvgY(topFwd.y);

  return (
    <svg
      viewBox="0 0 300 400"
      preserveAspectRatio="none"
      className={`absolute inset-0 w-full h-full pointer-events-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <marker id={attMarkerId} markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#34d399" fillOpacity="0.88" />
        </marker>
        <marker id={counterMarkerId} markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#fbbf24" fillOpacity="0.92" />
        </marker>
      </defs>

      {/* Defensive Block Depth Band */}
      {instructions && (
        <g>
          <rect
            x={isLowBlock ? '34' : isMiddleBlock ? '22' : '16'}
            y={blockTop}
            width={isLowBlock ? '232' : isMiddleBlock ? '256' : '268'}
            height={Math.max(40, lineY - blockTop)}
            rx={isLowBlock ? '12' : '5'}
            fill={isLowBlock ? '#0ea5e9' : isHighPress ? '#f59e0b' : '#38bdf8'}
            fillOpacity={isLowBlock ? '0.13' : isMiddleBlock ? '0.09' : '0.06'}
            stroke={isMiddleBlock ? '#38bdf8' : isLowBlock ? '#38bdf8' : 'none'}
            strokeOpacity={isMiddleBlock || isLowBlock ? '0.35' : '0'}
            strokeWidth="1.2"
            strokeDasharray={isLowBlock ? '5 3' : '6 5'}
          />
          <line
            x1={isLowBlock ? '32' : '16'}
            y1={lineY}
            x2={isLowBlock ? '268' : '284'}
            y2={lineY}
            stroke="#38bdf8"
            strokeOpacity="0.65"
            strokeWidth="1.7"
            strokeDasharray="6 4"
          />
          {isVariableLine && (
            <line
              x1="20"
              y1={lineY + 14}
              x2="280"
              y2={lineY + 14}
              stroke="#38bdf8"
              strokeOpacity="0.35"
              strokeWidth="1.1"
              strokeDasharray="3 5"
            />
          )}
          <text
            x={isLowBlock ? '38' : '24'}
            y={lineY - 4}
            fill="#7dd3fc"
            fillOpacity="0.8"
            fontSize="8"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {isVariableLine ? 'FLEX LINE' : defLine.includes('超ハイライン') ? 'ULTRA HIGH' : isHighPress ? 'HIGH LINE' : defStyle.includes('カテナチオ') ? 'CATENACCIO' : isLowBlock ? 'LOW BLOCK' : 'MID BLOCK'}
          </text>
          {isManMarking && (
            <g stroke="#38bdf8" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 3">
              <line x1="75" y1={blockTop + 10} x2="75" y2={lineY - 6} />
              <line x1="150" y1={blockTop + 10} x2="150" y2={lineY - 6} />
              <line x1="225" y1={blockTop + 10} x2="225" y2={lineY - 6} />
            </g>
          )}
          {/* Low-block compact backline & midfield lateral link */}
          {isLowBlock && defs.length >= 2 && (
            <polyline
              points={[...defs].sort((a, b) => a.x - b.x).map(d => `${toSvgX(d.x)},${toSvgY(d.y)}`).join(' ')}
              fill="none"
              stroke="#38bdf8"
              strokeOpacity="0.45"
              strokeWidth="1.4"
              strokeDasharray="4 3"
            />
          )}
          {/* Middle-block compact horizontal midfield band links */}
          {isMiddleBlock && mids.length >= 2 && (
            <polyline
              points={[...mids].sort((a, b) => a.x - b.x).map(m => `${toSvgX(m.x)},${toSvgY(m.y)}`).join(' ')}
              fill="none"
              stroke="#38bdf8"
              strokeOpacity="0.45"
              strokeWidth="1.4"
              strokeDasharray="5 4"
            />
          )}
        </g>
      )}

      {/* High Press Zone + Forward Pressing Connectors */}
      {instructions && isHighPress && (
        <g>
          <ellipse
            cx={targetFwdX}
            cy={Math.max(76, Math.min(130, targetFwdY + 26))}
            rx={sliderPressVal !== undefined ? Math.round(68 + (sliderPressVal / 95) * 38) : press.includes('非常に激しい') || defStyle.includes('ゲーゲン') ? '98' : '82'}
            ry={sliderPressVal !== undefined ? Math.round(32 + (sliderPressVal / 95) * 18) : 44}
            fill="#f59e0b"
            fillOpacity={sliderPressVal !== undefined ? (0.05 + (sliderPressVal / 95) * 0.12).toFixed(2) : '0.1'}
            stroke="#f59e0b"
            strokeOpacity={sliderPressVal !== undefined ? (0.28 + (sliderPressVal / 95) * 0.35).toFixed(2) : '0.52'}
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />
          {mids.slice(0, 3).map((m, idx) => (
            <line
              key={`press_link_${idx}`}
              x1={toSvgX(m.x)}
              y1={toSvgY(m.y)}
              x2={targetFwdX}
              y2={Math.max(72, targetFwdY + 8)}
              stroke="#34d399"
              strokeOpacity="0.55"
              strokeWidth="1.6"
              strokeDasharray="4 4"
              markerEnd={`url(#${attMarkerId})`}
            />
          ))}
        </g>
      )}

      {instructions && isSecondBall && (
        <ellipse
          cx="150"
          cy="196"
          rx="74"
          ry="34"
          fill="#f59e0b"
          fillOpacity="0.09"
          stroke="#f59e0b"
          strokeOpacity="0.4"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
      )}

      {instructions && isRetreatPress && (
        <ellipse
          cx="150"
          cy={Math.min(338, lineY - 12)}
          rx="70"
          ry="28"
          fill="#38bdf8"
          fillOpacity="0.08"
          stroke="#38bdf8"
          strokeOpacity="0.35"
          strokeWidth="1.1"
          strokeDasharray="3 3"
        />
      )}

      {instructions && isTouchlineTrap && (
        <g>
          <rect x="16" y="120" width="42" height="145" rx="8" fill="#f59e0b" fillOpacity="0.1" stroke="#f59e0b" strokeOpacity="0.4" strokeDasharray="4 3" />
          <rect x="242" y="120" width="42" height="145" rx="8" fill="#f59e0b" fillOpacity="0.1" stroke="#f59e0b" strokeOpacity="0.4" strokeDasharray="4 3" />
        </g>
      )}

      {/* Wing Play Wide Lanes & Cutback Dashed Arrows */}
      {instructions && isWingPlay && (
        <g stroke="#34d399" strokeOpacity="0.68" strokeWidth={isFastTempo ? '2.4' : '2'} fill="none" markerEnd={`url(#${attMarkerId})`}>
          <path d="M40 264 C30 185, 30 120, 48 74" strokeDasharray={isFastTempo ? '7 3' : '5 4'} />
          <path d="M260 264 C270 185, 270 120, 252 74" strokeDasharray={isFastTempo ? '7 3' : '5 4'} />
          <path d="M56 72 Q 108 58, 138 70" strokeDasharray="4 3" />
          <path d="M244 72 Q 192 58, 162 70" strokeDasharray="4 3" />
        </g>
      )}

      {/* Central Breakthrough Twin Piercing Lanes */}
      {instructions && isCentralBreakthrough && (
        <g stroke="#34d399" strokeOpacity="0.72" strokeWidth="2.1" fill="none" markerEnd={`url(#${attMarkerId})`}>
          <path d="M128 262 L138 78" strokeDasharray={isFastTempo ? '8 3' : '6 3'} />
          <path d="M172 262 L162 78" strokeDasharray={isFastTempo ? '8 3' : '6 3'} />
          <ellipse cx="150" cy="142" rx="34" ry="26" fill="#34d399" fillOpacity="0.08" stroke="#34d399" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="3 3" markerEnd="none" />
        </g>
      )}

      {/* Half-Space Penetration Lanes */}
      {instructions && isHalfSpace && (
        <g stroke="#34d399" strokeOpacity="0.65" strokeWidth={isFastTempo ? '2.4' : '2'} fill="none" markerEnd={`url(#${attMarkerId})`}>
          <path d="M94 246 L94 86" strokeDasharray={isFastTempo ? '7 3' : '5 4'} />
          <path d="M206 246 L206 86" strokeDasharray={isFastTempo ? '7 3' : '5 4'} />
          <path d="M150 220 L150 112" strokeOpacity="0.38" strokeDasharray="3 4" />
        </g>
      )}

      {/* Tiki-Taka Short Triangle Network */}
      {instructions && isTikiTaka && (
        <g stroke="#34d399" strokeOpacity="0.62" strokeWidth="1.8" fill="none" markerEnd={`url(#${attMarkerId})`}>
          <path d="M150 250 L110 202 L150 156 L190 202 Z" strokeOpacity="0.5" strokeDasharray="3 3" markerEnd="none" />
          <path d="M116 190 L142 114" strokeDasharray="4 3" />
          <path d="M184 190 L158 114" strokeDasharray="4 3" />
        </g>
      )}

      {/* False 9 Drop-In & Diagonal Wide Runs */}
      {instructions && isFalse9 && (
        <g stroke="#34d399" strokeOpacity="0.65" strokeWidth="2" fill="none" markerEnd={`url(#${attMarkerId})`}>
          <path d="M150 96 L150 162" strokeOpacity="0.55" strokeDasharray="4 3" />
          <path d="M74 204 Q 108 130, 134 80" strokeDasharray="5 3" />
          <path d="M226 204 Q 192 130, 166 80" strokeDasharray="5 3" />
        </g>
      )}

      {/* Standard Possession Passing Triangles between live midfielders & striker */}
      {instructions && isPossession && !isTikiTaka && !isHalfSpace && !isFalse9 && !isWingPlay && !isCentralBreakthrough && (
        <g stroke="#34d399" strokeOpacity="0.6" strokeWidth={isFastTempo ? '2.2' : '1.8'} fill="none" markerEnd={`url(#${attMarkerId})`}>
          {mids.length >= 2 ? (
            <>
              {mids.slice(0, 3).map((m, idx) => (
                <path
                  key={`poss_link_${idx}`}
                  d={`M${toSvgX(m.x)} ${toSvgY(m.y)} L${targetFwdX} ${targetFwdY + 8}`}
                  strokeDasharray={isSlowTempo ? '3 4' : '4 3'}
                />
              ))}
              <path
                d={`M${toSvgX(mids[0].x)} ${toSvgY(mids[0].y)} L${toSvgX(mids[mids.length - 1].x)} ${toSvgY(mids[mids.length - 1].y)}`}
                strokeOpacity="0.4"
                strokeDasharray="3 3"
                markerEnd="none"
              />
            </>
          ) : (
            <>
              <path d="M150 250 L150 84" strokeDasharray="4 3" />
              <path d="M98 214 L136 112" strokeOpacity="0.45" strokeDasharray="4 4" />
              <path d="M202 214 L164 112" strokeOpacity="0.45" strokeDasharray="4 4" />
            </>
          )}
        </g>
      )}

      {/* Calm Build-Up / Ball Retention Ring */}
      {instructions && isHoldBall && !isLongCounter && !isDirectCounter && !isWideCounter && (
        <ellipse
          cx="150"
          cy="218"
          rx="54"
          ry="24"
          fill="#34d399"
          fillOpacity="0.06"
          stroke="#34d399"
          strokeOpacity="0.38"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
      )}

      {/* Long Counter Sweeping Vertical Channel Trajectories */}
      {instructions && isLongCounter && (
        <g stroke="#fbbf24" strokeOpacity="0.78" strokeWidth="2.3" fill="none" markerEnd={`url(#${counterMarkerId})`}>
          <path d={`M150 308 Q 172 188, ${targetFwdX} 72`} strokeDasharray="8 4" />
          <path d="M116 292 Q 86 184, 86 78" strokeOpacity="0.58" strokeDasharray="7 4" />
          <path d="M184 292 Q 214 184, 214 78" strokeOpacity="0.58" strokeDasharray="7 4" />
        </g>
      )}

      {/* Wide Fast Counter Vectors */}
      {instructions && isWideCounter && !isLongCounter && (
        <g stroke="#fbbf24" strokeOpacity="0.75" strokeWidth="2.2" fill="none" markerEnd={`url(#${counterMarkerId})`}>
          <path d="M62 268 Q 38 175, 58 76" strokeDasharray="7 3" />
          <path d="M238 268 Q 262 175, 242 76" strokeDasharray="7 3" />
        </g>
      )}

      {/* Fast Direct Counter Transition Vectors */}
      {instructions && isDirectCounter && (
        <g stroke="#fbbf24" strokeOpacity="0.75" strokeWidth="2.2" fill="none" markerEnd={`url(#${counterMarkerId})`}>
          <path d={`M150 276 L${targetFwdX} 70`} strokeDasharray="7 3" />
          <path d="M94 236 L70 92" strokeOpacity="0.55" strokeDasharray="6 4" />
          <path d="M206 236 L230 92" strokeOpacity="0.55" strokeDasharray="6 4" />
        </g>
      )}

      {/* Selected Player Swap Halo */}
      {selectedCoord && (
        <g>
          <circle
            cx={(selectedCoord.x / 100) * 300}
            cy={(selectedCoord.y / 100) * 400}
            r="26"
            fill="#facc15"
            fillOpacity="0.14"
            stroke="#facc15"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
        </g>
      )}
    </svg>
  );
};

export function extractScoreFromText(text: string): { home: number; away: number } | null {
  const m = text.match(/(\d{1,2})\s*[-ー:]\s*(\d{1,2})/);
  if (!m) return null;
  const h = Number(m[1]);
  const a = Number(m[2]);
  if (Number.isNaN(h) || Number.isNaN(a) || h > 25 || a > 25) return null;
  return { home: h, away: a };
}

export function extractPositionFromText(text: string): Position | null {
  const m = text.match(/\b(GK|CB|LB|RB|LWB|RWB|CDM|CM|CAM|LM|RM|LW|RW|CF|ST)\b/);
  return m ? (m[1] as Position) : null;
}
