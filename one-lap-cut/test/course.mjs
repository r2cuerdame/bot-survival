import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AIR, createGame, SLOT, GOAL } from '../js/core.js';
import { createGame as original } from '../../one-lap-grow/js/core.js';
import { createDraft, createTake, layout, openCourse, openRecord, proven, RULES, SPAN } from '../js/record/course.js';

for (const f of ['music', 'view']) assert.ok(readFileSync(new URL(`../js/${f}.js`, import.meta.url)).equals(readFileSync(new URL(`../../one-lap-grow/js/${f}.js`, import.meta.url))), f + '.js is the original file');

function whole(run, map) {
  const jumped = run.real.flat();
  assert.equal(map.thorns.length, jumped.length, 'every cleared thorn is in the course');
  assert.deepEqual(map.thorns.map((x) => x.slot), jumped.map((x) => x[1]), 'in the same order, on the same spots');
  run.real.forEach((row, i) => {
    const mine = map.thorns.filter((x) => x.round === i);
    mine.forEach((x, j) => j && assert.equal(x.k - mine[j - 1].k, row[j][0] - row[j - 1][0], 'same gaps'));
  });
  for (const x of map.thorns) {
    assert.ok(map.land[map.spot(x.k)] > 0, 'each thorn stands on the soil it made');
    assert.equal(map.spot(x.k) % (map.parts[x.part].bars * 8), x.slot, 'on its own spot');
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
  let row = [], begun = 0;
  let laps = 0;
  g.start(0);
  let t = -8 * SLOT, round = null, plan = new Set(), seen = new Set(), queue = [];
  for (let n = 0; n < 400000; n++) {
    t += 0.012;
    while (queue.length && queue[0] <= t) g.tap(queue.shift());
    for (const e of g.advance(t)) {
      draft.see(e);
      log.push([e.type, e.slot, +(e.t ?? 0).toFixed(6), e.n]);
      if (e.type === 'round') begun = e.t;
      if (e.type === 'round' || e.type === 'dead') row = [];
      if (e.type === 'clear') row.push([Math.round((e.t - AIR / 2 - begun) / SLOT), e.slot]);
      if (e.type === 'drop') {
        real.push(row);
        laps++;
        grown.push({ from: e.from, bars: e.bars, land: [...g.state.land] });
      }
    }
    const s = g.state;
    if (s.phase === 'done') return { g, rounds: draft.rounds(), grown, log, laps, real };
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
  let falls = 0, longest = 0, shortest = 1e9, same = 0, twice = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const args = [seed, 1 + (seed % 7), [0, 0.02, 0.05][seed % 3], null, seed % 2 === 1];
    const run = play(createGame, ...args);
    const old = play(original, ...args);
    const plain = (x) => JSON.stringify(x.log.filter((e) => e[0] !== 'commit'));
    if (plain(run) === plain(old) && JSON.stringify(run.rounds) === JSON.stringify(old.rounds)) same++;
    falls += run.g.state.stats.falls;
    const raw = { rules: RULES, rounds: run.rounds };
    const course = openCourse(raw);
    assert.ok(course, 'every finished stage gives a course ' + seed);
    assert.equal(course.proven, false);
    assert.equal(openRecord(raw), null, 'a course alone is not a record');
    const map = layout(run.rounds);
    assert.deepEqual(map.land, run.g.state.land, 'the fixed planet is the finished planet');
    assert.equal(map.total, run.g.state.total);
    whole(run, map);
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
  assert.equal(same, 300, 'same jumps give the same stage as the original build');
  console.log(`COURSE_PASS 300 stages, ${falls} falls while growing, planet ${SPAN} slots, goal ${GOAL}, course ${shortest.toFixed(0)}~${longest.toFixed(0)} s, original rules ${same}/300, stages with a spot used twice ${twice}`);
}
