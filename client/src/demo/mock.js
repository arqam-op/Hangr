// In-browser stand-in for the Hangr API, used by the live demo build (VITE_DEMO=1).
// It mirrors server/routes/* closely enough to click through every screen. State lives in memory
// and is saved to localStorage when available, so a reload keeps your changes.
import SNAP from './snapshot.json';
import { suggest, composeOutfit } from '../../../server/stylist.js';
import { seasonForDate, TYPES, COLORS, SEASONS } from '../../../server/colors.js';

const KEY = 'hangr-demo-v1';
const DAY = 864e5;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const todayISO = () => iso(new Date());
const shift = n => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + n); return iso(d); };

function fresh() {
  const s = structuredClone(SNAP);
  s.items.forEach(i => { i.created_at = shift(i.created_at) + ' 10:00:00'; });
  s.outfits.forEach(o => { o.created_at = shift(0) + ' 09:00:00'; });
  s.trips.forEach(t => { t.start_date = shift(t.start_date); t.end_date = shift(t.end_date); });
  s.plans.forEach(p => { p.date = shift(p.date); });
  s.wears.forEach(w => { w.date = shift(w.date); });
  s.session = 1; // signed in as Maya
  s.seq = 1000;
  return s;
}
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { S = fresh(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage unavailable */ } };
export function resetDemo() { S = fresh(); save(); }

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (msg, status = 400) => { throw new HttpError(status, msg); };
const id = () => ++S.seq;
const me = () => S.users.find(u => u.id === S.session) || fail('Not signed in', 401);
const user = uid => S.users.find(u => u.id === uid);
const brief = u => u && ({ id: u.id, name: u.name, handle: u.handle, avatar_color: u.avatar_color });

// ---------- sharing rules (same as server/sharing.js) ----------
const friendship = (a, b) => S.friendships.find(f => (f.requester_id === a && f.addressee_id === b) || (f.requester_id === b && f.addressee_id === a));
const areFriends = (a, b) => friendship(a, b)?.status === 'accepted';
function shareFor(owner, viewer) {
  if (!areFriends(owner, viewer)) return null;
  const s = S.share_settings.find(x => x.owner_id === owner && x.friend_id === viewer);
  if (s) return { items_mode: s.items_mode, outfits_mode: s.outfits_mode };
  const u = user(owner);
  return { items_mode: u.default_items_mode, outfits_mode: u.default_outfits_mode };
}
function canViewOutfit(v, o) {
  if (!o) return false; if (o.user_id === v) return true;
  const s = shareFor(o.user_id, v); if (!s) return false;
  return s.outfits_mode === 'all' || (s.outfits_mode === 'selected' && !!o.shared);
}
function browsable(v, owner) {
  const mine = S.items.filter(i => i.user_id === owner);
  if (v === owner) return mine;
  const s = shareFor(owner, v);
  if (!s || s.items_mode === 'none') return [];
  return s.items_mode === 'all' ? mine : mine.filter(i => i.shared);
}
function canViewItem(v, i) {
  if (!i) return false; if (i.user_id === v) return true;
  const s = shareFor(i.user_id, v); if (!s) return false;
  if (s.items_mode === 'all' || (s.items_mode === 'selected' && i.shared)) return true;
  if (s.outfits_mode === 'none') return false;
  return S.outfits.some(o => o.user_id === i.user_id && canViewOutfit(v, o) && o.layout.some(l => l.itemId === i.id));
}
const friendsOf = uid => S.friendships.filter(f => f.status === 'accepted' && (f.requester_id === uid || f.addressee_id === uid))
  .map(f => user(f.requester_id === uid ? f.addressee_id : f.requester_id)).sort((a, b) => a.name.localeCompare(b.name));
const friendItems = v => friendsOf(v).flatMap(f => browsable(v, f.id).map(i => ({ ...i, owner: brief(f) })));

