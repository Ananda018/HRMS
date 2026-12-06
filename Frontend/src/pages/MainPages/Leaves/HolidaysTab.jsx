import { useEffect, useState } from 'react';
import { Sun, Plus, Pencil, Trash2, X } from 'lucide-react';
import { leaveService } from '../../../services/leaveService';
import '../Projects/projects.css';

const emptyHoliday = {
  title: '',
  startDate: '',
  endDate: '',
  bgColor: '#fef3c7',
  textColor: '#92400e',
};

export function HolidaysTab() {
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyHoliday);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await leaveService.listHolidays();
      setHolidays(res.data.holidays || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyHoliday);
    setShowModal(true);
  };

  const openEdit = (h) => {
    setEditing(h);
    setForm({
      title: h.title,
      startDate: h.startDate,
      endDate: h.endDate,
      bgColor: h.bgColor || '#fef3c7',
      textColor: h.textColor || '#92400e',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await leaveService.updateHoliday(editing.id, form);
        setNotice('Holiday updated.');
      } else {
        await leaveService.createHoliday(form);
        setNotice('Holiday added.');
      }
      setShowModal(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (h) => {
    if (!window.confirm(`Delete holiday "${h.title}"?`)) return;
    try {
      await leaveService.deleteHoliday(h.id);
      setNotice('Holiday deleted.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="et-page">
      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="et-card">
        <div className="et-card-head">
          <div>
            <h5 className="et-head-title">
              <span className="et-head-icon"><Sun size={16} /></span>
              Company Holidays ({holidays.length})
            </h5>
            <div style={{ fontSize: 12, color: '#6b7591', marginTop: 3 }}>
              Public holidays listed here are automatically shown on the Leave Calendar and excluded from working-day counts unless Sandwich Rule is active.
            </div>
          </div>
          <button type="button" className="et-btn-primary" onClick={openCreate}>
            <Plus size={14} /> Add Holiday
          </button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="et-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Holiday Title</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Badge Preview</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 30 }}>Loading holidays...</td></tr>
              ) : holidays.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: 30, color: '#9aa3b5' }}>No holidays added yet.</td></tr>
              ) : (
                holidays.map((h, i) => (
                  <tr key={h.id}>
                    <td>{i + 1}</td>
                    <td><strong>{h.title}</strong></td>
                    <td>{h.startDate}</td>
                    <td>{h.endDate}</td>
                    <td>
                      <span className="et-pill" style={{ background: h.bgColor, color: h.textColor }}>
                        {h.title}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="et-icon-btn" onClick={() => openEdit(h)}><Pencil size={13} /></button>
                        <button type="button" className="et-icon-btn danger" onClick={() => handleDelete(h)}><Trash2 size={13} /></button>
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
          <div className="et-modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3><Sun size={15} color="#4154f1" /> {editing ? 'Edit Holiday' : 'Add Holiday'}</h3>
              <button type="button" className="et-icon-btn" onClick={() => setShowModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="et-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="et-field">
                  <label>Holiday Title *</label>
                  <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div className="et-field">
                    <label>Start Date *</label>
                    <input
                      type="date"
                      value={form.startDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((p) => ({ ...p, startDate: val, endDate: !p.endDate || p.endDate < val ? val : p.endDate }));
                      }}
                      required
                    />
                  </div>
                  <div className="et-field">
                    <label>End Date *</label>
                    <input type="date" min={form.startDate} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div className="et-field">
                    <label>Badge Background</label>
                    <input type="color" value={form.bgColor} onChange={(e) => setForm({ ...form, bgColor: e.target.value })} style={{ height: 36, padding: 2 }} />
                  </div>
                  <div className="et-field">
                    <label>Text Color</label>
                    <input type="color" value={form.textColor} onChange={(e) => setForm({ ...form, textColor: e.target.value })} style={{ height: 36, padding: 2 }} />
                  </div>
                </div>
              </div>
              <div className="et-modal-footer">
                <button type="button" className="et-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="et-btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Holiday'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
