import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Avatar, Empty } from '../components/ui.jsx';
import { MODE_LABEL, THEY_SHARE } from '../constants.js';
import { useToast } from '../toast.jsx';

export default function Friends() {
  const [d, setD] = useState(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const toast = useToast();
  const load = () => api.get('/friends').then(setD);
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(() => api.get(`/users/search?q=${encodeURIComponent(q)}`).then(r => setResults(r.users)), 250);
    return () => clearTimeout(t);
  }, [q]);

  const request = async u => { const r = await api.post('/friends/request', { userId: u.id }); toast(r.status === 'accepted' ? `You and ${u.name} are now friends` : `Request sent to ${u.name}`); setQ(''); load(); };
  const accept = async u => { await api.post(`/friends/${u.id}/accept`); toast(`You and ${u.name} are now friends`); load(); };
  const remove = async (u, msg) => { await api.del(`/friends/${u.id}`); toast(msg); load(); };
  const setShare = async (f, patch) => {
    const body = { ...f.iShare, ...patch };
    setD(x => ({ ...x, friends: x.friends.map(y => y.id === f.id ? { ...y, iShare: body } : y) }));
    await api.put(`/friends/${f.id}/share`, body); toast('Sharing updated');
  };

  if (!d) return <div className="loading">Loading friends…</div>;
  return (
    <div className="page">
      <header className="page-head"><div><h1>Friends</h1><p className="muted">See what your friends have, and choose exactly what each of them sees of yours.</p></div></header>

      <div className="card add-friend">
        <input className="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Find people by @handle, name or email" />
        {results.map(u => (
          <div key={u.id} className="person-row"><Avatar user={u} /><div className="grow"><b>{u.name}</b><div className="muted small">@{u.handle}</div></div>
            {u.status === 'accepted' ? <span className="pill">Friends</span> : u.status === 'pending' ? <span className="pill">Pending</span> : <button className="btn sm primary" onClick={() => request(u)}>Add friend</button>}
          </div>
        ))}
      </div>

      {d.incoming.length > 0 && <section className="section"><h2>Requests</h2>
        {d.incoming.map(u => <div key={u.id} className="card person-row"><Avatar user={u} /><div className="grow"><b>{u.name}</b><div className="muted small">@{u.handle} wants to swap closets</div></div>
          <button className="btn sm primary" onClick={() => accept(u)}>Accept</button><button className="btn sm ghost" onClick={() => remove(u, 'Declined')}>Decline</button></div>)}
      </section>}

      <section className="section"><h2>Your friends</h2>
        {!d.friends.length && <Empty title="No friends yet">Search for a friend above. Once they accept, you can browse what they share and mix their pieces into your looks.</Empty>}
        <div className="friend-grid">{d.friends.map(f => (
          <article key={f.id} className="card friend">
            <div className="person-row"><Avatar user={f} size={44} /><div className="grow"><b>{f.name}</b><div className="muted small">@{f.handle}</div></div>
              <Link className="btn sm primary" to={`/friends/${f.id}`}>View closet</Link></div>
            <p className="small"><b>{f.name.split(' ')[0]} shares</b> {THEY_SHARE.items[f.theyShare.items_mode]} ({f.counts.items} pieces) and {THEY_SHARE.outfits[f.theyShare.outfits_mode]} ({f.counts.outfits} looks) with you.</p>
            <div className="share-box">
              <div className="field-label">What {f.name.split(' ')[0]} can see of yours</div>
              <label>Pieces<select value={f.iShare.items_mode} onChange={e => setShare(f, { items_mode: e.target.value })}>
                {Object.entries(MODE_LABEL.items).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Looks<select value={f.iShare.outfits_mode} onChange={e => setShare(f, { outfits_mode: e.target.value })}>
                {Object.entries(MODE_LABEL.outfits).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <p className="muted small">“Pieces I pick” and “looks I pick” are the ones you mark as shared in your closet and looks.</p>
            </div>
            <button className="link danger small" onClick={() => confirm(`Remove ${f.name} as a friend?`) && remove(f, 'Removed')}>Remove friend</button>
          </article>
        ))}</div>
      </section>

      {d.outgoing.length > 0 && <section className="section"><h2>Sent</h2>
        {d.outgoing.map(u => <div key={u.id} className="card person-row"><Avatar user={u} /><div className="grow"><b>{u.name}</b><div className="muted small">@{u.handle} · waiting</div></div><button className="btn sm ghost" onClick={() => remove(u, 'Request cancelled')}>Cancel</button></div>)}
      </section>}
    </div>
  );
}
