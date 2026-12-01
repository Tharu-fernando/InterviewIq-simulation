import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, GraduationCap } from 'lucide-react';
import AuthLayout from './AuthLayout.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', university: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setLoading(true);
    try {
      const { needsConfirmation } = await register(form);
      if (needsConfirmation) setConfirmEmail(form.email);
      else navigate('/profile?onboarding=1');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (confirmEmail) {
    return (
      <AuthLayout>
        <h1>Check your email</h1>
        <p className="muted" style={{ marginBottom: 20 }}>
          We sent a confirmation link to <strong>{confirmEmail}</strong>. Click it to activate your account — you’ll be signed in automatically.
        </p>
        <div className="notice"><Mail size={16} style={{ flexShrink: 0 }} /> No email after a few minutes? Check your spam folder, or try registering again.</div>
        <p className="muted" style={{ textAlign: 'center', marginTop: 22, fontSize: '.9rem' }}>
          Already confirmed? <Link to="/login" className="grad-text" style={{ fontWeight: 600 }}>Log in</Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1>Create your account</h1>
      <p className="muted" style={{ marginBottom: 28 }}>Start practising interviews in minutes.</p>
      {error && <div className="error-box">{error}</div>}
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="name">Full name</label>
          <div className="input-icon"><User size={17} />
            <input id="name" required className="input" placeholder="Nimal Perera" value={form.name} onChange={set('name')} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="input-icon"><Mail size={17} />
            <input id="email" type="email" required className="input" placeholder="you@university.edu" value={form.email} onChange={set('email')} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="uni">University / Institute <span className="subtle">(optional)</span></label>
          <div className="input-icon"><GraduationCap size={17} />
            <input id="uni" className="input" placeholder="University of Moratuwa" value={form.university} onChange={set('university')} />
          </div>
        </div>
        <div className="grid grid-2" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="pw">Password</label>
            <div className="input-icon"><Lock size={17} />
              <input id="pw" type="password" required className="input" placeholder="••••••" value={form.password} onChange={set('password')} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="cpw">Confirm</label>
            <div className="input-icon"><Lock size={17} />
              <input id="cpw" type="password" required className="input" placeholder="••••••" value={form.confirm} onChange={set('confirm')} />
            </div>
          </div>
        </div>
        <button className="btn btn-primary btn-block btn-lg" disabled={loading}>
          {loading ? <span className="spinner" /> : 'Create account'}
        </button>
      </form>
      <p className="muted" style={{ textAlign: 'center', marginTop: 22, fontSize: '.9rem' }}>
        Already have an account? <Link to="/login" className="grad-text" style={{ fontWeight: 600 }}>Log in</Link>
      </p>
    </AuthLayout>
  );
}