// ---------- shapes ----------
const wearsOf = itemId => S.wears.filter(w => w.item_id === itemId);
function itemOut(i, v) {
  const ws = wearsOf(i.id).filter(w => w.user_id === i.user_id);
  return {
    ...i, shared: !!i.shared, image_url: i.image, wear_count: ws.length, last_worn: ws.map(w => w.date).sort().pop() || null,
    ...(v && i.user_id !== v && !i.owner ? { owner: brief(user(i.user_id)) } : {}),
  };
}
function outfitOut(o, v) {
  return {
    ...o, shared: !!o.shared, layout: o.layout.map(l => {
      const it = S.items.find(i => i.id === l.itemId);
      if (!it) return { ...l, missing: true };
      if (!canViewItem(v, it)) return { ...l, hidden: true };
      return { ...l, item: itemOut(it, v) };
    }),
  };
}
const planOut = (p, v) => ({ ...p, worn: !!p.worn, outfit: (o => o ? outfitOut(o, v) : null)(S.outfits.find(o => o.id === p.outfit_id)) });

// ---------- weather (sample forecast, like WEATHER_MOCK) ----------
const CODES = { 0: ['Clear', '☀️'], 1: ['Mostly clear', '🌤️'], 2: ['Partly cloudy', '⛅'], 3: ['Overcast', '☁️'], 61: ['Rain', '🌧️'], 80: ['Showers', '🌦️'] };
function forecast(lat) {
  const out = {}; const base = 28 - Math.abs(lat ?? 30) * 0.35; const codes = [0, 1, 2, 3, 61, 80, 2, 1];
  for (let i = 0; i < 16; i++) {
    const code = codes[(i * 5 + Math.round(lat ?? 0)) % codes.length]; const [label, icon] = CODES[code];
    const t = base + Math.sin(i / 2) * 3;
    out[shift(i)] = { tmax: +(t + 4).toFixed(1), tmin: +(t - 3).toFixed(1), precip: code >= 61 ? 70 : 10, label, icon };
  }
  return out;
}
const CITIES = [['London, England, United Kingdom', 51.51, -0.13], ['Paris, France', 48.86, 2.35], ['New York, United States', 40.71, -74.01], ['Lisbon, Portugal', 38.72, -9.13],
  ['Colombo, Sri Lanka', 6.93, 79.85], ['Dubai, United Arab Emirates', 25.2, 55.27], ['Tokyo, Japan', 35.68, 139.69], ['Sydney, Australia', -33.87, 151.21], ['Berlin, Germany', 52.52, 13.41],
  ['Karachi, Pakistan', 24.86, 67.01], ['Lahore, Pakistan', 31.55, 74.34], ['Amsterdam, Netherlands', 52.37, 4.9], ['Milan, Italy', 45.46, 9.19], ['Los Angeles, United States', 34.05, -118.24]];

const fileToDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
async function formBody(body) {
  if (!(body instanceof FormData)) return body || {};
  const o = {};
  for (const [k, v] of body.entries()) o[k] = v instanceof Blob ? await fileToDataURL(v) : v;
  return o;
}
function cleanItem(b) {
  const o = {};
  if ('name' in b) o.name = String(b.name).trim().slice(0, 80);
  if ('type' in b) { if (!TYPES.includes(b.type)) fail('Unknown type'); o.type = b.type; }
  if ('color' in b) { if (!COLORS[b.color]) fail('Unknown color'); o.color = b.color; }
  if ('season' in b) { if (!SEASONS.includes(b.season)) fail('Unknown season'); o.season = b.season; }
  if ('brand' in b) o.brand = String(b.brand).trim() || null;
  if ('notes' in b) o.notes = String(b.notes) || null;
  if ('price' in b) o.price = b.price === '' || b.price == null ? null : Number(b.price) || null;
  if ('shared' in b) o.shared = ['1', 'true', true, 1].includes(b.shared) ? 1 : 0;
  if (b.image) o.image = b.image;
  return o;
}
function logOutfit(uid, oid, date, planId = null) {
  const o = S.outfits.find(x => x.id === oid && x.user_id === uid); if (!o) return 0;
  let n = 0;
  for (const l of o.layout) if (S.items.some(i => i.id === l.itemId && i.user_id === uid)) { S.wears.push({ id: id(), user_id: uid, item_id: l.itemId, outfit_id: o.id, plan_id: planId, date }); n++; }
  return n;
}
const wearCounts = uid => S.wears.filter(w => w.user_id === uid).reduce((m, w) => (m[w.item_id] = (m[w.item_id] || 0) + 1, m), {});
const ctx = (u, date) => { const d = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date : todayISO(); const w = u.lat != null ? forecast(u.lat)[d] || null : null; return { date: d, weather: w, tempC: w ? (w.tmax + w.tmin) / 2 : null, season: seasonForDate(new Date(d + 'T12:00:00'), u.lat ?? 30) }; };

