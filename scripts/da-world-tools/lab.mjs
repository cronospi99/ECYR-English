/** Lo común de los bancos de Da World / Taxi Rush: servidor estático propio y un navegador (uno a la vez). */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let { chromium } = require('playwright');
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const arg = (n, d) => { const i = process.argv.indexOf('--' + n), v = process.argv[i + 1]; return i < 0 ? d : v === undefined || v.startsWith('--') ? true : v; };
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--js-flags=--expose-gc', '--enable-precise-memory-info'];
/** The repo's playwright may want a newer browser than the machine has: then the machine's own. */
export async function launch() {
  try { return await chromium.launch({ args: ARGS }); } catch (e) {
    for (const p of [process.env.NODE_PATH, '/opt/node22/lib/node_modules', '/opt/node-tools/node_modules']) {
      try { ({ chromium } = require(path.join(p, 'playwright'))); return await chromium.launch({ args: ARGS }); } catch { /* the next one */ }
    }
    throw e;
  }
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml' };
/** The site's `public/`, with the module taken from `dir`; `edit` may rewrite a script on its way out. */
export async function serve(dir, port, edit = null) {
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    const f = u.startsWith('/modules/da-world/') ? path.join(dir, u.slice(18)) : path.join(ROOT, 'public', u);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    if (edit && f.endsWith('.js') && f.startsWith(dir)) r.end(edit(fs.readFileSync(f, 'utf8')));
    else fs.createReadStream(f).pipe(r);
  });
  await new Promise((ok) => server.listen(port, ok));
  return server;
}
