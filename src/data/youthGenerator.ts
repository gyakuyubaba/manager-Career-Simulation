import { YouthProspect, Position, PlayStyle, PlayerPersonality, Club } from '../types/game';

export function computeExactAgeFromDates(birthDate: string, referenceDate: string): number {
  const bParts = birthDate.split('-').map(Number);
  const rParts = referenceDate.split('-').map(Number);
  if (bParts.length < 3 || rParts.length < 3 || bParts.some(isNaN) || rParts.some(isNaN)) {
    return 17;
  }
  let age = rParts[0] - bParts[0];
  const mDiff = rParts[1] - bParts[1];
  if (mDiff < 0 || (mDiff === 0 && rParts[2] < bParts[2])) {
    age--;
  }
  return Math.max(14, age);
}

export function computeBirthDateForAge(
  age: number,
  referenceDate: string = '2026-07-01',
  preferredMonth?: number,
  preferredDay?: number
): string {
  const parts = (referenceDate || '2026-07-01').split('-').map(Number);
  const refYear = Number.isFinite(parts[0]) && parts[0] > 1900 ? parts[0] : 2026;
  const refMonth = Number.isFinite(parts[1]) && parts[1] >= 1 && parts[1] <= 12 ? parts[1] : 7;
  const refDay = Number.isFinite(parts[2]) && parts[2] >= 1 && parts[2] <= 31 ? parts[2] : 1;

  const birthMonth = preferredMonth && preferredMonth >= 1 && preferredMonth <= 12
    ? preferredMonth
    : 1 + Math.floor(Math.random() * 12);
  const birthDay = preferredDay && preferredDay >= 1 && preferredDay <= 28
    ? preferredDay
    : 1 + Math.floor(Math.random() * 28);

  const hasHadBirthdayThisYear =
    birthMonth < refMonth || (birthMonth === refMonth && birthDay <= refDay);
  const birthYear = hasHadBirthdayThisYear ? refYear - age : refYear - age - 1;
  return `${birthYear}-${String(birthMonth).padStart(2, '0')}-${String(birthDay).padStart(2, '0')}`;
}

export function assignAvailableShirtNumber(
  usedNumbers: Set<number>,
  isGK: boolean,
  fallbackSeed: number = 0
): number {
  const preferredPool = isGK
    ? [12, 13, 22, 23, 31, 32, 33, 40, 41, 49, 50, ...Array.from({ length: 69 }, (_, i) => i + 31)]
    : [
        ...Array.from({ length: 70 }, (_, i) => i + 30),
        ...Array.from({ length: 18 }, (_, i) => i + 12),
        ...Array.from({ length: 11 }, (_, i) => i + 1)
      ];

  for (const candidate of preferredPool) {
    if (candidate >= 1 && candidate <= 99 && !usedNumbers.has(candidate)) {
      return candidate;
    }
  }
  for (let n = 1; n <= 99; n++) {
    if (!usedNumbers.has(n)) return n;
  }
  let extra = 100 + Math.max(0, fallbackSeed);
  while (usedNumbers.has(extra)) {
    extra++;
  }
  return extra;
}

export function computeYouthPromotionEconomics(
  ovr: number,
  potential: number,
  club?: Pick<Club, 'tier' | 'league' | 'reputation'>
): { wage: number; marketValue: number } {
  const league = club?.league || '';
  const tier = club?.tier || 'Mid';
  const rep = club?.reputation ?? 60;
  const isJapan = league.startsWith('j') || league.includes('j1') || league.includes('j2') || league.includes('j3');
  const isSecondDiv = ['championship', 'segunda-division', '2-bundesliga', 'serie-b', 'ligue-2', 'j2-league', 'j3-league'].includes(league);

  let tierFactor = 1.0;
  if (tier === 'Elite') tierFactor = 2.1;
  else if (tier === 'Upper') tierFactor = 1.45;
  else if (tier === 'Mid') tierFactor = 1.0;
  else tierFactor = 0.72;

  if (isJapan) tierFactor *= 0.42;
  else if (isSecondDiv) tierFactor *= 0.68;

  const repBonus = 0.85 + Math.max(0, Math.min(100, rep)) / 250;
  const ovrFactor = Math.max(0.6, Math.pow(Math.max(1, ovr - 50) / 18, 1.55));
  const potBonus = 1 + Math.max(0, potential - 72) * 0.025;

  const rawWage = 1800 * ovrFactor * tierFactor * repBonus * (1 + Math.max(0, potential - 78) * 0.02);
  const roundedWage = Math.max(600, Math.min(35000, Math.round(rawWage / 100) * 100));

  const rawValue = 450000 * Math.pow(Math.max(1, ovr - 52) / 15, 1.85) * potBonus * Math.max(0.5, tierFactor * 0.85);
  const roundedValue = Math.max(150000, Math.round(rawValue / 25000) * 25000);

  return {
    wage: roundedWage,
    marketValue: roundedValue
  };
}

