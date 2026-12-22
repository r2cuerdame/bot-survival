import * as THREE from '../vendor/three.module.min.js';
import { TREASURE } from './stages.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const BRASS = () => std(0xdda044, { roughness: 0.28, metalness: 0.78, emissive: 0x3a2206 });

function mesh(geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

function core(color, glowSprite) {
  const g = new THREE.Group();
  const gem = mesh(new THREE.OctahedronGeometry(0.2, 0), std(color, { emissive: color, emissiveIntensity: 1.6, roughness: 0.2 }));
  const halo = glowSprite(color, 1.7, 0.8);
  g.add(gem, halo);
  return { g, gem, halo };
}

function lightCone(color) {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 1.05, 3.2, 28, 1, true),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uC: { value: new THREE.Color(color) }, uA: { value: 0.2 } },
      vertexShader: 'varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying float vY; uniform vec3 uC; uniform float uA; void main(){ gl_FragColor = vec4(uC * uA * vY * vY, 1.0); }',
    }),
  );
  m.position.y = 1.7;
  return m;
}

export function makeMachine(kind, color, glowSprite, gem = true) {
  const group = new THREE.Group();
  const glowMat = std(color, { emissive: color, emissiveIntensity: 1 });
  const wood = std(0x54263a, { roughness: 0.5 });
  const brass = BRASS();
  const moving = [];
  let top = 1.55;
  if (kind === 'drums') {
    group.add(mesh(new THREE.CylinderGeometry(0.56, 0.44, 0.62, 28), std(0xa8432f, { roughness: 0.35, metalness: 0.4 }), 0, 0.42, 0));
    group.add(mesh(new THREE.TorusGeometry(0.56, 0.045, 10, 36).rotateX(Math.PI / 2), brass, 0, 0.73, 0));
    group.add(mesh(new THREE.TorusGeometry(0.46, 0.04, 10, 36).rotateX(Math.PI / 2), brass, 0, 0.14, 0));
    const skin = mesh(new THREE.CylinderGeometry(0.53, 0.53, 0.03, 28), std(0xffe6c2, { emissive: color, emissiveIntensity: 0.4 }), 0, 0.75, 0);
    group.add(skin);
    moving.push({ skin });
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.52, 1.15, -0.3);
      const rod = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8).rotateX(Math.PI / 2), brass, 0, 0, 0.3);
      const head = mesh(new THREE.SphereGeometry(0.11, 14, 10), std(0xf3d9b0), 0, 0, 0.6);
      arm.add(rod, head);
      arm.rotation.y = -s * 0.5;
      group.add(arm, mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.15, 8), brass, s * 0.52, 0.58, -0.3));
      moving.push({ arm, s });
    }
    top = 1.75;
  } else if (kind === 'bass') {
    group.add(mesh(new THREE.BoxGeometry(0.86, 0.42, 0.86), wood, 0, 0.21, 0));
    group.add(mesh(new THREE.BoxGeometry(0.92, 0.06, 0.92), brass, 0, 0.43, 0));
    const disc = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 28), std(0x100b1c, { roughness: 0.25 }), 0, 0.49, 0);
    const tag = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 18), glowMat, 0, 0.5, 0);
    group.add(disc, tag);
    const pts = [];
    for (let i = 0; i <= 14; i += 1) {
      const t = i / 14;
      pts.push(new THREE.Vector2(0.05 + 0.5 * t ** 2.6, t * 0.95));
    }
    const horn = mesh(new THREE.LatheGeometry(pts, 32), std(0xe0a349, { roughness: 0.25, metalness: 0.7, side: THREE.DoubleSide, emissive: 0x51172c }), -0.22, 0.75, -0.15);
    horn.rotation.set(0.75, 0, -0.85);
    const mouth = glowSprite(color, 1.1, 0.7);
    mouth.position.set(0.4, 1.35, 0.35);
    group.add(horn, mouth, mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 8), brass, -0.24, 0.62, -0.18));
    moving.push({ horn, mouth, disc });
    top = 1.95;
  } else {
    group.add(mesh(new THREE.BoxGeometry(1.7, 0.34, 0.8), wood, 0, 0.17, 0));
    group.add(mesh(new THREE.BoxGeometry(1.76, 0.06, 0.86), brass, 0, 0.36, 0));
    for (let i = 0; i < 9; i += 1) {
      const h = 0.45 + 0.55 * Math.sin(((i + 1) / 10) * Math.PI);
      const x = (i - 4) * 0.18;
      const pipe = mesh(new THREE.CylinderGeometry(0.07, 0.07, h, 12), brass, x, 0.38 + h / 2, -0.12);
      const cap = mesh(new THREE.SphereGeometry(0.075, 12, 8), glowMat, x, 0.42 + h, -0.12);
      group.add(pipe, cap);
      moving.push({ cap, y: 0.42 + h, i });
    }
    top = 1.95;
  }
  const c = core(color, glowSprite);
  c.g.position.y = top;
  const cone = lightCone(color);
  c.g.visible = gem;
  group.add(c.g, cone);
  let alive = 1;
  return {
    group,
    top,
    core: c,
    update(beat, on, loud, dt, now, pull, rest = 0) {
      alive += ((on ? 1 : rest) - alive) * Math.min(1, dt * 5);
      const f = beat % 1;
      const hit = on && loud ? (1 - f) ** 3 : 0;
      c.gem.rotation.y = now * 1.6;
      c.g.position.y = top + Math.sin(now * 2) * 0.05 - pull * 0.35;
      c.g.position.x = pull ? Math.sin(now * 55) * 0.03 * pull : 0;
      c.g.scale.setScalar(1 + hit * 0.25 + pull * 0.3);
      cone.material.uniforms.uA.value = alive * (0.13 + 0.12 * hit + pull * 0.35);
      glowMat.emissiveIntensity = alive * (0.5 + 1.6 * hit);
      for (const m of moving) {
        if (m.arm) {
          const phase = (beat * 0.5 + (m.s > 0 ? 0.5 : 0)) % 1;
          m.arm.rotation.x = on && loud ? 0.5 - Math.min(1, Math.abs(phase - 0.0) * 3) * 0.95 : -0.35;
        }
        if (m.skin) m.skin.material.emissiveIntensity = alive * (0.2 + hit * 1.2);
        if (m.horn) {
          m.horn.scale.setScalar(1 + hit * 0.22);
          m.horn.rotation.x = 0.75 + (1 - alive) * 0.5 - (on ? 0.1 * Math.sin(beat * Math.PI) : 0);
          m.mouth.material.opacity = alive * (0.25 + hit * 0.7);
          m.disc.visible = on || rest > 0;
          if (on && loud) m.disc.rotation.y -= dt * 5;
        }
        if (m.cap) m.cap.position.y = m.y + (on && loud ? 0.16 * Math.max(0, Math.sin((beat * 2 - m.i * 0.45) * Math.PI)) : 0);
      }
    },
  };
}

