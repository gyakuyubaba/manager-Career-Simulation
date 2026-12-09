import type { Language } from './translations';
import { translateEngineProse, translateExactEngineProse } from './engineProseTranslator';
import { romanizeKnownJapaneseEntities, romanizeClubsAndBilingualNames, looksLikeStandaloneJpName } from './jpEntityRomanizer';

type LocalizedTuple = { en: string; es: string };

const SLUG_COMPETITION_DICT: Record<string, { ja: string; en: string; es: string }> = {
  'premier-league': { ja: 'プレミアリーグ', en: 'Premier League', es: 'Premier League' },
  'championship': { ja: 'EFLチャンピオンシップ', en: 'EFL Championship', es: 'EFL Championship' },
  'laliga': { ja: 'ラ・リーガ', en: 'La Liga', es: 'LaLiga' },
  'segunda-division': { ja: 'セグンダ・ディビシオン', en: 'Segunda División', es: 'Segunda División' },
  'bundesliga': { ja: 'ブンデスリーガ', en: 'Bundesliga', es: 'Bundesliga' },
  '2-bundesliga': { ja: '2. ブンデスリーガ', en: '2. Bundesliga', es: '2. Bundesliga' },
  'serie-a': { ja: 'セリエA', en: 'Serie A', es: 'Serie A' },
  'serie-b': { ja: 'セリエB', en: 'Serie B', es: 'Serie B' },
  'ligue-1': { ja: 'リーグ・アン', en: 'Ligue 1', es: 'Ligue 1' },
  'ligue-2': { ja: 'リーグ・ドゥ', en: 'Ligue 2', es: 'Ligue 2' },
  'j1-league': { ja: '明治安田J1リーグ', en: 'Meiji Yasuda J1 League', es: 'Meiji Yasuda J1 League' },
  'j2-league': { ja: '明治安田J2リーグ', en: 'Meiji Yasuda J2 League', es: 'Meiji Yasuda J2 League' },
  'j3-league': { ja: '明治安田J3リーグ', en: 'Meiji Yasuda J3 League', es: 'Meiji Yasuda J3 League' },
  'super-lig': { ja: 'スュペル・リグ', en: 'Süper Lig', es: 'Süper Lig' },
  'primeira-liga': { ja: 'リーガ・ポルトガル', en: 'Liga Portugal', es: 'Liga Portugal' },
  'eredivisie': { ja: 'エールディヴィジ', en: 'Eredivisie', es: 'Eredivisie' },
  'pro-league': { ja: 'ベルギー・プロ・リーグ', en: 'Belgian Pro League', es: 'Pro League Belga' },
  'ucl': { ja: 'UEFAチャンピオンズリーグ', en: 'UEFA Champions League', es: 'UEFA Champions League' },
  'uel': { ja: 'UEFAヨーロッパリーグ', en: 'UEFA Europa League', es: 'UEFA Europa League' },
  'uecl': { ja: 'UEFAカンファレンスリーグ', en: 'UEFA Conference League', es: 'UEFA Conference League' },
  'acl-elite': { ja: 'AFCチャンピオンズリーグエリート', en: 'AFC Champions League Elite', es: 'AFC Champions League Elite' },
  'acl': { ja: 'AFCチャンピオンズリーグ', en: 'AFC Champions League', es: 'AFC Champions League' },
  'club-world-cup': { ja: 'FIFAクラブワールドカップ', en: 'FIFA Club World Cup', es: 'Mundial de Clubes FIFA' },
  'fa-cup': { ja: 'FAカップ', en: 'FA Cup', es: 'FA Cup' },
  'carabao-cup': { ja: 'カラバオ・カップ', en: 'Carabao Cup', es: 'Carabao Cup' },
  'copa-del-rey': { ja: 'コパ・デル・レイ', en: 'Copa del Rey', es: 'Copa del Rey' },
  'dfb-pokal': { ja: 'DFBポカール', en: 'DFB-Pokal', es: 'DFB-Pokal' },
  'coppa-italia': { ja: 'コッパ・イタリア', en: 'Coppa Italia', es: 'Coppa Italia' },
  'coupe-de-france': { ja: 'クープ・ドゥ・フランス', en: 'Coupe de France', es: 'Coupe de France' },
  'super-cup': { ja: 'スーパーカップ', en: 'Super Cup', es: 'Supercopa' },
  'levain-cup': { ja: 'ルヴァンカップ', en: 'J.League YBC Levain Cup', es: 'Copa Levain' },
  'emperors-cup': { ja: '天皇杯', en: "Emperor's Cup", es: 'Copa del Emperador' },
  'turkey-cup': { ja: 'テュルキエ・クパス', en: 'Turkish Cup', es: 'Copa de Turquía' },
  'taca-de-portugal': { ja: 'タッサ・デ・ポルトガル', en: 'Taça de Portugal', es: 'Taça de Portugal' },
  'knvb-beker': { ja: 'KNVBベーカー', en: 'KNVB Cup', es: 'Copa KNVB' },
  'belgian-cup': { ja: 'ベルギー・カップ', en: 'Belgian Cup', es: 'Copa de Bélgica' },
  'pre-season': { ja: 'プレシーズン', en: 'Pre-Season', es: 'Pretemporada' },
  'international_friendly': { ja: '国際親善試合', en: 'International Friendly', es: 'Amistoso Internacional' },
  'world_cup': { ja: 'FIFAワールドカップ', en: 'FIFA World Cup', es: 'Copa Mundial de la FIFA' },
  'continental_cup': { ja: '大陸選手権', en: 'Continental Championship', es: 'Campeonato Continental' }
};

// ============================================================================
// 1. COMPETITIONS, LEAGUES, CUPS & AWARDS
// ============================================================================
const COMPETITION_DICT: Record<string, LocalizedTuple> = {
  '明治安田J1百年構想リーグ': { en: 'Meiji Yasuda J1 Centennial Vision League', es: 'Liga J1 Visión Centenario' },
  'J1百年構想リーグ': { en: 'J1 Centennial Vision League', es: 'Liga J1 Visión Centenario' },
  '明治安田J1リーグ': { en: 'Meiji Yasuda J1 League', es: 'Meiji Yasuda J1 League' },
  '明治安田J2リーグ': { en: 'Meiji Yasuda J2 League', es: 'Meiji Yasuda J2 League' },
  '明治安田J3リーグ': { en: 'Meiji Yasuda J3 League', es: 'Meiji Yasuda J3 League' },
  'J1リーグ': { en: 'J1 League', es: 'J1 League' },
  'J2リーグ': { en: 'J2 League', es: 'J2 League' },
  'J3リーグ': { en: 'J3 League', es: 'J3 League' },
  'プレミアリーグ': { en: 'Premier League', es: 'Premier League' },
  'EFLチャンピオンシップ': { en: 'EFL Championship', es: 'EFL Championship' },
  'チャンピオンシップ': { en: 'Championship', es: 'Championship' },
  'ラ・リーガ': { en: 'La Liga', es: 'LaLiga' },
  'セグンダ・ディビシオン': { en: 'Segunda División', es: 'Segunda División' },
  'ブンデスリーガ': { en: 'Bundesliga', es: 'Bundesliga' },
  '2. ブンデスリーガ': { en: '2. Bundesliga', es: '2. Bundesliga' },
  '2.ブンデスリーガ': { en: '2. Bundesliga', es: '2. Bundesliga' },
  'セリエA': { en: 'Serie A', es: 'Serie A' },
  'セリエB': { en: 'Serie B', es: 'Serie B' },
  'リーグ・アン': { en: 'Ligue 1', es: 'Ligue 1' },
  'リーグ・ドゥ': { en: 'Ligue 2', es: 'Ligue 2' },
  'スュペル・リグ': { en: 'Süper Lig', es: 'Süper Lig' },
  'リーガ・ポルトガル': { en: 'Liga Portugal', es: 'Liga Portugal' },
  'プリメイラ・リーガ': { en: 'Primeira Liga', es: 'Primeira Liga' },
  'エールディヴィジ': { en: 'Eredivisie', es: 'Eredivisie' },
  'ベルギー・プロ・リーグ': { en: 'Belgian Pro League', es: 'Pro League Belga' },
  'ジュピラー・プロ・リーグ': { en: 'Jupiler Pro League', es: 'Jupiler Pro League' },
  'UEFAチャンピオンズリーグ': { en: 'UEFA Champions League', es: 'UEFA Champions League' },
  'UEFAヨーロッパリーグ': { en: 'UEFA Europa League', es: 'UEFA Europa League' },
  'UEFAカンファレンスリーグ': { en: 'UEFA Conference League', es: 'UEFA Conference League' },
  'AFCチャンピオンズリーグエリート': { en: 'AFC Champions League Elite', es: 'AFC Champions League Elite' },
  'AFCチャンピオンズリーグ': { en: 'AFC Champions League', es: 'AFC Champions League' },
  'FIFAクラブワールドカップ': { en: 'FIFA Club World Cup', es: 'Mundial de Clubes de la FIFA' },
  '天皇杯': { en: "Emperor's Cup", es: 'Copa del Emperador' },
  '天皇杯 JFA 全日本サッカー選手権大会': { en: "Emperor's Cup", es: 'Copa del Emperador' },
  'ルヴァンカップ': { en: 'J.League YBC Levain Cup', es: 'Copa J.League Levain' },
  'ルヴァン杯': { en: 'J.League YBC Levain Cup', es: 'Copa Levain' },
  'Jリーグカップ': { en: 'J.League Cup', es: 'Copa J.League' },
  'カラバオ・カップ': { en: 'Carabao Cup', es: 'Carabao Cup' },
  'FAカップ': { en: 'FA Cup', es: 'FA Cup' },
  'EFLカップ': { en: 'EFL Cup', es: 'EFL Cup' },
  'コパ・デル・レイ': { en: 'Copa del Rey', es: 'Copa del Rey' },
  'DFBポカール': { en: 'DFB-Pokal', es: 'DFB-Pokal' },
  'コッパ・イタリア': { en: 'Coppa Italia', es: 'Coppa Italia' },
  'クープ・ドゥ・フランス': { en: 'Coupe de France', es: 'Coupe de France' },
  'KNVBベーカー': { en: 'KNVB Cup', es: 'Copa KNVB' },
  'タッサ・デ・ポルトガル': { en: 'Taça de Portugal', es: 'Taça de Portugal' },
  'テュルキエ・クパス': { en: 'Turkish Cup', es: 'Copa de Turquía' },
  'ベルギー・カップ': { en: 'Belgian Cup', es: 'Copa de Bélgica' },
  'FIFAワールドカップ': { en: 'FIFA World Cup', es: 'Copa Mundial de la FIFA' },
  'UEFAユーロ': { en: 'UEFA Euro', es: 'Eurocopa de la UEFA' },
  'UEFA欧州選手権': { en: 'UEFA Euro', es: 'Eurocopa de la UEFA' },
  'コパ・アメリカ': { en: 'Copa América', es: 'Copa América' },
  'AFCアジアカップ': { en: 'AFC Asian Cup', es: 'Copa Asiática de la AFC' },
  'AFCON': { en: 'Africa Cup of Nations', es: 'Copa Africana de Naciones' },
  'アフリカネイションズカップ': { en: 'Africa Cup of Nations', es: 'Copa Africana de Naciones' },
  '国際親善試合': { en: 'International Friendly', es: 'Amistoso Internacional' },
  '親善試合': { en: 'Friendly Match', es: 'Partido Amistoso' },
  'プレシーズン親善試合': { en: 'Pre-Season Friendly', es: 'Amistoso de Pretemporada' },
  'プレシーズン・サマーツアー': { en: 'Pre-Season Summer Tour', es: 'Gira de Verano de Pretemporada' },
  'プレシーズン': { en: 'Pre-Season', es: 'Pretemporada' },
  'サマーツアー': { en: 'Summer Tour', es: 'Gira de Verano' },
  'ワールドカップ予選': { en: 'World Cup Qualifiers', es: 'Clasificatorias al Mundial' },
  'W杯予選': { en: 'World Cup Qualifiers', es: 'Clasificatorias al Mundial' },
  '大陸予選': { en: 'Continental Qualifiers', es: 'Clasificatorias Continentales' },
  'バロンドール': { en: "Ballon d'Or", es: 'Balón de Oro' },
  '得点王': { en: 'Golden Boot', es: 'Bota de Oro' },
  'アシスト王': { en: 'Playmaker Award', es: 'Máximo Asistente' },
  '年間最優秀選手': { en: 'Player of the Year', es: 'Jugador del Año' },
  '月間最優秀監督': { en: 'Manager of the Month', es: 'Entrenador del Mes' },
  '年間最優秀監督': { en: 'Manager of the Year', es: 'Entrenador del Año' },
  'ベストイレブン': { en: 'Team of the Season', es: 'Once Ideal de la Temporada' },
  '世界年間最優秀選手賞': { en: "Ballon d'Or", es: 'Balón de Oro' }
};

