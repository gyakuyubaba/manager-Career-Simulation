import { Club, Player } from '../types/game';
import { SEASON_2026_27_REMOVED_CLUB_ID_SET } from './season2026_27ClubAlignment';

type MovePlayerFn = (playerId: string, targetClubId: string, overrides?: Partial<Player>) => void;
type RemovePlayerFn = (playerId: string) => void;

interface VerifiedRestoreEntry {
  playerId: string;
  targetClubId: string;
  /** Optional duplicate clone ID in the target club to remove when keeping playerId */
  replaceDuplicateId?: string;
}

/**
 * Verified 2026-12-29 club assignments for players who were wrongly dumped into `free_agent`
 * due to official-sync gaps, cross-script kanji/romaji mismatches, or recent transfers into
 * clubs that ARE loaded in the 17 playable leagues.
 *
 * Players verified as truly free, retired, or playing outside the 17 leagues
 * (MLS / Saudi / Qatar / Brazil / UAE / amateur / non-loaded leagues) are intentionally NOT listed here.
 */
const VERIFIED_FREE_AGENT_RESTORES: VerifiedRestoreEntry[] = [
  // --- Top European & international stars (OVR >= 79) ---
  { playerId: 'rma_rodrygo', targetClubId: 'real_madrid' },
  { playerId: 'sl_benfica_new26_7_lvarocarre', targetClubId: 'real_madrid' },
  { playerId: 'rso_kubo', targetClubId: 'real_sociedad' },
  { playerId: 'fey_ueda', targetClubId: 'lille' },
  { playerId: 'monaco_13_takumimina', targetClubId: 'monaco' },
  { playerId: 'bay_palhinha', targetClubId: 'sl_benfica' },
  { playerId: 'sevilla_eur26_11_dodilukbak', targetClubId: 'sl_benfica' },
  { playerId: 'juventus_11_duanvlahov', targetClubId: 'besiktas' },
  { playerId: 'stuttgart_eur26_1_alexandern', targetClubId: 'besiktas' },
  { playerId: 'leicester_eur26_8_wilfredndi', targetClubId: 'besiktas' },
  { playerId: 'mci_walker', targetClubId: 'burnley' },
  { playerId: 'leicester_eur26_15_jamievardy', targetClubId: 'burnley' },
  { playerId: 'che_sanchez', targetClubId: 'como' },
  { playerId: 'lyo_caqueret', targetClubId: 'como' },
  { playerId: 'dortmund_2_yancouto', targetClubId: 'como' },
  { playerId: 'newcastle_2_kierantrip', targetClubId: 'wolves' },
  { playerId: 'fulham_eur26_16_raljimnez', targetClubId: 'wolves' },
  { playerId: 'marseille_3_leonardoba', targetClubId: 'roma' },
  { playerId: 'tottenham_7_papematars', targetClubId: 'juventus' },
  { playerId: 'wolfsburg_ger26_1_kamilgraba', targetClubId: 'juventus' },
  { playerId: 'tottenham_13_richarliso', targetClubId: 'trabzonspor' },
  { playerId: 'monaco_4_wilfriedsi', targetClubId: 'galatasaray' },
  { playerId: 'marseille_11_elyewahi', targetClubId: 'nice', replaceDuplicateId: 'off26_nice_sepeelyewahi_11' },
  { playerId: 'nice_eur26_5_mosebombit', targetClubId: 'nice', replaceDuplicateId: 'off26_nice_moisebombitolumpungu_64' },
  { playerId: 'nottingham_forest_eur26_11_jameswardp', targetClubId: 'southampton' },
  { playerId: 'leicester_eur26_1_madsherman', targetClubId: 'west_ham' },
  { playerId: 'frankfurt_eur26_5_arthurthea', targetClubId: 'bologna' },
  { playerId: 'ars_zinchenko', targetClubId: 'royal_antwerp' },
  { playerId: 'ars_sterling', targetClubId: 'feyenoord' },
  { playerId: 'lyo_perri', targetClubId: 'torino' },
  { playerId: 'real_betis_eur26_8_johnnycard', targetClubId: 'atletico_madrid', replaceDuplicateId: 'off26_atletico_madrid_joaocardoso_5' },
  { playerId: 'sevilla_eur26_13_isaacromer', targetClubId: 'sevilla' },
  { playerId: 'psg_fra26_12_marcoasens', targetClubId: 'fenerbahce' },
  { playerId: 'feyenoord_new26_13_inbeomhwan', targetClubId: 'fc_porto' },
  { playerId: 'rennes_fra26_5_sekofofana', targetClubId: 'fc_porto' },
  { playerId: 'afc_ajax_new26_5_josiputalo', targetClubId: 'lazio' },
  { playerId: 'tottenham_15_radudrguin', targetClubId: 'fiorentina' },
  { playerId: 'juventus_ita26_5_nicolfagio', targetClubId: 'fiorentina' },
  { playerId: 'leeds_united_eng26_16_wilfriedgn', targetClubId: 'fiorentina' },
  { playerId: 'athletic_club_5_yuriberchi', targetClubId: 'athletic_club' },
  { playerId: 'nottingham_forest_eur26_8_lexmoreno', targetClubId: 'girona' },
  { playerId: 'leicester_eur26_9_harrywinks', targetClubId: 'cagliari' },
  { playerId: 'lens_eur26_14_mbalanzola', targetClubId: 'cagliari' },
  { playerId: 'leicester_eur26_14_stephymavi', targetClubId: 'watford' },
  { playerId: 'valencia_eur26_3_thierrycor', targetClubId: 'venezia' },
  { playerId: 'sevilla_eur26_8_djibrilsow', targetClubId: 'genoa' },
  { playerId: 'stuttgart_eur26_15_elbilaltou', targetClubId: 'parma' },
  { playerId: 'aston_villa_15_diegocarlo', targetClubId: 'parma' },
  { playerId: 'strasbourg_fra26_1_orepetrovi', targetClubId: 'bournemouth', replaceDuplicateId: 'off26_bournemouth_djordjepetrovic_1' },
  { playerId: 'lyo_matic', targetClubId: 'sassuolo' },
  { playerId: 'psv_eindhoven_new26_13_jerdyschou', targetClubId: 'psv_eindhoven' },

  // --- Verified Japanese players (cross-script kanji/romaji deduplication + true 2026-12-29 clubs) ---
  { playerId: 'reims_keito_nakamura', targetClubId: 'lyon' },
  { playerId: 'nec_nijmegen_new26_13_kodaisano', targetClubId: 'psv_eindhoven' },
  { playerId: 'az_alkmaar_new26_8_seiyamaiku', targetClubId: 'az_alkmaar' },
  { playerId: 'nec_nijmegen_new26_21_kokiogawa', targetClubId: 'fc-machida-zelvia', replaceDuplicateId: 'off26_fc-machida-zelvia_小川航基_9' },
  { playerId: 'JP_000125', targetClubId: 'oh_leuven' },
  { playerId: 'JP_000186', targetClubId: 'sint_truiden' },
  { playerId: 'JP_J1_000264', targetClubId: 'mainz', replaceDuplicateId: 'off26_mainz_sotakawasaki_24' },
  { playerId: 'JP_000181', targetClubId: 'royal_antwerp' },
  { playerId: 'JP_J1_000267', targetClubId: 'st_pauli', replaceDuplicateId: 'off26_st_pauli_taichihara_18' },
  { playerId: 'JP_J1_000306', targetClubId: 'darmstadt', replaceDuplicateId: 'off26_darmstadt_hirokiakiyama_16' },
  { playerId: 'hannover_96_ger26_8_seimuroya', targetClubId: 'fc-tokyo', replaceDuplicateId: 'off26_fc-tokyo_室屋成_2' },
  { playerId: 'sparta_rotterdam_new26_19_shunsukemi', targetClubId: 'sparta_rotterdam' },
  { playerId: 'JP_000089', targetClubId: 'kvc_westerlo', replaceDuplicateId: 'kvc_westerlo_new26_16_isasakamot' },
  { playerId: 'JP_J1_000284', targetClubId: 'sint_truiden' },
  { playerId: 'JP_J1_000324', targetClubId: 'holstein_kiel', replaceDuplicateId: 'off26_holstein_kiel_hirokisekine_32' },
  { playerId: 'omiya-ardija_j26_2_', targetClubId: 'az_alkmaar' },
  { playerId: 'sagan-tosu_j26_2_', targetClubId: 'kvc_westerlo' },
  { playerId: 'magdeburg_ger26_24_tatsuyaito', targetClubId: 'kawasaki-frontale', replaceDuplicateId: 'off26_kawasaki-frontale_伊藤達哉_17' },
  { playerId: 'fagiano-okayama_jtop26_3_佐藤龍之介', targetClubId: 'valencia' },
];

