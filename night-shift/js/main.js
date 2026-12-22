import { createShift } from './core.js';
import { createSound } from './sound.js';
import { loadArt, drawAnimal, drawCell, drawBars, drawFoot, drawWatcher } from './art.js';

const query = new URLSearchParams(location.search);
const QA = query.get('qa') === '1';
const SEED = query.get('seed');
const canvas = document.getElementById('stage');
const g = canvas.getContext('2d', { alpha: false });
const sound = createSound();
const KEY = 'nightShift.save';
const save = { kicks: 0, tries: 0, clears: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { save.kicks = 0; }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { return; } };

const TINTS = [['#7fc4b2', '#5f9f95', '#8b7a8c'], ['#e0a98f', '#bd8478', '#7d7490'], ['#93a8dc', '#7284bd', '#8a7f86'], ['#c7b57a', '#a39164', '#7a6f8a']];
const WHO = { rabbit: '토끼', raccoon: '너구리', giraffe: '기린', innocent: '양' };
const CLUE = {
  rabbit: ['바닥에 귀를 대고 숟가락질했다', '땅굴로 나갔다'],
  raccoon: ['자기를 닮은 인형을 만졌다', '인형만 눕혀 두고 나갔다'],
  giraffe: ['환풍구를 올려다봤다', '환풍구로 나갔다']
};
const W = 390;
let H = 844;
let scale = 1;
let L;
let shift = null;
let mode = 'title';
let clock = 0;
let since = 0;
let shake = 0;
let impact = null;
let film = null;
let ending = null;
let foleyAt = [0, 0, 0, 0];
let cells = [];
let bigCells = [];
const cache = [];
let desk = null;
let bars = null;

const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => 1 - (1 - clamp(x)) ** 3;
const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const mixRect = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k });

const statics = Array.from({ length: 4 }, () => {
  const c = sheet(120, 90);
  const x = c.getContext('2d');
  const d = x.createImageData(120, 90);
  for (let i = 0; i < d.data.length; i += 4) { const v = 40 + Math.random() * 150; d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = v * 1.08; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0);
  return c;
});

function layout() {
  const vw = innerWidth;
  const vh = innerHeight;
  const ratio = clamp(vh / vw, 1.72, 2.3);
  const cw = Math.min(vw, vh / ratio);
  H = Math.round(W * ratio);
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.style.width = `${cw}px`;
  canvas.style.height = `${cw * ratio}px`;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(cw * ratio * dpr);
  scale = canvas.width / W;
  const spare = H - 671;
  const top = 72 + spare * 0.3;
  const gap = 146 + Math.min(16, spare * 0.09);
  const mon = [0, 1, 2, 3].map((i) => ({ x: i % 2 ? 206 : 16, y: top + (i >> 1) * gap, w: 168, h: 126 }));
  const low = top + gap * 2 + 2;
  L = {
    top, mon,
    dead: { x: 26, y: low, w: 116, h: 87 },
    note: { x: 166, y: low + 4, w: 200, h: 82 },
    desk: low + 104,
    big: { x: 16, y: top + 6, w: 358, h: 268.5 },
    thumbs: [0, 1, 2].map((i) => ({ x: 24 + i * 119, y: top + 306, w: 104, h: 78 }))
  };
  desk = null;
  cells = [];
  bigCells = [];
  cache.length = 0;
}

