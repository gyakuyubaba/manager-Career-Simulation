import {
  Club,
  FormationName,
  GameWorldState,
  LeagueBestXiSnapshot,
  LeagueKey,
  Player,
  Position,
  SeasonSummaryAwardPlayer,
  StandingsRow
} from '../types/game';
import { calculatePlayerPositionProficiency } from '../data/playerPositionsHelper';
import { FORMATION_TEMPLATES } from './tacticsEngine';

export interface BestXiLeagueMeta {
  key: LeagueKey;
  labelJa: string;
  labelEn: string;
  labelEs: string;
  shortJa: string;
}

export const ALL_BEST_XI_LEAGUES: BestXiLeagueMeta[] = [
  { key: 'j1-league', labelJa: '明治安田J1リーグ', labelEn: 'J1 League', labelEs: 'J1 League', shortJa: 'J1' },
  { key: 'j2-league', labelJa: '明治安田J2リーグ', labelEn: 'J2 League', labelEs: 'J2 League', shortJa: 'J2' },
  { key: 'j3-league', labelJa: '明治安田J3リーグ', labelEn: 'J3 League', labelEs: 'J3 League', shortJa: 'J3' },
  { key: 'premier-league', labelJa: 'プレミアリーグ', labelEn: 'Premier League', labelEs: 'Premier League', shortJa: 'プレミア' },
  { key: 'laliga', labelJa: 'ラ・リーガ', labelEn: 'LaLiga', labelEs: 'LaLiga', shortJa: 'ラ・リーガ' },
  { key: 'bundesliga', labelJa: 'ブンデスリーガ', labelEn: 'Bundesliga', labelEs: 'Bundesliga', shortJa: 'ブンデス' },
  { key: 'serie-a', labelJa: 'セリエA', labelEn: 'Serie A', labelEs: 'Serie A', shortJa: 'セリエA' },
  { key: 'ligue-1', labelJa: 'リーグ・アン', labelEn: 'Ligue 1', labelEs: 'Ligue 1', shortJa: 'リーグ・アン' },
  { key: 'super-lig', labelJa: 'トルコ・スュペル・リグ', labelEn: 'Süper Lig', labelEs: 'Süper Lig', shortJa: 'トルコ' },
  { key: 'primeira-liga', labelJa: 'リーガ・ポルトガル', labelEn: 'Liga Portugal', labelEs: 'Liga Portugal', shortJa: 'ポルトガル' },
  { key: 'eredivisie', labelJa: 'エールディヴィジ', labelEn: 'Eredivisie', labelEs: 'Eredivisie', shortJa: 'オランダ' },
  { key: 'pro-league', labelJa: 'ベルギー・プロ・リーグ', labelEn: 'Belgian Pro League', labelEs: 'Pro League', shortJa: 'ベルギー' },
  { key: 'championship', labelJa: 'EFLチャンピオンシップ', labelEn: 'Championship', labelEs: 'Championship', shortJa: '英2部' },
  { key: 'segunda-division', labelJa: 'セグンダ・ディビシオン', labelEn: 'LaLiga 2', labelEs: 'Segunda División', shortJa: '西2部' },
  { key: '2-bundesliga', labelJa: '2. ブンデスリーガ', labelEn: '2. Bundesliga', labelEs: '2. Bundesliga', shortJa: '独2部' },
  { key: 'serie-b', labelJa: 'セリエB', labelEn: 'Serie B', labelEs: 'Serie B', shortJa: '伊2部' },
  { key: 'ligue-2', labelJa: 'リーグ・ドゥ', labelEn: 'Ligue 2', labelEs: 'Ligue 2', shortJa: '仏2部' }
];

export interface BestXiCandidate {
  player: Player;
  appearances: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  avgRating: number;
  bonus?: number;
}

const AUTO_BEST_XI_FORMATIONS: FormationName[] = [
  '4-3-3',
  '4-2-3-1',
  '4-4-2',
  '3-4-2-1',
  '3-5-2',
  '5-3-2'
];

const FALLBACK_POSITIONS: Record<Position, Position[]> = {
  GK: ['GK'],
  CB: ['CB', 'CDM', 'RB', 'LB'],
  LB: ['LB', 'LWB', 'LM', 'CB', 'RB'],
  RB: ['RB', 'RWB', 'RM', 'CB', 'LB'],
  LWB: ['LWB', 'LB', 'LM', 'LW', 'CB'],
  RWB: ['RWB', 'RB', 'RM', 'RW', 'CB'],
  CDM: ['CDM', 'CM', 'CB', 'CAM'],
  CM: ['CM', 'CDM', 'CAM', 'RM', 'LM'],
  CAM: ['CAM', 'CM', 'CF', 'ST', 'RM', 'LM'],
  LM: ['LM', 'LW', 'LWB', 'LB', 'CM', 'CAM'],
  RM: ['RM', 'RW', 'RWB', 'RB', 'CM', 'CAM'],
  LW: ['LW', 'LM', 'ST', 'CF', 'CAM', 'RW'],
  RW: ['RW', 'RM', 'ST', 'CF', 'CAM', 'LW'],
  CF: ['CF', 'ST', 'CAM', 'LW', 'RW'],
  ST: ['ST', 'CF', 'LW', 'RW', 'CAM']
};

