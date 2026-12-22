import { createAudio, createHaptics } from '../../shared-audio/js/index.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const TUNE = [76, 0, 72, 71, 0, 69, 72, 0, 76, 74, 0, 0, 74, 0, 71, 68, 0, 71, 69, 0, 72, 76, 0, 0, 77, 0, 74, 72, 0, 69, 71, 0, 72, 74, 0, 0, 72, 0, 69, 68, 0, 71, 69, 0, 0, 57, 0, 0];
const BASS = [45, 45, 41, 43, 45, 45, 50, 40, 41, 41, 43, 43, 45, 40, 45, 45];

export function createSound() {
  const audio = createAudio({ theme: 'paper' });
  const buzz = createHaptics({ storageKey: 'nightShift.haptics' });
  const ready = () => audio.ready && audio.state === 'running';
  const at = () => audio.now() + 0.004;

  function route(node, o) {
    const bus = audio.bus(o.bus || 'sfx');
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
    sheep: (t, g, p) => { air({ t, f: 900, to: 2300, d: 0.26, a: 0.1, g: 0.22 * g, q: 0.8, pan: p }); }
  };
  const duct = (t, g, p) => [1, 2.76].forEach((m, k) => tone({ t, f: 190 * m, d: 0.16 / (k + 1), g: 0.2 * g / (k + 1), type: 'triangle', pan: p }));

  const api = {
    audio,
    buzz,
    foley(who, p, near, metal) { if (!ready() || !FOLEY[who]) return; const t = at(), g = near ? 1 : 0.34; FOLEY[who](t, g, near ? 0 : p); if (metal) duct(t, g, near ? 0 : p); },
    look(i) { if (!ready()) return; const t = at(); air({ t, f: 3200, d: 0.03, g: 0.5, q: 2, pan: 0 }); tone({ t, f: 520, to: 1350, d: 0.16, g: 0.1, type: 'triangle' }); air({ t: t + 0.03, f: 1500, to: 5200, d: 0.22, g: 0.16 }); },
    back() { if (!ready()) return; const t = at(); air({ t, f: 2300, d: 0.03, g: 0.4, q: 2 }); tone({ t, f: 900, to: 420, d: 0.11, g: 0.07, type: 'triangle' }); },
    swing() { if (ready()) air({ t: at(), f: 500, to: 2400, d: 0.2, a: 0.12, g: 0.6, q: 1.2 }); },
    boot(hit) {
      buzz.pulse(hit ? [22, 26, 48] : [40]);
      if (!ready()) return;
      const t = at();
      tone({ t, f: 175, to: 48, d: 0.24, g: 0.5 }); air({ t, f: 1300, to: 420, d: 0.09, g: 1.3, q: 0.7 });
      tone({ t, f: 460, to: 190, d: 0.12, g: 0.26, type: 'triangle' });
      if (hit) { tone({ t: t + 0.04, f: 520, to: 1280, d: 0.24, g: 0.17, type: 'triangle' }); tone({ t: t + 0.36, f: 240, to: 90, d: 0.16, g: 0.3 }); air({ t: t + 0.36, f: 900, d: 0.08, g: 0.7 }); [0, 0.1, 0.2].forEach((d, k) => tone({ t: t + 0.5 + d, f: 1500 + k * 210, d: 0.11, g: 0.07, type: 'triangle' })); }
      else { tone({ t: t + 0.08, f: 620, to: 330, d: 0.34, g: 0.17, type: 'triangle' }); tone({ t: t + 0.09, f: 655, to: 345, d: 0.34, g: 0.09, type: 'triangle' }); }
    },
    cut(i) { if (!ready()) return; const t = at(); air({ t, f: 2600, d: 0.32, g: 0.3, q: 0.5, pan: 0 }); tone({ t, f: 1900, to: 90, d: 0.16, g: 0.13, type: 'sawtooth', pan: 0 }); },
    signal(i) { if (!ready()) return; const t = at(); air({ t, f: 1200, to: 3800, d: 0.13, g: 0.16, pan: 0 }); tone({ t: t + 0.09, f: 1175, d: 0.08, g: 0.05, type: 'triangle', pan: 0 }); },
    gone() { buzz.pulse([50, 70, 110]); if (!ready()) return; const t = at(); [64, 60, 57, 52].forEach((m, k) => tone({ t: t + k * 0.2, f: hz(m), d: 0.55, g: 0.17, a: 0.012, type: 'triangle' })); air({ t, f: 700, to: 260, d: 0.6, g: 0.3 }); },
    clear() { buzz.pulse('clear'); if (!ready()) return; const t = at(); [69, 72, 76, 81].forEach((m, k) => tone({ t: t + 0.42 + k * 0.13, f: hz(m), d: 0.6, g: 0.16, type: 'triangle' })); [1, 2.76].forEach((m) => tone({ t, f: 880 * m, d: 0.4, g: 0.12, type: 'triangle' })); air({ t: t + 0.05, f: 1800, d: 0.05, g: 0.7 }); },
    drone(sec) { if (!ready()) return; const t = at(); [[110, 0.1], [165, 0.06], [233, 0.035]].forEach(([f, g]) => tone({ t, f, to: f * 0.94, d: sec, a: sec * 0.5, g, type: 'triangle' })); },
    chair() { if (!ready()) return; const t = at(); tone({ t, f: 310, to: 480, d: 0.9, a: 0.2, g: 0.045, type: 'sawtooth' }); tone({ t: t + 1.1, f: 460, to: 330, d: 1, a: 0.3, g: 0.035, type: 'sawtooth' }); },
    touch() { buzz.pulse('tap'); if (!ready()) return; const t = at(); air({ t, f: 3400, d: 0.022, g: 0.42, q: 2 }); tone({ t, f: 1150, to: 820, d: 0.05, g: 0.07, type: 'triangle' }); },
    slide() { if (!ready()) return; const t = at(); air({ t, f: 420, to: 760, d: 0.6, a: 0.16, g: 0.5, q: 1.1 }); for (let i = 0; i < 7; i++) air({ t: t + 0.05 + i * 0.075, f: 1900 + (i % 3) * 260, d: 0.026, g: 0.15, q: 2.5 }); tone({ t: t + 0.08, f: 268, to: 352, d: 0.42, a: 0.12, g: 0.028, type: 'sawtooth' }); },
    creak() { if (!ready()) return; const t = at(); tone({ t, f: 330, to: 262, d: 0.26, a: 0.08, g: 0.026, type: 'sawtooth' }); air({ t, f: 620, d: 0.24, a: 0.08, g: 0.2, q: 1 }); },
    ring() { buzz.pulse([60, 60, 60]); if (!ready()) return; const t = at(); for (let i = 0; i < 16; i++) tone({ t: t + i * 0.05, f: i % 2 ? 1180 : 1480, d: 0.07, g: 0.085, type: 'triangle' }); },
    pick() { if (!ready()) return; const t = at() + 0.5; air({ t, f: 1500, d: 0.05, g: 0.6, q: 1 }); tone({ t, f: 240, to: 170, d: 0.07, g: 0.2, type: 'triangle' }); },
    hang() { if (!ready()) return; const t = at() + 0.3; air({ t, f: 1100, d: 0.06, g: 0.7, q: 1 }); tone({ t, f: 190, to: 120, d: 0.1, g: 0.26, type: 'triangle' }); },
    murmur(n) { if (!ready()) return; const t = at(); for (let i = 0; i < Math.min(14, n * 0.62); i++) { const f = 165 + ((i * 53) % 7) * 11 - i * 2; tone({ t: t + i * 0.105, f: f * 3, to: f * 2.7, d: 0.085, a: 0.015, g: 0.05, type: 'square' }); air({ t: t + i * 0.105, f: 1300 + ((i * 31) % 5) * 180, d: 0.07, g: 0.06, q: 3 }); } },
    music: { on: false, eerie: 0 }
  };

  let step = 0;
  let next = 0;
  api.start = () => { api.music.on = true; api.music.eerie = 0; step = 0; next = 0; };
  api.stop = () => { api.music.on = false; };
  api.pump = () => {
    if (!api.music.on || !ready()) return;
    const now = audio.now();
    if (next < now - 0.2) next = now + 0.08;
    while (next < now + 0.16) {
      const n = TUNE[step % 48];
      const bend = 1 - api.music.eerie * 0.012 * (1 + Math.sin(step * 1.7));
      const root = BASS[(step / 3 | 0) % 16];
      if (n) { tone({ t: next, f: hz(n) * bend, d: 0.75, g: 0.075, type: 'triangle', bus: 'music' }); tone({ t: next, f: hz(n + 12) * bend, d: 0.3, g: 0.028, bus: 'music' }); }
      if (step % 3 === 0) { tone({ t: next, f: hz(root), d: 0.42, g: 0.15, type: 'triangle', bus: 'music' }); tone({ t: next, f: hz(root + 12), d: 0.2, g: 0.06, type: 'triangle', bus: 'music' }); }
      else [12, 15, 19].forEach((k) => tone({ t: next, f: hz(root + k) * bend, d: 0.12, g: 0.028, type: 'triangle', bus: 'music' }));
      next += 0.235;
      step++;
    }
  };
  return api;
}
