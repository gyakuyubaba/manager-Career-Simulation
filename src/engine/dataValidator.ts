import { Player, Club, GameWorldState, StandingsRow, MatchFixture, TeamTactics, YouthProspect, Position, PlayStyle, PlayerPersonality, PlayerCondition } from '../types/game';
import { deriveRealisticAltPositions } from '../data/playerPositionsHelper';
import { generateSingleRandomYouthProspect, generateRandomYouthAcademy } from '../data/youthGenerator';
import { isPlayerSuspendedForCompetition } from './matchEngine';
import { getPositionFitOvr } from './tacticsEngine';
import { isType2PlayerUnavailableOnDate } from './scoutEngine';

export interface IntegrityCheckResult {
  isValid: boolean;
  duplicateIds: string[];
  duplicateNames: string[];
  clubMismatches: string[];
  repairedCount: number;
  logs: string[];
}

/**
 * Shared Unicode NFD + punctuation normalization for player identity matching.
 * Prevents accented-vs-ASCII clones (e.g. Éderson vs Ederson, Šeško vs Sesko).
 */
export function normalizePlayerNameKey(name: string): string {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf\uac00-\ud7af]/g, '');
}

/**
 * Extracts normalized identity tokens including bilingual "Local (Latin)" variants
 * while keeping short 2-3 letter country disambiguators like "(ENG)" intact.
 */
export function extractNameMatchTokens(name: string): string[] {
  const trimmed = (name || '').trim();
  if (!trimmed) return [];
  const tokens = new Set<string>();
  const full = normalizePlayerNameKey(trimmed);
  if (full) tokens.add(full);

  const m = trimmed.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (m) {
    const inner = m[2].trim();
    const isShortTag = /^[A-Z0-9]{1,4}$/.test(inner);
    if (!isShortTag) {
      const t1 = normalizePlayerNameKey(m[1]);
      const t2 = normalizePlayerNameKey(inner);
      if (t1) tokens.add(t1);
      if (t2) tokens.add(t2);
    }
  }
  return Array.from(tokens);
}

/**
 * Explicitly verified distinct real-world individuals who share the exact same name.
 * Each entry maps normalized name key -> allowed distinct player IDs.
 */
export const ALLOWED_DISTINCT_HOMONYMS: Record<string, string[]> = {
  ederson: ['mci_ederson', 'atalanta_eur26_9_derson'],
  aaronramsey: ['burnley_eng26_16_aaronramse', 'cardiff_city_eng26_16_aaronramse']
};

export function areAllowedDistinctHomonyms(a: Player, b: Player): boolean {
  const aBase = normalizePlayerNameKey(a.name.replace(/\s*\([A-Z]{2,4}\)\s*$/g, ''));
  const bBase = normalizePlayerNameKey(b.name.replace(/\s*\([A-Z]{2,4}\)\s*$/g, ''));
  if (!aBase || aBase !== bBase) return false;
  const allowedIds = ALLOWED_DISTINCT_HOMONYMS[aBase];
  if (allowedIds && allowedIds.includes(a.id) && allowedIds.includes(b.id) && a.id !== b.id) {
    return true;
  }
  // Distinct football individuals with genuinely different nationalities/positions and distinct IDs
  if (aBase === 'joaopedro' && a.id !== b.id && a.nationality !== b.nationality) {
    return true;
  }
  // Distinct J.League players verified on jleague.jp with distinct jIds (different clubs & positions/birth years)
  if (
    a.id !== b.id &&
    a.clubId !== b.clubId &&
    (aBase === '田中雄大' ||
      aBase === '鈴木翔太' ||
      aBase === 'エドゥアルド' ||
      aBase === '岡健太' ||
      aBase === 'マテウスモラエス')
  ) {
    if (a.position !== b.position || (a.birthDate && b.birthDate && a.birthDate !== b.birthDate)) {
      return true;
    }
  }
  return false;
}

/**
 * 【11.1 PLAYER_DUPLICATE_CHECK (選手ID重複チェック)】
 * Checks that every playerId is 100% globally unique and no player is cloned.
 */
export function PLAYER_DUPLICATE_CHECK(
  players: Record<string, Player>
): { valid: boolean; duplicates: string[]; logs: string[] } {
  const seenIds = new Set<string>();
  const seenTokens = new Map<string, string>();
  const duplicates: string[] = [];
  const logs: string[] = [];

  for (const [id, player] of Object.entries(players)) {
    if (seenIds.has(id)) {
      duplicates.push(id);
      logs.push(`[DUPLICATE_ID] 選手ID "${id}" (${player.name}) が重複して存在します。`);
    }
    seenIds.add(id);

    const tokens = extractNameMatchTokens(player.name);
    let duplicateHit: string | undefined;
    for (const tok of tokens) {
      const existingId = seenTokens.get(tok);
      if (existingId && existingId !== id) {
        const existingPlayer = players[existingId];
        if (existingPlayer && areAllowedDistinctHomonyms(existingPlayer, player)) {
          continue;
        }
        duplicateHit = existingId;
        break;
      }
    }

    if (duplicateHit) {
      duplicates.push(id);
      logs.push(`[DUPLICATE_NAME] 同一選手 "${player.name}" が別ID (${duplicateHit} と ${id}) で重複登録されています。`);
    } else {
      for (const tok of tokens) {
        if (!seenTokens.has(tok)) {
          seenTokens.set(tok, id);
        }
      }
    }
  }

  return {
    valid: duplicates.length === 0,
    duplicates,
    logs
  };
}

/**
 * 【11.2 CLUB_MEMBERSHIP_CHECK (クラブ所属一元管理チェック)】
 * Ensures 1 player belongs to exactly 1 club and club.playerIds matches player.currentClubId.
 */
export function CLUB_MEMBERSHIP_CHECK(
  players: Record<string, Player>,
  clubs: Record<string, Club>
): { valid: boolean; mismatches: string[]; logs: string[] } {
  const mismatches: string[] = [];
  const logs: string[] = [];
  const playerClubOwnership = new Map<string, string>();

  // Check clubs' playerIds lists
  for (const [cId, club] of Object.entries(clubs)) {
    club.playerIds.forEach(pId => {
      if (playerClubOwnership.has(pId)) {
        mismatches.push(pId);
        logs.push(`[MULTI_CLUB_MEMBERSHIP] 選手ID "${pId}" がクラブ "${playerClubOwnership.get(pId)}" と "${cId}" の両方に二重所属しています。`);
      } else {
        playerClubOwnership.set(pId, cId);
      }
    });
  }

  // Check players' clubId vs club.playerIds
  for (const [pId, p] of Object.entries(players)) {
    if (p.clubId === 'free_agent') {
      continue; // Free agents are valid without fixed club squad registration
    }
    if (!clubs[p.clubId]) {
      mismatches.push(pId);
      logs.push(`[INVALID_CLUB] 選手 "${p.name}" (${pId}) が存在しないクラブ "${p.clubId}" に所属しています。`);
    } else {
      const club = clubs[p.clubId];
      if (!club.playerIds.includes(pId)) {
        mismatches.push(pId);
        logs.push(`[ROSTER_MISSING] 選手 "${p.name}" (${pId}) が所属クラブ "${club.name}" の名簿に登録されていません。`);
      }
    }
  }

  return {
    valid: mismatches.length === 0,
    mismatches,
    logs
  };
}

/**
 * 【Requirement 5 & TEST 13】PLAYER_DATABASE_INTEGRITY_CHECK
 * - 重複playerId
 * - 同一人物の重複
 * - 複数クラブ所属
 * - 存在しないクラブ
 * - 存在しないポジション
 */
export function PLAYER_DATABASE_INTEGRITY_CHECK(
  players: Record<string, Player>,
  clubs: Record<string, Club>
): {
  valid: boolean;
  errors: string[];
  totalPlayers: number;
  averagePerClub: number;
} {
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const playerInMultipleClubs = new Map<string, string>();
  const VALID_POSITIONS: string[] = ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'CF'];

  // Check clubs rosters
  for (const [cId, club] of Object.entries(clubs)) {
    const clubPlayerIds = club.playerIds || [];
    clubPlayerIds.forEach(pId => {
      if (playerInMultipleClubs.has(pId)) {
        errors.push(`[複数クラブ所属] 選手ID "${pId}" がクラブ "${playerInMultipleClubs.get(pId)}" と "${cId}" に二重登録されています。`);
      } else {
        playerInMultipleClubs.set(pId, cId);
      }
    });
  }

  // Check players
  for (const [pId, p] of Object.entries(players)) {
    // 1. Duplicate playerId check
    if (seenIds.has(pId)) {
      errors.push(`[重複playerId] ID "${pId}" が重複しています。`);
    }
    seenIds.add(pId);

    // 2. Non-existent club
    if (p.clubId === 'free_agent') {
      continue; // Free agents are valid
    }
    if (!p.clubId || !clubs[p.clubId]) {
      errors.push(`[存在しないクラブ] 選手 "${p.name}" (${pId}) の所属先 "${p.clubId}" が存在しません。`);
    } else {
      const club = clubs[p.clubId];
      if (!club.playerIds.includes(pId)) {
        errors.push(`[名簿不一致] 選手 "${p.name}" (${pId}) が所属クラブ "${club.name}" の名簿に含まれていません。`);
      }
    }

    // 3. Valid position check
    if (!p.position || !VALID_POSITIONS.includes(p.position)) {
      errors.push(`[存在しないポジション] 選手 "${p.name}" (${pId}) のポジション "${p.position}" が不正です。`);
    }
  }

  const totalPlayers = Object.keys(players).length;
  const clubCount = Object.keys(clubs).length || 1;
  const averagePerClub = Math.round(totalPlayers / clubCount);

  return {
    valid: errors.length === 0,
    errors,
    totalPlayers,
    averagePerClub
  };
}

