/**
 * Football Manager 2026/27: Permanent Storage & Save Management Engine
 * 
 * Solves critical data loss issues:
 * 1. Primary IndexedDB Storage: Eliminates 5MB LocalStorage quota limit (Game state is ~7.2MB).
 * 2. 3-Generation Rolling Backups: current_career -> backup_previous -> backup_old.
 * 3. Migration pipeline: Never deletes multi-season progress or clears saves on update.
 * 4. Legacy Key Harvester: Automatically finds and upgrades old v1-v5 LocalStorage saves.
 * 5. Concurrency protection & write queue to prevent race condition overwrites.
 * 6. File Export & Import for manual physical backups.
 */

import {
  GameWorldState,
  DifficultySettings,
  GameSettings,
  DEFAULT_GAME_SETTINGS,
  LiveMatchSnapshot,
  MatchFixture,
  Player
} from '../types/game';
import { REPAIR_SAVE_DATA_INTEGRITY } from './dataValidator';
import { ensureSmartphoneState } from './smartphoneEngine';
import { ensureNationalWorldState } from './nationalTeamEngine';
import { getSavedLanguage } from '../i18n/translations';
import { compactFinishedFixture, validateAndRepairSeasonSchedule } from './dateEngine';
import { recordMatchDiagnostic } from './matchDiagnostics';
import { sanitizePlayerSkills } from './skillEngine';

export const CURRENT_SCHEMA_VERSION = 13;
export const CURRENT_ROSTER_DATA_VERSION = '2026_27_V11_VERIFIED_2026_12';
export const APP_CODE_VERSION = '2026.2.6';
export const DB_NAME = 'FootballManager2026_CareerDB';
export const DB_VERSION = 1;
export const STORE_NAME = 'career_saves';

export const PRIMARY_SLOT_ID = 'current_career';
export const BACKUP_PREV_SLOT_ID = 'backup_previous';
export const BACKUP_OLD_SLOT_ID = 'backup_old';
export const BACKUP_PRE_RESET_SLOT_ID = 'backup_pre_reset';
export const BACKUP_PRE_MIGRATION_SLOT_ID = 'backup_pre_migration';
export const BACKUP_MANIFEST_ID = 'backup_manifest_v1';
export const LIVE_MATCH_SNAPSHOT_ID = 'live_match_snapshot_v1';

export const MAX_DAILY_AUTO_BACKUPS = 10;
export const MAX_MANUAL_BACKUPS = 10;
export const MAX_MILESTONE_BACKUPS = 30;

export const LEGACY_STORAGE_KEYS = [
  'fm26_career_save_v5_pure_europe',
  'fm26_career_save_v5',
  'fm26_career_save_v4',
  'fm26_career_save_v3',
  'fm26_career_save_v2',
  'fm26_career_save_v1',
  'fm26_career_save',
  'fm26_save'
];

export type BackupCategory =
  | 'daily_auto'
  | 'manual'
  | 'season_start'
  | 'season_end'
  | 'transfer_window_open'
  | 'important_event';

export interface BackupManifestEntry {
  id: string;
  backupType: BackupCategory;
  label: string;
  createdAt: string;
  gameDate: string;
  season: string;
  clubId: string | null;
  clubName: string;
  managerName: string;
  transferBudget: number;
  careerTrophies: number;
  checksum: number;
  protected: boolean;
}

export interface SaveMetadata {
  managerName: string;
  managerAge: number;
  managerNationality: string;
  clubId: string | null;
  clubName: string;
  currentDate: string;
  season: string;
  transferBudget: number;
  careerTrophies: number;
}

export interface SaveEnvelope {
  id: string; // Slot ID
  schemaVersion: number;
  rosterDataVersion?: string;
  appVersion: string;
  savedAt: string; // ISO string
  checksum: number;
  state: GameWorldState;
  metadata: SaveMetadata;
  backupType?: BackupCategory;
  backupLabel?: string;
}

interface BackupManifestRecord {
  id: string;
  entries: BackupManifestEntry[];
  updatedAt: string;
}

interface LiveMatchIDBRecord {
  id: string;
  snapshot: LiveMatchSnapshot;
  updatedAt: string;
}

// In-memory fallback ONLY for environments without IndexedDB (e.g., node test runner)
const HAS_INDEXED_DB = typeof indexedDB !== 'undefined';
const inMemoryStore: Record<string, any> = {};

/**
 * Fast 32-bit FNV-1a checksum for integrity validation
 */
export function computeStateChecksum(state: GameWorldState): number {
  const str = `${state.manager?.name || ''}:${state.userClubId || ''}:${state.currentDate}:${state.season}:${Object.keys(state.clubs || {}).length}`;
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Validates integrity of GameWorldState structure
 */
export function validateStateIntegrity(state: any): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!state || typeof state !== 'object') {
    return { isValid: false, errors: ['セーブデータが空かオブジェクトではありません'] };
  }

  if (!state.manager || typeof state.manager !== 'object' || !state.manager.name) {
    errors.push('監督プロフィール情報が欠損しています');
  }

  if (!state.currentDate || typeof state.currentDate !== 'string') {
    errors.push('ゲーム内進行日付が欠損しています');
  }

  if (!state.clubs || typeof state.clubs !== 'object' || Object.keys(state.clubs).length < 20) {
    errors.push('登録クラブデータが不足または破損しています');
  }

  if (!state.players || typeof state.players !== 'object' || Object.keys(state.players).length < 100) {
    errors.push('登録選手データが不足または破損しています');
  }

  if (!state.standings || typeof state.standings !== 'object') {
    errors.push('リーグ順位表データが破損しています');
  }

  if (!Array.isArray(state.fixtures)) {
    errors.push('試合日程データが破損しています');
  }

  return { isValid: errors.length === 0, errors };
}

/**
 * Extracts metadata for easy listing / inspection
 */
export function extractMetadata(state: GameWorldState): SaveMetadata {
  const userClub = state.userClubId && state.clubs ? state.clubs[state.userClubId] : null;
  return {
    managerName: state.manager?.name || '未設定',
    managerAge: state.manager?.age || 45,
    managerNationality: state.manager?.nationality || '日本',
    clubId: state.userClubId || null,
    clubName: userClub?.name || (state.userClubId ? state.userClubId : '無所属'),
    currentDate: state.currentDate || '2026-07-01',
    season: state.season || '2026/27',
    transferBudget: userClub?.transferBudget || 0,
    careerTrophies: state.manager?.careerTrophies || 0
  };
}

/**
 * Open IndexedDB database with error handling
 */
function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB is not supported in this environment'));
    }

    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('IndexedDB open timed out'));
      }
    }, 3000);

    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onblocked = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error('IndexedDB open blocked by another connection'));
        }
      };

      request.onsuccess = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(request.result);
        } else {
          try {
            request.result.close();
          } catch {
            // ignore
          }
        }
      };
      request.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(request.error || new Error('Failed to open IndexedDB'));
        }
      };
    } catch (err) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err instanceof Error ? err : new Error('Failed to invoke IndexedDB open'));
      }
    }
  });
}

/**
 * Low-level write to IndexedDB (always mirrors into inMemoryStore first)
 */
async function writeRecordToIDB(record: { id: string; [key: string]: any }): Promise<void> {
  if (!HAS_INDEXED_DB || record.id === BACKUP_MANIFEST_ID) {
    inMemoryStore[record.id] = record;
  }
  try {
    const db = await openIDB();
    return await new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { db.close(); } catch {}
          reject(new Error('IDB write timed out'));
        }
      }, 3000);

      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);

      req.onsuccess = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve();
        }
      };
      req.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(req.error || new Error('IDB put failed'));
        }
      };
      tx.oncomplete = () => { try { db.close(); } catch {} };
      tx.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(tx.error || new Error('IDB transaction failed'));
        }
      };
    });
  } catch {
    inMemoryStore[record.id] = record;
  }
}

async function writeEnvelopeToIDB(envelope: SaveEnvelope): Promise<void> {
  return writeRecordToIDB(envelope);
}

/**
 * Low-level read from IndexedDB
 */
async function readRecordFromIDB<T = any>(id: string): Promise<T | null> {
  try {
    const db = await openIDB();
    return await new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { db.close(); } catch {}
          reject(new Error('IDB read timed out'));
        }
      }, 3000);

      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);

      req.onsuccess = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve((req.result || inMemoryStore[id] || null) as T | null);
        }
      };
      req.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(req.error || new Error('IDB get failed'));
        }
      };
      tx.oncomplete = () => { try { db.close(); } catch {} };
      tx.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(tx.error || new Error('IDB transaction failed'));
        }
      };
    });
  } catch {
    return (inMemoryStore[id] || null) as T | null;
  }
}

async function readEnvelopeFromIDB(id: string): Promise<SaveEnvelope | null> {
  return readRecordFromIDB<SaveEnvelope>(id);
}

