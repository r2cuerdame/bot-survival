import * as THREE from './assets/three.module.min.js';

const STORAGE_KEY = 'marble_mint_dozer_v2';
const STARTING_COINS = 30;
const FIXED_DT = 1 / 120;
const DROP_COOLDOWN_MS = 140;
const TRICKLE_INTERVAL_MS = 2500;
const TRICKLE_CAP = 5;

const BED_HALF_W = 3.75;
const DROP_RAIL_HALF_W = 3.10;
const PUSHER_Z_MIN = -3.70;
const PUSHER_Z_MAX = -1.05;
const PUSHER_MID_Z = (PUSHER_Z_MIN + PUSHER_Z_MAX) * 0.5;
const PUSHER_AMP_Z = (PUSHER_Z_MAX - PUSHER_Z_MIN) * 0.5;
const PUSHER_OMEGA = (Math.PI * 2) / 2.8;
const PUSHER_H = 0.56;
const LIP_Z = 3.20;
const DROP_FRONT_Z = 3.26;
const R_COIN = 0.44;
const R_SILVER = 0.45;
const R_PART = 0.54;

const DAILY_MOTIFS = [
  '제 1소절 · 호두나무 공방의 새벽',
  '제 2소절 · 황동 태엽의 왈츠',
  '제 3소절 · 유리 아치 아래 첫 울림',
  '제 4소절 · 조폐국 정오의 종소리',
  '제 5소절 · 은빛 핀드럼의 산책',
  '제 6소절 · 장인의 촛불 녹턴',
  '제 7소절 · 에메랄드 축의 회전목마',
  '제 8소절 · 빗살 음판의 여명'
];

const PARTS = [
  {
    index: 0,
    id: 'pin_cylinder',
    name: '실린더 핀드럼',
    shortName: '핀드럼',
    role: '주선율 오르골 핀 실린더 · D장조 리드 멜로디',
    layerKey: 'botanical',
    spriteKey: 'mint_master_trophy',
    accentHex: 0xf5c85c,
    enamelHex: 0xb8333a
  },
  {
    index: 1,
    id: 'brass_comb',
    name: '황동 음판 콤',
    shortName: '음판 콤',
    role: '18현 조율 황동 음판 · 따뜻한 아르페지오 화음',
    layerKey: 'royal',
    spriteKey: 'sapphire_core',
    accentHex: 0x5cb6ff,
    enamelHex: 0x1e56a8
  },
  {
    index: 2,
    id: 'mainspring_gear',
    name: '태엽 메인기어',
    shortName: '메인기어',
    role: '에메랄드 축 태엽 메인기어 · 저음 맥박과 탈진기 리듬',
    layerKey: 'clockwork',
    spriteKey: 'brass_gear_orb',
    accentHex: 0x4be39d,
    enamelHex: 0x167a52
  },
  {
    index: 3,
    id: 'bell_hammer',
    name: '공명 벨 해머',
    shortName: '벨 해머',
    role: '은빛 돔 공명 벨과 황동 해머 · 반짝이는 고음 대선율',
    layerKey: 'cosmos',
    spriteKey: 'chrono_compass_orb',
    accentHex: 0xe39cff,
    enamelHex: 0x6b3fa0
  }
];

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function resolveDateKey() {
  const params = new URLSearchParams(window.location.search);
  const qDate = params.get('date');
  if (qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate)) {
    return qDate;
  }
  const kst = new Date(Date.now() + 9 * 3600 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(kst.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daySerialFromKey(dateKey) {
  const parts = dateKey.split('-').map(Number);
  const utcMs = Date.UTC(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1);
  return Math.floor(utcMs / 86400000);
}

function getSpriteUrl(category, key) {
  const pack = window.DozerAssetPack;
  if (pack && pack[category] && pack[category][key]) {
    return pack[category][key];
  }
  return '';
}

function makeWalnutTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#3e2415');
  grad.addColorStop(0.5, '#2b180e');
  grad.addColorStop(1, '#372012');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const rng = mulberry32(90210);
  for (let i = 0; i < 180; i++) {
    const y = rng() * 256;
    const h = 1 + rng() * 3.5;
    const alpha = 0.05 + rng() * 0.12;
    g.fillStyle = rng() > 0.45 ? `rgba(18, 9, 4, ${alpha})` : `rgba(92, 56, 32, ${alpha})`;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(85, y + (rng() - 0.5) * 10, 170, y + (rng() - 0.5) * 10, 256, y);
    g.lineTo(256, y + h);
    g.lineTo(0, y + h);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBrassTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#edd07e');
  grad.addColorStop(0.5, '#cfa048');
  grad.addColorStop(1, '#e6be67');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const rng = mulberry32(4411);
  for (let i = 0; i < 220; i++) {
    const y = rng() * 256;
    g.fillStyle = rng() > 0.5 ? 'rgba(255,248,215,0.08)' : 'rgba(90,58,14,0.07)';
    g.fillRect(0, y, 256, 1 + rng() * 1.4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBedMarquetryTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#122922');
  grad.addColorStop(0.65, '#17362c');
  grad.addColorStop(1, '#1e4236');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  g.strokeStyle = 'rgba(232, 188, 96, 0.24)';
  g.lineWidth = 3;
  g.strokeRect(14, 14, 484, 484);

  g.strokeStyle = 'rgba(232, 188, 96, 0.13)';
  g.lineWidth = 1.5;
  for (let i = 1; i < 8; i++) {
    const x = (512 / 8) * i;
    g.beginPath();
    g.moveTo(x, 22);
    g.lineTo(x, 490);
    g.stroke();
  }

  g.fillStyle = 'rgba(244, 206, 118, 0.17)';
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const cx = 128 + col * 128;
      const cy = 150 + row * 125;
      g.beginPath();
      g.moveTo(cx - 18, cy - 12);
      g.lineTo(cx + 18, cy - 12);
      g.lineTo(cx, cy + 14);
      g.closePath();
      g.fill();
    }
  }

  g.fillStyle = 'rgba(250, 214, 118, 0.34)';
  g.fillRect(0, 488, 512, 24);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeCoinFaceTexture(isSilver) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const rad = g.createRadialGradient(54, 48, 8, 64, 64, 62);
  if (isSilver) {
    rad.addColorStop(0, '#f4fff9');
    rad.addColorStop(0.48, '#6ce5ad');
    rad.addColorStop(0.62, '#d8e6e0');
    rad.addColorStop(1, '#8ca49b');
  } else {
    rad.addColorStop(0, '#fff3c4');
    rad.addColorStop(0.55, '#e6b756');
    rad.addColorStop(0.85, '#b88228');
    rad.addColorStop(1, '#8f6118');
  }
  g.fillStyle = rad;
  g.beginPath();
  g.arc(64, 64, 62, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = isSilver ? 'rgba(255,255,255,0.75)' : 'rgba(255,244,198,0.68)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(64, 64, 50, 0, Math.PI * 2);
  g.stroke();

  g.strokeStyle = isSilver ? 'rgba(25,95,68,0.55)' : 'rgba(110,68,12,0.55)';
  g.lineWidth = 2.5;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r1 = i % 2 === 0 ? 28 : 14;
    const px = 64 + Math.cos(a) * r1;
    const py = 64 + Math.sin(a) * r1;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const rad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  rad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  rad.addColorStop(0.65, 'rgba(0, 0, 0, 0.28)');
  rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x22150c);

  const mkLightPanel = (color, w, h, pos, look) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    );
    m.position.set(pos[0], pos[1], pos[2]);
    m.lookAt(look[0], look[1], look[2]);
    envScene.add(m);
  };

  mkLightPanel(0xfff1cf, 18, 14, [0, 13, 2], [0, 0, 0]);
  mkLightPanel(0xffca7a, 12, 10, [-11, 6, 3], [0, 0, 0]);
  mkLightPanel(0xd8eeff, 12, 10, [11, 7, 4], [0, 0, 0]);
  mkLightPanel(0xffdf9e, 14, 6, [0, 4, 12], [0, 0, 0]);
  mkLightPanel(0x52311b, 20, 20, [0, -10, 0], [0, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

const dom = {
  shell: document.getElementById('cabinet-shell'),
  canvas: document.getElementById('cabinet-canvas'),
  hudTop: document.getElementById('hud-top'),
  coinPill: document.getElementById('coin-pill'),
  coinPillIcon: document.getElementById('coin-pill-icon'),
  coinCount: document.getElementById('coin-count'),
  barProgressText: document.getElementById('bar-progress-text'),
  barDateBadge: document.getElementById('bar-date-badge'),
  slots: [0, 1, 2, 3].map((i) => document.getElementById(`slot-${i}`)),
  slotImgs: [0, 1, 2, 3].map((i) => document.getElementById(`slot-img-${i}`)),
  aimBanner: document.getElementById('aim-banner'),
  toastLayer: document.getElementById('toast-layer'),
  fxLayer: document.getElementById('floating-fx-layer'),
  emergencyBar: document.getElementById('emergency-bar'),
  btnWindup: document.getElementById('btn-windup'),
  startOverlay: document.getElementById('start-overlay'),
  btnStart: document.getElementById('btn-start'),
  btnCodex: document.getElementById('btn-codex'),
  btnSettings: document.getElementById('btn-settings'),
  modalCodex: document.getElementById('modal-codex'),
  btnCloseCodex: document.getElementById('btn-close-codex'),
  codexSummary: document.getElementById('codex-summary'),
  codexPartsList: document.getElementById('codex-parts-list'),
  codexHistory: document.getElementById('codex-history'),
  modalSettings: document.getElementById('modal-settings'),
  btnCloseSettings: document.getElementById('btn-close-settings'),
  btnToggleMute: document.getElementById('btn-toggle-mute'),
  btnRetrySettings: document.getElementById('btn-retry-settings'),
  modalResult: document.getElementById('modal-result'),
  resultMotif: document.getElementById('result-motif'),
  resultIconsRow: document.getElementById('result-icons-row'),
  resDate: document.getElementById('res-date'),
  resUsed: document.getElementById('res-used'),
  resRecovered: document.getElementById('res-recovered'),
  resParts: document.getElementById('res-parts'),
  btnRetryResult: document.getElementById('btn-retry-result'),
  btnResultCodex: document.getElementById('btn-result-codex'),
  btnCloseResult: document.getElementById('btn-close-result')
};

function populateStaticSprites() {
  const goldUrl = getSpriteUrl('coins', 'coin_gold');
  if (goldUrl) dom.coinPillIcon.src = goldUrl;
  PARTS.forEach((p, idx) => {
    const url = getSpriteUrl('relics', p.spriteKey);
    if (url && dom.slotImgs[idx]) {
      dom.slotImgs[idx].src = url;
    }
  });
}

populateStaticSprites();

const renderer = new THREE.WebGLRenderer({
  canvas: dom.canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.14;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x160d08);
scene.environment = buildStudioEnvironment(renderer);

const camera = new THREE.PerspectiveCamera(46, 0.56, 0.5, 90);

const hemiLight = new THREE.HemisphereLight(0xfff0d4, 0x2c190e, 1.35);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff2d6, 2.5);
keyLight.position.set(4.5, 13.5, 7.5);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xffe0a3, 1.15);
rimLight.position.set(-6.0, 9.0, -5.0);
scene.add(rimLight);

const trayGlowLight = new THREE.PointLight(0xffcb6b, 4.5, 11, 1.4);
trayGlowLight.position.set(0, 0.45, 4.25);
scene.add(trayGlowLight);

const crownGlowLight = new THREE.PointLight(0xffd98a, 3.2, 9, 1.4);
crownGlowLight.position.set(0, 3.2, -4.6);
scene.add(crownGlowLight);

const texWalnut = makeWalnutTexture();
const texBrass = makeBrassTexture();
const texBed = makeBedMarquetryTexture();
const texCoinGold = makeCoinFaceTexture(false);
const texCoinSilver = makeCoinFaceTexture(true);
const texShadow = makeShadowTexture();

const matWalnut = new THREE.MeshStandardMaterial({
  map: texWalnut,
  roughness: 0.42,
  metalness: 0.08
});
const matWalnutDark = new THREE.MeshStandardMaterial({
  map: texWalnut,
  color: 0x8b6852,
  roughness: 0.52,
  metalness: 0.06
});
const matBrass = new THREE.MeshStandardMaterial({
  map: texBrass,
  color: 0xf4cf7b,
  roughness: 0.23,
  metalness: 0.86
});
const matBrassBright = new THREE.MeshStandardMaterial({
  map: texBrass,
  color: 0xffe29a,
  roughness: 0.16,
  metalness: 0.9,
  emissive: 0x3b2606,
  emissiveIntensity: 0.22
});
const matBrassAntique = new THREE.MeshStandardMaterial({
  map: texBrass,
  color: 0xb98a39,
  roughness: 0.36,
  metalness: 0.78
});
const matBed = new THREE.MeshStandardMaterial({
  map: texBed,
  roughness: 0.46,
  metalness: 0.14
});
const matGutter = new THREE.MeshStandardMaterial({
  color: 0x0c0806,
  roughness: 0.85,
  metalness: 0.25
});
const matGutterCurb = new THREE.MeshStandardMaterial({
  color: 0x5c291c,
  roughness: 0.5,
  metalness: 0.35
});
const matTrayBasin = new THREE.MeshStandardMaterial({
  map: texBrass,
  color: 0xefc368,
  roughness: 0.22,
  metalness: 0.85,
  emissive: 0x6e470c,
  emissiveIntensity: 0.35
});
const matTrayStrip = new THREE.MeshBasicMaterial({
  color: 0xffd77a,
  transparent: true,
  opacity: 0.78
});

const cabinetGroup = new THREE.Group();
scene.add(cabinetGroup);

const bedMesh = new THREE.Mesh(new THREE.BoxGeometry(BED_HALF_W * 2, 0.5, 7.1), matBed);
bedMesh.position.set(0, -0.25, -0.35);
cabinetGroup.add(bedMesh);

const frontLipMesh = new THREE.Mesh(new THREE.BoxGeometry(BED_HALF_W * 2 + 0.12, 0.22, 0.24), matBrassBright);
frontLipMesh.position.set(0, -0.04, LIP_Z + 0.04);
frontLipMesh.rotation.x = 0.28;
cabinetGroup.add(frontLipMesh);

for (let i = -3; i <= 3; i++) {
  const notch = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 3), matBrassAntique);
  notch.position.set(i * 1.02, 0.03, LIP_Z - 0.05);
  notch.rotation.x = Math.PI * 0.5;
  cabinetGroup.add(notch);
}

