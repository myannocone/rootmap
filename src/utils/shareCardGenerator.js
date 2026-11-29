import { playerPosTeamLabel } from './playerIdentity.js';
import { canonTeamCode, normalizePlayerMatchName } from './playerTeam.js';
import { cleanYahooPlayerName } from './yahooPaste.js';

const DESIGN_WIDTH = 1080;
const DESIGN_HEIGHT = 1350;
const CARD_SCALE = 2;
const CARD_WIDTH = DESIGN_WIDTH * CARD_SCALE;
const CARD_HEIGHT = DESIGN_HEIGHT * CARD_SCALE;
const FOOTER_RULE_INSET = 88;
const FONT = 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

const EMERALD = '#10B981';
const CRIMSON = '#F43F5E';
const AMBER = '#F59E0B';
const ICE = '#38BDF8';

const HEADSHOT_INDEX_KEY = 'rootmap_sleeper_headshot_index_v1';

const TEAM_ACCENT = {
  ARI: { bg: '#A5ACAF', fg: '#111111' },
  ATL: { bg: '#A71930', fg: '#FFFFFF' },
  BAL: { bg: '#9E7C0C', fg: '#FFFFFF' },
  BUF: { bg: '#C60C30', fg: '#FFFFFF' },
  CAR: { bg: '#BFC0BF', fg: '#0085CA' },
  CHI: { bg: '#C83803', fg: '#FFFFFF' },
  CIN: { bg: '#FB4F14', fg: '#111111' },
  CLE: { bg: '#FF3C00', fg: '#FFFFFF' },
  DAL: { bg: '#869397', fg: '#041E42' },
  DEN: { bg: '#FB4F14', fg: '#FFFFFF' },
  DET: { bg: '#B0B7BC', fg: '#0076B6' },
  GB: { bg: '#FFB612', fg: '#203731' },
  HOU: { bg: '#A71930', fg: '#FFFFFF' },
  IND: { bg: '#A2AAAD', fg: '#002C5F' },
  JAX: { bg: '#D7A22A', fg: '#111111' },
  KC: { bg: '#FFB81C', fg: '#E31837' },
  LAC: { bg: '#FFC20E', fg: '#0080C6' },
  LAR: { bg: '#FFA300', fg: '#003594' },
  LV: { bg: '#A5ACAF', fg: '#111111' },
  MIA: { bg: '#FC4C02', fg: '#FFFFFF' },
  MIN: { bg: '#FFC62F', fg: '#4F2683' },
  NE: { bg: '#C60C30', fg: '#FFFFFF' },
  NO: { bg: '#D3BC8D', fg: '#101820' },
  NYG: { bg: '#A71930', fg: '#FFFFFF' },
  NYJ: { bg: '#FFFFFF', fg: '#125740' },
  PHI: { bg: '#A5ACAF', fg: '#004C54' },
  PIT: { bg: '#FFB612', fg: '#101820' },
  SEA: { bg: '#69BE28', fg: '#002244' },
  SF: { bg: '#B3995D', fg: '#AA0000' },
  TB: { bg: '#34302B', fg: '#FF7900' },
  TEN: { bg: '#4B92DB', fg: '#0C2340' },
  WAS: { bg: '#FFB612', fg: '#5A1414' },
  WSH: { bg: '#FFB612', fg: '#5A1414' }
};

