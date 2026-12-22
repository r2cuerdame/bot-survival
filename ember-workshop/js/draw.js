import { W, SHELL_HP, CORE_HP, SLAM_R, STRIKES, HERO_HP } from './game.js';

export const C = {
  ink: '#1c1430',
  wall: '#2b5256',
  wallHi: '#3a686a',
  wallLo: '#1b393f',
  floor: '#5c8079',
  floorLo: '#4b6d69',
  floorHi: '#6e938a',
  bone: '#f0ead2',
  iron: '#a9bfcd',
  ironLo: '#5f7a8d',
  ironHi: '#dce8ee',
  ember: '#ff8a1f',
  emberLo: '#d9480f',
  hot: '#ffe58a',
  danger: '#ff2f7a',
  cloak: '#40327c',
  cloakHi: '#5c4aa6',
};

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => {
  const p = rgb(a);
  const q = rgb(b);
  return `rgb(${p.map((v, i) => Math.round(lerp(v, q[i], clamp(k, 0, 1)))).join(',')})`;
};
const rand = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const SHARD = [[-19, -3], [-12, -15], [-3, -11], [5, -18], [12, -8], [20, -5], [14, 4], [17, 13], [5, 10], [-3, 17], [-9, 8], [-18, 10]];
const KEY = [
  [-34, 0], [-31, -9], [-24, -14], [-15, -14], [-8, -9], [-5, -5], [34, -5], [38, 0], [34, 5],
  [34, 17], [27, 17], [27, 10], [22, 10], [22, 15], [15, 15], [15, 5], [-5, 5], [-8, 9], [-15, 14], [-24, 14], [-31, 9],
];

function resample(poly, n) {
  const seg = poly.map((p, i) => {
    const q = poly[(i + 1) % poly.length];
    return Math.hypot(q[0] - p[0], q[1] - p[1]);
  });
  const total = seg.reduce((a, b) => a + b, 0);
  const out = [];
  let i = 0;
  let acc = 0;
  for (let k = 0; k < n; k++) {
    const at = (k / n) * total;
    while (acc + seg[i] < at) acc += seg[i++];
    const t = (at - acc) / seg[i];
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    out.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]);
  }
  return out;
}

const SHARD_N = resample(SHARD, 120);
const KEY_N = resample(KEY, 120);

function path(c, pts) {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
}

function inked(c, fill, w = 3) {
  c.lineJoin = 'round';
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = w;
  c.strokeStyle = C.ink;
  c.stroke();
}

function shadow(c, x, y, rx, a = 0.32) {
  c.fillStyle = `rgba(28,20,48,${a})`;
  c.beginPath();
  c.ellipse(x, y, rx, rx * 0.36, 0, 0, TAU);
  c.fill();
}

function glow(c, x, y, r, color, a) {
  if (a <= 0) return;
  const [R, G, B] = rgb(color);
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${R},${G},${B},${a})`);
  g.addColorStop(1, `rgba(${R},${G},${B},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

export function drawShard(c, x, y, s = 1, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  path(c, SHARD);
  inked(c, C.iron);
  path(c, [[-12, -15], [-3, -11], [5, -18], [12, -8], [2, -2], [-10, -4]]);
  c.fillStyle = C.ironHi;
  c.fill();
  path(c, [[14, 4], [17, 13], [5, 10], [-3, 17], [-9, 8], [2, 4]]);
  c.fillStyle = C.ironLo;
  c.fill();
  c.fillStyle = C.ink;
  [[-9, 3], [8, -2]].forEach(([a, b]) => {
    c.beginPath();
    c.arc(a, b, 2, 0, TAU);
    c.fill();
  });
  c.restore();
}

export function drawBead(c, x, y, s = 1, t = 0) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  glow(c, 0, 0, 32, C.ember, 0.5 + 0.12 * Math.sin(t * 5));
  c.beginPath();
  c.arc(0, 0, 14, 0, TAU);
  inked(c, C.ember);
  c.beginPath();
  c.arc(0, 0, 9 + Math.sin(t * 5) * 0.8, 0, TAU);
  c.fillStyle = '#ffb63d';
  c.fill();
  c.beginPath();
  c.arc(-1, 1, 4.6, 0, TAU);
  c.fillStyle = C.hot;
  c.fill();
  c.beginPath();
  c.ellipse(-5, -7, 4, 2, -0.6, 0, TAU);
  c.fillStyle = '#fff8df';
  c.fill();
  c.restore();
}

const heatColor = (h) => (h < 0.5 ? mix(C.iron, C.ember, h * 2) : mix(C.ember, C.hot, h * 2 - 1));

