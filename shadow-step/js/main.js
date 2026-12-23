import * as THREE from 'three';
import { STAGES } from './stages.js';
import { createSim, LAMP } from './sim.js';
import { buildToy, buildKid } from './toys.js';
import { play, toggle, wake } from './sound.js';

const $ = (id) => document.getElementById(id);
const EYE = { y: 10, z: 20 };
const WIDTH = 4.6;
const frame = $('frame');
const canvas = $('view');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (e) {
  $('fail').hidden = false;
  canvas.hidden = true;
  throw e;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#171334');
const camera = new THREE.PerspectiveCamera();
camera.position.set(0, EYE.y, EYE.z);

function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const paper = paint(512, 512, (g) => {
  g.fillStyle = '#efc893'; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(214,150,98,.28)';
  for (let i = 0; i < 4; i++) g.fillRect(i * 128, 0, 64, 512);
  g.fillStyle = 'rgba(190,112,84,.4)';
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const cx = x * 128 + 32 + (y % 2) * 64;
    const cy = y * 128 + 64;
    g.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 5 : 15; g.lineTo(cx + r * Math.sin(i * Math.PI / 4), cy + r * Math.cos(i * Math.PI / 4)); }
    g.fill();
  }
});
paper.wrapS = paper.wrapT = THREE.RepeatWrapping;
paper.repeat.set(6, 5);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 10), new THREE.MeshStandardMaterial({ map: paper, roughness: 1 }));
wall.position.set(0, 5, 0);
wall.receiveShadow = true;
scene.add(wall);

const wood = paint(1024, 512, (g, w, h) => {
  ['#a9683f', '#b67548', '#a26139', '#b06d42'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * h / 4, w, h / 4); });
  for (let i = 0; i < 260; i++) {
    const y = (i * 137.5) % h;
    g.strokeStyle = `rgba(${i % 3 ? '84,42,24' : '226,164,110'},${0.06 + (i % 7) * 0.018})`;
    g.lineWidth = 1 + (i % 3);
    g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + Math.sin(i) * 9, w * 0.6, y - Math.cos(i) * 9, w, y); g.stroke();
  }
  g.fillStyle = 'rgba(52,24,18,.75)';
  for (let i = 0; i < 4; i++) g.fillRect(0, i * h / 4, w, 3);
});
const table = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.7 }));
table.rotation.x = -Math.PI / 2;
table.position.z = 3.5;
table.receiveShadow = true;
scene.add(table);

scene.add(new THREE.HemisphereLight('#7a7dff', '#6a4a88', 1.15));
const fill = new THREE.DirectionalLight('#8f9bff', 0.55);
fill.position.set(-2, 5, 7);
scene.add(fill);

const spot = new THREE.SpotLight('#ffd9a0', 3.3, 0, 57 * Math.PI / 180, 0.3, 0);
spot.castShadow = true;
spot.shadow.mapSize.set(2048, 2048);
spot.shadow.camera.near = 0.15;
spot.shadow.camera.far = 7;
spot.shadow.bias = -0.0015;
spot.shadow.radius = 2;
scene.add(spot, spot.target);
const near = new THREE.PointLight('#ffb765', 2.2, 4, 1.3);
scene.add(near);

const glowMap = paint(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
const glow = (color, size, opacity) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: glowMap, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: size !== 1.5 }));
  return m;
};

const torch = new THREE.Group();
{
  const add = (r0, r1, len, z, color, rough = 0.45) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 32), new THREE.MeshStandardMaterial({ color, roughness: rough, emissive: color, emissiveIntensity: 0.42 }));
    m.rotation.x = Math.PI / 2;
    m.position.set(0, 0, z + len / 2);
    torch.add(m);
  };
  add(0.17, 0.27, 0.24, 0.02, '#f0b64a');
  add(0.13, 0.17, 0.12, 0.26, '#fff2d8');
  add(0.13, 0.13, 0.4, 0.38, '#d9534f');
  add(0.14, 0.14, 0.06, 0.52, '#fff2d8');
  add(0.14, 0.12, 0.08, 0.78, '#fff2d8');
  const knob = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.12), new THREE.MeshStandardMaterial({ color: '#fff2d8' }));
  knob.position.set(0, 0.14, 0.67);
  torch.add(knob);
  const g = glow('#ffd08a', 1.5, 0.5);
  g.position.set(0, 0.06, -0.02);
  torch.add(g);
}
torch.position.y = 0.2;
scene.add(torch);

