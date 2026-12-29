import { Club, Player } from '../types/game';
import { localizeCompetitionName, localizeNationality } from '../i18n/dynamicTranslator';
import { getLocalizedPlayerName, getPlayerSearchVariants } from '../i18n/playerNameLocalizer';

/**
 * Normalize text for cross-script, diacritic-insensitive, punctuation-insensitive matching:
 * - NFKC (fullwidth -> halfwidth alphanumeric & katakana compatibility)
 * - Transliterate non-decomposing Latin characters (Ø->o, Ł->l, ß->ss, Æ->ae, etc.)
 * - NFD + strip combining diacritics (é->e, ö->o, ñ->n, etc.)
 * - Fold Katakana -> Hiragana (ァ..ヶ -> ぁ..ゖ) so Hiragana and Katakana queries match identically
 * - Lowercase & collapse whitespace/separators
 */
export function normalizeSearchText(input: string | undefined | null): string {
  if (!input) return '';
  let s = String(input).normalize('NFKC');

  // Non-decomposing Latin characters
  s = s
    .replace(/[Øø]/g, 'o')
    .replace(/[Łł]/g, 'l')
    .replace(/[ĐđÐð]/g, 'd')
    .replace(/ß/g, 'ss')
    .replace(/[Ææ]/g, 'ae')
    .replace(/[Œœ]/g, 'oe')
    .replace(/[Þþ]/g, 'th')
    .replace(/[İı]/g, 'i')
    .replace(/[Şş]/g, 's')
    .replace(/[Ğğ]/g, 'g');

  // NFD + strip combining diacritical marks
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // Katakana -> Hiragana (keep 'ー' U+30FC)
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60);
    } else if (code === 0x30fd || code === 0x30fe) {
      // ヽ ヾ
      out += String.fromCharCode(code - 0x60);
    } else {
      out += s[i];
    }
  }

  // Normalize punctuation / nakaguro / hyphens / apostrophes into spaces and trim
  return out
    .replace(/[\u3000・･\-_.,'"’`()/\\:;!?+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function compactSearchText(normalized: string): string {
  return normalized.replace(/\s+/g, '');
}

function hasJapaneseKana(str: string): boolean {
  return /[\u3040-\u309f\u30a0-\u30ff]/.test(str);
}

// Digraph & single Hiragana -> Romaji table
const KANA_DIGRAPHS: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo', きぇ: 'kye',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo', ぎぇ: 'gye',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho', しぇ: 'she',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo', じぇ: 'je',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho', ちぇ: 'che',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo', ふゅ: 'fyu',
  ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo', ゔゅ: 'vyu',
  てぃ: 'ti', てゅ: 'tyu', でぃ: 'di', でゅ: 'dyu',
  とぅ: 'tu', どぅ: 'du',
  うぃ: 'wi', うぇ: 'we', うぉ: 'wo',
  くぁ: 'kwa', くぃ: 'kwi', くぇ: 'kwe', くぉ: 'kwo',
  ぐぁ: 'gwa', つぁ: 'tsa', つぃ: 'tsi', つぇ: 'tse', つぉ: 'tso',
  いぇ: 'ye', ゑ: 'we', ゐ: 'wi'
};

const KANA_MONOGRAPHS: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'wo', ん: 'n',
  ゔ: 'vu',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
  ゃ: 'ya', ゅ: 'yu', ょ: 'yo'
};

/** Convert normalized hiragana string into approximate Latin romaji */
export function kanaToRomaji(hiragana: string): string {
  let res = '';
  let i = 0;
  while (i < hiragana.length) {
    const ch = hiragana[i];
    if (ch === 'っ') {
      // Double the next consonant if possible
      const nextTwo = hiragana.slice(i + 1, i + 3);
      const nextOne = hiragana[i + 1] || '';
      const mapped = KANA_DIGRAPHS[nextTwo] || KANA_MONOGRAPHS[nextOne] || '';
      if (mapped && /^[a-z]/.test(mapped)) {
        res += mapped[0];
      }
      i += 1;
      continue;
    }
    if (ch === 'ー') {
      // Skip long-vowel mark (phonetic folding also handles double vowels)
      i += 1;
      continue;
    }
    const two = hiragana.slice(i, i + 2);
    if (KANA_DIGRAPHS[two]) {
      res += KANA_DIGRAPHS[two];
      i += 2;
      continue;
    }
    if (KANA_MONOGRAPHS[ch]) {
      res += KANA_MONOGRAPHS[ch];
      i += 1;
      continue;
    }
    res += ch;
    i += 1;
  }
  return res;
}

