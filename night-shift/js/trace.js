import * as THREE from 'three';
import { mat, picture, group, rod, ball, box } from './stuff.js';

// what an animal leaves in the hall (1): shift.marks[1] = { raccoon: null | { to, t }, rabbit: null | { to, t } }, to = 3 back door, 5 laundry
export const TRACE = {
  on: true, id: 'hall', prop: 'bucket',
  fresh: 8, settle: 0.7,
  bucket: {
    style: 'trash', // move | drag (scrape lines) | tip (on its side) | trash (scrape lines + dropped rubbish)
    3: { at: [1.13, 0, 0.8], tip: { face: 1.2 }, turn: 0.1, zone: null, more: 3, big: 1.5 }, // no tap here: it overlaps the animal at 0.86
    5: { at: [0.3, 0, -0.28], tip: { face: 3.3 }, turn: 0.45, zone: [0.495, 0.5, 0.6, 0.69], more: 0, big: 1.3 },
    rock: 0.28, beat: 1.05
  },
  prints: {
    3: [[0.14, 1.16], [0.55, 1.02], [0.95, 0.86], [1.4, 0.6]],
    5: [[0.24, 1.36], [0.36, 0.6], [0.34, -0.2], [0.52, -0.95], [0.66, -1.6]],
    style: 'hop', // hop (pairs of long feet) | walk (one toed paw at a time)
    hop: { step: 0.48, size: [0.42, 0.5] },
    step: 0.36, wide: 0.12, size: [0.26, 0.4], wet: 0.92, dry: 0.95, glint: 0.7
  }
};
const { sin, cos, PI, max, min, abs, atan2 } = Math;
const clamp = (x) => max(0, min(1, x)), ease = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };
const LIFT = 0.024;

