export type SnsCategory =
  | 'joy'
  | 'anger'
  | 'disappointment'
  | 'surprise'
  | 'player_praise'
  | 'player_criticism'
  | 'manager_opinion'
  | 'referee_var'
  | 'rival_banter'
  | 'neutral_take'
  | 'youth_hope'
  | 'transfer_contract';

export type SnsPersonaKind =
  | 'own_supporter'
  | 'opp_supporter'
  | 'rival_supporter'
  | 'neutral_fan'
  | 'pundit'
  | 'local_media';

export type SnsMatchOutcome =
  | 'win'
  | 'big_win'
  | 'draw'
  | 'loss'
  | 'big_loss'
  | 'comeback_win'
  | 'comeback_loss';

export type SnsLang = 'ja' | 'en' | 'es';

export interface SnsMatchFacts {
  outcome: SnsMatchOutcome;
  club: string;
  opp: string;
  rival: string;
  comp: string;
  scoreStr: string;
  uScore: number;
  oScore: number;
  scorer?: string;
  scorerMin?: number;
  oppScorer?: string;
  lateWinner: boolean;
  isComebackWin: boolean;
  isComebackLoss: boolean;
  isDerby: boolean;
  isFriendly?: boolean;
  isTitleClinched?: boolean;
  isRelegated?: boolean;
  isSacked?: boolean;
  isBigSigning?: boolean;
  hasRedCard: boolean;
  redCardClub?: string;
  hasPenalty: boolean;
  hasInjury: boolean;
  injuredName?: string;
  rankStr: string;
  streakStr: string;
  streakCount: number;
  streakType: 'win' | 'loss' | 'draw' | 'none';
  managerName: string;
  youthName: string;
  cleanSheet: boolean;
}

export interface SnsPersonaProfile {
  id: string;
  kind: SnsPersonaKind;
  author: string;
  handle: string;
  emoji: string;
  bgClass: string;
  roleJa: string;
  roleEn: string;
  roleEs: string;
}

export const ALL_SNS_CATEGORIES: SnsCategory[] = [
  'joy',
  'anger',
  'disappointment',
  'surprise',
  'player_praise',
  'player_criticism',
  'manager_opinion',
  'referee_var',
  'rival_banter',
  'neutral_take',
  'youth_hope',
  'transfer_contract'
];

export const SNS_PERSONA_POOL: SnsPersonaProfile[] = [
  { id: 'own_1', kind: 'own_supporter', author: 'ゴール裏のタケシ', handle: '@takeshi_curva', emoji: '⚽', bgClass: 'bg-emerald-600', roleJa: '自クラブサポ', roleEn: 'Home Fan', roleEs: 'Aficionado Local' },
  { id: 'own_2', kind: 'own_supporter', author: 'ミサキ@年チケ民', handle: '@misaki_st_pass', emoji: '🧣', bgClass: 'bg-teal-600', roleJa: '自クラブサポ', roleEn: 'Season Ticket Holder', roleEs: 'Abonada' },
  { id: 'own_3', kind: 'own_supporter', author: 'ケンタロウ', handle: '@kentaro_fc90', emoji: '🥁', bgClass: 'bg-cyan-600', roleJa: '自クラブサポ', roleEn: 'Club Supporter', roleEs: 'Hincha del Club' },
  { id: 'own_4', kind: 'own_supporter', author: 'ユイ＠アウェイ遠征', handle: '@yui_awaydays', emoji: '🚂', bgClass: 'bg-sky-600', roleJa: '自クラブサポ', roleEn: 'Away Traveler', roleEs: 'Viajera Visitante' },
  { id: 'own_5', kind: 'own_supporter', author: 'ヒデキ（古参）', handle: '@hideki_since98', emoji: '🏟️', bgClass: 'bg-blue-700', roleJa: '古参サポ', roleEn: 'Lifelong Fan', roleEs: 'Socio Veterano' },
  { id: 'own_6', kind: 'own_supporter', author: 'アヤカ', handle: '@ayaka_football', emoji: '📣', bgClass: 'bg-indigo-600', roleJa: '自クラブサポ', roleEn: 'Supporter', roleEs: 'Seguidora' },
  { id: 'own_7', kind: 'own_supporter', author: 'リョウ＠バックスタンド', handle: '@ryo_backstand', emoji: '🎫', bgClass: 'bg-emerald-700', roleJa: '自クラブサポ', roleEn: 'Matchday Regular', roleEs: 'Habitual del Estadio' },
  { id: 'own_8', kind: 'own_supporter', author: 'マモル', handle: '@mamoru_ultras', emoji: '🔊', bgClass: 'bg-green-700', roleJa: '自クラブサポ', roleEn: 'Ultra', roleEs: 'Grada de Animación' },
  { id: 'opp_1', kind: 'opp_supporter', author: 'OpponentEcho', handle: '@opp_echo_90', emoji: '👀', bgClass: 'bg-slate-600', roleJa: '相手サポ', roleEn: 'Away Fan', roleEs: 'Afición Rival' },
  { id: 'opp_2', kind: 'opp_supporter', author: 'アウェイスタンド太郎', handle: '@away_taro_fc', emoji: '🛡️', bgClass: 'bg-zinc-600', roleJa: '相手サポ', roleEn: 'Visiting Supporter', roleEs: 'Seguidor Visitante' },
  { id: 'opp_3', kind: 'opp_supporter', author: 'Marcos_Visita', handle: '@marcos_visita', emoji: '🚌', bgClass: 'bg-stone-600', roleJa: '相手サポ', roleEn: 'Opponent Fan', roleEs: 'Hincha Visitante' },
  { id: 'opp_4', kind: 'opp_supporter', author: 'サトシ＠遠征帰り', handle: '@satoshi_roadtrip', emoji: '🥤', bgClass: 'bg-neutral-600', roleJa: '相手サポ', roleEn: 'Away Day Fan', roleEs: 'Aficionado Rival' },
  { id: 'riv_1', kind: 'rival_supporter', author: 'ライバル観測者', handle: '@rival_watch_jp', emoji: '😏', bgClass: 'bg-rose-700', roleJa: 'ライバルサポ', roleEn: 'Rival Fan', roleEs: 'Rival Directo' },
  { id: 'riv_2', kind: 'rival_supporter', author: 'DerbyBantzz', handle: '@derby_bantzz', emoji: '🌶️', bgClass: 'bg-red-700', roleJa: 'ライバルサポ', roleEn: 'Rival Supporter', roleEs: 'Rival Eterno' },
  { id: 'riv_3', kind: 'rival_supporter', author: 'ElRival_99', handle: '@el_rival_99', emoji: '🍿', bgClass: 'bg-amber-700', roleJa: 'ライバルサポ', roleEn: 'Rival Fan', roleEs: 'Afición Contraria' },
  { id: 'riv_4', kind: 'rival_supporter', author: 'シンゴ＠隣町クラブ', handle: '@shingo_derby', emoji: '🧐', bgClass: 'bg-orange-700', roleJa: 'ライバルサポ', roleEn: 'Local Rival', roleEs: 'Rival de Ciudad' },
  { id: 'neu_1', kind: 'neutral_fan', author: '欧州リーグ夜更かし勢', handle: '@late_kickoff', emoji: '🌙', bgClass: 'bg-violet-600', roleJa: '中立ファン', roleEn: 'Neutral Fan', roleEs: 'Neutral' },
  { id: 'neu_2', kind: 'neutral_fan', author: 'WeekendFooty', handle: '@weekend_footy_', emoji: '📺', bgClass: 'bg-purple-600', roleJa: '中立ファン', roleEn: 'Neutral Viewer', roleEs: 'Espectador Neutral' },
  { id: 'neu_3', kind: 'neutral_fan', author: 'FútbolDeDomingo', handle: '@fut_domingo', emoji: '☕', bgClass: 'bg-fuchsia-700', roleJa: '中立ファン', roleEn: 'Casual Fan', roleEs: 'Fan del Fútbol' },
  { id: 'neu_4', kind: 'neutral_fan', author: 'データ観戦メモ', handle: '@xg_notebook', emoji: '📈', bgClass: 'bg-slate-700', roleJa: '中立ファン', roleEn: 'Stat Watcher', roleEs: 'Analista Amateur' },
  { id: 'pun_1', kind: 'pundit', author: '戦術アナリスト佐伯', handle: '@saeki_tactics', emoji: '📋', bgClass: 'bg-blue-800', roleJa: '解説者', roleEn: 'Tactical Pundit', roleEs: 'Analista Táctico' },
  { id: 'pun_2', kind: 'pundit', author: 'Coach_Review_Lab', handle: '@coach_review', emoji: '🎙️', bgClass: 'bg-cyan-800', roleJa: '解説者', roleEn: 'Match Analyst', roleEs: 'Comentarista' },
  { id: 'pun_3', kind: 'pundit', author: 'PizarraTácticaES', handle: '@pizarra_es', emoji: '🧭', bgClass: 'bg-teal-800', roleJa: '解説者', roleEn: 'Pundit', roleEs: 'Cronista Táctico' },
  { id: 'pun_4', kind: 'pundit', author: '元DFの視点', handle: '@ex_defender_eye', emoji: '🧠', bgClass: 'bg-indigo-800', roleJa: '解説者', roleEn: 'Former Pro', roleEs: 'Exjugador' },
  { id: 'med_1', kind: 'local_media', author: '地元紙フットボール班', handle: '@local_daily_fb', emoji: '📰', bgClass: 'bg-amber-800', roleJa: '地元メディア', roleEn: 'Local Press', roleEs: 'Prensa Local' },
  { id: 'med_2', kind: 'local_media', author: 'MatchdayWire', handle: '@matchday_wire', emoji: '📡', bgClass: 'bg-stone-700', roleJa: '地元メディア', roleEn: 'Club Beat Writer', roleEs: 'Redacción Local' },
  { id: 'med_3', kind: 'local_media', author: 'CrónicaDelEstadio', handle: '@cronica_estadio', emoji: '🖋️', bgClass: 'bg-zinc-700', roleJa: '地元メディア', roleEn: 'Stadium Reporter', roleEs: 'Diario Deportivo' },
  { id: 'med_4', kind: 'local_media', author: 'クラブ番記者・西村', handle: '@nishimura_beat', emoji: '🎤', bgClass: 'bg-emerald-900', roleJa: '番記者', roleEn: 'Beat Journalist', roleEs: 'Corresponsal' }
];

type TemplateFn = (f: SnsMatchFacts) => string;

function scorerClause(f: SnsMatchFacts, lang: SnsLang): string {
  if (!f.scorer) return lang === 'en' ? 'the attack' : lang === 'es' ? 'el ataque' : '攻撃陣';
  const minPart = f.scorerMin ? (lang === 'en' ? ` (${f.scorerMin}')` : lang === 'es' ? ` (${f.scorerMin}')` : `（${f.scorerMin}分）`) : '';
  return `${f.scorer}${minPart}`;
}

function outcomeShortJa(f: SnsMatchFacts): string {
  if (f.isComebackWin) return `逆転での${f.scoreStr}勝利`;
  if (f.isComebackLoss) return `逆転負けの${f.scoreStr}`;
  if (f.outcome === 'big_win') return `${f.scoreStr}の快勝`;
  if (f.outcome === 'big_loss') return `${f.scoreStr}の大敗`;
  if (f.outcome === 'win') return `${f.scoreStr}の勝利`;
  if (f.outcome === 'draw') return `${f.scoreStr}の引き分け`;
  return `${f.scoreStr}の敗戦`;
}

