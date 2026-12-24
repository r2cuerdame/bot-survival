import * as THREE from 'three';
import { mat, ball, rod, ring, aside } from './stuff.js';
import { BOXES, makeLoose } from './boxes.js';
import { TRACE, movedTo } from './trace.js';

export const SENSES = {
  on: true,
  props: {
    hall: { boxes: { row: 'H2', pivot: [-0.62, 0, 1.05], zone: [0.355, 0.46, 0.53, 0.77], kind: 'topple', tape: [[-0.5, 1.12, 1.27, 0.24, 0.05, 0.25], [-0.5, 1.02, 1.27, 0.24, 0.05, 0.25]] }, bucket: { make: 'pail', pivot: [1.2, 0, 1.42], zone: [0.75, 0.64, 0.93, 0.92], kind: 'wobble', tape: [[1.056, 0.26, 1.567, 0.22, 0.045, -0.776], [1.056, 0.17, 1.567, 0.22, 0.045, -0.776]] } },
    laundry: { basket: { row: 'L2', pivot: [0.8, 0.05, 1.05], zone: [0.21, 0.61, 0.45, 0.93], kind: 'roll', tape: [[0.9, 0.42, 1.3, 0.4, 0.05, 0.2], [0.9, 0.3, 1.3, 0.4, 0.05, 0.2]] }, washer: { drum: 3, pivot: [2.04, 0, -1.72], zone: [0.83, 0.46, 0.985, 0.8], kind: 'churn', tape: [[2.04, 1.0, -1.31, 0.4, 0.045, 0], [2.04, 0.91, -1.31, 0.4, 0.045, 0]] } }
  },
  shake: 0.7,
  lag: 0.26,
  out: { up: 0.42, hop: 0.38, stay: 1.7, back: 0.3 },
  sneeze: { draw: 0.4, burst: 0.16, end: 1.5 },
  duck: { down: 0.12, stay: 1.2, low: 0.55 },
  come: { hall: [0.3, 0.42] },
  dim: 0.62,
  scope: { bars: 72, floor: 0.035 }
};

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };
const spike = (x, at, w) => Math.max(0, 1 - Math.abs(x - at) / w);
const noise = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

const TEETH = []; for (let n = 0; TEETH.length < 72; n++) { const long = 2 + Math.floor(noise(n + 5) * 3), high = 0.3 + 0.55 * noise(n + 40); for (let k = 0; k < long; k++) TEETH.push(Math.max(0.1, high * (1 - k / (long - 0.4)))); }

const VOICE = {
  rabbit: (x) => { const u = (x * 3) % 1; return Math.max(spike(u, 0.26, 0.11), 0.85 * spike(u, 0.52, 0.11)); },
  raccoon: (x, i) => TEETH[i % TEETH.length],
  giraffe: (x) => { const u = (x * 2) % 1; return Math.max(0, 1 - Math.abs(u - 0.3) / 0.22); },
  sheep: (x) => 0.34 + 0.2 * Math.sin(x * Math.PI * 4 - 1.5)
};
export const voiceAt = (who, i, n, way = 0) => {
  const x = (i + 0.5) / n, k = way > 0 ? 0.3 + 0.7 * x : way < 0 ? 1 - 0.75 * x : 1;
  return VOICE[who] ? VOICE[who](x, i) * k : 0;
};

export function drawScope(g, w, h, voices, upto, live, t) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(4,16,13,.9)'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(120,220,175,.16)'; for (let k = 1; k < 8; k++) g.fillRect(w * k / 8, 0, 1, h);
  const { bars, floor } = SENSES.scope, pad = w * 0.025, step = (w - pad * 2) / bars, mid = h / 2;
  for (let i = 0; i < bars; i++) {
    const on = (i + 1) / bars <= upto, v = on ? Math.max(floor, ...voices.map((s) => voiceAt(s.who, i, bars, s.way))) : 0;
    g.fillStyle = on ? '#a9f0cf' : 'rgba(169,240,207,.28)';
    const y = Math.max(1, v * h * 0.43); g.fillRect(pad + i * step + step * 0.16, mid - y, step * 0.68, y * 2);
  }
  if (live) { g.fillStyle = '#eafff5'; g.fillRect(pad + upto * (w - pad * 2), h * 0.08, Math.max(2, w * 0.006), h * 0.84); }
}

