// 3-language player display name localizer (ja / en / es).
// Pure presentation-layer module; NEVER mutates saved GameWorldState, player IDs, attributes, clubs, or contracts.
import type { Language } from './translations';
import { OFFICIAL_JP_PLAYER_ROMAJI } from './officialJpPlayerRomaji';
import { romanizeKnownJapaneseEntities } from './jpEntityRomanizer';

const HAS_JP_RE = /[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff]/;
const HAS_LATIN_RE = /[A-Za-zÀ-ÖØ-öø-ÿĀ-žİıŞşĞğČčŠšŽžĐđŁł]/;

/**
 * High-profile overseas players: exact official Japanese media katakana spellings.
 * Keyed by normalized lowercase Latin name (accents preserved or stripped via fallback).
 */
const FAMOUS_LATIN_TO_KATAKANA: Record<string, string> = {
  'lamine yamal': 'ラミン・ヤマル',
  'kylian mbappé': 'キリアン・エンバペ',
  'kylian mbappe': 'キリアン・エンバペ',
  'ethan mbappé': 'イーサン・エンバペ',
  'ethan mbappe': 'イーサン・エンバペ',
  'ethan mbappé lottin': 'イーサン・エンバペ・ロッタン',
  'pedri': 'ペドリ',
  'gavi': 'ガビ',
  'jude bellingham': 'ジュード・ベリンガム',
  'vinícius júnior': 'ヴィニシウス・ジュニオール',
  'vinicius junior': 'ヴィニシウス・ジュニオール',
  'rodrygo': 'ロドリゴ',
  'erling haaland': 'アーリング・ハーランド',
  'harry kane': 'ハリー・ケイン',
  'bukayo saka': 'ブカヨ・サカ',
  'martin ødegaard': 'マルティン・ウーデゴール',
  'martin odegaard': 'マルティン・ウーデゴール',
  'declan rice': 'デクラン・ライス',
  'william saliba': 'ウィリアム・サリバ',
  'gabriel magalhães': 'ガブリエウ・マガリャンイス',
  'david raya': 'ダビド・ラヤ',
  'mohamed salah': 'モハメド・サラー',
  'virgil van dijk': 'フィルジル・ファン・ダイク',
  'alisson': 'アリソン',
  'alisson becker': 'アリソン・ベッカー',
  'trent alexander-arnold': 'トレント・アレクサンダー＝アーノルド',
  'alexis mac allister': 'アレクシス・マク・アリスター',
  'dominik szoboszlai': 'ドミニク・ソボスライ',
  'ryan gravenberch': 'ライアン・フラーフェンベルフ',
  'florian wirtz': 'フロリアン・ヴィルツ',
  'jamal musiala': 'ジャマル・ムシアラ',
  'joshua kimmich': 'ヨシュア・キミッヒ',
  'manuel neuer': 'マヌエル・ノイアー',
  'michael olise': 'ミカエル・オリーセ',
  'cole palmer': 'コール・パーマー',
  'moisés caicedo': 'モイセス・カイセド',
  'enzo fernández': 'エンソ・フェルナンデス',
  'phil foden': 'フィル・フォーデン',
  'kevin de bruyne': 'ケヴィン・デ・ブライネ',
  'rodri': 'ロドリ',
  'gianluigi donnarumma': 'ジャンルイジ・ドンナルンマ',
  'ruben dias': 'ルベン・ディアス',
  'rúben dias': 'ルベン・ディアス',
  'bernardo silva': 'ベルナルド・シウバ',
  'bruno fernandes': 'ブルーノ・フェルナンデス',
  'ousmane dembélé': 'ウスマン・デンベレ',
  'masour ousmane dembélé': 'ウスマン・デンベレ',
  'ousmane dembele': 'ウスマン・デンベレ',
  'achraf hakimi': 'アクラフ・ハキミ',
  'marquinhos': 'マルキーニョス',
  'vitinha': 'ヴィティーニャ',
  'khvicha kvaratskhelia': 'クヴィチャ・クワラツヘリア',
  'lautaro martínez': 'ラウタロ・マルティネス',
  'lautaro martinez': 'ラウタロ・マルティネス',
  'nicolò barella': 'ニコロ・バレッラ',
  'nicolo barella': 'ニコロ・バレッラ',
  'alessandro bastoni': 'アレッサンドロ・バストーニ',
  'hakan çalhanoğlu': 'ハカン・チャルハノール',
  'rafael leão': 'ラファエル・レオン',
  'theo hernández': 'テオ・エルナンデス',
  'christian pulisic': 'クリスチャン・プリシッチ',
  'robert lewandowski': 'ロベルト・レヴァンドフスキ',
  'raphinha': 'ハフィーニャ',
  'pau cubarsí': 'パウ・クバルシ',
  'frenkie de jong': 'フレンキー・デ・ヨング',
  'dani olmo': 'ダニ・オルモ',
  'fermín lópez': 'フェルミン・ロペス',
  'ferran torres': 'フェラン・トーレス',
  'jules koundé': 'ジュール・クンデ',
  'alejandro balde': 'アレハンドロ・バルデ',
  'ronald araújo': 'ロナルド・アラウホ',
  'thibaut courtois': 'ティボー・クルトワ',
  'federico valverde': 'フェデリコ・バルベルデ',
  'eduardo camavinga': 'エドゥアルド・カマヴィンガ',
  'aurélien tchouaméni': 'オーレリアン・チュアメニ',
  'antonio rüdiger': 'アントニオ・リュディガー',
  'dani carvajal': 'ダニ・カルバハル',
  'arda güler': 'アルダ・ギュレル',
  'endrick': 'エンドリッキ',
  'julián álvarez': 'フリアン・アルバレス',
  'antoine griezmann': 'アントワーヌ・グリーズマン',
  'jan oblak': 'ヤン・オブラク',
  'nico williams': 'ニコ・ウィリアムズ',
  'alejandro grimaldo': 'アレハンドロ・グリマルド',
  'martín zubimendi': 'マルティン・スビメンディ',
  'victor osimhen': 'ヴィクター・オシムヘン',
  'heung-min son': 'ソン・フンミン',
  'son heung-min': 'ソン・フンミン',
  'kang-in lee': 'イ・ガンイン',
  'lee kang-in': 'イ・ガンイン',
  'min-jae kim': 'キム・ミンジェ',
  'kim min-jae': 'キム・ミンジェ',
  'lionel messi': 'リオネル・メッシ',
  'cristiano ronaldo': 'クリスティアーノ・ロナウド',
  'neymar': 'ネイマール',
  'neymar jr': 'ネイマール',
  'luka modrić': 'ルカ・モドリッチ',
  'luka modric': 'ルカ・モドリッチ',
  'marc-andré ter stegen': 'マルク＝アンドレ・テア・シュテーゲン',
  'alexander isak': 'アレクサンデル・イサク',
  'bruno guimarães': 'ブルーノ・ギマランイス',
  'sandro tonali': 'サンドロ・トナーリ',
  'anthony gordon': 'アンソニー・ゴードン',
  'viktor gyökeres': 'ヴィクトル・ギョケレス',
  'joão neves': 'ジョアン・ネヴェス',
  'nuno mendes': 'ヌーノ・メンデス',
  'mikkel damsgaard': 'ミッケル・ダムスゴー',
  'ollie watkins': 'オリー・ワトキンス',
  'morgan rogers': 'モーガン・ロジャーズ',
  'ezri konsa': 'エズリ・コンサ',
  'christos tzolis': 'クリストス・ツォリス',
  'illan meslier': 'イラン・メリエ',
  'ethan nwaneri': 'イーサン・ヌワネリ',
  'mikey moore': 'マイキー・ムーア',
  'elliot anderson': 'エリオット・アンダーソン',
  'jérémy jacquet': 'ジェレミー・ジャケ',
  'marcus rashford': 'マーカス・ラッシュフォード',
  'matheus cunha': 'マテウス・クーニャ',
  'bryan mbeumo': 'ブライアン・エンベウモ',
  'benjamin šeško': 'ベンヤミン・シェシュコ',
  'carlos baleba': 'カルロス・バレバ',
  'joan garcía': 'ジョアン・ガルシア',
  'karim adeyemi': 'カリム・アデイェミ',
  'éric garcía': 'エリック・ガルシア',
  'eric garcía': 'エリック・ガルシア',
  'joão cancelo': 'ジョアン・カンセロ',
  'serhou guirassy': 'セール・ギラシ',
  'gregor kobel': 'グレゴール・コベル',
  'nico schlotterbeck': 'ニコ・シュロッターベック',
  'julian brandt': 'ユリアン・ブラント',
  'xavi simons': 'シャビ・シモンズ',
  'loïs openda': 'ロイス・オペンダ',
  'omar marmoush': 'オマル・マルムシュ',
  'paulo dybala': 'パウロ・ディバラ',
  'ademola lookman': 'アデモラ・ルックマン',
  'mateo retegui': 'マテオ・レテギ',
  'dušan vlahović': 'ドゥシャン・ヴラホヴィッチ',
  'teun koopmeiners': 'トゥーン・コープマイネルス',
  'kenan yıldız': 'ケナン・ユルディズ',
  'mason greenwood': 'メイソン・グリーンウッド',
  'jonathan david': 'ジョナサン・デイヴィッド',
  'emiliano martínez': 'エミリアーノ・マルティネス',
  'alvaro morata': 'アルバロ・モラタ',
  'álvaro morata': 'アルバロ・モラタ',
  'alex baena': 'アレックス・バエナ',
  'álex baena': 'アレックス・バエナ',
  'joão palhinha': 'ジョアン・パリーニャ',
  'joao palhinha': 'ジョアン・パリーニャ',
  'kyle walker': 'カイル・ウォーカー',
  'robert sánchez': 'ロベルト・サンチェス',
  'robert sanchez': 'ロベルト・サンチェス',
  'kieran trippier': 'キーラン・トリッピアー',
  'jamie vardy': 'ジェイミー・ヴァーディ',
  'mads hermansen': 'マッツ・ヘルマンセン',
  'wilfred ndidi': 'ウィルフレッド・ンディディ',
  'savinho': 'サヴィーニョ',
  'willian pacho': 'ウィリアン・パチョ',
  'fabián ruiz': 'ファビアン・ルイス',
  'fabian ruiz': 'ファビアン・ルイス',
  'denis zakaria': 'デニス・ザカリア',
  'estêvão willian': 'エステヴァン・ウィリアン',
  'estevao willian': 'エステヴァン・ウィリアン',
  'raheem sterling': 'ラヒーム・スターリング',
  'oleksandr zinchenko': 'オレクサンドル・ジンチェンコ',
  'james ward-prowse': 'ジェームズ・ウォード＝プラウズ',
  'marco asensio': 'マルコ・アセンシオ',
  'richarlison': 'リシャルリソン',
  'tijjani reijnders': 'タイアニ・ラインデルス',
  'kingsley coman': 'キングスレー・コマン',
  'rodrigo de paul': 'ロドリゴ・デ・パウル',
  'álvaro carreras': 'アルバロ・カレーラス',
  'alvaro carreras': 'アルバロ・カレーラス',
  'dodi lukébakio': 'ドディ・ルケバキオ',
  'dodi lukebakio': 'ドディ・ルケバキオ',
  'alexander nübel': 'アレクサンダー・ニューベル',
  'alexander nubel': 'アレクサンダー・ニューベル',
  'raúl jiménez': 'ラウル・ヒメネス',
  'raul jimenez': 'ラウル・ヒメネス',
  'maxence caqueret': 'マクサンス・カケレ',
  'yan couto': 'ヤン・コウト',
  'leonardo balerdi': 'レオナルド・バレルディ',
  'pape matar sarr': 'パペ・マタル・サール',
  'kamil grabara': 'カミル・グラバラ',
  'wilfried singo': 'ウィルフリード・シンゴ',
  'elye wahi': 'エリー・ワヒ',
  'moïse bombito': 'モイーズ・ボンビト',
  'moise bombito': 'モイーズ・ボンビト',
  'arthur theate': 'アルトゥール・テアテ',
  'lucas perri': 'ルーカス・ペリ',
  'johnny cardoso': 'ジョニー・カルドソ',
  'in-beom hwang': 'ファン・インボム',
  'hwang in-beom': 'ファン・インボム',
  'seko fofana': 'セコ・フォファナ',
  'josip šutalo': 'ヨシプ・シュタロ',
  'josip sutalo': 'ヨシプ・シュタロ',
  'radu drăgușin': 'ラドゥ・ドラグシン',
  'radu dragusin': 'ラドゥ・ドラグシン',
  'nicolò fagioli': 'ニコロ・ファジョーリ',
  'nicolo fagioli': 'ニコロ・ファジョーリ',
  'wilfried gnonto': 'ウィルフリード・ニョント',
  'đorđe petrović': 'ジョルジェ・ペトロヴィッチ',
  'djordje petrovic': 'ジョルジェ・ペトロヴィッチ',
  'nemanja matić': 'ネマニャ・マティッチ',
  'nemanja matic': 'ネマニャ・マティッチ',
  'jerdy schouten': 'イェルディ・スハウテン',
  'nicolas otamendi': 'ニコラス・オタメンディ',
  'nicolás otamendi': 'ニコラス・オタメンディ',
  'wojciech szczęsny': 'ヴォイチェフ・シュチェスニー',
  'wojciech szczesny': 'ヴォイチェフ・シュチェスニー',
  'szczęsny': 'シュチェスニー',
  'szczesny': 'シュチェスニー',
  'piotr zieliński': 'ピオトル・ジエリンスキ',
  'piotr zielinski': 'ピオトル・ジエリンスキ',
  'nicola zalewski': 'ニコラ・ザレフスキ',
  'jakub kiwior': 'ヤクブ・キヴィオル',
  'matty cash': 'マティ・キャッシュ',
  'jan bednarek': 'ヤン・ベドナレク',
  'sebastian szymański': 'セバスティアン・シマンスキ',
  'sebastian szymanski': 'セバスティアン・シマンスキ',
  'krzysztof piątek': 'クシシュトフ・ピョンテク',
  'krzysztof piatek': 'クシシュトフ・ピョンテク',
  'arkadiusz milik': 'アルカディウシュ・ミリク',
  'łukasz skorupski': 'ウカシュ・スコルプスキ',
  'lukasz skorupski': 'ウカシュ・スコルプスキ',
  'marcin bułka': 'マルチン・ブウカ',
  'marcin bulka': 'マルチン・ブウカ',
  'karol świderski': 'カロル・シヴィデルスキ',
  'karol swiderski': 'カロル・シヴィデルスキ',
  'kacper urbański': 'カツペル・ウルバンスキ',
  'kacper urbanski': 'カツペル・ウルバンスキ',
  'przemysław frankowski': 'プシェミスワフ・フランコフスキ',
  'przemyslaw frankowski': 'プシェミスワフ・フランコフスキ',
  'theo hernandez': 'テオ・エルナンデス',
  'ryunosuke sato': '佐藤 龍之介'
};

