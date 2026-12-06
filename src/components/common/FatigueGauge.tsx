import React from 'react';
import { PlayerCondition } from '../../types/game';
import { useI18n } from '../../i18n/LanguageContext';

interface Props {
  fatigue: number; // 0 - 100
  condition?: PlayerCondition;
  showCondition?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  showFraction?: boolean;
  className?: string;
}

export interface StaminaTierInfo {
  staminaPct: number;
  tier: 'fresh' | 'light' | 'moderate' | 'critical';
  barColor: string;
  textColor: string;
  badgeClass: string;
}

/**
 * Remaining stamina percentage derived canonically from player or numeric fatigue (0..100).
 */
export function getPlayerStaminaPercent(playerOrFatigue: number | { fatigue?: number } | undefined | null): number {
  const rawFatigue =
    typeof playerOrFatigue === 'number'
      ? playerOrFatigue
      : typeof playerOrFatigue?.fatigue === 'number'
        ? playerOrFatigue.fatigue
        : 0;
  const clampedFatigue = Math.max(0, Math.min(100, Math.round(rawFatigue)));
  return Math.max(0, Math.min(100, 100 - clampedFatigue));
}

/**
 * Canonical 4-tier stamina color classification across all screens:
 * - 75–100%: Green (万全 / 元気)
 * - 50–74%: Yellow (軽疲労)
 * - 25–49%: Orange (疲労蓄積)
 * - <25%: Red (限界 / 危険)
 */
export function getStaminaTier(staminaPct: number): StaminaTierInfo {
  const pct = Math.max(0, Math.min(100, Math.round(staminaPct)));
  if (pct >= 75) {
    return {
      staminaPct: pct,
      tier: 'fresh',
      barColor: 'bg-emerald-500',
      textColor: 'text-emerald-400',
      badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
    };
  }
  if (pct >= 50) {
    return {
      staminaPct: pct,
      tier: 'light',
      barColor: 'bg-yellow-400',
      textColor: 'text-yellow-300',
      badgeClass: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/35'
    };
  }
  if (pct >= 25) {
    return {
      staminaPct: pct,
      tier: 'moderate',
      barColor: 'bg-orange-500',
      textColor: 'text-orange-400',
      badgeClass: 'bg-orange-500/15 text-orange-400 border-orange-500/35'
    };
  }
  return {
    staminaPct: pct,
    tier: 'critical',
    barColor: 'bg-rose-500',
    textColor: 'text-rose-400',
    badgeClass: 'bg-rose-500/15 text-rose-400 border-rose-500/35'
  };
}

export function getFatigueInfo(fatigue: number): {
  clamped: number;
  staminaRemaining: number;
  label: string;
  labelText: string;
  barColor: string;
  textColor: string;
  tier: StaminaTierInfo['tier'];
} {
  const clamped = Math.max(0, Math.min(100, Math.round(fatigue || 0)));
  const staminaRemaining = getPlayerStaminaPercent(clamped);
  const tierInfo = getStaminaTier(staminaRemaining);

  const labelText =
    tierInfo.tier === 'fresh'
      ? '疲労なし'
      : tierInfo.tier === 'light'
        ? '軽い疲労'
        : tierInfo.tier === 'moderate'
          ? '疲労あり'
          : '限界・高疲労';

  return {
    clamped,
    staminaRemaining,
    label: labelText,
    labelText,
    barColor: tierInfo.barColor,
    textColor: tierInfo.textColor,
    tier: tierInfo.tier
  };
}

export const FatigueGauge: React.FC<Props> = ({
  fatigue,
  condition,
  showCondition = false,
  size = 'sm',
  showLabel = false,
  showFraction = false,
  className = ''
}) => {
  const { t } = useI18n();
  const { staminaRemaining, barColor, textColor, tier } = getFatigueInfo(fatigue);

  const localizedLabel =
    tier === 'fresh'
      ? t.fatigueFresh
      : tier === 'light'
        ? t.fatigueLight
        : tier === 'moderate'
          ? t.fatigueModerate
          : staminaRemaining < 15
            ? t.fatigueExhausted
            : t.fatigueHigh;

  const barWidth = staminaRemaining === 0 ? 0 : Math.max(6, staminaRemaining);

  const hClass = size === 'xs' ? 'h-2' : size === 'sm' ? 'h-2.5' : size === 'md' ? 'h-3' : 'h-3.5';
  const textClass = size === 'xs' ? 'text-[9px]' : size === 'sm' ? 'text-[10px]' : 'text-xs';

  return (
    <div className={`space-y-0.5 select-none ${className}`} title={`${t.remainingStaminaLabel}: ${staminaRemaining}% (${localizedLabel})`}>
      {(showFraction || showLabel || (showCondition && condition)) && (
        <div className={`flex items-center justify-between gap-1 leading-none ${textClass}`}>
          <div className="flex items-center gap-1.5">
            {showFraction && (
              <span className={`font-mono font-bold tabular-nums ${textColor}`}>
                {staminaRemaining}%
              </span>
            )}
            {showLabel && (
              <span className={`font-semibold ${textColor}`}>
                {localizedLabel}
              </span>
            )}
          </div>
          {showCondition && condition && (
            <ConditionDot condition={condition} />
          )}
        </div>
      )}

      <div className={`w-full bg-slate-950/95 rounded-full overflow-hidden border border-slate-600/70 shadow-md ${hClass}`}>
        <div
          className={`h-full rounded-full transition-all duration-300 shadow-sm ${barColor}`}
          style={{ width: `${barWidth}%` }}
        />
      </div>
    </div>
  );
};

export const ConditionDot: React.FC<{ condition: PlayerCondition; showLabel?: boolean }> = ({
  condition,
  showLabel = false
}) => {
  const { t } = useI18n();

  let dotColor = 'bg-slate-400';
  let title = t.condYellow;
  let shadow = '';

  switch (condition) {
    case 'pink':
      dotColor = 'bg-pink-500';
      shadow = 'shadow-sm shadow-pink-500/50';
      title = t.condPink;
      break;
    case 'red':
      dotColor = 'bg-red-500';
      shadow = 'shadow-sm shadow-red-500/50';
      title = t.condRed;
      break;
    case 'yellow':
      dotColor = 'bg-yellow-400';
      shadow = '';
      title = t.condYellow;
      break;
    case 'cyan':
      dotColor = 'bg-cyan-400';
      shadow = '';
      title = t.condCyan;
      break;
    case 'purple':
      dotColor = 'bg-purple-500';
      shadow = '';
      title = t.condPurple;
      break;
  }

  return (
    <div className="inline-flex items-center gap-1" title={title}>
      <span className={`inline-block w-2.5 h-2.5 rounded-full ${dotColor} ${shadow}`} />
      {showLabel && <span className="text-[10px] text-slate-300">{title}</span>}
    </div>
  );
};
