import { Club, TeamTactics } from '../types/game';

export type TacticalInstructions = TeamTactics['instructions'];

/**
 * Curated 2026/27 tactical philosophies per major club, UEFA Group B club, and National Team.
 * Remaining clubs across all 17 leagues, 51 Group B clubs, and 116 National Teams receive
 * a deterministic, formation-aware tactical identity via getClubTacticalProfile().
 */
export const CLUB_TACTICAL_PROFILES_2026: Record<string, TacticalInstructions> = {
  // === Premier League ===
  arsenal: {
    attackingStyle: 'ポジショナルプレー・ハーフスペース攻略',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '相手CB・GK限定猛プレス',
    defensiveLine: 'ハイライン',
    tempo: '緩急コントロール・ゲーム支配',
    counterUrgency: '一度落ち着いて組み立て'
  },
  liverpool: {
    attackingStyle: 'ダイレクト・カウンター',
    defensiveStyle: 'ゲーゲンプレス',
    pressIntensity: '非常に激しい',
    defensiveLine: 'ハイライン',
    tempo: '高速テンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  man_city: {
    attackingStyle: 'ティキタカ・超近距離パス回し',
    defensiveStyle: 'ハイプレス',
    pressIntensity: '標準的',
    defensiveLine: 'ハイライン',
    tempo: '緩急コントロール・ゲーム支配',
    counterUrgency: '一度落ち着いて組み立て'
  },
  chelsea: {
    attackingStyle: 'ポジショナルプレー・ハーフスペース攻略',
    defensiveStyle: 'ハイプレス',
    pressIntensity: '非常に激しい',
    defensiveLine: 'ハイライン',
    tempo: '高速テンポ',
    counterUrgency: 'サイド高速展開カウンター'
  },
  man_united: {
    attackingStyle: 'サイド攻撃・クロス',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '標準的',
    defensiveLine: '標準',
    tempo: '高速テンポ',
    counterUrgency: 'サイド高速展開カウンター'
  },
  tottenham: {
    attackingStyle: '中央突破',
    defensiveStyle: 'ゲーゲンプレス',
    pressIntensity: '非常に激しい',
    defensiveLine: '超ハイライン・オフサイドトラップ特化',
    tempo: '電光石火・超ハイテンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  aston_villa: {
    attackingStyle: 'ダイレクト・カウンター',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '標準的',
    defensiveLine: '超ハイライン・オフサイドトラップ特化',
    tempo: '高速テンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  newcastle: {
    attackingStyle: 'サイド攻撃・クロス',
    defensiveStyle: 'ハイプレス',
    pressIntensity: '非常に激しい',
    defensiveLine: '標準',
    tempo: '高速テンポ',
    counterUrgency: 'サイド高速展開カウンター'
  },
  brighton: {
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'サイド誘導トラップ',
    pressIntensity: '相手CB・GK限定猛プレス',
    defensiveLine: 'ハイライン',
    tempo: 'じっくりビルドアップ',
    counterUrgency: '一度落ち着いて組み立て'
  },

  // === LaLiga ===
  barcelona: {
    attackingStyle: 'ポジショナルプレー・ハーフスペース攻略',
    defensiveStyle: 'ハイプレス',
    pressIntensity: '相手CB・GK限定猛プレス',
    defensiveLine: '超ハイライン・オフサイドトラップ特化',
    tempo: '電光石火・超ハイテンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  real_madrid: {
    attackingStyle: '中央突破',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '標準的',
    defensiveLine: '可変ディフェンスライン',
    tempo: '高速テンポ',
    counterUrgency: 'サイド高速展開カウンター'
  },
  atletico_madrid: {
    attackingStyle: 'ダイレクト・カウンター',
    defensiveStyle: 'ローブロック・堅守',
    pressIntensity: 'セカンドボール回収特化',
    defensiveLine: 'ディープライン',
    tempo: '標準',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  athletic_club: {
    attackingStyle: 'サイド攻撃・クロス',
    defensiveStyle: 'ハイプレス',
    pressIntensity: '非常に激しい',
    defensiveLine: 'ハイライン',
    tempo: '高速テンポ',
    counterUrgency: 'サイド高速展開カウンター'
  },
  real_sociedad: {
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'ハイプレス',
    pressIntensity: '相手CB・GK限定猛プレス',
    defensiveLine: 'ハイライン',
    tempo: '緩急コントロール・ゲーム支配',
    counterUrgency: '一度落ち着いて組み立て'
  },
  villarreal: {
    attackingStyle: 'ポジショナルプレー・ハーフスペース攻略',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '標準的',
    defensiveLine: '標準',
    tempo: 'じっくりビルドアップ',
    counterUrgency: 'ファウルストップ警戒・ボールキープ'
  },

  // === Bundesliga ===
  bayern: {
    attackingStyle: 'ポジショナルプレー・ハーフスペース攻略',
    defensiveStyle: 'オールコート・マンツーマン',
    pressIntensity: '非常に激しい',
    defensiveLine: '超ハイライン・オフサイドトラップ特化',
    tempo: '電光石火・超ハイテンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  leverkusen: {
    attackingStyle: '偽9番・流動的ゼロトップ',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '標準的',
    defensiveLine: '可変ディフェンスライン',
    tempo: '高速テンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  dortmund: {
    attackingStyle: 'サイド攻撃・クロス',
    defensiveStyle: 'ゲーゲンプレス',
    pressIntensity: '非常に激しい',
    defensiveLine: 'ハイライン',
    tempo: '高速テンポ',
    counterUrgency: 'サイド高速展開カウンター'
  },
  rb_leipzig: {
    attackingStyle: '中央突破',
    defensiveStyle: 'ゲーゲンプレス',
    pressIntensity: '非常に激しい',
    defensiveLine: 'ハイライン',
    tempo: '電光石火・超ハイテンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  frankfurt: {
    attackingStyle: 'ダイレクト・カウンター',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: 'セカンドボール回収特化',
    defensiveLine: '標準',
    tempo: '高速テンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },

  // === Serie A ===
  inter: {
    attackingStyle: '中央突破',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '標準的',
    defensiveLine: '可変ディフェンスライン',
    tempo: '緩急コントロール・ゲーム支配',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  milan: {
    attackingStyle: 'サイド攻撃・クロス',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '標準的',
    defensiveLine: '標準',
    tempo: '高速テンポ',
    counterUrgency: 'サイド高速展開カウンター'
  },
  juventus: {
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'カテナチオ・中央完全封鎖',
    pressIntensity: '自陣引き気味',
    defensiveLine: '標準',
    tempo: 'じっくりビルドアップ',
    counterUrgency: '一度落ち着いて組み立て'
  },
  napoli: {
    attackingStyle: 'サイド攻撃・クロス',
    defensiveStyle: 'ローブロック・堅守',
    pressIntensity: 'セカンドボール回収特化',
    defensiveLine: 'ディープライン',
    tempo: '高速テンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  atalanta: {
    attackingStyle: 'ポジショナルプレー・ハーフスペース攻略',
    defensiveStyle: 'オールコート・マンツーマン',
    pressIntensity: '非常に激しい',
    defensiveLine: 'ハイライン',
    tempo: '電光石火・超ハイテンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  roma: {
    attackingStyle: '中央突破',
    defensiveStyle: 'カテナチオ・中央完全封鎖',
    pressIntensity: 'セカンドボール回収特化',
    defensiveLine: 'ディープライン',
    tempo: '標準',
    counterUrgency: 'ボール奪取時即カウンター'
  },

  // === Ligue 1 ===
  psg: {
    attackingStyle: 'ティキタカ・超近距離パス回し',
    defensiveStyle: 'ゲーゲンプレス',
    pressIntensity: '相手CB・GK限定猛プレス',
    defensiveLine: 'ハイライン',
    tempo: '電光石火・超ハイテンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  marseille: {
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'オールコート・マンツーマン',
    pressIntensity: '非常に激しい',
    defensiveLine: 'ハイライン',
    tempo: '高速テンポ',
    counterUrgency: '一度落ち着いて組み立て'
  },

  // === J1 League ===
  'vissel-kobe': {
    attackingStyle: 'ロングボール・ターゲットマン',
    defensiveStyle: 'ゲーゲンプレス',
    pressIntensity: 'セカンドボール回収特化',
    defensiveLine: 'ハイライン',
    tempo: '高速テンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  'sanfrecce-hiroshima': {
    attackingStyle: 'サイド攻撃・クロス',
    defensiveStyle: 'オールコート・マンツーマン',
    pressIntensity: '非常に激しい',
    defensiveLine: 'ハイライン',
    tempo: '高速テンポ',
    counterUrgency: 'サイド高速展開カウンター'
  },
  'kashima-antlers': {
    attackingStyle: '中央突破',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: 'セカンドボール回収特化',
    defensiveLine: '標準',
    tempo: '標準',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  'urawa-reds': {
    attackingStyle: 'ポジショナルプレー・ハーフスペース攻略',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '標準的',
    defensiveLine: '標準',
    tempo: '緩急コントロール・ゲーム支配',
    counterUrgency: '一度落ち着いて組み立て'
  },
  'kawasaki-frontale': {
    attackingStyle: 'ティキタカ・超近距離パス回し',
    defensiveStyle: 'ハイプレス',
    pressIntensity: '相手CB・GK限定猛プレス',
    defensiveLine: 'ハイライン',
    tempo: '緩急コントロール・ゲーム支配',
    counterUrgency: '一度落ち着いて組み立て'
  },
  'yokohama-f-marinos': {
    attackingStyle: 'サイド攻撃・クロス',
    defensiveStyle: 'ハイプレス',
    pressIntensity: '非常に激しい',
    defensiveLine: '超ハイライン・オフサイドトラップ特化',
    tempo: '電光石火・超ハイテンポ',
    counterUrgency: 'サイド高速展開カウンター'
  },
  'fc-machida-zelvia': {
    attackingStyle: 'ロングボール・ターゲットマン',
    defensiveStyle: 'サイド誘導トラップ',
    pressIntensity: 'セカンドボール回収特化',
    defensiveLine: '標準',
    tempo: '標準',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  'avispa-fukuoka': {
    attackingStyle: 'ダイレクト・カウンター',
    defensiveStyle: 'ローブロック・堅守',
    pressIntensity: 'セカンドボール回収特化',
    defensiveLine: 'ディープライン',
    tempo: '標準',
    counterUrgency: 'サイド高速展開カウンター'
  },

  // === National Teams (Major Curated) ===
  nt_JPN: {
    attackingStyle: 'ポジショナルプレー・ハーフスペース攻略',
    defensiveStyle: 'サイド誘導トラップ',
    pressIntensity: '相手CB・GK限定猛プレス',
    defensiveLine: '可変ディフェンスライン',
    tempo: '高速テンポ',
    counterUrgency: 'サイド高速展開カウンター'
  },
  nt_ESP: {
    attackingStyle: 'ティキタカ・超近距離パス回し',
    defensiveStyle: 'ハイプレス',
    pressIntensity: '相手CB・GK限定猛プレス',
    defensiveLine: 'ハイライン',
    tempo: '緩急コントロール・ゲーム支配',
    counterUrgency: '一度落ち着いて組み立て'
  },
  nt_FRA: {
    attackingStyle: 'ダイレクト・カウンター',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '標準的',
    defensiveLine: '標準',
    tempo: '高速テンポ',
    counterUrgency: 'サイド高速展開カウンター'
  },
  nt_ARG: {
    attackingStyle: '中央突破',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '非常に激しい',
    defensiveLine: '標準',
    tempo: '緩急コントロール・ゲーム支配',
    counterUrgency: 'ファウルストップ警戒・ボールキープ'
  },
  nt_BRA: {
    attackingStyle: 'ポジショナルプレー・ハーフスペース攻略',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '標準的',
    defensiveLine: '可変ディフェンスライン',
    tempo: '高速テンポ',
    counterUrgency: 'サイド高速展開カウンター'
  },
  nt_ENG: {
    attackingStyle: 'ポジショナルプレー・ハーフスペース攻略',
    defensiveStyle: 'ハイプレス',
    pressIntensity: '非常に激しい',
    defensiveLine: 'ハイライン',
    tempo: '高速テンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  nt_GER: {
    attackingStyle: '中央突破',
    defensiveStyle: 'ゲーゲンプレス',
    pressIntensity: '非常に激しい',
    defensiveLine: 'ハイライン',
    tempo: '電光石火・超ハイテンポ',
    counterUrgency: 'ボール奪取時即カウンター'
  },
  nt_ITA: {
    attackingStyle: '偽9番・流動的ゼロトップ',
    defensiveStyle: 'カテナチオ・中央完全封鎖',
    pressIntensity: 'セカンドボール回収特化',
    defensiveLine: 'ディープライン',
    tempo: '緩急コントロール・ゲーム支配',
    counterUrgency: '一度落ち着いて組み立て'
  },
  nt_POR: {
    attackingStyle: 'ポゼッション・パス',
    defensiveStyle: 'ハイプレス',
    pressIntensity: '標準的',
    defensiveLine: 'ハイライン',
    tempo: '緩急コントロール・ゲーム支配',
    counterUrgency: '一度落ち着いて組み立て'
  },
  nt_NED: {
    attackingStyle: '偽9番・流動的ゼロトップ',
    defensiveStyle: 'ミドルブロック',
    pressIntensity: '標準的',
    defensiveLine: '標準',
    tempo: 'じっくりビルドアップ',
    counterUrgency: '一度落ち着いて組み立て'
  }
};

/**
 * Curated 2026/27 first-choice starter priority names (normalized matching).
 * Only confers a realistic coach-preference boost (+3.5 down to +1.0) so injuries,
 * suspensions, and genuine positional fit still govern final match selection.
 */
export const CLUB_PREFERRED_STARTERS_2026: Record<string, string[]> = {
  man_united: [
    'Senne Lammens',
    'Diogo Dalot',
    'Matthijs de Ligt',
    'Lisandro Martínez',
    'Patrick Dorgu',
    'Carlos Baleba',
    'Kobbie Mainoo',
    'Bruno Fernandes',
    'Bryan Mbeumo',
    'Marcus Rashford',
    'Benjamin Šeško'
  ],
  barcelona: [
    'Joan García',
    'João Cancelo',
    'Pau Cubarsí',
    'Eric García',
    'Alejandro Balde',
    'Rodri',
    'Pedri',
    'Dani Olmo',
    'Lamine Yamal',
    'Raphinha',
    'Gabriel Jesus'
  ],
  arsenal: [
    'David Raya',
    'Jurriën Timber',
    'William Saliba',
    'Gabriel Magalhães',
    'Riccardo Calafiori',
    'Martín Zubimendi',
    'Declan Rice',
    'Martin Ødegaard',
    'Bukayo Saka',
    'Eberechi Eze',
    'Viktor Gyökeres'
  ],
  liverpool: [
    'Giorgi Mamardashvili',
    'Jeremie Frimpong',
    'Ibrahima Konaté',
    'Virgil van Dijk',
    'Milos Kerkez',
    'Ryan Gravenberch',
    'Alexis Mac Allister',
    'Florian Wirtz',
    'Bradley Barcola',
    'Cody Gakpo',
    'Alexander Isak'
  ],
  man_city: [
    'Gianluigi Donnarumma',
    'Rico Lewis',
    'Rúben Dias',
    'Marc Guéhi',
    'Joško Gvardiol',
    'Elliot Anderson',
    'Enzo Fernández',
    'Rayan Cherki',
    'Phil Foden',
    'Iliman Ndiaye',
    'Erling Haaland'
  ],
  chelsea: [
    'Emiliano Martínez',
    'Reece James',
    'Levi Colwill',
    'Maxence Lacroix',
    'Malo Gusto',
    'Moisés Caicedo',
    'Morgan Rogers',
    'Cole Palmer',
    'Estêvão Willian',
    'Pedro Neto',
    'João Pedro'
  ],
  real_madrid: [
    'Thibaut Courtois',
    'Trent Alexander-Arnold',
    'Éder Militão',
    'Dean Huijsen',
    'Álvaro Carreras',
    'Aurélien Tchouaméni',
    'Federico Valverde',
    'Jude Bellingham',
    'Rodrygo',
    'Vinícius Júnior',
    'Kylian Mbappé'
  ],
  atletico_madrid: [
    'Jan Oblak',
    'Marcos Llorente',
    'Cristian Romero',
    'Robin Le Normand',
    'Alejandro Grimaldo',
    'Morten Hjulmand',
    'Pablo Barrios',
    'Álex Baena',
    'Ademola Lookman',
    'Julián Álvarez',
    'Jonathan David'
  ],
  bayern: [
    'Manuel Neuer',
    'Joshua Kimmich',
    'Jonathan Tah',
    'Dayot Upamecano',
    'Alphonso Davies',
    'Aleksandar Pavlović',
    'Ismael Saibari',
    'Jamal Musiala',
    'Michael Olise',
    'Luis Díaz',
    'Harry Kane'
  ],
  inter: [
    'Ivan Provedel',
    'Djed Spence',
    'Alessandro Bastoni',
    'John Stones',
    'Federico Dimarco',
    'Hakan Çalhanolu',
    'Nicolò Barella',
    'Curtis Jones',
    'Lautaro Martínez',
    'Marcus Thuram'
  ],
  psg: [
    'Lucas Chevalier',
    'Achraf Hakimi',
    'Marquinhos',
    'Willian Pacho',
    'Nuno Mendes',
    'Vitinha',
    'João Neves',
    'Warren Zaïre-Emery',
    'Ousmane Dembélé',
    'Khvicha Kvaratskhelia',
    'Ferran Torres'
  ],
  'vissel-kobe': [
    '前川 黛也',
    '酒井 高徳',
    '山川 哲史',
    'マテウス・トゥーレル',
    '永戸 勝也',
    '扇原 貴宏',
    '井手口 陽介',
    '大迫 勇也',
    '武藤 嘉紀',
    'エリキ'
  ],
  'sanfrecce-hiroshima': [
    '大迫 敬介',
    '荒木 隼人',
    '佐々木 翔',
    'キム・ジュソン',
    '中野 就斗',
    '東 俊希',
    '川辺 駿',
    '塩谷 司',
    'トルガイ',
    '加藤 陸次樹',
    'セバスティアン・ハラー'
  ],
  nt_JPN: [
    '鈴木 彩艶',
    '板倉 滉',
    '冨安 健洋',
    '町田 浩樹',
    '伊東 純也',
    '三笘 薫',
    '遠藤 航',
    '守田 英正',
    '久保 建英',
    '南野 拓実',
    '上田 綺世'
  ]
};

function hashClubSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const ALL_ATTACK_STYLES: TacticalInstructions['attackingStyle'][] = [
  'ポゼッション・パス',
  'ダイレクト・カウンター',
  'サイド攻撃・クロス',
  '中央突破',
  '偽9番・流動的ゼロトップ',
  'ポジショナルプレー・ハーフスペース攻略',
  'ティキタカ・超近距離パス回し',
  'ロングボール・ターゲットマン'
];

const ALL_DEFENSE_STYLES: TacticalInstructions['defensiveStyle'][] = [
  'ハイプレス',
  'ミドルブロック',
  'ローブロック・堅守',
  'ゲーゲンプレス',
  'オールコート・マンツーマン',
  'カテナチオ・中央完全封鎖',
  'サイド誘導トラップ'
];

const ALL_PRESS_INTENSITIES: TacticalInstructions['pressIntensity'][] = [
  '非常に激しい',
  '標準的',
  '自陣引き気味',
  '相手CB・GK限定猛プレス',
  'セカンドボール回収特化'
];

const ALL_DEF_LINES: TacticalInstructions['defensiveLine'][] = [
  'ハイライン',
  '標準',
  'ディープライン',
  '超ハイライン・オフサイドトラップ特化',
  '可変ディフェンスライン'
];

const ALL_TEMPOS: TacticalInstructions['tempo'][] = [
  '高速テンポ',
  '標準',
  'じっくりビルドアップ',
  '電光石火・超ハイテンポ',
  '緩急コントロール・ゲーム支配'
];

const ALL_COUNTERS: TacticalInstructions['counterUrgency'][] = [
  'ボール奪取時即カウンター',
  '一度落ち着いて組み立て',
  'サイド高速展開カウンター',
  'ファウルストップ警戒・ボールキープ'
];

export function getClubTacticalProfile(club: Club): TacticalInstructions {
  const curated = CLUB_TACTICAL_PROFILES_2026[club.id];
  if (curated) {
    return { ...curated };
  }

  const seed = hashClubSeed(`${club.id}_${club.currentFormation}_${club.country}_${club.tier}`);
  const formation = club.currentFormation || '4-3-3';
  const isFiveBack = formation.startsWith('5-');
  const isThreeBack = formation.startsWith('3-');
  const isEliteOrUpper = club.tier === 'Elite' || club.tier === 'Upper';
  const isLower = club.tier === 'Lower';

  // Formation- and region-informed tactical distribution
  let attackingStyle = ALL_ATTACK_STYLES[seed % ALL_ATTACK_STYLES.length];
  if (isFiveBack || isLower) {
    const defBiasPool: TacticalInstructions['attackingStyle'][] = [
      'ダイレクト・カウンター',
      'サイド攻撃・クロス',
      'ロングボール・ターゲットマン',
      '中央突破'
    ];
    attackingStyle = defBiasPool[seed % defBiasPool.length];
  } else if (isThreeBack) {
    const threeBackPool: TacticalInstructions['attackingStyle'][] = [
      'サイド攻撃・クロス',
      'ポジショナルプレー・ハーフスペース攻略',
      'ダイレクト・カウンター',
      '偽9番・流動的ゼロトップ'
    ];
    attackingStyle = threeBackPool[seed % threeBackPool.length];
  } else if (isEliteOrUpper && club.country === 'スペイン') {
    const spainPool: TacticalInstructions['attackingStyle'][] = [
      'ポゼッション・パス',
      'ポジショナルプレー・ハーフスペース攻略',
      'ティキタカ・超近距離パス回し',
      '中央突破'
    ];
    attackingStyle = spainPool[seed % spainPool.length];
  }

  let defensiveStyle = ALL_DEFENSE_STYLES[(seed >>> 3) % ALL_DEFENSE_STYLES.length];
  if (isFiveBack || isLower) {
    const compactDef: TacticalInstructions['defensiveStyle'][] = [
      'ローブロック・堅守',
      'ミドルブロック',
      'カテナチオ・中央完全封鎖',
      'サイド誘導トラップ'
    ];
    defensiveStyle = compactDef[(seed >>> 3) % compactDef.length];
  } else if (club.country === 'ドイツ') {
    const gerDef: TacticalInstructions['defensiveStyle'][] = [
      'ゲーゲンプレス',
      'ハイプレス',
      'ミドルブロック',
      'オールコート・マンツーマン'
    ];
    defensiveStyle = gerDef[(seed >>> 3) % gerDef.length];
  } else if (club.country === 'イタリア') {
    const itaDef: TacticalInstructions['defensiveStyle'][] = [
      'カテナチオ・中央完全封鎖',
      'ミドルブロック',
      'オールコート・マンツーマン',
      'ローブロック・堅守'
    ];
    defensiveStyle = itaDef[(seed >>> 3) % itaDef.length];
  }

  const pressIntensity =
    defensiveStyle === 'ゲーゲンプレス' || defensiveStyle === 'オールコート・マンツーマン'
      ? (seed % 2 === 0 ? '非常に激しい' : '相手CB・GK限定猛プレス')
      : defensiveStyle === 'ローブロック・堅守' || defensiveStyle === 'カテナチオ・中央完全封鎖'
        ? (seed % 2 === 0 ? '自陣引き気味' : 'セカンドボール回収特化')
        : ALL_PRESS_INTENSITIES[(seed >>> 6) % ALL_PRESS_INTENSITIES.length];

  const defensiveLine =
    defensiveStyle === 'ローブロック・堅守'
      ? (seed % 2 === 0 ? 'ディープライン' : '標準')
      : defensiveStyle === 'ハイプレス' || defensiveStyle === 'ゲーゲンプレス'
        ? (seed % 3 === 0 ? '超ハイライン・オフサイドトラップ特化' : 'ハイライン')
        : ALL_DEF_LINES[(seed >>> 9) % ALL_DEF_LINES.length];

  const tempo =
    attackingStyle === 'ポゼッション・パス' || attackingStyle === 'ティキタカ・超近距離パス回し'
      ? (seed % 2 === 0 ? '緩急コントロール・ゲーム支配' : 'じっくりビルドアップ')
      : attackingStyle === 'ダイレクト・カウンター'
        ? (seed % 2 === 0 ? '高速テンポ' : '電光石火・超ハイテンポ')
        : ALL_TEMPOS[(seed >>> 12) % ALL_TEMPOS.length];

  const counterUrgency =
    attackingStyle === 'ダイレクト・カウンター' || attackingStyle === 'ロングボール・ターゲットマン'
      ? (seed % 2 === 0 ? 'ボール奪取時即カウンター' : 'サイド高速展開カウンター')
      : attackingStyle === 'ティキタカ・超近距離パス回し' || attackingStyle === 'ポゼッション・パス'
        ? (seed % 2 === 0 ? '一度落ち着いて組み立て' : 'ファウルストップ警戒・ボールキープ')
        : ALL_COUNTERS[(seed >>> 15) % ALL_COUNTERS.length];

  return {
    attackingStyle,
    defensiveStyle,
    pressIntensity,
    defensiveLine,
    tempo,
    counterUrgency
  };
}
