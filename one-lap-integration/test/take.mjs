import { SLOT, BAR, createGame } from '../js/core.js';
import { press, layout, createTake, verify, record, load, sound, perfect, REST, FORGIVE, LONG } from '../js/take.js';
import { BOTS, HABITS, run, rng } from './bots.mjs';

let bad = 0;
const ok = (c, m) => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', m);
};
const made = run(BOTS['5개씩'], { seed: 3 }).g.state;
const rings = press(made.rings);
const map = layout(rings);
const END = (map.end + REST + 1) * SLOT;
const go = (taps, set = rings, step = 0) => {
  const t = createTake(set);
  t.start(5);
  const all = [...taps].sort((a, b) => a - b);
  const seen = [];
  if (step) {
    let i = 0;
    for (let ms = -200; ms < END * 1000; ms += step) {
      while (i < all.length && all[i] <= ms) t.tap(5 + all[i++] / 1000);
      seen.push(...t.advance(5 + ms / 1000));
    }
  } else for (const x of all) t.tap(5 + x / 1000);
  seen.push(...t.advance(5 + END));
  return { ...t.state, seen };
};
const clean = perfect(rings);
const empty = [...Array(map.end).keys()].filter((k) => map.parts.some((p) => !p.rest && k >= p.k && k < p.k + p.len) && !map.thorns.some((x) => x.k === k));

