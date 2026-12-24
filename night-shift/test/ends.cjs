const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const out = process.argv[2], root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const TAIL = '  requestAnimationFrame(frame);\n});', EYE = `  window.__ends = { renderer, large, setAt, cast, poseAnimal, CAMS, THREE };\n});`;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.route('**/js/main.js', async (r) => { const a = await r.fetch(), s = (await a.text()).replaceAll('\r\n', '\n'); await r.fulfill({ response: a, body: s.replace(TAIL, EYE) }); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/night-shift/`); await p.waitForFunction(() => window.__ends, null, { timeout: 40000 });
  const res = await p.evaluate(() => {
    const { renderer, setAt, cast, poseAnimal, CAMS, THREE } = window.__ends, W = 320, H = 240, rt = new THREE.WebGLRenderTarget(W, H, { samples: 0 }), px = new Uint8Array(W * H * 4), rows = [], pics = {};
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const g = canvas.getContext('2d');
    for (const id of ['hall', 'vent', 'door', 'kitchen', 'laundry']) {
      const set = setAt(CAMS.indexOf(id)); Object.values(cast).forEach((m) => { m.root.visible = false; });
      for (const eye of Object.keys(set.eyes)) for (const who of ['rabbit', 'raccoon', 'sheep']) {
        set.use(eye); set.punch(0); const m = cast[who]; m.stars.visible = false; set.scene.add(m.root);
        const flat = new THREE.MeshBasicMaterial({ color: '#ff00ff' }), own = new Map(); m.root.traverse((o) => { if (o.isMesh) { own.set(o, o.material); o.material = flat; } });
        const line = [];
        for (let k = -8; k <= 30; k++) {
          const at = k * 0.04; set.place(at, m.root.position); m.root.scale.setScalar(set.crawl ? 0.98 : 1.32); m.root.rotation.set(0, set.heading(at), 0); poseAnimal(m, { mode: set.crawl ? 'crawl' : 'sneak', t: 0 }); m.root.visible = true;
          renderer.setRenderTarget(rt); renderer.render(set.scene, set.camera); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(null);
          let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 200 && px[i + 1] < 60 && px[i + 2] > 200) n++;
          line.push([+at.toFixed(2), +(n / W / H * 100).toFixed(2)]);
          if (who === 'rabbit' && [-0.16, 0, 0.08, 0.88, 1, 1.12].some((v) => Math.abs(v - at) < 1e-6)) { const im = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4; for (let c = 0; c < 3; c++) im.data[d + c] = Math.min(255, Math.pow(px[s + c] / 255, 0.45) * 255); im.data[d + 3] = 255; } g.putImageData(im, 0, 0); pics[`${id}${eye}_${at.toFixed(2)}`] = canvas.toDataURL('image/png'); }
        }
        own.forEach((mat, o) => { o.material = mat; }); m.root.visible = false; rows.push(`${id} ${eye} ${who}: ` + line.map(([a, n]) => `${a}:${n}`).join(' '));
      }
    }
    return { rows, pics };
  });
  console.log(res.rows.join('\n')); for (const [k, v] of Object.entries(res.pics)) fs.writeFileSync(path.join(out, k + '.png'), Buffer.from(v.split(',')[1], 'base64'));
  await b.close(); srv.close();
})();