const kid = buildKid();
kid.root.scale.setScalar(1.05);
scene.add(kid.root);

function starShape(r, k) {
  return new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2((i % 2 ? r * k : r) * Math.sin(i * Math.PI / 5), (i % 2 ? r * k : r) * Math.cos(i * Math.PI / 5))));
}

const moonMap = paint(256, 256, (g) => {
  g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.fillStyle = '#f6c964'; [[74, 66, 20], [196, 170, 15], [168, 52, 11], [52, 168, 12]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
  g.strokeStyle = '#5a3a4a'; g.lineWidth = 9; g.lineCap = 'round';
  [[88, 122], [168, 122]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 17, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); });
  g.beginPath(); g.arc(128, 146, 26, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  g.fillStyle = 'rgba(240,130,110,.55)'; [[62, 156], [194, 156]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); });
});

let index = 0;
let sim;
let props = new THREE.Group();
let goals = [];
let target = [0, 0];
let clearAt = 0;
let clock = 0;
let view = { unit: 0.01, w: 390, h: 844, base: 4 };
let touched = false;
let stride = 0;
let hop = 0;
scene.add(props);

function load(i) {
  index = i;
  scene.remove(props);
  props.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  props = new THREE.Group();
  scene.add(props);
  const stage = STAGES[i];
  sim = createSim(stage);
  target = [...stage.lamp];
  clearAt = 0;
  touched = false;
  stage.toys.forEach((t) => props.add(buildToy(t)));
  stage.shelves.forEach((s) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(s.x1 - s.x0, 0.08, 0.16), new THREE.MeshStandardMaterial({ color: '#8d4f36', roughness: 0.7, emissive: '#4a2018', emissiveIntensity: 0.5 }));
    m.position.set((s.x0 + s.x1) / 2, s.y - 0.045, 0.08);
    props.add(m);
  });
  if (stage.fence) {
    const pot = new THREE.Group();
    const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, emissive: c, emissiveIntensity: 0.18 });
    const part = (geo, c, x, y) => { const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, 0); pot.add(m); };
    part(new THREE.CylinderGeometry(0.13, 0.09, 0.18, 24), '#c96a45', 0, 0.09);
    part(new THREE.CapsuleGeometry(0.075, 0.2, 6, 16), '#4f9a62', 0, 0.34);
    part(new THREE.CapsuleGeometry(0.035, 0.07, 4, 12), '#4f9a62', 0.11, 0.38);
    part(new THREE.SphereGeometry(0.035, 12, 10), '#f28ba0', 0, 0.54);
    pot.position.set(stage.fence + 0.24, 0, 0.16);
    props.add(pot);
  }
  goals = stage.goals.map((g) => {
    const group = new THREE.Group();
    const aura = glow(g.moon ? '#ffcf6a' : '#ffe9a0', g.moon ? 1.5 : 0.95, 0.7);
    const thread = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 8), new THREE.MeshBasicMaterial({ color: '#6b4358' }));
    thread.position.set(0, 4, -0.004);
    const back = new THREE.Mesh(g.moon ? new THREE.CircleGeometry(0.29, 40) : new THREE.ShapeGeometry(starShape(0.21, 0.52)), new THREE.MeshBasicMaterial({ color: '#5a3148' }));
    back.position.z = 0.002;
    const face = new THREE.Mesh(g.moon ? new THREE.CircleGeometry(0.265, 40) : new THREE.ShapeGeometry(starShape(0.17, 0.52)), new THREE.MeshBasicMaterial(g.moon ? { map: moonMap } : { color: '#ffd84f' }));
    face.position.z = 0.006;
    aura.position.z = -0.002;
    group.add(aura, thread, back, face);
    group.position.set(g.x, g.y + (g.moon ? 0.3 : 0.12), 0.03);
    props.add(group);
    return { group, aura, got: 0 };
  });
  $('hint').textContent = stage.hint;
  $('goal').hidden = i > 0;
  $('hint').style.opacity = 1;
  [...$('dots').children].forEach((d, k) => { d.className = k < i ? 'done' : k === i ? 'on' : ''; });
  $('end').hidden = true;
}

