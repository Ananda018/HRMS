import { Outlet } from 'react-router-dom';
import { Logo } from '../components/Logo/Logo';
import { CheckCircle2 } from 'lucide-react';

export function AuthLayout() {
  return (
    <div className="auth-shell">
      <section className="auth-brand-panel">
        <Logo size={40} lightText />

        <div style={{ maxWidth: 440 }}>
          <span
            className="badge"
            style={{
              background: 'rgba(255,255,255,0.14)',
              color: '#ffffff',
              borderColor: 'rgba(255,255,255,0.22)',
              marginBottom: 16,
            }}
          >
            Multi-tenant SaaS HRMS
          </span>
          <h1 style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.2, margin: '0 0 14px' }}>
            Tasks &amp; Leave Management built for modern teams.
          </h1>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: 'rgba(255,255,255,0.82)', margin: '0 0 24px' }}>
            Organize daily task execution, manager approvals, leave balances, and team calendars in one
            clean workspace.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle2 size={17} color="#a5f3fc" />
              <span>Isolated company workspaces with role-based permissions</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle2 size={17} color="#a5f3fc" />
              <span>Reporting manager hierarchy for instant leave approvals</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle2 size={17} color="#a5f3fc" />
              <span>Daily task assignments, boards, and completion tracking</span>
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)' }}>
          KoraHR &copy; {new Date().getFullYear()}
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-card">
          <Outlet />
        </div>
      </section>
    </div>
  );
}
