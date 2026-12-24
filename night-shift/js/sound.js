import { createAudio, createHaptics } from '../../shared-audio/js/index.js';

export function createSound() {
  const audio = createAudio({ theme: 'paper' });
  const buzz = createHaptics({ storageKey: 'nightShift.haptics' });
  const ready = () => audio.ready && audio.state === 'running';
  const at = () => audio.now() + 0.004;

  function route(node, o) {
    const bus = o.out || audio.bus(o.bus || 'sfx');
    if (!o.pan) { node.connect(bus); return; }
    const p = audio.context.createStereoPanner();
    p.pan.value = o.pan;
    node.connect(p); p.connect(bus);
  }

  function envelope(o) {
    const g = audio.context.createGain();
    g.gain.setValueAtTime(0.0001, o.t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.g), o.t + (o.a || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, o.t + o.d);
    return g;
  }

  function tone(o) {
    const n = audio.context.createOscillator();
    const g = envelope(o);
    n.type = o.type || 'sine';
    n.frequency.setValueAtTime(o.f, o.t);
    if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, o.t + (o.glide || o.d));
    n.connect(g); route(g, o);
    n.start(o.t); n.stop(o.t + o.d + 0.02);
  }

  function air(o) {
    const n = audio.context.createBufferSource();
    const f = audio.context.createBiquadFilter();
    const g = envelope(o);
    n.buffer = audio.noise(); n.loop = true;
    f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f, o.t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, o.t + o.d);
    n.connect(f); f.connect(g); route(g, o);
    n.start(o.t, Math.random() * 0.5); n.stop(o.t + o.d + 0.02);
  }

  const FOLEY = {
    rabbit: (t, g, p) => { tone({ t, f: 210, to: 120, d: 0.06, g: 0.3 * g, type: 'triangle', pan: p }); air({ t, f: 1500, to: 800, d: 0.05, g: 0.3 * g, q: 1.4, pan: p }); air({ t: t + 0.12, f: 1300, to: 700, d: 0.05, g: 0.22 * g, q: 1.4, pan: p }); },
    raccoon: (t, g, p) => { air({ t, f: 2100, to: 1200, d: 0.06, g: 0.3 * g, q: 1.6, pan: p }); [0, 0.05].forEach((d, k) => tone({ t: t + 0.08 + d, f: 2500 + k * 420, d: 0.07, g: 0.045 * g, type: 'triangle', pan: p })); },
    giraffe: (t, g, p) => { tone({ t, f: 330, to: 190, d: 0.07, g: 0.34 * g, type: 'triangle', pan: p }); air({ t, f: 1050, d: 0.035, g: 0.5 * g, q: 2.2, pan: p }); tone({ t: t + 0.17, f: 290, to: 170, d: 0.07, g: 0.26 * g, type: 'triangle', pan: p }); },
    cloth: (t, g, p) => { tone({ t, f: 190, to: 115, d: 0.07, g: 0.28 * g, type: 'triangle', pan: p }); air({ t, f: 1200, to: 620, d: 0.17, a: 0.03, g: 0.3 * g, q: 1.1, pan: p }); },
    sheep: (t, g, p) => { air({ t, f: 900, to: 2300, d: 0.26, a: 0.1, g: 0.22 * g, q: 0.8, pan: p }); }
  };
  const duct = (t, g, p) => [1, 2.76].forEach((m, k) => tone({ t, f: 190 * m, d: 0.16 / (k + 1), g: 0.2 * g / (k + 1), type: 'triangle', pan: p }));

  const RUSTLE = { hall: [700, 1300, 1.1], vent: [1500, 2600, 2], door: [500, 900, 1.2], kitchen: [1200, 2400, 1.6], laundry: [2200, 3400, 0.6], room: [700, 1200, 1] };
  let hum = null, owed = null;
  function bed(k) {
    if (!ready()) { owed = k; return; }
    owed = null;
    const t = at();
    if (!hum) {
      const c = audio.context, out = c.createGain(); out.gain.value = 0.0001; out.connect(audio.bus('music'));
      [[50, 0.075, 'sine'], [100, 0.1, 'triangle'], [150.6, 0.028, 'sine'], [200.4, 0.018, 'triangle']].forEach(([f, g, type]) => { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f; a.gain.value = g; o.connect(a); a.connect(out); o.start(); });
      const n = c.createBufferSource(), low = c.createBiquadFilter(), a = c.createGain(), slow = c.createOscillator(), depth = c.createGain();
      n.buffer = audio.noise(); n.loop = true; low.type = 'lowpass'; low.frequency.value = 420; a.gain.value = 0.2; slow.frequency.value = 0.42; depth.gain.value = 0.05;
      slow.connect(depth); depth.connect(a.gain); n.connect(low); low.connect(a); a.connect(out); n.start(); slow.start();
      hum = out;
    }
    hum.gain.cancelScheduledValues(t); hum.gain.setTargetAtTime(Math.max(0.0001, k), t, k ? 0.7 : 0.12);
  }

  let strain = null;
  function whine(k) {
    if (!ready()) return;
    const t = at();
    if (!strain) {
      if (k <= 0) return;
      const c = audio.context, out = c.createGain(); out.gain.value = 0.0001; out.connect(audio.bus('sfx'));
      [[240, 0.5, 'sawtooth'], [480, 0.24, 'square'], [1320, 0.1, 'triangle']].forEach(([f, g, type]) => { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f; a.gain.value = g; o.connect(a); a.connect(out); o.start(); });
      strain = out;
    }
    strain.gain.cancelScheduledValues(t); strain.gain.setTargetAtTime(Math.max(0.0001, k * 0.09), t, 0.06);
  }

  const ROOM = {
    hall: (t, g, p) => [0, 0.21].forEach((d, i) => { tone({ t: t + d, f: 168 - i * 14, to: 84, d: 0.1, g: 0.42 * g, type: 'triangle', pan: p }); air({ t: t + d, f: 1150, to: 620, d: 0.07, g: 0.5 * g, q: 1.1, pan: p }); air({ t: t + d + 0.13, f: 820, d: 0.16, a: 0.03, g: 0.13 * g, q: 0.8, pan: p }); }),
    vent: (t, g, p) => [0, 0.24].forEach((d, i) => { [1, 2.76, 4.1].forEach((m, k) => tone({ t: t + d, f: (204 - i * 22) * m, d: 0.24 / (k + 1), g: 0.32 * g / (k + 1), type: 'triangle', pan: p })); air({ t: t + d, f: 2300, d: 0.05, g: 0.3 * g, q: 2.4, pan: p }); }),
    door: (t, g, p) => { [0, 0.09, 0.2].forEach((d, i) => air({ t: t + d, f: 1900 - i * 260, d: 0.045, g: 0.55 * g, q: 3, pan: p })); tone({ t: t + 0.05, f: 214, to: 168, d: 0.42, a: 0.1, g: 0.09 * g, type: 'sawtooth', pan: p }); },
    kitchen: (t, g, p) => { [2350, 3120, 2710].forEach((f, i) => tone({ t: t + i * 0.09, f, d: 0.32, g: 0.085 * g, type: 'triangle', pan: p })); air({ t, f: 1400, to: 900, d: 0.08, g: 0.4 * g, q: 1.6, pan: p }); },
    laundry: (t, g, p) => { air({ t, f: 2300, to: 3500, d: 0.3, a: 0.08, g: 0.55 * g, q: 0.6, pan: p }); air({ t: t + 0.26, f: 3300, to: 1900, d: 0.26, a: 0.06, g: 0.42 * g, q: 0.6, pan: p }); tone({ t: t + 0.12, f: 120, to: 78, d: 0.12, g: 0.3 * g, pan: p }); }
  };
  const api = {
    whine,
    overhear(cam, p) { buzz.pulse([14]); if (!ready() || !ROOM[cam]) return; ROOM[cam](at(), 1.15, p); },
    ear(on) { buzz.pulse([10]); if (!ready()) return; const t = at(); bed(on ? 0.12 : 1); if (on) { air({ t, f: 900, to: 260, d: 0.34, a: 0.05, g: 0.2, q: 0.7 }); } else air({ t, f: 320, to: 1100, d: 0.2, a: 0.05, g: 0.16, q: 0.7 }); },
    tick(p) { if (!ready()) return; const t = at(); [0, 0.11, 0.3, 0.42].forEach((d, i) => { air({ t: t + d, f: 3400 - i * 200, d: 0.022, g: 0.2, q: 3, pan: p }); tone({ t: t + d, f: 118, d: 0.05, g: 0.035, type: 'sawtooth', pan: p }); }); },
    blackout(p) { if (!ready()) return; const t = at(); air({ t, f: 1700, d: 0.035, g: 0.5, q: 1.8, pan: p }); tone({ t, f: 250, to: 90, d: 0.13, g: 0.2, type: 'triangle', pan: p }); },
    relit(p) { if (!ready()) return; const t = at(); air({ t, f: 2600, d: 0.03, g: 0.26, q: 2, pan: p }); tone({ t: t + 0.05, f: 120, d: 0.24, a: 0.06, g: 0.05, type: 'sawtooth', pan: p }); },
    freeze() { buzz.pulse([24]); if (!ready()) return; const t = at(); tone({ t, f: 1250, to: 2050, d: 0.09, a: 0.008, g: 0.13, type: 'triangle' }); tone({ t: t + 0.07, f: 2500, d: 0.22, g: 0.05, type: 'triangle' }); },
    dart() { buzz.pulse([12, 30, 12]); if (!ready()) return; const t = at(); [0, 0.07, 0.14, 0.21].forEach((d, i) => air({ t: t + d, f: 1300 + i * 220, d: 0.045, g: 0.36, q: 1.5 })); },
    lampOn() { buzz.pulse([10]); if (!ready()) return; const t = at(); air({ t, f: 2600, d: 0.03, g: 0.45, q: 2 }); tone({ t, f: 700, to: 980, d: 0.1, g: 0.06, type: 'triangle' }); },
    lampOff() { if (!ready()) return; const t = at(); air({ t, f: 1700, d: 0.03, g: 0.3, q: 2 }); },
    clack() { buzz.pulse([14]); if (!ready()) return; const t = at(); air({ t, f: 1500, to: 700, d: 0.045, g: 0.6, q: 1.6 }); tone({ t, f: 310, to: 170, d: 0.06, g: 0.2, type: 'triangle' }); },
    audio,
    buzz,
    foley(who, p, near, metal, k = 1) { if (!ready() || !FOLEY[who]) return; const t = at(), g = (near ? 0.85 : 0.5) * k; FOLEY[who](t, g, near ? 0 : p); if (metal) duct(t, g, near ? 0 : p); },
    look(i) { if (!ready()) return; const t = at(); air({ t, f: 3200, d: 0.03, g: 0.5, q: 2, pan: 0 }); tone({ t, f: 520, to: 1350, d: 0.16, g: 0.1, type: 'triangle' }); air({ t: t + 0.03, f: 1500, to: 5200, d: 0.22, g: 0.16 }); },
    back() { if (!ready()) return; const t = at(); air({ t, f: 2300, d: 0.03, g: 0.4, q: 2 }); tone({ t, f: 900, to: 420, d: 0.11, g: 0.07, type: 'triangle' }); },
    swing() { if (ready()) air({ t: at(), f: 500, to: 2400, d: 0.2, a: 0.12, g: 0.6, q: 1.2 }); },
    boot(hit) {
      buzz.pulse(hit ? [22, 26, 48] : [40]);
      if (!ready()) return;
      const t = at();
      tone({ t, f: 175, to: 48, d: 0.24, g: 0.4 }); air({ t, f: 1300, to: 420, d: 0.09, g: 0.8, q: 0.7 });
      tone({ t, f: 460, to: 190, d: 0.12, g: 0.26, type: 'triangle' });
      if (hit) { tone({ t: t + 0.04, f: 520, to: 1280, d: 0.24, g: 0.17, type: 'triangle' }); tone({ t: t + 0.36, f: 240, to: 90, d: 0.16, g: 0.3 }); air({ t: t + 0.36, f: 900, d: 0.08, g: 0.7 }); [0, 0.1, 0.2].forEach((d, k) => tone({ t: t + 0.5 + d, f: 1500 + k * 210, d: 0.11, g: 0.07, type: 'triangle' })); }
      else { tone({ t: t + 0.08, f: 620, to: 330, d: 0.34, g: 0.17, type: 'triangle' }); tone({ t: t + 0.09, f: 655, to: 345, d: 0.34, g: 0.09, type: 'triangle' }); }
    },
    cut(i) { if (!ready()) return; const t = at(); air({ t, f: 2600, d: 0.32, g: 0.3, q: 0.5, pan: 0 }); tone({ t, f: 1900, to: 90, d: 0.16, g: 0.13, type: 'sawtooth', pan: 0 }); },
    signal(i) { if (!ready()) return; const t = at(); air({ t, f: 1200, to: 3800, d: 0.13, g: 0.16, pan: 0 }); tone({ t: t + 0.09, f: 1175, d: 0.08, g: 0.05, type: 'triangle', pan: 0 }); },
    gone() { buzz.pulse([50, 70, 110]); if (!ready()) return; const t = at(); tone({ t, f: 98, to: 62, d: 1.6, a: 0.05, g: 0.2, type: 'triangle' }); tone({ t: t + 0.5, f: 147, to: 138, d: 2.2, a: 0.5, g: 0.08, type: 'triangle' }); air({ t, f: 420, to: 140, d: 1.3, a: 0.08, g: 0.3 }); },
    clear() { buzz.pulse('clear'); if (!ready()) return; const t = at(); [1, 2.76].forEach((m) => tone({ t, f: 440 * m, d: 1.8, a: 0.01, g: 0.09, type: 'triangle' })); [220, 277].forEach((f, k) => tone({ t: t + 0.5 + k * 0.4, f, d: 1.8, a: 0.2, g: 0.08, type: 'triangle' })); },
    knock(fixed) { buzz.pulse(fixed ? [18, 40, 30] : [18]); if (!ready()) return; const t = at(); tone({ t, f: 240, to: 130, d: 0.09, g: 0.3, type: 'triangle' }); air({ t, f: 900, to: 500, d: 0.06, g: 0.6, q: 1.2 }); air({ t: t + 0.03, f: 4200, d: 0.12, g: fixed ? 0.04 : 0.12, q: 0.6 }); if (fixed) tone({ t: t + 0.12, f: 1175, d: 0.12, g: 0.04, type: 'triangle' }); },
    job(kind, p) { if (kind === 'power') { buzz.pulse([30, 60, 20]); if (!ready()) return; const t = at(); air({ t, f: 700, d: 0.06, g: 0.5 }); tone({ t, f: 110, to: 34, d: 1.5, a: 0.01, g: 0.22, type: 'triangle' }); bed(0); } else if (kind === 'screen') { if (!ready()) return; const t = at(); [0, 0.13, 0.31].forEach((d) => air({ t: t + d, f: 3600, d: 0.07, g: 0.1, q: 0.7, pan: p })); tone({ t, f: 118, d: 0.5, a: 0.02, g: 0.05, type: 'sawtooth', pan: p }); } },
    grip() { buzz.pulse([12, 60, 12, 60, 12, 60, 12]); if (!ready()) return; const t = at(); air({ t, f: 1300, d: 0.05, g: 0.4, q: 1.4 }); tone({ t, f: 92, to: 128, d: 1.9, a: 0.5, g: 0.05, type: 'sawtooth' }); },
    power() { buzz.pulse([45, 40, 25]); if (!ready()) return; const t = at(); tone({ t, f: 130, to: 52, d: 0.3, g: 0.4, type: 'triangle' }); air({ t, f: 1100, to: 380, d: 0.12, g: 0.8, q: 0.8 }); bed(1); },
    lit(i, p) { buzz.pulse([8]); if (!ready()) return; const t = at(); air({ t, f: 1500, to: 5200, d: 0.16, g: 0.07, pan: p }); tone({ t, f: 90, d: 0.14, g: 0.09, type: 'triangle', pan: p }); },
    rustle(cam, p, near, k = 1) { if (!ready()) return; const t = at(), g = (near ? 0.8 : 0.5) * k, pan = near ? 0 : p; const [f, to, q] = RUSTLE[cam] || [900, 1600, 1]; air({ t, f, to, d: 0.34, a: 0.09, g: 0.26 * g, q, pan }); air({ t: t + 0.22, f: to, to: f, d: 0.28, a: 0.06, g: 0.18 * g, q, pan }); if (cam === 'kitchen') [2350, 3120].forEach((x, i) => tone({ t: t + 0.1 + i * 0.07, f: x, d: 0.3, g: 0.022 * g, type: 'triangle', pan })); if (cam === 'vent') duct(t + 0.05, g * 0.7, pan); if (cam === 'door') tone({ t: t + 0.05, f: 210, to: 168, d: 0.4, a: 0.12, g: 0.03 * g, type: 'sawtooth', pan }); },
    step(who, cam, p, near, k = 1) { if (!ready() || !FOLEY[who]) return; const t = at(), g = (near ? 0.6 : 0.42) * k, pan = near ? 0 : p; [0, 0.42].forEach((d) => { FOLEY[who](t + d, g, pan); if (cam === 'vent') duct(t + d, g * 0.8, pan); }); },
    latch(p, near, k = 1) { buzz.pulse([10, 90, 10]); if (!ready()) return; const t = at(), pan = near ? 0 : p; [0, 0.16, 0.52].forEach((d, i) => { air({ t: t + d, f: 2300 - i * 240, d: 0.05, g: 0.42 * k, q: 3, pan }); tone({ t: t + d, f: 640 - i * 60, to: 410, d: 0.09, g: 0.09 * k, type: 'triangle', pan }); }); },
    hinge(p, near, k = 1) { if (!ready()) return; const t = at(), pan = near ? 0 : p; tone({ t, f: 236, to: 322, d: 1.5, a: 0.4, g: 0.05 * k, type: 'sawtooth', pan }); tone({ t: t + 1.3, f: 340, to: 252, d: 1.7, a: 0.5, g: 0.04 * k, type: 'sawtooth', pan }); air({ t, f: 520, to: 900, d: 2.4, a: 0.8, g: 0.12 * k, q: 1.2, pan }); },
    drone(sec) { if (!ready()) return; const t = at(); [[110, 0.1], [165, 0.06], [233, 0.035]].forEach(([f, g]) => tone({ t, f, to: f * 0.94, d: sec, a: sec * 0.5, g, type: 'triangle' })); },
    hush(k) { bed(k); },
    near(who, k, p) { if (!ready()) return; const t = at(), g = 0.3 + 0.75 * k; FOLEY[who]?.(t, g, p); tone({ t, f: 96, to: 58, d: 0.1, g: 0.24 * g, pan: p }); air({ t: t + 0.01, f: 480, to: 260, d: 0.09, g: 0.3 * g, q: 0.8, pan: p }); },
    spill(p) { if (!ready()) return; const t = at(); air({ t, f: 340, to: 620, d: 0.9, a: 0.35, g: 0.16, q: 0.9, pan: p }); tone({ t, f: 208, to: 262, d: 0.8, a: 0.3, g: 0.03, type: 'sawtooth', pan: p }); },
    caught(tail) { buzz.pulse([35]); if (!ready()) return; const t = at(); air({ t, f: 700, to: 300, d: 0.08, g: 0.5, q: 0.8 }); tone({ t, f: 170, to: 70, d: 0.1, g: 0.22 }); [0, tail ? 0.13 : 0.17].forEach((d, i) => tone({ t: t + 0.03 + d, f: 1500 - i * 260, to: 2350 - i * 420, d: 0.11, a: 0.012, g: 0.11 - i * 0.03, type: 'triangle' })); },
    bite() { buzz.pulse([14]); if (!ready()) return; const t = at(); [0, 0.07, 0.15].forEach((d, i) => air({ t: t + d, f: 1900 - i * 420, to: 700, d: 0.06, g: 0.4 - i * 0.08, q: 1.1, pan: -0.4 })); },
    crumb() { buzz.pulse([8]); if (!ready()) return; const t = at(); air({ t, f: 3300, d: 0.03, g: 0.22, q: 2, pan: -0.4 }); tone({ t, f: 1900, d: 0.05, g: 0.03, type: 'triangle', pan: -0.4 }); },
    sip() { buzz.pulse([10]); if (!ready()) return; const t = at(); for (let i = 0; i < 6; i++) air({ t: t + i * 0.07, f: 1100 + i * 190 + (i % 2) * 260, to: 1700 + i * 190, d: 0.085, a: 0.03, g: 0.2, q: 3.5, pan: -0.6 }); tone({ t: t + 0.62, f: 210, to: 150, d: 0.07, g: 0.12, type: 'triangle', pan: -0.6 }); },
    click() { buzz.pulse([12, 90, 16]); if (!ready()) return; const t = at(); air({ t, f: 1700, d: 0.035, g: 0.4, q: 1.6, pan: 0.5 }); air({ t: t + 0.22, f: 1100, d: 0.05, g: 0.6, q: 1.1, pan: 0.5 }); tone({ t: t + 0.22, f: 210, to: 140, d: 0.08, g: 0.2, type: 'triangle', pan: 0.5 }); },
    keys() { buzz.pulse([6]); if (!ready()) return; const t = at(); [0, 0.11, 0.22].forEach((d, i) => { air({ t: t + d, f: 2300 - i * 180, d: 0.028, g: 0.26, q: 1.8 }); tone({ t: t + d, f: 260 - i * 20, to: 190, d: 0.035, g: 0.06, type: 'triangle' }); }); },
    rattle() { buzz.pulse([10]); if (!ready()) return; const t = at(); tone({ t, f: 190, to: 130, d: 0.09, g: 0.16, type: 'triangle' }); [0.1, 0.23, 0.36].forEach((d, i) => air({ t: t + d, f: 1500, d: 0.02, g: 0.12 - i * 0.03, q: 2.4 })); },
    whiff() { if (ready()) air({ t: at(), f: 600, to: 1900, d: 0.17, a: 0.08, g: 0.35, q: 1.2 }); },
    drag(p) { if (!ready()) return; const t = at(); air({ t, f: 520, to: 360, d: 0.55, a: 0.08, g: 0.32, q: 0.9, pan: p }); [0.05, 0.27, 0.46].forEach((d) => tone({ t: t + d, f: 120, to: 66, d: 0.09, g: 0.2, pan: p })); },
    shut() { if (!ready()) return; const t = at(); tone({ t, f: 120, to: 52, d: 0.2, g: 0.3, type: 'triangle' }); air({ t, f: 900, to: 300, d: 0.12, g: 0.5, q: 0.8 }); air({ t: t + 0.1, f: 2100, d: 0.05, g: 0.22, q: 3 }); },
    chair() { if (!ready()) return; const t = at(); tone({ t, f: 310, to: 480, d: 0.9, a: 0.2, g: 0.045, type: 'sawtooth' }); tone({ t: t + 1.1, f: 460, to: 330, d: 1, a: 0.3, g: 0.035, type: 'sawtooth' }); },
    touch() { buzz.pulse('tap'); if (!ready()) return; const t = at(); air({ t, f: 3400, d: 0.022, g: 0.42, q: 2 }); tone({ t, f: 1150, to: 820, d: 0.05, g: 0.07, type: 'triangle' }); },
    slide() { if (!ready()) return; const t = at(); air({ t, f: 420, to: 760, d: 0.6, a: 0.16, g: 0.5, q: 1.1 }); for (let i = 0; i < 7; i++) air({ t: t + 0.05 + i * 0.075, f: 1900 + (i % 3) * 260, d: 0.026, g: 0.15, q: 2.5 }); tone({ t: t + 0.08, f: 268, to: 352, d: 0.42, a: 0.12, g: 0.028, type: 'sawtooth' }); },
    creak() { if (!ready()) return; const t = at(); tone({ t, f: 330, to: 262, d: 0.26, a: 0.08, g: 0.026, type: 'sawtooth' }); air({ t, f: 620, d: 0.24, a: 0.08, g: 0.2, q: 1 }); },
    ring() { buzz.pulse([60, 60, 60]); if (!ready()) return; const t = at(); for (let i = 0; i < 16; i++) tone({ t: t + i * 0.05, f: i % 2 ? 1180 : 1480, d: 0.07, g: 0.085, type: 'triangle' }); },
    pick() { if (!ready()) return; const t = at() + 0.5; air({ t, f: 1500, d: 0.05, g: 0.6, q: 1 }); tone({ t, f: 240, to: 170, d: 0.07, g: 0.2, type: 'triangle' }); },
    hang() { if (!ready()) return; const t = at() + 0.3; air({ t, f: 1100, d: 0.06, g: 0.7, q: 1 }); tone({ t, f: 190, to: 120, d: 0.1, g: 0.26, type: 'triangle' }); },
    murmur(n) { if (!ready()) return; const t = at(); for (let i = 0; i < Math.min(14, n * 0.62); i++) { const f = 165 + ((i * 53) % 7) * 11 - i * 2; tone({ t: t + i * 0.105, f: f * 3, to: f * 2.7, d: 0.085, a: 0.015, g: 0.05, type: 'square' }); air({ t: t + i * 0.105, f: 1300 + ((i * 31) % 5) * 180, d: 0.07, g: 0.06, q: 3 }); } }
  };

  const VOICE = {
    rabbit: (t, g, p, out) => [0, 1, 2].forEach((k) => [0.26, 0.52].forEach((u, n) => { const d = (k + u) / 3 * 2; tone({ t: t + d, f: 250 - n * 26, to: 130, d: 0.1, g: 0.42 * g, type: 'triangle', pan: p, out }); air({ t: t + d, f: 1700, to: 900, d: 0.06, g: 0.5 * g, q: 1.3, pan: p, out }); })),
    raccoon: (t, g, p, out) => [0.03, 0.12, 0.25, 0.32, 0.46, 0.55, 0.69, 0.78, 0.85, 1.0, 1.08, 1.22, 1.31, 1.44, 1.5, 1.64, 1.75, 1.88].forEach((d, i) => { air({ t: t + d, f: 2500 + (i * 7 % 5) * 260, to: 1500, d: 0.05, g: (0.34 + (i * 3 % 4) * 0.07) * g, q: 1.8, pan: p, out }); tone({ t: t + d + 0.01, f: 1900 + (i * 5 % 6) * 210, d: 0.06, g: 0.07 * g, type: 'triangle', pan: p, out }); }),
    giraffe: (t, g, p, out) => [0.3, 1.3].forEach((d) => { tone({ t: t + d, f: 330, to: 150, d: 0.2, g: 0.46 * g, type: 'triangle', pan: p, out }); air({ t: t + d, f: 1100, d: 0.07, g: 0.5 * g, q: 1.6, pan: p, out }); }),
    sheep: (t, g, p, out) => [0, 1].forEach((d) => { air({ t: t + d, f: 620, to: 1500, d: 0.72, a: 0.36, g: 0.5 * g, q: 1.1, pan: p, out }); air({ t: t + d + 0.52, f: 1300, to: 560, d: 0.62, a: 0.2, g: 0.36 * g, q: 1.1, pan: p, out }); })
  };
  let scanned = null;
  api.voices = Object.keys(VOICE);
  api.scan = (list, close, dur) => {
    buzz.pulse([10]); if (!ready()) return;
    const t = at(); bed(0.12); air({ t, f: 900, to: 260, d: 0.3, a: 0.05, g: 0.16, q: 0.7 });
    scanned = audio.context.createGain(); scanned.gain.value = 1; scanned.connect(audio.bus('sfx'));
    if (close) list.forEach((v) => VOICE[v.who]?.(t, 1.1, 0, scanned));
    else { const rooms = [...new Map(list.map((v) => [v.cam, v])).values()]; rooms.forEach((v, i) => [0.45, 1.25].forEach((d) => { const s = t + d + i * 0.26; tone({ t: s, f: 190, to: 110, d: 0.09, g: 0.4, type: 'triangle', pan: v.pan, out: scanned }); air({ t: s, f: 1300, to: 700, d: 0.16, a: 0.02, g: 0.5, q: 1.1, pan: v.pan, out: scanned }); })); }
  };
  api.unscan = () => { if (!ready()) return; const t = at(); bed(1); if (scanned) { scanned.gain.setTargetAtTime(0.0001, t, 0.03); const g = scanned; setTimeout(() => g.disconnect(), 400); scanned = null; } };
  const KNOCK = {
    boxes: (t) => { tone({ t, f: 150, to: 78, d: 0.16, g: 0.4, type: 'triangle' }); air({ t, f: 760, to: 420, d: 0.12, g: 0.7, q: 0.9 }); air({ t: t + 0.13, f: 980, d: 0.07, g: 0.4, q: 1.1 }); },
    bucket: (t) => [0, 0.13, 0.24, 0.33].forEach((d, i) => [1, 2.76, 5.4].forEach((m, k) => tone({ t: t + d, f: (470 - i * 18) * m, d: 0.24 / (k + 1), g: (0.2 - i * 0.04) / (k + 1), type: 'triangle' }))),
    basket: (t) => [0, 0.09, 0.2].forEach((d, i) => { air({ t: t + d, f: 1500 + i * 320, to: 1000, d: 0.09, g: 0.5 - i * 0.1, q: 1.5 }); tone({ t: t + d, f: 210 - i * 20, to: 130, d: 0.07, g: 0.2, type: 'triangle' }); }),
    washer: (t) => { [0, 0.11, 0.22, 0.33, 0.44].forEach((d, i) => { tone({ t: t + d, f: 118 + (i % 2) * 26, to: 82, d: 0.1, g: 0.34 - i * 0.04, type: 'triangle' }); air({ t: t + d, f: 900, d: 0.05, g: 0.34, q: 1.4 }); }); }
  };
  const REPLY = {
    out: (t) => { tone({ t, f: 620, to: 1420, d: 0.14, a: 0.02, g: 0.2, type: 'triangle' }); air({ t, f: 900, to: 2400, d: 0.2, a: 0.05, g: 0.4, q: 1 }); tone({ t: t + 0.4, f: 210, to: 110, d: 0.09, g: 0.3, type: 'triangle' }); },
    sneeze: (t) => { air({ t, f: 700, to: 1900, d: 0.38, a: 0.3, g: 0.26, q: 1 }); air({ t: t + 0.4, f: 2600, to: 700, d: 0.24, g: 0.75, q: 0.7 }); tone({ t: t + 0.4, f: 420, to: 240, d: 0.2, g: 0.16, type: 'sawtooth' }); },
    duck: (t) => air({ t, f: 1100, to: 500, d: 0.2, a: 0.03, g: 0.34, q: 1.1 })
  };
  const tin = (t, f, g, pan = 0) => [1, 2.32, 4.25].forEach((m, k) => tone({ t, f: f * m, d: 0.2 / (k + 1), g: g / (k + 1), type: 'triangle', pan }));
  api.string = () => { buzz.pulse([14]); if (!ready()) return; const t = at(); air({ t, f: 1500, to: 2300, d: 0.22, a: 0.05, g: 0.22, q: 1.3 }); [0.2, 0.31, 0.46].forEach((d, i) => tin(t + d, 640 + i * 90, 0.09)); };
  api.tink = () => { if (!ready()) return; tin(at(), 700, 0.07); };
  api.clatter = (pan) => { buzz.pulse([40, 40, 60]); if (!ready()) return; const t = at(); [0, 0.07, 0.15, 0.27, 0.36, 0.52, 0.74].forEach((d, i) => { tin(t + d, [610, 820, 540, 760, 660, 880, 580][i], 0.3 * (1 - i * 0.1), pan); air({ t: t + d, f: 2500 - i * 160, to: 1300, d: 0.06, g: 0.5 * (1 - i * 0.11), q: 1.2, pan }); }); };
  api.stack = () => { if (!ready()) return; const t = at(); tone({ t, f: 132, to: 84, d: 0.1, g: 0.16, type: 'triangle' }); air({ t, f: 620, to: 380, d: 0.08, g: 0.26, q: 0.9 }); };
  api.prod = (prop, act) => { buzz.pulse([18]); if (!ready()) return; const t = at(); KNOCK[prop]?.(t); REPLY[act]?.(t + 0.26); };

  let want = 0, set = 0;
  api.buzz = buzz;
  api.level = (db) => { want = db; };
  api.tock = (n) => { buzz.pulse([8]); if (!ready()) return; const t = at(); air({ t, f: n % 2 ? 2100 : 2600, d: 0.03, g: 0.34, q: 4 }); tone({ t, f: n % 2 ? 620 : 760, to: 420, d: 0.05, g: 0.1, type: 'triangle' }); };
  api.turn = () => { if (!ready()) return; const t = at(); [0, 0.14, 0.28, 0.42].forEach((d, i) => air({ t: t + d, f: 1500 - i * 160, d: 0.04, g: 0.3, q: 3 })); };
  api.land = () => { buzz.pulse([22]); if (!ready()) return; const t = at(); tone({ t, f: 130, to: 66, d: 0.2, g: 0.28 }); air({ t, f: 800, d: 0.05, g: 0.4, q: 1 }); };
  api.leaf = () => { if (!ready()) return; const t = at(); air({ t, f: 2400, d: 0.2, g: 0.16, q: 0.8 }); air({ t: t + 0.2, f: 3400, d: 0.18, g: 0.13, q: 0.9 }); air({ t: t + 0.46, f: 900, d: 0.05, g: 0.24, q: 1.2 }); };
  api.chime = () => {
    buzz.pulse([26, 70, 26, 70, 60]); if (!ready()) return;
    const t = at(), bell = (d, f, g) => [[1, 2.6, 1], [2, 1.5, 0.32], [2.76, 0.9, 0.2], [5.4, 0.35, 0.08]].forEach(([m, len, k]) => tone({ t: t + d, f: f * m, d: len, g: g * k, type: 'sine' }));
    [[0.05, 392], [0.42, 523.25], [0.79, 659.25], [1.2, 587.33], [1.75, 783.99]].forEach(([d, f], i) => bell(d, f, i === 4 ? 0.17 : 0.13));
    [[196, 0.05], [261.63, 0.05], [329.63, 0.04]].forEach(([f, g]) => tone({ t: t + 0.1, f, d: 4, a: 1.1, g, type: 'triangle' }));
    [2.1, 2.32, 2.5, 3.3, 3.46].forEach((d, i) => tone({ t: t + d, f: 2900 + (i % 3) * 380, to: 3700 - (i % 2) * 500, d: 0.09, a: 0.02, g: 0.03, pan: i < 3 ? 0.5 : -0.4 }));
  };

  let on = false;
  let drip = 0;
  api.start = () => { on = true; drip = 0; bed(1); };
  api.stop = () => { on = false; bed(0); };
  api.pump = () => {
    if (want !== set && audio.ready) { audio.setVolume('master', want); set = want; }
    if (owed !== null && ready()) bed(owed);
    if (!on || !ready()) return;
    if (!hum) bed(1);
    const now = audio.now();
    if (!drip) drip = now + 3;
    if (now < drip) return;
    const pan = Math.random() * 1.2 - 0.6, f = 760 + Math.random() * 420;
    tone({ t: now + 0.02, f, to: f * 1.7, d: 0.09, g: 0.035, pan, bus: 'music' }); tone({ t: now + 0.2, f: f * 0.98, to: f * 1.6, d: 0.12, g: 0.012, pan, bus: 'music' });
    drip = now + 4 + Math.random() * 7;
  };
  return api;
}
