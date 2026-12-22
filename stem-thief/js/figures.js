import * as THREE from '../vendor/three.module.min.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const BRASS = () => std(0xdda044, { roughness: 0.28, metalness: 0.78, emissive: 0x3a2206 });

function mesh(geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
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

export function makeOrgan(color, glowSprite) {
  const group = new THREE.Group();
  const glowMat = std(color, { emissive: color, emissiveIntensity: 1 });
  const wood = std(0x54263a, { roughness: 0.5 });
  const brass = BRASS();
  group.add(mesh(new THREE.BoxGeometry(1.7, 0.34, 0.8), wood, 0, 0.17, 0));
  group.add(mesh(new THREE.BoxGeometry(1.76, 0.06, 0.86), brass, 0, 0.36, 0));
  const caps = [];
  for (let i = 0; i < 9; i += 1) {
    const h = 0.45 + 0.55 * Math.sin(((i + 1) / 10) * Math.PI);
    const x = (i - 4) * 0.18;
    const cap = mesh(new THREE.SphereGeometry(0.085, 12, 8), glowMat, x, 0.42 + h, -0.12);
    group.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, h, 12), brass, x, 0.38 + h / 2, -0.12), cap);
    caps.push({ cap, y: 0.42 + h, i });
  }
  const halo = glowSprite(color, 3, 0.4);
  halo.position.set(0, 1, 0.3);
  group.add(halo);
  return {
    group,
    update(beat, loud) {
      const hit = loud ? (1 - (beat % 1)) ** 3 : 0;
      glowMat.emissiveIntensity = loud ? 0.6 + 1.6 * hit : 0.05;
      halo.material.opacity = loud ? 0.3 + hit * 0.4 : 0;
      for (const c of caps) c.cap.position.y = c.y + (loud ? 0.18 * Math.max(0, Math.sin((beat * 2 - c.i * 0.45) * Math.PI)) : 0);
    },
  };
}

