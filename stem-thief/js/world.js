import * as THREE from '../vendor/three.module.min.js';
import { BOX, ITEMS, LOOT, TUNE, boxAt } from './core.js';
import { makeGuard, makeMachine, makeStand, makeThief } from './figures.js';

export const COLORS = {
  candlestick: 0xb9c8ff,
  glasses: 0x4fe3dc,
  clock: 0xffa63d,
  musicbox: 0xff5f9a,
  danger: 0xff3a2e,
};

const FAN = 26;
const VOICED = LOOT.filter((k) => ITEMS[k].voice);
const DRESS = [
  {
    tiles: ['#3a3058', '#2f274c'],
    carpets: [[4.4, 10, 6.6, 20], [1.6, 8.9, 9.4, 10.1], [1.3, 12.2, 2.7, 14.8], [8.3, 12.2, 9.7, 14.8], [3.1, 1.9, 7.9, 3]],
    beams: [[2.4, 9.2], [7.4, 8.4], [2.2, 17], [7.6, 17.4], [2.4, 3.6]],
    lamps: [[5.5, 3, 0xffb070], [5.5, 9, 0xff9a6a], [5.5, 17, 0x8fa4ff]],
    sky: 1.6,
  },
  {
    tiles: ['#2b2348', '#221b3c'],
    carpets: [[4.4, 11, 6.6, 17], [1.6, 5.8, 9.4, 8.2], [3.1, 1.9, 7.9, 3]],
    beams: [[2.6, 3.2], [2.6, 8.9], [7.6, 9.2], [2.6, 14], [7.8, 3.4]],
    sky: 1.25,
  },
];

