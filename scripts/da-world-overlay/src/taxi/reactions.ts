/**
 * Taxi Rush — how the driver and the passenger feel about the ride (ECYR, Dec 2026).
 *
 * It listens to everything that happens (events.ts) and decides what each person does about it
 * (face and body, people/person.ts), keeps score of how frightened and how thrilled the passenger
 * is, and tells whoever is listening. Nothing else in the game calls setEmotion for the people in
 * the cab.
 *
 * FOR THE VOICES: subscribe here, not in mode.ts.
 *
 *   const off = reactions.on('*', (r) => { ... });      // or on('crash', ...)
 *   r.type, r.data          the event and its numbers (TaxiEventMap in events.ts)
 *   voiceFor(r.type)        the kind of recorded line for it (voiceLines.ts), or null
 *   soundFor(r.type)        the wordless reaction for it (scream, woohoo, laugh, gasp, sigh), or null
 *   r.driver / r.rider      { emotion, intensity, seconds } each one was given (null: nothing)
 *   r.mood                  { fear, fun } of the passenger, 0..1, after the event
 *   r.aboard                a passenger is in the cab (false from arrive* on: they are on the pavement)
 *   reactions.tell('rider', 'happy', …)   the face and the gesture that go with what they are saying
 *   reactions.setTalking('rider', 0..1)   every frame while a clip plays (0 at the end)
 *   reactions.chat('rider', seconds)      moves the mouth without a level to follow
 *   reactions.outside = person            who the passenger is while they are not in the cab
 *
 * Every event comes through once, already rate-limited by kind (events.ts). Around a delivery they
 * arrive spaced out so that each can be said: arriveFast/Ok/Late at once, tip/noTip about a second
 * later, goodbye when they walk off.
 */
import type { Emotion, Gesture } from '../people/person';
import type { TaxiEventMap, TaxiEventType, TaxiEvents } from './events';

export type Who = 'driver' | 'rider';

export interface Feeling { emotion: Emotion; intensity: number; seconds: number }
export interface Reaction<T extends TaxiEventType = TaxiEventType> {
  type: T;
  data: TaxiEventMap[T];
  driver: Feeling | null;
  rider: Feeling | null;
  mood: { fear: number; fun: number };
  aboard: boolean;
}
type Listener<T extends TaxiEventType> = (r: Reaction<T>) => void;

/** The people a cab offers (TaxiModel). */
export interface Cast {
  readonly riderCount: number;
  setEmotion(who: Who, emotion: Emotion, intensity: number, seconds: number): void;
  setTalking(who: Who, level: number): void;
  chat(who: Who, seconds: number): void;
  gesture(who: Who, g: Gesture): void;
  lookAt(who: Who, yaw: number, pitch: number, seconds: number): void;
}

/** One person on the pavement who can act (people/person.ts). */
export interface Actor {
  setEmotion(emotion: Emotion, intensity: number, seconds: number): void;
  setTalking(level: number): void;
  chat(seconds: number): void;
  gesture(g: Gesture): void;
}

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const feel = (emotion: Emotion, intensity: number, seconds: number): Feeling => ({ emotion, intensity: clamp(intensity), seconds });

export class Reactions {
  /** The passenger, 0..1: what the last half minute has done to them. */
  readonly mood = { fear: 0, fun: 0 };
  /** There is a fare in the cab (mode.ts says so: the sports car has no bench to see them on). */
  riding = false;
  /** The passenger who has got out, or is hailing: whoever speaks as 'rider' when nobody is on the bench. */
  outside: Actor | null = null;
  private cast: Cast | null = null;
  private readonly ears = new Map<TaxiEventType | '*', Set<Listener<TaxiEventType>>>();
  private scare = 0;
  private calm = 0;

  constructor(private readonly events: TaxiEvents) { events.on('*', (e) => this.react(e.type, e.data)); }

  /** The cab whose people react (null when there is none). */
  attach(cast: Cast | null): void { this.cast = cast; }

  /** A new shift: nobody remembers the last one. */
  reset(): void { this.mood.fear = 0; this.mood.fun = 0; this.scare = 0; this.calm = 0; this.riding = false; this.outside = null; }

  on<T extends TaxiEventType>(type: T | '*', fn: Listener<T>): () => void {
    let set = this.ears.get(type);
    if (!set) this.ears.set(type, (set = new Set()));
    set.add(fn as Listener<TaxiEventType>);
    return () => { set.delete(fn as Listener<TaxiEventType>); };
  }

