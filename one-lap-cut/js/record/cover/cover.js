import { Paper, mix, move, oval, seedOf } from './paper.js';
import { BY_ID, PLAIN } from './words.js';

export const SLOTS = ['border', 'center', 'background'];
export const LAYERS = ['background', 'border', 'center', 'title'];

export const paletteOf = (s) => (BY_ID[s.background] ?? BY_ID[s.center] ?? BY_ID[s.border])?.art.palette ?? PLAIN;
export const titleOf = (s) => SLOTS.map((k) => BY_ID[s[k]]?.text).filter(Boolean).join(' ');

export function cleanWords(words) {
  return Object.fromEntries(SLOTS.map((slot) => [slot, Object.hasOwn(BY_ID, words?.[slot]) ? words[slot] : null]));
}

const box = (x, y, w, h) => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];

const plain = {
  background(P, p) {
    for (let r = 0; r < 12; r++) for (let c = 0; c < 12; c++) P.cut(oval(45 + c * 88 + (r % 2) * 44, 22 + r * 87, 9), mix(p.ground, p.light, 0.3), { lift: 0, step: 7 });
  },
  border(P, p) {
    const a = 58, w = 9;
    P.cut(move(box(0, 0, 886, w), 500, a, 0.003), p.light, { lift: 0.5, step: 60, edge: false });
    P.cut(move(box(0, 0, 886, w), 500, 1000 - a, -0.003), p.light, { lift: 0.5, step: 60, edge: false });
    P.cut(move(box(0, 0, 886, w), a, 500, Math.PI / 2 + 0.002), p.light, { lift: 0.5, step: 60, edge: false });
    P.cut(move(box(0, 0, 886, w), 1000 - a, 500, Math.PI / 2 - 0.002), p.light, { lift: 0.5, step: 60, edge: false });
  },
};

const letters = (P, text, x, y, size, color, tilt) => {
  const { ctx } = P;
  ctx.font = `${size}px CoverJua`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  const chars = [...text], wide = chars.map((c) => (c === ' ' ? size * 0.34 : ctx.measureText(c).width + size * 0.02));
  const total = wide.reduce((a, b) => a + b, 0);
  let at = -total / 2;
  chars.forEach((c, i) => {
    const mid = at + wide[i] / 2;
    ctx.save();
    ctx.translate(x + Math.cos(tilt) * mid, y + Math.sin(tilt) * mid + size * 0.045);
    ctx.rotate(tilt + (P.rnd() - 0.5) * 0.07);
    ctx.fillText(c, 0, 0);
    ctx.restore();
    at += wide[i];
  });
  return total;
};

export const titlePlan = (s, measure) => {
  const words = SLOTS.map((k) => BY_ID[s[k]]?.text).filter(Boolean);
  if (!words.length) return [];
  if (BY_ID[s.center]) {
    const text = words.join(' '), size = 116;
    return [{ text, size, x: 500, y: 782, w: measure(text, size) + 92, h: 156, tilt: -0.014 }];
  }
  const size = 214;
  return words.map((text, i) => ({
    text, size, w: measure(text, size) + 100, h: 244,
    x: 500 + (words.length > 1 ? [-62, 62][i] : 0),
    y: 500 + (words.length > 1 ? [-130, 130][i] : 0),
    tilt: [-0.035, 0.028][i],
  }));
};

export const drawLayer = (ctx, size, layer, s) => {
  const p = paletteOf(s), word = BY_ID[s[layer]];
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const P = new Paper(ctx, size, seedOf(layer + (layer === 'title' ? titleOf(s) : s[layer] ?? 'none')));
  if (layer === 'background') {
    ctx.fillStyle = p.ground;
    ctx.fillRect(0, 0, 1000, 1000);
    P.cut(box(500, 500, 1040, 1040), p.ground, { lift: 0, edge: false });
    (word ? word.art.background : plain.background)(P, p);
  } else if (layer === 'border') {
    (word ? word.art.border : plain.border)(P, p);
  } else if (layer === 'center') {
    if (word) P.at(500, 432, 0, 1.02, () => word.art.center(P, p));
  } else {
    const measure = (t, z) => { ctx.font = `${z}px CoverJua`; return [...t].reduce((a, c) => a + (c === ' ' ? z * 0.34 : ctx.measureText(c).width + z * 0.02), 0); };
    for (const t of titlePlan(s, measure)) {
      P.cut(move(box(0, 0, t.w, t.h), t.x, t.y, t.tilt), p.light, { lift: 1.6, step: 46, jit: 7 });
      letters(P, t.text, t.x, t.y, t.size, p.deep, t.tilt);
    }
  }
};

export const drawCover = (canvas, s) => {
  const ctx = canvas.getContext('2d'), size = canvas.width;
  const part = document.createElement('canvas');
  part.width = part.height = size;
  const pc = part.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size, size);
  for (const layer of LAYERS) {
    drawLayer(pc, size, layer, s);
    ctx.drawImage(part, 0, 0);
  }
};

export const everyCover = (ids) => {
  const all = [], some = [null, ...ids];
  for (const background of some) for (const border of some) for (const center of some) {
    const s = { border, center, background };
    if (SLOTS.filter((k) => s[k]).length >= 2) all.push(s);
  }
  return all;
};
