/* Soundtracks for the event packs. Each theme has a band (bands.ts: files, a piece for each moment and effects that fall
   on its beat). The first soundtracks, played by synthesizers with no files, are still here and take over when the
   files of a theme cannot be loaded. Music starts only after a user gesture; switching theme crossfades; the mute flag persists.

   API:  startSoundtrack(theme) · stopSoundtrack() · duckSoundtrack(on) · isPlaying() · currentSoundtrack()
         isSoundtrackMuted() / setSoundtrackMuted(m) · dressSoundtrack(theme) (its effects) · soundtrackScene(scene)
         soundtrackHit(effect) · soundtrackSpin() (the wheel and the hit where it stops) · renderSoundtrackOffline(theme, seconds) (tests, previews) */
import { ctx, out, setSfxBand, sfxEnabled } from '../audio';
import { bandOf, type Band, type HitOpts, type Scene } from './bands';
import { makeKit, makeMaster, type Kit, type ThemeDef } from './engine';
import { diwali } from './diwali';
import { royal } from './royal';
import { cellphone } from './cellphone';
import { circuit } from './circuit';
import { glitchhop } from './glitchhop';
import { gardenparty } from './gardenparty';
import { bhangra } from './bhangra';
import { checkup } from './checkup';

export type SoundtrackTheme = 'british-royal' | 'cellphone-case' | 'short-circuit' | 'diwali' | 'glitch-hop' | 'garden-party' | 'festival-bhangra' | 'check-up';
export const SOUNDTRACK_THEMES: readonly SoundtrackTheme[] = ['british-royal', 'cellphone-case', 'short-circuit', 'diwali', 'glitch-hop', 'garden-party', 'festival-bhangra', 'check-up'];
const DEFS: Record<SoundtrackTheme, ThemeDef> = { 'british-royal': royal, 'cellphone-case': cellphone, 'short-circuit': circuit, diwali, 'glitch-hop': glitchhop, 'garden-party': gardenparty, 'festival-bhangra': bhangra, 'check-up': checkup };
export const isSoundtrackTheme = (x: unknown): x is SoundtrackTheme => typeof x === 'string' && x in DEFS;

const KEY = 'soundtrack:muted';
let muted = (() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } })();
export const isSoundtrackMuted = () => muted;

interface Run { theme: SoundtrackTheme; def: ThemeDef; kit: Kit; next: number; step: number; timer: ReturnType<typeof setInterval> | null; stopLayer: (() => void) | null; }
let master: GainNode | null = null, masterCtx: AudioContext | null = null;
let runs: Run[] = []; // the last one is the live theme; earlier ones are fading out
let ducked = false, wanted: SoundtrackTheme | null = null, gestured = false;

