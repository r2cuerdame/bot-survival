import * as THREE from 'three';
import { mat, ball, pill, group, aside } from './stuff.js';
import { makeAnimal, poseAnimal, makeBoot, makeGuard, BACK } from './cast.js';

const { PI, sin, abs, max, min } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
const ease = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };
const mix = (a, b, k) => a + (b - a) * k;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const LAYER = 2, SPAN = 2.6, DEPTH = 4.45, SIZE = 0.56, EDGE = 1.06, UNIT = 0.545;
export const WIDTH = { rabbit: [0.36, 0.12], raccoon: [0.34, 0.62], giraffe: [0.3, 0.12], leopard: [0.34, 0.42], chameleon: [0.34, 0.4] };
const AWAY = { rabbit: 1.75, raccoon: 2.4, giraffe: 1.75, leopard: 2.1, chameleon: 2.1 }, SWAP = 0.18, STOOP = 0.48, HIP = 1.45, DUCK = 0.8, RISE = 0.3;
const BY = { rabbit: 'nape', raccoon: 'tail', giraffe: 'nape', leopard: 'nape', chameleon: 'nape' };
const GRIP = { rabbit: V(0.2, 0.0, -0.14), raccoon: V(0, 0.3, -0.52), giraffe: V(0.06, 0.42, -0.12), leopard: V(0.2, 0.0, -0.14), chameleon: V(0.2, 0.0, -0.14) };
export const BEAT = { held: 0.5, out: 1.1, near: [1.2, 1.55], door: [1.3, 1.55], shove: [1.5, 1.95], shut: 2.2, far: [2.35, 2.7], back: [2.55, 3.1] };

