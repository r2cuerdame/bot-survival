import { TABLE } from './turntable.js';
import { BOSS, VENT, VANE_HALF, COVER_HW, CORE_R } from './boss.js';
import { C, brassGrad, rivet, lamp, gear } from './render.js';

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function path(g, pts) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

function steelGrad(g, x0, y0, x1, y1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, C.steelHi);
  gr.addColorStop(0.4, C.steel);
  gr.addColorStop(1, '#3B424C');
  return gr;
}

export function drawTurntable(g, tt, t) {
  const { x, y, r } = TABLE;
  gear(g, x - 98, y - 98, 24, -tt.angle * 5, 20);
  g.fillStyle = '#0B0C0E';
  g.beginPath();
  g.arc(x, y, r + 3, 0, TAU);
  g.fill();
  g.save();
  g.translate(x, y);
  g.save();
  g.rotate(tt.angle);
  g.fillStyle = brassGrad(g, -r, -r, r, r);
  g.beginPath();
  for (let i = 0; i < 144; i++) {
    const a = (i / 144) * TAU;
    const rr = i % 4 < 2 ? r : r - 5;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  g.restore();
  const plate = g.createLinearGradient(-r, -r, r, r);
  plate.addColorStop(0, '#3A424D');
  plate.addColorStop(0.5, C.floor);
  plate.addColorStop(1, '#171A1F');
  g.fillStyle = plate;
  g.beginPath();
  g.arc(0, 0, r - 10, 0, TAU);
  g.fill();
  g.rotate(tt.angle);
  g.strokeStyle = 'rgba(200,210,220,0.10)';
  g.lineWidth = 1;
  for (let k = 20; k < r - 12; k += 9) {
    g.beginPath();
    g.arc(0, 0, k, 0, TAU);
    g.stroke();
  }
  g.strokeStyle = '#0E1013';
  g.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    g.beginPath();
    g.moveTo(Math.cos(a) * 66, Math.sin(a) * 66);
    g.lineTo(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12));
    g.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2;
    rivet(g, Math.cos(a) * (r - 17), Math.sin(a) * (r - 17), 2);
  }
  g.restore();
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    lamp(g, x + Math.cos(a) * (r + 9), y + Math.sin(a) * (r + 9), 3.5, tt.turning && Math.floor(t * 8 + i) % 2 ? 1 : 0.15);
  }
}

export function drawHatch(g, bo) {
  const { x, y } = BOSS;
  if (bo.hatch > 0) {
    const pit = g.createRadialGradient(x, y + 10, 6, x, y, 64);
    pit.addColorStop(0, '#5A2A10');
    pit.addColorStop(0.6, '#1C100A');
    pit.addColorStop(1, '#050506');
    g.fillStyle = pit;
    g.beginPath();
    g.arc(x, y, 62, 0, TAU);
    g.fill();
  }
  const open = bo.hatch * 62;
  g.save();
  g.beginPath();
  g.arc(x, y, 62, 0, TAU);
  g.clip();
  for (const s of [-1, 1]) {
    g.fillStyle = steelGrad(g, x - 62, y - 62, x + 62, y + 62);
    g.globalAlpha = 0.55;
    g.beginPath();
    g.arc(x + s * open, y, 60, s < 0 ? Math.PI / 2 : -Math.PI / 2, s < 0 ? Math.PI * 1.5 : Math.PI / 2);
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
    for (let k = -2; k <= 2; k++) rivet(g, x + s * (open + 48 - Math.abs(k) * 6), y + k * 19, 2);
  }
  g.restore();
  g.strokeStyle = C.brassLo;
  g.lineWidth = 3;
  g.beginPath();
  g.arc(x, y, 62, 0, TAU);
  g.stroke();
  if (bo.hatch <= 0) {
    g.strokeStyle = '#0B0C0E';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y - 60);
    g.lineTo(x, y + 60);
    g.stroke();
  }
}

export function drawCard(g, c, t) {
  if (c.z <= 0.001) {
    g.strokeStyle = '#0E1013';
    g.lineWidth = 2;
    g.strokeRect(c.x - 21, c.y - 8, 42, 16);
    return;
  }
  const z = c.z * 13;
  const y = c.y - 7 - z;
  g.fillStyle = 'rgba(0,0,0,0.42)';
  g.fillRect(c.x - 20 + z * 0.3, c.y - 7 + z * 0.4, 40, 14);
  g.fillStyle = brassGrad(g, c.x - 20, y, c.x + 20, y + 14 + z);
  g.fillRect(c.x - 20, y, 40, 14 + z);
  g.fillStyle = steelGrad(g, 0, y, 0, y + 14 + z);
  g.fillRect(c.x - 17, y + 3, 34, 8 + z);
  const lit = c.down ? 0 : t - c.hitAt < 0.05 ? 1 : 0.8;
  g.strokeStyle = '#17191C';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(c.x, y + 7 + z / 2, 7, 0, TAU);
  g.stroke();
  g.fillStyle = lit ? C.led : C.ledOff;
  g.beginPath();
  g.arc(c.x, y + 7 + z / 2, 4, 0, TAU);
  g.fill();
  rivet(g, c.x - 13, y + 7 + z / 2, 1.5);
  rivet(g, c.x + 13, y + 7 + z / 2, 1.5);
}