// ============================================================================
// 2. NATIONALITIES
// ============================================================================
const NATIONALITY_DICT: Record<string, LocalizedTuple> = {
  '日本': { en: 'Japan', es: 'Japón' },
  'イングランド': { en: 'England', es: 'Inglaterra' },
  'スペイン': { en: 'Spain', es: 'España' },
  'ドイツ': { en: 'Germany', es: 'Alemania' },
  'イタリア': { en: 'Italy', es: 'Italia' },
  'フランス': { en: 'France', es: 'Francia' },
  'ポルトガル': { en: 'Portugal', es: 'Portugal' },
  'オランダ': { en: 'Netherlands', es: 'Países Bajos' },
  'ベルギー': { en: 'Belgium', es: 'Bélgica' },
  'ブラジル': { en: 'Brazil', es: 'Brasil' },
  'アルゼンチン': { en: 'Argentina', es: 'Argentina' },
  'ウルグアイ': { en: 'Uruguay', es: 'Uruguay' },
  'コロンビア': { en: 'Colombia', es: 'Colombia' },
  'チリ': { en: 'Chile', es: 'Chile' },
  'エクアドル': { en: 'Ecuador', es: 'Ecuador' },
  'メキシコ': { en: 'Mexico', es: 'México' },
  'アメリカ': { en: 'USA', es: 'EE. UU.' },
  'カナダ': { en: 'Canada', es: 'Canadá' },
  'クロアチア': { en: 'Croatia', es: 'Croacia' },
  'セルビア': { en: 'Serbia', es: 'Serbia' },
  'スイス': { en: 'Switzerland', es: 'Suiza' },
  'オーストリア': { en: 'Austria', es: 'Austria' },
  'デンマーク': { en: 'Denmark', es: 'Dinamarca' },
  'スウェーデン': { en: 'Sweden', es: 'Suecia' },
  'ノルウェー': { en: 'Norway', es: 'Noruega' },
  'ポーランド': { en: 'Poland', es: 'Polonia' },
  'チェコ': { en: 'Czech Republic', es: 'República Checa' },
  'ハンガリー': { en: 'Hungary', es: 'Hungría' },
  'スコットランド': { en: 'Scotland', es: 'Escocia' },
  'ウェールズ': { en: 'Wales', es: 'Gales' },
  'アイルランド': { en: 'Ireland', es: 'Irlanda' },
  '北アイルランド': { en: 'Northern Ireland', es: 'Irlanda del Norte' },
  'トルコ': { en: 'Turkey', es: 'Turquía' },
  'ギリシャ': { en: 'Greece', es: 'Grecia' },
  'ウクライナ': { en: 'Ukraine', es: 'Ucrania' },
  'ジョージア': { en: 'Georgia', es: 'Georgia' },
  'ルーマニア': { en: 'Romania', es: 'Rumanía' },
  'スロバキア': { en: 'Slovakia', es: 'Eslovaquia' },
  'スロベニア': { en: 'Slovenia', es: 'Eslovenia' },
  '韓国': { en: 'South Korea', es: 'Corea del Sur' },
  'オーストラリア': { en: 'Australia', es: 'Australia' },
  'イラン': { en: 'Iran', es: 'Irán' },
  'サウジアラビア': { en: 'Saudi Arabia', es: 'Arabia Saudita' },
  'モロッコ': { en: 'Morocco', es: 'Marruecos' },
  'セネガル': { en: 'Senegal', es: 'Senegal' },
  'ナイジェリア': { en: 'Nigeria', es: 'Nigeria' },
  'エジプト': { en: 'Egypt', es: 'Egipto' },
  'カメルーン': { en: 'Cameroon', es: 'Camerún' },
  'ガーナ': { en: 'Ghana', es: 'Ghana' },
  'コートジボワール': { en: 'Ivory Coast', es: 'Costa de Marfil' },
  'アルジェリア': { en: 'Algeria', es: 'Argelia' },
  'マリ': { en: 'Mali', es: 'Malí' },
  'ブルキナファソ': { en: 'Burkina Faso', es: 'Burkina Faso' },
  'ギニア': { en: 'Guinea', es: 'Guinea' },
  'ギニアビサウ': { en: 'Guinea-Bissau', es: 'Guinea-Bisáu' },
  '南アフリカ': { en: 'South Africa', es: 'Sudáfrica' },
  'ニュージーランド': { en: 'New Zealand', es: 'Nueva Zelanda' },
  'コスタリカ': { en: 'Costa Rica', es: 'Costa Rica' },
  'ペルー': { en: 'Peru', es: 'Perú' },
  'ベネズエラ': { en: 'Venezuela', es: 'Venezuela' },
  'パラグアイ': { en: 'Paraguay', es: 'Paraguay' },
  'モンテネグロ': { en: 'Montenegro', es: 'Montenegro' },
  'アイスランド': { en: 'Iceland', es: 'Islandia' },
  'フィンランド': { en: 'Finland', es: 'Finlandia' },
  'イスラエル': { en: 'Israel', es: 'Israel' },
  'アルバニア': { en: 'Albania', es: 'Albania' },
  'ボスニア・ヘルツェゴビナ': { en: 'Bosnia & Herzegovina', es: 'Bosnia y Herzegovina' },
  '北マケドニア': { en: 'North Macedonia', es: 'Macedonia del Norte' },
  'チュニジア': { en: 'Tunisia', es: 'Túnez' },
  'アンゴラ': { en: 'Angola', es: 'Angola' },
  'コンゴ民主共和国': { en: 'DR Congo', es: 'RD del Congo' },
  'ガボン': { en: 'Gabon', es: 'Gabón' },
  'ジャマイカ': { en: 'Jamaica', es: 'Jamaica' },
  'ホンジュラス': { en: 'Honduras', es: 'Honduras' },
  'パナマ': { en: 'Panama', es: 'Panamá' },
  'ロシア': { en: 'Russia', es: 'Rusia' },
  '中国': { en: 'China', es: 'China' },
  'タイ': { en: 'Thailand', es: 'Tailandia' },
  'インドネシア': { en: 'Indonesia', es: 'Indonesia' },
  'ウズベキスタン': { en: 'Uzbekistan', es: 'Uzbekistán' },
  'カタール': { en: 'Qatar', es: 'Catar' },
  'ガンビア': { en: 'Gambia', es: 'Gambia' },
  'アルメニア': { en: 'Armenia', es: 'Armenia' },
  'コソボ': { en: 'Kosovo', es: 'Kosovo' },
  'カーボベルデ': { en: 'Cape Verde', es: 'Cabo Verde' },
  'ブルンジ': { en: 'Burundi', es: 'Burundi' },
  '北朝鮮': { en: 'North Korea', es: 'Corea del Norte' },
  'ザンビア': { en: 'Zambia', es: 'Zambia' },
  'イラク': { en: 'Iraq', es: 'Irak' },
  'ベナン': { en: 'Benin', es: 'Benín' },
  'ドミニカ共和国': { en: 'Dominican Republic', es: 'República Dominicana' },
  'ブルガリア': { en: 'Bulgaria', es: 'Bulgaria' },
  'ジンバブエ': { en: 'Zimbabwe', es: 'Zimbabue' },
  'グレナダ': { en: 'Grenada', es: 'Granada' },
  'コンゴ共和国': { en: 'Republic of the Congo', es: 'República del Congo' },
  'キューバ': { en: 'Cuba', es: 'Cuba' },
  'シエラレオネ': { en: 'Sierra Leone', es: 'Sierra Leona' },
  'ガイアナ': { en: 'Guyana', es: 'Guyana' },
  'バミューダ': { en: 'Bermuda', es: 'Bermudas' },
  'スリナム': { en: 'Suriname', es: 'Surinam' },
  'ナミビア': { en: 'Namibia', es: 'Namibia' },
  'グアテマラ': { en: 'Guatemala', es: 'Guatemala' },
  'アンティグア・バーブーダ': { en: 'Antigua & Barbuda', es: 'Antigua y Barbuda' },
  'アンドラ': { en: 'Andorra', es: 'Andorra' },
  'グアドループ': { en: 'Guadeloupe', es: 'Guadalupe' },
  'トーゴ': { en: 'Togo', es: 'Togo' },
  '赤道ギニア': { en: 'Equatorial Guinea', es: 'Guinea Ecuatorial' },
  'エストニア': { en: 'Estonia', es: 'Estonia' },
  'シリア': { en: 'Syria', es: 'Siria' },
  'ルクセンブルク': { en: 'Luxembourg', es: 'Luxemburgo' },
  'フィリピン': { en: 'Philippines', es: 'Filipinas' },
  'リビア': { en: 'Libya', es: 'Libia' },
  'アゼルバイジャン': { en: 'Azerbaijan', es: 'Azerbaiyán' },
  'リトアニア': { en: 'Lithuania', es: 'Lituania' },
  'キプロス': { en: 'Cyprus', es: 'Chipre' },
  'マルタ': { en: 'Malta', es: 'Malta' },
  'コモロ': { en: 'Comoros', es: 'Comoras' },
  '中央アフリカ': { en: 'Central African Republic', es: 'República Centroafricana' },
  'ケニア': { en: 'Kenya', es: 'Kenia' },
  'ヨルダン': { en: 'Jordan', es: 'Jordania' },
  'ハイチ': { en: 'Haiti', es: 'Haití' },
  'フランス領ギアナ': { en: 'French Guiana', es: 'Guayana Francesa' },
  'マルチニーク': { en: 'Martinique', es: 'Martinica' },
  'マダガスカル': { en: 'Madagascar', es: 'Madagascar' },
  'コンゴ': { en: 'Congo', es: 'Congo' },
  'モーリタニア': { en: 'Mauritania', es: 'Mauritania' },
  'カザフスタン': { en: 'Kazakhstan', es: 'Kazajistán' },
  'チャド': { en: 'Chad', es: 'Chad' },
  'タンザニア': { en: 'Tanzania', es: 'Tanzania' },
  'モザンビーク': { en: 'Mozambique', es: 'Mozambique' },
  'キュラソー': { en: 'Curaçao', es: 'Curazao' },
  'モルドバ': { en: 'Moldova', es: 'Moldavia' },
  'ルワンダ': { en: 'Rwanda', es: 'Ruanda' },
  'パレスチナ': { en: 'Palestine', es: 'Palestina' },
  'リベリア': { en: 'Liberia', es: 'Liberia' },
  'マレーシア': { en: 'Malaysia', es: 'Malasia' },
  'スーダン': { en: 'Sudan', es: 'Sudán' },
  'DRコンゴ': { en: 'DR Congo', es: 'RD del Congo' },
  'ラトビア': { en: 'Latvia', es: 'Letonia' },
  'ジブラルタル': { en: 'Gibraltar', es: 'Gibraltar' },
  'アメリカ合衆国': { en: 'United States', es: 'Estados Unidos' },
  'シンガポール': { en: 'Singapore', es: 'Singapur' },
  '静岡': { en: 'Shizuoka', es: 'Shizuoka' },
  '宮崎': { en: 'Miyazaki', es: 'Miyazaki' },
  '東京': { en: 'Tokyo', es: 'Tokio' },
  '横浜': { en: 'Yokohama', es: 'Yokohama' },
  '大阪': { en: 'Osaka', es: 'Osaka' }
};

// ============================================================================
// 3. PLAYSTYLES, TACTICS, SQUAD ROLES, INJURIES, FOOT & CLUB TARGETS
// ============================================================================
const PLAYSTYLE_DICT: Record<string, LocalizedTuple> = {
  'ラインブレイカー': { en: 'Line Breaker', es: 'Ruptura de Líneas' },
  'ターゲットマン': { en: 'Target Man', es: 'Hombre Objetivo' },
  'ポーチャー': { en: 'Poacher', es: 'Cazagoles' },
  'ボックスストライカー': { en: 'Box Striker', es: 'Delantero de Área' },
  '偽9番': { en: 'False 9', es: 'Falso 9' },
  'ゴールゲッター': { en: 'Goal Getter', es: 'Goleador' },
  'インサイドフォワード': { en: 'Inside Forward', es: 'Extremo Invertido' },
  'ドリブラー': { en: 'Dribbler', es: 'Regateador' },
  'スピードスター': { en: 'Speedster', es: 'Velocista' },
  'クロッサー': { en: 'Crosser', es: 'Centrador' },
  'ウィンガー': { en: 'Traditional Winger', es: 'Extremo Puro' },
  'チャンスメイカー': { en: 'Creative Playmaker', es: 'Creador de Juego' },
  'ボックストゥボックス': { en: 'Box-to-Box', es: 'Box-to-Box' },
  'レジスタ': { en: 'Deep-Lying Playmaker', es: 'Organizador Retrasado' },
  'プレイメイカー': { en: 'Playmaker', es: 'Organizador' },
  'アンカーマン': { en: 'Anchor Man', es: 'Pivote Defensivo' },
  'ボールウィナー': { en: 'Ball Winner', es: 'Recuperador' },
  'メッツァーラ': { en: 'Mezzala', es: 'Mezzala' },
  'オーバーラップSB': { en: 'Attacking Fullback', es: 'Lateral Ofensivo' },
  'インバーテッドSB': { en: 'Inverted Fullback', es: 'Lateral Invertido' },
  'バランス型SB': { en: 'Balanced Fullback', es: 'Lateral Equilibrado' },
  '守備的SB': { en: 'Defensive Fullback', es: 'Lateral Defensivo' },
  'ウイングバック': { en: 'Wing-Back', es: 'Carrilero' },
  'ボール運べるCB': { en: 'Ball-Playing Defender', es: 'Central con Salida' },
  'ハードタックラー': { en: 'Stopper', es: 'Central Contundente' },
  'カバーリングマスター': { en: 'Covering Defender', es: 'Central de Cobertura' },
  'スイーパー': { en: 'Sweeper', es: 'Líbero' },
  'ショットストッパー': { en: 'Shot Stopper', es: 'Parabalones' },
  'ビルドアップ型GK': { en: 'Sweeper Keeper', es: 'Portero Líbero' },
  '守備的GK': { en: 'Traditional GK', es: 'Portero Defensivo' },
  // PlayStyle enum exact keys
  'シャドーストライカー': { en: 'Shadow Striker', es: 'Segundo Delantero' },
  'バランス型': { en: 'All-Rounder', es: 'Equilibrado' },
  '俊足ドリブラー': { en: 'Speedy Dribbler', es: 'Regateador Veloz' },
  'アンカー': { en: 'Anchor Man', es: 'Pivote Defensivo' },
  '攻撃的SB': { en: 'Attacking Fullback', es: 'Lateral Ofensivo' }
};

