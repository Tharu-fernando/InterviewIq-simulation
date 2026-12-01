import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Records microphone audio with MediaRecorder and exposes live input levels
 * (for the waveform visual). Returns an object URL of the recording on stop.
 */
export default function useAudioRecorder() {
  const [recording, setRecording] = useState(false);
  const [levels, setLevels] = useState(Array(28).fill(4));
  const [permission, setPermission] = useState('prompt'); // prompt | granted | denied
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const ctxRef = useRef(null);
  const rafRef = useRef(null);
  const startRef = useRef(0);

  const ensureStream = useCallback(async () => {
    if (streamRef.current) return streamRef.current;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = s;
      setPermission('granted');
      return s;
    } catch (e) {
      setPermission('denied');
      throw e;
    }
  }, []);

  const start = useCallback(async () => {
    const stream = await ensureStream();
    chunksRef.current = [];
    const rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
    rec.start();
    recorderRef.current = rec;
    startRef.current = Date.now();

    // live levels
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    src.connect(analyser);
    ctxRef.current = ctx;
    const data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      analyser.getByteFrequencyData(data);
      setLevels(Array.from(data.slice(0, 28), (v) => Math.max(4, (v / 255) * 40)));
      rafRef.current = requestAnimationFrame(tick);
    };
    tick();
    setRecording(true);
  }, [ensureStream]);

  const stop = useCallback(() => new Promise((resolve) => {
    const rec = recorderRef.current;
    cancelAnimationFrame(rafRef.current);
    ctxRef.current?.close().catch(() => {});
    setLevels(Array(28).fill(4));
    setRecording(false);
    const durationSec = (Date.now() - startRef.current) / 1000;
    if (!rec || rec.state === 'inactive') return resolve({ url: null, durationSec });
    rec.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
      resolve({ url: URL.createObjectURL(blob), blob, durationSec });
    };
    rec.stop();
  }), []);

  const release = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  return { recording, levels, permission, ensureStream, start, stop, release };
}
