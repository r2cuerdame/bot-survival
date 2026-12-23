import { BAR, AIR, SLOT } from './core.js';

const TAU = Math.PI * 2;
const MID = AIR / 2 / SLOT;
const INK = '#3b1d3f';
const PAPER = '#fff4dc';
const SUN = '#ffc53a';
const CORAL = '#ff5d45';
const NOTE = [['#ffc53a', '#ffe08a'], ['#ff7d66', '#ffb09c'], ['#7fe0d0', '#c0f5ea']];
export const INNER = 0.34;
export const OUTER = 0.95;
const GAP = OUTER - INNER;

export const radius = (q, n) => INNER + (GAP * Math.min(q, n)) / n;

export function dots(g, rings, r0, wide, style) {
  rings.forEach((r, i) => {
    const base = r0 + (i + 0.5) * wide;
    const n = r.bars * BAR;
    const arc = Math.min(TAU / n, 0.42) * 0.3;
    const how = style(i, r);
    if (!how) return;
    g.strokeStyle = how.line;
    g.lineWidth = how.thin;
    g.beginPath();
    g.arc(0, 0, base, 0, TAU);
    g.stroke();
    g.lineCap = 'round';
    for (const [slot, deg] of r.notes) {
      const a = ((slot + MID) / n) * TAU - Math.PI / 2;
      const q = base + ((deg - 3) / 6) * wide * 0.42;
      const on = how.lit === undefined || slot + MID < how.lit * n;
      g.strokeStyle = on ? how.note : how.off;
      g.lineWidth = how.fat;
      g.beginPath();
      g.arc(0, 0, q, a - arc, a + arc);
      g.stroke();
    }
  });
}

function face(g, r, kick) {
  g.fillStyle = SUN;
  g.strokeStyle = INK;
  g.lineWidth = r * 0.07;
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = PAPER;
  g.lineWidth = r * 0.06;
  for (const x of [-0.24, 0.24]) {
    g.beginPath();
    g.ellipse(x * r, -r * 0.42, r * 0.14, r * (0.36 + kick * 0.04), x * 0.5, 0, TAU);
    g.fill();
    g.stroke();
  }
  g.beginPath();
  g.ellipse(0, r * 0.16, r * 0.5, r * 0.42, 0, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = INK;
  for (const x of [-0.2, 0.2]) {
    g.beginPath();
    g.arc(x * r, r * 0.08, r * 0.06, 0, TAU);
    g.fill();
  }
  g.fillStyle = CORAL;
  g.beginPath();
  g.arc(0, r * 0.22, r * 0.05, 0, TAU);
  g.fill();
}

export function paintDisc(g, x, y, R, rot, rec, o = {}) {
  const n = rec.rings.length;
  const done = o.done ?? (rec.proven ? n : 0);
  const kick = o.kick || 0;
  const wide = (GAP * R) / n;
  const cut = done > 0 ? radius(done, n) * R : 0;
  const whole = done >= n;
  g.save();
  g.translate(x, y);
  g.fillStyle = 'rgba(59,29,63,.24)';
  g.beginPath();
  g.arc(R * 0.03, R * 0.05, R * 1.01, 0, TAU);
  g.fill();
  g.fillStyle = whole ? '#2a1535' : '#dcc7ab';
  g.strokeStyle = INK;
  g.lineWidth = Math.max(1.6, Math.min(4, R * 0.02));
  g.beginPath();
  g.arc(0, 0, R, 0, TAU);
  g.fill();
  g.stroke();
  if (cut && !whole) {
    g.fillStyle = '#2a1535';
    g.beginPath();
    g.arc(0, 0, cut, 0, TAU);
    g.fill();
  }
  if (cut) {
    const top = whole ? R * 0.985 : cut;
    g.save();
    g.beginPath();
    g.arc(0, 0, top, 0, TAU);
    g.clip();
    for (const [a, w, c] of [[-2.25, 0.5, 0.16], [-1.98, 0.16, 0.14], [0.85, 0.42, 0.11]]) {
      g.fillStyle = `rgba(255,214,190,${c})`;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, top, a, a + w);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
  g.rotate(rot);
  const at = Math.floor(done);
  const thin = Math.max(0.6, Math.min(1.6, wide * 0.08));
  const fat = Math.max(1.6, Math.min(9, wide * 0.42));
  dots(g, rec.rings, INNER * R, wide, (i, r) => {
    const lit = whole || i < at ? undefined : i === at && done > 0 ? done - at : 0;
    const on = lit === undefined;
    return { line: on || lit > 0 ? 'rgba(255,226,190,.2)' : 'rgba(110,74,70,.3)', thin, fat, note: NOTE[r.voice][0], off: 'rgba(110,74,70,.5)', lit };
  });
  if (o.marks) {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const m of o.marks) {
      const a = m.turn * TAU - Math.PI / 2;
      const r = (INNER + GAP * ((m.ring + 0.5) / n)) * R;
      g.save();
      g.rotate(a);
      g.strokeStyle = PAPER;
      g.lineWidth = Math.max(1.4, R * 0.008);
      g.beginPath();
      g.moveTo(r - wide * 0.7, -wide * 0.25);
      g.lineTo(r - wide * 0.1, wide * 0.2);
      g.lineTo(r + wide * 0.15, -wide * 0.2);
      g.lineTo(r + wide * 0.75, wide * 0.3);
      g.stroke();
      g.restore();
    }
  }
  if (whole) {
    g.strokeStyle = SUN;
    g.lineWidth = Math.max(1.4, R * 0.022);
    g.beginPath();
    g.arc(0, 0, R * 0.972, 0, TAU);
    g.stroke();
  }
  const L = R * (INNER - 0.055) * (1 + kick * 0.03);
  if (whole) face(g, L, kick);
  else {
    g.fillStyle = '#efe2cc';
    g.strokeStyle = 'rgba(59,29,63,.55)';
    g.lineWidth = Math.max(1.2, R * 0.012);
    g.setLineDash([R * 0.05, R * 0.045]);
    g.beginPath();
    g.arc(0, 0, L, 0, TAU);
    g.fill();
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = INK;
    g.beginPath();
    g.arc(0, 0, R * 0.03, 0, TAU);
    g.fill();
  }
  if (o.crack !== undefined && o.crack !== null) {
    g.rotate(o.crack * TAU - Math.PI / 2);
    g.lineJoin = 'miter';
    for (const [c, w] of [[INK, 0.034], [CORAL, 0.014]]) {
      g.strokeStyle = c;
      g.lineWidth = Math.max(c === INK ? 3 : 1.2, R * w);
      g.beginPath();
      g.moveTo(R * 0.36, -R * 0.02);
      [0.48, 0.58, 0.7, 0.82, 0.92, 1.005].forEach((q, i) => g.lineTo(R * q, R * (i % 2 ? -0.035 : 0.04)));
      g.stroke();
    }
  }
  g.restore();
}
