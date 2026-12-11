import {
  inspectYahooPayload,
  resolveYahooAccessToken,
  requestIsSecure,
  yahooTokenSetCookieHeaders
} from '../lib/yahooFantasy.js';
import { probeYahooUrl } from '../lib/yahooUpstream.js';
import { yahooSyncErrorJson } from '../lib/yahooSyncErrors.js';

function bearerFrom(req) {
  const header = String(req.headers?.authorization || '');
  if (!header) return '';
  return header.replace(/^Bearer\s+/i, '').trim();
}

function wantsInspectYahoo(req) {
  const value = req.query?.inspectYahoo ?? req.query?.inspect;
  return value === '1' || value === 'true' || value === 'yes';
}

function yahooProbeUrl(req) {
  const explicit = req.query?.yahooUrl ?? req.query?.url;
  if (explicit) return String(explicit).trim();
  const probe = req.query?.yahooProbe ?? req.query?.probeYahoo;
  if (probe !== '1' && probe !== 'true' && probe !== 'yes') return '';
  return 'https://football.fantasysports.yahoo.com/f1';
}

function weekFrom(req) {
  const week = Number(req.query?.week);
  return week >= 1 && week <= 18 ? week : undefined;
}

export default async function handler(req, res) {
  const clientId = process.env.YAHOO_CLIENT_ID || 'NOT_SET';
  const redirectUri = process.env.YAHOO_REDIRECT_URI || 'NOT_SET';

  // Mask the middle of the ID for privacy but show prefix/suffix/length
  const preview = clientId.length > 8
    ? `${clientId.substring(0, 6)}...${clientId.substring(clientId.length - 4)} (length: ${clientId.length})`
    : clientId;

  const base = {
    hasClientId: clientId !== 'NOT_SET',
    clientPreview: preview,
    redirectUri
  };

  const probeTarget = yahooProbeUrl(req);
  if (probeTarget) {
    try {
      const bearer = bearerFrom(req);
      let accessToken = bearer;
      if (!accessToken) {
        const resolved = await resolveYahooAccessToken(req, { forceRefresh: true });
        accessToken = resolved.accessToken;
      }
      const probe = await probeYahooUrl(probeTarget, {
        bearer: accessToken,
        cookie: req.headers?.cookie || ''
      });
      return res.status(200).json({
        ...base,
        yahooProbe: true,
        targetUrl: probeTarget,
        ...probe
      });
    } catch (err) {
      const { status, body } = yahooSyncErrorJson(err);
      return res.status(status).json({ ...base, yahooProbe: true, ...body });
    }
  }

  if (!wantsInspectYahoo(req)) {
    return res.status(200).json(base);
  }

  const secure = requestIsSecure(req);
  const bearer = bearerFrom(req);
  const week = weekFrom(req);

  try {
    let accessToken = bearer;
    let refreshed = null;
    if (!accessToken) {
      const resolved = await resolveYahooAccessToken(req, { forceRefresh: true });
      accessToken = resolved.accessToken;
      refreshed = resolved.tokenData;
    } else {
      try {
        const resolved = await resolveYahooAccessToken(req, { forceRefresh: true });
        if (resolved?.accessToken) {
          accessToken = resolved.accessToken;
          refreshed = resolved.tokenData;
        }
      } catch {
        // keep bearer
      }
    }

    if (!accessToken) {
      return res.status(401).json({
        ...base,
        error: 'Missing Yahoo access token. Connect Yahoo again, then retry /api/debug?inspectYahoo=1'
      });
    }

    const inspect = await inspectYahooPayload(accessToken, { week });
    if (refreshed?.access_token) {
      res.setHeader('Set-Cookie', yahooTokenSetCookieHeaders(secure, refreshed));
    }
    return res.status(200).json({
      ...base,
      inspectYahoo: true,
      ...inspect
    });
  } catch (err) {
    const { status, body } = yahooSyncErrorJson(err);
    return res.status(status).json({
      ...base,
      ...body
    });
  }
}