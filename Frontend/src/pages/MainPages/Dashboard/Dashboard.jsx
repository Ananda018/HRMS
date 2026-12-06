import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Users,
  Building2,
  ShieldCheck,
  UserCheck,
  CheckSquare,
  CalendarOff,
  CalendarCheck2,
  Shield,
  ChevronRight,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { fetchDashboardSummary } from '../../../features/dashboard/dashboardSlice';

const AVATAR_COLORS = ['#4154f1', '#2eca6a', '#ff9800', '#e53935', '#00bcd4', '#9c27b0', '#059669'];

function avatarMeta(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  const initials = parts.slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'U';
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return {
    initials,
    color: AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length],
  };
}

export function Dashboard() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { stats, reportingTo, upcomingWishes, recentTeam, loading, error } = useSelector(
    (state) => state.dashboard
  );

  useEffect(() => {
    dispatch(fetchDashboardSummary());
  }, [dispatch]);

  const managerAvatar = reportingTo ? avatarMeta(reportingTo.name) : null;

  return (
    <div>
      {/* ── Page Heading Bar (from dashboard.php) ───────────────────────── */}
      <div className="et-pagetitle-bar">
        <div>
          <h1>Dashboard</h1>
          <div className="et-breadcrumb">
            <Link to="/dashboard">Home</Link>
            <span>/</span>
            <span style={{ color: '#51678f' }}>Dashboard.</span>
          </div>
        </div>

        <div className="et-heading-actions">
          <Link to="/employees" className="et-header-chip">
            <span
              className="et-chip-avatar"
              style={{ background: '#2eca6a18', border: '1px solid #2eca6a44', color: '#2eca6a' }}
            >
              <Shield size={14} />
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.25 }}>
              <span className="et-chip-label">Workspace &middot; Active</span>
              <span className="et-chip-value">
                {user?.companyName || 'Company'}
                <span style={{ color: '#6b7591', fontWeight: 600 }}>
                  {' '}
                  &middot; {stats.activeEmployees} active
                </span>
              </span>
            </div>
          </Link>

          {reportingTo && managerAvatar && (
            <div className="et-header-chip">
              <span
                className="et-chip-avatar"
                style={{ background: managerAvatar.color, color: '#ffffff' }}
              >
                {managerAvatar.initials}
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.25 }}>
                <span className="et-chip-label">Reporting To</span>
                <span className="et-chip-value">{reportingTo.name}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {/* ── Upcoming Wishes Card (from dashboard.php) ───────────────────── */}
      <div className="bdp-wrap">
        <div className="bdp-header">
          <span style={{ fontSize: 16 }}>🎉</span>
          <h6 className="bdp-header-title">Upcoming Wishes</h6>
          <span className="bdp-header-sub">Today &amp; next 7 days</span>
        </div>

        {upcomingWishes.length > 0 ? (
          <div className="bdp-list">
            {upcomingWishes.map((person) => {
              const av = avatarMeta(person.name);
              return (
                <div
                  key={person.key || person.id}
                  className="bdp-item"
                  title={`${person.name} — ${person.type} (${person.displayDate})`}
                >
                  <div className="bdp-avatar-wrap">
                    <div
                      className={`bdp-avatar-initials${person.isToday ? ' bdp-today-ring' : ''}`}
                      style={{ background: av.color }}
                    >
                      {av.initials}
                    </div>
                    <span
                      className="bdp-event-icon"
                      style={{
                        background: person.eventType === 'anniversary' ? '#4154f1' : '#f0a500',
                      }}
                    >
                      {person.icon || '🎉'}
                    </span>
                  </div>
                  <div className="bdp-name">{person.name}</div>
                  {person.isToday ? (
                    <div className="bdp-today-label">Today!</div>
                  ) : (
                    <div className="bdp-date">{person.displayDate}</div>
                  )}
                  <span className="bdp-type">{person.type}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            style={{
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              color: '#8a95aa',
              fontSize: 12,
            }}
          >
            <span>No birthdays or work anniversaries in the next 7 days.</span>
            <Link to="/account" style={{ fontSize: 12, fontWeight: 600 }}>
              Update your Date of Birth &rarr;
            </Link>
          </div>
        )}
      </div>

      {/* ── Summary Stat Cards Row (from dashboard.php) ─────────────────── */}
      <div className="ds-stat-row">
        <Link to="/employees" className="ds-stat-card">
          <div className="ds-stat-icon" style={{ background: '#ede9fe', color: '#7c3aed' }}>
            <Users size={19} />
          </div>
          <div>
            <div className="ds-stat-label">Total Employees</div>
            <div className="ds-stat-value">{loading ? '—' : stats.activeEmployees}</div>
            <div className="ds-stat-sub">All active employees</div>
          </div>
        </Link>

        <Link to="/employees" className="ds-stat-card">
          <div className="ds-stat-icon" style={{ background: '#d1fae5', color: '#059669' }}>
            <Building2 size={19} />
          </div>
          <div>
            <div className="ds-stat-label">Departments</div>
            <div className="ds-stat-value" style={{ color: '#059669' }}>
              {loading ? '—' : stats.departmentsCount}
            </div>
            <div className="ds-stat-sub">Active company groups</div>
          </div>
        </Link>

        <Link to="/roles" className="ds-stat-card">
          <div className="ds-stat-icon" style={{ background: '#eef2ff', color: '#4154f1' }}>
            <ShieldCheck size={19} />
          </div>
          <div>
            <div className="ds-stat-label">Roles</div>
            <div className="ds-stat-value" style={{ color: '#4154f1' }}>
              {loading ? '—' : stats.rolesCount}
            </div>
            <div className="ds-stat-sub">Permission profiles</div>
          </div>
        </Link>

        <Link to="/employees" className="ds-stat-card">
          <div className="ds-stat-icon" style={{ background: '#ffedd5', color: '#ea580c' }}>
            <UserCheck size={19} />
          </div>
          <div>
            <div className="ds-stat-label">Direct Reports</div>
            <div className="ds-stat-value" style={{ color: '#ea580c' }}>
              {loading ? '—' : stats.directReportsCount}
            </div>
            <div className="ds-stat-sub">Reporting to you</div>
          </div>
        </Link>

        <Link to="/tasks" className="ds-stat-card">
          <div className="ds-stat-icon" style={{ background: '#fef9c3', color: '#ca8a04' }}>
            <CheckSquare size={19} />
          </div>
          <div>
            <div className="ds-stat-label">Pending Tasks</div>
            <div className="ds-stat-value" style={{ color: '#ca8a04' }}>
              {loading ? '—' : stats.myPendingTasks}
            </div>
            <div className="ds-stat-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
              {stats.companyPendingTasks} team &middot; {stats.waitingApprovalTasks} approval <ChevronRight size={11} />
            </div>
          </div>
        </Link>

        <Link to="/leaves" className="ds-stat-card">
          <div className="ds-stat-icon" style={{ background: '#f3e8ff', color: '#7c3aed' }}>
            <CalendarOff size={19} />
          </div>
          <div>
            <div className="ds-stat-label">Leave Module</div>
            <div className="ds-stat-value" style={{ fontSize: 16, color: '#7c3aed' }}>
              Next Up
            </div>
            <div className="ds-stat-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
              Open Leaves <ChevronRight size={11} />
            </div>
          </div>
        </Link>
      </div>

      {/* ── My Latest Leave Mini Strip (from dashboard.php) ─────────────── */}
      <aside className="my-leave-mini" aria-label="My latest leave request status">
        <div className="my-leave-mini__title">
          <span className="my-leave-mini__title-icon">
            <CalendarCheck2 size={15} />
          </span>
          <span>My Latest Leave</span>
        </div>

        <span style={{ color: '#8a95aa', fontSize: 11.5, fontStyle: 'italic' }}>
          No leave applications yet. Leave Management is ready to wire next.
        </span>

        <Link to="/leaves" className="badge badge-neutral" style={{ textDecoration: 'none' }}>
          No request
        </Link>
      </aside>

      {/* ── Team Preview & Setup Progress (from dashboard.php insights) ─── */}
      <div className="et-insights-grid">
        <div className="et-panel-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: '#eef2ff',
                  color: '#4154f1',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Users size={15} />
              </span>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>Team Directory</div>
                <div style={{ fontSize: 10.5, color: '#94a3b8' }}>
                  Active members in {user?.companyName}
                </div>
              </div>
            </div>

            <Link to="/employees" style={{ fontSize: 11.5, fontWeight: 700 }}>
              Manage all &rarr;
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {recentTeam.length === 0 ? (
              <div style={{ color: '#94a3b8', fontSize: 12 }}>No active employees yet.</div>
            ) : (
              recentTeam.map((member) => {
                const av = avatarMeta(member.name);
                return (
                  <div key={member.id} className="et-team-row">
                    <span
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 8,
                        background: av.color,
                        color: '#ffffff',
                        fontSize: 11,
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {av.initials}
                    </span>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 700,
                          color: '#0f172a',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {member.name}
                        {member.employeeCode && (
                          <span style={{ color: '#94a3b8', fontWeight: 500 }}>
                            {' '}
                            &middot; {member.employeeCode}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 10.5, color: '#94a3b8' }}>
                        {member.departmentName || 'General'} &middot; {member.email}
                      </div>
                    </div>

                    <span className="badge badge-primary" style={{ fontSize: 10 }}>
                      {member.roleName}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="et-panel-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <span
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: '#ecfdf5',
                color: '#16a34a',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CheckCircle2 size={15} />
            </span>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>Module Rollout</div>
              <div style={{ fontSize: 10.5, color: '#94a3b8' }}>
                Core foundation &amp; upcoming modules
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              { label: 'Multi-tenant Auth & Company Onboarding', done: true, to: '/account' },
              { label: 'Employee Directory (Create, Edit, Delete & Managers)', done: true, to: '/employees' },
              { label: 'Custom Roles & Permission Matrix', done: true, to: '/roles' },
              { label: 'Task Management (Assign, Board, Calendar, Approvals)', done: true, to: '/tasks' },
              { label: 'Leave Management (Types, Policies, Requests, Calendar)', done: false, to: '/leaves' },
            ].map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="et-team-row"
                style={{ textDecoration: 'none', color: 'inherit' }}
              >
                {item.done ? (
                  <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0 }} />
                ) : (
                  <Circle size={16} color="#9aa3b5" style={{ flexShrink: 0 }} />
                )}
                <span style={{ flex: 1, fontSize: 12.5, fontWeight: 600, color: '#1a2347' }}>
                  {item.label}
                </span>
                <span className={`badge ${item.done ? 'badge-success' : 'badge-neutral'}`}>
                  {item.done ? 'Live' : 'Next'}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