ok(go(clean).passed && go(clean).cleared === map.thorns.length, `clean run passes, ${map.thorns.length} notes, ${rings.length} rings`);
ok(go(clean, rings, 7).passed && go(clean, rings, 16.7).passed, 'same verdict however often the screen draws');
{
  const s = go(clean.filter((_, i) => i !== 9));
  ok(s.phase === 'dead' && s.why === 'thorn' && s.failK === map.thorns[9].k, 'one thorn not jumped ends the take right there');
}
ok(go([]).why === 'thorn', 'standing still fails');
for (const n of [1, 4]) {
  const extra = empty.slice(0, n).map((k) => Math.round(k * SLOT * 1000));
  const s = go([...clean, ...extra]);
  ok(!s.passed && s.scratches === 1 && FORGIVE === 0, `${n} planned jumps on empty slots: the first scratch ends the take`);
}
for (const [ms, n] of [[85, 0], [-85, 0], [86, 1], [-86, 1], [120, 1], [-120, 1]]) {
  const s = go(clean.map((x, i) => (i === 12 ? x + ms : x)));
  ok(s.passed === (n === 0) && s.scratches === n, `${ms} ms on one note: ${n} scratch`);
}
ok(go(clean.map((x, i) => (i === 12 ? x + 126 : x))).why === 'thorn', '126 ms late hits the thorn');
for (const gap of [1, 0.55, 0.62, 0.75, 0.5]) {
  let worst = true;
  for (const [name, bot] of [...Object.entries(BOTS).filter((b) => !b[1].mash), ...Object.entries(HABITS)]) for (let seed = 1; seed < 6; seed++) {
    const r = press(run(bot, { seed, limit: 2400 }).g.state.rings);
    for (const off of [0, 70, 139]) {
      const taps = [];
      for (let ms = off; ms < layout(r).end * SLOT * 1000; ms += gap * SLOT * 1000) taps.push(Math.round(ms));
      if (go(taps, r).passed) worst = `${name} ${seed}`;
    }
  }
  ok(worst === true, `mashing every ${Math.round(gap * SLOT * 1000)} ms never passes (${worst})`);
}
{
  const g = createGame();
  g.start(0);
  const kinds = {};
  for (const k of [2, 3, 4, 5, 6, 8, 10, 11, 12, 13, 14, 15, 16, 17]) {
    g.advance(g.slotTime(k) - 0.05);
    kinds[k] = g.tap(g.slotTime(k)).kind;
  }
  ok(kinds[15] === 'plant' && kinds[16] === 'clear' && kinds[17] === 'packed' && !g.state.spikes.has(1) && g.state.phase === 'run', `cleared slots count: seventh grows (${kinds[15]}), eighth does not (${kinds[17]})`);
  let packed = 0;
  let most = 0;
  for (const [, bot] of Object.entries(BOTS)) for (let seed = 1; seed < 9; seed++) {
    const r = run(bot, { sd: 45, seed, limit: 600 });
    packed += r.log.filter((e) => e.kind === 'packed').length;
    for (const q of r.g.state.rings) for (let b = 0; b < q.bars; b++) most = Math.max(most, q.notes.filter(([s]) => s >> 3 === b).length);
  }
  ok(most <= BAR - 1, `no ring ever has a full bar (most ${most}, refused ${packed})`);
}
{
  let fine = true;
  let lost = 0;
  for (const [, bot] of [...Object.entries(BOTS).filter((b) => !b[1].mash), ...Object.entries(HABITS)]) for (let seed = 1; seed < 9; seed++) {
    const raw = run(bot, { seed, limit: 2400 }).g.state.rings;
    const p = press(raw);
    const cells = (rs) => new Set(rs.flatMap((r) => r.notes.map(([s]) => `${r.bars}/${s}`)));
    const a = cells(raw);
    const b = cells(p);
    if (a.size !== b.size || p.reduce((s, r) => s + r.bars, 0) > LONG || !sound(p)) fine = false;
    lost += raw.length - p.length;
  }
  ok(fine, `merging keeps every place you jumped, stays under ${LONG} bars (${lost} rounds folded)`);
  ok(JSON.stringify(press(made.rings)) === JSON.stringify(press(made.rings)) && made.rings.length === 6, 'merging gives the same course every time');
}
{
  let same = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const { gauss } = rng(seed);
    const taps = clean.map((x) => Math.round(x + gauss() * 40));
    const live = createTake(rings);
    live.start(17.123);
    let i = 0;
    for (let ms = -300; ms < END * 1000; ms += 16.67) {
      while (i < taps.length && taps[i] <= ms) live.tap(17.123 + taps[i++] / 1000 + 0.0003);
      live.advance(17.123 + ms / 1000);
    }
    if (verify(record(rings, live.state.log)) === live.state.passed) same++;
  }
  ok(same === 60, `saved takes judge the same after a reload (${same}/60)`);
}
{
  const good = record(rings, clean);
  const back = load(JSON.stringify(good));
  ok(back.proven && back.title === null, 'a saved pass loads as a finished record');
  const edit = (f) => {
    const x = JSON.parse(JSON.stringify(good));
    f(x);
    return load(JSON.stringify(x));
  };
  ok(edit((x) => { x.take[5] += 200; })?.proven === false, 'moving one saved tap: unproven');
  ok(edit((x) => x.take.splice(5, 1))?.proven === false, 'deleting one saved tap: unproven');
  ok(edit((x) => { x.rings[3].notes[0][0] = x.rings[3].notes[0][0] === 0 ? 1 : 0; x.rings[3].notes = [...new Map(x.rings[3].notes)].sort((a, b) => a[0] - b[0]); })?.proven === false, 'moving a course note: unproven');
  ok(edit((x) => { x.take = null; x.proven = true; })?.proven === false, 'no take, only a flag: unproven');
  ok(edit((x) => { x.rings = x.rings.slice(0, 1); }) === null, 'a stub course does not load');
  ok(edit((x) => { x.rules = 1; }) === null && load('{bad') === null && load(null) === null, 'other rules or broken text do not load');
  const full = edit((x) => { x.rings[0].notes = [...Array(8)].map((_, i) => [i, 1]); });
  ok(full === null, 'a bar with all eight slots does not load');
}
console.log(bad ? `TAKE_FAIL ${bad}` : 'TAKE_PASS');
process.exit(bad ? 1 : 0);
