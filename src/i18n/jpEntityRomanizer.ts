// Romanization helpers for J-League clubs and Japanese player names in EN/ES modes.
// Pure presentation-layer helper; never mutates saved GameWorldState.

export const JP_CLUB_ROMANIZATION: Array<[string, string]> = [
  ['フリーエージェント (無所属)', 'Free Agent (Unattached)'],
  ['北海道コンサドーレ札幌', 'Hokkaido Consadole Sapporo'],
  ['サンフレッチェ広島', 'Sanfrecce Hiroshima'],
  ['鹿島アントラーズ', 'Kashima Antlers'],
  ['アルビレックス新潟', 'Albirex Niigata'],
  ['アスルクラロ沼津', 'Azul Claro Numazu'],
  ['ジェフユナイテッド千葉', 'JEF United Chiba'],
  ['カマタマーレ讃岐', 'Kamatamare Sanuki'],
  ['ツエーゲン金沢', 'Zweigen Kanazawa'],
  ['ブラウブリッツ秋田', 'Blaublitz Akita'],
  ['テゲバジャーロ宮崎', 'Tegevajaro Miyazaki'],
  ['ギラヴァンツ北九州', 'Giravanz Kitakyushu'],
  ['モンテディオ山形', 'Montedio Yamagata'],
  ['ヴァンフォーレ甲府', 'Ventforet Kofu'],
  ['ヴァンラーレ八戸', 'Vanraure Hachinohe'],
  ['ファジアーノ岡山', 'Fagiano Okayama'],
  ['ヴィッセル神戸', 'Vissel Kobe'],
  ['川崎フロンターレ', 'Kawasaki Frontale'],
  ['横浜F・マリノス', 'Yokohama F. Marinos'],
  ['RB大宮アルディージャ', 'RB Omiya Ardija'],
  ['清水エスパルス', 'Shimizu S-Pulse'],
  ['名古屋グランパス', 'Nagoya Grampus'],
  ['アビスパ福岡', 'Avispa Fukuoka'],
  ['FC町田ゼルビア', 'FC Machida Zelvia'],
  ['V・ファーレン長崎', 'V-Varen Nagasaki'],
  ['ベガルタ仙台', 'Vegalta Sendai'],
  ['セレッソ大阪', 'Cerezo Osaka'],
  ['京都サンガF.C.', 'Kyoto Sanga FC'],
  ['水戸ホーリーホック', 'Mito HollyHock'],
  ['徳島ヴォルティス', 'Tokushima Vortis'],
  ['湘南ベルマーレ', 'Shonan Bellmare'],
  ['ジュビロ磐田', 'Jubilo Iwata'],
  ['東京ヴェルディ', 'Tokyo Verdy'],
  ['ガンバ大阪', 'Gamba Osaka'],
  ['浦和レッズ', 'Urawa Red Diamonds'],
  ['柏レイソル', 'Kashiwa Reysol'],
  ['サガン鳥栖', 'Sagan Tosu'],
  ['大分トリニータ', 'Oita Trinita'],
  ['ロアッソ熊本', 'Roasso Kumamoto'],
  ['カターレ富山', 'Kataller Toyama'],
  ['レノファ山口', 'Renofa Yamaguchi'],
  ['ガイナーレ鳥取', 'Gainare Tottori'],
  ['福島ユナイテッドFC', 'Fukushima United FC'],
  ['鹿児島ユナイテッドFC', 'Kagoshima United FC'],
  ['レノファ山口FC', 'Renofa Yamaguchi FC'],
  ['高知ユナイテッドSC', 'Kochi United SC'],
  ['レイラック滋賀FC', 'Reilac Shiga FC'],
  ['栃木シティ', 'Tochigi City'],
  ['福島ユナイテッド', 'Fukushima United'],
  ['鹿児島ユナイテッド', 'Kagoshima United'],
  ['AC長野パルセイロ', 'AC Nagano Parceiro'],
  ['松本山雅FC', 'Matsumoto Yamaga FC'],
  ['ザスパ群馬', 'Thespa Gunma'],
  ['SC相模原', 'SC Sagamihara'],
  ['いわきFC', 'Iwaki FC'],
  ['FC東京', 'FC Tokyo'],
  ['横浜FC', 'Yokohama FC'],
  ['FC今治', 'FC Imabari'],
  ['FC岐阜', 'FC Gifu'],
  ['FC大阪', 'FC Osaka'],
  ['FC琉球', 'FC Ryukyu'],
  ['藤枝MYFC', 'Fujieda MYFC'],
  ['栃木SC', 'Tochigi SC'],
  ['愛媛FC', 'Ehime FC'],
  ['奈良クラブ', 'Nara Club'],
  ['高知ユナイテッド', 'Kochi United'],
  // Official Short Names
  ['栃木C', 'Tochigi City'],
  ['横浜FM', 'Yokohama FM'],
  ['川崎F', 'Kawasaki'],
  ['FC東京', 'FC Tokyo'],
  ['東京V', 'Tokyo Verdy'],
  ['G大阪', 'Gamba Osaka'],
  ['C大阪', 'Cerezo Osaka'],
  ['FC大阪', 'FC Osaka'],
  ['無所属', 'Unattached'],
  ['神戸', 'Kobe'],
  ['広島', 'Hiroshima'],
  ['町田', 'Machida'],
  ['鹿島', 'Kashima'],
  ['名古屋', 'Nagoya'],
  ['福岡', 'Fukuoka'],
  ['浦和', 'Urawa'],
  ['京都', 'Kyoto'],
  ['水戸', 'Mito'],
  ['千葉', 'Chiba'],
  ['柏', 'Kashiwa'],
  ['清水', 'Shimizu'],
  ['長崎', 'Nagasaki'],
  ['岡山', 'Okayama'],
  ['湘南', 'Shonan'],
  ['新潟', 'Niigata'],
  ['磐田', 'Iwata'],
  ['札幌', 'Sapporo'],
  ['鳥栖', 'Tosu'],
  ['山形', 'Yamagata'],
  ['仙台', 'Sendai'],
  ['秋田', 'Akita'],
  ['いわき', 'Iwaki'],
  ['八戸', 'Hachinohe'],
  ['藤枝', 'Fujieda'],
  ['徳島', 'Tokushima'],
  ['甲府', 'Kofu'],
  ['大分', 'Oita'],
  ['沼津', 'Numazu'],
  ['大宮', 'Omiya'],
  ['今治', 'Imabari'],
  ['富山', 'Toyama'],
  ['宮崎', 'Miyazaki'],
  ['福島', 'Fukushima'],
  ['栃木', 'Tochigi'],
  ['群馬', 'Gunma'],
  ['相模原', 'Sagamihara'],
  ['松本', 'Matsumoto'],
  ['長野', 'Nagano'],
  ['金沢', 'Kanazawa'],
  ['岐阜', 'Gifu'],
  ['滋賀', 'Shiga'],
  ['奈良', 'Nara'],
  ['鳥取', 'Tottori'],
  ['山口', 'Yamaguchi'],
  ['讃岐', 'Sanuki'],
  ['愛媛', 'Ehime'],
  ['高知', 'Kochi'],
  ['北九州', 'Kitakyushu'],
  ['熊本', 'Kumamoto'],
  ['鹿児島', 'Kagoshima'],
  ['琉球', 'Ryukyu']
];

