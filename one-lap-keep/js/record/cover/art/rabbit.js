import { curve, mix, oval, move, ribbon } from '../paper.js';

export const palette = { ground: '#8fcf9d', pop: '#ee6f86', light: '#fffaf0', deep: '#24414f' };

const ear = curve([[-26, 0], [-44, -70], [-34, -146], [0, -186], [34, -146], [44, -70], [26, 0]]);
const inner = curve([[-12, -14], [-24, -74], [-17, -132], [0, -156], [17, -132], [24, -74], [12, -14]]);

export const center = (P, p) => {
  P.cut(curve([[-84, -276], [-20, -250], [14, -190], [70, -226], [150, -216], [188, -140], [160, -76], [178, -10], [150, 66], [180, 130], [198, 196], [128, 252], [0, 262], [-128, 252], [-168, 190], [-146, 80], [-176, -10], [-154, -84], [-138, -180], [-126, -252]]), mix(p.pop, p.ground, 0.12), { lift: 1.5 });
  const fur = p.light, shade = mix(p.light, p.ground, 0.28);
  P.cut(oval(122, 176, 40, 36), shade);
  P.at(-62, -92, -0.16, 0.84, () => { P.cut(ear, fur); P.cut(inner, mix(p.pop, p.light, 0.25), { lift: 0.4 }); });
  P.at(60, -90, 0.3, 0.84, () => {
    P.cut(curve([[-26, 0], [-42, -58], [-38, -112], [38, -118], [44, -60], [26, 0]]), fur);
    P.cut(curve([[-12, -14], [-22, -66], [-18, -104], [18, -108], [22, -60], [12, -14]]), mix(p.pop, p.light, 0.25), { lift: 0.4 });
    P.cut(curve([[-40, -124, 1], [4, -140], [44, -116, 1], [74, -58], [54, -18], [20, -46], [-14, -90]]), shade, { lift: 0.9 });
  });
  P.cut(curve([[0, 20], [92, 60], [126, 150], [98, 218], [0, 228], [-98, 218], [-126, 150], [-92, 60]]), fur);
  P.cut(oval(0, 160, 66, 58), shade, { lift: 0.4 });
  P.cut(oval(-62, 216, 50, 24), fur);
  P.cut(oval(62, 216, 50, 24), fur);
  P.cut(curve([[0, -116], [88, -100], [142, -34], [120, 42], [0, 68], [-120, 42], [-142, -34], [-88, -100]]), fur, { lift: 1.2 });
  P.face(0, -30, 60, p, { cheek: mix(p.pop, p.light, 0.3), mouth: null });
  P.cut(curve([[-14, -8], [14, -8], [0, 8, 1]]), p.pop, { lift: 0.3 });
  P.cut(ribbon(oval(-12, 6, 12, 13, 0.1, Math.PI - 0.1), 6), p.deep, { lift: 0.2, step: 7 });
  P.cut(ribbon(oval(12, 6, 12, 13, 0.1, Math.PI - 0.1), 6), p.deep, { lift: 0.2, step: 7 });
  P.at(-44, 108, 0.55, 1, () => P.cut(oval(0, 0, 24, 40), fur, { lift: 0.8 }));
  P.at(44, 108, -0.55, 1, () => P.cut(oval(0, 0, 24, 40), fur, { lift: 0.8 }));
};

export const border = (P, p) => {
  P.around(66, 5, (x, y, i, side, corner) => {
    if (corner) return;
    P.at(x, y, [Math.PI, -Math.PI / 2, 0, Math.PI / 2][side], 1, () => {
      for (const s of [-1, 1]) P.at(s * 22, -4, s * (0.2 + P.rnd() * 0.12), 0.42, () => { P.cut(ear, p.light); P.cut(inner, p.pop, { lift: 0.4 }); });
    });
  });
  P.frame(84, p.pop);
  const dir = [Math.PI / 2, Math.PI, -Math.PI / 2, 0];
  P.around(40, 13, (x, y, i, side, corner) => {
    const s = corner ? 0 : i % 2 ? 11 : -11;
    P.at(x + (side % 2 ? s : 0), y + (side % 2 ? 0 : s), dir[side] + (corner ? -0.7 : 0), 0.62, () => {
      P.cut(curve([[0, -2], [15, 8], [15, 24], [0, 20], [-15, 24], [-15, 8]]), p.deep, { lift: 0.4, step: 8 });
      for (const [a, b] of [[-17, -8], [0, -18], [17, -8]]) P.cut(oval(a, b, 7, 9), p.deep, { lift: 0.3, step: 6 });
    });
  });
};

const blades = (P, base, height, color, step = 46) => {
  const pts = [[-30, 1040, 1]];
  for (let x = -30; x < 1030; x += step) {
    const h = height * (0.65 + P.rnd() * 0.6);
    pts.push([x, base], [x + step * (0.4 + P.rnd() * 0.3), base - h], [x + step * 0.98, base]);
  }
  pts.push([1030, 1040, 1]);
  P.cut(pts, color, { step: 60, jit: 5 });
};

export const background = (P, p) => {
  const sky = mix(p.ground, p.light, 0.3);
  P.cut([[-20, -20], [1020, -20], [1020, 1020], [-20, 1020]], sky, { lift: 0 });
  P.cut(curve([[90, 250], [130, 190], [220, 178], [262, 226], [250, 268], [120, 276]]), mix(sky, p.light, 0.6), { lift: 0.6 });
  P.cut(curve([[770, 160], [830, 112], [900, 130], [930, 186], [880, 214], [780, 208]]), mix(sky, p.light, 0.6), { lift: 0.6 });
  blades(P, 700, 90, mix(p.ground, p.light, 0.12));
  const fur = mix(p.light, p.ground, 0.1), pink = mix(p.pop, p.light, 0.5);
  for (const s of [-1, 1]) P.at(500 + s * 168, 640, s * 0.23, [2.7, 2.9], () => { P.cut(ear, fur, { lift: 1.3 }); P.cut(inner, pink, { lift: 0.6 }); });
  P.cut(oval(500, 760, 330, 200), fur, { lift: 1.2 });
  blades(P, 750, 120, p.ground, 52);
  blades(P, 870, 120, mix(p.ground, p.deep, 0.2), 58);
};
