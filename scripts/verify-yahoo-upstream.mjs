/**
 * Yahoo upstream timeout + fail-fast guardrails (no network).
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertYahooUpstreamOk,
  isYahooFailFastHttpStatus,
  isYahooLoginRedirectUrl,
  YAHOO_FETCH_TIMEOUT_MS
} from '../lib/yahooUpstream.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(YAHOO_FETCH_TIMEOUT_MS === 7000, 'timeout is 7s');
assert(isYahooLoginRedirectUrl('https://login.yahoo.com/'), 'login host');
assert(isYahooLoginRedirectUrl('https://consent.yahoo.com/v2/collectConsent'), 'consent host');
assert(isYahooLoginRedirectUrl('https://guce.yahoo.com/copyline'), 'guce host');
assert(!isYahooLoginRedirectUrl('https://football.fantasysports.yahoo.com/f1/1/matchup'), 'matchup ok');
assert(isYahooFailFastHttpStatus(403), '403');
assert(isYahooFailFastHttpStatus(429), '429');
assert(isYahooFailFastHttpStatus(999), '999');
assert(isYahooFailFastHttpStatus(503), '503');
assert(!isYahooFailFastHttpStatus(401), '401 not fail-fast');

let threw = false;
try {
  assertYahooUpstreamOk({ status: 503, url: 'https://fantasysports.yahooapis.com/x' });
} catch (err) {
  threw = true;
  assert(err.code === 'YAHOO_BLOCKED_OR_LOGIN_REQUIRED', err.code);
}
assert(threw, '503 throws blocked code');

const fantasy = readFileSync(join(root, 'lib/yahooFantasy.js'), 'utf8');
assert(fantasy.includes('yahooUpstreamFetch'), 'yahooFantasy uses timed fetch');
assert(fantasy.includes('Promise.allSettled'), 'parallel Yahoo fetches');

const sync = readFileSync(join(root, 'api/sync.js'), 'utf8');
assert(sync.includes('yahooSyncErrorJson'), 'sync maps structured Yahoo errors');

const debug = readFileSync(join(root, 'api/debug.js'), 'utf8');
assert(debug.includes('yahooProbe'), 'debug exposes Yahoo probe mode');
assert(debug.includes('probeYahooUrl'), 'debug calls probe helper');

console.log('verify-yahoo-upstream: ok');