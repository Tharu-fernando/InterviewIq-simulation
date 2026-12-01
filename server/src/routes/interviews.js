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

router.post('/questions', async (req, res) => {
  const b = req.body || {};
  if (!ROLE_IDS.includes(b.roleId)) throw new HttpError(400, 'Unknown job role.');
  if (!MODES.includes(b.mode)) throw new HttpError(400, 'Unknown interview mode.');
  const count = Math.max(1, Math.min(10, Number(b.count) || 5));
  const useCv = b.useCv ?? (Array.isArray(b.cvSkills) && b.cvSkills.length > 0);
  const skills = req.user.skills || [];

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
    speech: b.speech && typeof b.speech === 'object' ? b.speech : null,
    roleId: ROLE_IDS.includes(b.roleId) ? b.roleId : undefined,
    difficulty: difficulty(b.difficulty),
  });
  res.json({ evaluation });
});

router.post('/report', async (req, res) => {
  const session = v.obj(req.body?.session, 'session');
  if (!Array.isArray(session.answers)) throw new HttpError(400, 'session.answers must be a list.');
  const report = await ai.buildReport(session);
  res.json({ report });
});

export default router;
