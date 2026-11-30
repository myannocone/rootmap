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
const ICE = '#38BDF8';
const BOOM_DELTA = 8;
const BOOM_POINTS = 25;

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

/**
 * Boom slab art is a started line that is ahead of its projection and either
 * clears it by 8.0+ or scores 25.0+. Thresholds use the tenth-rounded figures
 * printed on the card. Smaller beats keep the cooking share line without the
 * flame slab.
 */
export function isBoomPerformance(view) {
  if (!view || view.bye || view.pregame || !view.hasActual) return false;
  const delta = tenths(view.delta);
  const points = tenths(view.shown);
  if (delta == null || delta <= 0) return false;
  return delta >= BOOM_DELTA || (points != null && points >= BOOM_POINTS);
}

function threatPointsLabel(view) {
  const actual = formatPoints(view.shown);
  const proj = view.proj != null ? formatPoints(view.proj) : null;
  if (view.hasActual && proj) return `${actual}/${proj}`;
  if (proj) return `${proj} PROJ`;
  if (view.hasActual) return actual;
  return '—';
}

function withBragHeadline(tag, sentence) {
  const headline = String(tag || '').trim().toUpperCase();
  if (!headline) return sentence;
  return `${headline} — ${sentence}`;
}

/**
 * Opponent-facing banter for the share card and the share sheet.
 * League counts and conflict labels stay off this copy.
 * The ALL-CAPS slab headline leads the share message.
 * A threat with nobody rooting for them and 2+ leagues against is the villain
 * slab even on a bust. A pure threat with at least 1 against is the villain
 * slab when they are not busting, including pre-kickoff. A single against who
 * busts stays on the cold slab.
 */
