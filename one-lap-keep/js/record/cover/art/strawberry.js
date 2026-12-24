import { curve, mix, oval, move, ribbon } from '../paper.js';

export const palette = { ground: '#f5b3b0', pop: '#dd3440', light: '#fff4ea', deep: '#1d5240' };

const leaf = curve([[0, 0, 1], [20, -34], [14, -78], [0, -104, 1], [-16, -76], [-20, -32]]);
const seed = curve([[0, -11, 1], [7, 4], [0, 11], [-7, 4]]);
const berry = curve([[0, -118], [100, -136], [172, -72], [158, 44], [82, 156], [0, 204], [-82, 156], [-158, 44], [-172, -72], [-100, -136]]);

export const center = (P, p) => {
  P.cut(curve([[0, -262], [110, -232], [214, -128], [252, -10], [206, 96], [120, 214], [0, 252], [-120, 214], [-206, 96], [-252, -10], [-214, -128], [-110, -232]]), p.light, { lift: 1.5 });
  P.cut(ribbon(curve([[-140, 20], [-196, 4], [-222, -48]], false), 30, 24), p.pop);
  P.cut(ribbon(curve([[140, 30], [186, 62], [196, 12]], false), 30, 24), p.pop);
  P.cut(berry, p.pop, { lift: 1.2 });
  for (const [x, y, r] of [[-96, -52, 0.3], [96, -56, -0.3], [0, -46, 0], [-122, 24, 0.3], [122, 20, -0.3], [-66, 112, 0.2], [66, 114, -0.2], [0, 146, 0], [0, 88, 0]]) {
    P.cut(move(seed, x, y, r, 1.05), mix(p.light, p.ground, 0.25), { lift: 0.3, step: 7 });
  }
  const green = mix(p.deep, p.ground, 0.22);
  P.cut(ribbon(curve([[0, -120], [6, -168], [34, -210]], false), 24, 18), p.deep);
  for (const [r, s] of [[-1.95, 1.15], [1.95, 1.15], [-1.3, 0.95], [1.3, 0.95], [-2.6, 0.82], [2.6, 0.82], [3.14, 0.66]]) {
    P.cut(move(leaf, 0, -128, r, s * 1.1, s), green);
  }
  P.face(0, 22, 56, p, { ink: mix(p.deep, '#101018', 0.35), cheek: mix(p.pop, p.light, 0.42), mouth: 'open' });
};

const small = curve([[0, -20], [22, -24], [31, -6], [20, 22], [0, 38], [-20, 22], [-31, -6], [-22, -24]]);

export const border = (P, p) => {
  P.frame(108, p.light);
  P.around(52, 8, (x, y, i) => {
    const tilt = (P.rnd() - 0.5) * 0.5;
    if (i % 2) {
      P.at(x, y, tilt + (i % 4 === 1 ? 0.5 : -0.5), 0.62, () => {
        P.cut(move(leaf, 4, 44, -0.62, 1), mix(p.deep, p.ground, 0.38));
        P.cut(move(leaf, -4, 44, 0.62, 1), mix(p.deep, p.ground, 0.15));
      });
    } else {
      P.at(x, y + 2, tilt, 1.16, () => {
        P.cut(small, p.pop, { lift: 0.8 });
        for (const [a, b] of [[-12, -2], [12, -2], [0, 12]]) P.cut(oval(a, b, 2.6, 4), p.light, { lift: 0, step: 3 });
        for (const r of [-1.8, 0, 1.8]) P.cut(move(leaf, 0, -18, r, 0.26, 0.24), p.deep, { lift: 0.4 });
      });
    }
  });
};

export const background = (P, p) => {
  const pip = mix(p.ground, p.pop, 0.34);
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) P.cut(move(seed, 40 + c * 118 + (r % 2) * 58, 30 + r * 120, 0.2, 1.7), pip, { lift: 0.35 });
  const slice = (s) => move(curve([[0, -400], [210, -452], [420, -270], [392, 60], [204, 340], [0, 470], [-204, 340], [-392, 60], [-420, -270], [-210, -452]]), 500, 500, -0.07, s);
  P.cut(slice(1), mix(p.ground, p.pop, 0.6), { lift: 1.5, step: 60 });
  P.cut(slice(0.9), mix(p.ground, p.light, 0.4), { lift: 0.6, step: 60 });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    P.cut(move(curve([[-5, 0], [5, 0], [15, -96], [0, -128, 1], [-15, -96]]), 500 + Math.sin(a) * 214, 474 - Math.cos(a) * 252, a, 1), mix(p.ground, p.pop, 0.24), { lift: 0.3 });
  }
  P.cut(move(curve([[0, -210], [120, -190], [170, -40], [104, 130], [0, 236], [-104, 130], [-170, -40], [-120, -190]]), 500, 474, -0.07, 1.08), mix(p.ground, p.light, 0.78), { lift: 0.8 });
};
