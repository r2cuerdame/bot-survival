import * as T from '../vendor/three.module.min.js';

const col = (c) => new T.Color(c);
export const NIGHTS = [
  { name: '첫째 밤', sub: '달밤', top: '#0b1740', mid: '#1f4f86', low: '#7fc0c4', fog: '#5d9fb4', sea: '#0d3a63', foam: '#d8f1e4', peak: ['#1d6f73', '#154a68', '#2c8f7c'], moon: '#fff3cf', sun: '#e2412e', rim: '#9fe8ff', fire: '#5ff0ff', cloud: '#f3ead2' },
  { name: '둘째 밤', sub: '붉은 달', top: '#1d0a2e', mid: '#6b1d49', low: '#f0875a', fog: '#c35d56', sea: '#3a1240', foam: '#ffd3a6', peak: ['#5c1f52', '#3a1645', '#8c2f55'], moon: '#ff7a55', sun: '#ffd07a', rim: '#ffc07a', fire: '#ffd95f', cloud: '#ffd9b8' },
  { name: '셋째 밤', sub: '눈밤', top: '#131c33', mid: '#4a6791', low: '#dfeaf2', fog: '#b7cbdd', sea: '#2a4668', foam: '#ffffff', peak: ['#8aa7c0', '#5f7f9f', '#c3d6e3'], moon: '#ffffff', sun: '#e2412e', rim: '#ffffff', fire: '#8df5c8', cloud: '#ffffff' },
];

export const shared = {
  fog: { value: col('#5d9fb4') }, rim: { value: col('#9fe8ff') }, time: { value: 0 }, fire: { value: col('#5ff0ff') },
};

export const paint = (more = {}) => new T.ShaderMaterial({
  side: more.side ?? T.FrontSide,
  uniforms: { fogColor: shared.fog, rimColor: shared.rim, flash: { value: 0 }, map: { value: more.map || null }, useMap: { value: more.map ? 1 : 0 }, glow: { value: more.glow ?? 0 }, far: { value: more.far ?? 85 } },
  vertexShader: `
    attribute vec3 tint; varying vec3 vC; varying vec3 vN; varying vec3 vP; varying vec2 vU; varying float vZ;
    void main(){
      vec4 p = vec4(position,1.); vec3 n = normal;
      #ifdef USE_INSTANCING
        p = instanceMatrix*p; n = mat3(instanceMatrix)*n;
      #endif
      vec4 m = modelViewMatrix*p; vC=tint; vU=uv; vN=normalize(normalMatrix*n); vP=normalize(-m.xyz); vZ=-m.z; gl_Position=projectionMatrix*m; }`,
  fragmentShader: `
    uniform vec3 fogColor, rimColor; uniform float flash, useMap, glow, far; uniform sampler2D map; varying vec3 vC; varying vec3 vN; varying vec3 vP; varying vec2 vU; varying float vZ;
    void main(){
      vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.); vec3 c = vC;
      if(useMap>.5){ vec4 t=texture2D(map,vU); if(t.a<.4) discard; c*=t.rgb; }
      float d = dot(n, normalize(vec3(.35,.8,.45)));
      float s = smoothstep(-.12,.02,d)*.5 + smoothstep(.45,.55,d)*.5;
      vec3 o = c*mix(vec3(.42,.46,.72), vec3(1.06,1.03,.98), s);
      o = mix(o, c*1.25, glow);
      float r = pow(1.-max(dot(n,normalize(vP)),0.),3.);
      o += rimColor*smoothstep(.25,.6,r)*.5;
      o = mix(o, fogColor, smoothstep(26.,far,vZ)*.92);
      o = mix(o, vec3(1.,.98,.88), flash);
      gl_FragColor = vec4(o,1.);
      #include <colorspace_fragment>
    }`,
});

export const ink = (w = 0.045) => new T.ShaderMaterial({
  side: T.BackSide, uniforms: { fogColor: shared.fog, w: { value: w } },
  vertexShader: `uniform float w; varying float vZ; void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
    #endif
    vec4 m=modelViewMatrix*p; vec3 q=normalize(normalMatrix*n); vZ=-m.z; m.xyz+=q*w*(.7+vZ*.035); gl_Position=projectionMatrix*m; }`,
  fragmentShader: `uniform vec3 fogColor; varying float vZ; void main(){ gl_FragColor=vec4(mix(vec3(.035,.03,.075),fogColor,smoothstep(26.,85.,vZ)*.9),1.);
    #include <colorspace_fragment>
  }`,
});

