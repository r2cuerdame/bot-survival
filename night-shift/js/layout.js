export const W = 390;
export const HEAD = { w: 62, over: 0.42 };

const ROWS = { 4: [2, 2], 5: [1, 2, 2], 6: [2, 2, 2], 7: [1, 3, 3], 8: [2, 3, 3], 9: [3, 3, 3] };

export function arrange(count, H = 844) {
  const rows = ROWS[count];
  const cols = Math.max(...rows);
  const w = cols === 3 ? 114 : rows.length === 3 ? 148 : 170;
  const h = w * 0.75;
  const gapX = cols === 3 ? 124 : w + 22;
  const gapY = h + (cols === 3 ? 26 : 23);
  const tall = gapY * rows.length;
  const bottom = Math.max(H * 0.585, 74 + tall);
  const mon = [];
  rows.forEach((n, r) => {
    for (let c = 0; c < n; c++) mon.push({ x: W / 2 + (c - (n - 1) / 2) * gapX - w / 2, y: bottom - tall + r * gapY, w, h });
  });
  const base = mon[mon.length - 1].y + h;
  const reach = cols === 3 ? 108 : 92;
  const head = (side) => ({ x: W / 2 + side * reach - HEAD.w / 2, y: base - h * HEAD.over, w: HEAD.w, h: h * HEAD.over + 40 });
  const hidden = (side) => mon.map((m) => {
    const a = head(side);
    const x = Math.max(0, Math.min(a.x + a.w, m.x + m.w) - Math.max(a.x, m.x));
    const y = Math.max(0, Math.min(a.y + a.h, m.y + m.h) - Math.max(a.y, m.y));
    return x * y / (m.w * m.h);
  });
  const cover = { '-1': [], 1: [] };
  [-1, 1].forEach((s) => hidden(s).forEach((v, i) => v > 0.05 && cover[s].push(i)));
  return { W, H, mon, base, reach, head, hidden, cover, big: { x: 16, y: H * 0.37 - 134, w: 358, h: 268.5 } };
}
