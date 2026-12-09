import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Users,
  Building2,
  UserCheck,
  UserX,
  Clock,
  FolderKanban,
  Briefcase,
  CheckSquare,
  CalendarOff,
  CalendarCheck2,
  CalendarX2,
  CalendarDays,
  BellRing,
  Shield,
  ChevronRight,
  CheckCircle2,
  Activity,
  Monitor,
  Timer,
  AlertTriangle,
  X,
} from 'lucide-react';
import { fetchDashboardSummary } from '../../../features/dashboard/dashboardSlice';
import './dashboard.css';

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

function formatDurationHm(totalMinutes) {
  const mins = Math.max(0, Math.round(Number(totalMinutes || 0)));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function buildSmoothPath(points) {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function AttendanceTrendSvg({ days }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const chart = useMemo(() => {
    if (!Array.isArray(days) || days.length === 0) return null;
    const width = 560;
    const height = 190;
    const padLeft = 36;
    const padRight = 18;
    const padTop = 22;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const pts = days.map((d, i) => {
      const ratioX = days.length === 1 ? 0.5 : i / (days.length - 1);
      const pct = Math.max(0, Math.min(100, Number(d.pct || 0)));
      const x = Number((padLeft + ratioX * plotW).toFixed(1));
      const y = Number((padTop + plotH - (pct / 100) * plotH).toFixed(1));
      return { ...d, x, y, pct };
    });

    const linePath = buildSmoothPath(pts);
    const baselineY = padTop + plotH;
    const areaPath =
      pts.length > 0
        ? `${linePath} L ${pts[pts.length - 1].x} ${baselineY} L ${pts[0].x} ${baselineY} Z`
        : '';

    return { width, height, padLeft, padTop, plotH, baselineY, pts, linePath, areaPath };
  }, [days]);

  if (!chart) {
    return (
      <div className="off-empty" style={{ padding: '32px 12px' }}>
        <Activity size={24} color="#94a3b8" />
        <span style={{ fontSize: 12 }}>No workday attendance data yet</span>
      </div>
    );
  }

  const activePoint = hoveredIdx !== null ? chart.pts[hoveredIdx] : null;

  return (
    <div style={{ position: 'relative' }}>
      <svg
        viewBox={`0 0 ${chart.width} ${chart.height}`}
        style={{ width: '100%', height: 195, display: 'block', overflow: 'visible' }}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id="dsAtrendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 50, 100].map((tick) => {
          const y = chart.padTop + chart.plotH - (tick / 100) * chart.plotH;
          return (
            <g key={tick}>
              <line
                x1={chart.padLeft}
                y1={y}
                x2={chart.width - 14}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="3 3"
              />
              <text
                x={chart.padLeft - 8}
                y={y + 3}
                textAnchor="end"
                fontSize="10"
                fill="#94a3b8"
                fontWeight="600"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {chart.areaPath && <path d={chart.areaPath} fill="url(#dsAtrendFill)" />}
        {chart.linePath && (
          <path
            d={chart.linePath}
            fill="none"
            stroke="#10b981"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        )}

        {chart.pts.map((pt, idx) => {
          const isHover = hoveredIdx === idx;
          return (
            <g
              key={pt.date}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoveredIdx(idx)}
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHover ? 6 : 4.2}
                fill={isHover ? '#059669' : '#10b981'}
                stroke="#ffffff"
                strokeWidth="2"
              />
              <text
                x={pt.x}
                y={pt.y - 10}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#047857"
              >
                {pt.pct}%
              </text>
              <text
                x={pt.x}
                y={chart.height - 6}
                textAnchor="middle"
                fontSize="10"
                fontWeight="600"
                fill="#64748b"
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>

      {activePoint && (
        <div
          style={{
            marginTop: 6,
            padding: '6px 10px',
            borderRadius: 8,
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            fontSize: 11.5,
            color: '#1e293b',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>
            <strong>{activePoint.dayShort}</strong> ({activePoint.label})
          </span>
          <span style={{ fontWeight: 700, color: '#059669' }}>
            {activePoint.present} / {activePoint.total} present ({activePoint.pct}%)
          </span>
        </div>
      )}
    </div>
  );
}

const OFF_REASON_STYLE = {
  Leave: { bg: '#fff3e0', color: '#e65100' },
  'Week Off': { bg: '#e8eef5', color: '#475569' },
  Absent: { bg: '#fee2e2', color: '#dc2626' },
  Holiday: { bg: '#fef3c7', color: '#b45309' },
};

const PRIORITY_STYLE = {
  3: { label: 'High', bg: '#fee2e2', color: '#dc2626' },
  2: { label: 'Medium', bg: '#fef3c7', color: '#b45309' },
  1: { label: 'Low', bg: '#e2e8f0', color: '#475569' },
};

export function Dashboard() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const {
    permissions,
    stats,
    canApproveLeaves,
    pendingLeaveNotifications,
    latestLeave,
    reportingTo,
    upcomingWishes,
    upcomingHolidays,
    myTodayAttendance,
    attendanceTrend,
    offToday,
    attendanceModalLists,
    activityInsight,
    taskBuckets,
    recentTeam,
    loading,
    error,
  } = useSelector((state) => state.dashboard);

  const [floatCollapsed, setFloatCollapsed] = useState(false);
  const [attModalType, setAttModalType] = useState(null); // 'present' | 'late' | 'absent' | null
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

  const punchChipMeta = useMemo(() => {
    if (!myTodayAttendance) return null;
    if (myTodayAttendance.status === 'completed') {
      return {
        label: 'Punched Out',
        value: `${myTodayAttendance.punchInTime} – ${myTodayAttendance.punchOutTime}`,
        bg: '#ecfdf5',
        border: '#bbf7d0',
        color: '#059669',
      };
    }
    if (myTodayAttendance.status === 'punched_in') {
      return {
        label: myTodayAttendance.isLate ? 'Punched In (Late)' : 'Punched In',
        value: `Since ${myTodayAttendance.punchInTime}`,
        bg: '#eef2ff',
        border: '#c7d2fe',
        color: '#4154f1',
      };
    }
    return {
      label: 'Today Punch',
      value: 'Not Punched In',
      bg: '#fff7ed',
      border: '#fed7aa',
      color: '#ea580c',
    };
  }, [myTodayAttendance]);

  const attModalData = useMemo(() => {
    if (!attModalType || !attendanceModalLists) return null;
    if (attModalType === 'present') {
      return { title: 'Present Today', color: '#059669', items: attendanceModalLists.present || [] };
    }
    if (attModalType === 'late') {
      return { title: 'Late Arrivals Today', color: '#ea580c', items: attendanceModalLists.late || [] };
    }
    if (attModalType === 'absent') {
      return { title: 'Absent Today', color: '#dc2626', items: attendanceModalLists.absent || [] };
    }
    return null;
  }, [attModalType, attendanceModalLists]);

  const canTeamAtt = Boolean(permissions?.canViewAttendanceTeam);

  return (
    <div>
      {/* ── Page Heading Bar (EfforTrak-matched header & status chips) ────── */}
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
          {punchChipMeta && (
            <Link to="/attendance/my" className="et-header-chip" title="Open My Attendance">
              <span
                className="et-chip-avatar"
                style={{
                  background: punchChipMeta.bg,
                  border: `1px solid ${punchChipMeta.border}`,
                  color: punchChipMeta.color,
                }}
              >
                <Clock size={14} />
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.25 }}>
                <span className="et-chip-label">{punchChipMeta.label}</span>
                <span className="et-chip-value" style={{ color: punchChipMeta.color }}>
                  {punchChipMeta.value}
                </span>
              </div>
            </Link>
          )}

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
                <span className="et-chip-value">
                  {reportingTo.name}
                  <span style={{ fontWeight: 500, color: '#6b7591', fontSize: 11 }}>
                    {' '}
                    ({reportingTo.roleName})
                  </span>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ marginBottom: 14 }}>
          {error}
        </div>
      )}

      {/* ── Pending Leave Approval Notification Banner ───────────────────── */}
      {showLeaveNotification && (
        <div className="leave-notif-banner">
          <div className="leave-notif-banner__left">
            <span className="leave-notif-banner__icon">
              <BellRing size={17} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div className="leave-notif-banner__title">
                Pending Leave Approvals
                <span className="leave-notif-banner__count">
                  {pendingLeaveCount} request{pendingLeaveCount === 1 ? '' : 's'}
                </span>
              </div>
              <div className="leave-notif-banner__items">
                {pendingLeaveNotifications.map((item) => (
                  <span key={item.id} className="leave-notif-banner__chip">
                    <strong>{item.employeeName}</strong> &middot; {item.leaveTypeName} ({item.startDate})
                  </span>
                ))}
              </div>
            </div>
          </div>
          <Link to="/leaves?tab=approvals" className="leave-notif-banner__cta">
            Review Requests <ChevronRight size={14} />
          </Link>
        </div>
      )}

      {/* ── Top Row: Upcoming Wishes + Upcoming Holidays (EfforTrak parity) */}
      <div className={`ds-top-row ${upcomingWishes.length === 0 ? 'single' : ''}`}>
        {upcomingWishes.length > 0 && (
          <div className="bdp-wrap" style={{ marginBottom: 0 }}>
            <div className="bdp-header">
              <span style={{ fontSize: 16 }}>&#x1F381;</span>
              <h6 className="bdp-header-title">Upcoming Wishes</h6>
              <span className="bdp-header-sub">Today &amp; next 7 days</span>
            </div>
            <div className="bdp-list">
              {upcomingWishes.map((w) => {
                const av = avatarMeta(w.name);
                return (
                  <div key={w.key || `${w.eventType}-${w.id}`} className="bdp-item">
                    <div className="bdp-avatar-wrap">
                      <div
                        className={`bdp-avatar-initials ${w.isToday ? 'bdp-today-ring' : ''}`}
                        style={{ background: av.color }}
                      >
                        {av.initials}
                      </div>
                      <span className="bdp-event-icon">{w.icon || (w.eventType === 'birthday' ? '🎂' : '🎉')}</span>
                    </div>
                    <div className="bdp-name" title={w.name}>
                      {w.name}
                    </div>
                    {w.isToday ? (
                      <div className="bdp-today-label">Today!</div>
                    ) : (
                      <div className="bdp-date">{w.displayDate}</div>
                    )}
                    <div className="bdp-type" title={w.type}>
                      {w.type}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="hol-card">
          <div className="hol-head">
            <div className="hol-head-left">
              <span className="hol-icon-box">
                <CalendarDays size={15} />
              </span>
              <h6 className="hol-title">Upcoming Holidays</h6>
            </div>
            <Link to="/leaves" className="hol-view-link">
              View all →
            </Link>
          </div>
          {upcomingHolidays && upcomingHolidays.length > 0 ? (
            <ul className="hol-list">
              {upcomingHolidays.map((h) => (
                <li key={h.id} className="hol-item">
                  <div
                    className="hol-day-box"
                    style={{ background: h.bgColor || '#fef3c7', color: h.textColor || '#92400e' }}
                  >
                    <span className="hol-day-num">{h.dayNum}</span>
                    <span className="hol-day-mon">{h.monthShort}</span>
                  </div>
                  <span className="hol-name" title={h.title}>
                    {h.title}
                  </span>
                  <span
                    className="hol-badge"
                    style={{ background: h.bgColor || '#fef3c7', color: h.textColor || '#92400e' }}
                  >
                    {h.weekdayShort}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="hol-empty">
              <CalendarDays size={22} color="#cbd5e1" />
              <span>No upcoming holidays scheduled</span>
            </div>
          )}
        </div>
      </div>

      {/* ── KPI Stat Cards Row (EfforTrak ds-stat-row) ───────────────────── */}
      <div className="ds-stat-row">
        <Link to="/employees" className="ds-stat-card">
          <div className="ds-stat-icon" style={{ background: '#ede9fe', color: '#7c3aed' }}>
            <Users size={20} />
          </div>
          <div>
            <div className="ds-stat-label">Total Employees</div>
            <div className="ds-stat-value">{loading ? '—' : stats.activeEmployees}</div>
            <div className="ds-stat-sub">
              {stats.inactiveEmployees > 0
                ? `${stats.inactiveEmployees} inactive`
                : 'All active employees'}
            </div>
          </div>
        </Link>

        {canTeamAtt && (
          <div
            className="ds-stat-card"
            role="button"
            tabIndex={0}
            style={{ cursor: 'pointer' }}
            title="Click to see who is present today"
            onClick={() => setAttModalType('present')}
            onKeyDown={(e) => e.key === 'Enter' && setAttModalType('present')}
          >
            <div className="ds-stat-icon" style={{ background: '#d1fae5', color: '#059669' }}>
              <UserCheck size={20} />
            </div>
            <div>
              <div className="ds-stat-label">Present</div>
              <div className="ds-stat-value" style={{ color: '#059669' }}>
                {loading ? '—' : stats.presentToday}
              </div>
              <div className="ds-stat-sub">Today &rsaquo;</div>
            </div>
          </div>
        )}

        {canTeamAtt && (
          <div
            className="ds-stat-card"
            role="button"
            tabIndex={0}
            style={{ cursor: 'pointer' }}
            title="Click to see late arrivals beyond shift grace period"
            onClick={() => setAttModalType('late')}
            onKeyDown={(e) => e.key === 'Enter' && setAttModalType('late')}
          >
            <div className="ds-stat-icon" style={{ background: '#ffedd5', color: '#ea580c' }}>
              <Clock size={20} />
            </div>
            <div>
              <div className="ds-stat-label">Late Today</div>
              <div className="ds-stat-value" style={{ color: '#ea580c' }}>
                {loading ? '—' : stats.lateToday}
              </div>
              <div className="ds-stat-sub">Shift threshold &rsaquo;</div>
            </div>
          </div>
        )}

        {canTeamAtt && (
          <div
            className="ds-stat-card"
            role="button"
            tabIndex={0}
            style={{ cursor: 'pointer' }}
            title="Click to see absent employees today"
            onClick={() => setAttModalType('absent')}
            onKeyDown={(e) => e.key === 'Enter' && setAttModalType('absent')}
          >
            <div className="ds-stat-icon" style={{ background: '#fee2e2', color: '#dc2626' }}>
              <UserX size={20} />
            </div>
            <div>
              <div className="ds-stat-label">Absent</div>
              <div className="ds-stat-value" style={{ color: '#dc2626' }}>
                {loading ? '—' : stats.absentToday}
              </div>
              <div className="ds-stat-sub">Today &rsaquo;</div>
            </div>
          </div>
        )}

        {permissions?.canViewProjects !== false && (
          <Link to="/projects" className="ds-stat-card">
            <div className="ds-stat-icon" style={{ background: '#eef2ff', color: '#4154f1' }}>
              <FolderKanban size={20} />
            </div>
            <div>
              <div className="ds-stat-label">Active Projects</div>
              <div className="ds-stat-value" style={{ color: '#4154f1' }}>
                {loading ? '—' : stats.activeProjects}
              </div>
              <div className="ds-stat-sub">
                {stats.billableProjects} Billable &middot; {stats.nonBillableProjects} Non-bill
              </div>
            </div>
          </Link>
        )}

        {permissions?.canViewClients !== false && (
          <Link to="/clients" className="ds-stat-card">
            <div className="ds-stat-icon" style={{ background: '#e0f2fe', color: '#0284c7' }}>
              <Briefcase size={20} />
            </div>
            <div>
              <div className="ds-stat-label">Clients</div>
              <div className="ds-stat-value" style={{ color: '#0284c7' }}>
                {loading ? '—' : stats.activeClients}
              </div>
              <div className="ds-stat-sub">Active client accounts</div>
            </div>
          </Link>
        )}

        <Link to="/departments" className="ds-stat-card">
          <div className="ds-stat-icon" style={{ background: '#e0f7fa', color: '#00838f' }}>
            <Building2 size={20} />
          </div>
          <div>
            <div className="ds-stat-label">Departments</div>
            <div className="ds-stat-value">{loading ? '—' : stats.departmentsCount}</div>
            <div className="ds-stat-sub">{stats.rolesCount} active roles</div>
          </div>
        </Link>

        <Link to="/tasks" className="ds-stat-card">
          <div className="ds-stat-icon" style={{ background: '#fff8e1', color: '#e65100' }}>
            <CheckSquare size={20} />
          </div>
          <div>
            <div className="ds-stat-label">Pending Tasks</div>
            <div className="ds-stat-value">
              {loading
                ? '—'
                : permissions?.canViewAllTasks
                  ? stats.companyPendingTasks
                  : stats.myPendingTasks}
            </div>
            <div className="ds-stat-sub">
              {stats.waitingApprovalTasks > 0
                ? `${stats.waitingApprovalTasks} waiting approval`
                : 'Assigned active tasks'}
            </div>
          </div>
        </Link>

        <Link
          to={canApproveLeaves ? '/leaves?tab=approvals' : '/leaves'}
          className="ds-stat-card"
        >
          <div
            className="ds-stat-icon"
            style={{
              background: canApproveLeaves ? '#fee2e2' : '#ecfdf5',
              color: canApproveLeaves ? '#dc2626' : '#059669',
            }}
          >
            {canApproveLeaves ? <CalendarOff size={20} /> : <CalendarCheck2 size={20} />}
          </div>
          <div>
            <div className="ds-stat-label">
              {canApproveLeaves ? 'Leave Approvals' : 'My Leaves'}
            </div>
            <div className="ds-stat-value">
              {loading
                ? '—'
                : canApproveLeaves
                  ? stats.pendingLeaveApprovalsCount
                  : stats.myApprovedLeaves}
            </div>
            <div className="ds-stat-sub">
              {canApproveLeaves
                ? `${stats.myPendingLeaves} my pending`
                : `${stats.myPendingLeaves} pending requests`}
            </div>
          </div>
        </Link>
      </div>

      {/* ── My Latest Leave Mini Strip ───────────────────────────────────── */}
      <div className="my-leave-mini">
        <div className="my-leave-mini__title">
          <span className="my-leave-mini__title-icon">
            {latestLeave?.status === 'rejected' ? (
              <CalendarX2 size={15} />
            ) : (
              <CalendarCheck2 size={15} />
            )}
          </span>
          <span>My Latest Leave</span>
        </div>

        <div style={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {latestLeave && latestLeaveMeta ? (
            <>
              <span style={{ fontWeight: 700, color: '#1a2347' }}>{latestLeave.leaveTypeName}</span>
              <span className={`status-pill ${latestLeaveMeta.cls}`}>{latestLeaveMeta.label}</span>
              <span style={{ fontSize: 12, color: '#6b7591' }}>
                {latestLeave.startDate === latestLeave.endDate
                  ? latestLeave.startDate
                  : `${latestLeave.startDate} to ${latestLeave.endDate}`}{' '}
                &middot; {latestLeave.totalDays} day{latestLeave.totalDays === 1 ? '' : 's'}
              </span>
            </>
          ) : (
            <span style={{ fontSize: 12.5, color: '#9aa3b5' }}>
              No leave requests applied yet.
            </span>
          )}
        </div>

        <Link
          to="/leaves"
          style={{ fontSize: 12, fontWeight: 700, color: '#4154f1', whiteSpace: 'nowrap' }}
        >
          View all leaves &rarr;
        </Link>
      </div>

      {/* ── 2-Column Insights: 7-Day Attendance Trend + Off Today ────────── */}
      <div className={`ds-insights-row ${!offToday ? 'single' : ''}`}>
        <div className="ds-insight-card">
          <div className="ds-insight-head">
            <div>
              <h5 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#012970' }}>
                7-Day Attendance Trend
              </h5>
              <span style={{ fontSize: 11.5, color: '#94a3b8' }}>Last 7 workdays</span>
            </div>
            <div className="ds-avg-pill">
              <div className="ds-avg-pill-label">7-DAY AVG</div>
              <div className="ds-avg-pill-val">{attendanceTrend?.avgPct ?? 0}%</div>
            </div>
          </div>
          <AttendanceTrendSvg days={attendanceTrend?.days || []} />
        </div>

        {offToday && (
          <div className="ds-insight-card">
            <div className="ds-insight-head" style={{ flexWrap: 'wrap' }}>
              <div>
                <h5 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#012970' }}>
                  Off Today
                </h5>
                <span style={{ fontSize: 11.5, color: '#94a3b8' }}>
                  {offToday.summary?.total || 0} employee
                  {offToday.summary?.total === 1 ? '' : 's'} away
                </span>
              </div>
              <div className="off-badges">
                {offToday.summary?.leave > 0 && (
                  <span className="off-badge-chip" style={{ background: '#fff3e0', color: '#e65100' }}>
                    {offToday.summary.leave} Leave
                  </span>
                )}
                {offToday.summary?.weekOff > 0 && (
                  <span className="off-badge-chip" style={{ background: '#e8eef5', color: '#475569' }}>
                    {offToday.summary.weekOff} WO
                  </span>
                )}
                {offToday.summary?.absent > 0 && (
                  <span className="off-badge-chip" style={{ background: '#fee2e2', color: '#dc2626' }}>
                    {offToday.summary.absent} Absent
                  </span>
                )}
              </div>
            </div>

            {offToday.isCompanyHoliday && (
              <div
                style={{
                  marginBottom: 10,
                  padding: '8px 12px',
                  borderRadius: 9,
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#b45309',
                }}
              >
                Company Holiday today: {offToday.holidayTitle}
              </div>
            )}

            {offToday.items && offToday.items.length > 0 ? (
              <div className="off-list">
                {offToday.items.map((emp) => {
                  const av = avatarMeta(emp.name);
                  const pill = OFF_REASON_STYLE[emp.reason] || OFF_REASON_STYLE.Absent;
                  return (
                    <div key={`${emp.reason}-${emp.id}`} className="off-item">
                      <span
                        className="et-chip-avatar"
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 8,
                          background: av.color,
                          color: '#fff',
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
                          {emp.name}
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                          {emp.employeeCode || '—'}
                          {emp.departmentName ? ` · ${emp.departmentName}` : ''}
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '2px 9px',
                          borderRadius: 999,
                          background: pill.bg,
                          color: pill.color,
                          flexShrink: 0,
                        }}
                      >
                        {emp.reason}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="off-empty">
                <CheckCircle2 size={28} color="#10b981" />
                <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>
                  Everyone is present today!
                </div>
                <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                  Full active team attendance recorded
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Activity Insight Card (Screenshot & Engagement telemetry) ─────── */}
      {activityInsight && (
        <div className="ai-card">
          <div className="ds-insight-head" style={{ flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                className="ds-stat-icon"
                style={{ width: 36, height: 36, background: '#eef2ff', color: '#4154f1' }}
              >
                <Monitor size={18} />
              </span>
              <div>
                <h5 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#012970' }}>
                  {activityInsight.scope === 'team' ? 'Team Activity Insight' : 'My Activity Insight'}
                </h5>
                <span style={{ fontSize: 11.5, color: '#94a3b8' }}>
                  Desktop screenshot activity &amp; keyboard/mouse engagement today ({activityInsight.date})
                </span>
              </div>
            </div>
            <Link
              to={activityInsight.scope === 'team' ? '/screenshots/report' : '/screenshots/my'}
              style={{ fontSize: 12, fontWeight: 700, color: '#4154f1' }}
            >
              Open Screenshot Report &rarr;
            </Link>
          </div>

          <div className="ai-metrics-row">
            <div className="ai-metric-box">
              <div className="ai-metric-label">Active Rate</div>
              <div
                className="ai-metric-value"
                style={{
                  color:
                    activityInsight.activePercent >= 75
                      ? '#059669'
                      : activityInsight.activePercent >= 45
                        ? '#d97706'
                        : '#64748b',
                }}
              >
                {activityInsight.activePercent}%
              </div>
            </div>
            <div className="ai-metric-box">
              <div className="ai-metric-label">Active / Idle</div>
              <div className="ai-metric-value">
                <span style={{ color: '#059669' }}>{activityInsight.activeScreenshots}</span>
                <span style={{ fontSize: 13, color: '#94a3b8', fontWeight: 600 }}>
                  {' '}
                  / {activityInsight.idleScreenshots}
                </span>
              </div>
            </div>
            {activityInsight.scope === 'team' && (
              <div className="ai-metric-box">
                <div className="ai-metric-label">Monitored Users</div>
                <div className="ai-metric-value">{activityInsight.activeUsersCount}</div>
              </div>
            )}
            <div className="ai-metric-box">
              <div className="ai-metric-label">Tracked Duration</div>
              <div className="ai-metric-value">
                {formatDurationHm(Math.round((activityInsight.totalDurationSeconds || 0) / 60))}
              </div>
            </div>
            <div className="ai-metric-box">
              <div className="ai-metric-label">Keys &amp; Clicks</div>
              <div className="ai-metric-value">
                {(Number(activityInsight.totalKeys || 0) + Number(activityInsight.totalClicks || 0)).toLocaleString()}
              </div>
            </div>
          </div>

          <div className="ai-apps-grid">
            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#64748b',
                  marginBottom: 8,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                Most Time Open
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {activityInsight.topAppsByTime?.length > 0 ? (
                  activityInsight.topAppsByTime.map((a) => (
                    <div key={`time-${a.appName}`} className="ai-app-row">
                      <span className="ai-app-name">{a.appName}</span>
                      <span className="ai-app-badge">{a.durationLabel}</span>
                    </div>
                  ))
                ) : (
                  <div style={{ fontSize: 11.5, color: '#94a3b8', padding: '6px 2px' }}>
                    No desktop app usage captured yet today
                  </div>
                )}
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#64748b',
                  marginBottom: 8,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                Most Real Engagement
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {activityInsight.topAppsByEngagement?.length > 0 ? (
                  activityInsight.topAppsByEngagement.map((a) => (
                    <div key={`eng-${a.appName}`} className="ai-app-row">
                      <span className="ai-app-name">{a.appName}</span>
                      <span className="ai-app-badge">{a.inputPerMin}/min</span>
                    </div>
                  ))
                ) : (
                  <div style={{ fontSize: 11.5, color: '#94a3b8', padding: '6px 2px' }}>
                    No engagement data yet today
                  </div>
                )}
              </div>
            </div>
          </div>

          {activityInsight.flaggedUsers?.length > 0 && (
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid #f1f5f9' }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#64748b',
                  marginBottom: 8,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <AlertTriangle size={12} color="#dc2626" /> Needs Review (High Idle Today)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
                {activityInsight.flaggedUsers.map((u) => (
                  <Link
                    key={u.id}
                    to={`/screenshots/user/${u.id}`}
                    className="ai-app-row"
                    style={{ textDecoration: 'none' }}
                  >
                    <span className="ai-app-name">
                      {u.name} {u.employeeCode ? `(${u.employeeCode})` : ''}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        background: '#fee2e2',
                        color: '#dc2626',
                        padding: '2px 8px',
                        borderRadius: 20,
                      }}
                    >
                      {u.idlePercent}% idle
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── My Tasks & Effort Snapshot (EfforTrak 3-column task strip) ────── */}
      <div className="ds-tm-card">
        <div className="ds-tm-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Timer size={18} color="#4154f1" />
            <div>
              <h5 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#012970' }}>
                My Tasks &amp; Logged Efforts
              </h5>
              <span style={{ fontSize: 11.5, color: '#64748b' }}>
                My Effort Today: <strong>{formatDurationHm(stats.myEffortTodayMins)}</strong>
                {' · '}Month: <strong>{formatDurationHm(stats.myEffortMonthMins)}</strong>
                {permissions?.canViewAllTasks && (
                  <>
                    {' · '}Team Month:{' '}
                    <strong>{formatDurationHm(stats.companyEffortMonthMins)}</strong>
                  </>
                )}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Link to="/efforts" className="btn btn-sm" style={{ background: '#eef2ff', color: '#4154f1' }}>
              Effort History
            </Link>
            <Link to="/tasks" className="btn btn-sm btn-primary">
              Open Tasks &rarr;
            </Link>
          </div>
        </div>

        <div className="ds-tm-columns">
          {[
            { key: 'yesterday', title: 'Overdue / Previous', cls: 'yesterday', items: taskBuckets?.yesterday || [] },
            { key: 'today', title: 'Today', cls: 'today', items: taskBuckets?.today || [] },
            { key: 'upcoming', title: 'Upcoming', cls: 'upcoming', items: taskBuckets?.upcoming || [] },
          ].map((col) => (
            <div key={col.key} className="ds-tm-col">
              <div className={`ds-tm-col-head ${col.cls}`}>
                <span style={{ fontSize: 12.5, fontWeight: 700 }}>{col.title}</span>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    background: 'rgba(255,255,255,0.2)',
                    padding: '1px 8px',
                    borderRadius: 999,
                  }}
                >
                  {col.items.length}
                </span>
              </div>
              <div className="ds-tm-col-body">
                {col.items.length === 0 ? (
                  <div style={{ fontSize: 11.5, color: '#94a3b8', padding: '14px 6px', textAlign: 'center' }}>
                    No tasks here
                  </div>
                ) : (
                  col.items.map((t) => {
                    const pr = PRIORITY_STYLE[t.priority] || PRIORITY_STYLE[2];
                    return (
                      <div key={t.id} className="ds-tm-task">
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: '#1a2347', marginBottom: 4 }}>
                          {t.title}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 6,
                            fontSize: 10.5,
                            color: '#64748b',
                          }}
                        >
                          <span
                            style={{
                              background: pr.bg,
                              color: pr.color,
                              padding: '1px 7px',
                              borderRadius: 999,
                              fontWeight: 700,
                            }}
                          >
                            {pr.label}
                          </span>
                          <span>Due: {t.dueDate}</span>
                          {t.estimateMinutes > 0 && <span>Est: {formatDurationHm(t.estimateMinutes)}</span>}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Bottom Grid: Team Directory + Live Module Rollout ───────────── */}
      <div className="et-insights-grid">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Team Directory</h2>
            <Link to="/employees" style={{ fontSize: 12, fontWeight: 600 }}>
              View all &rarr;
            </Link>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {recentTeam.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
                No team members added yet.
              </div>
            ) : (
              <table className="et-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Role</th>
                    <th>Department</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTeam.map((member) => {
                    const av = avatarMeta(member.name);
                    return (
                      <tr key={member.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span
                              className="et-chip-avatar"
                              style={{ background: av.color, color: '#fff', width: 32, height: 32 }}
                            >
                              {av.initials}
                            </span>
                            <div>
                              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                {member.name}
                              </div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                                {member.employeeCode || member.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>{member.roleName}</td>
                        <td>{member.departmentName || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Module Rollout Status</h2>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { name: 'Auth, Companies & Multi-Tenant RBAC', done: true },
                { name: 'Employees, Departments & Permissions', done: true },
                { name: 'Projects, Clients & Project Task Board', done: true },
                { name: 'Tasks & Effort History Tracking', done: true },
                { name: 'Leave Management, Balances & Holidays', done: true },
                { name: 'Attendance, Multi-Shift & Week-off Policies', done: true },
                { name: 'Screenshot Monitoring & Desktop Tracker', done: true },
              ].map((m) => (
                <div
                  key={m.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    borderRadius: 10,
                    background: '#f8fafc',
                    border: '1px solid #eef0f6',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <CheckCircle2 size={17} color="#059669" />
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{m.name}</span>
                  </div>
                  <span className="et-badge et-badge-green">Live</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Present / Late / Absent Employees Modal ──────────────────────── */}
      {attModalData && (
        <div
          className="ds-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setAttModalType(null)}
        >
          <div className="ds-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ds-modal-head">
              <div>
                <h5 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: attModalData.color }}>
                  {attModalData.title} ({attModalData.items.length})
                </h5>
                <span style={{ fontSize: 11.5, color: '#64748b' }}>
                  Live status for {myTodayAttendance?.punchDate || 'today'}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setAttModalType(null)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="ds-modal-body">
              {attModalData.items.length === 0 ? (
                <div style={{ padding: '24px 8px', textAlign: 'center', color: '#94a3b8', fontSize: 12.5 }}>
                  No employees in this category today.
                </div>
              ) : (
                attModalData.items.map((emp) => {
                  const av = avatarMeta(emp.name);
                  return (
                    <div key={emp.id} className="off-item">
                      <span
                        className="et-chip-avatar"
                        style={{ width: 32, height: 32, borderRadius: 8, background: av.color, color: '#fff' }}
                      >
                        {av.initials}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                          {emp.name}
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                          {emp.employeeCode || '—'}
                          {emp.departmentName ? ` · ${emp.departmentName}` : ''}
                          {emp.workMode ? ` · ${emp.workMode}` : ''}
                        </div>
                      </div>
                      {emp.punchInTime ? (
                        <div style={{ textAlign: 'right', fontSize: 11.5 }}>
                          <div style={{ fontWeight: 700, color: emp.isLate ? '#ea580c' : '#059669' }}>
                            In: {emp.punchInTime}
                          </div>
                          {emp.punchOutTime && (
                            <div style={{ color: '#64748b' }}>Out: {emp.punchOutTime}</div>
                          )}
                        </div>
                      ) : (
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: '#fee2e2',
                            color: '#dc2626',
                          }}
                        >
                          Absent
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Floating Pending Leave Approval Pill (from dashboard.php) ────── */}
      {showLeaveNotification && (
        <div
          className={`pend-float-btn ${floatCollapsed ? 'collapsed' : ''}`}
          onMouseEnter={() => {
            if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
            setFloatCollapsed(false);
          }}
          onMouseLeave={() => {
            collapseTimerRef.current = setTimeout(() => setFloatCollapsed(true), 2500);
          }}
        >
          <Link
            to="/leaves?tab=approvals"
            className="pend-float-inner"
            title={`${pendingLeaveCount} pending leave request${
              pendingLeaveCount === 1 ? '' : 's'
            } waiting for your approval`}
          >
            <span className="pend-float-icon">
              <BellRing size={13} />
            </span>
            <span className="pend-float-label">
              {pendingLeaveCount} Pending Leave{pendingLeaveCount === 1 ? '' : 's'}
            </span>
          </Link>
          <span className="pend-float-badge">{pendingLeaveCount}</span>
        </div>
      )}
    </div>
  );
}
