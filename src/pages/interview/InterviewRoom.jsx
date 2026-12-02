import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  Mic, Square, Bot, SkipForward, X, Volume2, VolumeX, Keyboard, Clock, Gauge, MessageSquareWarning,
  PauseCircle, CornerDownRight, AlertTriangle, Send, RotateCcw, Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { getSession, saveSession, deleteSession } from '../../services/storage.js';
import { getFollowUp, evaluateAnswer, buildReport } from '../../services/aiService.js';
import { getRole, FILLER_WORDS } from '../../data/constants.js';
import { analyzeSpeech, aggregateSpeech, countWords, detectFillers, formatDuration } from '../../utils/speechAnalysis.js';
import useSpeechRecognition from '../../hooks/useSpeechRecognition.js';
import useAudioRecorder from '../../hooks/useAudioRecorder.js';
import useSpeechSynthesis from '../../hooks/useSpeechSynthesis.js';
import useApiData from '../../hooks/useApiData.js';
import { PageLoader, PageError } from '../../components/PageState.jsx';

const MAX_ANSWER_SEC = 180; // answers are submitted automatically at 3 minutes
const WRAP_UP_SEC = 120; // after 2 minutes of speaking, Ava gently suggests wrapping up
const WRAP_UP_NOTES = [
  'That’s a really good amount of detail. You can start wrapping up whenever you’re ready.',
  'Thanks, that’s plenty to go on. Feel free to finish your point and stop there.',
  'Great, I’ve got a clear picture. You can wrap up in your own time.',
];

// Shown when the browser's speech recognition stops and can't continue (see hooks/useSpeechRecognition.js).
const SPEECH_ERRORS = {
  'not-allowed': 'Microphone access is blocked for this site. Allow it in the browser’s address bar, or switch to typing.',
  'service-not-allowed': 'This browser doesn’t allow speech recognition here. Use Chrome or Edge, or switch to typing.',
  'audio-capture': 'No microphone was found. Plug one in or check your sound settings, or switch to typing.',
  'language-not-supported': 'Speech recognition isn’t available for this language. Please switch to typing.',
  network: 'Speech recognition needs an internet connection and couldn’t reach the browser’s speech service. What you said so far is kept — finish your answer, or switch to typing.',
  stopped: 'Speech recognition stopped unexpectedly. What you said so far is kept — finish your answer, or switch to typing.',
};
const SINGLE_FILLERS = new Set(FILLER_WORDS.filter((f) => !f.includes(' ')));

export default function InterviewRoom() {
  const { sessionId } = useParams();
  const { data: session, loading, error, reload } = useApiData(() => getSession(sessionId), [sessionId]);
  if (loading) return <PageLoader label="Loading interview…" />;
  if (error) return <PageError error={error} onRetry={reload} />;
  return <InterviewRoomView key={sessionId} session={session} />;
}

