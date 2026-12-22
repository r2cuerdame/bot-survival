const TAU = Math.PI * 2;
const NAMES = [
  ...['rabbit', 'raccoon', 'giraffe'].flatMap((w) => ['idle', 'suspicious', 'escape', 'kicked', 'gone'].map((p) => `${w}_${p}`)),
  'innocent_dance', 'innocent_sleep', 'raccoon_doll', 'cell_bg', 'foot', 'watcher_back', 'watcher_mask', 'clue_tally'
];
const pictures = {};

export async function loadArt(base = 'assets/art/') {
  let list = [];
  try { list = await (await fetch(`${base}manifest.json`)).json(); } catch { return pictures; }
  await Promise.all(list.filter((n) => NAMES.includes(n)).map((n) => new Promise((done) => {
    const img = new Image();
    img.onload = () => { pictures[n] = img; done(); };
    img.onerror = done;
    img.src = `${base}${n}.png`;
  })));
  return pictures;
}

const INK = '#2a1c2b';

function pen(g, line = 9) {
  const paint = (fill, stroke = INK) => {
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = line; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  };
  const P = {
    ball(x, y, rx, ry, fill, rot = 0, stroke = INK) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); paint(fill, stroke); },
    blob(points, fill, stroke = INK) {
      g.beginPath();
      const n = points.length;
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const s = mid(points[n - 1], points[0]);
      g.moveTo(...s);
      points.forEach((p, i) => g.quadraticCurveTo(p[0], p[1], ...mid(p, points[(i + 1) % n])));
      g.closePath();
      paint(fill, stroke);
    },
    box(x, y, w, h, r, fill, stroke = INK) { g.beginPath(); g.roundRect(x, y, w, h, r); paint(fill, stroke); },
    limb(points, width, fill) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [w, c] of [[width + line * 2, INK], [width, fill]]) {
        g.beginPath();
        g.moveTo(...points[0]);
        if (points.length === 3) g.quadraticCurveTo(...points[1], ...points[2]);
        else points.slice(1).forEach((p) => g.lineTo(...p));
        g.strokeStyle = c; g.lineWidth = w; g.stroke();
      }
    },
    line(points, width = line, color = INK) {
      g.beginPath(); g.moveTo(...points[0]);
      if (points.length === 3) g.quadraticCurveTo(...points[1], ...points[2]);
      else points.slice(1).forEach((p) => g.lineTo(...p));
      g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
    },
    at(x, y, rot, sx, sy, fn) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(sx, sy); fn(); g.restore(); },
    eyes(x, y, gap, r, look = [0, 0], mood = '') {
      for (const s of [-1, 1]) {
        const ex = x + s * gap;
        if (mood === 'shut') { P.line([[ex - r, y], [ex, y + r * 0.9], [ex + r, y]], 8); continue; }
        if (mood === 'hurt') { P.line([[ex - r, y - r], [ex + r, y + r]], 9); P.line([[ex + r, y - r], [ex - r, y + r]], 9); continue; }
        P.ball(ex, y, r, r * 1.15, '#fff', 0, INK);
        P.ball(ex + look[0] * r * 0.45, y + look[1] * r * 0.45, r * 0.52, r * 0.6, INK, 0, null);
        P.ball(ex + look[0] * r * 0.45 - r * 0.18, y + look[1] * r * 0.45 - r * 0.24, r * 0.17, r * 0.17, '#fff', 0, null);
        if (mood === 'sly') { g.beginPath(); g.rect(ex - r - 7, y - r * 1.4, r * 2 + 14, r * 1.05); g.fillStyle = P.lid; g.fill(); P.line([[ex - r - 2, y - r * 0.32], [ex + r + 2, y - r * 0.32]], 9); }
      }
    }
  };
  return P;
}

