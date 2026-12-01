import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Mail, ArrowLeft } from 'lucide-react';
import AuthLayout from './AuthLayout.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function ForgotPassword() {
  const { requestPasswordReset } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await requestPasswordReset(email.trim());
      setSentTo(email.trim());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (sentTo) {
    return (
      <AuthLayout>
        <h1>Check your email</h1>
        <p className="muted" style={{ marginBottom: 20 }}>
          If an account exists for <strong>{sentTo}</strong>, we’ve sent a link to reset your password. It works once and expires after an hour.
        </p>
        <div className="notice"><Mail size={16} style={{ flexShrink: 0 }} /> No email after a few minutes? Check your spam folder, or make sure you used the address you signed up with.</div>
        <p className="muted" style={{ textAlign: 'center', marginTop: 22, fontSize: '.9rem' }}>
          <Link to="/login" className="grad-text" style={{ fontWeight: 600 }}>Back to log in</Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <Link to="/login" className="subtle row" style={{ gap: 6, marginBottom: 14 }}><ArrowLeft size={14} /> Back to log in</Link>
      <h1>Reset your password</h1>
      <p className="muted" style={{ marginBottom: 28 }}>Enter the email you signed up with and we’ll send you a link to choose a new password.</p>
      {error && <div className="error-box">{error}</div>}
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="input-icon">
            <Mail size={17} />
            <input id="email" type="email" required autoFocus className="input" placeholder="you@university.edu"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </div>
        <button className="btn btn-primary btn-block btn-lg" disabled={loading}>
          {loading ? <span className="spinner" /> : 'Send reset link'}
        </button>
      </form>
    </AuthLayout>
  );
}