export const JP_STADIUM_ROMANIZATION: Array<[string, string]> = [
  ['金沢スタジアム（ゴーゴーカレースタジアム）', 'Kanazawa Go Go Curry Stadium'],
  ['PEACE STADIUM Connected by SoftBank', 'PEACE STADIUM Connected by SoftBank'],
  ['高知県立春野総合運動公園陸上競技場', 'Kochi Haruno Athletic Stadium'],
  ['岐阜メモリアルセンター長良川競技場', 'Gifu Nagaragawa Stadium'],
  ['茨城県立カシマサッカースタジアム', 'Kashima Soccer Stadium'],
  ['富山県総合運動公園陸上競技場', 'Toyama Athletic Stadium'],
  ['タピック県総ひやごんスタジアム', 'Tapic Kenso Hiyagon Stadium'],
  ['ミクニワールドスタジアム北九州', 'Mikuni World Stadium Kitakyushu'],
  ['Uvanceとどろきスタジアム by Fujitsu', 'Uvance Todoroki Stadium by Fujitsu'],
  ['ハワイアンズスタジアムいわき', 'Hawaiians Stadium Iwaki'],
  ['エディオンピースウイング広島', 'Edion Peace Wing Hiroshima'],
  ['パナソニック スタジアム 吹田', 'Panasonic Stadium Suita'],
  ['JIT リサイクルインク スタジアム', 'JIT Recycle Ink Stadium'],
  ['デンカビッグスワンスタジアム', 'Denka Big Swan Stadium'],
  ['とうほう・みんなのスタジアム', 'Toho Minna Stadium'],
  ['藤枝総合運動公園サッカー場', 'Fujieda Soccer Stadium'],
  ['愛鷹広域公園多目的競技場', 'Ashitaka Park Stadium'],
  ['サンガスタジアム by KYOCERA', 'Sanga Stadium by KYOCERA'],
  ['いちご宮崎新富サッカー場', 'Ichigo Miyazaki Shintomi Stadium'],
  ['三協フロンテア柏スタジアム', 'Sankyo Frontier Kashiwa Stadium'],
  ['レモンガススタジアム平塚', 'Lemon Gas Stadium Hiratsuka'],
  ['カンセキスタジアムとちぎ', 'Kanseki Stadium Tochigi'],
  ['東大阪市花園ラグビー場', 'Hanazono Rugby Stadium'],
  ['大和ハウス プレミストドーム', 'Daiwa House Premist Dome'],
  ['ユアテックスタジアム仙台', 'Yurtec Stadium Sendai'],
  ['ノエビアスタジアム神戸', 'Noevir Stadium Kobe'],
  ['ケーズデンキスタジアム水戸', "K's Denki Stadium Mito"],
  ['正田醤油スタジアム群馬', 'Shoda Shoyu Stadium Gunma'],
  ['ポカリスエットスタジアム', 'Pocari Sweat Stadium'],
  ['NDソフトスタジアム山形', 'ND Soft Stadium Yamagata'],
  ['相模原ギオンスタジアム', 'Sagamihara Gion Stadium'],
  ['NACK5スタジアム大宮', 'NACK5 Stadium Omiya'],
  ['ニッパツ三ツ沢球技場', 'NHK Spring Mitsuzawa Stadium'],
  ['IAIスタジアム日本平', 'IAI Stadium Nihondaira'],
  ['維新みらいふスタジアム', 'Ishin Me-Life Stadium'],
  ['フクダ電子アリーナ', 'Fukuda Denshi Arena'],
  ['ヨドコウ桜スタジアム', 'Yodoko Sakura Stadium'],
  ['ベスト電器スタジアム', 'Best Denki Stadium'],
  ['シティライトスタジアム', 'City Light Stadium'],
  ['駅前不動産スタジアム', 'Ekimae Real Estate Stadium'],
  ['プライフーズスタジアム', 'Prifoods Stadium'],
  ['レゾナックドーム大分', 'Resonac Dome Oita'],
  ['アシックス里山スタジアム', 'ASICS Satoyama Stadium'],
  ['平和堂HATOスタジアム', 'Heiwado HATO Stadium'],
  ['ロートフィールド奈良', 'Rohto Field Nara'],
  ['えがお健康スタジアム', 'Egao Kenko Stadium'],
  ['ニンジニアスタジアム', 'Ningineer Stadium'],
  ['町田GIONスタジアム', 'Machida GION Stadium'],
  ['埼玉スタジアム2002', 'Saitama Stadium 2002'],
  ['Axisバードスタジアム', 'Axis Bird Stadium'],
  ['サンプロ アルウィン', 'Sunpro Alwin'],
  ['ソユースタジアム', 'Soyu Stadium'],
  ['Pikaraスタジアム', 'Pikara Stadium'],
  ['長野Uスタジアム', 'Nagano U Stadium'],
  ['味の素スタジアム', 'Ajinomoto Stadium'],
  ['日産スタジアム', 'Nissan Stadium'],
  ['豊田スタジアム', 'Toyota Stadium'],
  ['ヤマハスタジアム', 'Yamaha Stadium'],
  ['白波スタジアム', 'Shiranami Stadium']
];