export const mat = (p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...(Array.isArray(s) ? s : [s, s, s])));

export const merge = (list) => {
  const P = [], N = [], C = [], V = [];
  for (const [geo, c, m] of list) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    if (m) g.applyMatrix4(m);
    const k = col(c), n = g.attributes.position.count;
    P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array);
    if (g.attributes.uv) V.push(...g.attributes.uv.array); else for (let i = 0; i < n; i++) V.push(0, 0);
    for (let i = 0; i < n; i++) C.push(k.r, k.g, k.b);
  }
  const o = new T.BufferGeometry();
  o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  o.setAttribute('uv', new T.Float32BufferAttribute(V, 2)); o.setAttribute('tint', new T.Float32BufferAttribute(C, 3));
  return o;
};

export const art = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
};

const ball = (a = 14, b = 10) => new T.SphereGeometry(1, a, b);
const cone = (n = 10) => new T.ConeGeometry(1, 1, n);
const tube = (a, b, h, n = 14) => new T.CylinderGeometry(a, b, h, n);

export const foxGeo = () => merge([
  [ball(18, 12), '#fff7ea', mat([0, 0.02, -0.1], [0.1, 0, 0], [0.36, 0.36, 0.72])],
  [ball(16, 12), '#fff7ea', mat([0, 0.16, -0.7], [0, 0, 0], [0.34, 0.36, 0.38])],
  [ball(18, 14), '#fffaf0', mat([0, 0.52, -1.02], [0, 0, 0], [0.4, 0.35, 0.36])],
  [cone(12), '#fffaf0', mat([0, 0.44, -1.45], [-1.57, 0, 0], [0.19, 0.42, 0.15])],
  [ball(8, 6), '#241a33', mat([0, 0.46, -1.66], [0, 0, 0], 0.055)],
  [cone(4), '#fffaf0', mat([-0.27, 0.95, -0.98], [0.05, 0.5, 0.24], [0.19, 0.56, 0.12])],
  [cone(4), '#fffaf0', mat([0.27, 0.95, -0.98], [0.05, -0.5, -0.24], [0.19, 0.56, 0.12])],
  [cone(4), '#e2412e', mat([-0.345, 1.16, -0.99], [0.05, 0.5, 0.24], [0.1, 0.24, 0.075])],
  [cone(4), '#e2412e', mat([0.345, 1.16, -0.99], [0.05, -0.5, -0.24], [0.1, 0.24, 0.075])],
  [new T.TorusGeometry(0.33, 0.065, 8, 20), '#d6322a', mat([0, 0.3, -0.84], [0.55, 0, 0])],
  [ball(10, 8), '#ffc637', mat([0, -0.05, -1.05], [0, 0, 0], 0.1)],
  [new T.CapsuleGeometry(0.095, 0.5, 3, 8), '#fff1de', mat([-0.24, -0.26, -0.98], [-1.1, 0, 0.12])],
  [new T.CapsuleGeometry(0.095, 0.5, 3, 8), '#fff1de', mat([0.24, -0.26, -0.98], [-1.1, 0, -0.12])],
  [new T.CapsuleGeometry(0.105, 0.55, 3, 8), '#fff1de', mat([-0.26, -0.3, 0.35], [1.2, 0, -0.15])],
  [new T.CapsuleGeometry(0.105, 0.55, 3, 8), '#fff1de', mat([0.26, -0.3, 0.35], [1.2, 0, 0.15])],
  [ball(8, 6), '#3a2540', mat([-0.3, -0.38, -1.28], [0, 0, 0], [0.11, 0.1, 0.13])],
  [ball(8, 6), '#3a2540', mat([0.3, -0.38, -1.28], [0, 0, 0], [0.11, 0.1, 0.13])],
]);

export const lanternGeo = () => merge([
  [tube(0.52, 0.62, 0.62, 12), '#ff4a34', mat([0, 0.32, 0])],
  [tube(0.62, 0.5, 0.62, 12), '#2f7bff', mat([0, -0.3, 0])],
  [tube(0.64, 0.64, 0.09, 12), '#ffd65a', mat([0, 0.01, 0])],
  [tube(0.3, 0.6, 0.16, 12), '#1f7a5c', mat([0, 0.7, 0])],
  [tube(0.52, 0.3, 0.12, 12), '#1f7a5c', mat([0, -0.66, 0])],
  [ball(8, 6), '#ffd65a', mat([0, 0.86, 0], [0, 0, 0], 0.13)],
  [cone(8), '#ff3b2f', mat([0, -1.05, 0], [0, 0, 0], [0.12, 0.62, 0.12])],
]);