function rabbit(g, P, pose, t) {
  const C = '#fff1e2', D = '#f3b9b6';
  P.lid = '#f0d9c8';
  const head = (y, ear, look, mood, mouth) => {
    for (const s of [-1, 1]) P.at(240 + s * 40, y - 62, s * ear, 1, 1, () => { P.ball(0, -62, 27, 80, C); P.ball(0, -58, 12, 54, D, 0, null); });
    P.ball(240, y, 104, 84, C);
    P.ball(180, y + 26, 17, 11, D, 0, null); P.ball(300, y + 26, 17, 11, D, 0, null);
    P.eyes(240, y - 6, 42, 19, look, mood);
    P.ball(240, y + 21, 11, 8, '#d9727b');
    if (mouth === 'o') P.ball(240, y + 50, 14, 16, '#7a2f3f');
    else { P.box(229, y + 38, 22, 20, 4, '#fff'); P.line([[240, y + 40], [240, y + 56]], 5); }
  };
  if (pose === 'idle') {
    const b = Math.abs(Math.sin(t * 3.2)) * 10;
    g.translate(0, -b);
    P.ball(196, 462, 42, 20, C); P.ball(284, 462, 42, 20, C);
    P.ball(240, 390, 84, 78, C); P.ball(240, 404, 50, 50, '#fff', 0, null);
    head(268, 0.14 + Math.sin(t * 3.2) * 0.05, [0, 0.1]);
    P.at(240, 350 + Math.sin(t * 14) * 3, -0.35, 1, 1, () => { P.blob([[-18, -26], [18, -26], [14, 20], [0, 64], [-14, 20]], '#ff8a3c'); P.line([[0, -30], [-14, -56]], 10, '#5fae52'); P.line([[0, -30], [12, -58]], 10, '#5fae52'); });
    P.ball(192, 366, 25, 21, C); P.ball(288, 366, 25, 21, C);
  } else if (pose === 'suspicious') {
    const d = Math.sin(t * 9);
    P.ball(352, 456, 76, 30, '#6b4a3a'); P.ball(352, 446, 46, 20, '#8c6549', 0, null);
    P.at(240, 480, 0, 1.16, 0.74, () => {
      g.translate(-240, -480);
      P.ball(196, 462, 42, 20, C); P.ball(270, 462, 42, 20, C);
      P.ball(214, 390, 98, 80, C);
      P.ball(116, 404, 28, 28, '#fff');
    });
    P.at(-4, 92 + d * 5, 0.0, 1, 1, () => head(232, 1.0 + d * 0.06, [0.9, 0.7], 'sly'));
    P.at(330, 396 + d * 16, 0.5 + d * 0.24, 1, 1, () => { P.line([[0, -52], [0, 22]], 16, INK); P.line([[0, -52], [0, 22]], 7, '#cfd6dc'); P.ball(0, 40, 19, 25, '#cfd6dc'); });
    P.ball(312, 372 + d * 12, 26, 22, C);
    for (let i = 0; i < 4; i++) { const k = (t * 1.5 + i / 4) % 1; P.ball(370 + i * 14 + k * 40, 420 - Math.sin(k * Math.PI) * 90, 10 - k * 4, 10 - k * 4, '#8c6549', 0, null); }
  } else if (pose === 'escape') {
    const w = Math.sin(t * 13);
    P.ball(240, 448, 190, 50, '#6b4a3a'); P.ball(240, 442, 142, 34, '#1b1018', 0, null);
    g.save(); g.beginPath(); g.rect(0, 0, 480, 446); g.clip();
    P.at(240, 392 + w * 7, w * 0.07, 1, 1, () => {
      for (const s of [-1, 1]) P.at(s * 54, -70, s * 0.42 + w * 0.3 * s, 1, 1, () => { P.limb([[0, 30], [0, -40]], 40, C); P.ball(0, -72, 40, 50, C); P.ball(0, -66, 18, 20, D, 0, null); for (const k of [-1, 0, 1]) P.ball(k * 17, -98 + Math.abs(k) * 6, 8, 8, D, 0, null); });
      P.ball(0, 20, 108, 96, C);
      P.ball(0, -44, 36, 34, '#fff');
    });
    g.restore();
    P.ball(76, 440, 40, 24, '#8c6549'); P.ball(404, 442, 44, 26, '#8c6549');
  } else if (pose === 'gone') {
    P.ball(240, 448, 190, 50, '#6b4a3a'); P.ball(240, 442, 142, 34, '#120a10', 0, null);
    P.ball(76, 440, 40, 24, '#8c6549'); P.ball(404, 442, 44, 26, '#8c6549');
    P.at(330, 400, 1.1, 1, 1, () => { P.line([[0, -52], [0, 22]], 16, INK); P.line([[0, -52], [0, 22]], 7, '#cfd6dc'); P.ball(0, 40, 19, 25, '#cfd6dc'); });
  } else {
    P.ball(240, 366, 86, 78, C);
    for (const [x, y] of [[126, 410], [354, 410], [140, 318], [342, 318]]) P.ball(x, y, 38, 24, C, x < 240 ? 0.5 : -0.5);
    head(250, 1.25, [0, 0], 'hurt', 'o');
  }
}

