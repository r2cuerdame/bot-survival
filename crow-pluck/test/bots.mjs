import { pathToFileURL } from 'node:url';
import { Game, RULE } from '../js/core.js';

const DT = 1 / 120, N = +(process.argv[2] || 1000), BASE = +(process.argv[3] || 5000);

function noise(seed) {
  let s = (seed % 2147483646) + 1;
  for (let i = 0; i < 5; i++) s = (s * 48271) % 2147483647;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}

export const random = (every) => (rnd) => {
  let next = 0.5;
  return (g) => { if (g.time >= next) { next = g.time + every * (0.6 + rnd() * 0.8); g.pluck(rnd() * RULE.wire); } };
};
export const fixed = (a, b, every) => () => {
  let next = 0.5;
  return (g) => { if (g.time >= next) { next = g.time + every; g.pluck(a); g.pluck(b); } };
};
export const none = () => () => () => {};
export const direct = (every) => () => {
  let next = 0.5;
  return (g) => { const c = g.crows.find((b) => b.sat); if (c && g.time >= next) { next = g.time + every; g.pluck(c.x); } };
};

export function player({ react = 0.35, aim = 9, hands = 2, slip = 0.03, lead = true, care = 1, calm = true }) {
  return (rnd) => {
    const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73;
    let ready = 0, todo = [];
    return (g) => {
      while (todo.length && todo[0].t <= g.time) g.pluck(todo.shift().x);
      if (todo.length || g.time < ready) return;
      if (calm && g.meets.length) return;
      const crows = g.crows.filter((b) => b.sat && b.age > RULE.land + react).sort((a, b) => b.eat - a.eat);
      if (!crows.length) return;
      const c = crows[0], gap = hands === 2 ? 0 : 0.24, shift = lead ? RULE.speed * gap / 2 : 0;
      let best = null;
      for (let d = 30; d <= 150; d += 6) {
        const a = c.x - d, b = c.x + d - 2 * shift, tm = d / RULE.speed;
        if (a < 6 || b > RULE.wire - 6 || b < c.x + 28) continue;
        let cost = d * 0.02;
        for (const o of g.birds) {
          const near = Math.min(Math.abs(o.x - a), Math.abs(o.x - b));
          if (near < 32) cost += o.kind === 'tit' ? 30 : 60;
        }
        if (care) for (const p of g.pulses) for (const [x, t] of [[a, 0], [b, gap]]) {
          const q = p.x + p.dir * RULE.speed * t;
          if ((x - q) * p.dir <= 0) continue;
          const m = (x + q) / 2;
          for (const o of g.birds) if (o.kind === 'tit' && Math.abs(o.x - m) < 24) cost += 40 * care;
        }
        if (!best || cost < best.cost) best = { a, b, cost, tm };
      }
      if (!best) { ready = g.time + 0.2; return; }
      if (care && best.cost > 35) { ready = g.time + 0.1; return; }
      const walk = c.dir * RULE.walk * best.tm;
      todo = [{ t: g.time, x: best.a + walk + gauss() * aim }, { t: g.time + gap + Math.abs(gauss()) * slip, x: best.b + walk + gauss() * aim }];
      ready = g.time + gap + react;
    };
  };
}

export function run(make, n = N, rule = RULE) {
  const t = { clear: 0, crows: 0, time: 0, hearts: 0, stolen: 0, oops: 0 };
  for (let i = 0; i < n; i++) {
    const g = new Game(BASE + i, rule), act = make(noise(BASE * 7 + i * 13 + 1));
    while (g.state === 'play' && g.time < 200) { act(g); g.step(DT); for (const e of g.events.splice(0)) { if (e.name === 'steal') t.stolen++; if (e.name === 'oops') t.oops++; } }
    if (g.state === 'clear') { t.clear++; t.time += g.time; t.hearts += g.hearts; }
    t.crows += g.launched;
  }
  return { clear: 100 * t.clear / n, crows: t.crows / n, time: t.clear ? t.time / t.clear : 0, hearts: t.clear ? t.hearts / t.clear : 0, stolen: t.stolen / n, oops: t.oops / n };
}

const show = (name, r) => { console.log(name.padEnd(26), `완주 ${r.clear.toFixed(1).padStart(5)}%  날림 ${r.crows.toFixed(1).padStart(4)}/${RULE.total}  뺏김 ${r.stolen.toFixed(2)}  아기새 ${r.oops.toFixed(2)}  시간 ${r.time.toFixed(0)}s  남은 하트 ${r.hearts.toFixed(2)}`); return r; };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  let base = 0;
  for (const e of [0.12, 0.25, 0.5, 1]) base = Math.max(base, show(`아무 데나 ${e}초마다`, run(random(e))).clear);
  base = Math.max(base, show('까마귀 바로 밑', run(direct(0.5))).clear);
  show('두 엄지, 정확', run(player({ aim: 6 })));
  const mid = show('두 엄지, 보통', run(player({ aim: 10 })));
  show('두 엄지, 서툼', run(player({ aim: 16, react: 0.5, slip: 0.06 })));
  show('두 엄지, 아기새 안 봄', run(player({ aim: 10, care: 0, calm: false })));
  const one = show('한 손가락, 간격 맞춤', run(player({ hands: 1, aim: 10, slip: 0.04 })));
  show('한 손가락, 간격 안 맞춤', run(player({ hands: 1, aim: 10, slip: 0.04, lead: false })));
  const ok = mid.clear > base + 40 && one.clear > base + 25;
  console.log(ok ? 'BOTS_PASS' : 'BOTS_FAIL');
  process.exitCode = ok ? 0 : 1;
}
