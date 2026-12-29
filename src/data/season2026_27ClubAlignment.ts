import { Club, LeagueKey, Player } from '../types/game';

/**
 * 2026/27 Season Confirmed 17-League Club Alignment (Total: 330 playable clubs)
 * - J1: 20 / J2: 20 / J3: 20 (栃木シティ in J2, 栃木SC in J3 as separate clubs)
 * - Premier League: 20 / EFL Championship: 24
 * - Bundesliga: 18 / 2. Bundesliga: 18
 * - La Liga: 20 / Segunda División: 22
 * - Serie A: 20 / Serie B: 20
 * - Ligue 1: 18 / Ligue 2: 18
 * - Süper Lig: 18 (19 -> 18, 34 rounds)
 * - Primeira Liga: 18
 * - Eredivisie: 18
 * - Belgian Pro League: 18 (16 -> 18, single table 34 rounds, no playoffs)
 * Saudi Arabia (al_hilal) stays strictly OUTSIDE the 17 playable leagues.
 */

function makeNewClub(
  id: string,
  name: string,
  shortName: string,
  league: LeagueKey,
  division: 1 | 2 | 3,
  country: string,
  reputation: number,
  stadiumName: string,
  stadiumCapacity: number,
  primaryColor: string,
  secondaryColor: string,
  currentFormation: Club['currentFormation'] = '4-2-3-1',
  tier: Club['tier'] = 'Lower'
): Club {
  const isDiv1 = division === 1;
  const transferBudget = isDiv1
    ? Math.max(2500000, Math.round((reputation - 58) * 380000))
    : Math.max(1200000, Math.round((reputation - 55) * 180000));
  const wageBudget = isDiv1
    ? Math.max(240000, Math.round(transferBudget * 0.08))
    : Math.max(120000, Math.round(transferBudget * 0.09));
  return {
    id,
    name,
    shortName,
    league,
    division,
    country,
    tier,
    reputation,
    transferBudget,
    wageBudget,
    currentWageSpend: Math.round(wageBudget * 0.85),
    target: isDiv1 ? 'リーグ残留' : '中位安定',
    fanExpectation: isDiv1 ? '残留最優先' : '中位以上',
    stadiumName,
    stadiumCapacity,
    primaryColor,
    secondaryColor,
    currentFormation,
    playerIds: [],
    isTournamentOnly: false
  };
}

/**
 * 41 newly promoted / added clubs required for exact 2026/27 17-league counts (330 clubs total).
 * Note: `tochigi-city` is already in J2_20_CLUBS, and `bolton` is moved from EXTERNAL_SEARCHABLE_CLUBS.
 */
