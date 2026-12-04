import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { Modal, OutfitCanvas, Segmented } from '../components/ui.jsx';
import PlaceSearch from '../components/PlaceSearch.jsx';
import { fmtDate, isoDate, today } from '../constants.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';

const startOfWeek = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

export default function Planner() {
  const { user } = useAuth();
  const [view, setView] = useState('month');
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); return d; });
  const [plans, setPlans] = useState([]);
  const [weather, setWeather] = useState({});
  const [trips, setTrips] = useState([]);
  const [outfits, setOutfits] = useState([]);
  const [day, setDay] = useState(null);
  const [tripOpen, setTripOpen] = useState(null);
  const [newTrip, setNewTrip] = useState(false);

  const days = useMemo(() => {
    const start = view === 'month' ? startOfWeek(cursor) : startOfWeek(new Date());
    const n = view === 'month' ? 42 : 14;
    return Array.from({ length: n }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return isoDate(d); });
  }, [cursor, view]);

  const load = () => {
    api.get(`/plans?from=${days[0]}&to=${days[days.length - 1]}`).then(d => setPlans(d.plans));
    api.get('/trips').then(d => setTrips(d.trips));
  };
  useEffect(load, [days]);
  useEffect(() => { api.get('/weather').then(d => setWeather(d.days || {})); api.get('/outfits').then(d => setOutfits(d.outfits)); }, []);

  const byDate = plans.reduce((m, p) => ((m[p.date] ||= []).push(p), m), {});
  const tripOn = date => trips.find(t => date >= t.start_date && date <= t.end_date);
  const month = cursor.getMonth();
  const shift = n => setCursor(c => { const d = new Date(c); d.setMonth(d.getMonth() + n); return d; });

  return (
    <div className="page">
      <header className="page-head">
        <div><h1>Planner</h1><p className="muted">{user.city ? <>Weather for {user.city.split(',')[0]} · 16-day forecast</> : <><Link to="/settings">Set your city</Link> to see the weather here.</>}</p></div>
        <div className="row gap"><button className="btn" onClick={() => setNewTrip(true)}>+ Trip</button><button className="btn primary" onClick={() => setDay(today())}>Plan today</button></div>
      </header>

      <div className="planner-bar">
        <Segmented value={view} onChange={setView} options={[['month', 'Month'], ['next', 'Next 2 weeks']]} />
        {view === 'month' && <div className="row gap"><button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous month">‹</button><b className="month-label">{cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b><button className="icon-btn" onClick={() => shift(1)} aria-label="Next month">›</button></div>}
      </div>

      <div className={`calendar ${view}`}>
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="dow">{d}</div>)}
        {days.map(date => {
          const w = weather[date]; const trip = tripOn(date); const d = new Date(date + 'T12:00:00');
          return (
            <button key={date} className={`day ${date === today() ? 'today' : ''} ${view === 'month' && d.getMonth() !== month ? 'other' : ''} ${date < today() ? 'past' : ''}`} onClick={() => setDay(date)}>
              <div className="day-head"><span className="dnum">{d.getDate()}</span>{w && <span className="wx" title={w.label}>{w.icon} {Math.round(w.tmax)}°</span>}</div>
              {trip && <span className="trip-tag" onClick={e => { e.stopPropagation(); setTripOpen(trip.id); }}>✈ {trip.name}</span>}
              <div className="day-plans">{(byDate[date] || []).map(p => (
                <div key={p.id} className={`mini-look ${p.worn ? 'worn' : ''}`} title={p.outfit?.name}>{p.outfit && <OutfitCanvas layout={p.outfit.layout} />}</div>
              ))}</div>
            </button>
          );
        })}
      </div>

      {trips.length > 0 && <section className="section">
        <h2>Trips</h2>
        <div className="trip-list">{trips.map(t => (
          <button key={t.id} className="card trip-card" onClick={() => setTripOpen(t.id)}>
            <b>✈ {t.name}</b><span className="muted small">{t.destination?.split(',')[0]} · {fmtDate(t.start_date, { day: 'numeric', month: 'short' })} – {fmtDate(t.end_date, { day: 'numeric', month: 'short' })}</span>
          </button>
        ))}</div>
      </section>}

      {day && <DayPanel date={day} weather={weather[day]} plans={byDate[day] || []} outfits={outfits} trips={trips} onClose={() => setDay(null)} onChange={load} />}
      {tripOpen && <TripPanel id={tripOpen} onClose={() => setTripOpen(null)} onChange={load} />}
      {newTrip && <NewTrip onClose={() => setNewTrip(false)} onDone={() => { setNewTrip(false); load(); }} />}
    </div>
  );
}