export const kiteMap = () => art(256, 320, (c, w, h) => {
  c.fillStyle = '#fbf3df'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#13294f'; c.fillRect(0, 0, w, 74);
  c.fillStyle = '#d8342a'; c.beginPath(); c.moveTo(0, h); c.lineTo(w / 2, h - 96); c.lineTo(w, h); c.fill();
  c.fillStyle = '#1d8a6b'; c.fillRect(0, 74, 22, h); c.fillRect(w - 22, 74, 22, h);
  c.strokeStyle = '#ffcb3d'; c.lineWidth = 9; c.beginPath(); c.moveTo(0, 78); c.lineTo(w, 78); c.stroke();
  c.fillStyle = '#ffcb3d'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(28 + i * 50, 36, 13, 0, 7); c.fill(); }
  c.lineWidth = 16; c.strokeStyle = '#d8342a'; c.beginPath(); c.arc(w / 2, 158, 56, 0, 7); c.stroke();
  c.strokeStyle = '#13294f'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8);
  c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(w / 2, 158, 46, 0, 7); c.fill();
});

export const maskMap = () => art(512, 512, (c) => {
  c.fillStyle = '#b8281f'; c.fillRect(0, 0, 512, 512);
  const g = c.createRadialGradient(256, 210, 40, 256, 256, 270);
  g.addColorStop(0, '#ff6a3c'); g.addColorStop(1, '#a51d1c'); c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  const both = (f) => { f(); c.save(); c.translate(512, 0); c.scale(-1, 1); f(); c.restore(); };
  both(() => {
    c.fillStyle = '#17112a'; c.beginPath(); c.moveTo(90, 178); c.quadraticCurveTo(160, 92, 236, 188); c.quadraticCurveTo(160, 142, 90, 178); c.fill();
    c.fillStyle = '#fff6da'; c.beginPath(); c.ellipse(168, 226, 56, 40, 0.2, 0, 7); c.fill();
    c.fillStyle = '#ffcb3d'; c.beginPath(); c.arc(178, 228, 27, 0, 7); c.fill();
    c.fillStyle = '#17112a'; c.beginPath(); c.arc(180, 229, 14, 0, 7); c.fill();
    c.strokeStyle = '#17112a'; c.lineWidth = 9; c.beginPath(); c.ellipse(168, 226, 56, 40, 0.2, 0, 7); c.stroke();
    c.strokeStyle = '#ffcb3d'; c.lineWidth = 10; c.beginPath(); c.arc(112, 330, 32, 0.4, 5.4); c.stroke();
  });
  c.fillStyle = '#ff8a55'; c.beginPath(); c.moveTo(256, 190); c.lineTo(312, 308); c.quadraticCurveTo(256, 336, 200, 308); c.fill();
  c.lineWidth = 8; c.strokeStyle = '#17112a'; c.stroke();
  c.fillStyle = '#17112a'; c.beginPath(); c.moveTo(136, 356); c.quadraticCurveTo(256, 400, 376, 356); c.quadraticCurveTo(350, 470, 256, 470); c.quadraticCurveTo(162, 470, 136, 356); c.fill();
  c.fillStyle = '#fff6da';
  for (let i = 0; i < 6; i++) c.fillRect(178 + i * 27, 376 + (i === 2 || i === 3 ? 6 : 0), 22, 26);
  c.beginPath(); c.moveTo(160, 368); c.lineTo(186, 374); c.lineTo(170, 436); c.fill(); c.beginPath(); c.moveTo(352, 368); c.lineTo(326, 374); c.lineTo(342, 436); c.fill();
  c.fillStyle = '#1d8a6b'; c.beginPath(); c.arc(256, 112, 30, 0, 7); c.fill(); c.strokeStyle = '#ffcb3d'; c.lineWidth = 9; c.stroke();
});

