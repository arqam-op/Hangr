// Simple flat-lay SVG illustrations used for demo items (and as a placeholder style).
import { COLORS } from './colors.js';

const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v + amt))));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
};

const SHAPES = {
  top: (f, s) => `<path d="M70 40 L100 30 Q120 48 140 30 L170 40 L205 80 L180 100 L165 85 L165 200 L75 200 L75 85 L60 100 L35 80 Z" fill="${f}" stroke="${s}" stroke-width="3" stroke-linejoin="round"/><path d="M100 30 Q120 52 140 30" fill="none" stroke="${s}" stroke-width="3"/>`,
  bottom: (f, s) => `<path d="M78 30 L162 30 L172 210 L130 210 L120 95 L110 210 L68 210 Z" fill="${f}" stroke="${s}" stroke-width="3" stroke-linejoin="round"/><line x1="78" y1="45" x2="162" y2="45" stroke="${s}" stroke-width="3"/>`,
  dress: (f, s) => `<path d="M95 25 L105 25 Q120 45 135 25 L145 25 L150 80 L135 95 L185 210 L55 210 L105 95 L90 80 Z" fill="${f}" stroke="${s}" stroke-width="3" stroke-linejoin="round"/><line x1="105" y1="95" x2="135" y2="95" stroke="${s}" stroke-width="3"/>`,
  outerwear: (f, s) => `<path d="M72 35 L100 25 L120 60 L140 25 L168 35 L205 90 L185 215 L163 210 L163 110 L165 215 L75 215 L77 110 L77 210 L55 215 L35 90 Z" fill="${f}" stroke="${s}" stroke-width="3" stroke-linejoin="round"/><line x1="120" y1="60" x2="120" y2="215" stroke="${s}" stroke-width="3"/><circle cx="128" cy="100" r="4" fill="${s}"/><circle cx="128" cy="140" r="4" fill="${s}"/><circle cx="128" cy="180" r="4" fill="${s}"/>`,
  shoes: (f, s) => `<path d="M30 150 L30 110 Q60 105 80 125 Q110 145 150 150 Q170 154 170 172 L30 172 Z" fill="${f}" stroke="${s}" stroke-width="3" stroke-linejoin="round"/><path d="M80 110 L80 70 Q110 65 130 85 Q160 105 200 110 Q215 114 215 132 L80 132" fill="${f}" stroke="${s}" stroke-width="3" stroke-linejoin="round"/><line x1="30" y1="172" x2="170" y2="172" stroke="${s}" stroke-width="6"/><line x1="80" y1="132" x2="215" y2="132" stroke="${s}" stroke-width="6"/>`,
  bag: (f, s) => `<path d="M85 85 Q85 40 120 40 Q155 40 155 85" fill="none" stroke="${s}" stroke-width="7"/><rect x="50" y="80" width="140" height="120" rx="14" fill="${f}" stroke="${s}" stroke-width="3"/><rect x="108" y="100" width="24" height="14" rx="3" fill="${s}"/>`,
  accessory: (f, s) => `<ellipse cx="120" cy="150" rx="95" ry="28" fill="${f}" stroke="${s}" stroke-width="3"/><path d="M70 150 Q70 70 120 70 Q170 70 170 150 Z" fill="${f}" stroke="${s}" stroke-width="3"/><path d="M72 135 Q120 150 168 135" fill="none" stroke="${shade(s, 30)}" stroke-width="10"/>`,
};

export function garmentSVG(type, color) {
  const hex = COLORS[color]?.hex || '#999999';
  const light = parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16) > 600;
  const fill = color === 'multicolor' ? 'url(#multi)' : hex;
  const stroke = light ? shade(hex, -70) : shade(hex, -45);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="multi" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8772e"/><stop offset=".5" stop-color="#ee9cb8"/><stop offset="1" stop-color="#2f6fd6"/></linearGradient></defs>${(SHAPES[type] || SHAPES.top)(fill, stroke)}</svg>`;
}
