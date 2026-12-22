import { KINDS } from './core.js';

export const ART = {};
export const HUES = ['#ef5b43', '#3f8fe0', '#a673e0', '#f7bd35', '#3fb57a'];
const LINE = '#3a2036';

const path = (g, fill, draw, w = 5) => {
  g.beginPath();
  draw(g);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (w) { g.lineWidth = w; g.strokeStyle = LINE; g.stroke(); }
};
const box = (x, y, w, h, r) => (g) => g.roundRect(x, y, w, h, r);

const DRAW = {
  chair(g) {
    path(g, '#a93326', box(-30, 10, 11, 34, 4));
    path(g, '#a93326', box(19, 10, 11, 34, 4));
    path(g, '#d8452f', box(-31, -43, 62, 46, 13));
    path(g, '#ff8a68', box(-19, -32, 38, 11, 5), 0);
    path(g, '#ff8a68', box(-19, -15, 38, 11, 5), 0);
    path(g, '#ef5b43', box(-39, 0, 78, 20, 9));
    path(g, '#ffb196', box(-31, 4, 50, 5, 3), 0);
  },
  kettle(g) {
    path(g, null, (p) => p.arc(0, -14, 27, Math.PI * 1.08, Math.PI * 1.92), 13);
    g.strokeStyle = '#8cc6ff'; g.lineWidth = 5; g.beginPath(); g.arc(0, -14, 27, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    path(g, '#2f73bd', (p) => { p.moveTo(22, 14); p.lineTo(45, -14); p.lineTo(36, -20); p.lineTo(18, -4); p.closePath(); });
    path(g, '#3f8fe0', (p) => { p.moveTo(-36, 34); p.bezierCurveTo(-46, -4, -26, -20, 0, -20); p.bezierCurveTo(26, -20, 46, -4, 36, 34); p.quadraticCurveTo(0, 45, -36, 34); p.closePath(); });
    path(g, '#8cc6ff', (p) => p.ellipse(-18, 2, 7, 13, 0.4, 0, 7), 0);
    path(g, '#f7e6c4', (p) => p.arc(0, -23, 6, 0, 7), 4);
    path(g, '#ffffff', (p) => { p.arc(9, 16, 4, 0, 7); p.moveTo(23, 22); p.arc(20, 22, 3, 0, 7); }, 0);
  },
  blanket(g) {
    path(g, '#7d4cbd', box(-41, 14, 82, 27, 12));
    path(g, '#a673e0', box(-38, -11, 76, 27, 12));
    path(g, '#c99cf5', box(-41, -37, 82, 28, 12));
    path(g, '#fff2dd', box(-15, -37, 13, 28, 0), 0);
    path(g, '#fff2dd', box(-15, -9, 13, 23, 0), 0);
    path(g, '#fff2dd', box(-15, 16, 13, 23, 0), 0);
    path(g, null, box(-41, -37, 82, 28, 12));
    path(g, null, box(-38, -11, 76, 27, 12));
    path(g, null, box(-41, 14, 82, 27, 12));
  },
  clock(g) {
    path(g, '#c98613', (p) => { p.moveTo(-22, 30); p.lineTo(-31, 44); p.moveTo(22, 30); p.lineTo(31, 44); }, 9);
    path(g, '#f59a2c', (p) => p.arc(-23, -31, 13, 0, 7));
    path(g, '#f59a2c', (p) => p.arc(23, -31, 13, 0, 7));
    path(g, '#f7bd35', (p) => p.arc(0, 3, 38, 0, 7));
    path(g, '#fff8e4', (p) => p.arc(0, 3, 26, 0, 7), 4);
    path(g, null, (p) => { p.moveTo(0, -13); p.lineTo(0, 4); p.lineTo(13, 11); }, 6);
  },
  umbrella(g) {
    path(g, null, (p) => { p.moveTo(0, -30); p.lineTo(0, 32); p.quadraticCurveTo(0, 44, 11, 43); p.quadraticCurveTo(19, 41, 18, 32); }, 12);
    g.strokeStyle = '#ffd98a'; g.lineWidth = 5; g.stroke();
    path(g, '#3fb57a', (p) => { p.moveTo(-44, 9); p.bezierCurveTo(-42, -56, 42, -56, 44, 9); p.quadraticCurveTo(30, -4, 15, 9); p.quadraticCurveTo(0, -4, -15, 9); p.quadraticCurveTo(-30, -4, -44, 9); p.closePath(); });
    path(g, '#a5ecc0', (p) => { p.moveTo(-15, 7); p.quadraticCurveTo(-13, -28, 0, -39); p.quadraticCurveTo(13, -28, 15, 7); p.quadraticCurveTo(0, -4, -15, 7); }, 4);
    path(g, '#ffd98a', (p) => p.arc(0, -42, 4, 0, 7), 4);
  }
};

function sheet(px) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(px);
  return c;
}

export function makeItems(size) {
  const px = size * 1.24;
  return KINDS.map((name) => {
    const body = sheet(px);
    const g = body.getContext('2d');
    g.translate(px / 2, px / 2);
    g.scale(size / 100, size / 100);
    g.lineJoin = g.lineCap = 'round';
    if (ART[name]) g.drawImage(ART[name].body, -50, -50, 100, 100);
    else DRAW[name](g);
    const mask = sheet(px);
    const m = mask.getContext('2d');
    if (ART[name]) m.drawImage(ART[name].edge, px / 2 - size / 2, px / 2 - size / 2, size, size);
    else for (let i = 0; i < 16; i++) m.drawImage(body, Math.cos(i * Math.PI / 8) * size * 0.05, Math.sin(i * Math.PI / 8) * size * 0.05);
    m.globalCompositeOperation = 'source-in';
    const tint = (color) => {
      const t = sheet(px);
      const q = t.getContext('2d');
      q.drawImage(mask, 0, 0);
      q.globalCompositeOperation = 'source-in';
      q.fillStyle = color;
      q.fillRect(0, 0, px, px);
      return t;
    };
    return { body, mine: tint('#ffd35a'), theirs: tint('#6ff0e6'), white: tint('#ffffff'), dark: tint('#2a1838') };
  });
}

let ready = null;

export function useArt() {
  if (!ready) return false;
  Object.assign(ART, ready);
  ready = null;
  return true;
}

export function loadArt(base, names, wait = 3000) {
  const one = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const pair = async (n) => { const [body, edge] = await Promise.all([one(`${base}/${n}.png`), one(`${base}/${n}_edge.png`)]); return [n, { body, edge }]; };
  const all = Promise.all(names.map(pair)).then((list) => { ready = Object.fromEntries(list); }, () => {});
  return Promise.race([all, new Promise((ok) => setTimeout(ok, wait))]).then(useArt);
}
