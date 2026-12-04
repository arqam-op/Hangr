import { Router } from 'express';
import { one, all, run } from '../db.js';
import { requireAuth } from '../auth.js';
import { outfitOut, bad } from '../util.js';
import { logOutfitWear } from './outfits.js';
import { forecast, geocode } from '../weather.js';

const r = Router();
r.use(requireAuth);
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

function planOut(p, userId) {
  const o = one('SELECT * FROM outfits WHERE id = ?', p.outfit_id);
  return { ...p, worn: !!p.worn, outfit: o ? outfitOut(o, userId) : null };
}

r.get('/plans', (req, res) => {
  const { from = '0000-01-01', to = '9999-12-31' } = req.query;
  const rows = all('SELECT * FROM plans WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date, id', req.user.id, from, to);
  res.json({ plans: rows.map(p => planOut(p, req.user.id)) });
});

r.post('/plans', (req, res) => {
  const { outfit_id, date, occasion, trip_id } = req.body || {};
  if (!isDate(date)) return bad(res, 'Pick a date');
  if (!one('SELECT 1 FROM outfits WHERE id = ? AND user_id = ?', outfit_id, req.user.id)) return bad(res, 'Pick one of your saved looks');
  if (trip_id && !one('SELECT 1 FROM trips WHERE id = ? AND user_id = ?', trip_id, req.user.id)) return bad(res, 'Unknown trip');
  const info = run('INSERT INTO plans (user_id, outfit_id, date, occasion, trip_id) VALUES (?,?,?,?,?)', req.user.id, outfit_id, date, occasion?.trim() || null, trip_id || null);
  res.json({ plan: planOut(one('SELECT * FROM plans WHERE id = ?', info.lastInsertRowid), req.user.id) });
});

r.delete('/plans/:id', (req, res) => {
  run('DELETE FROM plans WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  res.json({ ok: true });
});

r.post('/plans/:id/worn', (req, res) => {
  const p = one('SELECT * FROM plans WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!p) return bad(res, 'Not found', 404);
  if (p.worn) { run('DELETE FROM wears WHERE plan_id = ?', p.id); run('UPDATE plans SET worn = 0 WHERE id = ?', p.id); }
  else { logOutfitWear(req.user.id, p.outfit_id, p.date, p.id); run('UPDATE plans SET worn = 1 WHERE id = ?', p.id); }
  res.json({ plan: planOut(one('SELECT * FROM plans WHERE id = ?', p.id), req.user.id) });
});

// Trips
r.get('/trips', (req, res) => {
  res.json({ trips: all('SELECT * FROM trips WHERE user_id = ? ORDER BY start_date DESC', req.user.id) });
});

r.post('/trips', (req, res) => {
  const { name, destination, lat, lon, start_date, end_date } = req.body || {};
  if (!name?.trim()) return bad(res, 'Name the trip');
  if (!isDate(start_date) || !isDate(end_date) || end_date < start_date) return bad(res, 'Check the trip dates');
  const info = run('INSERT INTO trips (user_id, name, destination, lat, lon, start_date, end_date) VALUES (?,?,?,?,?,?,?)',
    req.user.id, name.trim(), destination || null, lat ?? null, lon ?? null, start_date, end_date);
  res.json({ trip: one('SELECT * FROM trips WHERE id = ?', info.lastInsertRowid) });
});

r.delete('/trips/:id', (req, res) => {
  run('DELETE FROM trips WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  res.json({ ok: true });
});

r.get('/trips/:id', async (req, res) => {
  const t = one('SELECT * FROM trips WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!t) return bad(res, 'Not found', 404);
  const plans = all('SELECT * FROM plans WHERE user_id = ? AND (trip_id = ? OR date BETWEEN ? AND ?) ORDER BY date', req.user.id, t.id, t.start_date, t.end_date).map(p => planOut(p, req.user.id));
  // Packing list: unique pieces across the trip's looks
  const pack = new Map();
  for (const p of plans) for (const l of p.outfit?.layout || []) if (l.item) {
    const e = pack.get(l.item.id) || { item: l.item, looks: 0 }; e.looks++; pack.set(l.item.id, e);
  }
  let weather = null;
  if (t.lat != null) { try { weather = await forecast(t.lat, t.lon); } catch { weather = null; } }
  res.json({ trip: t, plans, packing: [...pack.values()].sort((a, b) => a.item.type.localeCompare(b.item.type)), weather });
});

// Weather
r.get('/weather', async (req, res) => {
  const lat = req.query.lat != null ? +req.query.lat : req.user.lat;
  const lon = req.query.lon != null ? +req.query.lon : req.user.lon;
  if (lat == null || lon == null || Number.isNaN(lat)) return res.json({ days: {}, location: null });
  try { res.json({ days: await forecast(lat, lon), location: req.query.lat ? null : req.user.city }); }
  catch (e) { res.json({ days: {}, location: req.user.city, error: 'Weather is unavailable right now' }); }
});

r.get('/geocode', async (req, res) => {
  if (!req.query.q?.trim()) return res.json({ places: [] });
  try { res.json({ places: await geocode(req.query.q.trim()) }); }
  catch { bad(res, 'Location search is unavailable right now', 502); }
});

export default r;
