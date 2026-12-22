import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const INK = '#120806';
const PIN = '#6b3a1c';
const GEL = {
  F: ['#fff1b8', '#ffb02e', '#ff4d12'],
  W: ['#e6fdff', '#5fdcff', '#1677ff'],
  L: ['#f4ffc4', '#9be84a', '#21a838'],
  K: ['#f6e6ff', '#c98bff', '#7a2cff'],
};

function defs(e) {
  const [a, b, c] = GEL[e];
  return `<linearGradient id="g${e}" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`
    + `<radialGradient id="r${e}"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
}

function svg(body, extraDefs = '', els = []) {
  const d = els.map(defs).join('') + `<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>` + extraDefs;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${d}</defs>${body}</svg>\n`;
}

function cut(id, solid, holes) {
  return `<mask id="${id}"><rect x="-20" y="-20" width="140" height="140" fill="#fff"/><g fill="#000">${holes}</g></mask><g fill="${INK}" mask="url(#${id})">${solid}</g>`;
}

function gel(shape, e, glow = true) {
  return (glow ? `<g filter="url(#blur)" opacity=".9" fill="url(#r${e})">${shape}</g>` : '') + `<g fill="url(#g${e})" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round">${shape}</g>`;
}

function pins(pts) {
  return pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9" fill="${PIN}"/><circle cx="${x - 0.5}" cy="${y - 0.5}" r=".7" fill="#c98a4a"/>`).join('');
}

function rod(x = 50, y = 72) {
  return `<path d="M${x} ${y} L${x + 4} 104" stroke="${INK}" stroke-width="1.6" opacity=".55"/>`;
}

function badge(n, e, x = 80, y = 80) {
  return `<g><circle cx="${x}" cy="${y}" r="12.5" fill="${INK}"/><circle cx="${x}" cy="${y}" r="9.6" fill="url(#g${e})"/>`
    + `<text x="${x}" y="${y + 5.6}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="900" font-size="16" fill="${INK}">${n}</text></g>`;
}

function scaled(s, inner) {
  return `<g transform="translate(50 94) scale(${s}) translate(-50 -94)">${inner}</g>`;
}

