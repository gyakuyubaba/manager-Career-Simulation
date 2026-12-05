import {
  Club,
  FormationName,
  GameWorldState,
  MatchFixture,
  OpponentAnalysisReport,
  Player,
  TeamTactics
} from '../types/game';
import type { Language } from '../i18n/translations';
import { localizeTacticValue } from '../i18n/dynamicTranslator';
import { getDefaultTacticsForClub } from '../data/squadPopulator';
import { isPlayerSuspendedForCompetition } from './matchEngine';
import { FORMATION_TEMPLATES } from './tacticsEngine';
import { isType2PlayerUnavailableOnDate } from './scoutEngine';

function resolveOpponentEntity(
  state: GameWorldState,
  fixture: MatchFixture
): {
  opponentId: string;
  opponentName: string;
  formation: FormationName;
  tactics?: TeamTactics;
  squad: Player[];
  isNational: boolean;
} {
  if (fixture.isNationalTeamMatch) {
    const userNation = state.nationalManager?.activeNationCode;
    const oppCode = fixture.homeNationCode === userNation ? fixture.awayNationCode : fixture.homeNationCode;
    const ntPool = oppCode ? state.nationalTeams?.[oppCode] : undefined;
    const poolIds = ntPool?.announcedPlayerIds?.length
      ? ntPool.announcedPlayerIds
      : ntPool?.squadPlayerIds || [];
    const squad = poolIds.map(id => state.players[id]).filter(Boolean);
    const formation = (ntPool?.tactics?.formation || ntPool?.formation || '4-3-3') as FormationName;
    return {
      opponentId: oppCode || (fixture.homeClubId === `nt_${userNation}` ? fixture.awayClubId : fixture.homeClubId),
      opponentName: ntPool?.name || (fixture.homeClubId === `nt_${userNation}` ? fixture.awayClubName : fixture.homeClubName) || '相手代表チーム',
      formation,
      tactics: ntPool?.tactics,
      squad,
      isNational: true
    };
  }

  const oppClubId = fixture.homeClubId === state.userClubId ? fixture.awayClubId : fixture.homeClubId;
  const oppClub: Club | undefined = state.clubs[oppClubId];
  const squad = (oppClub?.playerIds || []).map(id => state.players[id]).filter(Boolean);
  const tactics = oppClub?.tactics || (oppClub ? getDefaultTacticsForClub(oppClub, state.players) : undefined);
  const formation = (tactics?.formation || oppClub?.currentFormation || '4-3-3') as FormationName;

  return {
    opponentId: oppClubId,
    opponentName: oppClub?.name || (oppClubId === fixture.homeClubId ? fixture.homeClubName : fixture.awayClubName) || '対戦相手',
    formation,
    tactics,
    squad,
    isNational: false
  };
}

function getNationalCallUpAbsenceSet(state: GameWorldState, date: string): Set<string> {
  const absent = new Set<string>();
  const activeWindows = (state.internationalWindows || []).filter(
    w => date >= w.startDate && date <= w.endDate
  );
  if (activeWindows.length === 0) return absent;
  if (state.nationalManager?.status === 'active') {
    (state.nationalManager.calledUpPlayerIds || []).forEach(id => absent.add(id));
  }
  Object.values(state.nationalTeams || {}).forEach(nt => {
    (nt.announcedPlayerIds || []).forEach(id => absent.add(id));
  });
  return absent;
}