// ---------------------------------------------------------------------------
// JAPANESE BANK: 12 Categories × 26 genuinely distinct patterns = 312 patterns!
// ---------------------------------------------------------------------------
const JA_PATTERNS: Record<SnsCategory, TemplateFn[]> = {
  joy: [
    f => `${f.opp}相手に${outcomeShortJa(f)}、スタンドの一体感が今年一番だった。${f.streakStr}の流れを次節へ繋げたい。`,
    f => `試合終了の笛が鳴った瞬間、隣の見知らぬサポと肩を組みそうになった。${f.comp}での${f.scoreStr}は一生忘れない。`,
    f => `${f.club}のゴール裏から見届けた${f.scoreStr}。声がかれるまでチャントを歌い切った甲斐があったよ。`,
    f => `${f.lateWinner ? `${f.scorerMin || 85}分の土壇場弾で` : `${f.scoreStr}で`}奪った勝ち点3、帰りの夜道が驚くほど軽く感じる。`,
    f => `${f.cleanSheet ? '無失点で締めくくった完成度' : '殴り合いを制した勝負強さ'}が今日の${f.club}を象徴している。順位は${f.rankStr}。`,
    f => `前半の入りから気迫が違っていた。${f.opp}を飲み込んだ${f.scoreStr}の夜は祝杯をあげるしかない。`,
    f => `${f.isComebackWin ? '一度ひっくり返されても折れなかったメンタルに鳥肌が立った。' : '90分間集中を切らさなかった戦いぶりに拍手。'}${f.scoreStr}、文句なしの勝点3。`,
    f => `アウェイ席まで足を運んで本当によかった。${f.opp}の本拠地で勝ち取った${f.scoreStr}は格別の味。`,
    f => `テレビの前で思わず立ち上がった。${f.comp}で${f.opp}を破った${f.scoreStr}は今季のターニングポイントになりそう。`,
    f => `${scorerClause(f, 'ja')}のゴールでスタジアムの空気が一変した。あの歓声の地鳴りは現地でしか味わえない。`,
    f => `先週の鬱憤を晴らすには十分すぎる${f.scoreStr}。これで${f.rankStr}、上だけを見て突き進もう。`,
    f => `終盤に時計を何度も見ながら祈っていた分、タイムアップの安堵と高揚が押し寄せてきた。${f.opp}に${f.scoreStr}勝ち。`,
    f => `球際で一つも引かずに走り抜いた結果がこの${f.scoreStr}。選手全員に労いの拍手を送りたい。`,
    f => `${f.streakStr}という数字以上にチームが一つにまとまっている雰囲気が画面越しにも伝わってくる。`,
    f => `月曜の朝の満員電車すら乗り切れそうな気分。${f.club}が${f.opp}を${f.scoreStr}で下した週末、最高かよ。`,
    f => `守備のスライドも前線の連動も噛み合っていた。${f.scoreStr}で勝ち点を積み上げ、目標へ向かって視界良好。`,
    f => `今日はハイライトを寝る前に3回は見直す予定。${scorerClause(f, 'ja')}の冷静なフィニッシュに痺れた。`,
    f => `接戦をモノにできるチームは本当に強い。${f.opp}から奪った${f.scoreStr}の重みは終盤戦で必ず効いてくる。`,
    f => `子どもと一緒に観戦していて大興奮。${f.club}のユニフォームを着て帰る道すがら笑顔が止まらない。`,
    f => `序盤は少しヒヤリとしたけど、そこから立て直して${f.scoreStr}で仕留めるあたり地力が上がっている証拠。`,
    f => `${f.comp}の大事な一戦でこの集中力。${f.opp}に隙を見せず勝ち切った${f.club}を誇りに思う。`,
    f => `セカンドボールをことごとく拾い続け、最後は${f.scoreStr}で結実。泥臭さの中に確かな美しさがあった。`,
    f => `現地メディアも高く評価しそうな内容の${f.scoreStr}。${f.managerName}体制で積み上げてきたものが花開いた夜。`,
    f => `${f.isDerby ? 'ダービー制覇の興奮がまだ冷めない。' : ''}${f.opp}戦${f.scoreStr}、これだからフットボール観戦はやめられない。`,
    f => `帰り道の商店街までユニ姿の仲間だらけで活気に満ちていた。勝ち点3って街全体の空気を変える力があるな。`,
    f => `前半の我慢が後半の決定機につながった理想的な${f.scoreStr}。${f.rankStr}の座をがっちりキープした。`
  ],
  anger: [
    f => `${f.opp}相手の${outcomeShortJa(f)}は到底納得できない。戦う姿勢がピッチから欠け落ちていたように見えた。`,
    f => `リードを守り切れず${f.scoreStr}に持ち込まれる甘さ、もう何回目だ。同じ過ちをいつまで繰り返す気なんだ。`,
    f => `高いチケット代を払って雨の中駆けつけたサポに、この${f.scoreStr}の内容はさすがに失礼すぎる。`,
    f => `${f.hasRedCard ? '退場者を出した規律のなさも含めて' : '球際の弱さを含めて'}自滅としか言いようがない${f.opp}戦。`,
    f => `失点した直後の下を向く仕草が許せない。スコアが${f.scoreStr}でも最後まで走れよ。`,
    f => `バックパスと横パスの連続で時間だけを溶かして${f.scoreStr}。ゴールを奪いに行く覚悟が見えなかった。`,
    f => `${f.isComebackLoss ? '逆転された場面のライン統率は崩壊していた。' : ''}${f.rankStr}に甘んじる理由がはっきり出た90分だ。`,
    f => `交代枠を使い切るタイミングが遅すぎて反撃の機を逸した。${f.managerName}監督も責任を感じてほしい。`,
    f => `セットプレーのマーク受け渡しが毎回ズレている。練習場で何を確認しているのか問い詰めたくなる${f.scoreStr}。`,
    f => `これで${f.streakStr}。言い訳を並べるフェーズはとっくに終わった、次節は結果だけで黙らせてくれ。`,
    f => `後半開始10分の集中力低下は重症レベル。${f.opp}に好き勝手やられて${f.scoreStr}とか目も当てられない。`,
    f => `ミスした選手を責めるだけじゃないが、リスク管理の意識がチーム全体で薄すぎる。`,
    f => `${f.comp}の重要なカードでこれほど淡白な敗戦（${f.scoreStr}）を見せられると、さすがの楽観派も限界に近い。`,
    f => `ボールを失った瞬間の切り替えが遅すぎる。カウンターで何度も同じ形を作られて修正ゼロは論外だ。`,
    f => `キャプテン不在を理由にするな。プロなら誰が出ても最低限の強度と責任感を出して戦うべきだろう。`,
    f => `終了の笛と同時にブーイングが飛んだのも当然の${f.scoreStr}。今の危機感のなさにフロントも動くべき。`,
    f => `ペナルティエリア付近で足を止めて眺める守備でどうやって${f.opp}を止めるつもりなんだ。`,
    f => `勝ち点をドブに捨てるような試合運び。${f.scoreStr}の現実を直視せずにポジティブ論だけ語るな。`,
    f => `前半の決定機を外したツケが回ったと言えば聞こえはいいが、単なる勝負弱さが出ただけ。`,
    f => `敵地で腰が引けたまま90分が終わった。${f.club}のエンブレムを背負う重みをもう一度思い出せ。`,
    f => `監督の記者会見がまた「内容は悪くなかった」だったら、サポーターの堪忍袋の緒が本当に切れるぞ。`,
    f => `同じサイドを5回以上ぶち抜かれて放置したベンチの対応に呆れて言葉も出ない。`,
    f => `終盤のパワープレーも雑すぎてセカンドボールすら拾えず。プランBが存在しないまま${f.scoreStr}。`,
    f => `ライバルが勝ち点を積んでいる日に${f.opp}へ${f.scoreStr}献上。今季の目標が遠のく最悪の週末。`,
    f => `球際でファウルを恐れて距離を空けるから自由自在に蹴られる。もっと身体を張って止めに行け。`,
    f => `応援席のチャントに背を向けてすぐ引き上げた選手たちの態度は、結果以上に堪えた。`
  ],
  disappointment: [
    f => `${f.opp}戦${f.scoreStr}。怒りというより、ただ静かな虚しさだけが残った90分だった。`,
    f => `期待してスタジアムに向かった分、帰り道の電車の窓がやけに冷たく感じる。次は笑顔で帰りたい。`,
    f => `あと一歩、ほんの紙一重の差が届かず${f.scoreStr}。今の${f.club}の立ち位置を突きつけられた気分だ。`,
    f => `悪くない時間帯もあっただけに、結果として${f.scoreStr}に終わった事実が余計に重くのしかかる。`,
    f => `${f.rankStr}という順位にふさわしい勝負強さがあれば、今日の${f.opp}戦は落とさずに済んだはず。`,
    f => `スマホを開くたびに${f.scoreStr}のスコアが目に入ってしまい、今夜は早めに画面を伏せて休む。`,
    f => `${f.streakStr}が続いて空気が重くなっている。どこかで泥臭くてもいいから流れを断ち切りたい。`,
    f => `選手たちも精一杯走っていたのは分かる。それだけに結果が伴わない${f.scoreStr}が本当に切ない。`,
    f => `${f.isComebackLoss ? '一時リードしていただけに落胆が倍増する展開だった。' : 'チャンスは作れていたのにネットが揺れなかった。'}サッカーは残酷だ。`,
    f => `期待していた選手交代もうまく噛み合わず、じわじわ時間が過ぎるのを見守るだけの後半だった。`,
    f => `${f.comp}の上位戦線に踏みとどまる大事な節目で${f.scoreStr}。ここから巻き返すのは簡単じゃないな。`,
    f => `勝ち点3が見えていた時間があった分、${f.scoreStr}は引きずりそう。月曜の仕事に響かないといいが。`,
    f => `守備陣はよく耐えていたと思うが、最後の1プレーで集中が切れた。こういう1失点が響くんだよね。`,
    f => `ホームの観衆も最後まで声を出してくれたのに、応えきれなかった${f.scoreStr}が悔しくてたまらない。`,
    f => `昨季の勢いを知る身としては、今の停滞感（${f.streakStr}）はどうしても寂しく感じてしまう。`,
    f => `数字上のスタッツは互角でも、スコアボードの${f.scoreStr}がすべて。決定力の差は埋めがたいものがある。`,
    f => `試合後、ベンチで俯く${f.managerName}監督の姿が今の苦しさを物語っていた。何とか立ち直ってほしい。`,
    f => `${f.hasInjury ? `${f.injuredName || '主力'}の離脱まで重なって踏んだり蹴ったりだ。` : '噛み合わなさばかりが目立った一日だった。'}気持ちを切り替えるにも少し時間が要る。`,
    f => `終盤のシュートが枠をわずかに逸れた瞬間、スタジアム全体が同じため息に包まれた。`,
    f => `決して大崩れしたわけじゃないのに勝ち点を取りこぼすパターン、最近多すぎて心が折れかける。`,
    f => `楽しみにしていた${f.opp}との一戦がこんな後味の悪い${f.scoreStr}に終わるとは思わなかった。`,
    f => `来季の欧州大会・昇格ラインを考えると、今日の${f.scoreStr}はかなり痛い取りこぼしになる。`,
    f => `「次こそは」と自分に言い聞かせて何節目だろう。応援はやめないけど、少しだけ疲れた。`,
    f => `前半の出来が良かったからこそ、後半のガス欠っぷりが余計に残念でならない。`,
    f => `勝利の余韻を味わうために週末を頑張っているのに、${f.scoreStr}の現実はやはりほろ苦い。`,
    f => `静まり返った帰り道のスタグル屋台を見て、勝ち点の重さを改めて実感した夜だった。`
  ],
  surprise: [
    f => `まさか${f.opp}相手に${f.scoreStr}になるとは試合前に誰が予想しただろうか。完全な番狂わせだ。`,
    f => `スコア速報を二度見した。${f.club}対${f.opp}が${f.scoreStr}って誤植じゃないよな？`,
    f => `前半からは想像もできない展開の激変。後半だけで流れがひっくり返って${f.scoreStr}とは恐ろしい。`,
    f => `${f.lateWinner ? `${f.scorerMin || 88}分の決勝点なんて台本があっても書けないドラマだ。` : '今日の展開はまさにジェットコースターだった。'}`,
    f => `データ予想やオッズを完全に裏切る${f.scoreStr}。だからフットボールはキックオフしてみないと分からない。`,
    f => `${f.opp}の戦い方が想定以上にハマって驚かされた。戦術的にも興味深い90分だった。`,
    f => `途中出場の選手がファーストタッチ付近で流れを一変させるなんて、漫画でも出来すぎと言われるレベル。`,
    f => `${scorerClause(f, 'ja')}があの角度から決め切るなんて、画面の前で思わず「えっ！」と声が出た。`,
    f => `正直、今日は苦戦必至と見ていたんだが蓋を開ければ${f.scoreStr}。いい意味で予想を裏切ってくれた。`,
    f => `${f.hasRedCard ? '退場劇から試合の様相が完全に一変してしまった。' : '一本の縦パスでここまで空気が変わるとは。'}予想不能の${f.comp}。`,
    f => `前半のボール支配率からは信じられない結末（${f.scoreStr}）。決定機を仕留め切る効率の恐ろしさを見た。`,
    f => `普段は冷静な解説陣まで思わず声を裏返らせていた。${f.scoreStr}の衝撃は今週いっぱい語られそう。`,
    f => `${f.isComebackWin ? '絶体絶命からの大逆転劇、鳥肌が収まらない。' : f.isComebackLoss ? '勝っていた試合がまさかの暗転、目を疑った。' : '終盤の攻防は心臓がいくつあっても足りない展開だった。'}`,
    f => `今季ベストゲーム候補にいきなり名乗りを上げた一戦。${f.club}と${f.opp}の${f.scoreStr}は保存版だ。`,
    f => `順位表だけ見れば格差のあるカードだったはずが、ピッチ上では全く違う物語（${f.scoreStr}）が書かれた。`,
    f => `試合前のスタメン発表を見た時は不安だったが、蓋を開ければ見事な的中。驚くほどハマっていた。`,
    f => `あの距離から直接叩き込むとは…。GKも一歩も動けないゴラッソに相手サポまでざわついていた。`,
    f => `${f.streakStr}の流れを踏まえると誰も想像していなかった${f.scoreStr}。流れというのは一瞬で変わる。`,
    f => `アディショナルタイムに入ってから両チームがオープンに殴り合う展開になるとは思わなかった。`,
    f => `ベンチメンバーの底力にびっくり。主力が不在でもここまで高い質を保てるスカッドになったんだな。`,
    f => `SNSのトレンドに一瞬で${f.club}と${f.opp}が上がってきている。それくらい衝撃の${f.scoreStr}だった。`,
    f => `普段あまり点を取らない選手が重要な場面で決め切るサプライズ。やっぱりチームスポーツは奥が深い。`,
    f => `前半終了時の雰囲気からするとスコアレスでも不思議じゃなかったのに、終わってみれば${f.scoreStr}。`,
    f => `戦術変更一発で相手のプレスを完全に無効化するなんて、ベンチの引き出しの多さに感嘆した。`,
    f => `${f.cleanSheet && f.outcome === 'big_win' ? '無失点での大量得点とは脱帽しかない。' : 'ここまで激しいスコア（' + f.scoreStr + '）になるとは誰も読んでいなかった。'}`,
    f => `録画しておいてよかった。明日の朝、改めて冷静に${f.scoreStr}の分岐点を見返したくなる名勝負。`
  ],
  player_praise: [
    f => `今日のMVPは文句なしで${scorerClause(f, 'ja')}。決定的な仕事だけでなく、守備時の戻りも圧巻だった。`,
    f => `${f.scorer || '前線の軸'}のオフ・ザ・ボールの動き出しが別次元。あの1歩目で${f.opp}のDFは完全に置き去りだった。`,
    f => `厳しいマークを受けながらもボールを失わないキープ力、今日の${f.scorer || '攻撃陣'}は頼もしすぎる。`,
    f => `ゴールという結果だけでなく、周囲を生かすワンタッチの配球センスにも惚れ惚れする一戦だった。`,
    f => `${f.cleanSheet ? '最後尾で何度も決定機を止めた守護神とCB陣の集中力に最大級の賛辞を。' : '苦しい時間帯でも身体を張って止め続けたDF陣の奮闘が光った。'}`,
    f => `プレッシャーのかかる場面でも冷静にコースを射抜いた${scorerClause(f, 'ja')}。まさに勝負を決める男。`,
    f => `走行距離だけでなくスプリントの質が段違い。終盤になっても足が止まらないスタミナは驚異的だ。`,
    f => `中盤でセカンドボールを回収し続けた地味だが決定的な働き。スコア以上に貢献度が大きかった。`,
    f => `サイドを何度も上下動して攻撃に幅をもたらし続けたSBの運動量が、${f.scoreStr}の土台を支えていた。`,
    f => `相手が嫌がるハーフスペースを的確に突き続けたポジショニングは、解説書に載せたいくらいの出来。`,
    f => `${f.scorer || '背番号を背負う男'}がボールを持つたび、スタジアムの期待感が一段階跳ね上がるのが肌で分かる。`,
    f => `今季ここまでのパフォーマンスを見ても、リーグ屈指のフォームに突入したと言って差し支えない。`,
    f => `派手なトリックはないが、判断の速さとパスの正確さが群を抜いている。チームに欠かせない心臓だ。`,
    f => `空中戦の競り合いでほぼ全勝し、${f.opp}のロングボールをことごとく跳ね返したCBの安定感が際立った。`,
    f => `球際のデュエルで一歩も引かず、味方を鼓舞する声出しまで完璧。こういうリーダーがいて心強い。`,
    f => `ファーストタッチで相手を剥がした瞬間に勝負あり。あの柔らかさと爆発力の両立は天性のもの。`,
    f => `裏抜けのタイミングを何度も修正し、最後にきっちり結果（${f.scoreStr}）へ結びつけた修正力に拍手。`,
    f => `守備から攻撃へのスイッチを入れる縦パスの角度が絶妙。1本のパスで3人置き去りにした場面は芸術だった。`,
    f => `負傷明けとは思えないキレと献身性。ピッチに立つだけでチーム全体の重心が落ち着く。`,
    f => `ベンチから入ってすぐに流れを引き寄せたスーパーサブの働きぶり。スタメン競争がさらに熱くなる。`,
    f => `ここ一番の${f.comp}で確実に仕事を遂行するメンタリティこそ、一流の証だと改めて思い知らされた。`,
    f => `シュート精度だけでなく、味方へのお膳立てのタイミングも完璧。攻撃のタクトを自在に振るっていた。`,
    f => `前線から二度追い三度追いを厭わない献身さが、${f.opp}のビルドアップを完全に狂わせた。`,
    f => `今日のプレー集をまとめたら何度でも再生できそう。${f.club}にこの選手がいてくれて本当に幸せだ。`,
    f => `試合後のインタビューも謙虚でチーム第一。プレーでも人柄でもサポーターの心を掴んで離さない。`,
    f => `厳しい時間帯に味方へ「落ち着け」とジェスチャーを送り続けたベテランの経験値が光った。`
  ],
  player_criticism: [
    f => `今日の${f.opp}戦では判断の遅れからボールロストが目立った。もう少しシンプルに捌く意識が欲しい。`,
    f => `決定機を2度外した場面が響き、結果的に${f.scoreStr}。ストライカーは内容より数字で評価される立場だ。`,
    f => `守備時のボールウォッチャーになって裏を突かれたシーン、同じ課題がもう何節続いているんだろう。`,
    f => `縦に仕掛ける迫力が薄く、安全策のバックパスばかりに逃げているように見えたのは残念だった。`,
    f => `疲労の色が隠せずスプリントの回数が激減していた。無理に出し続けるより一度休ませる判断も必要。`,
    f => `${f.hasRedCard ? '不用意なファウルでの退場はチーム全員のプランを壊した。大いに反省すべき。' : '不用意なイエローカードで自らプレー強度を下げてしまったのが痛い。'}`,
    f => `クロスの精度がもう一つ上がらないと、いくらサイドを深くえぐっても得点には結びつかない。`,
    f => `中盤でのマークの受け渡しが曖昧で、${f.opp}のボランチに自由な配球時間を与えすぎた。`,
    f => `自信を失っているのかファーストタッチが乱れがち。まずは得意なプレーでリズムを取り戻してほしい。`,
    f => `対人守備で飛び込みすぎて一発で交わされる場面が散見された。我慢して遅らせる対応を徹底したい。`,
    f => `セットプレー時の高さや競り合いの強さが今日の敗因の一つ。ボックス内での集中力を欠いていた。`,
    f => `前線からのプレスのスイッチが中途半端で、かえって中盤に広大なスペースを生んでしまった。`,
    f => `パスコースを作る動きが少なく、味方がボールを持った時に選択肢が限られていたのが苦しい。`,
    f => `経験豊富な選手だからこそ、苦しい時間帯に不用意なロストでピンチを招くのは避けてほしい。`,
    f => `シュートの判断が遅くブロックされる場面が多かった。もう半歩早く振り抜く勇気が求められる。`,
    f => `攻守の切り替えでジョギングに戻る姿が目についた。このレベルではその1秒が失点に直結する。`,
    f => `期待値が大きい選手なだけに、${f.scoreStr}のような大一番で存在感が薄かったのが正直もどかしい。`,
    f => `ビルドアップの出口が読まれており、プレッシャーをかけられた際の回避プランが不足していた。`,
    f => `ベンチから投入された直後のプレー強度が低く、試合のテンポに乗り切れないまま終わってしまった。`,
    f => `連戦によるコンディション低下かもしれないが、今の出来ならポジション争いは厳しくなるはずだ。`,
    f => `利き足側を切られただけで詰まってしまう単調さが露呈。プレーの幅を広げる取り組みが急務。`,
    f => `GKとの連携で声掛けが不足し、あわや失点という場面が何度かあったのは見逃せない。`,
    f => `終盤のファウル位置が危険すぎた。相手の得意なセットプレーを自ら献上する悪癖を直してほしい。`,
    f => `良い素材なのは間違いないが、試合を通した安定感にまだ欠ける。好不調の波を小さくできるか。`,
    f => `決定的なスルーパスを通した直後にイージーな横パスを奪われるなど、集中力にムラがありすぎる。`,
    f => `個人批判ばかりはしたくないが、今日のパフォーマンスは${f.club}の基準には届いていなかった。`
  ],
  manager_opinion: [
    f => `${f.managerName}監督の後半のシステム変更が完全に機能した。あの修正力はリーグでも随一だ。`,
    f => `相手の特徴を徹底的に分析して先手を打った${f.managerName}のスカウティングに脱帽する。`,
    f => `交代カードを切るタイミングがもう5〜10分早ければ、試合運びはもっと楽になっていたはず。`,
    f => `ラインの高さ設定とプレスの連動が整理されており、${f.club}が何をしたいか明確に伝わる内容だった。`,
    f => `${f.streakStr}という結果を受けて、${f.managerName}監督への信頼度も大きく揺れ動きそうだ。`,
    f => `守備を固めすぎずボールを握って時間を進めるマネジメントが、終盤の${f.scoreStr}に結実した。`,
    f => `同じスタメンに固定しすぎて疲労が蓄積しているように見える。ターンオーバーの勇気も必要では。`,
    f => `ビハインドの局面でリスクを冒して2枚同時投入した決断が、ピッチに勢いを取り戻させた。`,
    f => `プランAが封じられた時の次の打ち手が乏しい印象。ベンチの引き出しをもう一段増やしてほしい。`,
    f => `試合後のコメントで選手を守りつつ課題を正確に言語化できるのは、指揮官としての器を感じる。`,
    f => `ハイラインの背後を何度も狙われていたのに、修正を加えないまま失点を重ねたのは疑問が残る。`,
    f => `若手を勝負どころの${f.comp}で思い切って起用した胆力。チーム全体の競争意識に良い刺激だ。`,
    f => `リードを奪った後にすぐ引き気味になる采配は結果が出れば正解だが、見ていて心臓に悪い。`,
    f => `${f.opp}のような嫌らしい相手にも焦れずにゲームプランを遂行させた手腕は評価に値する。`,
    f => `セットプレーの工夫が明らかに増えており、練習場での地道な仕込みが結果に表れている。`,
    f => `過密日程の中で誰を休ませ誰を出すかのバランスが実に巧み。シーズン終盤で効いてきそうだ。`,
    f => `解任論まで飛び出すのは性急だと思うが、次節の結果次第では空気が一気に変わってもおかしくない。`,
    f => `右サイドを封鎖された直後に左へ重心を移す即興の指示変更が、決勝局面の起点になった。`,
    f => `ベンチから常に細かくコーチングを送り続ける姿に、この試合への並々ならぬ覚悟を感じた。`,
    f => `選手の特徴を殺す起用法に固執せず、柔軟にポジションを入れ替えながら最適解を探ってほしい。`,
    f => `ハーフタイムでロッカールームの空気を一変させたのが後半の立ち上がりからはっきり見えた。`,
    f => `主力を温存してでも勝点をもぎ取ろうとした采配、${f.rankStr}の現状を踏まえた現実的な判断だ。`,
    f => `延長戦や終盤まで見据えた交代カード配分が素晴らしく、最後までガス欠せずに走り切れた。`,
    f => `攻撃の自由度を与えつつ守備の基準点だけは厳格に求めるバランス感覚が${f.managerName}の強み。`,
    f => `相手監督とのチェスのような駆け引きで見応え十分。ベンチワークを含めて濃密な90分だった。`,
    f => `短期的な結果だけでなくクラブのスタイルを根付かせようとする姿勢、長く見守る価値はあると思う。`
  ],
  referee_var: [
    f => `今日の主審の判定基準は前後半でやや揺れていた印象。接触プレーの線引きをもう少し統一してほしい。`,
    f => `${f.hasPenalty ? 'あのPK判定はVAR介入で長時間確認されただけに、リプレイを見ても意見が真っ二つだ。' : 'ペナルティエリア内の接触をノーファウルと流した判断は、試合の流れを左右した。'}`,
    f => `オフサイドラインのVARチェックが数分かかってスタンドの熱気が一度冷めてしまったのは残念。`,
    f => `${f.hasRedCard ? '一発退場のジャッジは妥当か厳しすぎたか、映像を何度見直しても議論が尽きない。' : 'イエローカードを出す基準が少し厳しめで、双方の選手が球際で迷っていた。'}`,
    f => `アドバンテージの取り方が絶妙で、攻撃のリズムを不必要に止めなかった点は評価できる。`,
    f => `アディショナルタイムの表示分数は妥当だったか、実際の遅延時間からすると少し短く感じた。`,
    f => `VARがある時代だからこそ、逆にオンフィールドでの第一印象の重みと説明責任が増している。`,
    f => `ライン際のタッチ判定で副審の旗が上がるタイミングが遅れ、接触リスクが増していたのが気になった。`,
    f => `試合後の判定への不満は分かるが、結局のところ${f.scoreStr}という結果を左右したのは決定力の差だ。`,
    f => `戦術的ファウルへの警告がもう少し早ければ、激しい言い合いになる前にゲームを落ち着かせられたはず。`,
    f => `ハンドの基準がリーグごと・主審ごとに違うように感じる問題、いい加減わかりやすく整理してほしい。`,
    f => `PK戦やゴールライン際の際どいシーンをテクノロジーで正確に裁ける安心感はやはり大きい。`,
    f => `抗議に対して毅然と距離を取りつつ、キャプテンとの対話を絶やさなかったレフェリングは安定していた。`,
    f => `終盤の微妙なファウル一つで${f.club}も${f.opp}もヒートアップ。ダービー並みの緊張感だった。`,
    f => `倒れ込んだ選手への処置優先の判断は的確だったが、その後のドロップボール処理が分かりにくかった。`,
    f => `時間稼ぎへの注意は口頭だけでなく、もっと早い段階でカードで抑止力を効かせるべきだろう。`,
    f => `同じ強度のタックルで片方は警告、もう片方は注意だけだと選手も不満が溜まって当然。`,
    f => `今日は審判団がほとんど目立たず試合がスムーズに進んだ。実はそれが一番いいレフェリング。`,
    f => `VARレビュー中のモニター待機時間を短縮できるよう、オペレーション改善を進めてほしいところ。`,
    f => `ゴール取り消しになりかけた際どいオフサイド、半自動システムの判定で数秒のうちに決着したのは見事。`,
    f => `CK前のペナルティエリア内の引っ張り合いをどこまで流すか、今季の基準が少し見えにくい。`,
    f => `ファウルの笛が多くてプレーが細切れになり、両チームともインテンシティを出しづらそうだった。`,
    f => `審判も人間だし完璧ではないが、勝敗の鍵を握る重要局面だけは慎重に確認してもらいたい。`,
    f => `主審への過度な詰め寄りが増えているので、カード対象とする運用自体は支持したい。`,
    f => `球際の激しい展開でも流すところはしっかり流し、見ている側としてはスリリングで面白かった。`,
    f => `判定に文句を言い続けるより、審判に左右されないくらいはっきりスコアを動かす方が建設的だ。`
  ],
  rival_banter: [
    f => `${f.outcome === 'loss' || f.outcome === 'big_loss' ? `${f.opp}いい仕事するじゃないか！${f.club}の${f.scoreStr}のおかげで今週のコーヒーがうまい。` : `また${f.club}が${f.scoreStr}で勝ったのかよ、そろそろ他のクラブにも話題を譲ってくれ（笑）。`}`,
    f => `隣町のサポとしては${f.club}が${f.scoreStr}で足踏みする瞬間を見るのが週末の密かな楽しみなんだよな。`,
    f => `まあ今日は${f.scoreStr}だったけど、次回の直接対決まで調子が続いているか見ものだな。`,
    f => `${f.club}ファンがTLで優勝宣言したり解任叫んだり、毎節情緒のジェットコースターで観察しがいがある。`,
    f => `正直${f.opp}の方が内容では善戦していたように見えたけど、結果だけ${f.scoreStr}で持ってくあたり憎らしい。`,
    f => `${f.rankStr}って数字だけ見れば大したものだけど、直接対決で叩き落とす準備はこっちもできているぞ。`,
    f => `大型補強しても結局この${f.scoreStr}かよ、と言いたくなる気持ちを抑えて静かに順位表を眺めている。`,
    f => `${f.club}のSNSが一気に静まり返る日曜の夜、他のリーグファンからすると実に平和な光景だ。`,
    f => `今日みたいな試合（${f.scoreStr}）を続けていると、終盤戦のガス欠が今から目に浮かぶね。`,
    f => `ライバル目線でも${f.scorer || 'あの前線'}だけは正直厄介。別のリーグへ引き抜かれてくれないかな。`,
    f => `${f.isDerby ? 'ダービーの借りは次のダービーで倍にして返すから首を洗って待っていろ。' : '他クラブ目線だと勝ち点が削り合うこういう結果は最高にありがたい。'}`,
    f => `勝ち点3を拾っても内容がギリギリなら、まだ${f.rival}の方が完成度では一枚上手だと見てるよ。`,
    f => `おお、${f.comp}で${f.opp}に${f.scoreStr}か。うちの監督なら後半もっとあっさり崩してた気がするな。`,
    f => `まあ連勝もいつか止まるものだし、${f.streakStr}の流れを止めるのがうちの役目になりそうだ。`,
    f => `判定に嘆いているタイムラインを見てちょっと笑ってしまった。先週うちも同じことで怒ってたけど。`,
    f => `${f.club}がこれだけ苦戦しているなら、今季のタイトル争いは予想以上に面白くなりそうじゃないか。`,
    f => `スタジアムの雰囲気だけは認めてやるよ。でもピッチ上の勝負はまだまだこれからだ。`,
    f => `おっと、守備のラインが結構危なっかしく見えたぞ。次の対戦ではそこを徹底的に突かせてもらう。`,
    f => `引き分け（${f.scoreStr}）なら上位勢みんな大喜びだろ。もっと仲良く勝ち点1を分け合ってくれ。`,
    f => `勝った時だけ急に戦術解説を始めるアカウントが増えるの、どこのクラブのTLも同じで親近感湧くね。`,
    f => `${f.opp}ナイスファイト！次節もうちが同じくらい熱い試合を見せて順位表をひっくり返すぞ。`,
    f => `あんな決定機外してたらうちとの試合じゃ勝ち目ないぜ、って言いたいところだけどお互い様か。`,
    f => `結局最後に笑うのは${f.rival}さ。今の${f.rankStr}なんてシーズンの通過点にすぎない。`,
    f => `今日のハイライト、${f.club}のサポよりライバルサポの方が再生回数稼いでいそう。`,
    f => `それだけ騒がれるのはビッグクラブの宿命ってやつだよ。でも油断すると足元すくわれるぞ。`,
    f => `いい試合だったのは素直に認める。だからこそ次の直接対決が今から待ちきれなくなった。`
  ],
  neutral_take: [
    f => `中立として${f.club}対${f.opp}の${f.scoreStr}を観戦。戦術のぶつかり合いが見応えある好ゲームだった。`,
    f => `普段は別リーグを見ているが、今日の${f.comp}の強度とテンポの速さには素直に惹き込まれた。`,
    f => `どちらのサポでもない視点だと、${f.club}は${f.rankStr}でこれから上位・残留争いの鍵を握りそうだ。`,
    f => `${f.opp}の粘り強さと${f.club}の仕掛け、それぞれに明確なカラーが出ていた面白い90分。`,
    f => `深夜に何気なく点けた試合がまさかの${f.scoreStr}。おかげで眠気が完全に吹き飛んでしまった。`,
    f => `両チームのサポーターが作るスタジアムの音響が素晴らしく、画面越しでも熱気が伝わってくる。`,
    f => `スコア以上の駆け引きが随所にあった一戦。フルマッチで見返しても損はない内容だった。`,
    f => `前線からのプレスとロングカウンターの応酬は、今のトレンドが凝縮されたような見本市だった。`,
    f => `どちらが勝ってもおかしくない時間帯が長かっただけに、${f.scoreStr}という結末は非常に示唆的。`,
    f => `中立ファンとしては${f.comp}の順位争いが混戦になるこの結果（${f.scoreStr}）は大歓迎。`,
    f => `交代で入った選手たちがしっかり仕事をしてゲームを活性化させていたのが印象的だった。`,
    f => `データを見比べるとシュート数だけでは語れない質の差がはっきり表れている試合だ。`,
    f => `${f.opp}も決して弱くはなかったが、勝負どころのわずかな経験値の違いが${f.scoreStr}を分けた。`,
    f => `初めて${f.club}の試合を通しで見たけれど、思っていた以上に攻撃が立体的で見ていて楽しい。`,
    f => `監督同士の采配が真っ向から噛み合った好カード。来季の再戦も今から楽しみになる。`,
    f => `こういう緊張感の高いカードは日曜の夜を締めるのに最高のご馳走だ。両チームともお疲れさま。`,
    f => `両サイドのスピードスターのマッチアップは、この試合の中でも屈指の見どころだった。`,
    f => `序盤の慎重な探り合いから、1点動いた瞬間に一気にオープンな打ち合いへ変化する醍醐味を味わった。`,
    f => `ピッチの芝状態も良好で、速いグラウンダーのパスがスッと伸びるのが見ていて気持ちよかった。`,
    f => `${f.scoreStr}という数字以上に、若い世代の台頭が目立っていてリーグ全体の未来が明るく感じる。`,
    f => `解説の話を聞きながら追っていると、ボールのないところの動きの巧さに改めて驚かされる。`,
    f => `現地で観ていたアウェイサポーターの声援も最後まで途切れず、良いカルチャーを感じた。`,
    f => `リーグ戦は長いマラソンのようなもの。今日の${f.scoreStr}が終盤にどう効いてくるか注目したい。`,
    f => `決定機を逃した後の切り替えの速さなど、基礎的な基準の高さが両チームともに印象的だった。`,
    f => `週末のベストマッチ候補として友人に勧めておこう。純粋にフットボールの魅力が詰まっていた。`,
    f => `どちらの陣営にとっても収穫と課題の両方が持ち帰れる、非常に中身のある90分だったと思う。`
  ],
  youth_hope: [
    f => `${f.youthName}のような若い世代に少しずつでも実戦経験を積ませていくサイクルが今後ますます重要になる。`,
    f => `過密日程が続く中、${f.youthName}らアカデミー出身組のフレッシュなエネルギーをピッチで見てみたい。`,
    f => `勝敗が固まった時間帯こそ若手に出場機会を与えてほしい。15分の公式戦が選手を大きく変える。`,
    f => `下部組織から育った選手がホームで声援を浴びる光景こそ、クラブのアイデンティティそのものだ。`,
    f => `${f.youthName}のボールの持ち方と度胸は年齢以上。今季中にブレイクしても全く不思議じゃない。`,
    f => `ベテランの経験値と若手の推進力をどう掛け合わせるか、${f.managerName}監督の腕の見せどころだね。`,
    f => `レンタルで武者修行させている若手たちの成長も楽しみ。来季のスカッド競争が熱くなりそう。`,
    f => `結果が出ない時こそ臆せず若い力に賭けて空気を変えるのも一つの選択肢だと思う。`,
    f => `高い移籍金で外から買うばかりでなく、生え抜きを辛抱強く育てるクラブ文化を守ってほしい。`,
    f => `今日の試合のような強度の中で若手が揉まれることは、クラブにとっても代表にとっても大きな財産だ。`,
    f => `練習レポートでも評判のいい${f.youthName}、次のカップ戦あたりで先発抜擢があっても面白い。`,
    f => `若手がミスをしてもすぐ干さず、次の試合で挽回するチャンスを与える環境であってほしい。`,
    f => `アカデミー出身選手がトップチームに定着すれば、財政面でも戦力面でも好循環が生まれる。`,
    f => `U-21世代がこれだけ突き上げてきているのを見ると、2〜3年後の${f.club}が本当に楽しみになる。`,
    f => `試合終盤の苦しい場面で思い切りよく仕掛ける若手の姿勢が、スタジアムに新しい風を吹き込んだ。`,
    f => `フィジカル面はこれから鍛えられるから、まずは判断力と技術の高さを武器に試合へ絡んでほしい。`,
    f => `経験あるCBや中盤の隣でプレーさせれば、${f.youthName}の吸収スピードはさらに加速するはずだ。`,
    f => `サポーターは若手の一生懸命なミスには寛容なはず。積極的なチャレンジをどんどん見たい。`,
    f => `セカンドチームで結果を出し続けている選手に報いるためにも、トップ昇格の道筋を明確にしてほしい。`,
    f => `スピードと運動量を武器に終盤戦のジョーカーとして若手が台頭すれば、チームに勢いが出る。`,
    f => `将来キャプテンマークを巻くような生え抜きスターの誕生を、今のうちから見守るのも応援の醍醐味。`,
    f => `厳しい${f.comp}の舞台で一度でも結果を残せば、若手の顔つきと自信は見違えるほど変わる。`,
    f => `主力の負傷離脱は痛いが、ピンチはいつだって新星がチャンスを掴む入り口にもなる。`,
    f => `技術指導だけでなくメンタリティや規律まで含めて、先輩たちから多くを学んで成長してほしい。`,
    f => `${f.scoreStr}という展開を見ても、交代枠の1枚を未来への投資として若手へ使う価値は大いにある。`,
    f => `数年後に「あの試合がデビュー戦だったな」と語り合える日を想像しながら、育成陣を応援している。`
  ],
  transfer_contract: [
    f => `今日の${f.opp}戦を見て改めて痛感。次の移籍市場では中盤のボール運びに変化を付けられる補強が欲しい。`,
    f => `今いる主力の契約延長交渉、パフォーマンスが落ちないうちに早めにまとめてほしいのが本音だ。`,
    f => `外から大物を呼ぶのもロマンがあるが、給与バランスを崩さずに持続可能な編成を貫いてほしい。`,
    f => `この${f.scoreStr}の後にどんな補強プランをフロントが描いているのか、強化部の手腕に注目が集まる。`,
    f => `前線にもう1枚タイプが違うストライカーがいれば、引いた相手を崩す引き出しが一段増えるはず。`,
    f => `夏の移籍ウィンドウで動けるように、今のうちから目標「${f.rankStr}」以上の成績を確保しておきたい。`,
    f => `契約最終年に入る選手が増えているだけに、フリー流出を防ぐためにも早めの決断が求められる。`,
    f => `移籍の噂が出るのは評価が高い証拠だけど、主力選手にはぜひ${f.club}でタイトルを獲ってほしい。`,
    f => `守備ラインの選手層がやや薄いのは誰の目にも明らか。負傷者が出た時のバックアップ整備が急務だ。`,
    f => `高額な移籍金を払うより、適性価格でチーム戦術にジャストフィットする実力者を見抜いてほしい。`,
    f => `出場機会を求めて移籍を希望する選手も出てくる頃。本人とクラブ双方にとって良い着地点を探りたい。`,
    f => `買戻し条項や売却益条項など、最近の契約設計の巧拙が数年後の財政力を大きく左右する時代だ。`,
    f => `今の戦術に合うウィングが一人加わるだけで、攻撃の得点期待値は見違えるほど跳ね上がりそう。`,
    f => `大型補強は期待感が高まる一方で、連携が熟成するまで時間がかかる難しさも忘れてはいけない。`,
    f => `今日のパフォーマンスを見たら、他クラブのスカウト陣もこぞってメモを取っていたに違いない。`,
    f => `冬の補強は即戦力選びが難しいからこそ、本当に必要な1〜2ポジションに予算を集中させるべきだ。`,
    f => `給与キャップとの兼ね合いを考えれば、高額年俸の選手をどう整理するかも重要な経営判断になる。`,
    f => `放出と獲得の収支バランスを保ちつつスカッドの質を上げるのは至難の業だが、ここが勝負どころ。`,
    f => `レンタルバックする選手たちの調子も含め、外部補強に踏み切る前に内部リソースを再点検したい。`,
    f => `デッドラインデーに慌てて割高な契約を結ぶのだけは避け、計画的なリストアップを期待している。`,
    f => `結果次第では欧州大会の賞金収入が大きく変わり、そのまま次の移籍予算へ直結する現実もある。`,
    f => `経験豊富なベテランを1年契約で加えてロッカールームを引き締める補強も、案外効く気がする。`,
    f => `移籍報道に一喜一憂しすぎず、まずは目の前のスカッドを最大限に輝かせるのが最優先だ。`,
    f => `契約更新が発表された瞬間の安心感って、新加入選手発表と同じくらいサポーターには嬉しいもの。`,
    f => `スカウト網の質が問われる時期。隠れた掘り出し物を見つけてチームを一段階引き上げてほしい。`,
    f => `監督の契約年数と中長期の補強方針が噛み合っていないと、せっかくの選手も活ききらない。`
  ]
};