function hero(e) {
  const solid = `<path d="M50 20 C44 6 30 4 18 12 C30 12 38 16 42 26 Z"/>`
    + `<path d="M48 22 C46 10 38 4 30 3 C38 9 42 16 43 25 Z"/>`
    + `<circle cx="51" cy="33" r="12"/>`
    + `<path d="M39 34 L63 34 L62 42 L40 42 Z"/>`
    + `<path d="M36 46 Q51 38 66 46 L70 76 Q51 82 32 76 Z"/>`
    + `<path d="M40 74 L47 74 L46 90 L37 91 Z"/><path d="M55 74 L62 74 L66 91 L56 90 Z"/>`
    + `<path d="M33 92 L48 92 L48 88 L36 88 Z"/><path d="M55 88 L68 88 L70 92 L55 92 Z"/>`
    + `<path d="M63 48 L74 56 L70 61 L60 55 Z"/>`
    + `<path d="M36 52 C24 60 24 76 30 84 C38 78 40 64 36 52 Z"/>`
    + `<circle cx="73" cy="58" r="4.2"/>`;
  const holes = `<path d="M47 31 L61 30 L60 34 L47 35 Z"/>`
    + `<path d="M31 62 L34 60 L35 72 L32 74 Z"/>`
    + `<circle cx="51" cy="62" r="2.2"/><path d="M42 50 L60 50 L59 52 L43 52 Z"/>`;
  const blade = e ? gel(`<path d="M74 52 L93 14 L97 17 L78 56 Z"/>`, e) + `<path d="M68 50 L80 60 L78 62 L66 53 Z" fill="${INK}"/><path d="M71 58 L67 66" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` : `<path d="M70 58 L64 68" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
  const eyes = e ? `<g filter="url(#blur)"><path d="M48 31 L60 30.5 L60 33.5 L48 34.5 Z" fill="url(#r${e})"/></g><path d="M48 31.6 L59.5 31 L59.5 33 L48 33.8 Z" fill="url(#g${e})"/>` : '';
  return svg(rod(51, 76) + cut('h', solid, holes) + eyes + blade + pins([[51, 47], [64, 52], [44, 75], [58, 75], [37, 58]]), '', e ? [e] : []);
}

function imp(lv) {
  const solid = `<ellipse cx="50" cy="66" rx="20" ry="18"/>`
    + `<circle cx="50" cy="44" r="15"/>`
    + `<path d="M38 36 C30 30 26 22 28 12 C32 22 38 26 44 30 Z"/><path d="M62 36 C70 30 74 22 72 12 C68 22 62 26 56 30 Z"/>`
    + `<path d="M32 58 C18 48 8 52 4 62 C12 58 18 60 22 66 C14 66 10 72 12 78 C18 70 26 70 32 70 Z"/>`
    + `<path d="M68 58 C82 48 92 52 96 62 C88 58 82 60 78 66 C86 66 90 72 88 78 C82 70 74 70 68 70 Z"/>`
    + `<path d="M40 80 L46 80 L44 93 L36 93 Z"/><path d="M54 80 L60 80 L64 93 L56 93 Z"/>`
    + `<path d="M66 74 C80 78 84 88 78 92 L84 96 L74 96 L76 90 C78 84 72 80 64 80 Z"/>`
    + (lv >= 3 ? `<path d="M40 30 L44 18 L48 28 L50 14 L52 28 L56 18 L60 30 Z"/>` : '')
    + (lv >= 4 ? `<path d="M20 40 L26 30 L30 42 Z"/><path d="M80 40 L74 30 L70 42 Z"/>` : '');
  const holes = `<path d="M42 52 Q50 58 58 52 L56 55 Q50 59 44 55 Z"/><path d="M45 54 L47 57 L49 54 Z" /><path d="M51 54 L53 57 L55 54 Z"/>`
    + `<path d="M12 62 L18 63 L16 66 Z"/><path d="M88 62 L82 63 L84 66 Z"/>`;
  const fl = gel(`<path d="M50 30 C42 24 44 14 48 8 C48 16 52 16 52 10 C58 16 58 26 50 30 Z"/>`, 'F');
  const eyes = gel(`<path d="M37 38 L49 43 L38 48 Z"/><path d="M63 38 L51 43 L62 48 Z"/>`, 'F');
  return svg(rod(50, 80) + scaled(0.74 + lv * 0.07, cut('m', solid, holes) + (lv >= 2 ? fl : '') + eyes + pins([[50, 58], [34, 62], [66, 62]])) + badge(lv, 'F'), '', ['F']);
}

function naga(lv) {
  const solid = `<path d="M50 24 C66 24 72 40 70 56 C68 70 74 80 84 84 C76 94 56 96 44 92 C30 88 28 74 34 62 C38 52 30 44 34 36 C38 28 44 24 50 24 Z"/>`
    + `<path d="M42 26 C40 16 46 8 52 6 C50 12 54 14 58 10 C58 16 62 18 66 16 C64 24 60 28 56 28 Z"/>`
    + `<path d="M30 54 C20 50 14 54 10 60 C16 60 20 62 24 66 C20 68 18 74 20 78 C26 70 30 66 34 64 Z"/>`
    + `<path d="M74 58 L90 28" stroke="${INK}" stroke-width="3.4"/>`
    + `<path d="M84 26 L84 18 L86 26 L90 14 L94 28 L96 20 L96 30 L86 32 Z"/>`
    + (lv >= 3 ? `<path d="M36 30 L28 20 L40 26 Z"/><path d="M64 30 L72 18 L62 26 Z"/>` : '')
    + (lv >= 4 ? `<path d="M30 84 C20 86 14 80 12 74 C20 78 26 78 32 76 Z"/>` : '');
  const holes = `<circle cx="40" cy="70" r="2.4"/><circle cx="48" cy="76" r="2"/><circle cx="56" cy="72" r="2.2"/><circle cx="46" cy="64" r="1.7"/><circle cx="62" cy="80" r="2"/>`
    + `<path d="M42 50 Q50 54 58 49 L57 52 Q50 57 43 53 Z"/>`;
  const fin = gel(`<path d="M46 26 C48 18 52 14 54 12 C54 18 58 20 62 18 C60 24 56 28 52 28 Z"/>`, 'W');
  const eyes = gel(`<circle cx="44" cy="40" r="3.6"/><circle cx="58" cy="40" r="3.6"/>`, 'W');
  const bub = `<g fill="none" stroke="url(#gW)" stroke-width="1.6" opacity=".9"><circle cx="18" cy="30" r="3"/><circle cx="12" cy="40" r="2"/><circle cx="22" cy="20" r="1.6"/></g>`;
  return svg(rod(50, 82) + scaled(0.74 + lv * 0.07, cut('m', solid, holes) + (lv >= 2 ? fin : '') + eyes + bub + pins([[50, 60], [30, 60], [72, 60]])) + badge(lv, 'W'), '', ['W']);
}

function shroom(lv) {
  const solid = `<path d="M10 52 C10 28 30 14 50 14 C70 14 90 28 90 52 C76 58 24 58 10 52 Z"/>`
    + `<path d="M34 54 L66 54 C70 66 68 80 62 88 L38 88 C32 80 30 66 34 54 Z"/>`
    + `<path d="M34 64 C24 62 18 68 16 76 C22 72 26 72 32 74 Z"/><path d="M66 64 C76 62 82 68 84 76 C78 72 74 72 68 74 Z"/>`
    + `<path d="M36 86 L46 86 L44 94 L32 94 Z"/><path d="M54 86 L64 86 L68 94 L56 94 Z"/>`
    + `<path d="M50 16 C50 8 54 4 58 2 C58 8 56 12 52 16 Z"/>`
    + (lv >= 3 ? `<path d="M20 34 L12 22 L26 30 Z"/><path d="M80 34 L88 22 L74 30 Z"/>` : '')
    + (lv >= 4 ? `<path d="M30 20 L28 8 L36 18 Z"/><path d="M70 20 L72 8 L64 18 Z"/>` : '');
  const holes = `<circle cx="30" cy="36" r="5"/><circle cx="52" cy="28" r="4"/><circle cx="70" cy="40" r="4.4"/><circle cx="40" cy="46" r="2.6"/><circle cx="80" cy="48" r="2"/>`
    + `<path d="M42 72 Q50 78 58 72 L57 75 Q50 80 43 75 Z"/>`;
  const leaf = gel(`<path d="M56 10 C62 0 76 0 82 4 C76 12 66 16 56 12 Z"/>`, 'L');
  const eyes = gel(`<path d="M36 59 L47 63 L37 68 Z"/><path d="M64 59 L53 63 L63 68 Z"/>`, 'L');
  return svg(rod(50, 84) + scaled(0.74 + lv * 0.07, cut('m', solid, holes) + (lv >= 2 ? leaf : '') + eyes + pins([[50, 56], [36, 70], [64, 70]])) + badge(lv, 'L'), '', ['L']);
}

function skel(lv) {
  const solid = `<circle cx="50" cy="28" r="14"/><path d="M42 38 L58 38 L57 46 L43 46 Z"/>`
    + `<path d="M48 46 L52 46 L52 82 L48 82 Z"/>`
    + `<path d="M36 52 Q50 46 64 52 L62 56 Q50 51 38 56 Z"/><path d="M37 60 Q50 54 63 60 L61 64 Q50 59 39 64 Z"/><path d="M39 68 Q50 63 61 68 L59 72 Q50 67 41 72 Z"/>`
    + `<path d="M38 78 L62 78 L60 84 L40 84 Z"/>`
    + `<path d="M36 52 L24 66 L22 64 L34 50 Z"/><path d="M64 52 L74 64 L72 66 L62 54 Z"/>`
    + `<path d="M42 84 L45 84 L42 94 L37 94 Z"/><path d="M55 84 L58 84 L63 94 L58 94 Z"/>`
    + `<path d="M74 66 L78 6 L81 6 L77 66 Z"/><path d="M75 10 L79 0 L84 10 Z"/>`
    + (lv >= 2 ? `<path d="M36 18 L40 8 L45 15 L50 5 L55 15 L60 8 L64 18 Z"/>` : '');
  const holes = `<path d="M42 26 L48 28 L44 33 Z"/><path d="M58 26 L52 28 L56 33 Z"/><path d="M49 34 L51 34 L50 37 Z"/>`
    + `<path d="M45 42 L46 42 L46 45 L45 45 Z"/><path d="M49 42 L51 42 L51 45 L49 45 Z"/><path d="M54 42 L55 42 L55 45 L54 45 Z"/>`;
  const eyes = gel(`<circle cx="45" cy="29.5" r="2.2"/><circle cx="55" cy="29.5" r="2.2"/>`, 'K');
  return svg(rod(50, 82) + scaled(0.82 + lv * 0.08, cut('m', solid, holes) + eyes + pins([[50, 52], [36, 52], [64, 52]])), '', ['K']);
}

function bones() {
  const solid = `<path d="M18 84 L70 70 L72 76 L20 90 Z"/><circle cx="17" cy="84" r="4.5"/><circle cx="20" cy="91" r="4.5"/><circle cx="71" cy="69" r="4.5"/><circle cx="73" cy="77" r="4.5"/>`
    + `<path d="M30 70 L82 88 L80 94 L28 76 Z"/><circle cx="29" cy="69" r="4.2"/><circle cx="26" cy="76" r="4.2"/><circle cx="83" cy="86" r="4.2"/><circle cx="81" cy="94" r="4.2"/>`
    + `<path d="M36 66 C36 52 44 46 52 46 C62 46 68 54 66 66 L62 72 L42 72 Z"/>`;
  const holes = `<path d="M42 58 L49 60 L44 65 Z"/><path d="M61 58 L54 60 L59 65 Z"/><path d="M50 66 L53 66 L51.5 69 Z"/>`;
  const eyes = `<g opacity=".85">` + gel(`<circle cx="45.5" cy="61" r="1.8"/><circle cx="57.5" cy="61" r="1.8"/>`, 'K') + `</g>`;
  return svg(cut('b', solid, holes) + eyes, '', ['K']);
}

function rune(e, lv) {
  const len = 30 + lv * 8;
  const t = Math.min(1, len / 62);
  const tipX = 24 + 58 * t, tipY = 76 - 58 * t;
  const blade = `<path d="M30 66 L${tipX - 4} ${tipY - 1} L${tipX + 2} ${tipY - 3} L${tipX + 1} ${tipY + 3} L34 70 Z"/>`;
  const guard = `<path d="M22 60 L26 56 L42 72 L38 76 Z" fill="${INK}"/><path d="M28 70 L16 82" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/><circle cx="14" cy="84" r="4.5" fill="${INK}"/>`;
  const shine = `<path d="M34 64 L${tipX - 6} ${tipY + 1}" stroke="#fff" stroke-width="1.2" opacity=".75" stroke-linecap="round"/>`;
  return svg(`<g transform="translate(0 2)">` + gel(blade, e) + shine + guard + `</g>` + badge(lv, e, 76, 80), '', [e]);
}

function wall() {
  const bricks = [];
  for (let r = 0; r < 4; r++) {
    const y = r * 25;
    bricks.push(`<path d="M0 ${y} L100 ${y}"/>`);
    const off = r % 2 ? 25 : 0;
    for (let x = off; x < 100; x += 50) if (x > 0) bricks.push(`<path d="M${x} ${y} L${x} ${y + 25}"/>`);
  }
  return svg(`<rect width="100" height="100" fill="#160b07"/><g stroke="#2c160c" stroke-width="2.2">${bricks.join('')}</g>`
    + `<g fill="#0c0604" opacity=".8"><rect x="6" y="5" width="38" height="16" rx="2"/><rect x="56" y="5" width="38" height="16" rx="2"/><rect x="31" y="30" width="38" height="16" rx="2"/><rect x="6" y="55" width="38" height="16" rx="2"/><rect x="56" y="55" width="38" height="16" rx="2"/><rect x="31" y="80" width="38" height="16" rx="2"/></g>`);
}

function floor() {
  return svg(`<g stroke="#5a2a0e" stroke-width="1.4" opacity=".28" fill="none"><path d="M0 8 L0 0 L8 0"/><path d="M92 0 L100 0 L100 8"/><path d="M100 92 L100 100 L92 100"/><path d="M8 100 L0 100 L0 92"/></g>`
    + `<circle cx="50" cy="50" r="1.4" fill="#5a2a0e" opacity=".18"/>`);
}

function exit() {
  const glow = `<radialGradient id="xg" cx=".5" cy=".7" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#fff2b0"/><stop offset="1" stop-color="#ffb84a"/></radialGradient>`;
  const solid = `<path d="M12 96 L12 44 C12 18 30 6 50 6 C70 6 88 18 88 44 L88 96 Z"/>`;
  const holes = `<path d="M24 96 L24 46 C24 28 36 18 50 18 C64 18 76 28 76 46 L76 96 Z"/>`;
  const steps = `<g fill="${INK}" opacity=".85"><rect x="24" y="86" width="52" height="10"/><rect x="30" y="78" width="40" height="8"/><rect x="36" y="71" width="28" height="7"/></g>`;
  const keystone = `<path d="M44 4 L56 4 L54 14 L46 14 Z" fill="#ffcf5a" stroke="${INK}" stroke-width="2"/>`;
  return svg(`<path d="M24 96 L24 46 C24 28 36 18 50 18 C64 18 76 28 76 46 L76 96 Z" fill="url(#xg)"/><g filter="url(#blur)" opacity=".8"><ellipse cx="50" cy="60" rx="24" ry="30" fill="#fff6cf"/></g>` + steps + cut('x', solid, holes) + keystone, glow);
}

