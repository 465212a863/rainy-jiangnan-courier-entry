// Rainy Jiangnan Courier — synthesized sound, no audio files.
// A tiny WebAudio bank: UI chimes, the delivery arpeggio, a codex
// pickup ping, a soft blip for townsfolk chatter, the last-seconds
// tick, and a filtered-noise thunder roll for downpours. The context
// is created lazily on the first user gesture (the start button).
window.RJC = window.RJC || {};

RJC.audio = (function () {
  let ctx = null;

  function init() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return !!ctx;
  }

  // One enveloped oscillator note. `when` offsets the start in seconds
  // so callers can lay out little melodies without setTimeout drift.
  function note(freq, dur, opts) {
    if (!ctx) return;
    const o = opts || {};
    const t0 = ctx.currentTime + (o.when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur);
    gain.gain.setValueAtTime(o.vol || 0.15, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // Letter delivered: a rising three-note figure, brighter each time
  // the route advances (step 0..4 nudges the whole figure up).
  function deliver(step) {
    const lift = 1 + (step || 0) * 0.045;
    note(784 * lift, 0.3, { when: 0 });
    note(1047 * lift, 0.42, { when: 0.13 });
    note(1319 * lift, 0.55, { when: 0.26 });
  }

  // Codex seal: two quick pings, pitch climbing with the count so a
  // full set of twelve audibly fills in.
  function pickup(count) {
    const base = 1175 * Math.pow(2, Math.min(count, 12) / 24);
    note(base, 0.22, { vol: 0.12 });
    note(base * 1.5, 0.3, { when: 0.07, vol: 0.1 });
  }

  // Townsfolk greeting: a warm, short two-syllable blip.
  function talk() {
    note(523, 0.12, { type: 'triangle', vol: 0.09 });
    note(659, 0.16, { type: 'triangle', vol: 0.09, when: 0.1 });
  }

  function tick() { note(520, 0.14, { type: 'square', vol: 0.06 }); }
  function start() { note(660, 0.25, {}); note(880, 0.3, { when: 0.12 }); }

  // Thunder: white noise through a low-pass filter whose cutoff sweeps
  // down, gain swelling then decaying — a roll, not a crack.
  function thunder() {
    if (!ctx) return;
    const dur = 1.8;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // Brown-ish noise: integrate white noise, leak it back to zero.
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const t0 = ctx.currentTime;
    filter.frequency.setValueAtTime(420, t0);
    filter.frequency.exponentialRampToValueAtTime(70, t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.exponentialRampToValueAtTime(0.5, t0 + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  return { init, note, deliver, pickup, talk, tick, start, thunder };
})();
