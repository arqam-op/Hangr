import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { Logo } from '../components/ui.jsx';
import { DEMO } from '../api.js';

export default function Login() {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: DEMO ? 'maya@hangr.demo' : '', password: DEMO ? 'closet123' : '', handle: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const submit = async e => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { mode === 'login' ? await login(f.email, f.password) : await signup(f); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="auth-page">
      <div className="auth-hero">
        <Logo />
        <h1>Your dream closet,<br /><em>shared with your besties.</em></h1>
        <p>Catalog what you own, build looks on a canvas, plan outfits around the weather, and mix pieces with what your friends have.</p>
        <div className="hero-collage" aria-hidden="true">
          {['#ff2e93', '#ffe14d', '#ffb3d6', '#fff', '#ffc928', '#f472b6'].map((c, i) => <span key={i} style={{ background: c, transform: `rotate(${(i % 3 - 1) * 6}deg)` }} />)}
        </div>
      </div>
      <form className="auth-card" onSubmit={submit}>
        <h2>{mode === 'login' ? 'Welcome back' : 'Create your closet'}</h2>
        {mode === 'signup' && <>
          <label>Name<input value={f.name} onChange={set('name')} autoComplete="name" required /></label>
          <label>Handle<div className="prefix-input"><span>@</span><input value={f.handle} onChange={set('handle')} placeholder="yourname" /></div></label>
        </>}
        <label>{mode === 'login' ? 'Email or handle' : 'Email'}<input type={mode === 'login' ? 'text' : 'email'} value={f.email} onChange={set('email')} autoComplete="email" required /></label>
        <label>Password<input type="password" value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'signup' ? 8 : undefined} /></label>
        {err && <div className="form-error">{err}</div>}
        {DEMO && mode === 'login' && <p className="hint">Demo: sign in as <b>maya</b>, <b>zayn</b> or <b>lena</b> (password closet123), or create your own account.</p>}
        <button className="btn primary block" disabled={busy}>{busy ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <p className="muted center">
          {mode === 'login' ? <>New here? <button type="button" className="link" onClick={() => setMode('signup')}>Create an account</button></>
            : <>Have an account? <button type="button" className="link" onClick={() => setMode('login')}>Sign in</button></>}
        </p>
      </form>
    </div>
  );
}