[-1, 1].forEach((side) => {
  const gutterFloor = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.2, 4.35), matGutter);
  gutterFloor.position.set(side * (BED_HALF_W + 0.61), -1.85, 1.08);
  cabinetGroup.add(gutterFloor);

  const gutterBackDrop = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.85, 0.18), matGutter);
  gutterBackDrop.position.set(side * (BED_HALF_W + 0.61), -0.95, -1.02);
  cabinetGroup.add(gutterBackDrop);

  const curb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 4.2), matGutterCurb);
  curb.position.set(side * (BED_HALF_W + 0.03), -0.03, 1.1);
  cabinetGroup.add(curb);

  for (let s = 0; s < 5; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.14), matGutterCurb);
    slat.position.set(side * (BED_HALF_W + 0.61), -1.35, -0.5 + s * 0.82);
    slat.rotation.z = side * -0.28;
    cabinetGroup.add(slat);
  }

  const rearGuard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 3.85), matBrass);
  rearGuard.position.set(side * (BED_HALF_W + 0.12), 0.52, -2.92);
  cabinetGroup.add(rearGuard);

  const partPin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.26, 12), matBrassBright);
  partPin.position.set(side * 3.58, 0.13, 1.2);
  cabinetGroup.add(partPin);

  const partPinFront = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.26, 12), matBrassBright);
  partPinFront.position.set(side * 3.58, 0.13, 2.55);
  cabinetGroup.add(partPinFront);

  const outerWall = new THREE.Mesh(new THREE.BoxGeometry(0.56, 3.9, 10.7), matWalnut);
  outerWall.position.set(side * 5.22, 0.45, -0.35);
  cabinetGroup.add(outerWall);

  const wallBrassCap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 10.74), matBrass);
  wallBrassCap.position.set(side * 5.22, 2.44, -0.35);
  cabinetGroup.add(wallBrassCap);

  const rearDeckFill = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.4, 3.8), matWalnutDark);
  rearDeckFill.position.set(side * (BED_HALF_W + 0.61), 0.1, -2.95);
  cabinetGroup.add(rearDeckFill);
});

const trayFloor = new THREE.Mesh(new THREE.BoxGeometry(9.88, 0.26, 1.85), matTrayBasin);
trayFloor.position.set(0, -1.42, 4.12);
trayFloor.rotation.x = -0.14;
cabinetGroup.add(trayFloor);

const trayFrontWall = new THREE.Mesh(new THREE.BoxGeometry(10.96, 1.65, 0.52), matWalnut);
trayFrontWall.position.set(0, -0.92, 4.98);
cabinetGroup.add(trayFrontWall);

const trayBrassLip = new THREE.Mesh(new THREE.BoxGeometry(11.02, 0.16, 0.58), matBrassBright);
trayBrassLip.position.set(0, -0.04, 4.98);
cabinetGroup.add(trayBrassLip);

const trayGlowStrip = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 0.34), matTrayStrip);
trayGlowStrip.position.set(0, -1.22, 3.92);
trayGlowStrip.rotation.x = -Math.PI * 0.45;
cabinetGroup.add(trayGlowStrip);

const scraperWall = new THREE.Mesh(new THREE.BoxGeometry(BED_HALF_W * 2 + 0.2, 0.96, 0.32), matWalnutDark);
scraperWall.position.set(0, PUSHER_H + 0.46, PUSHER_Z_MIN - 0.14);
cabinetGroup.add(scraperWall);

const scraperBrassTrim = new THREE.Mesh(new THREE.BoxGeometry(BED_HALF_W * 2 + 0.1, 0.12, 0.36), matBrass);
scraperBrassTrim.position.set(0, PUSHER_H + 0.06, PUSHER_Z_MIN - 0.12);
cabinetGroup.add(scraperBrassTrim);

const chuteRamp = new THREE.Mesh(new THREE.BoxGeometry(BED_HALF_W * 2, 0.18, 2.25), matWalnut);
chuteRamp.position.set(0, 1.52, -4.18);
chuteRamp.rotation.x = 0.62;
cabinetGroup.add(chuteRamp);

const chuteBrassPlate = new THREE.Mesh(new THREE.BoxGeometry(BED_HALF_W * 2 - 0.2, 0.05, 2.15), matBrassAntique);
chuteBrassPlate.position.set(0, 1.6, -4.14);
chuteBrassPlate.rotation.x = 0.62;
cabinetGroup.add(chuteBrassPlate);

for (let i = -3; i <= 3; i++) {
  const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 10), matBrassBright);
  peg.position.set(i * 0.95, 1.72 + (Math.abs(i) % 2) * 0.22, -4.18 - (Math.abs(i) % 2) * 0.28);
  peg.rotation.x = 0.62;
  cabinetGroup.add(peg);
}