// ---------------------------------------------------------------------------
// ENGLISH BANK: Natural, idiomatic football banter across all 12 categories
// ---------------------------------------------------------------------------
const EN_PATTERNS: Record<SnsCategory, TemplateFn[]> = {
  joy: [
    f => `What a night against ${f.opp}! ${f.scoreStr} feels massive and the stadium was bouncing from kickoff to full time.`,
    f => `${f.lateWinner ? `A dramatic strike in the ${f.scorerMin || 85}th minute!` : `Clinical ${f.scoreStr} win.`} Walking home smiling after that performance.`,
    f => `${f.club} turned up when it mattered most in ${f.comp}. Three points secured and ${f.streakStr} on the board.`,
    f => `Every tackle, every sprint, every pass had purpose tonight. ${f.scoreStr} over ${f.opp} and sitting ${f.rankStr}.`,
    f => `${f.isComebackWin ? 'Coming back to win like that shows serious grit.' : 'Controlled the tempo from start to finish.'} Huge ${f.scoreStr} result.`,
    f => `${f.cleanSheet ? 'Clean sheet and three points — you cannot ask for much more.' : 'End-to-end chaos and we came out on top.'} Up the ${f.club}.`,
    f => `Worth every penny of the away ticket today. Beating ${f.opp} ${f.scoreStr} on their patch hits different.`,
    f => `Still buzzing from ${scorerClause(f, 'en')} hitting the net. Rewatching the highlights before bed for sure.`
  ],
  anger: [
    f => `Losing ${f.scoreStr} to ${f.opp} like that is unacceptable. Zero urgency in the second half.`,
    f => `How many times are we going to throw away points with sloppy defending? ${f.scoreStr} says it all.`,
    f => `Paying full price to watch sideways passes and zero bravery in the final third is getting exhausting.`,
    f => `${f.hasRedCard ? 'No discipline whatsoever with that red card.' : 'Outfought in every duel.'} ${f.streakStr} and counting.`,
    f => `${f.isComebackLoss ? 'Collapsing from a winning position is pure negligence.' : 'No excuse for being outrun by ' + f.opp + '.'} Sort it out.`,
    f => `Subs came way too late again. ${f.managerName} needs to stop waiting until the game is already gone.`,
    f => `Set-piece marking looked like a training cone drill. Completely fed up with the lack of focus.`,
    f => `Booing at full time was justified. The fans deserve far better than that ${f.scoreStr} display.`
  ],
  disappointment: [
    f => `${f.scoreStr} against ${f.opp}. Not even angry anymore, just genuinely deflated.`,
    f => `So close yet miles away. That late missed chance sums up our run (${f.streakStr}).`,
    f => `The effort was there, which somehow makes leaving empty-handed at ${f.scoreStr} hurt even more.`,
    f => `Quiet train ride home tonight. Tough pill to swallow sitting ${f.rankStr}.`,
    f => `Margins at the top are razor-thin and tonight we came up short in every key moment.`,
    f => `${f.hasInjury ? `Seeing ${f.injuredName || 'a key starter'} go off injured capped off a miserable night.` : 'Created enough to get something out of this and still left with nothing.'}`,
    f => `Keep telling myself next week will click, but this ${f.scoreStr} hurts the confidence badly.`,
    f => `You can feel the frustration around the ground. Need a gritty result soon just to reset the mood.`
  ],
  surprise: [
    f => `Did anyone seriously predict ${f.scoreStr} between ${f.club} and ${f.opp}? Checked the score twice.`,
    f => `From looking dead and buried to producing that ending — football never stops surprising me.`,
    f => `Fair play, the game plan completely flipped the script on pre-match expectations.`,
    f => `${f.lateWinner ? `Absolute scenes at ${f.scorerMin || 88}'! Nobody writes drama like this.` : 'That match swung back and forth like a rollercoaster.'}`,
    f => `The stats won't even do justice to how wild that ${f.scoreStr} felt live.`,
    f => `Never saw that level of composure coming from a rotated squad in ${f.comp}.`,
    f => `An instant classic out of nowhere. Saving the full replay for tomorrow morning.`,
    f => `One tactical tweak broke the press wide open. Honestly stunned how quickly the tide turned.`
  ],
  player_praise: [
    f => `${scorerClause(f, 'en')} was unplayable tonight. Work rate, movement, and ice-cold finishing.`,
    f => `Give credit to the engine room — won every second ball and dictated the pace effortlessly.`,
    f => `${f.cleanSheet ? 'Commanding display at the back. Box defended like their lives depended on it.' : 'Huge defensive shift keeping ' + f.opp + ' quiet during their best spell.'}`,
    f => `Every time ${f.scorer || 'he'} picked up the ball in the half-space, the whole stadium leaned forward.`,
    f => `Relentless pressing from the front killed ${f.opp}'s buildup before it even started.`,
    f => `Pure class under pressure. That first touch alone justified the ticket price.`,
    f => `Came off the bench and shifted the momentum inside five minutes. Serious statement.`,
    f => `Proper leader's performance — calm voice, sharp positioning, zero panic in the closing stages.`
  ],
  player_criticism: [
    f => `Too many sloppy turnovers in dangerous areas today. Needs to simplify the decision-making.`,
    f => `Strikers are judged on big chances and missing two sitters in a ${f.scoreStr} game is costly.`,
    f => `Ball-watching at the back post again. Same defensive lapse we've seen all month.`,
    f => `Looks shattered physically — pressing triggers were half a yard slow all evening.`,
    f => `${f.hasRedCard ? 'Reckless challenge ruined the whole plan for the team.' : 'Picked up an unnecessary booking and played timidly after.'}`,
    f => `Too much hesitation in the box. Pull the trigger a half-second earlier.`,
    f => `Delivery from wide areas has to improve if we want to unlock stubborn blocks.`,
    f => `Not writing anyone off, but tonight was well below ${f.club}'s required standard.`
  ],
  manager_opinion: [
    f => `Credit to ${f.managerName} — that half-time tweak completely swung midfield control.`,
    f => `Game management in the final twenty minutes was spot on. Killed ${f.opp}'s rhythm cleanly.`,
    f => `Rotation is overdue. Starting the exact same core every week is visibly catching up with us.`,
    f => `Late subs continue to baffle me. You have to react when momentum shifts, not ten minutes later.`,
    f => `Clear tactical identity on display even when under pressure. Trust the process under ${f.managerName}.`,
    f => `Plan A looked sharp, but Plan B when ${f.opp} packed the box felt painfully predictable.`,
    f => `Smart use of the bench to protect key legs while keeping the tempo high.`,
    f => `With ${f.streakStr} in the books, the next couple of fixtures will define ${f.managerName}'s backing.`
  ],
  referee_var: [
    f => `${f.hasPenalty ? 'That VAR penalty call will split opinions all week.' : 'How was that shout in the box waved away without even checking the monitor?'}`,
    f => `Inconsistent threshold for fouls between the two halves frustrated both sets of players.`,
    f => `${f.hasRedCard ? 'Debatable red card — killed the contest far too early.' : 'Too whistle-happy in midfield, broke up any natural rhythm.'}`,
    f => `Five-minute delay for a semi-automated check drains the life out of the stadium.`,
    f => `Played advantage really well a few times to let attacks breathe. Fair play to the official.`,
    f => `Time-wasting needs earlier yellows instead of pointless stern lectures.`,
    f => `Ref was mostly invisible today, which is usually the highest compliment you can give.`,
    f => `Calls were frustrating at times, sure, but ${f.scoreStr} still came down to finishing.`
  ],
  rival_banter: [
    f => `${f.outcome === 'loss' || f.outcome === 'big_loss' ? `Cheers ${f.opp}! Watching ${f.club} drop ${f.scoreStr} makes my weekend twice as sweet.` : `Another ${f.scoreStr} grind for ${f.club}? Enjoy it while it lasts before we meet next.`}`,
    f => `Always hilarious watching rival timelines swing from title parade to crisis in ninety minutes.`,
    f => `Sitting ${f.rankStr} looks cute on paper, let's see where you finish in May.`,
    f => `Credit where it's due, ${f.scorer || 'their attack'} is annoying to defend against. Won't say it twice.`,
    f => `${f.isDerby ? 'Derby bragging rights hurt for a week — rematch is already circled in red.' : 'Thanks for dropping points and blowing the title race wide open.'}`,
    f => `You lot definitely rode your luck in that ${f.scoreStr} spell. ${f.rival} is coming.`,
    f => `Funny how quiet the mentions suddenly get after a result like that.`,
    f => `Neutrals love a draw like ${f.scoreStr} — everybody else in the top half smiles tonight.`
  ],
  neutral_take: [
    f => `Tuned in as a neutral for ${f.club} vs ${f.opp} and got a cracking ${f.scoreStr} contest.`,
    f => `Great atmosphere and serious tempo on show in ${f.comp} tonight.`,
    f => `Both sides stuck to their principles, which made the tactical chess match a joy to watch.`,
    f => `Not my club, just appreciating a genuinely sharp football match to end the weekend.`,
    f => `That second-half shift in momentum showed why live football beats highlights every time.`,
    f => `Fair play to ${f.opp} too — pushed hard and didn't fold easily.`,
    f => `Quality pitch, passionate crowd, end-to-end transitions. Ten out of ten viewing.`,
    f => `Results like ${f.scoreStr} keep the entire ${f.comp} table wide open heading into the run-in.`
  ],
  youth_hope: [
    f => `Give ${f.youthName} real minutes in games like this — academy kids bring fearless energy.`,
    f => `With fixtures piling up, trusting the U21 pathway is smarter than overworking senior legs.`,
    f => `Always special hearing the ground roar for one of our own coming off the bench.`,
    f => `A calm 20-minute cameo at this intensity does wonders for a young player's confidence.`,
    f => `Blend the veterans' heads with ${f.youthName}'s legs and this squad looks much healthier.`,
    f => `Backing academy graduates builds identity and saves millions in the market.`,
    f => `One mistake shouldn't bury a teenager. Let them learn on the grass.`,
    f => `Excited to see where this youth core takes ${f.club} over the next two seasons.`
  ],
  transfer_contract: [
    f => `Tonight screamed out for a ball-carrying midfielder when the next window opens.`,
    f => `Lock down key contract renewals before clubs start circling in the summer.`,
    f => `Smart, targeted recruitment beats panic-buying expensive names on deadline day.`,
    f => `One more clinical finisher in this squad and games like ${f.scoreStr} are dead by halftime.`,
    f => `Defensive depth still looks one injury away from a crisis — board needs a plan.`,
    f => `Scouts from rival clubs were definitely taking notes after that display.`,
    f => `Wage discipline matters as much as ambition — keep the squad sustainable.`,
    f => `Strong league finish boosts the transfer budget directly, so every point counts double.`
  ]
};