function scoreCandidate(c: BestXiCandidate): number {
  const ratingTerm = c.avgRating > 0 ? c.avgRating * 10 : c.player.ovr * 0.88;
  const appBonus = Math.min(8, c.appearances * 0.22);
  return (
    ratingTerm +
    appBonus +
    c.goals * 1.45 +
    c.assists * 1.05 +
    c.cleanSheets * 0.7 +
    (c.bonus || 0)
  );
}

function freezeAwardPlayer(
  c: BestXiCandidate,
  clubs: Record<string, Club>,
  slotPosition: Position,
  isMvp: boolean
): SeasonSummaryAwardPlayer {
  const p = c.player;
  return {
    playerId: p.id,
    playerName: p.name,
    clubId: p.clubId,
    clubName: clubs[p.clubId]?.name || p.clubId,
    position: p.position,
    slotPosition,
    shirtNumber: p.shirtNumber,
    isMvp,
    ovr: p.ovr,
    appearances: c.appearances,
    goals: c.goals,
    assists: c.assists,
    cleanSheets: c.cleanSheets,
    avgRating: c.avgRating
  };
}

function assignPlayersToFormation(
  candidates: BestXiCandidate[],
  formation: FormationName
): { assignments: Array<{ slotPosition: Position; cand: BestXiCandidate }>; totalScore: number } {
  const template = FORMATION_TEMPLATES[formation] || FORMATION_TEMPLATES['4-3-3'];
  const sorted = [...candidates].sort((a, b) => scoreCandidate(b) - scoreCandidate(a) || b.player.ovr - a.player.ovr);

  // Assign GK slot first, then strict natural positions, keeping original template index order
  const picked = new Set<string>();
  const slotResults: Array<{ slotPosition: Position; cand: BestXiCandidate } | null> = new Array(template.length).fill(null);

  // Build slot order: GK first, then CBs, then fullbacks/wingbacks, then strikers, then midfielders
  const slotPriority = (pos: Position): number => {
    if (pos === 'GK') return 0;
    if (pos === 'CB') return 1;
    if (pos === 'LB' || pos === 'RB' || pos === 'LWB' || pos === 'RWB') return 2;
    if (pos === 'ST' || pos === 'CF') return 3;
    if (pos === 'LW' || pos === 'RW') return 4;
    return 5;
  };
  const order = template
    .map((slot, idx) => ({ idx, pos: slot.position, pri: slotPriority(slot.position) }))
    .sort((a, b) => a.pri - b.pri || a.idx - b.idx);

  let totalScore = 0;

  // Pass 1: exact natural position match (or GK strict)
  for (const entry of order) {
    if (slotResults[entry.idx]) continue;
    const match = sorted.find(c => !picked.has(c.player.id) && c.player.position === entry.pos);
    if (match) {
      picked.add(match.player.id);
      slotResults[entry.idx] = { slotPosition: entry.pos, cand: match };
      totalScore += scoreCandidate(match) + 6;
    }
  }

  // Pass 2: high proficiency secondary position (>= 0.85) or compatible fallback group
  for (const entry of order) {
    if (slotResults[entry.idx]) continue;
    const fallbacks = FALLBACK_POSITIONS[entry.pos] || [entry.pos];
    let best: BestXiCandidate | null = null;
    let bestVal = -Infinity;
    for (const c of sorted) {
      if (picked.has(c.player.id)) continue;
      if (entry.pos === 'GK' && c.player.position !== 'GK') continue;
      if (entry.pos !== 'GK' && c.player.position === 'GK') continue;
      const prof = calculatePlayerPositionProficiency(c.player, entry.pos);
      const isFallback = fallbacks.includes(c.player.position);
      if (!isFallback && prof < 0.78) continue;
      const val = scoreCandidate(c) + (prof * 10) + (isFallback ? 2 : 0);
      if (val > bestVal) {
        bestVal = val;
        best = c;
      }
    }
    if (best) {
      picked.add(best.player.id);
      slotResults[entry.idx] = { slotPosition: entry.pos, cand: best };
      const prof = calculatePlayerPositionProficiency(best.player, entry.pos);
      totalScore += scoreCandidate(best) + prof * 4;
    }
  }

  // Pass 3: guaranteed fill so 11 slots are always occupied when >=11 candidates exist
  for (const entry of order) {
    if (slotResults[entry.idx]) continue;
    const anyLeft = sorted.find(c => !picked.has(c.player.id) && (entry.pos === 'GK' || c.player.position !== 'GK'))
      || sorted.find(c => !picked.has(c.player.id));
    if (anyLeft) {
      picked.add(anyLeft.player.id);
      slotResults[entry.idx] = { slotPosition: entry.pos, cand: anyLeft };
      totalScore += scoreCandidate(anyLeft) - 10;
    }
  }

  const assignments = slotResults.filter((x): x is { slotPosition: Position; cand: BestXiCandidate } => x !== null);
  return { assignments, totalScore };
}

