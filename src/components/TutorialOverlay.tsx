import React, { useState, useEffect } from 'react';
import { useI18n } from '../i18n/LanguageContext';
import { MainTab } from './BottomTabBar';
import { X, ChevronLeft, ChevronRight, Sparkles, CheckCircle2 } from 'lucide-react';

export const TUTORIAL_STORAGE_KEY = 'fm_tutorial_v1_done';

interface Props {
  isOpen: boolean;
  onComplete: () => void;
  onSkip: () => void;
  onNavigateTab?: (tab: MainTab) => void;
}

interface TutorialStepItem {
  titleJa: string;
  titleEn: string;
  titleEs: string;
  descJa: string;
  descEn: string;
  descEs: string;
  actionTab?: MainTab;
  actionLabelJa?: string;
  actionLabelEn?: string;
  actionLabelEs?: string;
}

const TUTORIAL_STEPS: TutorialStepItem[] = [
  {
    titleJa: '1. 監督プロフィールの設定',
    titleEn: '1. Manager Profile Setup',
    titleEs: '1. Perfil del Entrenador',
    descJa: '監督名や出身国・指導スタイルが、選手からの信頼度や理事会の期待値に影響します。',
    descEn: 'Your manager profile, nationality, and style shape board expectations and player trust.',
    descEs: 'Tu perfil, nacionalidad y estilo influyen en la directiva y la confianza del plantel.'
  },
  {
    titleJa: '2. 就任クラブと目標の確認',
    titleEn: '2. Club Role & Board Targets',
    titleEs: '2. Club y Objetivos',
    descJa: 'ホーム上部のカードで今季目標・理事会信頼度・サポーター支持率をいつでも確認できます。',
    descEn: 'Track your season objective, board trust, and fan approval anytime on the Home card.',
    descEs: 'Consulta tu objetivo, confianza de la directiva y apoyo de la afición en Inicio.',
    actionTab: 'home',
    actionLabelJa: 'ホームを開く',
    actionLabelEn: 'Go to Home',
    actionLabelEs: 'Ir a Inicio'
  },
  {
    titleJa: '3. プレシーズンツアーを選択（7/15締切）',
    titleEn: '3. Pick Your Pre-Season Tour (Jul 15 Deadline)',
    titleEs: '3. Elige Gira de Pretemporada (Límite 15 jul)',
    descJa: '7月15日までに参加ツアーを選ぶと、賞金と試合勘を得られる夏の大会（7/17以降開幕）へ参戦できます。',
    descEn: 'Select a Summer Tour by July 15 to compete for prize money and sharpen fitness starting July 17.',
    descEs: 'Elige una gira antes del 15 de julio para competir desde el 17 de julio.',
    actionTab: 'home',
    actionLabelJa: 'ツアー招待を見る',
    actionLabelEn: 'View Invitations',
    actionLabelEs: 'Ver Invitaciones'
  },
  {
    titleJa: '4. スカッド・選手コンディション確認',
    titleEn: '4. Check Squad & Player Condition',
    titleEs: '4. Revisa Plantilla y Estado Físico',
    descJa: '選手のスタミナ・怪我・背番号・契約状況を確認し、ベストメンバーを把握しましょう。',
    descEn: 'Inspect stamina, injuries, contracts, and player abilities to prepare your best squad.',
    descEs: 'Revisa resistencia, lesiones, contratos y atributos para definir tu mejor grupo.',
    actionTab: 'tactics',
    actionLabelJa: 'チーム画面を開く',
    actionLabelEn: 'Open Squad',
    actionLabelEs: 'Abrir Equipo'
  },
  {
    titleJa: '5. フォーメーション・戦術設定',
    titleEn: '5. Set Formation & Tactics',
    titleEs: '5. Configura Formación y Táctica',
    descJa: '選手のポジション適性やプレースタイルに合わせて、フォーメーションとプレッシング強度を調整します。',
    descEn: 'Customize your formation, mentalities, and pressing lines to fit your squad strengths.',
    descEs: 'Ajusta la formación, mentalidad y presión según las fortalezas de tu equipo.',
    actionTab: 'tactics',
    actionLabelJa: '戦術を調整する',
    actionLabelEn: 'Adjust Tactics',
    actionLabelEs: 'Ajustar Táctica'
  },
  {
    titleJa: '6. 日程進行とスマート早送り',
    titleEn: '6. Advance Days & Smart Skip',
    titleEs: '6. Avanza Días y Salto Inteligente',
    descJa: '上部の「次の日へ」または「早送り」で日程を進めます。早送り中でもいつでも停止可能です。',
    descEn: 'Use Next Day or Fast Forward at the top to progress. You can safely stop mid-skip anytime.',
    descEs: 'Usa Siguiente día o Avance rápido arriba. Puedes detener el avance en cualquier momento.',
    actionTab: 'fixtures',
    actionLabelJa: '日程を確認する',
    actionLabelEn: 'View Fixtures',
    actionLabelEs: 'Ver Calendario'
  },
  {
    titleJa: '7. 試合に挑む（ライブ指揮／即時結果）',
    titleEn: '7. Play Your Matchday',
    titleEs: '7. Juega el Día de Partido',
    descJa: '試合当日はスタメン確認後にキックオフ。ライブ中の戦術指示や交代で勝利を掴みましょう。',
    descEn: 'On matchday, confirm your XI, kick off, and make live tactical tweaks and substitutions.',
    descEs: 'El día de partido confirma tu once, inicia y realiza cambios tácticos en directo.'
  },
  {
    titleJa: '8. 結果・ニュース・市場チェック',
    titleEn: '8. Review Results, News & Transfers',
    titleEs: '8. Revisa Resultados y Mercado',
    descJa: '試合後は順位・ニュース・スマホSNSや移籍市場をチェック。設定からいつでもこの案内を再表示できます。',
    descEn: 'Check standings, news, phone reactions, and transfers after matches. Replay this guide anytime in Settings.',
    descEs: 'Consulta clasificaciones, noticias, móvil y mercado. Puedes repetir esta guía en Ajustes.',
    actionTab: 'home'
  }
];

