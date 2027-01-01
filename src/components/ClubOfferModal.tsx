import React, { useState, useMemo } from 'react';
import { Club, ManagerProfile, LeagueKey, Player } from '../types/game';
import { generateClubVisionRoadmap } from '../engine/clubVisionEngine';
import { getAllCalibratedSelectableClubs, getClubWithCalibratedBudget } from '../engine/clubBudgetEngine';
import { ArrowLeft, ChevronRight, Search, Check, Building2, Lock } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { matchesClubSearch } from '../utils/entitySearch';
import { ClubEmblem } from './common/ClubEmblem';

interface Props {
  manager: ManagerProfile;
  offers: Club[];
  clubs?: Record<string, Club>;
  players?: Record<string, Player>;
  dismissedClubIds?: string[];
  onSelectClub: (clubId: string) => void;
  onBackToManagerCreation?: () => void;
}

const CALIBRATED_SELECTABLE_CLUBS: Club[] = getAllCalibratedSelectableClubs();

const LEAGUES: Array<{ id: LeagueKey; name: string; count: number }> = [
  { id: 'j1-league', name: 'J1百年構想リーグ', count: 20 },
  { id: 'j2-league', name: 'J2リーグ', count: 20 },
  { id: 'j3-league', name: 'J3リーグ', count: 20 },
  { id: 'premier-league', name: 'プレミアリーグ', count: 20 },
  { id: 'championship', name: 'EFLチャンピオンシップ', count: 24 },
  { id: 'laliga', name: 'ラ・リーガ', count: 20 },
  { id: 'segunda-division', name: 'セグンダ・ディビシオン', count: 22 },
  { id: 'bundesliga', name: 'ブンデスリーガ', count: 18 },
  { id: '2-bundesliga', name: '2.ブンデスリーガ', count: 18 },
  { id: 'serie-a', name: 'セリエA', count: 20 },
  { id: 'serie-b', name: 'セリエB', count: 20 },
  { id: 'ligue-1', name: 'リーグ・アン', count: 18 },
  { id: 'ligue-2', name: 'リーグ・ドゥ', count: 18 },
  { id: 'super-lig', name: 'スュペル・リグ', count: 18 },
  { id: 'primeira-liga', name: 'プリメイラ・リーガ', count: 18 },
  { id: 'eredivisie', name: 'エールディヴィジ', count: 18 },
  { id: 'pro-league', name: 'ベルギー・プロ・リーグ', count: 18 }
];

