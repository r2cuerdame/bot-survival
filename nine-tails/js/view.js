import * as T from '../vendor/three.module.min.js';
import * as M from './models.js';
import { D, GIFTS } from './core.js';

const TAU = Math.PI * 2, TN = 9, JN = 10, RN = 7, FIRES = 24, HIST = 18, SPARK = 900, SCRAP = 170;
const lerp = (a, b, k) => a + (b - a) * k;
const C = (c) => new T.Color(c);
const tmp = new T.Matrix4(), quat = new T.Quaternion(), eul = new T.Euler(), va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3();
const HIDE = new T.Matrix4().makeScale(0, 0, 0);

export class View {
  constructor(canvas) {
    this.gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(76, 1, 0.3, 900);
    this.cam.position.set(0, 0, D);
    this.shake = 0; this.kick = 0; this.time = 0; this.speed = 1; this.objs = new Map(); this.pools = {};
    this.dot = M.dot();
    this.world(); this.fox(); this.actors(); this.effects();
    this.night(1, true);
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight, a = w / h;
    this.gl.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.gl.setSize(w, h, false);
    this.tv = Math.max(0.36 / a, 0.62); this.th = this.tv * a;
    this.cam.aspect = a; this.cam.fov = Math.atan(this.tv) * 2 * 180 / Math.PI; this.cam.updateProjectionMatrix();
    const vw = this.th * 2 * 407 * 1.22, ph = Math.max(vw * 1000 / 1024, this.tv * 407 * 1.12 / 0.94);
    this.back.scale.set(ph * 1.024, ph, 1); this.backY = ph * 0.44 - 3; this.back.position.y = this.backY;
    this.w = w; this.h = h;
  }

