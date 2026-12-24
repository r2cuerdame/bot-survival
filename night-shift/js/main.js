import * as THREE from 'three';
import { createShift, monitorsFor, screensFor, teamFor, senseFor, WATCH, LAST_STEP, TRIAL, STARS, CAMS, KNOCKS, LAST, LAST_DAY, BRISK, CANS } from './core.js';
import { canState, strungAt } from './cans.js';
import { arrange, W } from './layout.js';
import { makeOffice, FAR } from './office.js';
import { makeSet, NAMES, reletter } from './world.js';
import { makeAnimal, poseAnimal, makeBoot, spinAt } from './cast.js';
import { createSound } from './sound.js';
import { makeCostume } from './costume.js';
import { DISGUISE, spotAt } from './disguise.js';
import { seatAt, lidAt } from './lurk.js';
import { makeLurker } from './lurker.js';
import { strainAt, CALM } from './strain.js';
import { mark } from './mark.js';
import { blendAt } from './blend.js';
import { makeCamo } from './camo.js';
import { makeChase, BEAT } from './chase.js';
import { picture, aside } from './stuff.js';
import { hintFor, nudgeFor } from './hint.js';
import { hitAt, over, outline } from './reach.js';
import { makeDawn } from './dawn.js';
import { makeMenu } from './menu.js';
import { say } from './lang.js';
import { GLOOM, makeLump, gloomAt, jolted, sink, lift as rise } from './gloom.js';
import { SENSES, drawScope, propAt, resting, startle, makePuff } from './senses.js';
import { makeSpill, toil, BOXES } from './boxes.js';
import { dress, mudBoot, LINES, PLEA_FROM, MUD_FROM } from './clues.js';

const query = new URLSearchParams(location.search);
const QA = query.get('qa') === '1';
const SEED = query.get('seed');
const DRAFT = QA && { brisk: BRISK, cans: CANS }[query.get('rule')] || null;
const STAGE = QA && query.get('stage') ? (query.get('stage') === 'all' ? 'all' : Number(query.get('stage'))) : null;
const $ = (id) => document.getElementById(id);
const box = $('frame');
const canvas = $('stage');
const ui = Object.fromEntries(['here', 'wide', 'lamp', 'fill', 'load', 'tip', 'pow', 'say', 'card', 'again', 'title', 'qa', 'shade', 'last', 'lead', 'go', 'blink', 'aim', 'safe', 'leave', 'night', 'listen', 'scope', 'clank'].map((k) => [k, $(k)]));
const sound = createSound();
const KEY = 'nightShiftSenses.save';
const NIGHT = 3;
const save = {};
const MODES = [
  ...[1, 2, 3, 4].map((n) => ({ id: `${n}`, title: `근무 ${n}` }))
];
const NEAR = 1.5;
let version = MODES.some((m) => m.id === query.get('v')) ? query.get('v') : '';
let trial = false;
function recall() {
  Object.keys(save).forEach((k) => delete save[k]);
  Object.assign(save, { caught: 0, kicks: 0, tries: 0, clears: 0, day: 1, told: {}, tried: {}, runs: {}, cleared: {}, opened: {}, miss: { day: 0, n: 0, last: '' } });
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { save.kicks = 0; }
  save.night = NIGHT;
  if (!Number.isInteger(save.best)) save.best = Math.max(save.done ? 3 : 0, (Math.floor(save.day) || 1) - 1);
  save.best = clamp(save.best, 0, LAST_STEP);
  save.day = TRIAL; save.runs ||= {}; save.cleared ||= {}; save.opened ||= {};
  version ||= MODES.some((m) => m.id === save.version) ? save.version : MODES[0].id;
  save.tried ||= {};
  trial = false;
}
const three = () => !!shift?.R.senses?.ear;
const mum = () => !!shift?.R.senses;
const stepping = () => level === null && night === TRIAL;
const onward = () => stepping() && +version < LAST_STEP;
const gridFor = (n, stage) => (n === TRIAL && stage === null ? WATCH[version].map((place) => ({ place, eye: 'A' })) : screensFor(n, stage !== null));
const opening = (s) => { const e = s.script.find((x) => x.kind === 'real'); return { to: e.route[0], at: e.at }; };
const stale = (s) => { const past = save.opened[version] || [], now = opening(s), last = past[past.length - 1]; return !!s.R.begin && !!last && (Math.abs(now.at - last.at) < NEAR || (past.length > 1 && past.every((x) => x.to === now.to))); };
function deal(options) {
  let s = null;
  for (let i = 0; i < 40 && (!s || stale(s)); i++) s = createShift({ ...options, seed: SEED ? Number(SEED) : (Math.random() * 2 ** 32) >>> 0 });
  return s;
}
const recordOpening = () => { if (level === null && night === TRIAL) { save.opened[version] = [...(save.opened[version] || []), opening(shift)].slice(-2); store(); } };
let denied = null;
const starved = () => !!shift.R.senses.cost && shift.power < shift.R.senses.cost;
const scanning = () => mode === 'play' && !!shift.scan && !shift.scan.done;
const store = () => { if (trial) return; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { return; } };

const KIND = { rabbit: '토끼', raccoon: '너구리', giraffe: '기린', leopard: '표범', chameleon: '카멜레온' };
const WHO = { rabbit: '토끼가', raccoon: '너구리가', giraffe: '기린이', leopard: '표범이', chameleon: '카멜레온이', sheep: '양이' };
const WAY = { hall: '복도로', kitchen: '주방으로', stairs: '계단으로', storage: '창고로', vent: '환풍구로', door: '뒷문으로', laundry: '세탁물 통로로', fence: '담장을 넘어' };
const CALLS = {
  day1: ['자정부터 여섯 시까지예요.', '애들이 방에서 나오면 화면을 열고 발로 차 넣으세요.', '한 마리도 나가면 안 됩니다.'],
  day2: ['주방에도 모니터를 달았어요.', '오늘부터 너구리도 있어요.', '한 마리도 나가면 안 됩니다.'],
  day3: ['세탁실에도 모니터를 달았어요.', '오늘부터 양도 있어요. 양은 차지 마세요.', '한 마리도 나가면 안 됩니다.'],
  mid: ['지금 화면 보고 있죠?', '방금 문소리 안 났어요?', '여보세요? 여보세요?'],
  again: ['어제 일은 못 본 걸로 할게요.', '한 마리도 나가면 안 됩니다.'],
  done: ['고생했어요. 다들 방에 있네요.', '내일도 그 자리로 오세요.'],
  full: ['고생했어요. 다들 방에 있네요.', '내일은 더 달 모니터가 없어요.'],
  ...LINES,
  day5: ['오늘부터 표범도 있어요.', '한 마리도 나가면 안 됩니다.'],
  leopard: ['오늘부터 표범도 있어요.', '한 마리도 나가면 안 됩니다.'],
  chameleon: ['오늘부터 카멜레온도 있어요.', '한 마리도 나가면 안 됩니다.'],
  1: ['자정부터 여섯 시까지, 한 마리도 내보내지 마세요.', '방에서 나온 애는 화면을 열고 발로 차 넣으세요.'],
  2: ['주방에도 모니터를 달았어요.', '한 마리도 나가면 안 됩니다.'],
  3: ['세탁실에도 모니터를 달았어요.', '한 마리도 나가면 안 됩니다.'],
  4: ['모니터는 이제 다 달았어요.', '한 마리도 나가면 안 됩니다.'],
  final: ['오늘은 전화할 일이 없을 거예요.']
};
const WRONG = { mop: '청소하던 양이었다', back: '돌아가는 중이었다', room: '방에 잘 있었다', empty: '허공을 찼다', echo: '여긴 그림자만 비쳤다', hint: '아직 안 나갔다' };

const HINT = {
  next: (c) => `${WHO[c.who]} 아까부터 ${NAMES[CAMS[c.cam]]} 쪽을 봐요.`,
  free: (c) => `${NAMES[CAMS[c.cam]]} 쪽은 잠갔어요. 거긴 아무도 못 나가요.`,
  fake: (c) => `${WHO[c.who]} 나와도 그냥 두세요. 금방 들어가요.`,
  quiet: () => '이제 나갈 애는 없어요. 시계만 보세요.'
};

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const target = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 0, depthBuffer: true });
const office = makeOffice();
const sets = CAMS.map(() => null);
const setAt = (i) => (sets[i] ||= makeSet(CAMS[i]));
let screens = screensFor(NIGHT);
const placeOf = (i) => screens[i].place;
const viewAt = (i) => setAt(placeOf(i)).use(screens[i].eye);
const small = CAMS.map(() => null);
const smallAt = (i) => (small[i] ||= target(300, 225));
const large = target(756, 567);
large.samples = 4;
const mirror = [target(560, 420), target(560, 420)];
const spare = target(300, 225);
const mirrorCam = new THREE.PerspectiveCamera(33, 4 / 3, 0.1, 40);
const tag = (id, i, eye) => picture(320, 240, (g) => {
  g.font = '23px Jua'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(0,0,0,.55)';
  const s = `${i + 1}${eye === 'B' ? '-B' : ''} ${say(NAMES[id] || id)}`; const w = g.measureText(s).width;
  g.beginPath(); g.roundRect(12, 12, w + 18, 32, 6); g.fill(); g.fillStyle = '#eafff2'; g.fillText(s, 21, 29);
  g.beginPath(); g.arc(296, 28, 6, 0, 7); g.fillStyle = '#ff5147'; g.fill();
}, null, false);
const named = new Map();
const labelAt = ({ place, eye }) => { const k = `${place}${eye}`; if (!named.has(k)) named.set(k, tag(CAMS[place], place, eye)); return named.get(k); };
let tenth = null;
const cast = { rabbit: makeAnimal('rabbit'), raccoon: makeAnimal('raccoon'), giraffe: makeAnimal('giraffe'), leopard: aside(() => makeAnimal('leopard')), chameleon: aside(() => makeAnimal('chameleon')), sheep: makeAnimal('sheep') };
const boot = makeBoot();
const chase = makeChase(office);
office.relish((what) => { if (what === 'mug') sound.sip(); else sound.bite(); });
const dawn = makeDawn(office);
const lurker = aside(() => makeLurker());
const lump = aside(() => makeLump());
const puff = SENSES.on ? aside(() => makePuff()) : null;
const spill = makeSpill(), heap = aside(() => makeLump()), folk = (set, i) => shift.crew.filter((a) => a.at === i && a.who !== 'sheep' && ['cross', 'back'].includes(a.state)).map((a) => set.place(a.p, new THREE.Vector3()));
const camo = makeCamo(renderer);
let veiled = null;
const costumes = {};
const costumeAt = (id) => {
  if (!DISGUISE[id]) return null;
  if (!costumes[id]) { costumes[id] = makeCostume(DISGUISE[id].as, DISGUISE[id].size); setAt(CAMS.indexOf(id)).scene.add(costumes[id].root); }
  return costumes[id];
};
const murkAt = (i) => (mode === 'play' ? (shift.murk?.(i) ?? 0) * (1 - (impact?.cam === i ? jolted(impact.u) : 0)) : 0);
const coats = () => [...Object.values(cast).map((m) => m.root), ...Object.values(costumes).map((c) => c.clue)];
const bows = {};
const tuckAt = (i, a, on) => {
  const goal = on && !a.ice && gloomAt(CAMS[i], murkAt(i)) ? murkAt(i) * (1 - (shift.facing(i) ? glare : 0)) : 0, b = (bows[a.who] ||= { k: 0, at: 0 }), dt = clock - b.at;
  b.at = clock; b.k = dt > 0.5 ? goal : b.k + (goal - b.k) * Math.min(1, dt * GLOOM.tuck.speed);
  return b.k < 0.001 ? 0 : b.k;
};
const nookAt = (i, a, p) => {
  const off = a.who === 'raccoon' && spotAt(CAMS[i], p)?.[4];
  return off && !(gloomAt(CAMS[i], 1) && shift.gloomy?.(i) && Math.hypot(...off) < GLOOM.lump.snug) ? off : null;
};
const mopTurn = (id, p) => (id === 'laundry' && p < 0.6 ? -0.7 : 0.5);
const TWITCH = [0.7, 2.5, 4.0, 6.3, 8.2], WAG = 0.55;
const twitch = (a, t) => {
  const seen = (gaze[a.who] || 0) * 2.8, from = shift.watched(a.at) ? seen - (TWITCH.filter((x) => x <= seen).pop() ?? 99) : -1;
  return from >= 0 && from < WAG ? from / WAG : 0;
};

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };
recall();
let L = arrange(4);
let shift = null;
let night = save.day;
let level = null;
let hint = '';
let mode = 'title';
let clock = 0;
let since = 0;
let chair = -1;
let chairGoal = -1;
let zoomK = 0;
let zoomOn = null;
let shake = 0;
let impact = null;
let call = null;
let ending = null;
let turn = 0;
let raise = 0;
let hold = 0;
let foley = {};
let tick = 0;
let wrongWhy = '';
let tallyFor = -1;
let warmed = false;
let added = null;
let mirrored = false;
let side = 0;
let lift = 0;
let gaze = {};
const peep = { x: 0, y: 0, tx: 0, ty: 0 };
let knockAt = -9;
let knockEnd = -9;
let lever = 0;
let litAt = [];
let hush = 0;
let pace = 0;
let cues = 0;
let turnOf = 0;
let rung = -1;
let glare = 0;
let finger = null;
let clacked = 0;
let flash = 0;
let mouse = null;
let aimed = '';
let nudge = 0, clank = null;
let coming = null;
let homed = false;
let ear = 0;
let waves = [];
let heard = [];
let arm = null;
let iced = {};

