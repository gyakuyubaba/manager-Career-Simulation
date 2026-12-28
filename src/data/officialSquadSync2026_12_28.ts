import { Club, PlayStyle, Player, Position } from '../types/game';
import { makeRealPlayer } from './realPlayersDatabase';
import { normalizePlayerNameKey } from '../engine/dataValidator';

interface OfficialPlayerSpec {
  /** Exact canonical/display name to use when creating or matching */
  name: string;
  /** Alternative search substrings/IDs for matching existing players in registry */
  match: string[];
  shirtNumber: number;
  position: Position;
  altPositions?: Position[];
  age?: number;
  nationality?: string;
  ovr?: number;
  potential?: number;
  preferredFoot?: '右' | '左' | '両足';
  playstyle?: PlayStyle;
  isLoaned?: boolean;
  loanFromClubId?: string;
}

type MovePlayerFn = (
  playerId: string,
  targetClubId: string,
  overrides?: Partial<Player>
) => void;

type RemovePlayerFn = (playerId: string) => void;

/**
 * Verified 2026-12-28 official first-team squad specifications for 19 clubs
 * across the 6 primary leagues (3+ clubs per league).
 *
 * Sources retrieved 2026-12-28:
 * - Premier League (premierleague.com, arsenal.com, mancity.com, liverpool-ynwa.jp)
 * - La Liga (fcbarcelona.com, realmadrid.com, atleticodemadrid.com)
 * - Bundesliga (fcbayern.com, dfb.de, bvb.de)
 * - Serie A (inter.it, acmilan.com, juventus.com)
 * - Ligue 1 (psg.fr, asmonaco.com, om.fr / lephoceen.fr)
 * - J1 League (jleague.jp/club/{fukuoka,kobe,hiroshima,kashima}/player, antlers.co.jp, sanfrecce.co.jp)
 */
