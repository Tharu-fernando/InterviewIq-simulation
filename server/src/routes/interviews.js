import { Router } from 'express';
import { requireAuth } from '../lib/auth.js';
import { HttpError, v } from '../lib/http.js';
import { rateLimit } from '../lib/rateLimit.js';
import { ROLE_IDS, MODES, DIFFICULTIES } from '../data/roles.js';
import * as ai from '../ai/index.js';

const router = Router();
router.use(requireAuth);
// AI calls cost money when Claude is on: cap them per user.
router.use(rateLimit({ windowMs: 60 * 60_000, max: 300, key: (req) => req.user.id, message: 'You have reached the hourly AI limit. Please try again later.' }));

const parseQuestion = (q) => {
  v.obj(q, 'question');
  return {
    text: v.str(q.text, 'Question text', { max: 1000 }),
    keyPoints: v.strList(q.keyPoints, 'Key points', { maxItems: 12, maxLen: 120 }),
    type: typeof q.type === 'string' ? q.type : undefined,
  };
};
const difficulty = (d) => (DIFFICULTIES.includes(d) ? d : 'Junior');

// The client sends whole session documents to these endpoints and their text ends up in AI prompts,
// so everything is rebuilt from known fields with size caps (keeps prompt size, and cost, bounded).
const MAX_REPORT_ANSWERS = 20;
const num = (x, max = 1e6) => {
  const n = Number(x);
  return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
};
const PACE_LABELS = ['No speech', 'Too slow', 'Slightly slow', 'Ideal', 'Slightly fast', 'Too fast'];
const parseSpeech = (sp) => {
  if (!sp || typeof sp !== 'object' || Array.isArray(sp)) return null;
  const fillerBreakdown = {};
  if (sp.fillerBreakdown && typeof sp.fillerBreakdown === 'object') {
    for (const [k, val] of Object.entries(sp.fillerBreakdown).slice(0, 30)) fillerBreakdown[String(k).slice(0, 30)] = num(val, 10_000);
  }
  return {
    words: num(sp.words, 100_000),
    durationSec: num(sp.durationSec, 36_000),
    wpm: num(sp.wpm, 1000),
    paceLabel: PACE_LABELS.includes(sp.paceLabel) ? sp.paceLabel : 'Ideal',
    fillerCount: num(sp.fillerCount, 10_000),
    fillerRate: num(sp.fillerRate, 100),
    longPauses: num(sp.longPauses, 10_000),
    clarity: num(sp.clarity, 100),
    fillerBreakdown,
  };
};
const parseEvaluation = (e) => {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return undefined;
  const b = e.breakdown && typeof e.breakdown === 'object' ? e.breakdown : {};
  return {
    score: num(e.score, 100),
    breakdown: { relevance: num(b.relevance, 100), structure: num(b.structure, 100), depth: num(b.depth, 100), communication: num(b.communication, 100) },
    missingPoints: v.strList(e.missingPoints, 'Missing points', { maxItems: 12, maxLen: 120 }),
  };
};
const parseReportSession = (raw) => {
  const session = v.obj(raw, 'session');
  if (!Array.isArray(session.answers)) throw new HttpError(400, 'session.answers must be a list.');
  if (session.answers.length > MAX_REPORT_ANSWERS) throw new HttpError(400, `A report covers at most ${MAX_REPORT_ANSWERS} answers.`);
  return {
    roleId: ROLE_IDS.includes(session.roleId) ? session.roleId : undefined,
    mode: MODES.includes(session.mode) ? session.mode : 'mixed',
    difficulty: difficulty(session.difficulty),
    answers: session.answers.map((a) => {
      v.obj(a, 'answer');
      return {
        question: parseQuestion(a.question),
        transcript: v.str(a.transcript, 'Transcript', { max: 30000, required: false }),
        speech: parseSpeech(a.speech),
        evaluation: parseEvaluation(a.evaluation),
      };
    }),
  };
};

router.post('/questions', async (req, res) => {
  const b = req.body || {};
  if (!ROLE_IDS.includes(b.roleId)) throw new HttpError(400, 'Unknown job role.');
  if (!MODES.includes(b.mode)) throw new HttpError(400, 'Unknown interview mode.');
  const count = Math.max(1, Math.min(10, Number(b.count) || 5));
  const useCv = b.useCv ?? (Array.isArray(b.cvSkills) && b.cvSkills.length > 0);
  const skills = Array.isArray(req.user.skills) ? req.user.skills : [];

  const questions = await ai.generateQuestions({
    roleId: b.roleId,
    mode: b.mode,
    count,
    difficulty: difficulty(b.difficulty),
    cvSkills: useCv ? skills : [],
    cvText: useCv ? req.user.cv_text || '' : '',
  });
  res.json({ questions });
});

router.post('/follow-up', async (req, res) => {
  const b = req.body || {};
  const followUp = await ai.getFollowUp({
    question: parseQuestion(b.question),
    answer: v.str(b.answer, 'Answer', { max: 20000, required: false }),
    alreadyFollowedUp: Boolean(b.alreadyFollowedUp),
    difficulty: difficulty(b.difficulty),
  });
  res.json({ followUp });
});

router.post('/evaluate', async (req, res) => {
  const b = req.body || {};
  const evaluation = await ai.evaluateAnswer({
    question: parseQuestion(b.question),
    answer: v.str(b.answer, 'Answer', { max: 30000, required: false }),
    speech: parseSpeech(b.speech),
    roleId: ROLE_IDS.includes(b.roleId) ? b.roleId : undefined,
    difficulty: difficulty(b.difficulty),
  });
  res.json({ evaluation });
});

router.post('/report', async (req, res) => {
  const report = await ai.buildReport(parseReportSession(req.body?.session));
  res.json({ report });
});

export default router;
