import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { getSavedLanguage } from '../../i18n/translations';
import { recordMatchDiagnostic } from '../../engine/matchDiagnostics';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  onResetView?: () => void;
  resetLabel?: string;
  resetKey?: string | number;
  fullScreen?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected render error'
    };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && this.props.resetKey !== undefined && this.props.resetKey !== prevProps.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught UI error:', error, info);
    recordMatchDiagnostic({
      level: 'error',
      stage: 'ui_error',
      message: error?.message || 'React ErrorBoundary caught UI error',
      stack: info?.componentStack || error?.stack,
      error
    });
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (this.props.onResetView) {
      this.props.onResetView();
    }
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      const lang = getSavedLanguage();
      const defaultTitle =
        lang === 'en'
          ? 'An error occurred while rendering this view'
          : lang === 'es'
            ? 'Se produjo un error al mostrar esta pantalla'
            : '画面の表示中にエラーが発生しました';
      const bodyText =
        lang === 'en'
          ? 'Your save data is safely preserved. Use the button below to return.'
          : lang === 'es'
            ? 'Tus datos guardados están a salvo. Pulsa el botón para volver.'
            : 'セーブデータは安全に保持されています。下のボタンから元の画面へ復帰できます。';
      const defaultResetLabel =
        lang === 'en'
          ? 'Return to Home'
          : lang === 'es'
            ? 'Volver al Inicio'
            : 'ホーム画面へ復帰する';

      return (
        <div
          className={
            this.props.fullScreen
              ? 'min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4'
              : 'my-4'
          }
        >
          <div className="bg-slate-900 border border-rose-500/40 rounded-3xl p-6 text-center space-y-4 shadow-2xl max-w-md w-full mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-white">
                {this.props.fallbackTitle || defaultTitle}
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {bodyText}
              </p>
              {this.state.errorMessage && (
                <p className="text-[11px] font-mono text-rose-300/80 break-all pt-1">
                  {this.state.errorMessage}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={this.handleRecover}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{this.props.resetLabel || defaultResetLabel}</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
