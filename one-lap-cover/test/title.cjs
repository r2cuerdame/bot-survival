const { serve, launch } = require('./serve.cjs');
(async () => {
  const s = await serve(), b = await launch();
  try {
    const run = async (width, height) => {
      const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })).newPage();
      await p.goto(s.url);
      await p.waitForSelector('main[data-ready]');
      return p.evaluate(async () => {
        const { drawLayer, everyCover, paletteOf, titleOf } = await import('./js/cover.js');
        const { WORDS } = await import('./js/words.js');
        const css = document.querySelector('.stage').offsetWidth, z = css * 2;
        const c = document.createElement('canvas');
        c.width = c.height = z;
        const x = c.getContext('2d', { willReadFrequently: true });
        const lum = (r, g, b) => [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
        const med = (a) => a.sort((m, n) => m - n)[a.length >> 1];
        const covers = everyCover(WORDS.map((w) => w.id)), bad = [], seen = new Set();
        let low = 99, tight = 1e9, small = 1e9;
        for (const v of covers) {
          drawLayer(x, z, 'title', v);
          const d = x.getImageData(0, 0, z, z).data, p = paletteOf(v);
          const [L, D] = [p.light, p.deep].map((h) => lum(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))));
          const ink = [], paper = [], solid = (i, j) => i >= 0 && j >= 0 && i < z && j < z && d[(j * z + i) * 4 + 3] === 255;
          let clip = 0, x0 = z, x1 = 0, y0 = z, y1 = 0;
          for (let j = 0; j < z; j += 2) for (let i = 0; i < z; i += 2) {
            const o = (j * z + i) * 4;
            if (d[o + 3] < 255) continue;
            const l = lum(d[o], d[o + 1], d[o + 2]);
            if (l < D + (L - D) * 0.2) {
              ink.push(l);
              x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j);
              const m = Math.round(z * 0.012);
              if (!solid(i - m, j) || !solid(i + m, j) || !solid(i, j - m) || !solid(i, j + m)) clip++;
            } else paper.push(l);
          }
          const ratio = (med(paper) + 0.05) / (med(ink) + 0.05);
          low = Math.min(low, ratio);
          tight = Math.min(tight, x0, y0, z - x1, z - y1);
          const glyph = (v.center ? 0.116 : 0.214) * css;
          small = Math.min(small, glyph);
          if (clip || ratio < 4.5 || !ink.length) bad.push([titleOf(v), clip, +ratio.toFixed(2)]);
          seen.add(JSON.stringify(v));
        }
        return { css, covers: seen.size, bad, lowestContrast: +low.toFixed(2), nearestEdgeCss: tight / 2, smallestLetterCss: +small.toFixed(1) };
      });
    };
    const out = await Promise.all([run(320, 568), run(390, 844)]);
    console.log(JSON.stringify(out));
    if (out.some((o) => o.bad.length || o.covers !== 324)) process.exitCode = 1;
  } finally { await b.close(); s.close(); }
})();
