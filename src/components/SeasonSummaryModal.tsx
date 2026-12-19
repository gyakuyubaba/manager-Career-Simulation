import React from 'react';
import { GameWorldState, SeasonSummaryAwardPlayer, SeasonSummaryData } from '../types/game';
import { Trophy, Award, TrendingUp, Users, DollarSign, Shield, X, Crown } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

interface Props {
  summary: SeasonSummaryData;
  state?: GameWorldState;
  onClose: () => void;
}

const formatMillions = (val: number): string => {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}€${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}€${Math.round(abs / 1_000)}K`;
  return `${sign}€${Math.round(abs)}`;
};

const gradeBadgeColor = (grade: SeasonSummaryData['managerGrade']): string => {
  if (grade === 'S' || grade === 'A+') return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  if (grade === 'A' || grade === 'B+') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
  if (grade === 'B') return 'bg-sky-500/15 text-sky-300 border-sky-500/40';
  return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
};

export const SeasonSummaryModal: React.FC<Props> = ({ summary, onClose }) => {
  const { tx, tr } = useI18n();

  const renderAwardCard = (label: string, player?: SeasonSummaryAwardPlayer, accentClass = 'text-emerald-400') => {
    if (!player) return null;
    return (
      <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
        <div className="text-[11px] font-semibold text-slate-400">{label}</div>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">{tr(player.playerName)}</div>
            <div className="text-[11px] text-slate-400 truncate">
              {player.position} · {tr(player.clubName)}
            </div>
          </div>
          <div className="text-right shrink-0 font-mono tabular-nums">
            <div className={`text-sm font-bold ${accentClass}`}>
              {player.avgRating > 0 ? player.avgRating.toFixed(2) : `OVR ${player.ovr}`}
            </div>
            <div className="text-[10px] text-slate-400">
              {player.goals}G {player.assists}A · {player.appearances}P
            </div>
          </div>
        </div>
      </div>
    );
  };

  const mainLeagueOrder = [
    'premier-league',
    'laliga',
    'serie-a',
    'bundesliga',
    'ligue-1',
    'j1-league',
    'primeira-liga',
    'eredivisie',
    'super-lig',
    'pro-league'
  ];

  const orderedLeagueChampions = Object.entries(summary.leagueChampions || {}).sort((a, b) => {
    const ia = mainLeagueOrder.indexOf(a[0]);
    const ib = mainLeagueOrder.indexOf(b[0]);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a[0].localeCompare(b[0]);
  });

  const cupList = Object.values(summary.cupChampions || {});
  const netTransfer = (summary.financialSummary.transferOutIncome || 0) - (summary.financialSummary.transferInSpend || 0);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="season-summary-title"
    >
      <div className="flex min-h-full items-center justify-center p-3 sm:p-6">
        <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden my-auto">
          {/* Header */}
          <div className="px-5 py-4 sm:px-6 sm:py-5 bg-slate-950 border-b border-slate-800 flex items-start justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-amber-400 text-xs font-bold tracking-wider uppercase">
                <Trophy className="w-4 h-4 shrink-0" />
                <span>{tx(`${summary.season} シーズン総括レポート`, `${summary.season} Season Review`, `Resumen de Temporada ${summary.season}`)}</span>
              </div>
              <h2 id="season-summary-title" className="text-xl sm:text-2xl font-extrabold text-white truncate">
                {tr(summary.userClubName)} — {tr(summary.leagueName)}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">{tr(summary.managerComment)}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className={`px-3.5 py-2 rounded-2xl border text-center ${gradeBadgeColor(summary.managerGrade)}`}>
                <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
                  {tx('総合評価', 'Grade', 'Nota')}
                </div>
                <div className="text-xl font-black font-mono tabular-nums leading-tight">{summary.managerGrade}</div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={tx('閉じる', 'Close', 'Cerrar')}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-6 max-h-[75vh] overflow-y-auto">
            {/* User Season Record KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[11px] text-slate-400 block">{tx('最終順位', 'Final Position', 'Posición Final')}</span>
                <span className="text-2xl font-black text-white font-mono tabular-nums">
                  {summary.userLeagueFinish > 0 ? `${summary.userLeagueFinish}位` : '-'}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[11px] text-slate-400 block">{tx('獲得勝点', 'Points', 'Puntos')}</span>
                <span className="text-2xl font-black text-emerald-400 font-mono tabular-nums">
                  {summary.userLeaguePoints} <span className="text-xs text-slate-400 font-normal">pts</span>
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[11px] text-slate-400 block">{tx('勝敗記録', 'W / D / L', 'G / E / P')}</span>
                <span className="text-lg font-bold text-slate-100 font-mono tabular-nums">
                  {summary.userLeagueRecord.won}勝 {summary.userLeagueRecord.drawn}分 {summary.userLeagueRecord.lost}敗
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[11px] text-slate-400 block">{tx('総得点 / 総失点', 'GF / GA', 'GF / GC')}</span>
                <span className="text-lg font-bold text-slate-100 font-mono tabular-nums">
                  {summary.userLeagueRecord.goalsFor} / {summary.userLeagueRecord.goalsAgainst}
                </span>
              </div>
            </div>

            {/* Emperor's Cup Highlight Section */}
            {(summary.emperorsCupChampion || summary.emperorsCupMvp || (summary.emperorsCupBestXi && summary.emperorsCupBestXi.length > 0)) && (
              <div className="p-4 rounded-2xl bg-slate-950 border border-amber-500/30 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
                    <Crown className="w-4 h-4 shrink-0" />
                    <span>{tx('天皇杯 JFA 全日本サッカー選手権大会 総括', "Emperor's Cup Summary", "Resumen Copa del Emperador")}</span>
                  </div>
                  {summary.emperorsCupChampion && (
                    <span className="text-xs font-mono font-bold text-white tabular-nums">
                      {tx('優勝:', 'Winner:', 'Campeón:')} {tr(summary.emperorsCupChampion.clubName)}
                      {summary.emperorsCupChampion.finalScore ? ` (${summary.emperorsCupChampion.finalScore})` : ''}
                      {summary.emperorsCupChampion.runnerUpClubName ? ` vs ${tr(summary.emperorsCupChampion.runnerUpClubName)}` : ''}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-1">
                    {renderAwardCard(tx('天皇杯 大会MVP', "Emperor's Cup MVP", "MVP Copa del Emperador"), summary.emperorsCupMvp, 'text-amber-300')}
                  </div>
                  {summary.emperorsCupBestXi && summary.emperorsCupBestXi.length > 0 && (
                    <div className="md:col-span-2 p-3 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2">
                      <div className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-amber-400" />
                        <span>{tx('天皇杯 ベストイレブン', "Emperor's Cup Best XI", "Once Ideal Copa del Emperador")}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                        {summary.emperorsCupBestXi.map((p, idx) => (
                          <div key={`${p.playerId}_${idx}`} className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800/70">
                            <span className="truncate text-slate-200 font-medium">
                              <span className="text-amber-400 font-mono mr-1.5">{p.position}</span>
                              {tr(p.playerName)}
                            </span>
                            <span className="font-mono text-slate-400 tabular-nums shrink-0">
                              {p.avgRating > 0 ? p.avgRating.toFixed(1) : p.ovr}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* League Individual Awards & Best XI */}
            {(summary.leagueMvp || summary.leagueTopScorer || summary.leagueTopAssister || summary.leagueYoungPlayer || (summary.leagueBestXi && summary.leagueBestXi.length > 0)) && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Award className="w-4 h-4 text-emerald-400" />
                  <span>{tx('リーグ年間個人賞・ベストイレブン', 'League Awards & Best XI', 'Premios y Once Ideal')}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderAwardCard(tx('年間MVP', 'League MVP', 'MVP de la Liga'), summary.leagueMvp, 'text-amber-300')}
                  {renderAwardCard(tx('得点王', 'Top Scorer', 'Máximo Goleador'), summary.leagueTopScorer, 'text-emerald-400')}
                  {renderAwardCard(tx('アシスト王', 'Top Assister', 'Máximo Asistente'), summary.leagueTopAssister, 'text-sky-400')}
                  {renderAwardCard(tx('最優秀若手賞 (U-21)', 'Young Player Award', 'Mejor Jugador Joven'), summary.leagueYoungPlayer, 'text-purple-300')}
                </div>

                {summary.leagueBestXi && summary.leagueBestXi.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                    <div className="text-xs font-bold text-slate-300">{tx('リーグ ベストイレブン', 'League Best XI', 'Once Ideal de la Liga')}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                      {summary.leagueBestXi.map((p, idx) => (
                        <div key={`${p.playerId}_${idx}`} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800/80">
                          <div className="min-w-0">
                            <div className="text-white font-semibold truncate">
                              <span className="font-mono text-emerald-400 mr-1.5">{p.position}</span>
                              {tr(p.playerName)}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">{tr(p.clubName)}</div>
                          </div>
                          <span className="font-mono font-bold text-amber-300 tabular-nums shrink-0">
                            {p.avgRating > 0 ? p.avgRating.toFixed(2) : p.ovr}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* All League & Continental Champions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200 border-b border-slate-800 pb-2">
                  <Shield className="w-4 h-4 text-emerald-400" />
                  <span>{tx('各国主要リーグ優勝クラブ', 'Domestic League Champions', 'Campeones de Liga')}</span>
                </div>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 text-xs">
                  {orderedLeagueChampions.map(([lk, ch]) => (
                    <div key={lk} className="flex items-center justify-between gap-2 py-1 border-b border-slate-800/60 last:border-b-0">
                      <span className="text-slate-400 truncate">{tr(ch.leagueName)}</span>
                      <span className="font-bold text-white shrink-0 font-mono tabular-nums">
                        {tr(ch.clubName)} <span className="text-emerald-400">({ch.points}pts)</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200 border-b border-slate-800 pb-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span>{tx('欧州大会・カップ戦王者', 'Continental & Cup Winners', 'Campeones de Copa')}</span>
                </div>
                {cupList.length > 0 ? (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 text-xs">
                    {cupList.map(cup => (
                      <div key={cup.competitionId} className="flex items-center justify-between gap-2 py-1 border-b border-slate-800/60 last:border-b-0">
                        <span className="text-slate-400 truncate">{tr(cup.competitionName)}</span>
                        <span className="font-bold text-amber-300 shrink-0">{tr(cup.championClubName)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">{tx('今シーズンの主要カップ戦確定記録はありません。', 'No completed cup finals recorded.', 'No hay finales completadas.')}</p>
                )}
              </div>
            </div>

            {/* Financial Summary */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-200 border-b border-slate-800 pb-2">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  <span>{tx('クラブ財務収支サマリー', 'Club Financial Summary', 'Resumen Financiero')}</span>
                </div>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {tx('期首', 'Start', 'Inicio')}: {formatMillions(summary.financialSummary.startingBudget)} → {tx('期末', 'End', 'Fin')}: {formatMillions(summary.financialSummary.endingBudget)}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">{tx('期首補強予算', 'Start Budget', 'Presup. Inicial')}</span>
                  <span className="font-mono font-bold text-slate-200 tabular-nums">{formatMillions(summary.financialSummary.startingBudget)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">{tx('移籍支出', 'Transfer Spend', 'Gasto Fichajes')}</span>
                  <span className="font-mono font-bold text-rose-400 tabular-nums">{summary.financialSummary.transferInSpend > 0 ? `-${formatMillions(summary.financialSummary.transferInSpend)}` : formatMillions(0)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">{tx('移籍売却収入', 'Transfer Income', 'Ingresos Ventas')}</span>
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">{summary.financialSummary.transferOutIncome > 0 ? `+${formatMillions(summary.financialSummary.transferOutIncome)}` : formatMillions(0)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">{tx('賞金・スポンサー', 'Prize & Sponsor', 'Premios / Patroc.')}</span>
                  <span className="font-mono font-bold text-sky-400 tabular-nums">{summary.financialSummary.prizeAndSponsorIncome >= 0 ? `+${formatMillions(summary.financialSummary.prizeAndSponsorIncome)}` : formatMillions(summary.financialSummary.prizeAndSponsorIncome)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">{tx('運営・違約金等', 'Ops / Severance', 'Operac. / Otros')}</span>
                  {(() => {
                    const opsDelta =
                      (summary.financialSummary.monthlyBudgetImpact || 0) +
                      (summary.financialSummary.otherBudgetDelta || 0) -
                      (summary.financialSummary.severancePaid || 0);
                    return (
                      <span className={`font-mono font-bold tabular-nums ${opsDelta >= 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {opsDelta >= 0 ? `+${formatMillions(opsDelta)}` : formatMillions(opsDelta)}
                      </span>
                    );
                  })()}
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">{tx('期末補強予算', 'Ending Budget', 'Presupuesto Final')}</span>
                  <span className="font-mono font-bold text-white tabular-nums">{formatMillions(summary.financialSummary.endingBudget)}</span>
                </div>
              </div>
              {summary.financialSummary.usedLedger && (
                <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-4 gap-y-1 font-mono tabular-nums pt-0.5">
                  <span>{tx('純移籍収支', 'Net Transfer', 'Neto Fichajes')}: {netTransfer >= 0 ? `+${formatMillions(netTransfer)}` : formatMillions(netTransfer)}</span>
                  <span>{tx('月次運営反映', 'Monthly Budget Ops', 'Impacto Mensual')}: {(summary.financialSummary.monthlyBudgetImpact || 0) >= 0 ? `+${formatMillions(summary.financialSummary.monthlyBudgetImpact || 0)}` : formatMillions(summary.financialSummary.monthlyBudgetImpact || 0)}</span>
                  {(summary.financialSummary.severancePaid || 0) > 0 && (
                    <span>{tx('解約違約金', 'Severance', 'Finiquitos')}: -{formatMillions(summary.financialSummary.severancePaid || 0)}</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Footer CTA */}
          <div className="px-5 py-3.5 sm:px-6 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{tx('この記録は大会・監督キャリア画面からいつでも再閲覧できます。', 'You can revisit this report anytime from Competitions or Career.', 'Puedes volver a consultar este informe cuando quieras.')}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              {tx('確認して新シーズンへ', 'Continue to New Season', 'Continuar')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
