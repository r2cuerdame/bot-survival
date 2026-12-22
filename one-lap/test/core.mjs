import { createGame, SETS, SLOTS, AIR, REACH, LAPS, slotDur } from '../js/core.js';

let bad = 0;
const ok = (c, m) => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', m);
};

export function play({ err = () => 0, choose = (o) => o[0], from = 0, extra = null, stop = true, limit = 400 } = {}) {
  const g = createGame();
  g.start(from, 10);
  const log = [];
  let t = 9;
  let done = new Set();
  let setSeen = from;
  const errs = new Map();
  while (t < limit) {
    t += 0.004;
    for (const e of g.advance(t)) log.push(e);
    const s = g.state;
    if (s.set !== setSeen) {
      setSeen = s.set;
      done = new Set();
    }
    if (s.phase === 'done' || (stop && s.phase === 'dead')) break;
    if (s.phase !== 'run') continue;
    const d = slotDur(s.set);
    const k = Math.round((t - s.t0) / d);
    for (const q of [k, k + 1]) {
      if (q < 0 || done.has(q)) continue;
      const bar = Math.floor(q / SLOTS);
      const slot = q % SLOTS;
      const duty = g.duties(bar).includes(slot);
      const want = bar >= s.offerBar && s.offers.length && choose(s.offers, s) === slot;
      const more = extra && extra(slot, bar, s) && !(s.dropAt !== null && bar >= s.dropAt);
      if (!duty && !want && !more) continue;
      if (!errs.has(s.set * 1e4 + q)) errs.set(s.set * 1e4 + q, duty ? err(slot, bar, s) : 0);
      const e = errs.get(s.set * 1e4 + q);
      if (t >= g.slotTime(q) + e) {
        done.add(q);
        const r = g.tap(g.slotTime(q) + e);
        if (r) log.push({ type: 'tap', ...r });
      }
    }
  }
  return { g, log, t, end: g.state.phase };
}

const a = play();
ok(a.end === 'done', `exact play clears ${a.log.filter((e) => e.type === 'drop').length}/${SETS.length} sets in ${(a.t - 10).toFixed(1)} s`);
ok(a.g.state.stats.falls === 0 && a.g.state.stats.extra === 0, 'exact play has no falls or stray thorns');

for (let s = 0; s < SETS.length; s++) ok(slotDur(s) >= AIR, `set ${s} gap ${(slotDur(s) * 1000).toFixed(0)} ms >= jump ${AIR * 1000} ms`);

let runs = 0;
let wins = 0;
const seen = new Set();
for (let s = 0; s < SETS.length; s++) {
  const walk = (path) => {
    const taken = [];
    const r = play({
      from: s,
      limit: 40,
      choose: (o, st) => {
        const i = st.grown;
        if (taken[i] === undefined) taken[i] = o.length;
        return o[path[i] || 0] ?? o[0];
      },
    });
    const drop = r.log.find((e) => e.type === 'drop' && e.set === s);
    const key = s + ':' + path.join('');
    if (!seen.has(key)) {
      seen.add(key);
      runs++;
      if (drop) wins++;
    }
    return taken;
  };
  const rec = (path) => {
    if (path.length === LAPS) return walk(path);
    for (let i = 0; i < 3; i++) rec([...path, i]);
  };
  rec([]);
}
ok(runs === wins, `every lantern choice can be cleared ${wins}/${runs}`);

for (const ms of [60, -60, 80, -80]) ok(play({ err: () => ms / 1000 }).end === 'done', `all thorn jumps ${ms} ms off still clear (reach ${Math.round(REACH * 1000)} ms)`);
for (const ms of [100, -100, 115, -115]) {
  const r = play({ err: () => ms / 1000 });
  ok(r.end === 'dead', `thorn jumps ${ms} ms off die in set ${r.g.state.set}`);
}
const lazy = play({ err: () => 9 });
ok(lazy.end === 'dead', 'never jumping an old thorn dies');
const idle = play({ choose: () => -1, limit: 60 });
ok(idle.end === 'run' && idle.g.state.grown === 0, 'ignoring the lantern never dies and never advances');
const mash = play({ extra: () => true });
ok(mash.end === 'dead', `tapping every slot chokes the ring in set ${mash.g.state.set}`);
for (const n of [1, 2]) {
  const spare = play({ extra: (slot, bar) => slot === 7 && n > 0 && bar === 0 || (n > 1 && slot === 0 && bar === 1) });
  ok(spare.end === 'done', `${n} stray thorn(s) per set still clear`);
}
let ran = 1;
const rnd = () => (ran = (ran * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.283 * rnd());
for (const sd of [20, 35, 50]) {
  const per = SETS.map((_, s) => {
    let w = 0;
    for (let i = 0; i < 200; i++) if (play({ from: s, limit: 40, err: () => (gauss() * sd) / 1000 }).log.some((e) => e.type === 'drop' && e.set === s)) w++;
    return Math.round(w / 2) + '%';
  });
  console.log(`jitter sd ${sd} ms clear rate per set`, per.join(' '));
}
console.log(bad ? `CORE_FAIL ${bad}` : 'CORE_PASS');
process.exit(bad ? 1 : 0);
