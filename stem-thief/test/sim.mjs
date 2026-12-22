import assert from 'node:assert';
import { CYCLE, STEMS, Sim, coverAt, windowsFor } from '../js/core.js';
import { makeBot } from './bot.mjs';

const loud = (present) => windowsFor(present).reduce((a, [s, e]) => a + e - s, 0);
const all = { drums: true, bass: true, lead: true };
const without = Object.fromEntries(STEMS.map((s) => [s, loud({ ...all, [s]: false })]));
console.log('loud beats of', CYCLE, 'all', loud(all), 'without', without, 'none', loud({}));
assert(without.drums < without.bass && without.drums < without.lead);
assert(loud({}) > 0);
assert(coverAt(all, 7.5).loud === false && coverAt(all, 0.1).loud === true);

function run(order, style, skip = 0) {
  const sim = new Sim();
  const bot = makeBot(order, style);
  let quiet = 0;
  let masked = 0;
  for (let i = 0; i < skip * 30; i += 1) sim.step(1 / 30, { x: 0, y: 0 });
  while (sim.state === 'play' && sim.time < 240) {
    sim.step(1 / 30, bot(sim));
    for (const e of sim.take()) if (e.type === 'step') e.masked ? (masked += 1) : (quiet += 1);
  }
  return { state: sim.state, t: +sim.time.toFixed(1), stolen: sim.stolen.length, heard: sim.heardCount, quiet, masked };
}

const orders = [['lead', 'bass', 'drums'], ['bass', 'lead', 'drums'], ['drums', 'bass', 'lead'], ['drums'], ['bass'], ['lead']];
const score = {};
const strikes = {};
for (const style of ['rush', 'music', 'deaf', 'careful']) {
  for (const order of orders) {
    const res = [0, 1.3, 2.6, 4.1, 5.7].map((s) => run(order, style, s));
    score[style] = (score[style] || 0) + res.filter((r) => r.state === 'escaped').length;
    strikes[style] = (strikes[style] || 0) + res.reduce((a, r) => a + r.heard, 0);
    console.log(style.padEnd(8), order.join('>').padEnd(16), res.map((r) => `${r.state}/${r.stolen}/${r.t}s/h${r.heard}`).join('  '));
    if (style === 'careful') assert(res.some((r) => r.state === 'escaped' && r.stolen === order.length), order.join());
  }
}
console.log('escapes of', orders.length * 5, score, 'strikes', strikes);
assert(score.rush < score.careful / 2 && score.music < score.careful / 2 && score.deaf < score.careful && strikes.deaf > strikes.careful * 2);
console.log('SIM_PASS');
