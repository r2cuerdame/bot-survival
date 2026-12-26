import { Game, STEP, W, TOP, BOT, rng } from '../js/core.js';
const N = +(process.argv[2] || 60), only = process.argv[3]?.split(',');
const near = (g) => { let b = null, d = 99; for (const e of g.foes()) { const q = Math.hypot(e.x - g.hero.x, e.y - g.hero.y); if (q < d && !e.stuck) { d = q; b = e; } } return [b, d]; };
const circle = (o) => (g, s, dt, r) => {
  if (!g.held) { s.off = (s.off || 0) + dt; if (s.off < (o.gap || 0.05)) return; s.off = 0; g.press(); s.spin = 0; }
  s.spin = (s.spin || 0) + dt; s.w = (s.w || 0) + dt * (o.w || 9);
  const h = g.hero, R = o.R || 0.55;
  s.cx ??= h.x; s.cy ??= h.y;
  let vx = 0, vy = 0;
  if (o.chase || o.dodge) {
    s.think = (s.think || 0) - dt;
    if (s.think <= 0) {
      s.think = o.lag || 0.15; s.vx = s.vy = 0;
      const [e, d] = near(g);
      const keep = o.keep || 1.9;
      if (e) { const q = (d - keep) * 1.6 / (d || 1); s.vx = (e.x - s.cx) * q; s.vy = (e.y - s.cy) * q; }
      if (o.dodge) {
        for (const m of g.slams) { const dx = s.cx - m.x, dy = s.cy - m.y, l = Math.hypot(dx, dy) || 1; if (l < m.r + 0.9) { s.vx += dx / l * 9; s.vy += dy / l * 9; } }
        for (const e of g.foes()) if (e.st === 'aim' || e.st === 'charge') { const nx = -Math.sin(e.a), ny = Math.cos(e.a), q = (s.cx - e.x) * nx + (s.cy - e.y) * ny; if (Math.abs(q) < e.r + 1.2) { const sg = q >= 0 ? 1 : -1; s.vx += nx * sg * 9; s.vy += ny * sg * 9; } }
        for (const m of g.shots) if (!m.mine) { const dx = s.cx - m.x, dy = s.cy - m.y, l = Math.hypot(dx, dy); if (l < 1.8) { s.vx += -m.vy * 1.2; s.vy += m.vx * 1.2; } }
        for (const u of g.soups) { s.vx += (u.x - s.cx) * 2; s.vy += (u.y - s.cy) * 2; }
      }
      if (o.dodge) for (const e of g.enemies) { if (e.stuck) continue; const dx = s.cx - e.x, dy = s.cy - e.y, l = Math.hypot(dx, dy) || 1; if (l < 1.25 || e.k === 'bomb' && l < 1.9) { s.vx += dx / l * 6; s.vy += dy / l * 6; } }
      if (o.dodge && g.boss) { const e = g.boss, dx = s.cx - e.x, dy = s.cy - e.y, l = Math.hypot(dx, dy) || 1; if (l < e.r + 1.5) { s.vx += dx / l * 8; s.vy += dy / l * 8; } }
      s.vx -= s.cx * 0.3; s.vy -= (s.cy - 1) * 0.3;
      const m = Math.hypot(s.vx, s.vy), c = o.speed || 5; if (m > c) { s.vx *= c / m; s.vy *= c / m; }
    }
    vx = s.vx; vy = s.vy;
  }
  s.cx = Math.max(-W + 1, Math.min(W - 1, s.cx + vx * dt)); s.cy = Math.max(TOP + 1.5, Math.min(BOT - 1.2, s.cy + vy * dt));
  const tx = s.cx + Math.cos(s.w) * R, ty = s.cy + Math.sin(s.w) * R;
  g.move(tx - h.tx, ty - h.ty);
  if (o.throwAt && s.spin > o.throwAt && g.power > 14 && g.bell.mode === 'swing') {
    const a = Math.atan2(g.bell.vy, g.bell.vx);
    for (const e of g.foes()) { const q = Math.atan2(e.y - g.bell.y, e.x - g.bell.x) - a; if (Math.cos(q) > 0.93 && Math.hypot(e.x - h.x, e.y - h.y) > (o.far || 2.4)) { g.release(); break; } }
  }
};
const BOTS = {
  still: () => {},
  hold: (g) => { if (!g.held) g.press(); },
  spinHere: circle({}),
  shake: (g, s, dt) => { if (!g.held) g.press(); s.t = (s.t || 0) + dt; const x = Math.sin(s.t * 9) * 1.1, y = 1.5 + Math.sin(s.t * 1.3) * 2; g.move(x - g.hero.tx, y - g.hero.ty); },
  spinChase: circle({ chase: true }),
  spinDodge: circle({ chase: true, dodge: true }),
  mashThrow: (g, s, dt, r) => { s.t = (s.t || 0) + dt; if (s.t > 0.45) { s.t = 0; if (g.held) g.release(); else { g.press(); s.a = r() * 7; } } if (g.held) { s.a += dt * 11; g.move(Math.cos(s.a) * dt * 7, Math.sin(s.a) * dt * 7); } },
  novice: circle({ chase: true, dodge: true, lag: 0.4, speed: 3, w: 6.5, throwAt: 1.6, gap: 0.6 }),
  smart: circle({ chase: true, dodge: true, lag: 0.12, speed: 7, throwAt: 0.35, gap: 0.42, keep: 2.2 }),
};
for (const [name, bot] of Object.entries(BOTS)) {
  if (only && !only.includes(name)) continue;
  let won = 0, acts = [0, 0, 0], cnt = 0, t = 0, ch = 0, sc = 0, bad = 0, wt = []; const picks = {}, by = {};
  for (let i = 0; i < N; i++) {
    const g = new Game(100 + i * 37), s = {}, r = rng(i * 91 + 7);
    while (g.state !== 'over' && g.state !== 'won' && g.time < 600) {
      if (g.state === 'pick') { const k = g.offer[r() * g.offer.length | 0]; g.pick(k); picks[k] = (picks[k] || 0) + 1; s.cx = g.hero.x; s.cy = g.hero.y; continue; }
      bot(g, s, STEP, r); g.step(); for (const e of g.events) if (e.k === 'ouch') by[e.by + (g.boss ? '*' : '')] = (by[e.by + (g.boss ? '*' : '')] || 0) + 1; g.events.length = 0;
      if (!Number.isFinite(g.bell.x + g.hero.x)) { bad++; break; }
    }
    if (g.state === 'won') { won++; wt.push(g.time); } cnt += g.count; t += g.time; ch += g.bestChain; sc += g.score;
    for (let a = 0; a < 3; a++) if (g.act >= a + 1 || g.state === 'won') acts[a]++;
  }
  console.log(name.padEnd(10), 'won', (won / N * 100).toFixed(0) + '%', 'acts', acts.map((a) => (a / N * 100).toFixed(0)).join('/'), 'toll', (cnt / N).toFixed(1), 'time', (t / N).toFixed(0), 'chain', (ch / N).toFixed(1), 'score', (sc / N / 1000).toFixed(0) + 'k', bad ? 'BAD ' + bad : '', wt.length ? 'winT ' + (wt.reduce((a, b) => a + b, 0) / wt.length).toFixed(0) : '', JSON.stringify(by));
}
