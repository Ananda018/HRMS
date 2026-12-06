import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { History, Plus, Clock, CheckCircle, XCircle, RotateCcw, X } from 'lucide-react';
import { fetchMyLeaveHistory } from '../../../features/leaves/leavesSlice';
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
  adjusted: 'et-pill-blue',
};

export function LeaveHistoryTab({ onGoApply }) {
  const dispatch = useDispatch();
  const { history, loading, error } = useSelector((s) => s.leaves);

  const [withdrawModal, setWithdrawModal] = useState({ open: false, item: null, reason: '', saving: false });
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    dispatch(fetchMyLeaveHistory());
  }, [dispatch]);

  const handleCancel = async (item) => {
    if (!window.confirm('Cancel this pending leave request?')) return;
    setActionError('');
    try {
      await leaveService.cancelLeave(item.id);
      setNotice('Leave request cancelled.');
      dispatch(fetchMyLeaveHistory());
    } catch (err) {
      setActionError(err.message);
    }
  };

  const submitWithdraw = async (e) => {
    e.preventDefault();
    if (!withdrawModal.item) return;
    setWithdrawModal((p) => ({ ...p, saving: true }));
    setActionError('');
    try {
      const res = await leaveService.requestWithdraw(withdrawModal.item.id, withdrawModal.reason);
      setNotice(res.message || 'Withdraw processed.');
      setWithdrawModal({ open: false, item: null, reason: '', saving: false });
      dispatch(fetchMyLeaveHistory());
    } catch (err) {
      setActionError(err.message);
      setWithdrawModal((p) => ({ ...p, saving: false }));
    }
  };

  const counts = history.counts || { total: 0, pending: 0, approved: 0, rejected: 0 };
  const items = history.items || [];

  return (
    <div className="lv-page">
      {notice && <div className="alert alert-success">{notice}</div>}
      {(error || actionError) && <div className="alert alert-danger">{actionError || error}</div>}

      <div className="et-card">
        <div className="et-card-head">
          <div>
            <h5 className="et-head-title">
              <span className="et-head-icon"><History size={16} /></span>
              My Leave History
            </h5>
            <div style={{ fontSize: 12, color: '#6b7591', marginTop: 3 }}>
              Track submitted applications, approval status, withdrawals, and admin balance adjustments.
            </div>
          </div>
          <button type="button" className="et-btn-primary" onClick={onGoApply}>
            <Plus size={14} /> Apply Leave
          </button>
        </div>

        <div style={{ padding: '10px 18px', background: '#f6f7fa', borderBottom: '1px solid #e1e6ef', display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 12.5, color: '#59637b' }}>
          <span><History size={13} style={{ verticalAlign: 'middle', color: '#4154f1' }} /> Total Applications: <strong>{counts.total}</strong></span>
          <span><Clock size={13} style={{ verticalAlign: 'middle', color: '#d97706' }} /> Pending: <strong>{counts.pending}</strong></span>
          <span><CheckCircle size={13} style={{ verticalAlign: 'middle', color: '#16a34a' }} /> Approved: <strong>{counts.approved}</strong></span>
          <span><XCircle size={13} style={{ verticalAlign: 'middle', color: '#dc2626' }} /> Rejected: <strong>{counts.rejected}</strong></span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="et-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Leave Type</th>
                <th>Period</th>
                <th>Days</th>
                <th>Reason / Audit Note</th>
                <th>Status</th>
                <th>Reviewer</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 30 }}>Loading leave history...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: '#9aa3b5' }}>No leave history found yet.</td></tr>
              ) : (
                items.map((row, idx) => (
                  <tr key={row.id}>
                    <td>{idx + 1}</td>
                    <td>
                      <div style={{ fontWeight: 700, color: '#1a2347' }}>{row.leaveTypeName}</div>
                      <span className={`et-pill ${row.isPaid ? 'et-pill-green' : 'et-pill-gray'}`} style={{ marginTop: 2 }}>
                        {row.isPaid ? 'Paid' : 'Unpaid'}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      {row.startDate}
                      {row.endDate && row.endDate !== row.startDate ? ` -> ${row.endDate}` : ''}
                      {row.dayType === 'half' && <div style={{ fontSize: 11, color: '#4154f1' }}>Half Day</div>}
                    </td>
                    <td>
                      <span className="et-pill et-pill-blue">
                        {row.historyEventType === 'manual_adjust' && row.totalDays > 0 ? `+${row.totalDays}` : row.totalDays}
                      </span>
                    </td>
                    <td style={{ maxWidth: 280, fontSize: 12.5 }}>
                      <div>{row.reason || '—'}</div>
                      {row.rejectionReason && (
                        <div style={{ fontSize: 11.5, color: '#dc2626', marginTop: 3 }}>
                          Rejection note: {row.rejectionReason}
                        </div>
                      )}
                      {row.withdrawRejectionReason && (
                        <div style={{ fontSize: 11.5, color: '#dc2626', marginTop: 3 }}>
                          Withdraw rejected: {row.withdrawRejectionReason}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`et-pill ${STATUS_BADGE[row.status] || 'et-pill-gray'}`}>
                        {String(row.status).replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td style={{ fontSize: 12 }}>{row.approvedByName || '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {row.canCancel && (
                          <button
                            type="button"
                            className="et-btn-secondary"
                            style={{ color: '#dc2626', borderColor: '#fecaca', padding: '4px 9px' }}
                            onClick={() => handleCancel(row)}
                          >
                            Cancel
                          </button>
                        )}
                        {row.canWithdraw && (
                          <button
                            type="button"
                            className="et-btn-secondary"
                            style={{ color: '#4154f1', borderColor: '#c7d2fe', padding: '4px 9px' }}
                            onClick={() => setWithdrawModal({ open: true, item: row, reason: '', saving: false })}
                          >
                            <RotateCcw size={12} /> Withdraw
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

      {withdrawModal.open && (
        <div
          className="et-modal-overlay"
          onClick={() => setWithdrawModal({ open: false, item: null, reason: '', saving: false })}
        >
          <div className="et-modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3><RotateCcw size={16} color="#4154f1" /> Withdraw Approved Leave</h3>
              <button
                type="button"
                className="et-icon-btn"
                onClick={() => setWithdrawModal({ open: false, item: null, reason: '', saving: false })}
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={submitWithdraw}>
              <div className="et-modal-body">
                <p style={{ fontSize: 12.5, color: '#6b7591', marginTop: 0 }}>
                  Withdraw <strong>{withdrawModal.item?.leaveTypeName}</strong> ({withdrawModal.item?.startDate}).
                  {history.settings?.withdrawMode === 'direct'
                    ? ' Balance will be restored immediately.'
                    : ' Your manager/admin will review this withdraw request.'}
                </p>
                <div className="et-field">
                  <label>Withdraw Reason *</label>
                  <textarea
                    rows={3}
                    value={withdrawModal.reason}
                    onChange={(e) => setWithdrawModal((p) => ({ ...p, reason: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <div className="et-modal-footer">
                <button
                  type="button"
                  className="et-btn-secondary"
                  onClick={() => setWithdrawModal({ open: false, item: null, reason: '', saving: false })}
                >
                  Cancel
                </button>
                <button type="submit" className="et-btn-primary" disabled={withdrawModal.saving}>
                  {withdrawModal.saving ? 'Submitting...' : 'Submit Withdraw'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
