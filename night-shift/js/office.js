import * as THREE from 'three';
import { mat, glow, box, soft, rod, ball, pill, ring, put, group, picture, speckle, grime, rand, aside } from './stuff.js';
import { say } from './lang.js';
import { makeGuard, poseGuard, makeReach } from './cast.js';
import { W } from './layout.js';
import { makeMood } from './mood.js';
import { makeMap } from './map.js';
import { makeSnack, SNACK } from './snack.js';

export const FAR = 7;
const CHAIR = 3.35;
const { PI, sin } = Math;

const SCREEN = {
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D feed, label; uniform float time, snow, dim, lines, gain, linear, id, glitch, ear, wave;
    float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    vec3 tone(vec3 c){ c=1.-exp(-c*gain); return pow(c,vec3(.4545)); }
    void main(){
      vec2 q=vUv*2.-1.;
      vec2 e=abs(q); float r=.09; vec2 k=max(e-(1.-vec2(r*.75,r)),0.)/vec2(r*.75,r); if(length(k)>1.) discard;
      vec2 c=q*(1.+dot(q.yx*q.yx,vec2(.035,.045))); vec2 uv=c*.5+.5; float rimmed=1.-smoothstep(.985,1.,max(abs(c.x),abs(c.y)));
      float row=floor(uv.y*120.); float tick=floor(time*14.);
      float tear=step(.985,hash(vec2(floor(uv.y*14.),tick+id)))*.012;
      uv.x+=(hash(vec2(row,tick))-.5)*(.0016+snow*.09)+tear;
      float jump=glitch*(hash(vec2(floor(uv.y*9.),floor(time*5.)+id))-.5)*.16; uv.x+=jump*step(.55,hash(vec2(floor(uv.y*9.),floor(time*3.)))); uv.y=fract(uv.y+glitch*step(.8,hash(vec2(floor(time*1.7),id)))*.23);
      float sp=.0022+glitch*.02;
      vec3 a; a.r=texture2D(feed,uv+vec2(sp,0.)).r; a.g=texture2D(feed,uv).g; a.b=texture2D(feed,uv-vec2(sp,0.)).b;
      a=mix(a,(texture2D(feed,uv+vec2(.03,.02)).rgb+texture2D(feed,uv+vec2(-.03,.02)).rgb+texture2D(feed,uv+vec2(.03,-.02)).rgb+texture2D(feed,uv+vec2(-.03,-.02)).rgb)*.25,glitch*.8);
      a=tone(a); float l=dot(a,vec3(.3,.59,.11));
      a=mix(vec3(l)*vec3(.80,1.06,.95),a*vec3(.95,1.03,.97),.66);
      float n=hash(uv*vec2(311.,217.)+fract(time)*17.); a+=(n-.5)*(.12+glitch*.3); a=mix(a,vec3(.55,.6,.58)*n+.08,glitch*.75*step(.6,sin(uv.y*31.+time*5.+sin(time*2.3)*3.)*.5+.5)); float spot=smoothstep(.30,.02,length((vUv-vec2(fract(id*.37+.13),fract(id*.61+.2)))*vec2(1.,.8))); a*=1.-.34*spot; a=mix(a,vec3(dot(a,vec3(.33))),.25*spot);
      a=mix(a,vec3(n*.62+.06)*(.75+.25*sin(uv.y*9.+time*7.)),snow);
      a*=.90+.10*sin(uv.y*lines*3.14159);
      float roll=fract(uv.y*.5+time*.09); a+=smoothstep(.97,1.,roll)*.05;
      a*=1.-.86*pow(clamp(length(q*vec2(.76,.82)),0.,1.),2.4);
      a*=1.-.95*ear;
      vec4 t=texture2D(label,uv); a=mix(a,t.rgb,t.a*(1.-snow*.7)); a*=rimmed;
      a+=vec3(.10,.13,.13)*smoothstep(.75,.0,length((vUv-vec2(.26,.95))*vec2(1.1,3.2)))*.55;
      a*=1.-dim;
      if(ear>.01){
        vec2 m=min(vUv,1.-vUv)*vec2(1.333,1.); float side=step(m.x,m.y), along=mix(vUv.x*1.333,vUv.y,side), d=min(m.x,m.y);
        float buzz=sin(along*46.+time*31.)*.5+sin(along*83.-time*47.)*.32+sin(along*21.+time*19.)*.4;
        float at=.085+wave*.042*buzz, line=smoothstep(.012+.010*wave,.002,abs(d-at));
        a+=vec3(.62,1.,.80)*line*ear*(.16+1.1*wave)+vec3(.20,.42,.32)*smoothstep(.16,.0,abs(d-.085))*wave*ear*.55;
      }
      a=clamp(a,0.,1.);
      if(linear>.5) a=pow(a,vec3(2.2));
      gl_FragColor=vec4(a,1.);
    }`
};

export function makeOffice() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#07060a');
  const camera = new THREE.PerspectiveCamera(50, 0.46, 0.05, 40);
  scene.add(new THREE.HemisphereLight('#8a9ac0', '#3a2620', 0.42));
  const wash = new THREE.PointLight('#8fc8bd', 9, 9, 1.8); wash.position.set(0, 1.0, 1.7); scene.add(wash);
  const top = new THREE.SpotLight('#ffc08a', 62, 0, 0.7, 0.9, 2); top.position.set(1.4, 3.4, 7.6); top.target.position.set(0, -1.6, 2.6); scene.add(top, top.target);
  const rim = new THREE.PointLight('#7fd6ff', 9, 6, 2); rim.position.set(0, -0.4, 1.9); scene.add(rim);

  const ceiling = new THREE.PointLight('#7f9fb8', 5, 7, 1.7); ceiling.position.set(0, 3.6, 1.6); scene.add(ceiling);
  const wallMap = picture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#5f6066'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) { const v = 84 + rand() * 18; g.fillStyle = `rgb(${v},${v + 1},${v + 8})`; g.fillRect(x * 256 + 3, y * 171 + 3, 250, 165); for (const [a, b] of [[18, 18], [238, 18], [18, 153], [238, 153]]) { g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(x * 256 + a, y * 171 + b, 4, 0, 7); g.fill(); } }
    speckle(g, w, h, 9000, 0.12); grime(g, w, h, 46, 0.55);
  });
  const wall = put(scene, new THREE.PlaneGeometry(11, 11), new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.9 }), 0, 0, -0.5); wall.castShadow = false;
  const floor = put(scene, new THREE.PlaneGeometry(14, 10), mat('#2a2529', { roughness: 0.6 }), 0, -4.9, 3, -PI / 2); floor.castShadow = false;

  const hemi = scene.children[0];
  const board = group(scene, -4.4, 0, -0.46);
  const tin = mat('#59645f', { roughness: 0.55, metalness: 0.45 }), hollow = mat('#1a1d1c', { roughness: 0.8 });
  soft(board, 1.12, 1.84, 0.2, 0.03, tin, 0, -0.14, 0); soft(board, 0.98, 1.7, 0.05, 0.02, hollow, 0, -0.14, 0.09);
  const door = group(board, -0.56, 0, 0.1); door.rotation.y = -1.9; soft(door, 1.08, 1.78, 0.04, 0.02, tin, 0.54, -0.14, 0);
  for (let i = 0; i < 8; i++) { const x = -0.33 + (i % 4) * 0.22, y = -0.26 - (i / 4 | 0) * 0.29; soft(board, 0.16, 0.17, 0.06, 0.01, mat('#d2ccba', { roughness: 0.6 }), x, y, 0.13); soft(board, 0.07, 0.08, 0.05, 0.01, mat('#191719'), x, y - 0.02, 0.17, 0.4); }
  const nameplate = (p, text, w, h, x, y, z, c = '#d9d2bd') => { const m = put(p, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ roughness: 0.9, map: picture(128, Math.round(128 * h / w), (g, a, b) => { g.fillStyle = c; g.fillRect(0, 0, a, b); g.fillStyle = '#2a2320'; g.font = `${b * 0.84 | 0}px Jua`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, a / 2, b * 0.54); grime(g, a, b, 5, 0.3); }) }), x, y, z); m.castShadow = false; return m; };
  for (let i = 0; i < 8; i++) nameplate(board, String(i + 1), 0.075, 0.05, -0.33 + (i % 4) * 0.22, -0.148 - (i / 4 | 0) * 0.29, 0.135);
  const spareFuse = group(board, 0.3, -0.865, 0.12); spareFuse.rotation.z = -0.07;
  soft(spareFuse, 0.16, 0.17, 0.05, 0.01, mat('#a79f8b', { roughness: 0.7 })); soft(spareFuse, 0.07, 0.08, 0.05, 0.01, mat('#191719'), 0, -0.03, 0.04, 0.4);
  [0.32, -0.26].forEach((r, i) => { const t = soft(spareFuse, 0.27, 0.042, 0.006, 0.002, mat('#b9a98a', { roughness: 0.85 }), 0, 0.03, 0.072 + i * 0.004); t.rotation.z = r; });
  nameplate(spareFuse, '10', 0.12, 0.075, 0, 0.13, 0.02);
  for (let i = 0; i < 6; i++) put(board, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.4 + i * 0.16, 0.7, 0.12), new THREE.Vector3(-0.34 + i * 0.13, 0.48, 0.17), new THREE.Vector3(-0.42 + i * 0.17, 0.3, 0.12)]), 10, 0.013, 5), mat(['#8e2a2a', '#26344f', '#c9a53a'][i % 3], { roughness: 0.6 }));
  [-0.4, 0.05, 0.3].forEach((x, i) => rod(board, 0.045, 0.045, 3, mat('#4c4f55', { roughness: 0.5, metalness: 0.5 }), x, 2.25 + i * 0.02, 0));
  soft(board, 0.5, 0.5, 0.08, 0.02, mat('#2b2f30', { roughness: 0.6 }), 0, 0.2, 0.12);
  const arm = group(board, 0, 0.2, 0.17);
  soft(arm, 0.07, 0.36, 0.06, 0.02, mat('#8b9299', { metalness: 0.7, roughness: 0.3 }), 0, 0.18, 0.02);
  pill(arm, 0.055, 0.2, mat('#b3262e', { roughness: 0.35 }), 0, 0.37, 0.03, 0, 0, PI / 2);
  const pilot = ball(board, 0.035, new THREE.MeshStandardMaterial({ color: '#ff3a24', emissive: '#ff2a14', emissiveIntensity: 0 }), 0.36, 0.52, 0.13);
  const torch = new THREE.SpotLight('#dbe6ff', 0, 0, 0.3, 0.9, 2); torch.position.set(-3.9, 0.7, 3.4); torch.target.position.set(-4.4, -0.12, -0.4); scene.add(torch, torch.target);
  const alarm = new THREE.PointLight('#ff3a22', 0, 9, 1.6); alarm.position.set(-2.4, 2.3, 4.3); scene.add(alarm);
  const reach = makeReach(); reach.root.visible = false; scene.add(reach.root);

  const bank = group(scene);
  const desk = group(scene);
  const top1 = mat('#5f4334', { roughness: 0.55 });
  soft(desk, 7, 0.16, 1.7, 0.05, top1, 0, 0, 0.55); soft(desk, 7, 1.3, 0.12, 0.03, mat('#3f2b22'), 0, -0.72, 1.3);
  const phone = group(desk, 1.2, 0.08, 0.97);
  const red = mat('#a02c2c', { roughness: 0.28 });
  soft(phone, 0.62, 0.16, 0.46, 0.06, red, 0, 0.08, 0, 0.18); const dial = rod(phone, 0.13, 0.13, 0.04, mat('#e6dcc4').clone(), 0, 0.2, 0.04, 0.18).material, ivory = dial.color.clone();
  const handset = group(phone, 0, 0.29, -0.05); pill(handset, 0.045, 0.42, red, 0, 0, 0, 0, 0, PI / 2); [-1, 1].forEach((s) => ball(handset, 0.09, red, s * 0.25, -0.04, 0, 1, 0.8, 1));
  const bulb = ball(phone, 0.045, new THREE.MeshStandardMaterial({ color: '#ffb23c', emissive: '#ff8a1c', emissiveIntensity: 0 }), -0.21, 0.088, 0.245);
  soft(phone, 0.56, 0.13, 0.03, 0.01, mat('#2a1a1a', { roughness: 0.6 }), 0, 0.085, 0.225);
  ball(phone, 0.045, mat('#5b3b22', { roughness: 0.45 }), 0.07, 0.088, 0.245);
  nameplate(phone, '1', 0.11, 0.095, -0.09, 0.087, 0.243); nameplate(phone, '10', 0.13, 0.095, 0.195, 0.087, 0.243);
  const mug = group(desk, -1.55, 0.08, 0.98); rod(mug, 0.17, 0.15, 0.36, mat('#e2d8c2', { roughness: 0.4 }), 0, 0.18, 0); ring(mug, 0.1, 0.025, mat('#e2d8c2', { roughness: 0.4 }), -0.19, 0.18, 0); rod(mug, 0.145, 0.145, 0.02, mat('#2a1710', { roughness: 0.2 }), 0, 0.355, 0);
  const plate = group(desk, -0.98, 0.08, 1.05); rod(plate, 0.24, 0.18, 0.03, mat('#cfc8b8')); const icing = mat('#d98094', { roughness: 0.4 }), dough = mat('#e3b97c', { roughness: 0.9 }); const donut = ring(plate, 0.12, 0.06, icing, 0, 0.07, 0, PI / 2); donut.castShadow = false;
  const bites = [0, 1].map((n) => { const g = group(plate, 0, 0.07, 0), arc = PI * 2 * (2 - n) / 3; g.rotation.set(PI / 2, 0, 0.5); put(g, new THREE.TorusGeometry(0.12, 0.06, 10, 24, arc), icing); [0, arc].forEach((a) => ball(g, 0.056, dough, Math.cos(a) * 0.12, sin(a) * 0.12, 0, 1, 1, 0.98)); g.traverse((o) => { o.castShadow = false; }); g.visible = false; return g; });
  const crumbs = [[-0.09, 0.05], [0.03, 0.12], [0.11, 0.02], [-0.02, -0.03], [0.06, 0.07], [-0.13, 0.1]].map(([x, z], n) => { const o = ball(plate, 0.016 + (n % 3) * 0.005, n % 2 ? icing : dough, x, 0.025, z, 1, 0.7, 1); o.castShadow = false; o.visible = false; return o; });
  const mist = picture(64, 64, (g) => { const f = g.createRadialGradient(32, 32, 2, 32, 32, 31); f.addColorStop(0, 'rgba(255,255,255,.9)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64); });
  const flare = put(phone, new THREE.PlaneGeometry(2.5, 1.7), new THREE.MeshBasicMaterial({ map: mist, color: '#ff7a24', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), 0.06, 0.2, 0.3); flare.castShadow = false; flare.receiveShadow = false; flare.visible = false;
  const cake = group(plate); cake.add(donut, ...bites);
  let eaten = 0, gulped = 0, landed = -9, set = -9, now = 0;
  const touched = { mug: -9, donut: -9, phone: -9, keys: -9, clock: -9 }, keys = [];
  const refill = () => { snack.reset(); eaten = gulped = 0; landed = set = -9; Object.keys(touched).forEach((k) => { touched[k] = -9; }); serve(); };
  const serve = () => { donut.visible = !gulped; bites.forEach((g, n) => { g.visible = gulped === n + 1; }); crumbs.forEach((o, n) => { o.visible = n < gulped * 2; }); };
  let gulp = null;
  const swallow = (what) => { gulp?.(what); if (what === 'donut' && gulped < eaten) { gulped++; serve(); } };
  const SEAT = { mug: new THREE.Vector3(-1.55, 0.08, 0.98), donut: new THREE.Vector3(0, 0, 0) };
  function carry(what, at, k, down, tip = 0) {
    const o = what === 'mug' ? mug : cake, seat = SEAT[what];
    if (at && k === undefined) { at.copy(seat).add(desk.position); at.y += what === 'mug' ? 0.18 : 0.07; if (what === 'donut') at.add(plate.position); return; }
    if (!at) { o.position.copy(seat); o.rotation.set(0, 0, 0); o.scale.setScalar(1); if (what === 'donut' && !down) { eaten = gulped; serve(); } if (down) { if (what === 'mug') landed = now; else set = now; } return; }
    const size = 1 - SNACK.shrink * k; at.sub(desk.position); if (what === 'donut') at.sub(plate.position); at.y -= (what === 'mug' ? 0.18 : 0.07) * size;
    o.position.copy(at); o.scale.setScalar(size); o.rotation.set(tip, 0, 0);
  }
  let typedLeft = false;
  function touch(what, t, left = false) { if (what === 'keys') typedLeft = left; if (what === 'mug') { if (!snack.ask('mug')) return eaten; } else if (what === 'donut' && eaten < 3) { if (snack.ask('donut')) eaten++; return eaten; } touched[what] = t; return eaten; }
  function fiddle(t) {
    now = t;
    const m = t - landed, d = t - Math.max(touched.donut, set), p = t - touched.phone, q = t - touched.keys, w = t - touched.clock, jump = p < 0.26 ? sin(p / 0.26 * PI) : 0;
    plate.rotation.z = d < 0.4 ? sin(d * 40) * 0.07 * (1 - d / 0.4) : 0; plate.position.y = 0.08 + (d < 0.16 ? sin(d / 0.16 * PI) * 0.05 : 0);
    handset.position.y = 0.29 + jump * 0.08; handset.rotation.z = jump * 0.16;
    if (!snack.busy || snack.step === 'rest') mug.rotation.z = m < 0.3 ? sin(m * 42) * 0.05 * (1 - m / 0.3) : 0;
    keys.forEach((o, n) => { const u = q - (n % 3) * 0.12, on = (n > 2) === typedLeft && u >= 0 && u < 0.11 ? 1 : 0; o.position.y = 0.14 - on * 0.022; o.material.emissiveIntensity = on * 0.55; });
    wallClock.rotation.z = w < 0.7 ? sin(w * 24) * 0.05 * (1 - w / 0.7) : 0;
  }
  soft(desk, 1.3, 0.05, 0.42, 0.02, mat('#27252c'), 0.1, 0.1, 0.9, 0.05); for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const pick = r === 2 ? [1, 3, 2, 8, 6, 7].indexOf(i) : -1; const o = soft(desk, 0.11, 0.035, 0.09, 0.012, pick >= 0 ? mat('#6d6a72', { emissive: '#cfd8dc', emissiveIntensity: 0 }).clone() : mat(r === 1 && i === 6 ? '#8e2a2a' : '#6d6a72'), -0.42 + i * 0.13, 0.14, 0.79 + r * 0.11); if (pick >= 0) keys[pick] = o; }
  const cable = mat('#0f0d11', { roughness: 0.7 });
  for (let i = 0; i < 5; i++) { const x = -1.6 + i * 0.8; put(scene, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, 1.2, -0.42), new THREE.Vector3(x + 0.2, -0.6, -0.36), new THREE.Vector3(x - 0.12, -2.4, -0.38)]), 20, 0.028, 6), cable); }

  const wallClock = group(scene, 0, 0, 0), digits = document.createElement('canvas'); digits.width = 620; digits.height = 200;
  const face = new THREE.CanvasTexture(digits); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 4;
  soft(wallClock, 1, 0.34, 0.08, 0.03, mat('#3d3743', { roughness: 0.55, metalness: 0.2 }), 0, 0, -0.045); soft(wallClock, 0.4, 0.12, 0.42, 0.02, mat('#24212a', { roughness: 0.7 }), 0, 0.09, -0.29);
  const plateGlass = put(wallClock, new THREE.PlaneGeometry(0.94, 0.28), new THREE.MeshBasicMaterial({ map: face, toneMapped: false }), 0, 0, 0); plateGlass.castShadow = false;
  let told = null;
  function tell(text, next = text, roll = 0) {
    const key = `${text}${next}${roll}`;
    if (told === key) return;
    told = key; const g = digits.getContext('2d');
    g.setTransform(2, 0, 0, 2, 0, 0); g.shadowBlur = 0; g.fillStyle = '#120b0c'; g.fillRect(0, 0, 310, 100);
    g.font = '78px Jua'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(255,120,60,.8)'; g.shadowBlur = 16; g.fillStyle = '#ff9f6b'; [...text].forEach((c, i) => { const x = 155 + (i - 2) * 50 + (i < 2 ? -4 : i > 2 ? 4 : 0), same = c === next[i]; if (c !== ' ') g.fillText(c, x, 55 - (same ? 0 : roll * 100)); if (!same) g.fillText(next[i], x, 155 - roll * 100); });
    face.needsUpdate = true;
  }
  tell('');
  const clockGlow = (k) => { plateGlass.material.color.setScalar(k); };

  const sun = new THREE.DirectionalLight('#ffbd80', 0); sun.position.set(3.4, 3.2, 5); scene.add(sun);
  const sky = new THREE.HemisphereLight('#ffe0ba', '#5a4038', 0); scene.add(sky);
  const blinds = put(scene, new THREE.PlaneGeometry(4.4, 6.4), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'precision mediump float; varying vec2 v; uniform float k; void main(){ vec2 p=vec2(v.x,v.y-(1.-v.x)*.16+(1.-k)*.12); float s=fract(p.y*15.); float bar=smoothstep(.1,.24,s)*(1.-smoothstep(.72,.86,s)); float win=smoothstep(.06,.12,v.x)*(1.-smoothstep(.88,.94,v.x))*smoothstep(.12,.18,p.y)*(1.-smoothstep(.84,.9,p.y))*(1.-(smoothstep(.485,.495,v.x)-smoothstep(.505,.515,v.x))); gl_FragColor=vec4(vec3(1.,.62,.32)*bar*win*k*.5,1.); }'
  }), 0, 0.9, -0.47); blinds.castShadow = false; blinds.visible = false;
  const morning = (k) => { sun.intensity = 1.7 * k; sky.intensity = 1.5 * k; blinds.visible = k > 0.003; blinds.material.uniforms.k.value = k; };

  const guard = makeGuard();
  scene.add(guard.root);

  scene.add(camera);
  const veil = put(camera, new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { at: { value: new THREE.Vector2() }, tel: { value: new THREE.Vector2() }, k: { value: 0 }, ratio: { value: 2 }, time: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: 'precision mediump float; varying vec2 v; uniform vec2 at,tel; uniform float k,ratio,time; void main(){ vec2 d=(v-at)*vec2(1.,ratio); float r=length(d)+sin(time*1.35)*.015; gl_FragColor=vec4(.012,.008,.016,k*.965*smoothstep(.34,.92,r)*mix(.5,1.,smoothstep(.08,.36,length((v-tel)*vec2(1.,ratio))))); }'
  }));
  veil.frustumCulled = false; veil.renderOrder = 99; veil.castShadow = false; veil.visible = false;
  function narrow(k, x, y, t) { dial.color.copy(ivory).multiplyScalar(1 - 0.47 * k); const u = veil.material.uniforms; veil.visible = k > 0.005; u.k.value = k; u.at.value.set(x, y); u.tel.value.set((layout.phone.x + layout.phone.w * 0.55) / W * 2 - 1, 1 - (layout.phone.y + layout.phone.h * 0.4) / layout.H * 2); u.ratio.value = 1 / camera.aspect; u.time.value = t; }

  const pad = aside(() => {
    const root = group(desk, 0, 0.08, 0.36), wide = 0.36, high = 0.27, paper = '#efe5c6', body = mat('#8c2431', { roughness: 0.7 });
    root.rotation.x = -0.2; soft(root, wide + 0.03, high + 0.03, 0.02, 0.008, body, 0, high / 2 + 0.01, -0.02); const prop = group(root, 0, high, -0.02); prop.rotation.x = 0.62; soft(prop, wide + 0.03, high + 0.02, 0.012, 0.006, body, 0, -high / 2, 0);
    const sheet = (p, y, z) => { const o = put(p, new THREE.PlaneGeometry(wide, high), new THREE.MeshStandardMaterial({ color: '#b3a88f', roughness: 0.95 }), 0, y, z); o.castShadow = false; return o; };
    const under = sheet(root, high / 2 + 0.01, -0.006), hinge = group(root, 0, high + 0.01, 0), top = sheet(hinge, -high / 2, 0.004), back = put(hinge, new THREE.PlaneGeometry(wide, high), mat('#d9cda9', { roughness: 0.95 }), 0, -high / 2, 0.002); back.rotation.y = PI; back.castShadow = false;
    [-0.12, -0.04, 0.04, 0.12].forEach((x) => ring(root, 0.02, 0.004, mat('#9aa1a6', { metalness: 0.7, roughness: 0.3 }), x, high + 0.012, -0.006, 0, PI / 2));
    const print = (o, n) => { o.material.map?.dispose(); o.material.map = picture(288, 216, (g, w, h) => { g.fillStyle = paper; g.fillRect(0, 0, w, h); g.fillStyle = '#a8323a'; g.fillRect(0, 0, w, 58); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff3dc'; g.font = '38px Jua'; g.fillText(say('근무'), w / 2, 32); g.fillStyle = '#3a2430'; g.font = '142px Jua'; g.fillText(n, w / 2, 142); }); o.material.needsUpdate = true; };
    return { root, hinge, wide, print, top, under, at: () => new THREE.Vector3(root.position.x, desk.position.y + root.position.y + high * 0.52, root.position.z) };
  });
  const date = (n, next) => { pad.print(pad.top, n); pad.print(pad.under, next); flip(0); };
  const flip = (u) => { pad.hinge.rotation.x = -(PI * 2 - 0.5) * u; };

  const map = makeMap(desk);

  const frames = [];
  const casing = mat('#4b4853', { roughness: 0.5, metalness: 0.25 }), inner = mat('#121015', { roughness: 0.5 });
  let layout;

  function build(L, feeds, labels) {
    frames.splice(0).forEach((f) => { bank.remove(f.node); f.screen.material.dispose(); });
    layout = L;
    L.mon.forEach((m, i) => {
      const w = m.w / 100, h = m.h / 100;
      const node = group(bank, (m.x + m.w / 2 - W / 2) / 100, (L.H / 2 - m.y - m.h / 2) / 100, 0);
      put(node, new THREE.BoxGeometry(w + 0.17, h + 0.19, 0.3), casing, 0, -0.012, -0.2);
      put(node, new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.04), inner, 0, 0, -0.04);
      const led = ball(node, 0.018, new THREE.MeshStandardMaterial({ color: '#69ff9a', emissive: '#3dff7f', emissiveIntensity: 2 }), w / 2 - 0.02, -h / 2 - 0.052, -0.04);
      const screen = put(node, new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ ...SCREEN, uniforms: { feed: { value: feeds[i] }, label: { value: labels[i] }, time: { value: i * 3.1 }, snow: { value: 0 }, dim: { value: 0 }, lines: { value: 110 }, gain: { value: 2.1 }, linear: { value: 0 }, glitch: { value: 0 }, ear: { value: 0 }, wave: { value: 0 }, id: { value: i } } }), 0, 0, 0);
      screen.castShadow = false;
      frames.push({ node, screen, led, u: screen.material.uniforms });
    });
    const c = L.clock; wallClock.position.set((c.x + c.w / 2 - W / 2) / 100, (L.H / 2 - c.y - c.h / 2) / 100, 0); wallClock.scale.set(c.w / 100, c.h / 34, 1);
    desk.position.set(0, (L.H / 2 - L.base) / 100 - 0.42, 0);
  }

  const home = new THREE.Vector3(0, 0, FAR), snack = makeSnack(guard, home, carry, swallow);
  const near = new THREE.Vector3();
  function aim(view, k, shake) {
    if (view !== null && frames[view]) {
      const m = layout.mon[view];
      const d = FAR * m.w / layout.big.w;
      const y = (layout.H / 2 - m.y - m.h / 2) / 100 - (layout.H / 2 - layout.big.y - layout.big.h / 2) / 100 * d / FAR;
      near.set((m.x + m.w / 2 - W / 2) / 100, y, d);
    } else near.copy(home);
    camera.position.lerpVectors(home, near, k);
    camera.position.x += shake[0]; camera.position.y += shake[1];
    camera.rotation.set(0, 0, 0);
  }

  function size(L) {
    camera.aspect = W / L.H;
    camera.fov = 2 * Math.atan(L.H / 200 / FAR) * 180 / PI;
    camera.updateProjectionMatrix();
  }

  function seat(pos, L, k, o) {
    const f = (FAR - CHAIR) / FAR;
    const eased = pos * (1.5 - 0.5 * pos * pos);
    const headY = L.base - L.mon[0].h * 0 - L.mon[L.mon.length - 1].h * 0.42 + 31;
    const x = eased * L.reach / 100 * f;
    guard.root.scale.setScalar(0.545);
    guard.root.position.set(x, (L.H / 2 - headY) / 100 * f - 0.045, CHAIR);
    guard.root.visible = k < 0.72;
    poseGuard(guard, o);
  }

  const sitter = () => { const q = guard.root.position, u = 100 * FAR / (FAR - q.z); return { x: W / 2 + (q.x + snack.roll) * u, y: layout.H / 2 - q.y * u, u: 0.545 * u }; };

  let glare = 0;
  function ringing(t, on, taken, behind) {
    phone.rotation.z = on ? sin(t * 60) * 0.03 * (t % 1.6 < 0.9 ? 1 : 0) : 0;
    bulb.material.emissiveIntensity = on && t % 0.8 < 0.4 ? 5 : 0;
    handset.visible = !taken;
    glare += ((on ? (t % 0.8 < 0.4 ? 1 : 0.25 + 0.25 * behind) * (0.25 + 0.75 * behind) : 0) - glare) * 0.3;
    flare.visible = glare > 0.01; flare.material.opacity = glare * 0.62;
  }

  const power = { wash: wash.intensity, top: top.intensity, rim: rim.intensity, ceiling: ceiling.intensity, hemi: hemi.intensity };
  const spot = new THREE.Vector3();
  function turn(k) {
    if (k <= 0) { camera.rotation.set(0, 0, 0); return; }
    spot.set(-4.36, -0.1, 2.75);
    camera.position.lerp(spot, k);
    camera.rotation.set(0, Math.sin(k * PI) * 0.5, 0);
  }
  function dark(k, t, sag = 0) {
    const live = (1 - k) * (1 - sag), buzz = 1 + sin(t * 9) * 0.04 - (sin(t * 0.7) * sin(t * 2.3 + 1) > 0.9 ? 0.25 : 0);
    wash.intensity = power.wash * live * buzz; top.intensity = power.top * (0.1 + 0.9 * live); rim.intensity = power.rim * live; ceiling.intensity = power.ceiling * live; hemi.intensity = power.hemi * (0.35 + 0.65 * live);
    alarm.intensity = k * (21 + sin(t * 2.2) * 3.5); torch.intensity = k * 26; pilot.material.emissiveIntensity = k > 0.1 && t % 1.1 < 0.55 ? 4 : 0.2;
  }
  const mood = makeMood(desk, { wash, top, ceiling }, power);
  const deskY = () => desk.position.y;
  const grab = new THREE.Vector3();
  let hand = 0;
  function pull(v, on, t) {
    arm.rotation.x = 1.95 * (1 - v) + 0.12;
    hand += ((on ? 1 : 0) - hand) * 0.25;
    if (hand < 0.02) return;
    grab.set(0, 0.37, 0.06).applyEuler(arm.rotation).add(arm.position).add(board.position);
    reach.root.visible = true; reach.root.scale.setScalar(0.86);
    reach.root.position.set(grab.x + 0.1 + (1 - hand) * 0.5, grab.y - 0.3 - (1 - hand) * 0.7 + (on ? sin(t * 31) * 0.004 : 0), grab.z + 0.2 + (1 - hand) * 0.4);
    reach.root.rotation.set(-0.42, 0, 0.22); reach.curl(1);
  }
  let up = 0;
  function rap(u, k, want, dt) {
    up += (want * (k > 0.85 ? 1 : 0) - up) * Math.min(1, dt * 7);
    if (up < 0.02 || hand > 0.02) { if (hand < 0.02) reach.root.visible = false; return; }
    const hit = u >= 0 && u < 1 ? Math.sin(Math.min(1, u * 1.7) * PI) : 0;
    reach.root.visible = true; reach.root.scale.setScalar(0.62);
    reach.root.position.set(camera.position.x + 0.3 - hit * 0.07, camera.position.y - 0.1 - (1 - up) * 0.9 + hit * 0.15, 0.5 - hit * 0.27);
    reach.root.rotation.set(-0.12 - hit * 0.42, 0, 0.36); reach.curl(0.55);
  }
  const expose = (on) => { flare.visible = on; bites.forEach((o) => { o.visible = on; }); crumbs.forEach((o) => { o.visible = on; }); if (!on) serve(); reach.root.visible = on; veil.visible = on; blinds.visible = on; };

  return { scene, camera, frames, guard, snack, build, aim, turn, narrow, dark, tell, clockGlow, morning, date, flip, pad, wallClock, mood, map, touch, fiddle, refill, relish: (f) => { gulp = f; }, eaten: () => eaten, deskY, pull, rap, expose, size, seat, sitter, ringing, wash, top, phone };
}
