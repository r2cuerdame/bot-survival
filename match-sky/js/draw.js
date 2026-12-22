import { COLS, ROWS } from './core.js';
import { makeItems } from './items.js';
import { SIDES, makeVillage, makeSky, makeCloud, kid } from './world.js';

const W = 390;
const GROUND = 30;
const INK = '#3a2036';

export function createStage(canvas) {
  const g = canvas.getContext('2d', { alpha: false });
  const S = { W, H: 844, cell: 48, mid: 422, left: 27, dpr: 2, scale: 1 };
  let art = null;
  const seen = new Map();
  let sparks = [];
  let rings = [];
  let words = [];
  let shake = 0;
  let lift = 0;

  function resize() {
    const vw = innerWidth;
    const vh = innerHeight;
    const ratio = Math.max(1.72, Math.min(2.25, vh / vw));
    const cssW = Math.min(vw, vh / ratio);
    const cssH = Math.min(vh, cssW * 2.25);
    S.H = W * cssH / cssW;
    S.scale = cssW / W;
    S.dpr = Math.min(3, Math.max(1, devicePixelRatio || 1)) * S.scale;
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.round(W * S.dpr);
    canvas.height = Math.round(S.H * S.dpr);
    S.mid = S.H / 2;
    S.cell = Math.min(50, (S.H - GROUND * 2) / (12 + 2 * S.half));
    S.left = (W - S.cell * COLS) / 2;
    S.edge = S.cell * (S.half + ROWS);
    const up = S.cell * 6.6;
    const down = Math.max(GROUND, S.mid - S.edge) + S.cell * 3 + 4;
    art = {
      up, down,
      items: makeItems(S.cell * S.dpr * 0.98),
      villages: [0, 1].map((s) => makeVillage(s, W, up, down, S.dpr)),
      sky: makeSky(W, S.H, S.dpr),
      clouds: [120, 90, 150, 76].map((w, i) => ({ w, img: makeCloud(w, i + 3, S.dpr), x: i * 120, y: [-34, 26, 6, -14][i], v: [5, -7, 3.5, 9][i] }))
    };
    seen.clear();
  }

  const px = (x) => S.left + (x + 0.5) * S.cell;
  const py = (y) => S.mid + y * S.cell;
  const home = (side, c, r, raise) => {
    const y = S.edge - (raise + r + 0.5) * S.cell;
    return side ? { x: px(c), y: S.mid - y } : { x: px(c), y: S.mid + y };
  };

  function cellAt(x, y, raise) {
    return { c: Math.max(0, Math.min(COLS - 1, Math.floor((x - S.left) / S.cell))), r: Math.floor((S.mid + S.edge - y) / S.cell - raise) };
  }

  function text(str, x, y, size, fill, line = INK, w = 0.22, align = 'center') {
    g.font = `${size}px Jua, sans-serif`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    if (line) { g.lineWidth = size * w; g.strokeStyle = line; g.strokeText(str, x, y); }
    g.fillStyle = fill;
    g.fillText(str, x, y);
  }

  function sprite(img, x, y, turn, k = 1) {
    const size = img.width / S.dpr * k;
    g.save();
    g.translate(x, y);
    if (turn) g.rotate(turn);
    g.drawImage(img, -size / 2, -size / 2, size, size);
    g.restore();
  }

  function burst(x, y, n, colors, speed = 160, size = 4) {
    for (let i = 0; i < n && sparks.length < 260; i++) {
      const a = Math.random() * 6.3;
      const v = speed * (0.35 + Math.random() * 0.8);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.4, age: 0, size: size * (0.5 + Math.random()), color: colors[i % colors.length], spin: Math.random() * 6 });
    }
  }
  const ring = (x, y, r, color, life = 0.4) => rings.push({ x, y, r, color, life, age: 0 });
  const word = (str, x, y, size, color, life = 1) => {
    while (words.some((o) => Math.abs(o.y - y) < 27 && Math.abs(o.x - x) < 170)) y += y < S.mid ? -28 : 28;
    words.push({ str, x, y, size, color, life, age: 0 }); if (words.length > 5) words.shift(); };

  function render(v) {
    const { match, dt, now } = v;
    const k = S.dpr;
    shake = Math.max(0, shake - dt * 26);
    lift += (match.raise - lift) * Math.min(1, dt * 7);
    if (Math.abs(match.raise - lift) < 0.002) lift = match.raise;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.drawImage(art.sky, 0, 0, W, S.H);
    g.setTransform(k, 0, 0, k, (Math.random() - 0.5) * shake * k, (Math.random() - 0.5) * shake * k);
    const glow = g.createRadialGradient(W / 2, S.mid, 10, W / 2, S.mid, 230);
    glow.addColorStop(0, 'rgba(255,250,220,.75)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = glow; g.fillRect(0, S.mid - 230, W, 460);

    for (const s of [0, 1]) {
      g.save();
      g.translate(W / 2, S.mid);
      if (s) g.rotate(Math.PI);
      g.drawImage(art.villages[s], -W / 2, S.edge - lift * S.cell - art.up, W, art.up + art.down);
      g.restore();
    }
    art.clouds.forEach((c) => {
      const span = W + c.w;
      const x = (((c.x + now * c.v) % span) + span) % span - c.w;
      g.globalAlpha = 0.62;
      g.drawImage(c.img, x, S.mid + c.y - c.w * 0.21, c.w, c.w * 0.42);
    });
    g.globalAlpha = 1;
    if (v.sun !== null) sun(match, now);
    frames(match, now);
    for (const s of [0, 1]) pile(match, s, v);
    match.balls.forEach((b) => ball(match, b, v));
    people(match, v);
    effects(dt);
    warning(match, now);
  }

  function sun(match, now) {
    const span = match.o.shrink[2];
    const a = 24;
    const b = W - 24;
    g.setLineDash([2, 7]); g.lineCap = 'round'; g.lineWidth = 2.6; g.strokeStyle = 'rgba(120,60,80,.4)';
    g.beginPath(); g.moveTo(a, S.mid); g.lineTo(b, S.mid); g.stroke(); g.setLineDash([]);
    match.o.shrink.forEach((t, i) => {
      const x = a + (b - a) * t / span;
      g.fillStyle = match.raise > i ? '#e0563f' : 'rgba(120,60,80,.6)';
      g.beginPath(); g.moveTo(x, S.mid - 3); g.lineTo(x - 6, S.mid - 12); g.lineTo(x + 6, S.mid - 12); g.closePath();
      g.moveTo(x, S.mid + 3); g.lineTo(x - 6, S.mid + 12); g.lineTo(x + 6, S.mid + 12); g.closePath(); g.fill();
    });
    const x = a + (b - a) * Math.min(1, match.t / span);
    g.save(); g.translate(x, S.mid); g.rotate(now * 0.6);
    g.fillStyle = '#ffb43c'; g.beginPath();
    for (let i = 0; i < 20; i++) { const r = i % 2 ? 10.5 : 16; g.lineTo(Math.cos(i * Math.PI / 10) * r, Math.sin(i * Math.PI / 10) * r); }
    g.closePath(); g.fill();
    g.fillStyle = '#fff3b8'; g.beginPath(); g.arc(0, 0, 8.5, 0, 7); g.fill();
    g.restore();
  }

  function frames(match, now) {
    for (const s of [0, 1]) {
      const sign = s ? -1 : 1;
      const top = S.mid + sign * S.half * S.cell;
      const base = S.mid + sign * (S.edge - lift * S.cell);
      const x0 = S.left - 5;
      const x1 = W - S.left + 5;
      const hot = match.spill[s] > 0;
      const f = g.createLinearGradient(0, top, 0, base);
      f.addColorStop(0, s ? 'rgba(24,30,84,.16)' : 'rgba(84,24,62,.14)'); f.addColorStop(1, s ? 'rgba(20,24,74,.5)' : 'rgba(74,18,56,.46)');
      g.fillStyle = f; g.fillRect(x0, Math.min(top, base), x1 - x0, Math.abs(base - top));
      g.lineCap = 'round';
      g.lineWidth = 6; g.strokeStyle = '#5b3242';
      g.beginPath(); g.moveTo(x0, base); g.lineTo(x0, top); g.moveTo(x1, base); g.lineTo(x1, top); g.stroke();
      g.lineWidth = 2; g.strokeStyle = s ? '#a9c6e6' : '#e8a878';
      g.beginPath(); g.moveTo(x0 - 1, base); g.lineTo(x0 - 1, top); g.moveTo(x1 - 1, base); g.lineTo(x1 - 1, top); g.stroke();
      const sag = 7;
      g.lineWidth = hot ? 4 : 2.4;
      g.strokeStyle = hot ? (Math.sin(now * 14) > 0 ? '#ff3b30' : '#fff') : 'rgba(80,36,66,.75)';
      g.beginPath(); g.moveTo(x0, top); g.quadraticCurveTo(W / 2, top + sag * 2, x1, top); g.stroke();
      for (let i = 0; i < 11; i++) {
        const u = (i + 0.5) / 11;
        const x = x0 + (x1 - x0) * u;
        const y = top + sag * 4 * u * (1 - u);
        g.fillStyle = hot ? '#ff3b30' : [SIDES[s].glow, '#fff3d0', SIDES[s].roof[0]][i % 3];
        g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.lineTo(x + Math.sin(now * 2 + i) * 1.6, y + sign * 9); g.closePath(); g.fill();
      }
    }
  }

  function pile(match, s, v) {
    const turn = s ? Math.PI : 0;
    const glows = s ? 'theirs' : 'mine';
    const cap = match.cap();
    let held = null;
    const lit = new Map();
    match.sides[s].forEach((col, c) => col.forEach((it, r) => {
      const h = home(s, c, r, lift);
      let p = seen.get(it.id);
      if (!p) seen.set(it.id, p = { x: h.x, y: h.y, side: s, squash: 0, wait: 0, turn });
      if (p.wait > 0) p.wait -= v.dt;
      else {
        const e = 1 - Math.exp(-v.dt * (p.fly ? 11 : 24));
        p.x += (h.x - p.x) * e;
        p.y += (h.y - p.y) * e;
        p.turn += (turn - p.turn) * e;
        if (p.fly && Math.abs(h.y - p.y) < 3) { p.fly = false; p.squash = 1; }
      }
      p.squash = Math.max(0, p.squash - v.dt * 5);
      const a = art.items[it.k];
      if (it.grp) {
        const q = lit.get(it.grp) || { x: 0, y: 0, n: 0 };
        q.x += h.x; q.y += h.y; q.n++;
        lit.set(it.grp, q);
        const heat = Math.min(1, it.grp.age / (it.grp.age + it.grp.left));
        const j = 1 + heat * 2.4;
        const ox = (Math.random() - 0.5) * j;
        const oy = (Math.random() - 0.5) * j;
        sprite(a.white, p.x + ox, p.y + oy, turn, 1.1 + heat * 0.05);
        sprite(a[glows], p.x + ox, p.y + oy, turn, 1.05);
        sprite(a.body, p.x + ox, p.y + oy, turn, 1);
        g.globalAlpha = 0.18 + 0.3 * heat * (0.5 + 0.5 * Math.sin(v.now * 30));
        sprite(a.white, p.x + ox, p.y + oy, turn, 0.94);
        g.globalAlpha = 1;
        return;
      }
      if (v.held === it.id) { held = { it, p }; return; }
      if (v.ghost && v.ghost.id === it.id) { sprite(a.white, p.x, p.y, turn, 1.08 + Math.sin(v.now * 8) * 0.03); }
      if (r >= cap) { g.globalAlpha = 0.6 + 0.4 * Math.sin(v.now * 16); sprite(a.white, p.x, p.y, turn, 1.08); g.globalAlpha = 1; }
      if (it.hard > 0) {
        sprite(a.dark, p.x, p.y, p.turn, 1);
        g.globalAlpha = 0.5 + 0.5 * (1 - it.hard / match.o.hard) * 0.6;
      }
      sprite(a.body, p.x, p.y, p.turn, 1 + p.squash * 0.12);
      g.globalAlpha = 1;
    }));
    lit.forEach((q, grp) => {
      const x = q.x / q.n;
      const y = q.y / q.n;
      tag(x, y, `${match.force(s, grp.items.length)}`, s ? '#5fe6dc' : '#ffc53d', 17 + Math.min(8, grp.items.length));
    });
    if (held) {
      const a = art.items[held.it.k];
      const ox = Math.max(-1, Math.min(1, (v.finger.x - held.p.x) / S.cell)) * S.cell * 0.3;
      const oy = Math.max(-1, Math.min(1, (v.finger.y - held.p.y) / S.cell)) * S.cell * 0.3;
      sprite(a.dark, held.p.x + ox + 3, held.p.y + oy + 6, 0, 1.12);
      sprite(a.white, held.p.x + ox, held.p.y + oy, 0, 1.24);
      sprite(a.body, held.p.x + ox, held.p.y + oy, 0, 1.18);
    }
  }

  function tag(x, y, str, color, size) {
    g.fillStyle = INK; g.beginPath(); g.arc(x, y, size * 0.82, 0, 7); g.fill();
    g.fillStyle = color; g.beginPath(); g.arc(x, y, size * 0.68, 0, 7); g.fill();
    text(str, x, y + size * 0.06, size, INK, null);
  }

  function ball(match, b, v) {
    const x = px(b.x);
    const y = py(b.y);
    const n = b.items.length;
    const rad = match.radius(b) * S.cell;
    const vel = match.velocity(b);
    const who = vel < 0 || (vel === 0 && b.lastDir < 0) ? 0 : 1;
    const color = SIDES[who].glow;
    const tail = -Math.sign(vel || b.lastDir);
    if (vel) {
      const len = rad + 26 + n * 4;
      const f = g.createLinearGradient(0, y, 0, y + tail * len);
      f.addColorStop(0, color); f.addColorStop(1, `${color}00`);
      g.fillStyle = f;
      const tip = x + Math.sin(v.now * 17) * 7;
      g.globalAlpha = 0.8;
      g.beginPath(); g.moveTo(x - rad * 0.9, y);
      g.bezierCurveTo(x - rad * 1.1, y + tail * len * 0.55, tip - rad * 0.35, y + tail * len * 0.7, tip, y + tail * len);
      g.bezierCurveTo(tip + rad * 0.35, y + tail * len * 0.7, x + rad * 1.1, y + tail * len * 0.55, x + rad * 0.9, y); g.closePath(); g.fill();
      g.globalAlpha = 1;
      if (Math.random() < v.dt * 40) sparks.push({ x: x + (Math.random() - 0.5) * rad, y: y + tail * rad, vx: 0, vy: tail * 60, life: 0.5, age: 0, size: 4, color, spin: 0 });
    }
    const halo = g.createRadialGradient(x, y, rad * 0.3, x, y, rad * 1.55);
    halo.addColorStop(0, `${color}ee`); halo.addColorStop(1, `${color}00`);
    g.fillStyle = halo; g.beginPath(); g.arc(x, y, rad * 1.55, 0, 7); g.fill();
    const spin = (b.id % 2 ? 1 : -1) * v.now * 1.6;
    const place = b.items.map((it, i) => {
      const d = i ? S.cell * 0.36 * Math.sqrt(i) : 0;
      const a = i * 2.4 + spin;
      const tx = x + Math.cos(a) * d;
      const ty = y + Math.sin(a) * d;
      let p = seen.get(it.id);
      if (!p) seen.set(it.id, p = { x: tx, y: ty, squash: 0, wait: 0, turn: 0 });
      const e = 1 - Math.exp(-v.dt * 20);
      p.x += (tx - p.x) * e; p.y += (ty - p.y) * e;
      p.turn = spin * 0.6 + i;
      return { it, p };
    }).reverse();
    place.forEach(({ it, p }) => sprite(art.items[it.k][who ? 'theirs' : 'mine'], p.x, p.y, p.turn, 0.98));
    place.forEach(({ it, p }) => sprite(art.items[it.k].body, p.x, p.y, p.turn, 0.86));
    const size = 17 + Math.min(11, n);
    const mine = Math.max(1, Math.round(b.w[0]));
    const theirs = Math.max(1, Math.round(b.w[1]));
    if (b.w[0] && b.w[1]) {
      tag(x, y + rad * 0.52, `${mine}`, '#ffc53d', size + (who ? -4 : 3));
      tag(x, y - rad * 0.52, `${theirs}`, '#5fe6dc', size + (who ? 3 : -4));
    } else tag(x, y, `${b.w[0] ? mine : theirs}`, b.w[0] ? '#ffc53d' : '#5fe6dc', size);
  }

  function people(match, v) {
    for (const s of [0, 1]) {
      const mood = match.over ? (match.over.winner === s ? 'joy' : 'panic') : match.spill[s] > 0 ? 'panic' : v.cheer[s] > v.now ? 'joy' : 'calm';
      g.save(); g.translate(W / 2, S.mid); if (s) g.rotate(Math.PI);
      const y = S.edge - lift * S.cell + 9;
      kid(g, s, -W / 2 + Math.max(15, S.left * 0.5), y, 0.98, mood, v.now + s);
      g.restore();
    }
  }

  function effects(dt) {
    sparks = sparks.filter((p) => (p.age += dt) < p.life);
    sparks.forEach((p) => {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 2 * dt; p.vy *= 1 - 2 * dt;
      const q = p.size * (1 - p.age / p.life);
      g.save(); g.translate(p.x, p.y); g.rotate(p.spin + p.age * 5); g.fillStyle = p.color; g.fillRect(-q, -q * 0.7, q * 2, q * 1.4); g.restore();
    });
    rings = rings.filter((r) => (r.age += dt) < r.life);
    rings.forEach((r) => {
      const u = r.age / r.life;
      g.globalAlpha = 1 - u; g.lineWidth = 9 * (1 - u) + 1; g.strokeStyle = r.color;
      g.beginPath(); g.arc(r.x, r.y, r.r * (0.3 + 0.9 * Math.sqrt(u)), 0, 7); g.stroke();
    });
    g.globalAlpha = 1;
    words = words.filter((w) => (w.age += dt) < w.life);
    words.forEach((w) => {
      const u = w.age / w.life;
      g.globalAlpha = Math.min(1, (1 - u) * 3);
      const pop = 1 + 0.5 * Math.max(0, 1 - w.age * 9);
      text(w.str, w.x, w.y - u * 16, w.size * pop, w.color);
    });
    g.globalAlpha = 1;
  }

  function warning(match, now) {
    for (const s of [0, 1]) {
      if (!match.spill[s] || match.over) continue;
      const left = Math.max(1, Math.ceil(match.o.grace - match.spill[s]));
      const beat = 1 - (match.spill[s] % 1);
      const y0 = s ? 0 : S.H;
      const f = g.createLinearGradient(0, y0, 0, y0 + (s ? 1 : -1) * S.H * 0.42);
      f.addColorStop(0, `rgba(255,40,40,${s ? 0.22 : 0.3 + beat * 0.25})`); f.addColorStop(1, 'rgba(255,40,40,0)');
      g.fillStyle = f; g.fillRect(0, 0, W, S.H);
      const y = S.mid + (s ? -1 : 1) * S.cell * (S.half + 0.95);
      text(s ? '상대가 넘친다' : '넘친다! 던져!', W / 2 - 18, y, 25, s ? '#c9fffa' : '#fff');
      text(`${left}`, W / 2 + (s ? 80 : 84), y, 32 + beat * 12, s ? '#5fe6dc' : '#ffdf4f');
    }
  }

  function hand(x, y, press) {
    g.save(); g.translate(x, y); g.scale(press ? 0.94 : 1.06, press ? 0.94 : 1.06); g.rotate(-0.3);
    g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round';
    g.beginPath(); g.roundRect(-6, -2, 13, 34, 6.5); g.roundRect(-8, 19, 32, 27, 11); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(-4.6, 0, 10, 34, 5); g.roundRect(-6.6, 20.5, 29, 24, 10); g.fill();
    g.restore();
  }

  function banner(lines, y, alpha = 1) {
    g.globalAlpha = alpha;
    lines.forEach((l) => text(l.str, l.x || W / 2, y + l.y, l.size, l.color, l.line === undefined ? INK : l.line));
    g.globalAlpha = 1;
  }

  function veil(alpha, y, h) {
    const f = g.createLinearGradient(0, y - h, 0, y + h);
    f.addColorStop(0, 'rgba(50,20,60,0)'); f.addColorStop(0.3, `rgba(50,20,60,${alpha})`); f.addColorStop(0.7, `rgba(50,20,60,${alpha})`); f.addColorStop(1, 'rgba(50,20,60,0)');
    g.fillStyle = f; g.fillRect(0, y - h, W, h * 2);
  }

  return {
    S, resize, render, cellAt, home: (s, c, r) => home(s, c, r, lift), px, py, burst, ring, word, hand, banner, veil, text,
    shake: (n) => { shake = Math.min(14, Math.max(shake, n)); },
    place: (id, p) => seen.set(id, { squash: 0, wait: 0, turn: 0, ...seen.get(id), ...p }),
    spot: (id) => seen.get(id),
    reset: () => { seen.clear(); sparks = []; rings = []; words = []; lift = 0; },
    toStage: (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / S.scale, y: (e.clientY - r.top) / S.scale }; }
  };
}
