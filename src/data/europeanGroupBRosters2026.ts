import { Club, Player, PlayStyle, Position } from '../types/game';
import { GROUP_B_TOURNAMENT_CLUBS } from './europeanCompetitionClubs2026';
import { makeRealPlayer, normalizeCompatiblePlaystyle } from './realPlayersDatabase';
import { initializePlayerSkills } from '../engine/skillEngine';
import { recalculateDynamicMarketValue } from '../engine/valuationEngine';
import { extractNameMatchTokens } from '../engine/dataValidator';

interface GroupBStarSeed {
  name: string;
  position: Position;
  age: number;
  nationality: string;
  ovr: number;
  pot?: number;
  shirt: number;
  foot?: '右' | '左' | '両足';
  style?: PlayStyle;
}

interface GroupBClubProfile {
  managerName: string;
  formation: string;
  attackingStyle: string;
  defensiveStyle: string;
  stars: GroupBStarSeed[];
}

const GROUP_B_CLUB_PROFILES: Record<string, GroupBClubProfile> = {
  euro_bodo_glimt: {
    managerName: 'Kjetil Knutsen',
    formation: '4-3-3',
    attackingStyle: '高速サイド・コンビネーション',
    defensiveStyle: 'ハイプレス',
    stars: [
      { name: 'Nikita Haikin', position: 'GK', age: 30, nationality: 'ロシア', ovr: 77, shirt: 12, style: 'ショットストッパー' },
      { name: 'Fredrik Sjøvold', position: 'RB', age: 23, nationality: 'ノルウェー', ovr: 76, pot: 83, shirt: 20, style: '攻撃的SB' },
      { name: 'Jostein Gundersen', position: 'CB', age: 30, nationality: 'ノルウェー', ovr: 76, shirt: 6, style: 'ボール運べるCB' },
      { name: 'Odin Bjørtuft', position: 'CB', age: 27, nationality: 'ノルウェー', ovr: 76, shirt: 4, style: 'ハードタックラー' },
      { name: 'Fredrik André Bjørkan', position: 'LB', age: 27, nationality: 'ノルウェー', ovr: 77, shirt: 15, foot: '左', style: '攻撃的SB' },
      { name: 'Patrick Berg', position: 'CDM', age: 28, nationality: 'ノルウェー', ovr: 80, pot: 82, shirt: 7, style: 'アンカー' },
      { name: 'Håkon Evjen', position: 'CM', age: 26, nationality: 'ノルウェー', ovr: 77, shirt: 26, style: 'ボックストゥボックス' },
      { name: 'Ulrik Saltnes', position: 'CM', age: 33, nationality: 'ノルウェー', ovr: 76, shirt: 14, style: 'ボックストゥボックス' },
      { name: 'Jens Petter Hauge', position: 'LW', age: 26, nationality: 'ノルウェー', ovr: 78, pot: 82, shirt: 23, style: '俊足ドリブラー' },
      { name: 'Kasper Høgh', position: 'ST', age: 25, nationality: 'デンマーク', ovr: 78, pot: 82, shirt: 9, style: 'ゴールゲッター' },
      { name: 'Ole Didrik Blomberg', position: 'RW', age: 26, nationality: 'ノルウェー', ovr: 75, shirt: 11, style: 'スピードスター' }
    ]
  },
  euro_shakhtar_donetsk: {
    managerName: 'Marino Pušić',
    formation: '4-2-3-1',
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'ミドルプレス',
    stars: [
      { name: 'Dmytro Riznyk', position: 'GK', age: 27, nationality: 'ウクライナ', ovr: 78, pot: 81, shirt: 31, style: 'ショットストッパー' },
      { name: 'Mykola Matviyenko', position: 'CB', age: 30, nationality: 'ウクライナ', ovr: 79, shirt: 22, foot: '左', style: 'ボール運べるCB' },
      { name: 'Valeriy Bondar', position: 'CB', age: 27, nationality: 'ウクライナ', ovr: 76, shirt: 5, style: 'ハードタックラー' },
      { name: 'Yukym Konoplya', position: 'RB', age: 26, nationality: 'ウクライナ', ovr: 76, shirt: 26, style: '攻撃的SB' },
      { name: 'Pedro Henrique', position: 'LB', age: 24, nationality: 'ブラジル', ovr: 76, pot: 81, shirt: 13, foot: '左', style: '攻撃的SB' },
      { name: 'Artem Bondarenko', position: 'CM', age: 25, nationality: 'ウクライナ', ovr: 78, pot: 83, shirt: 21, style: 'チャンスメイカー' },
      { name: 'Marlon Gomes', position: 'CM', age: 22, nationality: 'ブラジル', ovr: 77, pot: 84, shirt: 30, style: 'ボックストゥボックス' },
      { name: 'Heorhiy Sudakov', position: 'CAM', age: 23, nationality: 'ウクライナ', ovr: 81, pot: 87, shirt: 10, style: 'チャンスメイカー' },
      { name: 'Kevin Macedo', position: 'LW', age: 23, nationality: 'ブラジル', ovr: 78, pot: 84, shirt: 11, style: '俊足ドリブラー' },
      { name: 'Pedrinho Silva', position: 'RW', age: 28, nationality: 'ブラジル', ovr: 76, shirt: 38, foot: '左', style: 'チャンスメイカー' },
      { name: 'Kauã Elias', position: 'ST', age: 20, nationality: 'ブラジル', ovr: 76, pot: 85, shirt: 19, style: 'ラインブレイカー' }
    ]
  },
  euro_slavia_praha: {
    managerName: 'Jindřich Trpišovský',
    formation: '3-4-2-1',
    attackingStyle: 'ハイインテンシティ・ダイレクト',
    defensiveStyle: 'ゲーゲンプレス',
    stars: [
      { name: 'Jindřich Staněk', position: 'GK', age: 30, nationality: 'チェコ', ovr: 77, shirt: 36, style: 'ショットストッパー' },
      { name: 'Tomáš Holeš', position: 'CB', age: 33, nationality: 'チェコ', ovr: 77, shirt: 3, style: 'ハードタックラー' },
      { name: 'Igoh Ogbu', position: 'CB', age: 26, nationality: 'ナイジェリア', ovr: 77, pot: 81, shirt: 5, style: 'ハードタックラー' },
      { name: 'David Zima', position: 'CB', age: 25, nationality: 'チェコ', ovr: 76, pot: 80, shirt: 4, style: 'ボール運べるCB' },
      { name: 'David Douděra', position: 'RM', age: 28, nationality: 'チェコ', ovr: 75, shirt: 21, style: 'スピードスター' },
      { name: 'El Hadji Malick Diouf', position: 'LM', age: 21, nationality: 'セネガル', ovr: 78, pot: 85, shirt: 12, foot: '左', style: 'スピードスター' },
      { name: 'Oscar Dorley', position: 'CM', age: 27, nationality: 'リベリア', ovr: 78, pot: 81, shirt: 19, style: 'ボックストゥボックス' },
      { name: 'Christos Zafeiris', position: 'CM', age: 23, nationality: 'ギリシャ', ovr: 77, pot: 83, shirt: 10, style: 'チャンスメイカー' },
      { name: 'Lukáš Provod', position: 'CAM', age: 29, nationality: 'チェコ', ovr: 78, shirt: 17, foot: '左', style: 'シャドーストライカー' },
      { name: 'Tomáš Chorý', position: 'ST', age: 31, nationality: 'チェコ', ovr: 77, shirt: 25, style: 'ターゲットマン' }
    ]
  },
  euro_slovan_bratislava: {
    managerName: 'Vladimír Weiss Sr.',
    formation: '4-2-3-1',
    attackingStyle: 'バランス型',
    defensiveStyle: 'ミドルブロック',
    stars: [
      { name: 'Dominik Takáč', position: 'GK', age: 27, nationality: 'スロバキア', ovr: 74, shirt: 71, style: 'ショットストッパー' },
      { name: 'Guram Kashia', position: 'CB', age: 38, nationality: 'ジョージア', ovr: 73, shirt: 4, style: 'ハードタックラー' },
      { name: 'Kenan Bajrić', position: 'CB', age: 31, nationality: 'スロベニア', ovr: 73, shirt: 17, style: 'ボール運べるCB' },
      { name: 'César Blackman', position: 'RB', age: 28, nationality: 'パナマ', ovr: 74, shirt: 28, style: '攻撃的SB' },
      { name: 'Marko Tolić', position: 'CAM', age: 29, nationality: 'クロアチア', ovr: 75, shirt: 10, style: 'チャンスメイカー' },
      { name: 'Tigran Barseghyan', position: 'RW', age: 32, nationality: 'アルメニア', ovr: 76, shirt: 11, foot: '左', style: '俊足ドリブラー' },
      { name: 'David Strelec', position: 'ST', age: 25, nationality: 'スロバキア', ovr: 76, pot: 80, shirt: 13, style: 'ゴールゲッター' }
    ]
  },
  euro_aek_athens: {
    managerName: 'Matías Almeyda',
    formation: '4-1-3-2',
    attackingStyle: 'ハイインテンシティ・ダイレクト',
    defensiveStyle: 'ゲーゲンプレス',
    stars: [
      { name: 'Thomas Strakosha', position: 'GK', age: 31, nationality: 'アルバニア', ovr: 76, shirt: 1, style: 'ショットストッパー' },
      { name: 'Harold Moukoudi', position: 'CB', age: 28, nationality: 'カメルーン', ovr: 76, shirt: 2, style: 'ハードタックラー' },
      { name: 'Domagoj Vida', position: 'CB', age: 37, nationality: 'クロアチア', ovr: 74, shirt: 21, style: 'ハードタックラー' },
      { name: 'Lazaros Rota', position: 'RB', age: 28, nationality: 'ギリシャ', ovr: 75, shirt: 12, style: '攻撃的SB' },
      { name: 'Orbelín Pineda', position: 'CM', age: 30, nationality: 'メキシコ', ovr: 78, shirt: 13, style: 'ボックストゥボックス' },
      { name: 'Niclas Eliasson', position: 'RW', age: 30, nationality: 'スウェーデン', ovr: 76, shirt: 19, foot: '左', style: 'チャンスメイカー' },
      { name: 'Anthony Martial', position: 'ST', age: 30, nationality: 'フランス', ovr: 77, shirt: 26, style: 'ラインブレイカー' },
      { name: 'Frantzdy Pierrot', position: 'ST', age: 31, nationality: 'ハイチ', ovr: 75, shirt: 14, style: 'ターゲットマン' }
    ]
  },
  euro_lask: {
    managerName: 'Markus Schopp',
    formation: '4-2-3-1',
    attackingStyle: 'ショートカウンター',
    defensiveStyle: 'ハイプレス',
    stars: [
      { name: 'Tobias Lawal', position: 'GK', age: 25, nationality: 'オーストリア', ovr: 74, pot: 80, shirt: 1, style: 'ショットストッパー' },
      { name: 'Philipp Ziereis', position: 'CB', age: 33, nationality: 'ドイツ', ovr: 74, shirt: 5, style: 'ハードタックラー' },
      { name: 'George Bello', position: 'LB', age: 24, nationality: 'アメリカ', ovr: 73, shirt: 22, foot: '左', style: '攻撃的SB' },
      { name: 'Sascha Horvath', position: 'CM', age: 29, nationality: 'オーストリア', ovr: 74, shirt: 30, style: 'ボックストゥボックス' },
      { name: 'Robert Žulj', position: 'CAM', age: 34, nationality: 'オーストリア', ovr: 75, shirt: 10, style: 'チャンスメイカー' },
      { name: 'Marin Ljubičić', position: 'ST', age: 24, nationality: 'クロアチア', ovr: 75, pot: 81, shirt: 9, style: 'ラインブレイカー' }
    ]
  },
  euro_viking_fk: {
    managerName: 'Morten Jensen',
    formation: '4-3-3',
    attackingStyle: 'ショートカウンター',
    defensiveStyle: 'ハイプレス',
    stars: [
      { name: 'Arild Østbø', position: 'GK', age: 35, nationality: 'ノルウェー', ovr: 72, shirt: 1, style: 'ショットストッパー' },
      { name: 'Gianni Stensness', position: 'CB', age: 27, nationality: 'オーストラリア', ovr: 73, shirt: 5, style: 'ハードタックラー' },
      { name: 'Joe Bell', position: 'CDM', age: 27, nationality: 'ニュージーランド', ovr: 74, shirt: 8, style: 'アンカー' },
      { name: 'Zlatko Tripić', position: 'LW', age: 33, nationality: 'ノルウェー', ovr: 76, shirt: 11, style: 'チャンスメイカー' },
      { name: 'Peter Christiansen', position: 'ST', age: 26, nationality: 'デンマーク', ovr: 74, shirt: 20, style: 'ゴールゲッター' }
    ]
  },
  euro_sabah_fk: {
    managerName: 'Vasili Berezutski',
    formation: '4-2-3-1',
    attackingStyle: 'ロングカウンター',
    defensiveStyle: 'リトリート',
    stars: [
      { name: 'Yusif Imanov', position: 'GK', age: 23, nationality: 'アゼルバイジャン', ovr: 69, shirt: 1, style: 'ショットストッパー' },
      { name: 'Sofian Chakla', position: 'CB', age: 32, nationality: 'モロッコ', ovr: 70, shirt: 4, style: 'ハードタックラー' },
      { name: 'Aleksey Isayev', position: 'CM', age: 30, nationality: 'アゼルバイジャン', ovr: 71, shirt: 10, style: 'チャンスメイカー' },
      { name: 'Joy-Lance Mickels', position: 'LW', age: 32, nationality: 'ドイツ', ovr: 71, shirt: 20, style: 'スピードスター' },
      { name: 'Pavol Šafranko', position: 'ST', age: 31, nationality: 'スロバキア', ovr: 71, shirt: 9, style: 'ターゲットマン' }
    ]
  },
  euro_olympiacos: {
    managerName: 'José Luis Mendilibar',
    formation: '4-2-3-1',
    attackingStyle: 'ハイインテンシティ・ダイレクト',
    defensiveStyle: 'ハイプレス',
    stars: [
      { name: 'Konstantinos Tzolakis', position: 'GK', age: 23, nationality: 'ギリシャ', ovr: 78, pot: 85, shirt: 88, style: 'ショットストッパー' },
      { name: 'Panagiotis Retsos', position: 'CB', age: 27, nationality: 'ギリシャ', ovr: 76, shirt: 45, style: 'ハードタックラー' },
      { name: 'David Carmo', position: 'CB', age: 26, nationality: 'アンゴラ', ovr: 76, shirt: 16, foot: '左', style: 'ボール運べるCB' },
      { name: 'Rodinei Almeida', position: 'RB', age: 34, nationality: 'ブラジル', ovr: 77, shirt: 23, style: '攻撃的SB' },
      { name: 'Francisco Ortega', position: 'LB', age: 27, nationality: 'アルゼンチン', ovr: 76, shirt: 3, foot: '左', style: '攻撃的SB' },
      { name: 'Santiago Hezze', position: 'CDM', age: 24, nationality: 'アルゼンチン', ovr: 78, pot: 83, shirt: 32, style: 'ボックストゥボックス' },
      { name: 'Christos Mouzakitis', position: 'CM', age: 19, nationality: 'ギリシャ', ovr: 76, pot: 86, shirt: 96, foot: '左', style: 'チャンスメイカー' },
      { name: 'Chiquinho Machado', position: 'CAM', age: 30, nationality: 'ポルトガル', ovr: 77, shirt: 22, style: 'チャンスメイカー' },
      { name: 'Gelson Martins', position: 'RW', age: 31, nationality: 'ポルトガル', ovr: 77, shirt: 10, style: '俊足ドリブラー' },
      { name: 'Ayoub El Kaabi', position: 'ST', age: 32, nationality: 'モロッコ', ovr: 80, shirt: 9, style: 'ゴールゲッター' },
      { name: 'Charalampos Kostoulas', position: 'ST', age: 19, nationality: 'ギリシャ', ovr: 75, pot: 86, shirt: 84, style: 'ラインブレイカー' }
    ]
  },
  euro_rb_salzburg: {
    managerName: 'Thomas Letsch',
    formation: '4-2-2-2',
    attackingStyle: 'ハイインテンシティ・ダイレクト',
    defensiveStyle: 'ゲーゲンプレス',
    stars: [
      { name: 'Alexander Schlager', position: 'GK', age: 30, nationality: 'オーストリア', ovr: 76, shirt: 24, style: 'ショットストッパー' },
      { name: 'Samson Baidoo', position: 'CB', age: 22, nationality: 'オーストリア', ovr: 76, pot: 83, shirt: 6, style: 'ハードタックラー' },
      { name: 'Kamil Piątkowski', position: 'CB', age: 25, nationality: 'ポーランド', ovr: 74, shirt: 4, style: 'ボール運べるCB' },
      { name: 'Aleksa Terzić', position: 'LB', age: 26, nationality: 'セルビア', ovr: 74, shirt: 3, foot: '左', style: '攻撃的SB' },
      { name: 'Mads Bidstrup', position: 'CDM', age: 25, nationality: 'デンマーク', ovr: 76, pot: 80, shirt: 18, style: 'ボックストゥボックス' },
      { name: 'Oscar Gloukh', position: 'CAM', age: 22, nationality: 'イスラエル', ovr: 79, pot: 86, shirt: 30, style: 'チャンスメイカー' },
      { name: 'Dorgeles Nene', position: 'LW', age: 23, nationality: 'マリ', ovr: 76, pot: 82, shirt: 45, style: 'スピードスター' },
      { name: 'Adam Daghim', position: 'RW', age: 20, nationality: 'デンマーク', ovr: 74, pot: 83, shirt: 28, style: 'スピードスター' },
      { name: 'Karim Konaté', position: 'ST', age: 22, nationality: 'コートジボワール', ovr: 77, pot: 85, shirt: 19, style: 'ラインブレイカー' }
    ]
  },
  euro_celtic: {
    managerName: 'Brendan Rodgers',
    formation: '4-3-3',
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'ハイプレス',
    stars: [
      { name: 'Kasper Schmeichel', position: 'GK', age: 39, nationality: 'デンマーク', ovr: 77, shirt: 1, style: 'ショットストッパー' },
      { name: 'Cameron Carter-Vickers', position: 'CB', age: 28, nationality: 'アメリカ', ovr: 78, shirt: 20, style: 'ハードタックラー' },
      { name: 'Auston Trusty', position: 'CB', age: 27, nationality: 'アメリカ', ovr: 75, shirt: 6, foot: '左', style: 'ボール運べるCB' },
      { name: 'Alistair Johnston', position: 'RB', age: 27, nationality: 'カナダ', ovr: 77, shirt: 2, style: '攻撃的SB' },
      { name: 'Callum McGregor', position: 'CDM', age: 32, nationality: 'スコットランド', ovr: 78, shirt: 42, foot: '左', style: 'アンカー' },
      { name: 'Reo Hatate', position: 'CM', age: 28, nationality: '日本', ovr: 78, pot: 80, shirt: 41, style: 'ボックストゥボックス' },
      { name: 'Arne Engels', position: 'CM', age: 22, nationality: 'ベルギー', ovr: 77, pot: 84, shirt: 27, style: 'チャンスメイカー' },
      { name: 'Daizen Maeda', position: 'LW', age: 28, nationality: '日本', ovr: 79, shirt: 38, style: 'スピードスター' },
      { name: 'Nicolas Kühn', position: 'RW', age: 26, nationality: 'ドイツ', ovr: 78, pot: 82, shirt: 10, foot: '左', style: '俊足ドリブラー' },
      { name: 'Adam Idah', position: 'ST', age: 25, nationality: 'アイルランド', ovr: 75, pot: 80, shirt: 9, style: 'ゴールゲッター' }
    ]
  },
  euro_dinamo_zagreb: {
    managerName: 'Fabio Cannavaro',
    formation: '4-2-3-1',
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'ミドルプレス',
    stars: [
      { name: 'Ivan Nevistić', position: 'GK', age: 27, nationality: 'クロアチア', ovr: 74, shirt: 33, style: 'ショットストッパー' },
      { name: 'Kévin Théophile-Catherine', position: 'CB', age: 36, nationality: 'フランス', ovr: 73, shirt: 28, style: 'ハードタックラー' },
      { name: 'Raúl Torrente', position: 'CB', age: 24, nationality: 'スペイン', ovr: 74, shirt: 15, style: 'ボール運べるCB' },
      { name: 'Stefan Ristovski', position: 'RB', age: 34, nationality: '北マケドニア', ovr: 74, shirt: 13, style: '攻撃的SB' },
      { name: 'Josip Mišić', position: 'CDM', age: 31, nationality: 'クロアチア', ovr: 76, shirt: 27, style: 'アンカー' },
      { name: 'Petar Sučić', position: 'CM', age: 22, nationality: 'クロアチア', ovr: 77, pot: 84, shirt: 25, style: 'ボックストゥボックス' },
      { name: 'Martin Baturina', position: 'CAM', age: 23, nationality: 'クロアチア', ovr: 79, pot: 86, shirt: 10, style: 'チャンスメイカー' },
      { name: 'Marko Pjaca', position: 'LW', age: 31, nationality: 'クロアチア', ovr: 75, shirt: 20, style: '俊足ドリブラー' },
      { name: 'Bruno Petković', position: 'ST', age: 31, nationality: 'クロアチア', ovr: 77, shirt: 9, style: 'ターゲットマン' }
    ]
  },
  euro_sparta_praha: {
    managerName: 'Lars Friis',
    formation: '3-4-3',
    attackingStyle: 'ショートカウンター',
    defensiveStyle: 'ミドルプレス',
    stars: [
      { name: 'Peter Vindahl', position: 'GK', age: 28, nationality: 'デンマーク', ovr: 74, shirt: 1, style: 'ショットストッパー' },
      { name: 'Martin Vitík', position: 'CB', age: 23, nationality: 'チェコ', ovr: 76, pot: 82, shirt: 41, style: 'ボール運べるCB' },
      { name: 'Filip Panák', position: 'CB', age: 30, nationality: 'チェコ', ovr: 74, shirt: 27, style: 'ボール運べるCB' },
      { name: 'Ángelo Preciado', position: 'RWB', age: 28, nationality: 'エクアドル', ovr: 74, shirt: 2, style: '攻撃的SB' },
      { name: 'Kaan Kairinen', position: 'CM', age: 27, nationality: 'フィンランド', ovr: 75, shirt: 6, foot: '左', style: 'チャンスメイカー' },
      { name: 'Lukáš Haraslín', position: 'LW', age: 30, nationality: 'スロバキア', ovr: 77, shirt: 22, style: '俊足ドリブラー' },
      { name: 'Veljko Birmančević', position: 'RW', age: 28, nationality: 'セルビア', ovr: 76, shirt: 14, style: '俊足ドリブラー' },
      { name: 'Albion Rrahmani', position: 'ST', age: 25, nationality: 'コソボ', ovr: 75, pot: 80, shirt: 10, style: 'ゴールゲッター' }
    ]
  },
  euro_viktoria_plzen: {
    managerName: 'Miroslav Koubek',
    formation: '3-4-2-1',
    attackingStyle: 'ショートカウンター',
    defensiveStyle: 'ミドルブロック',
    stars: [
      { name: 'Martin Jedlička', position: 'GK', age: 28, nationality: 'チェコ', ovr: 74, shirt: 16, style: 'ショットストッパー' },
      { name: 'Sampson Dweh', position: 'CB', age: 24, nationality: 'リベリア', ovr: 74, shirt: 40, style: 'ハードタックラー' },
      { name: 'Václav Jemelka', position: 'CB', age: 30, nationality: 'チェコ', ovr: 73, shirt: 21, foot: '左', style: 'ハードタックラー' },
      { name: 'Lukáš Kalvach', position: 'CDM', age: 30, nationality: 'チェコ', ovr: 75, shirt: 23, style: 'アンカー' },
      { name: 'Pavel Šulc', position: 'CAM', age: 25, nationality: 'チェコ', ovr: 78, pot: 83, shirt: 31, style: 'シャドーストライカー' },
      { name: 'Rafiu Durosinmi', position: 'ST', age: 23, nationality: 'ナイジェリア', ovr: 75, pot: 81, shirt: 17, style: 'ラインブレイカー' }
    ]
  },
  euro_ferencvaros: {
    managerName: 'Robbie Keane',
    formation: '4-2-3-1',
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'ミドルプレス',
    stars: [
      { name: 'Dénes Dibusz', position: 'GK', age: 35, nationality: 'ハンガリー', ovr: 75, shirt: 90, style: 'ショットストッパー' },
      { name: 'Stefan Gartenmann', position: 'CB', age: 29, nationality: 'スイス', ovr: 74, shirt: 22, style: 'ハードタックラー' },
      { name: 'Ibrahim Cissé', position: 'CB', age: 30, nationality: 'フランス', ovr: 73, shirt: 27, style: 'ハードタックラー' },
      { name: 'Mohamed Ali Ben Romdhane', position: 'CM', age: 26, nationality: 'チュニジア', ovr: 75, shirt: 8, style: 'ボックストゥボックス' },
      { name: 'Kristoffer Zachariassen', position: 'CAM', age: 32, nationality: 'ノルウェー', ovr: 74, shirt: 16, style: 'シャドーストライカー' },
      { name: 'Barnabás Varga', position: 'ST', age: 31, nationality: 'ハンガリー', ovr: 77, shirt: 19, style: 'ターゲットマン' }
    ]
  },
  euro_sturm_graz: {
    managerName: 'Jürgen Säumel',
    formation: '4-4-2',
    attackingStyle: 'ハイインテンシティ・ダイレクト',
    defensiveStyle: 'ハイプレス',
    stars: [
      { name: 'Kjell Scherpen', position: 'GK', age: 26, nationality: 'オランダ', ovr: 74, shirt: 1, style: 'ショットストッパー' },
      { name: 'Gregory Wüthrich', position: 'CB', age: 31, nationality: 'スイス', ovr: 74, shirt: 5, style: 'ハードタックラー' },
      { name: 'Jon Gorenc Stanković', position: 'CDM', age: 30, nationality: 'スロベニア', ovr: 75, shirt: 4, style: 'アンカー' },
      { name: 'Otar Kiteishvili', position: 'CAM', age: 30, nationality: 'ジョージア', ovr: 76, shirt: 10, style: 'チャンスメイカー' },
      { name: 'William Bøving', position: 'LW', age: 23, nationality: 'デンマーク', ovr: 74, pot: 80, shirt: 15, style: '俊足ドリブラー' }
    ]
  },
  euro_lech_poznan: {
    managerName: 'Niels Frederiksen',
    formation: '4-2-3-1',
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'ミドルプレス',
    stars: [
      { name: 'Bartosz Mrozek', position: 'GK', age: 26, nationality: 'ポーランド', ovr: 73, shirt: 41, style: 'ショットストッパー' },
      { name: 'Antonio Milić', position: 'CB', age: 32, nationality: 'クロアチア', ovr: 73, shirt: 16, foot: '左', style: 'ボール運べるCB' },
      { name: 'Afonso Sousa', position: 'CAM', age: 26, nationality: 'ポルトガル', ovr: 75, shirt: 7, style: 'チャンスメイカー' },
      { name: 'Mikael Ishak', position: 'ST', age: 33, nationality: 'スウェーデン', ovr: 75, shirt: 9, style: 'ゴールゲッター' }
    ]
  },
  euro_jagiellonia: {
    managerName: 'Adrian Siemieniec',
    formation: '4-2-3-1',
    attackingStyle: 'ショートカウンター',
    defensiveStyle: 'ミドルプレス',
    stars: [
      { name: 'Sławomir Abramowicz', position: 'GK', age: 21, nationality: 'ポーランド', ovr: 72, pot: 80, shirt: 50, style: 'ショットストッパー' },
      { name: 'Mateusz Skrzypczak', position: 'CB', age: 25, nationality: 'ポーランド', ovr: 73, shirt: 72, style: 'ハードタックラー' },
      { name: 'Taras Romanczuk', position: 'CDM', age: 34, nationality: 'ポーランド', ovr: 73, shirt: 6, style: 'アンカー' },
      { name: 'Jesús Imaz', position: 'CAM', age: 35, nationality: 'スペイン', ovr: 74, shirt: 11, style: 'シャドーストライカー' },
      { name: 'Afimico Pululu', position: 'ST', age: 27, nationality: 'DRコンゴ', ovr: 75, shirt: 10, style: 'ラインブレイカー' }
    ]
  },
  euro_red_star: {
    managerName: 'Vladan Milojević',
    formation: '4-2-3-1',
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'ハイプレス',
    stars: [
      { name: 'Omri Glazer', position: 'GK', age: 30, nationality: 'イスラエル', ovr: 74, shirt: 18, style: 'ショットストッパー' },
      { name: 'Nasser Djiga', position: 'CB', age: 23, nationality: 'ブルキナファソ', ovr: 75, pot: 81, shirt: 24, style: 'ハードタックラー' },
      { name: 'Young-woo Seol', position: 'RB', age: 27, nationality: '韓国', ovr: 75, shirt: 66, style: '攻撃的SB' },
      { name: 'Timi Max Elšnik', position: 'CM', age: 28, nationality: 'スロベニア', ovr: 75, shirt: 21, foot: '左', style: 'ボックストゥボックス' },
      { name: 'Andrija Maksimović', position: 'CAM', age: 19, nationality: 'セルビア', ovr: 74, pot: 86, shirt: 55, foot: '左', style: 'チャンスメイカー' },
      { name: 'Cherif Ndiaye', position: 'ST', age: 30, nationality: 'セネガル', ovr: 76, shirt: 9, style: 'ターゲットマン' }
    ]
  },
  euro_panathinaikos: {
    managerName: 'Rui Vitória',
    formation: '4-3-3',
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'ミドルプレス',
    stars: [
      { name: 'Bartłomiej Drągowski', position: 'GK', age: 28, nationality: 'ポーランド', ovr: 75, shirt: 69, style: 'ショットストッパー' },
      { name: 'Sverrir Ingi Ingason', position: 'CB', age: 32, nationality: 'アイスランド', ovr: 75, shirt: 15, style: 'ハードタックラー' },
      { name: 'Filip Mladenović', position: 'LB', age: 34, nationality: 'セルビア', ovr: 74, shirt: 25, foot: '左', style: '攻撃的SB' },
      { name: 'Azzedine Ounahi', position: 'CM', age: 26, nationality: 'モロッコ', ovr: 77, shirt: 8, style: 'チャンスメイカー' },
      { name: 'Anastasios Bakasetas', position: 'CAM', age: 32, nationality: 'ギリシャ', ovr: 76, shirt: 11, foot: '左', style: 'チャンスメイカー' },
      { name: 'Tetê Martins', position: 'RW', age: 26, nationality: 'ブラジル', ovr: 77, shirt: 10, foot: '左', style: '俊足ドリブラー' },
      { name: 'Fotis Ioannidis', position: 'ST', age: 26, nationality: 'ギリシャ', ovr: 78, pot: 82, shirt: 7, style: 'ラインブレイカー' }
    ]
  },
  euro_copenhagen: {
    managerName: 'Jacob Neestrup',
    formation: '4-3-3',
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'ハイプレス',
    stars: [
      { name: 'Diant Ramaj', position: 'GK', age: 24, nationality: 'ドイツ', ovr: 76, pot: 82, shirt: 1, style: 'ビルドアップ型GK' },
      { name: 'Kevin Diks', position: 'CB', age: 29, nationality: 'インドネシア', ovr: 76, shirt: 2, style: 'ボール運べるCB' },
      { name: 'Gabriel Pereira', position: 'CB', age: 26, nationality: 'ブラジル', ovr: 75, shirt: 5, style: 'ハードタックラー' },
      { name: 'Thomas Delaney', position: 'CDM', age: 34, nationality: 'デンマーク', ovr: 76, shirt: 27, foot: '左', style: 'アンカー' },
      { name: 'Viktor Claesson', position: 'CAM', age: 34, nationality: 'スウェーデン', ovr: 75, shirt: 7, style: 'シャドーストライカー' },
      { name: 'Mohamed Elyounoussi', position: 'LW', age: 31, nationality: 'ノルウェー', ovr: 77, shirt: 10, style: 'チャンスメイカー' },
      { name: 'Orri Óskarsson', position: 'ST', age: 21, nationality: 'アイスランド', ovr: 75, pot: 83, shirt: 14, style: 'ゴールゲッター' }
    ]
  },
  euro_midtjylland: {
    managerName: 'Thomas Thomasberg',
    formation: '4-4-2',
    attackingStyle: 'ショートカウンター',
    defensiveStyle: 'ハイプレス',
    stars: [
      { name: 'Elías Rafn Ólafsson', position: 'GK', age: 26, nationality: 'アイスランド', ovr: 73, shirt: 16, style: 'ショットストッパー' },
      { name: 'Ousmane Diao', position: 'CB', age: 21, nationality: 'セネガル', ovr: 74, pot: 82, shirt: 4, style: 'ハードタックラー' },
      { name: 'Mads Bech Sørensen', position: 'CB', age: 27, nationality: 'デンマーク', ovr: 74, shirt: 22, foot: '左', style: 'ボール運べるCB' },
      { name: 'Oliver Sørensen', position: 'CM', age: 24, nationality: 'デンマーク', ovr: 74, shirt: 24, style: 'ボックストゥボックス' },
      { name: 'Darío Osorio', position: 'RW', age: 22, nationality: 'チリ', ovr: 76, pot: 84, shirt: 11, foot: '左', style: '俊足ドリブラー' },
      { name: 'Franculino Djú', position: 'ST', age: 21, nationality: 'ギニアビサウ', ovr: 76, pot: 84, shirt: 7, style: 'ラインブレイカー' }
    ]
  },
  euro_hajduk_split: {
    managerName: 'Gennaro Gattuso',
    formation: '4-2-3-1',
    attackingStyle: 'バランス型',
    defensiveStyle: 'ミドルプレス',
    stars: [
      { name: 'Ivan Lučić', position: 'GK', age: 31, nationality: 'クロアチア', ovr: 72, shirt: 13, style: 'ショットストッパー' },
      { name: 'Filip Uremović', position: 'CB', age: 29, nationality: 'クロアチア', ovr: 74, shirt: 25, style: 'ハードタックラー' },
      { name: 'Ivan Rakitić', position: 'CM', age: 38, nationality: 'クロアチア', ovr: 75, shirt: 11, style: 'チャンスメイカー' },
      { name: 'Rokas Pukštas', position: 'CM', age: 21, nationality: 'アメリカ', ovr: 74, pot: 82, shirt: 21, style: 'ボックストゥボックス' },
      { name: 'Marko Livaja', position: 'ST', age: 32, nationality: 'クロアチア', ovr: 77, shirt: 10, style: 'ゴールゲッター' }
    ]
  },
  euro_lugano: {
    managerName: 'Mattia Croci-Torti',
    formation: '4-2-3-1',
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'ミドルプレス',
    stars: [
      { name: 'Amir Saipi', position: 'GK', age: 25, nationality: 'コソボ', ovr: 73, shirt: 1, style: 'ショットストッパー' },
      { name: 'Albian Hajdari', position: 'CB', age: 23, nationality: 'スイス', ovr: 74, pot: 81, shirt: 5, foot: '左', style: 'ボール運べるCB' },
      { name: 'Mattia Zanotti', position: 'RB', age: 23, nationality: 'イタリア', ovr: 74, pot: 81, shirt: 46, style: '攻撃的SB' },
      { name: 'Uran Bislimi', position: 'CM', age: 26, nationality: 'スイス', ovr: 73, shirt: 25, style: 'ボックストゥボックス' },
      { name: 'Renato Steffen', position: 'RW', age: 34, nationality: 'スイス', ovr: 74, shirt: 11, foot: '左', style: 'チャンスメイカー' }
    ]
  },
  euro_nordsjaelland: {
    managerName: 'Jens Fønsskov Olsen',
    formation: '4-3-3',
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'ハイプレス',
    stars: [
      { name: 'Andreas Hansen', position: 'GK', age: 30, nationality: 'デンマーク', ovr: 72, shirt: 13, style: 'ビルドアップ型GK' },
      { name: 'Lucas Høgsberg', position: 'CB', age: 19, nationality: 'デンマーク', ovr: 72, pot: 83, shirt: 4, style: 'ボール運べるCB' },
      { name: 'Mario Dorgeles', position: 'CM', age: 21, nationality: 'コートジボワール', ovr: 74, pot: 83, shirt: 8, style: 'ボックストゥボックス' },
      { name: 'Sindre Walle Egeli', position: 'RW', age: 19, nationality: 'ノルウェー', ovr: 74, pot: 85, shirt: 7, foot: '左', style: '俊足ドリブラー' },
      { name: 'Marcus Ingvartsen', position: 'ST', age: 30, nationality: 'デンマーク', ovr: 74, shirt: 9, foot: '左', style: 'ゴールゲッター' }
    ]
  },
  euro_brann: {
    managerName: 'Freyr Alexandersson',
    formation: '4-3-3',
    attackingStyle: 'ハイインテンシティ・ダイレクト',
    defensiveStyle: 'ハイプレス',
    stars: [
      { name: 'Mathias Dyngeland', position: 'GK', age: 30, nationality: 'ノルウェー', ovr: 72, shirt: 1, style: 'ショットストッパー' },
      { name: 'Eivind Helland', position: 'CB', age: 21, nationality: 'ノルウェー', ovr: 72, pot: 81, shirt: 26, style: 'ボール運べるCB' },
      { name: 'Felix Horn Myhre', position: 'CM', age: 27, nationality: 'ノルウェー', ovr: 75, shirt: 8, style: 'ボックストゥボックス' },
      { name: 'Aune Heggebø', position: 'ST', age: 24, nationality: 'ノルウェー', ovr: 73, shirt: 9, style: 'ターゲットマン' }
    ]
  },
  euro_hearts: {
    managerName: 'Neil Critchley',
    formation: '4-2-3-1',
    attackingStyle: 'バランス型',
    defensiveStyle: 'ミドルブロック',
    stars: [
      { name: 'Craig Gordon', position: 'GK', age: 43, nationality: 'スコットランド', ovr: 73, shirt: 1, style: 'ショットストッパー' },
      { name: 'Frankie Kent', position: 'CB', age: 30, nationality: 'イングランド', ovr: 72, shirt: 2, style: 'ハードタックラー' },
      { name: 'Cammy Devlin', position: 'CDM', age: 28, nationality: 'オーストラリア', ovr: 73, shirt: 14, style: 'ハードタックラー' },
      { name: 'Lawrence Shankland', position: 'ST', age: 30, nationality: 'スコットランド', ovr: 76, shirt: 9, style: 'ゴールゲッター' }
    ]
  }
};

