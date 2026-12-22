import { BOX, CLOCK, ITEMS, LOOT, Level, SPB, loudness, noiseRadius } from './core.js';

const LOOP = 1263761 / 44100;
const PRE = 0.25;
const STEMS = ['drums', 'bass', 'lead'];
const OWNER = Object.fromEntries(LOOT.filter((k) => ITEMS[k].voice).map((k) => [ITEMS[k].voice, k]));
export const ITEM_SOUNDS = {
  candlestick: { run: ['candlestick_run_1', 'candlestick_run_2', 'candlestick_run_3'] },
  glasses: { walk: ['glasses_walk_1', 'glasses_walk_2', 'glasses_walk_3'], run: ['glasses_run_1', 'glasses_run_2', 'glasses_run_3'] },
  clock: { tick: ['clock_tick'], tock: ['clock_tock'] },
  musicbox: { wind: ['musicbox_wind'], ring: ['musicbox_ring'] },
};
const AHEAD = 0.2;
const plain = new Level(0);
const alone = (gait, kind, ringing = false) => 1 / loudness(noiseRadius({ level: plain, gait, stolen: kind ? [kind] : [], ringing, loud: false }));
const BASE = {
  walk: alone('walk'),
  run: alone('run'),
  candlestick: { run: alone('run', 'candlestick') },
  glasses: { walk: alone('walk', 'glasses'), run: alone('run', 'glasses') },
  clock: { tick: alone('still', 'clock'), tock: alone('still', 'clock') },
  musicbox: { wind: alone('still', 'musicbox', true), ring: alone('still', 'musicbox', true) },
};
function rest(pattern, seconds) {
  if (seconds < 0.06) return pattern;
  let skip = seconds * 1000;
  let i = 0;
  while (i < pattern.length && skip >= pattern[i]) skip -= pattern[i++];
  const out = pattern.slice(i);
  if (out.length) out[0] = Math.round(out[0] - skip);
  return i % 2 ? [0, ...out] : out;
}
const TAKES = Object.values(ITEM_SOUNDS).flatMap((k) => Object.values(k).flat());

export class Sound {
  constructor(items) {
    this.ctx = null;
    this.bytes = {};
    this.buffers = {};
    this.stems = {};
    this.muted = false;
    this.playing = false;
    for (const s of STEMS) {
      this.bytes[s] = fetch(`audio/${s}.mp3`).then((r) => {
        if (!r.ok) throw new Error(`audio ${s} ${r.status}`);
        return r.arrayBuffer();
      });
      this.bytes[s].catch(() => {});
    }
    this.takes = {};
    this.lastTake = {};
    this.box = [];
    this.lastTick = -1;
    this.pending = null;
    this.buzz = () => {};
    this.meta = items.files;
    for (const t of TAKES) {
      this.bytes[t] = fetch(`audio/items/${t}.wav`).then((r) => {
        if (!r.ok) throw new Error(`audio ${t} ${r.status}`);
        return r.arrayBuffer();
      });
      this.bytes[t].catch(() => {});
    }
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;
    ctx.resume();
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9;
    limit.ratio.value = 12;
    limit.attack.value = 0.003;
    limit.release.value = 0.12;
    this.master.connect(limit).connect(ctx.destination);
    this.music = ctx.createGain();
    this.music.gain.value = 0.62;
    this.hush = ctx.createGain();
    this.hush.connect(this.music).connect(this.master);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.9;
    this.sfx.connect(this.master);
    this.mine = ctx.createGain();
    this.mine.gain.value = 0;
    this.mine.connect(this.sfx);
    this.warning = ctx.createGain();
    this.warning.gain.value = 0;
    this.warning.connect(this.sfx);
    for (const t of TAKES) this.bytes[t].then((b) => ctx.decodeAudioData(b)).then((buffer) => {
      this.takes[t] = buffer;
    }).catch(() => {});
    this.hall = ctx.createConvolver();
    this.hall.buffer = this.impulse(1.5);
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.hall.connect(wet).connect(this.master);
    this.echo = ctx.createGain();
    this.echo.gain.value = 0;
    this.mine.connect(this.echo).connect(this.hall);
    this.noiseBuffer = this.noise(1);
    for (const s of STEMS) {
      const input = ctx.createGain();
      input.connect(this.hush);
      this.stems[s] = { input, source: null };
      this.bytes[s].then((b) => ctx.decodeAudioData(b)).then((buf) => {
        this.buffers[s] = buf;
        if (this.playing) this.start(this.beat);
      }).catch(() => {});
    }
    this.rumble = this.loopNoise(140, 0);
  }

