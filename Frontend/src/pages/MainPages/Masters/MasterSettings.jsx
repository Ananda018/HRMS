import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Sliders, Plus, Pencil, Trash2, X, RefreshCw } from 'lucide-react';
import { masterService } from '../../../services/masterService';
import '../Projects/projects.css';

const CONFIG = {
  'project-statuses': {
    title: 'Project Statuses',
    subtitle: 'Categories & lifecycle stages shown on projects (e.g. Active, In Progress, Closed).',
    listFn: () => masterService.listProjectStatuses(),
    createFn: (d) => masterService.createProjectStatus(d),
    updateFn: (id, d) => masterService.updateProjectStatus(id, d),
    deleteFn: (id) => masterService.deleteProjectStatus(id),
  },
  'effort-types': {
    title: 'Effort Types',
    subtitle: 'Categories employees choose when booking effort (e.g. Development, Design, QA).',
    listFn: () => masterService.listEffortTypes(),
    createFn: (d) => masterService.createEffortType(d),
    updateFn: (id, d) => masterService.updateEffortType(id, d),
    deleteFn: (id) => masterService.deleteEffortType(id),
  },
  'work-statuses': {
    title: 'Work Statuses',
    subtitle: 'Outcomes picked during Effort Booking. Statuses with "Reassign Tomorrow" auto-carry pending tasks forward and keep Project Tasks In Progress.',
    listFn: () => masterService.listWorkStatuses(),
    createFn: (d) => masterService.createWorkStatus(d),
    updateFn: (id, d) => masterService.updateWorkStatus(id, d),
    deleteFn: (id) => masterService.deleteWorkStatus(id),
  },
};

export function MasterSettings({ type }) {
  const cfg = CONFIG[type];
  const { user } = useSelector((s) => s.auth);
  const canManage = user?.roleName === 'SUPER ADMIN' || (user?.permissions?.masters || []).includes('manage');

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    sortOrder: 0,
    backgroundColor: '#ecfdf5',
    borderColor: '#86efac',
    isSchedule: true,
    isReassign: false,
    status: 'active',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const res = await cfg.listFn();
      setItems(res.data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [type]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      sortOrder: items.length + 1,
      backgroundColor: '#ecfdf5',
      borderColor: '#86efac',
      isSchedule: true,
      isReassign: false,
      status: 'active',
    });
    setShowModal(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name || '',
      sortOrder: item.sortOrder ?? 0,
      backgroundColor: item.backgroundColor || '#ffffff',
      borderColor: item.borderColor || '#dfe3ee',
      isSchedule: item.isSchedule ?? true,
      isReassign: item.isReassign ?? false,
      status: item.status || 'active',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload =
        type === 'project-statuses'
          ? { name: form.name, sortOrder: Number(form.sortOrder || 0), status: form.status }
          : type === 'effort-types'
          ? { name: form.name, status: form.status }
          : {
              name: form.name,
              backgroundColor: form.backgroundColor,
              borderColor: form.borderColor,
              isSchedule: Boolean(form.isSchedule),
              isReassign: Boolean(form.isReassign),
              status: form.status,
            };

      if (editing) {
        await cfg.updateFn(editing.id, payload);
        setNotice(`${cfg.title.slice(0, -1)} updated.`);
      } else {
        await cfg.createFn(payload);
        setNotice(`${cfg.title.slice(0, -1)} created.`);
      }
      setShowModal(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}"?`)) return;
    try {
      await cfg.deleteFn(item.id);
      setNotice('Deleted successfully.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="et-page">
      <div className="pagetitle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h1>{cfg.title}</h1>
          <nav>
            <ol className="breadcrumb">
              <li className="breadcrumb-item">Home</li>
              <li className="breadcrumb-item">Master Settings</li>
              <li className="breadcrumb-item active">{cfg.title}</li>
            </ol>
          </nav>
        </div>
        {canManage && (
          <button type="button" className="et-btn-primary" onClick={openCreate}>
            <Plus size={15} /> Add {cfg.title.replace(/s$|es$/, '')}
          </button>
        )}
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="et-card">
        <div className="et-card-head">
          <div>
            <h5 className="et-head-title">
              <span className="et-head-icon"><Sliders size={16} /></span>
              {cfg.title} ({items.length})
            </h5>
            <div style={{ fontSize: 12, color: '#6b7591', marginTop: 4 }}>{cfg.subtitle}</div>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="et-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                {type === 'project-statuses' && <th>Sort Order</th>}
                {type === 'work-statuses' && <th>Card Color Preview</th>}
                {type === 'work-statuses' && <th>Carryover Behavior</th>}
                <th>Status</th>
                {canManage && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 30 }}>Loading...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 30, color: '#9aa3b5' }}>No records yet.</td></tr>
              ) : (
                items.map((item, idx) => (
                  <tr key={item.id}>
                    <td>{idx + 1}</td>
                    <td><strong>{item.name}</strong></td>
                    {type === 'project-statuses' && <td>{item.sortOrder}</td>}
                    {type === 'work-statuses' && (
                      <td>
                        <span
                          className="et-pill"
                          style={{
                            backgroundColor: item.backgroundColor,
                            borderColor: item.borderColor,
                            color: '#1a2347',
                          }}
                        >
                          {item.name}
                        </span>
                      </td>
                    )}
                    {type === 'work-statuses' && (
                      <td>
                        {item.isReassign ? (
                          <span className="et-pill et-pill-amber">
                            <RefreshCw size={11} /> Reassign Tomorrow (keeps In Progress)
                          </span>
                        ) : (
                          <span className="et-pill et-pill-green">Closes / Marks Backlog Done</span>
                        )}
                      </td>
                    )}
                    <td>
                      <span className={`et-pill ${item.status === 'active' ? 'et-pill-green' : 'et-pill-gray'}`}>
                        {item.status}
                      </span>
                    </td>
                    {canManage && (
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="et-icon-btn" onClick={() => openEdit(item)}>
                            <Pencil size={14} />
                          </button>
                          <button type="button" className="et-icon-btn danger" onClick={() => handleDelete(item)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="et-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="et-modal-card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3><Sliders size={16} /> {editing ? 'Edit' : 'Add'} {cfg.title.slice(0, -1)}</h3>
              <button type="button" className="et-icon-btn" onClick={() => setShowModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="et-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="et-field">
                  <label>Name *</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>

                {type === 'project-statuses' && (
                  <div className="et-field">
                    <label>Sort Order</label>
                    <input type="number" min={0} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
                  </div>
                )}

                {type === 'work-statuses' && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div className="et-field">
                        <label>Card Background Color</label>
                        <input type="color" value={form.backgroundColor} onChange={(e) => setForm({ ...form, backgroundColor: e.target.value })} style={{ height: 38, padding: 3 }} />
                      </div>
                      <div className="et-field">
                        <label>Card Border Color</label>
                        <input type="color" value={form.borderColor} onChange={(e) => setForm({ ...form, borderColor: e.target.value })} style={{ height: 38, padding: 3 }} />
                      </div>
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                      <input type="checkbox" checked={form.isReassign} onChange={(e) => setForm({ ...form, isReassign: e.target.checked })} />
                      <span><strong>Auto-reassign tomorrow</strong> (carryover to next working day & keep Project Task In Progress)</span>
                    </label>
                  </>
                )}

                <div className="et-field">
                  <label>Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div className="et-modal-footer">
                <button type="button" className="et-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="et-btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