/**
 * Football phonetic normalization used when a query contains Japanese kana
 * so Katakana loanwords like アーセナル / カンセロ / ヤマル / ペドリ / サリバ
 * match Latin names (Arsenal / Cancelo / Yamal / Pedri / Saliba).
 */
function toFootballPhoneticKey(romajiOrLatin: string, stripTrailingLoanVowel: boolean): string {
  let s = romajiOrLatin
    .toLowerCase()
    .replace(/\s+/g, '')
    // Loanword / European digraph simplifications
    .replace(/ph/g, 'f')
    .replace(/qu/g, 'k')
    .replace(/sch/g, 'sh')
    .replace(/sh/g, 's')
    .replace(/ch/g, 'c')
    .replace(/th/g, 't')
    .replace(/gh/g, 'g')
    .replace(/dh/g, 'd')
    .replace(/ts/g, 't')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/v/g, 'b')
    .replace(/w/g, 'u')
    .replace(/j/g, 'y')
    .replace(/z/g, 's')
    .replace(/r/g, 'l')
    // Collapse silent/long syllable-final 'l' after vowels (e.g. Arsenal -> asenal) vs 'アル'
    .replace(/([aeiou])l(?=[bcdfgklmnpqst])/g, '$1')
    // Collapse double vowels and double consonants
    .replace(/([a-z])\1+/g, '$1');

  if (stripTrailingLoanVowel) {
    // Strip trailing epenthetic 'u'/'o' in loanwords like ヤマル(yamaru -> yamal)
    s = s.replace(/([bcdfgklmnpst])[uo]$/g, '$1');
  }
  return s;
}

