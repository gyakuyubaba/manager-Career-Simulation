import { GameWorldState, MatchFixture, NewsItem, Player, PlayerPromiseRecord } from '../types/game';

export function upsertActivePlayerPromise(
  existing: PlayerPromiseRecord[] | undefined,
  nextPromise: PlayerPromiseRecord
): PlayerPromiseRecord[] {
  const list = existing ? [...existing] : [];
  const filtered = list.filter(
    p => !(p.playerId === nextPromise.playerId && p.promiseType === nextPromise.promiseType && p.status === 'active')
  );
  return [...filtered, nextPromise];
}

export function getActivePromisesForClub(
  state: GameWorldState,
  clubId?: string | null
): PlayerPromiseRecord[] {
  if (!clubId) return [];
  return (state.playerPromises || []).filter(p => p.clubId === clubId && p.status === 'active');
}

function isPlayerUnavailableForMatch(player: Player | undefined, clubId: string): { unavailable: boolean; reason: string } {
  if (!player || player.clubId !== clubId) {
    return { unavailable: true, reason: '移籍・退団のため対象外' };
  }
  if (player.injuryStatus === 'INJURED' || player.injury?.isInjured) {
    return { unavailable: true, reason: '負傷離脱中のため約束対象外' };
  }
  if (player.suspension?.isSuspended && (player.suspension.matchesRemaining || 0) > 0) {
    return { unavailable: true, reason: '出場停止中のため約束対象外' };
  }
  return { unavailable: false, reason: '' };
}

/**
 * Evaluates active player promises after a completed club fixture.
 * - Fulfilled promises transition to 'fulfilled' with morale/trust boost.
 * - Injured/suspended/unavailable players are safely marked 'excused' with zero penalty.
 * - Broken promises apply trust & satisfaction penalties and add a club notice/news item.
 */
