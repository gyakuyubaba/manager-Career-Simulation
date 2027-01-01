import React from 'react';
import { GameWorldState } from '../types/game';
import { AlertTriangle, ArrowRight, Briefcase, Award } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

interface Props {
  state: GameWorldState;
  onProceedToNewOffers: () => void;
}

export const SackedDismissalModal: React.FC<Props> = ({ state, onProceedToNewOffers }) => {
  const { tx, tr } = useI18n();
  const currentClub = state.userClubId ? state.clubs[state.userClubId] : null;
  const winPct = state.manager.matchesManaged > 0
    ? Math.round((state.manager.wins / state.manager.matchesManaged) * 100)
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sacked-modal-title"
    >
      <div className="w-full max-w-lg bg-[#121926] border border-red-500/40 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5 text-center">
        
        {/* Warning Badge */}
        <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto text-red-400">
          <AlertTriangle className="w-8 h-8" />
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-red-400">
            {tx('取締役会公式発表', 'OFFICIAL BOARD ANNOUNCEMENT', 'COMUNICADO OFICIAL DE LA DIRECTIVA')}
          </div>
          <h2 id="sacked-modal-title" className="text-2xl font-black text-white font-display">
            {tx('監督解任通告', 'Manager Dismissal Notice', 'Comunicado de Cese')}
          </h2>
          <p className="text-sm font-semibold text-slate-300">
            {tx(
              `${currentClub?.name || '所属クラブ'} 取締役会より正式決定`,
              `Official Decision by ${tr(currentClub?.name || '') || 'the Club'} Board`,
              `Decisión oficial de la directiva de ${tr(currentClub?.name || '') || 'tu club'}`
            )}
          </p>
        </div>

        {/* Dismissal Explanation */}
        <div className="p-4 rounded-2xl bg-[#0e1420]/85 border border-white/[0.08] text-left space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <p>
            {tx(
              `「直近の公式戦における成績不振および取締役会信頼度（現在${state.boardConfidence}%）の低下を受け、取締役会は慎重に協議を重ねた結果、本日付で`,
              `"Following recent disappointing results and a decline in board confidence (currently ${state.boardConfidence}%), the board has decided to terminate the contract of `,
              `"Tras los recientes resultados negativos y la caída de confianza de la directiva (actualmente ${state.boardConfidence}%), el club ha decidido rescindir el contrato de `
            )}
            <span className="text-white font-bold">{tx(`${state.manager.name}監督`, `Manager ${state.manager.name}`, `DT ${state.manager.name}`)}</span>
            {tx(
              'との契約解除を決定いたしました。」',
              ' with immediate effect."',
              ' con efecto inmediato."'
            )}
          </p>
        </div>

        {/* New Opportunity Highlight */}
        <div className="p-4 rounded-2xl bg-blue-950/35 border border-blue-500/30 text-left space-y-2">
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs uppercase tracking-wider">
            <Briefcase className="w-4 h-4 shrink-0" />
            <span>{tx('新たな挑戦の舞台：5クラブから招聘オファー受領', 'New Opportunities: 5 Clubs Ready to Hire', 'Nuevos Destinos: 5 Ofertas Recibidas')}</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {tx(
              'しかし、あなたの監督キャリアはここで終わりではありません。これまでの指導手腕と戦術的実績を高く評価する',
              'Your managerial career is far from over. Impressed by your tactical reputation and body of work, ',
              'Tu carrera no termina aquí. Valorando tu prestigio táctico y trayectoria, '
            )}
            <span className="text-emerald-300 font-bold">{tx('国内外の5クラブ', '5 domestic and international clubs', '5 clubes nacionales e internacionales')}</span>
            {tx(
              'から、緊急の就任オファーが届いています！新天地を選び、名誉挽回へ向けキャリアを再興しましょう。',
              ' have sent urgent managerial offers! Pick your next destination and rebuild your legacy.',
              ' te han enviado ofertas urgentes. Elige tu próximo banquillo y relanza tu carrera.'
            )}
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-slate-400 font-mono">
            <span className="flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              {tx(`通算指揮: ${state.manager.matchesManaged}試合`, `Matches: ${state.manager.matchesManaged}`, `Partidos: ${state.manager.matchesManaged}`)}
            </span>
            <span>{tx(`通算勝率: ${winPct}%`, `Win Rate: ${winPct}%`, `% Victorias: ${winPct}%`)}</span>
            <span>{tx(`獲得タイトル: ${state.manager.careerTrophies}冠`, `Trophies: ${state.manager.careerTrophies}`, `Títulos: ${state.manager.careerTrophies}`)}</span>
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={onProceedToNewOffers}
            className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-sm sm:text-base transition-all shadow-xl shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
          >
            <span>{tx('新たな5クラブからのオファーを確認する', 'Review Offers from 5 New Clubs', 'Ver Ofertas de 5 Nuevos Clubes')}</span>
            <ArrowRight className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

      </div>
    </div>
  );
};
