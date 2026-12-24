import { createShift, random, senseFor, ROAM, BLIND, BRISK, CANS, WATCH, KNOCKS, CAMS } from '../js/core.js';
import { arrange } from '../js/layout.js';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';

const DT = 1 / 60, N = Number(process.argv[2] || 1000), only = process.argv[3], NIGHT = Number(process.env.NIGHT || 4), PART = process.env.PART?.split('/').map(Number);
const RULE = { ...(process.env.CANS ? CANS : process.env.BLIND ? BLIND : process.env.BRISK ? BRISK : process.env.ROAM ? ROAM : {}), ...JSON.parse(process.env.RULE || '{}') }, EXTRA = JSON.parse(process.env.EXTRA || '{}');
const G = { lit: 0.55, dusk: 0.35, ear: 0.5, peek: 0.15, check: 0.05, lump: 0.8, guess: 0.6, react: 1, stay: 3, slip: 0.35, duped: 0.5, scan: 0.95, prod: 0.95, lamp: 0.88, trail: 0.6, close: 0.9, mark: 0.8, trust: 0.9, early: 1, ring: 0.95, rehang: 0.35, ...JSON.parse(process.env.GUESS || '{}') };
// 플레이어가 종이 지도로 아는 것: 들어간 사각지대와 들어간 방마다 나올 수 있는 카메라 방과 걷는 거리(m). 동물을 알아봤으면 빠르기도 안다
const NEAR = { aisle: { 0: { 4: 6.7, 1: 10.5 }, 1: { 4: 6 }, 4: { 1: 7 } }, store: { 1: { 4: 4.5, 3: 6.4 }, 4: { 1: 4.5, 3: 7.9 } }, rear: { 1: { 3: 6.1, 5: 8 } } }, WALK = { rabbit: 2.4, raccoon: 1.6 };
const lead = (to, from, t, who) => { if (typeof to === 'number') return { cams: [to], from: t + 1.5, to: t + 9 }; const list = Object.entries(NEAR[to]?.[from] || {}).sort((a, b) => a[1] - b[1]); return { cams: list.map((x) => +x[0]), from: t + (list[0]?.[1] || 0) / WALK[who] * G.early, to: t + 14 }; };
const live = (S, k) => S.prodable(k) && (S.props?.[k] ?? 'up') === 'up', knocks = (cam, o) => (o.save ? [...KNOCKS[CAMS[cam]] || []].reverse() : KNOCKS[CAMS[cam]] || []);
const out = (a) => a.at > 0 && ['cross', 'back', 'mop', 'walk'].includes(a.state);
const bell = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const catcher = (r) => { let of = null, at = 0; return (S) => { const c = S.chance; if (!c) { of = null; return; } if (c.step !== 'pass') return; if (of !== c) { of = c; at = S.R.chance.pass / 2 + bell(r) * 0.267; } if (c.t >= at) S.grab(); }; };

