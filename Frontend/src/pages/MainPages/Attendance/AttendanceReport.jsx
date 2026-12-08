import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Printer,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { attendanceService } from '../../../services/attendanceService';
import { AttendanceDayModal } from './AttendanceDayModal';
import './attendance.css';

const REPORT_TYPES = [
  { value: 'today_report', label: "Today's Report" },
  { value: 'last7_report', label: 'Last 7 Days' },
  { value: 'monthly_attendance_report', label: 'Monthly Attendance Summary' },
  { value: 'monthly_details_report', label: 'Monthly Details Matrix' },
  { value: 'monthly_details_report_inout', label: 'Monthly IN-OUT Matrix' },
  { value: 'monthly_attendance_hour_report', label: 'Monthly Hours Matrix' },
  { value: 'late_early_report', label: 'Late–Early Report' },
];

const MATRIX_COLORS = {
  P: { bg: '#ecfdf5', text: '#16a34a' },
  L: { bg: '#ffe082', text: '#8a6400' },
  HD: { bg: '#fff8e1', text: '#d97706' },
  POM: { bg: '#f3fbe9', text: '#4d7c0f' },
  A: { bg: '#fff0f0', text: '#e53935' },
  PL: { bg: '#eff6ff', text: '#1d4ed8' },
  H: { bg: '#fdf2ff', text: '#a21caf' },
  WO: { bg: '#f1f5f9', text: '#64748b' },
  '-': { bg: '#ffffff', text: '#94a3b8' },
};

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function currentMonthIso() {
  return todayIso().slice(0, 7);
}

function formatMinsToHhMm(mins) {
  const m = Number(mins) || 0;
  if (m <= 0) return '--';
  const h = Math.floor(m / 60);
  const rem = Math.round(m % 60);
  return `${h}h ${String(rem).padStart(2, '0')}m`;
}

