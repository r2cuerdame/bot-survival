export const LAMP = { y: 0.2, x: 1.7, near: 2.95, far: 4.7 };
export const WALL = 2.1;
export const STEP = 0.13;
const FEEL = 0.05;
const SPEED = 0.8;

export function envelope(shape) {
  const lo = Math.min(...shape.map((p) => p[0]));
  const hi = Math.max(...shape.map((p) => p[0]));
  const exact = (u) => {
    if (u < lo || u > hi) return -Infinity;
    let best = -Infinity;
    for (let i = 0; i < shape.length; i++) {
      const [ax, ay] = shape[i];
      const [bx, by] = shape[(i + 1) % shape.length];
      if (u < Math.min(ax, bx) || u > Math.max(ax, bx)) continue;
      best = Math.max(best, ax === bx ? Math.max(ay, by) : ay + (by - ay) * (u - ax) / (bx - ax));
    }
    return best;
  };
  const n = Math.round((hi - lo) / 0.002);
  const cell = (hi - lo) / n;
  const table = Float64Array.from({ length: n + 1 }, (_, i) => exact(Math.min(hi, lo + i * cell)));
  const top = (u) => {
    if (u < lo || u > hi) return -Infinity;
    const f = (u - lo) / cell;
    const i = Math.min(n - 1, Math.floor(f));
    const p = table[i];
    const q = table[i + 1];
    return Math.abs(q - p) < 0.03 ? p + (q - p) * (f - i) : f - i < 0.5 ? p : q;
  };
  return { lo, hi, top };
}

export function createSim(stage) {
  const toys = stage.toys.map((t) => ({ ...t, env: envelope(t.shape) }));
  const surfaces = [
    { fixed: true, x0: -WALL - 1, x1: WALL + 1, y: 0 },
    ...stage.shelves.map((s) => ({ fixed: true, ...s })),
    ...toys.map((toy) => ({ toy })),
  ];
  const s = {
    lx: stage.lamp[0], lz: stage.lamp[1],
    x: stage.start, y: 0, on: 0, vy: 0, dir: 1, walking: false, edge: 0,
    goal: 0, done: false, time: 0, events: [],
  };

  const mag = (toy, lz) => lz / (lz - toy.z);
  const castX = (toy, u, lx, lz) => lx + (toy.x + u - lx) * mag(toy, lz);
  const castU = (toy, x, lx, lz) => lx + (x - lx) / mag(toy, lz) - toy.x;
  const castY = (toy, h, lz) => LAMP.y + (h - LAMP.y) * mag(toy, lz);
  const topAt = (i, x, lx, lz) => {
    const f = surfaces[i];
    if (f.fixed) return x >= f.x0 && x <= f.x1 ? f.y : -Infinity;
    const h = f.toy.env.top(castU(f.toy, x, lx, lz));
    if (h === -Infinity) return h;
    const y = castY(f.toy, h, lz);
    return y > 0 ? y : -Infinity;
  };

  const shift = (lx, lz) => {
    const { x: x0, y: y0, lx: lx0, lz: lz0 } = s;
    const f = surfaces[s.on];
    let x = x0;
    let y = y0;
    if (s.on >= 0 && !f.fixed) {
      const u = castU(f.toy, x0, lx0, lz0);
      x = Math.max(-WALL, Math.min(WALL, castX(f.toy, u, lx, lz)));
      const t = topAt(s.on, x, lx, lz);
      const was = castY(f.toy, f.toy.env.top(u), lz);
      if (t === -Infinity || Math.abs(t - was) > STEP) { s.on = -1; s.vy = 0; y = was; } else y = t;
    }
    for (let i = 0; i < surfaces.length; i++) {
      if (i === s.on) continue;
      const a = topAt(i, x0, lx0, lz0);
      const b = topAt(i, x, lx, lz);
      const from = a === -Infinity ? -Infinity : a;
      if (from <= y0 + 1e-6 && b > y + 1e-6 && b - y <= STEP) { y = b; s.on = i; s.vy = 0; }
    }
    s.x = x; s.y = y; s.lx = lx; s.lz = lz;
  };

  const footing = (x, y) => {
    let best = null;
    for (let i = 0; i < surfaces.length; i++) {
      const t = topAt(i, x, s.lx, s.lz);
      if (Math.abs(t - y) <= STEP && (!best || t > best[1])) best = [i, t];
    }
    return best;
  };

  const walk = (dt) => {
    s.walking = false;
    s.edge = 0;
    if (s.on < 0) {
      s.vy = Math.max(-2.6, s.vy - 6 * dt);
      const y = s.y + s.vy * dt;
      let hit = null;
      for (let i = 0; i < surfaces.length; i++) {
        const t = topAt(i, s.x, s.lx, s.lz);
        if (t <= s.y + 1e-6 && t >= y && (!hit || t > hit[1])) hit = [i, t];
      }
      if (hit) { s.on = hit[0]; s.y = hit[1]; s.vy = 0; s.events.push('land'); } else s.y = y;
      return;
    }
    const g = stage.goals[s.goal];
    const to = s.on === 0 ? Math.min(g.x, stage.fence ?? WALL) : g.x;
    const d = to - s.x;
    if (Math.abs(d) < 0.03) { if (to !== g.x) s.edge = 1; return; }
    s.dir = Math.sign(d);
    const ahead = footing(s.x + s.dir * FEEL, s.y);
    const nx = s.x + s.dir * Math.min(Math.abs(d), SPEED * dt);
    const here = footing(nx, s.y);
    if (!ahead || !here || Math.abs(nx) > WALL) { s.edge = s.dir; return; }
    s.x = nx; s.on = here[0]; s.y = here[1]; s.walking = true;
  };

  const step = (dt, tx = s.lx, tz = s.lz) => {
    if (s.done) return;
    tx = Math.max(-LAMP.x, Math.min(LAMP.x, tx));
    tz = Math.max(LAMP.near, Math.min(LAMP.far, tz));
    const ax = s.lx;
    const az = s.lz;
    const n = Math.max(1, Math.ceil(Math.hypot(tx - ax, tz - az) / 0.008));
    for (let i = 1; i <= n; i++) shift(ax + (tx - ax) * i / n, az + (tz - az) * i / n);
    const m = Math.max(1, Math.ceil(dt / 0.017));
    for (let i = 0; i < m; i++) walk(dt / m);
    s.time += dt;
    const g = stage.goals[s.goal];
    if (Math.abs(g.x - s.x) < 0.24 && g.y - s.y < 0.5 && g.y - s.y > -0.25) {
      s.events.push(g.moon ? 'moon' : 'star');
      if (s.goal === stage.goals.length - 1) s.done = true; else s.goal++;
    }
  };

  return { s, step, stage, toys, topAt, castX, castY, save: () => ({ ...s, events: [] }), load: (o) => Object.assign(s, o, { events: [] }) };
}
