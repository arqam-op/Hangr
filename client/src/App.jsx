import { useEffect, useRef } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { Avatar, Logo } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import Closet from './pages/Closet.jsx';
import Builder from './pages/Builder.jsx';
import Looks from './pages/Looks.jsx';
import Planner from './pages/Planner.jsx';
import Insights from './pages/Insights.jsx';
import Friends from './pages/Friends.jsx';
import FriendCloset from './pages/FriendCloset.jsx';
import Settings from './pages/Settings.jsx';
import InstallPrompt from './components/InstallPrompt.jsx';
import { DEMO } from './api.js';
const Install = DEMO ? () => null : InstallPrompt;

const NAV = [
  ['/', 'Closet', 'M6 4h12M12 4v3m0 0-8 6a2 2 0 0 0 1 3.6h14A2 2 0 0 0 20 13l-8-6Z'],
  ['/builder', 'Builder', 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16.5 13v7M13 16.5h7'],
  ['/looks', 'Looks', 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9Z'],
  ['/planner', 'Planner', 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4'],
  ['/insights', 'Insights', 'M5 20V11M12 20V4M19 20v-7'],
  ['/friends', 'Friends', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6'],
];

export default function App() {
  const { user } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const prev = useRef(user?.id);
  useEffect(() => { if (prev.current === null && user) nav('/', { replace: true }); prev.current = user ? user.id : user; }, [user]);
  if (user === undefined) return <div className="splash"><Logo /></div>;
  if (!user) return <><Install top /><Login /></>;
  return (
    <div className="shell">
      <aside className="sidebar">
        <Logo />
        <nav>
          {NAV.map(([to, label, d]) => (
            <NavLink key={to} to={to} end={to === '/'} className="navlink">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <NavLink to="/settings" className="navlink me"><Avatar user={user} size={28} /><span>{user.name.split(' ')[0]}</span></NavLink>
      </aside>
      <Install />
      <main className="main" key={loc.pathname.split('/')[1]}>
        <Routes>
          <Route path="/" element={<Closet />} />
          <Route path="/builder" element={<Builder />} />
          <Route path="/builder/:id" element={<Builder />} />
          <Route path="/looks" element={<Looks />} />
          <Route path="/planner" element={<Planner />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/friends" element={<Friends />} />
          <Route path="/friends/:id" element={<FriendCloset />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  );
}