const EUROPEAN_REGIONAL_POOLS: Record<string, { firstNames: string[]; lastNames: string[] }> = {
  'ノルウェー': {
    firstNames: ['Magnus', 'Sander', 'Henrik', 'Tobias', 'Kristian', 'Mathias', 'Marius', 'Emil', 'Jonas', 'Eirik', 'Håvard', 'Olav', 'Vegard', 'Sondre', 'Kasper', 'Anders'],
    lastNames: ['Solberg', 'Bakken', 'Haugen', 'Nygård', 'Dahl', 'Lunde', 'Moe', 'Strand', 'Eide', 'Holm', 'Karlsen', 'Tangen', 'Aas', 'Sæther', 'Bjerke', 'Halvorsen']
  },
  'ウクライナ': {
    firstNames: ['Oleksandr', 'Taras', 'Dmytro', 'Vladyslav', 'Mykhaylo', 'Andriy', 'Bohdan', 'Yehor', 'Denys', 'Viktor', 'Maksym', 'Roman', 'Serhiy', 'Yaroslav', 'Illia', 'Nazar'],
    lastNames: ['Kovalenko', 'Shevchuk', 'Bondar', 'Melnyk', 'Tkachenko', 'Kravchenko', 'Sydorenko', 'Moroz', 'Lysenko', 'Polishchuk', 'Oliynyk', 'Kucher', 'Marchenko', 'Rudenko', 'Savchuk', 'Danylyuk']
  },
  'チェコ': {
    firstNames: ['Tomáš', 'Lukáš', 'Jan', 'Jakub', 'Matěj', 'Adam', 'Ondřej', 'Petr', 'Filip', 'Marek', 'Michal', 'Vojtěch', 'Dominik', 'Patrik', 'David', 'Daniel'],
    lastNames: ['Novák', 'Svoboda', 'Novotný', 'Dvořák', 'Černý', 'Procházka', 'Kučera', 'Veselý', 'Horák', 'Němec', 'Marek', 'Pospíšil', 'Pokorný', 'Král', 'Růžička', 'Beneš']
  },
  'スロバキア': {
    firstNames: ['Marek', 'Lukáš', 'Juraj', 'Jakub', 'Martin', 'Tomáš', 'Peter', 'Samuel', 'Michal', 'Dávid', 'Adam', 'Filip', 'Matúš', 'Patrik', 'Dominik', 'Šimon'],
    lastNames: ['Kováč', 'Varga', 'Tóth', 'Nagy', 'Horváth', 'Baláž', 'Molnár', 'Szabó', 'Lukáč', 'Polák', 'Hudák', 'Kollár', 'Krajčír', 'Oravec', 'Bartoš', 'Gajdoš']
  },
  'ギリシャ': {
    firstNames: ['Nikos', 'Giannis', 'Kostas', 'Giorgos', 'Dimitris', 'Vasilis', 'Petros', 'Alexandros', 'Christos', 'Andreas', 'Stavros', 'Thanos', 'Lefteris', 'Sotiris', 'Pavlos', 'Tasos'],
    lastNames: ['Papadopoulos', 'Georgiou', 'Nikolaidis', 'Karagiannis', 'Ioannou', 'Vlahos', 'Anagnostou', 'Alexiou', 'Katsouris', 'Diamantis', 'Markou', 'Petridis', 'Michailidis', 'Stamatiou', 'Antoniou', 'Zografos']
  },
  'オーストリア': {
    firstNames: ['Lukas', 'Stefan', 'Maximilian', 'Tobias', 'Florian', 'Philipp', 'Michael', 'Patrick', 'Julian', 'Sebastian', 'Fabian', 'Christoph', 'Marco', 'David', 'Moritz', 'Jonas'],
    lastNames: ['Gruber', 'Huber', 'Bauer', 'Wagner', 'Müller', 'Pichler', 'Steiner', 'Moser', 'Mayer', 'Hofer', 'Leitner', 'Berger', 'Fuchs', 'Eder', 'Fischer', 'Winkler']
  },
  'スコットランド': {
    firstNames: ['Callum', 'Liam', 'Jack', 'Jamie', 'Lewis', 'Fraser', 'Rory', 'Ewan', 'Aidan', 'Kieran', 'Ross', 'Scott', 'Blair', 'Murray', 'Gavin', 'Craig'],
    lastNames: ['MacLeod', 'Campbell', 'Stewart', 'Robertson', 'Thomson', 'Fraser', 'Murray', 'MacDonald', 'Reid', 'Hamilton', 'Graham', 'Wallace', 'Kerr', 'McAllister', 'Henderson', 'Sinclair']
  },
  'クロアチア': {
    firstNames: ['Luka', 'Marko', 'Ivan', 'Josip', 'Filip', 'Mateo', 'Ante', 'Nikola', 'Bruno', 'Lovro', 'Karlo', 'Dario', 'Marin', 'Domagoj', 'Stjepan', 'Toma'],
    lastNames: ['Horvat', 'Kovačević', 'Babić', 'Marić', 'Jurić', 'Novak', 'Kovačić', 'Vuković', 'Knežević', 'Matić', 'Božić', 'Radić', 'Tomić', 'Petrović', 'Blažević', 'Šimić']
  },
  'ハンガリー': {
    firstNames: ['Dávid', 'Bence', 'Máté', 'Ádám', 'Balázs', 'Dániel', 'Dominik', 'Tamás', 'Péter', 'Gergő', 'Kristóf', 'Zoltán', 'László', 'Márk', 'Botond', 'Attila'],
    lastNames: ['Nagy', 'Kovács', 'Tóth', 'Szabó', 'Horváth', 'Varga', 'Kiss', 'Molnár', 'Németh', 'Farkas', 'Balogh', 'Papp', 'Takács', 'Juhász', 'Lakatos', 'Mészáros']
  },
  'ポーランド': {
    firstNames: ['Jakub', 'Kacper', 'Mateusz', 'Piotr', 'Michał', 'Tomasz', 'Krzysztof', 'Bartosz', 'Szymon', 'Filip', 'Dawid', 'Patryk', 'Kamil', 'Maciej', 'Łukasz', 'Paweł'],
    lastNames: ['Nowak', 'Kowalski', 'Wiśniewski', 'Wójcik', 'Kowalczyk', 'Kamiński', 'Lewandowski', 'Zieliński', 'Szymański', 'Woźniak', 'Dąbrowski', 'Kozłowski', 'Jankowski', 'Mazur', 'Kwiatkowski', 'Krawczyk']
  },
  'デンマーク': {
    firstNames: ['Mikkel', 'Kasper', 'Christian', 'Jonas', 'Mads', 'Rasmus', 'Frederik', 'Emil', 'Oliver', 'Mathias', 'Anders', 'Tobias', 'Andreas', 'Magnus', 'Victor', 'Nicolai'],
    lastNames: ['Jensen', 'Nielsen', 'Hansen', 'Pedersen', 'Andersen', 'Christensen', 'Larsen', 'Sørensen', 'Rasmussen', 'Jørgensen', 'Petersen', 'Madsen', 'Kristensen', 'Olsen', 'Thomsen', 'Poulsen']
  },
  'セルビア': {
    firstNames: ['Stefan', 'Nikola', 'Marko', 'Nemanja', 'Miloš', 'Aleksandar', 'Luka', 'Filip', 'Dušan', 'Uroš', 'Jovan', 'Milan', 'Bogdan', 'Vuk', 'Lazar', 'Mihajlo'],
    lastNames: ['Jovanović', 'Petrović', 'Nikolić', 'Marković', 'Đorđević', 'Stojanović', 'Ilić', 'Stanković', 'Pavlović', 'Milošević', 'Todorović', 'Popović', 'Kovačević', 'Ristić', 'Živković', 'Savić']
  },
  'スイス': {
    firstNames: ['Luca', 'Noah', 'Matteo', 'Lukas', 'Julian', 'Fabian', 'Nico', 'Jan', 'Cédric', 'Simon', 'Marc', 'Kevin', 'Yannick', 'Pascal', 'Marco', 'Loris'],
    lastNames: ['Müller', 'Meier', 'Schmid', 'Keller', 'Weber', 'Huber', 'Schneider', 'Meyer', 'Steiner', 'Fischer', 'Brunner', 'Baumann', 'Frei', 'Moser', 'Widmer', 'Graf']
  },
  'スウェーデン': {
    firstNames: ['Lucas', 'Liam', 'William', 'Oscar', 'Viktor', 'Alexander', 'Emil', 'Anton', 'Filip', 'Gustav', 'Isak', 'Erik', 'Linus', 'Johan', 'Simon', 'Jesper'],
    lastNames: ['Andersson', 'Johansson', 'Karlsson', 'Nilsson', 'Eriksson', 'Larsson', 'Olsson', 'Persson', 'Svensson', 'Gustafsson', 'Pettersson', 'Jonsson', 'Lindqvist', 'Berg', 'Bergström', 'Nyström']
  },
  'ブルガリア': {
    firstNames: ['Georgi', 'Ivan', 'Dimitar', 'Nikolay', 'Aleksandar', 'Martin', 'Petar', 'Viktor', 'Stefan', 'Kristiyan', 'Daniel', 'Boris', 'Atanas', 'Radoslav', 'Todor', 'Stanislav'],
    lastNames: ['Ivanov', 'Georgiev', 'Dimitrov', 'Petrov', 'Nikolov', 'Hristov', 'Stoyanov', 'Todorov', 'Vasilev', 'Iliev', 'Angelov', 'Marinova', 'Yordanov', 'Atanasov', 'Kolev', 'Popov']
  },
  'ルーマニア': {
    firstNames: ['Andrei', 'Alexandru', 'Ștefan', 'Vlad', 'Radu', 'Mihai', 'Cristian', 'Bogdan', 'Florin', 'Marius', 'Gabriel', 'Ionuț', 'Răzvan', 'Cosmin', 'Tudor', 'Darius'],
    lastNames: ['Popescu', 'Ionescu', 'Popa', 'Dumitru', 'Stan', 'Stoica', 'Gheorghe', 'Rusu', 'Munteanu', 'Matei', 'Constantin', 'Moldovan', 'Florea', 'Dobre', 'Toma', 'Bălan']
  },
  'ポルトガル': {
    firstNames: ['Diogo', 'João', 'Tiago', 'Miguel', 'Pedro', 'André', 'Gonçalo', 'Tomás', 'Rafael', 'Fábio', 'Duarte', 'Afonso', 'Henrique', 'Rúben', 'Vasco', 'Nuno'],
    lastNames: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Sousa', 'Fernandes', 'Gomes', 'Lopes', 'Almeida', 'Ribeiro', 'Pinto', 'Carvalho']
  },
  'DEFAULT': {
    firstNames: ['Luka', 'Mateo', 'Stefan', 'Marko', 'Aleksandar', 'David', 'Jan', 'Nikola', 'Filip', 'Martin', 'Daniel', 'Gabriel', 'Viktor', 'Tomas', 'Ivan', 'Marek'],
    lastNames: ['Novak', 'Kovac', 'Petrov', 'Markovic', 'Popov', 'Ilic', 'Horvat', 'Toth', 'Molnar', 'Varga', 'Kral', 'Dvorak', 'Marin', 'Sokol', 'Babic', 'Pavlov']
  }
};

