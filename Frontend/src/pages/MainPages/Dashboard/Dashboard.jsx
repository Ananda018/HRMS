import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Users, CheckSquare, CalendarOff, ArrowRight } from 'lucide-react';

export function Dashboard() {
  const { user } = useSelector((state) => state.auth);

  const cards = [
    {
      title: 'Team & Reporting Hierarchy',
      description: 'Add employees, roles, and reporting managers before assigning tasks or approving leaves.',
      to: '/employees',
      cta: 'Manage Employees',
      icon: Users,
    },
    {
      title: 'Task Management',
      description: 'Daily task assignments, Kanban board, calendar, comments, and reviewer approvals.',
      to: '/tasks',
      cta: 'Open Tasks',
      icon: CheckSquare,
    },
    {
      title: 'Leave Management',
      description: 'Leave types, FY policies, half-day requests, manager approvals, and leave calendar.',
      to: '/leaves',
      cta: 'Open Leaves',
      icon: CalendarOff,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h1 className="page-title">Welcome, {user?.name}</h1>
        <p className="page-subtitle">
          {user?.companyName} &middot; Signed in as <strong>{user?.roleName}</strong>
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 16,
        }}
      >
        {cards.map(({ title, description, to, cta, icon: Icon }) => (
          <div key={to} className="card">
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: 'var(--primary-light)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={19} />
              </div>
              <h3 className="card-title">{title}</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{description}</p>
              <Link
                to={to}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontWeight: 600,
                  marginTop: 4,
                }}
              >
                {cta} <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