/**
 * Spanish display name overrides (preserving authentic Spanish diacritics).
 */
const OFFICIAL_ES_PLAYER_NAMES: Record<string, string> = {
  'vinicius junior': 'Vinícius Júnior',
  'fermin lopez': 'Fermín López',
  'martin zubimendi': 'Martín Zubimendi',
  'alvaro morata': 'Álvaro Morata',
  'alex baena': 'Álex Baena',
  'nicolas otamendi': 'Nicolás Otamendi',
  'julian alvarez': 'Julián Álvarez',
  'lautaro martinez': 'Lautaro Martínez',
  'emiliano martinez': 'Emiliano Martínez',
  'enzo fernandez': 'Enzo Fernández',
  'moises caicedo': 'Moisés Caicedo',
  'pau cubarsi': 'Pau Cubarsí',
  'ronald araujo': 'Ronald Araújo',
  'eric garcia': 'Eric García',
  'joan garcia': 'Joan García',
  'joao cancelo': 'João Cancelo',
  'joao neves': 'João Neves',
  'ruben dias': 'Rúben Dias',
  'bruno guimaraes': 'Bruno Guimarães',
  'kylian mbappe': 'Kylian Mbappé',
  'ousmane dembele': 'Ousmane Dembélé',
  'masour ousmane dembele': 'Ousmane Dembélé',
  'jules kounde': 'Jules Koundé',
  'theo hernandez': 'Theo Hernández',
  'aurelien tchouameni': 'Aurélien Tchouaméni',
  'luka modric': 'Luka Modrić',
  'dusan vlahovic': 'Dušan Vlahović',
  'martin odegaard': 'Martin Ødegaard',
  'viktor gyokeres': 'Viktor Gyökeres',
  'hakan calhanoglu': 'Hakan Çalhanoğlu',
  'arda guler': 'Arda Güler',
  'kenan yildiz': 'Kenan Yıldız',
  'benjamin sesko': 'Benjamin Šeško',
  'antonio rudiger': 'Antonio Rüdiger',
  'nicolo barella': 'Nicolò Barella',
  'rafael leao': 'Rafael Leão',
  'gabriel magalhaes': 'Gabriel Magalhães'
};