// =========================================================================
// 日本人選手：姓・名の膨大な実在プール（120+ × 80+ = 10,000通り以上の完全ランダム生成）
// =========================================================================
const JA_LAST_NAMES = [
  '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤',
  '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水',
  '山崎', '森', '池田', '橋本', '阿部', '石川', '山内', '小川', '前田', '岡田',
  '長谷川', '藤田', '近藤', '後藤', '遠藤', '村上', '村田', '新井', '平野', '大塚',
  '千葉', '菅原', '荒木', '福田', '西村', '三浦', '藤井', '岡本', '松田', '中島',
  '原', '中川', '宮崎', '杉山', '上田', '内田', '森本', '竹内', '酒井', '工藤',
  '横山', '宮本', '福島', '大野', '神谷', '浅野', '矢野', '秋元', '吉岡', '堀',
  '小野', '小泉', '金子', '和田', '中山', '石田', '上野', '柴田', '原田', '田村',
  '岩崎', '菊地', '野口', '高木', '安藤', '大西', '小池', '服部', '川口', '飯田',
  '星野', '川崎', '本田', '久保', '武藤', '大迫', '三笘', '堂安', '南野', '板倉',
  '鎌田', '守田', '旗手', '相馬', '細谷', '町田', '毎熊', '望月', '関根', '高井'
];

const JA_FIRST_NAMES = [
  '蓮', '颯太', '悠真', '蒼', '湊', '大翔', '樹', '陽翔', '陸', '晴',
  '律', '琉生', '翼', '凱', '楓', '翔', '陽向', '駿', '颯', '柊',
  '碧', '航平', '拓真', '健人', '翔太', '龍之介', '洸太', '怜央', '壮真', '快斗',
  '誠也', '圭佑', '悠斗', '光輝', '海斗', '涼介', '大和', '悠生', '朝陽', '優真',
  '結斗', '陽太', '仁', '晴登', '湊斗', '奏太', '颯真', '晴翔', '大樹', '賢人',
  '瑛太', '雄大', '翔大', '琉偉', '陸斗', '陽大', '康平', '拓海', '凌平', '隼人',
  '航大', '遼', '祐樹', '啓太', '真尋', '太一', '直樹', '友也', '大輝', '雅也',
  '一樹', '将大', '慎太郎', '宗介', '瑛斗', '陽仁', '創太', '暖', '歩夢', '琉希'
];

