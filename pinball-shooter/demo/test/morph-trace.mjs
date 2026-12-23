import { step, setInput } from '../js/physics.js';
import { createMorph, foes, foeWay, foeAt, cull } from '../js/morph-sim.js';
import { STEP } from '../js/table.js';

const LIMIT = 6, EVERY = 6;
const shots = [];
for (const side of ['L', 'R']) for (let i = 0; i < 24; i++) for (const drop of [70, 130]) shots.push({ kind: 'flip', side, along: 0.3 + (i / 23) * 0.68, drop });
for (let i = 0; i < 12; i++) shots.push({ kind: 'plunge', pull: 0.2 + (i / 11) * 0.8 });

function shoot(shape, shot) {
  const sim = createMorph({ shape }), b = sim.ball, trail = [], hits = [];
  sim.morph.onFoe = (s, t, jn) => hits.push({ id: t.id, way: foeWay(t).map((v) => +v.toFixed(2)), jn: Math.round(jn) });
  let up = false, start = 0, back = null, top = 960;
  if (shot.kind === 'flip') {
    const s = shot.side === 'L' ? 1 : -1, px = shot.side === 'L' ? 168 : 372;
    const x = px + s * 84 * shot.along * Math.cos(0.46), y = 852 + 84 * shot.along * Math.sin(0.46);
    Object.assign(b, { x, y: y - 20 - shot.drop, vx: 0, vy: 0, mode: 'field' });
    while (sim.t < Math.sqrt((2 * shot.drop) / 1100) - 0.012) step(sim);
    setInput(sim, shot.side, true);
    start = sim.t;
  } else {
    setInput(sim, 'P', true);
    while (sim.t < shot.pull) step(sim);
    setInput(sim, 'P', false);
    start = sim.t;
  }
  for (let i = 0; sim.t < start + LIMIT; i++) {
    step(sim);
    if (shot.kind === 'flip' && sim.t > start + 0.16) setInput(sim, shot.side, false);
    if (b.mode === 'field') {
      if (i % EVERY === 0) trail.push([Math.round(b.x), Math.round(b.y)]);
      top = Math.min(top, b.y);
      if (b.y < 700) up = true;
      if (up && b.y > 800 && b.vy > 0) { back = +(sim.t - start).toFixed(2); break; }
    }
    if (sim.ball.mode === 'drained') break;
  }
  return { shot, trail, hits, back, top: Math.round(top) };
}

const out = {};
for (const shape of ['A', 'B']) {
  const sim = createMorph({ shape });
  cull(sim);
  out[shape] = {
    runs: shots.map((s) => shoot(shape, s)),
    pieces: sim.morph.parts.map((p) => ({ piece: p.piece, id: p.id, polys: p.bodyT.map((t) => t.poly) })),
    foes: foes(sim).map((t) => ({ id: t.id, poly: t.poly, at: foeAt(t), way: foeWay(t) })),
    walls: sim.set.segments.map((s) => [s.ax, s.ay, s.bx, s.by]),
  };
}
console.log(JSON.stringify(out));
