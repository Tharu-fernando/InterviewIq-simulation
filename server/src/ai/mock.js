/**
 * Offline AI (no API key needed). Keyword-based evaluator and static question bank —
 * the same logic the frontend used before the backend existed. Also used as the
 * fallback whenever a Claude call fails.
 */
import { getQuestionBank, FOLLOW_UP_TEMPLATES } from '../data/questionBank.js';
import { getRole, KNOWN_SKILLS } from '../data/roles.js';
import { communicationScore, aggregateSpeech, countWords } from '../data/speech.js';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const uid = () => Math.random().toString(36).slice(2, 10);
export const clamp = (n) => Math.round(Math.max(0, Math.min(100, Number(n) || 0)));

export async function generateQuestions({ roleId, mode, count = 5, cvSkills = [] }) {
  const bank = [...getQuestionBank(roleId, mode)];
  const questions = [];

  // Opening question always HR style for a natural start
  if (mode !== 'technical') questions.push({ ...bank.shift(), type: 'hr' });

  if (cvSkills.length) {
    const skill = pick(cvSkills);
    questions.push({
      text: `I see "${skill}" on your CV. Can you describe a project where you used it and what impact it had?`,
      keyPoints: [skill.toLowerCase(), 'project', 'role', 'result', 'challenge'],
      type: 'cv',
    });
  }

  const shuffled = bank.sort(() => Math.random() - 0.5);
  while (questions.length < count && shuffled.length) {
    const q = shuffled.shift();
    questions.push({ type: q.type || (mode === 'hr' ? 'hr' : 'technical'), ...q });
  }
  return questions.slice(0, count).map((q) => ({ ...q, id: uid() }));
}

const STEM_LABELS = {
  communicat: 'communication', priorit: 'prioritisation', concurren: 'concurrency', scal: 'scalability',
  automat: 'automation', profil: 'profiling', authori: 'authorisation', validat: 'input validation',
  invalidat: 'cache invalidation', consisten: 'consistency', reusab: 'reusability', accessib: 'accessibility',
  hypothes: 'hypotheses', confound: 'confounding variables', contribut: 'contribution', impute: 'imputation',
};
const prettyPoint = (p) => STEM_LABELS[p] || p;

const findMissing = (keyPoints = [], answer = '') => {
  const a = answer.toLowerCase();
  return keyPoints.filter((k) => !a.includes(k.toLowerCase()));
};

export async function getFollowUp({ question, answer, alreadyFollowedUp }) {
  if (alreadyFollowedUp) return null;
  if (countWords(answer) < 25) return pick(FOLLOW_UP_TEMPLATES.short);
  const missing = findMissing(question.keyPoints, answer);
  if (missing.length >= Math.ceil((question.keyPoints?.length || 0) * 0.6)) {
    return pick(FOLLOW_UP_TEMPLATES.missing(prettyPoint(missing[0])));
  }
  if (Math.random() < 0.3) return pick(FOLLOW_UP_TEMPLATES.good);
  return null;
}

const STRUCTURE_MARKERS = [
  'first', 'second', 'then', 'next', 'finally', 'for example', 'for instance', 'because',
  'as a result', 'in conclusion', 'situation', 'task', 'action', 'result', 'so ', 'therefore',
];

/** Combine sub-scores into the overall answer score (same weights for mock and Claude). */
export const weightedScore = ({ relevance, structure, depth, communication }) =>
  clamp(relevance * 0.4 + structure * 0.2 + depth * 0.2 + communication * 0.2);

/** Feedback lines that come straight from the measured speech metrics. */
export function speechFeedback(speech) {
  const out = [];
  if (speech?.fillerCount > 3) out.push(`You used ${speech.fillerCount} filler words. Pause silently instead of saying "um" or "like".`);
  if (speech?.paceLabel && speech.paceLabel !== 'Ideal' && speech.paceLabel !== 'No speech') {
    out.push(`Your speaking pace was ${speech.paceLabel.toLowerCase()} (${speech.wpm} WPM). Aim for 120–160 WPM.`);
  }
  return out;
}

export const emptyEvaluation = (question) => ({
  score: 0,
  breakdown: { relevance: 0, structure: 0, depth: 0, communication: 0 },
  coveredPoints: [],
  missingPoints: question.keyPoints || [],
  feedback: ['No answer was recorded for this question.'],
});