function layout() {
  const vw = innerWidth, vh = innerHeight;
  const ratio = clamp(vh / vw, 1.72, 2.3);
  const cw = Math.min(vw, vh / ratio);
  screens = gridFor(night, level);
  L = arrange(screens.length, Math.round(W * ratio), Math.max(0, ui.safe.offsetHeight - (vh - cw * ratio)) / cw * W);
  box.style.width = `${cw}px`; box.style.height = `${cw * ratio}px`;
  box.style.setProperty('--u', `${cw / W}px`);
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.setSize(cw, cw * ratio, false);
  office.size(L);
  office.build(L, L.mon.map((_, i) => smallAt(i).texture), screens.map(labelAt));
  for (let i = 0; i < monitorsFor(night); i++) dress(setAt(i), night);
  mudBoot(boot, night);
  const y = (L.H / 2 - L.base) / 100;
  mirrorCam.position.set(0.0, y * 0.5 + 1.5, 9.2); mirrorCam.lookAt(0, y * 0.5 + 0.1, 2);
  ui.tip.style.top = `calc(var(--u)*${L.big.y + L.big.h + 26})`;
  ui.wide.style.top = `calc(var(--u)*${L.wide.y})`; ui.here.style.top = `calc(var(--u)*${L.wide.y - 62})`; ui.load.style.top = `calc(var(--u)*${L.lamp.y - 86})`; ui.lamp.style.top = `calc(var(--u)*${L.lamp.y})`;
  ui.pow.style.top = `calc(var(--u)*${L.big.y + 8})`;
  ui.listen.style.top = `calc(var(--u)*${L.ear.y})`; ui.scope.style.top = `calc(var(--u)*${L.big.y + L.big.h + 12})`;
}

const show = (el, on, text) => { el.hidden = !on; if (!on || text === undefined) return; const html = say(text); if (el.dataset.v !== html) { el.dataset.v = html; el.innerHTML = html; } };

const after = (n) => (n === TRIAL ? n : Math.min(LAST_DAY, n + 1));
const datePad = () => (night === TRIAL ? office.date(+version, +version + 1) : office.date(night, after(night)));
function fresh(n, stage = STAGE) {
  night = n; level = stage;
  const rules = n >= LAST ? { length: 13 } : DRAFT && stage === null && +version === LAST_STEP ? DRAFT : {}, kind = n < LAST && stage === null ? senseFor(+version) : teamFor(n >= LAST ? 0 : stage);
  hint = ''; office.refill(); office.map.drop(true); office.mood(level === null ? n : 0); datePad();
  shift = deal({ shift: n, rules, cover: arrange(gridFor(n, stage).length).cover, ...kind });
  chairGoal = shift.side;
  impact = null; foley = {}; zoomK = 0; zoomOn = null; side = 0; lift = 0; gaze = {}; lever = 0; litAt = []; knockAt = knockEnd = -9; turn = 0; raise = 0; ending = null; wrongWhy = ''; added = null; glare = 0; finger = null; ear = 0; waves = []; heard = []; arm = null; iced = {};
  layout();
}

function home(n) {
  if (trial) recall(); else if (mode === 'clear' && onward()) version = save.version;
  dawn.stop(); coming = null; sound.stop();
  fresh(n ?? TRIAL); mode = 'title'; since = 0;
  letter(); menu.paint();
}
function letter() {
  $('name').textContent = document.title = say('야간 근무'); ui.lead.textContent = say('한 마리도 내보내지 말 것'); ui.last.textContent = say('내일도 출근하세요');
  ui.here.textContent = say('다른 화면은 여기를 눌러서 보세요'); ui.wide.textContent = say('전체보기'); ui.pow.textContent = say('뻥!');
  ui.go.textContent = say('근무 시작'); $('lampword').textContent = say('조명'); ui.load.innerHTML = say('조명은 누르고 있기<br>많이 쓰면 차단기가 내려가요');
}
function retune() {
  named.forEach((t) => t.dispose()); named.clear(); tenth?.dispose(); tenth = tag('감시실', 9);
  reletter(); datePad(); office.map.print(); layout(); letter();
}
const menu = makeMenu({
  box, sound, retune, pick: (n) => { version = save.version = `${n}`; store(); home(); },
  state: () => ({ count: LAST_STEP, best: save.best, night: +version, home }),
  start: () => { sound.touch(); begin(night); },
  erase: () => { try { localStorage.removeItem(KEY); } catch { save.kicks = 0; } version = ''; recall(); store(); home(); }
});

const jobs = [];
function prepare(n) {
  if (n > LAST) return;
  for (let i = 0; i < monitorsFor(n); i++) jobs.push(() => {
    const set = setAt(i); dress(set, n); dress(set, night);
    ready(smallAt(i), set.scene, set.camera);
  });
  jobs.push(() => { mudBoot(boot, n); mudBoot(boot, night); if (n >= MUD_FROM) ready(smallAt(1), setAt(1).scene, setAt(1).camera); });
  if (n < LAST || mirrored) return;
  mirrored = true;
  jobs.push(() => ready(mirror[0], office.scene, mirrorCam), () => { if (mode !== 'ending') renderMirror(true); });
  WAKE.forEach((i) => jobs.push(() => { if (mode !== 'play') renderWatcher(i, true); }));
}
function ready(rt, scene, camera) {
  scene.traverse((o) => { if (o.material?.map) renderer.initTexture(o.material.map); });
  renderer.setRenderTarget(rt); renderer.compileAsync(scene, camera); renderer.setRenderTarget(null);
}

function connect() { if (added && added.at < 0) { added.at = clock; sound.signal(added.cam); } }

function phoneCall(lines, then) { mode = 'call'; since = 0; call = { lines, i: -1, t: 0, k: 0, step: 'ring', then, rung: -1 }; }

function begin(n) {
  mode = 'shift'; since = 0; coming = { n, set: false };
  ui.night.innerHTML = `<p>${say(level === null ? MODES.find((m) => m.id === version).title : '근무 시작')}</p><b>00:00</b>`;
}
function driveShift() {
  const n = coming.n;
  if (!coming.set) {
    if (since < 0.3) return;
    coming.set = true; save.tries++; save.runs[version] = (save.runs[version] || 0) + 1; store(); dawn.stop(); fresh(n); prepare(n); sound.start();
    return;
  }
  if (since < 1.75) return;
  phoneCall(n >= LAST ? CALLS.final : level === null ? CALLS[version] : CALLS[STARS[level]] || CALLS.again, play);
}
function play() { recordOpening(); connect(); mode = 'play'; since = 0; call = null; shift.chair = chair; shift.side = chairGoal = chair < 0 ? -1 : 1; sound.start(); }
function retry() { save.tries++; save.runs[version] = (save.runs[version] || 0) + 1; store(); fresh(night, level); chairGoal = chair < 0 ? -1 : 1; play(); sound.back(); }

function fall() { mode = 'ending'; Object.assign(ending, { step: 'fall', t: 0 }); sound.drone(14); if (chair < 1) { chairGoal = 1; sound.slide(); } }

function finish() {
  since = 0; impact = null; sound.stop(); sound.whine(0);
  if (shift.over === 'clear') {
    save.clears++; save.cleared[version] = 1; save.miss = { day: 0, n: 0, last: '' };
    if (level === null && night < LAST) { if (night === LAST_DAY) save.done = true; save.best = Math.max(save.best, night === TRIAL ? +version : night); }
    if (onward()) save.version = `${+version + 1}`;
    store();
    if (night >= LAST) { ending = {}; fall(); return; }
    mode = 'dawn'; homed = false; coming = null; dawn.start(onward());
  } else {
    const again = save.miss.day === night;
    save.miss = { day: night, n: again ? save.miss.n + 1 : 1, last: again || mum() ? save.miss.last : '' };
    if (mum()) { const h = nudgeFor(shift.loss, save.tried, save.miss.last, save.hinted ||= {}, { dark: shift.gloomy(shift.out.at), prop: !!KNOCKS[CAMS[shift.out.at]], all: ['ear', 'prop', 'lamp'].filter((k) => (k === 'lamp' ? shift.R.lamp : shift.R.senses[k])) }); save.miss.last = h.kind; hint = h.text; if (h.kind) save.hinted[h.kind] = (save.hinted[h.kind] || 0) + 1; }
    else if (save.miss.n >= 2 && shift.loss) { const h = hintFor(shift.loss, save.miss.last, (c) => NAMES[CAMS[c]], (w) => KIND[w]); save.miss.last = h.kind; hint = h.text; }
    mode = 'out'; if (!shift.facing(shift.out.at)) zoomOn = shift.eyes[shift.out.at][0]; zoomK = Math.max(zoomK, 0.01); sound.gone(); store(); }
}