const backArchWall = new THREE.Mesh(new THREE.BoxGeometry(10.98, 5.2, 0.62), matWalnut);
backArchWall.position.set(0, 1.6, -5.55);
cabinetGroup.add(backArchWall);

const crownArchRim = new THREE.Mesh(
  new THREE.TorusGeometry(3.45, 0.16, 12, 36, Math.PI),
  matBrass
);
crownArchRim.position.set(0, 2.55, -5.18);
cabinetGroup.add(crownArchRim);

const crownStageBox = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 1.15), matWalnutDark);
crownStageBox.position.set(0, 2.45, -4.95);
cabinetGroup.add(crownStageBox);

const crownPieces = {
  cylinder: new THREE.Group(),
  comb: new THREE.Group(),
  gear: new THREE.Group(),
  bell: new THREE.Group(),
  mats: []
};

(function buildCrownMechanism() {
  const makeCrownMat = (hex) => {
    const m = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.28,
      metalness: 0.85,
      emissive: 0x000000,
      emissiveIntensity: 0
    });
    crownPieces.mats.push(m);
    return m;
  };

  const m0 = makeCrownMat(0xf5c85c);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.1, 20), m0);
  drum.rotation.z = Math.PI * 0.5;
  crownPieces.cylinder.add(drum);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.06), matBrassBright);
    pin.position.set(-0.8 + (i % 9) * 0.2, Math.cos(a) * 0.34, Math.sin(a) * 0.34);
    crownPieces.cylinder.add(pin);
  }
  crownPieces.cylinder.position.set(0, 3.05, -4.85);
  cabinetGroup.add(crownPieces.cylinder);

  const m1 = makeCrownMat(0x7ec4ff);
  const combBase = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.12, 0.24), m1);
  combBase.position.set(0, -0.18, 0.28);
  crownPieces.comb.add(combBase);
  for (let t = 0; t < 11; t++) {
    const len = 0.26 + t * 0.018;
    const tine = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, len), m1);
    tine.position.set(-0.9 + t * 0.18, -0.1, 0.14);
    crownPieces.comb.add(tine);
  }
  crownPieces.comb.position.set(0, 2.95, -4.78);
  cabinetGroup.add(crownPieces.comb);

  const m2 = makeCrownMat(0x5ce3a4);
  const gearWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 16), m2);
  gearWheel.rotation.x = Math.PI * 0.5;
  crownPieces.gear.add(gearWheel);
  for (let k = 0; k < 10; k++) {
    const ang = (k / 10) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.14), m2);
    tooth.position.set(Math.cos(ang) * 0.6, Math.sin(ang) * 0.6, 0);
    tooth.rotation.z = ang;
    crownPieces.gear.add(tooth);
  }
  crownPieces.gear.position.set(-2.15, 3.12, -4.82);
  cabinetGroup.add(crownPieces.gear);

  const m3 = makeCrownMat(0xe8adff);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), m3);
  crownPieces.bell.add(dome);
  const hammer = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), matBrassBright);
  hammer.position.set(-0.48, 0.16, 0.1);
  crownPieces.bell.add(hammer);
  crownPieces.bell.position.set(2.15, 2.95, -4.82);
  cabinetGroup.add(crownPieces.bell);
})();

const pusherGroup = new THREE.Group();
const pusherDepth = 3.25;
const pusherBody = new THREE.Mesh(
  new THREE.BoxGeometry(BED_HALF_W * 2 - 0.1, PUSHER_H, pusherDepth),
  matBrass
);
pusherBody.position.set(0, PUSHER_H * 0.5, -pusherDepth * 0.5);
pusherGroup.add(pusherBody);

const pusherFrontBevel = new THREE.Mesh(
  new THREE.BoxGeometry(BED_HALF_W * 2 - 0.08, PUSHER_H + 0.03, 0.18),
  matBrassBright
);
pusherFrontBevel.position.set(0, PUSHER_H * 0.5, -0.07);
pusherGroup.add(pusherFrontBevel);

for (let i = -1; i <= 1; i++) {
  const chev = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.45, 3), matBrassAntique);
  chev.position.set(i * 1.85, PUSHER_H + 0.02, -0.68);
  chev.rotation.x = Math.PI * 0.5;
  pusherGroup.add(chev);
}
scene.add(pusherGroup);

const aimGroup = new THREE.Group();
const aimCoinMat = new THREE.MeshBasicMaterial({
  color: 0xffe494,
  transparent: true,
  opacity: 0.82
});
const aimCoinMesh = new THREE.Mesh(new THREE.CylinderGeometry(R_COIN, R_COIN, 0.12, 24), aimCoinMat);
aimCoinMesh.rotation.x = Math.PI * 0.36;
aimCoinMesh.position.set(0, 2.38, -4.58);
aimGroup.add(aimCoinMesh);

const aimBeamMat = new THREE.MeshBasicMaterial({
  color: 0xffdc84,
  transparent: true,
  opacity: 0.34,
  side: THREE.DoubleSide
});
const aimBeamMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 3.8), aimBeamMat);
aimBeamMesh.rotation.x = -Math.PI * 0.5 + 0.42;
aimBeamMesh.position.set(0, 1.35, -3.55);
aimGroup.add(aimBeamMesh);

const aimTargetRing = new THREE.Mesh(
  new THREE.RingGeometry(0.28, 0.44, 24),
  new THREE.MeshBasicMaterial({ color: 0xffe599, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
);
aimTargetRing.rotation.x = -Math.PI * 0.5;
aimTargetRing.position.set(0, PUSHER_H + 0.03, -2.55);
aimGroup.add(aimTargetRing);
scene.add(aimGroup);

const itemsGroup = new THREE.Group();
scene.add(itemsGroup);

const geoCoin = new THREE.CylinderGeometry(R_COIN, R_COIN, 0.14, 24);
const geoSilver = new THREE.CylinderGeometry(R_SILVER, R_SILVER, 0.15, 24);
const geoShadow = new THREE.PlaneGeometry(1, 1);

const matCoinRim = new THREE.MeshStandardMaterial({ color: 0xd7a13e, roughness: 0.24, metalness: 0.88 });
const matCoinTop = new THREE.MeshStandardMaterial({ map: texCoinGold, roughness: 0.22, metalness: 0.84 });
const matSilverRim = new THREE.MeshStandardMaterial({ color: 0xd5e5df, roughness: 0.2, metalness: 0.9 });
const matSilverTop = new THREE.MeshStandardMaterial({ map: texCoinSilver, roughness: 0.18, metalness: 0.78 });
const matShadowBase = new THREE.MeshBasicMaterial({
  map: texShadow,
  transparent: true,
  opacity: 0.65,
  depthWrite: false
});

function createPartMesh(partIndex) {
  const info = PARTS[partIndex];
  const root = new THREE.Group();

  const baseMat = new THREE.MeshStandardMaterial({
    color: info.enamelHex,
    roughness: 0.3,
    metalness: 0.42
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf7cf74,
    roughness: 0.18,
    metalness: 0.9,
    emissive: info.accentHex,
    emissiveIntensity: 0.18
  });

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(R_PART, R_PART * 1.02, 0.16, 10), goldMat);
  pedestal.position.y = 0.08;
  root.add(pedestal);

  const inlay = new THREE.Mesh(new THREE.CylinderGeometry(R_PART * 0.82, R_PART * 0.82, 0.17, 10), baseMat);
  inlay.position.y = 0.085;
  root.add(inlay);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(R_PART * 1.04, R_PART * 1.24, 24),
    new THREE.MeshBasicMaterial({ color: info.accentHex, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  halo.rotation.x = -Math.PI * 0.5;
  halo.position.y = 0.02;
  root.add(halo);

  const sculpt = new THREE.Group();
  sculpt.position.y = 0.32;

  if (partIndex === 0) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.58, 16), goldMat);
    drum.rotation.z = Math.PI * 0.5;
    sculpt.add(drum);
    [-0.3, 0.3].forEach((ox) => {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 14), baseMat);
      cap.rotation.z = Math.PI * 0.5;
      cap.position.x = ox;
      sculpt.add(cap);
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), matSilverRim);
      pin.position.set(-0.2 + (i % 4) * 0.13, Math.cos(a) * 0.2, Math.sin(a) * 0.2);
      sculpt.add(pin);
    }
  } else if (partIndex === 1) {
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.16), baseMat);
    spine.position.z = -0.15;
    sculpt.add(spine);
    for (let t = 0; t < 6; t++) {
      const tine = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.24 + t * 0.045), goldMat);
      tine.position.set(-0.23 + t * 0.092, 0.04, 0.03 + t * 0.018);
      sculpt.add(tine);
    }
  } else if (partIndex === 2) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.09, 14), goldMat);
    wheel.rotation.x = 0.45;
    sculpt.add(wheel);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.11), goldMat);
      tooth.position.set(Math.cos(a) * 0.35, Math.sin(a) * 0.16, Math.sin(a) * 0.31);
      sculpt.add(tooth);
    }
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), baseMat);
    jewel.position.y = 0.12;
    sculpt.add(jewel);
  } else {
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      matSilverRim
    );
    bell.position.y = -0.04;
    sculpt.add(bell);
    const crownGem = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), baseMat);
    crownGem.position.y = 0.24;
    sculpt.add(crownGem);
    const striker = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), goldMat);
    striker.position.set(0.28, 0.06, 0.08);
    sculpt.add(striker);
  }

  root.add(sculpt);
  root.userData.sculpt = sculpt;
  root.userData.halo = halo;
  return root;
}

