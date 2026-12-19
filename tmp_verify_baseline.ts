import { createNewGameWorld, appointUserToClub } from './src/engine/worldFactory';
import {
  advanceOneDay,
  fastForwardUntil,
  buildSeasonSummaryData,
  addDays,
  calculateDailyFatigueRecovery,
  processSeasonEndPromotionsAndRelegations
} from './src/engine/dateEngine';
import { calculateMatchFatigueDelta, simulateFullMatch } from './src/engine/matchEngine';
import { executeTransferCompletion, terminatePlayerContract } from './src/engine/transferEngine';
import { autoArrangeTacticsLineup, evaluateLineupConditionStatus, getPositionFitOvr } from './src/engine/tacticsEngine';
import { runLightweightDiagnostics } from './src/engine/testSuite';
import { getPlayerStaminaPercent } from './src/components/common/FatigueGauge';

function makeWorld() {
  const world = createNewGameWorld({
    name: 'Test Manager',
    nationality: '日本',
    age: 42,
    avatar: '👔',
    style: '現実主義（結果重視）',
    tacticalType: 'ポゼッション主導',
    specialty: '攻撃戦術',
    reputation: 60,
    careerTrophies: 0,
    matchesManaged: 0,
    wins: 0,
    draws: 0,
    losses: 0
  });
  return appointUserToClub(world, 'avispa-fukuoka');
}

const state0 = makeWorld();
const userClubId = state0.userClubId!;
console.log('User club:', userClubId, state0.clubs[userClubId]?.name, 'Budget:', state0.clubs[userClubId]?.transferBudget);

// 1. Lightweight diagnostics check
const diag = runLightweightDiagnostics(state0);
console.log('LightweightDiagnostics:', diag.length, 'passed:', diag.filter(d => d.passed).length, 'failed:', diag.filter(d => !d.passed));

// 2. Check 90-min drain range across Avispa Fukuoka outfield starters & GK
const starters0 = state0.tactics.lineup.starters;
const outfieldDrains: number[] = [];
const gkDrains: number[] = [];
for (const s of starters0) {
  const p = state0.players[s.playerId];
  if (!p) continue;
  const d = calculateMatchFatigueDelta(p, 90, state0.tactics.instructions, false, { matchPosition: s.position });
  if (s.position === 'GK') gkDrains.push(d);
  else outfieldDrains.push(d);
}
console.log('AFTER 90m outfield drain:', Math.min(...outfieldDrains), '..', Math.max(...outfieldDrains), 'all:', outfieldDrains);
console.log('AFTER 90m GK drain:', gkDrains);

// Check TEST 192 inequality checks
const sampleOut = state0.players[starters0.find(s => s.position !== 'GK')!.playerId];
const hiSta = { ...sampleOut, stamina: 95, age: 23, fatigue: 0 };
const loSta = { ...sampleOut, stamina: 56, age: 33, fatigue: 0 };
const gkP = { ...state0.players[starters0.find(s => s.position === 'GK')!.playerId], stamina: 72, fatigue: 0 };
const highPressInstr = { ...state0.tactics.instructions, defensiveStyle: 'ゲーゲンプレス' as const, pressIntensity: '非常に激しい' as const, tempo: '高速テンポ' as const };
const lowBlockInstr = { ...state0.tactics.instructions, defensiveStyle: 'ローブロック・堅守' as const, pressIntensity: '自陣引き気味' as const, tempo: 'じっくりビルドアップ' as const };
const dLo = calculateMatchFatigueDelta(loSta, 90, highPressInstr, false, { matchPosition: 'CM' });
const dHi = calculateMatchFatigueDelta(hiSta, 90, highPressInstr, false, { matchPosition: 'CM' });
const dLb = calculateMatchFatigueDelta(hiSta, 90, lowBlockInstr, false, { matchPosition: 'CM' });
const dGk = calculateMatchFatigueDelta(gkP, 90, highPressInstr, false, { matchPosition: 'GK' });
const dSub = calculateMatchFatigueDelta(hiSta, 30, highPressInstr, true, { matchPosition: 'CM' });
const dZero = calculateMatchFatigueDelta(hiSta, 0, highPressInstr, true, { matchPosition: 'CM' });
console.log('TEST 192 inequalities:', {
  dLo, dHi, dLb, dGk, dSub, dZero,
  ok: dLo > dHi && dHi > dGk && dHi > dLb && dHi > dSub && dZero === 0
});

