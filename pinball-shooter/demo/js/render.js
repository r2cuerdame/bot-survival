import { W, H, ARCH, LANE, FLIPPER, BUMPERS, SLINGS, RAILS, APRON, GATE, RO1, GAUGE, PLUNGER, WALL_L, WALL_R } from './table.js';
import { flipperPose } from './physics.js';
import { PISTON_HW } from './stage.js';
import { drawScoop, drawWall } from './render-wall.js';
import { drawTurntable, drawHatch, drawCard, drawVent, drawVentSlats, drawSteam, drawBoss, puff } from './render-machines.js';
import { drawDrum, DRUM } from './render-drum.js';
import { drawFloorArt, drawCabinet, drawAprons, drawInserts, drawStageDigit } from './render-floor.js';

export const C = {
  floor: '#232830', iron: '#1A1D22', brass: '#C89B3C', brassHi: '#FFE6C2', brassLo: '#7A5A1E',
  steel: '#8C96A4', steelHi: '#B8C2CC', copper: '#B86B43', rubber: '#141518', lamp: '#FF9428',
  lampOff: '#3A2414', led: '#FF2418', ledOff: '#2A0808', chrome: '#F2F5F8', glass: '#EEF6F8',
};

export function brassGrad(g, x0, y0, x1, y1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, C.brassHi);
  gr.addColorStop(0.35, C.brass);
  gr.addColorStop(1, C.brassLo);
  return gr;
}

export function rivet(g, x, y, r = 2.2) {
  const gr = g.createRadialGradient(x - r * 0.4, y - r * 0.4, 0.2, x, y, r);
  gr.addColorStop(0, '#D7DEE6');
  gr.addColorStop(0.6, C.steel);
  gr.addColorStop(1, '#3B424C');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

export function pipe(g, pts, w, col, hi) {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = '#0B0C0E';
  g.lineWidth = w + 3;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  g.strokeStyle = col;
  g.lineWidth = w;
  g.stroke();
  g.strokeStyle = hi;
  g.lineWidth = Math.max(1, w * 0.28);
  g.globalAlpha = 0.7;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x - w * 0.18, y - w * 0.18) : g.moveTo(x - w * 0.18, y - w * 0.18)));
  g.stroke();
  g.globalAlpha = 1;
}

