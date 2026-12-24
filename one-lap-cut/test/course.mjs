import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AIR, BAR, createGame, SLOT, GOAL } from '../js/core.js';
import { createGame as original } from '../../one-lap-grow/js/core.js';
import { createDraft, createSong, createTake, layout, openCourse, openDraft, openRecord, proven, RULES, SPAN } from '../js/record/course.js';

for (const f of ['music', 'view']) assert.ok(readFileSync(new URL(`../js/${f}.js`, import.meta.url)).equals(readFileSync(new URL(`../../one-lap-grow/js/${f}.js`, import.meta.url))), f + '.js is the original file');

function whole(run, map) {
  const jumped = run.real.flat();
  assert.equal(map.thorns.length, jumped.length, 'every cleared thorn is in the course');
  assert.deepEqual(map.thorns.map((x) => x.slot), jumped.map((x) => x[1]), 'in the same order, on the same spots');
  run.real.forEach((row, i) => {
    const mine = map.thorns.filter((x) => x.round === i);
    const p = map.parts[mine[0].part];
    assert.equal(p.k, run.grown[i].offset, 'every successful rotation and drop stays on the timeline');
    assert.equal(p.len, run.grown[i].len);
    assert.equal(p.bars, run.grown[i].from);
    assert.deepEqual(p.land, run.grown[i].before);
    mine.forEach((x, j) => assert.equal(x.k - p.k, row[j][0], 'original local slot, with the first rotation'));
  });
  for (const x of map.thorns) {
    const { bars } = map.parts[x.part];
    const point = map.point(x.k);
    assert.ok(map.terrain.get(bars)[x.slot] > 0, 'each thorn stands on the soil it made');
    assert.equal(point.radius, bars * BAR / SPAN, 'the original circumference defines diameter');
    assert.equal(Math.round(point.turn * bars * BAR) % (bars * BAR), x.slot, 'the original position on that circumference');
  }
  for (const p of map.parts.slice(1)) {
    const a = map.point(p.k - 1e-6), b = map.point(p.k);
    assert.ok(Math.abs(a.turn - b.turn) < 1e-5 && Math.abs(a.radius - b.radius) < 1e-5, 'the trajectory is continuous at every boundary');
  }
}

export function play(make, seed, each, sigma, pick = null, again = false) {
  let a = seed * 7919 + 1;
  const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const bell = () => (r() + r() + r() + r() - 2) * 1.73;
  const g = make();
  const draft = createDraft();
  const grown = [];
  const log = [];
  const real = [];
  const skippedPlants = [];
  let row = [], begun = 0, before = [], offset = 0;
  let laps = 0;
  g.start(0);
  let t = -8 * SLOT, round = null, plan = new Set(), seen = new Set(), queue = [];
  for (let n = 0; n < 400000; n++) {
    t += 0.012;
    while (queue.length && queue[0] <= t) {
      const at = queue.shift();
      const k = Math.round(g.phaseAt(at));
      const inputSlot = g.slotOf(k);
      const result = g.tap(at);
      if (result?.kind === 'off' && result.slot !== inputSlot) skippedPlants.push(at);
    }
    for (const e of g.advance(t)) {
      draft.see(e);
      log.push([e.type, e.slot, +(e.t ?? 0).toFixed(6), e.n, e.full]);
      if (e.type === 'round') { begun = e.t; before = [...g.state.land]; }
      if (e.type === 'round' || e.type === 'dead') row = [];
      if (e.type === 'clear') row.push([Math.round((e.t - AIR / 2 - begun) / SLOT), e.slot]);
      if (e.type === 'drop') {
        real.push(row);
        laps++;
        const len = Math.round((e.t - begun) / SLOT);
        grown.push({ from: e.from, bars: e.bars, land: [...g.state.land], len, offset, before });
        offset += Math.round((e.next - begun) / SLOT);
      }
    }
    const s = g.state;
    if (s.phase === 'done') return { g, rounds: draft.rounds(), grown, log, laps, real, skippedPlants };
    if (s.phase === 'dead') {
      if (t > s.deadAt + 0.6) { queue = []; g.retry(t + 4 * SLOT); }
      continue;
    }
    if (s.phase !== 'run') continue;
    if (s.t0 !== round) {
      round = s.t0;
      seen = new Set();
      plan = new Set();
      while (plan.size < Math.min(each, g.slots() - s.bars)) {
        const x = pick ? pick(r, g.slots()) : Math.floor(r() * g.slots());
        if ([...plan].filter((y) => y >> 3 === x >> 3).length < 7) plan.add(x);
        else if (pick) break;
      }
    }
    const k = Math.ceil(g.phaseAt(t));
    const wants = (q) => {
      const lap = Math.floor(q / g.slots()), slot = g.slotOf(q);
      if (again && lap === 1) return (slot * 7 + seed) % 5 === 0 && !g.state.pile[slot];
      return lap < (again ? 3 : 2) && plan.has(slot) && (again || !g.state.pile[slot]);
    };
    if (k < 0 || seen.has(k)) continue;
    if (g.duty(k) || (!s.plan && wants(k))) {
      seen.add(k);
      queue.push(g.slotTime(k) + bell() * sigma);
      queue.sort((x, y) => x - y);
    }
  }
  throw new Error('endless');
}

