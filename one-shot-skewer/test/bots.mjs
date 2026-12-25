import { pathToFileURL } from 'node:url';
import { CAT, Game, RULE } from '../js/core.js';

const DT = 1 / 120, N = +(process.argv[2] || 1000), BASE = +(process.argv[3] || 5000);

export function noise(seed) {
  let s = (seed % 2147483646) + 1;
  for (let i = 0; i < 5; i++) s = (s * 48271) % 2147483647;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}

export function read(g, x, ahead, lead = true, half = 15) {
  const got = [];
  for (let i = 0; i < g.rule.lanes; i++) {
    const lane = g.lanes[i], t = lead ? ahead + g.rule.fly * (i + 1) : 0, move = lane.dir * lane.speed * g.pace() * t;
    let hit = null, edge = false;
    for (const o of lane.items) {
      const d = Math.abs(o.x + move - x), w = o.kind === CAT ? 28 : half;
      if (d <= w && (!hit || d < Math.abs(hit.x + move - x))) hit = o;
      else if (d <= w + 7) edge = true;
    }
    if (hit) got.push(hit.kind); else if (edge) got.push('edge');
  }
  return got;
}

const worth = (got, kinds, cats) => {
  let n = 0, last = null;
  for (const k of got) {
    if (k === CAT) { if (cats) return 0; continue; }
    if (k === 'edge') { if (kinds) return 0; continue; }
    if (k === last && kinds) return 0;
    last = k; n++;
  }
  return n;
};

export const spam = (every) => (rnd) => { let next = 0.3; return (g, t) => { if (t >= next) { next = t + every; g.fire(20 + rnd() * 320); } }; };
export const fixed = (every) => () => { let next = 0.3; return (g, t) => { if (t >= next) { next = t + every; g.fire(180); } }; };

export function player({ want = 4, react = 0.25, aim = 5, late = 0.03, scan = 0.25, look = 5, lead = true, kinds = true, cats = true, patience = 99 }) {
  return (rnd) => {
    const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73;
    let ready = 0.6, plan = null, since = 0;
    return (g, t) => {
      if (plan && t >= plan.t) { g.fire(plan.x); plan = null; since = t; ready = t + g.rule.reload + 0.3; return; }
      if (plan || t < ready || g.shot || g.wait > 0) return;
      ready = t + scan;
      const spot = 40 + rnd() * 280;
      let best = { n: 0 };
      for (let k = 0; k < look; k++) {
        const x = Math.max(20, Math.min(340, spot + (k - (look - 1) / 2) * 14)), n = worth(read(g, x, react, lead), kinds, cats);
        if (n > best.n) best = { n, x };
      }
      const need = t - since > patience ? Math.max(2, want - 1) : want;
      if (best.n >= need) plan = { t: t + react + gauss() * late, x: best.x + gauss() * aim };
    };
  };
}

export function run(make, n = N, rule = RULE) {
  const r = { clear: 0, money: 0, left: 0, snap: 0, cat: 0, shots: 0, len: [0, 0, 0, 0, 0, 0] };
  for (let i = 0; i < n; i++) {
    const g = new Game(BASE + i, rule), act = make(noise(BASE * 7 + i * 13 + 1));
    let t = 0;
    while (g.state === 'play' && t < rule.time + 2) {
      act(g, t); g.step(DT); t += DT;
      for (const e of g.events.splice(0)) { if (e.name === 'snap') r.snap++; if (e.name === 'cat') r.cat++; if (e.name === 'fire') r.shots++; if (e.name === 'sell') r.len[e.n]++; }
    }
    if (g.state === 'clear') { r.clear++; r.left += g.time; }
    r.money += g.money;
  }
  return { clear: 100 * r.clear / n, money: r.money / n, left: r.clear ? r.left / r.clear : 0, snap: r.snap / n, cat: r.cat / n, shots: r.shots / n, len: r.len.slice(2).map((v) => +(v / n).toFixed(1)) };
}

const show = (name, r) => { console.log(name.padEnd(22), `완주 ${r.clear.toFixed(1).padStart(5)}%  ${Math.round(r.money).toString().padStart(6)}원  발 ${r.shots.toFixed(1).padStart(4)}  뚝 ${r.snap.toFixed(2)}  고양이 ${r.cat.toFixed(2)}  남은 ${r.left.toFixed(0)}s  2~5개 ${r.len.join('/')}`); return r.clear; };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  let base = 0;
  for (const e of [0.5, 1, 2, 4]) base = Math.max(base, show(`아무 데나 ${e}초마다`, run(spam(e))));
  base = Math.max(base, show('가운데만 1초마다', run(fixed(1))));
  const want = [2, 3, 4, 5].map((w) => show(`보통, ${w}개 기다림`, run(player({ want: w }))));
  show('보통, 4개·지치면 3개', run(player({ want: 4, patience: 4 })));
  const good = show('능숙, 4개', run(player({ want: 4, scan: 0.15, look: 7, aim: 3 })));
  show('서툼, 3개', run(player({ want: 3, scan: 0.4, aim: 9, late: 0.06 })));
  show('서툼, 4개', run(player({ want: 4, scan: 0.4, aim: 9, late: 0.06 })));
  const lead = show('앞지르지 않음, 4개', run(player({ want: 4, lead: false })));
  const kinds = show('종류 안 봄, 4개', run(player({ want: 4, kinds: false })));
  const cats = show('고양이 안 봄, 4개', run(player({ want: 4, cats: false })));
  const top = Math.max(...want), ok = top > base + 45 && want[0] < top - 20 && kinds < 5 && good >= top - 5;
  console.log(ok ? 'BOTS_PASS' : 'BOTS_FAIL', JSON.stringify({ base, want, lead, kinds, cats }));
  process.exitCode = ok ? 0 : 1;
}
