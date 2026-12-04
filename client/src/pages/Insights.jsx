import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Segmented, Swatch, Empty } from '../components/ui.jsx';
import { COLORS, TYPE_LABEL, SEASON_LABEL, fmtDate } from '../constants.js';

export default function Insights() {
  const [days, setDays] = useState('90');
  const [d, setD] = useState(null);
  useEffect(() => { api.get(`/insights?days=${days}`).then(setD); }, [days]);
  if (!d) return <div className="loading">Crunching your closet…</div>;
  if (!d.total) return <div className="page"><h1>Insights</h1><Empty title="Nothing to analyse yet">Add pieces and log what you wear to see your habits.</Empty></div>;
  const maxWear = Math.max(1, ...d.mostWorn.map(i => i.recent_wears));
  const maxType = Math.max(1, ...d.byType.map(t => t.count));
  const colorTotal = d.byColor.reduce((s, c) => s + c.count, 0);
  const wearsTotal = d.weekly.reduce((s, w) => s + w.days, 0);
  return (
    <div className="page">
      <header className="page-head">
        <div><h1>Insights</h1><p className="muted">What you reach for, and what you never touch.</p></div>
        <Segmented value={days} onChange={setDays} options={[['30', '30 days'], ['90', '90 days'], ['365', 'Year']]} />
      </header>
      <div className="stats">
        <div className="stat card"><span>Pieces</span><b>{d.total}</b></div>
        <div className="stat card"><span>Worn in {d.days} days</span><b>{d.utilization}%</b><small>{d.worn} of {d.total} pieces</small></div>
        <div className="stat card"><span>Never worn</span><b>{d.neverWornCount}</b><small>{d.neverWornCount ? 'time to rediscover' : 'nice work'}</small></div>
        <div className="stat card"><span>Days dressed</span><b>{wearsTotal}</b><small>logged in {d.days} days</small></div>
      </div>

      <div className="insight-grid">
        <section className="card">
          <h2>Most worn</h2>
          {d.mostWorn.map(i => (
            <div key={i.id} className="bar-row">
              <img src={i.image_url} alt="" /><span className="bar-label">{i.name}</span>
              <div className="bar"><span style={{ width: `${(i.recent_wears / maxWear) * 100}%` }} /></div><b>{i.recent_wears}</b>
            </div>
          ))}
          {!d.mostWorn.length && <p className="muted">Log what you wear from the planner or a piece's page.</p>}
        </section>

        <section className="card">
          <h2>Never touched</h2>
          <p className="muted small">Pieces with no wears logged yet. Style one, lend it to a friend, or let it go.</p>
          <div className="thumb-row">{d.neverWorn.map(i => <figure key={i.id}><img src={i.image_url} alt="" /><figcaption>{i.name}</figcaption></figure>)}</div>
          {d.forgotten.length > 0 && <>
            <h3>Gathering dust <span className="muted small">(not worn in 60+ days)</span></h3>
            <div className="thumb-row">{d.forgotten.map(i => <figure key={i.id}><img src={i.image_url} alt="" /><figcaption>{i.name}<br /><span className="muted">{fmtDate(i.last_worn, { day: 'numeric', month: 'short' })}</span></figcaption></figure>)}</div>
          </>}
        </section>

        <section className="card">
          <h2>Closet mix</h2>
          {d.byType.map(t => (
            <div key={t.key} className="bar-row plain">
              <span className="bar-label">{TYPE_LABEL[t.key]}</span>
              <div className="bar"><span style={{ width: `${(t.count / maxType) * 100}%` }} /></div><b>{t.count}</b>
            </div>
          ))}
          <h3>Palette</h3>
          <div className="palette-bar">{d.byColor.map(c => <span key={c.key} title={`${c.key}: ${c.count}`} style={{ flex: c.count, background: COLORS[c.key] }} />)}</div>
          <div className="legend">{d.byColor.slice(0, 8).map(c => <span key={c.key}><Swatch color={c.key} size={10} /> {c.key} {Math.round((c.count / colorTotal) * 100)}%</span>)}</div>
          <h3>Seasons</h3>
          <div className="legend">{d.bySeason.map(s => <span key={s.key}>{SEASON_LABEL[s.key]} <b>{s.count}</b></span>)}</div>
        </section>

        <section className="card">
          <h2>Best value</h2>
          <p className="muted small">Lowest cost per wear, for pieces with a price.</p>
          {d.bestValue.map(i => (
            <div key={i.id} className="bar-row plain"><img src={i.image_url} alt="" /><span className="bar-label">{i.name}</span><b>{i.cpw.toFixed(2)}</b><span className="muted small">/wear</span></div>
          ))}
          {d.brands.length > 0 && <><h3>Top brands</h3><div className="legend">{d.brands.map(b => <span key={b.key}>{b.key} <b>{b.count}</b></span>)}</div></>}
        </section>
      </div>
    </div>
  );
}