export const poked = (id, row) => SENSES.on && Object.values(SENSES.props[id] || {}).some((p) => p.row === row);
export const resting = (shift, name) => { const r = shift.rests?.[name]; return !!r && r.t < r.dur; };
const zoneOf = (id, name, p, props, marks) => (id === TRACE.id && name === TRACE.prop && movedTo(marks) ? movedTo(marks).zone : id === BOXES.id && name === BOXES.prop && ['down', 'lifting'].includes(props?.[name]) ? BOXES.zone : p.zone);
export const propAt = (id, u, v, props, marks) => Object.entries(SENSES.props[id] || {}).find(([name, p]) => { const z = zoneOf(id, name, p, props, marks); return !!z && u >= z[0] && u <= z[2] && v >= z[1] && v <= z[3]; })?.[0] || null;

const TAPE = () => mat('#b7a24a', { emissive: '#d9c25c', emissiveIntensity: 0.3, roughness: 0.6 }), SPENT = () => mat('#4b452c', { emissive: '#6b6238', emissiveIntensity: 0.12, roughness: 0.9 });
function pail() {
  const g = new THREE.Group(), tin = mat('#8b979b', { roughness: 0.55, side: THREE.DoubleSide }), arc = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.014, 8, 20, Math.PI), tin);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.145, 0.36, 24, 1, true), tin); wall.position.y = 0.18; wall.castShadow = wall.receiveShadow = true; g.add(wall);
  rod(g, 0.145, 0.145, 0.02, tin, 0, 0.01, 0); ring(g, 0.2, 0.016, tin, 0, 0.36, 0, Math.PI / 2); arc.position.y = 0.36; arc.rotation.set(-0.5, 0.45, 0); g.add(arc);
  return g;
}
const Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3();
export function makeProps(id, scene, rows, drums, stack) {
  const list = SENSES.props[id];
  if (!SENSES.on || !list) return null;
  const parts = Object.fromEntries(Object.entries(list).map(([name, p]) => {
    const root = new THREE.Group(), body = p.make ? aside(pail) : p.row ? rows[p.row] : drums[p.drum].parent, bands = [];
    scene.add(root); root.position.set(...p.pivot);
    root.updateMatrixWorld(true); if (p.make) { root.add(body); body.visible = false; } else root.attach(body);
    p.tape.forEach(([x, y, z, w, h, ry]) => {
      const band = new THREE.Group(), geo = new THREE.PlaneGeometry(w, h).translate(w / 2, 0, 0), lit = new THREE.Mesh(geo, TAPE()), spent = new THREE.Mesh(geo, SPENT());
      band.position.set(x - p.pivot[0], y - p.pivot[1], z - p.pivot[2]); band.rotation.y = ry; band.visible = false; lit.position.x = spent.position.x = -w / 2; spent.position.z = -0.004; band.add(lit, spent); root.add(band); bands.push({ band, lit, spent, w });
    });
    return [name, { root, p, body, bands, extra: p.make ? body : null, rest: root.position.clone(), drum: p.drum === undefined ? null : drums[p.drum] }];
  }));
  const loose = stack && parts.boxes ? makeLoose(scene, stack) : null;
  const strap = loose && parts.boxes.bands.map(({ band, w }) => {
    const o = loose.items[2].g, m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.05), SPENT()); parts.boxes.root.updateMatrixWorld(true);
    o.position.copy(loose.items[2].up.at); o.quaternion.copy(loose.items[2].up.turn); loose.root.updateMatrixWorld(true); band.getWorldPosition(m.position); band.getWorldQuaternion(m.quaternion); o.worldToLocal(m.position); m.quaternion.premultiply(o.getWorldQuaternion(Q).invert()); o.add(m); return m;
  });
  return {
    parts, loose,
    spill(s, on) {
      if (!loose) return;
      const out = loose.pose(s); parts.boxes.body.visible = !out; strap.forEach((m) => { m.visible = on; }); if (out) parts.boxes.bands.forEach(({ band }) => { band.visible = false; });
    },
    tape(on, rests, no) {
      for (const [name, o] of Object.entries(parts)) {
        const r = rests?.[name], k = r ? clamp(r.t / r.dur) : 1, shy = no?.prop === name && no.t < 0.35 ? Math.sin(no.t * 54) * (1 - no.t / 0.35) * 0.035 : 0;
        if (o.extra) o.extra.visible = on;
        o.bands.forEach(({ band, lit, spent, w }, n) => { band.visible = on; spent.visible = k < 1; lit.visible = n ? k > 0.02 : k >= 1; lit.scale.x = Math.max(0.02, k); lit.position.x = spent.position.x = -w / 2 + shy; });
      }
    },
    pose(name, t) {
      for (const [k, o] of Object.entries(parts)) {
        const u = k === name ? clamp(t / SENSES.shake) : 1, a = (1 - u) * (1 - u), s = Math.sin(u * 34) * a;
        o.root.position.copy(o.rest); E.set(0, 0, 0);
        if (u < 1) {
          if (o.p.kind === 'roll') { o.root.position.x += Math.sin(u * 13) * a * 0.1; o.root.position.y += Math.abs(s) * 0.05; E.set(s * 0.05, s * 0.14, s * 0.09); }
          else if (o.p.kind === 'topple') { o.root.position.y += Math.abs(s) * 0.03; E.set(s * 0.05, s * 0.05, Math.sin(u * 17) * a * 0.16); }
          else if (o.p.kind === 'wobble') { o.root.position.y += Math.abs(Math.sin(u * 20)) * a * 0.09; E.set(Math.cos(u * 30) * a * 0.34, 0, Math.sin(u * 30) * a * 0.34); }
          else { o.root.position.x += Math.sin(u * 60) * a * 0.035; o.root.position.y += Math.abs(Math.sin(u * 47)) * a * 0.05; E.set(0, 0, s * 0.03); }
        }
        o.root.quaternion.setFromEuler(E);
        if (o.drum) o.drum.rotation.z = u < 1 ? -ease(u) * Math.PI * 4 : 0;
      }
    }
  };
}

