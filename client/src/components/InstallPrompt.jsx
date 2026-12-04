import { useEffect, useState } from 'react';

const KEY = 'hangr-install-dismissed';
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isMobile = () => /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) || isIOS();

/** Nudges phone users to add Hangr to their home screen. */
export default function InstallPrompt({ top = false }) {
  const [evt, setEvt] = useState(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    let dismissed = false;
    try { dismissed = localStorage.getItem(KEY) === '1'; } catch { /* private mode */ }
    if (dismissed || standalone()) return;
    const onPrompt = e => { e.preventDefault(); setEvt(e); setShow(true); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    if (isIOS() && isMobile()) setShow(true);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);
  if (!show) return null;
  const close = () => { setShow(false); try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ } };
  const install = async () => { evt.prompt(); await evt.userChoice; close(); };
  return (
    <div className={`install ${top ? 'top' : ''}`}>
      <img src="/icon-192.png" alt="" width="40" height="40" />
      <div className="grow">
        <b>Get the Hangr app</b>
        {evt ? <span>Install it on your phone for quick access and the camera.</span>
          : <span>Tap <ShareIcon /> Share, then <b>Add to Home Screen</b>.</span>}
      </div>
      {evt && <button className="btn primary sm" onClick={install}>Install</button>}
      <button className="icon-btn" onClick={close} aria-label="Dismiss">✕</button>
    </div>
  );
}

const ShareIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" style={{ verticalAlign: '-2px' }} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Share icon">
    <path d="M12 3v12M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
);
