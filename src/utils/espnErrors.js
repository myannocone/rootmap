function cleanCookieValue(value, name, { decode = false } = {}) {
  let text = String(value || '').trim().replace(new RegExp(`^${name}=`, 'i'), '').trim();
  text = text.replace(/^["']|["']$/g, '');
  if (decode && text.includes('%')) {
    try {
      text = decodeURIComponent(text);
    } catch {
      // keep the pasted value
    }
  }
  return text.replace(/[\r\n]/g, '').trim();
}

function withSwidBraces(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (text.startsWith('{') && text.endsWith('}')) return text;
  if (/^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/.test(text)) {
    return `{${text}}`;
  }
  return text;
}

export function espnSessionCookies(swid, espnS2) {
  // SWID is stored with curly braces. espn_s2 is forwarded exactly, including any % sequences.
  const swidValue = withSwidBraces(cleanCookieValue(swid, 'SWID', { decode: true }));
  const s2Value = cleanCookieValue(espnS2, 'espn_s2', { decode: false });
  if (!swidValue && !s2Value) return null;
  if (!swidValue || !s2Value) {
    throw new Error('Enter both SWID and espn_s2, or leave both blank.');
  }
  return { swid: swidValue, espnS2: s2Value };
}

export function resolveEspnLeagueCookies({
  swid = '',
  espnS2 = '',
  fallbackSwid = '',
  fallbackS2 = ''
} = {}) {
  const typed = espnSessionCookies(swid, espnS2);
  if (typed) return typed;
  return espnSessionCookies(fallbackSwid, fallbackS2);
}

export function espnTransportError(error) {
  const name = String(error?.name || '');
  const message = String(error?.message || error || '');
  const timedOut = name === 'AbortError'
    || name === 'TimeoutError'
    || /timeout|timed out|aborted/i.test(message);
  const wrapped = new Error(timedOut
    ? 'ESPN request timed out. Check your connection and try again.'
    : 'Network error reaching ESPN. Check your connection and try again.');
  wrapped.code = timedOut ? 'ESPN_TIMEOUT' : 'ESPN_NETWORK';
  return wrapped;
}

export function espnHttpError({ status, body, hadSession = false } = {}) {
  const code = Number(status) || 0;
  const detailType = String(body?.details?.[0]?.type || '');
  const detailMessage = String(body?.messages?.[0] || body?.error || '').trim();
  const reason = String(body?.reason || '');
  if (reason === 'timeout' || code === 504) {
    const error = new Error(`ESPN request timed out (HTTP ${code || 504}). Check your connection and try again.`);
    error.status = code || 504;
    error.code = 'ESPN_TIMEOUT';
    return error;
  }
  if (reason === 'network' || code === 502) {
    const detail = String(body?.detail || '').trim();
    const http = code || 502;
    const error = new Error(detail
      ? `Network error reaching ESPN (HTTP ${http}): ${detail}`
      : `Network error reaching ESPN (HTTP ${http}). Check your connection and try again.`);
    error.status = http;
    error.code = 'ESPN_NETWORK';
    return error;
  }
  const unauthorized = code === 401 || code === 403 || detailType === 'AUTH_LEAGUE_NOT_VISIBLE';
  if (unauthorized) {
    const http = code || 401;
    if (hadSession) {
      const error = new Error(`ESPN returned HTTP ${http}. ESPN rejected that SWID and espn_s2. They may be missing or expired. Sign in again or paste both cookies.`);
      error.status = http;
      error.code = 'ESPN_SESSION_EXPIRED';
      return error;
    }
    const error = new Error(`ESPN returned HTTP ${http}. This private league needs SWID and espn_s2. Sign in, or paste both cookies below.`);
    error.status = http;
    return error;
  }
  if (code === 404 || detailType === 'GENERAL_NOT_FOUND') {
    const error = new Error(`ESPN returned HTTP ${code || 404}. League ID not found.`);
    error.status = code || 404;
    return error;
  }
  const extra = detailMessage ? `: ${detailMessage}` : '.';
  const error = new Error(`ESPN request failed (HTTP ${code || 'unknown'})${extra}`);
  error.status = code;
  return error;
}
