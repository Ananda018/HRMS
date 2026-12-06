import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Check, X as XIcon, Clock, CheckCircle, XCircle, RotateCcw, Search, CalendarCheck } from 'lucide-react';
import { fetchTeamLeaveRequests } from '../../../features/leaves/leavesSlice';
import { leaveService } from '../../../services/leaveService';
import '../Projects/projects.css';
import './leaves.css';

const STATUS_BADGE = {
  pending: 'et-pill-amber',
  approved: 'et-pill-green',
  rejected: 'et-pill-red',
  cancelled: 'et-pill-gray',
  withdraw_requested: 'et-pill-blue',
  withdrawn: 'et-pill-gray',
};

export function LeaveRequestsTab() {
  const dispatch = useDispatch();
  const { teamRequests, loading, error } = useSelector((s) => s.leaves);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkAction, setBulkAction] = useState('');
  const [modal, setModal] = useState({ open: false, mode: '', row: null, reason: '', saving: false });
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    dispatch(fetchTeamLeaveRequests());
  }, [dispatch]);

  const rows = teamRequests.rows || [];
  const stats = teamRequests.stats || { pending: 0, approved: 0, rejected: 0, withdrawRequested: 0 };

  const pendingRows = rows.filter((r) => r.status === 'pending' || r.status === 'withdraw_requested');
  const filteredRows = rows.filter((r) => {
    if (statusFilter && r.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (r.employeeName || '').toLowerCase().includes(q) ||
      (r.departmentName || '').toLowerCase().includes(q) ||
      (r.leaveTypeName || '').toLowerCase().includes(q)
    );
  });

  const handleApprove = async (row) => {
    if (!window.confirm(`Approve ${row.employeeName}'s leave (${row.startDate})?`)) return;
    setActionError('');
    try {
      if (row.status === 'withdraw_requested') {
        await leaveService.approveWithdraw(row.id);
        setNotice('Leave withdraw approved and balance restored.');
      } else {
        await leaveService.approveLeave(row.id);
        setNotice('Leave request approved.');
      }
      dispatch(fetchTeamLeaveRequests());
    } catch (err) {
      setActionError(err.message);
    }
  };

  const submitReasonModal = async (e) => {
    e.preventDefault();
    if (!modal.row || !modal.reason.trim()) return;
    setModal((p) => ({ ...p, saving: true }));
    setActionError('');
    try {
      if (modal.mode === 'reject') {
        await leaveService.rejectLeave(modal.row.id, modal.reason);
        setNotice('Leave request rejected.');
      } else if (modal.mode === 'reject_withdraw') {
        await leaveService.rejectWithdraw(modal.row.id, modal.reason);
        setNotice('Withdraw request rejected.');
      } else if (modal.mode === 'admin_withdraw') {
        await leaveService.adminWithdraw(modal.row.id, modal.reason);
        setNotice('Approved leave force-withdrawn.');
      }
      setModal({ open: false, mode: '', row: null, reason: '', saving: false });
      dispatch(fetchTeamLeaveRequests());
    } catch (err) {
      setActionError(err.message);
      setModal((p) => ({ ...p, saving: false }));
    }
  };

  const handleBulkSubmit = async () => {
    if (!selectedIds.length || !bulkAction) return;
    let rejectionReason = '';
    if (bulkAction === 'reject') {
      rejectionReason = window.prompt('Enter rejection reason for selected requests:') || '';
      if (!rejectionReason.trim()) return;
    }
    setActionError('');
    try {
      const res = await leaveService.bulkAction({ action: bulkAction, ids: selectedIds, rejectionReason });
      setNotice(res.message);
      setSelectedIds([]);
      dispatch(fetchTeamLeaveRequests());
    } catch (err) {
      setActionError(err.message);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="lv-page">
      {notice && <div className="alert alert-success">{notice}</div>}
      {(error || actionError) && <div className="alert alert-danger">{actionError || error}</div>}

      {/* Summary KPI Cards */}
      <div className="lv-4-stats">
        <div className="et-stat-card">
          <div className="et-stat-icon" style={{ background: '#fff8e1', color: '#d97706' }}><Clock size={18} /></div>
          <div>
            <div className="et-stat-label">Pending Review</div>
            <div className="et-stat-value">{stats.pending}</div>
          </div>
        </div>
        <div className="et-stat-card">
          <div className="et-stat-icon" style={{ background: '#ecfdf5', color: '#16a34a' }}><CheckCircle size={18} /></div>
          <div>
            <div className="et-stat-label">Approved</div>
            <div className="et-stat-value">{stats.approved}</div>
          </div>
        </div>
        <div className="et-stat-card">
          <div className="et-stat-icon" style={{ background: '#fef2f2', color: '#dc2626' }}><XCircle size={18} /></div>
          <div>
            <div className="et-stat-label">Rejected</div>
            <div className="et-stat-value">{stats.rejected}</div>
          </div>
        </div>
        <div className="et-stat-card">
          <div className="et-stat-icon" style={{ background: '#eef2ff', color: '#4154f1' }}><RotateCcw size={18} /></div>
          <div>
            <div className="et-stat-label">Withdraw Requests</div>
            <div className="et-stat-value">{stats.withdrawRequested}</div>
          </div>
        </div>
      </div>

      {/* Pending Review Spotlight */}
      <section className="lv-pending-card">
        <div className="lv-pending-head">
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#92400e', display: 'flex', alignItems: 'center', gap: 7 }}>
              <Clock size={15} /> Pending Review
            </div>
            <div style={{ fontSize: 12, color: '#78350f' }}>
              Review pending leave and withdraw requests. Approving deducts or restores FY leave balance.
            </div>
          </div>
          <span className="et-pill et-pill-amber">{pendingRows.length} awaiting action</span>
        </div>

        {pendingRows.length === 0 ? (
          <div style={{ padding: '18px 16px', fontSize: 13, color: '#15803d', display: 'flex', alignItems: 'center', gap: 7 }}>
            <CheckCircle size={15} /> No pending leave requests awaiting review.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="et-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Leave Type</th>
                  <th>Period</th>
                  <th>Days</th>
                  <th>Reason</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {pendingRows.map((r, i) => (
                  <tr key={r.id}>
                    <td>{i + 1}</td>
                    <td>
                      <div style={{ fontWeight: 700, color: '#1a2347' }}>{r.employeeName}</div>
                      <div style={{ fontSize: 11, color: '#6b7591' }}>{r.employeeCode || '—'}</div>
                    </td>
                    <td>{r.departmentName}</td>
                    <td>
                      <strong>{r.leaveTypeName}</strong>
                      {r.status === 'withdraw_requested' && (
                        <div><span className="et-pill et-pill-blue">Withdraw Req</span></div>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      {r.startDate}{r.endDate !== r.startDate ? ` -> ${r.endDate}` : ''}
                    </td>
                    <td><span className="et-pill et-pill-blue">{r.totalDays}</span></td>
                    <td style={{ maxWidth: 220, fontSize: 12 }}>
                      {r.status === 'withdraw_requested' ? r.withdrawReason || r.reason : r.reason}
                    </td>
                    <td>
                      {r.isOwnRequest ? (
                        <span className="et-pill et-pill-gray">Own request</span>
                      ) : r.canDecide ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="et-icon-btn"
                            style={{ color: '#16a34a', borderColor: '#bbf7d0' }}
                            title="Approve"
                            onClick={() => handleApprove(r)}
                          >
                            <Check size={14} />
                          </button>
                          <button
                            type="button"
                            className="et-icon-btn danger"
                            title="Reject"
                            onClick={() =>
                              setModal({
                                open: true,
                                mode: r.status === 'withdraw_requested' ? 'reject_withdraw' : 'reject',
                                row: r,
                                reason: '',
                                saving: false,
                              })
                            }
                          >
                            <XIcon size={14} />
                          </button>
                        </div>
                      ) : (
                        <span className="et-pill et-pill-gray">View only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Full Leave Requests Table */}
      <div className="et-card">
        <div className="et-card-head">
          <h5 className="et-head-title">
            <span className="et-head-icon"><CalendarCheck size={16} /></span>
            All Leave Requests ({filteredRows.length})
          </h5>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            {selectedIds.length > 0 && (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', background: '#f0f3ff', padding: '4px 8px', borderRadius: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#4154f1' }}>{selectedIds.length} selected</span>
                <select
                  value={bulkAction}
                  onChange={(e) => setBulkAction(e.target.value)}
                  style={{ border: '1px solid #c7d2fe', borderRadius: 6, padding: '3px 7px', fontSize: 12 }}
                >
                  <option value="">Select Action</option>
                  <option value="approve">Approve</option>
                  <option value="reject">Reject</option>
                  <option value="cancel">Cancel</option>
                </select>
                <button type="button" className="et-btn-primary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={handleBulkSubmit}>
                  Apply
                </button>
              </div>
            )}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ border: '1.5px solid #dce2ee', borderRadius: 8, padding: '6px 10px', fontSize: 12.5 }}
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="withdraw_requested">Withdraw Requested</option>
              <option value="withdrawn">Withdrawn</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1.5px solid #dce2ee', borderRadius: 8, padding: '5px 10px', background: '#f8f9fc' }}>
              <Search size={14} color="#9aa3b5" />
              <input
                type="text"
                placeholder="Search employee or type..."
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
                <th style={{ width: 32 }}></th>
                <th>Employee</th>
                <th>Leave Type</th>
                <th>Period</th>
                <th>Days</th>
                <th>Status</th>
                <th>Reviewer / Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 30 }}>Loading requests...</td></tr>
              ) : filteredRows.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 30, color: '#9aa3b5' }}>No leave requests found.</td></tr>
              ) : (
                filteredRows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {r.canDecide && (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(r.id)}
                          onChange={() => toggleSelect(r.id)}
                        />
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, color: '#1a2347' }}>{r.employeeName}</div>
                      <div style={{ fontSize: 11.5, color: '#6b7591' }}>{r.departmentName}</div>
                    </td>
                    <td>
                      <div><strong>{r.leaveTypeName}</strong></div>
                      <span className={`et-pill ${r.isPaid ? 'et-pill-green' : 'et-pill-gray'}`}>
                        {r.isPaid ? 'Paid' : 'Unpaid'}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      {r.startDate}{r.endDate !== r.startDate ? ` -> ${r.endDate}` : ''}
                    </td>
                    <td><span className="et-pill et-pill-blue">{r.totalDays}</span></td>
                    <td>
                      <span className={`et-pill ${STATUS_BADGE[r.status] || 'et-pill-gray'}`}>
                        {String(r.status).replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td style={{ fontSize: 12, maxWidth: 230 }}>
                      <div>{r.approvedByName || '—'}</div>
                      {r.rejectionReason && <div style={{ color: '#dc2626' }}>Reason: {r.rejectionReason}</div>}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {r.canForceWithdraw && (
                          <button
                            type="button"
                            className="et-btn-secondary"
                            style={{ color: '#b45309', borderColor: '#fde68a', padding: '4px 9px', fontSize: 11.5 }}
                            onClick={() =>
                              setModal({ open: true, mode: 'admin_withdraw', row: r, reason: '', saving: false })
                            }
                          >
                            <RotateCcw size={12} /> Force Withdraw
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modal.open && (
        <div
          className="et-modal-overlay"
          onClick={() => setModal({ open: false, mode: '', row: null, reason: '', saving: false })}
        >
          <div className="et-modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3>
                {modal.mode === 'admin_withdraw'
                  ? 'Admin Force Withdraw'
                  : modal.mode === 'reject_withdraw'
                  ? 'Reject Withdraw Request'
                  : 'Reject Leave Request'}
              </h3>
              <button
                type="button"
                className="et-icon-btn"
                onClick={() => setModal({ open: false, mode: '', row: null, reason: '', saving: false })}
              >
                <XIcon size={15} />
              </button>
            </div>
            <form onSubmit={submitReasonModal}>
              <div className="et-modal-body">
                <p style={{ fontSize: 12.5, color: '#6b7591', marginTop: 0 }}>
                  {modal.row?.employeeName} — {modal.row?.leaveTypeName} ({modal.row?.startDate})
                </p>
                <div className="et-field">
                  <label>Reason *</label>
                  <textarea
                    rows={3}
                    value={modal.reason}
                    onChange={(e) => setModal((p) => ({ ...p, reason: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <div className="et-modal-footer">
                <button
                  type="button"
                  className="et-btn-secondary"
                  onClick={() => setModal({ open: false, mode: '', row: null, reason: '', saving: false })}
                >
                  Cancel
                </button>
                <button type="submit" className="et-btn-primary" style={{ background: '#dc2626' }} disabled={modal.saving}>
                  {modal.saving ? 'Saving...' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