const person = (o) => (r) => {
  const grab = catcher(r), skip = new Map();
  let shift = 0, target = -1, heard = null, sweep = 4 + r() * 3, z = null, tool = '', knocked = -99, felled = false, tip = null; const told = new Set(), going = new Map(), gone = new Set(); let thud = null, rung = null;
  const pick = (S, t) => {
    const cam = S.screens[S.view].place, able = { prop: S.R.senses.prop && knocks(cam, o).some((k) => live(S, k)), lamp: S.lampable() && S.power > 45, ear: S.scanable() };
    if (o.tool !== 'mix') return able[o.tool] ? o.tool : '';
    if (o.order) { for (const [k, w] of o.order) if (able[k] && S.power > w && !(k === 'prop' && t - knocked <= (o.gap ?? 9))) return k; return able.prop ? 'prop' : ''; }
    const calm = t - heardElse(S, cam) > 6;
    if (able.prop && calm && t - knocked > (o.gap ?? 9)) return 'prop';
    if (S.lampable() && S.power > 32) return 'lamp';
    return able.ear ? 'ear' : able.prop ? 'prop' : '';
  };
  let rumour = [];
  const heardElse = (S, cam) => Math.max(-99, ...rumour.filter((x) => x[0] !== cam).map((x) => x[1]));
  return (S, t) => {
    if (S.chance) { grab(S); z = null; target = -1; return; }
    if (S.job) { if (S.job.kind === 'power') { if (S.job.step === 'off' && S.job.t > 1.5) S.act(); else if (S.job.step === 'at') S.grip(true); } z = null; return; }
    const stir = S.cams.map((c, i) => (i && c.blip > 0 ? i : 0)).filter(Boolean);
    const hangs = !!S.R.alarm && ['prop', 'mix', 'bell'].includes(o.tool);
    if (hangs && S.rung && S.rung !== rung) { rung = S.rung; if (r() < G.ring) { heard = [rung.cam, t, 1]; rumour.push(heard); skip.delete(rung.cam); if (tip) tip = null; if (z && S.view !== null && S.screens[S.view].place !== rung.cam) z.until = Math.min(z.until, t + 0.4); } }
    if (stir.length && r() < 0.2) { heard = [stir[Math.floor(r() * stir.length)], t, 0]; rumour = [...rumour.slice(-5), heard]; }
    if (o.follow) for (const a of S.crew) {
      const on = a.exit === 'on' && a.state === 'cross', here = on && S.view !== null && S.screens[S.view].place === a.at && S.zoomLeft <= 0;
      if (!on) { going.delete(a.who); continue; }
      if (going.get(a.who) === 2 || (going.get(a.who) === 1 && !here) || (S.view !== null && !here)) continue;
      going.set(a.who, here ? 2 : 1); if (r() < (here ? G.close : G.trail) * (S.gloomy(a.at) && !S.lamp ? G.dusk : 1)) tip = lead(S.R.hidden ? a.aim : a.route[a.leg + 1], a.at, t, a.who);
    }
    if (o.start) for (const a of S.crew) { const off = a.state === 'gap' && a.from === 0 && a.leg === 0 && a.who !== 'sheep'; if (!off) { gone.delete(a.who); continue; } if (gone.has(a.who)) continue; gone.add(a.who); if (S.view === null && !tip && r() < G.trail) tip = S.R.hidden ? (a.aim === 'vent' ? lead(2, 0, t) : lead('aisle', 0, t, a.who)) : a.route[0] === 2 ? lead(2, 0, t) : { cams: [1, 4], from: t + 2, to: t + 9 }; }
    if (o.listen && S.thud && S.thud !== thud) { thud = S.thud; if (!tip && r() < G.ear) tip = { cams: { aisle: [4, 1], store: [3, 4, 1], rear: [3, 5] }[thud.space].slice(), from: t + 2, to: t + 12 }; }
    if (tip && !tip.cams.length) tip = null;
    if (tip && t > tip.to) tip = null;
    if (S.view === null) {
      z = null;
      if (S.scanning()) return;
      if (S.scan?.done && S.scan.cam === null && !S.scan.read) { S.scan.read = true; const rooms = [...new Set(S.scan.hear.map((v) => v.cam))].filter((i) => (skip.get(i) || 0) <= t && r() < G.scan); rumour.push(...rooms.map((c) => [c, t, 1])); if (rooms.length) heard = [rooms[Math.floor(r() * rooms.length)], t, 1]; }
      if (!S.still() || t < shift) return;
      if (o.topple && !felled && target < 0 && t > (o.when ?? 0)) target = S.eyes[1][0];
      if (target >= 0) { S.look(target); target = -1; return; }
      const fresh = heard && t - heard[1] < 3.2;
      if (o.sweep && !fresh && t > sweep && S.power > (o.tool === 'mix' ? 50 : 45) && S.scanable()) { S.listenIn(); sweep = t + o.sweep * (0.8 + r() * 0.4); return; }
      const led = tip && t >= tip.from, sure = led || (fresh && heard[2]), rooms = o.rooms || WATCH[NIGHT].slice(1), place = led ? tip.cams[0] : fresh && (sure || r() < G.ear) ? heard[0] : hangs && !S.bell && r() < G.rehang ? (o.hook || [2])[0] : rooms[Math.floor(r() * rooms.length)];
      shift = t + 0.7 + r() * 0.6;
      if ((skip.get(place) || 0) > t || S.cams[place].dark > 0) return;
      const there = S.crew.find((a) => a.at === place && out(a)), dusk = S.gloomy(place);
      if (sure || (hangs && !S.bell && (o.hook || [2]).includes(place)) || (there ? r() < G.lit * (dusk ? G.dusk / G.lit * 0.55 : there.guise ? 1 - G.duped : 1 - S.veil(there) * 0.6) : r() < (dusk ? G.peek : G.check))) { target = S.eyes[place][0]; shift = t + 0.7 + r() * 0.6; if (sure && !led) heard = null; }
      return;
    }
    if (S.zoomLeft > 0 || S.lock > 0) return;
    if (o.topple && !felled) { felled = true; if (S.prod('boxes')) knocked = t; z = null; return; }
    const cam = S.screens[S.view].place, here = S.on(cam).filter((x) => out(x) && !(x.task && (z?.knows ?? true))), a = here.find((x) => x.state === 'cross') || here[0], dusk = S.gloomy(cam);
    if (!z) z = { t, lump: r() < G.lump, spot: r() < 1 - G.duped * 0.5, knows: r() < G.scan, step: '', until: t + G.stay * (0.8 + r() * 0.4), at: null, kick: null, tries: 0, tip: !!tip && tip.cams.includes(cam) };
    if (z.tip && tip) { tip.cams = tip.cams.filter((c) => c !== cam); if (!tip.cams.length) tip = null; }
    if (o.read) for (const [who, m] of Object.entries(S.marks[cam] || {})) if (m && !told.has(who + m.t)) { told.add(who + m.t); if (S.time - m.t < 8 && !(cam === 1 && S.props?.boxes === 'down' && (m.to === 3 || m.to === 'store') && who === 'rabbit') && r() < G.mark) { tip = { ...lead(m.to, cam, t, who), from: t }; if (!tip.cams.length) tip = null; z.until = Math.min(z.until, t + 0.8); } }
    const leave = (k = 5) => { if (S.lamp) S.shine(false); skip.set(cam, t + k); S.back(); };
    if (S.scanning()) return;
    if (z.step === 'ear') { if (!S.scan?.done) return; const who = S.scan.hear[0]?.who, right = r() < G.scan; z.step = 'done'; z.kick = right ? !!who && who !== 'sheep' : r() < 0.5; z.at = t + 0.4 * (0.7 + r() * 0.6); if (!z.kick) z.at = t; }
    if (z.step === 'prop') { if (t < z.mark) return; const act = S.nudge && a && S.nudge.acts[a.who]; z.step = 'done'; z.kick = r() < G.prod ? act === 'out' : r() < 0.5; z.at = t + 0.25; }
    if (z.step === 'lamp') { if (t < z.mark) return; S.shine(false); z.step = 'done'; z.kick = !!a && (r() < G.lamp ? a.state === 'cross' : r() < 0.5); z.at = t + 0.25; return; }
    if (z.kick !== null) { if (t < z.at) return; if (z.kick) S.kick(); else leave(a?.who === 'sheep' ? 9 : 5); z = null; return; }
    if (dusk) {
      if (o.tool === 'kick') { if (t > z.t + 0.3) { S.kick(); z = null; } return; }
      if (!z.step && t > z.t + 0.45 && (z.lump || t > z.t + 1)) {
        tool = pick(S, t);
        if (tool === 'ear' && S.listenIn()) { z.step = 'ear'; return; }
        if (tool === 'prop') { const k = knocks(cam, o).find((x) => live(S, x)); if (S.prod(k)) { z.step = 'prop'; z.mark = t + 0.75 + r() * 0.4; knocked = t; return; } }
        if (tool === 'lamp' && S.shine(true)) { z.step = 'lamp'; z.mark = t + 1.0 + r() * 0.6; return; }
        z.step = 'none';
      }
      if (a && z.lump && t > z.t + G.react * 1.5) { z.kick = r() < (z.tip ? G.trust : o.guess ?? G.guess); z.at = t; return; }
    } else if (a && (!a.guise || z.spot) && t > z.t + G.react * (1 + S.veil(a) * 0.9)) { z.kick = a.state === 'cross' || r() < G.slip * 0.6; z.at = t; return; }
    if (t > z.until) { if (hangs && !S.bell && (o.hook || [2]).includes(cam) && !here.length) S.hang(); leave(1.5); }
  };
};
const DETECT = ['follow', 'read', 'detect', 'mixDetect', 'infer', 'inferListen', 'listen', 'start', 'exitsInfer', 'only3', 'only5', 'only1', 'exits', 'exitsDetect', 'lure', 'clueEar', 'clueProp', 'clueLamp', 'clueMix', 'clueMixLamp', 'clueMixSave', 'bellOnly', 'bellWait', 'bellDoor', 'bellAny', 'bellCamp'];
const blind = (act) => (r) => { const grab = catcher(r); return (S, t) => { if (S.chance) grab(S); else if (S.job) { if (S.job.step === 'off') S.act(); else S.grip?.(true); } else act(S, t, r); }; };
const BOTS = {
  none: person({}), kickLump: person({ guess: 1 }), kickAll: person({ tool: 'kick' }),
  ear: person({ tool: 'ear', sweep: 8 }), prop: person({ tool: 'prop' }), lamp: person({ tool: 'lamp' }), mix: person({ tool: 'mix', sweep: 8 }),
  follow: person({ follow: true }), read: person({ read: true }), detect: person({ follow: true, read: true }), start: person({ start: true }), listen: person({ listen: true }), infer: person({ follow: true, read: true, start: true }), inferListen: person({ follow: true, read: true, start: true, listen: true }), exitsInfer: person({ rooms: [2, 3, 5], follow: true, read: true, start: true }), mixDetect: person({ tool: 'mix', sweep: 8, follow: true, read: true }), only3: person({ rooms: [3] }), only5: person({ rooms: [5] }), only1: person({ rooms: [1] }), exits: person({ rooms: [2, 3, 5] }), exitsDetect: person({ rooms: [2, 3, 5], follow: true, read: true }), lure: person({ rooms: [2, 4, 1, 1, 1, 1] }),
  // 섞어 쓰기 비교용: 모두 infer와 같은 단서를 읽는다
  clueEar: person({ tool: 'ear', sweep: 8, follow: true, read: true, start: true }), clueProp: person({ tool: 'prop', follow: true, read: true, start: true }), clueLamp: person({ tool: 'lamp', follow: true, read: true, start: true }), clueMix: person({ tool: 'mix', sweep: 8, follow: true, read: true, start: true }), clueMixLamp: person({ tool: 'mix', sweep: 8, order: [['lamp', 45], ['ear', 32], ['prop', 0]], follow: true, read: true, start: true }), clueMixSave: person({ tool: 'mix', sweep: 8, order: [['lamp', 65], ['prop', 0], ['ear', 32]], follow: true, read: true, start: true }),
  bellOnly: person({ tool: 'bell', follow: true, read: true, start: true }), bellWait: person({ tool: 'bell', rooms: [2] }), bellDoor: person({ tool: 'prop', hook: [3], follow: true, read: true, start: true }), bellAny: person({ tool: 'prop', hook: [2, 3, 5], follow: true, read: true, start: true }), bellCamp: person({ tool: 'bell', rooms: [3, 5, 1], hook: [2], follow: true, read: true, start: true }),
  propSave: person({ tool: 'prop', save: true }), mixSave: person({ tool: 'mix', sweep: 8, save: true }), propTopple: person({ tool: 'prop', topple: true }), mixTopple: person({ tool: 'mix', sweep: 8, topple: true }), noneTopple: person({ topple: true }), mixTopple8: person({ tool: 'mix', sweep: 8, topple: true, when: 8 }), mixTopple16: person({ tool: 'mix', sweep: 8, topple: true, when: 16 }), propTopple12: person({ tool: 'prop', topple: true, when: 12 }),
  mash: (() => { let i = 0; return blind((S) => { if (S.view === null) { if (S.still()) S.look(1 + i++ % 5); } else if (S.kick()) S.back(); }); })(),
  prodMash: (() => { let i = 0; return blind((S) => { if (S.view === null) { if (S.still()) S.look([1, 5][i++ % 2]); } else { const cam = S.screens[S.view].place; if (S.nudge?.t > 0.4 && Object.values(S.nudge.acts).includes('out')) S.kick(); else for (const k of KNOCKS[CAMS[cam]] || []) S.prod(k); if (S.stayed > 3) S.back(); } }); })(),
  scanMash: blind((S, t, r) => { if (S.view !== null) { if (S.zoomLeft <= 0 && !S.scanning()) { if (S.on(S.screens[S.view].place).some((a) => a.state === 'cross')) S.kick(); S.back(); } } else if (S.scan?.done && S.scan.hear.length && S.still()) S.look(S.scan.hear[Math.floor(r() * S.scan.hear.length)].cam); else S.listenIn(); }),
  nothing: () => () => {}
};
const names = Object.keys(BOTS).filter((k) => (only ? only.split(',').includes(k) : !DETECT.includes(k))), L = arrange(WATCH[NIGHT].length);
const blank = () => ({ n: 0, win: 0, stuck: 0, kicks: 0, wrong: 0, sheep: 0, back: 0, empty: 0, scan: 0, prod: 0, lamp: 0, trips: 0, sent: 0, dimout: 0, loose: 0, wool: 0, lift: 0, drop: 0, both: 0 });
if (PART) {
  const T = { ...blank(), time: 0, unseen: 0, away: 0 }, name = names[0];
  for (let n = PART[0]; n < N; n += PART[1]) {
    const crew = senseFor(NIGHT, EXTRA), S = createShift({ seed: n * 7919 + Number(process.env.SALT || 13), cover: L.cover, ...crew, rules: RULE }), act = BOTS[name](random(n + 99));
    let t = 0;
    let up = null; const seen = new Set(); while (!S.over && t < 400) { act(S, t); S.update(DT); if (process.env.LOSS) for (const a of S.crew) { if (a.state === 'hint') for (const x of [...seen]) if (x.startsWith(a.who)) seen.delete(x); if (a.state === 'cross' && a.here > 0) seen.add(a.who + (a.trail.length + 1)); } if (S.lift && S.lift !== up) { T.lift++; if (S.on(1).some((a) => a.who !== 'sheep')) T.both++; } if (up && !S.lift && S.props.boxes === 'down') T.drop++; up = S.lift; t += DT; T.time += DT; { const run = S.crew.filter((a) => a.who !== 'sheep'); if (!run.some((a) => a.at > 0)) T.unseen += DT; if (run.some((a) => a.state === 'gap')) T.away += DT; } for (const e of S.take()) { if (e.type === 'wrong') { if (e.why === 'back') T.back++; if (e.why === 'mop') T.sheep++; if (e.why === 'empty') T.empty++; } if (e.type === 'loose') T.loose++; if (e.type === 'enter' && e.who === 'sheep') T.wool++; } }
    T.n++; if (!S.over) T.stuck++; if (S.over === 'clear') T.win++; else if (S.out && S.gloomy(S.out.at)) T.dimout++;
    if (process.env.LOSS && S.out && S.over !== 'clear') { const a = S.out, l = S.loss || {}, add = (k) => { T[k] = (T[k] || 0) + 1; }, dark = S.gloomy(a.at) ? '어두움' : '밝음'; add(`L방 ${CAMS[a.at]} ${dark} ${a.here > 0 ? '봤음' : '못 봄'}`); add(`L길 ${a.trail.map((x) => x.cam).join('>')}`); add(`L마지막 앞 방에서 ${seen.has(a.who + a.trail.length) ? '봤음' : '못 봄'}`); add(`L전력 ${S.power < 32 ? '32 아래' : S.power < 60 ? '32~60' : '60 위'}`); add(`L그때 ${l.facing === null || l.facing === undefined ? '사무실' : l.facing === a.at ? '그 방' : '다른 방'}`); }
    T.kicks += S.kicks; T.wrong += S.wrong; T.scan += S.used.scan; T.prod += S.used.prod; T.lamp += S.used.lamp; T.trips += S.trips; T.sent += S.sent;
  }
  process.stdout.write(JSON.stringify(T)); process.exit(0);
}
const file = fileURLToPath(import.meta.url), W = Math.max(4, Math.floor(cpus().length * 0.6)), split = Math.max(1, Math.ceil(W / names.length) * 2), queue = names.flatMap((k) => Array.from({ length: split }, (_, i) => [k, i])), got = Object.fromEntries(names.map((k) => [k, blank()]));
const one = ([k, i]) => new Promise((ok, no) => { const c = spawn(process.execPath, [file, String(N), k], { env: { ...process.env, PART: `${i}/${split}` } }); let s = ''; c.stdout.on('data', (d) => { s += d; }); c.stderr.pipe(process.stderr); c.on('close', (code) => { if (code) return no(new Error(`${k} ${code}`)); const r = JSON.parse(s); for (const q in r) got[k][q] = (got[k][q] || 0) + r[q]; ok(); }); });
await Promise.all(Array.from({ length: W }, async () => { while (queue.length) await one(queue.shift()); }));
const table = Object.fromEntries(names.map((k) => { const g = got[k], p = (x) => +(x / g.n).toFixed(2); return [k, { win: +(100 * g.win / g.n).toFixed(1), stuck: g.stuck, sent: p(g.sent), kicks: p(g.kicks), wrong: p(g.wrong), sheep: p(g.sheep), back: p(g.back), empty: p(g.empty), scan: p(g.scan), prod: p(g.prod), lamp: p(g.lamp), trips: p(g.trips), loose: p(g.loose), wool: p(g.wool), lift: p(g.lift), drop: p(g.drop), both: p(g.both), dimout: +(100 * g.dimout / g.n).toFixed(1) }]; }));
if (process.env.TERSE) console.log(process.env.TERSE, names.map((k) => `${k} ${table[k].win} (빈${Math.round(100 * got[k].unseen / got[k].time)} w${table[k].wrong} s${table[k].sheep} b${table[k].back} l${table[k].loose})`).join(' | ')); else console.table(table);
if (process.env.LOSS) for (const k of names) console.log(k, Object.entries(got[k]).filter(([q]) => q[0] === 'L').sort((a, b) => b[1] - a[1]).map(([q, v]) => `${q.slice(1)} ${(100 * v / got[k].n).toFixed(1)}`).join(' / '));
if (!only) {
  const w = (k) => table[k].win, best = Math.max(w('ear'), w('prop'), w('lamp')), base = Math.max(w('none'), w('kickLump'));
  const checks = { ear: w('ear') - base >= 5, prop: w('prop') - base >= 5, lamp: w('lamp') - base >= 5, mix: w('mix') - best >= 3, kickAll: w('kickAll') < base, mash: Math.max(w('mash'), w('prodMash'), w('scanMash')) < w('none'), nothing: w('nothing') === 0, optional: w('none') >= 40, stuck: ['none', 'kickLump', 'ear', 'prop', 'lamp', 'mix'].every((k) => !table[k].stuck) };
  const ok = Object.values(checks).every(Boolean);
  console.log(JSON.stringify(checks)); console.log(ok ? 'SENSES_PASS' : 'SENSES_FAIL'); process.exit(ok ? 0 : 1);
}