function DayPanel({ date, weather, plans, outfits, trips, onClose, onChange }) {
  const nav = useNavigate();
  const toast = useToast();
  const [picking, setPicking] = useState(!plans.length);
  const [occasion, setOccasion] = useState('');
  const trip = trips.find(t => date >= t.start_date && date <= t.end_date);
  const add = async o => { await api.post('/plans', { outfit_id: o.id, date, occasion, trip_id: trip?.id }); toast('Planned'); setPicking(false); onChange(); };
  const worn = async p => { await api.post(`/plans/${p.id}/worn`); onChange(); };
  const del = async p => { await api.del(`/plans/${p.id}`); onChange(); };
  return (
    <Modal title={fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long' })} onClose={onClose} wide>
      {weather ? <div className="wx-banner">{weather.icon} <b>{weather.label}</b> · {Math.round(weather.tmin)}–{Math.round(weather.tmax)}°C · {weather.precip ?? 0}% chance of rain
        {weather.tmax < 12 && <span className="muted"> · layer up</span>}{weather.precip > 50 && <span className="muted"> · bring a jacket</span>}</div>
        : <div className="wx-banner muted">No forecast for this day yet (the forecast covers the next 16 days).</div>}
      {trip && <p className="muted">Part of ✈ {trip.name}</p>}
      {plans.map(p => (
        <div key={p.id} className="plan-row">
          <div className="plan-thumb">{p.outfit && <OutfitCanvas layout={p.outfit.layout} />}</div>
          <div className="grow"><b>{p.outfit?.name}</b><div className="muted small">{p.occasion || p.outfit?.occasion || ''}</div></div>
          <button className={`btn sm ${p.worn ? 'dark' : ''}`} onClick={() => worn(p)}>{p.worn ? '✓ Worn' : 'Mark worn'}</button>
          <button className="btn sm ghost danger" onClick={() => del(p)}>Remove</button>
        </div>
      ))}
      {picking ? <>
        <div className="row gap">
          <input className="grow" value={occasion} onChange={e => setOccasion(e.target.value)} placeholder="Occasion (optional), e.g. Office party" />
          <button className="btn" onClick={() => nav(`/builder?date=${date}`)}>✨ Build a new look</button>
        </div>
        <div className="pick-looks">{outfits.map(o => (
          <button key={o.id} className="card pick-look" onClick={() => add(o)}><OutfitCanvas layout={o.layout} /><span>{o.name}</span></button>
        ))}</div>
        {!outfits.length && <p className="muted">Save a look in the builder first.</p>}
      </> : <button className="btn" onClick={() => setPicking(true)}>+ Add another look</button>}
    </Modal>
  );
}

function TripPanel({ id, onClose, onChange }) {
  const [d, setD] = useState(null);
  const [packed, setPacked] = useState({});
  useEffect(() => { api.get(`/trips/${id}`).then(setD); }, [id]);
  if (!d) return null;
  const { trip, plans, packing, weather } = d;
  const dates = []; for (let x = new Date(trip.start_date + 'T12:00:00'); isoDate(x) <= trip.end_date; x.setDate(x.getDate() + 1)) dates.push(isoDate(x));
  const del = async () => { if (!confirm('Delete this trip? Planned looks stay in your calendar.')) return; await api.del(`/trips/${id}`); onChange(); onClose(); };
  return (
    <Modal title={`✈ ${trip.name}`} onClose={onClose} wide>
      <p className="muted">{trip.destination} · {fmtDate(trip.start_date)} – {fmtDate(trip.end_date)}</p>
      <div className="trip-days">{dates.map(date => {
        const w = weather?.[date]; const ps = plans.filter(p => p.date === date);
        return <div key={date} className="trip-day card">
          <div className="row between"><b>{fmtDate(date)}</b>{w && <span>{w.icon} {Math.round(w.tmin)}–{Math.round(w.tmax)}°</span>}</div>
          {ps.map(p => <div key={p.id} className="plan-thumb sm"><OutfitCanvas layout={p.outfit.layout} /><small>{p.outfit.name}</small></div>)}
          {!ps.length && <span className="muted small">Nothing planned</span>}
        </div>;
      })}</div>
      <h3>Packing list <span className="muted small">({packing.length} pieces)</span></h3>
      <ul className="packing">{packing.map(({ item, looks }) => (
        <li key={item.id}><label className="toggle"><input type="checkbox" checked={!!packed[item.id]} onChange={e => setPacked(p => ({ ...p, [item.id]: e.target.checked }))} />
          <img src={item.image_url} alt="" /><span>{item.name}{item.owner && <em className="muted"> · borrow from {item.owner.name.split(' ')[0]}</em>}</span><span className="muted small">{looks} look{looks > 1 ? 's' : ''}</span></label></li>
      ))}</ul>
      {!packing.length && <p className="muted">Plan looks on the trip days and your packing list builds itself.</p>}
      <div className="row end"><button className="btn ghost danger" onClick={del}>Delete trip</button></div>
    </Modal>
  );
}

function NewTrip({ onClose, onDone }) {
  const [f, setF] = useState({ name: '', start_date: today(), end_date: today(), place: null });
  const [err, setErr] = useState('');
  const save = async () => {
    try { await api.post('/trips', { name: f.name, start_date: f.start_date, end_date: f.end_date, destination: f.place?.name, lat: f.place?.lat, lon: f.place?.lon }); onDone(); }
    catch (e) { setErr(e.message); }
  };
  return (
    <Modal title="New trip" onClose={onClose}>
      <label>Name<input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="e.g. Paris weekend" /></label>
      <div className="field-label">Destination <span className="muted">(for the forecast)</span></div>
      <PlaceSearch value={f.place} onPick={place => setF(x => ({ ...x, place, name: x.name || place.name.split(',')[0] + ' trip' }))} />
      <div className="row gap"><label className="grow">From<input type="date" value={f.start_date} onChange={e => setF({ ...f, start_date: e.target.value, end_date: e.target.value > f.end_date ? e.target.value : f.end_date })} /></label>
        <label className="grow">To<input type="date" value={f.end_date} min={f.start_date} onChange={e => setF({ ...f, end_date: e.target.value })} /></label></div>
      {err && <div className="form-error">{err}</div>}
      <div className="row end gap"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Create trip</button></div>
    </Modal>
  );
}
