import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { ThemePreference, useTheme } from '../../theme/ThemeContext';
import { useI18n } from '../../i18n/LanguageContext';

interface ThemeSwitcherProps {
  variant?: 'compact' | 'full';
  className?: string;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({ variant = 'compact', className = '' }) => {
  const { preference, resolvedTheme, setPreference } = useTheme();
  const { tx } = useI18n();

  const options: {
    value: ThemePreference;
    label: string;
    shortLabel: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    {
      value: 'dark',
      label: tx('ダーク', 'Dark', 'Oscuro'),
      shortLabel: tx('ダーク', 'Dark', 'Oscuro'),
      icon: Moon
    },
    {
      value: 'light',
      label: tx('ライト', 'Light', 'Claro'),
      shortLabel: tx('ライト', 'Light', 'Claro'),
      icon: Sun
    },
    {
      value: 'system',
      label: tx('端末設定に合わせる', 'System', 'Sistema'),
      shortLabel: tx('端末設定', 'System', 'Sistema'),
      icon: Monitor
    }
  ];

  if (variant === 'full') {
    return (
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08]/90 ${className}`}
      >
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-bold text-white">
            {tx('表示テーマ', 'Appearance Theme', 'Tema de Apariencia')}
          </div>
          <div className="text-xs text-slate-400 mt-0.5 leading-snug">
            {tx(
              `全画面の配色を切り替えます（現在: ${resolvedTheme === 'light' ? 'ライト' : 'ダーク'}）。再読み込みやセーブ/ロード後も維持されます。`,
              `Switch theme across all screens (active: ${resolvedTheme === 'light' ? 'Light' : 'Dark'}). Persists across reload and save/load.`,
              `Cambia el tema en todas las pantallas (actual: ${resolvedTheme === 'light' ? 'Claro' : 'Oscuro'}). Se conserva al recargar.`
            )}
          </div>
        </div>
        <div
          className="inline-flex flex-wrap sm:flex-nowrap items-center gap-1 p-1 rounded-xl bg-[#0b0f17] border border-white/[0.08] shrink-0"
          role="radiogroup"
          aria-label={tx('表示テーマ', 'Appearance Theme', 'Tema de Apariencia')}
        >
          {options.map(opt => {
            const Icon = opt.icon;
            const active = preference === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPreference(opt.value)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-1 p-1 rounded-xl bg-[#0e1420] border border-white/[0.08] ${className}`}
      role="radiogroup"
      aria-label={tx('テーマ切替', 'Theme Switcher', 'Selector de Tema')}
    >
      {options.map(opt => {
        const Icon = opt.icon;
        const active = preference === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={opt.label}
            onClick={() => setPreference(opt.value)}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
              active
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{opt.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
};
