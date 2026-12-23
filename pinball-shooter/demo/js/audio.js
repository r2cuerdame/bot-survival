import { soundsFor, matFor } from './sound-map.js';
import { createBgm } from './bgm.js';
import { bossPips } from './boss.js';

const MASTER = 0.95;
const BGM = 0.36;
const BED = { C: { f: 73, rum: 160, db: -3 }, B: { f: 41, rum: 120, db: 2 } };

export function createAudio(sim) {
  const au = { ctx: null, bank: null, muted: false, played: 0, missing: [], ready: false, haptics: 0 };
  const holds = {};
  const lastAt = {};
  let hapAt = -1, hapLen = 0;
  let bed = null, knockAt = 0, dieselAt = 0;

  async function loadBank(name) {
    const [meta, raw] = await Promise.all([
      fetch(`audio/${name}.json`).then((r) => r.json()),
      fetch(`audio/${name}.mp3`).then((r) => r.arrayBuffer()),
    ]);
    const buf = await au.ctx.decodeAudioData(raw);
    const d = buf.getChannelData(0);
    const lim = Math.min(d.length, Math.round(buf.sampleRate * 0.4));
    let i = 0;
    while (i < lim && Math.abs(d[i]) < 0.3) i++;
    const offset = i < lim ? i / buf.sampleRate - meta.mark : 0;
    for (const it of Object.values(meta.sounds)) Object.assign(it, { buf, t: it.t + offset });
    return { sounds: meta.sounds, marked: i < lim };
  }

  async function load() {
    const banks = await Promise.all(['bank', 'clock'].map(loadBank));
    au.markFound = banks.every((b) => b.marked);
    au.bank = Object.assign({}, ...banks.map((b) => b.sounds));
    au.ready = true;
  }

  function noise(sec) {
    const n = Math.round(au.ctx.sampleRate * sec);
    const b = au.ctx.createBuffer(1, n, au.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function impulse(rt60, cutoff) {
    const sr = au.ctx.sampleRate, n = Math.round(sr * rt60 * 1.1);
    const b = au.ctx.createBuffer(2, n, sr);
    const a = 1 - Math.exp((-2 * Math.PI * cutoff) / sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let y = 0;
      for (let i = Math.round(sr * 0.012); i < n; i++) {
        y += a * ((Math.random() * 2 - 1) - y);
        d[i] = y * Math.exp((-6.9 * i) / sr / rt60);
      }
    }
    return b;
  }

  function build() {
    const c = au.ctx;
    au.master = c.createGain();
    au.master.gain.value = au.muted ? 0 : MASTER;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -8;
    lim.ratio.value = 12;
    lim.attack.value = 0.002;
    lim.release.value = 0.09;
    au.out = lim;
    au.master.connect(lim).connect(c.destination);
    au.dry = c.createGain();
    au.dry.connect(au.master);
    au.send = {};
    for (const [m, rt, cut, wet] of [['C', 1.2, 9000, 0.17], ['B', 1.9, 2200, 0.24]]) {
      const conv = c.createConvolver();
      conv.buffer = impulse(rt, cut);
      const g = c.createGain();
      g.gain.value = wet;
      conv.connect(g).connect(au.master);
      au.send[m] = conv;
    }
    const nz = noise(3);
    const loop = (type, f, q) => {
      const s = c.createBufferSource();
      s.buffer = nz;
      s.loop = true;
      const fl = c.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      const g = c.createGain();
      g.gain.value = 0;
      s.connect(fl).connect(g);
      s.start();
      return { fl, g };
    };
    bed = { hum: {}, out: c.createGain() };
    bed.out.connect(au.dry);
    for (const m of ['C', 'B']) {
      const g = c.createGain();
      g.gain.value = 0;
      g.connect(bed.out);
      bed.hum[m] = { g, osc: [] };
      for (const [k, a] of [[1, 1], [2, 0.6], [3, 0.35], [5, 0.2]]) {
        const o = c.createOscillator();
        o.frequency.value = BED[m].f * k;
        const og = c.createGain();
        og.gain.value = a / 2.2;
        o.connect(og).connect(g);
        o.start();
        bed.hum[m].osc.push([o, k]);
      }
    }
    bed.rum = loop('lowpass', 160, 0.5);
    bed.rum.g.connect(bed.out);
    bed.hiss = loop('bandpass', 5500, 0.6);
    bed.hiss.g.connect(bed.out);
    bed.roll = loop('bandpass', 900, 0.9);
    bed.rollPan = c.createStereoPanner();
    bed.roll.g.connect(bed.rollPan).connect(au.dry);
    au.bgm = createBgm(c, au.master, BGM);
  }

  const panOf = (x) => Math.max(-0.6, Math.min(0.6, -0.6 + (1.2 * (x - 20)) / 500));

  function play(o, mat) {
    const c = au.ctx;
    const key = [`${o.name}@${o.mat || mat}`, `${o.name}@C`].find((k) => au.bank[k]);
    if (!key) {
      if (!au.missing.includes(o.name)) au.missing.push(o.name);
      return;
    }
    const now = c.currentTime;
    if (!o.twin && now - (lastAt[o.name] ?? -1) < 0.03) return;
    lastAt[o.name] = now;
    const it = au.bank[key];
    const src = c.createBufferSource();
    src.buffer = it.buf;
    const j = o.jitter ?? 0.03;
    const rate = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * j);
    src.playbackRate.value = rate;
    const g = c.createGain();
    g.gain.value = it.g * 0.55 * 10 ** ((-24 + 24 * o.s) / 20);
    const p = c.createStereoPanner();
    p.pan.value = panOf(o.x);
    const at = now + (o.at || 0);
    if (o.x1 !== undefined) {
      p.pan.setValueAtTime(panOf(o.x), at);
      p.pan.linearRampToValueAtTime(panOf(o.x1), at + o.dur);
    }
    src.connect(g).connect(p);
    p.connect(au.dry);
    p.connect(au.send[key.endsWith('@B') ? 'B' : 'C']);
    const skip = o.skip || 0;
    src.start(at, it.t + skip, it.d - skip);
    au.played++;
    if (o.hold) holds[o.hold] = { src, g };
  }

  function buzz(h) {
    if (!navigator.vibrate || au.muted || !navigator.userActivation?.hasBeenActive) return;
    const len = Array.isArray(h) ? h.reduce((a, b) => a + b, 0) : h;
    const now = performance.now();
    if (now - hapAt < Math.max(28, Math.min(hapLen, 60)) && len <= hapLen) return;
    hapAt = now;
    hapLen = len;
    au.haptics++;
    navigator.vibrate(h);
  }

  sim.listeners.push((e) => {
    const list = soundsFor(e, { set: sim.stage?.set });
    if (!list) {
      if (!au.missing.includes(e.ev)) au.missing.push(e.ev);
      return;
    }
    const live = au.ready && au.ctx.state === 'running';
    for (const o of list) {
      if (live && o.stop && holds[o.stop]) {
        const h = holds[o.stop];
        h.g.gain.setTargetAtTime(0, au.ctx.currentTime, 0.006);
        h.src.stop(au.ctx.currentTime + 0.05);
        delete holds[o.stop];
      }
      if (live) play(o, matFor(sim));
      if (o.hap) buzz(o.hap);
      if (o.hapAt) setTimeout(() => buzz(o.hapAt[1]), o.hapAt[0] * 1000);
    }
  });

  au.prepare = () => {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (au.ctx || !AC) return;
    au.ctx = new AC({ latencyHint: 'interactive' });
    if (!au.unlocked) au.ctx.suspend();
    build();
    load().catch((err) => { au.error = String(err); });
  };
  au.unlock = () => {
    au.unlocked = true;
    au.prepare();
    if (au.ctx && au.ctx.state !== 'running' && !document.hidden) au.ctx.resume();
  };
  au.toggle = () => {
    au.muted = !au.muted;
    if (au.ctx) au.master.gain.setTargetAtTime(au.muted ? 0 : MASTER, au.ctx.currentTime, 0.02);
  };
  document.addEventListener('visibilitychange', () => {
    if (!au.ctx) return;
    if (document.hidden) au.ctx.suspend();
    else if (au.unlocked) au.ctx.resume();
  });

  au.frame = () => {
    if (!au.ctx || au.ctx.state !== 'running') return;
    au.bgm.frame(sim.stage);
    if (!au.ready) return;
    const c = au.ctx, t = c.currentTime, st = sim.stage, bo = st.boss;
    const mat = matFor(sim);
    const fighting = bo.mode === 'fight' || bo.mode === 'morph';
    const quiet = st.trans.wall > 0 ? 0.12 : 1;
    const gv = fighting ? 0.55 : st.gaugeShown * quiet;
    for (const m of ['C', 'B']) {
      const lvl = m === mat ? 10 ** ((-34 + 18 * gv + BED[m].db) / 20) * 1.5 : 0;
      bed.hum[m].g.gain.setTargetAtTime(lvl, t, 0.12);
      for (const [o, k] of bed.hum[m].osc) o.frequency.setTargetAtTime(BED[m].f * k * (1 + 0.04 * gv), t, 0.2);
    }
    const base = 10 ** ((-34 + 18 * gv) / 20);
    bed.rum.g.gain.setTargetAtTime(base * 2.4, t, 0.2);
    bed.hiss.g.gain.setTargetAtTime(base * 0.35 * gv, t, 0.2);
    if (t >= knockAt) {
      knockAt = t + 2 - 1.5 * gv + (Math.random() - 0.5) * 0.16;
      play({ name: 'knock', x: 100 + Math.random() * 340, s: Math.min(1, 0.1 + 0.45 * gv) }, mat);
    }
    if (fighting && t >= dieselAt) {
      const rate = 6 + (10 - bossPips(bo)) * 0.6;
      dieselAt = Math.max(t, dieselAt) + 1 / rate;
      const o = c.createOscillator(), g = c.createGain();
      const f = mat === 'B' ? 36 : 60;
      o.frequency.setValueAtTime(f * 1.5, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.3, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      o.connect(g).connect(au.dry);
      o.start(t);
      o.stop(t + 0.14);
    }
    const b = sim.ball;
    const v = Math.hypot(b.vx, b.vy);
    const rolling = b.mode === 'field' && sim.t - (sim.contactAt.rail || -9) < 0.03 && v > 40;
    bed.roll.g.gain.setTargetAtTime(rolling ? Math.min(1, v / 1400) * 0.2 : 0, t, rolling ? 0.02 : 0.05);
    bed.roll.fl.frequency.setTargetAtTime(300 + v * 1.2, t, 0.03);
    bed.rollPan.pan.setTargetAtTime(panOf(b.x), t, 0.03);
  };
  return au;
}
