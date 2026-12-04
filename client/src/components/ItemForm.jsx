import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { COLORS, TYPES, SEASONS, SEASON_LABEL, nearestColor } from '../constants.js';
import { Modal, Swatch } from './ui.jsx';
import { useToast } from '../toast.jsx';

/** Downscale a photo to max 1200px JPEG and guess its main color from the centre. */
async function prepare(file) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, c.width, c.height);
  // sample the centre 40% and skip near-white/near-grey background pixels
  const w = Math.round(c.width * 0.4), h = Math.round(c.height * 0.4);
  const data = ctx.getImageData(Math.round(c.width * 0.3), Math.round(c.height * 0.3), w, h).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < data.length; i += 16) {
    const [R, G, B] = [data[i], data[i + 1], data[i + 2]];
    if (R > 235 && G > 235 && B > 235) continue;
    r += R; g += G; b += B; n++;
  }
  const color = n ? nearestColor([r / n, g / n, b / n]) : 'white';
  const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.86));
  return { blob, color, preview: URL.createObjectURL(blob) };
}

export default function ItemForm({ item, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(item ? { ...item, brand: item.brand || '', price: item.price ?? '', notes: item.notes || '' }
    : { name: '', type: 'top', color: 'black', season: 'all', brand: '', price: '', notes: '', shared: false });
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(item?.image_url || null);
  const [busy, setBusy] = useState(false);
  const [tagging, setTagging] = useState(false);
  const [claude, setClaude] = useState(false);
  const fileRef = useRef(); const camRef = useRef();
  useEffect(() => { api.get('/ai/status').then(d => setClaude(d.claude)).catch(() => {}); }, []);
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));

  const onFile = async e => {
    const file = e.target.files?.[0]; if (!file) return;
    const p = await prepare(file);
    setPhoto(p.blob); setPreview(p.preview);
    if (!item) set('color', p.color);
    if (claude) {
      setTagging(true);
      try {
        const fd = new FormData(); fd.append('image', p.blob, 'photo.jpg');
        const { tags } = await api.post('/ai/tag', fd);
        if (tags) setF(x => ({ ...x, name: x.name || tags.name, type: tags.type, color: tags.color, season: tags.season, brand: x.brand || tags.brand || '' }));
      } catch { /* keep manual tags */ } finally { setTagging(false); }
    }
  };

  const save = async e => {
    e.preventDefault(); setBusy(true);
    const fd = new FormData();
    for (const k of ['name', 'type', 'color', 'season', 'brand', 'price', 'notes']) fd.append(k, f[k] ?? '');
    fd.append('shared', f.shared ? '1' : '0');
    if (photo) fd.append('image', photo, 'photo.jpg');
    try {
      const d = item ? await api.patch(`/items/${item.id}`, fd) : await api.post('/items', fd);
      toast(item ? 'Saved' : 'Added to your closet');
      onSaved(d.item);
    } catch (e) { toast(e.message, 'err'); } finally { setBusy(false); }
  };

  return (
    <Modal title={item ? 'Edit piece' : 'Add a piece'} onClose={onClose} wide>
      <form className="item-form" onSubmit={save}>
        <div className="photo-col">
          <div className={`photo-drop ${preview ? 'has' : ''}`} onClick={() => fileRef.current.click()}>
            {preview ? <img src={preview} alt="" /> : <span>Tap to upload a photo</span>}
            {tagging && <div className="tagging">✨ Reading the photo…</div>}
          </div>
          <div className="row gap">
            <button type="button" className="btn" onClick={() => camRef.current.click()}>📷 Take photo</button>
            <button type="button" className="btn" onClick={() => fileRef.current.click()}>Upload</button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
          <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
          <p className="hint">{claude ? 'Claude will suggest tags from the photo.' : 'We will guess the color from the photo. Flat lays on a plain background work best.'}</p>
        </div>
        <div className="fields">
          <label>Name<input value={f.name} onChange={e => set('name', e.target.value)} placeholder="e.g. White linen shirt" required /></label>
          <div className="field-label">Type</div>
          <div className="chips">{TYPES.map(t => <button type="button" key={t} className={`chip ${f.type === t ? 'on' : ''}`} onClick={() => set('type', t)}>{t}</button>)}</div>
          <div className="field-label">Color <span className="muted">· {f.color}</span></div>
          <div className="color-grid">{Object.keys(COLORS).map(c => (
            <button type="button" key={c} title={c} className={`color-pick ${f.color === c ? 'on' : ''}`} onClick={() => set('color', c)}><Swatch color={c} size={22} /></button>
          ))}</div>
          <div className="field-label">Season</div>
          <div className="chips">{SEASONS.map(s => <button type="button" key={s} className={`chip ${f.season === s ? 'on' : ''}`} onClick={() => set('season', s)}>{SEASON_LABEL[s]}</button>)}</div>
          <div className="row gap">
            <label className="grow">Brand<input value={f.brand} onChange={e => set('brand', e.target.value)} placeholder="Optional" /></label>
            <label style={{ width: 120 }}>Price<input type="number" min="0" step="0.01" value={f.price} onChange={e => set('price', e.target.value)} placeholder="For cost per wear" /></label>
          </div>
          <label>Notes<textarea rows={2} value={f.notes} onChange={e => set('notes', e.target.value)} placeholder="Fit, care, where you got it…" /></label>
          <label className="toggle"><input type="checkbox" checked={!!f.shared} onChange={e => set('shared', e.target.checked)} /><span>Share this piece with friends who see "pieces I pick"</span></label>
          <div className="row end gap"><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
        </div>
      </form>
    </Modal>
  );
}
