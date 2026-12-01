/**
 * DeepSeek provider (OpenAI-style Chat Completions API, https://api-docs.deepseek.com).
 * Prompts live in ./engine.js. DeepSeek's JSON mode guarantees valid JSON but not the shape,
 * so the schema and an example are added to the prompt and engine.js coerces the result.
 */
import { config } from '../config.js';
import { createEngine } from './engine.js';

const MAX_ATTEMPTS = 3;
const RETRY_STATUS = new Set([429, 500, 503, 504]);

// Time limits per effort level. A normal call takes 0.5–5 s, but a request occasionally hangs,
// so each attempt gets its own timeout and is retried while the total budget allows.
// "low" calls happen while the student waits mid-interview, so they get the shortest limits.
const scale = Number(process.env.DEEPSEEK_TIMEOUT_SCALE) || 1; // tests shrink the limits
const TIMING = Object.fromEntries(Object.entries({
  low: { attemptMs: 20_000, totalMs: 45_000 },
  medium: { attemptMs: 60_000, totalMs: 120_000 },
  high: { attemptMs: 90_000, totalMs: 180_000 },
}).map(([k, t]) => [k, { attemptMs: t.attemptMs * scale, totalMs: t.totalMs * scale }]));

// Map the engine's effort levels onto DeepSeek's thinking controls.
// "low" calls (questions, follow-ups, CV skills) skip thinking for speed.
const EFFORT = {
  low: { thinking: { type: 'disabled' } },
  medium: { thinking: { type: 'enabled' }, reasoning_effort: 'low' },
  high: { thinking: { type: 'enabled' }, reasoning_effort: 'high' },
};

const FRIENDLY = {
  401: 'the API key was rejected (check DEEPSEEK_API_KEY)',
  402: 'the account balance is empty (top up at platform.deepseek.com)',
  422: 'invalid request parameters',
  429: 'rate limit reached',
};

/** A sample object for the schema, so the model sees the exact format (DeepSeek's docs ask for one). */
function exampleFor(schema) {
  switch (schema.type) {
    case 'object': return Object.fromEntries(Object.entries(schema.properties).map(([k, s]) => [k, exampleFor(s)]));
    case 'array': return [exampleFor(schema.items)];
    case 'string': return schema.enum ? schema.enum[0] : '...';
    case 'integer': return 0;
    case 'boolean': return false;
    default: return null;
  }
}

const jsonInstructions = (schema) => `Respond with JSON only: one JSON object that matches this JSON Schema, with every field present.
${JSON.stringify(schema)}

Example of the format (replace the placeholder values):
${JSON.stringify(exampleFor(schema))}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ask({ system, prompt, schema, effort = 'medium', maxTokens = 16000 }) {
  const body = JSON.stringify({
    model: config.ai.deepseekModel,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: `${prompt}\n\n${jsonInstructions(schema)}` },
    ],
    response_format: { type: 'json_object' },
    max_tokens: maxTokens,
    ...(EFFORT[effort] || EFFORT.medium),
  });

  const { attemptMs, totalMs } = TIMING[effort] || TIMING.medium;
  const deadline = Date.now() + totalMs;
  let lastError;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (attempt > 1) await sleep(500 * 2 ** (attempt - 2) * scale);
    const remaining = deadline - Date.now();
    if (remaining < 2_000 * scale) break;

    let res;
    try {
      res = await fetch(`${config.ai.deepseekBaseUrl}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.ai.deepseekKey}`, 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(Math.min(attemptMs, remaining)),
      });
    } catch (err) {
      // Timeout or network error: try again while time remains.
      lastError = new Error(`DeepSeek request failed (${err.name === 'TimeoutError' ? 'timed out' : err.message})`);
      continue;
    }

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      let message = detail;
      try { message = JSON.parse(detail).error?.message || detail; } catch { /* plain text body */ }
      lastError = Object.assign(new Error(`DeepSeek ${res.status}: ${FRIENDLY[res.status] || message.slice(0, 200)}`), { status: res.status });
      if (RETRY_STATUS.has(res.status)) continue;
      throw lastError;
    }

    const data = await res.json();
    const choice = data.choices?.[0];
    if (choice?.finish_reason === 'length') throw new Error('DeepSeek response was cut off (max_tokens)');
    if (choice?.finish_reason === 'content_filter') throw new Error('DeepSeek declined the request (content filter)');
    // JSON mode can return blank content when the model's output wasn't valid JSON: retry.
    const text = (choice?.message?.content || '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    if (!text) {
      lastError = new Error('DeepSeek returned an empty response');
      continue;
    }
    // JSON mode occasionally returns malformed JSON (e.g. a missing comma in a long answer): retry.
    try {
      return JSON.parse(text);
    } catch (err) {
      lastError = new Error(`DeepSeek returned invalid JSON (${err.message})`);
    }
  }
  throw lastError;
}

export const { generateQuestions, getFollowUp, evaluateAnswer, buildReport, extractCvSkills } = createEngine(ask);
