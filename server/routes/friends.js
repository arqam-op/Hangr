import { Router } from 'express';
import { one, all, run } from '../db.js';
import { requireAuth } from '../auth.js';
import { friendship, shareFor, browsableItems, canViewOutfit, acceptedFriends, friendItemsFor } from '../sharing.js';
import { itemOut, outfitOut, bad } from '../util.js';

const r = Router();
r.use(requireAuth);
const MODES = ['all', 'selected', 'none'];
const brief = u => u && ({ id: u.id, name: u.name, handle: u.handle, avatar_color: u.avatar_color });

r.get('/friends', (req, res) => {
  const uid = req.user.id;
  const friends = acceptedFriends(uid).map(f => ({
    ...brief(f),
    iShare: shareFor(uid, f.id),
    theyShare: shareFor(f.id, uid),
    counts: { items: browsableItems(uid, f.id).length, outfits: all('SELECT * FROM outfits WHERE user_id = ?', f.id).filter(o => canViewOutfit(uid, o)).length },
  }));
  const incoming = all(`SELECT u.* FROM friendships f JOIN users u ON u.id = f.requester_id WHERE f.addressee_id = ? AND f.status = 'pending'`, uid).map(brief);
  const outgoing = all(`SELECT u.* FROM friendships f JOIN users u ON u.id = f.addressee_id WHERE f.requester_id = ? AND f.status = 'pending'`, uid).map(brief);
  res.json({ friends, incoming, outgoing });
});

r.get('/users/search', (req, res) => {
  const q = (req.query.q || '').trim().replace(/^@/, '');
  if (q.length < 2) return res.json({ users: [] });
  const users = all(`SELECT * FROM users WHERE id != ? AND (handle LIKE ? OR name LIKE ? OR email = ?) LIMIT 10`, req.user.id, `%${q}%`, `%${q}%`, q.toLowerCase())
    .map(u => ({ ...brief(u), status: friendship(req.user.id, u.id)?.status || null }));
  res.json({ users });
});

r.post('/friends/request', (req, res) => {
  const target = one('SELECT * FROM users WHERE id = ? OR handle = ?', req.body?.userId ?? -1, (req.body?.handle || '').replace(/^@/, ''));
  if (!target || target.id === req.user.id) return bad(res, 'User not found', 404);
  const f = friendship(req.user.id, target.id);
  if (f?.status === 'accepted') return bad(res, 'You are already friends');
  if (f && f.addressee_id === req.user.id) { // they asked first: accept
    run(`UPDATE friendships SET status = 'accepted' WHERE id = ?`, f.id);
    return res.json({ status: 'accepted' });
  }
  if (!f) run('INSERT INTO friendships (requester_id, addressee_id) VALUES (?,?)', req.user.id, target.id);
  res.json({ status: 'pending' });
});

r.post('/friends/:id/accept', (req, res) => {
  const f = one(`SELECT * FROM friendships WHERE requester_id = ? AND addressee_id = ? AND status = 'pending'`, req.params.id, req.user.id);
  if (!f) return bad(res, 'No pending request', 404);
  run(`UPDATE friendships SET status = 'accepted' WHERE id = ?`, f.id);
  res.json({ ok: true });
});

// Decline, cancel or unfriend
r.delete('/friends/:id', (req, res) => {
  const f = friendship(req.user.id, +req.params.id);
  if (f) run('DELETE FROM friendships WHERE id = ?', f.id);
  run('DELETE FROM share_settings WHERE (owner_id = ? AND friend_id = ?) OR (owner_id = ? AND friend_id = ?)', req.user.id, +req.params.id, +req.params.id, req.user.id);
  res.json({ ok: true });
});

// What I share with this friend
r.put('/friends/:id/share', (req, res) => {
  const fid = +req.params.id;
  if (friendship(req.user.id, fid)?.status !== 'accepted') return bad(res, 'Not friends', 404);
  const { items_mode, outfits_mode } = req.body || {};
  if (!MODES.includes(items_mode) || !MODES.includes(outfits_mode)) return bad(res, 'Invalid sharing mode');
  run(`INSERT INTO share_settings (owner_id, friend_id, items_mode, outfits_mode) VALUES (?,?,?,?)
       ON CONFLICT(owner_id, friend_id) DO UPDATE SET items_mode = excluded.items_mode, outfits_mode = excluded.outfits_mode`, req.user.id, fid, items_mode, outfits_mode);
  res.json({ iShare: shareFor(req.user.id, fid) });
});

// Everything friends let me browse (used by the outfit builder)
r.get('/friends/items', (req, res) => {
  res.json({ items: friendItemsFor(req.user.id).map(i => itemOut(i, req.user.id)) });
});

r.get('/friends/:id/closet', (req, res) => {
  const fid = +req.params.id;
  const share = shareFor(fid, req.user.id);
  if (!share) return bad(res, 'You can only see closets of friends', 403);
  const friend = one('SELECT * FROM users WHERE id = ?', fid);
  const items = browsableItems(req.user.id, fid).map(i => itemOut(i, req.user.id));
  const outfits = all('SELECT * FROM outfits WHERE user_id = ? ORDER BY created_at DESC', fid).filter(o => canViewOutfit(req.user.id, o)).map(o => outfitOut(o, req.user.id));
  res.json({ friend: { ...brief(friend), city: friend.city }, share, items, outfits });
});

export default r;