/**
 * Low-level delete from IndexedDB
 */
async function deleteEnvelopeFromIDB(id: string): Promise<void> {
  delete inMemoryStore[id];
  try {
    const db = await openIDB();
    return await new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { db.close(); } catch {}
          reject(new Error('IDB delete timed out'));
        }
      }, 3000);

      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);

      req.onsuccess = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve();
        }
      };
      req.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(req.error || new Error('IDB delete failed'));
        }
      };
      tx.oncomplete = () => { try { db.close(); } catch {} };
      tx.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(tx.error || new Error('IDB transaction failed'));
        }
      };
    });
  } catch {
    // Already removed from inMemoryStore
  }
}


export function normalizeGameSettings(
  raw?: Partial<GameSettings> | null,
  difficulty?: Partial<DifficultySettings> | null,
  autoSubFallback?: boolean
): GameSettings {
  const savedLang = getSavedLanguage();
  return {
    game: {
      ...DEFAULT_GAME_SETTINGS.game,
      ...(raw?.game || {})
    },
    match: {
      ...DEFAULT_GAME_SETTINGS.match,
      defaultAutoSub: autoSubFallback ?? DEFAULT_GAME_SETTINGS.match.defaultAutoSub,
      ...(raw?.match || {}),
      instantSkipStopAtHalftime:
        raw?.match && typeof raw.match.instantSkipStopAtHalftime === 'boolean'
          ? raw.match.instantSkipStopAtHalftime
          : true
    },
    career: {
      ...DEFAULT_GAME_SETTINGS.career,
      ...(difficulty?.injuryFrequency ? { injuryFrequency: difficulty.injuryFrequency } : {}),
      ...(difficulty?.transferDifficulty ? { transferDifficulty: difficulty.transferDifficulty } : {}),
      ...(difficulty?.aiTransferActivity ? { aiTransferActivity: difficulty.aiTransferActivity } : {}),
      ...(difficulty?.playerGrowthRate ? { playerGrowthRate: difficulty.playerGrowthRate } : {}),
      ...(difficulty?.matchGoalRate ? { matchGoalRate: difficulty.matchGoalRate } : {}),
      ...(difficulty?.managerJobDifficulty ? { managerJobDifficulty: difficulty.managerJobDifficulty } : {}),
      ...(raw?.career || {})
    },
    notifications: {
      ...DEFAULT_GAME_SETTINGS.notifications,
      ...(raw?.notifications || {})
    },
    language: raw?.language || savedLang || DEFAULT_GAME_SETTINGS.language
  };
}


/**
 * Concurrency Mutex & Queue for Saves
 */
class StorageSaveManager {
  private isProcessing = false;
  private pendingState: GameWorldState | null = null;
  private pendingResolvers: Array<(res: { success: boolean; error?: string }) => void> = [];
  private lastSavedRef: WeakRef<GameWorldState> | null = null;
  private lastSavedRefDirect: GameWorldState | null = null;

  public async requestSave(state: GameWorldState): Promise<{ success: boolean; error?: string }> {
    const prevRef = this.lastSavedRef ? this.lastSavedRef.deref() : this.lastSavedRefDirect;
    if (!this.isProcessing && !this.pendingState && prevRef === state) {
      return { success: true };
    }
    if (this.pendingState === state) {
      return new Promise((resolve) => {
        this.pendingResolvers.push(resolve);
      });
    }
    return new Promise((resolve) => {
      this.pendingState = state;
      this.pendingResolvers.push(resolve);
      this.processQueue();
    });
  }

  private async processQueue() {
    if (this.isProcessing) return;
    if (!this.pendingState) return;

    this.isProcessing = true;
    const currentStateToSave = this.pendingState;
    this.pendingState = null;
    const resolvers = [...this.pendingResolvers];
    this.pendingResolvers = [];

    let result: { success: boolean; error?: string } = { success: false };
    try {
      result = await executePhysicalSave(currentStateToSave);
      if (result.success) {
        if (typeof WeakRef === 'function') {
          this.lastSavedRef = new WeakRef(currentStateToSave);
        } else {
          this.lastSavedRefDirect = currentStateToSave;
        }
      }
    } catch (err: any) {
      result = { success: false, error: err?.message || 'セーブ処理中に例外が発生しました' };
    } finally {
      this.isProcessing = false;
      resolvers.forEach(r => r(result));
      if (this.pendingState) {
        this.processQueue();
      }
    }
  }
}

const saveManagerInstance = new StorageSaveManager();

function safeCloneWorldState(state: GameWorldState): GameWorldState {
  try {
    if (typeof structuredClone === 'function') {
      return structuredClone(state);
    }
  } catch {
    // Fallback to JSON clone
  }
  return JSON.parse(JSON.stringify(state)) as GameWorldState;
}

function buildBackupEntry(
  id: string,
  backupType: BackupCategory,
  label: string,
  metadata: SaveMetadata,
  checksum: number,
  createdAt: string
): BackupManifestEntry {
  return {
    id,
    backupType,
    label,
    createdAt,
    gameDate: metadata.currentDate,
    season: metadata.season,
    clubId: metadata.clubId,
    clubName: metadata.clubName,
    managerName: metadata.managerName,
    transferBudget: metadata.transferBudget,
    careerTrophies: metadata.careerTrophies,
    checksum,
    protected: backupType !== 'daily_auto'
  };
}

function isProtectedBackupType(type: BackupCategory): boolean {
  return type !== 'daily_auto';
}

function pruneBackupManifestEntries(
  entries: BackupManifestEntry[]
): { kept: BackupManifestEntry[]; removedIds: string[] } {
  const daily = entries
    .filter(e => e.backupType === 'daily_auto')
    .sort((a, b) => b.gameDate.localeCompare(a.gameDate) || b.createdAt.localeCompare(a.createdAt));

  // Ensure strictly 1 entry per gameDate
  const seenDates = new Set<string>();
  const uniqueDaily: BackupManifestEntry[] = [];
  const removedIds: string[] = [];

  for (const item of daily) {
    if (seenDates.has(item.gameDate)) {
      removedIds.push(item.id);
    } else {
      seenDates.add(item.gameDate);
      uniqueDaily.push(item);
    }
  }

  const keptDaily = uniqueDaily.slice(0, MAX_DAILY_AUTO_BACKUPS);
  for (const dropped of uniqueDaily.slice(MAX_DAILY_AUTO_BACKUPS)) {
    removedIds.push(dropped.id);
  }

  const manual = entries
    .filter(e => e.backupType === 'manual')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const keptManual = manual.slice(0, MAX_MANUAL_BACKUPS);
  for (const dropped of manual.slice(MAX_MANUAL_BACKUPS)) {
    removedIds.push(dropped.id);
  }

  // Milestones are strictly protected against auto-save pruning (only capped at generous 30)
  const milestones = entries
    .filter(e => e.backupType !== 'daily_auto' && e.backupType !== 'manual')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const keptMilestones = milestones.slice(0, MAX_MILESTONE_BACKUPS);
  for (const dropped of milestones.slice(MAX_MILESTONE_BACKUPS)) {
    removedIds.push(dropped.id);
  }

  const kept = [...keptManual, ...keptMilestones, ...keptDaily].sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || b.gameDate.localeCompare(a.gameDate)
  );
  return { kept, removedIds };
}

async function readManifestEntries(): Promise<BackupManifestEntry[]> {
  const rec = await readRecordFromIDB<BackupManifestRecord>(BACKUP_MANIFEST_ID);
  return Array.isArray(rec?.entries) ? [...rec.entries] : [];
}

async function writeManifestEntries(entries: BackupManifestEntry[]): Promise<void> {
  const record: BackupManifestRecord = {
    id: BACKUP_MANIFEST_ID,
    entries,
    updatedAt: new Date().toISOString()
  };
  await writeRecordToIDB(record);
}

function updateManifestInMemorySync(newEntry: BackupManifestEntry): {
  kept: BackupManifestEntry[];
  removedIds: string[];
} {
  const existingRecord = inMemoryStore[BACKUP_MANIFEST_ID] as BackupManifestRecord | undefined;
  const currentEntries: BackupManifestEntry[] = Array.isArray(existingRecord?.entries)
    ? [...existingRecord.entries]
    : [];
  const filtered = currentEntries.filter(e => e.id !== newEntry.id);
  filtered.unshift(newEntry);
  const { kept, removedIds } = pruneBackupManifestEntries(filtered);
  for (const rId of removedIds) {
    delete inMemoryStore[rId];
  }
  inMemoryStore[BACKUP_MANIFEST_ID] = {
    id: BACKUP_MANIFEST_ID,
    entries: kept,
    updatedAt: new Date().toISOString()
  };
  return { kept, removedIds };
}

