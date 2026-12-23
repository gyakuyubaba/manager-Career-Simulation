import React from 'react';
import { Player } from '../../types/game';
import { TrendingUp, Sparkles, Award, Star, Activity, Target, Zap } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import { GrowthTrajectoryChart, MatchRatingSparkline, StatBar } from './FootballVisuals';

interface Props {
  player: Player;
}

export const PlayerGrowthView: React.FC<Props> = ({ player }) => {
  const { tx, tr, language } = useI18n();
  const initialOvr = player.initialOvr ?? player.ovr;
  const currentExact = player.exactOvr ?? player.ovr;
  const seasonStartExact = player.seasonStartExactOvr ?? player.seasonStartOvr ?? currentExact;
  const currentOvr = player.ovr;
  const potential = player.potential ?? Math.max(player.ovr + 3, 80);

  const deltaExact = Math.round((currentExact - initialOvr) * 10) / 10;
  const seasonDeltaExact = Math.round((currentExact - seasonStartExact) * 10) / 10;
  const isGrowing = deltaExact > 0;
  const isDeclining = deltaExact < 0;

  // Sub-integer progress towards next integer OVR (0.0 to 0.9)
  const subProgress = Math.max(0, Math.min(100, Math.round(((currentExact - Math.floor(currentExact)) * 100))));
  const nextTargetOvr = Math.floor(currentExact) + 1;

  // Career Growth Phase based on age
  const getGrowthPhase = (age: number) => {
    if (age <= 21) {
      return {
        label: tx('急成長期 (Rapid Growth)', 'Rapid Growth', 'Crecimiento Rápido'),
        badge: 'bg-emerald-500/20 text-emerald-400 border-blue-500/30',
        icon: '🚀',
        desc: tx(
          '試合出場と好パフォーマンスにより爆発的に能力が伸長する黄金期です。',
          'A golden window where match minutes and strong form drive rapid attribute growth.',
          'Una etapa dorada en la que los minutos y el buen rendimiento impulsan un rápido progreso.'
        )
      };
    }
    if (age <= 25) {
      return {
        label: tx('安定成長期 (Developing)', 'Developing', 'En Desarrollo'),
        badge: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
        icon: '📈',
        desc: tx(
          '戦術眼とスキルの成熟により、着実に実力を積み上げる期間です。',
          'Tactical awareness and technical skills steadily mature season by season.',
          'La visión táctica y la técnica maduran de forma constante.'
        )
      };
    }
    if (age <= 29) {
      return {
        label: tx('全盛期・ピーク (Prime)', 'Prime Peak', 'Plenitud'),
        badge: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
        icon: '🌟',
        desc: tx(
          'フィジカルと経験が最も高い次元で融合したキャリア最高潮のステージです。',
          'Physical peak and experience combine at their highest level.',
          'Su mejor momento, combinando plenitud física y experiencia.'
        )
      };
    }
    if (age <= 32) {
      return {
        label: tx('円熟維持期 (Experienced)', 'Experienced', 'Veteranía Estable'),
        badge: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
        icon: '⚖️',
        desc: tx(
          '高い戦術理解度と老獪なプレーで能力を安定維持できる段階です。',
          'High tactical IQ and composure help maintain consistent quality.',
          'Su inteligencia táctica y oficio mantienen un rendimiento estable.'
        )
      };
    }
    return {
      label: tx('ベテラン・衰退傾向 (Veteran)', 'Veteran (Declining)', 'Veterano (Declive)'),
      badge: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
      icon: '⏳',
      desc: tx(
        '自然なフィジカル低下傾向があります。適切な休養と起用管理で長持ちさせられます。',
        'Natural physical decline has begun; smart rotation and rest will extend his peak.',
        'Comienza el declive físico natural; una buena rotación alargará su carrera.'
      )
    };
  };

  const phase = getGrowthPhase(player.age);

  // Match ratings history & recent form
  const ratings = player.matchRatingsHistory || [];
  const avgRating = ratings.length > 0 
    ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2)
    : null;

  const diffOvr = currentOvr - initialOvr;

  return (
    <div className="bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-emerald-400" />
          <h4 className="text-sm font-bold text-white uppercase tracking-wider">
            {tx('選手成長・能力開発レポート', 'Player Development Report', 'Informe de Desarrollo')}
          </h4>
        </div>
        <span className={`px-2.5 py-1 rounded-xl text-xs font-bold border flex items-center gap-1.5 self-start sm:self-auto ${phase.badge}`}>
          <span>{phase.icon}</span>
          <span>{phase.label}</span>
        </span>
      </div>

      {/* Main Growth Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Initial -> Current OVR Card */}
        <div className="bg-[#121926] border border-white/[0.08] rounded-xl p-3.5 space-y-2">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
            {tx('総合値（OVR）推移', 'OVR Progression', 'Evolución de OVR')}
          </span>
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-sm font-mono text-slate-400 line-through">
              {initialOvr}
            </span>
            <span className="text-2xl font-mono font-black text-white">
              {currentExact.toFixed(1)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`text-[11px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                seasonDeltaExact > 0
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-700/70'
                  : seasonDeltaExact < 0
                    ? 'bg-rose-950 text-rose-300 border-rose-700/70'
                    : 'bg-slate-800 text-slate-400 border-white/[0.10]'
              }`}
            >
              {tx('今季', 'Season', 'Temp.')} {seasonDeltaExact > 0 ? `+${seasonDeltaExact.toFixed(1)}` : seasonDeltaExact.toFixed(1)}
            </span>
            <span
              className={`text-[11px] font-mono font-bold px-1.5 py-0.5 rounded border ${
                isGrowing
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-700/70'
                  : isDeclining
                    ? 'bg-rose-950 text-rose-300 border-rose-700/70'
                    : 'bg-slate-800 text-slate-400 border-white/[0.10]'
              }`}
            >
              {tx('累計', 'Total', 'Total')} {deltaExact > 0 ? `+${deltaExact.toFixed(1)}` : deltaExact.toFixed(1)}
            </span>
          </div>
          <p className="text-[10px] text-slate-400">
            {tx(`今季開始 OVR ${seasonStartExact.toFixed(1)} / 初期 OVR ${initialOvr}`, `Season start ${seasonStartExact.toFixed(1)} / Initial OVR ${initialOvr}`, `Inicio temp. ${seasonStartExact.toFixed(1)} / OVR inicial ${initialOvr}`)}
          </p>
        </div>

        {/* Sub-Integer Progress Gauge to Next OVR */}
        <div className="bg-[#121926] border border-white/[0.08] rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold">
            <span className="uppercase tracking-wider">{tx('次回昇格への進捗', 'Next OVR Progress', 'Progreso al Siguiente OVR')}</span>
            <span className="font-mono text-emerald-400 font-bold">{subProgress}%</span>
          </div>
          
          {/* Progress Bar */}
          <div className="w-full bg-[#0b0f17] h-3 rounded-full overflow-hidden p-0.5 border border-white/[0.08]">
            <div 
              className="bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 h-full rounded-full transition-all duration-500 shadow-sm shadow-emerald-500/50"
              style={{ width: `${subProgress}%` }}
            />
          </div>

          <div className="flex justify-between items-center text-[10px] font-mono text-slate-400">
            <span>OVR {Math.floor(currentExact)}</span>
            <span className="text-slate-300 font-bold">{tx(`目標: OVR ${nextTargetOvr}`, `Target: OVR ${nextTargetOvr}`, `Meta: OVR ${nextTargetOvr}`)}</span>
          </div>
        </div>

        {/* Potential Ceiling Card */}
        <div className="bg-[#121926] border border-white/[0.08] rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold">
            <span className="uppercase tracking-wider">{tx('潜在ポテンシャル', 'Potential Ceiling', 'Potencial Máximo')}</span>
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-mono font-black text-amber-400">
              {potential}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              ({tx(`上限まで +${Math.max(0, potential - currentOvr)}`, `+${Math.max(0, potential - currentOvr)} left`, `+${Math.max(0, potential - currentOvr)} de margen`)})
            </span>
          </div>
          <p className="text-[10px] text-slate-400">
            {potential >= 88
              ? tx('世界最高峰のワールドクラス素質', 'World-class generational ceiling', 'Talento de clase mundial')
              : potential >= 82
              ? tx('トップリーグ主力級の器', 'Top-league starter caliber', 'Calibre de titular en liga top')
              : tx('安定したクラブの即戦力', 'Reliable first-team contributor', 'Jugador fiable para el primer equipo')}
          </p>
        </div>
      </div>

      {/* Growth Trajectory Curve */}
      <div className="bg-[#121926]/90 border border-white/[0.08] rounded-xl p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-300">
          <span>{tx('キャリアOVR成長曲線（実績 & 将来予測）', 'OVR Growth Trajectory (Realized & Projected)', 'Curva de Progresión de OVR')}</span>
          <div className="flex items-center gap-3 text-[10px] font-mono text-slate-400">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" />
              {tx('実績', 'Actual', 'Real')}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-0.5 border-t border-dashed border-sky-400 inline-block" />
              {tx('予測', 'Projected', 'Proyección')}
            </span>
          </div>
        </div>
        <GrowthTrajectoryChart
          initialOvr={initialOvr}
          currentOvr={currentOvr}
          exactOvr={currentExact}
          potential={potential}
          age={player.age}
          language={language}
        />
      </div>

      {/* Match Ratings & Recent Form Influence */}
      <div className="bg-[#121926]/90 border border-white/[0.08] rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span>{tx('直近公式戦の評価点推移 (評価点が高いほど成長が加速)', 'Recent Match Ratings (Higher ratings boost growth)', 'Valoraciones Recientes (Mejores notas aceleran el progreso)')}</span>
          </div>
          {avgRating && (
            <span className="text-xs font-mono font-bold text-cyan-300 bg-cyan-950 px-2 py-0.5 rounded border border-cyan-800">
              {tx(`平均採点: ★ ${avgRating}`, `Avg Rating: ★ ${avgRating}`, `Nota Media: ★ ${avgRating}`)}
            </span>
          )}
        </div>

        {ratings.length > 0 ? (
          <div className="space-y-2.5">
            <div className="bg-[#0e1420]/75 border border-white/[0.07] rounded-xl p-2.5">
              <MatchRatingSparkline ratings={ratings} />
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {ratings.slice(-10).map((score, idx) => {
                const isGreat = score >= 7.5;
                const isPoor = score <= 6.0;
                return (
                  <div 
                    key={idx}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold border transition-all tabular-nums ${
                      isGreat 
                        ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/80' 
                        : isPoor
                          ? 'bg-rose-950/80 text-rose-300 border-rose-700/80'
                          : 'bg-[#0b0f17] text-slate-300 border-white/[0.08]'
                    }`}
                    title={tx(`第${idx + 1}試合: 評価点 ${score.toFixed(1)}`, `Match ${idx + 1}: Rating ${score.toFixed(1)}`, `Partido ${idx + 1}: Nota ${score.toFixed(1)}`)}
                  >
                    {score.toFixed(1)}
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 italic">
              {tx(
                '※ 平均採点7.5以上を継続すると「好調ボーナス（成長スピード大幅加速）」が自動付与されます。',
                '* Maintaining an average rating of 7.5+ grants a Form Bonus that significantly boosts growth.',
                '* Mantener una nota media de 7.5+ otorga una bonificación de forma que acelera el crecimiento.'
              )}
            </p>
          </div>
        ) : (
          <div className="text-xs text-slate-400 bg-[#0e1420]/65 p-2.5 rounded-lg border border-white/[0.07]">
            {tx(
              '公式戦の採点データがまだ蓄積されていません。試合に出場させて活躍させることで、OVRが実戦経験を通じて上昇します。',
              'No official match ratings recorded yet. Playing well in competitive fixtures will grow his OVR.',
              'Aún no hay notas de partidos oficiales. Jugar y rendir bien en partidos hará subir su OVR.'
            )}
          </div>
        )}
      </div>

      {/* Attributes Growth Delta */}
      <div className="bg-[#121926]/90 border border-white/[0.08] rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-300">
          <div className="flex items-center gap-1.5">
            <Target className="w-4 h-4 text-emerald-400" />
            <span>{tx('主要能力パラメータ成長内訳', 'Key Attributes Breakdown', 'Desglose de Atributos Clave')}</span>
          </div>
          <span className="text-[10px] text-slate-400 font-mono">
            {diffOvr !== 0
              ? tx(`総合差分: ${diffOvr > 0 ? `+${diffOvr}` : diffOvr}`, `Net OVR: ${diffOvr > 0 ? `+${diffOvr}` : diffOvr}`, `Dif. OVR: ${diffOvr > 0 ? `+${diffOvr}` : diffOvr}`)
              : tx('現在基準値', 'Baseline', 'Valor Base')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
          {[
            { key: 'PAC', label: tx('PAC · スピード', 'PAC · Pace', 'RIT · Ritmo'), val: player.pace },
            { key: 'SHO', label: tx('SHO · 決定力', 'SHO · Shooting', 'TIR · Tiro'), val: player.shooting },
            { key: 'PAS', label: tx('PAS · パス', 'PAS · Passing', 'PAS · Pase'), val: player.passing },
            { key: 'DRI', label: tx('DRI · ドリブル', 'DRI · Dribbling', 'REG · Regate'), val: player.dribbling },
            { key: 'DEF', label: tx('DEF · 守備力', 'DEF · Defending', 'DEF · Defensa'), val: player.defending },
            { key: 'PHY', label: tx('PHY · フィジカル', 'PHY · Physical', 'FIS · Físico'), val: player.physical }
          ].map(attr => (
            <StatBar
              key={attr.key}
              label={attr.label}
              value={attr.val}
              delta={diffOvr !== 0 ? diffOvr : undefined}
            />
          ))}
        </div>
      </div>

      {/* Skill Progression & Market Value History Summary */}
      {(player.skillHistory && player.skillHistory.length > 0) && (
        <div className="bg-[#121926]/90 border border-white/[0.08] rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300">
            <div className="flex items-center gap-1.5">
              <Award className="w-4 h-4 text-purple-400" />
              <span>{tx('スキル習得・習熟・衰退ログ', 'Skill Progression Log', 'Historial de Habilidades')}</span>
            </div>
            <span className="text-[10px] font-mono text-slate-400">{tx(`${player.skillHistory.length}件`, `${player.skillHistory.length}`, `${player.skillHistory.length}`)}</span>
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {player.skillHistory.slice(0, 6).map((sh, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 text-[11px] p-2 rounded-lg bg-[#0b0f17] border border-white/[0.07]">
                <div className="min-w-0">
                  <span className={`font-bold ${
                    sh.action === 'declined' ? 'text-rose-400' : sh.action === 'acquired' ? 'text-emerald-400' : 'text-cyan-300'
                  }`}>
                    {tr(sh.skillName)}
                  </span>
                  <span className="text-slate-400 ml-1.5">{tr(sh.reason)}</span>
                </div>
                <span className="text-[10px] font-mono text-slate-500 shrink-0 tabular-nums">{sh.date}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {(player.marketValueHistory && player.marketValueHistory.length > 0) && (
        <div className="bg-[#121926]/90 border border-white/[0.08] rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300">
            <div className="flex items-center gap-1.5">
              <Star className="w-4 h-4 text-emerald-400" />
              <span>{tx('市場価値変動履歴', 'Market Value History', 'Historial de Valor de Mercado')}</span>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-400 tabular-nums">
              {tx('現在', 'Now', 'Actual')} €{((player.marketValue ?? 0) / 1000000).toFixed(1)}M
            </span>
          </div>
          <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
            {player.marketValueHistory.slice(-5).reverse().map((mv, idx) => (
              <div key={idx} className="flex items-center justify-between text-[11px] p-2 rounded-lg bg-[#0b0f17] border border-white/[0.07]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] font-mono text-slate-500 shrink-0 tabular-nums">{mv.date}</span>
                  <span className="text-slate-300 truncate">{tr(mv.reason)}</span>
                </div>
                <span className="font-mono font-bold text-emerald-300 shrink-0 tabular-nums">
                  €{((mv.value ?? 0) / 1000000).toFixed(1)}M
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Coaching Advice */}
      <div className="p-3 bg-[#121926]/60 border border-white/[0.07] rounded-xl flex items-start gap-2.5">
        <Zap className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 space-y-1">
          <span className="font-bold text-amber-300 block">{tx('監督・育成スタッフ寸評:', 'Coaching Staff Report:', 'Informe del Cuerpo Técnico:')}</span>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            {phase.desc}{' '}
            {(player.fatigue ?? 0) >= 55
              ? tx(
                  '現在疲労が蓄積しているため、1試合休養を挟むことでコンディション低下を防ぎ、安定した成長曲線を維持できます。',
                  'Fatigue is accumulating; resting him for a match will prevent condition drops and sustain his growth curve.',
                  'Está acumulando fatiga; darle un partido de descanso evitará caídas físicas y mantendrá su progresión.'
                )
              : tx(
                  '現在フィジカル状態は良好で、積極的な試合出場が能力値の伸長に最も効果的です。',
                  'Physical condition is solid, and regular match minutes remain the best catalyst for his development.',
                  'Su estado físico es óptimo y jugar con regularidad es lo más efectivo para su crecimiento.'
                )}
          </p>
        </div>
      </div>
    </div>
  );
};
