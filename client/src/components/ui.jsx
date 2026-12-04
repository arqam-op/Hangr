import { useEffect } from 'react';
import logoUrl from "../hanger.svg";
import { COLORS, SEASON_LABEL } from '../constants.js';

export const Logo = () => (
  <div className="logo"><img src={logoUrl} alt="" width="30" height="30" /><span>Hangr</span></div>
);

export const Avatar = ({ user, size = 36 }) => (
  <span className="avatar" style={{ width: size, height: size, background: user?.avatar_color || '#ff2e93', fontSize: size * 0.42 }}>
    {(user?.name || '?').split(' ').map(s => s[0]).slice(0, 2).join('')}
  </span>
);

export const Swatch = ({ color, size = 14 }) => (
  <span className="swatch" title={color} style={{ width: size, height: size, background: COLORS[color] || '#ccc' }} />
);

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <header><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close">✕</button></header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function ItemCard({ item, onClick, selected, badge, compact }) {
  return (
    <button className={`item-card ${selected ? 'selected' : ''} ${compact ? 'compact' : ''}`} onClick={onClick} draggable={false}>
      <div className="item-img">
        {item.image_url ? <img src={item.image_url} alt={item.name} loading="lazy" /> : <span className="no-img">{item.type}</span>}
        {item.owner && <span className="owner-tag" style={{ background: item.owner.avatar_color }}>{item.owner.name.split(' ')[0]}</span>}
        {badge}
      </div>
      {!compact && (
        <div className="item-meta">
          <div className="item-name">{item.name}</div>
          <div className="item-sub"><Swatch color={item.color} size={10} /> {item.brand || item.color} · {SEASON_LABEL[item.season]}</div>
        </div>
      )}
    </button>
  );
}

/** Renders a saved look's layout as a static collage. */
export function OutfitCanvas({ layout, className = '' }) {
  return (
    <div className={`outfit-canvas ${className}`}>
      {[...layout].sort((a, b) => a.z - b.z).map((p, i) => p.item ? (
        <img key={i} src={p.item.image_url} alt={p.item.name} style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, transform: `rotate(${p.r || 0}deg)` }} />
      ) : p.hidden ? <span key={i} className="hidden-piece" style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%` }}>no longer shared</span> : null)}
    </div>
  );
}

export const Empty = ({ title, children, action }) => (
  <div className="empty"><div className="empty-art">🧥</div><h3>{title}</h3><p>{children}</p>{action}</div>
);

export function Segmented({ value, onChange, options }) {
  return (
    <div className="segmented" role="tablist">
      {options.map(([v, label]) => <button key={v} role="tab" aria-selected={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{label}</button>)}
    </div>
  );
}