const JP_WORD_NAMES: Record<string, string> = {
  // Famous Japanese surnames & full/first names
  '遠藤': 'Endo', '三笘': 'Mitoma', '久保': 'Kubo', '冨安': 'Tomiyasu', '板倉': 'Itakura',
  '伊東': 'Ito', '中村': 'Nakamura', '南野': 'Minamino', '堂安': 'Doan', '鎌田': 'Kamada',
  '前田': 'Maeda', '上田': 'Ueda', '旗手': 'Hatate', '古橋': 'Furuhashi', '守田': 'Morita',
  '田中': 'Tanaka', '鈴木': 'Suzuki', '大迫': 'Osako', '菅原': 'Sugawara', '町田': 'Machida',
  '佐野': 'Sano', '藤田': 'Fujita', '小川': 'Ogawa', '武藤': 'Muto', '細谷': 'Hosoya',
  '高井': 'Takai', '長谷部': 'Hasebe', '佐藤': 'Sato', '高橋': 'Takahashi', '渡辺': 'Watanabe',
  '渡邉': 'Watanabe', '伊藤': 'Ito', '山本': 'Yamamoto', '小林': 'Kobayashi', '加藤': 'Kato',
  '吉田': 'Yoshida', '山田': 'Yamada', '佐々木': 'Sasaki', '山口': 'Yamaguchi', '松本': 'Matsumoto',
  '井上': 'Inoue', '木村': 'Kimura', '林': 'Hayashi', '斎藤': 'Saito', '齊藤': 'Saito',
  '齋藤': 'Saito', '清水': 'Shimizu', '山崎': 'Yamazaki', '阿部': 'Abe', '森': 'Mori',
  '池田': 'Ikeda', '橋本': 'Hashimoto', '石川': 'Ishikawa', '石井': 'Ishii', '近藤': 'Kondo',
  '坂本': 'Sakamoto', '青木': 'Aoki', '藤井': 'Fujii', '西村': 'Nishimura', '福田': 'Fukuda',
  '太田': 'Ota', '三浦': 'Miura', '藤原': 'Fujiwara', '岡本': 'Okamoto', '松田': 'Matsuda',
  '中川': 'Nakagawa', '中野': 'Nakano', '原田': 'Harada', '小野': 'Ono', '竹内': 'Takeuchi',
  '金子': 'Kaneko', '和田': 'Wada', '中山': 'Nakayama', '石田': 'Ishida', '森田': 'Morita',
  '原': 'Hara', '柴田': 'Shibata', '酒井': 'Sakai', '工藤': 'Kudo', '横山': 'Yokoyama',
  '宮崎': 'Miyazaki', '宮本': 'Miyamoto', '内田': 'Uchida', '高木': 'Takagi', '安藤': 'Ando',
  '谷口': 'Taniguchi', '大野': 'Ono', '高田': 'Takada', '丸山': 'Maruyama', '今井': 'Imai',
  '河野': 'Kawano', '藤本': 'Fujimoto', '村田': 'Murata', '武田': 'Takeda', '上野': 'Ueno',
  '杉山': 'Sugiyama', '増田': 'Masuda', '平野': 'Hirano', '大塚': 'Otsuka', '千葉': 'Chiba',
  '松井': 'Matsui', '岩崎': 'Iwasaki', '桜井': 'Sakurai', '櫻井': 'Sakurai', '木下': 'Kinoshita',
  '松尾': 'Matsuo', '菊地': 'Kikuchi', '菊池': 'Kikuchi', '渡部': 'Watabe', '杉本': 'Sugimoto',
  '大西': 'Onishi', '世瀬': 'Yonese', '前川': 'Maekawa', '普光院': 'Fukoin', '扇原': 'Ogihara',
  '井手口': 'Ideguchi', '宮代': 'Miyashiro', '初瀬': 'Hatsuse', '新井': 'Arai', '鍬先': 'Kuwasaki',
  '飯野': 'Iino', '広瀬': 'Hirose', '岩波': 'Iwanami', '汰木': 'Yuruki', '荒木': 'Araki',
  '塩谷': 'Shiotani', '川辺': 'Kawabe', '満田': 'Mitsuta', '越道': 'Koshimichi', '東': 'Higashi',
  '中島': 'Nakashima', '川浪': 'Kawanami', '山川': 'Yamakawa', '本田': 'Honda', '本多': 'Honda',
  '山内': 'Yamauchi', '高瀬': 'Takase', '相澤': 'Aizawa', '近石': 'Chikaishi', '蓑田': 'Minoda',
  '稲積': 'Inazumi', '藤嵜': 'Fujisaki', '妹尾': 'Seno', '音泉': 'Otoizumi', '國分': 'Kokubu',
  '坪井': 'Tsuboi', '武部': 'Takebe', '篠崎': 'Shinozaki', '川又': 'Kawamata', '赤塚': 'Akatsuka',
  '宮脇': 'Miyawaki', '柳町': 'Yanagimachi', '馬場': 'Baba', '知念': 'Chinen', '蜂須賀': 'Hachisuka',
  '嵯峨': 'Saga', '児玉': 'Kodama', '柿谷': 'Kakitani', '日向': 'Hyuga', '六反': 'Rokutan',
  '布施': 'Fuse', '犬飼': 'Inukai', '鵜木': 'Unoki', '諏訪': 'Suwa', '櫛引': 'Kushibiki',
  '猪狩': 'Igari', '米原': 'Yonehara', '小池': 'Koike', '長澤': 'Nagasawa', '野村': 'Nomura',
  '大森': 'Omori', '平原': 'Hirahara', '関': 'Seki', '森下': 'Morishita', '奥田': 'Okuda', '池ヶ谷': 'Ikegaya',
  // Common given names
  '勇也': 'Yuya', '嘉紀': 'Yoshinori', '黛也': 'Daiya', '哲史': 'Tetsushi', '高徳': 'Gotoku',
  '貴宏': 'Takahiro', '陽介': 'Yosuke', '大樹': 'Daiki', '大聖': 'Taisei', '亮': 'Ryo',
  '章太': 'Shota', '流帆': 'Ryuho', '勇喜': 'Yuki', '祐弥': 'Yuya', '七聖': 'Nanasei',
  '陸斗': 'Rikuto', '未月': 'Mitsuki', '拓也': 'Takuya', '汐生': 'Shio', '翔': 'Sho',
  '辰徳': 'Tatsunori', '十藏': 'Juzo', '虹七': 'Nijina', '康也': 'Koya', '敬介': 'Keisuke',
  '隼人': 'Hayato', '司': 'Tsukasa', '駿': 'Shun', '誠': 'Makoto', '陸次樹': 'Mutsuki',
  '俊希': 'Shunki', '就斗': 'Shuto', '泰志': 'Taishi', '吾郎': 'Goro', '草太': 'Sota',
  '洋太朗': 'Yotaro', '愛簾': 'Aren', '啓人': 'Hiroto', '太郎': 'Taro', '大河': 'Taiga',
  '裕介': 'Yusuke', '勝俉': 'Shogo', '哲平': 'Teppei', '広大': 'Kodai', '大介': 'Daisuke',
  '智貴': 'Tomoki', '直哉': 'Naoya', '悠人': 'Yuto', '健太': 'Kenta', '健': 'Ken',
  '薫': 'Kaoru', '建英': 'Takefusa', '航': 'Wataru', '洋輝': 'Hiroki', '彩艶': 'Zion',
  '由勢': 'Yukinari', '浩樹': 'Koki', '海舟': 'Kaishu', '航基': 'Koki', '真大': 'Mao',
  '幸大': 'Kota', '純也': 'Junya', '敬斗': 'Keito', '拓実': 'Takumi', '律': 'Ritsu',
  '大地': 'Daichi', '大然': 'Daizen', '綺世': 'Ayase', '怜央': 'Reo', '亨梧': 'Kyogo',
  '英正': 'Hidemasa', '碧': 'Ao', '達弥': 'Tatsuya', '大誠': 'Taisei', '隆暉': 'Ryuki',
  '滉': 'Ko', '太一': 'Taichi', '陽平': 'Yohei', '晃': 'Akira', '翼': 'Tsubasa',
  '蓮': 'Ren', '陸': 'Riku', '海': 'Kai', '颯太': 'Sota', '陽斗': 'Haruto',
  '拓真': 'Takuma', '優': 'Yu', '優太': 'Yuta', '直樹': 'Naoki', '圭太': 'Keita',
  '一輝': 'Kazuki', '和輝': 'Kazuki', '雄大': 'Yudai', '貴史': 'Takashi', '竜馬': 'Ryoma',
  '哲也': 'Tetsuya', '真司': 'Shinji', '圭佑': 'Keisuke', '雅彦': 'Masahiko', '憲剛': 'Kengo',
  '直人': 'Naoto', '浩司': 'Koji', '慎也': 'Shinya', '孝太': 'Kota', '俊輔': 'Shunsuke', '颯斗': 'Hayato'
};

