import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { UserPlus, Pencil, Trash2 } from 'lucide-react';
import {
  clearEmployeesError,
  createEmployee,
  deleteEmployee,
  fetchTeamData,
  updateEmployee,
} from '../../../features/employees/employeesSlice';
import { attendanceService } from '../../../services/attendanceService';
import { userService } from '../../../services/userService';

const emptyForm = (defaultRoleId = '') => ({
  name: '',
  email: '',
  password: '',
  employeeCode: '',
  roleId: defaultRoleId,
  departmentId: '',
  managerId: '',
  doj: new Date().toISOString().slice(0, 10),
  status: 'active',
  isScreenshotUser: false,
  workMode: 'WFO',
  isMobileAttendanceEnabled: true,
  shiftId: '',
  weekoffPolicyId: '',
});

export function Employees() {
  const dispatch = useDispatch();
  const { user: currentUser } = useSelector((state) => state.auth);
  const { users, roles, departments, loading, saving, error } = useSelector((state) => state.employees);

  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [notice, setNotice] = useState('');
  const [shifts, setShifts] = useState([]);
  const [weekoffPolicies, setWeekoffPolicies] = useState([]);
  const [addingDept, setAddingDept] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [deptError, setDeptError] = useState('');
  const [form, setForm] = useState(emptyForm());

  useEffect(() => {
    dispatch(fetchTeamData());
    Promise.all([
      attendanceService.listShifts().catch(() => ({ data: { shifts: [] } })),
      attendanceService.listWeekoffPolicies().catch(() => ({ data: { policies: [] } })),
    ]).then(([sRes, pRes]) => {
      setShifts(sRes.data?.shifts || []);
      setWeekoffPolicies(pRes.data?.policies || []);
    });
  }, [dispatch]);

  const isSuperAdmin = currentUser?.roleName === 'SUPER ADMIN';
  const canCreate = isSuperAdmin || currentUser?.permissions?.employees?.includes('create');
  const canEdit = isSuperAdmin || currentUser?.permissions?.employees?.includes('edit');
  const canDelete = isSuperAdmin || currentUser?.permissions?.employees?.includes('delete');
  const canCreateDepartment =
    isSuperAdmin || currentUser?.permissions?.departments?.includes('create');

  const handleQuickCreateDepartment = async () => {
    const trimmed = newDeptName.trim();
    if (trimmed.length < 2) {
      setDeptError('Enter at least 2 characters.');
      return;
    }
    setDeptError('');
    try {
      const res = await userService.createDepartment({ name: trimmed });
      const created = res.data?.department;
      await dispatch(fetchTeamData());
      if (created?.id) {
        setForm((p) => ({ ...p, departmentId: String(created.id) }));
      }
      setNewDeptName('');
      setAddingDept(false);
    } catch (err) {
      setDeptError(err.message);
    }
  };

  const openCreate = () => {
    dispatch(clearEmployeesError());
    setNotice('');
    setEditingUser(null);
    setConfirmDeleteId(null);
    setForm(emptyForm(''));
    setShowForm(true);
  };

  const openEdit = (emp) => {
    dispatch(clearEmployeesError());
    setNotice('');
    setConfirmDeleteId(null);
    setEditingUser(emp);
    setForm({
      name: emp.name || '',
      email: emp.email || '',
      password: '',
      employeeCode: emp.employeeCode || '',
      roleId: String(emp.roleId || ''),
      departmentId: emp.departmentId ? String(emp.departmentId) : '',
      managerId: emp.managerId ? String(emp.managerId) : '',
      doj: emp.doj ? String(emp.doj).slice(0, 10) : new Date().toISOString().slice(0, 10),
      status: emp.status || 'active',
      isScreenshotUser: Boolean(emp.isScreenshotUser),
      workMode: emp.workMode || 'WFO',
      isMobileAttendanceEnabled: emp.isMobileAttendanceEnabled !== false,
      shiftId: emp.shiftId ? String(emp.shiftId) : '',
      weekoffPolicyId: emp.weekoffPolicyId ? String(emp.weekoffPolicyId) : '',
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingUser(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    dispatch(clearEmployeesError());
    setNotice('');

    const basePayload = {
      name: form.name,
      email: form.email,
      employeeCode: form.employeeCode,
      roleId: Number(form.roleId),
      departmentId: form.departmentId ? Number(form.departmentId) : null,
      managerId: form.managerId ? Number(form.managerId) : null,
      doj: form.doj,
      isScreenshotUser: Boolean(form.isScreenshotUser),
      workMode: form.workMode || 'WFO',
      isMobileAttendanceEnabled: Boolean(form.isMobileAttendanceEnabled),
      shiftId: form.shiftId ? Number(form.shiftId) : null,
      weekoffPolicyId: form.weekoffPolicyId ? Number(form.weekoffPolicyId) : null,
    };

    if (editingUser) {
      const updatePayload = {
        id: editingUser.id,
        ...basePayload,
        status: form.status,
      };
      if (form.password) {
        updatePayload.password = form.password;
      }

      const res = await dispatch(updateEmployee(updatePayload));
      if (updateEmployee.fulfilled.match(res)) {
        setNotice(`Updated employee "${res.payload.name}".`);
        closeForm();
      }
      return;
    }

    const res = await dispatch(createEmployee({ ...basePayload, password: form.password }));
    if (createEmployee.fulfilled.match(res)) {
      setNotice(`Created employee "${res.payload.name}".`);
      closeForm();
    }
  };

  const handleDelete = async (emp) => {
    dispatch(clearEmployeesError());
    setNotice('');
    const res = await dispatch(deleteEmployee(emp.id));
    if (deleteEmployee.fulfilled.match(res)) {
      setConfirmDeleteId(null);
      if (editingUser?.id === emp.id) {
        closeForm();
      }
      setNotice(`Deleted employee "${emp.name}".`);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h1 className="page-title">Employees</h1>
          <p className="page-subtitle">
            Manage team members, roles, and reporting managers used for tasks and leave approvals.
          </p>
        </div>

        {canCreate && (
          <button type="button" className="btn btn-primary" onClick={showForm ? closeForm : openCreate}>
            <UserPlus size={16} />
            {showForm ? 'Close Form' : 'Add Employee'}
          </button>
        )}
      </div>

      {error && <div className="alert-error">{error}</div>}
      {notice && <div className="alert-success">{notice}</div>}

      {showForm && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              {editingUser ? `Edit Employee: ${editingUser.name}` : 'New Employee'}
            </h2>
          </div>
          <form onSubmit={handleSubmit} className="card-body">
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: 14,
              }}
            >
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  className="form-input"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Rohan Verma"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Work Email</label>
                <input
                  type="email"
                  className="form-input"
                  required
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="rohan@company.com"
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  {editingUser ? 'New Password (Optional)' : 'Temporary Password'}
                </label>
                <input
                  type="password"
                  className="form-input"
                  required={!editingUser}
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder={editingUser ? 'Leave blank to keep current' : 'Min 6 characters'}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Employee Code</label>
                <input
                  className="form-input"
                  value={form.employeeCode}
                  onChange={(e) => setForm((p) => ({ ...p, employeeCode: e.target.value }))}
                  placeholder="EMP-002"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Role</label>
                <select
                  className="form-select"
                  required
                  value={form.roleId}
                  onChange={(e) => setForm((p) => ({ ...p, roleId: e.target.value }))}
                >
                  <option value="">-- Select Role --</option>
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>{role.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="form-label" style={{ marginBottom: 4 }}>Department</label>
                  {canCreateDepartment && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeptError('');
                        setAddingDept((v) => !v);
                      }}
                      style={{
                        border: 0,
                        background: 'transparent',
                        color: '#4154f1',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      {addingDept ? 'Cancel' : '+ New Department'}
                    </button>
                  )}
                </div>
                <select
                  className="form-select"
                  value={form.departmentId}
                  onChange={(e) => setForm((p) => ({ ...p, departmentId: e.target.value }))}
                >
                  <option value="">-- Select Department --</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>{dept.name}</option>
                  ))}
                </select>
                {addingDept && (
                  <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="New department name"
                      value={newDeptName}
                      onChange={(e) => setNewDeptName(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ whiteSpace: 'nowrap' }}
                      onClick={handleQuickCreateDepartment}
                    >
                      Add
                    </button>
                  </div>
                )}
                {deptError && (
                  <div style={{ color: '#e53935', fontSize: 11.5, marginTop: 4 }}>{deptError}</div>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Reporting Manager</label>
                <select
                  className="form-select"
                  value={form.managerId}
                  onChange={(e) => setForm((p) => ({ ...p, managerId: e.target.value }))}
                >
                  <option value="">-- No Manager --</option>
                  {users
                    .filter((u) => !editingUser || u.id !== editingUser.id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.roleName})
                      </option>
                    ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Date of Joining</label>
                <input
                  type="date"
                  className="form-input"
                  value={form.doj}
                  onChange={(e) => setForm((p) => ({ ...p, doj: e.target.value }))}
                />
              </div>

              {editingUser && (
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    className="form-select"
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              )}

              <div className="form-group" style={{ justifyContent: 'center' }}>
                <label className="form-label">Desktop Screenshot Tracking</label>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid var(--border-input)',
                    background: 'var(--bg-page)',
                    cursor: 'pointer',
                    fontSize: 13,
                    fontWeight: 500,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(form.isScreenshotUser)}
                    onChange={(e) => setForm((p) => ({ ...p, isScreenshotUser: e.target.checked }))}
                    style={{ width: 16, height: 16 }}
                  />
                  <span>Enable Screenshot Capture</span>
                </label>
              </div>

              <div className="form-group">
                <label className="form-label">Work Mode</label>
                <select
                  className="form-select"
                  value={form.workMode}
                  onChange={(e) => setForm((p) => ({ ...p, workMode: e.target.value }))}
                >
                  <option value="WFO">WFO (Office / Geofenced)</option>
                  <option value="WFH">WFH (Work From Home)</option>
                  <option value="HYBRID">Hybrid</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Work Shift</label>
                <select
                  className="form-select"
                  value={form.shiftId}
                  onChange={(e) => setForm((p) => ({ ...p, shiftId: e.target.value }))}
                >
                  <option value="">Default Company Shift</option>
                  {shifts.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.shiftName} ({s.shiftInTime}–{s.shiftOutTime})
                      {s.isDefault ? ' [Default]' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Week-off Policy</label>
                <select
                  className="form-select"
                  value={form.weekoffPolicyId}
                  onChange={(e) => setForm((p) => ({ ...p, weekoffPolicyId: e.target.value }))}
                >
                  <option value="">Default Company Week-off</option>
                  {weekoffPolicies.map((wp) => (
                    <option key={wp.id} value={String(wp.id)}>
                      {wp.policyName}
                      {wp.isDefault ? ' [Default]' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group" style={{ justifyContent: 'center' }}>
                <label className="form-label">Mobile App Attendance</label>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid var(--border-input)',
                    background: 'var(--bg-page)',
                    cursor: 'pointer',
                    fontSize: 13,
                    fontWeight: 500,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(form.isMobileAttendanceEnabled)}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isMobileAttendanceEnabled: e.target.checked }))
                    }
                    style={{ width: 16, height: 16 }}
                  />
                  <span>Allow Mobile Punch In/Out</span>
                </label>
              </div>
            </div>

            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={closeForm}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingUser ? 'Save Changes' : 'Create Employee'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Company Directory ({users.length})</h2>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Department</th>
                <th>Reporting Manager</th>
                <th>Status</th>
                <th>Work Mode</th>
                <th>Screenshots</th>
                {(canEdit || canDelete) && <th style={{ textAlign: 'right' }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={canEdit || canDelete ? 10 : 9} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    Loading employees...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={canEdit || canDelete ? 10 : 9} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No employees found.
                  </td>
                </tr>
              ) : (
                users.map((emp) => {
                  const isSelf = emp.id === currentUser?.id;
                  const confirming = confirmDeleteId === emp.id;

                  return (
                    <tr key={emp.id}>
                      <td>{emp.employeeCode || '—'}</td>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {emp.name} {isSelf && <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>(You)</span>}
                      </td>
                      <td>{emp.email}</td>
                      <td>
                        <span className="badge badge-primary">{emp.roleName}</span>
                      </td>
                      <td>{emp.departmentName || '—'}</td>
                      <td>{emp.managerName || '—'}</td>
                      <td>
                        <span className={`badge ${emp.status === 'active' ? 'badge-success' : 'badge-neutral'}`}>
                          {emp.status}
                        </span>
                      </td>
                      <td>
                        <span className="badge badge-neutral" style={{ marginRight: 4 }}>
                          {emp.workMode || 'WFO'}
                        </span>
                        {emp.shiftName && (
                          <span className="badge badge-primary" style={{ marginRight: 4, fontSize: 10 }}>
                            {emp.shiftName}
                          </span>
                        )}
                        {emp.weekoffPolicyName && (
                          <span className="badge badge-neutral" style={{ marginRight: 4, fontSize: 10 }}>
                            {emp.weekoffPolicyName}
                          </span>
                        )}
                        {emp.isMobileAttendanceEnabled === false && (
                          <span className="badge" style={{ background: '#fee2e2', color: '#b91c1c', fontSize: 10 }}>
                            Mobile Off
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${emp.isScreenshotUser ? 'badge-primary' : 'badge-neutral'}`}>
                          {emp.isScreenshotUser ? 'Tracked' : 'Off'}
                        </span>
                      </td>
                      {(canEdit || canDelete) && (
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
                                onClick={() => handleDelete(emp)}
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
                            <div style={{ display: 'inline-flex', gap: 8 }}>
                              {canEdit && (
                                <button
                                  type="button"
                                  className="btn btn-outline"
                                  style={{ padding: '6px 10px', fontSize: 12 }}
                                  onClick={() => openEdit(emp)}
                                >
                                  <Pencil size={13} /> Edit
                                </button>
                              )}
                              {canDelete && !isSelf && (
                                <button
                                  type="button"
                                  className="btn btn-outline"
                                  style={{
                                    padding: '6px 10px',
                                    fontSize: 12,
                                    color: 'var(--danger-text)',
                                    borderColor: 'var(--danger-border)',
                                  }}
                                  onClick={() => setConfirmDeleteId(emp.id)}
                                >
                                  <Trash2 size={13} /> Delete
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
