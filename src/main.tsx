import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { LanguageProvider } from './i18n/LanguageContext';
import { ThemeProvider } from './theme/ThemeContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { getSavedLanguage } from './i18n/translations';

function renderBootFallback(reason: string) {
  const rootEl = document.getElementById('root');
  if (!rootEl || rootEl.childElementCount > 0) return;

  const lang = getSavedLanguage();
  const title =
    lang === 'en'
      ? 'Unable to display screen cleanly'
      : lang === 'es'
        ? 'No se pudo cargar la pantalla correctamente'
        : '画面の起動中に問題が発生しました';
  const desc =
    lang === 'en'
      ? 'Your saved career data is safely preserved. Click Reload to recover.'
      : lang === 'es'
        ? 'Tus datos de carrera están seguros. Pulsa Recargar para continuar.'
        : 'セーブデータは安全に保護されています。下のボタンから再読み込みしてください。';
  const btn =
    lang === 'en' ? 'Reload App' : lang === 'es' ? 'Recargar' : '再読み込み';

  const wrap = document.createElement('div');
  wrap.className = 'min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6';

  const card = document.createElement('div');
  card.className = 'max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-2xl';

  const h = document.createElement('h2');
  h.className = 'text-base font-bold text-white';
  h.textContent = title;

  const p = document.createElement('p');
  p.className = 'text-xs text-slate-400 leading-relaxed';
  p.textContent = desc;

  const errEl = document.createElement('p');
  errEl.className = 'text-[11px] font-mono text-rose-300 break-all';
  errEl.textContent = reason;

  const reloadBtn = document.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.className = 'px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer';
  reloadBtn.textContent = btn;
  reloadBtn.onclick = () => window.location.reload();

  card.append(h, p, errEl, reloadBtn);
  wrap.appendChild(card);
  rootEl.replaceChildren(wrap);
}

if (typeof window !== 'undefined') {
  window.addEventListener('error', (ev) => {
    const rootEl = document.getElementById('root');
    if (rootEl && rootEl.childElementCount === 0) {
      renderBootFallback(ev.message || 'Runtime startup error');
    }
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const rootEl = document.getElementById('root');
    if (rootEl && rootEl.childElementCount === 0) {
      const msg = ev.reason instanceof Error ? ev.reason.message : String(ev.reason || 'Unhandled promise rejection');
      renderBootFallback(msg);
    }
  });
}

try {
  const rootElement = document.getElementById('root');
  if (!rootElement) {
    throw new Error('Root mount element #root was not found.');
  }
  const initialLang = getSavedLanguage();
  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary
        fullScreen
        fallbackTitle={
          initialLang === 'en'
            ? 'An unexpected error occurred while rendering the app'
            : initialLang === 'es'
              ? 'Ocurrió un error inesperado al mostrar la aplicación'
              : 'アプリの描画中に予期しないエラーが発生しました'
        }
        resetLabel={
          initialLang === 'en' ? 'Reload Screen' : initialLang === 'es' ? 'Recargar pantalla' : '画面を再読み込みする'
        }
        onResetView={() => window.location.reload()}
      >
        <ThemeProvider>
          <LanguageProvider>
            <App />
          </LanguageProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
} catch (err) {
  renderBootFallback(err instanceof Error ? err.message : String(err));
}

