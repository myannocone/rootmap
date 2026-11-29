/** Dark Game Slate header surface (Tailwind slate-900). */
export const DARK_HEADER_BG = '#0F172A';

/** Bright off-white used when a club color would disappear on that surface. */
export const DARK_TEAM_LABEL = '#F8FAFC';

function relativeLuminance(hex) {
  const raw = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return 0;
  const channels = [0, 2, 4].map((index) => {
    const value = parseInt(raw.slice(index, index + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return (0.2126 * channels[0]) + (0.7152 * channels[1]) + (0.0722 * channels[2]);
}

export function contrastRatio(foreground, background) {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Game Slate matchup header team code.
 * Dark mode always paints the left (away) code in bright off-white so club
 * colors such as NO and NYG cannot disappear on the slate background.
 * The right code keeps a bright club color and uses the same off-white when
 * that color fails contrast.
 */
export function slateHeaderTeamColor(brandColor, { isLight = false, side = 'away' } = {}) {
  const brand = brandColor || '#334155';
  if (isLight) return brand;
  if (side === 'away') return DARK_TEAM_LABEL;
  return contrastRatio(brand, DARK_HEADER_BG) >= 4.5 ? brand : DARK_TEAM_LABEL;
}