// 3. Check 1..7 day rest recovery after a 90-min match (fatigue 28 -> 72% stamina)
const sampleP = {
  ...sampleOut,
  fatigue: 28,
  lastMatchDate: '2026-07-01',
  recentMatchDates: ['2026-07-01']
};
let fat = 28;
const dailyTrace: number[] = [];
const dailyDeltas: number[] = [];
for (let d = 1; d <= 7; d++) {
  const curDate = addDays('2026-07-01', d);
  const rec = calculateDailyFatigueRecovery(sampleP, { hasMatchToday: false, trainingFocus: 'バランス総合', currentDate: curDate });
  dailyDeltas.push(rec);
  fat = Math.max(0, Math.round((fat - rec) * 10) / 10);
  dailyTrace.push(Math.round((100 - fat) * 10) / 10);
}
console.log('AFTER recovery deltas days 1..7:', dailyDeltas);
console.log('AFTER recovery stamina days 1..7 (from 72%):', dailyTrace, '4d:', dailyTrace[3], '7d:', dailyTrace[6]);

// 4. Advance day-by-day through 12 user matches via fast-forward (simulateBatch / fastForwardUntil days_1) & inspect KICK-OFF lineup quality + stamina!
let st = state0;
let kickoffMinStamina = 100;
let kickoffBelow70Total = 0;
let kickoffMismatchTotal = 0;
let kickoffAvgOvrSum = 0;
let matchesChecked = 0;
let gkSubbedCount = 0;
const subMinutes: number[] = [];

for (let day = 0; day < 120; day++) {
  const nextDate = addDays(st.currentDate, 1);
  const nextDayUserFx = st.fixtures.find(
    f => f.date === nextDate && f.status !== 'finished' && (f.homeClubId === userClubId || f.awayClubId === userClubId)
  );
  // Advance 1 day using fastForwardUntil('days_1') or advanceOneDay
  const adv = advanceOneDay(st);
  st = adv.updatedState;
  if (nextDayUserFx) {
    // Wait: advanceOneDay doesn't run matches automatically; fastForwardUntil('next_match') runs until user match!
    break;
  }
}

// Actually measure using fastForwardUntil(st, 'days_7') vs checking each user fixture's starting lineup
st = state0;
let prevFinishedCount = 0;
for (let step = 0; step < 30; step++) {
  const ff = fastForwardUntil(st, 'days_7');
  st = ff.updatedState;
  const finishedUser = st.fixtures.filter(f => f.status === 'finished' && (f.homeClubId === userClubId || f.awayClubId === userClubId));
  if (finishedUser.length > prevFinishedCount) {
    // Look at events and post-match stats for new matches; and simulate what autoArrange picks for next match
    for (const fx of finishedUser.slice(prevFinishedCount)) {
      matchesChecked++;
      for (const ev of fx.events || []) {
        if (ev.type === 'sub' && ev.clubId === userClubId) {
          subMinutes.push(ev.minute);
          const outP = ev.subOutPlayerId ? st.players[ev.subOutPlayerId] : null;
          if (outP?.position === 'GK') gkSubbedCount++;
        }
      }
      // Compute pre-match effective avg OVR from current starter arrangement
      const arrangedNow = autoArrangeTacticsLineup(st.tactics, st.clubs[userClubId].playerIds, st.players, 'balanced', {
        currentDate: st.currentDate,
        competition: fx.competition
      });
      const avgOvr =
        arrangedNow.lineup.starters.reduce((sum, s) => {
          const p = st.players[s.playerId];
          return sum + (p ? getPositionFitOvr(p, s.position).effectiveOvr : 0);
        }, 0) / 11;
      kickoffAvgOvrSum += avgOvr;

      // Also reconstruct pre-match stamina of the starters recorded in fx.matchStats or st.tactics (using player stats matchStartStamina if present)
      for (const s of st.tactics.lineup.starters) {
        const p = st.players[s.playerId];
        if (!p) continue;
        // Look at starters before match: if lastFatigueAppliedFixtureId === fx.id, matchStartStamina holds their kick-off stamina!
        const koSta =
          p.lastFatigueAppliedFixtureId === fx.id && typeof p.matchStartStamina === 'number'
            ? p.matchStartStamina
            : getPlayerStaminaPercent(p);
        if (koSta < kickoffMinStamina) kickoffMinStamina = koSta;
        if (koSta < 70) kickoffBelow70Total++;
        const fit = getPositionFitOvr(p, s.position);
        if (fit.fitGrade === 'C' || fit.fitGrade === 'D') kickoffMismatchTotal++;
      }
    }
    prevFinishedCount = finishedUser.length;
  }
  if (finishedUser.length >= 12) break;
}

