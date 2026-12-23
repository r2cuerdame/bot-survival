import { BY_ID, WORDS } from './words.js';
import { drawCover, everyCover, titleOf } from './cover.js';

const list = document.querySelector('#list'), big = document.querySelector('#big');
const q = new URLSearchParams(location.search);
const ids = q.get('words')?.split(',') ?? WORDS.map((w) => w.id);
const px = +(q.get('px') ?? 104);
document.body.style.setProperty('--w', px + 'px');
big.onclick = () => big.close();
await document.fonts.load('40px Jua', '가');
const covers = everyCover(ids);
const start = performance.now();
let part = 0;
for (const background of [null, ...ids]) {
  const group = covers.filter((s) => s.background === background);
  const h = document.createElement('h2');
  h.textContent = `배경 ${background ? BY_ID[background].text : '없음'}, ${group.length}가지`;
  const row = document.createElement('div');
  row.className = 'row';
  list.append(h, row);
  for (const s of group) {
    const b = document.createElement('button'), c = document.createElement('canvas');
    b.setAttribute('aria-label', titleOf(s));
    c.width = c.height = px * 2;
    drawCover(c, s);
    b.append(c);
    b.onclick = () => { drawCover(big.firstElementChild, s); big.showModal(); };
    row.append(b);
    if (++part % 6 === 0) await new Promise((r) => setTimeout(r));
  }
}
window.__sheet = { count: covers.length, ms: performance.now() - start };
