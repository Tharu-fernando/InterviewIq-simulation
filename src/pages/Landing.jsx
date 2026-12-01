import { Link } from 'react-router-dom';
import {
  ArrowRight, UserCircle, Bot, Mic, ClipboardCheck, AudioLines, TrendingUp, Check, Sparkles, Play,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import ScoreRing from '../components/ScoreRing.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const MODULES = [
  { icon: UserCircle, color: '#8b5cf6', title: 'Student Profile', desc: 'Your personal hub for interview prep.',
    points: ['Registration & login', 'Upload your CV', 'Pick career interests'] },
  { icon: Bot, color: '#06b6d4', title: 'AI Interviewer', desc: 'An interviewer that listens and adapts.',
    points: ['Role-based questions', 'Smart follow-up questions', 'Technical & HR modes'] },
  { icon: Mic, color: '#f472b6', title: 'Voice Interview', desc: 'Answer naturally using your microphone.',
    points: ['Live speech-to-text', 'Response recording', 'Duration & speaking pace'] },
  { icon: ClipboardCheck, color: '#10b981', title: 'AI Answer Evaluation', desc: 'Detailed feedback on every answer.',
    points: ['Relevance & structure', 'Missing key points', 'Scores and feedback'] },
  { icon: AudioLines, color: '#f59e0b', title: 'Communication Analysis', desc: 'Measurable speech indicators.',
    points: ['Speaking speed', 'Filler words (um, uh, like)', 'Long pauses & clarity'] },
  { icon: TrendingUp, color: '#6366f1', title: 'Improvement Dashboard', desc: 'See your growth over time.',
    points: ['Overall score', 'Strengths & weaknesses', 'Compare previous attempts'] },
];

const STEPS = [
  ['Create your profile', 'Sign up and upload your CV (optional).'],
  ['Choose a role', 'Software Engineer, UI/UX Designer, Data Analyst and more.'],
  ['Talk to the AI', 'Answer questions out loud — just like a real interview.'],
  ['Get your report', 'Scores, feedback and a personalised practice plan.'],
];

export default function Landing() {
  const { user } = useAuth();
  return (
    <div className="landing">
      <nav className="landing-nav">
        <Logo to="/" />
        <div className="links">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
        </div>
        <div className="row">
          {user ? (
            <Link to="/dashboard" className="btn btn-primary">Go to dashboard <ArrowRight size={16} /></Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">Log in</Link>
              <Link to="/register" className="btn btn-primary">Get started</Link>
            </>
          )}
        </div>
      </nav>

      <section className="hero fade-in">
        <div className="hero-pill"><Sparkles size={14} color="#a78bfa" /> AI-powered mock interviews for students</div>
        <h1>Practise interviews with an <span className="grad-text">AI interviewer</span> that actually listens</h1>
        <p>InterviewIQ asks role-specific questions, follows up on your answers, analyses how you speak and gives you a clear report on how to improve.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Link to={user ? '/interview/new' : '/register'} className="btn btn-primary btn-lg">Start practising free <ArrowRight size={18} /></Link>
          <a href="#how" className="btn btn-secondary btn-lg"><Play size={16} /> How it works</a>
        </div>
      </section>

      <div className="hero-preview">
        <div className="preview-frame">
          <div className="grid grid-3">
            <div className="card span-2" style={{ background: 'var(--surface-2)' }}>
              <div className="row" style={{ marginBottom: 14 }}>
                <div className="ai-orb speaking" style={{ width: 46, height: 46 }}><Bot size={22} color="#fff" /></div>
                <div>
                  <div className="subtle">AI Interviewer · Software Engineer</div>
                  <strong>“Can you walk me through a project where you used React?”</strong>
                </div>
              </div>
              <div className="transcript-box" style={{ minHeight: 90 }}>
                Sure. In my final-year project I built a booking platform. <mark>Um</mark>, first I designed the component structure, then I used React Query for data fetching… <span className="interim">and as a result the load time dropped by 40%</span>
              </div>
              <div className="row wrap" style={{ marginTop: 14 }}>
                <span className="badge badge-success">142 WPM · Ideal pace</span>
                <span className="badge badge-warning">1 filler word</span>
                <span className="badge badge-info">0 long pauses</span>
              </div>
            </div>
            <div className="card" style={{ background: 'var(--surface-2)', display: 'grid', placeItems: 'center', gap: 10 }}>
              <ScoreRing value={78} label="Overall" />
              <div className="chips" style={{ justifyContent: 'center' }}>
                <span className="chip">Relevance 82%</span>
                <span className="chip">Structure 74%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="section" id="features">
        <div className="section-title">
          <h2>Everything you need to <span className="grad-text">ace the interview</span></h2>
          <p>Six modules that work together like a real interview coach.</p>
        </div>
        <div className="grid grid-3">
          {MODULES.map(({ icon: Icon, color, title, desc, points }) => (
            <div key={title} className="card feature-card">
              <div className="stat-icon" style={{ background: `${color}22`, color, marginBottom: 14 }}><Icon size={22} /></div>
              <h3>{title}</h3>
              <p>{desc}</p>
              <ul>{points.map((p) => <li key={p}><Check size={14} color={color} /> {p}</li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      <section className="section" id="how">
        <div className="section-title">
          <h2>How it works</h2>
          <p>From sign-up to your first report in under 15 minutes.</p>
        </div>
        <div className="grid grid-4">
          {STEPS.map(([t, d], i) => (
            <div key={t} className="how-step">
              <div className="how-num">{i + 1}</div>
              <h3>{t}</h3>
              <p className="muted" style={{ fontSize: '.9rem', marginTop: 6 }}>{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="cta-band">
          <h2>Your next interview starts here</h2>
          <p style={{ opacity: .9, margin: '10px 0 24px' }}>Build confidence through practice — one question at a time.</p>
          <Link to={user ? '/interview/new' : '/register'} className="btn btn-lg" style={{ background: '#fff', color: '#4c1d95' }}>
            Create free account <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      <footer className="footer">© {new Date().getFullYear()} InterviewIQ · Built for students, by students.</footer>
    </div>
  );
}
