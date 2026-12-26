/** node lab/gallery.mjs a|b|c : hojas de personajes */
import fs from 'node:fs'; import { spawn } from 'node:child_process';
import { launch } from '../scripts/da-world-tools/lab.mjs';
const OUT = process.env.SHOTS || '/tmp/out', which = process.argv[2] ?? 'a'; fs.mkdirSync(OUT, { recursive: true });
const v = spawn('node', ['node_modules/vite/bin/vite.js', '--port', '5188', '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 6000));
const b = await launch(); const ctx = await b.newContext({ viewport: { width: 1800, height: 1350 } }); const p = await ctx.newPage(); p.setDefaultTimeout(240000);
p.on('pageerror', (e) => console.log('ERROR', String(e).slice(0, 400))); p.on('console', (m) => m.type() === 'error' && console.log('CONSOLA', m.text().slice(0, 300)));
await p.goto('http://localhost:5188/lab/gallery.html' + (process.argv.includes('--lite') ? '?lite' : '')); await p.waitForFunction(() => window.ready);
const T = await p.evaluate(() => window.table()); console.log(T.map((x) => x.join(' ')).join('\n'));
const ids = T.map((x) => x[0]), adults = ids.filter((i) => /adult/.test(i));
const sheet = async (name, items, cols, yaw, cw, ch) => { await p.evaluate(([i, c, y, w, h]) => window.show(i, c, y, w, h), [items, cols, yaw, cw, ch]); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${name}.jpg`, fullPage: true, type: 'jpeg', quality: 86 }); console.log('hoja', name); };
const sets = {
  a: async () => { // cada persona común: como es, robusta, delgada, alta, baja
    for (const [k, clip, t] of [['parados', 'idle', 1], ['andando', 'walk', 0.3], ['corriendo', 'run', 0.25]])
      for (const [n, part] of [[1, adults.slice(0, 6)], [2, adults.slice(6)]]) await sheet(`tallas-${k}-${n}`, part.flatMap((id) => [{ id, clip, t }, { id, clip, t, build: 'heavy' }, { id, clip, t, build: 'slim' }, { id, clip, t, build: 'heavy', height: 'short', hat: 'cap', glasses: 'sun' }, { id, clip, t, build: 'slim', height: 'tall', hat: 'sunhat', glasses: 'round' }, { id, clip, t, build: 'heavy', height: 'tall', hat: 'beanie', yaw: 2.6, w: undefined }]), 12, 0.5, 1.0, 2.1);
  },
  b: async () => { // cada pose, con una mujer y un hombre, en cuatro momentos
    const clips = ['sit', 'sitLook', 'run', 'walk', 'stroll', 'wave', 'point', 'talk', 'listen', 'cheer', 'lookAround', 'wait', 'phone', 'photo', 'clap', 'dance', 'stretch', 'laugh', 'idle', 'idle2'];
    for (const id of ['female-adult-03', 'female-adult-11', 'male-adult-06']) for (const [n, part] of [[1, clips.slice(0, 10)], [2, clips.slice(10)]]) await sheet(`poses-${id}-${n}`, part.flatMap((clip) => [0.2, 1.3, 2.6, 4.4].map((t) => ({ id, clip, t: clip === 'run' ? t * 0.17 : clip === 'walk' || clip === 'stroll' ? t * 0.25 : t, yaw: 0.8 }))), 10, 0.8, 1.3, 2.3);
  },
  c: async () => { // todos sentados, corriendo y de pie, con el modelo ligero también
    for (const lod1 of [false, true]) for (const [k, clip, t] of [['sentados', 'sit', 2], ['sentados-mirando', 'sitLook', 2], ['corriendo', 'run', 0.1], ['de-pie', 'idle', 1]]) await sheet(`todos-${k}${lod1 ? '-ligero' : ''}`, ids.map((id) => ({ id, clip, t, lod1, yaw: 0.9 })), 9, 0.9, 1.3, 2.15);
  },
  e: async () => { // estirarse, señalar, saludar: brazos hacia todos lados, robusto, con ocho giros
    for (const id of ['male-adult-06', 'female-adult-11', 'male-adult-18']) await sheet(`giros-${id}`, [['stretch', 2.6], ['stretch', 4.4], ['point', 2.6], ['wave', 1.3], ['run', 0.2], ['walk', 0.3], ['sit', 2], ['cheer', 4.4]].flatMap(([clip, t]) => [0, 0.8, 1.6, 2.4, 3.1, 3.9, 4.7, 5.5].map((yaw) => ({ id, clip, t, yaw, build: 'heavy' }))), 16, 0, 1.5, 2.2);
  },
  d: async () => { // ropa oscura teñida
    const dark = ['female-adult-03', 'female-adult-11', 'male-adult-03', 'male-adult-06', 'male-adult-09', 'male-adult-12', 'male-adult-18'], tints = [0, 0xb3262e, 0xe8b51f, 0x2f7a46, 0x2c5fa8, 0x4a4a52];
    await sheet('tintes-oscuros', dark.flatMap((id) => tints.map((tint) => ({ id, clip: 'idle', t: 1, tint, gain: 5 }))), 12, 0.5, 1.0, 2.1);
  },
};
for (const s of which.split(',')) await sets[s]();
await b.close(); v.kill(); process.exit(0);
