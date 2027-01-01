#!/usr/bin/env node
/** Films the clips of the Consequence Engine tutorial with the real scene of the game.
 *  Run it again when the look of the river changes: node scripts/film-conditionals-tutorial.mjs [clip ...]
 *  Needs Chromium (Playwright) and ffmpeg (libvpx-vp9, libx264). Writes src/features/conditionals/tutorial/film/.
 *  --master <dir> keeps near-lossless files and skips the final ones; --from <dir> encodes from those, without a browser (--only mp4 leaves the webm as it is).
 *  --still <dir> only takes one picture of each clip, every <--every> seconds. */
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'src/features/conditionals/tutorial/film');
const args = process.argv.slice(2), opt = {};
for (let i = args.length - 1; i >= 0; i--) if (args[i].startsWith('--')) { opt[args[i].slice(2)] = args[i + 1]; args.splice(i, 2); }
const FPS = 24, W = 1280, H = 720, MELT = 0.6;
/** The pictures come as JPEG (BT.601); browsers read a film of this size as BT.709. */
const size = (w, h) => `scale=${w}:${h}:flags=lanczos:in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv,format=yuv420p`;
const names = args;

function encode(master, name, loop) {
  fs.mkdirSync(OUT, { recursive: true });
  const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a]);
  const secs = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', master]).toString();
  // a loop: its last moments melt into the first ones. The film for most browsers is finer; the mp4 is for iPhones
  const cut = (w, h) => [...(loop ? ['-filter_complex', `[0]trim=0:${MELT},setpts=PTS-STARTPTS[a];[0]trim=${MELT},setpts=PTS-STARTPTS[b];[b][a]xfade=transition=fade:duration=${MELT}:offset=${(secs - 2 * MELT).toFixed(3)},${size(w, h)}[v]`, '-map', '[v]'] : ['-vf', size(w, h)]), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
  const f = (ext) => path.join(OUT, `${name}.${ext}`);
  // short distances between key frames: the bar of the tutorial jumps anywhere
  if (opt.only !== 'mp4') ff('-i', master, ...cut(1600, 900), '-c:v', 'libvpx-vp9', '-crf', '47', '-b:v', '0', '-g', '24', '-row-mt', '1', '-cpu-used', '2', '-an', f('webm'));
  ff('-i', master, ...cut(W, H), '-c:v', 'libx264', '-crf', '29', '-preset', 'veryslow', '-g', '24', '-profile:v', 'high', '-level', '4.0', '-refs', '4', '-movflags', '+faststart', '-an', f('mp4'));
  ff('-i', f('mp4'), '-frames:v', '1', '-vf', 'scale=960:-2', '-c:v', 'libwebp', '-quality', '62', f('webp'));
  console.log(name, ['webm', 'mp4', 'webp'].map((e) => `${e} ${(fs.statSync(f(e)).size / 1024).toFixed(0)} KB`).join(' · '));
}

if (opt.from) {
  for (const file of fs.readdirSync(opt.from).filter((f) => f.endsWith('.mkv') && (!names.length || names.includes(path.parse(f).name.replace('.loop', ''))))) {
    const base = path.parse(file).name;
    encode(path.join(opt.from, file), base.replace('.loop', ''), base.endsWith('.loop'));
  }
  process.exit(0);
}

const { createServer } = await import('vite');
const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { entries: ['scripts/conditionals-tutorial-film.html'] } });
await server.listen();
const base = server.resolvedUrls.local[0];
const { chromium } = createRequire(import.meta.url)(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'playwright') : 'playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', `--use-angle=${process.env.GPU ?? 'swiftshader'}`, '--enable-unsafe-swiftshader'] });
const todo = [...names];
let first = true;
while (first || todo.length) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +(opt.dpr ?? 1.25) });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) console.log('CONSOLE', m.text().slice(0, 400)); });
  page.on('pageerror', (e) => console.log('ERROR', String(e.stack).slice(0, 600)));
  await page.goto(`${base}scripts/conditionals-tutorial-film.html?q=${opt.q ?? 'high'}`);
  await page.waitForFunction(() => window.ready, null, { timeout: 300_000 });
  if (first && !names.length) todo.push(...await page.evaluate(() => film.clips));
  first = false;
  const name = todo.shift(), t0 = Date.now();
  const { seconds, loop } = await page.evaluate((n) => film.start(n), name);
  console.log(name, `ready in ${((Date.now() - t0) / 1000).toFixed(0)} s`, JSON.stringify(await page.evaluate(() => film.stats())), 'places', JSON.stringify(await page.evaluate(() => ({ ...film.places(), heads: film.heads() }))));
  if (opt.still) {
    fs.mkdirSync(opt.still, { recursive: true });
    const gap = +(opt.every ?? 1), n = Math.round(seconds / gap);
    for (let i = 0; i <= n; i++) {
      let data;
      for (let k = 0; k < Math.round(gap * 12); k++) data = await page.evaluate(() => film.next(1 / 12));
      fs.writeFileSync(path.join(opt.still, `${name}-${((i + 1) * gap).toFixed(1)}.jpg`), Buffer.from(data, 'base64'));
    }
    console.log(name, 'places', JSON.stringify(await page.evaluate(() => film.places())), `${((Date.now() - t0) / 1000).toFixed(0)} s`);
  } else {
    const dir = opt.master ?? path.join(ROOT, 'node_modules/.cache/tutorial-film');
    fs.mkdirSync(dir, { recursive: true });
    const master = path.join(dir, `${name}${loop ? '.loop' : ''}.mkv`);
    const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '10', '-preset', 'medium', '-pix_fmt', 'yuv420p', master], { stdio: ['pipe', 'inherit', 'inherit'] });
    const frames = Math.round((seconds + (loop ? MELT : 0)) * FPS);
    for (let i = 0; i < frames; i++) {
      ff.stdin.write(Buffer.from(await page.evaluate((dt) => film.next(dt), 1 / FPS), 'base64'));
      if (i % 24 === 0) console.log(name, i, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on('close', r));
    const took = (Date.now() - t0) / 1000;
    console.log(name, `${frames} pictures in ${took.toFixed(0)} s (${(took / frames).toFixed(2)} s each)`, 'places', JSON.stringify(await page.evaluate(() => film.places())));
    if (!opt.master) encode(master, name, loop);
  }
  await page.close();
}
await browser.close();
await server.close();
process.exit(0);