/**
 * Players belonging to non-loaded leagues (e.g. Saudi Pro League) who must be placed in free_agent
 * rather than remaining tied to an unplayable club or previous club.
 */
const FORCE_FREE_AGENT_IDS: string[] = [
  'al_hilal_v26_tr_theohernandez',
];

/**
 * Redundant free-agent IDs that are exact duplicates of a player already active in a loaded club.
 */
const DUPLICATE_FREE_AGENT_IDS_TO_REMOVE: string[] = [
  'afc_ajax_new26_4_diantramaj', // Already in euro_copenhagen as Diant Ramaj (FCK)
];

export function applyFreeAgentClubRestore2026_12_28(
  registry: Record<string, Player>,
  clubsMap: Map<string, Club>,
  movePlayer: MovePlayerFn,
  removePlayer: RemovePlayerFn
): void {
  for (const dupId of DUPLICATE_FREE_AGENT_IDS_TO_REMOVE) {
    if (registry[dupId] && registry[dupId].clubId === 'free_agent') {
      removePlayer(dupId);
    }
  }

  for (const faId of FORCE_FREE_AGENT_IDS) {
    const p = registry[faId];
    if (p && p.clubId !== 'free_agent') {
      movePlayer(faId, 'free_agent', {
        contractYears: 0,
        contractYearsRemaining: 0,
        shirtNumber: undefined,
      });
    }
  }

  for (const entry of VERIFIED_FREE_AGENT_RESTORES) {
    const p = registry[entry.playerId];
    const targetClub = clubsMap.get(entry.targetClubId);
    if (!p || !targetClub) continue;
    // Only restore if currently free_agent or attached to a removed/relegated club (never hijack from another active club)
    if (p.clubId !== 'free_agent' && !SEASON_2026_27_REMOVED_CLUB_ID_SET.has(p.clubId)) continue;

    let inheritedShirt: number | undefined;
    if (entry.replaceDuplicateId && registry[entry.replaceDuplicateId]) {
      const dup = registry[entry.replaceDuplicateId];
      if (dup.clubId === entry.targetClubId) {
        if (dup.shirtNumber && dup.shirtNumber >= 1 && dup.shirtNumber <= 99) {
          inheritedShirt = dup.shirtNumber;
        }
        removePlayer(entry.replaceDuplicateId);
      }
    }

    const contractYears = Math.max(2, p.contractYears || 3);
    movePlayer(entry.playerId, entry.targetClubId, {
      contractYears,
      contractYearsRemaining: Math.max(2, p.contractYearsRemaining || contractYears),
      ...(inheritedShirt ? { shirtNumber: inheritedShirt } : {}),
    });
  }
}
