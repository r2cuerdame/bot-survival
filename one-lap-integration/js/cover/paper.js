const TAU = Math.PI * 2;

export const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const seedOf = (text) => {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
};

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => {
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
};

export const oval = (x, y, rx, ry = rx, from = 0, to = TAU) => {
  const n = Math.max(12, Math.round((Math.abs(to - from) / TAU) * 72));
  const full = Math.abs(to - from) >= TAU - 1e-6;
  return Array.from({ length: full ? n : n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
  });
};

export const curve = (c, closed = true, seg = 9) => {
  const n = c.length, out = [];
  const get = (i) => (closed ? c[(i + n) % n] : c[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const b = get(i), d = get(i + 1);
    const a = b[2] ? b : get(i - 1), e = d[2] ? d : get(i + 2);
    for (let k = 0; k < seg; k++) {
      const t = k / seg, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t3)));
    }
  }
  if (!closed) out.push(c[n - 1].slice(0, 2));
  return out;
};

export const ribbon = (line, w, tip = w) => {
  const L = [], R = [];
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const h = (w + ((tip - w) * i) / (line.length - 1)) / 2;
    const nx = (-(b[1] - a[1]) / d) * h, ny = ((b[0] - a[0]) / d) * h;
    L.push([p[0] + nx, p[1] + ny]);
    R.unshift([p[0] - nx, p[1] - ny]);
  });
  return L.concat(R);
};

export const move = (pts, x, y, rot = 0, sx = 1, sy = sx) => {
  const c = Math.cos(rot), s = Math.sin(rot);
  return pts.map(([a, b]) => [x + a * sx * c - b * sy * s, y + a * sx * s + b * sy * c]);
};

const facet = (pts, step, jit, rnd) => {
  const n = pts.length;
  const dense = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const cuts = Math.max(1, Math.ceil(d / (step * 2.6)));
    for (let k = 0; k < cuts; k++) dense.push([a[0] + ((b[0] - a[0]) * k) / cuts, a[1] + ((b[1] - a[1]) * k) / cuts, k === 0]);
  }
  const out = [];
  let since = 1e9, goal = 0;
  for (let i = 0; i < dense.length; i++) {
    const p = dense[i], a = dense[(i - 1 + dense.length) % dense.length], b = dense[(i + 1) % dense.length];
    since += Math.hypot(p[0] - a[0], p[1] - a[1]);
    let turn = Math.abs(Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]));
    if (turn > Math.PI) turn = TAU - turn;
    if (turn < 0.5 && since < goal) continue;
    out.push([p[0] + (rnd() - 0.5) * jit, p[1] + (rnd() - 0.5) * jit]);
    since = 0;
    goal = step * (0.6 + rnd() * 0.8);
  }
  return out;
};

let tile = null;
const grain = () => {
  if (tile) return tile;
  const S = 320, r = rng(77);
  tile = document.createElement('canvas');
  tile.width = tile.height = S;
  const g = tile.getContext('2d');
  const im = g.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = r() < 0.5 ? 0 : 255;
    im.data[i * 4 + 3] = r() * 30;
  }
  g.putImageData(im, 0, 0);
  g.lineWidth = 1;
  for (let i = 0; i < 190; i++) {
    const x = r() * S, y = r() * S, a = r() * TAU, d = 6 + r() * 16;
    g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.13)';
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * d * 0.5 + 2, y + Math.sin(a) * d * 0.5, x + Math.cos(a + 0.4) * d, y + Math.sin(a + 0.4) * d);
    g.stroke();
  }
  return tile;
};

export class Paper {
  constructor(ctx, size, seed) {
    this.ctx = ctx;
    this.k = size / 1000;
    this.rnd = rng(seed);
    this.m = [1, 0, 0, 1, 0, 0];
    ctx.setTransform(this.k, 0, 0, this.k, 0, 0);
    this.pattern = ctx.createPattern(grain(), 'repeat');
  }

  at(x, y, rot, scale, draw) {
    const keep = this.m, [a, b, c, d, e, f] = keep;
    const sx = Array.isArray(scale) ? scale[0] : scale, sy = Array.isArray(scale) ? scale[1] : scale;
    const C = Math.cos(rot), S = Math.sin(rot);
    const n = [C * sx, S * sx, -S * sy, C * sy];
    this.m = [a * n[0] + c * n[1], b * n[0] + d * n[1], a * n[2] + c * n[3], b * n[2] + d * n[3], a * x + c * y + e, b * x + d * y + f];
    draw();
    this.m = keep;
  }

