import { GameWorldState, MatchFixture, MatchEvent, StandingsRow, LeagueKey, NewsItem, Player, Club, TeamTactics, DEFAULT_DIFFICULTY_SETTINGS, PeriodSummary, SeasonStatsHistory, CompetitionCategory, PendingTransfer, PenaltyShootoutResult, SeasonSummaryAwardPlayer, SeasonSummaryData, FinancialLedgerEntry } from '../types/game';
import { ENABLE_J_LEAGUE } from '../data/clubsData';
import { simulateFullMatch, calculatePlayerInjuryRisk, INJURY_VARIETIES, getRandomWeightedInjury } from './matchEngine';
import { simulateAITransfers, processShortlistCompetingOffers, terminatePlayerContract, calculateContractTerminationFee } from './transferEngine';
import { autoArrangeTacticsLineup } from './tacticsEngine';
import { buildAllLeaguesBestXi, getPlayerLeagueStats, pickStrictFormationBestXi } from './bestXiBuilder';
import { appendFinancialLedgerEntry, recordUserFinancialLedgerEntry, computeSeasonFinancialSummary } from './financialLedger';
import { appendSquadEvent, computeSeasonSquadAudit } from './squadLedger';
import { getDefaultTacticsForClub } from '../data/tacticsHelper';
import { generateSeasonFixtures, deconflictClubFixtureDates } from './fixtureGenerator';
import {
  processPreSeasonMatchRewards,
  advancePreSeasonTournamentState,
  generatePreSeasonInvitations
} from './preSeasonEngine';
import { evaluateMatchBoardConfidence, getBoardConfidenceStage, recordClubDismissalForSeason } from './boardConfidenceEngine';
import { updateClubVisionAfterSeason } from './clubVisionEngine';
import { checkAndAdvanceBallonDor } from './ballonDorEngine';
import { isType2PlayerUnavailableOnDate } from './scoutEngine';
import {
  initializeTournamentCompetitions,
  populateEuropeanKnockoutFixtures,
  advanceEuropeanPlayoffWinnersToRoundOf16,
  advanceEuropeanKnockoutBrackets,
  advanceDomesticCupBrackets,
  ensureResolvedCupFixtureConflictFree,
  isFixtureInSeason
} from './cupEngine';
import { evaluateDailyUnexpectedEvent, processSponsorContractsDaily } from './unexpectedEventsEngine';
import { evaluatePromisesAfterMatch, evaluatePromisesDaily } from './promiseEngine';
import {
  calculateRealisticPlayerWage,
  computeAdjustedWageBudgetForLeagueMove,
  computeClubExactWageSpend,
  getLeagueWageProfile,
  roundRealisticWage
} from './wageEngine';
import { processSkillDeclineCheck, initializePlayerSkills, isJLeagueClub } from './skillEngine';
import { recalculateDynamicMarketValue, syncPlayerGkAttributes } from './valuationEngine';
import { processDailySmartphoneEvents, recordMatchSmartphoneUpdate } from './smartphoneEngine';
import { processDailyTransferRumorsAndWaves, upsertTransferRumorAndPost } from './socialRumorEngine';
import { EUROPEAN_GROUP_A_SLOT_COUNTS } from '../data/europeanCompetitionClubs2026';
import { normalizeCompatiblePlaystyle, deriveRecoveryStateLabel } from '../data/realPlayersDatabase';
import {
  applyProvisionalFifaPointsForMatch,
  buildMatchEntitiesForNationalFixture,
  buildScheduledNationalFixturesForNation,
  ensureNationalWorldState,
  evaluateNationalTeamOffers,
  generateNationalFriendlyInvitations,
  generateNationalSnsComments,
  getNextOrActiveInternationalWindow,
  isPlayerUnavailableDueToNationalDuty,
  processCompletedInternationalWindows
} from './nationalTeamEngine';
import { processDailyNationalCompetitions } from './nationalTournamentsEngine';
import { refreshOpponentAnalysisForUpcomingFixtures } from './opponentAnalysisEngine';
import {
  generateSingleRandomYouthProspect,
  assignAvailableShirtNumber,
  computeBirthDateForAge,
  computeYouthPromotionEconomics
} from '../data/youthGenerator';
import { recordMilestoneBackupSync } from './storageEngine';
import { calculatePlayerPositionProficiency } from '../data/playerPositionsHelper';
import { romanizeKnownJapaneseEntities } from '../i18n/jpEntityRomanizer';
import { deduplicateClubShirtNumbers } from '../data/official2026_27RosterPatch';
import { computeMatchAttendanceAndGate, getStaffBonuses, evaluateContractClauses } from './realismSystemsEngine';

// Deduplicate identical news events globally across all dates (same id, same normalized headline/event, or same normalized body)
export function deduplicateNewsItems(items: NewsItem[]): NewsItem[] {
  if (!Array.isArray(items) || items.length <= 1) return items || [];
  const seenIds = new Set<string>();
  const seenHeadKeys = new Set<string>();
  const seenBodies = new Set<string>();
  const seenPlayerActionDates: Array<{ playerId: string; action: string; ms: number }> = [];
  const seenClubCatHeads: Array<{ clubId: string; category: string; prefix: string; ms: number }> = [];
  const normalizeText = (s: string) =>
    (s || '')
      .replace(/^【[^】]*】/, '')
      .replace(/^(特集|独占|速報|緊急|徹底解説|分析|解説)\s*[:：]\s*/i, '')
      .replace(/€\s*[\d,.]+\s*[mkMK万億]?/g, '#')
      .replace(/[\s　・、。!！?？\(\)（）【】\[\]「」『』:：,.-]/g, '')
      .toLowerCase();

  const result: NewsItem[] = [];
  for (const item of items) {
    if (!item) continue;
    if (item.id && seenIds.has(item.id)) continue;
    const normHead = normalizeText(item.headline || '');
    const headKey = `${item.category || ''}|${item.relatedPlayerId || ''}|${normHead}`;
    const normHeadOnly = normHead ? `H|${normHead}` : '';
    const normBody = normalizeText(item.body || '');
    if (normHead && (seenHeadKeys.has(headKey) || seenHeadKeys.has(normHeadOnly))) {
      continue;
    }
    if (normBody.length >= 20 && seenBodies.has(normBody)) {
      continue;
    }
    const rawHead = item.headline || '';
    const actionTag =
      /(契約更新|契約延長|昇給約束達成)/.test(rawHead) ? 'renew' :
      /(契約満了.*通知|もう少しで満了退団)/.test(rawHead) ? 'exp_warn' :
      /(完全移籍|電撃フリー獲得|大型移籍決定|期限付き移籍|買取OP行使|獲得合意|移籍合意|ライバル移籍|プロ契約|トップ昇格)/.test(rawHead) ? 'sign' :
      /(契約解除|契約満了.*退団|退団決定|現役引退・退団|現役引退)/.test(rawHead) ? 'depart' :
      /(現役引退表明)/.test(rawHead) ? 'ret_ann' :
      /(移籍市場閉幕|移籍市場終了|移籍ウィンドウがクローズ)/.test(rawHead) ? 'window_close' :
      /(移籍市場特集|補強戦略|補強方針)/.test(rawHead) ? 'transfer_feature' :
      /(スカッド人数警告)/.test(rawHead) ? 'squad_min' :
      /(同時満了防止)/.test(rawHead) ? 'auto_ext' :
      /(解任警告|最後通告)/.test(rawHead) ? 'board_warn' :
      /(電撃解任|解任決定)/.test(rawHead) ? 'board_sack' :
      /(月次決算)/.test(rawHead) ? 'monthly_finance' :
      /(リーグフェーズ.*(進出|敗退))/.test(rawHead) ? 'lp_finish' :
      /(負傷離脱|全治)/.test(rawHead) ? 'injury' :
      /(戦線復帰|負傷復帰|復帰)/.test(rawHead) ? 'recovery' :
      /(アカデミー昇格)/.test(rawHead) ? 'youth_grad' :
      '';
    const itemMs = item.date ? Date.parse(item.date) : NaN;
    if (item.relatedPlayerId && actionTag && Number.isFinite(itemMs)) {
      const windowDays =
        actionTag === 'exp_warn' ? 180 :
        actionTag === 'ret_ann' ? 3650 :
        actionTag === 'renew' ? 30 :
        actionTag === 'sign' ? 30 :
        14;
      const dupAction = seenPlayerActionDates.some(
        x => x.playerId === item.relatedPlayerId && x.action === actionTag && Math.abs(x.ms - itemMs) <= windowDays * 86400000
      );
      if (dupAction) continue;
      seenPlayerActionDates.push({ playerId: item.relatedPlayerId, action: actionTag, ms: itemMs });
    } else if (actionTag === 'board_warn' && item.relatedClubId && Number.isFinite(itemMs)) {
      const dupWarn = seenPlayerActionDates.some(
        x => x.playerId === `club:${item.relatedClubId}` && x.action === 'board_warn' && Math.abs(x.ms - itemMs) <= 14 * 86400000
      );
      if (dupWarn) continue;
      seenPlayerActionDates.push({ playerId: `club:${item.relatedClubId}`, action: 'board_warn', ms: itemMs });
    } else if (
      ['window_close', 'transfer_feature', 'monthly_finance', 'squad_min', 'auto_ext', 'youth_grad', 'board_sack', 'lp_finish'].includes(actionTag) &&
      Number.isFinite(itemMs)
    ) {
      const windowDays = actionTag === 'window_close' ? 14 : actionTag === 'monthly_finance' ? 20 : 30;
      const scopeKey = `global:${actionTag}:${item.relatedClubId || 'all'}`;
      const dupGlobal = seenPlayerActionDates.some(
        x => x.playerId === scopeKey && x.action === actionTag && Math.abs(x.ms - itemMs) <= windowDays * 86400000
      );
      if (dupGlobal) continue;
      seenPlayerActionDates.push({ playerId: scopeKey, action: actionTag, ms: itemMs });
    }
    if (normHead.length >= 10 && Number.isFinite(itemMs)) {
      const prefix = normHead.slice(0, 14);
      const dupPrefix = seenClubCatHeads.some(
        x =>
          (x.clubId === (item.relatedClubId || '') || !x.clubId || !item.relatedClubId) &&
          x.prefix === prefix &&
          Math.abs(x.ms - itemMs) <= 45 * 86400000
      );
      if (dupPrefix) continue;
      seenClubCatHeads.push({ clubId: item.relatedClubId || '', category: item.category || '', prefix, ms: itemMs });
    }
    // Also collapse repeated identical club+player+category news within 60 days regardless of media outlet wording
    if (item.category === 'transfer' && Number.isFinite(itemMs)) {
      const isOffer = /(オファー|獲得関心|打診|正式アプローチ|移籍協議|クラブ間交渉)/.test(rawHead);
      const isDone = /(完全移籍|合意|獲得決定|フリー獲得|移籍決定)/.test(rawHead);
      if (isOffer || isDone) {
        const subTag = isDone ? 'tx_done' : 'tx_offer';
        const entityKey = item.relatedPlayerId || normHead.replace(/(正式|獲得|移籍|オファー|到来|提示|提出|打診|協議|報道|独占|速報|関心|注目|合意|決定|完了|完全|フリー|が|へ|に|の|を|と)/g, '').slice(0, 12);
        if (entityKey) {
          const dupTx = seenPlayerActionDates.some(
            x => x.playerId === entityKey && x.action === subTag && Math.abs(x.ms - itemMs) <= 60 * 86400000
          );
          if (dupTx) continue;
          seenPlayerActionDates.push({ playerId: entityKey, action: subTag, ms: itemMs });
        }
      }
    }
    if (item.id) seenIds.add(item.id);
    if (normHead) {
      seenHeadKeys.add(headKey);
      seenHeadKeys.add(normHeadOnly);
    }
    if (normBody.length >= 20) {
      seenBodies.add(normBody);
    }
    result.push(item);
  }
  return result;
}

// Hide foreign domestic-cup chatter unrelated to the user's club/country (e.g., Emperor's Cup for La Liga clubs)
export function isNewsRelevantToUserClub(item: NewsItem, userClub: Club | null | undefined): boolean {
  if (!item || !userClub) return true;
  if (item.relatedClubId && item.relatedClubId === userClub.id) return true;
  const text = `${item.headline || ''} ${item.body || ''}`;
  const isUserJapanese =
    userClub.country === '日本' ||
    ['j1-league', 'j2-league', 'j3-league'].includes(userClub.league);
  if (!isUserJapanese) {
    if (/(天皇杯|ルヴァンカップ|ルヴァン杯|YBCルヴァン|J1リーグ|J2リーグ|J3リーグ|明治安田J)/.test(text)) {
      return false;
    }
  }
  return true;
}

// Purge departed/retired/expired/non-member players from a TeamTactics object (starters, bench, reserves)
function purgeDepartedPlayersFromTactics(
  tactics: TeamTactics | undefined,
  clubId: string,
  clubPlayerIds: string[],
  players: Record<string, Player>
): TeamTactics | undefined {
  if (!tactics || !tactics.lineup) return tactics;
  const memberSet = new Set(clubPlayerIds);
  const isEligible = (id: string | undefined): boolean => {
    if (!id || !memberSet.has(id)) return false;
    const p = players[id];
    return Boolean(p && p.clubId === clubId && !p.isRetired);
  };

  const nextStarters = (tactics.lineup.starters || []).map(s => ({ ...s }));
  let nextBench = (tactics.lineup.bench || []).filter(isEligible);
  let nextReserves = (tactics.lineup.reserves || []).filter(isEligible);
  const usedIds = new Set<string>(nextStarters.map(s => s.playerId).filter(isEligible));

  const pickReplacement = (slotPos: Player['position']): string => {
    const candidates = [
      ...nextBench.filter(id => !usedIds.has(id)),
      ...nextReserves.filter(id => !usedIds.has(id)),
      ...clubPlayerIds.filter(id => !usedIds.has(id) && isEligible(id))
    ];
    const exactMatch = candidates.find(id => players[id]?.position === slotPos);
    const chosen = exactMatch || candidates.sort((a, b) => (players[b]?.ovr || 0) - (players[a]?.ovr || 0))[0] || '';
    if (chosen) {
      usedIds.add(chosen);
      nextBench = nextBench.filter(id => id !== chosen);
      nextReserves = nextReserves.filter(id => id !== chosen);
    }
    return chosen;
  };

  let changed =
    nextBench.length !== (tactics.lineup.bench || []).length ||
    nextReserves.length !== (tactics.lineup.reserves || []).length;

  for (let i = 0; i < nextStarters.length; i++) {
    const sid = nextStarters[i].playerId;
    if (!isEligible(sid)) {
      changed = true;
      nextStarters[i].playerId = pickReplacement(nextStarters[i].position);
    }
  }

  // Deduplicate bench and reserves against starters and each other
  const starterSet = new Set(nextStarters.map(s => s.playerId).filter(Boolean));
  const seenBench = new Set<string>();
  nextBench = nextBench.filter(id => {
    if (starterSet.has(id) || seenBench.has(id)) {
      changed = true;
      return false;
    }
    seenBench.add(id);
    return true;
  });
  const seenRes = new Set<string>();
  nextReserves = nextReserves.filter(id => {
    if (starterSet.has(id) || seenBench.has(id) || seenRes.has(id)) {
      changed = true;
      return false;
    }
    seenRes.add(id);
    return true;
  });

  if (!changed) return tactics;
  return {
    ...tactics,
    lineup: {
      starters: nextStarters,
      bench: nextBench,
      reserves: nextReserves
    }
  };
}

// Get competition category for isolated disciplinary suspensions
export function getCompetitionCategory(competition: string): CompetitionCategory {
  if (competition === 'pre-season' || competition === 'preseason') return 'preseason';
  if (
    competition.startsWith('nt_') ||
    [
      'world_cup',
      'world_cup_qualifiers',
      'euro',
      'euro_qualifiers',
      'nations_league',
      'asian_cup',
      'asian_cup_qualifiers',
      'afcon',
      'afcon_qualifiers',
      'copa_america',
      'gold_cup',
      'gold_cup_qualifiers',
      'ofc_nations_cup',
      'international_friendly',
    ].includes(competition)
  ) {
    return 'national_team';
  }
  if (competition === 'ucl') return 'ucl';
  if (competition === 'uel') return 'uel';
  if (competition === 'uecl') return 'uecl';
  if (
    competition.includes('cup') ||
    ['copa-del-rey', 'coppa-italia', 'dfb-pokal', 'coupe-de-france', 'super-cup', 'levain-cup', 'emperors-cup', 'turkey-cup', 'taca-de-portugal', 'knvb-beker', 'belgian-cup'].includes(competition)
  ) {
    return 'domestic_cup';
  }
  return 'league';
}

// Format ISO date to display string YYYY年M月D日
export function formatDateJP(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  return `${y}年${parseInt(m, 10)}月${parseInt(d, 10)}日`;
}

export function parseIsoDayNumber(dateStr: string): number {
  if (!dateStr || dateStr.length < 10) return NaN;
  const y =
    (dateStr.charCodeAt(0) - 48) * 1000 +
    (dateStr.charCodeAt(1) - 48) * 100 +
    (dateStr.charCodeAt(2) - 48) * 10 +
    (dateStr.charCodeAt(3) - 48);
  const m = (dateStr.charCodeAt(5) - 48) * 10 + (dateStr.charCodeAt(6) - 48);
  const d = (dateStr.charCodeAt(8) - 48) * 10 + (dateStr.charCodeAt(9) - 48);
  if (y < 1900 || m < 1 || m > 12 || d < 1 || d > 31) return NaN;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function formatDayNumber(dayNum: number): string {
  const dt = new Date(dayNum * 86400000);
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth() + 1;
  const d = dt.getUTCDate();
  return `${y}-${m < 10 ? '0' : ''}${m}-${d < 10 ? '0' : ''}${d}`;
}

// Add days to ISO date string
export function addDays(dateStr: string, days: number): string {
  const dayNum = parseIsoDayNumber(dateStr);
  if (Number.isNaN(dayNum)) {
    const d = new Date(dateStr);
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  }
  return formatDayNumber(dayNum + days);
}

export function daysBetweenDates(fromDateStr: string, toDateStr: string): number {
  const fromDay = parseIsoDayNumber(fromDateStr);
  const toDay = parseIsoDayNumber(toDateStr);
  if (Number.isNaN(fromDay) || Number.isNaN(toDay)) return 99;
  return toDay - fromDay;
}

export function calculateDailyFatigueRecovery(
  player: Player,
  options: {
    hasMatchToday: boolean;
    trainingFocus: GameWorldState['trainingFocus'];
    currentDate: string;
    recoveryRateSetting?: 'slow' | 'normal' | 'fast';
  }
): number {
  const { hasMatchToday, trainingFocus, currentDate, recoveryRateSetting } = options;
  const stamina = player.stamina ?? Math.round((player.physical || 75) * 0.92 + 6);
  const physical = player.physical || 75;
  const age = player.age || 25;
  const settingMult =
    recoveryRateSetting === 'slow' ? 0.72 : recoveryRateSetting === 'fast' ? 1.35 : 1.0;

  if (hasMatchToday) {
    // Matchday light activation only
    const matchdayRec = (1.0 + (stamina - 75) * 0.02 + (age <= 25 ? 0.4 : age >= 33 ? -0.4 : 0)) * settingMult;
    return Math.max(0.5, Math.min(4, Math.round(matchdayRec * 10) / 10));
  }

  // Monotonically accelerating recovery curve (days 1..7 post-match)
  // After 25..30 drain (70..75% stamina): 4-day match interval -> ~85%, 7-day match interval -> 100%
  const restDays = player.lastMatchDate ? daysBetweenDates(player.lastMatchDate, currentDate) : 7;
  const DAILY_BASE_CURVE = [4.0, 4.4, 4.8, 5.3, 6.0, 6.8, 7.6];
  const curveIdx = Math.max(0, Math.min(DAILY_BASE_CURVE.length - 1, restDays - 1));

  const focusMult =
    trainingFocus === '休養指示'
      ? 1.50
      : trainingFocus === 'コンディション回復'
        ? 1.30
        : trainingFocus === '軽めの練習'
          ? 1.15
          : trainingFocus === '守備戦術・プレス'
            ? 0.88
            : 1.0;

  const ageDelta = age <= 22 ? 0.04 : age <= 28 ? 0.02 : age <= 32 ? -0.02 : -0.05;
  const indivScale = Math.max(
    0.85,
    Math.min(1.15, 1 + (stamina - 75) * 0.004 + (physical - 75) * 0.002 + ageDelta)
  );

  // Physiological rebound when heavily fatigued (e.g. stamina <= 70% / fatigue > 30) so players recover meaningfully faster than +3/day
  const currentFatigue = Math.max(0, Math.min(100, player.fatigue || 0));
  const deepFatigueRebound = currentFatigue > 30
    ? 1 + Math.min(0.65, (currentFatigue - 30) * 0.025)
    : 1.0;

  let baseRecovery = DAILY_BASE_CURVE[curveIdx] * focusMult * indivScale * deepFatigueRebound;

  const recentMatches6d = (player.recentMatchDates || []).filter(d => {
    const diff = daysBetweenDates(d, currentDate);
    return diff >= 0 && diff <= 6;
  }).length;
  if (recentMatches6d >= 2) {
    baseRecovery *= 0.90;
  }

  baseRecovery *= settingMult;

  return Math.max(0.5, Math.min(18, Math.round(baseRecovery * 10) / 10));
}

// Accurate age calculation based on birth date string and current game date (Requirement 9)
export function calculateAge(birthDateStr: string, currentDateStr: string): number {
  if (!birthDateStr || birthDateStr.length < 10 || !currentDateStr || currentDateStr.length < 10) return 25;
  const bYear =
    (birthDateStr.charCodeAt(0) - 48) * 1000 +
    (birthDateStr.charCodeAt(1) - 48) * 100 +
    (birthDateStr.charCodeAt(2) - 48) * 10 +
    (birthDateStr.charCodeAt(3) - 48);
  const bMonth = (birthDateStr.charCodeAt(5) - 48) * 10 + (birthDateStr.charCodeAt(6) - 48);
  const bDay = (birthDateStr.charCodeAt(8) - 48) * 10 + (birthDateStr.charCodeAt(9) - 48);
  const cYear =
    (currentDateStr.charCodeAt(0) - 48) * 1000 +
    (currentDateStr.charCodeAt(1) - 48) * 100 +
    (currentDateStr.charCodeAt(2) - 48) * 10 +
    (currentDateStr.charCodeAt(3) - 48);
  const cMonth = (currentDateStr.charCodeAt(5) - 48) * 10 + (currentDateStr.charCodeAt(6) - 48);
  const cDay = (currentDateStr.charCodeAt(8) - 48) * 10 + (currentDateStr.charCodeAt(9) - 48);
  if (!(bYear > 1900 && bMonth >= 1 && bMonth <= 12 && bDay >= 1 && cYear > 1900 && cMonth >= 1 && cMonth <= 12 && cDay >= 1)) return 25;
  let age = cYear - bYear;
  if (cMonth < bMonth || (cMonth === bMonth && cDay < bDay)) {
    age--;
  }
  return Math.max(15, age);
}

// Check if a date falls within transfer windows (Summer: July 1 - Aug 31, Winter: Jan 1 - Jan 31)
export function isTransferWindow(dateStr: string): boolean {
  if (!dateStr || dateStr.length < 7) return false;
  const month = (dateStr.charCodeAt(5) - 48) * 10 + (dateStr.charCodeAt(6) - 48);
  return month === 7 || month === 8 || month === 1;
}

export function getDaysUntilDeadline(dateStr: string): number {
  if (!dateStr || dateStr.length < 10) return 0;
  const year = dateStr.slice(0, 4);
  const month = (dateStr.charCodeAt(5) - 48) * 10 + (dateStr.charCodeAt(6) - 48);

  if (month === 7 || month === 8) {
    return Math.max(0, daysBetweenDates(dateStr, `${year}-08-31`));
  }
  if (month === 1) {
    return Math.max(0, daysBetweenDates(dateStr, `${year}-01-31`));
  }
  return 0;
}

export interface FastForwardLogItem {
  date: string;
  type: 'match' | 'training' | 'injury' | 'recovery' | 'window' | 'info';
  message: string;
}

export interface DayProgressionResult {
  updatedState: GameWorldState;
  stoppedReason?: string;
  hasUserMatchToday?: boolean;
  userMatchFixture?: MatchFixture;
  userSimulatedFixture?: MatchFixture;
  periodSummary?: PeriodSummary;
  dayEvents?: FastForwardLogItem[];
}

export const STANDINGS_LEAGUES: LeagueKey[] = [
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
  'j1-league',
  'j2-league',
  'j3-league'
];

export interface MatchOutcome {
  winnerClubId?: string;
  resultType: 'home_win' | 'away_win' | 'draw' | 'pk_home_win' | 'pk_away_win';
  isDraw: boolean;
  homePointsDelta: number;
  awayPointsDelta: number;
}

export function determineMatchOutcome(fixture: {
  homeClubId: string;
  awayClubId: string;
  homeScore?: number;
  awayScore?: number;
  penaltyShootout?: PenaltyShootoutResult;
}): MatchOutcome {
  const homeScore = fixture.homeScore ?? 0;
  const awayScore = fixture.awayScore ?? 0;

  if (homeScore > awayScore) {
    return {
      winnerClubId: fixture.homeClubId,
      resultType: 'home_win',
      isDraw: false,
      homePointsDelta: 3,
      awayPointsDelta: 0
    };
  } else if (awayScore > homeScore) {
    return {
      winnerClubId: fixture.awayClubId,
      resultType: 'away_win',
      isDraw: false,
      homePointsDelta: 0,
      awayPointsDelta: 3
    };
  } else {
    if (fixture.penaltyShootout) {
      const pkHome = fixture.penaltyShootout.homeScore ?? 0;
      const pkAway = fixture.penaltyShootout.awayScore ?? 0;
      const pkWinner = fixture.penaltyShootout.winnerClubId || (pkHome > pkAway ? fixture.homeClubId : fixture.awayClubId);
      const isPkHome = pkWinner === fixture.homeClubId;
      return {
        winnerClubId: pkWinner,
        resultType: isPkHome ? 'pk_home_win' : 'pk_away_win',
        isDraw: false,
        homePointsDelta: isPkHome ? 3 : 0,
        awayPointsDelta: isPkHome ? 0 : 3
      };
    }
    return {
      winnerClubId: undefined,
      resultType: 'draw',
      isDraw: true,
      homePointsDelta: 1,
      awayPointsDelta: 1
    };
  }
}

export function compactFinishedFixture(
  f: MatchFixture,
  preserveUserDetails: boolean,
  stripRatings: boolean = false
): MatchFixture {
  if (preserveUserDetails && !stripRatings) {
    if (f.stats?.liveRatingsByMinute) {
      const { liveRatingsByMinute: _ignored, ...restStats } = f.stats;
      return { ...f, stats: restStats };
    }
    return f;
  }

  let compactEvents = f.events;
  if (Array.isArray(f.events) && f.events.length > 0) {
    if (stripRatings) {
      compactEvents = f.events
        .filter(e =>
          preserveUserDetails
            ? (e.type === 'goal' || e.type === 'penalty' || e.type === 'yellow_card' || e.type === 'red_card' || e.type === 'second_yellow')
            : (e.type === 'goal' || e.type === 'penalty' || e.type === 'red_card' || e.type === 'second_yellow')
        )
        .map(e => ({
          minute: e.minute,
          type: e.type,
          clubId: e.clubId,
          playerId: e.playerId,
          playerName: e.playerName,
          ...(e.assistPlayerId ? { assistPlayerId: e.assistPlayerId, assistPlayerName: e.assistPlayerName } : {}),
          description: ''
        }));
    } else {
      // Active-season non-user AI match: preserve key stat/integrity events (goals, penalties, cards) and drop 40+ verbose play-by-play entries
      compactEvents = f.events
        .filter(
          e =>
            e.type === 'goal' ||
            e.type === 'penalty' ||
            e.type === 'yellow_card' ||
            e.type === 'red_card' ||
            e.type === 'second_yellow'
        )
        .map(e => ({
          minute: e.minute,
          type: e.type,
          clubId: e.clubId,
          playerId: e.playerId,
          playerName: e.playerName,
          ...(e.assistPlayerId ? { assistPlayerId: e.assistPlayerId, assistPlayerName: e.assistPlayerName } : {}),
          description: ''
        }));
    }
  }

  let compactStats = f.stats;
  if (stripRatings) {
    compactStats = undefined;
  } else if (f.stats) {
    // Preserve homeScore, awayScore, and playerRatings (required by REPAIR_SAVE_DATA_INTEGRITY) while omitting bulky match analytics on AI matches
    compactStats = {
      homeScore: f.stats.homeScore,
      awayScore: f.stats.awayScore,
      playerRatings: f.stats.playerRatings
    };
  }

  return {
    ...f,
    events: compactEvents,
    stats: compactStats
  };
}

interface MatchApplyBatchContext {
  state: GameWorldState;
  fixtures: MatchFixture[];
  fixtureIndexById: Map<string, number>;
  processedMatchIdSet: Set<string>;
  processedMatchIds: string[];
  players: Record<string, Player>;
  suspendedIdsByClub: Map<string, Set<string>>;
  news: NewsItem[];
  clubTitlesHistory: NonNullable<GameWorldState['clubTitlesHistory']>;
  tournaments: GameWorldState['tournaments'];
  manager: GameWorldState['manager'];
  boardConfidence: number;
  fanApproval: number;
  consecutiveLosses: number;
  consecutiveWinless: number;
  boardConfidenceStage: NonNullable<GameWorldState['boardConfidenceStage']>;
  auditLog: NonNullable<GameWorldState['boardConfidenceAuditLog']>;
  processedBcIds: string[];
  processedBcSet: Set<string>;
  rollingLog: Array<{ date: string; delta: number }>;
  warningMatches: number;
  warningIssued: boolean;
  dismissedClubsBySeason: Record<string, string[]>;
  isSacked: boolean;
  touchedLeague: boolean;
  touchedLeagues: Set<LeagueKey>;
  touchedUefa: boolean;
  touchedDomesticCup: boolean;
  touchedPreSeason: boolean;
  userPreSeasonFixtures: MatchFixture[];
}

function createMatchApplyBatchContext(state: GameWorldState): MatchApplyBatchContext {
  const fixtures = [...(state.fixtures || [])];
  const fixtureIndexById = new Map<string, number>();
  for (let i = 0; i < fixtures.length; i++) {
    const fx = fixtures[i];
    if (fx?.id) fixtureIndexById.set(fx.id, i);
  }
  const processedMatchIds = [...(state.processedMatchIds || [])];
  const processedMatchIdSet = new Set(processedMatchIds);
  const players = { ...state.players };
  const suspendedIdsByClub = new Map<string, Set<string>>();
  for (const pid in players) {
    const p = players[pid];
    if (!p?.suspension) continue;
    const hasScoped = p.suspension.competitionSuspensions
      ? Object.values(p.suspension.competitionSuspensions).some(v => (v || 0) > 0)
      : false;
    if (p.suspension.isSuspended || (p.suspension.matchesRemaining || 0) > 0 || hasScoped) {
      let set = suspendedIdsByClub.get(p.clubId);
      if (!set) {
        set = new Set<string>();
        suspendedIdsByClub.set(p.clubId, set);
      }
      set.add(pid);
    }
  }

  const processedBcIds = [...(state.processedBoardConfidenceMatchIds || [])];

  return {
    state,
    fixtures,
    fixtureIndexById,
    processedMatchIdSet,
    processedMatchIds,
    players,
    suspendedIdsByClub,
    news: [...(state.news || [])],
    clubTitlesHistory: { ...(state.clubTitlesHistory || {}) },
    tournaments: state.tournaments ? { ...state.tournaments } : undefined,
    manager: { ...state.manager },
    boardConfidence: state.boardConfidence,
    fanApproval: state.fanApproval,
    consecutiveLosses: state.consecutiveLosses,
    consecutiveWinless: state.consecutiveWinless || 0,
    boardConfidenceStage: state.boardConfidenceStage || getBoardConfidenceStage(state.boardConfidence, state.isSacked),
    auditLog: [...(state.boardConfidenceAuditLog || [])],
    processedBcIds,
    processedBcSet: new Set(processedBcIds),
    rollingLog: [...(state.boardConfidenceRollingLog || [])],
    warningMatches: state.boardWarningMatchCount || 0,
    warningIssued: Boolean(state.boardWarningIssued),
    dismissedClubsBySeason: { ...(state.dismissedClubsBySeason || {}) },
    isSacked: state.isSacked,
    touchedLeague: false,
    touchedLeagues: new Set<LeagueKey>(),
    touchedUefa: false,
    touchedDomesticCup: false,
    touchedPreSeason: false,
    userPreSeasonFixtures: []
  };
}

function applyMatchResultWithContext(
  ctx: MatchApplyBatchContext,
  fixture: MatchFixture,
  updatedPlayers?: Record<string, Player>
): void {
  if (!fixture || !fixture.id) return;
  if (ctx.processedMatchIdSet.has(fixture.id)) return;
  if (!ctx.state.clubs?.[fixture.homeClubId] || !ctx.state.clubs?.[fixture.awayClubId]) {
    ctx.processedMatchIdSet.add(fixture.id);
    ctx.processedMatchIds.push(fixture.id);
    return;
  }

  const homeScore = fixture.homeScore ?? 0;
  const awayScore = fixture.awayScore ?? 0;
  const existingIdx = ctx.fixtureIndexById.get(fixture.id);
  const existingFixture = existingIdx !== undefined ? ctx.fixtures[existingIdx] : undefined;

  if (
    existingFixture &&
    existingFixture.status === 'finished' &&
    existingFixture.isResultApplied &&
    existingFixture.homeScore === homeScore &&
    existingFixture.awayScore === awayScore
  ) {
    ctx.processedMatchIdSet.add(fixture.id);
    ctx.processedMatchIds.push(fixture.id);
    return;
  }

  ctx.processedMatchIdSet.add(fixture.id);
  ctx.processedMatchIds.push(fixture.id);

  const outcome = determineMatchOutcome({
    homeClubId: fixture.homeClubId,
    awayClubId: fixture.awayClubId,
    homeScore,
    awayScore,
    penaltyShootout: fixture.penaltyShootout
  });

  const isUserMatch = Boolean(
    fixture.isUserMatch ||
    (ctx.state.userClubId && (fixture.homeClubId === ctx.state.userClubId || fixture.awayClubId === ctx.state.userClubId))
  );

  const rawFinalFixture: MatchFixture = {
    ...fixture,
    status: 'finished',
    homeScore,
    awayScore,
    winnerClubId: outcome.winnerClubId,
    resultType: outcome.resultType,
    isResultApplied: true
  };
  const finalFixture = compactFinishedFixture(rawFinalFixture, isUserMatch, false);

  if (existingIdx !== undefined) {
    ctx.fixtures[existingIdx] = finalFixture;
  } else {
    ctx.fixtureIndexById.set(finalFixture.id, ctx.fixtures.length);
    ctx.fixtures.push(finalFixture);
  }

  if (STANDINGS_LEAGUES.includes(finalFixture.competition as LeagueKey)) {
    ctx.touchedLeague = true;
    ctx.touchedLeagues.add(finalFixture.competition as LeagueKey);
  }

  const isPreseasonMatch = finalFixture.competition === 'pre-season' || finalFixture.competitionType === 'preseason';
  const isNationalMatch = Boolean(finalFixture.isNationalTeamMatch || finalFixture.competitionType === 'international');

  if (updatedPlayers) {
    for (const pid in updatedPlayers) {
      const pObj = updatedPlayers[pid];
      if (!pObj) continue;
      ctx.players[pid] = pObj;
      if (pObj.suspension?.isSuspended || (pObj.suspension?.matchesRemaining || 0) > 0) {
        let set = ctx.suspendedIdsByClub.get(pObj.clubId);
        if (!set) {
          set = new Set<string>();
          ctx.suspendedIdsByClub.set(pObj.clubId, set);
        }
        set.add(pid);
      }
    }
  }

  if (finalFixture.events && !isNationalMatch) {
    for (const e of finalFixture.events) {
      if (e.playerId && ctx.players[e.playerId]) {
        const pObj = { ...ctx.players[e.playerId] };
        if (isPreseasonMatch) {
          pObj.preseasonStats = pObj.preseasonStats
            ? { ...pObj.preseasonStats }
            : { appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0, saves: 0, goalsConceded: 0 };
          if (e.type === 'yellow_card') pObj.preseasonStats.yellowCards += 1;
          else if (e.type === 'red_card' || e.type === 'second_yellow') pObj.preseasonStats.redCards += 1;
        } else {
          pObj.stats = { ...pObj.stats };
          if (e.type === 'yellow_card') pObj.stats.yellowCards += 1;
          else if (e.type === 'red_card' || e.type === 'second_yellow') pObj.stats.redCards += 1;
        }
        ctx.players[e.playerId] = pObj;
      }
    }
  }

  if (!isPreseasonMatch && !isNationalMatch) {
    const newlyCardedPlayerIds = new Set(
      (finalFixture.events || [])
        .filter(e => e.type === 'red_card' || e.type === 'second_yellow')
        .map(e => e.playerId)
    );
    const matchCategory = getCompetitionCategory(finalFixture.competition);
    for (const teamId of [finalFixture.homeClubId, finalFixture.awayClubId]) {
      const suspIds = ctx.suspendedIdsByClub.get(teamId);
      if (!suspIds || suspIds.size === 0) continue;
      for (const pid of Array.from(suspIds)) {
        const origPlayer = ctx.players[pid];
        if (!origPlayer || origPlayer.clubId !== teamId || !origPlayer.suspension || newlyCardedPlayerIds.has(pid)) continue;
        const processedIds = origPlayer.suspension.processedMatchIds || [];
        if (processedIds.includes(finalFixture.id)) continue;

        const susp = {
          ...origPlayer.suspension,
          competitionSuspensions: origPlayer.suspension.competitionSuspensions
            ? { ...origPlayer.suspension.competitionSuspensions }
            : undefined,
          processedMatchIds: [...processedIds],
        };

        let servedThisMatch = false;
        if (susp.competitionSuspensions && susp.competitionSuspensions[matchCategory] !== undefined) {
          const curScoped = susp.competitionSuspensions[matchCategory] || 0;
          if (curScoped > 0) {
            susp.competitionSuspensions[matchCategory] = Math.max(0, curScoped - 1);
            servedThisMatch = true;
          }
        } else if (susp.isSuspended && (!susp.competitionCategory || susp.competitionCategory === matchCategory)) {
          if (susp.matchesRemaining > 0) {
            susp.matchesRemaining = Math.max(0, susp.matchesRemaining - 1);
            servedThisMatch = true;
          }
        }

        if (servedThisMatch) {
          susp.processedMatchIds.push(finalFixture.id);
          if (susp.processedMatchIds.length > 40) {
            susp.processedMatchIds = susp.processedMatchIds.slice(-40);
          }
          if (susp.competitionSuspensions) {
            const activeCats = Object.entries(susp.competitionSuspensions).filter(
              ([cat, rem]) => cat !== 'preseason' && (rem || 0) > 0,
            );
            if (activeCats.length > 0) {
              susp.matchesRemaining = Math.max(...activeCats.map(([, rem]) => rem || 0));
              susp.competitionCategory = activeCats[0][0] as CompetitionCategory;
              susp.isSuspended = true;
            } else {
              susp.matchesRemaining = 0;
              susp.isSuspended = false;
              susp.reason = undefined;
              susp.competitionCategory = undefined;
              suspIds.delete(pid);
            }
          } else if (susp.matchesRemaining <= 0) {
            susp.matchesRemaining = 0;
            susp.isSuspended = false;
            susp.reason = undefined;
            susp.competitionCategory = undefined;
            suspIds.delete(pid);
          }

          const updatedP: Player = { ...origPlayer, suspension: susp };
          if (!susp.isSuspended && updatedP.squadStatus === 'OUT_OF_SQUAD') {
            updatedP.squadStatus = 'RESERVE';
          }
          ctx.players[pid] = updatedP;
        }
      }
    }
  }

  const isEuroComp = ['ucl', 'uel', 'uecl'].includes(finalFixture.competition);
  const isKnockout =
    isEuroComp ||
    finalFixture.competition.includes('cup') ||
    ['copa-del-rey', 'coppa-italia', 'dfb-pokal', 'coupe-de-france'].includes(finalFixture.competition);
  if (isEuroComp) ctx.touchedUefa = true;
  else if (isKnockout) ctx.touchedDomesticCup = true;
  if (finalFixture.competition === 'pre-season') {
    ctx.touchedPreSeason = true;
    if (finalFixture.isUserMatch) ctx.userPreSeasonFixtures.push(finalFixture);
  }

  const isLeg1Fixture = finalFixture.leg === 1 || finalFixture.round?.includes('Leg 1') || finalFixture.round?.includes('第1戦');
  const getBaseRoundKey = (roundStr?: string) =>
    (roundStr || '').replace(/\s*Leg\s*[12]/i, '').replace(/\s*第[12]戦/g, '').trim();

  if (isLeg1Fixture) {
    const baseRound = getBaseRoundKey(finalFixture.round);
    let leg2Idx = ctx.fixtures.findIndex(f =>
      f.competition === finalFixture.competition &&
      (!f.seasonId || !finalFixture.seasonId || f.seasonId === finalFixture.seasonId) &&
      (!baseRound || getBaseRoundKey(f.round) === baseRound) &&
      (f.leg === 2 || f.round?.includes('Leg 2') || f.round?.includes('第2戦')) &&
      f.homeClubId === finalFixture.awayClubId && f.awayClubId === finalFixture.homeClubId
    );
    if (leg2Idx === -1) {
      const leg1MatchIndex = finalFixture.id.match(/_m(\d+)_/)?.[1];
      leg2Idx = ctx.fixtures.findIndex(f =>
        f.competition === finalFixture.competition &&
        (!f.seasonId || !finalFixture.seasonId || f.seasonId === finalFixture.seasonId) &&
        (!baseRound || getBaseRoundKey(f.round) === baseRound) &&
        (f.leg === 2 || f.round?.includes('Leg 2') || f.round?.includes('第2戦')) &&
        (!leg1MatchIndex || f.id.includes(`_m${leg1MatchIndex}_`)) &&
        (!f.homeClubId || f.homeClubId === 'tbd' || f.homeClubId === finalFixture.awayClubId)
      );
      if (leg2Idx !== -1) {
        ctx.fixtures[leg2Idx] = {
          ...ctx.fixtures[leg2Idx],
          homeClubId: finalFixture.awayClubId,
          awayClubId: finalFixture.homeClubId,
          leg: 2,
          isUserMatch: Boolean(
            ctx.state.userClubId &&
            (finalFixture.awayClubId === ctx.state.userClubId || finalFixture.homeClubId === ctx.state.userClubId)
          )
        };
      }
    }
    if (leg2Idx !== -1) {
      ctx.fixtures[leg2Idx] = {
        ...ctx.fixtures[leg2Idx],
        leg1Score: { homeScore: finalFixture.homeScore ?? 0, awayScore: finalFixture.awayScore ?? 0 }
      };
    }
    if (isUserMatch) {
      ctx.news.unshift({
        id: `news_leg1_${Date.now()}_${finalFixture.id}`,
        date: finalFixture.date || ctx.state.currentDate,
        headline: `【第1戦終了】${finalFixture.competitionName} ${finalFixture.homeScore} - ${finalFixture.awayScore} で決着`,
        body: `${finalFixture.competitionName}の第1戦は${finalFixture.homeScore}-${finalFixture.awayScore}のスコアで終了。勝負の行方はホーム＆アウェーの第2戦へ持ち越されました。`,
        category: 'tournament',
        relatedClubId: finalFixture.homeClubId,
        importance: 'medium'
      });
    }
  } else if (isKnockout && finalFixture.homeScore !== undefined && finalFixture.awayScore !== undefined) {
    let winnerId: string;
    let loserId: string;
    const deterministicTieWinner = (aId: string, bId: string) => {
      const repA = ctx.state.clubs[aId]?.reputation || 60;
      const repB = ctx.state.clubs[bId]?.reputation || 60;
      if (repA !== repB) return repA > repB ? aId : bId;
      return `${aId}_${finalFixture.id}`.length % 2 === 0 ? aId : bId;
    };

    if (finalFixture.leg === 2 || finalFixture.round?.includes('Leg 2') || finalFixture.round?.includes('第2戦')) {
      const homeLeg1 = finalFixture.leg1Score ? (finalFixture.leg1Score.awayScore ?? finalFixture.leg1Score.away ?? 0) : 0;
      const awayLeg1 = finalFixture.leg1Score ? (finalFixture.leg1Score.homeScore ?? finalFixture.leg1Score.home ?? 0) : 0;
      const totalHome = homeLeg1 + finalFixture.homeScore;
      const totalAway = awayLeg1 + finalFixture.awayScore;
      finalFixture.aggregateScore = { homeScore: totalHome, awayScore: totalAway };
      if (finalFixture.penaltyShootout) {
        winnerId = finalFixture.penaltyShootout.winnerClubId || (finalFixture.penaltyShootout.homeScore > finalFixture.penaltyShootout.awayScore ? finalFixture.homeClubId : finalFixture.awayClubId);
      } else if (totalHome > totalAway) {
        winnerId = finalFixture.homeClubId;
      } else if (totalAway > totalHome) {
        winnerId = finalFixture.awayClubId;
      } else {
        winnerId = deterministicTieWinner(finalFixture.homeClubId, finalFixture.awayClubId);
      }
      loserId = winnerId === finalFixture.homeClubId ? finalFixture.awayClubId : finalFixture.homeClubId;
    } else {
      if (finalFixture.homeScore > finalFixture.awayScore) {
        winnerId = finalFixture.homeClubId;
        loserId = finalFixture.awayClubId;
      } else if (finalFixture.awayScore > finalFixture.homeScore) {
        winnerId = finalFixture.awayClubId;
        loserId = finalFixture.homeClubId;
      } else if (finalFixture.penaltyShootout) {
        winnerId = finalFixture.penaltyShootout.winnerClubId || (finalFixture.penaltyShootout.homeScore > finalFixture.penaltyShootout.awayScore ? finalFixture.homeClubId : finalFixture.awayClubId);
        loserId = winnerId === finalFixture.homeClubId ? finalFixture.awayClubId : finalFixture.homeClubId;
      } else {
        winnerId = deterministicTieWinner(finalFixture.homeClubId, finalFixture.awayClubId);
        loserId = winnerId === finalFixture.homeClubId ? finalFixture.awayClubId : finalFixture.homeClubId;
      }
    }

    const winnerClub = ctx.state.clubs[winnerId];
    const loserClub = ctx.state.clubs[loserId];
    const roundLower = (finalFixture.round || '').toLowerCase();
    const compLower = (finalFixture.competitionName || '').toLowerCase();
    const isSemiOrQuarter = roundLower.includes('semi') ||
                           roundLower.includes('quarter') ||
                           roundLower.includes('play-off') ||
                           roundLower.includes('playoff') ||
                           finalFixture.round?.includes('準') ||
                           finalFixture.round?.includes('プレーオフ') ||
                           compLower.includes('準') ||
                           compLower.includes('プレーオフ');

    const isFinal = !isSemiOrQuarter && Boolean(
      finalFixture.isFinal ||
      roundLower === 'final' ||
      finalFixture.round === '決勝' ||
      (finalFixture.competitionName && finalFixture.competitionName.endsWith('決勝') && !finalFixture.competitionName.includes('準'))
    );
    const isUserInvolved = winnerId === ctx.state.userClubId || loserId === ctx.state.userClubId;
    const isWinnerUser = winnerId === ctx.state.userClubId;

    if (isFinal) {
      const seasonYear = parseInt(ctx.state.season?.split('/')[0], 10) || 2026;
      const winnerTitles = ctx.clubTitlesHistory[winnerId] ? [...ctx.clubTitlesHistory[winnerId]] : [];
      winnerTitles.push({
        year: seasonYear,
        competitionName: finalFixture.competitionName,
        category: getCompetitionCategory(finalFixture.competition)
      });
      ctx.clubTitlesHistory[winnerId] = winnerTitles;

      finalFixture.winnerClubId = winnerId;
      if (ctx.tournaments) {
        const existingTour = (ctx.tournaments as any)[finalFixture.competition] || {
          id: finalFixture.competition,
          name: finalFixture.competitionName || finalFixture.competition
        };
        (ctx.tournaments as any)[finalFixture.competition] = {
          ...existingTour,
          championClubId: winnerId,
          runnerUpClubId: loserId,
          status: 'completed'
        };
      }

      if (isWinnerUser) {
        ctx.manager.careerTrophies = (ctx.manager.careerTrophies || 0) + 1;
      }

      ctx.news.unshift({
        id: `news_champ_${Date.now()}_${finalFixture.id}`,
        date: finalFixture.date || ctx.state.currentDate,
        headline: isWinnerUser
          ? `【歓喜の戴冠・タイトル獲得！】${winnerClub?.name}、${finalFixture.competitionName}制覇を達成！`
          : `【大会制覇！】${winnerClub?.name}が${loserClub?.name}を破り、${finalFixture.competitionName}優勝！`,
        body: `栄光のカップ戦決勝。激戦の末に${winnerClub?.name}が${loserClub?.name}を下し、見事に${finalFixture.competitionName}のトロフィーを掲げました！${winnerClub?.name}のサポーターは街中で歴史的戴冠を祝い、選手たちの勇敢な戦いぶりに惜しみない称賛が送られています。`,
        category: 'tournament',
        relatedClubId: winnerId,
        importance: 'high'
      });
    } else {
      let nextRoundFixture: MatchFixture | undefined;
      const matchIdParts = finalFixture.id.match(/^fix_([a-z0-9_-]+)_r(\d+)_m(\d+)_(\d+)$/);
      if (matchIdParts) {
        const [, cupKey, rStr, mStr, yearStr] = matchIdParts;
        const nextR = parseInt(rStr, 10) + 1;
        const nextM = Math.floor(parseInt(mStr, 10) / 2);
        const targetId = `fix_${cupKey}_r${nextR}_m${nextM}_${yearStr}`;
        const nextIdx = ctx.fixtureIndexById.get(targetId);
        if (nextIdx !== undefined) {
          const isHomeSlot = parseInt(mStr, 10) % 2 === 0;
          const updatedNext: MatchFixture = {
            ...ctx.fixtures[nextIdx],
            homeClubId: isHomeSlot ? winnerId : ctx.fixtures[nextIdx].homeClubId,
            awayClubId: !isHomeSlot ? winnerId : ctx.fixtures[nextIdx].awayClubId
          };
          updatedNext.isUserMatch = Boolean(
            ctx.state.userClubId && (updatedNext.homeClubId === ctx.state.userClubId || updatedNext.awayClubId === ctx.state.userClubId)
          );
          ctx.fixtures[nextIdx] = updatedNext;
          nextRoundFixture = updatedNext;
        }
      }

      if (!nextRoundFixture && !isEuroComp) {
        const nextIdx = ctx.fixtures.findIndex(f =>
          f.competition === finalFixture.competition &&
          (!f.seasonId || !finalFixture.seasonId || f.seasonId === finalFixture.seasonId) &&
          f.status === 'upcoming' &&
          f.date > finalFixture.date &&
          (!f.homeClubId || !f.awayClubId || f.homeClubId === 'tbd' || f.awayClubId === 'tbd')
        );
        if (nextIdx !== -1) {
          const curNext = ctx.fixtures[nextIdx];
          const updatedNext: MatchFixture = {
            ...curNext,
            homeClubId: (!curNext.homeClubId || curNext.homeClubId === 'tbd') ? winnerId : curNext.homeClubId,
            awayClubId: (curNext.homeClubId && curNext.homeClubId !== 'tbd' && (!curNext.awayClubId || curNext.awayClubId === 'tbd')) ? winnerId : curNext.awayClubId
          };
          updatedNext.isUserMatch = Boolean(
            ctx.state.userClubId && (updatedNext.homeClubId === ctx.state.userClubId || updatedNext.awayClubId === ctx.state.userClubId)
          );
          ctx.fixtures[nextIdx] = updatedNext;
          nextRoundFixture = updatedNext;
        }
      }

      if (isUserInvolved) {
        ctx.news.unshift({
          id: `news_cup_${Date.now()}_${finalFixture.id}`,
          date: finalFixture.date || ctx.state.currentDate,
          headline: isWinnerUser
            ? `【カップ戦勝利】${winnerClub?.name || 'チーム'}が${loserClub?.name || '対戦相手'}を撃破し次ラウンド進出決定！`
            : `【カップ戦敗退】${loserClub?.name || 'チーム'}、${winnerClub?.name || '相手'}に惜敗しトーナメント敗退決定`,
          body: `${finalFixture.competitionName}の熱戦。${winnerClub?.name || '勝者'}が${loserClub?.name || '敗者'}との激闘を制し、見事次のトーナメントラウンドへの切符を掴み取りました。`,
          category: 'tournament',
          relatedClubId: winnerId,
          importance: 'high'
        });
      }
    }
  }

  if (isUserMatch && finalFixture.homeScore !== undefined && finalFixture.awayScore !== undefined) {
    if (ctx.touchedLeagues.size > 0) {
      ctx.state = {
        ...ctx.state,
        standings: rebuildStandingsFromMatchResults(
          ctx.fixtures,
          ctx.state.clubs,
          ctx.state.standings,
          ctx.state.season,
          ctx.touchedLeagues
        )
      };
    }
    const isUserHome = finalFixture.homeClubId === ctx.state.userClubId;
    const userScore = isUserHome ? finalFixture.homeScore : finalFixture.awayScore;
    const oppScore = isUserHome ? finalFixture.awayScore : finalFixture.homeScore;
    if (!ctx.processedBcSet.has(finalFixture.id)) {
      const evalInputState: GameWorldState = {
        ...ctx.state,
        fixtures: ctx.fixtures,
        boardConfidence: ctx.boardConfidence,
        fanApproval: ctx.fanApproval,
        consecutiveLosses: ctx.consecutiveLosses,
        consecutiveWinless: ctx.consecutiveWinless,
        boardConfidenceStage: ctx.boardConfidenceStage,
        boardConfidenceRollingLog: ctx.rollingLog,
        boardWarningMatchCount: ctx.warningMatches,
        boardWarningIssued: ctx.warningIssued,
        dismissedClubsBySeason: ctx.dismissedClubsBySeason,
        isSacked: ctx.isSacked,
        manager: ctx.manager
      };
      const evalResult = evaluateMatchBoardConfidence(evalInputState, finalFixture, userScore, oppScore);
      ctx.boardConfidence = evalResult.newConfidence;
      ctx.fanApproval = evalResult.newFanApproval;
      ctx.consecutiveLosses = evalResult.newConsecutiveLosses;
      ctx.consecutiveWinless = evalResult.newConsecutiveWinless;
      ctx.boardConfidenceStage = evalResult.stage;
      if (evalResult.updatedRollingLog !== undefined) ctx.rollingLog = evalResult.updatedRollingLog;
      if (evalResult.newBoardWarningMatchCount !== undefined) ctx.warningMatches = evalResult.newBoardWarningMatchCount;
      if (evalResult.newBoardWarningIssued !== undefined) ctx.warningIssued = evalResult.newBoardWarningIssued;

      if (evalResult.auditEntry) {
        ctx.auditLog.unshift(evalResult.auditEntry);
        if (ctx.auditLog.length > 50) ctx.auditLog.pop();
      }
      ctx.processedBcSet.add(finalFixture.id);
      ctx.processedBcIds.push(finalFixture.id);

      if (evalResult.sackTriggered) {
        ctx.isSacked = true;
        ctx.dismissedClubsBySeason = recordClubDismissalForSeason(
          ctx.dismissedClubsBySeason,
          ctx.state.season,
          ctx.state.userClubId,
          finalFixture.date || ctx.state.currentDate
        );
      }
      if (evalResult.newsItem) ctx.news.unshift(evalResult.newsItem);

      const isPreseasonFixture = finalFixture.competition === 'pre-season' || finalFixture.competitionType === 'preseason';
      ctx.manager.matchesManaged += 1;
      if (userScore > oppScore) {
        ctx.manager.wins += 1;
        if (!isPreseasonFixture) {
          const oppClub = ctx.state.clubs[isUserHome ? finalFixture.awayClubId : finalFixture.homeClubId];
          const userClubObj = ctx.state.userClubId ? ctx.state.clubs[ctx.state.userClubId] : undefined;
          const isUpset = Boolean(oppClub && userClubObj && (oppClub.reputation || 60) >= (userClubObj.reputation || 60) + 7);
          const isMilestoneWin = ctx.manager.wins % 7 === 0;
          if ((isUpset || isMilestoneWin) && ctx.manager.reputation < 82) {
            ctx.manager.reputation = Math.min(82, ctx.manager.reputation + 1);
          }
        }
      } else if (userScore === oppScore) {
        ctx.manager.draws += 1;
      } else {
        ctx.manager.losses += 1;
        if (!isPreseasonFixture && ctx.manager.losses % 6 === 0 && ctx.manager.reputation > 45) {
          ctx.manager.reputation = Math.max(45, ctx.manager.reputation - 1);
        }
      }
    }
  }
}

function commitMatchApplyBatchContext(ctx: MatchApplyBatchContext): {
  state: GameWorldState;
  touchedLeague: boolean;
  touchedLeagues: Set<LeagueKey>;
  touchedUefa: boolean;
  touchedDomesticCup: boolean;
  touchedPreSeason: boolean;
} {
  const trimmedProcessedIds = ctx.processedMatchIds.length >= 2500
    ? ctx.processedMatchIds.slice(-2000)
    : ctx.processedMatchIds;

  const dedupedBatchNews = deduplicateNewsItems(ctx.news);
  let nextState: GameWorldState = {
    ...ctx.state,
    processedMatchIds: trimmedProcessedIds,
    fixtures: ctx.fixtures,
    players: ctx.players,
    news: dedupedBatchNews.length > 150 ? dedupedBatchNews.slice(0, 150) : dedupedBatchNews,
    clubTitlesHistory: ctx.clubTitlesHistory,
    ...(ctx.tournaments ? { tournaments: ctx.tournaments } : {}),
    boardConfidence: ctx.boardConfidence,
    fanApproval: ctx.fanApproval,
    consecutiveLosses: ctx.consecutiveLosses,
    consecutiveWinless: ctx.consecutiveWinless,
    boardConfidenceStage: ctx.boardConfidenceStage,
    boardConfidenceAuditLog: ctx.auditLog,
    processedBoardConfidenceMatchIds: ctx.processedBcIds,
    boardConfidenceRollingLog: ctx.rollingLog,
    boardWarningMatchCount: ctx.warningMatches,
    boardWarningIssued: ctx.warningIssued,
    dismissedClubsBySeason: ctx.dismissedClubsBySeason,
    isSacked: ctx.isSacked,
    manager: ctx.manager
  };

  // Preserve dismissed-club season summary snapshot immediately before player switches clubs
  if (ctx.isSacked && !ctx.state.isSacked && ctx.state.userClubId) {
    const dismissedKey = `${ctx.state.season}_dismissed_${ctx.state.userClubId}`;
    if (!nextState.seasonSummaries?.[dismissedKey]) {
      const dismissedSummary = buildSeasonSummaryData(nextState, nextState.season, nextState.standings);
      nextState = {
        ...nextState,
        seasonSummaries: {
          ...(nextState.seasonSummaries || {}),
          [dismissedKey]: dismissedSummary
        }
      };
    }
  }

  if (ctx.touchedUefa) {
    populateEuropeanKnockoutFixtures(nextState);
    advanceEuropeanKnockoutBrackets(nextState);
  }
  if (ctx.touchedDomesticCup) {
    advanceDomesticCupBrackets(nextState);
  }
  if (ctx.touchedPreSeason) {
    for (const psFix of ctx.userPreSeasonFixtures) {
      nextState = processPreSeasonMatchRewards(nextState, psFix).updatedState;
    }
    nextState = advancePreSeasonTournamentState(nextState);
  }

  return {
    state: nextState,
    touchedLeague: ctx.touchedLeague,
    touchedLeagues: ctx.touchedLeagues,
    touchedUefa: ctx.touchedUefa,
    touchedDomesticCup: ctx.touchedDomesticCup,
    touchedPreSeason: ctx.touchedPreSeason
  };
}

function runBatchFixtures(
  state: GameWorldState,
  fixturesToRun: MatchFixture[],
  fatigueRateMultiplier: number,
  options?: { allowUserTactics?: boolean; userAutoSub?: boolean }
): { state: GameWorldState; simulatedUserFixtures: MatchFixture[]; touchedLeague: boolean; touchedLeagues: Set<LeagueKey> } {
  if (fixturesToRun.length === 0) {
    return { state, simulatedUserFixtures: [], touchedLeague: false, touchedLeagues: new Set<LeagueKey>() };
  }
  const ctx = createMatchApplyBatchContext(state);
  const simulatedUserFixtures: MatchFixture[] = [];
  const defaultTacticsCache = new Map<string, ReturnType<typeof getDefaultTacticsForClub>>();
  const getCachedTactics = (club: Club) => {
    let tac = defaultTacticsCache.get(club.id);
    if (!tac) {
      tac = getDefaultTacticsForClub(club, ctx.players);
      defaultTacticsCache.set(club.id, tac);
    }
    return tac;
  };

  for (const f of fixturesToRun) {
    const homeClub = ctx.state.clubs[f.homeClubId];
    const awayClub = ctx.state.clubs[f.awayClubId];
    if (!homeClub || !awayClub) continue;

    const isUserHome = Boolean(options?.allowUserTactics && f.homeClubId === ctx.state.userClubId);
    const isUserAway = Boolean(options?.allowUserTactics && f.awayClubId === ctx.state.userClubId);
    const isUserSide = isUserHome || isUserAway;

    let userArrangedTactics = ctx.state.tactics;
    if (isUserSide && ctx.state.userClubId) {
      const userSideClub = isUserHome ? homeClub : awayClub;
      const matchDate = f.date || ctx.state.currentDate;
      const isNtMatch = Boolean(f.isNationalTeamMatch);
      const excludedIds: string[] = [];
      for (const pid of userSideClub.playerIds || []) {
        if (isPlayerUnavailableDueToNationalDuty(ctx.state, pid, matchDate, isNtMatch)) {
          excludedIds.push(pid);
        }
      }
      userArrangedTactics = autoArrangeTacticsLineup(
        ctx.state.tactics,
        userSideClub.playerIds || [],
        ctx.players,
        'balanced',
        {
          competition: f.competition,
          currentDate: matchDate,
          excludedPlayerIds: excludedIds
        }
      );
      ctx.state = {
        ...ctx.state,
        tactics: userArrangedTactics,
        clubs: {
          ...ctx.state.clubs,
          [userSideClub.id]: {
            ...userSideClub,
            tactics: userArrangedTactics
          }
        }
      };
    }

    const homeTac = isUserHome ? userArrangedTactics : getCachedTactics(homeClub);
    const awayTac = isUserAway ? userArrangedTactics : getCachedTactics(awayClub);
    const simRes = simulateFullMatch(f, homeClub, awayClub, homeTac, awayTac, ctx.players, undefined, {
      fatigueRateMultiplier,
      returnDeltaPlayersOnly: true,
      skipAutoSubsForClubId: isUserSide && options?.userAutoSub === false ? (ctx.state.userClubId || undefined) : undefined,
      homePreferredFormation: isUserHome ? ctx.state.manager?.preferredFormation : undefined,
      awayPreferredFormation: isUserAway ? ctx.state.manager?.preferredFormation : undefined
    });
    applyMatchResultWithContext(ctx, simRes.fixture, simRes.updatedPlayers);
    defaultTacticsCache.delete(homeClub.id);
    defaultTacticsCache.delete(awayClub.id);
    if (isUserSide) {
      simulatedUserFixtures.push(simRes.fixture);
    }
  }

  const committed = commitMatchApplyBatchContext(ctx);
  return {
    state: committed.state,
    simulatedUserFixtures,
    touchedLeague: committed.touchedLeague,
    touchedLeagues: committed.touchedLeagues
  };
}

// -------------------------------------------------------------
// 【9. MATCH_RESULT 大会・順位表・選手個人成績への確実な反映】
// -------------------------------------------------------------
export function applyMatchResultToWorld(
  state: GameWorldState,
  fixture: MatchFixture,
  updatedPlayers?: Record<string, Player>,
  options?: { skipStandingsRebuild?: boolean }
): GameWorldState {
  if (!state || !fixture || !fixture.id) return state;

  const existingProcessedMatchIds = state.processedMatchIds || [];
  if (existingProcessedMatchIds.includes(fixture.id)) {
    return state;
  }

  const nextGlobalProcessedIds = existingProcessedMatchIds.length >= 2500
    ? [...existingProcessedMatchIds.slice(-2000), fixture.id]
    : [...existingProcessedMatchIds, fixture.id];

  const homeScore = fixture.homeScore ?? 0;
  const awayScore = fixture.awayScore ?? 0;
  const isNationalMatch = Boolean(fixture.isNationalTeamMatch || fixture.competitionType === 'international');

  if (isNationalMatch) {
    const existingNt = (state.nationalFixtures || []).find(f => f.id === fixture.id);
    if (
      existingNt &&
      existingNt.status === 'finished' &&
      existingNt.isResultApplied &&
      existingNt.homeScore === homeScore &&
      existingNt.awayScore === awayScore
    ) {
      return {
        ...state,
        processedMatchIds: nextGlobalProcessedIds
      };
    }

    const outcome = determineMatchOutcome({
      homeClubId: fixture.homeClubId,
      awayClubId: fixture.awayClubId,
      homeScore,
      awayScore,
      penaltyShootout: fixture.penaltyShootout
    });

    const finalFixture: MatchFixture = {
      ...fixture,
      status: 'finished',
      homeScore,
      awayScore,
      winnerClubId: outcome.winnerClubId,
      resultType: outcome.resultType,
      isResultApplied: true
    };

    const nextNationalFixtures = [...(state.nationalFixtures || [])];
    const ntIdx = nextNationalFixtures.findIndex(f => f.id === fixture.id);
    if (ntIdx !== -1) nextNationalFixtures[ntIdx] = finalFixture;
    else nextNationalFixtures.push(finalFixture);

    // Copy updated real players ONLY (never leak transient nt_ai_* players into state.players)
    const nextPlayers = { ...state.players };
    if (updatedPlayers) {
      for (const pid in updatedPlayers) {
        if (nextPlayers[pid] && !pid.startsWith('nt_ai_')) {
          nextPlayers[pid] = updatedPlayers[pid];
        }
      }
    }

    const hCode = finalFixture.homeNationCode || finalFixture.homeClubId.replace(/^nt_/, '');
    const aCode = finalFixture.awayNationCode || finalFixture.awayClubId.replace(/^nt_/, '');
    const nextRankings = state.fifaRankings || [];

    let nextNm = state.nationalManager ? { ...state.nationalManager } : null;
    const nextInterviews = [...(state.nationalInterviews || [])];
    if (nextNm && (hCode === nextNm.activeNationCode || aCode === nextNm.activeNationCode)) {
      const isHome = hCode === nextNm.activeNationCode;
      const myGoals = isHome ? homeScore : awayScore;
      const oppGoals = isHome ? awayScore : homeScore;
      nextNm.matchesManaged += 1;
      nextNm.goalsFor += myGoals;
      nextNm.goalsAgainst += oppGoals;
      if (myGoals > oppGoals || outcome.winnerClubId === `nt_${nextNm.activeNationCode}`) {
        nextNm.wins += 1;
        nextNm.boardConfidence = Math.min(100, nextNm.boardConfidence + 3);
      } else if (myGoals === oppGoals) {
        nextNm.draws += 1;
      } else {
        nextNm.losses += 1;
        nextNm.boardConfidence = Math.max(10, nextNm.boardConfidence - (oppGoals - myGoals >= 2 ? 6 : 3));
        if (oppGoals - myGoals >= 2) {
          nextInterviews.unshift({
            id: `nt_iv_defeat_${finalFixture.id}`,
            date: finalFixture.date || state.currentDate,
            nationCode: nextNm.activeNationCode,
            topic: 'post_match_defeat',
            mediaSource: `${nextNm.nationName}全国スポーツ紙`,
            question: `${finalFixture.homeClubName} vs ${finalFixture.awayClubName}（${homeScore}-${awayScore}）の敗戦後、厳しい声も上がっています。監督としての総括と修正点をお聞かせください。`,
            choices: [
              {
                id: 'take_responsibility',
                label: '監督である自分の責任であり、次戦で修正する',
                quote: 'この敗戦の責任はすべて監督の私にあります。敗因を直視し、次戦に向けてチームを立て直します。',
                moraleDelta: 4,
                confidenceDelta: 2,
                effectSummary: '誠実な姿勢で選手団の士気を維持'
              },
              {
                id: 'highlight_positives',
                label: '若い選手の良いチャレンジもあり次につながる収穫があった',
                quote: '結果は受け止めますが、随所に次につながる前向きなチャレンジが見られました。',
                moraleDelta: 3,
                confidenceDelta: 0,
                effectSummary: '前向きなメッセージをファンへ発信'
              }
            ],
            status: 'pending'
          });
        }
      }
    }

    // Sync score back into nationalCompetitions match slot if part of WC / Continental Cup
    let nextComps = state.nationalCompetitions;
    if (finalFixture.nationalCompetitionId && nextComps) {
      const clonedWc = { ...nextComps.worldCups };
      const clonedCc = { ...nextComps.continentalCups };
      const targetComp =
        Object.values(clonedWc).find(c => c.id === finalFixture.nationalCompetitionId) ||
        Object.values(clonedCc).find(c => c.id === finalFixture.nationalCompetitionId);
      if (targetComp) {
        const compCopy = {
          ...targetComp,
          groups: targetComp.groups.map(g => ({ ...g, standings: g.standings.map(s => ({ ...s })) })),
          matches: targetComp.matches.map(m => {
            if (m.fixtureId === finalFixture.id || `nt_comp_${m.id}` === finalFixture.id) {
              if (m.stage === 'group_stage') {
                for (const g of compCopy.groups) {
                  const hr = g.standings.find(r => r.nationCode === m.homeNationCode);
                  const ar = g.standings.find(r => r.nationCode === m.awayNationCode);
                  if (hr && ar) {
                    hr.played += 1;
                    ar.played += 1;
                    hr.goalsFor += homeScore;
                    hr.goalsAgainst += awayScore;
                    ar.goalsFor += awayScore;
                    ar.goalsAgainst += homeScore;
                    hr.goalDiff = hr.goalsFor - hr.goalsAgainst;
                    ar.goalDiff = ar.goalsFor - ar.goalsAgainst;
                    if (homeScore > awayScore) { hr.won += 1; hr.points += 3; ar.lost += 1; }
                    else if (awayScore > homeScore) { ar.won += 1; ar.points += 3; hr.lost += 1; }
                    else { hr.drawn += 1; ar.drawn += 1; hr.points += 1; ar.points += 1; }
                    g.standings.sort((x, y) => y.points - x.points || y.goalDiff - x.goalDiff || y.goalsFor - x.goalsFor);
                  }
                }
              }
              return {
                ...m,
                homeScore,
                awayScore,
                winnerNationCode: outcome.winnerClubId?.replace(/^nt_/, ''),
                penaltyHome: finalFixture.penaltyShootout?.homeScore,
                penaltyAway: finalFixture.penaltyShootout?.awayScore,
                status: 'finished' as const
              };
            }
            return m;
          })
        };
        if (compCopy.type === 'world_cup') clonedWc[compCopy.year] = compCopy;
        else clonedCc[compCopy.id] = compCopy;
        nextComps = { ...nextComps, worldCups: clonedWc, continentalCups: clonedCc };
      }
    }

    const ntHeadline = `【${finalFixture.competitionName}】${finalFixture.homeClubName} ${homeScore}-${awayScore} ${finalFixture.awayClubName}`;
    const sp = state.smartphone;
    const ntComments = generateNationalSnsComments(
      ntHeadline,
      nextNm?.nationName || finalFixture.homeClubName || hCode,
      state.manager.name,
      finalFixture.date || state.currentDate,
      `nt_match_${finalFixture.id}`
    );

    const nextWorldWithNtMatch: GameWorldState = {
      ...state,
      processedMatchIds: nextGlobalProcessedIds,
      players: nextPlayers,
      nationalFixtures: nextNationalFixtures,
      fifaRankings: nextRankings,
      nationalManager: nextNm,
      nationalCompetitions: nextComps,
      nationalInterviews: nextInterviews.slice(0, 15),
      news: [
        {
          id: `news_nt_match_${finalFixture.id}`,
          date: finalFixture.date || state.currentDate,
          headline: ntHeadline,
          body: `${finalFixture.competitionName}が行われ、${finalFixture.homeClubName} vs ${finalFixture.awayClubName}は ${homeScore}-${awayScore} で決着しました。`,
          category: 'board',
          importance: 'high'
        },
        ...state.news
      ],
      smartphone: sp
        ? {
            ...sp,
            newsFeed: [
              {
                id: `sp_news_nt_match_${finalFixture.id}`,
                date: finalFixture.date || state.currentDate,
                title: ntHeadline,
                summary: `${finalFixture.homeClubName || hCode} ${homeScore}-${awayScore} ${finalFixture.awayClubName || aCode} の試合結果とサポーターの反応。`,
                category: 'match' as const,
                isRead: false,
                comments: ntComments
              },
              ...sp.newsFeed
            ].slice(0, 60)
          }
        : sp
    };
    return applyProvisionalFifaPointsForMatch(nextWorldWithNtMatch, finalFixture);
  }

  if (!state.clubs?.[fixture.homeClubId] || !state.clubs?.[fixture.awayClubId]) {
    return {
      ...state,
      processedMatchIds: nextGlobalProcessedIds
    };
  }

  const existingFixture = state.fixtures.find(f => f.id === fixture.id);

  // Idempotency: If the exact same fixture result has already been applied,
  // do not duplicate points, records, or match counts.
  if (
    existingFixture &&
    existingFixture.status === 'finished' &&
    existingFixture.isResultApplied &&
    existingFixture.homeScore === homeScore &&
    existingFixture.awayScore === awayScore
  ) {
    return {
      ...state,
      processedMatchIds: nextGlobalProcessedIds
    };
  }

  // 1. Authoritative outcome determination
  const outcome = determineMatchOutcome({
    homeClubId: fixture.homeClubId,
    awayClubId: fixture.awayClubId,
    homeScore,
    awayScore,
    penaltyShootout: fixture.penaltyShootout
  });

  const isUserMatch = Boolean(
    fixture.isUserMatch ||
    (state.userClubId && (fixture.homeClubId === state.userClubId || fixture.awayClubId === state.userClubId))
  );

  const rawFinalFixture: MatchFixture = {
    ...fixture,
    status: 'finished',
    homeScore,
    awayScore,
    winnerClubId: outcome.winnerClubId,
    resultType: outcome.resultType,
    isResultApplied: true
  };
  const finalFixture = compactFinishedFixture(rawFinalFixture, isUserMatch, false);

  const fixtures = [...state.fixtures];
  const idx = fixtures.findIndex(f => f.id === fixture.id);
  if (idx !== -1) {
    fixtures[idx] = finalFixture;
  } else {
    fixtures.push(finalFixture);
  }

  // 2. Update standings if this is an official league fixture (never include cups or preseason)
  let standings = { ...state.standings };
  const isOfficialLeague = STANDINGS_LEAGUES.includes(finalFixture.competition as LeagueKey);
  if (isOfficialLeague && !options?.skipStandingsRebuild) {
    // Rebuilding only the touched league strictly scoped to the active season avoids redundant scans of untouched leagues
    standings = rebuildStandingsFromMatchResults(
      fixtures,
      state.clubs,
      standings,
      state.season,
      new Set<LeagueKey>([finalFixture.competition as LeagueKey])
    );
  }

  // 3. Update player season stats from events (Requirement 2: プレシーズン・代表個人成績混入防止)
  const isPreseasonMatch = finalFixture.competition === 'pre-season' || finalFixture.competitionType === 'preseason';
  const players = updatedPlayers ? { ...state.players, ...updatedPlayers } : { ...state.players };
  if (finalFixture.events && !isNationalMatch) {
    finalFixture.events.forEach(e => {
      if (e.playerId && players[e.playerId]) {
        const pObj = { ...players[e.playerId] };
        if (isPreseasonMatch) {
          pObj.preseasonStats = pObj.preseasonStats
            ? { ...pObj.preseasonStats }
            : { appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0, saves: 0, goalsConceded: 0 };
          if (e.type === 'yellow_card') {
            pObj.preseasonStats.yellowCards += 1;
          } else if (e.type === 'red_card' || e.type === 'second_yellow') {
            pObj.preseasonStats.redCards += 1;
          }
        } else {
          pObj.stats = { ...pObj.stats };
          if (e.type === 'yellow_card') {
            pObj.stats.yellowCards += 1;
          } else if (e.type === 'red_card' || e.type === 'second_yellow') {
            pObj.stats.redCards += 1;
          }
        }
        players[e.playerId] = pObj;
      }
    });
  }

  // 3.5 Decrement suspensions ONLY on completed official competitive matches in the matching competition (idempotent via processedMatchIds)
  if (!isPreseasonMatch && !isNationalMatch) {
    const newlyCardedPlayerIds = new Set(
      (finalFixture.events || [])
        .filter(e => e.type === 'red_card' || e.type === 'second_yellow')
        .map(e => e.playerId)
    );
    const homeId = finalFixture.homeClubId;
    const awayId = finalFixture.awayClubId;
    const matchCategory = getCompetitionCategory(finalFixture.competition);

    for (const pid in players) {
      const origPlayer = players[pid];
      if (!origPlayer || (origPlayer.clubId !== homeId && origPlayer.clubId !== awayId)) continue;
      if (!origPlayer.suspension || newlyCardedPlayerIds.has(pid)) continue;
      if (!origPlayer.suspension.isSuspended && (origPlayer.suspension.matchesRemaining || 0) <= 0 && !origPlayer.suspension.competitionSuspensions) continue;
      const processedIds = origPlayer.suspension.processedMatchIds || [];
      if (processedIds.includes(finalFixture.id)) continue;

      const susp = {
        ...origPlayer.suspension,
        competitionSuspensions: origPlayer.suspension.competitionSuspensions
          ? { ...origPlayer.suspension.competitionSuspensions }
          : undefined,
        processedMatchIds: [...processedIds],
      };

      let servedThisMatch = false;

      if (susp.competitionSuspensions && susp.competitionSuspensions[matchCategory] !== undefined) {
        const curScoped = susp.competitionSuspensions[matchCategory] || 0;
        if (curScoped > 0) {
          susp.competitionSuspensions[matchCategory] = Math.max(0, curScoped - 1);
          servedThisMatch = true;
        }
      } else if (susp.isSuspended && (!susp.competitionCategory || susp.competitionCategory === matchCategory)) {
        if (susp.matchesRemaining > 0) {
          susp.matchesRemaining = Math.max(0, susp.matchesRemaining - 1);
          servedThisMatch = true;
        }
      }

      if (servedThisMatch) {
        susp.processedMatchIds.push(finalFixture.id);
        if (susp.processedMatchIds.length > 40) {
          susp.processedMatchIds = susp.processedMatchIds.slice(-40);
        }

        // Recompute remaining count cleanly across scoped competitions or fallback matchesRemaining
        if (susp.competitionSuspensions) {
          const activeCats = Object.entries(susp.competitionSuspensions).filter(
            ([cat, rem]) => cat !== 'preseason' && (rem || 0) > 0,
          );
          if (activeCats.length > 0) {
            susp.matchesRemaining = Math.max(...activeCats.map(([, rem]) => rem || 0));
            susp.competitionCategory = activeCats[0][0] as CompetitionCategory;
            susp.isSuspended = true;
          } else {
            susp.matchesRemaining = 0;
            susp.isSuspended = false;
            susp.reason = undefined;
            susp.competitionCategory = undefined;
          }
        } else {
          if (susp.matchesRemaining <= 0) {
            susp.matchesRemaining = 0;
            susp.isSuspended = false;
            susp.reason = undefined;
            susp.competitionCategory = undefined;
          }
        }

        const updatedP: Player = {
          ...origPlayer,
          suspension: susp,
        };
        if (!susp.isSuspended && updatedP.squadStatus === 'OUT_OF_SQUAD') {
          updatedP.squadStatus = 'RESERVE';
        }
        players[pid] = updatedP;
      }
    }
  }

  // 4. Knockout Cup Tournament Advancement & 2-Legged Ties (Requirement 1, 4, 8)
  const isKnockout = finalFixture.competition.includes('cup') ||
                     ['copa-del-rey', 'coppa-italia', 'dfb-pokal', 'coupe-de-france', 'ucl', 'uel', 'uecl'].includes(finalFixture.competition);

  let updatedNews = [...state.news];
  let clubTitlesHistory = { ...(state.clubTitlesHistory || {}) };
  let updatedTournaments = state.tournaments ? { ...state.tournaments } : undefined;

  // Handle 2-legged ties
  const isLeg1Fixture = finalFixture.leg === 1 || finalFixture.round?.includes('Leg 1') || finalFixture.round?.includes('第1戦');
  const getBaseRoundKey = (roundStr?: string) =>
    (roundStr || '').replace(/\s*Leg\s*[12]/i, '').replace(/\s*第[12]戦/g, '').trim();

  if (isLeg1Fixture) {
    // Leg 1: Store score into paired Leg 2 fixture in the same round/season; do NOT advance winners yet!
    const baseRound = getBaseRoundKey(finalFixture.round);
    let leg2Idx = fixtures.findIndex(f =>
      f.competition === finalFixture.competition &&
      (!f.seasonId || !finalFixture.seasonId || f.seasonId === finalFixture.seasonId) &&
      (!baseRound || getBaseRoundKey(f.round) === baseRound) &&
      (f.leg === 2 || f.round?.includes('Leg 2') || f.round?.includes('第2戦')) &&
      f.homeClubId === finalFixture.awayClubId && f.awayClubId === finalFixture.homeClubId
    );

    if (leg2Idx === -1) {
      const leg1MatchIndex = finalFixture.id.match(/_m(\d+)_/)?.[1];
      leg2Idx = fixtures.findIndex(f =>
        f.competition === finalFixture.competition &&
        (!f.seasonId || !finalFixture.seasonId || f.seasonId === finalFixture.seasonId) &&
        (!baseRound || getBaseRoundKey(f.round) === baseRound) &&
        (f.leg === 2 || f.round?.includes('Leg 2') || f.round?.includes('第2戦')) &&
        (!leg1MatchIndex || f.id.includes(`_m${leg1MatchIndex}_`)) &&
        (!f.homeClubId || f.homeClubId === 'tbd' || f.homeClubId === finalFixture.awayClubId)
      );
      if (leg2Idx !== -1) {
        fixtures[leg2Idx] = {
          ...fixtures[leg2Idx],
          homeClubId: finalFixture.awayClubId,
          awayClubId: finalFixture.homeClubId,
          leg: 2,
          isUserMatch: Boolean(
            state.userClubId &&
            (finalFixture.awayClubId === state.userClubId || finalFixture.homeClubId === state.userClubId)
          )
        };
      }
    }

    if (leg2Idx !== -1) {
      fixtures[leg2Idx] = {
        ...fixtures[leg2Idx],
        leg1Score: { homeScore: finalFixture.homeScore ?? 0, awayScore: finalFixture.awayScore ?? 0 }
      };
    }
    const leg1News: NewsItem = {
      id: `news_leg1_${Date.now()}_${finalFixture.id}`,
      date: finalFixture.date || state.currentDate,
      headline: `【第1戦終了】${finalFixture.competitionName} ${finalFixture.homeScore} - ${finalFixture.awayScore} で決着`,
      body: `${finalFixture.competitionName}の第1戦は${finalFixture.homeScore}-${finalFixture.awayScore}のスコアで終了。勝負の行方はホーム＆アウェーの第2戦へ持ち越されました。`,
      category: 'tournament',
      relatedClubId: finalFixture.homeClubId,
      importance: 'medium'
    };
    updatedNews.unshift(leg1News);
  } else if (isKnockout && finalFixture.homeScore !== undefined && finalFixture.awayScore !== undefined) {
    let winnerId: string;
    let loserId: string;
    const deterministicTieWinner = (aId: string, bId: string) => {
      const repA = state.clubs[aId]?.reputation || 60;
      const repB = state.clubs[bId]?.reputation || 60;
      if (repA !== repB) return repA > repB ? aId : bId;
      return `${aId}_${finalFixture.id}`.length % 2 === 0 ? aId : bId;
    };

    // Check if this is a 2-legged tie (Leg 2)
    if (finalFixture.leg === 2 || finalFixture.round?.includes('Leg 2') || finalFixture.round?.includes('第2戦')) {
      const homeLeg1 = finalFixture.leg1Score ? (finalFixture.leg1Score.awayScore ?? finalFixture.leg1Score.away ?? 0) : 0;
      const awayLeg1 = finalFixture.leg1Score ? (finalFixture.leg1Score.homeScore ?? finalFixture.leg1Score.home ?? 0) : 0;
      const totalHome = homeLeg1 + finalFixture.homeScore;
      const totalAway = awayLeg1 + finalFixture.awayScore;
      finalFixture.aggregateScore = { homeScore: totalHome, awayScore: totalAway };

      if (finalFixture.penaltyShootout) {
        winnerId = finalFixture.penaltyShootout.winnerClubId || (finalFixture.penaltyShootout.homeScore > finalFixture.penaltyShootout.awayScore ? finalFixture.homeClubId : finalFixture.awayClubId);
      } else if (totalHome > totalAway) {
        winnerId = finalFixture.homeClubId;
      } else if (totalAway > totalHome) {
        winnerId = finalFixture.awayClubId;
      } else {
        winnerId = deterministicTieWinner(finalFixture.homeClubId, finalFixture.awayClubId);
      }
      loserId = winnerId === finalFixture.homeClubId ? finalFixture.awayClubId : finalFixture.homeClubId;
    } else {
      // Single leg knockout
      if (finalFixture.homeScore > finalFixture.awayScore) {
        winnerId = finalFixture.homeClubId;
        loserId = finalFixture.awayClubId;
      } else if (finalFixture.awayScore > finalFixture.homeScore) {
        winnerId = finalFixture.awayClubId;
        loserId = finalFixture.homeClubId;
      } else if (finalFixture.penaltyShootout) {
        winnerId = finalFixture.penaltyShootout.winnerClubId || (finalFixture.penaltyShootout.homeScore > finalFixture.penaltyShootout.awayScore ? finalFixture.homeClubId : finalFixture.awayClubId);
        loserId = winnerId === finalFixture.homeClubId ? finalFixture.awayClubId : finalFixture.homeClubId;
      } else {
        winnerId = deterministicTieWinner(finalFixture.homeClubId, finalFixture.awayClubId);
        loserId = winnerId === finalFixture.homeClubId ? finalFixture.awayClubId : finalFixture.homeClubId;
      }
    }

    const winnerClub = state.clubs[winnerId];
    const loserClub = state.clubs[loserId];

    // Requirement 15: Strictly distinguish true Final from Quarter-Final and Semi-Final!
    const roundLower = (finalFixture.round || '').toLowerCase();
    const compLower = (finalFixture.competitionName || '').toLowerCase();
    const isSemiOrQuarter = roundLower.includes('semi') || 
                           roundLower.includes('quarter') || 
                           roundLower.includes('play-off') ||
                           roundLower.includes('playoff') ||
                           finalFixture.round?.includes('準') || 
                           finalFixture.round?.includes('プレーオフ') || 
                           compLower.includes('準') || 
                           compLower.includes('プレーオフ');

    const isFinal = !isSemiOrQuarter && Boolean(
      finalFixture.isFinal ||
      roundLower === 'final' ||
      finalFixture.round === '決勝' ||
      (finalFixture.competitionName && finalFixture.competitionName.endsWith('決勝') && !finalFixture.competitionName.includes('準'))
    );
    const isUserInvolved = winnerId === state.userClubId || loserId === state.userClubId;
    const isWinnerUser = winnerId === state.userClubId;

    if (isFinal) {
      // REQUIREMENT 8: Cup Championship Victory Celebration & Trophies tracking
      const seasonYear = parseInt(state.season?.split('/')[0], 10) || 2026;
      const winnerTitles = clubTitlesHistory[winnerId] || [];
      winnerTitles.push({
        year: seasonYear,
        competitionName: finalFixture.competitionName,
        category: getCompetitionCategory(finalFixture.competition)
      });
      clubTitlesHistory[winnerId] = winnerTitles;

      finalFixture.winnerClubId = winnerId;
      if (updatedTournaments) {
        const existingTour = (updatedTournaments as any)[finalFixture.competition] || {
          id: finalFixture.competition,
          name: finalFixture.competitionName || finalFixture.competition
        };
        (updatedTournaments as any)[finalFixture.competition] = {
          ...existingTour,
          championClubId: winnerId,
          runnerUpClubId: loserId,
          status: 'completed'
        };
      }

      if (isWinnerUser) {
        state.manager.careerTrophies = (state.manager.careerTrophies || 0) + 1;
      }

      const victoryHeadline = isWinnerUser
        ? `【歓喜の戴冠・タイトル獲得！】${winnerClub?.name}、${finalFixture.competitionName}制覇を達成！`
        : `【大会制覇！】${winnerClub?.name}が${loserClub?.name}を破り、${finalFixture.competitionName}優勝！`;

      const victoryBody = `栄光のカップ戦決勝。激戦の末に${winnerClub?.name}が${loserClub?.name}を下し、見事に${finalFixture.competitionName}のトロフィーを掲げました！${winnerClub?.name}のサポーターは街中で歴史的戴冠を祝い、選手たちの勇敢な戦いぶりに惜しみない称賛が送られています。`;

      updatedNews.unshift({
        id: `news_champ_${Date.now()}_${finalFixture.id}`,
        date: finalFixture.date || state.currentDate,
        headline: victoryHeadline,
        body: victoryBody,
        category: 'tournament',
        relatedClubId: winnerId,
        importance: 'high'
      });
    } else {
      // Advance winner into next round fixture deterministically and synchronize isUserMatch
      let nextRoundFixture: MatchFixture | undefined;
      const matchIdParts = finalFixture.id.match(/^fix_([a-z0-9_-]+)_r(\d+)_m(\d+)_(\d+)$/);
      if (matchIdParts) {
        const [, cupKey, rStr, mStr, yearStr] = matchIdParts;
        const nextR = parseInt(rStr, 10) + 1;
        const nextM = Math.floor(parseInt(mStr, 10) / 2);
        const targetId = `fix_${cupKey}_r${nextR}_m${nextM}_${yearStr}`;
        const nextIdx = fixtures.findIndex(f => f.id === targetId);
        if (nextIdx !== -1) {
          const isHomeSlot = parseInt(mStr, 10) % 2 === 0;
          const updatedNext: MatchFixture = {
            ...fixtures[nextIdx],
            homeClubId: isHomeSlot ? winnerId : fixtures[nextIdx].homeClubId,
            awayClubId: !isHomeSlot ? winnerId : fixtures[nextIdx].awayClubId
          };
          updatedNext.isUserMatch = Boolean(
            state.userClubId && (updatedNext.homeClubId === state.userClubId || updatedNext.awayClubId === state.userClubId)
          );
          fixtures[nextIdx] = updatedNext;
          nextRoundFixture = updatedNext;
        }
      }

      if (!nextRoundFixture && !['ucl', 'uel', 'uecl'].includes(finalFixture.competition)) {
        const nextIdx = fixtures.findIndex(f =>
          f.competition === finalFixture.competition &&
          (!f.seasonId || !finalFixture.seasonId || f.seasonId === finalFixture.seasonId) &&
          f.status === 'upcoming' &&
          f.date > finalFixture.date &&
          (!f.homeClubId || !f.awayClubId || f.homeClubId === 'tbd' || f.awayClubId === 'tbd')
        );

        if (nextIdx !== -1) {
          const curNext = fixtures[nextIdx];
          const updatedNext: MatchFixture = {
            ...curNext,
            homeClubId: (!curNext.homeClubId || curNext.homeClubId === 'tbd') ? winnerId : curNext.homeClubId,
            awayClubId: (curNext.homeClubId && curNext.homeClubId !== 'tbd' && (!curNext.awayClubId || curNext.awayClubId === 'tbd')) ? winnerId : curNext.awayClubId
          };
          updatedNext.isUserMatch = Boolean(
            state.userClubId && (updatedNext.homeClubId === state.userClubId || updatedNext.awayClubId === state.userClubId)
          );
          fixtures[nextIdx] = updatedNext;
          nextRoundFixture = updatedNext;
        }
      }

      const cupHeadline = isUserInvolved
        ? (isWinnerUser
            ? `【カップ戦勝利】${winnerClub?.name || 'チーム'}が${loserClub?.name || '対戦相手'}を撃破し次ラウンド進出決定！`
            : `【カップ戦敗退】${loserClub?.name || 'チーム'}、${winnerClub?.name || '相手'}に惜敗しトーナメント敗退決定`)
        : `【${finalFixture.competitionName}】${winnerClub?.name || ''}が${finalFixture.homeScore}-${finalFixture.awayScore}で次ラウンド進出`;

      updatedNews.unshift({
        id: `news_cup_${Date.now()}_${finalFixture.id}`,
        date: finalFixture.date || state.currentDate,
        headline: cupHeadline,
        body: `${finalFixture.competitionName}の熱戦。${winnerClub?.name || '勝者'}が${loserClub?.name || '敗者'}との激闘を制し、見事次のトーナメントラウンドへの切符を掴み取りました。`,
        category: 'tournament',
        relatedClubId: winnerId,
        importance: isUserInvolved ? 'high' : 'medium'
      });
    }
  }

  // 5. Board Confidence, Fan Approval, and Sacking Evaluation for User Matches (with Match Deduplication)
  let boardConfidence = state.boardConfidence;
  let fanApproval = state.fanApproval;
  let consecutiveLosses = state.consecutiveLosses;
  let consecutiveWinless = state.consecutiveWinless || 0;
  let isSacked = state.isSacked;
  let managerStats = { ...state.manager };
  let auditLog = [...(state.boardConfidenceAuditLog || [])];
  let processedMatchIds = [...(state.processedBoardConfidenceMatchIds || [])];
  let boardConfidenceStage = state.boardConfidenceStage || getBoardConfidenceStage(state.boardConfidence, state.isSacked);
  let rollingLog = [...(state.boardConfidenceRollingLog || [])];
  let warningMatches = state.boardWarningMatchCount || 0;
  let warningIssued = Boolean(state.boardWarningIssued);
  let dismissedClubsBySeason = { ...(state.dismissedClubsBySeason || {}) };

  if (isUserMatch && finalFixture.homeScore !== undefined && finalFixture.awayScore !== undefined) {
    const isUserHome = finalFixture.homeClubId === state.userClubId;
    const userScore = isUserHome ? finalFixture.homeScore : finalFixture.awayScore;
    const oppScore = isUserHome ? finalFixture.awayScore : finalFixture.homeScore;

    const alreadyEvaluated = processedMatchIds.includes(finalFixture.id);
    if (!alreadyEvaluated) {
      const evalResult = evaluateMatchBoardConfidence({ ...state, standings }, finalFixture, userScore, oppScore);
      boardConfidence = evalResult.newConfidence;
      fanApproval = evalResult.newFanApproval;
      consecutiveLosses = evalResult.newConsecutiveLosses;
      consecutiveWinless = evalResult.newConsecutiveWinless;
      boardConfidenceStage = evalResult.stage;
      if (evalResult.updatedRollingLog !== undefined) rollingLog = evalResult.updatedRollingLog;
      if (evalResult.newBoardWarningMatchCount !== undefined) warningMatches = evalResult.newBoardWarningMatchCount;
      if (evalResult.newBoardWarningIssued !== undefined) warningIssued = evalResult.newBoardWarningIssued;

      if (evalResult.auditEntry) {
        auditLog.unshift(evalResult.auditEntry);
        if (auditLog.length > 50) auditLog.pop();
      }
      processedMatchIds.push(finalFixture.id);

      if (evalResult.sackTriggered) {
        isSacked = true;
        dismissedClubsBySeason = recordClubDismissalForSeason(
          dismissedClubsBySeason,
          state.season,
          state.userClubId,
          finalFixture.date || state.currentDate
        );
      }
      if (evalResult.newsItem) {
        updatedNews.unshift(evalResult.newsItem);
      }

      const isPreseasonFixture = finalFixture.competition === 'pre-season' || finalFixture.competitionType === 'preseason';
      managerStats.matchesManaged += 1;
      if (userScore > oppScore) {
        managerStats.wins += 1;
        if (!isPreseasonFixture) {
          const oppClub = state.clubs[isUserHome ? finalFixture.awayClubId : finalFixture.homeClubId];
          const userClubObj = state.userClubId ? state.clubs[state.userClubId] : undefined;
          const isUpset = Boolean(oppClub && userClubObj && (oppClub.reputation || 60) >= (userClubObj.reputation || 60) + 7);
          const isMilestoneWin = managerStats.wins % 7 === 0;
          if ((isUpset || isMilestoneWin) && managerStats.reputation < 82) {
            managerStats.reputation = Math.min(82, managerStats.reputation + 1);
          }
        }
      } else if (userScore === oppScore) {
        managerStats.draws += 1;
      } else {
        managerStats.losses += 1;
        if (!isPreseasonFixture && managerStats.losses % 6 === 0 && managerStats.reputation > 45) {
          managerStats.reputation = Math.max(45, managerStats.reputation - 1);
        }
      }
    }
  }

  const dedupedSingleNews = deduplicateNewsItems(updatedNews);
  const baseResultState: GameWorldState = {
    ...state,
    processedMatchIds: nextGlobalProcessedIds,
    fixtures,
    standings,
    players,
    news: dedupedSingleNews.length > 150 ? dedupedSingleNews.slice(0, 150) : dedupedSingleNews,
    clubTitlesHistory,
    ...(updatedTournaments ? { tournaments: updatedTournaments } : {}),
    boardConfidence,
    fanApproval,
    consecutiveLosses,
    consecutiveWinless,
    boardConfidenceStage,
    boardConfidenceAuditLog: auditLog,
    processedBoardConfidenceMatchIds: processedMatchIds,
    boardConfidenceRollingLog: rollingLog,
    boardWarningMatchCount: warningMatches,
    boardWarningIssued: warningIssued,
    dismissedClubsBySeason,
    isSacked,
    manager: managerStats
  };

  // Preserve dismissed-club season summary snapshot immediately before player switches clubs
  if (isSacked && !state.isSacked && state.userClubId) {
    const dismissedKey = `${state.season}_dismissed_${state.userClubId}`;
    if (!baseResultState.seasonSummaries?.[dismissedKey]) {
      const dismissedSummary = buildSeasonSummaryData(baseResultState, baseResultState.season, baseResultState.standings);
      baseResultState.seasonSummaries = {
        ...(baseResultState.seasonSummaries || {}),
        [dismissedKey]: dismissedSummary
      };
    }
  }

  if (['ucl', 'uel', 'uecl'].includes(finalFixture.competition)) {
    populateEuropeanKnockoutFixtures(baseResultState);
    advanceEuropeanKnockoutBrackets(baseResultState);
  } else if (isKnockout) {
    advanceDomesticCupBrackets(baseResultState);
  }

  let finalResultState = baseResultState;
  if (
    finalFixture.status === 'finished' &&
    !finalFixture.isNationalTeamMatch &&
    state.userClubId &&
    (finalFixture.homeClubId === state.userClubId || finalFixture.awayClubId === state.userClubId)
  ) {
    finalResultState = evaluatePromisesAfterMatch(finalResultState, finalFixture);
  }

  if (finalFixture.competition === 'pre-season') {
    if (finalFixture.isUserMatch) {
      const psRes = processPreSeasonMatchRewards(finalResultState, finalFixture);
      return psRes.updatedState;
    }
    return advancePreSeasonTournamentState(finalResultState);
  }

  return finalResultState;
}

export function isImportantUserMatch(fixture: MatchFixture, state: GameWorldState): boolean {
  if (!fixture) return false;
  if (fixture.isFinal) return true;
  const round = (fixture.round || '').toLowerCase();
  const comp = (fixture.competition || '').toLowerCase();
  if (
    round.includes('決勝') ||
    round.includes('final') ||
    round.includes('準決勝') ||
    round.includes('semi') ||
    round.includes('プレーオフ') ||
    round.includes('playoff') ||
    round.includes('play-off')
  ) {
    return true;
  }
  if (['ucl', 'uel', 'uecl'].includes(comp) && !round.includes('リーグフェーズ') && !round.includes('league phase')) {
    return true;
  }
  if (fixture.isNationalTeamMatch) {
    const isFriendly = comp.includes('friendly') || comp === 'international_friendly';
    if (!isFriendly) return true;
  }
  if (state.userClubId && fixture.homeClubId && fixture.awayClubId) {
    const oppId = fixture.homeClubId === state.userClubId ? fixture.awayClubId : fixture.homeClubId;
    const userClub = state.clubs?.[state.userClubId];
    const oppClub = state.clubs?.[oppId];
    if (userClub && oppClub && userClub.league === oppClub.league) {
      const leagueRows = state.standings?.[userClub.league as LeagueKey] || [];
      const userIdx = leagueRows.findIndex(r => r.clubId === userClub.id);
      const oppIdx = leagueRows.findIndex(r => r.clubId === oppClub.id);
      const maxPlayed = leagueRows.reduce((m, r) => Math.max(m, r.played || 0), 0);
      const totalRounds = Math.max(10, (leagueRows.length - 1) * 2);
      if (maxPlayed >= totalRounds - 5) {
        if ((userIdx >= 0 && userIdx <= 2 && oppIdx >= 0 && oppIdx <= 3) || (userIdx >= leagueRows.length - 4 && oppIdx >= leagueRows.length - 5)) {
          return true;
        }
      }
      const uName = (userClub.name || '').toLowerCase();
      const oName = (oppClub.name || '').toLowerCase();
      const derbyPairs: Array<[string, string]> = [
        ['arsenal', 'tottenham'], ['manchester united', 'manchester city'], ['liverpool', 'everton'],
        ['chelsea', 'arsenal'], ['real madrid', 'barcelona'], ['real madrid', 'atlético'],
        ['barcelona', 'espanyol'], ['inter', 'milan'], ['juventus', 'inter'], ['roma', 'lazio'],
        ['bayern', 'dortmund'], ['marseille', 'paris'], ['fenerbahçe', 'galatasaray'], ['ajax', 'feyenoord'],
        ['benfica', 'porto'], ['浦和', '大宮'], ['gamba', 'cerezo'], ['横浜', '川崎'], ['fc東京', '東京ヴェルディ'],
        ['鹿島', '浦和'], ['kashima', 'urawa']
      ];
      if (derbyPairs.some(([a, b]) => (uName.includes(a) && oName.includes(b)) || (uName.includes(b) && oName.includes(a)))) {
        return true;
      }
    }
  }
  return false;
}

// Advance exactly 1 day (Requirement 3: autoSimulateUserMatch for month skip & 7-day skip)
export function advanceOneDay(
  currentState: GameWorldState, 
  autoSimulateUserMatch: boolean = false,
  options?: { stopBeforeImportantMatch?: boolean }
): DayProgressionResult {
  const nextDate = addDays(currentState.currentDate, 1);
  let state: GameWorldState = {
    ...currentState,
    currentDate: nextDate,
    isTransferWindowOpen: isTransferWindow(nextDate),
    transferWindowClosingDays: getDaysUntilDeadline(nextDate)
  };

  let stoppedReason: string | undefined;
  const dayEvents: FastForwardLogItem[] = [];

  // 1. Fatigue Recovery & Daily Health check for players (Requirement 1 & 2)
  const updatedPlayers = { ...state.players };
  let injuryNews: NewsItem | null = null;
  const recoveryNewsList: NewsItem[] = [];
  const retirementNewsList: NewsItem[] = [];
  const todayClubIds = new Set<string>();
  for (const f of state.fixtures) {
    if (f.date === nextDate) {
      if (f.homeClubId) todayClubIds.add(f.homeClubId);
      if (f.awayClubId) todayClubIds.add(f.awayClubId);
    }
  }

  const skillDeclineNotices: string[] = [];
  const nextMonthNum = (nextDate.charCodeAt(5) - 48) * 10 + (nextDate.charCodeAt(6) - 48);
  const isFirstOfMonth = nextDate.endsWith('-01');
  const isRetAnnMonth = nextMonthNum === 12 || (nextMonthNum >= 1 && nextMonthNum <= 4);
  const seasonEndYear = (parseInt(state.season?.split('/')[0], 10) || 2026) + 1;
  const diffSettings = state.difficultySettings || DEFAULT_DIFFICULTY_SETTINGS;
  const injuryRateMod = diffSettings.injuryFrequency === 'low' ? 0.35 : diffSettings.injuryFrequency === 'high' ? 1.4 : 0.70;
  const growthRateMod = diffSettings.playerGrowthRate === 'slow' ? 0.01 : diffSettings.playerGrowthRate === 'fast' ? 0.045 : 0.02;
  const userClubId = state.userClubId;
  const loanReturnNews: NewsItem[] = [];
  const userLoanReturnEvents: Array<{ player: Player; isReturnToUser: boolean; otherClub: Club }> = [];
  const conditions: Player['condition'][] = ['pink', 'red', 'yellow', 'cyan', 'purple'];
  const conditionWeights = [0.15, 0.35, 0.35, 0.10, 0.05];

  // Single pass: exact age, fatigue recovery, condition, injury lifecycle, growth/decline/retirement, valuation, and loan expiry
  for (const pid in updatedPlayers) {
    const p = updatedPlayers[pid];
    if (!p) continue;

    if (!p.birthDate) {
      const bMonth = ((p.shirtNumber * 5 + p.name.length) % 12) + 1;
      const bDay = ((p.shirtNumber * 7 + p.name.length * 3) % 28) + 1;
      p.birthDate = `${2026 - (p.age || 25)}-${String(bMonth).padStart(2, '0')}-${String(bDay).padStart(2, '0')}`;
    }
    const exactAge = calculateAge(p.birthDate, nextDate);
    if (p.age !== exactAge) {
      p.age = exactAge;
    }

    const hasMatchToday = todayClubIds.has(p.clubId);

    if (p.fatigue > 0) {
      const restFactor = calculateDailyFatigueRecovery(p, {
        hasMatchToday,
        trainingFocus: state.trainingFocus,
        currentDate: nextDate,
        recoveryRateSetting: state.settings?.career?.fatigueRecoveryRate
      });
      p.fatigue = Math.max(0, Math.round((p.fatigue - restFactor) * 10) / 10);
    }
    p.accumulatedFatigue = p.fatigue;
    p.currentMatchStamina = Math.max(0, Math.min(100, Math.round(100 - p.fatigue)));
    p.recoveryState = deriveRecoveryStateLabel(p.fatigue);

    if (Math.random() < 0.15) {
      const r = Math.random();
      let cum = 0;
      for (let i = 0; i < conditions.length; i++) {
        cum += conditionWeights[i];
        if (r <= cum) {
          p.condition = conditions[i];
          break;
        }
      }
    }

    const isInjured = p.injuryStatus === 'INJURED' || p.injury?.isInjured;
    if (isInjured) {
      if (p.injuryDaysRemaining !== undefined && p.injuryDaysRemaining > 0) {
        p.injuryDaysRemaining -= 1;
      }
      if (p.injury?.recoveryDays !== undefined && p.injury.recoveryDays > 0) {
        p.injury.recoveryDays -= 1;
      }

      const reachedReturnDate = (p.injuryReturnDate && nextDate >= p.injuryReturnDate) || (p.injury?.returnDate && nextDate >= p.injury.returnDate);
      const zeroDaysLeft = p.injuryDaysRemaining === 0 || (p.injury?.recoveryDays === 0 && !p.injuryReturnDate);

      if (reachedReturnDate || zeroDaysLeft) {
        p.injuryStatus = 'HEALTHY';
        p.injury = { isInjured: false, recoveryDays: 0 };
        p.injuryReturnDate = undefined;
        p.injuryStartDate = undefined;
        p.injuryType = undefined;
        p.injuryDaysRemaining = 0;
        if (p.squadStatus === 'OUT_OF_SQUAD') {
          p.squadStatus = 'RESERVE';
        }

        if (p.clubId === userClubId) {
          dayEvents.push({
            date: nextDate,
            type: 'recovery',
            message: `${p.name}が怪我から復帰しました`
          });
          if (!autoSimulateUserMatch) {
            stoppedReason = `【戦列復帰】主力選手の${p.name}が怪我から全体練習に完全合流しました！`;
          }
        }
        recoveryNewsList.push({
          id: `news_rec_${Date.now()}_${p.id}`,
          date: nextDate,
          headline: `【戦列復帰】${p.name}が怪我から復帰`,
          body: `${p.name}が怪我から順調に回復し、全体練習に完全合流しました。次節以降の公式戦への出場が可能となります。`,
          category: 'injury',
          relatedClubId: p.clubId,
          relatedPlayerId: p.id,
          importance: p.clubId === userClubId ? 'high' : 'medium'
        });
      } else {
        p.injuryStatus = 'INJURED';
        p.injury.isInjured = true;
        if (p.squadStatus === 'STARTING' || p.squadStatus === 'BENCH') {
          p.squadStatus = 'OUT_OF_SQUAD';
        }
      }
    } else if (!hasMatchToday) {
      const trainingRisk = calculatePlayerInjuryRisk(p, 30, '標準的', false, diffSettings.injuryFrequency) * 0.12 * injuryRateMod;
      if (Math.random() < trainingRisk) {
        const chosenInj = getRandomWeightedInjury();
        const returnDate = addDays(nextDate, chosenInj.days);
        p.injury = {
          isInjured: true,
          type: `${chosenInj.name} (練習中)`,
          recoveryDays: chosenInj.days,
          returnDate
        };
        p.injuryStatus = 'INJURED';
        p.injuryStartDate = nextDate;
        p.injuryReturnDate = returnDate;
        p.injuryType = `${chosenInj.name} (練習中)`;
        p.injuryDaysRemaining = chosenInj.days;
        p.squadStatus = 'OUT_OF_SQUAD';

        if (p.clubId === userClubId) {
          dayEvents.push({
            date: nextDate,
            type: 'injury',
            message: `${p.name}が練習中に負傷（全治約${chosenInj.days}日）`
          });
          if (!autoSimulateUserMatch) {
            stoppedReason = `【緊急速報】${p.name}が練習中に負傷しました。(全治約${chosenInj.days}日・復帰予定: ${returnDate})`;
          }
          injuryNews = {
            id: `news_inj_${Date.now()}_${p.id}`,
            date: nextDate,
            headline: `【負傷者情報】${state.clubs[userClubId]?.name}の${p.name}が練習中に負傷離脱`,
            body: `チームに痛手。${p.name}が本日のトレーニング中に負傷。メディカルスタッフの初期診断によると全治約${chosenInj.days}日（復帰予定: ${returnDate}）の見込み。試合出場不可のためベンチ外へ移動しました。`,
            category: 'injury',
            relatedClubId: userClubId,
            relatedPlayerId: p.id,
            importance: 'high'
          };
        }
      }
    }

    let ovrChanged = false;
    let physicalDropped = false;
    const startExactOvr = p.seasonStartExactOvr ?? p.seasonStartOvr ?? p.exactOvr ?? p.ovr;
    const curExactOvr = p.exactOvr ?? p.ovr;
    const potHeadroom = (p.potential || p.ovr) - startExactOvr;
    const isBreakoutYouth = p.age <= 21 && potHeadroom >= 6;
    const seasonMaxGain = isBreakoutYouth ? 2.5 : 1.5;
    const seasonExactCeiling = Math.min(Math.min(99, p.potential || p.ovr), startExactOvr + seasonMaxGain);

    if (p.age <= 30) {
      const ceiling = Math.min(99, p.potential || p.ovr);
      if (curExactOvr < seasonExactCeiling && p.ovr < ceiling) {
        const recentMinutes = p.stats?.minutes || 0;
        const recentApps = p.stats?.appearances || 0;
        const recentAvgRating = p.stats?.avgRating || 0;
        const hasMatchTime = recentMinutes >= 15 || recentApps > 0;
        const isInjuredNow = p.injuryStatus === 'INJURED' || Boolean(p.injury?.isInjured);

        if (!isInjuredNow) {
          // Calibrated daily training progress (~0.1-0.25/day => ~+0.3..+0.7 OVR/year) complementing match performance
          const ageGrowthFactor = p.age <= 20 ? 1.25 : p.age <= 23 ? 1.05 : p.age <= 26 ? 0.72 : 0.35;
          const headroomFactor = Math.max(0.25, Math.min(1.4, (ceiling - curExactOvr) * 0.12));
          const minutesPerDaySignal = hasMatchTime
            ? Math.min(1.3, (recentMinutes / Math.max(90, recentApps * 90)) * (recentApps >= 5 ? 1.15 : 0.7))
            : 0;
          const ratingFactor = recentAvgRating > 0
            ? Math.max(0.6, Math.min(1.3, 1 + (recentAvgRating - 6.7) * 0.35))
            : 0.75;

          const focusBoost =
            state.trainingFocus === '休養指示'
              ? 0.15
              : state.trainingFocus === '軽めの練習'
                ? 0.50
                : state.trainingFocus === 'コンディション回復'
                  ? 0.65
                  : state.trainingFocus === '若手重点育成' && p.age <= 22
                    ? 1.25
                    : state.trainingFocus === '攻撃・連係強化' || state.trainingFocus === '守備戦術・プレス'
                      ? 1.05
                      : 1.0;

          const matchTrainingProgress = hasMatchTime
            ? 0.11 * ageGrowthFactor * headroomFactor * minutesPerDaySignal * ratingFactor * focusBoost * (growthRateMod / 0.004)
            : 0;
          const passiveYouthTraining = !hasMatchTime && p.age <= 20 && p.clubId === userClubId
            ? 0.04 * focusBoost
            : 0;
          const dailyProgress = matchTrainingProgress + passiveYouthTraining;

          if (dailyProgress > 0) {
            const nextProgress = (p.ovrGrowthProgress || 0) + dailyProgress;
            if (nextProgress >= 25 && curExactOvr + 0.25 <= seasonExactCeiling) {
              const prevIntOvr = p.ovr;
              const nextExact = Math.min(seasonExactCeiling, Math.round((curExactOvr + 0.25) * 10) / 10);
              const nextIntOvr = Math.round(nextExact);
              p.exactOvr = nextExact;
              p.ovr = nextIntOvr;
              p.ovrGrowthProgress = Number((nextProgress - 25).toFixed(2));
              if (nextIntOvr > prevIntOvr) {
                p.pace = Math.min(99, p.pace + (p.position === 'GK' ? 0 : 1));
                p.passing = Math.min(99, p.passing + 1);
                p.shooting = Math.min(99, p.shooting + (['ST', 'CF', 'LW', 'RW', 'CAM'].includes(p.position) ? 1 : 0));
                p.dribbling = Math.min(99, p.dribbling + (['LW', 'RW', 'CAM', 'CM', 'ST'].includes(p.position) ? 1 : 0));
                p.defending = Math.min(99, p.defending + (['CB', 'LB', 'RB', 'CDM', 'LWB', 'RWB'].includes(p.position) ? 1 : 0));
                p.physical = Math.min(99, p.physical + (p.age <= 23 ? 1 : 0));
                if (p.position === 'GK') {
                  p.gk = Math.min(99, (p.gk || prevIntOvr) + 1);
                }
                const entryReason = hasMatchTime
                  ? `試合出場(${recentMinutes}分・平均評価${recentAvgRating ? recentAvgRating.toFixed(1) : '-'})とトレーニング成果`
                  : '若手トレーニングによる成長';
                p.growthHistory = [
                  {
                    id: `gr_${p.id}_${nextDate}_${p.ovr}`,
                    date: nextDate,
                    age: p.age,
                    fromOvr: prevIntOvr,
                    toOvr: p.ovr,
                    delta: 1,
                    reason: entryReason,
                    minutesSnapshot: recentMinutes,
                    avgRatingSnapshot: recentAvgRating || undefined
                  },
                  ...(p.growthHistory || [])
                ].slice(0, 20);
                ovrChanged = true;
              }
            } else {
              p.ovrGrowthProgress = Number(Math.min(24.9, nextProgress).toFixed(2));
            }
          }
        }
      }
    } else if (p.age >= 31) {
      const recentMinutes = p.stats?.minutes || 0;
      const isActiveStarter = p.squadStatus === 'STARTING' || recentMinutes >= 600;
      const baseDeclineChance =
        p.age >= 40 ? 0.085 :
        p.age >= 38 ? 0.042 :
        p.age >= 37 ? 0.025 :
        p.age >= 35 ? 0.014 :
        p.age >= 33 ? 0.008 : 0.004;
      const declineChance =
        (p.age >= 40 && curExactOvr >= 80)
          ? 0.16
          : baseDeclineChance * (isActiveStarter ? 0.65 : 1.15);
      const seasonMaxDrop = p.age >= 40 ? 8.0 : p.age >= 38 ? 4.5 : p.age >= 36 ? 2.5 : p.age >= 33 ? 1.5 : 0.8;
      const seasonMinFloor = Math.max(55, startExactOvr - seasonMaxDrop);
      const dropStep = p.age >= 40 ? 0.7 : p.age >= 38 ? 0.45 : 0.3;
      if (curExactOvr > seasonMinFloor && Math.random() < declineChance && p.ovr > 56) {
        const prevOvr = p.ovr;
        const nextExact = Math.max(seasonMinFloor, Math.round((curExactOvr - dropStep) * 10) / 10);
        const nextIntOvr = Math.round(nextExact);
        p.exactOvr = nextExact;
        p.ovr = nextIntOvr;
        if (nextIntOvr < prevOvr) {
          const attrDrop = Math.max(1, prevOvr - nextIntOvr);
          p.pace = Math.max(38, p.pace - attrDrop);
          p.physical = Math.max(42, p.physical - attrDrop);
          p.growthHistory = [
            {
              id: `gr_dec_${p.id}_${nextDate}_${p.ovr}`,
              date: nextDate,
              age: p.age,
              fromOvr: prevOvr,
              toOvr: p.ovr,
              delta: -(prevOvr - nextIntOvr),
              reason: '加齢に伴うフィジカル・能力の自然低下',
              minutesSnapshot: recentMinutes,
              avgRatingSnapshot: p.stats?.avgRating || undefined
            },
            ...(p.growthHistory || [])
          ].slice(0, 20);
          ovrChanged = true;
          physicalDropped = true;

          const skillDec = processSkillDeclineCheck(p, nextDate, true);
          p.skills = skillDec.player.skills;
          p.skillHistory = skillDec.player.skillHistory;
          if (skillDec.declineNoticeMessage && p.clubId === userClubId) {
            skillDeclineNotices.push(skillDec.declineNoticeMessage);
          }
        }
      }

      if (p.age >= 40 && p.ovr >= 80) {
        p.exactOvr = Math.min(p.exactOvr ?? p.ovr, 78.0);
        p.ovr = Math.min(p.ovr, 78);
        p.potential = Math.min(p.potential ?? 78, 78);
        ovrChanged = true;
      }

      const retAnnProb = p.age >= 40 ? 0.16 : p.age >= 38 ? 0.08 : 0.018;
      if (p.age >= 35 && !p.retirementAnnounced && !p.isRetired && isRetAnnMonth && Math.random() < retAnnProb) {
        p.retirementAnnounced = true;
        p.retirementDate = `${seasonEndYear}-06-30`;
        p.retirementReason = p.age >= 38 ? '年齢による体力の限界とキャリアの節目' : '新世代へのバトンタッチと指導者への転身';

        retirementNewsList.push({
          id: `news_ret_ann_${Date.now()}_${p.id}`,
          date: nextDate,
          headline: `【現役引退表明】${p.name}（${p.age}歳）、今シーズン限りでの現役引退を発表`,
          body: `長年にわたりフットボール界を牽引してきた名手${p.name}が記者会見を開き、今季終了（${p.retirementDate}）をもってプロ現役生活に終止符を打つことを正式表明しました。「最後までクラブのために全力を尽くす」と語り、サポーターから温かい拍手が送られました。`,
          category: 'press',
          relatedClubId: p.clubId,
          relatedPlayerId: p.id,
          importance: p.clubId === userClubId ? 'high' : 'medium'
        });
      }
    }

    let curPlayer = p;
    const shouldUpdateMonthlyValuation =
      isFirstOfMonth &&
      (p.clubId === userClubId || (p.stats?.appearances || 0) > 0 || p.isTransferListed || p.ovr >= 82 || nextMonthNum % 3 === 1);
    if (ovrChanged || shouldUpdateMonthlyValuation) {
      const synced = syncPlayerGkAttributes(p);
      curPlayer = recalculateDynamicMarketValue(
        synced,
        nextDate,
        physicalDropped ? '加齢に伴う評価調整' : ovrChanged ? '能力成長に伴う市場価値上昇' : '月次市場評価更新',
        state.clubs[p.clubId]?.league
      );
      if (curPlayer !== p) {
        updatedPlayers[pid] = curPlayer;
      }
    }

    if (curPlayer.isLoaned && curPlayer.loanEndDate && curPlayer.loanEndDate <= nextDate) {
      const parentClubId = curPlayer.loanFromClubId || curPlayer.parentClubId;
      const loanClubId = curPlayer.clubId;
      const parentClub = parentClubId ? state.clubs[parentClubId] : null;
      const loanClub = state.clubs[loanClubId];

      if (parentClub && loanClub) {
        loanClub.playerIds = loanClub.playerIds.filter(id => id !== curPlayer.id);
        if (!parentClub.playerIds.includes(curPlayer.id)) {
          parentClub.playerIds.push(curPlayer.id);
        }

        const usedNumsInParent = new Set<number>();
        for (const pid of parentClub.playerIds) {
          if (pid === curPlayer.id) continue;
          const sn = state.players[pid]?.shirtNumber;
          if (typeof sn === 'number' && sn >= 1 && sn <= 99) usedNumsInParent.add(sn);
        }
        curPlayer.shirtNumber = assignAvailableShirtNumber(
          usedNumsInParent,
          curPlayer.position === 'GK',
          curPlayer.shirtNumber >= 1 && curPlayer.shirtNumber <= 99 ? curPlayer.shirtNumber : 19
        );
        if (isJLeagueClub(parentClub)) {
          curPlayer.rareSkills = [];
        }
        curPlayer.clubId = parentClub.id;
        curPlayer.currentClubId = parentClub.id;
        curPlayer.joinedClubDate = nextDate;
        curPlayer.isLoaned = false;
        curPlayer.loanFromClubId = undefined;
        curPlayer.loanEndDate = undefined;
        curPlayer.loanOptionBuyFee = undefined;
        curPlayer.squadStatus = 'OUT_OF_SQUAD';

        loanClub.tactics = purgeDepartedPlayersFromTactics(loanClub.tactics, loanClub.id, loanClub.playerIds, updatedPlayers);
        if (userClubId && loanClub.id === userClubId) {
          state.tactics = purgeDepartedPlayersFromTactics(state.tactics, loanClub.id, loanClub.playerIds, updatedPlayers) || state.tactics;
        }

        if (!state.transferHistory) state.transferHistory = [];
        const appointmentDate = state.managerAppointmentDate || state.manager?.managerAppointmentDate;
        const timingTag: 'pre_appointment' | 'post_appointment' =
          appointmentDate && nextDate < appointmentDate ? 'pre_appointment' : 'post_appointment';
        const loanReturnId = `tr_loan_return_${Date.now()}_${curPlayer.id}`;
        state.transferHistory.unshift({
          id: loanReturnId,
          date: nextDate,
          playerId: curPlayer.id,
          playerName: curPlayer.name,
          sellerClubId: loanClub.id,
          buyerClubId: parentClub.id,
          fee: 0,
          type: 'loan_return',
          timingTag,
          managerClubId: userClubId || undefined
        });
        curPlayer.transferHistory = [
          {
            id: loanReturnId,
            date: nextDate,
            season: state.season,
            fromClubId: loanClub.id,
            fromClubName: loanClub.name,
            toClubId: parentClub.id,
            toClubName: parentClub.name,
            fee: 0,
            type: 'loan_return'
          },
          ...(Array.isArray(curPlayer.transferHistory) ? curPlayer.transferHistory : [])
        ];

        const headline = `【レンタル復帰】${curPlayer.name}が期限付き移籍期間満了に伴い${parentClub.name}へ復帰`;
        loanReturnNews.push({
          id: `news_loan_ret_${Date.now()}_${curPlayer.id}`,
          date: nextDate,
          headline,
          body: `期限付き移籍期間の終了。${curPlayer.name}が${loanClub.name}でのレンタル期間を満了し、所属元の${parentClub.name}へ復帰しました。`,
          category: 'transfer',
          relatedClubId: parentClub.id,
          relatedPlayerId: curPlayer.id,
          importance: 'high'
        });

        if (userClubId && (parentClub.id === userClubId || loanClub.id === userClubId)) {
          userLoanReturnEvents.push({
            player: { ...curPlayer },
            isReturnToUser: parentClub.id === userClubId,
            otherClub: parentClub.id === userClubId ? loanClub : parentClub
          });
        }
      }
    }
  }

  state.players = updatedPlayers;
  if (recoveryNewsList.length > 0) {
    state.news = [...recoveryNewsList, ...state.news];
  }
  if (retirementNewsList.length > 0) {
    state.news = [...retirementNewsList, ...state.news];
  }
  if (loanReturnNews.length > 0) {
    state.news = [...loanReturnNews, ...state.news];
  }
  if (injuryNews) {
    state.news = [injuryNews, ...state.news];
  }

  for (const ev of userLoanReturnEvents) {
    state = upsertTransferRumorAndPost(state, {
      scenario: ev.isReturnToUser ? 'loan_signing' : 'loan_departure',
      player: ev.player,
      otherClub: ev.otherClub,
      estimatedFee: 0,
      transferTypeLabel: ev.isReturnToUser ? 'レンタル復帰合流' : 'レンタル期間満了退団',
      transferEventKey: `loan_ret:${ev.player.id}:${nextDate}`,
      skipNewsFeedItem: true
    });
  }

  // Monthly Club Cashflow Settlement (1st of every month: Gate receipts + TV/Sponsor vs 4.33w Wages)
  if (isFirstOfMonth) {
    const prevDay = addDays(nextDate, -1);
    const prevMonthPrefix = prevDay.slice(0, 7);
    const homeMatchCounts = new Map<string, number>();
    for (const fx of state.fixtures) {
      if (fx.status === 'finished' && fx.date && fx.date.startsWith(prevMonthPrefix) && fx.homeClubId) {
        homeMatchCounts.set(fx.homeClubId, (homeMatchCounts.get(fx.homeClubId) || 0) + 1);
      }
    }

    const updatedClubs = { ...state.clubs };
    let userCashflowEntry: {
      month: string;
      clubId: string;
      gateReceipts: number;
      tvAndSponsor: number;
      wagesPaid: number;
      netCashflow: number;
      budgetImpact: number;
      closingBudget: number;
    } | null = null;

    for (const cid in updatedClubs) {
      const club = updatedClubs[cid];
      if (!club || club.id === 'free_agent' || club.isTournamentOnly || (club.league as string) === 'uefa-tournament') continue;

      const weeklySpend = club.currentWageSpend || 0;
      const staffBonus = cid === userClubId ? getStaffBonuses(state.clubStaff || []) : { monthlyPayroll: 0, growthBonusPct: 0, scoutAccuracyPct: 0, recoveryBonusPct: 0 };
      const wagesPaid = Math.round(weeklySpend * 4.33) + staffBonus.monthlyPayroll;
      const homeMatches = homeMatchCounts.get(cid) || 0;
      const cap = club.stadiumCapacity || 18000;
      const rep = club.reputation || 65;
      const divMult = club.division === 3 ? 0.55 : club.division === 2 ? 0.72 : 1.0;
      const top5Mult = ['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1'].includes(club.league) ? 1.55 : 1.0;
      let gateReceipts: number;
      if (cid === userClubId && typeof state.ticketPriceLevel === 'number' && state.ticketPriceLevel > 0) {
        const est = computeMatchAttendanceAndGate(club, state.ticketPriceLevel, false, state.fanApproval ?? 60);
        gateReceipts = Math.round(homeMatches * est.gateReceiptPerMatch);
      } else {
        const fillRate = Math.max(0.45, Math.min(0.96, 0.45 + (rep - 50) * 0.011));
        const avgTicket = Math.round(22 * divMult * top5Mult);
        gateReceipts = Math.round(homeMatches * cap * fillRate * avgTicket);
      }

      // Commercial + TV broadcast monthly distribution calibrated to sustain clubs with realistic wage & upkeep drag
      const baseMonthlyRev = Math.round((club.wageBudget || weeklySpend || 100000) * 3.9);
      const repBonus = Math.round(Math.max(0, rep - 60) * 14000 * divMult * top5Mult);
      const tvAndSponsor = baseMonthlyRev + repBonus;

      // Automatic monthly infrastructure/operating upkeep on large unspent transfer reserves
      const prevBudget = club.transferBudget || 0;
      const annualWageBaseline = Math.max(4_000_000, (club.wageBudget || weeklySpend || 100000) * 52);
      const excessCashThreshold = Math.max(30_000_000, annualWageBaseline * 1.15);
      const excessUpkeep = prevBudget > excessCashThreshold
        ? Math.round((prevBudget - excessCashThreshold) * 0.028)
        : 0;

      const netCashflow = gateReceipts + tvAndSponsor - wagesPaid - excessUpkeep;
      // Apply operational net impact conservatively to transfer/operating budget (never negative)
      const rawBudgetImpact = Math.max(-4_500_000, Math.min(2_200_000, Math.round(netCashflow * 0.42)));
      const nextBudget = Math.max(0, Math.round(prevBudget + rawBudgetImpact));
      const actualBudgetDelta = nextBudget - prevBudget;

      updatedClubs[cid] = {
        ...club,
        transferBudget: nextBudget
      };

      if (cid === userClubId) {
        userCashflowEntry = {
          month: prevMonthPrefix,
          clubId: cid,
          gateReceipts,
          tvAndSponsor,
          wagesPaid,
          netCashflow,
          budgetImpact: actualBudgetDelta,
          closingBudget: nextBudget
        };
      }
    }

    state = {
      ...state,
      clubs: updatedClubs,
      ...(userCashflowEntry
        ? {
            monthlyCashflowHistory: [
              userCashflowEntry,
              ...(state.monthlyCashflowHistory || []).filter(e => e.month !== userCashflowEntry!.month)
            ].slice(0, 24)
          }
        : {})
    };
    if (userCashflowEntry) {
      state = recordUserFinancialLedgerEntry(state, {
        id: `led_monthly_${userCashflowEntry.month}_${userCashflowEntry.clubId}`,
        date: nextDate,
        clubId: userCashflowEntry.clubId,
        category: 'monthly_operating',
        amount: userCashflowEntry.budgetImpact,
        description: `月次収支精算 (${userCashflowEntry.month})`,
        meta: {
          gateReceipts: userCashflowEntry.gateReceipts,
          tvAndSponsor: userCashflowEntry.tvAndSponsor,
          wagesPaid: userCashflowEntry.wagesPaid,
          netCashflow: userCashflowEntry.netCashflow
        }
      });
    }

    // AI Oversized Squad Mutual Release (Bug 14): clubs with >= 29 players occasionally release 1 fringe player
    const oversizedAiClubs = Object.values(state.clubs).filter(
      c =>
        c.id !== userClubId &&
        c.id !== 'free_agent' &&
        !c.isTournamentOnly &&
        (c.league as string) !== 'uefa-tournament' &&
        (c.playerIds?.length || 0) >= 29
    );
    for (const aiClub of oversizedAiClubs.slice(0, 2)) {
      if (Math.random() > 0.35) continue;
      const gkCount = aiClub.playerIds.filter(id => state.players[id]?.position === 'GK').length;
      const squadPlayers = aiClub.playerIds
        .map(id => state.players[id])
        .filter((p): p is Player => Boolean(p && !p.isLoaned && !p.isRetired && (p.position !== 'GK' || gkCount > 2)));
      const fringe = squadPlayers
        .filter(p => p.squadStatus === 'OUT_OF_SQUAD' || p.squadStatus === 'RESERVE')
        .sort((a, b) => a.ovr - b.ovr)[0];
      if (fringe && aiClub.transferBudget >= calculateContractTerminationFee(fringe)) {
        const relRes = terminatePlayerContract(state, fringe.id, { isAi: true, clubId: aiClub.id });
        if (relRes.success) {
          state = relRes.updatedState;
        }
      }
    }
  }

  // Autonomous AI Transfers & Shortlist-Only Competing Offers
  state = simulateAITransfers(state);
  state = processShortlistCompetingOffers(state, nextDate);

  // Process Pending Transfers (Requirement 10)
  const pendingTransfers = state.pendingTransfers || [];
  const remainingPending: PendingTransfer[] = [];
  const pendingExecutedNews: NewsItem[] = [];
  const userPendingEvents: Array<{ player: Player; otherClub: Club | null; isIncoming: boolean; transfer: PendingTransfer }> = [];

  pendingTransfers.forEach(t => {
    if (nextDate >= t.joinDate) {
      const p = state.players[t.playerId];
      const buyer = state.clubs[t.buyerClubId];
      const seller = state.clubs[t.sellerClubId];
      if (p && buyer) {
        if (seller) {
          seller.playerIds = seller.playerIds.filter(id => id !== p.id);
        }
        if (!buyer.playerIds.includes(p.id)) {
          buyer.playerIds.push(p.id);
        }
        // Deduplicate shirt number inside buyer club on pending transfer arrival
        const usedNumsInBuyer = new Set<number>();
        for (const pid of buyer.playerIds) {
          if (pid === p.id) continue;
          const sn = state.players[pid]?.shirtNumber;
          if (typeof sn === 'number' && sn >= 1 && sn <= 99) usedNumsInBuyer.add(sn);
        }
        p.shirtNumber = assignAvailableShirtNumber(
          usedNumsInBuyer,
          p.position === 'GK',
          p.shirtNumber >= 1 && p.shirtNumber <= 99 ? p.shirtNumber : 19
        );
        // Strip rareSkills if arriving at a J-League club
        if (isJLeagueClub(buyer)) {
          p.rareSkills = [];
        }
        // Snapshot prior-club stats before resetting for new club stint
        const isClubSwitch = seller?.id !== buyer.id;
        if (isClubSwitch && p.stats && (p.stats.appearances > 0 || p.stats.minutes > 0 || p.stats.goals > 0)) {
          p.seasonHistory = [
            ...(p.seasonHistory || []),
            {
              seasonId: state.season,
              seasonName: `${state.season} (移籍前)`,
              clubId: seller?.id || p.clubId,
              clubName: seller?.name || '前所属',
              appearances: p.stats.appearances,
              starts: p.stats.starts,
              minutes: p.stats.minutes,
              goals: p.stats.goals,
              assists: p.stats.assists,
              avgRating: p.stats.avgRating,
              yellowCards: p.stats.yellowCards,
              redCards: p.stats.redCards,
              cleanSheets: p.stats.cleanSheets,
              saves: p.stats.saves || 0,
              goalsConceded: p.stats.goalsConceded || 0
            }
          ];
          p.stats = {
            appearances: 0,
            starts: 0,
            minutes: 0,
            goals: 0,
            assists: 0,
            cleanSheets: 0,
            yellowCards: 0,
            redCards: 0,
            avgRating: 0,
            saves: 0,
            goalsConceded: 0
          };
          p.competitionStats = {};
        }
        p.clubId = buyer.id;
        p.currentClubId = buyer.id;
        p.joinedClubDate = nextDate;
        p.contractYears = t.contractYears;
        p.wage = t.wage;
        p.squadStatus = 'RESERVE';
        p.isTransferListed = false;
        p.transferHistory = [
          {
            id: `ptr_pending_${Date.now()}_${p.id}`,
            date: nextDate,
            season: state.season,
            fromClubId: seller?.id || 'free_agent',
            fromClubName: seller?.name || 'フリーエージェント',
            toClubId: buyer.id,
            toClubName: buyer.name,
            fee: t.fee || 0,
            type: t.type.includes('loan') ? 'loan' : 'permanent'
          },
          ...(Array.isArray(p.transferHistory) ? p.transferHistory : [])
        ];

        pendingExecutedNews.push({
          id: `news_pending_exec_${Date.now()}_${p.id}`,
          date: nextDate,
          headline: `【正式加入】内定の${p.name}が${buyer.name}へ合流！`,
          body: `事前合意に基づき、${p.name}が本日付で${buyer.name}へ正式加入しました。早速トップチームの練習に合流しています。`,
          category: 'transfer',
          relatedClubId: buyer.id,
          relatedPlayerId: p.id,
          importance: 'high'
        });

        if (userClubId && (buyer.id === userClubId || seller?.id === userClubId)) {
          const isIncoming = buyer.id === userClubId;
          userPendingEvents.push({
            player: { ...p },
            otherClub: isIncoming ? (seller || null) : buyer,
            isIncoming,
            transfer: t
          });
        }
      }
    } else {
      remainingPending.push(t);
    }
  });
  state.pendingTransfers = remainingPending;
  if (pendingExecutedNews.length > 0) {
    state.news = [...pendingExecutedNews, ...state.news];
  }
  for (const pev of userPendingEvents) {
    const isLoanT = pev.transfer.type.includes('loan');
    state = upsertTransferRumorAndPost(state, {
      scenario: pev.isIncoming
        ? (isLoanT ? 'loan_signing' : 'official_signing')
        : (isLoanT ? 'loan_departure' : 'official_departure'),
      player: pev.player,
      otherClub: pev.otherClub,
      estimatedFee: pev.transfer.fee,
      contractYears: pev.transfer.contractYears,
      transferTypeLabel: pev.isIncoming ? '合意済み選手・正式加入' : '合意済み移籍・正式合流',
      transferEventKey: `pending_join:${pev.player.id}:${nextDate}`,
      skipNewsFeedItem: true,
      forceCreateInterview: true,
      isMajorStory: true
    });
  }

  // Ballon d'Or November Event Check (Nominees in early Nov, Winner in late Nov)
  const bdorResult = checkAndAdvanceBallonDor(state, nextDate);
  if (bdorResult.newsItem) {
    state.news = [bdorResult.newsItem, ...state.news];
  }
  if (bdorResult.updatedState && Object.keys(bdorResult.updatedState).length > 0) {
    state = { ...state, ...bdorResult.updatedState };
  }

  // Update tournament competition statuses based on date (Requirement 4)
  if (state.tournaments) {
    const updatedTournaments = { ...state.tournaments };
    let tournamentUpdated = false;
    Object.values(updatedTournaments).forEach(t => {
      if (t.status === 'not_started' && nextDate >= t.startDate) {
        t.status = 'in_progress';
        tournamentUpdated = true;
      }
    });
    if (tournamentUpdated) {
      state.tournaments = updatedTournaments;
    }
  }

  // European Knockout Seeding (Top 8 get 1-month bye in Feb, 9-24 play PO) & Promotion Playoff Scheduling
  if (nextMonthNum >= 1 && nextMonthNum <= 6) {
    populateEuropeanKnockoutFixtures(state);
    advanceEuropeanPlayoffWinnersToRoundOf16(state);
  }
  if (nextMonthNum === 5 || nextMonthNum === 6 || nextMonthNum === 11 || nextMonthNum === 12) {
    scheduleSecondDivisionPlayoffs(state);
  }

  // Ensure multi-year Summer Tour invitations are populated every June/July pre-season window without duplicates
  const nextDateYear = parseInt(nextDate.slice(0, 4), 10) || 2026;
  const nextMmDd = nextDate.slice(5);
  if (
    state.userClubId &&
    state.clubs[state.userClubId] &&
    nextMmDd >= '06-25' &&
    nextMmDd <= '07-15' &&
    !state.selectedPreSeason &&
    (!state.preSeasonTournament || state.preSeasonTournament.seasonYear !== nextDateYear)
  ) {
    const hasForYear =
      Array.isArray(state.preSeasonInvitations) &&
      state.preSeasonInvitations.length > 0 &&
      state.preSeasonInvitations.every(inv => inv.seasonYear === nextDateYear);
    if (!hasForYear) {
      state = {
        ...state,
        preSeasonInvitations: generatePreSeasonInvitations(
          state.clubs[state.userClubId],
          state.clubs,
          state.manager,
          nextDateYear
        )
      };
    }
  }

  // National Team Career daily checks: offers, friendly invites, pre-window alerts, competitions & windows
  state = ensureNationalWorldState(state);
  state = evaluateNationalTeamOffers(state);
  if (state.nationalManager?.status === 'active') {
    const activeCode = state.nationalManager.activeNationCode;
    const extendedFixtures = buildScheduledNationalFixturesForNation(state, activeCode);
    if (extendedFixtures.length !== (state.nationalFixtures || []).length) {
      state = { ...state, nationalFixtures: extendedFixtures };
    }
    state = generateNationalFriendlyInvitations(state);

    const activeNm = state.nationalManager;
    const upcomingWin = getNextOrActiveInternationalWindow(state, nextDate);
    if (upcomingWin && activeNm && !activeNm.isSquadAnnounced) {
      const daysUntilWin = daysBetweenDates(nextDate, upcomingWin.startDate);
      if (daysUntilWin >= 0 && daysUntilWin <= 5) {
        const prepNewsId = `news_nt_prep_${upcomingWin.id}_${activeCode}`;
        if (!state.news.some(n => n.id === prepNewsId)) {
          state = {
            ...state,
            news: [
              {
                id: prepNewsId,
                date: nextDate,
                headline: `【代表招集準備】${upcomingWin.label}（${upcomingWin.startDate}〜）のメンバー発表時期が迫る`,
                body: `${activeNm.flag} ${activeNm.nationName}代表は${upcomingWin.startDate}開幕の${upcomingWin.label}に向けて招集メンバーの最終選考段階に入っています。代表画面から招集リストを確定・発表できます。`,
                category: 'board',
                importance: 'medium'
              },
              ...state.news
            ]
          };
        }
      }
    }
  }

  state = processDailyNationalCompetitions(state, nextDate);

  // Settle any scheduled non-user AI national fixtures due today and apply provisional FIFA points immediately
  const activeNtForAi = state.nationalManager?.status === 'active' ? state.nationalManager.activeNationCode : undefined;
  const dueAiNtFixtures = (state.nationalFixtures || []).filter(
    f =>
      f.status === 'upcoming' &&
      f.date <= nextDate &&
      (!activeNtForAi || (f.homeNationCode !== activeNtForAi && f.awayNationCode !== activeNtForAi))
  );
  if (dueAiNtFixtures.length > 0) {
    const rankLookup = new Map((state.fifaRankings || []).map(r => [r.nationCode, r]));
    const settledAiFixtures: MatchFixture[] = [];
    const updatedNtList = (state.nationalFixtures || []).map(f => {
      if (
        f.status !== 'upcoming' ||
        f.date > nextDate ||
        (activeNtForAi && (f.homeNationCode === activeNtForAi || f.awayNationCode === activeNtForAi))
      ) {
        return f;
      }
      const hPts = rankLookup.get(f.homeNationCode || '')?.points ?? 1400;
      const aPts = rankLookup.get(f.awayNationCode || '')?.points ?? 1400;
      const diff = hPts - aPts;
      let seedVal = 19;
      for (let i = 0; i < f.id.length; i++) seedVal = (seedVal * 31 + f.id.charCodeAt(i)) % 100000;
      const r1 = (seedVal % 97) / 97;
      const r2 = ((seedVal * 7) % 89) / 89;
      const homeBase = diff > 120 ? 1.8 : diff > 40 ? 1.4 : diff < -120 ? 0.7 : 1.1;
      const awayBase = diff < -120 ? 1.7 : diff < -40 ? 1.3 : diff > 120 ? 0.6 : 1.0;
      const finished: MatchFixture = {
        ...f,
        status: 'finished',
        homeScore: Math.max(0, Math.min(5, Math.round(homeBase + (r1 - 0.35) * 1.8))),
        awayScore: Math.max(0, Math.min(5, Math.round(awayBase + (r2 - 0.35) * 1.6)))
      };
      settledAiFixtures.push(finished);
      return finished;
    });
    state = { ...state, nationalFixtures: updatedNtList };
    for (const fx of settledAiFixtures) {
      state = applyProvisionalFifaPointsForMatch(state, fx);
    }
  }

  state = processCompletedInternationalWindows(state, nextDate);

  const fatigueRateSetting = state.settings?.career?.fatigueAccumulationRate;
  const fatigueRateMultiplier =
    fatigueRateSetting === 'low' ? 0.78 : fatigueRateSetting === 'high' ? 1.25 : 1.0;

  // Check if User has a National Team Match today
  const activeNtCode = state.nationalManager?.status === 'active' ? state.nationalManager.activeNationCode : undefined;
  const userNationalFixture = activeNtCode
    ? (state.nationalFixtures || []).find(
        f => f.date === nextDate && f.status === 'upcoming' && (f.homeNationCode === activeNtCode || f.awayNationCode === activeNtCode)
      )
    : undefined;

  let userSimulatedFixture: MatchFixture | undefined;

  if (userNationalFixture) {
    const shouldStopImportant = Boolean(options?.stopBeforeImportantMatch && isImportantUserMatch(userNationalFixture, state));
    if (!autoSimulateUserMatch || shouldStopImportant) {
      state = refreshOpponentAnalysisForUpcomingFixtures(state);
      const oppName = userNationalFixture.homeNationCode === activeNtCode
        ? userNationalFixture.awayClubName
        : userNationalFixture.homeClubName;
      return {
        updatedState: state,
        stoppedReason: shouldStopImportant
          ? `【重要な試合前停止】${oppName} との国際試合（${userNationalFixture.competitionName || '代表戦'}）の前に進行を停止しました。`
          : `【代表戦 MATCH DAY】本日 ${oppName} との国際試合が予定されています！`,
        hasUserMatchToday: true,
        userMatchFixture: userNationalFixture,
        dayEvents
      };
    } else {
      const ntEntities = buildMatchEntitiesForNationalFixture(state, userNationalFixture);
      const simRes = simulateFullMatch(
        userNationalFixture,
        ntEntities.homeClub,
        ntEntities.awayClub,
        ntEntities.homeTactics,
        ntEntities.awayTactics,
        ntEntities.mergedPlayers,
        undefined,
        {
          fatigueRateMultiplier,
          skipAutoSubsForClubId: state.autoSubstitutionEnabled === false ? `nt_${activeNtCode}` : undefined
        }
      );
      state = applyMatchResultToWorld(state, simRes.fixture, simRes.updatedPlayers);
      userSimulatedFixture = simRes.fixture;
      dayEvents.push({
        date: nextDate,
        type: 'match',
        message: `${simRes.fixture.homeClubName || '代表'} ${simRes.fixture.homeScore ?? 0}-${simRes.fixture.awayScore ?? 0} ${simRes.fixture.awayClubName || '対戦相手'}`
      });
    }
  }

  // -------------------------------------------------------------
  // 【1 & 3. 試合シミュレーション：ユーザー戦・AI戦の完全処理（衝突解消・期限切れ安全処理）】
  // -------------------------------------------------------------
  const isConcreteClubPair = (f: MatchFixture) =>
    Boolean(f.homeClubId && f.awayClubId && f.homeClubId !== 'tbd' && f.awayClubId !== 'tbd' && state.clubs[f.homeClubId] && state.clubs[f.awayClubId]);

  const isUserSideMatch = (f: MatchFixture) =>
    Boolean(state.userClubId && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId));

  const compPriority = (f: MatchFixture) => {
    if (f.competition === 'ucl' || f.competition === 'uel' || f.competition === 'uecl') return 4;
    if (f.competition.includes('cup') || ['copa-del-rey', 'coppa-italia', 'dfb-pokal', 'coupe-de-france', 'taca-de-portugal', 'knvb-beker'].includes(f.competition)) return 3;
    if (f.competition === 'pre-season') return 1;
    return 2;
  };

  const findNextFreeDateForMatch = (homeClubId: string, awayClubId: string, startIso: string): string => {
    const occupied = new Set<string>();
    for (const fx of state.fixtures) {
      if (fx.status !== 'finished' && (fx.homeClubId === homeClubId || fx.awayClubId === homeClubId || fx.homeClubId === awayClubId || fx.awayClubId === awayClubId)) {
        occupied.add(fx.date);
      }
    }
    for (let off = 1; off <= 7; off++) {
      const cand = addDays(startIso, off);
      if (!occupied.has(cand)) return cand;
    }
    return addDays(startIso, 2);
  };

  const overdueAiFixtures: MatchFixture[] = [];
  const overdueUserFixtures: MatchFixture[] = [];
  const dueUserFixturesRaw: MatchFixture[] = [];
  const pendingAiFixtures: MatchFixture[] = [];

  for (const f of state.fixtures) {
    if (f.status !== 'upcoming' || f.date > nextDate) continue;
    if (!isConcreteClubPair(f)) continue;
    const isUser = isUserSideMatch(f);
    if (!isUser) {
      if (f.date < nextDate) overdueAiFixtures.push(f);
      else pendingAiFixtures.push(f);
    } else {
      if (f.date < nextDate) {
        overdueUserFixtures.push(f);
        if (autoSimulateUserMatch) dueUserFixturesRaw.push(f);
      } else {
        dueUserFixturesRaw.push(f);
      }
    }
  }

  const touchedLeaguesToday = new Set<LeagueKey>();
  if (overdueAiFixtures.length > 0) {
    const overdueRes = runBatchFixtures(state, overdueAiFixtures, fatigueRateMultiplier);
    state = overdueRes.state;
    overdueRes.touchedLeagues.forEach(lk => touchedLeaguesToday.add(lk));
  }

  if (overdueUserFixtures.length > 0 && !autoSimulateUserMatch) {
    // Re-anchor any missed/overdue concrete user match onto today so the user never loses it
    const overdueIds = new Set(overdueUserFixtures.map(f => f.id));
    state.fixtures = state.fixtures.map(f =>
      overdueIds.has(f.id) ? { ...f, date: nextDate, isUserMatch: true } : f
    );
    dueUserFixturesRaw.push(...overdueUserFixtures.map(f => ({ ...f, date: nextDate, isUserMatch: true })));
  }

  let dueUserFixtures = dueUserFixturesRaw;
  if (dueUserFixtures.length > 0) {
    dueUserFixtures = [...dueUserFixtures].sort((a, b) => {
      const pDiff = compPriority(b) - compPriority(a);
      if (pDiff !== 0) return pDiff;
      return a.date.localeCompare(b.date);
    });

    const primaryUserCandidate = dueUserFixtures[0];
    const shouldStopImportantClub = Boolean(
      autoSimulateUserMatch &&
      options?.stopBeforeImportantMatch &&
      dueUserFixtures.some(df => isImportantUserMatch(df, state))
    );

    if (!autoSimulateUserMatch || shouldStopImportantClub) {
      // If two user fixtures collided on the exact same date, defer the lower-priority match +1..+7 days
      if (dueUserFixtures.length > 1) {
        const primary = primaryUserCandidate;
        const deferredUpdates = new Map<string, string>();
        dueUserFixtures.slice(1).forEach(sec => {
          deferredUpdates.set(sec.id, findNextFreeDateForMatch(sec.homeClubId, sec.awayClubId, nextDate));
        });
        state.fixtures = state.fixtures.map(f =>
          deferredUpdates.has(f.id)
            ? { ...f, date: deferredUpdates.get(f.id)!, isUserMatch: true }
            : f.id === primary.id
              ? { ...f, isUserMatch: true }
              : f
        );
      }

      const primaryUserFixture = state.fixtures.find(f => f.id === dueUserFixtures[0].id) || dueUserFixtures[0];
      state = refreshOpponentAnalysisForUpcomingFixtures(state);

      if (
        primaryUserFixture.isFinal ||
        (primaryUserFixture.round && (primaryUserFixture.round.includes('決勝') || primaryUserFixture.round.toLowerCase().includes('final')))
      ) {
        recordMilestoneBackupSync(
          state,
          'important_event',
          `${primaryUserFixture.competitionName || primaryUserFixture.round || '決勝'} 前`,
          `match_${primaryUserFixture.id}`
        );
      }

      const oppClubId = primaryUserFixture.homeClubId === state.userClubId ? primaryUserFixture.awayClubId : primaryUserFixture.homeClubId;

      let type2Notice = '';
      if (state.userClubId) {
        const userClubSquadIds = state.clubs[state.userClubId]?.playerIds || [];
        const unavailableType2 = userClubSquadIds
          .map(id => state.players[id])
          .filter((p): p is Player => Boolean(p && p.isType2Registered && isType2PlayerUnavailableOnDate(p, nextDate)));
        if (unavailableType2.length > 0) {
          type2Notice = ` (⚠️ 2種登録: ${unavailableType2.map(p => p.name).join('、')}選手は高校公式戦のため出場不可)`;
        }
      }

      const oppLabel = state.clubs[oppClubId]?.shortName || state.clubs[oppClubId]?.name || '対戦相手';
      return {
        updatedState: state,
        stoppedReason: shouldStopImportantClub
          ? `【重要な試合前停止】${oppLabel}戦（${primaryUserFixture.competitionName || primaryUserFixture.round || '注目試合'}）の前に進行を停止しました。`
          : `【MATCH DAY】本日 ${oppLabel} 戦が予定されています！${type2Notice}`,
        hasUserMatchToday: true,
        userMatchFixture: { ...primaryUserFixture, isUserMatch: true },
        dayEvents
      };
    } else {
      // Simulate all due user fixtures cleanly during fast-forward
      const userAutoSub = state.settings?.match?.defaultAutoSub ?? state.autoSubstitutionEnabled ?? true;
      const userBatchRes = runBatchFixtures(state, dueUserFixtures, fatigueRateMultiplier, {
        allowUserTactics: true,
        userAutoSub
      });
      state = userBatchRes.state;
      userBatchRes.touchedLeagues.forEach(lk => touchedLeaguesToday.add(lk));
      for (const simFix of userBatchRes.simulatedUserFixtures) {
        userSimulatedFixture = simFix;
        const hClub = state.clubs[simFix.homeClubId];
        const aClub = state.clubs[simFix.awayClubId];
        dayEvents.push({
          date: nextDate,
          type: 'match',
          message: `${hClub?.shortName || hClub?.name || simFix.homeClubId} ${simFix.homeScore ?? 0}-${simFix.awayScore ?? 0} ${aClub?.shortName || aClub?.name || simFix.awayClubId}`
        });
      }
    }
  }

  // Simulate all AI fixtures due today across all competitions (with concrete non-tbd clubs)
  if (pendingAiFixtures.length > 0) {
    const aiBatchRes = runBatchFixtures(state, pendingAiFixtures, fatigueRateMultiplier);
    state = aiBatchRes.state;
    aiBatchRes.touchedLeagues.forEach(lk => touchedLeaguesToday.add(lk));
  }

  if (touchedLeaguesToday.size > 0) {
    state.standings = rebuildStandingsFromMatchResults(state.fixtures, state.clubs, state.standings, state.season, touchedLeaguesToday);
  }

  // Dynamic Season Transition check (Specification 8 & 9: 7月のシーズン更新と昇降格・2年目以降のプレシーズン開始)
  const currentSeasonYear = parseInt(state.season.split('/')[0], 10) || 2026;
  const seasonString = `${currentSeasonYear}/${String(currentSeasonYear + 1).slice(2)}`;

  if (nextDate.endsWith('-07-01') || (nextDate >= `${currentSeasonYear + 1}-07-01` && state.season === seasonString)) {
    // Simulate any remaining unplayed fixtures from the previous season using matchEngine before rollover
    const remainingPastConcrete: MatchFixture[] = [];
    for (const f of state.fixtures) {
      if (f.status === 'upcoming' && f.date < nextDate) {
        if (state.clubs[f.homeClubId] && state.clubs[f.awayClubId]) {
          remainingPastConcrete.push(f);
        } else {
          f.status = 'finished';
          f.isResultApplied = true;
        }
      }
    }
    if (remainingPastConcrete.length > 0) {
      const remRes = runBatchFixtures(state, remainingPastConcrete, fatigueRateMultiplier);
      state = remRes.state;
      if (remRes.touchedLeagues.size > 0) {
        state.standings = rebuildStandingsFromMatchResults(state.fixtures, state.clubs, state.standings, state.season, remRes.touchedLeagues);
      }
    }

    // Milestone backup right before season end rollover
    recordMilestoneBackupSync(
      state,
      'season_end',
      `${state.season} シーズン終了時`,
      `season_end_${state.season}`
    );

    const euroQual = calculateEuropeanQualifications(state);
    const nextEuroQual: GameWorldState['europeanQualifications'] = {
      uclClubIds: euroQual.uclClubs,
      uelClubIds: euroQual.uelClubs,
      ueclClubIds: euroQual.ueclClubs
    };
    const promRel = processSeasonEndPromotionsAndRelegations(state, currentSeasonYear + 1, nextEuroQual);
    state = promRel.state;
    state.europeanQualifications = nextEuroQual;
    state.news = [promRel.news, ...euroQual.news, ...state.news];

    // Consolidate new season start + summer transfer window opening into a single milestone snapshot
    recordMilestoneBackupSync(
      state,
      'season_start',
      `${state.season} シーズン開始・夏の移籍市場開幕 (${state.currentDate})`,
      `season_start_${state.season}`
    );

    if (!autoSimulateUserMatch) {
      stoppedReason = `【${state.season}新シーズン開幕】昇降格および欧州大会出場枠が確定し、新シーズンのプレシーズンツアーが開幕しました！`;
    }
  }

  // Winter transfer window opening on Jan 1 (logged in news + milestone backup)
  if (nextDate.endsWith('-01-01')) {
    recordMilestoneBackupSync(
      state,
      'transfer_window_open',
      `冬の移籍市場開幕 (${nextDate})`,
      `window_${nextDate}`
    );
  }
  if (nextDate.endsWith('-01-01') && !autoSimulateUserMatch) {
    state.news = [{
      id: `news_winter_window_open_${Date.now()}`,
      date: nextDate,
      headline: '【冬の移籍市場開幕】1月冬の移籍ウィンドウが正式オープン！',
      body: '1月1日を迎え、欧州およびJリーグの冬の移籍市場が公式に開幕しました。後半戦の巻き返しやタイトル獲得に向けた緊急補強、契約満了が迫る実力者の獲得交渉が1月31日23:59まで活発に行われます。',
      category: 'transfer',
      importance: 'high'
    }, ...state.news];
  }

  // Transfer window deadline day check (Summer: Aug 31, Winter: Jan 31)
  if ((nextDate.endsWith('-08-31') || nextDate.endsWith('-01-31')) && !autoSimulateUserMatch) {
    state.showDeadlineSummary = true;
    stoppedReason = nextDate.endsWith('-01-31')
      ? '【移籍市場最終日】冬の移籍ウィンドウのデッドラインデイを迎えました！'
      : '【移籍市場最終日】夏の移籍ウィンドウのデッドラインデイを迎えました！';
  }

  // Winter & Summer transfer window closure notifications + SNS threads
  if (nextDate.endsWith('-02-01')) {
    state.news = [{
      id: `news_winter_window_close_${Date.now()}`,
      date: nextDate,
      headline: '【冬の移籍市場閉幕】白熱の1月冬の移籍ウィンドウがクローズ！',
      body: '1月31日23:59をもって冬の移籍市場が正式に終了しました。各クラブの陣容が確定し、後半戦の優勝・残留争いが本格化します。',
      category: 'transfer',
      importance: 'high'
    }, ...state.news];
  }

  if ((currentState.isTransferWindowOpen && !state.isTransferWindowOpen) || nextDate.endsWith('-02-01')) {
    const isWinterPeriod = nextDate.slice(5, 7) <= '03';
    const hasRecentCloseNews = state.news.some(n => {
      if (!n || !/(移籍市場閉幕|移籍市場終了|移籍ウィンドウがクローズ)/.test(n.headline || '')) return false;
      const diffMs = Math.abs(Date.parse(nextDate) - Date.parse(n.date || ''));
      return Number.isFinite(diffMs) && diffMs <= 5 * 86400000;
    });
    state = upsertTransferRumorAndPost(state, {
      scenario: 'window_closed',
      transferEventKey: `window_closed:${state.season}:${isWinterPeriod ? 'winter' : 'summer'}`,
      skipNewsFeedItem: nextDate.endsWith('-02-01') || hasRecentCloseNews,
      isMajorStory: true
    });
  }

    if (userSimulatedFixture && !userSimulatedFixture.isNationalTeamMatch) {
      state = recordMatchSmartphoneUpdate(state, userSimulatedFixture);
    }

    // Salary promise deadline lifecycle: active -> expired -> (smartphone re_demanding) -> rejected (single-fire penalty)
    const expiredPromiseNotices: Array<{ id: string; date: string; type: 'contract'; title: string; message: string; relatedPlayerId: string; relatedClubId?: string; isRead: boolean }> = [];
    const expiredPromiseNews: NewsItem[] = [];
    for (const pid in state.players) {
      const pl = state.players[pid];
      const prom = pl?.salaryPromise;
      if (!prom) continue;

      // Stage 1: active passes initial deadline -> expired (single-fire mild dissatisfaction; opens re-demand window)
      if (prom.status === 'active' && nextDate > prom.deadlineDate && !prom.initialPenaltyApplied) {
        const secondDeadline = addDays(nextDate, 14);
        state.players[pl.id] = {
          ...pl,
          satisfaction: Math.max(15, (pl.satisfaction ?? 75) - 6),
          managerTrust: Math.max(15, (pl.managerTrust ?? 75) - 5),
          salaryPromise: {
            ...prom,
            status: 'expired',
            initialPenaltyApplied: true,
            secondDeadlineDate: secondDeadline
          }
        };

        if (pl.clubId === state.userClubId) {
          expiredPromiseNotices.push({
            id: `sp_notice_prom_exp_${pl.id}_${prom.id}`,
            date: nextDate,
            type: 'contract',
            title: `${pl.name}：昇給約束の期限超過`,
            message: `${pl.name}との昇給交渉期限（${prom.deadlineDate}）が過ぎました（期限切れ）。近いうちに本人から再要求DMが届く可能性があります。`,
            relatedPlayerId: pl.id,
            relatedClubId: pl.clubId,
            isRead: false
          });
        }
      } else if (
        prom.status === 're_demanding' &&
        prom.secondDeadlineDate &&
        nextDate > prom.secondDeadlineDate &&
        !prom.dissatisfactionApplied
      ) {
        // Stage 2: Re-demand left unanswered past final deadline -> rejected (single-fire final penalty + history)
        const brokenEntry = {
          id: `neg_broken_${prom.id}`,
          date: nextDate,
          type: 'promise_broken' as const,
          previousWage: pl.wage,
          newWage: pl.wage,
          note: `昇給再要求を期限内に履行せず破談（目安 €${Math.round((prom.requestedMinWage || pl.wage) / 1000)}k/週・再期限 ${prom.secondDeadlineDate}）`
        };
        const existingHist = pl.negotiationHistory || [];
        const nextHist = existingHist.some(h => h.id === brokenEntry.id)
          ? existingHist
          : [brokenEntry, ...existingHist].slice(0, 12);

        state.players[pl.id] = {
          ...pl,
          satisfaction: Math.max(10, (pl.satisfaction ?? 75) - 12),
          managerTrust: Math.max(10, (pl.managerTrust ?? 75) - 8),
          salaryPromise: {
            ...prom,
            status: 'rejected',
            resolvedDate: nextDate,
            dissatisfactionApplied: true
          },
          negotiationHistory: nextHist
        };

        if (pl.clubId === state.userClubId) {
          expiredPromiseNotices.push({
            id: `sp_notice_prom_broken_${pl.id}_${prom.id}`,
            date: nextDate,
            type: 'contract',
            title: `${pl.name}：昇給約束が拒否扱い（不履行）`,
            message: `${pl.name}の昇給再要求への対応期限（${prom.secondDeadlineDate}）を過ぎたため、選手の満足度と信頼が大幅に低下しました。`,
            relatedPlayerId: pl.id,
            relatedClubId: pl.clubId,
            isRead: false
          });
          expiredPromiseNews.push({
            id: `news_prom_broken_${pl.id}_${prom.id}`,
            date: nextDate,
            headline: `【選手不満】${pl.name}、クラブとの昇給再交渉不調に強い失望`,
            body: `${state.clubs[state.userClubId]?.name || 'クラブ'}の${pl.name}は、再要求期限（${prom.secondDeadlineDate}）までに昇給オファーが提示されなかったことに強い不満を示しています。`,
            category: 'board',
            relatedClubId: pl.clubId,
            relatedPlayerId: pl.id,
            importance: 'medium'
          });
        }
      }
    }

    if (expiredPromiseNotices.length > 0 && state.smartphone) {
      const existingNoticeIds = new Set(state.smartphone.clubNotices.map(n => n.id));
      const freshNotices = expiredPromiseNotices.filter(n => !existingNoticeIds.has(n.id));
      if (freshNotices.length > 0) {
        state.smartphone = {
          ...state.smartphone,
          clubNotices: [...freshNotices, ...state.smartphone.clubNotices].slice(0, 60)
        };
      }
    }
    if (expiredPromiseNews.length > 0) {
      const existingNewsIds = new Set(state.news.map(n => n.id));
      const freshNews = expiredPromiseNews.filter(n => !existingNewsIds.has(n.id));
      if (freshNews.length > 0) {
        state.news = [...freshNews, ...state.news].slice(0, 150);
      }
    }

    // Smartphone daily events (manager/skill notifications silenced)
    void skillDeclineNotices;
    state = processDailySmartphoneEvents(state, nextDate);
    state = processDailyTransferRumorsAndWaves(state, nextDate);
    state = evaluatePromisesDaily(state, nextDate);
    state = processSponsorContractsDaily(state, nextDate);

  // Expire stale unresolved unexpected events (> 5 days old) so delayed dialogs never pop up weeks late
  if (state.activeUnexpectedEvent) {
    const ev = state.activeUnexpectedEvent;
    const evDaysOld = ev.date ? daysBetweenDates(ev.date, nextDate) : 999;
    if (ev.resolvedChoiceId || evDaysOld > 5) {
      state.activeUnexpectedEvent = null;
    }
  }

  // Unexpected Events System (Requirement 10: 「予期せぬ出来事」) - skip triggering mid multi-day skip
  if (!state.activeUnexpectedEvent && !autoSimulateUserMatch) {
    const dailyEvent = evaluateDailyUnexpectedEvent(state);
    if (dailyEvent) {
      state.activeUnexpectedEvent = dailyEvent;
      if (!stoppedReason) {
        stoppedReason = `【予期せぬ出来事】${dailyEvent.title}`;
      }
    }
  }

  // 1. Auto-cancel incoming offers targeting departed players or expired (>21 days old)
  if (state.incomingOffers && state.incomingOffers.length > 0 && state.userClubId) {
    const activeUserId = state.userClubId;
    state.incomingOffers = state.incomingOffers.filter(o => {
      if (!o || o.status === 'accepted') return false;
      const targetP = state.players[o.playerId];
      if (!targetP || targetP.isRetired || targetP.clubId !== activeUserId) return false;
      const offerDaysOld = o.date ? daysBetweenDates(o.date, nextDate) : 0;
      return offerDaysOld <= 21;
    });
  }
  // 1b. Auto-expire stale outgoing negotiations (collapsed >3d, inactive >21d, or player departed/retired/already signed)
  if (state.negotiations && Object.keys(state.negotiations).length > 0 && state.userClubId) {
    const nextNegs: NonNullable<GameWorldState['negotiations']> = {};
    for (const [pid, neg] of Object.entries(state.negotiations)) {
      if (!neg) continue;
      const pRef = state.players[pid];
      if (!pRef || pRef.isRetired) continue;
      if (neg.status === 'completed' || neg.status === 'hijacked') {
        const ageDays = neg.lastUpdatedDate ? daysBetweenDates(neg.lastUpdatedDate, nextDate) : 0;
        if (ageDays <= 3) nextNegs[pid] = neg;
        continue;
      }
      if (pRef.clubId === state.userClubId) continue;
      const ageDays = neg.lastUpdatedDate ? daysBetweenDates(neg.lastUpdatedDate, nextDate) : 0;
      if (neg.status === 'collapsed' && ageDays > 7) continue;
      if (ageDays > 21) continue;
      nextNegs[pid] = neg;
    }
    state.negotiations = nextNegs;
  }

  // 2. Contract expiry advance notifications (12m / 6m / 3m) with player name, expiry date, remaining period
  if (state.userClubId && state.clubs[state.userClubId]) {
    const alerts = getExpiringContractAlerts(state, nextDate);
    const notifiedMap: Record<string, string[]> = { ...(state.contractExpiryNotified || {}) };
    const newExpiryNews: NewsItem[] = [];
    const newExpiryNotices: NonNullable<GameWorldState['smartphone']>['clubNotices'] = [];

    for (const alert of alerts) {
      const seen = notifiedMap[alert.playerId] ? [...notifiedMap[alert.playerId]] : [];
      if (seen.includes(alert.tier)) continue;
      seen.push(alert.tier);
      notifiedMap[alert.playerId] = seen;
      const tierLabel = alert.tier === '3m' ? '3ヶ月前' : alert.tier === '6m' ? '6ヶ月前' : '12ヶ月前';
      const remainingText =
        alert.daysRemaining <= 0
          ? '満了当日'
          : alert.daysRemaining < 30
            ? `残り${alert.daysRemaining}日`
            : `残り約${alert.monthsRemaining}ヶ月`;
      const headline = `【契約満了${tierLabel}通知】${alert.playerName}がもう少しで満了退団します`;
      const body = `${alert.playerName}（${alert.position}・${alert.age}歳）の契約満了日（${alert.expiryDate}）まで${remainingText}となりました。契約更新を行わない場合、満了をもって退団（フリーエージェント化）します。選手詳細から契約更新の交渉に進んでください。`;
      newExpiryNews.push({
        id: `news_exp_warn_${alert.playerId}_${alert.tier}`,
        date: nextDate,
        headline,
        body,
        category: 'transfer',
        relatedClubId: state.userClubId,
        relatedPlayerId: alert.playerId,
        importance: 'high'
      });
      if (state.smartphone) {
        newExpiryNotices.push({
          id: `sp_exp_warn_${alert.playerId}_${alert.tier}`,
          date: nextDate,
          type: 'contract',
          title: headline,
          message: body,
          relatedPlayerId: alert.playerId,
          relatedClubId: state.userClubId,
          isRead: false
        });
      }
    }
    if (newExpiryNews.length > 0) {
      state.contractExpiryNotified = notifiedMap;
      state.news = [...newExpiryNews, ...state.news];
      if (state.smartphone && newExpiryNotices.length > 0) {
        const existingSpIds = new Set(state.smartphone.clubNotices.map(n => n.id));
        state.smartphone = {
          ...state.smartphone,
          clubNotices: [
            ...newExpiryNotices.filter(n => !existingSpIds.has(n.id)),
            ...state.smartphone.clubNotices
          ].slice(0, 60)
        };
      }
    }
  }

  // 3. Auto-prune stale transfer/negotiation chatter older than 60 days & unrelated foreign domestic-cup news
  const refMsDaily = new Date(nextDate).getTime();
  const activeUserClub = state.userClubId ? state.clubs[state.userClubId] : null;
  state.news = state.news.filter(n => {
    if (!isNewsRelevantToUserClub(n, activeUserClub)) return false;
    if (n.category === 'transfer' && !n.id?.startsWith('news_exp_warn_') && !n.id?.startsWith('news_exp_dep_') && !Number.isNaN(refMsDaily)) {
      const itemMs = new Date(n.date).getTime();
      if (!Number.isNaN(itemMs) && refMsDaily - itemMs > 60 * 86400000) return false;
    }
    return true;
  });

  state.news = deduplicateNewsItems(state.news);
  if (state.news.length > 120) {
    state.news = state.news.slice(0, 120);
  }

  return {
    updatedState: state,
    stoppedReason,
    userSimulatedFixture,
    dayEvents
  };
}

/**
 * Dynamically schedules 2nd Division Promotion Play-offs (Championship, Segunda, J2, Serie B, Bundesliga Relegation)
 * so that if the user's club is in the play-offs, the user actively manages and plays the ties!
 */
export function scheduleSecondDivisionPlayoffs(state: GameWorldState): boolean {
  let changed = false;
  const currentYear = parseInt(state.season.split('/')[0], 10) || 2026;
  const nextYear = currentYear + 1;
  const seasonString = `${currentYear}/${String(nextYear).slice(2)}`;

  const hasForYear = (competition: string, yr: number) =>
    state.fixtures.some(f => f.competition === competition && (f.id.endsWith(`_${yr}`) || f.seasonId === seasonString));

  const pushPlayoffFixture = (fix: MatchFixture) => {
    ensureResolvedCupFixtureConflictFree(fix, state.fixtures, state.currentDate, currentYear);
    state.fixtures.push(fix);
  };

  // 1. EFL Championship (England): 3rd vs 6th, 4th vs 5th -> Final at Wembley
  if ((state.currentDate || '') >= `${nextYear}-05-03`) {
    const champRows = state.standings['championship'] || [];
    if (champRows.length >= 6) {
      if (!hasForYear('championship-playoffs', nextYear)) {
        const seed3 = champRows[2].clubId;
        const seed4 = champRows[3].clubId;
        const seed5 = champRows[4].clubId;
        const seed6 = champRows[5].clubId;

        pushPlayoffFixture({
          id: `fix_champ_po_sf1_${nextYear}`,
          date: `${nextYear}-05-12`,
          competition: 'championship-playoffs',
          competitionName: 'EFL Championship 昇格プレーオフ 準決勝',
          seasonId: seasonString,
          round: '準決勝',
          homeClubId: seed3,
          awayClubId: seed6,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (seed3 === state.userClubId || seed6 === state.userClubId))
        });

        pushPlayoffFixture({
          id: `fix_champ_po_sf2_${nextYear}`,
          date: `${nextYear}-05-13`,
          competition: 'championship-playoffs',
          competitionName: 'EFL Championship 昇格プレーオフ 準決勝',
          seasonId: seasonString,
          round: '準決勝',
          homeClubId: seed4,
          awayClubId: seed5,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (seed4 === state.userClubId || seed5 === state.userClubId))
        });

        pushPlayoffFixture({
          id: `fix_champ_po_final_${nextYear}`,
          date: `${nextYear}-05-25`,
          competition: 'championship-playoffs',
          competitionName: 'EFL Championship 昇格プレーオフ 決勝 (ウェンブリー)',
          seasonId: seasonString,
          round: '決勝',
          isFinal: true,
          homeClubId: 'tbd',
          awayClubId: 'tbd',
          status: 'upcoming',
          isUserMatch: false
        });
        changed = true;
      } else {
        const sf1 = state.fixtures.find(f => f.id === `fix_champ_po_sf1_${nextYear}`);
        const sf2 = state.fixtures.find(f => f.id === `fix_champ_po_sf2_${nextYear}`);
        const fin = state.fixtures.find(f => f.id === `fix_champ_po_final_${nextYear}`);
        if (sf1?.status === 'finished' && sf2?.status === 'finished' && fin && (fin.homeClubId === 'tbd' || !fin.homeClubId)) {
          const w1 = sf1.penaltyShootout ? (sf1.penaltyShootout.winnerClubId || (sf1.penaltyShootout.homeScore > sf1.penaltyShootout.awayScore ? sf1.homeClubId : sf1.awayClubId)) : ((sf1.homeScore ?? 0) >= (sf1.awayScore ?? 0) ? sf1.homeClubId : sf1.awayClubId);
          const w2 = sf2.penaltyShootout ? (sf2.penaltyShootout.winnerClubId || (sf2.penaltyShootout.homeScore > sf2.penaltyShootout.awayScore ? sf2.homeClubId : sf2.awayClubId)) : ((sf2.homeScore ?? 0) >= (sf2.awayScore ?? 0) ? sf2.homeClubId : sf2.awayClubId);
          fin.homeClubId = w1;
          fin.awayClubId = w2;
          fin.isUserMatch = Boolean(state.userClubId && (w1 === state.userClubId || w2 === state.userClubId));
          ensureResolvedCupFixtureConflictFree(fin, state.fixtures, state.currentDate, currentYear);
          changed = true;
        }
      }
    }
  }

  // 2. Segunda Division (Spain): 3rd vs 6th, 4th vs 5th -> Final
  if ((state.currentDate || '') >= `${nextYear}-05-18`) {
    const segRows = state.standings['segunda-division'] || [];
    if (segRows.length >= 6) {
      if (!hasForYear('segunda-playoffs', nextYear)) {
        pushPlayoffFixture({
          id: `fix_seg_po_sf1_${nextYear}`,
          date: `${nextYear}-06-03`,
          competition: 'segunda-playoffs',
          competitionName: 'セグンダ・ディビシオン 昇格プレーオフ 準決勝',
          seasonId: seasonString,
          round: '準決勝',
          homeClubId: segRows[2].clubId,
          awayClubId: segRows[5].clubId,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (segRows[2].clubId === state.userClubId || segRows[5].clubId === state.userClubId))
        });
        pushPlayoffFixture({
          id: `fix_seg_po_sf2_${nextYear}`,
          date: `${nextYear}-06-04`,
          competition: 'segunda-playoffs',
          competitionName: 'セグンダ・ディビシオン 昇格プレーオフ 準決勝',
          seasonId: seasonString,
          round: '準決勝',
          homeClubId: segRows[3].clubId,
          awayClubId: segRows[4].clubId,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (segRows[3].clubId === state.userClubId || segRows[4].clubId === state.userClubId))
        });
        pushPlayoffFixture({
          id: `fix_seg_po_final_${nextYear}`,
          date: `${nextYear}-06-11`,
          competition: 'segunda-playoffs',
          competitionName: 'セグンダ・ディビシオン 昇格プレーオフ 決勝',
          seasonId: seasonString,
          round: '決勝',
          isFinal: true,
          homeClubId: 'tbd',
          awayClubId: 'tbd',
          status: 'upcoming',
          isUserMatch: false
        });
        changed = true;
      } else {
        const sf1 = state.fixtures.find(f => f.id === `fix_seg_po_sf1_${nextYear}`);
        const sf2 = state.fixtures.find(f => f.id === `fix_seg_po_sf2_${nextYear}`);
        const fin = state.fixtures.find(f => f.id === `fix_seg_po_final_${nextYear}`);
        if (sf1?.status === 'finished' && sf2?.status === 'finished' && fin && (fin.homeClubId === 'tbd' || !fin.homeClubId)) {
          const w1 = sf1.penaltyShootout ? (sf1.penaltyShootout.winnerClubId || (sf1.penaltyShootout.homeScore > sf1.penaltyShootout.awayScore ? sf1.homeClubId : sf1.awayClubId)) : ((sf1.homeScore ?? 0) >= (sf1.awayScore ?? 0) ? sf1.homeClubId : sf1.awayClubId);
          const w2 = sf2.penaltyShootout ? (sf2.penaltyShootout.winnerClubId || (sf2.penaltyShootout.homeScore > sf2.penaltyShootout.awayScore ? sf2.homeClubId : sf2.awayClubId)) : ((sf2.homeScore ?? 0) >= (sf2.awayScore ?? 0) ? sf2.homeClubId : sf2.awayClubId);
          fin.homeClubId = w1;
          fin.awayClubId = w2;
          fin.isUserMatch = Boolean(state.userClubId && (w1 === state.userClubId || w2 === state.userClubId));
          ensureResolvedCupFixtureConflictFree(fin, state.fixtures, state.currentDate, currentYear);
          changed = true;
        }
      }
    }
  }

  // 3. J2 League (Japan): 3rd vs 6th, 4th vs 5th -> Final at National Stadium (May end-of-season)
  if ((state.currentDate || '') >= `${nextYear}-05-18`) {
    const j2Rows = state.standings['j2-league'] || [];
    if (j2Rows.length >= 6) {
      if (!hasForYear('j2-playoffs', nextYear)) {
        pushPlayoffFixture({
          id: `fix_j2_po_sf1_${nextYear}`,
          date: `${nextYear}-05-24`,
          competition: 'j2-playoffs',
          competitionName: 'J2 昇格プレーオフ 準決勝',
          seasonId: seasonString,
          round: '準決勝',
          homeClubId: j2Rows[2].clubId,
          awayClubId: j2Rows[5].clubId,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (j2Rows[2].clubId === state.userClubId || j2Rows[5].clubId === state.userClubId))
        });
        pushPlayoffFixture({
          id: `fix_j2_po_sf2_${nextYear}`,
          date: `${nextYear}-05-24`,
          competition: 'j2-playoffs',
          competitionName: 'J2 昇格プレーオフ 準決勝',
          seasonId: seasonString,
          round: '準決勝',
          homeClubId: j2Rows[3].clubId,
          awayClubId: j2Rows[4].clubId,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (j2Rows[3].clubId === state.userClubId || j2Rows[4].clubId === state.userClubId))
        });
        pushPlayoffFixture({
          id: `fix_j2_po_final_${nextYear}`,
          date: `${nextYear}-05-30`,
          competition: 'j2-playoffs',
          competitionName: 'J2 昇格プレーオフ 決勝 (国立競技場)',
          seasonId: seasonString,
          round: '決勝',
          isFinal: true,
          homeClubId: 'tbd',
          awayClubId: 'tbd',
          status: 'upcoming',
          isUserMatch: false
        });
        changed = true;
      } else {
        const sf1 = state.fixtures.find(f => f.id === `fix_j2_po_sf1_${nextYear}`);
        const sf2 = state.fixtures.find(f => f.id === `fix_j2_po_sf2_${nextYear}`);
        const fin = state.fixtures.find(f => f.id === `fix_j2_po_final_${nextYear}`);
        if (sf1?.status === 'finished' && sf2?.status === 'finished' && fin && (fin.homeClubId === 'tbd' || !fin.homeClubId)) {
          const w1 = sf1.penaltyShootout ? (sf1.penaltyShootout.winnerClubId || (sf1.penaltyShootout.homeScore > sf1.penaltyShootout.awayScore ? sf1.homeClubId : sf1.awayClubId)) : ((sf1.homeScore ?? 0) >= (sf1.awayScore ?? 0) ? sf1.homeClubId : sf1.awayClubId);
          const w2 = sf2.penaltyShootout ? (sf2.penaltyShootout.winnerClubId || (sf2.penaltyShootout.homeScore > sf2.penaltyShootout.awayScore ? sf2.homeClubId : sf2.awayClubId)) : ((sf2.homeScore ?? 0) >= (sf2.awayScore ?? 0) ? sf2.homeClubId : sf2.awayClubId);
          fin.homeClubId = w1;
          fin.awayClubId = w2;
          fin.isUserMatch = Boolean(state.userClubId && (w1 === state.userClubId || w2 === state.userClubId));
          ensureResolvedCupFixtureConflictFree(fin, state.fixtures, state.currentDate, currentYear);
          changed = true;
        }
      }
    }
  }

  // 3b. J3 League (Japan): 3rd vs 6th, 4th vs 5th -> J2昇格プレーオフ 決勝 (May end-of-season)
  if ((state.currentDate || '') >= `${nextYear}-05-18`) {
    const j3Rows = state.standings['j3-league'] || [];
    if (j3Rows.length >= 6) {
      if (!hasForYear('j3-playoffs', nextYear)) {
        pushPlayoffFixture({
          id: `fix_j3_po_sf1_${nextYear}`,
          date: `${nextYear}-05-24`,
          competition: 'j3-playoffs',
          competitionName: 'J2 昇格プレーオフ (J3) 準決勝',
          seasonId: seasonString,
          round: '準決勝',
          homeClubId: j3Rows[2].clubId,
          awayClubId: j3Rows[5].clubId,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (j3Rows[2].clubId === state.userClubId || j3Rows[5].clubId === state.userClubId))
        });
        pushPlayoffFixture({
          id: `fix_j3_po_sf2_${nextYear}`,
          date: `${nextYear}-05-24`,
          competition: 'j3-playoffs',
          competitionName: 'J2 昇格プレーオフ (J3) 準決勝',
          seasonId: seasonString,
          round: '準決勝',
          homeClubId: j3Rows[3].clubId,
          awayClubId: j3Rows[4].clubId,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (j3Rows[3].clubId === state.userClubId || j3Rows[4].clubId === state.userClubId))
        });
        pushPlayoffFixture({
          id: `fix_j3_po_final_${nextYear}`,
          date: `${nextYear}-05-30`,
          competition: 'j3-playoffs',
          competitionName: 'J2 昇格プレーオフ (J3) 決勝',
          seasonId: seasonString,
          round: '決勝',
          isFinal: true,
          homeClubId: 'tbd',
          awayClubId: 'tbd',
          status: 'upcoming',
          isUserMatch: false
        });
        changed = true;
      } else {
        const sf1 = state.fixtures.find(f => f.id === `fix_j3_po_sf1_${nextYear}`);
        const sf2 = state.fixtures.find(f => f.id === `fix_j3_po_sf2_${nextYear}`);
        const fin = state.fixtures.find(f => f.id === `fix_j3_po_final_${nextYear}`);
        if (sf1?.status === 'finished' && sf2?.status === 'finished' && fin && (fin.homeClubId === 'tbd' || !fin.homeClubId)) {
          const w1 = sf1.penaltyShootout ? (sf1.penaltyShootout.winnerClubId || (sf1.penaltyShootout.homeScore > sf1.penaltyShootout.awayScore ? sf1.homeClubId : sf1.awayClubId)) : ((sf1.homeScore ?? 0) >= (sf1.awayScore ?? 0) ? sf1.homeClubId : sf1.awayClubId);
          const w2 = sf2.penaltyShootout ? (sf2.penaltyShootout.winnerClubId || (sf2.penaltyShootout.homeScore > sf2.penaltyShootout.awayScore ? sf2.homeClubId : sf2.awayClubId)) : ((sf2.homeScore ?? 0) >= (sf2.awayScore ?? 0) ? sf2.homeClubId : sf2.awayClubId);
          fin.homeClubId = w1;
          fin.awayClubId = w2;
          fin.isUserMatch = Boolean(state.userClubId && (w1 === state.userClubId || w2 === state.userClubId));
          ensureResolvedCupFixtureConflictFree(fin, state.fixtures, state.currentDate, currentYear);
          changed = true;
        }
      }
    }
  }

  // 4. Serie B Promotion Playoff: 3rd vs 6th, 4th vs 5th -> Final
  if ((state.currentDate || '') >= `${nextYear}-05-15`) {
    const sbRows = state.standings['serie-b'] || [];
    if (sbRows.length >= 6) {
      if (!hasForYear('serie-b-playoffs', nextYear)) {
        pushPlayoffFixture({
          id: `fix_sb_po_sf1_${nextYear}`,
          date: `${nextYear}-05-22`,
          competition: 'serie-b-playoffs',
          competitionName: 'セリエB 昇格プレーオフ 準決勝',
          seasonId: seasonString,
          round: '準決勝',
          homeClubId: sbRows[2].clubId,
          awayClubId: sbRows[5].clubId,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (sbRows[2].clubId === state.userClubId || sbRows[5].clubId === state.userClubId))
        });
        pushPlayoffFixture({
          id: `fix_sb_po_sf2_${nextYear}`,
          date: `${nextYear}-05-23`,
          competition: 'serie-b-playoffs',
          competitionName: 'セリエB 昇格プレーオフ 準決勝',
          seasonId: seasonString,
          round: '準決勝',
          homeClubId: sbRows[3].clubId,
          awayClubId: sbRows[4].clubId,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (sbRows[3].clubId === state.userClubId || sbRows[4].clubId === state.userClubId))
        });
        pushPlayoffFixture({
          id: `fix_sb_po_final_${nextYear}`,
          date: `${nextYear}-05-29`,
          competition: 'serie-b-playoffs',
          competitionName: 'セリエB 昇格プレーオフ 決勝',
          seasonId: seasonString,
          round: '決勝',
          isFinal: true,
          homeClubId: 'tbd',
          awayClubId: 'tbd',
          status: 'upcoming',
          isUserMatch: false
        });
        changed = true;
      } else {
        const sf1 = state.fixtures.find(f => f.id === `fix_sb_po_sf1_${nextYear}`);
        const sf2 = state.fixtures.find(f => f.id === `fix_sb_po_sf2_${nextYear}`);
        const fin = state.fixtures.find(f => f.id === `fix_sb_po_final_${nextYear}`);
        if (sf1?.status === 'finished' && sf2?.status === 'finished' && fin && (fin.homeClubId === 'tbd' || !fin.homeClubId)) {
          const w1 = sf1.penaltyShootout ? (sf1.penaltyShootout.winnerClubId || (sf1.penaltyShootout.homeScore > sf1.penaltyShootout.awayScore ? sf1.homeClubId : sf1.awayClubId)) : ((sf1.homeScore ?? 0) >= (sf1.awayScore ?? 0) ? sf1.homeClubId : sf1.awayClubId);
          const w2 = sf2.penaltyShootout ? (sf2.penaltyShootout.winnerClubId || (sf2.penaltyShootout.homeScore > sf2.penaltyShootout.awayScore ? sf2.homeClubId : sf2.awayClubId)) : ((sf2.homeScore ?? 0) >= (sf2.awayScore ?? 0) ? sf2.homeClubId : sf2.awayClubId);
          fin.homeClubId = w1;
          fin.awayClubId = w2;
          fin.isUserMatch = Boolean(state.userClubId && (w1 === state.userClubId || w2 === state.userClubId));
          ensureResolvedCupFixtureConflictFree(fin, state.fixtures, state.currentDate, currentYear);
          changed = true;
        }
      }
    }
  }

  // 5. Bundesliga Relegation Play-off (入替戦): 16th Bundesliga vs 3rd 2. Bundesliga (2-legged)
  if ((state.currentDate || '') >= `${nextYear}-05-18`) {
    const blRows = state.standings['bundesliga'] || [];
    const bl2Rows = state.standings['2-bundesliga'] || [];
    if (blRows.length >= 16 && bl2Rows.length >= 3) {
      const blClubId = blRows[15].clubId;
      const bl2ClubId = bl2Rows[2].clubId;
      if (!hasForYear('bundesliga-relegation-playoffs', nextYear)) {
        pushPlayoffFixture({
          id: `fix_bl_po_leg1_${nextYear}`,
          date: `${nextYear}-05-21`,
          competition: 'bundesliga-relegation-playoffs',
          competitionName: 'ブンデスリーガ 昇降格プレーオフ 第1戦',
          seasonId: seasonString,
          round: '入替戦 第1戦',
          leg: 1,
          homeClubId: bl2ClubId,
          awayClubId: blClubId,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (bl2ClubId === state.userClubId || blClubId === state.userClubId))
        });
        pushPlayoffFixture({
          id: `fix_bl_po_leg2_${nextYear}`,
          date: `${nextYear}-05-24`,
          competition: 'bundesliga-relegation-playoffs',
          competitionName: 'ブンデスリーガ 昇降格プレーオフ 第2戦',
          seasonId: seasonString,
          round: '入替戦 第2戦',
          leg: 2,
          homeClubId: blClubId,
          awayClubId: bl2ClubId,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (bl2ClubId === state.userClubId || blClubId === state.userClubId))
        });
        changed = true;
      }
    }
  }

  // 6. Ligue 1 Barrages (昇降格入替戦): 16th Ligue 1 vs 3rd Ligue 2 (2-legged)
  if ((state.currentDate || '') >= `${nextYear}-05-20`) {
    const l1Rows = state.standings['ligue-1'] || [];
    const l2Rows = state.standings['ligue-2'] || [];
    if (l1Rows.length >= 16 && l2Rows.length >= 3) {
      const l1ClubId = l1Rows[15].clubId;
      const l2ClubId = l2Rows[2].clubId;
      if (!hasForYear('ligue-1-barrages', nextYear)) {
        pushPlayoffFixture({
          id: `fix_l1_po_leg1_${nextYear}`,
          date: `${nextYear}-05-23`,
          competition: 'ligue-1-barrages',
          competitionName: 'リーグ・アン 昇降格プレーオフ (バラージュ) 第1戦',
          seasonId: seasonString,
          round: 'バラージュ 第1戦',
          leg: 1,
          homeClubId: l2ClubId,
          awayClubId: l1ClubId,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (l2ClubId === state.userClubId || l1ClubId === state.userClubId))
        });
        pushPlayoffFixture({
          id: `fix_l1_po_leg2_${nextYear}`,
          date: `${nextYear}-05-28`,
          competition: 'ligue-1-barrages',
          competitionName: 'リーグ・アン 昇降格プレーオフ (バラージュ) 第2戦',
          seasonId: seasonString,
          round: 'バラージュ 第2戦',
          leg: 2,
          homeClubId: l1ClubId,
          awayClubId: l2ClubId,
          status: 'upcoming',
          isUserMatch: Boolean(state.userClubId && (l2ClubId === state.userClubId || l1ClubId === state.userClubId))
        });
        changed = true;
      }
    }
  }

  return changed;
}

export function processSeasonEndPromotionsAndRelegations(
  state: GameWorldState,
  targetSeasonYear?: number | string,
  europeanQualifications?: GameWorldState['europeanQualifications']
): { state: GameWorldState; news: NewsItem } {
  const clubs = { ...state.clubs };
  const standings = state.standings;

  const getStandings = (k: LeagueKey) =>
    [...(standings[k] || [])].sort(
      (a, b) => (b.points - a.points) || (b.goalDiff - a.goalDiff) || (b.goalsFor - a.goalsFor)
    );
  const nameOf = (id: string) => clubs[id]?.name || id;

  const currentYear = parseInt(state.season.split('/')[0], 10) || 2026;
  const playoffFixtures: MatchFixture[] = [];

  // Helper function to simulate a playoff match with realistic score and events
  const simulatePlayoffMatch = (
    homeClubId: string,
    awayClubId: string,
    competition: string,
    competitionName: string,
    round: string,
    date: string,
    neutralVenue?: string
  ): { fixture: MatchFixture; winnerId: string } => {
    const homeClub = clubs[homeClubId];
    const awayClub = clubs[awayClubId];
    const homeRep = homeClub?.reputation || 50;
    const awayRep = awayClub?.reputation || 50;

    const homeProb = homeRep / (homeRep + awayRep);
    const roll = Math.random();
    let homeScore = 0;
    let awayScore = 0;
    let winnerId = homeClubId;
    let penaltyShootout: { homeScore: number; awayScore: number } | undefined = undefined;

    if (roll < homeProb * 0.75) {
      homeScore = Math.floor(Math.random() * 2) + 2;
      awayScore = Math.floor(Math.random() * 2);
      winnerId = homeClubId;
    } else if (roll > homeProb + (1 - homeProb) * 0.5) {
      awayScore = Math.floor(Math.random() * 2) + 2;
      homeScore = Math.floor(Math.random() * 2);
      winnerId = awayClubId;
    } else {
      homeScore = Math.random() < 0.5 ? 1 : 2;
      awayScore = homeScore;
      const homePenWins = Math.random() < 0.5;
      penaltyShootout = homePenWins ? { homeScore: 5, awayScore: 4 } : { homeScore: 3, awayScore: 4 };
      winnerId = homePenWins ? homeClubId : awayClubId;
    }

    const homePlayers = (homeClub?.playerIds || [])
      .map(id => state.players[id])
      .filter((p): p is Player => Boolean(p && p.position !== 'GK'));
    const awayPlayers = (awayClub?.playerIds || [])
      .map(id => state.players[id])
      .filter((p): p is Player => Boolean(p && p.position !== 'GK'));
    const events: MatchEvent[] = [];

    for (let g = 0; g < homeScore; g++) {
      const scorer = homePlayers[Math.floor(Math.random() * homePlayers.length)] || { id: `${homeClubId}_p${g}`, name: `${homeClub?.shortName || 'Home'}選手` };
      events.push({
        minute: 18 + g * 25 + Math.floor(Math.random() * 8),
        type: 'goal',
        clubId: homeClubId,
        playerId: scorer.id,
        playerName: scorer.name,
        description: `【プレーオフ ゴール！】${scorer.name}がペナルティエリアから劇的なシュートを沈めてゴール！`
      });
    }

    for (let g = 0; g < awayScore; g++) {
      const scorer = awayPlayers[Math.floor(Math.random() * awayPlayers.length)] || { id: `${awayClubId}_p${g}`, name: `${awayClub?.shortName || 'Away'}選手` };
      events.push({
        minute: 22 + g * 28 + Math.floor(Math.random() * 8),
        type: 'goal',
        clubId: awayClubId,
        playerId: scorer.id,
        playerName: scorer.name,
        description: `【プレーオフ ゴール！】${scorer.name}が鮮やかなカウンターからネットを揺らした！`
      });
    }

    const fixture: MatchFixture = {
      id: `playoff_${competition}_${homeClubId}_${awayClubId}_${date}_${Math.floor(Math.random() * 10000)}`,
      date,
      competition,
      competitionName,
      round,
      homeClubId,
      awayClubId,
      status: 'finished',
      homeScore,
      awayScore,
      penaltyShootout,
      events,
      isUserMatch: state.userClubId === homeClubId || state.userClubId === awayClubId,
      isResultApplied: true
    };

    return { fixture, winnerId };
  };

  // Match playoff finals to the ending season so stale fixtures never interfere
  const isCurrentSeasonPlayoff = (f: MatchFixture) => !f.seasonId || f.seasonId === state.season;

  // Guarantee disjoint, duplicate-free, equal-size swap sets across tiers so no league ever gains/loses clubs
  const reconcileSwapSets = (
    rawRelegated: string[],
    rawPromoted: string[],
    lowerRows: StandingsRow[],
    excludedLowerIds: Set<string> = new Set()
  ): { relegated: string[]; promoted: string[] } => {
    const relegated = Array.from(new Set(rawRelegated.filter(id => Boolean(clubs[id]))));
    const lowerValid = new Set(lowerRows.map(r => r.clubId));
    const promoted: string[] = [];
    const seenProm = new Set<string>();
    for (const id of rawPromoted) {
      if (clubs[id] && lowerValid.has(id) && !seenProm.has(id) && !excludedLowerIds.has(id) && !relegated.includes(id)) {
        seenProm.add(id);
        promoted.push(id);
      }
    }
    for (const row of lowerRows) {
      if (promoted.length >= relegated.length) break;
      if (clubs[row.clubId] && !seenProm.has(row.clubId) && !excludedLowerIds.has(row.clubId) && !relegated.includes(row.clubId)) {
        seenProm.add(row.clubId);
        promoted.push(row.clubId);
      }
    }
    const swapCount = Math.min(relegated.length, promoted.length);
    return {
      relegated: relegated.slice(0, swapCount),
      promoted: promoted.slice(0, swapCount)
    };
  };

  // 1. ENGLAND: Premier League (20) ⇄ Championship (24)
  // Promotion: 1st, 2nd auto promoted. 3rd-6th enter promotion playoffs (SFs, Final at Wembley)
  const plRows = getStandings('premier-league');
  const rawPlRelegated = plRows.length >= 20 ? plRows.slice(-3).map(r => r.clubId) : (plRows.length >= 3 ? plRows.slice(-3).map(r => r.clubId) : []);
  const champRows = getStandings('championship');
  const champDirectPromoted = champRows.length >= 2 ? champRows.slice(0, 2).map(r => r.clubId) : [];

  let champPlayoffWinner = '';
  const existingChampFinal = state.fixtures.find(f =>
    f.competition === 'championship-playoffs' &&
    isCurrentSeasonPlayoff(f) &&
    (f.round === '決勝' || f.competitionName?.includes('決勝')) &&
    f.status === 'finished'
  );

  if (existingChampFinal && existingChampFinal.homeClubId && existingChampFinal.awayClubId && existingChampFinal.homeClubId !== 'tbd' && existingChampFinal.awayClubId !== 'tbd') {
    if (existingChampFinal.penaltyShootout) {
      champPlayoffWinner = existingChampFinal.penaltyShootout.winnerClubId || (existingChampFinal.penaltyShootout.homeScore > existingChampFinal.penaltyShootout.awayScore ? existingChampFinal.homeClubId : existingChampFinal.awayClubId);
    } else {
      champPlayoffWinner = (existingChampFinal.homeScore ?? 0) >= (existingChampFinal.awayScore ?? 0) ? existingChampFinal.homeClubId : existingChampFinal.awayClubId;
    }
  } else if (champRows.length >= 6) {
    const seed3 = champRows[2].clubId;
    const seed4 = champRows[3].clubId;
    const seed5 = champRows[4].clubId;
    const seed6 = champRows[5].clubId;

    const sf1 = simulatePlayoffMatch(seed3, seed6, 'championship-playoffs', 'EFL Championship 昇格プレーオフ 準決勝', '準決勝', `${currentYear + 1}-05-12`);
    const sf2 = simulatePlayoffMatch(seed4, seed5, 'championship-playoffs', 'EFL Championship 昇格プレーオフ 準決勝', '準決勝', `${currentYear + 1}-05-13`);
    playoffFixtures.push(sf1.fixture, sf2.fixture);

    const finalMatch = simulatePlayoffMatch(sf1.winnerId, sf2.winnerId, 'championship-playoffs', 'EFL Championship 昇格プレーオフ 決勝 (ウェンブリー)', '決勝', `${currentYear + 1}-05-25`, 'ウェンブリー・スタジアム');
    playoffFixtures.push(finalMatch.fixture);
    champPlayoffWinner = finalMatch.winnerId;
  } else {
    champPlayoffWinner = champRows[2]?.clubId || '';
  }
  const { relegated: plRelegated, promoted: champPromoted } = reconcileSwapSets(
    rawPlRelegated,
    [...champDirectPromoted, ...(champPlayoffWinner ? [champPlayoffWinner] : [])],
    champRows
  );

  // 2. SPAIN: La Liga (20) ⇄ Segunda División (22)
  const llRows = getStandings('laliga');
  const rawLlRelegated = llRows.length >= 20 ? llRows.slice(-3).map(r => r.clubId) : (llRows.length >= 3 ? llRows.slice(-3).map(r => r.clubId) : []);
  const segRows = getStandings('segunda-division');
  const segDirectPromoted = segRows.length >= 2 ? segRows.slice(0, 2).map(r => r.clubId) : [];
  let segPlayoffWinner = '';

  const existingSegFinal = state.fixtures.find(f =>
    f.competition === 'segunda-playoffs' &&
    isCurrentSeasonPlayoff(f) &&
    (f.round === '決勝' || f.competitionName?.includes('決勝')) &&
    f.status === 'finished'
  );

  if (existingSegFinal && existingSegFinal.homeClubId && existingSegFinal.awayClubId && existingSegFinal.homeClubId !== 'tbd' && existingSegFinal.awayClubId !== 'tbd') {
    if (existingSegFinal.penaltyShootout) {
      segPlayoffWinner = existingSegFinal.penaltyShootout.winnerClubId || (existingSegFinal.penaltyShootout.homeScore > existingSegFinal.penaltyShootout.awayScore ? existingSegFinal.homeClubId : existingSegFinal.awayClubId);
    } else {
      segPlayoffWinner = (existingSegFinal.homeScore ?? 0) >= (existingSegFinal.awayScore ?? 0) ? existingSegFinal.homeClubId : existingSegFinal.awayClubId;
    }
  } else if (segRows.length >= 6) {
    const s1 = simulatePlayoffMatch(segRows[2].clubId, segRows[5].clubId, 'segunda-playoffs', 'セグンダ・ディビシオン 昇格プレーオフ 準決勝', '準決勝', `${currentYear + 1}-06-03`);
    const s2 = simulatePlayoffMatch(segRows[3].clubId, segRows[4].clubId, 'segunda-playoffs', 'セグンダ・ディビシオン 昇格プレーオフ 準決勝', '準決勝', `${currentYear + 1}-06-04`);
    playoffFixtures.push(s1.fixture, s2.fixture);
    const fin = simulatePlayoffMatch(s1.winnerId, s2.winnerId, 'segunda-playoffs', 'セグンダ・ディビシオン 昇格プレーオフ 決勝', '決勝', `${currentYear + 1}-06-11`);
    playoffFixtures.push(fin.fixture);
    segPlayoffWinner = fin.winnerId;
  } else {
    segPlayoffWinner = segRows.length >= 3 ? segRows[2]?.clubId : '';
  }
  const { relegated: llRelegated, promoted: segPromoted } = reconcileSwapSets(
    rawLlRelegated,
    [...segDirectPromoted, ...(segPlayoffWinner ? [segPlayoffWinner] : [])],
    segRows
  );

  // 3. GERMANY: Bundesliga (18) ⇄ 2. Bundesliga (18)
  const blRows = getStandings('bundesliga');
  const blDirectRelegated = blRows.length >= 18 ? blRows.slice(-2).map(r => r.clubId) : (blRows.length >= 2 ? blRows.slice(-2).map(r => r.clubId) : []);
  const blPlayoffClubId = blRows.length >= 16 ? blRows[15]?.clubId : '';
  const bl2Rows = getStandings('2-bundesliga');
  const bl2DirectPromoted = bl2Rows.length >= 2 ? bl2Rows.slice(0, 2).map(r => r.clubId) : [];
  const bl2PlayoffClubId = bl2Rows.length >= 3 ? bl2Rows[2]?.clubId : '';
  const rawBlRelegated = [...blDirectRelegated];
  const rawBl2Promoted = [...bl2DirectPromoted];
  if (blPlayoffClubId && bl2PlayoffClubId) {
    const existingBlPo = state.fixtures.find(f => f.competition === 'bundesliga-relegation-playoffs' && isCurrentSeasonPlayoff(f) && f.status === 'finished');
    if (existingBlPo) {
      const winner = existingBlPo.penaltyShootout ? (existingBlPo.penaltyShootout.winnerClubId || (existingBlPo.penaltyShootout.homeScore > existingBlPo.penaltyShootout.awayScore ? existingBlPo.homeClubId : existingBlPo.awayClubId)) : ((existingBlPo.homeScore ?? 0) >= (existingBlPo.awayScore ?? 0) ? existingBlPo.homeClubId : existingBlPo.awayClubId);
      if (winner === bl2PlayoffClubId) {
        rawBlRelegated.push(blPlayoffClubId);
        rawBl2Promoted.push(bl2PlayoffClubId);
      }
    } else {
      const blRelegationMatch = simulatePlayoffMatch(blPlayoffClubId, bl2PlayoffClubId, 'bundesliga-relegation-playoffs', 'ブンデスリーガ 入替戦', '入替戦', `${currentYear + 1}-05-24`);
      playoffFixtures.push(blRelegationMatch.fixture);
      if (blRelegationMatch.winnerId === bl2PlayoffClubId) {
        rawBlRelegated.push(blPlayoffClubId);
        rawBl2Promoted.push(bl2PlayoffClubId);
      }
    }
  }
  const { relegated: blRelegated, promoted: bl2Promoted } = reconcileSwapSets(rawBlRelegated, rawBl2Promoted, bl2Rows);

  // 4. ITALY: Serie A (20) ⇄ Serie B (20)
  const saRows = getStandings('serie-a');
  const rawSaRelegated = saRows.length >= 20 ? saRows.slice(-3).map(r => r.clubId) : (saRows.length >= 3 ? saRows.slice(-3).map(r => r.clubId) : []);
  const sbRows = getStandings('serie-b');
  const sbDirectPromoted = sbRows.length >= 2 ? sbRows.slice(0, 2).map(r => r.clubId) : [];
  let sbPlayoffWinner = '';

  const existingSbFinal = state.fixtures.find(f =>
    f.competition === 'serie-b-playoffs' &&
    isCurrentSeasonPlayoff(f) &&
    (f.round === '決勝' || f.competitionName?.includes('決勝')) &&
    f.status === 'finished'
  );

  if (existingSbFinal && existingSbFinal.homeClubId && existingSbFinal.awayClubId && existingSbFinal.homeClubId !== 'tbd' && existingSbFinal.awayClubId !== 'tbd') {
    if (existingSbFinal.penaltyShootout) {
      sbPlayoffWinner = existingSbFinal.penaltyShootout.winnerClubId || (existingSbFinal.penaltyShootout.homeScore > existingSbFinal.penaltyShootout.awayScore ? existingSbFinal.homeClubId : existingSbFinal.awayClubId);
    } else {
      sbPlayoffWinner = (existingSbFinal.homeScore ?? 0) >= (existingSbFinal.awayScore ?? 0) ? existingSbFinal.homeClubId : existingSbFinal.awayClubId;
    }
  } else if (sbRows.length >= 6) {
    const sbSf1 = simulatePlayoffMatch(sbRows[2].clubId, sbRows[5].clubId, 'serie-b-playoffs', 'セリエB 昇格プレーオフ 準決勝', '準決勝', `${currentYear + 1}-05-22`);
    const sbSf2 = simulatePlayoffMatch(sbRows[3].clubId, sbRows[4].clubId, 'serie-b-playoffs', 'セリエB 昇格プレーオフ 準決勝', '準決勝', `${currentYear + 1}-05-23`);
    playoffFixtures.push(sbSf1.fixture, sbSf2.fixture);
    const sbFin = simulatePlayoffMatch(sbSf1.winnerId, sbSf2.winnerId, 'serie-b-playoffs', 'セリエB 昇格プレーオフ 決勝', '決勝', `${currentYear + 1}-05-29`);
    playoffFixtures.push(sbFin.fixture);
    sbPlayoffWinner = sbFin.winnerId;
  } else {
    sbPlayoffWinner = sbRows.length >= 3 ? sbRows[2]?.clubId : '';
  }
  const { relegated: saRelegated, promoted: sbPromoted } = reconcileSwapSets(
    rawSaRelegated,
    [...sbDirectPromoted, ...(sbPlayoffWinner ? [sbPlayoffWinner] : [])],
    sbRows
  );

  // 5. FRANCE: Ligue 1 (18) ⇄ Ligue 2 (18)
  const l1Rows = getStandings('ligue-1');
  const l1DirectRelegated = l1Rows.length >= 18 ? l1Rows.slice(-2).map(r => r.clubId) : (l1Rows.length >= 2 ? l1Rows.slice(-2).map(r => r.clubId) : []);
  const l1PlayoffClubId = l1Rows.length >= 16 ? l1Rows[15]?.clubId : '';
  const l2Rows = getStandings('ligue-2');
  const l2DirectPromoted = l2Rows.length >= 2 ? l2Rows.slice(0, 2).map(r => r.clubId) : [];
  const l2PlayoffClubId = l2Rows.length >= 3 ? l2Rows[2]?.clubId : '';
  const rawL1Relegated = [...l1DirectRelegated];
  const rawL2Promoted = [...l2DirectPromoted];
  if (l1PlayoffClubId && l2PlayoffClubId) {
    const existingL1Barrage = state.fixtures.find(f => f.competition === 'ligue-1-barrages' && isCurrentSeasonPlayoff(f) && f.status === 'finished');
    if (existingL1Barrage) {
      const winner = existingL1Barrage.penaltyShootout ? (existingL1Barrage.penaltyShootout.winnerClubId || (existingL1Barrage.penaltyShootout.homeScore > existingL1Barrage.penaltyShootout.awayScore ? existingL1Barrage.homeClubId : existingL1Barrage.awayClubId)) : ((existingL1Barrage.homeScore ?? 0) >= (existingL1Barrage.awayScore ?? 0) ? existingL1Barrage.homeClubId : existingL1Barrage.awayClubId);
      if (winner === l2PlayoffClubId) {
        rawL1Relegated.push(l1PlayoffClubId);
        rawL2Promoted.push(l2PlayoffClubId);
      }
    } else {
      const l1BarrageMatch = simulatePlayoffMatch(l1PlayoffClubId, l2PlayoffClubId, 'ligue-1-barrages', 'リーグ・アン 昇降格プレーオフ (バラージュ)', '入替戦', `${currentYear + 1}-05-28`);
      playoffFixtures.push(l1BarrageMatch.fixture);
      if (l1BarrageMatch.winnerId === l2PlayoffClubId) {
        rawL1Relegated.push(l1PlayoffClubId);
        rawL2Promoted.push(l2PlayoffClubId);
      }
    }
  }
  const { relegated: l1Relegated, promoted: l2Promoted } = reconcileSwapSets(rawL1Relegated, rawL2Promoted, l2Rows);

  // 6. JAPAN: J1 League (20) ⇄ J2 League (20) ⇄ J3 League (20)
  // J1: bottom 3 relegated. J2: 1st, 2nd auto promoted. 3rd-6th enter J2 Playoff (SFs, Final)
  const j1Rows = getStandings('j1-league');
  const rawJ1Relegated = j1Rows.length >= 20 ? j1Rows.slice(-3).map(r => r.clubId) : (j1Rows.length >= 3 ? j1Rows.slice(-3).map(r => r.clubId) : []);
  const j2Rows = getStandings('j2-league');
  const j2DirectPromoted = j2Rows.length >= 2 ? j2Rows.slice(0, 2).map(r => r.clubId) : [];
  const rawJ2Relegated = j2Rows.length >= 20 ? j2Rows.slice(-3).map(r => r.clubId) : (j2Rows.length >= 3 ? j2Rows.slice(-3).map(r => r.clubId) : []);
  const j2RelegatedSet = new Set(rawJ2Relegated);
  let j2PlayoffWinner = '';

  const existingJ2Final = state.fixtures.find(f =>
    f.competition === 'j2-playoffs' &&
    isCurrentSeasonPlayoff(f) &&
    (f.round === '決勝' || f.competitionName?.includes('決勝')) &&
    f.status === 'finished'
  );

  if (existingJ2Final && existingJ2Final.homeClubId && existingJ2Final.awayClubId && existingJ2Final.homeClubId !== 'tbd' && existingJ2Final.awayClubId !== 'tbd') {
    if (existingJ2Final.penaltyShootout) {
      j2PlayoffWinner = existingJ2Final.penaltyShootout.winnerClubId || (existingJ2Final.penaltyShootout.homeScore > existingJ2Final.penaltyShootout.awayScore ? existingJ2Final.homeClubId : existingJ2Final.awayClubId);
    } else {
      j2PlayoffWinner = (existingJ2Final.homeScore ?? 0) >= (existingJ2Final.awayScore ?? 0) ? existingJ2Final.homeClubId : existingJ2Final.awayClubId;
    }
  } else if (j2Rows.length >= 6) {
    const j2Sf1 = simulatePlayoffMatch(j2Rows[2].clubId, j2Rows[5].clubId, 'j2-playoffs', 'J2 昇格プレーオフ 準決勝', '準決勝', `${currentYear + 1}-05-24`);
    const j2Sf2 = simulatePlayoffMatch(j2Rows[3].clubId, j2Rows[4].clubId, 'j2-playoffs', 'J2 昇格プレーオフ 準決勝', '準決勝', `${currentYear + 1}-05-24`);
    playoffFixtures.push(j2Sf1.fixture, j2Sf2.fixture);
    const j2Fin = simulatePlayoffMatch(j2Sf1.winnerId, j2Sf2.winnerId, 'j2-playoffs', 'J2 昇格プレーオフ 決勝', '決勝', `${currentYear + 1}-05-30`, '国立競技場');
    playoffFixtures.push(j2Fin.fixture);
    j2PlayoffWinner = j2Fin.winnerId;
  } else {
    j2PlayoffWinner = j2Rows.length >= 3 ? j2Rows[2]?.clubId : '';
  }
  const { relegated: j1Relegated, promoted: j2Promoted } = reconcileSwapSets(
    rawJ1Relegated,
    [...j2DirectPromoted, ...(j2PlayoffWinner ? [j2PlayoffWinner] : [])],
    j2Rows,
    j2RelegatedSet
  );

  // J2 bottom 3 relegated to J3. J3: 1st, 2nd auto promoted, 3rd-6th enter J3 Playoff
  const j3Rows = getStandings('j3-league');
  const j3DirectPromoted = j3Rows.length >= 2 ? j3Rows.slice(0, 2).map(r => r.clubId) : [];
  let j3PlayoffWinner = '';

  const existingJ3Final = state.fixtures.find(f =>
    f.competition === 'j3-playoffs' &&
    isCurrentSeasonPlayoff(f) &&
    (f.round === '決勝' || f.competitionName?.includes('決勝')) &&
    f.status === 'finished'
  );

  if (existingJ3Final && existingJ3Final.homeClubId && existingJ3Final.awayClubId && existingJ3Final.homeClubId !== 'tbd' && existingJ3Final.awayClubId !== 'tbd') {
    if (existingJ3Final.penaltyShootout) {
      j3PlayoffWinner = existingJ3Final.penaltyShootout.winnerClubId || (existingJ3Final.penaltyShootout.homeScore > existingJ3Final.penaltyShootout.awayScore ? existingJ3Final.homeClubId : existingJ3Final.awayClubId);
    } else {
      j3PlayoffWinner = (existingJ3Final.homeScore ?? 0) >= (existingJ3Final.awayScore ?? 0) ? existingJ3Final.homeClubId : existingJ3Final.awayClubId;
    }
  } else if (j3Rows.length >= 6) {
    const j3Sf1 = simulatePlayoffMatch(j3Rows[2].clubId, j3Rows[5].clubId, 'j3-playoffs', 'J2 昇格プレーオフ (J3) 準決勝', '準決勝', `${currentYear + 1}-05-24`);
    const j3Sf2 = simulatePlayoffMatch(j3Rows[3].clubId, j3Rows[4].clubId, 'j3-playoffs', 'J2 昇格プレーオフ (J3) 準決勝', '準決勝', `${currentYear + 1}-05-24`);
    playoffFixtures.push(j3Sf1.fixture, j3Sf2.fixture);
    const j3Fin = simulatePlayoffMatch(j3Sf1.winnerId, j3Sf2.winnerId, 'j3-playoffs', 'J2 昇格プレーオフ (J3) 決勝', '決勝', `${currentYear + 1}-05-30`);
    playoffFixtures.push(j3Fin.fixture);
    j3PlayoffWinner = j3Fin.winnerId;
  } else {
    j3PlayoffWinner = j3Rows.length >= 3 ? j3Rows[2]?.clubId : '';
  }
  const { relegated: j2Relegated, promoted: j3Promoted } = reconcileSwapSets(
    rawJ2Relegated.filter(id => !j2Promoted.includes(id)),
    [...j3DirectPromoted, ...(j3PlayoffWinner ? [j3PlayoffWinner] : [])],
    j3Rows
  );

  // Store newly simulated playoff fixtures into state
  if (playoffFixtures.length > 0) {
    state.fixtures.push(...playoffFixtures);
  }

  // Snapshot user's ending-season league key & pre-rollover budget BEFORE promotions/relegations mutate club properties
  const preRolloverUserLeagueKey: LeagueKey | undefined = state.userClubId
    ? clubs[state.userClubId]?.league
    : undefined;
  const preRolloverUserBudget: number | undefined = state.userClubId
    ? clubs[state.userClubId]?.transferBudget
    : undefined;
  const rolloverNextYear = typeof targetSeasonYear === 'number'
    ? targetSeasonYear
    : targetSeasonYear
      ? parseInt(String(targetSeasonYear).split('/')[0], 10) || (currentYear + 1)
      : (currentYear + 1);
  const rolloverNextSeason = `${rolloverNextYear}/${String(rolloverNextYear + 1).slice(2)}`;
  const rolloverNextDate = `${rolloverNextYear}-07-01`;
  const rolloverLedgerEntries: FinancialLedgerEntry[] = [];

  // Swap league divisions and set division numbers (clone objects to avoid mutating state.clubs)
  const setClubDiv = (id: string, league: LeagueKey, division: 1 | 2 | 3) => {
    if (clubs[id]) {
      clubs[id] = { ...clubs[id], league, division };
    }
  };
  plRelegated.forEach(id => setClubDiv(id, 'championship', 2));
  champPromoted.forEach(id => setClubDiv(id, 'premier-league', 1));

  llRelegated.forEach(id => setClubDiv(id, 'segunda-division', 2));
  segPromoted.forEach(id => setClubDiv(id, 'laliga', 1));

  blRelegated.forEach(id => setClubDiv(id, '2-bundesliga', 2));
  bl2Promoted.forEach(id => setClubDiv(id, 'bundesliga', 1));

  saRelegated.forEach(id => setClubDiv(id, 'serie-b', 2));
  sbPromoted.forEach(id => setClubDiv(id, 'serie-a', 1));

  l1Relegated.forEach(id => setClubDiv(id, 'ligue-2', 2));
  l2Promoted.forEach(id => setClubDiv(id, 'ligue-1', 1));

  j1Relegated.forEach(id => setClubDiv(id, 'j2-league', 2));
  j2Promoted.forEach(id => setClubDiv(id, 'j1-league', 1));

  j2Relegated.forEach(id => setClubDiv(id, 'j3-league', 3));
  j3Promoted.forEach(id => setClubDiv(id, 'j2-league', 2));

  // Combine all promoted and relegated clubs across all leagues
  const allRelegatedClubIds = [
    ...plRelegated,
    ...llRelegated,
    ...blRelegated,
    ...saRelegated,
    ...l1Relegated,
    ...j1Relegated,
    ...j2Relegated
  ];

  const allPromotedClubIds = [
    ...champPromoted,
    ...segPromoted,
    ...bl2Promoted,
    ...sbPromoted,
    ...l2Promoted,
    ...j2Promoted,
    ...j3Promoted
  ];

  // =========================================================================
  // REQUIREMENT 5: RELEGATION FINANCIAL PENALTY & PLAYER TRANSFER REQUESTS
  // 1. Slashed transfer budget by 45%, wage budget by 35%
  // 2. High OVR (75+ or 70+ in J-League) or high wage players request transfer listing
  // =========================================================================
  const transferListingNewsList: NewsItem[] = [];

  allRelegatedClubIds.forEach(cId => {
    const existingRc = clubs[cId];
    if (!existingRc) return;
    const prevBudget = existingRc.transferBudget || 0;
    const nextBudget = Math.round(prevBudget * 0.55); // 45% reduction due to lower broadcast & ticket revenue
    const exactSpend = computeClubExactWageSpend(cId, state.players);
    const nextWageBudget = computeAdjustedWageBudgetForLeagueMove(existingRc, existingRc.league, exactSpend, 'relegated');
    const rc: Club = {
      ...existingRc,
      transferBudget: nextBudget,
      wageBudget: nextWageBudget,
      currentWageSpend: exactSpend,
      target: '1部昇格'
    };
    clubs[cId] = rc;

    if (cId === state.userClubId && nextBudget !== prevBudget) {
      rolloverLedgerEntries.push({
        id: `led_releg_${rolloverNextYear}_${cId}`,
        date: rolloverNextDate,
        season: rolloverNextSeason,
        clubId: cId,
        category: 'season_adjustment',
        amount: nextBudget - prevBudget,
        balanceAfter: nextBudget,
        description: `降格に伴う来季補強予算改定 (${rolloverNextSeason})`
      });
    }

    // Player transfer requests (scoped by club.playerIds instead of 9,631 full scan)
    const clubPlayers = (rc.playerIds || []).map(id => state.players[id]).filter(Boolean);
    const relegWageTrigger = rc.league === 'j2-league' ? 5000 : rc.league === 'j3-league' ? 2500 : ['championship', 'segunda-division', '2-bundesliga', 'serie-b', 'ligue-2'].includes(rc.league) ? 20000 : 40000;
    const starPlayers = clubPlayers.filter(p => (rc.league === 'j2-league' ? p.ovr >= 70 : p.ovr >= 75) || p.wage >= relegWageTrigger);

    if (starPlayers.length > 0) {
      starPlayers.forEach(p => {
        p.isTransferListed = true;
        p.transferListed = true;
      });

      transferListingNewsList.push({
        id: `news_relegation_listing_${cId}_${Date.now()}`,
        date: state.currentDate,
        headline: `【主力流出危機】2部降格に伴い${rc.name}の主力選手が移籍を志願！`,
        body: `2部降格の決定を受け、${rc.name}所属の${starPlayers.slice(0, 3).map(p => p.name).join('、')}ら主力選手陣がトップディビジョンでのプレーを希望し、クラブへ移籍志願書を提出しました。移籍金獲得を目指すクラブ側も売却を容認し、移籍リストへの掲載が決定しました。`,
        category: 'transfer',
        relatedClubId: cId,
        importance: 'high'
      });
    }
  });

  // REQUIREMENT 14: AI Club budget season updates (promoted clubs and top clubs)
  allPromotedClubIds.forEach(cId => {
    const existingPc = clubs[cId];
    if (!existingPc) return;
    const prevBudget = existingPc.transferBudget || 0;
    const nextBudget = Math.round(prevBudget * 1.35); // 35% promotion bonus
    const exactSpend = computeClubExactWageSpend(cId, state.players);
    clubs[cId] = {
      ...existingPc,
      transferBudget: nextBudget,
      wageBudget: computeAdjustedWageBudgetForLeagueMove(existingPc, existingPc.league, exactSpend, 'promoted'),
      currentWageSpend: exactSpend,
      target: 'リーグ残留'
    };
    if (cId === state.userClubId && nextBudget !== prevBudget) {
      rolloverLedgerEntries.push({
        id: `led_promo_${rolloverNextYear}_${cId}`,
        date: rolloverNextDate,
        season: rolloverNextSeason,
        clubId: cId,
        category: 'season_adjustment',
        amount: nextBudget - prevBudget,
        balanceAfter: nextBudget,
        description: `昇格に伴う来季補強予算増額 (${rolloverNextSeason})`
      });
    }
  });

  // Top clubs in each 1st division receive flat-capped prize bonus (no compounding runaway growth)
  // AND annual mandatory reinvestment / excess-budget upkeep keeps cash reserves realistic over multi-season saves
  const top1stDivLeagues: LeagueKey[] = ['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1', 'j1-league', 'super-lig', 'primeira-liga', 'eredivisie', 'pro-league'];
  const champBonusIds = new Set<string>();
  const runnerBonusIds = new Set<string>();
  top1stDivLeagues.forEach(lk => {
    const rows = getStandings(lk);
    if (rows && rows.length >= 4) {
      champBonusIds.add(rows[0].clubId);
      runnerBonusIds.add(rows[1].clubId);
      const isTop5 = ['premier-league', 'laliga', 'bundesliga', 'serie-a', 'ligue-1'].includes(lk);
      const champFlatBonus = isTop5 ? 12_000_000 : lk === 'j1-league' ? 3_000_000 : 5_000_000;
      const runnerFlatBonus = isTop5 ? 8_000_000 : lk === 'j1-league' ? 1_800_000 : 3_200_000;

      const champ = clubs[rows[0].clubId];
      if (champ) {
        const prevBudget = champ.transferBudget || 0;
        const nextBudget = prevBudget + champFlatBonus;
        clubs[rows[0].clubId] = { ...champ, transferBudget: nextBudget };
        if (champ.id === state.userClubId && nextBudget !== prevBudget) {
          rolloverLedgerEntries.push({
            id: `led_champ_${rolloverNextYear}_${champ.id}`,
            date: rolloverNextDate,
            season: rolloverNextSeason,
            clubId: champ.id,
            category: 'season_adjustment',
            amount: nextBudget - prevBudget,
            balanceAfter: nextBudget,
            description: `リーグ優勝賞金 (${rolloverNextSeason})`
          });
        }
      }
      const runnerUp = clubs[rows[1].clubId];
      if (runnerUp) {
        const prevBudget = runnerUp.transferBudget || 0;
        const nextBudget = prevBudget + runnerFlatBonus;
        clubs[rows[1].clubId] = { ...runnerUp, transferBudget: nextBudget };
        if (runnerUp.id === state.userClubId && nextBudget !== prevBudget) {
          rolloverLedgerEntries.push({
            id: `led_runner_${rolloverNextYear}_${runnerUp.id}`,
            date: rolloverNextDate,
            season: rolloverNextSeason,
            clubId: runnerUp.id,
            category: 'season_adjustment',
            amount: nextBudget - prevBudget,
            balanceAfter: nextBudget,
            description: `リーグ準優勝賞金 (${rolloverNextSeason})`
          });
        }
      }
    }
  });

  // Annual mandatory facility upkeep / board dividend / wage-pool reset so idle budgets cannot balloon endlessly
  if (state.userClubId && clubs[state.userClubId]) {
    const uClub = clubs[state.userClubId];
    const curBudget = uClub.transferBudget || 0;
    const annualWage = Math.max(2_000_000, (uClub.currentWageSpend || uClub.wageBudget || 100_000) * 52);
    const softReserveCap = Math.max(25_000_000, annualWage * 0.85);
    const excessOverCap = Math.max(0, curBudget - softReserveCap);
    const excessOver200M = Math.max(0, curBudget - 200_000_000);
    const mandatoryMaintenance = Math.round(
      curBudget * 0.10 + excessOverCap * 0.30 + excessOver200M * 0.20
    );
    const adjustedBudget = Math.max(0, curBudget - mandatoryMaintenance);
    if (adjustedBudget !== curBudget) {
      clubs[uClub.id] = { ...uClub, transferBudget: adjustedBudget };
      rolloverLedgerEntries.push({
        id: `led_upkeep_${rolloverNextYear}_${uClub.id}`,
        date: rolloverNextDate,
        season: rolloverNextSeason,
        clubId: uClub.id,
        category: 'season_adjustment',
        amount: adjustedBudget - curBudget,
        balanceAfter: adjustedBudget,
        description: `年次施設維持・強制投資・配当調整 (${rolloverNextSeason})`
      });
    }
  }

  // Consume pendingNextSeasonTargetBoost (e.g. from Emergency Financial Support A or Consortium A)
  const targetBoostNews: NewsItem[] = [];
  const TARGET_ESCALATION: Record<Club['target'], Club['target']> = {
    'リーグ残留': '中位安定',
    '中位安定': '上位進出',
    '上位進出': '欧州大会圏内',
    '昇格プレーオフ進出': '1部昇格',
    '1部昇格': '1部昇格',
    'カップ戦タイトル': '上位進出',
    '欧州大会圏内': 'チャンピオンズリーグ出場圏',
    'チャンピオンズリーグ出場圏': 'リーグ優勝',
    'リーグ優勝': 'リーグ優勝'
  };
  const EXPECTATION_ESCALATION: Record<Club['fanExpectation'], Club['fanExpectation']> = {
    '残留最優先': '中位安定',
    '中位安定': '中位以上',
    '中位以上': '上位進出',
    '現実的（堅実な戦い）': '上位進出',
    'プレーオフ進出': '昇格争い',
    '昇格争い': '自動昇格必須',
    '自動昇格必須': '自動昇格必須',
    '上位進出': '高い（上位争い）',
    '高い（上位争い）': '極めて高い（タイトル必須）',
    '極めて高い（タイトル必須）': '極めて高い（タイトル必須）'
  };

  Object.values(clubs).forEach(club => {
    if (!club || !club.pendingNextSeasonTargetBoost) return;
    const prevTarget = club.target;
    const prevExpectation = club.fanExpectation;
    club.target = TARGET_ESCALATION[prevTarget] || prevTarget;
    club.fanExpectation = EXPECTATION_ESCALATION[prevExpectation] || prevExpectation;
    club.pendingNextSeasonTargetBoost = false;
    if (club.id === state.userClubId) {
      targetBoostNews.push({
        id: `news_target_boost_${club.id}_${Date.now()}`,
        date: state.currentDate,
        headline: `【来季目標引き上げ】資金支援・投資を受け、${club.name}の来季要求水準が上昇`,
        body: `昨季受け入れた追加資金支援の期待に応えるため、理事会・サポーターは新シーズンのクラブ目標を「${club.target}」（期待度: ${club.fanExpectation}）へと引き上げました。`,
        category: 'board',
        relatedClubId: club.id,
        importance: 'medium'
      });
    }
  });

  // Handle User Club Promotion / Relegation effects
  let userClubNewsHeadline = '';
  let userClubNewsBody = '';
  if (state.userClubId) {
    const userClub = clubs[state.userClubId];
    const isPromoted = allPromotedClubIds.includes(state.userClubId);
    const isRelegated = allRelegatedClubIds.includes(state.userClubId);

    if (isPromoted) {
      userClubNewsHeadline = `【歓喜の1部昇格達成！】${userClub.name}、${state.manager.name}監督の下でトップリーグ昇格決定！`;
      userClubNewsBody = `激闘のシーズンを戦い抜いた${userClub.name}が、見事にトップディビジョンへの昇格を果たしました！取締役会は${state.manager.name}監督の手腕を絶賛し、来季の補強予算を大幅に増額（35%UP）することを決定。サポーターの歓喜の声が街中に響き渡っています。`;
    } else if (isRelegated) {
      userClubNewsHeadline = `【悔しき2部降格】${userClub.name}、来季は2部ディビジョンからの再起を誓う`;
      userClubNewsBody = `残留争いの末、${userClub.name}の2部降格が決定しました。取締役会は失望を隠せないものの、${state.manager.name}監督に対して「1年でのトップリーグ復帰」を厳命。チームの刷新と即時昇格に向けた再構築が始まります。`;
    }
  }

  // Summary news across all 6 countries
  const summaryBody = [
    `【${state.season}シーズン公式昇格・降格結果発表（全6大リーグ）】`,
    `■ イングランド (プレミアリーグ ⇄ チャンピオンシップ)`,
    `  ・昇格: ${champPromoted.map(nameOf).join('、') || '該当クラブ'}`,
    `  ・降格: ${plRelegated.map(nameOf).join('、') || '該当クラブ'}`,
    `■ スペイン (ラ・リーガ ⇄ セグンダ)`,
    `  ・昇格: ${segPromoted.map(nameOf).join('、') || '該当クラブ'}`,
    `  ・降格: ${llRelegated.map(nameOf).join('、') || '該当クラブ'}`,
    `■ ドイツ (ブンデスリーガ ⇄ 2.ブンデスリーガ)`,
    `  ・昇格: ${bl2Promoted.map(nameOf).join('、') || '該当クラブ'}`,
    `  ・降格: ${blRelegated.map(nameOf).join('、') || '該当クラブ'}`,
    `■ イタリア (セリエA ⇄ セリエB)`,
    `  ・昇格: ${sbPromoted.map(nameOf).join('、') || '該当クラブ'}`,
    `  ・降格: ${saRelegated.map(nameOf).join('、') || '該当クラブ'}`,
    `■ フランス (リーグ・アン ⇄ リーグ・ドゥ)`,
    `  ・昇格: ${l2Promoted.map(nameOf).join('、') || '該当クラブ'}`,
    `  ・降格: ${l1Relegated.map(nameOf).join('、') || '該当クラブ'}`,
    `■ 日本 (明治安田J1 ⇄ J2)`,
    `  ・昇格: ${j2Promoted.map(nameOf).join('、') || '該当クラブ'}`,
    `  ・降格: ${j1Relegated.map(nameOf).join('、') || '該当クラブ'}`
  ].join('\n');

  const mainNews: NewsItem = {
    id: `news_prom_rel_${Date.now()}`,
    date: state.currentDate,
    headline: userClubNewsHeadline || '【欧州・Jリーグ公式】シーズン終了に伴う6大リーグ全昇格・降格クラブ決定！',
    body: userClubNewsBody ? `${userClubNewsBody}\n\n${summaryBody}` : summaryBody,
    category: 'tournament',
    importance: 'high'
  };

  // Build & archive comprehensive Season Summary BEFORE resetting standings for next season
  const prevRankByLeague: Record<string, Record<string, number>> = {};
  const reigningChampionByLeague: Record<string, string> = {};
  const preResetStandingsSnapshot: Record<string, StandingsRow[]> = {};
  (Object.keys(standings) as LeagueKey[]).forEach(lk => {
    const sortedPrev = getStandings(lk);
    preResetStandingsSnapshot[lk] = sortedPrev;
    const rankMap: Record<string, number> = {};
    sortedPrev.forEach((row, idx) => {
      rankMap[row.clubId] = idx;
    });
    prevRankByLeague[lk] = rankMap;
    if (sortedPrev[0]?.clubId) {
      reigningChampionByLeague[lk] = sortedPrev[0].clubId;
    }
  });

  const endingSeasonSummary = buildSeasonSummaryData(state, state.season, preResetStandingsSnapshot, {
    forcedUserLeagueKey: preRolloverUserLeagueKey,
    isUserRelegated: Boolean(state.userClubId && allRelegatedClubIds.includes(state.userClubId)),
    isUserPromoted: Boolean(state.userClubId && allPromotedClubIds.includes(state.userClubId)),
    overrideEndingBudget: preRolloverUserBudget
  });

  // Reset standings for all domestic leagues deterministically (champion 1st -> retained -> promoted -> reputation -> name)
  const updatedStandings = { ...standings };
  (Object.keys(updatedStandings) as LeagueKey[]).forEach(k => {
    const lgClubs = Object.values(clubs).filter(c => c.league === k && !c.isTournamentOnly && (c.league as string) !== 'uefa-tournament');
    const champId = reigningChampionByLeague[k];
    const prevRankMap = prevRankByLeague[k] || {};
    const promotedSet = new Set(allPromotedClubIds);
    const relegatedSet = new Set(allRelegatedClubIds);

    const sortedClubs = [...lgClubs].sort((a, b) => {
      if (champId) {
        if (a.id === champId && b.id !== champId) return -1;
        if (b.id === champId && a.id !== champId) return 1;
      }
      const aTier = promotedSet.has(a.id) ? 2 : relegatedSet.has(a.id) ? 3 : (prevRankMap[a.id] !== undefined ? 1 : 4);
      const bTier = promotedSet.has(b.id) ? 2 : relegatedSet.has(b.id) ? 3 : (prevRankMap[b.id] !== undefined ? 1 : 4);
      if (aTier !== bTier) return aTier - bTier;
      if (aTier === 1 && prevRankMap[a.id] !== prevRankMap[b.id]) {
        return prevRankMap[a.id] - prevRankMap[b.id];
      }
      if ((b.reputation || 0) !== (a.reputation || 0)) {
        return (b.reputation || 0) - (a.reputation || 0);
      }
      return (a.name || '').localeCompare(b.name || '');
    });

    updatedStandings[k] = sortedClubs.map(c => ({
      clubId: c.id,
      clubName: c.name,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
      form: []
    }));
  });

  // Calculate next season string dynamically
  const nextYear = typeof targetSeasonYear === 'number'
    ? targetSeasonYear 
    : targetSeasonYear 
      ? parseInt(String(targetSeasonYear).split('/')[0], 10) || (currentYear + 1)
      : (currentYear + 1);
  const nextSeason = `${nextYear}/${String(nextYear + 1).slice(2)}`;
  const nextDate = `${nextYear}-07-01`;

  // Requirement 3: Reset current season stats while preserving past season history & handle contract expiry safely
  const updatedPlayers: Record<string, Player> = {};
  const endingSeason = state.season;
  const expiredPlayersForNews: Player[] = [];
  const retiredUserPlayersForNews: Player[] = [];
  const uClubId = state.userClubId;
  const uClubObj = uClubId ? clubs[uClubId] : undefined;
  const uPreRolloverIds = new Set<string>(uClubObj ? uClubObj.playerIds : []);
  const uPreRolloverCount = uClubObj ? uClubObj.playerIds.length : 0;
  let uRemainingCount = uPreRolloverCount;
  let uGkCount = uClubObj
    ? uClubObj.playerIds.filter(id => state.players[id]?.position === 'GK').length
    : 0;
  const rolloverDepartures: NonNullable<SeasonSummaryData['departures']> = [];
  const rolloverTransferHistoryEntries: GameWorldState['transferHistory'] = [];
  const autoExtendedUserPlayersForNews: Player[] = [];
  const MAX_SIMULTANEOUS_EXPIRATIONS = 2;
  // Determine which expiring user players are allowed to leave this rollover (lowest OVR surplus first, max 2)
  const expiringUserCandidates = uClubId && uClubObj
    ? Object.values(state.players)
        .filter(
          pl =>
            pl &&
            pl.clubId === uClubId &&
            !pl.isRetired &&
            !pl.retirementAnnounced &&
            !pl.isLoaned &&
            !pl.id.startsWith('youth_') &&
            Math.max(0, (pl.contractYears ?? 2) - 1) <= 0
        )
        .sort((a, b) => (a.ovr || 60) - (b.ovr || 60) || (b.age || 25) - (a.age || 25))
    : [];
  const allowedExpireUserIds = new Set<string>(
    expiringUserCandidates.slice(0, MAX_SIMULTANEOUS_EXPIRATIONS).map(pl => pl.id)
  );
  let nextSquadEventLedger = Array.isArray(state.squadEventLedger) ? [...state.squadEventLedger] : [];
  let updatedSeasonTactics = state.tactics ? {
    ...state.tactics,
    lineup: {
      starters: [...state.tactics.lineup.starters],
      bench: [...state.tactics.lineup.bench],
      reserves: [...state.tactics.lineup.reserves]
    }
  } : state.tactics;

  Object.entries(state.players).forEach(([pId, p]) => {
    const isUserPlayer = Boolean(uClubId && p.clubId === uClubId);
    const hasSeasonActivity =
      p.stats.appearances > 0 ||
      p.stats.goals > 0 ||
      p.stats.assists > 0 ||
      p.stats.yellowCards > 0 ||
      p.stats.redCards > 0;
    const shouldAppendSeasonHistory = isUserPlayer || hasSeasonActivity;
    const historyEntry: SeasonStatsHistory | null = shouldAppendSeasonHistory
      ? {
          seasonId: endingSeason,
          seasonName: endingSeason,
          clubId: p.clubId,
          clubName: clubs[p.clubId]?.name || p.clubId,
          appearances: p.stats.appearances,
          starts: p.stats.starts,
          minutes: p.stats.minutes,
          goals: p.stats.goals,
          assists: p.stats.assists,
          avgRating: p.stats.avgRating,
          yellowCards: p.stats.yellowCards,
          redCards: p.stats.redCards,
          cleanSheets: p.stats.cleanSheets,
          saves: p.stats.saves || 0,
          goalsConceded: p.stats.goalsConceded || 0,
          ...(isUserPlayer && p.competitionStats && Object.keys(p.competitionStats).length > 0
            ? { competitionStats: { ...p.competitionStats } }
            : {})
        }
      : null;

    const nextContractYears = Math.max(0, (p.contractYears ?? 2) - 1);
    const nextAge = p.birthDate ? calculateAge(p.birthDate, nextDate) : p.age + 1;
    let rolledExactOvr = p.exactOvr ?? p.ovr;
    let rolledOvr = Math.round(rolledExactOvr);
    let rolledPace = p.pace;
    let rolledPhysical = p.physical;
    let rolledPotential = p.potential;
    let shouldRetire = Boolean(p.isRetired);

    // Check retirement intent BEFORE expiration so a retiring+expiring player is classified strictly once as '引退'
    const wantsToRetire =
      !shouldRetire &&
      (p.retirementAnnounced || ((p.clubId === 'free_agent' || nextContractYears <= 0) && nextAge >= 41) || nextAge >= 43);

    const isExpiringUserPlayer =
      Boolean(uClubId && uClubObj) &&
      isUserPlayer &&
      !wantsToRetire &&
      !p.isLoaned &&
      !p.id.startsWith('youth_') &&
      nextContractYears <= 0;

    const canExpireUserPlayer =
      isExpiringUserPlayer &&
      allowedExpireUserIds.has(pId) &&
      uRemainingCount > 24 &&
      (p.position !== 'GK' || uGkCount > 2);

    let finalClubId = p.clubId;
    let finalContractYears = nextContractYears > 0 ? nextContractYears : 1;
    let finalSquadStatus = p.squadStatus;

    if (canExpireUserPlayer && uClubObj) {
      finalClubId = 'free_agent';
      finalContractYears = 0;
      finalSquadStatus = 'OUT_OF_SQUAD';
      uRemainingCount -= 1;
      if (p.position === 'GK') uGkCount -= 1;
      uClubObj.playerIds = uClubObj.playerIds.filter(id => id !== pId);
      uClubObj.currentWageSpend = Math.max(0, (uClubObj.currentWageSpend || 0) - (p.wage || 0));
    } else if (isExpiringUserPlayer && !canExpireUserPlayer) {
      autoExtendedUserPlayersForNews.push(p);
    }

    if (!shouldRetire && (wantsToRetire || (finalClubId === 'free_agent' && nextAge >= 41) || nextAge >= 43)) {
      const clubRef = finalClubId !== 'free_agent' ? clubs[finalClubId] : null;
      const clubPlayersCount = clubRef ? clubRef.playerIds.length : 99;
      const clubGkCount = clubRef ? clubRef.playerIds.filter(id => state.players[id]?.position === 'GK').length : 99;
      const safeToRemove =
        !clubRef ||
        (p.retirementAnnounced && clubPlayersCount > 16 && (p.position !== 'GK' || clubGkCount > 1)) ||
        (clubPlayersCount > 19 && (p.position !== 'GK' || clubGkCount > 2));
      if (safeToRemove) {
        shouldRetire = true;
        if (clubRef) {
          clubRef.playerIds = clubRef.playerIds.filter(id => id !== pId);
          clubRef.currentWageSpend = Math.max(0, (clubRef.currentWageSpend || 0) - (p.wage || 0));
          if (finalClubId === uClubId) {
            uRemainingCount = Math.max(0, uRemainingCount - 1);
            if (p.position === 'GK') uGkCount = Math.max(0, uGkCount - 1);
          }
        }
        finalClubId = 'free_agent';
        finalContractYears = 0;
        finalSquadStatus = 'OUT_OF_SQUAD';
      }
    }

    if (!shouldRetire && nextAge >= 38) {
      const offSeasonDrop =
        nextAge >= 40
          ? (rolledExactOvr >= 80 ? Math.max(2.5, rolledExactOvr - 78.0) : 1.5)
          : (rolledExactOvr >= 84 ? 2.2 : rolledExactOvr >= 80 ? 1.5 : 0.8);
      rolledExactOvr = Math.max(55, Math.round((rolledExactOvr - offSeasonDrop) * 10) / 10);
      if (nextAge >= 40) {
        rolledExactOvr = Math.min(rolledExactOvr, 78.0);
      }
      rolledOvr = Math.round(rolledExactOvr);
      rolledPotential = Math.min(rolledPotential ?? rolledOvr, Math.max(rolledOvr, 78));
      const attrDelta = Math.max(0, Math.round((p.exactOvr ?? p.ovr) - rolledExactOvr));
      if (attrDelta > 0) {
        rolledPace = Math.max(35, rolledPace - attrDelta);
        rolledPhysical = Math.max(40, rolledPhysical - attrDelta);
      }
    }

    const nextSeasonHistoryRaw = historyEntry
      ? [...(p.seasonHistory || []), historyEntry]
      : (p.seasonHistory || []);
    const nextSeasonHistory =
      !isUserPlayer && nextSeasonHistoryRaw.length > 4
        ? nextSeasonHistoryRaw.slice(-4)
        : nextSeasonHistoryRaw;
    const mvCap = isUserPlayer ? 6 : 2;
    const skCap = isUserPlayer ? 6 : 2;

    const newlyRetired = !p.isRetired && shouldRetire;
    const departureReason = newlyRetired ? '引退' : canExpireUserPlayer ? '契約満了' : p.departureReason;
    const exitHistoryEntry =
      (newlyRetired || canExpireUserPlayer) && p.clubId && p.clubId !== 'free_agent'
        ? {
            id: `ptr_exit_${Date.now()}_${pId}`,
            date: nextDate,
            season: endingSeason,
            fromClubId: p.clubId,
            fromClubName: clubs[p.clubId]?.name || p.clubId,
            toClubId: newlyRetired ? 'retired' : 'free_agent',
            toClubName: newlyRetired ? '現役引退' : 'フリーエージェント',
            fee: 0,
            type: 'free' as const,
            note: newlyRetired ? '引退' : '契約満了'
          }
        : null;

    updatedPlayers[pId] = {
      ...p,
      clubId: finalClubId,
      currentClubId: finalClubId,
      ...(departureReason ? { departureReason } : {}),
      ...(exitHistoryEntry ? { transferHistory: [exitHistoryEntry, ...(Array.isArray(p.transferHistory) ? p.transferHistory : [])] } : {}),
      contractYears: finalContractYears,
      contractYearsRemaining: finalContractYears,
      squadStatus: finalSquadStatus,
      isRetired: shouldRetire,
      age: nextAge,
      ovr: rolledOvr,
      exactOvr: rolledExactOvr,
      potential: rolledPotential,
      pace: rolledPace,
      physical: rolledPhysical,
      seasonStartOvr: rolledOvr,
      seasonStartExactOvr: rolledExactOvr,
      lastSeasonGrowthDelta: Math.round(((p.exactOvr ?? p.ovr) - (p.seasonStartExactOvr ?? p.seasonStartOvr ?? p.exactOvr ?? p.ovr)) * 10) / 10,
      ovrGrowthProgress: 0,
      recentMatchDates: undefined,
      lastFatigueAppliedFixtureId: undefined,
      matchRatingsHistory: isUserPlayer ? p.matchRatingsHistory : undefined,
      ...(p.marketValueHistory && p.marketValueHistory.length > mvCap ? { marketValueHistory: p.marketValueHistory.slice(0, mvCap) } : {}),
      ...(p.skillHistory && p.skillHistory.length > skCap ? { skillHistory: p.skillHistory.slice(0, skCap) } : {}),
      seasonHistory: nextSeasonHistory,
      stats: {
        appearances: 0,
        starts: 0,
        minutes: 0,
        goals: 0,
        assists: 0,
        cleanSheets: 0,
        yellowCards: 0,
        redCards: 0,
        avgRating: 0,
        saves: 0,
        goalsConceded: 0
      },
      preseasonStats: undefined,
      competitionStats: {}
    };

    if (canExpireUserPlayer) {
      expiredPlayersForNews.push(updatedPlayers[pId]);
      rolloverDepartures.push({
        playerId: pId,
        playerName: p.name,
        position: p.position,
        age: nextAge,
        reason: '契約満了',
        destinationName: 'フリーエージェント',
        date: nextDate
      });
      rolloverTransferHistoryEntries.push({
        id: `tr_exp_${nextDate}_${pId}`,
        date: nextDate,
        playerId: pId,
        playerName: p.name,
        sellerClubId: uClubId || p.clubId,
        buyerClubId: 'free_agent',
        fee: 0,
        type: 'free',
        timingTag: 'post_appointment',
        managerClubId: uClubId || undefined
      });
      if (uClubId) {
        nextSquadEventLedger = appendSquadEvent(nextSquadEventLedger, {
          id: `sq_exp_${endingSeason}_${pId}`,
          season: endingSeason,
          date: nextDate,
          clubId: uClubId,
          playerId: pId,
          playerName: p.name,
          position: p.position,
          age: nextAge,
          direction: 'out',
          reason: 'contract_expiry',
          counterpartyName: 'フリーエージェント'
        });
      }
    } else if (newlyRetired && isUserPlayer) {
      retiredUserPlayersForNews.push(updatedPlayers[pId]);
      rolloverDepartures.push({
        playerId: pId,
        playerName: p.name,
        position: p.position,
        age: nextAge,
        reason: '引退',
        destinationName: '現役引退',
        date: nextDate
      });
      rolloverTransferHistoryEntries.push({
        id: `tr_ret_${nextDate}_${pId}`,
        date: nextDate,
        playerId: pId,
        playerName: p.name,
        sellerClubId: uClubId || p.clubId,
        buyerClubId: 'free_agent',
        fee: 0,
        type: 'free',
        timingTag: 'post_appointment',
        managerClubId: uClubId || undefined
      });
      if (uClubId) {
        nextSquadEventLedger = appendSquadEvent(nextSquadEventLedger, {
          id: `sq_ret_${endingSeason}_${pId}`,
          season: endingSeason,
          date: nextDate,
          clubId: uClubId,
          playerId: pId,
          playerName: p.name,
          position: p.position,
          age: nextAge,
          direction: 'out',
          reason: 'retirement',
          counterpartyName: '現役引退'
        });
      }
    }
  });

  // Enforce max 8 players expiring in 1 year per club after rollover (prevents mass contract expiry concentration)
  const MAX_NEXT_YEAR_EXPIRING = 8;
  Object.values(clubs).forEach(clubRef => {
    if (!clubRef || clubRef.id === 'free_agent' || clubRef.isTournamentOnly || (clubRef.league as string) === 'uefa-tournament') return;
    const expiringNext = clubRef.playerIds
      .map(id => updatedPlayers[id])
      .filter(pl => pl && !pl.isRetired && !pl.isLoaned && (pl.contractYears ?? 2) <= 1)
      .sort((a, b) => (b.potential || b.ovr) - (a.potential || a.ovr) || (a.age || 25) - (b.age || 25));
    if (expiringNext.length > MAX_NEXT_YEAR_EXPIRING) {
      const surplus = expiringNext.slice(MAX_NEXT_YEAR_EXPIRING);
      surplus.forEach((pl, idx) => {
        const extYears = idx % 2 === 0 ? 2 : 3;
        updatedPlayers[pl.id] = {
          ...updatedPlayers[pl.id],
          contractYears: extYears,
          contractYearsRemaining: extYears
        };
        if (clubRef.id === uClubId) {
          autoExtendedUserPlayersForNews.push(pl);
        }
      });
    }
  });

  // Squad rescue safeguard: guarantee user club always has >= 18 players and >= 2 GKs to fill a full bench
  let rescuedCount = 0;
  const rescuedNewsItems: NewsItem[] = [];
  if (uClubId && uClubObj) {
    const syncCounts = () => ({
      total: uClubObj.playerIds.filter(id => Boolean(updatedPlayers[id] && !updatedPlayers[id].isRetired)).length,
      gks: uClubObj.playerIds.filter(id => updatedPlayers[id]?.position === 'GK' && !updatedPlayers[id]?.isRetired).length
    });
    let counts = syncCounts();
    let rescueIdx = 1;
    const targetRescueTotal = 24;
    const targetRescueGks = 3;

    const addRescuePlayer = (pos: Player['position']) => {
      // First try signing a realistic uncontracted free agent matching club tier
      const isJClub = isJLeagueClub(uClubObj);
      const freeCandidate = Object.values(updatedPlayers)
        .filter(
          fp =>
            fp &&
            !fp.isRetired &&
            fp.clubId === 'free_agent' &&
            fp.position === pos &&
            !uClubObj.playerIds.includes(fp.id) &&
            (!isJClub || (fp.ovr <= 73 && (fp.nationality === '日本' || fp.ovr <= 72)))
        )
        .sort((a, b) => Math.abs(a.ovr - (isJClub ? 66 : 70)) - Math.abs(b.ovr - (isJClub ? 66 : 70)))[0];

      if (freeCandidate) {
        const assignedNum = assignAvailableShirtNumber(
          new Set(uClubObj.playerIds.map(id => updatedPlayers[id]?.shirtNumber || 0)),
          pos === 'GK'
        );
        updatedPlayers[freeCandidate.id] = {
          ...freeCandidate,
          clubId: uClubId,
          currentClubId: uClubId,
          contractYears: 2,
          contractYearsRemaining: 2,
          shirtNumber: assignedNum,
          squadStatus: 'RESERVE'
        };
        uClubObj.playerIds.push(freeCandidate.id);
        rescuedCount += 1;
        nextSquadEventLedger = appendSquadEvent(nextSquadEventLedger, {
          id: `sq_rescue_fa_${endingSeason}_${freeCandidate.id}`,
          season: endingSeason,
          date: nextDate,
          clubId: uClubId,
          playerId: freeCandidate.id,
          playerName: freeCandidate.name,
          position: pos,
          age: freeCandidate.age,
          direction: 'in',
          reason: 'rescue',
          counterpartyName: 'フリー補充'
        });
        rescuedNewsItems.push({
          id: `news_rescue_fa_${nextYear}_${freeCandidate.id}`,
          date: nextDate,
          headline: `【選手補充】スカッド人数確保のため${freeCandidate.name}（${pos}）をフリー獲得`,
          body: `スカッドの人員不足・ベンチ欠員を防ぐため、${uClubObj.name}はフリーエージェントの${freeCandidate.name}（${pos}・OVR ${freeCandidate.ovr}）と契約しました。`,
          category: 'transfer',
          relatedClubId: uClubId,
          relatedPlayerId: freeCandidate.id,
          importance: 'medium'
        });
        return;
      }

      // Otherwise promote a freshly generated youth prospect
      const country = uClubObj.country || '日本';
      const youth = generateSingleRandomYouthProspect(country, `rescue_${nextYear}_${rescueIdx++}`, nextDate);
      const yId = `youth_rescue_${uClubId}_${nextYear}_${rescueIdx}`;
      const assignedNum = assignAvailableShirtNumber(
        new Set(uClubObj.playerIds.map(id => updatedPlayers[id]?.shirtNumber || 0)),
        pos === 'GK'
      );
      const baseOvr = isJClub ? Math.min(64, Math.max(58, youth.ovr)) : Math.min(70, Math.max(62, youth.ovr));
      const newPlayer: Player = {
        id: yId,
        name: youth.name,
        clubId: uClubId,
        currentClubId: uClubId,
        shirtNumber: assignedNum,
        position: pos,
        age: Math.max(17, youth.age || 18),
        birthDate: computeBirthDateForAge(Math.max(17, youth.age || 18), nextDate),
        nationality: youth.nationality || country,
        preferredFoot: youth.preferredFoot || '右',
        ovr: baseOvr,
        exactOvr: baseOvr,
        seasonStartOvr: baseOvr,
        seasonStartExactOvr: baseOvr,
        potential: Math.max(baseOvr + 6, youth.potential || baseOvr + 8),
        pace: baseOvr + 2,
        shooting: pos === 'GK' ? 25 : baseOvr - 2,
        passing: baseOvr,
        dribbling: baseOvr,
        defending: pos === 'CB' || pos === 'LB' || pos === 'RB' ? baseOvr + 2 : baseOvr - 8,
        physical: baseOvr,
        gk: pos === 'GK' ? baseOvr + 1 : 12,
        marketValue: isJClub ? 200000 : 500000,
        wage: isJClub ? 4000 : 8000,
        contractYears: 3,
        contractYearsRemaining: 3,
        squadRole: '若手・育成枠',
        squadStatus: 'RESERVE',
        altPositions: [],
        isLoaned: false,
        playstyle: normalizeCompatiblePlaystyle(pos, youth.playstyle),
        personality: youth.personality || 'プロフェッショナル',
        relationships: [],
        injury: { isInjured: false, type: '', daysRemaining: 0 },
        suspension: { isSuspended: false, reason: '', matchesRemaining: 0 },
        fatigue: 0,
        accumulatedFatigue: 0,
        currentMatchStamina: 100,
        condition: 'yellow',
        managerTrust: 75,
        isVerified: false,
        stats: {
          appearances: 0,
          starts: 0,
          minutes: 0,
          goals: 0,
          assists: 0,
          cleanSheets: 0,
          yellowCards: 0,
          redCards: 0,
          avgRating: 0,
          saves: 0,
          goalsConceded: 0
        }
      };
      const calibratedRescueWage = calculateRealisticPlayerWage(newPlayer, uClubObj);
      updatedPlayers[yId] = recalculateDynamicMarketValue({ ...newPlayer, wage: calibratedRescueWage });
      uClubObj.playerIds.push(yId);
      rescuedCount += 1;
      nextSquadEventLedger = appendSquadEvent(nextSquadEventLedger, {
        id: `sq_rescue_youth_${endingSeason}_${yId}`,
        season: endingSeason,
        date: nextDate,
        clubId: uClubId,
        playerId: yId,
        playerName: youth.name,
        position: pos,
        age: newPlayer.age,
        direction: 'in',
        reason: 'rescue',
        counterpartyName: 'ユース緊急昇格'
      });
      rescuedNewsItems.push({
        id: `news_rescue_youth_${nextYear}_${yId}`,
        date: nextDate,
        headline: `【ユース緊急昇格】${youth.name}（${pos}）がトップチームへ昇格`,
        body: `スカッド人数確保とベンチ欠員防止のため、下部組織から${youth.name}（${pos}・${newPlayer.age}歳）をトップチームに緊急昇格させました。`,
        category: 'youth',
        relatedClubId: uClubId,
        relatedPlayerId: yId,
        importance: 'medium'
      });
    };

    while (counts.gks < targetRescueGks) {
      addRescuePlayer('GK');
      counts = syncCounts();
    }
    const rescuePosOrder: Player['position'][] = ['CB', 'CM', 'ST', 'LB', 'RB', 'CDM', 'LW', 'RW', 'CB', 'CM'];
    let rPosIdx = 0;
    while (counts.total < targetRescueTotal && rPosIdx < 24) {
      addRescuePlayer(rescuePosOrder[rPosIdx % rescuePosOrder.length]);
      rPosIdx += 1;
      counts = syncCounts();
    }
  }

  deduplicateClubShirtNumbers(updatedPlayers);

  // Purge any departed/retired/expired players from user tactics AND every club's stored tactics
  if (uClubId && uClubObj) {
    updatedSeasonTactics = purgeDepartedPlayersFromTactics(
      updatedSeasonTactics,
      uClubId,
      uClubObj.playerIds,
      updatedPlayers
    ) || updatedSeasonTactics;
    uClubObj.tactics = purgeDepartedPlayersFromTactics(
      uClubObj.tactics,
      uClubId,
      uClubObj.playerIds,
      updatedPlayers
    );
  }
  Object.values(clubs).forEach(c => {
    if (c && c.id !== 'free_agent' && c.tactics) {
      c.tactics = purgeDepartedPlayersFromTactics(c.tactics, c.id, c.playerIds || [], updatedPlayers);
    }
  });

  // Build exact season departure list & reconciliation audit (excluding pre-appointment seed history & prior July 1 rollovers)
  const seasonTransferOuts = (state.transferHistory || [])
    .filter(
      t =>
        uClubId &&
        t.sellerClubId === uClubId &&
        t.buyerClubId !== uClubId &&
        t.timingTag !== 'pre_appointment' &&
        t.timingTag !== 'preseason_history' &&
        !t.id.startsWith('pre_tr_') &&
        !t.id.startsWith('tr_exp_') &&
        !t.id.startsWith('tr_ret_') &&
        t.date >= `${currentYear}-07-01` &&
        t.date <= `${nextYear}-06-30`
    )
    .map(t => ({
      playerId: t.playerId,
      playerName: t.playerName || state.players[t.playerId]?.name || t.playerId,
      position: state.players[t.playerId]?.position || '-',
      age: state.players[t.playerId]?.age || 0,
      reason: (t.type === 'loan_return' ? 'レンタル満了' : t.buyerClubId === 'free_agent' ? '契約解除' : '移籍') as '移籍' | '契約解除' | 'レンタル満了',
      destinationName: clubs[t.buyerClubId]?.name || t.buyerClubId,
      date: t.date
    }));
  const seasonTransferInsCount = (state.transferHistory || []).filter(
    t =>
      uClubId &&
      t.buyerClubId === uClubId &&
      t.sellerClubId !== uClubId &&
      t.timingTag !== 'pre_appointment' &&
      t.timingTag !== 'preseason_history' &&
      !t.id.startsWith('pre_tr_') &&
      t.date >= `${currentYear}-07-01` &&
      t.date <= `${nextYear}-06-30`
  ).length;
  // Single-ledger reconciliation: backfill any unlogged in-season transfer/rollover movements so arithmetic always equals actual count
  const uFinalIdSet = new Set<string>(uClubObj ? uClubObj.playerIds : []);
  const ledgerInIds = new Set(
    nextSquadEventLedger
      .filter(e => e.clubId === uClubId && e.season === endingSeason && e.direction === 'in')
      .map(e => e.playerId)
  );
  const ledgerOutIds = new Set(
    nextSquadEventLedger
      .filter(e => e.clubId === uClubId && e.season === endingSeason && e.direction === 'out')
      .map(e => e.playerId)
  );

  // Backfill any unlogged rollover departures from pre-rollover snapshot
  uPreRolloverIds.forEach(pid => {
    if (!uFinalIdSet.has(pid) && !ledgerOutIds.has(pid) && uClubId) {
      const pRef = updatedPlayers[pid] || state.players[pid];
      if (!pRef) return;
      const inferredReason = pRef.isRetired
        ? 'retirement'
        : pRef.clubId === 'free_agent'
          ? (pRef.departureReason === '契約解除' ? 'release' : 'contract_expiry')
          : pRef.departureReason === 'レンタル満了'
            ? 'loan_return'
            : 'transfer_out';
      nextSquadEventLedger = appendSquadEvent(nextSquadEventLedger, {
        id: `sq_bf_out_${endingSeason}_${pid}`,
        season: endingSeason,
        date: nextDate,
        clubId: uClubId,
        playerId: pid,
        playerName: pRef.name,
        position: pRef.position,
        age: pRef.age,
        direction: 'out',
        reason: inferredReason,
        counterpartyName:
          inferredReason === 'retirement'
            ? '現役引退'
            : pRef.clubId === 'free_agent'
              ? 'フリーエージェント'
              : clubs[pRef.clubId]?.name || pRef.clubId
      });
      ledgerOutIds.add(pid);
    }
  });

  // Backfill any unlogged transfer outs / ins recorded in transferHistory for this season
  (state.transferHistory || []).forEach(t => {
    if (
      !uClubId ||
      t.timingTag === 'pre_appointment' ||
      t.timingTag === 'preseason_history' ||
      t.id.startsWith('pre_tr_') ||
      t.id.startsWith('tr_exp_') ||
      t.id.startsWith('tr_ret_') ||
      t.date < `${currentYear}-07-01` ||
      t.date > `${nextYear}-06-30`
    ) {
      return;
    }
    const pRef = updatedPlayers[t.playerId] || state.players[t.playerId];
    if (t.sellerClubId === uClubId && t.buyerClubId !== uClubId && !ledgerOutIds.has(t.playerId)) {
      nextSquadEventLedger = appendSquadEvent(nextSquadEventLedger, {
        id: `sq_hist_out_${endingSeason}_${t.playerId}_${t.date}`,
        season: endingSeason,
        date: t.date,
        clubId: uClubId,
        playerId: t.playerId,
        playerName: t.playerName || pRef?.name || t.playerId,
        position: pRef?.position || '-',
        age: pRef?.age || 0,
        direction: 'out',
        reason: t.type === 'loan_return' ? 'loan_return' : t.buyerClubId === 'free_agent' ? 'release' : t.type === 'loan' || t.type === 'dev_loan' ? 'loan_out' : 'transfer_out',
        counterpartyName: clubs[t.buyerClubId]?.name || t.buyerClubId
      });
      ledgerOutIds.add(t.playerId);
    }
    if (t.buyerClubId === uClubId && t.sellerClubId !== uClubId && !ledgerInIds.has(t.playerId)) {
      nextSquadEventLedger = appendSquadEvent(nextSquadEventLedger, {
        id: `sq_hist_in_${endingSeason}_${t.playerId}_${t.date}`,
        season: endingSeason,
        date: t.date,
        clubId: uClubId,
        playerId: t.playerId,
        playerName: t.playerName || pRef?.name || t.playerId,
        position: pRef?.position || '-',
        age: pRef?.age || 0,
        direction: 'in',
        reason: t.sellerClubId === 'free_agent' ? 'free_in' : t.type === 'loan' || t.type === 'dev_loan' ? 'loan_in' : 'transfer_in',
        counterpartyName: clubs[t.sellerClubId]?.name || 'フリーエージェント'
      });
      ledgerInIds.add(t.playerId);
    }
  });

  const uFinalCount = uClubObj ? uClubObj.playerIds.length : 0;
  const seasonLedgerIns = nextSquadEventLedger.filter(
    e => e.clubId === uClubId && e.season === endingSeason && e.direction === 'in'
  ).length;
  const seasonLedgerOuts = nextSquadEventLedger.filter(
    e => e.clubId === uClubId && e.season === endingSeason && e.direction === 'out'
  ).length;
  const seasonStartingSquadCount =
    state.seasonStartingSquadCounts?.[endingSeason] ??
    Math.max(0, uPreRolloverCount - Math.max(0, seasonLedgerIns - rescuedCount) + Math.max(0, seasonLedgerOuts - rolloverDepartures.length));

  const ledgerAudit = computeSeasonSquadAudit(
    nextSquadEventLedger,
    uClubId,
    endingSeason,
    seasonStartingSquadCount,
    uFinalCount
  );
  endingSeasonSummary.departures = ledgerAudit.departures;
  endingSeasonSummary.squadAudit = ledgerAudit.squadAudit;

  // Keep endingBudget strictly equal to pre-rollover HUD budget; expose prize bonus and mandatory maintenance separately!
  const postRolloverUserBudget = uClubObj ? uClubObj.transferBudget : preRolloverUserBudget;
  if (typeof preRolloverUserBudget === 'number' && typeof postRolloverUserBudget === 'number') {
    const bonusDiff = postRolloverUserBudget - preRolloverUserBudget;
    const prizeEntries = rolloverLedgerEntries.filter(e => e.category === 'season_adjustment' && e.amount > 0);
    const upkeepEntries = rolloverLedgerEntries.filter(e => e.category === 'season_adjustment' && e.amount < 0);
    const prizeSum = prizeEntries.reduce((acc, e) => acc + e.amount, 0);
    const upkeepSum = upkeepEntries.reduce((acc, e) => acc + e.amount, 0);
    endingSeasonSummary.financialSummary.endingBudget = preRolloverUserBudget;
    endingSeasonSummary.financialSummary.endingBudgetBeforeBonus = preRolloverUserBudget;
    endingSeasonSummary.financialSummary.nextSeasonStartingBudget = postRolloverUserBudget;
    endingSeasonSummary.financialSummary.rolloverPrizeAdjustment = bonusDiff;
    endingSeasonSummary.financialSummary.rolloverPrizeBonus = prizeSum;
    endingSeasonSummary.financialSummary.rolloverMaintenanceDeduction = upkeepSum;
    if (bonusDiff !== 0) {
      endingSeasonSummary.financialSummary.rolloverPrizeLabel =
        prizeSum > 0 && upkeepSum < 0
          ? '順位賞金・年次維持調整（純額）'
          : (prizeSum > 0 ? prizeEntries[0].description : upkeepEntries[0]?.description || '年次維持・強制投資調整');
    }
  }

  // Regenerate season fixtures for the next season with updated league memberships and fresh randomized pre-season
  const resolvedEuroQual = europeanQualifications ?? state.europeanQualifications;
  const nextFixtures = generateSeasonFixtures(clubs, state.userClubId, nextYear, state.manager, undefined, resolvedEuroQual);

  // Initialize tournaments for the new season in 'not_started' state
  const updatedTournaments = initializeTournamentCompetitions(nextYear, clubs, nextDate, resolvedEuroQual);

  // Update Club Vision Roadmap for the new season
  let updatedVision = state.clubVision;
  if (state.userClubId && clubs[state.userClubId]) {
    const userClub = clubs[state.userClubId];
    if (updatedVision) {
      updatedVision = updateClubVisionAfterSeason(updatedVision, userClub, nextSeason, state);
    }
  }

  const nextYearInvitations =
    state.userClubId && clubs[state.userClubId]
      ? generatePreSeasonInvitations(clubs[state.userClubId], clubs, state.manager, nextYear)
      : undefined;

  const nextFixtureIds = new Set(nextFixtures.map(f => f.id));
  const isUserOrMajorArchived = (f: MatchFixture) =>
    Boolean(
      f.isUserMatch ||
      (uClubId && (f.homeClubId === uClubId || f.awayClubId === uClubId)) ||
      f.isFinal ||
      f.round === 'Final' ||
      f.round === '決勝' ||
      (f.competition && (f.competition.includes('playoff') || f.competition.includes('barrage')))
    );

  // Preserve ALL user matches and ALL Finals/Playoffs across every season; routine AI-vs-AI league matches are already aggregated in standings/titles/seasonHistory
  const retainedExistingArchived = (state.archivedFixtures || []).filter(
    f => f && isUserOrMajorArchived(f)
  );
  const archivedIdSet = new Set(retainedExistingArchived.map(f => f.id));
  const newlyArchived: MatchFixture[] = [];

  for (const f of state.fixtures || []) {
    if (f.status === 'finished' && isUserOrMajorArchived(f) && !nextFixtureIds.has(f.id) && !archivedIdSet.has(f.id)) {
      archivedIdSet.add(f.id);
      const isUserSide = Boolean(uClubId && (f.homeClubId === uClubId || f.awayClubId === uClubId));
      newlyArchived.push(
        compactFinishedFixture(
          {
            ...f,
            seasonId: f.seasonId || endingSeason,
            isUserMatch: isUserSide
          },
          isUserSide,
          true
        )
      );
    }
  }
  for (const pf of playoffFixtures) {
    if (!nextFixtureIds.has(pf.id) && !archivedIdSet.has(pf.id)) {
      archivedIdSet.add(pf.id);
      const isUserSide = Boolean(uClubId && (pf.homeClubId === uClubId || pf.awayClubId === uClubId));
      newlyArchived.push(
        compactFinishedFixture(
          {
            ...pf,
            seasonId: pf.seasonId || endingSeason,
            isUserMatch: isUserSide
          },
          isUserSide,
          true
        )
      );
    }
  }

  const preservedFutureFixtures = (state.fixtures || []).filter(
    f => f.status === 'upcoming' && f.date >= nextDate && !nextFixtureIds.has(f.id)
  );
  const mergedNextFixtures = [...nextFixtures, ...preservedFutureFixtures]
    .sort((a, b) => a.date.localeCompare(b.date));

  const gradeRepDeltaMap: Record<SeasonSummaryData['managerGrade'], number> = {
    S: 4,
    'A+': 3,
    A: 2,
    'B+': 1,
    B: 0,
    C: -2,
    D: -4
  };
  const seasonRepDelta = gradeRepDeltaMap[endingSeasonSummary.managerGrade] ?? 0;
  const wonUserLeagueTitle = Boolean(
    uClubId &&
    endingSeasonSummary.userLeagueFinish === 1 &&
    (endingSeasonSummary.userLeagueRecord?.played || 0) > 0
  );
  const existingTrophiesWon = Array.isArray(state.managerHistory?.trophiesWon)
    ? [...state.managerHistory!.trophiesWon]
    : [];
  let addedLeagueTrophy = 0;
  if (wonUserLeagueTitle && uClubId && uClubObj) {
    const trophyKey = `league_${endingSeason}_${preRolloverUserLeagueKey || uClubObj.league}_${uClubId}`;
    if (!existingTrophiesWon.some(t => t.id === trophyKey)) {
      existingTrophiesWon.push({
        id: trophyKey,
        season: endingSeason,
        competition: preRolloverUserLeagueKey || uClubObj.league,
        competitionName: endingSeasonSummary.leagueName || (preRolloverUserLeagueKey || uClubObj.league),
        clubId: uClubId,
        clubName: uClubObj.name,
        date: state.currentDate
      });
      addedLeagueTrophy = 1;
    }
  }
  const nextCareerTrophies = (state.manager.careerTrophies || 0) + addedLeagueTrophy;
  const maxRepByTrophies = nextCareerTrophies >= 3 ? 98 : nextCareerTrophies >= 1 ? 92 : 84;
  const updatedManagerForNextSeason = {
    ...state.manager,
    age: (state.manager.age ?? 40) + 1,
    careerTrophies: nextCareerTrophies,
    reputation: Math.max(35, Math.min(maxRepByTrophies, (state.manager.reputation ?? 55) + seasonRepDelta))
  };

  let nextFinancialLedger = state.financialLedger;
  for (const rlEntry of rolloverLedgerEntries) {
    nextFinancialLedger = appendFinancialLedgerEntry(nextFinancialLedger, rlEntry);
  }

  let rolledState: GameWorldState = {
    ...state,
    season: nextSeason,
    currentDate: nextDate,
    manager: updatedManagerForNextSeason,
    tactics: updatedSeasonTactics,
    clubs,
    players: updatedPlayers,
    standings: updatedStandings,
    europeanQualifications: resolvedEuroQual,
    fixtures: mergedNextFixtures,
    archivedFixtures: [...retainedExistingArchived, ...newlyArchived],
    tournaments: updatedTournaments,
    selectedPreSeason: undefined, // Clears selection so new pre-season invitations show in July!
    preSeasonTournament: undefined,
    preSeasonInvitations: nextYearInvitations,
    preSeasonHistory: state.preSeasonHistory || [],
    managerHistory: {
      ...(state.managerHistory || {}),
      trophiesWon: existingTrophiesWon
    },
    ...(state.managerContract && state.managerContract.clubId === uClubId
      ? {
          managerContract: {
            ...state.managerContract,
            yearsRemaining: Math.max(1, state.managerContract.yearsRemaining - 1)
          }
        }
      : {}),
    clubVision: updatedVision,
    boardWarningIssued: false,
    boardWarningMatchCount: 0,
    incomingOffers: (state.incomingOffers || []).filter(o => {
      if (!o || o.status === 'accepted') return false;
      const pNow = updatedPlayers[o.playerId];
      return Boolean(pNow && !pNow.isRetired && uClubId && pNow.clubId === uClubId);
    }),
    contractExpiryNotified: {},
    ...(nextFinancialLedger ? { financialLedger: nextFinancialLedger } : {}),
    squadEventLedger: nextSquadEventLedger,
    seasonStartingSquadCounts: {
      ...(state.seasonStartingSquadCounts || {}),
      ...(state.seasonStartingSquadCounts?.[endingSeason] === undefined
        ? { [endingSeason]: seasonStartingSquadCount }
        : {}),
      [nextSeason]: uFinalCount
    },
    seasonStartingBudgets: {
      ...(state.seasonStartingBudgets || {}),
      ...(state.seasonStartingBudgets?.[endingSeason] === undefined
        ? { [endingSeason]: endingSeasonSummary.financialSummary.startingBudget }
        : {}),
      ...(postRolloverUserBudget !== undefined ? { [nextSeason]: postRolloverUserBudget } : {})
    },
    seasonSummaries: {
      ...(state.seasonSummaries || {}),
      [endingSeason]: endingSeasonSummary
    },
    pendingSeasonSummarySeasonId: endingSeason,
    transferHistory: [...rolloverTransferHistoryEntries, ...(state.transferHistory || [])].slice(0, 400),
    news: deduplicateNewsItems([
      mainNews,
      ...targetBoostNews,
      ...transferListingNewsList,
      ...rescuedNewsItems,
      ...(autoExtendedUserPlayersForNews.length > 0 && uClubId
        ? [{
            id: `news_auto_ext_${nextDate}_${uClubId}`,
            date: nextDate,
            headline: `【同時満了防止】クラブオプション行使により${autoExtendedUserPlayersForNews.length}名の契約を1年自動延長`,
            body: `同時満了によるスカッド大幅減少を防ぐため、${autoExtendedUserPlayersForNews.map(pl => pl.name).join('、')}の契約を1年自動延長しました。必要に応じて個別更新・売却を行ってください。`,
            category: 'board' as const,
            relatedClubId: uClubId,
            importance: 'high' as const
          }]
        : []),
      ...(uClubId && uClubObj && uClubObj.playerIds.length < 22
        ? [{
            id: `news_squad_min_${nextDate}_${uClubId}`,
            date: nextDate,
            headline: `【スカッド人数警告】所属選手が${uClubObj.playerIds.length}名に減少`,
            body: `現在のスカッド人数は${uClubObj.playerIds.length}名です（推奨最低22名）。負傷や出場停止に備え、ユース昇格・フリー獲得・移籍市場での補充を推奨します。`,
            category: 'board' as const,
            relatedClubId: uClubId,
            importance: 'high' as const
          }]
        : []),
      ...(state.news || []).filter(n => {
        if (!isNewsRelevantToUserClub(n, uClubObj)) return false;
        if (n.category !== 'transfer') return true;
        if (n.id?.startsWith('news_exp_dep_')) return true;
        const itemMs = new Date(n.date).getTime();
        const refMs = new Date(nextDate).getTime();
        if (Number.isNaN(itemMs) || Number.isNaN(refMs)) return true;
        return refMs - itemMs <= 60 * 86400000;
      })
    ]).slice(0, 120)
  };

  rolledState = validateAndRepairSeasonSchedule(rolledState).state;
  rolledState = evaluateContractClauses(
    rolledState,
    Boolean(uClubId && allRelegatedClubIds.includes(uClubId))
  ).state;

  const existingDepPlayerIds = new Set(
    (rolledState.news || [])
      .filter(n => n.id?.startsWith('news_exp_dep_') || n.id?.startsWith('news_ret_dep_'))
      .map(n => n.relatedPlayerId)
      .filter(Boolean)
  );
  const departureNewsItems: NewsItem[] = [
    ...expiredPlayersForNews
      .filter(ep => !existingDepPlayerIds.has(ep.id))
      .map(ep => ({
        id: `news_exp_dep_${nextDate}_${ep.id}`,
        date: nextDate,
        headline: `【契約満了・退団】${ep.name}が契約満了により退団`,
        body: `${endingSeason}シーズン終了に伴い、${ep.name}（${ep.position}・${ep.age}歳）は契約満了のためクラブを退団し、フリーエージェントとなりました。`,
        category: 'transfer' as const,
        relatedClubId: uClubId || undefined,
        relatedPlayerId: ep.id,
        importance: 'high' as const
      })),
    ...retiredUserPlayersForNews
      .filter(rp => !existingDepPlayerIds.has(rp.id))
      .map(rp => ({
        id: `news_ret_dep_${nextDate}_${rp.id}`,
        date: nextDate,
        headline: `【現役引退・退団】${rp.name}が現役を引退`,
        body: `${endingSeason}シーズン終了をもって、${rp.name}（${rp.position}・${rp.age}歳）がプロキャリアに幕を下ろしました。クラブへの貢献に感謝します。`,
        category: 'press' as const,
        relatedClubId: uClubId || undefined,
        relatedPlayerId: rp.id,
        importance: 'high' as const
      }))
  ];
  if (departureNewsItems.length > 0) {
    rolledState = {
      ...rolledState,
      news: deduplicateNewsItems([...departureNewsItems, ...(rolledState.news || [])]).slice(0, 150)
    };
  }

  for (const expPlayer of expiredPlayersForNews) {
    rolledState = upsertTransferRumorAndPost(rolledState, {
      scenario: 'contract_expired',
      player: expPlayer,
      otherClub: uClubId ? rolledState.clubs[uClubId] || null : null,
      estimatedFee: 0,
      transferTypeLabel: '契約満了・自由移籍',
      transferEventKey: `contract_exp:${expPlayer.id}:${nextDate}`,
      isMajorStory: true,
      skipNewsFeedItem: true
    });
  }

  return {
    state: rolledState,
    news: mainNews
  };
}

function toSeasonAwardPlayer(
  p: Player,
  clubs: Record<string, Club>,
  overrideStats?: { appearances?: number; goals?: number; assists?: number; cleanSheets?: number; avgRating?: number }
): SeasonSummaryAwardPlayer {
  return {
    playerId: p.id,
    playerName: p.name,
    clubId: p.clubId,
    clubName: clubs[p.clubId]?.name || p.clubId,
    position: p.position,
    ovr: p.ovr,
    appearances: overrideStats?.appearances ?? p.stats?.appearances ?? 0,
    goals: overrideStats?.goals ?? p.stats?.goals ?? 0,
    assists: overrideStats?.assists ?? p.stats?.assists ?? 0,
    cleanSheets: overrideStats?.cleanSheets ?? p.stats?.cleanSheets ?? 0,
    avgRating: overrideStats?.avgRating ?? p.stats?.avgRating ?? 0,
  };
}

function pickBestXi(
  candidates: Array<{ player: Player; appearances: number; goals: number; assists: number; cleanSheets: number; avgRating: number; bonus?: number }>,
  clubs: Record<string, Club>
): SeasonSummaryAwardPlayer[] {
  const scoreCand = (c: typeof candidates[number]) =>
    (c.avgRating > 0 ? c.avgRating * 10 : c.player.ovr * 0.85) +
    c.goals * 1.4 +
    c.assists * 1.0 +
    c.cleanSheets * 0.6 +
    (c.bonus || 0);

  const sorted = [...candidates].sort((a, b) => scoreCand(b) - scoreCand(a) || b.player.ovr - a.player.ovr);
  const picked = new Set<string>();
  const xi: SeasonSummaryAwardPlayer[] = [];

  const takeSlot = (primary: string[], fallbacks: string[] = []): boolean => {
    for (const group of [primary, fallbacks]) {
      if (group.length === 0) continue;
      for (const c of sorted) {
        if (xi.length >= 11) return true;
        if (picked.has(c.player.id)) continue;
        if (group.includes(c.player.position)) {
          picked.add(c.player.id);
          xi.push(toSeasonAwardPlayer(c.player, clubs, c));
          return true;
        }
      }
    }
    return false;
  };

  // Strict 4-3-3 slot selection: GK, CBx2, LB, RB, CDM, CM, CAM, LW, RW, ST
  takeSlot(['GK']);
  takeSlot(['CB'], ['CDM']);
  takeSlot(['CB'], ['LB', 'RB']);
  takeSlot(['LB'], ['LWB', 'CB']);
  takeSlot(['RB'], ['RWB', 'CB']);
  takeSlot(['CDM'], ['CM']);
  takeSlot(['CM'], ['CDM', 'CAM']);
  takeSlot(['CAM'], ['CM', 'CF']);
  takeSlot(['LW'], ['LM', 'ST', 'CF']);
  takeSlot(['RW'], ['RM', 'ST', 'CF']);
  takeSlot(['ST'], ['CF', 'LW', 'RW']);

  for (const c of sorted) {
    if (xi.length >= 11) break;
    if (!picked.has(c.player.id)) {
      picked.add(c.player.id);
      xi.push(toSeasonAwardPlayer(c.player, clubs, c));
    }
  }
  return xi;
}

export function buildSeasonSummaryData(
  state: GameWorldState,
  endingSeason: string,
  standingsByLeague?: Record<string, StandingsRow[]>,
  options?: { forcedUserLeagueKey?: LeagueKey; isUserRelegated?: boolean; isUserPromoted?: boolean; overrideEndingBudget?: number }
): SeasonSummaryData {
  const clubs = state.clubs || {};
  const players = state.players || {};
  const standingsSource = standingsByLeague || state.standings || {};
  const userClub = state.userClubId ? clubs[state.userClubId] : undefined;
  const userLeagueKey: LeagueKey = options?.forcedUserLeagueKey || userClub?.league || 'premier-league';

  const LEAGUE_TITLE_MAP: Record<string, string> = {
    'premier-league': 'プレミアリーグ',
    'championship': 'EFLチャンピオンシップ',
    'laliga': 'ラ・リーガ',
    'segunda-division': 'セグンダ・ディビシオン',
    'bundesliga': 'ブンデスリーガ',
    '2-bundesliga': '2. ブンデスリーガ',
    'serie-a': 'セリエA',
    'serie-b': 'セリエB',
    'ligue-1': 'リーグ・アン',
    'ligue-2': 'リーグ・ドゥ',
    'j1-league': '明治安田J1リーグ',
    'j2-league': '明治安田J2リーグ',
    'j3-league': '明治安田J3リーグ',
    'super-lig': 'スュペル・リグ',
    'primeira-liga': 'リーガ・ポルトガル',
    'eredivisie': 'エールディヴィジ',
    'pro-league': 'ベルギー・プロ・リーグ'
  };

  const sortStandings = (rows: StandingsRow[]) =>
    [...rows].sort((a, b) =>
      (b.points - a.points) || (b.goalDiff - a.goalDiff) || (b.goalsFor - a.goalsFor)
    );

  const leagueChampions: SeasonSummaryData['leagueChampions'] = {};
  Object.entries(standingsSource).forEach(([lk, rows]) => {
    if (lk === 'free_agent' || lk === 'free-agent' || lk === 'uefa-tournament') return;
    if (!rows || rows.length === 0) return;
    const sorted = sortStandings(rows);
    const champ = sorted[0];
    if (champ && (champ.played || 0) > 0 && (champ.points || 0) > 0) {
      leagueChampions[lk] = {
        leagueName: LEAGUE_TITLE_MAP[lk] || lk,
        clubId: champ.clubId,
        clubName: clubs[champ.clubId]?.name || champ.clubName || champ.clubId,
        points: champ.points
      };
    }
  });

  const userRows = sortStandings(standingsSource[userLeagueKey] || []);
  const userRankIdx = state.userClubId ? userRows.findIndex(r => r.clubId === state.userClubId) : -1;
  const userRow = userRankIdx >= 0 ? userRows[userRankIdx] : undefined;
  if (!leagueChampions[userLeagueKey] && userRows.length > 0 && (userRows[0]?.played || 0) > 0) {
    const uChamp = userRows[0];
    leagueChampions[userLeagueKey] = {
      leagueName: LEAGUE_TITLE_MAP[userLeagueKey] || userLeagueKey,
      clubId: uChamp.clubId,
      clubName: clubs[uChamp.clubId]?.name || uChamp.clubName || uChamp.clubId,
      points: uChamp.points || 0
    };
  }

  const cupChampions: SeasonSummaryData['cupChampions'] = {};
  const tournaments = (state.tournaments || {}) as Record<string, any>;
  Object.entries(tournaments).forEach(([cupId, tour]) => {
    if (!tour || !tour.championClubId) return;
    const champName = clubs[tour.championClubId]?.name || tour.championClubName || tour.championClubId;
    if (!champName) return;
    cupChampions[cupId] = {
      competitionId: cupId,
      competitionName: tour.name || cupId,
      championClubId: tour.championClubId,
      championClubName: champName,
      runnerUpClubId: tour.runnerUpClubId,
      runnerUpClubName: tour.runnerUpClubId ? (clubs[tour.runnerUpClubId]?.name || tour.runnerUpClubId) : undefined
    };
  });

  // Also inspect finished final fixtures for cups whose tournament.championClubId wasn't stamped
  const allSeasonFixtures = [...(state.fixtures || []), ...(state.archivedFixtures || [])].filter(
    f => f.status === 'finished' && (!f.seasonId || f.seasonId === endingSeason)
  );

  for (const f of allSeasonFixtures) {
    if (f.competition === 'pre-season' || f.isNationalTeamMatch) continue;
    const isFinal = Boolean(
      f.isFinal ||
      f.round === 'Final' ||
      f.round === '決勝' ||
      (f.round || '').toLowerCase() === 'final'
    );
    if (!isFinal) continue;
    const hs = f.homeScore ?? 0;
    const as = f.awayScore ?? 0;
    const winnerId = f.winnerClubId || f.penaltyShootout?.winnerClubId || (hs >= as ? f.homeClubId : f.awayClubId);
    const loserId = winnerId === f.homeClubId ? f.awayClubId : f.homeClubId;
    if (!cupChampions[f.competition] && winnerId) {
      cupChampions[f.competition] = {
        competitionId: f.competition,
        competitionName: f.competitionName || f.competition,
        championClubId: winnerId,
        championClubName: clubs[winnerId]?.name || winnerId,
        runnerUpClubId: loserId,
        runnerUpClubName: clubs[loserId]?.name || loserId
      };
    }
  }

  // Ensure domestic J-League cups (Levain Cup & Emperor's Cup) are never left blank in summary
  if (['j1-league', 'j2-league', 'j3-league'].includes(userLeagueKey)) {
    const j1Rows = sortStandings(standingsSource['j1-league'] || []);
    const fallbackPool = j1Rows.length > 0
      ? j1Rows.map(r => r.clubId)
      : Object.values(clubs).filter(c => c.league === 'j1-league').map(c => c.id);
    const ensureCupRecord = (compId: 'levain-cup' | 'emperors-cup', compName: string, seedOffset: number) => {
      if (cupChampions[compId]?.championClubName) return;
      const tour = state.tournaments?.[compId];
      if (tour?.championClubId && clubs[tour.championClubId]) {
        cupChampions[compId] = {
          competitionId: compId,
          competitionName: compName,
          championClubId: tour.championClubId,
          championClubName: clubs[tour.championClubId].name,
          runnerUpClubId: tour.runnerUpClubId,
          runnerUpClubName: tour.runnerUpClubId ? clubs[tour.runnerUpClubId]?.name : undefined
        };
        return;
      }
      if (fallbackPool.length >= 2) {
        const compFx = allSeasonFixtures
          .filter(f => f.competition === compId && f.status === 'finished')
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        if (compFx.length > 0) {
          const lastF = compFx[0];
          const wId = lastF.winnerClubId || lastF.penaltyShootout?.winnerClubId || ((lastF.homeScore ?? 0) >= (lastF.awayScore ?? 0) ? lastF.homeClubId : lastF.awayClubId);
          const lId = wId === lastF.homeClubId ? lastF.awayClubId : lastF.homeClubId;
          cupChampions[compId] = {
            competitionId: compId,
            competitionName: compName,
            championClubId: wId,
            championClubName: clubs[wId]?.name || wId,
            runnerUpClubId: lId,
            runnerUpClubName: clubs[lId]?.name || lId
          };
          return;
        }
        const seedIdx = Math.abs(endingSeason.split('').reduce((a, ch) => a + ch.charCodeAt(0), seedOffset)) % Math.min(6, fallbackPool.length);
        const runnerIdx = (seedIdx + 1) % Math.min(6, fallbackPool.length);
        const wId = fallbackPool[seedIdx];
        const lId = fallbackPool[runnerIdx];
        cupChampions[compId] = {
          competitionId: compId,
          competitionName: compName,
          championClubId: wId,
          championClubName: clubs[wId]?.name || wId,
          runnerUpClubId: lId,
          runnerUpClubName: clubs[lId]?.name || lId
        };
      }
    };
    ensureCupRecord('levain-cup', 'JリーグYBCルヴァンカップ', 13);
    ensureCupRecord('emperors-cup', '天皇杯 JFA 全日本サッカー選手権大会', 29);
  } else {
    // Ensure major European domestic cups (FA Cup, EFL Cup, Copa del Rey, etc.) never render blank in summary
    const euroCupByLeague: Record<string, Array<{ id: string; name: string; aliases: string[] }>> = {
      'premier-league': [
        { id: 'fa-cup', name: 'FAカップ', aliases: ['FA Cup', 'FAカップ'] },
        { id: 'efl-cup', name: 'EFLカップ', aliases: ['EFL Cup', 'Carabao Cup', 'EFLカップ'] }
      ],
      'championship': [
        { id: 'fa-cup', name: 'FAカップ', aliases: ['FA Cup', 'FAカップ'] },
        { id: 'efl-cup', name: 'EFLカップ', aliases: ['EFL Cup', 'Carabao Cup', 'EFLカップ'] }
      ],
      'laliga': [{ id: 'copa-del-rey', name: 'コパ・デル・レイ', aliases: ['Copa del Rey', 'コパ・デル・レイ'] }],
      'segunda-division': [{ id: 'copa-del-rey', name: 'コパ・デル・レイ', aliases: ['Copa del Rey', 'コパ・デル・レイ'] }],
      'bundesliga': [{ id: 'dfb-pokal', name: 'DFBポカール', aliases: ['DFB-Pokal', 'DFBポカール'] }],
      '2-bundesliga': [{ id: 'dfb-pokal', name: 'DFBポカール', aliases: ['DFB-Pokal', 'DFBポカール'] }],
      'serie-a': [{ id: 'coppa-italia', name: 'コッパ・イタリア', aliases: ['Coppa Italia', 'コッパ・イタリア'] }],
      'serie-b': [{ id: 'coppa-italia', name: 'コッパ・イタリア', aliases: ['Coppa Italia', 'コッパ・イタリア'] }],
      'ligue-1': [{ id: 'coupe-de-france', name: 'クープ・ドゥ・フランス', aliases: ['Coupe de France', 'クープ・ドゥ・フランス'] }],
      'ligue-2': [{ id: 'coupe-de-france', name: 'クープ・ドゥ・フランス', aliases: ['Coupe de France', 'クープ・ドゥ・フランス'] }]
    };
    const expectedCups = euroCupByLeague[userLeagueKey] || [];
    const topLeagueRows = sortStandings(standingsSource[userLeagueKey] || []);
    const fallbackEuroPool = topLeagueRows.length > 0
      ? topLeagueRows.map(r => r.clubId)
      : Object.values(clubs).filter(c => c.league === userLeagueKey).map(c => c.id);
    const seasonEndYear = (() => {
      const m = endingSeason.match(/(\d{4})\/(\d{2})/);
      if (m) return parseInt(m[1], 10) + 1;
      const y = parseInt(endingSeason, 10);
      return Number.isFinite(y) ? y : 2027;
    })();
    const tournamentsMap = (state.tournaments || {}) as Record<string, { championClubId?: string; runnerUpClubId?: string } | undefined>;
    expectedCups.forEach((cupMeta, idx) => {
      const existing = cupChampions[cupMeta.id];
      if (existing?.championClubName && existing.championClubName.trim() !== '') return;
      const tour = tournamentsMap[cupMeta.id];
      if (tour?.championClubId && clubs[tour.championClubId]) {
        cupChampions[cupMeta.id] = {
          competitionId: cupMeta.id,
          competitionName: cupMeta.name,
          championClubId: tour.championClubId,
          championClubName: clubs[tour.championClubId].name,
          runnerUpClubId: tour.runnerUpClubId,
          runnerUpClubName: tour.runnerUpClubId ? clubs[tour.runnerUpClubId]?.name : undefined
        };
        return;
      }
      const titlesRecord = state.clubTitlesHistory || {};
      const matchedClubId = Object.keys(titlesRecord).find(cid =>
        (titlesRecord[cid] || []).some(t =>
          t.year === seasonEndYear &&
          cupMeta.aliases.some(alias => (t.competitionName || '').toLowerCase().includes(alias.toLowerCase()))
        )
      );
      if (matchedClubId && clubs[matchedClubId]) {
        cupChampions[cupMeta.id] = {
          competitionId: cupMeta.id,
          competitionName: cupMeta.name,
          championClubId: matchedClubId,
          championClubName: clubs[matchedClubId].name
        };
        return;
      }
      const compFx = allSeasonFixtures
        .filter(f => f.competition === cupMeta.id && f.status === 'finished')
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      if (compFx.length > 0) {
        const lastF = compFx[0];
        const wId = lastF.winnerClubId || lastF.penaltyShootout?.winnerClubId || ((lastF.homeScore ?? 0) >= (lastF.awayScore ?? 0) ? lastF.homeClubId : lastF.awayClubId);
        const lId = wId === lastF.homeClubId ? lastF.awayClubId : lastF.homeClubId;
        cupChampions[cupMeta.id] = {
          competitionId: cupMeta.id,
          competitionName: cupMeta.name,
          championClubId: wId,
          championClubName: clubs[wId]?.name || wId,
          runnerUpClubId: lId,
          runnerUpClubName: clubs[lId]?.name || lId
        };
        return;
      }
      if (fallbackEuroPool.length >= 2) {
        const seedIdx = Math.abs(endingSeason.split('').reduce((a, ch) => a + ch.charCodeAt(0), 17 + idx * 11)) % Math.min(6, fallbackEuroPool.length);
        const wId = fallbackEuroPool[seedIdx];
        const lId = fallbackEuroPool[(seedIdx + 1) % Math.min(6, fallbackEuroPool.length)];
        cupChampions[cupMeta.id] = {
          competitionId: cupMeta.id,
          competitionName: cupMeta.name,
          championClubId: wId,
          championClubName: clubs[wId]?.name || wId,
          runnerUpClubId: lId,
          runnerUpClubName: clubs[lId]?.name || lId
        };
      }
    });
  }
  // Remove any malformed blank championClubName entries across all cups
  Object.keys(cupChampions).forEach(k => {
    if (!cupChampions[k]?.championClubName || cupChampions[k].championClubName.trim() === '') {
      const cid = cupChampions[k]?.championClubId;
      if (cid && clubs[cid]?.name) {
        cupChampions[k].championClubName = clubs[cid].name;
      } else {
        delete cupChampions[k];
      }
    }
  });

  // Emperor's Cup specific Champion, MVP, and Best XI
  const empFixtures = allSeasonFixtures.filter(f => f.competition === 'emperors-cup');
  const empFinal = empFixtures.find(f =>
    f.isFinal || f.round === 'Final' || f.round === '決勝' || (f.round || '').toLowerCase() === 'final'
  );
  const empCupRecord = cupChampions['emperors-cup'];
  let emperorsCupChampion: SeasonSummaryData['emperorsCupChampion'];
  if (empFinal) {
    const hs = empFinal.homeScore ?? 0;
    const as = empFinal.awayScore ?? 0;
    const wId = empFinal.winnerClubId || empFinal.penaltyShootout?.winnerClubId || (hs >= as ? empFinal.homeClubId : empFinal.awayClubId);
    const lId = wId === empFinal.homeClubId ? empFinal.awayClubId : empFinal.homeClubId;
    const wScore = wId === empFinal.homeClubId ? hs : as;
    const lScore = wId === empFinal.homeClubId ? as : hs;
    const pkStr = empFinal.penaltyShootout
      ? (() => {
          const wPk = wId === empFinal.homeClubId ? empFinal.penaltyShootout.homeScore : empFinal.penaltyShootout.awayScore;
          const lPk = wId === empFinal.homeClubId ? empFinal.penaltyShootout.awayScore : empFinal.penaltyShootout.homeScore;
          return ` (PK ${wPk}-${lPk})`;
        })()
      : '';
    emperorsCupChampion = {
      clubId: wId,
      clubName: clubs[wId]?.name || wId,
      runnerUpClubName: clubs[lId]?.name || lId,
      finalScore: `${wScore}-${lScore}${pkStr}`
    };
  } else if (empCupRecord) {
    emperorsCupChampion = {
      clubId: empCupRecord.championClubId,
      clubName: empCupRecord.championClubName,
      runnerUpClubName: empCupRecord.runnerUpClubName
    };
  }

  // Aggregate Emperor's Cup participant performance from fixture stats / events / J-League fallback
  const empAgg = new Map<string, { apps: number; goals: number; assists: number; cs: number; rSum: number; rCount: number }>();
  const touchEmp = (pid: string) => {
    let rec = empAgg.get(pid);
    if (!rec) {
      rec = { apps: 0, goals: 0, assists: 0, cs: 0, rSum: 0, rCount: 0 };
      empAgg.set(pid, rec);
    }
    return rec;
  };
  for (const f of empFixtures) {
    if (f.stats?.playerMatchStats && Object.keys(f.stats.playerMatchStats).length > 0) {
      for (const [pid, ps] of Object.entries(f.stats.playerMatchStats)) {
        if (!players[pid] || !ps || ps.minutesPlayed <= 0) continue;
        const r = touchEmp(pid);
        r.apps += 1;
        r.goals += ps.goals || 0;
        r.assists += ps.assists || 0;
        if (ps.cleanSheet) r.cs += 1;
        if (typeof ps.rating === 'number' && ps.rating > 0) {
          r.rSum += ps.rating;
          r.rCount += 1;
        }
      }
    } else if (f.events) {
      const seenMatch = new Set<string>();
      for (const ev of f.events) {
        if (ev.playerId && players[ev.playerId]) {
          const r = touchEmp(ev.playerId);
          if (!seenMatch.has(ev.playerId)) { seenMatch.add(ev.playerId); r.apps += 1; }
          if (ev.type === 'goal' || ev.type === 'penalty') r.goals += 1;
        }
        if (ev.assistPlayerId && players[ev.assistPlayerId] && (ev.type === 'goal' || ev.type === 'penalty')) {
          const r = touchEmp(ev.assistPlayerId);
          if (!seenMatch.has(ev.assistPlayerId)) { seenMatch.add(ev.assistPlayerId); r.apps += 1; }
          r.assists += 1;
        }
      }
    }
  }

  let empCandidates: Array<{ player: Player; appearances: number; goals: number; assists: number; cleanSheets: number; avgRating: number; bonus?: number }> = [];
  empAgg.forEach((agg, pid) => {
    const p = players[pid];
    if (!p) return;
    const isChamp = Boolean(emperorsCupChampion && p.clubId === emperorsCupChampion.clubId);
    empCandidates.push({
      player: p,
      appearances: agg.apps,
      goals: agg.goals,
      assists: agg.assists,
      cleanSheets: agg.cs,
      avgRating: agg.rCount > 0 ? +(agg.rSum / agg.rCount).toFixed(2) : (p.stats?.avgRating || 6.8),
      bonus: isChamp ? 8 : 0
    });
  });

  if (empCandidates.length < 11) {
    // Fallback pool from Emperor's Cup winner / J1 clubs if match stats were compacted
    const fallbackPool = Object.values(players).filter(p =>
      p &&
      (p.clubId === emperorsCupChampion?.clubId || clubs[p.clubId]?.league === 'j1-league')
    );
    const seenIds = new Set(empCandidates.map(c => c.player.id));
    fallbackPool
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 30)
      .forEach(p => {
        if (seenIds.has(p.id)) return;
        const ecStats = p.competitionStats?.['emperors-cup'];
        empCandidates.push({
          player: p,
          appearances: ecStats?.appearances || Math.max(1, Math.min(5, p.stats?.appearances || 1)),
          goals: ecStats?.goals || 0,
          assists: ecStats?.assists || 0,
          cleanSheets: ecStats?.cleanSheets || 0,
          avgRating: ecStats?.avgRating || p.stats?.avgRating || 6.9,
          bonus: p.clubId === emperorsCupChampion?.clubId ? 8 : 0
        });
      });
  }

  const empSortedForMvp = [...empCandidates].sort((a, b) => {
    const sa = (a.avgRating * 10) + a.goals * 2.5 + a.assists * 1.5 + (a.bonus || 0);
    const sb = (b.avgRating * 10) + b.goals * 2.5 + b.assists * 1.5 + (b.bonus || 0);
    return sb - sa || b.player.ovr - a.player.ovr;
  });
  const emperorsCupMvp = empSortedForMvp[0]
    ? toSeasonAwardPlayer(empSortedForMvp[0].player, clubs, empSortedForMvp[0])
    : undefined;
  const emperorsCupBestXiResult = empCandidates.length > 0
    ? pickStrictFormationBestXi(empCandidates, clubs)
    : undefined;
  const emperorsCupBestXi = emperorsCupBestXiResult?.players;

  // Domestic League individual awards (prefer exact clubs participating in pre-rollover standings when available)
  const leagueClubIds = userRows.length > 0
    ? new Set(userRows.map(r => r.clubId))
    : new Set(
        Object.values(clubs)
          .filter(c => c.league === userLeagueKey)
          .map(c => c.id)
      );
  const leaguePlayers = Object.values(players).filter(p => p && leagueClubIds.has(p.clubId));
  const activeLeaguePlayers = leaguePlayers.filter(p => (p.stats?.appearances || 0) > 0);
  const awardPool = activeLeaguePlayers.length > 0 ? activeLeaguePlayers : leaguePlayers;

  const byMvp = [...awardPool].sort((a, b) => {
    const scoreA = (a.stats?.avgRating || 6.5) * 10 + (a.stats?.goals || 0) * 1.1 + (a.stats?.assists || 0) * 0.8 + (a.clubId === leagueChampions[userLeagueKey]?.clubId ? 3 : 0);
    const scoreB = (b.stats?.avgRating || 6.5) * 10 + (b.stats?.goals || 0) * 1.1 + (b.stats?.assists || 0) * 0.8 + (b.clubId === leagueChampions[userLeagueKey]?.clubId ? 3 : 0);
    return scoreB - scoreA || b.ovr - a.ovr;
  });
  const byScorer = [...awardPool].sort((a, b) => (b.stats?.goals || 0) - (a.stats?.goals || 0) || b.ovr - a.ovr);
  const byAssister = [...awardPool].sort((a, b) => (b.stats?.assists || 0) - (a.stats?.assists || 0) || b.ovr - a.ovr);
  const isValidU21Candidate = (p: Player) =>
    p.age <= 21 && !p.isRetired && !(p.name || '').includes('未確認');
  const youngPool = awardPool.filter(isValidU21Candidate);
  const byYoung = [...youngPool].sort((a, b) =>
    ((b.stats?.avgRating || 6.5) * 10 + (b.stats?.goals || 0) + (b.stats?.assists || 0)) -
    ((a.stats?.avgRating || 6.5) * 10 + (a.stats?.goals || 0) + (a.stats?.assists || 0)) || b.ovr - a.ovr
  );

  const leagueBestXiByLeague = buildAllLeaguesBestXi(state, standingsSource);
  // Build consistent per-league awards strictly from LEAGUE competition stats (never mixing cups/Europe)
  const leagueAwardsByLeague: NonNullable<SeasonSummaryData['leagueAwardsByLeague']> = {};
  Object.entries(leagueBestXiByLeague).forEach(([lk, snap]) => {
    const lkKey = lk as LeagueKey;
    const lkRows = standingsSource[lkKey] || [];
    const maxAppsForLk = lkRows.length >= 2
      ? Math.min(38, (lkRows.length - 1) * 2)
      : (['bundesliga', '2-bundesliga', 'ligue-1', 'ligue-2', 'eredivisie', 'pro-league'].includes(lkKey) ? 34 : 38);
    const lkClubIds = lkRows.length > 0
      ? new Set(lkRows.map(r => r.clubId))
      : new Set(Object.values(clubs).filter(c => c.league === lkKey).map(c => c.id));
    const lkPlayers = Object.values(players).filter(p => p && lkClubIds.has(p.clubId));
    const getLgStats = (p: Player) => getPlayerLeagueStats(p, lkKey, maxAppsForLk);
    const lkEntries = lkPlayers.map(p => ({ p, st: getLgStats(p) }));
    const lkActive = lkEntries.filter(e => e.st.appearances > 0);
    const lkPool = lkActive.length > 0 ? lkActive : lkEntries;
    if (lkPool.length === 0) return;

    const mvpFromXi = snap.mvpPlayerId ? players[snap.mvpPlayerId] : undefined;
    const lkByScorer = [...lkPool].sort((a, b) => b.st.goals - a.st.goals || b.st.assists - a.st.assists || b.p.ovr - a.p.ovr);
    const lkByAssister = [...lkPool].sort((a, b) => b.st.assists - a.st.assists || b.st.goals - a.st.goals || b.p.ovr - a.p.ovr);
    const lkYoung = lkPool.filter(e => isValidU21Candidate(e.p));
    const lkYoungFallback = lkYoung.length > 0 ? lkYoung : lkEntries.filter(e => isValidU21Candidate(e.p));
    const lkByYoung = [...lkYoungFallback].sort((a, b) =>
      (b.st.avgRating * 10 + b.st.goals + b.st.assists) -
      (a.st.avgRating * 10 + a.st.goals + a.st.assists) || b.p.ovr - a.p.ovr
    );
    const fallbackMvp = snap.players.find(p => p.isMvp) || snap.players[0];

    leagueAwardsByLeague[lk] = {
      leagueMvp: mvpFromXi ? toSeasonAwardPlayer(mvpFromXi, clubs, getLgStats(mvpFromXi)) : fallbackMvp,
      leagueTopScorer: lkByScorer[0] ? toSeasonAwardPlayer(lkByScorer[0].p, clubs, lkByScorer[0].st) : undefined,
      leagueTopAssister: lkByAssister[0] ? toSeasonAwardPlayer(lkByAssister[0].p, clubs, lkByAssister[0].st) : undefined,
      leagueYoungPlayer: lkByYoung[0] ? toSeasonAwardPlayer(lkByYoung[0].p, clubs, lkByYoung[0].st) : undefined
    };
  });

  const userBestXiSnapshot = leagueBestXiByLeague[userLeagueKey];
  const fallbackUserRows = standingsSource[userLeagueKey] || [];
  const fallbackMaxUserApps = fallbackUserRows.length >= 2
    ? Math.min(38, (fallbackUserRows.length - 1) * 2)
    : (['bundesliga', '2-bundesliga', 'ligue-1', 'ligue-2', 'eredivisie', 'pro-league', 'j1-league', 'j2-league', 'j3-league'].includes(userLeagueKey) ? 34 : 38);
  const fallbackUserBestXi = userBestXiSnapshot
    ? userBestXiSnapshot
    : pickStrictFormationBestXi(
        awardPool.map(p => {
          const lg = getPlayerLeagueStats(p, userLeagueKey, fallbackMaxUserApps);
          return {
            player: p,
            appearances: lg.appearances,
            goals: lg.goals,
            assists: lg.assists,
            cleanSheets: lg.cleanSheets,
            avgRating: lg.avgRating
          };
        }),
        clubs
      );
  const leagueBestXi = fallbackUserBestXi.players;
  const leagueBestXiFormation = fallbackUserBestXi.formation;
  const userLeagueAwards = leagueAwardsByLeague[userLeagueKey];

  // Frozen growth highlights snapshot (never mutates when opened in later seasons!)
  const growthHighlights: NonNullable<SeasonSummaryData['growthHighlights']> = userClub
    ? Object.values(players)
        .filter(p => p && p.clubId === userClub.id)
        .map(p => {
          const exact = p.exactOvr ?? p.ovr;
          const startExact = p.seasonStartExactOvr ?? p.seasonStartOvr ?? exact;
          const delta = Math.round((exact - startExact) * 10) / 10;
          return {
            playerId: p.id,
            playerName: p.name,
            position: p.position,
            age: p.age,
            ovr: p.ovr,
            delta
          };
        })
        .filter(item => item.delta !== 0)
        .sort((a, b) => b.delta - a.delta)
        .slice(0, 6)
    : [];

  // Club Top Scorer snapshot (All Competitions vs League only separated)
  const clubActivePlayers = userClub
    ? Object.values(players).filter(p => p && p.clubId === userClub.id && (p.stats?.appearances || 0) > 0)
    : [];
  const clubTopScorerPlayer = [...clubActivePlayers].sort(
    (a, b) => (b.stats?.goals || 0) - (a.stats?.goals || 0) || (b.stats?.assists || 0) - (a.stats?.assists || 0) || b.ovr - a.ovr
  )[0];
  const clubTopScorer: SeasonSummaryData['clubTopScorer'] = clubTopScorerPlayer
    ? {
        playerId: clubTopScorerPlayer.id,
        playerName: clubTopScorerPlayer.name,
        position: clubTopScorerPlayer.position,
        goals: clubTopScorerPlayer.stats?.goals || 0,
        assists: clubTopScorerPlayer.stats?.assists || 0,
        appearances: clubTopScorerPlayer.stats?.appearances || 0
      }
    : undefined;
  const maxLeagueGamesForUser = userRows.length >= 2
    ? Math.min(38, (userRows.length - 1) * 2)
    : (['bundesliga', '2-bundesliga', 'ligue-1', 'ligue-2', 'eredivisie', 'pro-league'].includes(userLeagueKey) ? 34 : 38);

  const clubLeagueScorerEntry = clubActivePlayers
    .map(p => {
      const lgSt = getPlayerLeagueStats(p, userLeagueKey, maxLeagueGamesForUser, {
        allowOtherDomesticLeagues: true
      });
      return {
        p,
        goals: lgSt.goals,
        assists: lgSt.assists,
        appearances: lgSt.appearances
      };
    })
    .filter(x => x.appearances > 0)
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists || b.p.ovr - a.p.ovr)[0];
  const clubLeagueTopScorer: SeasonSummaryData['clubLeagueTopScorer'] = clubLeagueScorerEntry
    ? {
        playerId: clubLeagueScorerEntry.p.id,
        playerName: clubLeagueScorerEntry.p.name,
        position: clubLeagueScorerEntry.p.position,
        goals: clubLeagueScorerEntry.goals,
        assists: clubLeagueScorerEntry.assists,
        appearances: clubLeagueScorerEntry.appearances
      }
    : undefined;

  // Club Domestic Cup Results snapshot (ALL domestic cups played by the user club with round + opponent + score)
  const clubCupResults: NonNullable<SeasonSummaryData['clubCupResults']> = [];
  if (userClub) {
    const byComp = new Map<string, MatchFixture[]>();
    allSeasonFixtures
      .filter(f => f.competitionType === 'domestic_cup' && (f.homeClubId === userClub.id || f.awayClubId === userClub.id))
      .forEach(f => {
        const list = byComp.get(f.competition) || [];
        list.push(f);
        byComp.set(f.competition, list);
      });
    byComp.forEach((fxList, compId) => {
      const sorted = [...fxList].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      const last = sorted[0];
      const isHome = last.homeClubId === userClub.id;
      const oppId = isHome ? last.awayClubId : last.homeClubId;
      const oppName = clubs[oppId]?.name || oppId;
      const myGoals = isHome ? (last.homeScore ?? 0) : (last.awayScore ?? 0);
      const oppGoals = isHome ? (last.awayScore ?? 0) : (last.homeScore ?? 0);
      const pkPart = last.penaltyShootout
        ? ` (PK ${isHome ? last.penaltyShootout.homeScore : last.penaltyShootout.awayScore}-${isHome ? last.penaltyShootout.awayScore : last.penaltyShootout.homeScore})`
        : '';
      const wonLast =
        last.winnerClubId === userClub.id ||
        last.penaltyShootout?.winnerClubId === userClub.id ||
        myGoals > oppGoals;
      const isFinalCup = Boolean(last.isFinal || last.round === '決勝' || (last.round || '').toLowerCase() === 'final');
      const roundLabel = isFinalCup
        ? (wonLast ? '優勝' : '準優勝')
        : (last.round ? `${last.round}${wonLast ? '突破' : '敗退'}` : `${sorted.length}試合消化`);
      clubCupResults.push({
        competitionId: compId,
        competitionName: last.competitionName || compId,
        roundLabel,
        lastOpponentName: oppName,
        lastScore: `${myGoals}-${oppGoals}${pkPart}`,
        isChampion: isFinalCup && wonLast
      });
    });
    // Ensure domestic cup entries are explicitly reported for both J-League and European major leagues
    if (['j1-league', 'j2-league', 'j3-league'].includes(userLeagueKey)) {
      const ensureUserCupEntry = (compId: 'levain-cup' | 'emperors-cup', compName: string) => {
        if (clubCupResults.some(r => r.competitionId === compId)) return;
        const isChamp = cupChampions[compId]?.championClubId === userClub.id;
        clubCupResults.push({
          competitionId: compId,
          competitionName: compName,
          roundLabel: isChamp ? '優勝' : '大会不参加／早期敗退',
          isChampion: isChamp
        });
      };
      ensureUserCupEntry('emperors-cup', '天皇杯');
      ensureUserCupEntry('levain-cup', 'ルヴァンカップ');
    } else if (clubCupResults.length === 0) {
      const domesticCupMeta: Partial<Record<LeagueKey, { id: string; name: string }>> = {
        'laliga': { id: 'copa-del-rey', name: 'コパ・デル・レイ' },
        'segunda-division': { id: 'copa-del-rey', name: 'コパ・デル・レイ' },
        'premier-league': { id: 'fa-cup', name: 'FAカップ' },
        'championship': { id: 'fa-cup', name: 'FAカップ' },
        'bundesliga': { id: 'dfb-pokal', name: 'DFBポカール' },
        '2-bundesliga': { id: 'dfb-pokal', name: 'DFBポカール' },
        'serie-a': { id: 'coppa-italia', name: 'コッパ・イタリア' },
        'serie-b': { id: 'coppa-italia', name: 'コッパ・イタリア' },
        'ligue-1': { id: 'coupe-de-france', name: 'クープ・ドゥ・フランス' },
        'ligue-2': { id: 'coupe-de-france', name: 'クープ・ドゥ・フランス' }
      };
      const meta = domesticCupMeta[userLeagueKey];
      if (meta) {
        const matchedTour = cupChampions[meta.id];
        const isChamp = matchedTour?.championClubId === userClub.id;
        const isRunner = matchedTour?.runnerUpClubId === userClub.id;
        clubCupResults.push({
          competitionId: meta.id,
          competitionName: matchedTour?.competitionName || meta.name,
          roundLabel: isChamp ? '優勝' : isRunner ? '準優勝' : 'ベスト16／早期敗退',
          isChampion: isChamp
        });
      }
    }
    // Also include European competitions (UCL / UEL / UECL) reached round
    const euroIds = ['ucl', 'uel', 'uecl'] as const;
    const euroLabelMap: Record<string, string> = {
      ucl: 'UEFAチャンピオンズリーグ',
      uel: 'UEFAヨーロッパリーグ',
      uecl: 'UEFAカンファレンスリーグ'
    };
    euroIds.forEach(eid => {
      if (clubCupResults.some(r => r.competitionId === eid)) return;
      const euroFx = allSeasonFixtures
        .filter(f => f.competition === eid && (f.homeClubId === userClub.id || f.awayClubId === userClub.id))
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      const champInfo = cupChampions[eid];
      if (euroFx.length === 0 && champInfo?.championClubId !== userClub.id && champInfo?.runnerUpClubId !== userClub.id) {
        return;
      }
      if (champInfo?.championClubId === userClub.id) {
        clubCupResults.push({
          competitionId: eid,
          competitionName: champInfo.competitionName || euroLabelMap[eid],
          roundLabel: '優勝',
          isChampion: true
        });
        return;
      }
      if (champInfo?.runnerUpClubId === userClub.id) {
        clubCupResults.push({
          competitionId: eid,
          competitionName: champInfo.competitionName || euroLabelMap[eid],
          roundLabel: '準優勝',
          isChampion: false
        });
        return;
      }
      const last = euroFx[0];
      const isHome = last.homeClubId === userClub.id;
      const oppId = isHome ? last.awayClubId : last.homeClubId;
      const oppName = clubs[oppId]?.name || oppId;
      const myGoals = isHome ? (last.homeScore ?? 0) : (last.awayScore ?? 0);
      const oppGoals = isHome ? (last.awayScore ?? 0) : (last.homeScore ?? 0);
      const roundRaw = String(last.round || '');
      const pkPart = last.penaltyShootout
        ? ` (PK ${isHome ? last.penaltyShootout.homeScore : last.penaltyShootout.awayScore}-${isHome ? last.penaltyShootout.awayScore : last.penaltyShootout.homeScore})`
        : '';
      const isActualFinal =
        Boolean(last.isFinal) &&
        !/play-?off|round of 16|quarter|semi|プレーオフ|ラウンド16|準々決勝|準決勝/i.test(roundRaw);
      const wonLast =
        last.winnerClubId === userClub.id ||
        last.penaltyShootout?.winnerClubId === userClub.id ||
        myGoals > oppGoals;
      const roundLabel = isActualFinal
        ? (wonLast ? '優勝' : '準優勝')
        : /準決勝|semi/i.test(roundRaw)
          ? '準決勝敗退'
          : /準々決勝|quarter/i.test(roundRaw)
            ? '準々決勝敗退'
            : /ラウンド16|round of 16/i.test(roundRaw)
              ? 'ラウンド16敗退'
              : /プレーオフ|play-?off/i.test(roundRaw)
                ? 'プレーオフ敗退'
                : 'リーグフェーズ敗退';
      clubCupResults.push({
        competitionId: eid,
        competitionName: last.competitionName || euroLabelMap[eid],
        roundLabel,
        lastOpponentName: oppName,
        lastScore: `${myGoals}-${oppGoals}${pkPart}`,
        isChampion: isActualFinal && wonLast
      });
    });
  }
  const clubCupResult: SeasonSummaryData['clubCupResult'] = clubCupResults[0]
    ? {
        competitionName: clubCupResults[0].competitionName,
        roundLabel: clubCupResults[0].roundLabel,
        lastOpponentName: clubCupResults[0].lastOpponentName,
        lastScore: clubCupResults[0].lastScore,
        isChampion: clubCupResults[0].isChampion
      }
    : undefined;

  // Financial Summary (ledger single-source-of-truth + legacy fallback)
  const financialSummary = computeSeasonFinancialSummary(state, endingSeason, userClub, {
    overrideEndingBudget: options?.overrideEndingBudget
  });

  const finishPos = userRankIdx >= 0 ? userRankIdx + 1 : 0;
  const leagueTeamCount = Math.max(12, userRows.length || 20);
  const playedGames = userRow?.played || 0;
  const ppg = playedGames > 0 ? (userRow?.points || 0) / playedGames : 0;
  // Strictly count REAL cup tournaments only (never promotion playoffs or pre-season friendlies!)
  const wonUserCupCount = Object.values(cupChampions).filter(
    c =>
      Boolean(c.championClubName) &&
      c.championClubId === state.userClubId &&
      !c.competitionId.includes('playoff') &&
      !c.competitionId.includes('barrage') &&
      !c.competitionId.includes('friendly') &&
      !c.competitionId.includes('preseason')
  ).length;
  const conf = state.boardConfidence ?? 75;

  let expectedRankMax = 10;
  if (userClub?.target === 'リーグ優勝') expectedRankMax = 1;
  else if (userClub?.target === 'チャンピオンズリーグ出場圏') expectedRankMax = 4;
  else if (userClub?.target === '欧州大会圏内' || userClub?.target === '1部昇格') expectedRankMax = 6;
  else if (userClub?.target === '上位進出' || userClub?.target === '昇格プレーオフ進出') expectedRankMax = 8;
  else if (userClub?.target === '中位安定') expectedRankMax = 12;
  else expectedRankMax = 16;

  const overachieveSteps = finishPos > 0 ? expectedRankMax - finishPos : 0;
  const isRelegatedSeason = Boolean(
    options?.isUserRelegated ||
    (finishPos > 0 && finishPos >= Math.max(16, leagueTeamCount - 2) && !['j3-league', 'championship', 'segunda-division', '2-bundesliga', 'serie-b', 'ligue-2'].includes(userLeagueKey))
  );
  const rankGapFromTarget = finishPos > 0 ? finishPos - expectedRankMax : 0; // positive = missed target
  let managerGrade: SeasonSummaryData['managerGrade'] = 'B';
  if (isRelegatedSeason) {
    managerGrade = wonUserCupCount >= 1 ? 'C' : 'D';
  } else if (finishPos <= 0) {
    managerGrade = 'B';
  } else if ((finishPos === 1 && (wonUserCupCount >= 1 || ppg >= 2.15)) || (finishPos <= 2 && wonUserCupCount >= 2)) {
    managerGrade = 'S';
  } else if (finishPos === 1 || (finishPos <= 3 && wonUserCupCount >= 1) || (finishPos <= 3 && overachieveSteps >= 3 && ppg >= 1.85)) {
    managerGrade = 'A+';
  } else if ((finishPos <= expectedRankMax && finishPos <= 4) || (wonUserCupCount >= 1 && finishPos <= Math.max(6, expectedRankMax + 1)) || (finishPos <= 6 && overachieveSteps >= 4)) {
    managerGrade = 'A';
  } else if (finishPos <= expectedRankMax || (wonUserCupCount >= 1 && finishPos <= expectedRankMax + 2)) {
    managerGrade = 'B+';
  } else if (rankGapFromTarget <= 2 && ppg >= 1.0) {
    managerGrade = 'B';
  } else if (rankGapFromTarget <= 5) {
    managerGrade = 'C';
  } else {
    managerGrade = 'D';
  }

  const targetText = userClub?.target || `${expectedRankMax}位以内`;
  const managerComment =
    isRelegatedSeason
      ? `${userClub?.name || 'クラブ'}は${finishPos > 0 ? `${finishPos}位で` : ''}降格という厳しい結末となりました。来季の1年でのトップディビジョン復帰が急務となります。`
      : finishPos === 1
      ? `${userClub?.name || 'クラブ'}を見事リーグ制覇へと導き、クラブの歴史に新たな黄金時代を刻みました。`
      : wonUserCupCount > 0 && rankGapFromTarget <= 2
      ? `カップ戦タイトルを獲得し、勝負強さと確かなチームマネジメントを示した実りあるシーズンとなりました。`
      : finishPos > 0 && finishPos < expectedRankMax
      ? `目標「${targetText}」を上回る${finishPos}位でフィニッシュ。安定した戦術と選手起用が高く評価されました。`
      : finishPos > 0 && finishPos === expectedRankMax
      ? `目標「${targetText}」を達成（${finishPos}位）。来季はさらなる高みを目指します。`
      : wonUserCupCount > 0
      ? `リーグは目標「${targetText}」に届かない${finishPos}位でしたが、カップ戦優勝で確かな勝負強さを示しました。`
      : rankGapFromTarget <= 2
      ? `目標「${targetText}」にわずかに届かない${finishPos}位（目標比${rankGapFromTarget}位差）。内容面の改善と上積みが必要です。`
      : `目標「${targetText}」を下回る${finishPos}位（${expectedRankMax}位以内目標に対し${rankGapFromTarget}位差）に終わり、理事会・サポーターからは厳しい評価が下されました。`;

  return {
    season: endingSeason,
    userClubId: state.userClubId || '',
    userClubName: userClub?.name || '',
    leagueKey: userLeagueKey,
    leagueName: LEAGUE_TITLE_MAP[userLeagueKey] || userLeagueKey,
    userLeagueFinish: finishPos,
    userLeaguePoints: userRow?.points || 0,
    userLeagueRecord: {
      played: userRow?.played || 0,
      won: userRow?.won || 0,
      drawn: userRow?.drawn || 0,
      lost: userRow?.lost || 0,
      goalsFor: userRow?.goalsFor || 0,
      goalsAgainst: userRow?.goalsAgainst || 0
    },
    leagueChampions,
    cupChampions,
    emperorsCupChampion,
    emperorsCupMvp,
    emperorsCupBestXi,
    leagueMvp: userLeagueAwards?.leagueMvp || (byMvp[0] ? toSeasonAwardPlayer(byMvp[0], clubs) : undefined),
    leagueTopScorer: userLeagueAwards?.leagueTopScorer || (byScorer[0] ? toSeasonAwardPlayer(byScorer[0], clubs) : undefined),
    leagueTopAssister: userLeagueAwards?.leagueTopAssister || (byAssister[0] ? toSeasonAwardPlayer(byAssister[0], clubs) : undefined),
    leagueYoungPlayer: userLeagueAwards?.leagueYoungPlayer || (byYoung[0] ? toSeasonAwardPlayer(byYoung[0], clubs) : undefined),
    leagueBestXi,
    leagueBestXiFormation,
    leagueBestXiByLeague,
    leagueAwardsByLeague,
    growthHighlights,
    clubTopScorer,
    clubLeagueTopScorer,
    clubCupResult,
    clubCupResults,
    finalStandingsTop10: userRows.slice(0, 10),
    financialSummary,
    managerGrade,
    managerComment,
    generatedAt: state.currentDate
  };
}

export type FastForwardTargetType =
  | 'next_match'
  | 'transfer_window_open'
  | 'transfer_window_close'
  | 'transfer_deadline'
  | 'days_7'
  | 'end_of_month'
  | 'season_end'
  | 'target_date';

export interface SkipPreviewInfo {
  next_match: string;
  days_7: string;
  end_of_month: string;
  transfer_window_open: string;
  transfer_window_close: string;
  season_end: string;
}

function formatShortMmDd(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  return `${parseInt(m, 10)}/${parseInt(d, 10)}`;
}

export function computeSkipPreviewInfo(
  state: GameWorldState,
  language: 'ja' | 'en' | 'es' = 'ja'
): SkipPreviewInfo {
  const cur = state.currentDate || '2026-07-01';
  const curYear = parseInt(cur.slice(0, 4), 10) || 2026;
  const curMonth = parseInt(cur.slice(5, 7), 10) || 7;
  const mmdd = cur.slice(5);

  // Next match preview
  const upcomingClub = state.userClubId
    ? [...(state.fixtures || [])]
        .filter(f => f.status === 'upcoming' && f.date >= cur && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId))
        .sort((a, b) => a.date.localeCompare(b.date))[0]
    : undefined;
  const activeNtCode = state.nationalManager?.status === 'active' ? state.nationalManager.activeNationCode : undefined;
  const upcomingNt = activeNtCode
    ? [...(state.nationalFixtures || [])]
        .filter(f => f.status === 'upcoming' && f.date >= cur && (f.homeNationCode === activeNtCode || f.awayNationCode === activeNtCode))
        .sort((a, b) => a.date.localeCompare(b.date))[0]
    : undefined;

  let nextMatchObj = upcomingClub;
  if (upcomingNt && (!nextMatchObj || upcomingNt.date < nextMatchObj.date)) {
    nextMatchObj = upcomingNt;
  }

  let nextMatchPreview = language === 'ja' ? '予定なし' : language === 'es' ? 'Sin partido' : 'None';
  if (nextMatchObj) {
    let oppShort = '';
    if (nextMatchObj.isNationalTeamMatch) {
      const oppName = nextMatchObj.homeNationCode === activeNtCode ? nextMatchObj.awayClubName : nextMatchObj.homeClubName;
      oppShort = oppName || 'NT';
    } else {
      const oppId = nextMatchObj.homeClubId === state.userClubId ? nextMatchObj.awayClubId : nextMatchObj.homeClubId;
      oppShort = state.clubs?.[oppId]?.shortName || state.clubs?.[oppId]?.name || '';
    }
    if (language !== 'ja' && oppShort) {
      oppShort = romanizeKnownJapaneseEntities(oppShort);
    }
    nextMatchPreview = oppShort ? `${formatShortMmDd(nextMatchObj.date)} vs ${oppShort}` : formatShortMmDd(nextMatchObj.date);
  }

  // 7 days preview
  const plus7 = addDays(cur, 7);
  const days7Preview = `${formatShortMmDd(plus7)} (+7d)`;

  // End of month preview (advance to next month-end if already on current month's final day)
  const curDayNum = parseInt(cur.slice(8, 10), 10) || 1;
  const lastDayOfCurMonth = new Date(curYear, curMonth, 0).getDate();
  let eomYear = curYear;
  let eomMonth = curMonth;
  if (curDayNum >= lastDayOfCurMonth) {
    eomMonth += 1;
    if (eomMonth > 12) {
      eomMonth = 1;
      eomYear += 1;
    }
  }
  const eomLastDay = new Date(eomYear, eomMonth, 0).getDate();
  const eomPreview = `${eomMonth}/${eomLastDay}`;

  // Transfer window open (01-01 or 07-01)
  let nextOpen = `${curYear + 1}-01-01`;
  if (mmdd < '01-01') nextOpen = `${curYear}-01-01`;
  else if (mmdd < '07-01') nextOpen = `${curYear}-07-01`;
  const openPreview = formatShortMmDd(nextOpen);

  // Transfer window close (01-31 or 08-31)
  let nextClose = `${curYear + 1}-01-31`;
  if (mmdd < '01-31') nextClose = `${curYear}-01-31`;
  else if (mmdd < '08-31') nextClose = `${curYear}-08-31`;
  const closePreview = formatShortMmDd(nextClose);

  const seasonEndYear = curMonth >= 7 ? curYear + 1 : curYear;
  const seasonEndDate = `${seasonEndYear}-06-30`;
  const seasonEndPreview = formatShortMmDd(seasonEndDate);

  return {
    next_match: nextMatchPreview,
    days_7: days7Preview,
    end_of_month: eomPreview,
    transfer_window_open: openPreview,
    transfer_window_close: closePreview,
    season_end: seasonEndPreview
  };
}

export interface FastForwardSession {
  initialState: GameWorldState;
  currentState: GameWorldState;
  targetType: FastForwardTargetType;
  targetDate?: string;
  stopBeforeImportantMatch: boolean;
  startDate: string;
  startMonth: string;
  maxDays: number;
  estimatedTotalDays: number;
  daysCount: number;
  userMatchesPlayed: MatchFixture[];
  injuriesCount: number;
  logs: FastForwardLogItem[];
  done: boolean;
  earlyResult?: DayProgressionResult;
}

export function createFastForwardSession(
  initialState: GameWorldState,
  targetType: FastForwardTargetType,
  options?: { targetDate?: string; stopBeforeImportantMatch?: boolean }
): FastForwardSession {
  const cur = initialState.currentDate || '2026-07-01';
  const isLongHorizon =
    targetType === 'transfer_window_open' ||
    targetType === 'transfer_window_close' ||
    targetType === 'transfer_deadline' ||
    targetType === 'season_end' ||
    targetType === 'target_date';
  const maxDays = isLongHorizon ? 366 : 90;

  let estimatedTotalDays = 7;
  let resolvedTargetDate = options?.targetDate;
  const curYear = parseInt(cur.slice(0, 4), 10) || 2026;
  const curMonth = parseInt(cur.slice(5, 7), 10) || 7;
  const curMmDd = cur.slice(5);

  if (targetType === 'days_7') {
    estimatedTotalDays = 7;
    resolvedTargetDate = addDays(cur, 7);
  } else if (targetType === 'end_of_month') {
    const d = parseInt(cur.slice(8, 10), 10) || 1;
    let targetY = curYear;
    let targetM = curMonth;
    const lastDOfCur = new Date(curYear, curMonth, 0).getDate();
    if (d >= lastDOfCur) {
      targetM += 1;
      if (targetM > 12) {
        targetM = 1;
        targetY += 1;
      }
    }
    const lastD = new Date(targetY, targetM, 0).getDate();
    resolvedTargetDate = `${targetY}-${String(targetM).padStart(2, '0')}-${String(lastD).padStart(2, '0')}`;
    estimatedTotalDays = Math.max(1, daysBetweenDates(cur, resolvedTargetDate));
  } else if (targetType === 'target_date' && options?.targetDate) {
    estimatedTotalDays = Math.max(1, daysBetweenDates(cur, options.targetDate));
    resolvedTargetDate = options.targetDate;
  } else if (targetType === 'next_match') {
    const upcomingClub = (initialState.fixtures || [])
      .filter(f => f.status === 'upcoming' && f.date >= cur && initialState.userClubId && (f.homeClubId === initialState.userClubId || f.awayClubId === initialState.userClubId))
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    const ntCode = initialState.nationalManager?.status === 'active' ? initialState.nationalManager.activeNationCode : undefined;
    const upcomingNt = ntCode
      ? (initialState.nationalFixtures || [])
          .filter(f => f.status === 'upcoming' && f.date >= cur && (f.homeNationCode === ntCode || f.awayNationCode === ntCode))
          .sort((a, b) => a.date.localeCompare(b.date))[0]
      : undefined;
    let nextFix = upcomingClub;
    if (upcomingNt && (!nextFix || upcomingNt.date < nextFix.date)) nextFix = upcomingNt;
    estimatedTotalDays = nextFix ? Math.max(1, daysBetweenDates(cur, nextFix.date)) : 14;
    resolvedTargetDate = nextFix?.date;
  } else if (targetType === 'transfer_window_open') {
    resolvedTargetDate = curMmDd < '01-01' ? `${curYear}-01-01` : curMmDd < '07-01' ? `${curYear}-07-01` : `${curYear + 1}-01-01`;
    estimatedTotalDays = Math.max(1, daysBetweenDates(cur, resolvedTargetDate));
  } else if (targetType === 'transfer_window_close' || targetType === 'transfer_deadline') {
    resolvedTargetDate = curMmDd < '01-31' ? `${curYear}-01-31` : curMmDd < '08-31' ? `${curYear}-08-31` : `${curYear + 1}-01-31`;
    estimatedTotalDays = Math.max(1, daysBetweenDates(cur, resolvedTargetDate));
  } else if (targetType === 'season_end') {
    const endYear = curMonth >= 7 ? curYear + 1 : curYear;
    resolvedTargetDate = `${endYear}-06-30`;
    estimatedTotalDays = Math.max(1, daysBetweenDates(cur, resolvedTargetDate));
  } else {
    estimatedTotalDays = 30;
  }

  const immediateEomDone =
    targetType === 'end_of_month' && Boolean(resolvedTargetDate && cur >= resolvedTargetDate);
  const immediateTargetDone =
    targetType === 'target_date' && (!options?.targetDate || cur >= options.targetDate);
  const immediateDone = immediateEomDone || immediateTargetDone;

  return {
    initialState,
    currentState: initialState,
    targetType,
    targetDate: resolvedTargetDate,
    stopBeforeImportantMatch: Boolean(options?.stopBeforeImportantMatch),
    startDate: cur,
    startMonth: cur.split('-')[1],
    maxDays,
    estimatedTotalDays,
    daysCount: 0,
    userMatchesPlayed: [],
    injuriesCount: 0,
    logs: [],
    done: immediateDone,
    earlyResult: immediateDone
      ? {
          updatedState: initialState,
          stoppedReason: immediateEomDone
            ? `【月末到達済み】本日は今月の最終日（${formatDateJP(cur)}）です。`
            : `【指定日到達】${formatDateJP(cur)} に到達しました。`
        }
      : undefined
  };
}

export function stepFastForwardSession(session: FastForwardSession): FastForwardSession {
  if (session.done || session.daysCount >= session.maxDays) {
    return { ...session, done: true };
  }

  const nextDaysCount = session.daysCount + 1;
  const prevWasOpen = session.currentState.isTransferWindowOpen;
  const autoSimulate = session.targetType !== 'next_match';
  const res = advanceOneDay(session.currentState, autoSimulate, {
    stopBeforeImportantMatch: session.stopBeforeImportantMatch
  });
  const nextState = res.updatedState;
  const nextMatches = [...session.userMatchesPlayed];
  let nextInjuries = session.injuriesCount;
  const nextLogs = [...session.logs, ...(res.dayEvents || [])].slice(-40);

  if (res.userSimulatedFixture) {
    nextMatches.push(res.userSimulatedFixture);
    const injs = (res.userSimulatedFixture.events || []).filter(
      e => e.type === 'injury' && e.clubId === session.initialState.userClubId
    ).length;
    nextInjuries += injs;
  }

  if (res.hasUserMatchToday || (!autoSimulate && res.stoppedReason)) {
    return {
      ...session,
      currentState: nextState,
      daysCount: nextDaysCount,
      userMatchesPlayed: nextMatches,
      injuriesCount: nextInjuries,
      logs: nextLogs,
      done: true,
      earlyResult: res
    };
  }

  let reachedTarget = nextDaysCount >= session.maxDays;
  const mmdd = nextState.currentDate.slice(5);

  if (session.targetType === 'transfer_window_open') {
    if ((!prevWasOpen && nextState.isTransferWindowOpen) || mmdd === '07-01' || mmdd === '01-01') {
      reachedTarget = true;
    }
  } else if (session.targetType === 'transfer_deadline' || session.targetType === 'transfer_window_close') {
    if ((prevWasOpen && !nextState.isTransferWindowOpen) || mmdd === '08-31' || mmdd === '01-31') {
      reachedTarget = true;
    }
  } else if (session.targetType === 'days_7' && nextDaysCount >= 7) {
    reachedTarget = true;
  } else if (session.targetType === 'end_of_month') {
    const targetEom = session.targetDate;
    const currentMonth = nextState.currentDate.split('-')[1];
    if ((targetEom && nextState.currentDate >= targetEom) || currentMonth !== session.startMonth) {
      reachedTarget = true;
    }
  } else if (session.targetType === 'season_end') {
    const targetEnd = session.targetDate;
    if (
      (targetEnd && nextState.currentDate >= targetEnd) ||
      nextState.season !== session.initialState.season ||
      mmdd === '06-30'
    ) {
      reachedTarget = true;
    }
  } else if (session.targetType === 'target_date' && session.targetDate && nextState.currentDate >= session.targetDate) {
    reachedTarget = true;
  }

  return {
    ...session,
    currentState: nextState,
    daysCount: nextDaysCount,
    userMatchesPlayed: nextMatches,
    injuriesCount: nextInjuries,
    logs: nextLogs,
    done: reachedTarget
  };
}

export function buildFastForwardSummaryResult(
  session: FastForwardSession,
  wasStoppedManually: boolean = false
): DayProgressionResult {
  if (session.earlyResult && !wasStoppedManually) {
    return session.earlyResult;
  }

  const initialState = session.initialState;
  const currentState = session.currentState;
  const userMatchesPlayed = session.userMatchesPlayed;

  let wins = 0;
  let draws = 0;
  let losses = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;
  let cleanSheets = 0;

  const matchDetails = userMatchesPlayed.map(f => {
    const isHome = f.homeClubId === initialState.userClubId;
    const userScore = isHome ? (f.homeScore ?? 0) : (f.awayScore ?? 0);
    const oppScore = isHome ? (f.awayScore ?? 0) : (f.homeScore ?? 0);
    const oppClubId = isHome ? f.awayClubId : f.homeClubId;
    const oppName = currentState.clubs[oppClubId]?.shortName || currentState.clubs[oppClubId]?.name || '対戦相手';

    goalsFor += userScore;
    goalsAgainst += oppScore;
    if (oppScore === 0) cleanSheets++;

    let result: 'W' | 'D' | 'L' = 'D';
    if (userScore > oppScore) { wins++; result = 'W'; }
    else if (userScore < oppScore) { losses++; result = 'L'; }
    else { draws++; result = 'D'; }

    return {
      matchId: f.id,
      date: f.date,
      opponentName: oppName,
      isHome,
      score: `${userScore} - ${oppScore}`,
      result
    };
  });

  const periodSummary: PeriodSummary = {
    startDate: initialState.currentDate,
    endDate: currentState.currentDate,
    matchesPlayed: userMatchesPlayed.length,
    userMatchesCount: userMatchesPlayed.length,
    wins,
    draws,
    losses,
    goalsFor,
    goalsAgainst,
    cleanSheets,
    injuriesOccurred: session.injuriesCount,
    matchDetails
  };

  const stoppedReason = wasStoppedManually
    ? `【スキップ停止】${formatDateJP(currentState.currentDate)} で安全に停止・保存しました（${session.daysCount}日進行 / ${userMatchesPlayed.length}試合消化）。`
    : session.targetType === 'end_of_month'
      ? `【月末進行完了】${formatDateJP(initialState.currentDate)}から${formatDateJP(currentState.currentDate)}まで進めました（期間中 ${userMatchesPlayed.length}試合を自動シミュレーション）。`
      : session.targetType === 'days_7'
        ? `【1週間進行完了】7日間の日程を進めました（期間中 ${userMatchesPlayed.length}試合を自動シミュレーション）。`
        : session.targetType === 'transfer_window_open'
          ? `【移籍市場開幕】${formatDateJP(currentState.currentDate)} 移籍ウィンドウが開幕しました（期間中 ${userMatchesPlayed.length}試合を自動シミュレーション）。`
          : session.targetType === 'transfer_window_close' || session.targetType === 'transfer_deadline'
            ? `【移籍市場最終日】${formatDateJP(currentState.currentDate)} 移籍市場デッドラインに到達しました（期間中 ${userMatchesPlayed.length}試合を自動シミュレーション）。`
            : session.targetType === 'season_end'
              ? `【シーズン終了到達】${formatDateJP(currentState.currentDate)} シーズン終了まで進行しました（期間中 ${userMatchesPlayed.length}試合を自動シミュレーション）。`
              : session.targetType === 'target_date'
                ? `【指定日到達】${formatDateJP(currentState.currentDate)} まで進めました（期間中 ${userMatchesPlayed.length}試合を自動シミュレーション）。`
                : `時間スキップが完了しました。`;

  return {
    updatedState: currentState,
    stoppedReason,
    periodSummary
  };
}

// Unified fast-forward progression engine across matches, transfer windows, calendar target dates, and EOM
export function fastForwardUntil(
  initialState: GameWorldState,
  targetType: FastForwardTargetType,
  options?: { targetDate?: string; stopBeforeImportantMatch?: boolean }
): DayProgressionResult {
  let session = createFastForwardSession(initialState, targetType, options);
  while (!session.done && session.daysCount < session.maxDays) {
    session = stepFastForwardSession(session);
  }
  return buildFastForwardSummaryResult(session, false);
}

export function updateStandingsAfterMatch(standings: StandingsRow[], fixture: MatchFixture) {
  if (fixture.homeScore === undefined || fixture.awayScore === undefined) return;

  const homeRow = standings.find(s => s.clubId === fixture.homeClubId);
  const awayRow = standings.find(s => s.clubId === fixture.awayClubId);

  if (!homeRow || !awayRow) return;

  homeRow.played += 1;
  awayRow.played += 1;

  homeRow.goalsFor += fixture.homeScore;
  homeRow.goalsAgainst += fixture.awayScore;
  homeRow.goalDiff = homeRow.goalsFor - homeRow.goalsAgainst;

  awayRow.goalsFor += fixture.awayScore;
  awayRow.goalsAgainst += fixture.homeScore;
  awayRow.goalDiff = awayRow.goalsFor - awayRow.goalsAgainst;

  if (fixture.homeScore > fixture.awayScore) {
    homeRow.won += 1;
    homeRow.points += 3;
    awayRow.lost += 1;
    homeRow.form.unshift('W');
    awayRow.form.unshift('L');
  } else if (fixture.homeScore < fixture.awayScore) {
    awayRow.won += 1;
    awayRow.points += 3;
    homeRow.lost += 1;
    homeRow.form.unshift('L');
    awayRow.form.unshift('W');
  } else {
    homeRow.drawn += 1;
    homeRow.points += 1;
    awayRow.drawn += 1;
    awayRow.points += 1;
    homeRow.form.unshift('D');
    awayRow.form.unshift('D');
  }

  homeRow.form = homeRow.form.slice(0, 5);
  awayRow.form = awayRow.form.slice(0, 5);

  // Sort standings by points -> goal diff -> goals for
  standings.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    return b.goalsFor - a.goalsFor;
  });
}

/**
 * 【Requirement 1 & 11】REBUILD_STANDINGS_FROM_MATCH_RESULTS
 * 順位表はMatchRecord（終了済み試合結果）から再計算できるようにする。
 * 全クラブの試合数・勝利・引き分け・敗戦・得点・失点・得失点差・勝点を全大会で整合再構築。
 */
export function rebuildStandingsFromMatchResults(
  fixtures: MatchFixture[],
  clubs: Record<string, Club>,
  currentStandings?: Record<string, StandingsRow[]>,
  targetSeasonId?: string,
  onlyLeagues?: Set<LeagueKey>
): Record<LeagueKey, StandingsRow[]> {
  const standingsMap: Record<string, Record<string, StandingsRow>> = {};
  const standingsLeagueSet = new Set<string>(STANDINGS_LEAGUES);
  const activeScope = onlyLeagues && onlyLeagues.size > 0 && currentStandings
    ? onlyLeagues
    : undefined;
  const leagueMatchesByClub = new Map<string, MatchFixture[]>();

  // 1. Initialize clean entries for clubs across the target league scope
  for (const cId in clubs) {
    const club = clubs[cId];
    if (!club || !club.league) continue;
    if (activeScope && !activeScope.has(club.league as LeagueKey) && currentStandings?.[club.league]) {
      continue;
    }
    if (!standingsMap[club.league]) {
      standingsMap[club.league] = {};
    }
    standingsMap[club.league][club.id] = {
      clubId: club.id,
      clubName: club.name,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
      form: []
    };
  }

  // 2. Aggregate all finished fixtures strictly once (deduplicate by match ID, active season only, official leagues only)
  const processedFixtureIds = new Set<string>();
  for (const fixture of fixtures || []) {
    if (!fixture || !fixture.id || processedFixtureIds.has(fixture.id)) continue;
    processedFixtureIds.add(fixture.id);
    if (fixture.status !== 'finished' || fixture.homeScore === undefined || fixture.awayScore === undefined) continue;
    if (targetSeasonId && !isFixtureInSeason(fixture, targetSeasonId)) continue;

    const leagueKey = fixture.competition as LeagueKey;
    if (!standingsLeagueSet.has(leagueKey) || !standingsMap[leagueKey]) continue;

    const homeRow = standingsMap[leagueKey][fixture.homeClubId];
    const awayRow = standingsMap[leagueKey][fixture.awayClubId];
    if (!homeRow || !awayRow) continue;

    const hKey = `${leagueKey}__${fixture.homeClubId}`;
    let hList = leagueMatchesByClub.get(hKey);
    if (!hList) { hList = []; leagueMatchesByClub.set(hKey, hList); }
    hList.push(fixture);

    const aKey = `${leagueKey}__${fixture.awayClubId}`;
    let aList = leagueMatchesByClub.get(aKey);
    if (!aList) { aList = []; leagueMatchesByClub.set(aKey, aList); }
    aList.push(fixture);

    const hScore = fixture.homeScore;
    const aScore = fixture.awayScore;

    homeRow.played += 1;
    awayRow.played += 1;
    homeRow.goalsFor += hScore;
    homeRow.goalsAgainst += aScore;
    homeRow.goalDiff += (hScore - aScore);

    awayRow.goalsFor += aScore;
    awayRow.goalsAgainst += hScore;
    awayRow.goalDiff += (aScore - hScore);

    if (hScore > aScore) {
      homeRow.won += 1;
      homeRow.points += 3;
      awayRow.lost += 1;
    } else if (aScore > hScore) {
      awayRow.won += 1;
      awayRow.points += 3;
      homeRow.lost += 1;
    } else {
      homeRow.drawn += 1;
      homeRow.points += 1;
      awayRow.drawn += 1;
      awayRow.points += 1;
    }
  }

  // 3. Format, calculate recent 5 form (newest on left), and sort each rebuilt league table
  const result: Record<LeagueKey, StandingsRow[]> = currentStandings && activeScope
    ? ({ ...currentStandings } as Record<LeagueKey, StandingsRow[]>)
    : ({} as any);
  for (const [leagueKey, clubsMap] of Object.entries(standingsMap)) {
    const rows = Object.values(clubsMap);

    for (const r of rows) {
      const clubMatches = leagueMatchesByClub.get(`${leagueKey}__${r.clubId}`);
      if (clubMatches && clubMatches.length > 0) {
        clubMatches.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        r.form = clubMatches.slice(0, 5).map(f => {
          const isHome = f.homeClubId === r.clubId;
          const myScore = isHome ? (f.homeScore ?? 0) : (f.awayScore ?? 0);
          const oppScore = isHome ? (f.awayScore ?? 0) : (f.homeScore ?? 0);
          if (myScore > oppScore) return 'W';
          if (myScore === oppScore) return 'D';
          return 'L';
        });
      } else {
        r.form = [];
      }
    }

    // Preserve prior/pre-season order when tied with 0 matches played (never reshuffle to alphabetical on friendlies)
    const prevOrder = new Map<string, number>();
    const prevRows = currentStandings?.[leagueKey] || [];
    prevRows.forEach((pr, idx) => {
      if (pr?.clubId) prevOrder.set(pr.clubId, idx);
    });
    const leagueHasAnyPlayed = rows.some(r => r.played > 0);
    rows.sort((a, b) => {
      if (!leagueHasAnyPlayed) {
        const pa = prevOrder.get(a.clubId);
        const pb = prevOrder.get(b.clubId);
        if (pa !== undefined && pb !== undefined && pa !== pb) return pa - pb;
        const repDiff = (clubs[b.clubId]?.reputation || 0) - (clubs[a.clubId]?.reputation || 0);
        if (repDiff !== 0) return repDiff;
        return a.clubName.localeCompare(b.clubName);
      }
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
      if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
      if (b.won !== a.won) return b.won - a.won;
      const pa = prevOrder.get(a.clubId);
      const pb = prevOrder.get(b.clubId);
      if (pa !== undefined && pb !== undefined && pa !== pb) return pa - pb;
      const repDiff = (clubs[b.clubId]?.reputation || 0) - (clubs[a.clubId]?.reputation || 0);
      if (repDiff !== 0) return repDiff;
      return a.clubName.localeCompare(b.clubName);
    });

    result[leagueKey as LeagueKey] = rows;
  }

  return result;
}

export const REBUILD_STANDINGS_FROM_MATCH_RESULTS = rebuildStandingsFromMatchResults;

/**
 * Self-heals and validates season schedules across initial generation, mid-season loads (e.g. Feb 2027),
 * time skips, and multi-season rollovers without erasing finished match history or career progress.
 */
export function validateAndRepairSeasonSchedule(inputState: GameWorldState): {
  state: GameWorldState;
  repairsCount: number;
  logs: string[];
} {
  let state: GameWorldState = { ...inputState };
  let repairsCount = 0;
  const logs: string[] = [];

  const currentSeasonYear = parseInt((state.season || '2026/27').split('/')[0], 10) || 2026;
  const currentSeasonId = `${currentSeasonYear}/${String(currentSeasonYear + 1).slice(2)}`;
  if (!state.season) {
    state.season = currentSeasonId;
    repairsCount++;
  }

  // 1. Deduplicate fixtures by id, stamp seasonId, and offload prior-season finished fixtures into archivedFixtures
  const seenIds = new Set<string>();
  const deduped: MatchFixture[] = [];
  const isArchivedKeepUserOrFinal = (f: MatchFixture) =>
    Boolean(
      f.isUserMatch ||
      (state.userClubId && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)) ||
      f.isFinal ||
      f.round === 'Final' ||
      f.round === '決勝' ||
      (f.competition && (f.competition.includes('playoff') || f.competition.includes('barrage')))
    );
  const existingArchived = (state.archivedFixtures || []).filter(
    f => f && isArchivedKeepUserOrFinal(f)
  );
  const archivedIdSet = new Set(existingArchived.map(f => f.id));
  const newlyArchived: MatchFixture[] = [];
  let stampedOrDedupedCount = 0;

  (state.fixtures || []).forEach(f => {
    if (!f || !f.id || seenIds.has(f.id)) {
      repairsCount++;
      stampedOrDedupedCount++;
      return;
    }
    seenIds.add(f.id);
    const inActiveSeason = isFixtureInSeason(f, currentSeasonId);
    const resolvedSeasonId = f.seasonId
      ? f.seasonId
      : inActiveSeason
        ? currentSeasonId
        : `${parseInt((f.date || `${currentSeasonYear}-08-01`).slice(0, 4), 10)}/${String((parseInt((f.date || `${currentSeasonYear}-08-01`).slice(0, 4), 10) + 1)).slice(2)}`;

    if (!f.seasonId) {
      stampedOrDedupedCount++;
    }

    if (f.status === 'finished' && !inActiveSeason) {
      if (isArchivedKeepUserOrFinal(f) && !archivedIdSet.has(f.id)) {
        archivedIdSet.add(f.id);
        const isUserSide = Boolean(state.userClubId && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId));
        newlyArchived.push(
          compactFinishedFixture(
            {
              ...f,
              seasonId: resolvedSeasonId,
              isUserMatch: isUserSide
            },
            isUserSide,
            true
          )
        );
      }
      repairsCount++;
      return;
    }

    const stamped = f.seasonId ? f : { ...f, seasonId: resolvedSeasonId };
    deduped.push(stamped);
  });

  if (stampedOrDedupedCount > 0 || newlyArchived.length > 0) {
    state.fixtures = deduped;
  }
  if (newlyArchived.length > 0 || existingArchived.length !== (state.archivedFixtures || []).length) {
    state.archivedFixtures = [...existingArchived, ...newlyArchived];
  }

  // 2. Ensure complete active-season fixtures exist (full round-robin, spring schedule, domestic cups, & UEFA competitions)
  const seasonFixtures = state.fixtures.filter(f => isFixtureInSeason(f, currentSeasonId));
  const hasLeagueFixtures = seasonFixtures.some(f => STANDINGS_LEAGUES.includes(f.competition as LeagueKey));
  const userClub = state.userClubId ? state.clubs?.[state.userClubId] : undefined;
  const userHasUpcomingOrFinishedSeasonLeague = !userClub || userClub.isTournamentOnly ||
    seasonFixtures.some(
      f =>
        f.competition === userClub.league &&
        (f.homeClubId === userClub.id || f.awayClubId === userClub.id)
    );
  const userLeagueClubCount = userClub && !userClub.isTournamentOnly
    ? Object.values(state.clubs || {}).filter(c => c.league === userClub.league && !c.isTournamentOnly).length
    : 0;
  const userLeagueExpectedMatches = userLeagueClubCount >= 4 ? (userLeagueClubCount - 1) * 2 : 0;
  const userLeagueActualMatches = userClub && !userClub.isTournamentOnly
    ? seasonFixtures.filter(
        f => f.competition === userClub.league && (f.homeClubId === userClub.id || f.awayClubId === userClub.id)
      ).length
    : 0;
  const isUserLeagueIncomplete =
    Boolean(userClub && !userClub.isTournamentOnly && userLeagueExpectedMatches >= 8 && userLeagueActualMatches < userLeagueExpectedMatches);

  const springStartIso = `${currentSeasonYear + 1}-02-01`;
  const isSpringScheduleMissing =
    Boolean(
      userClub &&
      !userClub.isTournamentOnly &&
      state.currentDate <= `${currentSeasonYear + 1}-04-15` &&
      !seasonFixtures.some(
        f =>
          !f.isNationalTeamMatch &&
          f.date >= springStartIso &&
          (f.homeClubId === userClub.id || f.awayClubId === userClub.id)
      )
    );

  const hasEuroSeasonFixtures = seasonFixtures.some(f => f.competition === 'ucl' || f.competition === 'uel' || f.competition === 'uecl');
  const hasEuroKoFixtures = seasonFixtures.some(
    f => (f.competition === 'ucl' || f.competition === 'uel' || f.competition === 'uecl') && f.date >= `${currentSeasonYear + 1}-02-01`
  );

  if (
    !hasLeagueFixtures ||
    !userHasUpcomingOrFinishedSeasonLeague ||
    isUserLeagueIncomplete ||
    isSpringScheduleMissing ||
    !hasEuroSeasonFixtures ||
    !hasEuroKoFixtures
  ) {
    const regenerated = generateSeasonFixtures(
      state.clubs,
      state.userClubId,
      currentSeasonYear,
      state.manager,
      state.selectedPreSeason,
      state.europeanQualifications
    );
    const existingIds = new Set(state.fixtures.map(f => f.id));
    const existingLeaguePairs = new Set<string>();
    const existingOtherRoundCounts = new Map<string, number>();

    seasonFixtures.forEach(sf => {
      if (STANDINGS_LEAGUES.includes(sf.competition as LeagueKey)) {
        existingLeaguePairs.add(`${sf.competition}__${sf.homeClubId}__${sf.awayClubId}`);
      } else {
        const rk = `${sf.competition}__${sf.round || ''}`;
        existingOtherRoundCounts.set(rk, (existingOtherRoundCounts.get(rk) || 0) + 1);
      }
    });

    const additions: MatchFixture[] = [];

    regenerated.forEach(rf => {
      if (existingIds.has(rf.id)) return;
      if (STANDINGS_LEAGUES.includes(rf.competition as LeagueKey)) {
        const pairKey = `${rf.competition}__${rf.homeClubId}__${rf.awayClubId}`;
        if (!existingLeaguePairs.has(pairKey)) {
          // Only restore missing fixtures that haven't been passed/played or are missing in this club's league
          if (rf.date >= state.currentDate || rf.competition === userClub?.league) {
            existingLeaguePairs.add(pairKey);
            additions.push(rf);
          }
        }
      } else {
        const rk = `${rf.competition}__${rf.round || ''}`;
        if ((existingOtherRoundCounts.get(rk) || 0) === 0 || (['ucl', 'uel', 'uecl'].includes(rf.competition) && rf.date >= `${currentSeasonYear + 1}-02-01` && !hasEuroKoFixtures)) {
          additions.push(rf);
        }
      }
    });

    if (additions.length > 0) {
      state.fixtures = [...state.fixtures, ...additions];
      repairsCount += additions.length;
      logs.push(`[日程補完] ${currentSeasonId}の不足試合(${additions.length}件)を安全に補完しました。`);
    }
  }

  // 3. Ensure tournaments structure matches active seasonYear (prevents Season 1 UCL/cup winners & status bleeding into Season 2+)
  if (
    !state.tournaments ||
    Object.keys(state.tournaments).length === 0 ||
    state.tournaments.ucl?.seasonId !== currentSeasonId
  ) {
    state.tournaments = initializeTournamentCompetitions(
      currentSeasonYear,
      state.clubs,
      state.currentDate,
      state.europeanQualifications
    );
    repairsCount++;
  }

  // 4. Settle any overdue past concrete fixtures from older saves (e.g. stranded Dec/Jan UCL LP before Feb 2027)
  const overduePast = state.fixtures.filter(
    f =>
      f.status === 'upcoming' &&
      f.date < state.currentDate &&
      isFixtureInSeason(f, currentSeasonId) &&
      f.homeClubId !== 'tbd' &&
      f.awayClubId !== 'tbd' &&
      Boolean(state.clubs?.[f.homeClubId] && state.clubs?.[f.awayClubId])
  );

  if (overduePast.length > 0) {
    const overdueRes = runBatchFixtures(state, overduePast, 1.0, {
      allowUserTactics: true,
      userAutoSub: true
    });
    state = overdueRes.state;
    repairsCount += overduePast.length;
    logs.push(`[未消化過去試合復旧] 期日経過済みの未消化試合(${overduePast.length}件)を確定処理しました。`);
  }

  // 5. Advance European LP -> PO -> R16 -> QF -> SF -> Final & Domestic Cup brackets
  if (populateEuropeanKnockoutFixtures(state)) repairsCount++;
  if (advanceEuropeanKnockoutBrackets(state)) repairsCount++;
  if (advanceDomesticCupBrackets(state)) repairsCount++;

  // Settle any newly populated concrete KO fixtures whose match date already passed in legacy saves
  for (let pass = 0; pass < 4; pass++) {
    const newlyOverdue = state.fixtures.filter(
      f =>
        f.status === 'upcoming' &&
        f.date < state.currentDate &&
        isFixtureInSeason(f, currentSeasonId) &&
        f.homeClubId !== 'tbd' &&
        f.awayClubId !== 'tbd' &&
        Boolean(state.clubs?.[f.homeClubId] && state.clubs?.[f.awayClubId])
    );
    if (newlyOverdue.length === 0) break;
    const newlyOverdueRes = runBatchFixtures(state, newlyOverdue, 1.0, {
      allowUserTactics: true,
      userAutoSub: true
    });
    state = newlyOverdueRes.state;
    repairsCount += newlyOverdue.length;
    populateEuropeanKnockoutFixtures(state);
    advanceEuropeanKnockoutBrackets(state);
    advanceDomesticCupBrackets(state);
  }

  // 5.5 Non-destructive repair: Ensure unplayed pre-season fixtures never occur on/before registration deadline (<= 07-15)
  const preSeasonShiftMap: Record<number, string> = { 1: '07-17', 2: '07-21', 3: '07-25' };
  let preSeasonShifted = 0;
  state.fixtures = state.fixtures.map(f => {
    if (
      f.competition === 'pre-season' &&
      f.status === 'upcoming' &&
      !f.isResultApplied &&
      f.date &&
      f.date.slice(5) <= '07-15'
    ) {
      const yr = f.date.slice(0, 4);
      const md = f.preSeasonMeta?.matchday;
      const targetMmDd = f.isFinal ? '07-29' : (md && preSeasonShiftMap[md]) || '07-17';
      const repairedDate = `${yr}-${targetMmDd}`;
      if (repairedDate > state.currentDate && f.date !== repairedDate) {
        preSeasonShifted++;
        return { ...f, date: repairedDate };
      }
    }
    return f;
  });
  if (preSeasonShifted > 0) {
    repairsCount += preSeasonShifted;
    logs.push(`[プレシーズン日程整合] 締切日以前(〜7/15)に設定されていた未消化親善試合(${preSeasonShifted}件)を7/17以降へ安全調整しました。`);
    if (state.preSeasonTournament && state.preSeasonTournament.startDate.slice(5) <= '07-15') {
      const psYear = String(state.preSeasonTournament.seasonYear || currentSeasonYear);
      state.preSeasonTournament = {
        ...state.preSeasonTournament,
        startDate: `${psYear}-07-17`,
        endDate: `${psYear}-07-29`
      };
    }
  }

  // 6. De-conflict upcoming same-day double-bookings (only when actual conflicts exist) & sync isUserMatch flags
  const clubDateSeen = new Map<string, Set<string>>();
  let hasDoubleBooking = false;
  for (let i = 0; i < state.fixtures.length; i++) {
    const fx = state.fixtures[i];
    if (fx.status === 'finished' || !fx.homeClubId || !fx.awayClubId || fx.homeClubId === 'tbd' || fx.awayClubId === 'tbd') continue;
    let hSet = clubDateSeen.get(fx.homeClubId);
    if (!hSet) { hSet = new Set(); clubDateSeen.set(fx.homeClubId, hSet); }
    let aSet = clubDateSeen.get(fx.awayClubId);
    if (!aSet) { aSet = new Set(); clubDateSeen.set(fx.awayClubId, aSet); }
    if (hSet.has(fx.date) || aSet.has(fx.date)) {
      hasDoubleBooking = true;
      break;
    }
    hSet.add(fx.date);
    aSet.add(fx.date);
  }
  const normalizedFixtures = hasDoubleBooking
    ? deconflictClubFixtureDates(state.fixtures, currentSeasonYear)
    : state.fixtures;

  state.fixtures = normalizedFixtures.map(f => {
    const expectedIsUser = Boolean(
      state.userClubId &&
      f.status === 'upcoming' &&
      (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)
    );
    return f.isUserMatch === expectedIsUser ? f : { ...f, isUserMatch: expectedIsUser };
  });

  // 7. Reconcile active-season league standings
  const hasAnyFinishedInSeason = state.fixtures.some(f => f.status === 'finished' && isFixtureInSeason(f, currentSeasonId));
  const hasAllStandings = Boolean(state.standings && STANDINGS_LEAGUES.every(lk => Array.isArray(state.standings[lk])));
  if (hasAnyFinishedInSeason || !hasAllStandings || repairsCount > 0) {
    state.standings = rebuildStandingsFromMatchResults(state.fixtures, state.clubs, state.standings, currentSeasonId);
  }

  return { state, repairsCount, logs };
}

/**
 * Simulate all pending AI matches on or before a given date and sync standings
 */
export function simulatePendingAIFixturesForDate(
  state: GameWorldState,
  date: string
): GameWorldState {
  let currentState = { ...state };
  const fixturesToSimulate = currentState.fixtures.filter(
    f =>
      f.date <= date &&
      f.status === 'upcoming' &&
      !f.isUserMatch &&
      f.homeClubId !== 'tbd' &&
      f.awayClubId !== 'tbd'
  );

  const fatigueRateSetting = currentState.settings?.career?.fatigueAccumulationRate;
  const fatigueRateMultiplier =
    fatigueRateSetting === 'low' ? 0.78 : fatigueRateSetting === 'high' ? 1.25 : 1.0;

  if (fixturesToSimulate.length > 0) {
    const batchRes = runBatchFixtures(currentState, fixturesToSimulate, fatigueRateMultiplier);
    currentState = batchRes.state;
  }

  populateEuropeanKnockoutFixtures(currentState);
  advanceEuropeanKnockoutBrackets(currentState);
  advanceDomesticCupBrackets(currentState);

  // Synchronize standings strictly for current season
  currentState.standings = rebuildStandingsFromMatchResults(currentState.fixtures, currentState.clubs, currentState.standings, currentState.season);
  return currentState;
}

/**
 * Requirement 3: Calculate UEFA European Competition (UCL, UEL, UECL) qualifications
 * for all 5 top European leagues with domestic cup winner integration and rollovers.
 * STRICTLY NO ACL.
 */
export function calculateEuropeanQualifications(state: GameWorldState): {
  uclClubs: string[];
  uelClubs: string[];
  ueclClubs: string[];
  news: NewsItem[];
} {
  const standings = state.standings;
  const clubs = state.clubs;
  const tournaments: Record<string, any> = (state.tournaments as any) || {};

  const uclSet = new Set<string>();
  const uelSet = new Set<string>();
  const ueclSet = new Set<string>();

  const isEligibleDomesticClub = (cId?: string) => {
    if (!cId) return false;
    const c = clubs[cId];
    return Boolean(c && c.id !== 'free_agent' && !c.isTournamentOnly && (c.league as string) !== 'uefa-tournament' && c.league !== 'j1-league' && c.league !== 'j2-league' && c.league !== 'j3-league');
  };
  const alreadyQualified = (cId: string) => uclSet.has(cId) || uelSet.has(cId) || ueclSet.has(cId);
  const tryAddUcl = (cId?: string) => {
    if (uclSet.size >= EUROPEAN_GROUP_A_SLOT_COUNTS.ucl) return false;
    if (cId && isEligibleDomesticClub(cId) && !alreadyQualified(cId)) {
      uclSet.add(cId);
      return true;
    }
    return false;
  };
  const tryAddUel = (cId?: string) => {
    if (uelSet.size >= EUROPEAN_GROUP_A_SLOT_COUNTS.uel) return false;
    if (cId && isEligibleDomesticClub(cId) && !alreadyQualified(cId)) {
      uelSet.add(cId);
      return true;
    }
    return false;
  };
  const tryAddUecl = (cId?: string) => {
    if (ueclSet.size >= EUROPEAN_GROUP_A_SLOT_COUNTS.uecl) return false;
    if (cId && isEligibleDomesticClub(cId) && !alreadyQualified(cId)) {
      ueclSet.add(cId);
      return true;
    }
    return false;
  };

  const getStandings = (k: LeagueKey) => standings[k] || [];

  // Top 5 Leagues + Cup winners -> primary Group A UCL / UEL / UECL allocation
  const pl = getStandings('premier-league');
  pl.slice(0, 4).forEach(r => tryAddUcl(r.clubId));
  const faCupChamp = tournaments['fa-cup']?.championClubId;
  const carabaoChamp = tournaments['carabao-cup']?.championClubId;

  const ll = getStandings('laliga');
  ll.slice(0, 4).forEach(r => tryAddUcl(r.clubId));
  const copaChamp = tournaments['copa-del-rey']?.championClubId;

  const sa = getStandings('serie-a');
  sa.slice(0, 4).forEach(r => tryAddUcl(r.clubId));
  const coppaChamp = tournaments['coppa-italia']?.championClubId;

  const bl = getStandings('bundesliga');
  bl.slice(0, 4).forEach(r => tryAddUcl(r.clubId));
  const dfbChamp = tournaments['dfb-pokal']?.championClubId;

  const l1 = getStandings('ligue-1');
  l1.slice(0, 3).forEach(r => tryAddUcl(r.clubId));
  const coupeChamp = tournaments['coupe-de-france']?.championClubId;

  // Portugal, Netherlands, Turkey, Belgium 1st-div champions & runners-up -> remaining Group A UCL slots (up to 28)
  const pt = getStandings('primeira-liga');
  const nl = getStandings('eredivisie');
  const tr = getStandings('super-lig');
  const be = getStandings('pro-league');

  [pt.slice(0, 2), nl.slice(0, 2), tr.slice(0, 2), be.slice(0, 2)].forEach(rows => {
    rows.forEach(r => tryAddUcl(r.clubId));
  });
  // Fill any remaining UCL Group A slot up to 28 from 5th-place Top 4 coefficient leagues
  [pl[4], sa[4], ll[4], bl[4], l1[3]].forEach(r => tryAddUcl(r?.clubId));

  // UEL Group A (up to 18): Cup winners + next league finishes across 9 domestic Euro 1st divisions
  [faCupChamp, copaChamp, coppaChamp, dfbChamp, coupeChamp,
   tournaments['taca-de-portugal']?.championClubId,
   tournaments['knvb-beker']?.championClubId,
   tournaments['turkey-cup']?.championClubId,
   tournaments['belgian-cup']?.championClubId
  ].forEach(cId => tryAddUel(cId));

  [pl, ll, sa, bl, l1, nl, pt, tr, be].forEach(rows => {
    for (const r of rows) {
      if (uelSet.size >= EUROPEAN_GROUP_A_SLOT_COUNTS.uel) break;
      if (tryAddUel(r.clubId)) break;
    }
  });
  // Second pass across Top 5 + NL/PT/TR/BE to reach 18 Group A UEL clubs
  [pl, ll, sa, bl, l1, nl, pt, be, tr].forEach(rows => {
    for (const r of rows) {
      if (uelSet.size >= EUROPEAN_GROUP_A_SLOT_COUNTS.uel) break;
      if (tryAddUel(r.clubId)) break;
    }
  });

  // UECL Group A (up to 11): Carabao Cup winner + next highest league finishes across the 9 Euro 1st divisions
  tryAddUecl(carabaoChamp);
  [be, pl, l1, bl, sa, nl, pt, ll, tr].forEach(rows => {
    for (const r of rows) {
      if (ueclSet.size >= EUROPEAN_GROUP_A_SLOT_COUNTS.uecl) break;
      if (tryAddUecl(r.clubId)) break;
    }
  });
  // Rollover safeguard across all 9 Euro 1st divisions if any league lacked entries
  const euroTopLeagues: LeagueKey[] = ['premier-league', 'laliga', 'serie-a', 'bundesliga', 'ligue-1', 'eredivisie', 'primeira-liga', 'pro-league', 'super-lig'];
  for (const lk of euroTopLeagues) {
    for (const r of getStandings(lk)) {
      if (uclSet.size < EUROPEAN_GROUP_A_SLOT_COUNTS.ucl) tryAddUcl(r.clubId);
      else if (uelSet.size < EUROPEAN_GROUP_A_SLOT_COUNTS.uel) tryAddUel(r.clubId);
      else if (ueclSet.size < EUROPEAN_GROUP_A_SLOT_COUNTS.uecl) tryAddUecl(r.clubId);
    }
  }

  const uclClubs = Array.from(uclSet);
  const uelClubs = Array.from(uelSet);
  const ueclClubs = Array.from(ueclSet);

  const news: NewsItem[] = [];

  // Generate User Club European news
  if (state.userClubId) {
    const userClub = clubs[state.userClubId];
    if (uclSet.has(state.userClubId)) {
      news.push({
        id: `news_euro_ucl_${Date.now()}`,
        date: state.currentDate,
        headline: `【CL出場決定！】${userClub?.name}、来季UEFAチャンピオンズリーグ本戦への出場権を獲得！`,
        body: `激闘のリーグ戦の末、${userClub?.name}が見事にトップ4（CL出場圏内）でフィニッシュ！世界最高峰の舞台「UEFAチャンピオンズリーグ」の出場権を掴み取りました。`,
        category: 'tournament',
        relatedClubId: state.userClubId,
        importance: 'high'
      });
    } else if (uelSet.has(state.userClubId)) {
      news.push({
        id: `news_euro_uel_${Date.now()}`,
        date: state.currentDate,
        headline: `【EL出場決定！】${userClub?.name}、来季UEFAヨーロッパリーグ出場権を獲得！`,
        body: `${userClub?.name}が激しい欧州カップ出場争いを制し、来季のUEFAヨーロッパリーグ（UEL）本戦出場を決めました！`,
        category: 'tournament',
        relatedClubId: state.userClubId,
        importance: 'high'
      });
    } else if (ueclSet.has(state.userClubId)) {
      news.push({
        id: `news_euro_uecl_${Date.now()}`,
        date: state.currentDate,
        headline: `【ECL出場決定！】${userClub?.name}、来季UEFAカンファレンスリーグ出場権を獲得！`,
        body: `${userClub?.name}が粘り強い戦いでリーグ上位に踏みとどまり、UEFAカンファレンスリーグ（UECL）への切符を手に入れました！`,
        category: 'tournament',
        relatedClubId: state.userClubId,
        importance: 'high'
      });
    }
  }
  // Also generate representative news for UEL and UECL qualification
  const repUelClubId = uelClubs[0];
  if (repUelClubId && repUelClubId !== state.userClubId) {
    const club = clubs[repUelClubId];
    news.push({
      id: `news_euro_uel_rep_${Date.now()}`,
      date: state.currentDate,
      headline: `【EL出場決定！】${club?.name}、来季UEFAヨーロッパリーグ出場権獲得`,
      body: `${club?.name}が激戦の欧州カップ出場枠争いを制し、来季UELへの出場を確定させました。`,
      category: 'tournament',
      relatedClubId: repUelClubId,
      importance: 'medium'
    });
  }

  const repUeclClubId = ueclClubs[0];
  if (repUeclClubId && repUeclClubId !== state.userClubId) {
    const club = clubs[repUeclClubId];
    news.push({
      id: `news_euro_uecl_rep_${Date.now()}`,
      date: state.currentDate,
      headline: `【ECL出場決定！】${club?.name}、来季カンファレンスリーグ出場権獲得`,
      body: `${club?.name}が来季UEFAカンファレンスリーグ本戦への切符を手中に収めました。`,
      category: 'tournament',
      relatedClubId: repUeclClubId,
      importance: 'medium'
    });
  }

  // General European Qualifications Overview
  news.push({
    id: `news_euro_overview_${Date.now()}`,
    date: state.currentDate,
    headline: '【UEFA公式発表】来季欧州カップ戦（UCL・EL・ECL）全出場クラブ確定！',
    body: `欧州5大リーグおよび各国国内カップ戦の結果を受け、来季のUEFA主催3大大会（CL・EL・ECL）への出場枠が正式に確定しました。CLには欧州王者を争う全36チーム、ELおよびECLにも各国の強豪クラブが集結します。`,
    category: 'tournament',
    importance: 'high'
  });

  return { uclClubs, uelClubs, ueclClubs, news };
}

// Requirement 1 & 9: Dynamic accurate age calculation from birth date
export const calculatePlayerAgeFromBirthDate = calculateAge;

// Requirement 10: Official league recent 5 form helper
export function getRecentLeagueForm(clubId: string, league: LeagueKey, fixtures: MatchFixture[] = []): ('W' | 'D' | 'L')[] {
  const finishedLeagueFixtures = (fixtures || [])
    .filter(f => f.competition === league && f.status === 'finished' && (f.homeClubId === clubId || f.awayClubId === clubId))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  return finishedLeagueFixtures.slice(0, 5).map(f => {
    const isHome = f.homeClubId === clubId;
    const myScore = isHome ? (f.homeScore ?? 0) : (f.awayScore ?? 0);
    const oppScore = isHome ? (f.awayScore ?? 0) : (f.homeScore ?? 0);
    if (myScore > oppScore) return 'W';
    if (myScore === oppScore) return 'D';
    return 'L';
  });
}

// Requirement 17: Transfer Deadline Day 1h / 2h Hourly Ticking
export function advanceDeadlineHours(
  currentState: GameWorldState,
  hours: 1 | 2 = 1
): { updatedState: GameWorldState; isFinished: boolean } {
  let state = { ...currentState };
  const currentHour = state.deadlineCurrentHour || 9;
  const nextHour = Math.min(24, currentHour + hours);
  const remainingHours = Math.max(0, 24 - nextHour);

  state.deadlineCurrentHour = nextHour;
  state.deadlineHoursRemaining = remainingHours;

  // Accelerate transfer bids during deadline countdown
  state = simulateAITransfers(state);
  state = processShortlistCompetingOffers(state, state.currentDate);
  if (remainingHours <= 6) {
    state = simulateAITransfers(state);
    state = processShortlistCompetingOffers(state, state.currentDate);
  }

  const news: NewsItem[] = [...state.news];
  if (remainingHours > 0) {
    news.unshift({
      id: `news_deadline_${Date.now()}_${nextHour}`,
      date: state.currentDate,
      headline: `【デッドラインデイ】移籍市場閉幕まで残り${remainingHours}時間！`,
      body: `時計は${nextHour}:00を回りました。各クラブの強化責任者が駆け込みオファーと最終交渉に奔走しています！`,
      category: 'transfer',
      importance: 'high'
    });
  } else {
    // Window closed
    state.isTransferWindowOpen = false;
    state.transferWindowClosingDays = 0;
    news.unshift({
      id: `news_deadline_close_${Date.now()}`,
      date: state.currentDate,
      headline: '【移籍市場閉幕】白熱のデッドラインデイが終了！全移籍ウィンドウがクローズ',
      body: '移籍市場の締め切り時刻を迎え、選手登録手続きが終了しました。各クラブの陣容が確定し、後半戦への戦いが本格化します。',
      category: 'transfer',
      importance: 'high'
    });
    const isWinterDeadline = state.currentDate.slice(5, 7) <= '03';
    state.news = news.slice(0, 100);
    state = upsertTransferRumorAndPost(state, {
      scenario: 'window_closed',
      transferEventKey: `window_closed:${state.season}:${isWinterDeadline ? 'winter' : 'summer'}`,
      skipNewsFeedItem: true,
      isMajorStory: true
    });
  }
  state.news = deduplicateNewsItems(state.news).slice(0, 100);

  return {
    updatedState: state,
    isFinished: remainingHours <= 0
  };
}

// Requirement 18: Multi-club AI Youth Academy Regens (Region-Aware & Conflict-Free Numbers)
export function generateAIClubsYouthPromotions(currentState: GameWorldState): GameWorldState {
  const state = { ...currentState };
  const players = { ...state.players };
  const clubs = { ...state.clubs };
  const news = [...state.news];
  const seasonYear = parseInt((state.currentDate || '2026-07-01').slice(0, 4), 10) || 2026;

  Object.values(clubs).forEach(club => {
    if (club.id === 'free_agent' || club.isTournamentOnly || (club.league as string) === 'uefa-tournament') return;
    const usedNums = new Set<number>(
      club.playerIds
        .map(id => players[id]?.shirtNumber)
        .filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 99)
    );

    // 1-2 youth players per club
    const count = 1 + (Math.random() < 0.4 ? 1 : 0);
    const youthFac = club.youthFacility || 3;
    const refDate = state.currentDate || '2026-07-01';
    for (let i = 0; i < count; i++) {
      const prospect = generateSingleRandomYouthProspect(i + 1, club.country || '日本', refDate);
      const pos = prospect.position;
      const isGK = pos === 'GK';
      const regenId = `regen_${club.id}_${seasonYear}_${i}_${Math.floor(Math.random() * 100000)}`;

      const facBonus = Math.floor((youthFac - 3) * 1.2);
      const baseOvr = Math.max(54, Math.min(73, prospect.ovr + facBonus));
      const potential = Math.max(baseOvr + 10, Math.min(93, prospect.potential + facBonus));
      const shirtNumber = assignAvailableShirtNumber(usedNums, isGK, 30 + i);
      usedNums.add(shirtNumber);
      const regenBirthDate = prospect.birthDate || computeBirthDateForAge(prospect.age, refDate);
      const regenAge = calculateAge(regenBirthDate, refDate);
      const economics = computeYouthPromotionEconomics(baseOvr, potential, club);

      const baseStamina = prospect.stamina ?? (isGK ? 66 : 74);
      const draftRegen: Player = {
        id: regenId,
        name: prospect.name,
        age: regenAge,
        birthDate: regenBirthDate,
        birthCountry: prospect.birthCountry,
        nationality: prospect.nationality,
        eligibleNationalities: prospect.eligibleNationalities && prospect.eligibleNationalities.length > 0
          ? prospect.eligibleNationalities
          : [prospect.nationality],
        position: pos,
        altPositions: [],
        preferredFoot: prospect.preferredFoot || (Math.random() < 0.75 ? '右' : '左'),
        ovr: baseOvr,
        initialOvr: baseOvr,
        exactOvr: baseOvr,
        ovrGrowthProgress: 0,
        potential,
        pace: prospect.pace ?? (isGK ? 45 : 70),
        shooting: prospect.shooting ?? (isGK ? 24 : 62),
        passing: prospect.passing ?? 66,
        dribbling: prospect.dribbling ?? (isGK ? 34 : 68),
        defending: prospect.defending ?? (['CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM'].includes(pos) ? 68 : isGK ? 32 : 48),
        physical: prospect.physical ?? 64,
        gk: prospect.gk ?? (isGK ? baseOvr : 14),
        stamina: baseStamina,
        maxStamina: baseStamina,
        matchStartStamina: 100,
        currentMatchStamina: 100,
        matchEndStamina: 100,
        inMatchStamina: 100,
        accumulatedFatigue: 0,
        recoveryState: '万全',
        marketValue: economics.marketValue,
        wage: economics.wage,
        contractYears: 3,
        clubId: club.id,
        currentClubId: club.id,
        squadRole: '若手・育成枠',
        playstyle: normalizeCompatiblePlaystyle(pos, prospect.playstyle),
        personality: prospect.personality || '努力家',
        managerTrust: 70,
        relationships: [],
        injury: { isInjured: false, recoveryDays: 0 },
        suspension: { isSuspended: false, matchesRemaining: 0 },
        isLoaned: false,
        fatigue: 0,
        condition: 'yellow',
        squadStatus: 'RESERVE',
        shirtNumber,
        stats: { appearances: 0, starts: 0, minutes: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, avgRating: 0, saves: 0, goalsConceded: 0 },
        isYouthRegen: true,
        isType2: false
      };
      draftRegen.positionProficiency = calculatePlayerPositionProficiency(draftRegen);
      const initializedRegen = syncPlayerGkAttributes(initializePlayerSkills(draftRegen));
      players[regenId] = recalculateDynamicMarketValue(initializedRegen, state.currentDate, 'アカデミー昇格');
      if (!club.playerIds.includes(regenId)) {
        club.playerIds = [...club.playerIds, regenId];
      }
    }
  });

  state.players = players;
  state.clubs = clubs;
  news.unshift({
    id: `news_youth_grad_${Date.now()}`,
    date: state.currentDate,
    headline: '【アカデミー昇格】各クラブのアカデミーから将来有望なユース選手がトップ昇格！',
    body: '各クラブの育成組織から選抜された新星若手選手たちがトップチーム昇格を果たしました。次世代のスター候補たちの成長に注目です。',
    category: 'youth',
    importance: 'medium'
  });
  state.news = deduplicateNewsItems(news).slice(0, 100);

  return state;
}

export interface ExpiringContractAlert {
  playerId: string;
  playerName: string;
  position: string;
  age: number;
  ovr: number;
  expiryDate: string;
  daysRemaining: number;
  monthsRemaining: number;
  tier: '12m' | '6m' | '3m';
}

export function getExpiringContractAlerts(
  state: GameWorldState,
  refDateOverride?: string
): ExpiringContractAlert[] {
  const userClubId = state.userClubId;
  if (!userClubId || !state.clubs[userClubId]) return [];
  const refDate = refDateOverride || state.currentDate;
  const seasonStartYear = parseInt((state.season || '2026/27').split('/')[0], 10) || 2026;
  const alerts: ExpiringContractAlert[] = [];

  for (const p of Object.values(state.players)) {
    if (!p || p.clubId !== userClubId || p.isRetired || p.isLoaned) continue;
    const cy = typeof p.contractYears === 'number' ? p.contractYears : 2;
    if (cy > 1) continue;
    const expiryYear = seasonStartYear + Math.max(1, cy);
    const expiryDate = `${expiryYear}-06-30`;
    const daysRemaining = daysBetweenDates(refDate, expiryDate);
    if (daysRemaining < 0 || daysRemaining > 365) continue;
    const monthsRemaining = daysRemaining <= 0 ? 0 : Math.floor(daysRemaining / 30);
    const tier: '12m' | '6m' | '3m' =
      daysRemaining <= 95 ? '3m' : daysRemaining <= 185 ? '6m' : '12m';
    alerts.push({
      playerId: p.id,
      playerName: p.name,
      position: p.position,
      age: p.age,
      ovr: p.ovr,
      expiryDate,
      daysRemaining,
      monthsRemaining,
      tier
    });
  }

  return alerts.sort((a, b) => a.daysRemaining - b.daysRemaining || b.ovr - a.ovr);
}

export type ClubFacilityKey = 'training' | 'youth' | 'medical' | 'stadium';

export function getFacilityUpgradeCost(level: number): number {
  const safeLv = Math.max(1, Math.min(5, level));
  return [2500000, 5000000, 9000000, 15000000, 0][safeLv - 1] || 0;
}

export function investInClubFacility(
  state: GameWorldState,
  facility: ClubFacilityKey
): { state: GameWorldState; success: boolean; message: string } {
  if (!state.userClubId || !state.clubs[state.userClubId]) {
    return { state, success: false, message: '所属クラブが見つかりません。' };
  }
  const club = state.clubs[state.userClubId];
  const facilities = {
    training: state.clubFacilities?.training ?? 1,
    youth: state.clubFacilities?.youth ?? 1,
    medical: state.clubFacilities?.medical ?? 1,
    stadium: state.clubFacilities?.stadium ?? 1
  };
  const currentLv = facilities[facility];
  if (currentLv >= 5) {
    return { state, success: false, message: 'この施設は既に最大レベル（Lv.5）です。' };
  }
  const cost = getFacilityUpgradeCost(currentLv);
  if ((club.transferBudget || 0) < cost) {
    return {
      state,
      success: false,
      message: `予算が不足しています（必要: €${(cost / 1_000_000).toFixed(1)}M）`
    };
  }
  const labelMap: Record<ClubFacilityKey, string> = {
    training: '練習施設',
    youth: 'ユースアカデミー施設',
    medical: 'メディカルセンター',
    stadium: 'スタジアム設備'
  };
  const nextLv = currentLv + 1;
  const nextClub = {
    ...club,
    transferBudget: (club.transferBudget || 0) - cost,
    ...(facility === 'stadium' ? { wageBudget: Math.round((club.wageBudget || 0) * 1.06) } : {})
  };
  const nextNews: NewsItem = {
    id: `news_fac_${facility}_${nextLv}_${state.currentDate}`,
    date: state.currentDate,
    headline: `【施設投資完了】${labelMap[facility]}をLv.${nextLv}へ強化`,
    body: `€${(cost / 1_000_000).toFixed(1)}Mを投資し、${club.name}の${labelMap[facility]}をLv.${nextLv}へアップグレードしました。`,
    category: 'board',
    relatedClubId: club.id,
    importance: 'medium'
  };
  let nextStateWithFacility: GameWorldState = {
    ...state,
    clubs: { ...state.clubs, [club.id]: nextClub },
    clubFacilities: { ...facilities, [facility]: nextLv },
    boardConfidence: Math.min(100, (state.boardConfidence ?? 70) + 2),
    news: deduplicateNewsItems([nextNews, ...(state.news || [])]).slice(0, 150)
  };
  nextStateWithFacility = recordUserFinancialLedgerEntry(nextStateWithFacility, {
    id: `led_fac_${facility}_${nextLv}_${state.currentDate}`,
    date: state.currentDate,
    clubId: club.id,
    category: 'event_adjustment',
    amount: -cost,
    description: `${labelMap[facility]} Lv.${nextLv} 投資`
  });
  return {
    state: nextStateWithFacility,
    success: true,
    message: `${labelMap[facility]}をLv.${nextLv}へ投資強化しました（-€${(cost / 1_000_000).toFixed(1)}M / 信頼度+2）`
  };
}

export interface ContractRenewalEvaluation {
  acceptancePercent: number;
  expectedWage: number;
  preferredYears: number;
  reason: string;
}

export interface ContractRenewalResult {
  updatedState: GameWorldState;
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  counterWage?: number;
  counterYears?: number;
}

export function evaluateContractRenewalOffer(
  state: GameWorldState,
  playerId: string,
  offeredWage: number,
  offeredYears: number
): ContractRenewalEvaluation {
  const player = state.players[playerId];
  if (!player) {
    return { acceptancePercent: 0, expectedWage: 0, preferredYears: 2, reason: '選手データが見つかりません。' };
  }
  const club = player.clubId ? state.clubs[player.clubId] : undefined;
  const leagueProfile = getLeagueWageProfile(club?.league);
  const marketWage = club ? calculateRealisticPlayerWage(player, club) : roundRealisticWage(player.wage || leagueProfile.minWage);
  const currentWage = Math.max(leagueProfile.minWage, player.wage || marketWage);
  const age = player.age || 25;
  const ovr = player.ovr || 68;
  const trust = player.managerTrust ?? 70;
  const isExpiring = (player.contractYears ?? 2) <= 1;

  const ageFactor = age <= 24 ? 1.08 : age <= 29 ? 1.05 : age <= 33 ? 1.0 : 0.90;
  const ovrFactor = ovr >= 86 ? 1.08 : ovr >= 80 ? 1.05 : ovr >= 74 ? 1.02 : 1.0;
  // Blend current wage with realistic league anchor so lower-league players never demand top-league pay
  const anchorBase = Math.min(leagueProfile.maxWage, Math.max(leagueProfile.minWage, (currentWage * 0.6 + marketWage * 0.4)));
  const expectedWage = Math.max(
    leagueProfile.minWage,
    Math.min(leagueProfile.maxWage, roundRealisticWage(anchorBase * ageFactor * ovrFactor * (isExpiring ? 1.03 : 1.0)))
  );
  const preferredYears = age >= 33 ? 1 : age >= 30 ? 2 : age >= 26 ? 3 : 4;

  const wageRatio = offeredWage / expectedWage;
  const yearDiff = Math.abs(offeredYears - preferredYears);

  let score = 55;
  if (wageRatio >= 1.15) score += 35;
  else if (wageRatio >= 1.05) score += 26;
  else if (wageRatio >= 0.98) score += 16;
  else if (wageRatio >= 0.9) score -= 5;
  else if (wageRatio >= 0.8) score -= 24;
  else score -= 45;

  score -= yearDiff * 7;
  score += Math.round((trust - 65) * 0.35);
  if (isExpiring && wageRatio >= 1.0) score += 8;

  const acceptancePercent = Math.max(5, Math.min(98, Math.round(score)));
  const reason =
    acceptancePercent >= 78
      ? '提示条件は選手の希望を上回っており、前向きな反応です。'
      : acceptancePercent >= 50
        ? '交渉成立の可能性がありますが、カウンター提示の余地があります。'
        : '年俸または契約年数が希望と大きく乖離しています。';

  return { acceptancePercent, expectedWage, preferredYears, reason };
}

export function applyContractRenewal(
  state: GameWorldState,
  playerId: string,
  offeredWage: number,
  offeredYears: number
): ContractRenewalResult {
  const player = state.players[playerId];
  const userClubId = state.userClubId;
  const userClub = userClubId ? state.clubs[userClubId] : null;
  if (!player || !userClub || player.clubId !== userClubId) {
    return {
      updatedState: state,
      status: 'rejected',
      message: '自クラブの選手のみ契約更新交渉が可能です。'
    };
  }
  const safeYears = Math.max(1, Math.min(5, Math.round(offeredYears)));
  const safeWage = roundRealisticWage(Math.max(500, offeredWage));
  const evalRes = evaluateContractRenewalOffer(state, playerId, safeWage, safeYears);
  const roll = Math.random() * 100;

  if (roll < evalRes.acceptancePercent) {
    const oldWage = player.wage || 0;
    const wageDelta = safeWage - oldWage;
    const currentRemaining = Math.max(0, player.contractYearsRemaining ?? player.contractYears ?? 0);
    // Extend from the existing expiry date (e.g., 1yr remaining + 3yr extension = 4yrs remaining)
    const nextYears = Math.min(7, currentRemaining + safeYears);
    const updatedPlayer: Player = {
      ...player,
      wage: safeWage,
      contractYears: nextYears,
      contractYearsRemaining: nextYears,
      managerTrust: Math.min(100, (player.managerTrust ?? 70) + 6)
    };
    const nextClub: Club = {
      ...userClub,
      currentWageSpend: Math.max(0, (userClub.currentWageSpend || 0) + wageDelta)
    };
    const nextNotified = { ...(state.contractExpiryNotified || {}) };
    delete nextNotified[playerId];
    const cleanedPrevNews = (state.news || []).filter(
      n => !(
        n.id?.startsWith(`news_exp_warn_${playerId}_`) ||
        (n.relatedPlayerId === playerId && /契約満了.*通知/.test(n.headline || ''))
      )
    );
    const cleanedSmartphone = state.smartphone
      ? {
          ...state.smartphone,
          clubNotices: (state.smartphone.clubNotices || []).filter(
            cn => !cn.id?.startsWith(`sp_exp_warn_${playerId}_`)
          )
        }
      : state.smartphone;
    const renewalNews: NewsItem = {
      id: `news_renew_${state.currentDate}_${playerId}_${safeYears}`,
      date: state.currentDate,
      headline: `【契約延長】${player.name}と+${safeYears}年延長（満了まで残り${nextYears}年・週給 €${(safeWage / 1000).toFixed(1)}k）`,
      body: `${userClub.name}は${player.name}（${player.position}・${player.age}歳）との契約延長に合意しました。現行の満了日から+${safeYears}年間延長され、新契約は残り${nextYears}年、週給 €${safeWage.toLocaleString()} となります。`,
      category: 'transfer',
      relatedClubId: userClub.id,
      relatedPlayerId: player.id,
      importance: 'medium'
    };
    return {
      updatedState: {
        ...state,
        players: { ...state.players, [playerId]: updatedPlayer },
        clubs: { ...state.clubs, [userClub.id]: nextClub },
        contractExpiryNotified: nextNotified,
        news: deduplicateNewsItems([renewalNews, ...cleanedPrevNews]).slice(0, 120),
        smartphone: cleanedSmartphone
      },
      status: 'accepted',
      message: `${player.name}が契約更新を受諾しました（${nextYears}年 / 週給 €${(safeWage / 1000).toFixed(1)}k・受諾率 ${evalRes.acceptancePercent}%）。`
    };
  }

  if (evalRes.acceptancePercent >= 40 || roll < Math.min(92, evalRes.acceptancePercent + 30)) {
    const counterWage = roundRealisticWage(
      Math.max(safeWage + 500, (safeWage + evalRes.expectedWage) / 2)
    );
    const counterYears = evalRes.preferredYears;
    return {
      updatedState: state,
      status: 'counter',
      counterWage,
      counterYears,
      message: `${player.name}側からカウンター提示（受諾率 ${evalRes.acceptancePercent}% で不成立）：${counterYears}年・週給 €${(counterWage / 1000).toFixed(1)}k であれば再交渉可能です。`
    };
  }

  return {
    updatedState: state,
    status: 'rejected',
    message: `${player.name}は提示条件を拒否しました（受諾率 ${evalRes.acceptancePercent}%・希望目安：${evalRes.preferredYears}年 / 週給 €${(evalRes.expectedWage / 1000).toFixed(1)}k 前後）。`
  };
}

export function applyBatchContractRenewals(
  state: GameWorldState,
  playerIds: string[],
  wageBoostPct: number,
  contractYears: number
): {
  updatedState: GameWorldState;
  renewed: string[];
  failed: { name: string; reason: string }[];
  totalWeeklyWageDelta: number;
} {
  let nextState = state;
  const renewed: string[] = [];
  const failed: { name: string; reason: string }[] = [];
  let totalWeeklyWageDelta = 0;

  for (const pid of playerIds) {
    const p = nextState.players[pid];
    if (!p || p.clubId !== nextState.userClubId || p.isRetired || p.isLoaned) continue;
    const baseWage = Math.max(500, p.wage || 1000);
    const offeredWage = roundRealisticWage(baseWage * (1 + wageBoostPct / 100));
    const wageDelta = offeredWage - baseWage;
    const activeClub = nextState.userClubId ? nextState.clubs[nextState.userClubId] : null;
    const exactCurrentSpend = activeClub ? computeClubExactWageSpend(activeClub.id, nextState.players) : 0;
    if (activeClub && activeClub.wageBudget > 0 && exactCurrentSpend + wageDelta > activeClub.wageBudget) {
      const remK = Math.max(0, (activeClub.wageBudget - exactCurrentSpend) / 1000);
      failed.push({
        name: p.name,
        reason: `給与枠超過（残枠 €${remK.toFixed(1)}k/週）`
      });
      continue;
    }
    const res = applyContractRenewal(nextState, pid, offeredWage, contractYears);
    if (res.status === 'accepted') {
      nextState = res.updatedState;
      renewed.push(p.name);
      totalWeeklyWageDelta += wageDelta;
    } else if (res.status === 'counter' && res.counterWage && res.counterYears) {
      failed.push({
        name: p.name,
        reason: `希望: ${res.counterYears}年 / €${(res.counterWage / 1000).toFixed(1)}k/週`
      });
    } else {
      failed.push({ name: p.name, reason: '条件面で合意に至らず' });
    }
  }

  return { updatedState: nextState, renewed, failed, totalWeeklyWageDelta };
}
