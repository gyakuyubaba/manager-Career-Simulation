import { Club, FormationName, NationalTeamRecord, Player, Position, TeamTactics } from '../types/game';
import { FIFA_NATION_SEEDS, NationSeedSpec, resolveNationCodeFromNationality } from './fifaRankingsData';
import { getDefaultTacticsForClub } from './tacticsHelper';
import { makeRealPlayer, normalizeCompatiblePlaystyle } from './realPlayersDatabase';

export interface NationalPoolCompletenessResult {
  nationCode: string;
  isComplete: boolean;
  gkCount: number;
  outfieldCount: number;
  defCount: number;
  midCount: number;
  fwdCount: number;
  totalCount: number;
  eligiblePlayerIds: string[];
  missingPositions: string[];
}

export function getPlayerEligibleNationCodes(player: Player): string[] {
  if (player.nationalTeamLockedCode) {
    return [player.nationalTeamLockedCode];
  }
  const codes = new Set<string>();
  const primary = resolveNationCodeFromNationality(player.nationality);
  if (primary) codes.add(primary);
  if (player.birthCountry) {
    const birthCode = resolveNationCodeFromNationality(player.birthCountry);
    if (birthCode) codes.add(birthCode);
  }
  (player.eligibleNationalities || []).forEach(n => {
    const c = resolveNationCodeFromNationality(n);
    if (c) codes.add(c);
  });
  return Array.from(codes);
}

export function checkNationalPoolCompleteness(
  nationCode: string,
  players: Record<string, Player>
): NationalPoolCompletenessResult {
  const eligible = Object.values(players)
    .filter(p => {
      if (!p || p.isRetired || p.id.startsWith('euro_synth_')) return false;
      const eligibleCodes = getPlayerEligibleNationCodes(p);
      return eligibleCodes.includes(nationCode);
    })
    .sort((a, b) => b.ovr - a.ovr);

  const gkCount = eligible.filter(p => p.position === 'GK').length;
  const defCount = eligible.filter(p => ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position)).length;
  const midCount = eligible.filter(p => ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(p.position)).length;
  const fwdCount = eligible.filter(p => ['ST', 'CF', 'LW', 'RW'].includes(p.position)).length;
  const outfieldCount = eligible.length - gkCount;

  const missingPositions: string[] = [];
  if (gkCount < 2) missingPositions.push(`GK(必要2/現在${gkCount})`);
  if (defCount < 4) missingPositions.push(`DF(必要4/現在${defCount})`);
  if (midCount < 4) missingPositions.push(`MF(必要4/現在${midCount})`);
  if (fwdCount < 3) missingPositions.push(`FW(必要3/現在${fwdCount})`);
  if (outfieldCount < 18) missingPositions.push(`FP総数(必要18/現在${outfieldCount})`);

  const isComplete =
    gkCount >= 2 &&
    outfieldCount >= 18 &&
    defCount >= 4 &&
    midCount >= 4 &&
    fwdCount >= 3;

  return {
    nationCode,
    isComplete,
    gkCount,
    outfieldCount,
    defCount,
    midCount,
    fwdCount,
    totalCount: eligible.length,
    eligiblePlayerIds: eligible.map(p => p.id),
    missingPositions
  };
}

export function selectAutoNationalSquadIds(
  eligiblePlayerIds: string[],
  players: Record<string, Player>,
  limit: number = 26
): string[] {
  const pool = eligiblePlayerIds
    .map(id => players[id])
    .filter(p => p && !p.isRetired)
    .sort((a, b) => b.ovr - a.ovr);

  const selected: string[] = [];
  const used = new Set<string>();
  const addByFilter = (fn: (p: Player) => boolean, count: number) => {
    for (const p of pool) {
      if (selected.length >= limit || count <= 0) break;
      if (!used.has(p.id) && fn(p)) {
        used.add(p.id);
        selected.push(p.id);
        count--;
      }
    }
  };

  addByFilter(p => p.position === 'GK', 3);
  addByFilter(p => p.position === 'CB', 4);
  addByFilter(p => ['LB', 'LWB', 'RB', 'RWB'].includes(p.position), 4);
  addByFilter(p => ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(p.position), 7);
  addByFilter(p => ['ST', 'CF', 'LW', 'RW'].includes(p.position), 6);

  for (const p of pool) {
    if (selected.length >= limit) break;
    if (!used.has(p.id)) {
      used.add(p.id);
      selected.push(p.id);
    }
  }

  return selected;
}

