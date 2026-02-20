import { useRef, useCallback, useEffect } from 'react';

/**
 * Simulated amplitude pattern that mimics speech
 */
function getSimulatedAmplitude(elapsedMs) {
  const t = elapsedMs * 0.001;

  if (t < 1.8) {
    return 0.015 + 0.008 * Math.sin(t * 3);
  } else if (t < 5.2) {
    const progress = (t - 1.8) / 3.4;
    const envelope = Math.sin(progress * Math.PI) * (0.7 + 0.3 * Math.sin(progress * Math.PI * 3));
    const detail = 0.12 * Math.sin(t * 12) + 0.08 * Math.sin(t * 19) + 0.06 * Math.cos(t * 27);
    return 0.03 + Math.max(0, envelope * (0.4 + detail));
  } else if (t < 6.5) {
    const decay = 1 - (t - 5.2) / 1.3;
    return 0.02 + 0.015 * decay * Math.sin(t * 5);
  } else {
    return 0.015 + 0.01 * Math.sin(t * 1.5);
  }
}

/**
 * Hook that manages microphone input with simulated fallback.
 * Returns { start, stop, getAmplitude } where getAmplitude(elapsedMs)
 * returns the current raw amplitude value.
 */
const SILENCE_THRESHOLD = 0.03;

export default function useAudio() {
  const micStreamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const useMicRef = useRef(false);
  const lastLoudRef = useRef(Date.now());
  const hasSpokenRef = useRef(false);

  const ttsSpeakingRef = useRef(false);
  const ttsAmplitudeRef = useRef(0);
  const ttsStartRef = useRef(0);
  const ttsRafRef = useRef(null);

  const start = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.75;
      source.connect(analyser);

      micStreamRef.current = stream;
      audioCtxRef.current = audioCtx;
      analyserRef.current = analyser;
      useMicRef.current = true;
    } catch (e) {
      console.log('Microphone unavailable, using simulated audio:', e.message);
      useMicRef.current = false;
    }
  }, []);

  const stop = useCallback(() => {
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    useMicRef.current = false;
  }, []);

  const getAmplitude = useCallback((elapsedMs) => {
    let amp;
    if (useMicRef.current && analyserRef.current) {
      const data = new Uint8Array(analyserRef.current.frequencyBinCount);
      analyserRef.current.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      amp = Math.sqrt(sum / data.length);
    } else {
      amp = getSimulatedAmplitude(elapsedMs);
    }

    if (amp >= SILENCE_THRESHOLD) {
      lastLoudRef.current = Date.now();
      hasSpokenRef.current = true;
    }
    return amp;
  }, []);

  const getSilenceDuration = useCallback(() => {
    return Date.now() - lastLoudRef.current;
  }, []);

  const hasSpoken = useCallback(() => {
    return hasSpokenRef.current;
  }, []);

  const resetSilence = useCallback(() => {
    lastLoudRef.current = Date.now();
    hasSpokenRef.current = false;
  }, []);

  const setTtsSpeaking = useCallback((speaking) => {
    ttsSpeakingRef.current = speaking;
    if (speaking) {
      ttsStartRef.current = performance.now();
      const tick = () => {
        if (!ttsSpeakingRef.current) {
          ttsAmplitudeRef.current = 0;
          return;
        }
        const t = (performance.now() - ttsStartRef.current) * 0.001;
        const envelope = Math.min(1, t / 0.15);
        const base =
          0.28 * Math.sin(t * 7.3) +
          0.18 * Math.sin(t * 13.1) +
          0.12 * Math.cos(t * 19.7) +
          0.08 * Math.sin(t * 29.3);
        ttsAmplitudeRef.current = envelope * (0.25 + Math.abs(base) * 0.55);
        ttsRafRef.current = requestAnimationFrame(tick);
      };
      ttsRafRef.current = requestAnimationFrame(tick);
    } else {
      if (ttsRafRef.current) cancelAnimationFrame(ttsRafRef.current);
      ttsAmplitudeRef.current = 0;
    }
  }, []);

  const getTtsAmplitude = useCallback(() => {
    return ttsAmplitudeRef.current;
  }, []);

  const isTtsSpeaking = useCallback(() => {
    return ttsSpeakingRef.current;
  }, []);

  useEffect(() => {
    return () => {
      stop();
      if (ttsRafRef.current) cancelAnimationFrame(ttsRafRef.current);
    };
  }, [stop]);

  return {
    start, stop, getAmplitude,
    getSilenceDuration, hasSpoken, resetSilence,
    setTtsSpeaking, getTtsAmplitude, isTtsSpeaking,
  };
}
