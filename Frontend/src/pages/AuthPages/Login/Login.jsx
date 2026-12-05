import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { clearAuthError, loginUser } from '../../../features/auth/authSlice';

export function Login() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error, isAuthenticated } = useSelector((state) => state.auth);
  const [form, setForm] = useState({ email: '', password: '' });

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
    const res = await dispatch(loginUser(form));
    if (loginUser.fulfilled.match(res)) {
      navigate('/dashboard', { replace: true });
    }
  };

  return (
    <div>
      <h2 className="page-title" style={{ marginBottom: 6 }}>Sign in to KoraHR</h2>
      <p className="page-subtitle" style={{ marginBottom: 22 }}>
        Enter your work email and password to access your workspace.
      </p>

      {error && (
        <div className="alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-group">
          <label className="form-label" htmlFor="login-email">Work Email</label>
          <input
            id="login-email"
            type="email"
            className="form-input"
            placeholder="you@company.com"
            value={form.email}
            onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            required
          />
        </div>

        <div className="form-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className="form-label" htmlFor="login-password">Password</label>
            <Link to="/forgot-password" style={{ fontSize: 12 }}>Forgot password?</Link>
          </div>
          <input
            id="login-password"
            type="password"
            className="form-input"
            placeholder="Enter password"
            value={form.password}
            onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
            required
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: 6 }}>
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <p style={{ marginTop: 20, textAlign: 'center', fontSize: 12.5, color: 'var(--text-secondary)' }}>
        New company? <Link to="/register" style={{ fontWeight: 600 }}>Create a workspace</Link>
      </p>
    </div>
  );
}