export const maskGeo = () => {
  const g = new T.PlaneGeometry(2.7, 3, 12, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 1.35, y = p.getY(i) / 1.5;
    const a = Math.atan2(y, x), m = Math.max(Math.abs(x), Math.abs(y)), q = m ? m / Math.max(Math.hypot(x, y), 1e-6) : 1;
    p.setXYZ(i, Math.cos(a) * Math.hypot(x, y) * q * 1.35, Math.sin(a) * Math.hypot(x, y) * q * 1.55, (1 - (m * m)) * 0.75);
  }
  g.computeVertexNormals();
  return merge([[g, '#ffffff']]);
};
export const maskTrim = () => merge([
  [cone(8), '#ffe9b0', mat([-0.72, 1.62, 0], [0, 0, 0.35], [0.2, 0.9, 0.2])],
  [cone(8), '#ffe9b0', mat([0.72, 1.62, 0], [0, 0, -0.35], [0.2, 0.9, 0.2])],
  ...Array.from({ length: 13 }, (_, i) => { const a = -0.9 + i / 12 * (Math.PI + 1.8); return [cone(6), i % 2 ? '#13294f' : '#1d8a6b', mat([Math.cos(a) * 1.42, Math.sin(a) * 1.6, -0.25], [0, 0, a - 1.57], [0.24, 0.8, 0.14])]; }),
]);

export const impGeo = () => merge([
  [ball(14, 10), '#3f6cff', mat([0, 0, 0], [0, 0, 0], 0.72)],
  [cone(8), '#ffe9b0', mat([0, 0.86, 0], [0.1, 0, 0], [0.17, 0.62, 0.17])],
  [ball(10, 8), '#fff6da', mat([-0.27, 0.12, 0.56], [0, 0, 0], [0.2, 0.25, 0.13])],
  [ball(10, 8), '#fff6da', mat([0.27, 0.12, 0.56], [0, 0, 0], [0.2, 0.25, 0.13])],
  [ball(8, 6), '#17112a', mat([-0.24, 0.08, 0.69], [0, 0, 0], 0.09)],
  [ball(8, 6), '#17112a', mat([0.24, 0.08, 0.69], [0, 0, 0], 0.09)],
  [new T.BoxGeometry(0.62, 0.15, 0.1), '#17112a', mat([0, -0.3, 0.63])],
  [cone(4), '#fff6da', mat([-0.17, -0.25, 0.68], [0, 0, 0], [0.07, 0.2, 0.05])],
  [cone(4), '#fff6da', mat([0.17, -0.25, 0.68], [0, 0, 0], [0.07, 0.2, 0.05])],
  [tube(0.13, 0.2, 1, 8), '#8a4b22', mat([0.92, 0.1, 0.1], [0.3, 0, -0.5])],
]);

export const bodyGeo = () => merge([
  [ball(14, 10), '#12877a', mat([0, 0, 0], [0, 0, 0], [1, 0.98, 1.15])],
  [ball(12, 8), '#ffd98a', mat([0, -0.3, 0], [0, 0, 0], [0.82, 0.8, 1.08])],
  [cone(4), '#e2412e', mat([0, 1.1, 0.1], [0.5, 0, 0], [0.16, 0.95, 0.5])],
  ...[-1, 1].flatMap((s) => [-0.45, 0.45].map((z) => [cone(5), '#35c7a3', mat([s * 0.86, 0.38, z], [0.5, 0, -s * 1.0], [0.24, 0.5, 0.1])])),
  [new T.TorusGeometry(0.93, 0.07, 6, 18), '#13294f', mat([0, 0, 0.62])],
]);

