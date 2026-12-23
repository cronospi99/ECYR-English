/**
 * Taxi Rush — how the driver and the passenger feel about the ride (ECYR, Dec 2026).
 *
 * One door for everything that happens. The game only says WHAT happened, once, with its
 * numbers (`reactions.emit('land', { strength, air })`); this file decides what each person
 * does about it (face and body, people/person.ts), keeps score of how frightened and how
 * thrilled the passenger is, and tells whoever is listening. Nothing else in the game calls
 * setEmotion for the people in the cab.
 *
 * FOR THE VOICES: subscribe here, not in mode.ts.
 *
 *   const off = reactions.on('*', (r) => { ... });      // or on('crash', ...)
 *   r.type, r.data          the event and its numbers (ReactionEvents)
 *   r.driver / r.rider      { emotion, intensity, seconds } each one was given (null: nothing)
 *   r.mood                  { fear, fun } of the passenger, 0..1, after the event
 *   r.aboard                a passenger is in the cab
 *   reactions.setTalking('rider', 0..1)   every frame while a clip plays (0 at the end)
 *   reactions.chat('rider', seconds)      moves the mouth without a level to follow
 *
 * Events that repeat (near misses, a long drift) are rate-limited here per type, so a listener
 * never hears the same thing twice in a moment; `emit` returns false when it was dropped.
 */
import type { Emotion, Gesture } from '../people/person';

/** Everything that can happen, and what comes with it. */
export interface ReactionEvents {
  /** The cab leaves the ground (a ramp or the crest of a hill). */
  jump: { speed: number; vy: number };
  /** ...and touches down: strength 0..1.5, seconds in the air. */
  land: { strength: number; air: number };
  crash: { what: 'wall' | 'car' | 'tram'; speed: number };
  /** Slipped past a car at speed. side: which side of the cab it was on (+1 = left). */
  nearMiss: { side: 1 | -1; combo: number };
  /** Every second and a half of a slide with a passenger aboard, and when a slide begins. */
  drift: { seconds: number };
  /** The turbo has been lit. */
  boost: { speed: number };
  /** A Crazy Dash (brake tap, then gas). */
  dash: { speed: number };
  /** Braking hard from speed. */
  brake: { speed: number };
  /** Driving away from the destination for a good while. */
  wrongWay: { metres: number };
  /** A pedestrian leapt out of the way. side as in nearMiss. */
  dodge: { side: 1 | -1 };
  /** A passenger got in. */
  pickup: { count: number };
  /** They said where they are going (seconds the line takes to say). */
  destination: { place: string; seconds: number };
  /** A question answered (the destination or a red light). */
  answer: { ok: boolean };
  redLight: Record<string, never>;
  /** The fare clock is nearly out. */
  hurry: { left: number };
  arriveFast: { fare: number; tip: number };
  arrive: { fare: number; tip: number };
  arriveLate: { fare: number; tip: number };
  /** The fare clock ran out: the passenger gets out where they are. */
  tooLate: Record<string, never>;
  /** The scare is over (nothing for a moment after a fright). Emitted by this file. */
  relief: { fear: number };
  horn: Record<string, never>;
}
export type ReactionType = keyof ReactionEvents;
export type Who = 'driver' | 'rider';

export interface Feeling { emotion: Emotion; intensity: number; seconds: number }
export interface Reaction<T extends ReactionType = ReactionType> {
  type: T;
  data: ReactionEvents[T];
  driver: Feeling | null;
  rider: Feeling | null;
  mood: { fear: number; fun: number };
  aboard: boolean;
}
type Listener<T extends ReactionType> = (r: Reaction<T>) => void;

/** The people a cab offers (TaxiModel). */
export interface Cast {
  readonly riderCount: number;
  setEmotion(who: Who, emotion: Emotion, intensity: number, seconds: number): void;
  setTalking(who: Who, level: number): void;
  chat(who: Who, seconds: number): void;
  gesture(who: Who, g: Gesture): void;
  lookAt(who: Who, yaw: number, pitch: number, seconds: number): void;
}

