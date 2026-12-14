import { createNewGameWorld, appointUserToClub } from '../src/engine/worldFactory';
import { advanceOneDay, applyMatchResultToWorld, validateAndRepairSeasonSchedule } from '../src/engine/dateEngine';
import { REPAIR_SAVE_DATA_INTEGRITY } from '../src/engine/dataValidator';
import { simulateFullMatch } from '../src/engine/matchEngine';
import { getDefaultTacticsForClub } from '../src/data/tacticsHelper';
import type { GameWorldState, MatchFixture } from '../src/types/game';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  const manager = {
    name: 'Test Manager',
    age: 40,
    nationality: '日本',
    reputation: 70,
    tacticalStyle: 'バランス' as const,
    avatarId: '1',
    matchesManaged: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    careerTrophies: 0
  };

  let state: GameWorldState = createNewGameWorld(manager as any, undefined, 'preseason');
  const firstClubId = Object.keys(state.clubs).find(id => state.clubs[id].league === 'premier-league') || 'manchester-city';
  state = appointUserToClub(state, firstClubId);

  // 1. Legacy save migration test: inject 120 fake 2025/26 finished fixtures with bulky stats
  const legacyFixtures: MatchFixture[] = [];
  const clubIds = Object.keys(state.clubs).filter(id => state.clubs[id].league === 'premier-league');
  for (let i = 0; i < 120; i++) {
    const h = clubIds[i % clubIds.length];
    const a = clubIds[(i + 1) % clubIds.length];
    legacyFixtures.push({
      id: `legacy_2025_${i}`,
      date: `2025-10-${String((i % 28) + 1).padStart(2, '0')}`,
      competition: 'premier-league',
      competitionName: 'Premier League',
      homeClubId: h,
      awayClubId: a,
      status: 'finished',
      homeScore: 2,
      awayScore: 1,
      winnerClubId: h,
      isResultApplied: true,
      events: [
        { minute: 12, type: 'goal', clubId: h, playerId: 'x', playerName: 'Test', description: 'Goal' },
        { minute: 20, type: 'big_chance', clubId: a, playerId: 'y', playerName: 'Test2', description: 'Miss' }
      ],
      stats: {
        homeScore: 2,
        awayScore: 1,
        possession: 55,
        shots: [10, 8],
        shotsOnTarget: [5, 3],
        corners: [4, 2],
        fouls: [8, 9],
        playerMatchStats: { dummy: { goals: 1 } as any },
        playerRatings: { dummy: 7.5 }
      }
    });
  }
  const legacyState: GameWorldState = {
    ...state,
    fixtures: [...legacyFixtures, ...state.fixtures]
  };
  const repaired = REPAIR_SAVE_DATA_INTEGRITY(legacyState).state;
  const migrated = validateAndRepairSeasonSchedule(repaired).state;
  assert((migrated.archivedFixtures?.length || 0) === 120, `Expected 120 archivedFixtures after migration, got ${migrated.archivedFixtures?.length}`);
  assert(!migrated.archivedFixtures?.[0]?.stats?.playerMatchStats, 'Archived legacy fixture should strip playerMatchStats');
  assert((migrated.archivedFixtures?.[0]?.events?.length || 0) === 1, 'Archived fixture should preserve goal event');

  // 2. Match result idempotency & missing-club guard
  const sampleFixture = state.fixtures.find(
    f => f.status === 'upcoming' && f.competition === 'premier-league' && f.homeClubId !== state.userClubId && f.awayClubId !== state.userClubId
  )!;
  const hc = state.clubs[sampleFixture.homeClubId];
  const ac = state.clubs[sampleFixture.awayClubId];
  const simRes = simulateFullMatch(sampleFixture, hc, ac, getDefaultTacticsForClub(hc, state.players), getDefaultTacticsForClub(ac, state.players), state.players);
  const once = applyMatchResultToWorld(state, simRes.fixture, simRes.updatedPlayers);
  const twice = applyMatchResultToWorld(once, simRes.fixture, simRes.updatedPlayers);
  const plRowOnce = once.standings['premier-league'].find(r => r.clubId === hc.id)!;
  const plRowTwice = twice.standings['premier-league'].find(r => r.clubId === hc.id)!;
  assert(plRowOnce.played === plRowTwice.played && plRowOnce.points === plRowTwice.points, 'Match apply must be idempotent');
  const storedAiFix = once.fixtures.find(f => f.id === sampleFixture.id)!;
  assert(!storedAiFix.stats?.playerMatchStats, 'AI-only match should strip playerMatchStats');

  // Missing club guard
  const missingSafe = applyMatchResultToWorld(state, { ...sampleFixture, id: 'bad_fix_id', homeClubId: 'missing_club_xyz' });
  assert(Boolean(missingSafe.clubs), 'Missing club apply must not crash');

  // 3. Multi-year simulation benchmark (2026 -> 2040)
  const checkpoints = new Set([2026, 2027, 2028, 2030, 2035, 2040]);
  const recordedYears = new Set<number>();
  let cur = state;

  const measureCheckpoint = (yr: number, label: string) => {
    const tDay0 = performance.now();
    const d1 = advanceOneDay(cur, true);
    const tDay1 = performance.now();
    cur = d1.updatedState;

    const t30Start = performance.now();
    for (let k = 0; k < 29; k++) {
      cur = advanceOneDay(cur, true).updatedState;
    }
    const t30End = performance.now();

    const jsonBytes = JSON.stringify(cur).length;
    const rssMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
    const pl = cur.standings['premier-league'] || [];
    for (const r of pl) {
      assert(!Number.isNaN(r.points) && r.played === r.won + r.drawn + r.lost, `Standings corrupted in ${yr}`);
    }

    console.log(
      `[YEAR ${yr} | ${cur.season} | ${label}] 1d=${(tDay1 - tDay0).toFixed(1)}ms | 30d=${(t30End - t30Start).toFixed(1)}ms | ` +
      `fixtures=${cur.fixtures.length} | archived=${cur.archivedFixtures?.length || 0} | players=${Object.keys(cur.players).length} | ` +
      `news=${cur.news.length} | json=${(jsonBytes / 1024 / 1024).toFixed(2)}MB | rss=${rssMb}MB`
    );
  };

  measureCheckpoint(2026, 'Oct/Nov Check');
  recordedYears.add(2026);

  // Advance day-by-day up to 2040-08-15
  let safetyCounter = 0;
  while (cur.currentDate < '2040-08-15' && safetyCounter < 5400) {
    safetyCounter++;
    cur = advanceOneDay(cur, true).updatedState;
    const yr = parseInt(cur.currentDate.slice(0, 4), 10);
    const mo = cur.currentDate.slice(5, 7);
    if (checkpoints.has(yr) && !recordedYears.has(yr) && mo === '10') {
      recordedYears.add(yr);
      measureCheckpoint(yr, 'Mid-Season Check');
    }
  }

  for (const cp of checkpoints) {
    assert(recordedYears.has(cp), `Missing checkpoint ${cp}`);
  }
  assert(cur.fixtures.length < 4000, `Active fixtures bloated to ${cur.fixtures.length}`);
  assert((cur.archivedFixtures?.length || 0) > 10000, `Expected archivedFixtures > 10000 across 14 seasons, got ${cur.archivedFixtures?.length}`);
  assert(cur.news.length <= 150, `News exceeded cap: ${cur.news.length}`);
  console.log('ALL MULTI-YEAR & LIFECYCLE CHECKS PASSED!');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