// Curated bidirectional football aliases: canonical key -> list of alternative Japanese/English/Spanish tokens
const PLAYER_ALIAS_GROUPS: string[][] = [
  // Famous International Stars & Current 2026/27 Icons
  ['messi', 'lionel messi', 'メッシ', 'リオネル・メッシ', 'リオネルメッシ'],
  ['ronaldo', 'cristiano ronaldo', 'cr7', 'ロナウド', 'クリスティアーノ・ロナウド', 'クリロナ'],
  ['haaland', 'erling haaland', 'ハーランド', 'アーリング・ハーランド', 'ホランド'],
  ['mbappe', 'kylian mbappe', 'エムバペ', 'エンバペ', 'ムバッペ', 'キリアン・エムバペ'],
  ['yamal', 'lamine yamal', 'ヤマル', 'ラミン・ヤマル'],
  ['bellingham', 'jude bellingham', 'ベリンガム', 'ジュード・ベリンガム'],
  ['vinicius', 'vinicius junior', 'vini jr', 'ヴィニシウス', 'ビニシウス', 'ヴィニシウス・ジュニオール'],
  ['rodri', 'rodrigo hernandez', 'ロドリ'],
  ['salah', 'mohamed salah', 'mo salah', 'サラー', 'モハメド・サラー'],
  ['kane', 'harry kane', 'ケイン', 'ハリー・ケイン'],
  ['saka', 'bukayo saka', 'サカ', 'ブカヨ・サカ'],
  ['odegaard', 'martin odegaard', 'ウーデゴール', 'マルティン・ウーデゴール'],
  ['gyokeres', 'viktor gyokeres', 'ギョケレス', 'ギュケレス', 'ヨケレス', 'ヴィクトル・ギョケレス'],
  ['rice', 'declan rice', 'ライス', 'デクラン・ライス'],
  ['saliba', 'william saliba', 'サリバ', 'ウィリアム・サリバ'],
  ['palmer', 'cole palmer', 'パルマー', 'コール・パルマー'],
  ['foden', 'phil foden', 'フォーデン', 'フォデン', 'フィル・フォーデン'],
  ['de bruyne', 'kevin de bruyne', 'デ・ブライネ', 'デブライネ', 'ケヴィン・デ・ブライネ'],
  ['van dijk', 'virgil van dijk', 'ファン・ダイク', 'ファンダイク', 'フィルジル・ファン・ダイク'],
  ['wirtz', 'florian wirtz', 'ヴィルツ', 'ビルツ', 'フロリアン・ヴィルツ'],
  ['musiala', 'jamal musiala', 'ムシアラ', 'ジャマル・ムシアラ'],
  ['pedri', 'ペドリ'],
  ['gavi', 'ガビ'],
  ['valverde', 'federico valverde', 'バルベルデ', 'フェデリコ・バルベルデ'],
  ['courtois', 'thibaut courtois', 'クルトワ', 'ティボー・クルトワ'],
  ['alisson', 'alisson becker', 'アリソン'],
  ['donnarumma', 'gianluigi donnarumma', 'ドンナルンマ'],
  ['dembele', 'ousmane dembele', 'デンベレ', 'ウスマン・デンベレ'],
  ['kvaratskhelia', 'khvicha kvaratskhelia', 'クヴァラツヘリア', 'クワラツヘリア'],
  ['lautaro', 'lautaro martinez', 'ラウタロ', 'ラウタロ・マルティネス'],
  ['julian alvarez', 'alvarez', 'アルバレス', 'フリアン・アルバレス'],
  ['lewandowski', 'robert lewandowski', 'レヴァンドフスキ', 'レバンドフスキ'],
  ['raphinha', 'ハフィーニャ', 'ラフィーニャ'],
  ['modric', 'luka modric', 'モドリッチ', 'ルカ・モドリッチ'],
  ['griezmann', 'antoine griezmann', 'グリーズマン', 'アントワーヌ・グリーズマン'],
  ['isak', 'alexander isak', 'イサク', 'アレクサンデル・イサク'],
  ['cancelo', 'joao cancelo', 'カンセロ', 'ジョアン・カンセロ'],
  ['hakimi', 'achraf hakimi', 'ハキミ', 'アクラフ・ハキミ'],
  ['vitinha', 'ヴィティーニャ', 'ビティーニャ'],
  ['son heung min', 'son', 'ソン・フンミン', 'ソンフンミン', '孫興慜'],
  ['lee kang in', 'イ・ガンイン', '李剛仁'],
  ['kim min jae', 'キム・ミンジェ', '金玟哉'],
  ['bruno fernandes', 'ブルーノ・フェルナンデス'],
  ['bernardo silva', 'ベルナルド・シウバ'],
  ['ruben dias', 'ルベン・ディアス'],
  ['alexander arnold', 'trent', 'アレクサンダー・アーノルド', 'アーノルド'],
  ['mac allister', 'マク・アリスター', 'マカリスター'],
  ['caicedo', 'moises caicedo', 'カイセド'],
  ['enzo fernandez', 'エンソ・フェルナンデス'],
  ['osimhen', 'victor osimhen', 'オシムヘン', 'オシメン'],
  ['lookman', 'ademola lookman', 'ルックマン'],
  ['neymar', 'ネイマール'],
  ['kimmich', 'joshua kimmich', 'キミッヒ'],
  ['neuer', 'manuel neuer', 'ノイアー'],
  ['olise', 'michael olise', 'オリーズ', 'オリセ'],
  ['doue', 'desire doue', 'ドゥエ'],
  ['barcola', 'bradley barcola', 'バルコラ'],
  ['neves', 'joao neves', 'ジョアン・ネヴェス', 'ネヴェス'],
  ['bastoni', 'alessandro bastoni', 'バストーニ'],
  ['barella', 'nicolo barella', 'バレッラ'],
  ['rafael leao', 'leao', 'ラファエル・レオン', 'レオン'],
  ['theo hernandez', 'テオ・エルナンデス'],
  ['marmoush', 'omar marmoush', 'マルムシュ'],
  ['ekitike', 'hugo ekitike', 'エキティケ'],
  ['sesko', 'benjamin sesko', 'シェシュコ'],
  ['cunha', 'matheus cunha', 'クーニャ'],
  ['estevan', 'estevao', 'エステバン', 'エステヴァン'],
  ['endrick', 'エンドリッキ'],
  ['guler', 'arda guler', 'ギュレル', 'アルダ・ギュレル'],
  ['huijsen', 'dean huijsen', 'ハイセン'],
  ['cubarsi', 'pau cubarsi', 'クバルシ'],
  ['rashford', 'marcus rashford', 'ラッシュフォード', 'マーカス・ラッシュフォード'],
  ['eric garcia', 'エリック・ガルシア', 'エリックガルシア'],
  ['xavi espart', 'espart', 'シャビ・エスパルト', 'シャビエスパルト', 'エスパルト'],
  ['mason mount', 'mount', 'メイソン・マウント', 'メイソンマウント', 'マウント'],
  ['roony bardghji', 'bardghji', 'ルーニー・バルドグジ', 'バルドグジ', 'バルジ'],
  ['patrick dorgu', 'dorgu', 'パトリック・ドルグ', 'ドルグ'],
  ['ayden heaven', 'heaven', 'エイデン・ヘヴン', 'ヘヴン', 'ヘブン'],
  ['brian farinas', 'farinas', 'ブライアン・ファリニャス', 'ファリニャス'],

  // Japanese Stars (Kanji + Kana + Romaji — keep full names separate from standalone surnames so "Zion Suzuki" / "Ayase Ueda" never expand to every Suzuki/Ueda)
  ['mitoma', 'kaoru mitoma', '三笘薫', '三笘 薫', 'みとま', 'ミトマ'],
  ['kubo', 'takefusa kubo', '久保建英', '久保 建英', 'くぼ', 'クボ'],
  ['wataru endo', '遠藤航', '遠藤 航', 'えんどうわたる'],
  ['tomiyasu', 'takehiro tomiyasu', '冨安健洋', '冨安 健洋', 'とみやす', 'トミヤス'],
  ['itakura', 'ko itakura', '板倉滉', '板倉 滉', 'いたくら', 'イタクラ'],
  ['junya ito', '伊東純也', '伊東 純也', 'いとうじゅんや'],
  ['keito nakamura', '中村敬斗', '中村 敬斗', 'なかむらけいと'],
  ['minamino', 'takumi minamino', '南野拓実', '南野 拓実', 'みなみの', 'ミナミノ'],
  ['doan', 'ritsu doan', '堂安律', '堂安 律', 'どうあん', 'ドウアン'],
  ['kamada', 'daichi kamada', '鎌田大地', '鎌田 大地', 'かまだ', 'カマダ'],
  ['daizen maeda', '前田大然', '前田 大然', 'まえだだいぜん'],
  ['ayase ueda', '上田綺世', '上田 綺世', 'うえだあやせ'],
  ['hatate', 'reo hatate', '旗手怜央', '旗手 怜央', 'はたて', 'ハタテ'],
  ['furuhashi', 'kyogo furuhashi', '古橋亨梧', '古橋 亨梧', 'ふるはし', 'フルハシ'],
  ['morita', 'hidemasa morita', '守田英正', '守田 英正', 'もりた', 'モリタ'],
  ['ao tanaka', '田中碧', '田中 碧', 'たなかあお'],
  ['zion suzuki', '鈴木彩艶', '鈴木 彩艶', 'すずきざいおん'],
  ['keisuke osako', '大迫敬介', '大迫 敬介', 'おおさこけいすけ'],
  ['sugawara', 'yukinari sugawara', '菅原由勢', '菅原 由勢', 'すがわら', 'スガワラ'],
  ['machida', 'koki machida', '町田浩樹', '町田 浩樹', 'まちだ', 'マチダ'],
  ['kaishu sano', '佐野海舟', '佐野 海舟', 'さのかいしゅう'],
  ['fujita', 'joel chima fujita', '藤田譲瑠チマ', '藤田 譲瑠チマ'],
  ['koki ogawa', '小川航基', '小川 航基', 'おがわこうき'],
  ['osako yuya', '大迫勇也', 'おおさこゆうや'],
  ['muto', 'yoshinori muto', '武藤嘉紀', '武藤 嘉紀', 'むとう'],
  ['hosoya', 'mao hosoya', '細谷真大', '細谷 真大', 'ほそや'],
  ['takai', 'kota takai', '高井幸大', '高井 幸大', 'たかい'],
  ['hasebe', '長谷部']
];

