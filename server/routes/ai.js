import { Router } from 'express';
import fs from 'node:fs';
import { one, all } from '../db.js';
import { requireAuth } from '../auth.js';
import { friendItemsFor, canViewItem } from '../sharing.js';
import { aiSuggest, aiTag, aiEnabled } from '../ai.js';
import { composeOutfit } from '../stylist.js';
import { seasonForDate } from '../colors.js';
import { forecast, avgTemp } from '../weather.js';
import { itemOut, bad, todayISO } from '../util.js';
import { upload } from './items.js';

const r = Router();
r.use(requireAuth);

async function context(user, date) {
  const d = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayISO();
  let weather = null;
  if (user.lat != null) { try { weather = (await forecast(user.lat, user.lon))[d] || null; } catch { /* offline */ } }
  return { date: d, weather, tempC: avgTemp(weather), season: seasonForDate(new Date(d + 'T12:00:00'), user.lat ?? 30) };
}
const wearCounts = uid => Object.fromEntries(all('SELECT item_id, COUNT(*) n FROM wears WHERE user_id = ? GROUP BY item_id', uid).map(w => [w.item_id, w.n]));

r.get('/ai/status', (req, res) => res.json({ claude: aiEnabled() }));

r.post('/ai/suggest', async (req, res) => {
  const { itemIds = [], includeFriends = true, date, occasion } = req.body || {};
  const selected = itemIds.map(id => one('SELECT * FROM items WHERE id = ?', id)).filter(i => canViewItem(req.user.id, i));
  const own = all('SELECT * FROM items WHERE user_id = ?', req.user.id);
  const candidates = [...own, ...(includeFriends ? friendItemsFor(req.user.id) : [])];
  const ctx = await context(req.user, date);
  const result = await aiSuggest({ selected, candidates, season: ctx.season, tempC: ctx.tempC, occasion, wearCounts: wearCounts(req.user.id) });
  const byId = Object.fromEntries(candidates.map(c => [c.id, c]));
  res.json({
    ...result, weather: ctx.weather, season: ctx.season,
    suggestions: result.suggestions.filter(s => byId[s.itemId]).map(s => ({ ...s, item: itemOut(byId[s.itemId], req.user.id) })),
  });
});

// "Style me": a complete look from your own closet for a date
r.post('/ai/compose', async (req, res) => {
  const ctx = await context(req.user, req.body?.date);
  const own = all('SELECT * FROM items WHERE user_id = ?', req.user.id);
  const look = composeOutfit({ candidates: own, season: ctx.season, tempC: ctx.tempC, wearCounts: wearCounts(req.user.id), seed: req.body?.seed });
  if (!look.length) return bad(res, 'Add a few tops or dresses for this season first');
  res.json({ items: look.map(i => itemOut(i)), weather: ctx.weather, season: ctx.season });
});

r.post('/ai/tag', upload.single('image'), async (req, res) => {
  if (!req.file) return bad(res, 'Attach a photo');
  try {
    const data = fs.readFileSync(req.file.path).toString('base64');
    const tags = await aiTag(data, req.file.mimetype);
    res.json({ tags, enabled: aiEnabled() });
  } finally { fs.rm(req.file.path, () => {}); }
});

export default r;