export function buildPlayerBragLine(player) {
  const view = scoreView(player || {});
  const exposure = exposureOf(player || {});
  const name = playerDisplayName(player);
  const projText = view.proj != null ? formatPoints(view.proj) : '—';
  const actualText = formatPoints(view.shown);
  const shownT = tenths(view.shown);
  const projT = tenths(view.proj);
  const started = !view.bye && !view.pregame;
  const ahead = started && shownT != null && projT != null && shownT > projT;
  const behind = started && shownT != null && projT != null && shownT < projT;
  const noFor = exposure.forCount === 0;
  const against = exposure.againstCount;
  const villain = !view.bye && noFor && against >= 1 && (against >= 2 || !behind);

  if (villain) {
    return {
      key: 'enemy',
      tag: 'PUBLIC ENEMY #1',
      color: CRIMSON,
      text: withBragHeadline('PUBLIC ENEMY #1', `Public Enemy #1 on the board — ${name} (${threatPointsLabel(view)}). · RootMap`)
    };
  }
  if (!view.bye && view.pregame) {
    return {
      key: 'pregame',
      tag: 'LOCKED IN FOR KICKOFF',
      color: '#2DD4BF',
      text: withBragHeadline('LOCKED IN FOR KICKOFF', `${name} locked in for kickoff (${projText} PROJ). · RootMap`)
    };
  }
  if (ahead) {
    return {
      key: 'cooking',
      tag: 'COOKING THE PROJECTION',
      color: '#F59E0B',
      text: withBragHeadline('COOKING THE PROJECTION', `${name} is cooking the projection (${actualText} vs ${projText} PROJ) — tip your hat. · RootMap`)
    };
  }
  if (behind) {
    return {
      key: 'cold',
      tag: 'COLD NIGHT AT THE OFFICE',
      color: ICE,
      text: withBragHeadline('COLD NIGHT AT THE OFFICE', `Cold night at the office for ${name} (${actualText} vs ${projText} PROJ). · RootMap`)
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

function formatKickoffLabel(player) {
  const raw = player?.kickoff || player?.gameDate || '';
  const parsed = Date.parse(raw);
  if (Number.isFinite(parsed)) {
    const label = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(new Date(parsed));
    return label.replace(/\s+/g, ' ').toUpperCase();
  }
  const clock = String(player?.gameClock || player?.time || '');
  const match = clock.match(/(\d{1,2}:\d{2}\s*[AP]M)/i);
  return match ? match[1].replace(/\s+/g, ' ').toUpperCase() : '';
}

function headerParts(view, line, kickoffLabel) {
  if (view.bye) return [{ text: 'BYE', color: '#CBD5E1' }];
  if (line?.key === 'enemy') return [{ text: 'TARGETED THREAT', color: '#FB7185' }];
  if (line?.key === 'cold' && view.delta != null) {
    return [{ text: `COLD (${formatSigned(view.delta)} VS PROJ)`, color: '#7DD3FC' }];
  }
  if (line?.key === 'pregame' || view.pregame) {
    return [{ text: kickoffLabel ? `KICKOFF ${kickoffLabel}` : 'KICKOFF', color: '#34D399' }];
  }
  const statusColor = line?.key === 'cooking' ? '#34D399' : (line?.color || '#34D399');
  const parts = [{ text: view.final ? 'FINAL' : 'LIVE', color: statusColor }];
  if (view.delta != null) {
    parts.push({
      text: formatSigned(view.delta),
      color: view.delta > 0 ? '#34D399' : view.delta < 0 ? CRIMSON : '#CBD5E1'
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
  fill.addColorStop(0, 'rgba(2, 6, 14, 0.78)');
  fill.addColorStop(1, 'rgba(2, 6, 14, 0.88)');
  ctx.fillStyle = fill;
  ctx.fill();
  roundRectPath(ctx, tray.x, tray.y, tray.w, tray.h, 30);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.stroke();
  ctx.restore();
}

function drawSlab(ctx, box, color, spotlight, mode) {
  const { x, y, w, h, r } = box;
  const { cx, cy, radius } = spotlight;
  const palette = modePalette(mode);
  ctx.save();
  ctx.shadowColor = hexAlpha(palette.glow, mode === 'enemy' ? 0.35 : 0.5);
  ctx.shadowBlur = 52;
  ctx.shadowOffsetY = 14;
  roundRectPath(ctx, x, y, w, h, r);
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, palette.top);
  bg.addColorStop(0.48, palette.mid);
  bg.addColorStop(1, palette.bot);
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

  strokeInset(1.5, 2, mode === 'enemy' ? 'rgba(127, 29, 29, 0.9)' : mode === 'cold' ? 'rgba(224, 242, 254, 0.72)' : 'rgba(255,255,255,0.4)');
  const frame = palette.frame || color;
  const metal = ctx.createLinearGradient(x, y, x + w, y + h);
  if (mode === 'enemy') {
    metal.addColorStop(0, '#1C060A');
    metal.addColorStop(0.2, '#4C0519');
    metal.addColorStop(0.42, '#7F1D1D');
    metal.addColorStop(0.62, '#1A0508');
    metal.addColorStop(0.8, '#3F0A12');
    metal.addColorStop(1, '#0C0406');
  } else if (mode === 'cold') {
    metal.addColorStop(0, '#F8FAFC');
    metal.addColorStop(0.14, '#E0F2FE');
    metal.addColorStop(0.3, '#94A3B8');
    metal.addColorStop(0.46, '#38BDF8');
    metal.addColorStop(0.62, '#F1F5F9');
    metal.addColorStop(0.78, '#0369A1');
    metal.addColorStop(0.9, '#E2E8F0');
    metal.addColorStop(1, 'rgba(224, 242, 254, 0.9)');
  } else {
    metal.addColorStop(0, 'rgba(255,255,255,0.95)');
    metal.addColorStop(0.16, shadeColor(frame, 36));
    metal.addColorStop(0.36, frame);
    metal.addColorStop(0.54, shadeColor(frame, -78));
    metal.addColorStop(0.74, frame);
    metal.addColorStop(0.9, shadeColor(frame, 18));
    metal.addColorStop(1, 'rgba(255,255,255,0.6)');
  }
  strokeInset(12, mode === 'enemy' ? 18 : mode === 'cold' ? 16 : 14, metal);
  strokeInset(25, 7, mode === 'cold' ? 'rgba(8, 47, 73, 0.72)' : 'rgba(0,0,0,0.72)');
  strokeInset(33, 2, mode === 'enemy' ? 'rgba(127,29,29,0.55)' : mode === 'cold' ? 'rgba(224,242,254,0.7)' : 'rgba(255,255,255,0.28)');
  strokeInset(39, 2, hexAlpha(mode === 'enemy' ? '#9F1239' : frame, 0.75));
  if (mode === 'enemy') drawThornFrame(ctx, box);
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

function layoutHero(ctx, { heroTop, heroLimit, name, nameMaxWidth, hasMeta, hasBanter, banterH, banterFont, gapBanter, showPill = true }) {
  let metrics = {
    portraitR: 188,
    ring: 16,
    nameFont: 68,
    metaFont: 28,
    scoreFont: 148,
    pillH: showPill ? 64 : 0,
    pillFont: 30,
    banterH: banterH || 60,
    banterFont: banterFont || 28,
    gapPortrait: 26,
    gapMeta: 12,
    gapScore: 18,
    gapPill: 22,
    gapBanter: gapBanter || 16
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
      pillH: showPill ? Math.max(52, metrics.pillH - 1) : 0,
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

function hashSeed(text) {
  let hash = 2166136261;
  const value = String(text || 'card');
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function modePalette(mode) {
  if (mode === 'cooking') {
    return { top: '#123028', mid: '#07140F', bot: '#040C09', glow: '#F59E0B', frame: '#F6C453' };
  }
  if (mode === 'cold') {
    return { top: '#0E2744', mid: '#071422', bot: '#040B14', glow: '#38BDF8', frame: '#BFDBFE' };
  }
  if (mode === 'enemy') {
    return { top: '#1A0A0E', mid: '#100608', bot: '#070304', glow: '#9F1239', frame: '#3F0A12' };
  }
  if (mode === 'pregame') {
    return { top: '#042028', mid: '#061018', bot: '#040A12', glow: '#2DD4BF', frame: '#34D399' };
  }
  return { top: '#0C1424', mid: '#080E1A', bot: '#05080F', glow: '#64748B', frame: '#94A3B8' };
}

function drawBackdrop(ctx, color, spotlight, mode) {
  const palette = modePalette(mode);
  const bg = ctx.createLinearGradient(0, 0, 0, DESIGN_HEIGHT);
  bg.addColorStop(0, palette.top);
  bg.addColorStop(0.5, palette.mid);
  bg.addColorStop(1, palette.bot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
  const glow = ctx.createRadialGradient(
    spotlight.cx,
    spotlight.cy,
    30,
    spotlight.cx,
    spotlight.cy,
    DESIGN_WIDTH * 0.9
  );
  glow.addColorStop(0, hexAlpha(palette.glow, mode === 'enemy' ? 0.28 : 0.24));
  glow.addColorStop(1, hexAlpha(palette.glow, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
}

function drawHoloSheen(ctx, box) {
  ctx.save();
  roundRectPath(ctx, box.x, box.y, box.w, box.h, box.r);
  ctx.clip();
  ctx.translate(box.x + box.w * 0.05, box.y + box.h * 0.22);
  ctx.rotate(-0.72);
  const band = ctx.createLinearGradient(0, 0, 0, 210);
  band.addColorStop(0, 'rgba(255,255,255,0)');
  band.addColorStop(0.32, 'rgba(255, 214, 140, 0.08)');
  band.addColorStop(0.46, 'rgba(255, 244, 214, 0.34)');
  band.addColorStop(0.5, 'rgba(255, 252, 245, 0.62)');
  band.addColorStop(0.56, 'rgba(255, 176, 64, 0.22)');
  band.addColorStop(0.68, 'rgba(94, 234, 212, 0.1)');
  band.addColorStop(0.82, 'rgba(167, 139, 250, 0.06)');
  band.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = band;
  ctx.fillRect(-80, -40, box.w * 1.9, 210);
  const hair = ctx.createLinearGradient(0, 0, 0, 26);
  hair.addColorStop(0, 'rgba(255,255,255,0)');
  hair.addColorStop(0.5, 'rgba(255,255,255,0.28)');
  hair.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hair;
  ctx.fillRect(-40, 92, box.w * 1.75, 26);
  ctx.restore();
}

function drawIceSheen(ctx, box) {
  ctx.save();
  roundRectPath(ctx, box.x, box.y, box.w, box.h, box.r);
  ctx.clip();
  ctx.translate(box.x + box.w * 0.02, box.y - 24);
  ctx.rotate(-0.66);
  const band = ctx.createLinearGradient(0, 0, 0, 118);
  band.addColorStop(0, 'rgba(255,255,255,0)');
  band.addColorStop(0.38, 'rgba(224, 242, 254, 0.06)');
  band.addColorStop(0.5, 'rgba(255, 255, 255, 0.5)');
  band.addColorStop(0.6, 'rgba(125, 211, 252, 0.16)');
  band.addColorStop(0.78, 'rgba(224, 242, 254, 0)');
  band.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = band;
  ctx.fillRect(-24, 10, box.w * 1.65, 118);
  ctx.restore();
}

function drawEmbers(ctx, box, rand, holes) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  (holes || []).forEach((hole) => {
    if (hole.circle) {
      ctx.moveTo(hole.cx + hole.r, hole.cy);
      ctx.arc(hole.cx, hole.cy, hole.r, 0, Math.PI * 2, true);
    } else {
      ctx.rect(hole.x, hole.y, hole.w, hole.h);
    }
  });
  ctx.clip('evenodd');
  for (let i = 0; i < 84; i += 1) {
    const x = box.x + 30 + rand() * (box.w - 60);
    const y = box.y + 48 + rand() * (box.h - 140);
    const hot = rand();
    const len = 8 + rand() * 22;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2 + (rand() - 0.5) * 0.75);
    const streak = ctx.createLinearGradient(0, 0, len, 0);
    const head = hot > 0.7 ? 'rgba(255, 252, 230, 0.98)' : 'rgba(255, 176, 48, 0.92)';
    streak.addColorStop(0, 'rgba(255, 72, 0, 0)');
    streak.addColorStop(1, head);
    ctx.fillStyle = streak;
    const girth = hot > 0.78 ? 2.5 : 1.25;
    ctx.fillRect(0, -girth / 2, len, girth);
    ctx.beginPath();
    ctx.fillStyle = hot > 0.7 ? 'rgba(255, 250, 220, 0.98)' : 'rgba(255, 146, 28, 0.9)';
    ctx.arc(len, 0, 1.15 + hot * 1.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

const FLAME_LAYERS = [
  {
    len: 1.16,
    wid: 1.22,
    blur: 18,
    shadow: 'rgba(160, 24, 0, 0.85)',
    stops: [
      [0, 'rgba(110, 12, 0, 0.15)'],
      [0.18, 'rgba(150, 24, 0, 0.72)'],
      [0.5, 'rgba(176, 36, 4, 0.55)'],
      [0.82, 'rgba(120, 18, 0, 0.18)'],
      [1, 'rgba(90, 10, 0, 0)']
    ]
  },
  {
    len: 1,
    wid: 1,
    blur: 0,
    shadow: 'transparent',
    stops: [
      [0, 'rgba(190, 42, 0, 0.35)'],
      [0.14, 'rgba(232, 72, 8, 0.98)'],
      [0.46, 'rgba(255, 122, 16, 0.98)'],
      [0.74, 'rgba(255, 154, 28, 0.9)'],
      [1, 'rgba(255, 186, 64, 0)']
    ]
  },
  {
    len: 0.62,
    wid: 0.2,
    blur: 0,
    shadow: 'transparent',
    stops: [
      [0, 'rgba(255, 186, 48, 0.25)'],
      [0.28, 'rgba(255, 214, 80, 1)'],
      [0.62, 'rgba(255, 242, 180, 1)'],
      [0.88, 'rgba(255, 252, 236, 0.95)'],
      [1, 'rgba(255, 255, 255, 0)']
    ]
  }
];

function flameShape(rand) {
  return {
    tipLean: (rand() - 0.5) * 0.85,
    leftBulge: 0.55 + rand() * 0.7,
    rightBulge: 0.28 + rand() * 0.85,
    neck: 0.4 + rand() * 0.28,
    neckLeft: 0.04 + rand() * 0.16,
    neckRight: 0.05 + rand() * 0.2,
    tipStretch: 0.9 + rand() * 0.16,
    baseLeft: 0.42 + rand() * 0.28,
    baseRight: 0.3 + rand() * 0.3,
    hook: (rand() - 0.5) * 0.7,
    rightAt: 0.1 + rand() * 0.22
  };
}

function traceTongue(ctx, length, width, shape) {
  const tipX = shape.tipLean * width;
  const tipY = -length * shape.tipStretch;
  const waistY = -length * shape.neck;
  ctx.beginPath();
  ctx.moveTo(-width * shape.baseLeft, 3);
  ctx.bezierCurveTo(
    -width * shape.leftBulge,
    -length * 0.1,
    -width * shape.neckLeft,
    waistY,
    tipX + shape.hook * width * 0.35,
    tipY + length * 0.14
  );
  ctx.quadraticCurveTo(tipX + shape.hook * width, tipY + length * 0.035, tipX, tipY);
  ctx.quadraticCurveTo(
    tipX - shape.hook * width * 0.15 + width * 0.08,
    tipY + length * 0.16,
    width * shape.neckRight,
    waistY * 0.92
  );
  ctx.bezierCurveTo(
    width * shape.rightBulge,
    -length * shape.rightAt,
    width * 0.22,
    -length * 0.05,
    width * shape.baseRight,
    1
  );
  ctx.closePath();
}

function drawLayeredFlame(ctx, x, y, rotation, length, width, rand) {
  if (length < 16 || width < 4) return;
  const shape = flameShape(rand);
  FLAME_LAYERS.forEach((layer) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.globalCompositeOperation = 'source-over';
    const grad = ctx.createLinearGradient(0, width * 0.2, 0, -length * layer.len);
    layer.stops.forEach(([stop, color]) => grad.addColorStop(stop, color));
    ctx.fillStyle = grad;
    ctx.shadowColor = layer.shadow;
    ctx.shadowBlur = layer.blur;
    traceTongue(ctx, length * layer.len, width * layer.wid, shape);
    ctx.fill();
    ctx.restore();
  });
}

function normAngle(angle) {
  let value = angle;
  while (value > Math.PI) value -= Math.PI * 2;
  while (value < -Math.PI) value += Math.PI * 2;
  return value;
}

function mixAngle(from, toward, amount) {
  return normAngle(from + normAngle(toward - from) * amount);
}

function drawPortraitFlames(ctx, cx, cy, radius, rand, bounds) {
  const top = bounds.top;
  const bottom = bounds.bottom;
  if (!(bottom > top + 20)) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, top, DESIGN_WIDTH, bottom - top);
  (bounds.holes || []).forEach((hole) => ctx.rect(hole.x, hole.y, hole.w, hole.h));
  const holeR = Math.max(8, radius - 3);
  ctx.moveTo(cx + holeR, cy);
  ctx.arc(cx, cy, holeR, 0, Math.PI * 2, true);
  ctx.clip('evenodd');

  for (let i = 0; i < 8; i += 1) {
    const angle = Math.PI + 0.45 + rand() * (Math.PI - 0.9);
    const dist = radius + 6 + rand() * 36;
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist;
    const bloom = 34 + rand() * 52;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, bloom);
    glow.addColorStop(0, 'rgba(255, 110, 16, 0.32)');
    glow.addColorStop(1, 'rgba(140, 24, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, bloom, 0, Math.PI * 2);
    ctx.fill();
  }

  const place = (x, y, aim, length, width) => {
    drawLayeredFlame(ctx, x, y, aim + Math.PI / 2, length, width, rand);
  };

  let angle = Math.PI + 0.5 + rand() * 0.25;
  const end = Math.PI * 2 - 0.5;
  let clusters = 0;
  while (angle < end && clusters < 5) {
    clusters += 1;
    const reach = radius - 2 + rand() * 18;
    const x = cx + Math.cos(angle) * reach;
    const y = cy + Math.sin(angle) * reach;
    const aim = mixAngle(normAngle(angle), -Math.PI / 2, 0.5 + rand() * 0.25) + (rand() - 0.5) * 0.35;
    const topness = Math.max(0, -Math.sin(angle));
    const tongues = 2 + Math.floor(rand() * 3);
    for (let tongue = 0; tongue < tongues; tongue += 1) {
      const primary = tongue === 0;
      place(
        x + (rand() - 0.5) * 20,
        y + (rand() - 0.5) * 12,
        aim + (rand() - 0.5) * 0.5,
        (primary ? 64 : 26) + rand() * (primary ? 80 : 36) + topness * (primary ? 50 : 16),
        (primary ? 16 : 7) + rand() * (primary ? 14 : 8)
      );
    }
    angle += 0.42 + rand() * 0.58;
  }

  const sideColumn = (sign) => {
    const count = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < count; i += 1) {
      const y = cy - radius * (0.15 + rand() * 0.7);
      const x = cx + sign * (radius + 4 + rand() * 16);
      const aim = -Math.PI / 2 + sign * (0.18 + rand() * 0.4);
      place(x, y, aim, 50 + rand() * 88, 10 + rand() * 16);
      if (rand() > 0.4) {
        place(x + sign * 8, y + 10, aim + sign * 0.2, 24 + rand() * 30, 6 + rand() * 6);
      }
    }
  };
  sideColumn(-1);
  sideColumn(1);
  ctx.restore();
}

function cookingBannerBox(ctx, text, cx, y, maxWidth, height, fontSize) {
  ctx.font = `900 ${fontSize}px ${FONT}`;
  const label = ellipsis(ctx, text, Math.max(120, maxWidth - 64));
  const width = Math.min(maxWidth, Math.ceil(ctx.measureText(label).width) + 64);
  return { label, x: cx - width / 2, y, w: width, h: height };
}

function drawBannerFlames(ctx, banner, ceiling, floor, rand, holes) {
  if (!(floor > ceiling + 12)) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(36, ceiling, DESIGN_WIDTH - 72, floor - ceiling);
  (holes || []).forEach((hole) => ctx.rect(hole.x, hole.y, hole.w, hole.h));
  ctx.clip('evenodd');
  const place = (x, y, aim, length, width) => {
    drawLayeredFlame(ctx, x, y, aim + Math.PI / 2, length, width, rand);
  };
  let cursor = banner.x - 20;
  const end = banner.x + banner.w + 20;
  let clusters = 0;
  while (cursor < end && clusters < 7) {
    clusters += 1;
    cursor += 36 + rand() * 78;
    if (cursor >= end) break;
    const baseY = banner.y + rand() * 8;
    const aim = -Math.PI / 2 + (rand() - 0.5) * 0.55;
    const length = 70 + rand() * 80;
    const width = 14 + rand() * 20;
    const tongues = 2 + Math.floor(rand() * 2);
    for (let tongue = 0; tongue < tongues; tongue += 1) {
      place(
        cursor + (rand() - 0.5) * 16,
        baseY + (rand() - 0.5) * 10,
        aim + (rand() - 0.5) * 0.4,
        length * (tongue === 0 ? 1 : 0.4 + rand() * 0.3),
        width * (tongue === 0 ? 1 : 0.35 + rand() * 0.3)
      );
    }
  }
  const gutter = (sign) => {
    const count = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < count; i += 1) {
      const y = banner.y + rand() * banner.h * 0.7;
      const x = banner.x + (sign < 0 ? -8 : banner.w + 8) + sign * rand() * 36;
      place(x, y, -Math.PI / 2 + sign * (0.2 + rand() * 0.35), 78 + rand() * 70, 13 + rand() * 16);
    }
  };
  gutter(-1);
  gutter(1);
  ctx.restore();
}

function drawIcicle(ctx, x, y, length, width, lean, rand) {
  if (length < 7 || width < 1.6) return;
  const tipX = x + lean;
  const tipY = y + length;
  const left = width * (0.48 + rand() * 0.3);
  const right = width * (0.32 + rand() * 0.38);
  const jagY = y + length * (0.18 + rand() * 0.16);
  const jagIn = left * (0.35 + rand() * 0.55);
  const jag2 = y + length * (0.48 + rand() * 0.14);
  ctx.beginPath();
  ctx.moveTo(x - left, y);
  ctx.lineTo(x - left * 0.92, y + length * 0.05);
  ctx.lineTo(x - left - jagIn * 0.15, jagY);
  ctx.lineTo(x - jagIn * 0.45, jagY + length * 0.04);
  ctx.lineTo(x - left * 0.22 + lean * 0.2, jag2);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(x + right * 0.2 + lean * 0.35, y + length * 0.7);
  ctx.lineTo(x + right * 1.08, y + length * (0.28 + rand() * 0.12));
  ctx.lineTo(x + right * 0.7, y + length * 0.08);
  ctx.lineTo(x + right, y);
  ctx.closePath();
  const grad = ctx.createLinearGradient(x - left, y, x + right, y + length * 0.25);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.2, 'rgba(236, 249, 255, 0.97)');
  grad.addColorStop(0.48, 'rgba(147, 207, 240, 0.95)');
  grad.addColorStop(0.74, 'rgba(30, 96, 168, 0.94)');
  grad.addColorStop(1, 'rgba(8, 42, 86, 0.92)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - left * 0.72, y + 1.5);
  ctx.lineTo(x - left * 0.18 + lean * 0.3, y + length * 0.48);
  ctx.lineTo(tipX - Math.sign(lean || 1) * 0.4, tipY - Math.max(2, length * 0.04));
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = Math.max(1, width * 0.09);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + right * 0.7, y + 1.5);
  ctx.lineTo(x + right * 0.16 + lean * 0.35, y + length * 0.58);
  ctx.lineTo(tipX + 0.6, tipY - Math.max(2, length * 0.05));
  ctx.strokeStyle = 'rgba(6, 32, 68, 0.82)';
  ctx.lineWidth = Math.max(1.1, width * 0.11);
  ctx.stroke();
}

function drawPortraitIcicles(ctx, cx, cy, radius, rand, clipBottom) {
  if (!(clipBottom > cy - radius)) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, DESIGN_WIDTH, clipBottom);
  const crown = cy - radius * 0.68;
  ctx.rect(cx - radius * 0.84, crown, radius * 1.68, radius * 2.3);
  ctx.clip('evenodd');

  const hangCluster = (x, y, leanBias, scale) => {
    const count = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i += 1) {
      const dominant = i === 0;
      const length = ((dominant ? 26 : 9) + rand() * (dominant ? 46 : 22)) * scale;
      const width = (dominant ? 6.5 : 3) + rand() * (dominant ? 7 : 4.5);
      drawIcicle(
        ctx,
        x + (rand() - 0.5) * 13,
        y + rand() * 3,
        length,
        width,
        leanBias + (rand() - 0.5) * 12,
        rand
      );
    }
  };

  let angle = Math.PI + 0.38;
  const end = Math.PI * 2 - 0.38;
  while (angle < end) {
    angle += 0.16 + rand() * 0.42;
    if (angle >= end) break;
    if (rand() < 0.16) {
      angle += 0.18 + rand() * 0.28;
      if (angle >= end) break;
    }
    const x = cx + Math.cos(angle) * (radius - 1);
    const y = cy + Math.sin(angle) * (radius - 1);
    hangCluster(x, y, Math.cos(angle) * 12, 0.82 + rand() * 0.35);
  }

  const sideDrips = (sign) => {
    let y = cy - radius * (0.78 + rand() * 0.08);
    const limit = cy + radius * 0.38;
    let guard = 0;
    while (y < limit && guard < 7) {
      guard += 1;
      y += 28 + rand() * 42;
      if (y >= limit) break;
      if (rand() < 0.18) {
        y += 12 + rand() * 16;
        continue;
      }
      hangCluster(cx + sign * (radius - 1), y, sign * (7 + rand() * 9), 1.15 + rand() * 0.45);
    }
  };
  sideDrips(-1);
  sideDrips(1);
  ctx.restore();
}

function drawBannerIcicles(ctx, x, y, width, rand, floor) {
  const room = floor - y;
  if (room < 12 || width < 24) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 20, y - 1, width + 40, room);
  ctx.clip();
  let cursor = x - 6;
  const end = x + width + 6;
  while (cursor < end) {
    cursor += 16 + rand() * 34;
    if (cursor >= end) break;
    if (rand() < 0.13) {
      cursor += 20 + rand() * 34;
      continue;
    }
    const count = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i += 1) {
      const dominant = i === 0;
      const length = Math.min(room - 2, (dominant ? 34 : 10) + rand() * (dominant ? 78 : 28));
      const icicleWidth = (dominant ? 4.5 : 2.4) + rand() * (dominant ? 6.5 : 3.5);
      drawIcicle(
        ctx,
        cursor + (rand() - 0.5) * 15,
        y,
        length,
        icicleWidth,
        (rand() - 0.5) * 11,
        rand
      );
    }
  }
  ctx.restore();
}

function drawFrostSpeck(ctx, x, y, size, alpha, rand) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rand() * Math.PI);
  ctx.strokeStyle = `rgba(240, 249, 255, ${alpha})`;
  ctx.fillStyle = `rgba(186, 230, 253, ${alpha * 0.38})`;
  ctx.lineWidth = 1.05;
  const points = 4 + Math.floor(rand() * 3);
  ctx.beginPath();
  for (let i = 0; i < points; i += 1) {
    const ang = (i / points) * Math.PI * 2 - Math.PI / 2;
    const len = size * (i % 2 === 0 ? 1 : 0.32 + rand() * 0.28);
    const px = Math.cos(ang) * len;
    const py = Math.sin(ang) * len * (0.7 + rand() * 0.25);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCrystal(ctx, x, y, size, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = `rgba(224, 242, 254, ${alpha})`;
  ctx.fillStyle = `rgba(186, 230, 253, ${alpha * 0.45})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(angle) * size;
    const py = Math.sin(angle) * size;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFrostField(ctx, box, rand) {
  ctx.save();
  roundRectPath(ctx, box.x, box.y, box.w, box.h, box.r);
  ctx.clip();
  for (let i = 0; i < 220; i += 1) {
    const x = box.x + rand() * box.w;
    const y = box.y + rand() * box.h;
    ctx.fillStyle = `rgba(224, 242, 254, ${0.08 + rand() * 0.38})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.5 + rand() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 26; i += 1) {
    const x = box.x + rand() * box.w;
    const y = box.y + rand() * box.h;
    const edge = x < box.x + 96 || x > box.x + box.w - 96 || y < box.y + 96 || y > box.y + box.h - 210;
    drawFrostSpeck(ctx, x, y, (edge ? 6 : 3) + rand() * (edge ? 9 : 4), 0.22 + rand() * 0.48, rand);
  }
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 8; i += 1) {
    const x = box.x + rand() * box.w;
    const y = box.y + rand() * box.h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(
      x + 40 + rand() * 80,
      y - 20 - rand() * 40,
      x - 30 - rand() * 50,
      y + 50 + rand() * 40,
      x + (rand() - 0.5) * 120,
      y + 70 + rand() * 40
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawSmokeField(ctx, box, cx, cy, rand) {
  ctx.save();
  roundRectPath(ctx, box.x, box.y, box.w, box.h, box.r);
  ctx.clip();
  for (let i = 0; i < 9; i += 1) {
    const ox = cx + (rand() - 0.5) * box.w * 0.85;
    const oy = box.y + box.h * (0.12 + rand() * 0.7);
    const radius = 90 + rand() * 210;
    const blob = ctx.createRadialGradient(ox, oy, 8, ox, oy, radius);
    blob.addColorStop(0, `rgba(${70 + Math.floor(rand() * 90)}, 0, ${10 + Math.floor(rand() * 20)}, ${0.42 + rand() * 0.3})`);
    blob.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = blob;
    ctx.beginPath();
    ctx.arc(ox, oy, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.strokeStyle = `rgba(${30 + Math.floor(rand() * 50)}, 0, 8, ${0.35 + rand() * 0.35})`;
    ctx.lineWidth = 12 + rand() * 20;
    ctx.lineCap = 'round';
    let angle = rand() * Math.PI * 2;
    let radius = 120 + rand() * 80;
    ctx.moveTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    for (let step = 0; step < 5; step += 1) {
      angle += 0.65 + rand() * 0.45;
      radius += (rand() - 0.35) * 36;
      const cAngle = angle - 0.4;
      const cRadius = radius + 28;
      ctx.quadraticCurveTo(
        cx + Math.cos(cAngle) * cRadius,
        cy + Math.sin(cAngle) * cRadius,
        cx + Math.cos(angle) * radius,
        cy + Math.sin(angle) * radius
      );
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawThornFrame(ctx, box) {
  const { x, y, w, h, r } = box;
  const inset = Math.max(18, r * 0.35);
  const edge = (horizontal, x1, y1, x2, y2, nx, ny, count) => {
    for (let i = 1; i < count; i += 1) {
      const t = i / count;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      const len = 16 + ((i * 5) % 4) * 4;
      const half = horizontal ? 8 : 7;
      ctx.beginPath();
      if (horizontal) {
        ctx.moveTo(px - half, py);
        ctx.lineTo(px, py + ny * len);
        ctx.lineTo(px + half, py);
      } else {
        ctx.moveTo(px, py - half);
        ctx.lineTo(px + nx * len, py);
        ctx.lineTo(px, py + half);
      }
      ctx.closePath();
      const grad = ctx.createLinearGradient(px, py, px + nx * len, py + ny * len);
      grad.addColorStop(0, '#4C0519');
      grad.addColorStop(0.55, '#7F1D1D');
      grad.addColorStop(1, '#1C060A');
      ctx.fillStyle = grad;
      ctx.fill();
    }
  };
  edge(true, x + inset, y + 18, x + w - inset, y + 18, 0, -1, 14);
  edge(true, x + inset, y + h - 18, x + w - inset, y + h - 18, 0, 1, 14);
  edge(false, x + 18, y + inset, x + 18, y + h - inset, -1, 0, 18);
  edge(false, x + w - 18, y + inset, x + w - 18, y + h - inset, 1, 0, 18);
  ctx.save();
  ctx.strokeStyle = 'rgba(127, 29, 29, 0.85)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  const zig = (x1, y1, x2, y2, nx, ny, count) => {
    for (let i = 0; i <= count; i += 1) {
      const t = i / count;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      const poke = i % 2 === 0 ? 11 : -4;
      const pointX = px + nx * poke;
      const pointY = py + ny * poke;
      if (i === 0) ctx.moveTo(pointX, pointY);
      else ctx.lineTo(pointX, pointY);
    }
  };
  zig(x + 36, y + 34, x + w - 36, y + 34, 0, 1, 16);
  ctx.stroke();
  ctx.beginPath();
  zig(x + 36, y + h - 34, x + w - 36, y + h - 34, 0, -1, 16);
  ctx.stroke();
  ctx.restore();
}

function drawPortraitSpikes(ctx, cx, cy, radius) {
  const count = 26;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    const len = 12 + (i % 3) * 7;
    const spread = 0.08;
    ctx.beginPath();
    ctx.moveTo(
      cx + Math.cos(angle - spread) * (radius + 2),
      cy + Math.sin(angle - spread) * (radius + 2)
    );
    ctx.lineTo(
      cx + Math.cos(angle) * (radius + len),
      cy + Math.sin(angle) * (radius + len)
    );
    ctx.lineTo(
      cx + Math.cos(angle + spread) * (radius + 2),
      cy + Math.sin(angle + spread) * (radius + 2)
    );
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#4C0519' : '#9F1239';
    ctx.fill();
  }
}

function drawSparkles(ctx, box, cx, cy, rand) {
  for (let i = 0; i < 42; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = 40 + rand() * Math.min(box.w, box.h) * 0.42;
    const x = cx + Math.cos(angle) * dist * (0.55 + rand());
    const y = cy + Math.sin(angle) * dist * (0.4 + rand() * 0.5);
    const size = 1.2 + rand() * 2.4;
    ctx.fillStyle = `rgba(${180 + Math.floor(rand() * 60)}, 255, ${220 + Math.floor(rand() * 35)}, ${0.35 + rand() * 0.55})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    if (rand() > 0.62) drawCrystal(ctx, x, y, 3 + rand() * 4, 0.35 + rand() * 0.4);
  }
}

function drawPregameSheen(ctx, box) {
  ctx.save();
  roundRectPath(ctx, box.x, box.y, box.w, box.h, box.r);
  ctx.clip();
  ctx.translate(box.x - 40, box.y + box.h * 0.05);
  ctx.rotate(-0.7);
  const band = ctx.createLinearGradient(0, 0, 0, 220);
  band.addColorStop(0, 'rgba(255,255,255,0)');
  band.addColorStop(0.45, 'rgba(210, 255, 245, 0.16)');
  band.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, box.w * 1.5, 220);
  ctx.restore();
}

function drawCookingBanner(ctx, text, cx, y, maxWidth, height, fontSize) {
  const banner = cookingBannerBox(ctx, text, cx, y, maxWidth, height, fontSize);
  const { label, x, w: width } = banner;
  roundRectPath(ctx, x, y, width, height, height / 2);
  const fill = ctx.createLinearGradient(x, y, x + width, y);
  fill.addColorStop(0, 'rgba(6, 40, 32, 0.94)');
  fill.addColorStop(1, 'rgba(12, 24, 18, 0.94)');
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#5EEAD4';
  ctx.stroke();
  ctx.fillStyle = '#5EEAD4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 8;
  withTracking(ctx, 1.1, () => {
    ctx.fillText(label, cx, y + height / 2 + 1);
  });
  ctx.shadowBlur = 0;
}

function drawIcyHeadline(ctx, text, cx, y, maxWidth, height, fontSize) {
  ctx.font = `900 ${fontSize}px ${FONT}`;
  const label = ellipsis(ctx, text, maxWidth);
  const width = ctx.measureText(label).width;
  const grad = ctx.createLinearGradient(cx - width / 2, y, cx + width / 2, y + height);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.4, '#E0F2FE');
  grad.addColorStop(0.72, '#7DD3FC');
  grad.addColorStop(1, '#38BDF8');
  ctx.fillStyle = grad;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(2, 8, 20, 0.9)';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(2, 12, 28, 0.72)';
  const mid = y + height * 0.42;
  ctx.strokeText(label, cx, mid);
  ctx.fillText(label, cx, mid);
  ctx.shadowBlur = 0;
  return { x: cx - width / 2, width, dripY: mid + fontSize * 0.46 };
}

function drawVillainHeadline(ctx, text, cx, y, maxWidth, height, fontSize) {
  ctx.font = `900 ${fontSize}px ${FONT}`;
  const label = ellipsis(ctx, text, maxWidth);
  const width = ctx.measureText(label).width;
  const grad = ctx.createLinearGradient(cx - width / 2, y, cx + width / 2, y + height);
  grad.addColorStop(0, '#FECACA');
  grad.addColorStop(0.35, '#FB7185');
  grad.addColorStop(0.7, '#BE123C');
  grad.addColorStop(1, '#7F1D1D');
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(0,0,0,0.78)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(label, cx, y + height * 0.46);
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(80, 0, 10, 0.85)';
  ctx.shadowBlur = 16;
  ctx.fillText(label, cx, y + height * 0.46);
  ctx.shadowBlur = 0;
}

function drawPregameBanner(ctx, text, cx, y, maxWidth, height, fontSize) {
  ctx.font = `900 ${fontSize}px ${FONT}`;
  const label = ellipsis(ctx, text, Math.max(120, maxWidth - 56));
  const width = Math.min(maxWidth, Math.ceil(ctx.measureText(label).width) + 72);
  const x = cx - width / 2;
  roundRectPath(ctx, x, y, width, height, height / 2);
  const fill = ctx.createLinearGradient(x, y, x + width, y);
  fill.addColorStop(0, '#059669');
  fill.addColorStop(0.55, '#14B8A6');
  fill.addColorStop(1, '#38BDF8');
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.stroke();
  ctx.fillStyle = '#F0FDFA';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 6;
  withTracking(ctx, 0.8, () => {
    ctx.fillText(label, cx, y + height / 2 + 1);
  });
  ctx.shadowBlur = 0;
}

function drawTextScrim(ctx, cx, top, bottom) {
  if (!(bottom > top + 8)) return;
  const width = 920;
  const x = cx - width / 2;
  const grad = ctx.createLinearGradient(x, 0, x + width, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.14, 'rgba(0,0,0,0.34)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.42)');
  grad.addColorStop(0.86, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, top, width, bottom - top);
}

function scoreFillStyle(ctx, mode, left, baseline, scoreFont, scoreW) {
  if (mode === 'cold') {
    const grad = ctx.createLinearGradient(left, baseline - scoreFont, left + scoreW, baseline);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.45, '#E0F2FE');
    grad.addColorStop(1, '#7DD3FC');
    return grad;
  }
  if (mode === 'enemy') {
    const grad = ctx.createLinearGradient(left, baseline - scoreFont, left, baseline);
    grad.addColorStop(0, '#FEE2E2');
    grad.addColorStop(0.45, '#FB7185');
    grad.addColorStop(1, '#BE123C');
    return grad;
  }
  return '#F8FAFC';
}

function drawScoreBlock(ctx, score, caption, cx, baseline, scoreFont, color, mode) {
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
  ctx.fillStyle = scoreFillStyle(ctx, mode, left, baseline, scoreFont, scoreW);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.72)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 2;
  if (numeric) drawTabular(ctx, score, left, baseline);
  else ctx.fillText(score, left, baseline);
  ctx.restore();
  ctx.font = `800 ${captionSize}px ${FONT}`;
  ctx.fillStyle = mode === 'enemy' ? '#FECDD3' : '#CBD5E1';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 6;
  ctx.fillText(caption, left + scoreW + gap, baseline - Math.round(scoreFont * 0.56));
  ctx.shadowBlur = 0;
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
  const boom = line.key === 'cooking' && isBoomPerformance(view);
  const mode = boom
    ? 'cooking'
    : line.key === 'cold' || line.key === 'enemy' || line.key === 'pregame'
      ? line.key
      : 'neutral';
  const palette = modePalette(mode);
  const rand = mulberry32(hashSeed(`${player?.name}|${mode}|${view.shown}|${view.proj}`));
  const kickoffLabel = formatKickoffLabel(player);
  const bannerSpec = mode === 'cold'
    ? { banterH: 112, banterFont: 50 }
    : mode === 'enemy'
      ? { banterH: 104, banterFont: 56 }
      : mode === 'cooking'
        ? { banterH: 78, banterFont: 30, gapBanter: 62 }
        : mode === 'pregame'
          ? { banterH: 74, banterFont: 28 }
          : { banterH: 60, banterFont: 28 };
  const hero = layoutHero(ctx, {
    heroTop: headerBottom + 16,
    heroLimit: tray.y - 18,
    name: player?.name || 'Player',
    nameMaxWidth: box.w - 168,
    hasMeta: Boolean(subline),
    hasBanter: Boolean(line.tag),
    showPill: mode !== 'pregame',
    ...bannerSpec
  });

  const spotlight = { cx, cy: hero.cy, radius: hero.r };
  const ringColor = mode === 'enemy' ? '#9F1239' : mode === 'cooking' ? '#FBBF24' : palette.frame;
  const pillBorder = mode === 'cold' ? '#7DD3FC' : mode === 'enemy' ? '#E11D48' : mode === 'cooking' || mode === 'pregame' ? '#34D399' : line.color;
  drawBackdrop(ctx, palette.glow, spotlight, mode);
  drawSlab(ctx, box, palette.frame, spotlight, mode);
  if (mode === 'cooking') {
    drawHoloSheen(ctx, box);
  } else if (mode === 'cold') {
    drawIceSheen(ctx, box);
    drawFrostField(ctx, box, rand);
  } else if (mode === 'enemy') {
    drawSmokeField(ctx, box, cx, hero.cy, rand);
  } else if (mode === 'pregame') {
    drawPregameSheen(ctx, box);
    drawSparkles(ctx, box, cx, hero.cy, rand);
  }

  const logoX = box.x + 52;
  drawMarkTile(ctx, assets.logo, logoX, headerTop, logoSize);
  drawWordmark(ctx, logoX + logoSize + 16, headerTop + logoSize / 2, 36, 'left');
  const statusHeight = mode === 'cold' ? 48 : 52;
  const statusFont = mode === 'cold' ? 20 : 22;
  drawPartsPill(
    ctx,
    headerParts(view, line, kickoffLabel),
    box.x + box.w - 52,
    headerTop + logoSize / 2 - statusHeight / 2,
    statusHeight,
    statusFont,
    pillBorder,
    true
  );

  drawHeadshot(ctx, player, assets.headshot, cx, hero.cy, hero.r, ringColor);
  const nameTop = hero.nameBaselines[0] - hero.metrics.nameFont;
  const textBottom = hero.pillY + hero.metrics.pillH;
  if (mode === 'cooking') {
    drawPortraitFlames(ctx, cx, hero.cy, hero.r, rand, {
      top: box.y + 20,
      bottom: nameTop - 4,
      holes: [
        { x: box.x + 40, y: headerTop - 10, w: 440, h: logoSize + 24 },
        { x: box.x + box.w - 480, y: headerTop - 10, w: 440, h: logoSize + 24 }
      ]
    });
    drawEmbers(ctx, box, rand, [
      { circle: true, cx, cy: hero.cy, r: hero.r - 4 },
      { x: cx - 430, y: nameTop - 8, w: 860, h: textBottom - nameTop + 20 },
      { x: box.x + 40, y: headerTop - 10, w: 440, h: logoSize + 24 },
      { x: box.x + box.w - 480, y: headerTop - 10, w: 440, h: logoSize + 24 },
      { x: tray.x - 8, y: tray.y - 4, w: tray.w + 16, h: tray.h + 12 }
    ]);
  }
  if (mode === 'cold') drawPortraitIcicles(ctx, cx, hero.cy, hero.r, rand, nameTop - 4);
  if (mode === 'enemy') drawPortraitSpikes(ctx, cx, hero.cy, hero.r + 8);

  drawTextScrim(ctx, cx, nameTop - 8, textBottom + 8);

  ctx.font = `800 ${hero.metrics.nameFont}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  hero.lines.forEach((nameLine, index) => {
    const y = hero.nameBaselines[0] + index * hero.nameLineH;
    const width = ctx.measureText(nameLine).width;
    if (mode === 'enemy') {
      const grad = ctx.createLinearGradient(cx - width / 2, y - hero.metrics.nameFont, cx + width / 2, y);
      grad.addColorStop(0, '#FECACA');
      grad.addColorStop(0.45, '#FB7185');
      grad.addColorStop(1, '#9F1239');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#F8FAFC';
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 8;
    ctx.fillText(nameLine, cx, y);
    ctx.restore();
  });
  if (subline) {
    ctx.font = `700 ${hero.metrics.metaFont}px ${FONT}`;
    ctx.fillStyle = mode === 'enemy' ? '#FECDD3' : '#CBD5E1';
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 6;
    ctx.fillText(subline, cx, hero.metaBaseline);
    ctx.restore();
  }

  const score = view.pregame && view.proj == null ? '—' : formatPoints(view.shown);
  const caption = view.pregame ? 'PROJ' : 'PTS';
  drawScoreBlock(ctx, score, caption, cx, hero.scoreBaseline, hero.metrics.scoreFont, ringColor, mode);
  if (mode !== 'pregame') {
    drawPartsPill(
      ctx,
      pillParts(view, line.color),
      cx,
      hero.pillY,
      hero.metrics.pillH,
      hero.metrics.pillFont,
      pillBorder,
      false
    );
  }
  if (line.tag && hero.banterY != null) {
    const maxWidth = box.w - 128;
    if (mode === 'cooking') {
      const banner = cookingBannerBox(ctx, line.tag, cx, hero.banterY, maxWidth, hero.metrics.banterH, hero.metrics.banterFont);
      const pillBottom = hero.pillY + hero.metrics.pillH;
      drawBannerFlames(ctx, banner, hero.cy + hero.r + 6, tray.y - 6, rand, [
        { x: cx - 410, y: nameTop - 10, w: 820, h: pillBottom - nameTop + 14 }
      ]);
      drawCookingBanner(ctx, line.tag, cx, hero.banterY, maxWidth, hero.metrics.banterH, hero.metrics.banterFont);
    } else if (mode === 'cold') {
      const placed = drawIcyHeadline(ctx, line.tag, cx, hero.banterY, maxWidth, hero.metrics.banterH, hero.metrics.banterFont);
      drawBannerIcicles(ctx, placed.x, placed.dripY, placed.width, rand, tray.y - 8);
    } else if (mode === 'enemy') {
      drawVillainHeadline(ctx, line.tag, cx, hero.banterY, maxWidth, hero.metrics.banterH, hero.metrics.banterFont);
    } else if (mode === 'pregame') {
      drawPregameBanner(ctx, line.tag, cx, hero.banterY, maxWidth, hero.metrics.banterH, hero.metrics.banterFont);
    } else {
      drawBanterTag(ctx, line.tag, line.color, cx, hero.banterY, maxWidth, hero.metrics.banterH, hero.metrics.banterFont);
    }
  }

  drawTray(ctx, tray);
  drawStakes(ctx, exposure, geo, chips);
  drawFooter(ctx, box, palette.glow);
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