function drawStatic(g) {
  g.fillStyle = C.iron;
  g.fillRect(0, 0, W, H);
  g.save();
  g.beginPath();
  g.moveTo(WALL_L, ARCH.cy);
  g.arc(ARCH.cx, ARCH.cy, ARCH.r, Math.PI, 0);
  g.lineTo(WALL_R, H);
  g.lineTo(WALL_L, H);
  g.closePath();
  g.clip();
  const fl = g.createLinearGradient(0, 0, W, H);
  fl.addColorStop(0, '#2C323B');
  fl.addColorStop(0.5, C.floor);
  fl.addColorStop(1, '#1B1F25');
  g.fillStyle = fl;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.05;
  g.strokeStyle = '#C9D2DC';
  g.lineWidth = 1;
  for (let y = 0; y < H; y += 3) {
    g.beginPath();
    g.moveTo(0, y + Math.sin(y * 0.37) * 1.5);
    g.lineTo(W, y + Math.cos(y * 0.21) * 1.5);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.strokeStyle = '#14171C';
  g.lineWidth = 2;
  for (const y of [430, 720]) {
    g.beginPath();
    g.moveTo(WALL_L, y);
    g.lineTo(LANE.inner, y);
    g.stroke();
    for (let x = 34; x < LANE.inner; x += 22) rivet(g, x, y + 6, 1.8);
  }
  g.fillStyle = '#15181D';
  g.fillRect(60, 60, 420, 360);
  g.strokeStyle = C.iron;
  g.lineWidth = 6;
  g.strokeRect(63, 63, 414, 354);
  for (let x = 72; x < 480; x += 40) { rivet(g, x, 66); rivet(g, x, 414); }
  drawFloorArt(g);
  g.restore();
  drawCabinet(g);

  g.fillStyle = '#121418';
  g.fillRect(LANE.inner, LANE.top, LANE.outer - LANE.inner, LANE.floor - LANE.top);
  for (let y = LANE.top + 20; y < LANE.floor; y += 40) rivet(g, LANE.outer - 4, y, 1.6);

  pipe(g, [[WALL_L - 1, RAILS.L[0][1]], [WALL_L - 1, ARCH.cy]], 7, C.copper, '#E0A07A');
  g.lineWidth = 9;
  g.strokeStyle = '#0B0C0E';
  g.beginPath();
  g.arc(ARCH.cx, ARCH.cy, ARCH.r + 2, Math.PI, 0);
  g.stroke();
  g.lineWidth = 6;
  g.strokeStyle = brassGrad(g, 0, 20, 0, 268);
  g.beginPath();
  g.arc(ARCH.cx, ARCH.cy, ARCH.r + 2, Math.PI, 0);
  g.stroke();
  g.lineWidth = 1.6;
  g.strokeStyle = C.brassHi;
  g.globalAlpha = 0.6;
  g.beginPath();
  g.arc(ARCH.cx, ARCH.cy, ARCH.r - 0.5, Math.PI * 1.05, Math.PI * 1.95);
  g.stroke();
  g.globalAlpha = 1;
  for (let a = Math.PI + 0.12; a < Math.PI * 2; a += 0.2) rivet(g, ARCH.cx + Math.cos(a) * (ARCH.r + 2), ARCH.cy + Math.sin(a) * (ARCH.r + 2), 1.8);
  pipe(g, [[WALL_R + 1, ARCH.cy], [WALL_R + 1, LANE.floor]], 7, C.copper, '#E0A07A');
  pipe(g, [[LANE.inner, LANE.top], [LANE.inner, LANE.floor]], 5, C.brass, C.brassHi);
  pipe(g, RAILS.L, 6, C.brass, C.brassHi);
  pipe(g, RAILS.R, 6, C.brass, C.brassHi);
  pipe(g, [[WALL_L, RAILS.L[0][1]], [WALL_L, ARCH.cy]], 4, C.brass, C.brassHi);
  pipe(g, APRON.L, 6, C.steel, C.steelHi);
  pipe(g, APRON.R, 6, C.steel, C.steelHi);
  g.fillStyle = C.iron;
  g.beginPath();
  g.moveTo(APRON.L[0][0], APRON.L[0][1]);
  g.lineTo(APRON.L[1][0], H);
  g.lineTo(0, H);
  g.lineTo(0, RAILS.L[0][1]);
  g.lineTo(RAILS.L[0][0], RAILS.L[0][1]);
  g.lineTo(RAILS.L[1][0], RAILS.L[1][1] + 6);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(APRON.R[0][0], APRON.R[0][1]);
  g.lineTo(APRON.R[1][0], H);
  g.lineTo(LANE.inner - 3, H);
  g.lineTo(LANE.inner - 3, RAILS.R[0][1]);
  g.lineTo(RAILS.R[1][0], RAILS.R[1][1] + 6);
  g.closePath();
  g.fill();
  drawAprons(g);
  drawVent(g);

  g.fillStyle = '#0C0D10';
  g.fillRect(160, 70, 220, 22);
  g.strokeStyle = C.brassLo;
  g.lineWidth = 2;
  g.strokeRect(160, 70, 220, 22);
}

function drawShutter(g, sh, t) {
  if (sh.z <= 0.001) {
    g.strokeStyle = '#0E1013';
    g.lineWidth = 2;
    g.strokeRect(sh.x - 24, sh.y - 8, 48, 16);
    return;
  }
  const z = sh.z * 12;
  const wob = t - sh.hitAt < 0.15 ? Math.sin((t - sh.hitAt) * 80) * 2 : 0;
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.fillRect(sh.x - 23 + z * 0.3, sh.y - 7 + z * 0.4, 46, 14);
  g.fillStyle = '#0E1013';
  g.fillRect(sh.x - 24, sh.y - 8, 48, 16);
  const y = sh.y - 7 - z + wob;
  const body = g.createLinearGradient(0, y, 0, y + 14 + z);
  body.addColorStop(0, '#B8C2CC');
  body.addColorStop(0.3, '#8C96A4');
  body.addColorStop(1, '#3B424C');
  g.fillStyle = body;
  g.fillRect(sh.x - 23, y, 46, 14 + z);
  g.save();
  g.beginPath();
  g.rect(sh.x - 21, y + 2, 42, 10);
  g.clip();
  g.fillStyle = '#17191C';
  g.fillRect(sh.x - 21, y + 2, 42, 10);
  g.fillStyle = '#D89B1C';
  for (let i = -3; i < 6; i++) {
    g.beginPath();
    g.moveTo(sh.x - 21 + i * 10, y + 12);
    g.lineTo(sh.x - 16 + i * 10, y + 2);
    g.lineTo(sh.x - 11 + i * 10, y + 2);
    g.lineTo(sh.x - 16 + i * 10, y + 12);
    g.fill();
  }
  g.restore();
  rivet(g, sh.x - 19, y + 14 + z * 0.5, 1.4);
  rivet(g, sh.x + 19, y + 14 + z * 0.5, 1.4);
  lamp(g, sh.x, y + 14 + z * 0.5, 3.5, t - sh.hitAt < 0.07 ? 1 : sh.z >= 1 ? 0.6 : 0.2);
}

export function gear(g, x, y, r, rot, n = 16) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = brassGrad(g, -r, -r, r, r);
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = i % 2 ? r : r * 0.78;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  g.fillStyle = '#1A1D22';
  g.beginPath();
  g.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawPiston(g, pc, t) {
  const k = PISTON_HW / 20;
  g.save();
  g.translate(pc.x * (1 - k), pc.y * (1 - k));
  g.scale(k, k);
  drawPistonBody(g, pc, t);
  g.restore();
}

function drawPistonBody(g, pc, t) {
  if (pc.z <= 0.001) {
    g.strokeStyle = '#0E1013';
    g.lineWidth = 2;
    g.strokeRect(pc.x - 21, pc.y - 21, 42, 42);
    return;
  }
  const z = pc.z * 14;
  const kick = t - pc.hitAt < 0.13 ? Math.sin((t - pc.hitAt) * 60) * 3 : 0;
  const x = pc.x + kick, y = pc.y - z;
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(pc.x - 20 + z * 0.3, pc.y - 20 + z * 0.4, 40, 40);
  const body = g.createLinearGradient(x - 20, y - 20, x + 20, y + 20);
  body.addColorStop(0, '#3A4049');
  body.addColorStop(0.5, '#1A1D22');
  body.addColorStop(1, '#0B0C0E');
  g.fillStyle = body;
  g.fillRect(x - 20, y - 20, 40, 40 + z);
  const load = pc.loading ? Math.min(1, 1 - (pc.nextFire - t) / 0.3) : 0;
  const fire = Math.max(0, 1 - (t - pc.firedAt) / 0.2);
  const len = 14 + fire * 9 - load * 9;
  g.fillStyle = '#8C96A4';
  g.fillRect(x - 5, y + 12, 10, len);
  g.fillStyle = '#B8C2CC';
  g.fillRect(x - 5, y + 12, 3, len);
  const rot = t * (pc.loading ? 8 : 1.2);
  gear(g, x - 11, y - 8, 8, rot);
  gear(g, x + 5, y - 8, 8, -rot + 0.2);
  for (let i = 0; i < 3; i++) {
    g.fillStyle = i < pc.hp && !pc.broken ? '#FF2418' : '#2A0808';
    g.fillRect(x + 13, y - 14 + i * 9, 5, 7);
  }
  rivet(g, x - 16, y + 16, 1.5);
  rivet(g, x + 16, y + 16, 1.5);
  if (pc.loading) lamp(g, x, y + 26, 3.5, Math.sin(t * 40) > 0 ? 1 : 0.2);
}

function drawShot(g, s) {
  const gr = g.createRadialGradient(s.x - 1.5, s.y - 2, 0.3, s.x, s.y, s.r);
  gr.addColorStop(0, '#6A7280');
  gr.addColorStop(1, '#14171C');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
  g.fill();
}

function drawSling(g, s, lit) {
  g.beginPath();
  g.moveTo(...s.a);
  g.lineTo(...s.b);
  g.lineTo(...s.c);
  g.closePath();
  g.fillStyle = brassGrad(g, s.a[0], s.a[1], s.c[0], s.c[1]);
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = '#0B0C0E';
  g.stroke();
  const kick = lit ? 3 : 0;
  const nx = s.side === 'L' ? 0.86 : -0.86, ny = -0.5;
  g.strokeStyle = C.rubber;
  g.lineWidth = 7;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(s.a[0] + nx * 2, s.a[1] + 4);
  g.quadraticCurveTo((s.a[0] + s.c[0]) / 2 + nx * (4 + kick), (s.a[1] + s.c[1]) / 2 + ny * (4 + kick), s.c[0] - nx * 2, s.c[1] - 2);
  g.stroke();
  const cx = (s.a[0] + s.b[0] + s.c[0]) / 3, cy = (s.a[1] + s.b[1] + s.c[1]) / 3;
  for (const dy of [-14, 6]) lamp(g, cx - (s.side === 'L' ? 6 : -6), cy + dy, 5, lit ? 1 : 0.15);
  rivet(g, s.b[0] + (s.side === 'L' ? 6 : -6), s.b[1] - 4, 1.8);
}

export function lamp(g, x, y, r, k) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r * (1 + k * 1.6));
  gr.addColorStop(0, k > 0.5 ? '#FFF1C9' : '#7A4A22');
  gr.addColorStop(0.4, k > 0.5 ? C.lamp : '#4A2A14');
  gr.addColorStop(1, 'rgba(255,148,40,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r * (1 + k * 1.6), 0, Math.PI * 2);
  g.fill();
}

