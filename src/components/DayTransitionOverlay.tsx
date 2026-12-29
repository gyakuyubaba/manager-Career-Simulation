import React, { useEffect, useState } from 'react';
import { Calendar, Newspaper, ArrowRightLeft, FileWarning, Trophy, FastForward } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

export interface DayTransitionSummary {
  date: string;
  prevDate: string;
  matchResults: {
    id: string;
    homeName: string;
    awayName: string;
    homeScore: number;
    awayScore: number;
    competition?: string;
    isUserMatch?: boolean;
  }[];
  transfers: {
    id: string;
    headline: string;
  }[];
  contractAlerts: {
    id: string;
    text: string;
  }[];
  news: {
    id: string;
    headline: string;
  }[];
}

interface DayTransitionOverlayProps {
  summary: DayTransitionSummary | null;
  onDismiss: () => void;
}

const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function formatTransitionDate(
  isoDate: string,
  language: 'ja' | 'en' | 'es'
): { main: string; weekday: string; full: string } {
  const parts = (isoDate || '').split('-').map(Number);
  const y = parts[0] || 2026;
  const m = parts[1] || 1;
  const d = parts[2] || 1;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wd = dt.getUTCDay();

  if (language === 'en') {
    const weekday = WEEKDAYS_EN[wd];
    const main = `${MONTHS_EN[m - 1]} ${d}, ${y}`;
    return { main, weekday, full: `${weekday}, ${main}` };
  }
  if (language === 'es') {
    const weekday = WEEKDAYS_ES[wd];
    const main = `${d} ${MONTHS_ES[m - 1]} ${y}`;
    return { main, weekday, full: `${weekday}, ${main}` };
  }
  const weekday = WEEKDAYS_JA[wd];
  const main = `${y}年${m}月${d}日`;
  return { main, weekday, full: `${main}（${weekday}）` };
}

export const DAY_TRANSITION_STORAGE_KEY = 'fm26_day_transition_enabled';

export function getSavedDayTransitionEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(DAY_TRANSITION_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    if (raw === '1' || raw === 'true') return true;
  } catch {
    // ignore storage errors
  }
  return true;
}

