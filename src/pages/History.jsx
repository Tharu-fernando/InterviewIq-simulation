import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Trash2, FileBarChart, Mic } from 'lucide-react';
import useApiData from '../hooks/useApiData.js';
import { PageLoader, PageError } from '../components/PageState.jsx';
import { getSessions, deleteSession } from '../services/storage.js';
import { getRole, JOB_ROLES } from '../data/constants.js';
import { scoreColor } from '../components/ScoreRing.jsx';
import { formatDuration } from '../utils/speechAnalysis.js';

export default function History() {
  const { data, loading, error, reload } = useApiData(() => getSessions(), []);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('all');
  const [mode, setMode] = useState('all');
  const [removed, setRemoved] = useState([]);

  const sessions = useMemo(
    () => (data || [])
      .filter((s) => s.status === 'completed' && s.report && !removed.includes(s.id))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [data, removed]
  );

  if (loading) return <PageLoader label="Loading your interviews…" />;
  if (error) return <PageError error={error} onRetry={reload} />;

  const filtered = sessions.filter((s) =>
    (role === 'all' || s.roleId === role) &&
    (mode === 'all' || s.mode === mode) &&
    getRole(s.roleId).title.toLowerCase().includes(q.toLowerCase()));

  const remove = async (id) => {
    if (!confirm('Delete this interview and its report?')) return;
    try {
      await deleteSession(id);
      setRemoved((r) => [...r, id]);
    } catch (err) {
      alert(`Could not delete the interview: ${err.message}`);
    }
  };

  return (
    <div className="page fade-in">
      <div className="page-header">
        <div>
          <h1>Interview History</h1>
          <p>All your completed mock interviews and reports.</p>
        </div>
        <Link to="/interview/new" className="btn btn-primary"><Mic size={16} /> New interview</Link>
      </div>

      <div className="card">
        <div className="row wrap" style={{ marginBottom: 18 }}>
          <div className="input-icon" style={{ flex: 1, minWidth: 220 }}>
            <Search size={16} />
            <input className="input" placeholder="Search by role…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="select" style={{ width: 'auto' }} value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="all">All roles</option>
            {JOB_ROLES.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
          <div className="tabs">
            {['all', 'technical', 'hr', 'mixed'].map((m) => (
              <button key={m} className={mode === m ? 'active' : ''} onClick={() => setMode(m)} style={{ textTransform: m === 'hr' ? 'uppercase' : 'capitalize' }}>{m}</button>
            ))}
          </div>
        </div>

        {filtered.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead><tr><th>Role</th><th>Mode</th><th>Date</th><th>Duration</th><th>Pace</th><th>Fillers</th><th>Score</th><th /></tr></thead>
              <tbody>
                {filtered.map((s) => {
                  const r = getRole(s.roleId);
                  const sp = s.report.speech;
                  return (
                    <tr key={s.id}>
                      <td>
                        <div className="row" style={{ gap: 10 }}>
                          <div className="role-icon" style={{ background: `${r.color}22`, color: r.color, width: 34, height: 34 }}><r.icon size={17} /></div>
                          <div>
                            <div style={{ fontWeight: 600 }}>{r.title}</div>
                            <div className="subtle">{s.difficulty}{s.demo && ' · sample'}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="badge badge-primary" style={{ textTransform: 'capitalize' }}>{s.mode === 'hr' ? 'HR' : s.mode}</span></td>
                      <td className="muted">{new Date(s.createdAt).toLocaleDateString()}</td>
                      <td className="muted">{formatDuration(s.durationSec || 0)}</td>
                      <td className="muted">{sp ? `${sp.wpm} WPM` : '—'}</td>
                      <td className="muted">{sp ? sp.fillerCount : '—'}</td>
                      <td><strong style={{ color: scoreColor(s.report.scores.overall), fontSize: '1.05rem' }}>{s.report.scores.overall}</strong></td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <Link to={`/reports/${s.id}`} className="btn btn-secondary btn-sm"><FileBarChart size={14} /> Report</Link>
                        <button className="btn btn-ghost btn-icon" onClick={() => remove(s.id)} aria-label="Delete"><Trash2 size={15} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            <FileBarChart size={34} />
            <p>No interviews match your filters.</p>
          </div>
        )}
      </div>
    </div>
  );
}