/**
 * Executes physical save to primary slot, updates 1-per-day auto-backup,
 * and rotates legacy crash-fallback slots ONLY when the in-game date advances.
 */
async function executePhysicalSave(state: GameWorldState): Promise<{ success: boolean; error?: string }> {
  // 1. Validate state integrity
  const validation = validateStateIntegrity(state);
  if (!validation.isValid) {
    return { success: false, error: `整合性エラー: ${validation.errors.join(', ')}` };
  }

  try {
    const now = new Date().toISOString();
    const checksum = computeStateChecksum(state);
    const metadata = extractMetadata(state);
    const gameDate = metadata.currentDate;

    // 2. Date-gated rolling crash fallback (only rotates when in-game day changes so repeated same-day saves never push out prior days)
    const currentPrimary = await readEnvelopeFromIDB(PRIMARY_SLOT_ID);
    if (currentPrimary && currentPrimary.state) {
      const prevPrimaryDate = currentPrimary.metadata?.currentDate;
      if (prevPrimaryDate && prevPrimaryDate !== gameDate) {
        const prevBackup = await readEnvelopeFromIDB(BACKUP_PREV_SLOT_ID);
        if (prevBackup && prevBackup.metadata?.currentDate !== prevPrimaryDate) {
          await writeEnvelopeToIDB({ ...prevBackup, id: BACKUP_OLD_SLOT_ID });
        }
        await writeEnvelopeToIDB({ ...currentPrimary, id: BACKUP_PREV_SLOT_ID });
      }
    }

    const normalizedState: GameWorldState = {
      ...state,
      activeLiveMatch: null,
      season: state.season || '2026/27',
      rosterDataVersion: CURRENT_ROSTER_DATA_VERSION
    };

    // 3. Write new envelope into primary
    const envelope: SaveEnvelope = {
      id: PRIMARY_SLOT_ID,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      rosterDataVersion: CURRENT_ROSTER_DATA_VERSION,
      appVersion: APP_CODE_VERSION,
      savedAt: now,
      checksum,
      state: normalizedState,
      metadata
    };
    await writeEnvelopeToIDB(envelope);

    // 4. Structured Daily Auto Backup (strictly 1 slot per in-game date)
    const dailySlotId = `backup_auto_${gameDate}`;
    const existingEntries = await readManifestEntries();
    const existingDaily = existingEntries.find(e => e.id === dailySlotId);
    const shouldWriteDailyBackup = !existingDaily || existingDaily.checksum !== checksum;
    if (shouldWriteDailyBackup) {
      const dailyLabel = `自動バックアップ (${gameDate})`;
      const dailyEnvelope: SaveEnvelope = {
        ...envelope,
        id: dailySlotId,
        backupType: 'daily_auto',
        backupLabel: dailyLabel
      };
      await writeEnvelopeToIDB(dailyEnvelope);

      const dailyEntry = buildBackupEntry(dailySlotId, 'daily_auto', dailyLabel, metadata, checksum, now);
      const mergedEntries = [dailyEntry, ...existingEntries.filter(e => e.id !== dailySlotId)];
      const { kept, removedIds } = pruneBackupManifestEntries(mergedEntries);
      await writeManifestEntries(kept);
      for (const removedId of removedIds) {
        await deleteEnvelopeFromIDB(removedId);
      }
    }

    // 5. Update compact metadata in localStorage
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem('fm26_last_save_meta', JSON.stringify({
          updatedAt: now,
          managerName: metadata.managerName,
          clubName: metadata.clubName,
          season: metadata.season,
          currentDate: metadata.currentDate
        }));
      } catch {
        // Safe to ignore metadata quota
      }
    }

    return { success: true };
  } catch (err: any) {
    console.error('executePhysicalSave failed:', err);
    recordMatchDiagnostic({
      level: 'error',
      stage: 'live_save',
      message: 'executePhysicalSave failed',
      error: err
    });
    return { success: false, error: err?.message || 'セーブデータの書き込みに失敗しました' };
  }
}

/**
 * Public asynchronous API to save game state safely
 */
export async function saveGameToStorage(state: GameWorldState): Promise<{ success: boolean; error?: string }> {
  return saveManagerInstance.requestSave(state);
}

/**
 * Create a dedicated Manual Backup (protected from auto-save overwrites)
 */
