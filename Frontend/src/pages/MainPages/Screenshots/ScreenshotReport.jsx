import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, Clock, Users, Search, Eye } from 'lucide-react';
import { screenshotService } from '../../../services/screenshotService';
import './screenshots.css';

function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function ScreenshotReport() {
  const [date, setDate] = useState(todayIso);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);

  const [report, setReport] = useState({
    date: todayIso(),
    stats: { assigned: 0, active: 0, inactive: 0, coveragePercent: 0 },
    pagination: { total: 0, page: 1, limit: 25, totalPages: 1 },
    users: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await screenshotService.getReport({
        date,
        search,
        status,
        page,
        limit: 25,
      });
      setReport(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [date, search, status, page]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const { stats, users, pagination } = report;

  return (
    <div className="ss-page">
      <div className="ss-header">
        <div>
          <h1 className="page-title">Screenshot Report</h1>
          <p className="page-subtitle">
            Monitor screenshot-enabled employees, daily capture coverage, and inspect user timelines.
          </p>
        </div>

        <Link to="/screenshots/my" className="btn btn-outline">
          <Camera size={15} /> My Screenshots
        </Link>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="ss-kpi-grid">
        <div className="ss-kpi-card">
          <div>
            <div className="ss-kpi-label">Assigned Employees</div>
            <div className="ss-kpi-value">{stats.assigned}</div>
          </div>
          <div className="ss-kpi-icon" style={{ background: '#eef2ff', color: '#4154f1' }}>
            <Users size={19} />
          </div>
        </div>

        <div className="ss-kpi-card">
          <div>
            <div className="ss-kpi-label">Active ({report.date})</div>
            <div className="ss-kpi-value" style={{ color: '#16a34a' }}>{stats.active}</div>
          </div>
          <div className="ss-kpi-icon" style={{ background: '#ecfdf5', color: '#16a34a' }}>
            <CheckCircle2 size={19} />
          </div>
        </div>

        <div className="ss-kpi-card">
          <div>
            <div className="ss-kpi-label">No Captures</div>
            <div className="ss-kpi-value" style={{ color: '#d97706' }}>{stats.inactive}</div>
          </div>
          <div className="ss-kpi-icon" style={{ background: '#fff8e1', color: '#d97706' }}>
            <Clock size={19} />
          </div>
        </div>

        <div className="ss-kpi-card">
          <div>
            <div className="ss-kpi-label">Daily Coverage</div>
            <div className="ss-kpi-value">{stats.coveragePercent}%</div>
          </div>
          <div className="ss-kpi-icon" style={{ background: '#f0f9ff', color: '#0284c7' }}>
            <Camera size={19} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <h2 className="card-title">Monitored Workforce ({pagination.total})</h2>

          <div className="ss-filter-row">
            <input
              type="date"
              className="form-input"
              style={{ width: 'auto' }}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setPage(1);
              }}
            />
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                className="form-input"
                style={{ paddingLeft: 30, minWidth: 210 }}
                placeholder="Search name, email or code..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <select
              className="form-select"
              style={{ width: 'auto' }}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Status</option>
              <option value="active">Active on Date</option>
              <option value="inactive">No Captures</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Employee</th>
                <th>Department</th>
                <th>Role</th>
                <th>Status</th>
                <th>Captures</th>
                <th>Last Capture</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    Loading screenshot report...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No screenshot-enabled employees found. Enable Screenshot Capture on employees first.
                  </td>
                </tr>
              ) : (
                users.map((emp) => (
                  <tr key={emp.id}>
                    <td>{emp.employeeCode || '—'}</td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{emp.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{emp.email}</div>
                    </td>
                    <td>{emp.departmentName}</td>
                    <td>
                      <span className="badge badge-primary">{emp.roleName}</span>
                    </td>
                    <td>
                      <span className={`badge ${emp.isActiveOnDate ? 'badge-success' : 'badge-neutral'}`}>
                        {emp.isActiveOnDate ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <strong>{emp.capturesOnDate}</strong>
                      {emp.capturesOnDate > 0 && (
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginLeft: 6 }}>
                          ({emp.activeCaptures} active / {emp.idleCaptures} idle)
                        </span>
                      )}
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {emp.lastCaptureAt ? new Date(emp.lastCaptureAt).toLocaleString() : 'Never'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <Link
                        to={`/screenshots/user/${emp.id}?date=${encodeURIComponent(report.date)}`}
                        className="btn btn-outline"
                        style={{ padding: '6px 10px', fontSize: 12 }}
                      >
                        <Eye size={13} /> View Screen
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div style={{ padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-light)' }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-outline"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-outline"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