function escapeCsv(val) {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AttendanceReport() {
  const [reportType, setReportType] = useState('today_report');
  const [month, setMonth] = useState(currentMonthIso);
  const [date, setDate] = useState(todayIso);
  const [search, setSearch] = useState('');

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalDay, setModalDay] = useState(null);

  const isMonthlyMode =
    reportType === 'monthly_attendance_report' ||
    reportType === 'monthly_details_report' ||
    reportType === 'monthly_details_report_inout' ||
    reportType === 'monthly_attendance_hour_report';

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await attendanceService.getReport({
        reportType,
        month,
        date,
        search,
      });
      setReport(res.data || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [reportType, month, date, search]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const openDayDetail = async (userId, dateIso) => {
    setModalOpen(true);
    setModalLoading(true);
    try {
      const res = await attendanceService.getDayAttendance({ userId, date: dateIso });
      setModalDay(res.data || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setModalLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (!report?.rows?.length) return;
    const dates = report.dates || [];
    let headers = ['Emp Code', 'Name', 'Department', 'Work Mode'];
    let bodyRows = [];

    if (reportType === 'today_report' || reportType === 'late_early_report') {
      headers = [
        ...headers,
        'Date',
        'Status',
        'Punch In',
        'Punch Out',
        'Worked Hours',
        'Late (min)',
        'Early (min)',
        'Note',
      ];
      bodyRows = report.rows.map((r) => {
        const d = r.days[dates[0]?.iso] || {};
        return [
          r.employeeCode || '-',
          r.name,
          r.departmentName || '-',
          r.workMode,
          dates[0]?.iso || '',
          d.statusLabel || '-',
          d.punchInTime || '-',
          d.punchOutTime || '-',
          formatMinsToHhMm(d.workedMinutes),
          d.lateMinutes || 0,
          d.earlyMinutes || 0,
          d.note || '',
        ];
      });
    } else if (reportType === 'monthly_attendance_report') {
      headers = [
        ...headers,
        'Working Days',
        'Present',
        'Half Day',
        'Late',
        'Absent',
        'Leave',
        'Week Off',
        'Total Hours',
      ];
      bodyRows = report.rows.map((r) => [
        r.employeeCode || '-',
        r.name,
        r.departmentName || '-',
        r.workMode,
        r.totals.workingDays,
        r.totals.present,
        r.totals.halfDay,
        r.totals.late,
        r.totals.absent,
        r.totals.leave,
        r.totals.weekoff,
        formatMinsToHhMm(r.totals.totalMinutes),
      ]);
    } else {
      headers = [...headers, ...dates.map((d) => `${d.iso} (${d.weekdayShort})`), 'Total Hours'];
      bodyRows = report.rows.map((r) => [
        r.employeeCode || '-',
        r.name,
        r.departmentName || '-',
        r.workMode,
        ...dates.map((d) => {
          const cell = r.days[d.iso] || {};
          if (reportType === 'monthly_details_report_inout') {
            return cell.punchInTime ? `${cell.punchInTime} / ${cell.punchOutTime || '-'}` : cell.statusCode || '-';
          }
          if (reportType === 'monthly_attendance_hour_report') {
            return cell.workedMinutes > 0 ? formatMinsToHhMm(cell.workedMinutes) : cell.statusCode || '-';
          }
          return cell.statusCode || '-';
        }),
        formatMinsToHhMm(r.totals.totalMinutes),
      ]);
    }

    const csv = [headers.map(escapeCsv).join(','), ...bodyRows.map((row) => row.map(escapeCsv).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance_${reportType}_${isMonthlyMode ? month : date}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const summary = report?.summary || {};
  const dates = report?.dates || [];
  const rows = report?.rows || [];
  const targetDayIso = dates[0]?.iso || date;

  return (
    <div className="att-page">
      <div className="att-header">
        <div>
          <h1 className="page-title">Attendance Report</h1>
          <p className="page-subtitle">
            Monitor team daily punches, last 7 days logs, monthly attendance matrices, hours, and late/early punctuality.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-outline" onClick={handleExportCsv} disabled={!rows.length}>
            <Download size={14} /> Export CSV
          </button>
          <button type="button" className="btn btn-outline" onClick={() => window.print()}>
            <Printer size={14} /> Print
          </button>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {/* Top Filter Bar */}
      <div className="card">
        <div className="card-body">
          <div className="att-filter-bar">
            <select
              className="form-select"
              style={{ minWidth: 220 }}
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              aria-label="Report Type"
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt.value} value={rt.value}>
                  {rt.label}
                </option>
              ))}
            </select>

            {isMonthlyMode ? (
              <input
                type="month"
                className="form-input"
                style={{ width: 165 }}
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            ) : (
              <input
                type="date"
                className="form-input"
                style={{ width: 165 }}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            )}

            <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 300 }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-secondary)',
                }}
              />
              <input
                type="search"
                className="form-input"
                style={{ paddingLeft: 34 }}
                placeholder="Search name, code, or dept..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {report?.periodLabel && (
              <span className="att-month-pill" style={{ marginLeft: 'auto' }}>
                <CalendarRange size={14} /> {report.periodLabel}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* KPI Row for Today's Report & Late-Early Report */}
      {reportType === 'today_report' && (
        <div className="att-kpi-grid">
          <div className="att-kpi-card" style={{ '--stat-color': '#4154f1', '--stat-soft': '#eef2ff' }}>
            <div className="att-kpi-icon">
              <Users size={18} />
            </div>
            <div>
              <div className="att-kpi-value">{summary.totalEmployees ?? 0}</div>
              <div className="att-kpi-label">Total Active</div>
            </div>
          </div>

          <div className="att-kpi-card" style={{ '--stat-color': '#39A835', '--stat-soft': '#eef8ef' }}>
            <div className="att-kpi-icon">
              <CheckCircle2 size={18} />
            </div>
            <div>
              <div className="att-kpi-value">{summary.presentCount ?? 0}</div>
              <div className="att-kpi-label">Present / Punched In</div>
            </div>
          </div>

          <div className="att-kpi-card" style={{ '--stat-color': '#1E81B0', '--stat-soft': '#eef8fc' }}>
            <div className="att-kpi-icon">
              <Clock size={18} />
            </div>
            <div>
              <div className="att-kpi-value">{summary.lateCount ?? 0}</div>
              <div className="att-kpi-label">Late Arrivals</div>
            </div>
          </div>

          <div className="att-kpi-card" style={{ '--stat-color': '#F41F22', '--stat-soft': '#fff1f1' }}>
            <div className="att-kpi-icon">
              <XCircle size={18} />
            </div>
            <div>
              <div className="att-kpi-value">{summary.absentCount ?? 0}</div>
              <div className="att-kpi-label">Absent</div>
            </div>
          </div>
        </div>
      )}

      {reportType === 'late_early_report' && (
        <div className="att-kpi-grid">
          <div className="att-kpi-card" style={{ '--stat-color': '#dc2626', '--stat-soft': '#fff0f0' }}>
            <div className="att-kpi-icon">
              <Clock size={18} />
            </div>
            <div>
              <div className="att-kpi-value">{summary.lateCount ?? 0}</div>
              <div className="att-kpi-label">Late Arrivals</div>
            </div>
          </div>

          <div className="att-kpi-card" style={{ '--stat-color': '#d97706', '--stat-soft': '#fff8df' }}>
            <div className="att-kpi-icon">
              <AlertTriangle size={18} />
            </div>
            <div>
              <div className="att-kpi-value">{summary.earlyCount ?? 0}</div>
              <div className="att-kpi-label">Early Departures</div>
            </div>
          </div>

          <div className="att-kpi-card" style={{ '--stat-color': '#16a34a', '--stat-soft': '#ecfdf5' }}>
            <div className="att-kpi-icon">
              <CheckCircle2 size={18} />
            </div>
            <div>
              <div className="att-kpi-value">{summary.onTimeCount ?? 0}</div>
              <div className="att-kpi-label">On Time</div>
            </div>
          </div>

          <div className="att-kpi-card" style={{ '--stat-color': '#4154f1', '--stat-soft': '#eef2ff' }}>
            <div className="att-kpi-icon">
              <Users size={18} />
            </div>
            <div>
              <div className="att-kpi-value">
                {report?.shiftRules?.shiftInTime || '09:30'} – {report?.shiftRules?.shiftOutTime || '18:30'}
              </div>
              <div className="att-kpi-label">Shift Window (+{report?.shiftRules?.graceMinutes ?? 15}m)</div>
            </div>
          </div>
        </div>
      )}

      {/* Report Data Table */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            {REPORT_TYPES.find((r) => r.value === reportType)?.label} ({rows.length} employees)
          </h2>
          {reportType === 'monthly_details_report' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {[
                ['P', 'Present'],
                ['L', 'Late'],
                ['HD', 'Half Day'],
                ['POM', 'Pending Out'],
                ['A', 'Absent'],
                ['PL', 'Leave'],
                ['H', 'Holiday'],
                ['WO', 'Week Off'],
              ].map(([code, title]) => (
                <span
                  key={code}
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: 6,
                    background: MATRIX_COLORS[code].bg,
                    color: MATRIX_COLORS[code].text,
                  }}
                >
                  {code}: {title}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="att-matrix-wrap">
          {loading ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)' }}>
              Loading report data...
            </div>
          ) : rows.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)' }}>
              No matching employees found.
            </div>
          ) : reportType === 'today_report' ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Dept / Mode</th>
                  <th>Status</th>
                  <th>Punch In</th>
                  <th>Punch Out</th>
                  <th>Selfies</th>
                  <th>Worked</th>
                  <th>Location</th>
                  <th style={{ textAlign: 'right' }}>Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const d = r.days[targetDayIso] || {};
                  const st = MATRIX_COLORS[d.statusCode] || MATRIX_COLORS['-'];
                  return (
                    <tr key={r.userId}>
                      <td>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{r.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          {r.employeeCode || '—'}
                        </div>
                      </td>
                      <td>
                        <div>{r.departmentName || '—'}</div>
                        <span className="badge badge-neutral" style={{ fontSize: 10 }}>
                          {r.workMode}
                        </span>
                      </td>
                      <td>
                        <span
                          className="badge"
                          style={{ background: st.bg, color: st.text, fontWeight: 700 }}
                        >
                          {d.statusLabel || 'Absent'}
                        </span>
                      </td>
                      <td>
                        {d.punchInTime ? (
                          <span className={d.isLate ? 'att-chip-late' : 'att-chip-in'}>
                            {d.punchInTime}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {d.punchOutTime ? (
                          <span className="att-chip-out">{d.punchOutTime}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {d.punchInImage && (
                            <img
                              src={attendanceService.buildImageUrl(d.punchInImage)}
                              alt="In"
                              className="att-thumb"
                              onClick={() => openDayDetail(r.userId, targetDayIso)}
                            />
                          )}
                          {d.punchOutImage && (
                            <img
                              src={attendanceService.buildImageUrl(d.punchOutImage)}
                              alt="Out"
                              className="att-thumb"
                              onClick={() => openDayDetail(r.userId, targetDayIso)}
                            />
                          )}
                          {!d.punchInImage && !d.punchOutImage && '—'}
                        </div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{formatMinsToHhMm(d.workedMinutes)}</td>
                      <td style={{ maxWidth: 220, fontSize: 12, color: 'var(--text-secondary)' }}>
                        {d.punchInAddress || '—'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          onClick={() => openDayDetail(r.userId, targetDayIso)}
                        >
                          <Eye size={13} /> View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : reportType === 'late_early_report' ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Punch In</th>
                  <th>Late By</th>
                  <th>Punch Out</th>
                  <th>Early By</th>
                  <th>Worked</th>
                  <th>Punctuality</th>
                  <th style={{ textAlign: 'right' }}>Inspect</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const d = r.days[targetDayIso] || {};
                  const pStatus = d.punctualityStatus;
                  const pMeta =
                    pStatus === 'late' || pStatus === 'late_early'
                      ? { label: pStatus === 'late_early' ? 'Late & Early' : 'Late Arrival', bg: '#fee2e2', color: '#b91c1c' }
                      : pStatus === 'early'
                      ? { label: 'Early Departure', bg: '#fef3c7', color: '#a16207' }
                      : pStatus === 'on_time'
                      ? { label: 'On Time', bg: '#dcfce7', color: '#15803d' }
                      : { label: d.statusLabel || 'Absent', bg: '#f1f5f9', color: '#64748b' };
                  return (
                    <tr key={r.userId}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{r.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{r.employeeCode || '—'}</div>
                      </td>
                      <td>{r.departmentName || '—'}</td>
                      <td>
                        {d.punchInTime ? (
                          <span className={d.isLate ? 'att-chip-late' : 'att-chip-in'}>{d.punchInTime}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td style={{ color: d.lateMinutes > 0 ? '#dc2626' : 'var(--text-secondary)', fontWeight: 600 }}>
                        {d.lateMinutes > 0 ? `+${d.lateMinutes}m` : '0m'}
                      </td>
                      <td>{d.punchOutTime ? <span className="att-chip-out">{d.punchOutTime}</span> : '—'}</td>
                      <td style={{ color: d.earlyMinutes > 0 ? '#d97706' : 'var(--text-secondary)', fontWeight: 600 }}>
                        {d.earlyMinutes > 0 ? `-${d.earlyMinutes}m` : '0m'}
                      </td>
                      <td>{formatMinsToHhMm(d.workedMinutes)}</td>
                      <td>
                        <span className="badge" style={{ background: pMeta.bg, color: pMeta.color, fontWeight: 700 }}>
                          {pMeta.label}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          onClick={() => openDayDetail(r.userId, targetDayIso)}
                        >
                          <Eye size={13} /> View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : reportType === 'monthly_attendance_report' ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Emp Code</th>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Working Days</th>
                  <th style={{ color: '#16a34a' }}>Present</th>
                  <th style={{ color: '#d97706' }}>Half Day</th>
                  <th style={{ color: '#1e81b0' }}>Late</th>
                  <th style={{ color: '#dc2626' }}>Absent</th>
                  <th style={{ color: '#7c3aed' }}>Leave</th>
                  <th>Week Off</th>
                  <th>Total Hours</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.userId}>
                    <td>{r.employeeCode || '—'}</td>
                    <td style={{ fontWeight: 700 }}>{r.name}</td>
                    <td>{r.departmentName || '—'}</td>
                    <td>{r.totals.workingDays}</td>
                    <td style={{ fontWeight: 700, color: '#16a34a' }}>{r.totals.present}</td>
                    <td style={{ fontWeight: 700, color: '#d97706' }}>{r.totals.halfDay}</td>
                    <td style={{ fontWeight: 700, color: '#1e81b0' }}>{r.totals.late}</td>
                    <td style={{ fontWeight: 700, color: '#dc2626' }}>{r.totals.absent}</td>
                    <td style={{ fontWeight: 700, color: '#7c3aed' }}>{r.totals.leave}</td>
                    <td>{r.totals.weekoff}</td>
                    <td style={{ fontWeight: 700 }}>{formatMinsToHhMm(r.totals.totalMinutes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : reportType === 'last7_report' ? (
            <table className="att-matrix-table">
              <thead>
                <tr>
                  <th className="att-sticky-col">Employee</th>
                  {dates.map((d) => (
                    <th key={d.iso}>
                      <div>{d.iso}</div>
                      <div style={{ fontSize: 10, color: '#94a3b8' }}>{d.weekdayShort}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.userId}>
                    <td className="att-sticky-col">
                      <div style={{ fontWeight: 700, color: '#1a2347' }}>{r.name}</div>
                      <div style={{ fontSize: 10.5, color: '#6b7591' }}>
                        {[r.employeeCode, r.departmentName].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </td>
                    {dates.map((d) => {
                      const cell = r.days[d.iso] || {};
                      return (
                        <td
                          key={d.iso}
                          style={{ cursor: 'pointer', minWidth: 110 }}
                          onClick={() => openDayDetail(r.userId, d.iso)}
                        >
                          {cell.punchInTime ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'center' }}>
                              <span className={cell.isLate ? 'att-chip-late' : 'att-chip-in'}>
                                IN {cell.punchInTime}
                              </span>
                              {cell.punchOutTime ? (
                                <span className="att-chip-out">OUT {cell.punchOutTime}</span>
                              ) : (
                                <span style={{ fontSize: 10, color: '#65a921', fontWeight: 700 }}>Pending Out</span>
                              )}
                            </div>
                          ) : (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                color: (MATRIX_COLORS[cell.statusCode] || MATRIX_COLORS['-']).text,
                              }}
                            >
                              {cell.statusCode || '—'}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            /* Monthly Details Matrix, Monthly IN-OUT Matrix, Monthly Hours Matrix */
            <table className="att-matrix-table">
              <thead>
                <tr>
                  <th className="att-sticky-col">Employee</th>
                  {dates.map((d) => (
                    <th key={d.iso}>
                      <div>{String(d.day).padStart(2, '0')}</div>
                      <div style={{ fontSize: 9.5, color: '#94a3b8' }}>{d.weekdayShort}</div>
                    </th>
                  ))}
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Hours</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.userId}>
                    <td className="att-sticky-col">
                      <div style={{ fontWeight: 700, color: '#1a2347' }}>{r.name}</div>
                      <div style={{ fontSize: 10.5, color: '#6b7591' }}>
                        {[r.employeeCode, r.departmentName].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </td>
                    {dates.map((d) => {
                      const cell = r.days[d.iso] || {};
                      const st = MATRIX_COLORS[cell.statusCode] || MATRIX_COLORS['-'];
                      let text = cell.statusCode || '-';
                      if (reportType === 'monthly_details_report_inout') {
                        text = cell.punchInTime
                          ? `${cell.punchInTime.replace(':00 ', '')}\n${cell.punchOutTime || '--'}`
                          : cell.statusCode || '-';
                      } else if (reportType === 'monthly_attendance_hour_report') {
                        text =
                          cell.workedMinutes > 0
                            ? `${Math.floor(cell.workedMinutes / 60)}:${String(
                                Math.round(cell.workedMinutes % 60)
                              ).padStart(2, '0')}`
                            : cell.statusCode || '-';
                      }

                      return (
                        <td
                          key={d.iso}
                          style={{
                            padding: 2,
                            background: st.bg,
                            minWidth: reportType === 'monthly_details_report_inout' ? 88 : 44,
                          }}
                        >
                          <button
                            type="button"
                            className="att-cell-btn"
                            style={{ color: st.text, whiteSpace: 'pre-line' }}
                            title={cell.statusLabel || ''}
                            onClick={() => openDayDetail(r.userId, d.iso)}
                          >
                            {text}
                          </button>
                        </td>
                      );
                    })}
                    <td style={{ fontWeight: 700, color: '#16a34a' }}>{r.totals.present}</td>
                    <td style={{ fontWeight: 700, color: '#dc2626' }}>{r.totals.absent}</td>
                    <td style={{ fontWeight: 700 }}>{formatMinsToHhMm(r.totals.totalMinutes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <AttendanceDayModal
        open={modalOpen}
        dayData={modalDay}
        loading={modalLoading}
        canEditNote={false}
        onClose={() => {
          setModalOpen(false);
          setModalDay(null);
        }}
      />
    </div>
  );
}
