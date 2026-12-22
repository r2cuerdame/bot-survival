import * as THREE from 'three';

const plate = (rt) => new THREE.WebGLRenderTarget(rt.width, rt.height, { type: THREE.HalfFloatType });

export function makeCamo(renderer) {
  const skin = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.NoBlending,
    uniforms: { lit: { value: null }, dark: { value: null }, seen: { value: new THREE.Matrix4() }, shift: { value: new THREE.Vector2(0.03, 0.012) }, glow: { value: 1 }, move: { value: 0 }, time: { value: 0 } },
    vertexShader: 'uniform mat4 seen; varying vec4 q; varying float y; void main(){ vec4 w=modelMatrix*vec4(position,1.); q=seen*w; y=w.y; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'precision highp float; uniform sampler2D lit,dark; uniform vec2 shift; uniform float glow,move,time; varying vec4 q; varying float y; void main(){ vec2 p=q.xy/q.w*.5+.5+shift+move*vec2(sin(y*22.+time*9.)*.018,cos(y*17.+time*7.)*.012); gl_FragColor=vec4(mix(texture2D(dark,p).rgb,texture2D(lit,p).rgb,glow),1.); }'
  });
  const plates = new Map(), u = skin.uniforms;
  return {
    skin,
    wear(a, on) {
      if (!!a.worn === on) return;
      a.worn = on;
      a.root.traverse((o) => { if (!o.isMesh || a.bare.has(o)) return; o.userData.own ||= o.material; o.material = on ? skin : o.userData.own; o.renderOrder = on ? 9 : 0; });
    },
    copy(rt, set, hidden, owner, stamp, live) {
      const key = `${rt.width}${set.id}${set.camera.id}`, lamp = set.lamp, was = lamp.intensity;
      const size = `${rt.width}x${rt.height}`;
      if (!plates.has(size)) plates.set(size, []);
      const pool = plates.get(size), p = pool.find((x) => x.key === key) || (pool.length < 2 ? pool[pool.push({ lit: plate(rt), dark: plate(rt), seen: new THREE.Matrix4() }) - 1] : pool.push(pool.shift()) && pool[1]);
      if (live || p.key !== key || p.owner !== owner || p.stamp !== stamp) {
        const shown = hidden.map((o) => o.visible);
        hidden.forEach((o) => { o.visible = false; });
        if (!live) lamp.intensity = set.bright;
        renderer.setRenderTarget(p.lit); renderer.render(set.scene, set.camera);
        if (!live) { lamp.intensity = 0; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(p.dark); renderer.render(set.scene, set.camera); renderer.shadowMap.autoUpdate = true; lamp.intensity = was; }
        hidden.forEach((o, i) => { o.visible = shown[i]; });
        p.seen.multiplyMatrices(set.camera.projectionMatrix, set.camera.matrixWorldInverse);
        Object.assign(p, { key, owner, stamp: live ? null : stamp });
      }
      u.lit.value = p.lit.texture; u.dark.value = p.dark.texture; u.seen.value.copy(p.seen); u.glow.value = live ? 1 : was / set.bright;
    },
    ripple(move, time) { u.move.value = move; u.time.value = time; }
  };
}
