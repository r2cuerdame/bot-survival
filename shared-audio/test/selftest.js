import { createAudio, createHaptics, createCalibration, THEMES, PATTERNS, CEILING, tap, hit, miss, combo, clear, warm } from '../js/index.js';
import { tone } from '../js/voices.js';

const SR = 48000;
const lines = [];
const stats = [];
let fails = 0;

function check(name, cond, info = '') {
  lines.push(`${cond ? 'ok  ' : 'FAIL'} ${name}${info ? ' ' + info : ''}`);
  if (!cond) fails++;
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k);
        const wi = Math.sin(ang * k);
        const ar = re[i + k + len / 2];
        const ai = im[i + k + len / 2];
        const xr = ar * wr - ai * wi;
        const xi = ar * wi + ai * wr;
        re[i + k + len / 2] = re[i + k] - xr;
        im[i + k + len / 2] = im[i + k] - xi;
        re[i + k] += xr;
        im[i + k] += xi;
      }
    }
  }
}

function analyse(buf) {
  const a = buf.getChannelData(0);
  const b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a;
  let peak = 0;
  let finite = true;
  let lastLoud = 0;
  const mono = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) {
    if (!Number.isFinite(a[i]) || !Number.isFinite(b[i])) finite = false;
    const p = Math.max(Math.abs(a[i]), Math.abs(b[i]));
    if (p > peak) peak = p;
    if (p > 0.001) lastLoud = i;
    mono[i] = (a[i] + b[i]) * 0.5;
  }
  const N = 4096;
  const pow = new Float64Array(N / 2);
  for (let s = 0; s + N <= mono.length; s += N / 2) {
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = mono[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
    fft(re, im);
    for (let k = 0; k < N / 2; k++) pow[k] += re[k] * re[k] + im[k] * im[k];
  }
  const hz = SR / N;
  let all = 0;
  let mid = 0;
  for (let k = 0; k < N / 2; k++) {
    const f = k * hz;
    if (f < 40 || f > 20000) continue;
    all += pow[k];
    if (f >= 1000 && f <= 4000) mid += pow[k];
  }
  return { peak, finite, midShare: all > 0 ? mid / all : 0, tail: (lastLoud + 1) / SR };
}

async function render(theme, play, secs) {
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * secs), SR);
  const e = createAudio({ context: ctx, theme, latencyKey: null, autoSuspend: false });
  e.prepare();
  const t0 = performance.now();
  const r = play(e, 0.05);
  const cost = performance.now() - t0;
  const buf = await ctx.startRendering();
  return { buf, cost, r };
}

const SOUNDS = {
  tap: [(e, t) => tap(e, { at: t }), 0.5],
  'tap strong': [(e, t) => tap(e, { at: t, strong: true }), 0.5],
  'tap ui': [(e, t) => tap(e, { at: t, ui: true }), 0.5],
  'hit good': [(e, t) => hit(e, { at: t, grade: 'good' }), 1.4],
  'hit great c3': [(e, t) => hit(e, { at: t, grade: 'great', combo: 3 }), 1.4],
  'hit perfect c16': [(e, t) => hit(e, { at: t, grade: 'perfect', combo: 16 }), 1.4],
  miss: [(e, t) => miss(e, { at: t }), 0.8],
  'combo 10': [(e, t) => combo(e, 10, { at: t }), 1.4],
  'combo 100': [(e, t) => combo(e, 100, { at: t }), 1.4],
  'clear 3': [(e, t) => clear(e, { at: t, stars: 3 }), 2.8],
};

const MID_MIN = 0.1;

async function audioChecks() {
  for (const theme of Object.keys(THEMES)) {
    for (const [name, [play, secs]] of Object.entries(SOUNDS)) {
      const { buf, cost, r } = await render(theme, play, secs);
      const s = analyse(buf);
      stats.push({ theme, name, peakDb: +(20 * Math.log10(s.peak || 1e-9)).toFixed(2), midPct: +(s.midShare * 100).toFixed(1), tail: +s.tail.toFixed(3), callMs: +cost.toFixed(3) });
      const tag = `${theme}/${name}`;
      check(`${tag} plays`, r === true && s.peak > 0.02, `peak ${s.peak.toFixed(3)}`);
      check(`${tag} finite`, s.finite);
      check(`${tag} peak <= -1 dBFS`, s.peak <= CEILING, `${(20 * Math.log10(s.peak)).toFixed(2)} dB`);
      check(`${tag} 1-4 kHz share >= ${MID_MIN * 100}%`, s.midShare >= MID_MIN, `${(s.midShare * 100).toFixed(1)}%`);
      check(`${tag} ends before render end`, s.tail < secs - 0.05, `tail ${s.tail.toFixed(2)} s`);
    }
  }
}

