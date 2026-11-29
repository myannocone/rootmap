import assert from 'node:assert/strict';
import test from 'node:test';
import { dedupeImportedLeagues } from './yahooSync.js';

test('collapsing Yahoo rows keeps the higher live player points', () => {
  const cached = {
    id: 'yahoo-449.l.123',
    platform: 'Yahoo',
    name: 'BCliff Football',
    leagueName: 'BCliff Football',
    leagueKey: '449.l.123',
    yahooLeagueId: '449.l.123',
    portfolio: [{ name: 'Jonathan Taylor', actualPoints: 12.4, points: 12.4, isStarter: true }],
    threats: [],
    myScore: 80,
    oppScore: 70
  };
  const fresh = {
    id: 'yahoo-449.l.123-1',
    platform: 'Yahoo',
    name: 'League',
    leagueName: 'League',
    leagueKey: '449.l.123',
    yahooLeagueId: '449.l.123',
    portfolio: [{ name: 'Jonathan Taylor', actualPoints: 24.8, points: 24.8, isStarter: true }],
    threats: [],
    myScore: 92.4,
    oppScore: 70
  };

  const merged = dedupeImportedLeagues([cached, fresh]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].name, 'BCliff Football');
  assert.equal(merged[0].portfolio[0].actualPoints, 24.8);
  assert.equal(merged[0].portfolio[0].points, 24.8);
  assert.equal(merged[0].myScore, 92.4);
});