export const SEASON_2026_27_NEW_CLUBS: Club[] = [
  // 2. Bundesliga (+4) — official squads in officialLiveSync2026_12_28.ts
  makeNewClub('arminia_bielefeld', 'DSC Arminia Bielefeld', 'DSC', '2-bundesliga', 2, 'ドイツ', 70, 'SchücoArena', 27332, '#004E9E', '#FFFFFF', '4-2-3-1', 'Mid'),
  makeNewClub('dynamo_dresden', 'SG Dynamo Dresden', 'SGD', '2-bundesliga', 2, 'ドイツ', 69, 'Rudolf-Harbig-Stadion', 32249, '#FFD200', '#000000', '4-2-3-1', 'Mid'),
  makeNewClub('energie_cottbus', 'FC Energie Cottbus', 'FCE', '2-bundesliga', 2, 'ドイツ', 66, 'LEAG Energie Stadion', 22528, '#E30613', '#FFFFFF', '4-3-3', 'Lower'),
  makeNewClub('vfl_osnabrueck', 'VfL Osnabrück', 'OSN', '2-bundesliga', 2, 'ドイツ', 67, 'Bremer Brücke', 15741, '#582C83', '#FFFFFF', '4-4-2', 'Lower'),

  // EFL Championship (+4 new + bolton moved from non-league-searchable)
  makeNewClub('birmingham_city', 'Birmingham City FC', 'BCFC', 'championship', 2, 'イングランド', 73, "St Andrew's @ Knighthead Park", 29409, '#0046A0', '#FFFFFF', '4-2-3-1', 'Mid'),
  makeNewClub('wrexham', 'Wrexham AFC', 'WXM', 'championship', 2, 'イングランド', 71, 'STōK Cae Ras', 13341, '#DA291C', '#FFFFFF', '3-5-2', 'Mid'),
  makeNewClub('charlton_athletic', 'Charlton Athletic FC', 'CHA', 'championship', 2, 'イングランド', 69, 'The Valley', 27111, '#D4021D', '#FFFFFF', '4-4-2', 'Lower'),
  makeNewClub('lincoln_city', 'Lincoln City FC', 'LIN', 'championship', 2, 'イングランド', 67, 'LNER Stadium', 10780, '#E2001A', '#FFFFFF', '3-5-2', 'Lower'),

  // Segunda División (+5)
  makeNewClub('fc_andorra', 'FC Andorra', 'AND', 'segunda-division', 2, 'スペイン', 66, 'Estadi Nacional', 3306, '#003896', '#FCD116', '4-3-3', 'Lower'),
  makeNewClub('ad_ceuta', 'AD Ceuta FC', 'CEU', 'segunda-division', 2, 'スペイン', 65, 'Estadio Alfonso Murube', 6500, '#FFFFFF', '#000000', '4-2-3-1', 'Lower'),
  makeNewClub('ce_sabadell', 'CE Sabadell FC', 'SAB', 'segunda-division', 2, 'スペイン', 65, 'Nova Creu Alta', 11908, '#0055A5', '#FFFFFF', '4-2-3-1', 'Lower'),
  makeNewClub('celta_fortuna', 'RC Celta Fortuna', 'CLB', 'segunda-division', 2, 'スペイン', 66, 'Estadio Barreiro', 4500, '#8AC3EE', '#FFFFFF', '4-3-3', 'Lower'),
  makeNewClub('real_sociedad_b', 'Real Sociedad B', 'RSB', 'segunda-division', 2, 'スペイン', 66, 'Instalaciones de Zubieta', 2500, '#0067B1', '#FFFFFF', '4-2-3-1', 'Lower'),

  // Serie B (+7)
  makeNewClub('arezzo', 'SS Arezzo', 'ARE', 'serie-b', 2, 'イタリア', 65, 'Stadio Città di Arezzo', 13128, '#6B1C23', '#FFFFFF', '4-3-3', 'Lower'),
  makeNewClub('ascoli', 'Ascoli Calcio 1898', 'ASC', 'serie-b', 2, 'イタリア', 67, 'Stadio Cino e Lillo Del Duca', 11326, '#000000', '#FFFFFF', '4-3-1-2', 'Lower'),
  makeNewClub('avellino', 'US Avellino 1912', 'AVE', 'serie-b', 2, 'イタリア', 67, 'Stadio Partenio-Adriano Lombardi', 10215, '#006E3C', '#FFFFFF', '4-3-1-2', 'Lower'),
  makeNewClub('benevento', 'Benevento Calcio', 'BEN', 'serie-b', 2, 'イタリア', 68, 'Stadio Ciro Vigorito', 16867, '#FFD200', '#D40000', '4-3-3', 'Lower'),
  makeNewClub('padova', 'Calcio Padova', 'PAD', 'serie-b', 2, 'イタリア', 67, 'Stadio Euganeo', 19736, '#FFFFFF', '#E30613', '3-4-2-1', 'Lower'),
  makeNewClub('vicenza', 'LR Vicenza', 'VIC', 'serie-b', 2, 'イタリア', 67, 'Stadio Romeo Menti', 12000, '#E30613', '#FFFFFF', '3-4-1-2', 'Lower'),
  makeNewClub('virtus_entella', 'Virtus Entella', 'ENT', 'serie-b', 2, 'イタリア', 65, 'Stadio Comunale di Chiavari', 5535, '#72B0E1', '#FFFFFF', '3-5-2', 'Lower'),

  // Ligue 1 (+1 new; lorient, paris_fc, troyes promoted from Ligue 2)
  makeNewClub('le_mans', 'Le Mans FC', 'LMFC', 'ligue-1', 1, 'フランス', 69, 'Stade Marie-Marvingt', 25064, '#E30613', '#FFD200', '4-2-3-1', 'Lower'),

  // Ligue 2 (+4)
  makeNewClub('boulogne', 'US Boulogne', 'USB', 'ligue-2', 2, 'フランス', 64, 'Stade de la Libération', 15204, '#E30613', '#000000', '4-4-2', 'Lower'),
  makeNewClub('dijon', 'Dijon FCO', 'DFCO', 'ligue-2', 2, 'フランス', 66, 'Stade Gaston Gérard', 15459, '#E30613', '#FFFFFF', '4-2-3-1', 'Lower'),
  makeNewClub('nancy', 'AS Nancy-Lorraine', 'ASNL', 'ligue-2', 2, 'フランス', 66, 'Stade Marcel Picot', 20087, '#E30613', '#FFFFFF', '4-3-3', 'Lower'),
  makeNewClub('sochaux', 'FC Sochaux-Montbéliard', 'FCSM', 'ligue-2', 2, 'フランス', 67, 'Stade Auguste Bonal', 20005, '#FFD200', '#003882', '4-2-3-1', 'Lower'),

  // Turkish Süper Lig (+5 -> 18 clubs total)
  makeNewClub('kocaelispor', 'Kocaelispor', 'KOC', 'super-lig', 1, 'トルコ', 70, 'Kocaeli Stadyumu', 34829, '#008000', '#000000', '4-2-3-1', 'Lower'),
  makeNewClub('corum_fk', 'Çorum FK', 'COR', 'super-lig', 1, 'トルコ', 68, 'Çorum Şehir Stadyumu', 15000, '#D40000', '#000000', '4-2-3-1', 'Lower'),
  makeNewClub('genclerbirligi', 'Gençlerbirliği SK', 'GEN', 'super-lig', 1, 'トルコ', 69, 'Eryaman Stadyumu', 20560, '#D40000', '#000000', '4-2-3-1', 'Lower'),
  makeNewClub('amed_sk', 'Amed SK', 'AME', 'super-lig', 1, 'トルコ', 68, 'Diyarbakır Stadyumu', 33000, '#008000', '#D40000', '4-2-3-1', 'Lower'),
  makeNewClub('erzurumspor_fk', 'Erzurumspor FK', 'ERZ', 'super-lig', 1, 'トルコ', 68, 'Kazım Karabekir Stadyumu', 21374, '#0055A5', '#FFFFFF', '4-2-3-1', 'Lower'),

  // Portuguese Primeira Liga (+3)
  makeNewClub('maritimo', 'CS Marítimo', 'MAR', 'primeira-liga', 1, 'ポルトガル', 69, 'Estádio do Marítimo', 10600, '#007A3D', '#E30613', '4-2-3-1', 'Lower'),
  makeNewClub('academico_viseu', 'Académico de Viseu FC', 'ACV', 'primeira-liga', 1, 'ポルトガル', 67, 'Estádio do Fontelo', 6912, '#000000', '#FFFFFF', '4-3-3', 'Lower'),
  makeNewClub('alverca', 'FC Alverca', 'ALV', 'primeira-liga', 1, 'ポルトガル', 67, 'Complexo Desportivo de Alverca', 7705, '#0055A5', '#E30613', '4-2-3-1', 'Lower'),

  // Dutch Eredivisie (+4)
  makeNewClub('ado_den_haag', 'ADO Den Haag', 'ADO', 'eredivisie', 1, 'オランダ', 69, 'Bingoal Stadion', 15000, '#008000', '#FFD200', '4-2-3-1', 'Lower'),
  makeNewClub('sc_cambuur', 'SC Cambuur', 'CAM', 'eredivisie', 1, 'オランダ', 68, 'Kooi Stadion', 15000, '#FFD200', '#003882', '4-3-3', 'Lower'),
  makeNewClub('excelsior', 'Excelsior Rotterdam', 'EXC', 'eredivisie', 1, 'オランダ', 68, 'Van Donge & De Roo Stadion', 4500, '#E30613', '#000000', '4-2-3-1', 'Lower'),
  makeNewClub('telstar', 'SC Telstar', 'TEL', 'eredivisie', 1, 'オランダ', 66, '711 Stadion', 5338, '#FFFFFF', '#0055A5', '3-4-2-1', 'Lower'),

  // Belgian Pro League (+4 -> 18 clubs total, single table no playoffs)
  makeNewClub('sk_beveren', 'SK Beveren', 'BEV', 'pro-league', 1, 'ベルギー', 68, 'Freethielstadion', 8190, '#FFD200', '#003882', '4-2-3-1', 'Lower'),
  makeNewClub('lommel_sk', 'Lommel SK', 'LOM', 'pro-league', 1, 'ベルギー', 67, 'Soevereinstadion', 8000, '#008000', '#FFFFFF', '4-3-3', 'Lower'),
  makeNewClub('raal_la_louviere', 'RAAL La Louvière', 'RAA', 'pro-league', 1, 'ベルギー', 67, 'Easi Arena', 8050, '#008000', '#FFFFFF', '3-4-2-1', 'Lower'),
  makeNewClub('zulte_waregem', 'SV Zulte Waregem', 'ZWA', 'pro-league', 1, 'ベルギー', 69, 'Elindus Arena', 12414, '#008000', '#E30613', '4-2-3-1', 'Lower')
];