function handle(e) {
  if (e.type === 'look') { sound.touch(); sound.creak(); }
  else if (e.type === 'sit') { sound.touch(); sound.slide(); if (!save.told.sit) { save.told.sit = 1; store(); } }
  else if (e.type === 'zoom') { sound.look(e.cam); zoomOn = e.screen; }
  else if (e.type === 'back') { sound.back(); impact = null; wrongWhy = ''; if (shift.used.spared && !save.told.sheep) { save.told.sheep = 1; store(); } }
  else if (e.type === 'lampon') sound.lampOn();
  else if (e.type === 'scan') { heard = []; sound.scan(shift.scan.hear.map((v) => ({ who: v.who, cam: CAMS[v.cam], pan: e.cam === null ? panOf(v.cam) : 0 })), e.cam !== null, shift.scan.dur); }
  else if (e.type === 'unscan') sound.unscan();
  else if (e.type === 'heard') { sound.unscan(); if (!save.tried.ear) { save.tried.ear = 1; store(); } }
  else if (e.type === 'prod') { sound.prod(e.prop, Object.values(e.acts)[0]); if (!save.tried.prop) { save.tried.prop = 1; store(); } }
  else if (e.type === 'stack') { if (shift.watched(e.cam)) sound.stack(); }
  else if (e.type === 'hear') { sound.ear(true); heard = []; }
  else if (e.type === 'deaf') { sound.ear(false); if (!save.told.ear && shift.listened > 1.5) { save.told.ear = 1; store(); } }
  else if (e.type === 'flicker') sound.tick(panOf(e.cam) * (shift.facing(e.cam) ? 0 : 1));
  else if (e.type === 'gloom') sound.blackout(panOf(e.cam));
  else if (e.type === 'bright') sound.relit(panOf(e.cam));
  else if (e.type === 'ice') sound.freeze();
  else if (e.type === 'rush') sound.dart();
  else if (e.type === 'lampoff') { sound.lampOff(); if (!save.tried.lamp && shift.burned > 0.5) { save.tried.lamp = 1; store(); } if (!save.told.lamp && shift.burned > 1) { save.told.lamp = 1; store(); } }
  else if (e.type === 'overload') { arm = null; sound.whine(0); sound.clack(); flash = 1; if (!save.told.load) load = true; }
  else if (e.type === 'signal') sound.signal(e.cam);
  else if (e.type === 'knock') { knockAt = clock; if (e.fixed) knockEnd = clock + 0.12; sound.knock(e.fixed); }
  else if (e.type === 'job') { sound.job(e.kind, e.screen === undefined ? 0 : panAt(e.screen)); if (e.kind === 'power') { zoomOn = null; zoomK = 0; impact = null; litAt = []; } }
  else if (e.type === 'loose') { impact = null; wrongWhy = ''; pace = 0; cues = 0; sound.hush(0.2); sound.spill(e.from * 0.8); }
  else if (e.type === 'caught') sound.caught(e.who === 'raccoon');
  else if (e.type === 'missed') sound.whiff();
  else if (e.type === 'done') { save.told[e.kind] = 1; if (e.kind === 'power') save.told.load = 1; load = false; store(); }
  else if (e.type === 'gone') { if (shift.loss?.chance) { save.told.chance = 1; store(); } }
  else if (e.type === 'returned') { save.caught++; save.told.chance = 1; store(); zoomOn = null; zoomK = 0; sound.hush(1); }
  else if (e.type === 'turnaway') { sound.chair(); sound.slide(); }
  else if (e.type === 'pick') { sound.slide(); sound.pick(); const m = L.mon[4]; peep.x = peep.tx = 0; peep.y = peep.ty = 1 - (m.y + m.h / 2) / L.H * 2; }
  else if (e.type === 'grip') sound.grip();
  else if (e.type === 'power') sound.power();
  else if (e.type === 'lit') { litAt[e.screen] = clock; sound.lit(e.screen, panAt(e.screen)); }
  else if (e.type === 'talk') { call = { line: CALLS.mid[Math.floor(shift.wall * 7) % CALLS.mid.length], clue: HINT[e.clue.type](e.clue) }; sound.murmur(call.line.length); }
  else if (e.type === 'hang' && e.cam !== undefined) { sound.string(); if ((save.told.string || 0) < 2) { save.told.string = (save.told.string || 0) + 1; store(); } }
  else if (e.type === 'clatter') { clank = { cam: e.cam, at: clock }; sound.clatter(panOf(e.cam) * (shift.facing(e.cam) ? 0 : 1)); }
  else if (e.type === 'hang') sound.hang();
  else if ((shift.hear || shift.scanning()) && ['move', 'noise', 'enter', 'guise'].includes(e.type)) return;
  else if (e.type === 'move') { const near = shift.watched(e.cam); sound.rustle(CAMS[e.cam], panOf(e.cam), near, muffled()); sound.step(e.who, CAMS[e.cam], panOf(e.cam), near, muffled()); }
  else if (e.type === 'noise' || (e.type === 'enter' && (shift.R.wool || e.who !== 'sheep'))) sound.rustle(CAMS[e.cam], panOf(e.cam), false, muffled());
  else if (e.type === 'guise') sound.rustle(CAMS[e.cam], panOf(e.cam), e.near, muffled());
  else if (e.type === 'latch') sound.latch(panOf(e.cam), shift.facing(e.cam), muffled());
  else if (e.type === 'creak') sound.hinge(panOf(e.cam), shift.facing(e.cam), muffled());
  else if (e.type === 'kick' || e.type === 'wrong') {
    if (e.type === 'kick' && shift.crew.find((a) => a.who === e.who).dizzy && !save.told.ice) save.told.ice = 1;
    impact = { cam: e.cam, screen: e.screen, hit: e.type === 'kick', guise: !!e.guise, who: e.who, at: clock, u: -1, done: false };
    if (e.type === 'wrong') wrongWhy = WRONG[e.why] || '';
    sound.swing();
  }
}

const muffled = () => (shift.job?.kind === 'phone' && shift.job.step === 'ring' ? 0.35 : 1);
const P = new THREE.Vector3(), Q = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), X = new THREE.Vector3(), M = new THREE.Matrix4();
const HIP = new THREE.Vector3(0.55, -2.2, -0.35);
const DOORWAY = new THREE.Vector3(1.8, 0, -1.95), DUCT = new THREE.Vector3(-0.35, 0, -1.95), LIT = new THREE.Vector3(-0.5, 0, -1.3), ASIDE = { raccoon: new THREE.Vector3(-0.6, 0, -0.3), giraffe: new THREE.Vector3(0.35, 0, -1.7), rabbit: new THREE.Vector3(2.6, 0, -1.0), leopard: new THREE.Vector3(-0.6, 0, -0.6), chameleon: new THREE.Vector3(-0.6, 0, -0.2) };

function seatAnimal(i, a, t) {
  const set = setAt(i), m = cast[a.who], root = m.root;
  const waiting = a.state === 'kicked' && impact && impact.cam === i && impact.who === a.who && impact.u < 0;
  const den = a.who === 'leopard' && seatAt(CAMS[i], a.state === 'kicked' ? a.hitAt : a.p);
  if (a.guise && den && (waiting || a.state === 'cross')) {
    const [, , at, tone, size] = den, eye = set.camera.position;
    [root, lurker.root].forEach((o) => { if (o.parent !== set.scene) set.scene.add(o); });
    root.position.set(...at); root.visible = false;
    lurker.root.position.copy(root.position); lurker.root.scale.setScalar(set.crawl ? 0.98 : 1.32); lurker.root.rotation.y = Math.atan2(eye.x - at[0], eye.z - at[2]);
    const beam = shift.lampOn(i) ? glare : 0; lurker.look(waiting ? 1 : Math.max(lidAt(a.lid), beam), tone[set.camera === set.eyes.A.camera ? 0 : 1] ?? tone[0], size, beam); lurker.root.visible = true;
    return;
  }
  if (a.who === 'chameleon') {
    const on = a.guise && (waiting || a.state === 'cross');
    camo.wear(m, on);
    if (on) {
      const p = waiting ? a.hitAt : a.p, eye = set.camera.position, k = waiting ? 0 : twitch(a, t), off = blendAt(CAMS[i], p)?.[2];
      if (root.parent !== set.scene) set.scene.add(root);
      set.place(p, root.position); if (off) root.position.add(X.set(...off));
      root.visible = true; root.scale.setScalar(set.crawl ? 0.98 : 1.32); root.rotation.set(0, Math.atan2(eye.x - root.position.x, eye.z - root.position.z), 0);
      poseAnimal(m, { mode: set.crawl ? 'crawl' : 'hide', t: 0 }); m.head.rotation.y = 0;
      m.eyes.forEach((e, n) => { e.cap.rotation.x = -0.7; e.pupil.rotation.set(Math.sin(k * Math.PI) * (n ? 0.5 : -0.4), Math.sin(k * Math.PI * 2) * (n ? 0.8 : -0.8), 0); });
      camo.ripple(Math.sin(k * Math.PI), t); veiled = a;
      return;
    }
  }
  const hand = set.pokes?.loose ? spill.hand(shift, a.who, CAMS[i]) : null;
  const jump = shift.nudge?.cam === i && !waiting && a.state !== 'kicked' ? startle(shift.nudge, a.who) : null, bare = jump?.kind === 'out' && jump.bare;
  if (!bare && !set.crawl && (waiting || ['cross', 'back', 'mop'].includes(a.state)) && (waiting ? bows[a.who]?.k ?? 0 : tuckAt(i, a, true)) > GLOOM.lump.until) {
    const pile = a.who === 'sheep' ? heap : lump, p = waiting ? a.hitAt : a.p, walking = !waiting && ((a.leaving && !(a.halt > 0)) || (a.move && !a.move.jump));
    if (pile.root.parent !== set.scene) set.scene.add(pile.root);
    set.place(p, pile.root.position); const off = a.guise && nookAt(i, a, p); if (off) pile.root.position.add(X.set(...off));
    const job = hand && toil(set.pokes.loose, hand, pile.root.position, folk(set, i));
    if (root.parent !== set.scene) set.scene.add(root); root.position.copy(pile.root.position);
    pile.body.rotation.z = waiting ? 0 : walking ? Math.sin(t * 5) * GLOOM.lump.waddle : Math.sin(twitch(a, t) * Math.PI) * GLOOM.nod;
    if (SENSES.on) cloak(set, jump, pile);
    if (job) { if (job.step) pile.body.rotation.z = Math.sin(t * 9) * GLOOM.lump.waddle; if (job.at && !jump) { pile.root.rotation.y = Math.atan2(job.at.x - pile.root.position.x, job.at.z - pile.root.position.z); pile.body.rotation.x = 0.42 * job.stoop; } }
    pile.root.visible = true; return;
  }
  const caught = waiting && shift.nudge?.cam === i && shift.nudge.acts?.[a.who] === 'out' && shift.nudge.t < SENSES.lag + SENSES.out.up + SENSES.out.stay;
  if (!bare && !caught && a.guise && a.who === 'raccoon' && (waiting || a.state === 'cross')) {
    const c = costumeAt(CAMS[i]), p = waiting ? a.hitAt : a.p, eye = set.eyes.A.camera.position;
    if (root.parent !== set.scene) set.scene.add(root);
    set.place(p, root.position); root.visible = false;
    const [, , side = 1, lift, , tilt] = spotAt(CAMS[i], p) || [], off = nookAt(i, a, p); if (off) root.position.add(X.set(...off));
    c.root.position.copy(root.position); c.root.rotation.y = Math.atan2(eye.x - root.position.x, eye.z - root.position.z);
    c.pose(side, waiting ? 0 : twitch(a, t), lift, tilt); c.root.visible = true;
    c.tuck(tuckAt(i, a, !waiting));
    return;
  }
  if (waiting && root.parent === set.scene) { root.visible = true; return; }
  if (root.parent !== set.scene) set.scene.add(root);
  root.visible = true; root.scale.setScalar(set.crawl ? 0.98 : i ? 1.32 : 1.2); root.rotation.set(0, 0, 0);
  const phase = a.slot * 1.9;
  const flying = impact && impact.cam === i && impact.who === a.who && impact.u >= 0;
  if (flying && impact.hit) {
    const u = clamp(impact.u / 0.85), from = a.hitAt ?? a.p;
    set.place(from, P); set.place(Math.max(0, from - 0.7), Q);
    const off = impact.guise && (a.who === 'raccoon' ? nookAt(i, a, from) : a.who === 'chameleon' && blendAt(CAMS[i], from)?.[2]); if (off) P.add(X.set(...off)); if (impact.guise && den) P.set(...den[2]);
    root.position.lerpVectors(P, Q, ease(u) * 0.9 + u * 0.1); root.position.y += Math.sin(u * Math.PI) * (set.crawl ? 0.25 : 1.05);
    root.rotation.set(-u * 9, set.heading(from) + u * 5, u * 3);
    const q = u < 0.13 ? 1 - Math.sin(u / 0.13 * Math.PI) * 0.35 : 1; root.scale.y *= q;
    root.visible = u < 1;
    poseAnimal(m, { mode: 'fly', t }); return;
  }
  if (a.state === 'kicked') { root.visible = false; return; }
  if (i === 0) {
    const s = set.slots[a.who];
    root.position.copy(s);
    const c = mode === 'play' && shift.chance?.step === 'scene' ? shift.chance : null;
    if (c && ASIDE[a.who]) root.position.lerp(ASIDE[a.who], ease((c.t - 0.2) / 0.7) * (1 - ease((c.t - BEAT.far[1]) / 0.4)));
    let face = Math.atan2(set.camera.position.x - s.x, set.camera.position.z - s.z) + Math.sin(t * 0.35 + phase) * 0.7;
    let pose = 'idle';
    if (a.state === 'hint') {
      const to = shift.crew.includes(a) && CAMS[a.route[0]] === 'vent' ? (shift.R.begin ? LIT : DUCT) : DOORWAY;
      if (a.t > shift.R.blip / 2) { root.position.copy(to); face = to !== DOORWAY ? Math.PI : Math.PI * 0.86; pose = 'hint'; }
    } else if (a.state === 'idle' && a.rest > 2) pose = 'dazed';
    if (pose === 'idle' && a.act && night >= PLEA_FROM && a.who !== 'sheep') { pose = 'plea'; face = Math.atan2(set.camera.position.x - s.x, set.camera.position.z - s.z); }
    root.rotation.y = face;
    if (flying) hop(root, m, t); else poseAnimal(m, { mode: pose, t: t + phase, act: a.act });
    return;
  }
  set.place(a.p, root.position);
  const job = hand && !bare ? toil(set.pokes.loose, hand, root.position, folk(set, i)) : null;
  const walking = a.state === 'gone' || (a.leaving && !(a.halt > 0)) || (a.move && !a.move.jump);
  const still = ['cross', 'back'].includes(a.state) && !walking;
  const cold = shift.crew.includes(a) && shift.frozen(a), dart = a.ice?.step === 'rush';
  let head = set.heading(a.p), pose = set.crawl ? 'crawl' : walking ? 'sneak' : a.last && a.stage === a.stops.length - 1 ? 'hint' : 'hide';
  if (a.state === 'back') { head += Math.PI; if (!set.crawl) pose = 'back'; }
  if (a.state === 'mop' && shift.R.wool) { if (!walking) { pose = 'mop'; head = Math.atan2(set.camera.position.x - root.position.x, set.camera.position.z - root.position.z) + mopTurn(set.id, a.p); } }
  else if (a.state === 'mop') {
    const leaving = a.t > a.dur - 2.4;
    if (a.t > 2.4 && !leaving) { pose = set.crawl ? 'idle' : 'mop'; head = Math.atan2(set.camera.position.x - root.position.x, set.camera.position.z - root.position.z) + 0.5; } else { pose = 'back'; if (leaving) head += Math.PI; }
    if (set.crawl) root.scale.multiplyScalar(0.95);
  }
  if (a.state === 'gone') root.visible = a.p < 1;
  root.rotation.y = head;
  if (flying) { hop(root, m, t); return; }
  if (job?.at) {
    root.rotation.y = Math.atan2(job.at.x - root.position.x, job.at.z - root.position.z);
    poseAnimal(m, { mode: job.step ? 'back' : 'idle', t: job.step ? t * 1.6 : 0 });
    m.lean.rotation.set(0.08 + 0.62 * job.stoop, 0, 0); m.head.rotation.set(0.2 * job.stoop - 0.35 * job.high, 0, 0); m.arms.forEach((x, n) => { x.g.rotation.set(-0.9 - 1.5 * job.high, 0, (n ? -1 : 1) * 0.12); }); m.mop.visible = false;
    if (jump?.tall) { root.scale.y *= jump.tall; if (jump.kind === 'sneeze') { if (puff.root.parent !== set.scene) set.scene.add(puff.root); puff.look(jump.puff, root.position, set.camera.position); } }
    return;
  }
  const slow = ['crawl', 'back'].includes(pose) && still;
  if (bare) { leap(set, m, i, a, jump); return; }
  if (jump?.tall) { root.scale.y *= jump.tall; if (jump.kind === 'sneeze') { if (puff.root.parent !== set.scene) set.scene.add(puff.root); puff.look(jump.puff, root.position, set.camera.position); } }
  if (cold && a.state === 'cross' && !set.crawl) { const k = ease((clock - (iced[a.who] || clock)) / 0.09); poseAnimal(m, { mode: 'sneak', t: 0.44 }); m.lean.rotation.x = 0.34 - 0.26 * k; m.arms.forEach((x, i) => { x.g.rotation.x = -1.35 - 0.75 * k; x.g.rotation.z = (i ? 1 : -1) * (0.12 + 0.5 * k); }); m.legs[0].g.rotation.x = -0.95 * k; m.legs[0].g.position.y = 0.36 + 0.1 * k; root.position.y += Math.max(0, Math.sin(Math.min(1, (clock - (iced[a.who] || clock)) / 0.2) * Math.PI)) * 0.14; }
  else poseAnimal(m, { mode: dart && !set.crawl ? 'sneak' : pose, t: dart ? t * 2.6 + phase : slow ? phase + 0.6 + Math.sin(t * 0.6) * 0.05 : walking ? t * 0.62 + phase : t + phase, act: a.act });
  const bow = set.crawl ? 0 : tuckAt(i, a, still);
  if (bow > 0) { if (a.who === 'giraffe') m.neck.rotation.x += GLOOM.tuck.neck * bow; if (a.who === 'rabbit') m.ears.forEach((e) => { e.rotation.x += GLOOM.tuck.ears * bow; }); }
  const k = ease(gaze[a.who] || 0);
  if (k > 0 && still && !dart && a.state === 'cross' && !set.crawl) {
    const to = Math.atan2(set.camera.position.x - root.position.x, set.camera.position.z - root.position.z) - head;
    m.head.rotation.y += (clamp(Math.atan2(Math.sin(to), Math.cos(to)), -1.45, 1.45) - m.head.rotation.y) * k;
  }
}

