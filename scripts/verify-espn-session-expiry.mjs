/**
 * ESPN cookie expiry: dead SWID / espn_s2 are flagged, and imported leagues stay put.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const loginSource = readFileSync(join(root, 'src/utils/espnLogin.js'), 'utf8');
const apiSource = readFileSync(join(root, 'src/utils/espnDirectApi.js'), 'utf8');
const errorSource = readFileSync(join(root, 'src/utils/espnErrors.js'), 'utf8');
const upstreamSource = readFileSync(join(root, 'lib/espnUpstream.js'), 'utf8');
const routeSource = readFileSync(join(root, 'api/espn.js'), 'utf8');
const swiftSource = readFileSync(join(root, 'ios/App/App/EspnLoginPlugin.swift'), 'utf8');
const appSource = readFileSync(join(root, 'src/App.jsx'), 'utf8');
const viteSource = readFileSync(join(root, 'vite.config.js'), 'utf8');

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }

  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }

  setItem(key, value) {
    this.map.set(String(key), String(value));
  }

  removeItem(key) {
    this.map.delete(String(key));
  }
}

function loadEspnLogin() {
  const transformed = loginSource
    .replace(/import\s*\{[^}]+\}\s*from\s*'@capacitor\/core';/, 'const registerPlugin = () => ({ login() { return Promise.resolve(); } });')
    .replaceAll('export const ', 'const ')
    .replaceAll('export function ', 'function ');
  const factory = new Function(`${transformed}
    return {
      ESPN_SESSION_EXPIRED_HINT,
      readEspnSession,
      readEspnLeagueIdentity,
      writeEspnSession,
      invalidateEspnSession,
      clearEspnSession,
      isEspnSessionExpired,
      isEspnSessionRejected
    };
  `);
  return factory();
}

globalThis.localStorage = new MemoryStorage();
const espn = loadEspnLogin();

const leaguesBefore = JSON.stringify([{ id: 'espn-1', espnLeagueId: '99', espnTeamId: '2', name: 'Keep me' }]);
localStorage.setItem('rootmap_leagues', leaguesBefore);

espn.writeEspnSession({ swid: '{ABC}', espnS2: 'secret-s2', leagueId: '99', teamId: '2' });
const live = espn.readEspnSession();
assert(live?.swid === '{ABC}' && live?.espnS2 === 'secret-s2', 'live session returns both cookies');
assert(espn.isEspnSessionExpired() === false, 'fresh session is not expired');

espn.invalidateEspnSession();
assert(espn.readEspnSession() === null, 'expired session does not return cookies');
assert(espn.isEspnSessionExpired() === true, 'expired flag is set');
const identity = espn.readEspnLeagueIdentity();
assert(identity.leagueId === '99' && identity.teamId === '2', 'league identity survives expiry');
const stored = JSON.parse(localStorage.getItem('rootmap_espn_session'));
assert(stored.expired === true, 'rootmap_espn_session is flagged expired');
assert(stored.swid === '' && stored.espnS2 === '', 'dead cookies are cleared');
assert(localStorage.getItem('rootmap_leagues') === leaguesBefore, 'invalidate does not touch rootmap_leagues');

espn.writeEspnSession({ swid: '{NEW}', espnS2: 'fresh-s2', leagueId: '99', teamId: '2' });
assert(espn.readEspnSession()?.espnS2 === 'fresh-s2', 'a new sign-in replaces the expired pair');
assert(espn.isEspnSessionExpired() === false, 'a new sign-in clears the expired flag');
assert(JSON.parse(localStorage.getItem('rootmap_espn_session')).expired !== true, 'stored record drops the expired flag');

espn.invalidateEspnSession();
espn.clearEspnSession();
assert(espn.readEspnSession() === null, 'clear drops SWID and espn_s2');
assert(espn.isEspnSessionExpired() === false, 'clear lets the next sign-in start fresh');
assert(localStorage.getItem('rootmap_espn_session') === null, 'clear removes rootmap_espn_session');
assert(localStorage.getItem('rootmap_leagues') === leaguesBefore, 'clear does not touch rootmap_leagues');
espn.writeEspnSession({ swid: '{AFTER-RESET}', espnS2: 'after-clear', leagueId: '171013', teamId: '4' });
const afterReset = espn.readEspnSession();
assert(afterReset?.swid === '{AFTER-RESET}' && afterReset?.espnS2 === 'after-clear', 'sign-in after a data reset persists both cookies');
assert(espn.isEspnSessionExpired() === false, 'sign-in after a data reset is not expired');

const rejected = new Error('ESPN rejected that SWID and espn_s2. Copy both cookies again from espn.com.');
rejected.status = 401;
rejected.code = 'ESPN_SESSION_EXPIRED';
assert(espn.isEspnSessionRejected(rejected), '401 with a session code is rejected');
const forbidden = new Error('ESPN rejected that SWID and espn_s2. Copy both cookies again from espn.com.');
forbidden.status = 403;
assert(espn.isEspnSessionRejected(forbidden), '403 cookie rejection is rejected');
const privateLeague = new Error("This ESPN league is private. Ask your commissioner to set 'Viewable to Public' or use the Desktop Extension.");
privateLeague.status = 401;
assert(!espn.isEspnSessionRejected(privateLeague), 'private-league 401 is not a dead session');
const other = new Error('ESPN request failed (500).');
other.status = 500;
assert(!espn.isEspnSessionRejected(other), 'other ESPN failures stay retryable');

assert(errorSource.includes("error.code = 'ESPN_SESSION_EXPIRED'"), 'league fetch marks 401/403 session rejection');
assert(errorSource.includes('error.status = http'), 'league fetch keeps the HTTP status');
assert(apiSource.includes('espnHttpError'), 'league fetch reports the HTTP diagnostic');
assert(apiSource.includes('espnTransportError'), 'league fetch reports network and timeout failures');
assert(errorSource.includes('ESPN returned HTTP'), 'failures include the HTTP status');
assert(errorSource.includes('This private league needs SWID and espn_s2'), 'missing cookies name SWID and espn_s2');
assert(errorSource.includes('rejected that SWID and espn_s2'), 'expired cookies stay recognizable');
assert(errorSource.includes('Network error reaching ESPN'), 'network failures are specific');
assert(errorSource.includes('ESPN request timed out'), 'timeouts are specific');
assert(!appSource.includes('Could not reach ESPN'), 'the generic ESPN banner is gone');
assert(upstreamSource.includes("headers['x-fantasy-filter']"), 'upstream requests send x-fantasy-filter');
assert(upstreamSource.includes('mMatchup') && upstreamSource.includes('mTeam') && upstreamSource.includes('mRoster') && upstreamSource.includes('mSettings'), 'league views include matchup, roster, team, and settings');
assert(routeSource.includes('espnUpstreamHeaders'), 'API route forwards cookies and the fantasy filter');
assert(routeSource.includes('capacitor://localhost'), 'CORS allows the Capacitor iOS origin');
assert(routeSource.includes('http://localhost'), 'CORS allows http://localhost');
assert(routeSource.includes('Cache-Control'), 'CORS allows the cache header that WKWebView sends');
assert(routeSource.includes('detail'), 'proxy failures include the underlying error');
assert(apiSource.includes('CapacitorHttp'), 'native loads use Capacitor HTTP instead of WKWebView cookies');
assert(apiSource.includes('lm-api-reads.fantasy.espn.com'), 'native requests call the ESPN league API');
assert(apiSource.includes('directEspnHeaders'), 'native requests send the Cookie header');
assert(swiftSource.includes('decodePercent: false'), 'native login keeps espn_s2 encoding');
assert(appSource.includes('Advanced / Manual Cookies'), 'cookie fields sit under Advanced / Manual Cookies');
assert(!appSource.includes('Private league: SWID and espn_s2'), 'the raw cookie toggle is not the default label');
assert(viteSource.includes("'^/api/espn/'"), 'dev proxy only forwards /api/espn/ league paths');
assert(apiSource.includes("from '../../lib/espnUpstream.js'"), 'the browser loads the helper outside the ESPN proxy');
assert(routeSource.includes('season') && routeSource.includes('2026'), 'API route keeps the season, defaulting to 2026');
assert(swiftSource.includes('name: "clearSession"'), 'native login can clear stored ESPN cookies');
assert(swiftSource.includes('espn_s2') && swiftSource.includes('SWID'), 'native login still reads both cookies');
assert(appSource.includes('clearEspnSession()'), 'clear data drops the saved ESPN session');
assert(appSource.includes('clearNativeEspnCookies()'), 'clear data drops native ESPN cookies');
assert(appSource.includes('SWID and espn_s2 are on this device'), 'saved cookies are shown in the advanced section');
assert(appSource.includes('isEspnSessionRejected(err)'), 'weekly refresh detects a rejected ESPN session');
assert(appSource.includes('invalidateEspnSession()'), 'weekly refresh flags the stored ESPN session');
assert(appSource.includes('setEspnSessionExpired(true)'), 'weekly refresh marks ESPN expired in state');
assert(appSource.includes('ESPN_SESSION_EXPIRED_HINT'), 'board shows the ESPN reconnect notice');
assert(appSource.includes('handleEspnSessionExpiredTap'), 'reconnect notice is tappable');
assert(appSource.includes("selectConnectTab('espn')"), 'tap opens the ESPN import modal');
assert(!/isEspnSessionRejected[\s\S]{0,400}setLeagues\(/.test(appSource), 'auth failure does not rewrite the league board');
assert(!loginSource.includes('rootmap_leagues'), 'session helper never writes the league board');
assert(loginSource.includes("export const ESPN_FANTASY_URL = 'https://fantasy.espn.com/'"), 'fantasy.espn.com helper url');
assert(appSource.includes('ESPN_FANTASY_URL'), 'advanced cookies still link to fantasy.espn.com');
assert(appSource.includes('Sign in to ESPN'), 'the connect modal leads with Sign in to ESPN');
assert(appSource.includes("espnSigningIn ? 'Signing in…' : 'Sign in to ESPN'"), 'native modal leads with Sign in to ESPN');
assert(appSource.includes('openNativeEspnLogin()'), 'native button still opens EspnLoginPlugin');
assert(appSource.includes('>Load league<') || appSource.includes("espnBusy || 'Load league'"), 'public league load remains');
assert(appSource.includes('Import pasted matchup'), 'yahoo/espn paste import remains');
assert(appSource.includes('Paste an ESPN or Yahoo matchup here'), 'unified paste box remains');

const { espnHttpError, espnTransportError, espnSessionCookies, resolveEspnLeagueCookies } = await import('../src/utils/espnErrors.js');
const { espnFantasyFilter, espnUpstreamHeaders, ESPN_LEAGUE_VIEWS } = await import('../lib/espnUpstream.js');

const missing = espnHttpError({
  status: 401,
  body: { messages: ['You are not authorized to view this League.'], details: [{ type: 'AUTH_LEAGUE_NOT_VISIBLE' }] },
  hadSession: false
});
assert(missing.status === 401, 'private league without cookies keeps HTTP 401');
assert(/SWID and espn_s2/.test(missing.message), 'private league without cookies asks for both cookies');
assert(!espn.isEspnSessionRejected(missing), 'missing cookies are not a dead session');

const expired = espnHttpError({ status: 403, hadSession: true });
assert(expired.code === 'ESPN_SESSION_EXPIRED' && expired.status === 403, 'rejected cookies keep status and session code');
assert(espn.isEspnSessionRejected(expired), '403 with a session is rejected');

const missingLeague = espnHttpError({ status: 404, body: { details: [{ type: 'GENERAL_NOT_FOUND' }] } });
assert(/HTTP 404/.test(missingLeague.message), '404 names the status');

const timedOut = espnTransportError(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
assert(timedOut.code === 'ESPN_TIMEOUT', 'aborted requests are timeouts');
const offline = espnTransportError(new TypeError('Failed to fetch'));
assert(offline.code === 'ESPN_NETWORK' && !/Could not reach ESPN/.test(offline.message), 'network errors are specific');

const pair = espnSessionCookies('SWID=%7BABC%7D', 'espn_s2=secret');
assert(pair.swid === '{ABC}' && pair.espnS2 === 'secret', 'SWID braces are restored and plain espn_s2 is kept');
const exact = espnSessionCookies('{11111111-2222-3333-4444-555555555555}', 'abc%2Bdef%2F==');
assert(exact.swid === '{11111111-2222-3333-4444-555555555555}', 'SWID keeps curly braces');
assert(exact.espnS2 === 'abc%2Bdef%2F==', 'espn_s2 keeps exact percent-encoding');
const bare = espnSessionCookies('11111111-2222-3333-4444-555555555555', 'tok%2B');
assert(bare.swid === '{11111111-2222-3333-4444-555555555555}', 'a bare SWID is wrapped in curly braces');
assert(bare.espnS2 === 'tok%2B', 'espn_s2 percent sequences are not decoded');
assert(resolveEspnLeagueCookies({ fallbackSwid: '{FALL}', fallbackS2: 'back' })?.espnS2 === 'back', 'blank fields fall back to the saved pair');
assert(resolveEspnLeagueCookies({ swid: '{TYPED}', espnS2: 'typed', fallbackSwid: '{FALL}', fallbackS2: 'back' })?.swid === '{TYPED}', 'typed cookies win over the saved pair');

const filter = JSON.parse(espnFantasyFilter(12));
assert(filter.schedule.filterMatchupPeriodIds.value[0] === 12, 'fantasy filter scopes week 12');
assert(filter.players.filterStatsForCurrentSeasonScoringPeriodId.value[0] === 12, 'fantasy filter scopes scoring period 12');
const headers = espnUpstreamHeaders({ swid: '{ABC}', espnS2: 'secret-s2', week: 12 });
assert(headers.Cookie === 'SWID={ABC}; espn_s2=secret-s2;', 'upstream cookie header sends SWID and espn_s2');
const encodedHeaders = espnUpstreamHeaders({ swid: '{ABC}', espnS2: 'abc%2Bdef', week: 12 });
assert(encodedHeaders.Cookie === 'SWID={ABC}; espn_s2=abc%2Bdef;', 'espn_s2 encoding is forwarded unchanged');
assert(ESPN_LEAGUE_VIEWS.slice(0, 4).join(',') === 'mMatchup,mRoster,mTeam,mSettings', 'private league views lead with matchup, roster, team, and settings');
assert(headers['x-fantasy-filter'] === espnFantasyFilter(12), 'upstream header includes x-fantasy-filter');
assert(ESPN_LEAGUE_VIEWS.includes('mMatchup') && ESPN_LEAGUE_VIEWS.includes('mTeam') && ESPN_LEAGUE_VIEWS.includes('mRoster'), 'views include mMatchup, mTeam, and mRoster');

const handler = (await import('../api/espn.js')).default;
function mockRes() {
  const headers = {};
  return {
    headers,
    statusCode: 0,
    body: '',
    setHeader(name, value) { headers[String(name).toLowerCase()] = value; },
    end(payload) { this.body = payload == null ? '' : String(payload); }
  };
}
const preflight = mockRes();
await handler({
  method: 'OPTIONS',
  headers: { origin: 'capacitor://localhost' },
  url: '/api/espn'
}, preflight);
assert(preflight.statusCode === 204, 'OPTIONS preflight succeeds');
assert(preflight.headers['access-control-allow-origin'] === 'capacitor://localhost', 'preflight echoes capacitor://localhost');
assert(/cache-control/i.test(preflight.headers['access-control-allow-headers']), 'preflight allows Cache-Control');
const localhost = mockRes();
await handler({
  method: 'GET',
  headers: { origin: 'http://localhost' },
  url: '/api/espn?leagueId=',
  query: { leagueId: '' }
}, localhost);
assert(localhost.headers['access-control-allow-origin'] === 'http://localhost', 'http://localhost is an allowed origin');
assert(localhost.statusCode === 400, 'a missing league id returns HTTP 400');

const proxied = espnHttpError({
  status: 502,
  body: { error: 'Network error reaching ESPN.', detail: 'connect ECONNRESET', reason: 'network' }
});
assert(proxied.status === 502, 'proxy network failures keep HTTP 502');
assert(/ECONNRESET/.test(proxied.message), 'proxy network failures surface the underlying error');
assert(/HTTP 502/.test(proxied.message), 'proxy network failures name the HTTP status');

console.log('espn session expiry checks passed');
