// Shared color vocabulary. hue: degrees, null for neutrals; sat: rough saturation 0..1
export const COLORS = {
  black: { hex: '#1c1c1e', hue: null }, white: { hex: '#f7f5f0', hue: null }, grey: { hex: '#9a9a9e', hue: null },
  cream: { hex: '#ede3cc', hue: null }, beige: { hex: '#d6c3a1', hue: null }, brown: { hex: '#7b5136', hue: 25, sat: 0.4, neutralish: true },
  navy: { hex: '#1f2f56', hue: 225, sat: 0.5, neutralish: true }, denim: { hex: '#4a6c96', hue: 215, sat: 0.4, neutralish: true },
  blue: { hex: '#2f6fd6', hue: 218, sat: 0.8 }, 'light blue': { hex: '#9cc4ea', hue: 208, sat: 0.5 }, teal: { hex: '#1f8a85', hue: 177, sat: 0.7 },
  green: { hex: '#2f8f4e', hue: 140, sat: 0.6 }, olive: { hex: '#6b6b35', hue: 60, sat: 0.35, neutralish: true }, yellow: { hex: '#f2cd3a', hue: 50, sat: 0.9 },
  mustard: { hex: '#c99a2e', hue: 42, sat: 0.65 }, orange: { hex: '#e8772e', hue: 25, sat: 0.85 }, red: { hex: '#c9302c', hue: 2, sat: 0.85 },
  burgundy: { hex: '#6e1f2e', hue: 348, sat: 0.6 }, pink: { hex: '#ee9cb8', hue: 340, sat: 0.6 }, purple: { hex: '#6b3fa0', hue: 270, sat: 0.6 },
  lavender: { hex: '#bba7dd', hue: 262, sat: 0.4 }, multicolor: { hex: '#888888', hue: null, multi: true },
};
export const TYPES = ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'bag', 'accessory'];
export const SEASONS = ['spring', 'summer', 'autumn', 'winter', 'all'];

const isNeutral = c => { const x = COLORS[c]; return !x || x.hue === null || x.neutralish; };
const hueDiff = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/** Score how well color a goes with color b, with a short reason. */
export function colorMatch(a, b) {
  if (!COLORS[a] || !COLORS[b]) return { score: 0.5, why: null };
  if (COLORS[a].multi || COLORS[b].multi) return isNeutral(a) || isNeutral(b) ? { score: 1.5, why: 'a solid neutral calms a busy print' } : { score: -0.5, why: null };
  if (a === b) return { score: isNeutral(a) ? 1.2 : 0.8, why: `tonal ${a} on ${a}` };
  if (isNeutral(a) && isNeutral(b)) return { score: 1.5, why: `${a} and ${b} are easy neutrals together` };
  if (isNeutral(a) || isNeutral(b)) { const pop = isNeutral(a) ? b : a; return { score: 2, why: `${pop} pops against a neutral` }; }
  const d = hueDiff(COLORS[a].hue, COLORS[b].hue);
  if (d < 35) return { score: 1.5, why: `${a} and ${b} are analogous shades` };
  if (d > 150) return { score: 1.8, why: `${a} and ${b} are complementary` };
  if (d > 110) return { score: 0.8, why: `${a} and ${b} make a bold split-complement` };
  return { score: -1, why: null };
}

export const seasonOk = (s, season) => !season || s === 'all' || s === season || season === 'all';

export function seasonForDate(date = new Date(), lat = 30) {
  const m = date.getMonth(); // 0-based
  const north = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][m];
  if (lat >= 0) return north;
  return { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' }[north];
}
