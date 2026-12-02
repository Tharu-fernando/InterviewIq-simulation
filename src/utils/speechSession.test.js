// Run: npm test (or: node --test src/)
// Simulates how Chrome/Edge behave during a long spoken answer, with a fake recognizer and fake timers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpeechSession } from './speechSession.js';

/** Fake timers: nothing runs until tick(ms). */
function fakeTimers() {
  let t = 0;
  let id = 0;
  const jobs = new Map();
  return {
    now: () => t,
    setTimeout: (fn, ms) => { jobs.set(++id, { fn, at: t + ms }); return id; },
    clearTimeout: (i) => jobs.delete(i),
    setInterval: (fn, ms) => { jobs.set(++id, { fn, at: t + ms, every: ms }); return id; },
    clearInterval: (i) => jobs.delete(i),
    tick(ms) {
      const end = t + ms;
      for (;;) {
        const next = [...jobs.entries()].filter(([, j]) => j.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        const [i, j] = next;
        t = j.at;
        if (j.every) j.at += j.every; else jobs.delete(i);
        j.fn();
      }
      t = end;
    },
  };
}

/** Fake SpeechRecognition: records instances; tests drive their events. */
function fakeSR({ refuseStarts = 0, silentStarts = 0 } = {}) {
  const instances = [];
  let refusals = refuseStarts;
  let silent = silentStarts;
  class FakeRecognition {
    constructor() { instances.push(this); this.started = false; this.aborted = false; this.results = []; }
    start() {
      if (refusals > 0) { refusals -= 1; throw new Error('InvalidStateError: already started'); }
      this.started = true;
      if (silent > 0) { silent -= 1; return; } // start() "worked" but the session never begins
      this.onstart?.();
    }
    stop() { this.onend?.(); }
    abort() { this.aborted = true; }
    // helpers for tests
    error(code) { this.onerror?.({ error: code }); }
    end() { this.onend?.(); }
  }
  return { SR: FakeRecognition, instances, latest: () => instances[instances.length - 1] };
}

// One utterance per event (resultIndex 0), like Chrome delivers a newly recognised phrase.
function sayFinal(r, text) { r.onresult?.({ resultIndex: 0, results: [{ 0: { transcript: text, confidence: 0.9 }, isFinal: true }] }); }
function sayInterim(r, text) { r.onresult?.({ resultIndex: 0, results: [{ 0: { transcript: text }, isFinal: false }] }); }

function setup(opts) {
  const timers = fakeTimers();
  const sr = fakeSR(opts);
  const updates = [];
  const errors = [];
  const session = createSpeechSession({ SR: sr.SR, timers, onUpdate: (s) => updates.push(s), onError: (e) => errors.push(e) });
  return { timers, sr, session, updates, errors };
}

test('keeps listening when the browser ends the session, and keeps words that were mid-recognition', () => {
  const { timers, sr, session } = setup();
  session.start();
  const first = sr.latest();
  sayFinal(first, 'I built a booking app');
  sayInterim(first, 'with React and');
  first.end(); // Chrome ends the session (silence / ~60 s limit) before finalising "with React and"
  timers.tick(300);
  assert.equal(sr.instances.length, 2, 'a new recognizer was started');
  const second = sr.latest();
  sayFinal(second, 'Python for the backend');
  second.end();
  timers.tick(300);
  sayFinal(sr.latest(), 'and it reduced double bookings to zero');
  const { transcript, resultTimes } = session.stop();
  assert.equal(transcript, 'I built a booking app with React and Python for the backend and it reduced double bookings to zero');
  assert.ok(resultTimes.length >= 4);
});

test('retries when the browser refuses to restart (the old code gave up silently)', () => {
  const { timers, sr, session, errors } = setup({ refuseStarts: 0 });
  session.start();
  sayFinal(sr.latest(), 'first part');
  // From now on the next two start() calls throw, as Chrome sometimes does right after onend.
  let refusals = 2;
  const realStart = sr.SR.prototype.start;
  sr.SR.prototype.start = function start() {
    if (refusals > 0) { refusals -= 1; throw new Error('InvalidStateError'); }
    return realStart.call(this);
  };
  sr.latest().end();
  timers.tick(1000);
  sayFinal(sr.latest(), 'second part');
  assert.equal(session.stop().transcript, 'first part second part');
  assert.deepEqual(errors, []);
});

test('watchdog restarts a session that never actually began', () => {
  const { timers, sr, session } = setup({ silentStarts: 1 });
  session.start(); // start() returns but onstart never fires
  assert.equal(sr.instances.length, 1);
  timers.tick(3100);
  assert.equal(sr.instances.length, 2, 'watchdog started a new recognizer');
  assert.ok(sr.instances[0].aborted, 'the dead one was released');
  sayFinal(sr.latest(), 'hello there');
  assert.equal(session.stop().transcript, 'hello there');
});

test('long silences keep it listening (no-speech endings are normal)', () => {
  const { timers, sr, session, errors } = setup();
  session.start();
  for (let i = 0; i < 20; i++) { // ~3 minutes of silence, a session ending every ~8 s
    sr.latest().error('no-speech');
    sr.latest().end();
    timers.tick(300);
  }
  sayFinal(sr.latest(), 'finally speaking');
  assert.equal(session.stop().transcript, 'finally speaking');
  assert.deepEqual(errors, []);
});

test('repeated network errors with nothing heard stop listening and report it, keeping earlier words', () => {
  const { timers, sr, session, errors } = setup();
  session.start();
  sayFinal(sr.latest(), 'words before the outage');
  for (let i = 0; i < 6; i++) {
    sr.latest().error('network');
    sr.latest().end();
    timers.tick(300);
  }
  assert.deepEqual(errors, ['network']);
  assert.equal(session.listening, false);
  assert.equal(session.stop().transcript, 'words before the outage');
});

test('blocked microphone is reported at once and not retried', () => {
  const { timers, sr, session, errors } = setup();
  session.start();
  sr.latest().error('not-allowed');
  sr.latest().end();
  timers.tick(5000);
  assert.deepEqual(errors, ['not-allowed']);
  assert.equal(sr.instances.length, 1);
});

test('late events from an old recognizer are ignored', () => {
  const { timers, sr, session } = setup();
  session.start();
  const old = sr.latest();
  sayFinal(old, 'one');
  old.end();
  timers.tick(300);
  sayFinal(old, 'GHOST'); // stale instance fires after it was replaced
  sayFinal(sr.latest(), 'two');
  assert.equal(session.stop().transcript, 'one two');
});

test('stop() includes words still being recognised, and nothing restarts afterwards', () => {
  const { timers, sr, session } = setup();
  session.start();
  sayFinal(sr.latest(), 'complete sentence');
  sayInterim(sr.latest(), 'and the last few words');
  const { transcript } = session.stop();
  assert.equal(transcript, 'complete sentence and the last few words');
  timers.tick(10000);
  assert.equal(sr.instances.length, 1);
});

test('pause() while the interviewer speaks: her words are not transcribed, listening resumes afterwards', () => {
  const { timers, sr, session } = setup();
  session.start();
  timers.tick(1000);
  sayFinal(sr.latest(), 'we deployed it on AWS');
  sayInterim(sr.latest(), 'and monitored');
  const beforePause = sr.latest();
  session.pause();
  assert.equal(session.paused, true);
  assert.ok(beforePause.aborted, 'microphone released while Ava talks');
  sayFinal(beforePause, 'that is a really good amount of detail'); // Ava's voice picked up: must be ignored
  timers.tick(6000); // Ava speaks for 6 s; the watchdog must not restart listening meanwhile
  assert.equal(sr.instances.length, 1);
  session.resume();
  assert.equal(sr.instances.length, 2, 'fresh recognizer after the note');
  timers.tick(1000);
  sayFinal(sr.latest(), 'the error rates');
  const { transcript, resultTimes, pausedSec } = session.stop();
  assert.equal(transcript, 'we deployed it on AWS and monitored the error rates');
  assert.equal(pausedSec, 6);
  const gaps = resultTimes.slice(1).map((t, i) => t - resultTimes[i]);
  assert.ok(Math.max(...gaps) < 2500, 'the 6 s note does not count as a long pause');
});

test('stop() while paused returns the answer without starting a new recognizer', () => {
  const { timers, sr, session } = setup();
  session.start();
  sayFinal(sr.latest(), 'short answer');
  session.pause();
  timers.tick(2000);
  const { transcript, pausedSec } = session.stop();
  assert.equal(transcript, 'short answer');
  assert.equal(pausedSec, 2);
  session.resume(); // e.g. Ava finished talking after the student pressed submit
  timers.tick(5000);
  assert.equal(sr.instances.length, 1);
});
