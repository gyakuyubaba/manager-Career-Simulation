import { ConfederationCode, FIFAWorldRankingEntry } from '../types/game';

export interface NationSeedSpec {
  code: string;
  name: string;
  shortName: string;
  flag: string;
  confederation: ConfederationCode;
  points: number;
  reputation: number;
  primaryColor: string;
  secondaryColor: string;
  expectation: string;
}

export const FIFA_NATION_SEEDS: NationSeedSpec[] = [
  // Top 20
  { code: 'ARG', name: 'アルゼンチン', shortName: 'ARG', flag: '🇦🇷', confederation: 'CONMEBOL', points: 1872, reputation: 94, primaryColor: '#38BDF8', secondaryColor: '#FFFFFF', expectation: 'ワールドカップ優勝' },
  { code: 'FRA', name: 'フランス', shortName: 'FRA', flag: '🇫🇷', confederation: 'UEFA', points: 1859, reputation: 94, primaryColor: '#1D4ED8', secondaryColor: '#FFFFFF', expectation: 'ワールドカップ優勝・欧州制覇' },
  { code: 'ESP', name: 'スペイン', shortName: 'ESP', flag: '🇪🇸', confederation: 'UEFA', points: 1854, reputation: 93, primaryColor: '#DC2626', secondaryColor: '#FACC15', expectation: '世界王者争い・欧州優勝候補' },
  { code: 'ENG', name: 'イングランド', shortName: 'ENG', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', confederation: 'UEFA', points: 1813, reputation: 92, primaryColor: '#FFFFFF', secondaryColor: '#1E3A8A', expectation: '主要国際大会での悲願の優勝' },
  { code: 'BRA', name: 'ブラジル', shortName: 'BRA', flag: '🇧🇷', confederation: 'CONMEBOL', points: 1784, reputation: 93, primaryColor: '#FACC15', secondaryColor: '#16A34A', expectation: 'ワールドカップ優勝' },
  { code: 'POR', name: 'ポルトガル', shortName: 'POR', flag: '🇵🇹', confederation: 'UEFA', points: 1756, reputation: 89, primaryColor: '#DC2626', secondaryColor: '#16A34A', expectation: 'ベスト4以上進出' },
  { code: 'NED', name: 'オランダ', shortName: 'NED', flag: '🇳🇱', confederation: 'UEFA', points: 1748, reputation: 89, primaryColor: '#EA580C', secondaryColor: '#FFFFFF', expectation: '主要大会ベスト4進出' },
  { code: 'BEL', name: 'ベルギー', shortName: 'BEL', flag: '🇧🇪', confederation: 'UEFA', points: 1740, reputation: 87, primaryColor: '#DC2626', secondaryColor: '#171717', expectation: 'ベスト8以上・新世代融合' },
  { code: 'ITA', name: 'イタリア', shortName: 'ITA', flag: '🇮🇹', confederation: 'UEFA', points: 1731, reputation: 89, primaryColor: '#1D4ED8', secondaryColor: '#FFFFFF', expectation: 'W杯本大会上位進出・復権' },
  { code: 'GER', name: 'ドイツ', shortName: 'GER', flag: '🇩🇪', confederation: 'UEFA', points: 1724, reputation: 91, primaryColor: '#FFFFFF', secondaryColor: '#171717', expectation: '主要大会ベスト4・王座奪還' },
  { code: 'URU', name: 'ウルグアイ', shortName: 'URU', flag: '🇺🇾', confederation: 'CONMEBOL', points: 1698, reputation: 84, primaryColor: '#38BDF8', secondaryColor: '#171717', expectation: 'W杯ベスト8・コパ上位' },
  { code: 'COL', name: 'コロンビア', shortName: 'COL', flag: '🇨🇴', confederation: 'CONMEBOL', points: 1691, reputation: 83, primaryColor: '#FACC15', secondaryColor: '#1E3A8A', expectation: 'W杯出場・決勝T進出' },
  { code: 'CRO', name: 'クロアチア', shortName: 'CRO', flag: '🇭🇷', confederation: 'UEFA', points: 1684, reputation: 84, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: '主要大会決勝トーナメント進出' },
  { code: 'MAR', name: 'モロッコ', shortName: 'MAR', flag: '🇲🇦', confederation: 'CAF', points: 1679, reputation: 84, primaryColor: '#DC2626', secondaryColor: '#16A34A', expectation: 'アフリカ制覇・W杯上位' },
  { code: 'JPN', name: '日本', shortName: 'JPN', flag: '🇯🇵', confederation: 'AFC', points: 1659, reputation: 84, primaryColor: '#1D4ED8', secondaryColor: '#FFFFFF', expectation: 'W杯ベスト8以上・アジア杯優勝' },
  { code: 'USA', name: 'アメリカ', shortName: 'USA', flag: '🇺🇸', confederation: 'CONCACAF', points: 1644, reputation: 80, primaryColor: '#FFFFFF', secondaryColor: '#1E3A8A', expectation: '北中米王者・W杯ベスト16以上' },
  { code: 'SEN', name: 'セネガル', shortName: 'SEN', flag: '🇸🇳', confederation: 'CAF', points: 1637, reputation: 81, primaryColor: '#16A34A', secondaryColor: '#FACC15', expectation: 'AFCON優勝・W杯決勝T進出' },
  { code: 'SUI', name: 'スイス', shortName: 'SUI', flag: '🇨🇭', confederation: 'UEFA', points: 1631, reputation: 81, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: 'W杯・EURO決勝T進出' },
  { code: 'MEX', name: 'メキシコ', shortName: 'MEX', flag: '🇲🇽', confederation: 'CONCACAF', points: 1626, reputation: 80, primaryColor: '#15803D', secondaryColor: '#FFFFFF', expectation: '北中米覇権・W杯決勝T進出' },
  { code: 'DEN', name: 'デンマーク', shortName: 'DEN', flag: '🇩🇰', confederation: 'UEFA', points: 1618, reputation: 81, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: '主要大会グループ突破' },

  // 21-50
  { code: 'IRN', name: 'イラン', shortName: 'IRN', flag: '🇮🇷', confederation: 'AFC', points: 1611, reputation: 77, primaryColor: '#FFFFFF', secondaryColor: '#16A34A', expectation: 'W杯出場・アジア杯上位' },
  { code: 'AUT', name: 'オーストリア', shortName: 'AUT', flag: '🇦🇹', confederation: 'UEFA', points: 1598, reputation: 80, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: '主要大会本戦出場・躍進' },
  { code: 'KOR', name: '韓国', shortName: 'KOR', flag: '🇰🇷', confederation: 'AFC', points: 1591, reputation: 80, primaryColor: '#DC2626', secondaryColor: '#1E3A8A', expectation: 'W杯決勝T・アジア制覇' },
  { code: 'ECU', name: 'エクアドル', shortName: 'ECU', flag: '🇪🇨', confederation: 'CONMEBOL', points: 1582, reputation: 78, primaryColor: '#FACC15', secondaryColor: '#1D4ED8', expectation: 'W杯本戦出場' },
  { code: 'UKR', name: 'ウクライナ', shortName: 'UKR', flag: '🇺🇦', confederation: 'UEFA', points: 1574, reputation: 79, primaryColor: '#FACC15', secondaryColor: '#1D4ED8', expectation: 'EURO・W杯予選突破' },
  { code: 'AUS', name: 'オーストラリア', shortName: 'AUS', flag: '🇦🇺', confederation: 'AFC', points: 1564, reputation: 77, primaryColor: '#FACC15', secondaryColor: '#15803D', expectation: 'W杯出場・アジア上位' },
  { code: 'TUR', name: 'トルコ', shortName: 'TUR', flag: '🇹🇷', confederation: 'UEFA', points: 1559, reputation: 81, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: '主要大会本戦進出・ベスト8目標' },
  { code: 'SWE', name: 'スウェーデン', shortName: 'SWE', flag: '🇸🇪', confederation: 'UEFA', points: 1546, reputation: 79, primaryColor: '#FACC15', secondaryColor: '#1D4ED8', expectation: '主要大会予選突破' },
  { code: 'WAL', name: 'ウェールズ', shortName: 'WAL', flag: '🏴󠁧󠁢󠁷󠁬󠁳󠁿', confederation: 'UEFA', points: 1534, reputation: 76, primaryColor: '#DC2626', secondaryColor: '#16A34A', expectation: '本大会出場' },
  { code: 'HUN', name: 'ハンガリー', shortName: 'HUN', flag: '🇭🇺', confederation: 'UEFA', points: 1528, reputation: 77, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: 'EURO・ネーションズ上位' },
  { code: 'SRB', name: 'セルビア', shortName: 'SRB', flag: '🇷🇸', confederation: 'UEFA', points: 1521, reputation: 78, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: 'W杯グループ突破' },
  { code: 'CAN', name: 'カナダ', shortName: 'CAN', flag: '🇨🇦', confederation: 'CONCACAF', points: 1516, reputation: 78, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: 'W杯グループ突破' },
  { code: 'EGY', name: 'エジプト', shortName: 'EGY', flag: '🇪🇬', confederation: 'CAF', points: 1511, reputation: 78, primaryColor: '#DC2626', secondaryColor: '#171717', expectation: 'AFCON優勝・W杯出場' },
  { code: 'POL', name: 'ポーランド', shortName: 'POL', flag: '🇵🇱', confederation: 'UEFA', points: 1506, reputation: 78, primaryColor: '#FFFFFF', secondaryColor: '#DC2626', expectation: 'W杯本戦出場' },
  { code: 'PAR', name: 'パラグアイ', shortName: 'PAR', flag: '🇵🇾', confederation: 'CONMEBOL', points: 1499, reputation: 75, primaryColor: '#DC2626', secondaryColor: '#1D4ED8', expectation: '南米予選上位争い' },
  { code: 'NOR', name: 'ノルウェー', shortName: 'NOR', flag: '🇳🇴', confederation: 'UEFA', points: 1495, reputation: 80, primaryColor: '#DC2626', secondaryColor: '#1E3A8A', expectation: 'W杯・EURO本戦出場' },
  { code: 'ALG', name: 'アルジェリア', shortName: 'ALG', flag: '🇩🇿', confederation: 'CAF', points: 1490, reputation: 77, primaryColor: '#16A34A', secondaryColor: '#FFFFFF', expectation: 'AFCON上位・W杯出場' },
  { code: 'PER', name: 'ペルー', shortName: 'PER', flag: '🇵🇪', confederation: 'CONMEBOL', points: 1484, reputation: 74, primaryColor: '#FFFFFF', secondaryColor: '#DC2626', expectation: 'W杯プレーオフ圏内' },
  { code: 'CIV', name: 'コートジボワール', shortName: 'CIV', flag: '🇨🇮', confederation: 'CAF', points: 1480, reputation: 78, primaryColor: '#EA580C', secondaryColor: '#16A34A', expectation: 'AFCON連覇・W杯突破' },
  { code: 'RUS', name: 'ロシア', shortName: 'RUS', flag: '🇷🇺', confederation: 'UEFA', points: 1476, reputation: 74, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: '親善試合強化' },
  { code: 'NGA', name: 'ナイジェリア', shortName: 'NGA', flag: '🇳🇬', confederation: 'CAF', points: 1471, reputation: 79, primaryColor: '#16A34A', secondaryColor: '#FFFFFF', expectation: 'AFCON制覇・W杯出場' },
  { code: 'GRE', name: 'ギリシャ', shortName: 'GRE', flag: '🇬🇷', confederation: 'UEFA', points: 1468, reputation: 76, primaryColor: '#1D4ED8', secondaryColor: '#FFFFFF', expectation: '本戦復帰' },
  { code: 'SCO', name: 'スコットランド', shortName: 'SCO', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', confederation: 'UEFA', points: 1463, reputation: 76, primaryColor: '#1E3A8A', secondaryColor: '#FFFFFF', expectation: 'EURO・W杯出場' },
  { code: 'ROU', name: 'ルーマニア', shortName: 'ROU', flag: '🇷🇴', confederation: 'UEFA', points: 1459, reputation: 74, primaryColor: '#FACC15', secondaryColor: '#1D4ED8', expectation: '本戦出場' },
  { code: 'CZE', name: 'チェコ', shortName: 'CZE', flag: '🇨🇿', confederation: 'UEFA', points: 1455, reputation: 76, primaryColor: '#DC2626', secondaryColor: '#1E3A8A', expectation: 'W杯・EURO本戦進出' },
  { code: 'TUN', name: 'チュニジア', shortName: 'TUN', flag: '🇹🇳', confederation: 'CAF', points: 1451, reputation: 74, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: 'W杯出場' },
  { code: 'VEN', name: 'ベネズエラ', shortName: 'VEN', flag: '🇻🇪', confederation: 'CONMEBOL', points: 1447, reputation: 74, primaryColor: '#7F1D1D', secondaryColor: '#FFFFFF', expectation: '初のW杯出場' },
  { code: 'SVK', name: 'スロバキア', shortName: 'SVK', flag: '🇸🇰', confederation: 'UEFA', points: 1443, reputation: 74, primaryColor: '#1D4ED8', secondaryColor: '#FFFFFF', expectation: 'EURO・W杯本戦進出' },
  { code: 'CMR', name: 'カメルーン', shortName: 'CMR', flag: '🇨🇲', confederation: 'CAF', points: 1438, reputation: 75, primaryColor: '#15803D', secondaryColor: '#DC2626', expectation: 'AFCON上位・W杯出場' },
  { code: 'CHI', name: 'チリ', shortName: 'CHI', flag: '🇨🇱', confederation: 'CONMEBOL', points: 1433, reputation: 75, primaryColor: '#DC2626', secondaryColor: '#1D4ED8', expectation: '世代交代と予選突破' },

  // 51-115 (Broad global coverage across all 6 confederations)
  { code: 'MLI', name: 'マリ', shortName: 'MLI', flag: '🇲🇱', confederation: 'CAF', points: 1425, reputation: 73, primaryColor: '#16A34A', secondaryColor: '#FACC15', expectation: 'W杯初出場' },
  { code: 'PAN', name: 'パナマ', shortName: 'PAN', flag: '🇵🇦', confederation: 'CONCACAF', points: 1421, reputation: 72, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: '北中米上位・W杯出場' },
  { code: 'QAT', name: 'カタール', shortName: 'QAT', flag: '🇶🇦', confederation: 'AFC', points: 1417, reputation: 72, primaryColor: '#7F1D1D', secondaryColor: '#FFFFFF', expectation: 'アジア杯上位' },
  { code: 'CRC', name: 'コスタリカ', shortName: 'CRC', flag: '🇨🇷', confederation: 'CONCACAF', points: 1411, reputation: 72, primaryColor: '#DC2626', secondaryColor: '#1D4ED8', expectation: 'W杯出場' },
  { code: 'SVN', name: 'スロベニア', shortName: 'SVN', flag: '🇸🇮', confederation: 'UEFA', points: 1408, reputation: 74, primaryColor: '#FFFFFF', secondaryColor: '#16A34A', expectation: '主要大会進出' },
  { code: 'RSA', name: '南アフリカ', shortName: 'RSA', flag: '🇿🇦', confederation: 'CAF', points: 1402, reputation: 72, primaryColor: '#FACC15', secondaryColor: '#15803D', expectation: 'AFCON上位' },
  { code: 'IRQ', name: 'イラク', shortName: 'IRQ', flag: '🇮🇶', confederation: 'AFC', points: 1397, reputation: 71, primaryColor: '#15803D', secondaryColor: '#FFFFFF', expectation: 'W杯予選突破' },
  { code: 'UZB', name: 'ウズベキスタン', shortName: 'UZB', flag: '🇺🇿', confederation: 'AFC', points: 1393, reputation: 72, primaryColor: '#0284C7', secondaryColor: '#FFFFFF', expectation: 'W杯出場' },
  { code: 'IRL', name: 'アイルランド', shortName: 'IRL', flag: '🇮🇪', confederation: 'UEFA', points: 1388, reputation: 73, primaryColor: '#16A34A', secondaryColor: '#FFFFFF', expectation: 'EURO予選善戦' },
  { code: 'KSA', name: 'サウジアラビア', shortName: 'KSA', flag: '🇸🇦', confederation: 'AFC', points: 1384, reputation: 73, primaryColor: '#15803D', secondaryColor: '#FFFFFF', expectation: 'W杯出場・アジア上位' },
  { code: 'COD', name: 'DRコンゴ', shortName: 'COD', flag: '🇨🇩', confederation: 'CAF', points: 1379, reputation: 73, primaryColor: '#0284C7', secondaryColor: '#FACC15', expectation: 'AFCONベスト8' },
  { code: 'JOR', name: 'ヨルダン', shortName: 'JOR', flag: '🇯🇴', confederation: 'AFC', points: 1374, reputation: 70, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: 'W杯予選突破' },
  { code: 'BFA', name: 'ブルキナファソ', shortName: 'BFA', flag: '🇧🇫', confederation: 'CAF', points: 1368, reputation: 72, primaryColor: '#DC2626', secondaryColor: '#16A34A', expectation: 'AFCON出場' },
  { code: 'JAM', name: 'ジャマイカ', shortName: 'JAM', flag: '🇯🇲', confederation: 'CONCACAF', points: 1362, reputation: 72, primaryColor: '#FACC15', secondaryColor: '#171717', expectation: 'ゴールドカップ上位' },
  { code: 'ALB', name: 'アルバニア', shortName: 'ALB', flag: '🇦🇱', confederation: 'UEFA', points: 1358, reputation: 72, primaryColor: '#DC2626', secondaryColor: '#171717', expectation: '本大会連続出場' },
  { code: 'UAE', name: 'UAE', shortName: 'UAE', flag: '🇦🇪', confederation: 'AFC', points: 1352, reputation: 70, primaryColor: '#FFFFFF', secondaryColor: '#DC2626', expectation: 'アジア上位定着' },
  { code: 'FIN', name: 'フィンランド', shortName: 'FIN', flag: '🇫🇮', confederation: 'UEFA', points: 1347, reputation: 71, primaryColor: '#FFFFFF', secondaryColor: '#1D4ED8', expectation: 'EURO予選突破' },
  { code: 'MKD', name: '北マケドニア', shortName: 'MKD', flag: '🇲🇰', confederation: 'UEFA', points: 1342, reputation: 70, primaryColor: '#DC2626', secondaryColor: '#FACC15', expectation: 'ネーションズ昇格' },
  { code: 'GEO', name: 'ジョージア', shortName: 'GEO', flag: '🇬🇪', confederation: 'UEFA', points: 1338, reputation: 74, primaryColor: '#FFFFFF', secondaryColor: '#DC2626', expectation: '2大会連続本戦出場' },
  { code: 'BIH', name: 'ボスニア・ヘルツェゴビナ', shortName: 'BIH', flag: '🇧🇦', confederation: 'UEFA', points: 1333, reputation: 72, primaryColor: '#1D4ED8', secondaryColor: '#FACC15', expectation: '予選プレーオフ進出' },
  { code: 'NIR', name: '北アイルランド', shortName: 'NIR', flag: '🇬🇧', confederation: 'UEFA', points: 1329, reputation: 71, primaryColor: '#15803D', secondaryColor: '#FFFFFF', expectation: '堅守で格上撃破' },
  { code: 'GHA', name: 'ガーナ', shortName: 'GHA', flag: '🇬🇭', confederation: 'CAF', points: 1325, reputation: 75, primaryColor: '#FFFFFF', secondaryColor: '#171717', expectation: 'W杯・AFCON復権' },
  { code: 'ISL', name: 'アイスランド', shortName: 'ISL', flag: '🇮🇸', confederation: 'UEFA', points: 1320, reputation: 72, primaryColor: '#1D4ED8', secondaryColor: '#FFFFFF', expectation: '本大会復帰' },
  { code: 'BOL', name: 'ボリビア', shortName: 'BOL', flag: '🇧🇴', confederation: 'CONMEBOL', points: 1315, reputation: 68, primaryColor: '#15803D', secondaryColor: '#FFFFFF', expectation: '南米予選健闘' },
  { code: 'HON', name: 'ホンジュラス', shortName: 'HON', flag: '🇭🇳', confederation: 'CONCACAF', points: 1310, reputation: 69, primaryColor: '#FFFFFF', secondaryColor: '#1D4ED8', expectation: 'W杯予選上位' },
  { code: 'MNE', name: 'モンテネグロ', shortName: 'MNE', flag: '🇲🇪', confederation: 'UEFA', points: 1304, reputation: 70, primaryColor: '#DC2626', secondaryColor: '#FACC15', expectation: '予選善戦' },
  { code: 'ISR', name: 'イスラエル', shortName: 'ISR', flag: '🇮🇱', confederation: 'UEFA', points: 1299, reputation: 70, primaryColor: '#FFFFFF', secondaryColor: '#0284C7', expectation: '初のEURO本戦' },
  { code: 'OMA', name: 'オマーン', shortName: 'OMA', flag: '🇴🇲', confederation: 'AFC', points: 1294, reputation: 68, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: 'アジア3次予選健闘' },
  { code: 'GUI', name: 'ギニア', shortName: 'GUI', flag: '🇬🇳', confederation: 'CAF', points: 1289, reputation: 71, primaryColor: '#DC2626', secondaryColor: '#FACC15', expectation: 'AFCONベスト8' },
  { code: 'ANG', name: 'アンゴラ', shortName: 'ANG', flag: '🇦🇴', confederation: 'CAF', points: 1284, reputation: 70, primaryColor: '#DC2626', secondaryColor: '#171717', expectation: 'AFCON上位' },
  { code: 'BUL', name: 'ブルガリア', shortName: 'BUL', flag: '🇧🇬', confederation: 'UEFA', points: 1279, reputation: 69, primaryColor: '#FFFFFF', secondaryColor: '#16A34A', expectation: '若手育成・予選躍進' },
  { code: 'NZL', name: 'ニュージーランド', shortName: 'NZL', flag: '🇳🇿', confederation: 'OFC', points: 1275, reputation: 71, primaryColor: '#FFFFFF', secondaryColor: '#171717', expectation: 'OFC王者・W杯出場' },
  { code: 'GAB', name: 'ガボン', shortName: 'GAB', flag: '🇬🇦', confederation: 'CAF', points: 1270, reputation: 70, primaryColor: '#FACC15', secondaryColor: '#16A34A', expectation: 'AFCON出場' },
  { code: 'ZAM', name: 'ザンビア', shortName: 'ZAM', flag: '🇿🇲', confederation: 'CAF', points: 1264, reputation: 69, primaryColor: '#15803D', secondaryColor: '#EA580C', expectation: 'AFCON復帰' },
  { code: 'SLV', name: 'エルサルバドル', shortName: 'SLV', flag: '🇸🇻', confederation: 'CONCACAF', points: 1258, reputation: 66, primaryColor: '#1D4ED8', secondaryColor: '#FFFFFF', expectation: 'ゴールドカップ出場' },
  { code: 'CPV', name: 'カーボベルデ', shortName: 'CPV', flag: '🇨🇻', confederation: 'CAF', points: 1252, reputation: 70, primaryColor: '#1D4ED8', secondaryColor: '#DC2626', expectation: 'AFCON躍進' },
  { code: 'BHR', name: 'バーレーン', shortName: 'BHR', flag: '🇧🇭', confederation: 'AFC', points: 1246, reputation: 67, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: 'アジア杯出場' },
  { code: 'CHN', name: '中国', shortName: 'CHN', flag: '🇨🇳', confederation: 'AFC', points: 1240, reputation: 68, primaryColor: '#DC2626', secondaryColor: '#FACC15', expectation: 'W杯再出場挑戦' },
  { code: 'HAI', name: 'ハイチ', shortName: 'HAI', flag: '🇭🇹', confederation: 'CONCACAF', points: 1235, reputation: 67, primaryColor: '#1D4ED8', secondaryColor: '#DC2626', expectation: 'ゴールドカップ突破' },
  { code: 'LUX', name: 'ルクセンブルク', shortName: 'LUX', flag: '🇱🇺', confederation: 'UEFA', points: 1230, reputation: 68, primaryColor: '#DC2626', secondaryColor: '#38BDF8', expectation: 'ダークホース躍進' },
  { code: 'ARM', name: 'アルメニア', shortName: 'ARM', flag: '🇦🇲', confederation: 'UEFA', points: 1222, reputation: 67, primaryColor: '#DC2626', secondaryColor: '#EA580C', expectation: 'ネーションズ昇格' },
  { code: 'KOS', name: 'コソボ', shortName: 'KOS', flag: '🇽🇰', confederation: 'UEFA', points: 1216, reputation: 69, primaryColor: '#1D4ED8', secondaryColor: '#FACC15', expectation: '初の主要大会出場' },
  { code: 'THA', name: 'タイ', shortName: 'THA', flag: '🇹🇭', confederation: 'AFC', points: 1211, reputation: 67, primaryColor: '#1E3A8A', secondaryColor: '#DC2626', expectation: '東南アジア王者・アジア杯躍進' },
  { code: 'MOZ', name: 'モザンビーク', shortName: 'MOZ', flag: '🇲🇿', confederation: 'CAF', points: 1205, reputation: 66, primaryColor: '#DC2626', secondaryColor: '#FACC15', expectation: 'AFCON出場' },
  { code: 'GUA', name: 'グアテマラ', shortName: 'GUA', flag: '🇬🇹', confederation: 'CONCACAF', points: 1198, reputation: 66, primaryColor: '#FFFFFF', secondaryColor: '#38BDF8', expectation: 'ゴールドカップ決勝T' },
  { code: 'KAZ', name: 'カザフスタン', shortName: 'KAZ', flag: '🇰🇿', confederation: 'UEFA', points: 1192, reputation: 67, primaryColor: '#0284C7', secondaryColor: '#FACC15', expectation: '欧州予選善戦' },
  { code: 'PLE', name: 'パレスチナ', shortName: 'PLE', flag: '🇵🇸', confederation: 'AFC', points: 1186, reputation: 66, primaryColor: '#DC2626', secondaryColor: '#16A34A', expectation: 'アジア杯出場' },
  { code: 'SYR', name: 'シリア', shortName: 'SYR', flag: '🇸🇾', confederation: 'AFC', points: 1181, reputation: 66, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: 'アジア杯上位' },
  { code: 'TRN', name: 'トリニダード・トバゴ', shortName: 'TRI', flag: '🇹🇹', confederation: 'CONCACAF', points: 1176, reputation: 66, primaryColor: '#DC2626', secondaryColor: '#171717', expectation: 'ゴールドカップ出場' },
  { code: 'KEN', name: 'ケニア', shortName: 'KEN', flag: '🇰🇪', confederation: 'CAF', points: 1170, reputation: 65, primaryColor: '#DC2626', secondaryColor: '#16A34A', expectation: 'AFCON復帰' },
  { code: 'VNM', name: 'ベトナム', shortName: 'VIE', flag: '🇻🇳', confederation: 'AFC', points: 1164, reputation: 66, primaryColor: '#DC2626', secondaryColor: '#FACC15', expectation: 'アジア杯ベスト8目標' },
  { code: 'GNB', name: 'ギニアビサウ', shortName: 'GNB', flag: '🇬🇼', confederation: 'CAF', points: 1158, reputation: 67, primaryColor: '#DC2626', secondaryColor: '#FACC15', expectation: 'AFCON出場' },
  { code: 'AZE', name: 'アゼルバイジャン', shortName: 'AZE', flag: '🇦🇿', confederation: 'UEFA', points: 1152, reputation: 66, primaryColor: '#0284C7', secondaryColor: '#DC2626', expectation: 'ネーションズ健闘' },
  { code: 'IDN', name: 'インドネシア', shortName: 'IDN', flag: '🇮🇩', confederation: 'AFC', points: 1148, reputation: 68, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: 'W杯初出場挑戦' },
  { code: 'CYP', name: 'キプロス', shortName: 'CYP', flag: '🇨🇾', confederation: 'UEFA', points: 1142, reputation: 65, primaryColor: '#FFFFFF', secondaryColor: '#1D4ED8', expectation: 'ネーションズ残留' },
  { code: 'IND', name: 'インド', shortName: 'IND', flag: '🇮🇳', confederation: 'AFC', points: 1136, reputation: 64, primaryColor: '#0284C7', secondaryColor: '#EA580C', expectation: 'アジア杯出場' },
  { code: 'MAS', name: 'マレーシア', shortName: 'MAS', flag: '🇲🇾', confederation: 'AFC', points: 1130, reputation: 64, primaryColor: '#FACC15', secondaryColor: '#171717', expectation: 'アジア杯突破' },
  { code: 'LVA', name: 'ラトビア', shortName: 'LVA', flag: '🇱🇻', confederation: 'UEFA', points: 1122, reputation: 64, primaryColor: '#7F1D1D', secondaryColor: '#FFFFFF', expectation: '欧州予選健闘' },
  { code: 'LTU', name: 'リトアニア', shortName: 'LTU', flag: '🇱🇹', confederation: 'UEFA', points: 1116, reputation: 64, primaryColor: '#FACC15', secondaryColor: '#16A34A', expectation: 'ネーションズ健闘' },
  { code: 'FIJ', name: 'フィジー', shortName: 'FIJ', flag: '🇫🇯', confederation: 'OFC', points: 1095, reputation: 60, primaryColor: '#FFFFFF', secondaryColor: '#0284C7', expectation: 'OFC上位進出' },
  { code: 'TAH', name: 'タヒチ', shortName: 'TAH', flag: '🇵🇫', confederation: 'OFC', points: 1082, reputation: 60, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: 'OFC上位進出' },
  { code: 'SOL', name: 'ソロモン諸島', shortName: 'SOL', flag: '🇸🇧', confederation: 'OFC', points: 1068, reputation: 59, primaryColor: '#1D4ED8', secondaryColor: '#FACC15', expectation: 'OFC上位進出' },
  { code: 'PNG', name: 'パプアニューギニア', shortName: 'PNG', flag: '🇵🇬', confederation: 'OFC', points: 1054, reputation: 58, primaryColor: '#DC2626', secondaryColor: '#171717', expectation: 'OFC健闘' },
  { code: 'NCL', name: 'ニューカレドニア', shortName: 'NCL', flag: '🇳🇨', confederation: 'OFC', points: 1041, reputation: 58, primaryColor: '#1D4ED8', secondaryColor: '#FFFFFF', expectation: 'OFC上位挑戦' },
  { code: 'AND', name: 'アンドラ', shortName: 'AND', flag: '🇦🇩', confederation: 'UEFA', points: 998, reputation: 58, primaryColor: '#1D4ED8', secondaryColor: '#DC2626', expectation: '欧州予選健闘' },
  { code: 'GIB', name: 'ジブラルタル', shortName: 'GIB', flag: '🇬🇮', confederation: 'UEFA', points: 942, reputation: 57, primaryColor: '#DC2626', secondaryColor: '#FFFFFF', expectation: '欧州予選健闘' }
];

const NATIONALITY_ALIAS_MAP: Record<string, string> = {
  'アルゼンチン': 'ARG', 'Argentina': 'ARG',
  'フランス': 'FRA', 'France': 'FRA',
  'スペイン': 'ESP', 'Spain': 'ESP',
  'イングランド': 'ENG', 'England': 'ENG', 'イギリス': 'ENG',
  'ブラジル': 'BRA', 'Brazil': 'BRA',
  'ポルトガル': 'POR', 'Portugal': 'POR',
  'オランダ': 'NED', 'Netherlands': 'NED',
  'ベルギー': 'BEL', 'Belgium': 'BEL',
  'イタリア': 'ITA', 'Italy': 'ITA',
  'ドイツ': 'GER', 'Germany': 'GER',
  'ウルグアイ': 'URU', 'Uruguay': 'URU',
  'コロンビア': 'COL', 'Colombia': 'COL',
  'クロアチア': 'CRO', 'Croatia': 'CRO',
  'モロッコ': 'MAR', 'Morocco': 'MAR',
  '日本': 'JPN', 'Japan': 'JPN',
  'アメリカ': 'USA', 'アメリカ合衆国': 'USA', 'USA': 'USA',
  'セネガル': 'SEN', 'Senegal': 'SEN',
  'スイス': 'SUI', 'Switzerland': 'SUI',
  'メキシコ': 'MEX', 'Mexico': 'MEX',
  'デンマーク': 'DEN', 'Denmark': 'DEN',
  'イラン': 'IRN', 'オーストリア': 'AUT', '韓国': 'KOR', '大韓民国': 'KOR',
  'エクアドル': 'ECU', 'ウクライナ': 'UKR', 'オーストラリア': 'AUS',
  'トルコ': 'TUR', 'スウェーデン': 'SWE', 'ウェールズ': 'WAL',
  'ハンガリー': 'HUN', 'セルビア': 'SRB', 'カナダ': 'CAN',
  'エジプト': 'EGY', 'ポーランド': 'POL', 'パラグアイ': 'PAR',
  'ノルウェー': 'NOR', 'アルジェリア': 'ALG', 'ペルー': 'PER',
  'コートジボワール': 'CIV', 'ロシア': 'RUS', 'ナイジェリア': 'NGA',
  'ギリシャ': 'GRE', 'スコットランド': 'SCO', 'ルーマニア': 'ROU',
  'チェコ': 'CZE', 'チュニジア': 'TUN', 'ベネズエラ': 'VEN',
  'スロバキア': 'SVK', 'カメルーン': 'CMR', 'チリ': 'CHI',
  'マリ': 'MLI', 'パナマ': 'PAN', 'カタール': 'QAT', 'コスタリカ': 'CRC',
  'スロベニア': 'SVN', '南アフリカ': 'RSA', 'イラク': 'IRQ', 'ウズベキスタン': 'UZB',
  'アイルランド': 'IRL', 'サウジアラビア': 'KSA', 'DRコンゴ': 'COD', 'コンゴ民主共和国': 'COD',
  'ヨルダン': 'JOR', 'ブルキナファソ': 'BFA', 'ジャマイカ': 'JAM', 'アルバニア': 'ALB',
  'UAE': 'UAE', 'フィンランド': 'FIN', '北マケドニア': 'MKD', 'ジョージア': 'GEO',
  'ボスニア・ヘルツェゴビナ': 'BIH', '北アイルランド': 'NIR', 'ガーナ': 'GHA',
  'アイスランド': 'ISL', 'ボリビア': 'BOL', 'ホンジュラス': 'HON', 'モンテネグロ': 'MNE',
  'イスラエル': 'ISR', 'オマーン': 'OMA', 'ギニア': 'GUI', 'アンゴラ': 'ANG',
  'ブルガリア': 'BUL', 'ニュージーランド': 'NZL', 'ガボン': 'GAB', 'ザンビア': 'ZAM',
  'カーボベルデ': 'CPV', 'バーレーン': 'BHR', '中国': 'CHN', 'ハイチ': 'HAI',
  'ルクセンブルク': 'LUX', 'アルメニア': 'ARM', 'コソボ': 'KOS', 'タイ': 'THA',
  'カザフスタン': 'KAZ', 'ギニアビサウ': 'GNB', 'アゼルバイジャン': 'AZE', 'インドネシア': 'IDN',
  'キプロス': 'CYP', 'ラトビア': 'LVA', 'リトアニア': 'LTU', 'アンドラ': 'AND', 'ジブラルタル': 'GIB'
};

export function resolveNationCodeFromNationality(nationality?: string): string | undefined {
  if (!nationality) return undefined;
  const trimmed = nationality.trim();
  if (NATIONALITY_ALIAS_MAP[trimmed]) return NATIONALITY_ALIAS_MAP[trimmed];
  const bySeed = FIFA_NATION_SEEDS.find(s => s.code === trimmed || s.name === trimmed);
  return bySeed?.code;
}

export function getNationSeed(nationCode: string): NationSeedSpec | undefined {
  return FIFA_NATION_SEEDS.find(s => s.code === nationCode);
}

export function createInitialFifaRankings(date: string = '2026-07-01'): FIFAWorldRankingEntry[] {
  const sorted = [...FIFA_NATION_SEEDS].sort((a, b) => b.points - a.points);
  return sorted.map((seed, idx) => ({
    nationCode: seed.code,
    nationName: seed.name,
    flag: seed.flag,
    confederation: seed.confederation,
    points: seed.points,
    previousPoints: seed.points,
    pointDelta: 0,
    rank: idx + 1,
    previousRank: idx + 1,
    rankDelta: 0,
    matchesPlayed: 0,
    recentForm: [],
    lastWindowRecord: { wins: 0, draws: 0, losses: 0, matches: 0 },
    lastUpdatedDate: date,
    history: [{ date, rank: idx + 1, points: seed.points }]
  }));
}