function finiteNumber(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function clockIsLive(clock) {
  const text = String(clock || '');
  return /\b(Q[1-4]|1st|2nd|3rd|4th|OT|Halftime)\b/i.test(text) || /\bLIVE\b/i.test(text);
}

function formatPoints(value) {
  const number = finiteNumber(value) ?? 0;
  return (Math.round(number * 10) / 10).toFixed(1);
}

function formatSigned(value) {
  const rounded = Math.round(Number(value) * 10) / 10;
  const body = Math.abs(rounded).toFixed(1);
  if (rounded > 0) return `+${body}`;
  if (rounded < 0) return `-${body}`;
  return '0.0';
}

function hexAlpha(hex, alpha) {
  const raw = String(hex || '').replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((ch) => ch + ch).join('') : raw;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return `rgba(148, 163, 184, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function shadeColor(hex, amount) {
  const raw = String(hex || '').replace('#', '');
  const num = Number.parseInt(raw, 16);
  if (!Number.isFinite(num)) return hex;
  const channel = (shift) => Math.min(255, Math.max(0, ((num >> shift) & 255) + amount));
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function uniqueLeagues(entries) {
  const seen = new Set();
  const out = [];
  for (const entry of entries || []) {
    const name = String(entry?.league || entry?.name || entry?.leagueName || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ league: name, opponent: entry?.opponent || '' });
  }
  return out;
}

function exposureOf(player) {
  const forLeagues = uniqueLeagues(player?.myLeagues);
  const againstLeagues = uniqueLeagues(player?.oppLeagues);
  const forCount = forLeagues.length || Number(player?.myShares) || 0;
  const againstCount = againstLeagues.length || Number(player?.oppShares) || 0;
  return {
    forLeagues,
    againstLeagues,
    forCount: forCount > 0 ? forCount : 0,
    againstCount: againstCount > 0 ? againstCount : 0
  };
}

function scoreView(player) {
  const actual = finiteNumber(player?.actualPoints);
  const stored = finiteNumber(player?.points);
  const explicitProj = finiteNumber(player?.projPoints)
    ?? finiteNumber(player?.projectedPoints)
    ?? finiteNumber(player?.projected);
  const bye = Boolean(player?.isBye || player?.gameStatus === 'BYE');
  const live = !bye && (player?.gameStatus === 'IN_PROGRESS' || Boolean(player?.isLive) || clockIsLive(player?.gameClock));
  const finalGame = !bye && (player?.gameStatus === 'FINAL' || Boolean(player?.isFinal));
  const started = !bye && (live || finalGame);
  const proj = explicitProj != null
    ? explicitProj
    : (!started && stored != null && stored !== 0 ? stored : (started ? explicitProj : null));
  if (!started) {
    return {
      live: false,
      bye,
      final: false,
      pregame: true,
      shown: proj ?? 0,
      proj,
      delta: null,
      hasActual: false
    };
  }
  const pointsAreProjection = stored != null && proj != null && stored === proj;
  const shown = actual != null
    ? actual
    : (!pointsAreProjection && stored != null ? stored : 0);
  const delta = proj != null ? shown - proj : null;
  return { live, bye, final: finalGame, pregame: false, shown, proj, delta, hasActual: true };
}

function playerDisplayName(player) {
  const name = String(player?.name || 'Player').trim();
  return name || 'Player';
}

function tenths(value) {
  const number = finiteNumber(value);
  if (number == null) return null;
  return Math.round(number * 10) / 10;
}

function threatPointsLabel(view) {
  const actual = formatPoints(view.shown);
  const proj = view.proj != null ? formatPoints(view.proj) : null;
  if (view.hasActual && proj) return `${actual}/${proj}`;
  if (proj) return `${proj} PROJ`;
  if (view.hasActual) return actual;
  return '—';
}

/**
 * Opponent-facing banter for the share card and the share sheet.
 * League counts and conflict labels stay off this copy.
 */
export function buildPlayerBragLine(player) {
  const view = scoreView(player || {});
  const exposure = exposureOf(player || {});
  const name = playerDisplayName(player);
  const threat = exposure.forCount === 0 && (exposure.againstCount > 0 || Boolean(player?.isThreat));
  const projText = view.proj != null ? formatPoints(view.proj) : '—';
  const actualText = formatPoints(view.shown);
  const shownT = tenths(view.shown);
  const projT = tenths(view.proj);
  const started = !view.bye && !view.pregame;
  const ahead = started && shownT != null && projT != null && shownT > projT;
  const behind = started && shownT != null && projT != null && shownT < projT;

  if (threat) {
    return {
      key: 'enemy',
      tag: 'PUBLIC ENEMY #1',
      color: CRIMSON,
      text: `Public Enemy #1 on the board — ${name} (${threatPointsLabel(view)}). · RootMap`
    };
  }
  if (!view.bye && view.pregame) {
    return {
      key: 'pregame',
      tag: 'LOCKED IN FOR KICKOFF',
      color: AMBER,
      text: `${name} locked in for kickoff (${projText} PROJ). · RootMap`
    };
  }
  if (ahead) {
    return {
      key: 'cooking',
      tag: 'COOKING THE PROJECTION',
      color: EMERALD,
      text: `${name} is cooking the projection (${actualText} vs ${projText} PROJ) — tip your hat. · RootMap`
    };
  }
  if (behind) {
    return {
      key: 'cold',
      tag: 'COLD NIGHT AT THE OFFICE',
      color: ICE,
      text: `Cold night at the office for ${name} (${actualText} vs ${projText} PROJ). · RootMap`
    };
  }
  return {
    key: 'neutral',
    tag: '',
    color: '#64748B',
    text: `${name} · RootMap`
  };
}

function isDefense(player) {
  const pos = String(player?.position || '').toUpperCase();
  const slot = String(player?.slot || '').toUpperCase();
  return ['DEF', 'DST', 'D/ST'].includes(pos) || ['DEF', 'DST', 'D/ST'].includes(slot);
}