function drawBumper(g, bp, age, jn) {
  const hard = Math.max(0, Math.min(1, (jn - 400) / 1100));
  const kick = age < 0.083 ? Math.sin((age / 0.083) * Math.PI) : 0;
  const k = Math.max(0, 1 - age / 0.1);
  const drop = kick * (1 + hard * 2.2);
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.ellipse(bp.x + 5, bp.y + 7, bp.r + 2, bp.r - 1, 0, 0, Math.PI * 2);
  g.fill();
  const skirt = g.createRadialGradient(bp.x - 8, bp.y - 10, 6, bp.x, bp.y, bp.r);
  skirt.addColorStop(0, C.steelHi);
  skirt.addColorStop(0.75, C.steel);
  skirt.addColorStop(1, '#3B424C');
  g.fillStyle = skirt;
  g.beginPath();
  g.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#0B0C0E';
  g.lineWidth = 1.5;
  g.stroke();
  g.strokeStyle = kick ? '#14171C' : '#59626E';
  g.lineWidth = 2 + kick * 3;
  g.beginPath();
  g.arc(bp.x, bp.y, bp.r - 5, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    rivet(g, bp.x + Math.cos(a) * (bp.r - 2.6), bp.y + Math.sin(a) * (bp.r - 2.6), 1.3);
  }
  const cy = bp.y - 3 + drop;
  const r = bp.r - 7;
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.beginPath();
  g.arc(bp.x + 2, cy + 4, r, 0, Math.PI * 2);
  g.fill();
  const cap = g.createRadialGradient(bp.x - 7, cy - 8, 1, bp.x, cy, r);
  cap.addColorStop(0, C.brassHi);
  cap.addColorStop(0.45, C.brass);
  cap.addColorStop(1, C.brassLo);
  g.fillStyle = cap;
  g.beginPath();
  g.arc(bp.x, cy, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = k > 0 ? '#FFD9A0' : '#3A2A0E';
  g.lineWidth = 2.4;
  g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    g.moveTo(bp.x + Math.cos(a) * 10, cy + Math.sin(a) * 10);
    g.lineTo(bp.x + Math.cos(a) * 15, cy + Math.sin(a) * 15);
  }
  g.stroke();
  g.fillStyle = '#17191C';
  g.beginPath();
  g.arc(bp.x, cy, 7, 0, Math.PI * 2);
  g.fill();
  lamp(g, bp.x, cy, 6, Math.max(0.1, k));
  const life = 0.1 + hard * 0.05;
  if (age < life) {
    const p = age / life;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const d = 14 + p * (8 + hard * 12);
      puff(g, bp.x + Math.cos(a) * d, cy + Math.sin(a) * d - p * 6, 6 + p * (5 + hard * 7), 0.42 * (1 - p));
    }
  }
}

