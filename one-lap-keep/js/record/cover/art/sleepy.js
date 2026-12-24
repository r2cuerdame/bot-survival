import { curve, mix, oval, move, ribbon } from '../paper.js';

export const palette = { ground: '#b8a4de', pop: '#ff976f', light: '#fff6ec', deep: '#42306c' };

const zed = [[-20, -24], [20, -24], [20, -11], [-1, 12], [20, 12], [20, 24], [-20, 24], [-20, 11], [1, -12], [-20, -12]];

export const center = (P, p) => {
  P.cut(curve([[-250, -96, 1], [-262, -168], [-196, -204], [-140, -176, 1], [-124, -252], [-30, -276], [40, -226, 1], [104, -276], [206, -258], [216, -176, 1], [272, -140], [282, -62], [240, -20, 1], [286, 30], [276, 120], [240, 140, 1], [272, 200], [220, 268], [140, 242, 1], [70, 276], [-30, 276], [-70, 244, 1], [-150, 278], [-250, 254], [-246, 160, 1], [-290, 110], [-284, 20], [-240, 0, 1], [-276, -40]]), p.light, { lift: 1.5 });
  const soft = p.light;
  for (const [x, y, r] of [[-196, -64, -2.5], [196, -64, -0.64], [-196, 212, 2.5], [196, 212, 0.64]]) P.at(x, y, r, 1, () => P.cut([[-30, -13], [26, -22], [18, -6], [30, 0], [18, 7], [26, 22], [-30, 13]], p.pop, { lift: 0.7, step: 16 }));
  P.cut(curve([[-206, -74, 1], [-120, -48], [0, -76], [120, -48], [206, -74, 1], [184, 0], [200, 74], [184, 148], [206, 222, 1], [120, 196], [0, 222], [-120, 196], [-206, 222, 1], [-184, 148], [-200, 74], [-184, 0]]), mix(p.ground, p.light, 0.4), { lift: 1.3 });
  for (const x of [-1, 1]) {
    P.cut(ribbon(curve([[x * 134, -44], [x * 148, 74], [x * 134, 192]], false), 17), soft, { lift: 0.2 });
    P.cut(ribbon(curve([[x * 104, -50], [x * 114, 74], [x * 104, 198]], false), 8), soft, { lift: 0.2 });
  }
  for (const [x, y, r] of [[-170, -46, 0.7], [170, -46, 2.44], [-170, 194, -0.7], [170, 194, -2.44]]) P.cut(ribbon([[x, y], [x + Math.cos(r) * 44, y + Math.sin(r) * 40]], 8, 3), mix(p.ground, p.deep, 0.3), { lift: 0.2 });
  P.face(0, 74, 54, p, { eyes: 'shut', mouth: 'o', cheek: mix(p.pop, p.light, 0.42) });
  P.cut(curve([[-104, -40], [-92, -110], [-44, -174], [30, -186], [102, -146], [166, -70], [190, 6], [168, 12], [134, -40], [104, -62], [96, -40], [0, -34]]), p.pop, { lift: 1.2 });
  const band = mix(p.pop, p.light, 0.6);
  P.cut(ribbon(curve([[-86, -104], [0, -128], [92, -92]], false), 20), band, { lift: 0.3 });
  P.cut(ribbon(curve([[-34, -166], [42, -160], [116, -116]], false), 16), band, { lift: 0.3 });
  P.cut(ribbon(curve([[-108, -46], [0, -62], [102, -52]], false), 26), band, { lift: 0.7 });
  P.cut(oval(180, 24, 24, 23), band, { lift: 0.9 });
  P.cut(move(zed, 150, -148, -0.12, 0.8), p.deep);
  P.cut(move(zed, 186, -204, 0.14, 1.05), p.deep);
};

export const border = (P, p) => {
  const rot = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  P.around(96, 21, (x, y, i, side, corner) => {
    if (corner) return;
    P.at(x, y, rot[side] + (P.rnd() - 0.5) * 0.16, 1, () => P.cut([[-13, -20], [13, -20], [15, 34], [5, 27], [0, 37], [-6, 28], [-15, 35]], i % 2 ? p.pop : mix(p.pop, p.light, 0.45), { lift: 0.6, step: 16 }));
  });
  P.frame(98, mix(p.light, p.ground, 0.14));
  P.around(47, 8, (x, y, i) => {
    P.at(x, y - 8, (P.rnd() - 0.5) * 0.24, 1.12, () => {
      if (i % 2) return P.cut(move(zed, 0, 6, 0, 0.62), p.pop, { lift: 0.5, step: 14 });
      P.cut(ribbon(oval(0, -6, 27, 21, 0.2, Math.PI - 0.2), 8), p.deep, { lift: 0.4, step: 10 });
      for (const a of [0.55, Math.PI / 2, Math.PI - 0.55]) P.cut(ribbon([[Math.cos(a) * 27, -6 + Math.sin(a) * 21], [Math.cos(a) * 38, -6 + Math.sin(a) * 34]], 7, 4), p.deep, { lift: 0.3, step: 8 });
    });
  });
};

const fold = (P, line, color, thread, inset = 34) => {
  const top = curve(line, false);
  P.cut([[-30, 1040], ...top, [1030, 1040]], color, { lift: 1.3, step: 54 });
  for (let i = 2; i < top.length - 4; i += 4) {
    const a = top[i], b = top[i + 2];
    P.cut(ribbon([[a[0], a[1] + inset], [b[0], b[1] + inset]], 7), thread, { lift: 0.2, step: 14 });
  }
};

export const background = (P, p) => {
  const pale = mix(p.ground, p.light, 0.62);
  for (const [x, y, s, r] of [[190, 200, 1.5, -0.2], [300, 150, 1, 0.1], [812, 190, 1.7, 0.15], [700, 150, 1.05, -0.15]]) P.cut(move(zed, x, y, r, s), mix(p.ground, p.light, 0.34), { lift: 0.5 });
  fold(P, [[-30, 380], [150, 270], [360, 330], [560, 250], [780, 300], [1030, 220]], mix(p.ground, p.light, 0.3), pale);
  fold(P, [[-30, 500], [170, 530], [400, 420], [640, 500], [840, 410], [1030, 440]], mix(p.ground, p.pop, 0.34), pale);
  for (const [x, y, r] of [[180, 640, 0.1], [820, 560, -0.12]]) {
    P.cut(move([[-52, -52], [52, -52], [52, 52], [-52, 52]], x, y, r), mix(p.ground, p.light, 0.5), { lift: 0.5 });
    P.cut(move([[-26, -26], [26, -26], [26, 26], [-26, 26]], x, y, r + 0.78), mix(p.ground, p.deep, 0.2), { lift: 0.4 });
  }
  fold(P, [[-30, 760], [180, 720], [420, 640], [640, 690], [860, 640], [1030, 700]], mix(p.ground, p.deep, 0.16), pale);
  fold(P, [[-30, 850], [230, 880], [520, 820], [780, 880], [1030, 830]], mix(p.ground, p.deep, 0.34), pale);
};
