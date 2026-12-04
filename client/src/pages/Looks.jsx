import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Empty, Modal, OutfitCanvas } from '../components/ui.jsx';
import { fmtDate, today } from '../constants.js';
import { useToast } from '../toast.jsx';

export default function Looks() {
  const [outfits, setOutfits] = useState(null);
  const [planning, setPlanning] = useState(null);
  const toast = useToast();
  const load = () => api.get('/outfits').then(d => setOutfits(d.outfits));
  useEffect(() => { load(); }, []);
  if (!outfits) return <div className="loading">Loading looks…</div>;

  const act = async (fn, msg) => { await fn(); toast(msg); load(); };
  return (
    <div className="page">
      <header className="page-head">
        <div><h1>Saved looks</h1><p className="muted">{outfits.length} looks · {outfits.filter(o => o.shared).length} shared with friends</p></div>
        <Link className="btn primary" to="/builder">+ New look</Link>
      </header>
      {!outfits.length ? <Empty title="No looks yet" action={<Link className="btn primary" to="/builder">Open the builder</Link>}>Mix and match pieces on the canvas and save the combinations you like.</Empty> : (
        <div className="looks-grid">
          {outfits.map(o => (
            <article key={o.id} className="look card">
              <Link to={`/builder/${o.id}`}><OutfitCanvas layout={o.layout} /></Link>
              <div className="look-meta">
                <div className="row between"><h3>{o.name}</h3>{o.shared && <span className="pill">Shared</span>}</div>
                <p className="muted small">{o.occasion || 'Any occasion'} · worn {o.wear_count}×{o.last_worn && <> · last {fmtDate(o.last_worn, { day: 'numeric', month: 'short' })}</>}</p>
                <div className="row gap wrap">
                  <button className="btn sm" onClick={() => setPlanning(o)}>Plan</button>
                  <button className="btn sm" onClick={() => act(() => api.post(`/outfits/${o.id}/wear`, { date: today() }), 'Logged as worn today')}>Wore today</button>
                  <button className="btn sm" onClick={() => act(() => api.patch(`/outfits/${o.id}`, { shared: !o.shared }), o.shared ? 'Unshared' : 'Shared with friends')}>{o.shared ? 'Unshare' : 'Share'}</button>
                  <button className="btn sm ghost danger" onClick={() => confirm(`Delete “${o.name}”?`) && act(() => api.del(`/outfits/${o.id}`), 'Deleted')}>Delete</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {planning && <PlanLook outfit={planning} onClose={() => setPlanning(null)} onDone={() => { setPlanning(null); toast('Added to your planner'); }} />}
    </div>
  );
}

function PlanLook({ outfit, onClose, onDone }) {
  const [date, setDate] = useState(today());
  const [occasion, setOccasion] = useState(outfit.occasion || '');
  const [err, setErr] = useState('');
  const save = async () => { try { await api.post('/plans', { outfit_id: outfit.id, date, occasion }); onDone(); } catch (e) { setErr(e.message); } };
  return (
    <Modal title={`Plan “${outfit.name}”`} onClose={onClose}>
      <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <label>What for?<input value={occasion} onChange={e => setOccasion(e.target.value)} placeholder="e.g. Client dinner" /></label>
      {err && <div className="form-error">{err}</div>}
      <div className="row end gap"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Add to planner</button></div>
    </Modal>
  );
}