const drop = (z) => EYE.y * (EYE.z / (EYE.z - z) - 1);
const rise = (d) => EYE.z - EYE.z / (d / EYE.y + 1);

function resize() {
  const H = window.innerHeight;
  const W = Math.min(window.innerWidth, H * 0.575);
  const aspect = W / H;
  frame.style.width = `${W}px`;
  frame.style.height = `${H}px`;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(W, H, false);
  const high = WIDTH / aspect;
  const base = 3.75 + Math.max(0, high - 8.1) * 0.3;
  const n = 1;
  const k = n / EYE.z;
  camera.projectionMatrix.makePerspective(-WIDTH / 2 * k, WIDTH / 2 * k, (high - base - EYE.y) * k, (-base - EYE.y) * k, n, 40, camera.coordinateSystem);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  view = { unit: WIDTH / W, w: W, h: H, base };
}

function push(dx, dy) {
  const z = target[1];
  target[0] = Math.max(-LAMP.x, Math.min(LAMP.x, target[0] + dx * view.unit * (EYE.z - z) / EYE.z));
  target[1] = Math.max(LAMP.near, Math.min(LAMP.far, rise(drop(z) + dy * view.unit)));
}

const screen = (x, z) => [view.w / 2 + x * EYE.z / (EYE.z - z) / view.unit, view.h - (view.base - drop(z) - 0.2 * EYE.z / (EYE.z - z)) / view.unit];

let held = null;
canvas.addEventListener('pointerdown', (e) => {
  wake();
  if (held) return;
  held = { id: e.pointerId, x: e.clientX, y: e.clientY };
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});
canvas.addEventListener('pointermove', (e) => {
  if (!held || held.id !== e.pointerId) return;
  push(e.clientX - held.x, e.clientY - held.y);
  if (Math.hypot(e.clientX - held.x, e.clientY - held.y) > 0.5) touched = true;
  held.x = e.clientX; held.y = e.clientY;
});
const release = (e) => { if (held && held.id === e.pointerId) held = null; };
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('lostpointercapture', release);
frame.addEventListener('pointerup', wake);
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