function raccoon(g, P, pose, t) {
  const C = '#a6a3b8', M = '#443c55', W = '#f5efe6';
  P.lid = M;
  const head = (x, y, look, mood, mouth) => P.at(x - 240, y - 260, 0, 1, 1, () => {
    for (const s of [-1, 1]) { P.ball(240 + s * 76, 194, 32, 34, C); P.ball(240 + s * 76, 198, 15, 17, M, 0, null); }
    P.blob([[130, 210], [240, 158], [350, 210], [372, 292], [300, 340], [240, 350], [180, 340], [108, 292]], C);
    P.blob([[132, 262], [190, 224], [236, 262], [212, 306], [150, 306]], M, null); P.blob([[348, 262], [290, 224], [244, 262], [268, 306], [330, 306]], M, null);
    P.ball(240, 306, 44, 30, W, 0, null);
    P.eyes(240, 262, 48, 18, look, mood);
    P.ball(240, 290, 14, 10, INK);
    if (mouth === 'o') P.ball(240, 322, 14, 14, '#7a2f3f'); else P.line([[220, 312], [240, 326], [260, 312]], 7);
  });
  const tail = (x, y, rot) => P.at(x, y, rot, 1, 1, () => { P.ball(0, -56, 38, 82, C); P.ball(0, -96, 28, 15, M, 0, null); P.ball(0, -56, 35, 14, M, 0, null); P.ball(0, -18, 30, 12, M, 0, null); });
  if (pose === 'idle') {
    const s = Math.sin(t * 7);
    tail(346, 448, 0.75 + Math.sin(t * 2) * 0.1);
    P.ball(192, 460, 40, 21, M); P.ball(288, 460, 40, 21, M);
    P.ball(240, 398, 92, 74, C); P.ball(240, 410, 54, 48, W, 0, null);
    head(240, 262 + Math.sin(t * 2) * 3, [0, 0.7]);
    P.ball(240, 432, 74, 24, '#5fb0c9'); P.ball(240, 426, 54, 13, '#c5f0f7', 0, null);
    P.ball(212 + s * 13, 404, 23, 19, M); P.ball(268 + s * 13, 404, 23, 19, M);
  } else if (pose === 'suspicious') {
    const s = Math.sin(t * 5);
    tail(122, 454, -0.9);
    P.ball(192, 460, 40, 21, M); P.ball(288, 460, 40, 21, M);
    P.ball(240, 398, 86, 74, C);
    head(196, 286, [1, -0.2], 'sly');
    P.limb([[284, 392], [340, 380], [366, 318]], 34, M);
    P.at(372, 236 + s * 8, 0.16 + s * 0.12, 0.62, 0.62, () => doll(P));
  } else if (pose === 'escape') {
    const s = Math.sin(t * 8);
    g.translate(s * 16, -Math.abs(s) * 12);
    tail(352, 420, 1.35 + s * 0.15);
    P.limb([[206, 420], [198 - s * 22, 462]], 32, M); P.limb([[276, 420], [284 + s * 22, 462]], 32, M);
    P.at(240, 352, -0.12, 0.76, 1.18, () => P.ball(0, 0, 92, 74, C));
    P.at(210, 226, -0.14, 0.9, 0.9, () => head(0, 0, [-0.9, 0], 'sly'));
    P.limb([[176, 330], [120, 312], [94, 344]], 28, M);
    P.ball(352, 236, 74, 70, '#e6d7a8'); P.line([[300, 288], [276, 326]], 20, INK); P.blob([[288, 292], [316, 280], [306, 316]], '#e6d7a8'); P.line([[330, 218], [374, 254]], 9, '#b39c5d'); P.line([[374, 218], [330, 254]], 9, '#b39c5d');
    P.limb([[284, 350], [306, 336], [298, 306]], 28, M);
  } else if (pose === 'gone') {
    for (let i = 0; i < 4; i++) P.at(150 + i * 58, 462 - (i % 2) * 26, 0.3, 1, 1, () => { P.ball(0, 0, 14, 10, '#5a4a55', 0, null); for (const k of [-1, 0, 1]) P.ball(k * 10, -14, 4, 5, '#5a4a55', 0, null); });
  } else {
    tail(352, 400, 1.6);
    P.ball(240, 376, 88, 72, C); P.ball(240, 386, 50, 44, W, 0, null);
    for (const [x, y] of [[128, 420], [352, 420], [130, 330], [350, 330]]) P.ball(x, y, 34, 24, M, x < 240 ? 0.5 : -0.5);
    head(240, 250, [0, 0], 'hurt', 'o');
  }
}