const foot = (g, grow = 0, hop = false) => { // toes point to the top of the picture
  const blob = (x, y, rx, ry, r = 0) => { g.beginPath(); g.ellipse(x, y, rx + grow, ry + grow, r, 0, 7); g.fill(); };
  if (hop) { blob(34, 58, 16, 46, -0.1); blob(94, 58, 16, 46, 0.1); blob(52, 146, 11, 16); blob(76, 172, 11, 16); return; }
  blob(64, 132, 27, 46); blob(64, 98, 32, 26); blob(30, 50, 13, 21, -0.22); blob(64, 38, 14, 23); blob(98, 50, 13, 21, 0.22);
};
const sheet = (draw) => picture(128, 192, (g) => { g.clearRect(0, 0, 128, 192); draw(g); });
const WET = (hop) => sheet((g) => { g.fillStyle = 'rgba(150,190,190,.55)'; foot(g, 4, hop); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(6,12,14,1)'; foot(g, -1, hop); });
const DRY = (hop) => sheet((g) => { g.fillStyle = 'rgba(205,200,182,1)'; foot(g, 2, hop); g.globalCompositeOperation = 'destination-out'; g.fillStyle = `rgba(0,0,0,${hop ? 0.25 : 0.45})`; foot(g, -6, hop); });
const GLINT = (hop) => sheet((g) => { g.fillStyle = '#fff'; foot(g, 2, hop); g.globalCompositeOperation = 'destination-out'; g.translate(5, 9); foot(g, -2, hop); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(255,255,255,.3)'; foot(g, 2, hop); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(52, 116, 7, 22, 0.15, 0, 7); g.fill(); });

function quads(list) { // [x, z, heading, w, l] flat on the floor, in one mesh
  const at = [], uv = [], up = [], face = [];
  list.forEach(([x, z, a, w, l], i) => {
    const fx = sin(a), fz = cos(a), rx = -fz, rz = fx;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([s, f]) => { at.push(x + rx * s * w / 2 + fx * f * l / 2, LIFT, z + rz * s * w / 2 + fz * f * l / 2); uv.push((s + 1) / 2, (f + 1) / 2); up.push(0, 1, 0); });
    const n = i * 4; face.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(face); return g;
}
const steps = (points, hop) => {
  const P = hop ? { ...TRACE.prints, ...TRACE.prints.hop, wide: 0 } : TRACE.prints, line = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z))), long = line.getLength(), n = Math.floor(long / P.step), out = [];
  for (let i = 0; i <= n; i++) { const u = i * P.step / long, p = line.getPointAt(u), t = line.getTangentAt(u), a = atan2(t.x, t.z), s = i % 2 ? 1 : -1; out.push([p.x - cos(a) * s * P.wide, p.z + sin(a) * s * P.wide, a, ...P.size]); }
  return out;
};
function ribbon(from, to, wide) { // two scrape lines, a little shaky
  const n = 26, list = [], dx = to[0] - from[0], dz = to[1] - from[1], len = Math.hypot(dx, dz), a = atan2(dx, dz);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, w = sin(u * 9 + s) * 0.018 + s * wide / 2; list.push([from[0] + dx * u - cos(a) * w, from[1] + dz * u + sin(a) * w, a + sin(u * 23 + s) * 0.05, 0.035 + 0.02 * abs(sin(u * 17 + s)), len / n * (i % 7 === 3 ? 0.6 : 1.05)]); }
  return list;
}
const GLOW = 0.03;
const JUNK = [ // a little light of their own, or they sink into the dark floor
  (g) => { const m = mat('#d8d2bd', { roughness: 0.9, emissive: '#d8d2bd', emissiveIntensity: GLOW }); rod(g, 0.012, 0.012, 0.2, m, 0, 0.02, 0, PI / 2); [-0.05, 0, 0.05].forEach((z, i) => rod(g, 0.009, 0.009, 0.12 - i * 0.02, m, 0, 0.02, z, 0, 0, PI / 2)); ball(g, 0.036, m, 0, 0.026, -0.12, 1, 0.7, 1.2); rod(g, 0.05, 0.01, 0.05, m, 0, 0.02, 0.11, PI / 2); },
  (g) => { rod(g, 0.045, 0.045, 0.14, mat('#c0453a', { roughness: 0.5, emissive: '#c0453a', emissiveIntensity: GLOW }), 0, 0.045, 0, PI / 2); rod(g, 0.04, 0.04, 0.144, mat('#a7b0b2', { roughness: 0.5, emissive: '#a7b0b2', emissiveIntensity: GLOW }), 0, 0.045, 0, PI / 2); },
  (g) => { const m = mat('#d6b93f', { roughness: 0.8, emissive: '#d6b93f', emissiveIntensity: GLOW }); [0, 2.1, 4.2].forEach((a) => ball(g, 0.075, m, sin(a) * 0.06, 0.018, cos(a) * 0.06, 0.42, 0.2, 1).rotation.y = a); ball(g, 0.03, m, 0, 0.04, 0, 1, 1.3, 1); },
  (g) => { const m = mat('#cfcabb', { roughness: 1, emissive: '#cfcabb', emissiveIntensity: GLOW }); ball(g, 0.065, m, 0, 0.055, 0, 1, 0.8, 1.1); box(g, 0.08, 0.07, 0.09, m, 0.02, 0.05, 0.01, 0.4, 0.7, 0.3); }
];
function scraps(scene, from, to, more, big) {
  const root = group(scene), dx = to[0] - from[0], dz = to[1] - from[1], n = Math.round(3 + Math.hypot(dx, dz) * 1.6) + more, a = atan2(dx, dz);
  for (let i = 0; i < n; i++) { const u = 0.12 + 0.72 * i / (n - 1), w = (i % 2 ? 1 : -1) * (0.17 + 0.05 * sin(i * 2.3)), g = group(root, from[0] + dx * u - cos(a) * w, 0.012, from[1] + dz * u + sin(a) * w); g.rotation.y = i * 1.9 + 0.4; g.scale.setScalar(big); JUNK[i % 4](g); }
  root.visible = false; return root;
}
const flat = (scene, geo, m, order) => { const o = new THREE.Mesh(geo, m); o.receiveShadow = !m.isMeshBasicMaterial; o.renderOrder = order; o.visible = false; scene.add(o); return o; };
const decal = (map, o = {}) => new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, ...o });