export async function createManualBackup(
  state: GameWorldState,
  customLabel?: string
): Promise<{ success: boolean; entry?: BackupManifestEntry; error?: string }> {
  const validation = validateStateIntegrity(state);
  if (!validation.isValid) {
    return { success: false, error: `整合性エラー: ${validation.errors.join(', ')}` };
  }
  const now = new Date().toISOString();
  const cloned = safeCloneWorldState(state);
  const metadata = extractMetadata(cloned);
  const checksum = computeStateChecksum(cloned);
  const slotId = `backup_manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const label = (customLabel && customLabel.trim()) || `手動バックアップ (${metadata.currentDate})`;

  const envelope: SaveEnvelope = {
    id: slotId,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    rosterDataVersion: CURRENT_ROSTER_DATA_VERSION,
    appVersion: APP_CODE_VERSION,
    savedAt: now,
    checksum,
    state: {
      ...cloned,
      season: cloned.season || '2026/27',
      rosterDataVersion: CURRENT_ROSTER_DATA_VERSION
    },
    metadata,
    backupType: 'manual',
    backupLabel: label
  };

  await writeEnvelopeToIDB(envelope);
  const entry = buildBackupEntry(slotId, 'manual', label, metadata, checksum, now);
  const existingEntries = await readManifestEntries();
  const merged = [entry, ...existingEntries.filter(e => e.id !== slotId)];
  const { kept, removedIds } = pruneBackupManifestEntries(merged);
  await writeManifestEntries(kept);
  for (const rId of removedIds) {
    await deleteEnvelopeFromIDB(rId);
  }
  return { success: true, entry };
}

/**
 * Create a Milestone Backup (season_start, season_end, transfer_window_open, important_event).
 * Synchronously populates in-memory backup store immediately so synchronous simulation steps
 * are deterministically reflected, then persists asynchronously to IndexedDB.
 */
export async function createMilestoneBackup(
  state: GameWorldState,
  backupType: Exclude<BackupCategory, 'daily_auto' | 'manual'>,
  label?: string,
  dedupeKey?: string
): Promise<{ success: boolean; entry?: BackupManifestEntry; error?: string }> {
  const validation = validateStateIntegrity(state);
  if (!validation.isValid) {
    return { success: false, error: `整合性エラー: ${validation.errors.join(', ')}` };
  }

  const now = new Date().toISOString();
  const cloned = safeCloneWorldState(state);
  const metadata = extractMetadata(cloned);
  const checksum = computeStateChecksum(cloned);
  const safeDedupe = dedupeKey ? dedupeKey.replace(/[^a-zA-Z0-9_-]/g, '_') : `${metadata.currentDate}_${Date.now()}`;
  const slotId = `backup_ms_${backupType}_${safeDedupe}`;
  const defaultLabels: Record<Exclude<BackupCategory, 'daily_auto' | 'manual'>, string> = {
    season_start: `${metadata.season} シーズン開始`,
    season_end: `${metadata.season} シーズン終了`,
    transfer_window_open: `移籍市場開幕 (${metadata.currentDate})`,
    important_event: `重要イベント前 (${metadata.currentDate})`
  };
  const resolvedLabel = label || defaultLabels[backupType];

  const envelope: SaveEnvelope = {
    id: slotId,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    rosterDataVersion: CURRENT_ROSTER_DATA_VERSION,
    appVersion: APP_CODE_VERSION,
    savedAt: now,
    checksum,
    state: {
      ...cloned,
      season: cloned.season || '2026/27',
      rosterDataVersion: CURRENT_ROSTER_DATA_VERSION
    },
    metadata,
    backupType,
    backupLabel: resolvedLabel
  };

  // Sync in-memory update first
  const entry = buildBackupEntry(slotId, backupType, resolvedLabel, metadata, checksum, now);
  inMemoryStore[slotId] = envelope;
  const { kept, removedIds } = updateManifestInMemorySync(entry);

  // Flush to IndexedDB cleanly
  await writeEnvelopeToIDB(envelope);
  const idbExisting = await readManifestEntries();
  const merged = [entry, ...idbExisting.filter(e => e.id !== slotId)];
  const pruned = pruneBackupManifestEntries(merged);
  const finalEntries = pruned.kept.length >= kept.length ? pruned.kept : kept;
  await writeManifestEntries(finalEntries);
  for (const rId of new Set([...removedIds, ...pruned.removedIds])) {
    await deleteEnvelopeFromIDB(rId);
  }
  return { success: true, entry };
}

/**
 * Synchronous helper for simulation engine hooks (dateEngine) that immediately captures
 * an isolated snapshot in memory and persists asynchronously to IndexedDB.
 */
export function recordMilestoneBackupSync(
  state: GameWorldState,
  backupType: Exclude<BackupCategory, 'daily_auto' | 'manual'>,
  label?: string,
  dedupeKey?: string
): BackupManifestEntry | null {
  const validation = validateStateIntegrity(state);
  if (!validation.isValid) return null;

  const metadata = extractMetadata(state);
  const checksum = computeStateChecksum(state);
  const safeDedupe = dedupeKey ? dedupeKey.replace(/[^a-zA-Z0-9_-]/g, '_') : `${metadata.currentDate}_${Date.now()}`;
  const slotId = `backup_ms_${backupType}_${safeDedupe}`;

  // Skip duplicate milestone write if identical slot+checksum already exists in manifest
  const manifestRec = inMemoryStore[BACKUP_MANIFEST_ID] as BackupManifestRecord | undefined;
  const existingEntry = manifestRec?.entries?.find(e => e.id === slotId);
  if (existingEntry && existingEntry.checksum === checksum) {
    return existingEntry;
  }

  const now = new Date().toISOString();
  const defaultLabels: Record<Exclude<BackupCategory, 'daily_auto' | 'manual'>, string> = {
    season_start: `${metadata.season} シーズン開始`,
    season_end: `${metadata.season} シーズン終了`,
    transfer_window_open: `移籍市場開幕 (${metadata.currentDate})`,
    important_event: `重要イベント前 (${metadata.currentDate})`
  };
  const resolvedLabel = label || defaultLabels[backupType];

  const entry = buildBackupEntry(slotId, backupType, resolvedLabel, metadata, checksum, now);
  const { kept, removedIds } = updateManifestInMemorySync(entry);

  const persistEnvelope = () => {
    const envelope: SaveEnvelope = {
      id: slotId,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      rosterDataVersion: CURRENT_ROSTER_DATA_VERSION,
      appVersion: APP_CODE_VERSION,
      savedAt: now,
      checksum,
      state: {
        ...state,
        activeLiveMatch: null,
        season: state.season || '2026/27',
        rosterDataVersion: CURRENT_ROSTER_DATA_VERSION
      },
      metadata,
      backupType,
      backupLabel: resolvedLabel
    };

    if (!HAS_INDEXED_DB) {
      inMemoryStore[slotId] = envelope;
    }

    void writeEnvelopeToIDB(envelope).then(async () => {
      const idbEntries = await readManifestEntries();
      const merged = [entry, ...idbEntries.filter(e => e.id !== slotId)];
      const pruned = pruneBackupManifestEntries(merged);
      await writeManifestEntries(pruned.kept.length >= kept.length ? pruned.kept : kept);
      for (const rId of new Set([...removedIds, ...pruned.removedIds])) {
        await deleteEnvelopeFromIDB(rId);
      }
    }).catch(() => {});
  };

  if (HAS_INDEXED_DB && typeof setTimeout === 'function') {
    setTimeout(persistEnvelope, 0);
  } else {
    persistEnvelope();
  }

  return entry;
}

/**
 * List all available structured backups sorted chronologically (newest first)
 */
export async function listStructuredBackups(): Promise<BackupManifestEntry[]> {
  const idbEntries = await readManifestEntries();
  const memRecord = inMemoryStore[BACKUP_MANIFEST_ID] as BackupManifestRecord | undefined;
  const memEntries = Array.isArray(memRecord?.entries) ? memRecord.entries : [];

  const byId = new Map<string, BackupManifestEntry>();
  for (const e of [...memEntries, ...idbEntries]) {
    if (!byId.has(e.id)) {
      byId.set(e.id, {
        ...e,
        protected: isProtectedBackupType(e.backupType)
      });
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || b.gameDate.localeCompare(a.gameDate)
  );
}

/**
 * Inspect metadata of a specific backup slot for pre-restore comparison UI
 */
export async function getStructuredBackupDetails(
  backupId: string
): Promise<{ entry: BackupManifestEntry; metadata: SaveMetadata; savedAt: string } | null> {
  const env = await readEnvelopeFromIDB(backupId);
  if (!env || !env.state) return null;
  const manifest = await listStructuredBackups();
  const meta = env.metadata || extractMetadata(env.state);
  const entry = manifest.find(e => e.id === backupId) || buildBackupEntry(
    backupId,
    env.backupType || 'manual',
    env.backupLabel || `バックアップ (${meta.currentDate})`,
    meta,
    env.checksum,
    env.savedAt
  );
  return { entry, metadata: meta, savedAt: env.savedAt };
}

/**
 * Restore a selected structured backup into PRIMARY_SLOT_ID safely, preserving pre-restore snapshot.
 */
export async function restoreStructuredBackup(
  backupId: string
): Promise<{ success: boolean; state?: GameWorldState; error?: string }> {
  const env = await readEnvelopeFromIDB(backupId);
  if (!env || !env.state) {
    return { success: false, error: '選択されたバックアップデータが見つかりません。' };
  }
  const validation = validateStateIntegrity(env.state);
  if (!validation.isValid) {
    return { success: false, error: `バックアップ整合性エラー: ${validation.errors.join(', ')}` };
  }

  // Safely archive current career before overwriting
  const currentPrimary = await readEnvelopeFromIDB(PRIMARY_SLOT_ID);
  if (currentPrimary && currentPrimary.state) {
    await writeEnvelopeToIDB({ ...currentPrimary, id: BACKUP_PRE_RESET_SLOT_ID });
  }

  let restored = safeCloneWorldState(env.state);
  const { migrateGameState, merge2026_27MasterRosterIntoSave } = await import('./worldFactory');

  if ((env.schemaVersion || 0) < CURRENT_SCHEMA_VERSION) {
    restored = migrateGameState(restored, env.schemaVersion || 0);
  }
  const isActiveCareer = isExistingActiveCareerSave(restored);
  if (!isActiveCareer && (!restored.rosterDataVersion || restored.rosterDataVersion !== CURRENT_ROSTER_DATA_VERSION)) {
    restored = merge2026_27MasterRosterIntoSave(restored).state;
  }

  restored = normalizeLoadedStateFields(restored);
  restored = REPAIR_SAVE_DATA_INTEGRITY(restored).state;
  restored = validateAndRepairSeasonSchedule(restored).state;

  // Clear stale live-match snapshot on backup restore so restored timeline starts clean
  await writeLiveMatchSnapshotToIDB(null);
  await saveGameToStorage(restored);
  return { success: true, state: restored };
}

export async function deleteStructuredBackup(backupId: string): Promise<boolean> {
  await deleteEnvelopeFromIDB(backupId);
  const entries = await readManifestEntries();
  const next = entries.filter(e => e.id !== backupId);
  await writeManifestEntries(next);
  return true;
}

export async function writeLiveMatchSnapshotToIDB(snapshot: LiveMatchSnapshot | null): Promise<void> {
  try {
    if (!snapshot) {
      await deleteEnvelopeFromIDB(LIVE_MATCH_SNAPSHOT_ID);
      return;
    }
    const record: LiveMatchIDBRecord = {
      id: LIVE_MATCH_SNAPSHOT_ID,
      snapshot,
      updatedAt: new Date().toISOString()
    };
    await writeRecordToIDB(record);
  } catch (err) {
    recordMatchDiagnostic({
      level: 'warn',
      stage: 'live_save',
      fixtureId: snapshot?.fixtureId,
      minute: snapshot?.minute,
      phase: snapshot?.matchPhase,
      message: 'writeLiveMatchSnapshotToIDB failed',
      error: err
    });
  }
}

export async function readLiveMatchSnapshotFromIDB(fixtureId?: string): Promise<LiveMatchSnapshot | null> {
  const rec = await readRecordFromIDB<LiveMatchIDBRecord>(LIVE_MATCH_SNAPSHOT_ID);
  const snap = rec?.snapshot || null;
  if (!snap) return null;
  if (fixtureId && snap.fixtureId !== fixtureId) return null;
  return snap;
}

/**
 * Checks all legacy LocalStorage keys for un-migrated saves
 */
function harvestLegacyLocalStorage(): GameWorldState | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;

  for (const key of LEGACY_STORAGE_KEYS) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        const check = validateStateIntegrity(parsed);
        if (check.isValid) {
          console.info(`Found legacy save under key "${key}". Migrating to permanent IndexedDB storage.`);
          return parsed as GameWorldState;
        }
      }
    } catch (e) {
      // Continue searching
    }
  }
  return null;
}

export function normalizeLoadedStateFields(state: GameWorldState): GameWorldState {
  let next: GameWorldState = { ...state };
  next.autoSubstitutionEnabled = next.autoSubstitutionEnabled ?? next.tactics?.autoSubstitutionEnabled ?? true;
  next.settings = normalizeGameSettings(next.settings, next.difficultySettings, next.autoSubstitutionEnabled);
  if (next.tactics) {
    next.tactics = {
      ...next.tactics,
      placementMode: next.tactics.placementMode || 'formation',
      autoSubstitutionEnabled: next.tactics.autoSubstitutionEnabled ?? next.autoSubstitutionEnabled ?? true
    };
  }
  if (!Array.isArray(next.processedInternationalWindowIds)) {
    next.processedInternationalWindowIds = [];
  }
  if (!Array.isArray(next.processedFifaMatchIds)) {
    next.processedFifaMatchIds = [];
  }
  if (!Array.isArray(next.nationalFriendlyInvitations)) {
    next.nationalFriendlyInvitations = [];
  }
  if (!Array.isArray(next.news)) {
    next.news = [];
  } else if (next.news.length > 150) {
    next.news = next.news.slice(0, 150);
  }
  if (Array.isArray(next.processedMatchIds) && next.processedMatchIds.length > 2500) {
    next.processedMatchIds = next.processedMatchIds.slice(-2000);
  }

  // Non-destructive compaction for legacy bloated saves:
  // Preserves all scores, playerRatings, user match details, stats, trophies, transfers, and season history.
  const uClubId = next.userClubId;
  if (Array.isArray(next.fixtures) && next.fixtures.length > 0) {
    let anyFixtureCompacted = false;
    const compactedFixtures = next.fixtures.map(f => {
      if (!f || f.status !== 'finished') return f;
      const isUser = Boolean(f.isUserMatch || (uClubId && (f.homeClubId === uClubId || f.awayClubId === uClubId)));
      if (isUser) {
        if (f.stats?.liveRatingsByMinute) {
          anyFixtureCompacted = true;
          return compactFinishedFixture(f, true, false);
        }
        return f;
      }
      const needsCompact = Boolean(
        (f.stats && (f.stats.shots !== undefined || f.stats.possession !== undefined || f.stats.liveRatingsByMinute !== undefined)) ||
        (Array.isArray(f.events) && f.events.length > 12)
      );
      if (needsCompact) {
        anyFixtureCompacted = true;
        return compactFinishedFixture(f, false, false);
      }
      return f;
    });
    if (anyFixtureCompacted) {
      next.fixtures = compactedFixtures;
    }
  }

  if (Array.isArray(next.archivedFixtures) && next.archivedFixtures.length > 0) {
    let anyArchiveChanged = false;
    const keptArchived: typeof next.archivedFixtures = [];
    for (let i = 0; i < next.archivedFixtures.length; i++) {
      const f = next.archivedFixtures[i];
      if (!f) {
        anyArchiveChanged = true;
        continue;
      }
      const isUser = Boolean(f.isUserMatch || (uClubId && (f.homeClubId === uClubId || f.awayClubId === uClubId)));
      const isMajorFinal = Boolean(
        f.isFinal ||
        f.round === 'Final' ||
        f.round === '決勝' ||
        (f.competition && (f.competition.includes('playoff') || f.competition.includes('barrage')))
      );
      if (!isUser && !isMajorFinal) {
        anyArchiveChanged = true;
        continue;
      }
      const needsCompact = Boolean(
        f.stats !== undefined ||
        (Array.isArray(f.events) && f.events.some(e => e.type === 'yellow_card' || (e.description && e.description.length > 0)))
      );
      if (needsCompact) {
        anyArchiveChanged = true;
        keptArchived.push(compactFinishedFixture(f, isUser, true));
      } else {
        keptArchived.push(f);
      }
    }
    if (anyArchiveChanged) {
      next.archivedFixtures = keptArchived;
    }
  }

  if (next.players) {
    let anyPlayerCompacted = false;
    const compactedPlayers: Record<string, Player> = { ...next.players };
    for (const pid in compactedPlayers) {
      const p = compactedPlayers[pid];
      if (!p) continue;
      const isUserPlayer = Boolean(uClubId && p.clubId === uClubId);
      const mvLimit = isUserPlayer ? 6 : 2;
      const skLimit = isUserPlayer ? 6 : 2;
      const hasBloatedSeasonHist =
        !isUserPlayer &&
        Array.isArray(p.seasonHistory) &&
        (
          p.seasonHistory.length > 4 ||
          p.seasonHistory.some(h => h.competitionStats !== undefined || (Array.isArray(h.awards) && h.awards.length === 0))
        );
      const hasLongMv = Array.isArray(p.marketValueHistory) && p.marketValueHistory.length > mvLimit;
      const hasLongSk = Array.isArray(p.skillHistory) && p.skillHistory.length > skLimit;
      const hasLongDates = Array.isArray(p.recentMatchDates) && p.recentMatchDates.length > 6;
      const missingHydration =
        !p.currentClubId ||
        p.contractYearsRemaining === undefined ||
        !p.injury ||
        !p.suspension ||
        !p.stats ||
        p.stats.appearances === undefined ||
        !Array.isArray(p.altPositions) ||
        !Array.isArray(p.relationships);
      const sanitizedSkills = sanitizePlayerSkills(p, next.clubs?.[p.clubId]);
      const rareChanged = (p.rareSkills?.length || 0) !== sanitizedSkills.rareSkills.length;
      const needsAge40Cap = p.age >= 40 && p.ovr >= 80;
      if (hasBloatedSeasonHist || hasLongMv || hasLongSk || hasLongDates || rareChanged || needsAge40Cap || missingHydration) {
        anyPlayerCompacted = true;
        const hydratedStats = {
          appearances: p.stats?.appearances || 0,
          starts: p.stats?.starts || 0,
          minutes: p.stats?.minutes || 0,
          goals: p.stats?.goals || 0,
          assists: p.stats?.assists || 0,
          cleanSheets: p.stats?.cleanSheets || 0,
          yellowCards: p.stats?.yellowCards || 0,
          redCards: p.stats?.redCards || 0,
          avgRating: p.stats?.avgRating || 0,
          saves: p.stats?.saves || 0,
          goalsConceded: p.stats?.goalsConceded || 0
        };
        compactedPlayers[pid] = {
          ...p,
          currentClubId: p.currentClubId || p.clubId,
          contractYearsRemaining: p.contractYearsRemaining ?? p.contractYears ?? 1,
          injury: p.injury || { isInjured: false, type: '', daysRemaining: 0 },
          suspension: p.suspension || { isSuspended: false, reason: '', matchesRemaining: 0 },
          altPositions: Array.isArray(p.altPositions) ? p.altPositions : [],
          relationships: Array.isArray(p.relationships) ? p.relationships : [],
          isLoaned: Boolean(p.isLoaned),
          isTransferListed: Boolean(p.isTransferListed),
          isLoanListed: Boolean(p.isLoanListed),
          isVerified: Boolean(p.isVerified),
          fatigue: p.fatigue ?? 0,
          accumulatedFatigue: p.accumulatedFatigue ?? 0,
          accumulatedYellowCards: (p.accumulatedYellowCards && typeof p.accumulatedYellowCards === 'object') ? p.accumulatedYellowCards : {},
          accumulatedRedCards: (p.accumulatedRedCards && typeof p.accumulatedRedCards === 'object') ? p.accumulatedRedCards : {},
          recentMinutesPlayed: p.recentMinutesPlayed ?? 0,
          recentMatchesCount: p.recentMatchesCount ?? 0,
          exactOvr: p.exactOvr ?? p.ovr,
          initialOvr: p.initialOvr ?? p.ovr,
          seasonStartOvr: p.seasonStartOvr ?? p.ovr,
          seasonStartExactOvr: p.seasonStartExactOvr ?? p.exactOvr ?? p.ovr,
          stamina: p.stamina ?? 75,
          maxStamina: p.maxStamina ?? 100,
          matchStartStamina: p.matchStartStamina ?? p.maxStamina ?? 100,
          currentMatchStamina: p.currentMatchStamina ?? p.maxStamina ?? 100,
          matchEndStamina: p.matchEndStamina ?? p.maxStamina ?? 100,
          inMatchStamina: p.inMatchStamina ?? p.maxStamina ?? 100,
          preferredFoot: p.preferredFoot || '右',
          managerTrust: p.managerTrust ?? 75,
          condition: p.condition || 'yellow',
          stats: hydratedStats,
          ...(rareChanged ? { rareSkills: sanitizedSkills.rareSkills } : {}),
          ...(needsAge40Cap ? { ovr: 78, exactOvr: Math.min(p.exactOvr ?? 78, 78.0), potential: Math.min(p.potential ?? 78, 78) } : {}),
          ...(hasBloatedSeasonHist
            ? {
                seasonHistory: p.seasonHistory!.slice(-4).map(h => {
                  const copy = { ...h };
                  delete copy.competitionStats;
                  if (Array.isArray(copy.awards) && copy.awards.length === 0) delete copy.awards;
                  return copy;
                })
              }
            : {}),
          ...(hasLongMv ? { marketValueHistory: p.marketValueHistory!.slice(0, mvLimit) } : {}),
          ...(hasLongSk ? { skillHistory: p.skillHistory!.slice(0, skLimit) } : {}),
          ...(hasLongDates ? { recentMatchDates: p.recentMatchDates!.slice(-6) } : {})
        };
      }
    }
    if (anyPlayerCompacted) {
      next.players = compactedPlayers;
    }
  }

  next = ensureSmartphoneState(next);
  next = ensureNationalWorldState(next);
  return next;
}

function isExistingActiveCareerSave(state: GameWorldState | null | undefined): boolean {
  if (!state || !state.clubs || !state.players) return false;
  const hasClubs = Object.keys(state.clubs).length > 0;
  const hasPlayers = Object.keys(state.players).length > 0;
  if (!hasClubs || !hasPlayers) return false;
  return Boolean(
    state.userClubId ||
    state.rosterDataVersion ||
    (Array.isArray(state.fixtures) && state.fixtures.length > 0) ||
    (Array.isArray(state.transferHistory) && state.transferHistory.length > 0)
  );
}

/**
 * Public asynchronous API to load game state with automatic fallback & recovery
 */
export async function loadGameFromStorage(): Promise<{
  state: GameWorldState | null;
  source: 'indexeddb_primary' | 'indexeddb_backup_1' | 'indexeddb_backup_2' | 'legacy_localstorage' | 'none';
  migrated: boolean;
  error?: string;
}> {
  try {
    // 1. Try Primary Slot
    const primary = await readEnvelopeFromIDB(PRIMARY_SLOT_ID);
    if (primary && primary.state) {
      const check = validateStateIntegrity(primary.state);
      if (check.isValid) {
        let state = primary.state;
        let migrated = false;

        const needsSchemaMigration = (primary.schemaVersion || 0) < CURRENT_SCHEMA_VERSION;
        const isActiveCareer = isExistingActiveCareerSave(state);
        const needsRosterUpdate =
          !isActiveCareer &&
          (!primary.rosterDataVersion ||
            primary.rosterDataVersion !== CURRENT_ROSTER_DATA_VERSION ||
            !state.rosterDataVersion ||
            state.rosterDataVersion !== CURRENT_ROSTER_DATA_VERSION);

        if (needsSchemaMigration || needsRosterUpdate) {
          await writeEnvelopeToIDB({ ...primary, id: BACKUP_PRE_MIGRATION_SLOT_ID });
          const { migrateGameState, merge2026_27MasterRosterIntoSave } = await import('./worldFactory');

          if (needsSchemaMigration) {
            state = migrateGameState(state, primary.schemaVersion || 0);
          }

          if (needsRosterUpdate) {
            const rosterMerge = merge2026_27MasterRosterIntoSave(state);
            state = rosterMerge.state;
          }

          migrated = true;
          await saveGameToStorage(state);
        }
        state = normalizeLoadedStateFields(state);
        const repaired = REPAIR_SAVE_DATA_INTEGRITY(state);
        const scheduleRepaired = validateAndRepairSeasonSchedule(repaired.state);
        return { state: scheduleRepaired.state, source: 'indexeddb_primary', migrated };
      } else {
        console.warn('Primary save failed integrity check, falling back to backup 1:', check.errors);
      }
    }

    // 2. Try Backup 1 (Previous)
    const backup1 = await readEnvelopeFromIDB(BACKUP_PREV_SLOT_ID);
    if (backup1 && backup1.state) {
      const check = validateStateIntegrity(backup1.state);
      if (check.isValid) {
        console.info('Restored game state from Backup Generation 1.');
        let state = backup1.state;
        const isActiveCareer = isExistingActiveCareerSave(state);
        if ((backup1.schemaVersion || 0) < CURRENT_SCHEMA_VERSION) {
          const { migrateGameState } = await import('./worldFactory');
          state = migrateGameState(state, backup1.schemaVersion || 0);
        }
        if (!isActiveCareer && (!state.rosterDataVersion || state.rosterDataVersion !== CURRENT_ROSTER_DATA_VERSION)) {
          const { merge2026_27MasterRosterIntoSave } = await import('./worldFactory');
          state = merge2026_27MasterRosterIntoSave(state).state;
          await saveGameToStorage(state);
        }
        state = normalizeLoadedStateFields(state);
        const repaired = REPAIR_SAVE_DATA_INTEGRITY(state);
        const scheduleRepaired = validateAndRepairSeasonSchedule(repaired.state);
        return { state: scheduleRepaired.state, source: 'indexeddb_backup_1', migrated: true };
      }
    }

    // 3. Try Backup 2 (Old)
    const backup2 = await readEnvelopeFromIDB(BACKUP_OLD_SLOT_ID);
    if (backup2 && backup2.state) {
      const check = validateStateIntegrity(backup2.state);
      if (check.isValid) {
        console.info('Restored game state from Backup Generation 2.');
        let state = backup2.state;
        const isActiveCareer = isExistingActiveCareerSave(state);
        if ((backup2.schemaVersion || 0) < CURRENT_SCHEMA_VERSION) {
          const { migrateGameState } = await import('./worldFactory');
          state = migrateGameState(state, backup2.schemaVersion || 0);
        }
        if (!isActiveCareer && (!state.rosterDataVersion || state.rosterDataVersion !== CURRENT_ROSTER_DATA_VERSION)) {
          const { merge2026_27MasterRosterIntoSave } = await import('./worldFactory');
          state = merge2026_27MasterRosterIntoSave(state).state;
          await saveGameToStorage(state);
        }
        state = normalizeLoadedStateFields(state);
        const repaired = REPAIR_SAVE_DATA_INTEGRITY(state);
        const scheduleRepaired = validateAndRepairSeasonSchedule(repaired.state);
        return { state: scheduleRepaired.state, source: 'indexeddb_backup_2', migrated: true };
      }
    }

    // 4. Try Legacy LocalStorage keys
    const legacyState = harvestLegacyLocalStorage();
    if (legacyState) {
      const { migrateGameState, merge2026_27MasterRosterIntoSave } = await import('./worldFactory');
      let migratedState = migrateGameState(legacyState, 1);
      if (!isExistingActiveCareerSave(migratedState)) {
        migratedState = merge2026_27MasterRosterIntoSave(migratedState).state;
      }
      migratedState = normalizeLoadedStateFields(migratedState);
      const repaired = REPAIR_SAVE_DATA_INTEGRITY(migratedState);
      migratedState = validateAndRepairSeasonSchedule(repaired.state).state;
      // Migrate permanently into IndexedDB so it's immune to quota
      await saveGameToStorage(migratedState);
      return { state: migratedState, source: 'legacy_localstorage', migrated: true };
    }

    // 5. No save found anywhere
    return { state: null, source: 'none', migrated: false };
  } catch (err: any) {
    console.error('loadGameFromStorage critical error:', err);
    return { state: null, source: 'none', migrated: false, error: err?.message };
  }
}

/**
 * Completely clears save data with safe pre-reset backup
 */
export async function clearAllGameStorage(): Promise<boolean> {
  try {
    // 1. Create a pre-reset backup so accidents can be reversed
    const current = await readEnvelopeFromIDB(PRIMARY_SLOT_ID);
    if (current) {
      await writeEnvelopeToIDB({ ...current, id: BACKUP_PRE_RESET_SLOT_ID });
    }

    // 2. Delete primary, live-match snapshot, rolling fallback slots, and structured backup history
    const manifestRec = await readRecordFromIDB<BackupManifestRecord>(BACKUP_MANIFEST_ID).catch(() => null);
    if (manifestRec?.entries?.length) {
      for (const entry of manifestRec.entries) {
        if (entry?.id) {
          await deleteEnvelopeFromIDB(entry.id).catch(() => undefined);
        }
      }
    }
    await deleteEnvelopeFromIDB(BACKUP_MANIFEST_ID).catch(() => undefined);
    await deleteEnvelopeFromIDB(BACKUP_PRE_MIGRATION_SLOT_ID).catch(() => undefined);
    await deleteEnvelopeFromIDB(PRIMARY_SLOT_ID);
    await deleteEnvelopeFromIDB(BACKUP_PREV_SLOT_ID);
    await deleteEnvelopeFromIDB(BACKUP_OLD_SLOT_ID);
    await writeLiveMatchSnapshotToIDB(null);

    // 3. Clean legacy keys in localStorage
    if (typeof window !== 'undefined' && window.localStorage) {
      LEGACY_STORAGE_KEYS.forEach(k => {
        try { window.localStorage.removeItem(k); } catch (e) {}
      });
      try { window.localStorage.removeItem('fm26_last_save_meta'); } catch (e) {}
    }

    return true;
  } catch (err) {
    console.error('clearAllGameStorage failed:', err);
    return false;
  }
}

function pruneStateForExport(state: GameWorldState): GameWorldState {
  const uClubId = state.userClubId;
  const prunedPlayers: GameWorldState['players'] = {};
  for (const [pid, p] of Object.entries(state.players || {})) {
    if (!p) continue;
    const isUserPlayer = Boolean(uClubId && p.clubId === uClubId);
    const out: Record<string, any> = { ...p };

    // Remove redundant aliases rehydrated on load
    if (out.currentClubId === out.clubId) delete out.currentClubId;
    if (out.contractYearsRemaining === out.contractYears) delete out.contractYearsRemaining;
    if (out.position !== 'GK') delete out.gkAttributes;

    // Strip default empty/false/zero fields rehydrated on load
    if (out.injury && !out.injury.isInjured) delete out.injury;
    if (out.suspension && !out.suspension.isSuspended) delete out.suspension;
    if (out.isLoaned === false) delete out.isLoaned;
    if (out.isTransferListed === false) delete out.isTransferListed;
    if (out.isLoanListed === false) delete out.isLoanListed;
    if (out.isRetired === false) delete out.isRetired;
    if (out.isVerified === false) delete out.isVerified;
    if (out.fatigue === 0) delete out.fatigue;
    if (out.accumulatedFatigue === 0) delete out.accumulatedFatigue;
    if (out.accumulatedYellowCards === 0 || (out.accumulatedYellowCards && typeof out.accumulatedYellowCards === 'object' && Object.keys(out.accumulatedYellowCards).length === 0)) delete out.accumulatedYellowCards;
    if (out.accumulatedRedCards === 0 || (out.accumulatedRedCards && typeof out.accumulatedRedCards === 'object' && Object.keys(out.accumulatedRedCards).length === 0)) delete out.accumulatedRedCards;
    if (out.recentMinutesPlayed === 0) delete out.recentMinutesPlayed;
    if (out.recentMatchesCount === 0) delete out.recentMatchesCount;
    if (out.exactOvr === out.ovr) delete out.exactOvr;
    if (out.initialOvr === out.ovr) delete out.initialOvr;
    if (out.seasonStartOvr === out.ovr) delete out.seasonStartOvr;
    if (out.seasonStartExactOvr === (out.exactOvr ?? out.ovr)) delete out.seasonStartExactOvr;
    const ms = out.maxStamina ?? 100;
    if (out.matchStartStamina === ms) delete out.matchStartStamina;
    if (out.currentMatchStamina === ms) delete out.currentMatchStamina;
    if (out.matchEndStamina === ms) delete out.matchEndStamina;
    if (out.inMatchStamina === ms) delete out.inMatchStamina;
    if (out.maxStamina === 100) delete out.maxStamina;
    if (out.lastSeasonGrowthDelta === 0) delete out.lastSeasonGrowthDelta;
    if (out.ovrGrowthProgress === 0) delete out.ovrGrowthProgress;
    if (Array.isArray(out.altPositions) && out.altPositions.length === 0) delete out.altPositions;
    if (Array.isArray(out.secondaryPositions) && out.secondaryPositions.length === 0) delete out.secondaryPositions;
    if (Array.isArray(out.relationships) && out.relationships.length === 0) delete out.relationships;
    if (Array.isArray(out.rareSkills) && out.rareSkills.length === 0) delete out.rareSkills;
    if (Array.isArray(out.recentMatchDates) && out.recentMatchDates.length === 0) delete out.recentMatchDates;
    if (out.competitionStats && Object.keys(out.competitionStats).length === 0) delete out.competitionStats;
    if (!isUserPlayer) {
      delete out.positionProficiency;
      delete out.matchRatingsHistory;
      delete out.marketValueReason;
      delete out.marketValueHistory;
      delete out.skills;
      delete out.skillHistory;
      delete out.transferHistory;
      delete out.seasonHistory;
      delete out.recoveryState;
      delete out.injuryStatus;
      delete out.lastSeasonGrowthDelta;
      delete out.lastFatigueAppliedFixtureId;
      delete out.birthCountry;
      delete out.competitionStats;
      delete out.recentMatchDates;
      delete out.matchStartStamina;
      delete out.currentMatchStamina;
      delete out.matchEndStamina;
      delete out.inMatchStamina;
      if (Array.isArray(out.eligibleNationalities) && out.eligibleNationalities.length <= 1) delete out.eligibleNationalities;
      if (out.verificationStatus === 'unconfirmed' || out.verificationStatus === 'verified') delete out.verificationStatus;
      delete out.isVerified;
      delete out.condition;
      if (out.preferredFoot === '右') delete out.preferredFoot;
      delete out.managerTrust;
      if (out.morale === 75 || out.morale === 70) delete out.morale;
      if (out.fatigue === 0) delete out.fatigue;
      if (out.form === 0) delete out.form;
      if (out.yellowCards === 0) delete out.yellowCards;
      if (out.redCards === 0) delete out.redCards;
      if (out.goals === 0) delete out.goals;
      if (out.assists === 0) delete out.assists;
      if (out.appearances === 0) delete out.appearances;
      if (out.isLoaned === false) delete out.isLoaned;
      if (out.isTransferListed === false) delete out.isTransferListed;
      if (out.isLoanListed === false) delete out.isLoanListed;
      if (out.squadStatus === 'OUT_OF_SQUAD') delete out.squadStatus;
      if (out.birthDate && out.age) delete out.birthDate;
      if (out.wage === 0) delete out.wage;
      if (out.potential === out.ovr) delete out.potential;
      if (out.initialOvr === out.ovr) delete out.initialOvr;
      delete out.recentMinutesPlayed;
      delete out.recentMatchesCount;
      delete out.lastMatchDate;
      if (out.injuryDaysRemaining === 0) delete out.injuryDaysRemaining;
      delete out.stamina;
      delete out.maxStamina;
      delete out.gkAttributes;
      if (out.personality === 'プロフェッショナル' || out.personality === '標準') delete out.personality;
      if (typeof out.marketValue === 'number' && out.marketValue >= 100_000) {
        out.marketValue = Math.round(out.marketValue / 100_000) * 100_000;
      }
      if (typeof out.exactOvr === 'number') {
        out.exactOvr = Math.round(out.exactOvr * 2) / 2;
      }
      if (out.exactOvr === out.ovr) delete out.exactOvr;
      if (out.seasonStartExactOvr !== undefined) delete out.seasonStartExactOvr;
      if (out.seasonStartOvr !== undefined) delete out.seasonStartOvr;
      if (out.attributes && typeof out.attributes === 'object') {
        delete out.attributes;
      }
      delete out.shirtNumber;
      delete out.contractExpiryDate;
      delete out.injury;
      delete out.suspension;
      delete out.traits;
      delete out.playstyle;
      delete out.secondaryPositions;
      delete out.altPositions;
      delete out.rareSkills;
    }

    // Drop zero-valued stats keys to dramatically shrink 13,000+ player records
    if (out.stats && typeof out.stats === 'object') {
      const compactStats: Record<string, number> = {};
      for (const [sk, sv] of Object.entries(out.stats)) {
        if (typeof sv === 'number' && sv !== 0) compactStats[sk] = sv;
      }
      if (Object.keys(compactStats).length > 0) {
        out.stats = compactStats;
      } else {
        delete out.stats;
      }
    }

    // Keep user-club histories compactly
    if (isUserPlayer) {
      if (Array.isArray(out.marketValueHistory) && out.marketValueHistory.length > 4) {
        out.marketValueHistory = out.marketValueHistory.slice(0, 4);
      }
      if (Array.isArray(out.skillHistory) && out.skillHistory.length > 4) {
        out.skillHistory = out.skillHistory.slice(0, 4);
      }
      if (Array.isArray(out.transferHistory) && out.transferHistory.length > 6) {
        out.transferHistory = out.transferHistory.slice(0, 6);
      }
      if (Array.isArray(out.seasonHistory) && out.seasonHistory.length > 5) {
        out.seasonHistory = out.seasonHistory.slice(-5);
      }
    }

    prunedPlayers[pid] = out as Player;
  }

  // Strip heavy event/stats payloads from non-user finished fixtures
  const compactFixtures = Array.isArray(state.fixtures)
    ? state.fixtures.map(f => {
        if (!f || f.status !== 'finished') return f;
        const isUser = Boolean(f.isUserMatch || (uClubId && (f.homeClubId === uClubId || f.awayClubId === uClubId)));
        if (isUser) {
          const copy = { ...f };
          if (copy.stats?.liveRatingsByMinute) {
            copy.stats = { ...copy.stats };
            delete copy.stats.liveRatingsByMinute;
          }
          return copy;
        }
        return {
          id: f.id,
          date: f.date,
          competition: f.competition,
          homeClubId: f.homeClubId,
          awayClubId: f.awayClubId,
          homeScore: f.homeScore,
          awayScore: f.awayScore,
          status: f.status,
          ...(f.isFinal ? { isFinal: true, winnerClubId: f.winnerClubId } : {})
        } as MatchFixture;
      })
    : state.fixtures;

  const archivedFixtures = Array.isArray(state.archivedFixtures)
    ? state.archivedFixtures
        .filter(f => f && (f.isUserMatch || (uClubId && (f.homeClubId === uClubId || f.awayClubId === uClubId)) || f.isFinal))
        .slice(-30)
        .map(f => {
          const isUser = Boolean(f.isUserMatch || (uClubId && (f.homeClubId === uClubId || f.awayClubId === uClubId)));
          return compactFinishedFixture(f, isUser, true);
        })
    : state.archivedFixtures;

  const news = Array.isArray(state.news) && state.news.length > 45
    ? state.news.slice(0, 45)
    : state.news;

  const compactSmartphone = state.smartphone
    ? {
        ...state.smartphone,
        emails: Array.isArray(state.smartphone.emails) ? state.smartphone.emails.slice(0, 15) : state.smartphone.emails,
        newsFeed: Array.isArray(state.smartphone.newsFeed) ? state.smartphone.newsFeed.slice(0, 15) : state.smartphone.newsFeed,
        clubNotices: Array.isArray(state.smartphone.clubNotices) ? state.smartphone.clubNotices.slice(0, 12) : state.smartphone.clubNotices,
        notifications: Array.isArray(state.smartphone.notifications) ? state.smartphone.notifications.slice(0, 12) : state.smartphone.notifications,
        frontOfficeThread: Array.isArray(state.smartphone.frontOfficeThread) ? state.smartphone.frontOfficeThread.slice(0, 12) : state.smartphone.frontOfficeThread,
        generatedTriggerKeys: Array.isArray(state.smartphone.generatedTriggerKeys) ? state.smartphone.generatedTriggerKeys.slice(-40) : state.smartphone.generatedTriggerKeys
      }
    : state.smartphone;

  const compactFifaRankings = Array.isArray(state.fifaRankings)
    ? state.fifaRankings.map(r => ({
        ...r,
        history: Array.isArray(r.history) ? r.history.slice(-4) : r.history
      }))
    : state.fifaRankings;

  const compactNationalFixtures = Array.isArray(state.nationalFixtures)
    ? state.nationalFixtures.slice(-120).map(f => {
        if (!f || f.status !== 'finished') return f;
        return {
          id: f.id,
          date: f.date,
          competition: f.competition,
          homeClubId: f.homeClubId,
          awayClubId: f.awayClubId,
          homeScore: f.homeScore,
          awayScore: f.awayScore,
          winnerClubId: f.winnerClubId,
          status: f.status,
          isNationalTeamMatch: true
        } as MatchFixture;
      })
    : state.nationalFixtures;

  return {
    ...state,
    players: prunedPlayers,
    fixtures: compactFixtures,
    archivedFixtures,
    news,
    smartphone: compactSmartphone,
    fifaRankings: compactFifaRankings,
    nationalFixtures: compactNationalFixtures,
    opponentAnalysisCache: undefined,
    transferHistory: Array.isArray(state.transferHistory) ? state.transferHistory.slice(0, 100) : state.transferHistory,
    financialLedger: Array.isArray(state.financialLedger) ? state.financialLedger.slice(-100) : state.financialLedger,
    squadEventLedger: Array.isArray(state.squadEventLedger) ? state.squadEventLedger.slice(-100) : state.squadEventLedger,
    processedMatchIds: Array.isArray(state.processedMatchIds) ? state.processedMatchIds.slice(-150) : state.processedMatchIds,
    processedStatMatchIds: Array.isArray(state.processedStatMatchIds) ? state.processedStatMatchIds.slice(-150) : state.processedStatMatchIds,
    processedBoardConfidenceMatchIds: Array.isArray(state.processedBoardConfidenceMatchIds) ? state.processedBoardConfidenceMatchIds.slice(-100) : state.processedBoardConfidenceMatchIds,
    processedFifaMatchIds: Array.isArray(state.processedFifaMatchIds) ? state.processedFifaMatchIds.slice(-80) : state.processedFifaMatchIds,
    processedInternationalWindowIds: Array.isArray(state.processedInternationalWindowIds) ? state.processedInternationalWindowIds.slice(-20) : state.processedInternationalWindowIds,
    processedEventIds: Array.isArray(state.processedEventIds) ? state.processedEventIds.slice(-80) : state.processedEventIds,
    emittedTransferNewsKeys: Array.isArray(state.emittedTransferNewsKeys) ? state.emittedTransferNewsKeys.slice(-80) : state.emittedTransferNewsKeys,
    transferRumors: Array.isArray(state.transferRumors) ? state.transferRumors.slice(0, 20) : state.transferRumors,
    interviewHistory: Array.isArray(state.interviewHistory) ? state.interviewHistory.slice(0, 15) : state.interviewHistory
  };
}

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUint8(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function gzipStringToBase64(input: string): Promise<string> {
  const rawBytes = new TextEncoder().encode(input);
  const stream = new Blob([rawBytes]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  return uint8ToBase64(new Uint8Array(buf));
}

async function gunzipBase64ToString(base64: string): Promise<string> {
  const bytes = base64ToUint8(base64);
  const stream = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).text();
}

/**
 * Export career save as compact JSON string (synchronous fallback)
 */
export function exportSaveDataAsJSON(state: GameWorldState): string {
  const compactState = pruneStateForExport(state);
  const envelope: SaveEnvelope = {
    id: 'export_file',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appVersion: APP_CODE_VERSION,
    savedAt: new Date().toISOString(),
    checksum: computeStateChecksum(compactState),
    state: compactState,
    metadata: extractMetadata(compactState)
  };
  return JSON.stringify(envelope);
}

/**
 * Export career save as gzip-compressed JSON envelope (typically 2-4MB even after 10 seasons)
 */
export async function exportSaveDataAsCompressedJSONAsync(state: GameWorldState): Promise<string> {
  const rawJson = exportSaveDataAsJSON(state);
  if (typeof CompressionStream === 'function' && typeof Response === 'function' && typeof Blob === 'function') {
    try {
      const gzData = await gzipStringToBase64(rawJson);
      return JSON.stringify({
        format: 'fm26_gz_v1',
        encoding: 'gzip+base64',
        schemaVersion: CURRENT_SCHEMA_VERSION,
        appVersion: APP_CODE_VERSION,
        savedAt: new Date().toISOString(),
        data: gzData,
      });
    } catch {
      return rawJson;
    }
  }
  return rawJson;
}

/**
 * Triggers a browser file download of the career save JSON (gzip-envelope <= 10MB)
 */
export function downloadCareerSaveFile(state: GameWorldState): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  void (async () => {
    const jsonStr = await exportSaveDataAsCompressedJSONAsync(state);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');

    const meta = extractMetadata(state);
    const safeName = (meta.managerName || 'career').replace(/[^a-zA-Z0-9_\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/g, '_');
    const filename = `FM26_${safeName}_${meta.currentDate}.json`;

    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  })();
}

/**
 * Imports a career save from a plain or gzip-envelope JSON string with full validation
 */
export async function importSaveDataFromJSONAsync(jsonString: string): Promise<{ success: boolean; state?: GameWorldState; error?: string }> {
  try {
    let parsed = JSON.parse(jsonString);
    if (parsed && parsed.format === 'fm26_gz_v1' && typeof parsed.data === 'string') {
      const decompressed = await gunzipBase64ToString(parsed.data);
      parsed = JSON.parse(decompressed);
    }
    const candidateState = parsed.state || parsed;
    const validation = validateStateIntegrity(candidateState);

    if (!validation.isValid) {
      return { success: false, error: `インポート失敗: ${validation.errors.join(', ')}` };
    }

    const { migrateGameState, merge2026_27MasterRosterIntoSave } = await import('./worldFactory');
    let migratedState = migrateGameState(candidateState, parsed.schemaVersion || 1);
    const saveRosterVer = parsed.rosterDataVersion || migratedState.rosterDataVersion;
    if (!isExistingActiveCareerSave(migratedState) && (!saveRosterVer || saveRosterVer !== CURRENT_ROSTER_DATA_VERSION)) {
      migratedState = merge2026_27MasterRosterIntoSave(migratedState).state;
    }
    migratedState = normalizeLoadedStateFields(migratedState);
    migratedState = REPAIR_SAVE_DATA_INTEGRITY(migratedState).state;
    migratedState = validateAndRepairSeasonSchedule(migratedState).state;
    return { success: true, state: migratedState };
  } catch (err: any) {
    return { success: false, error: `JSONパース失敗: ${err?.message || '無効なファイル形式です'}` };
  }
}