const SHADE = {
  vertexShader: 'varying vec2 v; uniform vec2 size; void main(){ v=position.xy*size; gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy*size,0.,1.); }',
  fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D shape; uniform vec2 size; uniform float x,y,span,k,edge;
    float at(vec2 p){ vec2 u=(p-vec2(x,y))/span+.5; vec2 e=step(vec2(0.),u)*step(u,vec2(1.)); return texture2D(shape,u).r*e.x*e.y; }
    void main(){ vec2 d=abs(v)-(size*.5-edge); if(length(max(d,0.))>edge) discard; float s=0., r=span*.012;
      for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) s+=at(v+vec2(float(i),float(j))*r); gl_FragColor=vec4(.006,.004,.008,s/9.*k); }`
};

function sleeve(parent, tone = '#0e131d', rim = '#000000') {
  const root = group(parent), cloth = mat(tone, { roughness: 1, emissive: rim }), span = V(), up = V(0, 1, 0);
  const tube = pill(root, 0.5, 1, cloth), fist = ball(root, 1, cloth);
  [tube, fist].forEach((o) => { o.castShadow = false; });
  root.visible = false;
  return { root, reach(from, to, r) {
    root.visible = true; span.subVectors(to, from); const len = max(0.02, span.length());
    tube.position.copy(from).addScaledVector(span, 0.5); tube.quaternion.setFromUnitVectors(up, span.normalize()); tube.scale.set(r * 2, len / 2, r * 2);
    fist.position.copy(to); fist.scale.set(r * 1.25, r * 1.15, r * 1.25);
  } };
}

function makeWalker(parent) {
  const g = makeGuard(), root = group(parent), dark = new Map();
  root.add(g.man); g.head.visible = false; g.nape.forEach((o) => { o.visible = false; }); g.man.rotation.x = -STOOP; g.man.position.set(0, HIP * (Math.cos(STOOP) - 1), -HIP * sin(STOOP)); [g.arm, g.left].forEach((a, i) => { a.rotation.set(STOOP + 0.35, 0, (i ? -1 : 1) * 0.06); }); [g.fore, g.wrist].forEach((a) => { a.rotation.x = 0.5; }); g.palms.forEach((p) => { p.visible = false; }); g.phone.visible = false;
  const shoe = mat('#120e10', { roughness: 0.4 }), cloth = mat('#1b2436', { roughness: 0.95 });
  const legs = [-1, 1].map((s) => { const l = group(root, s * 0.18, -1.3, -0.05); pill(l, 0.17, 1.22, cloth, 0, -0.68, 0); ball(l, 0.13, shoe, 0, -1.47, -0.12, 0.95, 0.62, 1.6); return l; });
  root.traverse((o) => { if (!o.isMesh) return; if (!dark.has(o.material)) { const m = o.material.clone(); m.color.multiplyScalar(0.42); dark.set(o.material, m); } o.material = dark.get(o.material); });
  root.scale.setScalar(UNIT); root.visible = false;
  return { root, legs, arm: g.arm, left: g.left };
}

export function makeChase(office) {
  const { scene, guard } = office;
  const crew = Object.fromEntries(Object.keys(BY).map((who) => { const m = ['leopard', 'chameleon'].includes(who) ? aside(() => makeAnimal(who)) : makeAnimal(who); m.root.traverse((o) => { o.layers.enable(LAYER); o.castShadow = false; }); m.root.visible = false; scene.add(m.root); return [who, m]; }));
  const boot = makeBoot(); boot.visible = false; scene.add(boot);
  const arm = sleeve(scene), thigh = sleeve(scene, '#23304a'), walker = makeWalker(scene);
  const film = new THREE.WebGLRenderTarget(192, 192, { depthBuffer: true });
  const eye = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 0.1, 12); eye.layers.set(LAYER);
  const flat = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false });
  const decal = (parent, w, h, edge) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ ...SHADE, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { shape: { value: film.texture }, size: { value: new THREE.Vector2(w, h) }, x: { value: 0 }, y: { value: 0 }, span: { value: 1 }, k: { value: 0 }, edge: { value: edge } } }));
    m.visible = false; m.frustumCulled = false; parent.add(m); return m;
  };
  const high = BACK.top + 1.69, onBack = decal(guard.spin, BACK.w, high, 0.12), onDesk = decal(scene, 7, 1.3, 0.02);
  onBack.position.set(0, BACK.top - high / 2, 0.385);
  const grip = V(), goal = V(), from = V(), knee = V(), hip = V(), X = V(), Y = V(), Z = V(), M = new THREE.Matrix4();
  let door = null, lift = 0, sat = -9;
  const neckY = guard.head.position.y;

  function gripOf(m, who) { m.root.updateMatrixWorld(true); grip.copy(GRIP[who]); grip.x *= -m.dir; return (BY[who] === 'tail' ? m.tail : m.neck).localToWorld(grip); }
  function pull(m, who, to) { m.root.position.add(goal.subVectors(to, gripOf(m, who))); }

  function shadow(renderer, m, who, u, k, floor) {
    const [front, tail] = WIDTH[who], c = m.dir, big = 1.36;
    const lead = front * big, trail = tail * big, half = BACK.w / 2, r = m.half;
    const go = (u - 0.5 + r) / (2 * r), x = c * (-half - lead + go * (2 * half + lead + trail));
    const bg = scene.background; scene.background = null; scene.overrideMaterial = flat;
    eye.position.set(m.root.position.x, floor + SPAN * SIZE / 2 - 0.04, 8); eye.scale.setScalar(SIZE); eye.updateMatrixWorld();
    renderer.setRenderTarget(film); renderer.render(scene, eye); renderer.setRenderTarget(null);
    scene.overrideMaterial = null; scene.background = bg;
    const s = onBack.material.uniforms, span = SPAN * big;
    s.x.value = x; s.span.value = span; s.k.value = 0.9 * k; s.y.value = -high / 2 + span / 2 + 0.1; onBack.visible = k > 0;
    const d = onDesk.material.uniforms, near = (7 - 1.38) / (7 - 3.56);
    d.x.value = x * UNIT * near; d.span.value = span * UNIT * near; d.k.value = 0.6 * k; d.y.value = -0.65 + span * UNIT * near / 2 - 0.35; onDesk.visible = k > 0;
  }

  function hide() {
    Object.values(crew).forEach((m) => { m.root.visible = false; });
    boot.visible = arm.root.visible = thigh.root.visible = walker.root.visible = onBack.visible = onDesk.visible = false;
    if (door) door.root.visible = hole.visible = false;
    guard.man.visible = true; guard.legs.forEach((l) => { l.visible = true; });
  }

  function stomp(to, k) {
    from.set(mix(to.x, guard.root.position.x, 0.35), to.y + 1.1, 3.75); knee.copy(to); knee.y += 0.12 + (1 - clamp(k)) * 0.55; knee.z += 0.02 - (1 - clamp(k)) * 0.4;
    boot.visible = k > 0.03; boot.scale.setScalar(0.4); boot.position.copy(knee);
    Y.subVectors(from, to).normalize(); Z.set(to.x < guard.root.position.x ? -0.5 : 0.5, 0, 1); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); boot.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
    if (boot.visible) { hip.set(guard.root.position.x + Math.sign(to.x - guard.root.position.x || 1) * 0.2, guard.root.position.y - 0.82, 3.3); thigh.reach(hip, X.copy(knee).addScaledVector(Y, 0.6), 0.084); }
  }

  function draw(renderer, L, chance, R, t) {
    hide();
    const act = chance?.step === 'scene', low = act ? ease(chance.t / 0.12) : 1 - ease((t - sat) / RISE); if (act) sat = t;
    guard.head.position.y = neckY - DUCK * low; guard.head.visible = low < 1;
    const target = chance ? (chance.step === 'scene' ? 1 - ease((chance.t - 0.5) / 0.5) : 1) : 0;
    lift += (target - lift) * 0.12; if (!chance) { if (lift < 0.01) lift = 0; return lift; }
    const { who, step, from: dir0 } = chance, m = crew[who], dir = -dir0, y0 = guard.root.position.y;
    const floor = -0.95 * L.H / 200 * (7 - DEPTH) / 7, at = (u) => dir * (u - 0.5) * 2 * EDGE;
    m.dir = dir; m.half = R.grip / 2 / R.pass;
    onDesk.position.set(0, office.deskY() - 0.72, 1.38);
    m.root.scale.setScalar(SIZE);
    if (step === 'pass') {
      const u = chance.t / R.pass, ran = chance.t;
      m.root.visible = u < 1.15; m.root.rotation.set(0, dir * 1.4, 0);
      m.root.position.set(at(u), floor, DEPTH);
      poseAnimal(m, { mode: 'dash', t: ran * 1.15 }); m.root.position.y += abs(sin(ran * 15)) * 0.05;
      shadow(renderer, m, who, u, 1, floor);
      if (chance.tried) {
        const k = chance.t - chance.at * R.pass, q = k < 0.14 ? ease(k / 0.14) : 1 - ease((k - 0.24) / 0.22);
        goal.set(clamp(at(chance.at), -0.4, 0.4), BY[who] === 'tail' ? floor + 0.05 : floor + 0.5, DEPTH - 0.15);
        if (q > 0) { if (BY[who] === 'tail') stomp(goal.clone(), q); else { from.set(guard.root.position.x + dir * -0.3, y0 - 0.36, 3.5); arm.reach(from, knee.lerpVectors(from, goal, q), 0.06); } }
      }
      return lift;
    }
    if (step !== 'scene') return lift;
    const s = chance.t, x0 = at(chance.at), side = -dir, gone = ease((s - BEAT.held) / (BEAT.out - BEAT.held)), tail = BY[who] === 'tail';
    if (s < BEAT.out) {
      m.root.visible = true; m.root.rotation.set(0, dir * 1.4, 0); m.root.position.set(x0, floor, DEPTH);
      const yelp = max(0, 1 - s / 0.2);
      if (gone <= 0) {
        poseAnimal(m, { mode: s < 0.16 ? 'dash' : 'flail', t: tail ? s * 1.15 : s });
        m.root.scale.set(SIZE * (1 - yelp * 0.12), SIZE * (1 + yelp * 0.2), SIZE * (1 + yelp * 0.12));
        if (tail) { m.root.rotation.z = 0; m.root.position.x += dir * ease(s / 0.12) * 0.05; m.root.position.y += abs(sin(s * 20)) * 0.05; stomp(gripOf(m, who).clone(), ease(s / 0.09)); }
        else { m.root.position.y += ease((s - 0.1) / 0.3) * 0.16; m.root.rotation.z = sin(s * 24) * 0.09; from.set(guard.root.position.x - dir * 0.3, y0 - 0.34, 3.5); knee.copy(gripOf(m, who)); arm.reach(from, goal.lerpVectors(from, knee, ease(s / 0.09)), 0.06); }
        shadow(renderer, m, who, chance.at, 1 - ease(s / 0.4), floor);
      } else {
        const wx = side * gone * AWAY[who], swap = ease((s - BEAT.held) / SWAP);
        walker.root.visible = true; walker.root.position.set(wx, y0 + ease(gone * 3) * 0.1 + abs(sin(s * 13)) * 0.02, 3.05 + ease(gone * 2) * 0.7); walker.root.rotation.set(0, -side * 0.3, side * -0.06);
        walker.legs.forEach((l, i) => { l.rotation.z = sin(s * 13 + i * PI) * 0.32; });
        poseAnimal(m, { mode: tail ? 'flail' : 'hang', t: s });
        from.set(wx + side * 0.3 * (1 - 2 * swap), y0 - 0.32, walker.root.position.z + 0.05);
        const hold = gripOf(m, who).clone(), to = V(wx - side * 0.52, y0 - (tail ? 0.62 : 0.42), DEPTH - 0.45);
        hold.lerp(to, ease(gone * 2.4)); m.root.rotation.z = (tail ? dir * 0.5 * ease(gone * 2) : 0) + sin(s * 20) * 0.08; pull(m, who, hold); arm.reach(from, tail ? goal.lerpVectors(from, hold, ease(swap * 2)) : hold, 0.06); if (tail) stomp(hold, 1 - swap * 1.4);
      }
    }
    const seated = s < BEAT.held || s >= BEAT.back[1];
    guard.man.visible = seated; guard.legs.forEach((l) => { l.visible = seated; });
    if (!seated) guard.spin.rotation.y += sin((s - BEAT.held) * 5.2) * 0.3 * max(0, 1 - (s - BEAT.held) / 2.1);
    if (s >= BEAT.back[0] && s < BEAT.back[1]) {
      const k = ease((s - BEAT.back[0]) / (BEAT.back[1] - BEAT.back[0])), wx = side * (1 - k) * 1.75;
      walker.root.visible = true; walker.root.position.set(wx, y0 + (1 - ease((k - 0.7) / 0.3)) * 0.1 + abs(sin(s * 12)) * 0.02 * (1 - k), 3.35 + (1 - k) * 0.35); walker.root.rotation.set(0, side * 0.3 * (1 - k), 0);
      walker.legs.forEach((l, i) => { l.rotation.z = sin(s * 12 + i * PI) * 0.3 * (1 - k); });
    }
    return lift;
  }

  const SILL = V(1.92, 0, -2.45), INTO = V(1.5, 0, -1.3), HAND = V(), SHOULDER = V(1.3, 1.62, -2.72);
  let hole = null;
  const behind = (set) => { if (hole) return; door = sleeve(set.scene, '#2b3a55', '#141f2e'); hole = new THREE.Mesh(new THREE.PlaneGeometry(1.13, 2.08), new THREE.MeshBasicMaterial({ color: '#020203', fog: false })); hole.position.set(1.9, 1.04, -2.635); hole.visible = false; set.scene.add(hole); };
  function shove(set, m, who, s, t) {
    behind(set);
    const k = clamp((s - BEAT.shove[0]) / (BEAT.shove[1] - BEAT.shove[0])), open = s < BEAT.shut ? ease((s - BEAT.door[0]) / 0.2) : 1 - ease((s - BEAT.shut) / 0.16);
    if (m.root.parent !== set.scene) set.scene.add(m.root);
    m.root.visible = s > BEAT.door[0] + 0.06; m.root.scale.setScalar(1.2);
    const slide = 1 - (1 - k) ** 2; m.root.position.lerpVectors(SILL, INTO, slide); m.root.position.y += sin(k * PI) * 0.18;
    m.root.rotation.set(k < 1 ? 0.35 * sin(k * PI) : 0, -0.75, 0);
    poseAnimal(m, { mode: k < 1 ? 'fly' : 'dazed', t });
    const push = s < BEAT.shove[1] ? ease(k * 1.3) : 1 - ease((s - BEAT.shove[1]) / 0.14);
    HAND.set(1.35, 1.6, -2.9).lerp(m.root.position.clone().add(V(-0.2, who === 'giraffe' ? 1.36 : 1.12, -0.12)), clamp(s < BEAT.shove[1] ? 0.75 + push * 0.25 : push)); hole.visible = open > 0.02;
    door.root.visible = open > 0.4 && s < BEAT.shut;
    if (door.root.visible) door.reach(SHOULDER, HAND, 0.1);
    return open * 1.75;
  }

  function warm(set) {
    if (set) { behind(set); hole.visible = door.root.visible = true; door.reach(SHOULDER, SILL, 0.11); return; }
    Object.values(crew).forEach((m) => { m.root.visible = true; m.root.position.set(0, 0, 3); m.stars.visible = true; });
    boot.visible = walker.root.visible = onBack.visible = onDesk.visible = true; arm.reach(V(0, 0, 3), V(1, 0, 3), 0.1);
  }
  return { draw, shove, warm, hide, film, onBack, prime(renderer) { scene.overrideMaterial = flat; const bg = scene.background; scene.background = null; renderer.setRenderTarget(film); renderer.render(scene, eye); renderer.setRenderTarget(null); scene.overrideMaterial = null; scene.background = bg; } };
}
