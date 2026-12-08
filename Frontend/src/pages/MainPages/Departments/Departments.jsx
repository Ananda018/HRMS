import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Building2, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { userService } from '../../../services/userService';

export function Departments() {
  const { user: currentUser } = useSelector((state) => state.auth);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [name, setName] = useState('');
  const [status, setStatus] = useState('active');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const isSuperAdmin = currentUser?.roleName === 'SUPER ADMIN';
  const canCreate = isSuperAdmin || currentUser?.permissions?.departments?.includes('create');
  const canEdit = isSuperAdmin || currentUser?.permissions?.departments?.includes('edit');

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await userService.listDepartments();
      setDepartments(res.data?.departments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const openCreate = () => {
    setError('');
    setNotice('');
    setEditingDept(null);
    setConfirmDeleteId(null);
    setName('');
    setStatus('active');
    setShowForm(true);
  };

  const openEdit = (dept) => {
    setError('');
    setNotice('');
    setConfirmDeleteId(null);
    setEditingDept(dept);
    setName(dept.name || '');
    setStatus(dept.status || 'active');
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingDept(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      if (editingDept) {
        await userService.updateDepartment(editingDept.id, {
          name: name.trim(),
          status,
        });
        setNotice(`Updated department "${name.trim()}".`);
      } else {
        await userService.createDepartment({ name: name.trim() });
        setNotice(`Created department "${name.trim()}".`);
      }
      closeForm();
      await loadDepartments();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (dept) => {
    setError('');
    setNotice('');
    try {
      await userService.deleteDepartment(dept.id);
      setNotice(`Deleted department "${dept.name}".`);
      setConfirmDeleteId(null);
      await loadDepartments();
    } catch (err) {
      setError(err.message);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter((d) => String(d.name || '').toLowerCase().includes(q));
  }, [departments, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h1 className="page-title">Departments</h1>
          <p className="page-subtitle">
            Create and manage company departments used across employees, attendance reports, and permissions.
          </p>
        </div>

        {canCreate && (
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Add Department
          </button>
        )}
      </div>

      {error && <div className="alert-error">{error}</div>}
      {notice && <div className="alert-success">{notice}</div>}

      {showForm && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Building2 size={17} color="#4154f1" />
              {editingDept ? `Edit Department: ${editingDept.name}` : 'Create New Department'}
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="card-body">
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Department Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Engineering, HR, Sales, Operations"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={120}
                />
              </div>

              {editingDept && (
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    className="form-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              )}
            </div>

            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={closeForm}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingDept ? 'Save Changes' : 'Create Department'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 12 }}>
          <h2 className="card-title">All Departments ({filtered.length})</h2>
          <div style={{ position: 'relative', minWidth: 230 }}>
            <Search
              size={14}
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
              style={{ paddingLeft: 32, height: 36 }}
              placeholder="Search department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Department Name</th>
                <th>Employees</th>
                <th>Status</th>
                <th>Created</th>
                {canEdit && <th style={{ textAlign: 'right' }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={canEdit ? 6 : 5} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    Loading departments...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 6 : 5} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No departments found. Click Add Department to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((dept, idx) => {
                  const confirming = confirmDeleteId === dept.id;
                  return (
                    <tr key={dept.id}>
                      <td>{idx + 1}</td>
                      <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{dept.name}</td>
                      <td>
                        <span className="badge badge-neutral" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Users size={11} /> {dept.employeeCount ?? 0}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            dept.status === 'inactive' ? 'badge-neutral' : 'badge-success'
                          }`}
                        >
                          {dept.status || 'active'}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>
                        {dept.created_at ? new Date(dept.created_at).toLocaleDateString() : '—'}
                      </td>
                      {canEdit && (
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
                                onClick={() => handleDelete(dept)}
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
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{ padding: '6px 10px', fontSize: 12 }}
                                onClick={() => openEdit(dept)}
                              >
                                <Pencil size={13} /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{
                                  padding: '6px 10px',
                                  fontSize: 12,
                                  color: 'var(--danger-text)',
                                  borderColor: 'var(--danger-border)',
                                }}
                                onClick={() => setConfirmDeleteId(dept.id)}
                              >
                                <Trash2 size={13} /> Delete
                              </button>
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