const TACTICS_DICT: Record<string, LocalizedTuple> = {
  // Attacking Styles
  'ポゼッション・パス': { en: 'Possession & Short Passing', es: 'Posesión y Pase Corto' },
  'ポゼッション重視': { en: 'Possession-Based', es: 'Basado en la Posesión' },
  'ポゼッション': { en: 'Possession', es: 'Posesión' },
  'ティキタカ': { en: 'Tiki-Taka', es: 'Tiki-Taka' },
  'ダイレクト・カウンター': { en: 'Direct Counter-Attack', es: 'Contraataque Directo' },
  '高速カウンター': { en: 'Fast Counter', es: 'Contraataque Rápido' },
  'カウンター': { en: 'Counter-Attack', es: 'Contraataque' },
  'サイド攻撃・クロス': { en: 'Wing Play & Crosses', es: 'Juego por Bandas y Centros' },
  'サイドアタック': { en: 'Wing Attack', es: 'Ataque por Bandas' },
  '中央突破': { en: 'Central Penetration', es: 'Juego Interior' },
  'ロングボール': { en: 'Long Ball', es: 'Balón Largo' },
  'ポジショナルプレー': { en: 'Positional Play', es: 'Juego de Posición' },
  'バランス': { en: 'Balanced', es: 'Equilibrado' },
  '偽9番・流動的ゼロトップ': { en: 'False 9 · Fluid Attack', es: 'Falso 9 · Ataque Fluido' },
  'ポジショナルプレー・ハーフスペース攻略': { en: 'Positional Play · Half-Spaces', es: 'Juego Posicional · Pasillos Interiores' },
  'ティキタカ・超近距離パス回し': { en: 'Tiki-Taka · Ultra-Short Passing', es: 'Tiki-Taka · Pases Cortos' },
  'ロングボール・ターゲットマン': { en: 'Long Ball · Target Man', es: 'Balón Largo · Referencia' },
  '縦に速い攻撃': { en: 'Vertical Direct Attack', es: 'Ataque Vertical Rápido' },
  // Defensive Styles
  'ハイプレス': { en: 'High Press', es: 'Presión Alta' },
  'ゲーゲンプレス': { en: 'Gegenpress', es: 'Gegenpressing' },
  'ミドルブロック': { en: 'Mid Block', es: 'Bloque Medio' },
  'ローブロック': { en: 'Low Block', es: 'Bloque Bajo' },
  'ローブロック・堅守': { en: 'Compact Low Block', es: 'Bloque Bajo Compacto' },
  '堅守・撤退守備': { en: 'Resolute Deep Defense', es: 'Defensa Férrea en Repliegue' },
  'オールコート・マンツーマン': { en: 'Full-Pitch Man Marking', es: 'Marcaje al Hombre Total' },
  'カテナチオ・中央完全封鎖': { en: 'Catenaccio · Central Lock', es: 'Catenaccio · Cerrojazo Central' },
  'サイド誘導トラップ': { en: 'Touchline Pressing Trap', es: 'Trampa de Presión en Banda' },
  'リトリート': { en: 'Deep Retreat', es: 'Repliegue Intensivo' },
  'リトリート・堅守': { en: 'Compact Deep Block', es: 'Repliegue Compacto' },
  'マンツーマン': { en: 'Man-to-Man Marking', es: 'Marcaje al Hombre' },
  'マンマーク気味': { en: 'Tight Marking', es: 'Marcaje Férreo' },
  'ゾーンディフェンス': { en: 'Zonal Defense', es: 'Defensa Zonal' },
  'サイド誘導': { en: 'Force Wide', es: 'Forzar a Bandas' },
  'カテナチオ': { en: 'Catenaccio', es: 'Catenaccio' },
  // Press Intensity / Line / Tempo / Transition
  '非常に激しい': { en: 'Extreme', es: 'Muy Intensa' },
  '激しい': { en: 'High', es: 'Alta' },
  '激しいプレス': { en: 'Aggressive Press', es: 'Presión Agresiva' },
  'CB・GKまで激しく追う': { en: 'All-Out High Press', es: 'Presión Total hasta el Portero' },
  '相手CB・GK限定猛プレス': { en: 'Targeted CB/GK Trigger Press', es: 'Presión Selectiva a Centrales y Portero' },
  'セカンドボール回収特化': { en: 'Second-Ball Recovery Focus', es: 'Especialista en Segundas Jugadas' },
  '標準的': { en: 'Standard', es: 'Estándar' },
  '標準': { en: 'Standard', es: 'Estándar' },
  '控えめ': { en: 'Conservative', es: 'Conservadora' },
  '自陣引き気味': { en: 'Drop Deep', es: 'Repliegue en Campo Propio' },
  'セーブ（省エネ）': { en: 'Conserve Energy', es: 'Ahorrar Energía' },
  '低い': { en: 'Low', es: 'Baja' },
  '高い': { en: 'High', es: 'Alta' },
  'ハイライン': { en: 'High Line', es: 'Línea Alta' },
  '超ハイライン・オフサイドトラップ特化': { en: 'Ultra-High Line · Offside Trap', es: 'Línea Muy Alta · Fuera de Juego' },
  '可変ディフェンスライン': { en: 'Fluid Defensive Line', es: 'Línea Defensiva Variable' },
  'ミドルライン': { en: 'Medium Line', es: 'Línea Media' },
  'ディープライン': { en: 'Deep Line', es: 'Línea Baja' },
  'リトリート（低め）': { en: 'Deep Retreat Line', es: 'Línea Retrasada' },
  'じっくりビルドアップ': { en: 'Patient Build-Up', es: 'Construcción Pausada' },
  '高速展開': { en: 'Fast Tempo', es: 'Ritmo Alto' },
  '高速テンポ': { en: 'High Tempo', es: 'Ritmo Elevado' },
  '電光石火・超ハイテンポ': { en: 'Relentless Ultra-Fast Tempo', es: 'Ritmo Frenético' },
  '緩急コントロール・ゲーム支配': { en: 'Controlled Tempo Management', es: 'Control del Ritmo de Juego' },
  '即カウンター': { en: 'Immediate Counter', es: 'Transición Directa' },
  'ボール奪取時即カウンター': { en: 'Instant Counter on Recovery', es: 'Contraataque Inmediato tras Robo' },
  'サイド高速展開カウンター': { en: 'Rapid Wing Counter', es: 'Contraataque Rápido por Bandas' },
  '一度落ち着いて組み立て': { en: 'Composed Retention', es: 'Calma y Posesión' },
  'ファウルストップ警戒・ボールキープ': { en: 'Cautious Ball Retention', es: 'Posesión Segura sin Riesgos' },
  // 13 JP Formation Templates
  '非対称4-3-3': { en: 'Asymmetric 4-3-3', es: '4-3-3 Asimétrico' },
  '非対称4-2-3-1': { en: 'Asymmetric 4-2-3-1', es: '4-2-3-1 Asimétrico' },
  'ダイヤモンド型4-4-2': { en: '4-4-2 Diamond', es: '4-4-2 Rombo' },
  'フラット型4-5-1': { en: '4-5-1 Flat', es: '4-5-1 Plano' },
  '2トップ＋トップ下型': { en: '2 Strikers + CAM', es: '2 Delanteros + Mediapunta' },
  '中央密集型': { en: 'Narrow Central Overload', es: 'Sobrecarga Interior' },
  '両ウイング高位置型': { en: 'High Wide Wingers', es: 'Extremos Muy Adelantados' },
  '片側ウイング偏重型': { en: 'Single-Flank Overload', es: 'Sobrecarga por Un Costado' },
  '3-2-2-3 (WM・ボックスMF)': { en: '3-2-2-3 (WM Box Midfield)', es: '3-2-2-3 (WM Cuadrado)' },
  '4-3-3 偽9番 (ゼロトップ)': { en: '4-3-3 False 9', es: '4-3-3 Falso 9' },
  '4-2-4 電撃カウンター型': { en: '4-2-4 Blitz Counter', es: '4-2-4 Contraataque Relámpago' },
  '5-2-1-2 堅守速攻 (カテナチオ)': { en: '5-2-1-2 Catenaccio Counter', es: '5-2-1-2 Catenaccio' },
  '3-3-3-1 全方位プレス (ビエルサ流)': { en: '3-3-3-1 All-Court Press', es: '3-3-3-1 Presión Total' },
  // Foot, Roles, Personalities & Manager Profiles
  '右': { en: 'Right', es: 'Derecha' },
  '左': { en: 'Left', es: 'Izquierda' },
  '両足': { en: 'Both', es: 'Ambas' },
  '重要選手': { en: 'Key Player', es: 'Jugador Clave' },
  '若手・育成枠': { en: 'Youth Prospect', es: 'Canterano / Promesa' },
  '控え・バックアップ': { en: 'Backup / Depth', es: 'Suplente' },
  '絶対的主力': { en: 'Key Player', es: 'Jugador Clave' },
  '主力': { en: 'Regular Starter', es: 'Titular Habitual' },
  'ローテーション': { en: 'Rotation', es: 'Rotación' },
  '控え': { en: 'Backup', es: 'Suplente' },
  '若手有望株': { en: 'Hot Prospect', es: 'Joven Promesa' },
  '戦力外候補': { en: 'Surplus to Requirements', es: 'Transferible' },
  'STARTING': { en: 'Starter', es: 'Titular' },
  'ROTATION': { en: 'Rotation', es: 'Rotación' },
  'BENCH': { en: 'Bench', es: 'Banquillo' },
  'RESERVE': { en: 'Reserve', es: 'Reserva' },
  'プロフェッショナル': { en: 'Professional', es: 'Profesional' },
  '野心的': { en: 'Ambitious', es: 'Ambicioso' },
  '冷静沈着': { en: 'Composed', es: 'Sereno' },
  'リーダー気質': { en: 'Born Leader', es: 'Líder Nato' },
  '出場機会重視': { en: 'Wants Playing Time', es: 'Busca Minutos' },
  '給与重視': { en: 'Wage-Focused', es: 'Prioriza Salario' },
  'タイトル至上主義': { en: 'Trophy-Driven', es: 'Obsesionado con Títulos' },
  '努力家': { en: 'Hard-Working', es: 'Trabajador' },
  'クラブ愛': { en: 'Loyal to Club', es: 'Fiel al Club' },
  '戦術至上主義': { en: 'Tactical Purist', es: 'Purista Táctico' },
  '戦術家': { en: 'Tactician', es: 'Estratega' },
  '情熱型モチベーター': { en: 'Passionate Motivator', es: 'Motivador Apasionado' },
  '名伯楽（若手育成）': { en: 'Youth Developer', es: 'Formador de Cantera' },
  '厳格なディシプリン': { en: 'Strict Disciplinarian', es: 'Disciplina Férrea' },
  '現実主義（結果重視）': { en: 'Pragmatic Winner', es: 'Pragmático' },
  'ティキタカ（ポゼッション）': { en: 'Tiki-Taka Possession', es: 'Tiki-Taka (Posesión)' },
  'ポゼッション主導': { en: 'Possession-Dominant', es: 'Dominio de Posesión' },
  '堅守速攻（カウンター）': { en: 'Solid Counter-Attack', es: 'Bloque Sólido y Contra' },
  'ハイブリッドプレッシング': { en: 'Hybrid Pressing', es: 'Presión Híbrida' },
  '5バック低重心守備': { en: 'Low-Block Back Five', es: 'Defensa de 5 en Bloque Bajo' },
  'トータルフットボール': { en: 'Total Football', es: 'Fútbol Total' },
  '攻撃戦術': { en: 'Attacking Tactics', es: 'Táctica Ofensiva' },
  '守備構築': { en: 'Defensive Organization', es: 'Organización Defensiva' },
  '若手育成': { en: 'Youth Development', es: 'Desarrollo Juvenil' },
  '選手マネジメント': { en: 'Man-Management', es: 'Gestión de Vestuario' },
  '移籍交渉': { en: 'Transfer Negotiation', es: 'Negociación de Mercado' },
  // Fatigue/Condition labels
  '絶好調': { en: 'Peak Form', es: 'Forma Óptima' },
  '好調': { en: 'Good Form', es: 'Buena Forma' },
  '普通': { en: 'Normal', es: 'Normal' },
  '不調': { en: 'Poor Form', es: 'Baja Forma' },
  '絶不調': { en: 'Terrible Form', es: 'Pésima Forma' },
  // Club Targets & Expectations
  'リーグ優勝': { en: 'Win the League Title', es: 'Ganar el Título de Liga' },
  'チャンピオンズリーグ出場圏': { en: 'Champions League Places', es: 'Puestos de Champions League' },
  '欧州大会圏内': { en: 'European Competition Places', es: 'Puestos Europeos' },
  '優勝争い・UCL制覇': { en: 'Title Challenge & UCL Glory', es: 'Pelear la Liga y la UCL' },
  '優勝・欧州制覇': { en: 'Domestic Title & European Glory', es: 'Título y Gloria Europea' },
  'UCL優勝': { en: 'Win the UEFA Champions League', es: 'Ganar la UEFA Champions League' },
  'UCL出場権獲得': { en: 'Qualify for Champions League', es: 'Clasificar a la Champions League' },
  'UEFAチャンピオンズリーグ出場権': { en: 'Champions League Qualification', es: 'Clasificación a Champions League' },
  'ACL出場権獲得': { en: 'Qualify for ACL Elite', es: 'Clasificar a la ACL Elite' },
  '欧州カップ戦出場権': { en: 'European Qualification', es: 'Clasificación Europea' },
  '欧州大会出場権獲得': { en: 'European Competition Spot', es: 'Plaza en Competición Europea' },
  'カップ戦タイトル': { en: 'Domestic Cup Title', es: 'Título de Copa Nacional' },
  '上位進出': { en: 'Top-Half Finish', es: 'Mitad Superior de la Tabla' },
  'トップハーフ定着': { en: 'Consolidate Top-Half Finish', es: 'Consolidarse en la Parte Alta' },
  'トップハーフ進出': { en: 'Top-Half Finish', es: 'Terminar en la Mitad Superior' },
  '中位定着': { en: 'Mid-Table Stability', es: 'Estabilidad en Media Tabla' },
  '中位安定': { en: 'Mid-Table Stability', es: 'Estabilidad en Media Tabla' },
  '中位以上': { en: 'Top-Half / Mid-Table+', es: 'Mitad Superior o Mejor' },
  'J1昇格': { en: 'Promotion to J1 League', es: 'Ascenso a J1 League' },
  'J2昇格': { en: 'Promotion to J2 League', es: 'Ascenso a J2 League' },
  '昇格争い': { en: 'Promotion Push', es: 'Lucha por el Ascenso' },
  '昇格プレーオフ進出': { en: 'Reach Promotion Play-offs', es: 'Jugar Play-off de Ascenso' },
  'プレーオフ進出': { en: 'Play-off Qualification', es: 'Clasificar a Play-offs' },
  '自動昇格必須': { en: 'Automatic Promotion Mandatory', es: 'Ascenso Directo Obligatorio' },
  '1部昇格': { en: 'League Promotion', es: 'Ascenso de Categoría' },
  'J1残留': { en: 'Avoid Relegation (J1)', es: 'Mantener la Categoría (J1)' },
  '残留': { en: 'Avoid Relegation', es: 'Permanencia en la Categoría' },
  'リーグ残留': { en: 'Avoid Relegation', es: 'Salvación en la Liga' },
  '極めて高い（タイトル必須）': { en: 'Extreme (Trophies Mandatory)', es: 'Máxima (Títulos Obligatorios)' },
  '高い（上位争い）': { en: 'High (Top-End Contender)', es: 'Alta (Pelea en la Cima)' },
  '現実的（堅実な戦い）': { en: 'Realistic (Steady Progress)', es: 'Realista (Campaña Sólida)' },
  '残留最優先': { en: 'Survival Above All', es: 'Permanencia Prioritaria' }
};

const INJURY_DICT: Record<string, LocalizedTuple> = {
  '足首の軽い捻挫': { en: 'Minor Ankle Sprain', es: 'Esguince Leve de Tobillo' },
  '打撲 (軽度)': { en: 'Minor Bruise', es: 'Contusión Leve' },
  'ふくらはぎの張り': { en: 'Calf Tightness', es: 'Sobrecarga en el Gemelo' },
  '内転筋の違和感': { en: 'Adductor Discomfort', es: 'Molestia en el Aductor' },
  '足首捻挫 (軽度)': { en: 'Mild Ankle Sprain', es: 'Esguince de Tobillo Leve' },
  'ハムストリング肉離れ (軽度)': { en: 'Mild Hamstring Strain', es: 'Distensión Leve de Isquiotibiales' },
  '大腿四頭筋肉離れ (軽度)': { en: 'Mild Quadriceps Strain', es: 'Distensión Leve de Cuádriceps' },
  '肩鎖関節脱臼 (軽度)': { en: 'Mild AC Joint Sprain', es: 'Luxación Acromioclavicular Leve' },
  '膝内側側副靭帯損傷': { en: 'Knee MCL Injury', es: 'Lesión de Ligamento Colateral Medial' },
  '中足骨骨折': { en: 'Metatarsal Fracture', es: 'Fractura de Metatarsiano' },
  'ハムストリング負傷': { en: 'Hamstring Injury', es: 'Lesión de Isquiotibiales' },
  '足首捻挫': { en: 'Ankle Sprain', es: 'Esguince de Tobillo' },
  '大腿四頭筋打撲': { en: 'Quadriceps Bruise', es: 'Contusión en el Cuádriceps' },
  'ふくらはぎ張りと違和感': { en: 'Calf Tightness', es: 'Sobrecarga en el Gemelo' },
  '内転筋負傷': { en: 'Adductor Strain', es: 'Sobrecarga en el Aductor' },
  '内転筋損傷': { en: 'Adductor Tear', es: 'Rotura de Aductor' },
  '膝靭帯損傷': { en: 'Knee Ligament Injury', es: 'Lesión de Ligamentos de Rodilla' },
  '膝前十字靭帯損傷': { en: 'ACL Injury', es: 'Lesión de Ligamento Cruzado' },
  '肩脱臼': { en: 'Dislocated Shoulder', es: 'Luxación de Hombro' },
  '脳震盪経過観察': { en: 'Concussion Protocol', es: 'Protocolo de Conmoción' },
  '軽度の打撲': { en: 'Minor Knock', es: 'Golpe Leve' },
  '疲労性筋損傷': { en: 'Muscle Fatigue Strain', es: 'Lesión Muscular por Fatiga' },
  '筋疲労': { en: 'Muscle Fatigue', es: 'Fatiga Muscular' },
  '軽症': { en: 'Minor', es: 'Leve' },
  '中等症': { en: 'Moderate', es: 'Moderada' },
  '重症': { en: 'Severe', es: 'Grave' }
};

const NEWS_CATEGORY_DICT: Record<string, LocalizedTuple> = {
  'match': { en: 'Match Report', es: 'Crónica' },
  'transfer': { en: 'Transfer News', es: 'Fichajes' },
  'rumor': { en: 'Transfer Rumor', es: 'Rumor de Mercado' },
  'club': { en: 'Club News', es: 'Actualidad del Club' },
  'injury': { en: 'Medical Report', es: 'Parte Médico' },
  'award': { en: 'Awards', es: 'Premios' },
  'national': { en: 'National Team', es: 'Selección Nacional' },
  'league': { en: 'League News', es: 'Liga' },
  'board': { en: 'Board Statement', es: 'Directiva' },
  'finance': { en: 'Finance', es: 'Finanzas' },
  'official': { en: 'Official Statement', es: 'Comunicado Oficial' }
};

// Persona authors/roles & media sources used in SNS posts
const SNS_PERSONA_DICT: Record<string, LocalizedTuple> = {
  'ゴール裏の古参サポ': { en: 'Curva Veteran Supporter', es: 'Veterano de la Grada' },
  '週末はスタジアム': { en: 'Weekend Stadium Regular', es: 'Fiel del Estadio' },
  '勝利を信じる男': { en: 'Believe in Victory FC', es: 'Fe en la Victoria' },
  '12番目の選手': { en: 'The 12th Man', es: 'Jugador Número 12' },
  '夜更かしサポ': { en: 'Late-Night Supporter', es: 'Aficionado Nocturno' },
  '試合映像見返し勢': { en: '90-Min Tape Reviewer', es: 'Analista de Vídeo' },
  '現地番記者メモ': { en: 'Local Beat Reporter', es: 'Periodista Local' },
  'ロッカールーム気質派': { en: 'Dressing Room Eye', es: 'Ojo del Vestuario' },
  '補強リスト監視員': { en: 'Recruitment Watcher', es: 'Observador de Fichajes' },
  '辛口スタンド親父': { en: 'Strict Terrace Critic', es: 'Crítico de la Grada' },
  '厳しい目の観客': { en: 'No-Excuse Supporter', es: 'Exigente del Estadio' },
  'ため息の月曜日': { en: 'Monday Blues Fan', es: 'Lunes de Suspiro' },
  'フロント批判急先鋒': { en: 'Board Watchdog', es: 'Crítico de la Directiva' },
  '長期プロジェクト支持派': { en: 'Long-Term Project Fan', es: 'Defensor del Proyecto' },
  'アウェイ遠征組': { en: 'Away End Traveler', es: 'Viajero Visitante' },
  'プロセス重視派': { en: 'Trust the Build', es: 'Confianza en el Proceso' },
  '大型補強待ちわび隊': { en: 'Marquee Signing Waitlist', es: 'Esperando Fichajes' },
  '新戦力チェッカー': { en: 'New Signing Tracker', es: 'Rastreador de Fichajes' },
  'スカッド強化願望': { en: 'Depth Upgrade FC', es: 'Mejora de Plantilla' },
  '本当に必要なのか？': { en: 'Fit or Flop?', es: '¿Realmente Necesario?' },
  '既存戦力信頼派': { en: 'Keep Our Core', es: 'Confiar en el Núcleo' },
  '噂には乗らない派': { en: 'No Fake Rumors', es: 'Sin Humo de Mercado' },
  'タクティクス研究室': { en: 'Tactics Board Lab', es: 'Laboratorio Táctico' },
  'ハーフスペース観測所': { en: 'Halfspace Notes', es: 'Observatorio Táctico' },
  'xGデータ解析班': { en: 'xG Metrics Lab', es: 'Laboratorio de xG' },
  'プレス強度チェッカー': { en: 'PPDA Pressing Eye', es: 'Analista de Presión' },
  '戦術図解アカウント': { en: 'Zone 14 Diagrams', es: 'Pizarra Zona 14' },
  'FFP財務ウォッチャー': { en: 'FFP Balance Sheet', es: 'Vigilante Financiero' },
  '移籍金コスパ査定人': { en: 'Transfer ROI Analyst', es: 'Analista de Coste-Beneficio' },
  '年俸キャップ監視団': { en: 'Wage Structure Watch', es: 'Control Salarial' },
  'フットボール経済新聞': { en: 'Football Business Review', es: 'Prensa Económica' },
  'アカデミー最優先派': { en: 'Academy First U21', es: 'Cantera Primero' },
  'U21推しスカウト': { en: 'NextGen Wonderkid Scout', es: 'Cazatalentos Sub-21' },
  '生え抜き主義者': { en: 'Homegrown Heart', es: 'Orgullo de la Cantera' },
  '隣街のライバルサポ': { en: 'Rival Club Observer', es: 'Rival de la Ciudad' },
  '相手クラブ応援団': { en: 'Visiting Supporter', es: 'Afición Visitante' },
  '宿敵クラブ監視垢': { en: 'Derby Watch Account', es: 'Observador del Derbi' },
  '欧州リーグ見物人': { en: 'Neutral League Viewer', es: 'Aficionado Neutral' },
  '欧州メルカート通': { en: 'Mercato Pulse Insider', es: 'Experto del Mercado' },
  'サッカー総合ウォッチャー': { en: 'Football Panorama', es: 'Visión Global Fútbol' },
  '大喜利スタジアム': { en: 'Football Banter Hub', es: 'Humor Futbolero' },
  'F5キー連打ニキ': { en: 'Deadline Day F5 Bot', es: 'F5 en Cierre de Mercado' },
  'サッカー界の皮肉屋': { en: 'Sarcastic Pint Pundit', es: 'Comentarista Irónico' },
  '熱狂的なファン': { en: 'Passionate Fan', es: 'Aficionado Apasionado' },
  '冷静な分析ファン': { en: 'Analytical Fan', es: 'Aficionado Analítico' },
  '厳しい批判ファン': { en: 'Harsh Critic', es: 'Crítico Severo' },
  '監督擁護派': { en: 'Manager Supporter', es: 'Defensor del Técnico' },
  '補強期待ファン': { en: 'Signing Optimist', es: 'Ilusionado por Fichajes' },
  '補強慎重・反対派': { en: 'Transfer Skeptic', es: 'Escéptico del Mercado' },
  '戦術マニア': { en: 'Tactical Analyst', es: 'Analista Táctico' },
  '財務ウォッチャー': { en: 'Finance Watcher', es: 'Analista Financiero' },
  '若手育成派': { en: 'Youth Advocate', es: 'Defensor de la Cantera' },
  'ライバルクラブファン': { en: 'Rival Fan', es: 'Aficionado Rival' },
  '中立ファン': { en: 'Neutral Fan', es: 'Aficionado Neutral' },
  '皮肉・ジョーク枠': { en: 'Witty Banter', es: 'Humor Irónico' },
  '古参批判派': { en: 'Veteran Critic', es: 'Crítico Veterano' },
  '経営アナリスト': { en: 'Business Analyst', es: 'Analista Económico' },
  '既存重視・慎重派': { en: 'Squad Continuity Fan', es: 'Defensor del Núcleo' },
  '中立ウォッチャー': { en: 'Neutral Observer', es: 'Observador Neutral' },
  '若手推し': { en: 'Youth Backer', es: 'Pro Cantera' },
  '番記者・観測': { en: 'Beat Correspondent', es: 'Cronista Local' },
  '戦術オタク': { en: 'Tactics Nerd', es: 'Freak Táctico' },
  'ネタ・皮肉枠': { en: 'Banter Account', es: 'Cuenta de Humor' },
  '積極補強派': { en: 'Signing Advocate', es: 'Pro Fichajes' },
  '中立・市場通': { en: 'Neutral Insider', es: 'Analista Neutral' },
  '現実的擁護派': { en: 'Pragmatic Supporter', es: 'Defensor Pragmático' },
  'クラブウォッチャー': { en: 'Club Insider', es: 'Observador del Club' },
  '戦術研究家': { en: 'Tactical Theorist', es: 'Estudioso Táctico' },
  '移籍推進派': { en: 'Pro-Transfer Fan', es: 'Pro Fichajes' },
  'ライバルサポ': { en: 'Rival Supporter', es: 'Aficionado Rival' },
  'フロント監視派': { en: 'Board Watchdog', es: 'Vigilante Directiva' },
  'パブ常連皮肉屋': { en: 'Pub Pundit', es: 'Irónico de Bar' },
  '他クラブサポ': { en: 'Opposition Fan', es: 'Afición Rival' },
  '市場分析家': { en: 'Market Analyst', es: 'Analista de Mercado' },
  '生え抜き応援': { en: 'Homegrown Backer', es: 'Apoyo Cantera' },
  '熱狂的ファン': { en: 'Diehard Fan', es: 'Hincha Ferviente' },
  '現地サポ': { en: 'Matchgoing Fan', es: 'Afición Local' },
  '情報検証派': { en: 'Fact-Checker', es: 'Verificador' },
  'データ分析ファン': { en: 'Data-Driven Fan', es: 'Fan de Datos' },
  'データ派': { en: 'Metrics Analyst', es: 'Analista de Datos' },
  '結果重視サポ': { en: 'Results-First Fan', es: 'Exigente' },
  '給与規律派': { en: 'Wage Discipline Fan', es: 'Control Salarial' },
  '監督支持サポ': { en: 'Manager Backer', es: 'Fiel al Técnico' },
  '戦術アナリスト': { en: 'Tactical Analyst', es: 'Analista Táctico' }
};

