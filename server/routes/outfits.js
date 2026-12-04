import { Router } from 'express';
import { one, all, run, tx } from '../db.js';
import { requireAuth } from '../auth.js';
import { canViewItem } from '../sharing.js';
import { outfitOut, bad, todayISO } from '../util.js';

const r = Router();
r.use(requireAuth);

function cleanLayout(layout, userId) {
  if (!Array.isArray(layout) || !layout.length) throw new Error('Add at least one piece to the look');
  if (layout.length > 20) throw new Error('A look can hold up to 20 pieces');
  return layout.map((l, idx) => {
    const item = one('SELECT * FROM items WHERE id = ?', Number(l.itemId));
    if (!canViewItem(userId, item)) throw new Error('One of the pieces is not available to you');
    const num = (v, lo, hi, d) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : d));
    return { itemId: item.id, x: num(l.x, -20, 100, 10), y: num(l.y, -20, 100, 10), w: num(l.w, 8, 80, 30), z: num(l.z, 0, 99, idx), r: num(l.r, -45, 45, 0) };
  });
}

r.get('/outfits', (req, res) => {
  const rows = all('SELECT * FROM outfits WHERE user_id = ? ORDER BY created_at DESC, id DESC', req.user.id);
  const worn = Object.fromEntries(all('SELECT outfit_id, COUNT(DISTINCT date) n, MAX(date) last FROM wears WHERE user_id = ? AND outfit_id IS NOT NULL GROUP BY outfit_id', req.user.id).map(w => [w.outfit_id, w]));
  res.json({ outfits: rows.map(o => ({ ...outfitOut(o, req.user.id), wear_count: worn[o.id]?.n || 0, last_worn: worn[o.id]?.last || null })) });
});

r.post('/outfits', (req, res) => {
  try {
    const { name, occasion, layout, shared } = req.body || {};
    if (!name?.trim()) return bad(res, 'Give the look a name');
    const info = run('INSERT INTO outfits (user_id, name, occasion, layout, shared) VALUES (?,?,?,?,?)',
      req.user.id, name.trim().slice(0, 80), occasion?.trim() || null, JSON.stringify(cleanLayout(layout, req.user.id)), shared ? 1 : 0);
    res.json({ outfit: outfitOut(one('SELECT * FROM outfits WHERE id = ?', info.lastInsertRowid), req.user.id) });
  } catch (e) { bad(res, e.message); }
});

r.get('/outfits/:id', (req, res) => {
  const o = one('SELECT * FROM outfits WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!o) return bad(res, 'Not found', 404);
  res.json({ outfit: outfitOut(o, req.user.id) });
});

r.patch('/outfits/:id', (req, res) => {
  const o = one('SELECT * FROM outfits WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!o) return bad(res, 'Not found', 404);
  try {
    const b = req.body || {};
    if ('name' in b) run('UPDATE outfits SET name = ? WHERE id = ?', String(b.name).trim().slice(0, 80) || o.name, o.id);
    if ('occasion' in b) run('UPDATE outfits SET occasion = ? WHERE id = ?', b.occasion?.trim() || null, o.id);
    if ('shared' in b) run('UPDATE outfits SET shared = ? WHERE id = ?', b.shared ? 1 : 0, o.id);
    if ('layout' in b) run('UPDATE outfits SET layout = ? WHERE id = ?', JSON.stringify(cleanLayout(b.layout, req.user.id)), o.id);
    res.json({ outfit: outfitOut(one('SELECT * FROM outfits WHERE id = ?', o.id), req.user.id) });
  } catch (e) { bad(res, e.message); }
});

r.delete('/outfits/:id', (req, res) => {
  run('DELETE FROM outfits WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  res.json({ ok: true });
});

/** Log every piece of the outfit you own as worn on a date. */
export function logOutfitWear(userId, outfitId, date, planId = null) {
  const o = one('SELECT * FROM outfits WHERE id = ? AND user_id = ?', outfitId, userId);
  if (!o) return 0;
  const ids = JSON.parse(o.layout).map(l => l.itemId);
  let n = 0;
  tx(() => {
    for (const id of ids) {
      if (!one('SELECT 1 FROM items WHERE id = ? AND user_id = ?', id, userId)) continue; // borrowed pieces are not logged against your closet
      run('INSERT INTO wears (user_id, item_id, outfit_id, plan_id, date) VALUES (?,?,?,?,?)', userId, id, o.id, planId, date);
      n++;
    }
  });
  return n;
}

r.post('/outfits/:id/wear', (req, res) => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.date || '') ? req.body.date : todayISO();
  const n = logOutfitWear(req.user.id, Number(req.params.id), date);
  res.json({ ok: true, logged: n });
});

export default r;