// ---------------------------------------------------------------------------
// SPANISH BANK: Natural, idiomatic football talk across all 12 categories
// ---------------------------------------------------------------------------
const ES_PATTERNS: Record<SnsCategory, TemplateFn[]> = {
  joy: [
    f => `¡Qué noche frente a ${f.opp}! El ${f.scoreStr} se celebró a lo grande en cada rincón del estadio.`,
    f => `${f.lateWinner ? `Gol agónico en el minuto ${f.scorerMin || 86}.` : `Triunfo rotundo por ${f.scoreStr}.`} Así se compite en ${f.comp}.`,
    f => `${f.club} dio la cara cuando tocaba. Tres puntos vitales y racha de ${f.streakStr}.`,
    f => `Intensidad, carácter y fútbol de verdad. Con este ${f.scoreStr} seguimos en ${f.rankStr}.`,
    f => `${f.isComebackWin ? 'Remontar así demuestra una mentalidad enorme.' : 'Dominio serio de principio a fin.'} Orgullo total.`,
    f => `${f.cleanSheet ? 'Portería a cero y victoria de oficio.' : 'Partido loco que supimos cerrar con oficio.'} Grande el equipo.`,
    f => `Mereció la pena el viaje visitante. Ganar ${f.scoreStr} en casa de ${f.opp} sabe a gloria.`,
    f => `Todavía con la piel de gallina por el gol de ${scorerClause(f, 'es')}. Hoy se duerme feliz.`
  ],
  anger: [
    f => `Un ${f.scoreStr} así contra ${f.opp} es inadmisible. Faltó actitud desde el primer minuto.`,
    f => `Siempre los mismos errores atrás regalando puntos. Ya basta de excusas tras ${f.streakStr}.`,
    f => `La afición paga su abono para ver ambición, no pases horizontales sin alma.`,
    f => `${f.hasRedCard ? 'La expulsión rompió cualquier plan por pura falta de cabeza.' : 'Nos superaron en cada duelo dividido.'}`,
    f => `${f.isComebackLoss ? 'Dejar escapar una ventaja así es una vergüenza.' : 'Sin intensidad no se le gana a nadie en ' + f.comp + '.'}`,
    f => `Los cambios de ${f.managerName} llegaron tardísimo otra vez. Hay que reaccionar antes.`,
    f => `Marcaje a balón parado impropio de este nivel. Así es imposible sostener un objetivo.`,
    f => `La pitada final era totalmente comprensible tras un partido tan pobre (${f.scoreStr}).`
  ],
  disappointment: [
    f => `${f.scoreStr} frente a ${f.opp}. Ni rabia me queda, solo un vacío enorme.`,
    f => `Qué cerca estuvimos y qué amargo se siente volver de vacío. La racha (${f.streakStr}) pesa.`,
    f => `El equipo lo intentó, por eso duele el doble marcharse con este ${f.scoreStr}.`,
    f => `Vuelta silenciosa a casa. En ${f.rankStr} cada punto dejado en el camino cuesta carísimo.`,
    f => `Faltó ese último pase y algo de temple en el área rival.`,
    f => `${f.hasInjury ? `Para colmo, la lesión de ${f.injuredName || 'un titular'} empaña aún más la jornada.` : 'Generamos ocasiones suficientes para merecer bastante más.'}`,
    f => `Cuesta mantener el ánimo cuando los pequeños detalles siempre caen del lado contrario.`,
    f => `Toca desconectar esta noche y resetear la cabeza para volver con fuerza.`
  ],
  surprise: [
    f => `¿Quién se imaginaba este ${f.scoreStr} entre ${f.club} y ${f.opp}? Tuve que mirar el marcador dos veces.`,
    f => `Locura total en la segunda parte. El fútbol nunca deja de sorprender.`,
    f => `El planteamiento rompió por completo todos los pronósticos previos.`,
    f => `${f.lateWinner ? `Final de película en el ${f.scorerMin || 88}'. Esto es pura adrenalina.` : 'Un vaivén constante que nos dejó sin aliento.'}`,
    f => `Las estadísticas no alcanzan para explicar cómo se vivió este ${f.scoreStr}.`,
    f => `Nadie esperaba semejante nivel con tantas rotaciones en ${f.comp}.`,
    f => `Partido para guardar entero y repasarlo con calma mañana.`,
    f => `Un simple ajuste táctico cambió la inercia del choque en cinco minutos.`
  ],
  player_praise: [
    f => `Partidazo de ${scorerClause(f, 'es')}. Trabajo sucio, desmarque y sangre fría en el área.`,
    f => `El mediocampo barrió cada segunda jugada y marcó el ritmo del encuentro.`,
    f => `${f.cleanSheet ? 'Exhibición defensiva impecable cerrando todos los espacios.' : 'Muy sólidos atrás cuando más apretó ' + f.opp + '.'}`,
    f => `Cada vez que recibe entre líneas cambia la cara del ataque. Jugador diferencial.`,
    f => `Presión incansable arriba que ahogó la salida de ${f.opp} toda la noche.`,
    f => `Calidad pura bajo presión. Ese primer control vale una entrada.`,
    f => `Entró desde el banquillo y agitó el partido en cuestión de minutos.`,
    f => `Liderazgo sereno, colocación exacta y cero nervios en el tramo final.`
  ],
  player_criticism: [
    f => `Demasiadas pérdidas evitables en zonas comprometidas. Toca jugar más simple.`,
    f => `Un delantero vive del gol y fallar dos claras en un ${f.scoreStr} pasa factura.`,
    f => `Otro despiste en el segundo palo que cuesta caro. Hay que corregir eso ya.`,
    f => `Se notó muchísimo el desgaste físico: llegaba tarde a casi todas las ayudas.`,
    f => `${f.hasRedCard ? 'Entrada totalmente innecesaria que dejó al equipo con uno menos.' : 'Amarilla absurda que condicionó el resto del choque.'}`,
    f => `Falta decisión en el último toque. Hay que soltar el disparo medio segundo antes.`,
    f => `Los centros desde banda necesitan mucha más precisión para hacer daño.`,
    f => `Sin señalar a nadie por un día, pero hoy estuvo lejos del nivel que exige ${f.club}.`
  ],
  manager_opinion: [
    f => `Acierto total de ${f.managerName} en el descanso: el retoque equilibró el medio.`,
    f => `Buena lectura del tramo final para enfriar el partido ante ${f.opp}.`,
    f => `Hace falta rotar más. Repetir siempre el mismo once empieza a pasar factura.`,
    f => `Sigo sin entender por qué tarda tanto en mover el banquillo cuando el equipo cae.`,
    f => `Se nota una idea clara incluso en los momentos difíciles bajo ${f.managerName}.`,
    f => `El plan A funcionó, pero faltó un plan B más valiente contra el bloque bajo.`,
    f => `Gestión inteligente de minutos pensando en la carga del calendario.`,
    f => `Tras ${f.streakStr}, los próximos partidos marcarán el pulso del banquillo.`
  ],
  referee_var: [
    f => `${f.hasPenalty ? 'El penalti señalado por el VAR dará debate toda la semana.' : 'Increíble que ni revisaran esa acción dentro del área.'}`,
    f => `El criterio con las faltas cambió demasiado entre la primera y la segunda parte.`,
    f => `${f.hasRedCard ? 'La roja resultó excesiva y condicionó todo el espectáculo.' : 'Pitó demasiadas faltas pequeñas y cortó el ritmo del juego.'}`,
    f => `Tantos minutos de espera en el VAR enfrían por completo la grada.`,
    f => `Bien aplicada la ley de la ventaja en varias transiciones prometedoras.`,
    f => `Las pérdidas de tiempo se frenan con amarillas tempranas, no con charlas.`,
    f => `Cuando el árbitro apenas se nota suele ser señal de buen arbitraje.`,
    f => `Más allá de alguna decisión discutible, el ${f.scoreStr} se decidió en las áreas.`
  ],
  rival_banter: [
    f => `${f.outcome === 'loss' || f.outcome === 'big_loss' ? `Gracias ${f.opp}, ver tropezar a ${f.club} (${f.scoreStr}) alegra cualquier jornada.` : `Otro ${f.scoreStr} de ${f.club}... veremos si sostienen ese ritmo cuando nos crucemos.`}`,
    f => `Cómo pasa la grada rival de hablar de títulos a pedir crisis en solo 90 minutos.`,
    f => `Estar en ${f.rankStr} queda bonito hoy, pero la liga se decide en mayo.`,
    f => `Hay que reconocer que ${f.scorer || 'su ataque'} molesta bastante. No lo repito más.`,
    f => `${f.isDerby ? 'El próximo derbi ya está marcado en rojo para devolver esta.' : 'Un tropiezo así aprieta muchísimo la tabla para todos.'}`,
    f => `Hoy tuvieron bastante suerte en el ${f.scoreStr}. ${f.rival} sigue al acecho.`,
    f => `Qué rápido baja el ruido en redes cuando se escapan estos puntos.`,
    f => `Un empate como el ${f.scoreStr} le viene perfecto al resto de perseguidores.`
  ],
  neutral_take: [
    f => `Como espectador neutral, el ${f.club} vs ${f.opp} (${f.scoreStr}) fue un partidazo.`,
    f => `Gran ambiente y ritmo altísimo en este duelo de ${f.comp}.`,
    f => `Dos propuestas valientes que ofrecieron un choque táctico muy entretenido.`,
    f => `Sin ser de ninguno, qué gusto da ver fútbol así un fin de semana.`,
    f => `El cambio de guion en la segunda parte explica por qué el directo nunca falla.`,
    f => `Mérito también para ${f.opp}, compitió con personalidad hasta el final.`,
    f => `Césped rápido, grada entregada y transiciones constantes. Muy disfrutable.`,
    f => `Este ${f.scoreStr} deja la clasificación de ${f.comp} al rojo vivo.`
  ],
  youth_hope: [
    f => `Hay que darle minutos reales a ${f.youthName}; la cantera aporta frescura y descaro.`,
    f => `Con tantos partidos seguidos, mirar al filial es mejor que quemar a los titulares.`,
    f => `Siempre emociona escuchar cómo ruge la grada por un chico de la casa.`,
    f => `Veinte minutos a este nivel valen oro para la confianza de un joven.`,
    f => `Mezclar experiencia y la energía de ${f.youthName} equilibra mucho mejor la plantilla.`,
    f => `Apostar por la cantera construye identidad y ahorra millones en el mercado.`,
    f => `Un fallo puntual no puede enterrar a un chaval. Que siga atreviéndose.`,
    f => `Ilusiona pensar dónde llevará esta generación joven a ${f.club}.`
  ],
  transfer_contract: [
    f => `El partido pidió a gritos un centrocampista con llegada para la próxima ventana.`,
    f => `Toca renovar pronto a las piezas clave antes de que lleguen ofertas tentadoras.`,
    f => `Fichar con cabeza vale más que pagar sobreprecios de última hora.`,
    f => `Con un nueve más determinante, este ${f.scoreStr} se cerraba al descanso.`,
    f => `La defensa va justa de efectivos; urge planificar un buen recambio.`,
    f => `Seguro que varios ojeadores tomaron buena nota tras lo de hoy.`,
    f => `Mantener equilibrio salarial es tan clave como la ambición deportiva.`,
    f => `Cada posición extra en la tabla impacta de lleno en el presupuesto de fichajes.`
  ]
};