function createItemVisual(item) {
  const wrapper = new THREE.Group();
  const shadow = new THREE.Mesh(geoShadow, matShadowBase);
  shadow.rotation.x = -Math.PI * 0.5;
  shadow.scale.setScalar(item.r * 2.25);
  shadow.position.y = 0.006;

  let body;
  if (item.kind === 'part') {
    body = createPartMesh(item.partIndex);
  } else if (item.kind === 'silver') {
    body = new THREE.Mesh(geoSilver, [matSilverRim, matSilverTop, matSilverTop]);
    body.position.y = 0.075;
  } else {
    body = new THREE.Mesh(geoCoin, [matCoinRim, matCoinTop, matCoinTop]);
    body.position.y = 0.07;
  }

  wrapper.add(body);
  itemsGroup.add(wrapper);
  itemsGroup.add(shadow);
  item.mesh = wrapper;
  item.bodyMesh = body;
  item.shadowMesh = shadow;
}

function removeItemVisual(item) {
  if (item.mesh) {
    itemsGroup.remove(item.mesh);
    item.mesh = null;
  }
  if (item.shadowMesh) {
    itemsGroup.remove(item.shadowMesh);
    item.shadowMesh = null;
  }
}

const state = {
  dateKey: resolveDateKey(),
  started: false,
  completed: false,
  muted: false,
  coins: STARTING_COINS,
  coinsUsed: 0,
  collectedCoins: 0,
  lostSideCoins: 0,
  dropCounter: 0,
  slots: [false, false, false, false],
  codex: { parts: {}, completedDays: {} },
  items: [],
  nextUid: 1,
  simTimeMs: 0,
  lastDropSimMs: -9999,
  pusherPhase: 0,
  pusherZ: PUSHER_MID_Z,
  pusherVelZ: 0,
  aimNormX: 0,
  trayFlash: 0,
  trayFlashColor: 0xffd26a,
  comboCount: 0,
  lastCascadeSimMs: -9999,
  lastClinkSimMs: -9999,
  recoveryTimerMs: 0,
  resultRevealAtSimMs: 0,
  resultShownForRun: false,
  flyingOrbs: [],
  fps: 60
};

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