const CLUB_ALIAS_GROUPS: string[][] = [
  ['real madrid', 'レアル・マドリード', 'レアルマドリード', 'レアル', 'れある', 'マドリー'],
  ['barcelona', 'fc barcelona', 'barca', 'バルセロナ', 'バルサ', 'ばるせろな', 'ばるさ'],
  ['atletico madrid', 'atletico', 'アトレティコ・マドリード', 'アトレティコ', 'あとれてぃこ'],
  ['real sociedad', 'sociedad', 'レアル・ソシエダ', 'ソシエダ', 'そしえだ'],
  ['athletic bilbao', 'athletic club', 'アスレティック・ビルバオ', 'ビルバオ'],
  ['villarreal', 'ビジャレアル'],
  ['sevilla', 'セビージャ'],
  ['real betis', 'betis', 'ベティス', 'レアル・ベティス'],
  ['valencia', 'バレンシア'],
  ['arsenal', 'arsenal fc', 'アーセナル', 'あーせなる', 'ガナーズ'],
  ['liverpool', 'liverpool fc', 'リヴァプール', 'リバプール', 'りばぷーる', 'りゔぁぷーる'],
  ['manchester city', 'man city', 'mci', 'マンチェスター・シティ', 'マンチェスターシティ', 'マンC', 'シティ'],
  ['manchester united', 'man united', 'man utd', 'mun', 'マンチェスター・ユナイテッド', 'マンU', 'ユナイテッド'],
  ['chelsea', 'chelsea fc', 'チェルシー', 'ちぇるしー'],
  ['tottenham', 'tottenham hotspur', 'spurs', 'トッテナム', 'スパーズ', 'とってなむ'],
  ['newcastle', 'newcastle united', 'ニューカッスル', 'にゅーかっする'],
  ['aston villa', 'villa', 'アストン・ヴィラ', 'アストンビラ', 'アストンヴィラ'],
  ['brighton', 'ブライトン', 'ぶらいとん'],
  ['crystal palace', 'クリスタル・パレス', 'クリスタルパレス', 'パレス'],
  ['west ham', 'ウェストハム', 'ウエストハム'],
  ['leeds united', 'leeds', 'リーズ'],
  ['bayern munich', 'bayern', 'fc bayern', 'バイエルン', 'バイエルン・ミュンヘン', 'ばいえるん'],
  ['borussia dortmund', 'dortmund', 'bvb', 'ドルトムント', 'どるとむんと'],
  ['bayer leverkusen', 'leverkusen', 'レバークーゼン', 'レヴァークーゼン'],
  ['rb leipzig', 'leipzig', 'ライプツィヒ'],
  ['eintracht frankfurt', 'frankfurt', 'フランクフルト'],
  ['vfb stuttgart', 'stuttgart', 'シュトゥットガルト', 'シュツットガルト'],
  ['mainz', 'マインツ'],
  ['freiburg', 'フライブルク'],
  ['borussia monchengladbach', 'monchengladbach', 'gladbach', 'ボルシアMG', 'メンヒェングラートバッハ'],
  ['paris saint germain', 'psg', 'パリ・サンジェルマン', 'パリsg', 'サンジェルマン'],
  ['olympique marseille', 'marseille', 'マルセイユ'],
  ['as monaco', 'monaco', 'モナコ'],
  ['olympique lyonnais', 'lyon', 'リヨン'],
  ['lille', 'losc lille', 'リール'],
  ['stade de reims', 'reims', 'スタッド・ランス', 'ランス'],
  ['inter milan', 'inter', 'インテル', 'いんてる'],
  ['ac milan', 'milan', 'acミラン', 'ミラン', 'みらん'],
  ['juventus', 'juve', 'ユヴェントス', 'ユベントス', 'ユーベ'],
  ['napoli', 'ナポリ'],
  ['as roma', 'roma', 'ローマ'],
  ['atalanta', 'アタランタ'],
  ['lazio', 'ラツィオ'],
  ['fiorentina', 'フィオレンティーナ'],
  ['ajax', 'アヤックス'],
  ['feyenoord', 'フェイエノールト'],
  ['psv eindhoven', 'psv', 'アイントホーフェン'],
  ['az alkmaar', 'az', 'アルクマール'],
  ['sporting cp', 'sporting', 'スポルティング'],
  ['benfica', 'sl benfica', 'ベンフィカ'],
  ['fc porto', 'porto', 'ポルト'],
  ['galatasaray', 'ガラタサライ'],
  ['fenerbahce', 'フェネルバフチェ'],
  ['besiktas', 'ベシクタシュ'],
  ['club brugge', 'クラブ・ブルージュ', 'ブルージュ'],
  ['union sg', 'ユニオンsg', 'サンジロワーズ'],
  ['celtic', 'セルティック'],
  ['rangers', 'レンジャーズ'],
  ['inter miami', 'インテル・マイアミ', 'マイアミ'],
  ['al hilal', 'アル・ヒラル', 'アルヒラル'],
  ['al nassr', 'アル・ナスル', 'アルナスル'],
  // J-League Clubs (full/distinctive club names only, omitting ambiguous city/surname tokens)
  ['vissel kobe', 'ヴィッセル神戸', 'ヴィッセル'],
  ['sanfrecce hiroshima', 'サンフレッチェ広島', 'サンフレッチェ'],
  ['fc machida zelvia', 'machida zelvia', 'fc町田ゼルビア', '町田ゼルビア', 'ゼルビア'],
  ['urawa red diamonds', 'urawa reds', '浦和レッズ', 'レッズ'],
  ['kashima antlers', '鹿島アントラーズ', 'アントラーズ'],
  ['kawasaki frontale', '川崎フロンターレ', 'フロンターレ'],
  ['yokohama f marinos', '横浜f・マリノス', '横浜fm', 'マリノス'],
  ['fc tokyo', 'fc東京'],
  ['tokyo verdy', '東京ヴェルディ', 'ヴェルディ'],
  ['cerezo osaka', 'セレッソ大阪', 'セレッソ', 'せれっそ'],
  ['gamba osaka', 'ガンバ大阪', 'ガンバ', 'がんば'],
  ['nagoya grampus', '名古屋グランパス', 'グランパス'],
  ['kashiwa reysol', '柏レイソル', 'レイソル'],
  ['avispa fukuoka', 'アビスパ福岡', 'アビスパ'],
  ['kyoto sanga', '京都サンガ', 'サンガ'],
  ['shimizu s pulse', '清水エスパルス', 'エスパルス'],
  ['jubilo iwata', 'ジュビロ磐田', 'ジュビロ'],
  ['albirex niigata', 'アルビレックス新潟', 'アルビレックス'],
  ['jef united chiba', 'ジェフユナイテッド千葉', 'ジェフ千葉'],
  ['omiya ardija', 'rb大宮アルディージャ', '大宮アルディージャ', 'アルディージャ'],
  ['vegalta sendai', 'ベガルタ仙台', 'ベガルタ'],
  ['consadole sapporo', 'コンサドーレ札幌', 'コンサドーレ'],
  ['mito hollyhock', '水戸ホーリーホック', 'ホーリーホック'],
  ['fagiano okayama', 'ファジアーノ岡山', 'ファジアーノ'],
  ['sagan tosu', 'サガン鳥栖', 'サガン'],
  ['ventforet kofu', 'ヴァンフォーレ甲府', 'ヴァンフォーレ'],
  ['oita trinita', '大分トリニータ', 'トリニータ'],
  ['tokushima vortis', '徳島ヴォルティス', 'ヴォルティス'],
  ['roasso kumamoto', 'ロアッソ熊本', 'ロアッソ'],
  ['v varen nagasaki', 'v・ファーレン長崎', 'ファーレン長崎'],
  ['shonan bellmare', '湘南ベルマーレ', 'ベルマーレ'],
  ['yokohama fc', '横浜fc'],
  ['thespakusatsu gunma', 'ザスパ群馬', 'ザスパ'],
  ['fukushima united', '福島ユナイテッドfc', '福島ユナイテッド']
];

