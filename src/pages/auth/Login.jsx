import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, Sparkles } from 'lucide-react';
import AuthLayout from './AuthLayout.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Login() {
  const { login, loginDemo } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const dest = location.state?.from || '/dashboard';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form);
      navigate(dest, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const demo = async () => {
    setError('');
    setLoading(true);
    try {
      await loginDemo();
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <h1>Welcome back</h1>
      <p className="muted" style={{ marginBottom: 28 }}>Log in to continue your interview practice.</p>
      {error && <div className="error-box">{error}</div>}
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="input-icon">
            <Mail size={17} />
            <input id="email" type="email" required className="input" placeholder="you@university.edu"
              value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
        </div>
        <div className="field">
          <div className="row-between"><label htmlFor="password">Password</label><Link className="subtle" to="/forgot-password" state={{ email: form.email }}>Forgot?</Link></div>
          <div className="input-icon">
            <Lock size={17} />
            <input id="password" type="password" required className="input" placeholder="••••••••"
              value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
        </div>
        <button className="btn btn-primary btn-block btn-lg" disabled={loading}>
          {loading ? <span className="spinner" /> : 'Log in'}
        </button>
      </form>
      <div className="divider">or</div>
      <button className="btn btn-secondary btn-block" onClick={demo} disabled={loading}>
        <Sparkles size={16} /> Try the demo account
      </button>
      <p className="muted" style={{ textAlign: 'center', marginTop: 22, fontSize: '.9rem' }}>
        New to InterviewIQ? <Link to="/register" className="grad-text" style={{ fontWeight: 600 }}>Create an account</Link>
      </p>
    </AuthLayout>
  );
}
