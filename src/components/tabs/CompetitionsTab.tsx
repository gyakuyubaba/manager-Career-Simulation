import React, { useState, useMemo } from 'react';
import { GameWorldState, LeagueKey, MatchFixture, CupKey } from '../../types/game';
import { ENABLE_J_LEAGUE } from '../../data/clubsData';
import { formatDateJP } from '../../engine/dateEngine';
import { SUPPORTED_CUPS, getEuropeanLeaguePhaseStandings, getTournamentBracket, getTournamentStatus, isFixtureInSeason } from '../../engine/cupEngine';
import { Trophy, Calendar, CheckCircle2, Clock, Shield, Swords, Globe } from 'lucide-react';

import { PlayerStatsTab } from './PlayerStatsTab';
import { useI18n } from '../../i18n/LanguageContext';
import { runCupDrawCeremony, detectDerbyMatch } from '../../engine/realismSystemsEngine';

interface Props {
  state: GameWorldState;
  onOpenMatch: (fixture: MatchFixture) => void;
  onOpenSeasonSummary?: (seasonId: string) => void;
  onSelectClub?: (clubId: string) => void;
  onUpdateState?: (newState: GameWorldState) => void;
}

const ALL_LEAGUE_NAMES: Record<LeagueKey, string> = {
  'premier-league': 'Premier League (イングランド)',
  'championship': 'EFL Championship (イングランド2部)',
  'laliga': 'LaLiga (スペイン)',
  'segunda-division': 'Segunda División (スペイン2部)',
  'bundesliga': 'Bundesliga (ドイツ)',
  '2-bundesliga': '2. Bundesliga (ドイツ2部)',
  'serie-a': 'Serie A (イタリア)',
  'serie-b': 'Serie B (イタリア2部)',
  'ligue-1': 'Ligue 1 (フランス)',
  'ligue-2': 'Ligue 2 (フランス2部)',
  'super-lig': 'Süper Lig (トルコ)',
  'primeira-liga': 'Primeira Liga (ポルトガル)',
  'eredivisie': 'Eredivisie (オランダ)',
  'pro-league': 'Belgian Pro League (ベルギー)',
  'j1-league': '明治安田J1百年構想リーグ (日本)',
  'j2-league': '明治安田J2リーグ (日本)',
  'j3-league': '明治安田J3リーグ (日本)'
};

const LEAGUE_NAMES: Partial<Record<LeagueKey, string>> = ALL_LEAGUE_NAMES;