function buildAliasMap(groups: string[][]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const group of groups) {
    const normGroup = Array.from(new Set(group.map(g => normalizeSearchText(g)).filter(Boolean)));
    for (const term of normGroup) {
      const existing = map.get(term) || [];
      for (const alt of normGroup) {
        if (!existing.includes(alt)) existing.push(alt);
      }
      map.set(term, existing);
    }
  }
  return map;
}

const PLAYER_ALIAS_LOOKUP = buildAliasMap(PLAYER_ALIAS_GROUPS);
const CLUB_ALIAS_LOOKUP = buildAliasMap(CLUB_ALIAS_GROUPS);
const COMBINED_ALIAS_LOOKUP = buildAliasMap([...PLAYER_ALIAS_GROUPS, ...CLUB_ALIAS_GROUPS]);

function getExpandedAliases(normalizedToken: string, lookup: Map<string, string[]> = COMBINED_ALIAS_LOOKUP): string[] {
  const results = new Set<string>([normalizedToken]);
  const direct = lookup.get(normalizedToken);
  if (direct) {
    direct.forEach(a => results.add(a));
  } else if (normalizedToken.length >= 2) {
    const compactTok = compactSearchText(normalizedToken);
    for (const [key, alts] of lookup.entries()) {
      if (compactSearchText(key) === compactTok) {
        alts.forEach(a => results.add(a));
      }
    }
  }
  return Array.from(results);
}

