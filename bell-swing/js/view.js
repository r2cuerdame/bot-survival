import * as T from '../vendor/three.module.min.js';
import { foes, bosses, heroGeo, bellGeo, linkGeo, props, chips, streets } from './models.js';
import { W, TOP, BOT, STRONG, GREAT, THROW, TAU, reach, runway } from './core.js';

const GOLD = new T.Color('#ffc93c'), HOT = new T.Color('#ff5a1f'), PALE = new T.Color('#fff3c9'), V = new T.Vector3(), V2 = new T.Vector3(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), S = new T.Vector3(), M = new T.Matrix4(), UP = new T.Vector3(0, 1, 0), E = new T.Euler(), C = new T.Color();
const SKY = [{ sky: '#1a1645', hemi: '#c4ceff', low: '#6a5fc0', sun: '#ffdcae', snow: '#a9b2f0', road: 0 }, { sky: '#0d1a44', hemi: '#b4d2ff', low: '#4a66c0', sun: '#ffe6c4', snow: '#8fb2ea', road: 1 }, { sky: '#150d3c', hemi: '#dcc4ff', low: '#5a48b8', sun: '#ffd0a0', snow: '#8c86dd', road: 2 }];
const hide = new T.Matrix4().makeScale(0, 0, 0);

export class View {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(30, 1, 1, 80);
    this.time = 0; this.shake = 0; this.punch = 0; this.kick = new T.Vector3(); this.day = 0; this.tilt = 0.98;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
    this.hemi = new T.HemisphereLight('#c9d4ff', '#7a6fc0', 2.1); this.scene.add(this.hemi);
    const sun = this.sun = new T.DirectionalLight('#ffe2bd', 2.3); sun.position.set(-6, 13, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 10, bottom: -10, near: 1, far: 34 }); sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.03; this.scene.add(sun);
    const g = new T.DataTexture(new Uint8Array([110, 175, 255]), 3, 1, T.RedFormat); g.minFilter = g.magFilter = T.NearestFilter; g.needsUpdate = true;
    this.toon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: g });
    this.toonFlash = this.toon.clone(); this.toonBell = this.toon.clone();
    const ink = (w) => { const m = new T.MeshBasicMaterial({ color: '#0f0a22', side: T.BackSide }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${w.toFixed(3)};`); }; m.customProgramCacheKey = () => 'ink' + w; return m; };
    this.ink = ink(0.035); this.inkBig = ink(0.055);
    this.makeGround(); this.makeStreets(); this.makeActors(); this.makeFx();
    this.resize();
  }

  makeGround() {
    this.rt = new T.WebGLRenderTarget(384, 576, { depthBuffer: false, generateMipmaps: false });
    this.stScene = new T.Scene(); this.stCam = new T.OrthographicCamera(-W - 1.5, W + 1.5, -TOP + 1.5, -BOT - 4, -1, 1);
    this.stGeo = new T.PlaneGeometry(1, 1);
    const st = (blend) => new T.ShaderMaterial({ transparent: true, depthTest: false, blending: T.CustomBlending, blendEquation: blend ? T.ReverseSubtractEquation : T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
      vertexShader: 'attribute vec4 ink; varying vec2 u; varying vec4 k; void main(){ u=uv*2.-1.; k=ink; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 u; varying vec4 k; void main(){ float d=length(u); float a=atan(u.y,u.x); float f=fract(k.w)*6.28; float e=k.w>0.? .66+.13*sin(a*3.+f*5.)+.1*sin(a*5.-f*7.)+.07*sin(a*8.+f*11.) : 1.; float s=k.w>0.? smoothstep(e,e-.1,d) : smoothstep(1.,.25,d); gl_FragColor=vec4(k.rgb*s,0.); }' });
    this.stamps = new T.InstancedMesh(this.stGeo, st(false), 64); this.stamps.frustumCulled = false;
    this.stInk = new T.InstancedBufferAttribute(new Float32Array(64 * 4), 4); this.stGeo.setAttribute('ink', this.stInk); this.stScene.add(this.stamps);
    this.fadeScene = new T.Scene(); this.fadeScene.add(new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShaderMaterial({ depthTest: false, transparent: true, blending: T.CustomBlending, blendEquation: T.ReverseSubtractEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(.008,.005,.03,0.); }' })));
    this.stN = 0; this.fadeT = 0; this.wipe = true;
    const m = this.snowMat = new T.MeshLambertMaterial({ color: '#e9edff' });
    this.uni = { marks: { value: this.rt.texture }, road: { value: 0 }, bellAt: { value: new T.Vector3(0, 0, 0) }, lamps: { value: Array.from({ length: 6 }, () => new T.Vector3()) }, day: { value: 0 } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 wP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwP = vec2(position.x, -position.y);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 wP; uniform sampler2D marks; uniform float road, day; uniform vec3 bellAt; uniform vec3 lamps[6];
        float hs(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
        float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y); }`)
        .replace('#include <map_fragment>', `
        vec2 mu = vec2((wP.x + ${(W + 1.5).toFixed(1)}) / ${(2 * W + 3).toFixed(1)}, (${(BOT + 4).toFixed(1)} - wP.y) / ${(BOT + 4 - TOP + 1.5).toFixed(1)});
        vec4 k = texture2D(marks, mu)*step(0.,mu.y)*step(mu.y,1.)*smoothstep(1.,.97,mu.y); vec2 px = vec2(1./384., 1./576.);
        float gx = texture2D(marks, mu+vec2(px.x,0.)).r - texture2D(marks, mu-vec2(px.x,0.)).r, gy = texture2D(marks, mu+vec2(0.,px.y)).r - texture2D(marks, mu-vec2(0.,px.y)).r;
        float n = ns(wP*1.3)*.6 + ns(wP*4.)*.4;
        vec3 c = diffuseColor.rgb * (.93 + .1*n);
        vec3 under = road < .5 ? vec3(.32,.3,.47) : road < 1.5 ? vec3(.2,.22,.36) : vec3(.42,.36,.52);
        float line = 0.;
        if(road < .5){ vec2 q = fract(vec2(wP.x*1.1 + step(.5,fract(wP.y*.55))*.5, wP.y*1.1)); line = step(q.x,.06)+step(q.y,.06); under *= 1. - .3*min(line,1.); }
        else if(road < 1.5){ line = step(abs(fract(wP.x*.62)-.5),.27)*step(abs(wP.y+4.6),1.); under = mix(under, vec3(.95,.92,.8), line*.85); under = mix(under, vec3(1.,.75,.2), step(abs(wP.x),.09)*step(-3.2,wP.y)); }
        else { vec2 q = fract(wP*.62); line = step(q.x,.045)+step(q.y,.045); under *= 1. - .28*min(line,1.); }
        float deep = smoothstep(.12,.75,k.r + n*.12 - .06);
        c = mix(c, under, deep*.82);
        c += (gx*-1. + gy*1.)*vec3(.55,.5,.42);
        c = mix(c, vec3(.075,.05,.15), smoothstep(.25,.4,k.g)*.93);
        c += vec3(1.,.5,.12)*k.b*1.3;
        float bl = exp(-dot(wP-bellAt.xy, wP-bellAt.xy)*.42)*bellAt.z; vec3 warm = vec3(1.,.66,.28)*bl*.62; for(int i=0;i<6;i++){ vec2 q=wP-lamps[i].xy; warm += vec3(1.,.6,.25)*exp(-dot(q,q)*.36)*lamps[i].z*.5; } c += warm*(.3+c*vec3(1.1,.85,.35));
        float edge = smoothstep(${(W - 0.1).toFixed(1)}, ${(W + 1.6).toFixed(1)}, abs(wP.x)) ; c = mix(c, c*vec3(.5,.5,.8), edge*.85); c *= 1. - .42*smoothstep(4.5,11.,wP.y) - .3*smoothstep(-6.5,-11.,wP.y);
        c = mix(c, c*vec3(1.15,.95,.6)+vec3(.42,.27,.08), day);
        diffuseColor.rgb = c;`);
    };
    const f = this.ground = new T.Mesh(new T.PlaneGeometry(44, 44), m); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; this.scene.add(f);
  }
  makeStreets() {
    this.streets = streets.map((s) => { const m = new T.Mesh(s(), this.toon); m.castShadow = false; m.receiveShadow = false; m.visible = false; this.scene.add(m); return m; });
    const wallG = new T.CapsuleGeometry(0.34, 16, 4, 10); wallG.rotateX(Math.PI / 2);
    const col = new Float32Array(wallG.attributes.position.count * 3).fill(0.96); wallG.setAttribute('color', new T.BufferAttribute(col, 3));
    for (const x of [-W - 0.42, W + 0.42]) { const m = new T.Mesh(wallG, this.toon); m.position.set(x, 0.06, -0.8); m.receiveShadow = true; m.castShadow = true; this.scene.add(m); }
  }
  pair(geo, n, ink = this.ink, m = this.toon) {
    const a = new T.InstancedMesh(geo, m, n), b = new T.InstancedMesh(geo, ink, n); b.instanceMatrix = a.instanceMatrix;
    a.frustumCulled = b.frustumCulled = false; a.castShadow = true; a.n = 0; a.mate = b; this.scene.add(a, b); return a;
  }
  makeActors() {
    this.foe = Object.fromEntries(Object.entries(foes).map(([k, f]) => [k, this.pair(f(), k === 'imp' ? 70 : 24)]));
    this.prop = Object.fromEntries(Object.entries(props).map(([k, f]) => [k, this.pair(f(), 6)]));
    this.boss = bosses.map((f) => { const g = new T.Group(), a = new T.Mesh(f(), this.toonFlash), b = new T.Mesh(a.geometry, this.inkBig); a.castShadow = true; g.add(a, b); g.visible = false; this.scene.add(g); return g; });
    const h = heroGeo(), part = (geo, p) => { const g = new T.Group(), a = new T.Mesh(geo, this.toon), b = new T.Mesh(geo, this.ink); a.castShadow = true; g.add(a, b); p.add(g); return g; };
    this.hero = new T.Group(); this.scene.add(this.hero); this.body = part(h.body, this.hero); this.head = part(h.head, this.hero); this.head.position.y = 1.02;
    this.feet = [part(h.foot, this.hero), part(h.foot, this.hero)]; this.arms = [part(h.arm, this.hero), part(h.arm, this.hero)]; this.hero.scale.setScalar(1.12);
    const bg = bellGeo(); this.bell = new T.Group(); const bm = new T.Mesh(bg, this.toonBell), bi = new T.Mesh(bg, this.inkBig); bm.castShadow = true; bm.position.y = bi.position.y = -0.5; this.bell.add(bm, bi); this.scene.add(this.bell);
    this.twin = new T.Group(); this.twin.add(new T.Mesh(bg, this.toonBell), new T.Mesh(bg, this.inkBig)); this.twin.children[0].castShadow = true; this.twin.children.forEach((m) => { m.position.y = -0.5; }); this.scene.add(this.twin);
    this.links = new T.InstancedMesh(linkGeo(), new T.MeshLambertMaterial({ color: '#ffe3a0' }), 60); this.links.frustumCulled = false; this.links.castShadow = true; this.scene.add(this.links);
    this.linkInk = new T.InstancedMesh(this.links.geometry, this.ink, 60); this.linkInk.instanceMatrix = this.links.instanceMatrix; this.linkInk.frustumCulled = false; this.scene.add(this.linkInk);
    this.iceM = new T.InstancedMesh(new T.IcosahedronGeometry(0.62, 0), new T.MeshLambertMaterial({ color: '#8fe3ff', emissive: '#3aa0d8', transparent: true, opacity: 0.62 }), 30); this.iceM.frustumCulled = false; this.scene.add(this.iceM);
    this.shot = this.pair((() => { const g = new T.IcosahedronGeometry(0.24, 1); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([1, 0.16, 0.3], i * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; })(), 40);
    this.soup = new T.Group(); const bowl = new T.Mesh(new T.LatheGeometry([[0, 0], [0.2, 0], [0.42, 0.28], [0.44, 0.34], [0.38, 0.32], [0, 0.3]].map(([x, y]) => new T.Vector2(x, y)), 20), new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#5a4a30' })), rice = new T.Mesh(new T.CylinderGeometry(0.38, 0.38, 0.06, 20), new T.MeshLambertMaterial({ color: '#ffe9b0', emissive: '#7a5a20' })); rice.position.y = 0.31; this.soup.add(bowl, rice);
    for (let i = 0; i < 5; i++) { const c = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.05, 10), bowl.material); c.position.set(Math.sin(i * 1.26) * 0.2, 0.37, Math.cos(i * 1.26) * 0.2); c.rotation.x = 0.25; this.soup.add(c); } this.scene.add(this.soup);
  }
  makeFx() {
    const N = 26; this.trN = N; this.tr = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, w: 0, h: 0 }));
    const g = this.trG = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('tint', new T.BufferAttribute(new Float32Array(N * 8), 4));
    const ix = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.trail = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'attribute vec4 tint; varying vec4 c; void main(){ c=tint; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec4 c; void main(){ gl_FragColor=vec4(c.rgb*1.15,c.a); }' })); this.trail.frustumCulled = false; this.scene.add(this.trail);
    const pts = (n, add) => { const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3).fill(-99), 3)); G.setAttribute('tint', new T.BufferAttribute(new Float32Array(n * 4), 4)); G.setAttribute('size', new T.BufferAttribute(new Float32Array(n), 1));
      const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { px: { value: 1 } }, vertexShader: 'attribute vec4 tint; attribute float size; uniform float px; varying vec4 c; void main(){ c=tint; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=size*px/-m.z; }', fragmentShader: add ? 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,0.,d); gl_FragColor=vec4(mix(c.rgb,vec3(1.),smoothstep(.45,0.,d)*.7),a*c.a); }' : 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c.rgb,smoothstep(1.,.55,d)*c.a); }' });
      const p = new T.Points(G, m); p.frustumCulled = false; this.scene.add(p); return { p, n, i: 0, a: Array.from({ length: n }, () => ({ t: 9, l: 1, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, s: 0, r: 1, g: 1, b: 1, gr: 0, k: 0, al: 1 })) }; };
    this.spark = pts(520, true); this.puff = pts(260, false);
    this.chip = new T.InstancedMesh(new T.TetrahedronGeometry(0.2, 0), new T.MeshLambertMaterial({ color: '#ffffff' }), 170); this.chip.frustumCulled = false; this.chip.castShadow = true; this.scene.add(this.chip);
    this.chipA = Array.from({ length: 170 }, () => ({ t: 9, l: 1 })); this.chipI = 0; for (let i = 0; i < 170; i++) { this.chip.setMatrixAt(i, hide); this.chip.setColorAt(i, C.set('#fff')); }
    const disc = new T.PlaneGeometry(2, 2); disc.rotateX(-Math.PI / 2);
    const flat = (frag) => () => { const m = new T.Mesh(disc, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { q: { value: 0 }, c: { value: new T.Color() }, a: { value: 1 }, n: { value: 7 } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: frag })); m.visible = false; m.frustumCulled = false; this.scene.add(m); return m; };
    const ringF = 'uniform float q,a; uniform vec3 c; varying vec2 u; void main(){ float d=length(u); float r=.25+.72*(1.-pow(1.-q,3.)); float w=.16*(1.-q)+.015; float s=smoothstep(w,0.,abs(d-r)); float i=smoothstep(r,r-.45,d)<.5&&d<r? (d/r)*.25*(1.-q):0.; gl_FragColor=vec4(mix(c,vec3(1.),s*s*.6),(s+i)*(1.-q*q)*a); }';
    this.rings = Array.from({ length: 14 }, flat(ringF)); this.rings.forEach((m) => { m.t = 9; m.l = 1; }); this.ringI = 0;
    this.marks = Array.from({ length: 5 }, flat('uniform float q,a; uniform vec3 c; varying vec2 u; void main(){ float d=length(u); float e=smoothstep(.04,0.,abs(d-.95))+step(d,q*.95)*.38+step(d,.95)*.16; float an=atan(u.y,u.x); e+=smoothstep(.05,0.,abs(d-.8))*step(.5,fract(an*2.546)); gl_FragColor=vec4(c,min(e,1.)*a); }'));
    this.lanes = Array.from({ length: 5 }, flat('uniform float q,a,n; uniform vec3 c; varying vec2 u; void main(){ float y=(u.y+1.)*.5; float ch=step(.5,fract(y*n+abs(u.x)*.6-q*3.)); float e=smoothstep(1.,.9,abs(u.x))*(.22+.5*ch*step(abs(u.x),.8)+smoothstep(.8,.95,abs(u.x))*.6); gl_FragColor=vec4(c,e*a*smoothstep(0.,.35,y*n)); }'));
    this.aim = flat('uniform float q,a; uniform vec3 c; varying vec2 u; void main(){ float y=(u.y+1.)*.5; gl_FragColor=vec4(c,a*(1.-y)*smoothstep(1.,.2,abs(u.x))*step(.35,fract(y*6.-q*4.))); }')();
    this.halo = new T.Sprite(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { a: { value: 0 }, c: { value: GOLD.clone() } }, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.); m.xy+=position.xy*length(modelMatrix[0].xyz); gl_Position=projectionMatrix*m; }', fragmentShader: 'uniform float a; uniform vec3 c; varying vec2 u; void main(){ float d=length(u); gl_FragColor=vec4(c,pow(max(1.-d,0.),2.2)*a); }' })); this.scene.add(this.halo);
    const n = 130, G = new T.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([Math.random() * 13 - 6.5, Math.random() * 9, Math.random() * 20 - 12], i * 3); G.setAttribute('position', new T.BufferAttribute(a, 3));
    this.snow = new T.Points(G, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, px: { value: 1 } }, vertexShader: 'uniform float t,px; void main(){ vec3 p=position; p.y=mod(p.y-t*(1.1+fract(p.x*7.)*.8),9.); p.x+=sin(t*.8+p.z*2.)*.4; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=(.1+.08*fract(p.z*5.))*px/-m.z; }', fragmentShader: 'void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(1.,1.,1.,smoothstep(1.,.4,d)*.85); }' })); this.snow.frustumCulled = false; this.scene.add(this.snow);
  }

  resize() {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, w * h > 700000 ? 1.5 : 2);
    this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.w = w; this.h = h;
    const a = w / h; this.cam.aspect = a; const tv = Math.tan(this.cam.fov * Math.PI / 360), need = Math.max((W + 0.45) / (tv * a), 8.2 / tv); this.dist = need; this.look = a < 0.62 ? -1.25 : -0.7;
    this.cam.updateProjectionMatrix(); const px = h * d / (2 * tv); this.spark.p.material.uniforms.px.value = this.puff.p.material.uniforms.px.value = this.snow.material.uniforms.px.value = px;
    this.perPx = 2 * tv * need / h;
  }
  warm(g) { const list = [...this.boss, ...this.rings, ...this.marks, ...this.lanes, this.aim, this.twin, this.soup, ...this.streets], was = list.map((m) => m.visible); for (const m of [...Object.values(this.foe), ...Object.values(this.prop), this.shot]) { this.put(m, 0, 0, -30, 0, 0, 1); m.count = m.mate.count = 1; } this.iceM.count = 1; list.forEach((m) => { m.visible = true; }); this.r.render(this.scene, this.cam); list.forEach((m, i) => { m.visible = was[i]; }); this.stamp(0, 0, 0.01, 0.01); this.fadeT = 1; }
  setAct(n) { this.act = n; const s = SKY[n]; this.streets.forEach((m, i) => { m.visible = i === n; }); this.scene.background = new T.Color(s.sky); this.scene.fog ||= new T.Fog(s.sky, 30, 48); this.scene.fog.color.set(s.sky); this.scene.fog.near = this.dist + 6; this.scene.fog.far = this.dist + 17; this.hemi.color.set(s.hemi); this.hemi.groundColor.set(s.low); this.sun.color.set(s.sun); this.snowMat.color.set(s.snow); this.uni.road.value = s.road; this.wipe = true; this.day = 0; }
  reset() { this.tr.forEach((o) => { o.w = 0; }); for (const s of [this.spark, this.puff]) s.a.forEach((o) => { o.t = 9; }); this.chipA.forEach((o) => { o.t = 9; }); this.rings.forEach((m) => { m.t = 9; m.visible = false; }); this.shake = 0; this.dead = []; }

  stamp(x, y, r, a = 0.3, ink = 0, hot = 0, seed = 0) {
    if (this.stN >= 64) return; const i = this.stN++;
    M.compose(V.set(x, -y, 0), Q.identity(), S.set(r * 2, r * 2, 1)); this.stamps.setMatrixAt(i, M); this.stInk.setXYZW(i, a, ink, hot, seed);
  }
  sparks(n, x, y, z, o = {}) { const p = o.puff ? this.puff : this.spark, c = o.c || GOLD; for (let i = 0; i < n; i++) { const q = p.a[p.i = (p.i + 1) % p.n], a = o.a === undefined ? Math.random() * TAU : o.a + (Math.random() - 0.5) * (o.spread ?? 1.2), v = (o.v || 6) * (0.35 + Math.random() * 0.8); q.t = 0; q.l = (o.l || 0.45) * (0.6 + Math.random() * 0.7); q.x = x; q.y = y; q.z = z; q.vx = Math.cos(a) * v; q.vz = Math.sin(a) * v; q.vy = (o.up ?? 4) * Math.random(); q.s = (o.s || 0.3) * (0.6 + Math.random() * 0.8); q.r = c.r; q.g = c.g; q.b = c.b; q.gr = o.gr ?? 11; q.k = o.k ?? 2.4; q.al = o.al ?? 1; q.grow = o.grow || 0; } }
  chips(n, x, y, kind, vx, vy, v = 6, s = 1) { const list = chips[kind] || chips.imp; for (let i = 0; i < n; i++) { const j = this.chipI = (this.chipI + 1) % 170, q = this.chipA[j], a = Math.random() * TAU, m = Math.hypot(vx, vy) || 1; q.t = 0; q.l = 0.9 + Math.random() * 0.9; q.x = x + Math.cos(a) * 0.2; q.y = 0.3 + Math.random() * 0.5; q.z = y + Math.sin(a) * 0.2; const w = v * (0.3 + Math.random() * 0.8); q.vx = Math.cos(a) * w * 0.6 + vx / m * w * 0.8; q.vz = Math.sin(a) * w * 0.6 + vy / m * w * 0.8; q.vy = 3 + Math.random() * 5; q.s = (0.6 + Math.random() * 1.1) * s; q.a = Math.random() * 6; q.w = Math.random() * 16 - 8; this.chip.setColorAt(j, C.set(list[i % list.length])); } this.chip.instanceColor.needsUpdate = true; }
  ring(x, y, r, c = GOLD, l = 0.45, a = 1) { const m = this.rings[this.ringI = (this.ringI + 1) % 14]; m.t = 0; m.l = l; m.position.set(x, 0.12, y); m.scale.setScalar(r * 1.05); m.material.uniforms.c.value.copy(c); m.material.uniforms.a.value = a; }
  jolt(s, a) { this.shake = Math.min(0.42, Math.max(this.shake, s * this.calm)); if (a !== undefined) { this.kick.x += Math.cos(a) * s * 0.7 * this.calm; this.kick.z += Math.sin(a) * s * 0.7 * this.calm; } }

  event(e, g) {
    const R = this.red ||= new T.Color('#ff3048'), ICE = this.iceC ||= new T.Color('#8fe3ff'), INKC = this.inkC ||= new T.Color('#1b1430'), WHT = this.wht ||= new T.Color('#ffffff');
    if (e.k === 'strike') { const t = e.tier; this.sparks(5 + t * 5, e.x, 0.6, e.y, { a: e.a, v: 5 + t * 3, c: t > 2 ? HOT : GOLD, s: 0.24 + t * 0.07, spread: 2 }); if (t > 1) { this.ring(e.x, e.y, 0.5 + t * 0.42, t > 2 ? HOT : GOLD, 0.26); this.stamp(e.x, e.y, 0.4 + t * 0.16, 0.45); } this.jolt([0, 0.02, 0.06, 0.12][t] + (e.boss ? 0.06 : 0), e.a); }
    if (e.k === 'kill') { this.stamp(e.x + e.vx * 0.03, e.y + e.vy * 0.03, 0.42 + Math.random() * 0.25, 0, e.ice ? 0 : 0.7, 0, 0.1 + Math.random()); this.chips(e.ice ? 9 : 4, e.x, e.y, e.ice ? 'ice' : e.e, e.vx, e.vy, e.ice ? 9 : 7, 0.8); this.sparks(5, e.x, 0.5, e.y, { puff: 1, c: e.ice ? WHT : INKC, v: 5, s: 0.42, a: Math.atan2(e.vy, e.vx), spread: 1.6, l: 0.4 }); if (e.how === 'ram') this.jolt(0.05); }
    if (e.k === 'knock') { this.sparks(5, e.x, 0.5, e.y, { v: 5, c: PALE, s: 0.26 }); this.ring(e.x, e.y, 0.7, PALE, 0.2, 0.8); }
    if (e.k === 'smash') { this.chips(e.p === 'car' || e.p === 'cart' ? 18 : 11, e.x, e.y, e.p, e.dx, e.dy, 9, 1.2); this.sparks(9, e.x, 0.4, e.y, { puff: 1, c: WHT, v: 4, s: 0.75, l: 0.6, gr: 3 }); this.stamp(e.x, e.y, 0.8, 0.5); this.jolt(0.09); }
    if (e.k === 'blast') { this.ring(e.x, e.y, e.r * 1.15, HOT, 0.42); this.ring(e.x, e.y, e.r * 0.8, PALE, 0.25); this.sparks(34, e.x, 0.5, e.y, { v: 12, c: HOT, s: 0.6, up: 9, l: 0.6 }); this.sparks(12, e.x, 0.5, e.y, { puff: 1, c: C.set('#4a3a5e').clone(), v: 5, s: 1.1, l: 0.8, gr: -2 }); this.chips(10, e.x, e.y, 'bomb', 0, 0, 10); this.stamp(e.x, e.y, e.r * 0.95, 0.9, 0, 0.5); this.jolt(0.24); }
    if (e.k === 'clang') { this.sparks(12, e.x, 0.6, e.y, { v: 9, c: ICE, s: 0.26 }); this.ring(e.x, e.y, 0.9, ICE, 0.22); this.jolt(0.05); }
    if (e.k === 'bosshit') { if (e.block) this.sparks(8, e.x + Math.sign(-e.dx) * 0.6, 1, e.y, { v: 8, c: ICE, s: 0.3 }); else { this.sparks(18, e.x, 1.2, e.y, { v: 10, c: HOT, s: 0.42, up: 7 }); this.chips(4, e.x, e.y, 'boss', e.dx, e.dy, 9, 1.3); this.stamp(e.x + e.dx * 0.4, e.y + e.dy * 0.4, 0.5, 0, 0.7, 0, Math.random() + 0.1); this.ring(e.x, e.y, 1.9, GOLD, 0.3); this.jolt(0.14); } }
    if (e.k === 'throw') { this.sparks(14, e.x, 0.6, e.y, { a: e.a + Math.PI, spread: 0.9, v: 8, c: GOLD, s: 0.32 }); this.ring(e.x, e.y, 1, PALE, 0.24); this.punch = 0.5; this.jolt(0.05, e.a); }
    if (e.k === 'recall') this.ring(e.x, e.y, 1.1, GOLD, 0.3);
    if (e.k === 'catch') { this.ring(e.x, e.y, 1.3, GOLD, 0.26); this.sparks(12, e.x, 0.8, e.y, { v: 7, c: PALE, s: 0.3 }); this.stamp(e.x, e.y, 0.65, 0.4); this.jolt(0.08); this.squash = 1; }
    if (e.k === 'land') { this.stamp(e.x, e.y, 0.85, 0.9); this.sparks(12, e.x, 0.2, e.y, { puff: 1, c: WHT, v: 4, s: 0.7, l: 0.55, gr: 4 }); this.jolt(0.07); }
    if (e.k === 'freeze') { this.ring(e.x, e.y, e.r * 1.1, ICE, 0.45); this.sparks(22, e.x, 0.3, e.y, { v: 9, c: ICE, s: 0.4 }); }
    if (e.k === 'wall') { this.sparks(10, e.x, 0.5, e.y, { v: 7, c: PALE, s: 0.3 }); this.sparks(6, e.x, 0.3, e.y, { puff: 1, c: WHT, v: 3, s: 0.7 }); this.jolt(0.06); }
    if (e.k === 'echo') { this.ring(e.x, e.y, e.r * 1.2, GOLD, 0.35); this.stamp(e.x, e.y, 0.7, 0.4); }
    if (e.k === 'hop') this.ring(e.x, e.y, 0.9, ICE, 0.2);
    if (e.k === 'toll') { this.ring(e.x, e.y, 3.8, GOLD, 0.7); this.ring(e.x, e.y, 2.4, PALE, 0.45); this.sparks(26, e.x, 0.7, e.y, { v: 11, c: GOLD, s: 0.45, up: 7 }); this.stamp(e.x, e.y, 1.8, 0.35); this.jolt(0.16); }
    if (e.k === 'slam') { this.ring(e.x, e.y, e.r * 1.1, R, 0.35); this.stamp(e.x, e.y, e.r, 0.9); this.chips(10, e.x, e.y, 'boss', 0, 0, 7); this.sparks(12, e.x, 0.3, e.y, { puff: 1, c: WHT, v: 6, s: 0.8, gr: 4 }); this.jolt(0.2); }
    if (e.k === 'crash') { this.sparks(e.boss ? 26 : 12, e.x, 0.5, e.y, { v: 9, c: PALE, s: 0.4 }); this.sparks(12, e.x, 0.3, e.y, { puff: 1, c: WHT, v: 5, s: 0.9, gr: 4 }); this.stamp(e.x, e.y, e.boss ? 1.4 : 0.8, 0.7); this.jolt(e.boss ? 0.3 : 0.12); }
    if (e.k === 'counter') { this.ring(e.x, e.y, 2.6, HOT, 0.5); this.sparks(40, e.x, 0.8, e.y, { v: 14, c: HOT, s: 0.55 }); this.jolt(0.3); }
    if (e.k === 'ouch') { this.ring(e.x, e.y, 1.8, R, 0.4); this.sparks(16, e.x, 0.8, e.y, { v: 8, c: R, s: 0.4 }); this.jolt(0.28); }
    if (e.k === 'soup') { this.ring(e.x, e.y, 1.4, GOLD, 0.5); this.sparks(22, e.x, 0.5, e.y, { v: 4, up: 8, c: PALE, s: 0.4, l: 0.8 }); }
    if (e.k === 'puff') { this.chips(5, e.x, e.y, 'imp', 0, 0, 6); this.sparks(6, e.x, 0.4, e.y, { puff: 1, c: INKC, v: 4, s: 0.5 }); }
    if (e.k === 'bossdown' || e.k === 'won') { for (let i = 0; i < 3; i++) this.ring(e.x, e.y, 3 + i * 2.2, [HOT, GOLD, PALE][i], 0.6 + i * 0.25); this.sparks(120, e.x, 1.2, e.y, { v: 16, c: GOLD, s: 0.6, up: 12, l: 1 }); this.chips(46, e.x, e.y, 'boss', 0, 0, 13, 1.6); this.stamp(e.x, e.y, 2.2, 0.9, 0, 0.4); this.stamp(e.x, e.y, 1.9, 0, 0.7, 0, 0.6); this.jolt(0.42); }
    if (e.k === 'roar') { this.ring(e.x, e.y, 4.5, R, 0.6); this.jolt(0.24); }
    if (e.k === 'open') { this.sparks(16, e.x, 0.4, e.y, { puff: 1, c: WHT, v: 5, s: 0.8, gr: 4 }); this.ring(e.x, e.y, 2, ICE, 0.35); }
    if (e.k === 'latch') this.sparks(6, e.x, 0.5, e.y, { v: 4, c: C.set('#ff7ac0').clone(), s: 0.3 });
    if (e.k === 'bat') this.ring(e.x, e.y, 0.8, PALE, 0.2);
  }
  firework() { const x = (Math.random() - 0.5) * 8, z = -7 + Math.random() * 11, y = 2.5 + Math.random() * 2, c = C.setHSL([0.02, 0.12, 0.47, 0.9, 0.55][Math.random() * 5 | 0], 0.95, 0.6).clone(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; this.sparks(1, x, y, z, { a, spread: 0.1, v: 5 + (i % 3) * 1.6, up: (i % 5) * 0.9, c, s: 0.5, l: 1.1, gr: 2.5, k: 1.7 }); } this.ring(x, z, 2, c, 0.5, 0.4); }

  put(m, i, x, h, z, yaw, s, tiltX = 0, tiltZ = 0, sy = s) { M.compose(V.set(x, h, z), Q.setFromEuler(E.set(tiltX, yaw, tiltZ, 'YXZ')), S.set(s, sy, s)); m.setMatrixAt(i, M); }
  draw(g, dt, real) {
    this.time += dt; const t = this.time, h = g.hero, b = g.bell, pw = g.power;
    for (const k in this.foe) this.foe[k].n = 0;
    let ice = 0;
    for (const e of g.enemies) {
      const m = this.foe[e.k]; if (m.n >= m.count && m.n >= m.instanceMatrix.count) continue;
      const pop = e.hitT > 0 ? 1 + e.hitT * 1.6 : 1, still = e.ice > 0 || e.stun > 0, hop = still || e.stuck ? 0 : Math.abs(Math.sin(e.t * (e.k === 'imp' ? 8 : 6) + e.wob)) * 0.13, aim = e.st === 'aim' ? Math.sin(t * 60) * 0.05 : 0;
      this.put(m, m.n++, e.x + aim, hop + (e.stuck ? 0.45 : 0), e.y, Math.PI / 2 - e.a, pop, e.st === 'charge' ? 0.35 : e.st === 'aim' ? -0.25 : 0, still ? Math.sin(t * 18 + e.wob) * 0.14 : Math.sin(e.t * 8 + e.wob) * 0.1, pop * (1 + hop * 0.6));
      if (e.ice > 0 && ice < 30) this.put(this.iceM, ice++, e.x, 0.42, e.y, e.wob, 0.9 + e.r * 0.5);
    }
    for (const o of g.bodies) { const m = this.foe[o.k]; if (m.n >= m.instanceMatrix.count) continue; const q = o.t / o.life, s = 1 - Math.max(0, q - 0.6) * 2; this.put(m, m.n++, o.x, 0.25 + Math.sin(Math.min(1, q) * Math.PI) * 1.1, o.y, Math.atan2(o.vx, o.vy), s, o.t * 17, 0); }
    for (const k in this.foe) { const m = this.foe[k]; m.count = m.mate.count = m.n; m.instanceMatrix.needsUpdate = true; }
    this.iceM.count = ice; this.iceM.instanceMatrix.needsUpdate = true;
    for (const k in this.prop) this.prop[k].n = 0;
    for (const p of g.props) { const m = this.prop[p.k]; this.put(m, m.n++, p.x, 0, p.y, p.a, 1); }
    let ln = 0; for (const p of g.props) if ((p.k === 'lamp' || p.k === 'lantern') && ln < 6) this.uni.lamps.value[ln++].set(p.x + 0.2, p.y + 0.5, 0.9 + Math.sin(t * 7 + p.id) * 0.06); while (ln < 6) this.uni.lamps.value[ln++].z = 0;
    for (const k in this.prop) { const m = this.prop[k]; m.count = m.mate.count = m.n; m.instanceMatrix.needsUpdate = true; }
    let n = 0; for (const s of g.shots) if (n < 40) this.put(this.shot, n++, s.x, 0.5, s.y, t * 9, 1.05 + Math.sin(t * 25) * 0.12, t * 7); this.shot.count = this.shot.mate.count = n; this.shot.instanceMatrix.needsUpdate = true;
    const so = g.soups[0]; this.soup.visible = !!so; if (so) { this.soup.position.set(so.x, 0.25 + Math.sin(t * 4) * 0.1, so.y); this.soup.rotation.y = t * 1.5; this.soup.scale.setScalar(1.25 * Math.min(1, so.t * 5)); }

    const B = g.boss; this.boss.forEach((m, i) => { m.visible = !!B && !B.dead && B.n === i; });
    if (B && !B.dead) { const m = this.boss[B.n], q = B.hitT > 0 ? B.hitT * 0.9 : 0, st = B.stun > 0; m.position.set(B.x + (B.st === 'aim' ? Math.sin(t * 60) * 0.07 : 0), B.st === 'slam' ? Math.max(0, Math.sin((1 - B.w) * 3.1)) * 1.2 : Math.abs(Math.sin(B.t * 4)) * 0.12, B.y); m.rotation.set(B.st === 'kneel' ? 0.45 : B.st === 'charge' ? 0.3 : 0, Math.PI / 2 - B.a, st ? Math.sin(t * 7) * 0.13 : Math.sin(B.t * 4) * 0.05, 'YXZ'); m.scale.set(1 + q, 1 - q * 0.6, 1 + q); this.toonFlash.emissive.setRGB(1, 0.75, 0.5).multiplyScalar(B.hitT > 0 ? B.hitT * 5 : st ? 0.12 + Math.sin(t * 9) * 0.1 : 0); }

    const mv = Math.hypot(h.vx, h.vy), da = Math.atan2(b.y - h.y, b.x - h.x), dist = Math.hypot(b.x - h.x, b.y - h.y);
    this.yaw ??= 0; const ty = Math.PI / 2 - da; this.yaw += Math.atan2(Math.sin(ty - this.yaw), Math.cos(ty - this.yaw)) * Math.min(1, dt * 16);
    this.squash = Math.max(0, (this.squash || 0) - dt * 5); this.step = (this.step || 0) + mv * dt;
    this.hero.visible = !(h.inv > 0 && g.state === 'play' && Math.sin(t * 38) > 0.35); this.hero.position.set(h.x, g.state === 'won' ? Math.abs(Math.sin(t * 6)) * 0.5 : 0, h.y); this.hero.rotation.y = g.state === 'over' ? this.yaw + 0 : this.yaw; this.hero.rotation.x = g.state === 'over' ? -1.35 : -Math.min(0.42, pw * 0.017); this.hero.scale.set(1.12 + this.squash * 0.2, 1.12 - this.squash * 0.22, 1.12 + this.squash * 0.2);
    this.head.rotation.z = Math.sin(t * 3) * 0.05; const ph = this.step * 3.2; this.feet[0].position.set(-0.14, Math.max(0, Math.sin(ph)) * 0.12, Math.cos(ph) * 0.12 * Math.min(1, mv)); this.feet[1].position.set(0.14, Math.max(0, -Math.sin(ph)) * 0.12, -Math.cos(ph) * 0.12 * Math.min(1, mv));
    this.arms[0].position.set(-0.17, 0.6, 0.06); this.arms[1].position.set(0.17, 0.6, 0.06); this.arms[0].rotation.y = 0.3; this.arms[1].rotation.y = -0.3; if (g.state === 'won') { this.arms[0].rotation.x = this.arms[1].rotation.x = -1.3; } else this.arms[0].rotation.x = this.arms[1].rotation.x = -0.1;

    const sc = g.R / 0.5, fast = Math.min(1, pw / 13), air = b.mode === 'fly' || b.mode === 'back', by = b.mode === 'rest' ? 0.5 * sc : 0.52 * sc + fast * 0.28;
    this.bell.position.set(b.x, by, b.y); this.bell.scale.setScalar(sc); this.spin = (this.spin || 0) + dt * pw * 0.35;
    if (air) V.set(-b.vx, 3, -b.vy).normalize(); else V.set((h.x - b.x) / (dist || 1), 1.35 - fast * 1.15, (h.y - b.y) / (dist || 1)).normalize();
    Q.setFromUnitVectors(UP, V); if (air) Q.premultiply(Q2.setFromAxisAngle(V2.set(b.vy, 0, -b.vx).normalize(), -b.t * 22)); this.bell.quaternion.slerp(Q, b.mode === 'rest' ? 0.12 : air ? 1 : Math.min(1, dt * 24)); this.bell.rotateY(this.spin * 0.0);
    const heat = Math.max(0, Math.min(1, (pw - 8) / 12)); this.toonBell.emissive.setRGB(1, 0.42, 0.08).multiplyScalar(heat * 0.5 + (g.gauge || 0) * 0.12);
    this.halo.position.set(b.x, by, b.y); this.halo.scale.setScalar((1.5 + heat * 1.6) * sc); this.halo.material.uniforms.a.value = 0.12 + heat * 0.6; this.halo.material.uniforms.c.value.copy(GOLD).lerp(HOT, heat * 0.7);
    this.uni.bellAt.value.set(b.x, b.y, 0.35 + heat);
    this.twin.visible = !!g.lv('twin'); if (this.twin.visible) { const s = (0.26 + 0.06 * g.lv('twin')) / 0.5; this.twin.scale.setScalar(s); this.twin.position.set(g.twin.x, 0.5, g.twin.y); this.twin.rotation.set(Math.sin(t * 9) * 0.6, t * 5, 0.8); }

    const L = 60, hx = h.x + Math.cos(da) * 0.5, hy = h.y + Math.sin(da) * 0.5, sx = b.x - Math.cos(da) * 0.5 * sc, sy = b.y - Math.sin(da) * 0.5 * sc, len = Math.hypot(sx - hx, sy - hy), k = Math.min(L, Math.max(3, Math.round(len / 0.21))), sag = b.mode === 'swing' ? Math.max(0, g.L - dist) * 0.45 : b.mode === 'rest' ? 0.5 : Math.sin(t * 30) * 0.05;
    for (let i = 0; i < k; i++) { const q = (i + 0.5) / k; V.set(hx + (sx - hx) * q, Math.max(0.08, 0.68 + (by - 0.6) * q - Math.sin(q * Math.PI) * sag), hy + (sy - hy) * q); M.compose(V, Q.setFromEuler(E.set(Math.PI / 2, 0, Math.PI / 2 - da - Math.PI / 2, 'YXZ')).setFromAxisAngle(UP, Math.PI / 2 - da).multiply(Q2.setFromEuler(E.set(Math.PI / 2, i % 2 ? Math.PI / 2 : 0, 0))), S.setScalar(1)); this.links.setMatrixAt(i, M); }
    this.links.count = this.linkInk.count = k; this.links.instanceMatrix.needsUpdate = true;

    if (dt > 0) { this.trT = (this.trT || 0) + dt; while (this.trT > 0.0105) { this.trT -= 0.0105; const o = this.tr.pop(); o.x = b.x; o.z = b.y; o.y = by; o.w = pw < 5 ? 0 : Math.min(1, (pw - 4) / 9) * 0.62 * sc; o.h = heat; this.tr.unshift(o); } }
    const P = this.trG.attributes.position, K = this.trG.attributes.tint; this.tr[0].x = b.x; this.tr[0].z = b.y;
    for (let i = 0; i < this.trN; i++) { const o = this.tr[i], p = this.tr[Math.max(0, i - 1)], q = this.tr[Math.min(this.trN - 1, i + 1)]; let nx = -(p.z - q.z), nz = p.x - q.x; const l = Math.hypot(nx, nz) || 1, f = 1 - i / (this.trN - 1), w = o.w * (0.25 + f * 0.75); nx *= w / l; nz *= w / l; P.setXYZ(i * 2, o.x + nx, o.y, o.z + nz); P.setXYZ(i * 2 + 1, o.x - nx, o.y, o.z - nz); C.copy(PALE).lerp(GOLD, Math.min(1, (1 - f) * 2 + o.h)).lerp(HOT, o.h * (1 - f * 0.4)); K.setXYZW(i * 2, C.r, C.g, C.b, f * (o.w ? 0.95 : 0)); K.setXYZW(i * 2 + 1, C.r, C.g, C.b, f * (o.w ? 0.6 : 0)); }
    P.needsUpdate = K.needsUpdate = true;
    if (dt > 0) {
      if (b.mode === 'swing' || b.mode === 'rest') this.stamp(b.x, b.y, 0.34 * sc + fast * 0.1, Math.min(0.5, dt * (3 + pw * 1.1)));
      if (mv > 0.6) this.stamp(h.x + (Math.sin(ph) > 0 ? -0.13 : 0.13), h.y, 0.16, Math.min(0.4, dt * 12));
      if (pw > GREAT && Math.random() < 0.8) this.sparks(1, b.x, by, b.y, { a: Math.atan2(-b.vy, -b.vx), spread: 0.8, v: 4, c: HOT, s: 0.32, l: 0.35 });
      if (b.mode !== 'rest' && pw > 6 && Math.random() < 0.6) this.sparks(1, b.x, 0.1, b.y, { puff: 1, c: this.wht || PALE, v: 2.5, s: 0.42, l: 0.4, gr: 5, up: 3, al: 0.9 });
      for (const o of g.fires) if (Math.random() < dt * 16) this.sparks(1, o.x + Math.random() * 0.4 - 0.2, 0.15, o.y, { v: 0.6, up: 3.5, gr: -3, c: HOT, s: 0.6, l: 0.4 });
      if (g.fires.length) { const o = g.fires[g.fires.length - 1]; this.stamp(o.x, o.y, 0.35, 0.05, 0, 0.12); }
      for (const e of g.enemies) if (e.k === 'bomb' && Math.random() < dt * 30) this.sparks(1, e.x + 0.1, 1.15, e.y, { v: 1.5, up: 3, c: GOLD, s: 0.3, l: 0.25 });
    }

    for (const [s, add] of [[this.spark, 1], [this.puff, 0]]) { const P = s.p.geometry.attributes.position, K = s.p.geometry.attributes.tint, Z = s.p.geometry.attributes.size; for (let i = 0; i < s.n; i++) { const o = s.a[i]; if (o.t >= o.l) { if (o.s) { o.s = 0; Z.setX(i, 0); } continue; } o.t += dt; const f = Math.exp(-o.k * dt); o.vx *= f; o.vz *= f; o.vy -= o.gr * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < 0.05) { o.y = 0.05; o.vy *= -0.4; } const q = Math.max(0, 1 - o.t / o.l); P.setXYZ(i, o.x, o.y, o.z); K.setXYZW(i, o.r, o.g, o.b, (add ? Math.min(1, q * 1.8) : q) * o.al); Z.setX(i, o.s * (add ? 0.4 + q * 0.6 : 1.3 - q * 0.6)); } P.needsUpdate = K.needsUpdate = Z.needsUpdate = true; }
    for (let i = 0; i < 170; i++) { const o = this.chipA[i]; if (o.t >= o.l) { if (o.on) { o.on = false; this.chip.setMatrixAt(i, hide); } continue; } o.on = true; o.t += dt; o.vy -= 20 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < 0.08) { o.y = 0.08; o.vy *= -0.35; o.vx *= 0.6; o.vz *= 0.6; o.w *= 0.5; } o.a += o.w * dt; const s = o.s * Math.min(1, (o.l - o.t) * 4); this.put(this.chip, i, o.x, o.y, o.z, o.a, Math.max(0.001, s), o.a * 1.3); } this.chip.instanceMatrix.needsUpdate = true;
    for (const m of this.rings) { if (m.t >= m.l) { m.visible = false; continue; } m.t += real; m.visible = true; m.material.uniforms.q.value = Math.min(1, m.t / m.l); }
    this.marks.forEach((m, i) => { const s = g.slams[i]; m.visible = !!s; if (s) { m.position.set(s.x, 0.1, s.y); m.scale.setScalar(s.r); m.material.uniforms.q.value = s.t / s.w; m.material.uniforms.c.value.set('#ff1f3d'); m.material.uniforms.a.value = 0.85; } });
    const aims = g.foes().filter((e) => e.st === 'aim'); this.lanes.forEach((m, i) => { const e = aims[i]; m.visible = !!e; if (e) { const l = runway(e); m.material.uniforms.n.value = l * 7 / 9; m.position.set(e.x + Math.cos(e.a) * l / 2, 0.09, e.y + Math.sin(e.a) * l / 2); m.rotation.y = -Math.PI / 2 - e.a; m.scale.set(reach(e) / 0.93, 1, l / 2); m.material.uniforms.q.value = t; m.material.uniforms.c.value.set('#ff1f3d'); m.material.uniforms.a.value = 0.8; } });
    const sw = b.mode === 'swing' && g.held && pw >= THROW; this.aim.visible = sw; if (sw) { const a = Math.atan2(b.vy, b.vx), l = 3.4; this.aim.position.set(b.x + Math.cos(a) * l / 2, 0.11, b.y + Math.sin(a) * l / 2); this.aim.rotation.y = -Math.PI / 2 - a; this.aim.scale.set(0.2, 1, l / 2); this.aim.material.uniforms.q.value = t; this.aim.material.uniforms.c.value.set('#ff8a1f'); this.aim.material.uniforms.a.value = Math.min(0.75, 0.3 + (pw - THROW) / 12); }

    this.snow.material.uniforms.t.value += real; if (g.state === 'won') this.day = Math.min(1, this.day + real * 0.35); this.uni.day.value = this.day; this.hemi.intensity = 2.1 + this.day * 0.5;
    this.shake *= Math.exp(-9 * real); this.kick.multiplyScalar(Math.exp(-11 * real)); this.punch *= Math.exp(-7 * real);
    const zoom = this.zoom ?? 0, a = this.tilt, fx = this.focus ? this.focus.x : h.x * 0.05, fz = this.focus ? this.focus.y : this.look + h.y * 0.05; this.cx = (this.cx ?? fx) + (fx - (this.cx ?? fx)) * Math.min(1, real * 5); this.cz = (this.cz ?? fz) + (fz - (this.cz ?? fz)) * Math.min(1, real * 5); this.cd = (this.cd ?? 1) + ((1 - zoom) - (this.cd ?? 1)) * Math.min(1, real * 4);
    const D = this.dist * this.cd * (1 - this.punch * 0.03), jx = (Math.random() - 0.5) * this.shake + this.kick.x, jz = (Math.random() - 0.5) * this.shake + this.kick.z;
    this.cam.position.set(this.cx + jx, Math.sin(a) * D, this.cz + Math.cos(a) * D + jz); this.cam.lookAt(this.cx + jx, 0, this.cz + jz);

    if (this.wipe) { this.r.setRenderTarget(this.rt); this.r.setClearColor(0, 0); this.r.clear(); this.wipe = false; }
    this.r.autoClear = false; this.fadeT += dt; this.r.setRenderTarget(this.rt);
    if (this.fadeT > 0.5) { this.fadeT = 0; this.r.render(this.fadeScene, this.stCam); }
    this.stamps.count = this.stN; if (this.stN) { this.stamps.instanceMatrix.needsUpdate = true; this.stInk.needsUpdate = true; this.r.render(this.stScene, this.stCam); this.stN = 0; }
    this.r.setRenderTarget(null); this.r.autoClear = true; this.r.render(this.scene, this.cam);
  }
  screen(x, y, up = 0.9) { V.set(x, up, y).project(this.cam); return [(V.x + 1) / 2 * this.w, (1 - V.y) / 2 * this.h]; }
}