function cloak(set, jump, pile = lump) {
  const e = set.camera.position, o = pile.root.position, s = GLOOM.lump.size, rise = jump?.kind === 'out' ? 0.2 + 0.8 * jump.rise : 1, tall = (jump?.tall ?? 1) * rise, wide = (jump?.wide ?? 1) * (1 + (1 - rise) * 0.35);
  pile.root.scale.set(s * wide, s * tall, s * wide); pile.root.rotation.set(0, Math.atan2(e.x - o.x, e.z - o.z), 0); pile.body.rotation.x = jump?.bow || 0;
  if (jump?.kind !== 'sneeze') { pile.root.rotation.y = 0; return; }
  if (puff.root.parent !== set.scene) set.scene.add(puff.root);
  puff.look(jump.puff, o, e);
}
function leap(set, m, i, a, jump) {
  const root = m.root, e = set.camera.position, dark = gloomAt(set.id, murkAt(i));
  tuckAt(i, a, false);
  const far = SENSES.come[set.id], spot = far && a.p < far[0] ? a.p + (far[1] - a.p) * ease(jump.fall) : a.p;
  set.place(spot, root.position); root.position.y += jump.hop; root.rotation.y = Math.atan2(e.x - root.position.x, e.z - root.position.z);
  poseAnimal(m, { mode: 'sneak', t: 0.44 }); m.lean.rotation.x = 0.08; m.head.rotation.y = 0;
  m.arms.forEach((x, n) => { x.g.rotation.x = -1.35 - 0.75 * jump.arms; x.g.rotation.z = (n ? 1 : -1) * (0.12 + 0.5 * jump.arms); });
  if (!dark || lump.root.visible) return;
  if (lump.root.parent !== set.scene) set.scene.add(lump.root);
  set.place(spot, lump.root.position); const f = 1 - 0.8 * ease(jump.fall), s = GLOOM.lump.size;
  lump.root.scale.set(s * (1 + (1 - f) * 0.35), s * f, s * (1 + (1 - f) * 0.35)); lump.root.rotation.set(0, 0, 0); lump.body.rotation.set(0, 0, 0); lump.root.visible = true;
}

function hop(root, m, t) {
  const u = clamp(impact.u / 0.4);
  root.position.y += Math.sin(u * Math.PI) * 0.45; root.rotation.z = Math.sin(u * Math.PI) * 0.5;
  poseAnimal(m, { mode: u < 1 ? 'fly' : 'dazed', t });
}

function placeBoot(i) {
  const set = viewAt(i), p = placeOf(i);
  if (!impact || impact.screen !== i) { boot.visible = false; set.punch(0); return; }
  const k = (clock - impact.at) / 0.62;
  if (boot.parent !== set.camera) set.camera.add(boot);
  const m = impact.who && cast[impact.who].root;
  if (impact.world === undefined) { P.set(0, 0, 0); if (m && m.parent === set.scene) P.copy(m.position); else if (p) set.place(0.5, P); else P.set(0.3, 0, 0); P.y += set.crawl ? 0.35 : 0.6; impact.world = P.clone(); }
  set.punch(ease((clock - impact.at) / 0.17) * (1 - ease((clock - impact.at - 0.55) / 0.35)), impact.world);
  if (k > 1.15) { boot.visible = false; return; }
  boot.visible = true;
  impact.spot = set.camera.worldToLocal(impact.world.clone()).multiplyScalar(0.9);
  const reach = k < 0.27 ? ease(k / 0.27) : 1 - ease((k - 0.42) / 0.6);
  boot.position.lerpVectors(HIP, impact.spot, 0.12 + 0.88 * clamp(reach));
  Y.subVectors(HIP, impact.spot).normalize(); Z.set(0, 1, -0.4); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y);
  boot.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}

const shown = {};
const strained = () => (mode === 'play' && shift.R.lamp && !shift.job && !shift.chance ? shift.power <= shift.R.lamp.crit ? 2 : shift.power <= shift.R.lamp.low ? 1 : 0 : 0);
const wear = { stage: 0, from: 0, now: CALM, office: 0 };
function renderFeed(screen, rt) {
  const set = viewAt(screen), i = placeOf(screen);
  Object.values(cast).forEach((m) => { if (m.root.parent === set.scene) m.root.visible = false; });
  if (costumes[set.id]) costumes[set.id].root.visible = false;
  lurker.root.visible = lump.root.visible = heap.root.visible = false; veiled = null; if (puff) puff.root.visible = false;
  if (set.pokes) { const n = mode === 'play' && shift.nudge?.cam === i ? shift.nudge : null; set.pokes.pose(n?.prop, n?.t ?? 9); set.pokes.tape(!!shift.R.senses?.prop, mode === 'play' ? shift.rests : null, denied && { prop: denied.prop, t: clock - denied.at }); if (BOXES.on) set.pokes.spill(spill, !!shift.R.senses?.prop); }
  set.cans?.show(mode === 'play' || mode === 'out' ? canState(shift.bell, shift.rung, i) : null, mode === 'play' && !!shift.R.alarm);
  set.trace?.show(mode === 'play' || mode === 'out' ? shift.marks?.[i] : null, shift.time, clock, murkAt(i) * (1 - (mode === 'play' && shift.view === screen ? glare : 0)));
  let open = 0;
  const c = mode === 'play' ? shift.chance : null;
  if (mode === 'out' && screen === zoomOn) {
    const t = Math.max(0, since - 0.9) % 3.6, p = 0.4 + clamp(t / 2.7) * 0.6;
    seatAnimal(i, { who: shift.out.who, slot: 0, state: p >= 1 ? 'gone' : 'cross', leaving: true, p, t: 1, dur: 5 }, clock * 1.3);
    open = clamp((p - 0.72) / 0.16);
  } else {
    for (const a of shift.crew) {
      if (a.at !== i || a.state === 'gap' || a.state === 'home') continue;
      if (!shift.frozen(a)) iced[a.who] = 0; else iced[a.who] ||= clock;
      seatAnimal(i, a, iced[a.who] || clock);
      if (a.state === 'cross' && a.last) open = Math.max(open, a.leaving ? 0.12 + clamp((a.p - set.open) / 0.1) * 0.88 : a.stage === a.stops.length - 1 ? 0.12 : 0);
      if (i === 0 && a.state === 'hint' && CAMS[a.route[0]] !== 'vent') open = Math.max(open, clamp(a.t / a.dur * 2.4 - 1.2));
    }
    if (i === 0 && c?.step === 'scene' && c.t > BEAT.door[0]) open = chase.shove(set, cast[c.who], c.who, c.t, clock);
    else if (i === 0) open = Math.max(open, shift.crew.some((a) => a.state === 'gap' && a.from === 0 && CAMS[a.route[a.leg]] !== 'vent') ? 0.7 : 0);
  }
  set.glass?.show(mode === 'play' && !shift.cams[i].dark ? shift.echo(i)?.who : null, clock, Math.min(0.2, clock - (shown[i] || 0))); shown[i] = clock;
  placeBoot(screen);
  if (i === 0 && c?.step === 'scene' && zoomOn === 0) { set.punch(1.25, P.set(1.72, 1.12, -1.9)); set.camera.fov = 29; set.camera.updateProjectionMatrix(); }
  if (i === 0 && tallyFor !== save.kicks) paintTally(set);
  set.tick(clock + i * 1.7, open, wear.stage > 0);
  const lit = mode === 'play' && shift.view === screen ? glare : 0;
  const beam = () => set.shine(lit * (0.45 + 0.55 * wear.now.room), wear.now.tilt, wear.now.warm);
  beam(); mark(lit);
  set.sag(wear.now); set.gloom(murkAt(i), lit);
  if (veiled) {
    set.shine(0);
    const beside = shift.crew.some((b) => b !== veiled && b.at === i && !['gap', 'home'].includes(b.state)), dusky = !!set.glass && Object.values(set.glass.shades).some((m) => m.visible);
    camo.copy(rt, set, [cast.chameleon.root, boot], shift, `${veiled.p} ${open}`, beside || dusky); beam();
  }
  sink(coats(), gloomAt(set.id, murkAt(i)) ? murkAt(i) * (1 - lit) : 0);
  renderer.setRenderTarget(rt); renderer.render(set.scene, set.camera); renderer.setRenderTarget(null); rise(); mark(0);
}

