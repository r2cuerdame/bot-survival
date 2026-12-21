function route(engine, p, node, t) {
  const ctx = engine.context;
  let n = node;
  if (p.pan && typeof ctx.createStereoPanner === 'function') {
    const s = ctx.createStereoPanner();
    s.pan.setValueAtTime(Math.max(-1, Math.min(1, p.pan)), t);
    n.connect(s);
    n = s;
  }
  n.connect(engine.bus(p.bus || 'sfx'));
}

function envelope(ctx, t, gain, dur, attack) {
  const g = ctx.createGain();
  const a = attack == null ? 0.002 : attack;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.005, dur));
  return g;
}

export function tone(engine, t, p) {
  const ctx = engine.context;
  if (!ctx || !engine.ready || !(p.gain > 0)) return;
  const parts = p.partials || [1];
  const amps = p.amps || parts.map((_, i) => 1 / (i + 1));
  const decays = p.decays || parts.map((_, i) => 1 / (1 + i * 0.6));
  const vary = p.vary ? 1 + (engine.rand() * 2 - 1) * p.vary : 1;
  const nyq = ctx.sampleRate * 0.45;
  const sum = ctx.createGain();
  let used = 0;
  parts.forEach((r, i) => {
    const f = p.freq * r * vary;
    if (f >= nyq) return;
    const o = ctx.createOscillator();
    o.type = p.wave || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (p.to) o.frequency.exponentialRampToValueAtTime(Math.min(nyq, p.to * r * vary), t + (p.glide || p.dur));
    const d = p.dur * decays[i];
    const e = envelope(ctx, t, p.gain * amps[i], d, p.attack);
    o.connect(e);
    e.connect(sum);
    o.start(t);
    o.stop(t + d + 0.03);
    used++;
  });
  if (!used) return;
  let n = sum;
  if (p.lp) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(p.lp, t);
    f.Q.value = p.lpq || 0.7;
    sum.connect(f);
    n = f;
  }
  route(engine, p, n, t);
}

export function noise(engine, t, p) {
  const ctx = engine.context;
  if (!ctx || !engine.ready || !(p.gain > 0)) return;
  const src = ctx.createBufferSource();
  src.buffer = engine.noise();
  const f = ctx.createBiquadFilter();
  f.type = p.type || 'bandpass';
  f.frequency.setValueAtTime(p.freq, t);
  if (p.to) f.frequency.exponentialRampToValueAtTime(p.to, t + p.dur);
  f.Q.value = p.q == null ? 1 : p.q;
  const e = envelope(ctx, t, p.gain, p.dur, p.attack == null ? 0.001 : p.attack);
  src.connect(f);
  f.connect(e);
  src.start(t, engine.rand() * 0.5, p.dur + 0.05);
  route(engine, p, e, t);
}