export function generateOpponentAnalysis(
  state: GameWorldState,
  fixture: MatchFixture,
  language: Language = 'ja'
): OpponentAnalysisReport {
  const L = (ja: string, en: string, es: string) =>
    language === 'en' ? en : language === 'es' ? es : ja;
  const entity = resolveOpponentEntity(state, fixture);
  const nationalAbsent = entity.isNational ? new Set<string>() : getNationalCallUpAbsenceSet(state, fixture.date);

  const unavailableCount = entity.squad.filter(p => {
    if (!p || p.isRetired) return false;
    const isInjured = p.injuryStatus === 'INJURED' || !!p.injury?.isInjured;
    const isSuspended = isPlayerSuspendedForCompetition(p, fixture.competition).isSuspended;
    const isType2Out = isType2PlayerUnavailableOnDate(p, fixture.date);
    const isNtAway = !entity.isNational && nationalAbsent.has(p.id);
    return isInjured || isSuspended || isType2Out || isNtAway;
  }).length;

  const eligiblePlayers = entity.squad.filter(p => {
    if (!p || p.isRetired) return false;
    const isInjured = p.injuryStatus === 'INJURED' || !!p.injury?.isInjured;
    const isSuspended = isPlayerSuspendedForCompetition(p, fixture.competition).isSuspended;
    const isType2Out = isType2PlayerUnavailableOnDate(p, fixture.date);
    const isNtAway = !entity.isNational && nationalAbsent.has(p.id);
    return !(isInjured || isSuspended || isType2Out || isNtAway);
  });

  const formation: FormationName = (FORMATION_TEMPLATES[entity.formation] ? entity.formation : '4-3-3') as FormationName;
  const inst = entity.tactics?.instructions;
  const attackingStyle = inst?.attackingStyle || 'ポゼッション・パス';
  const defensiveStyle = inst?.defensiveStyle || 'ミドルブロック';
  const pressIntensity = inst?.pressIntensity || '標準的';
  const defensiveLine = inst?.defensiveLine || '標準';
  const tempo = inst?.tempo || '標準';
  const counterUrgency = inst?.counterUrgency || '一度落ち着いて組み立て';

  const starterIds = new Set((entity.tactics?.lineup?.starters || []).map(s => s.playerId).filter(Boolean));
  const coreSquad = eligiblePlayers.filter(p => starterIds.has(p.id));
  const analysisPool = coreSquad.length >= 8 ? coreSquad : [...eligiblePlayers].sort((a, b) => b.ovr - a.ovr).slice(0, 11);
  const benchPool = eligiblePlayers.filter(p => !analysisPool.some(s => s.id === p.id) && p.position !== 'GK');

  const wingers = analysisPool.filter(p => ['LW', 'RW', 'LM', 'RM', 'LWB', 'RWB'].includes(p.position));
  const avgWingPace = wingers.length > 0
    ? wingers.reduce((sum, p) => sum + (p.pace || 72), 0) / wingers.length
    : 73;
  const midfielders = analysisPool.filter(p => ['CDM', 'CM', 'CAM'].includes(p.position));
  const avgMidPassing = midfielders.length > 0
    ? midfielders.reduce((sum, p) => sum + (p.passing || 72), 0) / midfielders.length
    : 73;
  const centerBacks = analysisPool.filter(p => p.position === 'CB');
  const slowCb = [...centerBacks].sort((a, b) => (a.pace || 72) - (b.pace || 72))[0];
  const avgCbPace = centerBacks.length > 0
    ? centerBacks.reduce((sum, p) => sum + (p.pace || 70), 0) / centerBacks.length
    : 70;
  const strikers = analysisPool.filter(p => ['ST', 'CF'].includes(p.position));
  const hasTallTarget = strikers.some(p => p.playstyle === 'ターゲットマン' || (p.physical || 70) >= 82);
  const hasSpeedForward = strikers.some(p => p.playstyle === 'ラインブレイカー' || p.playstyle === 'スピードスター' || (p.pace || 72) >= 84);
  const tiredCoreCount = analysisPool.filter(p => (p.fatigue ?? 0) >= 48).length;
  const isThreeOrFiveBack = formation.startsWith('3-') || formation.startsWith('5-');

  const playedMatches = (entity.isNational ? (state.nationalFixtures || []) : state.fixtures)
    .filter(
      f =>
        f.status === 'finished' &&
        (f.homeClubId === entity.opponentId ||
          f.awayClubId === entity.opponentId ||
          f.homeNationCode === entity.opponentId ||
          f.awayNationCode === entity.opponentId)
    )
    .slice(-5);

  const formChips = playedMatches.map(f => {
    const isH = f.homeClubId === entity.opponentId || f.homeNationCode === entity.opponentId;
    const gs = isH ? (f.homeScore ?? 0) : (f.awayScore ?? 0);
    const ga = isH ? (f.awayScore ?? 0) : (f.homeScore ?? 0);
    if (gs > ga) return L('勝', 'W', 'V');
    if (gs < ga) return L('敗', 'L', 'D');
    return L('分', 'D', 'E');
  });

  const dispAtkStyle = localizeTacticValue(attackingStyle, language);
  const dispDefStyle = localizeTacticValue(defensiveStyle, language);
  const dispPress = localizeTacticValue(pressIntensity, language);
  const dispLine = localizeTacticValue(defensiveLine, language);

  // 1. 基本戦術 (Basic Tactics)
  const isPossessionOriented =
    attackingStyle.includes('ポゼッション') ||
    attackingStyle.includes('ティキタカ') ||
    attackingStyle.includes('ポジショナル') ||
    tempo === 'じっくりビルドアップ';
  const isDirectCounter =
    attackingStyle.includes('カウンター') ||
    attackingStyle.includes('ロングボール') ||
    counterUrgency.includes('即カウンター') ||
    counterUrgency.includes('高速展開');

  const buildUpRoute = avgMidPassing >= 78 && isPossessionOriented
    ? L(
        'CB・ボランチ経由で中央のパス回しから前進するビルドアップ基調',
        'Patient progression through center-backs and deep pivots via short central triangles',
        'Salida de balón pausada por el carril central mediante centrales y pivotes'
      )
    : avgWingPace >= 80 || attackingStyle.includes('サイド')
      ? L(
          'サイドバックとウイングの縦関係を軸にしたタッチライン沿いの前進',
          'Flank-focused build-up relying on fullback and winger overlaps down the touchline',
          'Progresión por las bandas apoyada en las combinaciones entre laterales y extremos'
        )
      : L(
          '中盤のセカンドボール回収を織り交ぜた手数の少ない縦志向ビルドアップ',
          'Direct vertical progression mixing midfield combinations and second-ball pickups',
          'Construcción vertical directa buscando segundas jugadas en el centro del campo'
        );

  const transitionTendency = isDirectCounter
    ? L(
        'ボール奪取と同時に最前線・背後へ素早く縦パスを差し込む即時トランジション志向',
        'Immediate forward transition targeting runners in behind right after ball recovery',
        'Transición ofensiva inmediata buscando pases verticales tras recuperar el balón'
      )
    : L(
        '奪回後は一度アンカー・インサイドハーフに預けて陣形を整えてから前進する落ち着き重視型',
        'Composed transition securing possession through midfield pivots before advancing as a block',
        'Transición serena asegurando la posesión en el pivote antes de avanzar en bloque'
      );

  const possessionVsDirect = isPossessionOriented && !isDirectCounter
    ? L(
        'ポゼッション保持型（ボール支配率を高めて相手ブロックのズレを待つ傾向）',
        'Possession-Dominant (Prioritizes ball control to pull defensive lines out of shape)',
        'Dominio de Posesión (Prioriza controlar el balón para desajustar el bloque rival)'
      )
    : isDirectCounter && !isPossessionOriented
      ? L(
          'ダイレクト・速攻型（保持率にこだわらず縦のスピードと背後への抜け出しを重視）',
          'Direct & Fast Break (Sacrifices possession for vertical speed and runs in behind)',
          'Directo y Vertical (Prioriza velocidad vertical y rupturas a la espalda sin retener balón)'
        )
      : L(
          '状況対応のハイブリッド型（相手ラインの位置に応じて保持と速攻を使い分ける傾向）',
          'Adaptive Hybrid (Balances patient possession and quick breaks based on opponent shape)',
          'Híbrido Adaptable (Alterna posesión paciente y ataques rápidos según el bloque rival)'
        );

  const possShort = possessionVsDirect.split('（')[0].split(' (')[0];
  const basicTactics: OpponentAnalysisReport['basicTactics'] = {
    attackingStyle: dispAtkStyle,
    defensiveStyle: dispDefStyle,
    buildUpRoute,
    pressingIntensity: `${dispPress} (${L('守備組織', 'Shape', 'Organización')}: ${dispDefStyle})`,
    defensiveLineHeight: dispLine,
    transitionTendency,
    possessionVsDirect,
    summary: L(
      `${entity.opponentName}は「${dispAtkStyle}」×「${dispDefStyle}」を基軸とし、${possShort}のゲームモデルで戦う傾向が強い。`,
      `${entity.opponentName} pairs "${dispAtkStyle}" with "${dispDefStyle}", operating primarily with a ${possShort} game model.`,
      `${entity.opponentName} combina "${dispAtkStyle}" y "${dispDefStyle}", apostando por un modelo de juego ${possShort}.`
    )
  };

  // 2. 攻撃分析 (Attack Analysis)
  const centerVsFlank = attackingStyle.includes('サイド') || wingers.length >= 3 || avgWingPace >= 80
    ? L(
        'サイド比重高め（ウイング・SBのオーバーラップから大外で数的優位を作る傾向）',
        'Flank-Heavy (Creates overloads out wide via overlapping fullbacks and wingers)',
        'Carga en Bandas (Busca superioridades por fuera mediante extremos y doblajes de laterales)'
      )
    : attackingStyle.includes('中央') || attackingStyle.includes('ティキタカ') || attackingStyle.includes('偽9番')
      ? L(
          '中央・ハーフスペース比重高め（狭いエリアでのワンツーとスルーパスを多用）',
          'Central & Half-Space Focus (Tight one-twos and through-balls in central pockets)',
          'Foco Interior y Entre Líneas (Paredes rápidas y pases filtrados por pasillos interiores)'
        )
      : L(
          '中央とサイドをバランス良く併用（逆サイドへの展開で守備ブロックを揺さぶる）',
          'Balanced Width (Switches play between central pockets and wide channels)',
          'Amplitud Equilibrada (Alterna juego interior con cambios de orientación a banda contraria)'
        );

  const crossFrequency = attackingStyle.includes('サイド') || hasTallTarget
    ? L(
        '高頻度（アーリークロスおよび深い位置からの折り返しでゴール前勝負）',
        'High Frequency (Early crosses and cutbacks from deep wide areas)',
        'Alta Frecuencia (Centros tempranos y pases atrás desde línea de fondo)'
      )
    : attackingStyle.includes('ティキタカ') || attackingStyle.includes('中央')
      ? L(
          '低〜中頻度（クロスよりもペナルティエリア内へのグラウンダー侵入を優先）',
          'Low-Medium Frequency (Prefers ground combinations into the box over aerial crosses)',
          'Frecuencia Baja-Media (Prioriza combinaciones rasas dentro del área antes que centros)'
        )
      : L(
          '標準的（サイド突破時の状況に応じてグラウンダーと高弾道クロスを使い分け）',
          'Moderate (Mixes driven low crosses and lofted deliveries based on box presence)',
          'Moderada (Combina centros rasos y envíos aéreos según la ocupación del área)'
        );

  const longBallBehindLine = hasSpeedForward || attackingStyle.includes('ロングボール') || counterUrgency.includes('即カウンター')
    ? L(
        '多い（相手DFライン裏のスペースへ対角線のロングフィード・スルーパスを積極的に狙う）',
        'Frequent (Targets diagonal long passes and balls behind high defensive lines)',
        'Frecuente (Busca balones largos diagonales y pases al espacio tras la zaga)'
      )
    : L(
        '標準的（プレッシング回避の選択肢として限定的に前線へ蹴り込む）',
        'Selective (Used mainly as a release valve when pressured high)',
        'Selectiva (Usado puntualmente como válvula de escape ante presión alta)'
      );

  const fastBreakVsPossession = isDirectCounter
    ? L(
        'ファストブレイク優位（奪ってから3〜5秒以内のシュート完結を狙う）',
        'Fast-Break Priority (Aims to finish transitions within 3–5 seconds of turnover)',
        'Prioridad al Contragolpe (Busca finalizar jugadas en 3-5 segundos tras recuperar)'
      )
    : L(
        '遅攻・ポゼッション優位（敵陣へ押し込んでからの連続攻撃・二次攻撃を得意とする）',
        'Sustained Possession (Excels at pinning opponents deep and recycling second waves)',
        'Ataque Posicional (Destaca encerrando al rival y generando segundas jugadas)'
      );

  const attackHighlights: string[] = [
    `${L('攻撃ルート傾向', 'Primary Attack Route', 'Ruta de Ataque')}: ${centerVsFlank}`,
    `${L('クロス・空中戦警戒', 'Crossing Threat', 'Amenaza en Centros')}: ${crossFrequency}`,
    `${L('背後への配球', 'Runs in Behind', 'Balones a la Espalda')}: ${longBallBehindLine}`
  ];

  const attackAnalysis: OpponentAnalysisReport['attackAnalysis'] = {
    centerVsFlank,
    crossFrequency,
    longBallBehindLine,
    fastBreakVsPossession,
    buildUpRoute,
    highlights: attackHighlights
  };

  // 3. 守備分析 (Defense Analysis)
  const isHighPress =
    defensiveStyle.includes('ハイプレス') ||
    defensiveStyle.includes('ゲーゲン') ||
    defensiveStyle.includes('マンツーマン') ||
    pressIntensity.includes('激しい') ||
    pressIntensity.includes('CB・GK');
  const isLowBlock =
    defensiveStyle.includes('ローブロック') ||
    defensiveStyle.includes('カテナチオ') ||
    defensiveLine === 'ディープライン';

  const pressTrigger = isHighPress
    ? L(
        '相手のGK・CBへのバックパスや横パスをトリガーに前線から連動してプレスを仕掛ける',
        'Triggered by back-passes to GK/CB with coordinated front-line pressing traps',
        'Salta en bloque tras pases atrás al portero o laterales entre centrales'
      )
    : isLowBlock
      ? L(
          'ミドルサードまでは無理に追わず、自陣バイタルエリア進入時に複数人で囲い込む',
          'Concedes middle third before swarming attackers entering zone 14 and the box',
          'Cede la zona media y cierra espacios con ayudas dobles al borde del área'
        )
      : L(
          'タッチライン際のパスをトリガーに中盤がスライドしてボールサイドへ圧力をかける',
          'Triggers on passes toward the touchline as midfield shifts across to compress space',
          'Presiona cuando el balón va a banda basculando el mediocampo hacia el costado'
        );

  const blockHeight = `${dispLine} (${
    isHighPress
      ? L('重心高めで敵陣での即時奪回を狙う', 'High center of gravity chasing immediate regains', 'Bloque alto buscando recuperación inmediata')
      : isLowBlock
        ? L('低重心でゴール前の密度を最優先する', 'Deep defensive shell prioritizing box density', 'Bloque bajo priorizando densidad cerca del área')
        : L('ミドルサード中心のコンパクトな陣形維持', 'Compact mid-third block preserving line spacing', 'Bloque compacto en zona media cuidando distancias')
  })`;

  const markType = defensiveStyle.includes('マンツーマン')
    ? L(
        'マンツーマン色の強い対人マーク（各ゾーンで人を捕まえにいくため剥がされると背後が空く）',
        'Man-Oriented Marking (Aggressive individual tracking; leaves space behind if beaten 1v1)',
        'Marcaje al Hombre (Persecución individual intensa; deja espacios si se supera el duelo)'
      )
    : L(
        'コンパクトなゾーンディフェンス基調（ボールサイドへ横スライドしライン間を圧縮）',
        'Compact Zonal Structure (Shifts laterally as a unit to squeeze spaces between lines)',
        'Defensa Zonal Compacta (Bascula lateralmente en bloque para cerrar líneas de pase)'
      );

  const centralVsFlankProtection = isThreeOrFiveBack || defensiveStyle.includes('カテナチオ')
    ? L(
        '中央の堅牢さが際立つ反面、ウイングバック背後の大外サイドスペースが空洞化しやすい',
        'Strong central protection, but wide channels behind wing-backs can be exposed',
        'Sólido por dentro, pero vulnerable en las bandas a espalda de los carrileros'
      )
    : defensiveStyle.includes('サイド誘導')
      ? L(
          '意図的に相手をサイドへ追い込みタッチラインを味方に使って奪い切る守備設計',
          'Funneling opponents toward the touchline to trap possession against the sideline',
          'Orienta la salida rival hacia la banda para encerrar con la línea lateral'
        )
      : L(
          '4バック＋中盤の横幅バランス重視（CBとSBの間のポケット管理が生命線）',
          'Balanced back-four width (Half-space channel between CB and FB is the key battleground)',
          'Equilibrio horizontal con defensa de cuatro (el pasillo entre central y lateral es clave)'
        );

  const counterVulnerability = isHighPress || defensiveLine.includes('ハイ')
    ? L(
        '高めのライン設定ゆえに被カウンター時の広大な背後スペース・サイド裏のケアに脆弱性あり',
        'High defensive line exposes large space in behind and wide flanks during counters',
        'La línea adelantada deja muchos metros a la espalda ante contragolpes rápidos'
      )
    : isLowBlock
      ? L(
          '自陣深くへ引くためロングシュートやセカンドボールからの連続攻撃を受けやすい',
          'Deep retreat invites long-range shots and second-ball pressure outside the box',
          'Replegarse tan atrás concede tiros lejanos y segundas jugadas en la frontal'
        )
      : L(
          '攻守切替の瞬間にインサイドハーフの背後（バイタルエリア）が空きやすい',
          'Pockets behind advancing central midfielders open briefly during defensive transitions',
          'Los espacios tras los interiores quedan expuestos en los instantes de transición'
        );

  const defenseHighlights: string[] = [
    `${L('ブロック設定', 'Block Height', 'Altura del Bloque')}: ${blockHeight}`,
    `${L('対人・ゾーン傾向', 'Marking Scheme', 'Tipo de Marcaje')}: ${markType}`,
    `${L('トランジション守備課題', 'Transition Vulnerability', 'Vulnerabilidad en Transición')}: ${counterVulnerability}`
  ];

  const defenseAnalysis: OpponentAnalysisReport['defenseAnalysis'] = {
    pressTrigger,
    blockHeight,
    markType,
    centralVsFlankProtection,
    counterVulnerability,
    highlights: defenseHighlights
  };

  // 4. 試合中の戦術変更予測 (In-Match Tactical Shifts)
  const whenLeading = isLowBlock
    ? L(
        'リード時：さらに守備ラインを下げて5バック気味のブロックへ移行し、時間をコントロールする予測',
        'When Leading: Drops into a 5-man back shell to protect the box and manage the clock.',
        'Con ventaja: Retrocede aún más hacia una defensa de cinco para cerrar espacios y enfriar el partido.'
      )
    : L(
        'リード時：プレス強度を段階的にミドルブロックへ落とし、カウンター一発で試合を決めにかかる予測',
        'When Leading: Lowers press to a mid-block and looks to kill the game on swift counters.',
        'Con ventaja: Rebaja la presión a bloque medio y busca sentenciar al contragolpe.'
      );

  const whenTrailing = L(
    'ビハインド時：後半60分前後からハイプレス強度を引き上げ、ラインを押し上げて攻撃枚数を増やす予測',
    'When Trailing: Steps up pressing intensity around 60\' and pushes fullbacks high to overload the box.',
    'En desventaja: Intensifica la presión alta desde el 60\' y suma efectivos arriba para remontar.'
  );

  const secondHalfPressShift = tiredCoreCount >= 3 || pressIntensity.includes('激しい')
    ? L(
        '後半の運動量推移：序盤から高強度プレスを敷く傾向があり、65分以降はプレス連動が鈍る時間帯が生じる予測',
        '2nd Half Stamina: Starts aggressively, likely dropping pressing cohesion noticeably after 65\'.',
        'Desgaste en 2.ª parte: Ritmo alto inicial que suele resentirse en la coordinación tras el 65\'.'
      )
    : L(
        '後半の運動量推移：ペース配分が安定しており、勝負所の70〜85分にかけて強度を再上昇させる予測',
        '2nd Half Stamina: Paces energy evenly and raises intensity again for the decisive 70\'–85\' window.',
        'Desgaste en 2.ª parte: Dosifica bien el esfuerzo para acelerar de nuevo entre el 70\' y 85\'.'
      );

  const balanceChanges = isThreeOrFiveBack
    ? L(
        '状況次第でWBの位置を上下させ、守備時5バック・攻撃時3トップへと可変バランスを切り替える見込み',
        'Shifts wing-back height dynamically between a back-five out of possession and a front-three in attack.',
        'Ajusta la altura de los carrileros alternando entre defensa de 5 y tridente ofensivo.'
      )
    : L(
        '中盤の構成（アンカー1枚⇄ダブルボランチ）を点差に応じて動かし、リスク管理を図る見込み',
        'Toggles between a single pivot and a double pivot depending on the scoreline.',
        'Alterna entre un pivote único y doble pivote según la evolución del marcador.'
      );

  const inMatchTacticalShifts: OpponentAnalysisReport['inMatchTacticalShifts'] = {
    whenLeading,
    whenTrailing,
    secondHalfPressShift,
    balanceChanges,
    scenarios: [
      whenLeading,
      whenTrailing,
      secondHalfPressShift,
      balanceChanges
    ]
  };

  // 5. 後半の交代策予測 (Second-Half Sub Predictions)
  const benchFastAttackers = benchPool.filter(
    p => ['ST', 'CF', 'LW', 'RW', 'LM', 'RM'].includes(p.position) && (p.pace >= 80 || p.dribbling >= 78)
  );
  const benchTallTargets = benchPool.filter(
    p => ['ST', 'CF', 'CB'].includes(p.position) && p.physical >= 78
  );
  const benchDefensiveMids = benchPool.filter(
    p => ['CDM', 'CB', 'LB', 'RB', 'CM'].includes(p.position) && p.defending >= 73
  );

  const offensiveTendency = benchFastAttackers.length >= 2
    ? L(
        '攻撃的交代傾向：ビハインド時や膠着時は、60〜70分台にドリブル・縦突破に優れたスピード系アタッカーを複数投入しサイドの活性化を狙う傾向',
        'Attacking Subs: Tends to inject multiple pacey dribblers between 60\'–75\' to stretch tired flanks.',
        'Cambios Ofensivos: Suele introducir extremos veloces entre el 60\' y 75\' para desbordar por fuera.'
      )
    : L(
        '攻撃的交代傾向：得点が必要な展開では前線〜トップ下のフレッシュな攻撃枚数を増やし、ボックス内の人数を増やす傾向',
        'Attacking Subs: Adds fresh forwards/attacking midfielders to increase presence inside the penalty area.',
        'Cambios Ofensivos: Añade atacantes frescos por dentro para cargar el área con más rematadores.'
      );

  const defensiveTendency = benchDefensiveMids.length >= 2
    ? L(
        '守備的交代傾向：終盤リード時は中盤のボール奪取要員・DFライン補強カードを投入し、中央のゲートを閉じて逃げ切りを図る傾向',
        'Defensive Subs: Brings on ball-winning midfielders and extra defenders late to lock down central zones.',
        'Cambios Defensivos: Refuerza el centro y la zaga en el tramo final para cerrar los pasillos centrales.'
      )
    : L(
        '守備的交代傾向：終盤リード時は運動量の落ちた中盤を入れ替え、ブロックのコンパクトさ維持を優先する傾向',
        'Defensive Subs: Refreshes tiring central midfielders to preserve compact defensive spacing late on.',
        'Cambios Defensivos: Sustituye medios fatigados para mantener el bloque compacto al cierre.'
      );

  const speedAndHeightTendency = benchFastAttackers.length > 0 && benchTallTargets.length > 0
    ? L(
        'スピード／高さの使い分け：カウンター局面では俊足アタッカー、押し込む展開やパワープレー時にはフィジカル・高さのあるターゲット型を起用する傾向',
        'Pace vs Aerial Mix: Uses pacey runners for counters and physical aerial targets when chasing late.',
        'Velocidad o Juego Aéreo: Alterna atacantes veloces al espacio y delanteros físicos para el juego directo.'
      )
    : benchFastAttackers.length > 0
      ? L(
          'スピード系カード重視：疲労した相手DFラインの背後を突くため、スプリント能力の高い交代選手を後半に投入しやすい傾向',
          'Impact Pace: Favors high-sprint bench attackers to exploit spaces behind tired defenders.',
          'Velocidad desde el Banquillo: Apuesta por velocistas frescos para castigar defensas cansadas.'
        )
      : L(
          'パワープレー・セットプレー重視：高さと強さを活かした交代で空中戦・セカンドボール回収の圧力を高める傾向',
          'Physical & Set-Piece Impact: Relies on aerial strength and physicality on set pieces and second balls.',
          'Físico y Balón Parado: Busca superioridad aérea y potencia en jugadas a balón parado.'
        );

  const fatigueCoverTendency = tiredCoreCount >= 2
    ? L(
        '疲労対策交代予測：直近日程の影響で運動量が落ちやすい中盤・サイドを中心に、60分前後から早めのリフレッシュ交代を行う可能性が高い',
        'Fatigue Rotation: Likely to make early refresh subs around 60\' in midfield and wide roles due to recent workload.',
        'Rotación por Fatiga: Probable tanda temprana de cambios al 60\' en banda y medular por carga física.'
      )
    : L(
        '疲労対策交代予測：サイドバック・ウイング・インサイドハーフの運動量維持を目的とした計画的な70分台の交代が見込まれる',
        'Fatigue Rotation: Planned 70\'+ changes expected to maintain energy across fullbacks and wide midfield.',
        'Rotación por Fatiga: Cambios planificados pasada la hora de juego para sostener la intensidad exterior.'
      );

  const predictedImpactProfiles: string[] = [
    offensiveTendency,
    defensiveTendency,
    speedAndHeightTendency,
    fatigueCoverTendency
  ];

  const secondHalfSubPredictions: OpponentAnalysisReport['secondHalfSubPredictions'] = {
    headline: L(
      '後半の交代傾向・起用パターン予測（※ベンチ層と戦術傾向からのスカウティング予測）',
      'Projected 2nd-Half Substitution Patterns (Scouting Tendency Based on Bench & Tactics)',
      'Patrones Previstos de Cambios en 2.ª Parte (Según Banquillo y Tendencia Táctica)'
    ),
    noteDisclaimer: L(
      '※確定情報ではなく、相手の戦術志向・ベンチ構成・試合状況から分析した交代パターンの傾向予測です。',
      'Note: Tactical tendency projection based on bench profile and match dynamics, not fixed scripted changes.',
      'Nota: Proyección de tendencias basada en banquillo y contexto del partido, no es información confirmada.'
    ),
    offensiveTendency,
    defensiveTendency,
    speedAndHeightTendency,
    fatigueCoverTendency,
    predictedImpactProfiles
  };

  // 6. 相手の弱点と攻略方法 (Weaknesses & Tactical Countermeasures)
  const weaknesses: string[] = [];
  const recommendedAttackRoutes: string[] = [];
  const defensivePrecautions: string[] = [];
  const recommendedTacticalCounters: string[] = [];

  if (unavailableCount > 0) {
    weaknesses.push(
      L(
        `負傷・出場停止等により${unavailableCount}名が不在のため、戦術の連動性や控え層の厚みに綻びが生じる可能性`,
        `${unavailableCount} unavailable players (injury/suspension) may disrupt cohesion and bench depth.`,
        `Con ${unavailableCount} bajas por lesión/sanción, su cohesión táctica y profundidad pueden resentirse.`
      )
    );
  }
  if (isHighPress || defensiveLine.includes('ハイ')) {
    weaknesses.push(
      L(
        '高いディフェンスラインと積極プレスの背後に広大なスペースが空きやすい',
        'High defensive line leaves exploitable space in behind when their press is bypassed.',
        'Su línea adelantada deja grandes espacios a la espalda cuando se supera la presión.'
      )
    );
    recommendedAttackRoutes.push(
      L(
        'DFライン背後への素早いスルーパス／逆サイドへのロングフィードによる一撃突破',
        'Play early diagonal switches and vertical through-balls behind their high defensive line.',
        'Buscar cambios de orientación rápidos y pases al espacio a espaldas de los centrales.'
      )
    );
    recommendedTacticalCounters.push(
      L(
        '「ダイレクト・カウンター」や「ラインブレイカー」起用でプレス網を一気に裏返す',
        'Deploy Direct Counter-Attack with Line Breaker forwards to bypass their press quickly.',
        'Usar Contraataque Directo con delanteros de ruptura para saltar su presión inicial.'
      )
    );
  } else {
    recommendedAttackRoutes.push(
      L(
        'アンカー脇・ハーフスペースでのワンツーとサイドチェンジで守備ブロックのスライドを遅らせる',
        'Exploit pockets beside their holding pivot and switch flanks to stretch their block.',
        'Atacar los pasillos interiores junto al pivote y cambiar de banda para abrir el bloque.'
      )
    );
  }

  if (isThreeOrFiveBack) {
    weaknesses.push(
      L(
        '中央3CBの脇（ウイングバック背後）の大外レーンにスペースが生まれやすい',
        'Wide touchline channels behind advancing wing-backs become exposed in transitions.',
        'Los carriles exteriores tras sus carrileros quedan desprotegidos en las transiciones.'
      )
    );
    recommendedAttackRoutes.push(
      L(
        'タッチライン際の深い位置までウイングを押し出し、折り返し・クロスから中央へ侵入',
        'Pin wing-backs deep with wide wingers and deliver cutbacks into the penalty area.',
        'Fijar a sus carrileros por banda con extremos profundos y buscar centros atrás.'
      )
    );
    recommendedTacticalCounters.push(
      L(
        '「サイド攻撃・クロス」を主軸に幅を広く使い、相手WBを自陣へ釘付けにする',
        'Use Wing Play & Crosses to maintain maximum width and pin their wing-backs deep.',
        'Apostar por Juego por Bandas y Centros para hundir a sus carrileros en campo propio.'
      )
    );
  }

  if (slowCb && avgCbPace <= 71) {
    weaknesses.push(
      L(
        `最終ライン中央の平均機動力（PAC ${Math.round(avgCbPace)}）に課題があり、縦へのスプリント勝負に脆さ`,
        `Low center-back pace (avg PAC ${Math.round(avgCbPace)}) creates vulnerability in foot-races.`,
        `Falta de velocidad en los centrales (PAC media ${Math.round(avgCbPace)}) ante duelos en carrera.`
      )
    );
    recommendedAttackRoutes.push(
      L(
        '前線への裏抜けと斜めのランニングでCBを外へ釣り出す',
        'Make diagonal channel runs to drag slower center-backs out of position.',
        'Realizar desmarques diagonales para sacar de zona a los centrales lentos.'
      )
    );
  }

  if (tiredCoreCount >= 2) {
    weaknesses.push(
      L(
        `主力級に疲労蓄積傾向（対象${tiredCoreCount}名）が見られ、65分以降のプレス強度低下が顕著になりやすい`,
        `Accumulated fatigue across ${tiredCoreCount} starters points to a late drop-off after 65'.`,
        `Fatiga acumulada en ${tiredCoreCount} titulares; su intensidad caerá notablemente tras el 65'.`
      )
    );
    recommendedTacticalCounters.push(
      L(
        '前半は無理に消耗戦を避けつつボールを動かし、後半60分以降にフレッシュな交代カードで一気に攻勢をかける',
        'Manage tempo calmly in the first half before unleashing fresh legs after 60\'.',
        'Dosificar en la primera mitad y acelerar con cambios frescos a partir del minuto 60.'
      )
    );
  }

  if (weaknesses.length === 0) {
    weaknesses.push(
      L(
        '各ラインの組織バランスが整っており明確な穴が少ないため、セットプレーや時間帯別の強度変化が攻略の鍵',
        'Well-organized across lines; set pieces and sudden tempo shifts will be decisive.',
        'Bloque muy equilibrado sin fisuras claras; el balón parado y los cambios de ritmo serán clave.'
      )
    );
  }
  if (recommendedTacticalCounters.length === 0) {
    recommendedTacticalCounters.push(
      L(
        'ミドルブロックで相手の前進ルートを限定し、奪取後のテンポ変化で主導権を握る',
        'Hold a compact mid-block to funnel possession and dictate tempo right after recoveries.',
        'Mantener un bloque medio compacto para orientar su salida y acelerar tras recuperar.'
      )
    );
  }

  if (isDirectCounter) {
    defensivePrecautions.push(
      L(
        'ボールロスト直後の即時切り替え（ネガティブトランジション）を徹底し、背後への縦パスコースを即座に遮断する',
        'Enforce immediate rest-defense and counter-pressing to block vertical outlets after turnovers.',
        'Aplicar vigilancia defensiva inmediata tras pérdida para cortar pases verticales.'
      )
    );
  } else {
    defensivePrecautions.push(
      L(
        'ペナルティエリア手前のバイタルエリアをコンパクトに保ち、縦パスが入った瞬間に挟み込んでターンを許さない',
        'Keep zone 14 compact and double-press receivers between the lines so they cannot turn.',
        'Mantener compacta la frontal del área y encimar al receptor entre líneas sin dejarle girar.'
      )
    );
  }
  if (attackingStyle.includes('サイド') || avgWingPace >= 80) {
    defensivePrecautions.push(
      L(
        'サイドバックとウイングの連携で相手サイドの1対1を孤立させず、ファーサイドの飛び出しを必ずマークする',
        'Provide wing support to prevent isolated 1v1s and track far-post back-door runs.',
        'Ayudar al lateral para evitar duelos 1v1 aislados y vigilar llegadas al segundo palo.'
      )
    );
  } else {
    defensivePrecautions.push(
      L(
        '中盤のパス交換で中央へ食いつきすぎず、ライン間（CBとMFの間）を縦に間延びさせない',
        'Stay disciplined centrally—do not overcommit to short midfield passes and stretch vertical spacing.',
        'No saltar en falso en el centro y evitar que se amplíe la distancia entre medios y centrales.'
      )
    );
  }

  const confirmedInfo: string[] = [
    `${L('基本攻撃スタイル', 'Attacking Style', 'Estilo Ofensivo')}: ${dispAtkStyle} / ${L('基本守備スタイル', 'Defensive Style', 'Estilo Defensivo')}: ${dispDefStyle}`,
    `${L('直近5試合の戦績推移', 'Last 5 Form', 'Racha Reciente (5)')}: ${formChips.length > 0 ? formChips.join('-') : L('開幕直後のため公式戦データ少', 'Limited early-season data', 'Pocos datos al inicio de temporada')}`,
    `${L('欠場・離脱者数', 'Unavailable Players', 'Bajas Confirmadas')}: ${unavailableCount > 0 ? L(`${unavailableCount}名の欠場確認`, `${unavailableCount} unavailable`, `${unavailableCount} bajas`) : L('主要欠場者の報告なし', 'No key absences reported', 'Sin bajas destacadas')}`
  ];

  const predictedInfo: string[] = [
    `${L('試合運び予測', 'Game Flow Forecast', 'Guion Previsto')}: ${possShort}`,
    `${L('リード／ビハインド時の変化予測', 'Scoreline Adjustments', 'Ajustes según Marcador')}: ${
      isLowBlock
        ? L('リード時はローブロック化、ビハインド時はライン押し上げ', 'Drops deeper when ahead; pushes up when behind', 'Bloque bajo si gana; adelanta líneas si pierde')
        : L('状況に応じプレス強度と中盤バランスを段階調整', 'Adjusts pressing intensity and pivot balance dynamically', 'Modula presión y equilibrio en medio según el marcador')
    }`,
    `${L('後半交代カード傾向', 'Late Sub Outlook', 'Cambios en 2.ª Parte')}: ${
      benchFastAttackers.length > 0
        ? L('スピード系アタッカー投入による終盤のギア上げを警戒', 'Watch for pacey attackers late off the bench', 'Atención a extremos veloces desde el banquillo')
        : L('守備バランスと体力補填の標準交代を予測', 'Balanced energy and tactical rotations expected', 'Rotaciones equilibradas para sostener energía y orden')
    }`
  ];

  let confidenceScore = 72 + Math.min(14, playedMatches.length * 3);
  if (entity.squad.length < 18) confidenceScore -= 10;
  if (fixture.competition === 'friendly') confidenceScore -= 8;
  confidenceScore = Math.max(58, Math.min(94, confidenceScore));
  const confidenceLabel: OpponentAnalysisReport['confidenceLabel'] = confidenceScore >= 82
    ? L('高', 'High', 'Alta') as OpponentAnalysisReport['confidenceLabel']
    : confidenceScore >= 68
      ? L('中', 'Medium', 'Media') as OpponentAnalysisReport['confidenceLabel']
      : L('低', 'Low', 'Baja') as OpponentAnalysisReport['confidenceLabel'];

  return {
    fixtureId: fixture.id,
    opponentClubId: entity.opponentId,
    opponentName: entity.opponentName,
    updatedDate: state.currentDate || fixture.date,
    isNationalTeamMatch: entity.isNational,
    confidenceScore,
    confidenceLabel,
    basicTactics,
    attackAnalysis,
    defenseAnalysis,
    inMatchTacticalShifts,
    secondHalfSubPredictions,
    weaknessesAndCounters: {
      weaknesses,
      recommendedAttackRoutes,
      defensivePrecautions,
      recommendedTacticalCounters
    },
    confirmedInfo,
    predictedInfo
  };
}

export function refreshOpponentAnalysisForUpcomingFixtures(state: GameWorldState): GameWorldState {
  const upcomingUserClubFixtures = state.fixtures
    .filter(f => f.status === 'upcoming' && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId))
    .slice(0, 3);
  const upcomingNationalFixtures = (state.nationalFixtures || [])
    .filter(f => f.status === 'upcoming' && state.nationalManager && (f.homeNationCode === state.nationalManager.activeNationCode || f.awayNationCode === state.nationalManager.activeNationCode))
    .slice(0, 2);

  const nextMap: Record<string, OpponentAnalysisReport> = { ...(state.opponentAnalysisCache || {}) };
  for (const fx of [...upcomingUserClubFixtures, ...upcomingNationalFixtures]) {
    nextMap[fx.id] = generateOpponentAnalysis(state, fx);
  }

  return {
    ...state,
    opponentAnalysisCache: nextMap
  };
}
