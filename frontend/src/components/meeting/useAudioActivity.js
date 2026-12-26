import { useEffect, useRef, useState } from "react";

// Presentation-only active-speaker detection. Reads local/remote streams without
// altering them, routing analysers through a zero-gain node so nothing is echoed.
export function useAudioActivity(videos, localAudioEnabled) {
  const [activeKeys, setActiveKeys] = useState(() => new Set());
  const ctxRef = useRef(null);
  const silentGainRef = useRef(null);
  const analysersRef = useRef(new Map());

  useEffect(() => {
    const ensureContext = () => {
      if (ctxRef.current) {
        if (ctxRef.current.state === "suspended") ctxRef.current.resume().catch(() => {});
        return ctxRef.current;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      try {
        const ctx = new Ctx();
        const gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(ctx.destination);
        ctxRef.current = ctx;
        silentGainRef.current = gain;
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        return ctx;
      } catch {
        return null;
      }
    };

    const map = analysersRef.current;

    const syncAnalysers = (wanted) => {
      const ctx = ensureContext();
      if (!ctx) return;

      for (const [key, entry] of map.entries()) {
        if (!wanted.has(key) || wanted.get(key) !== entry.stream) {
          try {
            entry.source.disconnect();
            entry.analyser.disconnect();
          } catch { /* ignore */ }
          map.delete(key);
        }
      }

      for (const [key, stream] of wanted.entries()) {
        if (map.has(key)) continue;
        try {
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          analyser.connect(silentGainRef.current);
          map.set(key, { stream, source, analyser, buffer: new Uint8Array(analyser.fftSize) });
        } catch {
          // Some browsers restrict analysing remote streams; degrade gracefully.
        }
      }
    };

    const tick = () => {
      const wanted = new Map();
      if (localAudioEnabled && window.localStream?.getAudioTracks?.().some((t) => t.enabled && t.readyState === "live")) {
        wanted.set("self", window.localStream);
      }
      (videos || []).forEach((v) => {
        if (v.stream?.getAudioTracks?.().some((t) => t.enabled && t.readyState === "live")) {
          wanted.set(v.socketId, v.stream);
        }
      });

      syncAnalysers(wanted);

      const speaking = new Set();
      for (const [key, entry] of map.entries()) {
        entry.analyser.getByteTimeDomainData(entry.buffer);
        let sum = 0;
        for (let i = 0; i < entry.buffer.length; i++) {
          const centered = (entry.buffer[i] - 128) / 128;
          sum += centered * centered;
        }
        const rms = Math.sqrt(sum / entry.buffer.length);
        if (rms > 0.025) speaking.add(key);
      }

      setActiveKeys((prev) => {
        if (prev.size === speaking.size && [...speaking].every((k) => prev.has(k))) return prev;
        return speaking;
      });
    };

    tick();
    const timer = window.setInterval(tick, 180);
    return () => {
      window.clearInterval(timer);
      for (const entry of map.values()) {
        try {
          entry.source.disconnect();
          entry.analyser.disconnect();
        } catch { /* ignore */ }
      }
      map.clear();
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
        silentGainRef.current = null;
      }
    };
  }, [videos, localAudioEnabled]);

  return activeKeys;
}
