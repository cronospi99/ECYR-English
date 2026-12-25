/**
 * Taxi Rush — everything that happens on a ride, said once (ECYR, Dec 2026).
 *
 * The game (mode.ts, watch.ts) only says WHAT happened and with what numbers. Whoever cares
 * listens: the faces and bodies of the people in the cab (reactions.ts) and, on top of that, the
 * recorded voices. Nothing here knows about sound, screens or three.js.
 *
 *   events.on('crash', (e) => ...)          one kind: `e.data` is typed
 *   events.on('*', (e) => ...)              all of them: `e.type`, `e.data`
 *   voiceFor(e.type)                        the kind of recorded line that fits (voiceLines.ts), or null
 *   soundFor(e.type)                        the wordless reaction that fits (`<persona>-nv-<sound>`), or null
 *
 * The names of the 27 kinds of recorded line are all here with the same name and the same meaning,
 * so a line is found by the event itself; the rest have no line of their own (`VOICE` says which
 * one to borrow, if any). Each kind has its own quiet time (`COOL`): `emit` returns false when it
 * came too soon and nobody was told. The game emits at the moment something happens, never once a
 * frame, and the event object is reused: copy what you need to keep.
 *
 * For somebody who also needs to know how the passenger is taking it, `reactions.on('*', …)` tells
 * the same events with the feelings each person was given and the mood after them.
 */
import type { VoiceEvent } from './voiceLines';

/** Which side of the cab: +1 left, -1 right. */
export type Side = 1 | -1;
type Nothing = Record<string, never>;

export interface TaxiEventMap {
  /* ---- the ride ---- */
  /** Slipped past a car without touching it (m/s; how many in a row). */
  nearMiss: { side: Side; speed: number; combo: number };
  /** A light knock: a wall, another car. `speed` is how hard (m/s into it). */
  crash: { what: 'wall' | 'car' | 'tram'; speed: number };
  /** A hard one (a car or a wall at full tilt, the tram). */
  crashHard: { what: 'wall' | 'car' | 'tram'; speed: number };
  /** Only brushed along a wall. */
  scrape: { side: Side; speed: number };
  /** A slide begins; and ends: how long it was, and the push it gave (0 = none). */
  drift: { side: Side; speed: number };
  driftEnd: { seconds: number; push: number };
  /** The cab leaves the ground (a ramp, or the top of a hill)... */
  jump: { speed: number; vy: number; ramp: boolean };
  /** ...has been up for a good while (still in the air)... */
  bigAir: { seconds: number; height: number };
  /** ...and touches down: strength 0..1.5, seconds in the air, the most metres above the street. */
  land: { strength: number; air: number; height: number };
  /** The turbo is lit, a Crazy Dash, or the push out of a slide. */
  boost: { kind: 'turbo' | 'dash' | 'drift'; speed: number };
  /** Braking hard from speed. */
  brake: { speed: number };
  /** Down the wrong side of the road for this long, with traffic coming. */
  oncoming: { seconds: number };
  /** On the pavement or the sand for this long. */
  offRoad: { seconds: number; where: 'pavement' | 'beach' };
  /** A red question light coming up (once per light); reached: the question opens; a wrong answer and through it goes. */
  lightNear: { metres: number };
  redStop: Nothing;
  redLight: { speed: number };
  /** Somebody on foot near the cab's path; they had to jump. */
  personNear: { metres: number; side: Side };
  dodge: { side: Side };
  /** Wedged somewhere, and being steered back onto the street. */
  stuck: Nothing;
  horn: Nothing;

  /* ---- the way ---- */
  /** Driving away from where they are going for a good while (metres left now). */
  wrongWay: { metres: number };
  /** At a corner: not the way the arrow said, and it costs; or just the way it said. */
  wrongTurn: { asked: 'left' | 'right' | 'straight'; metres: number };
  rightTurn: { side: Side };
  /** Got there by less road than there is (across a square, over the sand). */
  shortcut: { saved: number };
  /** Nearly there (metres of road left, seconds left on the fare). */
  almostThere: { metres: number; left: number; place: string };

  /* ---- the fare ---- */
  /** Coming up to somebody who is hailing the cab (once each). */
  greeting: { metres: number };
  pickup: { count: number };
  /** They said where they are going (seconds the line takes to say). */
  destination: { place: string; seconds: number };
  /** ...and off the cab goes. */
  setOff: { place: string; seconds: number };
  /** A question answered (the destination or a red light). */
  answer: { ok: boolean; what: 'place' | 'light' };
  /** The fare clock is getting short: twice, `last` the second time. */
  timeLow: { left: number; last: boolean };
  arriveFast: { fare: number; tip: number; left: number };
  arriveOk: { fare: number; tip: number; left: number };
  arriveLate: { fare: number; tip: number; left: number };
  /** The fare clock ran out: the passenger gets out where they are. */
  tooLate: Nothing;
  /** A tip worth a thank-you, or hardly any. */
  tip: { tip: number };
  noTip: { tip: number };
  /** They walk off to the door. */
  goodbye: { happy: boolean };
  /** Nothing has happened for a while with somebody aboard: room for small talk. */
  idleChat: { quiet: number };

