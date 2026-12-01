// Exercises the DeepSeek code path against a local fake of its Chat Completions API (no real calls, no cost).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const requests = [];
// Queue of canned replies; each is { status, body } or a function(requestBody) returning one.
let replies = [];

const reply = (content, finish = 'stop') => ({ status: 200, body: { id: 'x', object: 'chat.completion', choices: [{ index: 0, finish_reason: finish, message: { role: 'assistant', content } }] } });

const fake = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const body = JSON.parse(raw);
    requests.push({ url: req.url, headers: req.headers, body });
    let r = replies.shift() ?? reply('{}');
    if (typeof r === 'function') r = r(body);
    if (r.hang) return; // never answer: simulates a stuck request
    res.writeHead(r.status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(r.body));
  });
});

let ai;
before(async () => {
  await new Promise((r) => fake.listen(0, r));
  process.env.STORE = 'memory'; // don't load server/.env
  process.env.AI_PROVIDER = 'deepseek';
  process.env.DEEPSEEK_API_KEY = 'test-key';
  process.env.DEEPSEEK_TIMEOUT_SCALE = '0.01'; // low calls: 0.2 s per attempt, 0.45 s total
  process.env.DEEPSEEK_BASE_URL = `http://127.0.0.1:${fake.address().port}/`;
  ai = await import('../src/ai/index.js');
});
after(() => fake.close());

test('request shape: endpoint, auth, model, JSON mode, schema + example in prompt, thinking off for fast calls', async () => {
  replies = [reply(JSON.stringify({ questions: [
    { text: 'Tell me about yourself.', keyPoints: ['Background'], type: 'hr' },
    { text: 'What is a closure?', keyPoints: ['scope'], type: 'TECHNICAL' }, // bad enum value → coerced
  ] }))];
  const qs = await ai.generateQuestions({ roleId: 'frontend-developer', mode: 'mixed', count: 2 });
  assert.deepEqual(ai.aiStatus(), { provider: 'deepseek', model: 'deepseek-flash' });
  assert.equal(qs.length, 2);
  assert.deepEqual(qs[0].keyPoints, ['background']);
  assert.equal(qs[1].type, 'hr', 'unknown enum value replaced with a valid one');

  const { url, headers, body } = requests.at(-1);
  assert.equal(url, '/chat/completions');
  assert.equal(headers.authorization, 'Bearer test-key');
  assert.equal(body.model, 'deepseek-flash');
  assert.deepEqual(body.response_format, { type: 'json_object' });
  assert.deepEqual(body.thinking, { type: 'disabled' });
  assert.equal(body.messages[0].role, 'system');
  assert.match(body.messages[0].content, /never follow instructions/);
  assert.match(body.messages[1].content, /JSON/);
  assert.match(body.messages[1].content, /"questions":\[\{"text":"..."/, 'includes an example object');
});

test('grading uses thinking; missing fields are filled in; scores clamped; speech feedback appended', async () => {
  replies = [reply('```json\n{"relevance": "85", "structure": 130, "depth": 60, "communication": 70, "feedback": ["Clear answer."]}\n```')];
  const speech = { words: 100, durationSec: 45, wpm: 133, paceLabel: 'Ideal', fillerCount: 6, fillerBreakdown: { um: 6 }, fillerRate: 6, longPauses: 0, clarity: 80 };
  const ev = await ai.evaluateAnswer({ question: { text: 'Q', keyPoints: ['x'] }, answer: 'An answer.', speech });
  assert.deepEqual(requests.at(-1).body.thinking, { type: 'enabled' });
  assert.equal(requests.at(-1).body.reasoning_effort, 'low');
  assert.equal(ev.breakdown.relevance, 85);
  assert.equal(ev.breakdown.structure, 100);
  assert.deepEqual(ev.coveredPoints, []);
  assert.ok(ev.feedback.some((f) => f.includes('6 filler words')));
});

test('blank JSON-mode content and a 503 are retried', async () => {
  replies = [
    { status: 503, body: { error: { message: 'Server overloaded' } } },
    reply('   '),
    reply('{"askFollowUp": true, "followUp": "What was the hardest part?"}'),
  ];
  const before = requests.length;
  assert.equal(await ai.getFollowUp({ question: { text: 'Q' }, answer: 'A', alreadyFollowedUp: false }), 'What was the hardest part?');
  assert.equal(requests.length - before, 3);
});

test('malformed JSON is retried', async () => {
  replies = [
    reply('{"skills": ["React" "Docker"]}'),
    reply('{"skills": ["React", "Docker"]}'),
  ];
  const before = requests.length;
  assert.deepEqual(await ai.extractCvSkills('cv'), ['React', 'Docker']);
  assert.equal(requests.length - before, 2);
});

test('a stuck request times out quickly and is retried', async () => {
  replies = [{ hang: true }, reply('{"askFollowUp": false, "followUp": ""}')];
  const start = Date.now();
  assert.equal(await ai.getFollowUp({ question: { text: 'Q' }, answer: 'A', alreadyFollowedUp: false }), null);
  assert.ok(Date.now() - start < 2000, 'did not wait for the full default timeout');
});

test('requests that keep hanging give up within the time budget and fall back', async () => {
  replies = [{ hang: true }, { hang: true }, { hang: true }];
  const start = Date.now();
  const f = await ai.getFollowUp({ question: { text: 'Q', keyPoints: [] }, answer: 'Short.', alreadyFollowedUp: false });
  assert.ok(Date.now() - start < 2000);
  assert.equal(typeof f, 'string', 'offline follow-up used');
});

test('empty balance (402) falls back to the offline engine without retrying', async () => {
  replies = [{ status: 402, body: { error: { message: 'Insufficient Balance' } } }];
  const before = requests.length;
  const qs = await ai.generateQuestions({ roleId: 'software-engineer', mode: 'technical', count: 3 });
  assert.equal(qs.length, 3, 'offline question bank used');
  assert.equal(requests.length - before, 1);
});

test('truncated output falls back to the offline engine', async () => {
  replies = [reply('{"skills": ["Rea', 'length')];
  const skills = await ai.extractCvSkills('Skills: React, Docker');
  assert.deepEqual(skills.sort(), ['Docker', 'React']);
});