if (process.argv[1]?.endsWith('course.mjs')) {
  let falls = 0, longest = 0, shortest = 1e9, same = 0, crowded = 0, skipped = 0, twice = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const args = [seed, 1 + (seed % 7), [0, 0.02, 0.05][seed % 3], null, seed % 2 === 1];
    const run = play(createGame, ...args);
    const old = play(original, ...args);
    const plain = (x) => x.log.filter((e) => e[0] !== 'commit');
    const prior = plain(old), actual = plain(run);
    if (JSON.stringify(actual) === JSON.stringify(prior)) {
      assert.deepEqual(run.rounds, old.rounds);
      same++;
    } else {
      const changed = prior.findIndex((e, i) => JSON.stringify(e) !== JSON.stringify(actual[i]));
      if (run.skippedPlants[0] <= Math.min(prior[changed][2], actual[changed]?.[2] ?? Infinity)) skipped++;
      else {
        assert.deepEqual([prior[changed][0], prior[changed][4]], ['dead', true], 'the first difference is a blocked plant or a full-bar penalty');
        assert.equal(actual[changed][0], 'dead');
        assert.ok(actual[changed][2] > prior[changed][2], 'the full-bar penalty is delayed until actual contact');
        crowded++;
      }
    }
    falls += run.g.state.stats.falls;
    const raw = { rules: RULES, rounds: run.rounds };
    const course = openCourse(raw);
    assert.ok(course, 'every finished stage gives a course ' + seed);
    assert.equal(course.proven, false);
    assert.equal(openRecord(raw), null, 'a course alone is not a record');
    const map = layout(run.rounds);
    assert.deepEqual(map.land, run.g.state.land, 'the fixed planet is the finished planet');
    assert.equal(map.total, run.g.state.total);
    const savedMap = layout(run.rounds, 2);
    whole(run, savedMap);
    const savedTaps = savedMap.thorns.map(({ k }) => Math.round(k * SLOT * 1000));
    assert.ok(openRecord({ ...raw, rules: 2, taps: savedTaps })?.proven);
    assert.deepEqual(openDraft({ ...raw, rules: 2 }), course);
    const shortMap = layout(run.rounds, 3);
    const shortTaps = shortMap.thorns.map(({ k }) => Math.round(k * SLOT * 1000));
    assert.ok(openRecord({ ...raw, rules: 3, taps: shortTaps })?.proven);
    assert.deepEqual(openDraft({ ...raw, rules: 3 }), course);
    assert.equal(map.parts.filter((p) => p.rest && !p.final).length, 0);
    assert.deepEqual(map.thorns.map(({ slot, round }) => [slot, round]), savedMap.thorns.map(({ slot, round }) => [slot, round]));
    const seamSong = createSong(map);
    seamSong.begin(0);
    for (let i = 0; i < map.thorns.length; i++) {
      const thorn = map.thorns[i], next = map.thorns[i + 1];
      const source = savedMap.thorns[i], sourceNext = savedMap.thorns[i + 1];
      const p = map.point(thorn.k), original = savedMap.point(source.k);
      assert.equal(p.radius, original.radius);
      assert.ok(Math.abs(p.turn - original.turn - Math.round(p.turn - original.turn)) < 1e-8);
      assert.equal(thorn.k % 2, source.k % 2);
      assert.equal(Math.round(seamSong.where(thorn.k * SLOT).k), source.k - savedMap.parts[source.part].k);
      if (!next) break;
      if (thorn.round === next.round) {
        assert.equal(next.k - thorn.k, sourceNext.k - source.k);
      } else {
        const gap = next.k - thorn.k;
        const oldGap = shortMap.thorns[i + 1].k - shortMap.thorns[i].k;
        assert.ok(gap >= oldGap && gap % 2 === oldGap % 2);
        const turn = map.point(next.k).turn - p.turn;
        assert.ok(turn * map.parts[next.part].bars * BAR / gap <= 1.25 + 1e-8);
        for (let k = thorn.k; k <= next.k; k += 0.5) assert.equal(seamSong.where(k * SLOT).part, 'run');
        for (const k of [thorn.k, next.k]) {
          const before = map.point(k - 1e-6), after = map.point(k + 1e-6);
          assert.ok(Math.abs(before.turn - after.turn) < 1e-5 && Math.abs(before.radius - after.radius) < 1e-5);
        }
      }
    }
    if (map.parts.some((m) => !m.rest && new Set(m.own).size < m.own.length)) twice++;
    longest = Math.max(longest, map.end * SLOT);
    shortest = Math.min(shortest, map.end * SLOT);
    const good = map.thorns.map((x) => Math.round(x.k * SLOT * 1000));
    assert.ok(proven(run.rounds, good));
    const rec = openRecord({ ...raw, taps: good });
    assert.ok(rec.proven && Object.isFrozen(rec) && Object.isFrozen(rec.taps) && Object.isFrozen(rec.rounds[0]));
    const mid = good.length >> 1;
    const without = good.filter((_, i) => i !== mid);
    const empty = [...Array(map.end).keys()].find((k) => !map.at.has(k) && map.parts.some((m) => !m.rest && k >= m.k && k < m.k + m.len));
    assert.equal(proven(run.rounds, without), false, 'one missed thorn');
    assert.equal(proven(run.rounds, good.slice(0, -1)), false, 'the last thorn counts');
    if (empty !== undefined) assert.equal(proven(run.rounds, [...good, Math.round(empty * SLOT * 1000)].sort((p, q) => p - q)), false, 'a jump on empty ground');
    assert.equal(proven(run.rounds, good.map((x, i) => (i === mid ? x + 95 : x))), false, 'late');
    assert.equal(proven(run.rounds, good.map((x, i) => (i === mid ? x - 95 : x))), false, 'early');
    for (const off of [84, -84]) assert.ok(proven(run.rounds, good.map((x) => x + off)), 'inside the original window');
    const take = createTake(map);
    take.start(0);
    const every = [...Array(map.end).keys()].map((k) => Math.round(k * SLOT * 1000));
    if (map.thorns.length < map.parts.filter((m) => !m.rest).reduce((n, m) => n + m.len, 0)) assert.equal(proven(run.rounds, every), false, 'mashing');
    const stop = map.end;
    for (let t = -2, i = 0; t < stop * SLOT + 1; t += 0.007) {
      while (i < good.length && good[i] / 1000 <= t) take.tap(good[i++] / 1000);
      take.advance(t);
    }
    assert.equal(take.state.phase, 'done');
    assert.equal(take.advance(9e3).length, 0);
  }
  for (const x of [null, {}, { rules: RULES }, { rules: RULES, rounds: [] }, { rules: RULES, rounds: [[0, 1, 2, 3, 4, 5, 6]] }, { rules: RULES, rounds: [[0, 99]] }, { rules: RULES, rounds: [[3, 2]] }, { rules: 9, rounds: [[1]] }]) assert.equal(openCourse(x), null);
  const legacy = JSON.parse(readFileSync(new URL('./course.json', import.meta.url)));
  assert.equal(legacy.rules, 1);
  assert.ok(openRecord(legacy)?.proven, 'saved version 1 records still play on their own original course');
  for (const early of [0.1, 0.13, 0.145, 0.18, 0.22, 0.245, 0.26]) {
    const g = createGame();
    g.start(0);
    assert.equal(g.tap(g.slotTime(4)).kind, 'plant');
    const t = g.slotTime(12) - early;
    assert.deepEqual([...g.state.spikes.keys()], [4]);
    const tap = g.tap(t);
    assert.equal(tap.kind, 'off');
    assert.equal(tap.slot, 4);
    assert.deepEqual([...g.state.spikes.keys()], [4], 'an early jump does not plant in the previous slot');
    assert.equal(g.advance(g.slotTime(12) + AIR / 2 + 0.001).find((e) => e.type === 'dead').slot, 4);
  }
  {
    const g = createGame();
    g.start(0);
    assert.equal(g.tap(g.slotTime(4)).kind, 'plant');
    assert.equal(g.tap(g.slotTime(12) - 0.18).kind, 'off');
    assert.equal(g.tap(g.slotTime(12)).kind, 'clear');
    assert.equal(g.advance(g.slotTime(12) + AIR / 2 + 0.001).find((e) => e.type === 'clear').slot, 4);
  }
  {
    const g = createGame();
    g.start(0);
    for (let k = 0; k < BAR; k++) {
      assert.equal(g.tap(g.slotTime(k)).kind, 'plant');
      assert.equal(g.state.phase, 'run', 'planting never kills in the birth frame');
      assert.equal(g.duty(k), false);
    }
    assert.equal(g.duty(BAR), true, 'the first spike is dangerous on the return');
    const death = g.advance(g.slotTime(BAR) + AIR / 2 + 0.001).find((e) => e.type === 'dead');
    assert.equal(death.slot, 0);
    assert.equal(death.full, true, 'the original full-bar penalty is checked on contact');
  }
  {
    const g = createGame(), draft = createDraft();
    g.start(0);
    const real = [];
    let first = true, t = -1, got = [];
    while (g.state.phase !== 'done') {
      t += 0.01;
      for (const e of g.advance(t)) { draft.see(e); if (e.type === 'clear') got.push([0, e.slot]); if (e.type === 'drop') { real.push(got); got = []; first = false; } }
      const s = g.state, k = Math.ceil(g.phaseAt(t) - 0.5);
      if (s.phase === 'run' && !s.plan && k >= 0 && Math.abs(t - g.slotTime(k)) < 0.006 && (first ? [0, 4, 8, 9, 12, 16, 17, 24].includes(k) : g.duty(k) || k < 7)) g.tap(g.slotTime(k));
    }
    const map = layout(draft.rounds());
    assert.equal(g.state.stats.falls, 0);
    assert.deepEqual(map.thorns.map((x) => x.slot), real.flat().map((x) => x[1]), 'codex 13:43: the same spot twice in one round stays twice');
    assert.deepEqual(map.parts[0].own, [0, 4, 1, 0]);
    assert.deepEqual(map.land, g.state.land);
    console.log('codex case', g.state.total, 'points', real.flat().length, 'cleared,', map.thorns.length, 'in the course');
  }
  assert.ok(twice > 10, 'sample has repeated spots ' + twice);
  assert.equal(same + crowded + skipped, 300, 'growth timing only changes after a blocked plant or a full-bar penalty');
  console.log(`COURSE_PASS 300 stages, ${falls} falls while growing, planet ${SPAN} slots, goal ${GOAL}, course ${shortest.toFixed(0)}~${longest.toFixed(0)} s, original timing ${same}/300, delayed full-bar penalty ${crowded}/300, blocked early plant ${skipped}/300, stages with a spot used twice ${twice}`);
}
