import { paintDisc } from './disc.js';

const INK = '#3b1d3f';

export function badge(ctx, stage, text, x, y, size, fill, rec, spin) {
  ctx.save();
  ctx.font = `${size}px Jua`;
  const disc = rec ? size * 1.5 : 0;
  const w = ctx.measureText(text).width + size * 1.5 + disc;
  const h = size * 2.1;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(x - w / 2 - 2.5, y - h / 2 - 2.5, w + 5, h + 8, h / 2 + 3);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.restore();
  if (rec) paintDisc(ctx, x - w / 2 + size * 1.15, y, size * 0.8, spin, rec);
  stage.word(text, x + disc / 2, y, size, '#fff4dc');
  const tall = Math.max(h + 8, 44);
  return { x: x - w / 2 - 4, y: y - tall / 2, w: w + 8, h: tall };
}