export function drawFusion(c, x, y, shape, heat, s = 1, apart = 0, t = 0) {
  const k = clamp(shape, 0, 1.05);
  const wob = Math.sin(k * Math.PI) * 2.4;
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  if (heat > 0.05) glow(c, 0, 0, 62, C.ember, heat * 0.55);
  const ox = lerp(13 + apart, 0, k);
  const pts = SHARD_N.map((p, i) => [
    lerp(p[0], KEY_N[i][0], k) + ox + Math.sin(i * 0.5 + t * 6) * wob,
    lerp(p[1], KEY_N[i][1], k) + Math.cos(i * 0.62 + t * 5) * wob,
  ]);
  path(c, pts);
  inked(c, heatColor(heat));
  c.save();
  path(c, pts);
  c.clip();
  c.fillStyle = heat > 0.4 ? 'rgba(255,248,214,0.6)' : 'rgba(240,248,252,0.65)';
  c.fillRect(-60, lerp(-22, -5, k), 120, lerp(8, 3.4, k));
  if (heat > 0.05) glow(c, lerp(-10, -20, k), 0, lerp(26, 20, k), C.hot, 0.9);
  c.restore();
  const bx = lerp(-16 - apart, -20, k);
  const r = lerp(14, 7.5, k);
  c.beginPath();
  c.arc(bx, 0, r, 0, TAU);
  inked(c, C.ember, lerp(3, 2.4, k));
  c.beginPath();
  c.arc(bx, 0, r * 0.55, 0, TAU);
  c.fillStyle = C.hot;
  c.fill();
  c.restore();
}

export const drawKey = (c, x, y, s = 1, heat = 0, rot = 0, t = 0) => {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  drawFusion(c, 0, 0, 1, heat, s, 0, t);
  c.restore();
};

export function silhouette(c, kind, x, y, s, fill, stroke) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  if (kind === 'ember') {
    c.beginPath();
    c.arc(0, 0, 14, 0, TAU);
  } else path(c, kind === 'iron' ? SHARD : KEY);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.lineWidth = 2.4 / s;
    c.lineJoin = 'round';
    c.strokeStyle = stroke;
    c.stroke();
  }
  c.restore();
}

function stone(c, x, y, w, h, fill, r = 5) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

function tool(c, x, y, kind) {
  c.save();
  c.translate(x, y);
  c.lineCap = 'round';
  c.strokeStyle = C.ink;
  c.fillStyle = C.ink;
  c.lineWidth = 5;
  c.beginPath();
  if (kind === 'tongs') {
    c.moveTo(-6, 0);
    c.lineTo(3, 28);
    c.lineTo(-3, 40);
    c.moveTo(6, 0);
    c.lineTo(-3, 28);
    c.lineTo(3, 40);
    c.lineWidth = 4;
  } else {
    c.moveTo(0, 0);
    c.lineTo(0, 38);
  }
  c.stroke();
  if (kind === 'hammer') c.fillRect(-11, 32, 22, 13);
  if (kind === 'saw') {
    path(c, [[-3, 12], [11, 16], [8, 44], [-3, 44]]);
    c.fill();
  }
  c.restore();
}

