import { localizeCompetitionName, localizeNationality, localizeTacticValue } from './dynamicTranslator';
import { romanizeKnownJapaneseEntities } from './jpEntityRomanizer';
import type { Language } from './translations';

type LangEnEs = 'en' | 'es';

function p(lang: LangEnEs, en: string, es: string): string {
  return lang === 'en' ? en : es;
}

function hasJp(s: string): boolean {
  return /[\u3040-\u30ff\u4e00-\u9faf\uf900-\ufaff]/.test(s);
}

function locEnt(s: string | undefined): string {
  if (!s) return '';
  return romanizeKnownJapaneseEntities(s.trim());
}

export function translateExactEngineProse(raw: string, lang: Language): string | null {
  if (!raw || lang === 'ja') return null;
  const hit = EXACT_ENGINE_MAP[raw];
  return hit ? hit[lang] : null;
}

function locInline(s: string | undefined, lang: LangEnEs): string {
  if (!s) return '';
  const out = s
    .trim()
    .replace(/(\d+)歳/g, (_m, a) => p(lang, `${a} yrs`, `${a} años`))
    .replace(/週給/g, () => p(lang, 'Weekly Wage', 'Salario Semanal'))
    .replace(/推定/g, () => 'est. ')
    .replace(/（/g, ' (')
    .replace(/）/g, ')')
    .replace(/、/g, ', ');
  return romanizeKnownJapaneseEntities(out);
}

// ============================================================================
// EXACT ENGINE PROSE & LABEL DICTIONARIES
// ============================================================================
const EXACT_ENGINE_MAP: Record<string, { en: string; es: string }> = {
  // Board confidence stages
  '通常': { en: 'Normal', es: 'Normal' },
  '警告': { en: 'Board Warning', es: 'Advertencia' },
  '解任危機': { en: 'Sack Threat', es: 'En Peligro' },
  '解任': { en: 'Sacked', es: 'Destituido' },
  '目標達成': { en: 'Objectives Achieved', es: 'Objetivos Cumplidos' },

  // Rumor credibility & statuses
  '非常に高い': { en: 'Very High', es: 'Muy Alta' },
  '誤報の可能性が高い': { en: 'Likely False', es: 'Probable Rumor Falso' },
  '獲得候補として検討中': { en: 'Shortlisted Target', es: 'En Lista de Objetivos' },
  '関心を示している': { en: 'Monitoring / Interested', es: 'Mostrando Interés' },
  '正式オファーを提出': { en: 'Official Bid Submitted', es: 'Oferta Oficial Presentada' },
  'クラブ間交渉中': { en: 'Club-to-Club Talks', es: 'Negociación entre Clubes' },
  'クラブ間合意': { en: 'Clubs Agreed', es: 'Acuerdo entre Clubes' },
  '選手との契約交渉中': { en: 'Player Contract Talks', es: 'Negociación de Contrato' },
  '選手との契約合意': { en: 'Personal Terms Agreed', es: 'Acuerdo con el Jugador' },
  '移籍成立': { en: 'Transfer Completed', es: 'Traspaso Completado' },
  '移籍不成立': { en: 'Transfer Collapsed', es: 'Traspaso Fallido' },
  '退団決定': { en: 'Departure Confirmed', es: 'Salida Confirmada' },
  '契約延長': { en: 'Contract Extended', es: 'Contrato Renovado' },
  '契約満了': { en: 'Contract Expired', es: 'Fin de Contrato' },
  '移籍市場終了': { en: 'Window Closed', es: 'Mercado Cerrado' },
  '移籍市場クローズ': { en: 'Transfer Window Closed', es: 'Cierre de Mercado' },
  '親善戦': { en: 'Friendly', es: 'Amistoso' },
  '完全移籍': { en: 'Permanent Transfer', es: 'Traspaso Definitivo' },
  'レンタル移籍': { en: 'Loan', es: 'Cesión' },
  '世界一を狙う優勝候補。グループ突破は最低限のノルマ。': { en: 'Title favorites aiming for the trophy; clearing the group stage is the bare minimum.', es: 'Favoritos al título; superar la fase de grupos es el objetivo mínimo.' },
  'ベスト8進出が現実的ターゲット。格上相手への善戦が期待される。': { en: 'Quarter-finals is a realistic target; strong displays against top nations are expected.', es: 'Los cuartos de final son una meta realista; se espera competir ante los grandes.' },
  '決勝T進出（ベスト16）が目標。番狂わせの期待がかかる。': { en: 'Reaching the Round of 16 knockout stage is the goal, with hopes of an upset.', es: 'Alcanzar los octavos de final es la meta, con ilusión de dar la sorpresa.' },
  'まずは1勝とグループリーグ突破を目指すチャレンジャー。': { en: 'Underdog challengers aiming for a first win and a group-stage breakthrough.', es: 'Aspirantes que buscan su primera victoria y superar la fase de grupos.' },
  '監督コメント': { en: 'Manager Comment', es: 'Declaración del Técnico' },
  'フリー（契約満了）': { en: 'Free Agent (Contract Expired)', es: 'Agente Libre (Fin de Contrato)' },

  // Scenario labels
  '移籍関心の真偽確認': { en: 'Transfer Interest Inquiry', es: 'Consulta sobre Interés' },
  'リストアップ候補への質問': { en: 'Shortlist Target Question', es: 'Sobre Objetivo en Cartera' },
  '他クラブとの獲得競合': { en: 'Transfer Bidding Race', es: 'Puja con Rivales' },
  '高額移籍金への見解': { en: 'High Fee Assessment', es: 'Sobre Coste Elevado' },
  '所属選手のオファー・退団報道': { en: 'Outgoing Bid & Exit Reports', es: 'Ofertas y Salidas' },
  '移籍ウィンドウ補強方針': { en: 'Transfer Window Strategy', es: 'Estrategia de Mercado' },
  '交渉破談・獲得失敗後の対応': { en: 'Post-Collapse Recovery Plan', es: 'Tras Negociación Fallida' },
  '新加入選手の正式決定会見': { en: 'New Signing Unveiling', es: 'Presentación de Fichaje' },
  '所属選手の移籍退団会見': { en: 'Player Departure Presser', es: 'Sobre Salida Confirmada' },
  '期限付き新加入選手の決定会見': { en: 'Loan Arrival Presser', es: 'Presentación de Cesión' },
  '期限付き移籍送り出し会見': { en: 'Outgoing Loan Presser', es: 'Sobre Cesión de Salida' },
  '主力・所属選手の契約延長会見': { en: 'Contract Renewal Presser', es: 'Rueda de Renovación' },
  '契約満了退団に関する会見': { en: 'Contract Expiry Departure Presser', es: 'Sobre Fin de Contrato' },
  '正式交渉入りに関する質問': { en: 'Official Talks Question', es: 'Sobre Negociación Formal' },
  'クラブ間合意成立の背景': { en: 'Club Agreement Background', es: 'Tras Acuerdo entre Clubes' },
  '個人条件合意・加入間近の取材': { en: 'Personal Terms Agreed Update', es: 'Acuerdo Personal Cerrado' },
  '移籍市場閉幕総括インタビュー': { en: 'Window Deadline Summary', es: 'Balance del Cierre de Mercado' },
  '移籍関連取材': { en: 'Transfer Interview', es: 'Entrevista de Mercado' },

  // Media Sources & Reporters
  'The Athletic 移籍班': { en: 'The Athletic Transfer Desk', es: 'The Athletic Mercado' },
  'Fabrizio型インサイダー速報': { en: 'Global Transfer Insider', es: 'Insider Global de Fichajes' },
  'L’Équipe 現地取材班': { en: 'L’Équipe Bureau', es: 'Redacción L’Équipe' },
  'クラブ公式発表・現地番記者': { en: 'Club Official & Beat Reporters', es: 'Comunicado Oficial y Prensa Local' },
  'Kicker 移籍コーナー': { en: 'Kicker Transfer Wire', es: 'Kicker Fichajes' },
  '地元紙電子版': { en: 'Local Digital Daily', es: 'Diario Local Digital' },
  '移籍市場ウォッチ': { en: 'Transfer Market Watch', es: 'Observatorio del Mercado' },
  '匿名SNS移籍アカウント': { en: 'Anonymous Transfer Social Account', es: 'Cuenta Anónima de Rumores' },
  '欧州タブロイドゴシップ': { en: 'European Tabloid Gossip', es: 'Prensa Sensacionalista Europea' },
  'ファン掲示板噂スレ': { en: 'Supporter Forum Rumor Thread', es: 'Foro de Aficionados' },
  '移籍ウォッチャー伝聞': { en: 'Transfer Watcher Hearsay', es: 'Rumorología de Mercado' },
  '全国スポーツ紙 移籍キャップ': { en: 'National Sports Transfer Editor', es: 'Jefe de Mercado Prensa Nacional' },
  'クラブ番記者': { en: 'Club Beat Reporter', es: 'Periodista del Club' },
  'スポーツ紙トップ記者': { en: 'Senior Sports Journalist', es: 'Periodista Deportivo Principal' },
  '全国紙サッカー担当': { en: 'National Football Correspondent', es: 'Corresponsal Nacional de Fútbol' },
  '辛口コラムニスト': { en: 'Sharp Columnist', es: 'Columnista Crítico' },
  'マッチリポーター': { en: 'Matchday Reporter', es: 'Reportero de Partido' },
  'スポーツニュース取材班': { en: 'Sports News Desk', es: 'Redacción de Deportes' },
  '現場実況アナウンサー': { en: 'Touchline Broadcaster', es: 'Comentarista a Pie de Campo' },
  '戦術分析アナリスト': { en: 'Tactical Analyst', es: 'Analista Táctico' },
  '地元紙デスク': { en: 'Local Newspaper Desk', es: 'Editor de Prensa Local' },
  '欧州サッカー誌記者': { en: 'European Football Magazine', es: 'Revista de Fútbol Europeo' },
  'カップ戦専属記者': { en: 'Cup Competition Correspondent', es: 'Especialista en Copas' },
  'クラブ専門医療担当記者': { en: 'Club Medical Correspondent', es: 'Reportero Médico del Club' },
  '育成・スカウト担当記者': { en: 'Academy & Scouting Reporter', es: 'Especialista en Cantera y Ojeo' },
  'タブロイド紙記者': { en: 'Tabloid Journalist', es: 'Periodista Sensacionalista' },
  'リーグ公式メディア': { en: 'Official League Media', es: 'Medios Oficiales de Liga' },
  '現地メディア記者': { en: 'Local Media Reporter', es: 'Periodista Local' },
  '現地メディア': { en: 'Local Media', es: 'Prensa Local' },
  '戦術分析記者': { en: 'Tactical Correspondent', es: 'Periodista Táctico' },
  'クラブ公式番組キャスター': { en: 'Club TV Host', es: 'Presentador de Club TV' },

  // Unexpected Events Categories
  'クラブ内部・選手関係': { en: 'Club Internal · Player Relations', es: 'Interno · Relación con Jugadores' },
  'クラブ内部・若手育成': { en: 'Club Internal · Youth Development', es: 'Interno · Desarrollo Juvenil' },
  '試合・戦術分析': { en: 'Match & Tactical Analysis', es: 'Partido y Análisis Táctico' },
  '移籍市場・選手動向': { en: 'Transfer Market & Player Interest', es: 'Mercado y Movimiento de Jugadores' },
  'クラブ経営・理事会': { en: 'Club Management & Board', es: 'Gestión y Directiva' },
  'メディア対応・監督自身': { en: 'Media & Manager Profile', es: 'Prensa y Perfil del Técnico' },

  // Unexpected Events fixed choices & descriptions & titles
  '選手の不満を一時的に鎮め、信頼を高めますが、チーム内の競争意識に影響を与える可能性があります。': {
    en: 'Calms player frustration and raises trust, though it may affect squad competition.',
    es: 'Calma el descontento del jugador y mejora la confianza, aunque puede afectar la competencia interna.'
  },
  'チーム規律を重視し監督の威厳を保ちます。選手のモチベーションは一時的に揺らぐかもしれません。': {
    en: 'Prioritizes discipline and managerial authority. Player morale may dip briefly.',
    es: 'Prioriza la disciplina y autoridad del técnico. La moral del jugador puede fluctuar brevemente.'
  },
  '不満分子に妥協しない断固たる姿勢。移籍市場での売却検討に入ります。': {
    en: 'Firm stance refusing to appease discontent; opens consideration for transfer sale.',
    es: 'Postura firme sin concesiones; abre la opción de venta en el mercado.'
  },
  '若手のモチベーションが最高潮に達し、クラブの育成方針にサポーターが歓喜します。': {
    en: 'Youth morale peaks and supporters celebrate the club’s academy pathway.',
    es: 'La moral juvenil alcanza su máximo y la afición celebra la apuesta por la cantera.'
  },
  '怪我やプレッシャーを防ぎ、堅実な育成プロセスを維持します。': {
    en: 'Protects against injury and pressure while maintaining a steady development path.',
    es: 'Evita lesiones y presión excesiva manteniendo una progresión sólida.'
  },
  '【戦術分析】次節の対戦相手がこちらのシステムを徹底対策しているとの情報': {
    en: '[Tactical Scouting] Intelligence suggests next opponent prepared a counter-plan for our system',
    es: '[Análisis Táctico] Informes indican que el próximo rival preparó un plan específico contra nuestro sistema'
  },
  '分析アナリスト陣から緊急報告。「相手監督が直近3試合の我々のビルドアップとプレス回避の癖を徹底研究し、特効戦術を用意している疑いがある」とのことです。': {
    en: 'Urgent report from match analysts: "The opposition manager has studied our last three matches in detail and may deploy a tailored tactical counter."',
    es: 'Informe urgente de analistas: "El técnico rival ha estudiado nuestros últimos tres partidos y prepara un ajuste táctico específico."'
  },
  'チーム戦術の完成度と自信を優先します。': {
    en: 'Prioritizes tactical cohesion and squad belief in our identity.',
    es: 'Prioriza la cohesión táctica y confianza en nuestra identidad.'
  },
  '【揺るがぬ哲学】相手の対策報道にも動じず、指揮官は王道の自分たちのサッカーを貫く姿勢': {
    en: '[Unwavering Philosophy] Unfazed by scouting leaks, manager backs team’s core footballing style',
    es: '[Filosofía Intacta] Sin inmutarse por filtraciones, el técnico reafirma la identidad del equipo'
  },
  'B: 相手の裏をかくサプライズ配置と非対称シフトを緊急練習する': {
    en: 'B: Train an unexpected asymmetric tactical twist to surprise them',
    es: 'B: Entrenar una variante asimétrica sorpresa para descolocarlos'
  },
  '戦術的奇襲を仕掛けます。選手の理解度にわずかなリスクを伴います。': {
    en: 'Deploys a tactical surprise; carries minor familiarity risk.',
    es: 'Prepara una sorpresa táctica con leve riesgo de adaptación.'
  },
  '中心戦力を死守します。選手が一時的に落胆する可能性があります。': {
    en: 'Firmly protects a key asset; the player may feel briefly disappointed.',
    es: 'Protege con firmeza a una pieza clave; el jugador puede mostrarse decepcionado brevemente.'
  },
  'B: 「適正な巨額移籍金（市場価値の1.5倍）なら交渉に応じる」と通告': {
    en: 'B: Signal willingness to talk only for a massive fee (1.5x market value)',
    es: 'B: Comunicar apertura a negociar solo por una oferta enorme (1,5x valor)'
  },
  '移籍資金確保の現実路線。大型補強への原資となる可能性があります。': {
    en: 'Pragmatic financial approach that could fund major squad reinvestment.',
    es: 'Enfoque pragmático que podría financiar grandes fichajes.'
  },
  '【大型財政投資】グローバルコンソーシアムからの特別追加資本注入': {
    en: '[Major Investment] Special Capital Injection from Global Consortium',
    es: '[Gran Inversión] Inyección Especial de Capital de Consorcio Global'
  },
  'クラブのブランド価値向上と国際競争力強化のため、国際戦略パートナーから€80.0M（約130億円）の追加補強資金の特別割当が理事会で正式可決されました。': {
    en: 'To boost global brand reach and competitiveness, the Board approved an €80.0M special allocation from international strategic partners.',
    es: 'Para potenciar la competitividad internacional, la Directiva aprobó €80.0M adicionales de socios estratégicos.'
  },
  'A: 移籍・大型補強予算に全額（€80.0M）を組み入れる': {
    en: 'A: Allocate the full €80.0M directly into the Transfer Budget',
    es: 'A: Destinar los €80.0M íntegros al Presupuesto de Fichajes'
  },
  '世界トップクラスのスーパースター獲得へ直結させます。': {
    en: 'Direct firepower to pursue world-class superstars.',
    es: 'Impulso directo para fichar superestrellas mundiales.'
  },
  '世界トップクラスのスーパースター獲得へ直結させますが、理事会からの結果要求も強まります。': {
    en: 'Direct firepower for elite signings, though Board title expectations will rise accordingly.',
    es: 'Impulso directo para fichajes estrella, aunque aumentará la exigencia de títulos.'
  },
  '来季のタイトル期待値・目標水準が上昇': {
    en: 'Next season title expectations rise',
    es: 'Suben las exigencias de título el próximo año'
  },
  '【大型増資】クラブへ€80Mのメガ特別支援金交付！世界トップ級の補強へ': {
    en: '[Capital Boost] €80M Mega Funding Approved — Eyes on Top-Tier Signings!',
    es: '[Inyección de Capital] ¡€80M aprobados para reforzar al equipo al más alto nivel!'
  },
  'B: €50Mを移籍予算、残りを育成アカデミーと最先端施設へ配分': {
    en: 'B: Put €50M into Transfer Budget and invest the rest in Academy & Facilities',
    es: 'B: Destinar €50M a Fichajes y el resto a Cantera e Instalaciones'
  },
  '即戦力補強と持続的なクラブ基盤整備を両立します。': {
    en: 'Balances immediate squad upgrades with sustainable infrastructure.',
    es: 'Equilibra fichajes inmediatos con infraestructura sostenible.'
  },
  '【堅実経営】€80Mを補強と施設拡充へ戦略配分！持続的な黄金期創出へ': {
    en: '[Smart Strategy] €80M Split Between Signings & Facilities for Long-Term Success',
    es: '[Gestión Inteligente] €80M repartidos entre fichajes e instalaciones'
  },
  'A：受け取って補強に回す': {
    en: 'A: Accept funds for squad reinforcement',
    es: 'A: Aceptar fondos para reforzar el equipo'
  },
  'B：断って育成方針を示す': {
    en: 'B: Decline & back youth development',
    es: 'B: Rechazar y apostar por la cantera'
  },
  '外部資金に頼らず既存の若手育成と堅実経営を貫く姿勢を打ち出し、サポーターと若手選手の信頼を高めます。': {
    en: 'Signals self-reliance and faith in academy talent, lifting supporter approval and youth trust.',
    es: 'Muestra autosuficiencia y apuesta por la cantera, aumentando el apoyo social y confianza juvenil.'
  },
  '来季の観客動員目標が上がる': {
    en: 'Next season attendance target rises',
    es: 'Sube el objetivo de asistencia el próximo año'
  },
  'サポーター支持 +4%': {
    en: 'Supporter Approval +4%',
    es: 'Apoyo Afición +4%'
  },
  '若手の信頼 +3': {
    en: 'Youth Trust +3',
    es: 'Confianza Juvenil +3'
  },
  '補強予算を温存': {
    en: 'Preserves transfer funds',
    es: 'Reserva presupuesto de fichajes'
  },
  '工期延長で理事会評価が微減': {
    en: 'Extended schedule slightly lowers Board rating',
    es: 'Mayor plazo reduce levemente la nota directiva'
  },
  'スタジアム基準を即時クリアし、将来の入場料収入と理事会・ファンの信頼を高めます。': {
    en: 'Clears stadium rules immediately, boosting future matchday income and Board/fan confidence.',
    es: 'Cumple la normativa al instante, elevando ingresos futuros y confianza directiva.'
  },
  '補強予算の流出を半減できますが、工期延長により理事会の評価がわずかに下がります。': {
    en: 'Cuts upfront budget outflow in half, though extended works mildly lower Board confidence.',
    es: 'Reduce a la mitad el gasto inmediato, aunque la obra prolongada baja levemente la confianza.'
  },
  '【特別支出】スタジアム欧州規格適合のための緊急改修費支出': {
    en: '[Special Expense] Mandatory Stadium Safety & UEFA Standards Renovation',
    es: '[Gasto Extraordinario] Remodelación urgente del estadio según normativa UEFA'
  },
  'UEFAスタジアム安全基準改定に伴い、来季国際大会開催のためスタンド免震構造・照明の大規模改修工事が必要となりました。理事会は迅速な対応方針の判断を求めています。': {
    en: 'Updated UEFA stadium safety regulations require major stand and lighting upgrades ahead of next season. The Board asks you to choose the funding approach.',
    es: 'La nueva normativa UEFA exige reformas de seguridad e iluminación para el próximo curso. La Directiva solicita elegir la vía de financiación.'
  },
  'UEFAスタジアム安全基準改定に伴い、来季国際大会開催のためスタンド免震構造・照明の大規模改修工事が必要となりました。理事会は€60.0Mの緊急支出を承認しました。': {
    en: 'Updated UEFA stadium safety and lighting regulations require urgent structural upgrades ahead of next season’s continental competitions. The Board approved €60.0M in capital expenditure.',
    es: 'Las nuevas normas UEFA exigen mejoras estructurales y de iluminación para torneos continentales. La Directiva aprobó un gasto de €60.0M.'
  },
  'スタジアム基準をクリアし、将来の入場料収入とUEFA評価を高めます。': {
    en: 'Meets stadium regulations while enhancing matchday revenue and UEFA rating.',
    es: 'Cumple la normativa del estadio y aumenta ingresos futuros y reputación UEFA.'
  },
  '【記者会見】著名な辛口ジャーナリストからの挑発的な質問': {
    en: '[Press Conference] Provocative Question from Outspoken Pundit',
    es: '[Rueda de Prensa] Pregunta Provocadora de un Periodista Crítico'
  },
  '定例記者会見で、辛口コラムニストから「あなたの戦術は時代遅れで、相手に読まれているのではないか？」とあからさまな挑発質問が投げかけられました。': {
    en: 'During the regular press conference, a prominent columnist challenged you directly: "Aren’t your tactics outdated and completely predictable to opponents?"',
    es: 'En rueda de prensa, un columnista lanzó una provocación directa: "¿No cree que sus tácticas están anticuadas y son predecibles?"'
  },
  'A: 冷静かつ知的なユーモアで返答し、会見場を味方につける': {
    en: 'A: Respond with calm wit and win over the press room',
    es: 'A: Responder con calma e ingenio para ganarse a la sala'
  },
  '大人の風格を見せ、メディアとサポーターからの評価が上がります。': {
    en: 'Shows composure and raises standing with both media and supporters.',
    es: 'Muestra temple y eleva tu valoración entre prensa y afición.'
  },
  '【指揮官の品格】会見場を沸かせた監督の当意即妙な返し！メディアから絶賛の嵐': {
    en: '[Manager Class] Witty Press Room Reply Wins Widespread Media Praise',
    es: '[Elegancia del Técnico] Brillante respuesta en rueda de prensa elogiada por los medios'
  },
  'B: 熱意と信念を熱弁し、「ピッチ上の結果で証明してみせる」と反論': {
    en: 'B: Passionately defend our beliefs and vow to prove it on the pitch',
    es: 'B: Defender con pasión nuestra idea y prometer respuestas en el campo'
  },
  '選手たちの闘争心に火をつけ、ロッカールームの結束が高まります。': {
    en: 'Ignites squad determination and strengthens dressing-room unity.',
    es: 'Enciende el espíritu competitivo y refuerza la unión del vestuario.'
  },
  '【闘志剥き出し】「結果を見ろ」監督の熱い反論にサポーター共鳴！チームの団結が加速': {
    en: '[Fierce Resolve] "Judge Us on Results" — Manager’s Passionate Defense Rallies Fans',
    es: '[Carácter Ganador] La afición respalda la contundente defensa del entrenador'
  },

  // Front Office Template Categories & Static Options
  '1. 移籍方針・補強': { en: '1. Transfers & Recruitment', es: '1. Fichajes y Refuerzos' },
  '移籍方針': { en: 'Transfers', es: 'Fichajes' },
  '即戦力補強・ターゲット市場・予算投資方針の相談': {
    en: 'Discuss immediate reinforcements, targets, and investment policy',
    es: 'Consultar fichajes inmediatos, objetivos y estrategia de inversión'
  },
  '2. 選手売却・財政': { en: '2. Sales & Finances', es: '2. Ventas y Finanzas' },
  '選手売却・財務': { en: 'Finances & Sales', es: 'Ventas y Finanzas' },
  '不要戦力の売却・契約年数整理・移籍/週給枠の運用相談': {
    en: 'Manage squad sales, contract lengths, and transfer/wage budgets',
    es: 'Gestionar salidas, contratos y presupuestos de fichajes y salarios'
  },
  '3. チーム方針・起用': { en: '3. Squad & Selection', es: '3. Plantilla y Minutos' },
  'チーム方針': { en: 'Squad Policy', es: 'Plantilla' },
  '若手抜擢・ローテーション・選手ケアと序列調整': {
    en: 'Youth promotion, rotation, player care, and squad hierarchy',
    es: 'Cantera, rotaciones, bienestar y jerarquía de plantilla'
  },
  '成績・目標': { en: 'Results & Goals', es: 'Resultados y Metas' },
  '目標達成見込み・戦術適合度・今後の勝ち点計画': {
    en: 'Objective tracking, tactical fit, and upcoming points targets',
    es: 'Seguimiento de objetivos, encaje táctico y meta de puntos'
  },
  '施設・運営': { en: 'Club Ops', es: 'Instalaciones' },
  '練習/医療リカバリー施設・スカウト網・育成設備の強化要望': {
    en: 'Request upgrades to training/medical facilities, scouting, and academy',
    es: 'Solicitar mejoras médicas, de entrenamiento, ojeo y cantera'
  },
  '監督の意見': { en: 'Manager Input', es: 'Opinión Técnica' },
  '過密日程や離脱者への意見具申・ロッカールーム統制協議': {
    en: 'Raise issues on fixture congestion, injuries, and squad discipline',
    es: 'Reportar desgaste del calendario, bajas y disciplina del vestuario'
  },
  'フロント連絡窓口です。': {
    en: 'Front Office communications channel.',
    es: 'Canal de comunicación con la Directiva.'
  },
  '現在はフリーエージェント状態です。新しいクラブからの就任オファーをお待ちください。': {
    en: 'You are currently a free agent. Awaiting new managerial offers.',
    es: 'Actualmente estás libre. A la espera de nuevas ofertas de banquillo.'
  },
  '現在、給与圧迫要因となる余剰戦力は少なく、スカッドの費用対効果は良好です。': {
    en: 'There are currently few surplus high earners; squad wage efficiency is healthy.',
    es: 'Actualmente hay pocos descartes costosos; la eficiencia salarial es saludable.'
  },
  '移籍予算の10%（最大€2.0M）を週給予算枠へ再配分する': {
    en: 'Reallocate 10% of transfer budget (up to €2.0M) to weekly wage cap',
    es: 'Reasignar el 10% del presupuesto de fichajes (máx. €2.0M) al margen salarial'
  },
  '現在大きな疲労蓄積は見られませんが、過密日程時の計画的なローテーションはクラブ方針として推奨しています。': {
    en: 'No major fatigue buildup is detected right now, though planned rotation during congested weeks is recommended.',
    es: 'No se detecta fatiga crítica ahora mismo, aunque se recomienda rotación planificada en semanas exigentes.'
  },
  '現在U22のトップ登録選手が少ないため、下部組織や移籍市場からの若手確保をご検討ください。': {
    en: 'There are few registered U22 prospects in the first team; consider academy promotions or market scouting.',
    es: 'Hay pocos sub-22 en el primer equipo; considera ascensos de cantera o ojeo en el mercado.'
  },
  '現在、累積警告による出場停止直前の選手は見当たらず、チーム内の規律面は良好に保たれています。': {
    en: 'No players are currently close to suspension from yellow card accumulation; team discipline is strong.',
    es: 'Ningún jugador está al borde de suspensión por amarillas; la disciplina del equipo es sólida.'
  },
  '厳しい結果が続いておりますが、強化部・フロントも全面的にバックアップします。過密日程による疲労・負傷・戦術の噛み合わせを整理し、ホーム戦での堅実な勝ち点確保からリズムを取り戻しましょう。': {
    en: 'Results have been tough lately, but the Board and Sporting Dept. back you fully. Let’s manage fatigue, tighten tactics, and rebuild momentum starting at home.',
    es: 'Pese a la mala racha, la Directiva te respalda plenamente. Ajustemos cargas físicas y tácticas para recuperar sensaciones en casa.'
  },
  'スカウト網の重点ターゲット地域・年代の再設定を行う': {
    en: 'Realign scouting priority regions and target age profiles',
    es: 'Reajustar regiones prioritarias y edades objetivo del ojeo'
  },
  '中長期的なチーム強化に向けて、スカウトチームが重点的に調査すべきポジションと市場規模の優先順位を共有したい。': {
    en: 'I want to align scouting position priorities and market tiers for medium- to long-term squad building.',
    es: 'Quiero alinear las prioridades de posición y mercado del equipo de ojeo a medio y largo plazo.'
  },
  'トレーニング設備および分析・育成環境の拡充要望を取締役会のアジェンダに登録しました。収益と予算バランスを見極めながら、段階的な設備投資（パフォーマンス分析・ユース育成連携）を進めてまいります。': {
    en: 'We have added your request to upgrade training, analytics, and academy facilities to the Board agenda. Phased investments will proceed alongside budget checks.',
    es: 'Registramos en la agenda de la Directiva tu petición de mejorar entrenamiento, análisis y cantera de forma progresiva.'
  },
  '現時点での移籍予算残高・週給上限に対する余力・今期の財務バランスについて最新レポートを提出してほしい。': {
    en: 'Please submit an updated report on transfer budget remaining, wage cap headroom, and overall financial balance.',
    es: 'Solicito un informe actualizado del presupuesto de fichajes restante, margen salarial y balance financiero.'
  },
  '今後の補強計画および契約更改に向けて、クラブの給与構造と資金余力の見通しを確認したい。': {
    en: 'I want to review our wage structure and financial outlook ahead of upcoming signings and contract renewals.',
    es: 'Quiero revisar la estructura salarial y previsión financiera de cara a renovaciones y fichajes.'
  },
  'クラブの財政健全性を保ちつつ次の補強資金を確保するため、売却価値の高い控え選手や高給取りの整理方針を提案してほしい。': {
    en: 'Please propose sale candidates among valuable backups or high earners to maintain financial health and raise transfer funds.',
    es: 'Propongan posibles salidas de suplentes con valor o salarios altos para sanear cuentas y generar ingresos.'
  },
  '週給コストの見直しと移籍金回収の観点から、売却検討すべき対象リストを算出してほしい。': {
    en: 'Please generate a list of players to consider selling from a wage-reduction and fee-recovery standpoint.',
    es: 'Generen una lista de posibles ventas desde el punto de vista salarial y de ingresos por traspaso.'
  },
  '現在の契約期間構成と主力メンバーの市場価値推移について、強化部側の評価を共有してほしい。': {
    en: 'Please share the Sporting Department’s assessment of our current contract lengths and core player valuations.',
    es: 'Compartan la evaluación deportiva sobre duración de contratos y valoración de titulares.'
  },
  'チーム内のU23選手およびポジション適性成長が見込める若手について、起用価値が高い注目株を報告してほしい。': {
    en: 'Please report on our U23 players and young prospects showing strong positional adaptability and upside.',
    es: 'Informen sobre los sub-23 y jóvenes con mayor proyección y versatilidad posicional.'
  },
  '連戦による主力の疲労蓄積を抑えるため、メディカルスタッフの回復ケアとコンディション管理サポートを強化してほしい。': {
    en: 'Please reinforce medical recovery care and conditioning support to curb fatigue buildup across congested fixtures.',
    es: 'Refuercen la recuperación médica y el control físico para mitigar el desgaste de los titulares.'
  },
  '後半戦の怪我リスクを最小限に抑えるため、選手個別のフィジカルケアとローテーション指針についてフロント側の協力を得たい。': {
    en: 'I want front-office backing on individualized physical care and rotation guidelines to minimize second-half injury risks.',
    es: 'Necesito respaldo en el cuidado físico individual y pautas de rotación para reducir lesiones.'
  },
  '選手の怪我予防・成長速度・戦術浸透を高めるため、トレーニング設備とパフォーマンス分析班の拡充を検討してほしい。': {
    en: 'Please review expanding training facilities and performance analytics staff to reduce injuries and accelerate growth.',
    es: 'Valoren ampliar instalaciones de entrenamiento y análisis para prevenir lesiones y acelerar el desarrollo.'
  },
  'アカデミーからトップチームへの一貫育成体制を強化すべく、育成スタッフ・施設環境の改善要望を提出したい。': {
    en: 'I want to submit a proposal to upgrade academy coaching staff and youth facilities to strengthen our first-team pipeline.',
    es: 'Quiero proponer mejoras en el cuerpo técnico y las instalaciones de la cantera.'
  },
  '累積警告や出場停止リスクを抱える選手のマネジメント、およびチーム内の規律・不満の芽について最新状況を把握したい。': {
    en: 'I want an update on players near suspension thresholds as well as squad discipline and morale.',
    es: 'Quiero conocer la situación de jugadores apercibidos y el estado disciplinario del vestuario.'
  },
  '直近の成績低迷を受けて、ロッカールームの士気回復とフロントとの一枚岩のサポート体制を確認したい。': {
    en: 'Following recent poor results, I want to align with the front office on restoring dressing-room morale and unity.',
    es: 'Tras los últimos resultados adversos, quiero alinear medidas con la directiva para levantar el ánimo del vestuario.'
  },
  '現場指揮官として、現在のチーム編成と今後の強化プロセスに関する所感および要望をボードへ正式に伝達しておきたい。': {
    en: 'As manager, I wish to formally share my assessment and requests regarding current squad depth and recruitment planning.',
    es: 'Como entrenador, quiero trasladar formalmente a la Directiva mi valoración y peticiones sobre la planificación.'
  },
  'チームの長期的な競争力と選手コンディションを守るため、監督側から見た課題と優先対応事項を提案したい。': {
    en: 'I would like to submit managerial priorities to protect long-term competitiveness and player fitness.',
    es: 'Quiero presentar las prioridades técnicas para proteger la competitividad y el estado físico a largo plazo.'
  },
  '今シーズン以降の競争力維持に向けて、移籍市場での投資配分とターゲット層の方針を確認したい。': {
    en: 'I want to align transfer budget allocation and target age profiles to keep the squad competitive going forward.',
    es: 'Quiero definir la inversión en el mercado y el perfil de fichajes para mantener la competitividad.'
  },

  // Player DMs (all 6 topics + replies)
  '出場機会についてお話しさせてください': {
    en: 'Can we talk about my playing time?',
    es: '¿Podemos hablar sobre mis minutos?'
  },
  '次の数試合で必ずチャンスを与える': {
    en: 'Promise opportunities in the next few matches',
    es: 'Prometer minutos en los próximos partidos'
  },
  'トレーニングの取り組みは評価している。近い試合で必ず出場の機会を作るので準備しておいてくれ。': {
    en: 'I value your work in training. Be ready—you will get your chance in upcoming fixtures.',
    es: 'Valoro tu esfuerzo entrenando. Prepárate porque tendrás oportunidades muy pronto.'
  },
  '信頼度 +8 / 満足度 +12（直近起用への期待が高まる）': {
    en: 'Trust +8 / Satisfaction +12 (Expects upcoming minutes)',
    es: 'Confianza +8 / Satisfacción +12 (Espera minutos pronto)'
  },
  '戦術的バランスと競争の必要性を説く': {
    en: 'Explain tactical balance and squad competition',
    es: 'Explicar el equilibrio táctico y la competencia'
  },
  '今は相手との相性と戦術バランスを優先している。チーム内競争に勝てばポジションは戻ってくる。': {
    en: 'Right now selections reflect tactical matchups and balance. Win your battle in training and your place returns.',
    es: 'Las elecciones responden a ajustes tácticos. Gana el puesto en los entrenamientos y volverás al once.'
  },
  '信頼度 +2 / 誠実な対話として納得': {
    en: 'Trust +2 / Accepted as honest dialogue',
    es: 'Confianza +2 / Aceptado con madurez'
  },
  '出場機会のために移籍/レンタルも容認する': {
    en: 'Allow loan or transfer move for regular minutes',
    es: 'Permitir cesión o traspaso para buscar minutos'
  },
  '君のキャリアにとって試合に出ることが最優先なら、移籍リストやレンタルでの出場機会確保も検討しよう。': {
    en: 'If regular football is your priority, we can consider a loan or transfer listing.',
    es: 'Si jugar es tu prioridad, podemos buscar una cesión o salida.'
  },
  '信頼度 -3 / 本人をレンタル/移籍リスト候補に柔軟対応': {
    en: 'Trust -3 / Open to loan or transfer listing',
    es: 'Confianza -3 / Abierto a cesión o traspaso'
  },
  '今後の契約と来季の去就について': {
    en: 'Regarding my contract and future here',
    es: 'Sobre mi contrato y futuro en el club'
  },
  '契約延長を強く望んでいると伝える': {
    en: 'Express strong desire to extend contract',
    es: 'Expresar claro deseo de renovar'
  },
  '君はチームに不可欠な戦力だ。チームハブから正式な契約延長交渉を始めよう。': {
    en: 'You are vital to this squad. Let’s open formal renewal talks in Team Hub.',
    es: 'Eres pieza clave en el equipo. Iniciemos la renovación formal en Gestión del Equipo.'
  },
  '信頼度 +10 / 満足度 +10（契約交渉への好感度上昇）': {
    en: 'Trust +10 / Satisfaction +10 (Boosts renewal openness)',
    es: 'Confianza +10 / Satisfacción +10 (Mejora disposición a renovar)'
  },
  'シーズン成績を見て判断すると伝える': {
    en: 'Decide after evaluating season performance',
    es: 'Valorarlo según el rendimiento de la temporada'
  },
  'ピッチ上での結果を見てからクラブと条件を詰めたい。引き続き全力でプレーしてほしい。': {
    en: 'We will finalize terms with the club based on on-pitch form. Keep giving everything.',
    es: 'Definiremos las condiciones según tu rendimiento en el campo. Sigue dando el máximo.'
  },
  '信頼度 -2 / 現状維持': {
    en: 'Trust -2 / Status quo',
    es: 'Confianza -2 / Sin cambios'
  },
  '新たな挑戦（移籍）も尊重すると伝える': {
    en: 'Respect desire for a new challenge elsewhere',
    es: 'Respetar un posible nuevo reto fuera'
  },
  'もし他クラブでの新しい挑戦を望むなら、クラブとして柔軟にオファーを検討する。': {
    en: 'If you seek a new challenge elsewhere, the club will consider offers fairly.',
    es: 'Si buscas un nuevo reto, el club escuchará ofertas de forma justa.'
  },
  '移籍容認スタンス（移籍リスト連携可能）': {
    en: 'Open to departure (linked to transfer list)',
    es: 'Abierto a salida (lista de transferibles)'
  },
  '【再確認】約束いただいた昇給交渉の件について': {
    en: '[Follow-up] Regarding the promised wage review',
    es: '[Recordatorio] Sobre la revisión salarial prometida'
  },
  '改めて昇給交渉の場を設ける（14日以内）': {
    en: 'Schedule wage talks within 14 days',
    es: 'Programar negociación salarial en 14 días'
  },
  '対応が遅れてすまない。14日以内にチームハブで必ず条件を提示しよう。': {
    en: 'Apologies for the delay. I will make sure we present an offer in Team Hub within 14 days.',
    es: 'Disculpa la demora. Presentaremos una oferta en Gestión del Equipo antes de 14 días.'
  },
  '再要求中へ更新 / 期限を14日間再設定（未履行で破談）': {
    en: 'Re-demanding · 14-day final deadline reset',
    es: 'Nueva exigencia · Plazo final de 14 días'
  },
  '今回は条件見送りをはっきり伝える': {
    en: 'Decline wage raise at this time',
    es: 'Rechazar la subida salarial por ahora'
  },
  '現在のクラブ予算状況では要望額の提示は難しい。今回は見送らせてほしい。': {
    en: 'Given our current wage budget, we cannot meet your request right now.',
    es: 'Con el presupuesto actual no podemos asumir esas cifras por ahora.'
  },
  '信頼度 -10 / 満足度 -14（昇給約束を拒否済みへ更新）': {
    en: 'Trust -10 / Satisfaction -14 (Promise marked rejected)',
    es: 'Confianza -10 / Satisfacción -14 (Promesa rechazada)'
  },
  '現在の年俸・契約条件の見直しのお願い': {
    en: 'Request to review current wage & contract terms',
    es: 'Solicitud para revisar salario y contrato'
  },
  'チームハブで昇給交渉を行うと約束する': {
    en: 'Promise wage negotiations via Team Hub',
    es: 'Prometer revisión salarial en Gestión del Equipo'
  },
  '貢献度に見合う条件を検討する価値がある。近日中にチームハブで条件を見直そう。': {
    en: 'Your contribution merits a review. We will discuss improved terms in Team Hub soon.',
    es: 'Tu rendimiento merece una revisión. Hablaremos de mejoras pronto en Gestión del Equipo.'
  },
  '信頼度 +5 / 満足度 +8（21日以内にチームハブで昇給交渉を実施）': {
    en: 'Trust +5 / Satisfaction +8 (Complete review in Team Hub within 21 days)',
    es: 'Confianza +5 / Satisfacción +8 (Negociar en 21 días)'
  },
  'クラブの給与枠の制約を丁寧に説明する': {
    en: 'Explain club wage-structure limits',
    es: 'Explicar los límites salariales del club'
  },
  '評価はしているが今はクラブ全体の給与バランスを守る必要がある。活躍を続ければ必ず考慮する。': {
    en: 'We rate you highly, but must protect our overall wage structure for now. Keep performing and we will revisit this.',
    es: 'Te valoramos mucho, pero ahora debemos cuidar el equilibrio salarial. Si mantienes el nivel, lo revisaremos.'
  },
  '成長のためのレンタル移籍について相談': {
    en: 'Requesting a loan move for development',
    es: 'Consulta sobre cesión para crecer'
  },
  'レンタルリストへ登録し実戦機会を探す': {
    en: 'Place on loan list for match experience',
    es: 'Incluir en lista de cedibles para sumar minutos'
  },
  '試合経験を積むことは成長に不可欠だ。レンタルで成長できるクラブを探そう。': {
    en: 'Match minutes are crucial for your growth. Let’s find a strong loan destination.',
    es: 'Tener minutos es vital para crecer. Busquemos una buena cesión.'
  },
  '信頼度 +4 / レンタルリスト登録': {
    en: 'Trust +4 / Added to Loan List',
    es: 'Confianza +4 / Añadido a lista de cedibles'
  },
  'チームに残してカップ戦や交代で起用すると伝える': {
    en: 'Keep in squad for cup games & sub appearances',
    es: 'Quedarse para copas y rotaciones'
  },
  '過密日程の中で必ず君の力が必要になる。チームに残ってアピールを続けてくれ。': {
    en: 'We will need you during fixture congestion. Stay and keep pushing for minutes.',
    es: 'Te necesitaremos con el calendario tan cargado. Quédate y sigue compitiendo.'
  },
  '信頼度 +3 / チーム残留': {
    en: 'Trust +3 / Remains in Squad',
    es: 'Confianza +3 / Permanece en el club'
  },
  '移籍について前向きに検討させてほしい': {
    en: 'Requesting permission to explore a transfer',
    es: 'Solicito permiso para estudiar un traspaso'
  },
  '監督、率直にお伝えします。現在の自分の状況や起用バランスを踏まえると、他クラブで新たな環境を求めるべき時期ではないかと考えています。移籍市場での動きを容認していただけますか？': {
    en: 'Boss, to be honest, given my current role and playing time, I feel it may be time for a fresh challenge elsewhere. Would you allow me to explore a move?',
    es: 'Míster, siendo honesto, dada mi situación y minutos actuales creo que es momento de buscar nuevos retos. ¿Permitiría escuchar ofertas?'
  },
  '移籍を容認し移籍リストへ登録する': {
    en: 'Approve move & place on Transfer List',
    es: 'Aceptar salida y poner en transferibles'
  },
  '希望は理解した。双方にとって良い条件が届けば移籍を前向きに進めよう。': {
    en: 'I understand your wish. If a suitable bid arrives for both sides, we will facilitate a move.',
    es: 'Entiendo tu postura. Si llega una buena oferta para ambas partes, facilitaremos la salida.'
  },
  '信頼度 +5 / 満足度 +6': {
    en: 'Trust +5 / Satisfaction +6',
    es: 'Confianza +5 / Satisfacción +6'
  },
  'チームに不可欠だと説得し慰留する': {
    en: 'Convince to stay as a key squad member',
    es: 'Convencer de quedarse como pieza importante'
  },
  '簡単には手放せない。今後の起用と対話を通じて信頼関係を取り戻したい。': {
    en: 'We cannot let you go easily. Let’s rebuild trust through communication and upcoming minutes.',
    es: 'No podemos dejarte salir así. Recuperemos la confianza con diálogo y minutos.'
  },
  'チーム内の序列・役割設定について': {
    en: 'Regarding my squad role & hierarchy',
    es: 'Sobre mi rol en la plantilla'
  },
  'チームハブで役割の見直しを検討する': {
    en: 'Review squad role in Team Hub',
    es: 'Revisar rol en Gestión del Equipo'
  },
  '実力は認めている。チームハブで役割と契約条件のバランスを見直そう。': {
    en: 'Your ability is clear. Let’s review your squad role and contract in Team Hub.',
    es: 'Reconozco tu nivel. Revisemos tu rol y contrato en Gestión del Equipo.'
  },
  '信頼度 +6 / 満足度 +8': {
    en: 'Trust +6 / Satisfaction +8',
    es: 'Confianza +6 / Satisfacción +8'
  },
  '現状の役割でプロとしての貢献を求める': {
    en: 'Ask for professionalism in current squad role',
    es: 'Pedir profesionalidad en el rol actual'
  },
  'チーム全体のバランス上の判断だ。どの役割でも結果を出し続けてほしい。': {
    en: 'This reflects overall squad balance. Stay professional and deliver whenever called upon.',
    es: 'Es una decisión por el equilibrio del grupo. Sigue rindiendo en el rol asignado.'
  },
  '再要求された昇給見直しを見送り（約束拒否）': {
    en: 'Re-demanded wage review declined (Promise rejected)',
    es: 'Revisión salarial reexigida rechazada'
  },

  // Scout Regions & Reports
  '青森県 (青森山田高校・東北)': { en: 'Aomori Pref. (Aomori Yamada / Tohoku)', es: 'Pref. de Aomori (Aomori Yamada / Tohoku)' },
  'フィジカル・球際の強度・規律ある守備組織に長けた全国屈指の超名門エリア': {
    en: 'Powerhouse region renowned for physicality, fierce duels, and disciplined defensive organization.',
    es: 'Región prestigiosa conocida por su físico, intensidad en duelos y rigor defensivo.'
  },
  'フィジカル・守備意識・メンタルタフネス': { en: 'Physicality · Defensive Awareness · Mental Toughness', es: 'Físico · Rigor Defensivo · Mentalidad' },
  '千葉県 (市立船橋高校・流経大柏)': { en: 'Chiba Pref. (Ichiritsu Funabashi / Ryukei Kashiwa)', es: 'Pref. de Chiba (Funabashi / Ryukei Kashiwa)' },
  '激しいハイプレスと強度の高い攻守の切り替えを誇る激戦区': {
    en: 'Ultra-competitive hub famous for relentless high pressing and rapid transitions.',
    es: 'Zona muy competitiva famosa por su presión alta e intensidad en transiciones.'
  },
  'スタミナ・プレッシング・ハードワーク': { en: 'Stamina · Pressing · Hard Work', es: 'Resistencia · Presión · Sacrificio' },
  '静岡県 (静岡学園高校・藤枝東)': { en: 'Shizuoka Pref. (Shizuoka Gakuen / Fujieda Higashi)', es: 'Pref. de Shizuoka (Shizuoka Gakuen / Fujieda)' },
  '王国・静岡の伝統を受け継ぐ、圧倒的な個人技とドリブル突破の宝庫': {
    en: 'Football heartland producing dazzling individual skill and fearless 1v1 dribblers.',
    es: 'Cuna futbolística tradicional llena de talento técnico y regateadores desequilibrantes.'
  },
  'テクニック・ドリブル・創造性': { en: 'Technique · Dribbling · Creativity', es: 'Técnica · Regate · Creatividad' },
  '熊本県・九州 (大津高校・神村学園)': { en: 'Kumamoto & Kyushu (Ozu / Kamimura Gakuen)', es: 'Kumamoto y Kyushu (Ozu / Kamimura)' },
  '近代フットボールの戦術眼と大型ストライカー・ゲームメーカーを多数輩出': {
    en: 'Modern tactical hub producing tall clinical strikers and sharp playmakers.',
    es: 'Fábrica moderna de delanteros potentes y mediapuntas con visión táctica.'
  },
  'パスセンス・戦術理解・得点感覚': { en: 'Passing · Tactical IQ · Goal Instinct', es: 'Pase · Lectura Táctica · Gol' },
  '東京都・関東 (帝京・成立学園・国学院久我山)': { en: 'Tokyo & Kanto (Teikyo / Seiritsu / Kugayama)', es: 'Tokio y Kanto (Teikyo / Seiritsu / Kugayama)' },
  '洗練されたポゼッションと密集地帯での打開力を持つ逸材が集う首都圏': {
    en: 'Metropolitan region rich in polished possession specialists adept in tight spaces.',
    es: 'Región metropolitana con jugadores técnicos hábiles en espacios reducidos.'
  },
  'パス・アジリティ・インテリジェンス': { en: 'Passing · Agility · Intelligence', es: 'Pase · Agilidad · Inteligencia' },
  '大阪府・関西 (興國高校・履正社・阪南大高)': { en: 'Osaka & Kansai (Kokoku / Riseisha / Hannan)', es: 'Osaka y Kansai (Kokoku / Riseisha / Hannan)' },
  '南米直伝のボールマスタリーと圧倒的なイマジネーションを持つ異能集団': {
    en: 'Creative stronghold blending South American ball mastery with bold imagination.',
    es: 'Polo creativo que combina dominio del balón sudamericano con gran imaginación.'
  },
  'スキルフル・フェイント・チャンスメイク': { en: 'Flair · Feints · Chance Creation', es: 'Habilidad · Regate · Creación' },
  '南米ブラジル (サントス・サンパウロ ユース)': { en: 'Brazil (Santos & São Paulo Youth)', es: 'Brasil (Canteras Santos y São Paulo)' },
  'ジンガの血を受け継ぐ天性のドリブラーとストライカーの原石': {
    en: 'Natural-born dribblers and explosive attacking prodigies steeped in Ginga flair.',
    es: 'Regateadores natos y atacantes explosivos con esencia Ginga.'
  },
  '超絶技巧・爆発的スピード・アクロバティック': { en: 'Elite Flair · Explosive Pace · Acrobatics', es: 'Técnica Pura · Explosividad · Acrobacia' },
  '南米アルゼンチン (ブエノスアイレス・ロサリオ)': { en: 'Argentina (Buenos Aires & Rosario)', es: 'Argentina (Buenos Aires y Rosario)' },
  '勝利への執念、高い戦術IQ、ピッチ上の軍師たるパサー': {
    en: 'Fierce competitive drive, elite tactical IQ, and natural playmakers.',
    es: 'Mentalidad ganadora feroz, gran inteligencia táctica y pasadores natos.'
  },
  'リーダーシップ・ビジョン・勝負強さ': { en: 'Leadership · Vision · Clutch Mentality', es: 'Liderazgo · Visión · Carácter' },
  '西欧フランス (イル＝ド＝フランス・クレールフォンテーヌ)': { en: 'France (Île-de-France & Clairefontaine)', es: 'Francia (Île-de-France y Clairefontaine)' },
  '世界一のタレント輩出率を誇るパリ近郊。圧倒的身体能力と近代適性': {
    en: 'Parisian talent factory blending elite athleticism with modern tactical readiness.',
    es: 'Fábrica parisina de talento mundial con potencia física y perfil moderno.'
  },
  'スピード・デュエル勝率・現代的アスリート': { en: 'Pace · Duel Dominance · Modern Athlete', es: 'Velocidad · Duelos · Atleta Moderno' },
  '西欧スペイン (カタルーニャ・バスク・アンダルシア)': { en: 'Spain (Catalonia, Basque Country & Andalusia)', es: 'España (Cataluña, País Vasco y Andalucía)' },
  'ポジショナルプレーと至高のワンタッチパスを体得したアカデミー生': {
    en: 'Academy graduates schooled in positional play and crisp one-touch passing.',
    es: 'Canteranos formados en el juego de posición y toque de primera.'
  },
  'ポゼッション・ポジショニング・判断スピード': { en: 'Possession · Positioning · Decision Speed', es: 'Posesión · Posicionamiento · Rapidez Mental' },
  '西欧ドイツ (ルール地方・バイエルン)': { en: 'Germany (Ruhr & Bavaria)', es: 'Alemania (Cuenca del Ruhr y Baviera)' },
  'ゲーゲンプレスへの適性とダイナミックな推進力を備えた近代型タレント': {
    en: 'Dynamic modern prospects forged for Gegenpressing and vertical transitions.',
    es: 'Jóvenes modernos preparados para el Gegenpressing y juego vertical.'
  },
  '走力・攻守切り替え・フィジカルバランス': { en: 'Workrate · Transitions · Physical Balance', es: 'Despliegue · Transiciones · Equilibrio Físico' },
  'アフリカ (ナイジェリア・セネガル・ガーナ)': { en: 'West Africa (Nigeria, Senegal & Ghana)', es: 'África Occidental (Nigeria, Senegal y Ghana)' },
  '驚異的なストライドと跳躍力、枠にとらわれないダイナミックなプレー': {
    en: 'Explosive stride, aerial leap, and fearless dynamic athleticism.',
    es: 'Zancada poderosa, salto imponente y fútbol dinámico sin complejos.'
  },
  '最高速・ジャンプ・無尽蔵のスタミナ': { en: 'Top Speed · Jumping · Endless Stamina', es: 'Velocidad Punta · Salto · Resistencia' },
  '【現地スカウト総括：S++級・歴史的怪物】「信じられない逸材です。同年代を完全に圧倒しており、すでに世界のトップメガクラブの主力を張れる超次元の技術・フィジカル・得点感覚を備えています。逃せば100%後悔します。」': {
    en: '[Scout Summary: S++ Generational Prodigy] "An unbelievable talent dominating every peer. Already possesses world-class technique, athleticism, and finishing. Do not miss this signing!"',
    es: '[Ojeador: Talento Histórico S++] "Un prodigio generacional que domina su categoría. Ya tiene nivel técnico, físico y gol de élite mundial. ¡No podemos dejarlo escapar!"'
  },
  '2種登録契約': { en: 'Type-2 Youth Registration', es: 'Inscripción Juvenil Tipo 2' },
  'スカウト発掘・プロ契約': { en: 'Scouted Pro Contract', es: 'Contrato Profesional por Ojeo' },
  '提携高校': { en: 'Partner High School', es: 'Instituto Asociado' },

  // Club Vision static strings
  '結果即時要求': { en: 'Demanding Results', es: 'Exigencia Inmediata' },
  '忍耐強い': { en: 'Patient', es: 'Paciente' },
  '【今季至上命題】2部リーグ優勝または自動昇格枠の獲得（1年での1部復帰）': {
    en: '[Year 1 Mandate] Win 2nd Division or clinch automatic promotion in Year 1',
    es: '[Objetivo Año 1] Ganar la 2.ª división o lograr ascenso directo este año'
  },
  '【2年目】1部リーグ残留および中位定着（勝ち点42以上）': {
    en: '[Year 2] Secure top-flight survival and mid-table consolidation (42+ pts)',
    es: '[Año 2] Asegurar permanencia en Primera y consolidarse (42+ pts)'
  },
  '【3〜5年後】1部上位進出（トップ8定着）および国内カップ戦タイトル挑戦': {
    en: '[Years 3–5] Establish top-8 finish and challenge for domestic cups',
    es: '[Años 3-5] Consolidar Top 8 en Primera y competir por la copa nacional'
  },
  '昇格を即座に引き寄せる即戦力補強を最優先。若手育成とベテランの融合。': {
    en: 'Prioritize immediate-impact signings to secure promotion, blending veterans and youth.',
    es: 'Priorizar fichajes de impacto inmediato para ascender, mezclando experiencia y juventud.'
  },
  '2部リーグ2位以内': { en: 'Top 2 in 2nd Division', es: 'Top 2 en 2.ª División' },
  '天皇杯/国内カップ戦で1部クラブとの対戦を制し、クラブの知名度を高める。': {
    en: 'Defeat top-flight clubs in the domestic cup to raise club stature.',
    es: 'Eliminar clubes de Primera en la copa nacional para ganar prestigio.'
  },
  '国内カップ戦ベスト16進出': { en: 'Reach Domestic Cup Round of 16', es: 'Octavos en Copa Nacional' },
  '昇格後の過酷なトップリーグで残留争いを回避し、15位以上でシーズンを終える。': {
    en: 'Avoid relegation battles after promotion and finish 15th or higher.',
    es: 'Evitar apuros tras ascender y terminar 15.º o mejor.'
  },
  '1部リーグ15位以上': { en: '15th or Higher in 1st Division', es: '15.º o mejor en Primera' },
  '補強資金を再投資し、1部で安定してトップ10を争える戦力基盤を確立する。': {
    en: 'Reinvest funds to build a squad capable of competing reliably for the Top 10.',
    es: 'Reinvertir para consolidar una plantilla estable en el Top 10.'
  },
  '1部リーグ上位10位以内': { en: 'Top 10 in 1st Division', es: 'Top 10 en Primera' },
  '【今季至上命題】2部上位進出（昇格プレーオフ圏内または1桁順位確保）': {
    en: '[Year 1 Mandate] Push for upper 2nd-division finish (Play-off zone or Top 10)',
    es: '[Objetivo Año 1] Pelear por zona alta de 2.ª división (Play-off o Top 10)'
  },
  '【2〜3年以内】戦力を整え、悲願の1部リーグ昇格を果たす': {
    en: '[Years 2–3] Strengthen squad and achieve promotion to the 1st Division',
    es: '[Años 2-3] Reforzar la plantilla y lograr el ansiado ascenso a Primera'
  },
  '【4〜5年後】1部に定着し、下位に沈まない持続可能なスカッドを構築': {
    en: '[Years 4–5] Establish top-flight stability with a sustainable squad',
    es: '[Años 4-5] Consolidarse en Primera con una plantilla sostenible'
  },
  '若手有望株のスカウティングと育成型レンタルを積極活用。身の丈に合った健全経営。': {
    en: 'Focus on youth scouting and smart loan deals within sustainable finances.',
    es: 'Apostar por ojeo juvenil y cesiones inteligentes con gestión sostenible.'
  },
  '厳しい2部リーグで粘り強く戦い、6位以内の昇格プレーオフ圏を争う。': {
    en: 'Compete consistently across a tough division and battle for top-6 play-off spots.',
    es: 'Competir con regularidad y pelear entre los 6 primeros por el play-off.'
  },
  '2部リーグ6位以内': { en: 'Top 6 in 2nd Division', es: 'Top 6 en 2.ª División' },
  '戦術の浸透と選手育成を進め、来季以降の1部昇格を掴み取る。': {
    en: 'Embed tactics and develop young talent to clinch promotion next season.',
    es: 'Asentar la táctica y desarrollar jóvenes para ascender la próxima campaña.'
  },
  '1部昇格枠の獲得': { en: 'Win Promotion Spot', es: 'Conseguir plaza de ascenso' },
  '移籍収支を黒字に保ちながら、アカデミーからトップ昇格選手を輩出する。': {
    en: 'Maintain positive net transfer balance while promoting academy graduates.',
    es: 'Mantener balance positivo en fichajes y promover canteranos.'
  },
  '年間予算維持と若手育成枠確立': { en: 'Maintain Budget & Promote Youth', es: 'Equilibrio Financiero y Cantera' },
  '【今季至上命題】J1リーグ優勝および天皇杯・ルヴァンカップ制覇の国内タイトル奪還': {
    en: '[Year 1 Mandate] Win J1 League and challenge for Emperor’s Cup & Levain Cup',
    es: '[Objetivo Año 1] Ganar la J1 League y pelear las copas nacionales'
  },
  '【2年目】ACLエリート（アジア最高峰）でのタイトル獲得および連覇体制': {
    en: '[Year 2] Win the AFC Champions League Elite and build a dynasty',
    es: '[Año 2] Conquistar la ACL Elite y mantener la hegemonía'
  },
  '【3〜5年後】クラブワールドカップでの世界強豪との対峙、アジアの盟主確立': {
    en: '[Years 3–5] Challenge global giants at Club World Cup as Asia’s powerhouse',
    es: '[Años 3-5] Competir en el Mundial de Clubes como potencia asiática'
  },
  '【今季至上命題】国内リーグ制覇およびUEFAチャンピオンズリーグ（CL）ベスト8以上': {
    en: '[Year 1 Mandate] Win the Domestic League Title & reach UCL Quarter-Finals+',
    es: '[Objetivo Año 1] Ganar la Liga Nacional y alcanzar Cuartos de UCL o más'
  },
  '【2年目】欧州CL決勝進出および国内カップ戦を含む複数タイトル（トレブル）挑戦': {
    en: '[Year 2] Reach the UEFA Champions League Final & challenge for a Treble',
    es: '[Año 2] Alcanzar la final de UCL y pelear por el triplete'
  },
  '【3〜5年後】欧州の覇権を握る黄金期・世界No.1フットボールブランドの継続': {
    en: '[Years 3–5] Forge a European golden era as the world’s premier football club',
    es: '[Años 3-5] Consolidar una era dorada europea como club referente mundial'
  },
  '世界基準のトップタレントおよびワールドクラスの即戦力を獲得。勝利を最優先。': {
    en: 'Acquire world-class talent and proven superstars; winning is everything.',
    es: 'Incorporar talento de talla mundial y estrellas consagradas; ganar es prioritario.'
  },
  'シーズンを通じて首位争いを主導し、リーグタイトルを獲得する。': {
    en: 'Lead the title race throughout the campaign and lift the league trophy.',
    es: 'Liderar la carrera por el título todo el curso y ganar la liga.'
  },
  'リーグ1位 (優勝)': { en: '1st Place (Champions)', es: '1.º puesto (Campeón)' },
  'J1トップ3または天皇杯優勝により来季ACLE出場枠を獲得する。': {
    en: 'Secure next season’s ACLE berth via J1 Top 3 or Emperor’s Cup triumph.',
    es: 'Lograr plaza ACLE mediante Top 3 en J1 o Copa del Emperador.'
  },
  'CLノックアウトステージで勝ち上がり、ベスト8以上へ進出する。': {
    en: 'Advance through the UCL knockout rounds to the Quarter-Finals or better.',
    es: 'Avanzar en eliminatorias de UCL hasta Cuartos de Final o más.'
  },
  '欧州CLベスト8以上': { en: 'UCL Quarter-Finals+', es: 'Cuartos de UCL o más' },
  'ACLE出場権獲得': { en: 'ACL Elite Qualification', es: 'Clasificación a ACL Elite' },
  '国内カップ戦（天皇杯/FA Cup等）とリーグ戦の両立を果たし、複数タイトルを掲げる。': {
    en: 'Balance league and domestic cup campaigns to lift multiple major trophies.',
    es: 'Compaginar liga y copa nacional para levantar múltiples títulos.'
  },
  'シーズン2冠以上の達成': { en: 'Win 2+ Trophies in a Season', es: 'Ganar 2+ títulos en una temporada' },
  '【今季至上命題】J1上位3位以内（ACL出場権獲得圏内）および国内カップ戦戴冠': {
    en: '[Year 1 Mandate] J1 Top 3 finish (ACL spot) & domestic cup silverware',
    es: '[Objetivo Año 1] Top 3 en J1 (plaza ACL) y título copero'
  },
  '【2年目】J1リーグ優勝争いへの本格参入とアジア大会での経験蓄積': {
    en: '[Year 2] Enter the J1 title race and gain continental experience',
    es: '[Año 2] Entrar en la lucha por la J1 y sumar experiencia continental'
  },
  '【3〜5年後】J1チャンピオンおよび毎年アジアに挑む常勝クラブへの進化': {
    en: '[Years 3–5] Evolve into J1 champions and perennial Asian contenders',
    es: '[Años 3-5] Convertirse en campeón de J1 y candidato habitual en Asia'
  },
  '【今季至上命題】リーグ上位4位以内（UEFAチャンピオンズリーグ出場権獲得）': {
    en: '[Year 1 Mandate] Finish League Top 4 (UEFA Champions League Qualification)',
    es: '[Objetivo Año 1] Terminar Top 4 en liga (clasificación UEFA Champions League)'
  },
  '【2年目】CL本戦でのノックアウトステージ進出および国内カップ戦優勝': {
    en: '[Year 2] Reach the UCL Knockout Stage & win the Domestic Cup',
    es: '[Año 2] Alcanzar octavos de UCL y ganar la copa nacional'
  },
  '【3〜5年後】国内外で優勝を争うタイトルコンテンダーへの定着': {
    en: '[Years 3–5] Establish club as a consistent domestic & European title contender',
    es: '[Años 3-5] Consolidar al club como aspirante habitual a títulos'
  },
  '費用対効果の高い実力派と、将来高く売却可能な若手有望株をバランスよく獲得。': {
    en: 'Blend high-value proven performers with high-upside young talents.',
    es: 'Combinar jugadores rentables contrastados con jóvenes con gran proyección.'
  },
  '上位集団に食らいつき、欧州最高峰またはアジア最高峰の出場権を確定させる。': {
    en: 'Stay with the leading pack and lock in qualification for the top continental stage.',
    es: 'Mantener el ritmo de cabeza y asegurar plaza en el máximo torneo continental.'
  },
  'J1リーグ3位以内': { en: 'Top 3 in J1 League', es: 'Top 3 en J1 League' },
  'リーグ4位以内': { en: 'Top 4 in League', es: 'Top 4 en Liga' },
  'トーナメント大会で勝負強さを発揮し、サポーターに銀杯をもたらす。': {
    en: 'Show knockout resilience and bring cup silverware to the supporters.',
    es: 'Mostrar solidez en eliminatorias y dar un título copero a la afición.'
  },
  '国内カップ戦優勝': { en: 'Win Domestic Cup', es: 'Ganar Copa Nacional' },
  '首位と僅差の優勝争いを展開し、クラブ史上最高位を狙う。': {
    en: 'Push right alongside the leaders in a genuine league title challenge.',
    es: 'Pelear mano a mano con el líder por el título de liga.'
  },
  'リーグ2位以内': { en: 'Top 2 in League', es: 'Top 2 en Liga' },
  '【今季至上命題】1部リーグ確実な残留および1桁順位（中位以上）の達成': {
    en: '[Year 1 Mandate] Secure top-flight survival and aim for top-10 safety',
    es: '[Objetivo Año 1] Asegurar la permanencia y pelear la mitad superior'
  },
  '【2年目】中位での安定と、国内カップ戦での上位進出（ベスト4以上）': {
    en: '[Year 2] Mid-table stability & Domestic Cup Semi-Final run',
    es: '[Año 2] Estabilidad en media tabla y Semifinales en Copa'
  },
  '【3〜5年後】欧州大会（EL/ECL）またはACL出場圏内（トップ6）への挑戦': {
    en: '[Years 3–5] Push for Top 6 and continental qualification (UEL/UECL/ACL)',
    es: '[Años 3-5] Pelear por el Top 6 y clasificación continental'
  },
  '移籍金ゼロのフリー選手や期限付きレンタルを巧みに活用。給与総額の厳格管理。': {
    en: 'Leverage free agents and smart loan moves while keeping strict wage discipline.',
    es: 'Aprovechar agentes libres y cesiones inteligentes con estricto control salarial.'
  },
  '降格圏から距離を置き、勝ち点40以上を早期に積み上げて残留を果たす。': {
    en: 'Stay clear of the relegation zone and reach 40+ points early to secure safety.',
    es: 'Alejarse del descenso y alcanzar cuanto antes los 40 puntos.'
  },
  '1部リーグ14位以上': { en: '14th or Higher in 1st Division', es: '14.º o mejor en Primera' },
  '格下からの取りこぼしを減らし、安定した順位を確保する。': {
    en: 'Eliminate slips against lower sides and lock down a solid top-half finish.',
    es: 'Minimizar tropiezos ante rivales menores y asegurar un puesto tranquilo.'
  },
  '1部リーグ10位以内': { en: 'Top 10 in 1st Division', es: 'Top 10 en Primera' },
  'カップ戦ベスト4以上の快進撃': { en: 'Domestic Cup Semi-Final Run', es: 'Alcanzar Semifinales de Copa' },
  '一発勝負のカップ戦でジャイアントキリングを起こし、国立競技場/ウェンブリー等の大舞台に立つ。': {
    en: 'Pull off cup upsets and reach iconic semi-final stages like Wembley or Tokyo National.',
    es: 'Dar la sorpresa en copa y alcanzar grandes escenarios como semifinalista.'
  },
  '国内カップ戦ベスト4進出': { en: 'Reach Domestic Cup Semi-Finals', es: 'Semifinales en Copa Nacional' },

  // Pre-Season Tournament Labels & Host Countries
  '国内': { en: 'Domestic', es: 'Nacional' },
  '日本（静岡・宮崎）': { en: 'Japan (Shizuoka & Miyazaki)', es: 'Japón (Shizuoka y Miyazaki)' },
  '国内リーグでの戦術成熟と新戦力テストを目的とした伝統のプレシーズン大会へ正式招待': {
    en: 'Invited to the traditional domestic pre-season cup to sharpen tactics and test new signings.',
    es: 'Invitación al torneo nacional de pretemporada para ajustar tácticas y probar fichajes.'
  },
  '参加8クラブ（2グループ×4チーム・各3試合＋優勝決定決勝）': {
    en: '8 Clubs (2 Groups × 4 Teams · 3 matches each + Final)',
    es: '8 Clubes (2 Grupos × 4 · 3 partidos + Final)'
  },
  'アジア・環太平洋': { en: 'Asia-Pacific', es: 'Asia-Pacífico' },
  '日本・韓国': { en: 'Japan & South Korea', es: 'Japón y Corea del Sur' },
  'クラブの成長実績が評価され、日韓・環太平洋の有力クラブが集う招待大会へ選出': {
    en: 'Selected for the Asia-Pacific invitational tournament featuring leading regional clubs.',
    es: 'Seleccionado para el torneo Asia-Pacífico junto a destacados clubes regionales.'
  },
  '参加8クラブ（グループ首位のみ決勝進出）': {
    en: '8 Clubs (Group winners advance to Final)',
    es: '8 Clubes (Solo campeones de grupo pasan a la Final)'
  },
  '国際': { en: 'International', es: 'Internacional' },
  '日本（東京・横浜）': { en: 'Japan (Tokyo & Yokohama)', es: 'Japón (Tokio y Yokohama)' },
  '欧州・国際強豪との実戦機会を提供する特別招待枠として組織委員会からオファー': {
    en: 'Special invitation offering competitive friendlies against visiting European & global sides.',
    es: 'Invitación especial para enfrentarse a clubes internacionales y europeos.'
  },
  '参加8クラブ（7月15日締切・優勝賞金大型ボーナス）': {
    en: '8 Clubs (Jul 15 Deadline · Major Champion Bonus)',
    es: '8 Clubes (Cierre 15 jul · Gran Premio)'
  },
  '日本・国際': { en: 'Japan · International', es: 'Japón · Internacional' },
  '日本（東京・大阪）': { en: 'Japan (Tokyo & Osaka)', es: 'Japón (Tokio y Osaka)' },
  'Jリーグを代表する有力クラブとして国際招待シリーズのメインクラブに選出': {
    en: 'Selected as a headline J.League representative for the international summer series.',
    es: 'Elegido como club referente de la J.League para la serie internacional.'
  },
  '参加8クラブ（グループ3試合制＋一発決勝）': {
    en: '8 Clubs (3 Group Matches + One-off Final)',
    es: '8 Clubes (3 partidos de grupo + Final única)'
  },
  'アジア': { en: 'Asia', es: 'Asia' },
  'シンガポール・東京': { en: 'Singapore & Tokyo', es: 'Singapur y Tokio' },
  '昨季の成績とクラブブランド力を高く評価され、アジア王者決定プレ大会へ招待': {
    en: 'Invited to the Asian Summer Cup in recognition of last season’s form and brand appeal.',
    es: 'Invitado a la Copa de Verano Asiática por rendimiento y prestigio.'
  },
  '参加8クラブ（各グループ1位のみ決勝進出）': {
    en: '8 Clubs (Only 1st place per group advances)',
    es: '8 Clubes (Solo 1.º de cada grupo avanza)'
  },
  '欧州・北米遠征': { en: 'Europe & North America Tour', es: 'Gira Europa y Norteamérica' },
  'ドイツ・アメリカ合衆国': { en: 'Germany & USA', es: 'Alemania y EE. UU.' },
  '世界トップクラブが参戦するプレミアム夏期ツアーへの特別参戦権を獲得': {
    en: 'Awarded a prestigious berth in the global summer champions tour alongside top clubs.',
    es: 'Plaza exclusiva en la gira internacional junto a clubes de élite mundial.'
  },
  '参加8クラブ（7月15日締切・最高額賞金ツアー）': {
    en: '8 Clubs (Jul 15 Deadline · Highest Prize Pool)',
    es: '8 Clubes (Cierre 15 jul · Mayor Bolsa de Premios)'
  },
  '欧州': { en: 'Europe', es: 'Europa' },
  'オーストリア・スイス': { en: 'Austria & Switzerland', es: 'Austria y Suiza' },
  '堅実なチーム作りと育成姿勢が評価され、アルプス地域の夏季キャンプ大会へ招待': {
    en: 'Invited to the Alpine summer camp tournament in recognition of steady club progress.',
    es: 'Invitado al torneo veraniego alpino por la solidez del proyecto.'
  },
  '参加8クラブ（2グループ×4チーム・各3試合＋決勝）': {
    en: '8 Clubs (2 Groups × 4 · 3 Matches + Final)',
    es: '8 Clubes (2 Grupos × 4 · 3 Partidos + Final)'
  },
  'スペイン・ポルトガル': { en: 'Spain & Portugal', es: 'España y Portugal' },
  '新シーズンの上位躍進候補として、欧州各リーグの実力クラブが集う招待杯へ選出': {
    en: 'Selected as a rising European contender for the Iberian summer invitational.',
    es: 'Seleccionado como candidato emergente europeo para el torneo ibérico.'
  },
  '参加8クラブ（グループ1位のみ決勝進出）': {
    en: '8 Clubs (Only Group winners reach Final)',
    es: '8 Clubes (Solo 1.º de grupo pasa a la Final)'
  },
  'アジア遠征': { en: 'Asia Tour', es: 'Gira por Asia' },
  'アジア市場拡大プロジェクトの招待クラブとして大型商業ツアーへの参加要請を受領': {
    en: 'Invited on a lucrative commercial tour across Asia to grow global supporter reach.',
    es: 'Invitación a una gira comercial por Asia para expandir la marca del club.'
  },
  '参加8クラブ（7月15日締切・国際プロモーション報酬付き）': {
    en: '8 Clubs (Jul 15 Deadline · Commercial Tour Bonus)',
    es: '8 Clubes (Cierre 15 jul · Bono Promocional)'
  },
  '北米': { en: 'North America', es: 'Norteamérica' },
  'アメリカ合衆国': { en: 'United States', es: 'Estados Unidos' },
  '世界屈指のブランド力と直近成績が認められ、北米スタジアムで開催される最高峰ツアーへ招待': {
    en: 'Recognized for elite prestige and form—invited to the premier North American stadium tour.',
    es: 'Invitado por prestigio y resultados a la gira principal en estadios de Norteamérica.'
  },
  '日本・シンガポール': { en: 'Japan & Singapore', es: 'Japón y Singapur' },
  '昨季の競争力とスター選手陣を評価され、アジア主要都市ツアーの招待枠に決定': {
    en: 'Chosen for the Far East elite city tour thanks to squad quality and star power.',
    es: 'Elegido para la gira de élite por Asia gracias a su plantilla y figuras.'
  },
  '参加8クラブ（各グループ首位のみ決勝へ進出）': {
    en: '8 Clubs (Group leaders advance to Final)',
    es: '8 Clubes (Solo líderes de grupo pasan a la Final)'
  },
  'イングランド・ドイツ': { en: 'England & Germany', es: 'Inglaterra y Alemania' },
  '新シーズン開幕前の欧州強豪同士によるハイレベルな前哨戦への参加を要請': {
    en: 'High-intensity pre-season tune-up against European heavyweights.',
    es: 'Torneo de máximo nivel entre gigantes europeos antes del inicio liguero.'
  },
  '参加8クラブ（7月15日締切）': {
    en: '8 Clubs (Jul 15 Deadline)',
    es: '8 Clubes (Cierre 15 de julio)'
  },
  'グループA': { en: 'Group A', es: 'Grupo A' },
  'グループB': { en: 'Group B', es: 'Grupo B' },
  '準優勝': { en: 'Runner-Up', es: 'Subcampeón' },
  'グループ敗退': { en: 'Group Stage Exit', es: 'Eliminado en Grupos' },
  '国際開催': { en: 'International Venues', es: 'Sede Internacional' },

  // Tactics fit descriptions
  '類似ポジション・戦術的起用可 (92%)': { en: 'Similar Role · Tactically Viable (92%)', es: 'Puesto Similar · Viable (92%)' },
  '本職・CF連動ST適性 (100%)': { en: 'Natural Fit · CF/ST Link Role (100%)', es: 'Posición Natural · Afinidad CF/ST (100%)' },
  '本職・最適正 (100%)': { en: 'Natural Position · Optimal Fit (100%)', es: 'Posición Natural · Óptimo (100%)' },
  '副ポジション・高い適応力 (98%)': { en: 'Secondary Position · High Adaptability (98%)', es: 'Posición Secundaria · Gran Adaptación (98%)' },
  '過去の経験ポジション・適性あり (95%)': { en: 'Experienced Role · Proven Fit (95%)', es: 'Puesto Experimentado · Buen Encaje (95%)' },
  '同系統・柔軟起用可能 (88%)': { en: 'Related Sector · Flexible Fit (88%)', es: 'Zona Afín · Uso Flexible (88%)' },
  '不慣れなポジション・緊急起用 (82%)': { en: 'Unfamiliar Position · Emergency Cover (82%)', es: 'Posición Poco Habitual · Emergencia (82%)' },
  '専門外ポジション・適性なし (大幅減衰)': { en: 'Out of Position · Major Penalty', es: 'Fuera de Puesto · Penalización Alta' },

  // Transfer negotiation & interest static strings
  '期限付き移籍（レンタル）の期間は最長1シーズン（半年または1年）までに制限されています。2年以上の契約は選択できません。': {
    en: 'Loan deals are limited to a maximum of 1 season (6 or 12 months). Multi-year loans are not permitted.',
    es: 'Las cesiones están limitadas a 1 temporada como máximo (6 o 12 meses).'
  },
  'クラブ間合意と個人条件合意の両方が完了してから最終確定できます。': {
    en: 'Both club-to-club and personal terms must be agreed before finalizing the signing.',
    es: 'Deben acordarse tanto el traspaso entre clubes como las condiciones personales antes de finalizar.'
  },
  'この選手には買取オプションが設定されていません。': {
    en: 'This loan player does not have an active buy option.',
    es: 'Este jugador cedido no tiene opción de compra activa.'
  },
  '対象の交渉データまたは選手が見つかりません。': {
    en: 'Target negotiation record or player could not be found.',
    es: 'No se encontró la negociación o el jugador especificado.'
  },
  'クラブ情報が見つかりません。': {
    en: 'Club information could not be found.',
    es: 'No se encontró la información del club.'
  },
  '契約締結・即戦力合流完了': { en: 'Contract signed · Joined immediately', es: 'Contrato firmado · Incorporación inmediata' },
  '契約締結・合流日確定済み': { en: 'Contract signed · Arrival date scheduled', es: 'Contrato firmado · Llegada programada' },
  '期限付き移籍（レンタル）': { en: 'Loan Transfer', es: 'Cesión' },
  'フリートランスファー': { en: 'Free Transfer', es: 'Agente Libre' },
  '買取オプション行使（完全移籍）': { en: 'Buy Option Exercised (Permanent)', es: 'Opción de Compra Ejercida' },
  '公式戦20試合出場時': { en: 'After 20 official appearances', es: 'Tras 20 partidos oficiales' },
  '「当クラブの予算と選手査定から著しく乖離しており、これ以上交渉を続ける価値がないと判断いたしました。オファーを正式に取り下げます。」': {
    en: '"This falls far short of our valuation and budget targets. We are formally withdrawing our offer."',
    es: '"La distancia con nuestra valoración es excesiva. Retiramos oficialmente nuestra oferta."'
  },
  'トップクラブ（Elite）のブランド力': { en: 'Elite club prestige & global stature', es: 'Prestigio de club Élite' },
  '上位クラブのプロジェクト': { en: 'Upper-tier sporting project', es: 'Proyecto deportivo ambicioso' },
  'クラブ規模への慎重姿勢': { en: 'Cautious view on club stature', es: 'Cautela por la dimensión del club' },
  'フリーエージェントのため新天地を歓迎': { en: 'Free agent eager for a new club', es: 'Agente libre abierto a nuevo destino' },
  'より競争レベルの高いリーグへのステップアップ': { en: 'Step up to a more competitive league', es: 'Salto a una liga más competitiva' },
  '現在の所属リーグ水準との格差': { en: 'League level gap vs current club', es: 'Diferencia de nivel entre ligas' },
  'UCL出場権の魅力': { en: 'UEFA Champions League football', es: 'Atractivo de jugar Champions League' },
  'UEL出場による国際舞台': { en: 'UEFA Europa League stage', es: 'Escaparate de Europa League' },
  '欧州CL舞台へのこだわり': { en: 'Strong preference for UCL football', es: 'Preferencia por jugar Champions League' },
  '絶対的主力としての起用約束': { en: 'Guaranteed Key Player status', es: 'Rol garantizado de Jugador Clave' },
  '出場機会減少への懸念': { en: 'Concerns over reduced minutes', es: 'Dudas sobre falta de minutos' },
  '現行を上回る好待遇オファー': { en: 'Improved wage package over current deal', es: 'Oferta salarial superior a la actual' },
  '現行給与を下回る提示': { en: 'Wage offer below current salary', es: 'Oferta por debajo del salario actual' },
  '現所属クラブへの強い愛着': { en: 'Deep loyalty to current club', es: 'Fuerte vínculo con su club actual' },
  '出場機会増加への強い意欲': { en: 'Strong desire for regular starting football', es: 'Deseo firme de tener más minutos' },
  '選手の格と現在クラブ評価のギャップ': { en: 'Gap between player stature and current club level', es: 'Diferencia entre estatus del jugador y club' },
  'ライバルクラブ間移籍への慎重姿勢': { en: 'Reluctance toward direct rival switch', es: 'Cautela ante traspaso a club rival' },
  '監督からの熱烈な獲得関心表明': { en: 'Public praise & strong interest from manager', es: 'Fuerte interés público del entrenador' },
  '現環境との比較検討中であり、待遇・起用役割の提示次第で交渉が動きます。': {
    en: 'Weighing options; improved wages or squad role can push talks forward.',
    es: 'Valorando opciones; salario y rol definirán la operación.'
  },
  '現時点では移籍に消極的です。納得できる好条件や起用約束が必要になります。': {
    en: 'Currently reluctant to move; a compelling contract and role guarantee is needed.',
    es: 'Poco convencido por ahora; hará falta una gran oferta y rol garantizado.'
  },
  '現所属への愛着やクラブ格差等により移籍への関心は極めて低く、大幅な条件上乗せが必要です。': {
    en: 'Very low interest due to club loyalty or stature gap; an extraordinary package is required.',
    es: 'Interés muy bajo por lealtad o nivel del club; requerirá condiciones excepcionales.'
  },
  '所属クラブ未定': { en: 'No club selected', es: 'Sin club asignado' },
  '監督クラブ未決定': { en: 'Manager has no club yet', es: 'Técnico aún sin club' },

  // NT static & cup status labels
  'オファーが見つかりません。': { en: 'Offer not found.', es: 'Oferta no encontrada.' },
  '該当する親善試合の申し込みが見つかりません。': { en: 'Friendly request not found.', es: 'No se encontró la solicitud de amistoso.' },
  'GKが1名も選択されていません。最低2名のGK招集を強く推奨します。': {
    en: 'No goalkeeper selected. Calling up at least 2 GKs is strongly recommended.',
    es: 'Sin porteros convocados. Se recomienda incluir al menos 2 porteros.'
  },
  '代表メンバー発表済みのため、負傷・出場停止・引退選手の代替入替以外は変更できません。': {
    en: 'Squad already announced; only replacements for injured, suspended, or retired players are permitted.',
    es: 'Lista ya anunciada; solo se permiten cambios por lesión, sanción o retirada.'
  },
  '招集人数が11名未満のためメンバー発表できません。': {
    en: 'Cannot announce squad with fewer than 11 players called up.',
    es: 'No se puede anunciar la lista con menos de 11 jugadores.'
  },
  'W杯予選': { en: 'World Cup Qualifiers', es: 'Clasificatorias Mundial' },
  '大陸予選': { en: 'Continental Qualifiers', es: 'Clasificatorias Continentales' },
  '大会終了 (優勝決定)': { en: 'Completed (Champion Decided)', es: 'Finalizado (Campeón Definido)' },
  '未開始 (開幕前)': { en: 'Not Started', es: 'No Iniciado' },
  '大会終了': { en: 'Completed', es: 'Finalizado' },
  '開催中': { en: 'In Progress', es: 'En Curso' },
  '未定 (TBD)': { en: 'TBD', es: 'Por definir' },
  'GK層が薄い': { en: 'Thin GK depth', es: 'Falta profundidad en portería' },
  'オファーを辞退': { en: 'Offer Declined', es: 'Oferta Rechazada' },
  'オファーを受諾・就任': { en: 'Offer Accepted · Appointed', es: 'Oferta Aceptada · Nombrado' },
  '対象メッセージが見つかりません。': { en: 'Message not found.', es: 'Mensaje no encontrado.' },
  '実行可能なアクションがありません。': { en: 'No actionable item available.', es: 'No hay acciones pendientes.' },
  'フロントとの合意事項を実行しました。': { en: 'Agreed front-office action has been executed.', es: 'Acción acordada ejecutada.' },
  '安定したチームマネジメントと実績を評価しての正式オファー': {
    en: 'Official approach recognizing steady team management and track record',
    es: 'Oferta oficial valorando tu gestión estable y trayectoria'
  },
  '新戦力・若手の台頭と競争を促した': {
    en: 'Backed emerging talent & squad competition',
    es: 'Impulsaste jóvenes y competencia interna'
  },
  '現在のシステムと対戦相手への戦術適合、そしてコンディションを見極めてベストなバランスを選びました。': {
    en: 'Selected the best balance based on tactical system fit, opponent profile, and player conditioning.',
    es: 'Elegimos el mejor equilibrio según encaje táctico, rival y estado físico.'
  },
  '代表チームの戦術的結束・信頼度 +3': {
    en: 'National Team tactical cohesion & trust +3',
    es: 'Cohesión táctica y confianza de selección +3'
  },
  'チームに新しい刺激と健全なポジション争いをもたらすため、勢いのある選手を評価しました。': {
    en: 'Rewarded in-form players to inject fresh energy and healthy competition across the squad.',
    es: 'Premiamos a jugadores en forma para inyectar energía y sana competencia.'
  },
  '若手の士気 +6 / ファン支持上昇': {
    en: 'Youth morale +6 / Fan support up',
    es: 'Moral juvenil +6 / Apoyo de afición arriba'
  },
  'ピッチ上の結果ですべてを証明する': {
    en: 'Prove everything through results on the pitch',
    es: 'Demostrarlo todo con resultados en el campo'
  },
  '選ばれたメンバーには全幅の信頼を置いています。結果を出して期待に応えるのみです。': {
    en: 'I have total faith in every player called up. Now it’s time to deliver results.',
    es: 'Confío plenamente en los convocados. Ahora toca responder con resultados.'
  },
  '協会評価 +4 / 勝利へのプレッシャー増': {
    en: 'FA Confidence +4 / Higher win expectation',
    es: 'Confianza federación +4 / Mayor exigencia'
  },

  // Smartphone / Transfer interview extra common answers & summaries
  '関心を認め能力を高く評価する': { en: 'Acknowledge interest & praise quality', es: 'Reconocer interés y elogiar calidad' },
  'メディアの見出しを明確に否定する': { en: 'Firmly deny the headlines', es: 'Desmentir tajantemente los rumores' },
  '多くのスカウト候補の一人としてかわす': { en: 'Deflect as one of many scouted targets', es: 'Desviar como un objetivo más' },
  '交渉の詳細はノーコメントを貫く': { en: 'No comment on ongoing talks', es: 'Sin comentarios sobre negociaciones' },
  '過熱している見出しには距離を置きたい。我々は目の前の選手たちの指導に100%集中している。': {
    en: 'I distance myself from sensational headlines. Our full focus is on coaching the squad here.',
    es: 'Me mantengo al margen de titulares exagerados. Estamos centrados al 100% en nuestra plantilla.'
  },
  '移籍市場では常に複数の候補をリストで比較検討している。特定の選手について詳しく語る段階ではない。': {
    en: 'We always evaluate multiple shortlisted options. It is not the time to discuss individuals in detail.',
    es: 'Siempre comparamos varias opciones en cartera. No es momento de hablar de nombres propios.'
  },
  '他クラブの選手や協議中の案件について公にコメントすることはクラブ間の礼儀に反する。ノーコメントとさせていただく。': {
    en: 'Commenting publicly on other clubs’ players or private talks is disrespectful. No comment.',
    es: 'Comentar sobre jugadores de otros clubes o gestiones privadas falta al respeto. Sin comentarios.'
  },
  'サポーター期待上昇・選手の関心UP（競合の警戒も上昇）': {
    en: 'Fan excitement & player interest up (rivals alerted)',
    es: 'Ilusión e interés arriba (rivales en alerta)'
  },
  '報道過熱の鎮静化・既存選手への信頼維持': {
    en: 'Cools rumor frenzy · Protects current squad trust',
    es: 'Calma rumores · Protege confianza del vestuario'
  },
  '交渉の余地を保ちつつ冷静な姿勢を維持': {
    en: 'Maintains composure and negotiation flexibility',
    es: 'Mantiene calma y margen de negociación'
  },
  'プロフェッショナルな姿勢として理事会評価UP': {
    en: 'Board appreciates professional discretion',
    es: 'La Directiva valora la discreción profesional'
  },
  '順調な進展を認め、早期合流への期待を語る': { en: 'Confirm positive progress toward signing', es: 'Confirmar avances positivos' },
  '正式サインまで油断せず慎重に進めると述べる': { en: 'Urge patience until papers are signed', es: 'Pedir cautela hasta la firma' },
  'サッカーの移籍は契約書にサインしクラブが発表するまで何も終わっていない。最後の細部まで丁寧に詰めたい。': {
    en: 'Nothing is done in football until contracts are signed and announced. We will handle the final details carefully.',
    es: 'En fútbol nada está cerrado hasta firmar y anunciarlo. Cuidaremos cada detalle final.'
  },
  '相手クラブと選手代理人の協力に感謝する': { en: 'Thank selling club and player’s agent', es: 'Agradecer a club y agente' },
  'ここまでの建設的な協議に感謝している。互いにリスペクトを持って最良の形へ導きたい。': {
    en: 'We appreciate the constructive talks so far and aim to reach the best outcome with mutual respect.',
    es: 'Agradecemos el diálogo constructivo y buscamos el mejor acuerdo con respeto mutuo.'
  },
  '正式発表前の詳細言及は避ける': { en: 'Decline specifics before official announcement', es: 'Evitar detalles antes del anuncio' },
  '手続きの進捗についてこの場で詳細を語ることは控える。決まった段階ですぐにクラブから報告する。': {
    en: 'I will not detail procedural steps here. Once completed, the club will announce it immediately.',
    es: 'No detallaré los trámites aquí. El club informará en cuanto sea oficial.'
  },
  'サポーター期待高騰・選手の最終納得感UP': { en: 'Fan hype surges · Final player conviction up', es: 'Euforia en afición · Convence al jugador' },
  '慎重なクロージング姿勢として理事会から高評価': { en: 'Board praises careful deal closing', es: 'Directiva elogia cautela en el cierre' },
  '良好な対外関係をアピール': { en: 'Highlights positive inter-club relations', es: 'Destaca buena relación institucional' },
  '無用なトラブルを防ぐ堅実対応': { en: 'Steady approach avoiding unnecessary friction', es: 'Postura prudente para evitar roces' },
  '選手を高く評価し適合性を語る': { en: 'Praise player ability and tactical fit', es: 'Elogiar nivel y encaje táctico' },
  '慎重な姿勢を示す（適性とコストを見極め中）': { en: 'Stay cautious (weighing fit & valuation)', es: 'Cautela sobre encaje y coste' },
  'スカウト部門が優秀な選手をリストアップするのは日常業務だ。戦術適性と財政バランスを慎重に精査している。': {
    en: 'Scouting strong candidates is routine. We are carefully assessing tactical fit and financial balance.',
    es: 'Seguir buenos jugadores es rutina. Analizamos encaje táctico y equilibrio económico.'
  },
  '相手クラブへの敬意を表し明言を避ける': { en: 'Show respect to current club & decline comment', es: 'Respetar al club dueño sin dar pistas' },
  '現有戦力への信頼を強調し噂を否定する': { en: 'Back current squad and dismiss rumors', es: 'Respaldar a la plantilla y negar rumores' },
  '外部のリスト予想と我々の実際の優先順位は必ずしも一致しない。今のスカッドへの信頼が一番大事だ。': {
    en: 'External speculation rarely matches our real priorities. Trusting our current squad comes first.',
    es: 'Los rumores externos no reflejan nuestras prioridades. Confiamos plenamente en nuestra plantilla.'
  },
  '本人の加入意欲が大きく上昇・SNSで獲得待望論が拡大': {
    en: 'Player eagerness jumps · Social hype grows',
    es: 'Sube interés del jugador · Crece expectación'
  },
  '堅実な強化方針として理事会・財務重視層から高評価': {
    en: 'Praised by Board & finance-minded fans',
    es: 'Bien valorado por Directiva y analistas'
  },
  '相手クラブとの関係を良好に保ち摩擦を回避': {
    en: 'Preserves good club relations without friction',
    es: 'Mantiene buena relación entre clubes'
  },
  '現有メンバーの信頼向上・ターゲットへの過度な注目を抑制': {
    en: 'Boosts current squad trust & cools spotlight',
    es: 'Refuerza vestuario y frena presión mediática'
  },
  '強気に獲得への自信を宣言する': { en: 'Confidently declare belief in winning race', es: 'Declarar confianza en ganar la puja' },
  'マネーゲームは避けると明言する': { en: 'Refuse to enter an overpriced bidding war', es: 'Rechazar entrar en subastas irreales' },
  '競争になるのは自然だが、クラブの財政規律を壊してまで無謀なオークションに参加するつもりはない。適正価値を重視する。': {
    en: 'Competition is natural, but we will never break financial discipline for a bidding war. Fair value matters.',
    es: 'La competencia es normal, pero no romperemos nuestra disciplina económica en una subasta.'
  },
  'クラブの魅力・出場機会の環境をアピール': { en: 'Pitch club project & playing-time pathway', es: 'Destacar proyecto deportivo y minutos' },
  '他クラブの動向にはノーコメント': { en: 'No comment on rival clubs’ moves', es: 'Sin comentarios sobre rivales' },
  '他クラブがどう動くかは我々の関知するところではない。我々は自分たちのペースで粛々と最善を尽くすだけだ。': {
    en: 'What other clubs do is not our concern. We work calmly at our own pace.',
    es: 'Lo que hagan otros clubes no nos compete. Seguimos nuestro propio ritmo.'
  },
  'サポーター熱狂・本人の興味度UP（競合との注目度も上昇）': {
    en: 'Fans thrilled · Player interest up (heightened rivalry)',
    es: 'Afición entusiasmada · Interés al alza'
  },
  '理事会から高い財務評価・サポーター間では賛否両論': {
    en: 'Strong Board financial approval · Mixed fan reaction',
    es: 'Elogio financiero de Directiva · Opiniones divididas'
  },
  '選手本人の納得感と興味度アップ': {
    en: 'Strengthens player conviction and appeal',
    es: 'Aumenta convicción y atractivo para el jugador'
  },
  '冷静沈着な態度として好意的な受け止め': {
    en: 'Well received as calm, composed leadership',
    es: 'Recibido positivamente por serenidad'
  },
  '価値ある投資だと断言し擁護する': { en: 'Defend deal as worthwhile investment', es: 'Defender inversión como apuesta valiosa' },
  '適正価格でのみ動くと慎重姿勢': { en: 'Insist club will only act at fair value', es: 'Actuar solo a precio justo' },
  '金額の大きさだけで選手の価値は決まらない。我々の評価額に見合わなければ別の選択肢を検討する柔軟性も持っている。': {
    en: 'Price alone doesn’t define quality. We have the flexibility to move to alternatives if valuation isn’t right.',
    es: 'El precio no lo define todo. Tenemos alternativas si no encaja en nuestra valoración.'
  },
  '報道の金額表現に釘を刺す': { en: 'Push back on reported fee figures', es: 'Desmentir cifras filtradas en prensa' },
  '報道に出ている数字は少し一人歩きしている印象だ。交渉の数字について外から語られる額をそのまま鵜呑みにしないでほしい。': {
    en: 'Reported numbers have taken on a life of their own—don’t take external figures at face value.',
    es: 'Las cifras publicadas están exageradas; no den por ciertas cantidades externas.'
  },
  '金額面は強化部に委ねていると述べる': { en: 'Defer valuation specifics to Sporting Dept.', es: 'Delegar cifras en Dirección Deportiva' },
  '私の仕事はピッチ上の適性と必要性をフロントに伝えること。具体的な金額面の調整は強化部を信頼している。': {
    en: 'My role is advising on tactical fit and squad need; I trust our Sporting Dept. with fee structure.',
    es: 'Mi labor es definir necesidades tácticas; confío en Dirección Deportiva para cifras.'
  },
  '強気なビジョンに期待高まる一方、結果へのプレッシャーも上昇': {
    en: 'Bold vision boosts hype but raises pressure to deliver',
    es: 'Visión ambiciosa que ilusiona y eleva exigencia'
  },
  '経営・財務層からの支持拡大・相手クラブへの牽制効果': {
    en: 'Gains financial backing & signals discipline to sellers',
    es: 'Apoyo económico y firmeza ante vendedores'
  },
  '市場相場への過剰反応をクールダウン': {
    en: 'Cools inflated market expectations',
    es: 'Enfría especulaciones sobre el precio'
  },
  'フロントとの協調姿勢を強調': {
    en: 'Highlights alignment with club front office',
    es: 'Destaca sintonía con la directiva'
  },
  '非売品であると明確に否定・慰留宣言': { en: 'Declare player not for sale', es: 'Declarar intransferible al jugador' },
  '双方納得の条件次第では検討と現実的回答': { en: 'Pragmatic stance if mutual terms arise', es: 'Postura pragmática ante oferta justa' },
  'サッカー界に絶対はない。まずはチームに残ることを望んでいるが、クラブと選手双方にとって納得の条件が並べばフロントが判断することになる。': {
    en: 'Nothing is absolute in football. We want him to stay, though if terms satisfy club and player, the Board will decide.',
    es: 'Nada es definitivo en fútbol. Queremos que siga, aunque si llega una oferta justa decidirá el club.'
  },
  '選手のプロ意識を称え雑音への集中を促す': { en: 'Praise professionalism amid outside noise', es: 'Elogiar profesionalidad ante rumores' },
  'オファーや契約の詳細にはコメントを控える': { en: 'Decline comment on offers or contracts', es: 'Sin comentarios sobre ofertas' },
  '選手個人の契約や移籍案件についてメディア上で一つひとつ答えることは避けたい。クラブ内で適切に対話している。': {
    en: 'I won’t address individual contract matters in the media; we handle them properly internally.',
    es: 'Evito comentar contratos individuales en prensa; lo tratamos internamente.'
  },
  '本人の監督信頼度UP・サポーターから圧倒的支持': {
    en: 'Player trust rises · Overwhelming fan support',
    es: 'Sube confianza del jugador · Apoyo total de afición'
  },
  '理事会は合理的と評価するもサポーターには賛否': {
    en: 'Board views pragmatism well · Fans divided',
    es: 'Directiva aprueba pragmatismo · Afición dividida'
  },
  'ロッカールームの安定と選手のモチベーション維持': {
    en: 'Stabilizes dressing room & preserves motivation',
    es: 'Estabiliza vestuario y motivación'
  },
  '不要な波風を立てず内部対応を優先': {
    en: 'Avoids friction and keeps talks internal',
    es: 'Evita polémicas y prioriza gestión interna'
  },
  'トップチーム即戦力の積極補強を明言': { en: 'Confirm active push for ready-made starters', es: 'Confirmar búsqueda de refuerzos titulares' },
  'より高い目標を狙うなら、チームにすぐ違いを生み出せる即戦力の獲得が不可欠だ。フロントとは積極的に良い選手を探している。': {
    en: 'To reach higher targets, adding immediate difference-makers is vital. We are actively scouring the market.',
    es: 'Para aspirar a más es clave fichar titulares inmediatos. Buscamos activamente con la directiva.'
  },
  '若手と既存戦力の融合・育成重視を強調': { en: 'Emphasize blending youth & existing core', es: 'Apostar por cantera y núcleo actual' },
  '外から大金を投じるだけでなく、若手選手や既存の控えメンバーに成長機会を与えることがクラブの持続的な強さにつながる。': {
    en: 'Sustainable strength comes from giving opportunities to academy prospects and squad players, not just big spending.',
    es: 'La fuerza sostenible nace de dar oportunidades a jóvenes y plantilla, no solo de gastar.'
  },
  '特定ポジションのピンポイント補強を語る': { en: 'Target specific tactical positions only', es: 'Reforzar solo puestos específicos' },
  'むやみに人数を増やすことはしない。戦術的なバランスを見て、必要な箇所にだけ的確にフィットする選手を迎え入れたい。': {
    en: 'We won’t stockpile numbers—only targeted signings that fit our exact tactical gaps.',
    es: 'No acumularemos jugadores; solo fichajes concretos que encajen en necesidades tácticas.'
  },
  '市場戦略の詳細は明かさない': { en: 'Keep market strategy private', es: 'No revelar estrategia de mercado' },
  '我々の具体的な狙いを公にすれば価格が跳ね上がるだけだ。水面下で着実にベストな編成を目指している。': {
    en: 'Revealing targets publicly only inflates prices. We are building steadily behind closed doors.',
    es: 'Desvelar objetivos solo encarece fichajes. Trabajamos en silencio.'
  },
  '大型・即戦力補強へのサポーター期待が大きく上昇': {
    en: 'Fan expectations for marquee signings rise',
    es: 'Aumenta ilusión por refuerzos importantes'
  },
  '既存選手・育成派サポ・理事会からバランス良く高評価': {
    en: 'Well received by core squad, youth fans & Board',
    es: 'Buena acogida en plantilla, cantera y Directiva'
  },
  '戦術的整合性を重視する姿勢がSNSで好感': {
    en: 'Fans appreciate disciplined tactical recruitment',
    es: 'Aplauden criterio táctico en redes'
  },
  '交渉戦略を守る賢明な発言として受け止められる': {
    en: 'Praised as smart discretion protecting deals',
    es: 'Elogiado como postura inteligente de mercado'
  },
  '妥当なラインを守った結果でありプランBへ移行': {
    en: 'Protected valuation limits & shifting to Plan B',
    es: 'Respetamos límites y pasamos al Plan B'
  },
  'もちろん欲しかった選手だが、クラブには越えてはならない予算と条件のラインがある。すでに次のターゲットへ切り替えて動いている。': {
    en: 'We wanted the player, of course, but we have strict financial limits. We are already moving on to Plan B.',
    es: 'Queríamos al jugador, pero tenemos límites económicos claros. Ya trabajamos en el Plan B.'
  },
  '選手の決断と相手クラブを尊重する': { en: 'Respect player choice & selling club', es: 'Respetar decisión y club rival' },
  '既存戦力と次の好機への闘志を燃やす': { en: 'Back current squad & look ahead boldly', es: 'Respaldar al grupo y mirar adelante' },
  '一人の獲得が流れたくらいで我々の野心は揺るがない。今いる選手たちの奮起と、さらなる良い補強でピッチ上で証明する。': {
    en: 'One missed deal won’t shake our ambition. We will prove our quality on the pitch.',
    es: 'Un fichaje frustrado no frena nuestra ambición. Responderemos en el campo.'
  },
  '外部の雑音や過度な注目を集めすぎた点を課題視': {
    en: 'Criticize leaks and excessive media spotlight',
    es: 'Criticar filtraciones y ruido mediático'
  },
  '交渉の過程が外へ漏れ続けたことも難しくした要因の一つだ。今後はより静かに、確実に仕事を進めたい。': {
    en: 'Constant leaks made talks harder. Moving forward we want quieter, decisive negotiations.',
    es: 'Las filtraciones complicaron la gestión. Trabajaremos con más discreción.'
  },
  '冷静な危機管理として一定の納得を得る': { en: 'Calms reaction with measured management', es: 'Transmite calma y control' },
  '潔いスポーツマンシップが好印象を与える': { en: 'Sportsmanlike response earns goodwill', es: 'Deportividad bien valorada' },
  '現有スカッドの士気向上とサポーターの再結束': { en: 'Lifts squad morale & rallies supporters', es: 'Eleva moral del grupo y une a la afición' },
  'SNSでフロントや報道姿勢をめぐる激しい議論に発展': {
    en: 'Sparks lively social debate over front office & leaks',
    es: 'Genera debate intenso en redes sobre filtraciones'
  },
  'これまでの貢献を称え新天地での活躍を祈る': {
    en: 'Praise contribution & wish success at new club',
    es: 'Agradecer entrega y desear éxito'
  },
  'スカッド最適化と資金・枠の有効活用を説明': {
    en: 'Explain squad optimization & financial flexibility',
    es: 'Explicar optimización de plantilla y margen'
  },
  '選手の出場機会とクラブの編成・財政バランスを総合的に考えた前向きな決断だ。既存戦力と今後の補強で十分補える。': {
    en: 'A positive decision balancing playing time and squad finances. Existing depth and recruitment will cover it.',
    es: 'Decisión positiva equilibrando minutos y finanzas. La plantilla cubrirá su rol.'
  },
  '既存選手と若手への新たな挑戦機会を強調': {
    en: 'Highlight new opportunity for squad & youth',
    es: 'Destacar oportunidad para jóvenes y grupo'
  },
  '一人が旅立つことは、別の誰かにとって主役を掴む最大のチャンスになる。若手や控え組の爆発に大いに期待している。': {
    en: 'One departure opens the door for another player to step up. I expect our backups and youngsters to seize it.',
    es: 'Una salida abre la puerta a otros compañeros. Confío en que jóvenes y suplentes den un paso al frente.'
  },
  '受け入れ先クラブとの良好な取引を評価': { en: 'Praise smooth talks with destination club', es: 'Valorar buen trato con el club destino' },
  '選手とサポーター双方への礼節ある見送り': { en: 'Respectful farewell appreciated by fans', es: 'Despedida respetuosa bien recibida' },
  '経営・編成面での合理的説明として理解を得る': { en: 'Understood as sound sporting & financial logic', es: 'Explicación lógica y económica aceptada' },
  'チーム内競争の活性化をアピール': { en: 'Sparks healthy squad competition', es: 'Impulsa competencia interna' },
  'クラブ間の友好姿勢を評価': { en: 'Positive diplomatic tone between clubs', es: 'Buen tono institucional entre clubes' },
  'チームの中心核としての信頼を明言': { en: 'Affirm player as core pillar of the team', es: 'Confirmar como pilar clave del proyecto' },
  '継続性と高い競争基準の維持を求める': { en: 'Demand continued standards & hunger', es: 'Exigir ambición y continuidad competitiva' },
  '契約を延長できたのは喜ばしいが、ここからが新たな競争の始まりだ。変わらぬ向上心でチームを引っ張ってほしい。': {
    en: 'Great news on the renewal, but standards never drop—keep driving this team forward.',
    es: 'Gran noticia renovar, pero aquí empieza un nuevo reto: sigue liderando al equipo.'
  },
  '交渉をまとめたフロントへ感謝': { en: 'Thank front office for sealing the renewal', es: 'Agradecer a directiva por la renovación' },
  '本人の信頼・ファン満足度ともに大幅UP': { en: 'Player trust & fan delight soar', es: 'Sube mucho confianza y alegría de afición' },
  '引き締めと継続のバランスを評価': { en: 'Balanced tone mixing praise & high standards', es: 'Equilibrio entre exigencia y continuidad' },
  'クラブ運営の一体感をアピール': { en: 'Shows unity across club leadership', es: 'Muestra unidad directiva y deportiva' },
  '功績への最大級の敬意と感謝を述べる': { en: 'Pay tribute to legacy & thank player', es: 'Rendir homenaje a su legado' },
  '新陳代謝と若手台頭への前向きな姿勢を示す': { en: 'Embrace cycle renewal & youth promotion', es: 'Apostar por relevo generacional' },
  'どのクラブにもサイクルがある。空いたポジションでは若手や新戦力が新たな競争を巻き起こしてくれると信じている。': {
    en: 'Every club goes through cycles. Young talents and signings will thrive in the space created.',
    es: 'Todo club vive ciclos. Los jóvenes y refuerzos competirán por ese puesto.'
  },
  '誠実な送り出しにサポーターが好感': { en: 'Warm farewell earns supporter appreciation', es: 'Despedida sincera bien recibida' },
  '世代交代へのポジティブな意欲': { en: 'Positive ambition for squad evolution', es: 'Ilusión por el relevo generacional' },
  'このスカッドへの完全な自信を宣言する': { en: 'Declare complete faith in finalized squad', es: 'Declarar confianza total en la plantilla' },
  'ウィンドウは終わった。今ここにいる全員を100%信頼しているし、目標を達成する力は十分にあると確信している。': {
    en: 'The window is closed. I trust every player here 100% and believe we have enough to reach our targets.',
    es: 'Cerrado el mercado, confío al 100% en este grupo para cumplir nuestros objetivos.'
  },
  '成果と課題を見据えながら粘り強く戦うと語る': { en: 'Vow tactical adaptability despite gaps', es: 'Prometer trabajo táctico y entrega' },
  '満足している部分も次の機会へ持ち越した点もあるが、今の陣容で最大限の戦術的工夫を凝らしていくのが我々の仕事だ。': {
    en: 'Some deals happened, some rolled over—our job now is maximizing this squad tactically.',
    es: 'Hubo aciertos y asuntos pendientes; ahora toca exprimir tácticamente esta plantilla.'
  },
  '移籍市場を奔走した強化部と選手たちに感謝': { en: 'Thank Sporting Dept. & players for focus', es: 'Agradecer esfuerzo de directiva y jugadores' },
  '難しい市場の中でベストを尽くしてくれたフロントと、雑音の中で戦い抜いた選手たちに感謝したい。さあサッカーに集中しよう。': {
    en: 'Thanks to our board for hard market work and players for staying focused. Now back to football.',
    es: 'Gracias a la directiva y jugadores por su entrega. Ahora, centrados solo en el fútbol.'
  },
  '選手・サポーターの士気向上': { en: 'Boosts squad & supporter morale', es: 'Sube la moral del equipo y afición' },
  '誠実で現実的な分析に納得の声': { en: 'Honest assessment earns respect', es: 'Análisis realista bien valorado' },
  'クラブ内の結束・理事会信頼度UP': { en: 'Club unity & Board confidence up', es: 'Unidad interna y confianza directiva' },
  '選手の人格と戦術的フィット感を絶賛': { en: 'Praise character and tactical fit', es: 'Elogiar carácter y encaje táctico' },
  '決定打は彼の技術だけでなくメンタリティと勝利への飢えだ。我々のシステムの中核として即座に違いを作ってくれると信じている。': {
    en: 'Beyond technique, his mentality and hunger to win sealed it. He will elevate our system immediately.',
    es: 'Además de su calidad, su mentalidad ganadora nos convenció. Marcará diferencias desde el inicio.'
  },
  '適応には少し時間も与えると現実的に語る': { en: 'Urge patience during adaptation period', es: 'Pedir paciencia durante su adaptación' },
  '素晴らしい才能を迎えたが、新しい環境や戦術に慣れるための時間も尊重したい。段階的に最高のパフォーマンスを引き出す。': {
    en: 'He is a terrific talent, and we will give him time to settle into new surroundings and tactics.',
    es: 'Es un gran talento y respetaremos su adaptación para sacar su mejor versión.'
  },
  'ポジション争い活性化と目標への本気度を宣言': { en: 'Signal ambition & heightened competition', es: 'Anunciar ambición y competencia interna' },
  '交渉をまとめたフロントと相手クラブへ感謝': { en: 'Thank front office & selling club', es: 'Agradecer a directiva y club origen' },
  '新加入選手の信頼度とファン期待が最高潮に': { en: 'Signing’s trust & fan excitement soar', es: 'Confianza del fichaje y afición por las nubes' },
  '新戦力を守る丁寧なマネジメントとして評価': { en: 'Thoughtful protection of new arrival praised', es: 'Valorada protección al nuevo fichaje' },
  '野心的な宣言でSNSの熱気がさらに高まる': { en: 'Bold message fuels social excitement', es: 'Mensaje ambicioso enciende redes' },
  '理事会・フロントからの評価が大幅に上昇': { en: 'Board & executive rating surges', es: 'Valoración de directiva sube con fuerza' },

  // Post-match interview 18 questions + choices (exact match entries)
  '逆転劇': { en: 'Comeback Win', es: 'Remontada' },
  '選手のメンタルを称賛': { en: 'Praise squad mentality', es: 'Elogiar mentalidad del equipo' },
  'リードされても選手たちの目線は一切下がっていなかった。自分を信じ続けた執念の逆転勝利だ。': {
    en: 'Even when behind, heads never dropped. That comeback came from pure belief.',
    es: 'Ni yendo abajo bajaron los brazos. Esta remontada nace de la convicción.'
  },
  '修正と交代の的中を語る': { en: 'Credit tactical tweaks & subs', es: 'Destacar ajustes y cambios' },
  '相手のプレスが落ちる時間帯を見極めて重心を前に移した。途中出場選手も含めプラン通りの修正だった。': {
    en: 'We pushed higher once their press faded; our substitutions executed the plan.',
    es: 'Adelantamos líneas cuando bajó su presión y los cambios cumplieron el plan.'
  },
  '先制された入りを反省': { en: 'Acknowledge slow opening start', es: 'Autocrítica por el inicio' },
  '勝てたことは嬉しいが、先に失点する試合運びは修正が必要だ。次の試合では立ち上がりから主導権を握りたい。': {
    en: 'Happy with the win, yet conceding first must stop. Next match we start on the front foot.',
    es: 'Feliz por ganar, pero debemos corregir conceder primero y mandar desde el inicio.'
  },
  'スタンドの後押しに感謝': { en: 'Thank supporters in the stands', es: 'Agradecer apoyo de la grada' },
  '苦しい時間帯でもサポーターの声援が背中を押し続けてくれた。スタジアム全員で掴んだ勝ち点だ。': {
    en: 'Even in tough spells, our fans pushed us relentlessly. Everyone earned these points together.',
    es: 'En momentos duros la afición empujó sin cesar. Puntos ganados entre todos.'
  },
  '圧勝・大勝': { en: 'Dominant Win', es: 'Goleada' },
  '連動とハードワークを称える': { en: 'Praise cohesion & hard work', es: 'Elogiar cohesión y trabajo' },
  '得点を決めた選手だけでなく、後方からのビルドアップと前線の守備の連動が完璧に噛み合った結果だ。': {
    en: 'Beyond the scorers, our build-up and high pressing clicked seamlessly today.',
    es: 'Más allá de los goleadores, salida de balón y presión alta funcionaron perfecto.'
  },
  'さらなる高みを要求': { en: 'Demand even higher standards', es: 'Exigir aún más ambición' },
  '素晴らしい内容だったが、まだシーズンの通過点に過ぎない。この基準を毎試合出し続けることが強豪への道だ。': {
    en: 'A superb display, yet only one step in a long season. Consistency defines true contenders.',
    es: 'Gran actuación, pero solo un paso más. La regularidad define a los grandes.'
  },
  '戦術的優位を解説': { en: 'Explain tactical superiority', es: 'Explicar superioridad táctica' },
  '相手の弱点であるスペースを試合前から分析していた。選手たちがピッチ上で忠実に体現してくれた。': {
    en: 'We targeted spaces identified in pre-match analysis and the players executed superbly.',
    es: 'Explotamos espacios detectados en el análisis previo y el equipo cumplió.'
  },
  '相手にも敬意を払い気を引き締める': { en: 'Show respect & keep feet on ground', es: 'Mostrar respeto y mantener calma' },
  '点差は開いたが、一歩間違えれば難しい試合だった。浮かれることなく次戦へ集中したい。': {
    en: 'The margin grew, yet small moments mattered. Stay grounded and focus on the next one.',
    es: 'Pese al marcador amplio, hubo momentos clave. Pies en la tierra hacia el próximo duelo.'
  },
  '完敗・番狂わせ敗戦': { en: 'Heavy Loss / Upset', es: 'Dura Derrota' },
  '監督自身の責任を認める': { en: 'Take full managerial responsibility', es: 'Asumir plena responsabilidad' },
  'この敗戦の全責任は私にある。戦術選択も準備も甘かった。選手は全力を尽くしたが、勝たせられなかったのは監督の責任だ。': {
    en: 'I take full responsibility for this defeat. Preparation and tactical choices fell short.',
    es: 'Asumo toda la responsabilidad por esta derrota. Faltó acierto en preparación y táctica.'
  },
  '選手を擁護し次戦へ切替': { en: 'Shield players & focus forward', es: 'Proteger jugadores y mirar adelante' },
  '結果は非常に痛いが、選手を責めるつもりはない。ロッカールームでしっかり話し合い、必ず次の試合でやり返す。': {
    en: 'The result hurts deeply, but I won’t blame my players. We will talk and bounce back next game.',
    es: 'El resultado duele, pero no culparé a los jugadores. Responderemos en el próximo partido.'
  },
  '守備・戦術のテコ入れを明言': { en: 'Promise defensive & tactical fixes', es: 'Prometer ajustes tácticos y defensivos' },
  '失点の形を見れば課題は明白だ。トレーニングから守備の原則を見直し、チームを立て直す必要がある。': {
    en: 'The goals conceded expose clear flaws. We must tighten defensive principles on the training pitch.',
    es: 'Los goles encajados muestran fallos claros; toca corregir principios defensivos.'
  },
  '球際・闘志不足に苦言': { en: 'Criticize lack of fight & duels', es: 'Criticar falta de intensidad en duelos' },
  '正直に言えば、今日の試合は戦う姿勢や球際の激しさで相手に完敗していた。プロの基準を満たしていない。': {
    en: 'Frankly, we lost out in fight and second balls today. That fell below our standards.',
    es: 'Sinceramente, perdimos en intensidad y duelos. No estuvo a la altura profesional.'
  },
  'サポーターに深く謝罪': { en: 'Apologize to travelling supporters', es: 'Pedir disculpas a la afición' },
  '遠方まで駆けつけてくれたサポーターに本当に申し訳ない。この悔しさを決して忘れず、勝利で償うしかない。': {
    en: 'Deepest apologies to every fan who supported us today. We must repay them with victories.',
    es: 'Disculpas sinceras a los aficionados que viajaron. Toca responder con victorias.'
  },
  '敗戦総括': { en: 'Defeat Review', es: 'Análisis de Derrota' },
  '細部の決定力不足を指摘': { en: 'Point to cutting edge in both boxes', es: 'Señalar falta de acierto en áreas' },
  '内容自体は悪くなかったが、ボックス内の精度と一瞬の集中力の差がスコアに表れた。そこを詰めていくだけだ。': {
    en: 'Our overall display had positives, yet sharpness in the box decided the scoreline.',
    es: 'El juego no fue malo, pero la eficacia en las áreas decidió el marcador.'
  },
  '選手たちの姿勢を評価': { en: 'Credit squad workrate & attitude', es: 'Valorar actitud del equipo' },
  '結果こそ伴わなかったが、90分間走り抜いた姿勢には一定の評価をしている。この悔しさをエネルギーに変えたい。': {
    en: 'Results didn’t fall our way, yet the players’ shift across 90 minutes deserves credit.',
    es: 'Faltó resultado, pero valoro el esfuerzo durante los 90 minutos.'
  },
  '采配の改善を約束': { en: 'Vow sharper in-game management', es: 'Prometer mejores ajustes desde el banquillo' },
  '試合中の流れを変える手がもう一つ打てたかもしれない。私自身もこの敗戦から多くを学んで次へ活かす。': {
    en: 'Perhaps I could have made another tactical call mid-game. We learn and improve for next week.',
    es: 'Quizá pude ajustar algo antes durante el partido. Aprenderemos de ello.'
  },
  '勝点への執念を強調': { en: 'Demand ruthless edge for points', es: 'Exigir carácter para sumar puntos' },
  '良いサッカーをしても勝ち点が取れなければ意味がない。次は泥臭くても結果を奪いに行く必要がある。': {
    en: 'Pretty football means little without points. Next time we scrap and take the result.',
    es: 'Jugar bien sin puntos no basta. En el próximo toca ganar como sea.'
  },
  '引き分け総括': { en: 'Draw Review', es: 'Análisis del Empate' },
  '勝てた試合と悔しさを滲ませる': { en: 'Feel two points slipped away', es: 'Sentir que se escaparon dos puntos' },
  'チャンスの数を見れば勝ち切りたかったのが本音だ。ただ、この悔しさがチームをより強くするはずだ。': {
    en: 'Based on chances created, we wanted all three points. That hunger will fuel us forward.',
    es: 'Por ocasiones merecimos ganar. Esta rabia nos hará más fuertes.'
  },
  'タフな試合での勝ち点1を評価': { en: 'Value hard-fought point', es: 'Valorar el punto sumado' },
  '相手の強みを考えれば、負けないことが非常に重要だった。アウェイ同等の緊張感の中で意味のある勝ち点1だ。': {
    en: 'Against tough opposition, staying unbeaten mattered. It’s a valuable point earned.',
    es: 'Ante un rival duro era clave no perder. Es un punto muy valioso.'
  },
  '試合運びの改善点を挙げる': { en: 'Note areas to tighten game control', es: 'Señalar aspectos de control a mejorar' },
  '中盤のコントロールで課題が残った時間帯があった。次節に向けてビルドアップの質を高めたい。': {
    en: 'We lost midfield control in spells; build-up quality will be our focus ahead of next match.',
    es: 'Hubo fases sin control en el medio; mejoraremos la salida de balón.'
  },
  '粘り強い守備を称賛': { en: 'Praise resilient defending', es: 'Elogiar solidez defensiva' },
  '最後まで集中を切らさず組織で守り切った。この粘り強さをベースに攻撃の迫力を上乗せしていく。': {
    en: 'Focused defending right to the whistle. Now we build greater attacking threat atop that base.',
    es: 'Concentración defensiva hasta el final. Sobre esta base sumaremos más colmillo arriba.'
  },
  '接戦勝利': { en: 'Narrow Victory', es: 'Victoria Ajustada' },
  '集中力と組織守備を称賛': { en: 'Praise focus & organized defense', es: 'Elogiar concentración y orden defensivo' },
  '1点を争う展開で、最後の最後まで集中を切らさなかった選手たちの規律とハードワークの勝利だ。': {
    en: 'In a tight battle decided by one goal, discipline and relentless focus carried us home.',
    es: 'En un partido cerrado, la disciplina y concentración nos dieron el triunfo.'
  },
  '試合運びと戦術遂行力を評価': { en: 'Credit game management & discipline', es: 'Destacar control táctico del partido' },
  '相手が圧力を強めてくる場面でも冷静にゲームをコントロールできた。戦術理解度が確実に上がっている。': {
    en: 'Even under heavy pressure, we stayed composed and managed intervals well.',
    es: 'Incluso bajo presión rival supimos gestionar el partido con madurez.'
  },
  '追加点を奪う課題を指摘': { en: 'Note need to kill games earlier', es: 'Señalar necesidad de sentenciar antes' },
  '勝ち切れたのは大きいが、もっと早い時間帯で2点目を奪って楽に試合を終わらせる必要があった。': {
    en: 'Huge win, though finding a second goal earlier would have eased late tension.',
    es: 'Gran triunfo, aunque debimos buscar el segundo gol antes para cerrar el partido.'
  },
  'ベンチワークとチーム一丸を強調': { en: 'Credit substitutes & collective spirit', es: 'Elogiar banquillo y espíritu colectivo' },
  '先発した11人だけでなく、ベンチから途中投入された選手が見事に試合を締めてくれた。全員の勝利だ。': {
    en: 'Both starters and substitutes closed the match superbly—a true team victory.',
    es: 'Titulares y suplentes cerraron el triunfo juntos; victoria de todo el grupo.'
  },
  '終盤劇的ゴール': { en: 'Late Dramatic Winner', es: 'Gol Agónico Final' },
  '日々のフィジカルと走力トレーニングの成果': { en: 'Credit daily fitness & running work', es: 'Destacar preparación física diaria' },
  '90分を通して走り勝つ準備を毎日やってきた。終盤に違いを作れたのは選手たちの努力の賜物だ。': {
    en: 'We train every day to finish stronger over 90 minutes. That late spark rewarded their effort.',
    es: 'Entrenamos cada día para llegar enteros al final. El gol premió su entrega.'
  },
  '勝負をかけた攻撃的采配': { en: 'Explain decisive attacking switch', es: 'Explicar apuesta ofensiva decisiva' },
  '終盤に必ずスペースが空くと見てフレッシュな選手を送り込んだ。狙い通りの時間帯に仕留めてくれた。': {
    en: 'We knew spaces would open late and introduced fresh legs to strike right on cue.',
    es: 'Sabíamos que habría espacios al final y metimos piernas frescas para golpear.'
  },
  '次はもっと早く勝負を決めたい': { en: 'Hope to decide matches earlier next time', es: 'Resolver partidos antes en el futuro' },
  '劇的なゴールは最高だが、心臓には悪いね（笑）。次はもう少し早く主導権を握って勝ちたいところだ。': {
    en: 'Dramatic winners are thrilling, though tough on the heart! Next match we want control earlier.',
    es: 'Los goles finales emocionan, pero hacen sufrir. Buscaremos mandar antes.'
  },
  '得点者の勝負強さを絶賛': { en: 'Praise scorer’s clutch composure', es: 'Elogiar frialdad decisiva del goleador' },
  '終盤失点': { en: 'Late Conceded Goal', es: 'Gol Encajado al Final' },
  '疲労と交代タイミングの反省': { en: 'Review fatigue & sub timing', es: 'Revisar fatiga y momento de cambios' },
  '終盤に足が止まった時間帯があったのは事実だ。ベンチワークやローテーションのタイミングをもう少し工夫すべきだった。': {
    en: 'Legs tired late on—I could have managed rotation and substitutions better.',
    es: 'Faltó frescura al final; debí gestionar mejor la rotación y los cambios.'
  },
  '試合の締め方に厳しい注文': { en: 'Demand sharper late game management', es: 'Exigir mejor cierre de partidos' },
  '85分を過ぎてからの失点は一番避けなければならない。リード時・拮抗時のリスク管理を徹底させたい。': {
    en: 'Conceding after the 85th minute cannot become a habit. Late risk management must improve.',
    es: 'Encajar tras el 85 no puede repetirse; debemos cerrar mejor los encuentros.'
  },
  '過度な消耗の中でも戦った選手を庇う': { en: 'Defend exhausted squad’s shift', es: 'Defender el esfuerzo de un equipo cansado' },
  '連戦の疲れがある中で90分近く集中を保っていた。あの失点だけで選手たちの頑張りを否定したくない。': {
    en: 'Through heavy schedule fatigue, the boys stayed sharp for nearly 90 minutes. One late moment doesn’t erase that.',
    es: 'Con fatiga acumulada sostuvieron el nivel casi todo el partido; no opaca su entrega.'
  },
  'ライン設定の調整を示唆': { en: 'Adjust defensive line compactness', es: 'Ajustar distancia entre líneas' },
  '終盤の守備ラインとボランチ間の距離が少し間延びした。練習でコンパクトさを再確認する。': {
    en: 'Gaps opened slightly between defense and midfield late on; we will drill compactness.',
    es: 'Se estiraron algo las líneas al final; trabajaremos esa compacidad.'
  },
  'ダービーマッチ': { en: 'Derby Clash', es: 'Derbi' },
  'クラブとファンの誇りを語る': { en: 'Speak of club & supporter pride', es: 'Orgullo del club y la afición' },
  'ダービーは単なる勝ち点以上の意味を持つ。今日スタジアムに集まった全員の情熱をピッチにぶつけたつもりだ。': {
    en: 'Derbies mean far more than three points—we channelled the entire stadium’s passion today.',
    es: 'Un derbi vale más que tres puntos; llevamos al campo la pasión de todo el estadio.'
  },
  'あくまでシーズン全体を見据える': { en: 'Keep focus on season picture', es: 'Mantener vista en toda la temporada' },
  'ファンの喜びは理解しているが、来週も大事な試合がある。興奮を抑えて次の準備へ切り替える。': {
    en: 'I share the fans’ pride, yet another key test awaits next week. Stay calm and prepare.',
    es: 'Entiendo la emoción, pero la próxima semana hay otro duelo clave. A preparar ya.'
  },
  '球際・デュエルでの戦いを評価': { en: 'Praise physicality in key duels', es: 'Valorar entrega en duelos individuales' },
  '戦術以上にセカンドボールと1対1の執着心が試される一戦だった。選手は臆せず真正面から戦ってくれた。': {
    en: 'Beyond tactics, it demanded hunger on 50-50s and duels. My players didn’t flinch.',
    es: 'Más allá de táctica, exigía carácter en segundos balones y duelos; cumplieron.'
  },
  '次の対戦へ向け闘志を燃やす': { en: 'Vow strong response in next derby', es: 'Prometer revancha en próximo derbi' },
  'ダービーの借りはダービーで返すしかない。次の再戦では必ずホームのファンに笑顔を届ける。': {
    en: 'Derby setbacks are answered in the return fixture—we will give our home fans joy next time.',
    es: 'En el derbi de vuelta daremos una alegría a nuestra afición en casa.'
  },
  '強豪撃破': { en: 'Giant Killing', es: 'Triunfo ante un Grande' },
  '「自分たちは誰とでも戦える」と自信': { en: '"We can compete with anyone"', es: '"Podemos competir contra cualquiera"' },
  'この勝利は選手たちに計り知れない自信を与える。格上相手でも恐れず自分たちのサッカーを貫けると証明できた。': {
    en: 'This win gives huge belief—we proved we can impose our style against anyone.',
    es: 'Esta victoria da una confianza enorme: demostramos poder competir ante cualquiera.'
  },
  '準備と分析の勝利を強調': { en: 'Credit game plan & preparation', es: 'Destacar preparación y análisis' },
  '偶然の勝利ではない。1週間かけて練り上げたゲームプランを全員が完璧に遂行した必然の結果だ。': {
    en: 'No fluke—every player executed a week of detailed tactical preparation to perfection.',
    es: 'No fue casualidad; todos ejecutaron a la perfección el plan preparado.'
  },
  '浮かれず現実的な目標を維持': { en: 'Stay humble & grounded', es: 'Pies en la tierra sin euforia' },
  '今日だけはファンと一緒に喜んでいいが、明日からまたチャレンジャーとして一戦一戦戦う姿勢は変えない。': {
    en: 'Enjoy tonight with the supporters, then back to work tomorrow with the same hunger.',
    es: 'Disfrutemos hoy con la afición, pero mañana volvemos al trabajo partido a partido.'
  },
  'リーグ・大会全体への宣戦布告': { en: 'Send statement to the division', es: 'Enviar aviso a toda la competición' },
  'これで我々が単なるダークホースではないと周囲も気づいただろう。さらに上を目指して突き進む。': {
    en: 'Everyone now sees we are no mere dark horse. We keep pushing higher.',
    es: 'Ya saben que no somos solo una sorpresa. Seguiremos mirando hacia arriba.'
  },
  '大会敗退': { en: 'Cup Elimination', es: 'Eliminación de Copa' },
  '残されたコンペティションへ総力集中を宣言': { en: 'Refocus fully on remaining targets', es: 'Centrarse en competiciones restantes' },
  '敗退は痛恨だが、立ち止まっている時間はない。残されたリーグ戦とタイトル獲得に全エネルギーを注ぎ込む。': {
    en: 'Exiting hurts, yet there is no time to dwell. Every ounce goes into our remaining competitions.',
    es: 'Duele caer, pero no hay tiempo para lamentos. Todo nuestro foco pasa a la liga.'
  },
  '死闘を演じた選手たちを労う': { en: 'Praise players’ fierce cup effort', es: 'Elogiar entrega del grupo en la copa' },
  '選手たちは出し切った。トーナメントの一発勝負は紙一重。胸を張って次の試合へ向かってほしい。': {
    en: 'The players gave everything; knockout margins are razor-thin. Heads held high.',
    es: 'El equipo lo dejó todo; las eliminatorias se deciden por detalles. Cabeza arriba.'
  },
  '大舞台での経験値を次季の糧に': { en: 'Carry big-stage lessons forward', es: 'Aprovechar experiencia para el futuro' },
  '強豪と真剣勝負できた経験はこのチームにとって大きな財産になる。このレベルで勝ち切る力をさらに磨く。': {
    en: 'Facing elite opponents in knockout ties is priceless experience as we keep growing.',
    es: 'Medirse a rivales de élite deja experiencia clave para seguir creciendo.'
  },
  'スカッド層の厚みの必要性に言及': { en: 'Highlight need for deeper squad depth', es: 'Señalar necesidad de mayor fondo de armario' },
  '過密日程とカップ戦を並行する上で、選手層の充実がいかに重要か再認識させられた。今後の強化ポイントだ。': {
    en: 'Juggling cup runs and league fixtures underlined why squad depth must keep improving.',
    es: 'Compaginar liga y copa demuestra la importancia de ampliar fondo de armario.'
  },
  '負傷離脱懸念': { en: 'Injury Concern', es: 'Preocupación por Lesión' },
  '選手の健康最優先・メディカルに委ねる': { en: 'Put player health first with medics', es: 'Priorizar salud y parte médico' },
  'まずは精密検査の結果を待つ。何より選手のキャリアと健康が第一であり、無理な復帰は絶対にさせない。': {
    en: 'We await full scans—long-term player health comes first and we will never rush recovery.',
    es: 'Esperaremos pruebas médicas; su salud es lo primero y no arriesgaremos.'
  },
  '控え選手の奮起に期待': { en: 'Back squad depth to step up', es: 'Confiar en que suplentes den paso al frente' },
  '離脱は痛いが、これは他の選手にとってチャンスでもある。チーム全体の総合力でこの危機を乗り越える。': {
    en: 'An injury hurts, yet opens opportunities for squad players to step up collectively.',
    es: 'Es una baja sensible, pero también una oportunidad para que otros compañeros brillen.'
  },
  '過密日程と疲労蓄積への懸念を表明': { en: 'Voice concern over fixture congestion', es: 'Expresar preocupación por calendario y fatiga' },
  '連戦が続く中でフィジカル負荷は限界に近い。練習メニューとコンディショニング管理を見直す必要がある。': {
    en: 'Physical load across this run is near limits; we will adjust training and recovery plans.',
    es: 'La carga física del calendario es extrema; ajustaremos sesiones y recuperación.'
  },
  '戦術変更での穴埋めを示唆': { en: 'Adapt tactical shape to cover absence', es: 'Ajustar esquema para cubrir baja' },
  '代わりの選手の特徴に合わせて少しシステムや役割を調整するかもしれない。解決策は十分にある。': {
    en: 'We may tweak roles and shape to suit available players—we have solutions.',
    es: 'Quizá ajustemos roles y sistema según los disponibles; hay soluciones.'
  },
  '若手躍動': { en: 'Youth Breakthrough', es: 'Irrupción Juvenil' },
  '年齢に関係なく実力で起用したと断言': { en: 'Selected purely on merit, not age', es: 'Jugó por mérito propio, sin mirar edad' },
  '練習での取り組みを見れば起用は当然だった。うちでは年齢ではなくピッチでのパフォーマンスだけが基準だ。': {
    en: 'Training form earned that start. Performance—not age—decides our lineup.',
    es: 'Se ganó el puesto entrenando. Aquí manda el rendimiento, no la edad.'
  },
  '過度な期待から守り段階的成長を強調': { en: 'Protect youngster from excess hype', es: 'Cuidar progresión sin excesiva presión' },
  '才能は本物だが、まだ若い。メディアの皆さんも焦らず温かく見守ってほしい。着実に育てていく。': {
    en: 'Real talent, still very young. Let’s develop him steadily without overwhelming pressure.',
    es: 'Talento real, pero muy joven. Llevémoslo paso a paso sin sobrecargarle.'
  },
  '定位置争いへのさらなる刺激を促す': { en: 'Encourage push for starting spot', es: 'Motivar competencia por titularidad' },
  '今日のようなプレーを続ければレギュラーも遠くない。先輩たちにとっても良い刺激になっている。': {
    en: 'Keep delivering like today and a regular place beckons—great competition for veterans too.',
    es: 'Si sigue así estará cerca del once; es gran estímulo para todo el grupo.'
  },
  'クラブの育成方針・スカウト陣を称賛': { en: 'Praise academy staff & scouts', es: 'Elogiar cantera y ojeadores' },
  '素晴らしいタレントを育ててくれた育成スタッフの功績も大きい。クラブの未来は間違いなく明るい。': {
    en: 'Huge credit to our academy coaches and scouts—the club’s future is bright.',
    es: 'Gran mérito de entrenadores de cantera y ojeadores; el futuro ilusiona.'
  },
  '主力不振への質問': { en: 'Star Player Form', es: 'Estado de una Figura' },
  '絶対的信頼を強調して全面擁護': { en: 'Back key star 100%', es: 'Respaldo total al jugador clave' },
  '相手マークの厳しさと戦術的課題を説明': { en: 'Note tight marking & team support', es: 'Explicar marcaje rival y apoyos' },
  '今日は相手が彼に2人、3人とマークをつけてきた。彼を孤立させない周りのサポートを改善するのは私の仕事だ。': {
    en: 'They doubled and tripled up on him; my job is creating better support around him.',
    es: 'Recibió marcajes dobles y triples; debo darle mejores apoyos alrededor.'
  },
  '聖域なき定位置争いを示唆': { en: 'Reiterate no guaranteed spots', es: 'Recordar que nadie tiene puesto fijo' },
  '誰であってもパフォーマンスが基準に届かなければ競争は避けられない。練習での反応を見てスタメンを決める。': {
    en: 'Every place must be earned through performance and training intensity.',
    es: 'Nadie tiene el puesto garantizado si baja el rendimiento; decide el entrenamiento.'
  },
  '疲労考慮・コンディション回復に言及': { en: 'Cite workload & conditioning recovery', es: 'Mencionar fatiga y recuperación física' },
  'ここ数試合続けてフル稼働してもらっていた。蓄積疲労も考慮し、ベストな状態で戻れるようケアしたい。': {
    en: 'He has played heavy minutes across recent fixtures—we will manage his recovery carefully.',
    es: 'Lleva muchos minutos seguidos; cuidaremos su recuperación para ver su mejor versión.'
  },
  '連勝街道': { en: 'Winning Streak', es: 'Racha de Victorias' },
  '「慢心が最大の敵」と引き締め': { en: 'Warn against complacency', es: 'Advertir contra la relajación' },
  '連勝は喜ばしいが、慢心が生まれた瞬間に足元を掬われる。勝って兜の緒を締め、基本に忠実であり続ける。': {
    en: 'Wins are great, yet complacency punishes you fast. Stay sharp and grounded.',
    es: 'La racha ilusiona, pero confiarse sería fatal. Hay que mantener humildad.'
  },
  '勢いを全面に出しさらなる連勝を狙う': { en: 'Ride momentum for more wins', es: 'Aprovechar inercia para seguir ganando' },
  '今ロッカールームには「負ける気がしない」というポジティブな空気が流れている。この波に乗ってどこまでも行く。': {
    en: 'Belief inside the dressing room is soaring right now—we intend to ride this wave.',
    es: 'El vestuario rebosa confianza ahora mismo; queremos prolongar esta gran inercia.'
  },
  'コンディション管理とローテーションの重要性を語る': { en: 'Highlight smart rotation & fitness', es: 'Destacar rotación y gestión física' },
  '好調を維持するには疲れを溜めないこと。ベンチメンバーも含めた総力戦で連勝を伸ばしたい。': {
    en: 'Keeping form sharp means rotating smartly and trusting the entire squad.',
    es: 'Mantener este nivel exige rotar bien y contar con toda la plantilla.'
  },
  '毎日のトレーニングの質の高さを強調': { en: 'Credit daily training standards', es: 'Elogiar nivel diario en entrenamientos' },
  '試合の結果は週間の練習の鏡だ。競争心とリスペクトを両立できている今のスカッドを誇りに思う。': {
    en: 'Matchday results mirror weekly training. Proud of this squad’s hunger and respect.',
    es: 'El partido refleja la semana de entrenamiento; orgulloso de su entrega.'
  },
  '未勝利脱出への質問': { en: 'Breaking Winless Run', es: 'Salir de Mala Racha' },
  'ここ数試合白星から遠ざかっており、プレッシャーも増しているのではないでしょうか。現状をどう打破しますか？': {
    en: 'Pressure is mounting amid a winless run—how do you plan to turn things around?',
    es: 'Crece la presión tras varios partidos sin ganar. ¿Cómo cambiarán la dinámica?'
  },
  '冷静さとデータに基づく信頼を語る': { en: 'Stay calm & trust underlying metrics', es: 'Calma y confianza en los datos' },
  '周囲の雑音は気にしていない。チャンスクリエイト数など内容は改善しており、1勝すれば流れは劇的に変わる。': {
    en: 'I ignore outside noise. Chance creation is improving—one win can flip the momentum.',
    es: 'No miro el ruido externo. Generamos ocasiones y un triunfo cambiará la dinámica.'
  },
  'システムやメンバー刷新を検討': { en: 'Consider fresh XI or shape tweak', es: 'Valorar cambios tácticos o de nombres' },
  '同じことを繰り返して違う結果は望めない。次節に向けて戦術面・起用面で思い切った変化を加えることも視野に入れる。': {
    en: 'Doing the same thing won’t change outcomes—bold tactical or lineup tweaks are on the table.',
    es: 'Hacer lo mismo no cambiará resultados; valoramos ajustes en sistema y once.'
  },
  '団結と不退転の覚悟を示す': { en: 'Show collective resolve & unity', es: 'Mostrar unión y firmeza total' },
  '苦しい時こそクラブの真価が問われる。スタッフも選手も誰一人下を向いていない。必ずこのトンネルを抜ける。': {
    en: 'Tough runs reveal true character. Staff and players stand united—we will come through this.',
    es: 'Los momentos duros definen al grupo. Cuerpo técnico y vestuario siguen unidos.'
  },
  'まず失点を減らす現実路線へ': { en: 'Prioritize clean sheets first', es: 'Priorizar solidez y dejar puerta a cero' },
  '勝てない時期はまず無失点で試合を終えることが特効薬になる。守備の堅さを取り戻すところから再構築する。': {
    en: 'During a slump, keeping clean sheets is the best cure. We rebuild from defensive solidity.',
    es: 'En malas rachas, dejar la portería a cero es la mejor medicina.'
  },
  '戦術・疲労マネジメント': { en: 'Tactics & Fatigue Management', es: 'Táctica y Gestión Física' },
  '本日の試合運びにおける戦術選択と、選手のスタミナ・疲労マネジメントについて指揮官の手応えをお聞かせください。': {
    en: 'How do you assess your tactical choices and squad fatigue management in today’s match?',
    es: '¿Cómo valora sus decisiones tácticas y gestión del desgaste físico hoy?'
  },
  '状況に応じた柔軟な修正を評価': { en: 'Praise flexible in-game adjustments', es: 'Elogiar capacidad de ajuste táctico' },
  '相手の出方に合わせてプレスの位置やテンポを調整できた。選手たちの戦術的柔軟性には手応えを感じている。': {
    en: 'We adapted pressing height and tempo cleanly to their shape—credit the squad’s tactical IQ.',
    es: 'Ajustamos altura de presión y ritmo según el rival; gran respuesta táctica.'
  },
  '連戦を見据えた体調管理を重視': { en: 'Focus on long-haul fitness care', es: 'Priorizar cuidado físico en el maratón' },
  'シーズンは長いマラソンだ。疲労の蓄積具合を見ながら、ベストのコンディションで次の試合を迎えられるようマネジメントしていく。': {
    en: 'The season is a marathon—we monitor fatigue closely so players peak for each fixture.',
    es: 'La temporada es una maratón; controlamos la fatiga para llegar bien al próximo reto.'
  },
  '高いインテンシティの継続を要求': { en: 'Demand relentless match intensity', es: 'Exigir intensidad constante' },
  '我々のスタイルは激しいプレッシングと切り替えの速さが命だ。体力的にきつい場面でも基準を落とさず戦いたい。': {
    en: 'Our identity depends on aggressive pressing and fast transitions—we never drop our intensity.',
    es: 'Nuestra identidad exige presión intensa y transiciones rápidas incluso fatigados.'
  },
  '細部の連係向上へ課題を設定': { en: 'Target sharper attacking link-up', es: 'Mejorar precisión en fase ofensiva' },
  'ボール保持時のポジショニングにはまだ伸び代がある。映像を振り返り、次の練習で攻撃の質を高めたい。': {
    en: 'Positional structure on the ball still has upside; we will sharpen final-third play in training.',
    es: 'Aún hay margen en nuestro posicionamiento con balón; lo puliremos esta semana.'
  },
  '次節・ファンへのメッセージ': { en: 'Next Match & Message to Fans', es: 'Próximo Partido y Afición' },
  '熱い声援への感謝と次の勝利を約束': { en: 'Thank fans & vow next win', es: 'Agradecer apoyo y prometer entrega' },
  '今日も素晴らしい雰囲気を作ってくれたサポーターに感謝したい。次節もピッチで全力を尽くし、誇れる試合を見せる。': {
    en: 'Huge thanks to our supporters for an electric atmosphere—we will give everything again next match.',
    es: 'Gracias a la afición por el gran ambiente; volveremos a dejarlo todo el próximo partido.'
  },
  '目標達成へ強い決意を宣言': { en: 'Reaffirm commitment to season goals', es: 'Reafirmar compromiso con los objetivos' },
  '我々の目標はブレない。目の前の1試合1試合に勝利し、シーズンの終わりに全員で歓喜を分かち合いたい。': {
    en: 'Our targets never waver. One match at a time toward celebrating together at season’s end.',
    es: 'Nuestros objetivos siguen intactos: partido a partido hasta celebrar juntos al final.'
  },
  'まずはリカバリーと入念な準備を強調': { en: 'Emphasize recovery & sharp prep', es: 'Priorizar recuperación y análisis rival' },
  '今日の疲れをしっかり抜いた上で、次の対戦相手の分析に入る。謙虚に、そして貪欲に準備を進めるだけだ。': {
    en: 'First we recover properly, then analyze our next opponent with humility and hunger.',
    es: 'Primero toca recuperar bien y enseguida analizar al siguiente rival con humildad.'
  },
  'チーム・フロント・ファンの結束を呼びかけ': { en: 'Call for unity across whole club', es: 'Llamar a la unión de club y afición' },
  '良い時も苦しい時も一つになって戦えるのがこのクラブの強みだ。引き続き熱いサポートをお願いしたい。': {
    en: 'Standing united through highs and lows is this club’s superpower—thank you for backing us.',
    es: 'Permanecer unidos en las buenas y malas es la fuerza de este club.'
  },
  '2026/27シーズン サッカー界の最新動向': {
    en: '2026/27 Season Global Football Roundup',
    es: 'Actualidad Futbolística Temporada 2026/27'
  },
  '2026/27シーズンの開幕に向けた各クラブの動きが活発化しています。': {
    en: 'Clubs across the globe are ramping up preparations ahead of the 2026/27 kickoff.',
    es: 'Los clubes aceleran preparativos de cara al arranque de la temporada 2026/27.'
  },

  // SNS persona perspective labels & comment extra bits
  '団結・前向き': { en: 'Unity & Optimism', es: 'Unión y Optimismo' },
  '市場総括分析': { en: 'Window Summary', es: 'Resumen de Mercado' },
  '編成への不満': { en: 'Squad Depth Concern', es: 'Crítica de Plantilla' },
  '監督支持・結束': { en: 'Manager Support', es: 'Apoyo al Técnico' },
  '次市場への期待': { en: 'Next Window Hope', es: 'Ilusión Futuro Mercado' },
  'パニックバイ回避評価': { en: 'Smart Restraint', es: 'Mesura en Fichajes' },
  '戦術運用展望': { en: 'Tactical Outlook', es: 'Visión Táctica' },
  '財務規律評価': { en: 'Financial Discipline', es: 'Disciplina Financiera' },
  '若手台頭期待': { en: 'Youth Opportunity', es: 'Oportunidad Cantera' },
  '他クラブの反応': { en: 'Rival View', es: 'Visión Rival' },
  '中立総括': { en: 'Neutral Take', es: 'Opinión Neutral' },
  'ジョーク・解放感': { en: 'Banter & Relief', es: 'Humor' },
  '残留歓喜': { en: 'Delight at Renewal', es: 'Alegría Renovación' },
  '戦力継続評価': { en: 'Continuity Praise', es: 'Continuidad Clave' },
  '条件・活躍要求': { en: 'High Expectations', es: 'Exigencia de Nivel' },
  '監督信頼の証': { en: 'Backing the Project', es: 'Fe en el Proyecto' },
  '編成の前進': { en: 'Squad Planning', es: 'Planificación' },
  '現有戦力重視': { en: 'Core Continuity', es: 'Priorizar Núcleo' },
  '戦術基盤安定': { en: 'Tactical Core', es: 'Base Táctica' },
  '資産防衛・経営': { en: 'Asset Protection', es: 'Gestión Económica' },
  '育成環境評価': { en: 'Mentorship Value', es: 'Entorno Cantera' },
  '他サポの本音': { en: 'Rival Confession', es: 'Opinión Rival' },
  '中立的評価': { en: 'Neutral View', es: 'Análisis Neutral' },
  'ユーモア・安心': { en: 'Witty Relief', es: 'Humor' },
  '感謝と別れ': { en: 'Warm Farewell', es: 'Gratitud y Despedida' },
  '客観的整理': { en: 'Objective Take', es: 'Análisis Objetivo' },
  '資産流出批判': { en: 'Asset Loss Critique', es: 'Crítica por Salida Libre' },
  '新陳代謝支持': { en: 'Squad Refresh', es: 'Renovación de Ciclo' },
  '代役補強期待': { en: 'Replacement Hope', es: 'Espera de Sustituto' },
  '後任への慎重論': { en: 'Replacement Caution', es: 'Cautela en Relevo' },
  '戦術への影響': { en: 'Tactical Impact', es: 'Impacto Táctico' },
  '給与枠整理評価': { en: 'Wage Cap Relief', es: 'Alivio Salarial' },
  '世代交代期待': { en: 'Youth Transition', es: 'Relevo Generacional' },
  '他クラブの関心': { en: 'Rival Interest', es: 'Interés Externo' },
  '中立的感想': { en: 'Neutral View', es: 'Opinión Neutral' },
  '別れとユーモア': { en: 'Lighthearted Farewell', es: 'Humor y Despedida' },
  '加入歓喜': { en: 'Signing Hype', es: 'Ilusión por Fichaje' },
  '客観・編成評価': { en: 'Squad Assessment', es: 'Evaluación Objetiva' },
  '結果への厳しい目': { en: 'High Pressure', es: 'Exigencia Inmediata' },
  '監督・方針支持': { en: 'Project Alignment', es: 'Respaldo al Técnico' },
  '補強実現の熱狂': { en: 'Window Joy', es: 'Euforia de Mercado' },
  '慎重・適正警戒': { en: 'Fit Caution', es: 'Cautela de Encaje' },
  '戦術適性評価': { en: 'Tactical Fit', es: 'Encaje Táctico' },
  '移籍金・財務評価': { en: 'Fee & ROI Take', es: 'Análisis Financiero' },
  '若手起用視点': { en: 'Youth Pathway', es: 'Vista Cantera' },
  'ライバルの警戒': { en: 'Rival Concern', es: 'Cautela Rival' },
  '中立的注目': { en: 'Neutral Spotlight', es: 'Interés Neutral' },
  'ジョーク・祝祭感': { en: 'Celebration Banter', es: 'Humor Festivo' },
  '別れとエール': { en: 'Best Wishes', es: 'Despedida y Ánimo' },
  '客観的分析': { en: 'Measured View', es: 'Análisis Frío' },
  '戦力低下懸念': { en: 'Depth Warning', es: 'Riesgo en Plantilla' },
  '監督判断支持': { en: 'Manager Backing', es: 'Apoyo al Técnico' },
  '再投資への期待': { en: 'Reinvestment Hope', es: 'Reinversión Esperada' },
  '流出警戒': { en: 'Exit Skepticism', es: 'Dudas por Salida' },
  '戦術・編成影響': { en: 'Tactical Shift', es: 'Efecto Táctico' },
  '売却益・財務評価': { en: 'Profit & FFP', es: 'Balance Económico' },
  '若手チャンス視点': { en: 'Youth Door Open', es: 'Hueco para Jóvenes' },
  '相手・他サポ反応': { en: 'Opposition Take', es: 'Reacción Externa' },
  '中立的見解': { en: 'Neutral Take', es: 'Opinión Neutral' },
  'ユーモア・惜別': { en: 'Fond Banter', es: 'Humor' },
  '悔しさと切り替え': { en: 'Moving On', es: 'Pasar Página' },
  '冷静な撤退評価': { en: 'Smart Walkaway', es: 'Retirada Sensata' },
  'フロント交渉批判': { en: 'Board Criticism', es: 'Crítica a Directiva' },
  '監督擁護・プランB': { en: 'Back Manager Plan B', es: 'Apoyo y Plan B' },
  '代案補強待望': { en: 'Target Pivot Hope', es: 'Esperando Plan B' },
  '無理押し回避評価': { en: 'No Overpaying', es: 'Evitar Sobrecoste' },
  '戦術上の代案': { en: 'Tactical Alternatives', es: 'Opciones Tácticas' },
  '財務規律の勝利': { en: 'Budget Protected', es: 'Presupuesto Protegido' },
  '若手登用推し': { en: 'Promote Academy', es: 'Apostar por Cantera' },
  'ライバルの本音': { en: 'Rival Relief', es: 'Alivio Rival' },
  '中立の反応': { en: 'Neutral Take', es: 'Postura Neutral' },
  '皮肉・ジョーク': { en: 'Sarcastic Banter', es: 'Humor Irónico' },
  '絶対慰留希望': { en: 'Must Keep Him', es: 'Intransferible' },
  '去就の冷静分析': { en: 'Measured Future View', es: 'Análisis de Futuro' },
  '安売り・流出反対': { en: 'No Cheap Sales', es: 'No Malvender' },
  '監督判断に委ねる': { en: 'Trust the Boss', es: 'Decide el Técnico' },
  '売却益再投資案': { en: 'Reinvest Proceeds', es: 'Reinvertir Venta' },
  '補強代案への懐疑': { en: 'Replacement Doubt', es: 'Duda de Relevo' },
  '戦術代替困難': { en: 'Hard to Replace', es: 'Irremplazable Táctico' },
  '財務・売り時計算': { en: 'Valuation Timing', es: 'Momento Financiero' },
  '育成と継承': { en: 'Youth Succession', es: 'Relevo Juvenil' },
  'ジョーク・抵抗感': { en: 'Defiant Humor', es: 'Humor Defensivo' },
  '熱狂・獲得熱望': { en: 'Transfer Fever', es: 'Euforia' },
  '状況整理・分析': { en: 'Situation Check', es: 'Análisis de Situación' },
  '批判・疑問視': { en: 'Skeptical Critique', es: 'Crítica' },
  '監督方針支持': { en: 'Back Manager', es: 'Apoyo al Técnico' },
  '補強期待': { en: 'Signing Hopes', es: 'Ilusión de Fichajes' },
  '補強反対・懐疑': { en: 'Signing Doubt', es: 'Escepticismo' },
  '戦術面分析': { en: 'Tactical Fit', es: 'Análisis Táctico' },
  '経営・財務視点': { en: 'Financial View', es: 'Vista Financiera' },
  '若手起用論': { en: 'Youth View', es: 'Opinión Cantera' },
  'ライバル反応': { en: 'Rival Reaction', es: 'Reacción Rival' },
  '会見への反応': { en: 'Presser Reaction', es: 'Reacción a Rueda' },
  '戦略・相場懸念': { en: 'Price Caution', es: 'Cautela de Precio' },
  '監督発言に期待': { en: 'Backed Quote', es: 'Ilusión por Declaración' },
  '煙幕議論': { en: 'Smokescreen Debate', es: 'Debate de Estrategia' },
  '報道一蹴に納得': { en: 'Rumor Dismissed', es: 'Rumor Descartado' },
  '外交的回答を評価': { en: 'Diplomatic Answer', es: 'Respuesta Diplomática' },
  'ライバル視点': { en: 'Rival Perspective', es: 'Perspectiva Rival' },
  '戦術分析': { en: 'Tactical Analysis', es: 'Análisis Táctico' },
  '若手応援・起用論': { en: 'Youth Support', es: 'Apoyo Cantera' },
  '経営・収益視点': { en: 'Financial Angle', es: 'Vista Económica' },
  '厳しい注文': { en: 'Strict Standards', es: 'Exigencia Alta' },
  '批判・危機感': { en: 'Harsh Criticism', es: 'Crítica Dura' },
  '監督擁護': { en: 'Manager Backing', es: 'Defensa al Técnico' },
  '慎重・既存重視': { en: 'Core First', es: 'Cautela y Núcleo' },
  '冷静分析': { en: 'Calm Analysis', es: 'Análisis Sereno' },
  '中立視点': { en: 'Neutral View', es: 'Vista Neutral' },
  '歓喜・応援': { en: 'Jubilation', es: 'Euforia' },
  '熱い後押し': { en: 'Loyal Backing', es: 'Aliento Fiel' },
  'シビアな要求': { en: 'High Expectations', es: 'Máxima Exigencia' },
  '経営・財務分析': { en: 'Financial Outlook', es: 'Análisis Financiero' },
  '戦術展望': { en: 'Tactical Outlook', es: 'Previsión Táctica' },
  '若手起用期待': { en: 'Youth Hopes', es: 'Ilusión Cantera' },
  'ユーモア': { en: 'Banter', es: 'Humor' },
  '監督支持': { en: 'Backing Manager', es: 'Apoyo al Técnico' },
  '歓迎・期待': { en: 'Warm Welcome', es: 'Bienvenida' },
  // FIFA Ranking Expectations (all 120 nations)
  'ワールドカップ優勝・欧州制覇': { en: 'Win World Cup & Euros', es: 'Ganar Mundial y Eurocopa' },
  '世界王者争い・欧州優勝候補': { en: 'World Title Contender · Euro Favorite', es: 'Aspirante Mundial y Favorito Eurocopa' },
  '主要国際大会での悲願の優勝': { en: 'Win a Major International Trophy', es: 'Ganar un Gran Título Internacional' },
  'ベスト4以上進出': { en: 'Reach Semi-Finals+', es: 'Alcanzar Semifinales o más' },
  '主要大会ベスト4進出': { en: 'Major Tournament Semi-Finals', es: 'Semifinales en Gran Torneo' },
  'ベスト8以上・新世代融合': { en: 'Quarter-Finals+ & Integrate Youth', es: 'Cuartos o más e Integrar Jóvenes' },
  'W杯本大会上位進出・復権': { en: 'Deep World Cup Run & Revival', es: 'Gran Papel Mundialista y Resurgir' },
  '主要大会ベスト4・王座奪還': { en: 'Major Semi-Finals & Reclaim Crown', es: 'Semifinales y Reconquistar el Trono' },
  'W杯ベスト8・コパ上位': { en: 'World Cup QF & Copa América Contender', es: 'Cuartos del Mundial y Copa América' },
  'W杯出場・決勝T進出': { en: 'World Cup Qualification & Knockout Stage', es: 'Clasificar y Octavos del Mundial' },
  '主要大会決勝トーナメント進出': { en: 'Major Tournament Knockout Stage', es: 'Fase Eliminatoria en Gran Torneo' },
  'アフリカ制覇・W杯上位': { en: 'Win AFCON & Strong World Cup Run', es: 'Ganar AFCON y Brillar en el Mundial' },
  'W杯ベスト8以上・アジア杯優勝': { en: 'World Cup QF+ & Win Asian Cup', es: 'Cuartos Mundial y Ganar Copa Asiática' },
  '北中米王者・W杯ベスト16以上': { en: 'CONCACAF Champions & WC R16+', es: 'Campeón CONCACAF y Octavos Mundial' },
  'AFCON優勝・W杯決勝T進出': { en: 'Win AFCON & WC Knockout Stage', es: 'Ganar AFCON y Octavos del Mundial' },
  'W杯・EURO決勝T進出': { en: 'WC & Euro Knockout Stage', es: 'Fase Eliminatoria Mundial y Eurocopa' },
  '北中米覇権・W杯決勝T進出': { en: 'CONCACAF Title & WC Knockout Stage', es: 'Dominar CONCACAF y Octavos Mundial' },
  '主要大会グループ突破': { en: 'Advance Past Major Group Stage', es: 'Superar Fase de Grupos' },
  'W杯出場・アジア杯上位': { en: 'World Cup Qualification & Asian Cup Push', es: 'Ir al Mundial y Destacar en Asia' },
  '主要大会本戦出場・躍進': { en: 'Qualify & Impress at Major Tournaments', es: 'Clasificar y Sorprender en Torneos' },
  'W杯決勝T・アジア制覇': { en: 'WC Knockout Stage & Win Asian Cup', es: 'Octavos Mundial y Ganar Copa Asiática' },
  'W杯本戦出場': { en: 'Qualify for the World Cup', es: 'Clasificar al Mundial' },
  'EURO・W杯予選突破': { en: 'Qualify for Euros & World Cup', es: 'Superar Clasificación Euro y Mundial' },
  'W杯出場・アジア上位': { en: 'World Cup Berth & Top Asian Finish', es: 'Ir al Mundial y Top en Asia' },
  '主要大会本戦進出・ベスト8目標': { en: 'Major Finals & Target Quarter-Finals', es: 'Fase Final y Meta de Cuartos' },
  '主要大会予選突破': { en: 'Qualify for Major Tournaments', es: 'Clasificar a Grandes Torneos' },
  '本大会出場': { en: 'Reach Major Finals', es: 'Clasificar a la Fase Final' },
  'EURO・ネーションズ上位': { en: 'Strong Euro & Nations League Run', es: 'Buen Papel Euro y Nations League' },
  'W杯グループ突破': { en: 'Reach World Cup Knockout Stage', es: 'Superar Grupos del Mundial' },
  'AFCON優勝・W杯出場': { en: 'Win AFCON & Qualify for World Cup', es: 'Ganar AFCON e Ir al Mundial' },
  '南米予選上位争い': { en: 'Compete in CONMEBOL Qualifying', es: 'Competir en Eliminatorias CONMEBOL' },
  'W杯・EURO本戦出場': { en: 'Qualify for World Cup & Euros', es: 'Clasificar a Mundial y Eurocopa' },
  'AFCON上位・W杯出場': { en: 'Strong AFCON Run & WC Berth', es: 'Destacar en AFCON e Ir al Mundial' },
  'W杯プレーオフ圏内': { en: 'Reach World Cup Play-offs', es: 'Puestos de Repesca Mundialista' },
  'AFCON連覇・W杯突破': { en: 'Defend AFCON & WC Group Stage', es: 'Retener AFCON y Pasar Grupos WC' },
  '親善試合強化': { en: 'Friendly Match Development', es: 'Desarrollo en Amistosos' },
  'AFCON制覇・W杯出場': { en: 'Win AFCON & World Cup Qualification', es: 'Ganar AFCON y Clasificar al Mundial' },
  '本戦復帰': { en: 'Return to Major Finals', es: 'Volver a una Fase Final' },
  'EURO・W杯出場': { en: 'Reach Euros & World Cup', es: 'Estar en Eurocopa y Mundial' },
  'W杯・EURO本戦進出': { en: 'Qualify for World Cup & Euros', es: 'Clasificar a Mundial y Eurocopa' },
  'W杯出場': { en: 'Qualify for World Cup', es: 'Clasificar al Mundial' },
  '初のW杯出場': { en: 'Maiden World Cup Qualification', es: 'Primera Clasificación al Mundial' },
  'EURO・W杯本戦進出': { en: 'Reach Euro & World Cup Finals', es: 'Llegar a Eurocopa y Mundial' },
  '世代交代と予選突破': { en: 'Squad Renewal & Qualifying Push', es: 'Recambio Generacional y Clasificación' },
  'W杯初出場': { en: 'First-Ever World Cup Appearance', es: 'Debut Histórico en un Mundial' },
  '北中米上位・W杯出場': { en: 'Top CONCACAF & World Cup Berth', es: 'Top CONCACAF y Billete al Mundial' },
  'アジア杯上位': { en: 'Asian Cup Contender', es: 'Competir en Copa Asiática' },
  '主要大会進出': { en: 'Qualify for Major Finals', es: 'Acceder a Torneos Principales' },
  'AFCON上位': { en: 'Strong AFCON Campaign', es: 'Buen Papel en AFCON' },
  'W杯予選突破': { en: 'Advance Through WC Qualifying', es: 'Superar Eliminatorias al Mundial' },
  'EURO予選善戦': { en: 'Competitive Euro Qualifying', es: 'Competir en Clasificación Euro' },
  'AFCONベスト8': { en: 'AFCON Quarter-Finals', es: 'Cuartos de Final AFCON' },
  'AFCON出場': { en: 'Qualify for AFCON', es: 'Clasificar a la AFCON' },
  'ゴールドカップ上位': { en: 'Strong Gold Cup Run', es: 'Destacar en Copa Oro' },
  '本大会連続出場': { en: 'Consecutive Finals Appearances', es: 'Clasificaciones Consecutivas' },
  'アジア上位定着': { en: 'Establish Top Asian Status', es: 'Consolidarse entre Mejores de Asia' },
  'EURO予選突破': { en: 'Qualify for UEFA Euros', es: 'Clasificar a la Eurocopa' },
  'ネーションズ昇格': { en: 'Nations League Promotion', es: 'Ascenso en Nations League' },
  '2大会連続本戦出場': { en: 'Back-to-Back Major Finals', es: 'Dos Fases Finales Seguidas' },
  '予選プレーオフ進出': { en: 'Reach Qualifying Play-offs', es: 'Alcanzar la Repesca' },
  '堅守で格上撃破': { en: 'Solid Defense & Giant-Killing', es: 'Solidez Defensiva y Sorpresas' },
  'W杯・AFCON復権': { en: 'World Cup & AFCON Revival', es: 'Resurgir en Mundial y AFCON' },
  '南米予選健闘': { en: 'Competitive CONMEBOL Campaign', es: 'Luchar en Eliminatorias' },
  'W杯予選上位': { en: 'Strong WC Qualifying Push', es: 'Pelea en Eliminatorias WC' },
  '予選善戦': { en: 'Competitive Qualifying Run', es: 'Buena Fase Clasificatoria' },
  '初のEURO本戦': { en: 'Maiden UEFA Euro Finals', es: 'Primera Eurocopa' },
  'アジア3次予選健闘': { en: 'Competitive AFC 3rd Round', es: 'Competir en 3.ª Ronda AFC' },
  '若手育成・予選躍進': { en: 'Youth Growth & Qualifying Push', es: 'Cantera y Salto en Clasificación' },
  'OFC王者・W杯出場': { en: 'OFC Champions & World Cup Berth', es: 'Campeón OFC y Billete al Mundial' },
  'AFCON復帰': { en: 'Return to AFCON Finals', es: 'Volver a la AFCON' },
  'ゴールドカップ出場': { en: 'Qualify for Gold Cup', es: 'Clasificar a la Copa Oro' },
  'AFCON躍進': { en: 'Deep AFCON Run', es: 'Gran Papel en AFCON' },
  'アジア杯出場': { en: 'Qualify for Asian Cup', es: 'Clasificar a Copa Asiática' },
  'W杯再出場挑戦': { en: 'Push for World Cup Return', es: 'Luchar por Volver al Mundial' },
  'ゴールドカップ突破': { en: 'Gold Cup Group Stage Progress', es: 'Superar Grupos en Copa Oro' },
  'ダークホース躍進': { en: 'Dark Horse Breakthrough', es: 'Revelación en Eliminatorias' },
  '初の主要大会出場': { en: 'First Major Tournament Finals', es: 'Primer Gran Torneo' },
  '東南アジア王者・アジア杯躍進': { en: 'ASEAN Leaders & Asian Cup Push', es: 'Rey del Sudeste y Copa Asiática' },
  'ゴールドカップ決勝T': { en: 'Gold Cup Knockout Stage', es: 'Cuartos en Copa Oro' },
  '欧州予選善戦': { en: 'Competitive European Qualifying', es: 'Competir en Europa' },
  'ネーションズ健闘': { en: 'Solid Nations League Campaign', es: 'Buen Papel en Nations League' },
  'W杯初出場挑戦': { en: 'Bid for First World Cup', es: 'Objetivo Primer Mundial' },
  'ネーションズ残留': { en: 'Nations League Survival', es: 'Mantener Categoría en Nations' },
  'アジア杯突破': { en: 'Asian Cup Knockout Stage', es: 'Pasar Grupos en Copa Asiática' },
  '欧州予選健闘': { en: 'Competitive European Qualifying', es: 'Buen Papel en Europa' },
  'OFC上位進出': { en: 'Top OFC Finish', es: 'Podio en Oceanía' },
  'OFC健闘': { en: 'Competitive OFC Run', es: 'Competir en Oceanía' },
  'OFC上位挑戦': { en: 'Challenge Top OFC Spots', es: 'Pelear Arriba en Oceanía' },
  '本戦出場': { en: 'Reach Finals', es: 'Clasificar al Torneo' },
  '本大会復帰': { en: 'Return to Finals', es: 'Regresar al Torneo' },
  'アジア杯ベスト8目標': { en: 'Asian Cup Quarter-Finals', es: 'Cuartos en Copa Asiática' },
  // Career & Club Vision Untagged/Exact strings
  '2026/27公式選手名鑑・最新データ基準の全クラブ始動！': { en: 'All Clubs Kick Off 2026/27 With Official Updated Squads!', es: '¡Todos los Clubes Arrancan la 2026/27 con Plantillas Oficiales!' },
  'A: 「絶対に非売品だ」と完全拒否の声明を出す': { en: 'A: Issue a firm public statement: "Strictly not for sale"', es: 'A: Declarar firmemente que es intransferible' },
  '国内リーグ制覇およびUEFAチャンピオンズリーグ（CL）ベスト8以上': { en: 'Win the Domestic League & Reach UCL Quarter-Finals+', es: 'Ganar la Liga Nacional y Alcanzar Cuartos de UCL' },
  '欧州CL決勝進出および国内カップ戦を含む複数タイトル（トレブル）挑戦': { en: 'Reach the UCL Final & Challenge for Multiple Trophies', es: 'Alcanzar la Final de UCL y Luchar por Múltiples Títulos' },
  '欧州の覇権を握る黄金期・世界No.1フットボールブランドの継続': { en: 'Establish a European Dynasty & World #1 Football Brand', es: 'Consolidar una Era Dorada y Marca Líder Mundial' },
  'J1リーグ優勝および天皇杯・ルヴァンカップ制覇の国内タイトル奪還': { en: 'Win the J1 League & Reclaim Domestic Cup Honours', es: 'Ganar la J1 League y Conquistar Copas Nacionales' },
  'ACLエリート（アジア最高峰）でのタイトル獲得および連覇体制': { en: 'Win the AFC Champions League Elite & Build Dominance', es: 'Conquistar la ACL Elite y Consolidar Hegemonía' },
  'クラブワールドカップでの世界強豪との対峙、アジアの盟主確立': { en: 'Compete Against Global Giants at FIFA Club World Cup', es: 'Medirse a Gigantes en el Mundial de Clubes' },
  '2部リーグ優勝または自動昇格枠の獲得（1年での1部復帰）': { en: 'Win 2nd Division Title or Automatic Promotion (Year 1)', es: 'Ganar la 2.ª División o Ascenso Automático en 1 Año' },
  '1部リーグ残留および中位定着（勝ち点42以上）': { en: 'Secure 1st Division Survival & Mid-Table Stability (42+ pts)', es: 'Permanencia en Primera y Estabilidad (42+ pts)' },
  '1部上位進出（トップ8定着）および国内カップ戦タイトル挑戦': { en: 'Establish 1st Division Top 8 & Challenge for Domestic Cup', es: 'Consolidar Top 8 en Primera y Pelear la Copa' },
  '2部上位進出（昇格プレーオフ圏内または1桁順位確保）': { en: 'Push Upper 2nd Division (Play-off Zone or Top Half)', es: 'Pelear Zona Alta en 2.ª División (Play-off o Top 10)' },
  '戦力を整え、悲願の1部リーグ昇格を果たす': { en: 'Strengthen the Squad and Achieve 1st Division Promotion', es: 'Reforzar Plantilla y Lograr el Ascenso a Primera' },
  '1部に定着し、下位に沈まない持続可能なスカッドを構築': { en: 'Consolidate in 1st Division with a Sustainable Squad', es: 'Asentarse en Primera con una Plantilla Sostenible' },
  'J1上位3位以内（ACL出場権獲得圏内）および国内カップ戦戴冠': { en: 'Finish J1 Top 3 (ACL Berth) & Win Domestic Cup', es: 'Top 3 en J1 (Plaza ACL) y Ganar Copa Nacional' },
  'J1リーグ優勝争いへの本格参入とアジア大会での経験蓄積': { en: 'Join the J1 Title Race & Gain Continental Experience', es: 'Entrar en la Pelea por el Título J1 y Experiencia en Asia' },
  'J1チャンピオンおよび毎年アジアに挑む常勝クラブへの進化': { en: 'Evolve into J1 Champions & Perennial Asian Contenders', es: 'Convertirse en Campeón J1 y Aspirante Fijo en Asia' },
  'リーグ上位4位以内（UEFAチャンピオンズリーグ出場権獲得）': { en: 'Finish Top 4 (UEFA Champions League Qualification)', es: 'Terminar Top 4 (Clasificación a UCL)' },
  'CL本戦でのノックアウトステージ進出および国内カップ戦優勝': { en: 'Reach UCL Knockout Stage & Win the Domestic Cup', es: 'Pasar a Eliminatorias UCL y Ganar la Copa Nacional' },
  '国内外で優勝を争うタイトルコンテンダーへの定着': { en: 'Establish Club as a Domestic & European Title Contender', es: 'Consolidarse como Aspirante a Títulos Nacionales y Europeos' },
  '1部リーグ確実な残留および1桁順位（中位以上）の達成': { en: 'Secure Top-Flight Survival & Achieve Top-Half Finish', es: 'Asegurar Permanencia en Primera y Mitad Alta' },
  '中位での安定と、国内カップ戦での上位進出（ベスト4以上）': { en: 'Mid-Table Stability & Domestic Cup Semi-Final Run', es: 'Estabilidad en Media Tabla y Semifinales de Copa' },
  '欧州大会（EL/ECL）またはACL出場圏内（トップ6）への挑戦': { en: 'Challenge for European / ACL Qualification (Top 6)', es: 'Luchar por Puestos Europeos / ACL (Top 6)' },
  // Unexpected events untagged titles
  '著名な辛口ジャーナリストからの挑発的な質問': { en: 'Provocative Question from Veteran Columnist', es: 'Pregunta Provocadora de un Columnista Crítico' },
  'スタジアム欧州規格適合のための緊急改修費支出': { en: 'Emergency Stadium Upgrade to Meet European Standards', es: 'Gasto Urgente de Reforma para Normativa Europea' },
  'グローバルコンソーシアムからの特別追加資本注入': { en: 'Special Capital Injection from Global Consortium', es: 'Inyección Extraordinaria de Capital Internacional' },
  '次節の対戦相手がこちらのシステムを徹底対策しているとの情報': { en: 'Intel Warns Next Opponent Tailored a Tactical Counter', es: 'Informes Alertan de un Plan Táctico Específico del Rival' },
  // Front Office fixed text
  'シーズン目標の達成確率を高めるため、取締役会へ追加の強化予算またはボーナス枠の検討を申し入れたい。': { en: 'To boost our chances of meeting season targets, request extra transfer or bonus funds from the Board.', es: 'Para asegurar los objetivos, soliciten presupuesto adicional o primas a la Directiva.' },
  'ここまでの戦いぶり（ボード信頼度': { en: 'Based on our form so far (Board confidence', es: 'Con nuestro rendimiento actual (Confianza Directiva' },
  '財務部門にて試算を完了しました。移籍予算の10%（上限€2.0M）を週給予算枠へ振り替えることが可能です。契約延長や年俸交渉に備える場合は、下のボタンで実行を承認してください。': { en: 'Finance has completed the review: up to 10% of Transfer Budget (max €2.0M) can be reallocated to the Wage Budget. Approve below to apply.', es: 'Finanzas completó el cálculo: es viable reasignar hasta el 10% del presupuesto de fichajes (máx. €2,0M) al margen salarial. Aprueba abajo para ejecutar.' }
};

// ============================================================================
// CLUB NAME / NATIONAL TEAM PHRASE / COMPETITION HELPERS
// ============================================================================
const JP_NAT_TOKENS: Array<[string, string, string]> = [
  ['アルゼンチン', 'Argentina', 'Argentina'],
  ['イングランド', 'England', 'Inglaterra'],
  ['スペイン', 'Spain', 'España'],
  ['フランス', 'France', 'Francia'],
  ['ドイツ', 'Germany', 'Alemania'],
  ['イタリア', 'Italy', 'Italia'],
  ['ポルトガル', 'Portugal', 'Portugal'],
  ['オランダ', 'Netherlands', 'Países Bajos'],
  ['ベルギー', 'Belgium', 'Bélgica'],
  ['ブラジル', 'Brazil', 'Brasil'],
  ['日本', 'Japan', 'Japón'],
  ['韓国', 'South Korea', 'Corea del Sur'],
  ['オーストラリア', 'Australia', 'Australia'],
  ['アメリカ合衆国', 'United States', 'Estados Unidos'],
  ['アメリカ', 'USA', 'EE. UU.'],
  ['メキシコ', 'Mexico', 'México'],
  ['カナダ', 'Canada', 'Canadá'],
  ['コロンビア', 'Colombia', 'Colombia'],
  ['ウルグアイ', 'Uruguay', 'Uruguay'],
  ['クロアチア', 'Croatia', 'Croacia'],
  ['モロッコ', 'Morocco', 'Marruecos'],
  ['セネガル', 'Senegal', 'Senegal'],
  ['ナイジェリア', 'Nigeria', 'Nigeria'],
  ['トルコ', 'Turkey', 'Turquía'],
  ['スイス', 'Switzerland', 'Suiza'],
  ['オーストリア', 'Austria', 'Austria'],
  ['シンガポール', 'Singapore', 'Singapur']
];

function translateEmbeddedNations(s: string, lang: LangEnEs): string {
  let out = s;
  for (const [ja, en, es] of JP_NAT_TOKENS) {
    if (out.includes(`${ja}代表`)) {
      out = out.split(`${ja}代表`).join(lang === 'en' ? `${en} NT` : `Sel. ${es}`);
    }
    if (out.includes(`${ja}サッカー協会`)) {
      out = out.split(`${ja}サッカー協会`).join(lang === 'en' ? `${en} FA` : `Federación de ${es}`);
    }
  }
  return out;
}

function trPosFitDynamic(s: string, lang: LangEnEs): string {
  let out = s;
  out = out.replace(/副ポジション・高い適応力\s*\((\d+)%\)/g, (_, pct) =>
    p(lang, `Secondary Position · High Adaptability (${pct}%)`, `Posición Secundaria · Gran Adaptación (${pct}%)`)
  );
  out = out.replace(/過去の経験ポジション・適性あり\s*\((\d+)%\)/g, (_, pct) =>
    p(lang, `Experienced Role · Proven Fit (${pct}%)`, `Puesto Experimentado · Buen Encaje (${pct}%)`)
  );
  out = out.replace(/類似ポジション・戦術的起用可\s*\((\d+)%\)/g, (_, pct) =>
    p(lang, `Similar Role · Tactically Viable (${pct}%)`, `Puesto Similar · Viable (${pct}%)`)
  );
  return out;
}

// ============================================================================
// MAIN PARAMETERIZED ENGINE PROSE TRANSLATOR
// ============================================================================
export function translateEngineProse(raw: string, lang: LangEnEs): string {
  if (!raw || !hasJp(raw)) return raw;

  // Fast exact lookup first
  if (EXACT_ENGINE_MAP[raw]) return EXACT_ENGINE_MAP[raw][lang];

  let text = translateEmbeddedNations(raw, lang);
  text = trPosFitDynamic(text, lang);

  // If the entire string got clean after nation/fit substitution:
  if (!hasJp(text)) return text;

  // -------------------------------------------------------------------------
  // 1. UNEXPECTED EVENTS & NEWS RESOLUTIONS
  // -------------------------------------------------------------------------
  // Event body wrapper in resolveUnexpectedEvent
  text = text.replace(
    /^([\s\S]+?)\n\n指揮官の決断:\s*「([^」]+)」を選択。\n([\s\S]+)$/,
    (_m, desc, choiceLbl, choiceDesc) => {
      const tDesc = translateEngineProse(desc.trim(), lang);
      const tChoice = translateEngineProse(choiceLbl.trim(), lang);
      const tCD = translateEngineProse(choiceDesc.trim(), lang);
      return `${tDesc}\n\n${p(lang, 'Manager Decision:', 'Decisión del Técnico:')} "${tChoice}"\n${tCD}`;
    }
  );
  text = text.replace(
    /\(([^()]+?)の複数国籍保有\)/g,
    (_m, nats) => ` (${p(lang, `Dual Nationality: ${locInline(nats, lang)}`, `Doble Nacionalidad: ${locInline(nats, lang)}`)})`
  );
  text = text.replace(
    /^【世代屈指の特級神童】(\d+)歳にしてすでに完成された戦術眼と爆発的な個の打開力を誇る。トップチーム即戦力級の逸材。/,
    (_m, age) =>
      p(
        lang,
        `[Generational Wonderkid] At just ${age}, displays advanced tactical vision and explosive 1v1 flair. Ready to impact the first team.`,
        `[Talento Generacional] Con ${age} años ya muestra visión táctica madura y desequilibrio explosivo. Listo para el primer equipo.`
      )
  );
  text = text.replace(
    /^優れたアジリティとボールコントロールを持つ([A-Z]+)の有望株。的確な試合経験を積めば将来の主軸候補。/,
    (_m, pos) =>
      p(
        lang,
        `Promising ${pos} prospect with crisp agility and close ball control. With steady match minutes, projects as a future regular.`,
        `Promesa en ${pos} con gran agilidad y control de balón. Con minutos de calidad apunta a titular futuro.`
      )
  );
  text = text.replace(
    /^(.+?)が出場機会への不満を表明$/,
    (_m, pName) => p(lang, `${pName.trim()} Voices Frustration Over Playing Time`, `${pName.trim()} expresa malestar por sus minutos`)
  );
  text = text.replace(
    /^主力格でありながら出番が限られている(.+?)が監督室を訪れ、「自分のキャリアにとって今が最も重要な時期。もっと先発で起用されるべきだ」と強い語気で出場機会の確約を求めてきました。$/,
    (_m, pName) =>
      p(
        lang,
        `Despite holding senior status, ${pName.trim()} has seen limited minutes and visited your office demanding starting assurances: "This is a pivotal stage of my career—I deserve to start more."`,
        `Pese a ser pieza importante, ${pName.trim()} apenas ha jugado y acudió a tu despacho exigiendo garantías: "Es un momento clave de mi carrera y merezco ser titular."`
      )
  );
  text = text.replace(
    /^(.+?)の指揮官、(.+?)の強い直訴に応え起用を明言$/,
    (_m, club, pName) =>
      p(lang, `${club.trim()} Manager Assures Playing Time Following ${pName.trim()} Talks`, `El técnico de ${club.trim()} garantiza minutos a ${pName.trim()}`)
  );
  text = text.replace(
    /^「特別扱いはしない」(.+?)指揮官、チーム内競争の徹底を宣言$/,
    (_m, club) =>
      p(lang, `"No Special Treatment" — ${club.trim()} Boss Insists on Meritocracy`, `"Sin privilegios" — El técnico de ${club.trim()} exige competencia`)
  );
  text = text.replace(
    /^(.+?)と指揮官に不協和音か？(.+?)内に緊張走る$/,
    (_m, pName, club) =>
      p(lang, `Tension at ${club.trim()}? ${pName.trim()} & Manager at Odds Over Role`, `¿Tensión en ${club.trim()}? Diferencias entre ${pName.trim()} y el técnico`)
  );
  text = text.replace(
    /^若手有望株の(.+?)が急成長！$/,
    (_m, pName) => p(lang, `Wonderkid ${pName.trim()} Rapidly Rising!`, `¡La joya ${pName.trim()} despega con fuerza!`)
  );
  text = text.replace(
    /^ユース出身・若手枠の(.+?)（(\d+)歳）が日々のトレーニングで目覚ましい躍進を見せています。コーチ陣からも「今すぐにでも実戦で通用するレベル」と絶賛の声が上がっています。$/,
    (_m, pName, age) =>
      p(
        lang,
        `Youth talent ${pName.trim()} (${age}) has been sensational in training. Coaches report they are "already ready for first-team minutes."`,
        `El canterano ${pName.trim()} (${age} años) está deslumbrando en los entrenamientos y el cuerpo técnico lo ve listo para competir.`
      )
  );
  text = text.replace(
    /^(.+?)、急成長の(.+?)をトップ戦線に抜擢へ！$/,
    (_m, club, pName) => p(lang, `${club.trim()} Set to Fast-Track Rising Talent ${pName.trim()}!`, `¡${club.trim()} promocionará a la joya ${pName.trim()}!`)
  );
  text = text.replace(
    /^(.+?)の成長に指揮官は冷静「一歩ずつ大成させたい」$/,
    (_m, pName) => p(lang, `Manager Urges Patience on ${pName.trim()}: "Step by Step"`, `El técnico pide calma con ${pName.trim()}: "Paso a paso"`)
  );
  text = text.replace(
    /^(.+?)指揮官、対戦相手の対策を打破する奇襲シフトを秘密裏にテストか$/,
    (_m, club) => p(lang, `${club.trim()} Boss Secretly Drilling Surprise Tactical Shape?`, `¿El técnico de ${club.trim()} prepara una variante táctica sorpresa?`)
  );
  text = text.replace(
    /^欧州メガクラブが(.+?)の獲得を極秘打診$/,
    (_m, pName) => p(lang, `European Giants Make Secret Approach for ${pName.trim()}`, `Un gigante europeo sondea en secreto a ${pName.trim()}`)
  );
  text = text.replace(
    /^代理人を通じて欧州屈指のメガクラブから正式オファーに向けた予備接触がありました。「市場価値を大幅に上回る移籍金を用意する用意がある」とのことです。選手自身もビッグクラブへの憧れを隠しきれない様子です。$/,
    () =>
      p(
        lang,
        `Agents report preliminary contact from a top European giant preparing a bid well above market value. The player appears tempted by the prestige.`,
        `Los agentes informan de contactos preliminares de un grande europeo dispuesto a superar el valor de mercado. El jugador ve con buenos ojos el reto.`
      )
  );
  text = text.replace(
    /^(.+?)、メガクラブからの接触を一蹴！「(.+?)はクラブの宝」$/,
    (_m, club, pName) => p(lang, `${club.trim()} Reject Mega-Club Approach: "${pName.trim()} Is Our Crown Jewel!"`, `¡${club.trim()} rechaza el interés por ${pName.trim()}: "Es intocable"!`)
  );
  text = text.replace(
    /^(.+?)にメガクラブの手が伸びる！移籍金の行方に注目$/,
    (_m, pName) => p(lang, `European Giants Circling ${pName.trim()} — Massive Valuation Set`, `Los grandes acechan a ${pName.trim()} tras fijarse precio`)
  );
  text = text.replace(
    /^A:\s*クラブ補強予算から緊急改修費（(€[0-9.]+M)）を拠出する$/,
    (_m, amt) => p(lang, `A: Fund mandatory stadium renovation (${amt}) from club budget`, `A: Cubrir remodelación obligatoria (${amt}) con el presupuesto`)
  );
  text = text.replace(
    /^スタジアム改修費(€[0-9.]+M)の支出を承認、欧州最高峰基準へ$/,
    (_m, amt) => p(lang, `${amt} Stadium Upgrade Approved to Meet Top UEFA Standards`, `Aprobada inversión de ${amt} para homologar el estadio a nivel UEFA`)
  );

  // -------------------------------------------------------------------------
  // 2. BOARD CONFIDENCE & SACKING ENGINE
  // -------------------------------------------------------------------------
  text = text.replace(
    /^(.+?)\s*\(信頼度:\s*([+-]?\d+)%\s*→\s*(\d+)%,\s*状態:\s*([^）)]+)\)$/,
    (_m, r, delta, conf, stg) => {
      const trR = translateEngineProse(r.trim(), lang);
      const trS = EXACT_ENGINE_MAP[stg.trim()] ? EXACT_ENGINE_MAP[stg.trim()][lang] : stg.trim();
      return `${trR} (${p(lang, `Confidence: ${delta}% → ${conf}%, Stage: ${trS}`, `Confianza: ${delta}% → ${conf}%, Estado: ${trS}`)})`;
    }
  );
  text = text.replace(/（連敗の深刻な不振により特別ペナルティ）/g, () =>
    p(lang, ' (Heavy penalty for prolonged losing streak)', ' (Penalización grave por racha de derrotas)')
  );
  text = text.replace(/（ビッグクラブ3戦未勝利による信頼度大幅急落）/g, () =>
    p(lang, ' (Sharp confidence drop: 3 winless at an Elite club)', ' (Fuerte caída: 3 partidos sin ganar en un grande)')
  );
  text = text.replace(/（6戦未勝利・解任決定レベルの危機）/g, () =>
    p(lang, ' (6 winless — Sack-threshold crisis)', ' (6 sin ganar — Crisis crítica de destitución)')
  );
  text = text.replace(
    /^圧倒的優位と目された(.+?)戦での敗北。理事会は深い失望を表明。/,
    (_m, opp) => p(lang, `Shock defeat against heavy underdog ${opp.trim()}. The Board is deeply disappointed.`, `Derrota inesperada ante ${opp.trim()}. La Directiva expresa gran decepción.`)
  );
  text = text.replace(
    /^(.+?)に不覚。新シーズンに向けた仕上がりに理事会から懸念の声。/,
    (_m, opp) => p(lang, `Pre-season slip against ${opp.trim()}. Board raises concerns ahead of kickoff.`, `Tropiezo de pretemporada ante ${opp.trim()}. Preocupación en la Directiva.`)
  );
  text = text.replace(
    /^強豪(.+?)相手の善戦及ばず敗戦。理事会は戦術的善戦を評価し想定内と判断。/,
    (_m, opp) => p(lang, `Valiant effort in defeat to powerhouse ${opp.trim()}. Board views result as understandable.`, `Buena imagen pese a caer ante un grande como ${opp.trim()}. Resultado asumible.`)
  );
  text = text.replace(
    /^(.+?)に競り負け（(\d+-\d+)）。/,
    (_m, opp, sc) => p(lang, `Narrow defeat to ${opp.trim()} (${sc}).`, `Derrota ajustada ante ${opp.trim()} (${sc}).`)
  );
  text = text.replace(
    /^格下(.+?)相手に勝ち点2を取りこぼし。攻撃の決定力不足が指摘される。/,
    (_m, opp) => p(lang, `Dropped 2 points against underdog ${opp.trim()}; lack of clinical finishing noted.`, `Se escaparon 2 puntos ante ${opp.trim()} por falta de puntería.`)
  );
  text = text.replace(
    /^強豪(.+?)から貴重な勝ち点1を獲得。戦術的な規律が高く評価される。/,
    (_m, opp) => p(lang, `Earned a valuable point away from powerhouse ${opp.trim()}; tactical discipline praised.`, `Valioso punto sumado ante el poderoso ${opp.trim()}; elogios al orden táctico.`)
  );
  text = text.replace(
    /^(.+?)と痛み分けのドロー。/,
    (_m, opp) => p(lang, `Shared the points in a draw with ${opp.trim()}.`, `Reparto de puntos tras empate ante ${opp.trim()}.`)
  );
  text = text.replace(
    /^(.+?)に順当な勝利。理事会の期待通りの結果。/,
    (_m, opp) => p(lang, `Expected victory over ${opp.trim()}; meets Board standards.`, `Victoria esperada ante ${opp.trim()}, acorde a las expectativas.`)
  );
  text = text.replace(
    /^強豪(.+?)を見事撃破！戦術的勝利に理事会とサポーターから絶賛の嵐。/,
    (_m, opp) => p(lang, `Brilliant upset victory over powerhouse ${opp.trim()}! Board and fans lavish praise.`, `¡Gran gesta venciendo al gigante ${opp.trim()}! Elogios totales de Directiva y afición.`)
  );
  text = text.replace(
    /^(.+?)に勝利し勝ち点を積み上げる。/,
    (_m, opp) => p(lang, `Defeated ${opp.trim()} to add vital points.`, `Victoria ante ${opp.trim()} para seguir sumando.`)
  );
  text = text.replace(
    /^名門(.+?)が4戦連続で白星を逃し、順位が後退。サポーターの怒りが沸点に達する中、取締役会は監督へ公式な警告を通告しました。$/,
    (_m, club) => p(lang, `Four matches without a win has seen ${club.trim()} slide down the table. Amid rising supporter anger, the Board issued a formal warning.`, `Cuatro partidos sin ganar hacen caer a ${club.trim()}. Ante la presión social, la Directiva emitió un aviso formal.`)
  );
  text = text.replace(
    /^5試合未勝利：(.+?)、(.+?)監督の進退審議に着手$/,
    (_m, club, mgr) => p(lang, `5 Winless: ${club.trim()} Board Holds Emergency Review Over ${mgr.trim()}’s Future`, `5 sin ganar: ${club.trim()} evalúa el futuro de ${mgr.trim()}`)
  );
  text = text.replace(
    /^5戦未勝利というクラブ史上類を見ない大不振に直面する(.+?)。理事会は緊急会議を招集し、監督の進退協議を開始したと有力メディアが一斉に報じています。$/,
    (_m, club) => p(lang, `Facing a five-match winless slump, ${club.trim()}’s Board has reportedly called emergency talks to review the manager’s future.`, `Tras 5 partidos sin ganar, la Directiva de ${club.trim()} convocó una reunión de urgencia sobre el entrenador.`)
  );
  text = text.replace(
    /^公式戦5試合未勝利：(.+?)理事会、(.+?)監督へ奮起を促す$/,
    (_m, club, mgr) => p(lang, `5 Winless in All Comps: ${club.trim()} Board Urges ${mgr.trim()} to Spark Turnaround`, `5 sin ganar: ${club.trim()} pide reacción inmediata a ${mgr.trim()}`)
  );
  text = text.replace(
    /^公式戦5試合にわたって勝利から見放されている(.+?)。残留に向けてこれ以上の勝ち点取りこぼしは許されない情勢となっています。$/,
    (_m, club) => p(lang, `Winless in five official matches, ${club.trim()} cannot afford to drop further points in their survival battle.`, `Con cinco encuentros sin ganar, ${club.trim()} necesita sumar ya para asegurar sus metas.`)
  );
  text = text.replace(
    /^度重なる未勝利と理事会信頼度の低下を受け、(.+?)取締役会は(.+?)監督の解任を正式に決定しました。なお、(.+?)監督の実績を高く評価する他クラブから新たな就任オファーが届いています。$/,
    (_m, club, mgr) => p(lang, `Following the winless slump and collapsed confidence, ${club.trim()} Board has formally sacked ${mgr.trim()}. New job offers from rival clubs have already arrived.`, `Tras la mala racha y caída de confianza, la Directiva de ${club.trim()} destituyó a ${mgr.trim()}. Ya han llegado ofertas de otros clubes.`)
  );
  text = text.replace(
    /^名門(.+?)において今季リーグ(\d+)位でフィニッシュ。CL出場権を逃し欧州カンファレンスリーグまたは大会圏外に沈む歴史的惨敗。$/,
    (_m, club, rank) => p(lang, `Finished ${rank}th in the league at ${club.trim()}—missing Champions League qualification in a dismal campaign.`, `Puesto ${rank}.º en liga con ${club.trim()}, quedando muy lejos de la Champions League.`)
  );
  text = text.replace(
    /^(.+?)の至上命題であるチャンピオンズリーグ（トップ4）出場権を逃しリーグ(\d+)位。$/,
    (_m, club, rank) => p(lang, `Finished ${rank}th, failing ${club.trim()}’s primary objective of Top-4 Champions League qualification.`, `Puesto ${rank}.º, incumpliendo el objetivo clave de Top 4 y Champions para ${club.trim()}.`)
  );
  text = text.replace(
    /^欧州カップ戦出場権獲得ラインを大きく下回り、リーグ(\d+)位で終了。$/,
    (_m, rank) => p(lang, `Finished ${rank}th, well below European qualification targets.`, `Puesto ${rank}.º, muy por debajo de la zona europea.`)
  );
  text = text.replace(
    /^(.+?)、2期連続の目標未達を受け(.+?)監督を解任！$/,
    (_m, club, mgr) => p(lang, `${club.trim()} Sack ${mgr.trim()} After Back-to-Back Objective Failures!`, `¡${club.trim()} destituye a ${mgr.trim()} tras dos cursos sin cumplir objetivos!`)
  );
  text = text.replace(
    /^(.+?)取締役会は緊急会合を開き、目標未達（リーグ(\d+)位）および理事会信頼度の大幅低下（(\d+)%）を重く受け止め、(.+?)監督の即時解任を正式決定しました。クラブは来季に向けた新指揮官選定に着手します。$/,
    (_m, club, rank, conf, mgr) => p(lang, `${club.trim()} Board convened an emergency meeting and sacked ${mgr.trim()} immediately after finishing ${rank}th (Confidence: ${conf}%).`, `La Directiva de ${club.trim()} cesó de inmediato a ${mgr.trim()} tras acabar ${rank}.º (Confianza: ${conf}%).`)
  );
  text = text.replace(
    /^(.+?)首脳陣、今季目標未達を受け(.+?)監督へ厳重警告$/,
    (_m, club, mgr) => p(lang, `${club.trim()} Hierarchy Issues Final Warning to ${mgr.trim()} After Missing Target`, `Último aviso de ${club.trim()} a ${mgr.trim()} tras incumplir meta`)
  );
  text = text.replace(
    /^リーグ(\d+)位という不本意な成績を受け、理事会信頼度は(-?\d+)%低下し(\d+)%へ悪化。取締役会は「来季の序盤戦で確実な結果改善が示されない場合、即座の進退判断を下す」とする最後通告を指揮官に通達しました。$/,
    (_m, rank, delta, conf) => p(lang, `Finishing ${rank}th dropped Board confidence by ${delta}% to ${conf}%. The Board warned that immediate early results next season are mandatory.`, `Terminar ${rank}.º bajó la confianza ${delta}% hasta ${conf}%. La Directiva exige resultados inmediatos al inicio del próximo curso.`)
  );

  // -------------------------------------------------------------------------
  // 3. SCOUT ENGINE REPORTS & SIGNINGS
  // -------------------------------------------------------------------------
  text = text.replace(
    /^「基礎技術の完成度が非常に高く、今後の育成次第で世界レベルへ到達する器です。(?:2種登録での即戦力抜擢|プロ契約)を強く推奨します。」$/,
    () =>
      raw.includes('2種')
        ? p(lang, '"Outstanding technical foundation with world-class ceiling. Strongly recommend Type-2 registration."', '"Base técnica sobresaliente y techo mundial. Recomendamos inscripción Tipo 2."')
        : p(lang, '"Outstanding technical foundation with world-class ceiling. Strongly recommend a pro contract."', '"Base técnica sobresaliente y techo mundial. Recomendamos contrato profesional."')
  );
  text = text.replace(
    /^「(.+?)において高い水準を誇る優良株。チームの戦術にフィットすれば大きな戦力となるでしょう。」$/,
    (_m, traits) => p(lang, `"High-level prospect excelling in ${translateEngineProse(traits, lang)}. Can become a valuable asset in our system."`, `"Buen prospecto destacando en ${translateEngineProse(traits, lang)}. Aportará mucho al sistema."`)
  );
  text = text.replace(
    /^(.+?)、(.+?)の逸材・(.+?)選手をトップ登録$/,
    (_m, club, school, player) => p(lang, `${club.trim()} Register High School Talent ${player.trim()} (${school.trim()}) for Senior Action`, `${club.trim()} inscribe al talento ${player.trim()} (${school.trim()})`)
  );
  text = text.replace(
    /^(.+?)、スカウト網により発掘された(.+?)選手と正式契約締結！$/,
    (_m, club, player) => p(lang, `${club.trim()} Sign Scouted Prospect ${player.trim()} on Pro Terms!`, `¡${club.trim()} ficha a la promesa ${player.trim()}!`)
  );
  text = text.replace(
    /^\[[^\]]+\]\s*世界を震撼させる超新星の出現！(.+?)は本日、総合値(\d+)、潜在能力(\d+)という「10年に1人の怪物」(.+?)選手との契約を電撃発表しました。世界中のスカウトが息を呑む超大型契約です。$/,
    (_m, club, ovr, pot, player) => p(lang, `[BOMBSHELL] A generational prodigy emerges! ${club.trim()} announce the sensational signing of ${player.trim()} (OVR ${ovr} / POT ${pot}).`, `[BOMBAZO] ¡Irrumpe un talento generacional! ${club.trim()} ficha a ${player.trim()} (OVR ${ovr} / POT ${pot}).`)
  );
  text = text.replace(
    /^(.+?)は(.+?)在学中の(.+?)選手（(\d+)歳）のJFA・Jリーグ特別指定・2種登録を完了しました。高校公式戦（選手権予選など）の日程を除き、トップチーム公式戦への出場が可能となります。$/,
    (_m, club, school, player, age) => p(lang, `${club.trim()} completed Type-2 senior registration for ${player.trim()} (${age}, ${school.trim()}), making them eligible for first-team selection outside high school tournament dates.`, `${club.trim()} completó la inscripción Tipo 2 de ${player.trim()} (${age} años, ${school.trim()}), disponible salvo torneos escolares.`)
  );
  text = text.replace(
    /^(.+?)はスカウティングレポートに基づき、(.+?)から発掘された(.+?)選手（(\d+)歳、OVR:\s*(\d+)\s*\/\s*POT:\s*(\d+)）の完全獲得を発表しました。$/,
    (_m, club, reg, player, age, ovr, pot) => p(lang, `Based on scouting reports, ${club.trim()} signed ${player.trim()} (${age}, OVR ${ovr} / POT ${pot}) from ${translateEngineProse(reg.trim(), lang)}.`, `Según informes de ojeo, ${club.trim()} fichó a ${player.trim()} (${age} años, OVR ${ovr} / POT ${pot}) de ${translateEngineProse(reg.trim(), lang)}.`)
  );

  // -------------------------------------------------------------------------
  // 4. PRE-SEASON SUMMER TOURS & TOURNAMENT NEWS
  // -------------------------------------------------------------------------
  text = text.replace(/国内サマー・チャレンジカップ\s*(\d{4})/g, (_, y) => p(lang, `Domestic Summer Challenge Cup ${y}`, `Copa Desafío de Verano ${y}`));
  text = text.replace(/パシフィック・サマーツアー\s*(\d{4})/g, (_, y) => p(lang, `Pacific Summer Tour ${y}`, `Gira de Verano del Pacífico ${y}`));
  text = text.replace(/Jリーグ・インターナショナル・ワールドチャレンジ\s*(\d{4})/g, (_, y) => p(lang, `J.League International World Challenge ${y}`, `Desafío Internacional J.League ${y}`));
  text = text.replace(/Jリーグ・ワールドチャレンジ\s*(\d{4})/g, (_, y) => p(lang, `J.League World Challenge ${y}`, `J.League World Challenge ${y}`));
  text = text.replace(/アジア・チャンピオンズ・サマーカップ\s*(\d{4})/g, (_, y) => p(lang, `Asia Champions Summer Cup ${y}`, `Copa de Campeones de Asia ${y}`));
  text = text.replace(/グローバル・サマー・チャンピオンズツアー\s*(\d{4})/g, (_, y) => p(lang, `Global Summer Champions Tour ${y}`, `Gira Mundial de Campeones ${y}`));
  text = text.replace(/アルプス・サマー・カップ\s*(\d{4})/g, (_, y) => p(lang, `Alps Summer Cup ${y}`, `Copa de Verano Alpina ${y}`));
  text = text.replace(/ヨーロピアン・サマー・トロフィー\s*(\d{4})/g, (_, y) => p(lang, `European Summer Trophy ${y}`, `Trofeo Europeo de Verano ${y}`));
  text = text.replace(/アジア・パシフィック遠征ツアー\s*(\d{4})/g, (_, y) => p(lang, `Asia-Pacific Expedition Tour ${y}`, `Gira Asia-Pacífico ${y}`));
  text = text.replace(/インターナショナル・スーパーカップ\s*(\d{4})/g, (_, y) => p(lang, `International Super Cup ${y}`, `Supercopa Internacional ${y}`));
  text = text.replace(/極東[・\s·]*アジア[・\s·]*エリートツアー\s*(\d{4})/g, (_, y) => p(lang, `Far East Asia Elite Tour ${y}`, `Gira Élite de Asia Oriental ${y}`));
  text = text.replace(/ヨーロピアン[・\s·]*エリート[・\s·]*サマー杯\s*(\d{4})/g, (_, y) => p(lang, `European Elite Summer Cup ${y}`, `Copa Élite Europea de Verano ${y}`));
  text = text.replace(/(?:プレシーズン|Pre-Season|Pretemporada)[・\s·]*親善マッチ第(\d+)戦/g, (_, n) => p(lang, `Pre-Season Friendly #${n}`, `Amistoso Pretemporada #${n}`));
  text = text.replace(/サマー[・\s·]*トロフィー決定戦/g, () => p(lang, `Summer Trophy Decider`, `Final Trofeo de Verano`));
  text = text.replace(/\s*グループ([AB])\s*第(\d+)節/g, (_, g, md) => p(lang, ` · Group ${g} MD${md}`, ` · Grupo ${g} J${md}`));
  text = text.replace(/\s*グループ([AB])/g, (_, g) => p(lang, ` · Group ${g}`, ` · Grupo ${g}`));
  text = text.replace(/^決勝$/g, () => p(lang, 'Final', 'Final'));
  text = text.replace(/\s+決勝$/g, () => p(lang, ' Final', ' Final'));

  text = text.replace(
    /^決勝カード決定：(.+?) vs (.+?)$/,
    (_m, a, b) => p(lang, `Final Matchup Set: ${a.trim()} vs ${b.trim()}`, `Final Definida: ${a.trim()} vs ${b.trim()}`)
  );
  text = text.replace(
    /^グループステージ全3戦を突破し、(.+?)（グループA首位）と(.+?)（グループB首位）によるサマーツアー優勝決定戦への進出が確定しました！$/,
    (_m, a, b) => p(lang, `After completing the 3-match group stage, Group A winner ${a.trim()} will face Group B winner ${b.trim()} in the Summer Tour Final!`, `Tras la fase de grupos, el líder del Grupo A ${a.trim()} y el del Grupo B ${b.trim()} disputarán la Final.`)
  );
  text = text.replace(
    /^グループステージ全日程が終了。各組1位の(.+?)と(.+?)が決勝戦へ進出しました。(.+?)はグループ(\d+|-)位でグループ敗退となりました。$/,
    (_m, a, b, u, r) => p(lang, `Group stage complete: ${a.trim()} and ${b.trim()} reach the Final. ${u.trim()} finished #${r} and exited in the group stage.`, `Fase de grupos completada: ${a.trim()} y ${b.trim()} avanzan a la Final. ${u.trim()} acabó ${r}.º en su grupo.`)
  );
  text = text.replace(
    /^(.+?)が「(.+?)」制覇・賞金(€[0-9.]+M)獲得！$/,
    (_m, club, tour, prize) => p(lang, `${club.trim()} Win ${translateEngineProse(tour, lang)} & Earn ${prize}!`, `¡${club.trim()} gana ${translateEngineProse(tour, lang)} y ${prize}!`)
  );
  text = text.replace(
    /^(.+?)が優勝！（(.+?)：(.+?)・報酬(€[0-9.]+M)）$/,
    (_m, ch, uc, pl, pr) => p(lang, `${ch.trim()} Win Title! (${uc.trim()}: ${translateEngineProse(pl, lang)} · ${pr})`, `¡${ch.trim()} Campeón! (${uc.trim()}: ${translateEngineProse(pl, lang)} · ${pr})`)
  );
  text = text.replace(
    /^(.+?)決勝（(.+?) (\d+-\d+) (.+?)）が行われ、(.+?)が大会制覇を果たしました。(.+?)の最終成績は「(.+?)」、大会報酬 (€[0-9.]+M) が移籍予算（([^）]+)）へ加算されました。$/,
    (_m, tour, h, sc, a, ch, uc, pl, pr, bud) =>
      p(
        lang,
        `In the ${translateEngineProse(tour, lang)} Final (${h.trim()} ${sc} ${a.trim()}), ${ch.trim()} lifted the trophy. ${uc.trim()} finished "${translateEngineProse(pl, lang)}" and earned ${pr} (${bud}).`,
        `En la Final de ${translateEngineProse(tour, lang)} (${h.trim()} ${sc} ${a.trim()}), ${ch.trim()} se proclamó campeón. ${uc.trim()} finalizó "${translateEngineProse(pl, lang)}" recibiendo ${pr} (${bud}).`
      )
  );
  text = text.replace(
    /^(.+?)、グループステージ3連戦＋優勝決勝大会へ参戦！$/,
    (_m, club) => p(lang, `${club.trim()} Drawn into Summer Tour Group Stage + Final!`, `¡${club.trim()} disputará la Gira de Verano!`)
  );
  text = text.replace(
    /^新シーズン前のプレシーズン・サマーツアー日程が確定しました。グループステージで(.+?)との3試合を戦い、グループ首位のみが一発勝負の決勝戦へ進出します。$/,
    (_m, opps) => p(lang, `Pre-season Summer Tour schedule is confirmed. Face ${opps.trim()} across 3 group matches; only group winners reach the Final.`, `Calendario de pretemporada definido frente a ${opps.trim()}. Solo el líder de grupo pasa a la Final.`)
  );
  text = text.replace(
    /^(.+?)、(.+?)に(\d+-\d+)で勝利！$/,
    (_m, c1, c2, sc) => p(lang, `${c1.trim()} defeat ${c2.trim()} ${sc}!`, `¡${c1.trim()} vence ${sc} a ${c2.trim()}!`)
  );
  text = text.replace(
    /^(.+?)、(.+?)と(\d+-\d+)$/,
    (_m, c1, c2, sc) => p(lang, `${c1.trim()} ${sc} ${c2.trim()}`, `${c1.trim()} ${sc} ${c2.trim()}`)
  );
  text = text.replace(
    /^(.+?)（([^）]+)）で(.+?)は(.+?)と対戦。興行収入(€\d+k)を獲得しました。$/,
    (_m, comp, rnd, c1, c2, rev) => p(lang, `In ${translateEngineProse(comp, lang)} (${translateEngineProse(rnd, lang)}), ${locEnt(c1)} faced ${locEnt(c2)}, earning ${rev} in gate receipts.`, `En ${translateEngineProse(comp, lang)} (${translateEngineProse(rnd, lang)}), ${locEnt(c1)} se midió a ${locEnt(c2)} generando ${rev} en taquilla.`)
  );

  // -------------------------------------------------------------------------
  // 5. SMARTPHONE, MANAGER OFFERS, PLAYER DMs, FRONT OFFICE REPLIES
  // -------------------------------------------------------------------------
  text = text.replace(
    /^(.+?)強化部・フロントです。下の6つの相談カテゴリーから議題を選択して送信してください（補強・財政・選手・成績・運営・トラブル）。$/,
    (_m, club) => p(lang, `${club.trim()} Front Office online. Select a topic from the 6 categories below to consult on transfers, finances, squad, objectives, ops, or issues.`, `Directiva de ${club.trim()}. Selecciona un tema de las 6 categorías para consultar sobre fichajes, finanzas, plantilla o rendimiento.`)
  );
  text = text.replace(
    /^(.+?)強化部・フロントです。前クラブでの通知・連絡事項は整理済みです。下の相談カテゴリーから議題を選択して送信してください（補強・財政・選手・成績・運営・トラブル）。$/,
    (_m, club) => p(lang, `${club.trim()} Front Office here. Previous club notifications have been cleared. Choose any category below to begin.`, `Directiva de ${club.trim()}. Avisos previos archivados. Elige una categoría abajo para consultar.`)
  );
  text = text.replace(
    /^(.+?)が(.+?)監督の下で2026\/27シーズンへ$/,
    (_m, club, mgr) => p(lang, `${club.trim()} Launch 2026/27 Season Under ${mgr.trim()}`, `${club.trim()} arranca la temporada 2026/27 bajo el mando de ${mgr.trim()}`)
  );
  text = text.replace(
    /^(.+?)は(.+?)監督を新指揮官に迎え、目標「([^」]+)」の達成に向けてチーム始動を迎えました。$/,
    (_m, club, mgr, tgt) => p(lang, `${club.trim()} kicked off pre-season under new manager ${mgr.trim()}, targeting "${localizeTacticValue(tgt, lang)}".`, `${club.trim()} inició la pretemporada con ${mgr.trim()} con el objetivo de "${localizeTacticValue(tgt, lang)}".`)
  );
  text = text.replace(/^(.+?)\s+強化部[・\s·]+フロント$/, (_m, club) => p(lang, `${club.trim()} Front Office`, `Directiva ${club.trim()}`));
  text = text.replace(/^(.+?)監督への就任ご挨拶と今季方針$/, (_m, mgr) => p(lang, `Welcome & Season Briefing for ${mgr.trim()}`, `Bienvenida y Objetivos para ${mgr.trim()}`));
  text = text.replace(
    /^(.+?)監督、改めまして(.+?)へようこそ。今季のクラブ目標は「([^」]+)」、移籍予算は(€[0-9.]+M)となっております。補強方針や放出リストのご相談があればいつでもスマホの「フロントとの連絡」からお送りください。$/,
    (_m, mgr, club, tgt, bud) => p(lang, `Welcome to ${club.trim()}, ${mgr.trim()}. Our season target is "${localizeTacticValue(tgt, lang)}" with a transfer budget of ${bud}. Reach us anytime in Front Office Chat.`, `Bienvenido a ${club.trim()}, ${mgr.trim()}. Nuestro objetivo es "${localizeTacticValue(tgt, lang)}" con ${bud} de presupuesto.`)
  );
  text = text.replace(/^クラブ公式通達：2026\/27シーズン運営開始$/, () => p(lang, 'Official Notice: 2026/27 Season Operations Underway', 'Aviso Oficial: Inicio de Temporada 2026/27'));
  text = text.replace(
    /^目標「([^」]+)」の達成と持続可能なクラブ運営をよろしくお願いいたします。$/,
    (_m, tgt) => p(lang, `Wishing you success toward "${localizeTacticValue(tgt, lang)}" and sustainable club growth.`, `Mucho éxito para lograr "${localizeTacticValue(tgt, lang)}" y una gestión sostenible.`)
  );
  text = text.replace(
    /^(.+?) (.+?)\s+(\d+-\d+)\s+(.+?)（(勝利|敗戦|引き分け)）$/,
    (_m, club, _dummy, sc, opp, res) => p(lang, `${club.trim()} ${sc} ${opp.trim()} (${res === '勝利' ? 'Win' : res === '敗戦' ? 'Loss' : 'Draw'})`, `${club.trim()} ${sc} ${opp.trim()} (${res === '勝利' ? 'Victoria' : res === '敗戦' ? 'Derrota' : 'Empate'})`)
  );
  text = text.replace(
    /^([^（\n]+)\s+(\d+-\d+)\s+([^（\n]+)（(勝利|敗戦|引き分け)）$/,
    (_m, c1, sc, c2, res) => p(lang, `${c1.trim()} ${sc} ${c2.trim()} (${res === '勝利' ? 'Win' : res === '敗戦' ? 'Loss' : 'Draw'})`, `${c1.trim()} ${sc} ${c2.trim()} (${res === '勝利' ? 'Victoria' : res === '敗戦' ? 'Derrota' : 'Empate'})`)
  );
  text = text.replace(
    /^(\d{4}-\d{2}-\d{2})に行われた(.+?)戦は (\d+-\d+) で(勝利|敗戦|引き分け)となりました。?(?:MOMは(.+?)。)?$/,
    (_m, dt, opp, sc, res, motm) => {
      const rTxt = res === '勝利' ? p(lang, 'a win', 'una victoria') : res === '敗戦' ? p(lang, 'a defeat', 'una derrota') : p(lang, 'a draw', 'un empate');
      const mTxt = motm ? p(lang, ` MOTM: ${motm.trim()}.`, ` MVP: ${motm.trim()}.`) : '';
      return p(lang, `On ${dt}, the match against ${opp.trim()} ended ${sc} in ${rTxt}.${mTxt}`, `El ${dt}, el partido ante ${opp.trim()} terminó ${sc} con ${rTxt}.${mTxt}`);
    }
  );
  text = text.replace(
    /^クラブ定例レポート（(\d{4}-\d{2}-\d{2})）$/,
    (_m, dt) => p(lang, `Monthly Club Report (${dt})`, `Informe Periódico del Club (${dt})`)
  );
  text = text.replace(
    /^残り移籍予算 (€[0-9.]+M) \/ 負傷者 (\d+)名 \/ 契約残1年以下 (\d+)名。(.+)$/,
    (_m, bud, inj, exp, tail) => {
      const t = tail.includes('契約更新')
        ? p(lang, 'Consider contract renewals in Team Hub.', 'Valora renovar contratos en Gestión del Equipo.')
        : p(lang, 'Squad conditions remain stable.', 'La plantilla se mantiene estable.');
      return p(lang, `Budget: ${bud} / Injured: ${inj} / Expiring (≤1y): ${exp}. ${t}`, `Presupuesto: ${bud} / Lesionados: ${inj} / Por vencer (≤1a): ${exp}. ${t}`);
    }
  );

  // Player DM specific parameterized strings
  text = text.replace(
    /^([A-Z0-9]+) · (絶対的主力|重要選手|ローテーション|控え・バックアップ|若手・育成枠)$/,
    (_m, pos, role) => `${pos} · ${localizeTacticValue(role, lang)}`
  );
  text = text.replace(
    /^([A-Z0-9]+) · 残契約([0-9.]+)年$/,
    (_m, pos, yrs) => p(lang, `${pos} · ${yrs}y Left`, `${pos} · ${yrs}a restantes`)
  );
  text = text.replace(
    /^([A-Z0-9]+) · 昇給約束期限切れ$/,
    (_m, pos) => p(lang, `${pos} · Wage Promise Expired`, `${pos} · Promesa Salarial Vencida`)
  );
  text = text.replace(
    /^([A-Z0-9]+) · 週給 (€[0-9,]+)$/,
    (_m, pos, wg) => p(lang, `${pos} · ${wg}/wk`, `${pos} · ${wg}/sem`)
  );
  text = text.replace(
    /^監督、お忙しいところ失礼します。(.+?)です。最近の試合で先発メンバーから外れることが続いており、自分のコンディションや立場について不安を感じています。今後の起用方針を聞かせていただけませんか？$/,
    (_m, pName) => p(lang, `Boss, sorry to bother you—it's ${pName.trim()}. Being left out of the starting XI lately worries me. Could you clarify your plans for me?`, `Míster, soy ${pName.trim()}. Quedarme fuera del once últimamente me preocupa. ¿Cuál es su plan conmigo?`)
  );
  text = text.replace(
    /^監督、(.+?)です。現在の契約期間が残り少なくなっており、今後のキャリアと契約更新についてクラブや監督と前向きに話し合いたいと考えています。$/,
    (_m, pName) => p(lang, `Boss, ${pName.trim()} here. With little time left on my deal, I'd like to discuss my future and a possible extension.`, `Míster, soy ${pName.trim()}. Me queda poco contrato y me gustaría hablar de mi futuro y renovación.`)
  );
  text = text.replace(
    /^監督、以前約束いただいた週給見直し（目安 (€[0-9,]+)）の期限を過ぎていますが、まだ正式な提示がありません。今後の信頼関係のためにも、改めて早急にご回答いただけますか？$/,
    (_m, wg) => p(lang, `Boss, the deadline for the promised wage review (~${wg}/wk) has passed with no formal offer yet. Please respond urgently.`, `Míster, venció el plazo de la mejora salarial prometida (~${wg}/sem) sin oferta formal. Necesito respuesta.`)
  );
  text = text.replace(
    /^監督、恐れ入ります。(.+?)です。チーム内での役割や現在の実力を踏まえ、週給条件について一度見直しをご相談できないかと考えています。チームハブで交渉の場をいただけないでしょうか。$/,
    (_m, pName) => p(lang, `Boss, it's ${pName.trim()}. Considering my current form and squad role, I feel my wages deserve a review in Team Hub.`, `Míster, soy ${pName.trim()}. Por mi rol y nivel actual, solicito revisar mi salario en Gestión del Equipo.`)
  );
  text = text.replace(
    /^監督、(.+?)です。トップチームで出場機会を得るのは簡単な競争ではないと感じています。もし当面の出番が限られるなら、実戦経験を積むためにレンタル移籍も検討していただけないでしょうか？$/,
    (_m, pName) => p(lang, `Boss, ${pName.trim()} here. Competition is fierce—if minutes are limited right now, could we consider a loan for experience?`, `Míster, soy ${pName.trim()}. Si tendré pocos minutos, ¿podríamos valorar una cesión para jugar?`)
  );
  text = text.replace(
    /^監督、(.+?)です。現在の自分の実力であれば主力の一角としてチームを牽引できると自負しています。チーム内での位置づけ（役割設定）を見直していただけないでしょうか。$/,
    (_m, pName) => p(lang, `Boss, it's ${pName.trim()}. I believe I have the quality to be a key starter here—could we review my squad role?`, `Míster, soy ${pName.trim()}. Creo que tengo nivel para ser titular habitual; ¿podemos revisar mi rol?`)
  );
  text = text.replace(
    /^(再要求)?DMにて昇給(?:再交渉|交渉)を約束（(?:最終)?期限:\s*(\d{4}-\d{2}-\d{2})\s*\/\s*目安\s*(€[0-9,]+)\/週）$/,
    (_m, re, dt, wg) => p(lang, `${re ? 'Re-demanded wage ' : 'Wage '}review promised via DM (Deadline: ${dt} / Target ${wg}/wk)`, `Revisión salarial${re ? ' reexigida' : ''} prometida por DM (Plazo: ${dt} / Meta ${wg}/sem)`)
  );

  // Manager job offers
  text = text.replace(
    /^(.+?)での上位躍進と手腕（勝率(\d+)%）を高く評価$/,
    (_m, club, pct) => p(lang, `Recognized for strong league climb and ${pct}% win rate at ${club.trim()}`, `Valorado por tu ascenso deportivo y ${pct}% de triunfos en ${club.trim()}`)
  );
  text = text.replace(
    /^(.+?)役員会より正式な監督就任オファーが届きました。現在の(.+?)での指揮実績を高く評価し、目標「([^」]+)」の達成を託したいと考えています。$/,
    (_m, targetClub, curClub, tgt) => p(lang, `${targetClub.trim()} Board sent an official manager offer, impressed by your work at ${curClub.trim()}, entrusting you with "${localizeTacticValue(tgt, lang)}".`, `La Directiva de ${targetClub.trim()} te ofrece el banquillo tras tu labor en ${curClub.trim()}, con la meta de "${localizeTacticValue(tgt, lang)}".`)
  );
  text = text.replace(/^(.+?)\s+取締役会$/, (_m, club) => p(lang, `${club.trim()} Board`, `Directiva ${club.trim()}`));
  text = text.replace(/^クラブ会長・強化責任者$/, () => p(lang, 'Chairman & Sporting Director', 'Presidente y Director Deportivo'));
  text = text.replace(/^(.+?) 監督就任のご打診$/, (_m, club) => p(lang, `Managerial Offer from ${club.trim()}`, `Oferta de Entrenador de ${club.trim()}`));
  text = text.replace(
    /^(.+?)監督が(.+?)の新指揮官に就任！$/,
    (_m, mgr, club) => p(lang, `${mgr.trim()} Appointed New Manager of ${club.trim()}!`, `¡${mgr.trim()} nombrado nuevo entrenador de ${club.trim()}!`)
  );
  text = text.replace(
    /^(.+?)監督が(.+?)からの正式オファーを受諾し、新指揮官として契約を締結しました。これまでのキャリア通算実績（(\d+)勝・タイトル(\d+)回）はそのまま引き継がれます。$/,
    (_m, mgr, club, wins, trp) => p(lang, `${mgr.trim()} accepted ${club.trim()}’s offer and signed on as manager. Career record (${wins} wins · ${trp} trophies) carries forward intact.`, `${mgr.trim()} aceptó la oferta de ${club.trim()}. Su historial (${wins} victorias · ${trp} títulos) continúa intacto.`)
  );
  text = text.replace(/^(.+?) 新指揮官就任のご挨拶$/, (_m, club) => p(lang, `Welcome to ${club.trim()}`, `Bienvenida en ${club.trim()}`));
  text = text.replace(/^(.+?) 監督就任完了$/, (_m, club) => p(lang, `Appointed Manager of ${club.trim()}`, `Nombramiento en ${club.trim()}`));
  text = text.replace(
    /^ようこそ(.+?)へ！目標「([^」]+)」に向けて全力を尽くしましょう。$/,
    (_m, club, tgt) => p(lang, `Welcome to ${club.trim()}! Let’s give our all toward "${localizeTacticValue(tgt, lang)}".`, `¡Bienvenido a ${club.trim()}! Demos todo por "${localizeTacticValue(tgt, lang)}".`)
  );
  text = text.replace(
    /^(.+?)からの監督就任オファーを辞退しました。$/,
    (_m, club) => p(lang, `Declined the managerial offer from ${club.trim()}.`, `Rechazaste la oferta de ${club.trim()}.`)
  );
  text = text.replace(
    /^(.+?)とはこれ以上の条件引き上げ交渉はできません。$/,
    (_m, club) => p(lang, `${club.trim()} cannot raise terms any further.`, `${club.trim()} no mejorará más sus condiciones.`)
  );
  text = text.replace(
    /^条件交渉が成立！週給 (€[0-9,]+)、移籍予算 (€[0-9.]+M) へ引き上げられました。$/,
    (_m, wg, bud) => p(lang, `Terms improved! Wage ${wg}/wk · Transfer Budget ${bud}.`, `¡Mejora acordada! Salario ${wg}/sem · Presupuesto ${bud}.`)
  );
  text = text.replace(
    /^(.+?)の監督に正式就任しました！$/,
    (_m, club) => p(lang, `Officially appointed manager of ${club.trim()}!`, `¡Nombrado oficialmente entrenador de ${club.trim()}!`)
  );
  text = text.replace(
    /^(.+?)を正式に移籍リストへ登録しました。$/,
    (_m, pName) => p(lang, `${pName.trim()} added to the Transfer List.`, `${pName.trim()} añadido a la lista de transferibles.`)
  );
  text = text.replace(
    /^(.+?)を期限付き移籍（レンタル）リストへ登録しました。$/,
    (_m, pName) => p(lang, `${pName.trim()} added to the Loan List.`, `${pName.trim()} añadido a la lista de cedibles.`)
  );
  text = text.replace(
    /^移籍予算から(€[0-9.]+M)を週給予算枠\(\+(€[0-9,]+)\/週\)へ再配分しました。$/,
    (_m, amt, wk) => p(lang, `Reallocated ${amt} from Transfer Budget into Weekly Wage Budget (+${wk}/wk).`, `Reasignados ${amt} al margen salarial (+${wk}/sem).`)
  );

  // Player Position Suitability Helper categories & labels
  text = text.replace(/^本職$/g, () => p(lang, 'Natural Position', 'Posición Natural'));
  text = text.replace(/^サブ適性$/g, () => p(lang, 'Secondary Role', 'Posición Secundaria'));
  text = text.replace(/^過去の経験ポジション$/g, () => p(lang, 'Prior Experience', 'Experiencia Previa'));
  text = text.replace(/^類似・起用可能$/g, () => p(lang, 'Compatible Role', 'Rol Compatible'));
  text = text.replace(
    /^本職[・\s·]*最高適性\s*\((\d+%)\)$/,
    (_m, pct) => p(lang, `Natural Position · Peak Fit (${pct})`, `Posición Natural · Máxima Afinidad (${pct})`)
  );
  text = text.replace(
    /^サブ適性[・\s·]*高い適応力\s*\((\d+%)\)$/,
    (_m, pct) => p(lang, `Secondary Role · High Adaptability (${pct})`, `Posición Secundaria · Alta Adaptabilidad (${pct})`)
  );
  text = text.replace(
    /^過去の起用実績[・\s·]*経験ポジション\s*\((\d+%)\)$/,
    (_m, pct) => p(lang, `Experienced Role · Past Appearances (${pct})`, `Rol Experimentado · Antecedentes (${pct})`)
  );
  text = text.replace(
    /^類似ポジション[・\s·]*戦術的起用可\s*\((\d+%)\)$/,
    (_m, pct) => p(lang, `Adjacent Role · Tactical Cover (${pct})`, `Posición Afín · Cobertura Táctica (${pct})`)
  );

  // Front office dynamic templates & responses
  text = text.replace(
    /^出場機会の少ない選手（(.+?)ら）の売却・移籍リスト登録を相談する$/,
    (_m, pName) => p(lang, `Discuss selling / listing fringe players (${locInline(pName, lang)})`, `Consultar venta de suplentes (${locInline(pName, lang)})`)
  );
  text = text.replace(
    /^若手（(.+?)）のレンタル移籍による武者修行を提案する$/,
    (_m, pName) => p(lang, `Propose loan spell for youth talent ${locInline(pName, lang)}`, `Proponer cesión para el joven ${locInline(pName, lang)}`)
  );
  text = text.replace(
    /^ベテラン控え（(.+?)）の売却・現金化プランを協議する$/,
    (_m, pName) => p(lang, `Discuss cashing in on veteran backup ${locInline(pName, lang)}`, `Estudiar venta de veterano suplente (${locInline(pName, lang)})`)
  );
  text = text.replace(
    /^契約残り1年以下の主力（(.+?)ら(\d+)名）の延長方針を確認する$/,
    (_m, pName, cnt) => p(lang, `Review renewals for ${cnt} expiring player(s) (incl. ${locInline(pName, lang)})`, `Revisar renovaciones de ${cnt} jugadores por vencer (ej. ${locInline(pName, lang)})`)
  );
  text = text.replace(
    /^不満・信頼低下が見られる選手（(.+?)）へのフォローを相談する$/,
    (_m, pName) => p(lang, `Discuss morale support for ${locInline(pName, lang)}`, `Consultar apoyo anímico para ${locInline(pName, lang)}`)
  );
  text = text.replace(
    /^主力の疲労管理とターンオーバー方針（疲労警戒 (\d+)名）を共有する$/,
    (_m, cnt) => p(lang, `Align fatigue management & rotation plan (${cnt} fatigued)`, `Coordinar gestión de fatiga y rotación (${cnt} fatigados)`)
  );
  text = text.replace(
    /^緊急離脱対応（負傷(\d+)名・出場停止(\d+)名）の代替案を協議する$/,
    (_m, inj, sus) => p(lang, `Discuss cover for absences (${inj} injured · ${sus} suspended)`, `Planificar bajas (${inj} lesionados · ${sus} sancionados)`)
  );
  text = text.replace(
    /^連敗・不振（(.+?)）からの立て直し緊急協議$/,
    (_m, streak) => p(lang, `Emergency turnaround talks amid poor run (${streak.replace('連敗中', ' losses').replace('戦未勝利', ' winless')})`, `Reunión de urgencia por mala racha`)
  );
  text = text.replace(
    /^現在のスカッド編成における弱点ポジションを精査し、(.+?)現実的な補強ターゲットを提案してください。$/,
    (_m, when) => p(lang, `Please review squad weaknesses and recommend realistic targets ${when.includes('今すぐ') ? 'for immediate negotiation.' : 'ahead of the next window.'}`, `Analicen debilidades de la plantilla y propongan objetivos realistas.`)
  );
  text = text.replace(
    /^フォーメーションと選手層を踏まえ、予算内（(€[0-9.]+M)）で獲得可能な優先補強候補をピックアップしてほしい。$/,
    (_m, bud) => p(lang, `Based on our formation and depth, shortlist priority targets affordable within ${bud}.`, `Según esquema y fondo de armario, seleccionen objetivos dentro de ${bud}.`)
  );
  text = text.replace(
    /^戦力バランスを高めるため、(.+?)補強ポイントと注目選手リストを共有してほしい。$/,
    () => p(lang, `Please share priority positions and notable targets to strengthen squad balance.`, `Compartan puestos clave y objetivos destacados para equilibrar la plantilla.`)
  );
  text = text.replace(
    /^現在の資金規模（(€[0-9.]+M)）とチーム年齢構成を踏まえ、今は即戦力獲得に投資すべきか、将来性あるU23選手を優先すべきかフロントの見解を聞きたい。$/,
    (_m, bud) => p(lang, `With ${bud} budget and our current age profile, should we invest in ready-made starters or U23 prospects?`, `Con ${bud} y nuestra edad media, ¿conviene invertir en titulares o en sub-23?`)
  );
  text = text.replace(/^編成診断:\s*(.+)$/, (_m, sum) => p(lang, `Squad Diagnosis: ${translateEngineProse(sum, lang)}`, `Diagnóstico: ${translateEngineProse(sum, lang)}`));
  text = text.replace(/^チーム平均年齢\s*([0-9.]+)歳\s*\/\s*U23比率\s*(\d+\/\d+)$/, (_m, avg, u23) => p(lang, `Avg Age ${avg} yrs / U23 Share ${u23}`, `Edad Media ${avg} años / Sub-23 ${u23}`));
  text = text.replace(/^移籍リスト候補:\s*(.+)$/, (_m, n) => p(lang, `Transfer List Candidate: ${n}`, `Candidato a Transferible: ${n}`));
  text = text.replace(/^(.+?)\s+を移籍リストに登録する$/, (_m, n) => p(lang, `Place ${n} on Transfer List`, `Incluir a ${n} en transferibles`));
  text = text.replace(/^(.+?)\s+をレンタルリストに登録する$/, (_m, n) => p(lang, `Place ${n} on Loan List`, `Incluir a ${n} en cedibles`));
  text = text.replace(/^現金化検討:\s*(.+)$/, (_m, n) => p(lang, `Sale Candidate: ${n}`, `Posible Venta: ${n}`));
  text = text.replace(/^注目若手:\s*(.+)$/, (_m, n) => p(lang, `Prospect Watch: ${n}`, `Joven a Seguir: ${n}`));
  text = text.replace(/^休養推奨:\s*(.+)$/, (_m, n) => p(lang, `Rest Recommended: ${n}`, `Descanso Recomendado: ${n}`));
  text = text.replace(/^代替候補:\s*(.+)$/, (_m, n) => p(lang, `Cover Option: ${n}`, `Alternativa: ${n}`));
  text = text.replace(/^フォロー推奨:\s*(.+)$/, (_m, n) => p(lang, `Follow-up Recommended: ${n}`, `Seguimiento: ${n}`));
  text = text.replace(/^売却検討:\s*(.+)$/, (_m, n) => p(lang, `Sell Review: ${n}`, `Venta Sugerida: ${n}`));
  text = text.replace(/^(.+?) \(残(\d+)年\)$/, (_m, n, y) => p(lang, `${n} (${y}y left)`, `${n} (${y}a rest.)`));
  text = text.replace(/^売却見込み額 (€[0-9.]+M) \/ 週給枠圧縮 (€[0-9,]+)\/週$/, (_m, mv, wg) => p(lang, `Est. Fee ${mv} / Wage Savings ${wg}/wk`, `Valor est. ${mv} / Ahorro ${wg}/sem`));
  text = text.replace(/^移籍予算 (€[0-9.]+M) \/ 週給空き枠 (€[0-9,]+)$/, (_m, b, w) => p(lang, `Budget ${b} / Wage Room ${w}`, `Presupuesto ${b} / Margen ${w}`));
  text = text.replace(/^ボード信頼度 (\d+)% \/ 目標:\s*(.+)$/, (_m, c, t) => p(lang, `Board Confidence ${c}% / Target: ${localizeTacticValue(t.trim(), lang)}`, `Confianza Directiva ${c}% / Objetivo: ${localizeTacticValue(t.trim(), lang)}`));
  text = text.replace(/^戦術適合分析（(.+?)）$/, (_m, f) => p(lang, `Tactical Fit Analysis (${localizeTacticValue(f, lang)})`, `Análisis Táctico (${localizeTacticValue(f, lang)})`));
  text = text.replace(/^サポーター支持率 (\d+)% \/ 目標「([^」]+)」$/, (_m, fa, t) => p(lang, `Fan Approval ${fa}% / Target "${localizeTacticValue(t, lang)}"`, `Apoyo Afición ${fa}% / Meta "${localizeTacticValue(t, lang)}"`));

  // -------------------------------------------------------------------------
  // 6. TRANSFER ENGINE MESSAGES, COUNTERS & NEWS
  // -------------------------------------------------------------------------
  text = text.replace(
    /^交渉期限（(\d{4}-\d{2}-\d{2})）までに契約が確定しなかったため破談となりました$/,
    (_m, dt) => p(lang, `Talks collapsed as terms were not finalized before the ${dt} deadline.`, `Negociación rota al vencer el plazo del ${dt} sin acuerdo definitivo.`)
  );
  text = text.replace(
    /^(.+?)が横取り移籍を成立させました（決定要因:\s*(.+?)）$/,
    (_m, club, reasons) => p(lang, `${club.trim()} hijacked the deal (Deciding factors: ${translateEngineProse(reasons.trim(), lang)})`, `${club.trim()} se adelantó y robó el fichaje (Factores: ${translateEngineProse(reasons.trim(), lang)})`)
  );
  text = text.replace(
    /^(.+?)が(.+?)を横取り獲得！$/,
    (_m, club, player) => p(lang, `${club.trim()} Hijack Deal for ${player.trim()}!`, `¡${club.trim()} roba el fichaje de ${player.trim()}!`)
  );
  text = text.replace(
    /^お気に入り登録および獲得交渉が進んでいた(.+?)について、(.+?)がより好条件（移籍金(€[0-9.]+M)・週給(€\d+k)）を提示して逆転合意に至りました。$/,
    (_m, player, club, fee, wg) => p(lang, `Despite ongoing interest and talks for ${player.trim()}, ${club.trim()} swooped in with a superior offer (${fee} fee · ${wg}/wk) to win his signature.`, `Pese a tu interés por ${player.trim()}, ${club.trim()} presentó una oferta superior (${fee} · ${wg}/sem) y cerró el acuerdo.`)
  );
  text = text.replace(
    /^(.+?): 「(.+?)の獲得に向けて、基本移籍金 (€[0-9.]+M)(?: ＋ 活躍ボーナス (€[0-9.]+M))? を提示いたします。」$/,
    (_m, buyer, pl, fee, bon) => p(lang, `${buyer.trim()}: "For ${pl.trim()}, we propose a base fee of ${fee}${bon ? ` plus ${bon} in add-ons` : ''}."`, `${buyer.trim()}: "Por ${pl.trim()} ofrecemos ${fee}${bon ? ` más ${bon} en variables` : ''}."`)
  );
  text = text.replace(
    /^移籍金:\s*(€[0-9.]+M)(?: \+ ボーナス(€[0-9.]+M))?$/,
    (_m, fee, bon) => p(lang, `Fee: ${fee}${bon ? ` + ${bon} bonus` : ''}`, `Traspaso: ${fee}${bon ? ` + ${bon} variables` : ''}`)
  );
  text = text.replace(
    /^(.+?)が当クラブ所属の(.+?)に対し、(.+?)オファーを正式提示しました。「移籍市場」タブで受諾・拒否・直接交渉が可能です。$/,
    (_m, buyer, pl, typ) => p(lang, `${locEnt(buyer)} submitted a formal bid for ${locEnt(pl)} (${translateEngineProse(typ, lang)}). Accept, reject, or counter in Transfers.`, `${locEnt(buyer)} presentó oferta oficial por ${locEnt(pl)} (${translateEngineProse(typ, lang)}). Responde en Mercado.`)
  );
  text = text.replace(
    /^(完全移籍|レンタル移籍)[（(]基本額(€[0-9.]+M)(?:＋ボーナス)?[）)]$/,
    (_m, mode, fee) => p(lang, `${mode === 'レンタル移籍' ? 'loan' : 'permanent transfer'} (${fee} base + add-ons)`, `${mode === 'レンタル移籍' ? 'cesión' : 'traspaso definitivo'} (${fee} base + variables)`)
  );
  text = text.replace(
    /^(.+?)は現在無所属のため、移籍金ゼロ（€0）で獲得可能です。代理人と個人条件（週給・契約年数・役割）を交渉してください。$/,
    (_m, pl) => p(lang, `${pl.trim()} is a free agent and available for €0 fee. Negotiate wages, years, and role with the agent.`, `${pl.trim()} es agente libre (coste €0). Negocia salario, duración y rol con su agente.`)
  );
  text = text.replace(
    /^「(.+?)の代理人です。移籍金ゼロでの獲得交渉が可能です。提示週給・起用役割・契約年数をお知らせください。」$/,
    (_m, pl) => p(lang, `"Agent for ${pl.trim()} here. Free transfer is open—please submit wage, role, and contract length."`, `"Representante de ${pl.trim()}. Traspaso libre disponible; indiquen salario, rol y años."`)
  );
  text = text.replace(
    /^「(.+?)の強化担当です。(.+?)（推定市場価値 (€[0-9.]+M) \/ クラブ査定額 (€[0-9.]+M)）の交渉テーブルに着きました。ご希望の提示額をお知らせください。」$/,
    (_m, club, pl, mv, val) => p(lang, `"${club.trim()} Sporting Dept. here. Ready to discuss ${pl.trim()} (Value ${mv} / Asking ${val}). Please submit your bid."`, `"Dirección Deportiva de ${club.trim()}. Abiertos a negociar por ${pl.trim()} (Valor ${mv} / Tasación ${val}). Envía tu oferta."`)
  );
  text = text.replace(
    /^(?:移籍金|レンタル料)\s*(€[0-9.]+M) を正式提示しました。$/,
    (_m, fee) => p(lang, `Submitted formal ${raw.startsWith('レンタル') ? 'loan fee' : 'transfer bid'} of ${fee}.`, `Oferta formal enviada de ${fee}.`)
  );
  text = text.replace(
    /^(.+?)は提示額 (€[0-9.]+M) を受諾しました。選手本人・代理人との契約条件交渉に進んでください。$/,
    (_m, club, fee) => p(lang, `${club.trim()} accepted your ${fee} bid. Proceed to personal terms with the player.`, `${club.trim()} aceptó la oferta de ${fee}. Negocia ahora con el jugador.`)
  );
  text = text.replace(
    /^(.+?)と移籍金 (€[0-9.]+M) で合意に達しました。続いて個人条件の交渉へ進んでください。$/,
    (_m, club, fee) => p(lang, `Agreed ${fee} fee with ${club.trim()}. Proceed to personal contract talks.`, `Acuerdo de ${fee} con ${club.trim()}. Pasa a negociar el contrato.`)
  );
  text = text.replace(
    /^「(?:宿敵への売却には相場以上の条件が不可欠です|提示額はクラブ査定を下回っています)。.+?\(残忍耐度:\s*(\d+)\)」$/,
    (_m, pat) => p(lang, `"That offer falls short of our valuation—please submit a stronger bid." (Patience: ${pat})`, `"La oferta no alcanza nuestra tasación; mejórenla." (Paciencia: ${pat})`)
  );
  text = text.replace(
    /^「(€[0-9.]+M) であれば宿敵への移籍であっても承認せざるを得ません。」$/,
    (_m, fee) => p(lang, `"Even to a rival, we would accept ${fee}."`, `"Incluso a un rival, aceptaríamos ${fee}."`)
  );
  text = text.replace(
    /^「(.+?)の価値を踏まえ、(€[0-9.]+M) であればクラブ間合意が可能です。」$/,
    (_m, pl, fee) => p(lang, `"Considering ${pl.trim()}’s value, we can agree at ${fee}."`, `"Por el valor de ${pl.trim()}, cerraríamos el acuerdo en ${fee}."`)
  );
  text = text.replace(
    /^週給 (€\d+k) · 契約 (\d+)年 · 役割「([^」]+)」· 契約金 (€[0-9.]+M) を提示しました。$/,
    (_m, wg, yr, role, bon) => p(lang, `Offered ${wg}/wk · ${yr}y · Role "${localizeTacticValue(role, lang)}" · Signing Bonus ${bon}.`, `Ofrecido ${wg}/sem · ${yr}a · Rol "${localizeTacticValue(role, lang)}" · Prima ${bon}.`)
  );
  text = text.replace(
    /^「(?:ライバル移籍のため|)(.+?)(週給 €\d+k) .+\(残忍耐度:\s*(\d+)\)」$/,
    (_m, _h, wg, pat) => p(lang, `"We require improved terms around ${wg.replace('週給 ', '')}/wk and key assurances." (Patience: ${pat})`, `"Pedimos condiciones cercanas a ${wg.replace('週給 ', '')}/sem." (Paciencia: ${pat})`)
  );
  text = text.replace(
    /^(.+?)は他クラブ（(.+?)）へ横取り移籍したため確定できません。$/,
    (_m, pl, club) => p(lang, `Cannot finalize: ${pl.trim()} joined rival bidder ${club.trim()}.`, `No se pudo cerrar: ${pl.trim()} fichó por ${club.trim()}.`)
  );
  text = text.replace(
    /^(.+?)は既に自クラブに所属しています。$/,
    (_m, pl) => p(lang, `${pl.trim()} is already at your club.`, `${pl.trim()} ya pertenece a tu club.`)
  );
  text = text.replace(
    /^移籍予算が不足しています \(必要(?:額)?:\s*(€[0-9.]+M) \/ 現在(?:予算)?:\s*(€[0-9.]+M)\)$/,
    (_m, need, cur) => p(lang, `Insufficient transfer budget (Need: ${need} / Available: ${cur})`, `Presupuesto de fichajes insuficiente (Necesario: ${need} / Actual: ${cur})`)
  );
  text = text.replace(
    /^週給予算枠が不足しています \(空き:\s*(€\d+k) \/ 提示:\s*(€\d+k)\)$/,
    (_m, av, off) => p(lang, `Insufficient wage budget (Available: ${av}/wk / Offered: ${off}/wk)`, `Margen salarial insuficiente (Disponible: ${av}/sem / Oferta: ${off}/sem)`)
  );
  text = text.replace(
    /^(.+?)の契約手続きを最終確定しました！$/,
    (_m, pl) => p(lang, `Contract finalized for ${pl.trim()}!`, `¡Contrato cerrado oficialmente para ${pl.trim()}!`)
  );
  text = text.replace(
    /^(.+?)、(.+?)の保有権を完全獲得!\(移籍金(€[0-9.]+M)\)$/,
    (_m, club, pl, fee) => p(lang, `${club.trim()} Trigger Buy Option for ${pl.trim()} (${fee})!`, `¡${club.trim()} ejecuta opción de compra por ${pl.trim()} (${fee})!`)
  );
  text = text.replace(
    /^(.+?)の買取オプションを行使し、完全移籍が完了しました！$/,
    (_m, pl) => p(lang, `Buy option triggered—permanent transfer completed for ${pl.trim()}!`, `¡Opción de compra ejecutada para ${pl.trim()}!`)
  );
  text = text.replace(
    /^(.+?)への加入を強く熱望しており、交渉に極めて前向きです。$/,
    (_m, club) => p(lang, `Eager to join ${club.trim()} and very positive about negotiations.`, `Muy interesado en unirse a ${club.trim()}.`)
  );
  text = text.replace(
    /^(.+?)のプロジェクトに関心を示しており、条件次第で合意可能性が高い状態です。$/,
    (_m, club) => p(lang, `Interested in ${club.trim()}’s project; likely to agree if terms fit.`, `Atraído por el proyecto de ${club.trim()}; buen margen de acuerdo.`)
  );

  // -------------------------------------------------------------------------
  // 7. POST-MATCH & TRANSFER INTERVIEW TEMPLATES (PARAMETERIZED)
  // -------------------------------------------------------------------------
  text = text.replace(
    /^先制を許しながらも最終的に (\d+-\d+) で(.+?)を破った劇的な逆転勝利でした。ハーフタイムや終盤でチームに何が起きたのでしょうか？$/,
    (_m, sc, opp) => p(lang, `A dramatic ${sc} comeback win over ${opp.trim()} after conceding first—what sparked the turnaround?`, `Gran remontada (${sc}) ante ${opp.trim()} tras empezar abajo. ¿Qué cambió en el vestuario?`)
  );
  text = text.replace(
    /^(.+?)相手に (\d+-\d+) という圧倒的なスコアでの大勝となりました。攻撃陣の破壊力についてどう評価していますか？$/,
    (_m, opp, sc) => p(lang, `An emphatic ${sc} victory over ${opp.trim()}. How do you assess your attack today?`, `Contundente triunfo (${sc}) ante ${opp.trim()}. ¿Cómo valora al ataque hoy?`)
  );
  text = text.replace(
    /^(.+?)に (\d+-\d+) で敗れる厳しい結果となりました。ファンからも厳しい声が上がっていますが、敗因をどう受け止めていますか？$/,
    (_m, opp, sc) => p(lang, `A tough ${sc} defeat to ${opp.trim()} has sparked fan criticism. What went wrong today?`, `Dura derrota (${sc}) frente a ${opp.trim()}. ¿Cuál fue la clave de este tropiezo?`)
  );
  text = text.replace(
    /^(.+?)戦を (\d+-\d+) で落とす結果となりました。手応えと課題のどちらが強く残った試合でしたか？$/,
    (_m, opp, sc) => p(lang, `You fell ${sc} against ${opp.trim()}. What stood out more—positives or areas to fix?`, `Cayó ${sc} ante ${opp.trim()}. ¿Qué pesa más: lo positivo o los errores?`)
  );
  text = text.replace(
    /^(\d+)対(\d+)のドローで勝ち点1を分け合いました。勝ち点2を失ったのか、勝ち点1を拾ったのか、率直な評価をお聞かせください。$/,
    (_m, u, o) => p(lang, `After a ${u}-${o} draw, does it feel like two points dropped or one gained?`, `Tras el empate ${u}-${o}, ¿siente que perdió dos puntos o ganó uno?`)
  );
  text = text.replace(
    /^(.+?)との接戦を (\d+-\d+) で制しました。タフなゲームを勝ち切れた最大の要因は何でしょうか？$/,
    (_m, opp, sc) => p(lang, `You edged past ${opp.trim()} ${sc} in a tight battle. What proved decisive?`, `Triunfo trabajado (${sc}) ante ${opp.trim()}. ¿Cuál fue el factor decisivo?`)
  );
  text = text.replace(
    /^(\d+)分の(.+?)選手の劇的な終盤弾がチームを救いました。あの時間帯まで足を止めずに攻め続けられた理由は？$/,
    (_m, min, pl) => p(lang, `${pl.trim()}’s dramatic ${min}' strike rescued the match. What kept your side pushing right to the end?`, `El tanto agónico de ${pl.trim()} en el ${min}' salvó al equipo. ¿Cómo mantuvieron ese empuje?`)
  );
  text = text.replace(
    /^(.+?)はビッグモーメントに強い選手。あそこで落ち着いて決め切る技術とメンタルは特別だ。$/,
    (_m, pl) => p(lang, `${pl.trim()} thrives in big moments—that composure and technique under pressure is special.`, `${pl.trim()} crece en momentos clave; su temple y definición son especiales.`)
  );
  text = text.replace(
    /^(\d+)分に失点するなど終盤のゲームマネジメントに課題が残りました。疲労の影響はありましたか？$/,
    (_m, min) => p(lang, `Conceding in the ${min}' highlighted late game-management issues—did fatigue play a role?`, `Encajar en el ${min}' dejó dudas al cierre. ¿Influyó el desgaste físico?`)
  );
  text = text.replace(
    /^宿敵(.+?)との意地がぶつかり合うダービーでした。サポーターにとって特別な一戦を終えて今の心境は？$/,
    (_m, opp) => p(lang, `Another fierce derby against rivals ${opp.trim()}. How do you sum up a match that means so much to supporters?`, `Intenso derbi frente a ${opp.trim()}. ¿Qué sensaciones deja una cita tan especial para la afición?`)
  );
  text = text.replace(
    /^格上と目されていた(.+?)を撃破する番狂わせを起こしました！この勝利はチームにどんな変化をもたらしますか？$/,
    (_m, opp) => p(lang, `You pulled off a major upset beating favored ${opp.trim()}! What does this victory change for your squad?`, `¡Gran campanada venciendo al favorito ${opp.trim()}! ¿Qué cambia este triunfo?`)
  );
  text = text.replace(
    /^(.+?)敗退という結果に終わりました。リーグ戦など残された大会に向けてどう気持ちを切り替えますか？$/,
    (_m, comp) => p(lang, `Eliminated from ${localizeCompetitionName(comp.trim(), lang)}—how do you refocus for remaining competitions?`, `Eliminados de ${localizeCompetitionName(comp.trim(), lang)}. ¿Cómo pasan página?`)
  );
  text = text.replace(
    /^試合中に(.+?)選手が負傷交代するアクシデントがありました。状態の見通しと今後の起用プランは？$/,
    (_m, pl) => p(lang, `${pl.trim()} went off injured during the match—what is the initial outlook and cover plan?`, `${pl.trim()} salió lesionado durante el encuentro. ¿Qué diagnóstico manejan?`)
  );
  text = text.replace(
    /^若手注目株の(.+?)選手がピッチで堂々たる存在感を見せました。起用を決断した背景と今後の期待は？$/,
    (_m, pl) => p(lang, `Young prospect ${pl.trim()} impressed on the pitch—what earned them the call and what’s next?`, `El joven ${pl.trim()} brilló en el campo. ¿Qué motivó su titularidad?`)
  );
  text = text.replace(
    /^攻撃・中盤の要である(.+?)選手が今日は本来の輝きを欠いたように見えました。次戦の起用はどうお考えですか？$/,
    (_m, pl) => p(lang, `Key player ${pl.trim()} looked below their usual spark today—will they keep their spot next game?`, `${pl.trim()} estuvo por debajo de su nivel habitual hoy. ¿Seguirá en el once?`)
  );
  text = text.replace(
    /^(.+?)はチームに不可欠なワールドクラスの選手だ。誰でも調子の波はある。私とチームは彼を100%信頼している。$/,
    (_m, pl) => p(lang, `${pl.trim()} is indispensable for us. Form fluctuates—we trust him 100%.`, `${pl.trim()} es indispensable. Cualquiera tiene altibajos; confiamos en él al 100%.`)
  );
  text = text.replace(
    /^これで公式戦(\d+)連勝と絶好調です。チーム内の雰囲気と勢いをどう維持していきますか？$/,
    (_m, n) => p(lang, `Now ${n} straight wins in all competitions—how do you keep momentum and focus sharp?`, `Ya suman ${n} victorias seguidas. ¿Cómo mantienen el ritmo y la concentración?`)
  );
  text = text.replace(
    /^最後に、今日の(.+?)の戦いを見守ったサポーターと、次節へ向けたメッセージをお願いします。$/,
    (_m, club) => p(lang, `Finally, any message for ${club.trim()} supporters ahead of the next match?`, `Por último, ¿un mensaje para la afición de ${club.trim()} de cara al próximo duelo?`)
  );

  // Transfer interview questions & context summaries
  text = text.replace(
    /^(?:実際に正式オファー／クラブ間協議が確認されている事案|現時点で正式オファー未確認／クラブ内の検討段階または確定発表事案)（報道信頼度:\s*([^）]+)）$/,
    (_m, cred) => {
      const fNote = raw.startsWith('実際')
        ? p(lang, 'Formal bid / active club talks confirmed', 'Oferta oficial / negociación activa')
        : p(lang, 'Monitoring / official stage unconfirmed', 'Fase previa / sin oferta formal');
      const cLoc = EXACT_ENGINE_MAP[cred.trim()] ? EXACT_ENGINE_MAP[cred.trim()][lang] : cred.trim();
      return `${fNote} (${p(lang, 'Credibility', 'Fiabilidad')}: ${cLoc})`;
    }
  );
  text = text.replace(
    /^(.+?)などが「(.+?)が(.+?)獲得へ向けてクラブ間交渉に入っている」と報じています。交渉の状況と手応えをお聞かせください。$/,
    (_m, med, club, pl) => p(lang, `${translateEngineProse(med.trim(), lang)} reports ${club.trim()} entered club-to-club talks for ${pl.trim()}. How are negotiations progressing?`, `${translateEngineProse(med.trim(), lang)} informa que ${club.trim()} negocia por ${pl.trim()}. ¿Cómo avanzan las charlas?`)
  );
  text = text.replace(
    /^(.+?)が(.+?)（([^）]+)）へ関心を寄せていると注目が集まっています。現時点で正式オファー前の段階ですが、評価をお聞かせください。$/,
    (_m, club, pl, other) => p(lang, `${club.trim()} are linked with ${pl.trim()} (${other.trim()}). No official bid yet—what is your assessment of the player?`, `Se vincula a ${club.trim()} con ${pl.trim()} (${other.trim()}). ¿Cómo valora al jugador?`)
  );
  text = text.replace(
    /^(.+?)の加入が正式に決定しました！獲得の決め手となった点と、チームでの起用イメージを教えてください。$/,
    (_m, pl) => p(lang, `${pl.trim()} has officially signed! What sealed the move and how do you plan to deploy him?`, `¡Se oficializó la llegada de ${pl.trim()}! ¿Qué fue decisivo y qué rol tendrá?`)
  );

  // -------------------------------------------------------------------------
  // 8. SOCIAL RUMOR ENGINE TITLES, SUMMARIES & COMMENTS
  // -------------------------------------------------------------------------
  // Headlines & Summaries from upsertTransferRumorAndPost
  text = text.replace(
    /^(.+?)、(.+?)の加入を正式発表！（(.+?)）$/,
    (_m, club, pl, details) => p(lang, `${locEnt(club)} Officially Announce ${locEnt(pl)}! (${translateEngineProse(details, lang)})`, `¡${locEnt(club)} anuncia oficialmente a ${locEnt(pl)}! (${translateEngineProse(details, lang)})`)
  );
  text = text.replace(
    /^(.+?)、(.+?)を(.+?)で獲得！$/,
    (_m, club, pl, typ) => p(lang, `${locEnt(club)} Sign ${locEnt(pl)} on ${translateEngineProse(typ, lang)}!`, `¡${locEnt(club)} ficha a ${locEnt(pl)} (${translateEngineProse(typ, lang)})!`)
  );
  text = text.replace(
    /^(.+?)、(.+?)へ完全移籍が決定$/,
    (_m, pl, other) => p(lang, `${locEnt(pl)} Completes Permanent Move to ${locEnt(other)}`, `${locEnt(pl)} ficha de forma definitiva por ${locEnt(other)}`)
  );
  text = text.replace(
    /^(.+?)、(.+?)へレンタル移籍$/,
    (_m, pl, other) => p(lang, `${locEnt(pl)} Joins ${locEnt(other)} on Loan`, `${locEnt(pl)} sale cedido rumbo a ${locEnt(other)}`)
  );
  text = text.replace(
    /^(.+?)、(.+?)と(?:(\d+)年の)?契約更新に合意！$/,
    (_m, club, pl, yr) => p(lang, `${locEnt(club)} Agree ${yr ? `${yr}-Year ` : ''}Contract Extension with ${locEnt(pl)}!`, `¡${locEnt(club)} renueva a ${locEnt(pl)}${yr ? ` por ${yr} años` : ''}!`)
  );
  text = text.replace(
    /^(.+?)が契約満了に伴い(.+?)を退団$/,
    (_m, pl, club) => p(lang, `${locEnt(pl)} to Depart ${locEnt(club)} Upon Contract Expiry`, `${locEnt(pl)} dejará ${locEnt(club)} al finalizar contrato`)
  );
  text = text.replace(
    /^今期の移籍ウィンドウが正式に閉幕 — (.+?)の最終陣容確定$/,
    (_m, club) => p(lang, `Transfer Window Closed — ${locEnt(club)}’s Final Squad Confirmed`, `Mercado Cerrado — Plantilla Definitiva de ${locEnt(club)}`)
  );
  text = text.replace(
    /^(.+?)が(.+?)獲得へ向けて(.+?)と正式協議入り$/,
    (_m, club, pl, other) => p(lang, `${locEnt(club)} Open Official Talks with ${locEnt(other)} for ${locEnt(pl)}`, `${locEnt(club)} abre negociaciones con ${locEnt(other)} por ${locEnt(pl)}`)
  );
  text = text.replace(
    /^(.+?)と(.+?)、(.+?)の移籍条件で合意！（個人交渉へ）$/,
    (_m, club, other, pl) => p(lang, `${locEnt(club)} & ${locEnt(other)} Agree Deal for ${locEnt(pl)} (Personal Talks Next)!`, `¡Acuerdo entre ${locEnt(club)} y ${locEnt(other)} por ${locEnt(pl)}!`)
  );
  text = text.replace(
    /^(.+?)が(.+?)との個人条件に合意（(.+?)）$/,
    (_m, pl, club, lbl) => p(lang, `${locEnt(pl)} Agrees Personal Terms with ${locEnt(club)} (${translateEngineProse(lbl, lang)})`, `${locEnt(pl)} acuerda contrato con ${locEnt(club)} (${translateEngineProse(lbl, lang)})`)
  );
  text = text.replace(
    /^(.+?)の(.+?)獲得交渉は破談に…$/,
    (_m, club, pl) => p(lang, `${locEnt(club)}’s Pursuit of ${locEnt(pl)} Collapses...`, `Se rompe la negociación de ${locEnt(club)} por ${locEnt(pl)}...`)
  );
  text = text.replace(
    /^(.+?)が(.+?)の(.+?)に正式オファー（(.+?)）$/,
    (_m, other, club, pl, fee) => p(lang, `${locEnt(other)} Submit Formal Bid for ${locEnt(club)}’s ${locEnt(pl)} (${translateEngineProse(fee, lang)})`, `${locEnt(other)} envía oferta por ${locEnt(pl)} de ${locEnt(club)} (${translateEngineProse(fee, lang)})`)
  );
  text = text.replace(
    /^(.+?)の補強戦略と選手層を巡りファンが議論$/,
    (_m, club) => p(lang, `Supporters Debate ${locEnt(club)}’s Transfer Strategy & Squad Depth`, `La afición debate la estrategia de mercado de ${locEnt(club)}`)
  );
  text = text.replace(
    /^(.+?)が(.+?)獲得へ公式アプローチ中$/,
    (_m, club, pl) => p(lang, `${locEnt(club)} Actively Pursuing ${locEnt(pl)}`, `${locEnt(club)} negocia oficialmente por ${locEnt(pl)}`)
  );
  text = text.replace(
    /^(.+?)が(.+?)（([^）]+)）に注目（未オファー）$/,
    (_m, club, pl, other) => p(lang, `${locEnt(club)} Monitoring ${locEnt(pl)} (${locEnt(other)}) — No Bid Yet`, `${locEnt(club)} sigue de cerca a ${locEnt(pl)} (${locEnt(other)})`)
  );
  text = text.replace(
    /^(.+?)監督、(.+?)に言及「([^」]+)」$/,
    (_m, mgr, subj, lbl) => p(lang, `${locEnt(mgr)} Addresses ${subj === '移籍市場' ? 'Transfer Window' : locEnt(subj.replace('の件', ''))}: "${translateEngineProse(lbl, lang)}"`, `${locEnt(mgr)} sobre ${subj === '移籍市場' ? 'el mercado' : locEnt(subj.replace('の件', ''))}: "${translateEngineProse(lbl, lang)}"`)
  );

  // Common SNS thread replies & @author prefixes
  text = text.replace(/^@([^\s]+)\s+の(?:指摘通りで|意見も分かるけど|見解も一理あるけど)[、,]?\s*/, (_m, auth) => `@${auth} — `);
  text = text.replace(/^@([^\s]+)\s+の(?:見解|意見|指摘)[^、]*[、,]\s*/, (_m, auth) => `@${auth} — `);
  text = text.replace(/続報\s*(\d+)時間後/g, (_m, n) => p(lang, `Update +${n}h`, `Seguimiento +${n}h`));
  text = text.replace(/会見(\d+)分後/g, (_m, n) => p(lang, `${n}m post-presser`, `${n} min tras rueda`));
  text = text.replace(/会見(\d+)時間後/g, (_m, n) => p(lang, `${n}h post-presser`, `${n} h tras rueda`));

  // Match/club/rumor signal tags that get interpolated inside comments
  text = text.replace(/(\d+)チーム中(\d+)位（勝点(\d+)）/g, (_m, tot, r, pts) => p(lang, `#${r}/${tot} (${pts} pts)`, `${r}.º/${tot} (${pts} pts)`));
  text = text.replace(/直近(\d+)戦(\d+)勝(\d+)分(\d+)敗/g, (_m, m, w, d, l) => p(lang, `Last ${m}: ${w}W-${d}D-${l}L`, `Últimos ${m}: ${w}V-${d}E-${l}D`));
  text = text.replace(/直近(.+?)戦（(\d+-\d+)(勝利|引き分け|敗戦)）/g, (_m, opp, sc, res) => p(lang, `last match vs ${opp} (${sc} ${res === '勝利' ? 'W' : res === '敗戦' ? 'L' : 'D'})`, `último duelo ante ${opp} (${sc} ${res === '勝利' ? 'V' : res === '敗戦' ? 'D' : 'E'})`));
  text = text.replace(/給与バランスは健全/g, () => p(lang, 'healthy wage balance', 'equilibrio salarial sano'));
  text = text.replace(/人件費バランス要調整/g, () => p(lang, 'tightening wage headroom', 'margen salarial ajustado'));
  text = text.replace(/給与枠がかなり逼迫中/g, () => p(lang, 'critically tight wage cap', 'masa salarial al límite'));
  text = text.replace(/給与枠にまだ余裕あり/g, () => p(lang, 'ample wage room', 'margen salarial cómodo'));
  text = text.replace(/アカデミーの若手/g, () => p(lang, 'academy prospects', 'canteranos'));
  text = text.replace(/フリートランスファー（€0）/g, () => p(lang, 'Free Transfer (€0)', 'Agente Libre (€0)'));
  text = text.replace(/フリートランスファー（移籍金ゼロ）/g, () => p(lang, 'Free Transfer (€0)', 'Agente Libre (€0)'));
  text = text.replace(/推定市場価値(€[0-9.]+M)規模/g, (_m, val) => p(lang, `est. value ~${val}`, `valor est. ~${val}`));

  // Cup League Phase news
  text = text.replace(
    /^リーグフェーズ(\d+)位！自動ベスト16進出決定（2月プレーオフ免除）$/,
    (_m, r) => p(lang, `Finished #${r} in League Phase — Automatic Round of 16 Berth!`, `¡${r}.º en Fase Liga! Clasificado directo a Octavos de Final`)
  );
  text = text.replace(
    /^リーグフェーズ(\d+)位で決勝Tプレーオフ進出決定！$/,
    (_m, r) => p(lang, `Finished #${r} in League Phase — Reaches Knockout Play-offs!`, `¡${r}.º en Fase Liga! Clasificado al Play-off Eliminatorio`)
  );
  text = text.replace(
    /^リーグフェーズ(\d+)位で敗退決定$/,
    (_m, r) => p(lang, `Eliminated After Finishing #${r} in League Phase`, `Eliminado tras finalizar ${r}.º en Fase Liga`)
  );
  text = text.replace(
    /^決勝Tプレーオフ終了！ラウンド16の対戦カードが正式決定$/,
    () => p(lang, `Knockout Play-offs Complete! Round of 16 Draw Set`, `¡Play-offs finalizados! Cruces de Octavos definidos`)
  );

  // NT Squad Announcement & Ranking batch
  text = text.replace(
    /^([^、]+)、最新招集メンバー(\d+)名を発表！$/,
    (_m, nat, cnt) => p(lang, `${translateEngineProse(nat.trim(), lang)} Announces ${cnt}-Man International Squad!`, `¡${translateEngineProse(nat.trim(), lang)} anuncia su lista de ${cnt} convocados!`)
  );
  text = text.replace(
    /^(.+?)代表メンバー(\d+)名を正式発表しました。$/,
    (_m, nat, cnt) => p(lang, `Officially announced ${cnt}-man squad for ${localizeNationality(nat.trim(), lang)}.`, `Lista oficial de ${cnt} jugadores anunciada para ${localizeNationality(nat.trim(), lang)}.`)
  );
  text = text.replace(
    /^(.+?)監督が招集メンバー(\d+)名を正式発表。(.+?)らが選出された(?:一方、(.+?)\(OVR (\d+)\)は選外となった|バランスの取れた布陣となった)。$/,
    (_m, mgr, cnt, top, omitted) =>
      p(
        lang,
        `${mgr.trim()} named a ${cnt}-man squad featuring ${top.trim()}${omitted ? `, while ${omitted.trim()} missed the cut` : ' in a balanced selection'}.`,
        `${mgr.trim()} convocó a ${cnt} jugadores liderados por ${top.trim()}${omitted ? `, dejando fuera a ${omitted.trim()}` : ''}.`
      )
  );
  text = text.replace(
    /^(.+?)、(\d{4}-\d{2}-\d{2})に([^\s]+)\s+(.+?)と対戦へ$/,
    (_m, myNt, dt, fl, oppNt) => p(lang, `${translateEngineProse(myNt.trim(), lang)} set for friendly vs ${fl} ${translateEngineProse(oppNt.trim(), lang)} on ${dt}`, `${translateEngineProse(myNt.trim(), lang)} jugará ante ${fl} ${translateEngineProse(oppNt.trim(), lang)} el ${dt}`)
  );
  text = text.replace(
    /^(.+?)国営スポーツ紙$/,
    (_m, nat) => p(lang, `${localizeNationality(nat.trim(), lang)} National Sports Press`, `Prensa Deportiva Nacional (${localizeNationality(nat.trim(), lang)})`)
  );
  text = text.replace(
    /^今回招集した(\d+)名の選手選考で最も重視したポイントと、次戦に向けた手応えを教えてください。$/,
    (_m, cnt) => p(lang, `What mattered most in picking this ${cnt}-man squad, and how confident are you ahead of the next match?`, `¿Qué primó al elegir estos ${cnt} convocados y cómo llegan al próximo duelo?`)
  );
  text = text.replace(
    /^国際親善試合 \(FIFA #(\d+)\)$/,
    (_m, r) => p(lang, `International Friendly (FIFA #${r})`, `Amistoso Internacional (FIFA #${r})`)
  );

  // -------------------------------------------------------------------------
  // 9. CLUB VISION ROADMAPS, TACTICS SPECULATION, TRANSFER NEGOTIATIONS & GLOBAL NEWS
  // -------------------------------------------------------------------------
  // Club Vision overviewPhilosophy (all 6 club tier variants)
  text = text.replace(
    /^(.+?)は本来トップリーグで戦うべき実力と歴史を持つクラブです。理事会およびサポーターの要求は明確であり、「1年での1部自動昇格」こそが唯一の目標です。$/,
    (_m, c) => p(lang, `${c.trim()} possesses the stature and history of a top-flight club. Board and supporters share one clear mandate: automatic promotion back to Division 1 within one season.`, `${c.trim()} tiene historia de primera división. Directiva y afición exigen el ascenso automático en una temporada.`)
  );
  text = text.replace(
    /^(.+?)は持続可能な成長と堅実なクラブ経営を重視しています。無理な投資を避け、アカデミーからの若手育成と組織的な戦術構築により、2〜3年以内での1部昇格を目指します。$/,
    (_m, c) => p(lang, `${c.trim()} prioritizes sustainable growth and prudent management—avoiding reckless spending while developing academy talent to reach Division 1 in 2–3 years.`, `${c.trim()} prioriza crecimiento sostenible, cantera y solidez táctica para ascender a Primera en 2–3 años.`)
  );
  text = text.replace(
    /^(.+?)はアジアおよび日本を牽引する名門クラブです。国内三冠争いは当然の義務であり、ACLエリート制覇とクラブW杯進出が長期ビジョンです。$/,
    (_m, c) => p(lang, `${c.trim()} is one of Asia and Japan’s flagship clubs. Challenging for a domestic treble is expected, with ACL Elite glory and Club World Cup contention as the long-term vision.`, `${c.trim()} es un club referente en Asia y Japón. Luchar por títulos locales, conquistar la ACL Elite y llegar al Mundial de Clubes es la meta.`)
  );
  text = text.replace(
    /^(.+?)は世界屈指のメガクラブです。国内外の全コンペティションで優勝を争うことが常に課せられており、勝利のみならず魅力的で支配的なフットボールが求められます。$/,
    (_m, c) => p(lang, `${c.trim()} is a world-class powerhouse expected to challenge for every domestic and European trophy with dominant, entertaining football.`, `${c.trim()} es un gigante mundial obligado a competir por todos los títulos con un fútbol dominante y atractivo.`)
  );
  text = text.replace(
    /^(.+?)はJ1上位の常連であり、悲願のリーグ初制覇・ACL進出を狙う挑戦者です。着実なスカッド強化によりビッグクラブへの定着を図ります。$/,
    (_m, c) => p(lang, `${c.trim()} is a regular J1 upper-table force pushing for league silverware and ACL qualification through steady squad investment.`, `${c.trim()} es habitual de la zona alta en J1 que aspira al título y plaza ACL mediante refuerzos constantes.`)
  );
  text = text.replace(
    /^(.+?)はトップリーグの上位争いを演じる実力派クラブです。欧州チャンピオンズリーグ出場権の確保を最大の標的とし、格上相手にも互角に渡り合います。$/,
    (_m, c) => p(lang, `${c.trim()} is an ambitious top-flight contender focused on securing UEFA Champions League qualification while competing head-to-head with the elite.`, `${c.trim()} compite en la zona noble con la mira en clasificar a UEFA Champions League y plantar cara a los grandes.`)
  );
  text = text.replace(
    /^(.+?)にとって1部トップリーグで生き残ることは最大の価値です。強豪クラブからの大金獲得と賢明な投資、粘り強い守備組織で中位〜上位進出の足がかりを作ります。$/,
    (_m, c) => p(lang, `Top-flight survival is paramount for ${c.trim()}. Smart investment, resilient defending, and key upsets will build a platform toward mid-table security.`, `Mantener la categoría es vital para ${c.trim()}; inversión inteligente y solidez defensiva abrirán camino a media tabla.`)
  );

  // TacticsSquadTab bench-out speculation headlines & bodies
  text = text.replace(
    /^(.+?)、まさかのベンチ外。移籍を希望しているのではないかとの憶測も$/,
    (_m, pl) => p(lang, `Shock omission for ${pl.trim()}—transfer exit speculation mounts`, `Sorprendente descarte de ${pl.trim()}; crecen rumores de salida`)
  );
  text = text.replace(
    /^主力(.+?)がメンバー外。監督との関係に注目集まる$/,
    (_m, pl) => p(lang, `Key player ${pl.trim()} left out of matchday squad—all eyes on manager ties`, `La figura ${pl.trim()} fuera de la convocatoria; miradas sobre el técnico`)
  );
  text = text.replace(
    /^本日のチーム発表で主力選手である(.+?)がベンチ外となったことが判明。.+$/,
    (_m, pl) => p(lang, `Today's squad announcement revealed star player ${pl.trim()} was dropped from the matchday list without injury news, sparking intense media and fan transfer speculation.`, `La lista de hoy dejó fuera al titular ${pl.trim()} sin parte médico oficial, disparando rumores de mercado y tensión táctica.`)
  );
  text = text.replace(
    /^看板選手の(.+?)が登録外に。現地記者は.+$/,
    (_m, pl) => p(lang, `Marquee player ${pl.trim()} was omitted from the squad. Local reporters hint at possible tactical friction behind closed doors.`, `El referente ${pl.trim()} quedó fuera de la lista. La prensa local apunta a posibles diferencias tácticas internas.`)
  );

  // TransferMarketTab negotiation & offer dialogue
  text = text.replace(
    /^「(.+?)の公認代理人です。クラブ間合意の報告を受けました。本人の希望条件は週給(€\d+k)前後、契約年数、および明確なチーム内役割です。」$/,
    (_m, pl, wg) => p(lang, `"Authorized agent for ${pl.trim()} here. Club agreement confirmed—we seek around ${wg}/wk, fair contract length, and a clear squad role."`, `"Representante oficial de ${pl.trim()}. Tras el acuerdo entre clubes, buscamos unos ${wg}/sem y rol claro."`)
  );
  text = text.replace(
    /^監督\/クラブ提示:\s*「([^」]+)」$/,
    (_m, inner) => p(lang, `Manager/Club Offer: "${translateEngineProse(inner.trim(), lang)}"`, `Oferta del Club/Técnico: "${translateEngineProse(inner.trim(), lang)}"`)
  );
  text = text.replace(
    /^移籍金\s*(€[0-9.]+M)(?:\s*＋\s*活躍ボーナス\s*(€[0-9.]+M))?(?:\s*\((\d+)回分割\))?(?:\s*\(次回売却益(\d+)%\))?(?:\s*\(買戻し特約\))?\s*を提案する。?$/,
    (_m, fee, bon, inst, sellOn) => {
      const parts = [p(lang, `Fee ${fee}`, `Traspaso ${fee}`)];
      if (bon) parts.push(p(lang, `+ ${bon} bonus`, `+ ${bon} variables`));
      if (inst) parts.push(p(lang, `(${inst} installments)`, `(${inst} plazos)`));
      if (sellOn) parts.push(p(lang, `(${sellOn}% sell-on)`, `(${sellOn}% futura venta)`));
      if (raw.includes('買戻し特約')) parts.push(p(lang, `(buyback clause)`, `(opción de recompra)`));
      return p(lang, `Propose ${parts.join(' ')}.`, `Proponemos ${parts.join(' ')}.`);
    }
  );
  text = text.replace(/^再提示:\s*(€[0-9.]+M)$/, (_m, fee) => p(lang, `Counter: ${fee}`, `Contraoferta: ${fee}`));
  text = text.replace(/^移籍金:\s*(€[0-9.]+M)$/, (_m, fee) => p(lang, `Fee: ${fee}`, `Traspaso: ${fee}`));

  // Global AI transfer & rumor headlines/bodies
  text = text.replace(
    /^([^【\n]+?)が([^へ\s][^へ]*?)へ完全移籍！移籍金(€[0-9.]+M)でサイン$/,
    (_m, pl, club, fee) => p(lang, `${locEnt(pl)} completes permanent move to ${locEnt(club)} for ${fee}!`, `¡${locEnt(pl)} ficha de forma definitiva por ${locEnt(club)} (${fee})!`)
  );
  text = text.replace(
    /^([^【\n]+?)が世界的名手(.+?)と契約！移籍金ゼロの超大型補強$/,
    (_m, club, pl) => p(lang, `${locEnt(club)} sign superstar ${locEnt(pl)} on a free transfer!`, `¡${locEnt(club)} ficha libre a la estrella ${locEnt(pl)}!`)
  );
  text = text.replace(
    /^([^【\n]+?)が([^へ]+?)へ加入！買取OP\s*(€[0-9.]+M)$/,
    (_m, pl, club, fee) => p(lang, `${locEnt(pl)} joins ${locEnt(club)} on loan with ${fee} buy option!`, `¡${locEnt(pl)} llega cedido a ${locEnt(club)} (opción ${fee})!`)
  );
  text = text.replace(
    /^移籍市場にビッグニュース。(.+?)が(.+?)から(.+?)への移籍を完了しました。.*$/,
    (_m, pl, fromC, toC) => p(lang, `Breaking transfer news: ${locEnt(pl)} has completed a move from ${locEnt(fromC)} to ${locEnt(toC)}, drawing widespread excitement ahead of his debut.`, `Noticia de mercado: ${locEnt(pl)} completó su traspaso de ${locEnt(fromC)} a ${locEnt(toC)} generando gran expectación.`)
  );
  text = text.replace(
    /^(.+?)から(.+?)へ、(.+?)の期限付き移籍が正式成立。.*$/,
    (_m, fromC, toC, pl) => p(lang, `Loan deal officially completed: ${locEnt(pl)} joins ${locEnt(toC)} from ${locEnt(fromC)}, expected to make an immediate impact.`, `Cesión oficial: ${locEnt(pl)} pasa de ${locEnt(fromC)} a ${locEnt(toC)} listo para aportar desde el inicio.`)
  );
  text = text.replace(
    /^出場機会の確保と急成長を目指し、(.+?)所属の(.+?)が(.+?)への育成型期限付き移籍で合意しました。?$/,
    (_m, fromC, pl, toC) => p(lang, `Seeking regular minutes and rapid development, ${locEnt(fromC)}'s ${locEnt(pl)} agreed a development loan move to ${locEnt(toC)}.`, `En busca de minutos y progresión, ${locEnt(pl)} (${locEnt(fromC)}) acordó su cesión formativa a ${locEnt(toC)}.`)
  );
  text = text.replace(
    /^出場機会の確保と急成長を目指し、(.+?)が(.+?)から(.+?)へ育成型レンタルで合流。.*$/,
    (_m, pl, fromC, toC) => p(lang, `Seeking regular minutes and rapid development, ${locEnt(pl)} has joined ${locEnt(toC)} on a development loan from ${locEnt(fromC)}.`, `En busca de minutos y progresión, ${locEnt(pl)} llega cedido a ${locEnt(toC)} desde ${locEnt(fromC)}.`)
  );
  text = text.replace(
    /^移籍市場に激震！無所属（フリーエージェント）となっていた世界的スーパースター(.+?)（(\d+)歳）に対し、(.+?)が熱烈なオファーを提示。.*$/,
    (_m, pl, age, club) => p(lang, `Transfer bombshell! ${locEnt(club)} have signed free-agent superstar ${locEnt(pl)} (${age}) on a €0 transfer, sparking global fan excitement.`, `¡Bombazo en el mercado! ${locEnt(club)} ficha libre al astro ${locEnt(pl)} (${age} años) a coste cero.`)
  );
  text = text.replace(
    /^(.+?)から(.+?)所属の(.+?)へ正式オファーが届いていることが確認されました。.*$/,
    (_m, buyer, club, pl) => p(lang, `${locEnt(buyer)} have submitted an official bid for ${locEnt(club)}’s ${locEnt(pl)}, sparking intense debate over whether to accept or hold firm.`, `Se confirmó oferta oficial de ${locEnt(buyer)} por ${locEnt(pl)} (${locEnt(club)}), generando debate entre la afición.`)
  );
  text = text.replace(
    /^移籍市場が動く中、(.+?)の優先補強ポジションや若手起用、予算配分を巡ってSNSで様々な立場の意見が交わされています。?$/,
    (_m, club) => p(lang, `With the transfer window active, supporters are debating ${locEnt(club)}’s priority positions, youth pathway, and budget allocation across social feeds.`, `Con el mercado activo, la afición debate sobre prioridades de fichajes, cantera y presupuesto en ${locEnt(club)}.`)
  );
  text = text.replace(
    /^(.+?)は本日、チームの新たな舵取り役として経験と手腕を兼ね備えた(.+?)監督の招聘を発表しました。.+$/,
    (_m, club, mgr) => p(lang, `${club.trim()} today announced ${mgr.trim()} as their new manager, tasked with guiding the squad forward.`, `${club.trim()} anunció hoy a ${mgr.trim()} como nuevo entrenador para liderar el proyecto.`)
  );
  text = text.replace(
    /^(.+?)監督、(.+?)就任会見に登壇！$/,
    (_m, mgr, club) => p(lang, `${mgr.trim()} Speaks at ${club.trim()} Unveiling Presser!`, `¡${mgr.trim()} habla en su presentación con ${club.trim()}!`)
  );
  text = text.replace(
    /^(.+?)で新たな指揮を執る(.+?)監督が所信表明。「([^」]+)」と力強く宣言した。$/,
    (_m, club, mgr, q) => p(lang, `New ${club.trim()} manager ${mgr.trim()} set out his vision: "${translateEngineProse(q, lang)}"`, `El nuevo técnico de ${club.trim()}, ${mgr.trim()}, declaró: "${translateEngineProse(q, lang)}"`)
  );

  // Additional Front Office weakness summaries & replies
  text = text.replace(
    /^守備陣平均OVR\((\d+)\)が他セクションより低め$/,
    (_m, ovr) => p(lang, `Defense avg OVR (${ovr}) trails other departments`, `OVR medio en defensa (${ovr}) inferior al resto`)
  );
  text = text.replace(
    /^攻撃陣平均OVR\((\d+)\)の底上げ余地あり$/,
    (_m, ovr) => p(lang, `Attack avg OVR (${ovr}) has room for upgrade`, `Margen de mejora en OVR ofensivo (${ovr})`)
  );
  text = text.replace(
    /^GK層が薄い$/,
    () => p(lang, 'Thin goalkeeper depth', 'Poca profundidad en portería')
  );
  text = text.replace(
    /^CBが(\d+)名と薄く枚数補強推奨$/,
    (_m, n) => p(lang, `Only ${n} CBs—center-back depth needed`, `Solo ${n} centrales; se recomienda reforzar`)
  );
  text = text.replace(
    /^生粋のST\/CFが(\d+)名のみ$/,
    (_m, n) => p(lang, `Only ${n} natural ST/CF`, `Solo ${n} delanteros centro puros`)
  );
  text = text.replace(
    /^主力に32歳以上が(\d+)名おり世代交代検討$/,
    (_m, n) => p(lang, `${n} key players aged 32+ (succession planning advised)`, `${n} titulares de 32+ años (planificar relevo)`)
  );
  text = text.replace(
    /^スタメン(\d+)名が高疲労$/,
    (_m, n) => p(lang, `${n} starters carrying high fatigue`, `${n} titulares con fatiga alta`)
  );
  text = text.replace(
    /^残契約1年以下が(\d+)名$/,
    (_m, n) => p(lang, `${n} player(s) in final contract year`, `${n} jugador(es) con ≤1 año de contrato`)
  );
  text = text.replace(
    /^GK:(\d+)・DF平均(\d+)・MF平均(\d+)・FW平均(\d+)（全体バランス良好）$/,
    (_m, gk, d, m, f) => p(lang, `GK:${gk} · DEF ${d} · MID ${m} · FWD ${f} (Well Balanced)`, `POR:${gk} · DEF ${d} · MED ${m} · DEL ${f} (Equilibrado)`)
  );

  // Front Office promptText templates missing in section 5
  text = text.replace(
    /^スカッド適正化に向け、控えに回っている(.+?)の売却オファー募集を進めるべきか相談したい。$/,
    (_m, pl) => p(lang, `For squad balance, should we invite transfer offers for backup ${locInline(pl, lang)}?`, `Para equilibrar la plantilla, ¿debemos buscar ofertas por ${locInline(pl, lang)}?`)
  );
  text = text.replace(
    /^給与枠の整理と戦力見直しのため、(.+?)の放出・移籍リスト登録についてフロントの見解を聞きたい。$/,
    (_m, pl) => p(lang, `To streamline wages, I’d like Front Office feedback on transfer-listing ${locInline(pl, lang)}.`, `Para liberar masa salarial, quiero su opinión sobre declarar transferible a ${locInline(pl, lang)}.`)
  );
  text = text.replace(
    /^将来有望な(.+?)に実戦経験を積ませるため、レンタル移籍リスト登録を進めたい。$/,
    (_m, pl) => p(lang, `To give promising ${locInline(pl, lang)} senior match minutes, I’d like to place him on the loan list.`, `Para dar minutos al prometedor ${locInline(pl, lang)}, quiero incluirlo en la lista de cedibles.`)
  );
  text = text.replace(
    /^(.+?)（(\d+)歳 \/ OVR (\d+) \/ 推定(€[0-9.]+M)）の今後の起用見込みを踏まえ、市場価値が残るうちの売却を検討したい。$/,
    (_m, pl, age, ovr, val) =>
      p(
        lang,
        `Given limited upcoming minutes for ${locEnt(pl)} (${age} yrs / OVR ${ovr} / est. ${val}), let’s consider selling while his market value remains strong.`,
        `Dada la poca participación prevista para ${locEnt(pl)} (${age} años / MED ${ovr} / est. ${val}), valoremos su venta mientras mantiene valor de mercado.`
      )
  );
  text = text.replace(
    /^(.+?)の今後の起用見込みを踏まえ、市場価値が残るうちの売却を検討したい。$/,
    (_m, pl) => p(lang, `Given limited upcoming minutes for ${locInline(pl, lang)}, let’s consider selling while his market value remains high.`, `Viendo los pocos minutos previstos para ${locInline(pl, lang)}, estudiemos venderlo mientras conserve valor.`)
  );
  text = text.replace(
    /^現在の移籍予算（(€[0-9.]+M)）の一部を週給予算枠へ振り替え、主力との契約更改や年俸枠の余力（現在空き(€[0-9,]+)\/週）を確保したい。$/,
    (_m, b, w) => p(lang, `Let’s shift part of our ${b} transfer budget into the wage cap (currently ${w}/wk free) for contract renewals.`, `Reasignemos parte de los ${b} de fichajes al margen salarial (libre: ${w}/sem) para renovaciones.`)
  );
  text = text.replace(
    /^現在の疲労蓄積状況（疲労45%以上 (\d+)名）を踏まえ、カップ戦や下位戦でのローテーション起用に対するフロントの理解と基準を確認したい。$/,
    (_m, c) => p(lang, `With ${c} player(s) above 45% fatigue, let’s confirm Front Office alignment on rotation in cup/lower fixtures.`, `Con ${c} jugador(es) por encima del 45% de fatiga, confirmemos criterio de rotación.`)
  );
  text = text.replace(
    /^目標「([^」]+)」に対する現在の達成見込みと、ボードが最も重視している評価ポイントを共有してほしい。$/,
    (_m, tgt) => p(lang, `Please share the Board’s assessment of our odds to achieve "${localizeTacticValue(tgt, lang)}" and top evaluation criteria.`, `Compartan la previsión de lograr "${localizeTacticValue(tgt, lang)}" y los criterios clave de la Directiva.`)
  );
  text = text.replace(
    /^ここまでの戦いぶり（ボード信頼度 (\d+)%）を踏まえ、今後の連戦に向けた目標基準とフロントの温度感を確認したい。$/,
    (_m, c) => p(lang, `With Board confidence at ${c}%, let’s confirm expectations and Front Office sentiment for the upcoming schedule.`, `Con confianza en ${c}%, confirmemos expectativas y sintonía de la Directiva ante los próximos duelos.`)
  );
  text = text.replace(
    /^現在の基本フォーメーション（([^）]+)）と選手構成の適性バランスについて、データ面からの客観評価を出してほしい。$/,
    (_m, fm) => p(lang, `Please provide an objective data evaluation of how well our squad fits the ${fm} formation.`, `Por favor, elaboren un análisis objetivo del encaje de la plantilla en el ${fm}.`)
  );
  text = text.replace(
    /^サポーター支持率（(\d+)%）と目標達成に必要な勝ち点ペースについて、フロント側のシミュレーション見通しを確認したい。$/,
    (_m, fa) => p(lang, `With fan approval at ${fa}%, let’s review your projection for the points pace needed to meet our goal.`, `Con apoyo en ${fa}%, revisemos el ritmo de puntos proyectado para cumplir la meta.`)
  );
  text = text.replace(
    /^(.+?)を含む(\d+)名の離脱者発生に伴い、内部代替または緊急補強オプションを検討したい。$/,
    (_m, pl, cnt) => p(lang, `With ${cnt} player(s) sidelined (including ${locInline(pl, lang)}), let’s evaluate internal cover or emergency reinforcements.`, `Con ${cnt} baja(s) (incluido ${locInline(pl, lang)}), analicemos recambios internos o refuerzos urgentes.`)
  );

  // Front Office deterministic replies (frontOfficeTemplateEngine.ts lines 369-672)
  text = text.replace(
    /^強化部データ班の精査結果をご報告します。現在の課題は「([^」]+)」です。\s*(.+)$/,
    (_m, weak, tail) => {
      const tWeak = translateEngineProse(weak, lang);
      const tTail = translateEngineProse(tail, lang);
      return p(lang, `Sporting Analytics review: key area noted is "${tWeak}". ${tTail}`, `Informe de Análisis Deportivo: punto clave "${tWeak}". ${tTail}`);
    }
  );
  text = text.replace(
    /^現有スカッド（([^）]+)）の構造分析では「([^」]+)」が優先課題として浮かび上がりました。\s*(.+)$/,
    (_m, fm, weak, tail) => p(lang, `Structural review of ${fm} highlighted "${translateEngineProse(weak, lang)}" as a priority. ${translateEngineProse(tail, lang)}`, `El análisis estructural del ${fm} destacó "${translateEngineProse(weak, lang)}". ${translateEngineProse(tail, lang)}`)
  );
  text = text.replace(
    /^移籍予算 (€[0-9.]+M) 内で現実的に獲得検討できる候補を3名抽出しました。移籍市場タブからオファー条件をご確認ください。$/,
    (_m, b) => p(lang, `Shortlisted 3 realistic targets within our ${b} transfer budget—check Transfers to review bids.`, `Seleccionamos 3 objetivos realistas dentro del presupuesto (${b}); revísalos en Mercado.`)
  );
  text = text.replace(
    /^現在の平均年齢は ([0-9.]+)歳（U23選手 (\d+)名）です。フロントとしては「([^」]+)」方針を推奨します。$/,
    (_m, avg, u23, rec) => p(lang, `Current squad average age is ${avg} (${u23} U23 players). Front Office recommends: "${rec.includes('U23若手') ? 'Increasing U23 investment while selectively adding 1–2 proven starters' : 'Adding proven impact starters to complement our developing young core'}".`, `Edad media actual: ${avg} años (${u23} Sub-23). La Directiva recomienda: "${rec.includes('U23若手') ? 'Invertir más en jóvenes Sub-23 sumando 1-2 titulares puntuales' : 'Sumar titulares contrastados junto a la base joven'}".`)
  );
  text = text.replace(
    /^ご提案の通り、(.+?)は現在の序列・市場価値推移を踏まえると売却による資金・給与枠の確保が合理的な選択肢です。下の承認ボタンで正式に移籍リストへ登録できます。$/,
    (_m, pl) => p(lang, `Agreed—considering ${locInline(pl, lang)}’s standing and market value, selling to free funds and wages is logical. Approve below to transfer-list him.`, `De acuerdo: por estatus y valor de ${locInline(pl, lang)}, vender para liberar margen es lo más lógico. Aprueba abajo.`)
  );
  text = text.replace(
    /^(.+?)は実戦出場時間の確保が成長に直結する段階です。他クラブからのレンタルオファーを募るため、リスト登録をご承認ください。$/,
    (_m, pl) => p(lang, `${locInline(pl, lang)} needs regular senior minutes to develop. Approve below to place him on the loan list and invite offers.`, `${locInline(pl, lang)} necesita minutos para crecer. Aprueba abajo para incluirlo en la lista de cedibles.`)
  );
  text = text.replace(
    /^最新の財務状況をご報告します。残移籍予算は (€[0-9.]+M)、チーム総週給は (€[0-9,]+)（予算上限に対する余力:\s*(€[0-9,]+)\/週）となっております。計画的な補強・契約延長が可能です。$/,
    (_m, b, sp, av) => p(lang, `Financial summary: Transfer Budget ${b}, total wages ${sp}/wk (headroom ${av}/wk). You have room for planned deals and renewals.`, `Resumen financiero: Presupuesto ${b}, masa salarial ${sp}/sem (margen libre ${av}/sem).`)
  );
  text = text.replace(
    /^出場機会が限られている選手のうち、(.+?)の整理で総額約(€[0-9.]+M)の資金捻出が見込めます。移籍市場・チームハブから移籍リスト設定が可能です。$/,
    (_m, list, tot) => p(lang, `Moving fringe players (${locInline(list, lang)}) could raise roughly ${tot}. Set transfer listings via Transfers or Team Hub.`, `Vender descartes (${locInline(list, lang)}) podría generar unos ${tot}. Configúralo en Mercado o Gestión.`)
  );
  text = text.replace(
    /^取締役会へ監督のご要望を共有しました。現在の好調なチーム運営（ボード信頼度 (\d+)%）が評価されており、次の決算・移籍市場査定において前向きな予算上乗せが検討対象となっております。$/,
    (_m, c) => p(lang, `Shared your request with the Board. With strong confidence (${c}%), an upcoming budget boost will be favorably reviewed.`, `Trasladamos tu solicitud a la Directiva. Con confianza del ${c}%, estudiarán ampliar presupuesto pronto.`)
  );
  text = text.replace(
    /^取締役会へ申し入れましたが、現行予算枠内（(€[0-9.]+M)）でのやりくりをまずは優先してほしいとの回答でした。.+$/,
    (_m, b) => p(lang, `The Board reviewed the request and advised operating within the current ${b} budget first, revisiting after sales or higher results.`, `La Directiva pide priorizar el presupuesto actual (${b}) antes de solicitar ampliaciones.`)
  );
  text = text.replace(
    /^現在、契約残り1年未満の主戦力は発生しておらず、契約構造は健全です。主力コア（(.+?)）の価値も安定推移しています。$/,
    (_m, core) => p(lang, `Contract health is solid with no key players entering their final year. Core value (${locInline(core, lang)}) remains stable.`, `Estructura contractual sana sin titulares por vencer; el valor del núcleo (${locInline(core, lang)}) es estable.`)
  );
  text = text.replace(
    /^契約残り1年以下の選手について優先度評価をまとめました。特に(.+?)はフリー流出リスクがあるため、チームハブから早期の契約延長交渉を推奨します。$/,
    (_m, pl) => p(lang, `Priority contract review complete—${locInline(pl, lang)} risks leaving free unless renewed soon in Team Hub.`, `Revisión de contratos: ${locInline(pl, lang)} podría salir gratis si no renueva pronto en Gestión del Equipo.`)
  );
  text = text.replace(
    /^(.+?)についてはフロント側でも代理人経由でフォローを入れておきます。.+$/,
    (_m, pl) => p(lang, `Front Office will check in with ${locInline(pl, lang)}’s agent as well. Clarifying playing time and role will help stabilize morale.`, `La Directiva contactará al agente de ${locInline(pl, lang)}. Aclarar minutos y rol estabilizará el vestuario.`)
  );
  text = text.replace(
    /^育成・スカウト評価では、(.+?)が最も伸び代が高い有望株です。主戦以外の実戦投入はポジション適性成長にも好影響を与えます。$/,
    (_m, list) => p(lang, `Academy/scouting top growth prospects: ${locInline(list, lang)}. Match minutes will also accelerate secondary-position mastery.`, `Mayores promesas según ojeo: ${locInline(list, lang)}. Darles minutos acelerará su adaptación táctica.`)
  );
  text = text.replace(
    /^疲労が蓄積している選手（(.+?)）については、連戦中のターンオーバー起用をフロントとしても全面的に支持します。.+$/,
    (_m, list) => p(lang, `Front Office fully supports rotating fatigued players (${locInline(list, lang)}) to prevent long-term injuries.`, `Respaldamos rotar a los jugadores fatigados (${locInline(list, lang)}) para evitar lesiones largas.`)
  );
  text = text.replace(
    /^現在のボード信頼度は (\d+)%（通算 (\d+)戦 (\d+)勝 \/ 目標「([^」]+)」）です。(.+)$/,
    (_m, c, m, w, tgt, tail) => {
      const ok = tail.includes('全面的に支持');
      return p(
        lang,
        `Board confidence is ${c}% (${w} wins in ${m} matches / Target "${localizeTacticValue(tgt, lang)}"). ${ok ? 'The Board strongly backs your direction.' : 'Recent points require improvement, but Front Office support remains steady.'}`,
        `Confianza Directiva: ${c}% (${w} victorias en ${m} partidos / Meta "${localizeTacticValue(tgt, lang)}"). ${ok ? 'La Directiva respalda tu labor.' : 'Hay margen de mejora en puntos, con apoyo continuo.'}`
      );
    }
  );
  text = text.replace(
    /^基本布陣（([^）]+)）に対する現スカッドの適合度を確認しました。現状の編成ポイント：(.+?)。試合前分析画面の相手傾向と照らし合わせ、サブポジション適性の育成も活用してみてください。$/,
    (_m, fm, weak) => p(lang, `Tactical fit checked for ${fm}. Assessment: ${translateEngineProse(weak, lang)}. Pair this with pre-match scouting and position training.`, `Encaje táctico revisado para ${fm}. Análisis: ${translateEngineProse(weak, lang)}.`)
  );
  text = text.replace(
    /^現在のサポーター支持率は (\d+)%、クラブ目標は「([^」]+)」です。向こう4〜5試合で勝ち点率60%以上を維持できれば、ボード信頼・ファン期待値ともに安定圏をキープできる見通しです。$/,
    (_m, fa, tgt) => p(lang, `Fan approval stands at ${fa}% toward "${localizeTacticValue(tgt, lang)}". Maintaining a 60%+ points pace over the next 4–5 matches will keep expectations steady.`, `El apoyo social está al ${fa}% rumbo a "${localizeTacticValue(tgt, lang)}". Mantener un ritmo del 60%+ consolidará la confianza.`)
  );
  text = text.replace(
    /^メディカル部門へリカバリーセッションの優先配分を指示しました。現在疲労蓄積（55%以上）の選手は(\d+)名です。.+$/,
    (_m, c) => p(lang, `Instructed the medical staff to prioritize recovery sessions (${c} player(s) currently ≥55% fatigue). Combine with rotation and training adjustments.`, `Indicamos al equipo médico priorizar recuperación (${c} con fatiga ≥55%). Combínalo con rotaciones.`)
  );
  text = text.replace(
    /^スカウト網の重点調査対象を現在の不足箇所（(.+?)）に合わせて再調整しました。移籍市場タブでの最新レポートにも順次反映されます。$/,
    (_m, weak) => p(lang, `Scouting priorities realigned to address: ${translateEngineProse(weak, lang)}. Updated reports will appear in Transfers.`, `Prioridades de ojeo ajustadas hacia: ${translateEngineProse(weak, lang)}. Verás informes en Mercado.`)
  );
  text = text.replace(
    /^現在(\d+)名の離脱者が発生しております。戦術画面の「選手を変更」または「自動最適化」を使えば、出場可能な最適代替メンバー（(.+?)）を即座に配置できます。$/,
    (_m, c, list) => p(lang, `${c} player(s) currently unavailable. Use Swap or Auto-Select in Tactics to deploy cover (${locInline(list, lang)}).`, `${c} baja(s) actuales. Usa Cambiar o Auto-Selección en Tácticas para alinear recambios (${locInline(list, lang)}).`)
  );
  text = text.replace(
    /^(.+?)監督からの正式なご意見を受領いたしました。現場の視点をクラブ運営と中長期強化計画へ反映し、フロント・現場一体となって目標達成を目指します。$/,
    (_m, mgr) => p(lang, `Received your formal feedback, ${locEnt(mgr)}. Front Office and coaching staff will align on club strategy toward our season goals.`, `Recibimos tu valoración formal, ${locEnt(mgr)}. Directiva y cuerpo técnico avanzaremos unidos hacia los objetivos.`)
  );
  text = text.replace(
    /^カード累積リスクがある選手は (.+?) です。.+$/,
    (_m, list) => p(lang, `Players at yellow-card suspension risk: ${locInline(list, lang).replace(/黄/g, 'YC ')}. Manage tackles and substitutions accordingly.`, `Jugadores apercibidos por tarjetas: ${locInline(list, lang).replace(/黄/g, 'TA ')}. Dosifica entradas y cambios.`)
  );

  // -------------------------------------------------------------------------
  // 10. SOCIAL RUMOR ENGINE COMMENTS, @REPLY PREFIXES & CONTEXT SIGNALS
  // -------------------------------------------------------------------------
  // @author reply prefixes & inline signal tags
  text = text.replace(/^@([^\s]+)\s+の(?:指摘通りで|意見も分かるけど|見解も一理あるけど)[、,]?\s*/, (_m, auth) => `@${auth} — `);
  text = text.replace(/（([^）]+)の観点からも今後の展開に注目）$/g, (_m, pLbl) => ` (${translateEngineProse(pLbl.trim(), lang)})`);
  text = text.replace(/監督が以前「([^」]+)」と言ってた件とも繋がるし、/g, (_m, q) => p(lang, `Links to the boss’s quote ("${translateEngineProse(q, lang)}"), and `, `Conecta con la frase del míster ("${translateEngineProse(q, lang)}") y `));
  text = text.replace(/(\d+)年契約/g, (_m, y) => p(lang, `${y}-year deal`, `contrato de ${y} años`));
  text = text.replace(/複数年契約/g, () => p(lang, 'multi-year deal', 'contrato plurianual'));
  text = text.replace(/週給€(\d+)K/g, (_m, k) => p(lang, `€${k}k/wk`, `€${k}k/sem`));

  // Starter club_intro comments (12 archetypes)
  text = text.replace(
    /^(@\S+ — )?(.+?)新監督を迎えたからといって簡単にはいかない。目標「([^」]+)」を達成できなければ厳しい評価は避けられないぞ。/,
    (_m, rp, mgr, tgt) => `${rp || ''}${p(lang, `Hiring ${mgr} won't make it easy—anything short of "${localizeTacticValue(tgt, lang)}" will draw fierce scrutiny.`, `Traer a ${mgr} no basta; si no logran "${localizeTacticValue(tgt, lang)}", habrá críticas.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?フロントの編成力にはまだ注文をつけたい点が多い。開幕前にスカッドの穴を本当に埋められるのか厳しく見させてもらう。/,
    (_m, rp) => `${rp || ''}${p(lang, `Still plenty of questions for the Front Office—can they genuinely plug the squad gaps before kickoff?`, `Muchas dudas sobre la Directiva: ¿cubrirán los huecos antes del debut?`)}`
  );
  text = text.replace(
    /^(@\S+ — )?今季の初期移籍予算は([^、]+)、([^。]+)。(.+?)監督とフロントがどう資金配分するか注目している。/,
    (_m, rp, bud, wg, mgr) => `${rp || ''}${p(lang, `Starting budget is ${bud} (${translateEngineProse(wg, lang)}). Watching how ${mgr} and the Board allocate funds.`, `Presupuesto inicial ${bud} (${translateEngineProse(wg, lang)}). Atentos a cómo invierten ${mgr} y la Directiva.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?単年での大型投資だけでなく契約満了が近い選手の整理とバランスシートの健全化が重要なスタートになりそう。/,
    (_m, rp) => `${rp || ''}${p(lang, `Beyond single-window spending, sorting expiring contracts and balancing the books will define this start.`, `Más allá de fichar, gestionar contratos por vencer y sanear cuentas será clave.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?(.+?)監督が(.+?)の既存メンバーにどんなシステムとプレス強度を落とし込むのか、プレシーズンから戦術的変化に注目だ。/,
    (_m, rp, mgr, cl) => `${rp || ''}${p(lang, `Keen to see what system and pressing intensity ${mgr} installs with ${cl} starting in pre-season.`, `Interesante ver qué sistema y presión implementa ${mgr} en ${cl} desde pretemporada.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?中盤の構成力と両翼のバランスをどう組み上げるか、開幕戦のスタメン配置から監督の意図を読み解きたい。/,
    (_m, rp) => `${rp || ''}${p(lang, `Watching the opening-day XI closely to read how the boss balances midfield control and wide threats.`, `El once de la jornada 1 revelará cómo equilibra el medio campo y las bandas.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?新監督のスタート時こそ(.+?)のような生え抜き・若手選手にとって最大のアピール機会！ぜひ思い切って抜擢してほしい。/,
    (_m, rp, yth) => `${rp || ''}${p(lang, `A new manager arrival is the biggest audition for academy gems like ${yth}—hope he gives youth a real shot!`, `Un nuevo técnico es la gran oportunidad para canteranos como ${yth}. ¡Que apueste por ellos!`)}`
  );
  text = text.replace(
    /^(@\S+ — )?即戦力だけでなく3年後の中核を見据えてアカデミー出身の選手にも積極的に出場時間を与えてくれる体制に期待！/,
    (_m, rp) => `${rp || ''}${p(lang, `Hoping for minutes for academy graduates alongside ready-made starters to build our 3-year core!`, `¡Esperemos minutos para la cantera pensando en el proyecto a 3 años!`)}`
  );
  text = text.replace(
    /^(@\S+ — )?毎年開幕前だけは「今季のうちは優勝候補なんじゃ？」って謎の万能感に包まれるサポ現象に名前をつけたいｗ/,
    (_m, rp) => `${rp || ''}${p(lang, `That annual pre-season delusion where everyone suddenly thinks we're winning the league needs an official name lol`, `Ese optimismo irracional de pretemporada pensando que ganaremos todo merece nombre propio jajaja`)}`
  );
  text = text.replace(
    /^(@\S+ — )?新監督が就任初日の会見終える前から移籍噂アカウントがアップ始めててサッカー界の風物詩すぎるｗｗ/,
    (_m, rp) => `${rp || ''}${p(lang, `Transfer rumor accounts warming up before the new manager even leaves his day-1 presser is peak football culture lol`, `Las cuentas de rumores calentando antes de que acabe la presentación del técnico es puro fútbol jajaja`)}`
  );
  text = text.replace(
    /^(@\S+ — )?(.+?)の新体制、予算([^抱]+)抱えてどんなチームを作って来るのかライバルクラブ視点でも普通に気になるな。/,
    (_m, rp, cl, bud) => `${rp || ''}${p(lang, `Even as a rival fan, curious what kind of squad ${cl} builds with a ${bud} war chest under new management.`, `Incluso como rival, da curiosidad ver qué arma ${cl} con ${bud} de presupuesto.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?(.+?)監督の手腕が未知数なだけに、序盤戦でどれくらい完成度を上げてくるか警戒して見ておく。/,
    (_m, rp, mgr) => `${rp || ''}${p(lang, `With ${mgr} somewhat an unknown quantity here, rivals will be watching their early-season cohesion closely.`, `Con ${mgr} aún por probarse, los rivales vigilarán su arranque de cerca.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?予算([^を]+)を活かして(.+?)監督のスタイルにハマる即戦力を1〜2枚獲ってくれたら最高に盛り上がるんだが！/,
    (_m, rp, bud, mgr) => `${rp || ''}${p(lang, `Spending part of that ${bud} budget on 1–2 tailor-made signings for ${mgr} would hype everyone up!`, `Usar ese presupuesto de ${bud} en 1 o 2 fichajes clave para ${mgr} sería ilusionante.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?フロントと監督が連携してスカッドのウィークポイントを埋める補強に動くか、この移籍市場から目が離せない。/,
    (_m, rp) => `${rp || ''}${p(lang, `Eyes glued to this window to see if the Board and manager team up to address squad weak spots.`, `Atentos al mercado para ver si Directiva y técnico cubren las carencias.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?開幕前から派手な補強ばかり望むより、まずは(.+?)監督が現有戦力をどこまで引き上げられるかじっくり見たい。/,
    (_m, rp, mgr) => `${rp || ''}${p(lang, `Before demanding flashy signings, let’s first see how far ${mgr} can elevate our existing squad.`, `Antes de exigir fichajes caros, veamos hasta dónde lleva ${mgr} a la plantilla actual.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?焦って高額移籍に飛びつかず、チーム内の競争とコンディション整備から着手するのが堅実なやり方だと思う。/,
    (_m, rp) => `${rp || ''}${p(lang, `Starting with internal competition and fitness rather than panic-buying is the sensible approach.`, `Priorizar competencia interna y físico antes que gastar a lo loco es lo más sensato.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?新監督には最初の数試合だけで判断せず、戦術を浸透させる時間をしっかり与えてサポーターも後押ししていこう。/,
    (_m, rp) => `${rp || ''}${p(lang, `Don't judge the new boss on just a few games—give him time to instill his tactics and back the team!`, `No juzguemos al técnico en dos partidos; démosle tiempo y apoyo para implantar su idea.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?(.+?)監督のサッカーを信じて、クラブ全体で目標「([^」]+)」に向けて結束するシーズンにしたい。/,
    (_m, rp, mgr, tgt) => `${rp || ''}${p(lang, `Believe in ${mgr}’s football and unite behind the whole club toward "${localizeTacticValue(tgt, lang)}".`, `Confiemos en el fútbol de ${mgr} y unámonos por el objetivo "${localizeTacticValue(tgt, lang)}".`)}`
  );
  text = text.replace(
    /^(@\S+ — )?(.+?)の新章スタート。戦力構成と予算([^の]+)のバランスを見る限り、序盤の入り方が年間順位を大きく左右しそう。/,
    (_m, rp, cl, bud) => `${rp || ''}${p(lang, `New chapter begins for ${cl}. Balancing squad depth with a ${bud} budget makes the early run crucial.`, `Nueva etapa en ${cl}. Con ${bud} y esta plantilla, el arranque marcará la temporada.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?(.+?)監督の初陣に向けて、既存の主力と新戦力・若手どう融合させるかが最大の注目ポイントだね。/,
    (_m, rp, mgr) => `${rp || ''}${p(lang, `Key storyline ahead of ${mgr}’s debut: blending established starters with signings and youth.`, `Gran incógnita rumbo al estreno de ${mgr}: cómo mezclará titulares, fichajes y canteranos.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?(.+?)監督ようこそ(.+?)へ！目標「([^」]+)」へ向けてゴール裏から全力でサポートするぞ！！/,
    (_m, rp, mgr, cl, tgt) => `${rp || ''}${p(lang, `Welcome to ${cl}, ${mgr}! Full backing from behind the goal as we chase "${localizeTacticValue(tgt, lang)}"!!`, `¡Bienvenido a ${cl}, ${mgr}! ¡Todo nuestro aliento para lograr "${localizeTacticValue(tgt, lang)}"!`)}`
  );
  text = text.replace(
    /^(@\S+ — )?新しいシーズンの幕開けに胸が躍る！スタジアムで最高の一体感を作って勝利を掴み取ろう！/,
    (_m, rp) => `${rp || ''}${p(lang, `Hyped for the new season! Let’s pack the stadium and grab victories together!`, `¡Qué ilusión por el nuevo curso! ¡Hagamos del estadio un fortín!`)}`
  );

  // SNS extraTags appended when variant >= 5
  text = text.replace(/ ((?:#\d+\/\d+|\d+\.º\/\d+)\s*\(\d+\s*pts\)|現在\S+|\S+(?:pts\)|pt[s)]))という現状も踏まえて見たい。$/g, (_m, r) => ` ${p(lang, `Context matters too (${r}).`, `También cuenta la posición (${r}).`)}`);
  text = text.replace(/ (\S+の予算背景もあるしね。|€[0-9.]+Mの予算背景もあるしね。)/g, (_m, b) => ` ${p(lang, `(${b.replace(/の予算背景もあるしね。/, '')} budget context too.)`, `(Con presupuesto de ${b.replace(/の予算背景もあるしね。/, '')}.)`)}`);
  text = text.replace(/ (.+?)の中でどう転ぶか。$/g, (_m, f) => ` ${p(lang, `Crucial phase amid ${translateEngineProse(f, lang)}.`, `Clave ver cómo evoluciona (${translateEngineProse(f, lang)}).`)}`);
  text = text.replace(/ 目標「([^」]+)」との兼ね合いがポイントだね。$/g, (_m, tgt) => ` ${p(lang, `All ties back to "${localizeTacticValue(tgt, lang)}".`, `Todo apunta a la meta "${localizeTacticValue(tgt, lang)}".`)}`);
  text = text.replace(/ (\d+)歳の([A-Z]+)という条件も含めて議論の余地あり。$/g, (_m, a, pos) => ` ${p(lang, `Age ${a} at ${pos} also sparks debate.`, `Con ${a} años en ${pos}, da para debate.`)}`);

  // Match SNS comments (12 archetypes - covers draw, win, loss variants)
  text = text.replace(
    /^(@\S+ — )?最後まで諦めず走り切った選手たちに感謝！(.+?)戦の(\d+-\d+)、勝ち点1を次に必ず活かそう！/,
    (_m, rp, opp, sc) => `${rp || ''}${p(lang, `Props to the lads for fighting to the end! ${sc} vs ${opp}—let’s build on that point!`, `¡Gracias al equipo por luchar hasta el final! ${sc} ante ${opp}, a aprovechar este punto.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?接戦の(\d+-\d+)ドロー！惜しい場面も多かったけどこの粘り強さが(.+?)の誇りだ。来週こそホームで歓喜を！/,
    (_m, rp, sc, cl) => `${rp || ''}${p(lang, `Tight ${sc} draw! Tough chances missed, but that grit is ${cl} pride. Bring home 3 pts next week!`, `¡Empate trabajado ${sc}! Ese coraje define a ${cl}. ¡A por la victoria la próxima!`)}`
  );
  text = text.replace(
    /^(@\S+ — )?既存選手の頑張りは認めるけど、過密日程を戦い抜くにはもう1〜2枚グレードを上げる補強が欲しいのが本音。/,
    (_m, rp) => `${rp || ''}${p(lang, `Credit to the current lads, though realistically we need 1–2 higher-grade signings to survive fixture congestion.`, `Mérito del grupo actual, pero faltan 1-2 fichajes de nivel para el calendario exigente.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?こういうタフな局面ほど思い切って(.+?)を起用して運動量と勢いを注入する選択肢もあっていいと思う。/,
    (_m, rp, yth) => `${rp || ''}${p(lang, `In tough spots like this, unleashing ${yth} for fresh legs and energy is worth a shot.`, `En partidos duros así, apostar por la energía de ${yth} sería buena opción.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?(.+?)の日程を乗り切るには主力頼みだけでなくアカデミー組のフレッシュな足を上手く混ぜることが必須。/,
    (_m, rp, f) => `${rp || ''}${p(lang, `Blending fresh academy legs is vital to survive ${translateEngineProse(f, lang)}.`, `Mezclar canteranos frescos es clave para superar ${translateEngineProse(f, lang)}.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?(\d+-\d+)…決定機外すたびに寿命が半日ずつ削れていく観戦体験なにこれｗ/,
    (_m, rp, sc) => `${rp || ''}${p(lang, `${sc}... every missed big chance took half a day off my lifespan lol`, `${sc}... cada ocasión fallada me quita años de vida jajaja`)}`
  );
  text = text.replace(
    /^(@\S+ — )?勝ち点1を「よく耐えた」と喜ぶ派と「2点落とした」と嘆く派で毎節タイムラインが真っ二つになる定例会。/,
    (_m, rp) => `${rp || ''}${p(lang, `Timeline split right down the middle as usual: "good point earned" vs "two points dropped".`, `La afición dividida como siempre entre "buen punto" y "dos puntos perdidos".`)}`
  );
  text = text.replace(
    /^(@\S+ — )?(\d+-\d+)で勝った瞬間だけTLの掌返しが音速レベルになるの毎度ながら清々しいｗ/,
    (_m, rp, sc) => `${rp || ''}${p(lang, `Timeline flipping opinions at light speed after a ${sc} win is honestly hilarious lol`, `Ver a todos cambiar de opinión tras ganar ${sc} es buenísimo jajaja`)}`
  );

  // Additional high-frequency SNS templates from buildMatchCommentText & buildTransferRumorCommentText & PostInterviewWave
  text = text.replace(
    /^(@\S+ — )?(.+?)戦で(\d+-\d+)勝利最高だ！！(.+?)(.+?)監督と選手たちに大拍手！！/,
    (_m, rp, opp, sc, mid, mgr) => `${rp || ''}${p(lang, `What a ${sc} win over ${opp}!! Huge applause for ${mgr} and the lads!!`, `¡Qué victoria ${sc} ante ${opp}!! ¡Aplausos para ${mgr} y los jugadores!`)}`
  );
  text = text.replace(
    /^(@\S+ — )?スタジアムの一体感が凄まじかった！(.+?)で(\d+-\d+)の勝ち点3、この勢いのまま次節も突き進もう！/,
    (_m, rp, comp, sc) => `${rp || ''}${p(lang, `Electric atmosphere in the stands! Massive ${sc} win for 3 pts in ${localizeCompetitionName(comp, lang)}!`, `¡Ambiente brutal! Tres puntos clave (${sc}) en ${localizeCompetitionName(comp, lang)}.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?今日は(\d+-\d+)で本当に悔しい…。でも(.+?)を応援する気持ちは1ミリも変わらない。/,
    (_m, rp, sc, cl) => `${rp || ''}${p(lang, `Gutted by the ${sc} result today, but my backing for ${cl} won't budge an inch!`, `Duele perder ${sc}, pero el apoyo a ${cl} sigue intacto.`)}`
  );
  text = text.replace(
    /^(@\S+ — )?こういう敗戦のあとこそゴール裏から一番大きな声援が必要だ！(.+?)監督とチームを信じて最後までついていく！/,
    (_m, rp, mgr) => `${rp || ''}${p(lang, `After a defeat like this, the team needs our loudest support most! Behind ${mgr} and the squad all the way!`, `Tras caer así, toca animar más fuerte que nunca. ¡Con ${mgr} hasta el final!`)}`
  );

  // -------------------------------------------------------------------------
  // 11. WORLD FACTORY NEWS & FRONT OFFICE WEAKNESS / PROMPT FIXES
  // -------------------------------------------------------------------------
  // Welcome news (worldFactory.ts)
  text = text.replace(
    /^2026\/27監督キャリアが正式スタート。2026\/27シーズン公式選手名鑑および登録データを基準に.+$/,
    () =>
      p(
        lang,
        'The 2026/27 managerial career has officially kicked off! Built on official 2026/27 squad rosters across J1/J2 and Europe’s top 5 leagues & 2nd divisions. The summer transfer window and pre-season tours are now underway.',
        '¡Arranca oficialmente la carrera 2026/27! Con plantillas oficiales de J1/J2 y las 5 grandes ligas europeas y sus segundas divisiones. El mercado de verano y la pretemporada ya están en marcha.'
      )
  );
  text = text.replace(
    /^2026年10月15日現在、2026\/27シーズンは第8〜10節まで消化。.+$/,
    () =>
      p(
        lang,
        'As of October 15, 2026, 8–10 matchdays have been played across the 2026/27 season. Several struggling or underperforming clubs are actively seeking new managerial leadership.',
        'A 15 de octubre de 2026, tras 8–10 jornadas disputadas, varios clubes que buscan revertir su rumbo han abierto procesos para nombrar un nuevo entrenador.'
      )
  );
  text = text.replace(
    /^(.+?)は本日、チームの新たな舵取り役として(.+?)監督（(\d+)歳、([^）]+)）の招聘を正式に発表しました。会見でフロント陣は「.+?」とコメント。.+$/,
    (_m, club, mgr, age, nat) =>
      p(
        lang,
        `${locEnt(club)} today officially unveiled ${mgr.trim()} (${age}, ${localizeNationality(nat.trim(), lang)}) as the club's new manager. Front Office leaders voiced full confidence that their tactical vision will guide the club to new heights.`,
        `${locEnt(club)} presentó hoy oficialmente a ${mgr.trim()} (${age} años, ${localizeNationality(nat.trim(), lang)}) como nuevo entrenador. La Directiva confía plenamente en su proyecto para llevar al club a lo más alto.`
      )
  );
  text = text.replace(
    /^(.+?)は本日、新指揮官として(.+?)監督（(\d+)歳、([^）]+)）の就任を電撃発表しました。.*$/,
    (_m, club, mgr, age, nat) =>
      p(
        lang,
        `${locEnt(club)} announced the sudden appointment of ${mgr.trim()} (${age}, ${localizeNationality(nat.trim(), lang)}) as new head coach to lead the mid-season turnaround.`,
        `${locEnt(club)} anunció de forma sorpresiva la llegada de ${mgr.trim()} (${age} años, ${localizeNationality(nat.trim(), lang)}) como nuevo técnico para enderezar la temporada.`
      )
  );

  // Front Office weaknessesSummary tokens (allow inline replacement inside composite sentences)
  text = text.replace(/GK層が薄い/g, () => p(lang, 'thin GK depth', 'poca profundidad en portería'));
  text = text.replace(/CBが(\d+)名と薄く枚数補強推奨/g, (_m, n) => p(lang, `only ${n} CBs (reinforcement advised)`, `solo ${n} centrales (se recomienda reforzar)`));
  text = text.replace(/生粋のST\/CFが(\d+)名のみ/g, (_m, n) => p(lang, `only ${n} natural ST/CF(s)`, `solo ${n} delantero(s) puro(s)`));
  text = text.replace(/守備陣平均OVR\((\d+)\)が他セクションより低め/g, (_m, n) => p(lang, `defense avg OVR (${n}) lags other units`, `media defensiva (${n}) inferior al resto`));
  text = text.replace(/攻撃陣平均OVR\((\d+)\)の底上げ余地あり/g, (_m, n) => p(lang, `room to boost attack avg OVR (${n})`, `margen para subir el ataque (${n})`));
  text = text.replace(/主力に32歳以上が(\d+)名おり世代交代検討/g, (_m, n) => p(lang, `${n} regular starters aged 32+ (squad renewal advised)`, `${n} titulares de 32+ años (considerar relevo)`));
  text = text.replace(/スタメン(\d+)名が高疲労/g, (_m, n) => p(lang, `${n} starters carrying heavy fatigue`, `${n} titulares con alta fatiga`));
  text = text.replace(/残契約1年以下が(\d+)名/g, (_m, n) => p(lang, `${n} player(s) with ≤1 yr on contract`, `${n} con ≤1 año de contrato`));
  text = text.replace(/GK:(\d+)・DF平均(\d+)・MF平均(\d+)・FW平均(\d+)（全体バランス良好）/g, (_m, g, d, m, f) =>
    p(lang, `GK:${g} · DEF avg ${d} · MID avg ${m} · FWD avg ${f} (well-balanced)`, `POR:${g} · DEF ${d} · MED ${m} · DEL ${f} (equilibrio sano)`)
  );

  // Front Office remaining prompts
  text = text.replace(
    /^(.+?)（(\d+)歳 \/ OVR (\d+) \/ 推定(€[0-9.]+M)）の今後の起用見込みを踏まえ、市場価値が残るうちの売却を検討したい。$/,
    (_m, pl, age, ovr, val) =>
      p(
        lang,
        `Given limited upcoming minutes for ${locEnt(pl)} (${age} yrs / OVR ${ovr} / est. ${val}), let’s consider selling while his market value remains strong.`,
        `Dada la poca participación prevista para ${locEnt(pl)} (${age} años / MED ${ovr} / est. ${val}), valoremos su venta mientras mantiene valor de mercado.`
      )
  );
  text = text.replace(
    /^(.+?)（([^/]+) \/ OVR (\d+)）をはじめ契約満了が近い選手(\d+)名の引き留め優先度と適正提示条件について確認したい。$/,
    (_m, pl, pos, ovr, cnt) =>
      p(
        lang,
        `Let’s review renewal priority and fair offer terms for ${cnt} player(s) nearing contract expiry, led by ${locEnt(pl)} (${pos.trim()} / OVR ${ovr}).`,
        `Revisemos prioridad de renovación y condiciones justas para ${cnt} jugador(es) que terminan contrato, empezando por ${locEnt(pl)} (${pos.trim()} / MED ${ovr}).`
      )
  );
  text = text.replace(
    /^(.+?)の満足度（(\d+)）・監督信頼度（(\d+)）に低下傾向が見られるため、フロントと連動した対話・役割見直しを検討したい。$/,
    (_m, pl, sat, tr) =>
      p(
        lang,
        `${locEnt(pl)} shows dipping satisfaction (${sat}) and manager trust (${tr}); let’s coordinate Front Office outreach and role clarification.`,
        `${locEnt(pl)} muestra caída en satisfacción (${sat}) y confianza (${tr}); coordinemos diálogo y ajuste de rol con la Directiva.`
      )
  );

  // -------------------------------------------------------------------------
  // 12. ALL TRANSFER INTERVIEWS (QUESTIONS, CHOICES, POST-INTERVIEW SNS WAVE)
  // -------------------------------------------------------------------------
  // Interview questions (13 scenarios in buildTransferInterviewRequest)
  text = text.replace(
    /^(.+?)などが「(.+?)が(.+?)獲得へ向けてクラブ間交渉に入っている」と報じています。交渉の状況と手応えをお聞かせください。$/,
    (_m, src, cl, pl) => p(lang, `${src} and other outlets report ${locEnt(cl)} have entered club talks to sign ${locEnt(pl)}. Where do negotiations stand?`, `${src} y otros medios informan que ${locEnt(cl)} negocia el fichaje de ${locEnt(pl)}. ¿Cómo avanzan las conversaciones?`)
  );
  text = text.replace(
    /^(.+?)が(.+?)（([^）]+)）へ関心を寄せていると注目が集まっています。現時点で正式オファー前の段階ですが、評価をお聞かせください。$/,
    (_m, cl, pl, ocl) => p(lang, `Reports link ${locEnt(cl)} with interest in ${locEnt(pl)} (${locEnt(ocl)}). No formal bid is confirmed yet—what is your assessment?`, `Se vincula a ${locEnt(cl)} con interés en ${locEnt(pl)} (${locEnt(ocl)}). Sin oferta formal aún, ¿qué opinas del jugador?`)
  );
  text = text.replace(
    /^(.+?)とは選手本人の契約条件でも大枠合意に達したと報じられています。間もなく正式決定という理解でよろしいでしょうか？$/,
    (_m, pl) => p(lang, `Reports say personal terms are broadly agreed with ${locEnt(pl)}. Can fans expect an official announcement soon?`, `Se informa de un preacuerdo en las condiciones personales con ${locEnt(pl)}. ¿Está el anuncio oficial al caer?`)
  );
  text = text.replace(
    /^(.+?)との移籍条件でクラブ間合意に至ったとの報道です。(.+?)本人との詰めのポイントはどこにありますか？$/,
    (_m, ocl, pl) => p(lang, `Reports state a club-to-club fee has been agreed with ${locEnt(ocl)}. What remains to finalize terms with ${locEnt(pl)}?`, `Informan que hay acuerdo entre clubes con ${locEnt(ocl)}. ¿Qué falta por cerrar con ${locEnt(pl)}?`)
  );
  text = text.replace(
    /^(.+?)の強化リストに(.+?)（([^）]+)）が含まれていると見られています。.+?選手への評価をお聞かせください。$/,
    (_m, cl, pl, pos) => p(lang, `${locEnt(cl)} reportedly have ${locEnt(pl)} (${pos}) on their shortlist. How do you rate the player?`, `Se apunta a que ${locEnt(cl)} sigue de cerca a ${locEnt(pl)} (${pos}). ¿Qué valoración haces del futbolista?`)
  );
  text = text.replace(
    /^(.+?)を巡り(.+?)との獲得レースになっていると報じられています。競合が存在する中、(.+?)はどう優位に立つお考えですか？$/,
    (_m, pl, rivals, cl) => p(lang, `${locEnt(cl)} are reportedly competing with ${locEnt(rivals)} for ${locEnt(pl)}. How do you plan to win the race?`, `Se habla de puja con ${locEnt(rivals)} por ${locEnt(pl)}. ¿Cómo espera imponerse ${locEnt(cl)}?`)
  );
  text = text.replace(
    /^(.+?)の移籍金は(€[0-9.]+M|[^と]+)規模と報じられています。これだけの投資について、監督として妥当性とリスクをどうお考えですか？$/,
    (_m, pl, fee) => p(lang, `With ${locEnt(pl)}'s fee reported around ${fee}, how do you weigh the value and risk of such an investment?`, `Con un traspaso para ${locEnt(pl)} cifrado en ${fee}, ¿cómo valoras la inversión y el riesgo?`)
  );
  text = text.replace(
    /^(.+?)所属の(.+?)に対して、(?:他クラブから正式な獲得オファーが届いている|移籍リストや契約状況を巡る去就注目が集まっている)状況ですが、放出の可能性はあるのでしょうか？$/,
    (_m, cl, pl) => p(lang, `With rival clubs circling ${locEnt(cl)}'s ${locEnt(pl)}, is there a realistic chance the player leaves?`, `Con clubes atentos a ${locEnt(pl)} en ${locEnt(cl)}, ¿existe posibilidad real de salida?`)
  );
  text = text.replace(
    /^移籍市場が動く中、(.+?)の補強方針・最優先ポジション・予算バランスについて監督のお考えを聞かせてください。$/,
    (_m, cl) => p(lang, `With the window moving, what are your thoughts on ${locEnt(cl)}'s recruitment strategy, top positions, and budget balance?`, `Con el mercado en marcha, ¿cuál es la prioridad de fichajes y equilibrio económico para ${locEnt(cl)}?`)
  );
  text = text.replace(
    /^(.+?)の獲得は交渉破談・競合決着という形で不成立となりました。この結果と今後のプランについてどう受け止めていますか？$/,
    (_m, pl) => p(lang, `The pursuit of ${locEnt(pl)} collapsed due to talks breaking down or rival competition. How do you view the outcome and Plan B?`, `El fichaje de ${locEnt(pl)} se frustró tras romperse la negociación. ¿Cómo lo asumes y cuál es el plan B?`)
  );
  text = text.replace(
    /^(.+?)が(.+?)へ期限付き移籍することが正式決定しました。今回の送り出しの狙いを教えてください。$/,
    (_m, pl, ocl) => p(lang, `${locEnt(pl)}'s loan move to ${locEnt(ocl)} is official. What is the thinking behind sending them out on loan?`, `Se hizo oficial la cesión de ${locEnt(pl)} a ${locEnt(ocl)}. ¿Qué buscan con esta salida temporal?`)
  );
  text = text.replace(
    /^(.+?)の(.+?)への移籍退団が発表されました。送り出す決断と今後のスカッド運用についてお聞かせください。$/,
    (_m, pl, ocl) => p(lang, `${locEnt(pl)}'s permanent departure to ${locEnt(ocl)} has been announced. Why approve the move and how will the squad adjust?`, `Se anunció la salida definitiva de ${locEnt(pl)} rumbo a ${locEnt(ocl)}. ¿Por qué se decidió y cómo se reorganiza el plantel?`)
  );
  text = text.replace(
    /^(.+?)との契約延長が正式に発表されました。今後のチームにおける位置づけと期待をお聞かせください。$/,
    (_m, pl) => p(lang, `${locEnt(pl)}'s contract extension is official. What role and expectations do you have for them going forward?`, `La renovación de ${locEnt(pl)} ya es oficial. ¿Qué papel y expectativas tienes para él?`)
  );
  text = text.replace(
    /^(.+?)が契約満了をもってチームを離れることが決まりました。この区切りについての監督の受け止めは？$/,
    (_m, pl) => p(lang, `${locEnt(pl)} is departing upon contract expiry. What are your thoughts on this chapter coming to a close?`, `${locEnt(pl)} se marcha al finalizar su contrato. ¿Cómo valoras el cierre de esta etapa?`)
  );
  text = text.replace(
    /^今期の移籍ウィンドウが正式に閉幕しました。ここまでの補強・放出と、確定したスカッドでの今後の戦いへの手応えをお聞かせください。$/,
    () => p(lang, `The transfer window has officially closed. How satisfied are you with your business and the finalized squad ahead?`, `El mercado se cerró oficialmente. ¿Qué balance haces de entradas, salidas y la plantilla definitiva?`)
  );
  text = text.replace(
    /^(.+?)の(.+?)(期限付き)?加入が正式に決定しました！獲得の決め手となった点と、チームでの起用イメージを教えてください。$/,
    (_m, pl, cl, loan) => p(lang, `${locEnt(pl)}'s ${loan ? 'loan ' : ''}arrival at ${locEnt(cl)} is official! What sealed the deal and how do you plan to deploy them?`, `¡La llegada${loan ? ' como cedido' : ''} de ${locEnt(pl)} a ${locEnt(cl)} es oficial! ¿Qué fue clave y cómo encaja en tu sistema?`)
  );

  // Interview choice full text statements (ch.text)
  text = text.replace(/^(.+?)は我々が注視している素晴らしいタレントの一人であることは確かだ。適切なタイミングで前向きに話し合いたい。$/, (_m, pl) =>
    p(lang, `${locEnt(pl)} is certainly a top talent we monitor closely. We will speak constructively at the appropriate time.`, `${locEnt(pl)} es sin duda un talento al que seguimos de cerca. Hablaremos en el momento oportuno.`)
  );
  text = text.replace(/^過熱している見出しには距離を置きたい。我々は目の前の選手たちの指導に100%集中している。$/, () =>
    p(lang, `I stay out of sensational headlines—my full focus is 100% on coaching the players currently here.`, `Prefiero alejarme de titulares exagerados; estoy centrado al 100% en entrenar al grupo actual.`)
  );
  text = text.replace(/^移籍市場では常に複数の候補をリストで比較検討している。特定の選手について詳しく語る段階ではない。$/, () =>
    p(lang, `We always evaluate multiple shortlist targets in the market. It's not the stage to discuss one player in detail.`, `Siempre analizamos varias opciones en el mercado; no es momento de detallar nombres concretos.`)
  );
  text = text.replace(/^他クラブの選手や協議中の案件について公にコメントすることはクラブ間の礼儀に反する。ノーコメントとさせていただく。$/, () =>
    p(lang, `Commenting publicly on other clubs' players or active talks goes against professional respect. No comment.`, `Comentar sobre jugadores de otros clubes o charlas en curso sería irrespetuoso. Sin comentarios.`)
  );
  text = text.replace(/^関係各所が前向きに動いてくれており良い感触を得ている。(.+?)が加わればチームに大きな推進力が生まれるはずだ。$/, (_m, pl) =>
    p(lang, `Everyone involved is working positively and things feel promising. Adding ${locEnt(pl)} would bring huge momentum.`, `Todas las partes avanzan bien y hay buenas sensaciones. Sumar a ${locEnt(pl)} nos dará un gran impulso.`)
  );
  text = text.replace(/^サッカーの移籍は契約書にサインしクラブが発表するまで何も終わっていない。最後の細部まで丁寧に詰めたい。$/, () =>
    p(lang, `Nothing in football is done until the ink dries and the club announces it. We'll carefully finalize every detail.`, `En fútbol nada está hecho hasta firmar y anunciarlo oficialmente. Cuidaremos cada detalle final.`)
  );
  text = text.replace(/^ここまでの建設的な協議に感謝している。互いにリスペクトを持って最良の形へ導きたい。$/, () =>
    p(lang, `We appreciate the constructive dialogue so far and hope to wrap up the best outcome with mutual respect.`, `Agradezco el diálogo constructivo hasta ahora y buscaremos el mejor desenlace con respeto mutuo.`)
  );
  text = text.replace(/^手続きの進捗についてこの場で詳細を語ることは控える。決まった段階ですぐにクラブから報告する。$/, () =>
    p(lang, `I won't go into procedural details here—the club will inform supporters as soon as anything is finalized.`, `No detallaré trámites aquí; el club informará oficialmente en cuanto haya resolución.`)
  );
  text = text.replace(/^(.+?)のクオリティとインテンシティは非常に魅力的だ。ああいう特徴を持つ([^は]+)はどの監督も好むはずだ。$/, (_m, pl, pos) =>
    p(lang, `${locEnt(pl)}'s quality and intensity are very appealing—any manager appreciates a ${pos} with that profile.`, `La calidad e intensidad de ${locEnt(pl)} son muy atractivas; todo técnico valora un ${pos} así.`)
  );
  text = text.replace(/^スカウト部門が優秀な選手をリストアップするのは日常業務だ。戦術適性と財政バランスを慎重に精査している。$/, () =>
    p(lang, `Scouting top players is routine business. We carefully assess tactical fit alongside financial sustainability.`, `Ojear buenos futbolistas es trabajo diario; analizamos encaje táctico y equilibrio económico con rigor.`)
  );
  text = text.replace(/^(.+?)は現在(.+?)の大切な選手だ。相手クラブへのリスペクトから、これ以上語ることは控える。$/, (_m, pl, ocl) =>
    p(lang, `${locEnt(pl)} is an important player for ${locEnt(ocl)}, and out of respect for them I won't say more.`, `${locEnt(pl)} pertenece a ${locEnt(ocl)} y por respeto a su club no añadiré más.`)
  );
  text = text.replace(/^外部のリスト予想と我々の実際の優先順位は必ずしも一致しない。今のスカッドへの信頼が一番大事だ。$/, () =>
    p(lang, `External shortlist rumors rarely match our true priorities. Trusting our current squad comes first.`, `Las listas externas no siempre coinciden con nuestras prioridades; la confianza en el grupo es lo primero.`)
  );
  text = text.replace(/^他のクラブが興味を持つのは(.+?)が一流である証だ。だが我々のプロジェクトと環境こそが選手にとってベストだと確信している。$/, (_m, pl) =>
    p(lang, `Other clubs circling proves ${locEnt(pl)}'s class—yet I'm convinced our project is the best environment for them.`, `El interés rival demuestra la talla de ${locEnt(pl)}, pero confío en que nuestro proyecto es su mejor destino.`)
  );
  text = text.replace(/^競争になるのは自然だが、クラブの財政規律を壊してまで無謀なオークションに参加するつもりはない。適正価値を重視する。$/, () =>
    p(lang, `Competition is natural, but we won't break financial discipline for a reckless bidding war. Fair value matters.`, `Es normal competir, pero no romperemos nuestra disciplina financiera en pujas desmedidas.`)
  );
  text = text.replace(/^(.+?)には明確なスタイルと成長の場がある。我々が誰をどう活かすかというビジョンで選んでもらいたい。$/, (_m, cl) =>
    p(lang, `${locEnt(cl)} offers a clear identity and platform to grow—players should choose us for that footballing vision.`, `${locEnt(cl)} ofrece estilo claro y crecimiento; queremos que elijan nuestro proyecto futbolístico.`)
  );
  text = text.replace(/^他クラブがどう動くかは我々の関知するところではない。我々は自分たちのペースで粛々と最善を尽くすだけだ。$/, () =>
    p(lang, `What rivals do isn't our concern. We keep our own pace and focus quietly on doing our best work.`, `Lo que hagan los rivales no nos distrae; seguimos nuestro ritmo trabajando al máximo.`)
  );
  text = text.replace(/^現代の移籍市場で真のゲームチェンジャーを確保するには相応の金額が必要だ。(.+?)はその投資をピッチで何倍にもして返せる選手だ。$/, (_m, pl) =>
    p(lang, `Top difference-makers command serious fees in today's market, and ${locEnt(pl)} can repay that investment many times over on the pitch.`, `Fichar jugadores diferenciales exige inversión en este mercado, y ${locEnt(pl)} la devolverá con creces en el campo.`)
  );
  text = text.replace(/^金額の大きさだけで選手の価値は決まらない。我々の評価額に見合わなければ別の選択肢を検討する柔軟性も持っている。$/, () =>
    p(lang, `A price tag alone doesn't define value—if terms exceed our valuation, we are flexible enough to pivot.`, `El precio no define por sí solo el valor; si no encaja, tenemos flexibilidad para girar a otras opciones.`)
  );
  text = text.replace(/^報道に出ている数字は少し一人歩きしている印象だ。交渉の数字について外から語られる額をそのまま鵜呑みにしないでほしい。$/, () =>
    p(lang, `Reported figures tend to take on a life of their own—don't take external numbers at face value.`, `Las cifras publicadas suelen exagerarse; no conviene dar por ciertos todos los números externos.`)
  );
  text = text.replace(/^私の仕事はピッチ上の適性と必要性をフロントに伝えること。具体的な金額面の調整は強化部を信頼している。$/, () =>
    p(lang, `My job is advising on pitch fit and needs; I fully trust our Sporting Dept. to handle fee negotiations.`, `Mi labor es definir encaje y necesidades deportivas; confío plenamente en la directiva para las cifras.`)
  );
  text = text.replace(/^(.+?)は我々のプロジェクトの大切な存在だ。これからも(.+?)のシャツを着て戦ってもらうつもりでいる。$/, (_m, pl, cl) =>
    p(lang, `${locEnt(pl)} is vital to our project and we intend for them to keep fighting in a ${locEnt(cl)} shirt.`, `${locEnt(pl)} es clave en nuestro proyecto y contamos con él para seguir defendiendo la camiseta de ${locEnt(cl)}.`)
  );
  text = text.replace(/^サッカー界に絶対はない。まずはチームに残ることを望んでいるが、クラブと選手双方にとって納得の条件が並べばフロントが判断することになる。$/, () =>
    p(lang, `Nothing is absolute in football. We want them to stay, though if terms suit both club and player the Board will assess.`, `En el fútbol nada es definitivo. Queremos que siga, aunque si llega una oferta justa para todos se valorará.`)
  );
  text = text.replace(/^(.+?)に注目が集まるのはそれだけ価値を示している証拠だ。本人も日々の練習に100%集中している。$/, (_m, pl) =>
    p(lang, `Interest in ${locEnt(pl)} only reflects how well they've performed—and they remain 100% focused in training every day.`, `El foco sobre ${locEnt(pl)} refleja su gran nivel, y sigue centrado al 100% en cada entrenamiento.`)
  );
  text = text.replace(/^選手個人の契約や移籍案件についてメディア上で一つひとつ答えることは避けたい。クラブ内で適切に対話している。$/, () =>
    p(lang, `I avoid addressing individual contract or transfer matters publicly—we hold proper discussions internally.`, `Prefiero no tratar casos contractuales en prensa; mantenemos un diálogo fluido a nivel interno.`)
  );
  text = text.replace(/^より高い目標を狙うなら、チームにすぐ違いを生み出せる即戦力の獲得が不可欠だ。フロントとは積極的に良い選手を探している。$/, () =>
    p(lang, `Chasing higher targets demands ready-made starters who make an instant impact. We're actively scouting with the Board.`, `Para aspirar a más necesitamos titulares de impacto inmediato; trabajamos con la Directiva en ello.`)
  );
  text = text.replace(/^外から大金を投じるだけでなく、若手選手や既存の控えメンバーに成長機会を与えることがクラブの持続的な強さにつながる。$/, () =>
    p(lang, `Beyond big spending, giving youth and squad players room to grow builds lasting club strength.`, `Más allá de gastar fuerte, dar oportunidades a jóvenes y rotación construye una fortaleza sostenible.`)
  );
  text = text.replace(/^むやみに人数を増やすことはしない。戦術的なバランスを見て、必要な箇所にだけ的確にフィットする選手を迎え入れたい。$/, () =>
    p(lang, `We won't bloat the squad—we want targeted additions that fit exact tactical needs.`, `No ficharemos por acumular; buscaremos refuerzos precisos donde lo exija el equilibrio táctico.`)
  );
  text = text.replace(/^我々の具体的な狙いを公にすれば価格が跳ね上がるだけだ。水面下で着実にベストな編成を目指している。$/, () =>
    p(lang, `Publicizing targets only inflates prices. We are quietly building the best possible squad behind the scenes.`, `Hacer públicos los objetivos solo encarece el mercado; trabajamos en silencio por la mejor plantilla.`)
  );
  text = text.replace(/^もちろん欲しかった選手だが、クラブには越えてはならない予算と条件のラインがある。すでに次のターゲットへ切り替えて動いている。$/, () =>
    p(lang, `We wanted the player, of course, but we maintain clear budget limits and have already shifted to Plan B.`, `Queríamos ficharlo, pero respetamos los límites financieros del club y ya trabajamos en el Plan B.`)
  );
  text = text.replace(/^移籍は双方のタイミングと条件が揃って初めて成立するものだ。(.+?)の新しい挑戦に敬意を表し、我々は前を向く。$/, (_m, pl) =>
    p(lang, `Deals only happen when timing and terms align for all sides. Respecting ${locEnt(pl)}'s decision, we move forward.`, `Un traspaso exige sintonía total. Respetamos el nuevo reto de ${locEnt(pl)} y miramos hacia adelante.`)
  );
  text = text.replace(/^一人の獲得が流れたくらいで我々の野心は揺るがない。今いる選手たちの奮起と、さらなる良い補強でピッチ上で証明する。$/, () =>
    p(lang, `One missed deal won't shake our ambition—we'll back our squad and prove our quality on the pitch.`, `Que caiga una operación no frena nuestra ambición; responderemos con este grupo en el campo.`)
  );
  text = text.replace(/^交渉の過程が外へ漏れ続けたことも難しくした要因の一つだ。今後はより静かに、確実に仕事を進めたい。$/, () =>
    p(lang, `Constant external leaks complicated the process. Going forward, we aim to operate more quietly and cleanly.`, `Las constantes filtraciones dificultaron las charlas; trabajaremos con mayor discreción en adelante.`)
  );
  text = text.replace(/^(.+?)は常にプロとして模範的だった。(実戦経験を積んでさらに逞しくなってほしい。|新天地での成功を心から願っている。)$/, (_m, pl, tail) =>
    p(lang, `${locEnt(pl)} was always a model professional. ${tail.includes('実戦') ? 'Hope they gain regular minutes and return stronger.' : 'We sincerely wish them success at their new club.'}`, `${locEnt(pl)} fue siempre un profesional ejemplar. ${tail.includes('実戦') ? 'Esperamos que sume minutos y vuelva más fuerte.' : 'Le deseamos el mayor éxito en su nueva etapa.'}`)
  );
  text = text.replace(/^選手の出場機会とクラブの編成・財政バランスを総合的に考えた前向きな決断だ。既存戦力と今後の補強で十分補える。$/, () =>
    p(lang, `A constructive decision balancing the player's minutes with squad and financial structure—we have strong cover.`, `Decisión positiva equilibrando minutos del jugador, plantilla y economía; estamos bien cubiertos.`)
  );
  text = text.replace(/^一人が旅立つことは、別の誰かにとって主役を掴む最大のチャンスになる。若手や控え組の爆発に大いに期待している。$/, () =>
    p(lang, `One departure creates a massive opening for someone else to step up—big chance for our youth and depth players.`, `Una salida abre una gran oportunidad para otro compañero; confío en el paso al frente de jóvenes y suplentes.`)
  );
  text = text.replace(/^関係各所が誠実に向き合い双方にとって良い着地点が見つかった。(.+?)でも素晴らしいプレーを見せてくれるだろう。$/, (_m, ocl) =>
    p(lang, `All parties negotiated in good faith to reach a fair outcome—they'll shine at ${locEnt(ocl)}.`, `Todas las partes negociaron con honestidad hacia un buen acuerdo; brillará en ${locEnt(ocl)}.`)
  );
  text = text.replace(/^(.+?)がクラブの未来を選んでくれたことを誇りに思う。ピッチ内外でリーダーシップを発揮し続けてほしい。$/, (_m, pl) =>
    p(lang, `Proud that ${locEnt(pl)} chose our club's future—expecting continued leadership on and off the pitch.`, `Orgullosos de que ${locEnt(pl)} elija nuestro proyecto; esperamos su liderazgo dentro y fuera del campo.`)
  );
  text = text.replace(/^契約を延長できたのは喜ばしいが、ここからが新たな競争の始まりだ。変わらぬ向上心でチームを引っ張ってほしい。$/, () =>
    p(lang, `Delighted by the renewal, though competition starts fresh now—we need the same hunger pushing the team forward.`, `Feliz por la renovación, pero empieza otro reto; exigimos la misma ambición para liderar al equipo.`)
  );
  text = text.replace(/^重要な資産である(.+?)を長期で確保してくれた強化部の粘り強い仕事に感謝している。$/, (_m, pl) =>
    p(lang, `Grateful to the Sporting Dept. for their persistence in locking down key asset ${locEnt(pl)} long-term.`, `Agradezco el gran trabajo de la Directiva asegurando a largo plazo a un pilar como ${locEnt(pl)}.`)
  );
  text = text.replace(/^(.+?)が(.+?)に残してくれた貢献に心から感謝している。プロフェッショナルとしての次の挑戦を応援したい。$/, (_m, pl, cl) =>
    p(lang, `Deeply grateful for everything ${locEnt(pl)} gave to ${locEnt(cl)}. Wishing this true pro the best in their next chapter.`, `Agradezco de corazón todo lo que ${locEnt(pl)} dio a ${locEnt(cl)}; le deseamos suerte en su próximo reto.`)
  );
  text = text.replace(/^どのクラブにもサイクルがある。空いたポジションでは若手や新戦力が新たな競争を巻き起こしてくれると信じている。$/, () =>
    p(lang, `Every club goes through cycles—I'm confident youth and fresh signings will spark healthy new competition here.`, `Todo club tiene ciclos; jóvenes y nuevos refuerzos generarán competencia sana en esa posición.`)
  );
  text = text.replace(/^ウィンドウは終わった。今ここにいる全員を100%信頼しているし、目標を達成する力は十分にあると確信している。$/, () =>
    p(lang, `The window is shut. I trust everyone in this dressing room 100% and know we have enough to hit our goals.`, `El mercado terminó. Confío al 100% en este grupo y estoy convencido de que lograremos nuestros objetivos.`)
  );
  text = text.replace(/^満足している部分も次の機会へ持ち越した点もあるが、今の陣容で最大限の戦術的工夫を凝らしていくのが我々の仕事だ。$/, () =>
    p(lang, `Some business got done and some waits for next time—our job now is maximizing this squad tactically.`, `Logramos cosas positivas y otras quedan pendientes; ahora toca exprimir tácticamente esta plantilla.`)
  );
  text = text.replace(/^難しい市場の中でベストを尽くしてくれたフロントと、雑音の中で戦い抜いた選手たちに感謝したい。さあサッカーに集中しよう。$/, () =>
    p(lang, `Credit to the Front Office for working hard in a tough window and to the lads for staying focused. Time to play football.`, `Gracias a la Directiva por su esfuerzo en un mercado difícil y al grupo por mantener el foco. Toca fútbol.`)
  );
  text = text.replace(/^決定打は彼の技術だけでなくメンタリティと勝利への飢えだ。我々のシステムの中核として即座に違いを作ってくれると信じている。$/, () =>
    p(lang, `What sold us wasn't only skill, but mentality and hunger to win—ready to become an immediate core pillar in our system.`, `Nos convenció su técnica, mentalidad y hambre de ganar; marcará diferencias de inmediato en nuestro sistema.`)
  );
  text = text.replace(/^素晴らしい才能を迎えたが、新しい環境や戦術に慣れるための時間も尊重したい。段階的に最高のパフォーマンスを引き出す。$/, () =>
    p(lang, `We've signed top talent, and we'll give them time to adapt to new surroundings and tactics to unlock their best.`, `Sumamos gran talento y respetaremos su periodo de adaptación para sacar su máximo rendimiento.`)
  );
  text = text.replace(/^(.+?)の加入は我々が本気で高みを目指す明確なメッセージだ。チーム内の競争を激化させ、全員でレベルアップする。$/, (_m, pl) =>
    p(lang, `Signing ${locEnt(pl)} sends a clear statement of ambition—it raises competition and elevates everyone's level.`, `El fichaje de ${locEnt(pl)} manda un mensaje claro de ambición y eleva la competencia interna.`)
  );
  text = text.replace(/^難しい交渉を粘り強く成立させてくれた強化部、そして誠実に対応してくれた(.+?)に感謝したい。$/, (_m, ocl) =>
    p(lang, `Thank you to our Sporting Dept. for closing tough talks and to ${locEnt(ocl)} for their professionalism.`, `Gracias a nuestra dirección deportiva por cerrar una charla dura y a ${locEnt(ocl)} por su seriedad.`)
  );

  // Interview headlines (resolveTransferInterview) & Post-Interview SNS Wave (21 lines)
  text = text.replace(
    /^(.+?)監督、(.+?)の件に言及「([^」]+)」$/,
    (_m, mgr, subj, lbl) => p(lang, `${mgr.trim()} Addresses ${locEnt(subj)}: "${translateEngineProse(lbl, lang)}"`, `${mgr.trim()} sobre ${locEnt(subj)}: "${translateEngineProse(lbl, lang)}"`)
  );
  text = text.replace(
    /^(.+?)監督が会見で「([^」]+)」と踏み込んだ！今の([^か]+)から本気で上を狙う姿勢が伝わってきて熱い！！/,
    (_m, mgr, lbl, rank) => p(lang, `${mgr} went bold in the presser ("${translateEngineProse(lbl, lang)}")! You feel the hunger pushing up from ${rank}!!`, `¡${mgr} fue valiente en rueda de prensa ("${translateEngineProse(lbl, lang)}")! Gran ambición desde ${rank}.`)
  );
  text = text.replace(
    /^監督の口からここまで前向きな評価が出たのは大きい。(.+?)の心にも間違いなく響くはずだ。/,
    (_m, pl) => p(lang, `Hearing such glowing words straight from the manager is huge—sure to resonate with ${locEnt(pl)}.`, `Escuchar elogios tan directos del técnico pesa mucho y seguro convence a ${locEnt(pl)}.`)
  );
  text = text.replace(
    /^ただ、ここまで明言すると他クラブが警戒して移籍金を吊り上げてこないかだけは少し慎重に見ておきたい（期待も半分以上あるけど）。/,
    () => p(lang, `Only slight worry is rivals sensing urgency and driving up the price—still super excited though.`, `La única pega es que los rivales encarezcan la operación al verlo tan público, aunque ilusiona.`)
  );
  text = text.replace(
    /^(.+?)監督の言葉に迷いがないな！サポーターが聞きたかった強気なビジョンを語ってくれた。/,
    (_m, mgr) => p(lang, `Zero hesitation from ${mgr}! Gave supporters the exact fearless vision we wanted to hear.`, `¡Cero dudas en las palabras de ${mgr}! Dijo la ambición exacta que queríamos oír.`)
  );
  text = text.replace(
    /^(.+?)のファンとしてはテンション爆上がり。(.+?)の流れも合わせていい風が吹いてきた！/,
    (_m, cl, lm) => p(lang, `As a ${locEnt(cl)} fan I'm buzzing right now—paired with ${lm}, real momentum is building!`, `Como hincha de ${locEnt(cl)} estoy ilusionado; sumado a ${lm}, soplan vientos positivos.`)
  );
  text = text.replace(
    /^他サポ目線で見ても、(.+?)監督がここまで堂々と語るってことは裏で相当手応えを掴んでるんだろうな…。/,
    (_m, mgr) => p(lang, `Even for rivals, ${mgr} speaking that boldly suggests strong progress behind closed doors.`, `Incluso para rivales, tanta seguridad de ${mgr} indica que lo tienen muy avanzado.`)
  );
  text = text.replace(
    /^言ったからにはフロントと一体でベストな結果に繋げてくれよ監督！続報が楽しみすぎる！/,
    () => p(lang, `Now back those words up with the Board and bring it home, gaffer! Can't wait for the next update!`, `Ahora toca rematarlo junto a la Directiva, míster. ¡Expectantes por más noticias!`)
  );
  text = text.replace(
    /^いや(.+?)監督は否定したけど、実際の動きが出てる話と噛み合わないあたり交渉上の煙幕（スモーク）戦術かなｗ/,
    (_m, mgr) => p(lang, `${mgr} denied it, yet actual talks contradict that—classic negotiation smokescreen lol`, `${mgr} lo negó, pero los hechos dicen lo contrario: pura cortina de humo táctica jajaja`)
  );
  text = text.replace(
    /^公式発表前に監督が「動く」なんて言えるわけがないし、むしろプロとして当然のブラフ返しだと思う。/,
    () => p(lang, `No manager can confirm a move before an official reveal—classic professional poker face.`, `Ningún técnico puede admitir un fichaje antes del anuncio oficial; puro juego profesional.`)
  );
  text = text.replace(
    /^メディア批判まで飛び出したけど、サッカー界の「興味ない」が翌週に覆るケースは数え切れないからな…。/,
    () => p(lang, `Even with the media pushback, "no interest" turning into a signing a week later happens constantly in football.`, `En el fútbol hemos visto mil veces pasar del "no interesa" al fichaje oficial la semana siguiente.`)
  );
  text = text.replace(
    /^既存メンバーの気持ちを守る意味では正しい回答。仮に交渉が進行中なら静かに進めてほしい。/,
    () => p(lang, `Smart answer to protect current squad morale—if talks are live, keep them quiet.`, `Buena respuesta para proteger al vestuario; si negocian, mejor en silencio.`)
  );
  text = text.replace(
    /^本当にターゲットを変えているのか、それとも駆け引きなのか、ここ数日の続報でハッキリしそう。/,
    () => p(lang, `Whether we've truly pivoted targets or it's pure poker, the next few days will tell.`, `Si cambiaron de objetivo o es puro farol, lo sabremos en los próximos días.`)
  );
  text = text.replace(
    /^監督の発言を額面通り取るか裏を読むかでタイムラインが真っ二つに分かれるのいつもの景色だなｗ/,
    () => p(lang, `Timeline split down the middle over taking the presser at face value vs reading between lines lol`, `La afición dividida entre creer al pie de la letra o leer entre líneas jajaja`)
  );
  text = text.replace(
    /^ロッカールームの選手たちにとって監督が「今の仲間を信頼している」と示したメッセージはプラスに働くはず！/,
    () => p(lang, `Showing the dressing room he trusts the current group will definitely lift squad morale!`, `Mostrar al vestuario confianza total en el grupo actual sumará mucho.`)
  );
  text = text.replace(
    /^(.+?)監督が即座に噂を一蹴！やっぱり(.+?)の勇み足だったか…。/,
    (_m, mgr, src) => p(lang, `${mgr} instantly shut down the rumor—guess ${src} jumped the gun after all.`, `${mgr} zanjó el rumor al instante; parece que ${src} se precipitó.`)
  );
  text = text.replace(
    /^正式オファーもないのにSNSだけ過熱していた件、監督の一言で一気に冷静になりそう。/,
    () => p(lang, `Social media overheated without an actual bid—one quote from the boss just cooled it right down.`, `Las redes ardían sin oferta real; una frase del míster bastó para enfriarlo.`)
  );
  text = text.replace(
    /^根拠の薄いゴシップに乗らずきっぱり線引きした監督の対応に安心した！/,
    () => p(lang, `Reassuring to see the manager draw a clean line instead of chasing weak gossip!`, `Tranquiliza ver al técnico cortar rumores infundados de raíz.`)
  );
  text = text.replace(
    /^とはいえ市場は何が起きるか分からないから、次の移籍窓の動きも含めてあと少し見守るか。/,
    () => p(lang, `Still, anything happens in football markets, so let's keep half an eye on next window too.`, `Aun así, el mercado da muchas vueltas; seguiremos atentos por si acaso.`)
  );
  text = text.replace(
    /^今の選手たちのモチベーションを守る意味でも、不要な噂を早いうちに鎮火させたのは正解だね。/,
    () => p(lang, `Killing off needless noise early is the right call to protect current players' focus.`, `Cortar rumores innecesarios a tiempo protege la motivación del vestuario.`)
  );
  text = text.replace(
    /^取材した記者さん、監督にバッサリ切られて次の質問出しづらそうで草。/,
    () => p(lang, `Reporter looked awkward trying to ask a follow-up after getting shut down so cleanly lol`, `Al periodista se le vio incómodo tras ese corte seco del míster jajaja`)
  );
  text = text.replace(
    /^これで別の優先ターゲットがいるなら、そちらの本命報道がそのうち出てくるかもしれない。/,
    () => p(lang, `If there's another top priority target on the list, expect real reports on them soon.`, `Si hay otro objetivo prioritario real, pronto saldrán noticias sobre él.`)
  );
  text = text.replace(
    /^(.+?)監督の回答（「([^」]+)」）、さすがの外交的コメント。余計なプレッシャーを増やさないプロの仕事だ。/,
    (_m, mgr, lbl) => p(lang, `Diplomatic answer from ${mgr} ("${translateEngineProse(lbl, lang)}")—pro media handling that avoids extra pressure.`, `Respuesta diplomática de ${mgr} ("${translateEngineProse(lbl, lang)}"); gestión profesional sin añadir presión.`)
  );
  text = text.replace(
    /^慎重姿勢を貫いたってことは、まだ詰めの段階か、交渉カードを外に見せたくないんだろうな。/,
    () => p(lang, `Staying cautious likely means final details remain—or he simply won't tip his hand publicly.`, `Mantener cautela indica que aún quedan flecos o no quiere enseñar sus cartas.`)
  );
  text = text.replace(
    /^相手クラブと所属選手へのリスペクトを忘れない言葉選びが好印象。ファンとしてはもう一声踏み込んでほしかった気持ちもあるけど！/,
    () => p(lang, `Respectful wording toward the selling club and player—though fans secretly wished for one bolder hint!`, `Palabras respetuosas hacia club y jugador, aunque la afición quería un guiño más directo.`)
  );
  text = text.replace(
    /^無謀な投資に走らない線引きを示したのは財務規律（([^枠]+)枠）の観点からも安心感がある。/,
    (_m, bud) => p(lang, `Drawing a line against reckless spending is reassuring for financial discipline (${bud}).`, `Frenar gastos locos tranquiliza por disciplina financiera (${bud}).`)
  );
  text = text.replace(
    /^モヤっとする返答に見えるけど、移籍交渉は表に出ないほど成功率が上がるのは事実だし仕方ないね。/,
    () => p(lang, `Feels a bit cagey, yet quieter transfer talks historically close much more smoothly.`, `Suena algo vago, pero cuanto más discretas son las charlas, mejor suelen cerrarse.`)
  );
  text = text.replace(
    /^完全否定はしなかったあたりに少し含みを感じるんだが…深読みしすぎかな？/,
    () => p(lang, `Not ruling it out completely feels slightly telling—or am I reading too much into it?`, `No lo descartó del todo y deja algo entrever... ¿o es sobrepensar?`)
  );
  text = text.replace(
    /^メディア側もこれ以上突っ込めない完璧なかわし方。あとは強化部との連携で最良の結論を出してほしい！/,
    () => p(lang, `Media couldn't pry an inch deeper after that dodge—now team up with the Board for the right finish!`, `Esquivó a la prensa sin fisuras; ahora toca rematarlo bien junto a la Directiva.`)
  );

  // Redesigned Financial Support & Stadium Renovation parameterized rules
  text = text.replace(
    /^地元後援会から資金支援の申し出 \(€([\d.]+M)\)$/,
    (_m, amt) => p(lang, `Local Supporters Trust Funding Offer (€${amt})`, `Oferta de Apoyo de Patrocinadores Locales (€${amt})`)
  );
  text = text.replace(
    /^ローカルパートナー連合から追加資金支援の申し出 \(€([\d.]+M)\)$/,
    (_m, amt) => p(lang, `Local Partner Consortium Funding Offer (€${amt})`, `Oferta de Consorcio de Socios Locales (€${amt})`)
  );
  text = text.replace(
    /^補強資金が予算基準の2割を下回ったため、(.+?)がクラブ規模に見合った支援を申し出ました。$/,
    (_m, sponsor) => p(lang, `With transfer funds below 20% of baseline budget, ${sponsor.includes('パートナー') ? 'club partners' : 'the local supporters trust'} offered scale-appropriate support.`, `Con el presupuesto por debajo del 20% de referencia, ${sponsor.includes('パートナー') ? 'socios locales' : 'la peña local'} ofrecieron apoyo acorde al club.`)
  );
  text = text.replace(
    /^人件費負担が賃金上限に近づき補強余力が圧迫されている現状を受け、(.+?)からクラブ規模に応じた追加資金支援の申し出が届きました。$/,
    (_m, sponsor) => p(lang, `With wage spend pressing against the ceiling, ${sponsor.includes('パートナー') ? 'the local partner consortium' : 'the local supporters trust'} offered scale-appropriate financial relief.`, `Con la masa salarial al límite, ${sponsor.includes('パートナー') ? 'el consorcio de socios' : 'el grupo de apoyo local'} ofreció liquidez acorde al club.`)
  );
  text = text.replace(
    /^補強予算を即時 \+€([\d.]+M) 拡充できますが、出資者の期待に伴い来季の観客動員・成績目標が引き上げられます。$/,
    (_m, amt) => p(lang, `Immediately adds +€${amt} to transfer budget, though backers expect higher next-season attendance and targets.`, `Suma de inmediato +€${amt} al presupuesto, pero eleva las metas de asistencia y resultado el próximo año.`)
  );
  text = text.replace(
    /^予算 \+€([\d.]+M)$/,
    (_m, amt) => p(lang, `Budget +€${amt}`, `Presupuesto +€${amt}`)
  );
  text = text.replace(
    /^【資金支援受諾】(.+?)、後援会からの€([\d.]+M)支援を受け補強資金を確保$/,
    (_m, cl, amt) => p(lang, `[Funding Accepted] ${locEnt(cl)} Accepts €${amt} Supporter Backing for Squad Moves`, `[Respaldo Aceptado] ${locEnt(cl)} acepta €${amt} de apoyo para reforzar la plantilla`)
  );
  text = text.replace(
    /^【育成宣言】(.+?)指揮官、資金支援を辞退し若手主体の堅実路線を表明$/,
    (_m, cl) => p(lang, `[Youth Pledge] ${locEnt(cl)} Manager Declines Outside Aid, Backing Academy Pathway`, `[Apuesta Cantera] Técnico de ${locEnt(cl)} rechaza fondos externos y respalda a los jóvenes`)
  );
  text = text.replace(
    /^A: クラブ予算から一括改修費（€([\d.]+M)）を拠出する$/,
    (_m, amt) => p(lang, `A: Fund full renovation upfront (€${amt}) from transfer budget`, `A: Financiar reforma completa (€${amt}) desde el presupuesto`)
  );
  text = text.replace(
    /^B: 自治体協調スキームで段階施工に抑える（€([\d.]+M)）$/,
    (_m, amt) => p(lang, `B: Use phased municipal co-funding (€${amt})`, `B: Usar esquema municipal por fases (€${amt})`)
  );
  text = text.replace(
    /^【インフラ投資】スタジアム改修費€([\d.]+M)の一括支出を承認、欧州最高峰基準へ$/,
    (_m, amt) => p(lang, `[Infrastructure] €${amt} Stadium Upgrade Approved to Meet Top UEFA Standards`, `[Infraestructura] Reforma de €${amt} aprobada para estándares UEFA`)
  );
  text = text.replace(
    /^【段階施工】スタジアム改修を分割実施し補強予算€([\d.]+M)超を温存$/,
    (_m, amt) => p(lang, `[Phased Works] Stadium Renovation Split to Preserve Over €${amt} in Transfer Funds`, `[Obras por Fases] Reforma dividida para preservar más de €${amt} en fichajes`)
  );

  // Generic inline phrase replacements moved AFTER full-sentence Section 12 patterns
  text = text.replace(/リーグ中盤戦/g, () => p(lang, 'mid-season table', 'ecuador de la liga'));
  text = text.replace(/直近数試合を戦う中/g, () => p(lang, 'recent fixtures', 'últimos partidos'));
  text = text.replace(/ここまでの戦いぶり/g, () => p(lang, 'season form so far', 'rendimiento reciente'));
  text = text.replace(/他クラブ/g, () => p(lang, 'rival clubs', 'clubes rivales'));

  return text;
}

export function localizeRemainingJapaneseSafetyNet(raw: string, lang: Language): string {
  if (!raw || lang === 'ja' || !hasJp(raw)) return raw;
  const prose = translateEngineProse(raw, lang);
  if (!hasJp(prose)) return prose;
  return prose;
}