/**
 * 【11.3 INJURY_ELIGIBILITY_CHECK (怪我選手・出場資格チェック)】
 * Checks that no injured player is in starters or bench.
 */
export function INJURY_ELIGIBILITY_CHECK(
  tactics: TeamTactics,
  players: Record<string, Player>,
  currentDate?: string
): { valid: boolean; violations: string[]; logs: string[] } {
  const violations: string[] = [];
  const logs: string[] = [];

  const starterIds = tactics.lineup.starters.map(s => s.playerId);
  const benchIds = tactics.lineup.bench;

  starterIds.forEach(id => {
    const p = players[id];
    if (p) {
      const isInjured = p.injuryStatus === 'INJURED' || p.injury?.isInjured;
      const isBeforeReturn = currentDate && p.injuryReturnDate && p.injuryReturnDate > currentDate;
      if (isInjured || isBeforeReturn) {
        violations.push(id);
        logs.push(`[INJURY_VIOLATION_STARTER] 負傷中の選手 "${p.name}" (${id}) がスタメンに登録されています。`);
      }
      if (p.suspension?.isSuspended) {
        violations.push(id);
        logs.push(`[SUSPENSION_VIOLATION] 出場停止中の選手 "${p.name}" (${id}) がスタメンに登録されています。`);
      }
    }
  });

  benchIds.forEach(id => {
    const p = players[id];
    if (p) {
      const isInjured = p.injuryStatus === 'INJURED' || p.injury?.isInjured;
      const isBeforeReturn = currentDate && p.injuryReturnDate && p.injuryReturnDate > currentDate;
      if (isInjured || isBeforeReturn) {
        violations.push(id);
        logs.push(`[INJURY_VIOLATION_BENCH] 負傷中の選手 "${p.name}" (${id}) がベンチに登録されています。`);
      }
      if (p.suspension?.isSuspended) {
        violations.push(id);
        logs.push(`[SUSPENSION_VIOLATION_BENCH] 出場停止中の選手 "${p.name}" (${id}) がベンチに登録されています。`);
      }
    }
  });

  return {
    valid: violations.length === 0,
    violations,
    logs
  };
}

/**
 * 【11.4 MATCH_RESULT_CHECK (試合結果反映チェック)】
 * Verifies that all finished matches are properly applied to the world.
 */
export function MATCH_RESULT_CHECK(
  fixtures: MatchFixture[]
): { valid: boolean; unreflectedCount: number; logs: string[] } {
  const logs: string[] = [];
  let unreflectedCount = 0;

  fixtures.forEach(f => {
    if (f.status === 'finished') {
      if (f.homeScore === undefined || f.awayScore === undefined) {
        unreflectedCount++;
        logs.push(`[RESULT_MISSING] 終了済み試合 "${f.id}" にスコアが記録されていません。`);
      }
    }
  });

  return {
    valid: unreflectedCount === 0,
    unreflectedCount,
    logs
  };
}

/**
 * 【11.5 STANDINGS_CHECK (順位表整合性チェック)】
 * Ensures points = won*3 + drawn and goalDiff = GF - GA.
 */
export function STANDINGS_CHECK(
  standings: Record<string, StandingsRow[]>
): { valid: boolean; discrepancies: string[]; logs: string[] } {
  const discrepancies: string[] = [];
  const logs: string[] = [];

  for (const [leagueKey, rows] of Object.entries(standings)) {
    rows.forEach(r => {
      const calcPoints = (r.won * 3) + r.drawn;
      if (r.points !== calcPoints) {
        discrepancies.push(r.clubId);
        logs.push(`[STANDINGS_MATH_ERROR] ${leagueKey}の${r.clubName}: 勝ち点記録値(${r.points})と計算値(${calcPoints})が一致しません。`);
      }
      if (r.goalsFor - r.goalsAgainst !== r.goalDiff) {
        discrepancies.push(r.clubId);
        logs.push(`[STANDINGS_GD_ERROR] ${r.clubName}: 得失点差記録値(${r.goalDiff})と計算値(${r.goalsFor - r.goalsAgainst})が一致しません。`);
      }
      if (r.played !== (r.won + r.drawn + r.lost)) {
        discrepancies.push(r.clubId);
        logs.push(`[STANDINGS_GAMES_ERROR] ${r.clubName}: 試合数(${r.played})と勝敗合計(${r.won + r.drawn + r.lost})が一致しません。`);
      }
    });
  }

  return {
    valid: discrepancies.length === 0,
    discrepancies,
    logs
  };
}

/**
 * Full master check & auto-repair system (PLAYER_DATA_INTEGRITY_CHECK)
 */
export function checkPlayerDataIntegrity(
  players: Record<string, Player>,
  clubs: Record<string, Club>
): { players: Record<string, Player>; clubs: Record<string, Club>; result: IntegrityCheckResult } {
  const result: IntegrityCheckResult = {
    isValid: true,
    duplicateIds: [],
    duplicateNames: [],
    clubMismatches: [],
    repairedCount: 0,
    logs: []
  };

  const cleanPlayers: Record<string, Player> = {};
  const seenCanonical = new Map<string, string>();

  for (const [pId, player] of Object.entries(players)) {
    if (!player || !player.id || !player.name) continue;

    // Strict Diogo Jota filter
    if (player.name.toLowerCase().includes('diogo jota') || player.id.includes('jota')) {
      result.logs.push(`[INTEGRITY] Removed excluded player: ${player.name} (${player.id})`);
      result.repairedCount++;
      continue;
    }

    const tokens = extractNameMatchTokens(player.name);
    let duplicateExistingId: string | undefined;

    for (const tok of tokens) {
      const existingId = seenCanonical.get(tok);
      if (existingId && cleanPlayers[existingId]) {
        if (areAllowedDistinctHomonyms(cleanPlayers[existingId], player)) {
          continue;
        }
        duplicateExistingId = existingId;
        break;
      }
    }

    if (duplicateExistingId) {
      result.duplicateNames.push(player.name);
      result.logs.push(`[DUPLICATE DETECTED] Duplicate player found: "${player.name}" (${duplicateExistingId} vs ${player.id}). Eliminating duplicate clone.`);
      result.repairedCount++;
      continue;
    }

    let assignedId = player.id;
    if (cleanPlayers[assignedId]) {
      result.duplicateIds.push(assignedId);
      assignedId = `${assignedId}_fixed_${Date.now()}`;
      result.repairedCount++;
    }

    const targetClubId = player.clubId || 'free_agent';
    const validClubId = targetClubId === 'free_agent' 
      ? 'free_agent' 
      : (clubs[targetClubId] ? targetClubId : 'free_agent');

    const resolvedAltPositions = (player.altPositions && player.altPositions.length > 0)
      ? player.altPositions
      : deriveRealisticAltPositions(player.position, player.preferredFoot, player.playstyle, player.name);

    const normalizedPlayer: Player = {
      ...player,
      id: assignedId,
      clubId: validClubId,
      currentClubId: validClubId,
      altPositions: resolvedAltPositions,
      squadStatus: player.squadStatus || 'OUT_OF_SQUAD',
      injuryStatus: (player.injury?.isInjured || player.injuryStatus === 'INJURED') ? 'INJURED' : 'HEALTHY'
    };

    cleanPlayers[assignedId] = normalizedPlayer;
    for (const tok of tokens) {
      if (!seenCanonical.has(tok)) {
        seenCanonical.set(tok, assignedId);
      }
    }
  }

  const cleanClubs: Record<string, Club> = {};
  for (const [cId, club] of Object.entries(clubs)) {
    cleanClubs[cId] = {
      ...club,
      playerIds: []
    };
  }

  for (const p of Object.values(cleanPlayers)) {
    if (cleanClubs[p.clubId]) {
      if (!cleanClubs[p.clubId].playerIds.includes(p.id)) {
        cleanClubs[p.clubId].playerIds.push(p.id);
      }
    }
  }

  result.isValid = result.duplicateIds.length === 0 && result.duplicateNames.length === 0;

  return {
    players: cleanPlayers,
    clubs: cleanClubs,
    result
  };
}

/**
 * PLAYER_ELIGIBILITY_CHECK & Auto Replacement
 * Priority:
 * 1. Exact same position on bench
 * 2. Adaptable position on bench
 * 3. Suitable reserve player
 * 4. Leave vacant if no suitable player and notify user
 */
