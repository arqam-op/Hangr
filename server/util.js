import { one, all } from './db.js';
import { canViewItem } from './sharing.js';

export const itemOut = (i, viewerId) => i && ({
  ...i, shared: !!i.shared,
  image_url: i.image ? `/uploads/${i.image}` : null,
  ...(viewerId && i.user_id !== viewerId && !i.owner ? { owner: ownerBrief(i.user_id) } : {}),
});

export function ownerBrief(id) {
  const u = one('SELECT id, name, handle, avatar_color FROM users WHERE id = ?', id);
  return u;
}

/** Expand an outfit's layout into items the viewer may see. */
export function outfitOut(o, viewerId) {
  const layout = JSON.parse(o.layout);
  const ids = layout.map(l => l.itemId);
  const items = ids.length ? all(`SELECT * FROM items WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids) : [];
  const byId = Object.fromEntries(items.map(i => [i.id, i]));
  const pieces = layout.map(l => {
    const it = byId[l.itemId];
    if (!it) return { ...l, missing: true };
    if (!canViewItem(viewerId, it)) return { ...l, hidden: true };
    return { ...l, item: itemOut(it, viewerId) };
  });
  return { ...o, shared: !!o.shared, layout: pieces };
}

export const todayISO = () => new Date().toISOString().slice(0, 10);
export const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