// ---------- routes ----------
const R = [];
const on = (method, pattern, fn) => R.push([method, new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn]);

on('GET', '/me', () => ({ user: me() }));
on('POST', '/auth/login', ({ b }) => {
  const q = (b.email || '').trim().toLowerCase().replace(/^@/, '');
  const u = S.users.find(x => x.email === q || x.handle === q);
  if (!u || (u.password ? b.password !== u.password : b.password !== 'closet123')) fail('Wrong email or password. Demo password is closet123', 401);
  S.session = u.id; return { user: u };
});
on('POST', '/auth/signup', ({ b }) => {
  const email = (b.email || '').trim().toLowerCase(); const handle = ((b.handle || email.split('@')[0]) || '').toLowerCase().replace(/[^a-z0-9_.]/g, '');
  if (!b.name || !email || !b.password) fail('Name, email and password are required');
  if ((b.password || '').length < 8) fail('Use at least 8 characters for your password');
  if (S.users.some(u => u.email === email)) fail('An account with that email already exists', 409);
  if (S.users.some(u => u.handle === handle)) fail(`@${handle} is taken, try another handle`, 409);
  const u = { id: id(), name: b.name.trim(), email, handle, password: b.password, city: null, lat: null, lon: null, avatar_color: '#ff2e93', default_items_mode: 'selected', default_outfits_mode: 'selected', created_at: todayISO() };
  S.users.push(u); S.session = u.id; return { user: u };
});
on('POST', '/auth/logout', () => { S.session = null; return { ok: true }; });
on('PATCH', '/me', ({ b }) => { const u = me(); for (const k of ['name', 'city', 'lat', 'lon', 'avatar_color', 'default_items_mode', 'default_outfits_mode']) if (k in b) u[k] = b[k]; return { user: u }; });

on('GET', '/items', () => ({ items: S.items.filter(i => i.user_id === me().id).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id).map(i => itemOut(i)) }));
on('POST', '/items', ({ b }) => {
  const d = cleanItem(b); if (!d.name || !d.type || !d.color) fail('Name, type and color are required');
  const it = { id: id(), user_id: me().id, season: 'all', brand: null, price: null, notes: null, image: null, shared: 0, ...d, created_at: new Date().toISOString().replace('T', ' ').slice(0, 19) };
  S.items.push(it); return { item: itemOut(it) };
});
on('POST', '/items/share', ({ b }) => { for (const x of b.ids || []) { const i = S.items.find(i => i.id === x && i.user_id === me().id); if (i) i.shared = b.shared ? 1 : 0; } return { ok: true }; });
on('GET', '/items/:id', ({ p }) => {
  const i = S.items.find(i => i.id === +p.id); if (!canViewItem(me().id, i)) fail('Not found', 404);
  const own = i.user_id === me().id;
  return { item: itemOut(i, me().id), wears: own ? wearsOf(i.id).map(w => w.date).sort().reverse() : [], outfits: own ? S.outfits.filter(o => o.user_id === me().id && o.layout.some(l => l.itemId === i.id)).map(({ id, name }) => ({ id, name })) : [] };
});
on('PATCH', '/items/:id', ({ p, b }) => { const i = S.items.find(i => i.id === +p.id && i.user_id === me().id) || fail('Not found', 404); Object.assign(i, cleanItem(b)); return { item: itemOut(i) }; });
on('DELETE', '/items/:id', ({ p }) => { S.items = S.items.filter(i => !(i.id === +p.id && i.user_id === me().id)); S.wears = S.wears.filter(w => w.item_id !== +p.id); return { ok: true }; });
on('POST', '/items/:id/wear', ({ p, b }) => { S.wears.push({ id: id(), user_id: me().id, item_id: +p.id, date: b.date || todayISO() }); return { ok: true }; });