  private onFoot(who: Who): Actor | null { return who === 'rider' && !(this.cast?.riderCount) ? this.outside : null; }
  setTalking(who: Who, level: number): void { const o = this.onFoot(who); if (o) o.setTalking(level); else this.cast?.setTalking(who, level); }
  chat(who: Who, seconds: number): void { const o = this.onFoot(who); if (o) o.chat(seconds); else this.cast?.chat(who, seconds); }
  /** They say it with the face and the body too, for as long as the words last. */
  tell(who: Who, emotion: Emotion, intensity: number, seconds: number): void {
    const o = this.onFoot(who), g: Gesture | null = emotion === 'angry' ? 'headShake' : emotion === 'happy' || emotion === 'relieved' ? 'agree' : null;
    if (o) { o.setEmotion(emotion, clamp(intensity), seconds); if (g) o.gesture(g); return; }
    this.cast?.setEmotion(who, emotion, clamp(intensity), seconds);
    if (g) this.cast?.gesture(who, g);
  }

  private react<T extends TaxiEventType>(type: T, data: TaxiEventMap[T]): void {
    const aboard = this.riding || (this.cast?.riderCount ?? 0) > 0;
    const { driver, rider } = this.plan(type, data as never, aboard);
    const c = this.cast;
    if (c) {
      if (driver) c.setEmotion('driver', driver.emotion, driver.intensity, driver.seconds);
      if (rider && aboard) c.setEmotion('rider', rider.emotion, rider.intensity, rider.seconds);
    }
    if (rider?.emotion === 'scared') { this.scare = Math.max(this.scare, rider.intensity); this.calm = 0; }
    const r: Reaction = { type, data, driver, rider: aboard ? rider : null, mood: { ...this.mood }, aboard };
    for (const key of [type, '*'] as const) for (const fn of this.ears.get(key) ?? []) { try { fn(r); } catch (e) { console.error(e); } }
  }