const BRACKET_TAG_DICT: Record<string, LocalizedTuple> = {
  '速報': { en: 'BREAKING', es: 'ÚLTIMA HORA' },
  '公式': { en: 'OFFICIAL', es: 'OFICIAL' },
  '公式発表': { en: 'OFFICIAL ANNOUNCEMENT', es: 'COMUNICADO OFICIAL' },
  '移籍決定': { en: 'TRANSFER DONE DEAL', es: 'FICHAJE OFICIAL' },
  '移籍成立': { en: 'TRANSFER COMPLETED', es: 'TRASPASO COMPLETADO' },
  '移籍の噂': { en: 'TRANSFER RUMOR', es: 'RUMOR DE FICHAJE' },
  '移籍オファー着信': { en: 'TRANSFER OFFER RECEIVED', es: 'OFERTA RECIBIDA' },
  '電撃ハイジャック': { en: 'TRANSFER HIJACK', es: 'ROBO EN EL MERCADO' },
  '買取OP行使': { en: 'BUY OPTION TRIGGERED', es: 'OPCIÓN DE COMPRA EJERCIDA' },
  '買取OP付きレンタル': { en: 'LOAN WITH BUY OPTION', es: 'CESIÓN CON OPCIÓN DE COMPRA' },
  '大型移籍決定': { en: 'BLOCKBUSTER TRANSFER', es: 'FICHAJE ESTELAR' },
  '育成型レンタル': { en: 'DEVELOPMENT LOAN', es: 'CESIÓN FORMATIVA' },
  '電撃フリー獲得': { en: 'FREE AGENT SIGNING', es: 'FICHAJE LIBRE' },
  '禁断のライバル移籍': { en: 'SENSATIONAL RIVAL MOVE', es: 'TRASPASO AL ETERNO RIVAL' },
  'デッドラインデイ': { en: 'DEADLINE DAY', es: 'DÍA DEL CIERRE' },
  '移籍市場閉幕': { en: 'WINDOW CLOSED', es: 'MERCADO CERRADO' },
  '移籍合意': { en: 'TRANSFER AGREED', es: 'ACUERDO DE TRASPASO' },
  '契約延長': { en: 'CONTRACT RENEWAL', es: 'RENOVACIÓN' },
  '正式加入': { en: 'OFFICIAL ARRIVAL', es: 'LLEGADA OFICIAL' },
  'レンタル復帰': { en: 'LOAN RETURN', es: 'FIN DE CESIÓN' },
  'レンタル移籍': { en: 'LOAN MOVE', es: 'CESIÓN' },
  '完全移籍': { en: 'PERMANENT TRANSFER', es: 'TRASPASO DEFINITIVO' },
  '試合結果': { en: 'MATCH RESULT', es: 'RESULTADO' },
  '第1戦終了': { en: '1ST LEG FULL TIME', es: 'FINAL IDA' },
  'PK戦決着': { en: 'PENALTY SHOOTOUT', es: 'TANDA DE PENALTIS' },
  '選手交代': { en: 'SUBSTITUTION', es: 'CAMBIO' },
  '負傷交代': { en: 'INJURY SUB', es: 'CAMBIO POR LESIÓN' },
  '負傷退場': { en: 'INJURED OFF', es: 'RETIRADO POR LESIÓN' },
  '大会制覇！': { en: 'CHAMPIONS!', es: '¡CAMPEONES!' },
  '歓喜の戴冠・タイトル獲得！': { en: 'CHAMPIONS! TITLE SECURED!', es: '¡CAMPEONES! ¡TÍTULO CONQUISTADO!' },
  'カップ戦勝利': { en: 'CUP VICTORY', es: 'VICTORIA EN COPA' },
  'カップ戦敗退': { en: 'CUP ELIMINATION', es: 'ELIMINACIÓN EN COPA' },
  'UCLプレーオフ決定': { en: 'UCL PLAY-OFF DRAW SET', es: 'CRUCES DE PLAY-OFFS UCL' },
  'UELプレーオフ決定': { en: 'UEL PLAY-OFF DRAW SET', es: 'CRUCES DE PLAY-OFFS UEL' },
  'UECLプレーオフ決定': { en: 'UECL PLAY-OFF DRAW SET', es: 'CRUCES DE PLAY-OFFS UECL' },
  'UCLラウンド16進出': { en: 'UCL ROUND OF 16 QUALIFIED', es: 'CLASIFICADO A OCTAVOS UCL' },
  'UELラウンド16進出': { en: 'UEL ROUND OF 16 QUALIFIED', es: 'CLASIFICADO A OCTAVOS UEL' },
  'UECLラウンド16進出': { en: 'UECL ROUND OF 16 QUALIFIED', es: 'CLASIFICADO A OCTAVOS UECL' },
  '新体制始動': { en: 'NEW ERA BEGINS', es: 'NUEVA ETAPA' },
  '新体制発足': { en: 'NEW ERA BEGINS', es: 'NUEVA ETAPA' },
  '緊急就任': { en: 'MID-SEASON APPOINTMENT', es: 'FICHAJE DE EMERGENCIA' },
  '新監督就任': { en: 'NEW MANAGER APPOINTED', es: 'NUEVO ENTRENADOR' },
  '監督電撃就任': { en: 'NEW MANAGER APPOINTED', es: 'NUEVO ENTRENADOR' },
  '電撃辞任': { en: 'MANAGER RESIGNATION', es: 'DIMISIÓN DEL TÉCNICO' },
  '就任会見': { en: 'UNVEILING PRESSER', es: 'PRESENTACIÓN' },
  '代表監督オファー': { en: 'NATIONAL TEAM OFFER', es: 'OFERTA DE SELECCIÓN' },
  '代表監督会見': { en: 'NATIONAL MANAGER PRESSER', es: 'RUEDA DE PRENSA' },
  'FIFAランキング一括更新': { en: 'FIFA RANKINGS UPDATE', es: 'ACTUALIZACIÓN RANKING FIFA' },
  '負傷者情報': { en: 'INJURY UPDATE', es: 'PARTE MÉDICO' },
  '緊急速報': { en: 'URGENT MEDICAL UPDATE', es: 'URGENTE' },
  '戦列復帰': { en: 'INJURY RECOVERY', es: 'ALTA MÉDICA' },
  '現役引退表明': { en: 'RETIREMENT ANNOUNCED', es: 'ANUNCIO DE RETIRADA' },
  '現役引退': { en: 'RETIREMENT', es: 'RETIRADA' },
  '自動交代': { en: 'AUTO-SUB', es: 'CAMBIO AUTOMÁTICO' },
  '戦術交代': { en: 'TACTICAL SUB', es: 'CAMBIO TÁCTICO' },
  '警告': { en: 'BOARD WARNING', es: 'ADVERTENCIA' },
  '解任危機': { en: 'SACK THREAT', es: 'EN PELIGRO DE CESE' },
  '危機': { en: 'CRISIS', es: 'CRISIS' },
  '電撃解任': { en: 'SACKED', es: 'DESTITUCIÓN' },
  '栄光の頂点': { en: "BALLON D'OR WINNER", es: 'GANADOR DEL BALÓN DE ORO' },
  'サマーツアー組合せ決定': { en: 'SUMMER TOUR DRAW', es: 'SORTEO GIRA DE VERANO' },
  'スタメン変更': { en: 'LINEUP UPDATE', es: 'CAMBIO EN EL ONCE' },
  'スタメン空席警告': { en: 'VACANT XI SLOT WARNING', es: 'VACANTE EN EL ONCE' },
  '選手面談': { en: 'PLAYER MEETING', es: 'REUNIÓN CON JUGADOR' },
  '覚醒の兆候': { en: 'YOUTH BREAKTHROUGH', es: 'IRRUPCIÓN JUVENIL' },
  '戦術分析': { en: 'TACTICAL SCOUTING', es: 'ANÁLISIS TÁCTICO' },
  '電撃関心': { en: 'MEGA CLUB INTEREST', es: 'INTERÉS DE GIGANTE EUROPEO' },
  '大型財政投資': { en: 'MAJOR INVESTMENT', es: 'GRAN INVERSIÓN' },
  'フロント連絡': { en: 'FRONT OFFICE', es: 'DIRECTIVA' },
  'チーム内動向': { en: 'SQUAD NEWS', es: 'VESTUARIO' },
  '期待の新星': { en: 'RISING STAR', es: 'JOVEN PROMESA' },
  '育成重視': { en: 'YOUTH DEVELOPMENT', es: 'CANTERA' },
  '移籍市場加熱': { en: 'TRANSFER BUZZ', es: 'MERCADO AL ROJO' },
  '断固拒否': { en: 'BID REJECTED', es: 'OFERTA RECHAZADA' },
  '大型増資': { en: 'CAPITAL INJECTION', es: 'AMPLIACIÓN DE CAPITAL' },
  'メディア会見': { en: 'PRESS CONFERENCE', es: 'RUEDA DE PRENSA' },
  '公式会見': { en: 'OFFICIAL PRESSER', es: 'RUEDA DE PRENSA OFICIAL' },
  '記者会見': { en: 'PRESS CONFERENCE', es: 'RUEDA DE PRENSA' },
  '現地報道': { en: 'LOCAL REPORT', es: 'PRENSA LOCAL' },
  '戦術の波紋': { en: 'TACTICAL FALLOUT', es: 'POLÉMICA TÁCTICA' },
  '注目対決': { en: 'KEY CLASH', es: 'DUELO CLAVE' },
  '監督取材': { en: 'MANAGER INTERVIEW', es: 'ENTREVISTA AL TÉCNICO' },
  '獲得オファー到来': { en: 'OFFER RECEIVED', es: 'OFERTA RECIBIDA' },
  '移籍市場特集': { en: 'TRANSFER SPECIAL', es: 'ESPECIAL DE MERCADO' },
  '2026/27シーズン開幕': { en: '2026/27 SEASON KICKOFF', es: 'INICIO TEMPORADA 2026/27' },
  '特別支出': { en: 'SPECIAL EXPENDITURE', es: 'GASTO EXTRAORDINARIO' },
  '今季至上命題': { en: 'THIS SEASON MANDATE', es: 'OBJETIVO PRIORITARIO' },
  '2年目': { en: 'YEAR 2', es: 'AÑO 2' },
  '2〜3年以内': { en: 'YEARS 2–3', es: 'AÑOS 2–3' },
  '3〜5年後': { en: 'YEARS 3–5', es: 'AÑOS 3–5' },
  '4〜5年後': { en: 'YEARS 4–5', es: 'AÑOS 4–5' },
  'GK配置制限': { en: 'GK SLOT RULE', es: 'REGLA DE PORTERO' },
  '負傷警告': { en: 'INJURY WARNING', es: 'AVISO DE LESIÓN' },
  '指揮官の信念': { en: 'MANAGER STANCE', es: 'POSTURA DEL TÉCNICO' },
  '奇策の予兆': { en: 'TACTICAL SURPRISE', es: 'SORPRESA TÁCTICA' },
  '緊急支援': { en: 'EMERGENCY SUPPORT', es: 'APOYO DE EMERGENCIA' },
  '財政支援': { en: 'FINANCIAL RELIEF', es: 'AYUDA FINANCIERA' },
  'インフラ投資': { en: 'INFRASTRUCTURE INVESTMENT', es: 'INVERSIÓN INFRAESTRUCTURA' },
  '指揮官の品格': { en: 'MANAGER POISE', es: 'TEMPLE DEL TÉCNICO' },
  '闘志剥き出し': { en: 'FIERY RESPONSE', es: 'RESPUESTA CON CARÁCTER' },
  '堅実経営': { en: 'PRUDENT MANAGEMENT', es: 'GESTIÓN SÓLIDA' },
  '揺るがぬ哲学': { en: 'UNWAVERING PHILOSOPHY', es: 'FILOSOFÍA INTACTA' },
  '正式監督オファー': { en: 'OFFICIAL MANAGER OFFER', es: 'OFERTA OFICIAL DE TÉCNICO' },
  '未確認・U21': { en: 'UNSCOUTED · U21', es: 'SIN OTEAR · SUB-21' },
  '未確認・注目株': { en: 'UNSCOUTED · PROSPECT', es: 'SIN OTEAR · PROMESA' },
  '未確認': { en: 'UNSCOUTED', es: 'SIN OTEAR' }
};

