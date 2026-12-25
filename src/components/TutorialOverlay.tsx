import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useI18n } from '../i18n/LanguageContext';
import { MainTab } from './BottomTabBar';
import { X, ChevronLeft, ChevronRight, Sparkles, CheckCircle2, ArrowUpRight } from 'lucide-react';

export const TUTORIAL_STORAGE_KEY = 'fm_tutorial_v1_done';

interface Props {
  isOpen: boolean;
  onComplete: () => void;
  onSkip: () => void;
  onNavigateTab?: (tab: MainTab) => void;
}

interface TutorialStepItem {
  id: string;
  titleJa: string;
  titleEn: string;
  titleEs: string;
  descJa: string;
  descEn: string;
  descEs: string;
  actionTab: MainTab;
  actionLabelJa: string;
  actionLabelEn: string;
  actionLabelEs: string;
  targetSelectors?: string[];
  isNew?: boolean;
}

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const TUTORIAL_STEPS: TutorialStepItem[] = [
  // === Existing 8 steps (preserved verbatim, zero duplication) ===
  {
    id: 'manager_profile',
    titleJa: '1. 監督プロフィールの設定',
    titleEn: '1. Manager Profile Setup',
    titleEs: '1. Perfil del Entrenador',
    descJa: '監督名や出身国・指導スタイルが、選手からの信頼度や理事会の期待値に影響します。',
    descEn: 'Your manager profile, nationality, and style shape board expectations and player trust.',
    descEs: 'Tu perfil, nacionalidad y estilo influyen en la directiva y la confianza del plantel.',
    actionTab: 'club',
    actionLabelJa: 'クラブ・監督情報を開く',
    actionLabelEn: 'Open Club & Profile',
    actionLabelEs: 'Abrir Club y Perfil',
    targetSelectors: ['[data-tutorial-target="manager-profile"]', '[data-tutorial-target="nav-club"]']
  },
  {
    id: 'club_objectives',
    titleJa: '2. 就任クラブと目標の確認',
    titleEn: '2. Club Role & Board Targets',
    titleEs: '2. Club y Objetivos',
    descJa: 'ホーム上部のカードで今季目標・理事会信頼度・サポーター支持率をいつでも確認できます。',
    descEn: 'Track your season objective, board trust, and fan approval anytime on the Home card.',
    descEs: 'Consulta tu objetivo, confianza de la directiva y apoyo de la afición en Inicio.',
    actionTab: 'home',
    actionLabelJa: 'ホームを開く',
    actionLabelEn: 'Go to Home',
    actionLabelEs: 'Ir a Inicio',
    targetSelectors: ['[data-tutorial-target="home-board-trust"]', '[data-tutorial-target="nav-home"]', '[data-tutorial-target="bottom-nav-home"]']
  },
  {
    id: 'preseason_tour',
    titleJa: '3. プレシーズンツアーを選択（7/15締切）',
    titleEn: '3. Pick Your Pre-Season Tour (Jul 15 Deadline)',
    titleEs: '3. Elige Gira de Pretemporada (Límite 15 jul)',
    descJa: '7月15日までに参加ツアーを選ぶと、賞金と試合勘を得られる夏の大会（7/17以降開幕）へ参戦できます。',
    descEn: 'Select a Summer Tour by July 15 to compete for prize money and sharpen fitness starting July 17.',
    descEs: 'Elige una gira antes del 15 de julio para competir desde el 17 de julio.',
    actionTab: 'home',
    actionLabelJa: 'ツアー招待を見る',
    actionLabelEn: 'View Invitations',
    actionLabelEs: 'Ver Invitaciones',
    targetSelectors: ['[data-tutorial-target="home-next-match"]', '[data-tutorial-target="nav-home"]', '[data-tutorial-target="bottom-nav-home"]']
  },
  {
    id: 'squad_condition',
    titleJa: '4. スカッド・選手コンディション確認',
    titleEn: '4. Check Squad & Player Condition',
    titleEs: '4. Revisa Plantilla y Estado Físico',
    descJa: '選手のスタミナ・怪我・背番号・契約状況を確認し、ベストメンバーを把握しましょう。',
    descEn: 'Inspect stamina, injuries, contracts, and player abilities to prepare your best squad.',
    descEs: 'Revisa resistencia, lesiones, contratos y atributos para definir tu mejor grupo.',
    actionTab: 'tactics',
    actionLabelJa: 'チーム画面を開く',
    actionLabelEn: 'Open Squad',
    actionLabelEs: 'Abrir Equipo',
    targetSelectors: ['[data-tutorial-target="nav-tactics"]', '[data-tutorial-target="bottom-nav-tactics"]']
  },
  {
    id: 'formation_tactics',
    titleJa: '5. フォーメーション・戦術設定',
    titleEn: '5. Set Formation & Tactics',
    titleEs: '5. Configura Formación y Táctica',
    descJa: '選手のポジション適性やプレースタイルに合わせて、フォーメーションとプレッシング強度を調整します。',
    descEn: 'Customize your formation, mentalities, and pressing lines to fit your squad strengths.',
    descEs: 'Ajusta la formación, mentalidad y presión según las fortalezas de tu equipo.',
    actionTab: 'tactics',
    actionLabelJa: '戦術を調整する',
    actionLabelEn: 'Adjust Tactics',
    actionLabelEs: 'Ajustar Táctica',
    targetSelectors: ['[data-tutorial-target="nav-tactics"]', '[data-tutorial-target="bottom-nav-tactics"]']
  },
  {
    id: 'schedule_skip',
    titleJa: '6. 日程進行とスマート早送り',
    titleEn: '6. Advance Days & Smart Skip',
    titleEs: '6. Avanza Días y Salto Inteligente',
    descJa: '上部の「次の日へ」または「早送り」で日程を進めます。早送り中でもいつでも停止可能です。',
    descEn: 'Use Next Day or Fast Forward at the top to progress. You can safely stop mid-skip anytime.',
    descEs: 'Usa Siguiente día o Avance rápido arriba. Puedes detener el avance en cualquier momento.',
    actionTab: 'fixtures',
    actionLabelJa: '日程を確認する',
    actionLabelEn: 'View Fixtures',
    actionLabelEs: 'Ver Calendario',
    targetSelectors: ['[data-tutorial-target="header-advance-day"]', '[data-tutorial-target="nav-fixtures"]', '[data-tutorial-target="bottom-nav-fixtures"]']
  },
  {
    id: 'matchday_live',
    titleJa: '7. 試合に挑む（ライブ指揮／即時結果）',
    titleEn: '7. Play Your Matchday',
    titleEs: '7. Juega el Día de Partido',
    descJa: '試合当日はスタメン確認後にキックオフ。ライブ中の戦術指示や交代で勝利を掴みましょう。',
    descEn: 'On matchday, confirm your XI, kick off, and make live tactical tweaks and substitutions.',
    descEs: 'El día de partido confirma tu once, inicia y realiza cambios tácticos en directo.',
    actionTab: 'fixtures',
    actionLabelJa: '試合日程を開く',
    actionLabelEn: 'Open Matchday',
    actionLabelEs: 'Abrir Partido',
    targetSelectors: ['[data-tutorial-target="home-next-match"]', '[data-tutorial-target="nav-fixtures"]', '[data-tutorial-target="bottom-nav-fixtures"]']
  },
  {
    id: 'results_news_market',
    titleJa: '8. 結果・ニュース・市場チェック',
    titleEn: '8. Review Results, News & Transfers',
    titleEs: '8. Revisa Resultados y Mercado',
    descJa: '試合後は順位・ニュース・スマホSNSや移籍市場をチェック。設定からいつでもこの案内を再表示できます。',
    descEn: 'Check standings, news, phone reactions, and transfers after matches. Replay this guide anytime in Settings.',
    descEs: 'Consulta clasificaciones, noticias, móvil y mercado. Puedes repetir esta guía en Ajustes.',
    actionTab: 'home',
    actionLabelJa: 'ホームを見る',
    actionLabelEn: 'Go to Home',
    actionLabelEs: 'Ir a Inicio',
    targetSelectors: ['[data-tutorial-target="nav-home"]', '[data-tutorial-target="bottom-nav-home"]']
  },
  // === 4 newly added steps (total = 12) ===
  {
    id: 'inauguration_press_trust',
    isNew: true,
    titleJa: '9. 就任会見と理事会信頼度',
    titleEn: '9. Inauguration Press & Board Trust',
    titleEs: '9. Rueda de Prensa y Confianza',
    descJa: '就任会見での回答内容によって、開幕時点の理事会信頼度が上下します。目標やクラブ方針に合った発言を選びましょう。',
    descEn: 'Your answers in the inauguration press conference directly raise or lower your starting Board Trust. Align your tone with club expectations.',
    descEs: 'Tus respuestas en la rueda de prensa inicial cambian directamente la confianza de la directiva. Elige un tono acorde a los objetivos del club.',
    actionTab: 'home',
    actionLabelJa: '理事会信頼度を確認する',
    actionLabelEn: 'Check Board Trust',
    actionLabelEs: 'Ver Confianza',
    targetSelectors: ['[data-tutorial-target="home-board-trust"]', '[data-tutorial-target="nav-home"]', '[data-tutorial-target="bottom-nav-home"]']
  },
  {
    id: 'date_advance_alerts',
    isNew: true,
    titleJa: '10. 日付進行・早送りと通知の注意点',
    titleEn: '10. Advancing Dates & Don’t Miss Alerts',
    titleEs: '10. Avance de Días y Avisos Importantes',
    descJa: '「次の日へ」は1日ずつ、右隣の早送りメニューは試合日・月末・閉幕日まで進みます。早送りを使う際は、契約満了通知・届いたオファー・負傷・締切を見逃さないよう定期的に停止して確認してください。',
    descEn: 'Use Next Day for daily control or Fast Forward to jump to matches, month-end, or deadlines. Be sure to pause and check notices regularly so you do not miss contract expiry alerts, offers, injuries, or deadlines.',
    descEs: 'Usa Siguiente día para avanzar día a día o Avance rápido hasta partidos, fin de mes o cierres. Revisa los avisos con frecuencia para no perder alertas de fin de contrato, ofertas ni lesiones.',
    actionTab: 'fixtures',
    actionLabelJa: '日程・早送りを確認する',
    actionLabelEn: 'Check Schedule',
    actionLabelEs: 'Ver Calendario',
    targetSelectors: ['[data-tutorial-target="header-fast-forward"]', '[data-tutorial-target="header-advance-day"]']
  },
  {
    id: 'transfer_negotiation',
    isNew: true,
    titleJa: '11. 移籍交渉（関心度・提示額・カウンター）',
    titleEn: '11. Transfer Negotiations & Interest',
    titleEs: '11. Negociación de Fichajes e Interés',
    descJa: '移籍画面の「関心度」がそのまま交渉成功率の目安です。金額スライダー・入力欄でオファーを提示すると、相手クラブから承諾・拒否・カウンター提示がチャットで届きます。',
    descEn: 'A player’s Interest % directly reflects your negotiation success rate. Submit fees using the slider or input field, then respond to accept, reject, or counter-offer replies inside the negotiation chat.',
    descEs: 'El porcentaje de Interés refleja directamente la probabilidad de éxito. Envía tu oferta con el deslizador o campo numérico y responde a aceptaciones, rechazos o contraofertas en el chat.',
    actionTab: 'transfers',
    actionLabelJa: '移籍市場を開く',
    actionLabelEn: 'Open Transfers',
    actionLabelEs: 'Abrir Mercado',
    targetSelectors: ['[data-tutorial-target="nav-transfers"]', '[data-tutorial-target="bottom-nav-transfers"]']
  },
  {
    id: 'contract_management',
    isNew: true,
    titleJa: '12. 契約管理（満了通知・更新交渉・一括更新・解除）',
    titleEn: '12. Contract Management & Renewals',
    titleEs: '12. Gestión y Renovación de Contratos',
    descJa: '契約満了12ヶ月前になると「もう少しで退団します」と通知されます。満了による退団を止める手段が契約更新交渉です。選手詳細から年俸・契約年数を提示し（受諾／カウンター／拒否）、複数人はホームの「一括更新モーダル」でまとめて更新でき、不要な場合は違約金付きで「契約解除」も行えます。',
    descEn: 'At 12 months remaining, players show an expiring notice warning they will leave soon. Contract renewal negotiation is how you stop expiry departures: open player details to propose salary and years (accept, counter, or reject). Use the Home Batch Renewal modal to renew multiple players at once, or terminate contracts with a buyout if needed.',
    descEs: 'A 12 meses del vencimiento aparece el aviso de que el jugador saldrá pronto. La negociación de renovación es la forma de evitar su marcha por fin de contrato: abre su ficha para proponer salario y años (acepta, contraoferta o rechaza). También puedes usar el modal de renovación masiva en Inicio o rescindir el contrato con penalización.',
    actionTab: 'tactics',
    actionLabelJa: 'スカッド・契約管理を開く',
    actionLabelEn: 'Open Squad & Contracts',
    actionLabelEs: 'Abrir Plantilla y Contratos',
    targetSelectors: ['[data-tutorial-target="home-contract-renewal"]', '[data-tutorial-target="nav-tactics"]', '[data-tutorial-target="bottom-nav-tactics"]']
  }
];

