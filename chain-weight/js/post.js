import * as T from 'three'
const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
export const makePost = r => {
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene(); sc.add(quad); quad.frustumCulled = false
  const rt = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, ...o })
  const mat = (fs, u) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 v;' + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false })
  const main = rt(4, 4, { depthBuffer: true, samples: 4 }), a = [0, 1, 2].map(() => rt(4, 4)), b = [0, 1, 2].map(() => rt(4, 4))
  const bright = mat('uniform sampler2D t;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i-(i/2)*2)-.5,float(i/2)-.5)*2.*p;c+=min(texture2D(t,v+o).rgb,vec3(14.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,2.2,l),1.);}', { t: { value: null }, p: { value: new T.Vector2() } })
  const blur = mat('uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.38).rgb+texture2D(t,v-d*1.38).rgb)*.316;c+=(texture2D(t,v+d*3.23).rgb+texture2D(t,v-d*3.23).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { t: { value: null }, d: { value: new T.Vector2() } })
  const mix = mat(`uniform sampler2D t,a,b,c;uniform float hit,dark,time,flash;uniform vec2 at;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  float n(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
  void main(){vec2 q=v-at;float r=length(q);vec2 u=v-q*hit*.035*exp(-r*r*7.);vec2 s=q*hit*.012;
  vec3 x=vec3(texture2D(t,u+s).r,texture2D(t,u).g,texture2D(t,u-s).b);
  x+=texture2D(a,u).rgb*.55+texture2D(b,u).rgb*.5+texture2D(c,u).rgb*.55;
  x*=1.12;float g=dot(x,vec3(.3,.55,.15));x=mix(vec3(g),x,mix(1.12,.12,dark));x=mix(x,x*vec3(.86,.95,1.16),smoothstep(.5,0.,g)*.7);
  x*=1.-dark*.6;vec2 w=v-.5;x*=1.-dot(w,w)*1.05;x*=1.+flash*2.6*vec3(1.,.8,.62);x=aces(x);x=pow(x,vec3(1./2.2));x+=(n(v*991.+time)-.5)*.022;gl_FragColor=vec4(x,1.);}`, { t: { value: main.texture }, a: { value: a[0].texture }, b: { value: a[1].texture }, c: { value: a[2].texture }, hit: { value: 0 }, dark: { value: 0 }, time: { value: 0 }, flash: { value: 0 }, at: { value: new T.Vector2(.5, .5) } })
  const pass = (m, to) => { quad.material = m; r.setRenderTarget(to); r.render(sc, cam) }
  return {
    u: mix.uniforms, size(w, h) { main.setSize(w, h); a.concat(b).forEach((x, i) => { const k = 4 << (i % 3); x.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0)) }) },
    render(scene, camera) {
      r.setRenderTarget(main); r.render(scene, camera); bright.uniforms.t.value = main.texture; bright.uniforms.p.value.set(1 / main.width, 1 / main.height); pass(bright, a[0])
      for (let i = 0; i < 3; i++) { if (i) { blur.uniforms.t.value = a[i - 1].texture; blur.uniforms.d.value.set(0, 0); pass(blur, a[i]) } const n = i ? 2 : 1; for (let k = 0; k < n; k++) { blur.uniforms.t.value = a[i].texture; blur.uniforms.d.value.set(1 / a[i].width, 0); pass(blur, b[i]); blur.uniforms.t.value = b[i].texture; blur.uniforms.d.value.set(0, 1 / a[i].height); pass(blur, a[i]) } }
      pass(mix, null)
    }
  }
}