function shape(kind, tint) {
  const g = new THREE.Group();
  const gold = std(0xf2b73a, { roughness: 0.22, metalness: 0.75, emissive: 0x6a3f06 });
  const jewel = std(tint, { emissive: tint, emissiveIntensity: 0.9, roughness: 0.15 });
  if (kind === 'ruby') {
    const top = mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.16, 8), jewel, 0, 0.44, 0);
    const low = mesh(new THREE.ConeGeometry(0.34, 0.36, 8).rotateX(Math.PI), jewel, 0, 0.18, 0);
    g.add(top, low);
  } else if (kind === 'painting') {
    g.add(mesh(new THREE.BoxGeometry(0.82, 0.94, 0.09), gold, 0, 0.5, 0));
    g.add(mesh(new THREE.BoxGeometry(0.64, 0.76, 0.1), std(0x2f6f63, { emissive: 0x14403a }), 0, 0.5, 0.01));
    g.add(mesh(new THREE.CircleGeometry(0.17, 20), std(0xffe2bd, { emissive: 0x6a5030 }), 0, 0.58, 0.07));
    g.add(mesh(new THREE.CircleGeometry(0.26, 20, 0, Math.PI), std(tint, { emissive: tint, emissiveIntensity: 0.4 }), 0, 0.15, 0.068));
  } else if (kind === 'vase') {
    const pts = [[0.14, 0], [0.2, 0.05], [0.34, 0.3], [0.32, 0.5], [0.13, 0.68], [0.12, 0.78], [0.22, 0.88]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(mesh(new THREE.LatheGeometry(pts, 24), std(0xe8f0ff, { roughness: 0.2, side: THREE.DoubleSide, emissive: 0x2a3560 })));
    for (const y of [0.24, 0.46]) g.add(mesh(new THREE.TorusGeometry(0.325, 0.035, 8, 28).rotateX(Math.PI / 2), std(tint, { emissive: tint, emissiveIntensity: 0.5 }), 0, y, 0));
  } else if (kind === 'statue') {
    const body = mesh(new THREE.SphereGeometry(0.34, 20, 16), gold, 0, 0.34, 0);
    body.scale.set(1, 1.05, 0.9);
    const head = mesh(new THREE.SphereGeometry(0.27, 20, 16), gold, 0, 0.84, 0.04);
    g.add(body, head);
    for (const x of [-1, 1]) {
      g.add(mesh(new THREE.ConeGeometry(0.09, 0.2, 8), gold, x * 0.16, 1.1, 0.03));
      g.add(mesh(new THREE.SphereGeometry(0.04, 8, 8), std(0x2a1030), x * 0.1, 0.88, 0.29));
      g.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), gold, x * 0.17, 0.08, 0.26));
    }
    const paw = mesh(new THREE.CapsuleGeometry(0.08, 0.26, 4, 10), gold, 0.36, 0.76, 0.1);
    paw.name = 'paw';
    g.add(paw, mesh(new THREE.TorusGeometry(0.2, 0.04, 8, 20).rotateX(Math.PI / 2), std(0xc9304a, { emissive: 0x5a0a18 }), 0, 0.62, 0.02));
  } else {
    g.add(mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.2, 24, 1, true), std(0xf2b73a, { roughness: 0.22, metalness: 0.75, emissive: 0x6a3f06, side: THREE.DoubleSide }), 0, 0.14, 0));
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      g.add(mesh(new THREE.ConeGeometry(0.1, 0.3, 6), gold, Math.sin(a) * 0.33, 0.38, Math.cos(a) * 0.33));
      g.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), std(0xff4d86, { emissive: 0xff4d86, emissiveIntensity: 0.9 }), Math.sin(a) * 0.35, 0.56, Math.cos(a) * 0.35));
    }
  }
  return g;
}

