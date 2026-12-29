import { Club, LeagueKey, Player } from '../types/game';

/**
 * Deterministic lightweight hash returning [0, 1) for stable per-player differentiation
 * without introducing randomness across reloads or re-calibrations.
 */
function stableHash01(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * Rounds any weekly wage to clean realistic steps across ALL leagues:
 * - >= €10,000/wk: €1,000 (€1k) increments
 * - <  €10,000/wk: €500 (€0.5k) increments
 * Guarantees 0 fractional wages (e.g. never €125,814 or €80,604).
 */
export function roundRealisticWage(rawWage: number): number {
  if (!Number.isFinite(rawWage) || rawWage <= 0) return 500;
  if (rawWage >= 10000) {
    return Math.max(10000, Math.round(rawWage / 1000) * 1000);
  }
  return Math.max(500, Math.round(rawWage / 500) * 500);
}

/**
 * Rounds a club weekly wage budget cleanly:
 * - >= €1,000,000/wk: €10,000 increments
 * - >= €100,000/wk:   €5,000 increments
 * - <  €100,000/wk:   €1,000 increments
 */
export function roundWageBudget(rawBudget: number): number {
  if (!Number.isFinite(rawBudget) || rawBudget <= 0) return 10000;
  if (rawBudget >= 1000000) {
    return Math.round(rawBudget / 10000) * 10000;
  }
  if (rawBudget >= 100000) {
    return Math.round(rawBudget / 5000) * 5000;
  }
  return Math.max(10000, Math.round(rawBudget / 1000) * 1000);
}

/**
 * Formats a weekly wage cleanly as e.g. "€120k" or "€1.5k" (never €0k or €125,814).
 */
export function formatWeeklyWageShort(wage: number): string {
  if (!Number.isFinite(wage) || wage <= 0) return '€0k';
  const rounded = roundRealisticWage(wage);
  if (rounded % 1000 === 0) {
    return `€${Math.round(rounded / 1000).toLocaleString()}k`;
  }
  return `€${(rounded / 1000).toFixed(1)}k`;
}

export interface LeagueWageProfile {
  /** Weekly wage (€) for a median starter at a median-reputation club in this league. */
  anchorWeekly: number;
  /** Reference league median OVR. */
  refOvr: number;
  /** Reference league median club reputation. */
  refRep: number;
  /** Exponential growth per OVR point above refOvr. */
  ovrSlopeUp: number;
  /** Exponential decay per OVR point below refOvr. */
  ovrSlopeDown: number;
  /** Exponential multiplier per club reputation point relative to refRep. */
  repSlope: number;
  /** Absolute floor weekly wage (€). */
  minWage: number;
  /** Absolute ceiling weekly wage (€) for normal league players. */
  maxWage: number;
  /** Typical headroom factor applied to actual sum of squad wages for club.wageBudget. */
  budgetHeadroom: number;
  /** Minimum club weekly wage budget (€) in this league. */
  minClubBudget: number;
  /** Maximum club weekly wage budget (€) in this league. */
  maxClubBudget: number;
  /** Lower-reputation club max player wage soft ceiling (rep <= refRep - 4). */
  lowerClubMaxWage?: number;
}

export const LEAGUE_WAGE_PROFILES: Record<string, LeagueWageProfile> = {
  'premier-league': {
    anchorWeekly: 76000,
    refOvr: 78,
    refRep: 81,
    ovrSlopeUp: 0.115,
    ovrSlopeDown: 0.120,
    repSlope: 0.036,
    minWage: 12000,
    maxWage: 520000,
    budgetHeadroom: 1.12,
    minClubBudget: 850000,
    maxClubBudget: 5800000,
    lowerClubMaxWage: 90000
  },
  'laliga': {
    anchorWeekly: 42000,
    refOvr: 74,
    refRep: 78,
    ovrSlopeUp: 0.105,
    ovrSlopeDown: 0.115,
    repSlope: 0.044,
    minWage: 6000,
    maxWage: 520000,
    budgetHeadroom: 1.12,
    minClubBudget: 450000,
    maxClubBudget: 5800000,
    lowerClubMaxWage: 55000
  },
  'bundesliga': {
    anchorWeekly: 40000,
    refOvr: 74,
    refRep: 78,
    ovrSlopeUp: 0.108,
    ovrSlopeDown: 0.110,
    repSlope: 0.042,
    minWage: 6000,
    maxWage: 380000,
    budgetHeadroom: 1.12,
    minClubBudget: 450000,
    maxClubBudget: 5200000,
    lowerClubMaxWage: 58000
  },
  'serie-a': {
    anchorWeekly: 36000,
    refOvr: 75,
    refRep: 78,
    ovrSlopeUp: 0.108,
    ovrSlopeDown: 0.110,
    repSlope: 0.042,
    minWage: 6000,
    maxWage: 330000,
    budgetHeadroom: 1.12,
    minClubBudget: 400000,
    maxClubBudget: 4200000,
    lowerClubMaxWage: 55000
  },
  'ligue-1': {
    anchorWeekly: 22000,
    refOvr: 72,
    refRep: 74,
    ovrSlopeUp: 0.115,
    ovrSlopeDown: 0.105,
    repSlope: 0.058,
    minWage: 4000,
    maxWage: 460000,
    budgetHeadroom: 1.12,
    minClubBudget: 280000,
    maxClubBudget: 5600000,
    lowerClubMaxWage: 40000
  },
  'championship': {
    anchorWeekly: 15000,
    refOvr: 73,
    refRep: 72,
    ovrSlopeUp: 0.105,
    ovrSlopeDown: 0.100,
    repSlope: 0.040,
    minWage: 2500,
    maxWage: 78000,
    budgetHeadroom: 1.14,
    minClubBudget: 200000,
    maxClubBudget: 1100000
  },
  'segunda-division': {
    anchorWeekly: 9000,
    refOvr: 71,
    refRep: 70,
    ovrSlopeUp: 0.100,
    ovrSlopeDown: 0.095,
    repSlope: 0.036,
    minWage: 1500,
    maxWage: 48000,
    budgetHeadroom: 1.14,
    minClubBudget: 120000,
    maxClubBudget: 650000
  },
  '2-bundesliga': {
    anchorWeekly: 10000,
    refOvr: 70,
    refRep: 70,
    ovrSlopeUp: 0.100,
    ovrSlopeDown: 0.095,
    repSlope: 0.036,
    minWage: 1500,
    maxWage: 48000,
    budgetHeadroom: 1.14,
    minClubBudget: 130000,
    maxClubBudget: 680000
  },
  'serie-b': {
    anchorWeekly: 8500,
    refOvr: 69,
    refRep: 69,
    ovrSlopeUp: 0.100,
    ovrSlopeDown: 0.095,
    repSlope: 0.036,
    minWage: 1500,
    maxWage: 45000,
    budgetHeadroom: 1.14,
    minClubBudget: 110000,
    maxClubBudget: 600000
  },
  'ligue-2': {
    anchorWeekly: 7500,
    refOvr: 69,
    refRep: 68,
    ovrSlopeUp: 0.095,
    ovrSlopeDown: 0.090,
    repSlope: 0.035,
    minWage: 1500,
    maxWage: 42000,
    budgetHeadroom: 1.14,
    minClubBudget: 100000,
    maxClubBudget: 540000
  },
  'super-lig': {
    anchorWeekly: 16500,
    refOvr: 72,
    refRep: 74,
    ovrSlopeUp: 0.115,
    ovrSlopeDown: 0.095,
    repSlope: 0.052,
    minWage: 2500,
    maxWage: 145000,
    budgetHeadroom: 1.14,
    minClubBudget: 200000,
    maxClubBudget: 2400000
  },
  'primeira-liga': {
    anchorWeekly: 13000,
    refOvr: 72,
    refRep: 73,
    ovrSlopeUp: 0.105,
    ovrSlopeDown: 0.095,
    repSlope: 0.048,
    minWage: 2000,
    maxWage: 98000,
    budgetHeadroom: 1.14,
    minClubBudget: 160000,
    maxClubBudget: 1600000
  },
  'eredivisie': {
    anchorWeekly: 12000,
    refOvr: 70,
    refRep: 73,
    ovrSlopeUp: 0.105,
    ovrSlopeDown: 0.095,
    repSlope: 0.048,
    minWage: 2000,
    maxWage: 98000,
    budgetHeadroom: 1.14,
    minClubBudget: 160000,
    maxClubBudget: 1900000
  },
  'pro-league': {
    anchorWeekly: 11500,
    refOvr: 71,
    refRep: 73,
    ovrSlopeUp: 0.100,
    ovrSlopeDown: 0.090,
    repSlope: 0.044,
    minWage: 2000,
    maxWage: 90000,
    budgetHeadroom: 1.14,
    minClubBudget: 150000,
    maxClubBudget: 1300000
  },
  'j1-league': {
    anchorWeekly: 3200,
    refOvr: 72,
    refRep: 76,
    ovrSlopeUp: 0.195,
    ovrSlopeDown: 0.095,
    repSlope: 0.042,
    minWage: 1000,
    maxWage: 14500,
    budgetHeadroom: 1.16,
    minClubBudget: 60000,
    maxClubBudget: 280000,
    lowerClubMaxWage: 8500
  },
  'j2-league': {
    anchorWeekly: 1650,
    refOvr: 68,
    refRep: 70,
    ovrSlopeUp: 0.175,
    ovrSlopeDown: 0.090,
    repSlope: 0.036,
    minWage: 500,
    maxWage: 8000,
    budgetHeadroom: 1.16,
    minClubBudget: 32000,
    maxClubBudget: 140000
  },
  'j3-league': {
    anchorWeekly: 1000,
    refOvr: 65,
    refRep: 64,
    ovrSlopeUp: 0.155,
    ovrSlopeDown: 0.085,
    repSlope: 0.032,
    minWage: 500,
    maxWage: 5000,
    budgetHeadroom: 1.18,
    minClubBudget: 18000,
    maxClubBudget: 75000
  },
  'uefa-tournament': {
    anchorWeekly: 18000,
    refOvr: 74,
    refRep: 76,
    ovrSlopeUp: 0.105,
    ovrSlopeDown: 0.095,
    repSlope: 0.042,
    minWage: 3000,
    maxWage: 140000,
    budgetHeadroom: 1.14,
    minClubBudget: 220000,
    maxClubBudget: 1800000
  }
};

const DEFAULT_WAGE_PROFILE: LeagueWageProfile = {
  anchorWeekly: 18000,
  refOvr: 74,
  refRep: 74,
  ovrSlopeUp: 0.105,
  ovrSlopeDown: 0.095,
  repSlope: 0.040,
  minWage: 1500,
  maxWage: 180000,
  budgetHeadroom: 1.14,
  minClubBudget: 200000,
  maxClubBudget: 2000000
};

export function getLeagueWageProfile(league?: LeagueKey | string): LeagueWageProfile {
  if (!league) return DEFAULT_WAGE_PROFILE;
  return LEAGUE_WAGE_PROFILES[String(league)] || DEFAULT_WAGE_PROFILE;
}

/**
 * Exact formula for a player's realistic weekly wage inside a given club & league.
 * Deterministic and cleanly rounded to €1k (or €0.5k below €10k).
 */
export function calculateRealisticPlayerWage(
  player: Pick<Player, 'id' | 'name' | 'ovr' | 'age' | 'potential' | 'position' | 'rareSkills' | 'isYouthRegen'>,
  club?: Pick<Club, 'id' | 'league' | 'reputation' | 'tier'> | null
): number {
  const league = club?.league;
  const profile = getLeagueWageProfile(league);

  const ovr = Math.max(50, Math.min(96, player.ovr || profile.refOvr));
  const age = Math.max(15, Math.min(45, player.age || 25));
  const potential = Math.max(ovr, Math.min(99, player.potential || ovr));
  const clubRep = Math.max(55, Math.min(99, club?.reputation || profile.refRep));

  // 1. OVR curve relative to league median starter
  const dOvr = ovr - profile.refOvr;
  const ovrFactor = dOvr >= 0
    ? Math.exp(Math.min(18, dOvr) * profile.ovrSlopeUp)
    : Math.exp(Math.max(-22, dOvr) * profile.ovrSlopeDown);

  // 2. Club stature / reputation multiplier inside the league
  const dRep = Math.max(-18, Math.min(20, clubRep - profile.refRep));
  const repFactor = Math.exp(dRep * profile.repSlope);

  // 3. Age curve (youth earn less unless already elite; peak 25-30 earn highest; veterans stay strong if high OVR)
  let ageFactor = 1.0;
  if (age <= 18) {
    ageFactor = ovr >= 82 ? 0.78 : ovr >= 76 ? 0.62 : 0.45;
  } else if (age <= 20) {
    ageFactor = ovr >= 85 ? 0.90 : ovr >= 78 ? 0.74 : 0.56;
  } else if (age <= 22) {
    ageFactor = ovr >= 86 ? 1.00 : 0.76;
  } else if (age <= 24) {
    ageFactor = 0.90;
  } else if (age <= 29) {
    ageFactor = 1.04;
  } else if (age === 30) {
    ageFactor = 1.02;
  } else if (age <= 32) {
    ageFactor = 0.96;
  } else if (age <= 34) {
    ageFactor = 0.88;
  } else {
    ageFactor = 0.78;
  }

  // Slight wonderkid/rare-skill pedigree bump (non-compounding)
  const rareBonus = Math.min(0.10, (player.rareSkills?.length || 0) * 0.04);
  const wonderkidBonus = age <= 21 && potential - ovr >= 8 ? 0.08 : 0;

  // Position nuance: attackers slightly higher, GK slightly lower
  let posFactor = 1.0;
  if (player.position === 'ST' || player.position === 'CF' || player.position === 'LW' || player.position === 'RW') {
    posFactor = 1.04;
  } else if (player.position === 'GK') {
    posFactor = 0.90;
  }

  // Deterministic subtle individual differentiation (±5%)
  const jitter = 0.95 + stableHash01(`${player.id}:${player.name || ''}`) * 0.10;

  let raw = profile.anchorWeekly * ovrFactor * repFactor * ageFactor * posFactor * (1 + rareBonus + wonderkidBonus) * jitter;

  // Fine-tune mega-club superstar hierarchy realistically
  if (club?.id === 'barcelona') {
    // 37-player squad: target ~€4.0M–€4.6M/wk (€208M–€240M/yr), top ~€350k–€460k
    raw *= 0.56;
  } else if (club?.id === 'real_madrid') {
    // 38-player squad: target ~€4.5M–€5.3M/wk (€235M–€275M/yr), top Mbappé ~€460k–€520k
    raw *= 0.52;
  } else if (club?.id === 'man_city') {
    raw *= 0.88;
  } else if (club?.id === 'arsenal') {
    raw *= 0.78;
  } else if (club?.id === 'liverpool') {
    raw *= 0.80;
  } else if (club?.id === 'chelsea') {
    raw *= 0.90;
  } else if (club?.id === 'psg') {
    raw *= 0.82;
  } else if (club?.id === 'bayern') {
    raw *= 0.68;
  } else if (club?.id === 'inter') {
    raw *= 0.92;
  } else if (club?.id === 'avispa-fukuoka') {
    // Avispa Fukuoka realistic top ~¥85M/yr (€10k/wk max)
    raw *= 1.15;
  }

  // Lower-club soft ceiling inside top-5 / J1 so small clubs don't carry outsized salaries
  let maxAllowed = profile.maxWage;
  if (profile.lowerClubMaxWage && clubRep <= profile.refRep - 5) {
    maxAllowed = Math.min(maxAllowed, profile.lowerClubMaxWage);
  }
  if (league === 'premier-league' && clubRep <= 75) {
    maxAllowed = Math.min(maxAllowed, 90000);
  } else if (league === 'laliga' && clubRep <= 75) {
    maxAllowed = Math.min(maxAllowed, 55000);
  } else if (league === 'j1-league' && club?.id === 'avispa-fukuoka') {
    maxAllowed = Math.min(maxAllowed, 10000);
  }

  // Enforce youth regen realistic cap
  if (player.isYouthRegen && age <= 20) {
    raw *= 0.75;
  }

  const clamped = Math.max(profile.minWage, Math.min(maxAllowed, raw));
  return roundRealisticWage(clamped);
}

/**
 * Computes the EXACT sum of weekly wages for all players currently assigned to a club.
 */
export function computeClubExactWageSpend(
  clubId: string,
  players: Record<string, Player>
): number {
  let sum = 0;
  for (const p of Object.values(players)) {
    if (p && p.clubId === clubId && !p.isRetired) {
      sum += p.wage || 0;
    }
  }
  return sum;
}

/**
 * Computes a realistic club wage budget anchored to its actual squad wage sum and league tier.
 */
export function computeClubRealisticWageBudget(
  club: Pick<Club, 'id' | 'league' | 'reputation' | 'tier' | 'isTournamentOnly'>,
  exactWageSpend: number
): number {
  if (club.id === 'free_agent') return 0;
  const profile = getLeagueWageProfile(club.league);
  const raw = Math.max(profile.minClubBudget, exactWageSpend * profile.budgetHeadroom);
  return roundWageBudget(Math.min(profile.maxClubBudget, raw));
}

/**
 * Adjusts a club's wage budget immediately upon promotion or relegation
 * so the cap moves to the new division's economic scale (relegated clubs face genuine wage-bill pressure).
 */
export function computeAdjustedWageBudgetForLeagueMove(
  club: Club,
  newLeague: LeagueKey,
  exactWageSpend: number,
  moveType: 'promoted' | 'relegated'
): number {
  const newProfile = getLeagueWageProfile(newLeague);
  const prevBudget = club.wageBudget || exactWageSpend || newProfile.minClubBudget;

  if (moveType === 'relegated') {
    // Relegated clubs drop sharply toward the lower league cap (max 65% of prior cap or lower-league ceiling),
    // creating authentic pressure to offload/cut high earners when spend exceeds the new cap.
    const slashed = prevBudget * 0.65;
    const cappedByLeague = Math.max(newProfile.minClubBudget, Math.min(newProfile.maxClubBudget * 0.90, slashed));
    return roundWageBudget(cappedByLeague);
  }

  // Promoted clubs gain headroom aligned to the higher division
  const boosted = Math.max(prevBudget * 1.25, newProfile.minClubBudget, exactWageSpend * 1.15);
  return roundWageBudget(Math.min(newProfile.maxClubBudget, boosted));
}

/**
 * Re-synchronizes `club.currentWageSpend` to the exact sum of every player's `wage`
 * across ALL clubs (0 mismatch guarantee).
 */
export function syncAllClubWageSpends(
  clubs: Record<string, Club>,
  players: Record<string, Player>
): Record<string, Club> {
  const sums = new Map<string, number>();
  for (const p of Object.values(players)) {
    if (!p || !p.clubId || p.clubId === 'free_agent' || p.isRetired) continue;
    sums.set(p.clubId, (sums.get(p.clubId) || 0) + (p.wage || 0));
  }
  const nextClubs: Record<string, Club> = {};
  for (const [cId, club] of Object.entries(clubs)) {
    if (!club) continue;
    const exactSum = cId === 'free_agent' ? 0 : (sums.get(cId) || 0);
    if (club.currentWageSpend === exactSum) {
      nextClubs[cId] = club;
    } else {
      nextClubs[cId] = {
        ...club,
        currentWageSpend: exactSum
      };
    }
  }
  return nextClubs;
}

/**
 * Recalculates realistic wages for ALL players across all 17 leagues (+ free agents / tournament clubs),
 * rounds every wage to €1k or €0.5k, sets `club.currentWageSpend` to the EXACT player wage sum,
 * and calibrates `club.wageBudget` cleanly.
 * NEVER modifies player OVR, attributes, clubId, or contract years.
 */
export function rebalanceAllWorldWages(
  players: Record<string, Player>,
  clubs: Record<string, Club>
): { players: Record<string, Player>; clubs: Record<string, Club>; updatedPlayers: number } {
  const nextPlayers: Record<string, Player> = {};
  let updatedPlayers = 0;

  for (const [pId, p] of Object.entries(players)) {
    if (!p) continue;
    const club = p.clubId && p.clubId !== 'free_agent' ? clubs[p.clubId] : null;
    // Free agents priced against a neutral European Challenger/2nd-tier baseline so they remain affordable/realistic
    const effectiveClub = club || {
      id: 'free_agent',
      league: (p.ovr || 70) >= 82 ? 'premier-league' : (p.ovr || 70) >= 76 ? 'eredivisie' : 'championship',
      reputation: Math.max(66, Math.min(84, p.ovr || 70)),
      tier: (p.ovr || 70) >= 82 ? 'Upper' : 'Mid'
    };
    const nextWage = calculateRealisticPlayerWage(p, effectiveClub as Club);
    if (p.wage !== nextWage) {
      updatedPlayers++;
      nextPlayers[pId] = { ...p, wage: nextWage };
    } else {
      nextPlayers[pId] = p;
    }
  }

  const syncedClubs = syncAllClubWageSpends(clubs, nextPlayers);
  const nextClubs: Record<string, Club> = {};
  for (const [cId, club] of Object.entries(syncedClubs)) {
    if (!club) continue;
    if (cId === 'free_agent') {
      nextClubs[cId] = { ...club, currentWageSpend: 0, wageBudget: 0 };
      continue;
    }
    const nextBudget = computeClubRealisticWageBudget(club, club.currentWageSpend || 0);
    nextClubs[cId] = {
      ...club,
      wageBudget: nextBudget
    };
  }

  return { players: nextPlayers, clubs: nextClubs, updatedPlayers };
}

/**
 * Computes a realistic league-aware wage demand when a player negotiates a transfer to `buyerClub`.
 * - Moving J-League -> Europe jumps salary up to European league levels.
 * - Moving Europe -> J-League drops salary to J-League levels (with marquee exception for OVR 78+ stars joining J1).
 * - Moving to a lower league never demands top-league wages.
 */
export function calculateLeagueAwareWageDemand(
  player: Player,
  buyerClub: Club,
  interestScore: number,
  role: Player['squadRole'],
  sellerLeague?: LeagueKey | string
): {
  wageDemand: number;
  minAcceptableWage: number;
} {
  const buyerProfile = getLeagueWageProfile(buyerClub.league);
  const marketWageAtBuyer = calculateRealisticPlayerWage(player, buyerClub);
  const currentWage = roundRealisticWage(player.wage || buyerProfile.minWage);
  const isBuyerJ1 = buyerClub.league === 'j1-league';
  const isBuyerJ = buyerClub.league === 'j1-league' || buyerClub.league === 'j2-league' || buyerClub.league === 'j3-league';
  const isMarqueeToJ1 = isBuyerJ1 && (player.ovr || 0) >= 78;
  const fromLowerToHigher = sellerLeague && getLeagueWageProfile(sellerLeague).anchorWeekly < buyerProfile.anchorWeekly * 0.75;

  // Base demand anchors to buyer league scale so lower-league clubs aren't hit with top-league demands,
  // while step-ups (e.g. J1 -> PL) jump realistically to the buyer league's market rate.
  let baseDemand: number;
  if (isMarqueeToJ1) {
    // Marquee foreign/star signing exception for J1 clubs (e.g. Iniesta / Podolski / Villa tier offers)
    baseDemand = Math.min(40000, Math.max(marketWageAtBuyer * 1.6, Math.min(currentWage * 0.65, 35000)));
  } else if (isBuyerJ && !fromLowerToHigher && currentWage > buyerProfile.maxWage) {
    // Returning/dropping to J-League adapts down toward J-League reality
    baseDemand = marketWageAtBuyer * 1.10;
  } else if (currentWage > buyerProfile.maxWage * 1.15) {
    // Dropping to a clearly lower division caps demand around buyer league's top tier
    baseDemand = Math.min(buyerProfile.maxWage, marketWageAtBuyer * 1.15);
  } else if (fromLowerToHigher) {
    // Moving up to a richer league jumps to buyer league market rate (minimum +10% raise)
    baseDemand = Math.max(currentWage * 1.10, marketWageAtBuyer);
  } else {
    // Within comparable league: blend current wage raise and buyer market rate
    baseDemand = Math.max(currentWage * 1.06, (currentWage + marketWageAtBuyer) / 2);
  }

  let wageDemand = baseDemand;
  if (role === '絶対的主力') wageDemand *= 1.06;
  if (interestScore < 35) wageDemand *= 1.18;
  else if (interestScore >= 78) wageDemand *= 0.96;

  // Hard ceiling respect (except J1 marquee signings)
  if (!isMarqueeToJ1) {
    wageDemand = Math.min(buyerProfile.maxWage, Math.max(buyerProfile.minWage, wageDemand));
  } else {
    wageDemand = Math.max(buyerProfile.minWage, Math.min(45000, wageDemand));
  }

  const roundedDemand = roundRealisticWage(wageDemand);
  const roundedMin = Math.max(buyerProfile.minWage, roundRealisticWage(roundedDemand * 0.92));
  return {
    wageDemand: roundedDemand,
    minAcceptableWage: Math.min(roundedDemand, roundedMin)
  };
}