console.log('AFTER FF kickoff & rotation metrics:', {
  matchesChecked,
  kickoffMinStamina,
  kickoffBelow70Total,
  kickoffMismatchTotal,
  avgArrangedEffOvr: (kickoffAvgOvrSum / Math.max(1, matchesChecked)).toFixed(2),
  gkSubbedCount,
  totalSubs: subMinutes.length,
  subsIn60to75: subMinutes.filter(m => m >= 60 && m <= 75).length,
  subsAt45: subMinutes.filter(m => m === 45).length
});

// 5. Financial reconciliation check: termination + transfer + monthly cashflow + season rollover
let finSt = makeWorld();
const startBudget = finSt.clubs[userClubId].transferBudget;
const termCandidateId = finSt.clubs[userClubId].playerIds.find(id => finSt.players[id]?.position !== 'GK' && !finSt.players[id]?.isLoaned)!;
const termRes = terminatePlayerContract(finSt, termCandidateId);
finSt = termRes.updatedState;
const buyTarget = Object.values(finSt.players).find(p => p.clubId !== userClubId && p.clubId !== 'free_agent' && p.marketValue <= 1500000 && p.marketValue >= 300000)!;
finSt = executeTransferCompletion(finSt, {
  id: 'neg_test_1',
  playerId: buyTarget.id,
  sellerClubId: buyTarget.clubId,
  buyerClubId: userClubId,
  status: 'completed',
  isLoan: false,
  negotiationType: 'permanent',
  initialAskingPrice: 1400000,
  currentBidFee: 1400000,
  clubPatience: 3,
  clubMessages: [],
  wageOffered: 15000,
  wageDemanded: 15000,
  contractYearsOffered: 3,
  squadRoleOffered: '重要選手',
  signingBonusOffered: 0,
  playerPatience: 3,
  playerMessages: [],
  joinTiming: 'immediate'
});
finSt = fastForwardUntil(finSt, 'end_of_month').updatedState;
finSt = fastForwardUntil(finSt, 'days_7').updatedState;
const summaryAfter = buildSeasonSummaryData(finSt, finSt.season, finSt.standings);
const fs1 = summaryAfter.financialSummary;
const reconciled1 =
  fs1.startingBudget +
  fs1.transferOutIncome +
  fs1.prizeAndSponsorIncome -
  fs1.transferInSpend -
  (fs1.severancePaid || 0) +
  (fs1.monthlyBudgetImpact || 0) +
  (fs1.otherBudgetDelta || 0);
const rolledRes = processSeasonEndPromotionsAndRelegations(finSt);
const rolled = rolledRes.state;
const y2Start = rolled.seasonStartingBudgets?.[rolled.season];
const y1SummaryEnd = rolled.seasonSummaries?.[finSt.season]?.financialSummary.endingBudget;

console.log('AFTER Fin S1 & Rollover:', {
  startBudget,
  severanceFee: termRes.severanceFee,
  endBudget: finSt.clubs[userClubId].transferBudget,
  reconciled1,
  diff1: reconciled1 - fs1.endingBudget,
  y1SummaryEnd,
  y2Start,
  diffY1Y2: (y2Start ?? -1) - (y1SummaryEnd ?? -2),
  usedLedger: fs1.usedLedger
});
