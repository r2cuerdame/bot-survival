import * as THREE from '../vendor/three.module.min.js';
import { TUNE } from './core.js';
import { STAGES, TREASURE } from './stages.js';
import { makeGuard, makeMachine, makeThief, makeTreasure } from './figures.js';

export const COLORS = { drums: 0xffa63d, organ: 0xff4d86, horn: 0x4fe3dc, danger: 0xff3a2e };
const W = 11;
const FAN = 26;

function floorTexture(H, target) {
  const s = 96;
  const c = document.createElement('canvas');
  c.width = W * s;
  c.height = H * s;
  const g = c.getContext('2d');
  for (let z = 0; z < H; z += 1) {
    for (let x = 0; x < W; x += 1) {
      const odd = (x + z) % 2;
      g.fillStyle = odd ? '#2b2348' : '#221b3c';
      g.fillRect(x * s, z * s, s, s);
      for (let i = 0; i < 4; i += 1) {
        g.fillStyle = `rgba(${odd ? '150,120,210' : '110,90,180'},${0.03 + ((x * 7 + z * 13 + i * 5) % 5) * 0.012})`;
        if (odd) g.fillRect(x * s + 2, z * s + (i * s) / 4 + 1, s - 4, s / 4 - 2);
        else g.fillRect(x * s + (i * s) / 4 + 1, z * s + 2, s / 4 - 2, s - 4);
      }
      g.strokeStyle = 'rgba(8,5,20,.75)';
      g.lineWidth = 2;
      g.strokeRect(x * s, z * s, s, s);
    }
  }
  const carpet = (x0, z0, x1, z1) => {
    const [x, z, w, h] = [x0 * s, z0 * s, (x1 - x0) * s, (z1 - z0) * s];
    g.fillStyle = '#5c1632';
    g.fillRect(x, z, w, h);
    g.fillStyle = 'rgba(255,190,150,.05)';
    for (let k = z + 8; k < z + h; k += 26) {
      g.beginPath();
      g.moveTo(x + w / 2, k);
      g.lineTo(x + w / 2 + 18, k + 13);
      g.lineTo(x + w / 2, k + 26);
      g.lineTo(x + w / 2 - 18, k + 13);
      g.fill();
    }
    g.strokeStyle = '#c08a3a';
    g.lineWidth = 3;
    g.strokeRect(x + 7, z + 5, w - 14, h - 10);
    g.strokeStyle = 'rgba(192,138,58,.4)';
    g.lineWidth = 1.5;
    g.strokeRect(x + 13, z + 11, w - 26, h - 22);
  };
  carpet(4.4, H - 6, 6.6, H);
  carpet(1.6, H - 11.2, 9.4, H - 8.8);
  carpet(Math.max(1.1, target.x - 2.4), 1.9, Math.min(9.9, target.x + 2.4), 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const glowVertex = `
varying vec2 vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const glowFragment = `
varying vec2 vP;
uniform float uLoud;
uniform float uBeat;
uniform float uHorn;
uniform vec3 uColor[3];
uniform vec2 uPos[3];
uniform float uOn[3];
uniform vec2 uPlayer;
void main() {
  vec2 t = fract(vP) - 0.5;
  float edge = max(abs(t.x), abs(t.y));
  float line = smoothstep(0.43, 0.445, edge) * smoothstep(0.475, 0.46, edge);
  float gem = smoothstep(0.15, 0.12, abs(t.x) + abs(t.y));
  float corner = smoothstep(0.86, 0.9, abs(t.x) + abs(t.y));
  float body = 0.2 + 0.2 * smoothstep(0.0, 0.45, 0.45 - edge);
  float shape = line * 0.32 + gem * 0.85 + corner * 0.4 + body;
  vec3 c = vec3(0.0);
  float pulse = pow(1.0 - fract(uBeat), 1.6);
  for (int i = 0; i < 3; i++) {
    float d = distance(floor(vP) + 0.5, uPos[i]);
    float wave = 0.5 + 0.5 * cos((d - fract(uBeat * 0.5) * 9.0) * 0.8);
    float near = 1.0 / (1.0 + d * 0.16);
    c += uColor[i] * uOn[i] * near * (0.42 + 0.85 * wave * wave + 0.35 * pulse);
  }
  float ripple = 0.5 + 0.5 * cos((distance(floor(vP) + 0.5, uPos[2]) - uBeat * 3.0) * 1.1);
  c = mix(c, uColor[2] * (0.42 + 0.75 * ripple * ripple + 0.2 * pulse), uHorn * 0.85);
  float hushLine = (line * 0.12 + gem * 0.1);
  vec3 q = vec3(0.16, 0.2, 0.55) * hushLine;
  gl_FragColor = vec4(mix(q, c * shape, uLoud), 1.0);
}`;

const footFragment = `
varying vec2 vUv;
uniform float uLeft;
uniform float uLoud;
uniform float uTime;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float a = atan(p.x, p.y) / 6.2831853 + 0.5;
  float ring = smoothstep(0.7, 0.75, r) * smoothstep(0.96, 0.91, r);
  float on = step(a, uLeft);
  vec3 go = vec3(1.0, 0.95, 0.78) * (0.22 + on * 1.0);
  float dash = step(0.42, fract(a * 12.0));
  vec3 stop = vec3(1.0, 0.22, 0.2) * dash * (0.3 + 0.9 * step(1.0 - uLeft, a));
  vec3 c = mix(stop, go, uLoud) * ring;
  c += mix(vec3(0.35, 0.03, 0.05), vec3(0.5, 0.42, 0.25), uLoud) * smoothstep(0.75, 0.1, r) * 0.45;
  gl_FragColor = vec4(c, 1.0);
}`;

const uvVertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const noiseFragment = `
varying vec2 vUv;
uniform float uN;
void main() {
  float r = length(vUv * 2.0 - 1.0);
  float front = 1.0 - uN * 0.75;
  float ring = smoothstep(front - 0.12, front, r) * smoothstep(front + 0.02, front, r);
  float edge = smoothstep(0.95, 0.975, r) * smoothstep(1.0, 0.985, r);
  float fill = smoothstep(1.0, 0.0, r) * 0.12;
  gl_FragColor = vec4(vec3(1.0, 0.32, 0.18) * (ring * 1.2 + edge * 0.8 + fill) * uN, 1.0);
}`;

const fanVertex = `
attribute float aD;
varying float vD;
void main() {
  vD = aD;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fanFragment = `
varying float vD;
uniform vec3 uC;
uniform float uA;
void main() {
  float f = (1.0 - vD) * 0.55 + 0.45;
  float rim = smoothstep(0.93, 0.985, vD) * 0.35;
  gl_FragColor = vec4(uC * (0.85 + 0.5 * (1.0 - vD)), (f * 0.62 + rim) * uA);
}`;

const additive = (extra) => new THREE.ShaderMaterial({
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  transparent: true,
  toneMapped: false,
  ...extra,
});

export function glowSprite(color, size, opacity = 1) {
  if (!glowSprite.map) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.2, 'rgba(255,255,255,.55)');
    r.addColorStop(0.5, 'rgba(255,255,255,.14)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    glowSprite.map = new THREE.CanvasTexture(c);
  }
  const m = new THREE.SpriteMaterial({ map: glowSprite.map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}

export class World {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07061a);
    this.camera = new THREE.PerspectiveCamera(34, 0.5, 1, 90);
    this.shake = 0;
    this.focus = 0;
    this.loudness = 1;
    this.view = { pos: new THREE.Vector3(), at: new THREE.Vector3() };
    this.lights();
    this.effects();
    this.thief = makeThief(glowSprite);
    this.scene.add(this.thief.group);
    this.guards = [0, 1, 2, 3].map(() => {
      const g = makeGuard(glowSprite);
      g.fan = this.makeFan();
      this.scene.add(g.group, g.fan.mesh);
      return g;
    });
  }

  load(sim) {
    if (this.set) {
      this.scene.remove(this.set);
      this.set.traverse((o) => {
        if (o.isSprite || !o.material) return;
        o.geometry.dispose();
        if (o.material.map) o.material.map.dispose();
        o.material.dispose();
      });
    }
    this.stage = sim.stage;
    this.map = STAGES[sim.stage].map;
    this.h = this.map.length;
    this.set = new THREE.Group();
    this.scene.add(this.set);
    this.room(sim);
    const find = (k) => sim.grid.find(k)[0];
    this.band = [['drums', 'drums', find('D')], ['lead', 'organ', find('O')]].map(([kind, tone, at], i) => {
      const m = makeMachine(kind, COLORS[tone], glowSprite, false);
      m.group.position.set(at.x, 0, at.z);
      m.group.scale.setScalar(kind === 'lead' ? 0.62 : 0.86);
      this.lamps[i].position.set(at.x, 1.9, at.z + 0.7);
      this.glow.material.uniforms.uPos.value[i].set(at.x, at.z);
      this.set.add(m.group);
      return m;
    });
    this.horns = sim.horns.map((h) => {
      const m = makeMachine('bass', COLORS.horn, glowSprite, false);
      m.group.position.set(h.x, 0, h.z);
      m.group.rotation.y = h.x > W / 2 ? -1.3 : 0.2;
      m.group.scale.setScalar(0.95);
      this.set.add(m.group);
      return m;
    });
    this.items = sim.items.map((i) => {
      const m = makeTreasure(i.kind, TREASURE[i.kind].tint, glowSprite, i.main);
      m.group.position.set(i.x, 0, i.z);
      this.set.add(m.group);
      return m;
    });
    const main = sim.main();
    this.spot.color.setHex(TREASURE[main.kind].tint);
    this.spot.position.set(main.x, 2.1, main.z + 0.8);
    const u = this.glow.material.uniforms;
    u.uOn.value = [1, 1, 0];
    u.uHorn.value = 0;
    this.glow.scale.set(1, this.h - 2, 1);
    this.glow.position.z = this.h / 2;
    this.moon.position.set(-5, 15, this.h / 2 + 4.5);
    this.moon.target.position.set(W / 2, 0, this.h / 2);
    this.moon.target.updateMatrixWorld();
    this.alarm.position.z = this.h / 2;
    this.guards.forEach((g, i) => {
      g.group.visible = i < sim.guards.length;
      g.fan.mesh.visible = g.group.visible;
    });
    this.warm(sim);
  }

  lights() {
    this.scene.add(new THREE.HemisphereLight(0x8c8cff, 0x35152c, 1.15));
    const moon = new THREE.DirectionalLight(0xa9c1ff, 1.9);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1536);
    const c = moon.shadow.camera;
    c.left = -9;
    c.right = 9;
    c.top = 13;
    c.bottom = -13;
    c.near = 1;
    c.far = 40;
    moon.shadow.bias = -0.0015;
    moon.shadow.normalBias = 0.03;
    this.moon = moon;
    this.scene.add(moon, moon.target);
    this.lamps = ['drums', 'organ', 'horn'].map((k) => new THREE.PointLight(COLORS[k], 0, 7, 1.6));
    this.spot = new THREE.PointLight(0xffffff, 12, 6, 1.6);
    this.scene.add(...this.lamps, this.spot);
    this.alarm = new THREE.PointLight(COLORS.danger, 0, 12, 1.2);
    this.alarm.position.set(5.5, 3, 8);
    this.scene.add(this.alarm);
  }

  room(sim) {
    const H = this.h;
    const MAP = this.map;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: floorTexture(H, sim.main()), roughness: 0.62, metalness: 0.12 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(W / 2, 0, H / 2);
    floor.receiveShadow = true;
    this.set.add(floor);
    const walls = [];
    const pillars = [];
    for (let z = 0; z < H; z += 1) {
      for (let x = 0; x < W; x += 1) {
        const k = MAP[z][x];
        if (k === '#') walls.push([x, z]);
        if (k === 'o') pillars.push([x, z]);
      }
    }
    const height = (x, z) => (z === 0 ? 2.1 : z === H - 1 ? 0.32 : x === 0 || x === W - 1 ? 1.15 : 0.85);
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x6a3568, roughness: 0.8, emissive: 0x160a1e }), walls.length);
    const trim = new THREE.InstancedMesh(new THREE.BoxGeometry(1.03, 0.07, 1.03), new THREE.MeshStandardMaterial({ color: 0xc8923c, roughness: 0.32, metalness: 0.75, emissive: 0x3a2206 }), walls.length);
    const cap = new THREE.InstancedMesh(new THREE.BoxGeometry(0.94, 0.05, 0.94), new THREE.MeshStandardMaterial({ color: 0x43265c, roughness: 0.85, emissive: 0x120a20 }), walls.length);
    const skirt = new THREE.InstancedMesh(new THREE.BoxGeometry(1.05, 0.16, 1.05), new THREE.MeshStandardMaterial({ color: 0x1f1233, roughness: 0.6 }), walls.length);
    const m = new THREE.Matrix4();
    walls.forEach(([x, z], i) => {
      const h = height(x, z);
      m.makeScale(1, h, 1).setPosition(x + 0.5, h / 2, z + 0.5);
      body.setMatrixAt(i, m);
      trim.setMatrixAt(i, m.identity().setPosition(x + 0.5, h, z + 0.5));
      cap.setMatrixAt(i, m.identity().setPosition(x + 0.5, h + 0.035, z + 0.5));
      skirt.setMatrixAt(i, m.identity().setPosition(x + 0.5, 0.08, z + 0.5));
    });
    body.castShadow = true;
    body.receiveShadow = true;
    trim.receiveShadow = true;
    this.set.add(body, trim, cap, skirt);
    this.pillars(pillars);
    this.frames();
    this.exit();
  }

  pillars(list) {
    const marble = new THREE.MeshStandardMaterial({ color: 0xa79cc9, roughness: 0.45 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xd59b3f, roughness: 0.3, metalness: 0.75, emissive: 0x2e1a04 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2d1a45, roughness: 0.6 });
    const vinyl = new THREE.MeshStandardMaterial({ color: 0x0d0a18, roughness: 0.25, metalness: 0.3 });
    const part = (geo, mat, y) => {
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      const m = new THREE.Matrix4();
      list.forEach(([x, z], i) => mesh.setMatrixAt(i, m.identity().setPosition(x + 0.5, y, z + 0.5)));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.set.add(mesh);
    };
    part(new THREE.BoxGeometry(0.92, 0.16, 0.92), dark, 0.08);
    part(new THREE.CylinderGeometry(0.33, 0.38, 0.8, 20), marble, 0.55);
    part(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20), brass, 0.2);
    part(new THREE.CylinderGeometry(0.46, 0.4, 0.1, 20), brass, 0.98);
    part(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 28), vinyl, 1.07);
    part(new THREE.CylinderGeometry(0.14, 0.14, 0.055, 18), new THREE.MeshStandardMaterial({ color: 0x9c2445, roughness: 0.5 }), 1.075);
  }

  frames() {
    const gold = new THREE.MeshStandardMaterial({ color: 0xc8923c, roughness: 0.35, metalness: 0.7, emissive: 0x2a1804 });
    for (const [x, tint] of [[1.7, 0x5b3a86], [3.4, 0x2f5f7d], [7.6, 0x7d2f52], [9.3, 0x3f4c93]]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.15, 0.08), gold);
      f.position.set(x, 1.2, 1.03);
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.1), new THREE.MeshStandardMaterial({ color: tint, roughness: 0.7, emissive: tint, emissiveIntensity: 0.25 }));
      p.position.set(x, 1.2, 1.035);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), new THREE.MeshStandardMaterial({ color: 0xe9c98d, roughness: 0.6 }));
      disc.position.set(x, 1.28, 1.095);
      this.set.add(f, p, disc);
    }
    const beam = new THREE.PlaneGeometry(1.1, 3.4);
    beam.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0.35, 0, 0, 0));
    const mat = new THREE.MeshBasicMaterial({ color: 0x5f7dff, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const [x, z] of [[2.6, 3.2], [2.6, 8.9], [7.6, 9.2], [2.6, 14], [7.8, 3.4]]) {
      for (const o of [0, 1.25]) {
        const b = new THREE.Mesh(beam, mat);
        b.rotation.set(-Math.PI / 2, 0, -0.5);
        b.position.set(x + o * 0.88, 0.014, z + o * 0.45);
        this.set.add(b);
      }
    }
  }

  exit() {
    const brass = new THREE.MeshStandardMaterial({ color: 0xe0a94a, roughness: 0.3, metalness: 0.75, emissive: 0x3a2206 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a2030, roughness: 0.7 });
    this.door = new THREE.Group();
    this.leaves = [-1, 1].map((s) => {
      const hinge = new THREE.Group();
      hinge.position.set(5.5 + s * 0.5, 0, this.h - 0.5);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.1), wood);
      leaf.position.set(-s * 0.25, 0.31, 0);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), brass);
      knob.position.set(-s * 0.42, 0.34, -0.08);
      hinge.add(leaf, knob);
      this.door.add(hinge);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.8, 0.22), brass);
      post.position.set(5.5 + s * 0.57, 0.4, this.h - 0.5);
      this.door.add(post);
      return { hinge, s };
    });
    this.way = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 5), additive({
      uniforms: { uT: { value: 0 }, uA: { value: 0 } },
      vertexShader: uvVertex,
      fragmentShader: `
varying vec2 vUv;
uniform float uT;
uniform float uA;
void main() {
  float x = abs(vUv.x - 0.5);
  float v = fract(vUv.y * 5.0 - x * 1.6 + uT);
  float chev = smoothstep(0.0, 0.08, v) * smoothstep(0.34, 0.2, v) * smoothstep(0.34, 0.28, x);
  float fade = smoothstep(1.0, 0.1, vUv.y);
  gl_FragColor = vec4(vec3(0.75, 1.0, 0.72) * (chev * 0.9 + 0.12 * smoothstep(0.5, 0.2, x)) * fade * uA, 1.0);
}`,
    }));
    this.way.rotation.x = -Math.PI / 2;
    this.way.position.set(5.5, 0.03, this.h - 2.8);
    this.set.add(this.door, this.way);
  }

  effects() {
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(W - 2, 1), additive({
      uniforms: {
        uLoud: { value: 1 },
        uBeat: { value: 0 },
        uHorn: { value: 0 },
        uColor: { value: ['drums', 'organ', 'horn'].map((k) => new THREE.Color(COLORS[k])) },
        uPos: { value: [0, 1, 2].map(() => new THREE.Vector2()) },
        uOn: { value: [1, 1, 0] },
        uPlayer: { value: new THREE.Vector2() },
      },
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
    }));
    this.glow.rotation.x = -Math.PI / 2;
    this.glow.position.set(W / 2, 0.012, 8.5);
    this.foot = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), additive({
      uniforms: { uLeft: { value: 1 }, uLoud: { value: 1 }, uTime: { value: 0 } },
      vertexShader: uvVertex,
      fragmentShader: footFragment,
    }));
    this.foot.rotation.x = -Math.PI / 2;
    this.wave = new THREE.Mesh(new THREE.PlaneGeometry(TUNE.noiseRadius * 2, TUNE.noiseRadius * 2), additive({
      uniforms: { uN: { value: 0 } },
      vertexShader: uvVertex,
      fragmentShader: noiseFragment,
    }));
    this.wave.rotation.x = -Math.PI / 2;
    this.scene.add(this.glow, this.foot, this.wave);
    const n = 90;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) {
      pos[i * 3] = Math.random() * W;
      pos[i * 3 + 1] = Math.random() * 3;
      pos[i * 3 + 2] = Math.random() * 21;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    glowSprite(0, 1);
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowSprite.map, color: 0xb9a8ff, size: 0.09, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.dust);
    this.sparks = [];
    for (let i = 0; i < 28; i += 1) {
      const s = glowSprite(0xffffff, 0.25, 0);
      s.visible = false;
      this.scene.add(s);
      this.sparks.push({ s, t: 1, v: new THREE.Vector3() });
    }
  }

  burst(x, y, z, color, n = 16, power = 3) {
    let left = n;
    for (const p of this.sparks) {
      if (p.t < 1 || left <= 0) continue;
      left -= 1;
      p.t = 0;
      const a = Math.random() * 6.283;
      p.v.set(Math.cos(a) * power * Math.random(), 1.5 + Math.random() * power, Math.sin(a) * power * Math.random());
      p.s.position.set(x, y, z);
      p.s.material.color.set(color);
      p.s.visible = true;
    }
  }

  makeFan() {
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array((FAN + 2) * 3), 3);
    const d = new THREE.BufferAttribute(new Float32Array(FAN + 2), 1);
    pos.setUsage(THREE.DynamicDrawUsage);
    d.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', pos);
    geo.setAttribute('aD', d);
    const idx = [];
    for (let i = 0; i < FAN; i += 1) idx.push(0, i + 1, i + 2);
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, additive({
      uniforms: { uC: { value: new THREE.Color(0xffd27a) }, uA: { value: 0.5 } },
      vertexShader: fanVertex,
      fragmentShader: fanFragment,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    }));
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    return { mesh, pos, d };
  }

  updateFan(fan, g, range) {
    const y = 0.035;
    fan.pos.setXYZ(0, g.x, y, g.z);
    fan.d.setX(0, 0);
    for (let i = 0; i <= FAN; i += 1) {
      const a = g.angle - TUNE.viewHalf + (i / FAN) * TUNE.viewHalf * 2;
      const l = this.grid.ray(g.x, g.z, a, range);
      fan.pos.setXYZ(i + 1, g.x + Math.sin(a) * l, y, g.z + Math.cos(a) * l);
      fan.d.setX(i + 1, l / range);
    }
    fan.pos.needsUpdate = true;
    fan.d.needsUpdate = true;
  }

  warm(sim) {
    this.grid = sim.grid;
    const hidden = [];
    this.scene.traverse((o) => {
      if (!o.visible) hidden.push(o);
      o.visible = true;
      o.wasCulled = o.frustumCulled;
      o.frustumCulled = false;
    });
    sim.guards.forEach((g, i) => this.updateFan(this.guards[i].fan, g, 4));
    this.renderer.render(this.scene, this.camera);
    this.scene.traverse((o) => {
      o.frustumCulled = o.wasCulled;
    });
    for (const o of hidden) o.visible = false;
  }

  resize(w, h) {
    this.size = { w, h };
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  frame(sim, dt, now, mode) {
    const p = sim.player;
    const cover = sim.cover || { loud: true, left: 1, span: 1 };
    const loud = mode === 'caught' ? 0 : mode === 'title' ? 0.8 : cover.loud ? 1 : 0;
    this.loudness += (loud - this.loudness) * Math.min(1, dt * (loud > this.loudness ? 22 : 14));
    const u = this.glow.material.uniforms;
    const ease = Math.min(1, dt * 6);
    const active = sim.horns.findIndex((h) => h.state === 'on');
    const dead = sim.horns.filter((h) => h.state === 'dead').length;
    const dim = 1 - dead * 0.2;
    u.uLoud.value = this.loudness;
    u.uBeat.value = sim.beat;
    u.uHorn.value += ((active >= 0 ? 1 : 0) - u.uHorn.value) * ease;
    const beatHit = 1 - (sim.beat % 1) * 0.5;
    this.band.forEach((m, i) => {
      m.update(sim.beat, true, cover.loud || mode === 'title', dt, now, 0);
      u.uOn.value[i] += (1.25 * dim - u.uOn.value[i]) * ease;
      this.lamps[i].intensity += ((6 + 9 * this.loudness * beatHit) * dim - this.lamps[i].intensity) * Math.min(1, dt * 12);
    });
    const pull = (id) => (sim.pull.id === id ? sim.pull.t / sim.pull.need : 0);
    this.horns.forEach((m, i) => {
      const h = sim.horns[i];
      m.update(sim.beat, h.state === 'on', true, dt, now, pull(h.id), h.state === 'ready' ? 0.55 : 0);
      if (i === active) {
        u.uPos.value[2].set(h.x, h.z);
        this.lamps[2].position.set(h.x + (h.x > W / 2 ? -0.8 : 0.8), 1.8, h.z + 0.3);
      }
    });
    this.lamps[2].intensity += ((active >= 0 ? 24 * beatHit : 0) - this.lamps[2].intensity) * ease;
    this.items.forEach((m, i) => m.update(sim.items[i].taken, dt, now, pull(sim.items[i].id)));
    this.spot.intensity += ((sim.open() ? 0 : 11 + 3 * Math.sin(now * 3)) - this.spot.intensity) * ease;
    this.thief.update(p, sim, dt, now, mode);
    this.foot.visible = mode === 'play';
    this.foot.position.set(p.x, 0.045, p.z);
    const f = this.foot.material.uniforms;
    f.uLoud.value = cover.loud ? 1 : 0;
    f.uLeft.value = Math.min(1, cover.left / Math.min(4, cover.span || 1));
    this.wave.position.set(p.x, 0.05, p.z);
    this.wave.material.uniforms.uN.value = mode === 'play' ? p.noise : 0;
    this.wave.visible = p.noise > 0.01;
    sim.guards.forEach((g, i) => {
      const v = this.guards[i];
      v.update(g, sim.beat, now, dt);
      const asleep = g.mode === 'asleep';
      v.fan.mesh.visible = !asleep;
      if (!asleep) {
        this.updateFan(v.fan, g, sim.viewRange(g));
        const c = v.fan.mesh.material.uniforms;
        const hot = Math.min(1, g.eye * 1.4);
        c.uC.value.setHex(g.mode === 'search' ? 0xff9a3a : g.mode === 'shut' ? 0x4fe3dc : 0xffdc8a).lerp(this.red || (this.red = new THREE.Color(COLORS.danger)), hot);
        c.uA.value = 0.85 + hot * 0.3;
      }
    });
    const open = sim.open();
    for (const l of this.leaves) {
      const want = open ? l.s * 1.9 : 0;
      l.hinge.rotation.y += (want - l.hinge.rotation.y) * Math.min(1, dt * 3);
    }
    const w = this.way.material.uniforms;
    w.uT.value = now * 0.9;
    w.uA.value += ((open && mode === 'play' ? 0.9 : 0) - w.uA.value) * Math.min(1, dt * 3);
    this.alarm.intensity = mode === 'caught' ? 30 + 26 * Math.sin(now * 11) : 0;
    this.dust.rotation.y = 0;
    this.dust.position.y = Math.sin(now * 0.3) * 0.2;
    this.dust.position.x = Math.sin(now * 0.17) * 0.4;
    for (const s of this.sparks) {
      if (s.t >= 1) continue;
      s.t += dt * 1.5;
      s.v.y -= dt * 7;
      s.s.position.addScaledVector(s.v, dt);
      s.s.material.opacity = Math.max(0, 1 - s.t);
      if (s.t >= 1) s.s.visible = false;
    }
    this.moveCamera(p, dt, now, mode);
    this.renderer.render(this.scene, this.camera);
  }

  moveCamera(p, dt, now, mode) {
    const cam = this.camera;
    const aspect = cam.aspect;
    const half = Math.tan((34 * Math.PI) / 360);
    const pos = this.want || (this.want = new THREE.Vector3());
    const at = this.wantAt || (this.wantAt = new THREE.Vector3());
    if (mode === 'title') {
      const wide = Math.min(1.5, 0.5 / aspect);
      pos.set(6.3 + Math.sin(now * 0.3) * 0.3, 1.75, this.h + 3.2 + wide * 1.6);
      at.set(5.5, 0.92, this.h - 2.3);
    } else if (mode === 'caught' || mode === 'home') {
      const d = mode === 'home' ? 8.6 : 8;
      const lift = mode === 'home' ? -0.25 : 0.2;
      pos.set(p.x + Math.sin(now * 0.4) * 0.5, d * (mode === 'home' ? 0.62 : 1.05), p.z + d * (mode === 'home' ? 1 : 0.8));
      at.set(p.x, -lift + 0.4, p.z);
    } else {
      const width = 10.3 * Math.max(1, aspect / 0.6);
      const dist = width / 2 / (half * Math.min(aspect, 0.8));
      const tilt = 1.08;
      const x = W / 2 + (p.x - W / 2) * 0.12;
      const span = (dist * half * 2) / Math.sin(tilt);
      const room = Math.max(0, this.h + 1.2 - span * 0.8) / 2 + (this.h > 17 ? 0.6 : 0);
      const z = this.h / 2 + Math.max(-room, Math.min(room, p.z - this.h / 2)) - (aspect > 0.5 ? 0.95 : 0.35);
      at.set(x, 0, z);
      pos.set(x, Math.sin(tilt) * dist, z + Math.cos(tilt) * dist);
    }
    if (this.mode === undefined || this.seen !== this.stage) {
      this.seen = this.stage;
      this.view.pos.copy(pos);
      this.view.at.copy(at);
    }
    this.mode = mode;
    const k = 1 - Math.exp(-dt * (mode === 'play' ? 4.2 : 3.2));
    this.view.pos.lerp(pos, k);
    this.view.at.lerp(at, k);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const s = this.shake * this.shake * 0.35;
    cam.position.copy(this.view.pos);
    cam.position.x += Math.sin(now * 71) * s;
    cam.position.y += Math.sin(now * 83) * s;
    cam.lookAt(this.view.at);
    cam.updateMatrixWorld();
  }

  project(x, y, z) {
    const v = this.tmp || (this.tmp = new THREE.Vector3());
    v.set(x, y, z).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.size.w, y: (-v.y * 0.5 + 0.5) * this.size.h };
  }
}
