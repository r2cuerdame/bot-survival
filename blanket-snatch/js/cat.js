const INK = '#2b2140';
export const COATS = [
  { fur: '#f5a14a', dark: '#d97c28', belly: '#ffe0b0' },
  { fur: '#f3eee6', dark: '#8d8799', belly: '#ffffff' },
  { fur: '#6d6a86', dark: '#47445f', belly: '#a9a6c0' },
];

export function cat(c, k, coat, o = {}) {
  const { puff = 0, mood = 'sleep', clock = 0, bubble = true } = o;
  const w = 45 * (1 + puff * 0.13), h = 29 * (1 + puff * 0.42), up = puff * 7;
  c.save();
  c.scale(k, k);
  c.lineJoin = c.lineCap = 'round';
  c.fillStyle = '#1a143044';
  c.beginPath(); c.ellipse(0, 21, 49 - puff * 9, 13 - puff * 3, 0, 0, 7); c.fill();
  c.translate(0, -up);
  c.strokeStyle = INK; c.lineWidth = 15;
  const tail = () => { c.beginPath(); c.moveTo(34, 12); c.quadraticCurveTo(62, 14, 55, -7 + Math.sin(clock * 2) * 3); c.stroke(); };
  tail(); c.strokeStyle = coat.dark; c.lineWidth = 9; tail();
  c.strokeStyle = INK; c.lineWidth = 4;
  c.fillStyle = coat.fur;
  c.beginPath(); c.ellipse(4, 15 - h * 0.85, w, h, 0, 0, 7); c.fill(); c.stroke();
  c.save(); c.clip();
  c.fillStyle = coat.dark;
  for (const x of [2, 20, 38]) { c.beginPath(); c.ellipse(x, 15 - h * 1.85, 5, h * 0.55, 0.12, 0, 7); c.fill(); }
  c.fillStyle = coat.belly;
  c.beginPath(); c.ellipse(4, 19, w * 0.7, h * 0.42, 0, 0, 7); c.fill();
  c.restore();
  c.save();
  c.translate(-22, -2 - puff * 3);
  if (mood === 'awake') c.scale(1.12, 1.12);
  c.fillStyle = coat.fur;
  for (const m of [-1, 1]) { c.beginPath(); c.moveTo(m * 21, -4); c.lineTo(m * 20, -27); c.lineTo(m * 5, -17); c.closePath(); c.fill(); c.stroke(); }
  c.beginPath(); c.ellipse(0, 0, 24, 19, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = coat.dark;
  c.beginPath(); c.ellipse(0, -14, 3, 5, 0, 0, 7); c.fill();
  c.fillStyle = coat.belly;
  c.beginPath(); c.ellipse(0, 8, 11, 7, 0, 0, 7); c.fill();
  c.strokeStyle = INK; c.lineWidth = 2.6;
  if (mood === 'awake') for (const m of [-1, 1]) {
    c.fillStyle = '#fff'; c.beginPath(); c.arc(m * 10, -3, 7.5, 0, 7); c.fill(); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.arc(m * 10, -3, 2.4, 0, 7); c.fill();
  } else for (const m of [-1, 1]) {
    c.beginPath();
    if (mood === 'cross') { c.moveTo(m * 15, -6); c.lineTo(m * 6, -1); c.lineTo(m * 14, 2); }
    else c.arc(m * 10, -3, 5, 0.25, Math.PI - 0.25);
    c.stroke();
  }
  c.fillStyle = '#ff8b94';
  c.beginPath(); c.ellipse(0, 4, 3.4, 2.4, 0, 0, 7); c.fill();
  if (mood === 'awake') { c.fillStyle = '#a8324a'; c.beginPath(); c.ellipse(0, 12, 5, 5.5, 0, 0, 7); c.fill(); c.stroke(); }
  if (mood === 'sleep' && bubble) {
    const r = 3 + puff * 15;
    c.fillStyle = puff > 0.78 ? '#ffe27acc' : '#bfeaff99'; c.strokeStyle = '#ffffff'; c.lineWidth = 2;
    c.beginPath(); c.arc(-4 - r * 0.8, 6 + r * 0.75, r, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(-4 - r * 1.15, 6 + r * 0.4, r * 0.22, 0, 7); c.fill();
  }
  c.restore();
  c.restore();
}