/* ---------------------------------------------------------------- the band on stage */
let stage: Band | null = null, scene: Scene = 'theme', music = false, dressed = 0;
/** Effects of the events (../audio) → effects of the band. */
const HITS: Record<string, string> = { reject: 'bad' };
const DUCKS: Record<string, number> = { win: 0, bingo: 0.25, unlock: 0.4, lit: 0.4, land: 0.35, ball: 0.55 };
/** The band of this theme comes on: from now on the effects are in its key. `phone`: a student's phone, only with its own effects. */
export function dressSoundtrack(theme: SoundtrackTheme, phone = false) {
  const b = bandOf(theme, phone);
  if (stage === b && b.close) return b;
  const was = stage; stage = b;
  if (!b.close) b.close = b.con.open(!phone);
  b.con.setMusic(!muted); b.con.dip(ducked ? DUCK : 1, 0.2);
  void b.con.load().then(([fx]) => { if (!fx) b.ok = false; });
  if (was && was !== b) { was.con.stop(1.2); const c = was.close; was.close = null; setTimeout(() => c?.(), 1500); }
  return b;
}
/** A page that uses the effects while it is open. Returns what undoes it. */
export function openBand(theme: SoundtrackTheme, phone = false) {
  dressed++; dressSoundtrack(theme, phone);
  return () => { if (--dressed > 0 || music) return; stage?.close?.(); if (stage) stage.close = null; stage = null; };
}
const live = () => (stage?.ok ? stage : null);
/** An effect of the band on the next sixteenth. False if this theme has no band: whoever asks plays its first sound. */
export function soundtrackHit(name: string, o: HitOpts = {}): boolean {
  const b = live(); if (!b) return false;
  const n = HITS[name] ?? name; b.con.hit(n, { grid: 0.25, duck: DUCKS[n], ...o });
  if (n === 'win' && music) party(b);
  return true;
}
/** After the fanfare, the tune comes back with everybody. */
function party(b: Band) { scene = 'party'; b.con.play('party', { at: b.con.next(4, 7 * b.beat) }); }
/** The piece of this moment; it changes on the next bar. */
export function soundtrackScene(s: Scene) {
  if (s === scene) return; scene = s;
  const b = live(); if (b && music) b.con.play(s, { at: b.con.next(4) });
}
/** The wheel: it leaves now, its last ten pins fall on the beat and it stops on the hit. The music waits and comes out of
    the hit. Null without a band. */
export function soundtrackSpin(): { t0: number; ms: number; beat: number } | null {
  const b = live(); if (!b) return null;
  const t0 = performance.now() + 30, ms = b.end * b.beat;
  if (sfxEnabled()) b.con.hit('spin', { at: t0, duck: 0 });
  if (music) b.con.play(scene, { at: t0 + ms + 4 * b.beat });
  return { t0, ms, beat: b.beat };
}
/** The theme has its band: the winners dance to it, so the music does not need to step back. */
export const soundtrackBanded = () => !!live();
/** What a beat lasts, for animations that answer the music. */
export const soundtrackBeat = () => live()?.beat ?? 500;
/** The next beat (performance.now() time). */
export const soundtrackNext = (grid = 1, wait = 0) => live()?.con.next(grid, wait) ?? performance.now() + wait;
setSfxBand((kind) => soundtrackHit(kind));
function playBand(theme: SoundtrackTheme, fresh: boolean) {
  const b = dressSoundtrack(theme); if (!b.ok) return false;
  music = true; b.con.setMusic(!muted);
  if (fresh || !b.con.playing) b.con.play(scene);
  void b.con.load(scene).then((r) => {
    if (r.every(Boolean)) { void b.con.load('calm', 'party', 'theme'); return; }
    b.ok = false; b.con.stop(0); // no files: the first soundtrack
    if (wanted === theme && !muted && userActive()) begin(theme, 1.5);
  });
  return true;
}

const ahead = (def: ThemeDef) => 60 / def.bpm / 4;
function pumpRun(r: Run, c: BaseAudioContext, until: number) {
  const sd = ahead(r.def);
  if (r.next < c.currentTime - 0.5) r.next = c.currentTime + 0.05; // tab was throttled: don't fire a burst
  while (r.next < until) { r.def.step(r.kit, r.step, r.next, sd); r.next += sd; r.step++; }
}
function makeRun(c: BaseAudioContext, dest: AudioNode, theme: SoundtrackTheme, t0: number, fadeStart = 1): Run {
  const def = DEFS[theme], kit = makeKit(c, dest, def.level, def.rev[0], def.rev[1], fadeStart, def.dry);
  return { theme, def, kit, next: t0, step: 0, timer: null, stopLayer: def.start ? def.start(kit, t0) : null };
}
function retire(r: Run, fade: number) {
  if (r.timer) { clearInterval(r.timer); r.timer = null; }
  const c = r.kit.c, g = r.kit.fade.gain, now = c.currentTime;
  g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + fade);
  setTimeout(() => { r.stopLayer?.(); try { r.kit.fade.disconnect(); } catch { /* gone */ } runs = runs.filter((x) => x !== r); }, (fade + 2.5) * 1000);
}

