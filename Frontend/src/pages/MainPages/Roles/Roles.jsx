import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ShieldPlus, Pencil, Trash2, Lock } from 'lucide-react';
import {
  clearRolesError,
  createRole,
  deleteRole,
  fetchRoles,
  updateRole,
} from '../../../features/roles/rolesSlice';

export function Roles() {
  const dispatch = useDispatch();
  const { user: currentUser } = useSelector((state) => state.auth);
  const { items: roles, catalog, loading, saving, error } = useSelector((state) => state.roles);

  const [editingRole, setEditingRole] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [roleName, setRoleName] = useState('');
  const [permissions, setPermissions] = useState({});
  const [notice, setNotice] = useState('');

  useEffect(() => {
    dispatch(fetchRoles());
  }, [dispatch]);

  const isSuperAdmin = currentUser?.roleName === 'SUPER ADMIN';
  const canCreate = isSuperAdmin || currentUser?.permissions?.roles?.includes('create');
  const canEdit = isSuperAdmin || currentUser?.permissions?.roles?.includes('edit');
  const canDelete = isSuperAdmin || currentUser?.permissions?.roles?.includes('delete');

  const openCreate = () => {
    dispatch(clearRolesError());
    setNotice('');
    setEditingRole(null);
    setRoleName('');
    setPermissions({
      employees: ['view'],
      departments: ['view'],
      tasks: ['view', 'create'],
      leaves: ['apply'],
    });
    setShowForm(true);
  };

  const openEdit = (role) => {
    dispatch(clearRolesError());
    setNotice('');
    setEditingRole(role);
    setRoleName(role.name);
    setPermissions(role.permissions || {});
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingRole(null);
  };

  const toggleAction = (moduleKey, actionKey) => {
    setPermissions((prev) => {
      const current = new Set(prev[moduleKey] || []);
      if (current.has(actionKey)) {
        current.delete(actionKey);
      } else {
        current.add(actionKey);
      }
      const next = { ...prev };
      if (current.size === 0) {
        delete next[moduleKey];
      } else {
        next[moduleKey] = [...current];
      }
      return next;
    });
  };

  const toggleModuleAll = (moduleDef) => {
    setPermissions((prev) => {
      const current = prev[moduleDef.module] || [];
      const allKeys = moduleDef.actions.map((a) => a.key);
      const allSelected = allKeys.every((k) => current.includes(k));
      const next = { ...prev };
      if (allSelected) {
        delete next[moduleDef.module];
      } else {
        next[moduleDef.module] = allKeys;
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    dispatch(clearRolesError());
    setNotice('');

    if (editingRole) {
      const payload = editingRole.isSystem
        ? { id: editingRole.id, permissions }
        : { id: editingRole.id, name: roleName, permissions };
      const res = await dispatch(updateRole(payload));
      if (updateRole.fulfilled.match(res)) {
        setNotice(`Updated role "${res.payload.name}".`);
        closeForm();
      }
      return;
    }

    const res = await dispatch(createRole({ name: roleName, permissions }));
    if (createRole.fulfilled.match(res)) {
      setNotice(`Created role "${res.payload.name}".`);
      closeForm();
    }
  };

  const handleDelete = async (role) => {
    dispatch(clearRolesError());
    setNotice('');
    const res = await dispatch(deleteRole(role.id));
    if (deleteRole.fulfilled.match(res)) {
      setNotice(`Deleted role "${role.name}".`);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h1 className="page-title">Roles &amp; Permissions</h1>
          <p className="page-subtitle">
            Create custom company roles and control module access for Employees, Tasks, and Leaves.
          </p>
        </div>

        {canCreate && (
          <button type="button" className="btn btn-primary" onClick={showForm ? closeForm : openCreate}>
            <ShieldPlus size={16} />
            {showForm ? 'Close Editor' : 'Create Role'}
          </button>
        )}
      </div>

      {error && <div className="alert-error">{error}</div>}
      {notice && <div className="alert-success">{notice}</div>}

      {showForm && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              {editingRole ? `Edit Role: ${editingRole.name}` : 'Create New Role'}
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="form-group" style={{ maxWidth: 360 }}>
              <label className="form-label" htmlFor="role-name-input">Role Name</label>
              <input
                id="role-name-input"
                className="form-input"
                required
                disabled={Boolean(editingRole?.isSystem)}
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder="e.g. HR Executive, Team Lead"
              />
              {editingRole?.isSystem && (
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Default role names are fixed, but you can customize permissions below.
                </span>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: 14,
              }}
            >
              {catalog.map((moduleDef) => {
                const selected = permissions[moduleDef.module] || [];
                const allSelected =
                  moduleDef.actions.length > 0 &&
                  moduleDef.actions.every((a) => selected.includes(a.key));

                return (
                  <div
                    key={moduleDef.module}
                    style={{
                      border: '1px solid var(--border-default)',
                      borderRadius: 10,
                      padding: 14,
                      background: '#fbfcfe',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 10,
                        paddingBottom: 8,
                        borderBottom: '1px solid var(--border-light)',
                      }}
                    >
                      <strong style={{ color: 'var(--text-primary)', fontSize: 13 }}>
                        {moduleDef.label}
                      </strong>
                      <button
                        type="button"
                        onClick={() => toggleModuleAll(moduleDef)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary)',
                          fontSize: 11.5,
                          fontWeight: 600,
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        {allSelected ? 'Clear all' : 'Select all'}
                      </button>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {moduleDef.actions.map((action) => (
                        <label
                          key={action.key}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            fontSize: 12.5,
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={selected.includes(action.key)}
                            onChange={() => toggleAction(moduleDef.module, action.key)}
                          />
                          <span>{action.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={closeForm}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingRole ? 'Save Changes' : 'Create Role'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Company Roles ({roles.length})</h2>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Role Name</th>
                <th>Type</th>
                <th>Assigned Employees</th>
                <th>Granted Modules</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    Loading roles...
                  </td>
                </tr>
              ) : (
                roles.map((role) => {
                  const isLockedAdmin = role.name.toUpperCase() === 'SUPER ADMIN';
                  const grantedModules = Object.entries(role.permissions || {}).filter(
                    ([, actions]) => Array.isArray(actions) && actions.length > 0
                  );

                  return (
                    <tr key={role.id}>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{role.name}</td>
                      <td>
                        <span className={`badge ${role.isSystem ? 'badge-primary' : 'badge-neutral'}`}>
                          {role.isSystem ? 'System' : 'Custom'}
                        </span>
                      </td>
                      <td>{role.assignedUsersCount}</td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {grantedModules.length === 0 ? (
                            <span style={{ color: 'var(--text-muted)' }}>No grants</span>
                          ) : (
                            grantedModules.map(([mod, actions]) => (
                              <span key={mod} className="badge badge-neutral">
                                {mod}: {actions.length}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {isLockedAdmin ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              fontSize: 12,
                              color: 'var(--text-muted)',
                            }}
                          >
                            <Lock size={13} /> Protected
                          </span>
                        ) : (
                          <div style={{ display: 'inline-flex', gap: 8 }}>
                            {canEdit && (
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{ padding: '6px 10px', fontSize: 12 }}
                                onClick={() => openEdit(role)}
                              >
                                <Pencil size={13} /> Edit
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{
                                  padding: '6px 10px',
                                  fontSize: 12,
                                  color: 'var(--danger-text)',
                                  borderColor: 'var(--danger-border)',
                                }}
                                onClick={() => handleDelete(role)}
                              >
                                <Trash2 size={13} /> Delete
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
    </div>
  );
}