const ITEMS = {
  clock(g, color) {
    const wood = std(0x9a4a2a, { roughness: 0.4, emissive: 0x2a1006 });
    const brass = BRASS();
    g.add(mesh(new THREE.BoxGeometry(0.5, 0.42, 0.24), wood, 0, 0.27, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.24, 24, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI), wood, 0, 0.48, 0));
    g.add(mesh(new THREE.BoxGeometry(0.62, 0.07, 0.32), brass, 0, 0.04, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 24).rotateX(Math.PI / 2), std(0xfff0cf, { emissive: color, emissiveIntensity: 0.35 }), 0, 0.46, 0.13));
    const hands = [0.15, 0.1].map((l) => {
      const h = mesh(new THREE.BoxGeometry(0.03, l, 0.015).translate(0, l / 2, 0), std(0x1c1020), 0, 0.46, 0.155);
      g.add(h);
      return h;
    });
    const bells = [-1, 1].map((s) => {
      const b = mesh(new THREE.SphereGeometry(0.1, 14, 8, 0, 6.3, 0, 1.6), brass, s * 0.15, 0.7, 0);
      b.rotation.z = -s * 0.4;
      g.add(b);
      return b;
    });
    return (now) => {
      const tick = Math.floor(now);
      const f = Math.min(1, (now % 1) * 8);
      hands[0].rotation.z = -(tick + f) * 0.52;
      hands[1].rotation.z = -now * 0.05 - 1;
      g.rotation.z = (tick % 2 ? 1 : -1) * 0.09 * (2 * f - 1);
      for (const b of bells) b.scale.setScalar(1 + 0.12 * (1 - f));
    };
  },
  glasses(g, color) {
    const brass = BRASS();
    g.add(mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.05, 28), brass, 0, 0.05, 0));
    const pts = [[0.1, 0], [0.1, 0.02], [0.018, 0.04], [0.018, 0.2], [0.09, 0.27], [0.12, 0.36], [0.1, 0.46]].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(pts, 18);
    const glass = std(0xc8fbff, { roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.72, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.45 });
    const wine = std(0xff5a7a, { emissive: 0x9a1230, emissiveIntensity: 0.8 });
    const cups = [[-0.17, 0.08], [0.17, 0.08], [0, -0.17]].map(([x, z], i) => {
      const c = new THREE.Group();
      c.position.set(x, 0.07, z);
      c.add(mesh(geo, glass), mesh(new THREE.CylinderGeometry(0.105, 0.085, 0.07, 16), i === 1 ? std(0xffd56a, { emissive: 0x8a5a10 }) : wine, 0, 0.31, 0, false));
      g.add(c);
      return c;
    });
    return (now, shake) => cups.forEach((c, i) => {
      c.rotation.z = Math.sin(now * 23 + i * 2) * 0.16 * shake;
      c.rotation.x = Math.sin(now * 19 + i * 3) * 0.12 * shake;
    });
  },
  cage(g, color) {
    const brass = BRASS();
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.08, 24), brass, 0, 0.05, 0));
    const wire = new THREE.TorusGeometry(0.28, 0.014, 6, 28, Math.PI);
    for (let i = 0; i < 5; i += 1) {
      const w = mesh(wire, brass, 0, 0.36, 0);
      w.rotation.y = (i / 5) * Math.PI;
      g.add(w);
    }
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 5), brass, Math.cos(a) * 0.28, 0.22, Math.sin(a) * 0.28));
    }
    g.add(mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 16), brass, 0, 0.71, 0));
    const bird = new THREE.Group();
    const feather = std(color, { emissive: color, emissiveIntensity: 0.55 });
    const beak = mesh(new THREE.ConeGeometry(0.04, 0.1, 8).rotateX(Math.PI / 2), std(0xff8a2a, { emissive: 0x6a2a00 }), 0, 0.16, 0.13);
    const wings = [-1, 1].map((s) => {
      const w = mesh(new THREE.SphereGeometry(0.075, 10, 8), feather, s * 0.11, 0.05, -0.02);
      w.scale.set(0.45, 1, 1.3);
      return w;
    });
    bird.add(mesh(new THREE.SphereGeometry(0.12, 14, 10), feather, 0, 0.05, 0), mesh(new THREE.SphereGeometry(0.085, 14, 10), feather, 0, 0.17, 0.04), beak, ...wings);
    for (const s of [-1, 1]) bird.add(mesh(new THREE.SphereGeometry(0.018, 6, 6), std(0x140c26), s * 0.05, 0.19, 0.11));
    bird.position.y = 0.2;
    g.add(bird);
    return (now, shake) => {
      const hop = Math.max(0, Math.sin(now * 5)) ** 6 + shake * Math.abs(Math.sin(now * 17));
      bird.position.y = 0.2 + hop * 0.08;
      bird.rotation.y = Math.sin(now * 1.7) * 0.7;
      wings.forEach((w, i) => {
        w.rotation.z = (i ? 1 : -1) * hop * 0.9;
      });
      beak.scale.y = 1 + hop * 0.8;
    };
  },
  musicbox(g, color) {
    const wood = std(0x7a1f4a, { roughness: 0.4, emissive: 0x2a0818 });
    const brass = BRASS();
    g.add(mesh(new THREE.BoxGeometry(0.56, 0.26, 0.42), wood, 0, 0.17, 0));
    g.add(mesh(new THREE.BoxGeometry(0.6, 0.05, 0.46), brass, 0, 0.31, 0));
    const lid = mesh(new THREE.BoxGeometry(0.56, 0.05, 0.42).translate(0, 0, 0.21), wood, 0, 0.33, -0.23);
    lid.rotation.x = -1.95;
    g.add(lid);
    const dancer = new THREE.Group();
    const pink = std(0xffd0e0, { emissive: color, emissiveIntensity: 0.6 });
    dancer.add(mesh(new THREE.ConeGeometry(0.15, 0.09, 18), pink, 0, 0.13, 0), mesh(new THREE.CapsuleGeometry(0.035, 0.1, 4, 10), pink, 0, 0.21, 0), mesh(new THREE.SphereGeometry(0.05, 12, 8), std(0xfff1dc, { emissive: 0x5a4a30 }), 0, 0.33, 0), mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 6), brass, 0, 0.05, 0));
    dancer.position.y = 0.33;
    const crank = new THREE.Group();
    crank.position.set(0.32, 0.18, 0);
    crank.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 6).rotateZ(Math.PI / 2), brass, 0, 0, 0), mesh(new THREE.BoxGeometry(0.03, 0.16, 0.03), brass, 0.06, 0.07, 0), mesh(new THREE.SphereGeometry(0.04, 10, 8), std(0xfff1dc), 0.09, 0.15, 0));
    g.add(dancer, crank);
    return (now, shake, phase) => {
      const speed = phase === 'ring' ? 7 : phase === 'wind' ? 0 : 1.2;
      dancer.rotation.y += speed * 0.016;
      crank.rotation.x += (phase === 'wind' ? -16 : phase === 'ring' ? 6 : 0.6) * 0.016;
      dancer.position.y = 0.33 + (phase === 'ring' ? Math.abs(Math.sin(now * 7)) * 0.07 : 0);
      g.rotation.z = phase === 'wind' ? Math.sin(now * 45) * 0.06 : 0;
    };
  },
};

export function makeItem(kind, color) {
  const group = new THREE.Group();
  return { group, update: ITEMS[kind](group, color) };
}

export function makeStand(kind, color, glowSprite) {
  const group = new THREE.Group();
  const brass = BRASS();
  group.add(mesh(new THREE.BoxGeometry(0.86, 0.14, 0.86), std(0x2d1a45), 0, 0.07, 0));
  group.add(mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.42, 20), std(0x7a2a50, { roughness: 0.5 }), 0, 0.34, 0));
  group.add(mesh(new THREE.CylinderGeometry(0.43, 0.4, 0.07, 24), brass, 0, 0.58, 0));
  const item = makeItem(kind, color);
  item.group.scale.setScalar(1.25);
  item.group.position.y = 0.61;
  const cone = lightCone(color);
  cone.position.y = 2;
  const halo = glowSprite(color, 2.1, 0.5);
  halo.position.y = 1;
  group.add(item.group, cone, halo);
  let alive = 1;
  return {
    group,
    update(on, dt, now, pull) {
      alive += ((on ? 1 : 0) - alive) * Math.min(1, dt * 5);
      item.group.visible = on;
      item.group.position.y = 0.61 + pull * 0.25;
      item.group.position.x = Math.sin(now * 55) * 0.03 * pull;
      item.update(now, pull, 'rest');
      cone.material.uniforms.uA.value = alive * (0.24 + 0.05 * Math.sin(now * 2.4) + pull * 0.35);
      halo.material.opacity = alive * (0.4 + 0.12 * Math.sin(now * 2.4) + pull * 0.3);
    },
  };
}

