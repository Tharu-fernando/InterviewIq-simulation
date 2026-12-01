/**
 * AI interviewer API. The server uses Claude when ANTHROPIC_API_KEY is set,
 * otherwise an offline keyword-based evaluator (see server/src/ai).
 *
 *   POST /api/interviews/questions   -> generateQuestions
 *   POST /api/interviews/follow-up   -> getFollowUp
 *   POST /api/interviews/evaluate    -> evaluateAnswer
 *   POST /api/interviews/report      -> buildReport
 */
import { api } from './api.js';

export async function generateQuestions({ roleId, mode, count = 5, difficulty, useCv = false }) {
  return (await api('/interviews/questions', { method: 'POST', body: { roleId, mode, count, difficulty, useCv } })).questions;
}

/** Returns a follow-up question string, or null to move on. */
export async function getFollowUp({ question, answer, alreadyFollowedUp, difficulty }) {
  return (await api('/interviews/follow-up', { method: 'POST', body: { question, answer, alreadyFollowedUp, difficulty } })).followUp;
}

export async function evaluateAnswer({ question, answer, speech, roleId, difficulty }) {
  return (await api('/interviews/evaluate', { method: 'POST', body: { question, answer, speech, roleId, difficulty } })).evaluation;
}

export async function buildReport(session) {
  // Only send what the report needs (questions + answers), not audio or UI state.
  const { id, roleId, mode, difficulty, answers } = session;
  return (await api('/interviews/report', { method: 'POST', body: { session: { id, roleId, mode, difficulty, answers } } })).report;
}

// Offline-evaluator key points are stored as word stems for fuzzy matching; map them to readable labels.
const STEM_LABELS = {
  communicat: 'communication', priorit: 'prioritisation', concurren: 'concurrency', scal: 'scalability',
  automat: 'automation', profil: 'profiling', authori: 'authorisation', validat: 'input validation',
  invalidat: 'cache invalidation', consisten: 'consistency', reusab: 'reusability', accessib: 'accessibility',
  hypothes: 'hypotheses', confound: 'confounding variables', contribut: 'contribution', impute: 'imputation',
};
export const prettyPoint = (p) => STEM_LABELS[p] || p;