function saveStore() {
  try {
    const prev = loadStore() || { version: 2, codex: { parts: {}, completedDays: {} }, daily: {} };
    const dailyMap = prev.daily && typeof prev.daily === 'object' ? prev.daily : {};
    const serialItems = state.items
      .filter((it) => it.state === 'bed' || it.state === 'pusher_deck' || it.state === 'chute')
      .map((it) => ({
        kind: it.kind,
        partIndex: it.partIndex != null ? it.partIndex : null,
        x: Number(it.x.toFixed(3)),
        y: Number(it.y.toFixed(3)),
        z: Number(it.z.toFixed(3)),
        rotY: Number(it.rotY.toFixed(3)),
        itemState: it.state === 'chute' ? 'pusher_deck' : it.state
      }));

    dailyMap[state.dateKey] = {
      started: state.started,
      completed: state.completed,
      coins: state.coins,
      coinsUsed: state.coinsUsed,
      collectedCoins: state.collectedCoins,
      lostSideCoins: state.lostSideCoins,
      dropCounter: state.dropCounter,
      slots: state.slots.slice(),
      items: serialItems
    };

    const payload = {
      version: 2,
      muted: state.muted,
      codex: state.codex,
      daily: dailyMap
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (e) {}
}

function buildSeededTableItems(dateKey, existingSlots) {
  const seed = hashString(`marble-mint-daily:${dateKey}`);
  const rng = mulberry32(seed);
  const serial = daySerialFromKey(dateKey);

  const innerCols = [1, 2, 3, 4, 5, 6];
  const centerCols = [2, 3, 4, 5];
  const firstCol = centerCols[((serial % 4) + 4) % 4];
  const chosenPartCols = [firstCol];
  const pool = innerCols.filter((c) => c !== firstCol);
  for (let p = 1; p < 4; p++) {
    const pick = Math.floor(rng() * pool.length);
    chosenPartCols.push(pool.splice(pick, 1)[0]);
  }

  const colPartMap = new Map();
  chosenPartCols.forEach((colIndex, partIdx) => {
    colPartMap.set(colIndex, partIdx);
  });

  const partRowForPart = [3, 2, 1, 0];
  const items = [];

  for (let col = 0; col < 8; col++) {
    const baseX = -3.08 + col * 0.88;
    const assignedPart = colPartMap.has(col) ? colPartMap.get(col) : -1;
    const jitterX = (rng() - 0.5) * 0.1;

    if (assignedPart >= 0) {
      const targetRow = partRowForPart[assignedPart];
      let curZ = -0.56 + (rng() - 0.5) * 0.04;
      for (let row = 0; row < 4; row++) {
        const isPartHere = row === targetRow && !(existingSlots && existingSlots[assignedPart]);
        const r = isPartHere ? R_PART : R_COIN;
        if (row > 0) {
          const prevR = items[items.length - 1].r;
          curZ = items[items.length - 1].z + prevR + r + 0.005;
        }
        if (isPartHere) {
          const pInfo = PARTS[assignedPart];
          items.push({
            uid: state.nextUid++,
            kind: 'part',
            partIndex: assignedPart,
            id: pInfo.id,
            name: pInfo.name,
            x: clamp(baseX + jitterX, -2.55, 2.55),
            y: 0,
            z: curZ,
            vx: 0,
            vy: 0,
            vz: 0,
            r: R_PART,
            mass: 1.45,
            rotY: rng() * Math.PI * 2,
            tiltX: 0,
            tiltZ: 0,
            state: 'bed'
          });
        } else {
          const isSilver = rng() < 0.18;
          items.push({
            uid: state.nextUid++,
            kind: isSilver ? 'silver' : 'coin',
            partIndex: null,
            x: baseX + (rng() - 0.5) * 0.06,
            y: 0,
            z: curZ,
            vx: 0,
            vy: 0,
            vz: 0,
            r: isSilver ? R_SILVER : R_COIN,
            mass: isSilver ? 1.12 : 1.0,
            rotY: rng() * Math.PI * 2,
            tiltX: 0,
            tiltZ: 0,
            state: 'bed'
          });
        }
      }
    } else {
      let curZ = -0.54 + (rng() - 0.5) * 0.06;
      for (let row = 0; row < 4; row++) {
        const isSilver = row === 2 && (col === 0 || col === 7 || rng() < 0.35);
        const r = isSilver ? R_SILVER : R_COIN;
        if (row > 0) {
          const prevR = items[items.length - 1].r;
          curZ = items[items.length - 1].z + prevR + r + 0.01;
        }
        items.push({
          uid: state.nextUid++,
          kind: isSilver ? 'silver' : 'coin',
          partIndex: null,
          x: baseX + (rng() - 0.5) * 0.06,
          y: 0,
          z: curZ,
          vx: 0,
          vy: 0,
          vz: 0,
          r,
          mass: isSilver ? 1.12 : 1.0,
          rotY: rng() * Math.PI * 2,
          tiltX: 0,
          tiltZ: 0,
          state: 'bed'
        });
      }
    }
  }

  return items;
}

function clearAllItemVisuals() {
  for (let i = 0; i < state.items.length; i++) {
    removeItemVisual(state.items[i]);
  }
  state.items = [];
}

function hydrateItems(itemList) {
  clearAllItemVisuals();
  state.items = itemList;
  for (let i = 0; i < itemList.length; i++) {
    const it = itemList[i];
    createItemVisual(it);
  }
}

function syncAudioLayers() {
  const hook = window.CoinAudioHook;
  if (!hook) return;
  hook.setPrefs({ sound: !state.muted, haptic: !state.muted });
  const allDone = state.slots.every(Boolean);
  const lv = allDone ? 4 : 3;
  hook.setOrgelLayers({
    botanical: state.slots[0] ? lv : 0,
    royal: state.slots[1] ? lv : 0,
    clockwork: state.slots[2] ? lv : 0,
    cosmos: state.slots[3] ? lv : 0,
    enabled: state.started && !state.muted
  });
}

function syncCrownVisuals(timeSec) {
  const groups = [crownPieces.cylinder, crownPieces.comb, crownPieces.gear, crownPieces.bell];
  for (let i = 0; i < 4; i++) {
    const active = state.slots[i];
    const mat = crownPieces.mats[i];
    if (mat) {
      mat.emissive.setHex(active ? PARTS[i].accentHex : 0x000000);
      mat.emissiveIntensity = active ? 0.35 + Math.sin(timeSec * 4 + i) * 0.1 : 0;
      mat.color.setHex(active ? 0xffe094 : 0x6e5942);
    }
    if (active && i === 0) {
      groups[0].rotation.x = timeSec * 1.1;
    } else if (active && i === 2) {
      groups[2].rotation.z = -timeSec * 0.9;
    } else if (active && i === 3) {
      groups[3].rotation.z = Math.sin(timeSec * 5.2) * 0.08;
    }
  }
}

function updateHud() {
  dom.coinCount.textContent = String(state.coins);
  dom.coinPill.classList.toggle('is-empty', state.coins === 0);

  const filledCount = state.slots.filter(Boolean).length;
  dom.barProgressText.textContent = `오늘의 첫 소절 ${filledCount}/4`;
  dom.barDateBadge.textContent = state.dateKey;

  for (let i = 0; i < 4; i++) {
    dom.slots[i].classList.toggle('is-filled', !!state.slots[i]);
  }

  dom.btnToggleMute.textContent = state.muted ? '사운드: 꺼짐 (음소거)' : '사운드: 켜짐';
  dom.btnSettings.textContent = state.muted ? '설정 · 음소거' : '설정';

  const showEmergency = state.started && state.coins === 0;
  dom.emergencyBar.classList.toggle('is-hidden', !showEmergency);

  dom.aimBanner.classList.toggle('is-hidden', !state.started || state.completed);
  dom.aimBanner.classList.toggle('is-faded', state.coinsUsed >= 3);
  aimGroup.visible = state.started;
}

function showToast(text) {
  const pill = document.createElement('div');
  pill.className = 'toast-pill';
  pill.textContent = text;
  dom.toastLayer.innerHTML = '';
  dom.toastLayer.appendChild(pill);
  setTimeout(() => {
    if (pill.parentNode === dom.toastLayer) {
      dom.toastLayer.removeChild(pill);
    }
  }, 1900);
}

function worldToShellPx(wx, wy, wz) {
  const v = new THREE.Vector3(wx, wy, wz);
  v.project(camera);
  const w = dom.shell.clientWidth || 360;
  const h = dom.shell.clientHeight || 640;
  return {
    x: (v.x * 0.5 + 0.5) * w,
    y: (-v.y * 0.5 + 0.5) * h
  };
}

function spawnTrayPop(text, wx, isMint) {
  const pt = worldToShellPx(wx, -1.0, 3.85);
  const el = document.createElement('div');
  el.className = `tray-pop${isMint ? ' is-mint' : ''}`;
  el.textContent = text;
  el.style.left = `${clamp(pt.x, 28, (dom.shell.clientWidth || 320) - 28)}px`;
  el.style.top = `${clamp(pt.y, 140, (dom.shell.clientHeight || 568) - 24)}px`;
  dom.fxLayer.appendChild(el);
  setTimeout(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 850);
}

function launchFlyingPartToSlot(partIndex, wx) {
  const startPt = worldToShellPx(wx, -0.9, 3.85);
  const shellRect = dom.shell.getBoundingClientRect();
  const slotEl = dom.slots[partIndex];
  const slotRect = slotEl.getBoundingClientRect();
  const endX = slotRect.left - shellRect.left + slotRect.width * 0.5;
  const endY = slotRect.top - shellRect.top + slotRect.height * 0.5;

  const img = document.createElement('img');
  img.className = 'flying-part-orb';
  img.src = getSpriteUrl('relics', PARTS[partIndex].spriteKey);
  img.alt = PARTS[partIndex].name;
  dom.fxLayer.appendChild(img);

  state.flyingOrbs.push({
    el: img,
    partIndex,
    startX: startPt.x,
    startY: startPt.y,
    endX,
    endY,
    startSimMs: state.simTimeMs,
    durMs: 520
  });
}

function pulseHeaderSlot(partIndex) {
  const el = dom.slots[partIndex];
  if (!el) return;
  el.classList.remove('is-just-slotted');
  void el.offsetWidth;
  el.classList.add('is-just-slotted');
}

function recordPartCollection(partIndex, wx) {
  const pInfo = PARTS[partIndex];
  const alreadyHad = state.slots[partIndex];
  state.slots[partIndex] = true;
  state.coins += 3;
  state.collectedCoins += 3;

  const entry = state.codex.parts[pInfo.id] || { count: 0, firstDate: state.dateKey, lastDate: state.dateKey };
  entry.count = (entry.count || 0) + 1;
  if (!entry.firstDate) entry.firstDate = state.dateKey;
  entry.lastDate = state.dateKey;
  state.codex.parts[pInfo.id] = entry;

  state.trayFlash = 1.0;
  state.trayFlashColor = pInfo.accentHex;
  spawnTrayPop(`+3 · ${pInfo.shortName}`, wx, true);
  launchFlyingPartToSlot(partIndex, wx);
  pulseHeaderSlot(partIndex);

  const countNow = state.slots.filter(Boolean).length;
  if (!alreadyHad) {
    showToast(`${pInfo.name} 합류! (${countNow}/4)`);
  }

  if (window.CoinAudioHook) {
    window.CoinAudioHook.onRelic(pInfo.id, partIndex);
  }
  syncAudioLayers();

  if (countNow === 4 && !state.completed) {
    state.completed = true;
    const prevDay = state.codex.completedDays[state.dateKey];
    const bestCoins = prevDay && prevDay.bestCoinsUsed
      ? Math.min(prevDay.bestCoinsUsed, state.coinsUsed)
      : state.coinsUsed;
    state.codex.completedDays[state.dateKey] = {
      bestCoinsUsed: bestCoins,
      completions: ((prevDay && prevDay.completions) || 0) + 1,
      lastCoinsUsed: state.coinsUsed
    };
    if (window.CoinAudioHook) {
      window.CoinAudioHook.onSetComplete(state.dateKey);
    }
    state.resultRevealAtSimMs = state.simTimeMs + 900;
    state.resultShownForRun = false;
  }

  updateHud();
  saveStore();
}

function openResultModal() {
  const motifIdx = daySerialFromKey(state.dateKey) % DAILY_MOTIFS.length;
  dom.resultMotif.textContent = DAILY_MOTIFS[(motifIdx + DAILY_MOTIFS.length) % DAILY_MOTIFS.length];
  dom.resDate.textContent = state.dateKey;
  dom.resUsed.textContent = `${state.coinsUsed}개`;
  dom.resRecovered.textContent = `${state.collectedCoins}개`;
  const countNow = state.slots.filter(Boolean).length;
  dom.resParts.textContent = `${countNow} / 4`;

  dom.resultIconsRow.innerHTML = '';
  PARTS.forEach((p) => {
    const im = document.createElement('img');
    im.src = getSpriteUrl('relics', p.spriteKey);
    im.alt = p.name;
    dom.resultIconsRow.appendChild(im);
  });

  dom.modalResult.classList.remove('is-hidden');
}

function renderCodexModal() {
  const unlockedParts = PARTS.filter((p) => (state.codex.parts[p.id]?.count || 0) > 0).length;
  const completedDaysKeys = Object.keys(state.codex.completedDays).sort().reverse();
  dom.codexSummary.textContent = `발견한 오르골 부품 ${unlockedParts} / 4종 · 첫 소절 완성 ${completedDaysKeys.length}일`;

  dom.codexPartsList.innerHTML = '';
  PARTS.forEach((p) => {
    const rec = state.codex.parts[p.id];
    const unlocked = !!(rec && rec.count > 0);
    const row = document.createElement('div');
    row.className = `codex-item ${unlocked ? 'is-unlocked' : 'is-locked'}`;

    const img = document.createElement('img');
    img.src = getSpriteUrl('relics', p.spriteKey);
    img.alt = p.name;
    row.appendChild(img);

    const meta = document.createElement('div');
    meta.className = 'codex-meta';

    const title = document.createElement('div');
    title.className = 'codex-name';
    title.textContent = p.name;
    meta.appendChild(title);

    const role = document.createElement('div');
    role.className = 'codex-role';
    role.textContent = unlocked ? p.role : '앞쪽 회수 트레이로 밀어내면 해금됩니다';
    meta.appendChild(role);

    const count = document.createElement('div');
    count.className = 'codex-count';
    count.textContent = unlocked
      ? `누적 조립 ${rec.count}회 · 최초 ${rec.firstDate}`
      : '미수집';
    meta.appendChild(count);

    row.appendChild(meta);

    if (unlocked) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'codex-listen-btn';
      btn.textContent = '청음';
      btn.addEventListener('click', () => {
        if (window.CoinAudioHook) {
          window.CoinAudioHook.unlock();
          window.CoinAudioHook.previewLayer(p.layerKey);
        }
      });
      row.appendChild(btn);
    }

    dom.codexPartsList.appendChild(row);
  });

  dom.codexHistory.innerHTML = '';
  if (completedDaysKeys.length === 0) {
    dom.codexHistory.textContent = '아직 완성한 날짜 기록이 없습니다.';
  } else {
    completedDaysKeys.slice(0, 6).forEach((dk) => {
      const info = state.codex.completedDays[dk];
      const r = document.createElement('div');
      r.className = 'codex-history-row';
      const left = document.createElement('span');
      left.textContent = `${dk} 완성 (${info.completions}회)`;
      const right = document.createElement('span');
      right.textContent = `최소 ${info.bestCoinsUsed}코인`;
      r.appendChild(left);
      r.appendChild(right);
      dom.codexHistory.appendChild(r);
    });
  }
}

function initSessionFromStore() {
  state.dateKey = resolveDateKey();
  const dailySeedKey = (daySerialFromKey(state.dateKey) % 3);
  if (window.CoinAudioHook) {
    window.CoinAudioHook.setKey([74, 76, 72][dailySeedKey] || 74);
  }

  const stored = loadStore();
  if (stored) {
    state.muted = !!stored.muted;
    if (stored.codex && typeof stored.codex === 'object') {
      state.codex = {
        parts: stored.codex.parts || {},
        completedDays: stored.codex.completedDays || {}
      };
    }
  }

  const savedDay = stored && stored.daily && stored.daily[state.dateKey];
  if (savedDay && Array.isArray(savedDay.slots) && savedDay.slots.length === 4) {
    state.started = !!savedDay.started;
    state.completed = !!savedDay.completed;
    state.coins = typeof savedDay.coins === 'number' ? savedDay.coins : STARTING_COINS;
    state.coinsUsed = savedDay.coinsUsed || 0;
    state.collectedCoins = savedDay.collectedCoins || 0;
    state.lostSideCoins = savedDay.lostSideCoins || 0;
    state.dropCounter = savedDay.dropCounter || 0;
    state.slots = savedDay.slots.map(Boolean);

    if (Array.isArray(savedDay.items) && savedDay.items.length > 0) {
      const rebuilt = savedDay.items.map((raw) => {
        if (raw.kind === 'part' && raw.partIndex != null) {
          const pInfo = PARTS[raw.partIndex];
          return {
            uid: state.nextUid++,
            kind: 'part',
            partIndex: raw.partIndex,
            id: pInfo.id,
            name: pInfo.name,
            x: raw.x,
            y: raw.y || 0,
            z: raw.z,
            vx: 0,
            vy: 0,
            vz: 0,
            r: R_PART,
            mass: 1.45,
            rotY: raw.rotY || 0,
            tiltX: 0,
            tiltZ: 0,
            state: raw.itemState || 'bed'
          };
        }
        const isSilver = raw.kind === 'silver';
        return {
          uid: state.nextUid++,
          kind: isSilver ? 'silver' : 'coin',
          partIndex: null,
          x: raw.x,
          y: raw.y || 0,
          z: raw.z,
          vx: 0,
          vy: 0,
          vz: 0,
          r: isSilver ? R_SILVER : R_COIN,
          mass: isSilver ? 1.12 : 1.0,
          rotY: raw.rotY || 0,
          tiltX: 0,
          tiltZ: 0,
          state: raw.itemState || 'bed'
        };
      });

      for (let p = 0; p < 4; p++) {
        if (!state.slots[p] && !rebuilt.some((it) => it.kind === 'part' && it.partIndex === p)) {
          const pInfo = PARTS[p];
          rebuilt.push({
            uid: state.nextUid++,
            kind: 'part',
            partIndex: p,
            id: pInfo.id,
            name: pInfo.name,
            x: -1.2 + p * 0.8,
            y: 0,
            z: 2.0 - p * 0.65,
            vx: 0,
            vy: 0,
            vz: 0,
            r: R_PART,
            mass: 1.45,
            rotY: 0,
            tiltX: 0,
            tiltZ: 0,
            state: 'bed'
          });
        }
      }
      hydrateItems(rebuilt);
    } else {
      hydrateItems(buildSeededTableItems(state.dateKey, state.slots));
    }
  } else {
    state.started = false;
    state.completed = false;
    state.coins = STARTING_COINS;
    state.coinsUsed = 0;
    state.collectedCoins = 0;
    state.lostSideCoins = 0;
    state.dropCounter = 0;
    state.slots = [false, false, false, false];
    hydrateItems(buildSeededTableItems(state.dateKey, state.slots));
  }

  dom.startOverlay.classList.toggle('is-hidden', state.started);
  if (state.completed) {
    state.resultShownForRun = true;
  }
  updateHud();
  syncAudioLayers();
}

function retrySameDay() {
  dom.modalResult.classList.add('is-hidden');
  dom.modalSettings.classList.add('is-hidden');
  dom.modalCodex.classList.add('is-hidden');

  for (let i = 0; i < state.flyingOrbs.length; i++) {
    const fo = state.flyingOrbs[i];
    if (fo.el && fo.el.parentNode) fo.el.parentNode.removeChild(fo.el);
  }
  state.flyingOrbs = [];

  state.started = true;
  state.completed = false;
  state.coins = STARTING_COINS;
  state.coinsUsed = 0;
  state.collectedCoins = 0;
  state.lostSideCoins = 0;
  state.dropCounter = 0;
  state.slots = [false, false, false, false];
  state.pusherPhase = 0;
  state.resultRevealAtSimMs = 0;
  state.resultShownForRun = false;
  state.recoveryTimerMs = 0;

  dom.startOverlay.classList.add('is-hidden');
  hydrateItems(buildSeededTableItems(state.dateKey, state.slots));
  updateHud();
  syncAudioLayers();
  saveStore();
  showToast('오늘의 오르골 캐비닛을 다시 조립합니다');
}

function startGame() {
  if (window.CoinAudioHook) {
    window.CoinAudioHook.unlock();
  }
  state.started = true;
  dom.startOverlay.classList.add('is-hidden');
  updateHud();
  syncAudioLayers();
  saveStore();
}

function dropCoinAtNormX(normX, bypassCooldown) {
  if (!state.started) return false;
  if (state.coins <= 0) {
    updateHud();
    return false;
  }
  if (!bypassCooldown && state.simTimeMs - state.lastDropSimMs < DROP_COOLDOWN_MS) {
    return false;
  }

  state.lastDropSimMs = state.simTimeMs;
  state.aimNormX = clamp(normX, -1, 1);
  const dropX = state.aimNormX * DROP_RAIL_HALF_W;

  state.coins -= 1;
  state.coinsUsed += 1;
  state.dropCounter += 1;
  if (state.coins === 0) {
    state.recoveryTimerMs = 0;
  }

  const isSilver = state.dropCounter % 8 === 0;
  const item = {
    uid: state.nextUid++,
    kind: isSilver ? 'silver' : 'coin',
    partIndex: null,
    x: dropX,
    y: 2.16,
    z: -4.58,
    vx: 0,
    vy: 0,
    vz: 5.8,
    r: isSilver ? R_SILVER : R_COIN,
    mass: isSilver ? 1.12 : 1.0,
    rotY: (state.dropCounter * 1.17) % (Math.PI * 2),
    tiltX: 0.58,
    tiltZ: 0,
    state: 'chute'
  };
  createItemVisual(item);
  state.items.push(item);

  if (window.CoinAudioHook) {
    window.CoinAudioHook.unlock();
    window.CoinAudioHook.onDrop(isSilver ? 'silver' : 'coin');
  }

  updateHud();
  saveStore();
  return true;
}

function stepPhysicsSubstep(dt) {
  state.simTimeMs += dt * 1000;

  if (state.started && state.coins === 0) {
    state.recoveryTimerMs += dt * 1000;
    if (state.recoveryTimerMs >= TRICKLE_INTERVAL_MS && state.coins < TRICKLE_CAP) {
      state.recoveryTimerMs = 0;
      state.coins += 1;
      showToast('비상 태엽 자동 보충 +1');
      updateHud();
      saveStore();
    }
  } else {
    state.recoveryTimerMs = 0;
  }

  const prevPusherZ = state.pusherZ;
  state.pusherPhase += PUSHER_OMEGA * dt;
  state.pusherZ = PUSHER_MID_Z + PUSHER_AMP_Z * Math.sin(state.pusherPhase);
  const pusherDeltaZ = state.pusherZ - prevPusherZ;
  state.pusherVelZ = pusherDeltaZ / dt;

  const deckItems = [];
  const bedItems = [];

  for (let i = state.items.length - 1; i >= 0; i--) {
    const it = state.items[i];

    if (it.state === 'chute') {
      it.vz = Math.min(7.2, it.vz + 9.5 * dt);
      it.z += it.vz * dt;
      it.x += it.vx * dt;
      it.x = clamp(it.x, -(BED_HALF_W - it.r - 0.04), BED_HALF_W - it.r - 0.04);
      const tRamp = clamp((it.z - (-4.58)) / (-3.22 - (-4.58)), 0, 1);
      it.y = 2.16 * (1 - tRamp) + (PUSHER_H + 0.06) * tRamp;
      it.tiltX = 0.58 * (1 - tRamp * 0.65);

      if (it.z >= -3.22) {
        if (state.pusherZ > -3.05) {
          it.state = 'pusher_deck';
          it.y = PUSHER_H;
          it.tiltX = 0;
          it.vz = 0;
        } else {
          it.state = 'bed';
          it.y = 0;
          it.tiltX = 0;
          it.z = Math.max(it.z, state.pusherZ + it.r + 0.02);
          it.vz = 1.4;
        }
      }
    } else if (it.state === 'pusher_deck') {
      it.z += pusherDeltaZ * 0.96;
      const minScraperZ = PUSHER_Z_MIN + it.r + 0.04;
      if (it.z < minScraperZ) {
        it.z = minScraperZ;
      }
      it.x = clamp(it.x, -(BED_HALF_W - it.r - 0.05), BED_HALF_W - it.r - 0.05);
      it.y = PUSHER_H;
      it.tiltX = 0;

      if (it.z > state.pusherZ + 0.14) {
        it.state = 'bed';
        it.y = 0;
        it.z = Math.max(it.z, state.pusherZ + it.r + 0.03);
        it.vz = Math.max(0.8, state.pusherVelZ);
      } else {
        deckItems.push(it);
      }
    }

    if (it.state === 'bed') {
      const damp = Math.exp(-11.5 * dt);
      it.vx *= damp;
      it.vz *= damp;
      it.x += it.vx * dt;
      it.z += it.vz * dt;
      it.y = 0;

      const minZ = state.pusherZ + it.r;
      if (it.z < minZ) {
        it.z = minZ;
        if (state.pusherVelZ > it.vz) {
          it.vz = state.pusherVelZ;
        }
      }

      if (it.z < -0.98) {
        const railLim = BED_HALF_W - it.r - 0.02;
        it.x = clamp(it.x, -railLim, railLim);
      } else if (it.kind === 'part') {
        const partLim = 3.04;
        if (it.x < -partLim) {
          it.x = -partLim;
          it.vx = Math.abs(it.vx) * 0.3;
        } else if (it.x > partLim) {
          it.x = partLim;
          it.vx = -Math.abs(it.vx) * 0.3;
        }
      }

      bedItems.push(it);
    } else if (it.state === 'falling_front') {
      it.vy -= 28 * dt;
      it.vz = Math.max(1.8, it.vz);
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.z += it.vz * dt;
      it.tiltX += 6.5 * dt;

      if (it.y <= -1.22) {
        const wx = it.x;
        const kind = it.kind;
        const pIdx = it.partIndex;
        removeItemVisual(it);
        state.items.splice(i, 1);

        if (kind === 'part' && pIdx != null) {
          recordPartCollection(pIdx, wx);
        } else {
          const val = kind === 'silver' ? 2 : 1;
          state.coins += val;
          state.collectedCoins += val;
          state.trayFlash = 0.9;
          state.trayFlashColor = kind === 'silver' ? 0x5ef2b4 : 0xffd36e;

          if (state.simTimeMs - state.lastCascadeSimMs < 950) {
            state.comboCount += 1;
          } else {
            state.comboCount = 0;
          }
          state.lastCascadeSimMs = state.simTimeMs;

          dom.coinPill.classList.add('is-gain');
          setTimeout(() => dom.coinPill.classList.remove('is-gain'), 280);

          spawnTrayPop(`+${val}`, wx, kind === 'silver');
          if (window.CoinAudioHook) {
            window.CoinAudioHook.onCascade(state.comboCount, val);
          }
          updateHud();
          saveStore();
        }
      }
    } else if (it.state === 'falling_side') {
      const dir = it.x >= 0 ? 1 : -1;
      it.vy -= 26 * dt;
      it.vx = dir * Math.max(1.3, Math.abs(it.vx));
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.z += it.vz * 0.4 * dt;
      it.tiltZ += dir * 6.0 * dt;

      if (it.y <= -1.85) {
        removeItemVisual(it);
        state.items.splice(i, 1);
        state.lostSideCoins += 1;
        if (window.CoinAudioHook) {
          window.CoinAudioHook.onSideLoss();
        }
        saveStore();
      }
    }
  }

  if (deckItems.length > 1) {
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < deckItems.length; i++) {
        for (let j = i + 1; j < deckItems.length; j++) {
          const a = deckItems[i];
          const b = deckItems[j];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const minD = a.r + b.r;
          const dSq = dx * dx + dz * dz;
          if (dSq < minD * minD) {
            const d = Math.sqrt(dSq) || 0.001;
            const nx = dSq > 1e-6 ? dx / d : ((a.uid + b.uid) % 2 ? 1 : -1);
            const nz = dSq > 1e-6 ? dz / d : 0.1;
            const pen = (minD - d) * 0.5;
            a.x -= nx * pen;
            b.x += nx * pen;
            a.z -= nz * pen;
            b.z += nz * pen;
            const limA = BED_HALF_W - a.r - 0.05;
            const limB = BED_HALF_W - b.r - 0.05;
            a.x = clamp(a.x, -limA, limA);
            b.x = clamp(b.x, -limB, limB);
            a.z = Math.max(a.z, PUSHER_Z_MIN + a.r + 0.04);
            b.z = Math.max(b.z, PUSHER_Z_MIN + b.r + 0.04);
          }
        }
      }
    }
  }

  if (bedItems.length > 1) {
    bedItems.sort((a, b) => a.z - b.z);
    for (let iter = 0; iter < 10; iter++) {
      for (let i = 0; i < bedItems.length; i++) {
        const a = bedItems[i];
        const minZa = state.pusherZ + a.r;
        if (a.z < minZa) a.z = minZa;

        for (let j = i + 1; j < bedItems.length; j++) {
          const b = bedItems[j];
          let dx = b.x - a.x;
          let dz = b.z - a.z;
          const minD = a.r + b.r;
          const dSq = dx * dx + dz * dz;
          if (dSq >= minD * minD) continue;

          if (Math.abs(dx) < 0.0008 && dz >= 0) {
            dx = ((a.uid * 7 + b.uid * 13) % 2 === 0 ? 1 : -1) * 0.0025;
          }
          const d = Math.sqrt(dx * dx + dz * dz) || 0.001;
          const nx = dx / d;
          const nz = dz / d;
          const pen = minD - d;

          const aPinned = a.z <= state.pusherZ + a.r + 0.015;
          let wa;
          let wb;
          if (aPinned) {
            wa = 0.08;
            wb = 0.92;
          } else {
            const invA = 1 / a.mass;
            const invB = 1 / b.mass;
            const invSum = invA + invB;
            wa = (invA / invSum) * (state.pusherVelZ > 0 ? 0.32 : 0.5);
            wb = 1 - wa;
          }

          a.x -= nx * pen * (aPinned ? 0.2 : 0.5);
          b.x += nx * pen * (aPinned ? 0.8 : 0.5);
          a.z -= nz * pen * wa;
          b.z += nz * pen * wb;

          if (a.z < state.pusherZ + a.r) a.z = state.pusherZ + a.r;
          if (b.z < state.pusherZ + b.r) b.z = state.pusherZ + b.r;

          if (a.z < -0.98) {
            const rl = BED_HALF_W - a.r - 0.02;
            a.x = clamp(a.x, -rl, rl);
          } else if (a.kind === 'part') {
            a.x = clamp(a.x, -3.04, 3.04);
          }

          if (b.z < -0.98) {
            const rl = BED_HALF_W - b.r - 0.02;
            b.x = clamp(b.x, -rl, rl);
          } else if (b.kind === 'part') {
            b.x = clamp(b.x, -3.04, 3.04);
          }

          if (iter === 0 && pen > 0.035 && state.simTimeMs - state.lastClinkSimMs > 85) {
            state.lastClinkSimMs = state.simTimeMs;
            if (window.CoinAudioHook) {
              window.CoinAudioHook.onClink(Math.min(5, pen * 24));
            }
          }
        }
      }
    }
  }

  for (let i = 0; i < bedItems.length; i++) {
    const it = bedItems[i];
    if (it.kind !== 'part' && it.z >= -0.95 && Math.abs(it.x) > BED_HALF_W + 0.04) {
      it.state = 'falling_side';
      it.vy = -0.5;
      it.vx = (it.x >= 0 ? 1 : -1) * 1.4;
      continue;
    }

    if (it.z > DROP_FRONT_Z && Math.abs(it.x) <= BED_HALF_W + 0.14) {
      it.state = 'falling_front';
      it.vy = -0.4;
      it.vz = Math.max(2.0, state.pusherVelZ + 1.2);
      continue;
    }

    if (it.z > LIP_Z - it.r * 0.45) {
      const over = clamp((it.z - (LIP_Z - it.r * 0.45)) / (it.r * 0.65), 0, 1);
      it.tiltX = over * 0.34;
    } else if (it.kind !== 'part' && it.z >= -0.95 && Math.abs(it.x) > BED_HALF_W - it.r * 0.35) {
      const overX = clamp((Math.abs(it.x) - (BED_HALF_W - it.r * 0.35)) / (it.r * 0.45), 0, 1);
      it.tiltZ = (it.x >= 0 ? 1 : -1) * overX * 0.32;
    } else {
      it.tiltX = 0;
      it.tiltZ = 0;
    }
  }

  state.trayFlash = Math.max(0, state.trayFlash - dt * 2.6);

  for (let k = state.flyingOrbs.length - 1; k >= 0; k--) {
    const fo = state.flyingOrbs[k];
    const t = clamp((state.simTimeMs - fo.startSimMs) / fo.durMs, 0, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    const midX = (fo.startX + fo.endX) * 0.5;
    const midY = Math.min(fo.startY, fo.endY) - 48;
    const inv = 1 - ease;
    const cx = inv * inv * fo.startX + 2 * inv * ease * midX + ease * ease * fo.endX;
    const cy = inv * inv * fo.startY + 2 * inv * ease * midY + ease * ease * fo.endY;
    const sc = 1.15 - 0.45 * ease;
    fo.el.style.transform = `translate3d(${cx}px, ${cy}px, 0) scale(${sc})`;
    if (t >= 1) {
      if (fo.el.parentNode) fo.el.parentNode.removeChild(fo.el);
      pulseHeaderSlot(fo.partIndex);
      state.flyingOrbs.splice(k, 1);
    }
  }

  if (
    state.completed &&
    !state.resultShownForRun &&
    state.resultRevealAtSimMs > 0 &&
    state.simTimeMs >= state.resultRevealAtSimMs
  ) {
    state.resultShownForRun = true;
    openResultModal();
  }
}

