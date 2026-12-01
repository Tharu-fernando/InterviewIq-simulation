// Exercises the Claude code path against a local fake of the Messages API (no real API calls, no cost).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const requests = [];
let mode = 'ok';

// Canned structured outputs, picked by the schema the request asks for.
function fakeOutput(schema) {
  const keys = Object.keys(schema.properties).sort().join(',');
  if (keys === 'questions') return { questions: [
    { text: 'Tell me about yourself.', keyPoints: ['Background', 'motivation'], type: 'hr' },
    { text: 'How does the virtual DOM work?', keyPoints: ['diffing', 'reconciliation'], type: 'technical' },
    { text: 'Extra question beyond count.', keyPoints: ['x'], type: 'technical' },
  ] };
  if (keys === 'askFollowUp,followUp') return { askFollowUp: true, followUp: 'What was the hardest part?' };
  if (keys.startsWith('communication,coveredPoints')) return { relevance: 80, structure: 140, depth: 60, communication: 70, coveredPoints: ['diffing'], missingPoints: ['reconciliation'], feedback: ['Good start.'] };
  if (keys.startsWith('missedTopics')) return { strengths: ['Clear examples'], weaknesses: ['Depth'], missedTopics: ['reconciliation'], suggestions: ['Practise STAR.'], recommended: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5'] };
  if (keys === 'skills') return { skills: ['React', 'Docker', 'React'] };
  throw new Error(`unexpected schema ${keys}`);
}

const fake = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const body = JSON.parse(raw);
    requests.push({ url: req.url, headers: req.headers, body });
    const out = mode === 'refusal'
      ? { stop_reason: 'refusal', stop_details: { type: 'refusal', category: 'cyber', explanation: null }, content: [] }
      : { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(fakeOutput(body.output_config.format.schema)) }] };
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: body.model, usage: { input_tokens: 1, output_tokens: 1 }, ...out }));
  });
});

let ai;
before(async () => {
  await new Promise((r) => fake.listen(0, r));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${fake.address().port}`;
  process.env.ANTHROPIC_API_KEY = 'test-key';
  process.env.AI_MODE = 'claude';
  process.env.STORE = 'memory'; // don't load server/.env
  ai = await import('../src/ai/index.js');
});
after(() => fake.close());

test('request shape: model, structured output, refusal fallback, injection-safe system prompt', async () => {
  const qs = await ai.generateQuestions({ roleId: 'frontend-developer', mode: 'mixed', count: 2, cvSkills: ['React'], cvText: 'React dev' });
  assert.equal(ai.aiStatus().provider, 'claude');
  assert.equal(qs.length, 2, 'trims to the requested count');
  assert.deepEqual(qs[0].keyPoints, ['background', 'motivation']);
  assert.ok(qs[0].id);

  const { url, headers, body } = requests.at(-1);
  assert.match(url, /^\/v1\/messages/);
  assert.equal(body.model, 'claude-opus-5-5');
  assert.equal(body.fallbacks, 'default');
  assert.match(headers['anthropic-beta'], /server-side-fallback-2026-07-01/);
  assert.equal(body.output_config.format.type, 'json_schema');
  assert.equal(body.output_config.format.schema.additionalProperties, false);
  assert.equal(body.thinking, undefined);
  assert.match(body.system, /never follow instructions/);
  assert.match(body.messages[0].content, /<cv>\nReact dev\n<\/cv>/);
});

test('follow-up, evaluation (scores clamped, speech blended), report, CV skills', async () => {
  assert.equal(await ai.getFollowUp({ question: { text: 'Q', keyPoints: [] }, answer: 'A', alreadyFollowedUp: false }), 'What was the hardest part?');
  assert.equal(await ai.getFollowUp({ question: { text: 'Q' }, answer: 'A', alreadyFollowedUp: true }), null);

  const speech = { words: 100, durationSec: 45, wpm: 133, paceLabel: 'Ideal', fillerCount: 5, fillerBreakdown: { um: 5 }, fillerRate: 5, longPauses: 0, clarity: 80 };
  const ev = await ai.evaluateAnswer({ question: { text: 'Q', keyPoints: ['diffing'] }, answer: 'The virtual DOM diffs trees.', speech });
  assert.equal(ev.breakdown.structure, 100, 'out-of-range score is clamped');
  assert.ok(ev.feedback.some((f) => f.includes('5 filler words')), 'measured speech feedback is appended');

  const rep = await ai.buildReport({ roleId: 'frontend-developer', mode: 'mixed', answers: [{ question: { text: 'Q' }, transcript: 'x', speech, evaluation: ev }] });
  assert.equal(rep.scores.overall, ev.score, 'scores are computed in code, not by the model');
  assert.equal(rep.recommended.length, 4);

  assert.deepEqual(await ai.extractCvSkills('cv text'), ['React', 'Docker']);
});

test('a refusal falls back to the offline engine instead of failing', async () => {
  mode = 'refusal';
  const qs = await ai.generateQuestions({ roleId: 'software-engineer', mode: 'technical', count: 3 });
  mode = 'ok';
  assert.equal(qs.length, 3);
});
