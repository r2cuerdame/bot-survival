import * as THREE from 'three';

const INK = '#33204a';

function dot(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function line(g, pts, w, c) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); }
function smile(g, x, y, r, w) { g.strokeStyle = INK; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }

const PAINT = {
  dino(g, b) {
    g.fillStyle = '#5fb58a'; g.fillRect(-2, -1, 4, 4);
    g.fillStyle = '#bfe3b4'; g.beginPath(); g.ellipse(-0.04, 0.12, 0.34, 0.2, 0, 0, 7); g.fill();
    [[-0.5, 0.33], [-0.3, 0.45], [-0.1, 0.5], [0.04, 0.42], [-0.18, 0.37], [0.25, 0.62]].forEach(([x, y]) => dot(g, x, y, 0.035, '#3c8f70'));
    dot(g, 0.36, 1.07, 0.036, '#fff'); dot(g, 0.37, 1.07, 0.02, INK);
    smile(g, 0.42, 0.96, 0.05, 0.014); dot(g, 0.31, 0.99, 0.024, '#f29b8e');
  },
  croc(g) {
    g.fillStyle = '#e8884a'; g.fillRect(-2, -1, 4, 4);
    g.fillStyle = '#ffd9a0'; g.beginPath(); g.ellipse(0, 0.12, 0.38, 0.16, 0, 0, 7); g.fill();
    [-0.6, -0.45, -0.3, -0.15, 0, 0.15].forEach((x, i) => { g.fillStyle = '#b95a35'; const y = [0.24, 0.39, 0.52, 0.54, 0.55, 0.55][i]; g.beginPath(); g.moveTo(x - 0.05, y); g.lineTo(x + 0.05, y); g.lineTo(x, y - 0.09); g.fill(); });
    dot(g, 0.36, 0.53, 0.042, '#fff'); dot(g, 0.375, 0.53, 0.022, INK);
    line(g, [[0.4, 0.38], [0.46, 0.41], [0.52, 0.38], [0.58, 0.41], [0.64, 0.38], [0.7, 0.4]], 0.014, INK);
    dot(g, 0.63, 0.51, 0.014, INK);
  },
  house(g) {
    g.fillStyle = '#e7d3b0'; g.fillRect(-2, -1, 4, 4);
    g.fillStyle = '#c4504e'; g.beginPath(); [[-0.6, 1.42], [-0.6, 1.6], [0.1, 2.3], [0.4, 2.3], [0.6, 1.6], [0.6, 1.42]].forEach((p) => g.lineTo(...p)); g.fill();
    for (let r = 0; r < 5; r++) for (let i = -5; i < 6; i++) { g.strokeStyle = '#9a3a42'; g.lineWidth = 0.012; g.beginPath(); g.arc(i * 0.12 + (r % 2) * 0.06, 1.57 + r * 0.12, 0.06, Math.PI, 0); g.stroke(); }
    [[-0.24, 1.08], [0.24, 1.08], [-0.24, 0.62], [0.24, 0.62]].forEach(([x, y]) => { g.fillStyle = '#5a7fb8'; g.fillRect(x - 0.1, y - 0.13, 0.2, 0.26); line(g, [[x, y - 0.13], [x, y + 0.13]], 0.02, '#fff5df'); line(g, [[x - 0.1, y], [x + 0.1, y]], 0.02, '#fff5df'); });
  },
  chime(g) {
    ['#d9534f', '#e8884a', '#f0b64a', '#c9c750', '#7bbf62', '#4fae93', '#4a93c4', '#5f73c4', '#8564b8', '#b45f9e'].forEach((c, i) => {
      const x = -0.55 + i * 0.11;
      const w = i === 9 ? 0.4 : 0.11;
      g.fillStyle = c; g.fillRect(x, -1, w, 3);
      line(g, [[x, 0], [x, 1]], 0.012, 'rgba(51,32,74,.4)');
      dot(g, x + w / 2, 0.05 + 0.066 * i * 0.9, 0.018, '#fff2d8');
    });
  },
  robot(g) {
    g.fillStyle = '#5d86c4'; g.fillRect(-2, -1, 4, 4);
    g.fillStyle = '#d5e2ee'; g.fillRect(-0.21, 0.67, 0.42, 0.18);
    dot(g, -0.1, 0.77, 0.036, INK); dot(g, 0.1, 0.77, 0.036, INK); smile(g, 0, 0.77, 0.05, 0.016);
    g.fillStyle = '#f0b64a'; g.fillRect(-0.18, 0.27, 0.36, 0.2);
    dot(g, -0.09, 0.37, 0.034, '#d9534f'); dot(g, 0.02, 0.37, 0.034, '#fff2d8'); dot(g, 0.12, 0.37, 0.034, '#4fae93');
    g.fillStyle = '#3f62a0'; g.fillRect(-0.4, -0.1, 0.8, 0.23);
  },
};