function drawFlipper(g, f) {
  const p = flipperPose(f);
  const ang = Math.atan2(p.ty - p.py, p.tx - p.px);
  g.save();
  g.translate(p.px, p.py);
  g.rotate(ang);
  const L = FLIPPER.len;
  const shape = (rp, rt) => {
    g.beginPath();
    g.arc(0, 0, rp, Math.PI / 2, Math.PI * 1.5);
    g.lineTo(L, -rt);
    g.arc(L, 0, rt, -Math.PI / 2, Math.PI / 2);
    g.closePath();
  };
  shape(FLIPPER.rp, FLIPPER.rt);
  g.fillStyle = C.rubber;
  g.fill();
  shape(FLIPPER.rp - 3, FLIPPER.rt - 2.5);
  g.fillStyle = brassGrad(g, 0, -FLIPPER.rp, 0, FLIPPER.rp);
  g.fill();
  g.restore();
  rivet(g, p.px, p.py, 4);
}

function drawPlunger(g, pull) {
  const x = LANE.x, top = PLUNGER.rest + 9;
  const d = pull * PLUNGER.stroke;
  const tipY = top + d;
  g.fillStyle = C.steelHi;
  g.fillRect(x - 5, tipY, 10, 6);
  g.strokeStyle = C.steel;
  g.lineWidth = 2;
  const coils = 9, y0 = tipY + 6, y1 = H - 4;
  g.beginPath();
  for (let i = 0; i <= coils * 8; i++) {
    const t = i / (coils * 8);
    const y = y0 + (y1 - y0) * t;
    const xx = x + Math.sin(t * coils * Math.PI * 2) * 7;
    i ? g.lineTo(xx, y) : g.moveTo(xx, y);
  }
  g.stroke();
  g.fillStyle = brassGrad(g, x - 9, 0, x + 9, 0);
  g.fillRect(x - 2, y0, 4, y1 - y0);
  if (pull >= 0.15) lamp(g, LANE.inner - 9, PLUNGER.rest - 30, 4, 1);
  else lamp(g, LANE.inner - 9, PLUNGER.rest - 30, 4, 0.1);
}

