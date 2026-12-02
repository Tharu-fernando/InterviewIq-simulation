/**
 * Continuous speech-to-text on top of the browser's Web Speech API (Chrome / Edge / Safari).
 *
 * Browsers end a recognition session on their own: after a few seconds of silence, after
 * roughly a minute, or after a network hiccup with their cloud speech service. For an answer
 * that lasts several minutes, this module keeps listening by starting a fresh recognizer
 * whenever one ends, keeps the words that were still being recognised at that moment, and
 * runs a watchdog in case a session dies without telling us.
 *
 * Plain JavaScript (no React) so it can be unit-tested with a fake recognizer.
 */

const RESTART_DELAY_MS = 250; // restarting inside `onend` is sometimes rejected by the browser
const WATCHDOG_MS = 3000; // how often to check that we're really still listening
const MAX_FAILED_RESTARTS = 4; // consecutive restarts that error out without hearing anything
const FATAL = new Set(['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported']);
const IGNORED = new Set(['no-speech', 'aborted']); // normal: silence, or our own stop()

/**
 * @param {object} opts
 * @param {Function} opts.SR       SpeechRecognition constructor
 * @param {string}   [opts.lang]
 * @param {(s: {finalText: string, interim: string}) => void} [opts.onUpdate]
 * @param {(code: string) => void} [opts.onError]   fatal: 'not-allowed' | 'audio-capture' | ... | 'network' | 'stopped'
 * @param {object}   [opts.timers]  injectable { setTimeout, clearTimeout, setInterval, clearInterval, now } for tests
 */
export function createSpeechSession({ SR, lang = 'en-US', onUpdate = () => {}, onError = () => {}, timers = globalThis }) {
  const now = timers.now || (() => Date.now());
  let rec = null; // the current recognizer instance
  let wanted = false; // true while the user is answering
  let running = false; // the current recognizer has started and not ended
  let finalText = '';
  let interim = '';
  let times = [];
  let confidences = [];
  let failedRestarts = 0; // consecutive sessions that ended with an error and no words
  let heardSinceStart = false;
  let lastError = null;
  let restartTimer = null;
  let watchdog = null;
  let paused = false; // listening paused on purpose (e.g. while the interviewer speaks)
  let pausedAt = 0;
  let pausedTotal = 0; // ms spent paused during this answer

  // Timestamps exclude paused time, so a pause doesn't look like a long silence in the speech metrics.
  const clock = () => now() - pausedTotal - (paused ? now() - pausedAt : 0);

  const emit = () => onUpdate({ finalText, interim });

  // Keep words that were still "in progress" when a session ended; otherwise they'd be lost.
  const commitInterim = () => {
    const pending = interim.trim();
    if (pending) {
      finalText = `${finalText} ${pending}`.trim();
      times.push(clock());
    }
    interim = '';
  };

  const fail = (code) => {
    wanted = false;
    clearTimers();
    commitInterim();
    emit();
    onError(code);
  };

  function clearTimers() {
    if (restartTimer) timers.clearTimeout(restartTimer);
    if (watchdog) timers.clearInterval(watchdog);
    restartTimer = null;
    watchdog = null;
  }

  function spawn() {
    restartTimer = null;
    if (!wanted || paused) return;
    // Only one recognizer may hold the microphone: make sure the previous one is gone.
    try { rec?.abort(); } catch { /* already ended */ }
    const r = new SR();
    r.continuous = true;
    r.interimResults = true;
    r.lang = lang;
    heardSinceStart = false;
    lastError = null;

    // Events from an older instance (e.g. a late `onend`) must not touch the current one.
    r.onstart = () => { if (r === rec) running = true; };
    r.onresult = (e) => {
      if (r !== rec) return;
      let interimStr = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          const text = res[0].transcript.trim();
          if (text) finalText = `${finalText} ${text}`.trim();
          if (res[0].confidence) confidences.push(res[0].confidence);
        } else {
          interimStr += res[0].transcript;
        }
        times.push(clock());
      }
      interim = interimStr;
      heardSinceStart = true;
      failedRestarts = 0;
      emit();
    };
    r.onerror = (e) => {
      if (r !== rec || IGNORED.has(e.error)) return;
      if (FATAL.has(e.error)) return fail(e.error);
      lastError = e.error; // e.g. 'network': let onend decide whether to retry
    };
    r.onend = () => {
      if (r !== rec) return;
      running = false;
      commitInterim();
      emit();
      if (!wanted) return;
      if (lastError && !heardSinceStart) failedRestarts += 1;
      if (failedRestarts > MAX_FAILED_RESTARTS) return fail(lastError === 'network' ? 'network' : 'stopped');
      scheduleRestart();
    };

    rec = r;
    try {
      r.start();
    } catch {
      // Browser refused (e.g. "already started"): try again shortly.
      failedRestarts += 1;
      if (failedRestarts > MAX_FAILED_RESTARTS) return fail('stopped');
      scheduleRestart();
    }
  }

  function scheduleRestart() {
    if (restartTimer || !wanted) return;
    restartTimer = timers.setTimeout(spawn, RESTART_DELAY_MS);
  }

  return {
    start() {
      clearTimers();
      try { rec?.abort(); } catch { /* not running */ }
      rec = null;
      running = false;
      paused = false;
      pausedTotal = 0;
      finalText = '';
      interim = '';
      times = [clock()];
      confidences = [];
      failedRestarts = 0;
      wanted = true;
      emit();
      spawn();
      // Safety net: if a session died without firing `onend`, start a new one.
      watchdog = timers.setInterval(() => {
        if (wanted && !paused && !running && !restartTimer) spawn();
      }, WATCHDOG_MS);
    },

    /**
     * Stop listening for a moment without ending the answer, e.g. while the interviewer speaks,
     * so their voice isn't transcribed as part of the answer. Words heard so far are kept.
     */
    pause() {
      if (!wanted || paused) return;
      paused = true;
      pausedAt = now();
      if (restartTimer) timers.clearTimeout(restartTimer);
      restartTimer = null;
      const r = rec;
      rec = null; // ignore anything the old recognizer still reports
      running = false;
      try { r?.abort(); } catch { /* not running */ }
      commitInterim();
      emit();
    },

    /** Continue listening after pause(), with a fresh recognizer. */
    resume() {
      if (!paused) return;
      pausedTotal += now() - pausedAt;
      paused = false;
      if (wanted) spawn();
    },

    /** Stops listening and returns everything heard during this answer. */
    stop() {
      if (paused) { pausedTotal += now() - pausedAt; paused = false; }
      wanted = false;
      clearTimers();
      const r = rec;
      rec = null; // ignore any events the old instance still sends
      running = false;
      try { r?.stop(); } catch { /* not running */ }
      commitInterim();
      emit();
      return {
        transcript: finalText,
        resultTimes: [...times, clock()],
        confidences: [...confidences],
        pausedSec: Math.round(pausedTotal / 1000), // time listening was paused (not speaking time)
      };
    },

    /** Stops without keeping anything (e.g. component unmount). */
    abort() {
      wanted = false;
      clearTimers();
      const r = rec;
      rec = null;
      running = false;
      try { r?.abort(); } catch { /* not running */ }
    },

    get listening() { return wanted; },
    get paused() { return paused; },
  };
}