// =========================================================================
// 海外選手：国別リアル名プール
// =========================================================================
const GLOBAL_NAME_POOLS: Record<string, { firstNames: string[]; lastNames: string[] }> = {
  'イングランド': {
    firstNames: ['Oliver', 'George', 'Harry', 'Jack', 'Leo', 'Charlie', 'Archie', 'Ethan', 'Liam', 'Jude', 'Cole', 'Kobbie', 'Harvey', 'Reece', 'Mason', 'Declan', 'Bukayo', 'Phil', 'Lewis', 'Elliot'],
    lastNames: ['Smith', 'Jones', 'Taylor', 'Brown', 'Davies', 'Wilson', 'Evans', 'Walker', 'Palmer', 'Mainoo', 'Bellingham', 'Rice', 'Gallagher', 'Gray', 'White', 'Lewis', 'Hall', 'Moore', 'Colwill']
  },
  'スペイン': {
    firstNames: ['Mateo', 'Hugo', 'Lucas', 'Martín', 'Daniel', 'Pablo', 'Alejandro', 'Pau', 'Marc', 'Lamine', 'Gavi', 'Fermín', 'Nico', 'Brahim', 'Pedri', 'Álex', 'Ferran', 'Yeremy', 'Samu'],
    lastNames: ['García', 'Rodríguez', 'González', 'Fernández', 'López', 'Martínez', 'Sánchez', 'Pérez', 'Gómez', 'Cubarsí', 'Yamal', 'Navarro', 'Romero', 'Williams', 'Torres', 'Baena', 'Barrios']
  },
  'ドイツ': {
    firstNames: ['Noah', 'Luca', 'Leon', 'Felix', 'Jonas', 'Florian', 'Lennart', 'Maximilian', 'Paul', 'Aleksandar', 'Jan', 'Moritz', 'Elias', 'Karim', 'Brajan', 'Assan', 'Rocco'],
    lastNames: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Wirtz', 'Pavlović', 'Schulz', 'Koch', 'Bauer', 'Adeyemi', 'Gruda', 'Ouédraogo', 'Reitz']
  },
  'フランス': {
    firstNames: ['Gabriel', 'Léo', 'Arthur', 'Louis', 'Jules', 'Maël', 'Warren', 'Désiré', 'Bradley', 'Mathys', 'Kylian', 'Rayan', 'Leny', 'Malo', 'Eli', 'Ayyoub', 'Guillaume'],
    lastNames: ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Petit', 'Zaïre-Emery', 'Doué', 'Barcola', 'Tel', 'Yoro', 'Cherki', 'Camavinga', 'Gusto', 'Kroupi', 'Bouaddi', 'Akliouche']
  },
  'イタリア': {
    firstNames: ['Leonardo', 'Francesco', 'Alessandro', 'Lorenzo', 'Mattia', 'Riccardo', 'Tommaso', 'Federico', 'Simone', 'Giorgio', 'Niccolò', 'Cesare', 'Francesco', 'Samuele'],
    lastNames: ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Scalvini', 'Pafundi', 'Baldanzi', 'Miretti', 'Casadei', 'Camarda', 'Pisilli']
  },
  'ブラジル': {
    firstNames: ['Gabriel', 'Arthur', 'Bernardo', 'Heitor', 'Davi', 'Pedro', 'Lucas', 'Matheus', 'Endrick', 'Estêvão', 'Vitor', 'Luiz', 'Kaiky', 'Lorran', 'Rayan', 'Kauã'],
    lastNames: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 'Pereira', 'Lima', 'Roque', 'Willian', 'Carvalho', 'Nascimento', 'Gomes', 'Ribeiro']
  },
  'オランダ': {
    firstNames: ['Daan', 'Sem', 'Milan', 'Luuk', 'Tijjani', 'Xavi', 'Jorrel', 'Kees', 'Micky', 'Quintin', 'Ryan', 'Teun', 'Bart'],
    lastNames: ['De Vries', 'Van Dijk', 'Jansen', 'Bakker', 'Smit', 'Meijer', 'De Jong', 'Hato', 'Reijnders', 'Koopmeiners', 'Gravenberch', 'Timber']
  },
  'ポルトガル': {
    firstNames: ['João', 'Diogo', 'Rodrigo', 'Martim', 'Gonçalo', 'Rafael', 'Tomás', 'Tiago', 'Francisco', 'Duarte', 'Afonso'],
    lastNames: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Mendes', 'Neves', 'Quenda', 'Mora', 'Veiga', 'Fernandes']
  },
  'ベルギー': {
    firstNames: ['Arthur', 'Noah', 'Louis', 'Jules', 'Romeo', 'Amadou', 'Zeno', 'Maxim', 'Senne', 'Charles', 'Kobe', 'Julien'],
    lastNames: ['Peeters', 'Janssens', 'Maes', 'Jacobs', 'Mertens', 'Willems', 'Vermeeren', 'Debast', 'De Cuyper', 'Lavia', 'Duranville', 'Karetsas']
  },
  'トルコ': {
    firstNames: ['Arda', 'Kenan', 'Semih', 'Can', 'Yusuf', 'Emirhan', 'Efe', 'Kerem', 'Yunus', 'Ferdi', 'Uğurcan', 'Bertuğ'],
    lastNames: ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Güler', 'Kılıçsoy', 'Uzun', 'Aktürkoğlu', 'Akgün', 'Yüksek']
  },
  '韓国': {
    firstNames: ['ミンジェ', 'ガンイン', 'ヒョンジュン', 'ジス', 'ジュノ', 'ユン', 'ミンヒョク', 'ドンヒョン', 'ソンホ', 'テヒョン'],
    lastNames: ['キム', 'イ', 'パク', 'チェ', 'チョン', 'カン', 'ペ', 'ヤン', 'オ', 'ハン']
  },
  'タイ': {
    firstNames: ['Suphanat', 'Supachok', 'Chanathip', 'Ekanit', 'Teerasak', 'Purachet', 'Yotsakorn', 'Channarong'],
    lastNames: ['Mueanta', 'Sarachat', 'Songkrasin', 'Panya', 'Poeiphimai', 'Thodsanit', 'Burapha', 'Promsrikaew']
  },
  'インドネシア': {
    firstNames: ['Marselino', 'Pratama', 'Witan', 'Rafael', 'Hokky', 'Arkhan', 'Muhammad', 'Dony'],
    lastNames: ['Ferdinan', 'Arhan', 'Sulaeman', 'Struick', 'Caraka', 'Fikri', 'Ferarri', 'Pamungkas']
  },
  'アルゼンチン': {
    firstNames: ['Mateo', 'Thiago', 'Franco', 'Claudio', 'Valentín', 'Enzo', 'Julián', 'Benjamín', 'Lautaro', 'Bautista'],
    lastNames: ['González', 'Rodríguez', 'Gómez', 'Fernández', 'López', 'Mastantuono', 'Echeverri', 'Barco', 'Paz', 'Soulé']
  },
  'ナイジェリア': {
    firstNames: ['Victor', 'Samuel', 'Chukwubuikem', 'Tochukwu', 'Daniel', 'Sadiq', 'Tolu', 'Olusegun'],
    lastNames: ['Osimhen', 'Chukwueze', 'Ikwuemesi', 'Nnadi', 'Daga', 'Arokodare', 'Okoye', 'Bassey']
  },
  'モロッコ': {
    firstNames: ['Bilal', 'Ilias', 'Yassine', 'Achraf', 'Amine', 'Adam', 'Oussama', 'Brahim'],
    lastNames: ['El Khannouss', 'Akhomach', 'Ben Seghir', 'Aznou', 'Belahyane', 'Richardson', 'Targhalline', 'Ezzalzouli']
  },
  'アイルランド': {
    firstNames: ['Evan', 'Liam', 'Cian', 'Seán', 'Dara', 'Finn', 'Conor', 'Ronan'],
    lastNames: ['Ferguson', 'Moran', 'Kelly', 'Murphy', 'O\'Brien', 'Byrne', 'Walsh', 'Doyle']
  },
  'スコットランド': {
    firstNames: ['Ben', 'Aaron', 'Billy', 'Lewis', 'Callum', 'Lennon', 'Rory', 'Fraser'],
    lastNames: ['Doak', 'Hickey', 'Gilmour', 'Ferguson', 'Miller', 'Wilson', 'McGregor', 'Robertson']
  },
  'スイス': {
    firstNames: ['Noah', 'Ardon', 'Luca', 'Fabian', 'Johan', 'Matteo', 'Aurèle', 'Silvan'],
    lastNames: ['Jashari', 'Rieder', 'Okafor', 'Ugrinic', 'Amenda', 'Widmer', 'Muheim', 'Manzambi']
  },
  'オーストリア': {
    firstNames: ['Paul', 'Lukas', 'David', 'Felix', 'Philipp', 'Jonas', 'Tobias', 'Moritz'],
    lastNames: ['Wanner', 'Querfeld', 'Seidl', 'Bischof', 'Prass', 'Baidoo', 'Sattlberger', 'Baumgartner']
  },
  'ポーランド': {
    firstNames: ['Kacper', 'Jakub', 'Piotr', 'Mateusz', 'Szymon', 'Antoni', 'Dawid', 'Karol'],
    lastNames: ['Urbański', 'Kozłowski', 'Oyedele', 'Zalewski', 'Bogusz', 'Moder', 'Kiwer', 'Piątkowski']
  }
};