// Complete phonetic readings for every single kanji occurring in JP player rosters
const KANJI_READING: Record<string, string> = {
  '谷':'tani','口':'guchi','裕':'yu','介':'suke','大':'dai','西':'nishi','勝':'katsu','俉':'go','相':'ai','澤':'zawa',
  '近':'chika','石':'ishi','哲':'tetsu','平':'pei','蓑':'mino','田':'ta','広':'hiro','稲':'ina','積':'zumi','藤':'fuji',
  '嵜':'saki','智':'tomo','貴':'taka','前':'mae','甲':'ko','気':'ki','妹':'se','尾':'o','直':'nao','哉':'ya',
  '音':'oto','泉':'izumi','翔':'sho','眞':'ma','國':'koku','分':'bu','将':'sho','山':'yama','内':'uchi','陸':'riku',
  '永':'naga','一':'kazu','真':'shin','佐':'sa','木':'ki','快':'kai','雪':'yuki','江':'e','悠':'yu','人':'to',
  '坪':'tsubo','井':'i','鏑':'kabu','瑞':'mizu','生':'ki','渡':'wata','邉':'nabe','健':'ken','太':'ta','尚':'nao',
  '幸':'yuki','武':'take','部':'be','洸':'ko','佑':'suke','久':'ku','保':'bo','択':'taku','者':'mono','夢':'yume',
  '辺':'be','濱':'hama','託':'taku','巳':'mi','篠':'shino','崎':'zaki','輝':'teru','和':'kazu','附':'tsuke','雄':'yu',
  '也':'ya','中':'naka','村':'mura','駿':'shun','菅':'suga','拓':'taku','鈴':'suzu','拳':'ken','士':'shi','郎':'ro',
  '徳':'nori','晃':'aki','持':'mochi','響':'hibiki','森':'mori','育':'iku','川':'kawa','又':'mata','堅':'ken','碁':'go',
  '赤':'aka','塚':'tsuka','伊':'i','東':'to','悦':'etsu','堀':'hori','二':'ji','昭':'aki','沼':'numa','航':'ko',
  '征':'yuki','宮':'miya','脇':'waki','茂':'shige','夫':'o','柳':'yanagi','町':'machi','魁':'kai','耀':'yo','津':'tsu',
  '匠':'sho','海':'kai','青':'ao','心':'shin','植':'ue','峻':'shun','名':'na','良':'yo','橋':'hashi','黒':'kuro',
  '謙':'ken','吾':'go','林':'hayashi','堂':'do','代':'shiro','司':'tsukasa','吉':'yoshi','朋':'tomo','樹':'ki','奥':'oku',
  '力':'riki','安':'yasu','祥':'sho','伍':'go','坂':'saka','楠':'kusu','阿':'a','野':'no','颯':'so','本':'moto',
  '啓':'hiro','柊':'shu','高':'taka','瀬':'se','聖':'sei','魚':'uo','里':'sato','五':'go','月':'zuki','星':'sei',
  '矢':'ya','辻':'tsuji','岡':'oka','別':'betsu','府':'fu','上':'ue','瑶':'yo','恵':'kei','原':'hara','志':'shi',
  '竜':'ryu','根':'ne','凌':'ryo','舞':'mai','行':'yuki','龍':'ryu','洋':'yo','斗':'to','古':'furu','陽':'yo',
  '桐':'kiri','耶':'ya','八':'ya','馬':'ba','場':'ba','晴':'haru','友':'tomo','喜':'yoshi','戸':'to','摩':'ma',
  '亘':'wataru','誠':'makoto','浩':'hiro','福':'fuku','丸':'maru','祐':'yu','氣':'ki','亮':'ryo','潤':'jun','南':'minami',
  '秀':'hide','仁':'jin','慧':'kei','長':'naga','暉':'ki','髙':'taka','椋':'ryo','汰':'ta','知':'chi','念':'nen',
  '工':'ku','蒼':'ao','郷':'go','家':'ie','之':'no','島':'shima','元':'moto','彦':'hiko','鎌':'kama','情':'jo',
  '滋':'shige','登':'nobo','諸':'moro','蜂':'hachi','須':'su','賀':'ga','孝':'taka','治':'haru','河':'kawa','才':'sai',
  '水':'mizu','磨':'ma','小':'ko','梶':'kaji','政':'masa','鹿':'shika','修':'shu','駒':'koma','嵯':'sa','峨':'ga',
  '理':'ri','有':'ari','那':'na','慶':'kei','速':'haya','慎':'shin','榎':'eno','風':'kaze','希':'ki','世':'yo',
  '俊':'shun','輔':'suke','児':'ko','玉':'dama','柿':'kaki','曜':'yo','朗':'ro','清':'kiyo','康':'yasu','今':'ima',
  '孫':'son','関':'seki','正':'masa','荒':'ara','滉':'ko','弘':'hiro','鳥':'tori','芳':'yoshi','純':'jun','卓':'taku',
  '三':'mi','怜':'reo','央':'o','嶽':'dake','惇':'jun','弓':'yumi','新':'arai','沢':'zawa','耕':'ko','宇':'u',
  '伸':'nobu','弥':'ya','鮎':'ayu','加':'ka','市':'ichi','吏':'ri','下':'shimo','稚':'waka','葉':'ba','幹':'miki',
  '敏':'toshi','椰':'ya','虎':'tora','見':'mi','宏':'hiro','光':'mitsu','作':'saku','翼':'tsubasa','碓':'usui','松':'matsu',
  '鴻':'ko','城':'jo','隼':'hayato','畑':'hata','隆':'ryu','間':'ma','天':'ama','笠':'kasa','泰':'tai','梨':'ri',
  '誉':'homare','綿':'wata','引':'biki','諒':'ryo','時':'toki','実':'mi','岩':'iwa','優':'yu','遼':'ryo','牧':'maki',
  '彰':'aki','常':'tsune','克':'katsu','鷹':'taka','壱':'ichi','明':'aki','住':'sumi','滝':'taki','越':'koshi','凱':'gai',
  '菊':'kiku','樋':'hi','金':'kim','珉':'min','冨':'tomi','砂':'suna','杉':'sugi','恭':'kyo','史':'shi','忽':'kotsu',
  '喬':'takashi','浮':'uki','進':'shin','昂':'ko','励':'rei','基':'ki','池':'ike','庄':'sho','乃':'no','雅':'masa',
  '峰':'mine','浦':'ura','勇':'yu','嶋':'shima','豊':'toyo','土':'tsuchi','信':'nobu','沖':'oki','後':'go','成':'nari',
  '斐':'hi','遠':'en','崚':'ryo','横':'yoko','文':'fumi','柱':'hashira','粟':'awa','飯':'ii','壮':'so','斉':'sai',
  '面':'men','薬':'yaku','寺':'tera','領':'ryo','白':'shira','角':'kaku','禹':'u','皓':'ko','十':'to','嵐':'arashi',
  '透':'toru','衣':'i','美':'mi','齊':'sai','秋':'aki','舘':'tate','利':'ri','瑠':'ru','偉':'i','悟':'go',
  '豪':'go','望':'nozomi','想':'so','空':'sora','稀':'ki','櫻':'saku','庭':'ba','立':'tachi','亜':'a','都':'to',
  '並':'nami','賢':'ken','凜':'rin','酒':'sa','達':'tatsu','百':'momo','嫁':'yome','阪':'saka','弦':'gen','温':'on',
  '階':'kai','敬':'kei','普':'fu','院':'in','富':'fuku','樫':'gashi','條':'jo','敦':'atsu','充':'mitsu','蛍':'hotaru',
  '流':'ryu','牛':'ushi','末':'sue','瑛':'ei','臼':'usu','貫':'nuki','宗':'so','深':'fuka','港':'minato','麻':'asa',
  '竹':'take','佳':'ka','鯰':'namazu','澪':'mio','饗':'kyo','維':'i','聡':'satoshi','烈':'retsu','飛':'to','丈':'jo',
  '栗':'kuri','煥':'kan','樺':'kaba','織':'ori','旭':'asahi','建':'ken','若':'waka','躯':'ku','濵':'hama','昇':'sho',
  '辰':'tatsu','来':'rai','紀':'ki','春':'haru','神':'kami','涼':'ryo','英':'ei','將':'sho','誓':'sei','外':'soto',
  '己':'mi','圓':'en','道':'michi','淳':'jun','寛':'hiro','順':'jun','増':'masu','所':'tokoro','庵':'an','篤':'atsu',
  '廣':'hiro','嶺':'mine','迫':'sako','嘉':'yoshi','黛':'dai','扇':'ogi','手':'te','初':'hatsu','塩':'shio','満':'mitsu',
  '次':'ji','昌':'masa','子':'ko','源':'gen','兵':'hyo','早':'haya','通':'michi','郁':'iku','万':'man','柴':'shiba',
  '岳':'gaku','師':'shi','半':'han','彩':'aya','周':'shu','邊':'be','橘':'tachibana','創':'so','博':'hiro','畠':'hata',
  '槙':'maki','鎮':'chin','鉉':'hyun','香':'ka','重':'shige','垣':'gaki','細':'hoso','権':'gon','綺':'aya','乾':'inui',
  '北':'kita','嗣':'tsugu','章':'sho','帆':'ho','多':'ta','鍬':'kuwa','先':'saki','七':'nana','未':'mi','波':'nami',
  '汐':'shio','藏':'zo','虹':'niji','就':'shu','浪':'nami','草':'so','愛':'a','簾':'ren','地':'chi','薄':'usu',
  '覇':'ha','仙':'sen','頭':'zu','準':'jun','雷':'rai','禅':'zen','芦':'ashi','桑':'kuwa','侃':'kan','圭':'kei',
  '食':'shoku','倉':'kura','倫':'rin','湧':'yu','栄':'ei','翁':'o','仲':'naka','舩':'funa','貝':'kai','溝':'mizo',
  '楓':'kaede','染':'some','唯':'yui','齋':'sai','功':'ko','綱':'tsuna','千':'chi','享':'kyo','為':'tame','埜':'no',
  '門':'kado','兼':'kane','俵':'tawara','柏':'kashiwa','剛':'go','渓':'kei','斎':'sai','允':'in','零':'rei','肥':'koe',
  '際':'kiwa','由':'yu','奏':'so','日':'hyu','向':'ga','結':'yui','宅':'yake','椎':'shii','詩':'uta','旺':'o',
  '倍':'bai','榊':'sakaki','杏':'an','冬':'fuyu','逸':'itsu','柾':'masa','紺':'kon','鶴':'tsuru','亀':'kame','我':'ga',
  '寿':'kotobuki','教':'nori','穂':'ho','葵':'aoi','黎':'rei','歩':'ayu','居':'i','牲':'se','舜':'shun','凛':'rin',
  '義':'yoshi','宜':'gi','助':'suke','亨':'toru','米':'yone','犬':'inu','飼':'kai','屋':'ya','記':'ki','崇':'takashi',
  '渕':'fuchi','守':'mori','片':'kata','巧':'taku','郡':'gun','璃':'ri','梧':'go','潮':'shio','室':'muro','彗':'sui',
  '塁':'rui','遥':'haru','蓮':'ren','詠':'ei','晟':'sei','茨':'ibara','夕':'yu','竿':'sao','毅':'ki','規':'ki',
  '鵜':'u','諏':'su','訪':'wa','朝':'asa','侑':'yu','季':'ki','得':'e','能':'no','恒':'tsune','絢':'aya',
  '暁':'akira','櫛':'kushi','后':'ko','憲':'ken','善':'zen','依':'yori','朴':'park','宋':'song','範':'nori','琉':'ryu',
  '浅':'asa','廉':'ren','窪':'kubo','稜':'ryo','燦':'san','輪':'wa','授':'ju','開':'kai','起':'ki','岸':'kishi',
  '碇':'ikari','椿':'tsubaki','猪':'i','狩':'gari','呉':'go','照':'teru','洵':'jun','牟':'mu','禮':'rei','杜':'mori',
  '宣':'nobu','資':'suke','槻':'tsuki','圍':'kakoi','吹':'fuki','曽':'so','騎':'ki','瀧':'taki','徹':'toru','京':'kyo',
  '右':'u','馨':'kaoru','梓':'azu','當':'to','在':'ari','針':'hari','丹':'tan','研':'ken','渉':'wataru','尻':'jiri',
  '麗':'rei','熊':'kuma','陣':'jin','倖':'ko','張':'cho','息':'soku','践':'sen','任':'nin','継':'kei','譲':'jo',
  '渋':'shibu','蔵':'zo','夷':'ebisu','典':'nori','合':'ai','孟':'takeshi','出':'de','思':'shi','努':'tsutomu','凪':'nagi',
  '岐':'ki','楢':'nara','馳':'hase','梅':'ume','願':'gan','湯':'yu','鼻':'hana','六':'roku','反':'tan','奈':'na',
  '玄':'gen','好':'yoshi','薩':'satsu','敷':'shiki','許':'kyo','桜':'saku','布':'fu','施':'se','学':'manabu','宝':'takara',
  '納':'osamu','定':'sada','浜':'hama','邨':'mura','連':'ren','棚':'tana','尭':'takashi','渚':'nagisa','船':'funa','厳':'gen',
  '萩':'hagi','王':'wang','慈':'ji','鏡':'kagami','四':'shi','兆':'cho','箱':'hako','堤':'tsutsumi','祈':'inori','夏':'natsu',
  '蘭':'ran','板':'ita','寄':'yori','羽':'ha','緋':'hi','麟':'rin','袴':'hakama','李':'lee','頌':'sho','令':'rei',
  '鍵':'kagi','紋':'aya','湊':'minato','捷':'sho','芝':'shiba','碧':'ao','景':'kei','栖':'su','閑':'kan','果':'ka',
  '奨':'sho','端':'hata','皇':'ko','﨑':'zaki','栁':'yanagi','々':'',
  '煌':'ko','公':'kimi','濃':'no','舟':'shu','德':'toku','叶':'kana','桂':'kei','落':'ochi',
  '袈':'ke','琢':'taku','紅':'ko','啄':'taka','添':'soe','玲':'rei','實':'mi','自':'ji',
  '唐':'to','穣':'jo','押':'oshi','畝':'une','串':'kushi','岑':'mine','准':'jun','比':'hi',
  '考':'ko','扶':'fu','至':'shi','恩':'on','盤':'ban','絆':'kizuna','惠':'kei','芹':'seri',
  '鍋':'nabe','櫂':'kai','桃':'momo','鄭':'jung','途':'to','制':'sei','取':'tori','銀':'gin',
  '姿':'ji','抜':'nuki','爲':'tame','務':'tsutomu','袋':'bukuro','官':'kan','盛':'mori','桒':'kuwa',
  '愁':'shu','州':'shu','氏':'uji','柚':'yuzu','姫':'hime','品':'shina','暖':'dan','鉄':'tetsu',
  '駕':'ga','頼':'rai','左':'sa','楼':'ro','惟':'i','朱':'shu','淺':'asa','晏':'an',
  '猿':'saru','遙':'haru','拡':'kaku','陵':'ryo','壯':'so','匡':'masa','僚':'ryo','尋':'hiro',
  '莉':'ri','韻':'in','稔':'minoru','伶':'rei','疾':'haya','尹':'yoon','爪':'tsume','乗':'nori',
  '凰':'o','遊':'yu','晋':'shin','祉':'shi','同':'do','羚':'rei','男':'o','磯':'iso',
  '朔':'saku','共':'tomo','働':'do','隠':'kaku','祇':'gi','伝':'den','礼':'rei','綾':'aya',
  '脩':'shu','琥':'ko','棟':'to','留':'ru','羅':'ra','堺':'sakai','巻':'maki','琳':'rin',
  '鬼':'oni','鎖':'sa','華':'ka','奎':'kei','漣':'ren','丞':'jo','竣':'shun','皐':'satsuki',
  '笹':'sasa','強':'tsuyoshi','玖':'ku','獅':'shi','楽':'raku','峯':'mine','鎭':'chin','洪':'hong',
  '冴':'sae','衞':'e','笛':'fue','珠':'ju','韓':'han','臣':'omi','陀':'da','入':'iri',
  '揮':'ki','方':'ho','秦':'hata','佃':'tsukuda','勘':'kan','毛':'mo','迅':'jin','欽':'kin',
  '庸':'yo','護':'mamo','升':'masu','掛':'kake','嶌':'shima','倭':'ya','枠':'waku'
};