function stripAccents(s: string): string {
  return s
    .replace(/[øØ]/g, 'o')
    .replace(/[åÅ]/g, 'a')
    .replace(/[æÆ]/g, 'ae')
    .replace(/[œŒ]/g, 'oe')
    .replace(/[ß]/g, 'ss')
    .replace(/[łŁ]/g, 'l')
    .replace(/[đĐ]/g, 'd')
    .replace(/[ıİ]/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const CONS_ROW: Record<string, Record<string, string>> = {
  '':  { a: 'ア', i: 'イ', u: 'ウ', e: 'エ', o: 'オ' },
  k:   { a: 'カ', i: 'キ', u: 'ク', e: 'ケ', o: 'コ' },
  g:   { a: 'ガ', i: 'ギ', u: 'グ', e: 'ゲ', o: 'ゴ' },
  s:   { a: 'サ', i: 'シ', u: 'ス', e: 'セ', o: 'ソ' },
  z:   { a: 'ザ', i: 'ジ', u: 'ズ', e: 'ゼ', o: 'ゾ' },
  t:   { a: 'タ', i: 'ティ', u: 'トゥ', e: 'テ', o: 'ト' },
  d:   { a: 'ダ', i: 'ディ', u: 'ドゥ', e: 'デ', o: 'ド' },
  n:   { a: 'ナ', i: 'ニ', u: 'ヌ', e: 'ネ', o: 'ノ' },
  h:   { a: 'ハ', i: 'ヒ', u: 'フ', e: 'ヘ', o: 'ホ' },
  f:   { a: 'ファ', i: 'フィ', u: 'フ', e: 'フェ', o: 'フォ' },
  b:   { a: 'バ', i: 'ビ', u: 'ブ', e: 'ベ', o: 'ボ' },
  p:   { a: 'パ', i: 'ピ', u: 'プ', e: 'ペ', o: 'ポ' },
  m:   { a: 'マ', i: 'ミ', u: 'ム', e: 'メ', o: 'モ' },
  y:   { a: 'ヤ', i: 'イ', u: 'ユ', e: 'イェ', o: 'ヨ' },
  r:   { a: 'ラ', i: 'リ', u: 'ル', e: 'レ', o: 'ロ' },
  l:   { a: 'ラ', i: 'リ', u: 'ル', e: 'レ', o: 'ロ' },
  w:   { a: 'ワ', i: 'ウィ', u: 'ウ', e: 'ウェ', o: 'ウォ' },
  v:   { a: 'ヴァ', i: 'ヴィ', u: 'ヴ', e: 'ヴェ', o: 'ヴォ' },
  j:   { a: 'ジャ', i: 'ジ', u: 'ジュ', e: 'ジェ', o: 'ジョ' },
  sh:  { a: 'シャ', i: 'シ', u: 'シュ', e: 'シェ', o: 'ショ' },
  ch:  { a: 'チャ', i: 'チ', u: 'チュ', e: 'チェ', o: 'チョ' },
  zh:  { a: 'ジャ', i: 'ジ', u: 'ジュ', e: 'ジェ', o: 'ジョ' },
  ts:  { a: 'ツァ', i: 'ツィ', u: 'ツ', e: 'ツェ', o: 'ツォ' },
  qu:  { a: 'クァ', i: 'クィ', u: 'ク', e: 'クェ', o: 'クォ' },
  ny:  { a: 'ニャ', i: 'ニ', u: 'ニュ', e: 'ニェ', o: 'ニョ' },
  th:  { a: 'サ', i: 'シ', u: 'ス', e: 'セ', o: 'ソ' }
};

const CODA_KANA: Record<string, string> = {
  k: 'ク', c: 'ク', g: 'グ', s: 'ス', x: 'クス', z: 'ズ',
  t: 'ト', d: 'ド', n: 'ン', m: 'ム', b: 'ブ', p: 'プ',
  f: 'フ', v: 'ヴ', l: 'ル', r: 'ル', h: 'フ', w: 'ウ',
  y: 'イ', j: 'ジ', q: 'ク', sh: 'シュ', ch: 'ッチ', th: 'ス', zh: 'ジュ', ts: 'ツ'
};

function latinTokenToKatakana(rawToken: string): string {
  if (!rawToken) return '';
  if (/^\d+$/.test(rawToken)) return rawToken;
  // Special abbreviations like "Jr.", "II", "III"
  const lowRaw = rawToken.toLowerCase().replace(/\./g, '');
  if (lowRaw === 'jr') return 'ジュニオール';
  if (lowRaw === 'sr') return 'シニア';
  if (lowRaw === 'ii') return '2世';
  if (lowRaw === 'iii') return '3世';

  const w = stripAccents(rawToken).replace(/[^a-z]/g, '');
  if (!w) return '';

  // Preprocess common European (incl. Polish/German/French) clusters cleanly
  let s = w
    .replace(/szcz/g, 'shch')
    .replace(/tsch/g, 'ch')
    .replace(/sch/g, 'sh')
    .replace(/sz/g, 'sh')
    .replace(/cz/g, 'ch')
    .replace(/rz/g, 'zh')
    .replace(/dz/g, 'z')
    .replace(/ck/g, 'k')
    .replace(/ph/g, 'f')
    .replace(/gh/g, 'g')
    .replace(/kh/g, 'k')
    .replace(/wh/g, 'w')
    .replace(/dj/g, 'j')
    .replace(/ci(?=[aeou])/g, 'ch')
    .replace(/cie/g, 'che')
    .replace(/shch/g, 'shuch')
    .replace(/tion$/g, 'shon')
    .replace(/sion$/g, 'zhon')
    .replace(/que$/g, 'k')
    .replace(/gue$/g, 'g')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/ea/g, 'i')
    .replace(/sny$/g, 'sni')
    .replace(/ski$/g, 'suki')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/x/g, 'ks');

  // Preserve ñ -> ny before stripping accents? Handled if rawToken had ñ
  if (rawToken.toLowerCase().includes('ñ')) {
    const withNy = rawToken
      .replace(/ñ/gi, 'ny')
      .replace(/[øØ]/g, 'o')
      .replace(/[åÅ]/g, 'a')
      .replace(/[æÆ]/g, 'ae')
      .replace(/[œŒ]/g, 'oe')
      .replace(/[ß]/g, 'ss')
      .replace(/[łŁ]/g, 'l')
      .replace(/[đĐ]/g, 'd')
      .replace(/[ıİ]/g, 'i')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z]/g, '');
    if (withNy) s = withNy;
  }

  let out = '';
  let i = 0;
  const isVowel = (ch: string) => ch === 'a' || ch === 'e' || ch === 'i' || ch === 'o' || ch === 'u';

  while (i < s.length) {
    // Double consonant -> geminate ッ (except ll/nn/mm/rr/ss/ff)
    if (i + 1 < s.length && s[i] === s[i + 1] && !isVowel(s[i])) {
      if (s[i] === 'l' || s[i] === 'r' || s[i] === 's' || s[i] === 'f' || s[i] === 'z') {
        i += 1;
        continue;
      }
      if (s[i] === 'n' || s[i] === 'm') {
        out += 'ン';
        i += 1;
        continue;
      }
      out += 'ッ';
      i += 1;
      continue;
    }

    // Standalone vowel
    if (isVowel(s[i])) {
      out += CONS_ROW[''][s[i]];
      i += 1;
      continue;
    }

    // Consonant digraphs
    const two = s.slice(i, i + 2);
    let cons = '';
    if (two === 'sh' || two === 'ch' || two === 'zh' || two === 'ts' || two === 'qu' || two === 'ny' || two === 'th') {
      cons = two;
      i += 2;
    } else {
      cons = s[i];
      i += 1;
    }

    // Followed by a vowel?
    if (i < s.length && isVowel(s[i])) {
      const row = CONS_ROW[cons] || CONS_ROW[''];
      out += row[s[i]] || '';
      i += 1;
      continue;
    }

    // Trailing or pre-consonantal coda
    if (cons === 'n' || cons === 'm') {
      if (i >= s.length || (!isVowel(s[i]) && s[i] !== 'y')) {
        out += 'ン';
        continue;
      }
    }
    if (cons === 'r' && i >= s.length) {
      out += 'ー';
      continue;
    }
    out += CODA_KANA[cons] || '';
  }

  return out || 'ー';
}

