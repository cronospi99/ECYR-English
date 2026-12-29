#!/usr/bin/env node
/* Música y efectos de los juegos de clase: archivos, nombres que usa cada juego, ruedas a ritmo y el reproductor común
   (con un reloj de mentira). npm run test:class-music */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url'; import { registerHooks, stripTypeScriptTypes } from 'node:module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
registerHooks({ resolve(s, ctx, next) { return next(s.startsWith('@/') ? new URL('../src/' + s.slice(2) + (/\.\w+$/.test(s) ? '' : '.ts'), import.meta.url).href : s, ctx); }, load(url, ctx, next) { if (url.endsWith('.json')) return { format: 'module', shortCircuit: true, source: 'export default ' + fs.readFileSync(fileURLToPath(url), 'utf8') }; if (!url.endsWith('.ts')) return next(url, ctx); return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(fs.readFileSync(fileURLToPath(url), 'utf8'), { mode: 'transform' }) }; } });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } }, near = (a, b, e = 0.002) => Math.abs(a - b) <= e;

/* 1. archivos: están todos, no sobra ninguno, con su licencia y sin pesar de más */
const DIR = 'src/lib/soundtrack/scores', scores = Object.fromEntries(fs.readdirSync(path.join(ROOT, DIR)).map((f) => [f.slice(0, -5), JSON.parse(read(`${DIR}/${f}`))]));
ok(Object.keys(scores).length === 17, '17 bandas');
for (const [id, s] of Object.entries(scores)) {
  const dir = path.join(ROOT, 'public/audio', id), want = [s.effects, ...Object.values(s.cues).map((c) => c.src), ...(s.pocket ? [s.pocket.effects] : [])], has = fs.readdirSync(dir).filter((f) => f.endsWith('.mp3'));
  ok(want.every((f) => has.includes(f)) && has.length === want.length, `${id}: archivos del mapa y de la carpeta`);
  ok(fs.existsSync(path.join(dir, 'LICENSE.txt')), `${id}: licencia`);
  const kb = has.reduce((n, f) => n + fs.statSync(path.join(dir, f)).size, 0) / 1024; ok(kb < 3000, `${id}: ${Math.round(kb)} KB`);
  for (const [k, c] of Object.entries(s.cues)) ok(c.beats % 4 === 0 || c.shot, `${id}/${k}: compases enteros`);
}
/* 2. cada juego pide piezas y efectos que existen */
const THEMES = ['check-up', 'garden-party', 'bhangra', 'royal', 'diwali', 'pop', 'circuit', 'glitch-hop'];
const need = (id, cues, fx) => { for (const c of cues) ok(scores[id].cues[c], `${id}: pieza ${c}`); for (const f of fx) ok(scores[id].sheet[f], `${id}: efecto ${f}`); };
const n = (k, from, to) => Array.from({ length: to - from + 1 }, (_, i) => k + (from + i));
for (const t of THEMES) { need(t, ['theme', 'calm', 'party'], ['spin', 'land', 'win', ...n('join', 1, 3), ...n('ok', 1, 4), 'mark', 'bad', 'tap', 'tick', 'pop', 'whoosh', 'ball', 'bingo', 'unlock', 'lit', 'boom']); for (const f of ['mark', 'bad', 'bingo', 'ok1', 'ok4', 'unlock', 'lit', 'tap', 'win']) ok(scores[t].pocket.sheet[f], `${t}: el celular tiene ${f}`); ok(scores[t].end >= 8, `${t}: la rueda sabe cuándo para`); }
need('roulette', ['theme', 'board', 'think', 'hurry', 'results', 'prize'], ['spin', 'coin', 'wrong', 'pass_', 'click', 'aid', 'time', 'jackpot', 'start', 'tick']);
need('two-truths', ['theme', 'write', 'vote', 'hurry', 'reveal', 'talk', 'podium'], ['charge', ...n('piece', 1, 5), ...n('join', 1, 3), 'cards', 'vote_in', 'tick', 'reveal', 'win', 'lose', 'fanfare', 'tap', 'sent', 'discuss']);
for (const f of ['cards', 'win', 'lose', 'tap', 'sent']) ok(scores['two-truths'].pocket.sheet[f], `two-truths: el celular tiene ${f}`);
need('too-good', ['theme', 'play', 'hurry', 'podium'], ['caught', 'real', 'blast', 'swap', 'tick', 'tap', 'turn', 'timeup', 'fanfare']);
need('would-you-rather', ['theme', 'think', 'hurry', 'talk'], ['spin', 'freeze', 'tick', 'whoosh', 'thwip', 'pop']);
const ARC = ['tap', ...n('place', 1, 8), ...n('ok', 1, 5), 'bad', 'combo', 'tick', 'drop', 'win', 'lose', 'go', ...n('count', 1, 3)];
need('word-rain', ['theme', 'rain1', 'rain2', 'rain3'], [...ARC, 'wave']); need('sentence-builder', ['theme', 'play'], ARC); need('spelling-bee', ['theme', 'play'], [...ARC.filter((x) => x !== 'drop'), 'bee']); need('fast-match', ['theme', ...n('play', 1, 4), 'hurry'], ARC.filter((x) => x !== 'drop'));
need('cards', [], ['bronze', 'silver', 'gold', 'diamond', 'tick']);
for (const g of [['rain1', 'rain2', 'rain3'], ['play1', 'play2', 'play3', 'play4']]) { const s = scores[g[0] === 'rain1' ? 'word-rain' : 'fast-match']; ok(new Set(g.map((c) => s.cues[c].beats)).size === 1, 'las capas duran lo mismo'); }
/* 3. los últimos segundos son pulsos exactos */
for (const [id, secs] of [['roulette', 5], ['two-truths', 10], ['too-good', 5], ['would-you-rather', 5], ['fast-match', 10]]) ok(near(scores[id].cues.hurry.beats * 60 / scores[id].bpm, secs), `${id}: la cuenta final dura ${secs} s`);
ok(near(12 * 60 / scores['two-truths'].bpm, 6), 'Two Truths: la esfera gira 6 s');
/* 4. ruedas: los últimos diez pines pasan a ritmo, sin retroceder, y paran donde deben */
const { pinCurve, PINS } = await import(new URL('../src/lib/soundtrack/spin.ts', import.meta.url));
const kit = read('scripts/soundtrack/class-games/kit.py'), py = kit.match(/^PINS = \[(.+?)\]/m)[1].split(',').map((x) => Function(`return ${x}`)());
ok(py.length === 10 && py.every((p, i) => near(p, PINS[i], 1e-9)), 'la música y la rueda usan los mismos pines');
for (const id of ['roulette', ...THEMES]) for (const soft of [false, true]) for (let k = 0; k < 40; k++) {
  const beat = 60000 / scores[id].bpm, ms = scores[id].end * beat, from = Math.random() * 40, to = from + 14 + Math.random() * 120, y = pinCurve(from, to, ms, beat, soft), last = Math.floor(to - 0.02);
  let up = true, v = from; for (let t = 0; t <= ms; t += 8) { const x = y(t); if (x < v - 1e-9) up = false; v = x; }
  if (!(up && near(y(0), from) && near(y(ms), to) && PINS.every((p, i) => near(y(ms + p * beat), last - 9 + i, 1e-6)))) { ok(false, `rueda ${id} de ${from} a ${to}`); break; } else ok(true, '');
}
/* 5. reproductor: capas de la misma música, volumen bajo mientras se lee, y la copia de los juegos sueltos */
let ms = 1000, state = 'running'; globalThis.performance.now = () => ms;
const param = (v = 1) => ({ value: v, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime(x) { this.to = x; }, cancelScheduledValues() {} }), node = () => ({ gain: param(), connect() {}, disconnect() {}, threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() });
const played = [], gains = []; let made = 0;
class Ctx { constructor() { this.t0 = ms; this.outputLatency = 0; this.destination = {}; } get state() { return state; } get currentTime() { return (ms - this.t0) / 1000; } createGain() { const g = node(); gains.push(g); return g; } createDynamicsCompressor() { return node(); }
  createBufferSource() { const s = { ...node(), start(t, off, len) { Object.assign(s, { t, off, len }); played.push(s); }, stop(t) { s.end = t ?? 0; } }; return s; } addEventListener() {} resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } decodeAudioData(d) { return Promise.resolve(d.buf); } }