function drawGate(g, t) {
  const open = Math.max(0, 1 - (t / 0.27)) * 1.2;
  g.save();
  g.translate(GATE.b[0], GATE.b[1]);
  g.rotate(Math.atan2(GATE.a[1] - GATE.b[1], GATE.a[0] - GATE.b[0]) - open);
  g.fillStyle = brassGrad(g, 0, -3, 0, 3);
  g.fillRect(0, -2.5, 25, 5);
  g.restore();
  rivet(g, GATE.b[0], GATE.b[1], 2.5);
}

function drawRollover(g, k) {
  const a = Math.atan2(RO1.y - ARCH.cy, RO1.x - ARCH.cx);
  const ux = Math.cos(a), uy = Math.sin(a);
  g.strokeStyle = C.brass;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(ARCH.cx + ux * 206, ARCH.cy + uy * 206);
  g.lineTo(ARCH.cx + ux * 238, ARCH.cy + uy * 238);
  g.stroke();
  lamp(g, ARCH.cx + ux * 194, ARCH.cy + uy * 194, 5, k);
}

function drawGauge(g, value, t) {
  const { x, y } = GAUGE;
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.arc(x + 3, y + 4, 27, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = brassGrad(g, x - 26, y - 26, x + 26, y + 26);
  g.beginPath();
  g.arc(x, y, 26, 0, Math.PI * 2);
  g.fill();
  const face = g.createRadialGradient(x - 6, y - 8, 2, x, y, 21);
  face.addColorStop(0, '#F4EEDC');
  face.addColorStop(1, '#BDB59E');
  g.fillStyle = face;
  g.beginPath();
  g.arc(x, y, 20, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#D92B20';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(x, y, 16, -Math.PI / 2 + (100 / 180) * Math.PI, -Math.PI / 2 + (120 / 180) * Math.PI);
  g.stroke();
  g.strokeStyle = '#1A1D22';
  g.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI / 2 + ((-120 + i * 30) / 180) * Math.PI;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
    g.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18);
    g.stroke();
  }
  const a = -Math.PI / 2 + ((-120 + value * 240 + Math.sin(t * 31) * 0.6) / 180) * Math.PI;
  g.strokeStyle = '#1A1D22';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + Math.cos(a) * 17, y + Math.sin(a) * 17);
  g.stroke();
  g.strokeStyle = '#FF3B20';
  g.beginPath();
  g.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12);
  g.lineTo(x + Math.cos(a) * 17, y + Math.sin(a) * 17);
  g.stroke();
  rivet(g, x, y, 2.5);
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath();
  g.ellipse(x - 6, y - 8, 9, 5, -0.6, 0, Math.PI * 2);
  g.fill();
}