export function autoReplaceIneligiblePlayers(
  starters: string[],
  bench: string[],
  clubId: string,
  players: Record<string, Player>,
  currentDate?: string,
  competition?: string,
  unavailablePlayerIds?: Set<string>,
  options?: { isNationalMatch?: boolean; eligiblePoolIds?: Set<string>; maxBenchSize?: number }
): { starters: string[]; bench: string[]; replacedCount: number; vacantCount: number } {
  const currentStarterIds = [...starters];
  let currentBenchIds = [...bench];
  let replacedCount = 0;
  let vacantCount = 0;

  const isEligibleMembership = (p: Player): boolean => {
    if (options?.eligiblePoolIds && options.eligiblePoolIds.size > 0) {
      return options.eligiblePoolIds.has(p.id);
    }
    if (options?.isNationalMatch) {
      return true;
    }
    return p.clubId === clubId;
  };

  const clubPlayers = Object.values(players).filter(p => p && isEligibleMembership(p));

  const isEligible = (p: Player | undefined): boolean => {
    if (!p) return false;
    if (!isEligibleMembership(p)) return false;
    if (p.injury?.isInjured || p.injuryStatus === 'INJURED') return false;
    if (currentDate && p.injuryReturnDate && p.injuryReturnDate > currentDate) return false;
    if (isPlayerSuspendedForCompetition(p, competition).isSuspended) return false;
    if (p.isType2Registered && isType2PlayerUnavailableOnDate(p, currentDate)) return false;
    if (unavailablePlayerIds?.has(p.id)) return false;
    if (!options?.isNationalMatch && p.isLoaned && p.loanClubId && p.loanClubId !== clubId) return false;
    return true;
  };

  const COND_SCORE: Record<PlayerCondition, number> = {
    pink: 6,
    red: 3,
    yellow: 0,
    cyan: -3,
    purple: -7,
  };

  const scoreReplacementCandidate = (p: Player, targetPos: Position): number => {
    if (targetPos === 'GK' && p.position !== 'GK') return -99999;
    if (targetPos !== 'GK' && p.position === 'GK') return -99999;
    const fit = getPositionFitOvr(p, targetPos);
    const exactBonus = p.position === targetPos ? 12 : p.altPositions?.includes(targetPos) ? 6 : 0;
    const fatiguePenalty = (p.fatigue || 0) * 0.14;
    const condBonus = COND_SCORE[p.condition] ?? 0;
    return fit.effectiveOvr + exactBonus + condBonus - fatiguePenalty - fit.penalty * 2;
  };

  const poolCandidates = (excludeIds: Set<string>, targetPos: Position): Player[] => {
    const isGkSlot = targetPos === 'GK';
    return clubPlayers
      .filter(p => !excludeIds.has(p.id) && isEligible(p) && (isGkSlot ? p.position === 'GK' : p.position !== 'GK'))
      .sort((a, b) => scoreReplacementCandidate(b, targetPos) - scoreReplacementCandidate(a, targetPos));
  };

  // 1. Replace ineligible starters using full multi-factor scoring (fit + OVR + condition + fatigue)
  const usedIds = new Set<string>();
  currentStarterIds.forEach((pId, idx) => {
    const p = players[pId];
    if (p && isEligible(p)) {
      usedIds.add(pId);
    } else {
      currentStarterIds[idx] = '';
    }
  });

  currentStarterIds.forEach((pId, idx) => {
    if (pId) return;
    const origId = starters[idx];
    const origP = players[origId];
    const isGkSlot = idx === 0 || origP?.position === 'GK';
    const targetPos: Position = isGkSlot ? 'GK' : (origP?.position || 'CM');

    // Prefer eligible bench player first if equally or better suited, else best eligible reserve
    const benchCands = currentBenchIds
      .map(id => players[id])
      .filter((bp): bp is Player => Boolean(bp) && !usedIds.has(bp.id) && isEligible(bp) && (isGkSlot ? bp.position === 'GK' : bp.position !== 'GK'))
      .sort((a, b) => scoreReplacementCandidate(b, targetPos) - scoreReplacementCandidate(a, targetPos));

    const reserveCands = poolCandidates(usedIds, targetPos);
    const bestBench = benchCands[0];
    const bestReserve = reserveCands[0];

    let candidate: Player | undefined;
    if (bestBench && bestReserve) {
      candidate = scoreReplacementCandidate(bestReserve, targetPos) > scoreReplacementCandidate(bestBench, targetPos) + 3
        ? bestReserve
        : bestBench;
    } else {
      candidate = bestBench || bestReserve;
    }

    if (candidate) {
      currentStarterIds[idx] = candidate.id;
      usedIds.add(candidate.id);
      currentBenchIds = currentBenchIds.filter(id => id !== candidate!.id);
      candidate.squadStatus = 'STARTING';
      if (origP) origP.squadStatus = 'OUT_OF_SQUAD';
      replacedCount++;
    } else {
      currentStarterIds[idx] = '';
      vacantCount++;
    }
  });

  // 2. Clean and fill bench strictly with eligible players (NEVER keep suspended/injured on bench)
  const cleanBench: string[] = [];
  currentBenchIds.forEach(pId => {
    if (usedIds.has(pId)) return;
    const p = players[pId];
    if (p && isEligible(p)) {
      cleanBench.push(pId);
      usedIds.add(pId);
    } else {
      if (p) p.squadStatus = 'OUT_OF_SQUAD';
      replacedCount++;
    }
  });

  const healthyReserves = clubPlayers
    .filter(p => !usedIds.has(p.id) && isEligible(p))
    .sort((a, b) => {
      // Ensure 1 GK on bench if none present yet
      const hasBenchGk = cleanBench.some(id => players[id]?.position === 'GK');
      if (!hasBenchGk) {
        if (a.position === 'GK' && b.position !== 'GK') return -1;
        if (b.position === 'GK' && a.position !== 'GK') return 1;
      }
      return (b.ovr - (b.fatigue || 0) * 0.1) - (a.ovr - (a.fatigue || 0) * 0.1);
    });

  const maxBench = options?.maxBenchSize ?? (options?.isNationalMatch ? 15 : 9);
  while (cleanBench.length < maxBench && healthyReserves.length > 0) {
    const replacement = healthyReserves.shift()!;
    replacement.squadStatus = 'BENCH';
    cleanBench.push(replacement.id);
    usedIds.add(replacement.id);
  }

  return {
    starters: currentStarterIds,
    bench: cleanBench.slice(0, maxBench),
    replacedCount,
    vacantCount
  };
}

export const PLAYER_ELIGIBILITY_CHECK = autoReplaceIneligiblePlayers;

/**
 * Requirement 1 & 2: 選手 → 選手の自由な手動入替処理
 * 対象: スタメン、ベンチ、控え、全ポジション
 * 負傷・出場停止・別クラブ・レンタル中選手は選択不可
 */
