import { Link } from 'react-router-dom';
import { Bot, Star } from 'lucide-react';
import Logo from '../../components/Logo.jsx';

export default function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <div className="auth-visual">
        <Logo to="/" />
        <div>
          <div className="ai-orb speaking" style={{ width: 90, height: 90, marginBottom: 28 }}><Bot size={40} color="#fff" /></div>
          <h1 style={{ fontSize: '2.3rem', lineHeight: 1.15, maxWidth: 440 }}>Walk into your next interview <span className="grad-text">prepared.</span></h1>
          <p className="muted" style={{ marginTop: 14, maxWidth: 420 }}>Realistic AI mock interviews with instant feedback on what you say — and how you say it.</p>
        </div>
        <div className="quote-card">
          <div className="row" style={{ gap: 2, marginBottom: 10 }}>{[...Array(5)].map((_, i) => <Star key={i} size={15} fill="#f59e0b" color="#f59e0b" />)}</div>
          <p style={{ fontSize: '.95rem' }}>“The follow-up questions felt just like my real internship interview. My filler words went from 18 to 4 in two weeks.”</p>
          <p className="subtle" style={{ marginTop: 10 }}>— Final-year IT undergraduate</p>
        </div>
      </div>
      <div className="auth-form-wrap">
        <div className="auth-form fade-in">
          {children}
          <p className="subtle" style={{ textAlign: 'center', marginTop: 28 }}>
            <Link to="/">← Back to home</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
