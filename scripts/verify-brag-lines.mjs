/**
 * Competitive banter lines for the 2160×2700 share card and the share sheet.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { register } from 'node:module';

register('./resolve-js-ext.mjs', import.meta.url);

const { buildPlayerBragLine } = await import('../src/utils/shareCardGenerator.js');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(join(root, 'src/utils/shareCardGenerator.js'), 'utf8');

function lineFor(player) {
  const line = buildPlayerBragLine(player);
  assert(!/\b\d+X\b/.test(line.tag) && !/\b\d+X\b/.test(line.text), `${player.name} copy has no multi-league count`);
  assert(!/conflict/i.test(line.tag) && !/conflict/i.test(line.text), `${player.name} copy has no conflict reference`);
  return line;
}

const cooking = lineFor({
  name: "Ja'Marr Chase",
  actualPoints: 24.6,
  projPoints: 16.2,
  gameStatus: 'IN_PROGRESS',
  myShares: 2,
  oppShares: 0
});
assert(cooking.tag === 'COOKING THE PROJECTION', 'a live beat of the projection uses the cooking tag');
assert(
  cooking.text === "Ja'Marr Chase is cooking the projection (24.6 vs 16.2 PROJ) — tip your hat. · RootMap",
  'cooking share text names the actual and the projection'
);

const cold = lineFor({
  name: 'Travis Kelce',
  actualPoints: 3.2,
  projPoints: 12.4,
  gameStatus: 'FINAL',
  isFinal: true,
  myShares: 3,
  oppShares: 0
});
assert(cold.tag === 'COLD NIGHT AT THE OFFICE', 'a final miss of the projection uses the cold tag');
assert(
  cold.text === 'Cold night at the office for Travis Kelce (3.2 vs 12.4 PROJ). · RootMap',
  'cold share text names the actual and the projection'
);

const enemy = lineFor({
  name: 'Josh Allen',
  actualPoints: 28.1,
  projPoints: 19.4,
  gameStatus: 'IN_PROGRESS',
  myShares: 0,
  oppShares: 3,
  isThreat: true
});
assert(enemy.tag === 'PUBLIC ENEMY #1', 'an opponent threat uses Public Enemy even when cooking');
assert(
  enemy.text === 'Public Enemy #1 on the board — Josh Allen (28.1/19.4). · RootMap',
  'enemy share text leads with the player and the points pair'
);

const locked = lineFor({
  name: 'CeeDee Lamb',
  projPoints: 15.8,
  points: 15.8,
  gameStatus: 'SCHEDULED',
  myShares: 1,
  oppShares: 0
});
assert(locked.tag === 'LOCKED IN FOR KICKOFF', 'a game that has not started uses the kickoff tag');
assert(
  locked.text === 'CeeDee Lamb locked in for kickoff (15.8 PROJ). · RootMap',
  'kickoff share text names the projection'
);

const conflict = lineFor({
  name: 'Amon-Ra St. Brown',
  actualPoints: 20,
  projPoints: 14,
  gameStatus: 'LIVE',
  isLive: true,
  myShares: 1,
  oppShares: 1
});
assert(conflict.tag === 'COOKING THE PROJECTION', 'a player on both sides uses the score line, not a conflict label');

assert(source.includes('drawBanterTag'), 'the card draws the banter tag');
assert(source.includes('pillBottom + 18'), 'the tag sits under the score and projection pill');
assert(source.includes('drawStakes'), 'the stakes bar stays below the tag');
assert(!source.includes('drawBadge'), 'the old header badge is gone');
assert(!source.includes('CONFLICTED') && !source.includes('X AGAINST') && !source.includes('X FOR'), 'card copy drops multi-league badges');

console.log('brag line checks passed');
