import React from 'react';
import { FormationName } from '../../types/game';
import { FORMATION_TEMPLATES } from '../../engine/tacticsEngine';
import { Check } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';

export interface FormationGroupDef {
  key: 'back3' | 'back4' | 'back5';
  labelJa: string;
  labelEn: string;
  labelEs: string;
  shortJa: string;
  items: FormationName[];
}

export const CORE_22_FORMATION_GROUPS: FormationGroupDef[] = [
  {
    key: 'back3',
    labelJa: '3バック',
    labelEn: 'Back 3',
    labelEs: 'Defensa de 3',
    shortJa: '3バック',
    items: ['3-1-4-2', '3-4-2-1', '3-4-3', '3-5-2', '3-4-1-2', '3-1-3-3']
  },
  {
    key: 'back4',
    labelJa: '4バック',
    labelEn: 'Back 4',
    labelEs: 'Defensa de 4',
    shortJa: '4バック',
    items: [
      '4-2-3-1',
      '4-3-3',
      '4-4-2',
      '4-1-4-1',
      '4-2-2-2',
      '4-3-1-2',
      '4-4-1-1',
      '4-1-2-1-2',
      '4-3-2-1',
      '4-2-1-3',
      '4-5-1'
    ]
  },
  {
    key: 'back5',
    labelJa: '5バック',
    labelEn: 'Back 5',
    labelEs: 'Defensa de 5',
    shortJa: '5バック',
    items: ['5-3-2', '5-4-1', '5-2-3', '5-3-1-1', '5-2-1-2']
  }
];

export const CORE_22_FORMATIONS: FormationName[] = CORE_22_FORMATION_GROUPS.flatMap(g => g.items);

export const MiniFormationPitch: React.FC<{ formation: FormationName; className?: string }> = ({
  formation,
  className = 'w-full h-16'
}) => {
  const slots = FORMATION_TEMPLATES[formation] || FORMATION_TEMPLATES['4-2-3-1'];
  return (
    <svg
      viewBox="0 0 100 104"
      className={`${className} rounded-md bg-[#124a2d] border border-white/10`}
      aria-hidden="true"
    >
      {/* Turf stripes */}
      <rect x="0" y="0" width="100" height="20" fill="rgba(255,255,255,0.03)" />
      <rect x="0" y="40" width="100" height="20" fill="rgba(255,255,255,0.03)" />
      <rect x="0" y="80" width="100" height="24" fill="rgba(255,255,255,0.03)" />
      {/* Pitch lines */}
      <rect x="4" y="4" width="92" height="96" rx="2" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
      <line x1="4" y1="52" x2="96" y2="52" stroke="rgba(255,255,255,0.25)" strokeWidth="1.1" />
      <circle cx="50" cy="52" r="11" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.1" />
      <rect x="24" y="4" width="52" height="16" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.1" />
      <rect x="24" y="84" width="52" height="16" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.1" />
      {/* 11 player dots (GK = amber, outfield = white) */}
      {slots.map((slot, i) => (
        <circle
          key={`${formation}_${i}`}
          cx={slot.pitchX}
          cy={slot.pitchY}
          r="4.2"
          fill={slot.position === 'GK' ? '#f59e0b' : '#f8fafc'}
          stroke={slot.position === 'GK' ? '#78350f' : '#0f172a'}
          strokeWidth="0.9"
        />
      ))}
    </svg>
  );
};

interface Props {
  value: FormationName;
  onChange: (formation: FormationName) => void;
  recommendedSet?: Set<FormationName>;
  compact?: boolean;
}

export const FormationPicker: React.FC<Props> = ({
  value,
  onChange,
  recommendedSet,
  compact = false
}) => {
  const { tx, language } = useI18n();

  return (
    <div className="space-y-4">
      {/* Header matching reference design */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm font-bold text-white">
            {tx('フォーメーション', 'Formation', 'Formación')}
          </span>
          <span className="px-2 py-0.5 rounded bg-blue-600/20 border border-blue-500/40 text-blue-300 text-[11px] font-mono font-bold">
            {tx('全22種', '22 Total', '22 Total')}
          </span>
        </div>
        <div className="text-xs text-slate-400">
          {tx('選択中', 'Selected', 'Actual')}{' '}
          <span className="font-mono font-black text-white">{value}</span>
        </div>
      </div>

      {CORE_22_FORMATION_GROUPS.map(group => {
        const gLabel = language === 'en' ? group.labelEn : language === 'es' ? group.labelEs : group.labelJa;
        return (
          <div key={group.key} className="space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-bold text-slate-300 border-b border-white/[0.08] pb-1">
              <span>{gLabel}</span>
              <span className="text-slate-500 font-mono">（{group.items.length}{tx('種', '', '')}）</span>
            </div>

            <div className={`grid gap-2 ${compact ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6' : 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6'}`}>
              {group.items.map(f => {
                const active = value === f;
                const isRec = recommendedSet?.has(f);
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => onChange(f)}
                    className={`relative rounded-xl border p-2 flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-blue-600/20 border-blue-500 ring-1 ring-blue-400/50'
                        : 'bg-[#0e1420] border-white/[0.08] hover:border-white/25'
                    }`}
                  >
                    {active && (
                      <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center shadow">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    {isRec && !active && (
                      <span className="absolute top-1 left-1 text-[10px] text-amber-400 leading-none">★</span>
                    )}
                    <MiniFormationPitch formation={f} className="w-full h-16 sm:h-[72px]" />
                    <div className="text-center leading-tight min-w-0 w-full">
                      <div className="font-mono font-black text-[11px] sm:text-xs text-white truncate">
                        {f}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        {gLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};
