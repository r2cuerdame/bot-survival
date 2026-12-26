import { W } from './core.js'
export const HUES = [[1, .3, .26], [1, .56, .16], [1, .36, .64], [1, .76, .28], [.72, .42, 1], [1, .3, .86], [.55, .78, 1]]
export const LIME = [.66, 1, .36]
const VS = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}'
const H = 'precision highp float;varying vec2 v;'
const SPV = 'attribute vec2 p;attribute vec2 u;attribute vec4 c;uniform vec2 s;varying vec2 q;varying vec4 k;void main(){q=u;k=c;gl_Position=vec4(p.x/s.x*2.-1.,1.-p.y/s.y*2.,0.,1.);}'
const SPF = 'precision mediump float;varying vec2 q;varying vec4 k;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,q)*k;}'
const FADE = H + 'uniform sampler2D t;uniform float f;uniform vec2 o;void main(){gl_FragColor=vec4(max(texture2D(t,v+o).rgb*f-.0045,0.),1.);}'
const BLUR = H + 'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.2;c+=(texture2D(t,v+d).rgb+texture2D(t,v-d).rgb)*.17;c+=(texture2D(t,v+d*2.2).rgb+texture2D(t,v-d*2.2).rgb)*.12;c+=(texture2D(t,v+d*3.6).rgb+texture2D(t,v-d*3.6).rgb)*.075;c+=(texture2D(t,v+d*5.2).rgb+texture2D(t,v-d*5.2).rgb)*.035;gl_FragColor=vec4(c,1.);}'
const SKY = H + `uniform sampler2D t,b,c;uniform vec2 s;uniform float T,wl,bl,act;uniform vec4 L[4];uniform vec3 K[4];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
vec3 sky(vec2 p){float y=clamp(p.y/wl,0.,1.);
vec3 a=mix(vec3(.012,.016,.055),vec3(.02,.01,.06),act),m=mix(vec3(.05,.05,.15),vec3(.10,.03,.13),act),z=mix(vec3(.17,.12,.23),vec3(.26,.08,.17),act);
vec3 c=mix(a,m,smoothstep(0.,.65,y));c=mix(c,z,smoothstep(.62,1.,y));
vec2 g=floor(p/5.);float r=h(g);vec2 e=fract(p/5.)-.5;c+=step(.988,r)*smoothstep(.22,0.,length(e))*(.35+.3*sin(T*1.7+r*900.))*(1.-y);
float w=n(p*.011+vec2(T*.03,0.))*.6+n(p*.026+vec2(T*.05,-T*.01))*.4;
c+=w*w*vec3(.05,.045,.08)*(.3+y);
for(int i=0;i<4;i++){float d=length(p-L[i].xy);c+=K[i]*L[i].w*(exp(-d/90.)*.55+exp(-d/260.)*.2)*(.45+w*1.1);}
return c;}
vec3 seen(vec2 p){vec2 q=vec2(p.x/s.x,1.-p.y/s.y);vec4 ct=texture2D(c,vec2(p.x/s.x,(p.y-(wl-130.))/134.));vec3 k=sky(p);
if(p.y>wl-130.&&p.y<wl+4.){vec3 rim=vec3(0.);for(int i=0;i<4;i++)rim+=K[i]*L[i].w*exp(-length(p-L[i].xy)/340.)*.13;k=mix(k,ct.rgb+rim*ct.a,ct.a);}
return k+texture2D(t,q).rgb*.95+texture2D(b,q).rgb*(1.15+bl*.5);}
void main(){vec2 p=vec2(v.x*s.x,(1.-v.y)*s.y);vec3 c;
if(p.y<wl)c=seen(p);else{float d=(p.y-wl)/(s.y-wl);float r=sin(p.y*.55-T*2.4+sin(p.x*.035+T)*2.)*(1.+d*7.)+(n(vec2(p.x*.06,p.y*.3-T*1.5))-.5)*(5.+d*16.);
vec2 q=vec2(clamp(p.x+r,1.,s.x-1.),wl-(p.y-wl)*2.1-2.);c=seen(q)*vec3(.5,.56,.72)*(1.-d*.45);c+=vec3(.03,.045,.085)*(1.-d);c+=smoothstep(.93,1.,n(vec2(p.x*.05,p.y*.6-T*2.)))*.05;}
float vg=length((v-.5)*vec2(.9,.75));c*=1.-vg*vg*.75;c+=vec3(.10,.2,.04)*bl*smoothstep(.32,.75,vg);
c=c/(1.+max(max(c.r,c.g),c.b)*.22)*1.12;gl_FragColor=vec4(c,1.);}`