function text(s, x, y, size, color, align = 'center', rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.font = `${size}px Jua, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, 0, 0);
  g.restore();
}

function cellPicture(i, w) {
  const list = w > 300 ? bigCells : cells;
  const tally = save.kicks;
  if (list[i]?.tally !== tally) {
    const c = sheet(w * scale, w * 0.75 * scale);
    const x = c.getContext('2d');
    x.scale(c.width / 1080, c.width / 1080);
    drawCell(x, TINTS[i], i === 1 ? tally : 0);
    list[i] = { c, tally };
  }
  return list[i].c;
}

function flight(x, u) {
  const fly = clamp(u / 0.26);
  const fall = clamp((u - 0.26) / 0.3);
  const drop = fall < 1 ? fall * fall : 1 - Math.sin(clamp((u - 0.56) / 0.2) * Math.PI) * 0.12;
  const s = 1 - 0.3 * Math.sin(fly * Math.PI / 2) + 0.3 * clamp((u - 0.75) / 0.25);
  x.translate(540, 480);
  x.translate(0, -190 * Math.sin(fly * Math.PI / 2) + 190 * drop);
  x.rotate((1 - fly) * -0.5 + Math.sin(u * 16) * 0.12 * (1 - clamp(u)));
  const squash = u > 0.2 && u < 0.36 ? 0.24 : 0;
  x.scale(s * (1 + squash), s * (1 - squash));
  x.translate(-540, -480);
}

function paintFeed(x, w, i, room, opt = {}) {
  const k = w / 1080;
  x.drawImage(cellPicture(i, w), 0, 0, w, w * 0.75);
  x.save(); x.scale(k, k);
  if (impact && impact.room === i && impact.u >= 0) {
    x.save(); flight(x, impact.u); drawAnimal(x, room.who, 'kicked', 0, clock); x.restore();
    if (impact.u < 0.3) burst(x, impact.u);
  } else if (!(impact && impact.room === i && impact.gone)) drawAnimal(x, room.who, opt.state || room.state, opt.act ?? room.act, (opt.t ?? clock) + i * 1.7);
  if (room.state === 'kicked' && !(impact && impact.room === i)) for (let n = 0; n < 3; n++) { const a = clock * 5 + n * 2.1; star(x, 540 + Math.cos(a) * 120, 330 + Math.sin(a) * 30, 20); }
  drawBars(x);
  if (impact && impact.room === i) drawFoot(x, impact.foot);
  x.restore();
}

function star(x, a, b, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const q = i / 10 * Math.PI * 2 - Math.PI / 2; const d = i % 2 ? r * 0.45 : r; x.lineTo(a + Math.cos(q) * d, b + Math.sin(q) * d); } x.closePath(); x.fillStyle = '#ffe066'; x.fill(); x.strokeStyle = '#2a1c2b'; x.lineWidth = 6; x.stroke(); }

function burst(x, u) {
  const r = 150 + u * 700;
  x.save(); x.globalAlpha = clamp(1 - u / 0.3); x.translate(540, 500);
  x.beginPath();
  for (let i = 0; i < 22; i++) { const q = i / 22 * Math.PI * 2; const d = i % 2 ? r * 0.62 : r; x.lineTo(Math.cos(q) * d, Math.sin(q) * d); }
  x.closePath(); x.fillStyle = '#fff3b0'; x.fill(); x.strokeStyle = '#ff8a3c'; x.lineWidth = 22; x.stroke();
  x.restore();
}

function glass(r, dim = 0) {
  g.save();
  g.fillStyle = 'rgba(8,4,16,.13)';
  const step = r.w > 200 ? 4 : 3;
  for (let y = r.y; y < r.y + r.h; y += step) g.fillRect(r.x, y, r.w, 1.1);
  const roll = r.y + ((clock * 42) % (r.h + 60)) - 60;
  g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(r.x, Math.max(r.y, roll), r.w, 34);
  const v = g.createRadialGradient(r.x + r.w / 2, r.y + r.h / 2, r.h * 0.42, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.68);
  v.addColorStop(0, 'rgba(8,4,16,0)'); v.addColorStop(1, 'rgba(8,4,16,.62)');
  g.fillStyle = v; g.fillRect(r.x, r.y, r.w, r.h);
  g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.ellipse(r.x + r.w * 0.28, r.y + r.h * 0.05, r.w * 0.3, r.h * 0.09, -0.12, 0, 7); g.fill();
  if (dim) { g.fillStyle = `rgba(10,6,18,${dim})`; g.fillRect(r.x, r.y, r.w, r.h); }
  g.restore();
}

function casing(r, tone = '#6a6078') {
  const b = r.w > 200 ? 13 : 9;
  g.fillStyle = 'rgba(6,3,12,.5)'; g.beginPath(); g.roundRect(r.x - b + 3, r.y - b + 7, r.w + b * 2, r.h + b * 2 + 9, 16); g.fill();
  const m = g.createLinearGradient(0, r.y - b, 0, r.y + r.h + b + 9);
  m.addColorStop(0, tone); m.addColorStop(1, '#3a3246');
  g.fillStyle = m; g.beginPath(); g.roundRect(r.x - b, r.y - b, r.w + b * 2, r.h + b * 2 + 9, 16); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(r.x - b + 2, r.y - b + 2, r.w + b * 2 - 4, r.h + b * 2 + 5, 14); g.stroke();
  g.fillStyle = '#120c18'; g.beginPath(); g.roundRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 12); g.fill();
}

function screen(r, paint) { g.save(); g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, r.w > 200 ? 18 : 11); g.clip(); paint(); g.restore(); }

function noise(r, alpha = 1) { g.save(); g.globalAlpha = alpha; g.imageSmoothingEnabled = false; g.drawImage(statics[Math.floor(clock * 18) % 4], r.x, r.y, r.w, r.h); g.restore(); }

function label(r, i) {
  const s = r.w > 200 ? 15 : 10;
  const m = Math.floor(clockMinutes());
  g.save(); g.shadowColor = '#000'; g.shadowBlur = 3;
  text(`${i + 1}호실`, r.x + s * 0.8, r.y + s, s, '#f4ffe9', 'left');
  text(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, r.x + r.w - s * 0.8, r.y + r.h - s, s, '#f4ffe9', 'right');
  g.restore();
}

const clockMinutes = () => (shift ? shift.time / shift.R.length * 360 : 0);

function monitor(i, r, room, opt = {}) {
  if (!opt.bare) casing(r);
  screen(r, () => {
    if (room.dark > 0 && !(impact && impact.room === i)) {
      noise(r);
      g.fillStyle = 'rgba(10,6,18,.55)'; g.fillRect(r.x, r.y, r.w, r.h);
      text('신호 없음', r.x + r.w / 2, r.y + r.h / 2, r.w > 200 ? 26 : 17, '#fff');
    } else if (r.w > 200) { g.save(); g.translate(r.x, r.y); paintFeed(g, r.w, i, room, opt); g.restore(); }
    else {
      const f = (cache[i] ||= { c: sheet(168 * scale, 126 * scale), at: -1 });
      if (clock - f.at > 1 / 15 || clock < f.at) {
        const x = f.c.getContext('2d');
        x.setTransform(scale, 0, 0, scale, 0, 0);
        paintFeed(x, 168, i, room, opt);
        f.at = clock + i * 0.004;
      }
      if (opt.blur) { g.imageSmoothingEnabled = true; const s = (cache[i].s ||= sheet(22, 17)); const x = s.getContext('2d'); x.drawImage(f.c, 0, 0, 22, 17); g.drawImage(s, r.x, r.y, r.w, r.h); }
      else g.drawImage(f.c, r.x, r.y, r.w, r.h);
    }
    glass(r, opt.dim);
    if (!opt.blur) label(r, i);
  });
}

function deskPicture() {
  if (desk) return desk;
  desk = sheet(canvas.width, canvas.height);
  const main = desk.getContext('2d');
  const x = main;
  x.scale(scale, scale);
  const w = x.createLinearGradient(0, 0, 0, L.desk);
  w.addColorStop(0, '#2c2436'); w.addColorStop(1, '#463a50');
  x.fillStyle = w; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(0,0,0,.2)'; x.lineWidth = 2;
  for (let y = 0; y < L.desk; y += 34) for (let k = (y / 34) % 2 ? -34 : 0; k < W; k += 68) x.strokeRect(k, y, 68, 34);
  const glow = x.createRadialGradient(195, L.top + 150, 40, 195, L.top + 150, 330);
  glow.addColorStop(0, 'rgba(150,220,200,.24)'); glow.addColorStop(1, 'rgba(10,5,20,.45)');
  x.fillStyle = glow; x.fillRect(0, 0, W, L.desk);
  const d = x.createLinearGradient(0, L.desk, 0, H);
  d.addColorStop(0, '#9a6a4c'); d.addColorStop(0.12, '#7c5340'); d.addColorStop(1, '#3f2a2b');
  x.fillStyle = d; x.fillRect(0, L.desk, W, H - L.desk);
  x.fillStyle = '#b98461'; x.fillRect(0, L.desk, W, 5);
  x.strokeStyle = 'rgba(40,20,20,.25)'; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(0, L.desk + 24 + i * 30); x.bezierCurveTo(120, L.desk + 14 + i * 34, 260, L.desk + 40 + i * 26, W, L.desk + 22 + i * 32); x.stroke(); }
  const y = L.desk + 30;
  const ink = (f) => { x.fillStyle = f; x.fill(); x.strokeStyle = '#22151f'; x.lineWidth = 3.5; x.lineJoin = 'round'; x.stroke(); };
  x.beginPath(); x.ellipse(58, y + 52, 46, 10, 0, 0, 7); x.fillStyle = 'rgba(20,8,14,.35)'; x.fill();
  x.beginPath(); x.ellipse(92, y + 18, 15, 17, 0, 0, 7); x.strokeStyle = '#22151f'; x.lineWidth = 13; x.stroke(); x.strokeStyle = '#e9ddcb'; x.lineWidth = 7; x.stroke();
  x.beginPath(); x.roundRect(24, y - 10, 64, 62, 12); ink('#e9ddcb');
  x.beginPath(); x.ellipse(56, y - 8, 30, 8, 0, 0, 7); ink('#4a2c22');
  x.fillStyle = '#d9727b'; x.beginPath(); x.moveTo(56, y + 38); x.bezierCurveTo(30, y + 18, 46, y + 4, 56, y + 18); x.bezierCurveTo(66, y + 4, 82, y + 18, 56, y + 38); x.fill();
  if (H > 780) {
    const q = H - 92;
    x.beginPath(); x.ellipse(84, q + 34, 62, 13, 0, 0, 7); x.fillStyle = 'rgba(20,8,14,.35)'; x.fill();
    x.beginPath(); x.ellipse(82, q, 50, 38, 0, 0, 7); ink('#e6a25c');
    x.beginPath(); x.ellipse(82, q - 5, 44, 31, 0, 0, 7); x.fillStyle = '#f08aa0'; x.fill();
    x.beginPath(); x.ellipse(82, q - 3, 15, 10, 0, 0, 7); ink('#5a3a30');
    [[54, -14, '#fff'], [70, -26, '#ffe066'], [98, -25, '#8fd0b5'], [113, -8, '#fff'], [104, 14, '#ffe066'], [60, 11, '#8fd0b5']].forEach(([a, b, c]) => { x.save(); x.translate(a, q + b); x.rotate(a); x.fillStyle = c; x.fillRect(-6, -2, 12, 4); x.restore(); });
  }
  for (let i = 0; i < 2; i++) {
    x.save(); x.translate(226 + i * 78, H + 26); x.rotate(i ? 0.13 : -0.1);
    x.beginPath(); x.roundRect(-34, -124, 68, 190, 30); ink('#3b2430');
    x.beginPath(); x.roundRect(-27, -116, 54, 84, 22); x.fillStyle = '#6a4150'; x.fill();
    for (let n = 0; n < 4; n++) { x.beginPath(); x.roundRect(-23, -106 + n * 17, 46, 8, 4); x.fillStyle = '#2a1720'; x.fill(); }
    x.restore();
  }
  return desk;
}

function room() {
  g.drawImage(deskPicture(), 0, 0, W, H);
  const y = L.top - 41;
  g.fillStyle = '#17101c'; g.beginPath(); g.roundRect(126, y - 17, 138, 38, 9); g.fill();
  g.strokeStyle = '#6a6078'; g.lineWidth = 3; g.stroke();
  const m = Math.floor(clockMinutes());
  const held = shift && mode === 'play' && shift.rooms.some((r) => r.dark > 0);
  const lit = !held || clock % 0.5 < 0.25;
  text(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, 195, y + 3, 28, lit ? '#ff9f6b' : '#54302c');
  if (held) text('멈춤', 292, y + 3, 15, '#ff9f6b');
}

function deadMonitor(on = 0) {
  const r = L.dead;
  casing(r, '#565063');
  screen(r, () => {
    g.fillStyle = '#0d0912'; g.fillRect(r.x, r.y, r.w, r.h);
    if (on > 0) { if (on < 1) noise(r, 1 - on * 0.5); else { g.save(); g.translate(r.x, r.y); watchFeed(r.w, 0, 0); g.restore(); } }
    glass(r);
  });
  if (!on) {
    g.save(); g.translate(r.x + r.w / 2, r.y + r.h / 2); g.rotate(-0.09);
    g.fillStyle = '#f0e3b6'; g.fillRect(-32, -16, 64, 34); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(-12, -23, 24, 12);
    text('고장', 0, 2, 20, '#7a2f3f'); g.restore();
  }
}

function watchFeed(w, turn, hand) {
  const k = w / 1080;
  g.save(); g.scale(k, k);
  const b = g.createLinearGradient(0, 0, 0, 810); b.addColorStop(0, '#2b2438'); b.addColorStop(1, '#15101c');
  g.fillStyle = b; g.fillRect(0, 0, 1080, 810);
  for (let i = 0; i < 6; i++) { const x = 90 + (i % 3) * 320; const y = 60 + (i / 3 | 0) * 210; g.fillStyle = '#4a4158'; g.beginPath(); g.roundRect(x, y, 260, 180, 22); g.fill(); g.fillStyle = i === 5 ? '#0c0810' : TINTS[i % 4][0]; g.globalAlpha = 0.75; g.beginPath(); g.roundRect(x + 18, y + 18, 224, 140, 14); g.fill(); g.globalAlpha = 1; }
  g.fillStyle = '#4b332f'; g.fillRect(0, 560, 1080, 250);
  drawWatcher(g, turn, hand, clock);
  g.restore();
}

function note(lines, big = false) {
  const r = L.note;
  g.save(); g.translate(r.x + r.w / 2, r.y + r.h / 2); g.rotate(0.022);
  g.fillStyle = 'rgba(8,4,12,.35)'; g.fillRect(-r.w / 2 + 3, -r.h / 2 + 5, r.w, r.h);
  g.fillStyle = '#f6ecc9'; g.fillRect(-r.w / 2, -r.h / 2, r.w, r.h);
  g.fillStyle = 'rgba(217,114,123,.75)'; g.fillRect(-26, -r.h / 2 - 8, 52, 15);
  lines.forEach((s, i) => text(s, 0, (i - (lines.length - 1) / 2) * 25 + 4, big && i === 0 ? 24 : 18, i === 0 ? '#3a2430' : '#7a4a50'));
  g.restore();
}

function plate(y, h) {
  g.save(); g.fillStyle = 'rgba(8,4,12,.4)'; g.beginPath(); g.roundRect(25, y + 6, 346, h, 8); g.fill();
  g.fillStyle = '#f6ecc9'; g.beginPath(); g.roundRect(22, y, 346, h, 8); g.fill();
  g.strokeStyle = '#c9b88a'; g.lineWidth = 2; g.stroke(); g.restore();
}

function stamp(s, y, x = 195) {
  const p = 1 + Math.sin(clock * 5) * 0.025;
  g.save(); g.translate(x, y); g.rotate(-0.03); g.scale(p, p);
  g.fillStyle = '#c8434f'; g.beginPath(); g.roundRect(-96, -27, 192, 54, 13); g.fill(); g.strokeStyle = '#7a2230'; g.lineWidth = 4; g.stroke();
  text(s, 0, 2, 27, '#fff6e0'); g.restore();
}

const fresh = () => createShift({ seed: SEED ? Number(SEED) + save.tries : (Math.random() * 1e9) | 0 });

function begin() {
  save.tries++; store();
  shift = fresh(); mode = 'play'; since = 0; impact = null; film = null; ending = null; foleyAt = [0, 0, 0, 0];
  cache.length = 0;
  sound.start(); sound.back();
}

function finish() {
  since = 0; impact = null; cache.length = 0;
  if (shift.over === 'clear') { mode = 'clear'; save.clears++; sound.stop(); sound.clear(); }
  else { mode = 'out'; film = { room: shift.out, who: shift.rooms[shift.out].who }; sound.stop(); sound.gone(); }
  store();
}

function handle(e) {
  const r = shift.rooms[e.room];
  if (e.type === 'look') sound.look(e.room);
  else if (e.type === 'back') { sound.back(); impact = null; }
  else if (e.type === 'signal') sound.signal(e.room);
  else if (e.type === 'kick' || e.type === 'wrong') { impact = { room: e.room, hit: e.type === 'kick', at: clock, foot: 0, u: -1, was: r.state }; sound.swing(); }
}

function drivePlay(dt) {
  shift.update(dt);
  shift.take().forEach(handle);
  if (impact) {
    const p = clock - impact.at;
    impact.foot = p / 0.62;
    const before = impact.u;
    impact.u = p - 0.17;
    if (before < 0 && impact.u >= 0) { shake = 1; save.kicks++; store(); sound.boot(impact.hit); }
    if (!impact.hit && p > 1 && !impact.cut) { impact.cut = true; sound.cut(impact.room); }
  }
  shift.rooms.forEach((r, i) => {
    if (r.dark > 0 || (impact && impact.room === i) || (r.state !== 'suspicious' && r.state !== 'escape')) return;
    if (clock < foleyAt[i]) return;
    foleyAt[i] = clock + (r.state === 'escape' ? 0.36 : 0.7);
    sound.foley(r.who, i, shift.view === i, r.state === 'escape');
  });
  sound.music.eerie = shift.rooms.some((r) => r.state === 'escape') ? 1 : 0;
  if (shift.over) finish();
}

function drawPlay() {
  room();
  const v = shift.view;
  if (v === null) {
    shift.rooms.forEach((r, i) => monitor(i, L.mon[i], r));
    deadMonitor();
    if (save.clears === 0 && shift.kicks === 0) note(['수상한 방을 톡']);
    return;
  }
  const k = ease(1 - shift.zoomLeft / shift.R.zoom);
  g.fillStyle = `rgba(10,6,18,${0.62 * k})`; g.fillRect(0, 0, W, H);
  const others = shift.rooms.map((r, i) => i).filter((i) => i !== v);
  others.forEach((i, n) => monitor(i, mixRect(L.mon[i], L.thumbs[n], k), shift.rooms[i], { blur: true, dim: 0.35 }));
  const r = mixRect(L.mon[v], L.big, k);
  if (shake > 0) { r.x += Math.sin(clock * 90) * 9 * shake; r.y += Math.cos(clock * 77) * 7 * shake; }
  casing(r);
  monitor(v, r, shift.rooms[v], { bare: true });
  if (impact && !impact.hit && clock - impact.at > 1) screen(r, () => noise(r, clamp((clock - impact.at - 1) / 0.2)));
  if (impact && impact.u > 0 && impact.u < 0.5) { const s = 1 + ease(impact.u / 0.12) * 0.3; g.save(); g.translate(292, r.y + 62); g.rotate(0.16); g.scale(s, s); g.lineWidth = 10; g.strokeStyle = '#2a1c2b'; g.lineJoin = 'round'; g.font = '46px Jua'; g.textAlign = 'center'; g.strokeText('뻥!', 0, 0); g.fillStyle = '#ffe066'; g.fillText('뻥!', 0, 0); g.restore(); }
  if (impact) { if (!impact.hit && impact.u > 0.15) say('아직 안 나갔는데…'); }
  else if (k > 0.9) say(shift.kicks === 0 && shift.rooms[v].who !== 'innocent' && save.clears === 0 ? '빠져나가는 순간에 톡' : '바깥을 누르면 뒤로');
}

function say(s) { const y = L.desk + 106; g.save(); g.shadowColor = '#000'; g.shadowBlur = 6; text(s, 195, y, 23, '#f6ecc9'); g.restore(); }

function drawTitle() {
  room();
  shift.rooms.forEach((r, i) => monitor(i, L.mon[i], r));
  deadMonitor();
  if (QA) { g.save(); g.fillStyle = '#8fd0b5'; g.fillRect(L.dead.x + 8, L.dead.y + L.dead.h - 16, 100, 25); text('엔딩 보기', L.dead.x + 58, L.dead.y + L.dead.h - 2, 17, '#1d2f2a'); g.restore(); }
  note(['야간 근무', '아무도 내보내지 말 것'], true);
  stamp('근무 시작', L.desk + 62, 246);
}

function drawOut() {
  room();
  g.fillStyle = 'rgba(10,6,18,.66)'; g.fillRect(0, 0, W, H);
  const lead = since - 1.1;
  const loop = lead < 0 ? 5 : lead % 5.2;
  const state = loop < 1.9 ? 'suspicious' : loop < 3.7 ? 'escape' : 'gone';
  const r = L.big;
  casing(r);
  const actor = { who: film.who, state, act: 0, dark: 0 };
  monitor(film.room, r, actor, { bare: true });
  screen(r, () => {
    if (since < 0.22) noise(r);
    if (lead > 0 && loop < 0.24) noise(r, 0.75);
    if (lead > 0) { g.fillStyle = 'rgba(10,6,18,.72)'; g.fillRect(r.x, r.y + r.h - 44, r.w, 44); text(state === 'suspicious' ? CLUE[film.who][0] : CLUE[film.who][1], 195, r.y + r.h - 21, 21, state === 'suspicious' ? '#ffe066' : '#fff'); text('녹화 다시 보기', r.x + r.w - 13, r.y + 16, 14, '#ff9f6b', 'right'); }
  });
  const y = r.y + r.h + 40;
  plate(y, 92);
  text(`${film.room + 1}호실 ${WHO[film.who]}${film.who === 'giraffe' ? '이' : '가'} 나갔다`, 195, y + 32, 27, '#7a2230');
  text(`${Math.ceil(shift.R.length - shift.time)}초만 더 버티면 퇴근이었다`, 195, y + 66, 18, '#6a4a50');
  if (since > 0.7) stamp('다시 근무', y + 144);
}

function drawClear() {
  room();
  shift.rooms.forEach((r, i) => monitor(i, L.mon[i], { ...r, dark: 0 }, { state: 'idle', act: r.act }));
  deadMonitor();
  g.fillStyle = 'rgba(10,6,18,.5)'; g.fillRect(0, 0, W, H);
  const y = L.top + 60 + (1 - ease(since / 0.45)) * -420;
  plate(y, 214);
  text('첫 근무 끝', 195, y + 40, 32, '#3a2430');
  text('퇴근 06:00', 195, y + 78, 21, '#6a4a50');
  g.fillStyle = '#c9b88a'; g.fillRect(50, y + 100, 290, 2);
  text('제자리로 찬 횟수', 60, y + 130, 20, '#3a2430', 'left'); text(`${shift.kicks}번`, 330, y + 130, 24, '#c8434f', 'right');
  text('괜히 찬 횟수', 60, y + 166, 20, '#3a2430', 'left'); text(`${shift.wrong}번`, 330, y + 166, 24, '#3a2430', 'right');
  if (since > 0.8) stamp('한 번 더', y + 270);
}

function driveEnding(dt) {
  const E = ending;
  E.t += dt;
  if (E.step === 'dark' && E.t > 2.2) { E.step = 'on'; E.t = 0; sound.signal(0); sound.drone(9); }
  if (E.step === 'near') E.hand = clamp(E.t / 0.55);
  if (E.step === 'turn') { E.turn = clamp(ease((E.t - 0.5) / 3.6)); E.hand = clamp(1 - E.t / 0.8); if (E.t > 8.6) { E.step = 'black'; E.t = 0; } }
}

function drawEnding() {
  const E = ending;
  room();
  const still = { state: 'idle', act: 0, t: 2.1 };
  if (E.step === 'dark' || E.step === 'on') {
    shift.rooms.forEach((r, i) => monitor(i, L.mon[i], r, E.step === 'on' ? still : {}));
    deadMonitor(E.step === 'on' ? clamp(E.t / 0.9) : 0);
    return;
  }
  const k = E.step === 'near' ? ease(E.t / 0.5) : 1;
  g.fillStyle = `rgba(10,6,18,${0.7 * k})`; g.fillRect(0, 0, W, H);
  [0, 1, 2].forEach((i) => monitor(i, mixRect(L.mon[i], L.thumbs[i], k), shift.rooms[i], { ...still }));
  const r = mixRect(L.dead, L.big, k);
  casing(r);
  screen(r, () => { g.save(); g.translate(r.x, r.y); watchFeed(r.w, E.turn, E.hand); g.restore(); glass(r); if (E.t < 0.18 && E.step === 'near') noise(r, 0.5); });
  if (E.step === 'turn' || E.step === 'black') { g.fillStyle = `rgba(4,2,8,${E.step === 'black' ? 1 : clamp((E.t - 6.2) / 2.2)})`; g.fillRect(0, 0, W, H); }
  if (E.step === 'black' && E.t > 0.6) { g.globalAlpha = clamp((E.t - 0.6) / 1.2); text('내일도 출근하세요', 195, H * 0.46, 27, '#f6ecc9'); g.globalAlpha = 1; }
}

function press(p) {
  if (mode === 'title') {
    if (QA && inside(p, { x: L.dead.x - 12, y: L.dead.y - 12, w: L.dead.w + 24, h: L.dead.h + 34 })) { mode = 'ending'; ending = { step: 'dark', t: 0, turn: 0, hand: 0 }; sound.stop(); sound.back(); return; }
    begin(); return;
  }
  if (mode === 'play') {
    if (shift.view === null) {
      const i = L.mon.findIndex((r) => inside(p, { x: r.x - 9, y: r.y - 9, w: r.w + 18, h: r.h + 24 }));
      if (i >= 0) shift.look(i);
    } else if (inside(p, { x: L.big.x - 10, y: L.big.y - 10, w: L.big.w + 20, h: L.big.h + 26 })) {
      const x = (p.x - L.big.x) / L.big.w * 1080;
      const y = (p.y - L.big.y) / L.big.h * 810;
      if (x > 270 && x < 810 && y > 180 && y < 780) shift.kick();
    } else shift.back();
    shift.take().forEach(handle);
    return;
  }
  if ((mode === 'out' && since > 0.7) || (mode === 'clear' && since > 0.8)) { begin(); return; }
  if (mode === 'ending') {
    const E = ending;
    if (E.step === 'on' && E.t > 0.9 && inside(p, { x: L.dead.x - 12, y: L.dead.y - 12, w: L.dead.w + 24, h: L.dead.h + 34 })) { E.step = 'near'; E.t = 0; sound.look(0); }
    else if (E.step === 'near' && E.t > 1.1 && inside(p, L.big)) { E.step = 'turn'; E.t = 0; sound.chair(); sound.drone(8); sound.buzz.pulse('tap'); }
    else if (E.step === 'black' && E.t > 1.6) { mode = 'title'; ending = null; shift = fresh(); since = 0; cache.length = 0; }
  }
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!e.isPrimary) return;
  const b = canvas.getBoundingClientRect();
  press({ x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * H });
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', layout);
sound.audio.attachUnlock(document, () => {});

const DRAWS = { title: drawTitle, play: drawPlay, out: drawOut, clear: drawClear, ending: drawEnding };
let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  clock += dt;
  since += dt;
  shake = Math.max(0, shake - dt * 4.5);
  if (mode === 'play') drivePlay(dt);
  if (mode === 'ending') driveEnding(dt);
  sound.pump();
  g.setTransform(scale, 0, 0, scale, 0, 0);
  DRAWS[mode]();
  requestAnimationFrame(frame);
}

layout();
shift = fresh();
Promise.all([loadArt(), document.fonts.load('20px Jua', '야간')]).then(() => { cells = []; bigCells = []; requestAnimationFrame(frame); });
window.__nightShiftProbe?.({ sound, layout: () => ({ ...L, W, H }), state: () => ({ mode, shift, ending, since, impact }) });
