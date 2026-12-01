import { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Mic, FileBarChart, TrendingUp, User, LogOut, Menu, Bell, Sparkles, ChevronDown,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import Logo from '../Logo.jsx';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/interview/new', label: 'New Interview', icon: Mic },
  { to: '/history', label: 'Interview History', icon: FileBarChart },
  { to: '/progress', label: 'Improvement', icon: TrendingUp },
];

const TITLES = {
  '/dashboard': 'Dashboard',
  '/interview/new': 'New Interview',
  '/history': 'Interview History',
  '/progress': 'Improvement Dashboard',
  '/profile': 'My Profile',
};

export const initials = (name = '') => name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();

export default function AppLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const title = TITLES[pathname] || (pathname.startsWith('/reports') ? 'Performance Report' : '');

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <Logo />
        <nav className="nav" onClick={() => setOpen(false)}>
          <div className="nav-section">Practice</div>
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
          <div className="nav-section">Account</div>
          <NavLink to="/profile"><User size={18} /> Profile</NavLink>
        </nav>
        <div className="sidebar-cta">
          <div className="row" style={{ gap: 8 }}><Sparkles size={16} color="#a78bfa" /><strong style={{ fontSize: '.9rem' }}>Ready to practise?</strong></div>
          <p>Start a 10-minute mock interview tailored to your target role.</p>
          <Link to="/interview/new" className="btn btn-primary btn-sm btn-block" onClick={() => setOpen(false)}>Start interview</Link>
        </div>
      </aside>
      <div className={`overlay ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button className="btn btn-ghost btn-icon menu-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
            <h2 style={{ fontSize: '1.05rem' }}>{title}</h2>
          </div>
          <div className="row">
            <button className="btn btn-ghost btn-icon" aria-label="Notifications"><Bell size={19} /></button>
            <div className="user-menu">
              <button className="row" style={{ gap: 10 }} onClick={() => setMenu((m) => !m)}>
                <div className="avatar">{initials(user.name)}</div>
                <div style={{ textAlign: 'left', lineHeight: 1.2 }} className="hide-sm">
                  <div style={{ fontWeight: 600, fontSize: '.88rem' }}>{user.name}</div>
                  <div className="subtle" style={{ fontSize: '.75rem' }}>{user.university || 'Student'}</div>
                </div>
                <ChevronDown size={16} color="var(--text-3)" />
              </button>
              {menu && (
                <div className="dropdown fade-in" onMouseLeave={() => setMenu(false)}>
                  <Link to="/profile" onClick={() => setMenu(false)}><User size={16} /> Profile</Link>
                  <button onClick={() => { logout(); navigate('/'); }}><LogOut size={16} /> Log out</button>
                </div>
              )}
            </div>
          </div>
        </header>
        <Outlet />
      </div>
    </div>
  );
}
