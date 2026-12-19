import {
  Club,
  CompletedTransferRecord,
  FinancialLedgerEntry,
  GameWorldState,
  SeasonSummaryData
} from '../types/game';

export function appendFinancialLedgerEntry(
  ledger: FinancialLedgerEntry[] | undefined,
  entry: FinancialLedgerEntry
): FinancialLedgerEntry[] {
  const list = Array.isArray(ledger) ? ledger : [];
  if (list.some(e => e.id === entry.id)) {
    return list;
  }
  return [...list, entry];
}

export function recordUserFinancialLedgerEntry(
  state: GameWorldState,
  entry: Omit<FinancialLedgerEntry, 'season' | 'balanceAfter'> & { season?: string; balanceAfter?: number }
): GameWorldState {
  if (!state.userClubId || entry.clubId !== state.userClubId) {
    return state;
  }
  const fullEntry: FinancialLedgerEntry = {
    ...entry,
    season: entry.season || state.season || '2026/27',
    balanceAfter: entry.balanceAfter ?? (state.clubs[entry.clubId]?.transferBudget ?? 0)
  };
  return {
    ...state,
    financialLedger: appendFinancialLedgerEntry(state.financialLedger, fullEntry)
  };
}

/**
 * Preserves every user-club transfer record indefinitely so AI-to-AI transfers
 * never evict user financial records, while bounding AI-only noise at maxAiEntries.
 */
export function pruneAndPreserveUserTransfers(
  history: CompletedTransferRecord[],
  userClubId?: string | null,
  maxAiEntries: number = 200
): CompletedTransferRecord[] {
  if (!Array.isArray(history) || history.length <= maxAiEntries) {
    return history || [];
  }
  if (!userClubId) {
    return history.slice(0, maxAiEntries);
  }
  const result: CompletedTransferRecord[] = [];
  let aiCount = 0;
  for (const rec of history) {
    if (!rec) continue;
    const isUserRec =
      rec.buyerClubId === userClubId ||
      rec.sellerClubId === userClubId ||
      rec.managerClubId === userClubId;
    if (isUserRec) {
      result.push(rec);
    } else if (aiCount < maxAiEntries) {
      result.push(rec);
      aiCount++;
    }
  }
  return result;
}

export function computeSeasonFinancialSummary(
  state: GameWorldState,
  endingSeason: string,
  userClub: Club | undefined,
  options?: { overrideEndingBudget?: number }
): SeasonSummaryData['financialSummary'] {
  const endingBudget = options?.overrideEndingBudget ?? (userClub?.transferBudget || 0);
  const weeklyWageBill = userClub?.currentWageSpend || 0;
  const userClubId = state.userClubId || '';

  const seasonEntries = (state.financialLedger || []).filter(
    e => e && e.clubId === userClubId && e.season === endingSeason
  );

  if (
    seasonEntries.length > 0 ||
    (state.seasonStartingBudgets && typeof state.seasonStartingBudgets[endingSeason] === 'number')
  ) {
    let transferInSpend = 0;
    let transferOutIncome = 0;
    let severancePaid = 0;
    let prizeAndSponsorIncome = 0;
    let operatingGateReceipts = 0;
    let operatingTvAndSponsor = 0;
    let operatingWagesPaid = 0;
    let operatingNetCashflow = 0;
    let monthlyBudgetImpact = 0;
    let otherBudgetDelta = 0;
    let totalNetDelta = 0;

    for (const entry of seasonEntries) {
      totalNetDelta += entry.amount;
      if (entry.category === 'transfer_in') {
        transferInSpend += Math.max(0, -entry.amount);
      } else if (entry.category === 'transfer_out') {
        transferOutIncome += Math.max(0, entry.amount);
      } else if (entry.category === 'severance') {
        severancePaid += Math.max(0, -entry.amount);
      } else if (
        entry.category === 'preseason_reward' ||
        entry.category === 'sponsor_contract' ||
        entry.category === 'prize_bonus'
      ) {
        prizeAndSponsorIncome += entry.amount;
      } else if (entry.category === 'monthly_operating') {
        monthlyBudgetImpact += entry.amount;
        if (entry.meta) {
          operatingGateReceipts += entry.meta.gateReceipts || 0;
          operatingTvAndSponsor += entry.meta.tvAndSponsor || 0;
          operatingWagesPaid += entry.meta.wagesPaid || 0;
          operatingNetCashflow += entry.meta.netCashflow || 0;
        }
      } else {
        otherBudgetDelta += entry.amount;
      }
    }

    const explicitStart = state.seasonStartingBudgets?.[endingSeason];
    const startingBudget =
      typeof explicitStart === 'number'
        ? explicitStart
        : Math.max(0, endingBudget - totalNetDelta);

    return {
      startingBudget,
      endingBudget,
      transferInSpend,
      transferOutIncome,
      prizeAndSponsorIncome,
      weeklyWageBill,
      severancePaid,
      operatingGateReceipts,
      operatingTvAndSponsor,
      operatingWagesPaid,
      operatingNetCashflow,
      monthlyBudgetImpact,
      otherBudgetDelta,
      usedLedger: true
    };
  }

  // Fallback for legacy pre-ledger saves
  const seasonStartYear = parseInt(endingSeason.split('/')[0], 10) || 2026;
  const seasonStartDate = `${seasonStartYear}-07-01`;
  const seasonTransfers = (state.transferHistory || []).filter(
    tr => tr.timingTag !== 'preseason_history' && tr.date >= seasonStartDate
  );
  const transferInSpend = seasonTransfers
    .filter(tr => tr.buyerClubId === state.userClubId)
    .reduce((acc, tr) => acc + (tr.fee || 0), 0);
  const transferOutIncome = seasonTransfers
    .filter(tr => tr.sellerClubId === state.userClubId)
    .reduce((acc, tr) => acc + (tr.fee || 0), 0);
  const sponsorPaid = (state.sponsorContracts || [])
    .filter(sc => sc.clubId === state.userClubId)
    .reduce((acc, sc) => acc + (sc.paidDates?.length || 0) * (sc.annualPayout || 0), 0);
  const startingBudget = Math.max(0, endingBudget + transferInSpend - transferOutIncome - sponsorPaid);

  return {
    startingBudget,
    endingBudget,
    transferInSpend,
    transferOutIncome,
    prizeAndSponsorIncome: sponsorPaid,
    weeklyWageBill,
    usedLedger: false
  };
}
