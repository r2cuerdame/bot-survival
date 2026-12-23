const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
exports.chromium = require(process.env.PLAYWRIGHT || 'playwright').chromium;
exports.serve = async () => {
  const root = path.resolve(__dirname, '..');
  const s = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() };
};
exports.launch = () => exports.chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