/**
 * Clubs moving between playable leagues in 2026/27 (carrying players, formations, etc.)
 */
export const SEASON_2026_27_CLUB_LEAGUE_MOVES: Record<string, { league: LeagueKey; division: 1 | 2 | 3 }> = {
  // Premier League <-> Championship
  west_ham: { league: 'championship', division: 2 },
  wolves: { league: 'championship', division: 2 },
  southampton: { league: 'championship', division: 2 },
  leeds_united: { league: 'premier-league', division: 1 },
  sunderland: { league: 'premier-league', division: 1 },
  coventry_city: { league: 'premier-league', division: 1 },
  hull_city: { league: 'premier-league', division: 1 },
  // Bolton moved from non-league-searchable into Championship
  bolton: { league: 'championship', division: 2 },

  // Bundesliga <-> 2. Bundesliga
  wolfsburg: { league: '2-bundesliga', division: 2 },
  heidenheim: { league: '2-bundesliga', division: 2 },
  st_pauli: { league: '2-bundesliga', division: 2 },
  holstein_kiel: { league: '2-bundesliga', division: 2 },
  bochum: { league: '2-bundesliga', division: 2 },
  koln: { league: 'bundesliga', division: 1 },
  hamburg_sv: { league: 'bundesliga', division: 1 },
  schalke_04: { league: 'bundesliga', division: 1 },
  elversberg: { league: 'bundesliga', division: 1 },
  paderborn: { league: 'bundesliga', division: 1 },

  // La Liga <-> Segunda División
  girona: { league: 'segunda-division', division: 2 },
  mallorca: { league: 'segunda-division', division: 2 },
  las_palmas: { league: 'segunda-division', division: 2 },
  leganes: { league: 'segunda-division', division: 2 },
  valladolid: { league: 'segunda-division', division: 2 },
  levante: { league: 'laliga', division: 1 },
  elche: { league: 'laliga', division: 1 },
  racing_santander: { league: 'laliga', division: 1 },
  deportivo: { league: 'laliga', division: 1 },
  malaga: { league: 'laliga', division: 1 },

  // Serie A <-> Serie B
  verona: { league: 'serie-b', division: 2 },
  empoli: { league: 'serie-b', division: 2 },
  sassuolo: { league: 'serie-a', division: 1 },
  frosinone: { league: 'serie-a', division: 1 },

  // Ligue 1 <-> Ligue 2
  reims: { league: 'ligue-2', division: 2 },
  montpellier: { league: 'ligue-2', division: 2 },
  nantes: { league: 'ligue-2', division: 2 },
  saint_etienne: { league: 'ligue-2', division: 2 },
  lorient: { league: 'ligue-1', division: 1 },
  paris_fc: { league: 'ligue-1', division: 1 },
  troyes: { league: 'ligue-1', division: 1 }
};