const KATA_DIGRAPHS: Record<string, string> = {
  キャ:'kya',キュ:'kyu',キョ:'kyo',ギャ:'gya',ギュ:'gyu',ギョ:'gyo',
  シャ:'sha',シュ:'shu',ショ:'sho',シェ:'she',ジャ:'ja',ジュ:'ju',ジョ:'jo',ジェ:'je',
  チャ:'cha',チュ:'chu',チョ:'cho',チェ:'che',ニャ:'nya',ニュ:'nyu',ニョ:'nyo',
  ヒャ:'hya',ヒュ:'hyu',ヒョ:'hyo',ビャ:'bya',ビュ:'byu',ビョ:'byo',
  ピャ:'pya',ピュ:'pyu',ピョ:'pyo',ミャ:'mya',ミュ:'myu',ミョ:'myo',
  リャ:'rya',リュ:'ryu',リョ:'ryo',ファ:'fa',フィ:'fi',フェ:'fe',フォ:'fo',フュ:'fyu',
  ヴァ:'va',ヴィ:'vi',ヴェ:'ve',ヴォ:'vo',ヴュ:'vyu',
  ティ:'ti',テュ:'tyu',ディ:'di',デュ:'dyu',トゥ:'tu',ドゥ:'du',
  ウィ:'wi',ウェ:'we',ウォ:'wo',クァ:'kwa',ツァ:'tsa',イェ:'ye',
  きゃ:'kya',きゅ:'kyu',きょ:'kyo',ぎゃ:'gya',ぎゅ:'gyu',ぎょ:'gyo',
  しゃ:'sha',しゅ:'shu',しょ:'sho',じゃ:'ja',じゅ:'ju',じょ:'jo',
  ちゃ:'cha',ちゅ:'chu',ちょ:'cho',にゃ:'nya',にゅ:'nyu',にょ:'nyo',
  ひゃ:'hya',ひゅ:'hyu',ひょ:'hyo',びゃ:'bya',びゅ:'byu',びょ:'byo',
  ぴゃ:'pya',ぴゅ:'pyu',ぴょ:'pyo',みゃ:'mya',みゅ:'myu',みょ:'myo',
  りゃ:'rya',りゅ:'ryu',りょ:'ryo'
};