export const headGeo = () => merge([
  [ball(16, 12), '#12877a', mat([0, 0.15, 0], [0, 0, 0], [1.15, 0.95, 1.25])],
  [ball(14, 10), '#12877a', mat([0, 0.12, 1.25], [0, 0, 0], [0.8, 0.46, 0.95])],
  [ball(12, 8), '#ffd98a', mat([0, -0.62, 0.85], [0.32, 0, 0], [0.68, 0.24, 1.1])],
  [ball(12, 8), '#a51d1c', mat([0, -0.27, 1.05], [0.15, 0, 0], [0.64, 0.26, 0.9])],
  ...[-1, 1].flatMap((s) => [
    [ball(12, 10), '#ffe14a', mat([s * 0.62, 0.62, 0.82], [0, 0, 0], 0.32)],
    [ball(8, 6), '#17112a', mat([s * 0.64, 0.62, 1.1], [0, 0, 0], [0.09, 0.2, 0.08])],
    [cone(8), '#ffe9b0', mat([s * 0.62, 1.55, -0.35], [-0.75, 0, -s * 0.3], [0.17, 1.5, 0.17])],
    [cone(6), '#ffe9b0', mat([s * 0.86, 1.75, -0.2], [0, 0, -s * 1.0], [0.1, 0.6, 0.1])],
    [cone(5), '#fff6da', mat([s * 0.5, -0.3, 1.85], [3.14, 0, 0], [0.12, 0.5, 0.12])],
    [cone(5), '#fff6da', mat([s * 0.56, -0.25, 1.3], [3.14, 0, 0], [0.09, 0.3, 0.09])],
    [ball(8, 6), '#13294f', mat([s * 0.3, 0.45, 2.02], [0, 0, 0], 0.13)],
    [cone(6), '#e2412e', mat([s * 1.2, 0.25, -0.5], [-1.2, 0, -s * 0.9], [0.36, 1.5, 0.14])],
    [cone(6), '#e2412e', mat([s * 1.1, -0.35, -0.6], [-1.2, 0, -s * 1.6], [0.3, 1.2, 0.12])],
  ]),
  [cone(6), '#e2412e', mat([0, 1.35, -0.7], [-0.9, 0, 0], [0.25, 1.6, 0.4])],
  [ball(12, 10), '#ffffff', mat([0, -0.08, 2.0], [0, 0, 0], 0.26)],
]);

export const gateGeo = () => {
  const red = '#e2331f', L = [];
  for (const s of [-1, 1]) { L.push([tube(0.16, 0.2, 9, 10), red, mat([s * 1.7, -1.6, 0])]); L.push([tube(0.27, 0.3, 0.5, 10), '#f3ead2', mat([s * 1.7, -5.6, 0])]); }
  L.push([tube(0.12, 0.12, 4.6, 8), red, mat([0, 2.5, 0], [0, 0, 1.57])], [tube(0.12, 0.12, 4.6, 8), red, mat([0, 1.75, 0], [0, 0, 1.57])]);
  for (let i = -5; i <= 5; i++) L.push([tube(0.05, 0.05, i ? 1.7 : 2.1, 6), red, mat([i * 0.38, i ? 2.6 : 2.8, 0])], [cone(6), '#ffd65a', mat([i * 0.38, i ? 3.55 : 3.98, 0], [0, 0, 0], [0.09, 0.3, 0.09])]);
  L.push([new T.TorusGeometry(0.34, 0.09, 8, 20), '#ffd65a', mat([0, 2.12, 0.12])], [ball(10, 8), '#2f7bff', mat([0, 2.12, 0.1], [0, 0, 0], [0.24, 0.24, 0.1])]);
  return merge(L);
};

export const rockGeo = () => {
  const L = [], put = (x, y, z, w, h, c) => { const g = new T.CylinderGeometry(w * 0.45, w, h, 7, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.sin(p.getY(i) * 3.1 + x) * 0.16 + 1; p.setX(i, p.getX(i) * a); p.setZ(i, p.getZ(i) * a); } g.computeVertexNormals(); L.push([g, c, mat([x, y, z])]); };
  put(0, 1.8, 0, 1.6, 6.4, '#1c6b70'); put(1.4, 0.5, 0.3, 1, 4, '#2c8f7c'); put(-1.3, 0.1, 0.4, 0.9, 3, '#154a68');
  L.push([tube(0.13, 0.2, 2.2, 7), '#c9502c', mat([0.35, 5.8, 0], [0, 0, -0.35])], [tube(0.09, 0.13, 1.4, 7), '#c9502c', mat([-0.1, 6.6, 0], [0, 0, 0.75])]);
  for (const [x, y, r] of [[1.0, 6.95, 0.95], [-0.7, 7.15, 0.8], [0.25, 7.7, 0.85], [1.75, 6.3, 0.62]]) L.push([ball(9, 6), '#1b7a4b', mat([x, y, 0], [0, 0, 0], [r, r * 0.4, r * 0.8])]);
  return merge(L);
};

