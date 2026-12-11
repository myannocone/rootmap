import { yahooProbeHeaders, yahooUpstreamFetch } from '../../lib/yahooUpstream.js';

export default async function handler(req, res) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'Missing or malformed Authorization token' }));
  }

  const token = authHeader.split(' ')[1];
  const customHeaders = {
    ...yahooProbeHeaders({ bearer: token }),
    Accept: 'application/json'
  };

  try {
    const testEndpoints = [
      'https://fantasysports.yahooapis.com/fantasy/v2/users;use_login=1/games;game_keys=nfl/leagues?format=json',
      'https://fantasysports.yahooapis.com/fantasy/v2/users;use_login=1/games;game_keys=nfl/teams?format=json',
      'https://fantasysports.yahooapis.com/fantasy/v2/game/nfl?format=json'
    ];

    const attempts = await Promise.allSettled(testEndpoints.map(async (url) => {
      const { response } = await yahooUpstreamFetch(url, { headers: customHeaders });
      const text = await response.text();
      return { status: response.status, url, body: text, ok: response.ok };
    }));

    let result = null;
    let successfulUrl = '';
    for (const outcome of attempts) {
      if (outcome.status !== 'fulfilled') continue;
      const hit = outcome.value;
      if (hit.ok) {
        result = hit;
        successfulUrl = hit.url;
        break;
      }
      if (!result) result = hit;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({
      debug: true,
      httpStatus: result?.status || 500,
      targetUrl: successfulUrl || result?.url,
      rawLength: result?.body?.length || 0,
      rawPayload: result?.body || 'No response body'
    }));
  } catch (err) {
    res.statusCode = err?.status || 500;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({
      error: 'Endpoint failure',
      code: err?.code,
      message: err.message
    }));
  }
}