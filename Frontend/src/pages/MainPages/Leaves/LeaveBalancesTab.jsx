import { useEffect, useState } from 'react';
import { Pencil, History, Search, X, Scale } from 'lucide-react';
import { leaveService } from '../../../services/leaveService';
import '../Projects/projects.css';
import './leaves.css';

function fmt(n) {
  return String(Math.round(Number(n || 0) * 100) / 100);
}

export function LeaveBalancesTab() {
  const [fyId, setFyId] = useState('');
  const [matrix, setMatrix] = useState({ financialYears: [], selectedFy: null, leaveTypes: [], rows: [] });
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [adjustModal, setAdjustModal] = useState({
    open: false,
    emp: null,
    leaveType: null,
    totalDays: 0,
    usedDays: 0,
    reason: '',
    saving: false,
  });

  const [logsModal, setLogsModal] = useState({ open: false, emp: null, logs: [], loading: false });

  const load = async (targetFy = fyId) => {
    setLoading(true);
    setError('');
    try {
      const res = await leaveService.getBalanceMatrix(targetFy || undefined);
      setMatrix(res.data);
      if (res.data.selectedFy && !fyId) {
        setFyId(String(res.data.selectedFy.id));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(fyId);
  }, [fyId]);

  const departments = [...new Set(matrix.rows.map((r) => r.departmentName).filter((d) => d && d !== '-'))].sort();

  const filteredRows = matrix.rows.filter((r) => {
    if (deptFilter && r.departmentName !== deptFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.employeeName.toLowerCase().includes(q) ||
      (r.employeeCode || '').toLowerCase().includes(q)
    );
  });

  const openAdjust = (emp, lt, bal) => {
    setAdjustModal({
      open: true,
      emp,
      leaveType: lt,
      totalDays: bal.totalDays,
      usedDays: bal.usedDays,
      reason: '',
      saving: false,
    });
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    setAdjustModal((p) => ({ ...p, saving: true }));
    setError('');
    try {
      await leaveService.adjustBalance({
        financialYearId: Number(fyId || matrix.selectedFy?.id),
        userId: adjustModal.emp.userId,
        leaveTypeId: adjustModal.leaveType.id,
        totalDays: Number(adjustModal.totalDays),
        usedDays: Number(adjustModal.usedDays),
        reason: adjustModal.reason,
      });
      setNotice(`Adjusted ${adjustModal.leaveType.leaveTypeName} for ${adjustModal.emp.employeeName}.`);
      setAdjustModal({ open: false, emp: null, leaveType: null, totalDays: 0, usedDays: 0, reason: '', saving: false });
      await load();
    } catch (err) {
      setError(err.message);
      setAdjustModal((p) => ({ ...p, saving: false }));
    }
  };

  const openLogs = async (emp) => {
    setLogsModal({ open: true, emp, logs: [], loading: true });
    try {
      const res = await leaveService.getBalanceLogs(emp.userId);
      setLogsModal({ open: true, emp, logs: res.data.logs || [], loading: false });
    } catch {
      setLogsModal({ open: true, emp, logs: [], loading: false });
    }
  };

  return (
    <div className="lv-page">
      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="et-card">
        <div className="et-card-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h5 className="et-head-title">
              <span className="et-head-icon"><Scale size={16} /></span>
              Leave Balance Table
            </h5>
            <select
              value={fyId}
              onChange={(e) => setFyId(e.target.value)}
              style={{ border: '1.5px solid #dce2ee', borderRadius: 8, padding: '6px 10px', fontSize: 12.5, fontWeight: 600 }}
            >
              {matrix.financialYears.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} {f.is_active ? '(Active)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              style={{ border: '1.5px solid #dce2ee', borderRadius: 8, padding: '6px 10px', fontSize: 12.5 }}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1.5px solid #dce2ee', borderRadius: 8, padding: '5px 10px', background: '#f8f9fc' }}>
              <Search size={14} color="#9aa3b5" />
              <input
                type="text"
                placeholder="Search employee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: 12.5 }}
              />
            </div>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="et-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department</th>
                {matrix.leaveTypes.map((lt) => (
                  <th key={lt.id} style={{ textAlign: 'center' }}>
                    <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: lt.colour, marginRight: 5 }} />
                    {lt.leaveTypeName}
                  </th>
                ))}
                <th>Audit Logs</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={3 + matrix.leaveTypes.length} style={{ textAlign: 'center', padding: 30 }}>Loading balances...</td></tr>
              ) : filteredRows.length === 0 ? (
                <tr><td colSpan={3 + matrix.leaveTypes.length} style={{ textAlign: 'center', padding: 30, color: '#9aa3b5' }}>No employees found.</td></tr>
              ) : (
                filteredRows.map((emp) => (
                  <tr key={emp.userId}>
                    <td>
                      <div style={{ fontWeight: 700, color: '#1a2347' }}>{emp.employeeName}</div>
                      <div style={{ fontSize: 11, color: '#6b7591' }}>{emp.employeeCode || '—'}</div>
                    </td>
                    <td style={{ fontSize: 12.5 }}>{emp.departmentName}</td>
                    {matrix.leaveTypes.map((lt) => {
                      const bal = emp.balances[lt.id];
                      return (
                        <td key={lt.id} style={{ textAlign: 'center' }}>
                          {bal.isUnlimited ? (
                            <span className="et-pill et-pill-gray">Unlimited (Used {fmt(bal.usedDays)})</span>
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <div>
                                <div style={{ fontWeight: 700, color: bal.remaining <= 1 ? '#dc2626' : '#16a34a', fontSize: 13 }}>
                                  {fmt(bal.remaining)} left
                                </div>
                                <div style={{ fontSize: 10.5, color: '#6b7591' }}>
                                  {fmt(bal.usedDays)}/{fmt(bal.totalDays)} used
                                </div>
                              </div>
                              <button
                                type="button"
                                className="et-icon-btn"
                                style={{ width: 24, height: 24 }}
                                title={`Adjust ${lt.leaveTypeName}`}
                                onClick={() => openAdjust(emp, lt, bal)}
                              >
                                <Pencil size={11} />
                              </button>
                            </div>
                          )}
                        </td>
                      );
                    })}
                    <td>
                      <button type="button" className="et-btn-secondary" style={{ padding: '4px 9px', fontSize: 11.5 }} onClick={() => openLogs(emp)}>
                        <History size={12} /> History
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {adjustModal.open && (
        <div
          className="et-modal-overlay"
          onClick={() => setAdjustModal((p) => ({ ...p, open: false }))}
        >
          <div className="et-modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3><Pencil size={15} color="#4154f1" /> Adjust Leave Balance</h3>
              <button type="button" className="et-icon-btn" onClick={() => setAdjustModal((p) => ({ ...p, open: false }))}><X size={15} /></button>
            </div>
            <form onSubmit={handleAdjustSubmit}>
              <div className="et-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontSize: 13, color: '#1a2347' }}>
                  <strong>{adjustModal.emp?.employeeName}</strong> · {adjustModal.leaveType?.leaveTypeName}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div className="et-field">
                    <label>Total Allocated Days</label>
                    <input
                      type="number"
                      step="0.5"
                      min={-1}
                      value={adjustModal.totalDays}
                      onChange={(e) => setAdjustModal((p) => ({ ...p, totalDays: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="et-field">
                    <label>Used Days</label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={adjustModal.usedDays}
                      onChange={(e) => setAdjustModal((p) => ({ ...p, usedDays: e.target.value }))}
                      required
                    />
                  </div>
                </div>
                <div className="et-field">
                  <label>Adjustment Reason *</label>
                  <textarea
                    rows={3}
                    value={adjustModal.reason}
                    onChange={(e) => setAdjustModal((p) => ({ ...p, reason: e.target.value }))}
                    placeholder="Reason for manual adjustment..."
                    required
                  />
                </div>
              </div>
              <div className="et-modal-footer">
                <button type="button" className="et-btn-secondary" onClick={() => setAdjustModal((p) => ({ ...p, open: false }))}>Cancel</button>
                <button type="submit" className="et-btn-primary" disabled={adjustModal.saving}>
                  {adjustModal.saving ? 'Saving...' : 'Save Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {logsModal.open && (
        <div
          className="et-modal-overlay"
          onClick={() => setLogsModal({ open: false, emp: null, logs: [], loading: false })}
        >
          <div className="et-modal-card" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3><History size={15} color="#4154f1" /> {logsModal.emp?.employeeName} — Balance Adjustment Logs</h3>
              <button
                type="button"
                className="et-icon-btn"
                onClick={() => setLogsModal({ open: false, emp: null, logs: [], loading: false })}
              >
                <X size={15} />
              </button>
            </div>
            <div className="et-modal-body">
              {logsModal.loading ? (
                <div style={{ textAlign: 'center', padding: 24 }}>Loading logs...</div>
              ) : logsModal.logs.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 24, color: '#9aa3b5' }}>No manual adjustment logs recorded yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {logsModal.logs.map((l) => (
                    <div key={l.id} style={{ padding: '10px 12px', border: '1px solid #e4e9f2', borderRadius: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                        <strong>{l.leaveTypeName} ({l.fyName})</strong>
                        <span style={{ color: '#6b7591' }}>{new Date(l.changedAt).toLocaleString()}</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#4154f1', marginTop: 3 }}>
                        Remaining: {fmt(l.daysBefore)} -&gt; {fmt(l.daysAfter)} · By {l.changedByName}
                      </div>
                      {l.note && <div style={{ fontSize: 12, color: '#475569', marginTop: 3 }}>{l.note}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
