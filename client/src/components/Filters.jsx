import { COLORS, TYPES, TYPE_LABEL, SEASONS, SEASON_LABEL } from '../constants.js';
import { Swatch } from './ui.jsx';

export const emptyFilters = { q: '', type: '', color: '', season: '', brand: '' };

export function applyFilters(items, f) {
  const q = f.q.trim().toLowerCase();
  return items.filter(i =>
    (!f.type || i.type === f.type) && (!f.color || i.color === f.color) &&
    (!f.season || i.season === f.season || (f.season !== 'all' && i.season === 'all')) &&
    (!f.brand || (i.brand || '').toLowerCase() === f.brand.toLowerCase()) &&
    (!q || `${i.name} ${i.brand || ''} ${i.color} ${i.type} ${i.notes || ''}`.toLowerCase().includes(q)));
}

export default function Filters({ items, value: f, onChange }) {
  const set = (k, v) => onChange({ ...f, [k]: f[k] === v ? '' : v });
  const colors = Object.keys(COLORS).filter(c => items.some(i => i.color === c));
  const brands = [...new Set(items.map(i => i.brand).filter(Boolean))].sort();
  const counts = TYPES.map(t => [t, items.filter(i => i.type === t).length]).filter(([, n]) => n);
  return (
    <div className="filters">
      <input className="search" placeholder="Search name, brand, color…" value={f.q} onChange={e => onChange({ ...f, q: e.target.value })} />
      <div className="chips scroll">
        <button className={`chip ${!f.type ? 'on' : ''}`} onClick={() => onChange({ ...f, type: '' })}>All <b>{items.length}</b></button>
        {counts.map(([t, n]) => <button key={t} className={`chip ${f.type === t ? 'on' : ''}`} onClick={() => set('type', t)}>{TYPE_LABEL[t]} <b>{n}</b></button>)}
      </div>
      <div className="filter-row">
        <div className="swatches">{colors.map(c => <button key={c} className={`color-pick sm ${f.color === c ? 'on' : ''}`} title={c} onClick={() => set('color', c)}><Swatch color={c} size={18} /></button>)}</div>
        <select value={f.season} onChange={e => onChange({ ...f, season: e.target.value })} aria-label="Season">
          <option value="">Any season</option>{SEASONS.map(s => <option key={s} value={s}>{SEASON_LABEL[s]}</option>)}
        </select>
        {brands.length > 0 && <select value={f.brand} onChange={e => onChange({ ...f, brand: e.target.value })} aria-label="Brand">
          <option value="">Any brand</option>{brands.map(b => <option key={b}>{b}</option>)}
        </select>}
        {(f.q || f.type || f.color || f.season || f.brand) && <button className="link" onClick={() => onChange(emptyFilters)}>Clear</button>}
      </div>
    </div>
  );
}