const STANDARD_23_SLOTS: Position[] = [
  'GK', 'GK', 'GK',
  'CB', 'CB', 'CB', 'CB',
  'LB', 'LB', 'RB', 'RB',
  'CDM', 'CDM', 'CM', 'CM', 'CAM',
  'LW', 'RW', 'LM',
  'ST', 'ST', 'CF', 'CAM'
];

const DETERMINISTIC_AGES = [27, 24, 29, 22, 26, 30, 21, 25, 28, 31, 20, 23, 27, 25, 29, 19, 24, 26, 32, 22, 25, 28, 21];

function deterministicHash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const GROUP_B_FALLBACK_FORMATIONS = [
  '4-2-3-1',
  '4-3-3',
  '3-4-2-1',
  '4-4-2',
  '3-5-2',
  '4-1-4-1',
  '4-3-3 Holding',
  '3-4-3'
] as const;

function buildManagerNameForCountry(clubId: string, country: string): string {
  const pool = EUROPEAN_REGIONAL_POOLS[country] || EUROPEAN_REGIONAL_POOLS.DEFAULT;
  const h = deterministicHash(`mgr_${clubId}`);
  const fn = pool.firstNames[h % pool.firstNames.length];
  const ln = pool.lastNames[(h >>> 5) % pool.lastNames.length];
  return `${fn} ${ln}`;
}

