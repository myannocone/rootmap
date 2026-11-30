/**
 * Weekly post-game standout history.
 * A tracked player is recorded once when their NFL game goes LIVE → FINAL
 * in the active week and the projection delta is at least ±8.0.
 * Dismissing the top banner hides the toast only; the weekly entry stays.
 */

const HISTORY_KEY = 'rootmap_standout_history_v1';
const PHASE_KEY = 'rootmap_player_phase_v1';
const MAX_PER_WEEK = 24;

export const STANDOUT_DELTA = 8;

function finiteNumber(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function storage() {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

function readJson(key, fallback) {
  const store = storage();
  if (!store) return fallback;
  try {
    const raw = JSON.parse(store.getItem(key) || '');
    return raw == null ? fallback : raw;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // storage optional
  }
}

export function standoutDelta(player) {
  const actual = finiteNumber(player?.actualPoints);
  const stored = finiteNumber(player?.points);
  const proj = finiteNumber(player?.projPoints)
    ?? finiteNumber(player?.projectedPoints)
    ?? finiteNumber(player?.projected);
  const shown = actual != null ? actual : stored;
  if (shown == null || proj == null) return null;
  return Math.round((shown - proj) * 10) / 10;
}

export function isSignificantStandout(delta) {
  const number = Number(delta);
  if (!Number.isFinite(number)) return false;
  const rounded = Math.round(number * 10) / 10;
  return rounded >= STANDOUT_DELTA || rounded <= -STANDOUT_DELTA;
}

export function didCrossLiveToFinal(previousPhase, nextPhase) {
  const prev = String(previousPhase || '').toUpperCase();
  const next = String(nextPhase || '').toUpperCase();
  const wasLive = prev === 'IN_PROGRESS' || prev === 'LIVE';
  return wasLive && next === 'FINAL';
}

function copyLeagues(list) {
  return (Array.isArray(list) ? list : []).map((entry) => ({
    league: String(entry?.league || entry?.name || entry?.leagueName || '').trim(),
    opponent: String(entry?.opponent || '').trim()
  })).filter((entry) => entry.league);
}

export function standoutSnapshot(player, week) {
  const delta = standoutDelta(player);
  const actual = finiteNumber(player?.actualPoints) ?? finiteNumber(player?.points) ?? 0;
  const proj = finiteNumber(player?.projPoints)
    ?? finiteNumber(player?.projectedPoints)
    ?? finiteNumber(player?.projected);
  const cardKey = String(player?.cardKey || player?.name || 'player');
  const weekNumber = Number(week);
  return {
    id: `${weekNumber}|${cardKey}`,
    week: weekNumber,
    cardKey,
    name: String(player?.name || 'Player').trim() || 'Player',
    position: player?.position || '',
    slot: player?.slot || '',
    nflTeam: player?.nflTeam || player?.team || '',
    team: player?.nflTeam || player?.team || '',
    actualPoints: actual,
    points: actual,
    projPoints: proj,
    projectedPoints: proj,
    projected: proj,
    delta,
    gameStatus: 'FINAL',
    isFinal: true,
    isLive: false,
    isBye: false,
    myShares: Number(player?.myShares) || 0,
    oppShares: Number(player?.oppShares) || 0,
    myLeagues: copyLeagues(player?.myLeagues),
    oppLeagues: copyLeagues(player?.oppLeagues),
    isThreat: Boolean(player?.isThreat),
    headshotUrl: player?.headshotUrl || player?.headshot || '',
    sleeperId: player?.sleeperId || player?.playerId || '',
    kickoff: player?.kickoff || null,
    gameClock: 'Final',
    recordedAt: Date.now(),
    dismissed: false
  };
}

function readAll() {
  const raw = readJson(HISTORY_KEY, {});
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

export function readStandoutHistory(week) {
  const list = readAll()[String(week)];
  if (!Array.isArray(list)) return [];
  return list.filter((entry) => entry && entry.name);
}

export function recordStandout(week, snapshot) {
  const all = readAll();
  const key = String(week);
  const list = Array.isArray(all[key]) ? all[key] : [];
  const existing = list.find((entry) => entry?.id === snapshot?.id);
  if (existing) return { entry: existing, created: false };
  const entry = { ...snapshot, week: Number(week), dismissed: false };
  const next = [entry, ...list].slice(0, MAX_PER_WEEK);
  all[key] = next;
  writeJson(HISTORY_KEY, all);
  return { entry, created: true };
}

export function dismissStandoutToast(week, id) {
  const all = readAll();
  const key = String(week);
  const list = Array.isArray(all[key]) ? all[key] : [];
  let changed = false;
  const next = list.map((entry) => {
    if (!entry || entry.id !== id || entry.dismissed) return entry;
    changed = true;
    return { ...entry, dismissed: true };
  });
  if (!changed) return readStandoutHistory(week);
  all[key] = next;
  writeJson(HISTORY_KEY, all);
  return next;
}

export function clearStandoutHistory() {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(HISTORY_KEY);
    store.removeItem(PHASE_KEY);
  } catch {
    // storage optional
  }
}

/**
 * Compare the last seen NFL phase for each tracked player with the board now.
 * Returns players whose game just flipped LIVE → FINAL across the ±8.0 line.
 * A final with no projection yet keeps the previous live phase so a later
 * score update can still qualify.
 */
export function collectLiveToFinalStandouts(players, previousPhases = {}) {
  const nextPhases = { ...(previousPhases || {}) };
  const born = [];
  (players || []).forEach((player) => {
    if (!player) return;
    if (!((Number(player.myShares) || 0) > 0 || (Number(player.oppShares) || 0) > 0)) return;
    const key = String(player.cardKey || player.name || '').trim();
    if (!key) return;
    const phase = String(player.gameStatus || '').toUpperCase();
    const previous = previousPhases?.[key];
    if (didCrossLiveToFinal(previous, phase)) {
      const delta = standoutDelta(player);
      if (delta == null) {
        nextPhases[key] = previous;
        return;
      }
      nextPhases[key] = phase;
      if (isSignificantStandout(delta)) born.push(player);
      return;
    }
    if (phase) nextPhases[key] = phase;
  });
  return { nextPhases, born };
}

export function readPlayerPhases(week) {
  const raw = readJson(PHASE_KEY, null);
  if (!raw || Number(raw.week) !== Number(week) || !raw.phases || typeof raw.phases !== 'object') {
    return {};
  }
  return { ...raw.phases };
}

export function writePlayerPhases(week, phases) {
  const entries = Object.entries(phases || {}).slice(0, 400);
  writeJson(PHASE_KEY, { week: Number(week), phases: Object.fromEntries(entries) });
}
