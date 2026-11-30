import assert from 'node:assert/strict';
import test from 'node:test';
import {
  STANDOUT_DELTA,
  clearStandoutHistory,
  collectLiveToFinalStandouts,
  didCrossLiveToFinal,
  dismissStandoutToast,
  isSignificantStandout,
  readStandoutHistory,
  recordStandout,
  standoutDelta,
  standoutSnapshot
} from './standoutHistory.js';

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key)
};

test('standout delta threshold is ±8.0 and ignores smaller swings', () => {
  assert.equal(STANDOUT_DELTA, 8);
  assert.equal(isSignificantStandout(8), true);
  assert.equal(isSignificantStandout(-8), true);
  assert.equal(isSignificantStandout(7.9), false);
  assert.equal(isSignificantStandout(-7.9), false);
  assert.equal(isSignificantStandout(null), false);
  assert.equal(standoutDelta({ actualPoints: 32.9, projPoints: 15.9 }), 17);
  assert.equal(standoutDelta({ actualPoints: 1.6, projPoints: 13.9 }), -12.3);
  assert.equal(standoutDelta({ points: 13.4, projected: 25.7 }), -12.3);
});

test('only a LIVE to FINAL transition qualifies', () => {
  assert.equal(didCrossLiveToFinal('IN_PROGRESS', 'FINAL'), true);
  assert.equal(didCrossLiveToFinal('LIVE', 'FINAL'), true);
  assert.equal(didCrossLiveToFinal('UPCOMING', 'FINAL'), false);
  assert.equal(didCrossLiveToFinal(undefined, 'FINAL'), false);
  assert.equal(didCrossLiveToFinal('FINAL', 'FINAL'), false);
  assert.equal(didCrossLiveToFinal('IN_PROGRESS', 'IN_PROGRESS'), false);
});

test('listener records only a live-to-final swing of at least 8 points', () => {
  const live = {
    cardKey: 'jt|IND',
    name: 'Jonathan Taylor',
    myShares: 1,
    oppShares: 0,
    gameStatus: 'IN_PROGRESS',
    actualPoints: 20,
    projPoints: 15.9
  };
  const quiet = {
    cardKey: 'rb|CIN',
    name: 'Chase Brown',
    myShares: 0,
    oppShares: 3,
    gameStatus: 'FINAL',
    actualPoints: 14,
    projPoints: 13
  };
  const boom = { ...live, gameStatus: 'FINAL', actualPoints: 32.9, projPoints: 15.9 };
  const seeded = collectLiveToFinalStandouts([live, quiet], {});
  assert.deepEqual(seeded.born, []);
  assert.equal(seeded.nextPhases['jt|IND'], 'IN_PROGRESS');
  const crossed = collectLiveToFinalStandouts([boom, quiet], seeded.nextPhases);
  assert.equal(crossed.born.length, 1);
  assert.equal(crossed.born[0].name, 'Jonathan Taylor');
  const again = collectLiveToFinalStandouts([boom], crossed.nextPhases);
  assert.equal(again.born.length, 0);
  const small = collectLiveToFinalStandouts(
    [{ ...boom, cardKey: 'small', actualPoints: 18, projPoints: 15 }],
    { small: 'IN_PROGRESS' }
  );
  assert.equal(small.born.length, 0);
  assert.equal(small.nextPhases.small, 'FINAL');
});

test('weekly history keeps a dismissed standout for Game Slate', () => {
  store.clear();
  clearStandoutHistory();
  const player = {
    cardKey: 'jt|IND',
    name: 'Jonathan Taylor',
    position: 'RB',
    nflTeam: 'IND',
    actualPoints: 32.9,
    projPoints: 15.9,
    gameStatus: 'FINAL',
    myShares: 1,
    oppShares: 0,
    myLeagues: [{ league: 'League Matchups', opponent: 'Rival' }]
  };
  const snap = standoutSnapshot(player, 12);
  const first = recordStandout(12, snap);
  const second = recordStandout(12, snap);
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(readStandoutHistory(12).length, 1);
  assert.equal(readStandoutHistory(11).length, 0);
  dismissStandoutToast(12, snap.id);
  const kept = readStandoutHistory(12);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].dismissed, true);
  assert.equal(kept[0].actualPoints, 32.9);
  assert.equal(kept[0].gameStatus, 'FINAL');
  clearStandoutHistory();
  assert.equal(readStandoutHistory(12).length, 0);
});