function findTargetRect(selectors?: string[]): HighlightRect | null {
  if (!selectors || typeof window === 'undefined' || typeof document === 'undefined') return null;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  for (const selector of selectors) {
    const el = document.querySelector(selector);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) continue;
    if (rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) continue;
    const pad = 6;
    const top = Math.max(4, rect.top - pad);
    const left = Math.max(4, rect.left - pad);
    const right = Math.min(vw - 4, rect.right + pad);
    const bottom = Math.min(vh - 4, rect.bottom + pad);
    return {
      top,
      left,
      width: Math.max(0, right - left),
      height: Math.max(0, bottom - top)
    };
  }
  return null;
}

export const TutorialOverlay: React.FC<Props> = ({
  isOpen,
  onComplete,
  onSkip,
  onNavigateTab
}) => {
  const { tx } = useI18n();
  const [stepIdx, setStepIdx] = useState(0);
  const [highlightRect, setHighlightRect] = useState<HighlightRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720
  }));
  const measureTimerRef = useRef<number | null>(null);

  const step = TUTORIAL_STEPS[stepIdx];

  const measureHighlight = useCallback(() => {
    if (!isOpen || !step) {
      setHighlightRect(null);
      return;
    }
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    setHighlightRect(findTargetRect(step.targetSelectors));
  }, [isOpen, step]);

  useEffect(() => {
    if (!isOpen) return;
    setStepIdx(0);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setHighlightRect(null);
      return;
    }
    const rafId = window.requestAnimationFrame(measureHighlight);
    const onViewportChange = () => measureHighlight();
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
      if (measureTimerRef.current !== null) {
        window.clearTimeout(measureTimerRef.current);
        measureTimerRef.current = null;
      }
    };
  }, [isOpen, stepIdx, measureHighlight]);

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

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TUTORIAL_STEPS.length - 1;

  const handleNavigate = () => {
    if (!onNavigateTab) return;
    onNavigateTab(step.actionTab);
    if (measureTimerRef.current !== null) {
      window.clearTimeout(measureTimerRef.current);
    }
    measureTimerRef.current = window.setTimeout(() => {
      measureHighlight();
    }, 120);
  };

  // Compute clamped speech-bubble positioning when a spotlight target is visible
  const isDesktop = viewport.w >= 640;
  let cardStyle: React.CSSProperties | undefined;
  let bubblePlacement: 'above' | 'below' | 'center' = 'center';

  if (highlightRect && isDesktop) {
    const cardMaxWidth = 448;
    const estCardHeight = 320;
    const gap = 14;
    const spaceBelow = viewport.h - (highlightRect.top + highlightRect.height);
    const spaceAbove = highlightRect.top;

    if (spaceBelow >= estCardHeight || spaceBelow >= spaceAbove) {
      bubblePlacement = 'below';
      const top = Math.min(
        viewport.h - estCardHeight - 16,
        highlightRect.top + highlightRect.height + gap
      );
      const centeredLeft = highlightRect.left + highlightRect.width / 2 - cardMaxWidth / 2;
      const left = Math.max(16, Math.min(viewport.w - cardMaxWidth - 16, centeredLeft));
      cardStyle = {
        position: 'fixed',
        top: Math.max(16, top),
        left,
        width: Math.min(cardMaxWidth, viewport.w - 32)
      };
    } else {
      bubblePlacement = 'above';
      const bottom = Math.min(
        viewport.h - estCardHeight - 16,
        viewport.h - highlightRect.top + gap
      );
      const centeredLeft = highlightRect.left + highlightRect.width / 2 - cardMaxWidth / 2;
      const left = Math.max(16, Math.min(viewport.w - cardMaxWidth - 16, centeredLeft));
      cardStyle = {
        position: 'fixed',
        bottom: Math.max(16, bottom),
        left,
        width: Math.min(cardMaxWidth, viewport.w - 32)
      };
    }
  } else if (highlightRect && !isDesktop) {
    // On mobile, dock bubble safely opposite the highlighted element so it never overlaps
    const targetCenterY = highlightRect.top + highlightRect.height / 2;
    bubblePlacement = targetCenterY > viewport.h * 0.5 ? 'above' : 'below';
    cardStyle = {
      position: 'fixed',
      left: 12,
      right: 12,
      ...(bubblePlacement === 'above' ? { top: 12 } : { bottom: 12 })
    };
  }

  return (
    <div
      className={`fixed inset-0 z-[85] ${
        highlightRect
          ? ''
          : 'bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-3 sm:p-4'
      } animate-in fade-in duration-150`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-step-title"
    >
      {/* Spotlight Cutout Frame + Dimmed Backdrop */}
      {highlightRect && (
        <div
          aria-hidden="true"
          className="fixed rounded-2xl pointer-events-none transition-all duration-200 border-2 border-emerald-400"
          style={{
            top: highlightRect.top,
            left: highlightRect.left,
            width: highlightRect.width,
            height: highlightRect.height,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.72), 0 0 24px rgba(16, 185, 129, 0.45)'
          }}
        />
      )}

      {/* Speech Bubble / Tutorial Card */}
      <div
        style={cardStyle}
        className={`w-full max-w-md max-h-[85vh] overflow-y-auto bg-[#121926] border border-blue-500/45 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4 ${
          highlightRect ? 'z-[86]' : ''
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-400 min-w-0">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {tx('監督ガイド（全12ステップ）', 'Manager Tutorial (12 Steps)', 'Guía de Mánager (12 Pasos)')}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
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

        {/* Step Progress Dots (12 steps) */}
        <div className="grid grid-cols-12 gap-1">
          {TUTORIAL_STEPS.map((item, idx) => (
            <div
              key={item.id}
              className={`h-1.5 rounded-full transition-colors ${
                idx <= stepIdx ? 'bg-emerald-500' : 'bg-slate-800'
              }`}
            />
          ))}
        </div>

        {/* Step Content */}
        <div className="space-y-2.5 py-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 id="tutorial-step-title" className="text-base sm:text-lg font-extrabold text-white">
              {tx(step.titleJa, step.titleEn, step.titleEs)}
            </h3>
            {step.isNew && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 px-1.5 py-0.5 rounded">
                {tx('追加', 'NEW', 'NUEVO')}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {tx(step.descJa, step.descEn, step.descEs)}
          </p>
          {onNavigateTab && (
            <div className="pt-1">
              <button
                type="button"
                onClick={handleNavigate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-bold text-emerald-300 transition-colors cursor-pointer"
              >
                <span>{tx(step.actionLabelJa, step.actionLabelEn, step.actionLabelEs)}</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          )}
        </div>

        {/* Navigation Footer */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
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
                className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <span>{tx('次へ', 'Next', 'Siguiente')}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onComplete}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer"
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
