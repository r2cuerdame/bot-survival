import { SLOT, AIR, REACH } from '../js/core.js';
import { slopes, heightAt, OFF, JUMP, SLOPE, LAYER } from '../js/draw.js';

let bad = 0;
const ok = (c, m) => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', m);
};
const jump = (t) => (t < 0 || t > AIR ? 0 : (4 * t * (AIR - t)) / AIR / AIR);
const TIP = 28.2;
const HALF = 12 / 72;
const tip = (x) => TIP * (1 - Math.abs(x) / HALF);
let a = 99;
const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
const worlds = [new Array(8).fill(0), [3, 0, 0, 0, 0, 0, 0, 0], [3, 3, 3, 3, 3, 3, 3, 3]];
for (let i = 0; i < 400; i++) worlds.push(Array.from({ length: [8, 16, 32][i % 3] }, () => Math.floor(r() * 6)));
const top = [];
const body = [];
let step = 0;
for (const w of worlds) {
  const h = slopes(w);
  h.forEach((x, i) => (step = Math.max(step, Math.abs(x - h[(i + 1) % h.length]))));
  for (let s = 0; s < w.length; s++) for (const err of [0, REACH, -REACH]) {
    const base = heightAt(h, s + OFF);
    const foot = (x) => heightAt(h, s + OFF + x) + jump(AIR / 2 - err + x * SLOT) * JUMP;
    top.push([err, foot(0) - base - TIP]);
    let low = 99;
    for (let x = -HALF; x <= HALF; x += HALF / 10) low = Math.min(low, foot(x) - base - tip(x));
    body.push([err, low]);
  }
}
for (const err of [0, REACH, -REACH]) {
  const x = top.filter((q) => q[0] === err).map((q) => q[1]);
  const y = body.filter((q) => q[0] === err).map((q) => q[1]);
  ok(Math.max(...x) - Math.min(...x) < 1e-9, `tap ${Math.round(err * 1000)} ms: foot over thorn tip ${x[0].toFixed(1)} in every terrain, whole thorn ${Math.min(...y).toFixed(1)} to ${Math.max(...y).toFixed(1)}`);
}
ok(step <= SLOPE + 1e-9, `neighbour step ${step.toFixed(1)} <= ${SLOPE.toFixed(1)} (15% of jump ${JUMP}), tallest ${LAYER * 3}`);
console.log(bad ? `FAIR_FAIL ${bad}` : 'FAIR_PASS');
process.exit(bad ? 1 : 0);