export const DayTransitionOverlay: React.FC<DayTransitionOverlayProps> = ({
  summary,
  onDismiss
}) => {
  const { language, tx, tr } = useI18n();
  const [visible, setVisible] = useState(false);

  const hasEvents = Boolean(
    summary &&
      (summary.matchResults.length > 0 ||
        summary.transfers.length > 0 ||
        summary.contractAlerts.length > 0 ||
        summary.news.length > 0)
  );
  const autoMs = hasEvents ? 4200 : 2400;

  useEffect(() => {
    if (!summary) {
      setVisible(false);
      return;
    }
    const raf = requestAnimationFrame(() => setVisible(true));
    const timer = window.setTimeout(() => {
      onDismiss();
    }, autoMs);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [summary, autoMs, onDismiss]);

  if (!summary) return null;

  const formatted = formatTransitionDate(summary.date, language);
  const prevFormatted = formatTransitionDate(summary.prevDate, language);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={formatted.full}
      onClick={onDismiss}
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 backdrop-blur-md transition-opacity duration-200"
      style={{
        backgroundColor: 'rgba(2, 6, 23, 0.58)',
        opacity: visible ? 1 : 0
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden transition-all duration-300"
        style={{
          backgroundColor: 'var(--fm-surface)',
          borderColor: 'var(--fm-border)',
          color: 'var(--fm-text)',
          transform: visible ? 'translateY(0) scale(1)' : 'translateY(14px) scale(0.97)'
        }}
      >
        {/* Top Date Banner */}
        <div
          className="px-6 pt-6 pb-5 border-b text-center"
          style={{
            backgroundColor: 'var(--fm-surface-elevated)',
            borderColor: 'var(--fm-border)'
          }}
        >
          <div
            className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase mb-2"
            style={{ color: 'var(--fm-accent)' }}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{tx('新しい一日', 'New Day', 'Nuevo Día')}</span>
          </div>

          <div
            className="text-3xl sm:text-4xl font-black tracking-tight tabular-nums leading-tight"
            style={{ color: 'var(--fm-text)' }}
          >
            {formatted.main}
            {language === 'ja' ? (
              <span
                className="ml-1.5 text-2xl sm:text-3xl font-extrabold"
                style={{ color: 'var(--fm-accent)' }}
              >
                （{formatted.weekday}）
              </span>
            ) : (
              <div
                className="text-base sm:text-lg font-extrabold mt-0.5"
                style={{ color: 'var(--fm-accent)' }}
              >
                {formatted.weekday}
              </div>
            )}
          </div>

          <div
            className="text-[11px] font-mono mt-1.5 tabular-nums"
            style={{ color: 'var(--fm-text-muted)' }}
          >
            {prevFormatted.full} → {formatted.full}
          </div>
        </div>

        {/* Daily Digest Body */}
        <div className="px-5 py-4 space-y-3 max-h-[50vh] overflow-y-auto">
          {!hasEvents ? (
            <p
              className="text-center text-sm py-3 font-medium"
              style={{ color: 'var(--fm-text-secondary)' }}
            >
              {tx(
                '本日は特筆すべきイベントはありません。トレーニングと次戦準備が進んでいます。',
                'A quiet day at the club. Training and match preparation continue.',
                'Un día tranquilo en el club. Continúan el entrenamiento y la preparación.'
              )}
            </p>
          ) : (
            <>
              {summary.matchResults.length > 0 && (
                <section className="space-y-1.5">
                  <div
                    className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--fm-text-muted)' }}
                  >
                    <Trophy className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{tx('試合結果', 'Match Results', 'Resultados')}</span>
                  </div>
                  <div className="space-y-1.5">
                    {summary.matchResults.slice(0, 4).map(m => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-semibold"
                        style={{
                          backgroundColor: m.isUserMatch
                            ? 'rgba(16, 185, 129, 0.12)'
                            : 'var(--fm-surface-elevated)',
                          borderColor: m.isUserMatch
                            ? 'rgba(16, 185, 129, 0.4)'
                            : 'var(--fm-border)',
                          color: 'var(--fm-text)'
                        }}
                      >
                        <span className="truncate flex-1 text-right">{m.homeName}</span>
                        <span
                          className="font-mono font-black tabular-nums px-2 py-0.5 rounded text-xs shrink-0"
                          style={{
                            backgroundColor: 'var(--fm-surface)',
                            color: 'var(--fm-text)'
                          }}
                        >
                          {m.homeScore} - {m.awayScore}
                        </span>
                        <span className="truncate flex-1">{m.awayName}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {summary.transfers.length > 0 && (
                <section className="space-y-1.5">
                  <div
                    className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--fm-text-muted)' }}
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5 text-sky-500" />
                    <span>{tx('移籍・契約', 'Transfers', 'Fichajes')}</span>
                  </div>
                  {summary.transfers.slice(0, 3).map(item => (
                    <div
                      key={item.id}
                      className="px-3 py-2 rounded-xl border text-xs leading-snug"
                      style={{
                        backgroundColor: 'var(--fm-surface-elevated)',
                        borderColor: 'var(--fm-border)',
                        color: 'var(--fm-text)'
                      }}
                    >
                      {tr(item.headline)}
                    </div>
                  ))}
                </section>
              )}

              {summary.contractAlerts.length > 0 && (
                <section className="space-y-1.5">
                  <div
                    className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--fm-text-muted)' }}
                  >
                    <FileWarning className="w-3.5 h-3.5 text-amber-500" />
                    <span>{tx('契約満了通知', 'Contract Alerts', 'Avisos de Contrato')}</span>
                  </div>
                  {summary.contractAlerts.slice(0, 3).map(item => (
                    <div
                      key={item.id}
                      className="px-3 py-2 rounded-xl border text-xs leading-snug font-medium"
                      style={{
                        backgroundColor: 'rgba(245, 158, 11, 0.1)',
                        borderColor: 'rgba(245, 158, 11, 0.35)',
                        color: 'var(--fm-text)'
                      }}
                    >
                      {tr(item.text)}
                    </div>
                  ))}
                </section>
              )}

              {summary.news.length > 0 && (
                <section className="space-y-1.5">
                  <div
                    className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--fm-text-muted)' }}
                  >
                    <Newspaper className="w-3.5 h-3.5" style={{ color: 'var(--fm-accent)' }} />
                    <span>{tx('ニュース', 'News', 'Noticias')}</span>
                  </div>
                  {summary.news.slice(0, 3).map(item => (
                    <div
                      key={item.id}
                      className="px-3 py-2 rounded-xl border text-xs leading-snug"
                      style={{
                        backgroundColor: 'var(--fm-surface-elevated)',
                        borderColor: 'var(--fm-border)',
                        color: 'var(--fm-text)'
                      }}
                    >
                      {tr(item.headline)}
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer with Skip button */}
        <div
          className="px-5 py-3.5 border-t flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--fm-surface-elevated)',
            borderColor: 'var(--fm-border)'
          }}
        >
          <span
            className="text-[11px]"
            style={{ color: 'var(--fm-text-muted)' }}
          >
            {tx('設定でON/OFF切替可能', 'Toggle in Settings', 'Configurable en Ajustes')}
          </span>
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs text-white cursor-pointer transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--fm-accent)' }}
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>{tx('スキップして進む', 'Skip', 'Omitir')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
