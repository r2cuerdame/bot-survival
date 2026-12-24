import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGame, SLOT, GOAL } from '../js/core.js';
import { createGame as original } from '../../one-lap-grow/js/core.js';
import { createDraft, createTake, layout, openCourse, openRecord, proven, RULES, SPAN } from '../js/record/course.js';

assert.ok(readFileSync(new URL('../js/music.js', import.meta.url)).equals(readFileSync(new URL('../../one-lap-grow/js/music.js', import.meta.url))), 'music.js is the approved file');

export function play(make, seed, each, sigma, pick = null) {
  let a = seed * 7919 + 1;
  const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const bell = () => (r() + r() + r() + r() - 2) * 1.73;
  const g = make();
  const draft = createDraft();
  const grown = [];
  const log = [];
  let laps = 0;
  g.start(0);
  let t = -8 * SLOT, round = null, plan = new Set(), seen = new Set(), queue = [];
  for (let n = 0; n < 400000; n++) {
    t += 0.012;
    while (queue.length && queue[0] <= t) g.tap(queue.shift());
    for (const e of g.advance(t)) {
      draft.see(e);
      log.push([e.type, e.slot, +(e.t ?? 0).toFixed(6), e.n]);
      if (e.type === 'drop') {
        laps++;
        grown.push({ from: e.from, bars: e.bars, land: [...g.state.land] });
      }
    }
    const s = g.state;
    if (s.phase === 'done') return { g, rounds: draft.rounds(), grown, log, laps };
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
    if (k < 0 || seen.has(k)) continue;
    if (g.duty(k) || (k < g.slots() * 2 && plan.has(g.slotOf(k)) && !s.plan && !g.state.pile[g.slotOf(k)])) {
      seen.add(k);
      queue.push(g.slotTime(k) + bell() * sigma);
      queue.sort((x, y) => x - y);
    }
  }
  throw new Error('endless');
}

if (process.argv[1].endsWith('course.mjs')) {
  let falls = 0, longest = 0, shortest = 1e9, same = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const args = [seed, 1 + (seed % 7), [0, 0.02, 0.05][seed % 3]];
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
    assert.equal(map.thorns.length, run.rounds.reduce((n, r) => n + new Set(r).size, 0), 'whole course, nothing dropped');
    for (const x of map.thorns) assert.ok(map.land[map.spot(x.k)] > 0, 'each thorn stands on the soil it made');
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
  for (const x of [null, {}, { rules: RULES }, { rules: RULES, rounds: [] }, { rules: RULES, rounds: [[0, 1, 2, 3, 4, 5, 6]] }, { rules: RULES, rounds: [[0, 99]] }, { rules: 9, rounds: [[1]] }]) assert.equal(openCourse(x), null);
  assert.equal(same, 300, 'same jumps give the same stage as the original build');
  console.log(`COURSE_PASS 300 stages, ${falls} falls while growing, planet ${SPAN} slots, goal ${GOAL}, course ${shortest.toFixed(0)}~${longest.toFixed(0)} s, original rules ${same}/300`);
}
