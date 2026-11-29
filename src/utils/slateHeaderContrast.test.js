import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DARK_HEADER_BG,
  DARK_TEAM_LABEL,
  contrastRatio,
  slateHeaderTeamColor
} from './slateHeaderContrast.js';

test('dark mode left team codes stay bright off-white', () => {
  assert.equal(slateHeaderTeamColor('#101820', { isLight: false, side: 'away' }), DARK_TEAM_LABEL);
  assert.equal(slateHeaderTeamColor('#0B2265', { isLight: false, side: 'away' }), DARK_TEAM_LABEL);
  assert.equal(slateHeaderTeamColor('#FB4F14', { isLight: false, side: 'away' }), DARK_TEAM_LABEL);
  assert.equal(DARK_TEAM_LABEL, '#F8FAFC');
});

test('dark mode right team codes fall back when the club color is too dark', () => {
  assert.ok(contrastRatio('#002C5F', DARK_HEADER_BG) < 4.5);
  assert.equal(slateHeaderTeamColor('#002C5F', { isLight: false, side: 'home' }), DARK_TEAM_LABEL);
  assert.ok(contrastRatio('#FB4F14', DARK_HEADER_BG) >= 4.5);
  assert.equal(slateHeaderTeamColor('#FB4F14', { isLight: false, side: 'home' }), '#FB4F14');
});

test('light mode keeps the club color on both sides', () => {
  assert.equal(slateHeaderTeamColor('#101820', { isLight: true, side: 'away' }), '#101820');
  assert.equal(slateHeaderTeamColor('#FB4F14', { isLight: true, side: 'home' }), '#FB4F14');
});