/**
 * Deterministic Latin -> Katakana converter ensuring 0 Latin-only player names remain in `ja` mode.
 */
export function transliterateLatinToKatakana(name: string): string {
  if (!name) return name;
  const trimmed = name.trim();
  const low = trimmed.toLowerCase();
  if (FAMOUS_LATIN_TO_KATAKANA[low]) return FAMOUS_LATIN_TO_KATAKANA[low];
  const stripped = stripAccents(trimmed);
  if (FAMOUS_LATIN_TO_KATAKANA[stripped]) return FAMOUS_LATIN_TO_KATAKANA[stripped];

  // Split by spaces / hyphens while joining words cleanly with ・
  const parts = trimmed.split(/[\s]+/).filter(Boolean);
  const converted = parts.map(part => {
    if (part.includes('-')) {
      return part.split('-').filter(Boolean).map(latinTokenToKatakana).join('・');
    }
    if (part.includes("'")) {
      return part.split("'").filter(Boolean).map(latinTokenToKatakana).join('');
    }
    return latinTokenToKatakana(part);
  }).filter(Boolean);

  return converted.join('・') || trimmed;
}

const EUROPEAN_LEAGUE_KEYS = new Set<string>([
  'premier-league',
  'championship',
  'laliga',
  'segunda-division',
  'bundesliga',
  '2-bundesliga',
  'serie-a',
  'serie-b',
  'ligue-1',
  'ligue-2',
  'super-lig',
  'primeira-liga',
  'eredivisie',
  'pro-league',
  'uefa-tournament'
]);