const BEFORE = 17;
function paintTally(set) {
  tallyFor = save.kicks;
  const n = Math.min(60, BEFORE + save.kicks);
  const map = picture(400, 224, (g) => {
    g.strokeStyle = 'rgba(248,243,226,.95)'; g.lineWidth = 8; g.lineCap = 'round';
    for (let k = 0; k < n; k++) { const f = (k / 5) | 0, c = k % 5, x = 16 + (f % 4) * 98, y = 10 + ((f / 4) | 0) * 74; g.beginPath(); if (c < 4) { g.moveTo(x + c * 19, y); g.lineTo(x + c * 19 + 3, y + 54); } else { g.moveTo(x - 9, y + 43); g.lineTo(x + 70, y + 10); } g.stroke(); }
  });
  set.tally.material.map?.dispose(); set.tally.material.map = map; set.tally.material.needsUpdate = true;
}

const WATCHERS = ['rabbit', 'giraffe', 'raccoon', 'sheep'];
const WAKE = [5, 1, 7, 3, 0, 8, 2, 6];
const woken = (i) => ending && ending.step === 'stare' ? clamp((ending.t - 0.9 - WAKE.indexOf(i) * 0.17) / 0.22) : ending?.step === 'black' ? 1 : 0;
function renderWatcher(i, rehearse) {
  const set = viewAt(i), who = WATCHERS[i % 4], m = cast[who];
  Object.values(cast).forEach((x) => { if (x.root.parent === set.scene || x.root.parent === set.camera) x.root.visible = false; });
  if (costumes[set.id]) costumes[set.id].root.visible = false;
  lurker.root.visible = lump.root.visible = heap.root.visible = boot.visible = false;
  set.camera.add(m.root);
  m.root.visible = true; m.root.scale.setScalar(1); m.root.rotation.set(0, 0, 0);
  m.root.position.set(0, who === 'giraffe' ? -1.82 : who === 'rabbit' ? -1.28 : -1.1, -1.12);
  poseAnimal(m, { mode: 'stare', t: clock });
  set.punch(0); set.tick(clock + i * 1.7, 0); if (set.props) set.props.visible = false;
  renderer.setRenderTarget(rehearse ? spare : smallAt(i)); renderer.render(set.scene, set.camera); renderer.setRenderTarget(null);
  m.root.visible = false; if (set.props) set.props.visible = true;
}

const dusk = () => ending?.step === 'raise' ? 1 : ending?.step === 'turn' ? 1 - ease((turn - 0.3) / 0.3) : 0;
function renderMirror(rehearse) {
  mirror.reverse();
  const f = office.frames[4], shown = [f.u.feed.value, f.u.label.value];
  f.u.feed.value = mirror[1].texture;
  office.frames.forEach((x) => { x.u.linear.value = 1; });
  const seen = office.guard.root.visible; office.guard.root.visible = true; office.guard.shade(0);
  renderer.setRenderTarget(mirror[0]); renderer.render(office.scene, mirrorCam); renderer.setRenderTarget(null);
  office.guard.root.visible = seen; office.guard.shade(dusk());
  office.frames.forEach((x) => { x.u.linear.value = 0; });
  f.u.feed.value = mirror[0].texture;
  f.u.label.value = tenth;
  if (rehearse) [f.u.feed.value, f.u.label.value] = shown;
}

function drivePlay(dt) {
  if (hold > 0) { hold -= dt; return; }
  const c = shift.chance;
  if (arm) { if (arm.on === 'ear') { if (!shift.hear) shift.listen(true); } else if (shift.R.ice && !shift.lamp) shift.shine(true); }
  shift.update(dt);
  shift.take().forEach(handle);
  chair = shift.chair; chairGoal = shift.side;
  if (c && shift.chance) { driveChance(c); return; }
  const j = shift.job;
  if (j?.kind === 'phone' && j.step === 'ring' && Math.floor(j.t / 2.2) !== rung) { rung = Math.floor(j.t / 2.2); sound.ring(); }
  if (j?.kind !== 'phone') rung = -1;
  if (impact) {
    const p = clock - impact.at, before = impact.u;
    impact.u = p - 0.17;
    if (before < 0 && impact.u >= 0) { shake = 1; if (impact.hit) { save.kicks++; hold = 0.05; } store(); sound.boot(impact.hit); }
    if (!impact.hit && p > 0.95 && !impact.done) { impact.done = true; sound.cut(impact.cam); }
    if (p > (impact.hit ? 1.05 : 1.3) && shift.lock <= 0) { impact = null; wrongWhy = ''; }
  }
  screens.forEach((s, i) => { const on = shift.audible(s.place); if (on && !heard[i]) sound.overhear(CAMS[s.place], panAt(i)); heard[i] = on; });
  for (const a of shift.crew) {
    if (shift.hear || shift.scanning() || a.stun > 0 || shift.frozen(a)) continue;
    if (!['cross', 'back', 'mop'].includes(a.state) || shift.cams[a.at].dark > 0 || clock < (foley[a.who] || 0)) continue;
    if ((a.state !== 'mop' || shift.R.wool) && !(a.leaving && !(a.halt > 0)) && !(a.move && !a.move.jump)) continue;
    const hush = shift.hush(a.at);
    foley[a.who] = clock + (hush ? 1.38 : a.who === 'sheep' && !shift.R.wool ? 1.1 : a.state === 'cross' ? 1.35 : 1.4) * (0.92 + Math.random() * 0.16);
    sound.foley(hush ? 'cloth' : a.who, panOf(a.at), shift.facing(a.at), CAMS[a.at] === 'vent', muffled());
  }
  for (const a of shift.crew) gaze[a.who] = a.at > 0 && (a.state === 'cross' || (shift.gloomy(a.at) && ['back', 'mop'].includes(a.state))) && shift.watched(a.at) ? (gaze[a.who] || 0) + (shift.frozen(a) ? 0 : dt / 2.8) : 0;
  if (j?.kind === 'phone' && j.step === 'talk' && call && !call.told && j.t > 2.3) { call.told = true; sound.murmur(call.clue.length); }
  if (!j && call) call = null;
  if (shift.over) finish();
}

const MARKS = [[BEAT.held, (c) => sound.drag(c.from * 0.7)], [BEAT.door[0], () => sound.hinge(0, true, 0.5)], [BEAT.shove[0] + 0.05, () => sound.whiff()], [BEAT.shut, () => sound.shut()], [BEAT.back[0], (c) => sound.drag(c.from * 0.7)], [BEAT.back[1] - 0.12, () => sound.creak()]];
function driveChance(c) {
  const { warn, pass } = shift.R.chance;
  if (c.step === 'scene') {
    while (cues < MARKS.length && c.t >= MARKS[cues][0]) MARKS[cues++][1](c);
    const [a, b] = BEAT.near, [d, e] = BEAT.far; zoomOn = c.t >= a ? 0 : zoomOn; if (c.t >= a) zoomK = c.t < d ? clamp((c.t - a) / (b - a)) : 1 - clamp((c.t - d) / (e - d));
    return;
  }
  const u = c.step === 'warn' ? -1 + c.t / warn : c.t / pass;
  if (c.wall < pace || u > 1) return;
  pace = c.wall + (u < 0 ? 0.23 : 0.14);
  sound.near(c.who, u < 0 ? (1 + u) * 0.7 : 1 - Math.abs(u - 0.5), clamp(c.from * (u < 0 ? 0.95 : 1 - 2 * u), -0.95, 0.95));
}

const panOf = (p) => panAt(Math.max(0, screens.findIndex((s) => s.place === p)));
const panAt = (i) => clamp((L.mon[i].x + L.mon[i].w / 2 - W / 2) / 190, -0.7, 0.7);

function driveCall(dt) {
  const c = call; c.t += dt;
  if (c.step === 'ring') {
    if (Math.floor(c.t / 1.6) !== c.rung && (c.rung >= 0 || sound.audio.state === 'running' || c.t > 0.5)) { c.rung = Math.floor(c.t / 1.6); sound.ring(); }
    if (c.t > 8) { c.step = 'hang'; c.t = 0; }
  } else if (c.step === 'pick') { c.k = ease(c.t / 0.85); if (c.t > 0.85) nextLine(); }
  else if (c.step === 'talk') { c.k = 1; if (c.t > 1.0 + c.lines[c.i].length * 0.085) nextLine(); }
  else if (c.step === 'hang') { c.k = Math.min(c.k, 1 - ease(c.t / 0.6)); if (c.t > 0.65) c.then(); }
}
function nextLine() { const c = call; c.i++; c.t = 0; if (c.i >= c.lines.length) { c.step = 'hang'; sound.hang(); } else { c.step = 'talk'; connect(); sound.murmur(c.lines[c.i].length); } }

function driveEnding(dt) {
  const E = ending; E.t += dt;
  if (E.step === 'fall' && E.t > 3.1) { E.step = 'live'; E.t = 0; sound.signal(4); }
  if (E.step === 'raise') { raise = ease(E.t / 1.1); if (E.t > 1.9) { E.step = 'turn'; E.t = 0; sound.chair(); sound.drone(9); } }
  if (E.step === 'turn') { raise = 1 - ease(E.t / 1.4); turn = spinAt(E.t - 0.4); if (E.t > 5) { E.step = 'stare'; E.t = 0; } }
  if (E.step === 'stare' && E.t > 7.2) { E.step = 'black'; E.t = 0; }
}

const tally = () => (QA ? `<table>${[['조명 켠 횟수', shift.used.lamp], ['비춘 뒤 찬 횟수', shift.used.kick], ['비춘 뒤 그냥 넘긴 횟수', shift.used.pass], ['비춘 뒤 넘긴 양', shift.used.spared], ['찬 양', shift.used.sheep], ['듣기 횟수', shift.used.scan], ['물건 건드린 횟수', shift.used.prod]].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>` : '');
function report() {
  mode = 'clear'; since = 0; if (level === null) prepare(after(night));
show(ui.card, true, `<h2 style="color:#3a2430">근무 끝</h2><p>제자리로 찬 횟수 <b>${shift.kicks}번</b></p><p>괜히 찬 횟수 ${shift.wrong}번</p>${tally()}`);
}

const DRILLS = ['lack', 'lack nudge', 'on nudge'];
let drill = 0;
function rehearse() { show(ui.listen, true, `<u id="heard"></u><b>듣기</b>`); ui.listen.className = `${DRILLS[Math.floor(drill++ / 12)]} drill`; }

const scopeOf = ui.scope.getContext('2d');
let traced = '';
function listenHud(on, zoomed) {
  const s = shift.scan, live = !!s && !s.done, got = !!s && s.done;
  show(ui.listen, on, `<u id="heard"></u><b>${live ? '그만' : '듣기'}</b>`);
  if (!on) { show(ui.scope, false); traced = ''; return; }
  const nudged = ui.listen.classList.contains('nudge') && !ui.listen.classList.contains('drill') ? ' nudge' : '';
  ui.listen.className = (live ? 'on' : `${got ? 'got ' : ''}${starved() ? 'lack' : got || shift.scanable?.() ? '' : 'off'}`) + nudged;
  ui.listen.firstElementChild.style.transform = `scaleX(${live ? clamp(s.t / s.dur).toFixed(3) : 0})`;
  const panel = on && zoomed && !!s && s.cam !== null;
  show(ui.scope, panel);
  if (!panel) { traced = ''; return; }
  const k = Math.min(2, devicePixelRatio || 1) * box.offsetWidth / W, w = Math.round(358 * k), h = Math.round(66 * k);
  if (ui.scope.width !== w || ui.scope.height !== h) { ui.scope.width = w; ui.scope.height = h; traced = ''; }
  const upto = live ? clamp(s.t / s.dur) : 1, key = live ? '' : `${s.cam} ${s.hear.map((v) => v.who + v.way)}`;
  if (key && key === traced) return;
  traced = key; drawScope(scopeOf, w, h, s.hear.filter((v) => v.cam === s.cam), upto, live);
}