export function evaluatePromisesAfterMatch(
  state: GameWorldState,
  fixture: MatchFixture
): GameWorldState {
  if (!state.userClubId || fixture.isNationalTeamMatch) return state;
  if (fixture.homeClubId !== state.userClubId && fixture.awayClubId !== state.userClubId) return state;

  const activePromises = (state.playerPromises || []).filter(
    p => p.clubId === state.userClubId && p.status === 'active'
  );
  if (activePromises.length === 0) return state;

  const matchDate = fixture.date || state.currentDate;
  const players = { ...state.players };
  const addedNews: NewsItem[] = [];
  const playerMatchStats = fixture.stats?.playerMatchStats || {};
  const startersInClub = state.tactics?.lineup?.starters?.map(s => s.playerId) || [];

  const updatedPromises: PlayerPromiseRecord[] = (state.playerPromises || []).map(prom => {
    if (prom.clubId !== state.userClubId || prom.status !== 'active') return prom;
    if (prom.createdDate && matchDate < prom.createdDate) return prom;

    const p = players[prom.playerId] ? { ...players[prom.playerId] } : undefined;
    const availCheck = isPlayerUnavailableForMatch(p, state.userClubId!);
    if (availCheck.unavailable) {
      return {
        ...prom,
        status: 'excused',
        resolvedDate: matchDate,
        resolutionNote: availCheck.reason
      };
    }

    const pStat = playerMatchStats[prom.playerId];
    const started = Boolean(
      pStat?.isStarter ||
      (pStat && (pStat.minutesPlayed || 0) >= 45 && (pStat.enteredMinute || 0) === 0) ||
      (!pStat && startersInClub.includes(prom.playerId))
    );
    const minutesPlayed = pStat?.minutesPlayed ?? (started ? 90 : 0);

    if (prom.promiseType === 'next_match_starter') {
      if (started) {
        if (p) {
          p.managerTrust = Math.min(100, (p.managerTrust ?? 70) + 4);
          p.satisfaction = Math.min(100, (p.satisfaction ?? 75) + 5);
          players[p.id] = p;
        }
        return {
          ...prom,
          matchesChecked: (prom.matchesChecked || 0) + 1,
          accumulatedMinutes: (prom.accumulatedMinutes || 0) + minutesPlayed,
          status: 'fulfilled',
          resolvedDate: matchDate,
          resolutionNote: `先発起用の約束を履行（${minutesPlayed}分出場）`
        };
      } else {
        if (p) {
          p.managerTrust = Math.max(10, (p.managerTrust ?? 70) - 12);
          p.satisfaction = Math.max(10, (p.satisfaction ?? 75) - 16);
          players[p.id] = p;
        }
        addedNews.push({
          id: `news_prom_broken_${prom.id}_${matchDate}`,
          date: matchDate,
          headline: `【約束不履行】${prom.playerName}、先発起用の約束反故に強い不満`,
          body: `${prom.playerName}は次節での先発起用を約束されていたにもかかわらずベンチスタート（出場${minutesPlayed}分）に留まり、指揮官への信頼度が大きく低下しました。`,
          category: 'crisis',
          relatedClubId: state.userClubId,
          relatedPlayerId: prom.playerId,
          importance: 'high'
        });
        return {
          ...prom,
          matchesChecked: (prom.matchesChecked || 0) + 1,
          accumulatedMinutes: (prom.accumulatedMinutes || 0) + minutesPlayed,
          status: 'broken',
          resolvedDate: matchDate,
          resolutionNote: '起用可能だったが先発外となり約束不履行'
        };
      }
    }

    // playing_time_minutes (e.g., >= targetMinutes within targetMatches)
    const nextMins = (prom.accumulatedMinutes || 0) + minutesPlayed;
    const nextMatches = (prom.matchesChecked || 0) + 1;
    const targetMins = prom.targetMinutes || 90;
    const targetMatches = prom.targetMatches || 3;

    if (nextMins >= targetMins) {
      if (p) {
        p.managerTrust = Math.min(100, (p.managerTrust ?? 70) + 4);
        p.satisfaction = Math.min(100, (p.satisfaction ?? 75) + 6);
        players[p.id] = p;
      }
      return {
        ...prom,
        accumulatedMinutes: nextMins,
        matchesChecked: nextMatches,
        status: 'fulfilled',
        resolvedDate: matchDate,
        resolutionNote: `出場機会の約束を達成（計${nextMins}分出場）`
      };
    }

    if (nextMatches >= targetMatches) {
      if (p) {
        p.managerTrust = Math.max(10, (p.managerTrust ?? 70) - 10);
        p.satisfaction = Math.max(10, (p.satisfaction ?? 75) - 14);
        players[p.id] = p;
      }
      addedNews.push({
        id: `news_prom_mins_broken_${prom.id}_${matchDate}`,
        date: matchDate,
        headline: `【選手信頼低下】${prom.playerName}の出場時間確保の約束が未達`,
        body: `直近${targetMatches}試合での出場時間確保を約束していた${prom.playerName}の出場が計${nextMins}分に留まり、選手本人の不満が高まっています。`,
        category: 'crisis',
        relatedClubId: state.userClubId,
        relatedPlayerId: prom.playerId,
        importance: 'medium'
      });
      return {
        ...prom,
        accumulatedMinutes: nextMins,
        matchesChecked: nextMatches,
        status: 'broken',
        resolvedDate: matchDate,
        resolutionNote: `${targetMatches}試合で目標${targetMins}分に届かず（計${nextMins}分）`
      };
    }

    return {
      ...prom,
      accumulatedMinutes: nextMins,
      matchesChecked: nextMatches
    };
  });

  return {
    ...state,
    players,
    playerPromises: updatedPromises,
    news: addedNews.length > 0 ? [...addedNews, ...(state.news || [])].slice(0, 150) : state.news
  };
}

export function evaluatePromisesDaily(state: GameWorldState, currentDate: string): GameWorldState {
  if (!state.userClubId || !state.playerPromises || state.playerPromises.length === 0) return state;

  let changed = false;
  const players = { ...state.players };
  const updatedPromises: PlayerPromiseRecord[] = state.playerPromises.map(prom => {
    if (prom.status !== 'active' || prom.clubId !== state.userClubId) return prom;
    if (!prom.deadlineDate || currentDate <= prom.deadlineDate) return prom;

    changed = true;
    const p = players[prom.playerId] ? { ...players[prom.playerId] } : undefined;
    const availCheck = isPlayerUnavailableForMatch(p, state.userClubId!);
    if (availCheck.unavailable) {
      return {
        ...prom,
        status: 'excused',
        resolvedDate: currentDate,
        resolutionNote: availCheck.reason
      };
    }

    if ((prom.accumulatedMinutes || 0) >= (prom.targetMinutes || 90)) {
      return {
        ...prom,
        status: 'fulfilled',
        resolvedDate: currentDate,
        resolutionNote: `期限内に出場機会約束を達成`
      };
    }

    if (p) {
      p.managerTrust = Math.max(10, (p.managerTrust ?? 70) - 9);
      p.satisfaction = Math.max(10, (p.satisfaction ?? 75) - 12);
      players[p.id] = p;
    }

    return {
      ...prom,
      status: 'broken',
      resolvedDate: currentDate,
      resolutionNote: '期限までに出場機会の約束を果たせず'
    };
  });

  if (!changed) return state;
  return {
    ...state,
    players,
    playerPromises: updatedPromises
  };
}