function doll(P) {
  P.ball(0, 74, 66, 58, '#c9a779'); P.ball(-48, 122, 24, 18, '#a9875c'); P.ball(48, 122, 24, 18, '#a9875c');
  P.ball(-60, -62, 25, 25, '#c9a779'); P.ball(60, -62, 25, 25, '#c9a779');
  P.ball(0, -14, 84, 68, '#c9a779'); P.ball(-34, -16, 28, 20, '#6d5444', 0, null); P.ball(34, -16, 28, 20, '#6d5444', 0, null);
  for (const s of [-1, 1]) { P.ball(s * 34, -16, 12, 12, '#fff'); P.line([[s * 34 - 5, -16], [s * 34 + 5, -16]], 4); }
  P.line([[-22, 22], [22, 22]], 6); for (const x of [-14, 0, 14]) P.line([[x, 14], [x, 30]], 5);
}

function giraffe(g, P, pose, t) {
  const C = '#ffcf5e', S = '#c9813a', N = '#fff0c9';
  P.lid = '#eeb94c';
  const spots = (list) => list.forEach(([x, y, r]) => P.ball(x, y, r, r * 0.8, S, 0.3, null));
  const head = (x, y, rot, look, mood, mouth) => P.at(x, y, rot, 1, 1, () => {
    for (const s of [-1, 1]) { P.line([[s * 22, -44], [s * 28, -84]], 20, INK); P.line([[s * 22, -44], [s * 28, -84]], 8, C); P.ball(s * 28, -88, 13, 13, S); P.ball(s * 78, -30, 30, 16, C, s * -0.3); }
    P.ball(0, -8, 66, 56, C); P.ball(0, 32, 58, 36, N);
    P.eyes(0, -14, 32, 17, look, mood);
    P.ball(-18, 26, 5, 6, INK, 0, null); P.ball(18, 26, 5, 6, INK, 0, null);
    if (mouth === 'o') P.ball(0, 48, 13, 12, '#7a2f3f'); else P.line([[-20, 44], [0, 54], [20, 44]], 6);
  });
  const legs = (y, k = 0) => [[176, -k], [216, k], [272, -k], [308, k]].forEach(([x, d]) => { P.limb([[x, y], [x + d, 452]], 30, C); P.box(x + d - 21, 446, 42, 26, 8, S); });
  if (pose === 'idle') {
    const c = Math.sin(t * 4);
    legs(410);
    P.ball(244, 378, 104, 62, C); spots([[206, 366, 20], [262, 394, 17], [300, 362, 18]]);
    P.limb([[176, 356], [94, 330], [142, 262]], 50, C); spots([[124, 326, 13], [128, 288, 11]]);
    head(186, 252 + c * 4, 0.06, [0.2, 0.5]);
    P.line([[222, 296 + c * 4], [262, 300 + c * 9], [286, 282]], 9, '#5fae52'); P.ball(290, 280, 17, 10, '#5fae52', -0.5);
  } else if (pose === 'suspicious') {
    const s = Math.sin(t * 6);
    legs(400);
    P.ball(244, 366, 104, 60, C); spots([[206, 354, 20], [262, 382, 17], [300, 350, 18]]);
    P.limb([[212, 346], [212, 260], [232 + s * 8, 170]], 48, C); spots([[214, 292, 13], [220, 240, 12], [226, 196, 10]]);
    P.at(236 + s * 8, 128, s * 0.12, 0.84, 0.84, () => head(0, 0, 0, [0, -1]));
    P.line([[320 + s * 6, 96], [338 + s * 6, 78]], 8, '#fff'); P.line([[328 + s * 6, 124], [354 + s * 6, 120]], 8, '#fff');
  } else if (pose === 'escape' || pose === 'gone') {
    P.box(112, -6, 256, 100, 10, '#4c5563'); P.box(130, 8, 220, 74, 6, '#0e0a12', null);
    P.at(382, 90, 0.7, 1, 1, () => { P.box(-10, 0, 150, 34, 6, '#8993a1'); for (const x of [18, 50, 82, 114]) P.line([[x, 8], [x, 26]], 6); });
    if (pose === 'escape') {
      const s = Math.sin(t * 11);
      g.save(); g.beginPath(); g.rect(0, 50, 480, 430); g.clip();
      P.limb([[232, 310], [240 + s * 7, 180], [240, 40]], 56, C); spots([[240, 262, 15], [246, 210, 13], [240, 160, 14], [240, 112, 12]]);
      g.restore();
      [[176, 1], [214, -1], [276, 1], [312, -1]].forEach(([x, d]) => { const k = s * 26 * d; P.limb([[x, 330], [x + k * 0.4, 374], [x + k, 410]], 30, C); P.box(x + k - 21, 404, 42, 26, 8, S); });
      P.at(244, 306, s * 0.05, 1, 1, () => { P.ball(0, 0, 104, 58, C); spots([[-38, -12, 20], [18, 16, 17], [56, -16, 18]]); P.line([[98, -8], [132, 10 + s * 18]], 12); P.ball(134, 14 + s * 18, 14, 18, S); });
    }
  } else {
    P.ball(244, 380, 100, 56, C); spots([[206, 368, 20], [262, 394, 17], [300, 364, 18]]);
    for (const [x, y, r] of [[128, 432, 0.6], [360, 432, -0.6], [160, 316, -0.8], [336, 320, 0.8]]) P.at(x, y, r, 1, 1, () => { P.limb([[0, -14], [0, 14]], 30, C); P.box(-21, 10, 42, 24, 8, S); });
    P.limb([[180, 356], [92, 210], [236, 226]], 48, C); spots([[140, 288, 12], [158, 228, 11]]);
    head(258, 232, 0.5, [0, 0], 'hurt', 'o');
  }
}

