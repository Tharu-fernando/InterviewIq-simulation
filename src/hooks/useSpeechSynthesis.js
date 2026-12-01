import { useCallback, useEffect, useState } from 'react';

/** Makes the AI interviewer speak using the browser's speech synthesis. */
export default function useSpeechSynthesis() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speaking, setSpeaking] = useState(false);

  const speak = useCallback((text, { enabled = true } = {}) => new Promise((resolve) => {
    if (!supported || !enabled) return resolve();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    u.voice = voices.find((v) => /en-(US|GB)/.test(v.lang) && /female|samantha|google|aria|jenny/i.test(v.name))
      || voices.find((v) => v.lang.startsWith('en')) || null;
    u.rate = 1;
    u.pitch = 1;
    u.onstart = () => setSpeaking(true);
    u.onend = u.onerror = () => { setSpeaking(false); resolve(); };
    window.speechSynthesis.speak(u);
  }), [supported]);

  const cancel = useCallback(() => {
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  useEffect(() => () => supported && window.speechSynthesis.cancel(), [supported]);

  return { supported, speaking, speak, cancel };
}