export function paintRoom(L, scale) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W * scale);
  cv.height = Math.ceil(L.H * scale);
  const c = cv.getContext('2d');
  c.scale(scale, scale);
  const r = rand(77);
  c.fillStyle = '#365652';
  c.fillRect(0, 0, W, L.H);
  let y = L.wall;
  let row = 0;
  while (y < L.H) {
    const h = 34 + row * 3.4;
    let x = -20 - r() * 40;
    while (x < W) {
      const w = 52 + r() * 40 + row * 3;
      const v = r();
      stone(c, x + 1.5, y + 1.5, w - 3, h - 3, v < 0.3 ? C.floorLo : v > 0.82 ? C.floorHi : C.floor, 6);
      if (r() > 0.7) {
        c.strokeStyle = 'rgba(28,20,48,.28)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(x + w * 0.3, y + 3);
        c.lineTo(x + w * 0.42, y + h * 0.45);
        c.lineTo(x + w * 0.34, y + h * 0.7);
        c.stroke();
      }
      x += w;
    }
    y += h;
    row += 1;
  }
  c.fillStyle = 'rgba(28,20,48,.13)';
  for (let i = 0; i < 46; i++) {
    c.beginPath();
    c.ellipse(r() * W, L.wall + 30 + r() * (L.H - L.wall), 3 + r() * 12, 2 + r() * 4, 0, 0, TAU);
    c.fill();
  }

  c.fillStyle = C.wallLo;
  c.fillRect(0, 0, W, L.wall);
  const rows = 7;
  const bh = L.wall / rows;
  for (let j = 0; j < rows; j++) {
    let x = j % 2 ? -26 : 0;
    while (x < W) {
      const w = 44 + r() * 14;
      stone(c, x + 1.2, j * bh + 1.2, w - 2.4, bh - 2.4, r() > 0.78 ? C.wallHi : C.wall, 4);
      x += w;
    }
  }
  const top = c.createLinearGradient(0, 0, 0, L.wall);
  top.addColorStop(0, 'rgba(28,20,48,.62)');
  top.addColorStop(1, 'rgba(28,20,48,0)');
  c.fillStyle = top;
  c.fillRect(0, 0, W, L.wall);
  const foot = c.createLinearGradient(0, L.wall, 0, L.wall + 34);
  foot.addColorStop(0, 'rgba(28,20,48,.55)');
  foot.addColorStop(1, 'rgba(28,20,48,0)');
  c.fillStyle = foot;
  c.fillRect(0, L.wall, W, 34);

  const ry = L.wall - 82;
  c.fillStyle = C.ink;
  c.fillRect(18, ry, 88, 5);
  tool(c, 32, ry, 'hammer');
  tool(c, 60, ry, 'tongs');
  tool(c, 88, ry, 'saw');

  const f = L.forge;
  path(c, [[f.x - 40, -4], [f.x + 40, -4], [f.x + 40, f.y - 80], [f.x + 58, f.y - 46], [f.x - 58, f.y - 46], [f.x - 40, f.y - 80]]);
  inked(c, '#33475a', 4);
  c.fillStyle = 'rgba(255,255,255,.08)';
  c.fillRect(f.x - 34, 0, 9, f.y - 84);
  c.fillStyle = C.ink;
  c.fillRect(f.x - 40, f.y - 84, 80, 4);

  const cy = L.H - 70;
  shadow(c, 24, cy + 14, 52, 0.4);
  [[-4, 2, 24], [30, 6, 19], [12, -14, 18], [50, 12, 11]].forEach(([dx, dy, s]) => {
    path(c, [[dx - s, cy + dy + s * 0.5], [dx - s * 0.6, cy + dy - s * 0.6], [dx + s * 0.3, cy + dy - s * 0.8], [dx + s, cy + dy], [dx + s * 0.7, cy + dy + s * 0.7]]);
    inked(c, '#3a3350', 3);
  });
  const vg = c.createLinearGradient(0, L.H - 130, 0, L.H);
  vg.addColorStop(0, 'rgba(28,20,48,0)');
  vg.addColorStop(1, 'rgba(28,20,48,.72)');
  c.fillStyle = vg;
  c.fillRect(0, L.H - 130, W, 130);
  return cv;
}

function drawGate(c, g, t) {
  const { gate: G, lock } = g.L;
  const s = g.gate;
  const jig = s.rattle > 0 ? Math.sin(t * 70) * 3 * (s.rattle / 0.5) : 0;
  const x0 = G.x - G.w / 2;
  const arch = (pad) => {
    c.beginPath();
    c.moveTo(x0 - pad, G.y);
    c.lineTo(x0 - pad, G.y - G.h + 30);
    c.quadraticCurveTo(x0 - pad, G.y - G.h - pad, G.x, G.y - G.h - pad);
    c.quadraticCurveTo(x0 + G.w + pad, G.y - G.h - pad, x0 + G.w + pad, G.y - G.h + 30);
    c.lineTo(x0 + G.w + pad, G.y);
    c.closePath();
  };
  arch(15);
  inked(c, '#7f9a94', 4);
  c.save();
  arch(0);
  c.clip();
  const sky = c.createLinearGradient(0, G.y - G.h, 0, G.y);
  sky.addColorStop(0, mix('#1c1430', '#ffc860', s.rise));
  sky.addColorStop(1, mix('#120c22', '#fff3c4', s.rise));
  c.fillStyle = sky;
  c.fillRect(x0, G.y - G.h - 4, G.w, G.h + 8);
  if (s.rise > 0.2) {
    c.fillStyle = `rgba(255,255,255,${(s.rise - 0.2) * 0.6})`;
    for (let i = 0; i < 4; i++) c.fillRect(x0, G.y - 10 - i * 11, G.w, 3);
  }
  c.translate(jig, -s.rise * (G.h - 14));
  c.fillStyle = C.ironLo;
  c.strokeStyle = C.ink;
  c.lineWidth = 2.5;
  for (let i = 0; i < 5; i++) {
    const bx = x0 + 6 + i * ((G.w - 12) / 4);
    c.beginPath();
    c.moveTo(bx - 5, G.y - G.h - 10);
    c.lineTo(bx + 5, G.y - G.h - 10);
    c.lineTo(bx + 5, G.y - 9);
    c.lineTo(bx, G.y);
    c.lineTo(bx - 5, G.y - 9);
    c.closePath();
    c.fill();
    c.stroke();
  }
  [0.24, 0.8].forEach((k) => {
    c.fillRect(x0 - 4, G.y - G.h * k - 5, G.w + 8, 9);
    c.strokeRect(x0 - 4, G.y - G.h * k - 5, G.w + 8, 9);
  });
  c.restore();
  arch(0);
  c.lineWidth = 4;
  c.strokeStyle = C.ink;
  c.stroke();
  if (s.rise < 0.98) {
    c.save();
    c.globalAlpha = 1 - s.rise;
    c.translate(lock.x + jig, lock.y - s.rise * (G.h - 14));
    c.beginPath();
    c.roundRect(-44, -25, 88, 50, 9);
    inked(c, '#4a5f74', 4);
    c.beginPath();
    c.roundRect(-38, -19, 76, 38, 6);
    c.fillStyle = '#33445a';
    c.fill();
    const lit = s.turn > 0;
    const pulse = g.hero.held[0] === 'key' || g.need > 0 ? 0.55 + 0.45 * Math.sin(t * 7) : 0;
    c.rotate(0);
    silhouette(c, 'key', 0, -1, 0.92, C.ink, lit ? C.hot : pulse ? mix(C.ironLo, C.hot, pulse) : '#7d95a6');
    if (g.key.state !== 'used') {
      c.beginPath();
      c.arc(-18, -1, 6, 0, TAU);
      c.fillStyle = mix(C.emberLo, C.ember, pulse);
      c.globalAlpha *= 0.75;
      c.fill();
    }
    c.restore();
  }
}

