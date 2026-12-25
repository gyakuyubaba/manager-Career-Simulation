import { GameWorldState, SquadEventRecord, SquadEventReason } from '../types/game';

/**
 * Single-source-of-truth squad movement ledger.
 * Every arrival (transfer_in, loan_in, free_in, scout_sign, youth_promote, rescue)
 * and every departure (transfer_out, loan_out, loan_return, release, contract_expiry, retirement)
 * MUST be appended here so season summaries strictly aggregate logged events.
 */
export function appendSquadEvent(
  ledger: SquadEventRecord[] | undefined,
  event: SquadEventRecord
): SquadEventRecord[] {
  const list = Array.isArray(ledger) ? ledger : [];
  if (list.some(e => e.id === event.id)) {
    return list;
  }
  return [...list, event];
}

export function recordUserSquadEvent(
  state: GameWorldState,
  event: {
    id?: string;
    date?: string;
    season?: string;
    clubId: string;
    playerId: string;
    playerName: string;
    position: string;
    age: number;
    direction: 'in' | 'out';
    reason: SquadEventReason;
    counterpartyName?: string;
  }
): GameWorldState {
  if (!state.userClubId || event.clubId !== state.userClubId) {
    return state;
  }
  const season = event.season || state.season || '2026/27';
  const date = event.date || state.currentDate || '2026-07-01';
  const fullEvent: SquadEventRecord = {
    id: event.id || `sq_${event.direction}_${event.reason}_${date}_${event.playerId}`,
    season,
    date,
    clubId: event.clubId,
    playerId: event.playerId,
    playerName: event.playerName,
    position: event.position,
    age: event.age,
    direction: event.direction,
    reason: event.reason,
    counterpartyName: event.counterpartyName
  };
  return {
    ...state,
    squadEventLedger: appendSquadEvent(state.squadEventLedger, fullEvent)
  };
}

export function computeSeasonSquadAudit(
  ledger: SquadEventRecord[] | undefined,
  clubId: string | undefined | null,
  season: string,
  startingCount: number,
  actualEndingCount: number
) {
  const entries = (ledger || []).filter(
    e => e && clubId && e.clubId === clubId && e.season === season
  );

  // Deduplicate exact player-direction-date events
  const seen = new Set<string>();
  const uniqueEvents: SquadEventRecord[] = [];
  for (const e of entries) {
    const key = `${e.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueEvents.push(e);
  }

  let transferIns = 0;
  let loanIns = 0;
  let freeIns = 0;
  let scoutSignings = 0;
  let youthPromotions = 0;
  let rescued = 0;
  let arrivalsTotal = 0;
  let departuresTotal = 0;

  const departures: Array<{
    playerId: string;
    playerName: string;
    position: string;
    age: number;
    reason: '移籍' | '契約満了' | '契約解除' | '引退' | 'レンタル満了' | '編成調整';
    destinationName: string;
    date: string;
  }> = [];

  for (const e of uniqueEvents) {
    if (e.direction === 'in') {
      arrivalsTotal += 1;
      if (e.reason === 'transfer_in') transferIns += 1;
      else if (e.reason === 'loan_in') loanIns += 1;
      else if (e.reason === 'free_in') freeIns += 1;
      else if (e.reason === 'scout_sign') scoutSignings += 1;
      else if (e.reason === 'youth_promote') youthPromotions += 1;
      else if (e.reason === 'rescue') rescued += 1;
    } else {
      departuresTotal += 1;
      const reasonLabel: '移籍' | '契約満了' | '契約解除' | '引退' | 'レンタル満了' | '編成調整' =
        e.reason === 'contract_expiry'
          ? '契約満了'
          : e.reason === 'retirement'
            ? '引退'
            : e.reason === 'release'
              ? '契約解除'
              : e.reason === 'loan_return'
                ? 'レンタル満了'
                : e.reason === 'squad_adjust'
                  ? '編成調整'
                  : '移籍';
      departures.push({
        playerId: e.playerId,
        playerName: e.playerName,
        position: e.position,
        age: e.age,
        reason: reasonLabel,
        destinationName: e.counterpartyName || (reasonLabel === '引退' ? '現役引退' : 'フリーエージェント'),
        date: e.date
      });
    }
  }

  const computedEnd = startingCount + arrivalsTotal - departuresTotal;
  const unexplained = actualEndingCount - computedEnd;

  return {
    departures,
    squadAudit: {
      prevCount: startingCount,
      arrivals: arrivalsTotal,
      departures: departuresTotal,
      rescued,
      transferIns,
      loanIns,
      freeIns,
      scoutSignings,
      youthPromotions,
      unexplained,
      currentCount: actualEndingCount,
      reconciled: unexplained === 0 && computedEnd === actualEndingCount
    }
  };
}
