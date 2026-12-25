/**
 * Zero-asset Web Audio API synthesized sound effects:
 * - Mechanical clunk on pipe rotation
 * - Muted thud on locked tile tap
 * - Pressurized valve hiss when a switch channel opens
 * - Splash chime on level complete / victory
 * - Low buzzer on game over (timeout / out of moves)
 */
export function createSoundEffects() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let muted = false;
  let noiseBuffer = null;

  function ensureContext() {
    if (muted || !AudioCtx) {
      return null;
    }
    if (!ctx) {
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function getNoiseBuffer(audioCtx) {
    if (noiseBuffer) {
      return noiseBuffer;
    }
    const sampleRate = audioCtx.sampleRate;
    const length = Math.floor(sampleRate * 0.6);
    const buffer = audioCtx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buffer;
    return buffer;
  }

  function playRotate() {
    const audioCtx = ensureContext();
    if (!audioCtx) {
      return;
    }
    const now = audioCtx.currentTime;

    // Low mechanical clunk
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    // Subtle crisp click transient
    const noise = audioCtx.createBufferSource();
    noise.buffer = getNoiseBuffer(audioCtx);
    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.setValueAtTime(2.5, now);
    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(0.07, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(audioCtx.destination);
    noise.start(now);
    noise.stop(now + 0.04);
  }

  function playLocked() {
    const audioCtx = ensureContext();
    if (!audioCtx) {
      return;
    }
    const now = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.1);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  function playValveHiss() {
    const audioCtx = ensureContext();
    if (!audioCtx) {
      return;
    }
    const now = audioCtx.currentTime;

    // Pressurized steam/air hiss
    const noise = audioCtx.createBufferSource();
    noise.buffer = getNoiseBuffer(audioCtx);
    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2600, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.34);
    filter.Q.setValueAtTime(1.6, now);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    noise.start(now);
    noise.stop(now + 0.38);

    // Subtle latch chime confirming switch activation
    const ping = audioCtx.createOscillator();
    const pGain = audioCtx.createGain();
    ping.type = "sine";
    ping.frequency.setValueAtTime(660, now);
    ping.frequency.exponentialRampToValueAtTime(880, now + 0.12);
    pGain.gain.setValueAtTime(0.07, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    ping.connect(pGain);
    pGain.connect(audioCtx.destination);
    ping.start(now);
    ping.stop(now + 0.24);
  }

  function playWin() {
    const audioCtx = ensureContext();
    if (!audioCtx) {
      return;
    }
    const now = audioCtx.currentTime;

    // Soft water splash whoosh
    const noise = audioCtx.createBufferSource();
    noise.buffer = getNoiseBuffer(audioCtx);
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.18);
    filter.frequency.exponentialRampToValueAtTime(600, now + 0.45);
    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.1, now + 0.05);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(audioCtx.destination);
    noise.start(now);
    noise.stop(now + 0.48);

    // Bright ascending chime arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const start = now + i * 0.075;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + 0.44);
    });
  }

  function playLose() {
    const audioCtx = ensureContext();
    if (!audioCtx) {
      return;
    }
    const now = audioCtx.currentTime;

    // Two-tone low buzzer
    const tones = [
      [155, 0, 0.16],
      [123, 0.14, 0.28],
    ];
    for (const [freq, offset, duration] of tones) {
      const start = now + offset;
      const osc = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      const gain = audioCtx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.linearRampToValueAtTime(freq * 0.9, start + duration);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(520, start);
      gain.gain.setValueAtTime(0.1, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    }
  }

  return {
    unlock: ensureContext,
    playRotate,
    playLocked,
    playValveHiss,
    playWin,
    playLose,
    isMuted: () => muted,
    setMuted: (next) => {
      muted = Boolean(next);
    },
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
  };
}