function drawForge(c, g, t, warm) {
  const f = g.L.forge;
  shadow(c, f.x, f.y + 58, 70, 0.45);
  c.beginPath();
  c.roundRect(f.x - 58, f.y - 6, 116, 62, 8);
  inked(c, '#6d8480', 4);
  c.fillStyle = 'rgba(28,20,48,.25)';
  c.fillRect(f.x - 56, f.y + 20, 112, 3);
  c.fillRect(f.x - 38, f.y + 22, 3, 32);
  c.fillRect(f.x + 36, f.y + 22, 3, 32);
  c.beginPath();
  c.moveTo(f.x - 25, f.y + 55);
  c.lineTo(f.x - 25, f.y + 40);
  c.quadraticCurveTo(f.x, f.y + 20, f.x + 25, f.y + 40);
  c.lineTo(f.x + 25, f.y + 55);
  c.closePath();
  inked(c, mix('#241a3a', '#ff6a14', warm), 3);
  if (warm > 0.05) {
    for (let i = 0; i < 4; i++) {
      const h = (9 + 6 * Math.sin(t * 9 + i * 2)) * warm;
      const x = f.x - 15 + i * 10;
      path(c, [[x - 5, f.y + 54], [x, f.y + 52 - h], [x + 5, f.y + 54]]);
      c.fillStyle = C.hot;
      c.fill();
    }
  }
  c.beginPath();
  c.roundRect(f.x - 64, f.y - 27, 128, 50, 14);
  inked(c, '#8ea59d', 4);
  c.beginPath();
  c.roundRect(f.x - 57, f.y - 22, 114, 38, 10);
  c.fillStyle = mix('#a4b8ad', '#ffb765', warm * 0.55);
  c.fill();
  const spread = g.fuse.join * 1;
  const wants = (name) => g[name].state !== 'socket' && g[name].state !== 'fused';
  [['ember', g.L.emberSocket], ['iron', g.L.ironSocket]].forEach(([name, p]) => {
    if (spread > 0.4) return;
    const mine = g.hero.held[0] === name;
    const on = wants(name) && (mine || g.need > 0);
    const k = on ? 0.5 + 0.5 * Math.sin(t * 7) : 0;
    silhouette(c, name, p.x, p.y - 3, 1.12, on ? mix('#51675f', name === 'iron' ? C.ironHi : C.ember, k * 0.8) : '#51675f', C.ink);
  });
  if (g.fuse.join > 0 && g.key.state !== 'held' && g.key.state !== 'used') {
    const j = g.fuse.join;
    const heat = g.key.state === 'none' ? clamp(0.25 * j + g.fuse.strikes * 0.16, 0, 1) : 1 - g.fuse.cool * 0.92;
    const up = g.key.state === 'ready' ? 13 + Math.sin(t * 3.5) * 3 : g.key.state === 'forming' ? Math.min(1, g.key.t) * 13 : 0;
    const born = g.key.state === 'none' ? 1 : 1.08 + 0.22 * Math.max(0, 1 - g.key.t * 2) * (g.key.state === 'forming' ? 1 : 0);
    if (up) shadow(c, f.x, f.y + 6, 30, 0.3);
    drawFusion(c, f.x, f.y - 3 - up, g.fuse.shape, heat, born, lerp(12, 0, j), t);
  } else if (!g.fuse.join) {
    if (g.ember.state === 'socket') drawBead(c, g.ember.x, g.ember.y - 3, 1, t);
    if (g.iron.state === 'socket') drawShard(c, g.iron.x, g.iron.y - 3, 1);
  }
}