export const OFFICIAL_SQUAD_SPECS_2026_12_28: Record<string, OfficialPlayerSpec[]> = {
  // ============================================================================
  // PREMIER LEAGUE (3 clubs)
  // ============================================================================
  arsenal: [
    { name: 'David Raya', match: ['ars_raya', 'david raya'], shirtNumber: 1, position: 'GK', age: 31, nationality: 'スペイン', ovr: 86, potential: 88, playstyle: 'ビルドアップ型GK' },
    { name: 'Kepa Arrizabalaga', match: ['bou_kepa', 'kepa arrizabalaga'], shirtNumber: 13, position: 'GK', age: 32, nationality: 'スペイン', ovr: 80, potential: 81, playstyle: 'ショットストッパー' },
    { name: 'Illan Meslier', match: ['illan meslier'], shirtNumber: 30, position: 'GK', age: 26, nationality: 'フランス', ovr: 78, potential: 82, playstyle: 'ショットストッパー' },
    { name: 'Tommy Setford', match: ['tommy setford'], shirtNumber: 35, position: 'GK', age: 20, nationality: 'イングランド', ovr: 68, potential: 80, playstyle: 'ビルドアップ型GK' },
    { name: 'William Saliba', match: ['ars_saliba', 'william saliba'], shirtNumber: 2, position: 'CB', age: 25, nationality: 'フランス', ovr: 88, potential: 92, playstyle: 'ボール運べるCB' },
    { name: 'Cristhian Mosquera', match: ['cristhian mosquera'], shirtNumber: 3, position: 'CB', age: 22, nationality: 'スペイン', ovr: 79, potential: 87, playstyle: 'ハードタックラー' },
    { name: 'Ben White', match: ['ars_white', 'ben white'], shirtNumber: 4, position: 'RB', altPositions: ['CB'], age: 29, nationality: 'イングランド', ovr: 84, potential: 85, playstyle: '守備的SB' },
    { name: 'Piero Hincapié', match: ['lev_hincapie', 'piero hincapi'], shirtNumber: 5, position: 'CB', altPositions: ['LB'], age: 24, nationality: 'エクアドル', ovr: 83, potential: 88, playstyle: 'ボール運べるCB' },
    { name: 'Gabriel Magalhães', match: ['ars_gabriel', 'gabriel magalh'], shirtNumber: 6, position: 'CB', age: 29, nationality: 'ブラジル', ovr: 87, potential: 89, playstyle: 'ボール運べるCB' },
    { name: 'Jurriën Timber', match: ['ars_timber', 'jurriën timber', 'jurrien timber'], shirtNumber: 12, position: 'LB', altPositions: ['RB', 'CB'], age: 25, nationality: 'オランダ', ovr: 83, potential: 87, playstyle: '守備的SB' },
    { name: 'Ezri Konsa', match: ['ezri konsa'], shirtNumber: 15, position: 'CB', altPositions: ['RB'], age: 29, nationality: 'イングランド', ovr: 82, potential: 83, playstyle: 'ハードタックラー' },
    { name: 'Riccardo Calafiori', match: ['ars_calafiori', 'riccardo calafiori'], shirtNumber: 33, position: 'LB', altPositions: ['CB'], age: 24, nationality: 'イタリア', ovr: 83, potential: 88, playstyle: '攻撃的SB' },
    { name: 'Myles Lewis-Skelly', match: ['myles lewis-skelly'], shirtNumber: 49, position: 'LB', altPositions: ['CDM', 'CM'], age: 20, nationality: 'イングランド', ovr: 78, potential: 88, playstyle: '攻撃的SB' },
    { name: 'Martin Ødegaard', match: ['ars_odegaard', 'degaard'], shirtNumber: 8, position: 'CAM', altPositions: ['CM'], age: 28, nationality: 'ノルウェー', ovr: 88, potential: 90, playstyle: 'チャンスメイカー' },
    { name: 'Eberechi Eze', match: ['eberechi eze'], shirtNumber: 10, position: 'CAM', altPositions: ['LW', 'CM'], age: 28, nationality: 'イングランド', ovr: 83, potential: 85, playstyle: 'チャンスメイカー' },
    { name: 'Mikel Merino', match: ['ars_merino', 'mikel merino'], shirtNumber: 23, position: 'CM', altPositions: ['CDM'], age: 30, nationality: 'スペイン', ovr: 83, potential: 84, playstyle: 'ボックストゥボックス' },
    { name: 'Martín Zubimendi', match: ['rso_zubimendi', 'zubimendi'], shirtNumber: 36, position: 'CDM', altPositions: ['CM'], age: 27, nationality: 'スペイン', ovr: 85, potential: 88, playstyle: 'アンカー' },
    { name: 'Bruno Guimarães', match: ['bruno guimar'], shirtNumber: 39, position: 'CM', altPositions: ['CDM'], age: 29, nationality: 'ブラジル', ovr: 86, potential: 87, playstyle: 'ボックストゥボックス' },
    { name: 'Declan Rice', match: ['ars_rice', 'declan rice'], shirtNumber: 41, position: 'CDM', altPositions: ['CM'], age: 27, nationality: 'イングランド', ovr: 88, potential: 90, playstyle: 'アンカー' },
    { name: 'Ife Ibrahim', match: ['ife ibrahim'], shirtNumber: 44, position: 'CM', altPositions: ['CDM'], age: 18, nationality: 'イングランド', ovr: 65, potential: 80, playstyle: 'ボックストゥボックス' },
    { name: 'Theo Julienne', match: ['theo julienne'], shirtNumber: 45, position: 'CM', altPositions: ['CAM'], age: 18, nationality: 'イングランド', ovr: 64, potential: 79, playstyle: 'チャンスメイカー' },
    { name: 'Bukayo Saka', match: ['ars_saka', 'bukayo saka'], shirtNumber: 7, position: 'RW', altPositions: ['LW'], age: 25, nationality: 'イングランド', ovr: 89, potential: 93, playstyle: '俊足ドリブラー' },
    { name: 'Viktor Gyökeres', match: ['viktor gy'], shirtNumber: 14, position: 'ST', age: 28, nationality: 'スウェーデン', ovr: 86, potential: 88, playstyle: 'ゴールゲッター' },
    { name: 'Christos Tzolis', match: ['christos tzolis'], shirtNumber: 17, position: 'LW', altPositions: ['RW', 'CAM'], age: 24, nationality: 'ギリシャ', ovr: 79, potential: 84, playstyle: '俊足ドリブラー' },
    { name: 'Noni Madueke', match: ['che_madueke', 'noni madueke'], shirtNumber: 20, position: 'RW', altPositions: ['LW'], age: 24, nationality: 'イングランド', ovr: 81, potential: 86, playstyle: '俊足ドリブラー' },
    { name: 'Fábio Vieira', match: ['fc_porto_new26_18_fbiovieira', 'bio vieira', 'fabio vieira'], shirtNumber: 21, position: 'CAM', altPositions: ['CM', 'RW'], age: 26, nationality: 'ポルトガル', ovr: 78, potential: 82, playstyle: 'チャンスメイカー' },
    { name: 'Ethan Nwaneri', match: ['arsenal_eng26_3_ethannwane', 'ethan nwaneri'], shirtNumber: 22, position: 'CAM', altPositions: ['RW', 'CM'], age: 19, nationality: 'イングランド', ovr: 78, potential: 90, playstyle: 'チャンスメイカー' },
    { name: 'Reiss Nelson', match: ['reiss nelson'], shirtNumber: 24, position: 'LW', altPositions: ['RW'], age: 27, nationality: 'イングランド', ovr: 76, potential: 79, playstyle: '俊足ドリブラー' },
    { name: 'Kai Havertz', match: ['ars_havertz', 'kai havertz'], shirtNumber: 29, position: 'ST', altPositions: ['CAM', 'CF'], age: 27, nationality: 'ドイツ', ovr: 84, potential: 86, playstyle: 'ターゲットマン' },
    { name: 'Max Dowman', match: ['max dowman'], shirtNumber: 56, position: 'CAM', altPositions: ['RW'], age: 16, nationality: 'イングランド', ovr: 69, potential: 88, playstyle: 'チャンスメイカー' }
  ],

  man_city: [
    { name: 'Gianluigi Donnarumma', match: ['psg_donnarumma', 'donnarumma'], shirtNumber: 1, position: 'GK', age: 27, nationality: 'イタリア', ovr: 88, potential: 91, playstyle: 'ショットストッパー' },
    { name: 'Marcus Bettinelli', match: ['marcus bettinelli'], shirtNumber: 13, position: 'GK', age: 34, nationality: 'イングランド', ovr: 72, potential: 72, playstyle: 'ショットストッパー' },
    { name: 'Gerónimo Rulli', match: ['rulli'], shirtNumber: 28, position: 'GK', age: 34, nationality: 'アルゼンチン', ovr: 79, potential: 79, playstyle: 'ショットストッパー' },
    { name: 'Rúben Dias', match: ['mci_dias', 'ben dias', 'ruben dias'], shirtNumber: 3, position: 'CB', age: 29, nationality: 'ポルトガル', ovr: 89, potential: 90, playstyle: 'ボール運べるCB' },
    { name: 'Marc Guéhi', match: ['marc gu'], shirtNumber: 6, position: 'CB', age: 26, nationality: 'イングランド', ovr: 84, potential: 87, playstyle: 'ボール運べるCB' },
    { name: 'Rayan Aït-Nouri', match: ['wolves_eur26_8_rayanatnou', 't-nouri', 'ait-nouri'], shirtNumber: 21, position: 'LB', altPositions: ['LWB'], age: 25, nationality: 'アルジェリア', ovr: 81, potential: 85, playstyle: '攻撃的SB' },
    { name: 'Vitor Reis', match: ['vitor reis'], shirtNumber: 22, position: 'CB', age: 20, nationality: 'ブラジル', ovr: 74, potential: 86, playstyle: 'ボール運べるCB' },
    { name: 'Joško Gvardiol', match: ['mci_gvardiol', 'gvardiol'], shirtNumber: 24, position: 'LB', altPositions: ['CB'], age: 24, nationality: 'クロアチア', ovr: 86, potential: 91, playstyle: '攻撃的SB' },
    { name: 'Matheus Nunes', match: ['matheus nunes'], shirtNumber: 27, position: 'CM', altPositions: ['RB'], age: 28, nationality: 'ポルトガル', ovr: 80, potential: 82, playstyle: 'ボックストゥボックス' },
    { name: 'Abdukodir Khusanov', match: ['lens_fra26_3_abdukodirk', 'khusanov'], shirtNumber: 45, position: 'CB', altPositions: ['RB'], age: 22, nationality: 'ウズベキスタン', ovr: 78, potential: 86, playstyle: 'ハードタックラー' },
    { name: 'Rico Lewis', match: ['mci_lewis', 'rico lewis'], shirtNumber: 82, position: 'RB', altPositions: ['CDM', 'CM'], age: 22, nationality: 'イングランド', ovr: 80, potential: 88, playstyle: '攻撃的SB' },
    { name: 'Kaden Braithwaite', match: ['kaden braithwaite'], shirtNumber: 61, position: 'CB', age: 18, nationality: 'イングランド', ovr: 67, potential: 80, playstyle: 'ボール運べるCB' },
    { name: 'Elliot Anderson', match: ['elliot anderson'], shirtNumber: 5, position: 'CM', altPositions: ['CAM', 'CDM'], age: 24, nationality: 'イングランド', ovr: 79, potential: 85, playstyle: 'ボックストゥボックス' },
    { name: 'Mateo Kovačić', match: ['mci_kovacic', 'kova'], shirtNumber: 8, position: 'CM', altPositions: ['CDM'], age: 32, nationality: 'クロアチア', ovr: 83, potential: 83, playstyle: 'ボックストゥボックス' },
    { name: 'Rayan Cherki', match: ['lyo_cherki', 'rayan cherki'], shirtNumber: 10, position: 'CAM', altPositions: ['RW', 'LW'], age: 23, nationality: 'フランス', ovr: 83, potential: 89, playstyle: 'チャンスメイカー' },
    { name: 'Enzo Fernández', match: ['che_enzo', 'enzo fern'], shirtNumber: 17, position: 'CM', altPositions: ['CDM', 'CAM'], age: 25, nationality: 'アルゼンチン', ovr: 85, potential: 89, playstyle: 'チャンスメイカー' },
    { name: 'Claudio Echeverri', match: ['man_city_eng26_5_claudioech', 'echeverri'], shirtNumber: 30, position: 'CAM', altPositions: ['LW', 'RW'], age: 20, nationality: 'アルゼンチン', ovr: 76, potential: 88, playstyle: 'チャンスメイカー' },
    { name: 'Ayyoub Bouaddi', match: ['ayyoub bouaddi'], shirtNumber: 32, position: 'CM', altPositions: ['CDM'], age: 19, nationality: 'フランス', ovr: 76, potential: 88, playstyle: 'ボックストゥボックス' },
    { name: 'Nico O\'Reilly', match: ['man_city_eng26_3_jicooreill', 'o\'reilly'], shirtNumber: 33, position: 'CM', altPositions: ['CAM', 'LB'], age: 21, nationality: 'イングランド', ovr: 76, potential: 86, playstyle: 'ボックストゥボックス' },
    { name: 'Phil Foden', match: ['mci_foden', 'phil foden'], shirtNumber: 47, position: 'RW', altPositions: ['CAM', 'LW'], age: 26, nationality: 'イングランド', ovr: 88, potential: 91, playstyle: 'チャンスメイカー' },
    { name: 'Iliman Ndiaye', match: ['iliman ndiaye'], shirtNumber: 7, position: 'LW', altPositions: ['ST', 'CAM'], age: 26, nationality: 'セネガル', ovr: 80, potential: 83, playstyle: '俊足ドリブラー' },
    { name: 'Erling Haaland', match: ['mci_haaland', 'erling haaland'], shirtNumber: 9, position: 'ST', age: 26, nationality: 'ノルウェー', ovr: 91, potential: 94, playstyle: 'ゴールゲッター' },
    { name: 'Jérémy Doku', match: ['mci_doku', 'doku'], shirtNumber: 11, position: 'LW', altPositions: ['RW'], age: 24, nationality: 'ベルギー', ovr: 84, potential: 88, playstyle: '俊足ドリブラー' },
    { name: 'Allan', match: ['mci_allan'], shirtNumber: 37, position: 'RW', altPositions: ['ST'], age: 20, nationality: 'ブラジル', ovr: 71, potential: 82, playstyle: '俊足ドリブラー' },
    { name: 'Antoine Semenyo', match: ['bou_semenyo', 'antoine semenyo'], shirtNumber: 42, position: 'RW', altPositions: ['ST', 'LW'], age: 26, nationality: 'ガーナ', ovr: 82, potential: 86, playstyle: '俊足ドリブラー' },
    { name: 'Ryan McAidoo', match: ['ryan mcaidoo'], shirtNumber: 56, position: 'RW', altPositions: ['LW'], age: 18, nationality: 'イングランド', ovr: 65, potential: 80, playstyle: '俊足ドリブラー' }
  ],

  liverpool: [
    { name: 'Alisson Becker', match: ['liv_alisson', 'alisson becker'], shirtNumber: 1, position: 'GK', age: 34, nationality: 'ブラジル', ovr: 88, potential: 88, playstyle: 'ショットストッパー' },
    { name: 'Giorgi Mamardashvili', match: ['mamardashvili'], shirtNumber: 25, position: 'GK', age: 26, nationality: 'ジョージア', ovr: 84, potential: 88, playstyle: 'ショットストッパー' },
    { name: 'Freddie Woodman', match: ['freddie woodman'], shirtNumber: 28, position: 'GK', age: 29, nationality: 'イングランド', ovr: 73, potential: 73, playstyle: 'ショットストッパー' },
    { name: 'Vítězslav Jaroš', match: ['jaro'], shirtNumber: 56, position: 'GK', age: 25, nationality: 'チェコ', ovr: 72, potential: 77, playstyle: 'ショットストッパー' },
    { name: 'Harvey Davies', match: ['harvey davies'], shirtNumber: 95, position: 'GK', age: 23, nationality: 'イングランド', ovr: 67, potential: 74, playstyle: 'ショットストッパー' },
    { name: 'Joe Gomez', match: ['joe gomez'], shirtNumber: 2, position: 'CB', altPositions: ['RB', 'LB'], age: 29, nationality: 'イングランド', ovr: 80, potential: 81, playstyle: 'ハードタックラー' },
    { name: 'Virgil van Dijk', match: ['liv_vandijk', 'van dijk'], shirtNumber: 4, position: 'CB', age: 35, nationality: 'オランダ', ovr: 88, potential: 88, playstyle: 'ボール運べるCB' },
    { name: 'Jérémy Jacquet', match: ['jacquet'], shirtNumber: 5, position: 'CB', age: 21, nationality: 'フランス', ovr: 77, potential: 86, playstyle: 'ボール運べるCB' },
    { name: 'Milos Kerkez', match: ['bou_kerkez', 'milos kerkez'], shirtNumber: 6, position: 'LB', altPositions: ['LWB'], age: 23, nationality: 'ハンガリー', ovr: 81, potential: 87, playstyle: '攻撃的SB' },
    { name: 'Conor Bradley', match: ['liv_bradley', 'conor bradley'], shirtNumber: 12, position: 'RB', altPositions: ['RWB'], age: 23, nationality: '北アイルランド', ovr: 80, potential: 86, playstyle: '攻撃的SB' },
    { name: 'Giovanni Leoni', match: ['parma_ita26_4_giovannile', 'giovanni leoni'], shirtNumber: 15, position: 'CB', age: 20, nationality: 'イタリア', ovr: 75, potential: 87, playstyle: 'ボール運べるCB' },
    { name: 'Kostas Tsimikas', match: ['tsimikas'], shirtNumber: 21, position: 'LB', age: 30, nationality: 'ギリシャ', ovr: 78, potential: 78, playstyle: '攻撃的SB' },
    { name: 'Jeremie Frimpong', match: ['lev_frimpong', 'frimpong'], shirtNumber: 30, position: 'RWB', altPositions: ['RB', 'RM', 'RW'], age: 26, nationality: 'オランダ', ovr: 85, potential: 89, playstyle: 'スピードスター' },
    { name: 'Ronald Araújo', match: ['bar_araujo', 'ronald ara'], shirtNumber: 33, position: 'CB', altPositions: ['RB'], age: 27, nationality: 'ウルグアイ', ovr: 86, potential: 89, playstyle: 'ボール運べるCB' },
    { name: '遠藤 航 (Wataru Endo)', match: ['liv_endo', 'wataru endo', '遠藤 航'], shirtNumber: 3, position: 'CDM', altPositions: ['CB'], age: 33, nationality: '日本', ovr: 80, potential: 80, playstyle: 'アンカー' },
    { name: 'Florian Wirtz', match: ['lev_wirtz', 'florian wirtz'], shirtNumber: 7, position: 'CAM', altPositions: ['LW', 'CM'], age: 23, nationality: 'ドイツ', ovr: 89, potential: 94, playstyle: 'チャンスメイカー' },
    { name: 'Dominik Szoboszlai', match: ['liv_szoboszlai', 'szoboszlai'], shirtNumber: 8, position: 'CAM', altPositions: ['CDM', 'RB', 'CM', 'RW'], age: 26, nationality: 'ハンガリー', ovr: 84, potential: 88, playstyle: 'ボックストゥボックス' },
    { name: 'Alexis Mac Allister', match: ['liv_macallister', 'mac allister'], shirtNumber: 10, position: 'CM', altPositions: ['CDM'], age: 28, nationality: 'アルゼンチン', ovr: 86, potential: 88, playstyle: 'チャンスメイカー' },
    { name: 'Ryan Gravenberch', match: ['liv_gravenberch', 'gravenberch'], shirtNumber: 38, position: 'CDM', altPositions: ['CM'], age: 24, nationality: 'オランダ', ovr: 85, potential: 90, playstyle: 'ボックストゥボックス' },
    { name: 'Trey Nyoni', match: ['trey nyoni'], shirtNumber: 42, position: 'CM', altPositions: ['CAM'], age: 19, nationality: 'イングランド', ovr: 72, potential: 86, playstyle: 'ボックストゥボックス' },
    { name: 'Alexander Isak', match: ['alexander isak'], shirtNumber: 9, position: 'ST', altPositions: ['CF'], age: 27, nationality: 'スウェーデン', ovr: 88, potential: 91, playstyle: 'ラインブレイカー' },
    { name: 'Federico Chiesa', match: ['liv_chiesa', 'federico chiesa'], shirtNumber: 14, position: 'RW', altPositions: ['LW'], age: 29, nationality: 'イタリア', ovr: 81, potential: 82, playstyle: 'スピードスター' },
    { name: 'Cody Gakpo', match: ['liv_gakpo', 'cody gakpo'], shirtNumber: 18, position: 'LW', altPositions: ['ST'], age: 27, nationality: 'オランダ', ovr: 83, potential: 85, playstyle: 'チャンスメイカー' },
    { name: 'Hugo Ekitiké', match: ['frankfurt_eur26_14_hugoekitik', 'ekitik'], shirtNumber: 22, position: 'ST', altPositions: ['CF', 'LW'], age: 24, nationality: 'フランス', ovr: 82, potential: 88, playstyle: 'ラインブレイカー' },
    { name: 'Bradley Barcola', match: ['psg_barcola', 'bradley barcola'], shirtNumber: 29, position: 'LW', altPositions: ['RW'], age: 24, nationality: 'フランス', ovr: 85, potential: 90, playstyle: '俊足ドリブラー' },
    { name: 'Rio Ngumoha', match: ['rio ngumoha'], shirtNumber: 73, position: 'LW', altPositions: ['RW'], age: 18, nationality: 'イングランド', ovr: 71, potential: 87, playstyle: '俊足ドリブラー' },
    { name: 'Jayden Danns', match: ['jayden danns'], shirtNumber: 76, position: 'ST', age: 20, nationality: 'イングランド', ovr: 70, potential: 82, playstyle: 'ゴールゲッター' }
  ],

  // ============================================================================
  // LA LIGA (3 clubs)
  // ============================================================================
  barcelona: [
    { name: 'Joan García', match: ['joan garc'], shirtNumber: 1, position: 'GK', age: 25, nationality: 'スペイン', ovr: 83, potential: 89, playstyle: 'ビルドアップ型GK' },
    { name: 'Wojciech Szczęsny', match: ['szcz'], shirtNumber: 13, position: 'GK', age: 36, nationality: 'ポーランド', ovr: 83, potential: 83, playstyle: 'ショットストッパー' },
    { name: 'Dominik Livaković', match: ['livakovi'], shirtNumber: 25, position: 'GK', age: 31, nationality: 'クロアチア', ovr: 80, potential: 80, playstyle: 'ショットストッパー' },
    { name: 'João Cancelo', match: ['cancelo'], shirtNumber: 2, position: 'RB', altPositions: ['LB', 'RM'], age: 32, nationality: 'ポルトガル', ovr: 84, potential: 84, playstyle: '攻撃的SB' },
    { name: 'Alejandro Balde', match: ['bar_balde', 'alejandro balde'], shirtNumber: 3, position: 'LB', age: 23, nationality: 'スペイン', ovr: 84, potential: 89, playstyle: '攻撃的SB' },
    { name: 'Pau Cubarsí', match: ['bar_cubarsi', 'pau cubars'], shirtNumber: 5, position: 'CB', age: 19, nationality: 'スペイン', ovr: 84, potential: 92, playstyle: 'ボール運べるCB' },
    { name: 'Xavi Espart', match: ['xavi espart'], shirtNumber: 12, position: 'RB', age: 19, nationality: 'スペイン', ovr: 71, potential: 83, playstyle: '攻撃的SB' },
    { name: 'Andreas Christensen', match: ['christensen'], shirtNumber: 15, position: 'CB', altPositions: ['CDM'], age: 30, nationality: 'デンマーク', ovr: 82, potential: 82, playstyle: 'ボール運べるCB' },
    { name: 'Gerard Martín', match: ['gerard mart'], shirtNumber: 18, position: 'LB', altPositions: ['CB'], age: 24, nationality: 'スペイン', ovr: 75, potential: 81, playstyle: '守備的SB' },
    { name: 'Jules Koundé', match: ['bar_kounde', 'jules kound'], shirtNumber: 23, position: 'RB', altPositions: ['CB'], age: 28, nationality: 'フランス', ovr: 86, potential: 88, playstyle: '守備的SB' },
    { name: 'Eric García', match: ['eric garc'], shirtNumber: 24, position: 'CB', altPositions: ['CDM'], age: 25, nationality: 'スペイン', ovr: 80, potential: 83, playstyle: 'ボール運べるCB' },
    { name: 'Brian Fariñas', match: ['brian fari'], shirtNumber: 4, position: 'CM', age: 20, nationality: 'スペイン', ovr: 71, potential: 82, playstyle: 'チャンスメイカー' },
    { name: 'Gavi', match: ['bar_gavi', 'gavi'], shirtNumber: 6, position: 'CM', altPositions: ['CAM'], age: 22, nationality: 'スペイン', ovr: 85, potential: 91, playstyle: 'ボックストゥボックス' },
    { name: 'Fermín López', match: ['bar_fermin', 'ferm'], shirtNumber: 7, position: 'CAM', altPositions: ['CM', 'LW'], age: 23, nationality: 'スペイン', ovr: 82, potential: 88, playstyle: 'ボックストゥボックス' },
    { name: 'Pedri', match: ['bar_pedri', 'pedri'], shirtNumber: 8, position: 'CM', altPositions: ['CAM'], age: 24, nationality: 'スペイン', ovr: 89, potential: 93, playstyle: 'チャンスメイカー' },
    { name: 'Rodri', match: ['mci_rodri', 'rodri'], shirtNumber: 16, position: 'CDM', altPositions: ['CM'], age: 30, nationality: 'スペイン', ovr: 90, potential: 90, playstyle: 'アンカー' },
    { name: 'Dani Olmo', match: ['bar_olmo', 'dani olmo'], shirtNumber: 20, position: 'CAM', altPositions: ['LW', 'CM'], age: 28, nationality: 'スペイン', ovr: 85, potential: 87, playstyle: 'チャンスメイカー' },
    { name: 'Frenkie de Jong', match: ['bar_dejong', 'frenkie de jong'], shirtNumber: 21, position: 'CM', altPositions: ['CDM'], age: 29, nationality: 'オランダ', ovr: 87, potential: 88, playstyle: 'チャンスメイカー' },
    { name: 'Marc Bernal', match: ['marc bernal'], shirtNumber: 22, position: 'CDM', altPositions: ['CM'], age: 19, nationality: 'スペイン', ovr: 75, potential: 88, playstyle: 'アンカー' },
    { name: 'Gabriel Jesus', match: ['ars_jesus', 'gabriel jesus'], shirtNumber: 9, position: 'ST', altPositions: ['LW', 'RW', 'CF'], age: 29, nationality: 'ブラジル', ovr: 82, potential: 83, playstyle: 'ゴールゲッター' },
    { name: 'Lamine Yamal', match: ['bar_yamal', 'lamine yamal'], shirtNumber: 10, position: 'RW', altPositions: ['LW', 'CAM'], age: 19, nationality: 'スペイン', ovr: 89, potential: 96, playstyle: '俊足ドリブラー' },
    { name: 'Raphinha', match: ['bar_raphinha', 'raphinha'], shirtNumber: 11, position: 'LW', altPositions: ['RW', 'CAM'], age: 30, nationality: 'ブラジル', ovr: 87, potential: 87, playstyle: 'スピードスター' },
    { name: 'Karim Adeyemi', match: ['adeyemi'], shirtNumber: 14, position: 'RW', altPositions: ['LW', 'ST'], age: 24, nationality: 'ドイツ', ovr: 81, potential: 86, playstyle: 'スピードスター' },
    { name: 'Anthony Gordon', match: ['anthony gordon'], shirtNumber: 17, position: 'LW', altPositions: ['RW'], age: 25, nationality: 'イングランド', ovr: 83, potential: 87, playstyle: 'スピードスター' },
    { name: 'Roony Bardghji', match: ['bardghji'], shirtNumber: 19, position: 'RW', age: 21, nationality: 'スウェーデン', ovr: 76, potential: 86, playstyle: '俊足ドリブラー' }
  ],

  real_madrid: [
    { name: 'Thibaut Courtois', match: ['rma_courtois', 'courtois'], shirtNumber: 1, position: 'GK', age: 34, nationality: 'ベルギー', ovr: 89, potential: 89, playstyle: 'ショットストッパー' },
    { name: 'Andriy Lunin', match: ['lunin'], shirtNumber: 13, position: 'GK', age: 27, nationality: 'ウクライナ', ovr: 82, potential: 85, playstyle: 'ショットストッパー' },
    { name: 'Raúl Asencio', match: ['real_madrid_esp26_10_ralasencio', 'asencio'], shirtNumber: 2, position: 'CB', age: 23, nationality: 'スペイン', ovr: 79, potential: 86, playstyle: 'ハードタックラー' },
    { name: 'Éder Militão', match: ['rma_militao', 'milit'], shirtNumber: 3, position: 'CB', age: 28, nationality: 'ブラジル', ovr: 86, potential: 88, playstyle: 'ボール運べるCB' },
    { name: 'Dean Huijsen', match: ['bou_huijsen', 'huijsen'], shirtNumber: 4, position: 'CB', age: 21, nationality: 'スペイン', ovr: 81, potential: 89, playstyle: 'ボール運べるCB' },
    { name: 'Trent Alexander-Arnold', match: ['liv_trent', 'alexander-arnold'], shirtNumber: 12, position: 'RB', altPositions: ['CM', 'RM'], age: 28, nationality: 'イングランド', ovr: 87, potential: 88, playstyle: '攻撃的SB' },
    { name: 'Ibrahima Konaté', match: ['liv_konate', 'konat'], shirtNumber: 16, position: 'CB', age: 27, nationality: 'フランス', ovr: 85, potential: 88, playstyle: 'ボール運べるCB' },
    { name: 'Marc Cucurella', match: ['che_cucurella', 'cucurella'], shirtNumber: 17, position: 'LB', age: 28, nationality: 'スペイン', ovr: 83, potential: 84, playstyle: '守備的SB' },
    { name: 'Álvaro Carreras', match: ['sl_benfica_new26_7_lvarocarre', 'carreras'], shirtNumber: 18, position: 'LB', altPositions: ['LWB'], age: 23, nationality: 'スペイン', ovr: 80, potential: 86, playstyle: '攻撃的SB' },
    { name: 'Antonio Rüdiger', match: ['rma_rudiger', 'diger'], shirtNumber: 22, position: 'CB', age: 33, nationality: 'ドイツ', ovr: 86, potential: 86, playstyle: 'ハードタックラー' },
    { name: 'Ferland Mendy', match: ['rma_mendy', 'ferland mendy'], shirtNumber: 23, position: 'LB', age: 31, nationality: 'フランス', ovr: 82, potential: 82, playstyle: '守備的SB' },
    { name: 'Denzel Dumfries', match: ['int_dumfries', 'dumfries'], shirtNumber: 24, position: 'RB', altPositions: ['RWB', 'RM'], age: 30, nationality: 'オランダ', ovr: 83, potential: 83, playstyle: 'スピードスター' },
    { name: 'Jude Bellingham', match: ['rma_bellingham', 'jude bellingham'], shirtNumber: 5, position: 'CAM', altPositions: ['CM'], age: 23, nationality: 'イングランド', ovr: 91, potential: 95, playstyle: 'ボックストゥボックス' },
    { name: 'Eduardo Camavinga', match: ['rma_camavinga', 'camavinga'], shirtNumber: 6, position: 'CM', altPositions: ['CDM', 'LB'], age: 24, nationality: 'フランス', ovr: 86, potential: 91, playstyle: 'ボックストゥボックス' },
    { name: 'Federico Valverde', match: ['rma_valverde', 'valverde'], shirtNumber: 8, position: 'CM', altPositions: ['CDM', 'RW', 'RB'], age: 28, nationality: 'ウルグアイ', ovr: 89, potential: 91, playstyle: 'ボックストゥボックス' },
    { name: 'Aurélien Tchouaméni', match: ['rma_tchouameni', 'tchouam'], shirtNumber: 14, position: 'CDM', altPositions: ['CB', 'CM'], age: 26, nationality: 'フランス', ovr: 86, potential: 89, playstyle: 'アンカー' },
    { name: 'Arda Güler', match: ['rma_guler', 'arda g'], shirtNumber: 15, position: 'CAM', altPositions: ['RW', 'CM'], age: 21, nationality: 'トルコ', ovr: 82, potential: 90, playstyle: 'チャンスメイカー' },
    { name: 'Bernardo Silva', match: ['mci_silva', 'bernardo silva'], shirtNumber: 20, position: 'CM', altPositions: ['CAM', 'RW'], age: 32, nationality: 'ポルトガル', ovr: 86, potential: 86, playstyle: 'チャンスメイカー' },
    { name: 'Thiago Pitarch', match: ['thiago pitarch'], shirtNumber: 27, position: 'CM', age: 19, nationality: 'スペイン', ovr: 68, potential: 81, playstyle: 'ボックストゥボックス' },
    { name: 'Vinícius Júnior', match: ['rma_vinicius', 'cius j'], shirtNumber: 7, position: 'LW', age: 26, nationality: 'ブラジル', ovr: 91, potential: 94, playstyle: '俊足ドリブラー' },
    { name: 'Endrick', match: ['rma_endrick', 'endrick'], shirtNumber: 9, position: 'ST', altPositions: ['RW'], age: 20, nationality: 'ブラジル', ovr: 81, potential: 91, playstyle: 'ゴールゲッター' },
    { name: 'Kylian Mbappé', match: ['rma_mbappe', 'mbapp'], shirtNumber: 10, position: 'ST', altPositions: ['LW'], age: 28, nationality: 'フランス', ovr: 92, potential: 94, playstyle: 'スピードスター' },
    { name: 'Rodrygo', match: ['rma_rodrygo', 'rodrygo'], shirtNumber: 11, position: 'RW', altPositions: ['LW', 'ST'], age: 25, nationality: 'ブラジル', ovr: 86, potential: 89, playstyle: '俊足ドリブラー' },
    { name: 'Carlos Espí', match: ['carlos esp'], shirtNumber: 19, position: 'ST', age: 21, nationality: 'スペイン', ovr: 72, potential: 82, playstyle: 'ターゲットマン' },
    { name: 'Brahim Díaz', match: ['rma_brahim', 'brahim d'], shirtNumber: 21, position: 'CAM', altPositions: ['RW', 'LW'], age: 27, nationality: 'モロッコ', ovr: 83, potential: 85, playstyle: '俊足ドリブラー' },
    { name: 'Yan Diomande', match: ['real_madrid_v26_tr_yandiomande', 'yan diomande'], shirtNumber: 25, position: 'LW', altPositions: ['RW'], age: 20, nationality: 'コートジボワール', ovr: 78, potential: 87, playstyle: '俊足ドリブラー' }
  ],

  atletico_madrid: [
    { name: 'Juan Musso', match: ['juan musso'], shirtNumber: 1, position: 'GK', age: 32, nationality: 'アルゼンチン', ovr: 80, potential: 80, playstyle: 'ショットストッパー' },
    { name: 'Jan Oblak', match: ['jan oblak'], shirtNumber: 13, position: 'GK', age: 33, nationality: 'スロベニア', ovr: 87, potential: 87, playstyle: 'ショットストッパー' },
    { name: 'Salvi Esquivel', match: ['salvi esquivel'], shirtNumber: 25, position: 'GK', age: 21, nationality: 'スペイン', ovr: 67, potential: 77, playstyle: '守備的GK' },
    { name: 'Marcos Llorente', match: ['marcos llorente'], shirtNumber: 14, position: 'RM', altPositions: ['RB', 'RWB', 'CM'], age: 31, nationality: 'スペイン', ovr: 83, potential: 83, playstyle: 'ボックストゥボックス' },
    { name: 'Dávid Hancko', match: ['feyenoord_new26_4_dvidhancko', 'hancko'], shirtNumber: 17, position: 'CB', altPositions: ['LB'], age: 29, nationality: 'スロバキア', ovr: 83, potential: 84, playstyle: 'ボール運べるCB' },
    { name: 'Marc Pubill', match: ['almeria_esp26_7_marcpubill', 'marc pubill'], shirtNumber: 18, position: 'RB', altPositions: ['RWB'], age: 23, nationality: 'スペイン', ovr: 77, potential: 84, playstyle: '攻撃的SB' },
    { name: 'Cristian Romero', match: ['cristian romero'], shirtNumber: 21, position: 'CB', age: 28, nationality: 'アルゼンチン', ovr: 85, potential: 87, playstyle: 'ハードタックラー' },
    { name: 'Álex Grimaldo', match: ['lev_grimaldo', 'grimaldo'], shirtNumber: 22, position: 'LWB', altPositions: ['LB', 'LM'], age: 31, nationality: 'スペイン', ovr: 85, potential: 85, playstyle: '攻撃的SB' },
    { name: 'Robin Le Normand', match: ['le normand'], shirtNumber: 24, position: 'CB', age: 30, nationality: 'スペイン', ovr: 83, potential: 84, playstyle: 'ハードタックラー' },
    { name: 'Obed Vargas', match: ['obed vargas'], shirtNumber: 3, position: 'CM', altPositions: ['CDM'], age: 21, nationality: 'メキシコ', ovr: 73, potential: 82, playstyle: 'ボックストゥボックス' },
    { name: 'Rodrigo Mendoza', match: ['elche_esp26_21_rodrigomen', 'rodrigo mendoza'], shirtNumber: 4, position: 'CM', altPositions: ['CAM'], age: 21, nationality: 'スペイン', ovr: 74, potential: 84, playstyle: 'チャンスメイカー' },
    { name: 'Johnny Cardoso', match: ['real_betis_eur26_8_johnnycard', 'johnny cardoso'], shirtNumber: 5, position: 'CDM', altPositions: ['CM'], age: 25, nationality: 'アメリカ', ovr: 80, potential: 84, playstyle: 'アンカー' },
    { name: 'Koke', match: ['koke'], shirtNumber: 6, position: 'CM', altPositions: ['CDM'], age: 34, nationality: 'スペイン', ovr: 81, potential: 81, playstyle: 'チャンスメイカー' },
    { name: '李 康仁 (Lee Kang-in)', match: ['psg_lee', 'lee kang-in', '李 康仁'], shirtNumber: 7, position: 'CAM', altPositions: ['RW', 'CM'], age: 25, nationality: '韓国', ovr: 82, potential: 86, playstyle: 'チャンスメイカー' },
    { name: 'Pablo Barrios', match: ['pablo barrios'], shirtNumber: 8, position: 'CM', altPositions: ['CDM'], age: 23, nationality: 'スペイン', ovr: 81, potential: 87, playstyle: 'ボックストゥボックス' },
    { name: 'Álex Baena', match: ['baena'], shirtNumber: 10, position: 'CAM', altPositions: ['LM', 'LW'], age: 25, nationality: 'スペイン', ovr: 83, potential: 87, playstyle: 'チャンスメイカー' },
    { name: 'Arnau Ortiz', match: ['arnau ortiz'], shirtNumber: 16, position: 'LM', altPositions: ['LW'], age: 25, nationality: 'スペイン', ovr: 72, potential: 77, playstyle: '俊足ドリブラー' },
    { name: 'Giuliano Simeone', match: ['giuliano simeone'], shirtNumber: 20, position: 'RW', altPositions: ['RM', 'ST'], age: 24, nationality: 'アルゼンチン', ovr: 79, potential: 84, playstyle: 'スピードスター' },
    { name: 'Morten Hjulmand', match: ['hjulmand'], shirtNumber: 23, position: 'CDM', altPositions: ['CM'], age: 27, nationality: 'デンマーク', ovr: 82, potential: 85, playstyle: 'アンカー' },
    { name: 'Alexander Sørloth', match: ['rloth', 'sorloth'], shirtNumber: 9, position: 'ST', age: 31, nationality: 'ノルウェー', ovr: 83, potential: 83, playstyle: 'ターゲットマン' },
    { name: 'Ademola Lookman', match: ['lookman'], shirtNumber: 11, position: 'LW', altPositions: ['CF', 'ST'], age: 29, nationality: 'ナイジェリア', ovr: 84, potential: 85, playstyle: 'シャドーストライカー' },
    { name: 'Jonathan David', match: ['jonathan david'], shirtNumber: 15, position: 'ST', altPositions: ['CF'], age: 26, nationality: 'カナダ', ovr: 83, potential: 86, playstyle: 'ラインブレイカー' },
    { name: 'Julián Álvarez', match: ['lvarez', 'julian alvarez'], shirtNumber: 19, position: 'ST', altPositions: ['CF', 'CAM'], age: 26, nationality: 'アルゼンチン', ovr: 87, potential: 90, playstyle: 'ゴールゲッター' }
  ],

  // ============================================================================
  // BUNDESLIGA (3 clubs)
  // ============================================================================
  bayern: [
    { name: 'Manuel Neuer', match: ['bay_neuer', 'manuel neuer'], shirtNumber: 1, position: 'GK', age: 40, nationality: 'ドイツ', ovr: 84, potential: 84, playstyle: 'ビルドアップ型GK' },
    { name: 'Sven Ulreich', match: ['sven ulreich'], shirtNumber: 26, position: 'GK', age: 38, nationality: 'ドイツ', ovr: 74, potential: 74, playstyle: '守備的GK' },
    { name: 'Jonas Urbig', match: ['jonas urbig'], shirtNumber: 40, position: 'GK', age: 23, nationality: 'ドイツ', ovr: 76, potential: 85, playstyle: 'ビルドアップ型GK' },
    { name: 'Dayot Upamecano', match: ['bay_upamecano', 'upamecano'], shirtNumber: 2, position: 'CB', age: 28, nationality: 'フランス', ovr: 84, potential: 87, playstyle: 'ボール運べるCB' },
    { name: '金 玟哉 (Kim Min-jae)', match: ['bay_kim', 'kim min-jae', '金 玟哉'], shirtNumber: 3, position: 'CB', age: 30, nationality: '韓国', ovr: 83, potential: 85, playstyle: 'ハードタックラー' },
    { name: 'Jonathan Tah', match: ['lev_tah', 'jonathan tah'], shirtNumber: 4, position: 'CB', age: 30, nationality: 'ドイツ', ovr: 85, potential: 85, playstyle: 'ハードタックラー' },
    { name: 'Nathaniel Brown', match: ['nathaniel brown'], shirtNumber: 11, position: 'LB', altPositions: ['LWB'], age: 23, nationality: 'ドイツ', ovr: 77, potential: 85, playstyle: '攻撃的SB' },
    { name: 'Alphonso Davies', match: ['bay_davies', 'alphonso davies'], shirtNumber: 19, position: 'LB', altPositions: ['LWB', 'LM'], age: 26, nationality: 'カナダ', ovr: 85, potential: 88, playstyle: 'スピードスター' },
    { name: '伊藤 洋輝 (Hiroki Ito)', match: ['bay_ito', 'hiroki ito', '伊藤 洋輝'], shirtNumber: 21, position: 'CB', altPositions: ['LB'], age: 27, nationality: '日本', ovr: 81, potential: 84, playstyle: 'ボール運べるCB' },
    { name: 'Sacha Boey', match: ['sacha boey'], shirtNumber: 23, position: 'RB', age: 26, nationality: 'フランス', ovr: 78, potential: 82, playstyle: '攻撃的SB' },
    { name: 'Konrad Laimer', match: ['bay_laimer', 'konrad laimer'], shirtNumber: 27, position: 'RB', altPositions: ['CM', 'CDM'], age: 29, nationality: 'オーストリア', ovr: 81, potential: 82, playstyle: 'ボックストゥボックス' },
    { name: 'Josip Stanišić', match: ['stani'], shirtNumber: 44, position: 'RB', altPositions: ['CB', 'LB'], age: 26, nationality: 'クロアチア', ovr: 80, potential: 83, playstyle: '守備的SB' },
    { name: 'Joshua Kimmich', match: ['bay_kimmich', 'joshua kimmich'], shirtNumber: 6, position: 'CDM', altPositions: ['CM', 'RB'], age: 31, nationality: 'ドイツ', ovr: 87, potential: 87, playstyle: 'チャンスメイカー' },
    { name: 'Tom Bischof', match: ['hoffenheim_ger26_14_tombischof', 'tom bischof'], shirtNumber: 8, position: 'CM', altPositions: ['CAM'], age: 21, nationality: 'ドイツ', ovr: 78, potential: 87, playstyle: 'チャンスメイカー' },
    { name: 'Jamal Musiala', match: ['bay_musiala', 'jamal musiala'], shirtNumber: 10, position: 'CAM', altPositions: ['LW', 'CM'], age: 23, nationality: 'ドイツ', ovr: 89, potential: 94, playstyle: '俊足ドリブラー' },
    { name: 'Ismael Saibari', match: ['saibari'], shirtNumber: 34, position: 'CAM', altPositions: ['CM', 'LW'], age: 25, nationality: 'モロッコ', ovr: 79, potential: 84, playstyle: 'ボックストゥボックス' },
    { name: 'Bara Sapoko Ndiaye', match: ['bara sapoko'], shirtNumber: 39, position: 'CM', age: 19, nationality: 'セネガル', ovr: 65, potential: 79, playstyle: 'ボックストゥボックス' },
    { name: 'Lennart Karl', match: ['lennart karl'], shirtNumber: 42, position: 'CAM', altPositions: ['RW'], age: 18, nationality: 'ドイツ', ovr: 70, potential: 86, playstyle: 'チャンスメイカー' },
    { name: 'Aleksandar Pavlović', match: ['bay_pavlovic', 'pavlovi'], shirtNumber: 45, position: 'CDM', altPositions: ['CM'], age: 22, nationality: 'ドイツ', ovr: 82, potential: 89, playstyle: 'アンカー' },
    { name: 'Serge Gnabry', match: ['bay_gnabry', 'serge gnabry'], shirtNumber: 7, position: 'LW', altPositions: ['RW', 'CAM'], age: 31, nationality: 'ドイツ', ovr: 82, potential: 82, playstyle: 'スピードスター' },
    { name: 'Harry Kane', match: ['bay_kane', 'harry kane'], shirtNumber: 9, position: 'ST', altPositions: ['CF'], age: 33, nationality: 'イングランド', ovr: 90, potential: 90, playstyle: 'ゴールゲッター' },
    { name: 'Luis Díaz', match: ['liv_diaz', 'luis d'], shirtNumber: 14, position: 'LW', altPositions: ['RW'], age: 29, nationality: 'コロンビア', ovr: 85, potential: 86, playstyle: '俊足ドリブラー' },
    { name: 'Michael Olise', match: ['bay_olise', 'michael olise'], shirtNumber: 17, position: 'RW', altPositions: ['CAM'], age: 25, nationality: 'フランス', ovr: 86, potential: 90, playstyle: 'チャンスメイカー' },
    { name: 'Noah Codjo-Evora', match: ['codjo-evora'], shirtNumber: 36, position: 'ST', age: 19, nationality: 'フランス', ovr: 66, potential: 79, playstyle: 'ゴールゲッター' }
  ],

  leverkusen: [
    { name: 'Mark Flekken', match: ['brentford_eur26_1_markflekke', 'mark flekken'], shirtNumber: 1, position: 'GK', age: 33, nationality: 'オランダ', ovr: 80, potential: 80, playstyle: 'ビルドアップ型GK' },
    { name: 'Janis Blaswich', match: ['blaswich'], shirtNumber: 28, position: 'GK', age: 35, nationality: 'ドイツ', ovr: 74, potential: 74, playstyle: 'ショットストッパー' },
    { name: 'Niklas Lomb', match: ['niklas lomb'], shirtNumber: 36, position: 'GK', age: 33, nationality: 'ドイツ', ovr: 69, potential: 69, playstyle: '守備的GK' },
    { name: 'Facundo Medina', match: ['lens_eur26_4_facundomed', 'facundo medina'], shirtNumber: 2, position: 'CB', altPositions: ['LB'], age: 27, nationality: 'アルゼンチン', ovr: 80, potential: 83, playstyle: 'ボール運べるCB' },
    { name: 'Miguel Gutiérrez', match: ['girona_eur26_6_miguelguti', 'miguel guti'], shirtNumber: 3, position: 'LB', altPositions: ['LWB'], age: 25, nationality: 'スペイン', ovr: 81, potential: 85, playstyle: '攻撃的SB' },
    { name: 'Jarell Quansah', match: ['liv_quansah', 'jarell quansah'], shirtNumber: 4, position: 'CB', altPositions: ['RB'], age: 23, nationality: 'イングランド', ovr: 80, potential: 87, playstyle: 'ボール運べるCB' },
    { name: 'Loïc Badé', match: ['sevilla_eur26_4_locbad', 'badé', 'bade'], shirtNumber: 5, position: 'CB', age: 26, nationality: 'フランス', ovr: 81, potential: 84, playstyle: 'ハードタックラー' },
    { name: 'Edmond Tapsoba', match: ['lev_tapsoba', 'tapsoba'], shirtNumber: 12, position: 'CB', age: 27, nationality: 'ブルキナファソ', ovr: 84, potential: 87, playstyle: 'ボール運べるCB' },
    { name: 'Arthur Augusto', match: ['arthur'], shirtNumber: 13, position: 'RB', altPositions: ['RWB'], age: 23, nationality: 'ブラジル', ovr: 75, potential: 82, playstyle: '攻撃的SB' },
    { name: 'Tim Oermann', match: ['bochum_ger26_6_timoermann', 'oermann'], shirtNumber: 15, position: 'CB', altPositions: ['RB'], age: 23, nationality: 'ドイツ', ovr: 74, potential: 82, playstyle: 'ハードタックラー' },
    { name: 'Axel Tape', match: ['axel tape'], shirtNumber: 16, position: 'CB', altPositions: ['CDM'], age: 19, nationality: 'フランス', ovr: 73, potential: 84, playstyle: 'ボール運べるCB' },
    { name: 'Lucas Vázquez', match: ['rma_lucas_vazquez', 'lucas v'], shirtNumber: 21, position: 'RB', altPositions: ['RWB', 'RM'], age: 35, nationality: 'スペイン', ovr: 79, potential: 79, playstyle: '攻撃的SB' },
    { name: 'Jeanuël Belocian', match: ['belocian'], shirtNumber: 44, position: 'CB', altPositions: ['LB'], age: 21, nationality: 'フランス', ovr: 75, potential: 83, playstyle: 'ボール運べるCB' },
    { name: 'Equi Fernández', match: ['equi fern'], shirtNumber: 6, position: 'CDM', altPositions: ['CM'], age: 24, nationality: 'アルゼンチン', ovr: 78, potential: 84, playstyle: 'アンカー' },
    { name: 'Jonas Hofmann', match: ['jonas hofmann'], shirtNumber: 7, position: 'CAM', altPositions: ['RM', 'RW'], age: 34, nationality: 'ドイツ', ovr: 79, potential: 79, playstyle: 'チャンスメイカー' },
    { name: 'Robert Andrich', match: ['lev_andrich', 'robert andrich'], shirtNumber: 8, position: 'CDM', altPositions: ['CM', 'CB'], age: 32, nationality: 'ドイツ', ovr: 81, potential: 81, playstyle: 'アンカー' },
    { name: 'Malik Tillman', match: ['psv_tillman', 'malik tillman'], shirtNumber: 10, position: 'CAM', altPositions: ['CM', 'LW'], age: 24, nationality: 'アメリカ', ovr: 81, potential: 86, playstyle: 'チャンスメイカー' },
    { name: 'Kennet Eichhorn', match: ['eichhorn'], shirtNumber: 18, position: 'CM', altPositions: ['CAM'], age: 17, nationality: 'ドイツ', ovr: 68, potential: 85, playstyle: 'チャンスメイカー' },
    { name: 'Nathan Tella', match: ['nathan tella'], shirtNumber: 23, position: 'RM', altPositions: ['RW', 'RWB'], age: 27, nationality: 'ナイジェリア', ovr: 78, potential: 80, playstyle: 'スピードスター' },
    { name: 'Aleix García', match: ['leverkusen_ger26_4_aleixgarca', 'aleix garc'], shirtNumber: 24, position: 'CM', altPositions: ['CDM'], age: 29, nationality: 'スペイン', ovr: 81, potential: 82, playstyle: 'チャンスメイカー' },
    { name: 'Ibrahim Maza', match: ['hertha_bsc_ger26_16_ibrahimmaz', 'ibrahim maza'], shirtNumber: 30, position: 'CAM', altPositions: ['CM'], age: 21, nationality: 'アルジェリア', ovr: 76, potential: 86, playstyle: 'チャンスメイカー' },
    { name: 'Afonso Moreira', match: ['afonso moreira'], shirtNumber: 9, position: 'LW', altPositions: ['ST'], age: 21, nationality: 'ポルトガル', ovr: 73, potential: 83, playstyle: '俊足ドリブラー' },
    { name: 'Martin Terrier', match: ['lev_terrier', 'martin terrier'], shirtNumber: 11, position: 'LW', altPositions: ['CAM', 'ST'], age: 29, nationality: 'フランス', ovr: 80, potential: 81, playstyle: 'ゴールゲッター' },
    { name: 'Patrik Schick', match: ['lev_schick', 'patrik schick'], shirtNumber: 14, position: 'ST', age: 30, nationality: 'チェコ', ovr: 82, potential: 82, playstyle: 'ゴールゲッター' },
    { name: 'Eliesse Ben Seghir', match: ['monaco_9_eliesseben', 'ben seghir'], shirtNumber: 17, position: 'CAM', altPositions: ['LW'], age: 21, nationality: 'モロッコ', ovr: 78, potential: 87, playstyle: '俊足ドリブラー' },
    { name: 'Moussa Diaby', match: ['leverkusen_v26_dec_moussadiaby', 'moussa diaby'], shirtNumber: 19, position: 'RW', altPositions: ['LW', 'RM'], age: 27, nationality: 'フランス', ovr: 83, potential: 84, playstyle: 'スピードスター' },
    { name: 'Victor Boniface', match: ['lev_boniface', 'victor boniface'], shirtNumber: 22, position: 'ST', age: 26, nationality: 'ナイジェリア', ovr: 83, potential: 86, playstyle: 'ターゲットマン' },
    { name: 'Christian Kofane', match: ['kofane'], shirtNumber: 35, position: 'ST', age: 20, nationality: 'カメルーン', ovr: 74, potential: 84, playstyle: 'ラインブレイカー' },
    { name: 'Montrell Culbreath', match: ['culbreath'], shirtNumber: 42, position: 'RW', age: 19, nationality: 'アメリカ', ovr: 69, potential: 80, playstyle: '俊足ドリブラー' }
  ],

  dortmund: [
    { name: 'Gregor Kobel', match: ['gregor kobel'], shirtNumber: 1, position: 'GK', age: 29, nationality: 'スイス', ovr: 86, potential: 88, playstyle: 'ショットストッパー' },
    { name: 'Patrick Drewes', match: ['bochum_ger26_1_patrickdre', 'patrick drewes'], shirtNumber: 30, position: 'GK', age: 33, nationality: 'ドイツ', ovr: 72, potential: 72, playstyle: '守備的GK' },
    { name: 'Silas Ostrzinski', match: ['ostrzinski'], shirtNumber: 31, position: 'GK', age: 23, nationality: 'ポーランド', ovr: 66, potential: 75, playstyle: '守備的GK' },
    { name: 'Alexander Meyer', match: ['alexander meyer'], shirtNumber: 33, position: 'GK', age: 35, nationality: 'ドイツ', ovr: 74, potential: 74, playstyle: 'ショットストッパー' },
    { name: 'Waldemar Anton', match: ['waldemar anton'], shirtNumber: 3, position: 'CB', age: 30, nationality: 'ドイツ', ovr: 82, potential: 82, playstyle: 'ハードタックラー' },
    { name: 'Nico Schlotterbeck', match: ['schlotterbeck'], shirtNumber: 4, position: 'CB', age: 27, nationality: 'ドイツ', ovr: 85, potential: 88, playstyle: 'ボール運べるCB' },
    { name: 'Ramy Bensebaini', match: ['bensebaini'], shirtNumber: 5, position: 'LB', altPositions: ['CB'], age: 31, nationality: 'アルジェリア', ovr: 78, potential: 78, playstyle: '守備的SB' },
    { name: 'Joane Gadou', match: ['joane gadou'], shirtNumber: 22, position: 'CB', age: 19, nationality: 'フランス', ovr: 72, potential: 85, playstyle: 'ボール運べるCB' },
    { name: 'Daniel Svensson', match: ['daniel svensson'], shirtNumber: 24, position: 'LB', altPositions: ['LWB', 'CM'], age: 24, nationality: 'スウェーデン', ovr: 78, potential: 84, playstyle: '攻撃的SB' },
    { name: 'Julian Ryerson', match: ['julian ryerson'], shirtNumber: 26, position: 'RB', altPositions: ['LB'], age: 29, nationality: 'ノルウェー', ovr: 80, potential: 81, playstyle: '守備的SB' },
    { name: 'Kauã Prates', match: ['prates'], shirtNumber: 36, position: 'LB', altPositions: ['CB'], age: 18, nationality: 'ブラジル', ovr: 67, potential: 81, playstyle: '攻撃的SB' },
    { name: 'Filippo Mané', match: ['filippo man'], shirtNumber: 39, position: 'CB', age: 21, nationality: 'イタリア', ovr: 69, potential: 81, playstyle: 'ハードタックラー' },
    { name: 'Luca Reggiani', match: ['reggiani'], shirtNumber: 49, position: 'CB', age: 18, nationality: 'イタリア', ovr: 65, potential: 79, playstyle: 'ハードタックラー' },
    { name: 'Jobe Bellingham', match: ['sunderland_eng26_12_jobebellin', 'jobe bellingham'], shirtNumber: 7, position: 'CM', altPositions: ['CAM', 'CDM'], age: 21, nationality: 'イングランド', ovr: 78, potential: 87, playstyle: 'ボックストゥボックス' },
    { name: 'Felix Nmecha', match: ['felix nmecha'], shirtNumber: 8, position: 'CM', altPositions: ['CDM'], age: 26, nationality: 'ドイツ', ovr: 81, potential: 85, playstyle: 'ボックストゥボックス' },
    { name: 'Carney Chukwuemeka', match: ['chukwuemeka'], shirtNumber: 17, position: 'CAM', altPositions: ['CM'], age: 23, nationality: 'イングランド', ovr: 77, potential: 85, playstyle: 'ボックストゥボックス' },
    { name: 'Konstantinos Karetsas', match: ['karetsas'], shirtNumber: 19, position: 'CAM', altPositions: ['RW'], age: 19, nationality: 'ギリシャ', ovr: 76, potential: 88, playstyle: 'チャンスメイカー' },
    { name: 'Marcel Sabitzer', match: ['sabitzer'], shirtNumber: 20, position: 'CM', altPositions: ['CAM'], age: 32, nationality: 'オーストリア', ovr: 80, potential: 80, playstyle: 'ボックストゥボックス' },
    { name: 'Emre Can', match: ['emre can'], shirtNumber: 23, position: 'CDM', altPositions: ['CB'], age: 32, nationality: 'ドイツ', ovr: 79, potential: 79, playstyle: 'アンカー' },
    { name: 'Joey Veerman', match: ['joey veerman'], shirtNumber: 25, position: 'CM', altPositions: ['CDM'], age: 28, nationality: 'オランダ', ovr: 82, potential: 83, playstyle: 'チャンスメイカー' },
    { name: 'Justin Lerma', match: ['justin lerma'], shirtNumber: 28, position: 'CM', age: 18, nationality: 'エクアドル', ovr: 68, potential: 83, playstyle: 'ボックストゥボックス' },
    { name: 'Giannis Konstantelias', match: ['dortmund_v26_dec_gianniskonstantelias', 'konstantelias'], shirtNumber: 45, position: 'CAM', altPositions: ['LW', 'CM'], age: 23, nationality: 'ギリシャ', ovr: 79, potential: 86, playstyle: 'チャンスメイカー' },
    { name: 'Serhou Guirassy', match: ['guirassy'], shirtNumber: 9, position: 'ST', age: 30, nationality: 'ギニア', ovr: 85, potential: 85, playstyle: 'ゴールゲッター' },
    { name: 'Maximilian Beier', match: ['maximilian beier'], shirtNumber: 14, position: 'ST', altPositions: ['LW', 'RW'], age: 24, nationality: 'ドイツ', ovr: 80, potential: 85, playstyle: 'ラインブレイカー' },
    { name: 'Fábio Silva', match: ['las_palmas_esp26_18_fbiosilva', 'bio silva', 'fabio silva'], shirtNumber: 21, position: 'ST', altPositions: ['CF'], age: 24, nationality: 'ポルトガル', ovr: 77, potential: 83, playstyle: 'ゴールゲッター' }
  ],

  // ============================================================================
  // SERIE A (3 clubs)
  // ============================================================================
  inter: [
    { name: 'Josep Martínez', match: ['josep mart'], shirtNumber: 1, position: 'GK', age: 28, nationality: 'スペイン', ovr: 79, potential: 82, playstyle: 'ビルドアップ型GK' },
    { name: 'Raffaele Di Gennaro', match: ['di gennaro'], shirtNumber: 12, position: 'GK', age: 33, nationality: 'イタリア', ovr: 69, potential: 69, playstyle: '守備的GK' },
    { name: 'Ivan Provedel', match: ['provedel'], shirtNumber: 49, position: 'GK', age: 32, nationality: 'イタリア', ovr: 81, potential: 81, playstyle: 'ショットストッパー' },
    { name: 'John Stones', match: ['mci_stones', 'john stones'], shirtNumber: 6, position: 'CB', altPositions: ['CDM'], age: 32, nationality: 'イングランド', ovr: 84, potential: 84, playstyle: 'ボール運べるCB' },
    { name: 'Manuel Akanji', match: ['mci_akanji', 'manuel akanji'], shirtNumber: 25, position: 'CB', altPositions: ['RB', 'LB'], age: 31, nationality: 'スイス', ovr: 84, potential: 84, playstyle: 'ハードタックラー' },
    { name: 'Benjamin Pavard', match: ['int_pavard', 'pavard'], shirtNumber: 28, position: 'CB', altPositions: ['RB'], age: 30, nationality: 'フランス', ovr: 84, potential: 85, playstyle: 'ハードタックラー' },
    { name: 'Carlos Augusto', match: ['carlos augusto'], shirtNumber: 30, position: 'LWB', altPositions: ['LB', 'CB'], age: 27, nationality: 'ブラジル', ovr: 80, potential: 82, playstyle: '攻撃的SB' },
    { name: 'Yann-Aurel Bisseck', match: ['bisseck'], shirtNumber: 31, position: 'CB', age: 26, nationality: 'ドイツ', ovr: 81, potential: 86, playstyle: 'ボール運べるCB' },
    { name: 'Federico Dimarco', match: ['int_dimarco', 'dimarco'], shirtNumber: 32, position: 'LWB', altPositions: ['LB', 'LM'], age: 29, nationality: 'イタリア', ovr: 85, potential: 87, playstyle: '攻撃的SB' },
    { name: 'Alessandro Bastoni', match: ['int_bastoni', 'bastoni'], shirtNumber: 95, position: 'CB', age: 27, nationality: 'イタリア', ovr: 88, potential: 90, playstyle: 'ボール運べるCB' },
    { name: 'Djed Spence', match: ['djed spence'], shirtNumber: 99, position: 'RWB', altPositions: ['RB', 'LB'], age: 26, nationality: 'イングランド', ovr: 79, potential: 83, playstyle: '攻撃的SB' },
    { name: 'Piotr Zieliński', match: ['zieli'], shirtNumber: 7, position: 'CM', altPositions: ['CAM'], age: 32, nationality: 'ポーランド', ovr: 82, potential: 82, playstyle: 'チャンスメイカー' },
    { name: 'Petar Sučić', match: ['p_euro_dinamo_zagreb_star_6', 'petar su'], shirtNumber: 8, position: 'CM', altPositions: ['CDM'], age: 23, nationality: 'クロアチア', ovr: 79, potential: 86, playstyle: 'ボックストゥボックス' },
    { name: 'Luis Henrique', match: ['marseille_10_luishenriq', 'luis henrique'], shirtNumber: 11, position: 'RM', altPositions: ['RWB', 'LW', 'RW'], age: 25, nationality: 'ブラジル', ovr: 79, potential: 84, playstyle: 'スピードスター' },
    { name: 'Andy Diouf', match: ['lens_eur26_8_andydiouf', 'andy diouf'], shirtNumber: 17, position: 'CM', altPositions: ['CDM'], age: 23, nationality: 'フランス', ovr: 78, potential: 85, playstyle: 'ボックストゥボックス' },
    { name: 'Hakan Çalhanoğlu', match: ['int_calhanoglu', 'alhano'], shirtNumber: 20, position: 'CDM', altPositions: ['CM'], age: 32, nationality: 'トルコ', ovr: 86, potential: 86, playstyle: 'チャンスメイカー' },
    { name: 'Curtis Jones', match: ['liv_jones', 'curtis jones'], shirtNumber: 21, position: 'CM', altPositions: ['CAM'], age: 25, nationality: 'イングランド', ovr: 81, potential: 85, playstyle: 'ボックストゥボックス' },
    { name: 'Henrikh Mkhitaryan', match: ['int_mkhitaryan', 'mkhitaryan'], shirtNumber: 22, position: 'CM', altPositions: ['CAM'], age: 37, nationality: 'アルメニア', ovr: 81, potential: 81, playstyle: 'チャンスメイカー' },
    { name: 'Nicolò Barella', match: ['int_barella', 'barella'], shirtNumber: 23, position: 'CM', altPositions: ['CDM'], age: 29, nationality: 'イタリア', ovr: 87, potential: 89, playstyle: 'ボックストゥボックス' },
    { name: 'Marcus Thuram', match: ['int_thuram', 'marcus thuram'], shirtNumber: 9, position: 'ST', altPositions: ['LW'], age: 29, nationality: 'フランス', ovr: 85, potential: 86, playstyle: 'スピードスター' },
    { name: 'Lautaro Martínez', match: ['int_martinez', 'lautaro mart'], shirtNumber: 10, position: 'ST', age: 29, nationality: 'アルゼンチン', ovr: 89, potential: 90, playstyle: 'ゴールゲッター' },
    { name: 'Ange-Yoan Bonny', match: ['parma_11_angeyoanbo', 'bonny'], shirtNumber: 14, position: 'ST', altPositions: ['CF'], age: 23, nationality: 'フランス', ovr: 78, potential: 86, playstyle: 'ターゲットマン' },
    { name: 'Francesco Pio Esposito', match: ['spezia_ita26_20_francescop', 'pio esposito'], shirtNumber: 94, position: 'ST', age: 21, nationality: 'イタリア', ovr: 75, potential: 86, playstyle: 'ターゲットマン' }
  ],

  milan: [
    { name: 'Pietro Terracciano', match: ['fiorentina_eur26_2_pietroterr', 'pietro terracciano'], shirtNumber: 1, position: 'GK', age: 36, nationality: 'イタリア', ovr: 76, potential: 76, playstyle: 'ショットストッパー' },
    { name: 'Mike Maignan', match: ['mike maignan'], shirtNumber: 16, position: 'GK', age: 31, nationality: 'フランス', ovr: 87, potential: 88, playstyle: 'ショットストッパー' },
    { name: 'Lorenzo Torriani', match: ['torriani'], shirtNumber: 96, position: 'GK', age: 21, nationality: 'イタリア', ovr: 70, potential: 82, playstyle: 'ビルドアップ型GK' },
    { name: 'Pervis Estupiñán', match: ['bha_estupinan', 'estupi'], shirtNumber: 2, position: 'LB', altPositions: ['LWB'], age: 28, nationality: 'エクアドル', ovr: 81, potential: 82, playstyle: '攻撃的SB' },
    { name: 'Koni De Winter', match: ['genoa_ita26_6_konidewint', 'de winter'], shirtNumber: 5, position: 'CB', altPositions: ['RB'], age: 24, nationality: 'ベルギー', ovr: 79, potential: 85, playstyle: 'ボール運べるCB' },
    { name: 'Fikayo Tomori', match: ['tomori'], shirtNumber: 23, position: 'CB', age: 29, nationality: 'イングランド', ovr: 82, potential: 83, playstyle: 'ハードタックラー' },
    { name: 'Strahinja Pavlović', match: ['strahinja pavlovi'], shirtNumber: 31, position: 'CB', age: 25, nationality: 'セルビア', ovr: 80, potential: 85, playstyle: 'ハードタックラー' },
    { name: 'Davide Bartesaghi', match: ['bartesaghi'], shirtNumber: 33, position: 'LB', age: 20, nationality: 'イタリア', ovr: 71, potential: 82, playstyle: '攻撃的SB' },
    { name: 'Mario Gila', match: ['lazio_eur26_5_mariogila', 'mario gila'], shirtNumber: 34, position: 'CB', age: 26, nationality: 'スペイン', ovr: 81, potential: 85, playstyle: 'ハードタックラー' },
    { name: 'Filippo Terracciano', match: ['filippo terracciano'], shirtNumber: 42, position: 'RB', altPositions: ['LB', 'RM'], age: 23, nationality: 'イタリア', ovr: 73, potential: 79, playstyle: '守備的SB' },
    { name: 'Matteo Gabbia', match: ['gabbia'], shirtNumber: 46, position: 'CB', age: 27, nationality: 'イタリア', ovr: 79, potential: 82, playstyle: 'ハードタックラー' },
    { name: 'Ruben Loftus-Cheek', match: ['loftus-cheek'], shirtNumber: 8, position: 'CM', altPositions: ['CAM'], age: 30, nationality: 'イングランド', ovr: 80, potential: 80, playstyle: 'ボックストゥボックス' },
    { name: 'Christian Pulisic', match: ['pulisic'], shirtNumber: 11, position: 'RW', altPositions: ['CAM', 'LW'], age: 28, nationality: 'アメリカ', ovr: 84, potential: 85, playstyle: '俊足ドリブラー' },
    { name: 'Adrien Rabiot', match: ['marseille_7_adrienrabi', 'rabiot'], shirtNumber: 12, position: 'CM', altPositions: ['CDM'], age: 31, nationality: 'フランス', ovr: 83, potential: 83, playstyle: 'ボックストゥボックス' },
    { name: 'Luka Modrić', match: ['rma_modric', 'modri'], shirtNumber: 14, position: 'CM', altPositions: ['CAM'], age: 41, nationality: 'クロアチア', ovr: 78, potential: 78, playstyle: 'チャンスメイカー' },
    { name: 'Omari Hutchinson', match: ['ipswich_eur26_11_omarihutch', 'omari hutchinson'], shirtNumber: 20, position: 'CAM', altPositions: ['RW'], age: 23, nationality: 'イングランド', ovr: 78, potential: 85, playstyle: '俊足ドリブラー' },
    { name: 'Diego Moreira', match: ['diego moreira'], shirtNumber: 22, position: 'LB', altPositions: ['LWB', 'LW'], age: 22, nationality: 'ベルギー', ovr: 76, potential: 84, playstyle: '攻撃的SB' },
    { name: 'Ardon Jashari', match: ['club_brugge_new26_12_ardonjasha', 'jashari'], shirtNumber: 30, position: 'CM', altPositions: ['CDM'], age: 24, nationality: 'スイス', ovr: 80, potential: 86, playstyle: 'ボックストゥボックス' },
    { name: 'Alexis Saelemaekers', match: ['roma_eur26_16_alexissael', 'saelemaekers'], shirtNumber: 56, position: 'RW', altPositions: ['RM', 'LW'], age: 27, nationality: 'ベルギー', ovr: 79, potential: 81, playstyle: 'スピードスター' },
    { name: 'Yunus Musah', match: ['yunus musah'], shirtNumber: 80, position: 'CM', altPositions: ['RM', 'CDM'], age: 24, nationality: 'アメリカ', ovr: 77, potential: 83, playstyle: 'ボックストゥボックス' },
    { name: 'Gonçalo Ramos', match: ['alo ramos', 'goncalo ramos'], shirtNumber: 9, position: 'ST', age: 25, nationality: 'ポルトガル', ovr: 82, potential: 86, playstyle: 'ゴールゲッター' },
    { name: 'Samuel Chukwueze', match: ['chukwueze'], shirtNumber: 21, position: 'RW', altPositions: ['RM'], age: 27, nationality: 'ナイジェリア', ovr: 79, potential: 81, playstyle: 'スピードスター' },
    { name: 'Francesco Camarda', match: ['camarda'], shirtNumber: 73, position: 'ST', age: 18, nationality: 'イタリア', ovr: 72, potential: 89, playstyle: 'ゴールゲッター' }
  ],

  juventus: [
    { name: 'Mattia Perin', match: ['mattia perin'], shirtNumber: 1, position: 'GK', age: 34, nationality: 'イタリア', ovr: 79, potential: 79, playstyle: 'ショットストッパー' },
    { name: 'Michele Di Gregorio', match: ['di gregorio'], shirtNumber: 16, position: 'GK', age: 29, nationality: 'イタリア', ovr: 83, potential: 85, playstyle: 'ビルドアップ型GK' },
    { name: 'Carlo Pinsoglio', match: ['pinsoglio'], shirtNumber: 23, position: 'GK', age: 36, nationality: 'イタリア', ovr: 68, potential: 68, playstyle: '守備的GK' },
    { name: 'Guglielmo Vicario', match: ['vicario'], shirtNumber: 25, position: 'GK', age: 30, nationality: 'イタリア', ovr: 84, potential: 85, playstyle: 'ショットストッパー' },
    { name: 'Zeki Çelik', match: ['roma_eur26_3_zekielik', 'elik'], shirtNumber: 2, position: 'RB', altPositions: ['RWB'], age: 29, nationality: 'トルコ', ovr: 77, potential: 77, playstyle: '守備的SB' },
    { name: 'Gleison Bremer', match: ['bremer'], shirtNumber: 3, position: 'CB', age: 29, nationality: 'ブラジル', ovr: 86, potential: 88, playstyle: 'ハードタックラー' },
    { name: 'Federico Gatti', match: ['federico gatti'], shirtNumber: 4, position: 'CB', age: 28, nationality: 'イタリア', ovr: 81, potential: 83, playstyle: 'ハードタックラー' },
    { name: 'Lloyd Kelly', match: ['lloyd kelly'], shirtNumber: 6, position: 'CB', altPositions: ['LB'], age: 28, nationality: 'イングランド', ovr: 78, potential: 80, playstyle: 'ボール運べるCB' },
    { name: 'Pierre Kalulu', match: ['kalulu'], shirtNumber: 15, position: 'CB', altPositions: ['RB'], age: 26, nationality: 'フランス', ovr: 82, potential: 85, playstyle: 'ハードタックラー' },
    { name: 'Andrea Cambiaso', match: ['cambiaso'], shirtNumber: 20, position: 'LB', altPositions: ['RB', 'LWB'], age: 26, nationality: 'イタリア', ovr: 83, potential: 86, playstyle: '攻撃的SB' },
    { name: 'Daniele Rugani', match: ['afc_ajax_new26_7_danielerug', 'rugani'], shirtNumber: 24, position: 'CB', age: 32, nationality: 'イタリア', ovr: 76, potential: 76, playstyle: 'ハードタックラー' },
    { name: 'Jhon Lucumí', match: ['lucum'], shirtNumber: 26, position: 'CB', age: 28, nationality: 'コロンビア', ovr: 80, potential: 82, playstyle: 'ボール運べるCB' },
    { name: 'Juan Cabal', match: ['juan cabal'], shirtNumber: 32, position: 'LB', altPositions: ['CB'], age: 25, nationality: 'コロンビア', ovr: 77, potential: 82, playstyle: '守備的SB' },
    { name: 'Manuel Locatelli', match: ['locatelli'], shirtNumber: 5, position: 'CDM', altPositions: ['CM'], age: 28, nationality: 'イタリア', ovr: 82, potential: 84, playstyle: 'アンカー' },
    { name: 'Teun Koopmeiners', match: ['koopmeiners'], shirtNumber: 8, position: 'CAM', altPositions: ['CM'], age: 28, nationality: 'オランダ', ovr: 83, potential: 85, playstyle: 'チャンスメイカー' },
    { name: 'Douglas Luiz', match: ['douglas luiz'], shirtNumber: 12, position: 'CM', altPositions: ['CDM'], age: 28, nationality: 'ブラジル', ovr: 81, potential: 82, playstyle: 'ボックストゥボックス' },
    { name: 'Khéphren Thuram', match: ['phren thuram', 'khephren thuram'], shirtNumber: 19, position: 'CM', altPositions: ['CDM'], age: 25, nationality: 'フランス', ovr: 82, potential: 87, playstyle: 'ボックストゥボックス' },
    { name: 'Fabio Miretti', match: ['genoa_ita26_17_fabiomiret', 'miretti'], shirtNumber: 21, position: 'CM', altPositions: ['CAM'], age: 23, nationality: 'イタリア', ovr: 76, potential: 84, playstyle: 'チャンスメイカー' },
    { name: 'Weston McKennie', match: ['mckennie'], shirtNumber: 22, position: 'CM', altPositions: ['RM', 'CDM'], age: 28, nationality: 'アメリカ', ovr: 80, potential: 81, playstyle: 'ボックストゥボックス' },
    { name: 'Francisco Conceição', match: ['concei'], shirtNumber: 7, position: 'RW', altPositions: ['LW'], age: 24, nationality: 'ポルトガル', ovr: 82, potential: 87, playstyle: '俊足ドリブラー' },
    { name: 'Randal Kolo Muani', match: ['kolo muani'], shirtNumber: 9, position: 'ST', altPositions: ['RW'], age: 28, nationality: 'フランス', ovr: 83, potential: 85, playstyle: 'スピードスター' },
    { name: 'Kenan Yıldız', match: ['kenan y'], shirtNumber: 10, position: 'LW', altPositions: ['CAM', 'CF'], age: 21, nationality: 'トルコ', ovr: 83, potential: 91, playstyle: '俊足ドリブラー' },
    { name: 'Edon Zhegrova', match: ['lille_eur26_10_edonzhegro', 'zhegrova'], shirtNumber: 11, position: 'RW', altPositions: ['LW'], age: 27, nationality: 'コソボ', ovr: 81, potential: 83, playstyle: '俊足ドリブラー' },
    { name: 'Jérémie Boga', match: ['nice_eur26_12_jrmieboga', 'mie boga', 'jeremie boga'], shirtNumber: 13, position: 'LW', altPositions: ['CAM'], age: 29, nationality: 'コートジボワール', ovr: 77, potential: 77, playstyle: '俊足ドリブラー' },
    { name: 'Arkadiusz Milik', match: ['milik'], shirtNumber: 14, position: 'ST', age: 32, nationality: 'ポーランド', ovr: 77, potential: 77, playstyle: 'ターゲットマン' },
    { name: 'Nick Woltemade', match: ['woltemade'], shirtNumber: 27, position: 'ST', altPositions: ['CAM', 'CF'], age: 24, nationality: 'ドイツ', ovr: 80, potential: 86, playstyle: 'ターゲットマン' },
    { name: 'Nicolás González', match: ['s gonz'], shirtNumber: 31, position: 'RW', altPositions: ['LW'], age: 28, nationality: 'アルゼンチン', ovr: 80, potential: 81, playstyle: 'スピードスター' }
  ],

  // ============================================================================
  // LIGUE 1 (3 clubs)
  // ============================================================================
  psg: [
    { name: 'Alessandro Longoni', match: ['longoni'], shirtNumber: 16, position: 'GK', age: 18, nationality: 'イタリア', ovr: 67, potential: 82, playstyle: 'ショットストッパー' },
    { name: 'Lucas Chevalier', match: ['chevalier'], shirtNumber: 30, position: 'GK', age: 25, nationality: 'フランス', ovr: 84, potential: 89, playstyle: 'ビルドアップ型GK' },
    { name: 'Matvey Safonov', match: ['safonov'], shirtNumber: 39, position: 'GK', age: 27, nationality: 'ロシア', ovr: 79, potential: 81, playstyle: 'ショットストッパー' },
    { name: 'Achraf Hakimi', match: ['psg_hakimi', 'hakimi'], shirtNumber: 2, position: 'RB', altPositions: ['RWB', 'RM'], age: 28, nationality: 'モロッコ', ovr: 87, potential: 88, playstyle: 'スピードスター' },
    { name: 'Lucas Beraldo', match: ['beraldo'], shirtNumber: 4, position: 'CB', altPositions: ['LB'], age: 23, nationality: 'ブラジル', ovr: 79, potential: 85, playstyle: 'ボール運べるCB' },
    { name: 'Marquinhos', match: ['psg_marquinhos', 'marquinhos'], shirtNumber: 5, position: 'CB', age: 32, nationality: 'ブラジル', ovr: 86, potential: 86, playstyle: 'ボール運べるCB' },
    { name: 'Lucas Digne', match: ['lucas digne'], shirtNumber: 12, position: 'LB', age: 33, nationality: 'フランス', ovr: 80, potential: 80, playstyle: '攻撃的SB' },
    { name: 'Nuno Mendes', match: ['psg_mendes', 'nuno mendes'], shirtNumber: 25, position: 'LB', altPositions: ['LWB'], age: 24, nationality: 'ポルトガル', ovr: 85, potential: 89, playstyle: 'スピードスター' },
    { name: 'Willian Pacho', match: ['psg_pacho', 'pacho'], shirtNumber: 51, position: 'CB', age: 25, nationality: 'エクアドル', ovr: 84, potential: 88, playstyle: 'ボール運べるCB' },
    { name: 'Fabián Ruiz', match: ['psg_ruiz', 'n ruiz', 'fabian ruiz'], shirtNumber: 8, position: 'CM', altPositions: ['CDM'], age: 30, nationality: 'スペイン', ovr: 84, potential: 84, playstyle: 'チャンスメイカー' },
    { name: 'Vitinha', match: ['psg_vitinha', 'vitinha'], shirtNumber: 17, position: 'CM', altPositions: ['CDM'], age: 26, nationality: 'ポルトガル', ovr: 87, potential: 90, playstyle: 'チャンスメイカー' },
    { name: 'Senny Mayulu', match: ['mayulu'], shirtNumber: 24, position: 'CM', altPositions: ['CAM'], age: 20, nationality: 'フランス', ovr: 75, potential: 86, playstyle: 'ボックストゥボックス' },
    { name: 'Dro Fernández', match: ['dro fern'], shirtNumber: 27, position: 'CM', altPositions: ['CAM'], age: 18, nationality: 'スペイン', ovr: 70, potential: 84, playstyle: 'チャンスメイカー' },
    { name: 'Warren Zaïre-Emery', match: ['re-emery', 'zaire-emery'], shirtNumber: 33, position: 'CM', altPositions: ['CDM', 'RB'], age: 20, nationality: 'フランス', ovr: 83, potential: 91, playstyle: 'ボックストゥボックス' },
    { name: 'João Neves', match: ['psg_neves', 'joão neves', 'joao neves'], shirtNumber: 87, position: 'CDM', altPositions: ['CM'], age: 22, nationality: 'ポルトガル', ovr: 85, potential: 91, playstyle: 'ボックストゥボックス' },
    { name: 'Khvicha Kvaratskhelia', match: ['kvaratskhelia'], shirtNumber: 7, position: 'LW', altPositions: ['RW', 'CAM'], age: 25, nationality: 'ジョージア', ovr: 87, potential: 90, playstyle: '俊足ドリブラー' },
    { name: 'Ferran Torres', match: ['bar_ferran', 'ferran torres'], shirtNumber: 9, position: 'ST', altPositions: ['LW', 'RW'], age: 26, nationality: 'スペイン', ovr: 82, potential: 85, playstyle: 'ゴールゲッター' },
    { name: 'Ousmane Dembélé', match: ['psg_dembele', 'demb'], shirtNumber: 10, position: 'RW', altPositions: ['LW', 'CF'], age: 29, nationality: 'フランス', ovr: 88, potential: 88, playstyle: '俊足ドリブラー' },
    { name: 'Maghnes Akliouche', match: ['akliouche'], shirtNumber: 11, position: 'CAM', altPositions: ['RW'], age: 24, nationality: 'フランス', ovr: 81, potential: 87, playstyle: 'チャンスメイカー' },
    { name: 'Désiré Doué', match: ['doué', 'doue'], shirtNumber: 14, position: 'LW', altPositions: ['RW', 'CAM'], age: 21, nationality: 'フランス', ovr: 84, potential: 92, playstyle: '俊足ドリブラー' },
    { name: 'Mika Godts', match: ['mika godts'], shirtNumber: 22, position: 'LW', altPositions: ['RW'], age: 21, nationality: 'ベルギー', ovr: 78, potential: 86, playstyle: '俊足ドリブラー' }
  ],

  monaco: [
    { name: 'Lukáš Hrádecký', match: ['lev_hradecky', 'deck'], shirtNumber: 1, position: 'GK', age: 37, nationality: 'フィンランド', ovr: 81, potential: 81, playstyle: 'ショットストッパー' },
    { name: 'Philipp Köhn', match: ['philipp k'], shirtNumber: 16, position: 'GK', age: 28, nationality: 'スイス', ovr: 76, potential: 78, playstyle: 'ショットストッパー' },
    { name: 'Jules Stawiecki', match: ['stawiecki'], shirtNumber: 40, position: 'GK', age: 19, nationality: 'フランス', ovr: 65, potential: 77, playstyle: '守備的GK' },
    { name: 'Vanderson', match: ['vanderson'], shirtNumber: 2, position: 'RB', altPositions: ['RWB'], age: 25, nationality: 'ブラジル', ovr: 80, potential: 84, playstyle: '攻撃的SB' },
    { name: 'Jordan Teze', match: ['jordan teze'], shirtNumber: 4, position: 'RB', altPositions: ['CB'], age: 27, nationality: 'オランダ', ovr: 76, potential: 78, playstyle: '守備的SB' },
    { name: 'Christian Mawissa', match: ['mawissa'], shirtNumber: 13, position: 'CB', altPositions: ['LB'], age: 21, nationality: 'フランス', ovr: 76, potential: 85, playstyle: 'ハードタックラー' },
    { name: 'Eric Dier', match: ['bayern_ger26_4_ericdier', 'eric dier'], shirtNumber: 15, position: 'CB', altPositions: ['CDM'], age: 32, nationality: 'イングランド', ovr: 78, potential: 78, playstyle: 'ハードタックラー' },
    { name: 'Flávio Nazinho', match: ['cercle_brugge_new26_9_flvionazin', 'nazinho'], shirtNumber: 20, position: 'LB', altPositions: ['LWB'], age: 23, nationality: 'ポルトガル', ovr: 74, potential: 81, playstyle: '攻撃的SB' },
    { name: 'Mohammed Salisu', match: ['salisu'], shirtNumber: 22, position: 'CB', age: 27, nationality: 'ガーナ', ovr: 78, potential: 80, playstyle: 'ハードタックラー' },
    { name: 'Sadibou Sané', match: ['metz_seed_4_sadibousan', 'sadibou san'], shirtNumber: 72, position: 'CB', age: 22, nationality: 'セネガル', ovr: 73, potential: 82, playstyle: 'ハードタックラー' },
    { name: 'Denis Zakaria', match: ['zakaria'], shirtNumber: 6, position: 'CDM', altPositions: ['CM', 'CB'], age: 30, nationality: 'スイス', ovr: 82, potential: 83, playstyle: 'アンカー' },
    { name: 'Lamine Camara', match: ['lamine camara'], shirtNumber: 8, position: 'CM', altPositions: ['CDM'], age: 22, nationality: 'セネガル', ovr: 79, potential: 86, playstyle: 'ボックストゥボックス' },
    { name: 'Aleksandr Golovin', match: ['golovin'], shirtNumber: 10, position: 'CAM', altPositions: ['CM', 'LW'], age: 30, nationality: 'ロシア', ovr: 81, potential: 81, playstyle: 'チャンスメイカー' },
    { name: 'Stanis Idumbo', match: ['sevilla_esp26_11_stanisidum', 'idumbo'], shirtNumber: 17, position: 'LW', altPositions: ['CAM'], age: 21, nationality: 'ベルギー', ovr: 74, potential: 84, playstyle: '俊足ドリブラー' },
    { name: '南野 拓実 (Takumi Minamino)', match: ['minamino', '南野 拓実'], shirtNumber: 18, position: 'CAM', altPositions: ['LW', 'RW', 'CF'], age: 31, nationality: '日本', ovr: 79, potential: 79, playstyle: 'チャンスメイカー' },
    { name: 'Mamadou Coulibaly', match: ['catanzaro_ita26_15_mamadoucou', 'mamadou coulibaly'], shirtNumber: 28, position: 'CM', altPositions: ['CDM'], age: 22, nationality: 'フランス', ovr: 73, potential: 82, playstyle: 'ボックストゥボックス' },
    { name: 'Edan Diop', match: ['edan diop'], shirtNumber: 37, position: 'CM', altPositions: ['CAM'], age: 22, nationality: 'フランス', ovr: 71, potential: 79, playstyle: 'ボックストゥボックス' },
    { name: 'Folarin Balogun', match: ['balogun'], shirtNumber: 9, position: 'ST', age: 25, nationality: 'アメリカ', ovr: 79, potential: 84, playstyle: 'ラインブレイカー' },
    { name: 'Matthis Abline', match: ['nantes_fra26_20_matthisabl', 'abline'], shirtNumber: 11, position: 'ST', altPositions: ['LW'], age: 23, nationality: 'フランス', ovr: 76, potential: 83, playstyle: 'ラインブレイカー' },
    { name: 'Mika Biereth', match: ['biereth'], shirtNumber: 14, position: 'ST', age: 23, nationality: 'デンマーク', ovr: 79, potential: 85, playstyle: 'ゴールゲッター' },
    { name: 'Paris Brunner', match: ['cercle_brugge_new26_20_parisbrunn', 'paris brunner'], shirtNumber: 29, position: 'ST', age: 20, nationality: 'ドイツ', ovr: 72, potential: 85, playstyle: 'ゴールゲッター' },
    { name: 'Ansu Fati', match: ['monaco_v26_dec_ansufati', 'ansu fati'], shirtNumber: 31, position: 'LW', altPositions: ['ST', 'RW'], age: 24, nationality: 'スペイン', ovr: 78, potential: 83, playstyle: 'ゴールゲッター' }
  ],

  marseille: [
    { name: 'Jeffrey de Lange', match: ['de lange'], shirtNumber: 1, position: 'GK', age: 28, nationality: 'オランダ', ovr: 76, potential: 79, playstyle: 'ショットストッパー' },
    { name: 'Jelle Van Neck', match: ['van neck'], shirtNumber: 40, position: 'GK', age: 22, nationality: 'ベルギー', ovr: 67, potential: 75, playstyle: '守備的GK' },
    { name: 'Théo Vermot', match: ['vermot'], shirtNumber: 92, position: 'GK', age: 29, nationality: 'フランス', ovr: 66, potential: 66, playstyle: '守備的GK' },
    { name: 'CJ Egan-Riley', match: ['burnley_eng26_5_cjeganrile', 'egan-riley'], shirtNumber: 4, position: 'CB', altPositions: ['RB'], age: 23, nationality: 'イングランド', ovr: 75, potential: 82, playstyle: 'ハードタックラー' },
    { name: 'Derek Cornelius', match: ['cornelius'], shirtNumber: 13, position: 'CB', age: 29, nationality: 'カナダ', ovr: 75, potential: 76, playstyle: 'ハードタックラー' },
    { name: 'Bamo Meïté', match: ['bamo me'], shirtNumber: 18, position: 'CB', altPositions: ['RB'], age: 25, nationality: 'コートジボワール', ovr: 75, potential: 80, playstyle: 'ハードタックラー' },
    { name: 'Nayef Aguerd', match: ['rso_aguerd', 'aguerd'], shirtNumber: 21, position: 'CB', age: 30, nationality: 'モロッコ', ovr: 81, potential: 81, playstyle: 'ボール運べるCB' },
    { name: 'Ulisses Garcia', match: ['ulisses garcia'], shirtNumber: 25, position: 'LB', age: 30, nationality: 'スイス', ovr: 74, potential: 74, playstyle: '攻撃的SB' },
    { name: 'Emerson Palmieri', match: ['emerson palmieri'], shirtNumber: 33, position: 'LB', altPositions: ['LWB'], age: 32, nationality: 'イタリア', ovr: 79, potential: 79, playstyle: '攻撃的SB' },
    { name: 'Tochukwu Nnadi', match: ['nnadi'], shirtNumber: 6, position: 'CDM', altPositions: ['CM'], age: 23, nationality: 'ナイジェリア', ovr: 72, potential: 80, playstyle: 'アンカー' },
    { name: 'Angel Gomes', match: ['lille_eur26_8_angelgomes', 'angel gomes'], shirtNumber: 7, position: 'CM', altPositions: ['CAM', 'CDM'], age: 26, nationality: 'イングランド', ovr: 80, potential: 83, playstyle: 'チャンスメイカー' },
    { name: 'Himad Abdelli', match: ['angers_fra26_14_himadabdel', 'abdelli'], shirtNumber: 8, position: 'CAM', altPositions: ['CM'], age: 27, nationality: 'アルジェリア', ovr: 77, potential: 79, playstyle: 'チャンスメイカー' },
    { name: 'Geoffrey Kondogbia', match: ['kondogbia'], shirtNumber: 19, position: 'CDM', altPositions: ['CB', 'CM'], age: 33, nationality: '中央アフリカ', ovr: 78, potential: 78, playstyle: 'アンカー' },
    { name: 'Pierre-Emile Højbjerg', match: ['jbjerg', 'hojbjerg'], shirtNumber: 23, position: 'CDM', altPositions: ['CM'], age: 31, nationality: 'デンマーク', ovr: 82, potential: 82, playstyle: 'アンカー' },
    { name: 'Amine Harit', match: ['harit'], shirtNumber: 77, position: 'CAM', altPositions: ['LW', 'RW'], age: 29, nationality: 'モロッコ', ovr: 78, potential: 79, playstyle: 'チャンスメイカー' },
    { name: 'Amine Gouiri', match: ['rennes_eur26_13_aminegouir', 'gouiri'], shirtNumber: 9, position: 'ST', altPositions: ['LW', 'CF'], age: 26, nationality: 'アルジェリア', ovr: 81, potential: 84, playstyle: 'ラインブレイカー' },
    { name: 'Neal Maupay', match: ['maupay'], shirtNumber: 11, position: 'ST', age: 30, nationality: 'フランス', ovr: 75, potential: 75, playstyle: 'ゴールゲッター' },
    { name: 'Igor Paixão', match: ['feyenoord_new26_19_igorpaixo', 'paix'], shirtNumber: 14, position: 'LW', altPositions: ['RW'], age: 26, nationality: 'ブラジル', ovr: 80, potential: 84, playstyle: '俊足ドリブラー' },
    { name: 'Timothy Weah', match: ['juventus_ita26_6_timothywea', 'timothy weah'], shirtNumber: 22, position: 'RW', altPositions: ['RM', 'RWB', 'ST'], age: 26, nationality: 'アメリカ', ovr: 78, potential: 81, playstyle: 'スピードスター' },
    { name: 'Faris Moumbagna', match: ['moumbagna'], shirtNumber: 29, position: 'ST', age: 26, nationality: 'カメルーン', ovr: 74, potential: 78, playstyle: 'ターゲットマン' },
    { name: 'Keyliane Abdallah', match: ['keyliane abdallah'], shirtNumber: 48, position: 'LW', altPositions: ['ST'], age: 20, nationality: 'フランス', ovr: 67, potential: 80, playstyle: '俊足ドリブラー' }
  ],

  // ============================================================================
  // J1 LEAGUE (4 clubs — including user's Avispa Fukuoka)
  // ============================================================================
  'avispa-fukuoka': [
    { name: '永石 拓海', match: ['永石 拓海', '永石拓海'], shirtNumber: 1, position: 'GK', age: 30, nationality: '日本', ovr: 69, potential: 70, playstyle: 'ショットストッパー' },
    { name: '小畑 裕馬', match: ['小畑 裕馬', '小畑裕馬'], shirtNumber: 24, position: 'GK', age: 25, nationality: '日本', ovr: 69, potential: 74, playstyle: 'ショットストッパー' },
    { name: '藤田 和輝', match: ['藤田 和輝', '藤田和輝'], shirtNumber: 41, position: 'GK', age: 25, nationality: '日本', ovr: 68, potential: 74, playstyle: 'ショットストッパー' },
    { name: 'オビ・パウエル・オビンナ', match: ['オビ・パウエル', 'オビ パウエル'], shirtNumber: 99, position: 'GK', age: 29, nationality: '日本', ovr: 70, potential: 72, playstyle: 'ショットストッパー' },
    { name: '湯澤 聖人', match: ['湯澤 聖人', '湯澤聖人'], shirtNumber: 2, position: 'RB', altPositions: ['RWB'], age: 33, nationality: '日本', ovr: 69, potential: 69, playstyle: '攻撃的SB' },
    { name: '奈良 竜樹', match: ['奈良 竜樹', '奈良竜樹'], shirtNumber: 3, position: 'CB', age: 33, nationality: '日本', ovr: 71, potential: 71, playstyle: 'ハードタックラー' },
    { name: '上島 拓巳', match: ['上島 拓巳', '上島拓巳'], shirtNumber: 5, position: 'CB', age: 29, nationality: '日本', ovr: 72, potential: 73, playstyle: 'ハードタックラー' },
    { name: '辻岡 佑真', match: ['辻岡 佑真', '辻岡佑真'], shirtNumber: 15, position: 'CB', age: 25, nationality: '日本', ovr: 66, potential: 73, playstyle: 'ハードタックラー' },
    { name: '岡 哲平', match: ['岡 哲平', '岡哲平'], shirtNumber: 16, position: 'CB', age: 25, nationality: '日本', ovr: 68, potential: 74, playstyle: 'ボール運べるCB' },
    { name: '三國 ケネディエブス', match: ['三國 ケネディ', '三國ケネディ'], shirtNumber: 20, position: 'CB', age: 26, nationality: '日本', ovr: 70, potential: 75, playstyle: 'ハードタックラー' },
    { name: '深澤 大輝', match: ['深澤 大輝', '深澤大輝'], shirtNumber: 23, position: 'LB', altPositions: ['RB', 'CB'], age: 28, nationality: '日本', ovr: 69, potential: 70, playstyle: '守備的SB' },
    { name: '前嶋 洋太', match: ['前嶋 洋太', '前嶋洋太'], shirtNumber: 29, position: 'RB', altPositions: ['RWB', 'RM'], age: 29, nationality: '日本', ovr: 71, potential: 72, playstyle: '攻撃的SB' },
    { name: '山脇 樺織', match: ['山脇 樺織', '山脇樺織'], shirtNumber: 33, position: 'LB', altPositions: ['LWB'], age: 26, nationality: '日本', ovr: 67, potential: 72, playstyle: '攻撃的SB' },
    { name: '田代 雅也', match: ['田代 雅也', '田代雅也'], shirtNumber: 37, position: 'CB', age: 33, nationality: '日本', ovr: 70, potential: 70, playstyle: 'ハードタックラー' },
    { name: '宮 大樹', match: ['宮 大樹', '宮大樹'], shirtNumber: 38, position: 'CB', age: 30, nationality: '日本', ovr: 71, potential: 72, playstyle: 'ボール運べるCB' },
    { name: '橋本 悠', match: ['橋本 悠', '橋本悠'], shirtNumber: 47, position: 'RB', altPositions: ['LB', 'RWB'], age: 24, nationality: '日本', ovr: 67, potential: 75, playstyle: '攻撃的SB' },
    { name: '重見 柾斗', match: ['重見 柾斗', '重見柾斗'], shirtNumber: 6, position: 'CM', altPositions: ['CDM'], age: 25, nationality: '日本', ovr: 70, potential: 76, playstyle: 'ボックストゥボックス' },
    { name: '奥野 耕平', match: ['奥野 耕平', '奥野耕平'], shirtNumber: 8, position: 'CDM', altPositions: ['CM'], age: 26, nationality: '日本', ovr: 71, potential: 74, playstyle: 'アンカー' },
    { name: '見木 友哉', match: ['見木 友哉', '見木友哉'], shirtNumber: 11, position: 'CAM', altPositions: ['CM', 'LW'], age: 28, nationality: '日本', ovr: 73, potential: 74, playstyle: 'チャンスメイカー' },
    { name: '名古 新太郎', match: ['名古 新太郎', '名古新太郎'], shirtNumber: 14, position: 'CAM', altPositions: ['CM', 'LW'], age: 30, nationality: '日本', ovr: 72, potential: 72, playstyle: 'チャンスメイカー' },
    { name: '秋野 央樹', match: ['秋野 央樹', '秋野央樹'], shirtNumber: 17, position: 'CDM', altPositions: ['CM'], age: 32, nationality: '日本', ovr: 70, potential: 70, playstyle: 'アンカー' },
    { name: 'オリオール・ロメウ (Oriol Romeu)', match: ['オリオール', 'oriol romeu'], shirtNumber: 21, position: 'CDM', altPositions: ['CM'], age: 35, nationality: 'スペイン', ovr: 75, potential: 75, playstyle: 'アンカー' },
    { name: '北島 祐二', match: ['北島 祐二', '北島祐二'], shirtNumber: 25, position: 'CAM', altPositions: ['LW', 'CM'], age: 26, nationality: '日本', ovr: 68, potential: 72, playstyle: 'チャンスメイカー' },
    { name: '椎橋 慧也', match: ['椎橋 慧也', '椎橋慧也'], shirtNumber: 34, position: 'CDM', altPositions: ['CM'], age: 29, nationality: '日本', ovr: 72, potential: 73, playstyle: 'アンカー' },
    { name: '武本 匠平', match: ['武本 匠平', '武本匠平'], shirtNumber: 52, position: 'CM', altPositions: ['CAM', 'CDM'], age: 18, nationality: '日本', ovr: 62, potential: 80, playstyle: 'チャンスメイカー' },
    { name: '前田 陽輝', match: ['前田 陽輝', '前田陽輝'], shirtNumber: 53, position: 'CM', altPositions: ['CAM'], age: 20, nationality: '日本', ovr: 62, potential: 75, playstyle: 'ボックストゥボックス' },
    { name: '前田 快', match: ['前田 快', '前田快'], shirtNumber: 55, position: 'CM', altPositions: ['CAM', 'LW'], age: 22, nationality: '日本', ovr: 63, potential: 77, playstyle: 'ボックストゥボックス' },
    { name: '碓井 聖生', match: ['碓井 聖生', '碓井聖生'], shirtNumber: 7, position: 'ST', altPositions: ['CF'], age: 25, nationality: '日本', ovr: 68, potential: 75, playstyle: 'ラインブレイカー' },
    { name: 'ウェリック・ポポ (Werik Popó)', match: ['ウェリック', 'werik pop'], shirtNumber: 9, position: 'ST', age: 25, nationality: 'ブラジル', ovr: 72, potential: 76, playstyle: 'ラインブレイカー' },
    { name: '師岡 柊生', match: ['師岡 柊生', '師岡柊生'], shirtNumber: 13, position: 'ST', altPositions: ['RW', 'CAM'], age: 26, nationality: '日本', ovr: 70, potential: 75, playstyle: 'シャドーストライカー' },
    { name: '佐藤 颯之介', match: ['佐藤 颯之介', '佐藤颯之介'], shirtNumber: 18, position: 'ST', altPositions: ['RB', 'RW'], age: 23, nationality: '日本', ovr: 67, potential: 74, playstyle: 'ラインブレイカー' },
    { name: '藤本 一輝', match: ['藤本 一輝', '藤本一輝'], shirtNumber: 22, position: 'LW', altPositions: ['ST', 'RW'], age: 28, nationality: '日本', ovr: 71, potential: 72, playstyle: '俊足ドリブラー' },
    { name: 'サニブラウン・アブデルハナン', match: ['サニブラウン'], shirtNumber: 32, position: 'ST', age: 20, nationality: '日本', ovr: 66, potential: 78, playstyle: 'ターゲットマン' },
    { name: '前田 一翔', match: ['前田 一翔', '前田一翔'], shirtNumber: 49, position: 'ST', age: 20, nationality: '日本', ovr: 62, potential: 75, playstyle: 'ゴールゲッター' }
  ],

  'vissel-kobe': [
    { name: '前川 黛也', match: ['前川 黛也', '前川黛也'], shirtNumber: 1, position: 'GK', age: 32, nationality: '日本', ovr: 74, potential: 74, playstyle: 'ショットストッパー' },
    { name: '新井 章太', match: ['新井 章太', '新井章太'], shirtNumber: 21, position: 'GK', age: 38, nationality: '日本', ovr: 67, potential: 67, playstyle: '守備的GK' },
    { name: '髙山 汐生', match: ['髙山 汐生', '高山 汐生'], shirtNumber: 39, position: 'GK', age: 25, nationality: '日本', ovr: 64, potential: 71, playstyle: 'ショットストッパー' },
    { name: '権田 修一', match: ['JP_000241', '権田 修一', '権田修一'], shirtNumber: 71, position: 'GK', age: 37, nationality: '日本', ovr: 71, potential: 71, playstyle: 'ショットストッパー' },
    { name: 'マテウス・トゥーレル', match: ['トゥーレル'], shirtNumber: 3, position: 'CB', age: 27, nationality: 'ブラジル', ovr: 76, potential: 78, playstyle: 'ハードタックラー' },
    { name: '山川 哲史', match: ['山川 哲史', '山川哲史'], shirtNumber: 4, position: 'CB', age: 29, nationality: '日本', ovr: 74, potential: 75, playstyle: 'ボール運べるCB' },
    { name: 'ジエゴ', match: ['ジエゴ'], shirtNumber: 15, position: 'LB', altPositions: ['LWB'], age: 31, nationality: 'ブラジル', ovr: 72, potential: 72, playstyle: '攻撃的SB' },
    { name: 'カエターノ (Caetano)', match: ['カエターノ', 'caetano'], shirtNumber: 16, position: 'CB', age: 27, nationality: 'ブラジル', ovr: 74, potential: 76, playstyle: 'ハードタックラー' },
    { name: '広瀬 陸斗', match: ['広瀬 陸斗', '広瀬陸斗'], shirtNumber: 23, position: 'RB', altPositions: ['RM'], age: 31, nationality: '日本', ovr: 70, potential: 70, playstyle: '攻撃的SB' },
    { name: '酒井 高徳', match: ['酒井 高徳', '酒井高徳'], shirtNumber: 24, position: 'RB', altPositions: ['LB'], age: 35, nationality: '日本', ovr: 73, potential: 73, playstyle: '攻撃的SB' },
    { name: '岩波 拓也', match: ['岩波 拓也', '岩波拓也'], shirtNumber: 31, position: 'CB', age: 32, nationality: '日本', ovr: 70, potential: 70, playstyle: 'ボール運べるCB' },
    { name: '永戸 勝也', match: ['永戸 勝也', '永戸勝也'], shirtNumber: 41, position: 'LB', altPositions: ['LWB'], age: 31, nationality: '日本', ovr: 72, potential: 72, playstyle: '攻撃的SB' },
    { name: 'ンドカ・ボニフェイス', match: ['JP_J1_000363', 'ンドカ'], shirtNumber: 80, position: 'CB', age: 30, nationality: '日本', ovr: 70, potential: 70, playstyle: 'ハードタックラー' },
    { name: '飯野 七聖', match: ['飯野 七聖', '飯野七聖'], shirtNumber: 2, position: 'RM', altPositions: ['RW', 'RB'], age: 30, nationality: '日本', ovr: 71, potential: 71, playstyle: 'スピードスター' },
    { name: '郷家 友太', match: ['vegalta-sendai_j26_6_', '郷家 友太', '郷家友太'], shirtNumber: 5, position: 'CAM', altPositions: ['CM', 'RM'], age: 27, nationality: '日本', ovr: 71, potential: 73, playstyle: 'ボックストゥボックス' },
    { name: '扇原 貴宏', match: ['扇原 貴宏', '扇原貴宏'], shirtNumber: 6, position: 'CDM', altPositions: ['CM'], age: 35, nationality: '日本', ovr: 73, potential: 73, playstyle: 'チャンスメイカー' },
    { name: '井手口 陽介', match: ['井手口 陽介', '井手口陽介'], shirtNumber: 7, position: 'CM', altPositions: ['CDM'], age: 30, nationality: '日本', ovr: 74, potential: 74, playstyle: 'ボックストゥボックス' },
    { name: '武藤 嘉紀', match: ['武藤 嘉紀', '武藤嘉紀'], shirtNumber: 11, position: 'RW', altPositions: ['ST', 'RM'], age: 34, nationality: '日本', ovr: 76, potential: 76, playstyle: 'スピードスター' },
    { name: '佐々木 大樹', match: ['佐々木 大樹', '佐々木大樹'], shirtNumber: 13, position: 'CAM', altPositions: ['CM', 'ST'], age: 27, nationality: '日本', ovr: 74, potential: 76, playstyle: 'シャドーストライカー' },
    { name: '乾 貴士', match: ['JP_000243', '乾 貴士', '乾貴士'], shirtNumber: 14, position: 'CAM', altPositions: ['LW'], age: 38, nationality: '日本', ovr: 72, potential: 72, playstyle: 'チャンスメイカー' },
    { name: '井出 遥也', match: ['井出 遥也', '井出遥也'], shirtNumber: 18, position: 'CAM', altPositions: ['CM'], age: 32, nationality: '日本', ovr: 70, potential: 70, playstyle: 'チャンスメイカー' },
    { name: '渡辺 皓太', match: ['JP_000145', '渡辺 皓太', '渡辺皓太'], shirtNumber: 20, position: 'CM', altPositions: ['CDM'], age: 28, nationality: '日本', ovr: 73, potential: 74, playstyle: 'ボックストゥボックス' },
    { name: '鍬先 祐弥', match: ['鍬先 祐弥', '鍬先祐弥'], shirtNumber: 25, position: 'CDM', altPositions: ['CM'], age: 28, nationality: '日本', ovr: 71, potential: 72, playstyle: 'アンカー' },
    { name: '濱﨑 健斗', match: ['濱﨑 健斗', '濱崎 健斗'], shirtNumber: 28, position: 'CAM', altPositions: ['CM'], age: 19, nationality: '日本', ovr: 65, potential: 77, playstyle: 'チャンスメイカー' },
    { name: '山内 翔', match: ['JP_J1_000023_K', '山内 翔', '山内翔'], shirtNumber: 30, position: 'CM', altPositions: ['CAM'], age: 24, nationality: '日本', ovr: 68, potential: 74, playstyle: 'ボックストゥボックス' },
    { name: '橋本 陸斗', match: ['橋本 陸斗', '橋本陸斗'], shirtNumber: 33, position: 'LW', altPositions: ['RW'], age: 21, nationality: '日本', ovr: 66, potential: 74, playstyle: '俊足ドリブラー' },
    { name: '浦 十藏', match: ['浦 十藏', '浦十藏'], shirtNumber: 38, position: 'RW', altPositions: ['RM'], age: 22, nationality: '日本', ovr: 66, potential: 74, playstyle: 'スピードスター' },
    { name: 'アンデルソン・ロペス', match: ['JP_000148', 'アンデルソン・ロペス', 'アンデルソン ロペス'], shirtNumber: 9, position: 'ST', age: 33, nationality: 'ブラジル', ovr: 77, potential: 77, playstyle: 'ゴールゲッター' },
    { name: '大迫 勇也', match: ['大迫 勇也', '大迫勇也'], shirtNumber: 10, position: 'ST', altPositions: ['CF'], age: 36, nationality: '日本', ovr: 75, potential: 75, playstyle: 'ターゲットマン' },
    { name: 'ジェアン・パトリッキ', match: ['ジェアン・パトリッキ', 'ジェアン パトリッキ'], shirtNumber: 26, position: 'LW', altPositions: ['RW'], age: 29, nationality: 'ブラジル', ovr: 73, potential: 73, playstyle: 'スピードスター' },
    { name: '小松 蓮', match: ['JP_AKI_10', '小松 蓮', '小松蓮'], shirtNumber: 29, position: 'ST', age: 28, nationality: '日本', ovr: 70, potential: 71, playstyle: 'ゴールゲッター' },
    { name: '冨永 虹七', match: ['冨永 虹七', '冨永虹七'], shirtNumber: 35, position: 'ST', age: 22, nationality: '日本', ovr: 65, potential: 74, playstyle: 'ラインブレイカー' },
    { name: 'エリキ', match: ['エリキ'], shirtNumber: 94, position: 'ST', altPositions: ['RW', 'CF'], age: 32, nationality: 'ブラジル', ovr: 74, potential: 74, playstyle: 'ラインブレイカー' }
  ],

  'sanfrecce-hiroshima': [
    { name: '大迫 敬介', match: ['大迫 敬介', '大迫敬介'], shirtNumber: 1, position: 'GK', age: 27, nationality: '日本', ovr: 76, potential: 80, playstyle: 'ショットストッパー' },
    { name: '田中 雄大', match: ['田中 雄大', '田中雄大'], shirtNumber: 21, position: 'GK', age: 31, nationality: '日本', ovr: 68, potential: 69, playstyle: 'ショットストッパー' },
    { name: '小川 煌', match: ['小川 煌', '小川煌'], shirtNumber: 43, position: 'GK', age: 18, nationality: '日本', ovr: 62, potential: 73, playstyle: '守備的GK' },
    { name: '大内 一生', match: ['J3_MAT_02', '大内 一生', '大内一生'], shirtNumber: 99, position: 'GK', age: 26, nationality: '日本', ovr: 67, potential: 71, playstyle: 'ショットストッパー' },
    { name: '山﨑 大地', match: ['山﨑 大地', '山崎 大地'], shirtNumber: 3, position: 'CB', age: 25, nationality: '日本', ovr: 71, potential: 76, playstyle: 'ボール運べるCB' },
    { name: '荒木 隼人', match: ['荒木 隼人', '荒木隼人'], shirtNumber: 4, position: 'CB', age: 30, nationality: '日本', ovr: 74, potential: 75, playstyle: 'ハードタックラー' },
    { name: '新井 直人', match: ['新井 直人', '新井直人'], shirtNumber: 5, position: 'RWB', altPositions: ['RB', 'RM'], age: 30, nationality: '日本', ovr: 72, potential: 72, playstyle: '攻撃的SB' },
    { name: '中野 就斗', match: ['中野 就斗', '中野就斗'], shirtNumber: 15, position: 'RB', altPositions: ['CB', 'RWB'], age: 26, nationality: '日本', ovr: 74, potential: 77, playstyle: '攻撃的SB' },
    { name: '志知 孝明', match: ['志知 孝明', '志知孝明'], shirtNumber: 16, position: 'LWB', altPositions: ['LB'], age: 32, nationality: '日本', ovr: 70, potential: 70, playstyle: '攻撃的SB' },
    { name: '佐々木 翔', match: ['佐々木 翔', '佐々木翔'], shirtNumber: 19, position: 'CB', altPositions: ['LB'], age: 37, nationality: '日本', ovr: 73, potential: 73, playstyle: 'ハードタックラー' },
    { name: '塩谷 司', match: ['塩谷 司', '塩谷司'], shirtNumber: 33, position: 'CB', altPositions: ['CDM'], age: 38, nationality: '日本', ovr: 72, potential: 72, playstyle: 'ハードタックラー' },
    { name: 'キム・ジュソン', match: ['キム・ジュソン', 'キム ジュソン'], shirtNumber: 37, position: 'CB', age: 26, nationality: '韓国', ovr: 74, potential: 77, playstyle: 'ボール運べるCB' },
    { name: '川辺 駿', match: ['川辺 駿', '川辺駿'], shirtNumber: 6, position: 'CM', altPositions: ['CAM', 'CDM'], age: 31, nationality: '日本', ovr: 76, potential: 76, playstyle: 'ボックストゥボックス' },
    { name: '東 俊希', match: ['東 俊希', '東俊希'], shirtNumber: 7, position: 'LM', altPositions: ['LWB', 'CM'], age: 26, nationality: '日本', ovr: 74, potential: 77, playstyle: '攻撃的SB' },
    { name: '川村 拓夢', match: ['川村 拓夢', '川村拓夢'], shirtNumber: 8, position: 'CM', altPositions: ['CDM'], age: 27, nationality: '日本', ovr: 75, potential: 77, playstyle: 'ボックストゥボックス' },
    { name: '松本 泰志', match: ['松本 泰志', '松本泰志'], shirtNumber: 14, position: 'CM', altPositions: ['CAM'], age: 28, nationality: '日本', ovr: 74, potential: 75, playstyle: 'ボックストゥボックス' },
    { name: '菅 大輝', match: ['菅 大輝', '菅大輝'], shirtNumber: 18, position: 'LWB', altPositions: ['LB', 'LM'], age: 28, nationality: '日本', ovr: 72, potential: 73, playstyle: '攻撃的SB' },
    { name: '越道 草太', match: ['越道 草太', '越道草太'], shirtNumber: 32, position: 'RM', altPositions: ['RWB', 'RW'], age: 22, nationality: '日本', ovr: 70, potential: 77, playstyle: 'スピードスター' },
    { name: '中島 洋太朗', match: ['中島 洋太朗', '中島洋太朗'], shirtNumber: 35, position: 'CM', altPositions: ['CAM'], age: 20, nationality: '日本', ovr: 68, potential: 82, playstyle: 'チャンスメイカー' },
    { name: '小林 志紋', match: ['小林 志紋', '小林志紋'], shirtNumber: 45, position: 'CAM', altPositions: ['CM'], age: 19, nationality: '日本', ovr: 65, potential: 78, playstyle: 'チャンスメイカー' },
    { name: '鈴木 章斗', match: ['鈴木 章斗', '鈴木章斗'], shirtNumber: 10, position: 'ST', altPositions: ['CF'], age: 23, nationality: '日本', ovr: 72, potential: 78, playstyle: 'ゴールゲッター' },
    { name: '加藤 陸次樹', match: ['加藤 陸次樹', '加藤陸次樹'], shirtNumber: 11, position: 'CF', altPositions: ['CAM', 'ST'], age: 29, nationality: '日本', ovr: 73, potential: 74, playstyle: 'シャドーストライカー' },
    { name: 'セバスティアン・アレー (Sébastien Haller)', match: ['leganes_esp26_18_sbastienha', 'haller', 'アレー'], shirtNumber: 22, position: 'ST', age: 32, nationality: 'コートジボワール', ovr: 76, potential: 76, playstyle: 'ターゲットマン' },
    { name: '鮎川 峻', match: ['鮎川 峻', '鮎川峻'], shirtNumber: 23, position: 'ST', altPositions: ['CAM'], age: 25, nationality: '日本', ovr: 68, potential: 73, playstyle: 'ラインブレイカー' },
    { name: '浅野 拓磨 (Takuma Asano)', match: ['浅野 拓磨', '浅野拓磨', 'takuma asano'], shirtNumber: 29, position: 'RW', altPositions: ['ST', 'RM'], age: 32, nationality: '日本', ovr: 75, potential: 75, playstyle: 'スピードスター' }
  ],

  'kashima-antlers': [
    { name: '早川 友基', match: ['早川 友基', '早川友基'], shirtNumber: 1, position: 'GK', age: 27, nationality: '日本', ovr: 75, potential: 79, playstyle: 'ショットストッパー' },
    { name: '山田 大樹', match: ['山田 大樹', '山田大樹'], shirtNumber: 21, position: 'GK', age: 24, nationality: '日本', ovr: 66, potential: 73, playstyle: 'ショットストッパー' },
    { name: '梶川 裕嗣', match: ['梶川 裕嗣', '梶川裕嗣'], shirtNumber: 29, position: 'GK', age: 35, nationality: '日本', ovr: 66, potential: 66, playstyle: '守備的GK' },
    { name: '藤井 陽登', match: ['藤井 陽登', '藤井陽登'], shirtNumber: 31, position: 'GK', age: 20, nationality: '日本', ovr: 62, potential: 72, playstyle: '守備的GK' },
    { name: '安西 幸輝', match: ['安西 幸輝', '安西幸輝'], shirtNumber: 2, position: 'LB', altPositions: ['RB'], age: 31, nationality: '日本', ovr: 73, potential: 73, playstyle: '攻撃的SB' },
    { name: 'キム・テヒョン', match: ['JP_TOS_04', 'キム・テヒョン', 'キム テヒョン'], shirtNumber: 3, position: 'CB', age: 26, nationality: '韓国', ovr: 71, potential: 75, playstyle: 'ハードタックラー' },
    { name: '千田 海人', match: ['JP_J1_000123_V', '千田 海人', '千田海人'], shirtNumber: 4, position: 'CB', age: 32, nationality: '日本', ovr: 70, potential: 70, playstyle: 'ハードタックラー' },
    { name: '関川 郁万', match: ['関川 郁万', '関川郁万'], shirtNumber: 5, position: 'CB', age: 26, nationality: '日本', ovr: 74, potential: 77, playstyle: 'ハードタックラー' },
    { name: '小川 諒也', match: ['小川 諒也', '小川諒也'], shirtNumber: 7, position: 'LB', altPositions: ['LWB'], age: 30, nationality: '日本', ovr: 72, potential: 72, playstyle: '攻撃的SB' },
    { name: '濃野 公人', match: ['濃野 公人', '濃野公人'], shirtNumber: 22, position: 'RB', altPositions: ['RWB'], age: 24, nationality: '日本', ovr: 74, potential: 78, playstyle: '攻撃的SB' },
    { name: '津久井 佳祐', match: ['津久井 佳祐', '津久井佳祐'], shirtNumber: 23, position: 'CB', altPositions: ['RB'], age: 22, nationality: '日本', ovr: 67, potential: 74, playstyle: 'ハードタックラー' },
    { name: '小池 龍太', match: ['小池 龍太', '小池龍太'], shirtNumber: 25, position: 'RB', altPositions: ['LB', 'RM'], age: 31, nationality: '日本', ovr: 72, potential: 72, playstyle: '攻撃的SB' },
    { name: '大川 佑梧', match: ['大川 佑梧', '大川佑梧'], shirtNumber: 28, position: 'CB', age: 19, nationality: '日本', ovr: 62, potential: 74, playstyle: 'ハードタックラー' },
    { name: '植田 直通', match: ['植田 直通', '植田直通'], shirtNumber: 55, position: 'CB', age: 32, nationality: '日本', ovr: 74, potential: 74, playstyle: 'ハードタックラー' },
    { name: '三竿 健斗', match: ['三竿 健斗', '三竿健斗'], shirtNumber: 6, position: 'CDM', altPositions: ['CB', 'CM'], age: 30, nationality: '日本', ovr: 73, potential: 73, playstyle: 'アンカー' },
    { name: 'マテウス・ブエノ (Matheus Bueno)', match: ['マテウス・ブエノ', 'matheus bueno'], shirtNumber: 8, position: 'CM', altPositions: ['CDM'], age: 28, nationality: 'ブラジル', ovr: 73, potential: 74, playstyle: 'ボックストゥボックス' },
    { name: '柴崎 岳', match: ['柴崎 岳', '柴崎岳'], shirtNumber: 10, position: 'CM', altPositions: ['CDM', 'CAM'], age: 34, nationality: '日本', ovr: 74, potential: 74, playstyle: 'チャンスメイカー' },
    { name: '樋口 雄太', match: ['樋口 雄太', '樋口雄太'], shirtNumber: 14, position: 'RM', altPositions: ['CM', 'CAM'], age: 30, nationality: '日本', ovr: 74, potential: 74, playstyle: 'チャンスメイカー' },
    { name: '林 晴己', match: ['林 晴己', '林晴己'], shirtNumber: 24, position: 'CM', altPositions: ['CAM'], age: 22, nationality: '日本', ovr: 65, potential: 74, playstyle: 'ボックストゥボックス' },
    { name: '松村 優太', match: ['松村 優太', '松村優太'], shirtNumber: 27, position: 'RW', altPositions: ['RM', 'LW'], age: 25, nationality: '日本', ovr: 70, potential: 74, playstyle: 'スピードスター' },
    { name: '荒木 遼太郎', match: ['JP_000186', '荒木 遼太郎', '荒木遼太郎'], shirtNumber: 71, position: 'CAM', altPositions: ['CM', 'LW'], age: 24, nationality: '日本', ovr: 74, potential: 79, playstyle: 'チャンスメイカー' },
    { name: 'レオ・セアラ', match: ['JP_000166', 'レオ・セアラ', 'レオ セアラ'], shirtNumber: 9, position: 'ST', age: 31, nationality: 'ブラジル', ovr: 76, potential: 76, playstyle: 'ゴールゲッター' },
    { name: '田川 亨介', match: ['田川 亨介', '田川亨介'], shirtNumber: 11, position: 'ST', altPositions: ['LW'], age: 27, nationality: '日本', ovr: 71, potential: 73, playstyle: 'スピードスター' },
    { name: 'エウベル', match: ['JP_000147', 'エウベル'], shirtNumber: 17, position: 'LW', altPositions: ['RW'], age: 34, nationality: 'ブラジル', ovr: 74, potential: 74, playstyle: '俊足ドリブラー' },
    { name: '吉田 湊海', match: ['吉田 湊海', '吉田湊海'], shirtNumber: 30, position: 'ST', age: 18, nationality: '日本', ovr: 63, potential: 75, playstyle: 'ラインブレイカー' },
    { name: '徳田 誉', match: ['徳田 誉', '徳田誉'], shirtNumber: 34, position: 'ST', age: 19, nationality: '日本', ovr: 66, potential: 78, playstyle: 'ターゲットマン' },
    { name: '鈴木 優磨', match: ['鈴木 優磨', '鈴木優磨'], shirtNumber: 40, position: 'ST', altPositions: ['CF', 'CAM'], age: 30, nationality: '日本', ovr: 77, potential: 77, playstyle: 'シャドーストライカー' },
    { name: 'アレクサンダル・チャヴリッチ', match: ['チャヴリッチ'], shirtNumber: 77, position: 'ST', altPositions: ['RW', 'LW'], age: 32, nationality: 'セルビア', ovr: 75, potential: 75, playstyle: 'スピードスター' }
  ]
};