const EXACT_TEXT_DICT: Record<string, LocalizedTuple> = {
  // Club Vision titles & descriptions
  '1部自動昇格の達成': { en: 'Achieve Automatic 1st Division Promotion', es: 'Lograr el Ascenso Automático a Primera' },
  '2部リーグで上位2位以内に入り、来季のトップリーグ自動昇格権を確定させる。': { en: 'Finish inside the top 2 in the second division to secure automatic promotion.', es: 'Terminar entre los 2 primeros en segunda división para lograr el ascenso directo.' },
  '国内カップ戦での1部撃破（ベスト16以上）': { en: 'Domestic Cup Run (Round of 16+)', es: 'Copa Nacional (Octavos de Final o más)' },
  '1部昇格初年度の確実な残留': { en: 'Secure Top-Flight Survival', es: 'Asegurar la Permanencia en Primera' },
  'トップリーグ中位〜上位への定着': { en: 'Establish Upper Mid-Table Status', es: 'Consolidarse en la Mitad Alta' },
  '昇格プレーオフ進出または上位フィニッシュ': { en: 'Promotion Play-off Push', es: 'Luchar por el Play-off de Ascenso' },
  '2〜3年以内での1部昇格達成': { en: 'Win 1st Division Promotion Within 2–3 Seasons', es: 'Lograr el Ascenso en 2–3 Temporadas' },
  '健全な財政基盤とアカデミー強化': { en: 'Financial Sustainability & Youth Development', es: 'Sostenibilidad Financiera y Cantera' },
  '国内リーグ優勝の達成': { en: 'Win the Domestic League Title', es: 'Ganar el Título de Liga' },
  'ACLエリート出場権の確保': { en: 'Qualify for ACL Elite', es: 'Clasificar a la ACL Elite' },
  'UEFAチャンピオンズリーグでの躍進': { en: 'Deep UEFA Champions League Run', es: 'Gran Campaña en UEFA Champions League' },
  '主要タイトル複数冠（2冠以上）の獲得': { en: 'Win Multiple Major Trophies (2+)', es: 'Conquistar Doblete o Múltiples Títulos' },
  'J1トップ3進出とACLE出場権獲得': { en: 'Finish J1 Top 3 & Qualify for ACLE', es: 'Top 3 en J1 y Clasificación ACLE' },
  'CL出場権（リーグ4位以内）の獲得': { en: 'Top 4 Finish & UCL Qualification', es: 'Top 4 y Clasificación a UCL' },
  '国内カップ戦でのタイトル獲得': { en: 'Win the Domestic Cup', es: 'Ganar la Copa Nacional' },
  'リーグタイトルへの本格挑戦': { en: 'Genuine League Title Challenge', es: 'Lucha Real por el Título de Liga' },
  'トップリーグ残留の早期確定': { en: 'Early Top-Flight Survival Confirmation', es: 'Sellar la Permanencia con Antelación' },
  'リーグ1桁順位（トップ10進出）': { en: 'Single-Digit League Finish (Top 10)', es: 'Terminar en el Top 10 de Liga' },
  'UEFAチャンピオンズリーグ出場': { en: 'UEFA Champions League Qualification', es: 'Clasificación a UEFA Champions League' },
  '欧州カップ戦出場権獲得': { en: 'European Competition Qualification', es: 'Plaza en Competición Europea' },
  'リーグ1桁順位確保': { en: 'Top-Half / Top-10 League Finish', es: 'Terminar entre los 10 Primeros' },
  // Front Office categories & templates
  '1. 移籍・補強': { en: '1. Transfers & Recruitment', es: '1. Fichajes y Refuerzos' },
  '2. 財政・契約': { en: '2. Finance & Contracts', es: '2. Finanzas y Contratos' },
  '3. スカッド・選手相談': { en: '3. Squad & Player Welfare', es: '3. Plantilla y Jugadores' },
  '4. 成績・目標': { en: '4. Results & Objectives', es: '4. Resultados y Objetivos' },
  '5. クラブ施設・運営': { en: '5. Facilities & Operations', es: '5. Instalaciones y Club' },
  '6. 監督の意見・対応': { en: '6. Manager Opinions & Issues', es: '6. Opinión del Técnico' },
  '弱点ポジションの即戦力補強リストを要請する': { en: 'Request immediate reinforcement shortlist for weak positions', es: 'Solicitar lista de refuerzos inmediatos para puestos débiles' },
  '次回移籍市場に向けた弱点ポジションの事前リストアップを依頼する': { en: 'Request early scouting shortlist for the next transfer window', es: 'Solicitar lista previa de objetivos para el próximo mercado' },
  'クラブの中長期補強方針（即戦力優先 vs 若手発掘重視）をすり合わせる': { en: 'Align medium/long-term transfer strategy (proven stars vs youth)', es: 'Alinear estrategia de fichajes (rendimiento inmediato vs jóvenes)' },
  '現在の移籍予算・週給枠・売却余地の詳細報告を求める': { en: 'Request detailed report on transfer budget, wage cap, and sales', es: 'Solicitar informe de presupuesto de fichajes y masa salarial' },
  '選手売却による資金捻出・給与構造健全化の提案を受ける': { en: 'Receive proposals to raise funds & streamline wage structure', es: 'Recibir propuestas para recaudar fondos y sanear salarios' },
  '移籍予算の一部を週給予算枠へ再配分（契約延長・高年俸対応）する': { en: 'Reallocate transfer funds into weekly wage budget', es: 'Reasignar parte del presupuesto de fichajes al margen salarial' },
  'ボードへ補強予算・運営資金の追加支援を打診する': { en: 'Request additional transfer & operating funds from the Board', es: 'Solicitar fondos adicionales de fichajes a la Directiva' },
  'チーム全体の契約バランスと主力コアの評価を確認する': { en: 'Review overall squad contract balance and core player status', es: 'Revisar el equilibrio contractual de la plantilla y titulares' },
  '若手選手・ユース出身株のトップチーム起用と成長見込みを確認する': { en: 'Review first-team integration & upside for youth prospects', es: 'Evaluar proyección y minutos de canteranos en el primer equipo' },
  '順調なチーム成績に対するボード評価と目標ラインを確認する': { en: 'Check Board evaluation and seasonal objective benchmarks', es: 'Confirmar valoración de la Directiva y objetivos de temporada' },
  '直近の試合結果と取締役会の信頼度について協議する': { en: 'Discuss recent results and current Board confidence', es: 'Analizar resultados recientes y confianza de la Directiva' },
  '戦術スタイルと現有戦力の噛み合わせについて強化部の分析を求める': { en: 'Ask Sporting Dept. for tactical fit assessment with current squad', es: 'Pedir análisis deportivo sobre encaje táctico de la plantilla' },
  '今後1ヶ月の勝ち点ノルマとファン期待値の推移を確認する': { en: 'Review next month points target and supporter expectations', es: 'Revisar meta de puntos del próximo mes y expectativas' },
  '過密日程に備えたメディカル・リカバリー体制の強化を要請する': { en: 'Request medical & recovery upgrades for congested fixtures', es: 'Solicitar mejoras médicas y de recuperación ante calendario exigente' },
  'スカウト網の重点ターゲット地域・年代の再設定を行う': { en: 'Realign scouting priority regions and target age profiles', es: 'Reajustar regiones prioritarias y edades objetivo del ojeo' },
  '練習設備・分析スタッフおよびユース育成インフラの改善を提案する': { en: 'Propose upgrades to training grounds, analysts & youth academy', es: 'Proponer mejoras en campos de entrenamiento, análisis y cantera' },
  '規律・カード累積リスクとロッカールーム統制の確認を行う': { en: 'Review discipline, suspension risks & dressing room control', es: 'Revisar disciplina, riesgo de sanciones y control del vestuario' },
  '監督としてクラブ強化・日程運営に対する正式な意見を伝える': { en: 'Share formal manager feedback on recruitment and scheduling', es: 'Transmitir opinión formal sobre planificación deportiva y calendario' },
  // Unexpected events choices
  'A: 次の試合での先発起用を約束する': { en: 'A: Promise a starting spot in the next match', es: 'A: Prometer titularidad en el próximo partido' },
  'B: 「ポジションは実力と練習態度で勝ち取るものだ」と説く': { en: 'B: Explain that places are earned through merit and training', es: 'B: Recordar que el puesto se gana entrenando y compitiendo' },
  'C: 「納得できないなら移籍の道も検討する」と突き放す': { en: 'C: Tell them a transfer can be considered if unhappy', es: 'C: Advertir que puede buscar salida si no acepta su rol' },
  'A: 次節のトップチームベンチ入りを即決する': { en: 'A: Promote immediately to the matchday bench', es: 'A: Convocarlo de inmediato al banquillo del primer equipo' },
  'B: 「焦らずじっくり基礎を固めよう」と慎重に指導する': { en: 'B: Advise steady fundamentals without rushing', es: 'B: Pedir calma y consolidar fundamentos paso a paso' },
  'A: 自分たちのスタイルを信じ、微調整にとどめて正面突破を図る': { en: 'A: Trust our philosophy with minor adjustments', es: 'A: Confiar en nuestra idea con ajustes menores' },
  // Transfer interview stances
  '関心を認め能力を高く評価する': { en: 'Acknowledge interest and praise the player', es: 'Reconocer interés y elogiar al jugador' },
  'メディアの見出しを明確に否定する': { en: 'Firmly deny the media rumors', es: 'Desmentir tajantemente los rumores' },
  '多くのスカウト候補の一人としてかわす': { en: 'Deflect as one of many scouted targets', es: 'Desviar el tema como un objetivo más' },
  '交渉の詳細はノーコメントを貫く': { en: 'Stay tight-lipped on negotiation details', es: 'Evitar comentarios sobre negociaciones' },
  '順調な進展を認め、早期合流への期待を語る': { en: 'Confirm positive progress toward arrival', es: 'Confirmar avances positivos hacia el fichaje' },
  '正式サインまで油断せず慎重に進めると述べる': { en: 'Urge patience until paperwork is signed', es: 'Pedir cautela hasta firmar el contrato' },
  '相手クラブと選手代理人の協力に感謝する': { en: 'Thank the selling club and agent', es: 'Agradecer la colaboración de club y agente' },
  '正式発表前の詳細言及は避ける': { en: 'Decline specifics ahead of official announcement', es: 'Evitar detalles antes del anuncio oficial' },
  '選手を高く評価し適合性を語る': { en: 'Praise player quality and tactical fit', es: 'Elogiar la calidad y encaje táctico del jugador' },
  '慎重な姿勢を示す（適性とコストを見極め中）': { en: 'Take a cautious stance on cost and fit', es: 'Mostrar cautela sobre coste y encaje' },
  '相手クラブへの敬意を表し明言を避ける': { en: 'Show respect to current club and decline comment', es: 'Mostrar respeto al club dueño sin dar pistas' },
  '現有戦力への信頼を強調し噂を否定する': { en: 'Back current squad and dismiss rumors', es: 'Respaldar a la plantilla actual y negar rumores' },
  // NT interview & FIFA expectations
  '戦術適合とコンディションを最優先した': { en: 'Prioritized tactical fit and peak fitness', es: 'Se priorizó el encaje táctico y estado físico' },
  '非常に高い': { en: 'Very High', es: 'Muy Alta' },
  '誤報の可能性が高い': { en: 'Likely False', es: 'Probable Rumor Falso' },
  'クラブ間合意': { en: 'Clubs Agreed', es: 'Acuerdo entre Clubes' },
  '個人条件合意': { en: 'Personal Terms Agreed', es: 'Acuerdo con el Jugador' },
  'レンタル個人合意': { en: 'Loan Terms Agreed', es: 'Acuerdo de Cesión' },
  'ワールドカップ優勝': { en: 'Win the World Cup', es: 'Ganar el Mundial' },
  'ワールドカップベスト4進出': { en: 'World Cup Semi-Finals', es: 'Semifinales del Mundial' },
  'ワールドカップベスト8進出': { en: 'World Cup Quarter-Finals', es: 'Cuartos del Mundial' },
  'ワールドカップ決勝T進出': { en: 'World Cup Knockout Stage', es: 'Octavos del Mundial' },
  'ワールドカップベスト16進出': { en: 'World Cup Round of 16', es: 'Octavos del Mundial' },
  'ワールドカップ出場権獲得': { en: 'World Cup Qualification', es: 'Clasificar al Mundial' },
  'EURO優勝': { en: 'Win UEFA Euro', es: 'Ganar la Eurocopa' },
  'EUROベスト4進出': { en: 'UEFA Euro Semi-Finals', es: 'Semifinales de Eurocopa' },
  'コパ・アメリカ優勝': { en: 'Win Copa América', es: 'Ganar la Copa América' },
  'アジアカップ優勝': { en: 'Win AFC Asian Cup', es: 'Ganar la Copa Asiática' },
  'AFCON優勝': { en: 'Win AFCON', es: 'Ganar la Copa Africana' },
  '国際親善試合・育成強化': { en: 'Friendlies & Development', es: 'Amistosos y Desarrollo' },
  '本職': { en: 'Natural Position', es: 'Posición Natural' },
  'サブ適性': { en: 'Secondary Role', es: 'Posición Secundaria' },
  '過去の経験ポジション': { en: 'Prior Experience', es: 'Experiencia Previa' },
  '類似・起用可能': { en: 'Compatible Role', es: 'Rol Compatible' }
};

function hasJapanese(str: string): boolean {
  return /[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff]/.test(str);
}

export function localizeCompetitionName(name: string, lang: Language): string {
  if (!name) return name;
  if (SLUG_COMPETITION_DICT[name]) return SLUG_COMPETITION_DICT[name][lang];
  if (lang === 'ja') return name;
  if (COMPETITION_DICT[name]) return COMPETITION_DICT[name][lang];
  let out = name;
  for (const [ja, loc] of Object.entries(COMPETITION_DICT)) {
    if (out.includes(ja)) out = out.split(ja).join(loc[lang]);
  }
  return hasJapanese(out) ? localizeDynamicText(out, lang) : out;
}

export function localizeNationality(nat: string, lang: Language): string {
  if (!nat || lang === 'ja') return nat;
  if (NATIONALITY_DICT[nat]) return NATIONALITY_DICT[nat][lang];
  return hasJapanese(nat) ? localizeDynamicText(nat, lang) : nat;
}

export function localizePlaystyle(style: string, lang: Language): string {
  if (!style || lang === 'ja') return style;
  if (PLAYSTYLE_DICT[style]) return PLAYSTYLE_DICT[style][lang];
  return style;
}

export function localizeInjuryName(inj: string, lang: Language): string {
  if (!inj || lang === 'ja') return inj;
  if (INJURY_DICT[inj]) return INJURY_DICT[inj][lang];
  return localizeDynamicText(inj, lang);
}

export function localizeTacticValue(val: string, lang: Language): string {
  if (!val || lang === 'ja') return val;
  if (TACTICS_DICT[val]) return TACTICS_DICT[val][lang];
  return localizeDynamicText(val, lang);
}

export function localizeNewsCategory(cat: string, lang: Language): string {
  if (!cat || lang === 'ja') return cat;
  const key = cat.toLowerCase();
  if (NEWS_CATEGORY_DICT[key]) return NEWS_CATEGORY_DICT[key][lang];
  return cat;
}

export function localizeClubName(name: string, lang: Language): string {
  if (!name || lang === 'ja') return name;
  return romanizeKnownJapaneseEntities(name);
}

export function localizePlayerName(name: string, lang: Language): string {
  if (!name || lang === 'ja') return name;
  if (name.includes('未確認')) {
    return name
      .replace(/未確認/g, lang === 'en' ? 'Unscouted' : 'Sin otear')
      .replace(/・/g, ' · ');
  }
  return romanizeKnownJapaneseEntities(name);
}

