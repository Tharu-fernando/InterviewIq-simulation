import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Trophy, Target, TrendingUp, Flame, CheckCircle2, AlertCircle, BookOpen, Mic, ArrowRight, GitCompare,
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, BarChart, Bar,
} from 'recharts';
import useApiData from '../hooks/useApiData.js';
import { PageLoader, PageError } from '../components/PageState.jsx';
import { completedSessions } from '../services/storage.js';
import { getRole } from '../data/constants.js';
import { getQuestionBank } from '../data/questionBank.js';
import { StatCard } from '../components/Cards.jsx';
import ScoreRing, { scoreColor } from '../components/ScoreRing.jsx';

const METRICS = [
  { k: 'overall', label: 'Overall', color: '#8b5cf6' },
  { k: 'relevance', label: 'Relevance', color: '#06b6d4' },
  { k: 'structure', label: 'Structure', color: '#f472b6' },
  { k: 'depth', label: 'Depth', color: '#f59e0b' },
  { k: 'communication', label: 'Communication', color: '#10b981' },
];
const tooltipStyle = { background: '#1b2036', border: '1px solid #262c47', borderRadius: 10 };

export default function Progress() {
  const { data: sessions, loading, error, reload } = useApiData(() => completedSessions(), []);
  if (loading) return <PageLoader label="Loading your progress…" />;
  if (error) return <PageError error={error} onRetry={reload} />;
  return <ProgressView sessions={sessions} />;
}

