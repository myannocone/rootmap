/**
 * ESPN fan/preferences discovery: every ffl league must expose a numeric leagueId.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  discoverFflLeaguesFromFanPayload,
  extractLeagueIdFromText,
  resolveFflLeagueId
} from '../lib/espnDiscover.js';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

assert(
  extractLeagueIdFromText('https://fantasy.espn.com/football/league?leagueId=48239102&view=1') === '48239102',
  'query leagueId'
);
assert(
  extractLeagueIdFromText('https://fantasy.espn.com/football/league/leagueoffice?leagueId=999') === '999',
  'office query'
);
assert(
  extractLeagueIdFromText('https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/2026/segments/0/leagues/12345') === '12345',
  'path leagues'
);

assert(
  resolveFflLeagueId({ abbrev: 'ffl', leagueId: '111' }) === '111',
  'direct leagueId'
);
assert(
  resolveFflLeagueId({ abbrev: 'ffl', group: { id: '222' } }) === '222',
  'group id'
);
assert(
  resolveFflLeagueId({
    abbrev: 'ffl',
    entry: { href: 'https://fantasy.espn.com/football/league?leagueId=333444' }
  }) === '333444',
  'href entry'
);

const legacy = discoverFflLeaguesFromFanPayload({
  preferences: [{
    abbrev: 'ffl',
    groupId: 9001,
    groupName: 'Legacy Group'
  }]
});
assert(legacy.length === 1 && legacy[0].leagueId === '9001' && legacy[0].id === '9001', 'legacy groupId');

const privateShape = discoverFflLeaguesFromFanPayload({
  preferences: [{
    id: 'not-used',
    type: 'fantasy',
    entry: {
      abbrev: 'ffl',
      id: '5556666',
      leagueName: 'Private League',
      href: '/football/league?leagueId=5556666'
    }
  }]
});
assert(
  privateShape.length === 1 && privateShape[0].leagueId === '5556666',
  `private entry shape got ${JSON.stringify(privateShape)}`
);

const broken = discoverFflLeaguesFromFanPayload({
  preferences: [{
    abbrev: 'ffl',
    leagueName: 'No Id League',
    href: '/football/league'
  }]
});
assert(broken.length === 0, 'drops leagues without resolvable id');

const mixed = discoverFflLeaguesFromFanPayload({
  children: [
    { abbrev: 'ffl', groupId: '1', groupName: 'A' },
    { abbrev: 'ffl', groupName: 'B' },
    { abbrev: 'ffl', leagueId: '2', name: 'C' },
    { gameAbbrev: 'ffl', id: '3', leagueName: 'D' }
  ]
});
assert(mixed.length === 3, `expected 3 leagues, got ${mixed.length}`);
assert(mixed.every((row) => /^\d+$/.test(row.leagueId) && row.leagueId === row.id), 'normalized ids');

console.log(`verify-espn-discover-leagues: ok (${root})`);