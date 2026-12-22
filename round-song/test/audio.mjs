import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] || 'shots');
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((req, res) => {
  const f = path.join(root, new URL(req.url, 'http://x').pathname);
  if (req.url === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><link rel="icon" href="data:,">');
  if (!f.startsWith(root) || !fs.existsSync(f)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': 'text/javascript' });
  return fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ channel: 'chromium', args: ['--mute-audio'] });
const page = await browser.newPage();
await page.goto(`http://localhost:${server.address().port}/`);
for (const id of [1, 2, 3]) {
  const res = await page.evaluate(async (n) => {
    const { Sound } = await import('/js/audio.js');
    const { STAGES } = await import('/js/stages.js');
    const { answer } = await import('/js/core.js');
    const stage = STAGES[n - 1];
    const spb = 60 / stage.bpm;
    const total = (stage.bars.length + (stage.echo ? 1 : 0)) * 4;
    const render = async (voices, band) => {
      const ctx = new OfflineAudioContext(2, Math.ceil(44100 * (total * spb + 5)), 44100);
      const s = new Sound(ctx);
      s.begin(stage, 4 * spb + 0.1);
      if (band) s.fill(1e6 > total ? s.when(total + 0.2) : 0, -8);
      if (voices) for (const c of answer(stage)) s.tap(c);
      return ctx.startRendering();
    };
    const level = (b, a, z) => {
      let sum = 0;
      let peak = 0;
      const from = Math.floor(a * 44100);
      const to = Math.min(b.length, Math.floor(z * 44100));
      for (let c = 0; c < 2; c += 1) {
        const d = b.getChannelData(c);
        for (let i = from; i < to; i += 1) {
          sum += d[i] * d[i];
          peak = Math.max(peak, Math.abs(d[i]));
        }
      }
      return { rms: +(10 * Math.log10(sum / (2 * (to - from)) + 1e-12)).toFixed(1), peak: +peak.toFixed(3) };
    };
    const [mix, voice, band] = [await render(true, true), await render(true, false), await render(false, true)];
    const a = 4 * spb;
    const z = a + total * spb;
    const pcm = new Int16Array(mix.length * 2);
    for (let c = 0; c < 2; c += 1) mix.getChannelData(c).forEach((v, i) => { pcm[i * 2 + c] = Math.max(-1, Math.min(1, v)) * 32767; });
    let s = '';
    const bytes = new Uint8Array(pcm.buffer);
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { mix: level(mix, a, z), voice: level(voice, a, z), band: level(band, a, z), last: level(voice, z - 4 * spb, z), b64: btoa(s) };
  }, id);
  const pcm = Buffer.from(res.b64, 'base64');
  delete res.b64;
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(path.join(out, `stage${id}.wav`), Buffer.concat([h, pcm]));
  console.log(`stage ${id}`, JSON.stringify(res));
  assert(res.mix.peak < 0.99, 'clipping');
  assert(res.mix.rms > -26, 'too quiet');
  assert(Math.abs(res.voice.rms - res.band.rms) < 7, 'voices and band are far apart');
  if (id > 1) assert(res.last.rms > -40, 'shadow is silent in the last bar');
}
await browser.close();
server.close();
console.log('AUDIO_PASS');
