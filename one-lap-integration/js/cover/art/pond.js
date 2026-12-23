import { curve, mix, oval, move, ribbon } from '../paper.js';

export const palette = { ground: '#57bcc4', pop: '#ff8d4a', light: '#f0fbf0', deep: '#0e4657' };

const pad = (r, open = 0.2) => [[0, 0], ...oval(0, 0, r, r * 0.94, open, Math.PI * 2 - open)];
const petal = curve([[0, 0, 1], [15, -26], [0, -62, 1], [-15, -26]]);
const lotus = (P, p, s = 1) => {
  for (const r of [-1.25, 1.25, -0.72, 0.72]) P.cut(move(petal, 0, 0, r, s), p.pop, { lift: 0.6 });
  for (const r of [-0.36, 0.36]) P.cut(move(petal, 0, 0, r, s * 0.95), mix(p.pop, p.light, 0.35), { lift: 0.6 });
  P.cut(move(petal, 0, 0, 0, s * 0.82), mix(p.pop, p.light, 0.62), { lift: 0.6 });
};

export const center = (P, p) => {
  P.cut(move(pad(250, 0.17), 0, 4, -0.62), mix(p.deep, p.light, 0.16), { lift: 1.5 });
  for (const a of [0.35, 1.25, 2.2, 3.1, 4, 4.75]) P.cut(ribbon([[Math.cos(a - 0.3) * 60, 4 + Math.sin(a - 0.3) * 60], [Math.cos(a - 0.3) * 226, 4 + Math.sin(a - 0.3) * 212]], 9, 4), mix(p.deep, p.light, 0.32), { lift: 0.2 });
  const water = mix(p.ground, p.light, 0.56);
  P.cut(ribbon(curve([[-120, 96], [-176, 84], [-196, 36]], false), 34, 26), water);
  P.cut(ribbon(curve([[120, 96], [176, 108], [200, 72]], false), 34, 26), water);
  P.cut(curve([[0, -222, 1], [46, -130], [118, -30], [156, 70], [128, 172], [0, 218], [-128, 172], [-156, 70], [-118, -30], [-46, -130]]), water, { lift: 1.3 });
  P.cut(curve([[-124, 116], [-60, 146], [0, 130], [60, 146], [124, 116], [104, 172], [0, 200], [-104, 172]]), mix(p.ground, p.light, 0.22), { lift: 0.5 });
  P.cut(curve([[-58, -72], [-34, -98], [-24, -78], [-62, -14], [-86, -2], [-86, -28]]), p.light, { lift: 0.3 });
  P.face(0, 52, 56, p, { cheek: mix(p.pop, p.light, 0.25), mouth: 'open' });
  P.at(54, -118, 0.42, 1.12, () => lotus(P, p));
};

const wave = (P, depth, amp, n, color, shift) => {
  const rot = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  for (const side of [1, 3, 0, 2]) P.at(500, 500, rot[side], 1, () => {
    const c = [[-530, -530, 1], [530, -530, 1]];
    for (let i = n; i >= 0; i--) c.push([-530 + (1060 * i) / n, -500 + depth + ((i + shift) % 2 ? amp : -amp) * (0.8 + P.rnd() * 0.4), i % n ? 0 : 1]);
    P.cut(curve(c), color, { step: 24 });
  });
};

export const border = (P, p) => {
  wave(P, 110, 15, 14, mix(p.ground, p.light, 0.5), 0);
  wave(P, 82, 13, 16, mix(p.deep, p.light, 0.24), 1);
  wave(P, 26, 9, 18, mix(p.deep, p.ground, 0.12), 0);
  P.around(60, 5, (x, y, i) => {
    P.at(x, y, P.rnd() * 6, 1, () => P.cut(pad(i % 2 ? 34 : 45, 0.24), mix(p.deep, p.light, i % 2 ? 0.5 : 0.62)));
    if (i % 2 === 0) P.at(x, y + 16, (P.rnd() - 0.5) * 0.3, 0.72, () => lotus(P, p));
  });
};

const ring = (P, p, x, y, list) => list.forEach(([r, t], i) => {
  const wob = Array.from({ length: 14 }, (_, k) => {
    const a = (k / 14) * Math.PI * 2, d = r * (0.97 + P.rnd() * 0.06);
    return [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.96];
  });
  P.cut(curve(wob), mix(p.ground, i % 2 ? p.light : p.deep, t), { lift: 0.7, step: 38 });
});

const koi = (P, p, x, y, r, s) => P.at(x, y, r, s, () => {
  const c = mix(p.pop, p.ground, 0.3);
  P.cut(curve([[60, 0, 1], [112, -36], [96, 0], [112, 36]]), mix(c, p.light, 0.4), { lift: 0.4 });
  P.cut(curve([[-84, 0], [-50, -30], [10, -26], [70, 0, 1], [10, 26], [-50, 30]]), c, { lift: 0.6 });
  P.cut(oval(-20, 0, 20, 17), mix(c, p.light, 0.6), { lift: 0.2 });
});

export const background = (P, p) => {
  ring(P, p, 890, 850, [[330, 0.12], [262, 0.2], [190, 0.06], [118, 0.3]]);
  ring(P, p, 120, 800, [[250, 0.1], [180, 0.22], [104, 0.06]]);
  ring(P, p, 500, 440, [[452, 0.14], [384, 0.24], [312, 0.06], [236, 0.36], [150, 0.02]]);
  koi(P, p, 196, 590, -1.1, 1.05);
  koi(P, p, 806, 560, 2.2, 0.9);
  for (const [x, y, r, a] of [[200, 226, 78, 0.7], [292, 158, 40, 2.6], [806, 226, 64, 2.2], [850, 330, 36, 4], [170, 850, 60, 5.6], [840, 860, 74, 3.8]]) P.at(x, y, a, 1, () => P.cut(pad(r, 0.24), mix(p.deep, p.ground, 0.5), { lift: 1 }));
};
