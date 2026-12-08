import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  PieChart,
  XCircle,
} from 'lucide-react';
import { attendanceService } from '../../../services/attendanceService';
import { AttendanceDayModal } from './AttendanceDayModal';
import './attendance.css';

const STATUS_META = {
  P: { label: 'Present', color: '#39A835', soft: '#eef8ef' },
  HD: { label: 'Half Day', color: '#E4AA39', soft: '#fff8e9' },
  LATE: { label: 'Late', color: '#1E81B0', soft: '#eef8fc' },
  A: { label: 'Absent', color: '#F41F22', soft: '#fff1f1' },
  PL: { label: 'Leave', color: '#8B5CF6', soft: '#f5f1ff' },
  H: { label: 'Holiday', color: '#D623EA', soft: '#fdf2ff' },
  WO: { label: 'Week Off', color: '#0D9488', soft: '#eefaf8' },
  POM: { label: 'Pending Out', color: '#65a921', soft: '#f3fbe9' },
  DISABLED: { label: '—', color: '#94a3b8', soft: '#f8fafc' },
};

const LEGEND_ITEMS = [
  { key: 'P', label: 'Present' },
  { key: 'HD', label: 'Half Day' },
  { key: 'LATE', label: 'Late' },
  { key: 'A', label: 'Absent' },
  { key: 'PL', label: 'Leave' },
  { key: 'H', label: 'Holiday' },
  { key: 'WO', label: 'Week Off' },
  { key: 'POM', label: 'Punchout Pending' },
];

function getInitials(name = '') {
  return (
    String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'U'
  );
}

function formatMonthParam(year, month) {
  return `${String(month).padStart(2, '0')}/${year}`;
}