  /* ---- the score, and how they feel ---- */
  comboUp: { label: string; count: number };
  comboLost: { count: number; why: 'crash' | 'time' };
  /** The scare is over (reactions.ts says so). */
  relief: { fear: number };
}
export type TaxiEventType = keyof TaxiEventMap;
export interface TaxiEvent<T extends TaxiEventType = TaxiEventType> { type: T; data: TaxiEventMap[T]; /** Seconds of driving since the shift began. */ time: number }
type Listener<T extends TaxiEventType> = (e: TaxiEvent<T>) => void;

/** Every kind of recorded line is an event of the same name (this line does not compile otherwise). */
export type VoicedEvent = VoiceEvent extends TaxiEventType ? VoiceEvent : never;
const _everyLineHasItsEvent: VoicedEvent extends never ? false : true = true;
void _everyLineHasItsEvent;

const OWN: Record<VoicedEvent, true> = {
  greeting: true, pickup: true, setOff: true, boost: true, drift: true, jump: true, land: true, bigAir: true, nearMiss: true, crash: true, crashHard: true, wrongWay: true, wrongTurn: true, rightTurn: true,
  redLight: true, offRoad: true, dodge: true, timeLow: true, stuck: true, arriveFast: true, arriveOk: true, arriveLate: true, tip: true, noTip: true, comboUp: true, goodbye: true, idleChat: true,
};
/** Events without a line of their own that can borrow one. */
const VOICE: Partial<Record<TaxiEventType, VoiceEvent>> = { oncoming: 'wrongWay', tooLate: 'arriveLate', shortcut: 'rightTurn' };
/** ...and the wordless reaction (5 a person: scream, woohoo, laugh, gasp, sigh) that fits, alone or before the line. */
export type VoiceSound = 'scream' | 'woohoo' | 'laugh' | 'gasp' | 'sigh';
const SOUND: Partial<Record<TaxiEventType, VoiceSound>> = {
  crashHard: 'scream', bigAir: 'scream', jump: 'woohoo', driftEnd: 'woohoo', shortcut: 'woohoo', comboUp: 'laugh', land: 'laugh',
  brake: 'gasp', scrape: 'gasp', personNear: 'gasp', nearMiss: 'gasp', oncoming: 'gasp', relief: 'sigh', comboLost: 'sigh', stuck: 'sigh', tooLate: 'sigh',
};
/** The kind of recorded line (voiceLines.ts) for an event; null when there is none. */
export const voiceFor = (type: TaxiEventType): VoiceEvent | null => (type in OWN ? (type as VoiceEvent) : VOICE[type] ?? null);
export const soundFor = (type: TaxiEventType): VoiceSound | null => SOUND[type] ?? null;

/** Seconds before the same kind of event counts again. */
const COOL: Partial<Record<TaxiEventType, number>> = {
  nearMiss: 0.7, dodge: 1.2, personNear: 4, drift: 1.2, brake: 2.5, boost: 2.5, wrongWay: 4, wrongTurn: 4, rightTurn: 2, oncoming: 8, offRoad: 8, shortcut: 12,
  crash: 0.35, crashHard: 0.35, scrape: 1.5, horn: 0.5, jump: 0.3, land: 0.3, lightNear: 3, greeting: 6, stuck: 3, comboLost: 1,
};

export class TaxiEvents {
  /** Seconds of driving since the shift began (it stands still while a card is open). */
  time = 0;
  /** When something last happened that one would talk about (idleChat waits for a lull). */
  lastAt = 0;
  private readonly last: Partial<Record<TaxiEventType, number>> = {};
  private readonly ears = new Map<TaxiEventType | '*', Listener<TaxiEventType>[]>();
  private readonly now: TaxiEvent = { type: 'horn', data: {}, time: 0 };

  /** Listen to one kind of event, or to all ('*'). Returns how to stop. */
  on<T extends TaxiEventType>(type: T | '*', fn: Listener<T>): () => void {
    let list = this.ears.get(type);
    if (!list) this.ears.set(type, (list = []));
    list.push(fn as Listener<TaxiEventType>);
    return () => { const i = list!.indexOf(fn as Listener<TaxiEventType>); if (i >= 0) list!.splice(i, 1); };
  }

  /** Something happened. False when it came too soon after the last one of its kind. */
  emit<T extends TaxiEventType>(type: T, data: TaxiEventMap[T]): boolean {
    if (this.time - (this.last[type] ?? -99) < (COOL[type] ?? 0)) return false;
    this.last[type] = this.time;
    if (type !== 'rightTurn' && type !== 'lightNear' && type !== 'personNear') this.lastAt = this.time;
    this.tell(type, type, data); this.tell('*', type, data);
    return true;
  }

  private tell<T extends TaxiEventType>(key: T | '*', type: T, data: TaxiEventMap[T]): void {
    const list = this.ears.get(key);
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      // (set again for each: a listener may emit something of its own)
      const e = this.now; e.type = type; e.data = data; e.time = this.time;
      try { list[i](e); } catch (err) { console.error(err); }
    }
  }

  /** Could this kind be told right now? (Before working out what goes with it.) */
  ready(type: TaxiEventType): boolean { return this.time - (this.last[type] ?? -99) >= (COOL[type] ?? 0); }

  /** A new shift: nobody remembers the last one (the listeners stay). */
  reset(): void { this.time = 0; this.lastAt = 0; for (const k in this.last) delete this.last[k as TaxiEventType]; }
}
