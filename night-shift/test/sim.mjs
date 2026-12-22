import { createShift, random } from '../js/core.js';
const DT = 1 / 60;
const N = Number(process.argv[2] || 1000);

const human = ({ notice, react, slip, scan }) => (r) => {
  const seen = new Map();
  let wait = 0;
  let until = 0;
  return (S, t) => {
    if (S.view === null) {
      S.rooms.forEach((x, i) => {
        const hot = x.dark <= 0 && (x.state === 'suspicious' || x.state === 'escape');
        if (!hot) seen.delete(i);
        else if (!seen.has(i)) seen.set(i, t + notice * (0.6 + r() * 0.8) + (r() < slip ? scan : 0));
      });
      const hot = [...seen].filter(([, at]) => t >= at).map(([i]) => i).sort((a, b) => (S.rooms[b].state === 'escape') - (S.rooms[a].state === 'escape'));
      if (hot.length && S.lock <= 0) { S.look(hot[0]); until = 0; wait = 0; }
      return;
    }
    if (S.lock > 0 || S.zoomLeft > 0) return;
    const x = S.rooms[S.view];
    if (x.state === 'escape') {
      if (!until) until = t + react * (0.7 + r() * 0.6);
      if (t >= until) S.kick();
    } else if (x.state === 'suspicious' && r() < slip * DT * 0.6) S.kick();
    else if (x.state !== 'suspicious') { wait += DT; if (wait > react) S.back(); }
  };
};

const BOTS = {
  careful: human({ notice: 0.7, react: 0.4, slip: 0.05, scan: 1.5 }),
  ordinary: human({ notice: 1.3, react: 0.6, slip: 0.25, scan: 2.5 }),
  distracted: human({ notice: 2.2, react: 0.9, slip: 0.4, scan: 3.5 }),
  random: (r) => { let at = 0; return (S, t) => { if (t < at) return; at = t + 0.12 + r() * 0.3; if (S.view === null) S.look(Math.floor(r() * 4)); else if (r() < 0.75) S.kick(); else S.back(); }; },
  sweep: () => { let i = 0; return (S) => { if (S.view === null) { if (S.lock <= 0) S.look(i++ % 4); } else S.kick(); }; },
  sweepCheck: () => { let i = 0, stay = 0; return (S) => { if (S.lock > 0) return; if (S.view === null) { S.look(i++ % 4); stay = 0; return; } if (S.zoomLeft > 0) return; stay += DT; if (S.rooms[S.view].state === 'escape') { if (stay > 0.45) S.kick(); } else if (stay > 0.45) S.back(); }; },
  oneRoom: () => (S) => { if (S.view === null) S.look(0); else if (S.rooms[S.view].state === 'escape') S.kick(); },
  hasty: (r) => { let at = 0; return (S, t) => { if (S.view === null) { const i = S.rooms.findIndex((x) => x.dark <= 0 && (x.state === 'suspicious' || x.state === 'escape')); if (i >= 0) { at ||= t + 0.8; if (t >= at) { S.look(i); at = 0; } } } else if (S.lock <= 0) S.kick(); }; },
  nothing: () => () => {}
};

const out = {};
for (const [name, make] of Object.entries(BOTS)) {
  let win = 0, stuck = 0, kicks = 0, wrong = 0, most = 0;
  const lost = [], wall = [];
  for (let n = 0; n < N; n++) {
    const S = createShift({ seed: n * 7919 + 13 });
    const act = make(random(n + 99));
    let t = 0;
    while (!S.over && t < 600) {
      act(S, t); S.update(DT); t += DT;
      most = Math.max(most, S.rooms.filter((x) => x.state === 'suspicious' || x.state === 'escape').length);
    }
    if (!S.over) stuck++;
    if (S.over === 'clear') { win++; wall.push(t); } else lost.push(t);
    kicks += S.kicks; wrong += S.wrong;
  }
  const mid = (a) => (a.length ? +a.sort((x, y) => x - y)[a.length >> 1].toFixed(1) : null);
  out[name] = { win: +(100 * win / N).toFixed(1), stuck, kicks: +(kicks / N).toFixed(1), wrong: +(wrong / N).toFixed(1), lostAt: mid(lost), wonAt: mid(wall), most };
}
console.table(out);
const ok = out.careful.win >= 78 && out.ordinary.win >= 42 && out.random.win <= 2 && out.sweep.win <= 2 && out.oneRoom.win <= 2 && out.nothing.win === 0 && Object.entries(out).every(([k, x]) => x.most <= 2 && x.stuck <= (k === 'sweep' ? N * 0.02 : 0));
console.log(ok ? 'SIM_PASS' : 'SIM_FAIL');
process.exit(ok ? 0 : 1);
