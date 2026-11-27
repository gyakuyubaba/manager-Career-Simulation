import {
  Club,
  FIFAWorldRankingEntry,
  FormationName,
  GameWorldState,
  InternationalMatchWindow,
  MatchFixture,
  NationalInterviewRequest,
  NationalTeamManagerState,
  NationalTeamOffer,
  NationalTeamRecord,
  Player,
  SmartphoneNewsComment,
  TeamTactics
} from '../types/game';
import {
  createInitialFifaRankings,
  FIFA_NATION_SEEDS,
  getNationSeed
} from '../data/fifaRankingsData';
import {
  buildInitialNationalTeams,
  buildTransientOpponentNationalSquad,
  checkNationalPoolCompleteness,
  createNationalVirtualClub,
  selectAutoNationalSquadIds
} from '../data/nationalTeamsData';
import { getDefaultTacticsForClub } from '../data/squadPopulator';
import { generateDiverseSnsComments } from './socialRumorEngine';

function diffIsoDays(a: string, b: string): number {
  const ta = new Date(`${a}T00:00:00Z`).getTime();
  const tb = new Date(`${b}T00:00:00Z`).getTime();
  return Math.floor((tb - ta) / 86400000);
}

export function getInternationalMatchWindowsForSeason(seasonStartYear: number): InternationalMatchWindow[] {
  const nextYear = seasonStartYear + 1;
  const isWorldCupYear = nextYear >= 2030 && (nextYear - 2030) % 4 === 0;
  const isEuroCopaYear = nextYear >= 2028 && (nextYear - 2028) % 4 === 0;
  const isAsianAfconGoldYear = nextYear % 2 === 1;

  const juneEndDate = isWorldCupYear || isEuroCopaYear ? `${nextYear}-07-19` : `${nextYear}-06-15`;
  const juneStartDate = isWorldCupYear || isEuroCopaYear ? `${nextYear}-06-07` : `${nextYear}-06-07`;
  const juneMaxSquad: 23 | 26 = isWorldCupYear || isEuroCopaYear ? 26 : 23;
  const junePurpose: InternationalMatchWindow['purpose'] = isWorldCupYear
    ? 'world_cup'
    : isEuroCopaYear
      ? 'continental_cup'
      : isAsianAfconGoldYear
        ? 'world_cup_qualifiers'
        : 'friendly';

  return [
    {
      id: `win_${seasonStartYear}_sep`,
      label: `${seasonStartYear}年9〜10月 国際Aマッチウィーク`,
      seasonId: `${seasonStartYear}/${String(nextYear).slice(2)}`,
      startDate: `${seasonStartYear}-09-20`,
      endDate: `${seasonStartYear}-10-05`,
      matchDates: [`${seasonStartYear}-09-24`, `${seasonStartYear}-09-28`, `${seasonStartYear}-10-03`],
      purpose: 'nations_league',
      maxSquadSize: 23,
      announcementDeadline: `${seasonStartYear}-09-18`
    },
    {
      id: `win_${seasonStartYear}_nov`,
      label: `${seasonStartYear}年11月 国際Aマッチウィーク`,
      seasonId: `${seasonStartYear}/${String(nextYear).slice(2)}`,
      startDate: `${seasonStartYear}-11-08`,
      endDate: `${seasonStartYear}-11-16`,
      matchDates: [`${seasonStartYear}-11-11`, `${seasonStartYear}-11-15`],
      purpose: 'world_cup_qualifiers',
      maxSquadSize: 23,
      announcementDeadline: `${seasonStartYear}-11-06`
    },
    {
      id: `win_${nextYear}_mar`,
      label: `${nextYear}年3月 国際Aマッチウィーク`,
      seasonId: `${seasonStartYear}/${String(nextYear).slice(2)}`,
      startDate: `${nextYear}-03-23`,
      endDate: `${nextYear}-03-31`,
      matchDates: [`${nextYear}-03-26`, `${nextYear}-03-30`],
      purpose: 'continental_qualifiers',
      maxSquadSize: 23,
      announcementDeadline: `${nextYear}-03-21`
    },
    {
      id: `win_${nextYear}_jun`,
      label: isWorldCupYear
        ? `${nextYear} FIFA ワールドカップ期間`
        : isEuroCopaYear
          ? `${nextYear} 大陸選手権・国際大会期間`
          : `${nextYear}年6月 国際Aマッチウィーク`,
      seasonId: `${seasonStartYear}/${String(nextYear).slice(2)}`,
      startDate: juneStartDate,
      endDate: juneEndDate,
      matchDates: isWorldCupYear
        ? [`${nextYear}-06-12`, `${nextYear}-06-17`, `${nextYear}-06-22`]
        : [`${nextYear}-06-10`, `${nextYear}-06-14`],
      purpose: junePurpose,
      maxSquadSize: juneMaxSquad,
      announcementDeadline: `${nextYear}-06-03`
    }
  ];
}

export function getSeasonStartYearForDate(dateStr: string): number {
  const year = parseInt(dateStr.slice(0, 4), 10) || 2026;
  const month = parseInt(dateStr.slice(5, 7), 10) || 7;
  return month >= 7 ? year : year - 1;
}

