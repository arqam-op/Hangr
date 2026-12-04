import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { ItemCard, Modal, Segmented } from '../components/ui.jsx';
import { POS, TYPES, TYPE_LABEL, OCCASIONS, today, fmtDate } from '../constants.js';
import { useToast } from '../toast.jsx';

export default function Builder() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const [mine, setMine] = useState([]);
  const [friends, setFriends] = useState([]);
  const [pieces, setPieces] = useState([]);
  const [sel, setSel] = useState(null);
  const [meta, setMeta] = useState({ name: '', occasion: '', shared: false });
  const [tab, setTab] = useState('mine');
  const [typeF, setTypeF] = useState('');
  const [date, setDate] = useState(params.get('date') || today());
  const [ai, setAi] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef();
  const drag = useRef(null);

  useEffect(() => {
    Promise.all([api.get('/items'), api.get('/friends/items')]).then(([a, b]) => {
      setMine(a.items); setFriends(b.items);
      const add = +params.get('add');
      if (add && !id) { const it = a.items.find(i => i.id === add); if (it) setPieces([place(it, 0)]); }
    });
    if (id) api.get(`/outfits/${id}`).then(({ outfit }) => {
      setPieces(outfit.layout.filter(p => p.item));
      setMeta({ name: outfit.name, occasion: outfit.occasion || '', shared: outfit.shared });
    }).catch(() => nav('/builder'));
  }, [id]);

  const place = (item, z, at) => {
    const [x, y, w] = POS[item.type] || [30, 30, 30];
    return { itemId: item.id, item, x: at?.x ?? x, y: at?.y ?? y, w, z, r: 0 };
  };
  const add = (item, at) => {
    if (pieces.some(p => p.itemId === item.id)) { toast('Already on the canvas'); return; }
    setPieces(ps => [...ps, place(item, ps.length ? Math.max(...ps.map(p => p.z)) + 1 : 0, at)]);
    setSel(item.id);
  };
  const update = (itemId, patch) => setPieces(ps => ps.map(p => p.itemId === itemId ? { ...p, ...patch } : p));
  const remove = itemId => { setPieces(ps => ps.filter(p => p.itemId !== itemId)); setSel(null); };

  // Pointer dragging / resizing on the canvas (percent units)
  const onPointerDown = (e, p, mode) => {
    e.stopPropagation(); e.preventDefault();
    setSel(p.itemId);
    const rect = canvasRef.current.getBoundingClientRect();
    drag.current = { id: p.itemId, mode, sx: e.clientX, sy: e.clientY, ox: p.x, oy: p.y, ow: p.w, rect };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = e => {
    const d = drag.current; if (!d) return;
    const dx = ((e.clientX - d.sx) / d.rect.width) * 100, dy = ((e.clientY - d.sy) / d.rect.height) * 100;
    if (d.mode === 'move') update(d.id, { x: Math.max(-15, Math.min(95, d.ox + dx)), y: Math.max(-15, Math.min(95, d.oy + dy)) });
    else update(d.id, { w: Math.max(8, Math.min(80, d.ow + dx)) });
  };
  const onPointerUp = () => { drag.current = null; };

  const onDrop = e => {
    e.preventDefault();
    const iid = +e.dataTransfer.getData('text/item');
    const item = [...mine, ...friends].find(i => i.id === iid); if (!item) return;
    const r = canvasRef.current.getBoundingClientRect();
    const w = (POS[item.type] || [0, 0, 30])[2];
    add(item, { x: ((e.clientX - r.left) / r.width) * 100 - w / 2, y: ((e.clientY - r.top) / r.height) * 100 - w / 2 });
  };

  const suggest = async () => {
    setAiBusy(true);
    try { setAi(await api.post('/ai/suggest', { itemIds: pieces.map(p => p.itemId), date, occasion: meta.occasion, includeFriends: true })); }
    catch (e) { toast(e.message, 'err'); } finally { setAiBusy(false); }
  };
  const styleMe = async () => {
    setAiBusy(true);
    try {
      const d = await api.post('/ai/compose', { date, seed: Math.floor(Math.random() * 1e6) });
      setPieces(d.items.map((it, z) => place(it, z)));
      setAi(null); toast('Here is a look from your closet. Tweak it or ask for pairings.');
    } catch (e) { toast(e.message, 'err'); } finally { setAiBusy(false); }
  };

  const save = async asNew => {
    if (!meta.name.trim()) { toast('Give the look a name', 'err'); return; }
    setSaving(true);
    const body = { ...meta, layout: pieces.map(({ itemId, x, y, w, z, r }) => ({ itemId, x, y, w, z, r })) };
    try {
      const d = id && !asNew ? await api.patch(`/outfits/${id}`, body) : await api.post('/outfits', body);
      toast('Look saved');
      nav(`/builder/${d.outfit.id}`, { replace: true });
      setMeta(m => ({ ...m, saveOpen: false }));
    } catch (e) { toast(e.message, 'err'); } finally { setSaving(false); }
  };

  const palette = (tab === 'mine' ? mine : friends).filter(i => !typeF || i.type === typeF);
  const selected = pieces.find(p => p.itemId === sel);
  const grouped = ai ? TYPES.map(t => [t, ai.suggestions.filter(s => (s.slot || s.item.type) === t && !pieces.some(p => p.itemId === s.itemId))]).filter(([, s]) => s.length) : [];

  return (
    <div className="page builder">
      <header className="page-head">
        <div><h1>{id ? meta.name || 'Edit look' : 'Outfit builder'}</h1><p className="muted">Drag pieces onto the canvas, move and resize them, then save the look.</p></div>
        <div className="row gap">
          {pieces.length > 0 && <button className="btn ghost" onClick={() => { setPieces([]); setSel(null); setAi(null); if (id) nav('/builder'); }}>Clear</button>}
          <button className="btn primary" disabled={!pieces.length} onClick={() => setMeta(m => ({ ...m, saveOpen: true }))}>Save look</button>
        </div>
      </header>

      <div className="builder-grid">
        <section className="canvas-wrap">
          <div ref={canvasRef} className="canvas" onDragOver={e => e.preventDefault()} onDrop={onDrop}
            onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerDown={() => setSel(null)}>
            {!pieces.length && <div className="canvas-empty">Drag pieces here<br /><span>or tap a piece in the rail · or let ✨ Style me pick</span></div>}
            {[...pieces].sort((a, b) => a.z - b.z).map(p => (
              <div key={p.itemId} className={`piece ${sel === p.itemId ? 'sel' : ''}`}
                style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, zIndex: p.z + 1, transform: `rotate(${p.r}deg)` }}
                onPointerDown={e => onPointerDown(e, p, 'move')}>
                <img src={p.item.image_url} alt={p.item.name} draggable={false} />
                {p.item.owner && <span className="owner-tag" style={{ background: p.item.owner.avatar_color }}>{p.item.owner.name.split(' ')[0]}'s</span>}
                {sel === p.itemId && <span className="resize" onPointerDown={e => onPointerDown(e, p, 'resize')} />}
              </div>
            ))}
          </div>
          <div className="canvas-tools">
            {selected ? <>
              <span className="muted small">{selected.item.name}</span>
              <button className="btn sm" onClick={() => update(sel, { z: Math.max(...pieces.map(p => p.z)) + 1 })}>Bring front</button>
              <button className="btn sm" onClick={() => update(sel, { z: Math.min(...pieces.map(p => p.z)) - 1 })}>Send back</button>
              <button className="btn sm" onClick={() => update(sel, { r: Math.max(-45, selected.r - 8) })}>↺</button>
              <button className="btn sm" onClick={() => update(sel, { r: Math.min(45, selected.r + 8) })}>↻</button>
              <button className="btn sm danger" onClick={() => remove(sel)}>Remove</button>
            </> : <span className="muted small">{pieces.length} pieces · select one to arrange it</span>}
          </div>
        </section>

        <aside className="side">
          <div className="stylist card">
            <div className="row between"><h3>✨ Stylist</h3>
              <label className="date-pick">for <input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
            </div>
            <div className="row gap wrap">
              <button className="btn primary sm" onClick={suggest} disabled={aiBusy || !pieces.length}>{aiBusy ? 'Thinking…' : 'Suggest pairings'}</button>
              <button className="btn sm" onClick={styleMe} disabled={aiBusy}>Style me for {date === today() ? 'today' : fmtDate(date, { day: 'numeric', month: 'short' })}</button>
            </div>
            {ai && <div className="ai-out">
              <p className="ai-context">
                {ai.weather ? <>{ai.weather.icon} {Math.round(ai.weather.tmin)}–{Math.round(ai.weather.tmax)}°C · </> : null}<span className="cap">{ai.season}</span> · <span className="muted">{ai.source === 'claude' ? 'by Claude' : 'built-in stylist'}</span>
              </p>
              {ai.tip && <p className="tip">{ai.tip}</p>}
              {grouped.map(([t, list]) => (
                <div key={t} className="sugg-group"><div className="field-label">{TYPE_LABEL[t]}</div>
                  {list.map(s => (
                    <button key={s.itemId} className="sugg" onClick={() => add(s.item)}>
                      <img src={s.item.image_url} alt="" />
                      <span><b>{s.item.name}</b>{s.item.owner && <em> · borrow from {s.item.owner.name.split(' ')[0]}</em>}<small>{s.reason}</small></span>
                      <span className="plus">+</span>
                    </button>
                  ))}
                </div>
              ))}
              {!ai.suggestions.length && <p className="muted small">This look already feels complete.</p>}
            </div>}
          </div>

          <div className="rail card">
            <Segmented value={tab} onChange={setTab} options={[['mine', `My closet (${mine.length})`], ['friends', `Friends' (${friends.length})`]]} />
            <select value={typeF} onChange={e => setTypeF(e.target.value)} aria-label="Filter type">
              <option value="">All types</option>{TYPES.map(t => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
            </select>
            <div className="rail-grid">
              {palette.map(i => (
                <div key={i.id} draggable onDragStart={e => e.dataTransfer.setData('text/item', i.id)} className={pieces.some(p => p.itemId === i.id) ? 'used' : ''}>
                  <ItemCard item={i} compact onClick={() => add(i)} />
                </div>
              ))}
              {!palette.length && <p className="muted small pad">{tab === 'friends' ? 'Nothing shared with you yet. Add friends to mix their pieces in.' : 'No pieces here yet.'}</p>}
            </div>
          </div>
        </aside>
      </div>

      {meta.saveOpen && (
        <Modal title="Save look" onClose={() => setMeta(m => ({ ...m, saveOpen: false }))}>
          <label>Name<input autoFocus value={meta.name} onChange={e => setMeta(m => ({ ...m, name: e.target.value }))} placeholder="e.g. Friday drinks" /></label>
          <div className="field-label">Occasion</div>
          <div className="chips">{OCCASIONS.map(o => <button key={o} className={`chip ${meta.occasion === o ? 'on' : ''}`} onClick={() => setMeta(m => ({ ...m, occasion: m.occasion === o ? '' : o }))}>{o}</button>)}</div>
          <label className="toggle"><input type="checkbox" checked={meta.shared} onChange={e => setMeta(m => ({ ...m, shared: e.target.checked }))} /><span>Share this look with friends who see "looks I pick"</span></label>
          <div className="row end gap">
            {id && <button className="btn" disabled={saving} onClick={() => save(true)}>Save as new</button>}
            <button className="btn primary" disabled={saving} onClick={() => save(false)}>{id ? 'Update look' : 'Save look'}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
