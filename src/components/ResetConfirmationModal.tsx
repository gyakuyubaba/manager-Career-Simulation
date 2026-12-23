import React, { useState, useEffect } from 'react';
import { RotateCcw, AlertTriangle, ShieldCheck, X, Download } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { GameWorldState } from '../types/game';
import { downloadCareerSaveFile } from '../engine/storageEngine';

interface Props {
  isOpen: boolean;
  state?: GameWorldState | null;
  onClose: () => void;
  onConfirm: () => Promise<{ success: boolean; error?: string }> | { success: boolean; error?: string };
}

export const ResetConfirmationModal: React.FC<Props> = ({ isOpen, state, onClose, onConfirm }) => {
  const { language, t, tx, tr } = useI18n();
  const [confirmInput, setConfirmInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  const requiredKeyword = language === 'en' ? 'DELETE' : language === 'es' ? 'ELIMINAR' : '削除';
  const trimmed = confirmInput.trim();
  const normalizedInput = trimmed.toUpperCase();
  const isKeywordMatched =
    trimmed === requiredKeyword ||
    (language === 'en' && normalizedInput === 'DELETE') ||
    (language === 'es' && normalizedInput === 'ELIMINAR');

  const userClub = state?.userClubId ? state.clubs?.[state.userClubId] : null;
  const activeClubLabel = userClub
    ? tr(userClub.name)
    : state?.nationalManager?.status === 'active'
      ? `${tr(state.nationalManager.nationName)} NT`
      : tx('進行中のキャリア', 'Active Career', 'Carrera Activa');

  useEffect(() => {
    if (!isOpen) {
      setConfirmInput('');
      setErrorMessage(null);
      setBackupNotice(null);
      setIsProcessing(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isProcessing) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isProcessing, onClose]);

  if (!isOpen) return null;

  const handleExportBackup = () => {
    if (!state) return;
    try {
      const filename = downloadCareerSaveFile(state);
      setBackupNotice(
        tx(
          `バックアップを書き出しました (${filename})`,
          `Backup exported (${filename})`,
          `Respaldo exportado (${filename})`
        )
      );
    } catch {
      setErrorMessage(tx('バックアップの書き出しに失敗しました。', 'Failed to export backup.', 'Error al exportar respaldo.'));
    }
  };

  const handleExecuteReset = () => {
    if (!isKeywordMatched || isProcessing) return;
    setIsProcessing(true);
    setErrorMessage(null);

    setTimeout(async () => {
      try {
        const result = await onConfirm();
        if (!result.success) {
          setErrorMessage(result.error ? tr(result.error) : tx('初期化検証に失敗しました。', 'Reset validation failed.', 'Error al validar el reinicio.'));
          setIsProcessing(false);
        } else {
          onClose();
        }
      } catch (err: any) {
        setErrorMessage(err?.message ? tr(err.message) : tx('初期化中に予期せぬエラーが発生しました。', 'An unexpected error occurred during reset.', 'Error inesperado durante el reinicio.'));
        setIsProcessing(false);
      }
    }, 100);
  };

  return (
    <div
      className="fixed inset-0 z-[100] overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-modal-title"
    >
      <div className="relative w-full max-w-lg bg-[#121926] border border-red-800/70 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5 my-auto text-left">

        <button
          type="button"
          onClick={onClose}
          disabled={isProcessing}
          className="absolute top-4 right-4 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          aria-label={t.close}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-start gap-4 pr-8">
          <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/40 flex items-center justify-center shrink-0 text-red-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-red-400">
              {tx('危険な操作', 'Danger Zone', 'Zona de Peligro')}
            </div>
            <h3 id="reset-modal-title" className="text-lg sm:text-xl font-bold text-white tracking-tight mt-0.5">
              {tx('キャリアデータを完全に初期化しますか？', 'Reset All Career Save Data?', '¿Reiniciar toda la partida?')}
            </h3>
            <p className="text-xs text-red-300 font-semibold mt-1">
              {tx('※この操作は取り消すことができません', '* This action cannot be undone.', '* Esta acción no se puede deshacer.')}
            </p>
          </div>
        </div>

        {/* Active Career Warning Summary */}
        {state && (
          <div className="bg-red-950/35 border border-red-900/50 rounded-2xl p-3.5 text-xs space-y-2">
            <div className="font-bold text-red-200">
              {tx(
                `現在進行中のキャリア（${activeClubLabel} / ${state.season} · ${state.currentDate}）がすべて失われます。`,
                `All progress in your active career (${activeClubLabel} / ${state.season} · ${state.currentDate}) will be permanently lost.`,
                `Todo el progreso de tu carrera actual (${activeClubLabel} / ${state.season} · ${state.currentDate}) se perderá.`
              )}
            </div>
            <button
              type="button"
              onClick={handleExportBackup}
              disabled={isProcessing}
              className="min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4 text-blue-400 shrink-0" />
              <span>{tx('先にバックアップを書き出す', 'Export Backup First', 'Exportar Respaldo Primero')}</span>
            </button>
            {backupNotice && (
              <div className="text-emerald-300 font-semibold">{backupNotice}</div>
            )}
          </div>
        )}

        {/* Explicit list of deleted vs preserved data */}
        <div className="bg-[#0e1420]/85 border border-white/[0.08] rounded-2xl p-4 space-y-3">
          <div>
            <div className="text-xs font-extrabold text-rose-400 mb-1.5">
              {tx('削除されるデータ:', 'Data that will be permanently deleted:', 'Datos que se eliminarán permanentemente:')}
            </div>
            <ul className="text-xs text-slate-200 space-y-1 list-disc list-inside leading-relaxed">
              <li>{tx('監督プロフィール・クラブ就任履歴・理事会信頼度', 'Manager profile, club career progress & board trust', 'Perfil del mánager, progreso del club y confianza directiva')}</li>
              <li>{tx('移籍履歴・交渉履歴・スカウト候補・SNS履歴', 'Transfer history, negotiations, scouting reports & SNS feed', 'Historial de fichajes, negociaciones, ojeo y redes sociales')}</li>
              <li>{tx('試合結果・順位表・大会記録・獲得タイトル履歴', 'Match results, standings, competition records & trophy cabinet', 'Resultados, clasificaciones, torneos y palmarés')}</li>
              <li>{tx('選手成長・契約更新・怪我履歴・代表監督履歴', 'Player progression, contract renewals & national team records', 'Progreso de jugadores, contratos y carrera con selección')}</li>
            </ul>
          </div>

          <div className="pt-2 border-t border-white/[0.07] text-xs text-slate-400 space-y-1">
            <div className="flex items-center gap-1.5 text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="font-semibold">{tx('保持されるベースデータ:', 'Preserved Base Data:', 'Datos base conservados:')}</span>
            </div>
            <p className="pl-5 text-slate-400 leading-snug">
              {tx(
                '実在クラブ・実在選手データベース・初期能力・大会形式はそのまま維持されます。',
                'All real clubs, players, base attributes, and competition structures are preserved.',
                'Todos los clubes, jugadores, atributos base y formatos de competición se conservan.'
              )}
            </p>
          </div>
        </div>

        {/* Required Confirmation Keyword Input */}
        <div className="space-y-2">
          <label htmlFor="reset-keyword-input" className="block text-xs font-bold text-slate-200">
            {tx(
              `誤操作防止のため、下に「${requiredKeyword}」と入力してください:`,
              `Type "${requiredKeyword}" below to unlock reset:`,
              `Escribe "${requiredKeyword}" debajo para confirmar:`
            )}
          </label>
          <input
            id="reset-keyword-input"
            type="text"
            value={confirmInput}
            onChange={(e) => setConfirmInput(e.target.value)}
            placeholder={requiredKeyword}
            autoComplete="off"
            disabled={isProcessing}
            className="w-full px-4 py-2.5 min-h-[44px] rounded-xl bg-[#0b0f17] border border-white/[0.10] focus:border-red-500 focus:outline-none text-sm font-bold text-white placeholder:text-slate-600"
          />
        </div>

        {errorMessage && (
          <div className="bg-red-950/60 border border-red-700/60 rounded-xl p-3 text-xs text-red-200 leading-relaxed">
            {errorMessage}
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {t.cancel}
          </button>

          <button
            type="button"
            onClick={handleExecuteReset}
            disabled={!isKeywordMatched || isProcessing}
            className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:border disabled:border-white/[0.10] text-white text-xs sm:text-sm font-bold shadow-lg shadow-red-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            {isProcessing ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>{tx('初期化処理中...', 'Resetting...', 'Reiniciando...')}</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4" />
                <span>{tx('完全に初期化する', 'Confirm Career Reset', 'Confirmar Reinicio')}</span>
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};