// Dedicated Special Event Pools (blowout, derby, title clinched, relegation, sacking, big signing)
export const SPECIAL_EVENT_PATTERNS: Record<string, Record<SnsLang, TemplateFn[]>> = {
  derby: {
    ja: [
      f => `ダービーで${f.scoreStr}！街の空気を完全に塗り替えたこの一戦は、次の直接対決までずっと語り継がれる。`,
      f => `プライドが真っ向からぶつかり合った${f.club}対${f.opp}。通常の勝ち点3以上の重みが胸に響く。`,
      f => `一球ごとの球際に宿っていた宿命の意地。ダービーはやっぱり理屈じゃなく魂で戦う舞台だ。`
    ],
    en: [
      f => `Derby day belongs to ${f.outcome.includes('win') ? f.club : f.opp}! ${f.scoreStr} means bragging rights across the whole city.`,
      f => `Pure pride on the line between ${f.club} and ${f.opp}. Matches like this mean double.`,
      f => `Every 50-50 sounded like thunder. That's what a proper derby looks like.`
    ],
    es: [
      f => `¡El derbi se tiñe de emoción con este ${f.scoreStr}! Toda la ciudad hablará de esto semanas.`,
      f => `Orgullo puro entre ${f.club} y ${f.opp}. Un derbi vale mucho más que tres puntos.`,
      f => `Cada balón dividido se jugó con el alma. Así se vive un clásico de verdad.`
    ]
  },
  big_win: {
    ja: [
      f => `${f.opp}相手に${f.scoreStr}のゴールラッシュ！観る者すべてを魅了した圧巻の90分だった。`,
      f => `攻守ともに完璧なゲーム運びで${f.scoreStr}。得失点差の面でもとてつもなく大きな大勝だ。`,
      f => `前半から相手を圧倒し続けたゴール祭り。今日の${f.club}はリーグのどの相手でも止められなかっただろう。`
    ],
    en: [
      f => `Total demolition! ${f.scoreStr} over ${f.opp} — ruthless attacking football from start to finish.`,
      f => `Statement victory of the season. ${f.scoreStr} does wonders for both confidence and goal difference.`,
      f => `Complete domination on the pitch today. Nobody was stopping ${f.club} in that mood.`
    ],
    es: [
      f => `¡Goleada de autoridad! ${f.scoreStr} ante ${f.opp} con fútbol total de principio a fin.`,
      f => `Golpe encima de la mesa que dispara la confianza y la diferencia de goles.`,
      f => `Exhibición absoluta de ${f.club}. Imposible frenar este vendaval ofensivo.`
    ]
  },
  big_loss: {
    ja: [
      f => `${f.opp}に${f.scoreStr}という衝撃の大敗。クラブとして原点から立て直す覚悟が問われている。`,
      f => `ここまで崩れたのは今季初めてだ。${f.scoreStr}の現実から目を背けず、抜本的な改善を急いでほしい。`,
      f => `スコアボードの${f.scoreStr}を直視するのが辛い夜。サポーターへの誠意はピッチでしか返せない。`
    ],
    en: [
      f => `A humbling ${f.scoreStr} defeat against ${f.opp}. Serious soul-searching required after that collapse.`,
      f => `Nothing clicked defensively or mentally. ${f.scoreStr} demands an immediate response next week.`,
      f => `Brutal night for ${f.club}. The only apology that matters now is a fightback on the pitch.`
    ],
    es: [
      f => `Golpe durísimo: ${f.scoreStr} frente a ${f.opp}. Toca hacer autocrítica profunda desde hoy mismo.`,
      f => `Se descompuso el equipo por completo. Hace falta una reacción inmediata en la próxima jornada.`,
      f => `Noche muy dolorosa para ${f.club}. El perdón solo llega compitiendo en el campo.`
    ]
  },
  title_clinched: {
    ja: [
      f => `ついに頂点！！${f.club}が長い戦いを制して${f.comp}優勝を決めた。涙で前が見えない。`,
      f => `苦しい連戦も敗戦もすべてこの瞬間のためだった。${f.managerName}監督と選手たちに永遠の拍手を！`
    ],
    en: [
      f => `CHAMPIONS!! ${f.club} have conquered ${f.comp}. Pure euphoria across the entire city!`,
      f => `Every grind, every setback led to this trophy. Forever proud of ${f.managerName} and this squad.`
    ],
    es: [
      f => `¡¡CAMPEONES!! ${f.club} conquista ${f.comp}. ¡Fiesta eterna en toda la ciudad!`,
      f => `Cada esfuerzo mereció la pena para levantar este título. Gracias eternas al equipo.`
    ]
  },
  relegated: {
    ja: [
      f => `降格が確定してしまった現実を受け止めきれない…。でも来年、必ずここへ戻ってこよう。`,
      f => `悔しさで言葉にならないが、${f.club}のエンブレムを背負い続ける限り応援はやめない。`
    ],
    en: [
      f => `Relegation confirmed. Heartbreaking day for ${f.club}, but we rebuild and come back stronger.`,
      f => `Still hurting, yet loyalty doesn't disappear with a division. Always behind the badge.`
    ],
    es: [
      f => `Se consuma el descenso. Día durísimo, pero volveremos más fuertes para estar donde toca.`,
      f => `Duele en el alma, aunque el escudo se lleva siempre en las buenas y en las malas.`
    ]
  },
  sacked: {
    ja: [
      f => `${f.managerName}監督の解任発表。ここまでの貢献には感謝しつつ、新体制での再生に期待するしかない。`,
      f => `結果の世界とはいえ急な別れは切ない。次の指揮官には明確な長期ビジョンを持ってほしい。`
    ],
    en: [
      f => `Club confirms ${f.managerName}'s departure. Football is ruthless — time for a clear reset.`,
      f => `Grateful for the memories under ${f.managerName}, now the board must nail the next hire.`
    ],
    es: [
      f => `El club anuncia el cese de ${f.managerName}. El fútbol no perdona; toca acertar con el relevo.`,
      f => `Gracias por el trabajo realizado, ahora la directiva debe presentar un proyecto sólido.`
    ]
  }
};