export function getGroupBPreferredFormation(clubId: string, fallback: string = '4-2-3-1'): string {
  const profile = GROUP_B_CLUB_PROFILES[clubId];
  if (profile?.formation) return profile.formation;
  const h = deterministicHash(`form_${clubId}`);
  return GROUP_B_FALLBACK_FORMATIONS[h % GROUP_B_FALLBACK_FORMATIONS.length] || fallback;
}

export function generateGroupBClubRoster(
  club: Club,
  existingGlobalTokens: Set<string>,
  preExistingPlayers: Player[] = []
): { players: Player[]; managerName: string; formation: string; attackingStyle: string; defensiveStyle: string } {
  const profile = GROUP_B_CLUB_PROFILES[club.id];
  const baseOverall = club.tournamentRatings?.overall ?? Math.max(63, Math.min(79, club.reputation));
  const atkRating = club.tournamentRatings?.attack ?? baseOverall;
  const midRating = club.tournamentRatings?.midfield ?? baseOverall;
  const defRating = club.tournamentRatings?.defense ?? baseOverall;
  const gkRating = club.tournamentRatings?.gk ?? baseOverall;

  const players: Player[] = [...preExistingPlayers];
  const usedShirtNumbers = new Set<number>();
  const usedClubPositions: Position[] = [];
  for (const pre of preExistingPlayers) {
    if (pre.shirtNumber >= 1 && pre.shirtNumber <= 99) usedShirtNumbers.add(pre.shirtNumber);
    usedClubPositions.push(pre.position);
  }
  const rawTagSource = (club.shortName || '').replace(/[^A-Za-z0-9]/g, '') || club.id.replace(/^euro_/, '').replace(/[^A-Za-z0-9]/g, '');
  const shortTag = rawTagSource.toUpperCase().slice(0, 3) || 'EUR';

  const hasTokenCollision = (name: string) => extractNameMatchTokens(name).some(tok => existingGlobalTokens.has(tok));
  const registerTokens = (name: string) => extractNameMatchTokens(name).forEach(tok => existingGlobalTokens.add(tok));

  const stars = profile?.stars || [];
  stars.forEach((star, idx) => {
    const pId = `p_${club.id}_star_${idx + 1}`;
    const shirt = usedShirtNumbers.has(star.shirt) ? 50 + idx : star.shirt;
    usedShirtNumbers.add(shirt);
    usedClubPositions.push(star.position);

    const pot = Math.max(star.ovr, star.pot ?? (star.age <= 23 ? Math.min(90, star.ovr + 5) : star.ovr + 1));
    const val = Math.round(Math.max(400000, Math.pow(Math.max(1, star.ovr - 55), 2.35) * 28000));
    const wage = Math.round(Math.max(3000, star.ovr >= 78 ? 24000 : star.ovr >= 74 ? 14000 : 7500));

    let uniqueName = star.name;
    if (hasTokenCollision(uniqueName)) {
      uniqueName = `${star.name} (${shortTag})`;
    }
    registerTokens(uniqueName);

    const player = makeRealPlayer(
      pId,
      uniqueName,
      club.id,
      star.position,
      star.age,
      star.nationality,
      star.ovr,
      pot,
      val,
      wage,
      shirt,
      star.foot || '右',
      normalizeCompatiblePlaystyle(star.position, star.style)
    );
    player.isVerified = true;
    player.verificationStatus = 'verified';
    players.push(recalculateDynamicMarketValue(initializePlayerSkills(player)));
  });

  // Determine remaining slots up to 23 players total, ensuring >= 3 GKs
  const remainingSlots: Position[] = [...STANDARD_23_SLOTS];
  for (const filledPos of usedClubPositions) {
    const rmIdx = remainingSlots.indexOf(filledPos);
    if (rmIdx !== -1) {
      remainingSlots.splice(rmIdx, 1);
    } else if (remainingSlots.length > 0) {
      const lineIdx = remainingSlots.findIndex(pos => pos !== 'GK');
      if (lineIdx !== -1) remainingSlots.splice(lineIdx, 1);
    }
  }

  // Guarantee at least 3 GKs total per Group B club
  const currentGkCount = players.filter(p => p.position === 'GK').length;
  const remainingGkInSlots = remainingSlots.filter(pos => pos === 'GK').length;
  for (let g = currentGkCount + remainingGkInSlots; g < 3; g++) {
    remainingSlots.unshift('GK');
  }

  const targetCount = Math.max(22, Math.min(25, players.length + remainingSlots.length));
  const pool = EUROPEAN_REGIONAL_POOLS[club.country] || EUROPEAN_REGIONAL_POOLS.DEFAULT;
  let slotCursor = 0;

  while (players.length < targetCount) {
    const pos = remainingSlots[slotCursor] || (['CB', 'CM', 'ST', 'LB', 'RB'][slotCursor % 5] as Position);
    slotCursor++;

    const seed = deterministicHash(`${club.id}_${slotCursor}_${pos}`);
    const isStarterTier = players.length < 11;
    const isBenchTier = players.length < 18;
    const lineBase =
      pos === 'GK'
        ? gkRating
        : ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)
          ? defRating
          : ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(pos)
            ? midRating
            : atkRating;

    const delta = isStarterTier ? (seed % 3) - 1 : isBenchTier ? -2 - (seed % 3) : -4 - (seed % 4);
    const age = DETERMINISTIC_AGES[(seed + slotCursor) % DETERMINISTIC_AGES.length];
    const ovr = Math.max(58, Math.min(82, lineBase + delta));
    const pot = age <= 21 ? Math.min(88, ovr + 6 + (seed % 4)) : age <= 24 ? Math.min(85, ovr + 3) : ovr + 1;

    let candidateName = '';
    for (let attempt = 0; attempt < 60; attempt++) {
      const fn = pool.firstNames[(seed + attempt * 3) % pool.firstNames.length];
      const ln = pool.lastNames[((seed >>> 4) + attempt * 7) % pool.lastNames.length];
      const full = `${fn} ${ln}`;
      if (!hasTokenCollision(full)) {
        candidateName = full;
        break;
      }
    }
    if (!candidateName) {
      const fn = pool.firstNames[seed % pool.firstNames.length];
      const ln = pool.lastNames[(seed >>> 3) % pool.lastNames.length];
      const midInitials = 'ABCDEFGHJKLMNPRSTVWXYZ';
      for (let mIdx = 0; mIdx < midInitials.length; mIdx++) {
        const tryName = `${fn} ${midInitials[(seed + mIdx) % midInitials.length]}. ${ln}`;
        if (!hasTokenCollision(tryName)) {
          candidateName = tryName;
          break;
        }
      }
      if (!candidateName) {
        candidateName = `${fn} ${ln}-${shortTag}${slotCursor}`;
        for (let suffixNum = 2; suffixNum <= 50 && hasTokenCollision(candidateName); suffixNum++) {
          candidateName = `${fn} ${ln}-${shortTag}${slotCursor}${suffixNum}`;
        }
      }
    }
    registerTokens(candidateName);

    let shirt = pos === 'GK' ? 1 : 2 + ((seed + slotCursor) % 35);
    while (usedShirtNumbers.has(shirt)) {
      shirt = ((shirt % 97) + 1);
    }
    usedShirtNumbers.add(shirt);

    const pId = `p_${club.id}_squad_${players.length + 1}`;
    const val = Math.round(Math.max(250000, Math.pow(Math.max(1, ovr - 55), 2.25) * 24000));
    const wage = Math.round(Math.max(1800, ovr >= 75 ? 11000 : ovr >= 70 ? 6000 : 3000));
    const foot: '右' | '左' | '両足' =
      pos === 'LB' || pos === 'LWB' ? '左' : seed % 7 === 0 ? '左' : seed % 13 === 0 ? '両足' : '右';

    const player = makeRealPlayer(
      pId,
      candidateName,
      club.id,
      pos,
      age,
      club.country,
      ovr,
      pot,
      val,
      wage,
      shirt,
      foot,
      normalizeCompatiblePlaystyle(pos)
    );
    if (pos === 'GK') {
      player.gk = ovr;
      player.defending = Math.max(28, Math.floor(ovr * 0.45));
    }
    player.isVerified = true;
    player.verificationStatus = 'verified';
    players.push(recalculateDynamicMarketValue(initializePlayerSkills(player)));
  }

  return {
    players,
    managerName: profile?.managerName || buildManagerNameForCountry(club.id, club.country),
    formation: getGroupBPreferredFormation(club.id, club.currentFormation || '4-2-3-1'),
    attackingStyle: profile?.attackingStyle || 'ポゼッション・パス',
    defensiveStyle: profile?.defensiveStyle || 'ミドルプレス'
  };
}