function cleanLayout(layout) {
  if (!Array.isArray(layout) || !layout.length) fail('Add at least one piece to the look');
  return layout.map((l, z) => { if (!canViewItem(me().id, S.items.find(i => i.id === +l.itemId))) fail('One of the pieces is not available to you'); return { itemId: +l.itemId, x: +l.x, y: +l.y, w: +l.w, z: Number.isFinite(+l.z) ? +l.z : z, r: +l.r || 0 }; });
}
on('GET', '/outfits', () => {
  const u = me().id;
  return { outfits: S.outfits.filter(o => o.user_id === u).sort((a, b) => b.id - a.id).map(o => { const ws = S.wears.filter(w => w.outfit_id === o.id); const days = [...new Set(ws.map(w => w.date))].sort(); return { ...outfitOut(o, u), wear_count: days.length, last_worn: days.pop() || null }; }) };
});
on('POST', '/outfits', ({ b }) => { if (!b.name?.trim()) fail('Give the look a name'); const o = { id: id(), user_id: me().id, name: b.name.trim(), occasion: b.occasion || null, layout: cleanLayout(b.layout), shared: b.shared ? 1 : 0, created_at: todayISO() }; S.outfits.push(o); return { outfit: outfitOut(o, me().id) }; });
on('GET', '/outfits/:id', ({ p }) => ({ outfit: outfitOut(S.outfits.find(o => o.id === +p.id && o.user_id === me().id) || fail('Not found', 404), me().id) }));
on('PATCH', '/outfits/:id', ({ p, b }) => {
  const o = S.outfits.find(o => o.id === +p.id && o.user_id === me().id) || fail('Not found', 404);
  if ('name' in b) o.name = b.name.trim() || o.name; if ('occasion' in b) o.occasion = b.occasion || null; if ('shared' in b) o.shared = b.shared ? 1 : 0; if ('layout' in b) o.layout = cleanLayout(b.layout);
  return { outfit: outfitOut(o, me().id) };
});
on('DELETE', '/outfits/:id', ({ p }) => { S.outfits = S.outfits.filter(o => !(o.id === +p.id && o.user_id === me().id)); S.plans = S.plans.filter(x => x.outfit_id !== +p.id); return { ok: true }; });
on('POST', '/outfits/:id/wear', ({ p, b }) => ({ ok: true, logged: logOutfit(me().id, +p.id, b.date || todayISO()) }));

on('GET', '/plans', ({ q }) => ({ plans: S.plans.filter(x => x.user_id === me().id && x.date >= (q.from || '0') && x.date <= (q.to || '9')).sort((a, b) => a.date.localeCompare(b.date)).map(x => planOut(x, me().id)) }));
on('POST', '/plans', ({ b }) => { if (!b.date) fail('Pick a date'); if (!S.outfits.some(o => o.id === +b.outfit_id && o.user_id === me().id)) fail('Pick one of your saved looks'); const x = { id: id(), user_id: me().id, outfit_id: +b.outfit_id, date: b.date, occasion: b.occasion || null, trip_id: b.trip_id || null, worn: 0 }; S.plans.push(x); return { plan: planOut(x, me().id) }; });
on('DELETE', '/plans/:id', ({ p }) => { S.plans = S.plans.filter(x => !(x.id === +p.id && x.user_id === me().id)); return { ok: true }; });
on('POST', '/plans/:id/worn', ({ p }) => {
  const x = S.plans.find(x => x.id === +p.id && x.user_id === me().id) || fail('Not found', 404);
  if (x.worn) { S.wears = S.wears.filter(w => w.plan_id !== x.id); x.worn = 0; } else { logOutfit(me().id, x.outfit_id, x.date, x.id); x.worn = 1; }
  return { plan: planOut(x, me().id) };
});
on('GET', '/trips', () => ({ trips: S.trips.filter(t => t.user_id === me().id) }));
on('POST', '/trips', ({ b }) => { if (!b.name?.trim()) fail('Name the trip'); if (!b.start_date || !b.end_date || b.end_date < b.start_date) fail('Check the trip dates'); const t = { id: id(), user_id: me().id, name: b.name.trim(), destination: b.destination || null, lat: b.lat ?? null, lon: b.lon ?? null, start_date: b.start_date, end_date: b.end_date }; S.trips.push(t); return { trip: t }; });
on('DELETE', '/trips/:id', ({ p }) => { S.trips = S.trips.filter(t => !(t.id === +p.id && t.user_id === me().id)); return { ok: true }; });
on('GET', '/trips/:id', ({ p }) => {
  const t = S.trips.find(t => t.id === +p.id && t.user_id === me().id) || fail('Not found', 404);
  const plans = S.plans.filter(x => x.user_id === me().id && (x.trip_id === t.id || (x.date >= t.start_date && x.date <= t.end_date))).map(x => planOut(x, me().id));
  const pack = new Map();
  for (const x of plans) for (const l of x.outfit?.layout || []) if (l.item) { const e = pack.get(l.item.id) || { item: l.item, looks: 0 }; e.looks++; pack.set(l.item.id, e); }
  return { trip: t, plans, packing: [...pack.values()].sort((a, b) => a.item.type.localeCompare(b.item.type)), weather: t.lat != null ? forecast(t.lat) : null };
});
on('GET', '/weather', () => { const u = me(); return u.lat == null ? { days: {}, location: null } : { days: forecast(u.lat), location: u.city }; });
on('GET', '/geocode', ({ q }) => ({ places: CITIES.filter(([n]) => n.toLowerCase().includes((q.q || '').toLowerCase())).slice(0, 5).map(([name, lat, lon]) => ({ name, lat, lon })) }));

