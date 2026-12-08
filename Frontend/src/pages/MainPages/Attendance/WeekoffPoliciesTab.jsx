import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Lightbulb,
  Pencil,
  Plus,
  Save,
  Search,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { attendanceService } from '../../../services/attendanceService';

const DAYS = [
  { id: '0', label: 'Sunday' },
  { id: '1', label: 'Monday' },
  { id: '2', label: 'Tuesday' },
  { id: '3', label: 'Wednesday' },
  { id: '4', label: 'Thursday' },
  { id: '5', label: 'Friday' },
  { id: '6', label: 'Saturday' },
];

const OCCURRENCES = [
  { key: '1', label: '1st' },
  { key: '2', label: '2nd' },
  { key: '3', label: '3rd' },
  { key: '4', label: '4th' },
  { key: '5', label: '5th' },
];

function emptyRules() {
  const out = {};
  for (const d of DAYS) {
    out[d.id] = { 1: 'none', 2: 'none', 3: 'none', 4: 'none', 5: 'none' };
  }
  return out;
}

function normalizeRules(raw = {}) {
  const base = emptyRules();
  if (!raw || typeof raw !== 'object') return base;
  for (const d of DAYS) {
    const src = raw[d.id] || {};
    for (const occ of OCCURRENCES) {
      const val = src[occ.key];
      base[d.id][occ.key] = val === 'full' || val === 'half' ? val : 'none';
    }
  }
  return base;
}

function summarizePolicyRules(rawRules = {}) {
  const parts = [];
  for (const d of DAYS) {
    const dayObj = rawRules?.[d.id] || {};
    const fullList = [];
    const halfList = [];
    for (const occ of OCCURRENCES) {
      if (dayObj[occ.key] === 'full') fullList.push(occ.label);
      else if (dayObj[occ.key] === 'half') halfList.push(occ.label);
    }
    if (fullList.length || halfList.length) {
      const sub = [];
      if (fullList.length === 5) sub.push('Full: All');
      else if (fullList.length) sub.push(`Full: ${fullList.join(', ')}`);
      if (halfList.length === 5) sub.push('Half: All');
      else if (halfList.length) sub.push(`Half: ${halfList.join(', ')}`);
      parts.push(`${d.label} (${sub.join(' | ')})`);
    }
  }
  return parts.length ? parts.join(' · ') : 'All working days (No custom week-off)';
}

