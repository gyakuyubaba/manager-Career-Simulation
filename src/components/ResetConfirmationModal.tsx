import React, { useState, useEffect } from 'react';
import { RotateCcw, AlertTriangle, ShieldCheck, X } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<{ success: boolean; error?: string }> | { success: boolean; error?: string };
}

export const ResetConfirmationModal: React.FC<Props> = ({ isOpen, onClose, onConfirm }) => {
  const { language, t, tx, tr } = useI18n();
  const [confirmInput, setConfirmInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requiredKeyword = language === 'en' ? 'RESET' : language === 'es' ? 'REINICIAR' : 'リセット';
  const normalizedInput = confirmInput.trim().toUpperCase();
  const isKeywordMatched =
    confirmInput.trim() === requiredKeyword ||
    normalizedInput === 'RESET' ||
    (language === 'es' && normalizedInput === 'REINICIAR');

  useEffect(() => {
    if (!isOpen) {
      setConfirmInput('');
      setErrorMessage(null);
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
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5 my-auto text-left">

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
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center shrink-0 text-red-400">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h3 id="reset-modal-title" className="text-lg sm:text-xl font-bold text-white tracking-tight">
              {tx('キャリアデータを完全に初期化しますか？', 'Reset All Career Save Data?', '¿Reiniciar toda la partida?')}
            </h3>
            <p className="text-xs text-red-300 font-semibold mt-1">
              {tx('※この操作は取り消すことができません', '* This action cannot be undone.', '* Esta acción no se puede deshacer.')}
            </p>
          </div>
        </div>

        {/* Explicit list of deleted vs preserved data */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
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

          <div className="pt-2 border-t border-slate-800/80 text-xs text-slate-400 space-y-1">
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
            className="w-full px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-950 border border-slate-700 focus:border-red-500 focus:outline-none text-sm font-bold text-white placeholder:text-slate-600"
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
            className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:border disabled:border-slate-700 text-white text-xs sm:text-sm font-bold shadow-lg shadow-red-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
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