const CLANK = 2.6;
function clankHud() {
  const on = mode === 'play' && !!clank && clock - clank.at < CLANK && !shift.chance; if (!on) { show(ui.clank, false); return; }
  const flat = shift.view === null && !shift.away(), here = shift.view !== null && placeOf(shift.view) === clank.cam, m = L.mon[shift.eyes[clank.cam][0]];
  show(ui.clank, true, `<b>깡!</b>${flat || here ? '' : `<small>${NAMES[CAMS[clank.cam]]}</small>`}`);
  ui.clank.className = flat ? 'at' : ''; ui.clank.style.left = `calc(var(--u)*${flat ? m.x + m.w / 2 : W / 2})`; ui.clank.style.top = `calc(var(--u)*${flat ? m.y + m.h / 2 : L.big.y - 34})`;
}

const SEAT_TIP = '의자를 톡 하면 자리를 옮겨요';
const seatTip = () => !save.told.sit && !shift.job && shift.still() && since > 1.2 && !shift.crew.some((a) => a.who !== 'sheep' && a.at > 0);

function hud() {
  const h = Math.floor(shift.time / shift.R.length * 6 + 1e-6);
  const running = ['play', 'out', 'clear', 'shift'].includes(mode) || (mode === 'call' && since >= 0);
  office.wallClock.visible = mode !== 'ending'; if (mode === 'dawn') dawn.face(); else office.tell(running ? `0${h}:00` : '');
  if (mode !== 'dawn') office.clockGlow((mode === 'play' && (shift.chance || shift.cams.some((c) => c.dark > 0)) && clock % 0.5 < 0.25 ? 0.42 : 1) * (1 - 0.55 * hush));
  show(ui.title, mode === 'title');
  show(ui.qa, QA && mode === 'title');
  let tip = '';
  if (mode === 'play') {
    const j = shift.job;
    const zoomed = shift.view !== null && !shift.chance;
    const lampish = zoomed && !!shift.R.lamp && !shift.away(), earish = !!shift.R.hear && !zoomed && !shift.chance && !shift.job && shift.want === null;
    show(ui.wide, zoomed); ui.wide.classList.toggle('half', !!shift.R.lamp); ui.wide.classList.toggle('third', three()); ui.wide.classList.toggle('shut', scanning());
    show(ui.lamp, lampish || earish); $('lampword').textContent = say(earish ? '듣기' : '조명'); show(ui.load, lampish && !mum() && !shift.zoomLeft && !save.told.lamp && !!save.told.wide);
    if (lampish) { const s = strained(); ui.lamp.className = `${shift.lamp ? 'on ' : ''}${s > 1 ? 'crit' : s ? 'low' : ''}${shift.lampable() || shift.zoomLeft ? '' : ' off'}`; ui.fill.style.transform = `translateX(${(shift.power - 100).toFixed(1)}%)`; }
    if (earish) { const s = strained(); ui.lamp.className = `ear ${shift.hear ? 'on ' : ''}${s > 1 ? 'crit' : s ? 'low' : ''}`; ui.fill.style.transform = `translateX(${(shift.power - 100).toFixed(1)}%)`; }
    if (three()) { const flat = !zoomed && !shift.chance && !shift.away() && !shift.job && shift.want === null; if (flat) { const s = strained(); show(ui.lamp, true); ui.lamp.className = `bar ${s > 1 ? 'crit' : s ? 'low' : ''}`; ui.fill.style.transform = `translateX(${(shift.power - 100).toFixed(1)}%)`; } else if (zoomed && scanning()) ui.lamp.classList.add('off'); listenHud(zoomed || flat, zoomed); }
    ui.wide.classList.toggle('held', zoomed && shift.leaving);
    show(ui.here, zoomed && !shift.zoomLeft && !save.told.wide);
    if (shift.chance) tip = !save.told.chance && shift.chance.step !== 'scene' ? '지나갈 때 톡' : '';
    else if (j?.kind === 'power') tip = save.told.power ? '' : j.step === 'off' ? load ? '과부하로 차단기가 내려갔다<br>톡 하면 두꺼비집으로' : '톡 하면 두꺼비집으로' : j.step === 'at' ? '레버를 꾹 누르고 있기' : '';
    else if (j?.kind === 'phone' && j.step !== 'ring') tip = '';
    else if (shift.hear) tip = shift.heard < shift.R.hear.rise ? '쉿' : save.told.ear ? '' : '떨리는 화면에 누가 있다';
    else if (shift.view === null) { if (j?.kind === 'phone' && !save.told.phone) tip = '전화기를 톡'; else if (j?.kind === 'screen' && shift.want === null && !save.told.screen) tip = '지직거리는 화면을 톡'; else if (save.kicks === 0 && shift.want === null && since > 0.8 && shift.crew.some((a) => a.state === 'cross')) tip = '길목에 나온 애를 톡'; else if (earish && !save.told.ear && save.kicks > 0 && shift.still()) tip = '듣기를 누르고 있기'; else if (seatTip()) tip = SEAT_TIP; }
    else if (j?.kind === 'phone' && j.step === 'ring' && !impact && !save.told.phone) tip = '전화가 와요';
    else if (shift.broken(shift.view)) tip = shift.zoomLeft || save.told.screen ? '' : `화면을 톡톡 ${Math.max(0, shift.R.knocks - j.knocks)}번`;
    else if (impact) tip = impact.u > 0.15 ? impact.hit ? impact.guise ? { leopard: '표범이었다', chameleon: '카멜레온이었다' }[impact.who] || '너구리였다' : '' : wrongWhy : '';
    else if (!shift.zoomLeft && save.told.wide && (save.told.string || 0) < (shift.bell ? 1 : 2) && shift.hangable() && !inSight()) tip = '노란 X에 깡통 걸기';
    else if (mum() && !shift.zoomLeft) tip = save.kicks === 0 && !shift.gloomy(placeOf(shift.view)) && shift.crew.some((a) => shift.facing(a.at) && a.state === 'cross') ? '지금 톡!' : '';
    else if (!shift.zoomLeft && !save.told.sheep && shift.crew.some((a) => a.who === 'sheep' && shift.facing(a.at) && a.ice)) tip = '양은 그냥 넘기기';
    else if (!shift.zoomLeft && !save.told.ice && shift.crew.some((a) => a.who !== 'sheep' && shift.facing(a.at) && a.ice)) tip = shift.lamp ? '얼었다! 손을 떼고 차기' : '지금 톡!';
    else if (!shift.zoomLeft && shift.R.ice && !save.told.ice && shift.gloomy(placeOf(shift.view)) && !shift.lamp) tip = '어두우면 조명을 꾹';
    else if (!shift.zoomLeft) tip = save.kicks === 0 && shift.crew.some((a) => shift.facing(a.at) && a.state === 'cross') ? '지금 톡!' : '';
  }
  clankHud();
  if (mode === 'title' && drill < DRILLS.length * 12) rehearse(); else if (mode !== 'play' || !three()) { show(ui.listen, false); show(ui.scope, false); }
  if (mode !== 'play') { show(ui.lamp, false); show(ui.load, false); show(ui.wide, false); show(ui.here, false); }
  show(ui.tip, !!tip, tip);
  if (tip === SEAT_TIP && since - nudge > 7) { save.told.sit = 1; store(); } else if (tip !== SEAT_TIP) nudge = since;
  ui.tip.style.top = `calc(var(--u)*${mode === 'play' && shift.view === null ? (shift.R.hear || three() ? Math.min(L.tip, L.lamp.y - 72) : L.tip) : L.big.y + L.big.h + (ui.scope.hidden ? 22 : 92)})`;
  show(ui.pow, !!impact && impact.hit && impact.u > 0 && impact.u < 0.5);
  if (mode === 'call') {
    const c = call;
    show(ui.say, c.step !== 'hang' && c.step !== 'pick', c.step === 'ring' ? '전화가 온다<small>톡 하면 받기</small>' : `${c.lines[c.i] ?? ''}<small>톡 하면 넘기기</small>`);
  } else show(ui.say, mode === 'play' && shift.job?.kind === 'phone' && shift.job.step === 'talk', call?.told ? call.clue : call?.line);
  if (mode === 'out') {
    const a = shift.out;
    show(ui.card, since > 0.5, `<h2>${WHO[a.who]} 나갔다</h2><p>${[...a.trail.slice(0, -1).map((x) => `${NAMES[CAMS[x.cam]]} 지나`), WAY[CAMS[a.at]]].join(' ')} 탈출</p>${hint ? `<p class="hint">${hint}</p>` : ''}${tally()}`);
    ui.card.style.top = `calc(var(--u)*${L.big.y + L.big.h + 34})`;
    show(ui.again, since > 0.8, '다시 근무'); ui.again.style.top = `min(calc(var(--u)*${L.big.y + L.big.h + 34 + 14} + ${ui.card.offsetHeight}px), calc(var(--u)*${L.H - 66}))`;
  } else if (mode === 'clear') {
    ui.card.style.top = `calc(var(--u)*${L.H * 0.3})`;
    show(ui.again, since > 0.7, onward() ? '다음 근무' : '한 번 더'); ui.again.style.top = QA ? `calc(var(--u)*${L.H * 0.3 + 14} + ${ui.card.offsetHeight}px)` : `calc(var(--u)*${L.H * 0.3 + 206})`;
  } else { show(ui.card, false); show(ui.again, false); }
  show(ui.leave, !ui.again.hidden); ui.leave.style.top = ui.again.style.top;
  ui.night.style.opacity = mode === 'shift' ? ease(since / 0.26) : mode === 'call' && coming ? 1 - ease(since / 0.5) : 0;
  const E = ending;
  ui.shade.style.opacity = E ? (E.step === 'black' ? 1 : E.step === 'stare' ? ease((E.t - 4.8) / 2.4) : 0) : 0;
  ui.last.style.opacity = E?.step === 'black' ? ease((E.t - 0.7) / 1.4) : 0;
}

const spotted = new THREE.Vector3();
function bodiesAt(p, prop = null, reach = 1) {
  const i = placeOf(shift.view), set = viewAt(shift.view), n = shift.nudge;
  const gap = (a) => {
    if (a.at !== i || a.guise || !['cross', 'back', 'mop'].includes(a.state)) return 9;
    const out = n?.cam === i && n.acts[a.who] === 'out' && n.t > SENSES.lag && a.stun > 0;
    if (murkAt(i) > 0 && !out && !a.ice) return 9;
    if (a.who === 'sheep' && !shift.lift && murkAt(i) <= 0 && prop === BOXES.prop && shift.props?.boxes === 'up') return 9;
    const far = SENSES.come[set.id], at = out && far && a.p < far[0] ? far[1] : a.p;
    set.place(at, spotted); const hand = set.pokes?.loose && spill.hand(shift, a.who, CAMS[i]); if (hand) toil(set.pokes.loose, hand, spotted, folk(set, i)); const low = spotted.clone().project(set.camera); spotted.y += 1.5; spotted.project(set.camera);
    const u = (p.x - L.big.x) / L.big.w * 2 - 1, v = 1 - (p.y - L.big.y) / L.big.h * 2, wide = Math.abs(spotted.y - low.y) * 0.3;
    return v > low.y - 0.04 && v < spotted.y + 0.04 ? Math.min(8, Math.abs(u - spotted.x) / wide) : 8;
  };
  return shift.crew.map((a) => ({ who: a.who, gap: gap(a) })).filter((a) => a.gap < reach).sort((a, b) => a.gap - b.gap);
}