const KATA_MONOGRAPHS: Record<string, string> = {
  ア:'a',イ:'i',ウ:'u',エ:'e',オ:'o',カ:'ka',キ:'ki',ク:'ku',ケ:'ke',コ:'ko',
  ガ:'ga',ギ:'gi',グ:'gu',ゲ:'ge',ゴ:'go',サ:'sa',シ:'shi',ス:'su',セ:'se',ソ:'so',
  ザ:'za',ジ:'ji',ズ:'zu',ゼ:'ze',ゾ:'zo',タ:'ta',チ:'chi',ツ:'tsu',テ:'te',ト:'to',
  ダ:'da',ヂ:'ji',ヅ:'zu',デ:'de',ド:'do',ナ:'na',ニ:'ni',ヌ:'nu',ネ:'ne',ノ:'no',
  ハ:'ha',ヒ:'hi',フ:'fu',ヘ:'he',ホ:'ho',バ:'ba',ビ:'bi',ブ:'bu',ベ:'be',ボ:'bo',
  パ:'pa',ピ:'pi',プ:'pu',ペ:'pe',ポ:'po',マ:'ma',ミ:'mi',ム:'mu',メ:'me',モ:'mo',
  ヤ:'ya',ユ:'yu',ヨ:'yo',ラ:'ra',リ:'ri',ル:'ru',レ:'re',ロ:'ro',ワ:'wa',ヲ:'wo',ン:'n',
  ヴ:'vu',ァ:'a',ィ:'i',ゥ:'u',ェ:'e',ォ:'o',ャ:'ya',ュ:'yu',ョ:'yo',ヶ:'ga',
  あ:'a',い:'i',う:'u',え:'e',お:'o',か:'ka',き:'ki',く:'ku',け:'ke',こ:'ko',
  が:'ga',ぎ:'gi',ぐ:'gu',げ:'ge',ご:'go',さ:'sa',し:'shi',す:'su',せ:'se',そ:'so',
  ざ:'za',じ:'ji',ず:'zu',ぜ:'ze',ぞ:'zo',た:'ta',ち:'chi',つ:'tsu',て:'te',と:'to',
  だ:'da',ぢ:'ji',づ:'zu',で:'de',ど:'do',な:'na',に:'ni',ぬ:'nu',ね:'ne',の:'no',
  は:'ha',ひ:'hi',ふ:'fu',へ:'he',ほ:'ho',ば:'ba',び:'bi',ぶ:'bu',べ:'be',ぼ:'bo',
  ぱ:'pa',ぴ:'pi',ぷ:'pu',ぺ:'pe',ぽ:'po',ま:'ma',み:'mi',む:'mu',め:'me',も:'mo',
  や:'ya',ゆ:'yu',よ:'yo',ら:'ra',り:'ri',る:'ru',れ:'re',ろ:'ro',わ:'wa',を:'wo',ん:'n',
  ぁ:'a',ぃ:'i',ぅ:'u',ぇ:'e',ぉ:'o',ゃ:'ya',ゅ:'yu',ょ:'yo'
};

