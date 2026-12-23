import React from 'react';
import { GameWorldState } from '../types/game';
import { useI18n } from '../i18n/LanguageContext';
import { ChevronRight } from 'lucide-react';
import stadiumBackdrop from '../assets/images/stadium_night_backdrop_1798029750299.jpg';

interface Props {
  savedState: GameWorldState | null;
  savedLeagueRank?: number | null;
  savedMatchday?: number | null;
  onNewCareer: () => void;
  onContinueCareer: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<Props> = ({
  savedState,
  savedLeagueRank,
  savedMatchday,
  onNewCareer,
  onContinueCareer,
  onOpenSettings
}) => {
  const { tx, tr } = useI18n();
  const savedClub = savedState?.userClubId ? savedState.clubs[savedState.userClubId] : null;
  const hasActiveSave = Boolean(savedState);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0b0f17] text-slate-100 flex flex-col">
      {/* Moody night stadium photograph backdrop */}
      <div
        className="absolute inset-0 bg-cover bg-center scale-[1.02]"
        style={{ backgroundImage: `url(${stadiumBackdrop})` }}
        aria-hidden="true"
      />
      {/* Deep navy scrim for crisp readability */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(11,15,23,0.72) 0%, rgba(11,15,23,0.58) 38%, rgba(11,15,23,0.92) 78%, rgba(11,15,23,0.98) 100%)'
        }}
        aria-hidden="true"
      />

      {/* Content */}
      <div className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-5 sm:px-10 py-10 sm:py-16 flex flex-col justify-between">
        {/* Top Season Stamp */}
        <div className="flex items-center justify-between gap-4">
          <div className="inline-flex items-center px-3 py-1.5 rounded border border-white/15 bg-[#0b0f17]/70 backdrop-blur-sm">
            <span className="text-xs font-bold tracking-[0.14em] text-slate-100 font-mono">
              2026/27 SEASON
            </span>
          </div>
          <div className="text-xs text-slate-400 font-mono hidden sm:block">
            J1 · J2 · J3 · EUROPE TOP 5
          </div>
        </div>

        {/* Center/Lower Hero Title + Menu Stack */}
        <div className="my-auto py-10 sm:py-14 max-w-xl">
          <p className="text-xs sm:text-sm font-bold tracking-[0.28em] text-blue-400 uppercase font-mono mb-3">
            MANAGER CAREER SIMULATION
          </p>
          <div className="h-[3px] w-44 sm:w-64 bg-blue-500 rounded-full mb-5" />

          <h1 className="text-4xl sm:text-6xl font-black text-white tracking-tight leading-[1.08]">
            {tx('監督キャリア', 'Manager Career', 'Carrera de DT')}
          </h1>
          <div className="h-[3px] w-16 bg-blue-500 rounded-full mt-5 mb-5" />
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-md">
            {tx(
              '監督として生き残れ。解任か、名将かは、あなたの采配次第。',
              'Lead your club through tactics, transfers, and matchdays. Your decisions decide your legacy.',
              'Lidera tu club con táctica, fichajes y partidos. Tus decisiones definen tu legado.'
            )}
          </p>

          {/* Menu Buttons */}
          <div className="mt-9 space-y-3 max-w-md">
            <button
              type="button"
              onClick={onNewCareer}
              className="w-full min-h-[68px] px-5 py-4 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white transition-all flex items-center justify-between gap-4 border border-blue-400/35 shadow-xl cursor-pointer text-left"
            >
              <div className="min-w-0">
                <div className="text-lg font-black tracking-tight leading-tight">
                  {tx('新規キャリア', 'New Career', 'Nueva Carrera')}
                </div>
                <div className="text-xs text-blue-100/85 mt-1">
                  {tx('監督を作成して、指揮するクラブを選ぶ', 'Create your manager profile and choose a club', 'Crea tu entrenador y elige un club')}
                </div>
              </div>
              <ChevronRight className="w-5 h-5 shrink-0 text-white" />
            </button>

            {hasActiveSave && savedState && (
              <button
                type="button"
                onClick={onContinueCareer}
                className="w-full min-h-[68px] px-5 py-4 rounded-xl bg-[#121926]/90 hover:bg-[#182234] active:scale-[0.99] text-white transition-all flex items-center justify-between gap-4 border border-white/[0.12] cursor-pointer text-left backdrop-blur-sm"
              >
                <div className="min-w-0">
                  <div className="text-lg font-black tracking-tight leading-tight">
                    {tx('つづきから', 'Continue Career', 'Continuar')}
                  </div>
                  <div className="text-xs text-slate-300 mt-1 leading-snug truncate font-mono">
                    {savedClub ? tr(savedClub.name) : tx('クラブ未選択', 'No Club')}
                    {' · '}
                    {savedState.season}
                    {savedMatchday ? ` ${tx(`第${savedMatchday}節`, `MD${savedMatchday}`)}` : ''}
                    {savedLeagueRank ? ` · ${tx(`${savedLeagueRank}位`, `#${savedLeagueRank}`)}` : ''}
                    {' · '}
                    {savedState.manager.name}
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 shrink-0 text-slate-300" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full min-h-[62px] px-5 py-3.5 rounded-xl bg-[#121926]/80 hover:bg-[#182234] active:scale-[0.99] text-white transition-all flex items-center justify-between gap-4 border border-white/[0.10] cursor-pointer text-left backdrop-blur-sm"
            >
              <div className="min-w-0">
                <div className="text-base font-extrabold tracking-tight leading-tight">
                  {tx('設定', 'Settings', 'Ajustes')}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {tx('難易度と表示言語の切り替え', 'Difficulty and display preferences', 'Dificultad e idioma')}
                </div>
              </div>
              <ChevronRight className="w-5 h-5 shrink-0 text-slate-400" />
            </button>
          </div>
        </div>

        {/* Bottom Metadata Footer */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-400 border-t border-white/[0.08] pt-4">
          <span>{tx('J1・J2・J3・欧州主要リーグ対応', 'J1, J2, J3 & Major European Leagues')}</span>
          <span>{tx('移籍市場は夏・冬の年2回', 'Summer & Winter Transfer Windows')}</span>
        </div>
      </div>
    </div>
  );
};
