import React from 'react';
import { RotateCcw, Sliders } from 'lucide-react';
import { ManagerTacticalSliders, TeamTactics } from '../../types/game';
import {
  computeTacticalSliderEffects,
  getInstructionAnchorSliders,
  resolveEffectiveSliders,
  syncInstructionsFromSliders
} from '../../engine/tacticsSliders';
import { useI18n } from '../../i18n/LanguageContext';

interface Props {
  tactics: TeamTactics;
  onChange: (nextTactics: TeamTactics) => void;
  compact?: boolean;
  title?: string;
  className?: string;
}

export const TacticalSlidersPanel: React.FC<Props> = ({
  tactics,
  onChange,
  compact = false,
  title,
  className = ''
}) => {
  const { tx } = useI18n();
  const sliders = resolveEffectiveSliders(tactics);
  const eff = computeTacticalSliderEffects(sliders);

  const sliderTag = (val: number, low: string, mid: string, high: string) =>
    val < 40 ? low : val > 65 ? high : mid;

  const pctDelta = (mult: number) => {
    const d = Math.round((mult - 1) * 100);
    return `${d >= 0 ? '+' : ''}${d}%`;
  };

  const updateSlider = (key: keyof ManagerTacticalSliders, val: number) => {
    const nextSliders: ManagerTacticalSliders = { ...sliders, [key]: val };
    const syncedInstructions = syncInstructionsFromSliders(nextSliders, tactics.instructions);
    onChange({
      ...tactics,
      philosophyAligned: false,
      isCustomTactics: true,
      sliders: nextSliders,
      instructions: syncedInstructions
    });
  };

  const handleReset = () => {
    const anchor = getInstructionAnchorSliders(tactics.instructions);
    onChange({
      ...tactics,
      philosophyAligned: false,
      isCustomTactics: true,
      sliders: anchor
    });
  };

  const sliderDefs: Array<{
    key: keyof ManagerTacticalSliders;
    label: string;
    tag: string;
    hint: string;
  }> = [
    {
      key: 'defensiveLine',
      label: tx('守備ライン', 'Defensive Line', 'Línea Defensiva'),
      tag: sliderTag(sliders.defensiveLine, tx('低め', 'Deep', 'Baja'), tx('標準', 'Mid', 'Media'), tx('高め', 'High', 'Alta')),
      hint: tx('高＝押し上げ・支配率↑ / 低＝裏ケア・堅守↑', 'Higher = press & possession; Lower = compact block', 'Alta = posesión; Baja = bloque compacto')
    },
    {
      key: 'pressIntensity',
      label: tx('プレス強度', 'Press Intensity', 'Presión'),
      tag: sliderTag(sliders.pressIntensity, tx('控えめ', 'Low', 'Baja'), tx('標準', 'Mid', 'Media'), tx('激しい', 'High', 'Alta')),
      hint: tx('高＝奪取力↑ / 消耗・ファウル・怪我リスク↑', 'Higher = recovery; more drain, fouls & injury risk', 'Alta = recuperación; más desgaste y faltas')
    },
    {
      key: 'buildUp',
      label: tx('ビルドアップ', 'Build-Up', 'Salida'),
      tag: sliderTag(sliders.buildUp, tx('ショート', 'Short', 'Corto'), tx('バランス', 'Mixed', 'Mixto'), tx('ロング', 'Long', 'Largo')),
      hint: tx('低＝パス数・支配率↑ / 高＝速攻威力↑', 'Low = passes & possession; High = direct counters', 'Bajo = posesión; Alto = contraataque')
    },
    {
      key: 'attackingWidth',
      label: tx('攻撃の幅', 'Attacking Width', 'Amplitud'),
      tag: sliderTag(sliders.attackingWidth, tx('中央重視', 'Narrow', 'Estrecha'), tx('標準', 'Mid', 'Media'), tx('ワイド', 'Wide', 'Amplia')),
      hint: tx('高＝CK・サイドアシスト↑ / 低＝中央支配↑', 'Wide = corners & wing assists; Narrow = central play', 'Amplia = córners; Estrecha = juego interior')
    },
    {
      key: 'tempo',
      label: tx('テンポ', 'Tempo', 'Ritmo'),
      tag: sliderTag(sliders.tempo, tx('遅攻', 'Slow', 'Lento'), tx('標準', 'Mid', 'Medio'), tx('速攻', 'Fast', 'Rápido')),
      hint: tx('高＝好機数↑・消耗↑ / 低＝パス精度・省エネ↑', 'Fast = chances & drain; Slow = control & accuracy', 'Rápido = ocasiones; Lento = precisión')
    }
  ];

  const effectChips = [
    {
      label: tx('ポゼッション', 'Possession', 'Posesión'),
      val: `${eff.possessionBonus >= 0 ? '+' : ''}${eff.possessionBonus.toFixed(1)}%`,
      good: eff.possessionBonus >= 0
    },
    { label: tx('攻撃力', 'Attack', 'Ataque'), val: pctDelta(eff.attackMult), good: eff.attackMult >= 1 },
    { label: tx('守備力', 'Defense', 'Defensa'), val: pctDelta(eff.defenseMult), good: eff.defenseMult >= 1 },
    { label: tx('試合テンポ', 'Pace', 'Ritmo'), val: pctDelta(eff.tempoPaceMult), good: eff.tempoPaceMult >= 1 },
    { label: tx('速攻威力', 'Counter', 'Contra'), val: pctDelta(eff.counterDangerMult), good: eff.counterDangerMult >= 1 },
    {
      label: tx('パス精度', 'Pass Acc', 'Precisión'),
      val: `${eff.passAccuracyDelta >= 0 ? '+' : ''}${eff.passAccuracyDelta.toFixed(1)}%`,
      good: eff.passAccuracyDelta >= 0
    },
    { label: tx('コーナー', 'Corners', 'Córners'), val: pctDelta(eff.cornerRateMult), good: eff.cornerRateMult >= 1 },
    { label: tx('ファウル', 'Fouls', 'Faltas'), val: pctDelta(eff.foulRateMult), good: eff.foulRateMult <= 1 },
    { label: tx('体力消耗', 'Drain', 'Desgaste'), val: pctDelta(eff.fatigueMult), good: eff.fatigueMult <= 1 }
  ];

  return (
    <div
      className={`rounded-2xl bg-[#0e1420] border border-white/[0.08] ${
        compact ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-4'
      } ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sliders className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span className={`${compact ? 'text-xs' : 'text-xs sm:text-sm'} font-bold text-white truncate`}>
            {title || tx('戦術スライダー（試合内容・疲労・スタッツに連動）', 'Tactical Sliders (Live Match Impact)', 'Sliders Tácticos (Impacto en Partido)')}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] font-mono text-slate-400 tabular-nums">10–95</span>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[10px] font-bold text-slate-300 hover:text-white cursor-pointer transition-colors"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            {tx('標準に戻す', 'Reset', 'Restablecer')}
          </button>
        </div>
      </div>

      <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
        {sliderDefs.map(sl => (
          <div key={sl.key} className="space-y-0.5">
            <div className="grid grid-cols-[84px_1fr_76px] sm:grid-cols-[96px_1fr_84px] items-center gap-2.5 sm:gap-3 text-xs">
              <span className="text-slate-200 font-bold truncate">{sl.label}</span>
              <input
                type="range"
                min={10}
                max={95}
                value={sliders[sl.key]}
                onChange={e => updateSlider(sl.key, Number(e.target.value))}
                className="w-full accent-blue-500 cursor-pointer h-2"
              />
              <span className="font-mono font-bold text-right text-white whitespace-nowrap tabular-nums">
                {sliders[sl.key]}{' '}
                <span className="text-[10px] text-blue-300 font-sans font-semibold">{sl.tag}</span>
              </span>
            </div>
            {!compact && (
              <div className="text-[10px] text-slate-500 pl-0 sm:pl-[108px]">{sl.hint}</div>
            )}
          </div>
        ))}
      </div>

      <div
        className={`pt-2.5 border-t border-white/[0.06] grid gap-1.5 ${
          compact ? 'grid-cols-3 sm:grid-cols-5 lg:grid-cols-9' : 'grid-cols-3 sm:grid-cols-5 lg:grid-cols-9'
        }`}
      >
        {effectChips.map(ch => (
          <div
            key={ch.label}
            className="rounded-lg bg-[#121926] border border-white/[0.06] px-1.5 py-1 text-center"
          >
            <div className="text-[9px] text-slate-400 truncate">{ch.label}</div>
            <div
              className={`font-mono font-bold text-[11px] tabular-nums mt-0.5 ${
                ch.val === '+0%' || ch.val === '+0.0%'
                  ? 'text-slate-300'
                  : ch.good
                    ? 'text-green-400'
                    : 'text-amber-300'
              }`}
            >
              {ch.val}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
