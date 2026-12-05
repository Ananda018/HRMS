import { Link } from 'react-router-dom';

export function ResetPassword() {
  return (
    <div>
      <h2 className="page-title" style={{ marginBottom: 6 }}>Choose a new password</h2>
      <p className="page-subtitle" style={{ marginBottom: 20 }}>
        Use the reset token from your email once OTP verification is connected.
      </p>
      <Link to="/login" className="btn btn-outline" style={{ width: '100%' }}>
        Return to Sign in
      </Link>
    </div>
  );
}
