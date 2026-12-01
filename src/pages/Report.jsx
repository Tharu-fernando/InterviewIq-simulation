import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Mic, CheckCircle2, AlertCircle, Lightbulb, Target, ChevronDown, Gauge, MessageSquareWarning,
  PauseCircle, AudioLines, Clock, TrendingUp, TrendingDown, Minus, BookOpen, Printer, CornerDownRight, Info,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import useApiData from '../hooks/useApiData.js';
import { PageLoader, PageError } from '../components/PageState.jsx';
import { completedSessions } from '../services/storage.js';
import { prettyPoint } from '../services/aiService.js';
import { getRole } from '../data/constants.js';
import ScoreRing, { scoreColor, scoreLabel } from '../components/ScoreRing.jsx';
import { MetricBar } from '../components/Cards.jsx';
import { formatDuration, IDEAL_WPM } from '../utils/speechAnalysis.js';
import { HighlightFillers } from './interview/InterviewRoom.jsx';

export default function Report() {
  const { sessionId } = useParams();
  const { data: all, loading, error, reload } = useApiData(() => completedSessions(), [sessionId]);
  if (loading) return <PageLoader label="Loading report…" />;
  if (error) return <PageError error={error} onRetry={reload} />;
  return <ReportView session={all.find((s) => s.id === sessionId)} all={all} />;
}

