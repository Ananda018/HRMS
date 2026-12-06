import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Building2, Plus, Pencil, Trash2, X, Search } from 'lucide-react';
import { clientService } from '../../../services/clientService';
import '../Projects/projects.css';

const emptyClient = {
  name: '',
  companyName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  country: '',
  pin: '',
  reference: '',
  status: 'active',
};

export function Clients() {
  const { user } = useSelector((s) => s.auth);
  const perms = user?.permissions?.clients || [];
  const isSA = user?.roleName === 'SUPER ADMIN';
  const canCreate = isSA || perms.includes('create');
  const canEdit = isSA || perms.includes('edit');
  const canDelete = isSA || perms.includes('delete');

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyClient);

  const loadClients = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await clientService.listClients();
      setClients(res.data.clients || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyClient);
    setShowModal(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      name: c.name || '',
      companyName: c.companyName || '',
      email: c.email || '',
      phone: c.phone || '',
      address: c.address || '',
      city: c.city || '',
      state: c.state || '',
      country: c.country || '',
      pin: c.pin || '',
      reference: c.reference || '',
      status: c.status || 'active',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await clientService.updateClient(editing.id, form);
        setNotice('Client updated.');
      } else {
        await clientService.createClient(form);
        setNotice('Client created.');
      }
      setShowModal(false);
      await loadClients();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c) => {
    if (!window.confirm(`Remove client "${c.name}"?`)) return;
    try {
      await clientService.deleteClient(c.id);
      setNotice('Client removed.');
      await loadClients();
    } catch (err) {
      setError(err.message);
    }
  };

  const filtered = clients.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.companyName || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="et-page">
      <div className="pagetitle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h1>Clients</h1>
          <nav>
            <ol className="breadcrumb">
              <li className="breadcrumb-item">Home</li>
              <li className="breadcrumb-item">Project Management</li>
              <li className="breadcrumb-item active">Clients</li>
            </ol>
          </nav>
        </div>
        {canCreate && (
          <button type="button" className="et-btn-primary" onClick={openCreate}>
            <Plus size={15} /> Add Client
          </button>
        )}
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="et-card">
        <div className="et-card-head">
          <h5 className="et-head-title">
            <span className="et-head-icon"><Building2 size={16} /></span>
            Manage Clients ({filtered.length})
          </h5>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1.5px solid #dce2ee', borderRadius: 8, padding: '5px 10px', background: '#f8f9fc' }}>
            <Search size={14} color="#9aa3b5" />
            <input
              type="text"
              placeholder="Search client or company..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: 13 }}
            />
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="et-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Client Name</th>
                <th>Company</th>
                <th>Contact</th>
                <th>Location</th>
                <th>Projects</th>
                <th>Status</th>
                {(canEdit || canDelete) && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 30 }}>Loading clients...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: 30, color: '#9aa3b5' }}>No clients found.</td></tr>
              ) : (
                filtered.map((c, idx) => (
                  <tr key={c.id}>
                    <td>{idx + 1}</td>
                    <td><strong>{c.name}</strong>{c.reference ? <div style={{ fontSize: 11, color: '#6b7591' }}>Ref: {c.reference}</div> : null}</td>
                    <td>{c.companyName || '—'}</td>
                    <td>
                      <div style={{ fontSize: 12 }}>{c.email || '—'}</div>
                      <div style={{ fontSize: 11.5, color: '#6b7591' }}>{c.phone || ''}</div>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {[c.city, c.state, c.country].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td>
                      <span className="et-pill et-pill-blue">{c.projectCount} project(s)</span>
                    </td>
                    <td>
                      <span className={`et-pill ${c.status === 'active' ? 'et-pill-green' : 'et-pill-gray'}`}>
                        {c.status}
                      </span>
                    </td>
                    {(canEdit || canDelete) && (
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {canEdit && (
                            <button type="button" className="et-icon-btn" title="Edit client" onClick={() => openEdit(c)}>
                              <Pencil size={14} />
                            </button>
                          )}
                          {canDelete && (
                            <button type="button" className="et-icon-btn danger" title="Remove client" onClick={() => handleDelete(c)}>
                              <Trash2 size={14} />
                            </button>
                          )}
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
          <div className="et-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3><Building2 size={16} /> {editing ? 'Edit Client' : 'Add Client'}</h3>
              <button type="button" className="et-icon-btn" onClick={() => setShowModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="et-modal-body">
                <div className="et-form-grid">
                  <div className="et-field">
                    <label>Client Name *</label>
                    <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                  </div>
                  <div className="et-field">
                    <label>Company Name</label>
                    <input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
                  </div>
                  <div className="et-field">
                    <label>Status</label>
                    <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                  <div className="et-field">
                    <label>Email</label>
                    <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </div>
                  <div className="et-field">
                    <label>Phone</label>
                    <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </div>
                  <div className="et-field">
                    <label>Reference</label>
                    <input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
                  </div>
                  <div className="et-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Address</label>
                    <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                  </div>
                  <div className="et-field">
                    <label>City</label>
                    <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                  </div>
                  <div className="et-field">
                    <label>State</label>
                    <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
                  </div>
                  <div className="et-field">
                    <label>Country</label>
                    <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="et-modal-footer">
                <button type="button" className="et-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="et-btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