function syncSceneVisuals() {
  const timeSec = state.simTimeMs * 0.001;
  pusherGroup.position.set(0, 0, state.pusherZ);

  const aimX = state.aimNormX * DROP_RAIL_HALF_W;
  aimCoinMesh.position.x = aimX;
  aimCoinMesh.rotation.y = timeSec * 2.2;
  aimBeamMesh.position.x = aimX;
  aimTargetRing.position.x = aimX;
  aimTargetRing.position.z = Math.max(-3.05, state.pusherZ - 0.55);
  aimTargetRing.position.y = state.pusherZ > -2.9 ? PUSHER_H + 0.03 : 0.03;

  matTrayBasin.emissive.setHex(state.trayFlash > 0.05 ? state.trayFlashColor : 0x6e470c);
  matTrayBasin.emissiveIntensity = 0.35 + state.trayFlash * 0.95;
  trayGlowLight.color.setHex(state.trayFlash > 0.05 ? state.trayFlashColor : 0xffcb6b);
  trayGlowLight.intensity = 4.2 + state.trayFlash * 9.5;
  matTrayStrip.opacity = 0.58 + state.trayFlash * 0.42;

  syncCrownVisuals(timeSec);

  for (let i = 0; i < state.items.length; i++) {
    const it = state.items[i];
    if (!it.mesh) continue;
    it.mesh.position.set(it.x, it.y, it.z);
    it.mesh.rotation.set(it.tiltX, it.rotY, -it.tiltZ);

    if (it.kind === 'part' && it.bodyMesh && it.bodyMesh.userData.sculpt) {
      it.bodyMesh.userData.sculpt.rotation.y = timeSec * 1.15 + it.partIndex;
      const halo = it.bodyMesh.userData.halo;
      if (halo) {
        const s = 1 + Math.sin(timeSec * 4.2 + it.partIndex) * 0.06;
        halo.scale.set(s, s, 1);
      }
    }

    if (it.shadowMesh) {
      const onSurface = it.state === 'bed' || it.state === 'pusher_deck';
      it.shadowMesh.visible = onSurface;
      if (onSurface) {
        it.shadowMesh.position.set(it.x + 0.05, it.y + 0.006, it.z + 0.07);
      }
    }
  }
}