function ReportView({ session, all }) {
  const [open, setOpen] = useState(0);

  if (!session?.report) {
    return (
      <div className="page"><div className="card empty">
        <AlertCircle size={32} /><h2>Report not found</h2>
        <Link to="/history" className="btn btn-primary" style={{ marginTop: 16 }}>Back to history</Link>
      </div></div>
    );
  }

  const { report } = session;
  const { scores, speech } = report;
  const role = getRole(session.roleId);
  const idx = all.findIndex((s) => s.id === session.id);
  const prev = idx > 0 ? all[idx - 1] : null;

  const fillerData = Object.entries(speech?.fillerBreakdown || {}).map(([k, v]) => ({ k: `"${k}"`, v })).sort((a, b) => b.v - a.v);

  return (
    <div className="page fade-in">
      <div className="page-header">
        <div>
          <Link to="/history" className="subtle row" style={{ gap: 6, marginBottom: 8 }}><ArrowLeft size={14} /> All interviews</Link>
          <h1>Performance Report</h1>
          <p>{role.title} · <span style={{ textTransform: 'capitalize' }}>{session.mode === 'hr' ? 'HR' : session.mode}</span> interview · {new Date(session.createdAt).toLocaleString()}</p>
        </div>
        <div className="row">
          <button className="btn btn-secondary" onClick={() => window.print()}><Printer size={16} /> Export</button>
          <Link to={`/interview/new?role=${session.roleId}`} className="btn btn-primary"><Mic size={16} /> Practise again</Link>
        </div>
      </div>

      {/* Overview */}
      <div className="grid grid-3" style={{ marginBottom: 20 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, justifyContent: 'center' }}>
          <ScoreRing value={scores.overall} size={170} stroke={14} label="Overall score" />
          <span className="badge" style={{ background: `${scoreColor(scores.overall)}22`, color: scoreColor(scores.overall), fontSize: '.85rem', padding: '5px 14px' }}>{scoreLabel(scores.overall)}</span>
          {prev && <Delta label="vs previous attempt" value={scores.overall - prev.report.scores.overall} />}
          <div className="row subtle"><Clock size={14} /> {formatDuration(session.durationSec || 0)} · {session.answers.length || session.questions?.length || '—'} questions</div>
        </div>

        <div className="card span-2">
          <div className="card-header"><h3><Target size={18} /> Answer evaluation</h3></div>
          <div className="grid grid-2" style={{ gap: '4px 28px' }}>
            <div>
              <MetricBar label="Answer relevance" value={scores.relevance} color={scoreColor(scores.relevance)} />
              <MetricBar label="Answer structure" value={scores.structure} color={scoreColor(scores.structure)} />
            </div>
            <div>
              <MetricBar label="Depth & examples" value={scores.depth} color={scoreColor(scores.depth)} />
              <MetricBar label="Communication" value={scores.communication} color={scoreColor(scores.communication)} />
            </div>
          </div>
          {prev && (
            <div className="row wrap" style={{ marginTop: 8, gap: 8 }}>
              {['relevance', 'structure', 'depth', 'communication'].map((k) => (
                <span key={k} className="chip" style={{ textTransform: 'capitalize' }}>{k} <Delta value={scores[k] - prev.report.scores[k]} compact /></span>
              ))}
            </div>
          )}
          <div className="grid grid-2" style={{ marginTop: 20 }}>
            <div>
              <h3 className="row" style={{ gap: 8, marginBottom: 10 }}><CheckCircle2 size={17} color="var(--success)" /> Strengths</h3>
              {report.strengths.map((s) => <div key={s} className="list-item" style={{ fontSize: '.9rem' }}>{s}</div>)}
            </div>
            <div>
              <h3 className="row" style={{ gap: 8, marginBottom: 10 }}><AlertCircle size={17} color="var(--warning)" /> Areas to improve</h3>
              {report.weaknesses.length ? report.weaknesses.map((s) => <div key={s} className="list-item" style={{ fontSize: '.9rem' }}>{s}</div>)
                : <div className="subtle">No major weaknesses — great job!</div>}
            </div>
          </div>
        </div>
      </div>

      {/* Communication analysis */}
      {speech && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header"><h3><AudioLines size={18} /> Communication analysis</h3></div>
          <div className="grid grid-4" style={{ marginBottom: 18 }}>
            <SpeechStat icon={Gauge} label="Speaking pace" value={`${speech.wpm} WPM`} sub={speech.paceLabel} ok={speech.paceLabel === 'Ideal'} />
            <SpeechStat icon={MessageSquareWarning} label="Filler words" value={speech.fillerCount} sub={`${speech.fillerRate} per 100 words`} ok={speech.fillerRate < 3} />
            <SpeechStat icon={PauseCircle} label="Long pauses (>2.5s)" value={speech.longPauses} sub={speech.longPauses <= 2 ? 'Well controlled' : 'Try to keep flow'} ok={speech.longPauses <= 2} />
            <SpeechStat icon={AudioLines} label="Clarity indicator" value={`${speech.clarity}%`} sub="Recognition confidence" ok={speech.clarity >= 70} />
          </div>
          <div className="grid grid-2">
            <div>
              <h3 style={{ marginBottom: 12, fontSize: '.92rem' }}>Pace meter</h3>
              <PaceMeter wpm={speech.wpm} />
              <p className="subtle" style={{ marginTop: 10 }}>You spoke {speech.words} words in {formatDuration(speech.durationSec)}.</p>
            </div>
            <div>
              <h3 style={{ marginBottom: 12, fontSize: '.92rem' }}>Filler word breakdown</h3>
              {fillerData.length ? (
                <ResponsiveContainer width="100%" height={Math.max(100, fillerData.length * 34)}>
                  <BarChart data={fillerData} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <XAxis type="number" hide allowDecimals={false} />
                    <YAxis type="category" dataKey="k" stroke="#a3a9c7" fontSize={12} tickLine={false} axisLine={false} width={80} />
                    <Tooltip cursor={{ fill: '#1b2036' }} contentStyle={{ background: '#1b2036', border: '1px solid #262c47', borderRadius: 10 }} />
                    <Bar dataKey="v" name="Count" radius={[0, 6, 6, 0]}>
                      {fillerData.map((_, i) => <Cell key={i} fill={i === 0 ? '#f59e0b' : '#8b5cf6'} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="notice"><CheckCircle2 size={16} /> No filler words detected. Excellent!</div>}
            </div>
          </div>
          <div className="notice" style={{ marginTop: 18 }}><Info size={16} style={{ flexShrink: 0 }} /> These are measurable speech indicators, not a scientifically reliable measurement of confidence.</div>
        </div>
      )}

      {/* Suggestions + practice */}
      <div className="grid grid-3" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header"><h3><Lightbulb size={18} color="#fcd34d" /> Suggestions</h3></div>
          {report.suggestions.map((s, i) => (
            <div key={i} className="list-item" style={{ fontSize: '.9rem' }}><span className="q-dot" style={{ background: 'var(--primary-soft)', color: 'var(--primary-2)' }}>{i + 1}</span>{s}</div>
          ))}
        </div>
        <div className="card">
          <div className="card-header"><h3><AlertCircle size={18} /> Missed key points</h3></div>
          {report.missedTopics.length ? (
            <div className="chips">{report.missedTopics.map((t) => <span key={t} className="chip">{prettyPoint(t)}</span>)}</div>
          ) : <p className="subtle">You covered all the key points!</p>}
          <p className="subtle" style={{ marginTop: 14 }}>Concepts interviewers commonly expect that didn’t appear in your answers.</p>
        </div>
        <div className="card">
          <div className="card-header"><h3><BookOpen size={18} /> Recommended practice</h3></div>
          {report.recommended.length ? report.recommended.map((q) => (
            <div key={q} className="list-item" style={{ fontSize: '.88rem' }}><CornerDownRight size={14} color="var(--primary-2)" style={{ flexShrink: 0, marginTop: 3 }} />{q}</div>
          )) : <p className="subtle">Start a new session to get fresh recommendations.</p>}
        </div>
      </div>

      {/* Per-question */}
      <div className="card">
        <div className="card-header"><h3>Question-by-question feedback</h3></div>
        {session.answers.length === 0 && <p className="subtle">Detailed answers aren’t available for this sample attempt. Complete a new interview to see per-question feedback.</p>}
        {session.answers.map((a, i) => (
          <div key={i} className="accordion-item">
            <button className="accordion-head" onClick={() => setOpen(open === i ? -1 : i)}>
              <span className="q-dot" style={{ background: `${scoreColor(a.evaluation.score)}33`, color: scoreColor(a.evaluation.score), width: 40, height: 40, fontSize: '.9rem' }}>{a.evaluation.score}</span>
              <div style={{ flex: 1 }}>
                <div className="subtle">Question {i + 1} · <span style={{ textTransform: 'uppercase' }}>{a.question.type}</span>{a.parts.some((p) => p.isFollowUp) && ' · with follow-up'}{a.skipped && ' · skipped'}</div>
                <div style={{ fontWeight: 600 }}>{a.question.text}</div>
              </div>
              <ChevronDown size={18} style={{ transform: open === i ? 'rotate(180deg)' : 'none', transition: '.2s' }} />
            </button>
            {open === i && (
              <div className="accordion-body fade-in">
                <div className="grid grid-3">
                  <div className="span-2 stack" style={{ gap: 14 }}>
                    {a.parts.map((p, j) => (
                      <div key={j}>
                        {p.isFollowUp && <div className="followup-tag" style={{ marginBottom: 8 }}><CornerDownRight size={13} /> {p.prompt}</div>}
                        <div className="transcript-box" style={{ minHeight: 0 }}>
                          {p.transcript ? <HighlightFillers text={p.transcript} /> : <span className="subtle">No answer given.</span>}
                        </div>
                      </div>
                    ))}
                    <div>
                      <h3 style={{ fontSize: '.9rem', marginBottom: 8 }}>Feedback</h3>
                      {a.evaluation.feedback.map((f, k) => <div key={k} className="list-item" style={{ fontSize: '.88rem' }}><Lightbulb size={14} color="#fcd34d" style={{ flexShrink: 0, marginTop: 3 }} />{f}</div>)}
                    </div>
                  </div>
                  <div>
                    <MetricBar label="Relevance" value={a.evaluation.breakdown.relevance} color={scoreColor(a.evaluation.breakdown.relevance)} />
                    <MetricBar label="Structure" value={a.evaluation.breakdown.structure} color={scoreColor(a.evaluation.breakdown.structure)} />
                    <MetricBar label="Depth" value={a.evaluation.breakdown.depth} color={scoreColor(a.evaluation.breakdown.depth)} />
                    <MetricBar label="Communication" value={a.evaluation.breakdown.communication} color={scoreColor(a.evaluation.breakdown.communication)} />
                    {a.speech && <p className="subtle" style={{ marginBottom: 12 }}>{a.speech.wpm} WPM · {a.speech.fillerCount} fillers · {a.speech.longPauses} long pauses</p>}
                    <h3 style={{ fontSize: '.85rem', margin: '6px 0 8px' }}>Covered</h3>
                    <div className="chips" style={{ marginBottom: 12 }}>
                      {a.evaluation.coveredPoints.length ? a.evaluation.coveredPoints.map((p) => <span key={p} className="badge badge-success">{prettyPoint(p)}</span>) : <span className="subtle">—</span>}
                    </div>
                    <h3 style={{ fontSize: '.85rem', marginBottom: 8 }}>Missing</h3>
                    <div className="chips">
                      {a.evaluation.missingPoints.length ? a.evaluation.missingPoints.map((p) => <span key={p} className="badge badge-warning">{prettyPoint(p)}</span>) : <span className="subtle">—</span>}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Delta({ value, label, compact }) {
  const Icon = value > 0 ? TrendingUp : value < 0 ? TrendingDown : Minus;
  const cls = value > 0 ? 'up' : value < 0 ? 'down' : '';
  return (
    <span className={`trend ${cls}`} style={!cls ? { color: 'var(--text-3)' } : undefined}>
      <Icon size={13} /> {value > 0 ? '+' : ''}{value}{!compact && label ? ` ${label}` : ''}
    </span>
  );
}

function SpeechStat({ icon: Icon, label, value, sub, ok }) {
  return (
    <div className="live-metric">
      <div className="row" style={{ gap: 6 }}><Icon size={14} color="var(--text-3)" /><span className="l">{label}</span></div>
      <div className="v">{value}</div>
      <span className={`badge ${ok ? 'badge-success' : 'badge-warning'}`} style={{ marginTop: 4 }}>{sub}</span>
    </div>
  );
}

function PaceMeter({ wpm }) {
  const max = 220;
  const pos = Math.min(100, (wpm / max) * 100);
  return (
    <div>
      <div style={{ position: 'relative', height: 14, borderRadius: 99, overflow: 'hidden', display: 'flex' }}>
        <div style={{ width: `${(IDEAL_WPM.min / max) * 100}%`, background: 'rgba(245,158,11,.35)' }} />
        <div style={{ width: `${((IDEAL_WPM.max - IDEAL_WPM.min) / max) * 100}%`, background: 'rgba(16,185,129,.55)' }} />
        <div style={{ flex: 1, background: 'rgba(239,68,68,.35)' }} />
      </div>
      <div style={{ position: 'relative', height: 22 }}>
        <div style={{ position: 'absolute', left: `calc(${pos}% - 7px)`, top: -20, width: 14, height: 26, borderRadius: 4, background: '#fff', boxShadow: '0 0 0 3px var(--bg)' }} />
      </div>
      <div className="row-between subtle"><span>Slow</span><span>Ideal {IDEAL_WPM.min}–{IDEAL_WPM.max}</span><span>Fast</span></div>
    </div>
  );
}
