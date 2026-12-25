'use strict';

// Synthesized Web Audio desk-bell chimes (zero external audio files, 100% offline).
// Never plays silent keep-alive audio. Suspends cleanly when backgrounded or muted.
const BuzzerAudio = (() => {
  let ctx = null;

  const profiles = [
    // Zone 1: bright warm brass desk bell (F5 + harmonic overtones)
    { freqs: [698.46, 1396.91, 2093.0], gains: [0.32, 0.13, 0.05], decay: 0.62, type: 'sine' },
    // Zone 2: crisp wooden chime (D5 + perfect fifth)
    { freqs: [587.33, 880.0, 1760.0], gains: [0.30, 0.14, 0.04], decay: 0.56, type: 'triangle' },
    // Zone 3: clear silver bell (G5 + shimmer)
    { freqs: [783.99, 1567.98, 2349.32], gains: [0.28, 0.12, 0.05], decay: 0.60, type: 'sine' },
    // Zone 4: mellow low copper bell (A4 + overtones)
    { freqs: [440.0, 659.25, 1318.51], gains: [0.34, 0.15, 0.05], decay: 0.68, type: 'triangle' }
  ];

  function getContext() {
    if (ctx) return ctx;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      ctx = new AudioCtor();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function unlock() {
    const audio = getContext();
    if (!audio) return null;
    if (audio.state === 'suspended') {
      audio.resume().catch(() => {});
    }
    return audio;
  }

  function playWin(zoneIndex) {
    const audio = unlock();
    if (!audio) return;
    const profile = profiles[zoneIndex] || profiles[0];
    const now = audio.currentTime;

    const master = audio.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.95, now + 0.006);
    master.gain.exponentialRampToValueAtTime(0.0001, now + profile.decay);
    master.connect(audio.destination);

    profile.freqs.forEach((freq, i) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = i === 0 ? profile.type : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(profile.gains[i], now);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + profile.decay + 0.04);
    });
  }

  function playAward() {
    const audio = unlock();
    if (!audio) return;
    const now = audio.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(start);
      osc.stop(start + 0.19);
    });
  }

  function playReset() {
    const audio = unlock();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.06);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  function suspend() {
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  function close() {
    if (!ctx) return;
    const current = ctx;
    ctx = null;
    current.close().catch(() => {});
  }

  return { playWin, playAward, playReset, suspend, close };
})();
