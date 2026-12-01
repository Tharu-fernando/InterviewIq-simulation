import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  ArrowRight, ArrowLeft, Check, Code2, Users, Shuffle, Mic, FileText, Volume2, Sparkles, AlertTriangle, CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { JOB_ROLES, INTERVIEW_MODES, DIFFICULTIES, getRole } from '../../data/constants.js';
import { generateQuestions } from '../../services/aiService.js';
import { saveSession } from '../../services/storage.js';

const MODE_ICONS = { technical: Code2, hr: Users, mixed: Shuffle };
const STEPS = ['Job role', 'Interview settings', 'Ready check'];

export default function InterviewSetup() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [step, setStep] = useState(0);
  const [cfg, setCfg] = useState({
    roleId: params.get('role') || user.targetRole || 'software-engineer',
    mode: 'mixed', difficulty: 'Junior', count: 5, useCv: !!user.cv || (user.skills?.length > 0), voice: true,
  });
  const [mic, setMic] = useState('idle'); // idle | ok | denied
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const role = getRole(cfg.roleId);

  const testMic = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
      setMic('ok');
    } catch {
      setMic('denied');
    }
  };

  const start = async () => {
    setLoading(true);
    setError('');
    try {
      const questions = await generateQuestions({
        roleId: cfg.roleId, mode: cfg.mode, count: cfg.count, difficulty: cfg.difficulty, useCv: cfg.useCv,
      });
      const session = {
        id: crypto.randomUUID(),
        ...cfg,
        questions,
        answers: [],
        status: 'in-progress',
        createdAt: new Date().toISOString(),
      };
      await saveSession(session);
      navigate(`/interview/${session.id}`);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="center-screen fade-in">
        <div>
          <div className="ai-orb thinking" style={{ margin: '0 auto 28px' }}><Sparkles size={44} color="#fff" /></div>
          <h2>Preparing your interview…</h2>
          <p className="muted" style={{ marginTop: 8 }}>The AI is generating {role.title} questions{cfg.useCv ? ' based on your CV' : ''}.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page fade-in" style={{ maxWidth: 1000 }}>
      <div className="page-header">
        <div>
          <h1>Set up your mock interview</h1>
          <p>Choose a role and interview style. The AI interviewer will adapt to your answers.</p>
        </div>
      </div>

      {error && <div className="error-box">Could not start the interview: {error}</div>}

      <div className="stepper">
        {STEPS.map((s, i) => (
          <div key={s} className={`step ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`}>
            <span className="step-num">{i < step ? <Check size={14} /> : i + 1}</span>
            <span className="step-title">{s}</span>
            {i < STEPS.length - 1 && <span className="step-line" />}
          </div>
        ))}
      </div>

      {step === 0 && (
        <div className="card fade-in">
          <div className="card-header"><h2>Which role are you interviewing for?</h2></div>
          <div className="grid grid-4" style={{ gap: 12 }}>
            {JOB_ROLES.map((r) => (
              <button key={r.id} className={`select-card ${cfg.roleId === r.id ? 'active' : ''}`} onClick={() => setCfg({ ...cfg, roleId: r.id })}>
                <div className="role-icon" style={{ background: `${r.color}22`, color: r.color }}><r.icon size={22} /></div>
                <strong>{r.title}</strong>
                <span className="subtle">{r.skills.slice(0, 3).join(' · ')}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="stack fade-in">
          <div className="card">
            <div className="card-header"><h2>Interview mode</h2></div>
            <div className="grid grid-3" style={{ gap: 12 }}>
              {INTERVIEW_MODES.map((m) => {
                const Icon = MODE_ICONS[m.id];
                return (
                  <button key={m.id} className={`select-card ${cfg.mode === m.id ? 'active' : ''}`} onClick={() => setCfg({ ...cfg, mode: m.id })}>
                    <Icon size={22} color="var(--primary-2)" />
                    <strong>{m.title}</strong>
                    <span className="subtle">{m.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-2">
            <div className="card">
              <div className="card-header"><h3>Experience level</h3></div>
              <div className="tabs">
                {DIFFICULTIES.map((d) => (
                  <button key={d} className={cfg.difficulty === d ? 'active' : ''} onClick={() => setCfg({ ...cfg, difficulty: d })}>{d}</button>
                ))}
              </div>
              <div className="card-header" style={{ marginTop: 22 }}><h3>Number of questions</h3><strong className="grad-text">{cfg.count}</strong></div>
              <input type="range" min={3} max={10} value={cfg.count} onChange={(e) => setCfg({ ...cfg, count: +e.target.value })} style={{ width: '100%', accentColor: '#8b5cf6' }} />
              <p className="subtle">≈ {cfg.count * 2}–{cfg.count * 3} minutes</p>
            </div>
            <div className="card">
              <div className="card-header"><h3>Personalisation</h3></div>
              <Toggle
                icon={FileText} title="Use my CV & skills"
                desc={user.cv || user.skills?.length ? `Questions will reference your skills (${(user.skills || []).slice(0, 3).join(', ') || user.cv?.name}).` : <>No CV yet. <Link to="/profile" className="grad-text">Upload one</Link></>}
                checked={cfg.useCv} disabled={!user.cv && !user.skills?.length}
                onChange={(v) => setCfg({ ...cfg, useCv: v })}
              />
              <Toggle
                icon={Volume2} title="AI reads questions aloud"
                desc="The interviewer speaks each question using text-to-speech."
                checked={cfg.voice} onChange={(v) => setCfg({ ...cfg, voice: v })}
              />
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="grid grid-2 fade-in">
          <div className="card">
            <div className="card-header"><h2>Interview summary</h2></div>
            {[
              ['Role', role.title],
              ['Mode', INTERVIEW_MODES.find((m) => m.id === cfg.mode).title],
              ['Level', cfg.difficulty],
              ['Questions', `${cfg.count} + follow-ups`],
              ['CV personalisation', cfg.useCv ? 'On' : 'Off'],
              ['AI voice', cfg.voice ? 'On' : 'Off'],
            ].map(([k, v]) => (
              <div key={k} className="row-between list-item"><span className="muted">{k}</span><strong>{v}</strong></div>
            ))}
          </div>
          <div className="card">
            <div className="card-header"><h2>Microphone check</h2></div>
            <p className="muted" style={{ fontSize: '.92rem', marginBottom: 16 }}>You’ll answer using your microphone. Find a quiet place and allow microphone access.</p>
            <button className="btn btn-secondary btn-block" onClick={testMic}><Mic size={16} /> Test microphone</button>
            {mic === 'ok' && <div className="notice" style={{ marginTop: 14 }}><CheckCircle2 size={16} /> Microphone is working. You’re good to go!</div>}
            {mic === 'denied' && <div className="notice warn" style={{ marginTop: 14 }}><AlertTriangle size={16} style={{ flexShrink: 0 }} /> Microphone blocked. You can still type your answers during the interview.</div>}
            <ul className="muted" style={{ fontSize: '.86rem', marginTop: 18, paddingLeft: 18, display: 'grid', gap: 6 }}>
              <li>Speak clearly at a natural pace.</li>
              <li>Take a moment to think before answering — that’s fine.</li>
              <li>Best experience in Google Chrome or Microsoft Edge.</li>
            </ul>
          </div>
        </div>
      )}

      <div className="row-between" style={{ marginTop: 24 }}>
        <button className="btn btn-ghost" onClick={() => (step ? setStep(step - 1) : navigate(-1))}><ArrowLeft size={16} /> Back</button>
        {step < 2 ? (
          <button className="btn btn-primary" onClick={() => setStep(step + 1)}>Continue <ArrowRight size={16} /></button>
        ) : (
          <button className="btn btn-primary btn-lg" onClick={start}><Sparkles size={18} /> Start interview</button>
        )}
      </div>
    </div>
  );
}

function Toggle({ icon: Icon, title, desc, checked, onChange, disabled }) {
  return (
    <label className="row" style={{ alignItems: 'flex-start', padding: '10px 0', opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}>
      <Icon size={18} color="var(--primary-2)" style={{ marginTop: 2, flexShrink: 0 }} />
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: '.92rem' }}>{title}</div>
        <div className="subtle">{desc}</div>
      </div>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#8b5cf6', marginTop: 2 }} />
    </label>
  );
}