const DEFAULT_NATIONAL_MANAGERS: Record<string, string> = {
  JPN: '森保 一',
  ENG: 'Thomas Tuchel',
  ESP: 'Luis de la Fuente',
  FRA: 'Didier Deschamps',
  GER: 'Julian Nagelsmann',
  ITA: 'Luciano Spalletti',
  POR: 'Roberto Martínez',
  NED: 'Ronald Koeman',
  BEL: 'Rudi Garcia',
  TUR: 'Vincenzo Montella',
  ARG: 'Lionel Scaloni',
  BRA: 'Carlo Ancelotti',
  CRO: 'Zlatko Dalić',
  URU: 'Marcelo Bielsa',
  COL: 'Néstor Lorenzo',
  USA: 'Mauricio Pochettino',
  MEX: 'Javier Aguirre',
  MAR: 'Walid Regragui',
  SEN: 'Pape Thiaw',
  KOR: '洪 明甫'
};

const DEFAULT_NATIONAL_FORMATIONS: Partial<Record<string, FormationName>> = {
  JPN: '3-4-2-1',
  ARG: '4-4-2',
  FRA: '4-2-3-1',
  ESP: '4-3-3',
  ENG: '4-2-3-1',
  BRA: '4-2-3-1',
  POR: '4-3-3',
  NED: '4-2-3-1',
  BEL: '4-2-3-1',
  ITA: '3-5-2',
  GER: '4-2-3-1',
  URU: '4-3-3',
  COL: '4-2-3-1',
  CRO: '4-3-3',
  MAR: '4-1-4-1',
  USA: '4-2-3-1',
  SEN: '4-2-3-1',
  SUI: '3-4-2-1',
  MEX: '4-3-3',
  DEN: '3-5-2',
  IRN: '4-2-3-1',
  AUT: '4-2-3-1',
  KOR: '4-2-3-1',
  ECU: '4-4-2',
  UKR: '4-2-3-1',
  AUS: '4-4-2',
  TUR: '4-2-3-1',
  SWE: '4-4-2',
  WAL: '3-4-3',
  HUN: '3-4-2-1',
  SRB: '3-4-1-2',
  CAN: '4-4-2',
  EGY: '4-3-3',
  POL: '3-5-2',
  PAR: '4-4-2',
  NOR: '4-4-2',
  ALG: '4-3-3',
  PER: '3-5-2',
  CIV: '4-3-3',
  RUS: '4-2-3-1',
  CHI: '4-2-3-1',
  SCO: '4-2-3-1',
  CZE: '3-4-2-1',
  NGA: '4-2-3-1',
  GRE: '4-2-3-1'
};

const FALLBACK_NATIONAL_FORMATIONS: FormationName[] = [
  '4-2-3-1',
  '4-3-3',
  '4-4-2',
  '3-4-2-1',
  '3-5-2',
  '4-1-4-1',
  '4-3-3 Holding',
  '5-3-2'
];

export function getDefaultNationalFormation(nationCode: string): FormationName {
  const mapped = DEFAULT_NATIONAL_FORMATIONS[nationCode];
  if (mapped) return mapped;
  let sum = 0;
  for (let i = 0; i < nationCode.length; i++) sum = (sum * 31 + nationCode.charCodeAt(i)) >>> 0;
  return FALLBACK_NATIONAL_FORMATIONS[sum % FALLBACK_NATIONAL_FORMATIONS.length];
}

export function createNationalVirtualClub(
  seed: NationSeedSpec,
  playerIds: string[],
  formation?: FormationName
): Club {
  const resolvedFormation = formation || getDefaultNationalFormation(seed.code);
  return {
    id: `nt_${seed.code}`,
    name: `${seed.name}代表`,
    shortName: seed.shortName,
    league: 'national-team' as unknown as Club['league'],
    division: 1,
    country: seed.name,
    tier: seed.reputation >= 88 ? 'Elite' : seed.reputation >= 80 ? 'Upper' : seed.reputation >= 72 ? 'Mid' : 'Lower',
    reputation: seed.reputation,
    transferBudget: 0,
    wageBudget: 0,
    currentWageSpend: 0,
    target: seed.expectation as Club['target'],
    fanExpectation: seed.expectation as Club['fanExpectation'],
    stadiumName: `${seed.name} ナショナルスタジアム`,
    stadiumCapacity: 60000,
    primaryColor: seed.primaryColor,
    secondaryColor: seed.secondaryColor,
    currentFormation: resolvedFormation,
    playerIds,
    isTournamentOnly: true
  };
}

/**
 * Generates an ephemeral opponent squad in memory for non-playable opponent countries
 * (countries with incomplete pools). Never injected into playable user pools.
 */