// ============================================================================
// 4. PATTERN & FALLBACK DYNAMIC TEXT TRANSLATOR (Headlines, Bodies, SNS, Front Office, Match Logs)
// ============================================================================
const PHRASE_REPLACEMENTS: Array<[string, string, string]> = [
  // Multi-clause news & status templates
  ['契約期間残り', 'Contract remaining ', 'Contrato restante '],
  ['移籍金', 'Transfer fee ', 'Traspaso '],
  ['完全移籍で獲得しました。', 'completed on a permanent deal.', 'cerrado como traspaso definitivo.'],
  ['完全移籍で獲得', 'signed permanently', 'fichado de forma definitiva'],
  ['期限付き移籍期間満了に伴い', 'upon expiry of loan spell, returned to ', 'tras finalizar su cesión, regresó a '],
  ['期限付き移籍で加入', 'joined on loan', 'llegó cedido'],
  ['期限付き移籍', 'loan transfer', 'cesión'],
  ['完全移籍', 'permanent transfer', 'traspaso definitivo'],
  ['レンタル移籍', 'loan move', 'cesión'],
  ['レンタル料', 'loan fee ', 'tarifa de cesión '],
  ['買取オプションを正式行使', 'officially triggered the buy option', 'ejerció oficialmente la opción de compra'],
  ['買取オプション', 'buy option', 'opción de compra'],
  ['獲得合意を発表しました', 'announced an agreement to sign', 'anunció un acuerdo para fichar a'],
  ['正式加入しました', 'officially joined', 'se unió oficialmente a'],
  ['トップチームの練習に合流しています', 'has joined first-team training', 'ya se entrena con el primer equipo'],
  ['全体練習に完全合流しました', 'returned to full squad training', 'regresó a los entrenamientos completos'],
  ['公式戦への出場が可能となります', 'will be available for upcoming official matches', 'estará disponible para los próximos partidos oficiales'],
  ['練習中に負傷離脱', 'sustained an injury in training', 'se lesionó durante el entrenamiento'],
  ['練習中に負傷しました', 'suffered an injury in training', 'sufrió una lesión en el entrenamiento'],
  ['全治約', 'estimated recovery ~', 'baja estimada ~'],
  ['復帰予定:', 'Expected return:', 'Regreso previsto:'],
  ['現役引退を発表', 'announced retirement', 'anunció su retirada'],
  ['今シーズン限りでの現役引退', 'retiring at the end of this season', 'se retira al final de esta temporada'],
  ['世界年間最優秀選手に選出', 'crowned World Player of the Year', 'coronado Mejor Jugador del Mundo'],
  ['世界年間最優秀選手・候補者30名が正式ノミネート', "Ballon d'Or: 30 Final Nominees Officially Announced", "Balón de Oro: 30 Nominados Finales Oficiales"],
  ['バロンドールを受賞', "won the Ballon d'Or", 'ganó el Balón de Oro'],
  ['バロンドール', "Ballon d'Or", 'Balón de Oro'],
  ['スタメンに空き枠が生じています', 'left an open slot in the Starting XI', 'dejó una vacante en el once inicial'],
  ['スタメンへ自動昇格しました', 'was automatically promoted to the Starting XI', 'fue ascendido automáticamente al once inicial'],
  ['チーム編成画面で最新の布陣をご確認ください', 'Please review your updated lineup in Squad & Tactics', 'Revisa tu alineación actualizada en Tácticas y Plantilla'],
  ['正式な代表監督就任オファーを提示しました', 'submitted an official national team manager offer', 'presentó una oferta oficial para dirigir a la selección'],
  ['代表監督に就任', 'appointed national team manager', 'nombrado seleccionador nacional'],
  ['代表監督を辞任しました', 'stepped down as national team manager', 'dejó el cargo de seleccionador nacional'],
  ['代表監督に就任していません。', 'You are not currently managing a national team.', 'Actualmente no diriges ninguna selección nacional.'],
  ['最新招集メンバー', 'Latest National Squad', 'Última Convocatoria'],
  ['一括更新されました', 'have been updated across all nations', 'fueron actualizados para todas las selecciones'],
  ['国際親善試合の対戦申し込みが届いています。', 'has sent an invitation for an international friendly match.', 'ha enviado una solicitud para disputar un partido amistoso internacional.'],
  ['異連盟強化マッチ', 'Inter-confederation Friendly', 'Amistoso Interconfederación'],
  ['FIFAランキング近隣対決', 'Nearby FIFA Rank Matchup', 'Duelo ante rival de ranking similar'],
  ['東京 (国立競技場)', 'Tokyo (Japan National Stadium)', 'Tokio (Estadio Nacional)'],
  ['ロンドン (ウェンブリー)', 'London (Wembley Stadium)', 'Londres (Wembley)'],
  ['マドリード (ベルナベウ)', 'Madrid (Santiago Bernabéu)', 'Madrid (Santiago Bernabéu)'],
  ['パリ (スタッド・ド・フランス)', 'Paris (Stade de France)', 'París (Stade de France)'],
  ['ミュンヘン (アリアンツ)', 'Munich (Allianz Arena)', 'Múnich (Allianz Arena)'],
  ['ローマ (オリンピコ)', 'Rome (Stadio Olimpico)', 'Roma (Estadio Olímpico)'],
  ['リスボン (ダ・ルス)', 'Lisbon (Estádio da Luz)', 'Lisboa (Estádio da Luz)'],
  ['アムステルダム (ヨハン・クライフ)', 'Amsterdam (Johan Cruyff Arena)', 'Ámsterdam (Johan Cruyff Arena)'],
  ['ブリュッセル (ボードゥアン)', 'Brussels (King Baudouin Stadium)', 'Bruselas (Estadio Rey Balduino)'],
  ['リオデジャネイロ (マラカナン)', 'Rio de Janeiro (Maracanã)', 'Río de Janeiro (Maracaná)'],
  ['ブエノスアイレス (モヌメンタル)', 'Buenos Aires (El Monumental)', 'Buenos Aires (El Monumental)'],
  ['ニューヨーク (メットライフ)', 'New York (MetLife Stadium)', 'Nueva York (MetLife Stadium)'],
  ['メキシコシティ (アステカ)', 'Mexico City (Estadio Azteca)', 'Ciudad de México (Estadio Azteca)'],
  ['ソウル (ワールドカップ競技場)', 'Seoul (World Cup Stadium)', 'Seúl (Estadio Mundialista)'],
  ['シドニー (アコー)', 'Sydney (Accor Stadium)', 'Sídney (Accor Stadium)'],
  ['カサブランカ', 'Casablanca', 'Casablanca'],
  ['バランキージャ', 'Barranquilla', 'Barranquilla'],
  ['モンテビデオ (センテナリオ)', 'Montevideo (Estadio Centenario)', 'Montevideo (Estadio Centenario)'],
  ['ザグレブ', 'Zagreb', 'Zagreb'],
  ['イスタンブール', 'Istanbul', 'Estambul'],
  ['バーゼル', 'Basel', 'Basilea'],
  ['コペンハーゲン', 'Copenhagen', 'Copenhague'],
  ['トロント', 'Toronto', 'Toronto'],
  ['ダカール', 'Dakar', 'Dakar'],
  ['ラゴス', 'Lagos', 'Lagos'],
  ['カイロ', 'Cairo', 'El Cairo'],
  ['ナショナルスタジアム', 'National Stadium', 'Estadio Nacional'],
  ['負傷中のため招集できません。', 'is currently injured and cannot be called up.', 'está lesionado y no puede ser convocado.'],
  ['クラブ・学業公式日程の都合により招集できません。', 'is unavailable due to club/school official schedule commitments.', 'no está disponible por compromisos oficiales de club/académicos.'],
  ['他国代表に確定しているため招集できません。', 'is cap-tied to another national team.', 'ya está comprometido con otra selección nacional.'],
  ['現役引退済みのため招集できません。', 'has retired and cannot be called up.', 'se ha retirado y no puede ser convocado.'],
  ['現在の状態では代表招集できません。', 'is currently unavailable for international selection.', 'no está disponible para la convocatoria.'],
  ['組み合わせ抽選会が実施されました', 'official draw has been completed', 'se realizó el sorteo oficial'],
  ['ラウンド16の対戦カードが正式決定', 'Round of 16 matchups officially confirmed', 'Cruces de Octavos de Final confirmados'],
  ['決勝トーナメントプレーオフ', 'Knockout Phase Play-offs', 'Play-offs de Eliminatoria'],
  ['グループステージ', 'Group Stage', 'Fase de Grupos'],
  ['準々決勝', 'Quarter-Finals', 'Cuartos de Final'],
  ['準決勝', 'Semi-Finals', 'Semifinales'],
  ['3位決定戦', 'Third-Place Play-off', 'Tercer Puesto'],
  ['決勝戦', 'Final', 'Final'],
  ['決勝カード決定', 'Final Matchup Set', 'Final Definida'],
  ['大会制覇を果たしました', 'won the tournament title', 'se proclamó campeón del torneo'],
  ['大会優勝', 'Tournament Champions', 'Campeones del Torneo'],
  ['次ラウンド進出決定', 'advanced to the next round', 'clasificó a la siguiente ronda'],
  ['トーナメント敗退決定', 'eliminated from the tournament', 'eliminado del torneo'],
  ['勝ち点3を獲得', 'secured 3 points', 'sumó 3 puntos'],
  ['勝ち点1を分け合う', 'shared the points', 'repartieron los puntos'],
  ['ホーム＆アウェイ2試合制', 'two-legged home & away tie', 'eliminatoria a doble partido'],
  ['アウェイの地で', 'away from home', 'a domicilio'],
  ['ホームのサポーターの前で', 'in front of the home supporters', 'ante la afición local'],
  ['劇的な決勝点', 'dramatic late winner', 'dramático gol de la victoria'],
  ['後半終了間際の劇的ゴール', 'dramatic stoppage-time goal', 'gol dramático en el descuento'],
  ['先制点を奪うと', 'opened the scoring and', 'abrió el marcador y'],
  ['逃げ切り勝利', 'held on for victory', 'aseguró la victoria'],
  ['スコアレスドロー', 'goalless draw', 'empate sin goles'],
  ['引き分けに終わった', 'ended in a draw', 'terminó en empate'],
  ['PK戦の末', 'on penalties', 'en la tanda de penaltis'],
  ['PK戦', 'Penalty Shootout', 'Tanda de Penaltis'],
  ['延長戦の末', 'after extra time', 'tras prórroga'],
  ['延長前半', 'Extra Time 1st Half', '1.ª parte de la prórroga'],
  ['延長後半', 'Extra Time 2nd Half', '2.ª parte de la prórroga'],
  ['サポーターの信頼', 'supporter trust', 'confianza de la afición'],
  ['ボード信頼度', 'board confidence', 'confianza de la directiva'],
  ['フロント信頼度', 'board confidence', 'confianza de la directiva'],
  ['取締役会', 'Board of Directors', 'Junta Directiva'],
  ['強化部・フロント', 'Front Office & Sporting Dept.', 'Dirección Deportiva'],
  ['スポーティングディレクター', 'Sporting Director', 'Director Deportivo'],
  ['移籍市場タブで', 'in the Transfer Market tab', 'en la pestaña Mercado'],
  ['移籍リスト登録', 'placed on the transfer list', 'incluido en la lista de transferibles'],
  ['レンタルリスト登録', 'placed on the loan list', 'incluido en la lista de cedibles'],
  ['獲得交渉', 'transfer talks', 'negociaciones de traspaso'],
  ['契約更改', 'contract renewal', 'renovación de contrato'],
  ['週給予算枠', 'wage budget', 'presupuesto salarial'],
  ['移籍予算', 'transfer budget', 'presupuesto de fichajes'],
  ['練習施設・医療リカバリー', 'Training & Medical Recovery Facilities', 'Instalaciones de Entrenamiento y Recuperación'],
  ['スカウト網・育成アカデミー', 'Scouting Network & Youth Academy', 'Red de Ojeadores y Cantera'],
  ['疲労管理とターンオーバー', 'Fatigue Management & Squad Rotation', 'Gestión de Fatiga y Rotación'],
  // Match sub reasons & events
  ['疲労蓄積に伴う自動交代', 'Auto-sub due to fatigue', 'Cambio automático por fatiga'],
  ['疲労・運動量低下に伴う交代', 'Sub due to fatigue/drop in workrate', 'Cambio por fatiga'],
  ['イエローカード警告リスク回避の自動交代', 'Precautionary sub due to yellow card', 'Cambio preventivo por tarjeta amarilla'],
  ['終盤リード防衛の守備的交代', 'Defensive sub to protect late lead', 'Cambio defensivo para asegurar la ventaja'],
  ['追撃・攻撃活性化の攻撃的交代', 'Attacking sub to chase the match', 'Cambio ofensivo en busca del gol'],
  ['攻撃活性化・局面打開の戦術交代', 'Tactical sub to spark attack', 'Cambio táctico para activar el ataque'],
  ['無得点打開・攻撃リズム刷新の交代', 'Sub to refresh attacking rhythm', 'Cambio para refrescar el ataque'],
  ['延長戦の疲労管理・勝機を伺う戦術交代', 'Extra-time tactical & fatigue sub', 'Cambio táctico en la prórroga'],
  ['負傷による緊急自動交代', 'Forced injury substitution', 'Cambio obligado por lesión'],
  ['負傷による強制交代', 'Forced injury sub', 'Cambio obligado por lesión'],
  ['戦術バランス調整の自動交代', 'Tactical balance auto-sub', 'Cambio automático de equilibrio táctico'],
  ['戦術交代（', 'Tactical sub (', 'Cambio táctico ('],
  ['による見事なゴール！', ' scores a brilliant goal!', ' marca un gol brillante!'],
  ['がゴールネットを揺らした！', ' finds the back of the net!', ' envía el balón al fondo de la red!'],
  ['ゴール！', 'GOAL! ', '¡GOL! '],
  ['同点ゴール', 'equalizer', 'gol del empate'],
  ['勝ち越しゴール', 'go-ahead goal', 'gol de la ventaja'],
  ['追加点', 'extends the lead', 'amplía la ventaja'],
  ['オウンゴール', 'Own Goal', 'Gol en propia puerta'],
  ['イエローカード', 'Yellow Card', 'Tarjeta Amarilla'],
  ['レッドカード', 'Red Card', 'Tarjeta Roja'],
  ['2枚目のイエローカードで退場', 'Sent off for a second yellow card', 'Expulsado por doble amarilla'],
  ['PK成功', 'Penalty scored', 'Penalti transformado'],
  ['PK失敗', 'Penalty missed', 'Penalti fallado'],
  ['ビッグセーブ！', 'Big Save!', '¡Gran parada!'],
  ['決定機！', 'Big Chance!', '¡Ocasión clara!'],
  ['VAR確認の結果、ゴール取り消し', 'VAR Check: Goal disallowed', 'Revisión VAR: Gol anulado'],
  ['VAR確認の結果、ゴール認定', 'VAR Check: Goal stands', 'Revisión VAR: Gol válido'],
  // Press conferences / Interviews / SNS common bits
  ['会見質問', 'Press Question', 'Pregunta de Prensa'],
  ['記者の質問', 'Reporter Question', 'Pregunta del Periodista'],
  ['監督コメント', 'Manager Quote', 'Declaración del Técnico'],
  ['回答を選択してください', 'Select your response', 'Selecciona tu respuesta'],
  ['試合結果について', 'On the match result', 'Sobre el resultado del partido'],
  ['次節に向けて', 'Looking ahead to the next fixture', 'De cara al próximo partido'],
  ['戦術・起用について', 'On tactics & selection', 'Sobre tácticas y alineación'],
  ['移籍の質問', 'Transfer Question', 'Pregunta de Mercado'],
  ['フロントは', 'The Board ', 'La Directiva '],
  ['サポーターは', 'Supporters ', 'La Afición '],
  ['選手たちは', 'The players ', 'Los jugadores ']
];

