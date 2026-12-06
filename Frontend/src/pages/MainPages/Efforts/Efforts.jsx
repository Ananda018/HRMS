import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Clock, FileText, Calendar, Plus, Filter } from 'lucide-react';
import { fetchEfforts } from '../../../features/efforts/effortsSlice';
import { fetchBootstrapMasters } from '../../../features/masters/mastersSlice';
import { BookEffortModal } from '../Tasks/BookEffortModal';
import '../Projects/projects.css';

export function Efforts() {
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const { rows, summary, dateFrom: apiFrom, dateTo: apiTo, loading, error } = useSelector((s) => s.efforts);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showBookModal, setShowBookModal] = useState(false);

  const canBook =
    user?.roleName === 'SUPER ADMIN' ||
    (user?.permissions?.tasks || []).includes('add_my_effort') ||
    (user?.permissions?.tasks || []).includes('create');

  useEffect(() => {
    dispatch(fetchBootstrapMasters());
    dispatch(fetchEfforts());
  }, [dispatch]);

  useEffect(() => {
    if (apiFrom && !dateFrom) setDateFrom(apiFrom);
    if (apiTo && !dateTo) setDateTo(apiTo);
  }, [apiFrom, apiTo]);

  const handleFilter = (e) => {
    e.preventDefault();
    dispatch(fetchEfforts({ dateFrom, dateTo }));
  };

  return (
    <div className="et-page">
      <div className="pagetitle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h1>My Effort History</h1>
          <nav>
            <ol className="breadcrumb">
              <li className="breadcrumb-item">Home</li>
              <li className="breadcrumb-item">Task Management</li>
              <li className="breadcrumb-item active">My Effort History</li>
            </ol>
          </nav>
        </div>
        {canBook && (
          <button type="button" className="et-btn-primary" onClick={() => setShowBookModal(true)}>
            <Plus size={15} /> Book Effort
          </button>
        )}
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="et-stat-grid">
        <div className="et-stat-card">
          <div className="et-stat-icon" style={{ background: '#eef2ff', color: '#4154f1' }}>
            <Clock size={20} />
          </div>
          <div>
            <div className="et-stat-label">Total Logged Hours</div>
            <div className="et-stat-value">{summary.totalTimeFormatted} hrs</div>
          </div>
        </div>
        <div className="et-stat-card">
          <div className="et-stat-icon" style={{ background: '#ecfdf5', color: '#16a34a' }}>
            <FileText size={20} />
          </div>
          <div>
            <div className="et-stat-label">Effort Entries</div>
            <div className="et-stat-value">{summary.entryCount}</div>
          </div>
        </div>
        <div className="et-stat-card">
          <div className="et-stat-icon" style={{ background: '#fff8e1', color: '#d97706' }}>
            <Calendar size={20} />
          </div>
          <div>
            <div className="et-stat-label">Period</div>
            <div className="et-stat-value" style={{ fontSize: 14 }}>
              {dateFrom || apiFrom || '—'} to {dateTo || apiTo || '—'}
            </div>
          </div>
        </div>
      </div>

      <div className="et-card" style={{ padding: '14px 18px' }}>
        <form onSubmit={handleFilter} style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="et-field" style={{ minWidth: 160 }}>
            <label>From Date</label>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div className="et-field" style={{ minWidth: 160 }}>
            <label>To Date</label>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
          <button type="submit" className="et-btn-primary">
            <Filter size={14} /> Apply Filter
          </button>
        </form>
      </div>

      <div className="et-card">
        <div className="et-card-head">
          <h5 className="et-head-title">
            <span className="et-head-icon"><Clock size={16} /></span>
            Logged Effort Entries ({rows.length})
          </h5>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="et-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Date</th>
                <th>Project</th>
                <th>Effort Type & Status</th>
                <th>Booked Time</th>
                <th>Work Description</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 30 }}>Loading effort history...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 30, color: '#9aa3b5' }}>No effort entries found for this range.</td></tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.id}>
                    <td>{idx + 1}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>{r.dateAdded}</td>
                    <td>
                      <div style={{ fontWeight: 700, color: '#1a2347' }}>{r.projectName}</div>
                      {r.projectTaskTitle && (
                        <div style={{ fontSize: 11.5, color: '#4154f1' }}>Backlog: {r.projectTaskTitle}</div>
                      )}
                      <span className={`et-pill ${r.billable === 2 ? 'et-pill-green' : 'et-pill-red'}`} style={{ marginTop: 3 }}>
                        {r.billable === 2 ? 'Billable' : 'Non-Billable'}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>{r.effortTypeName}</div>
                      {r.workStatusName && (
                        <span
                          className="et-pill"
                          style={{
                            marginTop: 3,
                            background: r.workStatusBg,
                            borderColor: r.workStatusBorder,
                            color: '#1a2347',
                          }}
                        >
                          {r.workStatusName}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="et-pill et-pill-blue">
                        {r.hour}h {String(r.min).padStart(2, '0')}m
                      </span>
                      {r.assignMinutes > 0 && (
                        <div style={{ fontSize: 11, color: '#6b7591', marginTop: 3 }}>
                          Assigned: {Math.floor(r.assignMinutes / 60)}h {r.assignMinutes % 60}m
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontSize: 12.5 }}>{r.description}</div>
                      {r.assignDescription && r.assignDescription !== r.description && (
                        <div style={{ fontSize: 11, color: '#6b7591', marginTop: 3, borderTop: '1px solid #eef0f6', paddingTop: 2 }}>
                          Assigned: {r.assignDescription}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <BookEffortModal
        open={showBookModal}
        onClose={() => setShowBookModal(false)}
        onSuccess={() => dispatch(fetchEfforts({ dateFrom, dateTo }))}
      />
    </div>
  );
}