const J_LEAGUE_KEYS = new Set<string>([
  'j1-league',
  'j2-league',
  'j3-league'
]);

interface PlayerRegistryLike {
  name?: string;
  clubId?: string;
}

interface ClubRegistryLike {
  id?: string;
  league?: string;
}

let registryVersion = 0;
let lastPlayersRef: unknown = null;
let lastClubsRef: unknown = null;
let lastRegistryFingerprint = '';

const playerNameLeagueMode = new Map<string, 'en' | 'ja'>();
const euroProseReplaceMap = new Map<string, string>();
let euroProseReplaceRegex: RegExp | null = null;
let euroProseEntriesCount = 0;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function splitBilingualParts(trimmed: string): { jpPart: string; enPart: string } | null {
  const parenJpLatin = trimmed.match(/^([\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff々ー・\s]+?)\s*[（(]([A-Za-zÀ-ÿĀ-žİıŞşĞğČčŠšŽžĐđŁł0-9.'\-\s]+?)[）)]$/);
  if (parenJpLatin) {
    return { jpPart: parenJpLatin[1].trim(), enPart: parenJpLatin[2].trim() };
  }
  const parenLatinJp = trimmed.match(/^([A-Za-zÀ-ÿĀ-žİıŞşĞğČčŠšŽžĐđŁł0-9.'\-\s]+?)\s*[（(]([\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff々ー・\s]+?)[）)]$/);
  if (parenLatinJp) {
    return { jpPart: parenLatinJp[2].trim(), enPart: parenLatinJp[1].trim() };
  }
  return null;
}

function resolveEnglishPlayerName(trimmed: string): string {
  if (trimmed.includes('未確認')) {
    return localizePlaceholder(trimmed, 'en');
  }
  const bilingual = splitBilingualParts(trimmed);
  if (bilingual) {
    return bilingual.enPart;
  }
  const hasJp = HAS_JP_RE.test(trimmed);
  const hasLatin = HAS_LATIN_RE.test(trimmed);
  if (hasJp && !hasLatin) {
    const normalizedSp = trimmed.replace(/\s+/g, ' ');
    const official = OFFICIAL_JP_PLAYER_ROMAJI[normalizedSp] || OFFICIAL_JP_PLAYER_ROMAJI[trimmed];
    if (official) return official;
    const rom = romanizeKnownJapaneseEntities(normalizedSp)
      .replace(/Jyunpei/g, 'Junpei')
      .replace(/jyunpei/g, 'junpei')
      .replace(/[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return rom || trimmed;
  }
  if (hasLatin && !hasJp) {
    return trimmed;
  }
  return romanizeKnownJapaneseEntities(trimmed)
    .replace(/[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff]/g, '')
    .replace(/\s+/g, ' ')
    .trim() || trimmed;
}

function resolveNameModeFromRegistry(trimmed: string): 'en' | 'ja' | null {
  if (playerNameLeagueMode.size === 0) return null;
  const low = trimmed.toLowerCase();
  const direct = playerNameLeagueMode.get(low);
  if (direct) return direct;
  const stripped = stripAccents(trimmed);
  if (stripped && stripped !== low) {
    const byStripped = playerNameLeagueMode.get(stripped);
    if (byStripped) return byStripped;
  }
  const bilingual = splitBilingualParts(trimmed);
  if (bilingual) {
    const byEn = playerNameLeagueMode.get(bilingual.enPart.toLowerCase()) || playerNameLeagueMode.get(stripAccents(bilingual.enPart));
    if (byEn) return byEn;
    const byJp = playerNameLeagueMode.get(bilingual.jpPart.toLowerCase());
    if (byJp) return byJp;
  }
  return null;
}

/**
 * Synchronizes the presentation-only player-to-league display registry from the current world state.
 * NEVER mutates GameWorldState. Calling after transfers, day advances, or save/load immediately flips
 * display names between English (European leagues) and Japanese (J1/J2/J3) in Japanese UI mode.
 */
export function syncPlayerLeagueDisplayRegistry(
  players: Record<string, PlayerRegistryLike> | PlayerRegistryLike[] | undefined | null,
  clubs: Record<string, ClubRegistryLike> | ClubRegistryLike[] | undefined | null,
  fingerprintExtra = '',
  force = false
): void {
  if (!players || !clubs) return;
  if (!force && players === lastPlayersRef && clubs === lastClubsRef && fingerprintExtra === lastRegistryFingerprint) {
    return;
  }
  lastPlayersRef = players;
  lastClubsRef = clubs;
  lastRegistryFingerprint = fingerprintExtra;

  const clubLeagueMap = new Map<string, string>();
  const clubList = Array.isArray(clubs) ? clubs : Object.values(clubs);
  for (const c of clubList) {
    if (c && c.id && c.league) {
      clubLeagueMap.set(c.id, String(c.league));
    }
  }

  playerNameLeagueMode.clear();
  euroProseReplaceMap.clear();
  const nextEuroKataSet = new Set<string>();
  const euroProseCandidates: Array<[string, string]> = [];

  const registerKey = (key: string, mode: 'en' | 'ja') => {
    if (!key) return;
    const low = key.toLowerCase();
    playerNameLeagueMode.set(low, mode);
    const stripped = stripAccents(key);
    if (stripped && stripped !== low) {
      playerNameLeagueMode.set(stripped, mode);
    }
  };

  const registerProseAlias = (jpOrFull: string, enDisplay: string) => {
    const clean = jpOrFull.trim();
    if (!clean || clean.length < 2 || !enDisplay) return;
    if (!euroProseReplaceMap.has(clean)) {
      euroProseReplaceMap.set(clean, enDisplay);
      euroProseCandidates.push([clean, enDisplay]);
    }
  };

  const playerList = Array.isArray(players) ? players : Object.values(players);
  for (const p of playerList) {
    if (!p || !p.name || !p.clubId) continue;
    const league = clubLeagueMap.get(p.clubId);
    if (!league) continue;
    const mode: 'en' | 'ja' | null = EUROPEAN_LEAGUE_KEYS.has(league)
      ? 'en'
      : J_LEAGUE_KEYS.has(league)
        ? 'ja'
        : null;
    if (!mode) continue;

    const trimmed = p.name.trim();
    if (!trimmed) continue;

    registerKey(trimmed, mode);
    const bilingual = splitBilingualParts(trimmed);
    if (bilingual) {
      registerKey(bilingual.enPart, mode);
      registerKey(bilingual.jpPart, mode);
    }

    if (mode === 'en') {
      const enDisplay = resolveEnglishPlayerName(trimmed);
      if (enDisplay && !HAS_JP_RE.test(enDisplay)) {
        // Register bilingual and Japanese raw names so news/commentary prose in ja mode uses English too.
        if (HAS_JP_RE.test(trimmed)) {
          registerProseAlias(trimmed, enDisplay);
          if (bilingual && !trimmed.includes('未確認')) {
            registerProseAlias(bilingual.jpPart, enDisplay);
            const compactJp = bilingual.jpPart.replace(/\s+/g, '');
            if (compactJp.length >= 3) {
              registerProseAlias(compactJp, enDisplay);
            }
          } else if (!trimmed.includes('未確認')) {
            const compactJp = trimmed.replace(/\s+/g, '');
            if (compactJp.length >= 3) {
              registerProseAlias(compactJp, enDisplay);
            }
          }
        } else {
          // Pure Latin European player: also replace their famous katakana alias in ja prose if present.
          const lowEn = enDisplay.toLowerCase();
          const strippedEn = stripAccents(enDisplay);
          const knownKata = FAMOUS_LATIN_TO_KATAKANA[lowEn] || FAMOUS_LATIN_TO_KATAKANA[strippedEn];
          if (knownKata && !nextEuroKataSet.has(knownKata)) {
            nextEuroKataSet.add(knownKata);
            registerProseAlias(knownKata, enDisplay);
          }
        }
      }
    }
  }

  // Sort longest first so bilingual full forms match before bare JP parts.
  euroProseCandidates.sort((a, b) => b[0].length - a[0].length);
  euroProseEntriesCount = euroProseCandidates.length;
  if (euroProseEntriesCount > 0) {
    euroProseReplaceRegex = new RegExp(
      euroProseCandidates.map(([k]) => escapeRegExp(k)).join('|'),
      'g'
    );
  } else {
    euroProseReplaceRegex = null;
  }

  registryVersion += 1;
}

/**
 * Presentation-only helper for Japanese prose (news headlines/bodies, commentary, alerts).
 * Replaces ONLY registered European-league players' bilingual/JP/known-katakana names with English,
 * leaving J-League player names and all surrounding Japanese copy untouched.
 */
export function localizeEuropeanNamesInJaText(text: string): string {
  if (!text || !euroProseReplaceRegex || euroProseEntriesCount === 0) return text;
  if (!HAS_JP_RE.test(text)) return text;
  return text.replace(euroProseReplaceRegex, (match) => euroProseReplaceMap.get(match) || match);
}

export function getPlayerLeagueDisplayRegistryVersion(): number {
  return registryVersion;
}

/**
 * Returns additional search variants (including katakana transliteration of the English name)
 * so cross-script searches like "Yamal" and "ヤマル" always hit the same player.
 */
export function getPlayerSearchVariants(rawName: string | undefined | null): string[] {
  if (!rawName) return [];
  const trimmed = rawName.trim();
  if (!trimmed) return [];
  const out: string[] = [trimmed];
  const enDisplay = resolveEnglishPlayerName(trimmed);
  if (enDisplay && enDisplay !== trimmed) {
    out.push(enDisplay);
  }
  const hasLatin = enDisplay && HAS_LATIN_RE.test(enDisplay) && !HAS_JP_RE.test(enDisplay);
  if (hasLatin) {
    const kata = transliterateLatinToKatakana(enDisplay);
    if (kata && kata !== enDisplay) {
      out.push(kata);
    }
    const stripped = stripAccents(enDisplay);
    if (stripped && stripped !== enDisplay.toLowerCase()) {
      out.push(stripped);
    }
  }
  return out;
}

const DISPLAY_CACHE = new Map<string, string>();
const MAX_CACHE_SIZE = 30000;

function cacheSet(key: string, val: string): string {
  if (DISPLAY_CACHE.size > MAX_CACHE_SIZE) {
    DISPLAY_CACHE.clear();
  }
  DISPLAY_CACHE.set(key, val);
  return val;
}

function localizePlaceholder(raw: string, lang: Language): string {
  if (lang === 'ja') {
    return raw;
  }
  return raw
    .replace(/\[未確認・U21枠\]/g, lang === 'en' ? '[Unscouted U21]' : '[Sin otear Sub-21]')
    .replace(/\[未確認・U21\]/g, lang === 'en' ? '[Unscouted U21]' : '[Sin otear Sub-21]')
    .replace(/未確認/g, lang === 'en' ? 'Unscouted' : 'Sin otear')
    .replace(/・/g, ' · ')
    .replace(/[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff]+/g, '');
}

/**
 * Primary presentation-layer player name resolver for ja / en / es.
 * - ja: European-league players (incl. Japanese players in Europe) in English / original Latin spelling
 *       with accents preserved; J1/J2/J3 players remain in Japanese (kanji/katakana).
 * - en: Official J-League romaji ("Given Surname") or original Latin spelling (0 JP chars left).
 * - es: Official Spanish accented spelling when available, else official romaji / original Latin (0 JP chars left).
 */
export function getLocalizedPlayerName(
  rawName: string | undefined | null,
  lang: Language,
  hintLeague?: string
): string {
  if (!rawName) return '';
  const trimmed = rawName.trim();
  if (!trimmed) return '';

  const cacheKey = `${lang}|${registryVersion}|${hintLeague || ''}|${trimmed}`;
  const cached = DISPLAY_CACHE.get(cacheKey);
  if (cached !== undefined) return cached;

  // In Japanese UI mode, European-league players always display in English / original Latin spelling.
  if (lang === 'ja') {
    let mode: 'en' | 'ja' | null = null;
    if (hintLeague) {
      if (EUROPEAN_LEAGUE_KEYS.has(hintLeague)) mode = 'en';
      else if (J_LEAGUE_KEYS.has(hintLeague)) mode = 'ja';
    }
    if (!mode) {
      mode = resolveNameModeFromRegistry(trimmed);
    }
    if (mode === 'en') {
      return cacheSet(cacheKey, resolveEnglishPlayerName(trimmed));
    }
  }

  // Placeholder youth / unscouted labels
  if (trimmed.includes('未確認')) {
    return cacheSet(cacheKey, localizePlaceholder(trimmed, lang));
  }

  // Bilingual format: "日本語 (Latin)" or "Latin (日本語)"
  const bilingual = splitBilingualParts(trimmed);
  if (bilingual) {
    if (lang === 'ja') {
      return cacheSet(cacheKey, bilingual.jpPart);
    }
    if (lang === 'es') {
      const esKey = stripAccents(bilingual.enPart);
      return cacheSet(cacheKey, OFFICIAL_ES_PLAYER_NAMES[esKey] || bilingual.enPart);
    }
    return cacheSet(cacheKey, bilingual.enPart);
  }

  const hasJp = HAS_JP_RE.test(trimmed);
  const hasLatin = HAS_LATIN_RE.test(trimmed);

  // Case 1: Pure Japanese name (kanji / hiragana / katakana)
  if (hasJp && !hasLatin) {
    if (lang === 'ja') {
      return cacheSet(cacheKey, trimmed);
    }
    const normalizedSp = trimmed.replace(/\s+/g, ' ');
    const official = OFFICIAL_JP_PLAYER_ROMAJI[normalizedSp] || OFFICIAL_JP_PLAYER_ROMAJI[trimmed];
    if (official) {
      return cacheSet(cacheKey, official);
    }
    const rom = romanizeKnownJapaneseEntities(normalizedSp)
      .replace(/Jyunpei/g, 'Junpei')
      .replace(/jyunpei/g, 'junpei')
      .replace(/[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return cacheSet(cacheKey, rom || trimmed);
  }

  // Case 2: Pure Latin / European name
  if (hasLatin && !hasJp) {
    if (lang === 'ja') {
      return cacheSet(cacheKey, transliterateLatinToKatakana(trimmed));
    }
    if (lang === 'es') {
      const esKey = stripAccents(trimmed);
      return cacheSet(cacheKey, OFFICIAL_ES_PLAYER_NAMES[esKey] || trimmed);
    }
    return cacheSet(cacheKey, trimmed);
  }

  // Case 3: Mixed non-paren string (e.g., "K. Mbappé" or rare mixed script)
  if (lang === 'ja') {
    const replaced = trimmed.replace(/[A-Za-zÀ-ÿĀ-žİıŞşĞğČčŠšŽžĐđŁł]+(?:['\-][A-Za-zÀ-ÿĀ-žİıŞşĞğČčŠšŽžĐđŁł]+)*/g, m => latinTokenToKatakana(m));
    return cacheSet(cacheKey, replaced);
  }
  const rom = romanizeKnownJapaneseEntities(trimmed)
    .replace(/[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (lang === 'es') {
    const esKey = stripAccents(rom);
    return cacheSet(cacheKey, OFFICIAL_ES_PLAYER_NAMES[esKey] || rom);
  }
  return cacheSet(cacheKey, rom);
}

/**
 * Cross-language player search matcher.
 * Matches query against raw name, Japanese, English, Spanish display names,
 * and katakana transliteration so searching "Yamal" and "ヤマル" (or "Maeda" and "前田") both hit the same player.
 */
export function playerMatchesSearchQuery(rawName: string | undefined | null, query: string): boolean {
  if (!query || !query.trim()) return true;
  if (!rawName) return false;
  const q = stripAccents(query).replace(/\s+/g, '');
  const qRaw = query.trim().toLowerCase().replace(/\s+/g, '');
  if (!q && !qRaw) return true;

  const candidates = [
    rawName,
    getLocalizedPlayerName(rawName, 'ja'),
    getLocalizedPlayerName(rawName, 'en'),
    getLocalizedPlayerName(rawName, 'es'),
    ...getPlayerSearchVariants(rawName)
  ];
  for (const c of candidates) {
    if (!c) continue;
    const cLow = c.toLowerCase().replace(/\s+/g, '');
    if (qRaw && cLow.includes(qRaw)) return true;
    const cNorm = stripAccents(c).replace(/\s+/g, '');
    if (q && cNorm.includes(q)) return true;
  }
  return false;
}

