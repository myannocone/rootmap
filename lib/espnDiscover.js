const URL_ID_PATTERNS = [
  /[?&]leagueId=(\d+)/i,
  /\/leagues\/(\d+)/i,
  /\/league\/(\d+)/i
];

const URL_FIELD_NAMES = new Set([
  'href',
  'url',
  'link',
  'webUrl',
  'leagueUrl',
  'target',
  'canonicalUrl'
]);

function normalizeNumericId(value) {
  const text = String(value ?? '').trim();
  return /^\d+$/.test(text) ? text : '';
}

export function extractLeagueIdFromText(text) {
  const raw = String(text || '');
  if (!raw) return '';
  for (const pattern of URL_ID_PATTERNS) {
    const match = raw.match(pattern);
    if (match?.[1]) return match[1];
  }
  return '';
}

function nestedObjects(node) {
  return [
    node,
    node?.group,
    node?.entry,
    node?.preference,
    node?.metadata
  ].filter((item) => item && typeof item === 'object' && !Array.isArray(item));
}

export function resolveFflLeagueId(node) {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return '';

  for (const obj of nestedObjects(node)) {
    for (const key of ['leagueId', 'groupId', 'id']) {
      const id = normalizeNumericId(obj[key]);
      if (id) return id;
    }
  }

  const urlStrings = [];
  const walk = (value, depth) => {
    if (depth > 5 || value == null) return;
    if (typeof value === 'string') {
      urlStrings.push(value);
      return;
    }
    if (typeof value !== 'object') return;
    if (Array.isArray(value)) {
      value.forEach((item) => walk(item, depth + 1));
      return;
    }
    Object.entries(value).forEach(([key, child]) => {
      if (URL_FIELD_NAMES.has(key) && typeof child === 'string') {
        urlStrings.push(child);
        return;
      }
      if (key === 'href' || key === 'url' || key.endsWith('Url') || key.endsWith('Href')) {
        if (typeof child === 'string') urlStrings.push(child);
        return;
      }
      walk(child, depth + 1);
    });
  };
  walk(node, 0);

  for (const text of urlStrings) {
    const fromUrl = extractLeagueIdFromText(text);
    if (fromUrl) return fromUrl;
  }
  return '';
}

function leagueAbbrev(node) {
  return String(node?.abbrev || node?.gameAbbrev || node?.game || '').toLowerCase();
}

function isFflNode(node, inheritedAbbrev) {
  const own = leagueAbbrev(node);
  if (own === 'ffl') return true;
  if (own && own !== 'ffl') return false;
  return inheritedAbbrev === 'ffl';
}

function leagueDisplayName(node) {
  return String(
    node?.groupName
    || node?.leagueName
    || node?.name
    || node?.group?.groupName
    || node?.group?.name
    || node?.entry?.leagueName
    || node?.entry?.name
    || ''
  ).trim();
}

export function collectFflLeagues(node, inheritedAbbrev, found) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((item) => collectFflLeagues(item, inheritedAbbrev, found));
    return;
  }

  const own = leagueAbbrev(node);
  const nextInherited = own === 'ffl' ? 'ffl' : (own ? '' : inheritedAbbrev);

  if (isFflNode(node, inheritedAbbrev)) {
    const leagueId = resolveFflLeagueId(node);
    if (leagueId && !found.has(leagueId)) {
      found.set(leagueId, {
        id: leagueId,
        leagueId,
        name: leagueDisplayName(node)
      });
    }
  }

  Object.values(node).forEach((value) => collectFflLeagues(value, nextInherited, found));
}

export function discoverFflLeaguesFromFanPayload(body) {
  const found = new Map();
  collectFflLeagues(body, '', found);
  return [...found.values()];
}