class Live extends Ctx { constructor() { super(); made++; } }
globalThis.AudioContext = Live; globalThis.OfflineAudioContext = Ctx; globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} }; globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};
globalThis.fetch = async (u) => ({ ok: true, arrayBuffer: async () => ({ buf: { u, sampleRate: 44100, duration: 60, getChannelData: () => { const d = new Float32Array(12000); d[2205] = 0.9; return d; } } }) });
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const { Conductor, pocketOf } = await import(new URL('../src/lib/soundtrack/conductor.ts', import.meta.url));
const s = scores['fast-match'], c = new Conductor(s, '/x/', undefined, { share: true }), other = new Conductor(scores.diwali, '/x/', undefined, { share: true });
c.unlock(); other.unlock(); ok(made === 1, 'las bandas de los temas comparten un solo reproductor');
await c.load('play1', 'play2'); c.play('play1', { at: ms }); const start = ms; ms += 3130; c.swap('play2'); await settle();
const a = played.at(-2), b = played.at(-1), HEAD = b.off - (b.t - a.t);
ok(b.buffer.u.includes('play2') && near(HEAD, a.off, 0.002) && near(((b.off - s.head) * 2) % 4, 0, 0.001), 'otra capa entra en compás y sin perder el lugar'); ok(near(a.end ?? -1, b.t, 0.4), 'la capa anterior sale ahí');
c.swap('play2'); await settle(); ok(played.at(-1) === b, 'pedir la misma capa no hace nada'); ok(near(c.next(1) - start, Math.ceil((ms - start) / 500) * 500, 0.5), 'el reloj sigue siendo el mismo');
c.dip(0.2); ok(gains.some((g) => g.gain.to === 0.2), 'baja mientras se lee'); c.dip(1);
const pk = pocketOf(scores.diwali); ok(Object.keys(pk.cues).length === 0 && pk.effects.startsWith('pocket') && pk.sheet.mark, 'el celular solo baja sus efectos');
const box = { window: {}, document: globalThis.document, performance: globalThis.performance, addEventListener() {}, removeEventListener() {}, console };
vm.runInNewContext(read('public/modules/_arcade/soundtrack.js'), box); ok(box.window.Soundtrack?.scores['word-rain'] && box.window.Soundtrack.Conductor, 'la copia para los juegos sueltos funciona');
/* 6. Two Truths: seis segundos de esfera que terminan en el golpe, y la votación que acaba en cero (también si todos votan antes) */
const T = await import(new URL('../src/features/truths/band.ts', import.meta.url)), tt = scores['two-truths'], H = tt.head;
T.openBand(false, { music: true, sfx: true }, () => {}); await settle(); await settle(); await settle();
const clock = Date.now, fake = clock(); let base = ms; Date.now = () => fake + (ms - base); // los dos relojes avanzan juntos
const born = 1000; played.length = 0;
const T0 = Date.now(), pf = (d) => ms + (d - Date.now());
T.show.spin(T0 + 6000); await settle(); const land = pf(T0 + 6000), hitAt = played.at(-1) && played.find((x) => near(x.off - H, tt.sheet.charge[0], 0.001));
ok(hitAt && near(hitAt.t + 6, (land - born) / 1000, 0.35), 'el golpe de la esfera cae cuando se abre');
ms = land; T.show.vote(T0 + 6000 + 30_000); await settle(); const v = played.filter((x) => x.buffer.u.includes('/vote')).at(-1), hu = played.filter((x) => x.buffer.u.includes('/hurry')).at(-1);
ok(hu && near(hu.t - v.t, 20, 0.02) && near(((v.off - H) * 2 + 40) % 4, 0, 0.02), 'la cuenta de la votación entra en compás, diez segundos antes del final');
ms += 12_000; T.show.clock(Date.now() + 1500); await settle(); const h2 = played.filter((x) => x.buffer.u.includes('/hurry')).at(-1); ok(h2 !== hu && near(h2.off - H, 8.5, 0.03), 'si todos votan antes, la música salta a sus últimos tres pulsos'); Date.now = clock;
/* 7. lo que había sigue en el repositorio */
for (const [f, k] of [['src/features/roulette/music.ts', 'Chiptune'], ['src/features/truths/audio.ts', 'const LIFT'], ['public/modules/_arcade/loopmusic.js', 'groove'], ['src/features/events/soundtracks/checkup.ts', 'bpm'], ['src/features/events/soundtracks/glitchhop.ts', 'bpm'], ['src/features/cluehunt/sfx.ts', 'RIFF']]) ok(read(f).includes(k), `sigue ${f}`);
console.log(`Música de los juegos de clase: ${pass} bien, ${fail} mal`); process.exit(fail ? 1 : 0);