async function ceilingCheck() {
  const ctx = new OfflineAudioContext(2, SR, SR);
  const e = createAudio({ context: ctx, latencyKey: null, autoSuspend: false });
  e.prepare();
  tone(e, 0.05, { wave: 'square', freq: 220, dur: 0.6, gain: 6 });
  for (let i = 0; i < 8; i++) hit(e, { at: 0.05 + i * 0.031, grade: 'perfect', combo: 24 + i });
  const s = analyse(await ctx.startRendering());
  check('overload is held under -1 dBFS', s.peak <= CEILING && s.finite, `${(20 * Math.log10(s.peak)).toFixed(2)} dB`);
}

async function muteCheck() {
  const ctx = new OfflineAudioContext(2, SR * 3, SR);
  const e = createAudio({ context: ctx, latencyKey: null, autoSuspend: false });
  e.prepare();
  warm(e);
  const s = analyse(await ctx.startRendering());
  check('warm() is silent', s.peak === 0, `peak ${s.peak}`);
  check('warm() leaves the 30 ms gate open', tap(e, { at: 0 }) === true);
}

function gateCheck() {
  const ctx = new OfflineAudioContext(2, SR, SR);
  const e = createAudio({ context: ctx, latencyKey: null, autoSuspend: false });
  e.prepare();
  check('same sound twice in 30 ms plays once', tap(e, { at: 0.1 }) === true && tap(e, { at: 0.12 }) === false && tap(e, { at: 0.131 }) === true);
  check('different sounds are not gated together', hit(e, { at: 0.2 }) === true && miss(e, { at: 0.2 }) === true);
  check('ui taps have their own gate', tap(e, { at: 0.5 }) === true && tap(e, { at: 0.5, ui: true }) === true);
  const cold = createAudio({ latencyKey: null, autoSuspend: false });
  check('sound before prepare() is a no-op', tap(cold) === false && hit(cold) === false);
}

async function liveChecks() {
  const e = createAudio({ latencyKey: null });
  let calls = 0;
  e.attachUnlock(document, () => calls++);
  document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  check('attachUnlock fires once', calls === 1, `calls ${calls}`);
  await new Promise((r) => setTimeout(r, 150));
  check('context runs after unlock', e.state === 'running', e.state);
  const t = e.now();
  const ok = tap(e, { strong: true });
  check('tap() schedules synchronously at now()', ok === true && e.now() - t < 0.02);
  let worst = 0;
  let sum = 0;
  for (let i = 0; i < 200; i++) {
    const a = performance.now();
    hit(e, { at: e.now() + 0.05 + i * 0.04, grade: i % 3 ? 'great' : 'perfect', combo: i });
    const d = performance.now() - a;
    sum += d;
    worst = Math.max(worst, d);
  }
  check('hit() call cost avg < 0.5 ms', sum / 200 < 0.5, `avg ${(sum / 200).toFixed(3)} ms, worst ${worst.toFixed(2)} ms`);
  check('reportedLatency is a finite number', Number.isFinite(e.reportedLatency()), `${(e.reportedLatency() * 1000).toFixed(1)} ms`);
  e.setLatency(0.2);
  check('setLatency drives latency() and heardTime()', Math.abs(e.latency() - 0.2) < 1e-9 && Math.abs(e.now() - e.heardTime() - 0.2) < 1e-6);
  e.setLatency(9);
  check('setLatency clamps to 0.5 s', e.latency() === 0.5);
  e.clearLatency();
  check('clearLatency falls back to reported', e.latency() === e.reportedLatency());
  await e.close();
  check('close() closes the context', e.state === 'closed', e.state);
}