  impulse(sec) {
    const n = Math.floor(this.ctx.sampleRate * sec);
    const b = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
    for (let c = 0; c < 2; c += 1) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2;
    }
    return b;
  }

  noise(sec) {
    const n = Math.floor(this.ctx.sampleRate * sec);
    const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i += 1) d[i] = Math.random() * 2 - 1;
    return b;
  }

  loopNoise(freq, level) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = level;
    src.connect(f).connect(g).connect(this.master);
    src.start();
    return g;
  }

  lag() {
    return this.ctx ? Math.min(0.3, this.ctx.outputLatency || this.ctx.baseLatency || 0) : 0;
  }

  start(beat) {
    this.beat = beat;
    this.playing = true;
    if (!this.ctx) return;
    this.stopSources();
    this.dropTick();
    const when = this.ctx.currentTime + 0.03;
    const at = ((beat * SPB + 0.03 + this.lag()) % LOOP + LOOP) % LOOP;
    for (const s of STEMS) {
      const buf = this.buffers[s];
      if (!buf) continue;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = PRE;
      src.loopEnd = PRE + LOOP;
      src.connect(this.stems[s].input);
      src.start(when, PRE + at);
      this.stems[s].source = src;
    }
    this.anchor = { when, at };
  }

  sync(beat) {
    this.beat = beat;
    if (!this.playing || !this.anchor || !this.ctx || this.ctx.state !== 'running') return;
    const here = (this.anchor.at + this.ctx.currentTime - this.anchor.when) % LOOP;
    const want = (beat * SPB + this.lag()) % LOOP;
    let d = Math.abs(here - want);
    d = Math.min(d, LOOP - d);
    if (d > 0.07) this.start(beat);
  }

  stopSources() {
    for (const s of STEMS) {
      const st = this.stems[s];
      if (st && st.source) {
        st.source.stop();
        st.source.disconnect();
        st.source = null;
      }
    }
  }

  stop() {
    this.playing = false;
    this.anchor = null;
    this.boxStop();
    if (this.ctx) {
      this.stopSources();
      this.dropTick();
      this.set(this.rumble.gain, 0, 0.05);
    }
  }

  set(param, v, tc = 0.02) {
    param.setTargetAtTime(v, this.ctx.currentTime, tc);
  }

  mix(sim, loud, mode) {
    if (!this.ctx) return;
    const { music } = sim.level;
    const home = mode === 'home';
    const play = mode === 'play';
    this.set(this.hush.gain, home ? 1 : mode === 'caught' || !music ? 0 : loud ? 1 : 0.05, loud ? 0.008 : 0.03);
    for (const s of STEMS) this.set(this.stems[s].input.gain, home || !sim.stolen.includes(OWNER[s]) ? 1 : 0, 0.05);
    const bare = music && STEMS.every((s) => sim.stolen.includes(OWNER[s]));
    this.set(this.rumble.gain, !play ? 0 : music ? (bare && loud ? 0.9 : 0) : 0.12, 0.12);
    this.set(this.mine.gain, play ? loudness(sim.player.noise) : 0, 0.015);
    this.set(this.warning.gain, play ? loudness(sim.soon()) : 0, 0.015);
    this.set(this.echo.gain, play && music && !sim.music.loud ? 1 : 0, 0.02);
  }

  item(kind, action, when = 0, skip = 0) {
    const names = ITEM_SOUNDS[kind][action];
    let i = Math.floor(Math.random() * names.length);
    if (names.length > 1 && i === this.lastTake[kind]) i = (i + 1) % names.length;
    this.lastTake[kind] = i;
    const { gain, vibrate } = this.meta[`${names[i]}.wav`];
    const take = { kind, action, vibrate, when: 0, src: null };
    const buffer = this.takes[names[i]];
    if (!buffer || !this.ctx) return take;
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    src.buffer = buffer;
    g.gain.value = gain * 1.25 * BASE[kind][action];
    src.connect(g).connect(action === 'wind' ? this.warning : this.mine);
    take.when = Math.max(when, this.ctx.currentTime);
    take.src = src;
    src.start(take.when, skip);
    return take;
  }

  carry(sim) {
    if (!this.ctx || this.ctx.state !== 'running' || !sim.stolen.includes('clock')) return;
    const { music } = sim.level;
    if (music && !this.anchor) return;
    const now = this.ctx.currentTime;
    const every = music ? CLOCK.beats * SPB : CLOCK.seconds;
    const at = music ? this.anchor.at + now - this.anchor.when : sim.time + this.lag();
    const n = Math.floor(at / every) + 1;
    const wait = n * every - at;
    if (n === this.lastTick || wait > AHEAD) return;
    this.lastTick = n;
    this.pending = this.item('clock', n % 2 ? 'tock' : 'tick', now + wait);
  }

  dropTick() {
    if (this.pending?.src && this.pending.when > this.ctx.currentTime) this.pending.src.stop();
    this.pending = null;
    this.lastTick = -1;
  }

  boxStart(sim) {
    this.boxStop();
    const now = this.ctx ? this.ctx.currentTime : 0;
    const left = sim.boxLeft();
    const gone = BOX[sim.box] - left;
    this.box = sim.box === 'wind' ? [this.item('musicbox', 'wind', now, gone), this.item('musicbox', 'ring', now + left)] : [this.item('musicbox', 'ring', now, gone)];
    this.buzz(rest(this.box.flatMap((t) => t.vibrate || []), gone));
  }

  boxStop() {
    if (!this.box.length) return;
    for (const t of this.box) t.src?.stop();
    this.box = [];
    this.buzz(0);
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.set(this.master.gain, m ? 0 : 0.85, 0.02);
  }

  tone(freq, to, len, level, type = 'sine', delay = 0, wet = 0, bus = this.sfx) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(bus);
    if (wet) g.connect(this.hall);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  burst(freq, q, len, level, delay = 0, wet = 0, bus = this.sfx) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(bus);
    if (wet) g.connect(this.hall);
    s.start(t, Math.random() * 0.5, len + 0.05);
  }

  step(gait, sim, masked) {
    const run = gait === 'run';
    if (masked) this.burst(420, 1.2, 0.05, (run ? 0.5 : 0.18) * BASE[gait], 0, 0, this.mine);
    else if (run) {
      this.burst(1500, 2, 0.07, 0.75 * BASE.run, 0, 0, this.mine);
      this.tone(230, 90, 0.09, 0.3 * BASE.run, 'triangle', 0, 0, this.mine);
    } else this.burst(520, 1.2, 0.05, 0.18 * BASE.walk, 0, 0, this.mine);
    for (const kind of ['candlestick', 'glasses']) {
      if (!sim.stolen.includes(kind) || !ITEM_SOUNDS[kind][gait]) continue;
      const { vibrate } = this.item(kind, gait);
      if (vibrate && sim.box === 'rest') this.buzz(vibrate);
    }
  }

  tick(i) {
    this.burst(i % 2 ? 2600 : 3300, 9, 0.03, 0.5, 0, 1);
  }

  press() {
    this.burst(2400, 4, 0.04, 0.5);
    this.tone(520, 780, 0.12, 0.22, 'triangle', 0, 1);
  }

  pull() {
    this.tone(180, 520, 1.25, 0.16, 'sawtooth', 0, 1);
    for (let i = 0; i < 6; i += 1) this.burst(900 + i * 260, 6, 0.05, 0.35, i * 0.21);
  }

  stolen(n) {
    const root = [0, 392, 440, 523, 587][n];
    [1, 1.25, 1.5, 2].forEach((r, i) => this.tone(root * r, root * r, 0.5, 0.22, 'triangle', i * 0.06, 1));
    this.tone(150, 38, 0.6, 0.7, 'sine', 0.02);
    this.burst(5200, 1, 0.4, 0.2, 0.05, 1);
  }

  perk() {
    this.tone(660, 880, 0.12, 0.2, 'square', 0, 1);
  }

  heard() {
    this.tone(587, 587, 0.12, 0.24, 'square', 0, 1);
    this.tone(831, 831, 0.22, 0.24, 'square', 0.11, 1);
  }

  caught() {
    this.tone(300, 60, 0.9, 0.6, 'sawtooth', 0, 1);
    this.burst(900, 0.7, 0.35, 1.1, 0, 1);
    for (let i = 0; i < 5; i += 1) this.tone(988, 740, 0.16, 0.22, 'square', 0.12 + i * 0.2, 1);
  }

  escaped() {
    this.burst(300, 0.8, 0.3, 0.9, 0, 1);
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.5, 0.2, 'triangle', 0.1 + i * 0.08, 1));
  }
}