// Rolling 20-match pattern ID usage history (persisted in memory across calls in a session)
const MAX_HISTORY_MATCHES = 20;
const recentMatchPatternHistory: string[][] = [];

export function resetSnsPatternHistory(): void {
  recentMatchPatternHistory.length = 0;
}

export function getRecentPatternUsageCounts(externalHistory?: string[][]): Map<string, number> {
  const counts = new Map<string, number>();
  const source = externalHistory && externalHistory.length > 0 ? externalHistory : recentMatchPatternHistory;
  const windowSlice = source.slice(-MAX_HISTORY_MATCHES);
  for (const matchIds of windowSlice) {
    for (const pid of matchIds) {
      counts.set(pid, (counts.get(pid) || 0) + 1);
    }
  }
  return counts;
}

export function recordSnsMatchPatternUsage(patternIds: string[]): void {
  recentMatchPatternHistory.push([...patternIds]);
  while (recentMatchPatternHistory.length > MAX_HISTORY_MATCHES) {
    recentMatchPatternHistory.shift();
  }
}

export function getTotalPatternCount(): { ja: number; en: number; es: number; byCategoryJa: Record<SnsCategory, number> } {
  const byCategoryJa = {} as Record<SnsCategory, number>;
  let ja = 0;
  let en = 0;
  let es = 0;
  for (const cat of ALL_SNS_CATEGORIES) {
    byCategoryJa[cat] = JA_PATTERNS[cat].length;
    ja += JA_PATTERNS[cat].length;
    en += EN_PATTERNS[cat].length;
    es += ES_PATTERNS[cat].length;
  }
  return { ja, en, es, byCategoryJa };
}

