export const CEILING = 0.891;
const KNEE = 0.5;

export const dbToGain = (db) => (db === -Infinity ? 0 : Math.pow(10, db / 20));

function clipCurve(n = 4096) {
  const c = new Float32Array(n);
  const span = CEILING - KNEE;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    const y = a <= KNEE ? a : KNEE + span * Math.tanh((a - KNEE) / span);
    c[i] = Math.sign(x) * y;
  }
  return c;
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function readNumber(key) {
  if (!key) return null;
  try {
    const v = globalThis.localStorage && globalThis.localStorage.getItem(key);
    const n = v == null ? NaN : Number(v);
    return Number.isFinite(n) ? n : null;
  } catch (e) {
    return null;
  }
}

function writeValue(key, v) {
  if (!key) return;
  try {
    if (v == null) globalThis.localStorage.removeItem(key);
    else globalThis.localStorage.setItem(key, String(v));
  } catch (e) {}
}

export function createAudio(options = {}) {
  const o = {
    theme: 'neon',
    musicDb: 0,
    sfxDb: -2,
    uiDb: -12,
    masterDb: 0,
    seed: 1,
    latencyKey: 'sharedAudio.latency',
    autoSuspend: true,
    ...options,
  };
  let ctx = o.context || null;
  let g = null;
  let noiseBuf = null;
  let unlocked = false;
  let onVis = null;
  const rand = mulberry(o.seed);
  const last = new Map();
  let calibrated = readNumber(o.latencyKey);

  function build() {
    if (g) return;
    const master = ctx.createGain();
    master.gain.value = dbToGain(o.masterDb);
    const clip = ctx.createWaveShaper();
    clip.curve = clipCurve();
    clip.oversample = 'none';
    master.connect(clip);
    clip.connect(ctx.destination);
    const bus = (db) => {
      const n = ctx.createGain();
      n.gain.value = dbToGain(db);
      n.connect(master);
      return n;
    };
    g = { master, clip, music: bus(o.musicDb), sfx: bus(o.sfxDb), ui: bus(o.uiDb), mute: bus(-Infinity) };
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1;
    if (o.autoSuspend && globalThis.document && typeof ctx.suspend === 'function' && !(ctx instanceof (globalThis.OfflineAudioContext || function () {}))) {
      onVis = () => {
        if (document.hidden) ctx.suspend().catch(() => {});
        else if (unlocked) ctx.resume().catch(() => {});
      };
      document.addEventListener('visibilitychange', onVis);
    }
  }

  function prepare() {
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC({ latencyHint: 'interactive' });
    }
    build();
    return true;
  }

  function unlock() {
    if (!prepare()) return Promise.resolve(false);
    unlocked = true;
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    src.connect(ctx.destination);
    src.start(0);
    if (ctx.state === 'running' || ctx.state === 'closed' || typeof ctx.resume !== 'function') return Promise.resolve(true);
    return ctx.resume().then(() => true, () => false);
  }

  function attachUnlock(target = globalThis, onUnlock) {
    const events = ['pointerdown', 'touchend', 'mousedown', 'keydown'];
    let done = false;
    const detach = () => events.forEach((ev) => target.removeEventListener(ev, handler, true));
    function handler(e) {
      if (done) return;
      done = true;
      detach();
      unlock();
      if (onUnlock) onUnlock(e);
    }
    events.forEach((ev) => target.addEventListener(ev, handler, true));
    return detach;
  }

  const api = {
    get context() {
      return ctx;
    },
    get ready() {
      return !!g;
    },
    get state() {
      return ctx ? ctx.state : 'none';
    },
    get theme() {
      return o.theme;
    },
    set theme(v) {
      o.theme = v;
    },
    rand,
    prepare,
    unlock,
    attachUnlock,
    now: () => (ctx ? ctx.currentTime : 0),
    bus: (name) => (g ? g[name] || g.sfx : null),
    noise: () => noiseBuf,
    once(key, t, gap = 0.03) {
      const p = last.get(key);
      if (p !== undefined && t >= p && t - p < gap) return false;
      last.set(key, t);
      return true;
    },
    setVolume(name, db) {
      if (g && g[name]) g[name].gain.setValueAtTime(dbToGain(db), api.now());
    },
    reportedLatency: () => (ctx ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) : 0),
    latency() {
      return calibrated != null ? calibrated : api.reportedLatency();
    },
    get calibrated() {
      return calibrated != null;
    },
    setLatency(sec) {
      calibrated = Math.max(-0.05, Math.min(0.5, sec));
      writeValue(o.latencyKey, calibrated);
    },
    clearLatency() {
      calibrated = null;
      writeValue(o.latencyKey, null);
    },
    heardTime() {
      return api.now() - api.latency();
    },
    close() {
      if (onVis) document.removeEventListener('visibilitychange', onVis);
      onVis = null;
      if (ctx && typeof ctx.close === 'function' && ctx.state !== 'closed') return ctx.close().catch(() => {});
      return Promise.resolve();
    },
  };
  return api;
}