export function drawVent(g) {
  const { x, y } = VENT;
  g.fillStyle = brassGrad(g, x - 18, y - 8, x + 18, y + 8);
  g.fillRect(x - 18, y - 8, 36, 16);
  g.fillStyle = '#0B0C0E';
  g.fillRect(x - 15, y - 5, 30, 10);
}

export function drawVentSlats(g, bo, t) {
  const { x, y } = VENT;
  const k = t - bo.ventAt;
  const open = k < 1 ? Math.min(1, k / 0.08) * clamp01((1 - k) / 0.15) : 0;
  if (open > 0) {
    g.fillStyle = `rgba(255,106,26,${0.8 * open})`;
    g.fillRect(x - 15, y - 5, 30, 10);
  }
  g.fillStyle = C.brass;
  for (let i = 0; i < 4; i++) g.fillRect(x - 14 + i * 7.6, y - 5, 6 - open * 3.6, 10);
}

export function puff(g, x, y, r, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(238,244,248,${a})`);
  gr.addColorStop(1, 'rgba(238,244,248,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

export function drawSteam(g, bo, t) {
  const k = t - bo.ventAt;
  if (k < 1) {
    for (let i = 0; i < 7; i++) {
      const p = (k * 2.4 + i / 7) % 1;
      const fade = clamp01((1 - k) / 0.2);
      puff(g, VENT.x + Math.sin(i * 2.1 + k * 5) * 16 * p, VENT.y - 6 - p * 54, 8 + p * 16, 0.26 * (1 - p) * fade);
    }
  }
  if (bo.mode === 'morph') {
    const m = t - bo.since;
    for (const s of [-1, 1]) puff(g, BOSS.x + s * (74 + m * 26), BOSS.y + 6 - m * 20, 12 + m * 20, 0.35 * clamp01(1 - m / 0.6));
  }
}

function scissor(g, z) {
  const { x, y } = BOSS;
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.strokeStyle = '#0B0C0E';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(x - s * 46, y + 44);
    g.lineTo(x + s * 46, y + 44 - z * 34);
    g.stroke();
    g.strokeStyle = C.steel;
    g.lineWidth = 5;
    g.stroke();
  }
}

function wheel(g, x, y, r, rot) {
  g.fillStyle = C.rubber;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  gear(g, x, y, r * 0.62, rot, 12);
}

function drawChassis(g, bo, front, lift) {
  const { x } = BOSS;
  const roof = [[x, 150 - lift], [x + 70, 182 - lift], [x + 70, front - lift], [x - 70, front - lift], [x - 70, 182 - lift]];
  g.fillStyle = '#0B0C0E';
  g.fillRect(x - 70, front - lift - 1, 140, lift + 1);
  const side = g.createLinearGradient(x - 70, 0, x + 70, 0);
  side.addColorStop(0, '#2E343C');
  side.addColorStop(0.5, '#1A1D22');
  side.addColorStop(1, '#0D0E11');
  g.fillStyle = side;
  g.fillRect(x - 68, front - lift, 136, lift);
  path(g, roof);
  const top = g.createLinearGradient(x - 70, 150 - lift, x + 70, front);
  top.addColorStop(0, '#59626E');
  top.addColorStop(0.35, '#2F353E');
  top.addColorStop(1, '#16191D');
  g.fillStyle = top;
  g.fill();
  g.strokeStyle = C.brass;
  g.lineWidth = 3;
  g.stroke();
  g.strokeStyle = 'rgba(255,230,194,0.5)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x - 68, 183 - lift);
  g.lineTo(x, 152 - lift);
  g.lineTo(x + 68, 183 - lift);
  g.stroke();
  for (const s of [-1, 1]) {
    for (let yy = 190; yy < front - 6; yy += 14) rivet(g, x + s * 64, yy - lift, 1.9);
    g.fillStyle = brassGrad(g, x + s * 44 - 7, 160, x + s * 44 + 7, 190);
    g.fillRect(x + s * 44 - 6, 158 - lift, 12, 26);
    g.fillStyle = '#0B0C0E';
    g.beginPath();
    g.ellipse(x + s * 44, 158 - lift, 6, 3, 0, 0, TAU);
    g.fill();
  }
}

function drawFork(g, f, lift, hot) {
  const x = f.target.x;
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.fillRect(x - 10, 292, 26, 26);
  g.fillStyle = steelGrad(g, x - 12, 250, x + 12, 312);
  const ax = Math.max(BOSS.x - 54, Math.min(BOSS.x + 54, x));
  path(g, [[ax - 6, 244 - lift], [ax + 6, 244 - lift], [x + 6, 292], [x - 6, 292]]);
  g.fill();
  g.strokeStyle = '#0B0C0E';
  g.lineWidth = 1;
  g.stroke();
  path(g, [[x - 12, 288 - lift * 0.5], [x + 12, 288 - lift * 0.5], [x + 12, 304], [x + 6, 312], [x - 6, 312], [x - 12, 304]]);
  g.fill();
  g.strokeStyle = '#0B0C0E';
  g.lineWidth = 1.5;
  g.stroke();
  lamp(g, x, 298, 4, hot ? 1 : 0.7);
}

function drawFace(g, bo, front, lift, t, ball) {
  const { x } = BOSS;
  const y = 186 - lift;
  path(g, [[x - 34, y - 9], [x + 34, y - 9], [x + 29, y + 10], [x - 29, y + 10]]);
  g.fillStyle = '#07080A';
  g.fill();
  g.strokeStyle = C.brass;
  g.lineWidth = 2.5;
  g.stroke();
  const hurt = t - bo.hitAt < 0.16;
  const dx = ball.x - x, dy = ball.y - y;
  const d = Math.hypot(dx, dy) || 1;
  const angry = bo.hp <= 5;
  for (const s of [-1, 1]) {
    const ex = x + s * 15 + (dx / d) * 5, ey = y + 1 + (dy / d) * 2.5;
    g.fillStyle = angry ? '#5A0E06' : '#4A2408';
    g.beginPath();
    g.ellipse(x + s * 15, y + 1, 11, 7, 0, 0, TAU);
    g.fill();
    g.fillStyle = angry ? C.led : C.lamp;
    g.beginPath();
    g.ellipse(ex, ey, 5, hurt ? 1.4 : 5, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#FFF1C9';
    g.beginPath();
    g.ellipse(ex, ey, 2.2, hurt ? 0.7 : 2.2, 0, 0, TAU);
    g.fill();
    path(g, [[x + s * 31, y - 10], [x + s * 3, y - 10], [x + s * 3, y - 1], [x + s * 31, y - 7]]);
    g.fillStyle = '#2A2F37';
    g.fill();
  }
  if (front < 250) return;
  g.fillStyle = '#07080A';
  g.fillRect(x - 32, y + 24, 64, 20);
  for (let i = 0; i < 7; i++) {
    const k = 0.55 + 0.45 * Math.sin(t * 7 + i * 1.9);
    g.fillStyle = `rgba(255,${Math.round(90 + k * 70)},30,${0.5 + k * 0.4})`;
    g.fillRect(x - 29 + i * 8.6, y + 27, 5.4, 14);
  }
}

function drawHazardBar(g, x, y, w, h) {
  g.save();
  g.beginPath();
  g.rect(x - w / 2, y, w, h);
  g.clip();
  g.fillStyle = '#17191C';
  g.fillRect(x - w / 2, y, w, h);
  g.fillStyle = '#D89B1C';
  for (let k = -h; k < w + h; k += 18) {
    path(g, [[x - w / 2 + k, y + h], [x - w / 2 + k + h, y], [x - w / 2 + k + h + 9, y], [x - w / 2 + k + 9, y + h]]);
    g.fill();
  }
  g.restore();
  g.strokeStyle = '#0B0C0E';
  g.lineWidth = 1.5;
  g.strokeRect(x - w / 2, y, w, h);
}

export function drawBoss(g, bo, t, ball) {
  if (bo.mode === 'off' || bo.mode === 'vent') return;
  const { x, y } = BOSS;
  if (bo.z <= 0) return;
  const lift = 18 * bo.z;
  const recoil = clamp01(1 - (t - bo.hitAt) / 0.18);
  const idle = Math.sin(t * (40 + (10 - bo.hp) * 6)) * (0.4 + (10 - bo.hp) * 0.05);
  const morph = bo.mode === 'morph' ? clamp01((t - bo.since - 0.2) / 0.35) : 0;
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(x - 66 + lift * 0.4, 186 + lift * 0.4, 140, (bo.phase === 1 ? 104 : 56));
  scissor(g, bo.z);
  if (bo.z < 1) {
    const s = 0.62 + 0.38 * bo.z;
    g.translate(x, y);
    g.scale(s, s);
    g.translate(-x, -y);
    g.globalAlpha = Math.min(1, bo.z * 5);
  }
  g.translate(idle, -recoil * Math.min(4, 1 + bo.hitJn / 250));
  const front = bo.phase === 1 ? 290 - morph * 50 : bo.phase === 2 ? 240 - morph * 15 : 225;
  if (bo.phase === 1) {
    wheel(g, x - 66, 262, 12, t * 2);
    wheel(g, x + 66, 262, 12, -t * 2);
  }
  drawChassis(g, bo, front, lift);
  for (const s of [-1, 1]) lamp(g, x + s * 54, front - lift * 0.5, 5, t - bo.hitAt < 0.083 ? 1 : 0.55);
  gear(g, x - 50, 212 - lift, 12, t * (1 + (10 - bo.hp) * 0.4), 16);
  gear(g, x + 50, 212 - lift, 12, -t * (1 + (10 - bo.hp) * 0.4), 16);
  drawFace(g, bo, front, lift, t, ball);
  if (bo.phase === 1) {
    drawHazardBar(g, x, 236 - lift, 124, 11);
    for (const f of bo.forks) {
      g.save();
      if (morph > 0) {
        g.translate(0, 250 * morph);
        g.scale(1, 1 - morph);
      }
      drawFork(g, f, lift, t - bo.hitAt < 0.083);
      g.restore();
    }
  } else {
    for (const s of [-1, 1]) {
      g.fillStyle = steelGrad(g, x + s * 58 - 5, 150, x + s * 58 + 5, 200);
      g.fillRect(x + s * 58 - 5, 150 - lift, 10, 44);
    }
  }
  if (bo.phase === 2) {
    const slide = bo.coverOpen ? 1 : 0;
    const w = COVER_HW;
    g.fillStyle = '#0B0C0E';
    g.fillRect(x - w, 232 - lift * 0.4, w * 2, 28 + lift * 0.4);
    const heat = g.createRadialGradient(x, 249, 2, x, 249, w - 2);
    heat.addColorStop(0, '#FFC27A');
    heat.addColorStop(0.5, '#FF4210');
    heat.addColorStop(1, '#4A1206');
    g.fillStyle = heat;
    g.fillRect(x - w + 3, 238, w * 2 - 6, 20);
    if (!slide) {
      g.fillStyle = brassGrad(g, x - w, 234, x + w, 260);
      g.fillRect(x - w, 234 - morph * 28, w * 2, 26 * (1 - morph));
      if (morph < 0.5) for (const s of [-1, 1]) for (const yy of [239, 254]) rivet(g, x + s * (w - 5), yy, 1.8);
    } else {
      g.fillStyle = brassGrad(g, x - w, 206, x + w, 222);
      g.fillRect(x - w, 208 - lift, w * 2, 13);
    }
  }
  if (bo.phase === 3) drawCore(g, bo, t);
  g.restore();
}

function drawCore(g, bo, t) {
  const { x, y } = BOSS;
  const alive = bo.mode === 'fight';
  const off = alive ? 0 : clamp01((t - bo.since) / 0.45);
  const pulse = 0.8 + Math.sin(t * 9) * 0.2;
  g.fillStyle = '#0B0C0E';
  g.beginPath();
  g.arc(x, y, CORE_R, 0, TAU);
  g.fill();
  g.strokeStyle = C.brass;
  g.lineWidth = 3;
  g.beginPath();
  g.arc(x, y, CORE_R - 2, 0, TAU);
  g.stroke();
  const core = g.createRadialGradient(x, y, 1, x, y, CORE_R - 6);
  core.addColorStop(0, off > 0.6 ? '#5A2A1A' : '#FFE0A0');
  core.addColorStop(0.35, off > 0.6 ? '#3A170E' : '#FF4210');
  core.addColorStop(1, '#2A120C');
  g.globalAlpha = 1 - (1 - pulse) * (1 - off);
  g.fillStyle = core;
  g.beginPath();
  g.arc(x, y, CORE_R - 6, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  g.save();
  g.translate(x, y);
  g.rotate(t * 7 * (1 - off));
  g.strokeStyle = 'rgba(20,10,8,0.75)';
  g.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(Math.cos((i * TAU) / 3) * 6, Math.sin((i * TAU) / 3) * 6);
    g.lineTo(Math.cos((i * TAU) / 3) * (CORE_R - 8), Math.sin((i * TAU) / 3) * (CORE_R - 8));
    g.stroke();
  }
  g.restore();
  for (const a of [bo.vane, -bo.vane]) {
    const mid = Math.PI / 2 - a;
    g.strokeStyle = '#0B0C0E';
    g.lineWidth = 11;
    g.lineCap = 'butt';
    g.beginPath();
    g.arc(x, y, CORE_R - 4, mid - VANE_HALF, mid + VANE_HALF);
    g.stroke();
    g.strokeStyle = t - bo.blockAt < 0.08 ? C.brassHi : C.brass;
    g.lineWidth = 8;
    g.stroke();
  }
}
