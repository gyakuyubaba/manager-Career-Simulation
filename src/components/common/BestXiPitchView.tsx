import React from 'react';
import { FormationName, LeagueBestXiSnapshot, Position, SeasonSummaryAwardPlayer } from '../../types/game';
import { FORMATION_TEMPLATES } from '../../engine/tacticsEngine';
import { Crown } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import { formatPlayerShortName } from '../../utils/playerNameFormat';

interface Props {
  snapshot: LeagueBestXiSnapshot;
  seasonLabel?: string;
}

const getPosColorClass = (pos: Position): string => {
  if (pos === 'GK') return 'text-amber-300';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'text-blue-300';
  if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(pos)) return 'text-green-300';
  return 'text-red-300';
};

export const BestXiPitchView: React.FC<Props> = ({ snapshot, seasonLabel }) => {
  const { tx, tr, language, localizePlayer } = useI18n();
  const formation: FormationName = FORMATION_TEMPLATES[snapshot.formation] ? snapshot.formation : '4-3-3';
  const slots = FORMATION_TEMPLATES[formation];
  const players: SeasonSummaryAwardPlayer[] = snapshot.players || [];

  // Match each player to its exact template slot coordinate without overlap
  const placedPlayers = players.slice(0, 11).map((p, idx) => {
    const slot = slots[idx] || { position: p.slotPosition || p.position, pitchX: 50, pitchY: 50 };
    return {
      player: p,
      slotPos: p.slotPosition || slot.position,
      x: slot.pitchX,
      y: slot.pitchY,
      isMvp: Boolean(p.isMvp || (snapshot.mvpPlayerId && p.playerId === snapshot.mvpPlayerId))
    };
  });

  const mvpPlayer = placedPlayers.find(item => item.isMvp)?.player;

  return (
    <div className="space-y-4">
      {/* Header metadata strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0e1420] border border-white/[0.08] px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {seasonLabel && (
            <span className="font-mono font-bold text-slate-400">{seasonLabel}</span>
          )}
          <span className="font-bold text-white truncate">{tr(snapshot.leagueName)}</span>
          <span className="px-2 py-0.5 rounded bg-blue-600/20 border border-blue-500/40 font-mono font-bold text-blue-300 text-[11px]">
            {formation}
          </span>
          <span className="text-[11px] text-slate-400 font-mono">
            {placedPlayers.length}/11
          </span>
        </div>
        {mvpPlayer && (
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 shrink-0">
            <Crown className="w-3.5 h-3.5 text-amber-400" />
            <span>MVP: {localizePlayer(mvpPlayer.playerName)}</span>
          </div>
        )}
      </div>

      {/* Pitch Diagram */}
      <div className="fm-pitch-surface relative w-full aspect-[4/4.8] sm:aspect-[16/11] max-h-[540px] rounded-2xl overflow-hidden border border-white/[0.12] bg-[#124a2d] shadow-2xl select-none">
        {/* Turf Stripes */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(255,255,255,0.035) 0%, rgba(255,255,255,0.035) 10%, rgba(0,0,0,0.03) 10%, rgba(0,0,0,0.03) 20%)'
          }}
        />
        {/* Pitch Markings SVG */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <rect x="2" y="2" width="96" height="96" rx="1.5" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="0.6" />
          <line x1="2" y1="50" x2="98" y2="50" stroke="rgba(255,255,255,0.32)" strokeWidth="0.6" />
          <circle cx="50" cy="50" r="10.5" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="0.6" />
          <circle cx="50" cy="50" r="0.9" fill="rgba(255,255,255,0.45)" />
          {/* Top penalty box */}
          <rect x="22" y="2" width="56" height="15" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="0.6" />
          <rect x="35" y="2" width="30" height="6" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.55" />
          {/* Bottom penalty box */}
          <rect x="22" y="83" width="56" height="15" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="0.6" />
          <rect x="35" y="92" width="30" height="6" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.55" />
        </svg>

        {/* 11 Player Cards */}
        {placedPlayers.map(({ player: p, slotPos, x, y, isMvp }, idx) => {
          const ratingLabel = p.avgRating > 0 ? p.avgRating.toFixed(2) : '-';
          const clampedX = Math.max(10, Math.min(90, x));
          const clampedY = Math.max(9, Math.min(91, y));
          return (
            <div
              key={`${p.playerId}_${slotPos}_${idx}`}
              style={{
                left: `${clampedX}%`,
                top: `${clampedY}%`,
                transform: 'translate(-50%, -50%)'
              }}
              className="absolute z-10 flex flex-col items-center"
            >
              <div
                className={`relative rounded-lg px-1.5 py-1 sm:px-2 sm:py-1.5 min-w-[66px] sm:min-w-[92px] max-w-[82px] sm:max-w-[116px] text-center backdrop-blur-sm shadow-lg border transition-transform ${
                  isMvp
                    ? 'bg-[#1a1a10]/95 border-amber-400 ring-1 ring-amber-400/60'
                    : 'bg-[#0b1220]/92 border-white/[0.18]'
                }`}
              >
                {isMvp && (
                  <span
                    className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-mono font-black text-[8px] sm:text-[9px] leading-none flex items-center gap-0.5 shadow"
                    title="MVP"
                  >
                    <Crown className="w-2.5 h-2.5 fill-slate-950" />
                    MVP
                  </span>
                )}

                {/* Top row: slot pos + shirt # */}
                <div className="flex items-center justify-between gap-1 text-[8px] sm:text-[9px] font-mono leading-none mb-0.5">
                  <span className={`font-black ${getPosColorClass(slotPos)}`}>{slotPos}</span>
                  <span className="text-slate-300 font-bold">
                    {p.shirtNumber && p.shirtNumber > 0 ? `#${p.shirtNumber}` : '--'}
                  </span>
                </div>

                {/* Player Name */}
                <div className="text-[9.5px] sm:text-[11px] font-extrabold text-white truncate leading-tight">
                  {formatPlayerShortName(p.playerName, language)}
                </div>

                {/* Club Name */}
                <div className="text-[8px] sm:text-[9px] text-slate-400 truncate leading-tight mt-0.5">
                  {tr(p.clubName)}
                </div>

                {/* Bottom row: OVR & Avg Rating */}
                <div className="mt-1 pt-0.5 border-t border-white/[0.1] flex items-center justify-between gap-1 text-[8px] sm:text-[9px] font-mono tabular-nums leading-none">
                  <span className="text-slate-300">
                    OVR <span className="text-white font-black">{p.ovr}</span>
                  </span>
                  <span className={`font-black ${isMvp ? 'text-amber-300' : 'text-blue-300'}`}>
                    {ratingLabel}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Criteria Note */}
      <div className="text-[11px] text-slate-400 px-1">
        <span className="font-bold text-slate-300 mr-1.5">{tx('選出基準:', 'Criteria:', 'Criterio:')}</span>
        <span>{snapshot.criteria}</span>
      </div>

      {/* Detailed Table */}
      <div className="rounded-xl bg-[#0e1420] border border-white/[0.08] overflow-x-auto">
        <table className="w-full text-xs min-w-[520px]">
          <thead>
            <tr className="border-b border-white/[0.08] text-[10px] font-bold text-slate-400 text-left">
              <th className="py-2.5 px-3">{tx('位置', 'Pos')}</th>
              <th className="py-2.5 px-3">{tx('選手', 'Player')}</th>
              <th className="py-2.5 px-3">{tx('所属', 'Club')}</th>
              <th className="py-2.5 px-2 text-right font-mono">OVR</th>
              <th className="py-2.5 px-2 text-right">{tx('出場(リーグ)', 'Apps (League)', 'PJ (Liga)')}</th>
              <th className="py-2.5 px-2 text-right">{tx('得点', 'G')}</th>
              <th className="py-2.5 px-2 text-right">{tx('A', 'A')}</th>
              <th className="py-2.5 px-3 text-right">{tx('平均評価', 'Rating')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">
            {placedPlayers.map(({ player: p, slotPos, isMvp }, idx) => (
              <tr
                key={`tbl_${p.playerId}_${idx}`}
                className={isMvp ? 'bg-amber-400/[0.07]' : 'hover:bg-white/[0.02]'}
              >
                <td className="py-2 px-3 font-mono font-black">
                  <span className={getPosColorClass(slotPos)}>{slotPos}</span>
                </td>
                <td className="py-2 px-3">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-slate-500">
                      {p.shirtNumber && p.shirtNumber > 0 ? `#${p.shirtNumber}` : '--'}
                    </span>
                    <span className="font-bold text-white whitespace-nowrap">{localizePlayer(p.playerName)}</span>
                    {isMvp && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-mono font-black leading-none shrink-0">
                        MVP
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-2 px-3 text-slate-300 whitespace-nowrap">{tr(p.clubName)}</td>
                <td className="py-2 px-2 text-right font-mono font-bold text-slate-200 tabular-nums">{p.ovr}</td>
                <td className="py-2 px-2 text-right font-mono text-slate-300 tabular-nums">{p.appearances}</td>
                <td className="py-2 px-2 text-right font-mono text-slate-200 tabular-nums">{p.goals}</td>
                <td className="py-2 px-2 text-right font-mono text-slate-200 tabular-nums">{p.assists}</td>
                <td className={`py-2 px-3 text-right font-mono font-black tabular-nums ${isMvp ? 'text-amber-300' : 'text-blue-300'}`}>
                  {p.avgRating > 0 ? p.avgRating.toFixed(2) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
