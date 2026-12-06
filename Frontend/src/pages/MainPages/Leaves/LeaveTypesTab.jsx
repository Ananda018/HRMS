import { useEffect, useState } from 'react';
import { Sliders, Plus, ChevronDown, Save, Trash2, Settings, X, Check } from 'lucide-react';
import { leaveService } from '../../../services/leaveService';
import '../Projects/projects.css';
import './leaves.css';

const WEEKDAYS = [
  [0, 'Sun'],
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
  [6, 'Sat'],
];

export function LeaveTypesTab() {
  const [fyId, setFyId] = useState('');
  const [data, setData] = useState({ financialYears: [], selectedFy: null, leaveTypes: [], settings: null });
  const [openIds, setOpenIds] = useState({});
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({
    leaveTypeName: '',
    daysAllowed: 12,
    isPaid: true,
    colour: '#4154f1',
    description: '',
  });

  const [showSettings, setShowSettings] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    applySandwichRule: false,
    weeklyOffDays: [0],
    allowUserWithdraw: true,
    withdrawMode: 'approval_required',
    userWithdrawBeforeDays: 1,
    adminWithdrawPastDays: 30,
  });

  const load = async (targetFy = fyId) => {
    setLoading(true);
    setError('');
    try {
      const res = await leaveService.listTypesWithPolicies(targetFy || undefined);
      setData(res.data);
      if (res.data.selectedFy && !fyId) {
        setFyId(String(res.data.selectedFy.id));
      }
      if (res.data.settings) setSettingsForm(res.data.settings);

      const nextDrafts = {};
      (res.data.leaveTypes || []).forEach((lt) => {
        nextDrafts[lt.id] = {
          leaveTypeName: lt.leaveTypeName,
          isPaid: lt.isPaid,
          colour: lt.colour || '#4154f1',
          description: lt.description || '',
          status: lt.status,
          daysAllowed: lt.policy ? lt.policy.daysAllowed : lt.daysAllowed,
          accrualType: lt.policy?.accrualType || 'upfront',
          prorateForNewJoiners: lt.policy ? lt.policy.prorateForNewJoiners : true,
          carryForwardAllowed: lt.policy ? lt.policy.carryForwardAllowed : false,
          maxCarryDays: lt.policy ? lt.policy.maxCarryDays : 0,
          lapseUnused: lt.policy ? lt.policy.lapseUnused : true,
        };
      });
      setDrafts(nextDrafts);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(fyId);
  }, [fyId]);

  const updateDraft = (id, patch) => {
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  };

  const saveBasic = async (ltId) => {
    const d = drafts[ltId];
    setSavingKey(`basic-${ltId}`);
    setError('');
    setNotice('');
    try {
      await leaveService.updateLeaveType(ltId, {
        leaveTypeName: d.leaveTypeName,
        isPaid: Boolean(d.isPaid),
        colour: d.colour,
        description: d.description,
        status: Number(d.status),
      });
      setNotice(`Saved basic settings for ${d.leaveTypeName}.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingKey('');
    }
  };

  const savePolicy = async (ltId) => {
    const d = drafts[ltId];
    const targetFyId = Number(fyId || data.selectedFy?.id);
    if (!targetFyId) return;
    setSavingKey(`pol-${ltId}`);
    setError('');
    setNotice('');
    try {
      await leaveService.saveFyPolicy({
        financialYearId: targetFyId,
        leaveTypeId: ltId,
        daysAllowed: Number(d.daysAllowed),
        accrualType: d.accrualType,
        prorateForNewJoiners: Boolean(d.prorateForNewJoiners),
        carryForwardAllowed: Boolean(d.carryForwardAllowed),
        maxCarryDays: Number(d.maxCarryDays || 0),
        lapseUnused: Boolean(d.lapseUnused),
      });
      setNotice(`Saved FY policy and synced balances for ${d.leaveTypeName}.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingKey('');
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setSavingKey('add');
    setError('');
    try {
      await leaveService.createLeaveType(addForm);
      setShowAdd(false);
      setAddForm({ leaveTypeName: '', daysAllowed: 12, isPaid: true, colour: '#4154f1', description: '' });
      setNotice('Leave type created.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingKey('');
    }
  };

  const handleDelete = async (lt) => {
    if (!window.confirm(`Delete leave type "${lt.leaveTypeName}"?`)) return;
    setError('');
    try {
      await leaveService.deleteLeaveType(lt.id);
      setNotice('Leave type deleted.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingKey('settings');
    setError('');
    try {
      await leaveService.updateSettings(settingsForm);
      setShowSettings(false);
      setNotice('Company leave policy settings updated.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingKey('');
    }
  };

  const toggleWeekoff = (day) => {
    setSettingsForm((prev) => {
      const has = prev.weeklyOffDays.includes(day);
      return {
        ...prev,
        weeklyOffDays: has ? prev.weeklyOffDays.filter((d) => d !== day) : [...prev.weeklyOffDays, day],
      };
    });
  };

  return (
    <div className="lv-page">
      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="et-card" style={{ padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h5 className="et-head-title">
            <span className="et-head-icon"><Sliders size={16} /></span>
            Leave Types &amp; FY Policies
          </h5>
          <select
            value={fyId}
            onChange={(e) => setFyId(e.target.value)}
            style={{ border: '1.5px solid #dce2ee', borderRadius: 8, padding: '6px 10px', fontSize: 12.5, fontWeight: 600 }}
          >
            {data.financialYears.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} {f.is_active ? '(Active)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="et-btn-secondary" onClick={() => setShowSettings(true)}>
            <Settings size={14} /> Sandwich &amp; Withdraw Settings
          </button>
          <button type="button" className="et-btn-primary" onClick={() => setShowAdd(true)}>
            <Plus size={14} /> Add Leave Type
          </button>
        </div>
      </div>

      {loading ? (
        <div className="et-card" style={{ padding: 30, textAlign: 'center' }}>Loading leave types...</div>
      ) : (
        data.leaveTypes.map((lt) => {
          const isOpen = Boolean(openIds[lt.id]);
          const d = drafts[lt.id] || {};
          const effectiveDays = lt.policy ? lt.policy.daysAllowed : lt.daysAllowed;
          return (
            <div key={lt.id} className="lv-lt-card">
              <div
                className="lv-lt-head"
                onClick={() => setOpenIds((p) => ({ ...p, [lt.id]: !p[lt.id] }))}
              >
                <span style={{ width: 11, height: 11, borderRadius: '50%', background: lt.colour || '#4154f1' }} />
                <span style={{ fontSize: 14.5, fontWeight: 700, color: '#1a2347' }}>{lt.leaveTypeName}</span>
                <span className={`et-pill ${lt.isPaid ? 'et-pill-green' : 'et-pill-amber'}`}>
                  {lt.isPaid ? 'Paid' : 'Unpaid'}
                </span>
                {lt.status === 0 && <span className="et-pill et-pill-gray">Inactive</span>}
                <span style={{ marginLeft: 'auto', fontSize: 12.5, color: '#6b7591', fontWeight: 600 }}>
                  {effectiveDays === -1 ? 'Unlimited days' : `${effectiveDays} days / FY`} ·{' '}
                  {lt.policy?.accrualType === 'monthly' ? 'Monthly accrual' : 'Upfront'}
                </span>
                <ChevronDown
                  size={16}
                  color="#6b7591"
                  style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
                />
              </div>

              {isOpen && (
                <div className="lv-lt-body">
                  <div className="lv-lt-grid">
                    {/* Basic Settings */}
                    <div className="lv-lt-panel">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <strong style={{ fontSize: 12, textTransform: 'uppercase', color: '#1f2a44' }}>Basic Settings</strong>
                        {lt.usageCount === 0 && (
                          <button type="button" className="et-icon-btn danger" title="Delete leave type" onClick={() => handleDelete(lt)}>
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 0.7fr 0.9fr', gap: 8 }}>
                        <div className="et-field">
                          <label>Name</label>
                          <input value={d.leaveTypeName || ''} onChange={(e) => updateDraft(lt.id, { leaveTypeName: e.target.value })} />
                        </div>
                        <div className="et-field">
                          <label>Type</label>
                          <select value={d.isPaid ? '1' : '0'} onChange={(e) => updateDraft(lt.id, { isPaid: e.target.value === '1' })}>
                            <option value="1">Paid</option>
                            <option value="0">Unpaid</option>
                          </select>
                        </div>
                        <div className="et-field">
                          <label>Color</label>
                          <input type="color" value={d.colour || '#4154f1'} onChange={(e) => updateDraft(lt.id, { colour: e.target.value })} style={{ height: 34, padding: 2 }} />
                        </div>
                        <div className="et-field">
                          <label>Active</label>
                          <select value={String(d.status)} onChange={(e) => updateDraft(lt.id, { status: Number(e.target.value) })}>
                            <option value="1">Active</option>
                            <option value="0">Inactive</option>
                          </select>
                        </div>
                      </div>
                      <div className="et-field" style={{ marginTop: 10 }}>
                        <label>Description</label>
                        <input value={d.description || ''} onChange={(e) => updateDraft(lt.id, { description: e.target.value })} />
                      </div>
                      <div style={{ marginTop: 12, textAlign: 'right' }}>
                        <button
                          type="button"
                          className="et-btn-secondary"
                          disabled={savingKey === `basic-${lt.id}`}
                          onClick={() => saveBasic(lt.id)}
                        >
                          <Save size={13} /> {savingKey === `basic-${lt.id}` ? 'Saving...' : 'Save Basic Info'}
                        </button>
                      </div>
                    </div>

                    {/* FY Policy Settings */}
                    <div className="lv-lt-panel">
                      <div style={{ marginBottom: 10 }}>
                        <strong style={{ fontSize: 12, textTransform: 'uppercase', color: '#1f2a44' }}>
                          FY Policy ({data.selectedFy?.name || 'Active FY'})
                        </strong>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                        <div className="et-field">
                          <label>Days Allowed (-1 = Unlimited)</label>
                          <input
                            type="number"
                            min={-1}
                            value={d.daysAllowed ?? 0}
                            onChange={(e) => updateDraft(lt.id, { daysAllowed: e.target.value })}
                          />
                        </div>
                        <div className="et-field">
                          <label>Accrual</label>
                          <select value={d.accrualType || 'upfront'} onChange={(e) => updateDraft(lt.id, { accrualType: e.target.value })}>
                            <option value="upfront">Upfront (Full Quota)</option>
                            <option value="monthly">Monthly Pro-rata</option>
                          </select>
                        </div>
                        <div className="et-field">
                          <label>Max Carry Days</label>
                          <input
                            type="number"
                            min={0}
                            disabled={!d.carryForwardAllowed}
                            value={d.maxCarryDays ?? 0}
                            onChange={(e) => updateDraft(lt.id, { maxCarryDays: e.target.value })}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 10, padding: '8px 10px', background: '#f8fafc', borderRadius: 8, border: '1px solid #edf0f5', fontSize: 12 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={Boolean(d.prorateForNewJoiners)}
                            onChange={(e) => updateDraft(lt.id, { prorateForNewJoiners: e.target.checked })}
                          />
                          Prorate for new joiners (DOJ)
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={Boolean(d.carryForwardAllowed)}
                            onChange={(e) => updateDraft(lt.id, { carryForwardAllowed: e.target.checked })}
                          />
                          Carry-forward allowed
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={Boolean(d.lapseUnused)}
                            onChange={(e) => updateDraft(lt.id, { lapseUnused: e.target.checked })}
                          />
                          Lapse unused
                        </label>
                      </div>

                      <div style={{ marginTop: 12, textAlign: 'right' }}>
                        <button
                          type="button"
                          className="et-btn-primary"
                          disabled={savingKey === `pol-${lt.id}`}
                          onClick={() => savePolicy(lt.id)}
                        >
                          <Save size={13} /> {savingKey === `pol-${lt.id}` ? 'Syncing...' : 'Save FY Policy'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })
      )}

      {showAdd && (
        <div className="et-modal-overlay" onClick={() => setShowAdd(false)}>
          <div className="et-modal-card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3><Plus size={16} color="#4154f1" /> Add Leave Type</h3>
              <button type="button" className="et-icon-btn" onClick={() => setShowAdd(false)}><X size={15} /></button>
            </div>
            <form onSubmit={handleAdd}>
              <div className="et-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="et-field">
                  <label>Leave Type Name *</label>
                  <input value={addForm.leaveTypeName} onChange={(e) => setAddForm({ ...addForm, leaveTypeName: e.target.value })} required />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.7fr', gap: 10 }}>
                  <div className="et-field">
                    <label>Days Allowed (-1 = Unlimited)</label>
                    <input type="number" min={-1} value={addForm.daysAllowed} onChange={(e) => setAddForm({ ...addForm, daysAllowed: e.target.value })} required />
                  </div>
                  <div className="et-field">
                    <label>Payment</label>
                    <select value={addForm.isPaid ? '1' : '0'} onChange={(e) => setAddForm({ ...addForm, isPaid: e.target.value === '1' })}>
                      <option value="1">Paid</option>
                      <option value="0">Unpaid</option>
                    </select>
                  </div>
                  <div className="et-field">
                    <label>Color</label>
                    <input type="color" value={addForm.colour} onChange={(e) => setAddForm({ ...addForm, colour: e.target.value })} style={{ height: 36, padding: 2 }} />
                  </div>
                </div>
                <div className="et-field">
                  <label>Description</label>
                  <textarea rows={2} value={addForm.description} onChange={(e) => setAddForm({ ...addForm, description: e.target.value })} />
                </div>
              </div>
              <div className="et-modal-footer">
                <button type="button" className="et-btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="et-btn-primary" disabled={savingKey === 'add'}>
                  {savingKey === 'add' ? 'Creating...' : 'Create Leave Type'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSettings && (
        <div className="et-modal-overlay" onClick={() => setShowSettings(false)}>
          <div className="et-modal-card" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3><Settings size={16} color="#4154f1" /> Company Leave Rules</h3>
              <button type="button" className="et-icon-btn" onClick={() => setShowSettings(false)}><X size={15} /></button>
            </div>
            <form onSubmit={handleSaveSettings}>
              <div className="et-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(settingsForm.applySandwichRule)}
                    onChange={(e) => setSettingsForm({ ...settingsForm, applySandwichRule: e.target.checked })}
                  />
                  <span><strong>Sandwich Rule Enabled</strong> (count weekoffs/holidays inside leave ranges)</span>
                </label>

                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#6b7591', marginBottom: 6 }}>
                    Company Weekly Off Days
                  </label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {WEEKDAYS.map(([val, lbl]) => {
                      const active = settingsForm.weeklyOffDays.includes(val);
                      return (
                        <button
                          key={val}
                          type="button"
                          className={`tb-dept-pill ${active ? 'active' : ''}`}
                          onClick={() => toggleWeekoff(val)}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <hr style={{ border: 0, borderTop: '1px solid #eef0f6', margin: '4px 0' }} />

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(settingsForm.allowUserWithdraw)}
                    onChange={(e) => setSettingsForm({ ...settingsForm, allowUserWithdraw: e.target.checked })}
                  />
                  <span><strong>Allow employees to withdraw approved leave</strong></span>
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                  <div className="et-field">
                    <label>Withdraw Mode</label>
                    <select value={settingsForm.withdrawMode} onChange={(e) => setSettingsForm({ ...settingsForm, withdrawMode: e.target.value })}>
                      <option value="approval_required">Approval Required</option>
                      <option value="direct">Direct (Instant)</option>
                    </select>
                  </div>
                  <div className="et-field">
                    <label>User Min Days Before</label>
                    <input type="number" min={0} value={settingsForm.userWithdrawBeforeDays} onChange={(e) => setSettingsForm({ ...settingsForm, userWithdrawBeforeDays: e.target.value })} />
                  </div>
                  <div className="et-field">
                    <label>Admin Past Days</label>
                    <input type="number" min={0} value={settingsForm.adminWithdrawPastDays} onChange={(e) => setSettingsForm({ ...settingsForm, adminWithdrawPastDays: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="et-modal-footer">
                <button type="button" className="et-btn-secondary" onClick={() => setShowSettings(false)}>Cancel</button>
                <button type="submit" className="et-btn-primary" disabled={savingKey === 'settings'}>
                  <Check size={14} /> {savingKey === 'settings' ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