function ProgressView({ sessions }) {
  const [a, setA] = useState(sessions.length > 1 ? sessions[sessions.length - 2].id : sessions[0]?.id);
  const [b, setB] = useState(sessions[sessions.length - 1]?.id);

  if (!sessions.length) {
    return (
      <div className="page"><div className="card empty">
        <TrendingUp size={36} />
        <h2>No data yet</h2>
        <p>Complete your first interview to start tracking your improvement.</p>
        <Link to="/interview/new" className="btn btn-primary" style={{ marginTop: 16 }}><Mic size={16} /> Start interview</Link>
      </div></div>
    );
  }

  const data = sessions.map((s, i) => ({
    name: `#${i + 1}`,
    date: new Date(s.createdAt).toLocaleDateString(),
    ...s.report.scores,
    wpm: s.report.speech?.wpm || 0,
    fillers: s.report.speech?.fillerCount || 0,
    pauses: s.report.speech?.longPauses || 0,
  }));

  const first = sessions[0].report.scores.overall;
  const last = sessions[sessions.length - 1].report.scores.overall;
  const best = Math.max(...sessions.map((s) => s.report.scores.overall));
  const recent = sessions.slice(-3);
  const avgOf = (k) => Math.round(recent.reduce((s, x) => s + x.report.scores[k], 0) / recent.length);
  const categories = METRICS.slice(1).map((m) => ({ ...m, v: avgOf(m.k) })).sort((x, y) => y.v - x.v);
  const strengths = categories.filter((c) => c.v >= 65);
  const weaknesses = categories.filter((c) => c.v < 65);
  const weakest = categories[categories.length - 1];
  const latest = sessions[sessions.length - 1];
  const practice = getQuestionBank(latest.roleId, weakest.k === 'structure' || weakest.k === 'communication' ? 'hr' : 'technical').slice(0, 5);

  const sa = sessions.find((s) => s.id === a);
  const sb = sessions.find((s) => s.id === b);
  const compareData = sa && sb ? METRICS.map((m) => ({ name: m.label, A: sa.report.scores[m.k], B: sb.report.scores[m.k] })) : [];
  const label = (s) => `#${sessions.indexOf(s) + 1} · ${getRole(s.roleId).title} · ${new Date(s.createdAt).toLocaleDateString()}`;

  return (
    <div className="page fade-in">
      <div className="page-header">
        <div>
          <h1>Improvement Dashboard</h1>
          <p>Track your growth across {sessions.length} interview{sessions.length > 1 ? 's' : ''}.</p>
        </div>
        <Link to="/interview/new" className="btn btn-primary"><Mic size={16} /> Practise now</Link>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <div className="card" style={{ display: 'grid', placeItems: 'center' }}>
          <ScoreRing value={last} size={120} stroke={11} label="Latest" />
        </div>
        <StatCard icon={TrendingUp} label="Total improvement" value={`${last - first >= 0 ? '+' : ''}${last - first}`} suffix="pts" color="#10b981" />
        <StatCard icon={Trophy} label="Personal best" value={best} suffix="/100" color="#f59e0b" />
        <StatCard icon={Flame} label="Interviews done" value={sessions.length} color="#ef4444" />
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header"><h3><Target size={18} /> Score trends</h3></div>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data} margin={{ left: -20, right: 10 }}>
            <CartesianGrid stroke="#262c47" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" stroke="#6b7299" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis domain={[0, 100]} stroke="#6b7299" fontSize={12} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={tooltipStyle} labelFormatter={(l, p) => p?.[0]?.payload.date || l} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {METRICS.map((m) => (
              <Line key={m.k} type="monotone" dataKey={m.k} name={m.label} stroke={m.color} strokeWidth={m.k === 'overall' ? 3.5 : 2} dot={{ r: m.k === 'overall' ? 4 : 2 }} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header"><h3>Speaking pace (WPM)</h3><span className="subtle">Ideal: 120–160</span></div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={data} margin={{ left: -20, right: 10 }}>
              <CartesianGrid stroke="#262c47" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" stroke="#6b7299" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis domain={[60, 220]} stroke="#6b7299" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="wpm" name="WPM" stroke="#06b6d4" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <div className="card-header"><h3>Filler words & long pauses</h3></div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data} margin={{ left: -20, right: 10 }}>
              <CartesianGrid stroke="#262c47" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" stroke="#6b7299" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#6b7299" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#1b2036' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="fillers" name="Filler words" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              <Bar dataKey="pauses" name="Long pauses" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header wrap">
          <h3><GitCompare size={18} /> Compare attempts</h3>
          <div className="row wrap">
            <select className="select" style={{ width: 'auto' }} value={a} onChange={(e) => setA(e.target.value)}>
              {sessions.map((s) => <option key={s.id} value={s.id}>{label(s)}</option>)}
            </select>
            <span className="subtle">vs</span>
            <select className="select" style={{ width: 'auto' }} value={b} onChange={(e) => setB(e.target.value)}>
              {sessions.map((s) => <option key={s.id} value={s.id}>{label(s)}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-3">
          <div className="span-2">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={compareData} margin={{ left: -20, right: 10 }}>
                <CartesianGrid stroke="#262c47" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke="#6b7299" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} stroke="#6b7299" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#1b2036' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v) => (v === 'A' ? 'Attempt A' : 'Attempt B')} />
                <Bar dataKey="A" fill="#6b7299" radius={[6, 6, 0, 0]} />
                <Bar dataKey="B" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div>
            {compareData.map((r) => {
              const d = r.B - r.A;
              return (
                <div key={r.name} className="row-between list-item">
                  <span className="muted">{r.name}</span>
                  <span><span className="subtle">{r.A} → </span><strong>{r.B}</strong>{' '}
                    <span className={`trend ${d > 0 ? 'up' : d < 0 ? 'down' : ''}`}>{d > 0 ? '+' : ''}{d}</span>
                  </span>
                </div>
              );
            })}
            {sa?.report.speech && sb?.report.speech && (
              <>
                <div className="row-between list-item"><span className="muted">Pace (WPM)</span><span><span className="subtle">{sa.report.speech.wpm} → </span><strong>{sb.report.speech.wpm}</strong></span></div>
                <div className="row-between list-item"><span className="muted">Filler words</span><span><span className="subtle">{sa.report.speech.fillerCount} → </span><strong>{sb.report.speech.fillerCount}</strong></span></div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-3">
        <div className="card">
          <div className="card-header"><h3><CheckCircle2 size={18} color="var(--success)" /> Strengths</h3><span className="subtle">last 3</span></div>
          {strengths.length ? strengths.map((c) => (
            <div key={c.k} className="row-between list-item"><span>{c.label}</span><strong style={{ color: scoreColor(c.v) }}>{c.v}%</strong></div>
          )) : <p className="subtle">Keep practising — your strengths will show here once you score 65%+ in an area.</p>}
        </div>
        <div className="card">
          <div className="card-header"><h3><AlertCircle size={18} color="var(--warning)" /> Weaknesses</h3><span className="subtle">last 3</span></div>
          {weaknesses.length ? weaknesses.map((c) => (
            <div key={c.k} className="row-between list-item"><span>{c.label}</span><strong style={{ color: scoreColor(c.v) }}>{c.v}%</strong></div>
          )) : <p className="subtle">No weak areas below 65%. Try a harder difficulty!</p>}
        </div>
        <div className="card">
          <div className="card-header"><h3><BookOpen size={18} /> Recommended practice</h3></div>
          <p className="subtle" style={{ marginBottom: 8 }}>Focus area: <strong style={{ color: 'var(--text)' }}>{weakest.label}</strong></p>
          {practice.map((q) => <div key={q.text} className="list-item" style={{ fontSize: '.87rem' }}>{q.text}</div>)}
          <Link to={`/interview/new?role=${latest.roleId}`} className="btn btn-secondary btn-block btn-sm" style={{ marginTop: 12 }}>Practise these <ArrowRight size={14} /></Link>
        </div>
      </div>
    </div>
  );
}