const POSITIONS: Position[] = [
  'GK', 'CB', 'LB', 'RB', 'LWB', 'RWB',
  'CDM', 'CM', 'CAM', 'LM', 'RM',
  'LW', 'RW', 'CF', 'ST'
];

// Japan academy realistic youth position weights (strong MF/technician base + balanced DF/FW + ~10% GK)
const JAPAN_POSITION_WEIGHTS: Array<{ pos: Position; w: number }> = [
  { pos: 'GK', w: 10 },
  { pos: 'CB', w: 14 },
  { pos: 'LB', w: 8 },
  { pos: 'RB', w: 8 },
  { pos: 'CDM', w: 10 },
  { pos: 'CM', w: 14 },
  { pos: 'CAM', w: 10 },
  { pos: 'LM', w: 2 },
  { pos: 'RM', w: 2 },
  { pos: 'LW', w: 7 },
  { pos: 'RW', w: 7 },
  { pos: 'CF', w: 3 },
  { pos: 'ST', w: 5 }
];

const EUROPEAN_NEIGHBOR_COUNTRIES: Record<string, string[]> = {
  'イングランド': ['アイルランド', 'スコットランド', 'フランス', 'ナイジェリア', 'スペイン'],
  'スペイン': ['ポルトガル', 'フランス', 'アルゼンチン', 'モロッコ', 'ブラジル'],
  'ドイツ': ['トルコ', 'オーストリア', 'スイス', 'ポーランド', 'オランダ'],
  'フランス': ['ベルギー', 'モロッコ', 'ポルトガル', 'スペイン', 'スイス'],
  'イタリア': ['アルゼンチン', 'スイス', 'フランス', 'ブラジル', 'スペイン'],
  'オランダ': ['ベルギー', 'モロッコ', 'ドイツ', 'インドネシア', 'イングランド'],
  'ポルトガル': ['ブラジル', 'スペイン', 'フランス', 'モロッコ'],
  'ベルギー': ['オランダ', 'フランス', 'モロッコ', 'ドイツ'],
  'トルコ': ['ドイツ', 'オランダ', 'ベルギー', 'オーストリア']
};