export function ensureInternationalWindowsForDate(
  existing: InternationalMatchWindow[] | undefined,
  dateStr: string
): InternationalMatchWindow[] {
  const seasonStart = getSeasonStartYearForDate(dateStr);
  const base = [...(existing || [])];
  const ids = new Set(base.map(w => w.id));
  for (const yr of [seasonStart, seasonStart + 1]) {
    for (const w of getInternationalMatchWindowsForSeason(yr)) {
      if (!ids.has(w.id)) {
        base.push(w);
        ids.add(w.id);
      }
    }
  }
  return base.sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export function ensureNationalWorldState(state: GameWorldState): GameWorldState {
  const currentDate = state.currentDate || '2026-07-01';
  const fifaRankings =
    state.fifaRankings && state.fifaRankings.length >= 60
      ? state.fifaRankings
      : createInitialFifaRankings(currentDate);

  const nationalTeams =
    state.nationalTeams && Object.keys(state.nationalTeams).length >= 50
      ? state.nationalTeams
      : buildInitialNationalTeams(state.players);

  const internationalWindows = ensureInternationalWindowsForDate(state.internationalWindows, currentDate);

  const nationalCompetitions = state.nationalCompetitions || {
    worldCups: {},
    continentalCups: {},
    qualifiers: {}
  };

  return {
    ...state,
    fifaRankings,
    nationalTeams,
    nationalOffers: state.nationalOffers || [],
    nationalManager: state.nationalManager ?? null,
    nationalCompetitions,
    nationalFixtures: state.nationalFixtures || [],
    nationalInterviews: state.nationalInterviews || [],
    internationalWindows,
    processedInternationalWindowIds: state.processedInternationalWindowIds || []
  };
}

/**
 * Dynamically synchronizes every nation's eligible player pool live from state.players.
 * Ensures club transfers, growth, age progression, and retirement reflect immediately without duplicating players.
 */
export function syncNationalTeamPools(state: GameWorldState): GameWorldState {
  const withNt = ensureNationalWorldState(state);
  const nextTeams: Record<string, NationalTeamRecord> = { ...(withNt.nationalTeams || {}) };

  for (const seed of FIFA_NATION_SEEDS) {
    const existing = nextTeams[seed.code];
    const check = checkNationalPoolCompleteness(seed.code, withNt.players);
    const poolStatus: NationalTeamRecord['poolStatus'] = check.isComplete
      ? 'complete'
      : check.totalCount >= 8
        ? 'partial'
        : 'non_playable_template';

    if (!existing) {
      const autoIds = selectAutoNationalSquadIds(check.eligiblePlayerIds, withNt.players, 23);
      const vClub = createNationalVirtualClub(seed, autoIds, '4-3-3');
      nextTeams[seed.code] = {
        code: seed.code,
        name: seed.name,
        shortName: seed.shortName,
        flag: seed.flag,
        confederation: seed.confederation,
        primaryColor: seed.primaryColor,
        secondaryColor: seed.secondaryColor,
        currentManagerName: `${seed.name}代表監督`,
        formation: '4-3-3',
        tactics: getDefaultTacticsForClub(vClub, withNt.players),
        squadPlayerIds: check.eligiblePlayerIds,
        announcedPlayerIds: autoIds,
        isSquadAnnounced: false,
        poolStatus,
        reputation: seed.reputation,
        expectation: seed.expectation
      };
    } else {
      const validAnnounced = (existing.announcedPlayerIds || []).filter(
        id => withNt.players[id] && !withNt.players[id].isRetired
      );
      nextTeams[seed.code] = {
        ...existing,
        squadPlayerIds: check.eligiblePlayerIds,
        announcedPlayerIds:
          validAnnounced.length >= 18
            ? validAnnounced
            : selectAutoNationalSquadIds(check.eligiblePlayerIds, withNt.players, 23),
        poolStatus
      };
    }
  }

  return {
    ...withNt,
    nationalTeams: nextTeams
  };
}

export function getActiveInternationalWindow(
  state: GameWorldState,
  date: string = state.currentDate
): InternationalMatchWindow | undefined {
  return (state.internationalWindows || []).find(w => date >= w.startDate && date <= w.endDate);
}

/**
 * Returns true when a player is away on international duty during an active international break
 * and therefore unavailable for club training/matches.
 */
export function isPlayerUnavailableDueToNationalDuty(
  state: GameWorldState,
  playerId: string,
  date: string = state.currentDate,
  isNationalTeamMatch: boolean = false
): boolean {
  if (isNationalTeamMatch) return false;
  const activeWin = getActiveInternationalWindow(state, date);
  if (!activeWin) return false;

  if (
    state.nationalManager?.status === 'active' &&
    state.nationalManager.isSquadAnnounced &&
    (state.nationalManager.calledUpPlayerIds || []).includes(playerId)
  ) {
    return true;
  }

  for (const nt of Object.values(state.nationalTeams || {})) {
    if (nt.poolStatus === 'complete' && nt.isSquadAnnounced && (nt.announcedPlayerIds || []).includes(playerId)) {
      return true;
    }
  }
  return false;
}

/**
 * Evaluates National Team manager offers ~every 5 months (or after major milestones) strictly from manager achievements.
 * Returns ZERO offers if manager has 0 credible achievements.
 * Strictly blocks offering countries whose player pool fails completeness verification.
 */
export function evaluateNationalTeamOffers(
  state: GameWorldState,
  options?: { forceCheck?: boolean; ignoreThrottle?: boolean }
): GameWorldState {
  const synced = syncNationalTeamPools(state);
  const currentDate = synced.currentDate || '2026-07-01';

  // Must wait ~5 months (150 days) unless forced by tournament milestone/test
  if (!options?.ignoreThrottle && synced.lastNationalOfferEvalDate) {
    const gap = diffIsoDays(synced.lastNationalOfferEvalDate, currentDate);
    if (gap < 150) return synced;
  }

  // Already managing a national team actively -> do not spam new offers unless contract near end
  if (synced.nationalManager?.status === 'active' && !options?.forceCheck) {
    return {
      ...synced,
      lastNationalOfferEvalDate: currentDate
    };
  }

  const mgr = synced.manager;
  const trophies = mgr.careerTrophies || 0;
  const wins = mgr.wins || 0;
  const matches = mgr.matchesManaged || 0;
  const winRate = matches > 0 ? wins / matches : 0;
  const rep = mgr.reputation || 60;
  const clubTrophies = (synced.managerHistory?.trophiesWon || []).length;
  const totalTrophies = Math.max(trophies, clubTrophies);

  // Strict requirement: 0 achievements & insufficient winning track record => NO offers
  const hasRealAchievements =
    totalTrophies >= 1 ||
    (matches >= 22 && winRate >= 0.56 && rep >= 76) ||
    (mgr.records?.winStreakBest || 0) >= 8;

  if (!hasRealAchievements) {
    return {
      ...synced,
      lastNationalOfferEvalDate: currentDate
    };
  }

  // Determine unlocked tier score
  const uclTitles = (synced.managerHistory?.trophiesWon || []).filter(
    t => t.competitionName.includes('チャンピオンズ') || t.competition === 'ucl'
  ).length;
  const achievementScore =
    rep +
    totalTrophies * 8 +
    uclTitles * 12 +
    (winRate >= 0.6 ? 8 : winRate >= 0.5 ? 4 : 0);

  const rankingsByCode = new Map((synced.fifaRankings || []).map(r => [r.nationCode, r]));
  const existingPendingCodes = new Set(
    (synced.nationalOffers || []).filter(o => o.status === 'pending').map(o => o.nationCode)
  );

  // ONLY allow complete-pool playable nations!
  const eligibleNations = Object.values(synced.nationalTeams || {}).filter(nt => {
    if (nt.poolStatus !== 'complete') return false;
    const poolCheck = checkNationalPoolCompleteness(nt.code, synced.players);
    if (!poolCheck.isComplete) return false;
    if (existingPendingCodes.has(nt.code)) return false;
    if (synced.nationalManager?.activeNationCode === nt.code && synced.nationalManager.status === 'active') return false;

    if (nt.reputation >= 89) {
      // Elite nations require multiple trophies / continental title / top reputation
      return (totalTrophies >= 2 || uclTitles >= 1) && achievementScore >= 96;
    }
    if (nt.reputation >= 81) {
      // Strong nations (e.g., Japan, Netherlands, Portugal, Turkey, Italy)
      return totalTrophies >= 1 && achievementScore >= 80;
    }
    return true;
  });

  if (eligibleNations.length === 0) {
    return {
      ...synced,
      lastNationalOfferEvalDate: currentDate
    };
  }

  const picked = [...eligibleNations]
    .sort((a, b) => Math.abs(b.reputation - Math.min(92, achievementScore - 4)) - Math.abs(a.reputation - Math.min(92, achievementScore - 4)))
    .reverse()
    .slice(0, 2);

  const newOffers: NationalTeamOffer[] = picked.map((nt, idx) => {
    const rankEntry = rankingsByCode.get(nt.code);
    const poolPlayers = nt.squadPlayerIds.map(id => synced.players[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr);
    const top11Avg = poolPlayers.slice(0, 11).length > 0
      ? Math.round(poolPlayers.slice(0, 11).reduce((s, p) => s + p.ovr, 0) / Math.min(11, poolPlayers.length))
      : nt.reputation;

    const tier: NationalTeamOffer['tier'] =
      nt.reputation >= 89 ? 'elite' : nt.reputation >= 81 ? 'strong' : nt.reputation >= 74 ? 'mid' : 'developing';

    return {
      id: `nt_offer_${nt.code}_${currentDate}_${idx}`,
      date: currentDate,
      nationCode: nt.code,
      nationName: nt.name,
      flag: nt.flag,
      confederation: nt.confederation,
      fifaRank: rankEntry?.rank || 30,
      currentManagerName: nt.currentManagerName,
      squadStrengthOvr: top11Avg,
      targetObjective: nt.expectation,
      contractYears: 4,
      offerReason:
        totalTrophies > 0
          ? `タイトル獲得（計${totalTrophies}冠）と勝率${Math.round(winRate * 100)}%の指導実績を高く評価`
          : `公式戦での安定した勝利実績と戦術的手腕（評判${rep}）を評価`,
      expectedResult: nt.expectation,
      tier,
      status: 'pending'
    };
  });

  const nextNews = [
    {
      id: `news_nt_offer_${newOffers[0].id}`,
      date: currentDate,
      headline: `【代表監督オファー】${newOffers[0].flag} ${newOffers[0].nationName}代表が${mgr.name}監督に正式オファー！`,
      body: `${newOffers[0].nationName}サッカー協会（FIFAランク${newOffers[0].fifaRank}位）が、クラブでの実績を評価し${mgr.name}監督へ正式な代表監督就任オファーを提示しました。「代表専念」または「クラブ兼任」を選択できます。`,
      category: 'board' as const,
      importance: 'high' as const
    },
    ...synced.news
  ];

  return {
    ...synced,
    nationalOffers: [...newOffers, ...(synced.nationalOffers || [])].slice(0, 12),
    lastNationalOfferEvalDate: currentDate,
    news: nextNews
  };
}

export function buildScheduledNationalFixturesForNation(
  state: GameWorldState,
  nationCode: string
): MatchFixture[] {
  const existingFixtures = [...(state.nationalFixtures || [])];
  const existingKeys = new Set(existingFixtures.map(f => `${f.date}_${f.homeNationCode}_${f.awayNationCode}`));
  const windows = (state.internationalWindows || []).filter(w => w.endDate >= (state.currentDate || '2026-07-01'));
  const rankings = state.fifaRankings || [];
  const nationSeed = getNationSeed(nationCode);
  const nationRecord = state.nationalTeams?.[nationCode];
  if (!nationSeed || !nationRecord) return existingFixtures;

  const added: MatchFixture[] = [];
  const otherNations = FIFA_NATION_SEEDS.filter(n => n.code !== nationCode);

  for (const win of windows.slice(0, 4)) {
    win.matchDates.forEach((mDate, mIdx) => {
      if (mDate < (state.currentDate || '2026-07-01')) return;
      const alreadyOnDate = existingFixtures.some(
        f => f.date === mDate && (f.homeNationCode === nationCode || f.awayNationCode === nationCode)
      );
      if (alreadyOnDate) return;

      // Prefer same-confederation opponents for qualifiers / nations league, mixed for friendlies
      const pool =
        win.purpose === 'nations_league' || win.purpose === 'continental_qualifiers'
          ? otherNations.filter(n => n.confederation === nationSeed.confederation)
          : otherNations;
      const candidateList = pool.length > 0 ? pool : otherNations;
      const seedIdx =
        (parseInt(mDate.replace(/-/g, ''), 10) + nationCode.charCodeAt(0) + mIdx * 7) %
        candidateList.length;
      const opp = candidateList[seedIdx];
      const oppRank = rankings.find(r => r.nationCode === opp.code);
      const isHome = mIdx % 2 === 0;
      const homeCode = isHome ? nationCode : opp.code;
      const awayCode = isHome ? opp.code : nationCode;
      const key = `${mDate}_${homeCode}_${awayCode}`;
      if (existingKeys.has(key)) return;
      existingKeys.add(key);

      const compLabel =
        win.purpose === 'world_cup_qualifiers'
          ? 'W杯予選'
          : win.purpose === 'continental_qualifiers'
            ? '大陸予選'
            : win.purpose === 'nations_league'
              ? `${nationSeed.confederation} ネーションズ`
              : '国際親善試合';

      added.push({
        id: `nt_fx_${mDate}_${homeCode}_${awayCode}`,
        competition: win.purpose === 'friendly' ? 'friendly' : 'world_cup_qualifiers',
        competitionName: `${compLabel} (${oppRank ? `FIFA #${oppRank.rank}` : opp.confederation})`,
        date: mDate,
        homeClubId: `nt_${homeCode}`,
        awayClubId: `nt_${awayCode}`,
        homeClubName: isHome ? `${nationSeed.flag} ${nationSeed.name}代表` : `${opp.flag} ${opp.name}代表`,
        awayClubName: isHome ? `${opp.flag} ${opp.name}代表` : `${nationSeed.flag} ${nationSeed.name}代表`,
        status: 'upcoming',
        isUserMatch: true,
        isNationalTeamMatch: true,
        homeNationCode: homeCode,
        awayNationCode: awayCode,
        nationalWindowId: win.id
      });
    });
  }

  return [...existingFixtures, ...added].sort((a, b) => a.date.localeCompare(b.date));
}

export function acceptNationalTeamOffer(
  state: GameWorldState,
  offerId: string,
  mode: 'sole' | 'dual'
): { state: GameWorldState; success: boolean; message: string } {
  const synced = syncNationalTeamPools(state);
  const offers = [...(synced.nationalOffers || [])];
  const idx = offers.findIndex(o => o.id === offerId);
  if (idx === -1) return { state: synced, success: false, message: 'オファーが見つかりません。' };

  const offer = offers[idx];
  const poolCheck = checkNationalPoolCompleteness(offer.nationCode, synced.players);
  if (!poolCheck.isComplete) {
    return {
      state: synced,
      success: false,
      message: `${offer.nationName}代表は選手プール不足のため指揮できません（${poolCheck.missingPositions.join('・')}）。`
    };
  }

  const ntRecord = synced.nationalTeams![offer.nationCode];
  const calledUpIds = selectAutoNationalSquadIds(poolCheck.eligiblePlayerIds, synced.players, 23);
  const virtualClub = createNationalVirtualClub(
    getNationSeed(offer.nationCode)!,
    calledUpIds,
    ntRecord.formation || '4-3-3'
  );
  const ntTactics = getDefaultTacticsForClub(virtualClub, synced.players);

  const startYear = parseInt((synced.currentDate || '2026-07-01').slice(0, 4), 10);
  const contractEndDate = `${startYear + offer.contractYears}-07-31`;

  const managerState: NationalTeamManagerState = {
    activeNationCode: offer.nationCode,
    nationName: offer.nationName,
    flag: offer.flag,
    confederation: offer.confederation,
    mode,
    appointedDate: synced.currentDate,
    contractEndDate,
    targetObjective: offer.targetObjective,
    boardConfidence: 80,
    matchesManaged: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    startingFifaRank: offer.fifaRank,
    trophies: [],
    worldCupHistory: [],
    continentalHistory: [],
    tactics: ntTactics,
    calledUpPlayerIds: calledUpIds,
    isSquadAnnounced: false,
    status: 'active'
  };

  // Mark offer accepted & decline others
  const updatedOffers = offers.map((o, i) =>
    i === idx
      ? { ...o, status: (mode === 'sole' ? 'accepted_sole' : 'accepted_dual') as NationalTeamOffer['status'] }
      : o.status === 'pending'
        ? { ...o, status: 'declined' as NationalTeamOffer['status'] }
        : o
  );

  // If sole mode -> vacate current club cleanly
  let nextUserClubId = synced.userClubId;
  let nextIsFreeAgent = synced.isManagerFreeAgent;
  const nextClubs = { ...synced.clubs };
  const nextPastClubs = [...(synced.pastManagedClubIds || [])];
  if (mode === 'sole' && synced.userClubId) {
    if (nextClubs[synced.userClubId]) {
      nextClubs[synced.userClubId] = { ...nextClubs[synced.userClubId], isUserClub: false };
    }
    if (!nextPastClubs.includes(synced.userClubId)) nextPastClubs.push(synced.userClubId);
    nextUserClubId = '';
    nextIsFreeAgent = true;
  }

  const nextTeams: Record<string, NationalTeamRecord> = {
    ...(synced.nationalTeams || {}),
    [offer.nationCode]: {
      ...ntRecord,
      currentManagerName: synced.manager.name,
      tactics: ntTactics,
      announcedPlayerIds: calledUpIds,
      isSquadAnnounced: false
    }
  };

  let nextState: GameWorldState = {
    ...synced,
    userClubId: nextUserClubId,
    isManagerFreeAgent: nextIsFreeAgent,
    pastManagedClubIds: nextPastClubs,
    clubs: nextClubs,
    nationalTeams: nextTeams,
    nationalOffers: updatedOffers,
    nationalManager: managerState,
    news: [
      {
        id: `news_nt_join_${offer.nationCode}_${synced.currentDate}`,
        date: synced.currentDate,
        headline: `【公式】${synced.manager.name}氏が${offer.flag} ${offer.nationName}代表監督に就任！（${mode === 'sole' ? '代表専念' : 'クラブ兼任'}）`,
        body: `${offer.nationName}代表の新指揮官に${synced.manager.name}監督が就任しました。契約は${contractEndDate}まで、目標は「${offer.targetObjective}」です。`,
        category: 'board',
        importance: 'high'
      },
      ...synced.news
    ]
  };

  nextState = {
    ...nextState,
    nationalFixtures: buildScheduledNationalFixturesForNation(nextState, offer.nationCode)
  };

  return {
    state: nextState,
    success: true,
    message: `${offer.flag} ${offer.nationName}代表監督に就任しました（${mode === 'sole' ? '代表専念' : 'クラブ兼任'}）。`
  };
}

export function declineNationalTeamOffer(state: GameWorldState, offerId: string): GameWorldState {
  return {
    ...state,
    nationalOffers: (state.nationalOffers || []).map(o =>
      o.id === offerId ? { ...o, status: 'declined' as const } : o
    )
  };
}

export function resignNationalTeamManager(state: GameWorldState): GameWorldState {
  if (!state.nationalManager) return state;
  const active = state.nationalManager;
  return {
    ...state,
    nationalManager: { ...active, status: 'resigned' },
    news: [
      {
        id: `news_nt_resign_${active.activeNationCode}_${state.currentDate}`,
        date: state.currentDate,
        headline: `${active.flag} ${active.nationName}代表の${state.manager.name}監督が退任`,
        body: `${state.manager.name}監督は${active.nationName}代表監督を辞任しました（通算${active.matchesManaged}戦 ${active.wins}勝${active.draws}分${active.losses}敗）。`,
        category: 'board',
        importance: 'medium'
      },
      ...state.news
    ]
  };
}

export function getCallUpGkWarning(calledUpIds: string[], players: Record<string, Player>): string | null {
  const gks = calledUpIds.map(id => players[id]).filter(p => p && p.position === 'GK');
  if (gks.length === 0) return 'GKが1名も選択されていません。最低2名のGK招集を強く推奨します。';
  if (gks.length < 2) return `GKが現在${gks.length}名のみです。大会中の怪我に備え2〜3名の招集を推奨します。`;
  return null;
}

export function togglePlayerInNationalCallUp(
  state: GameWorldState,
  playerId: string,
  maxSize: number = 23
): { state: GameWorldState; error?: string } {
  const nm = state.nationalManager;
  if (!nm || nm.status !== 'active') return { state, error: '代表監督に就任していません。' };

  const current = [...(nm.calledUpPlayerIds || [])];
  const existsIdx = current.indexOf(playerId);

  if (nm.isSquadAnnounced) {
    // After official announcement: ONLY allow replacing injured / suspended / retired players
    if (existsIdx !== -1) {
      const p = state.players[playerId];
      const canDrop = !p || p.isRetired || p.injuryStatus === 'INJURED' || !!p.injury?.isInjured;
      if (!canDrop) {
        return { state, error: '代表メンバー発表済みのため、負傷離脱者以外の変更はできません。' };
      }
      current.splice(existsIdx, 1);
    } else {
      if (current.length >= maxSize) {
        return { state, error: `招集枠上限（${maxSize}名）に達しています。負傷者の代替枠として入れ替えてください。` };
      }
      current.push(playerId);
    }
  } else {
    if (existsIdx !== -1) {
      current.splice(existsIdx, 1);
    } else {
      if (current.length >= maxSize) {
        return { state, error: `招集上限（${maxSize}名）に達しています。` };
      }
      current.push(playerId);
    }
  }

  return {
    state: {
      ...state,
      nationalManager: {
        ...nm,
        calledUpPlayerIds: current
      }
    }
  };
}

export function announceNationalSquad(
  state: GameWorldState,
  maxSize: number = 23,
  windowId?: string
): { state: GameWorldState; success: boolean; message: string; gkWarning?: string | null } {
  const nm = state.nationalManager;
  if (!nm || nm.status !== 'active') {
    return { state, success: false, message: '代表監督に就任していません。' };
  }

  const called = nm.calledUpPlayerIds.slice(0, maxSize);
  if (called.length < 11) {
    return { state, success: false, message: '招集人数が11名未満のためメンバー発表できません。' };
  }

  const gkWarning = getCallUpGkWarning(called, state.players);
  const ntRecord = state.nationalTeams?.[nm.activeNationCode];
  const vClub = createNationalVirtualClub(getNationSeed(nm.activeNationCode)!, called, nm.tactics.formation);
  const refreshedTactics = getDefaultTacticsForClub(vClub, state.players);

  // Preserve valid user starters/bench & put remaining called-up players on bench so ALL called-up are available on matchday
  const starterIds = new Set(nm.tactics.lineup.starters.map(s => s.playerId).filter(id => called.includes(id)));
  const updatedStarters =
    starterIds.size === 11
      ? nm.tactics.lineup.starters
      : refreshedTactics.lineup.starters;
  const finalStarterSet = new Set(updatedStarters.map(s => s.playerId));
  const fullBench = called.filter(id => !finalStarterSet.has(id));

  const nextTactics: TeamTactics = {
    ...nm.tactics,
    lineup: {
      starters: updatedStarters,
      bench: fullBench,
      reserves: []
    }
  };

  // Detect any high-OVR omitted stars for interview/news hooks
  const pool = (ntRecord?.squadPlayerIds || []).map(id => state.players[id]).filter(Boolean);
  const omittedStar = pool
    .filter(p => !called.includes(p.id) && p.ovr >= 78 && p.injuryStatus !== 'INJURED')
    .sort((a, b) => b.ovr - a.ovr)[0];

  const topNames = called
    .map(id => state.players[id])
    .filter(Boolean)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 4)
    .map(p => p.name);

  const postTitle = `【公式発表】${nm.flag} ${nm.nationName}代表、最新招集メンバー${called.length}名を発表！`;
  const postSummary = `${state.manager.name}監督が招集メンバー${called.length}名を正式発表。${topNames.join('、')}らが選出された${omittedStar ? `一方、${omittedStar.name}(OVR ${omittedStar.ovr})は選外となった` : 'バランスの取れた布陣となった'}。`;

  const newsComments: SmartphoneNewsComment[] = generateNationalSnsComments(
    `${nm.nationName}代表 招集メンバー発表（${topNames.join('、')}選出${omittedStar ? `・${omittedStar.name}落選` : ''}）`,
    nm.nationName,
    state.manager.name,
    state.currentDate,
    `nt_announce_${nm.activeNationCode}_${state.currentDate}`
  );

  const interview: NationalInterviewRequest = {
    id: `nt_iv_announce_${state.currentDate}`,
    date: state.currentDate,
    nationCode: nm.activeNationCode,
    topic: omittedStar ? 'omitted_star' : 'squad_announcement',
    mediaSource: `${nm.nationName}国営スポーツ紙`,
    question: omittedStar
      ? `今回の招集メンバー発表では${omittedStar.name}選手が選外となりました。この選考基準とチームとしての狙いを教えてください。`
      : `今回招集した${called.length}名の選手選考で最も重視したポイントと、次戦に向けた手応えを教えてください。`,
    choices: [
      {
        id: 'tactical_fit',
        label: '戦術適合とコンディションを最優先した',
        quote: '現在のシステムと対戦相手への戦術適合、そしてコンディションを見極めてベストなバランスを選びました。',
        moraleDelta: 4,
        confidenceDelta: 3,
        effectSummary: '代表チームの戦術的結束・信頼度 +3'
      },
      {
        id: 'youth_and_future',
        label: '新戦力・若手の台頭と競争を促した',
        quote: 'チームに新しい刺激と健全なポジション争いをもたらすため、勢いのある選手を評価しました。',
        moraleDelta: 6,
        confidenceDelta: 2,
        effectSummary: '若手の士気 +6 / ファン支持上昇'
      },
      {
        id: 'results_focus',
        label: 'ピッチ上の結果ですべてを証明する',
        quote: '選ばれたメンバーには全幅の信頼を置いています。結果を出して期待に応えるのみです。',
        moraleDelta: 3,
        confidenceDelta: 4,
        effectSummary: '協会評価 +4 / 勝利へのプレッシャー増'
      }
    ],
    status: 'pending'
  };

  const sp = state.smartphone;
  return {
    state: {
      ...state,
      nationalManager: {
        ...nm,
        calledUpPlayerIds: called,
        isSquadAnnounced: true,
        announcedWindowId: windowId,
        tactics: nextTactics
      },
      nationalTeams: {
        ...(state.nationalTeams || {}),
        [nm.activeNationCode]: {
          ...ntRecord!,
          announcedPlayerIds: called,
          isSquadAnnounced: true,
          tactics: nextTactics
        }
      },
      nationalInterviews: [interview, ...(state.nationalInterviews || [])].slice(0, 15),
      smartphone: sp
        ? {
            ...sp,
            newsFeed: [
              {
                id: `sp_news_nt_callup_${nm.activeNationCode}_${state.currentDate}`,
                date: state.currentDate,
                title: postTitle,
                summary: postSummary,
                category: 'club' as const,
                isRead: false,
                comments: newsComments
              },
              ...sp.newsFeed
            ].slice(0, 60)
          }
        : sp
    },
    success: true,
    message: `${nm.nationName}代表メンバー${called.length}名を正式発表しました。`,
    gkWarning
  };
}

export function generateNationalSnsComments(
  headline: string,
  nationName: string,
  managerName: string,
  date: string,
  seedKey: string
): SmartphoneNewsComment[] {
  const raw = generateDiverseSnsComments(
    {
      kind: 'club_intro',
      userClub: {
        id: `nt_${nationName}`,
        name: `${nationName}代表`,
        shortName: nationName.slice(0, 3),
        league: 'j1-league',
        division: 1,
        country: nationName,
        tier: 'Elite',
        reputation: 85,
        transferBudget: 0,
        wageBudget: 0,
        currentWageSpend: 0,
        target: headline as Club['target'],
        fanExpectation: '上位進出',
        stadiumName: 'ナショナルスタジアム',
        stadiumCapacity: 65000,
        primaryColor: '#1D4ED8',
        secondaryColor: '#FFFFFF',
        currentFormation: '4-3-3',
        playerIds: []
      },
      managerName,
      date
    },
    seedKey,
    12
  );
  return raw;
}

export function updateNationalTeamTactics(
  state: GameWorldState,
  nextTactics: TeamTactics
): GameWorldState {
  if (!state.nationalManager) return state;
  const code = state.nationalManager.activeNationCode;
  const ntRecord = state.nationalTeams?.[code];
  return {
    ...state,
    nationalManager: {
      ...state.nationalManager,
      tactics: nextTactics
    },
    nationalTeams: ntRecord
      ? {
          ...(state.nationalTeams || {}),
          [code]: {
            ...ntRecord,
            formation: nextTactics.formation,
            tactics: nextTactics
          }
        }
      : state.nationalTeams
  };
}

export function updateFifaRankingsAfterMatch(
  rankings: FIFAWorldRankingEntry[],
  homeCode: string,
  awayCode: string,
  homeScore: number,
  awayScore: number,
  compType: string,
  date: string
): FIFAWorldRankingEntry[] {
  const list = rankings.map(r => ({ ...r, previousRank: r.rank }));
  const hEntry = list.find(r => r.nationCode === homeCode);
  const aEntry = list.find(r => r.nationCode === awayCode);
  if (!hEntry || !aEntry) return list;

  // Authentic FIFA Elo-style importance weight I
  const weight =
    compType === 'world_cup'
      ? 55
      : compType === 'continental_cup'
        ? 40
        : compType === 'world_cup_qualifiers' || compType === 'continental_qualifiers'
          ? 25
          : compType === 'nations_league'
            ? 20
            : 10;

  const diff = hEntry.points - aEntry.points;
  const weHome = 1 / (Math.pow(10, -diff / 600) + 1);
  const wHome = homeScore > awayScore ? 1 : homeScore === awayScore ? 0.5 : 0;
  const wAway = 1 - wHome;

  const gdBonus = Math.abs(homeScore - awayScore) >= 3 ? 1.25 : Math.abs(homeScore - awayScore) === 2 ? 1.12 : 1.0;
  const deltaHome = Math.round(weight * gdBonus * (wHome - weHome) * 10) / 10;
  const deltaAway = Math.round(weight * gdBonus * (wAway - (1 - weHome)) * 10) / 10;

  hEntry.points = Math.max(850, Math.round((hEntry.points + deltaHome) * 10) / 10);
  aEntry.points = Math.max(850, Math.round((aEntry.points + deltaAway) * 10) / 10);
  hEntry.matchesPlayed += 1;
  aEntry.matchesPlayed += 1;

  const hRes: 'W' | 'D' | 'L' = homeScore > awayScore ? 'W' : homeScore === awayScore ? 'D' : 'L';
  const aRes: 'W' | 'D' | 'L' = awayScore > homeScore ? 'W' : awayScore === homeScore ? 'D' : 'L';
  hEntry.recentForm = [...hEntry.recentForm, hRes].slice(-5);
  aEntry.recentForm = [...aEntry.recentForm, aRes].slice(-5);

  list.sort((a, b) => b.points - a.points);
  list.forEach((entry, idx) => {
    entry.rank = idx + 1;
    entry.rankDelta = entry.previousRank - entry.rank;
    if (entry.nationCode === homeCode || entry.nationCode === awayCode) {
      entry.history = [...entry.history, { date, rank: entry.rank, points: entry.points }].slice(-20);
    }
  });

  return list;
}

export interface BatchFifaMatchInput {
  homeNationCode: string;
  awayNationCode: string;
  homeScore: number;
  awayScore: number;
  compType: string;
}

function getFifaCompWeight(compType: string): number {
  if (compType === 'world_cup') return 55;
  if (compType === 'continental_cup') return 40;
  if (compType === 'world_cup_qualifiers' || compType === 'continental_qualifiers') return 25;
  if (compType === 'nations_league') return 20;
  return 10;
}

export function recalculateFifaRankingsBatch(
  rankings: FIFAWorldRankingEntry[],
  matches: BatchFifaMatchInput[],
  updateDate: string
): { rankings: FIFAWorldRankingEntry[]; updatedNationCodes: string[] } {
  const list: FIFAWorldRankingEntry[] = rankings.map(r => ({
    ...r,
    previousRank: r.rank,
    previousPoints: r.points,
    pointDelta: 0,
    rankDelta: 0
  }));

  if (!matches || matches.length === 0) {
    return { rankings: list, updatedNationCodes: [] };
  }

  const byCode = new Map<string, FIFAWorldRankingEntry>();
  const snapshotPts = new Map<string, number>();
  const accumDelta = new Map<string, number>();
  const records = new Map<string, { w: number; d: number; l: number; forms: ('W' | 'D' | 'L')[] }>();

  list.forEach(entry => {
    byCode.set(entry.nationCode, entry);
    snapshotPts.set(entry.nationCode, entry.points);
    accumDelta.set(entry.nationCode, 0);
  });

  for (const m of matches) {
    const hEntry = byCode.get(m.homeNationCode);
    const aEntry = byCode.get(m.awayNationCode);
    if (!hEntry || !aEntry) continue;

    const weight = getFifaCompWeight(m.compType);
    const hPtsSnap = snapshotPts.get(m.homeNationCode) ?? hEntry.points;
    const aPtsSnap = snapshotPts.get(m.awayNationCode) ?? aEntry.points;
    const diff = hPtsSnap - aPtsSnap;
    const weHome = 1 / (Math.pow(10, -diff / 600) + 1);
    const wHome = m.homeScore > m.awayScore ? 1 : m.homeScore === m.awayScore ? 0.5 : 0;
    const wAway = 1 - wHome;
    const gdBonus = Math.abs(m.homeScore - m.awayScore) >= 3 ? 1.25 : Math.abs(m.homeScore - m.awayScore) === 2 ? 1.12 : 1.0;

    const deltaHome = Math.round(weight * gdBonus * (wHome - weHome) * 10) / 10;
    const deltaAway = Math.round(weight * gdBonus * (wAway - (1 - weHome)) * 10) / 10;

    accumDelta.set(m.homeNationCode, (accumDelta.get(m.homeNationCode) || 0) + deltaHome);
    accumDelta.set(m.awayNationCode, (accumDelta.get(m.awayNationCode) || 0) + deltaAway);

    const hRec = records.get(m.homeNationCode) || { w: 0, d: 0, l: 0, forms: [] };
    const aRec = records.get(m.awayNationCode) || { w: 0, d: 0, l: 0, forms: [] };
    const hRes: 'W' | 'D' | 'L' = m.homeScore > m.awayScore ? 'W' : m.homeScore === m.awayScore ? 'D' : 'L';
    const aRes: 'W' | 'D' | 'L' = m.awayScore > m.homeScore ? 'W' : m.awayScore === m.homeScore ? 'D' : 'L';
    if (hRes === 'W') hRec.w += 1;
    else if (hRes === 'D') hRec.d += 1;
    else hRec.l += 1;
    hRec.forms.push(hRes);
    if (aRes === 'W') aRec.w += 1;
    else if (aRes === 'D') aRec.d += 1;
    else aRec.l += 1;
    aRec.forms.push(aRes);

    records.set(m.homeNationCode, hRec);
    records.set(m.awayNationCode, aRec);
  }

  const updatedNationCodes = Array.from(records.keys());
  const updatedSet = new Set(updatedNationCodes);

  list.forEach(entry => {
    const rec = records.get(entry.nationCode);
    if (!rec) {
      // Played 0 matches in this window: strictly 0 pointDelta
      entry.pointDelta = 0;
      entry.lastWindowRecord = undefined;
      return;
    }
    const rawDelta = Math.round((accumDelta.get(entry.nationCode) || 0) * 10) / 10;
    const nextPoints = Math.max(850, Math.round((entry.points + rawDelta) * 10) / 10);
    entry.pointDelta = Math.round((nextPoints - (entry.previousPoints ?? entry.points)) * 10) / 10;
    entry.points = nextPoints;
    entry.matchesPlayed += rec.forms.length;
    entry.recentForm = [...entry.recentForm, ...rec.forms].slice(-5);
    entry.lastWindowRecord = { wins: rec.w, draws: rec.d, losses: rec.l, matches: rec.forms.length };
    entry.lastUpdatedDate = updateDate;
  });

  list.sort((a, b) => b.points - a.points);
  list.forEach((entry, idx) => {
    entry.rank = idx + 1;
    entry.rankDelta = (entry.previousRank ?? entry.rank) - entry.rank;
    if (updatedSet.has(entry.nationCode)) {
      entry.history = [...entry.history, { date: updateDate, rank: entry.rank, points: entry.points }].slice(-20);
    }
  });

  return { rankings: list, updatedNationCodes };
}

export function processCompletedInternationalWindows(
  inputState: GameWorldState,
  currentDate: string
): GameWorldState {
  let state = ensureNationalWorldState(inputState);
  const windows = state.internationalWindows || [];
  const processedSet = new Set(state.processedInternationalWindowIds || []);

  const dueWindows = windows.filter(w => currentDate > w.endDate && !processedSet.has(w.id));
  if (dueWindows.length === 0) return state;

  let nextFixtures = [...(state.nationalFixtures || [])];
  let nextRankings = [...(state.fifaRankings || [])];
  let nextNews = [...state.news];
  const nextProcessedIds = [...(state.processedInternationalWindowIds || [])];
  const rankLookup = new Map(nextRankings.map(r => [r.nationCode, r]));

  for (const win of dueWindows) {
    // Settle any unfinished scheduled fixtures inside the closing window deterministically
    nextFixtures = nextFixtures.map(f => {
      if (f.status !== 'upcoming') return f;
      if (f.date < win.startDate || f.date > win.endDate) return f;
      const hPts = rankLookup.get(f.homeNationCode || '')?.points ?? 1400;
      const aPts = rankLookup.get(f.awayNationCode || '')?.points ?? 1400;
      const diff = hPts - aPts;
      let seedVal = 17;
      for (let i = 0; i < f.id.length; i++) {
        seedVal = (seedVal * 31 + f.id.charCodeAt(i)) % 100000;
      }
      const r1 = ((seedVal % 97) / 97);
      const r2 = (((seedVal * 7) % 89) / 89);
      const homeBase = diff > 120 ? 1.8 : diff > 40 ? 1.4 : diff < -120 ? 0.7 : 1.1;
      const awayBase = diff < -120 ? 1.7 : diff < -40 ? 1.3 : diff > 120 ? 0.6 : 1.0;
      const homeScore = Math.max(0, Math.min(5, Math.round(homeBase + (r1 - 0.35) * 1.8)));
      const awayScore = Math.max(0, Math.min(5, Math.round(awayBase + (r2 - 0.35) * 1.6)));
      return {
        ...f,
        status: 'finished' as const,
        homeScore,
        awayScore
      };
    });

    const batchInputs: BatchFifaMatchInput[] = [];
    nextFixtures.forEach(f => {
      if (f.status === 'finished' && f.date >= win.startDate && f.date <= win.endDate && f.homeNationCode && f.awayNationCode) {
        batchInputs.push({
          homeNationCode: f.homeNationCode,
          awayNationCode: f.awayNationCode,
          homeScore: f.homeScore ?? 0,
          awayScore: f.awayScore ?? 0,
          compType: f.competition || 'international_friendly'
        });
      }
    });

    const nc = state.nationalCompetitions;
    if (nc) {
      [
        ...Object.values(nc.worldCups || {}),
        ...Object.values(nc.continentalCups || {}),
        ...Object.values(nc.qualifiers || {})
      ].forEach(comp => {
        if (!comp) return;
        (comp.matches || []).forEach(m => {
          if (m.status === 'finished' && m.date >= win.startDate && m.date <= win.endDate) {
            batchInputs.push({
              homeNationCode: m.homeNationCode,
              awayNationCode: m.awayNationCode,
              homeScore: m.homeScore ?? 0,
              awayScore: m.awayScore ?? 0,
              compType: comp.type
            });
          }
        });
      });
    }

    if (batchInputs.length > 0) {
      const batchRes = recalculateFifaRankingsBatch(nextRankings, batchInputs, win.endDate);
      nextRankings = batchRes.rankings;

      const userCode = state.nationalManager?.status === 'active' ? state.nationalManager.activeNationCode : undefined;
      const userEntry = userCode ? nextRankings.find(r => r.nationCode === userCode) : undefined;
      const top3 = nextRankings.slice(0, 3).map(r => `${r.flag} ${r.nationName}(${r.points.toFixed(1)})`).join(' / ');

      nextNews = [
        {
          id: `news_fifa_batch_${win.id}`,
          date: currentDate,
          headline: `【FIFAランキング一括更新】${win.label}終了・全${batchRes.updatedNationCodes.length}ヶ国のポイント反映`,
          body: `${win.label}（${win.startDate}〜${win.endDate}）の全国際試合結果を集計し、FIFA世界ランキングが一括更新されました。上位3ヶ国: ${top3}${userEntry ? ` ／ 指揮中の${userEntry.nationName}は #${userEntry.rank}（${userEntry.pointDelta && userEntry.pointDelta >= 0 ? '+' : ''}${(userEntry.pointDelta ?? 0).toFixed(1)}pt）` : ''}`,
          category: 'board' as const,
          importance: 'medium' as const
        },
        ...nextNews
      ];
    }

    nextProcessedIds.push(win.id);
    processedSet.add(win.id);
  }

  return {
    ...state,
    nationalFixtures: nextFixtures,
    fifaRankings: nextRankings,
    news: nextNews,
    processedInternationalWindowIds: nextProcessedIds
  };
}

export function answerNationalInterview(
  state: GameWorldState,
  interviewId: string,
  choiceId: string
): GameWorldState {
  const interviews = state.nationalInterviews || [];
  const iv = interviews.find(i => i.id === interviewId);
  if (!iv || iv.status === 'answered') return state;

  const choice = iv.choices.find(c => c.id === choiceId);
  if (!choice) return state;

  const nextInterviews = interviews.map(i =>
    i.id === interviewId
      ? { ...i, status: 'answered' as const, chosenLabel: choice.label, answerQuote: choice.quote }
      : i
  );

  const nm = state.nationalManager;
  const nextNm = nm
    ? {
        ...nm,
        boardConfidence: Math.max(10, Math.min(100, nm.boardConfidence + choice.confidenceDelta))
      }
    : nm;

  const nextNews = [
    {
      id: `news_nt_iv_${interviewId}`,
      date: state.currentDate,
      headline: `【代表監督会見】${nm?.nationName || '代表'} ${state.manager.name}監督「${choice.label}」`,
      body: `${iv.mediaSource}の取材に対し、${state.manager.name}監督は「${choice.quote}」と語った。`,
      category: 'board' as const,
      importance: 'medium' as const
    },
    ...state.news
  ];

  return {
    ...state,
    nationalManager: nextNm,
    nationalInterviews: nextInterviews,
    news: nextNews
  };
}

export function buildMatchEntitiesForNationalFixture(
  state: GameWorldState,
  fixture: MatchFixture
): {
  homeClub: Club;
  awayClub: Club;
  homeTactics: TeamTactics;
  awayTactics: TeamTactics;
  mergedPlayers: Record<string, Player>;
  calledUpUserIds: Set<string>;
} {
  const mergedPlayers: Record<string, Player> = { ...state.players };
  const userNationCode = state.nationalManager?.status === 'active' ? state.nationalManager.activeNationCode : undefined;
  const calledUpUserIds = new Set<string>(state.nationalManager?.calledUpPlayerIds || []);

  const resolveSide = (nationCode?: string, fallbackClubId?: string): { club: Club; tactics: TeamTactics } => {
    const code = nationCode || (fallbackClubId?.replace(/^nt_/, '') || 'JPN');
    const seed = getNationSeed(code) || FIFA_NATION_SEEDS[0];
    const ntRecord = state.nationalTeams?.[code];
    const isUserSide = userNationCode === code && state.nationalManager?.status === 'active';

    if (isUserSide && state.nationalManager) {
      const called = state.nationalManager.calledUpPlayerIds.filter(id => mergedPlayers[id]);
      const club = createNationalVirtualClub(seed, called, state.nationalManager.tactics.formation);
      const tactics = state.nationalManager.tactics;
      return { club, tactics };
    }

    if (ntRecord && ntRecord.poolStatus === 'complete' && ntRecord.squadPlayerIds.length >= 18) {
      const pool = (ntRecord.announcedPlayerIds?.length ? ntRecord.announcedPlayerIds : ntRecord.squadPlayerIds).slice(0, 23);
      const club = createNationalVirtualClub(seed, pool, ntRecord.formation);
      const tactics = ntRecord.tactics || getDefaultTacticsForClub(club, mergedPlayers);
      return { club, tactics };
    }

    const existingReal = (ntRecord?.squadPlayerIds || []).map(id => mergedPlayers[id]).filter(Boolean);
    const transient = buildTransientOpponentNationalSquad(seed, existingReal);
    Object.entries(transient.players).forEach(([pid, pObj]) => {
      if (!mergedPlayers[pid]) mergedPlayers[pid] = pObj;
    });
    return { club: transient.club, tactics: transient.tactics };
  };

  const home = resolveSide(fixture.homeNationCode, fixture.homeClubId);
  const away = resolveSide(fixture.awayNationCode, fixture.awayClubId);

  return {
    homeClub: home.club,
    awayClub: away.club,
    homeTactics: home.tactics,
    awayTactics: away.tactics,
    mergedPlayers,
    calledUpUserIds
  };
}