/**
 * Clubs relegated outside the 17 playable leagues in 2026/27 (removed from playable league tables).
 * Note: `al_hilal` is intentionally NOT touched here and remains outside the 17 playable leagues.
 */
export const SEASON_2026_27_REMOVED_CLUB_IDS: readonly string[] = [
  // J2 (replaced directly by tochigi-city in jLeagueClubsData.ts)
  'azul-claro-numazu',
  // England (to League One)
  'leicester', 'luton_town', 'oxford_united', 'sheffield_wednesday', 'plymouth_argyle',
  // Germany (to 3. Liga)
  'fortuna_dusseldorf', 'preussen_munster', 'ssv_ulm', 'jahn_regensburg',
  // Spain (to Primera Federación)
  'racing_ferrol', 'cartagena', 'huesca', 'mirandes', 'real_zaragoza',
  // Italy (to Serie C)
  'salernitana', 'brescia', 'cosenza', 'cittadella', 'bari', 'reggiana', 'spezia',
  // France (to Championnat National)
  'caen', 'bastia', 'amiens', 'ajaccio', 'martigues',
  // Turkey (to TFF 1. Lig)
  'sivasspor', 'antalyaspor', 'kayserispor', 'bodrum_fk', 'hatayspor', 'adana_demirspor',
  // Portugal (to Liga Portugal 2)
  'boavista', 'sc_farense', 'avs_futebol',
  // Netherlands (to Eerste Divisie)
  'nac_breda', 'heracles_almelo', 'rkc_waalwijk', 'almere_city',
  // Belgium (to Challenger Pro League)
  'fcv_dender', 'beerschot'
];

