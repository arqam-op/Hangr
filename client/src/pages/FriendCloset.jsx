import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Avatar, ItemCard, Modal, OutfitCanvas, Segmented, Swatch } from '../components/ui.jsx';
import Filters, { applyFilters, emptyFilters } from '../components/Filters.jsx';
import { THEY_SHARE, SEASON_LABEL } from '../constants.js';

export default function FriendCloset() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('items');
  const [filters, setFilters] = useState(emptyFilters);
  const [open, setOpen] = useState(null);
  useEffect(() => { api.get(`/friends/${id}/closet`).then(setD).catch(e => setErr(e.message)); }, [id]);
  if (err) return <div className="page"><p>{err}</p><Link to="/friends">Back to friends</Link></div>;
  if (!d) return <div className="loading">Opening the closet…</div>;
  const first = d.friend.name.split(' ')[0];
  return (
    <div className="page">
      <header className="page-head">
        <div className="person-row"><Avatar user={d.friend} size={52} /><div><h1>{first}'s closet</h1>
          <p className="muted">@{d.friend.handle} shares {THEY_SHARE.items[d.share.items_mode]} and {THEY_SHARE.outfits[d.share.outfits_mode]} with you.</p></div></div>
        <Link className="btn primary" to="/builder">Mix with my closet</Link>
      </header>
      <Segmented value={tab} onChange={setTab} options={[['items', `Pieces (${d.items.length})`], ['looks', `Looks (${d.outfits.length})`]]} />
      {tab === 'items' ? <>
        {d.items.length ? <><Filters items={d.items} value={filters} onChange={setFilters} />
          <div className="grid">{applyFilters(d.items, filters).map(i => <ItemCard key={i.id} item={{ ...i, owner: undefined }} onClick={() => setOpen(i)} />)}</div></>
          : <p className="muted pad">{first} isn't sharing individual pieces with you.</p>}
      </> : (
        d.outfits.length ? <div className="looks-grid">{d.outfits.map(o => (
          <article key={o.id} className="look card"><OutfitCanvas layout={o.layout} /><div className="look-meta"><h3>{o.name}</h3><p className="muted small">{o.occasion || 'Any occasion'}</p></div></article>
        ))}</div> : <p className="muted pad">{first} isn't sharing looks with you.</p>
      )}
      {open && <Modal title={open.name} onClose={() => setOpen(null)}>
        <div className="detail-img sm"><img src={open.image_url} alt="" /></div>
        <dl className="tags"><dt>Type</dt><dd>{open.type}</dd><dt>Color</dt><dd><Swatch color={open.color} /> {open.color}</dd><dt>Season</dt><dd>{SEASON_LABEL[open.season]}</dd>{open.brand && <><dt>Brand</dt><dd>{open.brand}</dd></>}</dl>
        <p className="muted small">Open the builder and pick “Friends'” in the rail to style this with your own pieces.</p>
      </Modal>}
    </div>
  );
}