export function normalizeSnsDedupKey(text: string): string {
  return text
    .replace(/#[^\s#]+/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[！!？?。.,、・「」『』（）()\sｗw]+/g, '')
    .toLowerCase();
}

function isSnsTextFactContradictory(text: string, facts: SnsMatchFacts, cat: SnsCategory): boolean {
  const isWin = facts.outcome === 'win' || facts.outcome === 'big_win' || facts.outcome === 'comeback_win';
  const totalGoals = (facts.uScore || 0) + (facts.oScore || 0);
  const margin = (facts.uScore || 0) - (facts.oScore || 0);
  if (facts.isFriendly) {
    if (/(勝点|勝ち点|順位|連勝|連敗|残留|降格|タイトル争い|優勝争い|首位|勝ち点差|CL圏|昇格|\bpoints\b|\bpts\b|\bstandings\b|\btable\b|\brelegat|\btitle race\b|\bpuntos\b|\btabla\b|\bdescenso\b)/i.test(text)) {
      return true;
    }
  }
  if (facts.uScore === 0) {
    if (/(コースを射抜|攻撃陣|決定力|ゴールを奪|先制点|追加点|ゴールラッシュ|得点力|決め切っ|決めきっ|勝負を決める男|一撃|弾丸|clinical finish|great attack|decisive strike|ataque letal)/i.test(text)) {
      return true;
    }
  }
  if (totalGoals <= 2) {
    if (/(打ち合い|乱打戦|ゴールショー|撃ち合い|goalfest|thriller|lluvia de goles)/i.test(text)) {
      return true;
    }
  }
  if (isWin) {
    if (cat === 'anger' || cat === 'disappointment' || cat === 'player_criticism') return true;
    if (/(苦戦|結果が出ない|結果が伴わない|勝てない|勝てず|敗戦|大敗|取りこぼし|ガス欠|解任|怒り|最悪|崩れた|落とした|情けない|ショック|失点続き|反省材料だらけ|温存で勝点|struggling|poor result|embarrassing|dropped points|sacked|disaster|no results|sin resultados|desastre|despido|derrota)/i.test(text)) {
      return true;
    }
    if (facts.outcome === 'big_win' || margin >= 3) {
      if (/(接戦|薄氷|辛勝|ギリギリ|ぎりぎり|ヒヤヒヤ|土壇場|打ち合い|乱打戦|運が良かった|内容が伴わない|narrow win|tight game|close match|nail-biter|lucky|por los pelos|partido cerrado)/i.test(text)) {
        return true;
      }
    }
  }
  if (facts.outcome === 'loss' || facts.outcome === 'big_loss' || facts.outcome === 'comeback_loss') {
    if (cat === 'joy' && /(快勝|完勝|大勝|最高の一日|連勝街道|great win|dominant win|gran victoria)/i.test(text)) {
      return true;
    }
  }
  if (facts.cleanSheet && /(失点が多い|守備崩壊|守備がザル|conceded too many|leaky defense|defensa rota)/i.test(text)) {
    return true;
  }
  return false;
}

function chooseCategoryWeights(facts: SnsMatchFacts): SnsCategory[] {
  if (facts.isFriendly) {
    if (facts.outcome === 'big_win' || facts.outcome === 'comeback_win' || facts.outcome === 'win') {
      return ['joy', 'player_praise', 'youth_hope', 'manager_opinion', 'neutral_take', 'surprise', 'transfer_contract', 'player_praise', 'joy', 'youth_hope', 'neutral_take', 'manager_opinion'];
    }
    if (facts.outcome === 'draw') {
      return ['neutral_take', 'youth_hope', 'manager_opinion', 'player_praise', 'transfer_contract', 'surprise', 'neutral_take', 'youth_hope', 'manager_opinion', 'player_praise'];
    }
    return ['manager_opinion', 'neutral_take', 'youth_hope', 'transfer_contract', 'surprise', 'player_criticism', 'disappointment', 'manager_opinion', 'neutral_take', 'youth_hope'];
  }
  if (facts.outcome === 'big_win' || facts.outcome === 'comeback_win') {
    return ['joy', 'joy', 'player_praise', 'player_praise', 'surprise', 'manager_opinion', 'neutral_take', 'rival_banter', 'youth_hope', 'referee_var', 'transfer_contract', 'joy'];
  }
  if (facts.outcome === 'win') {
    return ['joy', 'joy', 'player_praise', 'player_praise', 'manager_opinion', 'neutral_take', 'rival_banter', 'youth_hope', 'referee_var', 'transfer_contract', 'surprise', 'joy'];
  }
  if (facts.outcome === 'draw') {
    return ['disappointment', 'manager_opinion', 'referee_var', 'neutral_take', 'rival_banter', 'player_praise', 'player_criticism', 'youth_hope', 'transfer_contract', 'surprise', 'anger', 'disappointment'];
  }
  if (facts.outcome === 'big_loss' || facts.outcome === 'comeback_loss') {
    return ['anger', 'anger', 'disappointment', 'player_criticism', 'manager_opinion', 'rival_banter', 'referee_var', 'transfer_contract', 'youth_hope', 'neutral_take', 'surprise', 'anger'];
  }
  return ['anger', 'disappointment', 'player_criticism', 'manager_opinion', 'rival_banter', 'referee_var', 'transfer_contract', 'neutral_take', 'youth_hope', 'player_praise', 'surprise', 'disappointment'];
}

function preferredPersonaForCategory(cat: SnsCategory): SnsPersonaKind[] {
  switch (cat) {
    case 'rival_banter': return ['rival_supporter', 'opp_supporter'];
    case 'neutral_take': return ['neutral_fan', 'local_media'];
    case 'manager_opinion': return ['pundit', 'own_supporter', 'local_media'];
    case 'referee_var': return ['neutral_fan', 'pundit', 'own_supporter', 'opp_supporter'];
    case 'player_praise': return ['own_supporter', 'pundit', 'local_media'];
    case 'player_criticism': return ['own_supporter', 'pundit'];
    case 'youth_hope': return ['own_supporter', 'local_media', 'pundit'];
    case 'transfer_contract': return ['local_media', 'pundit', 'own_supporter'];
    case 'surprise': return ['neutral_fan', 'own_supporter', 'opp_supporter', 'local_media'];
    case 'joy': return ['own_supporter', 'local_media'];
    case 'anger':
    case 'disappointment':
    default: return ['own_supporter', 'opp_supporter'];
  }
}

function buildContextualHashtags(facts: SnsMatchFacts, cat: SnsCategory, seed: number): string {
  // Attach hashtags on ~55% of posts, always complete and never truncated mid-word
  if (seed % 9 < 4) return '';
  const cleanTag = (s: string) =>
    s
      .replace(/第\s*\d+\s*節.*$/g, '')
      .replace(/\s*(MD|Matchday|Jornada)\s*\d+.*$/i, '')
      .replace(/リーグフェーズ.*$/g, '')
      .replace(/[\s・\-.'’()/【】「」『』]/g, '')
      .replace(/第$/g, '')
      .trim();
  const candidates: string[] = [];
  const clubTag = cleanTag(facts.club);
  if (clubTag.length >= 2) candidates.push(`#${clubTag}`);
  const compTag = cleanTag(facts.comp);
  if (compTag.length >= 2) candidates.push(`#${compTag}`);
  if (facts.isDerby) candidates.push('#ダービー', '#DerbyDay');
  if (cat === 'player_praise' && facts.scorer && facts.uScore > 0) {
    const scTag = cleanTag(facts.scorer);
    if (scTag.length >= 2) candidates.push(`#${scTag}`);
  }
  if (cat === 'transfer_contract') candidates.push('#移籍情報');
  if (cat === 'youth_hope' && facts.youthName) {
    const yTag = cleanTag(facts.youthName);
    if (yTag.length >= 2) candidates.push(`#${yTag}`);
  }
  if (cat === 'referee_var') candidates.push('#VAR');
  if (candidates.length === 0) return '';
  return ` ${candidates[seed % candidates.length]}`;
}

const LIGHT_EMOJIS: Partial<Record<SnsCategory, string[]>> = {
  joy: ['🔥', '🙌', '👏'],
  anger: ['😤', '💢'],
  surprise: ['😲', '🤯'],
  player_praise: ['👏', '⭐'],
  rival_banter: ['😏', '🍿'],
  youth_hope: ['🌱']
};

function simpleHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export interface GeneratedRichSnsPost {
  id: string;
  patternId: string;
  category: SnsCategory;
  personaKind: SnsPersonaKind;
  author: string;
  handle: string;
  avatar: { emoji: string; bgClass: string };
  authorRole: string;
  sentiment: 'positive' | 'neutral' | 'critical' | 'mixed';
  perspectiveLabel: string;
  text: string;
  likes: number;
  reposts: number;
  postedAt: string;
  wave: 1;
}

/**
 * Generates rich, factually grounded, non-duplicative SNS posts across 12 categories
 * with rolling 20-match pattern history (max 2 reuses per 20 matches), persona voices,
 * contextual hashtags, and <=30% emoji budget.
 */
export function generateRichMatchSnsPosts(params: {
  facts: SnsMatchFacts;
  seedId: string;
  count: number;
  lang: SnsLang;
  commitHistory?: boolean;
}): GeneratedRichSnsPost[] {
  const { facts, seedId, lang, commitHistory = true } = params;
  const count = Math.max(8, Math.min(28, params.count));
  const patternCounts = getRecentPatternUsageCounts();
  const baseSeed = simpleHash(`${seedId}_${facts.scoreStr}_${facts.club}_${facts.opp}`);
  const weights = chooseCategoryWeights(facts);

  const usedAuthors = new Set<string>();
  const usedNorms = new Set<string>();
  const usedPatternIdsThisMatch: string[] = [];
  const results: GeneratedRichSnsPost[] = [];
  const maxEmojiPosts = Math.floor(count * 0.25); // strictly <= 30%
  let emojiPostsUsed = 0;

  // Special event spotlight slots (first 1–2 posts)
  const specialKeys: string[] = [];
  if (facts.isTitleClinched) specialKeys.push('title_clinched');
  if (facts.isRelegated) specialKeys.push('relegated');
  if (facts.isSacked) specialKeys.push('sacked');
  if (facts.isDerby) specialKeys.push('derby');
  if (facts.outcome === 'big_win') specialKeys.push('big_win');
  if (facts.outcome === 'big_loss') specialKeys.push('big_loss');

  const patternBank = lang === 'en' ? EN_PATTERNS : lang === 'es' ? ES_PATTERNS : JA_PATTERNS;

  const pickPersona = (cat: SnsCategory, idx: number): SnsPersonaProfile => {
    const prefs = preferredPersonaForCategory(cat);
    const preferredUnused = SNS_PERSONA_POOL.filter(p => prefs.includes(p.kind) && !usedAuthors.has(p.author));
    const fallbackUnused =
      cat === 'rival_banter'
        ? SNS_PERSONA_POOL.filter(p => (p.kind === 'rival_supporter' || p.kind === 'opp_supporter'))
        : SNS_PERSONA_POOL.filter(p => !usedAuthors.has(p.author));
    const ordered = preferredUnused.length > 0 ? preferredUnused : fallbackUnused;
    const chosen = ordered.length > 0
      ? ordered[(baseSeed + idx * 7) % ordered.length]
      : SNS_PERSONA_POOL[(baseSeed + idx) % SNS_PERSONA_POOL.length];
    usedAuthors.add(chosen.author);
    return chosen;
  };

  for (let i = 0; i < count; i++) {
    let cat = weights[(i + Math.floor(baseSeed / 7)) % weights.length];
    let patternId = '';
    let body = '';

    // Check special event slot first and align effective category with the special event!
    if (i < specialKeys.length && i < 2) {
      const sk = specialKeys[i];
      const spPool = SPECIAL_EVENT_PATTERNS[sk]?.[lang] || [];
      if (spPool.length > 0) {
        cat =
          sk === 'big_win' || sk === 'title_clinched'
            ? 'joy'
            : sk === 'big_loss' || sk === 'relegated' || sk === 'sacked'
              ? 'anger'
              : 'surprise';
        for (let attempt = 0; attempt < spPool.length; attempt++) {
          const pIdx = (baseSeed + i * 3 + attempt) % spPool.length;
          const candidateId = `sp_${sk}_${lang}_${pIdx}`;
          const alreadyInMatch = usedPatternIdsThisMatch.includes(candidateId);
          const histUses = patternCounts.get(candidateId) || 0;
          if (!alreadyInMatch && histUses < 2) {
            const txt = spPool[pIdx](facts);
            const norm = normalizeSnsDedupKey(txt);
            if (!usedNorms.has(norm)) {
              patternId = candidateId;
              body = txt;
              break;
            }
          }
        }
      }
    } else if (i === 0) {
      // Lead with an outcome-appropriate emotional reaction first!
      cat =
        facts.outcome === 'big_win' || facts.outcome === 'win' || facts.outcome === 'comeback_win'
          ? 'joy'
          : facts.outcome === 'draw'
            ? 'disappointment'
            : 'anger';
    }

    const persona = pickPersona(cat, i);

    // Standard 12-category pool selection respecting rolling 20-match cap (<= 2 uses)
    if (!body) {
      const catSalt = simpleHash(`${seedId}_${facts.outcome}_${cat}_${i}`);
      const pool = patternBank[cat];
      const candidates = pool.map((fn, pIdx) => ({
        fn,
        pIdx,
        pid: `${lang}_${cat}_${pIdx}`,
        uses: (patternCounts.get(`${lang}_${cat}_${pIdx}`) || 0) + (usedPatternIdsThisMatch.includes(`${lang}_${cat}_${pIdx}`) ? 99 : 0)
      }));
      // Prioritize strictly unused (0), then 1 use; avoid >= 2 uses
      candidates.sort((a, b) => {
        if (a.uses !== b.uses) return a.uses - b.uses;
        return ((a.pIdx * 31 + catSalt) % 101) - ((b.pIdx * 31 + catSalt) % 101);
      });

      for (const cand of candidates) {
        if (usedPatternIdsThisMatch.includes(cand.pid)) continue;
        const raw = cand.fn(facts);
        if (isSnsTextFactContradictory(raw, facts, cat)) continue;
        const norm = normalizeSnsDedupKey(raw);
        if (!usedNorms.has(norm)) {
          patternId = cand.pid;
          body = raw;
          break;
        }
      }
      // Fallback across safe categories if current pool is exhausted
      if (!body) {
        const isWin = facts.outcome === 'win' || facts.outcome === 'big_win' || facts.outcome === 'comeback_win';
        const allowedCats = isWin
          ? ALL_SNS_CATEGORIES.filter(c => c !== 'anger' && c !== 'disappointment' && c !== 'player_criticism')
          : ALL_SNS_CATEGORIES;
        outer: for (const altCat of allowedCats) {
          const altPool = patternBank[altCat];
          for (let pIdx = 0; pIdx < altPool.length; pIdx++) {
            const altId = `${lang}_${altCat}_${pIdx}`;
            if (usedPatternIdsThisMatch.includes(altId)) continue;
            if ((patternCounts.get(altId) || 0) >= 2) continue;
            const raw = altPool[pIdx](facts);
            if (isSnsTextFactContradictory(raw, facts, altCat)) continue;
            const norm = normalizeSnsDedupKey(raw);
            if (!usedNorms.has(norm)) {
              patternId = altId;
              body = raw;
              cat = altCat;
              break outer;
            }
          }
        }
      }
    }

    if (!body) continue;

    // Optional light emoji strictly <= 30% of posts
    let emojiSuffix = '';
    const emojiChoices = LIGHT_EMOJIS[cat];
    if (emojiChoices && emojiPostsUsed < maxEmojiPosts && (baseSeed + i * 13) % 4 === 0) {
      emojiSuffix = ` ${emojiChoices[(baseSeed + i) % emojiChoices.length]}`;
      emojiPostsUsed++;
    }

    const hashtag = buildContextualHashtags(facts, cat, baseSeed + i * 5);
    const fullText = `${body}${emojiSuffix}${hashtag}`;
    const norm = normalizeSnsDedupKey(fullText);
    if (usedNorms.has(norm)) continue;

    usedNorms.add(norm);
    usedPatternIdsThisMatch.push(patternId);
    patternCounts.set(patternId, (patternCounts.get(patternId) || 0) + 1);

    const sentiment: GeneratedRichSnsPost['sentiment'] =
      cat === 'joy' || cat === 'player_praise' || cat === 'youth_hope'
        ? 'positive'
        : cat === 'anger' || cat === 'disappointment' || cat === 'player_criticism'
          ? 'critical'
          : cat === 'neutral_take'
            ? 'neutral'
            : 'mixed';

    const roleLabel = lang === 'en' ? persona.roleEn : lang === 'es' ? persona.roleEs : persona.roleJa;
    const likes = 24 + ((baseSeed + i * 97) % 480) + (i < 2 ? 150 : 0);

    results.push({
      id: `cmt_${seedId}_${i}_${(baseSeed + i) % 9999}`,
      patternId,
      category: cat,
      personaKind: persona.kind,
      author: persona.author,
      handle: persona.handle,
      avatar: { emoji: persona.emoji, bgClass: persona.bgClass },
      authorRole: roleLabel,
      sentiment,
      perspectiveLabel: roleLabel,
      text: fullText,
      likes,
      reposts: Math.max(2, Math.round(likes * 0.18)),
      postedAt: i < 3 ? `${i * 2 + 1}m` : `${i * 4 + 3}m`,
      wave: 1
    });
  }

  if (commitHistory && usedPatternIdsThisMatch.length > 0) {
    recordSnsMatchPatternUsage(usedPatternIdsThisMatch);
  }

  return results;
}