export function makeTreasure(kind, tint, glowSprite, main) {
  const group = new THREE.Group();
  const velvet = std(main ? 0x8a1f3c : 0x3d2a6a, { emissive: main ? 0x2c0612 : 0x140c2a });
  group.add(mesh(new THREE.BoxGeometry(0.88, 0.5, 0.88), std(0x54263a, { roughness: 0.5 }), 0, 0.25, 0));
  group.add(mesh(new THREE.BoxGeometry(0.96, 0.07, 0.96), BRASS(), 0, 0.53, 0));
  group.add(mesh(new THREE.BoxGeometry(0.74, 0.1, 0.74), velvet, 0, 0.6, 0));
  const thing = shape(kind, tint);
  thing.scale.setScalar(main ? 1.12 : 0.9);
  const halo = glowSprite(tint, main ? 2.5 : 1.5, main ? 0.6 : 0.4);
  halo.position.y = 1.1;
  const cone = lightCone(tint);
  cone.visible = main;
  group.add(thing, halo, cone);
  const paw = thing.getObjectByName('paw');
  return {
    group,
    top: 1.2,
    update(taken, dt, now, pull) {
      thing.visible = !taken;
      halo.visible = !taken;
      cone.visible = main && !taken;
      thing.position.set(pull ? Math.sin(now * 55) * 0.03 * pull : 0, 0.66 + pull * 0.4 + (kind === 'painting' ? 0 : 0.03 * Math.sin(now * 2.2)), 0);
      thing.rotation.y = kind === 'painting' || kind === 'statue' ? 0.12 * Math.sin(now * 1.3) : now * 0.8;
      if (paw) paw.rotation.x = -0.5 + 0.5 * Math.sin(now * 5);
      halo.material.opacity = (main ? 0.45 : 0.28) + 0.14 * Math.sin(now * 3) + pull * 0.3;
      cone.material.uniforms.uA.value = 0.2 + pull * 0.3;
    },
  };
}

