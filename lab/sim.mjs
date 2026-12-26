/**
 * Taxi Rush sin navegador: la ciudad, el auto y el tráfico de verdad (los mismos archivos .ts del juego),
 * empaquetados con Vite para Node. Lo gráfico se sustituye por lo mínimo para que se construya.
 * `load('work')` toma el código del disco; `load('<commit>')` el de ese commit: así se compara antes/después.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { ROOT } from '../scripts/da-world-tools/lab.mjs';

const OVERLAY = 'scripts/da-world-overlay/src', BASE = path.join(ROOT, 'games/da-world/src');

/** A document that agrees to everything: the textures are painted on it and nobody looks. */
function fakeDom() {
  if (globalThis.document) return;
  const any = () => new Proxy(function () {}, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k in t ? t[k] : k === 'data' ? new Uint8ClampedArray(4 * 2048 * 2048) : k === 'width' ? 10 : any()),
    set: (t, k, v) => { t[k] = v; return true; }, apply: () => any(), construct: () => any(),
  });
  const el = () => ({ width: 1, height: 1, style: {}, dataset: {}, getContext: () => any(), addEventListener() {}, removeEventListener() {}, appendChild() {}, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {} } });
  globalThis.document = { createElement: el, createElementNS: el, addEventListener() {}, body: el(), head: el(), documentElement: el() };
  globalThis.window ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
  globalThis.location ??= { search: '', href: 'http://localhost/', hostname: 'localhost' };
}

const STUBS = {
  // the cars of the pack are GLBs: here only their sizes matter (those of the real models)
  '/city/carpack': `const S=[[2.6,1.2],[2.95,1.25],[2.8,1.25],[3.1,1.35],[2.9,1.35],[3.5,1.4],[3.0,1.28],[2.95,1.3],[3.1,1.35],[3.15,1.3]];
    export const CAR_COLOURS=['#ffffff'], UNITS_PER_METRE=0.6766; export const carTemplates=()=>S.map(([length,width])=>({kind:'sedan',parts:[],length,width,height:1.1})); export const carPackReady=()=>true; export const loadCarPack=async()=>{};`,
  '/city/fleet': `import {Group} from 'three'; export const LAMP={brake:1,amber:2,beacon:4,beaconOther:8}; export const packModels=()=>Array.from({length:10},()=>({})); export const packModel=()=>({}); export const setFleetDetail=()=>{};
    export class Fleet{constructor(){this.mesh=new Group()} hide(){} place(){} lamps(){} dispose(){}}`,
};

const ENTRY = `
import * as car from '@tx/car'; import * as grid from '@tx/grid'; import * as coast from '@tx/coast';
import { TaxiWorld, TAXI_START, HWY_Z0, HWY_W, HWY_LANES } from '@tx/world'; import { TaxiTraffic } from '@tx/traffic'; import { Gps } from '@tx/gps';
export { look } from "@tx/look/sky"; export { planBlades } from "@tx/look/town"; export { bladeWord } from "@tx/look/signs"; const extra = import.meta.glob(['@tx/events.ts','@tx/assist.ts','@tx/tuning.ts','@tx/notices.ts','@tx/contact.ts','@tx/watch.ts'], { eager: true });
const m = {}; for (const k in extra) m[k.split('/').pop().replace('.ts','')] = extra[k];
export { car, grid, coast, TaxiWorld, TAXI_START, HWY_Z0, HWY_W, HWY_LANES, TaxiTraffic, Gps, m };
`;

const cache = new Map();
export async function load(ref = 'work') {
  if (cache.has(ref)) return cache.get(ref);
  fakeDom();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'taxi-sim-'));
  process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
  let over = path.join(ROOT, OVERLAY);
  if (ref !== 'work') {
    const tar = execFileSync('git', ['archive', ref, OVERLAY], { cwd: ROOT, maxBuffer: 1 << 29 });
    fs.mkdirSync(path.join(tmp, 'src')); execFileSync('tar', ['-x', '-C', path.join(tmp, 'src')], { input: tar });
    over = path.join(tmp, 'src', OVERLAY);
  }
  const has = (f) => fs.existsSync(f) && fs.statSync(f).isFile();
  // overlay first, then the base game: the same order the import script copies them in
  const find = (rel) => { for (const r of [over, BASE]) for (const e of ['', '.ts', '/index.ts']) if (has(path.join(r, rel + e))) return path.join(r, rel + e); return null; };
  const entry = path.join(tmp, 'entry.js');
  const have = ['events', 'assist', 'tuning', 'notices', 'contact', 'watch', 'reactions', 'voices', 'voiceLines', 'voiceEs', 'sight', 'career'].filter((n) => has(path.join(over, 'taxi', n + '.ts')));
  fs.writeFileSync(entry, ENTRY.replace(/const extra[^;]*;/, '').replace(/const m = [^\n]*/, `${have.map((n) => `import * as x_${n} from '@tx/${n}';`).join('')} const m = {${have.map((n) => `${n}: x_${n}`).join(',')}};`));
  await build({
    configFile: false, logLevel: 'error', root: ROOT, publicDir: false,
    build: { ssr: entry, outDir: path.join(tmp, 'out'), minify: false, target: 'node22', rollupOptions: { output: { entryFileNames: 'sim.mjs', codeSplitting: false } } },
    ssr: { noExternal: true },
    plugins: [{
      name: 'taxi-src', enforce: 'pre',
      resolveId(id, from) {
        for (const s of Object.keys(STUBS)) if (id.endsWith(s) || (id === '.' + s.slice(5) && from?.includes('/city/'))) return '\0stub:' + s;
        if (id.startsWith('@tx/')) return find('taxi/' + id.slice(4));
        if (id.startsWith('.') && from && (from.startsWith(over) || from.startsWith(BASE))) {
          const root = from.startsWith(over) ? over : BASE; return find(path.relative(root, path.resolve(path.dirname(from), id)));
        }
        if (id === 'three' || id.startsWith('three/')) return this.resolve(id, path.join(ROOT, 'src/main.tsx'), { skipSelf: true });
        return null;
      },
      load(id) { if (id.startsWith('\0stub:')) return STUBS[id.slice(6)]; return null; },
    }],
  });
  const mod = await import(pathToFileURL(path.join(tmp, 'out/sim.mjs')).href);
  const out = { ...mod, world: new mod.TaxiWorld() };
  cache.set(ref, out);
  return out;
}