function flame(c, x, y, s, t, seed = 0) {
  const w = Math.sin(t * 11 + seed) * 1.6;
  c.beginPath();
  c.moveTo(x - 7 * s, y + 6 * s);
  c.quadraticCurveTo(x - 10 * s, y - 2 * s, x - 3 * s + w, y - 7 * s);
  c.quadraticCurveTo(x - 1 * s, y - 12 * s, x + 1 * s + w, y - 16 * s);
  c.quadraticCurveTo(x + 4 * s, y - 8 * s, x + 7 * s, y - 3 * s);
  c.quadraticCurveTo(x + 9 * s, y + 3 * s, x + 6 * s, y + 6 * s);
  c.closePath();
  c.fillStyle = C.ember;
  c.fill();
  c.beginPath();
  c.ellipse(x, y + 1 * s, 4.6 * s, 6 * s, 0, 0, TAU);
  c.fillStyle = C.hot;
  c.fill();
}

function drawHero(c, g, t) {
  const h = g.hero;
  const out = g.phase === 'out';
  const fade = h.gone ? clamp(1.25 - h.gone, 0, 1) : 1;
  const walking = !!(h.intent || h.gone);
  const bob = walking ? Math.abs(Math.sin(h.walk)) * 4 : Math.sin(t * 2.6) * 1.2;
  if (h.safeFor > 0 && !out && Math.floor(t * 14) % 2) return;
  c.save();
  c.globalAlpha = fade;
  shadow(c, h.x, h.y + 3, 20);
  c.translate(h.x, h.y - bob);
  const s = 1 - (h.gone ? h.gone * 0.28 : 0);
  c.scale(s * (h.face || 1), s);
  if (out) {
    c.translate(0, Math.min(1, g.outT * 3) * 10);
    c.scale(1.1, 1 - Math.min(1, g.outT * 3) * 0.3);
  }
  c.fillStyle = C.ink;
  const step = walking ? Math.sin(h.walk) * 5 : 0;
  c.beginPath();
  c.ellipse(-6 + step, 1 + bob, 6, 4, 0, 0, TAU);
  c.ellipse(6 - step, 1 + bob, 6, 4, 0, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(-9, -27);
  c.quadraticCurveTo(-21, -8, -17, -1);
  c.lineTo(-7, -4);
  c.lineTo(0, 0);
  c.lineTo(8, -4);
  c.lineTo(17, -1);
  c.quadraticCurveTo(20, -10, 9, -27);
  c.closePath();
  inked(c, C.cloak);
  path(c, [[-7, -24], [0, -25], [-3, -6], [-13, -6]]);
  c.fillStyle = C.cloakHi;
  c.fill();
  c.beginPath();
  c.roundRect(-11, -31, 22, 8, 4);
  inked(c, C.bone, 2.5);
  if (!out) glow(c, 0, -43, 44, C.ember, 0.3);
  c.beginPath();
  c.roundRect(-13, -57, 26, 28, 8);
  inked(c, out ? '#4a5a60' : '#ffd9a0');
  if (!out) {
    c.save();
    c.beginPath();
    c.roundRect(-11, -55, 22, 24, 6);
    c.clip();
    flame(c, 0, -38, 0.72 + 0.16 * h.hp, t);
    c.restore();
  }
  c.fillStyle = C.ink;
  c.beginPath();
  c.ellipse(1, -40, 1.9, out ? 0.7 : 3, 0, 0, TAU);
  c.ellipse(8, -40, 1.9, out ? 0.7 : 3, 0, 0, TAU);
  c.fill();
  path(c, [[-15, -56], [-9, -64], [9, -64], [15, -56]]);
  inked(c, C.ironLo);
  c.beginPath();
  c.arc(0, -67, 4, 0, TAU);
  c.lineWidth = 3;
  c.stroke();
  const sw = h.swing;
  const ang = sw ? (sw < 0.42 ? lerp(-0.3, -2.0, sw / 0.42) : lerp(1.5, 0.2, (sw - 0.42) / 0.58)) : 0.2;
  if (!h.held.length) {
    c.save();
    c.translate(12, -17);
    c.rotate(ang);
    c.lineCap = 'round';
    c.strokeStyle = C.ink;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(0, 4);
    c.lineTo(0, -21);
    c.stroke();
    c.strokeStyle = '#c89b62';
    c.lineWidth = 3;
    c.stroke();
    c.beginPath();
    c.roundRect(-10, -31, 22, 13, 3);
    inked(c, C.iron);
    c.restore();
    if (sw > 0.42 && sw < 0.8) {
      c.strokeStyle = `rgba(255,244,205,${(0.8 - sw) * 2.4})`;
      c.lineWidth = 7;
      c.beginPath();
      c.arc(12, -17, 31, -1.6, 0.5);
      c.stroke();
    }
  }
  c.restore();
  h.held.forEach((name, i) => {
    const x = h.x + (i - (h.held.length - 1) / 2) * 34;
    const y = h.y - 86 - bob + Math.sin(t * 4 + i) * 2;
    if (name === 'iron') drawShard(c, x, y, 0.95);
    if (name === 'ember') drawBead(c, x, y, 0.95, t);
    if (name === 'key') drawKey(c, x, y, 0.95, 1 - g.fuse.cool * 0.92, 0, t);
  });
}

function drawEnemy(c, g, t) {
  const e = g.enemy;
  if (!e.alive) return;
  const shell = e.shell > 0;
  const wind = e.state === 'wind' ? 1 - e.t / 1.05 : 0;
  const slam = e.state === 'slam' ? 1 - e.t / 0.2 : 0;
  const stuck = e.state === 'stuck' || e.state === 'stagger';
  const squash = stuck ? Math.max(0, 1 - (1.7 - e.t) * 4) * 0.3 : 0;
  const shake = (wind > 0 ? Math.sin(t * 60) * 1.8 * wind : 0) + (e.flash > 0 ? Math.sin(t * 90) * 4 : 0);
  const lift = slam ? Math.sin(slam * Math.PI) * 40 : 0;
  const breathe = Math.sin(t * 3) * 0.025;
  shadow(c, e.x, e.y + 14, 38 - lift * 0.3, 0.4);
  c.save();
  c.translate(e.x + shake, e.y - lift);
  const face = Math.sign(g.hero.x - e.x) || 1;
  c.scale(1 + squash + breathe, 1 - squash - breathe + wind * 0.1);
  c.fillStyle = C.ink;
  [-15, 15].forEach((x) => {
    c.beginPath();
    c.roundRect(x - 8, 2, 16, 14, 5);
    c.fill();
  });
  const fist = (x) => {
    const y = wind ? lerp(-8, -58, Math.min(1, wind * 1.6)) : slam ? lerp(-58, 8, slam) : stuck ? 8 : -6 + Math.sin(t * 3 + x) * 2;
    path(c, [[x - 12, y - 6], [x - 5, y - 13], [x + 8, y - 11], [x + 13, y], [x + 7, y + 10], [x - 8, y + 9]]);
    inked(c, wind ? mix(C.ironLo, C.danger, wind * 0.8) : C.ironLo);
  };
  if (!wind) [-40, 40].forEach(fist);
  if (!shell) glow(c, 0, -20, 66, C.ember, 0.4);
  c.beginPath();
  c.arc(0, -18, 27, 0, TAU);
  inked(c, e.flash > 0 && !shell ? '#fff6d8' : C.ember, 4);
  c.beginPath();
  c.arc(0, -17, 18 + Math.sin(t * 5), 0, TAU);
  c.fillStyle = '#ffb63d';
  c.fill();
  if (shell) {
    path(c, [[-34, -4], [-37, -26], [-24, -36], [-20, -54], [-8, -43], [4, -58], [13, -43], [27, -44], [30, -28], [38, -16], [31, 3], [14, 7], [0, 2], [-16, 8]]);
    inked(c, e.flash > 0 ? '#ffffff' : C.iron, 4);
    path(c, [[-24, -36], [-20, -54], [-8, -43], [4, -58], [13, -43], [8, -32], [-10, -31]]);
    c.fillStyle = C.ironHi;
    c.fill();
    path(c, [[38, -16], [31, 3], [14, 7], [0, 2], [16, -4], [26, -18]]);
    c.fillStyle = C.ironLo;
    c.fill();
    c.fillStyle = C.ink;
    [[-26, -18], [-20, -2], [23, -33], [22, -5]].forEach(([x, y]) => {
      c.beginPath();
      c.arc(x, y, 2.4, 0, TAU);
      c.fill();
    });
    c.lineCap = 'round';
    const cracks = [[[-12, -44], [-6, -34], [-14, -28]], [[12, -44], [15, -32], [25, -27]], [[-33, -14], [-22, -10], [-17, 2]], [[31, -12], [20, -8], [16, 3]], [[2, -52], [0, -38], [7, -31]]];
    cracks.slice(0, SHELL_HP - e.shell).forEach((k) => {
      [[5.5, C.ink], [2.6, C.hot]].forEach(([w, col]) => {
        c.lineWidth = w;
        c.strokeStyle = col;
        c.beginPath();
        k.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
        c.stroke();
      });
    });
    c.beginPath();
    c.roundRect(-20, -27, 40, 16, 7);
    c.fillStyle = C.ink;
    c.fill();
  } else {
    c.lineCap = 'round';
    c.strokeStyle = C.ink;
    c.lineWidth = 2.6;
    const n = CORE_HP - e.core;
    for (let i = 0; i < n; i++) {
      const a = -2.4 + i * 0.7;
      c.beginPath();
      c.moveTo(Math.cos(a) * 26, -18 + Math.sin(a) * 26);
      c.lineTo(Math.cos(a + 0.25) * 18, -18 + Math.sin(a + 0.25) * 18);
      c.lineTo(Math.cos(a - 0.1) * 12, -18 + Math.sin(a - 0.1) * 12);
      c.stroke();
    }
  }
  const ey = -19;
  if (stuck) {
    c.strokeStyle = shell ? C.hot : C.ink;
    c.lineWidth = 3;
    [-8, 8].forEach((x) => {
      c.beginPath();
      c.moveTo(x - 4, ey - 4);
      c.lineTo(x + 4, ey + 4);
      c.moveTo(x + 4, ey - 4);
      c.lineTo(x - 4, ey + 4);
      c.stroke();
    });
  } else {
    c.fillStyle = wind ? C.danger : shell ? C.hot : C.ink;
    [-8, 8].forEach((x) => {
      path(c, [[x - 5 + face * 2, ey - (x < 0 ? 5 : 1)], [x + 5 + face * 2, ey - (x < 0 ? 1 : 5)], [x + 4 + face * 2, ey + 4], [x - 4 + face * 2, ey + 4]]);
      c.fill();
    });
  }
  if (wind) [-32, 32].forEach(fist);
  c.restore();
  if (stuck) {
    for (let i = 0; i < 3; i++) {
      const a = t * 4 + (i * TAU) / 3;
      const x = e.x + Math.cos(a) * 26;
      const y = e.y - 66 + Math.sin(a) * 7;
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.beginPath();
      for (let k = 0; k < 8; k++) c.lineTo(Math.cos((k * TAU) / 8) * (k % 2 ? 3 : 7), Math.sin((k * TAU) / 8) * (k % 2 ? 3 : 7));
      c.closePath();
      inked(c, C.bone, 2);
      c.restore();
    }
  }
}

function drawSlam(c, g) {
  const e = g.enemy;
  if (!e.alive || (e.state !== 'wind' && e.state !== 'slam')) return;
  const k = e.state === 'slam' ? 1 : 1 - e.t / 1.05;
  c.save();
  c.translate(e.slam.x, e.slam.y);
  c.scale(1, 0.82);
  c.beginPath();
  c.arc(0, 0, SLAM_R, 0, TAU);
  c.fillStyle = 'rgba(255,47,122,.24)';
  c.fill();
  c.lineWidth = 4;
  c.strokeStyle = C.danger;
  c.stroke();
  c.beginPath();
  c.arc(0, 0, SLAM_R * k, 0, TAU);
  c.fillStyle = 'rgba(255,47,122,.55)';
  c.fill();
  c.restore();
}

function drawItem(c, item, name, t) {
  if (item.state !== 'flying' && item.state !== 'floor' && item.state !== 'placing') return;
  const lift = item.state === 'floor' ? 4 + Math.sin(t * 3.6 + (name === 'iron' ? 0 : 2)) * 3 : item.z;
  shadow(c, item.x, item.y + 13, 19, 0.36);
  const spin = item.state === 'flying' ? item.t * 6 : 0;
  if (name === 'iron') drawShard(c, item.x, item.y - lift, 1.12, spin);
  else drawBead(c, item.x, item.y - lift, 1.12, t);
}

export function drawWorld(c, g, v) {
  const { t, warm, room } = v;
  const L = g.L;
  c.drawImage(room, 0, 0, W, L.H);
  drawGate(c, g, t);
  if (g.gate.rise > 0) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const beam = c.createLinearGradient(0, L.wall, 0, L.wall + 190);
    beam.addColorStop(0, `rgba(255,205,110,${0.55 * g.gate.rise})`);
    beam.addColorStop(1, 'rgba(255,205,110,0)');
    c.fillStyle = beam;
    path(c, [[L.gate.x - 46, L.wall], [L.gate.x + 46, L.wall], [L.gate.x + 100, L.wall + 190], [L.gate.x - 100, L.wall + 190]]);
    c.fill();
    c.restore();
  }
  drawSlam(c, g);
  drawForge(c, g, t, warm);
  if (g.key.state === 'used' && g.gate.rise < 0.98) {
    c.save();
    c.globalAlpha = 1 - g.gate.rise;
    drawKey(c, g.key.x, g.key.y - 1 - g.gate.rise * (L.gate.h - 14), 0.92 + Math.sin(g.gate.turn * Math.PI) * 0.18, g.gate.turn * 0.8, g.gate.turn * TAU, t);
    c.restore();
  }
  const things = [
    [g.enemy.y, () => drawEnemy(c, g, t)],
    [g.hero.y, () => drawHero(c, g, t)],
    [g.iron.state === 'placing' ? L.H : g.iron.y, () => drawItem(c, g.iron, 'iron', t)],
    [g.ember.state === 'placing' ? L.H : g.ember.y, () => drawItem(c, g.ember, 'ember', t)],
  ];
  things.sort((a, b) => a[0] - b[0]).forEach((x) => x[1]());
  if (warm > 0.01) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const fl = 1 + Math.sin(t * 8) * 0.04;
    glow(c, L.forge.x, L.forge.y + 30, 250 * fl, C.ember, 0.36 * warm);
    c.restore();
  }
}

