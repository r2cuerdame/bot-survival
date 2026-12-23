import { mat, soft, rod, ball, ring, group, put, picture, aside } from './stuff.js';
import * as THREE from 'three';

const { PI } = Math;
const LOOK = {
  1: {},
  2: { top: ['#ffb070', 1.1], make(d) {
    const g = group(d, -0.62, 0.08, 0.42);
    rod(g, 0.15, 0.11, 0.24, mat('#b5452f', { roughness: 0.7 }), 0, 0.12, 0); rod(g, 0.152, 0.146, 0.05, mat('#e6dcc4', { roughness: 0.8 }), 0, 0.2, 0);
    soft(g, 0.27, 0.012, 0.25, 0.004, mat('#d8cfb8', { roughness: 0.9 }), 0.02, 0.25, 0, 0.06, 0.3); rod(g, 0.009, 0.009, 0.46, mat('#c79a5b'), 0.03, 0.27, 0.02, 0, 0.5, PI / 2 - 0.05);
  } },
  3: { ceiling: ['#8fb7ad', 1.15], make(d) {
    const g = group(d, 1.28, 0, 1.4), cloth = mat('#8f8a7c', { roughness: 1 });
    soft(g, 0.42, 0.03, 0.3, 0.012, cloth, 0, 0.095, -0.1); soft(g, 0.42, 0.62, 0.03, 0.012, cloth, 0, -0.21, 0.045, 0.03); [0.36, 0.43].forEach((y) => soft(g, 0.424, 0.03, 0.034, 0.008, mat('#4f6a70', { roughness: 1 }), 0, -y, 0.047, 0.03));
  } },
  4: { ceiling: ['#6f8fd0', 1.25], top: ['#e8b48c', 0.92], make(d) {
    const g = group(d, -1.28, 0.06, 1.47), cloth = mat('#1d222c', { roughness: 0.6 });
    g.rotation.z = 0.04; ring(g, 0.07, 0.018, mat('#6b4630', { roughness: 0.5 }), 0, 0.02, 0); rod(g, 0.014, 0.014, 0.3, mat('#9aa1a6', { metalness: 0.6, roughness: 0.35 }), 0.07, -0.12, 0);
    rod(g, 0.035, 0.085, 0.34, cloth, 0.07, -0.42, 0); rod(g, 0.085, 0.02, 0.62, cloth, 0.07, -0.9, 0); rod(g, 0.008, 0.008, 0.1, mat('#9aa1a6', { metalness: 0.6, roughness: 0.35 }), 0.07, -1.25, 0);
  } },
  5: { top: ['#ffc08a', 0.84], wash: ['#8fc8bd', 0.88], make(d) {
    const g = group(d, -0.6, 0.17, 0.46), shell = mat('#7d6a34', { roughness: 0.6 }); g.rotation.y = 0.35;
    rod(g, 0.065, 0.065, 0.36, shell, 0, 0, 0, 0, 0, PI / 2); rod(g, 0.105, 0.07, 0.1, mat('#2a2a2e', { roughness: 0.5 }), 0.22, 0, 0, 0, 0, -PI / 2); rod(g, 0.09, 0.09, 0.012, mat('#cfd6d8', { roughness: 0.15 }), 0.275, 0, 0, 0, 0, PI / 2); soft(g, 0.08, 0.025, 0.045, 0.008, mat('#8e2a2a'), 0.03, 0.07, 0);
  } },
  6: { wash: ['#93c49a', 1.05], make(d) {
    const g = group(d, -0.6, 0.08, 0.44);
    ring(g, 0.105, 0.045, mat('#a08a3c', { roughness: 0.7 }), 0, 0.045, 0, PI / 2); const t = group(g, 0.3, 0.03, 0.04); t.rotation.y = 0.5; rod(t, 0.03, 0.03, 0.17, mat('#a8323a', { roughness: 0.4 }), -0.06, 0, 0, 0, 0, PI / 2); rod(t, 0.01, 0.01, 0.2, mat('#9aa1a6', { metalness: 0.7, roughness: 0.3 }), 0.12, 0, 0, 0, 0, PI / 2);
  } },
  7: { top: ['#d9c3b4', 0.86], ceiling: ['#7f9fb8', 0.8], make(d) {
    const line = new THREE.CatmullRomCurve3([[0.98, 0.1, 1.2], [0.9, 0.1, 1.36], [0.86, 0.02, 1.44], [0.87, -0.22, 1.43], [0.84, -0.42, 1.44]].map((p) => new THREE.Vector3(...p)));
    put(d, new THREE.TubeGeometry(line, 24, 0.016, 6), mat('#8a837a', { roughness: 0.6 })); soft(d, 0.07, 0.09, 0.05, 0.01, mat('#d2ccba', { roughness: 0.5 }), 0.84, -0.46, 1.44);
  } }
};

export function makeMood(desk, lights, power) {
  const base = Object.fromEntries(Object.entries(lights).map(([k, l]) => [k, [l.color.clone(), power[k]]]));
  const made = {};
  return (n) => {
    Object.values(made).forEach((g) => { g.visible = false; });
    for (const [k, [c, v]] of Object.entries(base)) { lights[k].color.copy(c); power[k] = v; }
    const look = LOOK[n]; if (!look) return;
    for (const k of ['top', 'wash', 'ceiling']) if (look[k]) { lights[k].color.set(look[k][0]); power[k] = base[k][1] * look[k][1]; }
    if (look.make) { made[n] ||= aside(() => { const g = group(desk); look.make(g); return g; }); made[n].visible = true; }
  };
}
