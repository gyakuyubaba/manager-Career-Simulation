export type MatchDiagLevel = 'info' | 'warn' | 'error';

export type MatchDiagStage =
  | 'view_mount'
  | 'kickoff'
  | 'tick'
  | 'resim'
  | 'halftime'
  | 'incident'
  | 'sub'
  | 'pk'
  | 'complete'
  | 'apply_world'
  | 'live_save'
  | 'restore'
  | 'ui_error';

export interface MatchDiagnosticEntry {
  ts: string;
  level: MatchDiagLevel;
  stage: MatchDiagStage;
  fixtureId?: string;
  minute?: number;
  phase?: string;
  playerCount?: number;
  snapBytes?: number;
  jsHeapMB?: number;
  message: string;
  stack?: string;
}

const DIAG_STORAGE_KEY = 'fm26_match_diagnostics_v1';
const MAX_DIAG_ENTRIES = 60;
let memoryDiagnostics: MatchDiagnosticEntry[] = [];
let lastStorageFlushMs = 0;

function readJsHeapMB(): number | undefined {
  try {
    const perf = typeof performance !== 'undefined' ? (performance as any) : null;
    const used = perf?.memory?.usedJSHeapSize;
    if (typeof used === 'number' && Number.isFinite(used)) {
      return Math.round((used / (1024 * 1024)) * 10) / 10;
    }
  } catch {
    // Non-Chromium browsers do not expose performance.memory
  }
  return undefined;
}

function hydrateInitialDiagnostics(): void {
  if (memoryDiagnostics.length > 0) return;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(DIAG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryDiagnostics = parsed.slice(-MAX_DIAG_ENTRIES);
          return;
        }
      }
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(DIAG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryDiagnostics = parsed.slice(-MAX_DIAG_ENTRIES);
        }
      }
    }
  } catch {
    // Ignore corrupt or unavailable storage
  }
}

function flushDiagnosticsStorage(force: boolean): void {
  try {
    if (typeof window === 'undefined') return;
    const now = Date.now();
    if (!force && now - lastStorageFlushMs < 1500) return;
    lastStorageFlushMs = now;
    const serialized = JSON.stringify(memoryDiagnostics.slice(-MAX_DIAG_ENTRIES));
    if (serialized.length > 24000) return;
    if (window.sessionStorage) {
      window.sessionStorage.setItem(DIAG_STORAGE_KEY, serialized);
    }
    if (force && window.localStorage) {
      window.localStorage.setItem(DIAG_STORAGE_KEY, serialized);
    }
  } catch {
    // Never throw from diagnostics
  }
}

export function recordMatchDiagnostic(
  entry: Omit<MatchDiagnosticEntry, 'ts' | 'jsHeapMB'> & { error?: unknown }
): void {
  try {
    hydrateInitialDiagnostics();
    const { error, ...rest } = entry;
    let stackStr = rest.stack;
    let msg = rest.message;
    if (error instanceof Error) {
      if (!msg) msg = error.message;
      if (!stackStr && error.stack) stackStr = error.stack.slice(0, 320);
    } else if (error && !msg) {
      msg = String(error);
    }

    const record: MatchDiagnosticEntry = {
      ...rest,
      message: (msg || '').slice(0, 280),
      ...(stackStr ? { stack: stackStr.slice(0, 320) } : {}),
      ts: new Date().toISOString(),
      jsHeapMB: readJsHeapMB()
    };

    memoryDiagnostics = [...memoryDiagnostics.slice(-(MAX_DIAG_ENTRIES - 1)), record];
    flushDiagnosticsStorage(entry.level === 'error');
  } catch {
    // Diagnostics must never crash the app
  }
}

export function getMatchDiagnostics(): MatchDiagnosticEntry[] {
  hydrateInitialDiagnostics();
  return [...memoryDiagnostics];
}

export function getLastMatchFailureSummary(): MatchDiagnosticEntry | null {
  hydrateInitialDiagnostics();
  for (let i = memoryDiagnostics.length - 1; i >= 0; i--) {
    if (memoryDiagnostics[i].level === 'error') {
      return memoryDiagnostics[i];
    }
  }
  return null;
}

export function clearMatchDiagnostics(): void {
  memoryDiagnostics = [];
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage?.removeItem(DIAG_STORAGE_KEY);
      window.localStorage?.removeItem(DIAG_STORAGE_KEY);
    }
  } catch {
    // Ignore storage cleanup errors
  }
}