export function WeekoffPoliciesTab({
  policies = [],
  employees = [],
  allowUserWeekoffApply,
  onChangeAllowUserWeekoffApply,
  onSaveGeneralWeekoffSetting,
  savingPolicy,
  onReload,
  onError,
  onNotice,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState(null);
  const [policyName, setPolicyName] = useState('');
  const [rules, setRules] = useState(emptyRules);
  const [isDefault, setIsDefault] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignPolicyId, setAssignPolicyId] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [empSearch, setEmpSearch] = useState('');
  const [assigning, setAssigning] = useState(false);

  const openAdd = () => {
    onError('');
    onNotice('');
    setEditingPolicy(null);
    setPolicyName('');
    setRules(emptyRules());
    setIsDefault(false);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (policy) => {
    onError('');
    onNotice('');
    setEditingPolicy(policy);
    setPolicyName(policy.policyName || '');
    setRules(normalizeRules(policy.rules));
    setIsDefault(Boolean(policy.isDefault));
    setIsActive(Boolean(policy.isActive));
    setModalOpen(true);
  };

  const applyPreset = (preset) => {
    const next = emptyRules();
    if (preset === 'sunday') {
      for (const occ of OCCURRENCES) next['0'][occ.key] = 'full';
      if (!policyName.trim()) setPolicyName('Sunday Off');
    } else if (preset === 'sat24_sun') {
      for (const occ of OCCURRENCES) next['0'][occ.key] = 'full';
      next['6']['2'] = 'full';
      next['6']['4'] = 'full';
      if (!policyName.trim()) setPolicyName('2nd & 4th Saturday + Sunday Off');
    } else if (preset === 'sat_sun') {
      for (const occ of OCCURRENCES) {
        next['0'][occ.key] = 'full';
        next['6'][occ.key] = 'full';
      }
      if (!policyName.trim()) setPolicyName('Saturday & Sunday Off');
    }
    setRules(next);
  };

  const setDayRowAll = (dayId, type) => {
    setRules((prev) => ({
      ...prev,
      [dayId]: { 1: type, 2: type, 3: type, 4: type, 5: type },
    }));
  };

  const handleSaveCalendar = async (e) => {
    e.preventDefault();
    if (!policyName.trim()) return;
    setSubmitting(true);
    onError('');
    onNotice('');
    try {
      const payload = {
        policyName: policyName.trim(),
        rules,
        isDefault: Boolean(isDefault),
        isActive: Boolean(isActive),
      };
      if (editingPolicy) {
        await attendanceService.updateWeekoffPolicy(editingPolicy.id, payload);
        onNotice(`Updated week-off policy "${payload.policyName}".`);
      } else {
        await attendanceService.createWeekoffPolicy(payload);
        onNotice(`Created week-off policy "${payload.policyName}".`);
      }
      setModalOpen(false);
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetDefault = async (policy) => {
    onError('');
    onNotice('');
    try {
      await attendanceService.updateWeekoffPolicy(policy.id, { isDefault: true });
      onNotice(`"${policy.policyName}" is now the default week-off policy.`);
      await onReload();
    } catch (err) {
      onError(err.message);
    }
  };

  const handleDelete = async (policy) => {
    onError('');
    onNotice('');
    try {
      await attendanceService.deleteWeekoffPolicy(policy.id);
      onNotice(`Deleted week-off policy "${policy.policyName}".`);
      setConfirmDeleteId(null);
      await onReload();
    } catch (err) {
      onError(err.message);
    }
  };

  const openBulkAssign = () => {
    onError('');
    onNotice('');
    const def = policies.find((p) => p.isDefault) || policies[0];
    setAssignPolicyId(def ? String(def.id) : '');
    setSelectedUserIds([]);
    setEmpSearch('');
    setAssignOpen(true);
  };

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        String(e.employeeCode || '').toLowerCase().includes(q) ||
        String(e.departmentName || '').toLowerCase().includes(q)
    );
  }, [employees, empSearch]);

  const toggleUserSelection = (id) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkAssignSubmit = async (e) => {
    e.preventDefault();
    if (selectedUserIds.length === 0) {
      onError('Select at least one employee to assign.');
      return;
    }
    setAssigning(true);
    onError('');
    onNotice('');
    try {
      await attendanceService.assignWeekoffPolicy({
        policyId: assignPolicyId ? Number(assignPolicyId) : null,
        userIds: selectedUserIds,
      });
      onNotice(`Assigned week-off policy to ${selectedUserIds.length} employee(s).`);
      setAssignOpen(false);
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* User Week-off Apply Setting (from weekoff-settings/index.php) */}
      <form onSubmit={onSaveGeneralWeekoffSetting} className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CalendarDays size={17} color="#0d9488" />
            <h2 className="card-title" style={{ margin: 0 }}>
              User Week-off Apply Permission
            </h2>
          </div>
          <button type="submit" className="btn btn-primary" disabled={savingPolicy}>
            <Save size={14} /> {savingPolicy ? 'Saving...' : 'Save Permission'}
          </button>
        </div>
        <div className="card-body" style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)' }}>
            Allow users to apply week-off?
          </span>
          <div style={{ display: 'flex', gap: 18 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13.5 }}>
              <input
                type="radio"
                name="allowUserWeekoffApply"
                checked={allowUserWeekoffApply === true}
                onChange={() => onChangeAllowUserWeekoffApply(true)}
              />
              <span>Yes</span>
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13.5 }}>
              <input
                type="radio"
                name="allowUserWeekoffApply"
                checked={allowUserWeekoffApply === false}
                onChange={() => onChangeAllowUserWeekoffApply(false)}
              />
              <span>No</span>
            </label>
          </div>
        </div>
      </form>

      {/* Week-off Policies List Bar (from weekoff-policies/list.php) */}
      <div className="att-profile-bar">
        <div className="att-emp-identity">
          <div className="att-avatar" style={{ background: '#eefaf8', color: '#0d9488', borderColor: '#bae6fd' }}>
            <CalendarDays size={18} />
          </div>
          <div>
            <div className="att-emp-name">{policies.length} Custom Week-off Policies</div>
            <div className="att-emp-meta">
              Define per-occurrence week-offs (Full off, Half off, or Working) and assign them to employees.
            </div>
          </div>
        </div>

        <div className="att-profile-controls">
          <button type="button" className="btn btn-outline" onClick={openBulkAssign}>
            <Users size={14} /> Bulk User Assign
          </button>
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <Plus size={14} /> Add Week-off Calendar
          </button>
        </div>
      </div>

      {/* Policies Table */}
      <div className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Week-off Calendar Name</th>
                <th>Week-off Calendar Rule</th>
                <th>Assigned</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {policies.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No week-off policies created yet. Click Add Week-off Calendar to create one.
                  </td>
                </tr>
              ) : (
                policies.map((p, idx) => {
                  const confirming = confirmDeleteId === p.id;
                  return (
                    <tr key={p.id}>
                      <td>{idx + 1}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <strong style={{ color: 'var(--text-primary)' }}>{p.policyName}</strong>
                          {p.isDefault && (
                            <span className="badge badge-primary" style={{ fontSize: 10 }}>
                              Default
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ maxWidth: 420, fontSize: 12, color: 'var(--text-secondary)' }}>
                        {summarizePolicyRules(p.rules)}
                      </td>
                      <td>
                        <span className="badge badge-neutral">
                          <Users size={11} /> {p.assignedCount}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${p.isActive ? 'badge-success' : 'badge-neutral'}`}>
                          {p.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {confirming ? (
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-outline"
                              style={{
                                padding: '5px 9px',
                                fontSize: 12,
                                color: 'var(--danger-text)',
                                borderColor: 'var(--danger-border)',
                              }}
                              onClick={() => handleDelete(p)}
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline"
                              style={{ padding: '5px 9px', fontSize: 12 }}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            {!p.isDefault && (
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{ padding: '5px 9px', fontSize: 12 }}
                                onClick={() => handleSetDefault(p)}
                              >
                                <Star size={12} /> Set Default
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-outline"
                              style={{ padding: '5px 9px', fontSize: 12 }}
                              onClick={() => openEdit(p)}
                            >
                              <Pencil size={12} /> Edit
                            </button>
                            {!p.isDefault && (
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{
                                  padding: '5px 9px',
                                  fontSize: 12,
                                  color: 'var(--danger-text)',
                                  borderColor: 'var(--danger-border)',
                                }}
                                onClick={() => setConfirmDeleteId(p.id)}
                              >
                                <Trash2 size={12} /> Delete
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Custom Week-off Calendar Modal (matching weekoff-policies/add-edit.php) */}
      {modalOpen && (
        <div className="att-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div
            className="att-modal-card"
            style={{ maxWidth: 820 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <CalendarDays size={18} color="#4154f1" />
                <div>
                  <h3 className="card-title" style={{ margin: 0 }}>
                    {editingPolicy ? `Edit Week-off Calendar: ${editingPolicy.policyName}` : 'Add Week-off Calendar'}
                  </h3>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    Configure Working, Full off, or Half off for every weekday and occurrence in the month.
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '6px 8px' }}
                onClick={() => setModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handleSaveCalendar}
              className="card-body"
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              {/* Setup Tips from weekoff-policies/add-edit.php */}
              <div className="wop-tip-grid">
                <div className="wop-tip-item">
                  <strong>
                    <Lightbulb size={12} style={{ verticalAlign: -1, marginRight: 4, color: '#4154f1' }} />
                    Keep names simple.
                  </strong>
                  <span>Use names like Sunday Off or 2nd &amp; 4th Saturday.</span>
                </div>
                <div className="wop-tip-item">
                  <strong>Choose every occurrence.</strong>
                  <span>Set all five occurrences when a weekday is always off.</span>
                </div>
                <div className="wop-tip-item">
                  <strong>Select the right day type.</strong>
                  <span>Each occurrence can be Working, Full off, or Half off.</span>
                </div>
                <div className="wop-tip-item">
                  <strong>Assign after saving.</strong>
                  <span>Use Bulk User Assign or Employees to apply policies.</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <div className="form-group" style={{ flex: '1 1 260px' }}>
                  <label className="form-label">
                    Week-off Calendar Name <span style={{ color: '#e53935' }}>*</span>
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Example: 2nd & 4th Saturday + Sunday Off"
                    value={policyName}
                    onChange={(e) => setPolicyName(e.target.value)}
                    required
                  />
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ fontSize: 11.5, padding: '7px 10px' }}
                    onClick={() => applyPreset('sunday')}
                  >
                    Every Sunday
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ fontSize: 11.5, padding: '7px 10px' }}
                    onClick={() => applyPreset('sat24_sun')}
                  >
                    2nd &amp; 4th Sat + Sun
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ fontSize: 11.5, padding: '7px 10px' }}
                    onClick={() => applyPreset('sat_sun')}
                  >
                    Sat &amp; Sun
                  </button>
                </div>
              </div>

              {/* 7 x 5 Week-off Occurrences Matrix */}
              <div className="wop-matrix-wrap">
                <div className="wop-matrix-head">
                  <div>Day</div>
                  {OCCURRENCES.map((occ) => (
                    <div key={occ.key}>{occ.label}</div>
                  ))}
                </div>

                {DAYS.map((day) => {
                  const row = rules[day.id] || {};
                  const allFull = OCCURRENCES.every((occ) => row[occ.key] === 'full');
                  return (
                    <div key={day.id} className="wop-day-row">
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 13, color: '#1a2347' }}>{day.label}</div>
                        <button
                          type="button"
                          style={{
                            border: 0,
                            background: 'transparent',
                            padding: 0,
                            fontSize: 10.5,
                            fontWeight: 600,
                            color: '#4154f1',
                            cursor: 'pointer',
                          }}
                          onClick={() => setDayRowAll(day.id, allFull ? 'none' : 'full')}
                        >
                          {allFull ? 'Clear row' : 'Mark all Full off'}
                        </button>
                      </div>

                      {OCCURRENCES.map((occ) => {
                        const val = row[occ.key] || 'none';
                        return (
                          <div key={occ.key} className={`wop-occ-box wop-type-${val}`}>
                            <select
                              className="wop-occ-select"
                              value={val}
                              onChange={(e) =>
                                setRules((prev) => ({
                                  ...prev,
                                  [day.id]: { ...prev[day.id], [occ.key]: e.target.value },
                                }))
                              }
                            >
                              <option value="none">Working</option>
                              <option value="full">Full off</option>
                              <option value="half">Half off</option>
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: '#fff0f0', color: '#dc2626', border: '1px solid #ffcdd2' }}>
                    Full off
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: '#fff8e1', color: '#d97706', border: '1px solid #ffe082' }}>
                    Half off
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: '#ecfdf5', color: '#16a34a', border: '1px solid #bbf7d0' }}>
                    Working
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 16 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13 }}>
                    <input
                      type="checkbox"
                      checked={isDefault}
                      onChange={(e) => setIsDefault(e.target.checked)}
                    />
                    <span>Set as company default</span>
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13 }}>
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                    />
                    <span>Active</span>
                  </label>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <Save size={14} />{' '}
                  {submitting ? 'Saving...' : editingPolicy ? 'Save Changes' : 'Add Week-off Calendar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk User Assign Modal (matching weekoff-policies/user-assignments.php) */}
      {assignOpen && (
        <div className="att-modal-backdrop" onClick={() => setAssignOpen(false)}>
          <div className="att-modal-card" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Users size={18} color="#4154f1" />
                <div>
                  <h3 className="card-title" style={{ margin: 0 }}>
                    Bulk User Assign Week-off Policy
                  </h3>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    Choose a custom week-off calendar and apply it to selected employees.
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '6px 8px' }}
                onClick={() => setAssignOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleBulkAssignSubmit} className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Select Week-off Policy</label>
                <select
                  className="form-select"
                  value={assignPolicyId}
                  onChange={(e) => setAssignPolicyId(e.target.value)}
                >
                  <option value="">Use Company Default Policy</option>
                  {policies.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.policyName} {p.isDefault ? '(Default)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Search
                    size={14}
                    style={{
                      position: 'absolute',
                      left: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-secondary)',
                    }}
                  />
                  <input
                    type="search"
                    className="form-input"
                    style={{ paddingLeft: 32 }}
                    placeholder="Search employees..."
                    value={empSearch}
                    onChange={(e) => setEmpSearch(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ fontSize: 12 }}
                  onClick={() => setSelectedUserIds(filteredEmployees.map((e) => e.id))}
                >
                  Select All
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ fontSize: 12 }}
                  onClick={() => setSelectedUserIds([])}
                >
                  Clear
                </button>
              </div>

              <div
                style={{
                  maxHeight: 280,
                  overflowY: 'auto',
                  border: '1px solid var(--border-color)',
                  borderRadius: 10,
                }}
              >
                {filteredEmployees.map((emp) => {
                  const checked = selectedUserIds.includes(emp.id);
                  return (
                    <label
                      key={emp.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '10px 14px',
                        borderBottom: '1px solid #f1f5f9',
                        cursor: 'pointer',
                        background: checked ? '#f5f7ff' : '#ffffff',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleUserSelection(emp.id)}
                        />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>{emp.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {[emp.employeeCode, emp.departmentName].filter(Boolean).join(' · ') || 'Employee'}
                          </div>
                        </div>
                      </div>
                      <span className="badge badge-neutral" style={{ fontSize: 10.5 }}>
                        {emp.weekoffPolicyName || 'Default'}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {selectedUserIds.length} employee(s) selected
                </span>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="btn btn-outline" onClick={() => setAssignOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={assigning || selectedUserIds.length === 0}>
                    <CheckCircle2 size={14} /> {assigning ? 'Assigning...' : 'Assign Policy'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