async function resumeChecks() {
  for (const [state, want] of [['suspended', 3], ['interrupted', 3], ['running', 0], ['closed', 0]]) {
    const ctx = new AudioContext();
    let calls = 0;
    Object.defineProperty(ctx, 'state', { configurable: true, get: () => state });
    ctx.resume = () => (calls++, Promise.resolve());
    const e = createAudio({ context: ctx, latencyKey: null, autoSuspend: false });
    for (let i = 0; i < 3; i++) await e.unlock();
    check(`unlock() x3 while ${state} asks resume ${want} times`, calls === want, `calls ${calls}`);
    delete ctx.state;
    await ctx.close();
  }
  const ctx = new AudioContext();
  Object.defineProperty(ctx, 'state', { configurable: true, get: () => 'interrupted' });
  ctx.resume = () => Promise.reject(new Error('refused'));
  const e = createAudio({ context: ctx, latencyKey: null, autoSuspend: false });
  check('a refused resume resolves to false', (await e.unlock()) === false);
  delete ctx.state;
  await ctx.close();
}

function hapticChecks() {
  const calls = [];
  let clock = 1000;
  const nav = { vibrate: (p) => (calls.push(p), true) };
  const h = createHaptics({ navigator: nav, now: () => clock, storageKey: null });
  check('haptics supported with vibrate()', h.supported === true);
  h.pulse('tap');
  clock += 10;
  const skipped = h.pulse('tap') === false;
  clock += 5;
  const bigger = h.pulse('miss') === true;
  clock += 100;
  const after = h.pulse('tap') === true;
  check('28 ms gap: same size skipped, bigger replaces, later plays', skipped && bigger && after, JSON.stringify(calls));
  h.setEnabled(false);
  const off = h.pulse('hit') === false && calls[calls.length - 1] === 0;
  check('disabled: no pulse and vibrate(0) stops the motor', off);
  h.setEnabled(true);
  check('custom ms and arrays pass through', h.pulse(12) === true && (clock += 100, h.pulse([10, 30, 10])) === true);
  const none = createHaptics({ navigator: {}, storageKey: null });
  check('no vibrate(): pulse is a no-op', none.supported === false && none.pulse('tap') === false);
  const onPulses = Object.entries(PATTERNS).every(([, p]) => (Array.isArray(p) ? p : [p]).every((v, i) => i % 2 || (v >= 10 && v <= 30)));
  check('every on-pulse is 10-30 ms (S4)', onPulses);
}

function calibrationChecks() {
  let clock = 10;
  const stored = [];
  const fake = { now: () => clock, setLatency: (v) => stored.push(v) };
  const cal = createCalibration(fake, { bpm: 120, beats: 12, lead: 0.5 });
  const beats = cal.start(() => {});
  const jitter = [0.01, -0.012, 0.004, -0.006, 0.0, 0.009, -0.003, 0.002, 0.011, -0.008, 0.005, -0.001];
  beats.forEach((b, i) => {
    clock = b + 0.2 + jitter[i];
    cal.tap();
  });
  const r = cal.apply();
  check('calibration median recovers 200 ms', r.ok && Math.abs(r.offset - 0.2) < 0.004 && stored.length === 1, `offset ${(r.offset * 1000).toFixed(1)} ms, n ${r.count}, spread ${(r.spread * 1000).toFixed(1)} ms`);
  const few = createCalibration(fake, { bpm: 120, beats: 4 });
  few.start(() => {});
  few.tap();
  check('too few taps: not applied', few.apply().ok === false && stored.length === 1);
}

async function main() {
  try {
    await audioChecks();
    await ceilingCheck();
    await muteCheck();
    gateCheck();
    hapticChecks();
    calibrationChecks();
    await liveChecks();
  await resumeChecks();
  } catch (err) {
    check('no exception', false, String(err && err.stack ? err.stack : err));
  }
  window.__SELFTEST = { pass: fails === 0, fails, lines, stats };
  document.getElementById('out').textContent = lines.join('\n') + `\n\n${fails === 0 ? 'SELFTEST_PASS' : 'SELFTEST_FAIL ' + fails}`;
}

main();
