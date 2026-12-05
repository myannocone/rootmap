import assert from 'node:assert/strict';
import test from 'node:test';
import { getActiveSlate } from './nflSchedule.js';
import { buildDemoLeagues, findCrossLeagueConflicts, isDemoLeague } from './demoLeagues.js';

function finite(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function assertFullBoard(leagues, games) {
  assert.equal(leagues.length, 3);
  assert.deepEqual(leagues.map((league) => league.platform), ['Yahoo', 'ESPN', 'Sleeper']);
  const playing = new Set();
  (games || []).forEach((game) => {
    playing.add(game.away);
    playing.add(game.home);
  });
  leagues.forEach((league) => {
    assert.equal(isDemoLeague(league), true);
    assert.equal(league.espnLeagueId, undefined);
    assert.equal(league.sleeperLeagueId, undefined);
    assert.equal(league.yahooLeagueId, undefined);
    assert.equal(league.portfolio.length, 9);
    assert.equal(league.threats.length, 9);
    assert.ok(league.bench.length >= 2);
    [...league.portfolio, ...league.threats, ...league.bench].forEach((player) => {
      const actual = finite(player.actualPoints);
      const proj = finite(player.projPoints);
      assert.ok(actual != null && actual > 0, `${player.name} needs current points`);
      assert.ok(proj != null && proj > 0, `${player.name} needs a projection`);
      assert.notEqual(actual, proj);
      if (playing.size) assert.ok(playing.has(player.nflTeam), `${player.name} (${player.nflTeam}) is not on the slate`);
    });
    const mineNames = new Set(league.portfolio.map((player) => player.name));
    league.threats.forEach((player) => {
      assert.equal(mineNames.has(player.name), false, `${player.name} is on both sides of ${league.name}`);
    });
  });
}

test('active slate demo has 3 leagues and 3 cross-league conflicts', () => {
  const slate = getActiveSlate();
  const leagues = buildDemoLeagues({ week: slate.week, games: slate.games });
  assertFullBoard(leagues, slate.games);
  leagues.forEach((league) => assert.equal(league.lineupWeek, slate.week));
  const conflicts = findCrossLeagueConflicts(leagues);
  assert.deepEqual(conflicts.sort(), ["Ja'Marr Chase", 'Josh Allen', 'Saquon Barkley'].sort());
  const chase = leagues[0].portfolio.find((player) => player.name === "Ja'Marr Chase");
  const chaseAgainst = leagues[1].threats.find((player) => player.name === "Ja'Marr Chase");
  assert.equal(chase.actualPoints, chaseAgainst.actualPoints);
  assert.equal(chase.projPoints, chaseAgainst.projPoints);
});

test('a shorter current-week slate still crosses 3 conflicted players', () => {
  const games = [
    { away: 'CIN', home: 'ATL' },
    { away: 'PHI', home: 'NYG' },
    { away: 'BUF', home: 'MIN' },
    { away: 'KC', home: 'NYJ' },
    { away: 'DET', home: 'MIA' },
    { away: 'DAL', home: 'IND' },
    { away: 'BAL', home: 'JAX' },
    { away: 'SF', home: 'LV' }
  ];
  const leagues = buildDemoLeagues({ week: 14, games });
  assertFullBoard(leagues, games);
  assert.equal(leagues[0].lineupWeek, 14);
  assert.equal(findCrossLeagueConflicts(leagues).length, 3);
});