const inSight = () => { const i = placeOf(shift.view); return shift.crew.some((a) => a.at === i && !a.guise && a.state === 'cross' && (murkAt(i) <= 0 || !!a.ice || a.stun > 0)); };
const plainAt = (p, prop) => bodiesAt(p, prop).length > 0;
const sight = new THREE.Raycaster(), poked = new THREE.Vector2();
const drawn = (o) => !o || (o.visible && drawn(o.parent));
function aimAt(p) {
  if (!shift.crew.some((a) => a.task)) return null;
  const { camera } = viewAt(shift.view); sight.setFromCamera(poked.set((p.x - L.big.x) / L.big.w * 2 - 1, 1 - (p.y - L.big.y) / L.big.h * 2), camera);
  const all = bodiesAt(p, null, 9).map(({ who, gap }) => { const { root } = cast[who]; return { who, gap, seen: sight.intersectObject(root, true).find((h) => drawn(h.object))?.distance ?? 1e3, far: root.position.distanceTo(camera.position) }; });
  const i = placeOf(shift.view), coat = costumes[CAMS[i]]?.root, sly = shift.crew.find((a) => a.at === i && a.guise && a.who === 'raccoon' && a.state === 'cross');
  if (sly && coat) { const hit = sight.intersectObject(coat, true).find((h) => drawn(h.object)); if (hit) all.push({ who: sly.who, gap: 9, seen: hit.distance, far: 0 }); }
  return all.filter((a) => a.seen < 1e3 || a.gap < 1).sort((a, b) => a.seen - b.seen || a.far - b.far)[0]?.who ?? null;
}
const ringing = () => shift.job?.kind === 'phone' && shift.job.step === 'ring';
function spotOf(p) {
  const j = shift.job;
  if (shift.chance) return shift.chance.step === 'scene' ? 'scene' : 'grab';
  if (j?.kind === 'power' && j.step === 'off') return 'leave';
  if (j?.kind === 'power' && j.step === 'at') return 'lever';
  if (shift.away()) return j.kind === 'phone' ? 'peep' : '';
  if (three()) {
    if (scanning()) return over(L.ear, p, 5) ? 'listen' : 'wait';
    if ((shift.view !== null || (!j && shift.want === null)) && over(L.ear, p, 5)) return 'listen';
    if (shift.view !== null && !over(L.big, p, 8)) return shift.R.lamp && over(L.lamp, p, 5) ? 'lamp' : over(L.third, p, 5) ? 'wide' : '';
    const prop = shift.R.senses.prop && shift.view !== null && screens[shift.view].eye !== 'B' && propAt(CAMS[placeOf(shift.view)], (p.x - L.big.x) / L.big.w, (p.y - L.big.y) / L.big.h, shift.nudge?.fell && shift.nudge.t < 1.2 ? null : shift.props, shift.marks?.[placeOf(shift.view)]);
    if (prop && !shift.broken(shift.view) && !plainAt(p, prop)) return `prop ${prop}`;
    if (shift.view !== null && !shift.broken(shift.view) && shift.R.alarm?.rooms.includes(placeOf(shift.view)) && strungAt(CAMS[placeOf(shift.view)], (p.x - L.big.x) / L.big.w, (p.y - L.big.y) / L.big.h) && !inSight()) return 'string';
  }
  if (shift.view !== null) return over(L.big, p, 8) ? 'big' : shift.R.lamp && over(L.lamp, p, 8) ? 'lamp' : over(shift.R.lamp ? L.half : L.wide, p, 8) ? 'wide' : '';
  if (shift.R.ice && !j && shift.want !== null && over(L.lamp, p, 8)) return 'lamp';
  if (shift.R.hear && !j && over(L.lamp, p, 8)) return 'ear';
  if (office.map.up && over(L.held, p)) return 'paper';
  return hitAt(p, L, office.sitter(), ringing());
}

const DO = {
  scene: () => { if (save.caught) shift.skip(); },
  grab: () => shift.grab(),
  leave: () => shift.act(),
  lever: () => shift.grip(true),
  peep: (p) => { peep.tx = clamp(p.x / W * 2 - 1, -0.7, 0.7); peep.ty = 1 - p.y / L.H * 2; },
  big: (p) => shift.kick(aimAt(p)),
  lamp: (p, id) => { const lit = shift.shine(true); if (lit || shift.R.ice) { finger = id; arm = { on: 'lamp' }; } },
  ear: (p, id) => { office.map.drop(); finger = id; arm = { on: 'ear' }; shift.listen(true); },
  string: () => { if (!shift.hang() && shift.bell?.cam === placeOf(shift.view) && shift.lock <= 0) sound.tink(); },
  wide: () => { if (shift.back()) { sound.touch(); if (!save.told.wide) { save.told.wide = 1; store(); } } },
  ring: () => shift.act(),
  body: () => shift.sit(),
  seat: () => shift.sit(),
  mug: () => office.touch('mug', clock),
  donut: () => { const was = office.eaten(); office.touch('donut', clock); if (was >= 3) sound.crumb(); },
  keys: () => { office.touch('keys', clock, chair <= 0); sound.keys(); },
  bell: () => { office.touch('clock', clock); sound.rattle(); },
  phone: () => { office.touch('phone', clock); sound.click(); },
  map: () => { office.map.toggle(chair > 0 ? -1 : 1); sound.leaf(); },
  paper: () => { office.map.drop(); sound.leaf(); }
};
const PROPS = ['mug', 'donut', 'keys', 'bell', 'phone', 'map'];

const frameOf = (r, by, q) => `M${r.x - by + q} ${r.y - by}h${r.w + by * 2 - q * 2}a${q} ${q} 0 0 1 ${q} ${q}v${r.h + by * 2 - q * 2}a${q} ${q} 0 0 1 ${-q} ${q}h${-(r.w + by * 2 - q * 2)}a${q} ${q} 0 0 1 ${-q} ${-q}v${-(r.h + by * 2 - q * 2)}a${q} ${q} 0 0 1 ${q} ${-q}Z`;
function point() {
  const on = mouse && mode === 'play' && (shift.view !== null || shift.away() || shift.still()) ? spotOf(mouse) : '';
  if (on === aimed) return;
  aimed = on;
  box.style.cursor = on && on !== 'peep' && on !== 'scene' ? 'pointer' : '';
  const b = office.sitter(), i = /^mon(\d)$/.exec(on)?.[1];
  const d = on === 'body' ? outline(b) : on === 'seat' ? outline({ ...b, x: W - b.x }, false) : i ? frameOf(L.mon[i], 6, 10) : on === 'ring' ? frameOf(L.phone, 0, 14) : '';
  ui.aim.toggleAttribute('hidden', !d);
  if (!d) return;
  ui.aim.setAttribute('viewBox', `0 0 ${W} ${L.H}`);
  const [cut, line] = ui.aim.querySelectorAll('path');
  cut.setAttribute('d', on === 'body' || on === 'ring' ? '' : outline(b)); line.setAttribute('d', d); line.classList.toggle('empty', on === 'seat');
}

function press(p, id = 0) {
  if (mode === 'shift') { if (coming.set && since > 0.7) since = 1.75; return; }
  if (mode === 'dawn') { if (!dawn.skip() && save.clears > 1) dawn.hasten(); return; }
  if (mode === 'call') { const c = call; if (c.t < 0.18 && c.step !== 'ring') return; sound.touch(); if (c.step === 'ring') { c.step = 'pick'; c.t = 0; chairGoal = 0.5; sound.slide(); sound.pick(); } else if (c.step === 'talk') nextLine(); return; }
  if (mode === 'play') {
    const on = spotOf(p), i = /^mon(\d)$/.exec(on)?.[1];
    if (i) shift.look(+i);
    else if (on === 'listen') { office.map.drop(); if (!scanning() && starved()) { ui.listen.classList.remove('nudge'); void ui.listen.offsetWidth; ui.listen.classList.add('nudge'); } shift.listenIn?.(); }
    else if (on === 'wait') { ui.listen.classList.remove('nudge'); void ui.listen.offsetWidth; ui.listen.classList.add('nudge'); }
    else if (on.startsWith('prop ')) { const prop = on.slice(5); if (resting(shift, prop)) denied = { prop, at: clock }; else shift.prod?.(prop); }
    else if (on && (!PROPS.includes(on) || shift.still())) DO[on](p, id);
    else if (!on && shift.view !== null && !shift.leaving) { ui.wide.classList.remove('nudge'); void ui.wide.offsetWidth; ui.wide.classList.add('nudge'); }
    shift.take().forEach(handle);
    return;
  }
  if (mode === 'out' && since > 0.8) { retry(); return; }
  if (mode === 'clear' && since > 0.7) { sound.touch(); if (onward()) version = save.version; begin(night); return; }
  if (mode === 'ending') {
    const E = ending, r = L.mon[4];
    if (E.step === 'live' && E.t > 0.8 && p.x > r.x - 20 && p.x < r.x + r.w + 20 && p.y > r.y - 20 && p.y < r.y + r.h + 20) { E.step = 'raise'; E.t = 0; sound.touch(); sound.creak(); }
    else if (E.step === 'black' && E.t > 1.8) home();
  }
}