export function startle(nudge, who) {
  const kind = nudge?.acts?.[who], t = nudge ? nudge.t - SENSES.lag : -1;
  if (!kind || t < 0) return null;
  if (kind === 'out') {
    const o = SENSES.out, end = o.up + o.stay;
    if (t > end + o.back) return null;
    const hop = t < o.up ? Math.sin(t / o.up * Math.PI) * o.hop : 0;
    return { kind, hop, bare: t < end, fall: clamp(t / 0.3), rise: clamp((t - end) / o.back), arms: Math.min(1, t / 0.1) };
  }
  if (kind === 'sneeze') {
    const s = SENSES.sneeze; if (t > s.end) return null;
    const draw = t < s.draw ? ease(t / s.draw) : 1 - ease((t - s.draw) / s.burst), hit = clamp((t - s.draw) / s.burst) * (1 - ease((t - s.draw - s.burst) / 0.5));
    return { kind, tall: 1 + 0.16 * draw - 0.3 * hit, wide: 1 - 0.06 * draw + 0.14 * hit, bow: 0.5 * hit - 0.12 * draw, puff: (t - s.draw) / 0.75 };
  }
  const d = SENSES.duck, end = d.down + d.stay; if (t > end + 0.4) return null;
  const k = ease(t / d.down) * (1 - ease((t - end) / 0.4));
  return { kind, tall: 1 - (1 - d.low) * k, wide: 1 + 0.12 * k, bow: 0, puff: -1 };
}

export function makePuff() {
  const root = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#75807b', transparent: true, opacity: 0, depthWrite: false });
  const bits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => { const b = ball(root, 0.035 + (i % 3) * 0.018, m); b.castShadow = b.receiveShadow = false; return b; });
  root.visible = false;
  return {
    root,
    look(u, from, eye) {
      root.visible = u > 0 && u < 1; if (!root.visible) return;
      root.position.copy(from); V.set(eye.x - from.x, 0, eye.z - from.z).normalize();
      bits.forEach((b, i) => { const a = (i / 10 - 0.5) * 2.1, r = 0.35 + ease(u * 1.4) * (0.25 + (i * 7 % 5) * 0.09); b.position.set((V.x * Math.cos(a) - V.z * Math.sin(a)) * r, 0.86 + (i * 3 % 4) * 0.12 + u * 0.24, (V.z * Math.cos(a) + V.x * Math.sin(a)) * r); });
      m.opacity = 0.8 * (1 - ease((u - 0.35) / 0.65));
    }
  };
}
