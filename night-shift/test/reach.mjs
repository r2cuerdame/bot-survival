const [base, n, from = 0, slack = 1.1] = process.argv.slice(2), N = Number(n), K = Number(slack), DT = 1 / 60;
const [{ createShift, nightFor, random, CAMS }, { WALK, WAYS }, { arrange }, { roomWalk }, { PLAN }] = await Promise.all(['core', 'walk', 'layout', 'stroll', 'plan'].map((f) => import(`${base}/js/${f}.js`)));
const DOOR = [1.8, -1.95], DUCT = [-0.35, -1.95], WALL = 1.35, SPARE = 0.12;
const vec = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } });
const seats = PLAN.room?.seats || {}, worst = {}, rows = [];
const place = (S, a) => {
  if (a.at === 0 || (a.at === -1 && a.state === 'gap' && a.from === 0)) {
    const s = seats[a.who] || [0, 0, 0], v = vec(), slot = { x: s[0], y: s[1], z: s[2] }; v.set(...s);
    const trip = roomWalk(a, slot, S.R, CAMS, v);
    if (a.at !== 0 && !trip) return null;
    return { cam: 0, x: v.x, y: v.y, z: v.z, seen: trip ? trip.seen : true };
  }
  return a.at > 0 ? { cam: a.at, p: a.p, seen: S.inFrame(a) } : null;
};
const toExit = (q) => q.cam === 0 ? Math.min(Math.hypot(q.x - DOOR[0], q.z - DOOR[1]), Math.hypot(q.x - DUCT[0], q.z - DUCT[1])) + (q.z < -1.95 ? 0 : WALL) : Math.max(0, Math.min(q.p - WAYS[CAMS[q.cam]].in, WAYS[CAMS[q.cam]].out - q.p)) * WAYS[CAMS[q.cam]].len;
const DUCTSIDE = 2.15, duct = (a, b) => [a, b].some((q) => q.cam > 0 && CAMS[q.cam] === 'vent') && b.cam === 0 ? DUCTSIDE : 0;
const gapOf = (a, b, sameVisit) => a.cam !== b.cam || !sameVisit ? toExit(a) + toExit(b) + duct(a, b) : a.cam === 0 ? Math.hypot(a.x - b.x, a.z - b.z) : Math.abs(a.p - b.p) * WAYS[CAMS[a.cam]].len;
for (const night of [1, 2, 3]) for (const eye of ['grid', 'patrol', 'guard']) {
  const c = { returns: 0, other: 0, bad: 0, badOther: 0, live: 0, fast: 0, top: 0, thrown: 0 };
  for (let k = 0; k < N; k++) {
    const S = createShift({ seed: Number(from) + k * 7919 + 31, shift: night, cover: arrange(night + 3).cover, ...nightFor(night) }), r = random(k + 5), last = {}, visit = {}, was = {};
    let t = 0, next = 2 + r() * 2;
    while (!S.over && t < 200) {
      const idle = !S.away() && !S.chance && !S.job;
      if (S.chance?.step === 'pass' && S.chance.t > 0.54) S.grab();
      if (eye !== 'grid' && idle) {
        const v = S.view === null ? null : S.screens[S.view].place, mark = eye === 'guard' ? S.crew.find((x) => x.state === 'cross' && S.inFrame(x) && x.last) : null;
        if (S.view === null) { if (S.still() && t > next) { const i = mark ? S.eyes[mark.at][0] : 1 + Math.floor(r() * (S.screens.length - 1)); if (S.hides(i)) S.sit(); else S.look(i); next = t + 1.5; } }
        else if (S.zoomLeft <= 0 && S.lock <= 0 && t > next + 1.5) { if (mark && mark.at === v) S.kick(); S.back(); next = t + 0.6 + r(); }
      }
      if (S.job) { S.act(); S.grip(true); if (S.job?.kind === 'screen') { if (S.view === null) { if (S.still()) S.look(S.job.screen); } else if (S.view === S.job.screen) S.kick(); else if (S.zoomLeft <= 0) S.back(); } }
      S.update(DT); t += DT; S.take();
      for (const a of S.crew) {
        const id = a.who, q = place(S, a), broken = !!S.chance || ['kicked', 'gone'].includes(a.state);
        if (broken) { if (last[id]) c.thrown++; last[id] = null; was[id] = null; continue; }
        const room = q ? q.cam : -1; if (was[id] !== room) { visit[id] = (visit[id] || 0) + 1; was[id] = room; }
        if (!q || !q.seen) continue;
        const screen = S.eyes[q.cam][0], on = S.view !== null ? S.watched(q.cam) : !S.hides(screen) && S.lit > screen && !S.away();
        if (!on || S.cams[q.cam].dark > 0) continue;
        const b = last[id], mode = S.view === null ? 'small' : 'big';
        if (b) {
          const gap = t - b.t, same = b.visit === visit[id], need = gapOf(b.q, q, same), v = WALK.speed[id], ok = need <= v * gap * K + SPARE;
          const note = (kind, x) => { const key = `${kind} ${id} ${CAMS[b.q.cam]}>${CAMS[q.cam]} ${a.state}`, w = worst[key] ||= { count: 0, x: 0 }; w.count++; if (x > w.x) Object.assign(w, { x: +x.toFixed(2), need: +need.toFixed(2), gap: +gap.toFixed(2), own: v, mode }); };
          if (gap > 0.05) { c[same ? 'returns' : 'other']++; if (!ok) { c[same ? 'bad' : 'badOther']++; note('RETURN', need / gap / v); } }
          else { c.live++; const m = need / gap / v; c.top = Math.max(c.top, m); if (same && m > K) { c.fast++; note('LIVE', m); } }
        }
        last[id] = { t, q, visit: visit[id] };
      }
    }
  }
  rows.push({ night, eye, 'returns same place': c.returns, 'too far': c.bad, 'returns other place': c.other, 'too far ': c.badOther, 'seen frames': c.live, 'faster than own walk': c.fast, 'top x own speed': +c.top.toFixed(2) });
}
console.table(rows); console.table(Object.entries(worst).map(([k, w]) => ({ k, ...w })).sort((a, b) => b.x - a.x).slice(0, 40));
