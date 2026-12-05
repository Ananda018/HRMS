import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { clearAuthError, registerCompany } from '../../../features/auth/authSlice';

export function Register() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error, isAuthenticated } = useSelector((state) => state.auth);
  const [form, setForm] = useState({
    companyName: '',
    name: '',
    email: '',
    phone: '',
    password: '',
  });

  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await dispatch(registerCompany(form));
    if (registerCompany.fulfilled.match(res)) {
      navigate('/dashboard', { replace: true });
    }
  };

  return (
    <div>
      <h2 className="page-title" style={{ marginBottom: 6 }}>Create Company Workspace</h2>
      <p className="page-subtitle" style={{ marginBottom: 20 }}>
        Set up your organization and Super Admin account in seconds.
      </p>

      {error && (
        <div className="alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
        <div className="form-group">
          <label className="form-label" htmlFor="reg-company">Company Name</label>
          <input
            id="reg-company"
            type="text"
            className="form-input"
            placeholder="Acme Technologies Pvt Ltd"
            value={form.companyName}
            onChange={(e) => setForm((prev) => ({ ...prev, companyName: e.target.value }))}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="reg-name">Your Full Name</label>
          <input
            id="reg-name"
            type="text"
            className="form-input"
            placeholder="Priya Sharma"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="reg-email">Work Email</label>
          <input
            id="reg-email"
            type="email"
            className="form-input"
            placeholder="priya@acme.com"
            value={form.email}
            onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="reg-phone">Phone (Optional)</label>
          <input
            id="reg-phone"
            type="text"
            className="form-input"
            placeholder="+91 98765 43210"
            value={form.phone}
            onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="reg-password">Password (min 8 chars)</label>
          <input
            id="reg-password"
            type="password"
            className="form-input"
            placeholder="Create a strong password"
            minLength={8}
            value={form.password}
            onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
            required
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: 6 }}>
          {loading ? 'Creating workspace...' : 'Create Workspace'}
        </button>
      </form>

      <p style={{ marginTop: 18, textAlign: 'center', fontSize: 12.5, color: 'var(--text-secondary)' }}>
        Already have an account? <Link to="/login" style={{ fontWeight: 600 }}>Sign in</Link>
      </p>
    </div>
  );
}
