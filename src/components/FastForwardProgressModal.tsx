import React, { useEffect } from 'react';
import { FastForward, PauseCircle, Calendar, Trophy, Activity, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { FastForwardLogItem, FastForwardTargetType, formatDateJP } from '../engine/dateEngine';
import { localizeDynamicText } from '../i18n/dynamicTranslator';

interface Props {
  isOpen: boolean;
  currentDate: string;
  targetDate?: string;
  targetLabel?: string;
  targetType: FastForwardTargetType;
  daysProcessed: number;
  estimatedTotalDays: number;
  logs: FastForwardLogItem[];
  isStopping: boolean;
  onStop: () => void;
}

export const FastForwardProgressModal: React.FC<Props> = ({
  isOpen,
  currentDate,
  targetDate,
  targetLabel,
  targetType,
  daysProcessed,
  estimatedTotalDays,
  logs,
  isStopping,
  onStop
}) => {
  const { language, tx } = useI18n();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isStopping) {
        onStop();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isStopping, onStop]);

  if (!isOpen) return null;

  const pct =
    estimatedTotalDays > 0
      ? Math.min(98, Math.max(4, Math.round((daysProcessed / estimatedTotalDays) * 100)))
      : 50;

  const defaultLabel =
    targetType === 'next_match'
      ? tx('次の試合まで進めています', 'Advancing to next match', 'Avanzando al próximo partido')
      : targetType === 'days_7'
        ? tx('7日間を進めています', 'Advancing 7 days', 'Avanzando 7 días')
        : targetType === 'end_of_month'
          ? tx('月末まで進めています', 'Advancing to end of month', 'Avanzando a fin de mes')
          : targetType === 'transfer_window_open'
            ? tx('移籍市場開幕まで進めています', 'Skipping to transfer window open', 'Avanzando a apertura de mercado')
            : targetType === 'transfer_window_close' || targetType === 'transfer_deadline'
              ? tx('移籍市場最終日まで進めています', 'Skipping to deadline day', 'Avanzando al cierre de mercado')
              : targetType === 'season_end'
                ? tx('シーズン終了まで進めています', 'Advancing to end of season', 'Avanzando al fin de temporada')
                : tx('指定日まで進めています', 'Advancing to target date', 'Avanzando a la fecha objetivo');

  const recentLogs = logs.slice(-6).reverse();
  const fmtDate = (d: string) => (language === 'ja' ? formatDateJP(d) : d);

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fastforward-progress-title"
    >
      <div className="w-full max-w-md bg-[#121926] border border-blue-500/40 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-blue-500/30 flex items-center justify-center shrink-0">
              <FastForward className="w-5 h-5 text-emerald-400 animate-pulse" />
            </div>
            <div className="min-w-0">
              <h3 id="fastforward-progress-title" className="text-base font-extrabold text-white truncate">
                {tx('早送り中…', 'Fast Forwarding…', 'Avanzando…')}
              </h3>
              <p className="text-xs text-emerald-300 font-semibold truncate mt-0.5">
                {targetLabel || defaultLabel}
              </p>
            </div>
          </div>
        </div>

        {/* Date & Day Progress Metrics */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl px-3 py-2">
            <span className="text-slate-400 block">{tx('現在の日付', 'Current Date', 'Fecha Actual')}</span>
            <span className="font-mono font-bold text-white tabular-nums mt-0.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{fmtDate(currentDate)}</span>
            </span>
          </div>
          <div className="bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl px-3 py-2">
            <span className="text-slate-400 block">{tx('目的の日付', 'Target Date', 'Fecha Objetivo')}</span>
            <span className="font-mono font-bold text-emerald-300 tabular-nums mt-0.5 block truncate">
              {targetDate ? fmtDate(targetDate) : tx('目標イベント到達', 'Target Event', 'Evento Objetivo')}
            </span>
          </div>
        </div>

        {/* Live Progress Bar */}
        <div className="space-y-1.5">
          <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-300 font-mono tabular-nums">
            <span>
              {tx(
                `処理済み日数: ${daysProcessed}日${estimatedTotalDays > 0 ? ` / 約${estimatedTotalDays}日` : ''}`,
                `Days Processed: ${daysProcessed}${estimatedTotalDays > 0 ? ` / ~${estimatedTotalDays}` : ''}`,
                `Días Procesados: ${daysProcessed}${estimatedTotalDays > 0 ? ` / ~${estimatedTotalDays}` : ''}`
              )}
            </span>
            <span className="font-bold text-emerald-400">{pct}%</span>
          </div>
        </div>

        {/* Recent Events Feed */}
        <div className="bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-3 space-y-2 min-h-[112px] max-h-44 overflow-y-auto">
          {recentLogs.length === 0 ? (
            <div className="text-xs text-slate-400 text-center py-6">
              {tx('トレーニング・コンディション回復・他会場の試合を処理中...', 'Processing training, recovery, and league fixtures...', 'Procesando entrenamientos, recuperación y partidos...')}
            </div>
          ) : (
            recentLogs.map((item, idx) => {
              const Icon =
                item.type === 'match'
                  ? Trophy
                  : item.type === 'injury'
                    ? AlertCircle
                    : item.type === 'recovery'
                      ? CheckCircle2
                      : Activity;
              const colorClass =
                item.type === 'match'
                  ? 'text-emerald-400'
                  : item.type === 'injury'
                    ? 'text-rose-400'
                    : item.type === 'recovery'
                      ? 'text-sky-400'
                      : 'text-slate-400';
              return (
                <div key={`${item.date}_${idx}`} className="flex items-start gap-2 text-xs leading-snug">
                  <Icon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${colorClass}`} />
                  <div className="min-w-0 flex-1">
                    <span className="font-mono text-xs text-slate-500 mr-1.5">{item.date.slice(5)}</span>
                    <span className="text-slate-200">{localizeDynamicText(item.message, language)}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Safe Stop Button */}
        <button
          type="button"
          onClick={onStop}
          disabled={isStopping}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <PauseCircle className="w-4 h-4 shrink-0" />
          <span>
            {isStopping
              ? tx('安全な位置で停止しています...', 'Saving and stopping safely...', 'Guardando y deteniendo...')
              : tx('ここで止める', 'Stop Here', 'Detener aquí')}
          </span>
        </button>
      </div>
    </div>
  );
};