export function pickStrictFormationBestXi(
  candidates: BestXiCandidate[],
  clubs: Record<string, Club>,
  preferredFormation?: FormationName
): {
  formation: FormationName;
  players: SeasonSummaryAwardPlayer[];
  mvpPlayerId?: string;
  criteria: string;
} {
  // Deduplicate input candidates by player.id keeping the highest-scored entry
  const uniqueMap = new Map<string, BestXiCandidate>();
  for (const c of candidates) {
    if (!c?.player?.id) continue;
    const existing = uniqueMap.get(c.player.id);
    if (!existing || scoreCandidate(c) > scoreCandidate(existing)) {
      uniqueMap.set(c.player.id, c);
    }
  }
  const uniqueCandidates = Array.from(uniqueMap.values());

  const formationPool = preferredFormation && FORMATION_TEMPLATES[preferredFormation]
    ? [preferredFormation]
    : AUTO_BEST_XI_FORMATIONS;

  let chosenFormation: FormationName = formationPool[0] || '4-3-3';
  let bestResult = assignPlayersToFormation(uniqueCandidates, chosenFormation);

  if (formationPool.length > 1) {
    for (let i = 1; i < formationPool.length; i++) {
      const f = formationPool[i];
      const res = assignPlayersToFormation(uniqueCandidates, f);
      if (res.totalScore > bestResult.totalScore) {
        chosenFormation = f;
        bestResult = res;
      }
    }
  }

  // Pick single MVP from the selected XI by highest performance score
  let mvpPlayerId: string | undefined;
  let mvpScore = -Infinity;
  for (const item of bestResult.assignments) {
    const s = scoreCandidate(item.cand);
    if (s > mvpScore) {
      mvpScore = s;
      mvpPlayerId = item.cand.player.id;
    }
  }

  const players = bestResult.assignments.map(item =>
    freezeAwardPlayer(item.cand, clubs, item.slotPosition, item.cand.player.id === mvpPlayerId)
  );

  const criteria = preferredFormation
    ? `平均評価×10 + 得点×1.45 + アシスト×1.05 + CS×0.7 + 出場補正（${chosenFormation}固定・重複なし）`
    : `平均評価×10 + 得点×1.45 + アシスト×1.05 + CS×0.7 + 出場補正・最適布陣自動選出（${chosenFormation}・各ポジション1名）`;

  return {
    formation: chosenFormation,
    players,
    mvpPlayerId,
    criteria
  };
}

const ALL_DOMESTIC_LEAGUE_KEYS = new Set<string>(ALL_BEST_XI_LEAGUES.map(l => l.key));

export interface PlayerLeagueStatSnapshot {
  appearances: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  avgRating: number;
}

/**
 * Returns strictly domestic-league stats from `player.competitionStats[leagueKey]`.
 * Falls back to legacy `.league` if present, or sums domestic league keys when requested
 * (e.g. a player who transferred mid-season between domestic leagues).
 * Returns zeros if the player only recorded non-league matches (cups/Europe/national team).
 */