export function executePlayerReplacement(
  tactics: TeamTactics,
  players: Record<string, Player>,
  userClubId: string,
  oldPlayerId: string,
  newPlayerId: string,
  competition?: string,
  options?: { isNationalMatch?: boolean; eligiblePoolIds?: Set<string> }
): { newTactics: TeamTactics; updatedPlayers: Record<string, Player>; success: boolean; message?: string } {
  const oldPlayer = players[oldPlayerId];
  const newPlayer = players[newPlayerId];
  if (!oldPlayer || !newPlayer) {
    return { newTactics: tactics, updatedPlayers: players, success: false, message: '選手が見つかりません。' };
  }

  // Eligibility check on new replacement player
  if (options?.isNationalMatch) {
    if (options.eligiblePoolIds && options.eligiblePoolIds.size > 0 && !options.eligiblePoolIds.has(newPlayerId)) {
      return { newTactics: tactics, updatedPlayers: players, success: false, message: '招集メンバー外の選手は選択できません。' };
    }
  } else {
    if (newPlayer.clubId !== userClubId) {
      return { newTactics: tactics, updatedPlayers: players, success: false, message: '他クラブ所属の選手は選択できません。' };
    }
    if (newPlayer.isLoaned && newPlayer.loanClubId !== userClubId) {
      return { newTactics: tactics, updatedPlayers: players, success: false, message: '他クラブへレンタル中の選手は選択できません。' };
    }
  }
  if (newPlayer.injury?.isInjured || newPlayer.injuryStatus === 'INJURED') {
    return { newTactics: tactics, updatedPlayers: players, success: false, message: '負傷中の選手は選択できません。' };
  }
  const suspCheck = isPlayerSuspendedForCompetition(newPlayer, competition);
  if (suspCheck.isSuspended) {
    return { newTactics: tactics, updatedPlayers: players, success: false, message: `出場停止中の選手は選択できません。（${suspCheck.reason}）` };
  }

  const updatedPlayers = { ...players };
  const currentStarters = [...tactics.lineup.starters];
  let currentBench = [...tactics.lineup.bench];
  let currentReserves = [...(tactics.lineup.reserves || [])];

  const oldStarterIdx = currentStarters.findIndex(s => s.playerId === oldPlayerId);
  const oldBenchIdx = currentBench.indexOf(oldPlayerId);
  const newBenchIdx = currentBench.indexOf(newPlayerId);
  const newStarterIdx = currentStarters.findIndex(s => s.playerId === newPlayerId);

  // CRITICAL REQUIREMENT: Strict GK position isolation
  // 1. Both are starters: GK and outfield player can NEVER exchange positions
  if (oldStarterIdx !== -1 && newStarterIdx !== -1) {
    const isOldGk = oldPlayer.position === 'GK' || currentStarters[oldStarterIdx].position === 'GK';
    const isNewGk = newPlayer.position === 'GK' || currentStarters[newStarterIdx].position === 'GK';
    if (isOldGk !== isNewGk) {
      return { 
        newTactics: tactics, 
        updatedPlayers: players, 
        success: false, 
        message: '【GK配置制限】GKとフィールドプレイヤーのスタメン位置交換はできません。GKは正GK枠専任です。' 
      };
    }
  }

  // 2. Old player is in Starters: new player must match slot GK type
  if (oldStarterIdx !== -1) {
    const slotIsGk = currentStarters[oldStarterIdx].position === 'GK' || oldPlayer.position === 'GK';
    if (slotIsGk && newPlayer.position !== 'GK') {
      return { 
        newTactics: tactics, 
        updatedPlayers: players, 
        success: false, 
        message: '【GK配置制限】フィールドプレイヤーはGK枠には配置できません。控えGKを選択してください。' 
      };
    }
    if (!slotIsGk && newPlayer.position === 'GK') {
      return { 
        newTactics: tactics, 
        updatedPlayers: players, 
        success: false, 
        message: '【GK配置制限】GKはフィールドプレイヤー枠には配置できません。正GK枠と交代してください。' 
      };
    }
  }

  // 3. New player is in Starters: old player must match slot GK type
  if (newStarterIdx !== -1) {
    const slotIsGk = currentStarters[newStarterIdx].position === 'GK' || newPlayer.position === 'GK';
    if (slotIsGk && oldPlayer.position !== 'GK') {
      return { 
        newTactics: tactics, 
        updatedPlayers: players, 
        success: false, 
        message: '【GK配置制限】フィールドプレイヤーはGK枠には配置できません。控えGKを選択してください。' 
      };
    }
    if (!slotIsGk && oldPlayer.position === 'GK') {
      return { 
        newTactics: tactics, 
        updatedPlayers: players, 
        success: false, 
        message: '【GK配置制限】GKはフィールドプレイヤー枠には配置できません。正GK枠と交代してください。' 
      };
    }
  }

  if (oldStarterIdx !== -1) {
    // 1. Old player is in Starters
    if (newStarterIdx !== -1) {
      // Both are in starters: directly exchange their positions (e.g. ST: A, CF: B -> ST: B, CF: A)
      currentStarters[oldStarterIdx] = {
        ...currentStarters[oldStarterIdx],
        playerId: newPlayerId
      };
      currentStarters[newStarterIdx] = {
        ...currentStarters[newStarterIdx],
        playerId: oldPlayerId
      };
    } else if (newBenchIdx !== -1) {
      // New player was on bench: swap old player onto bench
      currentStarters[oldStarterIdx] = {
        ...currentStarters[oldStarterIdx],
        playerId: newPlayerId
      };
      currentBench[newBenchIdx] = oldPlayerId;
    } else {
      // New player was in reserves
      currentStarters[oldStarterIdx] = {
        ...currentStarters[oldStarterIdx],
        playerId: newPlayerId
      };
      currentBench = currentBench.filter(id => id !== newPlayerId);
      currentReserves = currentReserves.filter(id => id !== newPlayerId);
      if (currentBench.length < 9) {
        currentBench.push(oldPlayerId);
      } else {
        if (!currentReserves.includes(oldPlayerId)) currentReserves.push(oldPlayerId);
      }
    }
  } else if (oldBenchIdx !== -1) {
    // 2. Old player is on Bench
    if (newStarterIdx !== -1) {
      // New player was starting: swap starter with old bench player
      currentStarters[newStarterIdx] = {
        ...currentStarters[newStarterIdx],
        playerId: oldPlayerId
      };
      currentBench[oldBenchIdx] = newPlayerId;
    } else if (newBenchIdx !== -1) {
      // Both on bench: swap their positions
      currentBench[oldBenchIdx] = newPlayerId;
      currentBench[newBenchIdx] = oldPlayerId;
    } else {
      // New player was in reserves
      currentBench[oldBenchIdx] = newPlayerId;
      currentReserves = currentReserves.filter(id => id !== newPlayerId);
      if (!currentReserves.includes(oldPlayerId)) currentReserves.push(oldPlayerId);
    }
  } else {
    // 3. Old player is in Reserves
    if (newStarterIdx !== -1) {
      currentStarters[newStarterIdx] = {
        ...currentStarters[newStarterIdx],
        playerId: oldPlayerId
      };
      currentReserves = currentReserves.filter(id => id !== oldPlayerId);
      if (!currentReserves.includes(newPlayerId)) currentReserves.push(newPlayerId);
    } else if (newBenchIdx !== -1) {
      currentBench[newBenchIdx] = oldPlayerId;
      currentReserves = currentReserves.filter(id => id !== oldPlayerId);
      if (!currentReserves.includes(newPlayerId)) currentReserves.push(newPlayerId);
    }
  }

  // Strict de-duplication to prevent duplicate placement of any player (Requirement 2 & TEST 06)
  const starterIdSet = new Set<string>();
  const sanitizedStarters: typeof currentStarters = [];
  currentStarters.forEach(s => {
    if (!starterIdSet.has(s.playerId)) {
      starterIdSet.add(s.playerId);
      sanitizedStarters.push(s);
    }
  });

  const sanitizedBench = currentBench.filter(id => !starterIdSet.has(id));
  const uniqueBench = Array.from(new Set(sanitizedBench)).slice(0, 9);

  // Update squad status metadata on player objects
  const isNowStarter = sanitizedStarters.some(s => s.playerId === newPlayerId);
  const isNowBench = uniqueBench.includes(newPlayerId);
  updatedPlayers[newPlayerId] = {
    ...newPlayer,
    squadStatus: isNowStarter ? 'STARTING' : isNowBench ? 'BENCH' : 'OUT_OF_SQUAD'
  };

  const isOldStarter = sanitizedStarters.some(s => s.playerId === oldPlayerId);
  const isOldBench = uniqueBench.includes(oldPlayerId);
  updatedPlayers[oldPlayerId] = {
    ...oldPlayer,
    squadStatus: isOldStarter ? 'STARTING' : isOldBench ? 'BENCH' : 'OUT_OF_SQUAD'
  };

  const syncedCustomPositions = tactics.customPositions
    ? Object.fromEntries(
        sanitizedStarters.map(s => [
          s.playerId,
          {
            x: Math.round(((s.pitchX || 50) / 100) * 1000) / 1000,
            y: Math.round(((s.pitchY || 50) / 100) * 1000) / 1000,
            position: s.position
          }
        ])
      )
    : undefined;

  const newTactics: TeamTactics = {
    ...tactics,
    customPositions: syncedCustomPositions,
    lineup: {
      starters: sanitizedStarters,
      bench: uniqueBench,
      reserves: currentReserves
    }
  };

  return { newTactics, updatedPlayers, success: true };
}

// -------------------------------------------------------------
// 【8. ユースアカデミー最低5名確保・ランダム生成・特級逸材】
// -------------------------------------------------------------
export function generateSingleYouthProspect(
  idSuffix?: string | number,
  clubCountry: string = '日本',
  referenceDate: string = '2026-07-01'
): YouthProspect {
  return generateSingleRandomYouthProspect(idSuffix ?? 1, clubCountry, referenceDate);
}

export function ensureYouthAcademyProspects(
  currentAcademy?: YouthProspect[],
  clubCountry: string = '日本',
  referenceDate: string = '2026-07-01'
): YouthProspect[] {
  let list = Array.isArray(currentAcademy) ? [...currentAcademy] : [];
  const activeCount = list.filter(p => !p.promoted).length;
  if (activeCount < 6) {
    const needed = 6 - activeCount;
    for (let i = 0; i < needed; i++) {
      list.push(generateSingleRandomYouthProspect(i + 1, clubCountry, referenceDate));
    }
  }
  return list;
}

/**
 * Realistically determines non-uniform potential based on age, current OVR, position, and growth trajectory.
 * Completely abolishes the uniform OVR+1 bug.
 */