function playerInitials(name) {
  const parts = String(cleanYahooPlayerName(name) || name || '')
    .replace(/\b(Jr|Sr|II|III|IV)\.?/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function teamCode(player) {
  return canonTeamCode(player?.nflTeam || player?.team)
    || String(player?.nflTeam || player?.team || '').toUpperCase().replace(/[^A-Z]/g, '');
}

function normalizeIndexName(name) {
  return normalizePlayerMatchName(cleanYahooPlayerName(name) || name);
}

function lookupHeadshotRecord(name, team) {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(HEADSHOT_INDEX_KEY);
    if (!raw) return null;
    const index = JSON.parse(raw);
    const nameKey = normalizeIndexName(name);
    if (!nameKey || !index) return null;
    const teamKey = String(team || '').toUpperCase();
    return (teamKey && index[`${nameKey}|${teamKey}`]) || index[nameKey] || null;
  } catch {
    return null;
  }
}

function headshotCandidates(player) {
  const urls = [];
  [player?.headshotUrl, player?.headshot, player?.photo, player?.image, player?.avatar].forEach((url) => {
    if (url) urls.push(String(url));
  });
  const sleeperId = player?.sleeperId || player?.playerId;
  if (sleeperId && !/^[A-Z]{2,3}$/.test(String(sleeperId))) {
    urls.push(`https://sleepercdn.com/content/nfl/players/${sleeperId}.jpg`);
    urls.push(`https://sleepercdn.com/content/nfl/players/thumb/${sleeperId}.jpg`);
  }
  const team = teamCode(player);
  if (isDefense(player) && team) {
    const lower = team.toLowerCase();
    urls.push(`https://a.espncdn.com/i/teamlogos/nfl/500/${lower}.png`);
    if (lower === 'was') urls.push('https://a.espncdn.com/i/teamlogos/nfl/500/wsh.png');
  }
  const hit = lookupHeadshotRecord(player?.name, team);
  if (hit?.id && !/^[A-Z]{2,3}$/.test(String(hit.id))) {
    urls.push(`https://sleepercdn.com/content/nfl/players/${hit.id}.jpg`);
    urls.push(`https://sleepercdn.com/content/nfl/players/thumb/${hit.id}.jpg`);
  } else if (hit?.id && /^[A-Z]{2,3}$/.test(String(hit.id))) {
    urls.push(`https://sleepercdn.com/images/team_logos/nfl/${String(hit.id).toLowerCase()}.png`);
  }
  if (hit?.espn) {
    urls.push(`https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${hit.espn}.png&w=426&h=320`);
  }
  return [...new Set(urls)];
}

function loadImage(src, timeoutMs = 2200) {
  return new Promise((resolve) => {
    if (!src || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    img.onload = () => finish(img.naturalWidth > 0 ? img : null);
    img.onerror = () => finish(null);
    try {
      img.src = src;
    } catch {
      finish(null);
    }
  });
}

async function loadFirstImage(urls) {
  for (const url of urls) {
    const img = await loadImage(url);
    if (img) return img;
  }
  return null;
}

async function loadCardAssets(player) {
  const [logo, headshot] = await Promise.all([
    loadImage('/logo.png', 2500),
    loadFirstImage(headshotCandidates(player))
  ]);
  return { logo, headshot };
}

function drawImageCover(ctx, img, x, y, w, h, focusTop = true) {
  const sourceRatio = img.width / img.height;
  const destRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (sourceRatio > destRatio) {
    sw = img.height * destRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / destRatio;
    sy = focusTop ? 0 : (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function ellipsis(ctx, text, maxWidth) {
  const value = String(text || '');
  if (ctx.measureText(value).width <= maxWidth) return value;
  let out = value;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
  return `${out.trim()}…`;
}

function drawWordmark(ctx, x, y, size, align = 'left') {
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textBaseline = 'middle';
  const root = 'Root';
  const map = 'Map';
  const rootW = ctx.measureText(root).width;
  const mapW = ctx.measureText(map).width;
  let start = x;
  if (align === 'center') start = x - (rootW + mapW) / 2;
  else if (align === 'right') start = x - (rootW + mapW);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(root, start, y);
  ctx.fillStyle = EMERALD;
  ctx.fillText(map, start + rootW, y);
  return rootW + mapW;
}

function drawMarkTile(ctx, logo, x, y, size) {
  const radius = Math.max(14, Math.round(size * 0.22));
  ctx.save();
  roundRectPath(ctx, x, y, size, size, radius);
  ctx.clip();
  if (logo) {
    // Square crop of the route mark. The file's lower band is a second
    // "RootMap" wordmark; stretching that band into the tile would repeat it.
    const side = Math.round(Math.min(logo.width, logo.height) * 0.74);
    const sx = Math.max(0, Math.round((logo.width - side) / 2));
    const sy = 0;
    const sw = Math.min(side, logo.width - sx);
    const sh = Math.min(side, logo.height - sy);
    ctx.drawImage(logo, sx, sy, sw, sh, x, y, size, size);
  } else {
    const fill = ctx.createLinearGradient(x, y, x, y + size);
    fill.addColorStop(0, '#34D399');
    fill.addColorStop(1, '#047857');
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.round(size * 0.58)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('R', x + size / 2, y + size / 2 + 2);
  }
  ctx.restore();
  roundRectPath(ctx, x, y, size, size, radius);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.stroke();
}

function withTracking(ctx, px, draw) {
  if (!('letterSpacing' in ctx)) {
    draw();
    return;
  }
  const previous = ctx.letterSpacing;
  ctx.letterSpacing = `${px}px`;
  try {
    draw();
  } finally {
    ctx.letterSpacing = previous;
  }
}

function tabularWidth(ctx, text) {
  const digit = ctx.measureText('0').width;
  let width = 0;
  for (const ch of String(text)) {
    if (ch >= '0' && ch <= '9') width += digit;
    else if (ch === '.') width += digit * 0.46;
    else width += ctx.measureText(ch).width;
  }
  return width;
}

function drawTabular(ctx, text, x, y) {
  const digit = ctx.measureText('0').width;
  let cursor = x;
  for (const ch of String(text)) {
    const slot = ch >= '0' && ch <= '9' ? digit : ch === '.' ? digit * 0.46 : ctx.measureText(ch).width;
    const glyph = ctx.measureText(ch).width;
    ctx.fillText(ch, cursor + (slot - glyph) / 2, y);
    cursor += slot;
  }
  return cursor - x;
}

function drawBanterTag(ctx, text, color, cx, y, maxWidth, height, fontSize) {
  ctx.font = `800 ${fontSize}px ${FONT}`;
  const label = ellipsis(ctx, text, Math.max(80, maxWidth - 56));
  const width = Math.min(maxWidth, Math.ceil(ctx.measureText(label).width) + 52);
  const x = cx - width / 2;
  roundRectPath(ctx, x, y, width, height, height / 2);
  ctx.fillStyle = hexAlpha(color, 0.18);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  withTracking(ctx, 0.7, () => {
    ctx.fillText(label, cx, y + height / 2 + 1);
  });
  return y + height;
}

function drawHeadshot(ctx, player, headshot, cx, cy, radius, color) {
  ctx.save();
  ctx.shadowColor = hexAlpha(color, 0.75);
  ctx.shadowBlur = 26;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 8, Math.PI * 1.14, Math.PI * 1.58);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (headshot) {
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    drawImageCover(ctx, headshot, cx - radius, cy - radius, radius * 2, radius * 2, !isDefense(player));
  } else {
    const team = teamCode(player);
    const accent = TEAM_ACCENT[team] || { bg: '#1E293B', fg: '#F8FAFC' };
    const grad = ctx.createRadialGradient(
      cx - radius * 0.15,
      cy - radius * 0.32,
      radius * 0.1,
      cx,
      cy + radius * 0.08,
      radius * 1.05
    );
    grad.addColorStop(0, shadeColor(accent.bg, 46));
    grad.addColorStop(0.58, accent.bg);
    grad.addColorStop(1, shadeColor(accent.bg, -42));
    ctx.fillStyle = grad;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    const mark = isDefense(player) ? (team || 'DEF') : playerInitials(player?.name);
    ctx.fillStyle = accent.fg;
    ctx.font = `800 ${Math.round(radius * (mark.length > 2 ? 0.4 : 0.52))}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mark, cx, cy + radius * 0.02);
  }
  const vignette = ctx.createRadialGradient(cx, cy, radius * 0.68, cx, cy, radius);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vignette;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawCenteredLines(ctx, lines, cx, y, lineHeight, color) {
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((line, index) => {
    ctx.fillText(line, cx, y + index * lineHeight);
  });
  return y + lines.length * lineHeight;
}

function wrapName(ctx, name, maxWidth) {
  const words = String(name || 'Player').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return ['Player'];
  const lines = [];
  let current = '';
  words.forEach((word) => {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) current = next;
    else {
      if (current) lines.push(current);
      current = word;
    }
  });
  if (current) lines.push(current);
  if (lines.length <= 2) return lines;
  const kept = lines.slice(0, 2);
  kept[1] = ellipsis(ctx, `${kept[1]} ${lines.slice(2).join(' ')}`, maxWidth);
  return kept;
}

function headerParts(view, cardColor) {
  if (view.bye) return [{ text: 'BYE', color: '#CBD5E1' }];
  if (view.pregame) return [{ text: 'PRE-GAME', color: cardColor }];
  const parts = [{ text: view.final ? 'FINAL' : 'LIVE', color: cardColor }];
  if (view.delta != null) {
    parts.push({
      text: formatSigned(view.delta),
      color: view.delta > 0 ? EMERALD : view.delta < 0 ? CRIMSON : '#CBD5E1'
    });
  }
  return parts;
}

function pillParts(view, cardColor) {
  if (view.bye) return [{ text: 'BYE', color: '#E2E8F0' }];
  if (view.pregame) {
    return [
      { text: 'PROJ', color: cardColor },
      { text: view.proj != null ? formatPoints(view.proj) : '—', color: '#F8FAFC' }
    ];
  }
  if (view.proj != null && view.delta != null) {
    return [
      { text: 'PROJ', color: '#94A3B8' },
      { text: formatPoints(view.proj), color: '#F8FAFC' },
      {
        text: formatSigned(view.delta),
        color: view.delta > 0 ? EMERALD : view.delta < 0 ? CRIMSON : '#CBD5E1'
      }
    ];
  }
  if (view.final) return [{ text: 'FINAL', color: '#E2E8F0' }];
  if (view.live) return [{ text: 'LIVE', color: EMERALD }];
  return [{ text: 'LIVE', color: '#E2E8F0' }];
}

function drawPartsPill(ctx, parts, cx, y, height, fontSize, borderColor, alignRight) {
  const gap = Math.max(12, Math.round(fontSize * 0.5));
  ctx.font = `800 ${fontSize}px ${FONT}`;
  const widths = parts.map((part) => ctx.measureText(part.text).width);
  const textWidth = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, parts.length - 1);
  const padX = Math.round(height * 0.42);
  const width = textWidth + padX * 2;
  const x = alignRight ? cx - width : cx - width / 2;
  roundRectPath(ctx, x, y, width, height, height / 2);
  ctx.fillStyle = hexAlpha(borderColor, 0.14);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  let cursor = x + padX;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  parts.forEach((part, index) => {
    ctx.fillStyle = part.color;
    ctx.fillText(part.text, cursor, y + height / 2 + 1);
    cursor += widths[index] + gap;
  });
  return y + height;
}

function planChips(ctx, tags, x, width, startY) {
  const height = 50;
  const gapX = 12;
  const rowStep = 64;
  const maxRows = 2;
  const fontSize = 23;
  ctx.font = `800 ${fontSize}px ${FONT}`;
  const chips = [];
  let cursorX = x;
  let row = 0;
  let y = startY;
  let index = 0;
  const widthFor = (label) => Math.min(width, Math.ceil(ctx.measureText(label).width) + 36);

  while (index < tags.length) {
    const tag = tags[index];
    const sideLabel = tag.side === 'for' ? 'FOR' : 'AGAINST';
    const label = ellipsis(ctx, `${tag.name} · ${sideLabel}`, Math.min(460, width - 44));
    const chipW = widthFor(label);
    let nextX = cursorX;
    let nextRow = row;
    let nextY = y;
    if (cursorX > x && cursorX + chipW > x + width) {
      nextRow = row + 1;
      nextX = x;
      nextY = y + rowStep;
    }
    if (nextRow >= maxRows) break;
    chips.push({ x: nextX, y: nextY, w: chipW, h: height, label, side: tag.side, row: nextRow });
    cursorX = nextX + chipW + gapX;
    row = nextRow;
    y = nextY;
    index += 1;
  }

  if (index < tags.length) {
    const placeMore = (label, atX, atY) => {
      const moreW = Math.min(width, Math.ceil(ctx.measureText(label).width) + 32);
      chips.push({ x: atX, y: atY, w: moreW, h: height, label, side: 'more', row });
    };
    const leftover = tags.length - index;
    const moreLabel = `+${leftover}`;
    if (chips.length && cursorX + Math.ceil(ctx.measureText(moreLabel).width) + 32 <= x + width) {
      placeMore(moreLabel, cursorX, y);
    } else if (chips.length) {
      const last = chips.pop();
      placeMore(`+${leftover + 1}`, last.x, last.y);
    } else {
      placeMore(`+${tags.length}`, x, startY);
    }
  }

  const rows = chips.reduce((max, chip) => Math.max(max, chip.row + 1), 0);
  return { chips, rows };
}

function stakesGeometry(tray, chipRows) {
  const padX = 28;
  const padY = 24;
  const x = tray.x + padX;
  const width = tray.w - padX * 2;
  const eyebrowBaseline = tray.y + padY + 16;
  const countBaseline = eyebrowBaseline + 52;
  const barH = 54;
  const barY = countBaseline + 18;
  const chipY = barY + barH + (chipRows > 0 ? 18 : 0);
  const chipBlock = chipRows > 0 ? chipRows * 50 + Math.max(0, chipRows - 1) * 14 : 0;
  const bottom = (chipRows > 0 ? chipY + chipBlock : barY + barH) + padY;
  return { x, width, eyebrowBaseline, countBaseline, barY, barH, chipY, bottom };
}

function drawStakes(ctx, exposure, geo, chips) {
  const { forCount, againstCount } = exposure;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#94A3B8';
  withTracking(ctx, 2.6, () => {
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText('LEAGUE STAKES', geo.x, geo.eyebrowBaseline);
  });

  const drawCount = (label, count, anchor, align) => {
    ctx.font = `800 30px ${FONT}`;
    const labelW = ctx.measureText(label).width;
    ctx.font = `900 42px ${FONT}`;
    const num = String(count);
    const numW = tabularWidth(ctx, num);
    const gap = 12;
    const start = align === 'right' ? anchor - (labelW + gap + numW) : anchor;
    ctx.textAlign = 'left';
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(label, start, geo.countBaseline);
    ctx.font = `900 42px ${FONT}`;
    drawTabular(ctx, num, start + labelW + gap, geo.countBaseline);
  };
  ctx.fillStyle = EMERALD;
  drawCount('FOR', forCount, geo.x, 'left');
  ctx.fillStyle = CRIMSON;
  drawCount('AGAINST', againstCount, geo.x + geo.width, 'right');

  const { barY, barH } = geo;
  const total = forCount + againstCount;
  const forW = total > 0 ? geo.width * (forCount / total) : geo.width / 2;
  ctx.save();
  roundRectPath(ctx, geo.x, barY, geo.width, barH, barH / 2);
  ctx.clip();
  ctx.fillStyle = CRIMSON;
  ctx.fillRect(geo.x, barY, geo.width, barH);
  ctx.fillStyle = EMERALD;
  ctx.fillRect(geo.x, barY, forW, barH);
  if (forW > 8 && forW < geo.width - 8) {
    ctx.fillStyle = 'rgba(5, 8, 16, 0.55)';
    ctx.fillRect(geo.x + forW - 2, barY, 4, barH);
  }
  const gloss = ctx.createLinearGradient(0, barY, 0, barY + barH);
  gloss.addColorStop(0, 'rgba(255,255,255,0.32)');
  gloss.addColorStop(0.42, 'rgba(255,255,255,0.06)');
  gloss.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = gloss;
  ctx.fillRect(geo.x, barY, geo.width, barH);
  ctx.restore();
  roundRectPath(ctx, geo.x, barY, geo.width, barH, barH / 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.stroke();

  ctx.font = `800 23px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  chips.forEach((chip) => {
    const color = chip.side === 'for' ? EMERALD : chip.side === 'against' ? CRIMSON : '#94A3B8';
    roundRectPath(ctx, chip.x, chip.y, chip.w, chip.h, chip.h / 2);
    ctx.fillStyle = chip.side === 'more' ? 'rgba(148,163,184,0.16)' : hexAlpha(color, 0.16);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = chip.side === 'more' ? 'rgba(203,213,225,0.45)' : hexAlpha(color, 0.78);
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(chip.label, chip.x + chip.w / 2, chip.y + chip.h / 2 + 1);
  });
}

function drawTray(ctx, tray) {
  ctx.save();
  roundRectPath(ctx, tray.x, tray.y, tray.w, tray.h, 30);
  const fill = ctx.createLinearGradient(0, tray.y, 0, tray.y + tray.h);
  fill.addColorStop(0, 'rgba(255,255,255,0.06)');
  fill.addColorStop(1, 'rgba(255,255,255,0.028)');
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function drawSlab(ctx, box, color, spotlight) {
  const { x, y, w, h, r } = box;
  const { cx, cy, radius } = spotlight;
  ctx.save();
  ctx.shadowColor = hexAlpha(color, 0.48);
  ctx.shadowBlur = 52;
  ctx.shadowOffsetY = 14;
  roundRectPath(ctx, x, y, w, h, r);
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#0C1424');
  bg.addColorStop(0.48, '#080E1A');
  bg.addColorStop(1, '#05080F');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.clip();
  const reach = Math.max(w * 0.78, radius * 3.5);
  const spot = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, reach);
  spot.addColorStop(0, hexAlpha(color, 0.5));
  spot.addColorStop(0.32, hexAlpha(color, 0.22));
  spot.addColorStop(0.68, hexAlpha(color, 0.07));
  spot.addColorStop(1, hexAlpha(color, 0));
  ctx.fillStyle = spot;
  ctx.fillRect(x, y, w, h);

  const vig = ctx.createRadialGradient(cx, cy, radius * 1.1, x + w / 2, y + h * 0.48, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);

  const foil = ctx.createLinearGradient(x, y, x + w, y + h * 0.92);
  foil.addColorStop(0, 'rgba(255,255,255,0.14)');
  foil.addColorStop(0.14, 'rgba(255,255,255,0.03)');
  foil.addColorStop(0.3, 'rgba(255,255,255,0.08)');
  foil.addColorStop(0.46, 'rgba(255,255,255,0)');
  foil.addColorStop(0.66, 'rgba(255,255,255,0.05)');
  foil.addColorStop(0.82, 'rgba(255,255,255,0)');
  foil.addColorStop(1, 'rgba(255,255,255,0.04)');
  ctx.fillStyle = foil;
  ctx.fillRect(x, y, w, h);

  ctx.save();
  ctx.translate(x + w * 0.08, y + h * 0.02);
  ctx.rotate(-0.62);
  const streak = ctx.createLinearGradient(0, 0, 0, 90);
  streak.addColorStop(0, 'rgba(255,255,255,0)');
  streak.addColorStop(0.5, 'rgba(255,255,255,0.07)');
  streak.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = streak;
  ctx.fillRect(0, 0, w * 1.35, 90);
  ctx.restore();

  const gloss = ctx.createLinearGradient(x, y, x, y + h * 0.2);
  gloss.addColorStop(0, 'rgba(255,255,255,0.1)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(x, y, w, h * 0.2);

  const lip = ctx.createLinearGradient(x, y, x, y + 42);
  lip.addColorStop(0, 'rgba(0,0,0,0.28)');
  lip.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lip;
  ctx.fillRect(x, y, w, 42);
  ctx.restore();

  const strokeInset = (inset, lineWidth, stroke) => {
    ctx.save();
    roundRectPath(ctx, x + inset, y + inset, w - inset * 2, h - inset * 2, Math.max(8, r - inset));
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
    ctx.restore();
  };

  strokeInset(1.5, 2, 'rgba(255,255,255,0.4)');
  const metal = ctx.createLinearGradient(x, y, x + w, y + h);
  metal.addColorStop(0, 'rgba(255,255,255,0.95)');
  metal.addColorStop(0.16, shadeColor(color, 36));
  metal.addColorStop(0.36, color);
  metal.addColorStop(0.54, shadeColor(color, -78));
  metal.addColorStop(0.74, color);
  metal.addColorStop(0.9, shadeColor(color, 18));
  metal.addColorStop(1, 'rgba(255,255,255,0.6)');
  strokeInset(12, 14, metal);
  strokeInset(25, 7, 'rgba(0,0,0,0.72)');
  strokeInset(33, 2, 'rgba(255,255,255,0.28)');
  strokeInset(39, 2, hexAlpha(color, 0.7));
}

function drawFooter(ctx, box, color) {
  const lineY = box.y + box.h - FOOTER_RULE_INSET;
  ctx.beginPath();
  ctx.moveTo(box.x + 84, lineY);
  ctx.lineTo(box.x + box.w - 84, lineY);
  ctx.strokeStyle = hexAlpha(color, 0.45);
  ctx.lineWidth = 2;
  ctx.stroke();
  drawWordmark(ctx, box.x + box.w / 2, lineY + 36, 32, 'center');
}

function placeHero(metrics, top, lines, nameLineH, hasMeta, hasBanter) {
  const r = metrics.portraitR;
  const ring = metrics.ring;
  const cy = top + r + ring;
  const nameStart = top + (r + ring) * 2 + metrics.gapPortrait + Math.round(metrics.nameFont * 0.78);
  const nameBaselines = lines.map((_, index) => nameStart + index * nameLineH);
  let y = nameBaselines[nameBaselines.length - 1];
  let metaBaseline = null;
  if (hasMeta) {
    metaBaseline = y + metrics.gapMeta + metrics.metaFont;
    y = metaBaseline;
  }
  const scoreBaseline = y + metrics.gapScore + Math.round(metrics.scoreFont * 0.8);
  const pillY = scoreBaseline + metrics.gapPill;
  const banterY = hasBanter ? pillY + metrics.pillH + metrics.gapBanter : null;
  const bottom = banterY != null ? banterY + metrics.banterH : pillY + metrics.pillH;
  return { cy, r, nameBaselines, metaBaseline, scoreBaseline, pillY, banterY, bottom };
}

function layoutHero(ctx, { heroTop, heroLimit, name, nameMaxWidth, hasMeta, hasBanter }) {
  let metrics = {
    portraitR: 196,
    ring: 16,
    nameFont: 68,
    metaFont: 28,
    scoreFont: 152,
    pillH: 64,
    pillFont: 30,
    banterH: 60,
    banterFont: 28,
    gapPortrait: 26,
    gapMeta: 12,
    gapScore: 18,
    gapPill: 22,
    gapBanter: 16
  };

  const measure = (next) => {
    const nameLineH = next.nameFont + 8;
    ctx.font = `800 ${next.nameFont}px ${FONT}`;
    const lines = wrapName(ctx, name, nameMaxWidth);
    return { lines, nameLineH };
  };

  let measured = measure(metrics);
  let placed = placeHero(metrics, heroTop, measured.lines, measured.nameLineH, hasMeta, hasBanter);
  let guard = 0;
  while (placed.bottom > heroLimit && guard < 48) {
    guard += 1;
    metrics = {
      ...metrics,
      portraitR: Math.max(118, metrics.portraitR - 5),
      scoreFont: Math.max(108, metrics.scoreFont - 3),
      nameFont: metrics.portraitR < 150 ? Math.max(52, metrics.nameFont - 1) : metrics.nameFont,
      pillH: Math.max(52, metrics.pillH - 1),
      pillFont: Math.max(24, metrics.pillFont - 1),
      banterH: Math.max(48, metrics.banterH - 1),
      banterFont: Math.max(22, metrics.banterFont - 1),
      gapPortrait: Math.max(14, metrics.gapPortrait - 1),
      gapScore: Math.max(10, metrics.gapScore - 1),
      gapPill: Math.max(12, metrics.gapPill - 1),
      gapBanter: Math.max(10, metrics.gapBanter - 1)
    };
    measured = measure(metrics);
    placed = placeHero(metrics, heroTop, measured.lines, measured.nameLineH, hasMeta, hasBanter);
  }

  guard = 0;
  while (heroLimit - placed.bottom > 52 && metrics.portraitR < 220 && guard < 28) {
    guard += 1;
    const next = {
      ...metrics,
      portraitR: metrics.portraitR + 4,
      scoreFont: Math.min(170, metrics.scoreFont + 2)
    };
    const trialMeasured = measure(next);
    const trial = placeHero(next, heroTop, trialMeasured.lines, trialMeasured.nameLineH, hasMeta, hasBanter);
    if (trial.bottom > heroLimit - 22) break;
    metrics = next;
    measured = trialMeasured;
    placed = trial;
  }

  const slack = Math.max(0, heroLimit - placed.bottom);
  const budget = Math.min(slack, 96);
  const shift = Math.round(budget * 0.4);
  metrics = { ...metrics, gapPortrait: metrics.gapPortrait + Math.round(budget * 0.34) };
  placed = placeHero(metrics, heroTop + shift, measured.lines, measured.nameLineH, hasMeta, hasBanter);
  return { metrics, lines: measured.lines, nameLineH: measured.nameLineH, ...placed };
}

function drawBackdrop(ctx, color, spotlight) {
  ctx.fillStyle = '#05070D';
  ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
  const glow = ctx.createRadialGradient(
    spotlight.cx,
    spotlight.cy,
    30,
    spotlight.cx,
    spotlight.cy,
    DESIGN_WIDTH * 0.9
  );
  glow.addColorStop(0, hexAlpha(color, 0.2));
  glow.addColorStop(1, hexAlpha(color, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
}

function drawScoreBlock(ctx, score, caption, cx, baseline, scoreFont, color) {
  ctx.font = `900 ${scoreFont}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const numeric = score !== '—';
  const scoreW = numeric ? tabularWidth(ctx, score) : ctx.measureText(score).width;
  const captionSize = Math.max(22, Math.round(scoreFont * 0.22));
  ctx.font = `800 ${captionSize}px ${FONT}`;
  const captionW = ctx.measureText(caption).width;
  const gap = 14;
  const left = Math.round(cx - (scoreW + gap + captionW) / 2);
  ctx.font = `900 ${scoreFont}px ${FONT}`;
  ctx.fillStyle = '#F8FAFC';
  ctx.save();
  ctx.shadowColor = hexAlpha(color, 0.4);
  ctx.shadowBlur = 18;
  if (numeric) drawTabular(ctx, score, left, baseline);
  else ctx.fillText(score, left, baseline);
  ctx.restore();
  ctx.font = `800 ${captionSize}px ${FONT}`;
  ctx.fillStyle = '#94A3B8';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(caption, left + scoreW + gap, baseline - Math.round(scoreFont * 0.56));
}

function paintCard(player, assets) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.scale(CARD_SCALE, CARD_SCALE);

  const line = buildPlayerBragLine(player);
  const exposure = exposureOf(player);
  const view = scoreView(player);
  const box = { x: 16, y: 16, w: DESIGN_WIDTH - 32, h: DESIGN_HEIGHT - 32, r: 46 };
  const cx = DESIGN_WIDTH / 2;
  const logoSize = 100;
  const headerTop = box.y + 50;
  const headerBottom = headerTop + logoSize;
  const footerLine = box.y + box.h - FOOTER_RULE_INSET;

  const tray = { x: box.x + 48, y: 0, w: box.w - 96, h: 0 };
  const tags = [
    ...exposure.forLeagues.map((entry) => ({ name: entry.league, side: 'for' })),
    ...exposure.againstLeagues.map((entry) => ({ name: entry.league, side: 'against' }))
  ];
  const chipProbe = planChips(ctx, tags, 0, tray.w - 56, 0);
  const probe = stakesGeometry({ x: 0, y: 0, w: tray.w, h: 0 }, chipProbe.rows);
  tray.h = probe.bottom;
  tray.y = footerLine - tray.h;
  const geo = stakesGeometry(tray, chipProbe.rows);
  const chips = planChips(ctx, tags, geo.x, geo.width, geo.chipY).chips;

  const subline = playerPosTeamLabel(player) || teamCode(player) || '';
  const hero = layoutHero(ctx, {
    heroTop: headerBottom + 16,
    heroLimit: tray.y - 18,
    name: player?.name || 'Player',
    nameMaxWidth: box.w - 168,
    hasMeta: Boolean(subline),
    hasBanter: Boolean(line.tag)
  });

  const spotlight = { cx, cy: hero.cy, radius: hero.r };
  drawBackdrop(ctx, line.color, spotlight);
  drawSlab(ctx, box, line.color, spotlight);

  const logoX = box.x + 52;
  drawMarkTile(ctx, assets.logo, logoX, headerTop, logoSize);
  drawWordmark(ctx, logoX + logoSize + 16, headerTop + logoSize / 2, 36, 'left');
  const statusHeight = 52;
  drawPartsPill(
    ctx,
    headerParts(view, line.color),
    box.x + box.w - 52,
    headerTop + logoSize / 2 - statusHeight / 2,
    statusHeight,
    24,
    line.color,
    true
  );

  drawHeadshot(ctx, player, assets.headshot, cx, hero.cy, hero.r, line.color);

  ctx.font = `800 ${hero.metrics.nameFont}px ${FONT}`;
  drawCenteredLines(ctx, hero.lines, cx, hero.nameBaselines[0], hero.nameLineH, '#F8FAFC');
  if (subline) {
    ctx.font = `700 ${hero.metrics.metaFont}px ${FONT}`;
    drawCenteredLines(ctx, [subline], cx, hero.metaBaseline, hero.metrics.metaFont + 8, '#94A3B8');
  }

  const score = view.pregame && view.proj == null ? '—' : formatPoints(view.shown);
  const caption = view.pregame ? 'PROJ' : 'PTS';
  drawScoreBlock(ctx, score, caption, cx, hero.scoreBaseline, hero.metrics.scoreFont, line.color);
  drawPartsPill(
    ctx,
    pillParts(view, line.color),
    cx,
    hero.pillY,
    hero.metrics.pillH,
    hero.metrics.pillFont,
    line.color,
    false
  );
  if (line.tag && hero.banterY != null) {
    drawBanterTag(
      ctx,
      line.tag,
      line.color,
      cx,
      hero.banterY,
      box.w - 128,
      hero.metrics.banterH,
      hero.metrics.banterFont
    );
  }

  drawTray(ctx, tray);
  drawStakes(ctx, exposure, geo, chips);
  drawFooter(ctx, box, line.color);
  return canvas;
}

function canvasToPng(canvas) {
  return canvas.toDataURL('image/png');
}

/**
 * 2160×2700 (4:5 Retina) trading-card PNG for a player.
 * Headshot and the bundled RootMap mark load with crossOrigin anonymous
 * and fall back to initials / a monogram when the image is blocked.
 */
export async function renderPlayerBragCardDataUrl(player) {
  const assets = await loadCardAssets(player || {});
  try {
    return canvasToPng(paintCard(player || {}, assets));
  } catch {
    try {
      return canvasToPng(paintCard(player || {}, { logo: assets.logo, headshot: null }));
    } catch {
      return canvasToPng(paintCard(player || {}, { logo: null, headshot: null }));
    }
  }
}

function dataUrlToBase64(dataUrl) {
  const value = String(dataUrl || '');
  const comma = value.indexOf(',');
  return comma >= 0 ? value.slice(comma + 1) : value;
}

async function dataUrlToFile(dataUrl, filename) {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  return new File([blob], filename, { type: 'image/png' });
}

function downloadDataUrl(dataUrl, filename) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function isShareCanceled(error) {
  const message = String(error?.message || error || '');
  return /share canceled/i.test(message) || error?.name === 'AbortError';
}

function shareFilename(player) {
  const slug = String(player?.name || 'player')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'player';
  return `rootmap-${slug}-${Date.now()}.png`;
}

async function shareWithCapacitor(dataUrl, title, text, filename) {
  let Capacitor;
  try {
    ({ Capacitor } = await import('@capacitor/core'));
  } catch {
    return 'unavailable';
  }
  if (!Capacitor?.isNativePlatform?.()) return 'unavailable';
  try {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const written = await Filesystem.writeFile({
      path: filename,
      data: dataUrlToBase64(dataUrl),
      directory: Directory.Cache
    });
    const uri = written?.uri;
    if (!uri) return 'unavailable';
    try {
      await Share.share({ files: [uri], title, text });
    } catch (error) {
      if (isShareCanceled(error)) return 'canceled';
      throw error;
    }
    return 'done';
  } catch (error) {
    if (isShareCanceled(error)) return 'canceled';
    return 'unavailable';
  }
}

async function shareOnWeb(dataUrl, title, text, filename) {
  try {
    const file = await dataUrlToFile(dataUrl, filename);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const payload = { files: [file], title, text };
      const allowed = typeof navigator.canShare !== 'function' || navigator.canShare(payload);
      if (allowed) {
        try {
          await navigator.share(payload);
          return;
        } catch (error) {
          if (isShareCanceled(error)) return;
        }
      }
    }
  } catch {
    // Download the PNG when the Web Share sheet cannot take the file.
  }
  downloadDataUrl(dataUrl, filename);
}

/**
 * Write the brag card into the Capacitor cache and open the native share sheet.
 * User cancellation ("Share canceled") is ignored. Outside Capacitor, fall back
 * to the Web Share API and then a PNG download.
 */
export async function sharePlayerBragCard(player) {
  const dataUrl = await renderPlayerBragCardDataUrl(player || {});
  const line = buildPlayerBragLine(player || {});
  const name = String(player?.name || 'Player').trim() || 'Player';
  const title = `RootMap · ${name}`;
  const text = line.text;
  const filename = shareFilename(player);
  const native = await shareWithCapacitor(dataUrl, title, text, filename);
  if (native === 'done' || native === 'canceled') return;
  await shareOnWeb(dataUrl, title, text, filename);
}