export const CompetitionsTab: React.FC<Props> = ({ state, onOpenMatch, onOpenSeasonSummary, onSelectClub, onUpdateState }) => {
  const { t, tx, tr, localizeComp, language } = useI18n();
  const fmtDate = (d: string) => (language === 'ja' ? formatDateJP(d) : d);
  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;
  const initialLeague = userClub?.league || 'premier-league';

  const [selectedLeague, setSelectedLeague] = useState<LeagueKey>(initialLeague);
  const [selectedCup, setSelectedCup] = useState<CupKey>('ucl');
  const [viewMode, setViewMode] = useState<'standings' | 'player_stats' | 'cups' | 'preseason' | 'fixtures'>('standings');
  const [euroSubMode, setEuroSubMode] = useState<'league_phase' | 'bracket'>('league_phase');
  const archivedSeasonIds = useMemo(
    () => Object.keys(state.seasonSummaries || {}).sort((a, b) => b.localeCompare(a)),
    [state.seasonSummaries]
  );

  const standings = state.standings[selectedLeague] || [];

  // Filter fixtures for selected league (current season only)
  const leagueFixtures = useMemo(
    () => state.fixtures.filter(f => (f.competition === selectedLeague || f.competition === 'pre-season') && isFixtureInSeason(f, state.season)),
    [state.fixtures, selectedLeague, state.season]
  );

  // Cup data
  const currentCupMeta = SUPPORTED_CUPS.find(c => c.id === selectedCup) || SUPPORTED_CUPS[0];
  const isEuroCup = currentCupMeta.format === 'european-league-phase';
  const currentSeasonYear = parseInt((state.season || '2026/27').split('/')[0], 10) || 2026;
  const cupStatusInfo = getTournamentStatus(
    selectedCup,
    state.currentDate,
    currentSeasonYear,
    state.tournaments?.[selectedCup]?.championClubId
  );
  const euroStandings = useMemo(
    () =>
      isEuroCup
        ? getEuropeanLeaguePhaseStandings(selectedCup as 'ucl' | 'uel' | 'uecl', state.clubs, state.fixtures, {
            participantClubIds: state.tournaments?.[selectedCup]?.participantClubIds,
            europeanQualifications: state.europeanQualifications,
            seasonId: state.season
          })
        : [],
    [isEuroCup, selectedCup, state.clubs, state.fixtures, state.tournaments, state.europeanQualifications, state.season]
  );
  const bracketRounds = useMemo(
    () => getTournamentBracket(selectedCup, state),
    [selectedCup, state.fixtures, state.tournaments, state.clubs, state.season]
  );
  const cupFixtures = useMemo(
    () => state.fixtures.filter(f => f.competition === selectedCup && isFixtureInSeason(f, state.season)),
    [state.fixtures, selectedCup, state.season]
  );

  // Build recent 5 form map in a single pass instead of sorting & scanning per club row
  const buildFormMap = (compId: string): Record<string, ('W' | 'D' | 'L')[]> => {
    const finished = state.fixtures
      .filter(f => f.competition === compId && f.status === 'finished' && isFixtureInSeason(f, state.season))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const map: Record<string, ('W' | 'D' | 'L')[]> = {};
    for (let i = 0; i < finished.length; i++) {
      const f = finished[i];
      const h = f.homeScore ?? 0;
      const a = f.awayScore ?? 0;
      if (f.homeClubId) {
        const list = (map[f.homeClubId] ||= []);
        if (list.length < 5) list.push(h > a ? 'W' : h === a ? 'D' : 'L');
      }
      if (f.awayClubId) {
        const list = (map[f.awayClubId] ||= []);
        if (list.length < 5) list.push(a > h ? 'W' : a === h ? 'D' : 'L');
      }
    }
    return map;
  };

  const recentLeagueFormMap = useMemo(
    () => buildFormMap(selectedLeague),
    [state.fixtures, selectedLeague, state.season]
  );
  const recentCupFormMap = useMemo(
    () => buildFormMap(selectedCup),
    [state.fixtures, selectedCup, state.season]
  );

  return (
    <div className="space-y-5 pb-20">
      
      {/* Header & View Mode Switcher */}
      <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h2 className="text-xl font-bold text-white font-display">{tx('大会・順位表・対戦日程', 'Competitions, Standings & Fixtures', 'Competiciones y Clasificación')}</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {tx(
              '欧州5大リーグ・明治安田Jリーグ、およびUEFAチャンピオンズリーグ・各国カップ戦の公式記録です。',
              'Official tables, player stats, European competitions, domestic cups, and fixtures.',
              'Clasificaciones oficiales, estadísticas, competiciones europeas, copas nacionales y calendario.'
            )}
          </p>
        </div>

        {/* View mode toggle */}
        <div className="flex items-center gap-1 p-1 bg-[#0b0f17] rounded-xl border border-white/[0.08] self-start sm:self-auto flex-wrap">
          <button
            type="button"
            onClick={() => setViewMode('standings')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'standings' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            {t.standings}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('player_stats')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'player_stats' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            {tx('個人成績 (Stats)', 'Player Stats', 'Estadísticas')}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cups')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'cups' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            {tx('カップ戦 (Cups)', 'Cups', 'Copas')}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('preseason')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'preseason' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            {tx('サマーツアー', 'Summer Tour', 'Gira Verano')}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('fixtures')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'fixtures' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            {t.fixtures}
          </button>
          {onOpenSeasonSummary && archivedSeasonIds.length > 0 && (
            <select
              aria-label={tx('過去のシーズン総括', 'Season Summaries', 'Resúmenes de Temporada')}
              value=""
              onChange={(e) => {
                if (e.target.value) onOpenSeasonSummary(e.target.value);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500/15 border border-amber-500/40 text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
            >
              <option value="">{tx('🏆 シーズン総括', '🏆 Season Summary', '🏆 Resumen')}</option>
              {archivedSeasonIds.map(sid => (
                <option key={sid} value={sid}>
                  {sid} {tx('シーズン総括', 'Summary', 'Resumen')}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Upcoming Derby Match Spotlight Banner */}
      {(() => {
        const nextUserFix = state.fixtures
          .filter(f => f.status === 'upcoming' && state.userClubId && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId))
          .sort((a, b) => a.date.localeCompare(b.date))[0];
        if (!nextUserFix) return null;
        const derby = detectDerbyMatch(nextUserFix.homeClubId, nextUserFix.awayClubId);
        if (!derby.isDerby) return null;
        return (
          <div className="bg-gradient-to-r from-amber-500/15 via-rose-500/10 to-amber-500/15 border border-amber-500/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Swords className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <div className="text-xs font-black text-amber-300 uppercase tracking-wider">
                  {tx(`ダービーマッチ予告 · ${derby.nameJa}`, `Derby Spotlight · ${derby.nameEn}`, `Clásico / Derbi · ${derby.nameEs}`)}
                </div>
                <div className="text-[11px] text-slate-300">
                  {fmtDate(nextUserFix.date)} · {tr(state.clubs[nextUserFix.homeClubId]?.name || nextUserFix.homeClubId)} vs {tr(state.clubs[nextUserFix.awayClubId]?.name || nextUserFix.awayClubId)} · {tx(`理事会・ファン評価 ×${derby.confidenceMultiplier}`, `Board/Fan Impact ×${derby.confidenceMultiplier}`, `Impacto ×${derby.confidenceMultiplier}`)}
                </div>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold">
              {tx(`観客動員 +${Math.round(derby.attendanceBoost * 100)}%`, `Attendance +${Math.round(derby.attendanceBoost * 100)}%`, `Afluencia +${Math.round(derby.attendanceBoost * 100)}%`)}
            </span>
          </div>
        );
      })()}

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* VIEW MODE 1: LEAGUE STANDINGS */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {viewMode === 'standings' && (
        <div className="space-y-4">
          {/* League Selection Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(Object.keys(LEAGUE_NAMES) as LeagueKey[]).map(lKey => (
              <button
                key={lKey}
                type="button"
                onClick={() => setSelectedLeague(lKey)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedLeague === lKey
                    ? 'bg-slate-800 text-emerald-400 border border-blue-500/40 shadow-sm'
                    : 'bg-[#121926] border border-white/[0.08] text-slate-400 hover:text-white'
                }`}
              >
                  {localizeComp(lKey)}
                </button>
              ))}
          </div>

          {/* Standings Table Card */}
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl overflow-hidden shadow-xl">
            <div className="p-4 bg-[#0e1420]/65 border-b border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-slate-200">
                {localizeComp(selectedLeague)} {t.standings}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {tx(`クラブ数: ${standings.length}`, `Clubs: ${standings.length}`, `Clubes: ${standings.length}`)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#0b0f17]/40 text-slate-400 uppercase font-mono text-[11px] border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-3 text-center w-12">{tx('順位', 'Pos', 'Pos')}</th>
                    <th className="py-3 px-4">{tx('クラブ', 'Club', 'Club')}</th>
                    <th className="py-3 px-3 text-center">{tx('試合', 'P', 'PJ')}</th>
                    <th className="py-3 px-3 text-center text-emerald-400">{tx('勝', 'W', 'G')}</th>
                    <th className="py-3 px-3 text-center text-slate-400">{tx('分', 'D', 'E')}</th>
                    <th className="py-3 px-3 text-center text-rose-400">{tx('負', 'L', 'P')}</th>
                    <th className="py-3 px-3 text-center">{tx('得点', 'GF', 'GF')}</th>
                    <th className="py-3 px-3 text-center">{tx('失点', 'GA', 'GC')}</th>
                    <th className="py-3 px-3 text-center">{tx('得失点差', 'GD', 'DG')}</th>
                    <th className="py-3 px-3 text-center">{tx('直近5試合 (左が最新)', 'Last 5 (Newest L)', 'Últimos 5')}</th>
                    <th className="py-3 px-4 text-center font-bold text-white">{tx('勝点', 'Pts', 'Pts')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {standings.map((row, idx) => {
                    const isUserClub = row.clubId === state.userClubId;
                    const clubObj = state.clubs[row.clubId];

                    // Zone indicators for 1st and 2nd divisions
                    let zoneBg = '';
                    let zoneBadge = '';

                    const isTopDivision = ['premier-league', 'laliga', 'serie-a', 'bundesliga', 'ligue-1', 'j1-league'].includes(selectedLeague);
                    const isDiv2 = ['championship', 'segunda-division', '2-bundesliga', 'serie-b', 'ligue-2', 'j2-league', 'j3-league'].includes(selectedLeague);

                    if (row.played > 0 && isTopDivision) {
                      if (['premier-league', 'laliga', 'serie-a', 'bundesliga'].includes(selectedLeague)) {
                        if (idx < 4) {
                          zoneBg = 'border-l-4 border-l-blue-500 bg-blue-950/10';
                          zoneBadge = 'UCL';
                        } else if (idx < 6) {
                          zoneBg = 'border-l-4 border-l-amber-500 bg-amber-950/10';
                          zoneBadge = 'EL';
                        } else if (idx === 6) {
                          zoneBg = 'border-l-4 border-l-teal-500 bg-teal-950/10';
                          zoneBadge = 'ECL';
                        } else if (idx >= standings.length - (selectedLeague === 'bundesliga' ? 2 : 3)) {
                          zoneBg = 'border-l-4 border-l-rose-500 bg-rose-950/10';
                          zoneBadge = '降格圏';
                        }
                      } else if (selectedLeague === 'ligue-1') {
                        if (idx < 3) {
                          zoneBg = 'border-l-4 border-l-blue-500 bg-blue-950/10';
                          zoneBadge = 'UCL';
                        } else if (idx < 5) {
                          zoneBg = 'border-l-4 border-l-amber-500 bg-amber-950/10';
                          zoneBadge = 'EL';
                        } else if (idx === 5) {
                          zoneBg = 'border-l-4 border-l-teal-500 bg-teal-950/10';
                          zoneBadge = 'ECL';
                        } else if (idx >= standings.length - 2) {
                          zoneBg = 'border-l-4 border-l-rose-500 bg-rose-950/10';
                          zoneBadge = '降格圏';
                        }
                      } else if (selectedLeague === 'j1-league') {
                        if (idx < 3) {
                          zoneBg = 'border-l-4 border-l-emerald-500 bg-emerald-950/10';
                          zoneBadge = '上位';
                        } else if (idx >= standings.length - 3) {
                          zoneBg = 'border-l-4 border-l-rose-500 bg-rose-950/10';
                          zoneBadge = '降格圏';
                        }
                      }
                    } else if (row.played > 0 && isDiv2) {
                      if (selectedLeague === 'championship') {
                        if (idx < 2) {
                          zoneBg = 'border-l-4 border-l-emerald-500 bg-emerald-950/20';
                          zoneBadge = '自動昇格';
                        } else if (idx >= 2 && idx < 8) {
                          zoneBg = 'border-l-4 border-l-sky-500 bg-sky-950/20';
                          zoneBadge = 'PO進出';
                        } else if (idx >= standings.length - 3) {
                          zoneBg = 'border-l-4 border-l-rose-500 bg-rose-950/20';
                          zoneBadge = '降格圏';
                        }
                      } else if (selectedLeague === 'j2-league') {
                        if (idx < 2) {
                          zoneBg = 'border-l-4 border-l-emerald-500 bg-emerald-950/20';
                          zoneBadge = '自動昇格';
                        } else if (idx >= 2 && idx < 6) {
                          zoneBg = 'border-l-4 border-l-sky-500 bg-sky-950/20';
                          zoneBadge = 'PO進出';
                        } else if (idx >= standings.length - 3) {
                          zoneBg = 'border-l-4 border-l-rose-500 bg-rose-950/20';
                          zoneBadge = '降格圏';
                        }
                      } else if (selectedLeague === 'j3-league') {
                        if (idx < 2) {
                          zoneBg = 'border-l-4 border-l-emerald-500 bg-emerald-950/20';
                          zoneBadge = '自動昇格';
                        } else if (idx >= 2 && idx < 6) {
                          zoneBg = 'border-l-4 border-l-sky-500 bg-sky-950/20';
                          zoneBadge = 'PO進出';
                        } else if (idx >= standings.length - 2) {
                          zoneBg = 'border-l-4 border-l-rose-500 bg-rose-950/20';
                          zoneBadge = 'JFL降格圏';
                        }
                      } else if (selectedLeague === 'segunda-division') {
                        if (idx < 2) {
                          zoneBg = 'border-l-4 border-l-emerald-500 bg-emerald-950/20';
                          zoneBadge = '自動昇格';
                        } else if (idx >= 2 && idx < 6) {
                          zoneBg = 'border-l-4 border-l-sky-500 bg-sky-950/20';
                          zoneBadge = 'PO進出';
                        } else if (idx >= standings.length - 4) {
                          zoneBg = 'border-l-4 border-l-rose-500 bg-rose-950/20';
                          zoneBadge = '降格圏';
                        }
                      } else if (selectedLeague === '2-bundesliga' || selectedLeague === 'ligue-2') {
                        if (idx < 2) {
                          zoneBg = 'border-l-4 border-l-emerald-500 bg-emerald-950/20';
                          zoneBadge = '自動昇格';
                        } else if (idx === 2) {
                          zoneBg = 'border-l-4 border-l-amber-500 bg-amber-950/20';
                          zoneBadge = '入替戦';
                        } else if (idx >= standings.length - 2) {
                          zoneBg = 'border-l-4 border-l-rose-500 bg-rose-950/20';
                          zoneBadge = '降格圏';
                        }
                      } else if (selectedLeague === 'serie-b') {
                        if (idx < 2) {
                          zoneBg = 'border-l-4 border-l-emerald-500 bg-emerald-950/20';
                          zoneBadge = '自動昇格';
                        } else if (idx >= 2 && idx < 8) {
                          zoneBg = 'border-l-4 border-l-sky-500 bg-sky-950/20';
                          zoneBadge = 'PO進出';
                        } else if (idx >= standings.length - 3) {
                          zoneBg = 'border-l-4 border-l-rose-500 bg-rose-950/20';
                          zoneBadge = '降格圏';
                        }
                      }
                    }

                    return (
                      <tr
                        key={row.clubId}
                        onClick={() => onSelectClub?.(row.clubId)}
                        title={tx('タップして所属選手一覧を見る', 'Tap to view squad')}
                        className={`transition-colors ${onSelectClub ? 'cursor-pointer' : ''} ${zoneBg} ${
                          isUserClub ? 'bg-blue-950/25 text-emerald-300 font-bold hover:bg-blue-950/40' : 'hover:bg-slate-800/45 text-slate-300'
                        }`}
                      >
                        <td className="py-3 px-3 text-center font-mono font-bold">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 flex items-center gap-2">
                          <span className="font-bold text-white truncate max-w-[180px] group-hover:text-blue-300">
                            {tr(clubObj?.name || row.clubName || '')}
                          </span>
                          {zoneBadge && (
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              zoneBadge === 'UCL' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/40' :
                              zoneBadge === 'EL' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' :
                              zoneBadge === 'ECL' ? 'bg-teal-500/20 text-teal-400 border border-teal-500/40' :
                              zoneBadge === '自動昇格' ? 'bg-emerald-500/20 text-emerald-400 border border-blue-500/30' :
                              zoneBadge === 'PO進出' || zoneBadge === '入替戦' ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' :
                              zoneBadge === '上位' ? 'bg-emerald-500/20 text-emerald-400 border border-blue-500/30' :
                              'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            }`}>
                              {zoneBadge === 'UCL' || zoneBadge === 'EL' || zoneBadge === 'ECL'
                                ? zoneBadge
                                : zoneBadge === '自動昇格'
                                ? tx('自動昇格', 'Promo', 'Ascenso')
                                : zoneBadge === 'PO進出'
                                ? tx('PO進出', 'PO', 'Playoff')
                                : zoneBadge === '入替戦'
                                ? tx('入替戦', 'PO', 'Promoción')
                                : zoneBadge === '上位'
                                ? tx('上位', 'Top', 'Arriba')
                                : zoneBadge === 'JFL降格圏'
                                ? tx('JFL降格圏', 'Rel', 'Descenso')
                                : tx('降格圏', 'Rel', 'Descenso')}
                            </span>
                          )}
                          {isUserClub && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-400 border border-blue-500/40">
                              {tx('自クラブ', 'You', 'Tu Club')}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center font-mono">{row.played}</td>
                        <td className="py-3 px-3 text-center font-mono text-emerald-400">{row.won}</td>
                        <td className="py-3 px-3 text-center font-mono text-slate-400">{row.drawn}</td>
                        <td className="py-3 px-3 text-center font-mono text-rose-400">{row.lost}</td>
                        <td className="py-3 px-3 text-center font-mono">{row.goalsFor}</td>
                        <td className="py-3 px-3 text-center font-mono">{row.goalsAgainst}</td>
                        <td className="py-3 px-3 text-center font-mono font-semibold">
                          {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            {(() => {
                              const form = recentLeagueFormMap[row.clubId] || [];
                              if (form.length === 0) return <span className="text-slate-600 font-mono text-[10px]">-</span>;
                              return form.map((res, fIdx) => (
                                <span
                                  key={fIdx}
                                  title={res === 'W' ? tx('勝利', 'Win', 'Victoria') : res === 'D' ? tx('引分', 'Draw', 'Empate') : tx('敗戦', 'Loss', 'Derrota')}
                                  className={`w-4 h-4 rounded text-[9px] font-mono font-bold flex items-center justify-center shadow-xs ${
                                    res === 'W'
                                      ? 'bg-emerald-600 text-white'
                                      : res === 'D'
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-rose-600 text-white'
                                  }`}
                                >
                                  {res}
                                </span>
                              ));
                            })()}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-white text-sm">
                          {row.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Standings Legend */}
            <div className="p-3 bg-[#0e1420]/85 border-t border-white/[0.08] flex items-center gap-4 text-[11px] text-slate-400 flex-wrap">
              <span className="font-bold text-slate-300">{tx('凡例:', 'Legend:', 'Leyenda:')}</span>
              {['premier-league', 'laliga', 'serie-a', 'bundesliga', 'ligue-1'].includes(selectedLeague) && (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block"></span>
                    <span>{tx('UEFAチャンピオンズリーグ (UCL) 出場圏', 'UEFA Champions League (UCL)', 'Liga de Campeones (UCL)')}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block"></span>
                    <span>{tx('UEFAヨーロッパリーグ (EL) 出場圏', 'UEFA Europa League (EL)', 'Liga Europa (EL)')}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-teal-500 inline-block"></span>
                    <span>{tx('UEFAカンファレンスリーグ (ECL) 出場圏', 'UEFA Conference League (ECL)', 'Conference League (ECL)')}</span>
                  </div>
                </>
              )}
              {['championship', 'segunda-division', '2-bundesliga', 'serie-b', 'ligue-2', 'j2-league', 'j3-league'].includes(selectedLeague) && (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block"></span>
                    <span>{tx('自動昇格圏 (1〜2位)', 'Automatic Promotion (1st–2nd)', 'Ascenso directo (1.º–2.º)')}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 inline-block"></span>
                    <span>{tx('昇格プレーオフ圏', 'Promotion Play-offs', 'Play-offs de ascenso')}</span>
                  </div>
                </>
              )}
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block"></span>
                <span>{tx('降格圏', 'Relegation Zone', 'Zona de descenso')}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* VIEW MODE: PLAYER STATS (個人成績・ランキング・バロンドール) */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {viewMode === 'player_stats' && (
        <PlayerStatsTab state={state} />
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* VIEW MODE 2: CUP COMPETITIONS & BRACKETS (カップ戦) */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {viewMode === 'cups' && (
        <div className="space-y-4">
          {/* Cup Selection Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {SUPPORTED_CUPS.map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCup(c.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
                  selectedCup === c.id
                    ? 'bg-amber-400 text-slate-950 font-bold shadow-md'
                    : 'bg-[#121926] border border-white/[0.08] text-slate-300 hover:text-white'
                }`}
              >
                <span>{c.logo}</span>
                <span>{tr(c.shortName)}</span>
                <span className="text-[10px] opacity-75">({tr(c.country)})</span>
              </button>
            ))}
          </div>

          {/* Cup Header Card */}
          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-2xl shrink-0">
                {currentCupMeta.logo}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-white">{localizeComp(currentCupMeta.id)}</h3>
                  <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${
                    cupStatusInfo.status === 'not_started' 
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' 
                      : cupStatusInfo.status === 'in_progress'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-blue-500/40'
                      : 'bg-blue-500/20 text-blue-400 border border-blue-500/40'
                  }`}>
                    {tr(cupStatusInfo.statusLabel)}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {tx('形式', 'Format', 'Formato')}: {currentCupMeta.format === 'european-league-phase'
                    ? tx('36クラブ・新リーグフェーズ ＋ 決勝トーナメント', '36-Club League Phase + Knockout Stage', 'Fase de Liga (36 clubes) + Eliminatorias')
                    : tx('ノックアウト・トーナメント方式 (一発勝負 / 準決勝2試合制)', 'Knockout Tournament (Single-leg / 2-leg SF)', 'Eliminación directa')} · {tx('開催期間', 'Dates', 'Fechas')}: {fmtDate(cupStatusInfo.startDate)} 〜 {fmtDate(cupStatusInfo.endDate)}
                </p>
              </div>
            </div>

            {/* Sub-mode for European Cups */}
            <div className="flex items-center gap-2 flex-wrap">
              {onUpdateState && (
                <button
                  type="button"
                  onClick={() => {
                    const res = runCupDrawCeremony(state, selectedCup, currentCupMeta.name, 'Round of 16');
                    onUpdateState(res.state);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {tx('抽選会を実施', 'Run Cup Draw', 'Realizar Sorteo')}
                </button>
              )}
              {isEuroCup && (
                <div className="flex items-center gap-1 p-1 bg-[#0b0f17] rounded-xl border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setEuroSubMode('league_phase')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      euroSubMode === 'league_phase' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tx('リーグフェーズ順位表 (36チーム)', 'League Phase Table (36)', 'Tabla Fase Liga (36)')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEuroSubMode('bracket')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      euroSubMode === 'bracket' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tx('決勝トーナメント表', 'Knockout Bracket', 'Cuadro Eliminatorio')}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Persisted Cup Draw Ceremony Results */}
          {state.cupDrawHistory?.[selectedCup] && (
            <div className="bg-[#121926] border border-amber-500/35 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-300">
                  {tx(
                    `抽選会確定カード: ${state.cupDrawHistory[selectedCup].cupName} (${state.cupDrawHistory[selectedCup].roundLabel})`,
                    `Official Draw: ${state.cupDrawHistory[selectedCup].cupName} (${state.cupDrawHistory[selectedCup].roundLabel})`,
                    `Sorteo Oficial: ${state.cupDrawHistory[selectedCup].cupName}`
                  )}
                </span>
                <span className="text-[11px] font-mono text-slate-400">{fmtDate(state.cupDrawHistory[selectedCup].drawnDate)}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                {state.cupDrawHistory[selectedCup].pairings.map((pair, idx) => (
                  <div key={`${pair.homeClubId}_${pair.awayClubId}_${idx}`} className="p-2.5 rounded-xl bg-[#0b0f17] border border-white/[0.07] flex items-center justify-between gap-1.5">
                    <span className="truncate font-semibold text-white">{tr(pair.homeName)}</span>
                    <span className="text-[10px] font-mono text-amber-400 shrink-0">vs</span>
                    <span className="truncate font-semibold text-white text-right">{tr(pair.awayName)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* EUROPEAN LEAGUE PHASE STANDINGS */}
          {isEuroCup && euroSubMode === 'league_phase' && (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl overflow-hidden shadow-xl">
              <div className="p-3.5 bg-[#0e1420]/75 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="font-bold text-amber-300 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{tx('36クラブ リーグフェーズ (上位8クラブが直接ベスト16、9〜24位がプレーオフ進出)', '36-Club League Phase (Top 8 to R16, 9th–24th to Play-offs)', 'Fase de Liga 36 clubes (Top 8 a Octavos, 9.º–24.º a Play-offs)')}</span>
                </span>
                <div className="flex items-center gap-3 text-[11px] font-mono shrink-0">
                  <span className="text-emerald-400 font-bold">■ {tx('1-8位: 直接R16', '1–8: R16', '1–8: Octavos')}</span>
                  <span className="text-cyan-400 font-bold">■ {tx('9-24位: プレーオフ', '9–24: Play-offs', '9–24: Play-offs')}</span>
                  <span className="text-rose-400">■ {tx('25-36位: 敗退', '25–36: Out', '25–36: Eliminado')}</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#0b0f17]/90 sticky top-0 text-slate-400 uppercase font-mono text-[11px] border-b border-white/[0.08] z-10">
                    <tr>
                      <th className="py-3 px-3 text-center w-10 sm:w-12">{tx('順位', 'Pos', 'Pos')}</th>
                      <th className="py-3 px-4 min-w-[140px]">{tx('クラブ', 'Club', 'Club')}</th>
                      <th className="py-3 px-2 sm:px-3 text-center w-9 sm:w-11">{tx('試合', 'P', 'PJ')}</th>
                      <th className="py-3 px-2 sm:px-3 text-center w-9 sm:w-11 text-emerald-400">{tx('勝', 'W', 'G')}</th>
                      <th className="py-3 px-2 sm:px-3 text-center w-9 sm:w-11 text-slate-400">{tx('分', 'D', 'E')}</th>
                      <th className="py-3 px-2 sm:px-3 text-center w-9 sm:w-11 text-rose-400">{tx('負', 'L', 'P')}</th>
                      <th className="py-3 px-2 text-center w-10 hidden sm:table-cell">{tx('得点', 'GF', 'GF')}</th>
                      <th className="py-3 px-2 text-center w-10 hidden sm:table-cell">{tx('失点', 'GA', 'GC')}</th>
                      <th className="py-3 px-2 sm:px-3 text-center w-11 sm:w-12">{tx('得失差', 'GD', 'DG')}</th>
                      <th className="py-3 px-2 text-center w-24 hidden md:table-cell">{tx('直近5試合', 'Form', 'Racha')}</th>
                      <th className="py-3 px-3 sm:px-4 text-center w-12 sm:w-14 font-bold text-white text-sm">{tx('勝点', 'Pts', 'Pts')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {euroStandings.map((row, idx) => {
                      const isUserClub = row.clubId === state.userClubId;
                      const clubObj = state.clubs[row.clubId];

                      let statusBadge = '';
                      let borderClass = '';
                      let rankTextColor = 'text-slate-400';

                      if (idx < 8) {
                        statusBadge = tx('直接R16', 'Direct R16', 'Octavos');
                        borderClass = 'border-l-4 border-l-emerald-500 bg-emerald-950/20';
                        rankTextColor = 'text-emerald-400 font-bold';
                      } else if (idx < 24) {
                        statusBadge = tx('プレーオフ', 'Play-off', 'Play-off');
                        borderClass = 'border-l-4 border-l-sky-500 bg-sky-950/20';
                        rankTextColor = 'text-sky-400 font-bold';
                      } else {
                        statusBadge = tx('敗退', 'Elim.', 'Elim.');
                        borderClass = 'border-l-4 border-l-rose-500/30 bg-rose-950/10';
                        rankTextColor = 'text-slate-500';
                      }

                      return (
                        <tr
                          key={row.clubId}
                          onClick={() => onSelectClub?.(row.clubId)}
                          title={tx('タップして所属選手一覧を見る', 'Tap to view squad')}
                          className={`transition-colors ${onSelectClub ? 'cursor-pointer' : ''} ${borderClass} ${
                            isUserClub ? 'bg-blue-950/25 text-emerald-300 font-bold hover:bg-blue-950/40' : 'hover:bg-slate-800/45 text-slate-300'
                          }`}
                        >
                          <td className={`py-3 px-3 text-center font-mono font-bold ${rankTextColor}`}>
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 flex items-center gap-2">
                            <span className="font-bold text-white truncate max-w-[130px] sm:max-w-[200px]">
                              {tr(clubObj?.name || row.clubName || '')}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                              idx < 8 ? 'bg-emerald-500/20 text-emerald-400 border border-blue-500/40' :
                              idx < 24 ? 'bg-sky-500/20 text-sky-400 border border-sky-500/40' :
                              'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            }`}>
                              {statusBadge}
                            </span>
                            {isUserClub && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-400 border border-blue-500/40 font-bold shrink-0">
                                {tx('自クラブ', 'You', 'Tu Club')}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-2 sm:px-3 text-center font-mono">{row.played}</td>
                          <td className="py-3 px-2 sm:px-3 text-center font-mono text-emerald-400 font-semibold">{row.won}</td>
                          <td className="py-3 px-2 sm:px-3 text-center font-mono text-slate-400">{row.drawn}</td>
                          <td className="py-3 px-2 sm:px-3 text-center font-mono text-rose-400">{row.lost}</td>
                          <td className="py-3 px-2 text-center font-mono hidden sm:table-cell">{row.goalsFor}</td>
                          <td className="py-3 px-2 text-center font-mono hidden sm:table-cell">{row.goalsAgainst}</td>
                          <td className="py-3 px-2 sm:px-3 text-center font-mono font-semibold">
                            {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                          </td>
                          <td className="py-3 px-2 text-center hidden md:table-cell">
                            <div className="flex items-center justify-center gap-1">
                              {(() => {
                                const form = recentCupFormMap[row.clubId] || [];
                                if (form.length === 0) return <span className="text-slate-600 font-mono text-[10px]">-</span>;
                                return form.map((res, fIdx) => (
                                  <span
                                    key={fIdx}
                                    title={res === 'W' ? tx('勝利', 'Win', 'Victoria') : res === 'D' ? tx('引分', 'Draw', 'Empate') : tx('敗戦', 'Loss', 'Derrota')}
                                    className={`w-4 h-4 rounded text-[9px] font-mono font-bold flex items-center justify-center shadow-xs ${
                                      res === 'W'
                                        ? 'bg-emerald-600 text-white'
                                        : res === 'D'
                                        ? 'bg-amber-600 text-white'
                                        : 'bg-rose-600 text-white'
                                    }`}
                                  >
                                    {res}
                                  </span>
                                ));
                              })()}
                            </div>
                          </td>
                          <td className="py-3 px-3 sm:px-4 text-center font-mono font-bold text-white text-sm sm:text-base">
                            {row.points}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* European League Phase Standings Legend */}
              <div className="p-3.5 bg-[#0e1420]/85 border-t border-white/[0.08] flex items-center gap-4 text-[11px] text-slate-400 flex-wrap">
                <span className="font-bold text-slate-300">{tx('凡例:', 'Legend:', 'Leyenda:')}</span>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block"></span>
                  <span className="text-emerald-400 font-semibold">{tx('1〜8位: 自動ベスト16（直接R16進出・2月プレーオフ免除）', '1st–8th: Direct Round of 16', '1.º–8.º: Octavos directos')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500 inline-block"></span>
                  <span className="text-cyan-400 font-semibold">{tx('9〜24位: 決勝Tプレーオフ進出（2月にホーム＆アウェイ2試合制）', '9th–24th: Knockout Play-offs (2 legs)', '9.º–24.º: Play-offs (ida y vuelta)')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block"></span>
                  <span className="text-rose-400">{tx('25〜36位: 敗退', '25th–36th: Eliminated', '25.º–36.º: Eliminados')}</span>
                </div>
              </div>
            </div>
          )}

          {/* TOURNAMENT BRACKET TREE */}
          {(!isEuroCup || euroSubMode === 'bracket') && (
            <div className="space-y-4">
              <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl">
                <div className="flex items-center gap-2 mb-4">
                  <Swords className="w-5 h-5 text-amber-400" />
                  <h3 className="text-sm font-bold text-white">{tx('決勝トーナメント表', 'Tournament Bracket', 'Cuadro del Torneo')}</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 overflow-x-auto pb-4">
                  {bracketRounds.map((round, rIdx) => (
                    <div key={rIdx} className="space-y-3 min-w-[240px]">
                      <div className="bg-[#0b0f17] px-3 py-2 rounded-xl border border-white/[0.08] text-center font-bold text-xs text-amber-300">
                        {tr(round.roundName)}
                      </div>

                      <div className="space-y-3">
                        {round.matches.map((match, mIdx) => {
                          const isUserMatch = match.homeClubId === state.userClubId || match.awayClubId === state.userClubId;
                          const isFinished = match.status === 'finished';

                          return (
                            <div
                              key={mIdx}
                              className={`p-3 rounded-2xl border transition-all text-xs ${
                                isUserMatch
                                  ? 'bg-blue-950/25 border-emerald-500/60 shadow-md'
                                  : 'bg-[#0e1420]/65 border-white/[0.08] hover:border-white/[0.10]'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[10px] text-slate-500 mb-2 font-mono">
                                <span>{match.date}</span>
                                {match.isTwoLegged && (
                                  <span className="text-amber-400 font-semibold">{tx('2試合制合計', '2 Legs Agg.', 'Ida y Vuelta')}</span>
                                )}
                              </div>

                              {/* Home Club */}
                              <div className="flex items-center justify-between py-1">
                                <span className={`truncate max-w-[140px] font-bold ${
                                  match.winnerClubId === match.homeClubId ? 'text-white' : 'text-slate-400'
                                }`}>
                                  {tr(match.homeClubName || '')}
                                </span>
                                <span className="font-mono font-bold text-white text-sm">
                                  {isFinished ? match.homeScore : '-'}
                                </span>
                              </div>

                              {/* Away Club */}
                              <div className="flex items-center justify-between py-1">
                                <span className={`truncate max-w-[140px] font-bold ${
                                  match.winnerClubId === match.awayClubId ? 'text-white' : 'text-slate-400'
                                }`}>
                                  {tr(match.awayClubName || '')}
                                </span>
                                <span className="font-mono font-bold text-white text-sm">
                                  {isFinished ? match.awayScore : '-'}
                                </span>
                              </div>

                              {/* Details (2-Legged, PK, Aggregate) */}
                              {match.isTwoLegged && (match.firstLegScore || match.secondLegScore || match.aggregateScore) && (
                                <div className="mt-2 pt-2 border-t border-white/[0.07] space-y-1 text-[10px] font-mono text-slate-400">
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">{tx('第1戦:', '1st Leg:', 'Ida:')}</span>
                                    <span>{match.firstLegScore || tx('未実施', 'TBD', 'Pend.')}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-500">{tx('第2戦:', '2nd Leg:', 'Vuelta:')}</span>
                                    <span>{match.secondLegScore || tx('未実施', 'TBD', 'Pend.')}</span>
                                  </div>
                                  {match.aggregateScore && (
                                    <div className="flex justify-between font-bold text-amber-300">
                                      <span>{tx('合計:', 'Agg:', 'Global:')}</span>
                                      <span>{match.aggregateScore}</span>
                                    </div>
                                  )}
                                  {match.penaltyShootout && (
                                    <div className="flex justify-between font-bold text-rose-300">
                                      <span>{tx('PK戦:', 'Pens:', 'Penaltis:')}</span>
                                      <span>{match.penaltyShootout.homeScore} - {match.penaltyShootout.awayScore}</span>
                                    </div>
                                  )}
                                </div>
                              )}

                              {!match.isTwoLegged && isFinished && (
                                <div className="mt-2 pt-2 border-t border-white/[0.07] flex items-center justify-between text-[10px] text-slate-400">
                                  {match.penaltyShootout ? (
                                    <span className="text-amber-400 font-bold">
                                      {tx('PK戦:', 'Pens:', 'Pen:')} {match.penaltyShootout.homeScore} - {match.penaltyShootout.awayScore}
                                    </span>
                                  ) : (
                                    <span className="text-slate-500">{match.extraTimePlayed ? tx('延長戦決着', 'After Extra Time', 'Tras Prórroga') : tx('90分決着', 'Full Time (90m)', '90 min')}</span>
                                  )}

                                  <span className="text-emerald-400 font-semibold flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>{tx('決着', 'Final', 'Finalizado')}</span>
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Fixtures list for this cup */}
              {cupFixtures.length > 0 && (
                <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-3">
                  <h4 className="text-xs font-bold text-slate-300">{tx('大会公式マッチスケジュール', 'Official Competition Schedule', 'Calendario Oficial del Torneo')}</h4>
                  <div className="divide-y divide-slate-800">
                    {cupFixtures.map(f => {
                      const isUser = f.homeClubId === state.userClubId || f.awayClubId === state.userClubId;
                      const pk = f.penaltyShootout;
                      const winnerId =
                        f.winnerClubId ||
                        (pk ? (pk.winnerClubId || (pk.homeScore > pk.awayScore ? f.homeClubId : f.awayClubId)) :
                        (f.status === 'finished' && f.homeScore !== undefined && f.awayScore !== undefined
                          ? (f.homeScore > f.awayScore ? f.homeClubId : f.awayScore > f.homeScore ? f.awayClubId : undefined)
                          : undefined));
                      return (
                        <div key={f.id} className="py-2.5 flex items-center justify-between text-xs gap-2">
                          <span className="text-slate-400 font-mono">{fmtDate(f.date)}</span>
                          <span className="text-white font-semibold">{localizeComp(f.competitionName)}</span>
                          <span className="text-slate-300 font-mono">
                            <span className={winnerId === f.homeClubId ? 'text-white font-bold' : ''}>
                              {tr(state.clubs[f.homeClubId]?.name || 'TBD')}
                            </span>
                            {' vs '}
                            <span className={winnerId === f.awayClubId ? 'text-white font-bold' : ''}>
                              {tr(state.clubs[f.awayClubId]?.name || 'TBD')}
                            </span>
                          </span>
                          {f.status === 'finished' ? (
                            <span className="text-emerald-400 font-mono font-bold whitespace-nowrap">
                              {f.homeScore} - {f.awayScore}
                              {pk ? (
                                <span className="ml-1.5 text-amber-400">
                                  (PK {pk.homeScore}-{pk.awayScore})
                                </span>
                              ) : null}
                            </span>
                          ) : isUser ? (
                            <button
                              type="button"
                              onClick={() => onOpenMatch(f)}
                              className="px-2.5 py-1 bg-blue-600 text-white font-bold rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              {tx('試合へ', 'Play', 'Jugar')}
                            </button>
                          ) : (
                            <span className="text-slate-500 text-[11px]">{tx('未消化', 'Scheduled', 'Pendiente')}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Past Seasons Cup Winners & PK Records Archive */}
              {archivedSeasonIds.length > 0 && (
                <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 shadow-xl space-y-4">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <h4 className="text-xs font-bold text-slate-200">
                      {tx('過去シーズンのカップ戦結果・PK記録', 'Past Seasons Cup Results & PK Records', 'Historial de Copas y Penaltis')}
                    </h4>
                  </div>
                  <div className="space-y-4">
                    {archivedSeasonIds.map(sId => {
                      const summary = state.seasonSummaries?.[sId];
                      const pastCups = Object.values(summary?.cupChampions || {});
                      const archivedCupMatches = (state.archivedFixtures || []).filter(
                        f =>
                          f.seasonId === sId &&
                          f.competition === selectedCup &&
                          f.status === 'finished'
                      );
                      return (
                        <div key={sId} className="rounded-2xl border border-white/[0.08] bg-[#0e1420]/75 p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-amber-300">{sId}</span>
                            {pastCups.find(c => c.competitionId === selectedCup) && (
                              <span className="text-xs text-slate-300">
                                {tx('優勝', 'Winner', 'Campeón')}:{' '}
                                <strong className="text-white">
                                  {tr(pastCups.find(c => c.competitionId === selectedCup)!.championClubName)}
                                </strong>
                                {pastCups.find(c => c.competitionId === selectedCup)!.runnerUpClubName && (
                                  <span className="text-slate-400 ml-2">
                                    / {tx('準優勝', 'Runner-up', 'Subcampeón')}:{' '}
                                    {tr(pastCups.find(c => c.competitionId === selectedCup)!.runnerUpClubName!)}
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                          {archivedCupMatches.length > 0 ? (
                            <div className="divide-y divide-slate-800/80 text-xs">
                              {archivedCupMatches.map(af => {
                                const pk = af.penaltyShootout;
                                return (
                                  <div key={af.id} className="py-1.5 flex items-center justify-between gap-2">
                                    <span className="text-slate-500 font-mono">{fmtDate(af.date)}</span>
                                    <span className="text-slate-300 truncate">
                                      {tr(af.round || '')} · {tr(state.clubs[af.homeClubId]?.name || af.homeClubId)} vs {tr(state.clubs[af.awayClubId]?.name || af.awayClubId)}
                                    </span>
                                    <span className="font-mono font-bold text-emerald-400 whitespace-nowrap">
                                      {af.homeScore} - {af.awayScore}
                                      {pk ? (
                                        <span className="ml-1.5 text-amber-400">(PK {pk.homeScore}-{pk.awayScore})</span>
                                      ) : null}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-500">
                              {pastCups.length > 0
                                ? tx('この大会の詳細記録はアーカイブ対象外です。', 'Detailed fixture logs for this cup were not archived.', 'No hay partidos archivados de esta copa.')
                                : tx('記録されたカップ戦データはありません。', 'No cup records archived for this season.', 'Sin registros de copa.')}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* VIEW MODE: SUMMER TOUR */}
      {viewMode === 'preseason' && (
        <div className="space-y-4">
          {state.preSeasonTournament ? (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-4 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-400" />
                    <span>{tr(state.preSeasonTournament.name)}</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5 font-mono">
                    {tx('開催地', 'Host', 'Sede')}: {tr(state.preSeasonTournament.hostCountry)} · {state.preSeasonTournament.startDate} 〜 {state.preSeasonTournament.endDate} · {tx('勝点→得失点差→総得点→直接対決', 'Pts → GD → GF → H2H', 'Pts → DG → GF → Enfrentamiento')}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
                    {tx('優勝賞金', 'Winner Prize', 'Premio Campeón')} €{(state.preSeasonTournament.championPrize / 1000000).toFixed(1)}M
                  </span>
                </div>
              </div>

              {state.preSeasonTournament.stage === 'completed' && (
                <div className="rounded-2xl bg-blue-950/25 border border-blue-500/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-emerald-300 text-sm">
                      🏆 {tx('優勝', 'Winner', 'Campeón')}: {tr(state.clubs[state.preSeasonTournament.championClubId || '']?.name || '')} ／ {tx('準優勝', 'Runner-up', 'Subcampeón')}: {tr(state.clubs[state.preSeasonTournament.runnerUpClubId || '']?.name || '')}
                    </div>
                    <div className="text-slate-300 mt-1">
                      {tx('自クラブ結果', 'Your Result', 'Tu Resultado')}: <strong className="text-amber-300">{tr(state.preSeasonTournament.userFinalPlacement || '')}</strong> · {tx('確定報酬', 'Prize Earned', 'Premio')} €{(state.preSeasonTournament.prizeAwarded / 1000000).toFixed(2)}M
                    </div>
                  </div>
                  <div className="font-mono text-slate-200">
                    {tx('移籍予算', 'Budget', 'Presupuesto')}: €{(state.preSeasonTournament.budgetBefore / 1000000).toFixed(1)}M → €{(state.preSeasonTournament.budgetAfter / 1000000).toFixed(1)}M
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {state.preSeasonTournament.groups.map(grp => (
                  <div key={grp.groupId} className="rounded-2xl bg-[#0e1420]/85 border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#0b0f17] border-b border-white/[0.08] flex items-center justify-between text-xs font-bold">
                      <span className="text-white">{tr(grp.groupName)} ({tx('3試合制', '3 matches', '3 partidos')})</span>
                      <span className="text-emerald-400">{tx('1位 → 決勝進出', '1st → Final', '1.º → Final')}</span>
                    </div>
                    <table className="w-full text-xs text-left">
                      <thead className="text-slate-500 font-mono border-b border-white/[0.08]">
                        <tr>
                          <th className="py-2 px-2 text-center">#</th>
                          <th className="py-2 px-2">{tx('クラブ', 'Club', 'Club')}</th>
                          <th className="py-2 px-1.5 text-center">{tx('試', 'P', 'PJ')}</th>
                          <th className="py-2 px-1.5 text-center">{tx('勝', 'W', 'G')}</th>
                          <th className="py-2 px-1.5 text-center">{tx('分', 'D', 'E')}</th>
                          <th className="py-2 px-1.5 text-center">{tx('負', 'L', 'P')}</th>
                          <th className="py-2 px-1.5 text-center">{tx('差', 'GD', 'DG')}</th>
                          <th className="py-2 px-2 text-center text-white">{tx('勝点', 'Pts', 'Pts')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {grp.standings.map((row, idx) => (
                          <tr key={row.clubId} className={idx === 0 ? 'bg-emerald-950/25 text-emerald-200' : 'text-slate-300'}>
                            <td className="py-2 px-2 text-center font-mono font-bold">{idx + 1}</td>
                            <td className="py-2 px-2 font-semibold truncate max-w-[140px]">
                              {row.clubName}
                              {row.clubId === state.userClubId && <span className="ml-1 text-[10px] text-emerald-400">({tx('自', 'You', 'Tú')})</span>}
                            </td>
                            <td className="py-2 px-1.5 text-center font-mono">{row.played}</td>
                            <td className="py-2 px-1.5 text-center font-mono">{row.won}</td>
                            <td className="py-2 px-1.5 text-center font-mono">{row.drawn}</td>
                            <td className="py-2 px-1.5 text-center font-mono">{row.lost}</td>
                            <td className="py-2 px-1.5 text-center font-mono">{row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}</td>
                            <td className="py-2 px-2 text-center font-mono font-black text-white">{row.points}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-6 text-center text-xs text-slate-400">
              {tx(
                '今シーズンのサマーツアーは未参加または開始前です。ホーム画面の招待状（毎年7月）から参戦できます。',
                'You have not joined this season\'s Summer Tour yet. Accept the invitation on the Home tab each July.',
                'Aún no participas en la Gira de Verano de esta temporada. Acepta la invitación en Inicio en julio.'
              )}
            </div>
          )}

          {Array.isArray(state.preSeasonHistory) && state.preSeasonHistory.length > 0 && (
            <div className="bg-[#121926] border border-white/[0.08] rounded-2xl p-5 space-y-3">
              <h4 className="text-xs font-bold text-slate-200">{tx('歴代サマーツアー戦績・獲得賞金履歴', 'Summer Tour History & Prizes', 'Historial de Giras de Verano')}</h4>
              <div className="divide-y divide-slate-800 text-xs">
                {state.preSeasonHistory.map((h, i) => (
                  <div key={`${h.seasonYear}_${h.tournamentId}_${i}`} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-amber-300 font-bold">{h.seasonYear} · {tr(h.name)}</span>
                    <span className="text-slate-300">{tx('優勝', 'Winner', 'Campeón')}: <strong className="text-white">{h.championClubName}</strong></span>
                    <span className="text-slate-300">
                      {tx('成績', 'Finish', 'Puesto')}: <strong className="text-emerald-400">{tr(h.userPlacement)}</strong> (€{(h.prizeAwarded / 1000000).toFixed(2)}M)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW MODE 3: LEAGUE FIXTURES & RESULTS */}
      {viewMode === 'fixtures' && (
        <div className="space-y-4">
          {((state.internationalWindows && state.internationalWindows.length > 0) ||
            (state.nationalFixtures && state.nationalFixtures.length > 0)) && (
            <div className="bg-[#121926] border border-sky-500/30 rounded-2xl overflow-hidden shadow-xl">
              <div className="p-4 bg-[#0e1420]/65 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-sky-300 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-sky-400" />
                  <span>{tx('国際Aマッチウィーク・代表戦スケジュール', 'International Break & National Team Schedule', 'Parón Internacional y Selecciones')}</span>
                </span>
                <span className="text-xs text-slate-400 font-mono tabular-nums">
                  {tx('代表戦期間中は国内リーグ・カップ戦が休止します', 'Domestic clubs pause during international windows', 'Las ligas paran durante fechas FIFA')}
                </span>
              </div>

              {state.internationalWindows && state.internationalWindows.length > 0 && (
                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 border-b border-white/[0.07]">
                  {state.internationalWindows.slice(0, 4).map(win => {
                    const isCurrentWin = state.currentDate >= win.startDate && state.currentDate <= win.endDate;
                    return (
                      <div
                        key={win.id}
                        className={`p-3 rounded-xl border text-xs ${
                          isCurrentWin
                            ? 'bg-sky-950/40 border-sky-500/50 text-sky-100'
                            : 'bg-[#0e1420]/75 border-white/[0.08] text-slate-300'
                        }`}
                      >
                        <div className="font-bold text-white truncate">{tr(win.label)}</div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                          {fmtDate(win.startDate)} 〜 {fmtDate(win.endDate)}
                        </div>
                        <div className="text-[10px] text-sky-300 mt-1">
                          {tx(`招集上限 ${win.maxSquadSize}名`, `Max Squad ${win.maxSquadSize}`, `Máx ${win.maxSquadSize} conv.`)} · {isCurrentWin ? tx('現在開催中', 'Active', 'En curso') : tx('予定', 'Scheduled', 'Programado')}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {state.nationalFixtures && state.nationalFixtures.length > 0 && (
                <div className="divide-y divide-slate-800/60 max-h-[320px] overflow-y-auto">
                  {state.nationalFixtures.map(nf => {
                    const isUserNt =
                      state.nationalManager?.status === 'active' &&
                      (nf.isUserMatch ||
                        nf.homeNationCode === state.nationalManager.activeNationCode ||
                        nf.awayNationCode === state.nationalManager.activeNationCode);
                    return (
                      <div
                        key={nf.id}
                        className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isUserNt ? 'bg-sky-950/20' : 'hover:bg-slate-800/20'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                          <Globe className="w-3.5 h-3.5 text-sky-400" />
                          <span>{fmtDate(nf.date)}</span>
                          <span className="text-slate-600">·</span>
                          <span className="text-sky-300 font-semibold">{localizeComp(nf.competitionName)}</span>
                        </div>
                        <div className="flex items-center justify-center gap-3 text-xs font-bold">
                          <span className="text-white text-right min-w-[110px] truncate">{tr(nf.homeClubName)}</span>
                          <div className="bg-[#0b0f17] px-3 py-1 rounded-lg border border-white/[0.08] font-mono text-sm tabular-nums">
                            {nf.status === 'finished' ? `${nf.homeScore} - ${nf.awayScore}` : 'VS'}
                          </div>
                          <span className="text-white text-left min-w-[110px] truncate">{tr(nf.awayClubName)}</span>
                        </div>
                        <div className="flex items-center justify-end">
                          {nf.status === 'finished' ? (
                            <span className="text-[11px] text-emerald-400 font-semibold">{tx('試合終了', 'FT', 'Finalizado')}</span>
                          ) : isUserNt ? (
                            <button
                              type="button"
                              onClick={() => onOpenMatch(nf)}
                              className="px-3 py-1.5 min-h-[36px] rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              {tx('代表戦へ', 'Manage Match', 'Jugar Partido')}
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-500">{tx('未消化', 'Scheduled', 'Pendiente')}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="bg-[#121926] border border-white/[0.08] rounded-2xl overflow-hidden shadow-xl">
            <div className="p-4 bg-[#0e1420]/65 border-b border-white/[0.08] flex items-center justify-between">
              <span className="text-sm font-bold text-slate-200">
                {localizeComp(selectedLeague)} {tx('対戦カード・試合結果', 'Fixtures & Results', 'Calendario y Resultados')}
              </span>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {tx(`全${leagueFixtures.length}試合`, `${leagueFixtures.length} Matches`, `${leagueFixtures.length} Partidos`)}
              </span>
            </div>

            <div className="divide-y divide-slate-800/60 max-h-[600px] overflow-y-auto">
              {leagueFixtures.map(f => {
                const home = state.clubs[f.homeClubId];
                const away = state.clubs[f.awayClubId];
                const isUserMatch = Boolean(state.userClubId) && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId);

                return (
                  <div
                    key={f.id}
                    className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isUserMatch ? 'bg-slate-800/40' : 'hover:bg-slate-800/20'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{fmtDate(f.date)}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-300 font-semibold">{localizeComp(f.competitionName)}</span>
                    </div>

                    {/* Teams and score */}
                    <div className="flex items-center justify-center gap-4 text-xs font-bold">
                      <span className={`text-right w-36 truncate ${state.userClubId && f.homeClubId === state.userClubId ? 'text-emerald-400 font-black' : 'text-white'}`}>
                        {tr(home?.name || '')}
                      </span>
                      <div className="bg-[#0b0f17] px-3 py-1 rounded-lg border border-white/[0.08] font-mono text-sm tabular-nums">
                        {f.status === 'finished' ? (
                          <span>{f.homeScore} - {f.awayScore}</span>
                        ) : (
                          <span className="text-slate-500 text-xs">VS</span>
                        )}
                      </div>
                      <span className={`text-left w-36 truncate ${state.userClubId && f.awayClubId === state.userClubId ? 'text-emerald-400 font-black' : 'text-white'}`}>
                        {tr(away?.name || '')}
                      </span>
                    </div>

                    {/* Action / Status */}
                    <div className="flex items-center justify-end gap-2">
                      {f.status === 'finished' ? (
                        <span className="text-[11px] text-slate-500 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          <span>{tx('試合終了', 'Full Time', 'Finalizado')}</span>
                        </span>
                      ) : isUserMatch ? (
                        <button
                          type="button"
                          onClick={() => onOpenMatch(f)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-sm cursor-pointer whitespace-nowrap"
                        >
                          {tx('試合へ', 'Play', 'Jugar')}
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{tx('未消化', 'Scheduled', 'Pendiente')}</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
