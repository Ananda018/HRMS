import { useEffect, useRef, useState } from 'react';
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
  CalendarX2,
  BellRing,
  Shield,
  ChevronRight,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { fetchDashboardSummary } from '../../../features/dashboard/dashboardSlice';

const LEAVE_STATUS_META = {
  pending: { label: 'Pending', cls: 'pending' },
  approved: { label: 'Approved', cls: 'approved' },
  rejected: { label: 'Rejected', cls: 'rejected' },
  cancelled: { label: 'Cancelled', cls: 'cancelled' },
  withdraw_requested: { label: 'Withdrawal requested', cls: 'withdraw' },
  withdrawn: { label: 'Withdrawn', cls: 'cancelled' },
};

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
  const {
    stats,
    canApproveLeaves,
    pendingLeaveNotifications,
    latestLeave,
    reportingTo,
    upcomingWishes,
    recentTeam,
    loading,
    error,
  } = useSelector((state) => state.dashboard);

  const [floatCollapsed, setFloatCollapsed] = useState(false);
  const collapseTimerRef = useRef(null);

  useEffect(() => {
    dispatch(fetchDashboardSummary());
  }, [dispatch]);

  const pendingLeaveCount = Number(stats?.pendingLeaveApprovalsCount || 0);
  const showLeaveNotification = canApproveLeaves && pendingLeaveCount > 0;

  useEffect(() => {
    if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
    if (!showLeaveNotification) return undefined;
    setFloatCollapsed(false);
    collapseTimerRef.current = setTimeout(() => setFloatCollapsed(true), 4000);
    return () => {
      if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
    };
  }, [showLeaveNotification, pendingLeaveCount]);

  const managerAvatar = reportingTo ? avatarMeta(reportingTo.name) : null;
  const latestLeaveMeta = latestLeave
    ? LEAVE_STATUS_META[latestLeave.status] || { label: latestLeave.status || 'Unknown', cls: 'cancelled' }
    : null;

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

      {/* ── Pending Leave Approval Notification (EfforTrak home alert for approvers) ── */}
      {showLeaveNotification && (
        <div className="leave-notif-banner" role="status" aria-live="polite">
          <div className="leave-notif-banner__left">
            <span className="leave-notif-banner__icon">
              <BellRing size={18} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="leave-notif-banner__title">
                <span>Leave Approval Notification</span>
                <span className="leave-notif-banner__count">
                  {pendingLeaveCount} {pendingLeaveCount === 1 ? 'request' : 'requests'} pending
                </span>
              </div>
              {pendingLeaveNotifications.length > 0 && (
                <div className="leave-notif-banner__items">
                  {pendingLeaveNotifications.slice(0, 3).map((item) => (
                    <span key={item.id} className="leave-notif-banner__chip">
                      <strong>{item.employeeName}</strong>
                      <span>
                        · {item.leaveTypeName} ({item.startDate}
                        {item.endDate && item.endDate !== item.startDate ? ` – ${item.endDate}` : ''},{' '}
                        {item.totalDays}d)
                      </span>
                      {item.status === 'withdraw_requested' && <span>· Withdraw</span>}
                    </span>
                  ))}
                  {pendingLeaveCount > 3 && (
                    <span style={{ fontSize: 11, color: '#991b1b', fontWeight: 700, alignSelf: 'center' }}>
                      +{pendingLeaveCount - 3} more
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <Link to="/leaves?tab=requests" className="leave-notif-banner__cta">
            Review &amp; Decide <ChevronRight size={14} />
          </Link>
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

        <Link
          to={showLeaveNotification ? '/leaves?tab=requests' : '/leaves'}
          className="ds-stat-card"
        >
          <div
            className="ds-stat-icon"
            style={{
              background: showLeaveNotification ? '#fee2e2' : '#f3e8ff',
              color: showLeaveNotification ? '#dc2626' : '#7c3aed',
            }}
          >
            <CalendarOff size={19} />
          </div>
          <div>
            <div className="ds-stat-label">
              {canApproveLeaves ? 'Leave Approvals' : 'My Leaves'}
            </div>
            <div
              className="ds-stat-value"
              style={{ color: showLeaveNotification ? '#dc2626' : '#7c3aed' }}
            >
              {loading
                ? '—'
                : canApproveLeaves
                  ? pendingLeaveCount
                  : stats.myApprovedLeaves}
            </div>
            <div className="ds-stat-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
              {canApproveLeaves
                ? showLeaveNotification
                  ? 'Pending review'
                  : 'All caught up'
                : `${stats.myPendingLeaves || 0} pending`}{' '}
              <ChevronRight size={11} />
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

        {latestLeave ? (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 20px', minWidth: 0 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#202a49' }}>
                  {latestLeave.leaveTypeName}
                </div>
                <div style={{ fontSize: 10, color: '#8a95aa' }}>
                  Applied {latestLeave.createdAt ? String(latestLeave.createdAt).slice(0, 10) : 'recently'}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div>
                  <div style={{ fontSize: 9.5, color: '#929caf', fontWeight: 700, textTransform: 'uppercase' }}>
                    Leave dates
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#46516b' }}>
                    {latestLeave.startDate}
                    {latestLeave.endDate && latestLeave.endDate !== latestLeave.startDate
                      ? ` – ${latestLeave.endDate}`
                      : ''}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 9.5, color: '#929caf', fontWeight: 700, textTransform: 'uppercase' }}>
                    Duration
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#46516b' }}>
                    {latestLeave.totalDays} day{latestLeave.totalDays === 1 ? '' : 's'}
                  </div>
                </div>
              </div>
            </div>

            <Link
              to="/leaves"
              className={`my-leave-mini__status my-leave-mini__status--${latestLeaveMeta.cls}`}
            >
              {latestLeaveMeta.label}
            </Link>
          </>
        ) : (
          <>
            <span style={{ color: '#8a95aa', fontSize: 11.5, fontStyle: 'italic' }}>
              No leave applications yet.
            </span>

            <Link to="/leaves?tab=apply" className="my-leave-mini__status my-leave-mini__status--cancelled">
              Apply Leave
            </Link>
          </>
        )}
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
              { label: 'Leave Management (Types, Policies, Requests, Calendar)', done: true, to: '/leaves' },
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
      {/* ── Floating Pending Leave Notification Pill (from dashboard.php #leaveFloatBtn) ── */}
      {showLeaveNotification && (
        <div
          id="leaveFloatBtn"
          className={`pend-float-btn${floatCollapsed ? ' collapsed' : ''}`}
          title="Pending leave approvals"
          onMouseEnter={() => {
            if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
            setFloatCollapsed(false);
          }}
          onMouseLeave={() => {
            if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
            collapseTimerRef.current = setTimeout(() => setFloatCollapsed(true), 2000);
          }}
        >
          <Link className="pend-float-inner" to="/leaves?tab=requests">
            <span className="pend-float-icon">
              <CalendarX2 size={14} />
            </span>
            <span className="pend-float-label">
              {pendingLeaveCount} Leave{pendingLeaveCount > 1 ? 's' : ''} Pending
            </span>
          </Link>
          <span className="pend-float-badge">{pendingLeaveCount}</span>
        </div>
      )}
    </div>
  );
}