const PERSONALITIES: PlayerPersonality[] = [
  'プロフェッショナル',
  '野心的',
  '冷静沈着',
  '努力家',
  'リーダー気質'
];

function pickWeightedPosition(isJapanClub: boolean): Position {
  if (!isJapanClub) {
    return POSITIONS[Math.floor(Math.random() * POSITIONS.length)];
  }
  const total = JAPAN_POSITION_WEIGHTS.reduce((s, item) => s + item.w, 0);
  let r = Math.random() * total;
  for (const item of JAPAN_POSITION_WEIGHTS) {
    r -= item.w;
    if (r <= 0) return item.pos;
  }
  return 'CM';
}

function buildNameForNationality(nat: string): string {
  if (nat === '日本' || nat === '韓国') {
    if (nat === '日本') {
      const last = JA_LAST_NAMES[Math.floor(Math.random() * JA_LAST_NAMES.length)];
      const first = JA_FIRST_NAMES[Math.floor(Math.random() * JA_FIRST_NAMES.length)];
      return `${last} ${first}`;
    }
    const kPool = GLOBAL_NAME_POOLS['韓国'];
    const last = kPool.lastNames[Math.floor(Math.random() * kPool.lastNames.length)];
    const first = kPool.firstNames[Math.floor(Math.random() * kPool.firstNames.length)];
    return `${last}・${first}`;
  }
  const pool = GLOBAL_NAME_POOLS[nat] || GLOBAL_NAME_POOLS['イングランド'];
  const first = pool.firstNames[Math.floor(Math.random() * pool.firstNames.length)];
  const last = pool.lastNames[Math.floor(Math.random() * pool.lastNames.length)];
  return `${first} ${last}`;
}