export const ClubOfferModal: React.FC<Props> = ({
  manager,
  offers,
  clubs,
  players,
  dismissedClubIds,
  onSelectClub,
  onBackToManagerCreation
}) => {
  const { tx, tr, localizeComp, localizeNat, localizePlayer } = useI18n();
  const dismissedSet = useMemo(() => new Set(dismissedClubIds || []), [dismissedClubIds]);

  const allSelectableClubs = useMemo(() => {
    if (clubs && Object.keys(clubs).length > 50) {
      return Object.values(clubs).filter(
        c =>
          c &&
          c.id !== 'free_agent' &&
          !c.id.startsWith('nt_') &&
          !c.isTournamentOnly &&
          (c.league as string) !== 'uefa-tournament' &&
          (c.league as string) !== 'non-league-searchable'
      );
    }
    return CALIBRATED_SELECTABLE_CLUBS;
  }, [clubs]);

  const calibratedOffers = useMemo(() => {
    return offers
      .filter(o => o && o.id !== 'free_agent' && !o.isTournamentOnly && (o.league as string) !== 'uefa-tournament' && !dismissedSet.has(o.id))
      .map(o => clubs?.[o.id] || getClubWithCalibratedBudget(o));
  }, [offers, clubs, dismissedSet]);

  const allPlayersMap = useMemo(() => players || {}, [players]);

  const initialDefaultId =
    manager.nationality === '日本'
      ? calibratedOffers.find(c => c.league === 'j1-league')?.id ||
        allSelectableClubs.find(c => c.league === 'j1-league' && !dismissedSet.has(c.id))?.id ||
        calibratedOffers[0]?.id ||
        'vissel-kobe'
      : calibratedOffers[0]?.id ||
        allSelectableClubs.find(c => !dismissedSet.has(c.id))?.id ||
        'arsenal';

  const [selectedClubId, setSelectedClubId] = useState<string>(initialDefaultId);
  const [viewMode, setViewMode] = useState<'offers' | 'all'>('offers');
  const [selectedLeague, setSelectedLeague] = useState<LeagueKey>('j1-league');
  const [searchQuery, setSearchQuery] = useState('');

  const selectedClub =
    allSelectableClubs.find(c => c.id === selectedClubId && !dismissedSet.has(c.id)) ||
    calibratedOffers.find(c => c.id === selectedClubId) ||
    calibratedOffers[0] ||
    allSelectableClubs.find(c => !dismissedSet.has(c.id)) ||
    allSelectableClubs[0];

  const clubPlayers = useMemo(() => {
    if (!selectedClub) return [];
    return Object.values(allPlayersMap)
      .filter(p => p.clubId === selectedClub.id)
      .sort((a, b) => b.ovr - a.ovr);
  }, [allPlayersMap, selectedClub?.id]);

  const clubAvgOvr = useMemo(() => {
    if (clubPlayers.length === 0) return null;
    const top11 = clubPlayers.slice(0, 11);
    return Math.round(top11.reduce((sum, p) => sum + p.ovr, 0) / top11.length);
  }, [clubPlayers]);

  const roadmapPreview = useMemo(() => {
    if (!selectedClub) return null;
    return generateClubVisionRoadmap(selectedClub);
  }, [selectedClub]);

  const filteredClubs = allSelectableClubs.filter(c => {
    const matchLeague = c.league === selectedLeague;
    const matchSearch = !searchQuery.trim() || matchesClubSearch(searchQuery, c);
    return matchLeague && matchSearch;
  });

  const handleOpenLeague = (lgId: LeagueKey) => {
    setViewMode('all');
    setSelectedLeague(lgId);
    const first =
      allSelectableClubs.find(c => c.league === lgId && !dismissedSet.has(c.id)) ||
      allSelectableClubs.find(c => c.league === lgId);
    if (first && !dismissedSet.has(first.id)) {
      setSelectedClubId(first.id);
    }
  };

  const isSelectedDismissed = selectedClub ? dismissedSet.has(selectedClub.id) : false;

  const difficultyTag = (club: Club) => {
    if (club.tier === 'Elite') return tx('優勝要求', 'Title Required', 'Título exigido');
    if (club.tier === 'Upper') return tx('上位挑戦', 'Upper Table', 'Zona alta');
    if (club.tier === 'Mid') return tx('中堅再建', 'Mid-Table', 'Media tabla');
    return tx('残留・育成', 'Rebuild', 'Reconstrucción');
  };

  return (
    <div className="min-h-screen bg-[#0b0f17] text-slate-100 pb-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 space-y-6">
        {/* Top Step Header */}
        <div className="flex items-center justify-between gap-3">
          {onBackToManagerCreation ? (
            <button
              type="button"
              onClick={onBackToManagerCreation}
              className="min-h-[40px] px-3.5 rounded-lg bg-[#121926] border border-white/[0.1] hover:bg-[#182234] text-slate-200 text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{tx('監督設定', 'Manager Setup', 'Mánager')}</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="w-7 h-7 rounded-full border border-white/20 text-slate-400 flex items-center justify-center">1</span>
            <span className="w-5 h-px bg-blue-500" />
            <span className="w-7 h-7 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center">2</span>
            <span className="w-5 h-px bg-white/15" />
            <span className="w-7 h-7 rounded-full border border-white/20 text-slate-400 flex items-center justify-center">3</span>
          </div>
        </div>

        {/* Heading */}
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            {tx('指揮するクラブを選択', 'Select Your Club', 'Elige tu Club')}
          </h1>
          <p className="text-sm text-slate-400">
            {tx(
              `${manager.name}監督（${tr(manager.style)}）へのオファー一覧と、J1・J2・J3・欧州主要リーグの全クラブから就任先を選べます。`,
              `Choose from recommended offers or browse J1, J2, J3 and major European leagues for ${manager.name}.`,
              `Elige entre ofertas recomendadas o explora J1, J2, J3 y las principales ligas europeas para ${manager.name}.`
            )}
          </p>
        </div>

        {/* League Switcher Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-white/[0.08]">
          {[
            { id: 'offers', label: tx('推薦オファー', 'Recommended'), active: viewMode === 'offers', onClick: () => setViewMode('offers') },
            { id: 'j1-league', label: 'J1', active: viewMode === 'all' && selectedLeague === 'j1-league', onClick: () => handleOpenLeague('j1-league') },
            { id: 'j2-league', label: 'J2', active: viewMode === 'all' && selectedLeague === 'j2-league', onClick: () => handleOpenLeague('j2-league') },
            { id: 'j3-league', label: 'J3', active: viewMode === 'all' && selectedLeague === 'j3-league', onClick: () => handleOpenLeague('j3-league') },
            {
              id: 'europe',
              label: tx('欧州主要リーグ', 'European Leagues'),
              active: viewMode === 'all' && selectedLeague !== 'j1-league' && selectedLeague !== 'j2-league' && selectedLeague !== 'j3-league',
              onClick: () => handleOpenLeague('premier-league')
            }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={tab.onClick}
              className={`min-h-[40px] px-4 text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 -mb-[1px] ${
                tab.active
                  ? 'border-blue-500 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Sub-league pills & search when browsing All Clubs */}
        {viewMode === 'all' && (
          <div className="space-y-3">
            {selectedLeague !== 'j1-league' && selectedLeague !== 'j2-league' && selectedLeague !== 'j3-league' && (
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {LEAGUES.filter(l => !['j1-league', 'j2-league', 'j3-league'].includes(l.id)).map(lg => {
                  const active = selectedLeague === lg.id;
                  return (
                    <button
                      key={lg.id}
                      type="button"
                      onClick={() => handleOpenLeague(lg.id)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                        active
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-[#121926] border-white/[0.08] text-slate-400 hover:text-white'
                      }`}
                    >
                      {localizeComp(lg.name)}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={tx('クラブ名・略称・スタジアム名で検索', 'Search club, code, or stadium')}
                className="w-full min-h-[42px] bg-[#121926] border border-white/[0.1] rounded-lg pl-9 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        )}

        {/* Main 2-Column Picker + Selected Club Detail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Club Cards Column */}
          <div className="lg:col-span-5 space-y-2.5 max-h-[580px] overflow-y-auto pr-1">
            {(viewMode === 'offers' ? calibratedOffers : filteredClubs).length === 0 ? (
              <div className="rounded-xl bg-[#121926] border border-white/[0.08] p-8 text-center text-sm text-slate-400">
                {tx('該当するクラブがありません。', 'No matching clubs found.', 'No se encontraron clubes.')}
              </div>
            ) : (
              (viewMode === 'offers' ? calibratedOffers : filteredClubs).map(club => {
                const isDismissed = dismissedSet.has(club.id);
                const isSelected = club.id === selectedClub?.id;
                const sqCount = club.playerIds?.length || 0;
                const clubSquad = Object.values(allPlayersMap).filter(p => p.clubId === club.id).sort((a, b) => b.ovr - a.ovr);
                const avgStrength = clubSquad.length > 0
                  ? Math.round(clubSquad.slice(0, 11).reduce((s, p) => s + p.ovr, 0) / Math.min(11, clubSquad.length))
                  : null;

                return (
                  <button
                    key={club.id}
                    type="button"
                    disabled={isDismissed}
                    onClick={() => {
                      if (!isDismissed) setSelectedClubId(club.id);
                    }}
                    className={`w-full text-left p-4 rounded-xl border transition-colors flex items-center gap-3.5 ${
                      isDismissed
                        ? 'bg-[#0e1420] border-red-900/40 opacity-55 cursor-not-allowed'
                        : isSelected
                          ? 'bg-blue-600/15 border-blue-500 cursor-pointer'
                          : 'bg-[#121926] border-white/[0.08] hover:border-white/20 cursor-pointer'
                    }`}
                  >
                    <ClubEmblem
                      shortName={tr(club.shortName)}
                      primaryColor={club.primaryColor}
                      secondaryColor={club.secondaryColor}
                      size={44}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm sm:text-base font-bold text-white truncate">{tr(club.name)}</span>
                        {isDismissed ? (
                          <span className="flex items-center gap-1 text-[11px] font-semibold text-red-400 shrink-0">
                            <Lock className="w-3 h-3" />
                            <span>{tx('今季再就任不可', 'Blocked', 'Bloqueado')}</span>
                          </span>
                        ) : isSelected ? (
                          <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium shrink-0">{difficultyTag(club)}</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        {localizeComp(club.league)} · {tr(club.target)}
                      </div>
                      <div className="flex items-center gap-4 mt-1.5 text-xs font-mono tabular-nums">
                        <span className="text-slate-200 font-semibold">
                          €{((club.transferBudget ?? 0) / 1_000_000).toFixed(1)}M
                        </span>
                        {avgStrength !== null && (
                          <span className="text-slate-400">
                            {tx('戦力', 'OVR', 'MED')} <strong className="text-white">{avgStrength}</strong>
                          </span>
                        )}
                        <span className="text-slate-500">{sqCount}{tx('名', '', '')}</span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Selected Club Detail Panel */}
          {selectedClub && (
            <div className="lg:col-span-7 rounded-2xl bg-[#121926] border border-white/[0.08] overflow-hidden">
              {/* Club Header */}
              <div className="p-5 sm:p-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <ClubEmblem
                    shortName={tr(selectedClub.shortName)}
                    primaryColor={selectedClub.primaryColor}
                    secondaryColor={selectedClub.secondaryColor}
                    size={56}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-blue-400">
                      {localizeComp(selectedClub.league)} · {localizeNat(selectedClub.country)}
                    </div>
                    <h2 className="text-2xl font-black text-white tracking-tight truncate">
                      {tr(selectedClub.name)}
                    </h2>
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5 truncate">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {selectedClub.stadiumName || tr(selectedClub.name)} ({(selectedClub.stadiumCapacity ?? 30000).toLocaleString()})
                      </span>
                    </div>
                  </div>
                </div>

                {clubAvgOvr !== null && (
                  <div className="shrink-0 text-left sm:text-right">
                    <div className="text-[11px] font-semibold text-slate-400">{tx('主力平均OVR', 'Starting XI OVR', 'MED Titulares')}</div>
                    <div className="text-4xl font-black text-white font-num leading-none mt-0.5">{clubAvgOvr}</div>
                  </div>
                )}
              </div>

              {/* Key Numbers Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08] bg-[#0e1420] border-b border-white/[0.08]">
                <div className="p-4">
                  <div className="text-[11px] text-slate-400">{tx('補強予算', 'Transfer Budget', 'Presupuesto')}</div>
                  <div className="text-xl font-bold text-white font-num mt-0.5">
                    €{((selectedClub.transferBudget ?? 0) / 1_000_000).toFixed(1)}M
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] text-slate-400">{tx('週給予算', 'Wage Budget', 'Límite Salarial')}</div>
                  <div className="text-xl font-bold text-white font-num mt-0.5">
                    €{((selectedClub.wageBudget ?? 0) / 1000).toFixed(0)}K
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] text-slate-400">{tx('基本布陣', 'Formation', 'Formación')}</div>
                  <div className="text-xl font-bold text-white font-mono mt-0.5">
                    {selectedClub.currentFormation}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] text-slate-400">{tx('クラブ評価', 'Reputation', 'Reputación')}</div>
                  <div className="text-xl font-bold text-white font-num mt-0.5">
                    {selectedClub.reputation}
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                {/* Target & Roadmap */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-white/[0.08]">
                  <div>
                    <div className="text-xs text-slate-400 mb-1">{tx('今季リーグ目標', 'League Objective', 'Objetivo de Liga')}</div>
                    <div className="text-base font-bold text-white">{tr(selectedClub.target)}</div>
                    <div className="text-xs text-slate-400 mt-1">{tr(selectedClub.fanExpectation)}</div>
                  </div>
                  {roadmapPreview && (
                    <div>
                      <div className="text-xs text-slate-400 mb-1">{tx('中長期ビジョン', 'Club Roadmap', 'Hoja de Ruta')}</div>
                      <div className="text-xs text-slate-200 leading-relaxed">{tr(roadmapPreview.shortTermObjective)}</div>
                      <div className="text-[11px] text-slate-400 mt-1">{tr(roadmapPreview.boardPatienceLevel)}</div>
                    </div>
                  )}
                </div>

                {/* Squad Preview */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">
                      {tx(`所属登録選手 (${clubPlayers.length}名)`, `Registered Squad (${clubPlayers.length})`, `Plantilla Registrada (${clubPlayers.length})`)}
                    </span>
                    <span className="text-slate-400">{tx('上位順表示', 'Sorted by OVR', 'Orden por MED')}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                    {clubPlayers.slice(0, 18).map((p, idx) => (
                      <div
                        key={p.id || idx}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0e1420] border border-white/[0.06] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5 font-mono text-slate-500 text-right shrink-0">{p.shirtNumber || idx + 1}</span>
                          <span className="w-8 font-mono font-bold text-blue-400 text-[11px] shrink-0">{p.position}</span>
                          <span className="text-slate-100 font-semibold truncate">{localizePlayer(p.name)}</span>
                        </div>
                        <span className="font-mono font-bold text-white shrink-0 ml-2 tabular-nums">{p.ovr}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      {selectedClub && (
        <div className="fixed bottom-0 left-0 right-0 z-30 bg-[#0b0f17]/95 backdrop-blur-md border-t border-white/[0.08] px-4 py-3">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <ClubEmblem
                shortName={tr(selectedClub.shortName)}
                primaryColor={selectedClub.primaryColor}
                secondaryColor={selectedClub.secondaryColor}
                size={36}
              />
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">{tr(selectedClub.name)}</div>
                <div className="text-xs text-slate-400 font-mono truncate tabular-nums">
                  {localizeComp(selectedClub.league)} · €{((selectedClub.transferBudget ?? 0) / 1_000_000).toFixed(1)}M
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={isSelectedDismissed}
              onClick={() => onSelectClub(selectedClub.id)}
              className="min-h-[46px] px-6 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 active:scale-[0.99] text-white font-extrabold text-sm flex items-center gap-2 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>{tx('このクラブで始める', 'Proceed with Club', 'Empezar con este Club')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