/** Seconds before the same event counts again. */
const COOL: Partial<Record<ReactionType, number>> = { nearMiss: 0.7, dodge: 1.2, drift: 1.2, brake: 2.5, boost: 2.5, hurry: 6, wrongWay: 4, crash: 0.35, horn: 0.5, jump: 0.3, land: 0.3 };
const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const feel = (emotion: Emotion, intensity: number, seconds: number): Feeling => ({ emotion, intensity: clamp(intensity), seconds });

export class Reactions {
  /** The passenger, 0..1: what the last half minute has done to them. */
  readonly mood = { fear: 0, fun: 0 };
  private cast: Cast | null = null;
  private readonly last = new Map<ReactionType, number>();
  private readonly ears = new Map<ReactionType | '*', Set<Listener<ReactionType>>>();
  private time = 0;
  private scare = 0;
  private calm = 0;

  /** The cab whose people react (null when there is none). */
  attach(cast: Cast | null): void { this.cast = cast; }

  /** A new shift: nobody remembers the last one. */
  reset(): void { this.last.clear(); this.mood.fear = 0; this.mood.fun = 0; this.scare = 0; this.calm = 0; this.time = 0; }

  on<T extends ReactionType>(type: T | '*', fn: Listener<T>): () => void {
    let set = this.ears.get(type);
    if (!set) this.ears.set(type, (set = new Set()));
    set.add(fn as Listener<ReactionType>);
    return () => { set.delete(fn as Listener<ReactionType>); };
  }

  setTalking(who: Who, level: number): void { this.cast?.setTalking(who, level); }
  chat(who: Who, seconds: number): void { this.cast?.chat(who, seconds); }

  /** Something happened. False when it came too soon after the last one of its kind. */
  emit<T extends ReactionType>(type: T, data: ReactionEvents[T]): boolean {
    if (this.time - (this.last.get(type) ?? -99) < (COOL[type] ?? 0)) return false;
    this.last.set(type, this.time);
    const aboard = (this.cast?.riderCount ?? 0) > 0;
    const { driver, rider } = this.plan(type, data as never, aboard);
    const c = this.cast;
    if (c) {
      if (driver) c.setEmotion('driver', driver.emotion, driver.intensity, driver.seconds);
      if (rider && aboard) c.setEmotion('rider', rider.emotion, rider.intensity, rider.seconds);
    }
    if (rider?.emotion === 'scared') { this.scare = Math.max(this.scare, rider.intensity); this.calm = 0; }
    const r: Reaction = { type, data, driver, rider: aboard ? rider : null, mood: { ...this.mood }, aboard };
    for (const key of [type, '*'] as const) for (const fn of this.ears.get(key) ?? []) { try { fn(r); } catch (e) { console.error(e); } }
    return true;
  }