function normalizeAcademyCountry(raw?: string): string {
  if (!raw) return '日本';
  const trimmed = raw.trim();
  const codeMap: Record<string, string> = {
    jp: '日本', jpn: '日本', Japan: '日本',
    en: 'イングランド', eng: 'イングランド', England: 'イングランド', UK: 'イングランド',
    es: 'スペイン', esp: 'スペイン', Spain: 'スペイン',
    de: 'ドイツ', ger: 'ドイツ', Germany: 'ドイツ',
    fr: 'フランス', fra: 'フランス', France: 'フランス',
    it: 'イタリア', ita: 'イタリア', Italy: 'イタリア',
    nl: 'オランダ', ned: 'オランダ', Netherlands: 'オランダ',
    pt: 'ポルトガル', por: 'ポルトガル', Portugal: 'ポルトガル',
    be: 'ベルギー', bel: 'ベルギー', Belgium: 'ベルギー',
    tr: 'トルコ', tur: 'トルコ', Turkey: 'トルコ'
  };
  return codeMap[trimmed] || trimmed;
}

function buildPositionCalibratedStats(position: Position, ovr: number) {
  const clamp = (n: number) => Math.max(20, Math.min(96, Math.round(n)));
  const j = () => Math.floor(Math.random() * 7) - 3;
  if (position === 'GK') {
    return {
      pace: clamp(46 + j()),
      shooting: clamp(26 + j()),
      passing: clamp(ovr - 8 + j()),
      dribbling: clamp(38 + j()),
      defending: clamp(34 + j()),
      physical: clamp(ovr - 3 + j()),
      gk: clamp(ovr + 2 + j()),
      stamina: clamp(64 + Math.floor(Math.random() * 14))
    };
  }
  if (['CB'].includes(position)) {
    return {
      pace: clamp(ovr - 4 + j()),
      shooting: clamp(42 + j()),
      passing: clamp(ovr - 6 + j()),
      dribbling: clamp(ovr - 10 + j()),
      defending: clamp(ovr + 4 + j()),
      physical: clamp(ovr + 3 + j()),
      gk: 12,
      stamina: clamp(70 + Math.floor(Math.random() * 14))
    };
  }
  if (['LB', 'RB', 'LWB', 'RWB'].includes(position)) {
    return {
      pace: clamp(ovr + 5 + j()),
      shooting: clamp(54 + j()),
      passing: clamp(ovr - 2 + j()),
      dribbling: clamp(ovr + 1 + j()),
      defending: clamp(ovr + 1 + j()),
      physical: clamp(ovr - 2 + j()),
      gk: 12,
      stamina: clamp(76 + Math.floor(Math.random() * 14))
    };
  }
  if (['CDM', 'CM'].includes(position)) {
    return {
      pace: clamp(ovr - 2 + j()),
      shooting: clamp(ovr - 6 + j()),
      passing: clamp(ovr + 4 + j()),
      dribbling: clamp(ovr + 1 + j()),
      defending: clamp(position === 'CDM' ? ovr + 3 + j() : ovr - 4 + j()),
      physical: clamp(ovr + j()),
      gk: 12,
      stamina: clamp(77 + Math.floor(Math.random() * 14))
    };
  }
  if (['CAM', 'LM', 'RM'].includes(position)) {
    return {
      pace: clamp(ovr + 2 + j()),
      shooting: clamp(ovr - 2 + j()),
      passing: clamp(ovr + 4 + j()),
      dribbling: clamp(ovr + 4 + j()),
      defending: clamp(46 + j()),
      physical: clamp(ovr - 6 + j()),
      gk: 12,
      stamina: clamp(73 + Math.floor(Math.random() * 14))
    };
  }
  if (['LW', 'RW'].includes(position)) {
    return {
      pace: clamp(ovr + 7 + j()),
      shooting: clamp(ovr + j()),
      passing: clamp(ovr - 2 + j()),
      dribbling: clamp(ovr + 5 + j()),
      defending: clamp(38 + j()),
      physical: clamp(ovr - 6 + j()),
      gk: 12,
      stamina: clamp(74 + Math.floor(Math.random() * 14))
    };
  }
  // ST / CF
  return {
    pace: clamp(ovr + 3 + j()),
    shooting: clamp(ovr + 5 + j()),
    passing: clamp(ovr - 7 + j()),
    dribbling: clamp(ovr + 1 + j()),
    defending: clamp(34 + j()),
    physical: clamp(ovr + 2 + j()),
    gk: 12,
    stamina: clamp(72 + Math.floor(Math.random() * 14))
  };
}