const CELL = 128
const paint = (n, f) => { const c = document.createElement('canvas'); c.width = CELL * 8; c.height = CELL * 4; const x = c.getContext('2d'); f.forEach((d, i) => { x.save(); x.beginPath(); x.rect(i % 8 * CELL + 2, Math.floor(i / 8) * CELL + 2, CELL - 4, CELL - 4); x.clip(); x.translate((i % 8 + .5) * CELL, (Math.floor(i / 8) + .5) * CELL); d(x); x.restore() }); return c }
const radial = (x, r, stops) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([a, c]) => g.addColorStop(a, c)); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill() }
const NAVY = '#070818', cloth = x => { const g = x.createLinearGradient(0, -34, 0, 44); g.addColorStop(0, '#4d4878'); g.addColorStop(.22, '#2a2749'); g.addColorStop(.5, '#111126'); g.addColorStop(1, NAVY); return g }
const body = (x, arms, extra) => { x.translate(0, 14); const c = cloth(x); x.lineCap = 'round'; arms.forEach(a => { x.beginPath(); x.moveTo(a[0], 26); x.quadraticCurveTo(a[1], 4, a[2], a[3]); x.lineWidth = 8.5; x.strokeStyle = c; x.stroke(); x.fillStyle = '#4d4878'; x.beginPath(); x.arc(a[2], a[3] - 2, 5.4, 0, 7); x.fill() }); x.fillStyle = c; x.beginPath(); x.moveTo(-33, 60); x.bezierCurveTo(-34, 22, -24, 15, -8, 13); x.lineTo(8, 13); x.bezierCurveTo(24, 15, 34, 22, 33, 60); x.fill(); x.save(); x.beginPath(); x.ellipse(0, -3, 15, 17.5, 0, 0, 7); x.fill(); x.restore(); x.strokeStyle = 'rgba(190,180,240,.5)'; x.lineWidth = 2; x.beginPath(); x.ellipse(0, -3, 14.4, 17, 0, 3.7, 5.7); x.stroke(); extra?.(x) }
export const S = { glow: 0, core: 1, ring: 2, star: 3, wing: 4, fly: 5, dot: 6, mark: 7, p0: 8, p1: 9, p2: 10, p3: 11, petal: 12, shade: 13, heart: 14, face: 15, bug2: 16, seed: 17, lantern: 18, barge: 19 }
const ATLAS = [
  x => radial(x, 62, [[0, 'rgba(255,255,255,1)'], [.18, 'rgba(255,255,255,.55)'], [.45, 'rgba(255,255,255,.14)'], [1, 'rgba(255,255,255,0)']]),
  x => radial(x, 40, [[0, '#fff'], [.72, '#fff'], [.88, 'rgba(255,255,255,.85)'], [1, 'rgba(255,255,255,0)']]),
  x => { x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 54, 0, 7); x.stroke() },
  x => { x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 9 : 58, a = i / 8 * 6.283; x.lineTo(Math.cos(a) * r, Math.sin(a) * r) } x.fill() },
  x => { x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.ellipse(0, -26, 17, 34, 0, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); x.beginPath(); x.moveTo(0, 4); x.lineTo(0, -52); x.stroke() },
  x => { x.fillStyle = '#d8ff9a'; x.beginPath(); x.ellipse(0, 24, 20, 27, 0, 0, 7); x.fill(); x.fillStyle = '#fbffe8'; x.beginPath(); x.ellipse(0, 28, 11, 16, 0, 0, 7); x.fill(); x.fillStyle = '#2b2140'; x.beginPath(); x.ellipse(0, -4, 17, 15, 0, 0, 7); x.fill(); x.beginPath(); x.arc(0, -24, 19, 0, 7); x.fill(); x.strokeStyle = '#2b2140'; x.lineWidth = 4; x.lineCap = 'round'; [-1, 1].forEach(s => { x.beginPath(); x.moveTo(s * 7, -38); x.quadraticCurveTo(s * 10, -54, s * 20, -56); x.stroke() }); x.fillStyle = '#fff'; [-1, 1].forEach(s => { x.beginPath(); x.arc(s * 8, -25, 6.6, 0, 7); x.fill() }); x.fillStyle = '#1b1430'; [-1, 1].forEach(s => { x.beginPath(); x.arc(s * 8, -27, 3.4, 0, 7); x.fill() }) },
  x => { x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 50, 0, 7); x.fill() },
  x => { x.strokeStyle = '#fff'; x.lineWidth = 6; x.lineCap = 'round'; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(0, 0, 48, i * 1.571 + .3, i * 1.571 + 1.27); x.stroke() } },
  x => body(x, []),
  x => body(x, [[-22, -34, -30, -40], [22, 34, 30, -40]]),
  x => body(x, [[20, 36, 24, -30]], x => { x.fillStyle = '#20203a'; x.fillRect(17, -44, 14, 22); x.fillStyle = '#9fc4ff'; x.fillRect(19, -42, 10, 18); x.fillStyle = '#ffcf8a'; x.beginPath(); x.arc(24, -35, 3, 0, 7); x.fill() }),
  x => body(x, [[22, 38, 22, -42]]),
  x => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, 52); x.bezierCurveTo(-40, 14, -30, -46, 0, -54); x.bezierCurveTo(30, -46, 40, 14, 0, 52); x.fill(); x.strokeStyle = 'rgba(120,60,90,.4)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 46); x.lineTo(0, -30); x.stroke() },
  x => radial(x, 62, [[0, 'rgba(255,255,255,1)'], [.6, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]),
  x => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, 46); x.bezierCurveTo(-70, 0, -46, -54, 0, -24); x.bezierCurveTo(46, -54, 70, 0, 0, 46); x.fill() },
  x => { x.fillStyle = '#fff3cf'; x.beginPath(); x.arc(0, 0, 50, 0, 7); x.fill(); x.fillStyle = '#3a1530'; [-1, 1].forEach(s => { x.beginPath(); x.moveTo(s * 34, -20); x.lineTo(s * 8, -8); x.lineTo(s * 12, 6); x.lineTo(s * 30, 2); x.fill() }); x.beginPath(); x.arc(0, 18, 20, .15, 2.99); x.fill(); x.fillStyle = '#fff'; x.fillRect(-12, 20, 8, 7); x.fillRect(4, 20, 8, 7) },
  x => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, 24, 22, 30, 0, 0, 7); x.fill(); x.fillStyle = '#2b2140'; x.beginPath(); x.arc(0, -22, 21, 0, 7); x.fill(); x.strokeStyle = '#2b2140'; x.lineWidth = 4; x.lineCap = 'round'; [-1, 1].forEach(s => { x.beginPath(); x.moveTo(s * 7, -38); x.quadraticCurveTo(s * 12, -56, s * 24, -52); x.stroke() }); x.fillStyle = '#f2ff9e'; [-1, 1].forEach(s => { x.beginPath(); x.moveTo(s * 18, -34); x.lineTo(s * 3, -24); x.lineTo(s * 15, -18); x.fill() }); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, -13, 9, 0, 3.14); x.fill() },
  x => { x.fillStyle = '#3a2b46'; x.beginPath(); x.ellipse(0, 6, 15, 20, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(-15, 0, 30, 7); x.fillStyle = '#8a7aa0'; x.beginPath(); x.moveTo(-12, -10); x.lineTo(0, -34); x.lineTo(12, -10); x.fill() },
  x => { x.fillStyle = '#ff9a4d'; x.beginPath(); x.ellipse(0, 0, 26, 32, 0, 0, 7); x.fill(); x.fillStyle = '#ffd58a'; x.beginPath(); x.ellipse(0, 0, 13, 28, 0, 0, 7); x.fill(); x.fillStyle = '#5b2030'; x.fillRect(-14, -36, 28, 7); x.fillRect(-14, 29, 28, 7) },
  x => { x.fillStyle = '#0a0c1c'; x.beginPath(); x.moveTo(-60, 0); x.lineTo(60, 0); x.lineTo(46, 24); x.lineTo(-46, 24); x.fill(); x.fillRect(-24, -20, 12, 20); x.fillRect(-6, -28, 12, 28); x.fillRect(12, -20, 12, 20); x.fillStyle = '#ff9d4a'; x.fillRect(-50, 5, 100, 3) }
]
const town = () => {
  const c = document.createElement('canvas'), k = 2; c.width = 1024; c.height = 268; const x = c.getContext('2d'); x.scale(1024 / W, k); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647
  const row = (base, lo, hi, col, lit, dens) => { let X = -6; while (X < W) { const w = 14 + r() * 24, h = lo + r() * (hi - lo); x.fillStyle = col; x.fillRect(X, base - h, w, h + 10); if (r() < .3) x.fillRect(X + w / 2 - 1, base - h - 9, 2, 9); if (r() < .25) x.fillRect(X + 3, base - h - 4, w - 6, 5); for (let yy = base - h + 5; yy < base - 4; yy += 5.5) for (let xx = X + 3; xx < X + w - 4; xx += 5) if (r() < dens) { x.fillStyle = lit[Math.floor(r() * lit.length)]; x.fillRect(xx, yy, 2.2, 2.6) } X += w + (r() < .3 ? 5 : 1) } }
  row(126, 26, 74, '#151732', ['#5b5578', '#766a7e', '#4a5a86'], .22); row(128, 12, 44, '#0c0e22', ['#e9b56a', '#c98f58', '#8fa6d8'], .26)
  x.fillStyle = '#0a0b1b'; x.beginPath(); x.moveTo(286, 128); x.lineTo(291, 30); x.lineTo(294, 14); x.lineTo(297, 30); x.lineTo(302, 128); x.fill(); x.fillRect(284, 34, 20, 9); x.fillStyle = '#7dd0ff'; x.fillRect(285, 37, 18, 2)
  x.strokeStyle = '#080a18'; x.lineWidth = 5; x.beginPath(); x.moveTo(-5, 118); x.lineTo(W + 5, 118); x.stroke(); x.lineWidth = 2
  for (let i = 0; i < 4; i++) { const a = i * 130 - 65; x.beginPath(); x.moveTo(a, 118); x.quadraticCurveTo(a + 65, 74, a + 130, 118); x.stroke(); for (let j = 1; j < 10; j++) { const u = j / 10, yy = 118 - 88 * u * (1 - u); x.beginPath(); x.moveTo(a + 130 * u, yy); x.lineTo(a + 130 * u, 118); x.stroke() } x.fillStyle = '#080a18'; x.fillRect(a - 4, 116, 8, 18) }
  for (let X = 5; X < W; X += 13) { x.fillStyle = '#ffce7a'; x.fillRect(X, 114, 1.8, 1.8) }
  return c
}

