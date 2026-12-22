const [low, high, aim, usual] = (process.env.NOISE || '0.1,0.4,10,0.25').split(',').map(Number);
export const NOISE = { react: [low, high], aim, keep: 0.5, usual };
const DT = 1 / 30;

function stream(seed, part) {
  let a = Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(part + 1, 0x85ebca6b);
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 4; i += 1) next();
  return next;
}

export const streams = (seed) => ({ guards: stream(seed, 0), react: stream(seed, 1), aim: stream(seed, 2) });

export function lap(level, route) {
  return route.flatMap((to, leg) => {
    const from = route[(leg + route.length - 1) % route.length];
    const path = level.findPath(...from, ...to);
    return path.slice(1).map((next, i) => ({ leg, from: path[i], path: path.slice(i + 1) }));
  });
}

export function placeGuards(sim, random) {
  for (const g of sim.guards) {
    if (g.mode !== 'patrol' || g.route.length < 2) continue;
    const cells = lap(sim.level, g.route);
    const at = random() * cells.length;
    const { leg, from, path } = cells[Math.floor(at)];
    const [dx, dz] = [path[0][0] - from[0], path[0][1] - from[1]];
    g.leg = leg;
    g.path = path.map((q) => q.slice());
    g.x = from[0] + dx * (at % 1);
    g.z = from[1] + dz * (at % 1);
    g.angle = Math.atan2(dx, dz);
  }
}

export const reaction = (random) => () => NOISE.react[0] + random() * (NOISE.react[1] - NOISE.react[0]);

export function shakyAim(random) {
  const every = Math.round(NOISE.keep / DT);
  let tick = 0;
  let off = 0;
  return (input) => {
    if (tick % every === 0) off = ((random() * 2 - 1) * NOISE.aim * Math.PI) / 180;
    tick += 1;
    const [c, s] = [Math.cos(off), Math.sin(off)];
    return { ...input, x: input.x * c - input.y * s, y: input.x * s + input.y * c };
  };
}