export function injectGroupBRostersIntoRegistry(
  clubs: Record<string, Club>,
  players: Record<string, Player>,
  options?: { onlyIfMissing?: boolean }
): { clubs: Record<string, Club>; players: Record<string, Player> } {
  const nextClubs = { ...clubs };
  const nextPlayers = { ...players };

  // Strip any lingering ephemeral synth placeholders
  for (const pId of Object.keys(nextPlayers)) {
    if (pId.startsWith('euro_synth_')) {
      delete nextPlayers[pId];
    }
  }

  const existingTokens = new Set<string>();
  Object.values(nextPlayers).forEach(p => {
    if (p?.name) {
      extractNameMatchTokens(p.name).forEach(tok => existingTokens.add(tok));
    }
  });

  for (const seedClub of GROUP_B_TOURNAMENT_CLUBS) {
    const club = nextClubs[seedClub.id] ? { ...nextClubs[seedClub.id] } : { ...seedClub };
    const preExistingForClub = Object.values(nextPlayers).filter(
      p => p && p.clubId === club.id && !p.id.startsWith('euro_synth_')
    );
    const cleanExistingIds = Array.from(
      new Set([
        ...(club.playerIds || []).filter(id => !id.startsWith('euro_synth_') && nextPlayers[id]?.clubId === club.id),
        ...preExistingForClub.map(p => p.id)
      ])
    );

    const profile = GROUP_B_CLUB_PROFILES[club.id];
    const resolvedFormation = getGroupBPreferredFormation(club.id, club.currentFormation || '4-2-3-1');
    const resolvedManager = profile?.managerName || club.managerName || buildManagerNameForCountry(club.id, club.country);

    if (options?.onlyIfMissing && cleanExistingIds.length >= 20) {
      club.playerIds = cleanExistingIds;
      club.currentFormation = (club.tactics?.formation || resolvedFormation) as Club['currentFormation'];
      club.managerName = resolvedManager;
      nextClubs[club.id] = club;
      continue;
    }

    const generated = generateGroupBClubRoster(club, existingTokens, preExistingForClub);
    const assignedIds: string[] = [];

    const gks = generated.players.filter(p => p.position === 'GK').sort((a, b) => b.ovr - a.ovr);
    const outfield = generated.players.filter(p => p.position !== 'GK').sort((a, b) => b.ovr - a.ovr);
    if (gks[0]) gks[0].squadStatus = 'STARTING';
    if (gks[1]) gks[1].squadStatus = 'BENCH';
    gks.slice(2).forEach(gk => { gk.squadStatus = 'OUT_OF_SQUAD'; });

    outfield.forEach((p, i) => {
      p.squadStatus = i < 10 ? 'STARTING' : i < 18 ? 'BENCH' : 'OUT_OF_SQUAD';
    });

    for (const p of generated.players) {
      nextPlayers[p.id] = p;
      assignedIds.push(p.id);
    }

    club.playerIds = assignedIds;
    club.currentFormation = generated.formation as Club['currentFormation'];
    club.managerName = generated.managerName;
    nextClubs[club.id] = club;
  }

  return { clubs: nextClubs, players: nextPlayers };
}