function tokenMatchesTarget(tok: string, normTarget: string, compactTarget: string): boolean {
  const isPureAscii = /^[a-z0-9]+$/.test(tok);
  if (isPureAscii && tok.length <= 5) {
    // Use word boundary for short Latin tokens so "ueda" does not match "rueda" / "kerouedan"
    const re = new RegExp(`(^|[^a-z0-9])${tok}([^a-z0-9]|$)`);
    if (re.test(normTarget)) return true;
    return false;
  }
  return normTarget.includes(tok) || compactTarget.includes(compactSearchText(tok));
}

function matchesFieldsWithLookup(
  query: string,
  lookup: Map<string, string[]>,
  ...fields: Array<string | undefined | null>
): boolean {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return true;

  const rawJoined = fields.filter(Boolean).join(' ');
  const normTarget = normalizeSearchText(rawJoined);
  if (!normTarget) return false;

  const compactTarget = compactSearchText(normTarget);
  const queryHasKana = hasJapaneseKana(query);
  const targetPhonetic = queryHasKana ? toFootballPhoneticKey(normTarget, false) : '';

  // Whole-query exact alias check first (e.g. "zion suzuki" -> "鈴木彩艶", "ayase ueda" -> "上田綺世")
  const fullAliases = lookup.get(normQuery);
  if (fullAliases && fullAliases.some(a => normTarget.includes(a) || compactTarget.includes(compactSearchText(a)))) {
    return true;
  }
  const compactQuery = compactSearchText(normQuery);
  if (compactQuery.length >= 4) {
    for (const [key, alts] of lookup.entries()) {
      if (key.includes(' ') && compactSearchText(key) === compactQuery) {
        if (alts.some(a => normTarget.includes(a) || compactTarget.includes(compactSearchText(a)))) {
          return true;
        }
      }
    }
  }

  const tokens = normQuery.split(/\s+/).filter(Boolean);
  return tokens.every(tok => {
    const compactTok = compactSearchText(tok);
    if (tokenMatchesTarget(tok, normTarget, compactTarget)) return true;

    const aliases = getExpandedAliases(tok, lookup);
    for (const alias of aliases) {
      if (tokenMatchesTarget(alias, normTarget, compactTarget)) {
        return true;
      }
    }

    if (hasJapaneseKana(tok) || queryHasKana) {
      const romaji = kanaToRomaji(compactTok);
      if (romaji && (compactTarget.includes(romaji) || normTarget.includes(romaji))) {
        return true;
      }
      if (romaji.length >= 2 && targetPhonetic) {
        const qPhonetic = toFootballPhoneticKey(romaji, true);
        const qPhoneticFull = toFootballPhoneticKey(romaji, false);
        if (
          (qPhonetic.length >= 2 && targetPhonetic.includes(qPhonetic)) ||
          (qPhoneticFull.length >= 2 && targetPhonetic.includes(qPhoneticFull))
        ) {
          return true;
        }
      }
    } else if (compactTok.length >= 3) {
      for (const alias of aliases) {
        const rom = hasJapaneseKana(alias) ? kanaToRomaji(compactSearchText(alias)) : '';
        if (rom && compactTarget.includes(rom)) return true;
      }
    }

    return false;
  });
}

