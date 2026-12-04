import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { one, all, run, UPLOAD_DIR } from '../db.js';
import { requireAuth } from '../auth.js';
import { canViewItem } from '../sharing.js';
import { itemOut, bad, todayISO } from '../util.js';
import { TYPES, SEASONS, COLORS } from '../colors.js';

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
export const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + (EXT[file.mimetype] || '.img')),
  }),
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, !!EXT[file.mimetype]),
});

const r = Router();
r.use(requireAuth);

function clean(body) {
  const out = {};
  if ('name' in body) out.name = String(body.name).trim().slice(0, 80);
  if ('type' in body) { if (!TYPES.includes(body.type)) throw new Error('Unknown type'); out.type = body.type; }
  if ('color' in body) { if (!COLORS[body.color]) throw new Error('Unknown color'); out.color = body.color; }
  if ('season' in body) { if (!SEASONS.includes(body.season)) throw new Error('Unknown season'); out.season = body.season; }
  if ('brand' in body) out.brand = String(body.brand).trim().slice(0, 60) || null;
  if ('notes' in body) out.notes = String(body.notes).slice(0, 500) || null;
  if ('price' in body) out.price = body.price === '' || body.price == null ? null : Math.max(0, Number(body.price)) || null;
  if ('shared' in body) out.shared = body.shared === true || body.shared === 'true' || body.shared === '1' || body.shared === 1 ? 1 : 0;
  return out;
}
const removeFile = f => { if (f) fs.rm(path.join(UPLOAD_DIR, path.basename(f)), () => {}); };

r.get('/items', (req, res) => {
  const rows = all(`SELECT i.*, COUNT(w.id) AS wear_count, MAX(w.date) AS last_worn FROM items i
    LEFT JOIN wears w ON w.item_id = i.id AND w.user_id = i.user_id WHERE i.user_id = ? GROUP BY i.id ORDER BY i.created_at DESC, i.id DESC`, req.user.id);
  res.json({ items: rows.map(i => itemOut(i)) });
});

r.post('/items', upload.single('image'), (req, res) => {
  try {
    const d = clean(req.body);
    if (!d.name || !d.type || !d.color) { removeFile(req.file?.filename); return bad(res, 'Name, type and color are required'); }
    const info = run('INSERT INTO items (user_id, name, type, color, season, brand, price, notes, image, shared) VALUES (?,?,?,?,?,?,?,?,?,?)',
      req.user.id, d.name, d.type, d.color, d.season || 'all', d.brand ?? null, d.price ?? null, d.notes ?? null, req.file?.filename ?? null, d.shared ?? 0);
    res.json({ item: itemOut(one('SELECT * FROM items WHERE id = ?', info.lastInsertRowid)) });
  } catch (e) { removeFile(req.file?.filename); bad(res, e.message); }
});

r.get('/items/:id', (req, res) => {
  const i = one('SELECT * FROM items WHERE id = ?', req.params.id);
  if (!canViewItem(req.user.id, i)) return bad(res, 'Not found', 404);
  const wears = i.user_id === req.user.id ? all('SELECT date FROM wears WHERE item_id = ? ORDER BY date DESC', i.id).map(w => w.date) : [];
  const inOutfits = all('SELECT id, name, layout FROM outfits WHERE user_id = ?', req.user.id)
    .filter(o => JSON.parse(o.layout).some(l => l.itemId === i.id)).map(({ id, name }) => ({ id, name }));
  res.json({ item: itemOut(i, req.user.id), wears, outfits: inOutfits });
});

r.patch('/items/:id', upload.single('image'), (req, res) => {
  const i = one('SELECT * FROM items WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!i) { removeFile(req.file?.filename); return bad(res, 'Not found', 404); }
  try {
    const d = clean(req.body);
    if (req.file) { d.image = req.file.filename; removeFile(i.image); }
    for (const [k, v] of Object.entries(d)) run(`UPDATE items SET ${k} = ? WHERE id = ?`, v, i.id);
    res.json({ item: itemOut(one('SELECT * FROM items WHERE id = ?', i.id)) });
  } catch (e) { removeFile(req.file?.filename); bad(res, e.message); }
});

r.post('/items/share', (req, res) => {
  const { ids = [], shared } = req.body || {};
  for (const id of ids) run('UPDATE items SET shared = ? WHERE id = ? AND user_id = ?', shared ? 1 : 0, id, req.user.id);
  res.json({ ok: true });
});

r.delete('/items/:id', (req, res) => {
  const i = one('SELECT * FROM items WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!i) return bad(res, 'Not found', 404);
  run('DELETE FROM items WHERE id = ?', i.id);
  removeFile(i.image);
  res.json({ ok: true });
});

r.post('/items/:id/wear', (req, res) => {
  const i = one('SELECT * FROM items WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!i) return bad(res, 'Not found', 404);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.date || '') ? req.body.date : todayISO();
  run('INSERT INTO wears (user_id, item_id, date) VALUES (?,?,?)', req.user.id, i.id, date);
  res.json({ ok: true });
});

export default r;