function stripes(a, b, n) {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < n; i += 1) {
    g.fillStyle = i % 2 ? a : b;
    g.fillRect(0, (i * 128) / n, 8, 128 / n + 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeThief(glowSprite) {
  const group = new THREE.Group();
  const rig = new THREE.Group();
  group.add(rig);
  const fur = std(0x9a90b4, { emissive: 0x1c1830 });
  const dark = std(0x1c1630, { emissive: 0x0a0818 });
  const cream = std(0xfff1dc, { emissive: 0x4a4030 });
  const body = mesh(new THREE.CapsuleGeometry(0.2, 0.2, 6, 16), new THREE.MeshStandardMaterial({ map: stripes('#f6ead6', '#2a2350', 9), roughness: 0.75, emissive: 0x221c38 }), 0, 0.36, 0);
  const head = new THREE.Group();
  head.position.set(0, 0.72, 0.03);
  const skull = mesh(new THREE.SphereGeometry(0.25, 22, 16), fur);
  skull.scale.set(1.12, 0.95, 1);
  const mask = mesh(new THREE.SphereGeometry(0.253, 22, 10, 0, Math.PI * 2, 1.18, 0.62), dark);
  mask.scale.set(1.13, 0.96, 1.02);
  const snout = mesh(new THREE.SphereGeometry(0.1, 14, 10), cream, 0, -0.07, 0.22);
  const nose = mesh(new THREE.SphereGeometry(0.035, 10, 8), dark, 0, -0.03, 0.31);
  head.add(skull, mask, snout, nose);
  const eyes = [];
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.1, 0.17, 12), fur, s * 0.17, 0.24, -0.02);
    ear.rotation.z = -s * 0.35;
    const eye = mesh(new THREE.SphereGeometry(0.055, 12, 10), std(0xffffff, { emissive: 0xfff2c0, emissiveIntensity: 0.9 }), s * 0.105, 0.035, 0.215);
    const pupil = mesh(new THREE.SphereGeometry(0.026, 8, 8), dark, s * 0.1, 0.035, 0.262);
    const phone = mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 16).rotateZ(Math.PI / 2), std(0xd8344f, { emissive: 0x4a0c18, roughness: 0.35 }), s * 0.29, 0, 0);
    head.add(ear, eye, pupil, phone);
    eyes.push(eye, pupil);
  }
  const band = mesh(new THREE.TorusGeometry(0.285, 0.025, 8, 24, Math.PI), std(0xd8344f, { emissive: 0x4a0c18 }), 0, 0, 0);
  head.add(band);
  const tail = new THREE.Group();
  tail.position.set(0, 0.28, -0.18);
  const rings = [];
  for (let i = 0; i < 6; i += 1) {
    const r = mesh(new THREE.SphereGeometry(0.085 + 0.022 * Math.sin((i / 5) * Math.PI), 12, 10), i % 2 ? dark : fur);
    tail.add(r);
    rings.push(r);
  }
  const feet = [-1, 1].map((s) => mesh(new THREE.SphereGeometry(0.085, 12, 8), dark, s * 0.11, 0.07, 0));
  const arms = [-1, 1].map((s) => mesh(new THREE.SphereGeometry(0.07, 12, 8), fur, s * 0.24, 0.38, 0.08));
  const bag = new THREE.Group();
  bag.position.set(0.04, 0.5, -0.25);
  const sack = mesh(new THREE.SphereGeometry(0.17, 16, 12), std(0x8b5a34, { roughness: 0.9, emissive: 0x22140a }));
  const knot = mesh(new THREE.ConeGeometry(0.07, 0.13, 10), std(0xb07a45), 0, 0.18, 0);
  bag.add(sack, knot);
  const loot = [0, 1, 2].map(() => {
    const o = glowSprite(0xffffff, 0.62, 0.95);
    o.visible = false;
    bag.add(o);
    return o;
  });
  rig.add(body, head, tail, bag, ...feet, ...arms);
  const lamp = new THREE.PointLight(0xffe2b0, 1.1, 2.6, 1.6);
  lamp.position.set(0, 1.5, 0.5);
  group.add(lamp);
  let blink = 2;
  let lean = 0;
  return {
    group,
    update(p, sim, dt, now, mode) {
      group.position.set(p.x, 0, p.z);
      const title = mode === 'title';
      lamp.intensity = title ? 17 : mode === 'home' ? 6 : 1.1;
      lamp.distance = title || mode === 'home' ? 5 : 2.6;
      lamp.position.set(title ? 0.9 : 0, 1.5, title || mode === 'home' ? 1.6 : 0.5);
      const home = mode === 'home';
      const caught = mode === 'caught';
      const angle = title ? 0.3 + Math.sin(now * 0.8) * 0.3 : home || caught ? 0 : p.angle;
      let d = Math.atan2(Math.sin(angle - rig.rotation.y), Math.cos(angle - rig.rotation.y));
      rig.rotation.y += d * Math.min(1, dt * (caught || home ? 7 : 20));
      const go = mode === 'play' && p.moving;
      lean += ((go ? 1 : 0) - lean) * Math.min(1, dt * 14);
      const w = p.walk * 5.2;
      const beatBob = Math.abs(Math.sin(sim.beat * Math.PI)) * (home ? 0.14 : 0.025);
      rig.position.y = lean * Math.abs(Math.sin(w)) * 0.09 + beatBob;
      rig.rotation.x = lean * 0.16;
      rig.scale.set(1.18 + lean * 0.03 * Math.sin(w * 2), 1.18 - (go ? 0 : 0.03 * Math.sin(now * 3)), 1.18);
      feet.forEach((f, i) => {
        const a = Math.sin(w + i * Math.PI) * lean;
        f.position.z = a * 0.16;
        f.position.y = 0.07 + Math.max(0, Math.cos(w + i * Math.PI)) * 0.08 * lean;
      });
      arms.forEach((a, i) => {
        const s = i ? 1 : -1;
        const up = caught ? 0.62 : home ? 0.42 + 0.2 * Math.abs(Math.sin(sim.beat * Math.PI + i)) : 0;
        a.position.set(s * (0.24 + (up ? 0.06 : 0)), 0.38 + up, 0.08 + Math.sin(w + (1 - i) * Math.PI) * 0.12 * lean);
      });
      head.rotation.z = Math.sin(sim.beat * Math.PI) * (home ? 0.18 : 0.05);
      head.rotation.x = go ? -0.12 : 0;
      rings.forEach((r, i) => {
        const t = i / 5;
        r.position.set(Math.sin(now * 3 + t * 2.4) * 0.12 * t + Math.sin(w) * 0.1 * t * lean, 0.03 + t * t * 0.3, -t * 0.42);
      });
      blink -= dt;
      if (blink < -0.1) blink = 1.5 + Math.random() * 3;
      const wide = caught ? 1.5 : 1;
      eyes.forEach((e, i) => e.scale.set(i % 2 ? 1 : wide, blink < 0 && !caught ? 0.1 : i % 2 ? 1 : wide, i % 2 ? 2.4 * (wide - 1) + 1 : wide));
      const got = sim.items.filter((i) => i.taken);
      const heavy = Math.min(6, sim.weight);
      sack.scale.setScalar(0.85 + heavy * 0.13);
      knot.position.y = 0.15 + heavy * 0.022;
      bag.position.y = 0.5 - heavy * 0.012;
      if (!home && !title) rig.rotation.x += heavy * 0.022;
      loot.forEach((o, i) => {
        o.visible = i < got.length;
        if (!o.visible) return;
        const a = now * 1.8 + (i * 6.283) / got.length;
        o.material.color.setHex(TREASURE[got[i].kind].tint);
        o.position.set(Math.cos(a) * 0.19, 0.12 + Math.sin(a * 1.3) * 0.08, Math.sin(a) * 0.12 - 0.04);
      });
    },
  };
}