/**
 * Check whether an entity (described by multiple raw searchable fields)
 * matches the user's query across Japanese (Katakana/Hiragana/Kanji), English, Spanish, and Romaji.
 * Multi-word queries use AND semantics across tokens.
 */
export function matchesEntityQuery(query: string, ...fields: Array<string | undefined | null>): boolean {
  return matchesFieldsWithLookup(query, COMBINED_ALIAS_LOOKUP, ...fields);
}

export function matchesPlayerSearch(
  query: string,
  player: Player,
  club?: Club | null,
  extraFields: Array<string | undefined | null> = []
): boolean {
  if (!query.trim()) return true;
  const pExt = player as Player & { nameEn?: string; nameEs?: string; fullName?: string; nameJa?: string };
  const playerFields: Array<string | undefined | null> = [
    player.name,
    getLocalizedPlayerName(player.name, 'ja'),
    getLocalizedPlayerName(player.name, 'en'),
    getLocalizedPlayerName(player.name, 'es'),
    ...getPlayerSearchVariants(player.name),
    pExt.nameEn,
    pExt.nameEs,
    pExt.nameJa,
    pExt.fullName,
    player.id.replace(/[_-]+/g, ' '),
    player.position,
    player.nationality,
    localizeNationality(player.nationality, 'en'),
    localizeNationality(player.nationality, 'es'),
    ...extraFields
  ];
  const clubFields: Array<string | undefined | null> = club
    ? [
        club.name,
        club.shortName,
        club.id.replace(/[_-]+/g, ' '),
        club.league,
        localizeCompetitionName(club.league, 'en'),
        club.country,
        localizeNationality(club.country, 'en')
      ]
    : [];

  const normQuery = normalizeSearchText(query);
  if (!normQuery) return true;
  const combinedFields = [...playerFields, ...clubFields];
  // Full-phrase alias exact match (handles "Zion Suzuki" -> "鈴木 彩艶" strictly)
  const fullPhraseAliases = PLAYER_ALIAS_LOOKUP.get(normQuery);
  if (fullPhraseAliases) {
    const playerNorm = normalizeSearchText(playerFields.filter(Boolean).join(' '));
    const playerCompact = compactSearchText(playerNorm);
    if (fullPhraseAliases.some(a => playerNorm.includes(a) || playerCompact.includes(compactSearchText(a)))) {
      return true;
    }
    return false;
  }
  const tokens = normQuery.split(/\s+/).filter(Boolean);
  // Check exact multi-token match against combined player+club fields cleanly
  if (tokens.length >= 2) {
    const fullCompact = compactSearchText(normQuery);
    for (const [key, alts] of PLAYER_ALIAS_LOOKUP.entries()) {
      if (compactSearchText(key) === fullCompact) {
        const playerNorm = normalizeSearchText(playerFields.filter(Boolean).join(' '));
        const playerCompact = compactSearchText(playerNorm);
        return alts.some(a => playerNorm.includes(a) || playerCompact.includes(compactSearchText(a)));
      }
    }
  }
  void combinedFields;
  return tokens.every(tok => {
    if (matchesFieldsWithLookup(tok, PLAYER_ALIAS_LOOKUP, ...playerFields)) return true;
    if (clubFields.length > 0 && matchesFieldsWithLookup(tok, CLUB_ALIAS_LOOKUP, ...clubFields)) return true;
    return false;
  });
}

export function matchesClubSearch(
  query: string,
  club: Club | undefined | null,
  extraFields: Array<string | undefined | null> = []
): boolean {
  if (!query.trim()) return true;
  if (!club) {
    return matchesFieldsWithLookup(query, CLUB_ALIAS_LOOKUP, 'free agent', 'フリー', '無所属', 'libre', ...extraFields);
  }
  return matchesFieldsWithLookup(
    query,
    CLUB_ALIAS_LOOKUP,
    club.name,
    club.shortName,
    club.id.replace(/[_-]+/g, ' '),
    club.stadiumName,
    club.league,
    localizeCompetitionName(club.league, 'en'),
    localizeCompetitionName(club.league, 'es'),
    club.country,
    localizeNationality(club.country, 'en'),
    localizeNationality(club.country, 'es'),
    ...extraFields
  );
}

export function matchesNationSearch(
  query: string,
  nationName: string,
  nationCode: string,
  localizedName?: string
): boolean {
  if (!query.trim()) return true;
  return matchesEntityQuery(
    query,
    nationName,
    nationCode,
    localizedName,
    localizeNationality(nationName, 'en'),
    localizeNationality(nationName, 'es')
  );
}