on('GET', '/insights', ({ q }) => {
  const u = me().id; const days = Math.min(365, Math.max(7, +q.days || 90)); const since = shift(-days);
  const items = S.items.filter(i => i.user_id === u).map(i => { const o = itemOut(i); o.recent_wears = wearsOf(i.id).filter(w => w.date >= since).length; return o; });
  const age = d => (Date.parse(todayISO()) - Date.parse(d)) / DAY;
  const group = k => Object.entries(items.reduce((m, i) => { (m[i[k]] ||= { count: 0, wears: 0 }).count++; m[i[k]].wears += i.recent_wears; return m; }, {})).map(([key, v]) => ({ key, ...v })).sort((a, b) => b.count - a.count);
  const recent = S.wears.filter(w => w.user_id === u && w.date >= since);
  const weeks = {}; for (const w of recent) { const k = w.date.slice(0, 8); (weeks[k] ||= new Set()).add(w.date); }
  const never = items.filter(i => !i.wear_count);
  const brands = Object.entries(items.reduce((m, i) => (i.brand && (m[i.brand] = (m[i.brand] || 0) + 1), m), {})).map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count).slice(0, 8);
  const worn = items.filter(i => i.recent_wears > 0).length;
  return {
    days, total: items.length, worn, utilization: items.length ? Math.round(worn / items.length * 100) : 0,
    mostWorn: items.filter(i => i.recent_wears).sort((a, b) => b.recent_wears - a.recent_wears).slice(0, 8),
    neverWorn: never.slice(0, 12), neverWornCount: never.length,
    forgotten: items.filter(i => i.last_worn && age(i.last_worn) > 60).slice(0, 12),
    bestValue: items.filter(i => i.price).map(i => ({ ...i, cpw: i.price / Math.max(1, i.wear_count) })).sort((a, b) => a.cpw - b.cpw).slice(0, 5),
    byType: group('type'), byColor: group('color'), bySeason: group('season'), brands,
    weekly: Object.values(weeks).map(s => ({ days: s.size })),
  };
});

