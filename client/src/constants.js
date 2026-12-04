export const COLORS = {
  black: '#1c1c1e', white: '#f7f5f0', grey: '#9a9a9e', cream: '#ede3cc', beige: '#d6c3a1', brown: '#7b5136',
  navy: '#1f2f56', denim: '#4a6c96', blue: '#2f6fd6', 'light blue': '#9cc4ea', teal: '#1f8a85', green: '#2f8f4e',
  olive: '#6b6b35', yellow: '#f2cd3a', mustard: '#c99a2e', orange: '#e8772e', red: '#c9302c', burgundy: '#6e1f2e',
  pink: '#ee9cb8', purple: '#6b3fa0', lavender: '#bba7dd', multicolor: 'conic-gradient(#e8772e, #ee9cb8, #2f6fd6, #2f8f4e, #e8772e)',
};
export const TYPES = ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'bag', 'accessory'];
export const TYPE_LABEL = { top: 'Tops', bottom: 'Bottoms', dress: 'Dresses', outerwear: 'Outerwear', shoes: 'Shoes', bag: 'Bags', accessory: 'Accessories' };
export const SEASONS = ['all', 'spring', 'summer', 'autumn', 'winter'];
export const SEASON_LABEL = { all: 'All year', spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
export const OCCASIONS = ['Casual', 'Work', 'Evening', 'Brunch', 'Date', 'Party', 'Wedding', 'Travel', 'Sport'];
// Default canvas position per type: [x%, y%, width%]
export const POS = { outerwear: [8, 6, 40], top: [30, 4, 38], dress: [30, 4, 40], bottom: [32, 40, 34], shoes: [60, 70, 26], bag: [68, 34, 24], accessory: [64, 4, 22] };
export const THEY_SHARE = {
  items: { all: 'their whole closet', selected: 'pieces they picked', none: 'no pieces' },
  outfits: { all: 'all their saved looks', selected: 'looks they picked', none: 'no looks' },
};
export const MODE_LABEL = {
  items: { all: 'Whole closet', selected: 'Only pieces I pick', none: 'No pieces' },
  outfits: { all: 'All saved looks', selected: 'Only looks I pick', none: 'No looks' },
};

const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Nearest named color to an rgb triple (weighted Euclidean). */
export function nearestColor([r, g, b]) {
  let best = 'grey', bestD = Infinity;
  for (const [name, hex] of Object.entries(COLORS)) {
    if (!hex.startsWith('#')) continue;
    const [R, G, B] = hexRgb(hex);
    const rm = (r + R) / 2;
    const d = (2 + rm / 256) * (r - R) ** 2 + 4 * (g - G) ** 2 + (2 + (255 - rm) / 256) * (b - B) ** 2;
    if (d < bestD) { bestD = d; best = name; }
  }
  return best;
}

export const fmtDate = (iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(iso + 'T12:00:00').toLocaleDateString(undefined, opts);
export const isoDate = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => isoDate(new Date());
