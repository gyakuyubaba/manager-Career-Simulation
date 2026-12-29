import React, { useEffect, useMemo, useState } from 'react';
import { GameWorldState, Player } from '../types/game';
import { applyBatchContractRenewals, getExpiringContractAlerts } from '../engine/dateEngine';
import { computeClubExactWageSpend, formatWeeklyWageShort, roundRealisticWage } from '../engine/wageEngine';
import { useI18n } from '../i18n/LanguageContext';
import { X, CheckSquare, Square, FileSignature, CheckCircle2, AlertCircle } from 'lucide-react';

interface Props {
  state: GameWorldState;
  onUpdateState: (nextState: GameWorldState) => void;
  onInspectPlayer?: (player: Player) => void;
  onClose: () => void;
}

export const ContractRenewalModal: React.FC<Props> = ({
  state,
  onUpdateState,
  onInspectPlayer,
  onClose
}) => {
  const { tx, tr, localizePlayer } = useI18n();
  const rawAlerts = useMemo(() => getExpiringContractAlerts(state), [state]);
  const rolePriority = (role?: string): number => {
    if (!role) return 2;
    if (/(絶対的主力|重要選手|エース|スター|キーマン|Key|Important|Crucial)/i.test(role)) return 5;
    if (/(主力|レギュラー|先発|First|Regular|Starter)/i.test(role)) return 4;
    if (/(ローテーション|Rotation|Squad)/i.test(role)) return 3;
    if (/(若手|育成|Prospect|Youth)/i.test(role)) return 2;
    return 1;
  };
  const alerts = useMemo(() => {
    const tierOrder: Record<string, number> = { '3m': 0, '6m': 1, '12m': 2 };
    return [...rawAlerts].sort((a, b) => {
      const pa = state.players[a.playerId];
      const pb = state.players[b.playerId];
      const tierDiff = (tierOrder[a.tier] ?? 9) - (tierOrder[b.tier] ?? 9);
      if (tierDiff !== 0) return tierDiff;
      const roleDiff = rolePriority(pb?.squadRole) - rolePriority(pa?.squadRole);
      if (roleDiff !== 0) return roleDiff;
      return (pb?.ovr || 0) - (pa?.ovr || 0);
    });
  }, [rawAlerts, state.players]);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => alerts.map(a => a.playerId));
  const [years, setYears] = useState<number>(2);
  const [wageBoostPct, setWageBoostPct] = useState<number>(10);
  const [summary, setSummary] = useState<{
    renewed: string[];
    failed: { name: string; reason: string }[];
    totalWeeklyWageDelta: number;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;
  const currentWageSpend = userClub ? computeClubExactWageSpend(userClub.id, state.players) : 0;
  const wageBudget = userClub?.wageBudget || 0;
  const remainingWageCap = wageBudget > 0 ? wageBudget - currentWageSpend : Infinity;
  const selectedWageDelta = useMemo(() => {
    return selectedIds.reduce((sum, pid) => {
      const p = state.players[pid];
      if (!p) return sum;
      const base = roundRealisticWage(p.wage || 500);
      const next = roundRealisticWage(base * (1 + wageBoostPct / 100));
      return sum + (next - base);
    }, 0);
  }, [selectedIds, state.players, wageBoostPct]);
  const projectedWageSpend = currentWageSpend + selectedWageDelta;
  const wageHeadroomAfter = wageBudget > 0 ? wageBudget - projectedWageSpend : Infinity;
  const isOverWageCap = wageBudget > 0 && selectedWageDelta > remainingWageCap;

  const getPlayerWageDelta = (pid: string): number => {
    const p = state.players[pid];
    if (!p) return 0;
    const base = roundRealisticWage(p.wage || 500);
    const next = roundRealisticWage(base * (1 + wageBoostPct / 100));
    return Math.max(0, next - base);
  };

  const handleAutoSelectWithinBudget = () => {
    const ranked = [...alerts].sort((a, b) => {
      const pa = state.players[a.playerId];
      const pb = state.players[b.playerId];
      const roleDiff = rolePriority(pb?.squadRole) - rolePriority(pa?.squadRole);
      if (roleDiff !== 0) return roleDiff;
      const ovrDiff = (pb?.ovr || 0) - (pa?.ovr || 0);
      if (ovrDiff !== 0) return ovrDiff;
      return a.monthsRemaining - b.monthsRemaining;
    });
    let used = 0;
    const picked: string[] = [];
    for (const a of ranked) {
      const d = getPlayerWageDelta(a.playerId);
      if (wageBudget <= 0 || used + d <= remainingWageCap) {
        picked.push(a.playerId);
        used += d;
      }
    }
    setSelectedIds(picked);
  };

  const handleAutoSelectKeyPlayers = () => {
    const keys = alerts
      .filter(a => {
        const p = state.players[a.playerId];
        return p && (rolePriority(p.squadRole) >= 4 || p.ovr >= 78);
      })
      .map(a => a.playerId);
    setSelectedIds(keys);
  };

  const handleAutoSelectUrgent = () => {
    const urgent = alerts.filter(a => a.tier === '3m' || a.monthsRemaining <= 3).map(a => a.playerId);
    setSelectedIds(urgent.length > 0 ? urgent : alerts.filter(a => a.tier === '6m').map(a => a.playerId));
  };

  const toggleId = (pid: string) => {
    setSelectedIds(prev => (prev.includes(pid) ? prev.filter(id => id !== pid) : [...prev, pid]));
  };

  const handleBatchSubmit = () => {
    if (selectedIds.length === 0) return;
    const res = applyBatchContractRenewals(state, selectedIds, wageBoostPct, years);
    onUpdateState(res.updatedState);
    setSummary({
      renewed: res.renewed,
      failed: res.failed,
      totalWeeklyWageDelta: res.totalWeeklyWageDelta
    });
    const remaining = getExpiringContractAlerts(res.updatedState).map(a => a.playerId);
    setSelectedIds(remaining);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-[#121926] border border-white/[0.12] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileSignature className="w-5 h-5 text-blue-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white truncate">
                {tx('契約満了選手 一括更新', 'Batch Contract Renewal')}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {userClub ? tr(userClub.name) : ''} · {tx(`対象 ${alerts.length}名`, `${alerts.length} expiring`)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-[#182234] hover:bg-[#223048] border border-white/[0.08] text-slate-300 flex items-center justify-center cursor-pointer"
            aria-label={tx('閉じる', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Batch Offer Preset */}
          <div className="rounded-xl bg-[#0b0f17] border border-white/[0.08] p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300">{tx('提示契約年数', 'Offer Years')}</div>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4].map(y => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => setYears(y)}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold font-mono cursor-pointer border transition-colors ${
                      years === y
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#121926] text-slate-300 border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    {y}{tx('年', 'Y')}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300">{tx('週給アップ率', 'Weekly Wage Increase')}</div>
              <div className="flex gap-1.5">
                {[0, 10, 20, 30].map(pct => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setWageBoostPct(pct)}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold font-mono cursor-pointer border transition-colors ${
                      wageBoostPct === pct
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#121926] text-slate-300 border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    +{pct}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          {wageBudget > 0 && (
            <div className={`rounded-xl p-3.5 border space-y-2 ${
              isOverWageCap
                ? 'bg-rose-950/40 border-rose-500/50 text-rose-200'
                : 'bg-[#0b0f17] border-white/[0.08] text-slate-300'
            }`}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                <div>
                  <span className="text-[10px] text-slate-400 block">{tx('現在の週給総額', 'Current')}</span>
                  <span className="font-bold text-white">{formatWeeklyWageShort(currentWageSpend)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">{tx('今回の増額', 'Delta')}</span>
                  <span className="font-bold text-sky-300">+€{(selectedWageDelta / 1000).toFixed(selectedWageDelta % 1000 === 0 ? 0 : 1)}k</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">{tx('提示後の週給', 'Projected')}</span>
                  <span className={`font-bold ${isOverWageCap ? 'text-rose-300' : 'text-emerald-400'}`}>
                    {formatWeeklyWageShort(projectedWageSpend)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">{tx('枠までの残り', 'Cap Room')}</span>
                  <span className={`font-bold ${isOverWageCap ? 'text-rose-300' : 'text-emerald-400'}`}>
                    {isOverWageCap ? '-' : '+'}€{(Math.abs(wageHeadroomAfter) / 1000).toFixed(Math.abs(wageHeadroomAfter) % 1000 === 0 ? 0 : 1)}k
                  </span>
                </div>
              </div>
              <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden relative">
                <div
                  className={`h-full transition-all ${isOverWageCap ? 'bg-rose-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min(100, (projectedWageSpend / Math.max(1, wageBudget)) * 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span>{tx('週給予算上限', 'Wage Cap')}: {formatWeeklyWageShort(wageBudget)}/w</span>
                <span className={isOverWageCap ? 'text-rose-300 font-bold' : 'text-emerald-400'}>
                  {isOverWageCap
                    ? tx('給与枠を超過しています。「予算内で自動選択」をご活用ください', 'Over cap — use Auto-select within budget')
                    : tx('給与枠内に収まっています', 'Within wage cap')}
                </span>
              </div>
            </div>
          )}

          {summary && (
            <div className="rounded-xl bg-[#0e1420] border border-white/[0.1] p-3.5 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {tx(
                    `更新成立: ${summary.renewed.length}名（週給増減 +€${(summary.totalWeeklyWageDelta / 1000).toFixed(1)}k/週）`,
                    `Renewed: ${summary.renewed.length} (+€${(summary.totalWeeklyWageDelta / 1000).toFixed(1)}k/wk)`
                  )}
                </span>
              </div>
              {summary.renewed.length > 0 && (
                <p className="text-slate-300">{summary.renewed.map(n => localizePlayer(n)).join('、')}</p>
              )}
              {summary.failed.length > 0 && (
                <div className="pt-1.5 border-t border-white/[0.06] space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-amber-300">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{tx(`個別交渉が必要: ${summary.failed.length}名`, `Needs individual talk: ${summary.failed.length}`)}</span>
                  </div>
                  <ul className="space-y-0.5 text-slate-400">
                    {summary.failed.map(f => (
                      <li key={f.name}>・{localizePlayer(f.name)}（{tr(f.reason)}）</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Player Checkbox List */}
          {alerts.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              {tx('現在、1年以内に契約満了を迎える選手はいません。', 'No players expiring within 12 months.')}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleAutoSelectWithinBudget}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 font-bold text-[11px] cursor-pointer"
                  >
                    {tx('予算内で自動選択', 'Auto-fit Budget')}
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoSelectKeyPlayers}
                    className="px-2.5 py-1 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 font-bold text-[11px] cursor-pointer"
                  >
                    {tx('主力優先', 'Key Players')}
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoSelectUrgent}
                    className="px-2.5 py-1 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 font-bold text-[11px] cursor-pointer"
                  >
                    {tx('満了直前優先', 'Urgent Expiry')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(selectedIds.length === alerts.length ? [] : alerts.map(a => a.playerId))
                    }
                    className="px-2 py-1 text-slate-300 hover:text-white font-semibold text-[11px] cursor-pointer"
                  >
                    {selectedIds.length === alerts.length ? tx('全解除', 'Clear') : tx('全選択', 'All')}
                  </button>
                </div>
                <span className="font-mono tabular-nums">
                  {tx('選択中', 'Selected')}: {selectedIds.length}/{alerts.length} · +{`€${(selectedWageDelta / 1000).toFixed(1)}k/w`}
                </span>
              </div>

              <div className="divide-y divide-white/[0.06] rounded-xl bg-[#0e1420] border border-white/[0.08] overflow-hidden">
                {alerts.map(alert => {
                  const p = state.players[alert.playerId];
                  if (!p) return null;
                  const checked = selectedIds.includes(alert.playerId);
                  const curWage = roundRealisticWage(p.wage || 500);
                  const offered = roundRealisticWage(curWage * (1 + wageBoostPct / 100));
                  return (
                    <div key={alert.playerId} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => toggleId(alert.playerId)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-blue-400 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-500 shrink-0" />
                        )}
                        <span className="font-mono text-[11px] text-blue-400 w-8 shrink-0">{p.position}</span>
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">{localizePlayer(p.name)}</div>
                          <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                            {p.age}{tx('歳', 'y')} · OVR {p.ovr} · {formatWeeklyWageShort(curWage)} → {formatWeeklyWageShort(offered)}/w
                          </div>
                        </div>
                      </button>
                      {onInspectPlayer && (
                        <button
                          type="button"
                          onClick={() => onInspectPlayer(p)}
                          className="px-2.5 py-1 rounded-lg bg-[#182234] hover:bg-[#223048] border border-white/[0.08] text-slate-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {tx('個別交渉', 'Negotiate')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-white/[0.08] bg-[#0e1420] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#182234] hover:bg-[#223048] border border-white/[0.08] text-slate-200 text-xs font-bold cursor-pointer"
          >
            {tx('閉じる', 'Close')}
          </button>
          <button
            type="button"
            onClick={handleBatchSubmit}
            disabled={selectedIds.length === 0 || isOverWageCap}
            className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
          >
            {isOverWageCap
              ? tx('給与枠超過のため提示不可', 'Exceeds Wage Cap')
              : tx(`選択した${selectedIds.length}名に一括提示する`, `Renew ${selectedIds.length} Selected`)}
          </button>
        </div>
      </div>
    </div>
  );
};