export function drawParticles(c, list) {
  list.forEach((p) => {
    const k = p.life / p.max;
    if (p.kind === 'ring') {
      c.beginPath();
      c.ellipse(p.x, p.y, p.size * (1 - k) + 6, (p.size * (1 - k) + 6) * (p.flat || 1), 0, 0, TAU);
      c.globalAlpha = k;
      c.lineWidth = 6 * k + 1;
      c.strokeStyle = p.color;
      c.stroke();
    } else {
      c.save();
      c.globalAlpha = Math.min(1, k * 2);
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.fillStyle = p.color;
      const s = p.size * (0.4 + k * 0.6);
      if (p.kind === 'chip') path(c, [[-s, -s * 0.5], [s * 0.4, -s], [s, s * 0.4], [-s * 0.3, s]]);
      else {
        c.beginPath();
        c.arc(0, 0, s, 0, TAU);
      }
      c.fill();
      c.restore();
    }
    c.globalAlpha = 1;
  });
}

export function drawHud(c, g, v) {
  const { t, toScreen, guideA, font } = v;
  const L = g.L;
  const guide = g.guide();
  if (guide && guideA > 0.01) {
    const p = toScreen(guide.x, guide.y);
    const pulse = (t * (guide.urgent ? 2.2 : 1.1)) % 1;
    const r = guide.r * p.z;
    c.save();
    c.globalAlpha = guideA;
    const col = guide.urgent ? C.hot : C.bone;
    c.lineWidth = 3.5;
    c.strokeStyle = C.ink;
    c.beginPath();
    c.arc(p.x, p.y, r + 1, 0, TAU);
    c.lineWidth = 6;
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = col;
    c.stroke();
    c.globalAlpha = guideA * (1 - pulse) * 0.8;
    c.beginPath();
    c.arc(p.x, p.y, r + pulse * 18, 0, TAU);
    c.stroke();
    c.globalAlpha = guideA;
    c.font = `19px ${font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const w = c.measureText(guide.say).width / 2 + 10;
    const x = clamp(p.x, w + 6, W - w - 6);
    const y = guide.above || p.y + r + 20 > L.H - 70 ? p.y - r - 18 : p.y + r + 20;
    c.lineWidth = 6;
    c.lineJoin = 'round';
    c.strokeStyle = C.ink;
    c.strokeText(guide.say, x, y);
    c.fillStyle = col;
    c.fillText(guide.say, x, y);
    c.restore();
  }
  if (g.phase === 'ready') return;
  for (let i = 0; i < HERO_HP; i++) {
    const x = 26 + i * 24;
    c.save();
    c.beginPath();
    c.arc(x, 30, 11, 0, TAU);
    c.fillStyle = C.ink;
    c.fill();
    if (i < g.hero.hp) flame(c, x, 32, 0.68, t, i * 2);
    c.restore();
  }
  if (g.phase === 'clear' || g.phase === 'out') return;
  const y = L.H - 34;
  const has = (n) => g[n].state !== 'inside' && g[n].state !== 'flying' && g[n].state !== 'floor';
  const made = g.key.state !== 'none';
  c.save();
  c.beginPath();
  c.roundRect(76, y - 23, 208, 46, 14);
  c.fillStyle = 'rgba(28,20,48,.82)';
  c.fill();
  const dim = '#584f77';
  if (has('iron')) drawShard(c, 106, y, 0.8);
  else silhouette(c, 'iron', 106, y, 0.8, null, dim);
  if (has('ember')) drawBead(c, 164, y, 0.8, t);
  else silhouette(c, 'ember', 164, y, 0.8, null, dim);
  c.strokeStyle = has('iron') && has('ember') ? C.bone : dim;
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(130, y);
  c.lineTo(142, y);
  c.moveTo(136, y - 6);
  c.lineTo(136, y + 6);
  c.moveTo(186, y - 4);
  c.lineTo(198, y - 4);
  c.moveTo(186, y + 4);
  c.lineTo(198, y + 4);
  c.stroke();
  if (made) drawKey(c, 240, y - 1, 0.8, 0, 0, t);
  else silhouette(c, 'key', 240, y - 1, 0.8, null, dim);
  if (g.phase === 'fuse' && !made) {
    c.fillStyle = C.ember;
    c.beginPath();
    c.roundRect(208, y + 16, 64 * (g.fuse.strikes / STRIKES), 3, 1.5);
    c.fill();
  }
  c.restore();
}