function drape(from, span) {
  const n = 40;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= n; i += 1) {
    const a = from + (i / n) * span;
    const r = 0.47 + Math.sin(a * 15) * 0.03;
    for (const y of [0.02, 1.05]) pos.push(Math.sin(a) * r * (y > 1 ? 0.97 : 1.03), y, Math.cos(a) * r * (y > 1 ? 0.97 : 1.03));
    if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function makeHide(glowSprite) {
  const group = new THREE.Group();
  const red = std(0xb3243f, { roughness: 0.85, side: THREE.DoubleSide, emissive: 0x3a0814 });
  const brass = BRASS();
  const back = mesh(drape(0.95, Math.PI * 2 - 1.9), red);
  const front = mesh(drape(-0.95, 1.9), red);
  const rail = mesh(new THREE.TorusGeometry(0.47, 0.035, 10, 36).rotateX(Math.PI / 2), brass, 0, 1.07, 0);
  const mat = mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.02, 28), std(0x3f6bb0, { emissive: 0x1a3a78, emissiveIntensity: 0.9 }), 0, 0.012, 0, false);
  const halo = glowSprite(0x6fa8ff, 1.5, 0.35);
  halo.position.y = 0.25;
  group.add(back, front, rail, mat, halo);
  let shut = 0;
  return {
    group,
    update(inside, dt, now) {
      shut += ((inside ? 1 : 0) - shut) * Math.min(1, dt * 11);
      front.rotation.y = (1 - shut) * 2.4;
      front.scale.setScalar(0.94 + shut * 0.07);
      halo.material.opacity = (1 - shut) * (0.32 + 0.1 * Math.sin(now * 2));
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

export function makeThief(colors, glowSprite) {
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
  const loot = {};
  const seats = { clock: [-0.17, 0.3, -0.02], glasses: [0.17, 0.3, -0.02], cage: [-0.05, 0.42, -0.22], musicbox: [0.13, 0.2, -0.3] };
  for (const s of Object.keys(seats)) {
    const it = makeItem(s, colors[s]);
    it.group.scale.setScalar(0.62);
    it.group.position.set(...seats[s]);
    it.group.visible = false;
    bag.add(it.group);
    loot[s] = it;
  }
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
      const quick = p.gait === 'fast' ? 1 : 0.45;
      lean += ((go ? 1 : 0) - lean) * Math.min(1, dt * 14);
      const w = p.walk * 5.2;
      const beatBob = Math.abs(Math.sin(sim.beat * Math.PI)) * (home ? 0.14 : 0.025);
      rig.position.y = lean * Math.abs(Math.sin(w)) * 0.09 * quick + beatBob;
      rig.rotation.x = lean * (p.gait === 'fast' ? 0.2 : 0.05);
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
      const held = title ? Object.keys(loot) : sim.stolen;
      const n = held.length;
      sack.scale.setScalar(0.85 + n * 0.16);
      knot.position.y = 0.15 + n * 0.03;
      knot.visible = !n;
      const shake = !go ? (title ? 0.3 : 0.05) : p.gait === 'fast' ? 1 : 0.35;
      for (const s of Object.keys(loot)) {
        loot[s].group.visible = held.includes(s);
        if (loot[s].group.visible) loot[s].update(now, shake, title ? 'rest' : sim.box);
      }
      bag.rotation.z = Math.sin(w) * 0.12 * lean;
      const low = p.hidden && mode === 'play' ? 0.86 : 1;
      rig.scale.multiplyScalar(low);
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
  const c = new THREE.Color();
  let perk = 0;
  return {
    group,
    update(g, beat, now, dt) {
      group.position.set(g.x, 0, g.z);
      rig.rotation.y = g.angle;
      const asleep = g.mode === 'asleep';
      const alert = g.mode === 'search' || g.ear > 0.3;
      arm.rotation.z = asleep ? 0.5 : alert ? Math.sin(beat * Math.PI * 2) * 0.55 : Math.sin(beat * Math.PI) * 0.42;
      perk += ((alert ? 1 : 0) - perk) * Math.min(1, dt * 12);
      ears.forEach((e, i) => e.scale.setScalar(1 + perk * 0.65 + (i ? 1 : -1) * perk * 0.1 * Math.sin(now * 30)));
      c.copy(calm).lerp(warn, g.mode === 'search' ? 1 : Math.min(1, g.ear)).lerp(red, Math.min(1, g.eye * 1.3));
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
