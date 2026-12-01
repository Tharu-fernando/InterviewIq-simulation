import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, CheckCircle2, AlertTriangle } from 'lucide-react';
import AuthLayout from './AuthLayout.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { supabase } from '../../services/supabase.js';

/**
 * Landing page for the link in the password-reset email. supabase-js reads the link's
 * tokens from the URL and starts a short "recovery" session; the user then picks a new password.
 */
export default function ResetPassword() {
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState('checking'); // checking | ready | invalid | done
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // An expired or already-used link comes back with an error in the URL instead of tokens.
    const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search);
    if (params.get('error') || params.get('error_code')) {
      setStatus('invalid');
      return;
    }
    supabase.auth.getSession().then(({ data }) => setStatus(data.session ? 'ready' : 'invalid'));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setLoading(true);
    try {
      await updatePassword(form.password);
      setStatus('done');
      setTimeout(() => navigate('/dashboard', { replace: true }), 1500);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  if (status === 'checking') {
    return <AuthLayout><div className="spinner spinner-lg" style={{ margin: '40px auto' }} /></AuthLayout>;
  }

  if (status === 'invalid') {
    return (
      <AuthLayout>
        <h1>Link expired</h1>
        <div className="notice warn" style={{ marginBottom: 20 }}>
          <AlertTriangle size={16} style={{ flexShrink: 0 }} /> This reset link is invalid, already used, or has expired. Reset links work once and only for a limited time.
        </div>
        <Link to="/forgot-password" className="btn btn-primary btn-block btn-lg">Send a new link</Link>
        <p className="muted" style={{ textAlign: 'center', marginTop: 22, fontSize: '.9rem' }}>
          <Link to="/login" className="grad-text" style={{ fontWeight: 600 }}>Back to log in</Link>
        </p>
      </AuthLayout>
    );
  }

  if (status === 'done') {
    return (
      <AuthLayout>
        <h1>Password updated</h1>
        <div className="notice"><CheckCircle2 size={16} style={{ flexShrink: 0 }} /> You’re logged in with your new password. Taking you to your dashboard…</div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1>Choose a new password</h1>
      <p className="muted" style={{ marginBottom: 28 }}>Use at least 6 characters. You’ll stay logged in afterwards.</p>
      {error && <div className="error-box">{error}</div>}
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="pw">New password</label>
          <div className="input-icon"><Lock size={17} />
            <input id="pw" type="password" required autoFocus autoComplete="new-password" className="input" placeholder="••••••"
              value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="cpw">Confirm new password</label>
          <div className="input-icon"><Lock size={17} />
            <input id="cpw" type="password" required autoComplete="new-password" className="input" placeholder="••••••"
              value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
          </div>
        </div>
        <button className="btn btn-primary btn-block btn-lg" disabled={loading}>
          {loading ? <span className="spinner" /> : 'Save new password'}
        </button>
      </form>
    </AuthLayout>
  );
}
