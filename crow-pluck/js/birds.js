export const COLORS = ['#ffd84d', '#ff6b5e', '#6be3ff', '#8dff8a', '#ff9df0'];

export function crow(c, k, o = {}) {
  const { big = false, peck = 0, flap = 0, scared = false, bulb = null } = o;
  c.save();
  c.scale(k * (big ? 1.36 : 1), k * (big ? 1.36 : 1));
  c.lineJoin = 'round';
  c.fillStyle = '#17131f';
  c.beginPath();
  c.moveTo(12, -12); c.lineTo(34, 2); c.lineTo(27, 7); c.lineTo(8, -3);
  c.fill();
  if (flap) for (const m of [-1, 1]) {
    const a = Math.sin(flap) * 13;
    c.fillStyle = m < 0 ? '#2d2540' : '#17131f';
    c.beginPath();
    c.moveTo(2, -22); c.quadraticCurveTo(12 * m, -40 - a, 36 * m, -34 - a); c.lineTo(30 * m, -26 - a); c.lineTo(33 * m, -20 - a); c.quadraticCurveTo(16 * m, -14, 6, -10);
    c.fill();
  }
  c.fillStyle = '#17131f';
  c.beginPath(); c.ellipse(2, -15, 15, 14, 0.35, 0, 7); c.fill();
  c.fillStyle = '#322949';
  c.beginPath(); c.ellipse(7, -13, 10, 7.5, 0.6, 0, 7); c.fill();
  c.save();
  c.translate(-7, -27);
  c.rotate(-peck * 0.85);
  c.fillStyle = '#17131f';
  c.beginPath(); c.arc(0, 0, 10.5, 0, 7); c.fill();
  c.beginPath(); c.moveTo(1, -9); c.lineTo(8, -17); c.lineTo(8, -7); c.fill();
  c.fillStyle = '#ffab2e';
  c.beginPath(); c.moveTo(-8, -4.5); c.lineTo(-24, 1); c.lineTo(-8, 5); c.fill();
  c.fillStyle = '#c97812';
  c.fillRect(-18, 0.4, 10, 1.2);
  c.fillStyle = '#fff3a8';
  c.beginPath(); c.arc(-3, -2, scared ? 5 : 4, 0, 7); c.fill();
  c.fillStyle = '#17131f';
  c.beginPath(); c.arc(-4, -1.6, scared ? 1.4 : 2, 0, 7); c.fill();
  if (!scared) { c.strokeStyle = '#17131f'; c.lineWidth = 3; c.beginPath(); c.moveTo(-9, -6.5); c.lineTo(2, -4); c.stroke(); }
  if (big) {
    c.fillStyle = '#d8362f';
    c.beginPath(); c.moveTo(-9, -6); c.quadraticCurveTo(0, -17, 10, -5); c.lineTo(12, -1); c.quadraticCurveTo(0, -11, -10, -3); c.fill();
  }
  if (bulb) lamp(c, -24, 0, bulb, 1);
  c.restore();
  c.strokeStyle = '#ffab2e';
  c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(-2, -3); c.lineTo(-3, 1); c.moveTo(6, -3); c.lineTo(6, 1); c.stroke();
  c.restore();
}

export function tit(c, k, o = {}) {
  const { awake = false, breath = 0, flap = 0 } = o;
  c.save();
  c.scale(k, k);
  c.fillStyle = '#4b3542';
  c.save(); c.translate(11, -12); c.rotate(-0.5); c.fillRect(0, -2, 20, 4.4); c.restore();
  c.fillStyle = '#fffaf2';
  c.beginPath(); c.ellipse(0, -13 - breath * 0.4, 15 + breath * 0.5, 13.6 + breath * 0.5, 0, 0, 7); c.fill();
  c.fillStyle = '#b98577';
  c.save(); c.translate(7, -12); c.rotate(flap ? Math.sin(flap) * 1.1 - 0.5 : 0.35);
  c.beginPath(); c.ellipse(4, 0, 9, 5, 0, 0, 7); c.fill(); c.restore();
  c.fillStyle = '#ffb9b0';
  c.beginPath(); c.arc(-11, -10, 2.6, 0, 7); c.arc(3, -10, 2.6, 0, 7); c.fill();
  c.strokeStyle = c.fillStyle = '#2a1c2b';
  if (awake) { c.beginPath(); c.arc(-9, -15, 2.2, 0, 7); c.arc(1, -15, 2.2, 0, 7); c.fill(); }
  else { c.lineWidth = 1.7; c.beginPath(); c.arc(-9, -15.5, 2.5, 0.2, 2.94); c.stroke(); c.beginPath(); c.arc(1, -15.5, 2.5, 0.2, 2.94); c.stroke(); }
  c.beginPath(); c.moveTo(-6, -13); c.lineTo(-4, -9.8); c.lineTo(-2, -13); c.fill();
  c.fillStyle = '#e8483d';
  c.beginPath(); c.moveTo(-12, -22); c.quadraticCurveTo(-2, -39, 12, -28); c.quadraticCurveTo(7, -28, 7, -21); c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.roundRect(-14, -24, 23, 5, 2.5); c.fill();
  c.beginPath(); c.arc(12, -27, 3.2, 0, 7); c.fill();
  c.restore();
}

export function lamp(c, x, y, color, k) {
  c.fillStyle = '#2d2540';
  c.fillRect(x - 2.4 * k, y - 1 * k, 4.8 * k, 4.6 * k);
  c.fillStyle = color;
  c.beginPath(); c.ellipse(x, y + 8.6 * k, 4.4 * k, 6 * k, 0, 0, 7); c.fill();
}

export function heart(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y + r);
  c.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.9, y - r * 1.2, x, y - r * 0.35);
  c.bezierCurveTo(x + r * 0.9, y - r * 1.2, x + r * 1.7, y - r * 0.1, x, y + r);
  c.fill();
}