function sheep(g, P, pose, t) {
  const W = '#f3f0fa', F = '#5d5168';
  const wool = (x, y, k) => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; P.ball(x + Math.cos(a) * 66 * k, y + Math.sin(a) * 46 * k, 36 * k, 34 * k, W); } P.ball(x, y, 74 * k, 56 * k, W, 0, null); };
  if (pose === 'dance') {
    const s = Math.sin(t * 6.4);
    g.translate(s * 20, -Math.abs(Math.cos(t * 6.4)) * 22);
    P.limb([[208, 420], [194 + s * 14, 462]], 26, F); P.limb([[272, 420], [286 + s * 14, 462]], 26, F);
    P.limb([[170, 350], [104, 322], [96, 262 - s * 34]], 26, F); P.limb([[310, 350], [376, 322], [384, 262 + s * 34]], 26, F);
    P.at(240, 366, s * 0.12, 1, 1, () => wool(0, 0, 1));
    P.at(240, 246, s * -0.18, 1, 1, () => { P.ball(-78, 0, 32, 15, F, 0.4); P.ball(78, 0, 32, 15, F, -0.4); P.ball(0, 8, 62, 66, F); wool(0, -56, 0.56); P.eyes(0, 4, 25, 13, [0, 0], 'shut'); P.ball(0, 40, 18, 13, '#d9727b'); });
  } else if (pose === 'kicked') {
    wool(240, 370, 1.05);
    for (const [x, y] of [[134, 430], [346, 430], [130, 326], [350, 326]]) P.ball(x, y, 26, 18, F);
    P.ball(240, 262, 62, 64, F); wool(240, 204, 0.56); P.eyes(240, 260, 26, 13, [0, 0], 'hurt'); P.ball(240, 298, 13, 14, '#7a2f3f');
  } else {
    const b = Math.sin(t * 1.8) * 5;
    P.ball(130, 456, 26, 14, F); P.ball(330, 460, 26, 14, F);
    P.at(260, 470, 0, 1.12, 0.86 + b * 0.004, () => wool(0, -52, 1));
    P.at(142, 404 + b, -0.3, 1, 1, () => { P.ball(0, 8, 56, 54, F); wool(8, -36, 0.5); P.eyes(-4, 8, 22, 12, [0, 0], 'shut'); });
    for (let i = 0; i < 3; i++) { const k = (t * 0.35 + i / 3) % 1; g.globalAlpha = Math.sin(k * Math.PI); P.at(170 + k * 70, 320 - k * 130, 0.1, 0.6 + k * 0.7, 0.6 + k * 0.7, () => { P.line([[-14, -14], [14, -14], [-14, 14], [14, 14]].slice(0), 8, '#fff'); }); g.globalAlpha = 1; }
  }
}

