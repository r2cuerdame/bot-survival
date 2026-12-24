const [base, n, from = 0] = process.argv.slice(2);
const [{ createShift, nightFor, CAMS }, { arrange }, { roomWalk }, { PLAN }] = await Promise.all(['core', 'layout', 'stroll', 'plan'].map((f) => import(`${base}/js/${f}.js`)));
for (const night of [1, 2, 3]) {
  let jumps = 0, had = 0, longest = 0, peeks = 0, duct = 0, cleared = 0;
  for (let k = 0; k < +n; k++) {
    const S = createShift({ seed: +from + k * 7919 + 31, shift: night, cover: arrange(night + 3).cover, ...nightFor(night) }), was = {}; let t = 0, hit = 0;
    while (!S.over && t < 200) {
      if (S.chance) { if (S.chance.step === 'pass' && S.chance.t > 0.54) S.grab(); }
      else if (S.job) { S.act(); S.grip(true); if (S.job?.kind === 'screen') { if (S.view === null) { if (S.still()) S.look(S.job.screen); } else if (S.view === S.job.screen) S.kick(); else if (S.zoomLeft <= 0) S.back(); } }
      else { const a = S.crew.find((x) => x.state === 'cross' && x.last && S.inFrame(x)); if (S.view === null) { if (a && S.still()) { const i = S.eyes[a.at][0]; if (S.hides(i)) S.sit(); else S.look(i); } } else if (S.zoomLeft <= 0 && S.lock <= 0) { if (a && S.screens[S.view].place === a.at) S.kick(); else S.back(); } }
      const before = S.crew.map((a) => [a.state, a.kind, a.route && CAMS[a.route[0]]]);
      S.update(1 / 60); t += 1 / 60; S.take();
      S.crew.forEach((a, j) => {
        if (before[j][0] === 'hint' && a.state === 'idle') { peeks++; if (before[j][2] === 'vent') duct++; }
        const shown = !S.chance && (a.at === 0 || (a.at === -1 && a.state === 'gap' && a.from === 0)) && a.state !== 'kicked';
        if (!shown) { was[a.who] = null; return; }
        const s = PLAN.room.seats[a.who], o = { x: s[0], z: s[2], set(x, y, z) { this.x = x; this.z = z; } }, trip = roomWalk(a, { x: s[0], z: s[2] }, S.R, CAMS, o), b = was[a.who];
        if (a.at !== 0 && !trip?.seen) { was[a.who] = null; return; }
        if (b) { const d = Math.hypot(o.x - b.x, o.z - b.z); if (d > 0.3) { jumps++; hit = 1; longest = Math.max(longest, d); } }
        was[a.who] = { x: o.x, z: o.z };
      });
    }
    had += hit; if (S.over === 'clear') cleared++;
  }
  console.log(`night ${night}: peeks ${peeks} (duct ${duct}), jumps ${jumps}, shifts with a jump ${had}/${n}, longest ${longest.toFixed(2)} m, cleared ${cleared}`);
}