export function deriveRealisticPlayerPotential(
  id: string,
  name: string,
  age: number,
  ovr: number,
  position: Position
): number {
  const hash = (id + name + position).split('').reduce((acc, c, idx) => acc + c.charCodeAt(0) * (idx + 1), 0);

  if (age <= 19) {
    // Top young prospects: large growth headroom (+8 to +17)
    const baseGap = 8 + (hash % 10);
    return Math.min(96, Math.max(ovr + 6, ovr + baseGap));
  } else if (age <= 22) {
    // Emerging young stars (+4 to +11)
    const baseGap = 4 + (hash % 8);
    return Math.min(94, Math.max(ovr + 3, ovr + baseGap));
  } else if (age <= 25) {
    // Developing talents (+2 to +7)
    const baseGap = 2 + (hash % 6);
    return Math.min(92, Math.max(ovr + 1, ovr + baseGap));
  } else if (age <= 29) {
    // Prime players (+0 to +3)
    const baseGap = (hash % 4);
    return Math.min(94, ovr + baseGap);
  } else if (age <= 33) {
    // Mature veterans: ceiling equals OVR or slightly lower (-2 to +1)
    const diff = (hash % 4) - 2;
    return Math.min(93, Math.max(ovr - 2, ovr + diff));
  } else if (age <= 36) {
    // Experienced veterans: physical decline begins (-1 to -4)
    const decline = 1 + (hash % 4);
    return Math.max(50, ovr - decline);
  } else {
    // Late veterans (37+): gradual decline (-2 to -6)
    const decline = 2 + (hash % 5);
    return Math.max(50, ovr - decline);
  }
}

/**
 * Updates a player's shirt number with duplication verification and confirmation logic.
 */
export function updatePlayerShirtNumber(
  players: Record<string, Player>,
  clubs: Record<string, Club>,
  clubId: string,
  playerId: string,
  newShirtNumber: number,
  forceSwap: boolean = false
): {
  updatedPlayers: Record<string, Player>;
  conflictPlayer?: Player;
  success: boolean;
  message: string;
} {
  const targetPlayer = players[playerId];
  if (!targetPlayer) {
    return { updatedPlayers: players, success: false, message: '選手が見つかりませんでした。' };
  }

  const validNum = Math.max(1, Math.min(99, Math.floor(newShirtNumber)));
  const club = clubs[clubId];
  const clubPlayerIds = club?.playerIds || [];

  // Check if someone else in the same club currently wears this number
  const conflictPlayer = clubPlayerIds
    .map(pId => players[pId])
    .find(p => p && p.id !== playerId && p.shirtNumber === validNum);

  if (conflictPlayer && !forceSwap) {
    return {
      updatedPlayers: players,
      conflictPlayer,
      success: false,
      message: `背番号 #${validNum} は既に ${conflictPlayer.name} が着用しています。`
    };
  }

  const updated = { ...players };

  if (conflictPlayer && forceSwap) {
    // Swap numbers between the two players
    const oldNum = targetPlayer.shirtNumber;
    updated[conflictPlayer.id] = {
      ...conflictPlayer,
      shirtNumber: oldNum
    };
    updated[targetPlayer.id] = {
      ...targetPlayer,
      shirtNumber: validNum
    };
    return {
      updatedPlayers: updated,
      success: true,
      message: `${targetPlayer.name} に #${validNum}、${conflictPlayer.name} に #${oldNum} を割り当てました。`
    };
  }

  updated[targetPlayer.id] = {
    ...targetPlayer,
    shirtNumber: validNum
  };

  return {
    updatedPlayers: updated,
    success: true,
    message: `${targetPlayer.name} の背番号を #${validNum} に変更しました。`
  };
}

/**
 * Requirement 5: 既存セーブデータの修復 (REPAIR_SAVE_DATA_INTEGRITY)
 * ロード時にデータの整合性を安全に検証・修復
 * - 大会開始前なのに試合済みになっている未来の試合をupcomingにリセット
 * - 開催日程より先のラウンドや決勝前の不正な優勝クラブを取り消し
 * - プレシーズンの試合が公式個人成績に混入している場合に再計算・分離
 * - 重複試合の二重計上を防止
 * - 既存のバックアップを作成した上で実行
 */