  world() {
    this.back = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ depthWrite: false, depthTest: false }));
    this.back.position.z = -400; this.back.renderOrder = -10; this.scene.add(this.back);
    this.maps = {};
    this.seaU = { time: { value: 0 }, sea: { value: C('#0d3a63') }, foam: { value: C('#d8f1e4') }, fogColor: M.shared.fog, moon: { value: C('#fff3cf') } };
    const sea = new T.Mesh(new T.PlaneGeometry(700, 420).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      uniforms: this.seaU,
      vertexShader: 'varying vec3 w; varying float z; void main(){ vec4 m=modelMatrix*vec4(position,1.); w=m.xyz; vec4 v=viewMatrix*m; z=-v.z; gl_Position=projectionMatrix*v; }',
      fragmentShader: `uniform float time; uniform vec3 sea,foam,fogColor,moon; varying vec3 w; varying float z;
        float scale(vec2 p, out float id){ float best=9.; id=0.; for(int j=0;j<3;j++){ float r=floor(p.y)-float(j)+1.; float o=mod(r,2.)*.5; float cx=floor(p.x-o+.5)+o; vec2 d=vec2(p.x-cx,(p.y-r)*.95); float l=length(d); if(l<1.02&&d.y>=0.){ best=l; id=fract(sin(r*12.9+cx*78.2)*43758.5); break; } } return best; }
        void main(){
          vec2 p=vec2(w.x*.3, -w.z*.36+time*7.6); p.x+=sin(p.y*.35)*.25;
          float id; float l=scale(p,id); float fade=smoothstep(78.,14.,z); float aa=.02+z*.0024;
          float ln=0.; for(int i=1;i<5;i++){ float R=float(i)*.25; float wd=i==4?.03:.008; ln=max(ln,1.-smoothstep(wd,wd+aa,abs(l-R+.03))); }
          vec3 c=mix(sea*.7,sea*1.35,smoothstep(0.,1.,l)); c=mix(c,sea*1.8,step(.86,id)*.35);
          c=mix(c,foam,ln*fade*.32);
          float gl=exp(-pow((w.x-z*.1)/(2.+z*.085),2.))*(.35+.65*step(.55,fract(p.y*1.3+sin(p.x*3.+time)*.4)));
          c+=moon*gl*.34*smoothstep(8.,60.,z);
          c=mix(c,fogColor,smoothstep(30.,170.,z));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    }));
    sea.position.set(0, -4.6, -190); this.scene.add(sea);
    const rg = M.rockGeo(), n = 12;
    this.rocks = [new T.InstancedMesh(rg, M.paint({ far: 95 }), n), new T.InstancedMesh(rg, M.ink(0.05), n)];
    this.rockAt = Array.from({ length: n }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (8 + (i * 37 % 11)), z: i * 11, s: 0.8 + (i * 13 % 7) * 0.09, r: i * 1.7 }));
    for (const r of this.rocks) { r.frustumCulled = false; this.scene.add(r); }
    this.cloudMat = new T.MeshBasicMaterial({ map: M.cloudMap(), transparent: true, depthWrite: false, opacity: 0.85 });
    this.clouds = Array.from({ length: 10 }, (_, i) => {
      const m = new T.Mesh(new T.PlaneGeometry(9, 4.5), this.cloudMat.clone());
      m.userData = { z: i * 12, k: i }; m.renderOrder = -1; this.placeCloud(m, i); this.scene.add(m); return m;
    });
    const lg = new T.BufferGeometry(), P = new Float32Array(60 * 6);
    this.lineSeed = Array.from({ length: 60 }, (_, i) => [((i * 61) % 97) / 97 * 26 - 13, ((i * 43) % 89) / 89 * 16 - 4, (i * 29) % 80]);
    lg.setAttribute('position', new T.BufferAttribute(P, 3));
    this.streaks = new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#fff', transparent: true, opacity: 0.22, depthWrite: false })); this.streaks.frustumCulled = false; this.scene.add(this.streaks);
  }

  placeCloud(m, i) {
    const s = i % 2 ? 1 : -1, h = (i * 47 % 10) / 10;
    m.position.x = s * (6 + h * 9); m.position.y = i % 3 ? 5.5 + h * 7 : -2.6 + h * 1.4; m.scale.setScalar(0.8 + h * 0.8);
  }

  night(n, now) {
    const N = M.NIGHTS[(n - 1) % 3];
    this.N = N;
    this.maps[N.name] ??= M.backdrop(N);
    this.back.material.map = this.maps[N.name]; this.back.material.needsUpdate = true;
    M.shared.fog.value.set(N.fog); M.shared.rim.value.set(N.rim); M.shared.fire.value.set(N.fire);
    this.seaU.sea.value.set(N.sea); this.seaU.foam.value.set(N.foam); this.seaU.moon.value.set(N.moon);
    for (const c of this.clouds) c.material.color.set(N.cloud);
    this.snow = n % 3 === 0;
    void now;
  }

  fox() {
    this.foxG = new T.Group();
    const g = M.foxGeo();
    this.foxMat = M.paint();
    this.foxG.add(new T.Mesh(g, this.foxMat), new T.Mesh(g, M.ink(0.032)));
    this.foxG.scale.setScalar(0.74);
    this.scene.add(this.foxG);
    const vn = TN * JN * RN, idx = [];
    for (let t = 0; t < TN; t++) for (let j = 0; j < JN - 1; j++) for (let r = 0; r < RN; r++) {
      const a = (t * JN + j) * RN + r, b = (t * JN + j) * RN + (r + 1) % RN;
      idx.push(a, b, a + RN, b, b + RN, a + RN);
    }
    const tg = new T.BufferGeometry();
    for (const [k, s] of [['position', 3], ['normal', 3], ['tint', 3], ['uv', 2]]) tg.setAttribute(k, new T.BufferAttribute(new Float32Array(vn * s), s));
    tg.setIndex(idx);
    this.tailG = tg; this.tailMat = M.paint({ side: T.DoubleSide });
    for (const m of [new T.Mesh(tg, this.tailMat), new T.Mesh(tg, M.ink(0.026))]) { m.frustumCulled = false; this.scene.add(m); }
    const order = [0, 1, -1, 2, -2, 3, -3, 4, -4], fan = [180, 137, 109, 82, 55];
    this.tails = order.map((o) => ({ a: Math.PI / 2 - Math.sign(o) * fan[Math.abs(o) && 5 - Math.abs(o)] * Math.PI / 180 - (o ? 0 : Math.PI), side: o, size: 1, lit: 0, n: Array.from({ length: JN }, () => new T.Vector3(0, -1.4, 0)) }));
    this.tips = this.tails.map((t) => t.n[JN - 1]);
  }

  moveFox(x, y, vx, vy, spin, tails, lit, dt, alive, blink) {
    const G = this.foxG;
    this.bank = lerp(this.bank || 0, -vx * 0.085, 1 - Math.exp(-dt * 12));
    this.pitch = lerp(this.pitch || 0, vy * 0.06, 1 - Math.exp(-dt * 12));
    const bob = Math.sin(this.time * 5) * 0.05;
    G.position.set(x, y + bob, 0);
    G.rotation.set(0.42 + this.pitch, this.bank * 0.35, this.bank + spin);
    G.visible = alive; this.foxMat.uniforms.flash.value = blink;
    G.updateMatrixWorld();
    const pos = this.tailG.attributes.position.array, nor = this.tailG.attributes.normal.array, tin = this.tailG.attributes.tint.array;
    const root = va.set(0, -0.02, 0.5).applyMatrix4(G.matrixWorld).clone(), fire = M.shared.fire.value, whole = this.bank + spin;
    this.tails.forEach((t, i) => {
      t.size = lerp(t.size, alive && i < tails ? 1 : 0, 1 - Math.exp(-dt * 10));
      t.lit = lerp(t.lit, i < lit ? 1 : 0, 1 - Math.exp(-dt * 25));
      const long = (t.side ? 1.22 - Math.abs(Math.abs(t.side) - 2.4) * 0.05 : 0.95) * (1 + t.lit * 0.13);
      for (let j = 0; j < JN; j++) {
        const s = j / (JN - 1), curl = -Math.sign(t.side) * 0.62 * s * s, a = t.a + whole - curl + Math.sin(this.time * 4.2 - s * 3 + i * 1.3) * 0.13 * s;
        vb.set(root.x + Math.cos(a) * long * s, root.y + Math.sin(a) * long * s * 0.98, root.z + 0.1 + s * (0.5 - s * 0.35) + Math.abs(t.side) * 0.012);
        if (!j) t.n[j].copy(root); else t.n[j].lerp(vb, 1 - Math.exp(-dt * (34 - s * 21)));
      }
      for (let j = 0; j < JN; j++) {
        const s = j / (JN - 1), p = t.size < 0.03 ? root : t.n[j], q = t.n[Math.min(JN - 1, j + 1)], o = t.n[Math.max(0, j - 1)];
        vb.subVectors(q, o).normalize(); vc.set(0, 0, 1).cross(vb).normalize();
        const up = va.crossVectors(vb, vc), R = (0.03 + 0.135 * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.8)), 0.9)) * t.size * (1 + t.lit * 0.18) * (j === JN - 1 ? 0 : 1);
        const k = Math.max(0, (s - 0.58) / 0.42), glow = t.lit * Math.min(1, 0.1 + s * 1.15);
        for (let r = 0; r < RN; r++) {
          const v = ((i * JN + j) * RN + r) * 3, a = r / RN * TAU, c = Math.cos(a), d = Math.sin(a);
          const nx = vc.x * c + up.x * d, ny = vc.y * c + up.y * d, nz = vc.z * c + up.z * d;
          pos[v] = p.x + nx * R; pos[v + 1] = p.y + ny * R; pos[v + 2] = p.z + nz * R * 0.8;
          nor[v] = nx; nor[v + 1] = ny; nor[v + 2] = nz;
          tin[v] = lerp(lerp(1, 0.87, k), fire.r * 1.15, glow); tin[v + 1] = lerp(lerp(0.93, 0.13, k), fire.g * 1.15, glow); tin[v + 2] = lerp(lerp(0.82, 0.08, k), fire.b * 1.15, glow);
        }
      }
    });
    for (const k of ['position', 'normal', 'tint']) this.tailG.attributes[k].needsUpdate = true;
  }

  actors() {
    const ink = M.ink(0.05), kg = M.merge([[new T.PlaneGeometry(2.2, 2.75, 1, 1), '#ffffff']]), kt = M.merge([[new T.PlaneGeometry(0.16, 2.6), '#ff4a34', M.mat([-0.7, -2.6, 0])], [new T.PlaneGeometry(0.16, 3.2), '#ffcb3d', M.mat([0, -2.9, 0])], [new T.PlaneGeometry(0.16, 2.6), '#2f7bff', M.mat([0.7, -2.6, 0])]]);
    const kiteTex = M.kiteMap(), maskTex = M.maskMap(), geo = { lantern: M.lanternGeo(), mask: M.maskGeo(), trim: M.maskTrim(), imp: M.impGeo(), body: M.bodyGeo(), head: M.headGeo(), gate: M.gateGeo() };
    const glow = (c, s) => { const m = new T.Sprite(new T.SpriteMaterial({ map: this.dot, color: c, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.55 })); m.scale.setScalar(s); return m; };
    this.signs = {};
    this.make = {
      lantern: () => { const g = new T.Group(), m = M.paint({ glow: 0.55 }); g.add(new T.Mesh(geo.lantern, m), new T.Mesh(geo.lantern, ink), glow('#ff7a3a', 4.4)); g.userData = { mats: [m], s: 1.62 }; return g; },
      kite: () => { const g = new T.Group(), m = M.paint({ map: kiteTex, side: T.DoubleSide, glow: 0.35 }), q = M.paint({ side: T.DoubleSide, glow: 0.4 }); g.add(new T.Mesh(kg, m), new T.Mesh(kt, q)); g.userData = { mats: [m, q], s: 1.42 }; return g; },
      mask: () => { const g = new T.Group(), m = M.paint({ map: maskTex, glow: 0.4 }), q = M.paint(); g.add(new T.Mesh(geo.mask, m), new T.Mesh(geo.trim, q), new T.Mesh(geo.trim, ink), glow('#ff3a20', 7)); g.userData = { mats: [m, q], s: 1.32 }; return g; },
      imp: () => { const g = new T.Group(), m = M.paint({ glow: 0.25 }); g.add(new T.Mesh(geo.imp, m), new T.Mesh(geo.imp, ink), glow('#4a7dff', 5)); g.userData = { mats: [m], s: 1.75 }; return g; },
      body: () => { const g = new T.Group(), m = M.paint({ glow: 0.15 }); g.add(new T.Mesh(geo.body, m), new T.Mesh(geo.body, ink)); g.userData = { mats: [m], s: 1 }; return g; },
      head: () => { const g = new T.Group(), m = M.paint({ glow: 0.15 }); g.add(new T.Mesh(geo.head, m), new T.Mesh(geo.head, ink), glow('#ffdd66', 6)); g.userData = { mats: [m], s: 1.45 }; return g; },
      gate: () => { const g = new T.Group(), m = M.paint({ glow: 0.3 }); g.add(new T.Mesh(geo.gate, m), new T.Mesh(geo.gate, ink)); const s = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false })); s.scale.set(2.5, 1.5, 1); s.position.y = 1.05; s.renderOrder = 6; g.add(s); g.userData = { mats: [m], s: 1, sign: s }; return g; },
    };
    for (const [k, n] of [['lantern', 14], ['kite', 8], ['mask', 3], ['imp', 6], ['body', 12], ['head', 1], ['gate', 4]]) { this.pools[k] = []; for (let i = 0; i < n; i++) { const o = this.make[k](); o.visible = false; this.scene.add(o); this.pools[k].push(o); } }
  }

  take(id, kind) {
    let o = this.objs.get(id);
    if (!o) {
      o = this.pools[kind].pop();
      if (!o) { o = this.make[kind](); this.scene.add(o); }
      o.userData.kind = kind; o.visible = true; o.rotation.set(0, 0, 0); this.objs.set(id, o);
    }
    o.userData.seen = this.frame;
    return o;
  }

  effects() {
    const plane = new T.PlaneGeometry(1, 1), inst = (n, map, more = {}) => { const m = new T.InstancedMesh(plane, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: false, ...more }), n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; for (let i = 0; i < n; i++) { m.setMatrixAt(i, HIDE); m.setColorAt(i, C('#fff')); } this.scene.add(m); return m; };
    const lockT = M.art(128, 128, (c) => { c.translate(64, 64); c.strokeStyle = '#fff'; c.lineWidth = 6; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.arc(0, 0, 50, 0.22, 1.35); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(62, 0); c.lineTo(40, -9); c.lineTo(40, 9); c.fill(); } });
    const ringT = M.art(128, 128, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 9; c.beginPath(); c.arc(64, 64, 55, 0, 7); c.stroke(); }), waveT = M.art(512, 512, (c) => { const g = c.createRadialGradient(256, 256, 170, 256, 256, 254); g.addColorStop(0, '#ffffff00'); g.addColorStop(0.7, '#ffffff30'); g.addColorStop(0.93, '#ffffffd0'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 512, 512); });
    this.lockM = inst(12, lockT); this.lockM.renderOrder = 8;
    this.markM = inst(48, ringT); this.markM.renderOrder = 7;
    this.waveM = inst(5, waveT, { blending: T.AdditiveBlending }); this.waves = [];
    this.shotM = new T.InstancedMesh(new T.IcosahedronGeometry(0.25, 3), new T.MeshBasicMaterial({ color: '#fff' }), 64); this.shotM.frustumCulled = false; this.scene.add(this.shotM);
    this.shotO = new T.InstancedMesh(new T.IcosahedronGeometry(0.38, 3), new T.MeshBasicMaterial({ color: '#ff2f6d', side: T.BackSide }), 64); this.shotO.frustumCulled = false; this.scene.add(this.shotO);
    this.sightU = { n: { value: 0 }, cap: { value: 9 }, fire: M.shared.fire, pop: { value: 0 }, time: M.shared.time, on: { value: 0 } };
    this.sight = new T.Mesh(plane, new T.ShaderMaterial({ uniforms: this.sightU, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 p; void main(){ p=position.xy*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float n,cap,pop,time,on; uniform vec3 fire; varying vec2 p; void main(){ float r=length(p), a=atan(p.x,p.y)/6.28318+.5; float k=a*9.; float seg=smoothstep(.5,.4,abs(fract(k)-.5)); float id=floor(k); float lit=step(id+.5,n), has=step(id+.5,cap);
        float band=smoothstep(.03,.0,abs(r-.78)-(.035+lit*.05)); float c=band*seg*has; float dt=smoothstep(.075,.045,r)+smoothstep(.02,.0,abs(r-.2)-.008)*.7;
        float full=step(cap-.5,n); vec3 col=mix(vec3(1.),fire,lit); col=mix(col,vec3(1.,.86,.3),full*(.6+.4*sin(time*22.)));
        float halo=exp(-pow((r-.78)*7.,2.))*(.12+full*.4)*(.3+on); float al=max(max(c*(.38+.62*lit),dt*.9),halo); if(al<.01) discard; gl_FragColor=vec4(col,al);
        #include <colorspace_fragment>
      }` }));
    this.sight.renderOrder = 9; this.scene.add(this.sight);
    const fg = new T.BufferGeometry(), idx = [];
    for (let f = 0; f < FIRES; f++) for (let h = 0; h < HIST - 1; h++) { const a = (f * HIST + h) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    fg.setAttribute('position', new T.BufferAttribute(new Float32Array(FIRES * HIST * 6), 3)); fg.setAttribute('edge', new T.BufferAttribute(new Float32Array(FIRES * HIST * 4), 2)); fg.setIndex(idx);
    const e = fg.attributes.edge.array; for (let f = 0; f < FIRES; f++) for (let h = 0; h < HIST; h++) e.set([1 - h / (HIST - 1), -1, 1 - h / (HIST - 1), 1], (f * HIST + h) * 4);
    this.trailG = fg;
    const tm = new T.Mesh(fg, new T.ShaderMaterial({ uniforms: { fire: M.shared.fire }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'attribute vec2 edge; varying vec2 e; void main(){ e=edge; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 fire; varying vec2 e; void main(){ float c=1.-abs(e.y); float a=c*e.x; gl_FragColor=vec4(mix(fire,vec3(1.),smoothstep(.45,.95,c)*e.x*.7),1.)*a*1.25;
      #include <colorspace_fragment>
    }` }));
    tm.frustumCulled = false; this.scene.add(tm); this.trails = [];
    const sg = new T.BufferGeometry();
    this.sp = { p: new Float32Array(SPARK * 3), v: new Float32Array(SPARK * 3), c: new Float32Array(SPARK * 3), s: new Float32Array(SPARK), l: new Float32Array(SPARK), m: new Float32Array(SPARK), b: new Float32Array(SPARK), i: 0 };
    sg.setAttribute('position', new T.BufferAttribute(this.sp.p, 3)); sg.setAttribute('color', new T.BufferAttribute(this.sp.c, 3)); sg.setAttribute('size', new T.BufferAttribute(this.sp.s, 1));
    this.sparkU = { map: { value: this.dot }, k: { value: 1 } };
    this.sparks = new T.Points(sg, new T.ShaderMaterial({ uniforms: this.sparkU, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec3 color; attribute float size; varying vec3 c; uniform float k; void main(){ c=color; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=min(size*k/-m.z,210.); gl_Position=projectionMatrix*m; }', fragmentShader: `uniform sampler2D map; varying vec3 c; void main(){ float a=texture2D(map,gl_PointCoord).a; gl_FragColor=vec4(c+a*a*.5,1.)*a;
      #include <colorspace_fragment>
    }` }));
    this.sparks.frustumCulled = false; this.scene.add(this.sparks);
    this.scraps = new T.InstancedMesh(M.merge([[new T.PlaneGeometry(0.42, 0.3), '#ffffff']]), new T.MeshBasicMaterial({ side: T.DoubleSide }), SCRAP);
    this.scraps.frustumCulled = false; this.sc = Array.from({ length: SCRAP }, () => ({ l: 0 })); this.sci = 0;
    for (let i = 0; i < SCRAP; i++) { this.scraps.setMatrixAt(i, HIDE); this.scraps.setColorAt(i, C('#fff')); }
    this.scene.add(this.scraps);
  }

  spark(x, y, z, vx, vy, vz, c, size, life, drag = 2) {
    const s = this.sp, i = s.i = (s.i + 1) % SPARK;
    s.p.set([x, y, z], i * 3); s.v.set([vx, vy, vz], i * 3); s.c.set([c.r, c.g, c.b], i * 3); s.s[i] = size; s.m[i] = size; s.l[i] = life; s.b[i] = drag;
    s.life ??= new Float32Array(SPARK); s.life[i] = life;
  }

  boom(x, y, z, kind, big) {
    const f = M.shared.fire.value, warm = C(kind === 'imp' ? '#5a8bff' : '#ff8a3a'), n = big ? 26 : 13;
    this.spark(x, y, z, 0, 0, 0, f, big ? 8 : 6, 0.12, 0); this.spark(x, y, z, 0, 0, 0, warm, big ? 7 : 5, 0.3, 0);
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, b = Math.random() * 2 - 1, v = (4 + Math.random() * 9) * (big ? 1.4 : 1), q = Math.sqrt(1 - b * b); this.spark(x, y, z, Math.cos(a) * q * v, Math.sin(a) * q * v, b * v + 5, i % 3 ? f : warm, 0.8 + Math.random(), 0.35 + Math.random() * 0.4); }
    const K = { lantern: ['#ff4a34', '#2f7bff', '#ffd65a'], kite: ['#fbf3df', '#d8342a', '#13294f', '#ffcb3d'], mask: ['#b8281f', '#ffe9b0', '#1d8a6b'], imp: ['#3f6cff', '#ffe9b0'], head: ['#35c7a3', '#ffd98a'], body: ['#35c7a3', '#ffd98a'] }[kind];
    for (let i = 0; i < (big ? 18 : 10); i++) { const s = this.sc[this.sci = (this.sci + 1) % SCRAP]; Object.assign(s, { x, y, z, vx: (Math.random() - 0.5) * 13, vy: Math.random() * 9 - 2, vz: Math.random() * 14 + 6, a: Math.random() * 6, w: (Math.random() - 0.5) * 18, l: 0.9 + Math.random() * 0.5, k: 1 + Math.random() }); this.scraps.setColorAt(this.sci, C(K[i % K.length])); }
    this.scraps.instanceColor.needsUpdate = true;
  }

  ring(x, y, z, size, long, c) { this.waves.unshift({ x, y, z, size, long, t: 0, c: C(c) }); this.waves.length = Math.min(5, this.waves.length); }

  warm() {
    for (const [k, [name]] of Object.entries(GIFTS)) this.signs[k] ??= M.art(320, 192, (c) => {
      c.fillStyle = '#0a1330'; c.beginPath(); c.roundRect(6, 6, 308, 180, 18); c.fill(); c.fillStyle = k === 'greed' ? '#ff6a4a' : '#ffd23f'; c.beginPath(); c.roundRect(16, 16, 288, 160, 12); c.fill();
      c.strokeStyle = '#c3221a'; c.lineWidth = 6; c.strokeRect(28, 28, 264, 136); c.fillStyle = k === 'greed' ? '#fff6da' : '#a5160f'; c.font = '104px Hans'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, 160, 102);
    });
    for (const t of Object.values(this.signs)) this.gl.initTexture(t);
    for (const N of M.NIGHTS) this.gl.initTexture(this.maps[N.name] ??= M.backdrop(N));
    const all = Object.values(this.pools).flat();
    for (const o of all) { o.visible = true; o.position.set(0, 0, -300); o.scale.setScalar(0.01); if (o.userData.sign) o.userData.sign.material.map = this.signs.heal; }
    this.gl.render(this.scene, this.cam);
    for (const o of all) o.visible = false;
  }

  event(e) {
    const z = -(e.z || 0);
    if (e.type === 'burn') { this.boom(e.x, e.y, z, e.kind, false); for (let i = 0; i < 8; i++) this.spark(e.fx + (e.x - e.fx) * i / 8, e.fy + (e.y - e.fy) * i / 8, -(e.fz + (e.z - e.fz) * i / 8), 0, 0, 3, C('#ff8a3a'), 1.6, 0.25); }
    if (e.type === 'hit') { this.boom(e.x, e.y, z, e.kind, e.nine || e.kind === 'mask'); if (e.dead || e.last) this.shake = Math.max(this.shake, e.nine ? 0.26 : 0.05 + e.n * 0.012); if (e.last && e.n >= 5) this.ring(e.x, e.y, z, e.nine ? 34 : 15, 0.45, e.nine ? '#ffe28a' : this.N.fire); }
    if (e.type === 'volley') { this.kick = 0.3 + e.n * 0.08; for (let i = 0; i < e.n; i++) { const p = this.tips[i]; for (let j = 0; j < 4; j++) this.spark(p.x, p.y, p.z, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, -Math.random() * 8, M.shared.fire.value, 0.5, 0.3); } }
    if (e.type === 'burst') { this.ring(this.foxG.position.x, this.foxG.position.y, -1, 26, 0.6, this.N.fire); this.ring(this.foxG.position.x, this.foxG.position.y, -1, 17, 0.8, '#ffe28a'); this.shake = 0.2; }
    if (e.type === 'gem') for (let i = 0; i < 5; i++) this.spark(e.x, e.y, z, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, 4, C('#ffe28a'), 1.1, 0.5);
    if (e.type === 'hurt') { this.shake = 0.5; for (let i = 0; i < 26; i++) this.spark(this.foxG.position.x, this.foxG.position.y, 0, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 6, C(i % 2 ? '#ff3a5d' : '#fff'), 0.7, 0.6); }
    if (e.type === 'graze') for (let i = 0; i < 6; i++) this.spark(e.x, e.y, 0, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 4, C('#ffd0e4'), 0.35, 0.3);
    if (e.type === 'gift' || e.type === 'tail') { this.ring(this.foxG.position.x, this.foxG.position.y, -0.5, 6, 0.4, '#ffe28a'); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; this.spark(this.foxG.position.x, this.foxG.position.y, 0, Math.cos(a) * 5, Math.sin(a) * 5, 0, C('#ffe28a'), 0.6, 0.5); } }
    if (e.type === 'fell') { this.shake = 0.7; this.ring(0, 2, -25, 70, 1.1, '#ffe28a'); }
    if (e.type === 'rush') this.shake = 0.3;
  }

  draw(g, dt, scene) {
    this.frame = (this.frame || 0) + 1; this.time += dt; M.shared.time.value = this.time;
    const slow = g.slow > 0 ? 0.35 : 1, run = dt * this.speed * slow;
    this.seaU.time.value += run * 1.05;
    this.back.position.x = -g.x * 7; this.back.position.y = this.backY - g.y * 1.6;
    this.rockAt.forEach((r, i) => { r.z -= run * 22; if (r.z < -10) { r.z += 132; r.x = (Math.random() < 0.5 ? -1 : 1) * (7.5 + Math.random() * 12); r.s = 0.75 + Math.random() * 0.6; } tmp.compose(va.set(r.x, -4.9, -r.z), quat.setFromEuler(eul.set(0, r.r, 0)), vb.setScalar(r.s)); for (const m of this.rocks) m.setMatrixAt(i, tmp); });
    for (const m of this.rocks) m.instanceMatrix.needsUpdate = true;
    for (const c of this.clouds) { const u = c.userData; u.z -= run * 20; if (u.z < -6) { u.z += 120; this.placeCloud(c, u.k += 7); } c.position.z = -u.z; c.material.opacity = Math.min(1, (120 - u.z) / 30) * Math.min(1, Math.max(0, (u.z + 2) / 12)) * 0.8; }
    const L = this.streaks.geometry.attributes.position;
    this.lineSeed.forEach((s, i) => { s[2] -= run * (this.snow ? 26 : 60); if (this.snow) s[1] -= run * 1.5; if (s[2] < -6) { s[2] += 80; if (s[1] < -4) s[1] += 14; } L.array.set([s[0], s[1], -s[2], s[0], s[1], -s[2] - (this.snow ? 0.25 : 2.2)], i * 6); }); L.needsUpdate = true;
    this.streaks.material.opacity = this.snow ? 0.9 : 0.2;
    const spin = g.roll > 0 ? (1 - g.roll / 0.42) : 0, dir = this.bank > 0 ? 1 : -1;
    this.moveFox(g.x, g.y, g.vx, g.vy, spin ? (1 - (1 - spin) ** 2) * TAU * dir : 0, g.tails, g.locks.length, dt, scene !== 'over', g.safe > 0.4 && scene === 'play' ? (Math.sin(this.time * 40) > 0 ? 0.75 : 0) : 0);
    for (const e of g.enemies) {
      const o = this.take(e.id, e.kind), u = o.userData, big = 1 + e.flash * 0.25;
      o.position.set(e.x, e.y, -e.z); o.scale.setScalar(u.s * big * Math.min(1, 0.2 + e.t * 4));
      if (e.kind === 'lantern') o.rotation.set(Math.sin(e.t * 3) * 0.12, e.t * 1.6, Math.sin(e.t * 2.6 + e.id) * 0.22);
      if (e.kind === 'kite') o.rotation.set(0.15 + Math.sin(e.t * 3) * 0.18, Math.sin(e.t * 2.1 + e.id) * 0.45, Math.sin(e.t * 2.7 + e.id) * 0.3);
      if (e.kind === 'mask') o.rotation.set(Math.sin(e.t * 2) * 0.1, (g.x - e.x) * 0.045, Math.sin(e.t * 3) * 0.12);
      if (e.kind === 'imp') o.rotation.set(0, (g.x - e.x) * 0.03, Math.sin(e.t * (e.told ? 40 : 5)) * 0.2);
      for (const m of u.mats) m.uniforms.flash.value = Math.max(e.flash * 0.9, e.told && e.t - e.rush < 0.6 ? 0.35 + 0.35 * Math.sin(e.t * 50) : 0);
    }
    if (g.boss) for (const p of g.boss.parts) {
      const o = this.take(p.id, p.kind), u = o.userData, q = g.boss.parts[Math.max(0, p.i - 1)], n = g.boss.parts[Math.min(12, p.i + 1)];
      o.position.set(p.x, p.y, -p.z); o.scale.setScalar((p.i ? p.r * 0.94 : u.s * 1.28) * (1 + p.flash * 0.12));
      if (p.i) { va.set(q.x - n.x, q.y - n.y, n.z - q.z); if (va.lengthSq() > 0.001) { va.normalize().add(o.position); o.up.set(0, 1, 0.01); o.lookAt(va); } } else { va.set(g.x * 0.7 + p.x * 0.3, g.y * 0.7 + p.y * 0.3, -p.z + 22); o.lookAt(va); o.rotation.z += Math.sin(this.time * 2) * 0.14; }
      for (const m of u.mats) m.uniforms.flash.value = Math.max(p.flash * 0.8, g.boss.end > 0 ? 0.4 + 0.4 * Math.sin(this.time * 40) : 0, !p.i && g.boss.mode === 'warn' ? 0.3 + 0.3 * Math.sin(this.time * 30) : 0);
      if (g.boss.end > 0 && Math.random() < dt * 2.4) this.boom(p.x, p.y, -p.z, 'body', true);
    }
    for (const q of g.gates) { const o = this.take(q.id, 'gate'), near = Math.max(1, (q.z + 7) * 0.05); o.position.set(q.x, q.y + 0.9, -q.z); o.scale.setScalar(0.74); const s = o.userData.sign; s.material.map = this.signs[q.gift]; s.scale.set(2.5 * near, 1.5 * near, 1); s.visible = !q.shut; s.material.opacity = Math.min(1, (q.z + 2) / 5); o.position.x = q.x * (1 + Math.max(0, near - 1) * 0.9); }
    for (const [id, o] of this.objs) if (o.userData.seen !== this.frame) { o.visible = false; this.pools[o.userData.kind].push(o); this.objs.delete(id); }
    let n = 0, m = 0;
    for (const s of g.shots) {
      if (n < 64) { const w = 1 + Math.sin(this.time * 30 + s.id) * 0.12; tmp.makeScale(w, w, w).setPosition(s.x, s.y, -s.z); this.shotM.setMatrixAt(n, tmp); this.shotO.setMatrixAt(n++, tmp); }
      if (s.z > 2 && Math.random() < dt * 34) this.spark(s.x, s.y, -s.z, 0, 0, -3, C('#ff2f6d'), 2.1, 0.22, 0);
      const left = s.long - s.t;
      if (left > 0 && left < 1 && m < 48) { const k = 0.8 + left * 0.95; tmp.makeScale(k, k, 1).setPosition(s.tx, s.ty, 0); this.markM.setMatrixAt(m, tmp); this.markM.setColorAt(m++, vaColor.setRGB(1, 0.18 + left * 0.4, 0.4).multiplyScalar(1)); }
    }
    this.shotM.count = this.shotO.count = n; this.shotM.instanceMatrix.needsUpdate = this.shotO.instanceMatrix.needsUpdate = true;
    this.markM.count = m; this.markM.instanceMatrix.needsUpdate = true; this.markM.instanceColor.needsUpdate = true;
    g.locks.forEach((l, i) => { l.age = (l.age || 0) + dt; const s = Math.min((l.e.z + 7) * 0.13, l.e.r * 2.5 + l.nth % 3 * 0.35) * (1 + 1.6 * Math.max(0, 1 - l.age * 7)); tmp.compose(va.set(l.e.x, l.e.y, -l.e.z), quat.setFromEuler(eul.set(0, 0, this.time * 2.4 + i)), vb.setScalar(s)); this.lockM.setMatrixAt(i, tmp); this.lockM.setColorAt(i, g.locks.length >= g.cap ? GOLD : PALE); });
    this.lockM.count = g.locks.length; this.lockM.instanceMatrix.needsUpdate = true; this.lockM.instanceColor.needsUpdate = true;
    this.waves.forEach((w, i) => { w.t += dt; const q = Math.min(1, w.t / w.long), s = w.size * (1 - (1 - q) ** 3); tmp.makeScale(s, s, 1).setPosition(w.x, w.y, w.z); this.waveM.setMatrixAt(i, tmp); this.waveM.setColorAt(i, vaColor.copy(w.c).multiplyScalar((1 - q) * 0.75)); });
    this.waveM.count = this.waves.length; this.waveM.instanceMatrix.needsUpdate = true; this.waveM.instanceColor.needsUpdate = true;
    this.sightU.pop.value = Math.max(0, this.sightU.pop.value - dt * 7); this.sightU.n.value = g.locks.length; this.sightU.cap.value = g.cap; this.sightU.on.value = lerp(this.sightU.on.value, g.held ? 1 : 0, 0.3);
    this.sight.visible = scene === 'play'; const sz = 3.1 * (1 + this.sightU.pop.value * 0.22) * (g.held ? 1 : 0.8); this.sight.position.set(g.u * 17, g.v * 17, -10); this.sight.scale.setScalar(sz); this.sight.rotation.z = this.time * 0.25;
    this.flame(g, dt); this.dust(dt * slow);
    this.shake = Math.max(0, this.shake - dt * (0.7 + this.shake)); this.kick = lerp(this.kick, 0, 1 - Math.exp(-dt * 9));
    const q = this.shake;
    this.cam.position.set((Math.random() - 0.5) * q, (Math.random() - 0.5) * q, D + this.kick * 0.5);
    this.cam.rotation.z = -this.bank * 0.09;
    this.sparkU.k.value = this.gl.domElement.height / this.tv / 2;
    this.gl.render(this.scene, this.cam);
  }

  flame(g, dt) {
    const live = new Set();
    for (const f of g.fires) if (f.on) {
      live.add(f.id);
      let t = this.trails.find((q) => q.id === f.id);
      if (!t) { if (this.trails.length >= FIRES) this.trails.shift(); const tip = this.tips[f.k % 9]; this.trails.push(t = { id: f.id, h: [], fade: 1, tip: tip.clone() }); }
      const w = Math.max(0, 1 - f.t / f.long * 3);
      t.h.unshift(new T.Vector3(f.x + (t.tip.x - f.ox) * w, f.y + (t.tip.y - f.oy) * w, -f.z)); if (t.h.length > HIST) t.h.pop();
      if (Math.random() < dt * 26) this.spark(t.h[0].x, t.h[0].y, t.h[0].z, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 0, M.shared.fire.value, 0.85, 0.32);
    }
    this.trails = this.trails.filter((t) => { if (!live.has(t.id)) { t.fade -= dt * 5; if (t.h.length > 2) t.h.pop(); } return t.fade > 0; });
    const P = this.trailG.attributes.position.array; P.fill(0);
    this.trails.forEach((t, i) => {
      for (let h = 0; h < HIST; h++) {
        const p = t.h[Math.min(h, t.h.length - 1)], q = t.h[Math.min(h + 1, t.h.length - 1)], o = t.h[Math.max(0, Math.min(h, t.h.length - 1) - 1)];
        va.subVectors(q, o); vb.subVectors(p, this.cam.position); vc.crossVectors(va, vb);
        const W = h < t.h.length ? 0.3 * (1 - h / HIST) * t.fade * (1 + -p.z * 0.022) : 0; vc.normalize().multiplyScalar(W || 0);
        P.set([p.x - vc.x, p.y - vc.y, p.z - vc.z, p.x + vc.x, p.y + vc.y, p.z + vc.z], (i * HIST + h) * 6);
      }
    });
    this.trailG.attributes.position.needsUpdate = true;
  }

  dust(dt) {
    const s = this.sp;
    for (let i = 0; i < SPARK; i++) {
      if (s.l[i] <= 0) { s.s[i] = 0; continue; }
      s.l[i] -= dt; const j = i * 3, k = Math.exp(-s.b[i] * dt), q = Math.max(0, s.l[i] / s.life[i]);
      s.p[j] += s.v[j] * dt; s.p[j + 1] += s.v[j + 1] * dt; s.p[j + 2] += s.v[j + 2] * dt; s.v[j] *= k; s.v[j + 1] *= k; s.v[j + 2] *= k; s.s[i] = s.m[i] * q;
    }
    for (const k of ['position', 'color', 'size']) this.sparks.geometry.attributes[k].needsUpdate = true;
    this.sc.forEach((c, i) => {
      if (c.l <= 0) { if (!c.off) { this.scraps.setMatrixAt(i, HIDE); c.off = true; } return; }
      c.off = false; c.l -= dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.vx *= 1 - dt * 1.6; c.vy = c.vy * (1 - dt * 1.6) - dt * 9; c.a += c.w * dt;
      tmp.compose(va.set(c.x, c.y, c.z), quat.setFromEuler(eul.set(c.a, c.a * 0.7, c.a * 0.4)), vb.setScalar(c.k * Math.min(1, c.l * 3))); this.scraps.setMatrixAt(i, tmp);
    });
    this.scraps.instanceMatrix.needsUpdate = true;
  }

  spot(x, y, z) { va.set(x, y, -z).project(this.cam); return [(va.x + 1) / 2 * this.w, (1 - va.y) / 2 * this.h]; }
}
const vaColor = new T.Color(), GOLD = new T.Color('#ffc21f'), PALE = new T.Color('#fff3d0');
