import { pathToFileURL } from 'node:url';
import { Game, RULE, swipe } from '../js/core.js';

const DT = 1 / 120, N = +(process.argv[2] || 1000), BASE = +(process.argv[3] || 5000);
const noise = (seed) => { let s = (seed % 2147483646) + 1; for (let i = 0; i < 5; i++) s = (s * 48271) % 2147483647; return () => ((s = (s * 48271) % 2147483647) / 2147483647); };
const gauss = (r) => (r() + r() + r() + r() - 2) * 1.73;

export const metro = (every, size = 95, speed = 1500) => (rnd) => {
  let next = 0.4 + rnd() * every;
  return (g) => (g.time >= next ? (next = g.time + every, { size, speed }) : null);
};
export const random = (every) => (rnd) => {
  let next = 0.5;
  return (g) => (g.time >= next ? (next = g.time + every * (0.4 + rnd() * 1.2), { size: 40 + rnd() * 55, speed: 500 + rnd() * 1500 }) : null);
};
export const slow = (speed) => () => () => ({ size: 95, speed });
export function watcher({ err = 0.09, bar = 0.8, size = 95, speed = 1500, rest = 0.45, first = false, hurry = 0.25 } = {}) {
  return (rnd) => {
    let ready = 0.4, go = null;
    return (g) => {
      if (go !== null) { if (g.time >= go) { go = null; ready = g.time + rest; return { size, speed }; } return null; }
      if (g.time < ready) return null;
      const cats = g.cats.filter((c) => !c.free), look = first ? cats.slice(0, 1) : cats, ahead = 0.25;
      const mid = Math.min(...look.map((c) => g.light(c, ahead)));
      const left = g.left / g.rule.nights[g.night].time;
      if (mid > bar - (1 - left) * hurry) go = g.time + Math.max(0, ahead - size / speed / 2 + gauss(rnd) * err);
      return null;
    };
  };
}

const hand = (still, frame = 1 / 60) => {
  let v = 0, first = true;
  return { frame, next: () => { const gap = first ? still + frame : frame; first = false; return gap; }, speed(d, gap) { v = swipe(d, gap, v, frame); return v; } };
};

export function play(make, seed, rule = RULE, still = null) {
  const g = new Game(seed, rule), act = make(noise(seed * 7 + 1));
  let t = null;
  while (g.state !== 'over' && g.state !== 'clear') {
    if (g.state === 'play') {
      t ??= act(g);
      if (t) {
        if (!g.tug) { g.grab(); t.hand = still === null ? null : hand(still); t.wait = 0; }
        let d = Math.min(t.size, t.speed * DT), speed = t.speed;
        if (t.hand) {
          t.wait += DT;
          if (t.wait < t.hand.frame - 1e-9) { g.step(DT); continue; }
          t.wait = 0;
          d = Math.min(t.size, t.speed * t.hand.frame);
          speed = t.hand.speed(d, t.hand.next());
        }
        g.pull(d, speed);
        t.size -= d;
        if (t.size <= 0 || g.state !== 'play') { g.release(); t = null; }
      }
    } else t = null;
    g.step(DT);
  }
  return g;
}

export function run(make, n = N, rule = RULE, still = null) {
  const r = { clear: 0, nights: 0, fall: 0, cold: 0, time: 0, tugs: 0, by: rule.nights.map(() => 0) };
  for (let i = 0; i < n; i++) {
    const g = play(make, BASE + i, rule, still);
    r.nights += g.night; r.tugs += g.tugs; r.time += g.time;
    for (let k = 0; k < g.night; k++) r.by[k]++;
    if (g.state === 'clear') r.clear++; else r[g.why]++;
  }
  for (const k of ['clear', 'fall', 'cold']) r[k] = 100 * r[k] / n;
  for (const k of ['nights', 'time', 'tugs']) r[k] /= n;
  return r;
}

const show = (name, r) => { console.log(name.padEnd(24), `완주 ${r.clear.toFixed(1).padStart(5)}%  밤 ${r.nights.toFixed(2)}  떨어짐 ${r.fall.toFixed(0)}%  추움 ${r.cold.toFixed(0)}%  ${r.time.toFixed(0)}s  당김 ${r.tugs.toFixed(0)}  밤별 ${r.by.join('/')}`); return r; };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  let base = { clear: 0, nights: 0 };
  const keep = (r) => { if (r.clear > base.clear || (r.clear === base.clear && r.nights > base.nights)) base = r; };
  let best = null;
  for (let e = 0.3; e < 4; e += 0.1) for (const size of [30, 60, 95]) { const r = run(metro(e, size), 100); if (!best || r.nights > best.r.nights) best = { e, size, r }; }
  keep(show(`박자기 최선 ${best.e.toFixed(1)}초 ${best.size}`, run(metro(best.e, best.size))));
  for (const e of [0.3, 0.8, 1.6]) keep(show(`아무 때나 ${e}초`, run(random(e))));
  for (const v of [60, 200, 400]) keep(show(`살살 계속 ${v}`, run(slow(v))));
  keep(show('마구 확확', run(metro(0.15))));
  show('숨 보기, 정확', run(watcher({ err: 0.05 })));
  const mid = show('숨 보기, 보통', run(watcher()));
  show('숨 보기, 서툼', run(watcher({ err: 0.16 })));
  const now = show('보통, 대자마자 당김', run(watcher(), N, RULE, 0));
  const held = show('보통, 대고 기다림', run(watcher(), N, RULE, 0.6));
  show('첫 고양이만 보기', run(watcher({ first: true })));
  show('완벽한 때만 기다림', run(watcher({ bar: 0.92, hurry: 0 })));
  const ok = mid.clear > base.clear + 40 && Math.abs(held.clear - now.clear) < 3;
  console.log(ok ? 'BOTS_PASS' : 'BOTS_FAIL');
  process.exitCode = ok ? 0 : 1;
}
