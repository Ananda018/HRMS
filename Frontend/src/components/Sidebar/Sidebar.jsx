import { NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  CheckSquare,
  CalendarOff,
  UserCircle,
  LogOut,
} from 'lucide-react';
import { Logo } from '../Logo/Logo';
import { NAV_ITEMS } from '../../data/navigation';
import { logout } from '../../features/auth/authSlice';

const ICONS = {
  LayoutDashboard,
  Users,
  ShieldCheck,
  CheckSquare,
  CalendarOff,
  UserCircle,
};

export function Sidebar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  return (
    <aside className="sidebar">
      <div style={{ padding: '4px 8px' }}>
        <Logo size={34} />
      </div>

      <nav className="sidebar-nav">
        {NAV_ITEMS.filter((item) => {
          if (!item.permission) return true;
          if (user?.roleName === 'SUPER ADMIN') return true;
          const [mod, act] = item.permission;
          return Boolean(user?.permissions?.[mod]?.includes(act));
        }).map((item) => {
          const Icon = ICONS[item.icon];
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            >
              {Icon && <Icon size={17} />}
              <span style={{ flex: 1 }}>{item.label}</span>
              {item.badge && (
                <span className="badge badge-primary" style={{ fontSize: 10, padding: '2px 7px' }}>
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div
        style={{
          borderTop: '1px solid var(--border-light)',
          paddingTop: 14,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {user && (
          <div style={{ padding: '0 8px' }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
              {user.name}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
              {user.roleName} • {user.companyName}
            </div>
          </div>
        )}
        <button type="button" onClick={handleLogout} className="btn btn-outline" style={{ width: '100%' }}>
          <LogOut size={15} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