  /** Who feels what. The passenger is nervous at first; thrills only turn to fun when nothing has gone wrong. */
  private plan(type: ReactionType, d: Record<string, number & string & boolean>, aboard: boolean): { driver: Feeling | null; rider: Feeling | null } {
    const m = this.mood, c = this.cast;
    const brave = m.fun - m.fear > -0.15;
    const fear = (v: number) => { if (aboard) m.fear = clamp(m.fear + v); };
    const fun = (v: number) => { if (aboard) m.fun = clamp(m.fun + v); };
    switch (type) {
      case 'jump':
        fear(0.05); fun(0.12);
        c?.lookAt('driver', 0, 0.15, 0.8);
        return { driver: feel('excited', 0.7, 1.1), rider: brave ? feel('excited', 1, 1.5) : feel('scared', 1, 1.5) };
      case 'land': {
        const k = clamp(0.35 + d.strength * 0.5);
        if (d.air > 0.7) fun(0.15); else fear(0.08);
        return { driver: d.air > 0.6 ? feel('happy', 0.9, 1.6) : null, rider: d.air > 0.6 && brave ? feel('excited', k, 1.4) : feel('surprised', k, 1.1) };
      }
      case 'crash': {
        const k = clamp(0.4 + d.speed / 30);
        fear(0.18 + k * 0.15); m.fun = clamp(m.fun - 0.2);
        // a second crash in a row: enough is enough
        const cross = m.fear > 0.75;
        return { driver: feel(d.what === 'wall' ? 'surprised' : 'angry', k, 1.5), rider: feel(cross ? 'angry' : 'scared', k, cross ? 2.4 : 1.9) };
      }
      case 'nearMiss':
        fear(0.04); fun(0.05);
        c?.lookAt('rider', d.side * 1.0, 0, 0.7);
        return { driver: feel('happy', 0.6, 0.9), rider: d.combo >= 3 && brave ? feel('excited', 0.8, 1.2) : feel('surprised', 0.8, 0.9) };
      case 'drift':
        fun(0.05);
        return { driver: feel('happy', 0.7, 1.2), rider: brave ? feel('excited', 0.55, 1.2) : feel('scared', 0.7, 1.4) };
      case 'boost': case 'dash':
        fun(0.06);
        return { driver: feel('excited', 0.55, 1), rider: feel(brave ? 'surprised' : 'scared', 0.75, 1.1) };
      case 'brake': return { driver: null, rider: feel('surprised', 0.6, 0.8) };
      case 'wrongWay': c?.gesture('rider', 'headShake'); return { driver: feel('surprised', 0.5, 1), rider: feel('angry', 0.6, 2.2) };
      case 'dodge':
        fear(0.05);
        c?.lookAt('driver', d.side * 0.8, 0, 0.6); c?.lookAt('rider', d.side * 1.0, 0, 0.9);
        return { driver: feel('surprised', 0.7, 0.8), rider: feel('surprised', 0.9, 1) };
      case 'pickup': m.fear = 0.25; m.fun = 0.2; c?.lookAt('driver', -0.9, 0, 1.2); return { driver: feel('happy', 0.9, 2), rider: feel('happy', 0.9, 2.2) };
      case 'destination': c?.chat('rider', d.seconds); c?.gesture('driver', 'agree'); return { driver: feel('happy', 0.6, 1.4), rider: feel('happy', 0.5, d.seconds) };
      case 'answer':
        if (d.ok) { c?.gesture('driver', 'agree'); c?.gesture('rider', 'agree'); }
        return d.ok ? { driver: feel('happy', 1, 1.6), rider: feel('happy', 0.8, 1.6) } : { driver: feel('surprised', 0.5, 1), rider: feel('surprised', 0.4, 1) };
      case 'redLight': return { driver: feel('surprised', 0.35, 0.7), rider: null };
      case 'hurry': return { driver: feel('scared', 0.4, 1.4), rider: feel('angry', 0.55, 2) };
      case 'arriveFast': return { driver: feel('excited', 1, 2), rider: feel('excited', 1, 2.4) };
      case 'arrive': return { driver: feel('happy', 0.9, 1.8), rider: feel('happy', 1, 2.2) };
      case 'arriveLate': return { driver: feel('relieved', 0.8, 1.8), rider: feel('relieved', 0.9, 2.2) };
      case 'tooLate': return { driver: feel('surprised', 0.7, 1.6), rider: feel('angry', 1, 2.4) };
      case 'relief': return { driver: feel('relieved', 0.6, 1.4), rider: feel('relieved', 0.5 + d.fear * 0.5, 2.2) };
      case 'horn': return { driver: feel('angry', 0.35, 0.6), rider: null };
    }
  }

  /** Once a frame while the ride goes on. */
  update(dt: number): void {
    this.time += dt;
    this.mood.fear = Math.max(0, this.mood.fear - dt * 0.02);
    this.mood.fun = Math.max(0, this.mood.fun - dt * 0.012);
    // some quiet after a fright: they breathe out
    if (this.scare > 0) {
      this.calm += dt;
      if (this.calm > 2.6) { const fear = this.scare; this.scare = 0; this.calm = 0; if (fear > 0.55 && (this.cast?.riderCount ?? 0) > 0) this.emit('relief', { fear }); }
    }
  }
}