function InterviewRoomView({ session }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const sr = useSpeechRecognition();
  const recorder = useAudioRecorder();
  const tts = useSpeechSynthesis();

  const [phase, setPhase] = useState('intro'); // intro | speaking | ready | recording | thinking | finishing
  const [qIndex, setQIndex] = useState(0);
  const [prompt, setPrompt] = useState({ text: '', isFollowUp: false });
  const [parts, setParts] = useState([]); // answer parts for current question (main + follow-up)
  const [answers, setAnswers] = useState([]);
  const [voiceOn, setVoiceOn] = useState(session?.voice ?? true);
  const [textMode, setTextMode] = useState(!sr.supported);
  const [typed, setTyped] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [answerSec, setAnswerSec] = useState(0);
  const [micError, setMicError] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [wrapUpNote, setWrapUpNote] = useState('');
  const wrapUpGiven = useRef(false);
  const phaseRef = useRef(phase);
  const startedAt = useRef(null);
  const answerStart = useRef(0);
  const transcriptRef = useRef(null);

  const role = session ? getRole(session.roleId) : null;
  const questions = session?.questions || [];
  const question = questions[qIndex];

  // Session timer
  useEffect(() => {
    if (phase === 'intro' || phase === 'finishing') return;
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [phase]);

  // Answer timer (+ auto-stop)
  useEffect(() => {
    if (phase !== 'recording') return;
    const t = setInterval(() => {
      const s = Math.floor((Date.now() - answerStart.current) / 1000);
      setAnswerSec(s);
    }, 250);
    return () => clearInterval(t);
  }, [phase]);

  useEffect(() => {
    if (phase === 'recording' && answerSec >= MAX_ANSWER_SEC) submitAnswer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answerSec]);

  useEffect(() => { phaseRef.current = phase; }, [phase]);

  // A long spoken answer: Ava kindly says it's fine to wrap up (once per answer). Listening pauses
  // while she talks so her words don't end up in the transcript, then carries on.
  useEffect(() => {
    if (phase !== 'recording' || textMode || wrapUpGiven.current || answerSec < WRAP_UP_SEC) return;
    wrapUpGiven.current = true;
    const note = WRAP_UP_NOTES[qIndex % WRAP_UP_NOTES.length];
    setWrapUpNote(note);
    if (!voiceOn || !tts.supported) return;
    sr.pause();
    // Some browsers occasionally never report the end of speech: never stay paused for more than 12 s.
    Promise.race([tts.speak(note, { enabled: true }), new Promise((r) => setTimeout(r, 12_000))]).then(() => {
      if (phaseRef.current === 'recording') sr.resume();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answerSec, phase, textMode]);

  useEffect(() => {
    if (transcriptRef.current) transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
  }, [sr.finalText, sr.interim]);

  // Tell the student straight away if listening stops mid-answer.
  useEffect(() => {
    if (sr.error && phase === 'recording') setMicError(SPEECH_ERRORS[sr.error] || SPEECH_ERRORS.stopped);
  }, [sr.error, phase]);

  const liveText = `${sr.finalText} ${sr.interim}`.trim();
  const live = useMemo(() => {
    const words = countWords(liveText);
    return {
      words,
      wpm: answerSec > 3 ? Math.round(words / (answerSec / 60)) : 0,
      fillers: detectFillers(liveText).total,
    };
  }, [liveText, answerSec]);

  if (!session) {
    return (
      <div className="center-screen"><div>
        <h2>Interview not found</h2>
        <Link to="/interview/new" className="btn btn-primary" style={{ marginTop: 16 }}>Start a new interview</Link>
      </div></div>
    );
  }

  const ask = async (text, isFollowUp = false) => {
    setPrompt({ text, isFollowUp });
    setTyped('');
    setAnswerSec(0);
    setPhase('speaking');
    await tts.speak(text, { enabled: voiceOn });
    setPhase('ready');
  };

  const begin = async () => {
    startedAt.current = Date.now();
    setPhase('speaking');
    await tts.speak(`Hi ${user.name.split(' ')[0]}, I'm Ava, and I'll be your interviewer today for the ${role.title} role. Let's begin.`, { enabled: voiceOn });
    ask(questions[0].text);
  };

  const startAnswer = async () => {
    setMicError('');
    setWrapUpNote('');
    wrapUpGiven.current = false;
    answerStart.current = Date.now();
    setAnswerSec(0);
    if (!textMode) {
      try {
        await recorder.start();
        sr.start();
      } catch {
        setMicError('Microphone access was blocked. Switched to typing mode.');
        setTextMode(true);
      }
    }
    setPhase('recording');
  };

  const submitAnswer = async (skip = false) => {
    let transcript = '';
    let speech = null;
    let audioUrl = null;
    const durationSec = (Date.now() - answerStart.current) / 1000;
    setWrapUpNote('');

    if (phase === 'recording' && !textMode) {
      if (tts.speaking) tts.cancel(); // stopped while Ava was giving her wrap-up note
      const res = sr.stop();
      const rec = await recorder.stop();
      transcript = skip ? '' : res.transcript;
      audioUrl = rec.url;
      if (!skip && !transcript) {
        // Nothing was recognised: don't submit an empty answer (it would score 0).
        setMicError(sr.error ? SPEECH_ERRORS[sr.error] || SPEECH_ERRORS.stopped
          : 'No speech was captured for this answer. Check that your microphone is on and not muted, then answer again — or switch to typing.');
        setPhase('ready');
        return;
      }
      if (transcript) speech = analyzeSpeech({
        transcript,
        durationSec: Math.max(1, rec.durationSec - (res.pausedSec || 0)), // Ava's note isn't speaking time
        resultTimes: res.resultTimes,
        confidences: res.confidences,
      });
    } else {
      transcript = skip ? '' : typed.trim();
      if (!skip && !transcript) {
        setMicError('Type your answer first, or press Skip to move on.');
        return; // stay in the answer box
      }
    }

    const part = { prompt: prompt.text, isFollowUp: prompt.isFollowUp, transcript, speech, audioUrl, durationSec: Math.round(durationSec) };
    const allParts = [...parts, part];
    setPhase('thinking');
    setMicError('');

    // Like a real interviewer: maybe dig deeper with a follow-up question
    if (!prompt.isFollowUp && !skip && transcript) {
      const follow = await getFollowUp({ question, answer: transcript, alreadyFollowedUp: false, difficulty: session.difficulty })
        .catch(() => null); // a follow-up is optional; carry on without one
      if (follow) {
        setParts(allParts);
        return ask(follow, true);
      }
    }

    const combined = allParts.map((p) => p.transcript).filter(Boolean).join(' ');
    const aggSpeech = aggregateSpeech(allParts.map((p) => p.speech));
    let evaluation;
    try {
      evaluation = await evaluateAnswer({ question, answer: combined, speech: aggSpeech, roleId: session.roleId, difficulty: session.difficulty });
    } catch (err) {
      // Keep the answer so it can be resubmitted (as text) once the server is reachable again.
      setMicError(`Could not evaluate your answer: ${err.message} Your answer is kept below — submit it again.`);
      setTextMode(true);
      setTyped(transcript);
      setParts(allParts.slice(0, -1));
      setPhase('recording');
      return;
    }
    const answer = {
      question,
      parts: allParts.map(({ audioUrl: _a, ...p }) => p), // blob URLs don't survive reloads
      transcript: combined,
      speech: aggSpeech,
      evaluation,
      skipped: skip,
    };
    const nextAnswers = [...answers, answer];
    setAnswers(nextAnswers);
    setParts([]);
    // Progress save; if it fails, the full session is saved again at the end.
    saveSession({ ...session, answers: nextAnswers }).catch((err) => console.warn('Progress save failed:', err.message));

    if (qIndex + 1 < questions.length) {
      setQIndex(qIndex + 1);
      const bridges = ['Thank you.', 'Okay, great.', 'Got it, thanks.', 'Alright.'];
      ask(`${bridges[qIndex % bridges.length]} ${questions[qIndex + 1].text}`);
    } else {
      finish(nextAnswers);
    }
  };

  const finish = async (finalAnswers = answers) => {
    tts.cancel();
    if (sr.listening) sr.stop();
    if (recorder.recording) await recorder.stop();
    recorder.release();
    if (!finalAnswers.length) {
      await deleteSession(session.id).catch(() => {});
      return navigate('/dashboard');
    }
    setPhase('finishing');
    const done = { ...session, answers: finalAnswers };
    try {
      const report = await buildReport(done);
      await saveSession({
        ...done, report, status: 'completed',
        durationSec: Math.floor((Date.now() - (startedAt.current || Date.now())) / 1000),
        completedAt: new Date().toISOString(),
      });
      navigate(`/reports/${session.id}`, { replace: true });
    } catch (err) {
      setMicError(`Could not build your report: ${err.message} Press "End" to try again.`);
      setPhase('ready');
    }
  };

  const retry = async () => {
    if (tts.speaking) tts.cancel();
    if (!textMode) { sr.stop(); await recorder.stop(); }
    setWrapUpNote('');
    setTyped('');
    setPhase('ready');
  };

  if (phase === 'finishing') {
    return (
      <div className="room"><div className="center-screen" style={{ flex: 1 }}><div>
        <div className="ai-orb thinking" style={{ margin: '0 auto 28px' }}><Sparkles size={44} color="#fff" /></div>
        <h2>Analysing your interview…</h2>
        <p className="muted" style={{ marginTop: 8 }}>Evaluating answers, speech patterns and building your report.</p>
      </div></div></div>
    );
  }

  const orbClass = phase === 'speaking' || tts.speaking ? 'speaking' : phase === 'thinking' ? 'thinking' : '';
  const progress = ((qIndex + (phase === 'intro' ? 0 : 0.5)) / questions.length) * 100;

  return (
    <div className="room">
      <header className="room-top">
        <div className="row">
          <span className="logo-mark">IQ</span>
          <div>
            <div style={{ fontWeight: 700 }}>{role.title} Interview</div>
            <div className="subtle" style={{ textTransform: 'capitalize' }}>{session.mode === 'hr' ? 'HR' : session.mode} · {session.difficulty}</div>
          </div>
        </div>
        <div className="row">
          <span className="chip"><Clock size={14} /> {formatDuration(elapsed)}</span>
          <span className="chip">Question {Math.min(qIndex + 1, questions.length)} / {questions.length}</span>
          <button className="btn btn-ghost btn-icon" onClick={() => { setVoiceOn(!voiceOn); tts.cancel(); }} title="Toggle AI voice">
            {voiceOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button className="btn btn-danger btn-sm" onClick={() => setConfirmEnd(true)}><X size={15} /> End</button>
        </div>
      </header>
      <div className="bar" style={{ borderRadius: 0, height: 3 }}><span style={{ width: `${progress}%` }} /></div>

      <div className="room-body">
        <div className="card interviewer">
          <div className={`ai-orb ${orbClass}`}><Bot size={54} color="#fff" /></div>
          <div>
            <div className="subtle" style={{ marginBottom: 8 }}>
              {phase === 'speaking' || (phase === 'recording' && tts.speaking) ? 'Ava is speaking…'
                : phase === 'thinking' ? 'Ava is thinking…' : phase === 'recording' ? 'Listening…' : 'Ava · AI Interviewer'}
            </div>
            {phase === 'intro' ? (
              <>
                <div className="question-text">Hi {user.name.split(' ')[0]}! Ready for your {role.title} interview?</div>
                <p className="muted" style={{ marginTop: 12 }}>{questions.length} questions · I may ask follow-ups based on your answers.</p>
              </>
            ) : (
              <>
                {prompt.isFollowUp && <div className="followup-tag" style={{ marginBottom: 10 }}><CornerDownRight size={13} /> Follow-up question</div>}
                <div className="question-text fade-in" key={prompt.text}>{prompt.text || '…'}</div>
              </>
            )}
          </div>

          {phase === 'recording' && wrapUpNote && (
            <div className="notice fade-in"><Bot size={16} style={{ flexShrink: 0 }} /> <span><strong>Ava:</strong> {wrapUpNote}</span></div>
          )}
          {micError && <div className="notice warn"><AlertTriangle size={16} /> {micError}</div>}
          {!sr.supported && phase !== 'intro' && (
            <div className="notice warn"><AlertTriangle size={16} style={{ flexShrink: 0 }} /> Speech recognition isn’t supported in this browser. Use Chrome or Edge for voice answers — typing mode is enabled.</div>
          )}

          {phase !== 'intro' && (
            textMode ? (
              <textarea className="textarea" rows={6} placeholder={phase === 'recording' ? 'Type your answer…' : 'Press “Start answering” to begin'}
                disabled={phase !== 'recording'} value={typed} onChange={(e) => setTyped(e.target.value)} style={{ minHeight: 150 }} />
            ) : (
              <div className="transcript-box" ref={transcriptRef}>
                {parts.length > 0 && (
                  <div className="subtle" style={{ marginBottom: 8 }}>Previous answer: “{parts[parts.length - 1].transcript.slice(0, 140)}{parts[parts.length - 1].transcript.length > 140 ? '…' : ''}”</div>
                )}
                {phase === 'recording' || liveText ? (
                  <>
                    <HighlightFillers text={sr.finalText} /> <span className="interim">{sr.interim}</span>
                    {!liveText && <span className="subtle">Start speaking — your words will appear here…</span>}
                  </>
                ) : <span className="subtle">Your live transcript will appear here.</span>}
              </div>
            )
          )}

          {/* Controls */}
          <div className="row" style={{ justifyContent: 'center', gap: 18, flexWrap: 'wrap' }}>
            {phase === 'intro' && <button className="btn btn-primary btn-lg" onClick={begin}><Mic size={18} /> Begin interview</button>}

            {phase === 'ready' && (
              <>
                <button className="btn btn-ghost" onClick={() => submitAnswer(true)}><SkipForward size={16} /> Skip</button>
                {textMode ? (
                  <button className="btn btn-primary btn-lg" onClick={startAnswer}><Keyboard size={18} /> Start answering</button>
                ) : (
                  <div style={{ textAlign: 'center' }}>
                    <button className="mic-btn" onClick={startAnswer} aria-label="Start answering"><Mic size={30} /></button>
                    <div className="subtle" style={{ marginTop: 8 }}>Tap to answer</div>
                  </div>
                )}
                <button className="btn btn-ghost" onClick={() => tts.speak(prompt.text, { enabled: true })}><Volume2 size={16} /> Repeat</button>
              </>
            )}

            {phase === 'recording' && (
              <>
                <button className="btn btn-ghost" onClick={retry}><RotateCcw size={16} /> Restart</button>
                {textMode ? (
                  <button className="btn btn-primary btn-lg" disabled={!typed.trim()} onClick={() => submitAnswer()}><Send size={18} /> Submit answer</button>
                ) : (
                  <div style={{ textAlign: 'center' }}>
                    <button className="mic-btn recording" onClick={() => submitAnswer()} aria-label="Stop and submit"><Square size={26} fill="#fff" /></button>
                    <div className="subtle" style={{ marginTop: 8 }}>
                      {formatDuration(answerSec)} / {formatDuration(MAX_ANSWER_SEC)}
                      {MAX_ANSWER_SEC - answerSec <= 15 && (
                        <span style={{ color: 'var(--warning, #f59e0b)', fontWeight: 600 }}> · {Math.max(0, MAX_ANSWER_SEC - answerSec)}s left</span>
                      )}
                    </div>
                  </div>
                )}
                {!textMode && (
                  <div className="waveform">{recorder.levels.map((h, i) => <span key={i} style={{ height: h }} />)}</div>
                )}
              </>
            )}

            {(phase === 'speaking' || phase === 'thinking') && (
              <div className="row muted"><span className="spinner" style={{ borderTopColor: 'var(--primary)' }} /> {phase === 'speaking' ? 'Listen to the question…' : 'Analysing your answer…'}</div>
            )}
          </div>

          {sr.supported && (phase === 'ready' || phase === 'intro') && (
            <button className="btn btn-ghost btn-sm" onClick={() => setTextMode(!textMode)}>
              {textMode ? <><Mic size={14} /> Switch to voice answers</> : <><Keyboard size={14} /> Prefer typing?</>}
            </button>
          )}
        </div>

        {/* Side panel */}
        <div className="stack">
          <div className="card">
            <div className="card-header"><h3>Live speech indicators</h3></div>
            <div className="grid grid-2" style={{ gap: 10 }}>
              <LiveMetric icon={Clock} label="Speaking time" value={formatDuration(phase === 'recording' ? answerSec : 0)} />
              <LiveMetric icon={Gauge} label="Words / min" value={phase === 'recording' && !textMode ? live.wpm : '–'}
                color={live.wpm && (live.wpm < 110 || live.wpm > 170) ? 'var(--warning)' : undefined} />
              <LiveMetric icon={MessageSquareWarning} label="Filler words" value={phase === 'recording' && !textMode ? live.fillers : '–'}
                color={live.fillers > 3 ? 'var(--warning)' : undefined} />
              <LiveMetric icon={PauseCircle} label="Words spoken" value={phase === 'recording' ? (textMode ? countWords(typed) : live.words) : '–'} />
            </div>
            <p className="subtle" style={{ marginTop: 12 }}>Ideal pace is 120–160 WPM. These are measurable indicators, not a measure of confidence.</p>
          </div>

          <div className="card">
            <div className="card-header"><h3>Questions</h3><span className="subtle">{answers.length} answered</span></div>
            {questions.map((q, i) => (
              <div key={q.id} className={`q-list-item ${i < qIndex || (i === qIndex && answers.length > i) ? 'done' : ''} ${i === qIndex && phase !== 'intro' ? 'current' : ''}`}>
                <span className="q-dot">{i + 1}</span>
                <span>{i <= qIndex && phase !== 'intro' ? q.text : <span className="subtle">Hidden until asked</span>}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {confirmEnd && (
        <div className="overlay show" style={{ display: 'grid', placeItems: 'center', zIndex: 60 }}>
          <div className="card fade-in" style={{ maxWidth: 420, margin: 20 }}>
            <h2>End interview early?</h2>
            <p className="muted" style={{ margin: '10px 0 20px' }}>
              {answers.length ? `You've answered ${answers.length} of ${questions.length} questions. We'll generate a report for the answered questions.` : 'You haven’t answered any questions yet, so no report will be generated.'}
            </p>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setConfirmEnd(false)}>Continue interview</button>
              <button className="btn btn-danger" onClick={() => { setConfirmEnd(false); finish(); }}>End now</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LiveMetric({ icon: Icon, label, value, color }) {
  return (
    <div className="live-metric">
      <div className="row" style={{ gap: 6 }}><Icon size={14} color="var(--text-3)" /><span className="l">{label}</span></div>
      <div className="v" style={color ? { color } : undefined}>{value}</div>
    </div>
  );
}

export function HighlightFillers({ text = '' }) {
  return text.split(/(\s+)/).map((tok, i) => {
    const clean = tok.toLowerCase().replace(/[^a-z']/g, '');
    return SINGLE_FILLERS.has(clean) ? <mark key={i}>{tok}</mark> : <span key={i}>{tok}</span>;
  });
}
