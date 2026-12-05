import {
  Club,
  FIFAWorldRankingEntry,
  FormationName,
  GameWorldState,
  InternationalMatchWindow,
  MatchFixture,
  NationalFriendlyInvitation,
  NationalInterviewRequest,
  NationalTeamManagerState,
  NationalTeamOffer,
  NationalTeamRecord,
  Player,
  PlayerCondition,
  Position,
  SmartphoneNewsComment,
  TeamTactics
} from '../types/game';
import { isPlayerSuspendedForCompetition } from './matchEngine';
import { isType2PlayerUnavailableOnDate } from './scoutEngine';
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

function addIsoDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split('T')[0];
}

function seededNationNoise(seedStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function getInternationalMatchWindowsForSeason(seasonStartYear: number): InternationalMatchWindow[] {
  const nextYear = seasonStartYear + 1;
  const isWorldCupYear = nextYear >= 2030 && (nextYear - 2030) % 4 === 0;
  const isEuroCopaYear = nextYear >= 2028 && (nextYear - 2028) % 4 === 0;
  const isAsianAfconGoldYear = nextYear % 2 === 1;

  // Authentic 2026+ FIFA International Match Calendar:
  // Sep 21 - Oct 6 (max 4), Nov 9 - Nov 17 (max 2), Mar 23 - Mar 31 (max 2), Jun 1 - Jun 9 (max 2; extended to Jul 19 only for major Summer Tournaments)
  const isMajorSummerTournament = isWorldCupYear || isEuroCopaYear;
  const juneStartDate = isMajorSummerTournament ? `${nextYear}-06-07` : `${nextYear}-06-01`;
  const juneEndDate = isMajorSummerTournament ? `${nextYear}-07-19` : `${nextYear}-06-09`;
  const juneMaxSquad: 23 | 26 = isMajorSummerTournament ? 26 : 23;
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
      startDate: `${seasonStartYear}-09-21`,
      endDate: `${seasonStartYear}-10-06`,
      matchDates: [
        `${seasonStartYear}-09-24`,
        `${seasonStartYear}-09-28`,
        `${seasonStartYear}-10-02`,
        `${seasonStartYear}-10-05`
      ],
      purpose: 'nations_league',
      maxSquadSize: 23,
      announcementDeadline: `${seasonStartYear}-09-18`
    },
    {
      id: `win_${seasonStartYear}_nov`,
      label: `${seasonStartYear}年11月 国際Aマッチウィーク`,
      seasonId: `${seasonStartYear}/${String(nextYear).slice(2)}`,
      startDate: `${seasonStartYear}-11-09`,
      endDate: `${seasonStartYear}-11-17`,
      matchDates: [`${seasonStartYear}-11-12`, `${seasonStartYear}-11-16`],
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
      announcementDeadline: `${nextYear}-03-20`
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
        : [`${nextYear}-06-04`, `${nextYear}-06-08`],
      purpose: junePurpose,
      maxSquadSize: juneMaxSquad,
      announcementDeadline: isMajorSummerTournament ? `${nextYear}-06-03` : `${nextYear}-05-29`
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
  const byId = new Map<string, InternationalMatchWindow>();
  (existing || []).forEach(w => {
    byId.set(w.id, w);
  });
  for (const yr of [seasonStart - 1, seasonStart, seasonStart + 1]) {
    for (const w of getInternationalMatchWindowsForSeason(yr)) {
      const prev = byId.get(w.id);
      if (!prev) {
        byId.set(w.id, w);
      } else if (prev.endDate >= dateStr && (prev.startDate !== w.startDate || prev.endDate !== w.endDate)) {
        byId.set(w.id, w);
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.startDate.localeCompare(b.startDate));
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
    processedInternationalWindowIds: state.processedInternationalWindowIds || [],
    processedFifaMatchIds: state.processedFifaMatchIds || [],
    nationalFriendlyInvitations: state.nationalFriendlyInvitations || []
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
  const cooldownMap = synced.declinedNationalOffers || {};

  // ONLY allow complete-pool playable nations!
  const baseEligible = Object.values(synced.nationalTeams || {}).filter(nt => {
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

  // Prefer nations NOT on decline/resignation cooldown; only fall back if every single nation is cooling down
  const nonCooldownNations = baseEligible.filter(nt => {
    const until = cooldownMap[nt.code];
    return !until || currentDate >= until;
  });
  const eligibleNations = nonCooldownNations.length > 0 ? nonCooldownNations : baseEligible;

  if (eligibleNations.length === 0) {
    return {
      ...synced,
      lastNationalOfferEvalDate: currentDate
    };
  }

  // Diverse federation & vacancy-weighted selection (prevents locking onto the same 2 nations)
  const targetRep = Math.min(92, Math.max(70, achievementScore - 4));
  const evalCycleSeed = `${currentDate}_${mgr.matchesManaged}_${totalTrophies}_${(synced.nationalOffers || []).length}`;
  const scoredNations = eligibleNations.map(nt => {
    const repDiff = Math.abs(nt.reputation - targetRep);
    const fitScore = Math.max(0, 28 - repDiff * 1.4);
    const rankNum = rankingsByCode.get(nt.code)?.rank || 35;
    const vacancyBonus = nt.reputation >= 85 ? (totalTrophies >= 2 ? 12 : 4) : nt.reputation >= 78 ? 9 : 7;
    const varietyNoise = seededNationNoise(`${nt.code}_${evalCycleSeed}`) * 24;
    const rankSpread = rankNum <= 12 ? 4 : rankNum <= 30 ? 6 : 5;
    return {
      nt,
      score: fitScore + vacancyBonus + rankSpread + varietyNoise
    };
  });
  scoredNations.sort((a, b) => b.score - a.score);

  const picked: typeof eligibleNations = [];
  const usedConfeds = new Set<string>();
  for (const item of scoredNations) {
    if (picked.length >= 2) break;
    // Pick first highest scorer, then prefer a second nation from a different confederation if possible
    if (picked.length === 0 || !usedConfeds.has(item.nt.confederation)) {
      picked.push(item.nt);
      usedConfeds.add(item.nt.confederation);
    }
  }
  if (picked.length < 2) {
    for (const item of scoredNations) {
      if (picked.length >= 2) break;
      if (!picked.some(p => p.code === item.nt.code)) {
        picked.push(item.nt);
      }
    }
  }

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

export function getWindowMaxMatches(windowId: string, purpose?: InternationalMatchWindow['purpose']): number {
  if (purpose === 'world_cup' || purpose === 'continental_cup') return 6;
  if (windowId.includes('_sep')) return 4;
  return 2;
}

export function buildScheduledNationalFixturesForNation(
  state: GameWorldState,
  nationCode: string
): MatchFixture[] {
  const existingFixtures = [...(state.nationalFixtures || [])];
  const existingKeys = new Set(existingFixtures.map(f => `${f.date}_${f.homeNationCode}_${f.awayNationCode}`));
  const currentDate = state.currentDate || '2026-07-01';
  const windows = (state.internationalWindows || []).filter(w => w.endDate >= currentDate);
  const rankings = state.fifaRankings || [];
  const nationSeed = getNationSeed(nationCode);
  const nationRecord = state.nationalTeams?.[nationCode];
  if (!nationSeed || !nationRecord) return existingFixtures;

  const added: MatchFixture[] = [];
  const otherNations = FIFA_NATION_SEEDS.filter(n => n.code !== nationCode);

  for (const win of windows.slice(0, 6)) {
    // Keep designated friendly slots open for incoming friendly invitations ("対戦国申し込み")!
    // Official qualification / Nations League windows populate competitive matchdays while leaving open friendly slots.
    const officialDatesLimit =
      win.purpose === 'friendly'
        ? 0
        : win.id.includes('_sep')
          ? Math.min(3, Math.max(2, win.matchDates.length - 1))
          : Math.min(1, win.matchDates.length);

    win.matchDates.slice(0, officialDatesLimit).forEach((mDate, mIdx) => {
      if (mDate < currentDate) return;
      const alreadyOnDate = existingFixtures.some(
        f => f.date === mDate && (f.homeNationCode === nationCode || f.awayNationCode === nationCode)
      );
      if (alreadyOnDate) return;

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
        competition: win.purpose === 'friendly' ? 'international_friendly' : win.purpose,
        competitionName: `${compLabel} (${oppRank ? `FIFA #${oppRank.rank}` : opp.confederation})`,
        date: mDate,
        homeClubId: `nt_${homeCode}`,
        awayClubId: `nt_${awayCode}`,
        homeClubName: isHome ? `${nationSeed.flag} ${nationSeed.name}代表` : `${opp.flag} ${opp.name}代表`,
        awayClubName: isHome ? `${opp.flag} ${opp.name}代表` : `${nationSeed.flag} ${nationSeed.name}代表`,
        status: 'upcoming',
        isUserMatch: true,
        isNationalTeamMatch: true,
        isOfficialAInternational: true,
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
  nextState = generateNationalFriendlyInvitations(nextState, { forceGenerate: true });

  return {
    state: nextState,
    success: true,
    message: `${offer.flag} ${offer.nationName}代表監督に就任しました（${mode === 'sole' ? '代表専念' : 'クラブ兼任'}）。`
  };
}

export function declineNationalTeamOffer(state: GameWorldState, offerId: string): GameWorldState {
  const targetOffer = (state.nationalOffers || []).find(o => o.id === offerId);
  const nextCooldowns = { ...(state.declinedNationalOffers || {}) };
  if (targetOffer?.nationCode && state.currentDate) {
    nextCooldowns[targetOffer.nationCode] = addIsoDays(state.currentDate, 180);
  }
  return {
    ...state,
    declinedNationalOffers: nextCooldowns,
    nationalOffers: (state.nationalOffers || []).map(o =>
      o.id === offerId ? { ...o, status: 'declined' as const } : o
    )
  };
}

export function resignNationalTeamManager(state: GameWorldState): GameWorldState {
  if (!state.nationalManager) return state;
  const active = state.nationalManager;
  const nextCooldowns = { ...(state.declinedNationalOffers || {}) };
  if (active.activeNationCode && state.currentDate) {
    nextCooldowns[active.activeNationCode] = addIsoDays(state.currentDate, 180);
  }
  return {
    ...state,
    declinedNationalOffers: nextCooldowns,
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

export type CallUpEligibilityStatus =
  | 'callable'
  | 'conditional_return'
  | 'injured'
  | 'suspended'
  | 'club_unavailable'
  | 'retired'
  | 'ineligible';

export interface NationalCallUpEligibilityResult {
  canCallUp: boolean;
  status: CallUpEligibilityStatus;
  reason?: string;
  returnDate?: string;
  windowStartDate?: string;
}

export function getNextOrActiveInternationalWindow(
  state: GameWorldState,
  date: string = state.currentDate
): InternationalMatchWindow | undefined {
  const active = getActiveInternationalWindow(state, date);
  if (active) return active;
  return (state.internationalWindows || [])
    .filter(w => w.endDate >= date)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
}

export function evaluateNationalCallUpEligibility(
  state: GameWorldState,
  player: Player | undefined,
  targetWindow?: InternationalMatchWindow
): NationalCallUpEligibilityResult {
  if (!player || player.isRetired) {
    return { canCallUp: false, status: 'retired', reason: '現役引退済みのため招集できません。' };
  }

  const currentDate = state.currentDate || '2026-07-01';
  const win = targetWindow || getNextOrActiveInternationalWindow(state, currentDate);
  const windowStartDate = win?.startDate || currentDate;
  const effectiveCheckDate = currentDate > windowStartDate ? currentDate : windowStartDate;

  const activeNation = state.nationalManager?.status === 'active' ? state.nationalManager.activeNationCode : undefined;
  if (activeNation) {
    const ntRecord = state.nationalTeams?.[activeNation];
    const inPool = ntRecord?.squadPlayerIds?.includes(player.id);
    if (!inPool && player.nationalTeamLockedCode && player.nationalTeamLockedCode !== activeNation) {
      return { canCallUp: false, status: 'ineligible', reason: '他国代表に確定しているため招集できません。' };
    }
  }

  const isInjured = Boolean(player.injury?.isInjured || player.injuryStatus === 'INJURED');
  const returnDate = player.injury?.returnDate || player.injuryReturnDate;
  if (isInjured) {
    if (!returnDate || returnDate > effectiveCheckDate) {
      return {
        canCallUp: false,
        status: 'injured',
        returnDate,
        windowStartDate,
        reason: returnDate
          ? `${player.name}は負傷中（復帰予定: ${returnDate} / 活動開始: ${effectiveCheckDate}）のため招集できません。`
          : `${player.name}は負傷中のため招集できません。`
      };
    }
    // Recovering before the international window begins
    return {
      canCallUp: true,
      status: 'conditional_return',
      returnDate,
      windowStartDate,
      reason: `条件付き招集可（活動前復帰予定: ${returnDate}）`
    };
  }

  const suspCheck = isPlayerSuspendedForCompetition(player, 'world_cup');
  const hasGlobalOrNtSusp =
    suspCheck.isSuspended &&
    (!suspCheck.category || suspCheck.category === 'national_team');
  if (hasGlobalOrNtSusp) {
    return {
      canCallUp: false,
      status: 'suspended',
      windowStartDate,
      reason: `${player.name}は国際試合出場停止中（残${suspCheck.matchesRemaining}試合）のため招集できません。`
    };
  }

  // Real club constraints (e.g. Type-2 youth high school official exam / tournament date conflict)
  if (player.isType2Registered) {
    const checkDates = win?.matchDates?.length ? win.matchDates : [effectiveCheckDate];
    if (checkDates.some(d => isType2PlayerUnavailableOnDate(player, d))) {
      return {
        canCallUp: false,
        status: 'club_unavailable',
        windowStartDate,
        reason: `${player.name}はクラブ・学業公式日程の都合により招集できません。`
      };
    }
  }

  return { canCallUp: true, status: 'callable', windowStartDate };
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
  const player = state.players[playerId];

  if (nm.isSquadAnnounced) {
    // After official announcement: ONLY allow replacing injured / suspended / retired / club-unavailable players
    if (existsIdx !== -1) {
      const elig = evaluateNationalCallUpEligibility(state, player);
      const canDrop = !player || !elig.canCallUp;
      if (!canDrop) {
        return { state, error: '代表メンバー発表済みのため、負傷・出場停止・引退選手の代替入替以外は変更できません。' };
      }
      current.splice(existsIdx, 1);
    } else {
      const elig = evaluateNationalCallUpEligibility(state, player);
      if (!elig.canCallUp) {
        return { state, error: elig.reason || '現在の状態では代表招集できません。' };
      }
      if (current.length >= maxSize) {
        return { state, error: `招集枠上限（${maxSize}名）に達しています。負傷者の代替枠として入れ替えてください。` };
      }
      current.push(playerId);
    }
  } else {
    if (existsIdx !== -1) {
      current.splice(existsIdx, 1);
    } else {
      const elig = evaluateNationalCallUpEligibility(state, player);
      if (!elig.canCallUp) {
        return { state, error: elig.reason || '現在の状態では代表招集できません。' };
      }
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

export type GranularNationalPositionFilter =
  | 'ALL'
  | 'GK'
  | 'CB'
  | 'RSB'
  | 'LSB'
  | 'DMF'
  | 'CMF'
  | 'OMF'
  | 'RMF'
  | 'LMF'
  | 'RWG'
  | 'LWG'
  | 'ST'
  | 'CF';

export type LeagueRegionFilter =
  | 'ALL'
  | 'j_league'
  | 'non_j_league'
  | 'europe'
  | 'asia'
  | 'south_america'
  | 'north_america'
  | 'other';

export interface NationalCallUpSearchFilters {
  playerQuery?: string;
  clubQuery?: string;
  clubId?: string;
  league?: string;
  region?: LeagueRegionFilter;
  agePreset?: 'ALL' | 'u20' | '20_24' | '25_29' | '30_plus' | 'custom';
  minAge?: number;
  maxAge?: number;
  position?: GranularNationalPositionFilter;
  positions?: GranularNationalPositionFilter[];
  includeAltPositions?: boolean;
  availability?: 'ALL' | 'callable' | 'injured' | 'suspended' | 'club_unavailable';
  minOvr?: number;
  minPotential?: number;
  condition?: 'ALL' | PlayerCondition;
  minStamina?: number;
  sortBy?: 'ovr' | 'potential' | 'age' | 'club' | 'caps';
}

const GRANULAR_POS_MAP: Record<Exclude<GranularNationalPositionFilter, 'ALL'>, Position[]> = {
  GK: ['GK'],
  CB: ['CB'],
  RSB: ['RB', 'RWB'],
  LSB: ['LB', 'LWB'],
  DMF: ['CDM'],
  CMF: ['CM'],
  OMF: ['CAM'],
  RMF: ['RM'],
  LMF: ['LM'],
  RWG: ['RW'],
  LWG: ['LW'],
  ST: ['ST'],
  CF: ['CF']
};

const EUROPEAN_LEAGUE_KEYS = new Set([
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
  'eredivisie',
  'primeira-liga',
  'super-lig',
  'pro-league'
]);

const J_LEAGUE_KEYS = new Set(['j1-league', 'j2-league', 'j3-league']);

const CLUB_SEARCH_ALIASES: Record<string, string[]> = {
  'vissel-kobe': ['ヴィッセル神戸', '神戸', 'kobe', 'vissel'],
  'sanfrecce-hiroshima': ['サンフレッチェ広島', '広島', 'hiroshima', 'sanfrecce'],
  'fc-machida-zelvia': ['fc町田ゼルビア', '町田', 'machida', 'zelvia'],
  'urawa-reds': ['浦和レッズ', '浦和', 'urawa', 'reds'],
  'kashima-antlers': ['鹿島アントラーズ', '鹿島', 'kashima', 'antlers'],
  'kawasaki-frontale': ['川崎フロンターレ', '川崎', 'kawasaki', 'frontale'],
  'yokohama-f-marinos': ['横浜f・マリノス', '横浜fm', 'marinos', 'yokohama'],
  'fc-tokyo': ['fc東京', '東京', 'tokyo'],
  'tokyo-verdy': ['東京ヴェルディ', 'ヴェルディ', 'verdy'],
  'cerezo-osaka': ['セレッソ大阪', 'セレッソ', 'cerezo', 'osaka'],
  'gamba-osaka': ['ガンバ大阪', 'ガンバ', 'gamba', 'osaka'],
  'nagoya-grampus': ['名古屋グランパス', '名古屋', 'nagoya', 'grampus'],
  'kashiwa-reysol': ['柏レイソル', '柏', 'kashiwa', 'reysol'],
  'avispa-fukuoka': ['アビスパ福岡', '福岡', 'fukuoka', 'avispa'],
  'real-madrid': ['レアル・マドリード', 'レアルマドリード', 'real madrid', 'real'],
  'barcelona': ['バルセロナ', 'fc barcelona', 'barca'],
  'atletico-madrid': ['アトレティコ', 'atletico', 'atlético'],
  'real-sociedad': ['レアル・ソシエダ', 'ソシエダ', 'sociedad'],
  'arsenal': ['アーセナル', 'arsenal'],
  'liverpool': ['リヴァプール', 'リバプール', 'liverpool'],
  'manchester-city': ['マンチェスター・シティ', 'マンチェスターシティ', 'man city', 'manchester city'],
  'manchester-united': ['マンチェスター・ユナイテッド', 'man united', 'manchester united'],
  'brighton': ['ブライトン', 'brighton'],
  'bayern': ['バイエルン', 'bayern'],
  'dortmund': ['ドルトムント', 'dortmund'],
  'psg': ['パリ・サンジェルマン', 'パリsg', 'paris saint-germain', 'psg'],
  'inter': ['インテル', 'inter'],
  'ac-milan': ['acミラン', 'ミラン', 'milan'],
  'juventus': ['ユヴェントス', 'ユベントス', 'juventus'],
  'feyenoord': ['フェイエノールト', 'feyenoord'],
  'ajax': ['アヤックス', 'ajax'],
  'psv': ['psv', 'アイントホーフェン'],
  'sporting-cp': ['スポルティング', 'sporting'],
  'benfica': ['ベンフィカ', 'benfica'],
  'porto': ['ポルト', 'porto']
};

function normalizeSearchToken(val: string): string {
  return (val || '')
    .normalize('NFD')
    .replace(/[\u3000-\u303f]/g, ' ')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getBilingualPlayerSearchBlob(p: Player): string {
  const extra = p as Player & { nameEn?: string; nameEs?: string; fullName?: string };
  return normalizeSearchToken(
    [
      p.name,
      extra.nameEn || '',
      extra.nameEs || '',
      extra.fullName || '',
      p.id.replace(/[_-]+/g, ' '),
      p.position
    ].join(' ')
  );
}

function getBilingualClubSearchBlob(club: Club | undefined): string {
  if (!club) return 'free agent フリー 無所属 libre';
  const aliasList = CLUB_SEARCH_ALIASES[club.id] || [];
  return normalizeSearchToken(
    [
      club.name,
      club.shortName || '',
      club.id.replace(/[_-]+/g, ' '),
      club.league,
      club.country || '',
      ...aliasList
    ].join(' ')
  );
}

export function getClubRegionCategory(club: Club | undefined): Exclude<LeagueRegionFilter, 'ALL' | 'non_j_league'> {
  if (!club || club.id === 'free_agent') return 'other';
  if (J_LEAGUE_KEYS.has(club.league)) return 'asia';
  if (EUROPEAN_LEAGUE_KEYS.has(club.league)) return 'europe';
  const c = (club.country || '').toLowerCase();
  if (['日本', 'japan', '韓国', 'korea', '中国', 'china', 'オーストラリア', 'australia', 'サウジアラビア'].some(k => c.includes(k))) {
    return 'asia';
  }
  if (['ブラジル', 'アルゼンチン', 'ウルグアイ', 'コロンビア', 'チリ', 'brazil', 'argentina'].some(k => c.includes(k))) {
    return 'south_america';
  }
  if (['アメリカ', 'メキシコ', 'カナダ', 'usa', 'mexico', 'canada'].some(k => c.includes(k))) {
    return 'north_america';
  }
  return 'other';
}

export function filterNationalCallUpCandidates(
  state: GameWorldState,
  poolPlayers: Player[],
  filters: NationalCallUpSearchFilters
): Player[] {
  const pQuery = normalizeSearchToken(filters.playerQuery || '');
  const cQuery = normalizeSearchToken(filters.clubQuery || '');
  const selectedPositions: GranularNationalPositionFilter[] =
    filters.positions && filters.positions.length > 0
      ? filters.positions.filter(pos => pos !== 'ALL')
      : filters.position && filters.position !== 'ALL'
        ? [filters.position]
        : [];

  let minAge = filters.minAge;
  let maxAge = filters.maxAge;
  if (filters.agePreset === 'u20') {
    minAge = 15;
    maxAge = 19;
  } else if (filters.agePreset === '20_24') {
    minAge = 20;
    maxAge = 24;
  } else if (filters.agePreset === '25_29') {
    minAge = 25;
    maxAge = 29;
  } else if (filters.agePreset === '30_plus') {
    minAge = 30;
    maxAge = 99;
  }

  const filtered = poolPlayers.filter(p => {
    if (!p) return false;

    if (pQuery) {
      const pTokens = pQuery.split(/\s+/).filter(Boolean);
      const pBlob = getBilingualPlayerSearchBlob(p);
      if (!pTokens.every(tok => pBlob.includes(tok))) return false;
    }

    const club = state.clubs?.[p.clubId];
    if (filters.clubId && filters.clubId !== 'ALL') {
      if (filters.clubId === 'free_agent') {
        if (club && p.clubId !== 'free_agent') return false;
      } else if (p.clubId !== filters.clubId) {
        return false;
      }
    }

    if (cQuery) {
      const cTokens = cQuery.split(/\s+/).filter(Boolean);
      const cBlob = getBilingualClubSearchBlob(club);
      if (!cTokens.every(tok => cBlob.includes(tok))) return false;
    }

    if (filters.league && filters.league !== 'ALL') {
      if (filters.league === 'free_agent') {
        if (club && p.clubId !== 'free_agent') return false;
      } else if (club?.league !== filters.league) {
        return false;
      }
    }

    if (filters.region && filters.region !== 'ALL') {
      const isJ = Boolean(club && J_LEAGUE_KEYS.has(club.league));
      if (filters.region === 'j_league' && !isJ) return false;
      if (filters.region === 'non_j_league' && isJ) return false;
      if (['europe', 'asia', 'south_america', 'north_america', 'other'].includes(filters.region)) {
        if (getClubRegionCategory(club) !== filters.region) return false;
      }
    }

    if (minAge !== undefined && Number.isFinite(minAge) && p.age < minAge) return false;
    if (maxAge !== undefined && Number.isFinite(maxAge) && p.age > maxAge) return false;

    if (selectedPositions.length > 0) {
      const allowedPos = new Set<Position>();
      selectedPositions.forEach(gp => {
        if (gp !== 'ALL') {
          (GRANULAR_POS_MAP[gp] || []).forEach(cp => allowedPos.add(cp));
        }
      });
      const matchesPrimary = allowedPos.has(p.position);
      const matchesAlt = Boolean(filters.includeAltPositions && (p.altPositions || []).some(ap => allowedPos.has(ap)));
      if (!matchesPrimary && !matchesAlt) return false;
    }

    if (filters.availability && filters.availability !== 'ALL') {
      const elig = evaluateNationalCallUpEligibility(state, p);
      if (filters.availability === 'callable' && !elig.canCallUp) return false;
      if (filters.availability === 'injured' && elig.status !== 'injured') return false;
      if (filters.availability === 'suspended' && elig.status !== 'suspended') return false;
      if (filters.availability === 'club_unavailable' && elig.status !== 'club_unavailable') return false;
    }

    if (filters.minOvr !== undefined && Number.isFinite(filters.minOvr) && p.ovr < filters.minOvr) return false;
    if (filters.minPotential !== undefined && Number.isFinite(filters.minPotential) && p.potential < filters.minPotential) return false;
    if (filters.condition && filters.condition !== 'ALL' && p.condition !== filters.condition) return false;
    const staminaVal = p.currentMatchStamina ?? Math.max(0, 100 - (p.fatigue || 0));
    if (filters.minStamina !== undefined && Number.isFinite(filters.minStamina) && staminaVal < filters.minStamina) return false;

    return true;
  });

  const sortMode = filters.sortBy || 'ovr';
  return [...filtered].sort((a, b) => {
    if (sortMode === 'potential') return b.potential - a.potential || b.ovr - a.ovr;
    if (sortMode === 'age') return a.age - b.age || b.ovr - a.ovr;
    if (sortMode === 'caps') return (b.nationalCaps || 0) - (a.nationalCaps || 0) || b.ovr - a.ovr;
    if (sortMode === 'club') {
      const ca = state.clubs?.[a.clubId]?.name || 'ZZZ';
      const cb = state.clubs?.[b.clubId]?.name || 'ZZZ';
      return ca.localeCompare(cb) || b.ovr - a.ovr;
    }
    return b.ovr - a.ovr || b.potential - a.potential;
  });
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

export function applyProvisionalFifaPointsForMatch(
  inputState: GameWorldState,
  fixture: MatchFixture
): GameWorldState {
  const state = ensureNationalWorldState(inputState);
  if (!fixture.isNationalTeamMatch || fixture.status !== 'finished') return state;
  const processedFifaIds = state.processedFifaMatchIds || [];
  if (fixture.isFifaPointsApplied || processedFifaIds.includes(fixture.id)) {
    return state;
  }

  const hCode = fixture.homeNationCode || fixture.homeClubId.replace(/^nt_/, '');
  const aCode = fixture.awayNationCode || fixture.awayClubId.replace(/^nt_/, '');
  if (!hCode || !aCode || hCode === aCode) return state;

  const homeScore = fixture.homeScore ?? 0;
  const awayScore = fixture.awayScore ?? 0;
  const matchDate = fixture.date || state.currentDate;

  const list = (state.fifaRankings || []).map(r => {
    const isFreshSnapshot = r.rankingStatus !== 'provisional';
    return {
      ...r,
      previousRank: isFreshSnapshot ? r.rank : (r.previousRank ?? r.rank),
      previousPoints: isFreshSnapshot ? r.points : (r.previousPoints ?? r.points),
      provisionalPointsDelta: isFreshSnapshot ? 0 : (r.provisionalPointsDelta ?? 0)
    };
  });

  const hEntry = list.find(r => r.nationCode === hCode);
  const aEntry = list.find(r => r.nationCode === aCode);
  if (!hEntry || !aEntry) {
    return {
      ...state,
      processedFifaMatchIds: [...processedFifaIds, fixture.id]
    };
  }

  const weight = getFifaCompWeight(fixture.competition || 'international_friendly');
  const diff = hEntry.points - aEntry.points;
  const weHome = 1 / (Math.pow(10, -diff / 600) + 1);
  const wHome = homeScore > awayScore ? 1 : homeScore === awayScore ? 0.5 : 0;
  const wAway = 1 - wHome;
  const gdBonus = Math.abs(homeScore - awayScore) >= 3 ? 1.25 : Math.abs(homeScore - awayScore) === 2 ? 1.12 : 1.0;

  const deltaHome = Math.round(weight * gdBonus * (wHome - weHome) * 10) / 10;
  const deltaAway = Math.round(weight * gdBonus * (wAway - (1 - weHome)) * 10) / 10;

  hEntry.points = Math.max(850, Math.round((hEntry.points + deltaHome) * 10) / 10);
  aEntry.points = Math.max(850, Math.round((aEntry.points + deltaAway) * 10) / 10);
  hEntry.provisionalPointsDelta = Math.round(((hEntry.provisionalPointsDelta || 0) + deltaHome) * 10) / 10;
  aEntry.provisionalPointsDelta = Math.round(((aEntry.provisionalPointsDelta || 0) + deltaAway) * 10) / 10;
  hEntry.pointDelta = Math.round((hEntry.points - (hEntry.previousPoints ?? hEntry.points)) * 10) / 10;
  aEntry.pointDelta = Math.round((aEntry.points - (aEntry.previousPoints ?? aEntry.points)) * 10) / 10;
  hEntry.matchesPlayed += 1;
  aEntry.matchesPlayed += 1;
  hEntry.rankingStatus = 'provisional';
  aEntry.rankingStatus = 'provisional';
  hEntry.lastUpdatedDate = matchDate;
  aEntry.lastUpdatedDate = matchDate;

  const hRes: 'W' | 'D' | 'L' = homeScore > awayScore ? 'W' : homeScore === awayScore ? 'D' : 'L';
  const aRes: 'W' | 'D' | 'L' = awayScore > homeScore ? 'W' : awayScore === homeScore ? 'D' : 'L';
  hEntry.recentForm = [...hEntry.recentForm, hRes].slice(-5);
  aEntry.recentForm = [...aEntry.recentForm, aRes].slice(-5);
  hEntry.lastMatchResultSummary = `${hEntry.flag} ${hCode} ${homeScore}-${awayScore} ${aCode} ${aEntry.flag}`;
  aEntry.lastMatchResultSummary = `${aEntry.flag} ${aCode} ${awayScore}-${homeScore} ${hCode} ${hEntry.flag}`;

  list.sort((a, b) => b.points - a.points);
  list.forEach((entry, idx) => {
    entry.rank = idx + 1;
    entry.rankDelta = (entry.previousRank ?? entry.rank) - entry.rank;
    if (entry.nationCode === hCode || entry.nationCode === aCode) {
      entry.history = [...entry.history, { date: matchDate, rank: entry.rank, points: entry.points }].slice(-20);
    }
  });

  const nextNationalFixtures = (state.nationalFixtures || []).map(f =>
    f.id === fixture.id ? { ...f, isFifaPointsApplied: true } : f
  );

  return {
    ...state,
    fifaRankings: list,
    nationalFixtures: nextNationalFixtures,
    processedFifaMatchIds: [...processedFifaIds, fixture.id]
  };
}

export function processCompletedInternationalWindows(
  inputState: GameWorldState,
  currentDate: string
): GameWorldState {
  const state = ensureNationalWorldState(inputState);
  const windows = state.internationalWindows || [];
  const processedSet = new Set(state.processedInternationalWindowIds || []);

  const dueWindows = windows.filter(w => currentDate > w.endDate && !processedSet.has(w.id));
  if (dueWindows.length === 0) return state;

  let nextFixtures = [...(state.nationalFixtures || [])];
  let nextRankings = (state.fifaRankings || []).map(r => ({ ...r }));
  let nextNews = [...state.news];
  const nextProcessedIds = [...(state.processedInternationalWindowIds || [])];
  const nextProcessedFifaIds = [...(state.processedFifaMatchIds || [])];
  const processedFifaSet = new Set(nextProcessedFifaIds);
  let nextNm = state.nationalManager ? { ...state.nationalManager } : null;
  const nextTeams = { ...(state.nationalTeams || {}) };

  for (const win of dueWindows) {
    const rankLookup = new Map(nextRankings.map(r => [r.nationCode, r]));

    // 1. Settle any remaining scheduled fixtures inside the closing window deterministically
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
      const r1 = (seedVal % 97) / 97;
      const r2 = ((seedVal * 7) % 89) / 89;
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

    // 2. Gather ALL matches in the window for window-record aggregation,
    //    and track which matches were NOT yet applied provisionally to prevent double counting.
    const allWindowMatches: Array<BatchFifaMatchInput & { matchId: string; alreadyApplied: boolean }> = [];
    const seenWinMatchIds = new Set<string>();

    nextFixtures.forEach(f => {
      if (f.status === 'finished' && f.date >= win.startDate && f.date <= win.endDate && f.homeNationCode && f.awayNationCode) {
        const applied = Boolean(f.isFifaPointsApplied || processedFifaSet.has(f.id));
        seenWinMatchIds.add(f.id);
        allWindowMatches.push({
          matchId: f.id,
          alreadyApplied: applied,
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
          const matchKey = m.fixtureId || `nt_comp_${m.id}`;
          if (m.status === 'finished' && m.date >= win.startDate && m.date <= win.endDate && !seenWinMatchIds.has(matchKey)) {
            const applied = processedFifaSet.has(matchKey) || processedFifaSet.has(m.id);
            seenWinMatchIds.add(matchKey);
            allWindowMatches.push({
              matchId: matchKey,
              alreadyApplied: applied,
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

    const windowRecords = new Map<string, { w: number; d: number; l: number; matches: number }>();
    const unappliedMatches: Array<BatchFifaMatchInput & { matchId: string }> = [];

    allWindowMatches.forEach(m => {
      const hRec = windowRecords.get(m.homeNationCode) || { w: 0, d: 0, l: 0, matches: 0 };
      const aRec = windowRecords.get(m.awayNationCode) || { w: 0, d: 0, l: 0, matches: 0 };
      if (m.homeScore > m.awayScore) { hRec.w += 1; aRec.l += 1; }
      else if (m.homeScore < m.awayScore) { aRec.w += 1; hRec.l += 1; }
      else { hRec.d += 1; aRec.d += 1; }
      hRec.matches += 1;
      aRec.matches += 1;
      windowRecords.set(m.homeNationCode, hRec);
      windowRecords.set(m.awayNationCode, aRec);

      if (!m.alreadyApplied) {
        unappliedMatches.push(m);
      }
    });

    // Ensure official anchor points are preserved for nations with provisionally applied matches,
    // and snapshotted cleanly for nations that haven't moved yet.
    const byCode = new Map(nextRankings.map(r => [r.nationCode, r]));
    nextRankings.forEach(entry => {
      if (entry.rankingStatus !== 'provisional') {
        entry.previousRank = entry.rank;
        entry.previousPoints = entry.points;
      }
    });

    // Apply ONLY unapplied matches (zero double-counting!)
    const unappliedDelta = new Map<string, number>();
    const unappliedForms = new Map<string, ('W' | 'D' | 'L')[]>();
    const snapPts = new Map(nextRankings.map(r => [r.nationCode, r.points]));

    unappliedMatches.forEach(m => {
      const hEntry = byCode.get(m.homeNationCode);
      const aEntry = byCode.get(m.awayNationCode);
      if (hEntry && aEntry) {
        const weight = getFifaCompWeight(m.compType);
        const hPtsSnap = snapPts.get(m.homeNationCode) ?? hEntry.points;
        const aPtsSnap = snapPts.get(m.awayNationCode) ?? aEntry.points;
        const diff = hPtsSnap - aPtsSnap;
        const weHome = 1 / (Math.pow(10, -diff / 600) + 1);
        const wHome = m.homeScore > m.awayScore ? 1 : m.homeScore === m.awayScore ? 0.5 : 0;
        const wAway = 1 - wHome;
        const gdBonus = Math.abs(m.homeScore - m.awayScore) >= 3 ? 1.25 : Math.abs(m.homeScore - m.awayScore) === 2 ? 1.12 : 1.0;

        const dH = Math.round(weight * gdBonus * (wHome - weHome) * 10) / 10;
        const dA = Math.round(weight * gdBonus * (wAway - (1 - weHome)) * 10) / 10;
        unappliedDelta.set(m.homeNationCode, (unappliedDelta.get(m.homeNationCode) || 0) + dH);
        unappliedDelta.set(m.awayNationCode, (unappliedDelta.get(m.awayNationCode) || 0) + dA);

        const hRes: 'W' | 'D' | 'L' = m.homeScore > m.awayScore ? 'W' : m.homeScore === m.awayScore ? 'D' : 'L';
        const aRes: 'W' | 'D' | 'L' = m.awayScore > m.homeScore ? 'W' : m.awayScore === m.homeScore ? 'D' : 'L';
        unappliedForms.set(m.homeNationCode, [...(unappliedForms.get(m.homeNationCode) || []), hRes]);
        unappliedForms.set(m.awayNationCode, [...(unappliedForms.get(m.awayNationCode) || []), aRes]);
      }

      if (!processedFifaSet.has(m.matchId)) {
        processedFifaSet.add(m.matchId);
        nextProcessedFifaIds.push(m.matchId);
      }
    });

    // Mark fixtures as FIFA applied
    nextFixtures = nextFixtures.map(f =>
      seenWinMatchIds.has(f.id) ? { ...f, isFifaPointsApplied: true } : f
    );

    const playedCodes = new Set<string>(windowRecords.keys());
    nextRankings.forEach(entry => {
      const rec = windowRecords.get(entry.nationCode);
      if (!rec) {
        entry.pointDelta = 0;
        entry.provisionalPointsDelta = 0;
        entry.rankingStatus = 'official';
        entry.lastWindowRecord = undefined;
        return;
      }

      const rawAdd = Math.round((unappliedDelta.get(entry.nationCode) || 0) * 10) / 10;
      const newPoints = Math.max(850, Math.round((entry.points + rawAdd) * 10) / 10);
      const addedForms = unappliedForms.get(entry.nationCode) || [];

      entry.points = newPoints;
      entry.pointDelta = Math.round((newPoints - (entry.previousPoints ?? newPoints)) * 10) / 10;
      entry.provisionalPointsDelta = 0;
      entry.rankingStatus = 'official';
      entry.matchesPlayed += addedForms.length;
      if (addedForms.length > 0) {
        entry.recentForm = [...entry.recentForm, ...addedForms].slice(-5);
      }
      entry.lastWindowRecord = { wins: rec.w, draws: rec.d, losses: rec.l, matches: rec.matches };
      entry.lastUpdatedDate = win.endDate;
    });

    nextRankings.sort((a, b) => b.points - a.points);
    nextRankings.forEach((entry, idx) => {
      entry.rank = idx + 1;
      entry.rankDelta = (entry.previousRank ?? entry.rank) - entry.rank;
      if (playedCodes.has(entry.nationCode)) {
        entry.history = [...entry.history, { date: win.endDate, rank: entry.rank, points: entry.points }].slice(-20);
      }
    });

    if (playedCodes.size > 0) {
      const userCode = nextNm?.status === 'active' ? nextNm.activeNationCode : undefined;
      const userEntry = userCode ? nextRankings.find(r => r.nationCode === userCode) : undefined;
      const top3 = nextRankings.slice(0, 3).map(r => `${r.flag} ${r.nationName}(${r.points.toFixed(1)})`).join(' / ');

      nextNews = [
        {
          id: `news_fifa_batch_${win.id}`,
          date: currentDate,
          headline: `【FIFAランキング一括更新】${win.label}終了・全${playedCodes.size}ヶ国のポイント公式確定`,
          body: `${win.label}（${win.startDate}〜${win.endDate}）の全国際試合結果を集計し、FIFA世界ランキングが公式確定しました。上位3ヶ国: ${top3}${userEntry ? ` ／ 指揮中の${userEntry.nationName}は #${userEntry.rank}（${(userEntry.pointDelta ?? 0) >= 0 ? '+' : ''}${(userEntry.pointDelta ?? 0).toFixed(1)}pt）` : ''}`,
          category: 'board' as const,
          importance: 'medium' as const
        },
        ...nextNews
      ];
    }

    // 3. Post-window squad release: unlock squad announcement cleanly for the next international window
    if (nextNm?.status === 'active') {
      nextNm.isSquadAnnounced = false;
      nextNm.announcedWindowId = undefined;
    }
    Object.keys(nextTeams).forEach(code => {
      if (nextTeams[code]?.isSquadAnnounced) {
        nextTeams[code] = { ...nextTeams[code], isSquadAnnounced: false };
      }
    });

    nextProcessedIds.push(win.id);
    processedSet.add(win.id);
  }

  return {
    ...state,
    nationalFixtures: nextFixtures,
    fifaRankings: nextRankings,
    nationalTeams: nextTeams,
    nationalManager: nextNm,
    news: nextNews,
    processedInternationalWindowIds: nextProcessedIds,
    processedFifaMatchIds: nextProcessedFifaIds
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

const NATION_HOST_CITIES: Record<string, string> = {
  JPN: '東京 (国立競技場)',
  ENG: 'ロンドン (ウェンブリー)',
  ESP: 'マドリード (ベルナベウ)',
  FRA: 'パリ (スタッド・ド・フランス)',
  GER: 'ミュンヘン (アリアンツ)',
  ITA: 'ローマ (オリンピコ)',
  POR: 'リスボン (ダ・ルス)',
  NED: 'アムステルダム (ヨハン・クライフ)',
  BEL: 'ブリュッセル (ボードゥアン)',
  BRA: 'リオデジャネイロ (マラカナン)',
  ARG: 'ブエノスアイレス (モヌメンタル)',
  USA: 'ニューヨーク (メットライフ)',
  MEX: 'メキシコシティ (アステカ)',
  KOR: 'ソウル (ワールドカップ競技場)',
  AUS: 'シドニー (アコー)',
  MAR: 'カサブランカ',
  COL: 'バランキージャ',
  URU: 'モンテビデオ (センテナリオ)',
  CRO: 'ザグレブ',
  TUR: 'イスタンブール',
  SUI: 'バーゼル',
  DEN: 'コペンハーゲン',
  CAN: 'トロント',
  SEN: 'ダカール',
  NGA: 'ラゴス',
  EGY: 'カイロ'
};

export function getHostCityForNation(nationCode: string): string {
  if (NATION_HOST_CITIES[nationCode]) return NATION_HOST_CITIES[nationCode];
  const seed = getNationSeed(nationCode);
  return seed ? `${seed.name} ナショナルスタジアム` : 'ナショナルスタジアム';
}

export function generateNationalFriendlyInvitations(
  inputState: GameWorldState,
  options?: { forceGenerate?: boolean }
): GameWorldState {
  const state = ensureNationalWorldState(inputState);
  const nm = state.nationalManager;
  if (!nm || nm.status !== 'active') return state;

  const userCode = nm.activeNationCode;
  const currentDate = state.currentDate || '2026-07-01';
  const existingInvitations = [...(state.nationalFriendlyInvitations || [])];
  const fixtures = state.nationalFixtures || [];
  const rankings = state.fifaRankings || [];
  const userRank = rankings.find(r => r.nationCode === userCode)?.rank ?? 20;

  // Exclude upcoming/recent tournament or fixed-fixture opponents for variety
  const recentOpponentCodes = new Set<string>();
  fixtures.forEach(f => {
    if (f.homeNationCode === userCode && f.awayNationCode) recentOpponentCodes.add(f.awayNationCode);
    if (f.awayNationCode === userCode && f.homeNationCode) recentOpponentCodes.add(f.homeNationCode);
  });

  const windows = (state.internationalWindows || []).filter(
    w => w.endDate >= currentDate && w.purpose !== 'world_cup' && w.purpose !== 'continental_cup'
  );
  const newInvitations: NationalFriendlyInvitation[] = [];

  for (const win of windows.slice(0, 3)) {
    const maxAllowed = getWindowMaxMatches(win.id, win.purpose);
    const bookedInWindow = fixtures.filter(
      f =>
        f.date >= win.startDate &&
        f.date <= win.endDate &&
        (f.homeNationCode === userCode || f.awayNationCode === userCode)
    );
    if (bookedInWindow.length >= maxAllowed) continue;

    for (const mDate of win.matchDates) {
      if (mDate <= currentDate) continue;
      if (bookedInWindow.length + newInvitations.filter(n => n.windowId === win.id && n.status === 'accepted').length >= maxAllowed) {
        break;
      }

      const dateTaken = fixtures.some(
        f => f.date === mDate && (f.homeNationCode === userCode || f.awayNationCode === userCode)
      );
      if (dateTaken) continue;

      const existingForDate = existingInvitations.filter(
        inv => inv.proposedDate === mDate && (inv.status === 'pending' || inv.status === 'held' || inv.status === 'accepted')
      );
      if (existingForDate.length >= 2) continue;

      // Also check major tournament schedules so we never create friendly invites during user WC/Continental matches
      const comps = state.nationalCompetitions;
      const hasOfficialCompMatch = comps
        ? [...Object.values(comps.worldCups || {}), ...Object.values(comps.continentalCups || {})]
            .some(c => c?.matches.some(m => m.date === mDate && (m.homeNationCode === userCode || m.awayNationCode === userCode)))
        : false;
      if (hasOfficialCompMatch) continue;

      const alreadyOfferedCodes = new Set(
        [...existingInvitations, ...newInvitations]
          .filter(i => i.proposedDate === mDate || i.windowId === win.id)
          .map(i => i.requestingNationCode)
      );

      // Rank candidates by realistic rank proximity + diverse confederation + avoiding repeats
      const candidates = FIFA_NATION_SEEDS.filter(
        s => s.code !== userCode && !alreadyOfferedCodes.has(s.code)
      ).map(s => {
        const oppRank = rankings.find(r => r.nationCode === s.code)?.rank ?? 50;
        const rankGap = Math.abs(oppRank - userRank);
        const rankFitScore = Math.max(0, 35 - rankGap * 0.7);
        const confederationBonus = s.confederation !== nm.confederation ? 12 : 4;
        const repeatPenalty = recentOpponentCodes.has(s.code) ? -25 : 0;
        const noise = seededNationNoise(`${userCode}_${s.code}_${mDate}_${options?.forceGenerate ? 'f' : 'd'}`) * 20;
        return {
          seed: s,
          oppRank,
          score: rankFitScore + confederationBonus + repeatPenalty + noise
        };
      });

      candidates.sort((a, b) => b.score - a.score);
      const slotsWanted = 2 - existingForDate.length;
      for (let i = 0; i < slotsWanted && i < candidates.length; i++) {
        const picked = candidates[i];
        const isHome = (parseInt(mDate.replace(/-/g, ''), 10) + i) % 2 === 0;
        const hostCity = getHostCityForNation(isHome ? userCode : picked.seed.code);

        newInvitations.push({
          id: `nt_inv_${win.id}_${mDate}_${picked.seed.code}`,
          createdDate: currentDate,
          windowId: win.id,
          windowLabel: win.label,
          proposedDate: mDate,
          requestingNationCode: picked.seed.code,
          requestingNationName: picked.seed.name,
          requestingFlag: picked.seed.flag,
          confederation: picked.seed.confederation,
          opponentFifaRank: picked.oppRank,
          hostType: isHome ? 'home' : 'away',
          hostCity,
          matchType: 'friendly',
          message: `${picked.seed.name}サッカー協会（FIFA #${picked.oppRank}）より、${mDate}に${hostCity}での国際親善試合の対戦申し込みが届いています。`,
          reasonSummary:
            picked.seed.confederation !== nm.confederation
              ? `異連盟強化マッチ（${picked.seed.confederation}）`
              : `FIFAランキング近隣対決（#${picked.oppRank}）`,
          status: 'pending'
        });
        alreadyOfferedCodes.add(picked.seed.code);
      }
    }
  }

  if (newInvitations.length === 0) return state;

  return {
    ...state,
    nationalFriendlyInvitations: [...newInvitations, ...existingInvitations]
      .sort((a, b) => a.proposedDate.localeCompare(b.proposedDate))
      .slice(0, 30)
  };
}

export function respondToNationalFriendlyInvitation(
  inputState: GameWorldState,
  invitationId: string,
  decision: 'accepted' | 'declined' | 'held'
): { state: GameWorldState; success: boolean; message: string } {
  const state = ensureNationalWorldState(inputState);
  const nm = state.nationalManager;
  if (!nm || nm.status !== 'active') {
    return { state, success: false, message: '代表監督に就任していません。' };
  }

  const invitations = [...(state.nationalFriendlyInvitations || [])];
  const idx = invitations.findIndex(i => i.id === invitationId);
  if (idx === -1) {
    return { state, success: false, message: '該当する親善試合の申し込みが見つかりません。' };
  }

  const inv = invitations[idx];
  if (decision === 'declined') {
    invitations[idx] = { ...inv, status: 'declined' };
    return {
      state: { ...state, nationalFriendlyInvitations: invitations },
      success: true,
      message: `${inv.requestingNationName}代表からの親善試合オファーを辞退しました。`
    };
  }

  if (decision === 'held') {
    invitations[idx] = { ...inv, status: 'held' };
    return {
      state: { ...state, nationalFriendlyInvitations: invitations },
      success: true,
      message: `${inv.requestingNationName}代表との対戦申し込みを保留リストへ保存しました。`
    };
  }

  // Accept -> Guard against official/existing date conflict and window match limit
  const userCode = nm.activeNationCode;
  const fixtures = [...(state.nationalFixtures || [])];
  const dateConflict = fixtures.some(
    f => f.date === inv.proposedDate && (f.homeNationCode === userCode || f.awayNationCode === userCode)
  );
  if (dateTakenByCompetition(state, userCode, inv.proposedDate) || dateConflict) {
    return {
      state,
      success: false,
      message: `${inv.proposedDate}は既に別試合が組まれているため受諾できません。`
    };
  }

  const win = (state.internationalWindows || []).find(w => w.id === inv.windowId);
  if (win) {
    const cap = getWindowMaxMatches(win.id, win.purpose);
    const currentInWin = fixtures.filter(
      f =>
        f.date >= win.startDate &&
        f.date <= win.endDate &&
        (f.homeNationCode === userCode || f.awayNationCode === userCode)
    ).length;
    if (currentInWin >= cap) {
      return {
        state,
        success: false,
        message: `${win.label}の最大試合数（${cap}試合）に達しているため受諾できません。`
      };
    }
  }

  const userSeed = getNationSeed(userCode);
  const homeCode = inv.hostType === 'home' ? userCode : inv.requestingNationCode;
  const awayCode = inv.hostType === 'home' ? inv.requestingNationCode : userCode;
  const fixtureId = `nt_fr_${inv.proposedDate}_${homeCode}_${awayCode}`;

  const newFixture: MatchFixture = {
    id: fixtureId,
    competition: 'international_friendly',
    competitionName: `国際親善試合 (FIFA #${inv.opponentFifaRank})`,
    date: inv.proposedDate,
    homeClubId: `nt_${homeCode}`,
    awayClubId: `nt_${awayCode}`,
    homeClubName:
      inv.hostType === 'home'
        ? `${userSeed?.flag || nm.flag} ${nm.nationName}代表`
        : `${inv.requestingFlag} ${inv.requestingNationName}代表`,
    awayClubName:
      inv.hostType === 'home'
        ? `${inv.requestingFlag} ${inv.requestingNationName}代表`
        : `${userSeed?.flag || nm.flag} ${nm.nationName}代表`,
    status: 'upcoming',
    isUserMatch: true,
    isNationalTeamMatch: true,
    isOfficialAInternational: true,
    homeNationCode: homeCode,
    awayNationCode: awayCode,
    nationalWindowId: inv.windowId,
    venueName: inv.hostCity
  };

  // Mark accepted & auto-decline other offers on the exact same date
  const updatedInvitations = invitations.map((item, i) => {
    if (i === idx) {
      return { ...item, status: 'accepted' as const, fixtureId };
    }
    if (item.proposedDate === inv.proposedDate && (item.status === 'pending' || item.status === 'held')) {
      return { ...item, status: 'declined' as const };
    }
    return item;
  });

  const nextNews = [
    {
      id: `news_nt_friendly_${fixtureId}`,
      date: state.currentDate,
      headline: `【親善試合決定】${nm.nationName}代表、${inv.proposedDate}に${inv.requestingFlag} ${inv.requestingNationName}代表と対戦へ`,
      body: `${nm.nationName}サッカー協会は${inv.requestingNationName}代表からの対戦申し込みを受諾し、${inv.proposedDate}に${inv.hostCity}で国際親善試合を開催することを正式発表しました。`,
      category: 'board' as const,
      importance: 'medium' as const
    },
    ...state.news
  ];

  return {
    state: {
      ...state,
      nationalFixtures: [...fixtures, newFixture].sort((a, b) => a.date.localeCompare(b.date)),
      nationalFriendlyInvitations: updatedInvitations,
      news: nextNews
    },
    success: true,
    message: `${inv.proposedDate}の${inv.requestingFlag} ${inv.requestingNationName}代表戦を受諾し、代表日程に登録しました。`
  };
}

function dateTakenByCompetition(state: GameWorldState, nationCode: string, date: string): boolean {
  const comps = state.nationalCompetitions;
  if (!comps) return false;
  return [
    ...Object.values(comps.worldCups || {}),
    ...Object.values(comps.continentalCups || {}),
    ...Object.values(comps.qualifiers || {})
  ].some(c => c?.matches.some(m => m.date === date && (m.homeNationCode === nationCode || m.awayNationCode === nationCode)));
}

