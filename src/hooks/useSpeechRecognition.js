import { useCallback, useEffect, useRef, useState } from 'react';
import { createSpeechSession } from '../utils/speechSession.js';

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

/**
 * Browser speech-to-text using the Web Speech API (Chrome / Edge / Safari).
 * Keeps listening for the whole answer, even though browsers end each recognition session
 * after silence or about a minute (see utils/speechSession.js). Also collects timestamps of
 * recognised chunks so long pauses can be estimated.
 *
 * `error` is set when listening stopped and can't continue:
 * 'not-allowed' | 'service-not-allowed' | 'audio-capture' | 'language-not-supported' | 'network' | 'stopped'.
 */
export default function useSpeechRecognition({ lang = 'en-US' } = {}) {
  const [listening, setListening] = useState(false);
  const [finalText, setFinalText] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);
  const sessionRef = useRef(null);

  useEffect(() => {
    if (!SR) return undefined;
    const session = createSpeechSession({
      SR,
      lang,
      onUpdate: (s) => { setFinalText(s.finalText); setInterim(s.interim); },
      onError: (code) => { setError(code); setListening(false); },
    });
    sessionRef.current = session;
    return () => session.abort();
  }, [lang]);

  const start = useCallback(() => {
    if (!sessionRef.current) return;
    setError(null);
    sessionRef.current.start();
    setListening(true);
  }, []);

  const stop = useCallback(() => {
    setListening(false);
    if (!sessionRef.current) return { transcript: '', resultTimes: [], confidences: [], pausedSec: 0 };
    return sessionRef.current.stop();
  }, []);

  // Briefly stop listening (e.g. while the interviewer talks) without ending the answer.
  const pause = useCallback(() => sessionRef.current?.pause(), []);
  const resume = useCallback(() => sessionRef.current?.resume(), []);

  return { supported: !!SR, listening, finalText, interim, error, start, stop, pause, resume };
}