  cut(pts, color, { lift = 1, step, jit, edge = true } = {}) {
    const { ctx, k, rnd } = this, [a, b, c, d, e, f] = this.m;
    const real = pts.map(([x, y]) => [a * x + c * y + e, b * x + d * y + f]);
    let len = 0;
    real.forEach((p, i) => { const q = real[(i + 1) % real.length]; len += Math.hypot(q[0] - p[0], q[1] - p[1]); });
    const s = step ?? Math.max(4, Math.min(44, len / 21));
    const q = facet(real, s, jit ?? Math.min(4, s * 0.14), rnd);
    const path = new Path2D();
    q.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])));
    path.closePath();
    ctx.save();
    if (lift) {
      ctx.shadowColor = 'rgba(16,14,34,.36)';
      ctx.shadowBlur = 9 * lift * k;
      ctx.shadowOffsetX = 2.5 * lift * k;
      ctx.shadowOffsetY = 5 * lift * k;
    }
    ctx.fillStyle = color;
    ctx.fill(path);
    ctx.restore();
    if (len < 90) return;
    ctx.save();
    ctx.clip(path);
    this.pattern.setTransform(new DOMMatrix().translate(rnd() * 320, rnd() * 320).rotate(rnd() * 360).scale(1.15));
    ctx.fillStyle = this.pattern;
    ctx.fill(path);
    if (edge) {
      ctx.lineWidth = 5;
      ctx.translate(1.4, 1.8);
      ctx.strokeStyle = 'rgba(255,255,255,.34)';
      ctx.stroke(path);
      ctx.translate(-3, -3.8);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20,10,40,.1)';
      ctx.stroke(path);
    }
    ctx.restore();
  }

  face(x, y, gap, p, { eyes = 'open', mouth = 'smile', cheek = mix(p.pop, p.light, 0.35), size = 1, ink = p.deep } = {}) {
    const s = size;
    for (const side of [-1, 1]) {
      const X = x + side * gap;
      if (cheek) this.cut(oval(X + side * 24 * s, y + 31 * s, 20 * s, 13 * s), cheek, { lift: 0.25 });
      if (eyes === 'open') {
        this.cut(oval(X, y, 13 * s, 17 * s), ink, { lift: 0.25, step: 7 });
        this.cut(oval(X - 4 * s, y - 6 * s, 4.6 * s), p.light, { lift: 0, step: 4 });
      } else {
        this.cut(ribbon(oval(X, y - 6 * s, 21 * s, 15 * s, 0.25, Math.PI - 0.25), 8 * s), ink, { lift: 0.25, step: 9 });
      }
    }
    if (mouth === 'smile') this.cut(ribbon(oval(x, y + 14 * s, 17 * s, 15 * s, 0.2, Math.PI - 0.2), 8 * s), ink, { lift: 0.25, step: 8 });
    if (mouth === 'o') this.cut(oval(x, y + 32 * s, 9 * s, 12 * s), ink, { lift: 0.25, step: 6 });
    if (mouth === 'open') this.cut(oval(x, y + 20 * s, 22 * s, 24 * s, 0, Math.PI), ink, { lift: 0.25, step: 8 });
  }

  frame(width, color, lean = 0.006) {
    const w = width, L = 1040;
    const strip = [[-L / 2, -w / 2], [L / 2, -w / 2], [L / 2, w / 2], [-L / 2, w / 2]];
    const r = () => (this.rnd() - 0.5) * 2 * lean;
    this.cut(move(strip, w / 2 - 6, 500, Math.PI / 2 + r()), color, { step: 40 });
    this.cut(move(strip, 1000 - w / 2 + 6, 500, Math.PI / 2 + r()), color, { step: 40 });
    this.cut(move(strip, 500, w / 2 - 6, r()), color, { step: 40 });
    this.cut(move(strip, 500, 1000 - w / 2 + 6, r()), color, { step: 40 });
  }

  around(inset, per, draw) {
    const span = 1000 - inset * 2, n = per - 1;
    let i = 0;
    for (let k = 0; k < n; k++) draw(inset + (span * k) / n, inset, i++, 0, k === 0);
    for (let k = 0; k < n; k++) draw(1000 - inset, inset + (span * k) / n, i++, 1, k === 0);
    for (let k = 0; k < n; k++) draw(1000 - inset - (span * k) / n, 1000 - inset, i++, 2, k === 0);
    for (let k = 0; k < n; k++) draw(inset, 1000 - inset - (span * k) / n, i++, 3, k === 0);
  }
}
