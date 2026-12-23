import { INK, PAPER, CORAL, SUN, LEAF, PINK, SKY } from '../../one-lap-grow/js/draw.js';
import { smooth } from '../../one-lap-grow/js/view.js';
import { LAP, PLAY, CYCLE, NOTES, ROWS, split, hop } from './course.js';
import { lens, place, upright, arm, follow, track, turnOf, needleAt, PITCH, HUB, VIEWS } from './lens.js';

const TAU = Math.PI * 2;
const BLACK = '#2a1535';
const RAW = '#dcc7ab';
const LANE = '#f1e2c6';
const NOTE = ['#ffc53a', '#ff7d66', '#7fe0d0'];
const PETAL = [CORAL, SUN, PINK, PAPER];
const DECK = ['#e2805a', '#f3aa74'];
const FRONT = '#b9553f';
const TABLE = '#6d2f52';
const EDGE = 1.005;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function seeded(a) {
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

function blend(a, b, q) {
  const p = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * q)).join(',')})`;
}

export function createStage(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const v = { W: 0, H: 0, dpr: 1, tilt: 0.6, seen: [] };
  const rnd = seeded(77);
  let sky = null;
  let old = null;
  let shot = null;
  let parts = [];
  let L = null;

  function resize() {
    v.W = innerWidth;
    v.H = innerHeight;
    v.dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(v.W * v.dpr);
    canvas.height = Math.round(v.H * v.dpr);
    sky = document.createElement('canvas');
    sky.width = canvas.width;
    sky.height = canvas.height;
    const g = sky.getContext('2d');
    g.scale(v.dpr, v.dpr);
    const q = g.createLinearGradient(0, 0, 0, v.H);
    q.addColorStop(0, SKY[1].top);
    q.addColorStop(1, SKY[1].low);
    g.fillStyle = q;
    g.fillRect(0, 0, v.W, v.H);
    const r = seeded(6);
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(59,29,63,.055)' : 'rgba(255,255,255,.1)';
      const s = 0.5 + r() * 1.3;
      g.fillRect(r() * v.W, r() * v.H, s, s);
    }
    old = null;
  }

  function cut(now) {
    old = document.createElement('canvas');
    old.width = canvas.width;
    old.height = canvas.height;
    old.getContext('2d').drawImage(canvas, 0, 0);
    shot = now;
  }

  function cloud(x, y, s) {
    const p = new Path2D();
    p.arc(x - s * 0.55, y, s * 0.34, 0, TAU);
    p.arc(x - s * 0.12, y - s * 0.2, s * 0.46, 0, TAU);
    p.arc(x + s * 0.42, y - s * 0.04, s * 0.36, 0, TAU);
    p.rect(x - s * 0.6, y, s * 1.1, s * 0.33);
    ctx.save();
    ctx.translate(s * 0.05, s * 0.1);
    ctx.fillStyle = 'rgba(59,29,63,.13)';
    ctx.fill(p);
    ctx.restore();
    ctx.fillStyle = SKY[1].cloud;
    ctx.fill(p);
  }

  function backdrop(s) {
    ctx.drawImage(sky, 0, 0, v.W, v.H);
    const hx = L.top ? L.cx : L.x;
    const hy = L.top ? L.cy : L.horizon;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(s.now * 0.05);
    ctx.fillStyle = SKY[1].ray;
    ctx.globalAlpha = 0.5;
    const far = Math.hypot(v.W, v.H);
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const q = (i / 12) * TAU;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(q) * far, Math.sin(q) * far);
      ctx.lineTo(Math.cos(q + 0.26) * far, Math.sin(q + 0.26) * far);
    }
    ctx.fill();
    ctx.restore();
    const wide = v.W + 160;
    for (let i = 0; i < 4; i++) cloud(((i * 137 + s.now * (5 + i * 2.4)) % wide) - 80, (L.top ? v.H * 0.36 : L.horizon) * [0.42, 0.72, 0.9, 0.58][i], (30 + (i % 3) * 13) * L.u);
    if (L.top) return;
    const y = L.horizon;
    const g = ctx.createLinearGradient(0, y, 0, v.H);
    g.addColorStop(0, DECK[0]);
    g.addColorStop(0.5, DECK[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, y, v.W, v.H - y);
    front();
    ctx.fillStyle = INK;
    ctx.fillRect(0, y - 3 * L.u, v.W, 3 * L.u);
    ctx.fillStyle = 'rgba(255,244,220,.5)';
    ctx.fillRect(0, y, v.W, 5 * L.u);
  }

  function front() {
    const u = L.u;
    const y = L.lip;
    const tall = 42 * u;
    ctx.fillStyle = TABLE;
    ctx.fillRect(0, y, v.W, v.H - y);
    ctx.fillStyle = 'rgba(42,21,53,.35)';
    ctx.fillRect(0, y + tall, v.W, 16 * u);
    ctx.fillStyle = FRONT;
    ctx.fillRect(0, y, v.W, tall);
    ctx.fillStyle = 'rgba(255,244,220,.55)';
    ctx.fillRect(0, y - 5 * u, v.W, 5 * u);
    ctx.fillStyle = INK;
    ctx.fillRect(0, y, v.W, 3 * u);
    ctx.fillRect(0, y + tall, v.W, 3 * u);
    ctx.fillStyle = 'rgba(59,29,63,.4)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.roundRect(24 * u + i * 9 * u, y + 13 * u, 4 * u, 19 * u, 2 * u);
      ctx.fill();
    }
    for (const [i, c] of [[0, SUN], [1, PAPER]]) {
      ctx.fillStyle = c;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4 * u;
      ctx.beginPath();
      ctx.arc(v.W - (34 + i * 34) * u, y + 22.5 * u, 10 * u, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(v.W - (34 + i * 34) * u, y + 22.5 * u);
      ctx.lineTo(v.W - (34 + i * 34) * u + 5 * u, y + 16.5 * u);
      ctx.stroke();
    }
  }

  const trace = (points, close = true) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (close) ctx.closePath();
  };

  function ring(r, z, drop = 0) {
    return Array.from({ length: 96 }, (_, i) => {
      const [x, y] = L.at((i / 96) * TAU, r * z);
      return [x, y + drop];
    });
  }

  const local = (lx, ly, spin, z) => L.at(Math.atan2(lx, ly) + spin, Math.hypot(lx, ly) * z);

  function blob(cx, cy, rx, ry, rot, spin, z) {
    return Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * TAU;
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry;
      return local(cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot), spin, z);
    });
  }

  function groove(from, to, q, z, side, step = 0.2) {
    const out = [];
    const n = Math.max(1, Math.ceil((to - from) / step));
    for (let i = 0; i <= n; i++) {
      const k = from + ((to - from) * i) / n;
      out.push(L.at(turnOf(k - q), (track(k) + side * PITCH) * z));
    }
    return out;
  }

  function disc(q, clean, z, s) {
    const thick = L.top ? 0 : 9 * L.u * z;
    const drop = L.top ? 10 * L.u : 26 * L.u * z;
    ctx.fillStyle = 'rgba(59,29,63,.24)';
    trace(ring(EDGE * 1.01, z, drop));
    ctx.fill();
    if (!L.top) {
      ctx.fillStyle = INK;
      trace(ring(EDGE, z, thick));
      ctx.fill();
      ctx.lineWidth = 3 * L.u;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    ctx.fillStyle = blend(RAW, BLACK, clean);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2 * L.u;
    trace(ring(EDGE, z));
    ctx.fill();
    ctx.stroke();

    const base = q < PLAY ? q : q - CYCLE;
    if (q < PLAY || clean < 1) {
      const a = Math.max(0, base);
      const b = Math.min(PLAY, base + LAP);
      if (b > a) {
        ctx.globalAlpha = 1 - clean;
        ctx.fillStyle = LANE;
        trace([...groove(a, b, base, z, 0.5), ...groove(a, b, base, z, -0.5).reverse()]);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    if (q > 0 && q < PLAY) {
      const back = Math.max(-1, q - LAP);
      ctx.fillStyle = BLACK;
      trace([...groove(back, q, q, z, 0.5), ...(q < LAP - 1 ? groove(back, q, q, z, -0.5).reverse() : [])]);
      ctx.fill();
    }
    const top = q >= PLAY ? EDGE : track(clamp(q, 0, PLAY)) + PITCH / 2;
    if (q > 1) {
      ctx.save();
      if (q < PLAY) {
        const back = Math.max(-1, q - LAP);
        trace([...groove(back, q, q, z, 0.5), ...(q < LAP - 1 ? groove(back, q, q, z, -0.5).reverse() : [])]);
      } else trace(ring(EDGE, z));
      ctx.clip();
      ctx.globalAlpha = q >= PLAY ? clean : 1;
      for (const [a, w, c] of [[0.95, 0.46, 0.17], [1.52, 0.14, 0.13], [3.95, 0.42, 0.12], [4.5, 0.12, 0.1]]) {
        ctx.fillStyle = `rgba(255,214,190,${c})`;
        trace([L.at(0, 0), ...Array.from({ length: 7 }, (_, i) => L.at(a + (w * i) / 6, top * z * 1.05))]);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.lineWidth = 1.1 * L.u;
    ctx.strokeStyle = 'rgba(150,110,96,.5)';
    trace(groove(-1, PLAY, base, z, 0.5, 0.25), false);
    ctx.stroke();

    for (const n of NOTES) {
      const ahead = n.k - base;
      const played = q >= PLAY ? 1 : ahead <= 0 ? 1 : 0;
      const lit = q >= PLAY ? clean : played;
      const flash = played && q < PLAY ? clamp(1 + ahead / 1.4) : 0;
      if (!played && ahead < LAP && !L.top && upright(ahead, false) >= 1) continue;
      const w = 0.17 + flash * 0.14;
      const arc = 0.3 + flash * 0.08;
      ctx.fillStyle = lit >= 1 ? blend(NOTE[n.row], '#ffffff', flash * 0.6) : blend('#b39a86', NOTE[n.row], lit);
      trace([...groove(n.k - arc, n.k + arc, base, z, w, 0.12), ...groove(n.k - arc, n.k + arc, base, z, -w, 0.12).reverse()]);
      ctx.fill();
    }
    label(-turnOf(q), z, s);
  }

  function label(spin, z, s) {
    ctx.fillStyle = SUN;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6 * L.u;
    trace(ring(HUB, z));
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffdb6b';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + spin;
      trace([L.at(0, 0), ...[0, 0.13, 0.26, 0.39].map((x) => L.at(a + x, HUB * 0.95 * z))]);
      ctx.fill();
    }
    const h = HUB;
    const put = (color, line, ...b) => {
      ctx.fillStyle = color;
      trace(blob(...b, spin, z));
      ctx.fill();
      if (!line) return;
      ctx.lineWidth = 2 * L.u;
      ctx.stroke();
    };
    for (const x of [-1, 1]) {
      put(PAPER, true, x * h * 0.24, h * 0.44, h * 0.13, h * (0.34 + s.kick * 0.03), -x * 0.35);
      put(PINK, false, x * h * 0.24, h * 0.44, h * 0.055, h * 0.22, -x * 0.35);
    }
    put(PAPER, true, 0, -h * 0.12, h * 0.48, h * 0.4, 0);
    for (const x of [-1, 1]) put(INK, false, x * h * 0.19, -h * 0.05, h * 0.055, h * 0.07, 0);
    put(CORAL, false, 0, -h * 0.17, h * 0.05, h * 0.04, 0);
    put(INK, false, 0, 0, h * 0.045, h * 0.045, 0);
  }

  function thorn(p, stand) {
    const dim = L.top ? 0 : smooth((p.ahead - 3.6) / 2.6) * 0.42;
    const s = p.size;
    const w = s * 0.46;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.lean);
    ctx.fillStyle = 'rgba(59,29,63,.25)';
    ctx.beginPath();
    ctx.ellipse(s * 0.08, 0, w * 1.25, s * 0.13, 0, 0, TAU);
    ctx.fill();
    ctx.scale(1, Math.max(0.02, stand));
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.4, s * 0.075);
    const line = blend(INK, RAW, dim * 0.8);
    const shape = (dx) => {
      ctx.beginPath();
      ctx.moveTo(-w + dx, s * 0.06);
      ctx.quadraticCurveTo(-w * 0.62 + dx, -s * 0.42, s * 0.05 + dx, -s);
      ctx.quadraticCurveTo(w * 0.72 + dx, -s * 0.42, w + dx, s * 0.06);
      ctx.closePath();
    };
    if (!L.top) {
      ctx.fillStyle = ctx.strokeStyle = line;
      shape(s * 0.09);
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = line;
    ctx.fillStyle = blend(p.ahead < 1.6 ? '#a2307a' : '#7a2a72', RAW, dim);
    shape(0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = blend(PINK, RAW, dim);
    ctx.beginPath();
    ctx.moveTo(-w * 0.2, -s * 0.62);
    ctx.lineTo(s * 0.05, -s * 0.95);
    ctx.lineTo(w * 0.38, -s * 0.56);
    ctx.closePath();
    ctx.fill();
    if (s > 13 && stand > 0.7) {
      for (const [c, r] of [[PAPER, 0.105], [INK, 0.06]]) {
        ctx.fillStyle = blend(c, RAW, c === PAPER ? 0 : dim);
        ctx.beginPath();
        ctx.arc(-s * 0.13, -s * 0.32, s * r, 0, TAU);
        ctx.arc(s * 0.15, -s * 0.32, s * r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function rail(q, z) {
    const hit = clamp(1 - (q - Math.max(-9, ...NOTES.filter((n) => n.k <= q).map((n) => n.k))) / 0.9) * (q < PLAY ? 1 : 0);
    const r = L.top ? track(clamp(q, 0, PLAY)) : 1;
    const [a, b] = L.top ? [r, 1] : [r - PITCH * 0.62 * z, r + PITCH * 0.62 * z];
    for (const [color, w] of [[INK, 5], [hit > 0.02 ? blend(PAPER, SUN, hit) : PAPER, 2.2 + hit * 1.6]]) {
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.lineWidth = w * L.u;
      trace([L.at(0, a), L.at(0, b)], false);
      ctx.stroke();
    }
    if (!L.top) return;
    const [x, y] = L.at(0, a);
    ctx.fillStyle = CORAL;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2 * L.u;
    ctx.beginPath();
    ctx.arc(x, y, (5 + hit * 2) * L.u, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }

  function tonearm(side, kick) {
    const A = arm(L, side);
    const P = A.points;
    const [px, py, pf] = A.foot;
    const u = L.u;
    const squash = L.tilt;
    ctx.fillStyle = 'rgba(59,29,63,.24)';
    ctx.beginPath();
    ctx.ellipse(px + 5 * u, py + 8 * u, 40 * u * pf, 40 * u * pf * squash, 0, 0, TAU);
    ctx.fill();
    for (const [r, h, color] of [[38, 10, PAPER], [22, 30, CORAL]]) {
      const a = r * u * pf;
      const y = py - h * u * pf;
      ctx.fillStyle = color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6 * u;
      ctx.beginPath();
      ctx.ellipse(px, py, a, a * squash, 0, 0, Math.PI);
      ctx.lineTo(px - a, y);
      ctx.ellipse(px, y, a, a * squash, 0, Math.PI, TAU);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(px, y, a, a * squash, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    const tube = () => {
      ctx.beginPath();
      ctx.moveTo(P[0][0], P[0][1]);
      for (let i = 0; i < P.length - 1; i++) {
        const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
        ctx.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
      }
    };
    ctx.save();
    ctx.translate(4 * u, 22 * u);
    ctx.strokeStyle = 'rgba(59,29,63,.16)';
    ctx.lineWidth = A.thick * u;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    tube();
    ctx.stroke();
    ctx.restore();
    for (const [color, w] of [[INK, A.thick + 5], [PAPER, A.thick]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w * u;
      tube();
      ctx.stroke();
    }
    const [ex, ey] = P[P.length - 1];
    const [bx, by] = P[P.length - 2];
    const a = Math.atan2(ey - by, ex - bx);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(L.x - ex, L.y - ey);
    ctx.stroke();
    ctx.rotate(a);
    ctx.fillStyle = CORAL;
    ctx.lineWidth = 2.4 * u;
    ctx.beginPath();
    ctx.roundRect(-24 * u, (side === 'right' ? -5 : -8) * u, 30 * u, (side === 'right' ? 10 : 16 + kick) * u, 5 * u);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function rabbit(x, y, h, vel, run, spin, smile) {
    const g = ctx;
    const s = L.u * 1.02;
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(59,29,63,.28)';
    g.beginPath();
    g.ellipse(0, 0, 14 * s * (1 - clamp(h / (120 * s)) * 0.5), 4 * s, 0, 0, TAU);
    g.fill();
    g.translate(0, -h);
    g.scale(s, s);
    g.translate(0, -15);
    g.rotate(spin + clamp(-vel * 0.22, -0.35, 0.35));
    const sq = 1 + clamp(Math.abs(vel) * 0.16, 0, 0.16);
    g.translate(0, h > 1 ? 0 : -Math.abs(Math.sin(run * Math.PI)) * 3);
    g.scale(1 / sq, sq);
    g.strokeStyle = INK;
    g.lineWidth = 2.2;
    g.lineJoin = g.lineCap = 'round';
    const oval = (px, py, a, b, rot, color, line = true) => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(px, py, a, b, rot, 0, TAU);
      g.fill();
      if (line) g.stroke();
    };
    const leg = h > 1 ? 0.9 : Math.sin(run * TAU);
    for (const [px, p] of [[-8, leg], [6, -leg]]) oval(px + p * 5, 11 + (h > 1 ? 1 : -Math.max(0, p) * 2), 5.6, 3.4, h > 1 ? 0.7 : 0, '#e9d7c0');
    oval(-15, 2, 5, 5, 0, PAPER);
    const flop = -0.5 - clamp(vel * 0.45, -0.5, 0.75) + Math.sin(run * TAU) * 0.07;
    for (const [px, tilt, c] of [[5, -0.16, '#e9d7c0'], [9, 0.1, PAPER]]) {
      g.save();
      g.translate(px, -12);
      g.rotate(flop + tilt);
      oval(0, -12, 4.4, 13, 0, c);
      oval(0.4, -11, 1.8, 8.4, 0, PINK, false);
      g.restore();
    }
    oval(-3, 2, 13.5, 10.5, 0, PAPER);
    oval(9, -6, 10, 9, 0, PAPER);
    g.fillStyle = CORAL;
    g.beginPath();
    g.moveTo(1, 0);
    g.quadraticCurveTo(8, 7, 16, 2);
    g.lineTo(14, 6.5);
    g.quadraticCurveTo(7, 10.5, 0, 5);
    g.closePath();
    g.fill();
    g.stroke();
    const wave = Math.sin(run * TAU * 1.5) * 3;
    g.beginPath();
    g.moveTo(1, 3);
    g.quadraticCurveTo(-9, 1 + wave, -17, -4 + wave);
    g.lineTo(-15, 3 + wave);
    g.quadraticCurveTo(-7, 6, 1, 6);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.beginPath();
    if (smile) {
      g.lineWidth = 2;
      g.arc(12, -6, 2.6, Math.PI, 0);
      g.stroke();
    } else {
      g.arc(12, -7, 2.1, 0, TAU);
      g.fill();
    }
    oval(18.4, -5, 1.9, 1.9, 0, PINK, false);
    oval(7, -2.6, 2.3, 2.3, 0, PINK, false);
    g.restore();
  }

  function burst(n = 9) {
    if (!L) return;
    for (let i = 0; i < n && parts.length < 120; i++) {
      const a = -Math.PI / 2 + (rnd() - 0.65) * 2.4;
      const f = (70 + rnd() * 150) * L.u;
      parts.push({ x: L.x, y: L.y, vx: Math.cos(a) * f - 60 * L.u, vy: Math.sin(a) * f, r: rnd() * TAU, w: (rnd() - 0.5) * 12, life: 0, max: 0.4 + rnd() * 0.5, s: (3 + rnd() * 3.5) * L.u, c: PETAL[(rnd() * 4) | 0] });
    }
  }

  function petals(dt) {
    for (const p of parts) {
      p.life += dt;
      p.vy += 260 * L.u * dt;
      p.vx *= 1 - dt * 1.6;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.w * dt;
      const z = clamp((p.max - p.life) / 0.25);
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.s * z, p.s * 0.55 * z, p.r, 0, TAU);
      ctx.fill();
    }
    parts = parts.filter((p) => p.life < p.max);
  }

  function word(text, x, y, size, fill, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `${size}px Jua`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.fillStyle = ctx.strokeStyle = INK;
    ctx.lineWidth = size * 0.2;
    ctx.strokeText(text, x, y + size * 0.05);
    ctx.fillText(text, x, y + size * 0.09);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function dial(row, part) {
    const u = Math.min(L.u, 1.1);
    const y = 36;
    ctx.lineCap = 'round';
    for (let i = 0; i < ROWS.length; i++) {
      const x = 30 + i * 30 * u;
      const on = part === null ? 1 : i < row ? 1 : i === row ? part : 0;
      ctx.lineWidth = 9 * u;
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.arc(x, y, 9 * u, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = 4.5 * u;
      ctx.strokeStyle = PAPER;
      ctx.stroke();
      if (on <= 0) continue;
      ctx.lineCap = 'butt';
      ctx.strokeStyle = [SUN, CORAL, LEAF][i];
      ctx.beginPath();
      ctx.arc(x, y, 9 * u, -Math.PI / 2, -Math.PI / 2 + TAU * on);
      ctx.stroke();
    }
  }

  function render(s) {
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    const goal = VIEWS[s.view];
    if (goal !== null) v.tilt = s.still ? goal : v.tilt + (goal - v.tilt) * (1 - Math.exp(-s.dt * 9));
    if (goal !== null && Math.abs(goal - v.tilt) < 0.0005) v.tilt = goal;
    L = lens(v.W, v.H, goal === null ? null : v.tilt);
    v.L = L;
    const { m } = split(s.c);
    const q = needleAt(m);
    const z = L.zoom(follow(q));
    const clean = q < PLAY ? 0 : 1 - smooth((q - PLAY - 4) / 4);
    v.seen.length = 0;
    backdrop(s);
    disc(q, clean, z, s);
    rail(q, z);
    const up = [];
    for (const next of [0, CYCLE]) for (const n of NOTES) {
      const p = place(L, n.k, q, next);
      if (p.ahead < -0.45 || p.ahead > (L.top ? LAP : 11.2)) continue;
      if (L.top && Math.floor(Math.max(0, q) / LAP) !== n.row && q < PLAY && p.ahead > 11) continue;
      p.k = n.k + next;
      p.stand = p.ahead < 0 ? clamp(1 + p.ahead / 0.4) : L.top ? 1 : upright(p.ahead, false);
      up.push(p);
      v.seen.push(p);
    }
    up.sort((a, b) => Math.cos(b.turn) - Math.cos(a.turn));
    if (!L.top) up.reverse();
    for (const p of up) thorn(p, p.stand);
    if (!L.top) tonearm(s.arm, s.kick);
    petals(s.dt);
    const j = hop(m);
    const [x, y] = [L.x, L.y];
    rabbit(x, y, j.h * 52 * L.u, j.h > 0 ? (1 - 2 * j.q) * 1.6 : 0, m, j.free ? j.q * TAU : 0, q >= PLAY || q < 0);
    v.hop = j.h;
    const row = clamp(Math.floor((m + 1e-4) / LAP), 0, ROWS.length - 1);
    dial(row, m >= PLAY ? null : clamp((m - row * LAP) / LAP));
    if (s.dry) return;
    const since = m >= PLAY ? m - PLAY : m - row * LAP;
    const show = clamp(since / 0.5) * clamp((7 - since) / 1);
    if (show > 0) word(m >= PLAY ? '한 장 다 들었다!' : ROWS[row].name, v.W / 2, Math.max(92, v.H * 0.13), Math.min(v.W * 0.1, 40), PAPER, show);
    if (old && s.now - shot < 0.24) {
      ctx.globalAlpha = 1 - (s.now - shot) / 0.24;
      ctx.drawImage(old, 0, 0, v.W, v.H);
      ctx.globalAlpha = 1;
    } else old = null;
  }

  return { v, resize, render, burst, cut };
}
