import { useState } from 'react';
import { Link } from 'react-router-dom';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div>
      <h2 className="page-title" style={{ marginBottom: 6 }}>Reset your password</h2>
      <p className="page-subtitle" style={{ marginBottom: 20 }}>
        Password reset OTP delivery will be wired once SMTP settings are configured.
      </p>

      {submitted ? (
        <div className="alert-success" style={{ marginBottom: 16 }}>
          If {email} exists in KoraHR, a reset link will be sent once email delivery is enabled.
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="fp-email">Work Email</label>
            <input
              id="fp-email"
              type="email"
              className="form-input"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary">Send Reset Instructions</button>
        </form>
      )}

      <p style={{ marginTop: 18, textAlign: 'center', fontSize: 12.5 }}>
        <Link to="/login">Back to Sign in</Link>
      </p>
    </div>
  );
}
