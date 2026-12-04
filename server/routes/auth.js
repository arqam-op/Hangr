import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { one, run } from '../db.js';
import { setSession, clearSession, publicUser, requireAuth } from '../auth.js';
import { bad } from '../util.js';

const r = Router();
const AVATARS = ['#ff2e93', '#c026d3', '#a855f7', '#f472b6', '#e11d48', '#db2777', '#7c3aed', '#43103a'];

r.post('/auth/signup', (req, res) => {
  let { name, email, password, handle } = req.body || {};
  name = (name || '').trim(); email = (email || '').trim().toLowerCase();
  handle = (handle || email.split('@')[0] || '').trim().toLowerCase().replace(/[^a-z0-9_.]/g, '');
  if (!name || !email || !password) return bad(res, 'Name, email and password are required');
  if (!/^\S+@\S+\.\S+$/.test(email)) return bad(res, 'That email does not look right');
  if (password.length < 8) return bad(res, 'Use at least 8 characters for your password');
  if (handle.length < 3) return bad(res, 'Pick a handle with at least 3 letters or numbers');
  if (one('SELECT 1 FROM users WHERE email = ?', email)) return bad(res, 'An account with that email already exists', 409);
  if (one('SELECT 1 FROM users WHERE handle = ?', handle)) return bad(res, `@${handle} is taken, try another handle`, 409);
  const info = run('INSERT INTO users (name, email, handle, password_hash, avatar_color) VALUES (?,?,?,?,?)',
    name, email, handle, bcrypt.hashSync(password, 10), AVATARS[Math.floor(Math.random() * AVATARS.length)]);
  setSession(res, Number(info.lastInsertRowid));
  res.json({ user: publicUser(one('SELECT * FROM users WHERE id = ?', info.lastInsertRowid)) });
});

r.post('/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const u = one('SELECT * FROM users WHERE email = ? OR handle = ?', (email || '').trim(), (email || '').trim().replace(/^@/, ''));
  if (!u || !bcrypt.compareSync(password || '', u.password_hash)) return bad(res, 'Wrong email or password', 401);
  setSession(res, u.id);
  res.json({ user: publicUser(u) });
});

r.post('/auth/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });

r.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

r.patch('/me', requireAuth, (req, res) => {
  const allowed = ['name', 'city', 'lat', 'lon', 'avatar_color', 'default_items_mode', 'default_outfits_mode'];
  const modes = ['all', 'selected', 'none'];
  for (const k of allowed) {
    if (!(k in req.body)) continue;
    if (k.startsWith('default_') && !modes.includes(req.body[k])) return bad(res, `Invalid ${k}`);
    run(`UPDATE users SET ${k} = ? WHERE id = ?`, req.body[k], req.user.id);
  }
  res.json({ user: publicUser(one('SELECT * FROM users WHERE id = ?', req.user.id)) });
});

export default r;