function ledCount(bo, t) {
  if (bo.mode === 'lift') return Math.floor(Math.max(0, t - bo.since - 1.2) / 0.08);
  if (bo.mode === 'down') return t - bo.since < 0.45 && (t - bo.since) % 0.15 < 0.08 ? 10 : 0;
  return bo.mode === 'fight' || bo.mode === 'morph' ? bo.hp : 0;
}

function drawLeds(g, lit) {
  for (let i = 0; i < 10; i++) {
    const x = 172 + i * 20;
    g.fillStyle = i < lit ? C.led : C.ledOff;
    g.fillRect(x, 75, 16, 10);
    if (i < lit) {
      g.fillStyle = 'rgba(255,107,94,0.55)';
      g.fillRect(x + 2, 76, 12, 3);
    }
  }
}

function drawBall(g, b) {
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.ellipse(b.x + 4, b.y + 5, b.r, b.r * 0.8, 0, 0, Math.PI * 2);
  g.fill();
  const gr = g.createRadialGradient(b.x - 3, b.y - 4, 0.5, b.x, b.y, b.r);
  gr.addColorStop(0, '#FFFFFF');
  gr.addColorStop(0.35, C.chrome);
  gr.addColorStop(0.7, '#8E98A6');
  gr.addColorStop(1, '#2B3038');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(200,155,60,0.35)';
  g.beginPath();
  g.arc(b.x + 2, b.y + 4, b.r * 0.45, 0, Math.PI);
  g.fill();
}

export function createRenderer(canvas) {
  const g = canvas.getContext('2d');
  const base = document.createElement('canvas');
  base.width = W * 2;
  base.height = H * 2;
  const bg = base.getContext('2d');
  bg.scale(2, 2);
  drawStatic(bg);
  return function render(sim, view) {
    const t = sim.t;
    g.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    g.drawImage(base, 0, 0, W, H);
    const st = sim.stage;
    if (st) {
      const p = st.state.includes('>') ? Math.min(1, (t - st.drumAt) / 1.05) : 0;
      drawDrum(g, st.drum + p * p * (3 - 2 * p), t);
      const vent = t - st.drumAt - DRUM.turn;
      if (vent >= 0 && vent < 0.18) for (const x of [DRUM.x - 7, DRUM.x + DRUM.w + 7]) puff(g, x, 238 - vent * 50, 8 + vent * 40, 0.5 * (1 - vent / 0.18));
      drawInserts(g, st.state, t);
    } else drawDrum(g, 0, t);
    drawStageDigit(g, 1);
    drawLeds(g, st ? ledCount(st.boss, t) : 0);
    drawGauge(g, st ? st.gaugeShown : 0, t);
    if (st) for (const sh of st.shutters) if (sh.z > 0 || st.state === 'S1') drawShutter(g, sh, t);
    if (st) for (const pc of st.pistons) if (pc.z > 0 || st.state === 'S2') drawPiston(g, pc, t);
    if (st && st.tableShow > 0) {
      g.globalAlpha = st.tableShow;
      drawTurntable(g, st.table, t);
      drawHatch(g, st.boss);
      g.globalAlpha = 1;
      if (st.state === 'S3') for (const c of [...st.table.cards].sort((a, b) => a.y - b.y)) drawCard(g, c, t);
    }
    if (st) {
      drawVentSlats(g, st.boss, t);
      drawBoss(g, st.boss, t, sim.ball);
    }
    if (st) for (const s of st.shots) drawShot(g, s);
    if (st) drawScoop(g, st.trans, t);
    if (st) drawWall(g, st.trans, t);
    if (st) drawGauge(g, st.gaugeShown, t);
    drawRollover(g, sim.roFlash && t - sim.roFlash < 0.2 ? 1 : 0.15);
    for (const s of SLINGS) drawSling(g, s, t - (sim.slingFlash[s.id] || -9) < 0.12);
    BUMPERS.forEach((bp, i) => drawBumper(g, bp, sim.bumperFlash[i] ? t - sim.bumperFlash[i] : 9, sim.bumperJn[i]));
    drawGate(g, sim.gateAt ? t - sim.gateAt : 9);
    drawPlunger(g, sim.plunger.held ? Math.min(1, sim.plunger.pull) : 0);
    if (sim.ball.mode !== 'drained') drawBall(g, sim.ball);
    if (st) drawSteam(g, st.boss, t);
    drawFlipper(g, sim.flippers.L);
    drawFlipper(g, sim.flippers.R);
  };
}