function formatMonthLabel(year, month) {
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function shiftMonth({ year, month }, delta) {
  const d = new Date(year, month - 1 + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

function buildMondayGrid(year, month) {
  const firstDay = new Date(year, month - 1, 1);
  const totalDays = new Date(year, month, 0).getDate();
  const mondayStartBlanks = (firstDay.getDay() + 6) % 7;

  const cells = [];
  for (let i = 0; i < mondayStartBlanks; i += 1) cells.push(null);
  for (let day = 1; day <= totalDays; day += 1) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ day, iso });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function MyAttendance() {
  const { user: currentUser } = useSelector((state) => state.auth);
  const now = useMemo(() => new Date(), []);
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  const [profile, setProfile] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');

  const [calMonth, setCalMonth] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 });
  const [holidayMonth, setHolidayMonth] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 });

  const [monthData, setMonthData] = useState(null);
  const [holidayMap, setHolidayMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [dayModalOpen, setDayModalOpen] = useState(false);
  const [dayLoading, setDayLoading] = useState(false);
  const [selectedDayData, setSelectedDayData] = useState(null);

  useEffect(() => {
    let active = true;
    attendanceService
      .getProfile()
      .then(async (res) => {
        if (!active) return;
        const prof = res.data?.profile;
        setProfile(prof || null);
        if (prof?.canViewTeam) {
          const empRes = await attendanceService.listEmployees();
          if (active) setEmployees(empRes.data?.employees || []);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadMonth = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await attendanceService.getMonthAttendance({
        month: formatMonthParam(calMonth.year, calMonth.month),
        userId: selectedUserId || undefined,
      });
      setMonthData(res.data || null);
      if (holidayMonth.year === calMonth.year && holidayMonth.month === calMonth.month) {
        setHolidayMap(res.data?.holidays || {});
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [calMonth, selectedUserId, holidayMonth]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth]);

  useEffect(() => {
    if (holidayMonth.year === calMonth.year && holidayMonth.month === calMonth.month) {
      if (monthData?.holidays) setHolidayMap(monthData.holidays);
      return;
    }
    let active = true;
    attendanceService
      .getMonthAttendance({
        month: formatMonthParam(holidayMonth.year, holidayMonth.month),
        userId: selectedUserId || undefined,
      })
      .then((res) => {
        if (active) setHolidayMap(res.data?.holidays || {});
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [holidayMonth, calMonth, selectedUserId, monthData]);

  const handleOpenDay = async (iso) => {
    setDayModalOpen(true);
    setDayLoading(true);
    try {
      const res = await attendanceService.getDayAttendance({
        date: iso,
        userId: selectedUserId || undefined,
      });
      setSelectedDayData(res.data || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setDayLoading(false);
    }
  };

  const handleSaveNote = async (rawDate, noteText) => {
    setNotice('');
    const res = await attendanceService.saveNote({ noteDate: rawDate, note: noteText });
    setSelectedDayData((prev) => (prev ? { ...prev, note: res.data?.note ?? noteText } : prev));
    setNotice('Daily attendance note saved.');
  };

  const activeEmployee = useMemo(() => {
    if (!selectedUserId || Number(selectedUserId) === Number(currentUser?.id)) {
      return {
        name: profile?.name || currentUser?.name || 'Employee',
        employeeCode: profile?.employeeCode || currentUser?.employeeCode || '',
        departmentName: profile?.departmentName || '',
        workMode: profile?.workMode || 'WFO',
      };
    }
    const found = employees.find((e) => Number(e.id) === Number(selectedUserId));
    return {
      name: found?.name || 'Employee',
      employeeCode: found?.employeeCode || '',
      departmentName: found?.departmentName || '',
      workMode: '',
    };
  }, [selectedUserId, currentUser, profile, employees]);

  const calendarCells = useMemo(
    () => buildMondayGrid(calMonth.year, calMonth.month),
    [calMonth]
  );
  const holidayCells = useMemo(
    () => buildMondayGrid(holidayMonth.year, holidayMonth.month),
    [holidayMonth]
  );
  const holidayEntries = useMemo(
    () => Object.entries(holidayMap).sort(([a], [b]) => a.localeCompare(b)),
    [holidayMap]
  );

  const isViewingOwn = !selectedUserId || Number(selectedUserId) === Number(currentUser?.id);

  return (
    <div className="att-page">
      <div className="att-header">
        <div>
          <h1 className="page-title">My Attendance</h1>
          <p className="page-subtitle">
            Monthly attendance calendar, punch selfies, daily notes, and company holiday schedule.
          </p>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {notice && <div className="alert-success">{notice}</div>}

      <div className="att-ma-layout">
        <div className="att-ma-left">
          {/* Profile Summary + Optional Team Selector */}
          <div className="att-profile-bar">
            <div className="att-emp-identity">
              <div className="att-avatar">{getInitials(activeEmployee.name)}</div>
              <div>
                <div className="att-emp-name">{activeEmployee.name}</div>
                <div className="att-emp-meta">
                  {[
                    activeEmployee.employeeCode || 'Employee',
                    activeEmployee.departmentName,
                    activeEmployee.workMode,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
            </div>

            <div className="att-profile-controls">
              {profile?.canViewTeam && employees.length > 0 && (
                <select
                  className="form-select"
                  style={{ minWidth: 220 }}
                  value={selectedUserId || String(currentUser?.id || '')}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  aria-label="View employee attendance"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={String(emp.id)}>
                      {emp.name}
                      {emp.employeeCode ? ` (${emp.employeeCode})` : ''}
                    </option>
                  ))}
                </select>
              )}

              <span className="att-month-pill">
                <Calendar size={14} /> {formatMonthLabel(calMonth.year, calMonth.month)}
              </span>
            </div>
          </div>

          {/* 4 Summary Cards */}
          <div className="att-kpi-grid">
            <div className="att-kpi-card" style={{ '--stat-color': '#39A835', '--stat-soft': '#eef8ef' }}>
              <div className="att-kpi-icon">
                <CheckCircle2 size={18} />
              </div>
              <div>
                <div className="att-kpi-value">{monthData?.present_count ?? 0}</div>
                <div className="att-kpi-label">Present days</div>
              </div>
            </div>

            <div className="att-kpi-card" style={{ '--stat-color': '#E4AA39', '--stat-soft': '#fff8e9' }}>
              <div className="att-kpi-icon">
                <PieChart size={18} />
              </div>
              <div>
                <div className="att-kpi-value">{monthData?.halfday_count ?? 0}</div>
                <div className="att-kpi-label">Half days</div>
              </div>
            </div>

            <div className="att-kpi-card" style={{ '--stat-color': '#1E81B0', '--stat-soft': '#eef8fc' }}>
              <div className="att-kpi-icon">
                <Clock size={18} />
              </div>
              <div>
                <div className="att-kpi-value">{monthData?.late_count ?? 0}</div>
                <div className="att-kpi-label">Late arrivals</div>
              </div>
            </div>

            <div className="att-kpi-card" style={{ '--stat-color': '#F41F22', '--stat-soft': '#fff1f1' }}>
              <div className="att-kpi-icon">
                <XCircle size={18} />
              </div>
              <div>
                <div className="att-kpi-value">{monthData?.absent_count ?? 0}</div>
                <div className="att-kpi-label">Absent days</div>
              </div>
            </div>
          </div>

          {/* Monthly Calendar Card */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CalendarDays size={17} color="#4154f1" /> Monthly Attendance
              </h2>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Click any day for punch details &amp; selfies
              </span>
            </div>

            <div className="card-body">
              <div className="att-cal-nav">
                <button
                  type="button"
                  className="att-cal-nav-btn"
                  onClick={() => setCalMonth((m) => shiftMonth(m, -1))}
                  aria-label="Previous month"
                >
                  <ChevronLeft size={16} />
                </button>
                <strong style={{ fontSize: 15, color: 'var(--text-primary)' }}>
                  {formatMonthLabel(calMonth.year, calMonth.month)}
                </strong>
                <button
                  type="button"
                  className="att-cal-nav-btn"
                  onClick={() => setCalMonth((m) => shiftMonth(m, 1))}
                  aria-label="Next month"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <div className="att-weekdays">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d} className="att-weekday">
                    {d}
                  </div>
                ))}
              </div>

              {loading ? (
                <div style={{ padding: '42px 0', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  Loading attendance calendar...
                </div>
              ) : (
                <div className="att-cal-grid">
                  {calendarCells.map((cell, idx) => {
                    if (!cell) return <div key={`blank-${idx}`} className="att-day-empty" />;

                    const mark = monthData?.markDates?.[cell.iso];
                    const code = mark?.status || 'DISABLED';
                    const meta = STATUS_META[code] || STATUS_META.DISABLED;
                    const disabled = Number(mark?.disableTouchEvent) === 1 || code === 'DISABLED';
                    const isToday = cell.iso === todayIso;

                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleOpenDay(cell.iso)}
                        className={`att-day-cell${isToday ? ' att-day-today' : ''}`}
                        style={{ '--st-color': meta.color, '--st-soft': meta.soft }}
                      >
                        {isToday && <span className="att-today-badge">Today</span>}
                        <span className="att-day-num">{cell.day}</span>
                        <span className="att-day-label">
                          <span className="att-day-dot" />
                          {meta.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="att-legend">
              {LEGEND_ITEMS.map((item) => {
                const meta = STATUS_META[item.key];
                return (
                  <span key={item.key} className="att-legend-item">
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: meta.color,
                        display: 'inline-block',
                      }}
                    />
                    {item.label}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Company Holiday Calendar Sidebar */}
        <aside className="card att-holiday-card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
              <Flag size={15} color="#be185d" /> Holiday Calendar
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="att-cal-nav-btn"
                style={{ width: 26, height: 26 }}
                onClick={() => setHolidayMonth((m) => shiftMonth(m, -1))}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                className="att-cal-nav-btn"
                style={{ width: 26, height: 26 }}
                onClick={() => setHolidayMonth((m) => shiftMonth(m, 1))}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <div className="card-body">
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                {formatMonthLabel(holidayMonth.year, holidayMonth.month)}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                {holidayEntries.length} holiday{holidayEntries.length === 1 ? '' : 's'} scheduled
              </div>
            </div>

            <div className="att-holiday-grid">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((wd, idx) => (
                <span key={`${wd}-${idx}`} className="att-holiday-wday">
                  {wd}
                </span>
              ))}
              {holidayCells.map((cell, idx) => {
                if (!cell) return <span key={`hb-${idx}`} className="att-holiday-day empty" />;
                const title = holidayMap[cell.iso];
                const isToday = cell.iso === todayIso;
                return (
                  <span
                    key={cell.iso}
                    title={title || ''}
                    className={`att-holiday-day${title ? ' event' : ''}${isToday ? ' today' : ''}`}
                  >
                    {cell.day}
                  </span>
                );
              })}
            </div>
          </div>

          <div>
            {holidayEntries.length === 0 ? (
              <div style={{ padding: '16px 14px', textAlign: 'center', fontSize: 12, color: 'var(--text-secondary)' }}>
                No holidays this month.
              </div>
            ) : (
              holidayEntries.map(([iso, title]) => {
                const dObj = new Date(`${iso}T12:00:00`);
                return (
                  <div key={iso} className="att-holiday-row">
                    <div className="att-holiday-date-box">
                      <strong>{dObj.getDate()}</strong>
                      <span>{dObj.toLocaleDateString('en-US', { month: 'short' })}</span>
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {title}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>

      <AttendanceDayModal
        open={dayModalOpen}
        dayData={selectedDayData}
        loading={dayLoading}
        canEditNote={isViewingOwn}
        onSaveNote={handleSaveNote}
        onClose={() => {
          setDayModalOpen(false);
          setSelectedDayData(null);
        }}
      />
    </div>
  );
}
