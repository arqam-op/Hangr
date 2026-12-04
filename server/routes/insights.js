import { Router } from 'express';
import { all } from '../db.js';
import { requireAuth } from '../auth.js';
import { itemOut, todayISO } from '../util.js';

const r = Router();
r.use(requireAuth);

r.get('/insights', (req, res) => {
  const uid = req.user.id;
  const days = Math.min(365, Math.max(7, +req.query.days || 90));
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const items = all(`SELECT i.*, COUNT(w.id) AS wear_count, MAX(w.date) AS last_worn,
      SUM(CASE WHEN w.date >= ? THEN 1 ELSE 0 END) AS recent_wears
    FROM items i LEFT JOIN wears w ON w.item_id = i.id WHERE i.user_id = ? GROUP BY i.id`, since, uid).map(i => itemOut(i));

  const total = items.length;
  const worn = items.filter(i => i.recent_wears > 0).length;
  const mostWorn = [...items].filter(i => i.recent_wears > 0).sort((a, b) => b.recent_wears - a.recent_wears).slice(0, 8);
  const today = todayISO();
  const ageDays = d => (Date.parse(today) - Date.parse(d.slice(0, 10))) / 864e5;
  const neverWorn = items.filter(i => i.wear_count === 0).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const forgotten = items.filter(i => i.wear_count > 0 && i.last_worn && ageDays(i.last_worn) > 60).sort((a, b) => a.last_worn.localeCompare(b.last_worn));
  const costPerWear = items.filter(i => i.price).map(i => ({ ...i, cpw: i.price / Math.max(1, i.wear_count) })).sort((a, b) => a.cpw - b.cpw);

  const group = key => Object.entries(items.reduce((m, i) => { m[i[key]] = m[i[key]] || { count: 0, wears: 0 }; m[i[key]].count++; m[i[key]].wears += i.recent_wears; return m; }, {}))
    .map(([k, v]) => ({ key: k, ...v })).sort((a, b) => b.count - a.count);

  const weekly = all(`SELECT strftime('%Y-%W', date) wk, MIN(date) start, COUNT(DISTINCT date) days, COUNT(*) pieces FROM wears WHERE user_id = ? AND date >= ? GROUP BY wk ORDER BY wk`, uid, since);
  const brands = all(`SELECT brand AS key, COUNT(*) count FROM items WHERE user_id = ? AND brand IS NOT NULL GROUP BY brand COLLATE NOCASE ORDER BY count DESC LIMIT 8`, uid);

  res.json({
    days, total, worn, utilization: total ? Math.round((worn / total) * 100) : 0,
    mostWorn, neverWorn: neverWorn.slice(0, 12), neverWornCount: neverWorn.length, forgotten: forgotten.slice(0, 12),
    bestValue: costPerWear.slice(0, 5), byType: group('type'), byColor: group('color'), bySeason: group('season'), brands, weekly,
  });
});

export default r;
