import { COUNT_IN, PHRASES, TURN, OKAY, BEAT, WIN } from './core.js';
import { swing } from './motion.js';

const FONT = 'Jua, sans-serif';
const PAINT = {
  L: { body: ['#c9fff0', '#3fc7ab', '#0f6a68'], dark: '#0a4448', band: '#fff1cf', glow: '94,240,208' },
  R: { body: ['#ffe2bd', '#ff8a4c', '#b43a2c'], dark: '#6e1f22', band: '#fff1cf', glow: '255,150,90' },
};
const TEACH = {
  L: { body: ['#d9f7ec', '#5aa798', '#1c4f55'], dark: '#12363d', band: '#f0cf86', glow: '94,240,208' },
  R: { body: ['#ffe0c2', '#c9714b', '#6d2a2a'], dark: '#48181e', band: '#f0cf86', glow: '255,150,90' },
};
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function createView(canvas) {
  const g = canvas.getContext('2d');
  let W = 0, H = 0, D = 1, u = 1, bg = null, lit = null, G = null, sprites = {}, glow = 0, btnY = 0;
  const sparks = [], words = [], petals = [];
  const FANS = [['#ffe9a8', '#f2b632', '#a0621a'], ['#ffd0dc', '#ef6f8f', '#8f2a4c'], ['#d8d4ff', '#8d80e8', '#40338f'], ['#d6f7c4', '#7cc75a', '#2f6a34'], ['#cfeaff', '#55a9df', '#1f4f86']];

  function sheet(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * D); c.height = Math.ceil(h * D);
    const x = c.getContext('2d');
    x.scale(D, D);
    draw(x, w, h);
    return c;
  }

  function gourd(p, r) {
    return sheet(r * 2.3, r * 2.3, (x, w) => {
      x.translate(w / 2, w / 2);
      const f = x.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.1, 0, 0, r * 1.05);
      f.addColorStop(0, p.body[0]); f.addColorStop(0.42, p.body[1]); f.addColorStop(1, p.body[2]);
      x.fillStyle = f;
      x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
      x.save(); x.clip();
      x.strokeStyle = p.band; x.lineWidth = r * 0.09; x.lineJoin = 'round'; x.globalAlpha = 0.85;
      x.beginPath();
      for (let i = -6; i <= 6; i++) x.lineTo(i * r * 0.2, r * (0.66 + (i & 1 ? 0.1 : -0.06)) - Math.abs(i) * r * 0.03);
      x.stroke();
      x.lineWidth = r * 0.05;
      for (const y of [0.5, 0.88]) { x.beginPath(); x.ellipse(0, r * (y - 0.32), r * 1.1, r * 0.34, 0, 0.1, Math.PI - 0.1); x.stroke(); }
      x.globalAlpha = 0.5; x.fillStyle = p.dark;
      x.beginPath(); x.ellipse(0, -r * 1.0, r * 0.5, r * 0.24, 0, 0, 7); x.fill();
      x.restore();
      x.globalAlpha = 0.9; x.strokeStyle = 'rgba(255,236,190,.55)'; x.lineWidth = r * 0.06;
      x.beginPath(); x.arc(0, 0, r * 0.95, Math.PI * 1.08, Math.PI * 1.62); x.stroke();
      x.fillStyle = 'rgba(255,255,255,.75)';
      x.beginPath(); x.ellipse(-r * 0.42, -r * 0.55, r * 0.17, r * 0.09, -0.6, 0, 7); x.fill();
    });
  }

  function halo(rgb, r) {
    return sheet(r * 2, r * 2, (x) => {
      const f = x.createRadialGradient(r, r, 0, r, r, r);
      f.addColorStop(0, `rgba(${rgb},.75)`); f.addColorStop(0.35, `rgba(${rgb},.26)`); f.addColorStop(1, `rgba(${rgb},0)`);
      x.fillStyle = f; x.fillRect(0, 0, r * 2, r * 2);
    });
  }

  function market(open) {
    return sheet(W, H, (x) => {
      const sky = x.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#150d2b'); sky.addColorStop(0.42, '#3a1a45'); sky.addColorStop(0.6, '#54233f'); sky.addColorStop(1, '#170b1d');
      x.fillStyle = sky; x.fillRect(0, 0, W, H);
      let s = 11;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,240,210,${0.12 + r() * 0.4})`; x.beginPath(); x.arc(r() * W, r() * H * 0.3, 0.5 + r() * 0.9, 0, 7); x.fill(); }
      for (let i = 0; i < 26; i++) {
        const cx = r() * W, cy = H * (0.36 + r() * 0.2), q = (6 + r() * 20) * u, c = ['255,190,96', '255,120,80', '120,230,210'][i % 3];
        x.fillStyle = `rgba(${c},${0.07 + r() * 0.12})`; x.beginPath(); x.arc(cx, cy, q, 0, 7); x.fill();
      }
      const base = H * 0.565, step = 92 * u;
      for (let i = -1; i < W / step + 1; i++) {
        const px = i * step - (step * 0.3), top = base - (70 + r() * 46) * u, w = step * 0.94;
        x.fillStyle = '#1d0f25'; x.fillRect(px + 5 * u, top + 16 * u, w - 10 * u, base - top + 20 * u);
        if (open) {
          const f = x.createLinearGradient(0, top + 22 * u, 0, base);
          f.addColorStop(0, '#ffd98a'); f.addColorStop(1, '#e8743c');
          x.fillStyle = f; x.fillRect(px + 9 * u, top + 24 * u, w - 18 * u, base - top - 24 * u);
        } else { x.fillStyle = 'rgba(255,180,90,.2)'; x.fillRect(px + 12 * u, top + 28 * u, w - 24 * u, 26 * u); }
        const n = 6;
        for (let k = 0; k < n; k++) {
          x.fillStyle = open ? (k % 2 ? '#fff0d0' : ['#e2503f', '#1fa08c', '#e08a2e'][(i + 3) % 3]) : k % 2 ? '#3f1a30' : '#6a2b38';
          const a = px + (w / n) * k;
          x.beginPath(); x.moveTo(a + w * 0.03, top); x.lineTo(a + w / n, top); x.lineTo(a + w / n, top + 20 * u);
          x.arc(a + w / n / 2, top + 20 * u, w / n / 2, 0, Math.PI); x.closePath(); x.fill();
        }
      }
      const floor = x.createLinearGradient(0, base, 0, H);
      floor.addColorStop(0, '#2b1426'); floor.addColorStop(0.2, '#23101f'); floor.addColorStop(1, '#0e0713');
      x.fillStyle = floor; x.fillRect(0, base, W, H - base);
      x.save();
      x.translate(W / 2, H * 0.735); x.scale(1, 0.4);
      const m = 186 * u;
      x.fillStyle = '#12070f'; x.beginPath(); x.arc(0, 16 * u, m * 1.02, 0, 7); x.fill();
      for (const [k, c] of [[1, '#6b2f35'], [0.93, '#c98a4b'], [0.88, '#54242f'], [0.66, '#1f5a5c'], [0.61, '#54242f'], [0.36, '#b8683c'], [0.31, '#421c2a']]) { x.fillStyle = c; x.beginPath(); x.arc(0, 0, m * k, 0, 7); x.fill(); }
      x.strokeStyle = 'rgba(12,4,12,.35)'; x.lineWidth = 2 * u;
      for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; x.beginPath(); x.moveTo(Math.cos(a) * m * 0.31, Math.sin(a) * m * 0.31); x.lineTo(Math.cos(a) * m, Math.sin(a) * m); x.stroke(); }
      x.fillStyle = '#e0b06a';
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, q = m * 0.77; x.save(); x.translate(Math.cos(a) * q, Math.sin(a) * q); x.rotate(a); x.beginPath(); x.moveTo(-9 * u, 0); x.lineTo(0, -9 * u); x.lineTo(9 * u, 0); x.lineTo(0, 9 * u); x.fill(); x.restore(); }
      x.fillStyle = 'rgba(20,8,20,.42)'; x.beginPath(); x.arc(0, 0, m * 1.01, 0, 7); x.fill();
      x.restore();
    });
  }

  function resize() {
    W = innerWidth; H = innerHeight; D = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * D); canvas.height = Math.round(H * D);
    u = Math.min(W / 390, H / 760);
    const r = 30.5 * u, mid = Math.min(95 * u, W * 0.245);
    G = {
      r, mid, cx: W / 2,
      teachY: H * 0.215, playY: H * 0.665, padY: H - 66 * u, padR: 46 * u,
      lineY: H * 0.445, lineX: W / 2 - Math.min(W * 0.4, 190 * u), lineW: Math.min(W * 0.8, 380 * u),
    };
    const fr = 17 * u;
    G.fanR = fr; G.base = H * 0.565; G.fanGap = Math.min(37 * u, (W - 20 * u) / PHRASES.length);
    bg = market(false); lit = market(true);
    sprites = { pL: gourd(PAINT.L, r), pR: gourd(PAINT.R, r), tL: gourd(TEACH.L, r), tR: gourd(TEACH.R, r), hL: halo(PAINT.L.glow, 70 * u), hR: halo(PAINT.R.glow, 70 * u), warm: halo('255,186,96', 210 * u), fly: halo('255,232,160', 24 * u), fans: FANS.map((body, i) => gourd({ body, dark: body[2], band: '#fff1cf' }, fr)) };
  }

  const stamp = (c, x, y, k = 1) => g.drawImage(c, x - (c.width / D / 2) * k, y - (c.height / D / 2) * k, (c.width / D) * k, (c.height / D) * k);
  const text = (s, x, y, size, fill, a = 1, edge = 'rgba(20,8,24,.85)') => {
    g.globalAlpha = a; g.font = `${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = size * 0.22; g.strokeStyle = edge; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y); g.globalAlpha = 1;
  };

  function face(x, y, r, look, p, tilt, specs) {
    g.save(); g.translate(x, y); g.rotate(tilt);
    const ex = r * 0.34, ey = -r * 0.1;
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (p.wince) {
      g.strokeStyle = '#2a1020'; g.lineWidth = r * 0.12;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * (ex + r * 0.17), ey - r * 0.16); g.lineTo(s * (ex - r * 0.13), ey); g.lineTo(s * (ex + r * 0.17), ey + r * 0.16); g.stroke(); }
      g.fillStyle = '#2a1020'; g.beginPath(); g.ellipse(0, r * 0.32, r * 0.15, r * 0.11, 0, 0, 7); g.fill();
    } else {
      const open = p.shaking ? 1.15 : 1;
      for (const s of [-1, 1]) {
        g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(s * ex, ey, r * 0.23 * open, r * 0.27 * open, 0, 0, 7); g.fill();
        g.fillStyle = '#2a1020'; g.beginPath(); g.arc(s * ex + look.x * r * 0.1, ey + look.y * r * 0.12, r * 0.13, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(s * ex + look.x * r * 0.1 - r * 0.04, ey + look.y * r * 0.12 - r * 0.05, r * 0.045, 0, 7); g.fill();
      }
      g.strokeStyle = '#2a1020'; g.fillStyle = '#2a1020'; g.lineWidth = r * 0.08; g.beginPath();
      if (p.shaking) { g.ellipse(0, r * 0.34, r * 0.2, r * 0.13, 0, 0, 7); g.fill(); }
      else { g.arc(0, r * 0.2, r * 0.17, 0.35, Math.PI - 0.35); g.stroke(); }
    }
    if (specs) {
      g.strokeStyle = '#ffd98a'; g.lineWidth = r * 0.075;
      for (const s of [-1, 1]) { g.beginPath(); g.arc(s * ex * 1.04, ey, r * 0.335, 0, 7); g.stroke(); g.beginPath(); g.moveTo(s * (ex * 1.04 + r * 0.33), ey); g.lineTo(s * r * 0.93, ey - r * 0.1); g.stroke(); }
      g.beginPath(); g.moveTo(-r * 0.02, ey); g.lineTo(r * 0.02, ey); g.stroke();
    }
    g.restore();
  }

  function pair(who, hand, p, lit) {
    const s = hand === 'L' ? -1 : 1, r = G.r, x0 = G.cx + s * G.mid, y0 = who === 't' ? G.teachY : G.playY;
    const q = swing(p), hx = x0 + p.x * r, hy = y0 + p.y * r, bx = x0 + q.x * r, by = y0 + q.y * r;
    const on = 0.32 + 0.68 * lit, spr = sprites[who + hand], a = Math.atan2(by - hy, bx - hx);
    if (p.hit < 0.22) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - p.hit / 0.22) * on; stamp(sprites['h' + hand], (hx + bx) / 2, (hy + by) / 2, p.strong ? 1.25 : 0.95); g.globalCompositeOperation = 'source-over'; }
    g.globalAlpha = 1;
    const len = Math.hypot(bx - hx, by - hy), slack = Math.max(0, 2.75 * r - len) * 0.75;
    g.strokeStyle = lit > 0.5 ? '#f7dfae' : '#8d7364'; g.lineWidth = 3.4 * u; g.lineCap = 'round';
    g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo((hx + bx) / 2 - Math.sin(a) * slack, (hy + by) / 2 + Math.abs(Math.cos(a)) * slack + slack * 0.3, bx, by); g.stroke();
    const roll = Math.atan2(q.x - p.x, q.y - p.y);
    const one = (x, y, tilt, lx, ly, squash, specs) => {
      g.save(); g.translate(x, y); g.rotate(a); g.scale(1 - squash, 1 + squash * 0.7); g.rotate(-a + tilt);
      stamp(spr, 0, 0);
      if (lit < 1) { g.globalAlpha = 0.56 * (1 - lit); g.fillStyle = '#1b0c22'; g.beginPath(); g.arc(0, 0, r * 1.01, 0, 7); g.fill(); g.globalAlpha = 1; }
      g.restore();
      face(x, y, r, { x: lx, y: ly }, p, tilt * 0.6, specs);
    };
    const sq = p.hit < 0.09 ? 0.16 * (1 - p.hit / 0.09) : 0, c = Math.cos(a), n = Math.sin(a);
    one(bx, by, clamp(-roll * 0.35, -0.7, 0.7), -c, -n, sq);
    one(hx, hy, p.x * 0.3, c, n, sq, who === 't');
    g.lineWidth = 7 * u; g.strokeStyle = who === 't' ? '#8a4a5c' : '#f2c07c'; g.globalAlpha = on;
    g.beginPath(); g.ellipse(hx, hy + r * 0.62, r * 0.86, r * 0.3, 0, 0.12, Math.PI - 0.12); g.stroke(); g.globalAlpha = 1;
    return { x: (hx + bx) / 2, y: (hy + by) / 2 };
  }

  const slot = (b) => { const k = clamp(b / 3.25, 0, 1.08); return { x: G.lineX + G.lineW * (0.06 + 0.88 * k), y: G.lineY + Math.sin(Math.PI * clamp(0.06 + 0.88 * k)) * 13 * u }; };

  function lantern(n, state, pop) {
    const s = slot(n.at), up = n.hand === 'L' ? -1 : 1, y = s.y + up * 23 * u, w = 11.5 * u * pop, h = 14 * u * pop;
    const end = n.len ? slot(n.at + n.len).x : s.x, P = PAINT[n.hand];
    const lit = state === 'good' || state === 'okay', tone = state === 'miss' ? '#4a3a4a' : P.body[1];
    g.strokeStyle = 'rgba(247,223,174,.7)'; g.lineWidth = 1.6 * u;
    g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x, y); g.stroke();
    if (lit) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = state === 'good' ? 0.95 : 0.5; stamp(sprites['h' + n.hand], (s.x + end) / 2, y, 0.62); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    g.globalAlpha = state === 'wait' ? 0.72 : 1;
    g.fillStyle = tone; g.beginPath(); g.roundRect(s.x - w, y - h, end - s.x + w * 2, h * 2, Math.min(w, h)); g.fill();
    if (state !== 'miss') { g.fillStyle = lit ? '#fffbe2' : 'rgba(255,248,214,.4)'; g.beginPath(); g.roundRect(s.x - w * 0.5, y - h * 0.62, end - s.x + w, h * 1.24, w * 0.5); g.fill(); }
    if (n.len && state !== 'miss') { g.strokeStyle = P.dark; g.lineWidth = 2 * u; g.beginPath(); for (let i = 0, m = Math.round((end - s.x) / (5 * u)); i <= m; i++) g.lineTo(s.x + ((end - s.x) * i) / m, y + (i & 1 ? 4 : -4) * u); g.stroke(); }
    g.globalAlpha = 1;
  }

  function garland(f) {
    g.strokeStyle = '#c79a6a'; g.lineWidth = 2.2 * u; g.beginPath();
    g.moveTo(0, G.lineY - 18 * u); g.quadraticCurveTo(G.lineX * 0.6, G.lineY - 4 * u, slot(0).x, slot(0).y);
    for (let i = 1; i <= 24; i++) { const s = slot((i / 24) * 3.25); g.lineTo(s.x, s.y); }
    g.quadraticCurveTo(W - G.lineX * 0.6, G.lineY - 4 * u, W, G.lineY - 18 * u); g.stroke();
    const { who, phrase, beat } = f.turn;
    if (who !== 'teacher' && who !== 'player') return;
    for (const n of f.lanterns) {
      if (who === 'teacher' && beat < n.at) continue;
      const age = who === 'teacher' ? (beat - n.at) * BEAT : 9;
      lantern(n, who === 'teacher' ? (age < 0.18 || (n.len && beat < n.at + n.len) ? 'good' : 'wait') : n.state, 1 + 0.5 * Math.exp(-age / 0.07) + 0.35 * Math.exp(-(n.age ?? 9) / 0.08));
    }
    const back = who === 'teacher' && beat > 3.3 && phrase < PHRASES.length ? (beat - 3.3) / 0.7 : 0;
    const b = back ? lerp(3.3, 0, back * back * (3 - 2 * back)) : beat, s = slot(b), arc = back ? Math.sin(Math.PI * back) * 52 * u : 0;
    g.globalCompositeOperation = 'lighter';
    if (!(who === 'player' && beat > 3.5)) { stamp(sprites.fly, s.x, s.y + arc, 1.25); g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(s.x, s.y + arc, 4.5 * u, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  }

  const seat = (k) => G.cx + ((k % 2 ? 1 : -1) * (Math.floor(k / 2) + 0.5)) * G.fanGap;
  const bounce = (x) => (x < 0 ? 0 : 1 - Math.exp(-7 * x) * Math.cos(13 * x));

  function crowd(f) {
    const r = G.fanR, b = ((f.beat % 1) + 1) % 1, end = f.scene === 'end', hop = Math.abs(Math.sin(Math.PI * b)) * (end ? 13 : 5) * u;
    g.save(); g.beginPath(); g.rect(0, 0, W, G.base + 3 * u); g.clip();
    f.crowd.forEach((age, k) => {
      if (age < 0) return;
      const up = bounce(age), x = seat(k), cheer = age < 0.5 || end, y = G.base + r * 1.1 - up * r * 1.55 - (k % 2 ? hop : (5 * u - hop * 0.6));
      stamp(sprites.fans[k % 5], x, y);
      face(x, y, r, { x: clamp((G.cx - x) / (90 * u), -1, 1), y: f.light > 0.5 || end ? 1 : -1 }, { wince: f.kick < 0.11, shaking: cheer }, Math.sin(f.beat * Math.PI + k) * 0.13);
    });
    g.restore();
  }

  function party(n) {
    petals.length = 0;
    for (let i = 0; i < n * 9; i++) petals.push({ x: Math.random() * W, y: -Math.random() * H * 0.5, v: (90 + Math.random() * 120) * u, w: Math.random() * 6.28, s: (3 + Math.random() * 4) * u, c: FANS[i % 5][1] });
  }

  function pads(f, lit) {
    for (const hand of ['L', 'R']) {
      const s = hand === 'L' ? -1 : 1, x = G.cx + s * G.mid, down = f.down[hand], y = G.padY + (down ? 5 * u : 0), P = PAINT[hand], r = G.padR;
      g.globalAlpha = 0.45 + 0.55 * Math.max(lit, down ? 1 : 0);
      g.fillStyle = '#1a0b18'; g.beginPath(); g.ellipse(x, G.padY + 17 * u, r * 1.18, r * 0.62, 0, 0, 7); g.fill();
      g.fillStyle = P.body[2]; g.beginPath(); g.ellipse(x, y + 9 * u, r * 1.12, r * 0.6, 0, 0, 7); g.fill();
      g.fillStyle = down ? P.body[0] : P.body[1]; g.beginPath(); g.ellipse(x, y, r * 1.12, r * 0.6, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,241,207,.7)'; g.lineWidth = 2.5 * u; g.beginPath(); g.ellipse(x, y, r * 0.9, r * 0.45, 0, 0, 7); g.stroke();
      g.globalAlpha = 1;
      text(hand === 'L' ? '왼손' : '오른손', x, y, 19 * u, '#fff8e4', 0.5 + 0.5 * lit, P.dark);
    }
  }

  function burst(hand, res, d) {
    const s = hand === 'L' ? -1 : 1, x = G.cx + s * G.mid, y = G.playY + G.r * 0.6;
    if (res === 'miss') return;
    const n = res === 'good' ? 12 : 5;
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + 0.3, v = (res === 'good' ? 210 : 130) * u; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * u, age: 0, hand }); }
    if (res === 'okay') for (let i = words.length - 1; i >= 0; i--) if (words[i].x === x) words.splice(i, 1);
    if (res === 'okay') words.push({ s: d < 0 ? '조금 빨라' : '조금 늦어', x, y: G.playY - G.r * 1.9, age: 0 });
  }

  function effects(dt) {
    for (const l of [sparks, words]) for (let i = l.length - 1; i >= 0; i--) if ((l[i].age += dt) > (l === sparks ? 0.42 : 0.55)) l.splice(i, 1);
    for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * u * dt; const k = 1 - p.age / 0.42; g.globalAlpha = k; g.fillStyle = p.hand === 'L' ? '#c9fff0' : '#ffd9a0'; g.beginPath(); g.arc(p.x, p.y, (1 + 2.6 * k) * u, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    for (const w of words) text(w.s, w.x, w.y - w.age * 26 * u, 17 * u, '#ffe9b8', 1 - (w.age / 0.55) ** 3);
  }

  function fall(dt) {
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.y += p.v * dt; p.w += dt * 5; p.x += Math.sin(p.w) * 28 * u * dt;
      if (p.y > H) { petals.splice(i, 1); continue; }
      g.fillStyle = p.c; g.save(); g.translate(p.x, p.y); g.rotate(p.w); g.fillRect(-p.s, -p.s * Math.abs(Math.cos(p.w)) * 0.7, p.s * 2, p.s * 1.4 * Math.abs(Math.cos(p.w))); g.restore();
    }
  }

  function dots(f, y, now) {
    for (let k = 0; k < PHRASES.length; k++) {
      const x = G.cx + (k - (PHRASES.length - 1) / 2) * 17 * u, on = f.marks[k];
      g.fillStyle = on === null ? 'rgba(255,233,184,.2)' : on > 0.99 ? '#ffd166' : on >= WIN ? '#c98f5a' : '#5d4657';
      g.beginPath(); g.arc(x, y, (k === now ? 5.6 : 4.2) * u, 0, 7); g.fill();
    }
  }

  function button(label, y, w = 190) {
    btnY = y;
    const bw = w * u, bh = 58 * u, x = G.cx - bw / 2;
    g.fillStyle = '#7d2a22'; g.beginPath(); g.roundRect(x, y - bh / 2 + 6 * u, bw, bh, bh / 2); g.fill();
    const f = g.createLinearGradient(0, y - bh / 2, 0, y + bh / 2); f.addColorStop(0, '#ffc46b'); f.addColorStop(1, '#ff7f45');
    g.fillStyle = f; g.beginPath(); g.roundRect(x, y - bh / 2, bw, bh, bh / 2); g.fill();
    text(label, G.cx, y + 1 * u, 25 * u, '#fff8e4', 1, '#8a2f22');
  }

  function draw(f, dt) {
    g.setTransform(D, 0, 0, D, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.drawImage(bg, 0, 0, W, H);
    const joined = f.crowd.filter((a) => a >= 0).length / f.crowd.length, newest = Math.min(9, ...f.crowd.filter((a) => a >= 0));
    glow += (joined - glow) * Math.min(1, dt * 5);
    if (glow > 0.004) { g.globalAlpha = Math.min(1, glow * (0.93 + 0.07 * Math.exp(-(((f.beat % 1) + 1) % 1) * 4)) + 0.25 * Math.exp(-newest * 6)); g.drawImage(lit, 0, 0, W, H); g.globalAlpha = 1; }
    const turnLit = f.light, top = f.scene === 'play' ? (f.along ? Math.max(0.85, 1 - turnLit) : 1 - turnLit) : 1, low = f.scene === 'play' ? turnLit : f.scene === 'title' ? 0.85 : 1;
    g.globalCompositeOperation = 'lighter';
    const beat = 0.9 + 0.1 * Math.exp(-(((f.beat % 1) + 1) % 1) * 4);
    g.globalAlpha = 0.72 * top * beat; stamp(sprites.warm, G.cx, G.teachY + 24 * u, 1.05);
    g.globalAlpha = 0.72 * low * beat; stamp(sprites.warm, G.cx, G.playY + 24 * u, 1.05);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    crowd(f);
    if (f.scene === 'play') garland(f);
    if (f.scene !== 'end') { pair('t', 'L', f.poses.tL, top); pair('t', 'R', f.poses.tR, top); }
    pair('p', 'L', f.poses.pL, low); pair('p', 'R', f.poses.pR, low);
    pads(f, low);
    effects(dt);
    if (f.scene === 'title') {
      text('CAS CAS', G.cx, H * 0.4, 62 * u, '#ffe9b8', 1, '#7d2a22');
      text('듣고, 두 손으로 그대로 따라 치기', G.cx, H * 0.4 + 47 * u, 17.5 * u, '#ffe9c9');
      button(f.busy ? '준비 중' : '시작', H * 0.53);
    }
    if (f.scene === 'play') {
      if (f.turn.who === 'count') text(String(Math.min(COUNT_IN, Math.max(1, COUNT_IN - Math.floor(f.beat)))), G.cx, G.lineY, 58 * u, '#ffe9b8', 1, '#7d2a22');
      if (f.say) text(f.say, G.cx, G.lineY - 50 * u, 19 * u, '#fff3d2', f.sayA);
      dots(f, 24 * u, f.turn.phrase);
    }
    if (f.scene === 'end') {
      const r = f.result;
      text(r.title, G.cx, H * 0.15, 40 * u, '#ffe9b8', 1, '#7d2a22');
      text(`구경꾼 ${r.seats}명 중 ${r.fans}명`, G.cx, H * 0.15 + 44 * u, 27 * u, '#fff3d2');
      text(`${r.total}번 중 ${r.good + r.okay}번 맞음${r.stray ? `, 헛손질 ${r.stray}번` : ''}`, G.cx, H * 0.15 + 76 * u, 17 * u, '#ffd9a0');
      text(r.fresh ? `최고 기록 ${r.best}명` : r.line, G.cx, H * 0.15 + 101 * u, 17 * u, r.fresh ? '#ffd166' : '#ffd9a0');
      dots(f, H * 0.15 + 127 * u, -1);
      fall(dt);
      button('다시', H * 0.41);
    }
    if (f.scene === 'pause') { g.fillStyle = 'rgba(16,7,20,.62)'; g.fillRect(0, 0, W, H); text('잠깐 멈춤', G.cx, H * 0.42, 36 * u, '#ffe9b8'); button('계속', H * 0.53); }
  }

  const onButton = (x, y) => Math.abs(x - G.cx) < 110 * u && Math.abs(y - btnY) < 40 * u;
  resize();
  return { draw, resize, burst, party, onButton, clear() { sparks.length = words.length = petals.length = 0; glow = 0; }, get geo() { return { ...G, W, H, u, buttonY: btnY }; }, okay: OKAY, turn: TURN };
}