export function buildToy(toy) {
  const xs = toy.shape.map((p) => p[0]);
  const ys = toy.shape.map((p) => p[1]);
  const b = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  const k = 512 / Math.max(b.w, b.h);
  const c = document.createElement('canvas');
  c.width = Math.ceil(b.w * k); c.height = Math.ceil(b.h * k);
  const g = c.getContext('2d');
  g.setTransform(k, 0, 0, -k, -b.x * k, (b.y + b.h) * k);
  PAINT[toy.kind](g, b);
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(60,30,20,${0.02 + (i % 5) * 0.008})`; g.fillRect(0, (i * 97) % c.height, c.width, 1 + (i % 3)); }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(toy.shape.map((p) => new THREE.Vector2(...p))), { depth: 0.13, bevelEnabled: true, bevelSize: 0.012, bevelOffset: -0.012, bevelThickness: 0.015, bevelSegments: 2 });
  geo.translate(0, 0, -0.145);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - b.x) / b.w, (pos.getY(i) - b.y) / b.h);
  const mesh = new THREE.Mesh(geo, [new THREE.MeshStandardMaterial({ map, roughness: 0.62 }), new THREE.MeshStandardMaterial({ color: '#c99a66', roughness: 0.8 })]);
  mesh.position.set(toy.x, 0, toy.z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function buildKid() {
  const root = new THREE.Group();
  const put = (parent, pts, color, z, grow) => {
    const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.z = z;
    parent.add(m);
    if (grow) {
      const pts2 = m.geometry.attributes.position.array;
      const line = [];
      for (let i = 0; i < pts.length; i++) line.push(new THREE.Vector2(...pts[i]));
      const out = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(line), { depth: 0.0001, bevelEnabled: true, bevelThickness: 0.0001, bevelSize: grow, bevelSegments: 1 }), new THREE.MeshBasicMaterial({ color: '#2a1d3a' }));
      out.position.z = z - 0.004;
      parent.add(out);
      return pts2 && m;
    }
    return m;
  };
  const round = (x, y, rx, ry, n = 22) => Array.from({ length: n }, (_, i) => [x + rx * Math.cos(i / n * 6.2832), y + ry * Math.sin(i / n * 6.2832)]);
  const legs = [-0.035, 0.035].map((x) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.12, 0);
    put(leg, [[-0.018, 0], [0.018, 0], [0.022, -0.12], [-0.018, -0.12]], '#f6ead2', 0.004, 0.014);
    root.add(leg);
    return leg;
  });
  const body = new THREE.Group();
  root.add(body);
  put(body, [[-0.09, 0.09], [0.09, 0.09], [0.05, 0.26], [-0.05, 0.26]], '#fff8e8', 0.012, 0.014);
  put(body, round(0, 0.32, 0.095, 0.088), '#fff8e8', 0.02, 0.014);
  put(body, [[-0.1, 0.36], [0.1, 0.36], [0, 0.52]], '#e0483f', 0.028, 0.014);
  const face = new THREE.Group();
  body.add(face);
  put(face, round(-0.028, 0.315, 0.013, 0.018, 12), '#2a1d3a', 0.03);
  put(face, round(0.034, 0.315, 0.013, 0.018, 12), '#2a1d3a', 0.03);
  root.traverse((o) => { if (o.isMesh) { o.material.transparent = true; o.renderOrder = 5; } });
  root.position.z = 0.05;
  return { root, legs, body, face };
}
