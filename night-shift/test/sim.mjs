import { createShift, random, monitorsFor } from '../js/core.js';
import { arrange } from '../js/layout.js';
const DT = 1 / 60;
const N = Number(process.argv[2] || 1000);
const only = Number(process.argv[3] || 0);
const free = (S) => S.view === null && S.want === null && S.lock <= 0;

const human = ({ notice, react, slip, scan }) => (r) => {
  const seen = new Map();
  const known = new Map();
  let until = 0;
  let idle = 0;
  return (S, t) => {
    if (S.view === null) {
      idle = 0; until = 0;
      S.cams.forEach((c, i) => {
        const hot = c.dark <= 0 && S.moving(i);
        if (!hot) { seen.delete(i); known.delete(i); } else if (!seen.has(i)) seen.set(i, t + notice * (0.6 + r() * 0.8) + (r() < slip ? scan : 0));
      });
      const hot = [...seen].filter(([i, at]) => t >= at && (known.get(i) || 0) < t).map(([i]) => i);
      if (hot.length && S.want === null && S.lock <= 0) S.look(hot[Math.floor(r() * hot.length)]);
      return;
    }
    if (S.lock > 0 || S.zoomLeft > 0) return;
    const here = S.on(S.view);
    const run = here.some((a) => a.state === 'cross');
    if (!until) until = t + react * (0.7 + r() * 0.6);
    if (t < until) return;
    if (run || (here.length && r() < slip * 0.25)) { S.kick(); return; }
    known.set(S.view, t + 2.5);
    S.back();
  };
};

const BOTS = {
  careful: human({ notice: 0.7, react: 0.4, slip: 0.05, scan: 1.5 }),
  ordinary: human({ notice: 1.3, react: 0.7, slip: 0.25, scan: 2.5 }),
  distracted: human({ notice: 2.2, react: 1.0, slip: 0.4, scan: 3.5 }),
  random: (r) => { let at = 0; return (S, t) => { if (t < at) return; at = t + 0.12 + r() * 0.3; if (S.view === null) S.look(Math.floor(r() * S.count)); else if (r() < 0.75) S.kick(); else S.back(); }; },
  sweepKick: () => { let i = 0; return (S) => { if (free(S)) S.look(1 + (i++ % (S.count - 1))); else if (S.view !== null) S.kick(); }; },
  sweepCheck: () => { let i = 0, stay = 0; return (S) => { if (S.view === null) { if (free(S)) S.look(1 + (i++ % (S.count - 1))); stay = 0; return; } if (S.zoomLeft > 0) return; stay += DT; if (stay > 0.45) { if (S.on(S.view).some((a) => a.state === 'cross')) S.kick(); else S.back(); } }; },
  camper: () => (S) => { if (free(S)) S.look(3); else if (S.view !== null && S.on(3).some((a) => a.state === 'cross')) S.kick(); },
  hasty: (r) => { let at = 0; return (S, t) => { if (free(S)) { const i = S.cams.findIndex((c, n) => c.dark <= 0 && S.moving(n)); if (i >= 0) { at ||= t + 0.8; if (t >= at) { S.look(i); at = 0; } } } else if (S.view !== null) S.kick(); }; },
  nothing: () => () => {}
};

let ok = true;
for (const shift of only ? [only] : [1, 2, 3, 4, 5, 6]) {
  const L = arrange(monitorsFor(shift));
  const worst = Math.max(...L.hidden(-1), ...L.hidden(1));
  const out = {};
  let blind = 0;
  let least = 99;
  let sways = 0;
  for (const [name, make] of Object.entries(BOTS)) {
    let win = 0, stuck = 0, kicks = 0, wrong = 0;
    const lost = [];
    const wall = [];
    for (let n = 0; n < N; n++) {
      const S = createShift({ seed: n * 7919 + 13, shift });
      const act = make(random(n + 99));
      const clear = new Map();
      let t = 0;
      while (!S.over && t < 600) {
        act(S, t); S.update(DT); t += DT;
        S.crew.forEach((a) => { if (a.state === 'cross' && a.last) { const c = a.t < DT * 3 || !clear.has(a.who) ? { wall: 0, open: 0 } : clear.get(a.who); c.wall += DT; if (S.view !== null || !S.hides(a.at)) c.open += DT; clear.set(a.who, c); } });
      }
      if (!S.over) stuck++;
      if (S.over === 'out') { const c = clear.get(S.out.who); least = Math.min(least, c.open); if (c.open < 0.9) blind++; }
      sways += S.sways;
      if (S.over === 'clear') { win++; wall.push(t); } else lost.push(t);
      kicks += S.kicks; wrong += S.wrong;
    }
    const mid = (a) => (a.length ? +a.sort((x, y) => x - y)[a.length >> 1].toFixed(1) : null);
    out[name] = { win: +(100 * win / N).toFixed(1), stuck, kicks: +(kicks / N).toFixed(1), wrong: +(wrong / N).toFixed(1), lostAt: mid(lost), wonAt: mid(wall) };
  }
  console.log(`shift ${shift} monitors ${monitorsFor(shift)} hidden max ${(worst * 100).toFixed(0)}% cover ${JSON.stringify(L.cover)} blind losses ${blind} shortest open view before a loss ${least.toFixed(2)}s sways ${sways}`);
  console.table(out);
  ok &&= worst <= 1 / 3 && blind === 0;
  if (shift === 1) ok &&= out.careful.win >= 75 && out.ordinary.win >= 40 && out.random.win <= 3 && out.sweepKick.win <= 3 && out.camper.win <= 3 && out.nothing.win === 0 && out.careful.win > out.hasty.win + 25;
  else ok &&= out.careful.win >= 95 && out.ordinary.win >= 36 && out.ordinary.win <= 50 && out.random.win <= 3 && out.sweepKick.win <= 3 && out.camper.win <= 8 && out.nothing.win === 0;
}
console.log(ok ? 'SIM_PASS' : 'SIM_FAIL');
process.exit(ok ? 0 : 1);