export async function evaluateAnswer({ question, answer, speech }) {
  const text = answer || '';
  const words = countWords(text);
  if (words === 0) return emptyEvaluation(question);
  const lower = text.toLowerCase();
  const keyPoints = question.keyPoints || [];

  const covered = keyPoints.filter((k) => lower.includes(k.toLowerCase()));
  const missing = keyPoints.filter((k) => !lower.includes(k.toLowerCase()));

  const relevance = clamp(25 + (keyPoints.length ? covered.length / keyPoints.length : 0.5) * 75 * Math.min(1, words / 30));
  const markers = STRUCTURE_MARKERS.filter((m) => lower.includes(m)).length;
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 3).length;
  const structure = clamp(30 + markers * 12 + Math.min(sentences, 6) * 5);
  const depth = clamp((words / 120) * 100);
  const communication = speech ? communicationScore(speech) : clamp(60 + Math.random() * 20);
  const breakdown = { relevance, structure, depth, communication };

  const feedback = [];
  if (relevance >= 70) feedback.push('Your answer stayed relevant and covered the key ideas well.');
  else feedback.push('Try to address the question more directly and cover the core concepts.');
  if (structure < 60) feedback.push('Structure your answer – e.g. use the STAR method (Situation, Task, Action, Result).');
  if (depth < 50) feedback.push('Add more depth: concrete examples, numbers and outcomes make answers memorable.');
  feedback.push(...speechFeedback(speech));

  return { score: weightedScore(breakdown), breakdown, coveredPoints: covered, missingPoints: missing, feedback };
}

/** Numeric part of the report: averages of per-answer scores + aggregated speech metrics. */
export function reportScores(session) {
  const answered = (session.answers || []).filter((a) => a.evaluation);
  const avg = (fn) => (answered.length ? clamp(answered.reduce((s, a) => s + fn(a), 0) / answered.length) : 0);
  const scores = {
    overall: avg((a) => a.evaluation.score),
    relevance: avg((a) => a.evaluation.breakdown.relevance),
    structure: avg((a) => a.evaluation.breakdown.structure),
    depth: avg((a) => a.evaluation.breakdown.depth),
    communication: avg((a) => a.evaluation.breakdown.communication),
  };
  const speech = aggregateSpeech(answered.map((a) => a.speech));
  return { answered, scores, speech };
}

export async function buildReport(session) {
  const { answered, scores, speech } = reportScores(session);
  const labels = { relevance: 'Answer relevance', structure: 'Answer structure', depth: 'Depth & examples', communication: 'Communication' };
  const sorted = Object.entries(labels).sort((a, b) => scores[b[0]] - scores[a[0]]);

  const strengths = sorted.filter(([k]) => scores[k] >= 65).map(([k, l]) => `${l} (${scores[k]}%)`);
  const weaknesses = sorted.filter(([k]) => scores[k] < 65).reverse().map(([k, l]) => `${l} (${scores[k]}%)`);
  if (!strengths.length) strengths.push(`Strongest area: ${sorted[0][1]}`);

  const missedTopics = [...new Set(answered.flatMap((a) => a.evaluation.missingPoints || []))].slice(0, 8);
  const role = getRole(session.roleId);

  const suggestions = [];
  if (scores.structure < 65) suggestions.push('Practise the STAR method for behavioural answers.');
  if (scores.depth < 65) suggestions.push('Prepare 3–4 detailed project stories with measurable results.');
  if (scores.relevance < 65) suggestions.push(`Revise core ${role.title} topics: ${role.skills.slice(0, 3).join(', ')}.`);
  if (speech?.fillerCount > 5) suggestions.push('Record yourself and practise replacing filler words with short pauses.');
  if (speech && speech.paceLabel !== 'Ideal') suggestions.push('Practise reading aloud at a steady 120–160 words per minute.');
  if (!suggestions.length) suggestions.push('Great work! Try a higher difficulty level to keep challenging yourself.');

  const recommended = getQuestionBank(session.roleId, session.mode === 'hr' ? 'hr' : 'technical')
    .filter((q) => !(session.answers || []).some((a) => a.question?.text === q.text))
    .slice(0, 4)
    .map((q) => q.text);

  return { scores, speech, strengths, weaknesses, missedTopics, suggestions, recommended };
}

export async function extractCvSkills(text) {
  const lower = text.toLowerCase();
  return KNOWN_SKILLS.filter((s) => lower.includes(s.toLowerCase()));
}