  /** Who feels what. The passenger is nervous at first; thrills only turn to fun when nothing has gone wrong. */
  private plan(type: TaxiEventType, d: Record<string, number & string & boolean>, aboard: boolean): { driver: Feeling | null; rider: Feeling | null } {
    const m = this.mood, c = this.cast;
    const brave = m.fun - m.fear > -0.15;
    const fear = (v: number) => { if (aboard) m.fear = clamp(m.fear + v); };
    const fun = (v: number) => { if (aboard) m.fun = clamp(m.fun + v); };
    switch (type) {
      case 'jump':
        fear(0.05); fun(0.12);
        c?.lookAt('driver', 0, 0.15, 0.8);
        return { driver: feel('excited', 0.7, 1.1), rider: brave ? feel('excited', 1, 1.5) : feel('scared', 1, 1.5) };
      case 'bigAir':
        fear(0.05); fun(0.1);
        return { driver: feel('excited', 0.9, 1), rider: brave ? feel('excited', 1, 1.4) : feel('scared', 1, 1.6) };
      case 'land': {
        const k = clamp(0.35 + d.strength * 0.5);
        if (d.air > 0.7) fun(0.15); else fear(0.08);
        return { driver: d.air > 0.6 ? feel('happy', 0.9, 1.6) : null, rider: d.air > 0.6 && brave ? feel('excited', k, 1.4) : feel('surprised', k, 1.1) };
      }
      case 'crash': case 'crashHard': {
        const k = clamp((type === 'crashHard' ? 0.55 : 0.35) + d.speed / 30);
        fear(0.18 + k * 0.15); m.fun = clamp(m.fun - 0.2);
        // a second crash in a row: enough is enough
        const cross = m.fear > 0.75;
        return { driver: feel(d.what === 'wall' ? 'surprised' : 'angry', k, 1.5), rider: feel(cross ? 'angry' : 'scared', k, cross ? 2.4 : 1.9) };
      }
      case 'scrape':
        fear(0.03);
        c?.lookAt('rider', d.side * 0.9, 0, 0.6);
        return { driver: feel('surprised', 0.35, 0.6), rider: feel('surprised', 0.5, 0.8) };
      case 'nearMiss':
        fear(0.04); fun(0.05);
        c?.lookAt('rider', d.side * 1.0, 0, 0.7);
        return { driver: feel('happy', 0.6, 0.9), rider: d.combo >= 3 && brave ? feel('excited', 0.8, 1.2) : feel('surprised', 0.8, 0.9) };
      case 'drift':
        fun(0.05);
        return { driver: feel('happy', 0.7, 1.2), rider: brave ? feel('excited', 0.55, 1.2) : feel('scared', 0.7, 1.4) };
      case 'driftEnd':
        if (d.seconds < 0.9) return { driver: null, rider: null };
        fun(0.05);
        return { driver: feel('happy', 0.8, 1), rider: brave ? feel('excited', 0.8, 1.2) : feel('relieved', 0.6, 1.2) };
      case 'boost':
        fun(0.06);
        return { driver: feel('excited', 0.55, 1), rider: feel(brave ? 'surprised' : 'scared', 0.75, 1.1) };
      case 'brake': return { driver: null, rider: feel('surprised', 0.6, 0.8) };
      case 'oncoming':
        fear(0.12);
        return { driver: feel('surprised', 0.6, 1), rider: feel('scared', 0.8, 1.6) };
      case 'offRoad': return { driver: null, rider: feel('surprised', 0.6, 1.2) };
      case 'shortcut': fun(0.1); c?.gesture('rider', 'agree'); return { driver: feel('happy', 0.9, 1.4), rider: feel('happy', 0.8, 1.5) };
      case 'wrongWay': c?.gesture('rider', 'headShake'); return { driver: feel('surprised', 0.5, 1), rider: feel('angry', 0.6, 2.2) };
      case 'wrongTurn': c?.gesture('rider', 'headShake'); return { driver: feel('surprised', 0.4, 0.9), rider: feel('surprised', 0.6, 1.4) };
      case 'almostThere': c?.gesture('driver', 'agree'); return { driver: null, rider: feel('happy', 0.5, 1.4) };
      case 'personNear': c?.lookAt('driver', d.side * 0.6, 0, 0.7); return { driver: null, rider: null };
      case 'lightNear': return { driver: null, rider: null };
      case 'dodge':
        fear(0.05);
        c?.lookAt('driver', d.side * 0.8, 0, 0.6); c?.lookAt('rider', d.side * 1.0, 0, 0.9);
        return { driver: feel('surprised', 0.7, 0.8), rider: feel('surprised', 0.9, 1) };
      case 'stuck': return { driver: feel('surprised', 0.5, 1), rider: feel('surprised', 0.4, 1) };
      case 'pickup': m.fear = 0.25; m.fun = 0.2; c?.lookAt('driver', -0.9, 0, 1.2); return { driver: feel('happy', 0.9, 2), rider: feel('happy', 0.9, 2.2) };
      case 'destination': c?.chat('rider', d.seconds); c?.gesture('driver', 'agree'); return { driver: feel('happy', 0.6, 1.4), rider: feel('happy', 0.5, d.seconds) };
      case 'answer':
        if (d.ok) { c?.gesture('driver', 'agree'); c?.gesture('rider', 'agree'); }
        return d.ok ? { driver: feel('happy', 1, 1.6), rider: feel('happy', 0.8, 1.6) } : { driver: feel('surprised', 0.5, 1), rider: feel('surprised', 0.4, 1) };
      case 'redStop': return { driver: feel('surprised', 0.35, 0.7), rider: null };
      case 'timeLow': return { driver: feel('scared', 0.4, 1.4), rider: feel('angry', d.last ? 0.7 : 0.45, 2) };
      case 'arriveFast': return { driver: feel('excited', 1, 2), rider: feel('excited', 1, 2.4) };
      case 'arriveOk': return { driver: feel('happy', 0.9, 1.8), rider: feel('happy', 1, 2.2) };
      case 'arriveLate': return { driver: feel('relieved', 0.8, 1.8), rider: feel('relieved', 0.9, 2.2) };
      case 'tooLate': return { driver: feel('surprised', 0.7, 1.6), rider: feel('angry', 1, 2.4) };
      case 'tip': return { driver: feel('excited', 0.8, 1.4), rider: null };
      case 'noTip': return { driver: feel('surprised', 0.4, 1), rider: null };
      case 'relief': return { driver: feel('relieved', 0.6, 1.4), rider: feel('relieved', 0.5 + d.fear * 0.5, 2.2) };
      case 'horn': return { driver: feel('angry', 0.35, 0.6), rider: null };
      default: return { driver: null, rider: null }; // (said, but nobody pulls a face)
    }
  }

  /** Once a frame while the ride goes on. */
  update(dt: number): void {
    this.mood.fear = Math.max(0, this.mood.fear - dt * 0.02);
    this.mood.fun = Math.max(0, this.mood.fun - dt * 0.012);
    // some quiet after a fright: they breathe out
    if (this.scare > 0) {
      this.calm += dt;
      if (this.calm > 2.6) { const fear = this.scare; this.scare = 0; this.calm = 0; if (fear > 0.55 && (this.riding || (this.cast?.riderCount ?? 0) > 0)) this.events.emit('relief', { fear }); }
    }
  }
}