/**
 * Generate a single unique randomized youth prospect grounded in club country & regional academy realism.
 */
export function generateSingleRandomYouthProspect(
  idSuffix: string | number,
  clubCountry: string = '日本',
  referenceDate: string = '2026-07-01'
): YouthProspect {
  const hostCountry = normalizeAcademyCountry(clubCountry);
  const isJapanClub = hostCountry === '日本';

  let nationality = hostCountry;
  let birthCountry = hostCountry;
  let eligibleNationalities: string[] = [hostCountry];
  let name = '';

  const roll = Math.random();
  if (isJapanClub) {
    if (roll < 0.85) {
      // Domestic Japanese academy talent (including ~8% dual-nationality Japanese-raised prospects)
      nationality = '日本';
      birthCountry = '日本';
      const hasDualHeritage = Math.random() < 0.08;
      if (hasDualHeritage) {
        const heritagePool = ['ブラジル', 'ナイジェリア', '韓国', 'ドイツ', 'スペイン'];
        const secondNat = heritagePool[Math.floor(Math.random() * heritagePool.length)];
        eligibleNationalities = ['日本', secondNat];
      } else {
        eligibleNationalities = ['日本'];
      }
      name = buildNameForNationality('日本');
    } else {
      // Realistic J.League academy foreign / Asian quota / Brazilian-heritage prospects
      const foreignPool = ['ブラジル', '韓国', 'タイ', 'インドネシア'];
      nationality = foreignPool[Math.floor(Math.random() * foreignPool.length)];
      birthCountry = Math.random() < 0.35 ? '日本' : nationality;
      eligibleNationalities = birthCountry === '日本' ? [nationality, '日本'] : [nationality];
      name = buildNameForNationality(nationality);
    }
  } else if (EUROPEAN_NEIGHBOR_COUNTRIES[hostCountry] || GLOBAL_NAME_POOLS[hostCountry]) {
    const neighbors = EUROPEAN_NEIGHBOR_COUNTRIES[hostCountry] || ['フランス', 'スペイン', 'ドイツ', 'イングランド'];
    if (roll < 0.68) {
      // Core host-country academy product (~12% carrying dual heritage explicitly recorded)
      nationality = hostCountry;
      birthCountry = hostCountry;
      if (Math.random() < 0.14 && neighbors.length > 0) {
        const secondNat = neighbors[Math.floor(Math.random() * neighbors.length)];
        eligibleNationalities = secondNat !== hostCountry ? [hostCountry, secondNat] : [hostCountry];
      } else {
        eligibleNationalities = [hostCountry];
      }
      name = buildNameForNationality(nationality);
    } else if (roll < 0.88) {
      // Neighboring/regional European talent recruited to the club's academy
      nationality = neighbors[Math.floor(Math.random() * neighbors.length)];
      birthCountry = Math.random() < 0.4 ? hostCountry : nationality;
      eligibleNationalities = birthCountry === hostCountry && nationality !== hostCountry
        ? [nationality, hostCountry]
        : [nationality];
      name = buildNameForNationality(nationality);
    } else {
      // Broader international youth scouting
      const globalPool = ['ブラジル', 'アルゼンチン', 'ナイジェリア', 'モロッコ', 'フランス', 'ポルトガル', 'スペイン'];
      nationality = globalPool[Math.floor(Math.random() * globalPool.length)];
      birthCountry = nationality;
      eligibleNationalities = nationality === hostCountry ? [hostCountry] : [nationality];
      name = buildNameForNationality(nationality);
    }
  } else {
    // Non-Japan, non-listed country: predominantly host nationality with occasional neighbors
    const fallbackPool = Object.keys(GLOBAL_NAME_POOLS);
    if (roll < 0.80) {
      nationality = hostCountry;
      birthCountry = hostCountry;
      eligibleNationalities = [hostCountry];
      const nameSource = GLOBAL_NAME_POOLS[hostCountry] ? hostCountry : 'スペイン';
      name = buildNameForNationality(nameSource);
    } else {
      nationality = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
      birthCountry = nationality;
      eligibleNationalities = [nationality];
      name = buildNameForNationality(nationality);
    }
  }

  const position = pickWeightedPosition(isJapanClub);
  const age = 15 + Math.floor(Math.random() * 4); // 15 - 18歳
  const birthDate = computeBirthDateForAge(age, referenceDate);

  // OVR & Potential: ~6% chance of generational super wonderkid
  const isWonderkid = Math.random() < 0.06;
  const ovr = isWonderkid
    ? 78 + Math.floor(Math.random() * 4) // 78 - 81
    : 63 + Math.floor(Math.random() * 11); // 63 - 73

  const potential = isWonderkid
    ? Math.min(95, ovr + 10 + Math.floor(Math.random() * 5))
    : Math.min(92, ovr + 10 + Math.floor(Math.random() * 12));

  // Playstyle appropriate for position
  let playstyle: PlayStyle;
  if (position === 'GK') {
    playstyle = Math.random() < 0.5 ? 'ショットストッパー' : 'ビルドアップ型GK';
  } else if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(position)) {
    playstyle = ['ボール運べるCB', '攻撃的SB', '守備的SB', 'アンカー'][Math.floor(Math.random() * 4)] as PlayStyle;
  } else if (['CDM', 'CM'].includes(position)) {
    playstyle = ['アンカー', 'ボックストゥボックス', 'チャンスメイカー'][Math.floor(Math.random() * 3)] as PlayStyle;
  } else {
    playstyle = ['チャンスメイカー', '俊足ドリブラー', 'スピードスター', 'ゴールゲッター', 'シャドーストライカー', 'ラインブレイカー'][Math.floor(Math.random() * 6)] as PlayStyle;
  }

  const personality = PERSONALITIES[Math.floor(Math.random() * PERSONALITIES.length)];
  const preferredFoot: '右' | '左' | '両足' = Math.random() < 0.72 ? '右' : Math.random() < 0.85 ? '左' : '両足';
  const attrs = buildPositionCalibratedStats(position, ovr);

  const dualNote = eligibleNationalities.length > 1
    ? ` (${eligibleNationalities.join('/')}の複数国籍保有)`
    : '';

  const scoutReport = isWonderkid
    ? `【世代屈指の特級神童】${age}歳にしてすでに完成された戦術眼と爆発的な個の打開力を誇る。トップチーム即戦力級の逸材。${dualNote}`
    : `優れたアジリティとボールコントロールを持つ${position}の有望株。的確な試合経験を積めば将来の主軸候補。${dualNote}`;

  return {
    id: `youth_${Date.now()}_${idSuffix}_${Math.floor(Math.random() * 10000)}`,
    name,
    age,
    birthDate,
    nationality,
    birthCountry,
    eligibleNationalities,
    preferredFoot,
    position,
    ovr,
    potential,
    ...attrs,
    playstyle,
    personality,
    scoutReport,
    promoted: false
  };
}

/**
 * Generate a complete initial batch of randomized youth prospects for a new career
 */
export function generateRandomYouthAcademy(
  clubCountry: string = '日本',
  count: number = 6,
  referenceDate: string = '2026-07-01'
): YouthProspect[] {
  const list: YouthProspect[] = [];
  for (let i = 0; i < count; i++) {
    list.push(generateSingleRandomYouthProspect(i + 1, clubCountry, referenceDate));
  }
  return list;
}