const keys = new Set();
window.addEventListener('keydown', (e) => { if (e.key.startsWith('Arrow')) { keys.add(e.key); wake(); touched = true; e.preventDefault(); } });
window.addEventListener('keyup', (e) => keys.delete(e.key));
window.addEventListener('blur', () => { keys.clear(); held = null; });
$('sound').addEventListener('click', () => { wake(); const on = toggle(); $('sound').classList.toggle('off', !on); $('sound').setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기'); });
$('again').addEventListener('click', () => load(index));
$('replay').addEventListener('click', () => load(0));

function drawKid(dt) {
  const s = sim.s;
  const air = s.on < 0;
  if (s.walking) { const was = Math.floor(stride); stride += dt * 5.2; if (Math.floor(stride) !== was) play.foot(Math.floor(stride) % 2); }
  hop = s.done ? hop + dt : 0;
  const a = stride * Math.PI;
  const swing = s.walking ? Math.sin(a) * 0.65 : air ? 0.5 : 0;
  kid.legs[0].rotation.z = swing;
  kid.legs[1].rotation.z = -swing;
  const bob = s.walking ? Math.abs(Math.cos(a)) * 0.014 : Math.sin(clock * 2.6) * 0.004;
  kid.body.position.y = bob;
  const lean = s.edge ? Math.sin(clock * 9) * 0.05 - s.dir * 0.06 : s.walking ? -s.dir * 0.05 : 0;
  kid.body.rotation.z += (lean - kid.body.rotation.z) * Math.min(1, dt * 14);
  kid.face.position.x += ((s.done ? 0 : s.dir * 0.03) - kid.face.position.x) * Math.min(1, dt * 12);
  kid.root.position.set(s.x, s.y + (hop ? Math.abs(Math.sin(hop * 7)) * 0.1 : 0), 0.05);
}

function drawFinger() {
  const f = $('finger');
  if (index || touched) { f.style.opacity = 0; return; }
  const k = (clock % 2.4) / 2.4;
  const [x, y] = screen(target[0], target[1]);
  const [, y1] = screen(target[0], LAMP.near);
  const m = Math.min(1, Math.max(0, (k - 0.2) / 0.5));
  f.style.opacity = k < 0.1 || k > 0.85 ? 0 : 1;
  f.style.transform = `translate(${x}px,${y - 8 + (y1 - y) * (m * m * (3 - 2 * m))}px)`;
}

let last = 0;
let frames = [];
function tick(now) {
  requestAnimationFrame(tick);
  const gap = last ? now - last : 16;
  last = now;
  const dt = Math.min(0.05, gap / 1000);
  if (frames.length < 6000) frames.push(gap);
  clock += dt;
  const v = 1.5 * dt;
  if (keys.has('ArrowLeft')) target[0] = Math.max(-LAMP.x, target[0] - v);
  if (keys.has('ArrowRight')) target[0] = Math.min(LAMP.x, target[0] + v);
  if (keys.has('ArrowUp')) target[1] = Math.max(LAMP.near, target[1] - v);
  if (keys.has('ArrowDown')) target[1] = Math.min(LAMP.far, target[1] + v);
  const s = sim.s;
  const e = 1 - Math.exp(-dt * 16);
  sim.step(dt, s.lx + (target[0] - s.lx) * e, s.lz + (target[1] - s.lz) * e);
  s.events.splice(0).forEach((name) => play[name]());
  if (s.done && !clearAt) { clearAt = clock; $('dots').children[index].className = 'done'; $('hint').style.opacity = 0; $('goal').hidden = true; }
  if (clearAt && clock - clearAt > 1.9) {
    if (index < STAGES.length - 1) load(index + 1);
    else if ($('end').hidden) $('end').hidden = false;
  }
  goals.forEach((g, i) => {
    const got = s.done || i < s.goal;
    g.got += ((got ? 1 : 0) - g.got) * Math.min(1, dt * 7);
    const active = i === s.goal && !s.done;
    const moon = STAGES[index].goals[i].moon;
    const k = moon ? 1 + g.got * 0.25 : 1 - g.got;
    g.group.children[2].scale.setScalar(Math.max(0.001, k));
    g.group.children[3].scale.setScalar(Math.max(0.001, k));
    g.aura.scale.setScalar(moon ? 1 + g.got * 1.4 : 1 + g.got * 1.6);
    g.aura.material.opacity = moon ? (active || got ? 0.7 + Math.sin(clock * 4) * 0.2 : 0.18) : (active ? 0.7 + Math.sin(clock * 4) * 0.2 : 0.2) * (1 - g.got);
    g.group.children[1].visible = moon || g.got < 0.9;
    g.group.rotation.z = Math.sin(clock * 1.4 + i) * 0.05;
  });
  const p = sim.s;
  spot.position.set(p.lx, LAMP.y, p.lz);
  spot.target.position.set(p.lx, LAMP.y, 0);
  near.position.set(p.lx, 0.35, p.lz - 0.12);
  torch.position.set(p.lx, 0.2, p.lz);
  drawKid(dt);
  drawFinger();
  renderer.render(scene, camera);
}

window.addEventListener('resize', resize);
resize();
load(Math.max(0, Math.min(2, (parseInt(new URLSearchParams(location.search).get('stage'), 10) || 1) - 1)));
window.__shadowStep = { get state() { const { events, ...s } = sim.s; return { ...s, stage: index, target: [...target], ended: !$('end').hidden }; }, screen, frames: () => frames.splice(0) };
requestAnimationFrame(tick);
