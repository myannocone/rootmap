export function yahooSyncErrorJson(err) {
  const status = err?.status && Number.isFinite(Number(err.status)) ? Number(err.status) : 500;
  if (err?.code === 'YAHOO_BLOCKED_OR_LOGIN_REQUIRED') {
    return {
      status,
      body: {
        code: 'YAHOO_BLOCKED_OR_LOGIN_REQUIRED',
        error: err.message,
        upstreamStatus: err.upstreamStatus ?? status,
        finalUrl: err.finalUrl || ''
      }
    };
  }
  if (err?.code === 'YAHOO_TIMEOUT') {
    return {
      status: 504,
      body: {
        code: 'YAHOO_TIMEOUT',
        error: err.message || 'Yahoo request timed out.'
      }
    };
  }
  return {
    status,
    body: {
      error: err?.message || 'Internal sync failure',
      details: err?.message
    }
  };
}