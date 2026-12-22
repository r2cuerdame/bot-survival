import { createAudio } from '../../../shared-audio/js/index.js';
import { createDungeonAudio, elemFreq, SOUND_KEYS } from '../dh_audio.js';

const SR = 44100;
const AT = 0.05;
const lines = [];
const stats = [];
let pass = true;
const check = (ok, msg) => {
  lines.push(`${ok ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!ok) pass = false;
};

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
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(a * k);
        const s = Math.sin(a * k);
        const xr = re[i + k + len / 2] * c - im[i + k + len / 2] * s;
        const xi = re[i + k + len / 2] * s + im[i + k + len / 2] * c;
        re[i + k + len / 2] = re[i + k] - xr;
        im[i + k + len / 2] = im[i + k] - xi;
        re[i + k] += xr;
        im[i + k] += xi;
      }
    }
  }
}

function midShare(x) {
  const N = 2048;
  let mid = 0;
  let all = 0;
  for (let o = 0; o + N <= x.length; o += N) {
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = x[o + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    for (let k = 1; k < N / 2; k++) {
      const f = (k * SR) / N;
      if (f < 40) continue;
      const p = re[k] * re[k] + im[k] * im[k];
      all += p;
      if (f >= 1000 && f <= 4000) mid += p;
    }
  }
  return all > 0 ? (100 * mid) / all : 0;
}

async function render(sec, calls) {
  const ctx = new OfflineAudioContext(1, Math.ceil(sec * SR), SR);
  const engine = createAudio({ context: ctx, theme: 'paper', seed: 7, latencyKey: null, autoSuspend: false });
  engine.prepare();
  const dh = createDungeonAudio(engine, { canPlay: () => true });
  const t0 = performance.now();
  const res = calls(dh, engine);
  const ms = performance.now() - t0;
  const buf = await ctx.startRendering();
  return { x: buf.getChannelData(0), ms, res };
}

const peakDb = (x) => {
  let p = 0;
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  return p > 0 ? 20 * Math.log10(p) : -Infinity;
};
const firstNonZero = (x, y) => {
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - (y ? y[i] : 0)) > 1e-5) return i;
  return -1;
};

const DETAIL = {
  S1: [{ to: 3 }],
  S2: [{ from: 3, to: 4 }],
  S3: ['F', 'W', 'L'].flatMap((e) => [2, 3, 5].map((lv) => ({ e, lv }))),
  S4: ['F', 'W', 'L'].flatMap((e) => [1, 2, 4].map((lv) => ({ e, lv }))),
  S5: ['F', 'W', 'L'].flatMap((e) => [false, true].map((hero) => ({ e, hero }))),
  S6: ['F', 'W', 'L'].flatMap((e) => [[1, 1], [2, 4]].map(([lv, pow]) => ({ e, lv, pow }))),
  S7: [{ level: 'h01', moves: 6 }],
  S8: [{ from: 3, to: 4 }],
  S9: [1, 2, 3].map((lv) => ({ at: 4, e: 'K', lv })),
  S10: [2, 1].map((left) => ({ at: 4, left })),
  S11: [1, 3].map((lv) => ({ at: 4, e: 'K', lv })),
  S12: [{}],
  S13: [{}],
};
DETAIL.S6.push(...[1, 2, 3].map((lv) => ({ at: 4, e: 'K', lv, pow: lv + 1, sk: 1, mi: 0 })));

for (const id of SOUND_KEYS) {
  for (const d of DETAIL[id]) {
    const sec = { S7: 2.6, S12: 1.4, S13: 1.4 }[id] || 0.8;
    const r = await render(sec, (dh) => dh.play(id, d, AT));
    const pk = peakDb(r.x);
    const mid = midShare(r.x);
    const on = firstNonZero(r.x);
    const tag = `${id} ${JSON.stringify(d)}`;
    stats.push({ name: tag, peakDb: pk.toFixed(1), midPct: mid.toFixed(1), callMs: r.ms.toFixed(3) });
    check(r.res === true && pk <= -1 && pk >= -30, `${tag} peak ${pk.toFixed(1)} dBFS in [-30, -1]`);
    check(mid >= 8, `${tag} 1-4 kHz share ${mid.toFixed(1)}% >= 8%`);
    check(on >= 0 && Math.abs(on / SR - AT) < 0.005, `${tag} onset ${(on / SR).toFixed(4)} s at ${AT}`);
  }
}

{
  const a = await render(0.8, (dh) => dh.play('S3', { e: 'F', lv: 2 }, AT));
  const b = await render(0.8, (dh) => dh.play('S3', { e: 'W', lv: 2 }, AT));
  const c = await render(0.8, (dh) => dh.play('S3', { e: 'L', lv: 2 }, AT));
  const diff = firstNonZero(a.x, b.x) >= 0 && firstNonZero(b.x, c.x) >= 0 && firstNonZero(a.x, c.x) >= 0;
  check(diff, 'S3 F/W/L render differently');
  const ladder = ['F', 'W', 'L'].map((e) => [1, 2, 3, 4, 5].map((lv) => Math.round(12 * Math.log2(elemFreq(e, lv) / 392))));
  check(JSON.stringify(ladder) === '[[0,3,7,12,15],[3,7,12,15,19],[7,12,15,19,24]]', `element pitch ladder in semitones over G4, lv 1-5: F ${ladder[0]} W ${ladder[1]} L ${ladder[2]}`);
  const op = await render(1.4, (dh) => dh.play('S12', {}, AT));
  const cl = await render(1.4, (dh) => dh.play('S13', {}, AT));
  check(firstNonZero(op.x, cl.x) >= 0, 'S12 curtain open and S13 curtain close render differently');
  const l2 = await render(0.8, (dh) => dh.play('S3', { e: 'F', lv: 3 }, AT));
  check(firstNonZero(a.x, l2.x) >= 0, 'S3 lv 2 vs 3 render differently');
  const fd = await render(0.8, (dh) => dh.play('S6', { e: 'F', lv: 1, pow: 1 }, AT));
  const kd = await render(0.8, (dh) => dh.play('S6', { e: 'K', lv: 1, pow: 1, sk: 1, mi: 0 }, AT));
  check(firstNonZero(fd.x, kd.x) >= 0, 'S6 skeleton (sk 1) renders differently from fire defeat');
  const r2 = await render(0.8, (dh) => dh.play('S10', { left: 2 }, AT));
  const r1 = await render(0.8, (dh) => dh.play('S10', { left: 1 }, AT));
  check(firstNonZero(r2.x, r1.x) >= 0, 'S10 left 2 vs 1 render differently');
  const sv = await render(0.8, (dh) => [dh.play('S8', { from: 3, to: 4 }, AT), dh.play('S9', { at: 4, e: 'K', lv: 1 }, AT)]);
  const s8 = await render(0.8, (dh) => dh.play('S8', { from: 3, to: 4 }, AT));
  const dc = firstNonZero(s8.x, sv.x) / SR - AT;
  check(sv.res.every(Boolean) && dc >= 0.03 && dc < 0.06, `same-step S8 then S9: crush starts +${(dc * 1000).toFixed(1)} ms (30-60)`);
}

{
  const one = await render(0.8, (dh) => dh.play('S2', { from: 1, to: 2 }, AT));
  const two = await render(0.8, (dh) => [dh.play('S2', { from: 1, to: 2 }, AT), dh.play('S5', { e: 'W' }, AT)]);
  const d = firstNonZero(one.x, two.x) / SR - AT;
  check(two.res.every(Boolean) && d >= 0.03 && d < 0.06, `same-frame S2 then S5: second starts +${(d * 1000).toFixed(1)} ms (30-60)`);
  const three = await render(0.8, (dh) => [dh.play('S4', { e: 'F', lv: 1 }, AT), dh.play('S4', { e: 'F', lv: 1 }, AT + 0.2)]);
  const solo = await render(0.8, (dh) => dh.play('S4', { e: 'F', lv: 1 }, AT));
  const d2 = firstNonZero(solo.x, three.x) / SR - AT;
  check(Math.abs(d2 - 0.2) < 0.005, `later call not delayed: +${(d2 * 1000).toFixed(1)} ms (200)`);
}

{
  let threw = false;
  let res = [];
  try {
    await render(0.3, (dh) => {
      res = [dh.play('S99', {}, AT), dh.play('S3', null, AT), dh.play('S6', { e: 'X', lv: NaN, pow: 'a' }, AT), dh.play(undefined, undefined, AT)];
    });
  } catch (e) {
    threw = true;
  }
  check(!threw && res[0] === false && res[1] === true && res[2] === true && res[3] === false, `bad ids and details: no throw, results ${JSON.stringify(res)}`);
}

{
  const ctx = new OfflineAudioContext(1, SR, SR);
  const engine = createAudio({ context: ctx, theme: 'paper', latencyKey: null, autoSuspend: false });
  engine.prepare();
  const dh = createDungeonAudio(engine);
  check(dh.play('S3', { e: 'F', lv: 2 }) === false, `before unlock (state ${engine.state}): silent, nothing queued`);
}

{
  const r = await render(0.3, (dh) => dh.warm());
  check(r.res === true && peakDb(r.x) === -Infinity, `warm() on mute bus: true, output silent`);
  let n = 0;
  let t = 0;
  await render(0.3, (dh) => {
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) for (const id of SOUND_KEYS) if (id !== 'S7') (dh.play(id, { e: 'W', lv: 3, pow: 4 }, AT + i * 0.001), n++);
    t = performance.now() - t0;
  });
  check(t / n < 1, `play() mean ${(t / n).toFixed(3)} ms over ${n} calls < 1 ms`);
}

window.__SELFTEST = { pass, lines, stats };