function capWord(w: string): string {
  if (!w) return w;
  return w.charAt(0).toUpperCase() + w.slice(1);
}

function transliterateKanaToken(tok: string): string {
  let out = '';
  let i = 0;
  while (i < tok.length) {
    const ch = tok[i];
    if (ch === 'ッ' || ch === 'っ') {
      const next2 = tok.slice(i + 1, i + 3);
      const next1 = tok[i + 1] || '';
      const mapped = KATA_DIGRAPHS[next2] || KATA_MONOGRAPHS[next1] || '';
      if (mapped && /^[a-z]/.test(mapped)) out += mapped[0];
      i += 1;
      continue;
    }
    if (ch === 'ー') {
      i += 1;
      continue;
    }
    const two = tok.slice(i, i + 2);
    if (KATA_DIGRAPHS[two]) {
      out += KATA_DIGRAPHS[two];
      i += 2;
      continue;
    }
    if (KATA_MONOGRAPHS[ch]) {
      out += KATA_MONOGRAPHS[ch];
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return capWord(out);
}

function transliterateJpToken(tok: string): string {
  if (JP_WORD_NAMES[tok]) return JP_WORD_NAMES[tok];
  // Pure kana token
  if (/^[\u3040-\u30ff]+$/.test(tok)) {
    return transliterateKanaToken(tok);
  }
  let buf = '';
  for (let i = 0; i < tok.length; i++) {
    const ch = tok[i];
    if (KANJI_READING[ch]) {
      buf += KANJI_READING[ch];
    } else if (/[\u3040-\u30ff]/.test(ch)) {
      buf += transliterateKanaToken(ch);
    } else {
      buf += ch;
    }
  }
  return capWord(buf);
}

/**
 * Replaces ONLY bilingual paren names ("遠藤 航 (Wataru Endo)") and the 61 J-League club names.
 * Safe to run on full prose strings without garbling untranslated Japanese words.
 */
export function romanizeClubsAndBilingualNames(raw: string): string {
  if (!raw || !/[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff]/.test(raw)) return raw;
  let out = raw;

  out = out.replace(
    /[\u30a1-\u30f6ー・]{2,}(?:\s+[\u30a1-\u30f6ー・]+)*\s*[（(]([A-Za-z][A-Za-zÀ-ÿ0-9.'\-\s]{1,40})[）)]/g,
    (_m, enName: string) => enName.trim()
  );
  out = out.replace(
    /([A-Za-z][A-Za-zÀ-ÿ0-9.'\-\s]{1,40})\s*[（(][\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff・\s]{1,}[）)]/g,
    (_m, enName: string) => enName.trim()
  );

  for (const [jp, en] of JP_STADIUM_ROMANIZATION) {
    if (out.includes(jp)) {
      out = out.split(jp).join(en);
    }
  }
  for (const [jp, en] of JP_CLUB_ROMANIZATION) {
    if (out.includes(jp)) {
      out = out.split(jp).join(en);
    }
  }
  return out;
}

export function looksLikeStandaloneJpName(raw: string): boolean {
  const s = raw.trim();
  if (!s || s.length > 48) return false;
  if (/[。、「」『』！？!\?\n,:]/.test(s)) return false;
  // Reject obvious Japanese prose particles/clauses/domain nouns/stat suffixes
  if (/[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff](は|が|を|に|で|へ|と|も|から|まで|より|ため|って|です|ます|した)/.test(s)) return false;
  if (/(\d+(?:歳|名|年|日|位|節|戦|勝|敗)|OVR|POT|€)/.test(s)) return false;
  if (/(未確認|未定|推定|移籍|契約|戦術|試合|監督|予算|週給|所属|年俸|補強|負傷|離脱|発表|確認|検討|相談|共有|協議|代表|選手|目標|信頼|評価|レンタル|買取|加入|退団|残留|本職|適性|類似|起用|経験|ポジション)/.test(s)) return false;
  return /^[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff々ー・\u00b7A-Za-zÀ-ÿ0-9.'()\-\s]+$/.test(s);
}

/**
 * Replaces J-League club names, parenthesized English names, and Japanese player names
 * with clean Latin equivalents for EN/ES presentation without modifying saved state.
 */
export function romanizeKnownJapaneseEntities(raw: string): string {
  if (!raw || !/[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff]/.test(raw)) return raw;
  let out = raw.replace(
    /[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff・\s]{1,24}\s*[（(]([A-Za-z][A-Za-zÀ-ÿ0-9.'\-\s]{1,40})[）)]/g,
    (_m, enName: string) => enName.trim()
  );
  out = romanizeClubsAndBilingualNames(out);

  if (!/[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff]/.test(out)) return out;

  // 3. Replace "Surname GivenName" Japanese personal names (Kanji/Kana) -> "Given Surname"
  out = out.replace(
    /([\u4e00-\u9faf\uf900-\ufaff々]{1,5})\s+([\u30a0-\u30ff\u4e00-\u9faf\uf900-\ufaff]{1,10})/g,
    (_m, fam: string, giv: string) => {
      const fEn = transliterateJpToken(fam);
      const gEn = transliterateJpToken(giv);
      return `${gEn} ${fEn}`;
    }
  );

  // 4. Replace remaining Katakana/Hiragana runs (e.g. ジェアン・パトリッキ -> Jean Patorikki, べ・ジョンミン -> Be Jonmin)
  out = out.replace(/[\u3041-\u3096\u30a1-\u30f6ーヶ]+(?:・[\u3041-\u3096\u30a1-\u30f6ーヶ]+)*/g, (m) =>
    m
      .split('・')
      .map(part => transliterateKanaToken(part))
      .join(' ')
  );

  // 5. Replace any isolated remaining Kanji/Kana runs
  out = out.replace(/[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff々]+/g, (tok) => transliterateJpToken(tok));

  return out;
}
