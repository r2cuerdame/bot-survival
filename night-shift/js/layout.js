export const W = 390;
const LIP = 7 / (7 - 1.412);
export const HEAD = { w: 62, over: 0.42 };

const ROWS = { 3: [1, 2], 4: [2, 2], 5: [1, 2, 2], 6: [2, 2, 2], 7: [1, 3, 3], 8: [2, 3, 3], 9: [3, 3, 3] };

export function arrange(count, H = 844, safe = 0) {
  const rows = ROWS[count];
  const cols = Math.max(...rows);
  const slow = count === 6;
  const w = cols === 3 ? 114 : slow ? 118 : 170;
  const h = w * 0.75;
  const gapX = cols === 3 ? 124 : w + (slow ? 34 : 22);
  const gapY = h + (cols === 3 ? 26 : slow ? 30 : 23);
  const tall = gapY * rows.length;
  const bottom = Math.max(H * (slow ? 0.56 : 0.585), 74 + tall);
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
  const phone = { x: W / 2 + 66, y: base + 2, w: 112, h: 92 };
  const big = { x: 16, y: H * 0.37 - 134, w: 358, h: 268.5 };
  const room = mon[0].y - big.y * w / big.w - 7, high = Math.min(40, room - 2);
  const clock = room >= 22 ? { w: high * 3.1, h: high, y: room - high } : { w: 88, h: 32, y: mon[0].y + 6 };
  clock.x = room >= 22 ? W / 2 - clock.w / 2 : W - 8 - clock.w;
  const wide = { x: W / 2 - 105, y: Math.min(H - 92, H - safe - 68), w: 210, h: 60 };
  const lamp = { x: W - 16 - 132, y: wide.y, w: 132, h: 60 }, half = { x: 16, y: wide.y, w: 196, h: 60 }, third = { ...half, w: 102 }, ear = { x: 128, y: wide.y, w: 104, h: 60 };
  const tip = H - safe - 44;
  const mug = { x: 0, y: base - 4, w: 54, h: 74 }, donut = { x: 54, y: base + 2, w: 56, h: 68 };
  const keys = { x: 114, y: base + 2, w: 86, h: 68 }, keysLeft = { ...keys, x: 192, w: 66 }, bell = { x: W / 2 - 66, y: 0, w: 132, h: mon[0].y - 9 };
  const map = { x: W / 2 - 46 * LIP, y: H / 2 - LIP * (H / 2 - base - 43), w: 92 * LIP, h: 72 * LIP }, held = { x: 22, w: 346, h: 346 * 72 / 92 };
  held.y = Math.min(H - 8 - held.h, base + 98);
  return { W, H, map, held, clock, wide, half, third, ear, lamp, tip, mug, donut, keys, keysLeft, bell, phone, mon, base, reach, head, hidden, cover, big };
}
