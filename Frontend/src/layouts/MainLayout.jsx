import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Menu, Building2, ChevronDown, User, Users, ShieldCheck, LogOut } from 'lucide-react';
import { Logo } from '../components/Logo/Logo';
import { Sidebar } from '../components/Sidebar/Sidebar';
import { logout } from '../features/auth/authSlice';

const AVATAR_COLORS = ['#4154f1', '#2eca6a', '#ff9800', '#e53935', '#00bcd4', '#9c27b0'];

function avatarMeta(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  const initials = parts.slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'U';
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  const color = AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
  return { initials, color };
}

export function MainLayout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);

  const [pinned, setPinned] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleLogout = () => {
    setProfileOpen(false);
    dispatch(logout());
    navigate('/login');
  };

  const { initials, color } = avatarMeta(user?.name || 'User');
  const canViewRoles =
    user?.roleName === 'SUPER ADMIN' || user?.permissions?.roles?.includes('view');

  return (
    <div>
      <header className="et-header">
        <div className="et-header-left">
          <button
            type="button"
            className="et-mobile-toggle"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation"
          >
            <Menu size={19} />
          </button>

          <Link to="/dashboard" style={{ textDecoration: 'none' }}>
            <Logo size={32} />
          </Link>

          {user?.companyName && (
            <span className="et-company-pill">
              <Building2 size={13} color="#4154f1" />
              {user.companyName}
            </span>
          )}
        </div>

        <div className="et-header-right" ref={profileRef}>
          <button
            type="button"
            className={`et-prof-trigger${profileOpen ? ' open' : ''}`}
            onClick={() => setProfileOpen((v) => !v)}
            aria-expanded={profileOpen}
          >
            <span className="et-prof-avatar" style={{ background: color }}>
              {initials}
            </span>
            <span className="et-prof-meta">
              <span className="et-prof-name">{user?.name || 'User'}</span>
              <span className="et-prof-role">{user?.roleName || 'Member'}</span>
            </span>
            <ChevronDown size={14} color="#6b7591" />
          </button>

          {profileOpen && (
            <div className="et-prof-panel" role="menu">
              <div className="et-prof-panel-head">
                <div style={{ fontSize: 13, fontWeight: 700, color: '#1a2347' }}>{user?.name}</div>
                <div style={{ fontSize: 11, color: '#6b7591', marginTop: 2 }}>{user?.email}</div>
                {user?.employeeCode && (
                  <div style={{ fontSize: 10.5, color: '#9aa3b5', marginTop: 2 }}>
                    ID: {user.employeeCode}
                  </div>
                )}
              </div>

              <Link to="/account" className="et-prof-item" onClick={() => setProfileOpen(false)}>
                <User size={15} /> My Account
              </Link>
              <Link to="/employees" className="et-prof-item" onClick={() => setProfileOpen(false)}>
                <Users size={15} /> Employees
              </Link>
              {canViewRoles && (
                <Link to="/roles" className="et-prof-item" onClick={() => setProfileOpen(false)}>
                  <ShieldCheck size={15} /> Roles &amp; Permissions
                </Link>
              )}

              <hr className="et-prof-divider" />

              <button type="button" className="et-prof-item signout" onClick={handleLogout}>
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="et-workspace-body">
        <Sidebar
          pinned={pinned}
          onTogglePin={() => setPinned((v) => !v)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <main className="et-main-section" onClick={() => mobileOpen && setMobileOpen(false)}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
