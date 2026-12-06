import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { FolderKanban, Plus, Pencil, Trash2, ListChecks, Search, X, Clock } from 'lucide-react';
import { fetchProjects } from '../../../features/projects/projectsSlice';
import { fetchBootstrapMasters } from '../../../features/masters/mastersSlice';
import { fetchTeamData } from '../../../features/employees/employeesSlice';
import { projectService } from '../../../services/projectService';
import './projects.css';

const emptyProject = (defaultStatusId = '') => ({
  name: '',
  description: '',
  statusId: defaultStatusId,
  type: 'Own',
  clientId: '',
  projectTimeType: 'Onetime',
  estimatedHours: 0,
  hourMonth: 0,
  startDate: '',
  deadline: '',
  parentId: '',
  spocId: '',
  temporaryUrl: '',
  permanentUrl: '',
  billable: 2,
  active: 0,
});

export function Projects() {
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const { items: projects, loading, error: sliceError } = useSelector((s) => s.projects);
  const { projectStatuses, clients } = useSelector((s) => s.masters);
  const { users } = useSelector((s) => s.employees);

  const perms = user?.permissions?.projects || [];
  const isSA = user?.roleName === 'SUPER ADMIN';
  const canCreate = isSA || perms.includes('create');
  const canEdit = isSA || perms.includes('edit');
  const canDelete = isSA || perms.includes('delete');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyProject());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const reload = () => dispatch(fetchProjects());

  useEffect(() => {
    dispatch(fetchProjects());
    dispatch(fetchBootstrapMasters());
    dispatch(fetchTeamData());
  }, [dispatch]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyProject(''));
    setError('');
    setShowModal(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name || '',
      description: p.description || '',
      statusId: p.statusId ? String(p.statusId) : '',
      type: p.type || 'Own',
      clientId: p.clientId ? String(p.clientId) : '',
      projectTimeType: p.projectTimeType || 'Onetime',
      estimatedHours: p.estimatedHours ?? 0,
      hourMonth: p.hourMonth ?? 0,
      startDate: p.startDate || '',
      deadline: p.deadline || '',
      parentId: p.parentId ? String(p.parentId) : '',
      spocId: p.spocId ? String(p.spocId) : '',
      temporaryUrl: p.temporaryUrl || '',
      permanentUrl: p.permanentUrl || '',
      billable: p.billable ?? 2,
      active: p.active ?? 0,
    });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        statusId: Number(form.statusId),
        clientId: form.clientId ? Number(form.clientId) : null,
        parentId: form.parentId ? Number(form.parentId) : null,
        spocId: form.spocId ? Number(form.spocId) : null,
        estimatedHours: Number(form.estimatedHours || 0),
        hourMonth: Number(form.hourMonth || 0),
        billable: Number(form.billable),
        active: Number(form.active),
      };
      if (editing) {
        await projectService.updateProject(editing.id, payload);
        setNotice('Project updated successfully.');
      } else {
        await projectService.createProject(payload);
        setNotice('Project created successfully.');
      }
      setShowModal(false);
      await reload();
      dispatch(fetchBootstrapMasters());
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete project "${p.name}"?`)) return;
    try {
      await projectService.deleteProject(p.id);
      setNotice('Project deleted.');
      await reload();
    } catch (err) {
      setError(err.message);
    }
  };

  const filtered = projects.filter((p) => {
    if (statusFilter && String(p.statusId) !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      (p.clientName || '').toLowerCase().includes(q) ||
      (p.statusName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="et-page">
      <div className="pagetitle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h1>Projects</h1>
          <nav>
            <ol className="breadcrumb">
              <li className="breadcrumb-item">Home</li>
              <li className="breadcrumb-item">Project Management</li>
              <li className="breadcrumb-item active">Projects</li>
            </ol>
          </nav>
        </div>
        {canCreate && (
          <button type="button" className="et-btn-primary" onClick={openCreate}>
            <Plus size={15} /> Add Project
          </button>
        )}
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {(error || sliceError) && <div className="alert alert-danger">{error || sliceError}</div>}

      <div className="et-card">
        <div className="et-card-head">
          <h5 className="et-head-title">
            <span className="et-head-icon"><FolderKanban size={16} /></span>
            Projects ({filtered.length})
          </h5>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ border: '1.5px solid #dce2ee', borderRadius: 8, padding: '6px 10px', fontSize: 12.5 }}
            >
              <option value="">All Statuses</option>
              {projectStatuses.map((ps) => (
                <option key={ps.id} value={String(ps.id)}>{ps.name}</option>
              ))}
            </select>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1.5px solid #dce2ee', borderRadius: 8, padding: '5px 10px', background: '#f8f9fc' }}>
              <Search size={14} color="#9aa3b5" />
              <input
                type="text"
                placeholder="Search projects..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: 13 }}
              />
            </div>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="et-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Project & Client</th>
                <th>Type / Status</th>
                <th>Time & Booked</th>
                <th>Task Backlog</th>
                <th>Billing / State</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 30 }}>Loading projects...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 30, color: '#9aa3b5' }}>No projects found.</td></tr>
              ) : (
                filtered.map((p, idx) => (
                  <tr key={p.id}>
                    <td>{idx + 1}</td>
                    <td>
                      <div style={{ fontWeight: 700, color: '#1a2347' }}>{p.name}</div>
                      <div style={{ fontSize: 12, color: '#6b7591' }}>
                        {p.clientName ? `${p.clientName}${p.clientCompany ? ` (${p.clientCompany})` : ''}` : 'Internal / No Client'}
                      </div>
                      {p.spocName && <div style={{ fontSize: 11, color: '#6b7591' }}>SPOC: {p.spocName}</div>}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        <span className="et-pill et-pill-blue">{p.statusName}</span>
                        <span className="et-pill et-pill-gray">{p.type}</span>
                      </div>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      <div>
                        <strong>{p.projectTimeType === 'Monthlytime' ? 'Monthly:' : 'Fixed:'}</strong>{' '}
                        {p.projectTimeType === 'Monthlytime' ? `${p.hourMonth}h/mo` : `${p.estimatedHours}h`}
                      </div>
                      <div style={{ color: '#4154f1', fontWeight: 600 }}>
                        <Clock size={11} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                        This Mo: {p.currentMonthBooking} · Total: {p.totalBooked}
                      </div>
                    </td>
                    <td>
                      <Link
                        to={`/projects/${p.id}/tasks`}
                        className="et-btn-secondary"
                        style={{ padding: '4px 10px', fontSize: 11.5 }}
                      >
                        <ListChecks size={13} />
                        Task List ({p.completedTaskCount}/{p.taskCount})
                      </Link>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                        <span className={`et-pill ${p.billable === 2 ? 'et-pill-green' : 'et-pill-red'}`}>
                          {p.billable === 2 ? 'Billable' : 'Non-Billable'}
                        </span>
                        <span className={`et-pill ${p.active === 0 ? 'et-pill-green' : 'et-pill-gray'}`}>
                          {p.active === 0 ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {canEdit && (
                          <button type="button" className="et-icon-btn" title="Edit project" onClick={() => openEdit(p)}>
                            <Pencil size={14} />
                          </button>
                        )}
                        {canDelete && (
                          <button type="button" className="et-icon-btn danger" title="Delete project" onClick={() => handleDelete(p)}>
                            <Trash2 size={14} />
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

      {showModal && (
        <div className="et-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="et-modal-card" style={{ maxWidth: 780 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3><FolderKanban size={16} /> {editing ? 'Edit Project' : 'Add Project'}</h3>
              <button type="button" className="et-icon-btn" onClick={() => setShowModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="et-modal-body">
                {error && <div className="alert alert-danger" style={{ marginBottom: 12 }}>{error}</div>}
                <div className="et-form-grid">
                  <div className="et-field" style={{ gridColumn: 'span 2' }}>
                    <label>Project Name *</label>
                    <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                  </div>
                  <div className="et-field">
                    <label>Project Status *</label>
                    <select value={form.statusId} onChange={(e) => setForm({ ...form, statusId: e.target.value })} required>
                      <option value="">Select Status</option>
                      {projectStatuses.map((ps) => (
                        <option key={ps.id} value={ps.id}>{ps.name}</option>
                      ))}
                    </select>
                    {projectStatuses.length === 0 && (
                      <div style={{ fontSize: 11, color: '#b45309', marginTop: 4 }}>
                        No statuses found. Add one in Master Settings -&gt; Project Status.
                      </div>
                    )}
                  </div>
                  <div className="et-field">
                    <label>Client</label>
                    <select value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
                      <option value="">— No Client / Internal —</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}{c.companyName ? ` (${c.companyName})` : ''}</option>
                      ))}
                    </select>
                  </div>
                  <div className="et-field">
                    <label>Ownership Type</label>
                    <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                      <option value="Own">Own</option>
                      <option value="Prospect">Prospect</option>
                      <option value="Lost">Lost</option>
                    </select>
                  </div>
                  <div className="et-field">
                    <label>SPOC (Contact Person)</label>
                    <select value={form.spocId} onChange={(e) => setForm({ ...form, spocId: e.target.value })}>
                      <option value="">Select SPOC</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>{u.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="et-field">
                    <label>Time Allocation Type</label>
                    <select value={form.projectTimeType} onChange={(e) => setForm({ ...form, projectTimeType: e.target.value })}>
                      <option value="Onetime">Onetime (Fixed Hours)</option>
                      <option value="Monthlytime">Monthlytime (Retainer)</option>
                    </select>
                  </div>
                  {form.projectTimeType === 'Onetime' ? (
                    <div className="et-field">
                      <label>Assigned Fixed Hours</label>
                      <input type="number" step="0.5" min={0} value={form.estimatedHours} onChange={(e) => setForm({ ...form, estimatedHours: e.target.value })} />
                    </div>
                  ) : (
                    <div className="et-field">
                      <label>Assigned Monthly Hours</label>
                      <input type="number" step="0.5" min={0} value={form.hourMonth} onChange={(e) => setForm({ ...form, hourMonth: e.target.value })} />
                    </div>
                  )}
                  <div className="et-field">
                    <label>Billing</label>
                    <select value={form.billable} onChange={(e) => setForm({ ...form, billable: Number(e.target.value) })}>
                      <option value={2}>Billable</option>
                      <option value={1}>Non-Billable</option>
                    </select>
                  </div>
                  <div className="et-field">
                    <label>Start Date</label>
                    <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                  </div>
                  <div className="et-field">
                    <label>Deadline</label>
                    <input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
                  </div>
                  <div className="et-field">
                    <label>State</label>
                    <select value={form.active} onChange={(e) => setForm({ ...form, active: Number(e.target.value) })}>
                      <option value={0}>Active</option>
                      <option value={1}>Inactive</option>
                    </select>
                  </div>
                  <div className="et-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Description</label>
                    <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="et-modal-footer">
                <button type="button" className="et-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="et-btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
