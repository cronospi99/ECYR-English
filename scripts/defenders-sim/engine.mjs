/* The real engine of Language Defenders (legacy/game.ts) without a screen: everything that draws or sounds is a stand-in. */
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const STUB = {
  textures: 'const n=()=>null;export{n as makeBoardTexture,n as makeDirtTexture,n as makeStoneTexture,n as makeSkyTexture,n as makeGradientSky};',
  sprites: 'const T=()=>globalThis.__thing();const n=()=>{};export{T as makeBillboard,T as makeGlowSprite,T as take,n as rest,n as clearResting};',
  audio: 'export const SFX=new Proxy({}, {get:()=>()=>{}});',
  music: 'const n=()=>{};export{n as musicReading,n as musicScene};',
  sets: 'export const hasSet=()=>true;',
  shots: 'const T=()=>globalThis.__thing();const n=()=>{};export{T as takeShot,n as dropShot,T as takeIdea,n as dropIdea,T as makeWingedBook,T as warmShots};',
  bars: 'export class Bars{}', scenery: 'export class Scenery{};export const FAR_Z=-12;', look: 'export const post=null;',
  fx: 'export class Fx{};export const SHOT_FX={fx_chalk:{color:0}},LINES=new Proxy({},{get:()=>({walk:[""],hit:[""],bye:[""],eat:[""]})}),COLD=[""],EXCUSES=[""],PARENT_LINES=[""],pickLine=()=>"";',
};
export async function loadEngine(root) {
  const dir = path.join(root, 'src/features/defenders/');
  registerHooks({
    resolve(spec, ctx, next) {
      const from = ctx.parentURL?.startsWith('file:') ? fileURLToPath(ctx.parentURL) : '';
      if (spec === 'three') {
        // without node_modules, the copy that the first version of the game carries
        try { return next(spec, ctx); } catch { return { url: pathToFileURL(path.join(root, 'public/modules/english-defenders/vendor/three.module.js')).href, format: 'module', shortCircuit: true }; }
      }
      if (from.startsWith(dir) && spec.startsWith('.')) {
        const name = spec.split('/').pop();
        if (STUB[name]) return { url: 'data:text/javascript,' + encodeURIComponent(STUB[name]), format: 'module', shortCircuit: true };
        const f = path.resolve(path.dirname(from), spec + '.ts');
        if (fs.existsSync(f)) return { url: pathToFileURL(f).href, format: 'module-typescript', shortCircuit: true };
      }
      return next(spec, ctx);
    },
  });
  globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  globalThis.requestAnimationFrame ??= () => 0; globalThis.cancelAnimationFrame ??= () => {};
  const mod = await import(pathToFileURL(path.join(dir, 'legacy/game.ts')).href), THREE = await import('three');
  const V = THREE.Vector3, tint = { set() { return tint; }, lerp() { return tint; }, setScalar() { return tint; } };
  globalThis.__thing = () => ({
    position: new V(), scale: new V(1, 1, 1), rotation: { x: 0, y: 0, z: 0 }, children: [], parent: null, visible: true,
    add() {}, remove() {}, material: { color: tint, opacity: 1, dispose() {} },
    userData: { plane: { rotation: { z: 0 } }, mat: { color: tint, emissive: tint }, fx: { hit: {}, dis: {}, disCol: { value: tint } }, rig: { data: {} }, body: { rotation: { y: 0, z: 0 } }, halo: { material: { opacity: 1 } }, tick() {}, see() {}, spin() {}, flap() {} },
  });
  return { ...mod, ...await import(pathToFileURL(path.join(dir, 'pace.ts')).href) };
}
/** A game ready to play. `answer()` says whether the next question is answered well; hooks are optional. */
export function newGame(mod, answer, hooks = {}) {
  const g = Object.create(mod.Game.prototype), noop = () => {};
  const quiz = { stats: { asked: 0, correct: 0, streak: 0, bestStreak: 0 }, hide: noop, get accuracy() { return this.stats.asked ? this.stats.correct / this.stats.asked : 1; },
    async ask() { const s = this.stats, correct = answer(); s.asked++; if (correct) { s.correct++; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak); } else s.streak = 0; return { correct }; } };
  Object.assign(g, {
    quiz, state: 'idle', speed: 1, hooks: { onSun: noop, onWave: noop, onEnd: noop, onCards: noop, onStreak: noop, onAmmo: noop, ...hooks },
    canvas: { style: {}, classList: { toggle() {}, remove() {}, add() {} } }, scene: { add() {}, remove() {}, fog: null }, titleGroup: { visible: false },
    highlight: { visible: false, position: { set() {} } }, bars: { begin() {}, put() {}, end() {} }, _sunHome: globalThis.__thing().position, turn: { cur: 0, to: 0 }, _turnTip: true,
    fx: new Proxy({ shake: 0, talking: () => true }, { get: (t, k) => (k in t ? t[k] : noop) }),
    _applySize: noop, _orbit: noop, _govern: noop, _draw: noop, _dt: () => 1 / 30,
  });
  g._animate = g._animate.bind(g);
  return g;
}