export const SEASON_2026_27_REMOVED_CLUB_ID_SET = new Set<string>(SEASON_2026_27_REMOVED_CLUB_IDS);

export const PLAYABLE_17_LEAGUE_KEYS: readonly LeagueKey[] = [
  'j1-league', 'j2-league', 'j3-league',
  'premier-league', 'championship',
  'bundesliga', '2-bundesliga',
  'laliga', 'segunda-division',
  'serie-a', 'serie-b',
  'ligue-1', 'ligue-2',
  'super-lig', 'primeira-liga',
  'eredivisie', 'pro-league'
];

/**
 * Expected 2026/27 exact club counts per playable league (sum = 330).
 */
export const EXPECTED_17_LEAGUE_COUNTS: Record<LeagueKey, number> = {
  'j1-league': 20,
  'j2-league': 20,
  'j3-league': 20,
  'premier-league': 20,
  'championship': 24,
  'bundesliga': 18,
  '2-bundesliga': 18,
  'laliga': 20,
  'segunda-division': 22,
  'serie-a': 20,
  'serie-b': 20,
  'ligue-1': 18,
  'ligue-2': 18,
  'super-lig': 18,
  'primeira-liga': 18,
  'eredivisie': 18,
  'pro-league': 18
};

/**
 * Applies the confirmed 2026/27 17-league alignment (330 clubs) idempotently to a clubs map.
 * If `players` is provided, players belonging to removed clubs are safely released to `free_agent`.
 */
export function applySeason2026_27ClubAlignment(
  clubs: Record<string, Club>,
  players?: Record<string, Player>
): Record<string, Club> {
  // 1. Add missing newly promoted clubs
  for (const nc of SEASON_2026_27_NEW_CLUBS) {
    if (!clubs[nc.id]) {
      clubs[nc.id] = { ...nc, playerIds: [] };
    } else {
      clubs[nc.id] = {
        ...clubs[nc.id],
        league: nc.league,
        division: nc.division,
        isTournamentOnly: false
      };
    }
  }

  // 2. Move clubs between leagues (including bolton from non-league-searchable -> championship)
  for (const [clubId, dest] of Object.entries(SEASON_2026_27_CLUB_LEAGUE_MOVES)) {
    const existing = clubs[clubId];
    if (existing) {
      clubs[clubId] = {
        ...existing,
        league: dest.league,
        division: dest.division,
        isTournamentOnly: false
      };
    }
  }

  // 3. Remove clubs relegated outside the 17 playable leagues (never touch al_hilal)
  for (const remId of SEASON_2026_27_REMOVED_CLUB_IDS) {
    if (clubs[remId]) {
      delete clubs[remId];
    }
  }

  // 4. Safely release any player left pointing at a removed club
  if (players) {
    const freeAgentClub = clubs['free_agent'];
    for (const p of Object.values(players)) {
      if (p && SEASON_2026_27_REMOVED_CLUB_ID_SET.has(p.clubId)) {
        p.clubId = 'free_agent';
        p.currentClubId = 'free_agent';
        p.contractYears = 0;
        p.contractYearsRemaining = 0;
        if (freeAgentClub && !freeAgentClub.playerIds.includes(p.id)) {
          freeAgentClub.playerIds.push(p.id);
        }
      }
    }
  }

  return clubs;
}