export const movedTo = (marks) => (TRACE.on && marks?.raccoon && TRACE.bucket[marks.raccoon.to]) || null;

const Q = new THREE.Quaternion(), E = new THREE.Euler();
export function makeTrace(id, scene, pokes) {
  if (!TRACE.on || id !== TRACE.id || !pokes?.parts[TRACE.prop]) return null;
  const pail = pokes.parts[TRACE.prop], B = TRACE.bucket, P = TRACE.prints, home = [pail.rest.x, pail.rest.z], hop = P.style === 'hop';
  const wet = decal(WET(hop), { roughness: 0.25 }), dry = decal(DRY(hop)), glint = new THREE.MeshBasicMaterial({ map: GLINT(hop), color: '#cfeee6', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 });
  const scuff = decal(null, { color: '#cfccba', opacity: 0.9 }), trod = {}, drawn = {}, drops = {}, stood = flat(scene, new THREE.CircleGeometry(0.17, 24).rotateX(-PI / 2).translate(home[0], LIFT, home[1]), decal(null, { color: '#b9b5a2', opacity: 0.42 }), 2);
  for (const to of [3, 5]) {
    const geo = quads(steps(P[to], hop)); trod[to] = [wet, dry, glint].map((m, n) => flat(scene, geo, m, 2 + n));
    const [x, , z] = B[to].at, d = Math.hypot(x - home[0], z - home[1]), end = [x - (x - home[0]) / d * 0.12, z - (z - home[1]) / d * 0.12], from = [home[0] + (x - home[0]) / d * 0.16, home[1] + (z - home[1]) / d * 0.16];
    drawn[to] = flat(scene, quads(ribbon(from, end, 0.24)), scuff, 2);
    drops[to] = scraps(scene, home, [x, z], B[to].more, B[to].big);
    trod[to].forEach((o) => { o.userData.trace = `rabbit${to}`; }); drawn[to].userData.trace = drops[to].userData.trace = `raccoon${to}`;
  }
  return {
    show(marks, now, t, shade = 0) {
      const rab = marks?.rabbit, rac = marks?.raccoon, young = (m) => { const age = max(0, now - m.t); return age < TRACE.fresh ? 1 : 1 - ease((age - TRACE.fresh) / TRACE.settle); };
      for (const to of [3, 5]) { const on = rab?.to === to, k = on ? young(rab) : 0; trod[to][0].visible = on && k > 0.01; trod[to][1].visible = on && k < 0.99; trod[to][2].visible = on && k > 0.01; if (on) { wet.opacity = P.wet * k; dry.opacity = P.dry * (1 - k); glint.opacity = P.glint * k * (0.55 + 0.45 * sin(t * 3.4)) * (1 - 0.8 * shade); } drawn[to].visible = B.style !== 'move' && rac?.to === to; drops[to].visible = B.style === 'trash' && rac?.to === to; }
      const goal = movedTo(marks); stood.visible = !!goal && B.style !== 'move'; if (!goal) return;
      const k = young(rac), age = max(0, now - rac.t), s = sin(t * PI * 2 / B.beat) * k * B.rock * (1 - 0.45 * clamp(age / TRACE.fresh)), root = pail.root;
      if (pail.extra) pail.extra.visible = true;
      root.position.x += goal.at[0] - home[0]; root.position.z += goal.at[2] - home[1];
      if (B.style === 'tip') { root.position.y += 0.175; Q.setFromEuler(E.set(PI / 2 - 0.13, goal.tip.face + s * 0.5, s * 1.4, 'YXZ')); root.quaternion.multiply(Q); root.position.x -= sin(goal.tip.face) * 0.18; root.position.z -= cos(goal.tip.face) * 0.18; }
      else { Q.setFromEuler(E.set(s * 0.6, goal.turn, s, 'YXZ')); root.position.y += abs(s) * 0.15; root.quaternion.multiply(Q); }
    }
  };
}
