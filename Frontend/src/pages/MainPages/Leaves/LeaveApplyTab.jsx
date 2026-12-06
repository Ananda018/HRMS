import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Calendar, Send, Infinity as InfinityIcon, Ban, X, AlertTriangle, Info } from 'lucide-react';
import { fetchApplyOverview } from '../../../features/leaves/leavesSlice';
import { leaveService } from '../../../services/leaveService';
import '../Projects/projects.css';
import './leaves.css';

function fmtDays(d) {
  const n = Math.round(Number(d || 0) * 100) / 100;
  return String(n);
}

export function LeaveApplyTab() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { applyOverview, loading, error } = useSelector((s) => s.leaves);

  const [selectedType, setSelectedType] = useState(null);
  const [dayType, setDayType] = useState('full');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [halfDate, setHalfDate] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    dispatch(fetchApplyOverview());
  }, [dispatch]);

  const holidaySet = useMemo(
    () => new Set(applyOverview?.holidayDates || []),
    [applyOverview?.holidayDates]
  );
  const weekoffSet = useMemo(
    () => new Set((applyOverview?.weeklyOffDays || [0]).map(Number)),
    [applyOverview?.weeklyOffDays]
  );

  const previewDays = useMemo(() => {
    if (!applyOverview) return 0;
    const sandwich = Boolean(applyOverview.sandwichRule);
    if (dayType === 'half') {
      if (!halfDate) return 0;
      if (sandwich) return 0.5;
      const dt = new Date(halfDate + 'T00:00:00Z');
      if (weekoffSet.has(dt.getUTCDay()) || holidaySet.has(halfDate)) return 0;
      return 0.5;
    }
    if (!startDate || !endDate || endDate < startDate) return 0;
    const s = new Date(startDate + 'T00:00:00Z');
    const e = new Date(endDate + 'T00:00:00Z');
    if (sandwich) {
      return Math.round((e - s) / 86400000) + 1;
    }
    let count = 0;
    const cur = new Date(s);
    while (cur <= e) {
      const iso = cur.toISOString().slice(0, 10);
      if (!weekoffSet.has(cur.getUTCDay()) && !holidaySet.has(iso)) count += 1;
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    return count;
  }, [applyOverview, dayType, halfDate, startDate, endDate, holidaySet, weekoffSet]);

  const openModal = (lt) => {
    if (!lt.isUnlimited && lt.remaining <= 0) return;
    const today = new Date().toISOString().slice(0, 10);
    setSelectedType(lt);
    setDayType('full');
    setStartDate(today);
    setEndDate(today);
    setHalfDate(today);
    setReason('');
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedType) return;
    setSaving(true);
    setFormError('');
    try {
      await leaveService.applyLeave({
        leaveTypeId: selectedType.id,
        dayType,
        startDate: dayType === 'half' ? halfDate : startDate,
        endDate: dayType === 'half' ? halfDate : endDate,
        reason,
      });
      setSelectedType(null);
      setNotice('Leave application submitted successfully.');
      dispatch(fetchApplyOverview());
      setTimeout(() => navigate('/leaves'), 600);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const insufficient =
    selectedType && !selectedType.isUnlimited && previewDays > Number(selectedType.remaining || 0);

  return (
    <div className="lv-page">
      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {applyOverview?.activeFy && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
          <span className="et-pill et-pill-blue" style={{ padding: '5px 12px', fontSize: 12.5 }}>
            <Calendar size={13} /> {applyOverview.activeFy.name}
          </span>
          <span style={{ fontSize: 12.5, color: '#6b7591' }}>
            Balances shown are for the active financial year ({applyOverview.activeFy.start_date} to{' '}
            {applyOverview.activeFy.end_date})
          </span>
        </div>
      )}

      {loading && !applyOverview ? (
        <div className="et-card" style={{ padding: 36, textAlign: 'center' }}>Loading leave types...</div>
      ) : !(applyOverview?.leaveTypes || []).length ? (
        <div className="alert alert-warning">
          No active leave types are configured. Ask your administrator to configure Leave Types.
        </div>
      ) : (
        <div className="lv-cards-grid">
          {applyOverview.leaveTypes.map((lt) => {
            const disabled = !lt.isUnlimited && Number(lt.remaining || 0) <= 0;
            const usedPct =
              lt.totalDays > 0 ? Math.min(100, Math.round((lt.usedDays / lt.totalDays) * 100)) : 0;
            return (
              <div
                key={lt.id}
                className={`lv-type-card ${disabled ? 'disabled' : ''}`}
                style={{ borderTopColor: lt.colour || '#4154f1' }}
                onClick={() => openModal(lt)}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#1a2347' }}>{lt.leaveTypeName}</div>
                      {lt.description && (
                        <div style={{ fontSize: 11.5, color: '#6b7591', marginTop: 2 }}>{lt.description}</div>
                      )}
                    </div>
                    <span className={`et-pill ${lt.isPaid ? 'et-pill-green' : 'et-pill-gray'}`}>
                      {lt.isPaid ? 'Paid' : 'Unpaid'}
                    </span>
                  </div>

                  {lt.isUnlimited ? (
                    <div style={{ margin: '10px 0' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <span className="et-pill et-pill-blue">
                          <InfinityIcon size={12} /> Unlimited
                        </span>
                        <span style={{ fontSize: 12, color: '#6b7591' }}>
                          Used: <strong>{fmtDays(lt.usedDays)}</strong> day(s)
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: '#6b7591' }}>No balance cap · apply for any duration</div>
                    </div>
                  ) : (
                    <div style={{ margin: '10px 0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <span style={{ color: '#6b7591' }}>Used: <strong>{fmtDays(lt.usedDays)}</strong></span>
                        <span style={{ fontWeight: 700, color: lt.remaining <= 2 ? '#dc2626' : '#16a34a' }}>
                          {fmtDays(lt.remaining)} remaining
                        </span>
                      </div>
                      <div className="lv-progress-track">
                        <div
                          className="lv-progress-fill"
                          style={{
                            width: `${usedPct}%`,
                            background: usedPct >= 80 ? '#dc2626' : usedPct >= 50 ? '#d97706' : '#16a34a',
                          }}
                        />
                      </div>
                      <div style={{ fontSize: 11.5, color: '#6b7591' }}>
                        {fmtDays(lt.totalDays)} days total
                        {lt.carryForwardDays > 0 && ` · ${fmtDays(lt.carryForwardDays)} carried forward`}
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 6 }}>
                    {lt.carryForwardAllowed && <span className="et-pill et-pill-blue">Carry-forward</span>}
                    {lt.accrualType === 'monthly' && <span className="et-pill et-pill-amber">Monthly Accrual</span>}
                  </div>

                  {disabled && (
                    <div style={{ fontSize: 12, color: '#dc2626', fontWeight: 700, marginTop: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Ban size={13} /> Leave limit reached
                    </div>
                  )}
                </div>

                <div style={{ marginTop: 14, paddingTop: 10, borderTop: '1px solid #eef0f6' }}>
                  <button
                    type="button"
                    disabled={disabled}
                    className="et-btn-primary"
                    style={{ width: '100%', justifyContent: 'center', opacity: disabled ? 0.5 : 1 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      openModal(lt);
                    }}
                  >
                    <Send size={13} /> Apply
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedType && (
        <div className="et-modal-overlay" onClick={() => setSelectedType(null)}>
          <div className="et-modal-card" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3><Calendar size={16} color="#4154f1" /> Apply for {selectedType.leaveTypeName}</h3>
              <button type="button" className="et-icon-btn" onClick={() => setSelectedType(null)}><X size={15} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="et-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                {formError && <div className="alert alert-danger">{formError}</div>}

                <div style={{ background: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: 8, padding: '8px 12px', fontSize: 12.5, color: '#3730a3', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Info size={14} />
                  <span>
                    {selectedType.isUnlimited
                      ? `${selectedType.leaveTypeName} — Unlimited days — ${selectedType.isPaid ? 'Paid' : 'Unpaid'}`
                      : `${selectedType.leaveTypeName} — ${fmtDays(selectedType.remaining)} day(s) remaining — ${selectedType.isPaid ? 'Paid' : 'Unpaid'}`}
                  </span>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#6b7591', marginBottom: 5 }}>
                    Leave Duration *
                  </label>
                  <div className="lv-duration-toggle">
                    <button
                      type="button"
                      className={`lv-duration-btn ${dayType === 'full' ? 'active' : ''}`}
                      onClick={() => setDayType('full')}
                    >
                      Full Day
                    </button>
                    <button
                      type="button"
                      className={`lv-duration-btn ${dayType === 'half' ? 'active' : ''}`}
                      onClick={() => setDayType('half')}
                    >
                      Half Day (0.5)
                    </button>
                  </div>
                </div>

                {dayType === 'half' ? (
                  <div className="et-field">
                    <label>Half Leave Date *</label>
                    <input type="date" value={halfDate} onChange={(e) => setHalfDate(e.target.value)} required />
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div className="et-field">
                      <label>From Date *</label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => {
                          setStartDate(e.target.value);
                          if (endDate < e.target.value) setEndDate(e.target.value);
                        }}
                        required
                      />
                    </div>
                    <div className="et-field">
                      <label>To Date *</label>
                      <input type="date" min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
                    </div>
                  </div>
                )}

                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 12px', fontSize: 12.5 }}>
                  {applyOverview?.sandwichRule ? (
                    <>Days applied: <strong>{fmtDays(previewDays)}</strong> <span style={{ color: '#6b7591' }}>(sandwich rule active — weekoffs included)</span></>
                  ) : (
                    <>Working days applied: <strong>{fmtDays(previewDays)}</strong> <span style={{ color: '#6b7591' }}>(weekoffs & holidays excluded)</span></>
                  )}
                </div>

                {insufficient && (
                  <div style={{ background: '#fff8e1', border: '1px solid #ffe082', borderRadius: 8, padding: '8px 12px', fontSize: 12.5, color: '#b45309', display: 'flex', alignItems: 'center', gap: 7 }}>
                    <AlertTriangle size={14} />
                    <span>Requested {fmtDays(previewDays)} day(s) exceeds remaining {fmtDays(selectedType.remaining)} day(s).</span>
                  </div>
                )}

                <div className="et-field">
                  <label>Reason *</label>
                  <textarea
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Briefly describe the reason for your leave..."
                    required
                  />
                </div>
              </div>

              <div className="et-modal-footer">
                <button type="button" className="et-btn-secondary" onClick={() => setSelectedType(null)}>Cancel</button>
                <button type="submit" className="et-btn-primary" disabled={saving || insufficient || previewDays <= 0}>
                  <Send size={13} /> {saving ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
