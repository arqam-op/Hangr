import { useState } from 'react';
import { api, DEMO } from '../api.js';
import { resetDemo } from '../demo/mock.js';
import { useAuth } from '../auth.jsx';
import { Avatar } from '../components/ui.jsx';
import PlaceSearch from '../components/PlaceSearch.jsx';
import { MODE_LABEL } from '../constants.js';
import { useToast } from '../toast.jsx';

const AVATARS = ['#ff2e93', '#c026d3', '#a855f7', '#f472b6', '#e11d48', '#db2777', '#7c3aed', '#43103a'];

export default function Settings() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const save = async patch => { const d = await api.patch('/me', patch); setUser(d.user); toast('Saved'); };
  return (
    <div className="page narrow">
      <header className="page-head"><div className="person-row"><Avatar user={user} size={52} /><div><h1>{user.name}</h1><p className="muted">@{user.handle} · {user.email}</p></div></div></header>
      <section className="card form-card">
        <h2>Profile</h2>
        <label>Name<div className="row gap"><input className="grow" value={name} onChange={e => setName(e.target.value)} /><button className="btn" onClick={() => save({ name })}>Save</button></div></label>
        <div className="field-label">Avatar color</div>
        <div className="row gap">{AVATARS.map(c => <button key={c} className={`color-pick ${user.avatar_color === c ? 'on' : ''}`} onClick={() => save({ avatar_color: c })}><span className="swatch" style={{ width: 24, height: 24, background: c }} /></button>)}</div>
      </section>
      <section className="card form-card">
        <h2>Home city</h2>
        <p className="muted small">Used for the weather in your planner and the stylist.</p>
        <PlaceSearch value={user.city ? { name: user.city } : null} onPick={p => save({ city: p.name, lat: p.lat, lon: p.lon })} />
      </section>
      <section className="card form-card">
        <h2>Default sharing for new friends</h2>
        <p className="muted small">You can change it for each friend on the Friends page.</p>
        <label>Pieces<select value={user.default_items_mode} onChange={e => save({ default_items_mode: e.target.value })}>{Object.entries(MODE_LABEL.items).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Looks<select value={user.default_outfits_mode} onChange={e => save({ default_outfits_mode: e.target.value })}>{Object.entries(MODE_LABEL.outfits).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </section>
      {DEMO && <section className="card form-card"><h2>Demo</h2><p className="muted small">This is a live demo running in your browser with sample closets. Your changes stay on this device.</p>
        <button className="btn" onClick={() => { resetDemo(); location.reload(); }}>Reset demo data</button></section>}
      <button className="btn ghost danger" onClick={logout}>Sign out</button>
    </div>
  );
}