box.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (!e.isPrimary || e.button) return;
  const chip = e.target.closest?.('#qa span');
  if (chip) { trial = true; sound.touch(); if (chip.dataset.n === 'end') { fresh(LAST); prepare(LAST); ending = {}; fall(); } else { const day = /^n(\d)$/.exec(chip.dataset.n)?.[1]; if (day) fresh(+day, null); else fresh(TRIAL, null); chairGoal = chair < 0 ? -1 : 1; play(); if (['raccoon', 'leopard', 'chameleon'].includes(chip.dataset.n)) { shift.jobs = []; shift.chore = 1e9; const e = shift.plan.find((x) => x.kind === 'real' && x.route.length > 1); Object.assign(e, { who: chip.dataset.n, at: 0.5 }); shift.plan = [e, ...shift.plan.filter((x) => x !== e && x.at > 30)]; } else if (chip.dataset.n === 'chance') { shift.jobs = []; shift.chore = 1e9; setTimeout(() => { if (mode === 'play') { shift.flee(['raccoon', 'rabbit', 'giraffe', 'leopard'][turnOf++ % 4]); shift.take().forEach(handle); } }, 700); } else if (chip.dataset.n === 'drain') shift.power = 40; else if (chip.dataset.n === 'dark') shift.night.forEach((n) => { n.from = n.cam === 1 ? 1.2 : 1.8; n.to = 60; }); else if (chip.dataset.n === 'six') { shift.plan = []; shift.jobs = []; shift.noise = shift.chore = 1e9; shift.time = shift.R.length - 3; } } return; }
  const b = box.getBoundingClientRect();
  press({ x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * L.H }, e.pointerId);
});
box.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const b = box.getBoundingClientRect(); mouse = { x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * L.H }; });
box.addEventListener('pointerleave', () => { mouse = null; });
box.addEventListener('pointermove', (e) => {
  if (finger === null || e.pointerId !== finger || mode !== 'play') return;
  const b = box.getBoundingClientRect();
  if (!over(L.lamp, { x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * L.H }, 18)) { arm = null; finger = null; shift.shine(false); shift.listen(false); shift.take().forEach(handle); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
const release = () => { if (mode === 'play') { arm = null; finger = null; shift.grip(false); shift.shine(false); shift.listen(false); shift.take().forEach(handle); } };
['pointerup', 'pointercancel', 'blur'].forEach((n) => addEventListener(n, release));
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', layout);
const wake = () => { if (sound.audio.state !== 'running') sound.audio.unlock(); };
['pointerup', 'touchend', 'mousedown', 'keydown'].forEach((n) => document.addEventListener(n, wake, true));

function drive(dt) {
  if (mode === 'play') drivePlay(dt);
  else if (mode === 'call') driveCall(dt);
  else if (mode === 'ending') driveEnding(dt);
  else if (mode === 'shift') driveShift();
  else if (mode === 'dawn') {
    if (dawn.drive(dt, sound)) phoneCall(CALLS.done, report);
    else if (!homed && dawn.t > 1.6) { homed = true; shift.crew.forEach((a) => Object.assign(a, { state: 'idle', at: 0, p: 0, t: 0, route: null, kind: null, move: null, leaving: false, guise: false, flip: null, last: false, rest: 0 })); }
  }
  if (mode === 'title') shift.crew.forEach((a) => { a.t += dt; });
  if (mode !== 'play' && Math.abs(chair - chairGoal) > 0.001) { const d = chairGoal - chair, s = dt * 2 / 0.75; chair = Math.abs(d) <= s ? chairGoal : chair + Math.sign(d) * s; }
  glare = clamp(glare + (mode === 'play' && shift.lamp ? dt * 9 : -dt * 7)); flash = Math.max(0, flash - dt * 3);
  { const s = strained(); if (s !== wear.stage) { wear.stage = s; wear.from = clock; } wear.now = strainAt(s, clock - wear.from, glare, shift.lamp ? (shift.power - shift.R.lamp.crit) / shift.R.lamp.drain : 9); wear.office += (wear.now.office - wear.office) * Math.min(1, dt * (wear.now.office > wear.office ? 25 : 2.5)); sound.whine(s && shift.lamp ? (s > 1 ? 1 : 0.5) : s ? 0.18 * s : 0); if (s > 1 && clock > clacked) { clacked = clock + (shift.lamp ? 0.24 : 0.7); sound.clack(); } }
  const inView = mode === 'play' ? shift.view !== null : mode === 'out';
  if (!(mode === 'play' && shift.chance?.step === 'scene')) zoomK = clamp(zoomK + (inView ? dt / shift.R.zoom : -dt / shift.R.leave));
  const j = mode === 'play' ? shift.job : null;
  const turned = j?.kind === 'power' && !['off', 'back', 'light'].includes(j.step);
  side = clamp(side + (turned ? dt : -dt) / shift.R.turnAway);
  lift = clamp(lift + (j?.kind === 'phone' && ['pick', 'talk'].includes(j.step) ? dt : -dt) / 0.85);
  peep.x += (peep.tx - peep.x) * Math.min(1, dt * 2.6); peep.y += (peep.ty - peep.y) * Math.min(1, dt * 2.6);
  lever += ((j?.kind === 'power' && (j.step === 'at' ? j.held / shift.R.lever : 1)) - lever) * Math.min(1, dt * 14);
  hush = clamp(hush + (['play', 'out'].includes(mode) && shift.lit < screens.length ? dt * 3 : -dt * 0.8));
}

function fuzz() {
  if (mode !== 'play') return 0;
  const { zoomLeft, lock, R } = shift;
  if (shift.view !== null && zoomLeft > 0) { const u = R.zoom - zoomLeft, from = (R.zoom - R.static) / 2; return u > from && u < from + R.static ? 1 : 0; }
  if (shift.view === null && !shift.away() && lock > R.leave - R.leaveStatic && zoomK > 0) return 1;
  return 0;
}

function draw(dt) {
  tick++; if (shift) spill.watch(shift, hold > 0 ? 0 : dt);
  const n = office.frames.length, k = ease(zoomK);
  const close = zoomOn !== null && zoomK > 0;
  const live = mode === 'ending' && ending.step !== 'fall';
  ear = clamp(ear + (mode === 'play' && (shift.hear || (shift.scan && shift.scan.cam === null && shift.view === null && shift.scan.t < shift.scan.dur + 0.8)) ? dt * 4 : -dt * 6));
  office.frames.forEach((f, i) => { f.u.feed.value = close && i === zoomOn ? large.texture : smallAt(i).texture; f.u.lines.value = close && i === zoomOn ? 110 + 70 * k : 110; f.u.time.value = clock + i * 3.1; });
  if (close) { renderFeed(zoomOn, large); if (tick % 2 === 0) { const i = (tick >> 1) % n; if (i !== zoomOn) renderFeed(i, smallAt(i)); } }
  else if (!live) { const each = n > 6 ? 3 : 2; for (let j = 0; j < each; j++) { const i = (tick * each + j) % n; renderFeed(i, smallAt(i)); } }
  office.frames.forEach((f, i) => {
    let snow = 0, dim = 0;
    const c = shift.cams[placeOf(i)];
    if (mode === 'dawn') dim = dawn.dim;
    if (mode === 'play') { if (c.dark > 0 && !(impact && impact.screen === i && clock - impact.at < 0.95)) snow = 1; const f = fuzz(); if (f > 0) snow = Math.max(snow, f); if (shift.lit <= i) { snow = 0; dim = 1; } else if (clock - (litAt[i] ?? -9) < 0.5) snow = Math.max(snow, 1 - (clock - litAt[i]) / 0.5); if (c.crackle > 0) snow = Math.max(snow, Math.min(1, Math.sin(Math.PI * c.crackle / shift.R.blip) * 1.6)); if (c.blip > 0 && !(close && i === zoomOn)) snow = Math.max(snow, Math.min(1, Math.sin(Math.PI * c.blip / shift.R.blip) * 1.3) * 0.9); }
    if (mode === 'out') { const t = Math.max(0, since - 0.9) % 3.6; if (i === zoomOn) snow = since < 0.9 ? 0.12 : t < 0.2 ? 0.8 : 0.03; else dim = 0.55; }
    if (mode === 'clear') dim = 0.35;
    if (mode === 'ending') { const E = ending; const at = 0.4 + ((i * 5) % 9) * 0.25; if (E.step === 'fall') { snow = clamp((E.t - at) / 0.12); dim = i === 4 ? 0 : clamp((E.t - at - 0.6) / 0.4) * 0.93; } else { snow = i === 4 ? clamp(1 - E.t / 0.7) * (E.step === 'live' ? 1 : 0) : 1; dim = i === 4 ? 0 : 0.93; if (i !== 4 && woken(i) > 0) { snow = 1 - woken(i); dim = 0; } } }
    if (added && added.cam === i) snow = added.at < 0 ? 1 : Math.max(snow, clamp(1 - (clock - added.at) / 0.4));
    const crack = mode === 'play' && shift.broken(i) ? (shift.crew.some((a) => a.at === placeOf(i) && a.last && a.stage === a.stops.length - 1) ? 0.4 : 1) : mode === 'play' && zoomOn === i && clock < knockEnd ? 1 : 0;
    f.u.glitch.value += (crack * (clock - knockAt < 0.14 ? 0.35 : 1) - f.u.glitch.value) * Math.min(1, dt * 9);
    if (shift.lit > i) dim = Math.max(dim, wear.now.dim);
    const loud = mode === 'play' && (shift.audible(placeOf(i)) || (shift.scan?.cam === null && shift.scan.t > 0.5 && shift.scan.hear.some((v) => v.cam === placeOf(i)))) ? 1 : 0; if (close && i === zoomOn && scanning()) dim = Math.max(dim, SENSES.dim * Math.min(1, shift.scan.t * 6)); waves[i] = (waves[i] || 0) + (loud - (waves[i] || 0)) * Math.min(1, dt * (loud ? 26 : 3.2));
    f.u.ear.value = ear; f.u.wave.value = waves[i];
    f.u.snow.value = snow * (1 - ear); f.u.dim.value = dim;
    f.led.material.emissiveIntensity = snow > 0.5 || dim > 0.95 ? 0 : 2;
  });
  const jolt = shake > 0 ? [Math.sin(clock * 90) * 0.05 * shake * zoomK, Math.cos(clock * 77) * 0.04 * shake * zoomK] : [0, 0];
  office.aim(zoomOn, k, jolt);
  const s1 = ease((side * shift.R.turnAway - 0.8) / (shift.R.turnAway - 0.8));
  office.turn(s1);
  office.narrow(mode === 'play' ? ease(lift) : 0, peep.x, peep.y, clock);
  ui.blink.style.opacity = side > 0 && side < 1 ? Math.min(1, Math.sin(Math.PI * clamp((side - 0.6) / 0.34)) * 1.7) : 0;
  if (office.map.up && (mode !== 'play' || shift.view !== null || shift.want !== null || shift.away() || shift.chance || shift.job?.kind === 'power')) office.map.drop();
  office.map.frame(dt, L, FAR);
  office.dark(hush, clock, wear.office);
  dawn.frame();
  office.pull(lever, mode === 'play' && !!shift.job?.grip, clock);
  office.rap((clock - knockAt) / 0.4, k, zoomOn !== null && mode === 'play' && (shift.broken(zoomOn) || clock - knockAt < 0.6) ? 1 : 0, dt);
  if (mode === 'ending' && (ending.step === 'turn' || ending.step === 'stare')) { const q = ease(ending.step === 'stare' ? 1 : ending.t / 5); const g = office.guard.root.position; office.camera.position.x += (g.x - office.camera.position.x) * q * 0.62; office.camera.position.y += (g.y + 0.15 - office.camera.position.y) * q * 0.5; office.camera.position.z = FAR - q * 1.3; }
  const moving = shift.want !== null && mode === 'play';
  const leanTo = moving ? (L.mon[shift.want].x + L.mon[shift.want].w / 2 < W / 2 ? 1 : -1) : 0;
  leaning += (leanTo - leaning) * Math.min(1, dt * 7);
  const drift = clamp(chairGoal - chair, -1, 1);
  office.seat(chair + leaning * 0.05, L, zoomK, { t: clock, lean: leaning + drift * 0.8, call: call?.k || ease(lift), raise, turn: turn || spinAt(side * shift.R.turnAway), fear: turn || Math.min(1, side * 4) });
  office.snack.frame(dt, chair, mode !== 'play' || shift.view !== null || shift.want !== null || shift.away() || !!shift.chance || shift.job?.kind === 'power' || !!shift.hear || scanning() || Math.abs(chairGoal - chair) > 0.001);
  office.ringing(clock, (mode === 'call' && call.step === 'ring') || (mode === 'play' && shift.job?.kind === 'phone' && shift.job.step === 'ring' && !shift.chance), (!!call && call.k > 0.25) || lift > 0.25, clamp(chair));

  chase.draw(L, mode === 'play' ? shift.chance : null, shift.R.chance, clock); office.fiddle(clock);
  if (live) { renderMirror(); if (woken(WAKE[0]) > 0 || (ending.step === 'stare' && ending.t > 0.4)) for (let j = 0; j < 2; j++) renderWatcher(WAKE[(tick * 2 + j) % 8]); }
  office.guard.shade(dusk());
  office.guard.face.visible = mode === 'ending'; office.guard.palms.forEach((p) => { p.visible = mode !== 'out'; });
  if (side > 0.74) office.guard.root.visible = false;
  renderer.render(office.scene, office.camera);
}
let leaning = 0;
let load = false;

let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now; clock += dt; since += dt;
  shake = Math.max(0, shake - dt * 4.5);
  drive(dt); if (mode !== 'play' && mode !== 'dawn') jobs.shift()?.(); sound.pump(); draw(dt); hud(); point();
  requestAnimationFrame(frame);
}

function warm() {
  Object.values(cast).forEach((m, k) => { m.stars.visible = true; setAt(k % monitorsFor(night)).scene.add(m.root); });
  camo.wear(cast.chameleon, true);
  CAMS.slice(0, monitorsFor(TRIAL)).forEach((_, i) => { const set = setAt(i).use('A'); dress(set, night); if (set.glass) set.glass.shades.rabbit.visible = true; set.scene.add(lurker.root); lurker.look(1); lurker.root.visible = true; const c = costumeAt(set.id); if (c) c.root.visible = true; if (i) set.camera.add(boot); boot.visible = true; renderer.setRenderTarget(smallAt(i)); renderer.render(set.scene, set.camera); });
  renderer.setRenderTarget(large); renderer.render(setAt(0).scene, setAt(0).camera); renderer.setRenderTarget(null);
  sets.forEach((set) => set?.glass && Object.values(set.glass.shades).forEach((m) => renderer.initTexture(m.material.map)));
  chase.warm(setAt(0)); renderer.setRenderTarget(smallAt(0)); renderer.render(setAt(0).scene, viewAt(0).camera); renderer.setRenderTarget(null); chase.warm();
  office.guard.phone.visible = true; office.expose(true); renderer.compile(office.scene, office.camera); renderer.render(office.scene, office.camera); office.expose(false); chase.hide();
  warmed = true;
}

if (QA) ui.qa.innerHTML = [['n5', '바로 시작'], ['dark', '바로 어둡게'], ['drain', '전력 40'], ['raccoon', '너구리'], ['chance', '기회'], ['six', '06시']].map(([n, t]) => `<span data-n="${n}">${t}</span>`).join('');
const MAP_WAIT = 4000;
Promise.allSettled([document.fonts.load('20px Jua', '야간'), Promise.race([office.map.print(), new Promise((go) => setTimeout(go, MAP_WAIT))])]).then(() => {
  tenth = tag('감시실', 9); home();
  chair = chairGoal;
  warm();
  requestAnimationFrame(frame);
  window.__nightShiftProbe?.({ sets, sound, renderer, office, chase, layout: () => L, state: () => ({ mode, night, shift, ending, since, impact, call, zoomK, chair, warmed, side, lift, turn, dawn: dawn.t, trial, save }) });
});
