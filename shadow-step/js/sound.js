let ctx = null;
let out = null;
let on = true;

export function wake() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx = new Ctx();
    out = ctx.createGain();
    out.gain.value = on ? 0.5 : 0;
    out.connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

export function toggle() {
  on = !on;
  if (out) out.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.02);
  return on;
}

function note(freq, at, len, gain, type = 'sine') {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}

const bell = (f, at, gain = 0.3) => { note(f, at, 1.1, gain); note(f * 3, at, 0.35, gain * 0.25); };
export const play = {
  star: () => [784, 988, 1319].forEach((f, i) => bell(f, i * 0.08)),
  moon: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => bell(f, i * 0.11)),
  land: () => note(150, 0, 0.14, 0.3, 'triangle'),
  foot: (k) => note(k ? 420 : 370, 0, 0.05, 0.07, 'triangle'),
};
