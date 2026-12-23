import { step, setInput } from '../js/physics.js';
import { createMorph, foeAt, foeWay } from '../js/morph-sim.js';
import { FLIPPER } from '../js/table.js';
import { RULE } from '../js/morph-game.js';

const out = {}, first = {};
for (const shape of ['A', 'B']) for (const v of [40, 160, 280, 400]) for (let ms = 0; ms <= 700; ms += 10) {
  const sim = createMorph({ shape }), b = sim.ball, p = FLIPPER.L, c = Math.cos(0.46), n = Math.sin(0.46);
  Object.assign(b, { x: p.x + 12 * c + 20 * n, y: p.y + 12 * n - 20 * c, vx: v * c, vy: v * n, mode: 'field' });
  while (sim.t < ms / 1000) step(sim);
  const along = ((b.x - p.x) * c + (b.y - p.y) * n) / FLIPPER.len;
  if (along > 1.08 || b.y > 930) break;
  const seen = new Set(), foes = sim.targets.filter((t) => t.foe);
  let lead = null;
  const take = (id, foe) => { lead ??= id; if (foe) seen.add(id); };
  sim.morph.onFoe = (s, t) => take(t.id, true);
  for (const part of sim.morph.parts) for (const t of part.bodyT) t.onHit = () => {
    const near = foes.find((f) => { const [x, y] = foeAt(f), [nx, ny] = foeWay(f), dx = b.x - x, dy = b.y - y; return f.part === part && dx * nx + dy * ny > -RULE.near && Math.abs(dx * ny - dy * nx) < RULE.near; });
    take(near ? near.id : part.id, !!near);
  };
  setInput(sim, 'L', true);
  const t0 = sim.t; let up = false;
  while (sim.t < t0 + 5 && b.mode === 'field') { step(sim); if (sim.t > t0 + 0.16) setInput(sim, 'L', false); if (b.y < 700) up = true; if (up && b.y > 800) break; }
  const k = `${shape} ${(Math.floor(along * 10) / 10).toFixed(1)}`, o = (out[k] ??= { n: 0, foes: 0, zero: 0 });
  o.n++; o.foes += seen.size; if (!seen.size) o.zero++;
  const f = (first[k] ??= {}); f[lead ?? 'none'] = (f[lead ?? 'none'] || 0) + 1;
}
for (const k of Object.keys(out).sort((a, b) => a.slice(2) - b.slice(2) || (a < b ? -1 : 1))) console.log(k, 'shots', out[k].n, 'foes/shot', (out[k].foes / out[k].n).toFixed(2), 'empty', out[k].zero, JSON.stringify(first[k]));
