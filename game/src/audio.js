// Skylark Courier — audio.js: tiny WebAudio bleeps, no external files.
// Engine hum, ring chime, crash thud and landing fanfare, all synthesized.
let ctx = null;
let engineOsc = null;
let engineGain = null;

export function ensureAudio() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch (e) {
    ctx = null;
  }
}

export function setEngine(throttle, speed) {
  if (!ctx || !engineOsc) return;
  if (ctx.state === 'suspended') ctx.resume();
  engineOsc.frequency.value = 48 + throttle * 55 + speed * 0.25;
  engineGain.gain.setTargetAtTime(0.015 + throttle * 0.03, ctx.currentTime, 0.1);
}

function blip(freq, dur, type, vol, when = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol || 0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}

export function playRing() {
  blip(880, 0.18, 'sine', 0.14);
  blip(1318, 0.3, 'sine', 0.12, 0.09);
}

export function playCrash() {
  blip(90, 0.5, 'sawtooth', 0.2);
  blip(55, 0.7, 'square', 0.12, 0.08);
}

export function playLand() {
  [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.35, 'triangle', 0.12, i * 0.12));
}

export function playStallWarn() {
  blip(220, 0.12, 'square', 0.06);
}