function prism() {
  const facets = `<path d="M50 14 L50 50 L22 52 Z" fill="url(#gF)"/><path d="M50 14 L78 52 L50 50 Z" fill="url(#gW)"/><path d="M22 52 L50 50 L78 52 L50 86 Z" fill="url(#gL)"/>`;
  const glow = `<g filter="url(#blur)" opacity=".9"><path d="M50 10 L82 52 L50 90 L18 52 Z" fill="#fff4c8"/></g>`;
  const frame = `<path d="M50 10 L82 52 L50 90 L18 52 Z" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M50 14 L50 50 M22 52 L78 52 M50 50 L50 86" stroke="${INK}" stroke-width="2.2"/>`
    + `<path d="M50 2 L54 10 L46 10 Z M50 98 L54 90 L46 90 Z M10 52 L18 48 L18 56 Z M90 52 L82 48 L82 56 Z" fill="${INK}"/>`;
  return svg(glow + facets + frame, '', ['F', 'W', 'L']);
}

function crate() {
  const solid = `<rect x="12" y="14" width="76" height="76" rx="3"/>`;
  const holes = `<path d="M24 26 L44 26 L24 46 Z"/><path d="M56 26 L76 26 L76 46 Z"/><path d="M24 54 L24 78 L44 78 Z"/><path d="M76 54 L76 78 L56 78 Z"/>`
    + `<path d="M50 40 L60 50 L50 60 L40 50 Z"/>`;
  return svg(cut('c', solid, holes) + pins([[18, 20], [82, 20], [18, 84], [82, 84]]) + `<rect x="12" y="88" width="76" height="4" fill="${INK}" opacity=".5"/>`);
}

