import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function PlaceSearch({ value, onPick, placeholder = 'Search a city…' }) {
  const [q, setQ] = useState('');
  const [places, setPlaces] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (q.trim().length < 2) { setPlaces([]); return; }
    const t = setTimeout(() => api.get(`/geocode?q=${encodeURIComponent(q)}`).then(d => { setPlaces(d.places); setErr(''); }).catch(e => setErr(e.message)), 300);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="place-search">
      {value && <div className="chip on">📍 {value.name}</div>}
      <input value={q} onChange={e => setQ(e.target.value)} placeholder={placeholder} />
      {places.length > 0 && <ul className="place-results">{places.map(p => <li key={`${p.lat},${p.lon}`}><button type="button" onClick={() => { onPick(p); setQ(''); setPlaces([]); }}>{p.name}</button></li>)}</ul>}
      {err && <div className="form-error">{err}</div>}
    </div>
  );
}
