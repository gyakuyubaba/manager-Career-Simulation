import React, { useState, useRef, useEffect } from 'react';
import {
  DEFAULT_GAME_SETTINGS,
  DifficultySettings,
  GameSettings,
  GameWorldState
} from '../types/game';
import {
  AlertTriangle,
  Archive,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Database,
  Download,
  Gamepad2,
  History,
  Languages,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { DAY_TRANSITION_STORAGE_KEY, getSavedDayTransitionEnabled } from './DayTransitionOverlay';
import { Language } from '../i18n/translations';
import {
  APP_CODE_VERSION,
  BackupCategory,
  BackupManifestEntry,
  CURRENT_ROSTER_DATA_VERSION,
  CURRENT_SCHEMA_VERSION,
  createManualBackup,
  deleteStructuredBackup,
  downloadCareerSaveFile,
  importSaveDataFromJSONAsync,
  listStructuredBackups,
  normalizeGameSettings,
  restoreStructuredBackup,
  saveGameToStorage
} from '../engine/storageEngine';
import type { TestResult } from '../engine/testSuite';
import { ThemeSwitcher } from './common/ThemeSwitcher';

interface SettingsPanelProps {
  state: GameWorldState;
  onUpdateState: (newState: GameWorldState) => void;
  onTriggerCareerReset: () => void;
  onReplayTutorial?: () => void;
}

type SettingsCategoryTab = 'game' | 'match' | 'career' | 'notifications' | 'language' | 'data';

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  state,
  onUpdateState,
  onTriggerCareerReset,
  onReplayTutorial
}) => {
  const { language, setLanguage, t, tx } = useI18n();
  const [activeCat, setActiveCat] = useState<SettingsCategoryTab>('game');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ text: string; isError?: boolean } | null>(null);
  const [confirmSettingsReset, setConfirmSettingsReset] = useState(false);
  const [testResults, setTestResults] = useState<TestResult[] | null>(null);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [backups, setBackups] = useState<BackupManifestEntry[]>([]);
  const [isLoadingBackups, setIsLoadingBackups] = useState(false);
  const [isCreatingManualBackup, setIsCreatingManualBackup] = useState(false);
  const [manualBackupNote, setManualBackupNote] = useState('');
  const [restoreConfirmTarget, setRestoreConfirmTarget] = useState<BackupManifestEntry | null>(null);
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshBackupsList = async () => {
    setIsLoadingBackups(true);
    try {
      const list = await listStructuredBackups();
      setBackups(list);
    } catch {
      // ignore
    } finally {
      setIsLoadingBackups(false);
    }
  };

  useEffect(() => {
    if (activeCat === 'data') {
      void refreshBackupsList();
    }
  }, [activeCat, state.currentDate, state.season]);

  const currentSettings: GameSettings = normalizeGameSettings(
    state.settings,
    state.difficultySettings,
    state.autoSubstitutionEnabled ?? state.tactics?.autoSubstitutionEnabled ?? true
  );

  const showToast = (text: string, isError: boolean = false) => {
    setStatusBanner({ text, isError });
    setTimeout(() => setStatusBanner(null), 4000);
  };

  const applySettingsUpdate = async (nextSettings: GameSettings, customToast?: string) => {
    const nextDifficulty: DifficultySettings = {
      ...(state.difficultySettings || {
        injuryFrequency: 'normal',
        transferDifficulty: 'normal',
        aiTransferActivity: 'normal',
        playerGrowthRate: 'normal',
        matchGoalRate: 'normal',
        managerJobDifficulty: 'normal'
      }),
      injuryFrequency: nextSettings.career.injuryFrequency,
      transferDifficulty: nextSettings.career.transferDifficulty,
      aiTransferActivity: nextSettings.career.aiTransferActivity,
      playerGrowthRate: nextSettings.career.playerGrowthRate,
      matchGoalRate: nextSettings.career.matchGoalRate,
      managerJobDifficulty: nextSettings.career.managerJobDifficulty
    };

    const nextState: GameWorldState = {
      ...state,
      settings: nextSettings,
      difficultySettings: nextDifficulty,
      autoSubstitutionEnabled: nextSettings.match.defaultAutoSub,
      tactics: state.tactics
        ? { ...state.tactics, autoSubstitutionEnabled: nextSettings.match.defaultAutoSub }
        : state.tactics
    };

    if (nextSettings.language !== language) {
      setLanguage(nextSettings.language);
    }

    onUpdateState(nextState);
    try {
      await saveGameToStorage(nextState);
    } catch {
      // Safe fallback; state is already updated
    }
    showToast(customToast || t.settingsSavedNotice);
  };

  const updateGame = <K extends keyof GameSettings['game']>(key: K, val: GameSettings['game'][K]) => {
    void applySettingsUpdate({
      ...currentSettings,
      game: { ...currentSettings.game, [key]: val }
    });
  };

  const updateMatch = <K extends keyof GameSettings['match']>(key: K, val: GameSettings['match'][K]) => {
    void applySettingsUpdate({
      ...currentSettings,
      match: { ...currentSettings.match, [key]: val }
    });
  };

  const updateCareer = <K extends keyof GameSettings['career']>(key: K, val: GameSettings['career'][K]) => {
    void applySettingsUpdate({
      ...currentSettings,
      career: { ...currentSettings.career, [key]: val }
    });
  };

  const updateNotification = <K extends keyof GameSettings['notifications']>(
    key: K,
    val: GameSettings['notifications'][K]
  ) => {
    void applySettingsUpdate({
      ...currentSettings,
      notifications: { ...currentSettings.notifications, [key]: val }
    });
  };

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    void applySettingsUpdate({
      ...currentSettings,
      language: lang
    });
  };

  const handleResetSettingsOnly = async () => {
    const resetSettings: GameSettings = {
      game: { ...DEFAULT_GAME_SETTINGS.game },
      match: { ...DEFAULT_GAME_SETTINGS.match },
      career: { ...DEFAULT_GAME_SETTINGS.career },
      notifications: { ...DEFAULT_GAME_SETTINGS.notifications },
      language: DEFAULT_GAME_SETTINGS.language
    };
    setConfirmSettingsReset(false);
    setLanguage(resetSettings.language);
    await applySettingsUpdate(resetSettings, t.settingsResetOnlySuccess);
  };

  const handleManualSave = async () => {
    setIsSaving(true);
    try {
      const res = await saveGameToStorage(state);
      if (res.success) {
        setSaveSuccess(true);
        showToast(
          tx(
            'IndexedDB永続ストレージおよび3世代ローリングバックアップに正常保存されました。',
            'Saved and verified in IndexedDB persistent storage with 3-generation backup.',
            'Guardado y verificado en IndexedDB con respaldo de 3 generaciones.'
          )
        );
        setTimeout(() => setSaveSuccess(false), 2500);
      } else {
        showToast(res.error || tx('保存に失敗しました', 'Save failed', 'Error al guardar'), true);
      }
    } catch (err: any) {
      showToast(err?.message || tx('保存処理エラー', 'Save error', 'Error en el guardado'), true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportSave = () => {
    try {
      downloadCareerSaveFile(state);
      showToast(
        tx(
          'JSONバックアップのダウンロードを開始しました。',
          'JSON backup download started.',
          'Descarga de respaldo JSON iniciada.'
        )
      );
    } catch (err: any) {
      showToast(tx('エクスポート失敗: ', 'Export failed: ', 'Error al exportar: ') + err.message, true);
    }
  };

  const handleImportSaveFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const content = ev.target?.result as string;
      const res = await importSaveDataFromJSONAsync(content);
      if (res.success && res.state) {
        onUpdateState(res.state);
        await saveGameToStorage(res.state);
        if (res.state.settings?.language) {
          setLanguage(res.state.settings.language);
        }
        showToast(
          tx(
            'JSONバックアップからキャリアデータを復元しました。',
            'Career save restored from JSON backup.',
            'Carrera restaurada desde el respaldo JSON.'
          )
        );
      } else {
        showToast(
          res.error || tx('ファイルの読み込みに失敗しました', 'Failed to import save file', 'Error al importar el archivo'),
          true
        );
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCreateManualBackup = async () => {
    setIsCreatingManualBackup(true);
    try {
      const res = await createManualBackup(state, manualBackupNote.trim() || undefined);
      if (res.success) {
        setManualBackupNote('');
        await refreshBackupsList();
        showToast(
          tx(
            '保護付き手動バックアップを作成しました（日次自動保存で上書きされません）。',
            'Protected manual backup created (will not be overwritten by auto-save).',
            'Respaldo manual protegido creado (no será sobrescrito por el autoguardado).'
          )
        );
      } else {
        showToast(res.error || tx('バックアップ作成に失敗しました', 'Failed to create backup', 'Error al crear respaldo'), true);
      }
    } catch (err: any) {
      showToast(err?.message || tx('バックアップ作成エラー', 'Backup error', 'Error de respaldo'), true);
    } finally {
      setIsCreatingManualBackup(false);
    }
  };

  const handleConfirmRestoreBackup = async () => {
    if (!restoreConfirmTarget) return;
    setIsRestoringBackup(true);
    try {
      const res = await restoreStructuredBackup(restoreConfirmTarget.id);
      if (res.success && res.state) {
        onUpdateState(res.state);
        if (res.state.settings?.language) {
          setLanguage(res.state.settings.language);
        }
        setRestoreConfirmTarget(null);
        await refreshBackupsList();
        showToast(
          tx(
            `バックアップ「${restoreConfirmTarget.label}」を復元しました。`,
            `Restored backup "${restoreConfirmTarget.label}".`,
            `Respaldo "${restoreConfirmTarget.label}" restaurado.`
          )
        );
      } else {
        showToast(res.error || tx('バックアップ復元に失敗しました', 'Restore failed', 'Error al restaurar'), true);
      }
    } catch (err: any) {
      showToast(err?.message || tx('復元処理エラー', 'Restore error', 'Error de restauración'), true);
    } finally {
      setIsRestoringBackup(false);
    }
  };

  const handleDeleteBackupItem = async (entry: BackupManifestEntry) => {
    await deleteStructuredBackup(entry.id);
    await refreshBackupsList();
    showToast(tx('バックアップを削除しました。', 'Backup deleted.', 'Respaldo eliminado.'));
  };

  const getBackupTypeMeta = (type: BackupCategory): { label: string; badgeClass: string } => {
    switch (type) {
      case 'manual':
        return {
          label: tx('手動保護', 'Manual', 'Manual'),
          badgeClass: 'bg-emerald-950/80 text-emerald-300 border-emerald-700/70'
        };
      case 'season_start':
        return {
          label: tx('シーズン開始', 'Season Start', 'Inicio Temp.'),
          badgeClass: 'bg-blue-950/80 text-blue-300 border-blue-700/70'
        };
      case 'season_end':
        return {
          label: tx('シーズン終了', 'Season End', 'Fin Temp.'),
          badgeClass: 'bg-indigo-950/80 text-indigo-300 border-indigo-700/70'
        };
      case 'transfer_window_open':
        return {
          label: tx('移籍市場開幕', 'Window Open', 'Mercado'),
          badgeClass: 'bg-amber-950/80 text-amber-300 border-amber-700/70'
        };
      case 'important_event':
        return {
          label: tx('重要試合前', 'Milestone', 'Hito'),
          badgeClass: 'bg-rose-950/80 text-rose-300 border-rose-700/70'
        };
      default:
        return {
          label: tx('日次自動', 'Daily Auto', 'Auto Diario'),
          badgeClass: 'bg-slate-800 text-slate-300 border-white/[0.10]'
        };
    }
  };

  const handleRunTests = async () => {
    if (!import.meta.env.DEV) return;
    setIsRunningTests(true);
    try {
      const testSuitePath = '/src/engine/testSuite.ts';
      const { runLightweightDiagnostics } = await import(/* @vite-ignore */ testSuitePath);
      const results = runLightweightDiagnostics(state);
      setTestResults(results);
    } catch (e) {
      console.error(e);
    } finally {
      setIsRunningTests(false);
    }
  };

  const categoryTabs: Array<{ id: SettingsCategoryTab; label: string; icon: React.ReactNode }> = [
    { id: 'game', label: t.settingsCatGame, icon: <Gamepad2 className="w-3.5 h-3.5" /> },
    { id: 'match', label: t.settingsCatMatch, icon: <Play className="w-3.5 h-3.5" /> },
    { id: 'career', label: t.settingsCatCareer, icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'notifications', label: t.settingsCatNotifications, icon: <Bell className="w-3.5 h-3.5" /> },
    { id: 'language', label: t.settingsCatLanguage, icon: <Languages className="w-3.5 h-3.5" /> },
    { id: 'data', label: t.settingsCatData, icon: <Database className="w-3.5 h-3.5" /> }
  ];

  const renderToggleRow = (
    label: string,
    description: string,
    checked: boolean,
    onToggle: (next: boolean) => void
  ) => (
    <div className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08]/90">
      <div className="min-w-0">
        <div className="text-xs sm:text-sm font-bold text-white">{label}</div>
        <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{description}</div>
      </div>
      <div className="flex items-center gap-1 shrink-0 bg-[#121926] p-1 rounded-xl border border-white/[0.08]">
        <button
          type="button"
          onClick={() => onToggle(true)}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
            checked ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          {t.onLabel}
        </button>
        <button
          type="button"
          onClick={() => onToggle(false)}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
            !checked ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          {t.offLabel}
        </button>
      </div>
    </div>
  );

  const renderSegmentedRow = <T extends string | number>(
    label: string,
    description: string,
    value: T,
    options: Array<{ value: T; label: string }>,
    onChange: (val: T) => void
  ) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08]/90">
      <div className="min-w-0">
        <div className="text-xs sm:text-sm font-bold text-white">{label}</div>
        <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{description}</div>
      </div>
      <div className="flex items-center gap-1 shrink-0 bg-[#121926] p-1 rounded-xl border border-white/[0.08] overflow-x-auto">
        {options.map(opt => (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              value === opt.value
                ? 'bg-blue-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header + Live Saved Feedback */}
      <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
          <div>
            <h3 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
              <Sliders className="w-4 h-4 text-blue-400" />
              <span>{t.settingsTitle}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {tx(
                '変更は即座にゲームシステムへ反映され、永続ストレージへ自動保存されます。',
                'All adjustments apply immediately to match, fatigue, and career logic and persist automatically.',
                'Todos los cambios se aplican de inmediato al sistema y se guardan automáticamente.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmSettingsReset(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/[0.10] text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            <span>{t.settingsResetOnlyBtn}</span>
          </button>
        </div>

        {/* Category horizontal tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {categoryTabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCat(tab.id)}
              className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                activeCat === tab.id
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                  : 'bg-[#0e1420]/75 text-slate-400 border border-white/[0.08] hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {statusBanner && (
          <div
            className={`p-3 rounded-2xl border text-xs font-semibold flex items-center justify-between ${
              statusBanner.isError
                ? 'bg-red-950/80 border-red-500 text-red-200'
                : 'bg-emerald-950/80 border-emerald-500 text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusBanner.isError ? (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>{statusBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-slate-400 hover:text-white px-1.5 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {confirmSettingsReset && (
          <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/50 space-y-3">
            <div className="text-sm font-bold text-amber-200 flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-amber-400" />
              <span>{t.settingsResetOnlyConfirmTitle}</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{t.settingsResetOnlyConfirmBody}</p>
            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setConfirmSettingsReset(false)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleResetSettingsOnly}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                {t.settingsResetOnlyConfirmAction}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Category 1: Game Settings */}
      {activeCat === 'game' && (
        <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-3">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider border-b border-white/[0.08] pb-2">
            1. {t.settingsCatGame}
          </h4>
          <ThemeSwitcher variant="full" />
          {renderSegmentedRow(
            t.settingsSimSpeed,
            tx('日程送り・バックグラウンド進行の処理テンポを設定します', 'Controls calendar day progression speed', 'Controla la velocidad de avance del calendario'),
            currentSettings.game.simulationSpeed,
            [
              { value: 'normal', label: t.normalLabel },
              { value: 'fast', label: t.fastLabel }
            ],
            val => updateGame('simulationSpeed', val)
          )}
          {renderToggleRow(
            t.settingsConfirmDialogs,
            tx('重要な変更や試合復帰時に確認表示を行います', 'Prompt confirmation before major career actions', 'Solicitar confirmación antes de acciones importantes'),
            currentSettings.game.confirmDialogs,
            val => updateGame('confirmDialogs', val)
          )}
          {renderToggleRow(
            t.settingsShowNumericRatings,
            tx('選手カードや試合画面で詳細な数値評価（0〜100）を表示します', 'Show detailed numeric stamina, fatigue & attribute scores', 'Mostrar puntuaciones numéricas detalladas de fatiga y atributos'),
            currentSettings.game.showNumericRatings,
            val => updateGame('showNumericRatings', val)
          )}
          {renderToggleRow(
            t.settingsAutoSave,
            tx('試合終了・日程進行・設定変更時に自動でIndexedDBへ保存します', 'Automatically save to IndexedDB after matches & calendar days', 'Guardar automáticamente en IndexedDB tras partidos y avances'),
            currentSettings.game.autoSaveEnabled,
            val => updateGame('autoSaveEnabled', val)
          )}
          {renderToggleRow(
            tx('日付変更の演出', 'Day Transition Animation', 'Animación de Cambio de Día'),
            tx('日付が進んだときに曜日・試合結果・移籍・契約通知・ニュースを大きく表示します（スキップ可能）', 'Show a skippable daily digest overlay with date, weekday, results, transfers, and news', 'Muestra un resumen diario saltable con fecha, resultados, fichajes y noticias'),
            currentSettings.game.dayTransitionEnabled ?? getSavedDayTransitionEnabled(),
            val => {
              try {
                window.localStorage.setItem(DAY_TRANSITION_STORAGE_KEY, val ? '1' : '0');
              } catch {
                // ignore storage errors
              }
              updateGame('dayTransitionEnabled', val);
            }
          )}
          {onReplayTutorial && (
            <div className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-[#0e1420]/75 border border-white/[0.08]/90">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-white">
                  {tx('監督ガイド・チュートリアル（全12ステップ）', 'Manager Tutorial Guide (12 Steps)', 'Guía de Mánager (12 Pasos)')}
                </div>
                <div className="text-xs text-slate-400 mt-0.5 leading-snug">
                  {tx('基本操作に加え、就任会見・早送り注意点・移籍交渉・契約管理まで全12ステップを再表示します', 'Replay the 12-step walkthrough covering setup, press trust, fast-forward notices, negotiations, and contracts', 'Vuelve a ver la guía de 12 pasos: inicio, rueda de prensa, avisos de avance, fichajes y contratos')}
                </div>
              </div>
              <button
                type="button"
                onClick={onReplayTutorial}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-blue-500/40 text-emerald-300 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {tx('チュートリアルを見る', 'Replay Tutorial', 'Ver Tutorial')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Category 2: Match Settings */}
      {activeCat === 'match' && (
        <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-3">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider border-b border-white/[0.08] pb-2">
            2. {t.settingsCatMatch}
          </h4>
          {renderSegmentedRow<1 | 2 | 4>(
            t.settingsDefaultMatchSpeed,
            tx('試合画面を開いたときの初期再生速度を設定します', 'Default playback speed when entering Matchday view', 'Velocidad inicial predeterminada al abrir un partido'),
            currentSettings.match.defaultMatchSpeed,
            [
              { value: 1, label: '1x' },
              { value: 2, label: '2x' },
              { value: 4, label: '4x' }
            ],
            val => updateMatch('defaultMatchSpeed', val)
          )}
          {renderToggleRow(
            t.settingsDefaultAutoSub,
            tx('試合開始時の自動交代（疲労・警告・戦術交代）デフォルト状態', 'Default Auto-Substitution state at kickoff (including Instant Skip)', 'Estado predeterminado de cambios automáticos al inicio'),
            currentSettings.match.defaultAutoSub,
            val => updateMatch('defaultAutoSub', val)
          )}
          {renderToggleRow(
            t.settingsInstantSkipStopHT,
            tx('前半キックオフ前・前半途中からの即時スキップ時にハーフタイムで一度停止します', "Pause at Halftime instead of jumping straight to 90' on Instant Skip", 'Pausar automáticamente en el descanso durante el salto rápido'),
            currentSettings.match.instantSkipStopAtHalftime,
            val => updateMatch('instantSkipStopAtHalftime', val)
          )}
          {renderToggleRow(
            t.settingsDetailedEvents,
            tx('チャンス・カード・交代・戦術変化などの実況イベントを詳細表示します', 'Show full detailed event logs during match simulation', 'Mostrar registro detallado de eventos durante el partido'),
            currentSettings.match.showDetailedEvents,
            val => updateMatch('showDetailedEvents', val)
          )}
          {renderToggleRow(
            t.settingsAutoTacticalAdvice,
            tx('ハーフタイムや終盤にアシスタントコーチの戦術アドバイスを表示します', 'Display assistant coach tactical suggestions during matches', 'Mostrar sugerencias tácticas del segundo entrenador'),
            currentSettings.match.autoTacticalAdvice,
            val => updateMatch('autoTacticalAdvice', val)
          )}
        </div>
      )}

      {/* Category 3: Career Settings */}
      {activeCat === 'career' && (
        <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-3">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider border-b border-white/[0.08] pb-2">
            3. {t.settingsCatCareer}
          </h4>
          {renderSegmentedRow(
            t.settingsInjuryFrequency,
            tx('練習および公式戦での負傷リスク倍率を調整します', 'Adjust injury probability in matches and training', 'Ajusta la probabilidad de lesiones en partidos y entrenamientos'),
            currentSettings.career.injuryFrequency,
            [
              { value: 'low', label: t.lowLabel },
              { value: 'normal', label: t.normalLabel },
              { value: 'high', label: t.highLabel }
            ],
            val => updateCareer('injuryFrequency', val)
          )}
          {renderSegmentedRow(
            t.settingsFatigueAccumulation,
            tx('試合出場中のスタミナ消耗と疲労蓄積速度に直結します', 'Directly scales in-match stamina drain and fatigue gain', 'Escala el desgaste físico y la fatiga durante el partido'),
            currentSettings.career.fatigueAccumulationRate,
            [
              { value: 'low', label: t.lowLabel },
              { value: 'normal', label: t.normalLabel },
              { value: 'high', label: t.highLabel }
            ],
            val => updateCareer('fatigueAccumulationRate', val)
          )}
          {renderSegmentedRow(
            t.settingsFatigueRecovery,
            tx('試合翌日以降の休養・リカバリーによる疲労回復速度を調整します', 'Scales daily post-match fatigue recovery speed', 'Controla la velocidad de recuperación diaria tras el partido'),
            currentSettings.career.fatigueRecoveryRate,
            [
              { value: 'slow', label: t.slowLabel },
              { value: 'normal', label: t.normalLabel },
              { value: 'fast', label: t.fastLabel }
            ],
            val => updateCareer('fatigueRecoveryRate', val)
          )}
          {renderSegmentedRow(
            t.settingsTransferDifficulty,
            tx('相手クラブの移籍金要求と選手交渉のシビアさを設定します', 'Adjusts transfer fee demands and negotiation strictness', 'Ajusta la exigencia económica y dureza en negociaciones'),
            currentSettings.career.transferDifficulty,
            [
              { value: 'easy', label: t.lenientLabel },
              { value: 'normal', label: t.normalLabel },
              { value: 'realistic', label: t.strictLabel }
            ],
            val => updateCareer('transferDifficulty', val)
          )}
          {renderSegmentedRow(
            t.settingsAiTransferActivity,
            tx('AIクラブ間の移籍成立頻度を設定します', 'Controls how aggressively AI clubs execute transfers', 'Controla la actividad de fichajes de los clubes de la IA'),
            currentSettings.career.aiTransferActivity,
            [
              { value: 'low', label: t.lowLabel },
              { value: 'normal', label: t.normalLabel },
              { value: 'high', label: t.highLabel }
            ],
            val => updateCareer('aiTransferActivity', val)
          )}
          {renderSegmentedRow(
            t.settingsPlayerGrowthRate,
            tx('若手選手の成長およびシーズン能力変動ペースを調整します', 'Adjusts youth progression & OVR growth speed', 'Ajusta el ritmo de progresión de jóvenes y media'),
            currentSettings.career.playerGrowthRate,
            [
              { value: 'slow', label: t.slowLabel },
              { value: 'normal', label: t.normalLabel },
              { value: 'fast', label: t.fastLabel }
            ],
            val => updateCareer('playerGrowthRate', val)
          )}
          {renderSegmentedRow(
            t.settingsMatchGoalRate,
            tx('試合シミュレーションの得点傾向を調整します', 'Balances overall goal-scoring rate in simulated matches', 'Equilibra la frecuencia de goles en la simulación'),
            currentSettings.career.matchGoalRate,
            [
              { value: 'low', label: t.lowLabel },
              { value: 'normal', label: t.normalLabel },
              { value: 'high', label: t.highLabel }
            ],
            val => updateCareer('matchGoalRate', val)
          )}
          {renderSegmentedRow(
            t.settingsManagerJobDifficulty,
            tx('理事会の成績評価と解任ラインの厳しさを設定します', 'Controls board confidence strictness & job security', 'Controla la exigencia de la directiva y el puesto'),
            currentSettings.career.managerJobDifficulty,
            [
              { value: 'lenient', label: t.lenientLabel },
              { value: 'normal', label: t.normalLabel },
              { value: 'strict', label: t.strictLabel }
            ],
            val => updateCareer('managerJobDifficulty', val)
          )}
        </div>
      )}

      {/* Category 4: Notifications */}
      {activeCat === 'notifications' && (
        <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-3">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider border-b border-white/[0.08] pb-2">
            4. {t.settingsCatNotifications}
          </h4>
          {renderToggleRow(
            t.settingsNotifySns,
            tx('SNSタイムライン・ファン反応の更新通知バッジを表示します', 'Show badge alerts for new fan social reactions', 'Mostrar avisos de nuevas reacciones en redes sociales'),
            currentSettings.notifications.snsAlerts,
            val => updateNotification('snsAlerts', val)
          )}
          {renderToggleRow(
            t.settingsNotifyNews,
            tx('リーグ戦・大会・主要ニュースの更新通知を受け取ります', 'Notify on major league & competition news bulletins', 'Notificar noticias principales de liga y torneos'),
            currentSettings.notifications.newsAlerts,
            val => updateNotification('newsAlerts', val)
          )}
          {renderToggleRow(
            t.settingsNotifyTransfers,
            tx('移籍噂や公式オファー・成立時の通知を受け取ります', 'Notify on transfer rumors, bids & confirmed signings', 'Notificar rumores, ofertas y fichajes oficiales'),
            currentSettings.notifications.transferRumors,
            val => updateNotification('transferRumors', val)
          )}
          {renderToggleRow(
            t.settingsNotifyFrontOffice,
            tx('クラブフロント・理事会からの協議連絡を強調通知します', 'Highlight incoming messages from club board & front office', 'Destacar comunicados de la directiva y dirección deportiva'),
            currentSettings.notifications.frontOfficeAlerts,
            val => updateNotification('frontOfficeAlerts', val)
          )}
          {renderToggleRow(
            t.settingsNotifyNationalTeam,
            tx('代表監督オファー・代表戦・FIFAランク更新を通知します', 'Notify on national team offers, matches & FIFA ranking updates', 'Notificar ofertas de selección, partidos y ranking FIFA'),
            currentSettings.notifications.nationalTeamAlerts,
            val => updateNotification('nationalTeamAlerts', val)
          )}
        </div>
      )}

      {/* Category 5: Language */}
      {activeCat === 'language' && (
        <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-white/[0.08]">
            <Languages className="w-4 h-4 text-blue-400" />
            <h4 className="text-sm font-bold text-white uppercase tracking-wider">
              5. {t.languageSelect}
            </h4>
          </div>
          <p className="text-xs text-slate-400">
            {tx(
              '試合画面・対戦相手分析・移籍市場・代表監督・設定などゲーム全体の表示言語を即座に切り替えます。',
              'Instantly switches interface labels across Matchday, Opponent Analysis, Front Office, National Team, and Settings without affecting your save data.',
              'Cambia al instante el idioma de toda la interfaz, noticias y análisis sin afectar tus datos guardados.'
            )}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 notranslate" translate="no">
            {[
              { code: 'ja' as const, label: '日本語 (Japanese)', native: '日本語' },
              { code: 'en' as const, label: 'English', native: 'English' },
              { code: 'es' as const, label: 'Español (Spanish)', native: 'Español' }
            ].map(item => (
              <button
                key={item.code}
                type="button"
                onClick={() => handleLanguageChange(item.code)}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  language === item.code
                    ? 'bg-blue-950/50 border-blue-500 text-white shadow-md shadow-blue-500/10 ring-1 ring-blue-500/40'
                    : 'bg-[#0b0f17]/50 border-white/[0.08] text-slate-300 hover:border-white/[0.10]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">{item.native}</span>
                  {language === item.code && <CheckCircle2 className="w-4 h-4 text-blue-400" />}
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Category 6: Data & Saves */}
      {activeCat === 'data' && (
        <div className="space-y-5">
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <Database className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-white uppercase tracking-wider">
                    {tx('セーブデータ永続管理 & バックアップ復元', 'Save Persistence & Backup Recovery', 'Gestión de Guardado y Respaldos')}
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {tx(
                      'IndexedDB永続ストレージ＋3世代ローリングバックアップにより、疲労・試合・設定変更が確実に保存されます。',
                      'Protected by IndexedDB persistent storage with 3-generation rolling backup.',
                      'Protegido por almacenamiento persistente IndexedDB con respaldo de 3 generaciones.'
                    )}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-950/45 border border-emerald-800/80 text-[11px] text-emerald-400 font-mono font-bold shrink-0">
                <ShieldCheck className="w-3.5 h-3.5" />
                {tx('整合性保護ON', 'Integrity Active', 'Integridad Activa')}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="bg-[#0b0f17] p-3 rounded-2xl border border-white/[0.08]">
                <span className="text-slate-500 block text-[10px]">{tx('収録クラブ', 'Clubs', 'Clubes')}</span>
                <span className="text-white font-bold text-sm mt-0.5 block">
                  {Object.values(state.clubs).filter(c => c && c.id !== 'free_agent' && String(c.league) !== 'uefa-tournament' && String(c.league) !== 'non-league-searchable').length}
                </span>
              </div>
              <div className="bg-[#0b0f17] p-3 rounded-2xl border border-white/[0.08]">
                <span className="text-slate-500 block text-[10px]">{tx('登録選手数', 'Players', 'Jugadores')}</span>
                <span className="text-white font-bold text-sm mt-0.5 block">{Object.keys(state.players).length}</span>
              </div>
              <div className="bg-[#0b0f17] p-3 rounded-2xl border border-white/[0.08]">
                <span className="text-slate-500 block text-[10px]">{tx('スキーマ', 'Schema', 'Esquema')}</span>
                <span className="text-white font-bold text-sm mt-0.5 block">
                  v{CURRENT_SCHEMA_VERSION} · App {APP_CODE_VERSION}
                </span>
                <span className="text-[10px] text-emerald-400 block truncate">
                  {state.rosterDataVersion || CURRENT_ROSTER_DATA_VERSION}
                </span>
              </div>
              <div className="bg-[#0b0f17] p-3 rounded-2xl border border-white/[0.08]">
                <span className="text-slate-500 block text-[10px]">{tx('ゲーム日付', 'Game Date', 'Fecha del Juego')}</span>
                <span className="text-emerald-400 font-bold text-sm mt-0.5 block">{state.currentDate}</span>
                <span className="text-[10px] text-slate-400 block">{state.season}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleManualSave}
                disabled={isSaving}
                className="min-h-[40px] px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-black shadow-lg shadow-blue-600/20 cursor-pointer transition-all flex items-center gap-2 whitespace-nowrap"
              >
                {isSaving ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
                ) : saveSuccess ? (
                  <Check className="w-4 h-4 text-slate-950" />
                ) : (
                  <Save className="w-4 h-4 text-slate-950" />
                )}
                <span>
                  {isSaving
                    ? tx('IndexedDB書き込み中...', 'Saving...', 'Guardando...')
                    : saveSuccess
                      ? tx('セーブ完了！', 'Saved!', '¡Guardado!')
                      : tx('今すぐ手動セーブ', 'Save Now (IndexedDB)', 'Guardar Ahora')}
                </span>
              </button>

              <button
                type="button"
                onClick={handleExportSave}
                className="min-h-[40px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/[0.10] text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4 text-blue-400" />
                <span>{tx('JSONエクスポート', 'Export JSON Backup', 'Exportar Respaldo JSON')}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/[0.10] text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-4 h-4 text-amber-400" />
                <span>{tx('JSONインポート復元', 'Import JSON Backup', 'Importar Respaldo JSON')}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImportSaveFile}
                className="hidden"
              />
            </div>
          </div>

          {/* Structured Backup Manager */}
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-blue-400 shrink-0" />
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-white uppercase tracking-wider">
                    {tx('構造化バックアップ管理（日次・手動・マイルストーン）', 'Structured Backups (Daily, Manual & Milestones)', 'Respaldos Estructurados')}
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {tx(
                      '自動セーブはゲーム内1日につき1世代（最大10日分）のみ記録。手動・節目のバックアップは自動保存で上書きされません。',
                      'Auto-saves keep strictly 1 slot per in-game day (up to 10 days). Manual and milestone saves remain protected.',
                      'El autoguardado conserva 1 ranura por día del juego (hasta 10 días). Manuales e hitos están protegidos.'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void refreshBackupsList()}
                disabled={isLoadingBackups}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/[0.10] text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingBackups ? 'animate-spin' : ''}`} />
                <span>{tx('一覧を更新', 'Refresh', 'Actualizar')}</span>
              </button>
            </div>

            {/* Create Manual Backup Bar */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={manualBackupNote}
                onChange={e => setManualBackupNote(e.target.value)}
                maxLength={48}
                placeholder={tx('任意のラベル（例：CL決勝前、夏の大型補強前）', 'Optional label (e.g., Before UCL Final)', 'Etiqueta opcional (ej. Antes de la Final)')}
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0b0f17] border border-white/[0.10] text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleCreateManualBackup}
                disabled={isCreatingManualBackup}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shadow-lg shadow-blue-600/20"
              >
                <Archive className="w-4 h-4" />
                <span>
                  {isCreatingManualBackup
                    ? tx('作成中...', 'Creating...', 'Creando...')
                    : tx('保護付き手動バックアップを作成', 'Create Protected Backup', 'Crear Respaldo Protegido')}
                </span>
              </button>
            </div>

            {/* Backup List */}
            {backups.length === 0 ? (
              <div className="p-5 rounded-2xl bg-[#0e1420]/65 border border-white/[0.08] text-center text-xs text-slate-400">
                {tx('保存済みの構造化バックアップはまだありません。ゲーム進行または上のボタンから作成できます。', 'No structured backups recorded yet.', 'Aún no hay respaldos estructurados.')}
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {backups.map(entry => {
                  const typeMeta = getBackupTypeMeta(entry.backupType);
                  const createdLabel = entry.createdAt ? new Date(entry.createdAt).toLocaleString() : '-';
                  return (
                    <div
                      key={entry.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#0e1420]/85 border border-white/[0.08] hover:border-white/[0.10] transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${typeMeta.badgeClass}`}>
                            {typeMeta.label}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-white truncate">
                            {entry.label}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 font-mono">
                          <span className="text-emerald-400 font-bold">{entry.clubName}</span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-500" />
                            {entry.gameDate} ({entry.season})
                          </span>
                          <span>€{(entry.transferBudget / 1000000).toFixed(1)}M</span>
                          <span className="text-slate-500">{tx('保存', 'Saved', 'Guardado')}: {createdLabel}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setRestoreConfirmTarget(entry)}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-blue-500/40 text-emerald-300 text-xs font-bold cursor-pointer transition-colors"
                        >
                          {tx('復元', 'Restore', 'Restaurar')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteBackupItem(entry)}
                          aria-label={tx('削除', 'Delete', 'Eliminar')}
                          className="min-h-[40px] min-w-[40px] p-2 rounded-xl bg-[#121926] hover:bg-rose-950/60 border border-white/[0.08] hover:border-rose-700/60 text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* System Diagnostics Test Runner (DEV only so testSuite is tree-shaken in prod builds) */}
          {import.meta.env.DEV && (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-white/[0.08]">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <h4 className="text-sm font-bold text-white uppercase tracking-wider">
                      {tx('システム検証・自動診断テスト', 'Automated System Integrity Suite', 'Pruebas de Integridad del Sistema')}
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {tx(
                        '疲労・自動交代・対戦相手分析・設定・FIFAランク・出場停止・セーブ移行を包括検証',
                        'Verifies fatigue, auto-subs, tactical scouting, settings, FIFA rankings & save migration',
                        'Verifica fatiga, cambios automáticos, análisis táctico, ajustes, ranking FIFA y guardado'
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRunTests}
                  disabled={isRunningTests}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-black cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {isRunningTests
                    ? tx('検証中...', 'Running...', 'Ejecutando...')
                    : tx('診断テストを実行', 'Run Diagnostics', 'Ejecutar Diagnóstico')}
                </button>
              </div>

              {testResults && (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  <div className="flex items-center justify-between bg-blue-950/35 border border-blue-500/40 p-3 rounded-2xl text-xs font-bold text-emerald-300">
                    <span>
                      {testResults.filter(r => r.passed).length} / {testResults.length} PASS
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400">
                      {testResults.every(r => r.passed) ? 'ALL PASSED' : 'ISSUES FOUND'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {testResults.map(r => (
                      <div
                        key={r.id}
                        className={`p-2.5 rounded-xl border text-xs ${
                          r.passed
                            ? 'bg-[#0e1420]/85 border-white/[0.08] text-slate-300'
                            : 'bg-red-950/60 border-red-800 text-red-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="font-mono font-bold text-emerald-400 text-[11px]">{r.id}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              r.passed
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                : 'bg-red-950 text-red-400 border border-red-800'
                            }`}
                          >
                            {r.passed ? 'PASS' : 'FAIL'}
                          </span>
                        </div>
                        <div className="font-semibold text-white text-[11px] line-clamp-1">{r.name}</div>
                        <div className="text-[10px] text-slate-400 mt-1">{r.details}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Isolated Career Reset Danger Zone ("危険な操作") */}
          <div className="bg-gradient-to-br from-red-950/45 via-slate-900 to-slate-900 border border-red-800/70 rounded-2xl p-5 sm:p-6 shadow-xl space-y-3.5">
            <div className="flex items-center gap-2.5 text-red-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h4 className="text-sm sm:text-base font-extrabold text-white tracking-wide">
                {tx('危険な操作', 'Danger Zone', 'Zona de Peligro')}
              </h4>
            </div>
            <p className="text-xs text-red-200 font-semibold leading-relaxed">
              {tx(
                `現在進行中のキャリア（${state.userClubId ? state.clubs[state.userClubId]?.name : tx('代表・フリー', 'NT / Free Agent', 'Selección / Libre')} · ${state.season} · ${state.currentDate}）の記録をすべて削除し、最初からやり直します。`,
                `Permanently deletes your active career (${state.userClubId ? state.clubs[state.userClubId]?.name : 'NT / Free Agent'} · ${state.season} · ${state.currentDate}) and starts over.`,
                `Elimina permanentemente tu carrera actual (${state.userClubId ? state.clubs[state.userClubId]?.name : 'Selección / Libre'} · ${state.season} · ${state.currentDate}).`
              )}
            </p>
            <p className="text-xs text-slate-300 leading-relaxed">{t.resetConfirmBody}</p>
            <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleExportSave}
                className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4 text-blue-400" />
                <span>{tx('先にバックアップを書き出す', 'Export Backup First', 'Exportar Respaldo Primero')}</span>
              </button>
              <button
                type="button"
                onClick={onTriggerCareerReset}
                className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-red-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{tx('キャリアを初期化する', 'Reset Career Save', 'Reiniciar Carrera')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pre-Restore Comparison Confirmation Modal */}
      {restoreConfirmTarget && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#121926] border border-white/[0.10] rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
              <div>
                <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider block">
                  {tx('バックアップ復元の確認', 'Confirm Backup Restore', 'Confirmar Restauración')}
                </span>
                <h4 className="text-base sm:text-lg font-black text-white mt-0.5">
                  {tx('この時点のデータへ復元しますか？', 'Restore career to this snapshot?', '¿Restaurar la carrera a este punto?')}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setRestoreConfirmTarget(null)}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#0b0f17]/90 border border-white/[0.08] space-y-1.5">
                <div className="text-[11px] font-bold text-slate-400 uppercase">{tx('現在の状況', 'Current Career', 'Estado Actual')}</div>
                <div className="font-bold text-white text-sm">
                  {state.userClubId ? (state.clubs[state.userClubId]?.name || state.userClubId) : tx('フリー', 'Free Agent', 'Libre')}
                </div>
                <div className="font-mono text-slate-300">{state.currentDate} ({state.season})</div>
                <div className="font-mono text-slate-400">
                  {tx('予算', 'Budget', 'Presupuesto')}: €{(((state.userClubId && state.clubs[state.userClubId]?.transferBudget) || 0) / 1000000).toFixed(1)}M
                </div>
                <div className="font-mono text-slate-400">
                  {tx('タイトル', 'Trophies', 'Títulos')}: {state.manager?.careerTrophies || 0}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-950/35 border border-emerald-600/50 space-y-1.5">
                <div className="text-[11px] font-bold text-emerald-400 uppercase">{tx('バックアップ時点', 'Backup Snapshot', 'Punto de Respaldo')}</div>
                <div className="font-bold text-white text-sm">{restoreConfirmTarget.clubName}</div>
                <div className="font-mono text-emerald-300 font-bold">{restoreConfirmTarget.gameDate} ({restoreConfirmTarget.season})</div>
                <div className="font-mono text-slate-300">
                  {tx('予算', 'Budget', 'Presupuesto')}: €{(restoreConfirmTarget.transferBudget / 1000000).toFixed(1)}M
                </div>
                <div className="font-mono text-slate-300">
                  {tx('タイトル', 'Trophies', 'Títulos')}: {restoreConfirmTarget.careerTrophies}
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              {tx(
                '※復元を実行すると現在の進行状態は復元前スロット（backup_pre_reset）へ退避され、選択したバックアップ時点でゲームが再開されます。',
                'Your current progress will be archived to the pre-restore safety slot before restoring this snapshot.',
                'Tu progreso actual se archivará de forma segura antes de restaurar este punto.'
              )}
            </p>

            <div className="flex flex-col sm:flex-row justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setRestoreConfirmTarget(null)}
                disabled={isRestoringBackup}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                {tx('キャンセル', 'Cancel', 'Cancelar')}
              </button>
              <button
                type="button"
                onClick={handleConfirmRestoreBackup}
                disabled={isRestoringBackup}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-black cursor-pointer"
              >
                {isRestoringBackup
                  ? tx('復元中...', 'Restoring...', 'Restaurando...')
                  : tx('この時点から復元する', 'Confirm & Restore', 'Confirmar Restauración')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