function floorTexture({ W, H }, dress) {
  const s = 96;
  const c = document.createElement('canvas');
  c.width = W * s;
  c.height = H * s;
  const g = c.getContext('2d');
  for (let z = 0; z < H; z += 1) {
    for (let x = 0; x < W; x += 1) {
      const odd = (x + z) % 2;
      g.fillStyle = dress.tiles[odd ? 0 : 1];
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
  for (const c of dress.carpets) carpet(...c);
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
uniform float uTrain;
uniform vec3 uColor[3];
uniform vec2 uPos[3];
uniform float uOn[3];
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
  float strip = smoothstep(0.35, 0.0, abs(fract(vP.y * 0.2 + vP.x * 0.05 - uBeat * 0.9) - 0.5)) ;
  c += vec3(0.72, 0.84, 1.0) * uTrain * (0.3 + strip * 1.2);
  float hushLine = (line * 0.12 + gem * 0.1);
  vec3 q = vec3(0.16, 0.2, 0.55) * hushLine;
  gl_FragColor = vec4(mix(q, c * shape, uLoud), 1.0);
}`;

const uvVertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const noiseFragment = `
varying vec2 vUv;
uniform float uR;
uniform float uT;
uniform float uHot;
uniform float uSoon;
uniform float uDamp;
void main() {
  vec2 p = (vUv * 2.0 - 1.0) * (max(uR, uSoon) + 0.15);
  float d = length(p);
  float a = atan(p.x, p.y) / 6.2831853 + 0.5;
  float edge = smoothstep(uR - 0.11, uR - 0.05, d) * smoothstep(uR + 0.02, uR - 0.02, d);
  float inside = smoothstep(uR, uR - 0.04, d);
  float wave = pow(0.5 + 0.5 * cos((d - uT * 1.5) * 9.0), 5.0) * smoothstep(0.2, 0.6, d);
  float fill = 0.1 + 0.16 * (d / uR) + wave * 0.17;
  vec3 calm = mix(vec3(1.0, 0.86, 0.5), vec3(0.55, 0.75, 1.0), uDamp);
  vec3 col = mix(calm, vec3(1.0, 0.2, 0.12), uHot);
  float soon = smoothstep(uSoon - 0.08, uSoon - 0.03, d) * smoothstep(uSoon + 0.02, uSoon - 0.02, d) * step(0.45, fract(a * 26.0 + uT * 0.6)) * step(0.01, uSoon);
  float k = edge * 0.95 + inside * fill * (0.75 + uHot * 0.7);
  gl_FragColor = vec4(mix(col, vec3(1.0, 0.36, 0.6), step(k, soon)), max(k, soon * 0.95));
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
    this.thief = makeThief(COLORS, glowSprite);
    this.scene.add(this.thief.group);
    this.guards = [0, 1, 2].map(() => {
      const g = makeGuard(glowSprite);
      g.fan = this.makeFan();
      this.scene.add(g.group, g.fan.mesh);
      return g;
    });
  }

  load(level) {
    if (this.level === level) return;
    if (this.set) {
      this.scene.remove(this.set);
      this.set.traverse((o) => {
        if (o.geometry && !o.isSprite) o.geometry.dispose();
        if (!o.material) return;
        if (o.material.map && o.material.map !== glowSprite.map) o.material.map.dispose();
        o.material.dispose();
      });
    }
    this.level = level;
    this.set = new THREE.Group();
    this.scene.add(this.set);
    const dress = DRESS[level.index];
    this.sky.intensity = dress.sky;
    this.moon.target.position.set(level.W / 2, 0, level.H / 2);
    this.alarm.position.set(5.5, 3, level.H / 2);
    this.lamps.forEach((l, i) => {
      if (level.music) {
        const at = level.places[VOICED[i]];
        l.color.setHex(COLORS[VOICED[i]]);
        l.position.set(at.x + (at.fx - at.x) * 0.8, 1.7, at.z + 0.3 + (at.fz - at.z) * 0.5);
      } else {
        const [x, z, c] = dress.lamps[i];
        l.color.setHex(c);
        l.position.set(x, 2.4, z);
      }
      l.intensity = 13;
    });
    this.room(dress);
    this.glow.visible = level.music;
    if (level.music) this.glow.material.uniforms.uPos.value = VOICED.map((k) => new THREE.Vector2(level.places[k].x, level.places[k].z));
    this.glow.position.set(level.W / 2, 0.012, level.H / 2);
    this.stands = {};
    for (const k of LOOT) {
      const { voice } = ITEMS[k];
      const machine = level.music && voice;
      const m = machine ? makeMachine(voice, k, COLORS[k], glowSprite) : makeStand(k, COLORS[k], glowSprite);
      m.machine = machine;
      m.group.position.set(level.places[k].x, 0, level.places[k].z);
      this.set.add(m.group);
      this.stands[k] = m;
    }
    this.mode = undefined;
  }

  lights() {
    this.sky = new THREE.HemisphereLight(0x9a96ff, 0x4a2038, 1.6);
    this.scene.add(this.sky);
    const moon = new THREE.DirectionalLight(0xa9c1ff, 1.9);
    moon.position.set(-5, 15, 13);
    this.moon = moon;
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1536);
    const c = moon.shadow.camera;
    c.left = -9;
    c.right = 9;
    c.top = 12.5;
    c.bottom = -12.5;
    c.near = 1;
    c.far = 40;
    moon.shadow.bias = -0.0015;
    moon.shadow.normalBias = 0.03;
    this.scene.add(moon, moon.target);
    this.lamps = VOICED.map(() => {
      const l = new THREE.PointLight(0xffffff, 13, 8, 1.5);
      this.scene.add(l);
      return l;
    });
    this.alarm = new THREE.PointLight(COLORS.danger, 0, 12, 1.2);
    this.scene.add(this.alarm);
  }

  room(dress) {
    const { W, H, map } = this.level;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: floorTexture(this.level, dress), roughness: 0.62, metalness: 0.12 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(W / 2, 0, H / 2);
    floor.receiveShadow = true;
    this.set.add(floor);
    const walls = [];
    const pillars = [];
    for (let z = 0; z < H; z += 1) {
      for (let x = 0; x < W; x += 1) {
        const k = map[z][x];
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
    this.frames(dress);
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

  frames(dress) {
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
    for (const [x, z] of dress.beams) {
      for (const o of [0, 1.25]) {
        const b = new THREE.Mesh(beam, mat);
        b.rotation.set(-Math.PI / 2, 0, -0.5);
        b.position.set(x + o * 0.88, 0.014, z + o * 0.45);
        this.set.add(b);
      }
    }
  }

  exit() {
    const { exit } = this.level;
    const brass = new THREE.MeshStandardMaterial({ color: 0xe0a94a, roughness: 0.3, metalness: 0.75, emissive: 0x3a2206 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a2030, roughness: 0.7 });
    this.door = new THREE.Group();
    this.leaves = [-1, 1].map((s) => {
      const hinge = new THREE.Group();
      hinge.position.set(5.5 + s * 0.5, 0, exit.z);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.1), wood);
      leaf.position.set(-s * 0.25, 0.31, 0);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), brass);
      knob.position.set(-s * 0.42, 0.34, -0.08);
      hinge.add(leaf, knob);
      this.door.add(hinge);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.8, 0.22), brass);
      post.position.set(5.5 + s * 0.57, 0.4, exit.z);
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
    this.way.position.set(5.5, 0.03, exit.z - 2.3);
    this.set.add(this.door, this.way);
  }

  effects() {
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(9, 15), additive({
      uniforms: {
        uLoud: { value: 1 },
        uBeat: { value: 0 },
        uTrain: { value: 0 },
        uColor: { value: VOICED.map((k) => new THREE.Color(COLORS[k])) },
        uPos: { value: VOICED.map(() => new THREE.Vector2()) },
        uOn: { value: [1, 1, 1] },
      },
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
    }));
    this.glow.rotation.x = -Math.PI / 2;
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), additive({
      uniforms: { uR: { value: 0.4 }, uT: { value: 0 }, uHot: { value: 0 }, uSoon: { value: 0 }, uDamp: { value: 0 } },
      vertexShader: uvVertex,
      fragmentShader: noiseFragment,
      blending: THREE.NormalBlending,
      depthTest: false,
    }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.renderOrder = 1;
    this.ring.frustumCulled = false;
    this.scene.add(this.glow, this.ring);
    const n = 90;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) {
      pos[i * 3] = Math.random() * 11;
      pos[i * 3 + 1] = Math.random() * 3;
      pos[i * 3 + 2] = Math.random() * 20;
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
      const l = this.level.rayLength(g.x, g.z, a, range);
      fan.pos.setXYZ(i + 1, g.x + Math.sin(a) * l, y, g.z + Math.cos(a) * l);
      fan.d.setX(i + 1, l / range);
    }
    fan.pos.needsUpdate = true;
    fan.d.needsUpdate = true;
  }

  warm(sim) {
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
    const { music } = this.level;
    const loud = mode === 'caught' || !music ? 0 : mode === 'title' ? 0.8 : sim.music.loud ? 1 : 0;
    this.loudness += (loud - this.loudness) * Math.min(1, dt * (loud > this.loudness ? 22 : 14));
    const pulled = (k) => (sim.pull.item === k ? sim.pull.t / TUNE.stealTime : 0);
    for (const k of LOOT) {
      const here = !sim.stolen.includes(k);
      const m = this.stands[k];
      if (m.machine) m.update(sim.beat, here, sim.music.loud || mode === 'title', dt, now, pulled(k));
      else m.update(here && (mode !== 'title' || music), dt, now, pulled(k));
    }
    if (music) {
      const u = this.glow.material.uniforms;
      u.uLoud.value = this.loudness;
      u.uBeat.value = sim.beat;
      u.uTrain.value = VOICED.every((k) => sim.stolen.includes(k)) ? 1 : 0;
      VOICED.forEach((k, i) => {
        const on = sim.stolen.includes(k) ? 0 : 1;
        u.uOn.value[i] += (on * 1.25 - u.uOn.value[i]) * Math.min(1, dt * 6);
        const want = on ? 9 + 9 * this.loudness * (1 - (sim.beat % 1) * 0.5) : 0;
        this.lamps[i].intensity += (want - this.lamps[i].intensity) * Math.min(1, dt * 12);
      });
    }
    this.thief.update(p, sim, dt, now, mode);
    this.noise(sim, dt, now, mode);
    sim.guards.forEach((g, i) => {
      const v = this.guards[i];
      v.update(g, sim.beat, now, dt);
      const asleep = g.mode === 'asleep';
      v.fan.mesh.visible = !asleep && mode !== 'title';
      if (!asleep) {
        this.updateFan(v.fan, g, sim.viewRange());
        const c = v.fan.mesh.material.uniforms;
        const hot = Math.min(1, g.eye * 1.4);
        c.uC.value.setHex(g.mode === 'search' ? 0xff9a3a : 0xffdc8a).lerp(this.red || (this.red = new THREE.Color(COLORS.danger)), hot);
        c.uA.value = 0.85 + hot * 0.3;
      }
    });
    const open = sim.stolen.length > 0;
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

  noise(sim, dt, now, mode) {
    const p = sim.player;
    const title = mode === 'title';
    this.ring.visible = mode === 'play' || title;
    if (!this.ring.visible) return;
    const u = this.ring.material.uniforms;
    const r = title ? 1.5 + 0.12 * Math.sin(now * 6.28) : p.noise;
    let soon = 0;
    if (sim.box === 'wind' && mode === 'play') soon = p.noise + (sim.radiusFor(p.gait, true) - p.noise) * Math.min(1, (BOX.wind - boxAt(sim.time - sim.boxFrom).left) * 3);
    const hot = title ? 0 : sim.guards.reduce((a, g) => Math.max(a, g.hears ? 0.55 + 0.45 * Math.min(1, g.ear) : 0), 0);
    u.uR.value = r;
    u.uT.value = now;
    u.uSoon.value = soon;
    u.uHot.value += (hot - u.uHot.value) * Math.min(1, dt * 14);
    u.uDamp.value += ((mode === 'play' && this.level.music && sim.music.loud ? 1 : 0) - u.uDamp.value) * Math.min(1, dt * 10);
    this.ring.position.set(p.x, 0.05, p.z);
    this.ring.scale.setScalar(Math.max(r, soon) + 0.15);
  }

  moveCamera(p, dt, now, mode) {
    const { W, H, start } = this.level;
    const cam = this.camera;
    const aspect = cam.aspect;
    const half = Math.tan((34 * Math.PI) / 360);
    const pos = this.want || (this.want = new THREE.Vector3());
    const at = this.wantAt || (this.wantAt = new THREE.Vector3());
    if (mode === 'title') {
      const wide = Math.min(1.5, 0.5 / aspect);
      pos.set(6.3 + Math.sin(now * 0.3) * 0.3, 1.95, start.z + 5.5 + wide * 1.6);
      at.set(5.5, 0.92, start.z);
    } else if (mode === 'caught' || mode === 'home') {
      const d = mode === 'home' ? 8.6 : 8;
      const lift = mode === 'home' ? -0.25 : 0.2;
      pos.set(p.x + Math.sin(now * 0.4) * 0.5, d * (mode === 'home' ? 0.62 : 1.05), p.z + d * (mode === 'home' ? 1 : 0.8));
      at.set(p.x, -lift + 0.4, p.z);
    } else {
      const width = 11.3 * Math.max(1, aspect / 0.6);
      const dist = width / 2 / (half * Math.min(aspect, 0.8));
      const tilt = 1.08;
      const x = W / 2 + (p.x - W / 2) * 0.12;
      const span = (dist * half * 2) / Math.sin(tilt);
      const short = aspect > 0.5;
      const room = Math.max(this.level.music && short ? 2 : 0, H + 1.2 - span * 0.8) / 2;
      const z = H / 2 + Math.max(-room, Math.min(room, p.z - H / 2)) - (short ? (this.level.music ? 1.5 : 0.95) : 0.35);
      at.set(x, 0, z);
      pos.set(x, Math.sin(tilt) * dist, z + Math.cos(tilt) * dist);
    }
    if (this.mode !== mode && (this.mode === undefined)) {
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