export const create = canvas => {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: false })
  if (!gl) return null
  const build = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o) } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n) } return { p, u } }
  let fade, blur, sky, spr, quad, buf, tex, T, B, cur, height = 844, dead = false, gone = false
  const MAX = 5200, FL = 8, data = new Float32Array(MAX * 6 * FL); let n = 0
  const upload = c => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t }
  const target = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h } }
  const free = o => { if (o) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f) } }
  const setup = () => {
    fade = build(VS, FADE); blur = build(VS, BLUR); sky = build(VS, SKY); spr = build(SPV, SPF); quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); tex = { atlas: upload(paint(0, ATLAS)), town: upload(town()) }; cur = 0
    for (const o of [spr]) o.a = ['p', 'u', 'c'].map(k => gl.getAttribLocation(o.p, k)); for (const o of [fade, blur, sky]) o.a = gl.getAttribLocation(o.p, 'a')
  }
  const size = (w, h, H) => { height = H; if (T && canvas.width === w && canvas.height === h) return; gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (let i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null) } canvas.width = w; canvas.height = h; if (T) [...T, ...B].forEach(free); const tw = Math.min(520, w), th = Math.round(tw * h / w); T = [target(tw, th), target(tw, th)]; B = [target(tw >> 2, th >> 2), target(tw >> 2, th >> 2)]; gl.bindFramebuffer(gl.FRAMEBUFFER, null) }
  const full = (o, to) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height); gl.useProgram(o.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(o.a); gl.vertexAttribPointer(o.a, 2, gl.FLOAT, false, 0, 0) }
  const put = (cell, x, y, w, c, a = 1, add = 0, rot = 0, h = w) => {
    if (n >= MAX) return; const u0 = (cell % 8 * CELL + 1) / (CELL * 8), v0 = (Math.floor(cell / 8) * CELL + 1) / (CELL * 4), du = (CELL - 2) / (CELL * 8), dv = (CELL - 2) / (CELL * 4), co = Math.cos(rot), si = Math.sin(rot), hw = w / 2, hh = h / 2, r = c[0] * a, g = c[1] * a, b = c[2] * a, al = add ? 0 : a; let i = n++ * 48
    for (const [sx, sy] of QUAD) { const X = sx * hw, Y = sy * hh; data[i++] = x + X * co - Y * si; data[i++] = y + X * si + Y * co; data[i++] = u0 + (sx + 1) / 2 * du; data[i++] = v0 + (sy + 1) / 2 * dv; data[i++] = r; data[i++] = g; data[i++] = b; data[i++] = al }
  }
  const QUAD = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]]
  const flush = (to, ox = 0, oy = 0) => {
    if (!n) return; gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(ox, oy, to ? to.w : canvas.width, to ? to.h : canvas.height); gl.useProgram(spr.p); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * 48))
    ;[2, 2, 4].reduce((o, z, i) => { gl.enableVertexAttribArray(spr.a[i]); gl.vertexAttribPointer(spr.a[i], z, gl.FLOAT, false, 32, o); return o + z * 4 }, 0)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.atlas); gl.uniform1i(spr.u.t, 0); gl.uniform2f(spr.u.s, W, height); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, n * 6); gl.disable(gl.BLEND); spr.a.forEach(a => gl.disableVertexAttribArray(a)); n = 0
  }
  const bind = (i, t, u) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, i) }
  setup()
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true }); canvas.addEventListener('webglcontextrestored', () => { if (gone) return; T = B = null; setup(); size(canvas.width, canvas.height, height); dead = false })
  return {
    size, put, get dead() { return dead }, drop() { dead = gone = true; gl.getExtension('WEBGL_lose_context')?.loseContext() },
    frame({ dt, time, wl, bloom, act, lights, shake, wind = 0, glow, crisp }) {
      if (dead) return
      const a = T[cur], b = T[cur ^= 1]; full(fade, b); bind(0, a.t, fade.u.t); gl.uniform1f(fade.u.f, Math.pow(.925, dt * 60)); gl.uniform2f(fade.u.o, -wind * dt * .0012, 0); gl.drawArrays(gl.TRIANGLES, 0, 3)
      glow(); flush(b)
      full(blur, B[0]); bind(0, b.t, blur.u.t); gl.uniform2f(blur.u.d, 1.4 / B[0].w, 0); gl.drawArrays(gl.TRIANGLES, 0, 3)
      full(blur, B[1]); bind(0, B[0].t, blur.u.t); gl.uniform2f(blur.u.d, 0, 1.4 / B[1].h); gl.drawArrays(gl.TRIANGLES, 0, 3)
      const r = canvas.width / W, sx = Math.round(shake[0] * r), sy = Math.round(shake[1] * r)
      full(sky, null); gl.viewport(sx, sy, canvas.width, canvas.height); bind(0, b.t, sky.u.t); bind(1, B[1].t, sky.u.b); bind(2, tex.town, sky.u.c); gl.uniform2f(sky.u.s, W, height); gl.uniform1f(sky.u.T, time % 600); gl.uniform1f(sky.u.wl, wl); gl.uniform1f(sky.u.bl, bloom); gl.uniform1f(sky.u.act, act)
      const L = new Float32Array(16), K = new Float32Array(12); lights.slice(-4).forEach((q, i) => { L.set([q.x, q.y, 0, q.i], i * 4); K.set(q.c, i * 3) }); gl.uniform4fv(sky.u.L, L); gl.uniform3fv(sky.u.K, K); gl.drawArrays(gl.TRIANGLES, 0, 3)
      crisp(); flush(null, sx, sy)
    }
  }
}