function fitCamera() {
  const w = dom.shell.clientWidth || window.innerWidth || 360;
  const h = dom.shell.clientHeight || window.innerHeight || 640;
  renderer.setSize(w, h, false);

  const aspect = w / h;
  camera.aspect = aspect;
  camera.fov = 46;

  const vHalfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const hHalfTan = vHalfTan * aspect;
  const reqHalfWidth = 5.65;
  const distForWidth = reqHalfWidth / Math.max(0.18, hHalfTan);
  const dist = Math.max(19.2, distForWidth);

  const hudPx = dom.hudTop ? dom.hudTop.offsetHeight : 120;
  const hudRatio = clamp(hudPx / h, 0.12, 0.28);
  const targetY = 0.55 + hudRatio * 2.6;
  const targetZ = -0.95 - hudRatio * 1.1;

  const dir = new THREE.Vector3(0, 0.77, 0.638).normalize();
  camera.position.set(
    dir.x * dist,
    targetY + dir.y * dist,
    targetZ + dir.z * dist
  );
  camera.lookAt(0, targetY - 0.35, targetZ + 0.45);
  camera.updateProjectionMatrix();
}

function clientXToNormX(clientX) {
  const rect = dom.shell.getBoundingClientRect();
  const localX = clientX - rect.left;
  const leftPx = worldToShellPx(-DROP_RAIL_HALF_W, 1.3, -3.7).x;
  const rightPx = worldToShellPx(DROP_RAIL_HALF_W, 1.3, -3.7).x;
  const span = Math.max(40, rightPx - leftPx);
  const u = (localX - leftPx) / span;
  return clamp(u * 2 - 1, -1, 1);
}

