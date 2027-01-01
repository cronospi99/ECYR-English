/* The river's score, as the interface uses it. This file is tiny: the synth is downloaded when sound is first
   needed, the context is the app's shared one and only wakes inside a tap (`unlock`). */
import { ctx } from '@/features/events/audio';
import type { DataOf, FeedbackEvent, Score, ScoreScene } from '../feedback';
import { doorTimes, type DoorPlan } from './door';
import type { Engine, Impact, RiverState } from './engine';
import type { ScoreMap } from './maps';
import type { StyleId } from './score';

export type { DoorPlan } from './door';
export type { Impact, RiverState } from './engine';
export type { ScoreMap } from './maps';
export type { StyleId } from './score';
export interface RiverScore extends Score {
  /** `actions` and `aboard` are optional; send them and reload, undo and restart sound right. */
  state(state: RiverState): void;
  impact(hit: Impact): void;
  /** Lift only: the speed of the cabin every frame (0 at rest, about 1 on a ride, over 1 when it bolts). */
  ride(speed: number, options?: { runaway?: boolean }): void;
  /** Same score, other map (for a caller that keeps one score for the whole game). */
  setMap(map: ScoreMap): void;
  /** When to emit the cues of the hatch (ms from now), on the beat of the menu tune. Works without sound too.
      To skip: emit `black`, then `reveal` (or only `reveal`). */
  doorPlan(options?: { fast?: boolean }): DoorPlan;
  /** After a win: the delays in ms (from the call) at which the six lamps of the far bank should light, on the
      beat of the music. Never called if audio was not unlocked, so keep a fallback. Returns the unsubscribe. */
  onLamps(listener: (delaysMs: number[]) => void): () => void;
}

/** `style` is the river's: 'machine' (the user's choice, default) or 'swing'.
    `map`: 'river' (default), 'lift', 'dock' (Deduction) or 'lock' (Sequence), each with its own tune and band. */
export function createScore({ style, map: first = 'river' }: { style?: StyleId; map?: ScoreMap } = {}): RiverScore {
  let map: ScoreMap = first;
  let audio: AudioContext | null = null;
  let engine: Engine | null = null;
  let loading = false, disposed = false, started = false, paused = false;
  let timer = 0;
  let music = 1, sfx = 1, scene: ScoreScene = 'menu', state: RiverState | null = null;
  const lampListeners = new Set<(delaysMs: number[]) => void>();
  let pending: { at: number; run: (e: Engine) => void }[] = [];

  const clock = (on: boolean) => {
    window.clearInterval(timer);
    timer = on ? window.setInterval(() => engine?.tick(), 30) : 0;
  };
  const visibility = () => {
    if (!engine) return;
    const hidden = document.hidden;
    engine.mute(hidden);
    clock(!hidden && started);
    if (!hidden) void audio?.resume().catch(() => {});
  };
  document.addEventListener('visibilitychange', visibility);

  function load() {
    if (loading || engine || disposed || !audio) return;
    loading = true;
    import('./engine').then(({ createEngine }) => {
      if (disposed || !audio) return;
      engine = createEngine(audio, audio.destination, {
        seed: Date.now() % 100000,
        style,
        map,
        onLamps: (times) => {
          const delays = times.map((t) => Math.max(0, Math.round((t - audio!.currentTime) * 1000)));
          lampListeners.forEach((f) => f(delays));
        },
      });
      engine.setMap(map);
      engine.setMusic(music); engine.setSfx(sfx); engine.scene(scene);
      if (state) engine.state(state);
      if (started && !document.hidden) { engine.start(); clock(true); }
      if (paused) engine.pause();
      // effects asked for while loading are only worth playing if they are still fresh
      const now = performance.now();
      pending.forEach((p) => { if (now - p.at < 250) p.run(engine!); });
      pending = [];
    }).catch(() => { loading = false; });
  }
  const run = (f: (e: Engine) => void) => {
    if (disposed) return;
    if (engine) f(engine);
    else if (audio && pending.length < 16) pending.push({ at: performance.now(), run: f });
  };

  return {
    unlock() {
      if (disposed) return;
      audio = ctx();
      load();
    },
    start() {
      started = true;
      if (engine && !document.hidden) { engine.start(); clock(true); }
    },
    stop() { started = false; clock(false); engine?.stop(); },
    pause() { if (!paused) { paused = true; run((e) => e.pause()); } },
    resume() { if (paused) { paused = false; run((e) => e.resume()); } },
    setMusic(v) { music = v; engine?.setMusic(v); },
    setSfx(v) { sfx = v; engine?.setSfx(v); },
    scene(s) { scene = s; engine?.scene(s); },
    state(s) { state = s; engine?.state(s); },
    cue<E extends FeedbackEvent>(event: E, data?: DataOf<E>) {
      if (event === 'pause') paused = true;
      else if (event === 'resume') paused = false;
      run((e) => e.cue(event, data));
    },
    impact(hit) { if (engine) engine.impact(hit); },
    ride(speed, options) { engine?.ride(speed, options); },
    setMap(next) { map = next; engine?.setMap(next); },
    doorPlan({ fast = false } = {}) { return engine?.doorPlan(fast) ?? doorTimes(fast, 0, style); },
    onLamps(f) { lampListeners.add(f); return () => { lampListeners.delete(f); }; },
    preview(event) { this.unlock(); run((e) => e.cue(event)); },
    dispose() {
      disposed = true;
      pending = [];
      lampListeners.clear();
      clock(false);
      document.removeEventListener('visibilitychange', visibility);
      engine?.dispose();
      engine = null;
    },
  };
}
