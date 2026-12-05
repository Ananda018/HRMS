import { Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Sidebar } from '../components/Sidebar/Sidebar';

export function MainLayout() {
  const { user } = useSelector((state) => state.auth);

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="app-main">
        <header className="topbar">
          <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 14 }}>
            {user?.companyName || 'Workspace'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="badge badge-primary">{user?.roleName || 'USER'}</span>
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>
              {user?.email}
            </span>
          </div>
        </header>

        <main className="app-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
