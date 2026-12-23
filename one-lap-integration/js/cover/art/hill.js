import { curve, mix, oval, move, ribbon } from '../paper.js';

export const palette = { ground: '#ffd566', pop: '#ee6348', light: '#fffbe8', deep: '#285c3a' };

const flower = (P, x, y, r, petal, heart) => {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + P.rnd() * 0.2;
    P.cut(move(oval(0, -r * 0.62, r * 0.42, r * 0.52), x, y, a), petal, { lift: 0.5 });
  }
  P.cut(oval(x, y, r * 0.36), heart, { lift: 0.4, step: 7 });
};

export const center = (P, p) => {
  const green = mix(p.deep, p.light, 0.46);
  P.cut(curve([[-70, -262], [40, -250], [150, -218], [190, -110], [246, 30], [262, 190], [210, 248], [-210, 248], [-262, 190], [-244, 20], [-186, -110], [-150, -224]]), p.light, { lift: 1.5 });
  for (const [x, top, bend] of [[-84, -178, -18], [10, -204, 10], [100, -156, 22]]) P.cut(ribbon(curve([[x * 0.8, -10], [x * 0.9 + bend * 0.4, -80], [x, top]], false), 13, 10), p.deep, { lift: 0.5 });
  P.cut(curve([[-216, 206, 1], [-196, 80], [-128, -36], [0, -88], [128, -36], [196, 80], [216, 206, 1], [100, 216], [0, 210], [-100, 216]]), green, { lift: 1.3 });
  P.cut(curve([[-128, -36], [0, -88], [128, -36], [166, 22], [128, -2, 1], [104, 36], [68, -8, 1], [36, 24], [0, -14, 1], [-38, 26], [-70, -8, 1], [-106, 36], [-130, -2, 1], [-166, 22]]), mix(p.deep, p.light, 0.2), { lift: 0.6 });
  P.face(0, 86, 62, p, { ink: mix(p.deep, '#101018', 0.4), cheek: mix(p.pop, p.light, 0.3) });
  flower(P, -86, -186, 50, p.pop, p.light);
  flower(P, 12, -204, 42, mix(p.pop, p.light, 0.5), p.deep);
  flower(P, 104, -160, 47, p.pop, p.light);
  for (const [x, y] of [[-150, 160], [154, 150]]) flower(P, x, y, 21, p.light, p.pop);
};

export const border = (P, p) => {
  const rot = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  const lawn = (base, tall, step, color) => {
    for (const side of [0, 1, 3, 2]) P.at(500, 500, rot[side], 1, () => {
      const pts = [[-530, -530], [530, -530]];
      for (let x = 530; x > -530; x -= step) {
        const h = tall * (0.55 + P.rnd() * 0.75);
        pts.push([x, -500 + base], [x - step * (0.3 + P.rnd() * 0.4), -500 + base + h]);
      }
      pts.push([-530, -500 + base]);
      P.cut(pts, color, { step: 50, jit: 3 });
    });
  };
  lawn(70, 58, 34, mix(p.deep, p.light, 0.42));
  lawn(50, 50, 40, mix(p.deep, p.light, 0.14));
  P.around(44, 7, (x, y, i) => flower(P, x + (P.rnd() - 0.5) * 16, y + (P.rnd() - 0.5) * 12, i % 2 ? 27 : 39, i % 2 ? p.light : p.pop, i % 2 ? p.pop : p.light));
};

const tree = (P, p, x, y, s, t) => P.at(x, y, 0, s, () => {
  P.cut(ribbon([[0, 10], [0, -70]], 16, 11), mix(p.deep, p.pop, 0.4), { lift: 0.5 });
  P.cut(curve([[0, -190], [52, -160], [64, -100], [30, -56], [-30, -56], [-64, -100], [-52, -160]]), mix(p.ground, p.deep, t), { lift: 0.9 });
});
const slope = (P, line, color) => P.cut([[-30, 1040], ...curve(line, false), [1030, 1040]], color, { lift: 1.3, step: 54 });

export const background = (P, p) => {
  const cloud = mix(p.ground, p.light, 0.66);
  P.cut(oval(716, 236, 128), mix(p.ground, p.pop, 0.28), { lift: 0.8 });
  P.cut(curve([[130, 250], [160, 200], [226, 196], [262, 160], [330, 172], [352, 222], [400, 250], [260, 268]]), cloud, { lift: 0.9 });
  P.cut(curve([[720, 316], [760, 276], [820, 270], [866, 292], [910, 322], [820, 334]]), cloud, { lift: 0.9 });
  slope(P, [[-30, 470], [140, 380], [330, 440], [540, 520], [760, 400], [1030, 460]], mix(p.ground, p.deep, 0.24));
  tree(P, p, 190, 420, 0.8, 0.5);
  tree(P, p, 262, 446, 0.56, 0.42);
  tree(P, p, 800, 424, 0.86, 0.52);
  slope(P, [[-30, 640], [180, 610], [420, 500], [640, 540], [860, 640], [1030, 600]], mix(p.ground, p.deep, 0.4));
  tree(P, p, 846, 660, 1.05, 0.68);
  slope(P, [[-30, 720], [200, 680], [480, 760], [760, 690], [1030, 740]], mix(p.ground, p.deep, 0.55));
  P.cut(curve([[400, 1040, 1], [470, 940], [620, 880], [560, 800], [660, 722], [676, 726], [620, 800], [720, 880], [600, 950], [580, 1040, 1]]), mix(p.ground, p.light, 0.45), { lift: 0.3 });
  for (const [x, y] of [[170, 780], [250, 850], [840, 800], [760, 860], [140, 880]]) flower(P, x, y, 22, cloud, mix(p.ground, p.pop, 0.6));
};
