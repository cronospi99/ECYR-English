/* Procedural soundtracks for the event packs (WebAudio only, no audio files). One shared AudioContext (the events one,
   `../audio`). Music starts only after a user gesture; switching theme crossfades; the mute flag persists.

   API:  startSoundtrack(theme) · stopSoundtrack() · duckSoundtrack(on) · isPlaying() · currentSoundtrack()
         isSoundtrackMuted() / setSoundtrackMuted(m) · renderSoundtrackOffline(theme, seconds) (tests, previews) */
import { ctx, out } from '../audio';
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
  const onGesture = () => { gestured = true; if (wanted && !isPlaying() && !muted) begin(wanted, 1.5); };
  for (const e of ['pointerdown', 'keydown', 'touchend', 'click']) window.addEventListener(e, onGesture, { capture: true, passive: true });
}

/** Start (or crossfade to) a theme. Returns false when muted, unsupported, or still waiting for a user gesture
 *  (it then starts by itself on the first tap/click/key). Calling it again with the playing theme does nothing. */
export function startSoundtrack(theme: SoundtrackTheme): boolean {
  wanted = theme;
  if (muted || !userActive()) return false;
  const cur = runs[runs.length - 1];
  if (cur && cur.theme === theme && cur.timer) return true;
  return begin(theme, cur?.timer ? 2 : 1.5);
}
export function stopSoundtrack(fade = 0.8) {
  wanted = null;
  const cur = runs[runs.length - 1]; if (cur?.timer) retire(cur, fade);
}
/** Lower the music (big reveals, podium) and bring it back. Safe to call at any time. */
export function duckSoundtrack(on: boolean) {
  ducked = on;
  if (master && masterCtx) { master.gain.cancelScheduledValues(masterCtx.currentTime); master.gain.setTargetAtTime(on ? DUCK : 1, masterCtx.currentTime, 0.3); }
}
export const isPlaying = () => !!runs[runs.length - 1]?.timer;
export const currentSoundtrack = (): SoundtrackTheme | null => runs[runs.length - 1]?.timer ? runs[runs.length - 1]!.theme : null;
export function setSoundtrackMuted(m: boolean) {
  muted = m; try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* ignore */ }
  if (m) { const cur = runs[runs.length - 1]; if (cur?.timer) retire(cur, 0.4); }
  else if (wanted && userActive() && !isPlaying()) begin(wanted, 1.2);
}

/** Render `seconds` of a theme into an AudioBuffer (offline; for tests and previews). */
export async function renderSoundtrackOffline(theme: SoundtrackTheme, seconds: number, sampleRate = 44100): Promise<AudioBuffer> {
  const oc = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const m = makeMaster(oc, oc.destination), r = makeRun(oc, m, theme, 0.02);
  pumpRun(r, oc, seconds);
  return oc.startRendering();
}