export function makeGuard(glowSprite) {
  const group = new THREE.Group();
  const rig = new THREE.Group();
  group.add(rig);
  const walnut = std(0xb8602f, { roughness: 0.42, emissive: 0x3a160a });
  const brass = BRASS();
  const body = mesh(new THREE.CylinderGeometry(0.15, 0.36, 0.95, 4, 1).rotateY(Math.PI / 4), walnut, 0, 0.6, 0);
  const foot = mesh(new THREE.BoxGeometry(0.62, 0.1, 0.62), brass, 0, 0.13, 0);
  const top = mesh(new THREE.BoxGeometry(0.28, 0.07, 0.28), brass, 0, 1.1, 0);
  const face = mesh(new THREE.PlaneGeometry(0.26, 0.6), std(0xffe9c4, { emissive: 0x7a5a2a, emissiveIntensity: 0.7 }), 0, 0.56, 0.225, false);
  face.rotation.x = -0.158;
  const arm = new THREE.Group();
  arm.position.set(0, 0.26, 0.3);
  arm.rotation.x = -0.12;
  const rod = mesh(new THREE.BoxGeometry(0.022, 0.78, 0.02), brass, 0, 0.39, 0);
  const weight = mesh(new THREE.BoxGeometry(0.1, 0.11, 0.05), std(0xc9304a, { emissive: 0x4a0a14 }), 0, 0.5, 0.01);
  arm.add(rod, weight);
  const eyeMat = std(0xfff0c0, { emissive: 0xffd77a, emissiveIntensity: 2 });
  const eye = mesh(new THREE.SphereGeometry(0.17, 18, 14), eyeMat, 0, 1.24, 0.09);
  const brim = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 20), std(0x3a2466), 0, 1.36, -0.05);
  const hat = mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.15, 20), std(0x4a2f80), 0, 1.44, -0.06);
  const halo = glowSprite(0xffd77a, 0.95, 0.75);
  halo.position.set(0, 1.24, 0.12);
  const ears = [-1, 1].map((s) => {
    const e = mesh(new THREE.ConeGeometry(0.11, 0.22, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0xdda044, metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide, emissive: 0x3a2206 }), s * 0.23, 1.2, 0);
    e.rotation.z = s * 1.57;
    return e;
  });
  const wheels = [];
  for (const [x, z] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.2], [0.24, 0.2]]) {
    const w = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 14).rotateZ(Math.PI / 2), std(0x1a1028), x, 0.085, z);
    rig.add(w);
    wheels.push(w);
  }
  rig.add(body, foot, top, face, arm, eye, brim, hat, halo, ...ears);
  rig.scale.setScalar(1.08);
  const calm = new THREE.Color(0xffd77a);
  const warn = new THREE.Color(0xff8a2a);
  const red = new THREE.Color(0xff2a20);
  const tune = new THREE.Color(0x4fe3dc);
  const c = new THREE.Color();
  let perk = 0;
  return {
    group,
    update(g, beat, now, dt) {
      group.position.set(g.x, 0, g.z);
      rig.rotation.y = g.angle;
      const asleep = g.mode === 'asleep';
      const alert = g.mode === 'search' || g.mode === 'shut' || g.ear > 0.4;
      arm.rotation.z = asleep ? 0.5 : alert ? Math.sin(beat * Math.PI * 2) * 0.55 : Math.sin(beat * Math.PI) * 0.42;
      perk += ((alert ? 1 : 0) - perk) * Math.min(1, dt * 12);
      ears.forEach((e, i) => e.scale.setScalar(1 + perk * 0.65 + (i ? 1 : -1) * perk * 0.1 * Math.sin(now * 30)));
      c.copy(g.mode === 'shut' ? tune : calm).lerp(warn, g.mode === 'search' ? 1 : Math.min(1, g.ear)).lerp(red, Math.min(1, g.eye * 1.3));
      eyeMat.emissive.copy(c);
      eyeMat.emissiveIntensity = asleep ? 0.05 : 2;
      halo.material.color.copy(c);
      halo.visible = !asleep;
      halo.scale.setScalar(0.95 + g.eye * 0.8);
      rig.rotation.z = asleep ? 0.06 * Math.sin(now * 1.4) : Math.sin(beat * Math.PI) * 0.035;
      rig.rotation.x = asleep ? 0.14 : 0;
      rig.position.y = Math.abs(Math.sin(beat * Math.PI)) * 0.03 + (g.wait > 0 && alert ? Math.max(0, Math.sin(g.wait * 8)) * 0.1 : 0);
      for (const w of wheels) w.rotation.x = now * 4;
    },
  };
}
