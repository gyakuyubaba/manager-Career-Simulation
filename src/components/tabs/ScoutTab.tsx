import React, { useState } from 'react';
import { GameWorldState, ScoutProspect } from '../../types/game';
import { 
  SCOUT_REGIONS, canScoutThisMonth, dispatchMonthlyScout, signScoutedProspect, getScoutNetworkMetrics
} from '../../engine/scoutEngine';
import { 
  Compass, Sparkles, CheckCircle2, AlertCircle, Shield, Award, UserCheck, Star, 
  MapPin, Send, Zap, ChevronRight, X
} from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import {
  AbstractPlayerAvatar,
  AbilityRadarChart,
  OvrPotBar,
  StatBar,
  buildPlayerRadarAxes
} from '../common/FootballVisuals';

interface Props {
  state: GameWorldState;
  onUpdateState: (newState: GameWorldState) => void;
}

export const ScoutTab: React.FC<Props> = ({ state, onUpdateState }) => {
  const { tx, tr, localizeNat, localizeTactic, localizePlayer } = useI18n();
  const initialClubCountry = state.userClubId ? state.clubs[state.userClubId]?.country : '日本';
  const defaultCategory: 'japan' | 'overseas' = initialClubCountry && initialClubCountry !== '日本' ? 'overseas' : 'japan';
  const defaultRegion = SCOUT_REGIONS.find(r => r.category === defaultCategory) || SCOUT_REGIONS[0];
  const [selectedRegionId, setSelectedRegionId] = useState<string>(defaultRegion.id);
  const [selectedCategory, setSelectedCategory] = useState<'japan' | 'overseas'>(defaultCategory);
  const [signingModalProspect, setSigningModalProspect] = useState<ScoutProspect | null>(null);
  const [inspectedProspect, setInspectedProspect] = useState<ScoutProspect | null>(null);
  const [asType2Registration, setAsType2Registration] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const availableThisMonth = canScoutThisMonth(state);
  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;

  const currentProspects = state.scoutMonthlyState?.prospects || [];
  const signedPlayerId = state.scoutMonthlyState?.signedPlayerId;

  // Handle Dispatch
  const handleDispatch = () => {
    if (!availableThisMonth) return;
    const { prospects, updatedState } = dispatchMonthlyScout(state, selectedRegionId);
    onUpdateState({
      ...state,
      ...updatedState
    });
    setActionMessage(tx(
      '【スカウト完了】5名の有望選手候補を発掘しました！レポートを確認してください。',
      '[Scout Complete] Discovered 5 promising prospects! Review their reports below.',
      '[Ojeo Completado] ¡Se descubrieron 5 promesas! Revisa sus informes abajo.'
    ));
  };

  // Handle Signing
  const handleConfirmSign = () => {
    if (!signingModalProspect) return;
    try {
      const { updatedState, signedPlayer, newsItem } = signScoutedProspect(
        state, 
        signingModalProspect.id, 
        asType2Registration
      );
      onUpdateState(updatedState);
      setSigningModalProspect(null);
      setActionMessage(tx(
        `🎉 ${localizePlayer(signedPlayer.name)}選手との契約（${asType2Registration ? '2種登録' : 'プロ契約'}）が完了しました！チーム編成に合流しました。`,
        `🎉 Signed ${localizePlayer(signedPlayer.name)} (${asType2Registration ? 'Youth Type-2 Reg.' : 'Pro Contract'})! Added to your squad.`,
        `🎉 ¡Fichado ${localizePlayer(signedPlayer.name)} (${asType2Registration ? 'Registro Tipo-2' : 'Contrato Pro'})! Se unió a la plantilla.`
      ));
    } catch (err: any) {
      setActionMessage(err?.message ? tr(err.message) : tx('契約処理中にエラーが発生しました', 'Failed to complete signing', 'Error al completar el fichaje'));
    }
  };

  const filteredRegions = SCOUT_REGIONS.filter(r => r.category === selectedCategory);
  const activeRegion = SCOUT_REGIONS.find(r => r.id === selectedRegionId) || SCOUT_REGIONS[0];
  const activeMetrics = getScoutNetworkMetrics(state, activeRegion.id);

  return (
    <div className="space-y-5 pb-20">
      
      {/* Header Banner */}
      <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-emerald-400" />
            <h2 className="text-xl font-bold text-white font-display">{tx('スカウト網・次世代有望株発掘', 'Scouting Network & Youth Prospects', 'Red de Ojeadores')}</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {tx(
              '月1回、日本国内の名門高校（青森山田・市船・静学・大津等）や海外ユース拠点へスカウトを派遣し、未来のスターを獲得できます。',
              'Dispatch scouts monthly to domestic academies and international youth hubs to discover and sign next-generation prospects.',
              'Envía ojeadores mensualmente a academias nacionales y centros juveniles internacionales para fichar futuras estrellas.'
            )}
          </p>
        </div>

        {/* Monthly Status Badge */}
        <div className={`px-4 py-2 rounded-2xl border flex items-center gap-2 text-xs font-bold whitespace-nowrap shrink-0 ${
          availableThisMonth
            ? 'bg-emerald-500/10 border-blue-500/30 text-emerald-400'
            : 'bg-slate-800 border-white/[0.10] text-slate-400'
        }`}>
          {availableThisMonth ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{tx(`今月のスカウト: 派遣可能 (${state.currentDate.slice(0, 7)})`, `Monthly Scout Ready (${state.currentDate.slice(0, 7)})`, `Ojeo Disponible (${state.currentDate.slice(0, 7)})`)}</span>
            </>
          ) : (
            <>
              <AlertCircle className="w-4 h-4 text-slate-500" />
              <span>{tx('今月派遣済み (翌月1日に再派遣可能)', 'Scouted This Month (Resets 1st)', 'Ojeado este mes (Reinicia el día 1)')}</span>
            </>
          )}
        </div>
      </div>

      {actionMessage && (
        <div className="bg-blue-950/35 border border-blue-500/40 text-emerald-300 p-4 rounded-2xl text-xs flex items-center justify-between">
          <span>{actionMessage}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-emerald-400 hover:text-white font-bold ml-2 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Region Selector Grid */}
      <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">{tx('派遣対象地域を選択', 'Select Scouting Region', 'Elegir Región de Ojeo')}</h3>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0b0f17] rounded-xl border border-white/[0.08] text-xs overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('japan');
                const firstJp = SCOUT_REGIONS.find(r => r.category === 'japan');
                if (firstJp) setSelectedRegionId(firstJp.id);
              }}
              className={`min-h-[34px] px-3 py-1 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
                selectedCategory === 'japan' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tx('国内高校・ユース', 'Domestic Youth & High School', 'Cantera Nacional (JP)')}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('overseas');
                const firstOs = SCOUT_REGIONS.find(r => r.category === 'overseas');
                if (firstOs) setSelectedRegionId(firstOs.id);
              }}
              className={`min-h-[34px] px-3 py-1 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
                selectedCategory === 'overseas' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tx('海外アカデミー', 'Overseas Academies', 'Academias Extranjeras')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {filteredRegions.map(region => {
            const rm = getScoutNetworkMetrics(state, region.id);
            return (
              <div
                key={region.id}
                onClick={() => setSelectedRegionId(region.id)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer text-xs ${
                  selectedRegionId === region.id
                    ? 'bg-blue-950/25 border-emerald-500 text-emerald-300 shadow-md ring-1 ring-emerald-500/50'
                    : 'bg-[#0b0f17]/50 border-white/[0.08] hover:border-white/[0.10] text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5 font-bold">
                  <span className="text-white truncate">{tr(region.name)}</span>
                  <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] shrink-0 border ${
                    rm.accuracyPct >= 85
                      ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-300'
                      : rm.accuracyPct >= 75
                        ? 'bg-blue-950/60 border-blue-500/35 text-blue-300'
                        : 'bg-amber-950/60 border-amber-500/35 text-amber-300'
                  }`}>
                    {tx('精度', 'Acc', 'Prec')} {rm.accuracyPct}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 line-clamp-2 mb-2">
                  {tr(region.description)}
                </p>
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                  <span className="text-emerald-400/90 truncate">
                    {tx('重点:', 'Focus:', 'Foco:')} {tr(region.focusTraits)}
                  </span>
                  <span className="text-slate-400 shrink-0">
                    ±{rm.ovrErrorMargin} OVR
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Network Capability Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
          <div className="rounded-xl bg-[#0e1420] border border-white/[0.08] px-3 py-2">
            <span className="text-slate-500 font-sans block text-[10px]">{tx('スカウト網レベル', 'Network Tier', 'Nivel Red')}</span>
            <span className="text-white font-bold">Lv.{activeMetrics.scoutLevel} / 5</span>
          </div>
          <div className="rounded-xl bg-[#0e1420] border border-white/[0.08] px-3 py-2">
            <span className="text-slate-500 font-sans block text-[10px]">{tx('この地域の精度', 'Region Accuracy', 'Precisión Regional')}</span>
            <span className="text-emerald-400 font-bold">{activeMetrics.accuracyPct}%{activeMetrics.regionBonus > 0 ? ` (+${activeMetrics.regionBonus}%)` : ''}</span>
          </div>
          <div className="rounded-xl bg-[#0e1420] border border-white/[0.08] px-3 py-2">
            <span className="text-slate-500 font-sans block text-[10px]">{tx('能力査定誤差', 'Report Error', 'Margen Error')}</span>
            <span className="text-sky-400 font-bold">±{activeMetrics.ovrErrorMargin} OVR</span>
          </div>
          <div className="rounded-xl bg-[#0e1420] border border-white/[0.08] px-3 py-2">
            <span className="text-slate-500 font-sans block text-[10px]">{tx('超新星発見率', 'Prodigy Chance', 'Prob. Prodigio')}</span>
            <span className="text-amber-300 font-bold">{activeMetrics.prodigyChancePct}%</span>
          </div>
        </div>

        {/* Dispatch Action Button */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/[0.07]">
          <div className="text-xs text-slate-400">
            {tx('選択地域:', 'Selected Region:', 'Región Elegida:')} <strong className="text-white">{tr(activeRegion.name)}</strong>
          </div>

          <button
            type="button"
            disabled={!availableThisMonth}
            onClick={handleDispatch}
            className={`min-h-[40px] px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
              availableThisMonth
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:brightness-110 shadow-lg shadow-blue-600/20 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>{tx('スカウトを派遣して有望選手を発掘 (月1回)', 'Dispatch Scout & Discover Prospects (1/mo)', 'Enviar Ojeador (1 vez al mes)')}</span>
          </button>
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* PROSPECTS REPORT (5 PLAYERS) */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {currentProspects.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <h3 className="text-base font-bold text-white font-display">{tx('スカウティングレポート（候補5名）', 'Scouting Report (5 Candidates)', 'Informe de Ojeo (5 Candidatos)')}</h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              {tx('※ 今月獲得できる選手は最大1名です。', '* Up to 1 prospect can be signed per month.', '* Solo puedes fichar 1 promesa por mes.')}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {currentProspects.map((prospect, idx) => {
              const isGenerational = prospect.isGenerationalTalent;
              const isSigned = signedPlayerId === prospect.id || state.players[`signed_${prospect.id}`] !== undefined;
              const alreadySignedAnother = !!signedPlayerId && !isSigned;

              return (
                <div
                  key={prospect.id}
                  className={`p-5 rounded-2xl border transition-all relative flex flex-col justify-between ${
                    isGenerational
                      ? 'bg-gradient-to-br from-amber-950/40 via-slate-900 to-amber-950/50 border-amber-400 shadow-xl shadow-amber-500/20'
                      : 'bg-[#121926] border-white/[0.08] hover:border-white/[0.10] shadow-lg'
                  }`}
                >
                  {isGenerational && (
                    <div className="absolute -top-3 left-4 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-md">
                      <Star className="w-3 h-3 fill-slate-950" />
                      <span>{tx('10年に1人の怪物・超新星', 'Generational Wonderkid', 'Talento Generacional')}</span>
                    </div>
                  )}

                  <div className="space-y-3">
                    {/* Header with Abstract Avatar */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => setInspectedProspect(prospect)}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full shrink-0 cursor-pointer hover:scale-105 transition-transform focus:outline-none focus:ring-2 focus:ring-blue-400"
                          title={tx(`${localizePlayer(prospect.name)}の詳細を見る`, `Inspect ${localizePlayer(prospect.name)}`, `Ver ${localizePlayer(prospect.name)}`)}
                          aria-label={tx(`${localizePlayer(prospect.name)}の詳細を見る`, `Inspect ${localizePlayer(prospect.name)}`, `Ver ${localizePlayer(prospect.name)}`)}
                        >
                          <AbstractPlayerAvatar
                            position={prospect.position}
                            shirtNumber={`U${prospect.age}`}
                            size="md"
                            primaryColor={isGenerational ? '#b45309' : undefined}
                          />
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-sm font-bold text-white truncate">{localizePlayer(prospect.name)}</h4>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                            {prospect.position} · {localizeNat(prospect.nationality)} · {tx(`${prospect.age}歳`, `${prospect.age}y`, `${prospect.age}a`)}
                          </div>
                          <div className="text-[11px] text-slate-300 font-semibold truncate">
                            {tr(prospect.schoolOrAcademy || prospect.originRegion)}
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className={`text-lg font-black leading-none ${isGenerational ? 'text-amber-300' : 'text-emerald-400'}`}>
                          {prospect.ovr}
                        </div>
                        <div className="text-[10px] text-sky-400 font-bold mt-1">
                          POT {prospect.potential}
                        </div>
                        <div className="text-[9px] text-slate-400 mt-0.5">
                          ±{activeMetrics.ovrErrorMargin} ({activeMetrics.accuracyPct}%)
                        </div>
                      </div>
                    </div>

                    <OvrPotBar ovr={prospect.ovr} potential={prospect.potential} compact />

                    {/* Compact 6-Axis Radar */}
                    <div className="flex justify-center bg-[#0e1420]/65 border border-white/[0.07] rounded-2xl py-1.5">
                      <AbilityRadarChart
                        axes={buildPlayerRadarAxes(prospect as any, true)}
                        size={170}
                        accentColor={isGenerational ? '#fbbf24' : '#10b981'}
                      />
                    </div>

                    {/* Concise Scout Note */}
                    <p className={`text-[11px] leading-relaxed line-clamp-2 ${
                      isGenerational ? 'text-amber-200' : 'text-slate-400'
                    }`}>
                      {tr(prospect.scoutReport)}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="mt-4 pt-3 border-t border-white/[0.07]">
                    {isSigned ? (
                      <div className="w-full py-2 bg-emerald-500/20 text-emerald-400 border border-blue-500/40 rounded-xl text-center text-xs font-bold flex items-center justify-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{tx('獲得・契約済み', 'Signed', 'Fichado')}</span>
                      </div>
                    ) : alreadySignedAnother ? (
                      <div className="w-full py-2 bg-slate-800/60 text-slate-500 rounded-xl text-center text-xs">
                        {tx('今月は別選手を獲得済み', 'Monthly Signing Limit Reached', 'Límite mensual alcanzado')}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSigningModalProspect(prospect);
                            setAsType2Registration(false);
                          }}
                          className={`flex-1 min-h-[36px] py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                            isGenerational
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 font-black'
                              : 'bg-blue-600 text-white hover:bg-emerald-400'
                          }`}
                        >
                          {tx('プロ契約する', 'Sign Pro Contract', 'Contrato Pro')}
                        </button>

                        {prospect.isType2Eligible && (
                          <button
                            type="button"
                            onClick={() => {
                              setSigningModalProspect(prospect);
                              setAsType2Registration(true);
                            }}
                            className="min-h-[36px] px-3 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                          >
                            {tx('2種登録', 'Type-2 Reg.', 'Reg. Tipo-2')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* PROSPECT DETAIL MODAL */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {inspectedProspect && (
        <div className="fixed inset-0 bg-[#0b0f17]/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-3 min-w-0">
                <AbstractPlayerAvatar
                  position={inspectedProspect.position}
                  shirtNumber={`U${inspectedProspect.age}`}
                  size="lg"
                  primaryColor={inspectedProspect.isGenerationalTalent ? '#b45309' : undefined}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-bold text-white truncate">{localizePlayer(inspectedProspect.name)}</h3>
                    <span className="text-xs font-mono font-black text-emerald-400">OVR {inspectedProspect.ovr}</span>
                    <span className="text-xs font-mono font-bold text-sky-400">POT {inspectedProspect.potential}</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {inspectedProspect.position} · {localizeNat(inspectedProspect.nationality)} · {tx(`${inspectedProspect.age}歳`, `${inspectedProspect.age}y`, `${inspectedProspect.age}a`)}
                  </div>
                  <div className="text-[11px] text-slate-300 font-semibold mt-0.5">
                    {tr(inspectedProspect.schoolOrAcademy || inspectedProspect.originRegion)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedProspect(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer shrink-0"
                aria-label={tx('閉じる', 'Close', 'Cerrar')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <OvrPotBar ovr={inspectedProspect.ovr} potential={inspectedProspect.potential} />

            <div className="flex justify-center bg-[#0e1420]/75 border border-white/[0.08] rounded-2xl py-3">
              <AbilityRadarChart
                axes={buildPlayerRadarAxes(inspectedProspect as any, true)}
                size={210}
                accentColor={inspectedProspect.isGenerationalTalent ? '#fbbf24' : '#10b981'}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 bg-[#0e1420]/65 border border-white/[0.08] rounded-2xl p-3">
              <StatBar label="PACE" value={(inspectedProspect as any).pace ?? Math.round(inspectedProspect.ovr)} />
              <StatBar label="SHO" value={(inspectedProspect as any).shooting ?? Math.round(inspectedProspect.ovr)} />
              <StatBar label="PAS" value={(inspectedProspect as any).passing ?? Math.round(inspectedProspect.ovr)} />
              <StatBar label="DRI" value={(inspectedProspect as any).dribbling ?? Math.round(inspectedProspect.ovr)} />
              <StatBar label="DEF" value={(inspectedProspect as any).defending ?? Math.round(inspectedProspect.ovr)} />
              <StatBar label="PHY" value={(inspectedProspect as any).physical ?? Math.round(inspectedProspect.ovr)} />
            </div>

            <p className="text-xs text-slate-300 leading-relaxed bg-[#0b0f17]/50 border border-white/[0.07] rounded-2xl p-3">
              {tr(inspectedProspect.scoutReport)}
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setInspectedProspect(null)}
                className="min-h-[40px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                {tx('閉じる', 'Close', 'Cerrar')}
              </button>
              {!signedPlayerId && (
                <button
                  type="button"
                  onClick={() => {
                    const p = inspectedProspect;
                    setInspectedProspect(null);
                    setSigningModalProspect(p);
                    setAsType2Registration(false);
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
                >
                  {tx('契約画面へ', 'Proceed to Sign', 'Ir a fichar')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* SIGNING CONFIRMATION MODAL */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {signingModalProspect && (
        <div className="fixed inset-0 bg-[#0e1420]/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-blue-500/40 flex items-center justify-center text-2xl">
                ✍️
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  {asType2Registration
                    ? tx('2種登録（特別指定・高校生）の締結', 'Confirm Type-2 Youth Registration', 'Confirmar Registro Juvenil Tipo-2')
                    : tx('プロ契約の締結確認', 'Confirm Pro Contract Signing', 'Confirmar Contrato Profesional')}
                </h3>
                <p className="text-xs text-slate-400">
                  {localizePlayer(signingModalProspect.name)} ({tx(`${signingModalProspect.age}歳`, `Age ${signingModalProspect.age}`, `${signingModalProspect.age} años`)} · {signingModalProspect.position})
                </p>
              </div>
            </div>

            <div className="p-4 bg-[#0b0f17] rounded-2xl border border-white/[0.08] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">{tx('総合値 / 潜在能力:', 'OVR / Potential:', 'MED / Potencial:')}</span>
                <span className="font-mono font-bold text-emerald-400">
                  {signingModalProspect.ovr} / {signingModalProspect.potential}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">{tx('所属元・高校:', 'Origin / Academy:', 'Origen / Academia:')}</span>
                <span className="text-white font-semibold">
                  {tr(signingModalProspect.schoolOrAcademy || signingModalProspect.originRegion)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">{tx('契約区分:', 'Contract Type:', 'Tipo de Contrato:')}</span>
                <span className={`font-bold ${asType2Registration ? 'text-purple-400' : 'text-emerald-400'}`}>
                  {asType2Registration
                    ? tx('2種登録（高校在学中）', 'Type-2 Registration (Student)', 'Registro Tipo-2 (Estudiante)')
                    : tx('プロ契約 (3年)', 'Pro Contract (3 Years)', 'Contrato Pro (3 Años)')}
                </span>
              </div>

              {asType2Registration && (
                <div className="mt-2 p-2.5 bg-purple-950/30 border border-purple-500/30 rounded-xl text-[11px] text-purple-200">
                  {tx(
                    '⚠️ 2種登録選手は高校の公式戦（選手権予選・本大会、インターハイなど）と日程が重複する公式戦には出場できません。',
                    '⚠️ Type-2 registered players are unavailable when club fixtures conflict with official high school tournaments.',
                    '⚠️ Los jugadores con registro Tipo-2 no están disponibles cuando coinciden torneos escolares oficiales.'
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSigningModalProspect(null)}
                className="min-h-[38px] px-4 py-2 bg-slate-800 text-slate-300 hover:text-white rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {tx('キャンセル', 'Cancel', 'Cancelar')}
              </button>
              <button
                type="button"
                onClick={handleConfirmSign}
                className="min-h-[38px] px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-blue-600/20 cursor-pointer whitespace-nowrap"
              >
                {tx('契約を正式締結する', 'Confirm & Sign', 'Confirmar Fichaje')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
