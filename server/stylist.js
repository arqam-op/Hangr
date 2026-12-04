// Rule-based pairing engine. Works offline; ai.js upgrades it with Claude when a key is configured.
import { colorMatch, seasonOk } from './colors.js';

const SLOT_ORDER = ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'bag', 'accessory'];

/** Which item types the look still needs, given what is selected. */
export function missingSlots(selected, tempC) {
  const t = new Set(selected.map(i => i.type));
  const need = [];
  if (t.has('dress')) { /* dress covers top+bottom */ }
  else if (t.has('top') && !t.has('bottom')) need.push('bottom');
  else if (t.has('bottom') && !t.has('top')) need.push('top');
  else if (!t.has('top') && !t.has('bottom')) need.push('top', 'bottom');
  if (!t.has('shoes')) need.push('shoes');
  if (!t.has('outerwear') && (tempC == null || tempC < 18)) need.push('outerwear');
  if (!t.has('bag')) need.push('bag');
  if (!t.has('accessory')) need.push('accessory');
  return need;
}

/** Score a candidate against the current selection. Returns {score, reasons[]}. */
export function scoreCandidate(c, selected, { season, tempC, wearCount = 0 } = {}) {
  let score = 0; const reasons = [];
  for (const s of selected) {
    const m = colorMatch(c.color, s.color);
    score += m.score;
    if (m.why && m.score >= 1.5 && reasons.length < 2 && !reasons.includes(m.why)) reasons.push(m.why);
  }
  if (selected.length) score /= Math.sqrt(selected.length);
  if (season) {
    if (seasonOk(c.season, season)) score += 1;
    else { score -= 2.5; }
  }
  if (tempC != null) {
    if (tempC < 10 && (c.season === 'winter' || c.type === 'outerwear')) { score += 1; reasons.push(`warm enough for ${Math.round(tempC)}°C`); }
    if (tempC > 25 && c.season === 'summer') { score += 1; reasons.push(`light for a ${Math.round(tempC)}°C day`); }
    if (tempC > 25 && (c.season === 'winter' || c.type === 'outerwear')) score -= 2;
  }
  if (c.owner) score -= 0.5; // prefer your own pieces, but still surface great borrows
  else if (wearCount === 0) { score += 0.4; if (reasons.length < 3) reasons.push('you have not worn it yet'); }
  return { score, reasons };
}

/**
 * Suggest pieces that complete the look.
 * candidates: items (own + friends'), selected: items already on the canvas.
 */
export function suggest({ selected, candidates, season, tempC, wearCounts = {}, perSlot = 3 }) {
  const chosenIds = new Set(selected.map(i => `${i.user_id}:${i.id}`));
  const slots = missingSlots(selected, tempC);
  const out = [];
  for (const slot of slots) {
    const ranked = candidates
      .filter(c => c.type === slot && !chosenIds.has(`${c.user_id}:${c.id}`))
      .map(c => ({ item: c, ...scoreCandidate(c, selected, { season, tempC, wearCount: wearCounts[c.id] || 0 }) }))
      .filter(r => r.score > -1)
      .sort((a, b) => b.score - a.score)
      .slice(0, perSlot);
    for (const r of ranked) out.push({ itemId: r.item.id, slot, score: +r.score.toFixed(2), reason: capitalize(r.reasons.join('; ') || `a solid ${slot} for this look`) });
  }
  return { suggestions: out, tip: tipFor(selected, tempC), source: 'rules' };
}

/** Build a complete outfit greedily, starting from a least-worn base piece. */
export function composeOutfit({ candidates, season, tempC, wearCounts = {}, seed }) {
  const bases = candidates.filter(c => (c.type === 'top' || c.type === 'dress') && seasonOk(c.season, season) && !c.owner);
  if (!bases.length) return [];
  bases.sort((a, b) => (wearCounts[a.id] || 0) - (wearCounts[b.id] || 0));
  const pool = bases.slice(0, Math.max(3, Math.ceil(bases.length / 2)));
  const start = pool[(seed ?? Math.floor(Math.random() * 1e6)) % pool.length];
  const look = [start];
  for (let guard = 0; guard < 6; guard++) {
    const slots = missingSlots(look, tempC).filter(s => s !== 'accessory' || look.length < 4);
    if (!slots.length) break;
    const slot = slots[0];
    const best = candidates
      .filter(c => c.type === slot && !c.owner)
      .map(c => ({ c, s: scoreCandidate(c, look, { season, tempC, wearCount: wearCounts[c.id] || 0 }).score }))
      .sort((a, b) => b.s - a.s)[0];
    if (!best || best.s < -0.5) { if (slot === 'bottom' || slot === 'top') return look; candidates = candidates.filter(c => c.type !== slot); continue; }
    look.push(best.c);
  }
  return look.sort((a, b) => SLOT_ORDER.indexOf(a.type) - SLOT_ORDER.indexOf(b.type));
}

function tipFor(selected, tempC) {
  if (!selected.length) return 'Drop a piece on the canvas and I will suggest what goes with it.';
  if (tempC != null && tempC < 8) return 'It is cold out: layer a knit under your coat and pick closed shoes.';
  if (tempC != null && tempC > 27) return 'It is hot: keep fabrics light and colors bright or pale.';
  const neutrals = selected.filter(s => ['black', 'white', 'grey', 'beige', 'cream', 'navy', 'denim', 'brown'].includes(s.color)).length;
  if (neutrals === selected.length) return 'All neutrals so far: one bold accent piece will lift the look.';
  return 'Keep to two or three colors so the look reads as intentional.';
}
const capitalize = s => s.charAt(0).toUpperCase() + s.slice(1);