function isAnyModalOpen() {
  return (
    !dom.startOverlay.classList.contains('is-hidden') ||
    !dom.modalCodex.classList.contains('is-hidden') ||
    !dom.modalSettings.classList.contains('is-hidden') ||
    !dom.modalResult.classList.contains('is-hidden')
  );
}

function isInsideDropZone(clientX, clientY) {
  const rect = dom.shell.getBoundingClientRect();
  const localX = clientX - rect.left;
  const localY = clientY - rect.top;
  const hudBottom = dom.hudTop ? dom.hudTop.offsetHeight + 4 : 124;
  const crownTopY = worldToShellPx(0, 3.65, -5.05).y - 12;
  const minDropY = Math.max(hudBottom, crownTopY);
  const maxDropY = worldToShellPx(0, 0, LIP_Z).y;
  const minDropX = worldToShellPx(-BED_HALF_W - 0.85, 0, 0.5).x;
  const maxDropX = worldToShellPx(BED_HALF_W + 0.85, 0, 0.5).x;
  return (
    localY >= minDropY &&
    localY <= maxDropY &&
    localX >= minDropX &&
    localX <= maxDropX
  );
}

dom.canvas.addEventListener('pointermove', (e) => {
  if (!state.started || isAnyModalOpen()) return;
  if (!isInsideDropZone(e.clientX, e.clientY)) return;
  state.aimNormX = clientXToNormX(e.clientX);
});

dom.canvas.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) return;
  if (typeof e.button === 'number' && e.button > 0) return;
  if (!state.started || isAnyModalOpen()) return;
  if (!isInsideDropZone(e.clientX, e.clientY)) return;
  e.preventDefault();
  const normX = clientXToNormX(e.clientX);
  state.aimNormX = normX;
  dropCoinAtNormX(normX, false);
});

dom.btnStart.addEventListener('click', (e) => {
  e.stopPropagation();
  startGame();
});

dom.btnCodex.addEventListener('click', (e) => {
  e.stopPropagation();
  dom.modalSettings.classList.add('is-hidden');
  dom.modalResult.classList.add('is-hidden');
  renderCodexModal();
  dom.modalCodex.classList.remove('is-hidden');
});

dom.btnCloseCodex.addEventListener('click', (e) => {
  e.stopPropagation();
  dom.modalCodex.classList.add('is-hidden');
});

dom.btnSettings.addEventListener('click', (e) => {
  e.stopPropagation();
  dom.modalCodex.classList.add('is-hidden');
  dom.modalResult.classList.add('is-hidden');
  updateHud();
  dom.modalSettings.classList.remove('is-hidden');
});

dom.btnCloseSettings.addEventListener('click', (e) => {
  e.stopPropagation();
  dom.modalSettings.classList.add('is-hidden');
});

dom.btnToggleMute.addEventListener('click', (e) => {
  e.stopPropagation();
  state.muted = !state.muted;
  if (!state.muted && window.CoinAudioHook) {
    window.CoinAudioHook.unlock();
  }
  syncAudioLayers();
  updateHud();
  saveStore();
});

dom.btnRetrySettings.addEventListener('click', (e) => {
  e.stopPropagation();
  retrySameDay();
});

dom.btnRetryResult.addEventListener('click', (e) => {
  e.stopPropagation();
  retrySameDay();
});

dom.btnResultCodex.addEventListener('click', (e) => {
  e.stopPropagation();
  dom.modalResult.classList.add('is-hidden');
  renderCodexModal();
  dom.modalCodex.classList.remove('is-hidden');
});

dom.btnCloseResult.addEventListener('click', (e) => {
  e.stopPropagation();
  dom.modalResult.classList.add('is-hidden');
});

dom.btnWindup.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.coins < TRICKLE_CAP) {
    state.coins = Math.min(TRICKLE_CAP, state.coins + 3);
    state.recoveryTimerMs = 0;
    if (window.CoinAudioHook) {
      window.CoinAudioHook.unlock();
      window.CoinAudioHook.onDrop('silver');
    }
    showToast('비상 태엽 감기 완료 +3');
    updateHud();
    saveStore();
  }
});

if (window.CoinAudioHook) {
  window.CoinAudioHook.on('orgel', (ev) => {
    const idx = PARTS.findIndex((p) => p.layerKey === ev.layer);
    if (idx >= 0 && dom.slots[idx]) {
      dom.slots[idx].classList.add('is-note-active');
      setTimeout(() => {
        if (dom.slots[idx]) dom.slots[idx].classList.remove('is-note-active');
      }, 150);
    }
  });
}

window.addEventListener('resize', () => {
  fitCamera();
  syncSceneVisuals();
  renderer.render(scene, camera);
});

initSessionFromStore();
fitCamera();
syncSceneVisuals();
renderer.render(scene, camera);

let lastRafMs = performance.now();
let accumulator = 0;
let fpsSmooth = 60;

function animate(nowMs) {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastRafMs) * 0.001));
  lastRafMs = nowMs;

  const instFps = 1 / rawDt;
  fpsSmooth = fpsSmooth * 0.92 + instFps * 0.08;
  state.fps = fpsSmooth;

  accumulator += rawDt;
  let steps = 0;
  while (accumulator >= FIXED_DT && steps < 10) {
    stepPhysicsSubstep(FIXED_DT);
    accumulator -= FIXED_DT;
    steps++;
  }
  if (steps === 10) accumulator = 0;

  syncSceneVisuals();
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);

function getQaState() {
  const codexCount = PARTS.filter((p) => (state.codex.parts[p.id]?.count || 0) > 0).length;
  return {
    started: state.started,
    completed: state.completed,
    dateKey: state.dateKey,
    coins: state.coins,
    coinsUsed: state.coinsUsed,
    collectedCoins: state.collectedCoins,
    lostSideCoins: state.lostSideCoins,
    collectedCount: state.slots.filter(Boolean).length,
    slots: state.slots.slice(),
    codexCount,
    completedDaysCount: Object.keys(state.codex.completedDays).length,
    fps: Math.round(state.fps),
    muted: state.muted,
    pusherZ: Number(state.pusherZ.toFixed(3)),
    resultVisible: !dom.modalResult.classList.contains('is-hidden'),
    activePartsOnTable: state.items
      .filter((it) => it.kind === 'part')
      .sort((a, b) => a.partIndex - b.partIndex)
      .map((it) => ({
        partIndex: it.partIndex,
        id: it.id,
        name: it.name,
        x: Number(it.x.toFixed(3)),
        z: Number(it.z.toFixed(3)),
        itemState: it.state
      }))
  };
}

window.__marbleMint = {
  getState: getQaState,
  start: () => {
    startGame();
    return getQaState();
  },
  dropAt: (normX) => {
    const ok = dropCoinAtNormX(Number(normX) || 0, false);
    syncSceneVisuals();
    renderer.render(scene, camera);
    return { dropped: ok, state: getQaState() };
  },
  stepMs: (ms) => {
    const totalSec = Math.max(0, Number(ms) || 0) * 0.001;
    const totalSteps = Math.ceil(totalSec / FIXED_DT);
    for (let i = 0; i < totalSteps; i++) {
      stepPhysicsSubstep(FIXED_DT);
    }
    syncSceneVisuals();
    renderer.render(scene, camera);
    return getQaState();
  },
  retrySameDay: () => {
    retrySameDay();
    syncSceneVisuals();
    renderer.render(scene, camera);
    return getQaState();
  },
  setMuted: (flag) => {
    state.muted = !!flag;
    syncAudioLayers();
    updateHud();
    saveStore();
    return getQaState();
  }
};