function matchesSpec(p: Player, spec: OfficialPlayerSpec): boolean {
  const idLower = p.id.toLowerCase();
  const nameLower = (p.name || '').toLowerCase();
  const nameCompact = nameLower.replace(/[\s・·\-_.'’]/g, '');
  const pKey = normalizePlayerNameKey(p.name || '');
  const specKey = normalizePlayerNameKey(spec.name);

  for (const m of spec.match) {
    const ml = m.toLowerCase();
    if (idLower === ml) return true;
    if (nameLower.includes(ml)) return true;
    const mc = ml.replace(/[\s・·\-_.'’]/g, '');
    if (mc.length >= 4 && nameCompact.includes(mc)) return true;
  }
  if (specKey.length >= 5 && pKey === specKey) return true;
  return false;
}

export function applyOfficialSquadSync2026_12_28(
  registry: Record<string, Player>,
  clubsMap: Map<string, Club>,
  movePlayer: MovePlayerFn,
  removePlayer: RemovePlayerFn
): void {
  const claimedIds = new Set<string>();

  // Pass 1: Remove any synthetic `[未確認` placeholder players from active real clubs
  // (Keep external searchable fallback clubs `al_hilal` / `bolton` intact so they remain browsable.)
  Object.keys(registry).forEach(pid => {
    const p = registry[pid];
    if (!p) return;
    if (p.clubId === 'al_hilal' || p.clubId === 'bolton' || p.clubId === 'free_agent') return;
    if ((p.name || '').includes('未確認')) {
      const club = clubsMap.get(p.clubId);
      if (club && Object.prototype.hasOwnProperty.call(OFFICIAL_SQUAD_SPECS_2026_12_28, p.clubId)) {
        removePlayer(pid);
      }
    }
  });

  // Pass 2: Move or create every player on the 19 verified official 2026-12-28 squads
  Object.entries(OFFICIAL_SQUAD_SPECS_2026_12_28).forEach(([clubId, specs]) => {
    specs.forEach((spec, idx) => {
      // Disambiguate `田中 雄大` (Hiroshima GK vs Okayama RW) and `Arthur` (Leverkusen RB)
      let existing: Player | undefined;
      if (spec.name === '田中 雄大' && clubId === 'sanfrecce-hiroshima') {
        existing = Object.values(registry).find(
          p => !claimedIds.has(p.id) && p.name.includes('田中') && p.name.includes('雄大') && p.position === 'GK'
        );
      } else if (spec.name === 'Arthur Augusto' && clubId === 'leverkusen') {
        existing = Object.values(registry).find(
          p => !claimedIds.has(p.id) && p.clubId === 'leverkusen' && p.name.toLowerCase().includes('arthur')
        );
      } else if (spec.name === 'Allan' && clubId === 'man_city') {
        existing = Object.values(registry).find(
          p => !claimedIds.has(p.id) && p.clubId === 'man_city' && p.name.toLowerCase() === 'allan'
        );
      } else {
        // Prefer exact id match first, then player already at target club, then highest OVR match
        const candidates = Object.values(registry).filter(
          p => !claimedIds.has(p.id) && matchesSpec(p, spec)
        );
        if (candidates.length > 0) {
          candidates.sort((a, b) => {
            const aExactId = spec.match.some(m => m.toLowerCase() === a.id.toLowerCase()) ? 1 : 0;
            const bExactId = spec.match.some(m => m.toLowerCase() === b.id.toLowerCase()) ? 1 : 0;
            if (bExactId !== aExactId) return bExactId - aExactId;
            const aSameClub = a.clubId === clubId ? 1 : 0;
            const bSameClub = b.clubId === clubId ? 1 : 0;
            if (bSameClub !== aSameClub) return bSameClub - aSameClub;
            return (b.ovr || 0) - (a.ovr || 0);
          });
          existing = candidates[0];
        }
      }

      if (existing) {
        claimedIds.add(existing.id);
        const overrides: Partial<Player> = {
          shirtNumber: spec.shirtNumber,
          position: spec.position,
          isVerified: true,
          verificationStatus: 'verified'
        };
        if (spec.altPositions && spec.altPositions.length > 0) {
          overrides.altPositions = spec.altPositions;
          overrides.secondaryPositions = spec.altPositions;
        }
        if (spec.name === 'Nico O\'Reilly') {
          overrides.name = 'Nico O\'Reilly';
        }
        if (spec.isLoaned) {
          overrides.isLoaned = true;
          if (spec.loanFromClubId) {
            overrides.loanFromClubId = spec.loanFromClubId;
            overrides.parentClubId = spec.loanFromClubId;
          }
        }
        movePlayer(existing.id, clubId, overrides);
        // Guarantee single instance: clear any duplicate entry with same exact normalized name in same target club
        Object.values(registry).forEach(other => {
          if (
            other.id !== existing!.id &&
            !claimedIds.has(other.id) &&
            other.clubId === clubId &&
            normalizePlayerNameKey(other.name || '') === normalizePlayerNameKey(existing!.name || '') &&
            normalizePlayerNameKey(other.name || '').length >= 5
          ) {
            movePlayer(other.id, 'free_agent', { shirtNumber: 0 });
          }
        });
      } else {
        const slug = spec.name
          .toLowerCase()
          .replace(/[^a-z0-9\u3040-\u9faf]+/g, '')
          .slice(0, 14) || `p${idx}`;
        const newId = `${clubId}_off2612_${idx}_${slug}`;
        const ovr = spec.ovr ?? 70;
        const pot = spec.potential ?? Math.max(ovr, 74);
        const age = spec.age ?? 24;
        const nat = spec.nationality ?? (clubsMap.get(clubId)?.country || '日本');
        const value = ovr >= 85 ? 55000000 : ovr >= 80 ? 22000000 : ovr >= 75 ? 7000000 : ovr >= 70 ? 1200000 : 350000;
        const wage = ovr >= 85 ? 180000 : ovr >= 80 ? 90000 : ovr >= 75 ? 35000 : ovr >= 70 ? 12000 : 5000;
        const created = makeRealPlayer(
          newId,
          spec.name,
          clubId,
          spec.position,
          age,
          nat,
          ovr,
          pot,
          value,
          wage,
          spec.shirtNumber,
          spec.preferredFoot || '右',
          spec.playstyle || 'バランス型',
          spec.altPositions
        );
        created.isVerified = true;
        created.verificationStatus = 'verified';
        created.contractYears = 3;
        created.contractYearsRemaining = 3;
        registry[newId] = created;
        claimedIds.add(newId);
      }
    });
  });

  // Pass 3: Prune any non-official players remaining in the 19 verified clubs -> move to `free_agent`
  // so no departed player stays erroneously attached to the club AND no player belongs to 2 clubs.
  Object.keys(OFFICIAL_SQUAD_SPECS_2026_12_28).forEach(clubId => {
    Object.values(registry).forEach(p => {
      if (p.clubId !== clubId) return;
      if (claimedIds.has(p.id)) return;
      if ((p.name || '').includes('未確認')) {
        removePlayer(p.id);
      } else {
        movePlayer(p.id, 'free_agent', { shirtNumber: 0 });
      }
    });
  });
}
