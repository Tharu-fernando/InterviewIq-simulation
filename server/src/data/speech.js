// Copy of src/utils/speechAnalysis.js helpers the server needs. Keep the two in sync.
export const FILLER_WORDS = ['um', 'uh', 'erm', 'ah', 'like', 'you know', 'basically', 'actually', 'literally', 'sort of', 'kind of', 'i mean'];

export const IDEAL_WPM = { min: 120, max: 160 };
export const LONG_PAUSE_SEC = 2.5;

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function countWords(text = '') {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function detectFillers(text = '') {
  const lower = ` ${text.toLowerCase()} `;
  const breakdown = {};
  let total = 0;
  FILLER_WORDS.forEach((f) => {
    const re = new RegExp(`\\b${escape(f)}\\b`, 'g');
    const n = (lower.match(re) || []).length;
    if (n) {
      breakdown[f] = n;
      total += n;
    }
  });
  return { total, breakdown };
}

/**
 * Measurable speech indicators for one answer.
 * @param {object} p
 * @param {string} p.transcript
 * @param {number} p.durationSec   total speaking window
 * @param {number[]} p.resultTimes timestamps (ms) when speech chunks were recognised – used for pause detection
 * @param {number[]} p.confidences recognition confidences (0-1) when available
 */
export function analyzeSpeech({ transcript = '', durationSec = 0, resultTimes = [], confidences = [] }) {
  const words = countWords(transcript);
  const minutes = Math.max(durationSec, 1) / 60;
  const wpm = durationSec > 0 ? Math.round(words / minutes) : 0;
  const fillers = detectFillers(transcript);

  const pauses = [];
  for (let i = 1; i < resultTimes.length; i++) {
    const gap = (resultTimes[i] - resultTimes[i - 1]) / 1000;
    if (gap >= LONG_PAUSE_SEC) pauses.push(Number(gap.toFixed(1)));
  }

  const avgConfidence = confidences.length
    ? confidences.reduce((a, b) => a + b, 0) / confidences.length
    : null;

  const fillerRate = words ? (fillers.total / words) * 100 : 0; // fillers per 100 words

  // Clarity indicator: a heuristic blend of recognition confidence and filler rate.
  const confScore = avgConfidence != null ? avgConfidence * 100 : 80;
  const clarity = Math.round(Math.max(0, Math.min(100, confScore - fillerRate * 3)));

  return {
    words,
    durationSec: Math.round(durationSec),
    wpm,
    paceLabel: paceLabel(wpm),
    fillerCount: fillers.total,
    fillerBreakdown: fillers.breakdown,
    fillerRate: Number(fillerRate.toFixed(1)),
    longPauses: pauses.length,
    pauseDurations: pauses,
    clarity,
  };
}

export function paceLabel(wpm) {
  if (!wpm) return 'No speech';
  if (wpm < 100) return 'Too slow';
  if (wpm < IDEAL_WPM.min) return 'Slightly slow';
  if (wpm <= IDEAL_WPM.max) return 'Ideal';
  if (wpm <= 185) return 'Slightly fast';
  return 'Too fast';
}

export function communicationScore(m) {
  if (!m.words) return 0;
  let s = 100;
  const { min, max } = IDEAL_WPM;
  if (m.wpm < min) s -= Math.min(30, (min - m.wpm) * 0.5);
  if (m.wpm > max) s -= Math.min(30, (m.wpm - max) * 0.5);
  s -= Math.min(30, m.fillerRate * 4);
  s -= Math.min(20, m.longPauses * 5);
  s = s * 0.75 + m.clarity * 0.25;
  return Math.round(Math.max(0, Math.min(100, s)));
}

/** Merge per-answer metrics into session-level metrics */
export function aggregateSpeech(list) {
  const valid = list.filter(Boolean);
  if (!valid.length) return null;
  const sum = (k) => valid.reduce((a, m) => a + (m[k] || 0), 0);
  const words = sum('words');
  const durationSec = sum('durationSec');
  const breakdown = {};
  valid.forEach((m) =>
    Object.entries(m.fillerBreakdown || {}).forEach(([k, v]) => {
      breakdown[k] = (breakdown[k] || 0) + v;
    })
  );
  const fillerCount = sum('fillerCount');
  const wpm = durationSec ? Math.round(words / (durationSec / 60)) : 0;
  return {
    words,
    durationSec,
    wpm,
    paceLabel: paceLabel(wpm),
    fillerCount,
    fillerBreakdown: breakdown,
    fillerRate: words ? Number(((fillerCount / words) * 100).toFixed(1)) : 0,
    longPauses: sum('longPauses'),
    clarity: Math.round(sum('clarity') / valid.length),
  };
}

export const formatDuration = (sec = 0) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};