export const TutorialOverlay: React.FC<Props> = ({
  isOpen,
  onComplete,
  onSkip,
  onNavigateTab
}) => {
  const { tx } = useI18n();
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setStepIdx(0);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onSkip]);

  if (!isOpen) return null;

  const step = TUTORIAL_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TUTORIAL_STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-step-title"
    >
      <div className="w-full max-w-md bg-slate-900 border border-emerald-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-400">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{tx('監督ガイド（最初の1週間）', 'Manager Tutorial (First Week)', 'Guía de Mánager (Primera Semana)')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold text-slate-400 tabular-nums">
              {stepIdx + 1} / {TUTORIAL_STEPS.length}
            </span>
            <button
              type="button"
              onClick={onSkip}
              aria-label={tx('チュートリアルを閉じる', 'Close tutorial', 'Cerrar tutorial')}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Step Progress Dots */}
        <div className="grid grid-cols-8 gap-1">
          {TUTORIAL_STEPS.map((_, idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                idx <= stepIdx ? 'bg-emerald-500' : 'bg-slate-800'
              }`}
            />
          ))}
        </div>

        {/* Step Content */}
        <div className="space-y-2 py-1">
          <h3 id="tutorial-step-title" className="text-base sm:text-lg font-extrabold text-white">
            {tx(step.titleJa, step.titleEn, step.titleEs)}
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {tx(step.descJa, step.descEn, step.descEs)}
          </p>
          {step.actionTab && step.actionLabelJa && onNavigateTab && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => onNavigateTab(step.actionTab!)}
                className="text-xs font-bold text-emerald-400 hover:text-emerald-300 underline underline-offset-2 cursor-pointer"
              >
                {tx(step.actionLabelJa, step.actionLabelEn || step.actionLabelJa, step.actionLabelEs || step.actionLabelJa)} →
              </button>
            </div>
          )}
        </div>

        {/* Navigation Footer */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {tx('スキップ', 'Skip', 'Omitir')}
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx(prev => Math.max(0, prev - 1))}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{tx('戻る', 'Back', 'Atrás')}</span>
              </button>
            )}
            {!isLast ? (
              <button
                type="button"
                onClick={() => setStepIdx(prev => Math.min(TUTORIAL_STEPS.length - 1, prev + 1))}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <span>{tx('次へ', 'Next', 'Siguiente')}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onComplete}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{tx('始める', 'Get Started', 'Comenzar')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
