const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]];
const TUNE = [
  [0, 76], [3, 74], [4, 72], [6, 69], [8, 72], [11, 74], [12, 76], [14, 72], [16, 79], [19, 77], [20, 76], [22, 72], [24, 74], [28, 71], [30, 74],
  [32, 76], [35, 74], [36, 72], [38, 76], [40, 81], [43, 79], [44, 77], [46, 72], [48, 77], [50, 76], [52, 74], [54, 69], [56, 71], [58, 74], [60, 76], [62, 80]
];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export function createSound(audio) {
  const at = () => audio.now() + 0.004;
  const ready = () => audio.ready && audio.state === 'running';

  function tone(o) {
    const c = audio.context;
    const n = c.createOscillator();
    const g = c.createGain();
    n.type = o.type || 'sine';
    n.frequency.setValueAtTime(o.f, o.t);
    if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, o.t + (o.glide || o.d));
    g.gain.setValueAtTime(0.0001, o.t);
    g.gain.exponentialRampToValueAtTime(o.g, o.t + (o.a || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, o.t + o.d);
    n.connect(g);
    out(g, o);
    n.start(o.t);
    n.stop(o.t + o.d + 0.02);
  }

  function air(o) {
    const c = audio.context;
    const n = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    n.buffer = audio.noise();
    n.loop = true;
    f.type = o.type || 'bandpass';
    f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f, o.t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, o.t + o.d);
    g.gain.setValueAtTime(0.0001, o.t);
    g.gain.exponentialRampToValueAtTime(o.g, o.t + (o.a || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, o.t + o.d);
    n.connect(f); f.connect(g);
    out(g, o);
    n.start(o.t, Math.random() * 0.5);
    n.stop(o.t + o.d + 0.02);
  }

  function out(node, o) {
    const bus = audio.bus(o.bus || 'sfx');
    if (o.pan) {
      const p = audio.context.createStereoPanner();
      p.pan.value = Math.max(-0.7, Math.min(0.7, o.pan));
      node.connect(p); p.connect(bus);
    } else node.connect(bus);
  }

  const DROP = [
    (t, g, pan) => { tone({ t, f: 430, to: 300, d: 0.09, g: 0.3 * g, type: 'triangle', pan }); air({ t, f: 1500, d: 0.04, g: 0.35 * g, q: 2, pan }); },
    (t, g, pan) => [1, 2.76, 5.4].forEach((m, i) => tone({ t, f: 760 * m, d: 0.34 / (i + 1), g: 0.17 * g / (i + 1), pan })),
    (t, g, pan) => air({ t, f: 520, to: 240, d: 0.16, g: 0.6 * g, q: 0.8, a: 0.012, pan }),
    (t, g, pan) => { tone({ t, f: 2100, d: 0.3, g: 0.13 * g, pan }); tone({ t, f: 3170, d: 0.16, g: 0.07 * g, pan }); air({ t, f: 2600, d: 0.03, g: 0.2 * g, pan }); },
    (t, g, pan) => [0, 0.04, 0.075].forEach((d) => air({ t: t + d, f: 1300 - d * 5000, d: 0.05, g: 0.4 * g, q: 1.4, pan }))
  ];

  const mass = (n) => Math.min(1, (n - 3) / 9);

  const api = {
    pick() { if (ready()) air({ t: at(), f: 2300, d: 0.025, g: 0.16, q: 3 }); },
    slide() { if (ready() && audio.once('slide', at(), 0.04)) tone({ t: at(), f: 900, to: 700, d: 0.035, g: 0.07, type: 'triangle' }); },
    light(n, mine) {
      if (!ready()) return;
      const t = at();
      const g = mine ? 1 : 0.35;
      [0, 1, 2].forEach((i) => tone({ t: t + i * 0.05, f: hz(76 + [0, 3, 7][i]), d: 0.16, g: 0.13 * g, type: 'triangle' }));
      air({ t, f: 700, to: 2400, d: 0.55, a: 0.3, g: 0.12 * g, q: 2 });
    },
    grow(n, mine) {
      if (!ready()) return;
      const f = hz(76 + [0, 3, 5, 7, 10, 12, 15, 17][Math.min(7, n - 3)]);
      tone({ t: at(), f, d: 0.2, g: mine ? 0.2 : 0.07, type: 'triangle' });
      tone({ t: at(), f: f * 2, d: 0.12, g: mine ? 0.07 : 0.02 });
    },
    launch(n, mine, pan) {
      if (!ready()) return;
      const t = at();
      const m = mass(n);
      const g = mine ? 1 : 0.55;
      tone({ t, f: 210 - 90 * m, to: 62 - 20 * m, d: 0.2 + 0.28 * m, g: (0.24 + 0.2 * m) * g, pan });
      air({ t, f: mine ? 900 : 2800, to: mine ? 3400 - 1500 * m : 800, d: 0.32 + 0.3 * m, a: 0.015, g: (0.8 + 0.5 * m) * g, q: 0.9, pan });
      tone({ t, f: 1500 - 650 * m, to: 2300 - 900 * m, d: 0.13 + 0.16 * m, g: (0.22 + 0.12 * m) * g, type: 'triangle', pan });
      tone({ t: t + 0.01, f: 2250 - 975 * m, d: 0.06 + 0.12 * m, g: 0.1 * g, type: 'triangle', pan });
      tone({ t, f: 640 - 330 * m, to: (640 - 330 * m) * 1.9, d: 0.2 + 0.1 * m, g: 0.16 * g, type: 'triangle', pan });
      if (n >= 6) tone({ t: t + 0.03, f: 150, to: 300, d: 0.4, g: 0.12 * g, type: 'sawtooth', pan });
    },
    clash(n, pan) {
      if (!ready()) return;
      const t = at();
      const m = mass(n - 3);
      tone({ t, f: 170 - 70 * m, to: 44, d: 0.28 + 0.35 * m, g: 0.36 + 0.16 * m, pan });
      air({ t, f: 2300 - 900 * m, to: 900, d: 0.12 + 0.16 * m, g: 1.3, q: 0.6, pan });
      [1, 1.47, 2.09].forEach((k, i) => tone({ t, f: (1450 - 600 * m) * k, d: 0.16 + 0.2 * m - i * 0.03, g: 0.16 + 0.05 * m, type: 'triangle', pan }));
    },
    turn(up, pan) {
      if (!ready()) return;
      const t = at();
      tone({ t, f: up ? 520 : 620, to: up ? 1040 : 310, d: 0.24, g: 0.17, type: 'triangle', pan });
    },
    land(kinds, mine, pan) {
      if (!ready()) return;
      const t = at();
      const m = mass(kinds.length);
      tone({ t, f: 130 - 50 * m, to: 46, d: 0.16 + 0.26 * m, g: (0.22 + 0.2 * m) * (mine ? 1 : 0.5), pan });
      kinds.slice(0, 9).forEach((k, i) => DROP[k](t + 0.02 + i * 0.036 + (i % 2) * 0.012, (mine ? 1.1 : 0.5) * (1 - i * 0.05), pan));
    },
    alarm(left, mine) {
      if (!ready()) return;
      const t = at();
      const f = mine ? 1175 : 784;
      tone({ t, f, d: 0.12, g: mine ? 0.24 : 0.1, type: 'square' });
      tone({ t: t + 0.11, f: f * 0.75, d: 0.12, g: mine ? 0.2 : 0.08, type: 'square' });
    },
    relief() { if (ready()) [0, 4, 7].forEach((s, i) => tone({ t: at() + i * 0.06, f: hz(79 + s), d: 0.25, g: 0.14, type: 'triangle' })); },
    squeeze() {
      if (!ready()) return;
      const t = at();
      air({ t, f: 180, to: 90, d: 0.9, a: 0.1, g: 1.2, q: 0.8 });
      air({ t, f: 1400, to: 700, d: 0.8, a: 0.06, g: 0.5, q: 1.2 });
      [0, 0.22].forEach((d, i) => ['sawtooth', 'triangle'].forEach((type) => tone({ t: t + d, f: hz(57 + i * 7), d: 0.4, a: 0.03, g: 0.16, type })));
    },
    finish(won) {
      if (!ready()) return;
      const t = at();
      const notes = won ? [69, 73, 76, 81, 85, 88] : [69, 67, 64, 60, 57];
      notes.forEach((n, i) => { tone({ t: t + i * (won ? 0.1 : 0.17), f: hz(n), d: won ? 0.5 : 0.42, g: 0.2, type: 'triangle' }); tone({ t: t + i * (won ? 0.1 : 0.17), f: hz(n + 12), d: 0.2, g: 0.06 }); });
    }
  };

  let step = 0;
  let next = 0;
  let playing = false;
  api.music = { heat: 0, danger: false };
  api.start = () => { playing = true; step = 0; next = 0; };
  api.stop = () => { playing = false; };
  api.pump = () => {
    if (!playing || !ready()) return;
    const now = audio.now();
    if (next < now - 0.2) next = now + 0.06;
    const heat = api.music.heat;
    const len = 60 / (124 + heat * 9) / 4;
    while (next < now + 0.14) {
      const t = next;
      const bar = Math.floor(step / 8) % 8;
      const s = step % 8;
      const ch = CHORDS[bar];
      const bus = 'music';
      if (s === 0 || s === 3 || s === 6) tone({ t, f: hz(ch[0] - 12), d: len * 2.2, g: 0.27, type: 'triangle', bus });
      if (s === 2 || s === 6) ch.forEach((n) => tone({ t, f: hz(n + 12), d: len * 1.1, g: 0.055, type: 'square', bus }));
      if (s % 4 === 0) tone({ t, f: 150, to: 46, d: 0.13, g: 0.44, bus });
      if (heat > 0 && s % 4 === 2) air({ t, f: 6500, type: 'highpass', d: 0.045, g: 0.12, bus });
      if (s === 4) air({ t, f: 1900, d: 0.09, g: 0.25, q: 0.8, bus });
      if (heat > 1) air({ t, f: 8000, type: 'highpass', d: 0.02, g: s % 2 ? 0.05 : 0.08, bus });
      for (const [k, n] of TUNE) if (k === step % 64) {
        tone({ t, f: hz(n), d: len * 2.4, g: 0.115, type: 'triangle', bus });
        tone({ t, f: hz(n), d: len * 1.2, g: 0.028, type: 'sawtooth', bus });
        if (heat > 1) tone({ t, f: hz(n + 12), d: len * 1.2, g: 0.05, type: 'triangle', bus });
      }
      if (api.music.danger && s % 2 === 0) tone({ t, f: hz(ch[0] + 24 + (s % 4 ? 1 : 0)), d: len, g: 0.06, type: 'square', bus });
      step++;
      next += len;
    }
  };
  return api;
}