export function getPlayerLeagueStats(
  p: Player,
  leagueKey: string,
  maxLeagueApps: number,
  options?: { allowOtherDomesticLeagues?: boolean }
): PlayerLeagueStatSnapshot {
  const compStats = p.competitionStats;
  const direct = compStats?.[leagueKey] || compStats?.league;
  if (direct) {
    return {
      appearances: Math.min(maxLeagueApps, direct.appearances || 0),
      goals: direct.goals || 0,
      assists: direct.assists || 0,
      cleanSheets: direct.cleanSheets || 0,
      avgRating: direct.avgRating || p.stats?.avgRating || 0
    };
  }

  if (compStats && Object.keys(compStats).length > 0) {
    if (options?.allowOtherDomesticLeagues) {
      let apps = 0;
      let goals = 0;
      let assists = 0;
      let cs = 0;
      let weightedRating = 0;
      for (const [key, bucket] of Object.entries(compStats)) {
        if (!bucket || !ALL_DOMESTIC_LEAGUE_KEYS.has(key)) continue;
        const a = bucket.appearances || 0;
        apps += a;
        goals += bucket.goals || 0;
        assists += bucket.assists || 0;
        cs += bucket.cleanSheets || 0;
        weightedRating += (bucket.avgRating || 0) * a;
      }
      return {
        appearances: Math.min(maxLeagueApps, apps),
        goals,
        assists,
        cleanSheets: cs,
        avgRating: apps > 0 ? weightedRating / apps : 0
      };
    }
    return {
      appearances: 0,
      goals: 0,
      assists: 0,
      cleanSheets: 0,
      avgRating: 0
    };
  }

  return {
    appearances: Math.min(maxLeagueApps, p.stats?.appearances || 0),
    goals: p.stats?.goals || 0,
    assists: p.stats?.assists || 0,
    cleanSheets: p.stats?.cleanSheets || 0,
    avgRating: p.stats?.avgRating || 0
  };
}

export function buildAllLeaguesBestXi(
  state: GameWorldState,
  standingsSource?: Record<string, StandingsRow[]>
): Record<string, LeagueBestXiSnapshot> {
  const clubs = state.clubs || {};
  const players = state.players || {};
  const standings = standingsSource || state.standings || {};
  const allPlayers = Object.values(players).filter(Boolean);

  const result: Record<string, LeagueBestXiSnapshot> = {};

  for (const meta of ALL_BEST_XI_LEAGUES) {
    const rows = standings[meta.key] || [];
    const sortedRows = [...rows].sort(
      (a, b) => (b.points - a.points) || (b.goalDiff - a.goalDiff) || (b.goalsFor - a.goalsFor)
    );
    const championClubId = sortedRows[0] && (sortedRows[0].played || 0) > 0 ? sortedRows[0].clubId : undefined;

    const leagueClubIds = new Set<string>(
      rows.length > 0
        ? rows.map(r => r.clubId)
        : Object.values(clubs)
            .filter(c => c.league === meta.key)
            .map(c => c.id)
    );

    const leaguePlayers = allPlayers.filter(
      p => !p.isRetired && leagueClubIds.has(p.clubId) && clubs[p.clubId]?.league === meta.key
    );
    if (leaguePlayers.length === 0) continue;

    // Cap appearances at actual league matchdays (e.g., 38 for 20-team leagues, 34 for 18-team leagues)
    const maxLeagueApps = rows.length >= 2
      ? Math.min(38, (rows.length - 1) * 2)
      : (['bundesliga', '2-bundesliga', 'ligue-1', 'ligue-2', 'super-lig', 'eredivisie', 'pro-league', 'j1-league', 'j2-league', 'j3-league'].includes(meta.key) ? 34 : 38);

    const getLgStats = (p: Player) => getPlayerLeagueStats(p, meta.key, maxLeagueApps, { allowOtherDomesticLeagues: false });

    const strictMinApps = Math.max(10, Math.floor(maxLeagueApps * 0.35));
    const qualStrict = leaguePlayers.filter(p => getLgStats(p).appearances >= strictMinApps);
    const qualMid = qualStrict.length >= 11 ? qualStrict : leaguePlayers.filter(p => getLgStats(p).appearances >= 5);
    const activePlayers = qualMid.length >= 11 ? qualMid : leaguePlayers.filter(p => getLgStats(p).appearances > 0);
    const activeIds = new Set(activePlayers.map(p => p.id));
    const pool = activePlayers.length >= 11
      ? activePlayers
      : [
          ...activePlayers,
          ...leaguePlayers
            .filter(p => !activeIds.has(p.id))
            .sort((a, b) => b.ovr - a.ovr)
            .slice(0, Math.max(22, 11 - activePlayers.length))
        ];

    const candidates: BestXiCandidate[] = pool.map(p => {
      const st = getLgStats(p);
      return {
        player: p,
        appearances: st.appearances,
        goals: st.goals,
        assists: st.assists,
        cleanSheets: st.cleanSheets,
        avgRating: st.avgRating,
        bonus: championClubId && p.clubId === championClubId ? 3 : 0
      };
    });

    const picked = pickStrictFormationBestXi(candidates, clubs);
    result[meta.key] = {
      leagueKey: meta.key,
      leagueName: meta.labelJa,
      formation: picked.formation,
      criteria: picked.criteria,
      mvpPlayerId: picked.mvpPlayerId,
      players: picked.players
    };
  }

  return result;
}
