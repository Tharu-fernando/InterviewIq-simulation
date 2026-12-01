import { Link } from 'react-router-dom';
import {
  Mic, Trophy, Target, Clock, ArrowRight, Sparkles, FileBarChart, Lightbulb,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext.jsx';
import { completedSessions } from '../services/storage.js';
import useApiData from '../hooks/useApiData.js';
import { PageLoader, PageError } from '../components/PageState.jsx';
import { getRole, JOB_ROLES } from '../data/constants.js';
import { StatCard } from '../components/Cards.jsx';
import { scoreColor } from '../components/ScoreRing.jsx';

const TIPS = [
  'Use the STAR method (Situation, Task, Action, Result) for behavioural questions.',
  'Pause for a second instead of saying “um” – silence sounds more confident than fillers.',
  'Quantify your impact: “reduced load time by 40%” beats “made it faster”.',
  'Aim for 120–160 words per minute – fast enough to stay engaging, slow enough to be clear.',
];

export default function Dashboard() {
  const { data: sessions, loading, error, reload } = useApiData(() => completedSessions(), []);
  if (loading) return <PageLoader label="Loading your dashboard…" />;
  if (error) return <PageError error={error} onRetry={reload} />;
  return <DashboardView sessions={sessions} />;
}

function DashboardView({ sessions }) {
  const { user } = useAuth();
  const latest = sessions[sessions.length - 1];
  const prev = sessions[sessions.length - 2];
  const avg = sessions.length ? Math.round(sessions.reduce((a, s) => a + s.report.scores.overall, 0) / sessions.length) : 0;
  const best = sessions.reduce((m, s) => Math.max(m, s.report.scores.overall), 0);
  const minutes = Math.round(sessions.reduce((a, s) => a + (s.durationSec || 0), 0) / 60);
  const trendData = sessions.map((s, i) => ({ name: `#${i + 1}`, score: s.report.scores.overall, date: new Date(s.createdAt).toLocaleDateString() }));
  const radar = latest ? [
    { k: 'Relevance', v: latest.report.scores.relevance },
    { k: 'Structure', v: latest.report.scores.structure },
    { k: 'Depth', v: latest.report.scores.depth },
    { k: 'Communication', v: latest.report.scores.communication },
    { k: 'Clarity', v: latest.report.speech?.clarity || 0 },
  ] : [];
  const tip = TIPS[new Date().getDate() % TIPS.length];
  const targetRole = getRole(user.targetRole);

  return (
    <div className="page fade-in">
      <div className="page-header">
        <div>
          <h1>Hello, {user.name.split(' ')[0]} 👋</h1>
          <p>Ready for today’s practice? Your target role: <strong style={{ color: 'var(--text)' }}>{targetRole.title}</strong></p>
        </div>
        <Link to="/interview/new" className="btn btn-primary btn-lg"><Mic size={18} /> Start new interview</Link>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <StatCard icon={FileBarChart} label="Interviews completed" value={sessions.length} color="#8b5cf6" />
        <StatCard icon={Target} label="Average score" value={avg} suffix="/100" color="#06b6d4"
          trend={latest && prev ? latest.report.scores.overall - prev.report.scores.overall : null} />
        <StatCard icon={Trophy} label="Best score" value={best} suffix="/100" color="#f59e0b" />
        <StatCard icon={Clock} label="Practice time" value={minutes} suffix="min" color="#10b981" />
      </div>

      <div className="grid grid-3" style={{ marginBottom: 20 }}>
        <div className="card span-2">
          <div className="card-header">
            <h3>Score progress</h3>
            <Link to="/progress" className="btn btn-ghost btn-sm">View details <ArrowRight size={14} /></Link>
          </div>
          {trendData.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={trendData} margin={{ left: -20, right: 10 }}>
                <defs>
                  <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#262c47" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke="#6b7299" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} stroke="#6b7299" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: '#1b2036', border: '1px solid #262c47', borderRadius: 10 }} labelFormatter={(l, p) => p?.[0]?.payload.date || l} />
                <Area type="monotone" dataKey="score" stroke="#8b5cf6" strokeWidth={3} fill="url(#g1)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : <Empty />}
        </div>

        <div className="card">
          <div className="card-header"><h3>Latest skill profile</h3></div>
          {radar.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <RadarChart data={radar} outerRadius="72%">
                <PolarGrid stroke="#262c47" />
                <PolarAngleAxis dataKey="k" tick={{ fill: '#a3a9c7', fontSize: 11 }} />
                <Radar dataKey="v" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.3} />
              </RadarChart>
            </ResponsiveContainer>
          ) : <Empty />}
        </div>
      </div>

      <div className="grid grid-3">
        <div className="card span-2">
          <div className="card-header">
            <h3>Recent interviews</h3>
            <Link to="/history" className="btn btn-ghost btn-sm">See all <ArrowRight size={14} /></Link>
          </div>
          {sessions.length ? (
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead><tr><th>Role</th><th>Mode</th><th>Date</th><th>Score</th><th /></tr></thead>
                <tbody>
                  {[...sessions].reverse().slice(0, 5).map((s) => {
                    const r = getRole(s.roleId);
                    return (
                      <tr key={s.id}>
                        <td><div className="row" style={{ gap: 10 }}><div className="role-icon" style={{ background: `${r.color}22`, color: r.color, width: 32, height: 32 }}><r.icon size={16} /></div>{r.title}</div></td>
                        <td><span className="badge badge-primary" style={{ textTransform: 'capitalize' }}>{s.mode === 'hr' ? 'HR' : s.mode}</span></td>
                        <td className="muted">{new Date(s.createdAt).toLocaleDateString()}</td>
                        <td><strong style={{ color: scoreColor(s.report.scores.overall) }}>{s.report.scores.overall}</strong></td>
                        <td style={{ textAlign: 'right' }}><Link to={`/reports/${s.id}`} className="btn btn-ghost btn-sm">Report</Link></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <Empty />}
        </div>

        <div className="stack">
          <div className="card" style={{ background: 'linear-gradient(160deg, rgba(139,92,246,.2), rgba(6,182,212,.08))' }}>
            <div className="row" style={{ marginBottom: 10 }}><Lightbulb size={18} color="#fcd34d" /><h3>Tip of the day</h3></div>
            <p className="muted" style={{ fontSize: '.92rem' }}>{tip}</p>
          </div>
          <div className="card">
            <div className="card-header"><h3><Sparkles size={16} color="#a78bfa" /> Quick start</h3></div>
            <div className="stack" style={{ gap: 8 }}>
              {JOB_ROLES.slice(0, 4).map((r) => (
                <Link key={r.id} to={`/interview/new?role=${r.id}`} className="row-between" style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--surface-2)' }}>
                  <span className="row" style={{ gap: 10, fontSize: '.9rem' }}><r.icon size={16} color={r.color} /> {r.title}</span>
                  <ArrowRight size={15} color="var(--text-3)" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Empty() {
  return (
    <div className="empty">
      <Mic size={32} />
      <p>No interviews yet.</p>
      <Link to="/interview/new" className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>Start your first interview</Link>
    </div>
  );
}
