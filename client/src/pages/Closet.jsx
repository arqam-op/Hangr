import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { ItemCard, Modal, Swatch, Empty } from '../components/ui.jsx';
import ItemForm from '../components/ItemForm.jsx';
import Filters, { applyFilters, emptyFilters } from '../components/Filters.jsx';
import { SEASON_LABEL, fmtDate, today } from '../constants.js';
import { useToast } from '../toast.jsx';

export default function Closet() {
  const [items, setItems] = useState(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [editing, setEditing] = useState(null); // item | 'new'
  const [open, setOpen] = useState(null);
  const [shareMode, setShareMode] = useState(false);
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  useEffect(() => { if (params.get('add')) { setEditing('new'); setParams({}, { replace: true }); } }, []);
  const load = () => api.get('/items').then(d => setItems(d.items));
  useEffect(() => { load(); }, []);

  const toggleShare = async item => {
    const shared = !item.shared;
    setItems(xs => xs.map(x => x.id === item.id ? { ...x, shared } : x));
    await api.post('/items/share', { ids: [item.id], shared });
  };

  if (!items) return <div className="loading">Loading your closet…</div>;
  const shown = applyFilters(items, filters);
  const sharedCount = items.filter(i => i.shared).length;
  return (
    <div className="page">
      <header className="page-head">
        <div><h1>My closet</h1><p className="muted">{items.length} pieces · {sharedCount} picked for sharing</p></div>
        <div className="row gap">
          <button className={`btn ${shareMode ? 'dark' : ''}`} onClick={() => setShareMode(s => !s)}>{shareMode ? 'Done picking' : 'Pick pieces to share'}</button>
          <button className="btn primary" onClick={() => setEditing('new')}>+ Add piece</button>
        </div>
      </header>
      {shareMode && <div className="banner">Tap pieces to share or unshare them. Friends set to <b>“Only pieces I pick”</b> see the ones marked 👁. Change who sees what on <Link to="/friends">Friends</Link>.</div>}
      {items.length === 0 ? (
        <Empty title="Your closet is empty" action={<button className="btn primary" onClick={() => setEditing('new')}>Add your first piece</button>}>
          Photograph or upload your clothes and tag them by type, color, season and brand.
        </Empty>
      ) : <>
        <Filters items={items} value={filters} onChange={setFilters} />
        <div className="grid">
          {shown.map(i => <ItemCard key={i.id} item={i} selected={shareMode && i.shared}
            badge={i.shared ? <span className="share-badge" title="Shared with friends">👁</span> : null}
            onClick={() => shareMode ? toggleShare(i) : setOpen(i.id)} />)}
        </div>
        {!shown.length && <p className="muted center pad">Nothing matches those filters.</p>}
      </>}
      {editing && <ItemForm item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {open && <ItemDetail id={open} onClose={() => setOpen(null)} onEdit={it => { setOpen(null); setEditing(it); }} onChange={load} toast={toast} />}
    </div>
  );
}

function ItemDetail({ id, onClose, onEdit, onChange, toast }) {
  const [d, setD] = useState(null);
  const nav = useNavigate();
  const load = () => api.get(`/items/${id}`).then(setD);
  useEffect(() => { load(); }, [id]);
  if (!d) return null;
  const { item, wears, outfits } = d;
  const wear = async () => { await api.post(`/items/${id}/wear`, { date: today() }); toast('Logged for today'); load(); onChange(); };
  const del = async () => { if (!confirm(`Delete “${item.name}”?`)) return; await api.del(`/items/${id}`); toast('Deleted'); onClose(); onChange(); };
  const share = async () => { await api.post('/items/share', { ids: [id], shared: !item.shared }); load(); onChange(); };
  return (
    <Modal title={item.name} onClose={onClose} wide>
      <div className="detail">
        <div className="detail-img">{item.image_url ? <img src={item.image_url} alt="" /> : <span className="no-img">{item.type}</span>}</div>
        <div className="detail-info">
          <dl className="tags">
            <dt>Type</dt><dd>{item.type}</dd>
            <dt>Color</dt><dd><Swatch color={item.color} /> {item.color}</dd>
            <dt>Season</dt><dd>{SEASON_LABEL[item.season]}</dd>
            {item.brand && <><dt>Brand</dt><dd>{item.brand}</dd></>}
            {item.price != null && <><dt>Cost per wear</dt><dd>{(item.price / Math.max(1, wears.length)).toFixed(2)} <span className="muted">({item.price} ÷ {Math.max(1, wears.length)})</span></dd></>}
          </dl>
          {item.notes && <p className="notes">{item.notes}</p>}
          <div className="stat-line"><b>{wears.length}</b> wears{wears[0] && <> · last on {fmtDate(wears[0])}</>}</div>
          {outfits.length > 0 && <div className="in-looks">In looks: {outfits.map(o => <Link key={o.id} className="chip" to={`/builder/${o.id}`}>{o.name}</Link>)}</div>}
          <label className="toggle"><input type="checkbox" checked={item.shared} onChange={share} /><span>Picked for sharing with friends</span></label>
          <div className="row gap wrap">
            <button className="btn primary" onClick={() => nav(`/builder?add=${id}`)}>✨ Style this piece</button>
            <button className="btn" onClick={wear}>Wore it today</button>
            <button className="btn" onClick={() => onEdit(item)}>Edit</button>
            <button className="btn ghost danger" onClick={del}>Delete</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