on('GET', '/friends', () => {
  const u = me().id;
  return {
    friends: friendsOf(u).map(f => ({ ...brief(f), iShare: shareFor(u, f.id), theyShare: shareFor(f.id, u), counts: { items: browsable(u, f.id).length, outfits: S.outfits.filter(o => o.user_id === f.id && canViewOutfit(u, o)).length } })),
    incoming: S.friendships.filter(f => f.addressee_id === u && f.status === 'pending').map(f => brief(user(f.requester_id))),
    outgoing: S.friendships.filter(f => f.requester_id === u && f.status === 'pending').map(f => brief(user(f.addressee_id))),
  };
});
on('GET', '/users/search', ({ q }) => {
  const s = (q.q || '').toLowerCase().replace(/^@/, ''); if (s.length < 2) return { users: [] };
  return { users: S.users.filter(x => x.id !== me().id && (x.handle.includes(s) || x.name.toLowerCase().includes(s) || x.email === s)).map(x => ({ ...brief(x), status: friendship(me().id, x.id)?.status || null })) };
});
on('POST', '/friends/request', ({ b }) => {
  const t = S.users.find(x => x.id === b.userId || x.handle === b.handle) || fail('User not found', 404);
  const f = friendship(me().id, t.id);
  if (f && f.addressee_id === me().id) { f.status = 'accepted'; return { status: 'accepted' }; }
  if (!f) S.friendships.push({ id: id(), requester_id: me().id, addressee_id: t.id, status: 'pending' });
  return { status: 'pending' };
});
on('POST', '/friends/:id/accept', ({ p }) => { const f = S.friendships.find(f => f.requester_id === +p.id && f.addressee_id === me().id) || fail('No pending request', 404); f.status = 'accepted'; return { ok: true }; });
on('DELETE', '/friends/:id', ({ p }) => { const f = friendship(me().id, +p.id); S.friendships = S.friendships.filter(x => x !== f); return { ok: true }; });
on('PUT', '/friends/:id/share', ({ p, b }) => {
  const s = S.share_settings.find(x => x.owner_id === me().id && x.friend_id === +p.id);
  if (s) Object.assign(s, { items_mode: b.items_mode, outfits_mode: b.outfits_mode }); else S.share_settings.push({ owner_id: me().id, friend_id: +p.id, items_mode: b.items_mode, outfits_mode: b.outfits_mode });
  return { iShare: shareFor(me().id, +p.id) };
});
on('GET', '/friends/items', () => ({ items: friendItems(me().id).map(i => itemOut(i, me().id)) }));
on('GET', '/friends/:id/closet', ({ p }) => {
  const f = user(+p.id); const share = shareFor(+p.id, me().id); if (!share) fail('You can only see closets of friends', 403);
  return { friend: { ...brief(f), city: f.city }, share, items: browsable(me().id, f.id).map(i => itemOut(i, me().id)), outfits: S.outfits.filter(o => o.user_id === f.id && canViewOutfit(me().id, o)).map(o => outfitOut(o, me().id)) };
});

on('GET', '/ai/status', () => ({ claude: false }));
on('POST', '/ai/suggest', ({ b }) => {
  const u = me(); const c = ctx(u, b.date);
  const selected = (b.itemIds || []).map(x => S.items.find(i => i.id === x)).filter(i => canViewItem(u.id, i));
  const candidates = [...S.items.filter(i => i.user_id === u.id), ...friendItems(u.id)];
  const r = suggest({ selected, candidates, season: c.season, tempC: c.tempC, wearCounts: wearCounts(u.id) });
  const byId = Object.fromEntries(candidates.map(x => [x.id, x]));
  return { ...r, weather: c.weather, season: c.season, suggestions: r.suggestions.map(s => ({ ...s, item: itemOut(byId[s.itemId], u.id) })) };
});
on('POST', '/ai/compose', ({ b }) => {
  const u = me(); const c = ctx(u, b.date);
  const look = composeOutfit({ candidates: S.items.filter(i => i.user_id === u.id), season: c.season, tempC: c.tempC, wearCounts: wearCounts(u.id), seed: b.seed });
  if (!look.length) fail('Add a few tops or dresses for this season first');
  return { items: look.map(i => itemOut(i)), weather: c.weather, season: c.season };
});
on('POST', '/ai/tag', () => ({ tags: null, enabled: false }));

export async function mockRequest(method, url, body) {
  await new Promise(r => setTimeout(r, 60));
  const [path, qs] = url.split('?');
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  for (const [m, re, fn] of R) {
    const hit = m === method && path.match(re);
    if (!hit) continue;
    const b = await formBody(body);
    const out = structuredClone(fn({ p: hit.groups || {}, q, b }));
    if (method !== 'GET') save();
    return out;
  }
  throw new HttpError(404, 'Not found');
}
