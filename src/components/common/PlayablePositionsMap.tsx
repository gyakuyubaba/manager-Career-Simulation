import React from 'react';
import { Player, Position } from '../../types/game';
import { getPlayablePositionsWithGrades, PlayablePositionGrade, calculatePlayerPositionProficiency } from '../../data/playerPositionsHelper';
import { Shield, Info } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';

interface Props {
  player: Player;
  compact?: boolean;
}

// Coordinate mapping for visual mini-pitch (0 to 100%)
const PITCH_POSITIONS: Record<Position, { x: number; y: number }> = {
  GK: { x: 50, y: 88 },
  CB: { x: 50, y: 72 },
  LB: { x: 18, y: 68 },
  RB: { x: 82, y: 68 },
  LWB: { x: 14, y: 52 },
  RWB: { x: 86, y: 52 },
  CDM: { x: 50, y: 56 },
  CM: { x: 50, y: 44 },
  CAM: { x: 50, y: 32 },
  LM: { x: 18, y: 40 },
  RM: { x: 82, y: 40 },
  LW: { x: 22, y: 22 },
  RW: { x: 78, y: 22 },
  CF: { x: 50, y: 22 },
  ST: { x: 50, y: 12 }
};

export const PlayablePositionsMap: React.FC<Props> = ({ player, compact = false }) => {
  const { tx, tr } = useI18n();
  const playableList = getPlayablePositionsWithGrades(player);
  const positionGradeMap = new Map<Position, PlayablePositionGrade>();
  playableList.forEach(item => positionGradeMap.set(item.position, item));

  return (
    <div className={`bg-slate-950/80 border border-slate-800 rounded-2xl ${compact ? 'p-3 space-y-3' : 'p-4 space-y-4'}`}>
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-2 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-400" />
          <h4 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider">
            {tx('守れるポジション・適性', 'Playable Positions', 'Posiciones Aptas')}
          </h4>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> {tx('◎本職', '◎Nat', '◎Nat')}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-cyan-400" /> {tx('○適性', '○Sec', '○Sec')}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400" /> {tx('△可', '△Cov', '△Adapt')}
          </span>
        </div>
      </div>

      {/* Mini Pitch & Detailed Badges Split */}
      <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-12' : 'md:grid-cols-12'} gap-3 items-center`}>
        
        {/* Tactical Mini Pitch */}
        <div className={`${compact ? 'sm:col-span-5 max-w-[170px]' : 'md:col-span-5 max-w-[240px]'} relative w-full aspect-[4/5] mx-auto rounded-xl border border-emerald-500/30 bg-emerald-950/40 p-2 shadow-inner overflow-hidden select-none`}>
          {/* Pitch lines SVG */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-25" xmlns="http://www.w3.org/2000/svg">
            <rect x="6%" y="5%" width="88%" height="90%" fill="none" stroke="#fff" strokeWidth="1.5" />
            <line x1="6%" y1="50%" x2="94%" y2="50%" stroke="#fff" strokeWidth="1.5" />
            <circle cx="50%" cy="50%" r="16%" fill="none" stroke="#fff" strokeWidth="1.5" />
            <rect x="25%" y="5%" width="50%" height="16%" fill="none" stroke="#fff" strokeWidth="1.5" />
            <rect x="25%" y="79%" width="50%" height="16%" fill="none" stroke="#fff" strokeWidth="1.5" />
          </svg>

          {/* Interactive Position Dots on Pitch */}
          {(Object.entries(PITCH_POSITIONS) as [Position, { x: number; y: number }][]).map(([pos, coords]) => {
            const gradeInfo = positionGradeMap.get(pos);
            const isPrimary = gradeInfo?.grade === 'S';
            const isSecondary = gradeInfo?.grade === 'A';
            const isRelated = gradeInfo?.grade === 'B';

            return (
              <div
                key={pos}
                style={{
                  position: 'absolute',
                  left: `${coords.x}%`,
                  top: `${coords.y}%`,
                  transform: 'translate(-50%, -50%)'
                }}
                className={`transition-all duration-200 z-10 flex items-center justify-center ${
                  isPrimary
                    ? `${compact ? 'w-6 h-6 text-[8px]' : 'w-7 h-7 text-[10px]'} rounded-full bg-emerald-500 text-slate-950 font-black shadow-lg shadow-emerald-500/50 ring-2 ring-emerald-300 scale-110`
                    : isSecondary
                      ? `${compact ? 'w-5 h-5 text-[7px]' : 'w-6 h-6 text-[9px]'} rounded-full bg-cyan-500 text-slate-950 font-black shadow-md shadow-cyan-500/40 ring-1 ring-cyan-200`
                      : isRelated
                        ? `${compact ? 'w-4 h-4 text-[7px]' : 'w-5 h-5 text-[8px]'} rounded-full bg-amber-500/90 text-slate-950 font-bold opacity-90 ring-1 ring-amber-300`
                        : 'w-3.5 h-3.5 rounded-full bg-slate-800/40 text-slate-600 font-mono text-[6px] border border-slate-700/30'
                }`}
                title={gradeInfo ? `${pos}: ${tr(gradeInfo.label)}` : pos}
              >
                {pos}
              </div>
            );
          })}
        </div>

        {/* Playable Positions List */}
        <div className={`${compact ? 'sm:col-span-7' : 'md:col-span-7'} space-y-2`}>
          {!compact && (
            <div className="text-[11px] text-slate-400 font-medium">
              {tx('実戦起用可能なポジションと適性判定:', 'Usable match positions & tactical familiarity:', 'Posiciones utilizables y familiaridad táctica:')}
            </div>
          )}

          <div className={`grid grid-cols-1 ${compact ? '' : 'sm:grid-cols-2'} gap-1.5 max-h-52 overflow-y-auto pr-1 scrollbar-thin`}>
            {playableList.map((item) => {
              const profValue = calculatePlayerPositionProficiency(player, item.position);
              const profPct = Math.round(profValue * 100);
              const growthProgress = player.positionProficiencyProgress?.[item.position];
              const effectiveOvr = Math.max(40, Math.round(player.ovr * profValue));

              const badgeColor = item.grade === 'S'
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : item.grade === 'A'
                  ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                  : 'bg-amber-500/20 border-amber-500/40 text-amber-300';

              return (
                <div
                  key={item.position}
                  className={`p-2.5 rounded-xl border flex flex-col gap-1.5 text-xs transition-colors ${
                    item.grade === 'S'
                      ? 'bg-emerald-950/30 border-emerald-500/40'
                      : item.grade === 'A'
                        ? 'bg-slate-900 border-cyan-500/30'
                        : 'bg-slate-900/70 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`px-2 py-0.5 rounded font-mono font-black text-xs border shrink-0 ${badgeColor}`}>
                        {item.symbol} {item.position === 'CF' ? tx('CF (シャドー)', 'CF (SS)', 'CF (MP)') : item.position}
                      </span>
                      <div className="truncate">
                        <span className="text-[11px] font-bold text-white block truncate">{tr(item.category)}</span>
                        <span className="text-[10px] text-slate-400 block truncate">{tr(item.label)}</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0 ml-2">
                      <span className="text-[10px] text-slate-400 block font-mono tabular-nums">{tx(`適性 ${profPct}%`, `Fit ${profPct}%`, `Adec. ${profPct}%`)}</span>
                      <span className={`font-mono font-bold text-xs tabular-nums ${
                        effectiveOvr >= 80 ? 'text-amber-400' : effectiveOvr >= 74 ? 'text-emerald-400' : 'text-slate-300'
                      }`}>
                        {tx('実効', 'Eff.', 'Efect.')} {effectiveOvr}
                      </span>
                    </div>
                  </div>
                  {item.grade !== 'S' && growthProgress !== undefined && growthProgress > 0 && (
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between text-[9px] text-cyan-300 font-mono tabular-nums">
                        <span>{tx('習熟度成長', 'Familiarity Growth', 'Progreso de Familiaridad')}</span>
                        <span>+{growthProgress.toFixed(1)}</span>
                      </div>
                      <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full bg-cyan-400" style={{ width: `${Math.min(100, growthProgress)}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="text-[10px] text-slate-500 pt-1 flex items-center gap-1.5">
            <Info className="w-3 h-3 text-slate-400 shrink-0" />
            <span>{tx('本職外での起用を続けるとサブポジション適性が段階的に向上します（本職適性100%は維持）。', 'Playing out of position gradually improves secondary familiarity (natural 100% is preserved).', 'Jugar fuera de posición mejora gradualmente la familiaridad secundaria (el 100% natural se mantiene).')}</span>
          </div>
        </div>

      </div>
    </div>
  );
};