export const backdrop = (N, W = 1024, H = 1000) => art(W, H, (c) => {
  const base = H * 0.94, g = c.createLinearGradient(0, 0, 0, base);
  g.addColorStop(0, N.top); g.addColorStop(0.55, N.mid); g.addColorStop(1, N.low); c.fillStyle = g; c.fillRect(0, 0, W, H);
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  c.fillStyle = '#fff'; for (let i = 0; i < 170; i++) { c.globalAlpha = 0.25 + r() * 0.7; const y = r() * base * 0.62; c.beginPath(); c.arc(r() * W, y, 0.7 + r() * 1.5, 0, 7); c.fill(); } c.globalAlpha = 1;
  const orb = (x, y, R, k) => { const q = c.createRadialGradient(x, y, R * 0.9, x, y, R * 3); q.addColorStop(0, k + 'aa'); q.addColorStop(0.3, k + '33'); q.addColorStop(1, k + '00'); c.fillStyle = q; c.fillRect(x - R * 3, y - R * 3, R * 6, R * 6); c.fillStyle = k; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); };
  orb(W * 0.71, H * 0.36, 74, N.moon); orb(W * 0.27, H * 0.43, 44, N.sun);
  const peak = (x, w, h, k, lift) => {
    const shape = (q) => { const hh = h * q, ww = w * (0.35 + 0.65 * q); c.beginPath(); c.moveTo(x - ww, base + 30); c.bezierCurveTo(x - ww * 0.72, base - hh * 0.45, x - ww * 0.42, base - hh * 0.55, x - ww * 0.3, base - hh * 0.86); c.quadraticCurveTo(x, base - hh * 1.13, x + ww * 0.3, base - hh * 0.86); c.bezierCurveTo(x + ww * 0.42, base - hh * 0.55, x + ww * 0.72, base - hh * 0.45, x + ww, base + 30); c.closePath(); };
    shape(1); const q = c.createLinearGradient(0, base - h, 0, base); q.addColorStop(0, k); q.addColorStop(0.75, lift); q.addColorStop(1, N.low); c.fillStyle = q; c.fill();
    c.save(); shape(1); c.clip();
    for (let i = 1; i < 7; i++) { c.save(); shape(1 - i * 0.13); c.strokeStyle = i % 2 ? '#ffffff3c' : '#06122a50'; c.lineWidth = i % 2 ? 3 : 5; c.stroke(); c.restore(); }
    c.fillStyle = '#ffffffc0'; if (h > 260) { c.fillRect(x + w * 0.24, base - h * 0.5, 7, h * 0.55); c.fillStyle = '#ffffff60'; c.fillRect(x + w * 0.24 + 11, base - h * 0.47, 3, h * 0.5); }
    c.restore(); shape(1); c.strokeStyle = '#0a1330'; c.lineWidth = 4; c.stroke();
  };
  for (let i = 0; i < 8; i++) peak(i * W / 7, 110, 150 + (i * 53 % 80), N.peak[1], N.mid);
  peak(W * 0.1, 120, 270, N.peak[2], N.peak[0]); peak(W * 0.9, 120, 270, N.peak[2], N.peak[0]);
  peak(W * 0.29, 125, 330, N.peak[0], N.peak[2]); peak(W * 0.71, 125, 330, N.peak[0], N.peak[2]); peak(W * 0.5, 165, 450, N.peak[0], N.peak[2]);
  const f = c.createLinearGradient(0, base - 90, 0, base + 10); f.addColorStop(0, N.fog + '00'); f.addColorStop(1, N.fog); c.fillStyle = f; c.fillRect(0, base - 90, W, 100); c.fillStyle = N.fog; c.fillRect(0, base + 9, W, H);
});

export const cloudMap = () => art(512, 256, (c) => {
  const blob = (x, y, R) => { c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); };
  c.fillStyle = '#fff'; c.beginPath(); c.roundRect(60, 140, 392, 46, 23); c.fill(); c.beginPath(); c.roundRect(20, 176, 260, 26, 13); c.fill();
  [[130, 128, 48], [212, 100, 66], [306, 110, 56], [382, 134, 42]].forEach((q) => blob(...q));
  c.strokeStyle = '#7d8fb8'; c.lineWidth = 9; c.lineCap = 'round';
  const curl = (x, y, R, d) => { c.beginPath(); for (let a = 0; a < 9; a += 0.2) { const q = R * (1 - a / 10); c.lineTo(x + Math.cos(a * d + 2) * q, y + Math.sin(a * d + 2) * q); } c.stroke(); };
  curl(212, 104, 46, 1); curl(306, 114, 37, -1); curl(130, 132, 30, 1); curl(382, 137, 26, -1);
});

export const dot = () => art(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.25, '#ffffffcc'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
