import { useCallback, useEffect, useRef, useState } from 'react';

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

/**
 * Browser speech-to-text using the Web Speech API (Chrome / Edge / Safari).
 * Collects timestamps of recognised chunks so we can estimate long pauses.
 * For production-grade accuracy, send the recorded audio to a backend STT (e.g. Whisper, Google STT).
 */
export default function useSpeechRecognition({ lang = 'en-US' } = {}) {
  const [listening, setListening] = useState(false);
  const [finalText, setFinalText] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);
  const recRef = useRef(null);
  const wantRef = useRef(false);
  const timesRef = useRef([]);
  const confRef = useRef([]);
  const finalRef = useRef('');

  useEffect(() => {
    if (!SR) return;
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = lang;

    rec.onresult = (e) => {
      let interimStr = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          finalRef.current = `${finalRef.current} ${res[0].transcript.trim()}`.trim();
          if (res[0].confidence) confRef.current.push(res[0].confidence);
          timesRef.current.push(Date.now());
        } else {
          interimStr += res[0].transcript;
          timesRef.current.push(Date.now());
        }
      }
      setFinalText(finalRef.current);
      setInterim(interimStr);
    };
    rec.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') setError(e.error);
    };
    rec.onend = () => {
      // Chrome stops after silence – restart while the user is still answering.
      if (wantRef.current) {
        try { rec.start(); } catch { /* already started */ }
      } else setListening(false);
    };
    recRef.current = rec;
    return () => { wantRef.current = false; try { rec.abort(); } catch { /* noop */ } };
  }, [lang]);

  const start = useCallback(() => {
    if (!recRef.current) return;
    finalRef.current = '';
    timesRef.current = [Date.now()];
    confRef.current = [];
    setFinalText('');
    setInterim('');
    setError(null);
    wantRef.current = true;
    try { recRef.current.start(); } catch { /* noop */ }
    setListening(true);
  }, []);

  const stop = useCallback(() => {
    wantRef.current = false;
    try { recRef.current?.stop(); } catch { /* noop */ }
    setListening(false);
    // include whatever interim text is still on screen when stopping
    const text = `${finalRef.current} ${interimRef.current || ''}`.trim();
    return { transcript: text, resultTimes: [...timesRef.current, Date.now()], confidences: [...confRef.current] };
  }, []);

  const interimRef = useRef('');
  useEffect(() => { interimRef.current = interim; }, [interim]);

  return { supported: !!SR, listening, finalText, interim, error, start, stop };
}
