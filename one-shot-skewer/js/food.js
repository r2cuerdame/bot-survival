export const INK = '#2b1410';

const CHUNK = new Path2D('M-17 -12Q-4 -21 12 -16Q23 -10 19 5Q18 17 3 16Q-19 18 -20 4Z');

const oval = (c, x, y, a, b, color, line = 0) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fillStyle = color; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); } };

function face(c, dead, scared, dir) {
  for (const x of [-7, 7]) {
    const q = x + dir * 2;
    if (dead) {
      c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath();
      c.moveTo(x - 3.4, -7); c.lineTo(x + 3.4, 0); c.moveTo(x + 3.4, -7); c.lineTo(x - 3.4, 0); c.stroke();
    } else {
      oval(c, q, -4, scared ? 6 : 5, scared ? 7 : 5.6, '#ffffff', 1.8);
      oval(c, q + dir * 1.8, -3.5, 2.3, scared ? 2 : 2.8, INK);
    }
  }
  if (dead) oval(c, 0, 7, 3, 2, INK);
  else oval(c, dir * 2, 7, scared ? 4 : 2.6, scared ? 4.6 : 2, '#7c1f1a', 1.6);
}

export function food(c, kind, { run = 0, dead = false, scared = false, dir = 1, legs = true } = {}) {
  c.lineJoin = c.lineCap = 'round';
  if (legs) {
    c.strokeStyle = INK; c.lineWidth = 3.4;
    for (const k of [0, Math.PI]) {
      const a = dead ? 0.5 * (k ? 1 : -1) : Math.sin(run + k) * 0.95, x = k ? 6 : -6;
      c.beginPath(); c.moveTo(x, 13); c.lineTo(x + Math.sin(a) * 11, 13 + Math.cos(a) * 11); c.lineTo(x + Math.sin(a) * 11 + dir * 5, 13 + Math.cos(a) * 11); c.stroke();
    }
  }
  if (kind === 'meat') {
    c.fillStyle = '#e8792f'; c.fill(CHUNK);
    c.save(); c.clip(CHUNK);
    oval(c, -3, -14, 20, 8, '#ffa650');
    oval(c, 3, 18, 24, 6, '#b04a1c');
    c.strokeStyle = '#8f3a15'; c.lineWidth = 3; c.beginPath(); c.moveTo(-15, 12); c.lineTo(-10, 6); c.moveTo(12, 13); c.lineTo(17, 7); c.stroke();
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 3; c.stroke(CHUNK);
  } else {
    c.beginPath(); c.roundRect(-20, -14, 40, 29, 8);
    c.fillStyle = '#f3f7dc'; c.fill();
    c.save(); c.clip();
    c.fillStyle = '#4fae4a'; c.fillRect(-20, -15, 11, 32); c.fillRect(9, -15, 12, 32);
    c.fillStyle = '#a6d873'; c.fillRect(-9, -15, 4, 32); c.fillRect(5, -15, 4, 32);
    c.fillStyle = '#ffffff88'; c.fillRect(-20, -12, 40, 4);
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
  }
  face(c, dead, scared, dir);
}

export function cat(c, { run = 0, dir = 1, stick = 0 } = {}) {
  c.save();
  c.scale(dir, 1);
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = INK; c.lineWidth = 9;
  const tail = () => { c.beginPath(); c.moveTo(-18, 2); c.quadraticCurveTo(-34, 0, -31, -17 + Math.sin(run * 0.6) * 4); c.stroke(); };
  tail(); c.strokeStyle = '#8d93b8'; c.lineWidth = 4; tail();
  for (const [x, k] of [[-13, 0], [-6, 3.1], [8, 1.6], [14, 4.7]]) {
    c.strokeStyle = INK; c.lineWidth = 8; const a = Math.sin(run + k) * 5;
    c.beginPath(); c.moveTo(x, 9); c.lineTo(x + a, 22); c.stroke();
    c.strokeStyle = '#f5f3ff'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(x, 9); c.lineTo(x + a, 21); c.stroke();
  }
  oval(c, -2, 2, 21, 13, '#8d93b8', 3);
  oval(c, -2, 8, 14, 5, '#f5f3ff');
  for (const x of [8, 25]) { c.beginPath(); c.moveTo(x - 6, -14); c.lineTo(x + (x > 9 ? 3 : -3), -28); c.lineTo(x + 6, -14); c.closePath(); c.fillStyle = '#8d93b8'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); }
  oval(c, 16, -9, 15, 12, '#8d93b8', 3);
  oval(c, 19, -4, 9, 6, '#f5f3ff');
  for (const x of [11, 22]) { oval(c, x, -11, 3.8, 4.4, '#ffe45c', 1.4); oval(c, x + 1, -11, 1.3, 3.2, INK); }
  oval(c, 19, -6, 2, 1.5, '#e4687c');
  if (stick) { c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(-2, -1); c.lineTo(42, -4); c.stroke(); c.strokeStyle = '#f0c98a'; c.lineWidth = 3; c.stroke(); }
  c.restore();
}

export function heart(c, x, y, r, color) {
  c.beginPath(); c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.8, y - r * 1.3, x, y - r * 0.4);
  c.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.7, y - r * 0.2, x, y + r * 0.9);
  c.fillStyle = color; c.fill(); c.lineWidth = r * 0.28; c.strokeStyle = INK; c.stroke();
}