export function buildTransientOpponentNationalSquad(
  seed: NationSeedSpec,
  existingRealPlayers: Player[] = []
): { club: Club; players: Record<string, Player>; tactics: TeamTactics } {
  const tempPlayers: Record<string, Player> = {};
  const ids: string[] = [];

  for (const rp of existingRealPlayers) {
    tempPlayers[rp.id] = rp;
    ids.push(rp.id);
  }

  const baseOvr = Math.max(58, Math.min(84, Math.round(seed.reputation * 0.92)));
  const templatePositions: Position[] = [
    'GK', 'GK', 'GK',
    'CB', 'CB', 'CB', 'CB', 'LB', 'LB', 'RB', 'RB',
    'CDM', 'CDM', 'CM', 'CM', 'CAM', 'LW', 'RW',
    'ST', 'ST', 'CF', 'LM', 'RM'
  ];

  // Fill only missing slots up to 23
  for (let i = 0; i < templatePositions.length && ids.length < 23; i++) {
    const pos = templatePositions[i];
    if (pos === 'GK' && Object.values(tempPlayers).filter(p => p.position === 'GK').length >= 3 && i < 3) {
      continue;
    }
    const pId = `nt_ai_${seed.code}_${i + 1}`;
    const ovr = Math.max(56, Math.min(84, baseOvr - Math.floor(i / 5) * 2 + (i % 3) - 1));
    const player = makeRealPlayer(
      pId,
      `${seed.shortName} 代表メンバー ${i + 1}`,
      `nt_${seed.code}`,
      pos,
      23 + (i % 7),
      seed.name,
      ovr,
      ovr + 2,
      1000000,
      5000,
      i + 1,
      pos === 'LB' ? '左' : '右',
      normalizeCompatiblePlaystyle(pos)
    );
    tempPlayers[pId] = player;
    ids.push(pId);
  }

  const formation = getDefaultNationalFormation(seed.code);
  const club = createNationalVirtualClub(seed, ids, formation);
  const tactics = getDefaultTacticsForClub(club, tempPlayers);
  return { club, players: tempPlayers, tactics };
}

export function buildInitialNationalTeams(
  players: Record<string, Player>
): Record<string, NationalTeamRecord> {
  const result: Record<string, NationalTeamRecord> = {};
  const eligibleByNation = new Map<string, Player[]>();
  for (const p of Object.values(players)) {
    if (!p || p.isRetired || p.id.startsWith('euro_synth_')) continue;
    for (const code of getPlayerEligibleNationCodes(p)) {
      const list = eligibleByNation.get(code);
      if (list) list.push(p);
      else eligibleByNation.set(code, [p]);
    }
  }

  for (const seed of FIFA_NATION_SEEDS) {
    const eligible = (eligibleByNation.get(seed.code) || []).sort((a, b) => b.ovr - a.ovr);
    const gkCount = eligible.filter(p => p.position === 'GK').length;
    const defCount = eligible.filter(p => ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p.position)).length;
    const midCount = eligible.filter(p => ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(p.position)).length;
    const fwdCount = eligible.filter(p => ['ST', 'CF', 'LW', 'RW'].includes(p.position)).length;
    const outfieldCount = eligible.length - gkCount;
    const isComplete =
      gkCount >= 2 &&
      outfieldCount >= 18 &&
      defCount >= 4 &&
      midCount >= 4 &&
      fwdCount >= 3;
    const eligiblePlayerIds = eligible.map(p => p.id);

    const poolStatus: NationalTeamRecord['poolStatus'] = isComplete
      ? 'complete'
      : eligible.length >= 8
        ? 'partial'
        : 'non_playable_template';

    const autoIds = eligiblePlayerIds.length > 0
      ? selectAutoNationalSquadIds(eligiblePlayerIds, players, 23)
      : [];

    const defaultFormation = getDefaultNationalFormation(seed.code);
    let tactics: TeamTactics;
    if (isComplete) {
      const virtualClub = createNationalVirtualClub(seed, autoIds, defaultFormation);
      tactics = getDefaultTacticsForClub(virtualClub, players);
    } else {
      const transient = buildTransientOpponentNationalSquad(
        seed,
        autoIds.map(id => players[id]).filter(Boolean)
      );
      tactics = transient.tactics;
    }

    result[seed.code] = {
      code: seed.code,
      name: seed.name,
      shortName: seed.shortName,
      flag: seed.flag,
      confederation: seed.confederation,
      primaryColor: seed.primaryColor,
      secondaryColor: seed.secondaryColor,
      currentManagerName: DEFAULT_NATIONAL_MANAGERS[seed.code] || `${seed.name}代表監督`,
      formation: defaultFormation,
      tactics,
      squadPlayerIds: eligiblePlayerIds,
      announcedPlayerIds: autoIds,
      isSquadAnnounced: false,
      poolStatus,
      reputation: seed.reputation,
      expectation: seed.expectation
    };
  }

  return result;
}