function begin(theme: SoundtrackTheme, fade: number): boolean {
  const c = ctx(); if (!c) return false;
  if (masterCtx !== c || !master) { master = makeMaster(c, out()!); master.gain.value = 1; masterCtx = c; }
  const prev = runs[runs.length - 1];
  if (prev?.timer) retire(prev, fade);
  const r = makeRun(c, master, theme, c.currentTime + 0.08, 0.0001);
  const g = r.kit.fade.gain; g.setValueAtTime(0.0001, c.currentTime); g.linearRampToValueAtTime(1, c.currentTime + fade);
  r.timer = setInterval(() => pumpRun(r, c, c.currentTime + 0.2), 25);
  runs.push(r);
  master.gain.cancelScheduledValues(c.currentTime); master.gain.setTargetAtTime(ducked ? DUCK : 1, c.currentTime, 0.2);
  return true;
}
const DUCK = 0.3;

const userActive = () => gestured || (typeof navigator !== 'undefined' && !!(navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive);
if (typeof window !== 'undefined') {
  const onGesture = () => { gestured = true; if (wanted && !isPlaying() && !muted && !live()) begin(wanted, 1.5); };
  for (const e of ['pointerdown', 'keydown', 'touchend', 'click']) window.addEventListener(e, onGesture, { capture: true, passive: true });
}

/** Start (or crossfade to) a theme. Returns false when muted, unsupported, or still waiting for a user gesture
 *  (it then starts by itself on the first tap/click/key). Calling it again with the playing theme does nothing. */
export function startSoundtrack(theme: SoundtrackTheme): boolean {
  const same = wanted === theme && music; wanted = theme;
  if (playBand(theme, !same)) return !muted && !!stage?.con.running;
  if (muted || !userActive()) return false;
  const cur = runs[runs.length - 1];
  if (cur && cur.theme === theme && cur.timer) return true;
  return begin(theme, cur?.timer ? 2 : 1.5);
}
export function stopSoundtrack(fade = 0.8) {
  wanted = null;
  if (music) { music = false; scene = 'theme'; const b = stage; b?.con.stop(fade); if (!dressed && b) { const c = b.close; b.close = null; stage = null; setTimeout(() => c?.(), fade * 1000 + 300); } }
  const cur = runs[runs.length - 1]; if (cur?.timer) retire(cur, fade);
}
/** Lower the music (big reveals, podium) and bring it back. Safe to call at any time. */
export function duckSoundtrack(on: boolean) {
  ducked = on; stage?.con.dip(on ? DUCK : 1, 0.25);
  if (master && masterCtx) { master.gain.cancelScheduledValues(masterCtx.currentTime); master.gain.setTargetAtTime(on ? DUCK : 1, masterCtx.currentTime, 0.3); }
}
const bandOn = () => !!live() && music && !muted && stage!.con.running;
export const isPlaying = () => bandOn() || !!runs[runs.length - 1]?.timer;
export const currentSoundtrack = (): SoundtrackTheme | null => bandOn() ? stage!.id : runs[runs.length - 1]?.timer ? runs[runs.length - 1]!.theme : null;
export function setSoundtrackMuted(m: boolean) {
  muted = m; stage?.con.setMusic(!m); try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* ignore */ }
  if (m) { const cur = runs[runs.length - 1]; if (cur?.timer) retire(cur, 0.4); }
  else if (wanted && userActive() && !isPlaying() && !live()) begin(wanted, 1.2);
}

/** Render `seconds` of a theme into an AudioBuffer (offline; for tests and previews). */
export async function renderSoundtrackOffline(theme: SoundtrackTheme, seconds: number, sampleRate = 44100): Promise<AudioBuffer> {
  const oc = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const m = makeMaster(oc, oc.destination), r = makeRun(oc, m, theme, 0.02);
  pumpRun(r, oc, seconds);
  return oc.startRendering();
}