const WORD_FALLBACK_DICT: Array<[string, string, string]> = [
  ['明治安田', 'Meiji Yasuda ', 'Meiji Yasuda '],
  ['リーグ戦', 'League Match', 'Partido de Liga'],
  ['公式戦', 'Official Match', 'Partido Oficial'],
  ['親善試合', 'Friendly Match', 'Partido Amistoso'],
  ['カップ戦', 'Cup Match', 'Partido de Copa'],
  ['チャンピオンズリーグ', 'Champions League', 'Champions League'],
  ['ヨーロッパリーグ', 'Europa League', 'Europa League'],
  ['カンファレンスリーグ', 'Conference League', 'Conference League'],
  ['ワールドカップ', 'World Cup', 'Mundial'],
  ['アジアカップ', 'Asian Cup', 'Copa Asiática'],
  ['コパ・アメリカ', 'Copa América', 'Copa América'],
  ['ユーロ', 'Euro', 'Eurocopa'],
  ['バロンドール', "Ballon d'Or", 'Balón de Oro'],
  ['ゴールキーパー', 'Goalkeeper', 'Portero'],
  ['ディフェンダー', 'Defender', 'Defensa'],
  ['ミッドフィルダー', 'Midfielder', 'Centrocampista'],
  ['フォワード', 'Forward', 'Delantero'],
  ['スタメン', 'Starting XI', 'Once Inicial'],
  ['先発', 'Starter', 'Titular'],
  ['ベンチ外', 'Reserves', 'Descartado'],
  ['ベンチ', 'Bench', 'Banquillo'],
  ['控え', 'Substitute', 'Suplente'],
  ['移籍市場', 'Transfer Market', 'Mercado de Fichajes'],
  ['移籍', 'Transfer', 'Traspaso'],
  ['レンタル', 'Loan', 'Cesión'],
  ['獲得', 'Sign', 'Fichaje'],
  ['売却', 'Sell', 'Venta'],
  ['放出', 'Release/Sell', 'Salida'],
  ['契約', 'Contract', 'Contrato'],
  ['延長', 'Extension', 'Renovación'],
  ['週給', 'Weekly Wage', 'Salario Semanal'],
  ['年俸', 'Annual Salary', 'Salario Anual'],
  ['市場価値', 'Market Value', 'Valor de Mercado'],
  ['負傷', 'Injury', 'Lesión'],
  ['怪我', 'Injury', 'Lesión'],
  ['復帰', 'Recovery', 'Recuperación'],
  ['出場停止', 'Suspended', 'Sancionado'],
  ['疲労', 'Fatigue', 'Fatiga'],
  ['コンディション', 'Condition', 'Estado Físico'],
  ['モチベーション', 'Morale', 'Moral'],
  ['信頼度', 'Confidence', 'Confianza'],
  ['監督', 'Manager', 'Entrenador'],
  ['指揮官', 'Manager', 'Técnico'],
  ['フロント', 'Front Office', 'Directiva'],
  ['理事会', 'Board', 'Directiva'],
  ['サポーター', 'Supporters', 'Afición'],
  ['ファン', 'Fans', 'Aficionados'],
  ['若手', 'Youth Player', 'Joven'],
  ['ユース', 'Academy', 'Cantera'],
  ['主力', 'Key Player', 'Titular'],
  ['選手', 'Player', 'Jugador'],
  ['クラブ', 'Club', 'Club'],
  ['チーム', 'Team', 'Equipo'],
  ['代表', 'National Team', 'Selección'],
  // Additional keywords for fallback cleanup
  ['契約期間残り', 'Contract remaining ', 'Contrato restante '],
  ['代表', 'National Team', 'Selección'],
  ['勝利', 'Victory', 'Victoria'],
  ['引き分け', 'Draw', 'Empate'],
  ['敗戦', 'Defeat', 'Derrota'],
  ['優勝', 'Champions', 'Campeón'],
  ['昇格', 'Promotion', 'Ascenso'],
  ['降格', 'Relegation', 'Descenso'],
  ['残留', 'Survival', 'Permanencia'],
  ['順位表', 'Standings', 'Clasificación'],
  ['勝ち点', 'Points', 'Puntos'],
  ['得点', 'Goals', 'Goles'],
  ['失点', 'Goals Conceded', 'Goles Encajados'],
  ['試合', 'Match', 'Partido'],
  ['前半', '1st Half', '1.ª Parte'],
  ['後半', '2nd Half', '2.ª Parte'],
  ['延長', 'Extra Time', 'Prórroga'],
  ['得点王', 'Top Scorer', 'Máximo Goleador'],
  ['アシスト', 'Assist', 'Asistencia'],
  ['評価点', 'Rating', 'Valoración'],
  ['オファー', 'Offer', 'Oferta'],
  ['交渉', 'Negotiation', 'Negociación'],
  ['合意', 'Agreed', 'Acuerdo'],
  ['決定', 'Confirmed', 'Confirmado'],
  ['確定', 'Confirmed', 'Confirmado'],
  ['閉幕', 'Closed', 'Cerrado'],
  ['突破', 'Advanced', 'Clasificado'],
  ['進出', 'Qualified', 'Clasificado'],
  ['敗退', 'Eliminated', 'Eliminado'],
  ['招聘', 'Appointed', 'Fichado'],
  ['就任', 'Appointed', 'Nombrado'],
  ['退任', 'Stepped Down', 'Dejó el cargo'],
  ['辞任', 'Resigned', 'Dimitió'],
  ['解除', 'Terminated', 'Rescindido'],
  ['打診', 'Approach', 'Consulta'],
  ['到着', 'Arrived', 'Recibida'],
  ['合流', 'Joined', 'Incorporado'],
  ['要求', 'Requested', 'Exige'],
  ['要請', 'Requested', 'Solicita'],
  ['相談', 'Discuss', 'Consultar'],
  ['協議', 'Discuss', 'Debatir'],
  ['報告', 'Report', 'Informe'],
  ['約束', 'Promised', 'Prometido'],
  ['達成', 'Achieved', 'Logrado'],
  ['噂', 'Rumor', 'Rumor'],
  ['注目', 'Featured', 'Destacado'],
  ['分析', 'Analysis', 'Análisis'],
  ['戦術', 'Tactics', 'Tácticas'],
  ['攻撃', 'Attack', 'Ataque'],
  ['守備', 'Defense', 'Defensa'],
  ['プレス', 'Press', 'Presión'],
  ['カウンター', 'Counter', 'Contraataque'],
  ['ポゼッション', 'Possession', 'Posesión'],
  ['サイド', 'Wing', 'Banda'],
  ['中央', 'Center', 'Centro'],
  ['クロス', 'Cross', 'Centro'],
  ['シュート', 'Shot', 'Tiro'],
  ['セーブ', 'Save', 'Parada'],
  ['ファウル', 'Foul', 'Falta'],
  ['警告', 'Booking', 'Amonestación'],
  ['退場', 'Red Card', 'Expulsión'],
  ['交代', 'Substitution', 'Cambio'],
  ['統計', 'Stats', 'Estadísticas'],
  ['予算', 'Budget', 'Presupuesto'],
  ['施設', 'Facilities', 'Instalaciones'],
  ['目標', 'Target', 'Objetivo'],
  ['規定', 'Rules', 'Reglas'],
  ['発表', 'Announced', 'Anunciado'],
  ['更新', 'Updated', 'Actualizado'],
  ['登録', 'Registered', 'Inscrito'],
  ['開始', 'Start', 'Inicio'],
  ['終了', 'End', 'Fin'],
  ['続行', 'Continue', 'Continúa'],
  ['未確認', 'Unscouted', 'Sin otear'],
  ['未定', 'TBD', 'Por definir'],
  ['なし', 'None', 'Ninguno'],
  ['不明', 'Unknown', 'Desconocido']
];