export function REPAIR_SAVE_DATA_INTEGRITY(
  state: GameWorldState
): { state: GameWorldState; repairsCount: number; repairLogs: string[] } {
  let repairsCount = 0;
  const repairLogs: string[] = [];
  const currentDate = state.currentDate || '2026-07-01';
  const seasonYear = parseInt(state.season?.split('/')[0], 10) || 2026;

  // 1. Repair fixtures: find matches finished with future date or ahead of schedule
  const seenMatchIds = new Set<string>();
  const repairedFixtures: MatchFixture[] = [];

  (Array.isArray(state.fixtures) ? state.fixtures : []).forEach(f => {
    // Deduplication check
    if (seenMatchIds.has(f.id)) {
      repairsCount++;
      repairLogs.push(`[重複試合除外] 重複マッチID "${f.id}" を除外しました。`);
      return;
    }
    seenMatchIds.add(f.id);

    // If fixture is marked finished but date is strictly after currentDate, reset to upcoming!
    if (f.status === 'finished' && f.date > currentDate) {
      repairsCount++;
      repairLogs.push(`[未来試合修復] ${f.competitionName || f.competition} (${f.date}) がゲーム日(${currentDate})より先なのに終了扱いになっていたため、未実施(upcoming)に安全復元しました。`);
      repairedFixtures.push({
        ...f,
        status: 'upcoming',
        homeScore: undefined,
        awayScore: undefined,
        events: undefined,
        stats: undefined,
        isResultApplied: false,
        extraTimePlayed: undefined,
        penaltyShootout: undefined
      });
      return;
    }

    repairedFixtures.push(f);
  });

  // 2. Repair Tournaments state
  const tournaments = (state.tournaments || {}) as Record<string, any>;
  const isCupTournament = (k: string) => k.includes('cup') || ['copa-del-rey', 'dfb-pokal', 'coppa-italia', 'coupe-de-france', 'ucl', 'uel', 'uecl'].includes(k);

  Object.entries(tournaments).forEach(([cupKey, t]: [string, any]) => {
    if (t.startDate && currentDate < t.startDate) {
      if (t.status !== 'not_started' || t.championClubId) {
        repairsCount++;
        repairLogs.push(`[未開始大会修復] ${t.name} は開幕前(${t.startDate})のため、未開始状態に修復し優勝設定をクリアしました。`);
        t.status = 'not_started';
        t.championClubId = undefined;
        t.runnerUpClubId = undefined;
      }
    }
  });

  // 3. Repair player stats: separate any pre-season stats from official competitive stats (active season only)
  const activeSeasonYear = parseInt((state.season || '2026/27').split('/')[0], 10) || 2026;
  const activeSeasonId = state.season || `${activeSeasonYear}/${String(activeSeasonYear + 1).slice(2)}`;
  const activeSeasonStart = `${activeSeasonYear}-07-01`;
  const activeSeasonEnd = `${activeSeasonYear + 1}-06-30`;
  const isCurrentSeasonFixture = (f: MatchFixture) =>
    f.seasonId ? f.seasonId === activeSeasonId : (f.date >= activeSeasonStart && f.date <= activeSeasonEnd);

  const officialFinishedFixtures = repairedFixtures.filter(
    f =>
      f.status === 'finished' &&
      isCurrentSeasonFixture(f) &&
      f.competition !== 'pre-season' &&
      f.competitionType !== 'preseason'
  );
  const preseasonFinishedFixtures = repairedFixtures.filter(
    f =>
      f.status === 'finished' &&
      isCurrentSeasonFixture(f) &&
      (f.competition === 'pre-season' || f.competitionType === 'preseason')
  );

  const repairedPlayers = { ...state.players };
  const repairedClubs = { ...state.clubs };

  // 3a. Ko Itakura (板倉 滉) club assignment audit: strictly Borussia Mönchengladbach (mgladbach) unless transferred in-game
  const inGameTransferIds = new Set(
    (Array.isArray(state.transferHistory) ? state.transferHistory : [])
      .filter(th => th.timingTag !== 'preseason_history')
      .map(th => th.playerId)
  );
  Object.values(repairedPlayers).forEach(p => {
    if ((p.name.includes('板倉 滉') || p.id === 'mgladbach_ko_itakura') && p.clubId !== 'mgladbach' && !inGameTransferIds.has(p.id)) {
      const oldClubId = p.clubId;
      if (repairedClubs[oldClubId]) {
        repairedClubs[oldClubId].playerIds = repairedClubs[oldClubId].playerIds.filter(id => id !== p.id);
      }
      p.clubId = 'mgladbach';
      p.currentClubId = 'mgladbach';
      if (repairedClubs['mgladbach'] && !repairedClubs['mgladbach'].playerIds.includes(p.id)) {
        repairedClubs['mgladbach'].playerIds.push(p.id);
      }
      repairsCount++;
      repairLogs.push(`[所属クラブ修正] 板倉滉選手をボルシアMG (mgladbach) へ正常配置しました。`);
    }
  });

  // 3b. European clubs Japanese players audit: Evict non-European domestic/orphan Japanese players from Arsenal and all European clubs
  const VALID_EURO_JAPANESE_PLAYERS = new Set([
    'arsenal_takehiro_tomiyasu',
    'liverpool_wataru_endo',
    'crystal_palace_daichi_kamada',
    'palace_kamada',
    'brighton_kaoru_mitoma',
    'southampton_sugawara',
    'southampton_yukinari_sugawara',
    'real_sociedad_takefusa_kubo',
    'sociedad_kubo',
    'bayern_hiroki_ito',
    'freiburg_ritsu_doan',
    'mgladbach_ko_itakura',
    'mainz_kaishu_sano',
    'parma_zion_suzuki',
    'monaco_takumi_minamino',
    'reims_keito_nakamura',
    'leeds_ao_tanaka',
    'scp_morita',
    'fey_ueda',
    'usg_machida',
    'nec_nijmegen_new26_13_kodaisano',
    'krc_genk_new26_17_junyaito',
    'holstein_kiel_ger26_20_shutomachi',
    'kaa_gent_new26_4_tsuyoshiwa',
    'kaa_gent_new26_13_atsukiito',
    'JP_000010', // 宮代 大聖 (Las Palmas)
    'oita-trinita_j26_4_', // 安藤 智哉 (FC St. Pauli)
    'omiya-ardija_jtop26_11_10', // 山本 桜大 (RB Leipzig)
    'JP_000186', // 荒木 遼太郎 (Sint-Truiden)
    'p_euro_celtic_star_8', // 前田 大然 (Ipswich)
    'p_euro_celtic_star_6', // 旗手 怜央 (Burnley)
    'fagiano-okayama_jtop26_3_佐藤龍之介', // 佐藤 龍之介 (Valencia)
    'luton_town_eng26_23_daikihashi', // 橋岡 大樹 (M'gladbach)
    'JP_J1_000062_M', // 宇野 禅斗 (M'gladbach)
    'JP_J1_000286', // 田中 聡 (Schalke 04)
    'sint_truiden_new26_12_rihitoyama', // 山本 理仁 (Freiburg)
    'rsc_anderlecht_new26_23_keisukegot', // 後藤 啓介 (Freiburg)
    'sanfrecce-hiroshima_v26_r3_中村草太', // 中村 草太 (Le Havre)
    'JP_J1_000143_K', // 高井 幸大 (Sint-Truiden)
    'iwaki-fc_jtop26_6_石渡ネルソン', // 石渡 ネルソン (Sint-Truiden)
    'JP_J1_000273_A', // 松岡 大起 (Slovan Bratislava)
    'red_star_v26_tr_中山雄太', // 中山 雄太 (Red Star)
    'bolton_v26_tr_伊藤敦樹' // 伊藤 敦樹 (Bolton)
  ]);

  const INVALID_J3_ORPHAN_IDS = new Set(['JP_000401', 'JP_000402', 'JP_000403', 'JP_000404', 'JP_000405']);
  const INVALID_ARSENAL_JAPANESE_NAMES = new Set(['矢野 貴章', '細川 淳矢', '端戸 仁', '浅川 隼人', '藤本 憲明']);
  const isInvalidJapaneseName = (name?: string): boolean => {
    if (!name) return false;
    const stripped = name.replace(/[\s\-_・·\.\,\'\"\(\)]/g, '');
    return (
      INVALID_ARSENAL_JAPANESE_NAMES.has(name) ||
      stripped === '矢野貴章' ||
      stripped === '細川淳矢' ||
      stripped === '端戸仁' ||
      stripped === '浅川隼人' ||
      stripped === '藤本憲明'
    );
  };

  // Purge the 5 non-existent J3 players from existence completely
  INVALID_J3_ORPHAN_IDS.forEach(badId => {
    if (repairedPlayers[badId]) {
      const p = repairedPlayers[badId];
      const cId = p.clubId;
      if (repairedClubs[cId]) {
        repairedClubs[cId].playerIds = repairedClubs[cId].playerIds.filter(id => id !== badId);
      }
      delete repairedPlayers[badId];
      repairsCount++;
      repairLogs.push(`[不要選手完全削除] 存在しないJ3所属選手 ${p.name} (${badId}) を名簿から完全削除しました。`);
    }
  });

  // Check all European domestic clubs (exclude tournament-only Group B & free_agent):
  Object.values(repairedClubs).forEach(club => {
    if (club.country !== '日本' && !club.isTournamentOnly && (club.league as string) !== 'uefa-tournament' && club.id !== 'free_agent') {
      const playersToEvict: string[] = [];
      (Array.isArray(club.playerIds) ? club.playerIds : []).forEach(pId => {
        const p = repairedPlayers[pId];
        if (!p) {
          playersToEvict.push(pId);
          return;
        }
        if (isInvalidJapaneseName(p.name)) {
          playersToEvict.push(pId);
          return;
        }
        if (p.nationality === '日本') {
          const isVerifiedEuroRosterPlayer =
            p.isVerified === true &&
            p.verificationStatus === 'verified' &&
            !p.id.startsWith('JP_') &&
            !p.id.startsWith('j_');
          const isAllowedEuroJapanese = isVerifiedEuroRosterPlayer ||
            VALID_EURO_JAPANESE_PLAYERS.has(p.id) ||
            p.name.includes('冨安') ||
            p.name.includes('遠藤 航') ||
            p.name.includes('三笘') ||
            p.name.includes('久保') ||
            p.name.includes('伊藤 洋輝') ||
            p.name.includes('堂安') ||
            p.name.includes('板倉') ||
            p.name.includes('鎌田') ||
            p.name.includes('菅原') ||
            p.name.includes('佐野 海舟') ||
            p.name.includes('佐野 航大') ||
            p.name.includes('鈴木 彩艶') ||
            p.name.includes('南野') ||
            p.name.includes('伊東 純也') ||
            p.name.includes('中村 敬斗') ||
            p.name.includes('田中 碧') ||
            p.name.includes('上田 綺世') ||
            p.name.includes('守田 英正') ||
            p.name.includes('町田 浩樹') ||
            p.name.includes('町野 修斗') ||
            p.name.includes('渡辺 剛') ||
            p.name.includes('安藤 智哉') ||
            p.name.includes('宮代') ||
            p.name.includes('山本 桜大') ||
            p.name.includes('荒木 遼太郎') ||
            p.name.includes('Anrie Chase') ||
            p.name.includes('吉永 夢希') ||
            p.name.includes('山本 理仁') ||
            p.name.includes('前田 大然') ||
            p.name.includes('旗手 怜央') ||
            p.name.includes('佐藤 龍之介') ||
            p.name.includes('橋岡 大樹') ||
            p.name.includes('宇野 禅斗') ||
            p.name.includes('田中 聡') ||
            p.name.includes('後藤 啓介') ||
            p.name.includes('中村 草太') ||
            p.name.includes('高井 幸大') ||
            p.name.includes('石渡 ネルソン') ||
            p.name.includes('中山 雄太') ||
            p.name.includes('伊藤 敦樹') ||
            p.name.includes('松岡 大起');

          if (!isAllowedEuroJapanese && !inGameTransferIds.has(p.id)) {
            playersToEvict.push(pId);
            p.clubId = 'free_agent';
            p.currentClubId = 'free_agent';
            if (repairedClubs['free_agent'] && !repairedClubs['free_agent'].playerIds.includes(p.id)) {
              repairedClubs['free_agent'].playerIds.push(p.id);
            }
            repairsCount++;
            repairLogs.push(`[欧州クラブ誤配備選手除外] ${p.name} 選手を ${club.name} の名簿から除外しました。`);
          }
        }
      });

      if (playersToEvict.length > 0) {
        club.playerIds = club.playerIds.filter(id => !playersToEvict.includes(id));
      }
    }
  });

  // Also sweep repairedPlayers directly to ensure non-existent Japanese players are completely cleared
  const allEvictedPlayerIds = new Set<string>([...INVALID_J3_ORPHAN_IDS]);
  Object.values(repairedPlayers).forEach(p => {
    if (isInvalidJapaneseName(p.name)) {
      allEvictedPlayerIds.add(p.id);
      delete repairedPlayers[p.id];
      repairsCount++;
      repairLogs.push(`[実在外選手完全抹消] 実在しない選手 ${p.name} (${p.id}) を完全削除しました。`);
    }
  });

  // Ensure all clubs playerIds remove allEvictedPlayerIds
  Object.values(repairedClubs).forEach(c => {
    c.playerIds = (Array.isArray(c.playerIds) ? c.playerIds : []).filter(id => !allEvictedPlayerIds.has(id));
  });

  // Ensure tactics lineups do not have deleted/evicted players
  if (state.tactics?.lineup) {
    state.tactics.lineup.bench = (Array.isArray(state.tactics.lineup.bench) ? state.tactics.lineup.bench : []).filter(id => !allEvictedPlayerIds.has(id));
    if (state.tactics.lineup.reserves) {
      state.tactics.lineup.reserves = (Array.isArray(state.tactics.lineup.reserves) ? state.tactics.lineup.reserves : []).filter(id => !allEvictedPlayerIds.has(id));
    }
    state.tactics.lineup.starters = (Array.isArray(state.tactics.lineup.starters) ? state.tactics.lineup.starters : []).filter(s => !allEvictedPlayerIds.has(s.playerId));
  }

  // 3b-2. 5-Day Injury Return Date Auto-Repair: Ensure players past their returnDate are restored to HEALTHY
  Object.values(repairedPlayers).forEach(p => {
    if (p.injuryStatus === 'INJURED' || p.injury?.isInjured) {
      const returnDate = p.injuryReturnDate || p.injury?.returnDate;
      if (returnDate && currentDate >= returnDate) {
        p.injuryStatus = 'HEALTHY';
        p.injury = { isInjured: false, recoveryDays: 0 };
        p.injuryReturnDate = undefined;
        p.injuryStartDate = undefined;
        p.injuryType = undefined;
        p.injuryDaysRemaining = 0;
        if (p.squadStatus === 'OUT_OF_SQUAD') {
          p.squadStatus = 'RESERVE';
        }
        repairsCount++;
        repairLogs.push(`[怪我復帰修復] 復帰予定日(${returnDate})を経過した${p.name}をHEALTHYに復帰させました。`);
      }
    }
  });

  // 3b-3. Suspension Integrity & Preseason Isolation Audit (Requirement 4 & 5)
  Object.values(repairedPlayers).forEach(p => {
    if (p.suspension) {
      // Check if suspension derived from pre-season
      const isPreseasonDerived = p.suspension.competitionCategory === 'preseason' ||
        (p.suspension.reason && (p.suspension.reason.includes('プレシーズン') || p.suspension.reason.includes('親善試合')));
      
      if (isPreseasonDerived) {
        p.suspension.isSuspended = false;
        p.suspension.matchesRemaining = 0;
        p.suspension.reason = undefined;
        p.suspension.competitionCategory = undefined;
        if (p.squadStatus === 'OUT_OF_SQUAD') {
          p.squadStatus = 'RESERVE';
        }
        repairsCount++;
        repairLogs.push(`[プレシーズン出場停止解除] ${p.name} のプレシーズン由来の出場停止処分を公式戦から完全に解除しました。`);
      }

      // Requirement 5: If matchesRemaining is <= 0 and no competition suspension remains, suspension MUST be cleared
      const compSuspValues = p.suspension.competitionSuspensions ? Object.values(p.suspension.competitionSuspensions) : [];
      const hasPositiveCompSusp = compSuspValues.some(v => (v ?? 0) > 0);
      const isMatchesZero = (p.suspension.matchesRemaining ?? 0) <= 0;

      if (isMatchesZero && !hasPositiveCompSusp && p.suspension.isSuspended) {
        p.suspension.isSuspended = false;
        p.suspension.matchesRemaining = 0;
        p.suspension.reason = undefined;
        if (p.squadStatus === 'OUT_OF_SQUAD') {
          p.squadStatus = 'RESERVE';
        }
        repairsCount++;
        repairLogs.push(`[消化済み出場停止解除] ${p.name} の消化済み出場停止(残0試合)を安全に解除しました。`);
      }

      if (p.suspension.seasonSuspensionCount === undefined) {
        p.suspension.seasonSuspensionCount = p.suspension.isSuspended ? 1 : 0;
      }
      if (p.suspension.careerSuspensionCount === undefined) {
        p.suspension.careerSuspensionCount = p.suspension.seasonSuspensionCount;
      }
      if (!p.suspension.suspensionHistory) {
        p.suspension.suspensionHistory = [];
      }
    }
  });

  // 3c. Repair player stats & fix 58 appearances bug:
  // Reconstruct player appearances and stats strictly from official finished fixtures
  const clubOfficialMatchesMap = new Map<string, MatchFixture[]>();
  officialFinishedFixtures.forEach(f => {
    if (f.homeClubId) {
      if (!clubOfficialMatchesMap.has(f.homeClubId)) clubOfficialMatchesMap.set(f.homeClubId, []);
      clubOfficialMatchesMap.get(f.homeClubId)!.push(f);
    }
    if (f.awayClubId) {
      if (!clubOfficialMatchesMap.has(f.awayClubId)) clubOfficialMatchesMap.set(f.awayClubId, []);
      clubOfficialMatchesMap.get(f.awayClubId)!.push(f);
    }
  });

  Object.values(repairedPlayers).forEach(p => {
    const clubMatches = clubOfficialMatchesMap.get(p.clubId) || [];
    const maxPossibleApps = clubMatches.length;

    // Condition A: Club has not played any official matches yet (e.g. July/August pre-season)
    if (maxPossibleApps === 0) {
      if (p.stats.appearances > 0 || p.stats.goals > 0 || p.stats.assists > 0 || p.stats.cleanSheets > 0) {
        repairsCount++;
        repairLogs.push(`[プレシーズン成績分離・架空シーズン同期] ${p.name} 選手の公式戦未消化時の成績 (出場${p.stats.appearances}試合) を0にリセットし、架空シーズン(${state.season || '2026/27'})と同期しました。`);
        if (!p.preseasonStats && (p.stats.appearances > 0 || p.stats.goals > 0)) {
          p.preseasonStats = { ...p.stats };
        } else if (p.preseasonStats) {
          p.preseasonStats.appearances = Math.max(p.preseasonStats.appearances, p.stats.appearances);
          p.preseasonStats.goals = Math.max(p.preseasonStats.goals, p.stats.goals);
          p.preseasonStats.assists = Math.max(p.preseasonStats.assists, p.stats.assists);
        }
        p.stats = {
          appearances: 0,
          starts: 0,
          minutes: 0,
          goals: 0,
          assists: 0,
          cleanSheets: 0,
          yellowCards: 0,
          redCards: 0,
          avgRating: 0,
          saves: 0,
          goalsConceded: 0
        };
        p.competitionStats = {};
      }
    } else {
      // Condition B: Club has played official matches in this game season:
      // Reconcile and calculate player stats strictly from in-game finished fixtures
      let actualGoals = 0;
      let actualAssists = 0;
      let actualYellows = 0;
      let actualReds = 0;
      const compEventsMap: Record<string, { goals: number; assists: number; yellows: number; reds: number; matches: Set<string> }> = {};

      clubMatches.forEach(f => {
        const cKey = f.competition;
        if (!compEventsMap[cKey]) {
          compEventsMap[cKey] = { goals: 0, assists: 0, yellows: 0, reds: 0, matches: new Set() };
        }
        let playerParticipatedInMatch = false;
        if (f.stats?.playerRatings && f.stats.playerRatings[p.id] !== undefined) {
          playerParticipatedInMatch = true;
        }

        (f.events || []).forEach(e => {
          if (e.playerId === p.id) {
            playerParticipatedInMatch = true;
            if (e.type === 'goal') {
              actualGoals++;
              compEventsMap[cKey].goals++;
            }
            if (e.type === 'yellow_card') {
              actualYellows++;
              compEventsMap[cKey].yellows++;
            }
            if (e.type === 'red_card' || e.type === 'second_yellow') {
              actualReds++;
              compEventsMap[cKey].reds++;
            }
          }
          if (e.assistPlayerId === p.id && e.type === 'goal') {
            playerParticipatedInMatch = true;
            actualAssists++;
            compEventsMap[cKey].assists++;
          }
        });

        if (playerParticipatedInMatch) {
          compEventsMap[cKey].matches.add(f.id);
        }
      });

      // Clamp appearances strictly to maxPossibleApps
      let clampedApps = Math.min(maxPossibleApps, Math.max(0, p.stats.appearances || 0));
      const minRequiredApps = Math.max(actualGoals > 0 ? 1 : 0, actualAssists > 0 ? 1 : 0);
      clampedApps = Math.min(maxPossibleApps, Math.max(clampedApps, minRequiredApps));

      const statsDiffer = p.stats.goals !== actualGoals ||
        p.stats.assists !== actualAssists ||
        p.stats.appearances !== clampedApps ||
        p.stats.yellowCards !== actualYellows ||
        p.stats.redCards !== actualReds;

      if (statsDiffer) {
        repairsCount++;
        repairLogs.push(`[架空シーズン個人成績完全同期] ${p.name} 選手の今季個人成績をゲーム内の実試合シミュレーション記録（出場:${clampedApps}/${maxPossibleApps}試合, 得点:${actualGoals}, アシスト:${actualAssists}）へ完全同期しました。`);
        p.stats.appearances = clampedApps;
        p.stats.starts = Math.min(clampedApps, p.stats.starts ?? clampedApps);
        p.stats.minutes = p.stats.starts * 90 + Math.max(0, clampedApps - p.stats.starts) * 25;
        p.stats.goals = actualGoals;
        p.stats.assists = actualAssists;
        p.stats.yellowCards = actualYellows;
        p.stats.redCards = actualReds;
        if (clampedApps === 0) {
          p.stats.avgRating = 0;
          p.stats.cleanSheets = 0;
        } else if (!p.stats.avgRating || p.stats.avgRating <= 0) {
          p.stats.avgRating = 6.6;
        }
      }

      // Rebuild competitionStats accurately
      if (!p.competitionStats) p.competitionStats = {};
      Object.entries(compEventsMap).forEach(([cKey, d]) => {
        const cMatches = clubMatches.filter(m => m.competition === cKey);
        const cApps = Math.min(cMatches.length, Math.max(d.matches.size, Math.min(clampedApps, cMatches.length)));
        p.competitionStats![cKey] = {
          appearances: cApps,
          starts: cApps,
          minutes: cApps * 90,
          goals: d.goals,
          assists: d.assists,
          cleanSheets: (p.position === 'GK' || ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position))
            ? cMatches.filter(m => (m.homeClubId === p.clubId && m.awayScore === 0) || (m.awayClubId === p.clubId && m.homeScore === 0)).length
            : 0,
          yellowCards: d.yellows,
          redCards: d.reds,
          avgRating: p.stats.avgRating || 6.6,
          saves: 0,
          goalsConceded: 0
        };
      });
    }
  });

  const repairedState: GameWorldState = {
    ...state,
    fixtures: repairedFixtures,
    clubs: repairedClubs,
    players: repairedPlayers,
    tournaments: tournaments as any
  };

  return {
    state: repairedState,
    repairsCount,
    repairLogs
  };
}

/**
 * Reconstruct canonical official season player statistics from finished non-preseason,
 * non-national-team fixtures in the active season so appearances === starts + subAppearances
 * and competitionStats / totals always match actual match logs.
 */
export function reconcilePlayerStatsFromMatchLogs(
  state: GameWorldState
): { state: GameWorldState; reconciledCount: number } {
  if (!state || !state.players || !state.fixtures) {
    return { state, reconciledCount: 0 };
  }

  const seasonId = state.season;
  const officialFixtures = (state.fixtures || []).filter(f =>
    f.status === 'finished' &&
    f.competition !== 'pre-season' &&
    f.competition !== 'preseason' &&
    !f.isNationalTeamMatch &&
    f.competitionType !== 'international' &&
    (!f.seasonId || f.seasonId === seasonId)
  );

  if (officialFixtures.length === 0) {
    return { state, reconciledCount: 0 };
  }

  type AggBucket = {
    appearances: number;
    starts: number;
    subAppearances: number;
    minutes: number;
    goals: number;
    assists: number;
    cleanSheets: number;
    yellowCards: number;
    redCards: number;
    saves: number;
    goalsConceded: number;
    ratingSum: number;
    ratingCount: number;
    highestRating?: number;
    lowestRating?: number;
    motmAwards: number;
  };

  const makeEmpty = (): AggBucket => ({
    appearances: 0,
    starts: 0,
    subAppearances: 0,
    minutes: 0,
    goals: 0,
    assists: 0,
    cleanSheets: 0,
    yellowCards: 0,
    redCards: 0,
    saves: 0,
    goalsConceded: 0,
    ratingSum: 0,
    ratingCount: 0,
    motmAwards: 0,
  });

  const playerTotals = new Map<string, AggBucket>();
  const playerCompBuckets = new Map<string, Record<string, AggBucket>>();
  const ensurePlayer = (pid: string) => {
    let b = playerTotals.get(pid);
    if (!b) {
      b = makeEmpty();
      playerTotals.set(pid, b);
    }
    return b;
  };
  const ensureComp = (pid: string, comp: string) => {
    let map = playerCompBuckets.get(pid);
    if (!map) {
      map = {};
      playerCompBuckets.set(pid, map);
    }
    if (!map[comp]) map[comp] = makeEmpty();
    return map[comp];
  };

  for (const fix of officialFixtures) {
    const pStats = fix.stats?.playerMatchStats;
    const comp = fix.competition;
    if (pStats && Object.keys(pStats).length > 0) {
      for (const [pid, ps] of Object.entries(pStats)) {
        if (!state.players[pid]) continue;
        if (!ps || ps.minutesPlayed <= 0) continue;
        const tot = ensurePlayer(pid);
        const cb = ensureComp(pid, comp);
        const isStarter = Boolean(ps.isStarter);
        const mins = Math.max(1, ps.minutesPlayed);
        const isHome = ps.clubId === fix.homeClubId;
        const conceded = isHome ? (fix.awayScore ?? 0) : (fix.homeScore ?? 0);
        const cleanSheet = Boolean(ps.cleanSheet || (conceded === 0 && mins >= 45));

        [tot, cb].forEach(b => {
          b.appearances += 1;
          if (isStarter) b.starts += 1;
          else b.subAppearances += 1;
          b.minutes += mins;
          b.goals += ps.goals || 0;
          b.assists += ps.assists || 0;
          if (cleanSheet) b.cleanSheets += 1;
          b.yellowCards += ps.yellowCards || 0;
          b.redCards += ps.redCards || 0;
          b.saves += ps.saves || 0;
          b.goalsConceded += conceded;
          if (typeof ps.rating === 'number' && ps.rating > 0) {
            b.ratingSum += ps.rating;
            b.ratingCount += 1;
            b.highestRating = b.highestRating !== undefined ? Math.max(b.highestRating, ps.rating) : ps.rating;
            b.lowestRating = b.lowestRating !== undefined ? Math.min(b.lowestRating, ps.rating) : ps.rating;
          }
          if (fix.motmPlayerId === pid) {
            b.motmAwards += 1;
          }
        });
      }
    } else if (fix.events && fix.events.length > 0) {
      // Fallback reconstruction when compact fixture lacks playerMatchStats
      const matchParticipants = new Set<string>();
      for (const ev of fix.events) {
        if (ev.playerId && state.players[ev.playerId]) {
          matchParticipants.add(ev.playerId);
          const tot = ensurePlayer(ev.playerId);
          const cb = ensureComp(ev.playerId, comp);
          if (ev.type === 'goal' || ev.type === 'penalty') {
            tot.goals += 1; cb.goals += 1;
          } else if (ev.type === 'yellow_card') {
            tot.yellowCards += 1; cb.yellowCards += 1;
          } else if (ev.type === 'red_card' || ev.type === 'second_yellow') {
            tot.redCards += 1; cb.redCards += 1;
          } else if (ev.type === 'save') {
            tot.saves += 1; cb.saves += 1;
          }
        }
        if (ev.assistPlayerId && state.players[ev.assistPlayerId] && (ev.type === 'goal' || ev.type === 'penalty')) {
          matchParticipants.add(ev.assistPlayerId);
          const tot = ensurePlayer(ev.assistPlayerId);
          const cb = ensureComp(ev.assistPlayerId, comp);
          tot.assists += 1; cb.assists += 1;
        }
      }
      for (const pid of matchParticipants) {
        const tot = ensurePlayer(pid);
        const cb = ensureComp(pid, comp);
        tot.appearances += 1; tot.starts += 1; tot.minutes += 90;
        cb.appearances += 1; cb.starts += 1; cb.minutes += 90;
      }
    }
  }

  let reconciledCount = 0;
  const nextPlayers: Record<string, Player> = { ...state.players };

  for (const [pid, tot] of playerTotals.entries()) {
    const p = nextPlayers[pid];
    if (!p) continue;
    const avgRating = tot.ratingCount > 0 ? Math.round((tot.ratingSum / tot.ratingCount) * 100) / 100 : (p.stats?.avgRating || 0);
    const prev = p.stats || {
      appearances: 0, starts: 0, subAppearances: 0, minutes: 0, goals: 0, assists: 0,
      cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0
    };

    const nextCompStats: Record<string, any> = { ...(p.competitionStats || {}) };
    const compMap = playerCompBuckets.get(pid) || {};
    for (const [compKey, cb] of Object.entries(compMap)) {
      nextCompStats[compKey] = {
        appearances: cb.appearances,
        starts: cb.starts,
        subAppearances: cb.subAppearances,
        minutes: cb.minutes,
        goals: cb.goals,
        assists: cb.assists,
        cleanSheets: cb.cleanSheets,
        yellowCards: cb.yellowCards,
        redCards: cb.redCards,
        avgRating: cb.ratingCount > 0 ? Math.round((cb.ratingSum / cb.ratingCount) * 100) / 100 : avgRating,
        saves: cb.saves,
        goalsConceded: cb.goalsConceded,
        motmAwards: cb.motmAwards,
      };
    }

    const changed =
      prev.appearances !== tot.appearances ||
      prev.starts !== tot.starts ||
      (prev.subAppearances ?? 0) !== tot.subAppearances ||
      prev.goals !== tot.goals ||
      prev.assists !== tot.assists ||
      prev.yellowCards !== tot.yellowCards ||
      prev.redCards !== tot.redCards;

    if (changed) reconciledCount++;

    nextPlayers[pid] = {
      ...p,
      stats: {
        ...prev,
        appearances: tot.appearances,
        starts: tot.starts,
        subAppearances: tot.subAppearances,
        minutes: tot.minutes,
        goals: tot.goals,
        assists: tot.assists,
        cleanSheets: tot.cleanSheets,
        yellowCards: tot.yellowCards,
        redCards: tot.redCards,
        avgRating,
        saves: tot.saves,
        goalsConceded: tot.goalsConceded,
        highestRating: tot.highestRating ?? prev.highestRating,
        lowestRating: tot.lowestRating ?? prev.lowestRating,
        motmAwards: tot.motmAwards,
      },
      competitionStats: nextCompStats,
    };
  }

  return {
    state: {
      ...state,
      players: nextPlayers,
    },
    reconciledCount,
  };
}



