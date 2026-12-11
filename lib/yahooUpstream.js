export const YAHOO_FETCH_TIMEOUT_MS = 7000;

const YAHOO_WEB_USER_AGENT = 'Mozilla/5.0 (compatible; RootMap/1.0; +https://rootmap-wine.vercel.app)';

export function isYahooLoginRedirectUrl(url) {
  try {
    const host = new URL(String(url)).hostname.toLowerCase();
    return host === 'login.yahoo.com' || host.endsWith('.login.yahoo.com')
      || host === 'consent.yahoo.com' || host.endsWith('.consent.yahoo.com')
      || host === 'guce.yahoo.com' || host.endsWith('.guce.yahoo.com');
  } catch {
    return false;
  }
}

export function isYahooFailFastHttpStatus(status) {
  const code = Number(status);
  return code === 403 || code === 429 || code === 999 || (code >= 500 && code <= 599);
}

export function isYahooBlockingOrLoginError(err) {
  if (!err) return false;
  if (err.code === 'YAHOO_BLOCKED_OR_LOGIN_REQUIRED') return true;
  const status = Number(err.status ?? err.upstreamStatus);
  return status === 401 || status === 403 || isYahooFailFastHttpStatus(status);
}

export function yahooBlockedOrLoginError(response, { finalUrl, message } = {}) {
  const resolvedUrl = String(finalUrl || response?.url || '');
  const upstreamStatus = Number(response?.status) || 0;
  const detail = message
    || (isYahooLoginRedirectUrl(resolvedUrl)
      ? 'Yahoo redirected to sign-in. Connect Yahoo again or use Paste Matchup.'
      : `Yahoo blocked or unavailable (HTTP ${upstreamStatus}). Connect Yahoo again or use Paste Matchup.`);
  const error = new Error(detail);
  error.code = 'YAHOO_BLOCKED_OR_LOGIN_REQUIRED';
  error.status = isYahooLoginRedirectUrl(resolvedUrl) ? 403 : (upstreamStatus || 403);
  error.upstreamStatus = upstreamStatus;
  error.finalUrl = resolvedUrl;
  return error;
}

/**
 * Inspect the upstream response before parsing. Throws a structured error when Yahoo blocks
 * the request or sends the client to a login/consent interstitial.
 */
export function assertYahooUpstreamOk(response, { finalUrl } = {}) {
  const resolvedUrl = String(finalUrl || response?.url || '');
  if (isYahooLoginRedirectUrl(resolvedUrl)) {
    throw yahooBlockedOrLoginError(response, { finalUrl: resolvedUrl });
  }
  if (isYahooFailFastHttpStatus(response?.status)) {
    throw yahooBlockedOrLoginError(response, { finalUrl: resolvedUrl });
  }
}

export function yahooProbeHeaders({ bearer = '', cookie = '' } = {}) {
  const headers = {
    'User-Agent': YAHOO_WEB_USER_AGENT,
    Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9'
  };
  const token = String(bearer || '').trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  const cookieHeader = String(cookie || '').trim();
  if (cookieHeader) headers.Cookie = cookieHeader;
  return headers;
}

/**
 * Timed fetch to any Yahoo host (Fantasy API, login OAuth, or football.fantasysports HTML).
 */
export async function yahooUpstreamFetch(url, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), YAHOO_FETCH_TIMEOUT_MS);
  const started = Date.now();
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      redirect: init.redirect ?? 'follow'
    });
    return {
      response,
      finalUrl: response.url,
      latencyMs: Date.now() - started
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutError = new Error(`Yahoo request timed out after ${YAHOO_FETCH_TIMEOUT_MS}ms.`);
      timeoutError.code = 'YAHOO_TIMEOUT';
      timeoutError.status = 504;
      timeoutError.finalUrl = String(url);
      throw timeoutError;
    }
    const networkError = new Error(err?.message || 'Network error reaching Yahoo.');
    networkError.code = 'YAHOO_NETWORK';
    networkError.status = 502;
    networkError.finalUrl = String(url);
    throw networkError;
  } finally {
    clearTimeout(timer);
  }
}

/** Lightweight probe for /api/debug — same headers/cookies the sync path would use. */
export async function probeYahooUrl(targetUrl, { bearer = '', cookie = '' } = {}) {
  const url = String(targetUrl || '').trim();
  if (!url) {
    const error = new Error('Missing yahooUrl query parameter.');
    error.status = 400;
    throw error;
  }
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    const error = new Error('yahooUrl is not a valid URL.');
    error.status = 400;
    throw error;
  }
  if (!parsed.hostname.toLowerCase().includes('yahoo.com')) {
    const error = new Error('yahooUrl must be a Yahoo host.');
    error.status = 400;
    throw error;
  }
  const { response, finalUrl, latencyMs } = await yahooUpstreamFetch(url, {
    headers: yahooProbeHeaders({ bearer, cookie })
  });
  const text = await response.text();
  const blocked = isYahooLoginRedirectUrl(finalUrl) || isYahooFailFastHttpStatus(response.status);
  return {
    httpStatus: response.status,
    finalUrl,
    latencyMs,
    htmlPreview: text.slice(0, 300),
    blocked,
    ...(blocked ? {
      code: 'YAHOO_BLOCKED_OR_LOGIN_REQUIRED',
      upstreamStatus: response.status
    } : {})
  };
}