export function localizeDynamicText(raw: string | undefined | null, lang: Language): string {
  if (!raw || lang === 'ja') return raw || '';
  let text = String(raw);

  // Fast exact checks across known dictionaries
  if (EXACT_TEXT_DICT[text]) return EXACT_TEXT_DICT[text][lang];
  if (COMPETITION_DICT[text]) return COMPETITION_DICT[text][lang];
  if (NATIONALITY_DICT[text]) return NATIONALITY_DICT[text][lang];
  if (PLAYSTYLE_DICT[text]) return PLAYSTYLE_DICT[text][lang];
  if (TACTICS_DICT[text]) return TACTICS_DICT[text][lang];
  if (INJURY_DICT[text]) return INJURY_DICT[text][lang];
  if (SNS_PERSONA_DICT[text]) return SNS_PERSONA_DICT[text][lang];

  if (!hasJapanese(text)) return text;

  // 0. Exact full-string engine prose match BEFORE stripping 【...】 tags
  const exactProse = translateExactEngineProse(text, lang);
  if (exactProse) {
    return cleanSpacing(exactProse);
  }

  // 1. Extract leading bracket tag 【...】 so sentence regexes can match cleanly from ^
  let prefixTag = '';
  text = text.replace(/^【([^】]+)】\s*/, (_m, inner: string) => {
    const trimmed = inner.trim();
    const translated = BRACKET_TAG_DICT[trimmed]
      ? BRACKET_TAG_DICT[trimmed][lang]
      : COMPETITION_DICT[trimmed]
        ? COMPETITION_DICT[trimmed][lang]
        : localizeDynamicText(trimmed, lang);
    prefixTag = `[${translated}] `;
    return '';
  });

  // Translate any additional inline 【...】 tags
  text = text.replace(/【([^】]+)】/g, (_m, inner: string) => {
    const trimmed = inner.trim();
    if (BRACKET_TAG_DICT[trimmed]) {
      return `[${BRACKET_TAG_DICT[trimmed][lang]}] `;
    }
    if (COMPETITION_DICT[trimmed]) {
      return `[${COMPETITION_DICT[trimmed][lang]}] `;
    }
    return `[${localizeDynamicText(trimmed, lang)}] `;
  });

  // 1b. Standalone player / club name shortcut (e.g. "オリオール・ロメウ (Oriol Romeu)", "マリウス・ホイブラーテン", "ヴィッセル神戸")
  if (looksLikeStandaloneJpName(text)) {
    return cleanSpacing(prefixTag + romanizeKnownJapaneseEntities(text));
  }

  // 2. Delegate rich engine prose BEFORE club-word/paren substitution so full-sentence templates match cleanly
  text = translateEngineProse(text, lang);
  if (!hasJapanese(text)) {
    return cleanSpacing(prefixTag + text);
  }

  text = romanizeClubsAndBilingualNames(text);
  if (!hasJapanese(text)) {
    return cleanSpacing(prefixTag + text);
  }

  // 3. Full-sentence structured regexes BEFORE partial replacements
  // Transfers (Permanent / Rival / Free Agent / Loan / Dev Loan / Buy Option / Pending / Loan Return / Offer)
  text = text.replace(
    /^(.+?)が(?:宿敵)?([^へ\s][^へ]*?)へ(?:完全移籍|電撃加入)！移籍金(€[0-9.]+M).*/,
    (_m, pName, club, fee) => {
      const pn = romanizeKnownJapaneseEntities(pName.trim());
      const cl = romanizeKnownJapaneseEntities(club.trim());
      return lang === 'en'
        ? `${pn} completes permanent transfer to ${cl} for ${fee}!`
        : `¡${pn} ficha de forma definitiva por ${cl} por ${fee}!`;
    }
  );
  text = text.replace(
    /^(.+?)が([^へ]+?)へ1年間のレンタル移籍で合意.*/,
    (_m, pName, club) => {
      const pn = romanizeKnownJapaneseEntities(pName.trim());
      const cl = romanizeKnownJapaneseEntities(club.trim());
      return lang === 'en'
        ? `${pn} agrees to join ${cl} on a 1-year loan deal.`
        : `${pn} acuerda su cesión por una temporada al ${cl}.`;
    }
  );
  text = text.replace(
    /^(?:若手有望株)?(.+?)が([^へ]+?)へ期限付き移籍加入！.*/,
    (_m, pName, club) => {
      const pn = romanizeKnownJapaneseEntities(pName.trim());
      const cl = romanizeKnownJapaneseEntities(club.trim());
      return lang === 'en'
        ? `${pn} joins ${cl} on loan!`
        : `¡${pn} se une cedido al ${cl}!`;
    }
  );
  text = text.replace(
    /^(.+?)が([^へ]+?)へ加入！買取OP\s*(€[0-9.]+M).*/,
    (_m, pName, club, fee) => {
      const pn = romanizeKnownJapaneseEntities(pName.trim());
      const cl = romanizeKnownJapaneseEntities(club.trim());
      return lang === 'en'
        ? `${pn} joins ${cl} on loan with a ${fee} buy option!`
        : `¡${pn} llega al ${cl} con opción de compra de ${fee}!`;
    }
  );
  text = text.replace(
    /^(.+?)が世界的名手(.+?)と契約！移籍金ゼロ.*/,
    (_m, club, pName) => {
      const cl = romanizeKnownJapaneseEntities(club.trim());
      const pn = romanizeKnownJapaneseEntities(pName.trim());
      return lang === 'en'
        ? `${cl} sign free agent superstar ${pn} on a €0 deal!`
        : `¡${cl} ficha libre a la estrella ${pn} a coste cero!`;
    }
  );
  text = text.replace(
    /^(.+?)から(.+?)への獲得打診が到着！.*/,
    (_m, buyer, player) => {
      const by = romanizeKnownJapaneseEntities(buyer.trim());
      const pl = romanizeKnownJapaneseEntities(player.trim());
      return lang === 'en'
        ? `Transfer bid received from ${by} for ${pl}!`
        : `¡Llegó una oferta de ${by} por ${pl}!`;
    }
  );
  text = text.replace(
    /^(.+?)が期限付き移籍期間満了に伴い(.+?)へ復帰.*/,
    (_m, player, club) => {
      const pl = romanizeKnownJapaneseEntities(player.trim());
      const cl = romanizeKnownJapaneseEntities(club.trim());
      return lang === 'en'
        ? `${pl} returns to ${cl} following loan expiration.`
        : `${pl} regresa al ${cl} tras finalizar su cesión.`;
    }
  );
  text = text.replace(
    /^内定の(.+?)が(.+?)へ合流！.*/,
    (_m, player, club) => {
      const pl = romanizeKnownJapaneseEntities(player.trim());
      const cl = romanizeKnownJapaneseEntities(club.trim());
      return lang === 'en'
        ? `Pre-agreed signing ${pl} officially links up with ${cl}!`
        : `¡El fichaje acordado ${pl} se incorpora al ${cl}!`;
    }
  );
  text = text.replace(
    /^移籍市場閉幕まで残り(\d+)時間！.*/,
    (_m, hrs) =>
      lang === 'en'
        ? `Only ${hrs} hour(s) remaining until the Transfer Window closes!`
        : `¡Solo quedan ${hrs} hora(s) para el cierre del mercado!`
  );
  text = text.replace(
    /^白熱のデッドラインデイが終了！全移籍ウィンドウがクローズ.*/,
    () =>
      lang === 'en'
        ? `Dramatic Deadline Day concludes — all transfer windows are now closed.`
        : `Finaliza un intenso Día de Cierre — todas las ventanas quedan cerradas.`
  );

  // National team offers & appointments
  text = text.replace(
    /^([^\s]+)\s+([^\s]+?)代表が(.+?)監督に正式オファー！.*/,
    (_m, flag, nat, mgr) =>
      lang === 'en'
        ? `${flag} ${localizeNationality(nat.trim(), 'en')} National Team submits official manager offer to ${mgr.trim()}!`
        : `¡${flag} La selección de ${localizeNationality(nat.trim(), 'es')} ofrece el cargo a ${mgr.trim()}!`
  );
  text = text.replace(
    /^(.+?)氏が([^\s]+)\s+([^\s]+?)代表監督に就任！[（(]([^）)]+)[）)].*/,
    (_m, mgr, flag, nat, mode) => {
      const modeStr = mode.includes('専念')
        ? (lang === 'en' ? 'National Team Only' : 'Dedicación Exclusiva')
        : (lang === 'en' ? 'Dual Club & NT Role' : 'Doble Cargo');
      const natLoc = localizeNationality(nat.trim(), lang);
      return lang === 'en'
        ? `${mgr.trim()} appointed ${flag} ${natLoc} National Team manager (${modeStr})!`
        : `¡${mgr.trim()} nombrado seleccionador de ${flag} ${natLoc} (${modeStr})!`;
    }
  );
  text = text.replace(
    /^(.+?)が(.+?)代表の(.+?)監督が退任.*/,
    (_m, flag, nat, mgr) =>
      lang === 'en'
        ? `${mgr.trim()} steps down as ${flag} ${localizeNationality(nat.trim(), 'en')} National Team manager.`
        : `${mgr.trim()} deja el cargo de seleccionador de ${flag} ${localizeNationality(nat.trim(), 'es')}.`
  );
  // National team friendly invitations & responses
  text = text.replace(
    /^(.+?)サッカー協会[（(]FIFA #(\d+)[）)]より、(\d{4}-\d{2}-\d{2})に(.+?)での国際親善試合の対戦申し込みが届いています。?$/,
    (_m, nat, rank, dt, city) =>
      lang === 'en'
        ? `${localizeNationality(nat.trim(), 'en')} FA (FIFA #${rank}) has invited your team to an international friendly on ${dt} in ${localizeDynamicText(city.trim(), 'en')}.`
        : `La Federación de ${localizeNationality(nat.trim(), 'es')} (FIFA #${rank}) propone un amistoso el ${dt} en ${localizeDynamicText(city.trim(), 'es')}.`
  );
  text = text.replace(
    /^(.+?)代表、(\d{4}-\d{2}-\d{2})に([^\s]+)\s+(.+?)代表と対戦へ$/,
    (_m, myNat, dt, flag, oppNat) =>
      lang === 'en'
        ? `${localizeNationality(myNat.trim(), 'en')} NT scheduled to face ${flag} ${localizeNationality(oppNat.trim(), 'en')} on ${dt}`
        : `${localizeNationality(myNat.trim(), 'es')} jugará ante ${flag} ${localizeNationality(oppNat.trim(), 'es')} el ${dt}`
  );
  text = text.replace(
    /^(\d{4}-\d{2}-\d{2})の([^\s]+)\s+(.+?)代表戦を受諾し、代表日程に登録しました。?$/,
    (_m, dt, flag, oppNat) =>
      lang === 'en'
        ? `Accepted friendly vs ${flag} ${localizeNationality(oppNat.trim(), 'en')} on ${dt} and added to NT schedule.`
        : `Amistoso vs ${flag} ${localizeNationality(oppNat.trim(), 'es')} del ${dt} aceptado y añadido al calendario.`
  );
  text = text.replace(
    /^(.+?)代表からの親善試合オファーを辞退しました。?$/,
    (_m, nat) =>
      lang === 'en'
        ? `Declined friendly match invitation from ${localizeNationality(nat.trim(), 'en')}.`
        : `Rechazaste la invitación de amistoso de ${localizeNationality(nat.trim(), 'es')}.`
  );
  text = text.replace(
    /^(.+?)代表との対戦申し込みを保留リストへ保存しました。?$/,
    (_m, nat) =>
      lang === 'en'
        ? `Saved friendly request from ${localizeNationality(nat.trim(), 'en')} to Hold list.`
        : `Guardaste la solicitud de amistoso de ${localizeNationality(nat.trim(), 'es')} en espera.`
  );
  // National Call-Up eligibility reasons
  text = text.replace(
    /^(.+?)は負傷中[（(]復帰予定:\s*([^/\s]+)\s*\/\s*活動開始:\s*([^）)]+)[）)]のため招集できません。?$/,
    (_m, pName, retDate, winDate) =>
      lang === 'en'
        ? `${pName.trim()} is injured (Est. return: ${retDate} / Window opens: ${winDate}) and cannot be called up.`
        : `${pName.trim()} está lesionado (Regreso: ${retDate} / Ventana: ${winDate}) y no puede ser convocado.`
  );
  text = text.replace(
    /^条件付き招集可[（(]活動前復帰予定:\s*([^）)]+)[）)]$/,
    (_m, retDate) =>
      lang === 'en'
        ? `Conditional call-up allowed (Expected fit by ${retDate})`
        : `Convocatoria condicional (Alta médica prevista: ${retDate})`
  );
  text = text.replace(
    /^(.+?)は国際試合出場停止中[（(]残(\d+)試合[）)]のため招集できません。?$/,
    (_m, pName, rem) =>
      lang === 'en'
        ? `${pName.trim()} is suspended for international competition (${rem} match(es) left) and cannot be called up.`
        : `${pName.trim()} está sancionado para partidos internacionales (${rem} partido(s)) y no puede ser convocado.`
  );
  // FIFA ranking batch news
  text = text.replace(
    /^(.+?)終了・全(\d+)ヶ国のポイント公式確定$/,
    (_m, winLbl, cnt) =>
      lang === 'en'
        ? `${localizeDynamicText(winLbl.trim(), 'en')} Concluded — Official Points Confirmed for ${cnt} Nations`
        : `${localizeDynamicText(winLbl.trim(), 'es')} finalizada — Puntos oficiales confirmados (${cnt} países)`
  );
  text = text.replace(
    /^(.+?)[（(](\d{4}-\d{2}-\d{2})〜(\d{4}-\d{2}-\d{2})[）)]のメンバー発表時期が迫る$/,
    (_m, winLbl, s, e) =>
      lang === 'en'
        ? `Squad announcement approaching for ${localizeDynamicText(winLbl.trim(), 'en')} (${s}–${e})`
        : `Se acerca el anuncio de lista para ${localizeDynamicText(winLbl.trim(), 'es')} (${s}–${e})`
  );

  // Manager / Board news
  text = text.replace(
    /^(.+?)、新指揮官に(.+?)氏の就任を発表！.*/,
    (_m, club, mgr) =>
      lang === 'en'
        ? `${club.trim()} officially announce ${mgr.trim()} as their new manager!`
        : `¡${club.trim()} anuncia oficialmente a ${mgr.trim()} como nuevo entrenador!`
  );
  text = text.replace(
    /^(.+?)、シーズン途中での再建を託し(.+?)監督を招聘！.*/,
    (_m, club, mgr) =>
      lang === 'en'
        ? `${club.trim()} appoint ${mgr.trim()} mid-season to lead club turnaround!`
        : `¡${club.trim()} ficha a ${mgr.trim()} a mitad de temporada para revertir el rumbo!`
  );
  text = text.replace(
    /^泥沼の(\d+)戦未勝利[：:](.+?)理事会、(.+?)監督へ早期改善を要求.*/,
    (_m, n, club, mgr) =>
      lang === 'en'
        ? `Board demands swift improvement from ${mgr.trim()} after ${n}-match winless run at ${club.trim()}.`
        : `La directiva de ${club.trim()} exige una reacción inmediata a ${mgr.trim()} tras ${n} partidos sin ganar.`
  );
  text = text.replace(
    /^(.+?)、成績不振を理由に(.+?)監督との契約を正式解除.*/,
    (_m, club, mgr) =>
      lang === 'en'
        ? `${club.trim()} part ways with manager ${mgr.trim()} following poor run of form.`
        : `${club.trim()} destituye a ${mgr.trim()} debido a la mala racha de resultados.`
  );

  // Cups, PK & Match logs
  text = text.replace(
    /^PK戦\s*\(([^)]+)\)\s*により(.+?)の勝利が決定！.*/,
    (_m, score, club) =>
      lang === 'en'
        ? `${club.trim()} triumph in the penalty shootout (${score.trim()})!`
        : `¡${club.trim()} se impone en la tanda de penaltis (${score.trim()})!`
  );
  text = text.replace(
    /^(.+?)が2戦合計\s*(\d+\s*-\s*\d+)\s*で突破決定！.*/,
    (_m, club, agg) =>
      lang === 'en'
        ? `${club.trim()} advance on aggregate (${agg})!`
        : `¡${club.trim()} avanza con un global de ${agg}!`
  );
  text = text.replace(
    /リーグフェーズ9位〜24位による運命の対戦カードが確定！.*/,
    () =>
      lang === 'en'
        ? `League Phase 9th–24th Knockout Play-off ties are officially locked in!`
        : `¡Cruces confirmados del Play-off entre el 9.º y el 24.º de la Fase Liga!`
  );
  text = text.replace(
    /🔄 選手交代:\s*OUT:\s*(.+?)\s*➔\s*IN:\s*(.+)/,
    (_m, outP, inP) =>
      lang === 'en'
        ? `🔄 Substitution: OUT: ${outP.trim()} ➔ IN: ${inP.trim()}`
        : `🔄 Cambio: SALE: ${outP.trim()} ➔ ENTRA: ${inP.trim()}`
  );
  text = text.replace(
    /🔄 負傷交代\s*\((\d+)分\):\s*OUT:\s*(.+?)\s*\(負傷退場・全治(\d+)日\)\s*➔\s*IN:\s*(.+)/,
    (_m, min, outP, days, inP) =>
      lang === 'en'
        ? `🔄 Injury Sub (${min}'): OUT: ${outP.trim()} (Est. ${days}d out) ➔ IN: ${inP.trim()}`
        : `🔄 Cambio por Lesión (${min}'): SALE: ${outP.trim()} (~${days} días) ➔ ENTRA: ${inP.trim()}`
  );
  text = text.replace(
    /🚑 負傷退場\s*\((\d+)分\):\s*(.+?)が負傷によりピッチを去りました[（(]交代枠なし・(\d+)名で試合続行[）)]/,
    (_m, min, pName, rem) =>
      lang === 'en'
        ? `🚑 Injured Off (${min}'): ${pName.trim()} forced off injured (no subs left — continuing with ${rem} men)`
        : `🚑 Lesión (${min}'): ${pName.trim()} abandona el campo lesionado (sin cambios — sigue con ${rem})`
  );
  text = text.replace(
    /^(.+?)痛手！(.+?)が練習中に負傷離脱（全治約(\d+)日）.*/,
    (_m, club, pName, days) =>
      lang === 'en'
        ? `Blow for ${club.trim()}! ${pName.trim()} ruled out in training (~${days} days).`
        : `¡Malas noticias para ${club.trim()}! ${pName.trim()} cae lesionado (~${days} días de baja).`
  );

  // International window label: e.g. "2026年9〜10月 国際Aマッチウィーク"
  text = text.replace(
    /^(\d{4})年(\d+(?:〜\d+)?)月\s*国際Aマッチウィーク$/,
    (_m, yr, mo) =>
      lang === 'en'
        ? `${yr} (${mo.replace('〜', '–')}) International Break`
        : `Fecha FIFA ${yr} (mes ${mo.replace('〜', '–')})`
  );

  // Front office dynamic templates
  text = text.replace(
    /^出場機会の少ない選手[（(](.+?)ら?[）)]の売却・移籍リスト登録を相談する$/,
    (_m, pName) =>
      lang === 'en'
        ? `Discuss selling or transfer-listing fringe players (e.g. ${romanizeKnownJapaneseEntities(pName.replace(/ら$/, '').trim())})`
        : `Analizar venta o lista de transferibles para suplentes (ej. ${romanizeKnownJapaneseEntities(pName.replace(/ら$/, '').trim())})`
  );
  text = text.replace(
    /^若手[（(](.+?)[）)]のレンタル移籍による武者修行を提案する$/,
    (_m, pName) =>
      lang === 'en'
        ? `Propose loan move for youth talent ${romanizeKnownJapaneseEntities(pName.trim())}`
        : `Proponer cesión para el joven ${romanizeKnownJapaneseEntities(pName.trim())}`
  );

  // Match result headline/body: e.g. "...が行われ、Arsenal vs Chelseaは 2 - 1 で決着しました。"
  text = text.replace(
    /^(.+?)が行われ、(.+?) vs (.+?)は\s*(\d+)\s*-\s*(\d+)\s*で決着しました。?$/,
    (_m, comp, home, away, hs, as) =>
      lang === 'en'
        ? `In ${localizeCompetitionName(comp.trim(), 'en')}, ${home.trim()} vs ${away.trim()} finished ${hs}-${as}.`
        : `En ${localizeCompetitionName(comp.trim(), 'es')}, ${home.trim()} vs ${away.trim()} terminó ${hs}-${as}.`
  );

  // Return from injury notification & headline
  text = text.replace(
    /^(.+?)が怪我から復帰$/,
    (_m, pName) => {
      const pn = romanizeKnownJapaneseEntities(pName.trim());
      return lang === 'en' ? `${pn} Returns from Injury` : `${pn} Recibe el Alta Médica`;
    }
  );
  text = text.replace(
    /^(.+?)が怪我から順調に回復し、全体練習に完全合流しました。.*$/,
    (_m, pName) => {
      const pn = romanizeKnownJapaneseEntities(pName.trim());
      return lang === 'en'
        ? `${pn} has recovered smoothly from injury and returned to full squad training. Available for upcoming official fixtures.`
        : `${pn} se recuperó favorablemente de su lesión y volvió a entrenar con el grupo. Ya está disponible para próximos partidos.`;
    }
  );

  // Injury body
  text = text.replace(
    /チームに痛手。(.+?)が本日のトレーニング中に負傷。.*?全治約(\d+)日[（(]復帰予定:\s*([^）)]+)[）)].*/,
    (_m, pName, days, retDate) => {
      const pn = romanizeKnownJapaneseEntities(pName.trim());
      return lang === 'en'
        ? `Medical setback: ${pn} sustained an injury in today's training session. Initial medical assessment estimates ~${days} days out (expected return: ${retDate.trim()}).`
        : `Baja médica: ${pn} se lesionó en el entrenamiento de hoy. El diagnóstico inicial estima ~${days} días de baja (regreso previsto: ${retDate.trim()}).`;
    }
  );

  // Match goal description
  text = text.replace(
    /^(.+?)（([^）]+)）が(.+?)！/,
    (_m, pName, clubName, tail) =>
      `${romanizeKnownJapaneseEntities(pName.trim())} (${romanizeKnownJapaneseEntities(clubName.trim())}) ${localizeDynamicText(tail, lang)}`
  );

  // Time offsets in SNS comments: e.g. 12分後, 会見15分後, 2時間後
  text = text.replace(/会見(\d+)分後/g, (_m, n) => (lang === 'en' ? `${n}m after presser` : `${n} min tras rueda`));
  text = text.replace(/会見(\d+)時間後/g, (_m, n) => (lang === 'en' ? `${n}h after presser` : `${n} h tras rueda`));
  text = text.replace(/(\d+)分後/g, (_m, n) => (lang === 'en' ? `${n}m ago` : `hace ${n} min`));
  text = text.replace(/(\d+)時間後/g, (_m, n) => (lang === 'en' ? `${n}h ago` : `hace ${n} h`));

  // Numeric suffixes & match minutes
  text = text.replace(/(\d+)分(?![間後])/g, (_m, n) => `${n}'`);
  text = text.replace(/(\d+)歳/g, (_m, n) => (lang === 'en' ? `${n} yrs` : `${n} años`));
  text = text.replace(/(\d+)日/g, (_m, n) => (lang === 'en' ? `${n} days` : `${n} días`));
  text = text.replace(/(\d+)時間/g, (_m, n) => (lang === 'en' ? `${n}h` : `${n} h`));
  text = text.replace(/(\d+)試合/g, (_m, n) => (lang === 'en' ? `${n} matches` : `${n} partidos`));
  text = text.replace(/(\d+)戦(\d+)勝(\d+)分(\d+)敗/g, (_m, m, w, d, l) =>
    lang === 'en' ? `${m}P ${w}W-${d}D-${l}L` : `${m}PJ ${w}V-${d}E-${l}D`
  );
  text = text.replace(/(\d+)勝(\d+)分(\d+)敗/g, (_m, w, d, l) =>
    lang === 'en' ? `${w}W-${d}D-${l}L` : `${w}V-${d}E-${l}D`
  );
  text = text.replace(/(\d+)名/g, (_m, n) => (lang === 'en' ? `${n} players` : `${n} jugadores`));
  text = text.replace(/(\d+)位/g, (_m, n) => `#${n}`);
  text = text.replace(/第(\d+)節/g, (_m, n) => (lang === 'en' ? `Matchday ${n}` : `Jornada ${n}`));
  text = text.replace(/第(\d+)戦/g, (_m, n) => (lang === 'en' ? `Leg ${n}` : `Partido ${n}`));
  text = text.replace(/(\d+)年/g, (_m, n) => `${n}`);

  if (!hasJapanese(text)) {
    return cleanSpacing(prefixTag + text);
  }

  // 3. Apply all dictionaries
  for (const [ja, loc] of Object.entries(COMPETITION_DICT)) {
    if (text.includes(ja)) text = text.split(ja).join(loc[lang]);
  }
  for (const [ja, loc] of Object.entries(INJURY_DICT)) {
    if (text.includes(ja)) text = text.split(ja).join(loc[lang]);
  }
  for (const [ja, loc] of Object.entries(PLAYSTYLE_DICT)) {
    if (text.includes(ja)) text = text.split(ja).join(loc[lang]);
  }
  for (const [ja, loc] of Object.entries(TACTICS_DICT)) {
    if (text.includes(ja)) text = text.split(ja).join(loc[lang]);
  }
  for (const [ja, loc] of Object.entries(SNS_PERSONA_DICT)) {
    if (text.includes(ja)) text = text.split(ja).join(loc[lang]);
  }
  for (const [ja, loc] of Object.entries(NATIONALITY_DICT)) {
    if (text.includes(ja)) {
      const escaped = ja.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      text = text.replace(new RegExp(`(?<![\\u30a0-\\u30ffー])${escaped}(?![\\u30a0-\\u30ffー])`, 'g'), loc[lang]);
    }
  }

  for (const [ja, en, es] of PHRASE_REPLACEMENTS) {
    if (text.includes(ja)) {
      text = text.split(ja).join(lang === 'en' ? en : es);
    }
  }

  if (!hasJapanese(text)) {
    return cleanSpacing(prefixTag + text);
  }

  // 4. Granular fallback word-level replacement + punctuation normalization
  for (const [ja, en, es] of WORD_FALLBACK_DICT) {
    if (text.includes(ja)) {
      text = text.split(ja).join(lang === 'en' ? ` ${en} ` : ` ${es} `);
    }
  }

  // Convert Japanese punctuation & quotes
  text = text
    .replace(/「/g, '"')
    .replace(/」/g, '"')
    .replace(/『/g, '"')
    .replace(/』/g, '"')
    .replace(/（/g, ' (')
    .replace(/）/g, ') ')
    .replace(/：/g, ': ')
    .replace(/、/g, ', ')
    .replace(/。/g, '. ')
    .replace(/・/g, ' · ')
    .replace(/／/g, ' / ')
    .replace(/〜/g, ' – ')
    .replace(/！/g, '!')
    .replace(/→/g, ' -> ');

  // 5. Final cleanup & J-League club / Japanese player name romanization
  if (hasJapanese(text)) {
    text = text
      .replace(/について/g, lang === 'en' ? ' regarding ' : ' sobre ')
      .replace(/に対して/g, lang === 'en' ? ' vs ' : ' ante ')
      .replace(/との/g, lang === 'en' ? ' with ' : ' con ')
      .replace(/からの/g, lang === 'en' ? ' from ' : ' de ')
      .replace(/への/g, lang === 'en' ? ' to ' : ' hacia ')
      .replace(/により/g, lang === 'en' ? ' due to ' : ' debido a ')
      .replace(/による/g, lang === 'en' ? ' by ' : ' por ')
      .replace(/に伴い/g, lang === 'en' ? ' following ' : ' tras ')
      .replace(/のため/g, lang === 'en' ? ' due to ' : ' por ')
      .replace(/および/g, lang === 'en' ? ' and ' : ' y ')
      .replace(/または/g, lang === 'en' ? ' or ' : ' o ')
      .replace(/ならびに/g, lang === 'en' ? ' and ' : ' y ')
      .replace(/について確認したい/g, lang === 'en' ? ' review requested' : ' solicitar revisión')
      .replace(/を確認したい/g, lang === 'en' ? ' review requested' : ' confirmar detalles')
      .replace(/を提案してください/g, lang === 'en' ? ' — please propose options' : ' — proponer opciones')
      .replace(/を共有してほしい/g, lang === 'en' ? ' — please share update' : ' — compartir informe')
      .replace(/を相談する/g, lang === 'en' ? ' discussion' : ' consultar')
      .replace(/を協議する/g, lang === 'en' ? ' review' : ' analizar')
      .replace(/が確認されました/g, lang === 'en' ? ' confirmed' : ' confirmado')
      .replace(/が発表されました/g, lang === 'en' ? ' announced' : ' anunciado')
      .replace(/が決定しました/g, lang === 'en' ? ' confirmed' : ' decidido')
      .replace(/しました/g, lang === 'en' ? ' completed' : ' completado')
      .replace(/しています/g, lang === 'en' ? ' ongoing' : ' en curso')
      .replace(/されました/g, lang === 'en' ? ' finalized' : ' finalizado')
      .replace(/氏/g, '')
      .replace(/([A-Za-z0-9\])])(は|が|を|に|で|へ|と|も|の)([A-Za-z0-9\[("])/g, '$1 $3');

    text = romanizeClubsAndBilingualNames(text);
  }

  return cleanSpacing(prefixTag + text);
}

function cleanSpacing(str: string): string {
  return str
    .replace(/・/g, ' · ')
    .replace(/（/g, ' (')
    .replace(/）/g, ') ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.:;!?])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .trim();
}
