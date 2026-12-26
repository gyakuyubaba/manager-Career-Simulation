import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export type ThemePreference = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'fm26_app_theme';

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (pref: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function getSavedThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'dark';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light' || raw === 'system') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'dark';
  }
  try {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function resolveThemePreference(pref: ThemePreference): ResolvedTheme {
  return pref === 'system' ? resolveSystemTheme() : pref;
}

export function applyThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', resolved === 'light' ? '#f1f5f9' : '#0b0f17');
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => getSavedThemePreference());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveThemePreference(getSavedThemePreference())
  );

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    const nextResolved = resolveThemePreference(next);
    setResolvedTheme(nextResolved);
    applyThemeToDocument(nextResolved);
  }, []);

  useEffect(() => {
    const nextResolved = resolveThemePreference(preference);
    setResolvedTheme(nextResolved);
    applyThemeToDocument(nextResolved);
  }, [preference]);

  useEffect(() => {
    if (preference !== 'system' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia('(prefers-color-scheme: light)');
    const handleChange = () => {
      const nextResolved: ResolvedTheme = mql.matches ? 'light' : 'dark';
      setResolvedTheme(nextResolved);
      applyThemeToDocument(nextResolved);
    };
    handleChange();
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleChange);
      return () => mql.removeEventListener('change', handleChange);
    }
    mql.addListener(handleChange);
    return () => mql.removeListener(handleChange);
  }, [preference]);

  useEffect(() => {
    const handleStorage = (ev: StorageEvent) => {
      if (ev.key !== THEME_STORAGE_KEY) return;
      const next = ev.newValue === 'light' || ev.newValue === 'system' || ev.newValue === 'dark' ? ev.newValue : 'dark';
      setPreferenceState(next);
      const nextResolved = resolveThemePreference(next);
      setResolvedTheme(nextResolved);
      applyThemeToDocument(nextResolved);
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return (
    <ThemeContext.Provider value={{ preference, resolvedTheme, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      preference: 'dark',
      resolvedTheme: 'dark',
      setPreference: () => {}
    };
  }
  return ctx;
}
