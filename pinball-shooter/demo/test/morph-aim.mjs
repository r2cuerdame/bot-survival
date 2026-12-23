import { step, setInput } from '../js/physics.js';
import { createMorph, foeAt, foeWay } from '../js/morph-sim.js';
import { FLIPPER } from '../js/table.js';
import { RULE, WAVES } from '../js/morph-game.js';

const STEP_MS = 10, SPEEDS = [40, 160, 280, 400];

function shot(shape, side, speed, wait) {
  const sim = createMorph({ shape }), b = sim.ball, s = side === 'L' ? 1 : -1, p = FLIPPER[side], c = Math.cos(0.46), n = Math.sin(0.46);
  const foes = sim.targets.filter((t) => t.foe);
  let hit = null, up = false;
  const take = (id) => { hit ??= id; };
  sim.morph.onFoe = (q, t) => take(t.id);
  for (const part of sim.morph.parts) for (const t of part.bodyT) t.onHit = () => {
    const near = foes.filter((f) => f.part === part).find((f) => { const [x, y] = foeAt(f), [nx, ny] = foeWay(f), dx = b.x - x, dy = b.y - y; return dx * nx + dy * ny > -RULE.near && Math.abs(dx * ny - dy * nx) < RULE.near; });
    take(near ? near.id : `${part.id}`);
  };
  Object.assign(b, { x: p.x + s * (12 * c + 20 * n), y: p.y + 12 * n - 20 * c, vx: s * speed * c, vy: speed * n, mode: 'field' });
  while (sim.t < wait) step(sim);
  const along = ((b.x - p.x) * s * c + (b.y - p.y) * n) / FLIPPER.len;
  if (along > 1.08 || b.y > 930) return null;
  setInput(sim, side, true);
  const t0 = sim.t;
  while (sim.t < t0 + 3 && !hit && b.mode === 'field') {
    step(sim);
    if (sim.t > t0 + 0.16) setInput(sim, side, false);
    if (b.y < 700) up = true;
    if (up && b.y > 800) break;
  }
  return hit || 'none';
}

const rows = {}, turned = { same: 0, all: 0, live: 0 };
const inB = new Set(WAVES.filter((w) => w.shape === 'B').flatMap((w) => w.foes));
for (const side of ['L', 'R']) for (const v of SPEEDS) for (let ms = 0; ms <= 700; ms += STEP_MS) {
  const a = shot('A', side, v, ms / 1000);
  if (!a) break;
  const b = shot('B', side, v, ms / 1000);
  for (const [shape, id] of [['A', a], ['B', b]]) (rows[id] ??= { A: 0, B: 0 })[shape] += STEP_MS;
  if (/\d/.test(a)) { turned.all++; if (a === b) { turned.same++; if (inB.has(b)) turned.live++; } }
}
console.table(Object.fromEntries(Object.entries(rows).sort()));
console.log(JSON.stringify(turned));
