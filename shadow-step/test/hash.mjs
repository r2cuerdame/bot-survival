import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const h = (b) => createHash('sha256').update(b).digest('hex');
const files = ['index.html', 'style.css'];
for (const d of ['js', 'assets', 'vendor']) for (const f of await readdir(root + d)) files.push(`${d}/${f}`);
for (let i = 0; i < 12; i++) {
  const bad = (await Promise.all(files.map(async (f) => {
    try { const r = await fetch(`${process.argv[2]}/${f === 'index.html' ? '' : f}`, { cache: 'no-store' }); return r.ok && h(Buffer.from(await r.arrayBuffer())) === h(await readFile(root + f)) ? null : `${f} ${r.status}`; } catch (e) { return `${f} ${e.message}`; }
  }))).filter(Boolean);
  console.log(files.length - bad.length, '/', files.length, bad.slice(0, 3).join(' | '));
  if (!bad.length) process.exit(0);
  await new Promise((r) => setTimeout(r, 8000));
}
process.exit(1);