const files = {
  'hero.svg': hero(null), 'hero_f.svg': hero('F'), 'hero_w.svg': hero('W'), 'hero_l.svg': hero('L'),
  'mon_K1.svg': skel(1), 'mon_K2.svg': skel(2), 'bones.svg': bones(),
  'wall.svg': wall(), 'floor.svg': floor(), 'exit.svg': exit(), 'prism.svg': prism(), 'crate.svg': crate(),
};
for (let lv = 1; lv <= 4; lv++) {
  files[`mon_F${lv}.svg`] = imp(lv);
  files[`mon_W${lv}.svg`] = naga(lv);
  files[`mon_L${lv}.svg`] = shroom(lv);
  for (const e of 'FWL') files[`rune_${e.toLowerCase()}${lv}.svg`] = rune(e, lv);
}
for (const [f, s] of Object.entries(files)) fs.writeFileSync(path.join(OUT, f), s);
const order = ['hero', 'hero_f', 'hero_w', 'hero_l', 'floor', 'wall', 'exit', 'prism', 'crate', 'bones', 'mon_K1', 'mon_K2'];
for (const e of 'FWL') for (let lv = 1; lv <= 4; lv++) order.push(`mon_${e}${lv}`);
for (const e of 'fwl') for (let lv = 1; lv <= 4; lv++) order.push(`rune_${e}${lv}`);
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(order.map((k) => `${k}.svg`), null, 1) + '\n');
console.log('wrote', Object.keys(files).length, 'svg');