const DRAW = { rabbit, raccoon, giraffe };

export function drawAnimal(g, who, state, act, t) {
  let pose = state;
  let name = `${who}_${state}`;
  if (who === 'innocent') { pose = state === 'kicked' ? 'kicked' : act ? 'dance' : 'sleep'; name = `innocent_${pose}`; }
  if (who === 'raccoon' && (state === 'escape' || state === 'gone')) {
    if (pictures.raccoon_doll) g.drawImage(pictures.raccoon_doll, 0, 0, 1080, 810);
    else { g.save(); g.translate(150, 520); g.rotate(-1.35); g.scale(0.92, 0.92); doll(pen(g)); g.restore(); }
  }
  g.save();
  g.translate(300, 240);
  if (pictures[name]) {
    const k = state === 'idle' ? Math.sin(t * 3) * 0.012 : state === 'suspicious' ? Math.sin(t * 8) * 0.02 : state === 'escape' ? Math.sin(t * 13) * 0.035 : 0;
    g.translate(240, 480); g.rotate(k); g.scale(1 - k, 1 + k); g.drawImage(pictures[name], -240, -480, 480, 480);
  } else if (who === 'innocent') sheep(g, pen(g), pose, t);
  else DRAW[who](g, pen(g), pose, t);
  g.restore();
}

export function drawCell(g, tint, tally) {
  if (pictures.cell_bg) g.drawImage(pictures.cell_bg, 0, 0, 1080, 810);
  else {
    const P = pen(g, 8);
    const w = g.createLinearGradient(0, 0, 0, 640);
    w.addColorStop(0, tint[0]); w.addColorStop(1, tint[1]);
    g.fillStyle = w; g.fillRect(0, 0, 1080, 640);
    g.fillStyle = tint[2]; g.fillRect(0, 610, 1080, 200);
    g.strokeStyle = 'rgba(20,10,30,.22)'; g.lineWidth = 6;
    for (let y = 70; y < 600; y += 90) for (let x = (y / 90 | 0) % 2 ? -70 : 0; x < 1080; x += 160) { g.beginPath(); g.roundRect(x + 4, y + 4, 152, 82, 14); g.stroke(); }
    g.fillStyle = 'rgba(20,10,30,.35)'; g.fillRect(0, 596, 1080, 20);
    P.ball(540, 726, 230, 34, 'rgba(20,10,30,.25)', 0, null);
    P.box(410, 240, 260, 96, 10, '#8993a1'); for (let i = 0; i < 5; i++) P.line([[436 + i * 52, 262], [436 + i * 52, 314]], 14, '#4c5563');
    P.box(18, 590, 330, 44, 12, '#8a6a5a'); P.box(24, 540, 310, 68, 26, '#d8d3e6'); P.box(20, 500, 100, 62, 26, '#fff'); P.box(28, 630, 26, 90, 6, '#6b4f45'); P.box(306, 630, 26, 90, 6, '#6b4f45');
    P.box(884, 560, 130, 110, 24, '#e9e6f2'); P.ball(949, 560, 78, 24, '#fff'); P.box(900, 440, 98, 100, 14, '#e9e6f2');
  }
  if (tally > 0) {
    if (pictures.clue_tally) g.drawImage(pictures.clue_tally, 0, 0, 1080, 810);
    else {
      g.strokeStyle = 'rgba(38,20,44,.72)'; g.lineWidth = 9; g.lineCap = 'round';
      for (let i = 0; i < Math.min(tally, 60); i++) {
        const q = Math.floor(i / 5), n = i % 5, x = 706 + (q % 4) * 92, y = 96 + Math.floor(q / 4) * 104;
        g.beginPath();
        if (n < 4) { g.moveTo(x + n * 17 + (i * 7 % 5), y); g.lineTo(x + n * 17 - 2, y + 66 + (i * 3 % 7)); } else { g.moveTo(x - 12, y + 56); g.lineTo(x + 66, y + 10); }
        g.stroke();
      }
    }
  }
}

