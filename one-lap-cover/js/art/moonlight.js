import { curve, mix, oval, move, ribbon } from '../paper.js';

export const palette = { ground: '#4a5cb8', pop: '#ffcb47', light: '#f3efff', deep: '#1a1f50' };

const crescent = (R, dx, r) => {
  const x = (R * R - r * r + dx * dx) / (2 * dx), y = Math.sqrt(R * R - x * x);
  const a = Math.atan2(y, x), b = Math.atan2(y, x - dx);
  return oval(0, 0, R, R, a, Math.PI * 2 - a).concat(oval(dx, 0, r, r, Math.PI * 2 - b, b).slice(1, -1));
};
const star = (r, q = 0.46) => Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 - Math.PI / 2, d = i % 2 ? r * q : r;
  return [Math.cos(a) * d, Math.sin(a) * d];
});

export const center = (P, p) => {
  P.cut(curve([[60, -256], [168, -206], [196, -120], [206, 20], [212, 130], [150, 214], [20, 256], [-110, 236], [-214, 140], [-252, 0], [-222, -130], [-120, -226]]), p.light, { lift: 1.5 });
  P.at(0, 0, -0.32, 1, () => {
    P.cut(crescent(218, 128, 166), p.pop, { lift: 1.3 });
    for (const [x, y, r] of [[-60, -164, 17], [-176, 46, 13], [-28, 176, 20], [-112, 134, 10]]) P.cut(oval(x, y, r, r * 0.86), mix(p.pop, p.light, 0.42), { lift: 0.25 });
  });
  P.at(-112, -8, -0.06, 0.98, () => P.face(0, 0, 47, p, { cheek: mix(p.pop, '#f0705a', 0.42), mouth: 'smile' }));
  const thread = mix(p.deep, p.ground, 0.4);
  P.cut(ribbon([[58, -176], [60, -90]], 5), thread, { lift: 0.2 });
  P.cut(move(star(44), 60, -56, 0.16), p.deep);
  P.cut(ribbon([[128, -150], [134, 20]], 5), thread, { lift: 0.2 });
  P.cut(move(star(36), 136, 48, -0.2), mix(p.pop, p.deep, 0.12));
};

const lit = (r, t) => {
  const waxing = t < 0.5, k = Math.cos(t * Math.PI * 2);
  const half = oval(0, 0, r, r, -Math.PI / 2, Math.PI / 2);
  const back = half.slice().reverse().map(([x, y]) => [x * k, y]);
  return half.concat(back.slice(1, -1)).map(([x, y]) => [waxing ? x : -x, y]);
};

export const border = (P, p) => {
  P.frame(104, p.deep);
  P.around(50, 8, (x, y, i) => {
    const t = ((i % 14) + 0.5) / 14;
    P.at(x, y, 0.22, 1, () => {
      P.cut(oval(0, 0, 36), mix(p.deep, p.ground, 0.45), { lift: 0.5 });
      P.cut(lit(36, t), mix(p.pop, p.light, 0.2), { lift: 0.4, step: 11 });
    });
  });
};

export const background = (P, p) => {
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2, w = Math.PI / n / 1.7;
    P.cut([[500 + Math.cos(a - w * 0.4) * 250, 440 + Math.sin(a - w * 0.4) * 250], [500 + Math.cos(a - w) * 940, 440 + Math.sin(a - w) * 940], [500 + Math.cos(a + w) * 940, 440 + Math.sin(a + w) * 940], [500 + Math.cos(a + w * 0.4) * 250, 440 + Math.sin(a + w * 0.4) * 250]], mix(p.ground, p.light, i % 2 ? 0.24 : 0.14), { lift: 0.5, step: 70 });
  }
  P.cut(oval(500, 440, 352), mix(p.ground, p.light, 0.42), { lift: 1.2 });
  P.cut(oval(500, 440, 308), mix(p.ground, p.light, 0.7), { lift: 0.9 });
  for (const [x, y, r] of [[300, 330, 44], [690, 300, 34], [728, 420, 56], [292, 560, 30], [640, 650, 46], [400, 190, 26], [560, 178, 18]]) P.cut(oval(x, y, r, r * 0.88), mix(p.ground, p.light, 0.54), { lift: 0.25 });
};
