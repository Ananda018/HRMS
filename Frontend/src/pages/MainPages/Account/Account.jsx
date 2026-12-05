import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Pencil } from 'lucide-react';
import { clearAuthError, updateMyProfile } from '../../../features/auth/authSlice';

export function Account() {
  const dispatch = useDispatch();
  const { user, loading, error } = useSelector((state) => state.auth);

  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({
    name: '',
    dob: '',
  });

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        dob: user.dob ? String(user.dob).slice(0, 10) : '',
      });
    }
  }, [user]);

  const startEdit = () => {
    dispatch(clearAuthError());
    setNotice('');
    setForm({
      name: user?.name || '',
      dob: user?.dob ? String(user.dob).slice(0, 10) : '',
    });
    setEditing(true);
  };

  const cancelEdit = () => {
    dispatch(clearAuthError());
    setEditing(false);
    setForm({
      name: user?.name || '',
      dob: user?.dob ? String(user.dob).slice(0, 10) : '',
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    dispatch(clearAuthError());
    setNotice('');

    const res = await dispatch(
      updateMyProfile({
        name: form.name,
        dob: form.dob || null,
      })
    );

    if (updateMyProfile.fulfilled.match(res)) {
      setEditing(false);
      setNotice('Profile updated successfully.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h1 className="page-title">My Account</h1>
          <p className="page-subtitle">Your profile and workspace details.</p>
        </div>

        {!editing && (
          <button type="button" className="btn btn-primary" onClick={startEdit}>
            <Pencil size={15} />
            Edit Profile
          </button>
        )}
      </div>

      {error && <div className="alert-error">{error}</div>}
      {notice && <div className="alert-success">{notice}</div>}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Personal &amp; Work Information</h2>
          {editing && (
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Only Full Name and Date of Birth can be edited
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="card-body">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 16,
            }}
          >
            <div className="form-group">
              <label className="form-label" htmlFor="account-name">Full Name</label>
              {editing ? (
                <input
                  id="account-name"
                  className="form-input"
                  required
                  minLength={2}
                  maxLength={120}
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                />
              ) : (
                <div style={{ marginTop: 4, fontWeight: 500, color: 'var(--text-primary)' }}>
                  {user?.name || '—'}
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="account-dob">Date of Birth</label>
              {editing ? (
                <input
                  id="account-dob"
                  type="date"
                  className="form-input"
                  max={new Date().toISOString().slice(0, 10)}
                  value={form.dob}
                  onChange={(e) => setForm((p) => ({ ...p, dob: e.target.value }))}
                />
              ) : (
                <div style={{ marginTop: 4 }}>
                  {user?.dob ? String(user.dob).slice(0, 10) : '—'}
                </div>
              )}
            </div>

            <div>
              <div className="form-label">Email</div>
              <div style={{ marginTop: 4 }}>{user?.email || '—'}</div>
            </div>

            <div>
              <div className="form-label">Role</div>
              <div style={{ marginTop: 4 }}>
                <span className="badge badge-primary">{user?.roleName || '—'}</span>
              </div>
            </div>

            <div>
              <div className="form-label">Company</div>
              <div style={{ marginTop: 4 }}>{user?.companyName || '—'}</div>
            </div>

            <div>
              <div className="form-label">Employee Code</div>
              <div style={{ marginTop: 4 }}>{user?.employeeCode || '—'}</div>
            </div>

            <div>
              <div className="form-label">Date of Joining</div>
              <div style={{ marginTop: 4 }}>{user?.doj ? String(user.doj).slice(0, 10) : '—'}</div>
            </div>
          </div>

          {editing && (
            <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={cancelEdit}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