export function drawBars(g) {
  for (const x of [60, 1020]) { g.fillStyle = '#17111d'; g.fillRect(x - 17, 0, 34, 810); g.fillStyle = '#5b5a6c'; g.fillRect(x - 8, 0, 9, 810); }
  g.fillStyle = '#17111d'; g.fillRect(0, 0, 1080, 26);
}

export function drawFoot(g, k) {
  const up = k < 0.28 ? 1 - (k / 0.28) ** 2 : k < 0.45 ? 0 : (k - 0.45) / 0.55;
  if (up >= 1) return;
  g.save();
  g.translate(up * 90, up * 760);
  if (pictures.foot) g.drawImage(pictures.foot, 0, 0, 1080, 810);
  else {
    const P = pen(g, 12);
    P.blob([[640, 700], [700, 640], [840, 720], [980, 900], [860, 1010], [700, 900]], '#39415c');
    P.line([[742, 722], [900, 900]], 12, '#565f80');
    P.at(620, 600, -0.72, 1, 1, () => {
      P.box(-112, -150, 224, 330, 96, '#3b2430');
      P.box(-88, -128, 176, 180, 74, '#5a3543', null);
      for (let i = 0; i < 5; i++) P.box(-80, -104 + i * 38, 160, 18, 8, '#2a1720', null);
      P.box(-96, 98, 192, 78, 20, '#2a1720');
    });
  }
  g.restore();
}

export function drawWatcher(g, turn, hand, t) {
  if (turn > 0.5 && pictures.watcher_mask) { g.drawImage(pictures.watcher_mask, 300, 240, 480, 480); return; }
  if (turn <= 0.5 && pictures.watcher_back) { g.drawImage(pictures.watcher_back, 300, 240, 480, 480); return; }
  const P = pen(g, 10);
  const breath = Math.sin(t * 1.4) * 5;
  g.save(); g.translate(540, 480 + breath);
  P.blob([[-250, 330], [-230, 120], [-110, 50], [110, 50], [230, 120], [250, 330]], '#39415c');
  P.box(-60, 10, 120, 80, 26, '#c79a86');
  if (hand > 0) { P.limb([[190, 200], [310, 120], [280, 120 - hand * 190]], 62, '#39415c'); P.ball(280, 84 - hand * 190, 42, 46, '#d9b09b'); for (const k of [-1, 0, 1]) P.limb([[280 + k * 24, 60 - hand * 190], [280 + k * 30, 14 - hand * 190]], 16, '#d9b09b'); }
  const w = Math.max(0.12, Math.abs(Math.cos(turn * Math.PI)));
  g.scale(w, 1);
  if (turn < 0.5) {
    for (const s of [-1, 1]) P.ball(s * 122, -96, 24, 32, '#c79a86');
    P.ball(0, -90, 124, 134, '#33242c'); P.line([[-90, -60], [90, -60]], 13, '#d8c8a8'); P.line([[-100, -120], [100, -120]], 13, '#d8c8a8');
    for (const s of [-1, 1]) P.ball(s * 78, -204, 38, 44, '#d8c8a8');
  } else {
    for (const s of [-1, 1]) { P.ball(s * 92, -206, 46, 52, '#d8c8a8'); P.ball(s * 92, -200, 22, 28, '#b08a86', 0, null); }
    P.blob([[-150, -110], [-90, -230], [90, -230], [150, -110], [120, 20], [0, 66], [-120, 20]], '#e8dbbd');
    P.blob([[20, -226], [96, -216], [146, -120], [70, -110]], '#cbb48e', null);
    for (let i = 0; i < 5; i++) P.line([[22 + i * 14, -214 + i * 24], [44 + i * 12, -222 + i * 24]], 6, '#6d4a45');
    P.ball(-54, -92, 30, 34, '#120a10'); P.ball(54, -92, 30, 34, '#120a10');
    P.ball(-54, -88, 5, 5, '#fff', 0, null); P.ball(54, -88, 5, 5, '#fff', 0, null);
    P.ball(0, -40, 20, 14, '#8d5450');
    P.line([[-84, -14], [0, 58], [84, -14]], 10, '#6d4a45');
    for (let i = -3; i <= 3; i++) { const x = i * 22, y = 24 - (i * i) * 3.2; P.line([[x, y - 13], [x, y + 13]], 7, '#6d4a45'); }
    P.ball(-100, -36, 20, 12, '#d99a92', 0, null); P.ball(100, -36, 20, 12, '#d99a92', 0, null);
  }
  g.restore();
}
