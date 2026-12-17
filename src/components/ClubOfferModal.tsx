import React, { useState, useMemo } from 'react';
import { Club, ManagerProfile, LeagueKey, Player } from '../types/game';
import { generateClubVisionRoadmap } from '../engine/clubVisionEngine';
import { getAllCalibratedSelectableClubs, getClubWithCalibratedBudget } from '../engine/clubBudgetEngine';
import { 
  Trophy, 
  DollarSign, 
  Target, 
  Users, 
  ShieldCheck, 
  ArrowRight, 
  Sparkles, 
  Search, 
  Check, 
  Building2,
  ChevronRight,
  Globe2,
  UserCheck
} from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { matchesClubSearch } from '../utils/entitySearch';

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

const LEAGUES: { id: LeagueKey; name: string; flag: string; count: number }[] = [
  { id: 'j1-league', name: 'J1百年構想リーグ', flag: '🇯🇵', count: 20 },
  { id: 'j2-league', name: 'J2リーグ', flag: '🇯🇵', count: 20 },
  { id: 'j3-league', name: 'J3リーグ', flag: '🇯🇵', count: 20 },
  { id: 'premier-league', name: 'プレミアリーグ', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', count: 20 },
  { id: 'championship', name: 'EFLチャンピオンシップ', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', count: 24 },
  { id: 'laliga', name: 'ラ・リーガ', flag: '🇪🇸', count: 20 },
  { id: 'segunda-division', name: 'セグンダ・ディビシオン', flag: '🇪🇸', count: 22 },
  { id: 'bundesliga', name: 'ブンデスリーガ', flag: '🇩🇪', count: 18 },
  { id: '2-bundesliga', name: '2.ブンデスリーガ', flag: '🇩🇪', count: 18 },
  { id: 'serie-a', name: 'セリエA', flag: '🇮🇹', count: 20 },
  { id: 'serie-b', name: 'セリエB', flag: '🇮🇹', count: 20 },
  { id: 'ligue-1', name: 'リーグ・アン', flag: '🇫🇷', count: 18 },
  { id: 'ligue-2', name: 'リーグ・ドゥ', flag: '🇫🇷', count: 18 },
  { id: 'super-lig', name: 'スュペル・リグ', flag: '🇹🇷', count: 19 },
  { id: 'primeira-liga', name: 'プリメイラ・リーガ', flag: '🇵🇹', count: 18 },
  { id: 'eredivisie', name: 'エールディヴィジ', flag: '🇳🇱', count: 18 },
  { id: 'pro-league', name: 'ベルギー・プロ・リーグ', flag: '🇧🇪', count: 16 }
];

export const ClubOfferModal: React.FC<Props> = ({ manager, offers, clubs, players, dismissedClubIds, onSelectClub, onBackToManagerCreation }) => {
  const { tx, tr, localizeComp, localizeNat } = useI18n();
  const dismissedSet = useMemo(() => new Set(dismissedClubIds || []), [dismissedClubIds]);

  const allSelectableClubs = useMemo(() => {
    const base = clubs && Object.keys(clubs).length > 50
      ? CALIBRATED_SELECTABLE_CLUBS.map(c => clubs[c.id] || c).filter(
          c => c && c.id !== 'free_agent' && !c.isTournamentOnly && (c.league as string) !== 'uefa-tournament'
        )
      : CALIBRATED_SELECTABLE_CLUBS;
    return base;
  }, [clubs]);

  const calibratedOffers = useMemo(() => {
    return offers
      .filter(o => o && o.id !== 'free_agent' && !o.isTournamentOnly && (o.league as string) !== 'uefa-tournament' && !dismissedSet.has(o.id))
      .map(o => clubs?.[o.id] || getClubWithCalibratedBudget(o));
  }, [offers, clubs, dismissedSet]);

  // Safe players registry
  const allPlayersMap = useMemo(() => {
    return players || {};
  }, [players]);

  // Default to first non-dismissed offer or J1 club
  const initialDefaultId = (manager.nationality === '日本'
    ? (calibratedOffers.find(c => c.league === 'j1-league')?.id || allSelectableClubs.find(c => c.league === 'j1-league' && !dismissedSet.has(c.id))?.id || calibratedOffers[0]?.id || 'vissel-kobe')
    : (calibratedOffers[0]?.id || allSelectableClubs.find(c => !dismissedSet.has(c.id))?.id || 'arsenal'));

  const [selectedClubId, setSelectedClubId] = useState<string>(initialDefaultId);
  const [viewMode, setViewMode] = useState<'offers' | 'all'>('offers');
  const [selectedLeague, setSelectedLeague] = useState<LeagueKey | 'all'>('j1-league');
  const [searchQuery, setSearchQuery] = useState('');

  // Find currently selected club from all selectable clubs (including J1, J2, and European clubs)
  const selectedClub = allSelectableClubs.find(c => c.id === selectedClubId) || 
                       calibratedOffers.find(c => c.id === selectedClubId) || 
                       calibratedOffers[0] || 
                       allSelectableClubs.find(c => !dismissedSet.has(c.id)) ||
                       allSelectableClubs[0];

  // Players belonging to currently selected club
  const clubPlayers = useMemo(() => {
    if (!selectedClub) return [];
    const list = Object.values(allPlayersMap).filter(p => p.clubId === selectedClub.id);
    return list.sort((a, b) => b.ovr - a.ovr);
  }, [allPlayersMap, selectedClub?.id]);

  // Roadmap & Club Vision Preview for selected club
  const roadmapPreview = useMemo(() => {
    if (!selectedClub) return null;
    return generateClubVisionRoadmap(selectedClub);
  }, [selectedClub]);

  // Filtered clubs for "All Clubs" browse mode
  const filteredClubs = allSelectableClubs.filter(c => {
    const matchLeague = selectedLeague === 'all' || c.league === selectedLeague;
    const matchSearch = !searchQuery.trim() || matchesClubSearch(searchQuery, c);
    return matchLeague && matchSearch;
  });

  const handleSelectLeagueTab = (lgId: LeagueKey | 'all') => {
    setSelectedLeague(lgId);
    const firstOfLeague = allSelectableClubs.find(c => c.league === lgId && !dismissedSet.has(c.id)) || allSelectableClubs.find(c => c.league === lgId);
    if (firstOfLeague) {
      setSelectedClubId(firstOfLeague.id);
    }
  };

  const handleOpenJ1Mode = () => {
    setViewMode('all');
    setSelectedLeague('j1-league');
    const firstJ1 = allSelectableClubs.find(c => c.league === 'j1-league' && !dismissedSet.has(c.id)) || allSelectableClubs.find(c => c.league === 'j1-league');
    if (firstJ1) {
      setSelectedClubId(firstJ1.id);
    }
  };

  const handleOpenJ2Mode = () => {
    setViewMode('all');
    setSelectedLeague('j2-league');
    const firstJ2 = allSelectableClubs.find(c => c.league === 'j2-league' && !dismissedSet.has(c.id)) || allSelectableClubs.find(c => c.league === 'j2-league');
    if (firstJ2) {
      setSelectedClubId(firstJ2.id);
    }
  };

  const handleOpenJ3Mode = () => {
    setViewMode('all');
    setSelectedLeague('j3-league');
    const firstJ3 = allSelectableClubs.find(c => c.league === 'j3-league' && !dismissedSet.has(c.id)) || allSelectableClubs.find(c => c.league === 'j3-league');
    if (firstJ3) {
      setSelectedClubId(firstJ3.id);
    }
  };

  const isCurrentJ1 = selectedClub?.league === 'j1-league';
  const isCurrentJ2 = selectedClub?.league === 'j2-league';
  const isCurrentJ3 = selectedClub?.league === 'j3-league';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950 text-slate-100 flex flex-col">
      {/* Scrollable Container with Bottom Padding for Sticky Bar */}
      <div className="flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-6 pt-5 pb-44">
        
        {/* Top Header */}
        <div className="text-center mb-5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{tx('2026/27 欧州5大リーグ ＋ 明治安田J1・J2・J3（全60クラブ実名選手完全登録）', '2026/27 Top European Leagues + J1, J2 & J3 (Full Authentic Rosters)', '2026/27 Grandes Ligas Europeas + J1, J2 y J3 (Plantillas Reales)')}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-display">
            {tx('監督就任クラブの決定', 'Select Your Club', 'Elige tu Club')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl mx-auto">
            {tx(
              `${manager.name}監督（${manager.style} / ${manager.specialty}）の招聘を希望するクラブ一覧です。推薦オファーに加え、`,
              `Clubs interested in appointing ${manager.name} (${tr(manager.style)} / ${tr(manager.specialty)}). Choose from recommended offers or browse `,
              `Clubes interesados en contratar a ${manager.name} (${tr(manager.style)} / ${tr(manager.specialty)}). Elige entre ofertas recomendadas o explora `
            )}
            <span className="text-amber-400 font-bold">{tx('26/27 J1百年構想リーグ（全20クラブ）', '26/27 J1 League (20 Clubs)', 'Liga J1 26/27 (20 Clubes)')}</span>、
            <span className="text-cyan-400 font-bold">{tx('J2（全20クラブ）', 'J2 (20 Clubs)', 'J2 (20 Clubes)')}</span>、
            <span className="text-emerald-400 font-bold">{tx('J3（全20クラブ）', 'J3 (20 Clubs)', 'J3 (20 Clubes)')}</span>
            {tx('および欧州主要リーグから全選手登録済みの状態で自由に就任先を選択できます。', ' and top European divisions with full rosters.', ' y las principales ligas europeas con plantillas completas.')}
          </p>
        </div>

        {/* View Mode Switcher */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
          <button
            type="button"
            onClick={() => setViewMode('offers')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              viewMode === 'offers'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-850'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>★ {tx('推薦オファー（5クラブ）', 'Recommended Offers (5)', 'Ofertas Recomendadas (5)')}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenJ1Mode}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              viewMode === 'all' && selectedLeague === 'j1-league'
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-lg shadow-amber-400/25 ring-2 ring-amber-300'
                : 'bg-slate-900 border border-amber-500/40 text-amber-300 hover:bg-amber-950/30 hover:border-amber-400'
            }`}
          >
            <span className="text-base">🇯🇵</span>
            <span>{tx('J1百年構想 (20クラブ)', 'J1 League (20 Clubs)', 'J1 League (20 Clubes)')}</span>
            <span className="px-1.5 py-0.2 rounded bg-amber-950/40 text-[10px] text-amber-900 font-black border border-amber-500/40">
              26/27
            </span>
          </button>

          <button
            type="button"
            onClick={handleOpenJ2Mode}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              viewMode === 'all' && selectedLeague === 'j2-league'
                ? 'bg-gradient-to-r from-cyan-400 to-cyan-500 text-slate-950 shadow-lg shadow-cyan-400/25 ring-2 ring-cyan-300'
                : 'bg-slate-900 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-950/30 hover:border-cyan-400'
            }`}
          >
            <span className="text-base">🇯🇵</span>
            <span>{tx('J2 (20クラブ)', 'J2 (20 Clubs)', 'J2 (20 Clubes)')}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenJ3Mode}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              viewMode === 'all' && selectedLeague === 'j3-league'
                ? 'bg-gradient-to-r from-emerald-400 to-emerald-500 text-slate-950 shadow-lg shadow-emerald-400/25 ring-2 ring-emerald-300'
                : 'bg-slate-900 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/30 hover:border-emerald-400'
            }`}
          >
            <span className="text-base">🇯🇵</span>
            <span>{tx('J3 (20クラブ)', 'J3 (20 Clubs)', 'J3 (20 Clubes)')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode('all');
              if (selectedLeague === 'j1-league' || selectedLeague === 'j2-league' || selectedLeague === 'j3-league') {
                setSelectedLeague('premier-league');
                const firstPL = allSelectableClubs.find(c => c.league === 'premier-league');
                if (firstPL) setSelectedClubId(firstPL.id);
              }
            }}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              viewMode === 'all' && selectedLeague !== 'j1-league' && selectedLeague !== 'j2-league' && selectedLeague !== 'j3-league'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-850'
            }`}
          >
            <Globe2 className="w-4 h-4" />
            <span>{tx('欧州・他リーグから選択', 'European & Other Leagues', 'Ligas Europeas y Otras')}</span>
          </button>

          {onBackToManagerCreation && (
            <button
              type="button"
              onClick={onBackToManagerCreation}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900/80 border border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700 transition-all cursor-pointer whitespace-nowrap"
            >
              {tx('← 監督設定に戻る', '← Back to Manager Setup', '← Volver a Perfil')}
            </button>
          )}
        </div>

        {/* MODE 1: 5 OFFICIAL OFFERS */}
        {viewMode === 'offers' && (
          <div className="space-y-3 mb-6">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-slate-400">{tx('推薦オファー（代理人が選定した5クラブ）', 'Recommended Offers (5 Selected Clubs)', 'Ofertas Recomendadas (5 Clubes)')}</span>
              <button 
                type="button"
                onClick={handleOpenJ1Mode}
                className="text-xs text-amber-400 hover:underline flex items-center gap-1 font-semibold cursor-pointer whitespace-nowrap"
              >
                <span>{tx('J1クラブを探す', 'Browse J1 Clubs', 'Ver Clubes J1')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {calibratedOffers.map(club => {
                const isSelected = club.id === selectedClubId;
                const isJ1 = club.league === 'j1-league';
                const tagLabel = 
                  club.tier === 'Elite' ? tx('強豪タイトル', 'Title Contender', 'Aspirante al Título') :
                  club.tier === 'Upper' ? tx('上位争い', 'Top Half / Europe', 'Zona Alta / Europa') :
                  club.tier === 'Mid' ? tx('中堅プロジェクト', 'Mid-Table Project', 'Proyecto Media Tabla') :
                  tx('残留＆再建', 'Survival & Rebuild', 'Permanencia y Proyecto');

                return (
                  <div
                    key={club.id}
                    onClick={() => setSelectedClubId(club.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative flex flex-col justify-between ${
                      isSelected
                        ? isJ1
                          ? 'bg-slate-850 border-amber-400 ring-2 ring-amber-400/40 shadow-xl shadow-amber-500/10'
                          : 'bg-slate-850 border-emerald-500 ring-2 ring-emerald-500/40 shadow-xl shadow-emerald-500/10'
                        : 'bg-slate-900/90 border-slate-800 hover:border-slate-700 hover:bg-slate-850'
                    }`}
                  >
                    {isSelected && (
                      <div className={`absolute top-2.5 right-2.5 w-5 h-5 rounded-full flex items-center justify-center ${
                        isJ1 ? 'bg-amber-400 text-slate-950' : 'bg-emerald-500 text-slate-950'
                      }`}>
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </div>
                    )}

                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <div 
                          className="w-4 h-4 rounded-full border border-white/20 shrink-0" 
                          style={{ backgroundColor: club.primaryColor }}
                        />
                        <span className={`text-[10px] font-bold truncate uppercase font-mono px-1.5 py-0.5 rounded ${
                          isJ1 ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-400'
                        }`}>
                          {isJ1 ? '🇯🇵 J1 LEAGUE' : localizeComp(club.league)}
                        </span>
                      </div>

                      <div className="text-sm font-bold text-white truncate pr-4">
                        {club.name}
                      </div>

                      <div className="text-[11px] text-emerald-400 font-semibold mt-1 font-mono">
                        {tx('補強予算', 'Budget', 'Presup.')} €{(club.transferBudget / 1000000).toFixed(1)}M
                      </div>

                      <div className="text-[10px] text-slate-400 mt-1 truncate">
                        {tx('本拠地:', 'Stadium:', 'Estadio:')} {club.stadiumName}
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between gap-1">
                      <span className="text-[10px] text-slate-400 truncate">{tagLabel}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectClub(club.id);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0 ${
                          isSelected
                            ? isJ1 ? 'bg-amber-400 text-slate-950 hover:bg-amber-300' : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                        }`}
                      >
                        <span>{tx('就任する', 'Join', 'Asumir')}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* MODE 2: BROWSE ALL 116 CLUBS BY LEAGUE */}
        {viewMode === 'all' && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-4 sm:p-5 mb-6 space-y-4">
            
            {/* League Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
              {LEAGUES.map(lg => {
                const isActive = selectedLeague === lg.id;
                const isJ1 = lg.id === 'j1-league';
                const isJ2 = lg.id === 'j2-league';
                const isJ3 = lg.id === 'j3-league';
                return (
                  <button
                    key={lg.id}
                    type="button"
                    onClick={() => handleSelectLeagueTab(lg.id)}
                    className={`min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                      isActive
                        ? isJ1
                          ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/25 font-black'
                          : isJ2
                            ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/25 font-black'
                            : isJ3
                              ? 'bg-emerald-400 text-slate-950 shadow-md shadow-emerald-400/25 font-black'
                              : 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                        : isJ1
                          ? 'bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20'
                          : isJ2
                            ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/20'
                            : isJ3
                              ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20'
                              : 'bg-slate-800/80 text-slate-400 hover:text-white border border-slate-700/60'
                    }`}
                  >
                    <span>{lg.flag}</span>
                    <span>{localizeComp(lg.name)}</span>
                    <span className="text-[10px] opacity-75">({lg.count})</span>
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={tx(
                  'クラブ名・略称・スタジアム名で検索 (例: 神戸, 町田, 群馬, 福島, アーセナル)...',
                  'Search by club name, short code, or stadium...',
                  'Buscar por club, abreviatura o estadio...'
                )}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            {/* Club Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-72 overflow-y-auto p-1 scrollbar-thin">
              {filteredClubs.length === 0 ? (
                <div className="col-span-full py-8 text-center text-xs text-slate-500">
                  {tx('該当するクラブが見つかりませんでした。検索条件を変更してください。', 'No matching clubs found. Please refine your search.', 'No se encontraron clubes. Cambia los criterios de búsqueda.')}
                </div>
              ) : (
                filteredClubs.map(c => {
                  const isDismissed = dismissedSet.has(c.id);
                  const isSelected = c.id === selectedClubId;
                  const isJ1 = c.league === 'j1-league';
                  const isJ2 = c.league === 'j2-league';
                  const isJ3 = c.league === 'j3-league';
                  return (
                    <div
                      key={c.id}
                      onClick={() => {
                        if (!isDismissed) setSelectedClubId(c.id);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                        isDismissed
                          ? 'bg-slate-950/40 border-rose-900/50 opacity-55 cursor-not-allowed'
                          : isSelected
                            ? isJ1
                              ? 'bg-slate-850 border-amber-400 ring-2 ring-amber-400/30 cursor-pointer'
                              : isJ2
                                ? 'bg-slate-850 border-cyan-400 ring-2 ring-cyan-400/30 cursor-pointer'
                                : isJ3
                                  ? 'bg-slate-850 border-emerald-400 ring-2 ring-emerald-400/30 cursor-pointer'
                                  : 'bg-slate-850 border-emerald-500 ring-2 ring-emerald-500/25 cursor-pointer'
                            : 'bg-slate-950/70 border-slate-800 hover:border-slate-700 hover:bg-slate-900 cursor-pointer'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5 mb-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <div 
                              className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0" 
                              style={{ backgroundColor: c.primaryColor }}
                            />
                            <span className="text-[10px] text-slate-400 font-mono font-bold truncate">{c.shortName}</span>
                          </div>
                          {isDismissed ? (
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-bold shrink-0">
                              {tx('解任済', 'Dismissed', 'Cesado')}
                            </span>
                          ) : isSelected && (
                            <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                              isJ1 ? 'bg-amber-400 text-slate-950' : isJ2 ? 'bg-cyan-400 text-slate-950' : isJ3 ? 'bg-emerald-400 text-slate-950' : 'bg-emerald-500 text-slate-950'
                            }`}>
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          )}
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-white truncate">{c.name}</div>
                        <div className="flex items-center justify-between text-[10px] mt-1 font-mono">
                          <span className="text-emerald-400">€{(c.transferBudget / 1000000).toFixed(1)}M</span>
                          <span className="text-amber-300/90 text-[9px] font-sans">{tx(`選手 ${c.playerIds?.length || 25}名登録済`, `${c.playerIds?.length || 25} Players`, `${c.playerIds?.length || 25} Jug.`)}</span>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-1">
                        <span className="text-[9px] text-slate-400 truncate">
                          {isDismissed ? tx('同季再就任不可', 'Blocked this season', 'Bloqueado') : (isJ1 ? tx('J1百年構想', 'J1 League', 'J1') : isJ2 ? 'J2' : isJ3 ? 'J3' : c.tier)}
                        </span>
                        <button
                          type="button"
                          disabled={isDismissed}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isDismissed) onSelectClub(c.id);
                          }}
                          className={`px-2 py-0.5 rounded text-[9px] font-bold transition-all whitespace-nowrap shrink-0 ${
                            isDismissed
                              ? 'bg-slate-900 text-slate-600 cursor-not-allowed'
                              : isSelected
                                ? isJ1 ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer' : isJ2 ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300 cursor-pointer' : isJ3 ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300 cursor-pointer' : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer'
                          }`}
                        >
                          {isDismissed ? tx('就任不可', 'Locked', 'Bloqueado') : tx('就任する →', 'Join →', 'Unirse →')}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Selected Club Details Card */}
        {selectedClub && (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xl space-y-6">
            
            {/* Header / Identity */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
              <div className="flex items-center gap-4">
                <div 
                  className="w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl text-white shadow-lg border border-white/20 shrink-0"
                  style={{ backgroundColor: selectedClub.primaryColor }}
                >
                  {selectedClub.shortName}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl sm:text-2xl font-bold text-white font-display">
                      {selectedClub.name}
                    </h2>
                    <span className="px-2 py-0.5 rounded-md bg-slate-800 text-[11px] text-slate-300 font-medium">
                      {localizeNat(selectedClub.country)}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase font-mono border ${
                      isCurrentJ1 
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' 
                        : isCurrentJ2
                          ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
                          : isCurrentJ3
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    }`}>
                      {isCurrentJ1 ? '🇯🇵 J1 LEAGUE' : isCurrentJ2 ? '🇯🇵 J2 LEAGUE' : isCurrentJ3 ? '🇯🇵 J3 LEAGUE' : localizeComp(selectedClub.league)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {tx(
                        `本拠地: ${selectedClub.stadiumName || selectedClub.name}（収容 ${(selectedClub.stadiumCapacity ?? 30000).toLocaleString()}人）`,
                        `Stadium: ${selectedClub.stadiumName || selectedClub.name} (Capacity ${(selectedClub.stadiumCapacity ?? 30000).toLocaleString()})`,
                        `Estadio: ${selectedClub.stadiumName || selectedClub.name} (Capacidad ${(selectedClub.stadiumCapacity ?? 30000).toLocaleString()})`
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Salary & Contract Offer */}
              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 bg-slate-950/60 p-3 sm:p-0 rounded-xl sm:bg-transparent">
                <div className="text-left sm:text-right">
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider">{tx('提示契約期間', 'Contract Offer', 'Duración Oferta')}</div>
                  <div className="text-xs sm:text-sm font-semibold text-white">{tx('3年契約 (2029年6月まで)', '3-Year Contract (Until Jun 2029)', 'Contrato de 3 años (Hasta Jun 2029)')}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider">{tx('監督年俸オファー', 'Annual Salary', 'Salario Anual')}</div>
                  <div className="text-sm sm:text-base font-bold text-emerald-400 font-mono">
                    €{(selectedClub.tier === 'Elite' ? 3800000 : selectedClub.tier === 'Upper' ? 2200000 : selectedClub.tier === 'Mid' ? 1200000 : 650000).toLocaleString()} {tx('/年', '/yr', '/año')}
                  </div>
                </div>
              </div>
            </div>

            {/* Core Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{tx('移籍補強予算', 'Transfer Budget', 'Presupuesto Fichajes')}</span>
                </div>
                <div className="text-lg sm:text-xl font-bold text-white font-mono">
                  €{(selectedClub.transferBudget / 1000000).toFixed(1)}M
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {tx('週給予算:', 'Wage Budget:', 'Presup. Salarial:')} €{(selectedClub.wageBudget / 1000).toFixed(0)}k{tx('/週', '/wk', '/sem')}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                  <Target className="w-3.5 h-3.5 text-blue-400" />
                  <span>{tx('クラブ目標', 'Club Target', 'Objetivo del Club')}</span>
                </div>
                <div className="text-sm sm:text-base font-bold text-white truncate">
                  {tr(selectedClub.target)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {tx(`格付け: ${selectedClub.tier} ランク`, `Club Tier: ${selectedClub.tier}`, `Nivel: ${selectedClub.tier}`)}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  <span>{tx('サポーターの期待', 'Fan Expectation', 'Expectativa Afición')}</span>
                </div>
                <div className="text-sm sm:text-base font-bold text-amber-300 truncate">
                  {tr(selectedClub.fanExpectation)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {tx('サポーター基盤: 非常に熱狂的', 'Fanbase: Very Passionate', 'Afición: Muy Apasionada')}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
                <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                  <span>{tx('基本戦術システム', 'Base Formation', 'Formación Base')}</span>
                </div>
                <div className="text-sm sm:text-base font-bold text-purple-300 font-mono">
                  {selectedClub.currentFormation}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {tx('クラブ名声度:', 'Reputation:', 'Reputación:')} {selectedClub.reputation} / 100
                </div>
              </div>
            </div>

            {/* Board Project Message */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800">
              <div className="text-xs font-bold text-slate-300 mb-1">{tx('フロント・取締役会からのメッセージ', 'Message from the Board', 'Mensaje de la Directiva')}</div>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                {tx(
                  `「${manager.name}監督、貴殿の【${manager.style}】の指導方針と【${manager.specialty}】の実績に深く敬意を表します。当クラブが今季掲げる【${selectedClub.target}】を成し遂げるため、チーム編成の全権を委託し、戦力補強とアカデミー改革の全面バックアップをお約束いたします。」`,
                  `"Manager ${manager.name}, we deeply respect your ${tr(manager.style)} philosophy and track record in ${tr(manager.specialty)}. To achieve our seasonal target of '${tr(selectedClub.target)}', we entrust you with full squad authority and pledge complete backing for transfers and academy development."`,
                  `"Entrenador ${manager.name}, respetamos profundamente su filosofía de ${tr(manager.style)} y su trayectoria en ${tr(manager.specialty)}. Para lograr nuestro objetivo de '${tr(selectedClub.target)}', le confiamos pleno control de la plantilla y respaldo total en fichajes y cantera."`
                )}
              </p>
            </div>

            {/* Club Vision & Multi-Year Roadmap (クラブの未来予想図) */}
            {roadmapPreview && (
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span className="text-xs sm:text-sm font-bold text-white">
                      {tx('クラブの未来予想図 (Club Vision & Roadmap)', 'Club Vision & Multi-Year Roadmap', 'Visión del Club y Hoja de Ruta')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30">
                      {tx('理事会方針:', 'Board Stance:', 'Postura Directiva:')} {tr(roadmapPreview.boardPatienceLevel)}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300">
                      {roadmapPreview.division === 2
                        ? tx('2部リーグ (昇格挑戦)', '2nd Division (Promotion Push)', '2.ª División (Ascenso)')
                        : tx('1部トップリーグ', 'Top Flight Division', '1.ª División')}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {tr(roadmapPreview.overviewPhilosophy)}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-[10px] text-emerald-400 font-bold block mb-1">{tx('【1年目・短期目標】', '[Year 1 · Short-Term]', '[Año 1 · Corto Plazo]')}</span>
                    <span className="text-xs text-slate-200 leading-snug block">{tr(roadmapPreview.shortTermObjective)}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-[10px] text-blue-400 font-bold block mb-1">{tx('【2年目・中期目標】', '[Year 2 · Mid-Term]', '[Año 2 · Mediano Plazo]')}</span>
                    <span className="text-xs text-slate-200 leading-snug block">{tr(roadmapPreview.midTermObjective)}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-[10px] text-amber-400 font-bold block mb-1">{tx('【3〜5年後・長期ビジョン】', '[Years 3–5 · Long-Term]', '[Años 3–5 · Largo Plazo]')}</span>
                    <span className="text-xs text-slate-200 leading-snug block">{tr(roadmapPreview.longTermObjective)}</span>
                  </div>
                </div>

                <div className="pt-1 text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{tx('補強方針:', 'Transfer Policy:', 'Política de Fichajes:')} {tr(roadmapPreview.transferPolicy)}</span>
                </div>
              </div>
            )}

            {/* Squad Roster Preview (2026/27 Centenary & European Complete Authentic Squad) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs sm:text-sm font-bold text-white">
                    {tx(
                      `${selectedClub.name} 所属登録選手（2026/27最新登録メンバー 全${clubPlayers.length}名）`,
                      `${selectedClub.name} Registered Squad (${clubPlayers.length} Players)`,
                      `Plantilla de ${selectedClub.name} (${clubPlayers.length} Jugadores)`
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-slate-400">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 font-semibold border border-emerald-500/20">
                    {tx('実在選手・背番号・ポジション完全登録済', 'Authentic Squad, Numbers & Positions', 'Jugadores, Dorsales y Posiciones Reales')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1 scrollbar-thin">
                {clubPlayers.map((p, idx) => {
                  const posBg = 
                    p.position === 'GK' ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' :
                    ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position) ? 'bg-blue-500/20 text-blue-300 border-blue-500/30' :
                    ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(p.position) ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' :
                    'bg-rose-500/20 text-rose-300 border-rose-500/30';

                  return (
                    <div 
                      key={p.id || idx}
                      className="flex items-center justify-between p-2 rounded-xl bg-slate-900 border border-slate-800/80 hover:border-slate-700 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 text-center text-[10px] font-mono text-slate-400 font-bold shrink-0">
                          #{p.shirtNumber || (idx + 1)}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${posBg}`}>
                          {p.position}
                        </span>
                        <div className="truncate min-w-0">
                          <span className="text-white font-medium truncate block">{p.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {localizeNat(p.nationality)} · {tx(`${p.age}歳`, `Age ${p.age}`, `${p.age} años`)}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold font-mono ${
                          p.ovr >= 80 ? 'bg-amber-500/20 text-amber-300' :
                          p.ovr >= 74 ? 'bg-emerald-500/20 text-emerald-300' :
                          'bg-slate-800 text-slate-300'
                        }`}>
                          {p.ovr}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        )}

      </div>

      {/* Fixed Sticky Action Bar at Bottom */}
      {selectedClub && (
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-slate-900/95 border-t border-slate-800 backdrop-blur-md px-4 py-3 sm:py-4 shadow-2xl">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          
          <div className="flex items-center gap-3 w-full sm:w-auto min-w-0">
            <div 
              className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm text-white shrink-0 border border-white/20"
              style={{ backgroundColor: selectedClub.primaryColor || '#334155' }}
            >
              {selectedClub.shortName || 'CLB'}
            </div>
            <div className="truncate">
              <div className="text-xs text-slate-400 truncate">
                {tx('選択中:', 'Selected:', 'Seleccionado:')} <span className="text-white font-bold">{selectedClub.name}</span> ({isCurrentJ1 ? `🇯🇵 ${localizeComp('J1百年構想リーグ')}` : isCurrentJ2 ? `🇯🇵 ${localizeComp('J2リーグ')}` : isCurrentJ3 ? `🇯🇵 ${localizeComp('J3リーグ')}` : localizeComp(selectedClub.league || '')}) · <span className="text-emerald-400 font-semibold">{tx(`${clubPlayers.length}名登録済`, `${clubPlayers.length} Players`, `${clubPlayers.length} Jugadores`)}</span>
              </div>
              <div className="text-[11px] text-emerald-400 font-mono">
                {tx('補強予算', 'Budget', 'Presupuesto')} €{((selectedClub.transferBudget ?? 0) / 1000000).toFixed(1)}M · {tx('提示年俸', 'Salary', 'Salario')} €{(selectedClub.tier === 'Elite' ? 3800000 : selectedClub.tier === 'Upper' ? 2200000 : selectedClub.tier === 'Mid' ? 1200000 : 650000).toLocaleString()}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectClub(selectedClub.id)}
            className={`w-full sm:w-auto px-8 py-3.5 rounded-2xl font-extrabold text-sm sm:text-base transition-all shadow-xl flex items-center justify-center gap-2 cursor-pointer shrink-0 active:scale-[0.98] whitespace-nowrap ${
              isCurrentJ1 
                ? 'bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 shadow-amber-500/25 ring-2 ring-amber-300'
                : isCurrentJ2
                  ? 'bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 text-slate-950 shadow-cyan-500/25 ring-2 ring-cyan-300'
                  : isCurrentJ3
                    ? 'bg-gradient-to-r from-emerald-400 to-emerald-500 hover:from-emerald-300 hover:to-emerald-400 text-slate-950 shadow-emerald-500/25 ring-2 ring-emerald-300'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/25'
            }`}
          >
            <span>{tx(`${selectedClub.name} の監督就任契約にサインする`, `Sign Contract with ${selectedClub.name}`, `Firmar Contrato con ${selectedClub.name}`)}</span>
            <ArrowRight className="w-5 h-5 stroke-[2.5]" />
          </button>

        </div>
      </div>
      )}

    </div>
  );
};
