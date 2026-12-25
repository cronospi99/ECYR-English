/**
 * Taxi Rush — who says what, and when (ECYR, Dec 2026).
 *
 * It listens to the ride with feelings (reactions.on('*')) and runs ONE mouth for everybody: the
 * driver, the passenger and the phone's own voice (the clue, the GPS) share it, so nobody ever
 * talks over anybody. It only decides; the `Stage` makes the sound, shows the words and moves the
 * face (mode.ts). No sound, no screen and no Math.random here: test-taxi-voices.mjs runs hours of
 * it in Node, and the game's own dice are never touched.
 *
 * What makes it sound like people:
 *   - they take a moment to react (REACT); a knock cuts a chat short, a chat never cuts anything
 *   - most things are met with silence, a gasp or a laugh; a sentence is worth something (BUDGET)
 *   - each subject rests after it has been talked about (REST), whoever did
 *   - no line comes back until all of its kind have been said, nor the same one within a minute
 *   - the line fits how the passenger feels (reactions.ts); sometimes the other one answers
 */
import { VOICE_COOLDOWN_GROUP, VOICE_LINES, type VoiceEmotion, type VoiceEvent, type VoiceLine, type VoicePersona } from './voiceLines';
import { VOICE_ES } from './voiceEs';
import { soundFor, voiceFor, type TaxiEventType, type VoiceSound } from './events';
import type { Reaction, Who } from './reactions';

export type RiderVoice = Exclude<VoicePersona, 'driver'>;
/** The two in the cab, and the GPS. */
export type Speaker = Who | 'phone';

/** Something being said. */
export interface Take {
  /** The recording (`drv-crash-1`, `eager-nv-laugh`), or '' when it is the phone's own voice reading. */
  id: string;
  who: Speaker;
  persona: VoicePersona;
  event: TaxiEventType | null;
  /** The words, exactly as they sound, and what they mean ('' for a gasp or a laugh). */
  text: string;
  es: string;
  sound: VoiceSound | null;
  emotion: VoiceEmotion;
  intensity: number;
  /** 0 small talk … 5 a bad crash. */
  rank: number;
  seconds: number;
  /** The words are already on a card: no subtitle. */
  card?: boolean;
}

/** Whoever makes it heard and seen. */
export interface Stage {
  /** Seconds a recording lasts; 0 when there is none (then its words stay as long as it takes to read them). */
  length(id: string): number;
  play(t: Take): void;
  /** Stop it now, fading over this many seconds. */
  cut(t: Take, fade: number): void;
  /** It has finished by itself. */
  over(t: Take): void;
  /** The phone's own voice is still reading. */
  reading(): boolean;
}

interface Rule {
  rank: number;
  /** How often somebody says a line; and, when nobody does, how often there is a wordless sound. */
  say: number; sound: number;
  /** How often it is the passenger who speaks first; and how often the other one answers. */
  rider: number; reply: number;
  /** Seconds it is still worth saying if the mouth is taken. */
  wait: number;
}
const rule = (rank: number, say: number, sound: number, rider: number, reply: number, wait: number): Rule => ({ rank, say, sound, rider, reply, wait });

export const RULES: Partial<Record<TaxiEventType, Rule>> = {
  crashHard: rule(5, 1, 1, 0.65, 0.4, 0.8),
  crash: rule(4, 0.62, 0.7, 0.62, 0.25, 0.7),
  dodge: rule(4, 0.7, 0.7, 0.5, 0.15, 0.6),
  oncoming: rule(3, 0.5, 1, 0.75, 0, 0.8),
  nearMiss: rule(3, 0.28, 0.45, 0.6, 0.12, 0.4),
  jump: rule(3, 0.6, 0.75, 0.6, 0.2, 0.35),
  bigAir: rule(3, 0.6, 0.8, 0.65, 0.15, 0.4),
  land: rule(2, 0.3, 0.3, 0.6, 0.12, 0.9),
  boost: rule(2, 0.3, 0.2, 0.55, 0.15, 0.7),
  drift: rule(2, 0.4, 0, 0.55, 0.2, 0.7),
  driftEnd: rule(2, 0, 0.3, 0.6, 0, 0.6),
  shortcut: rule(2, 0.6, 0.4, 0.8, 0.2, 1),
  comboUp: rule(2, 0.18, 0.12, 0.55, 0.1, 1),
  comboLost: rule(1, 0, 0.35, 0.5, 0, 0.6),
  wrongWay: rule(3, 0.9, 0, 0.7, 0.45, 1.6),
  wrongTurn: rule(2, 0.75, 0, 0.6, 0.3, 1.6),
  rightTurn: rule(1, 0.1, 0, 0.6, 0, 0.6),
  redLight: rule(3, 0.9, 0, 0.7, 0.3, 1.4),
  offRoad: rule(2, 0.7, 0.3, 0.7, 0.2, 1.2),
  stuck: rule(2, 0.6, 0.4, 0.6, 0.25, 1.6),
  timeLow: rule(3, 0.95, 0, 0.6, 0.35, 2.4),
  scrape: rule(2, 0, 0.35, 0.8, 0, 0.3),
  brake: rule(2, 0, 0.35, 0.85, 0, 0.3),
  personNear: rule(2, 0, 0.3, 0.7, 0, 0.3),
  relief: rule(1, 0, 0.55, 0.85, 0, 1),
  greeting: rule(1, 0.55, 0, 0.7, 0.35, 1.2),
  pickup: rule(3, 0.75, 0, 0.6, 0, 0.8),
  setOff: rule(1, 0.35, 0, 0.5, 0.2, 1.2),
  arriveFast: rule(3, 1, 0, 0.7, 0.3, 2.2),
  arriveOk: rule(3, 0.95, 0, 0.7, 0.15, 2.2),
  arriveLate: rule(3, 0.95, 0, 0.6, 0.25, 2.2),
  tooLate: rule(3, 0.9, 1, 0.7, 0.2, 2.2),
  tip: rule(2, 0.8, 0, 1, 0.6, 3.5),
  noTip: rule(2, 0.8, 0, 1, 0.5, 3.5),
  goodbye: rule(1, 0.4, 0, 1, 0.35, 3),
  idleChat: rule(0, 0.75, 0, 0.5, 0.5, 0.5),
};

/** Seconds a subject rests after somebody has talked about it. */
export const REST: Record<string, number> = {
  boarding: 2, speed: 16, air: 8, closeCall: 11, impact: 6, route: 9, road: 10, clock: 8, arrival: 0, money: 0, combo: 26, farewell: 0, chat: 26,
};
/** The same words again: never sooner than this (s). */
export const AGAIN = 70;
/** How long it takes to react (s): a start is quicker than a remark. */
export const REACT = { start: [0.15, 0.24], remark: [0.2, 0.35], answer: [0.22, 0.5] } as const;
/** Silence after somebody has spoken before a remark of this rank or less (s); above it, only `breath`. */
export const HUSH = { rank: 2, seconds: 3.4, middle: 1.2, breath: 0.12 } as const;
/**
 * Sentences a minute one can listen to without tiring of it, in a quiet drive and in a wild one (`wild`
 * things happening a minute, over the last `memory` seconds); how many can come together. Scares and
 * what the ride needs may run into debt.
 */
export const BUDGET = { calm: 3.4, lively: 8.6, wild: 100, memory: 22, burst: 2.4, debt: -1.2 } as const;
/** Between two gasps or laughs (s), and before the same one again. */
export const SOUND_REST = 4, SOUND_AGAIN = 14;
/** Some people talk more than others. */
const TALK: Record<RiderVoice, number> = { eager: 1.15, grandpa: 1.1, tourist: 1.05, elegant: 0.92, business: 0.85 };
/** They have just got out, or have not got in yet: it is still their voice. */
const AFTER: ReadonlySet<TaxiEventType> = new Set(['greeting', 'pickup', 'arriveFast', 'arriveOk', 'arriveLate', 'tooLate', 'tip', 'noTip', 'goodbye']);
/** Things that are part of the service: said with little or no money left in the budget. */
const SERVICE: ReadonlySet<TaxiEventType> = new Set(['pickup', 'arriveFast', 'arriveOk', 'arriveLate', 'tooLate', 'tip', 'noTip', 'wrongWay', 'redLight', 'timeLow']);

const BOOK = new Map<string, VoiceLine[]>();
for (const l of VOICE_LINES) { const k = l.persona + '|' + l.event; const b = BOOK.get(k); if (b) b.push(l); else BOOK.set(k, [l]); }

/** Feelings that could be told with the same words. */
const KIN: Record<VoiceEmotion, readonly VoiceEmotion[]> = {
  neutral: ['happy'], happy: ['excited', 'relieved'], excited: ['happy', 'surprised'], surprised: ['scared', 'excited'], scared: ['surprised', 'angry'], angry: ['scared', 'neutral'], relieved: ['happy', 'neutral'],
};
const CALM = { emotion: 'neutral' as VoiceEmotion, intensity: 0.5, seconds: 0 };

/** Which body speaks with which voice: the sex and the age of the recording and of the figure agree. */
const BODY_VOICE: Record<string, RiderVoice> = {
  'female-adult-01': 'tourist', 'female-adult-03': 'tourist', 'female-adult-08': 'tourist', 'female-adult-11': 'tourist',
  'female-adult-05': 'elegant', 'female-adult-14': 'elegant', 'medical-female-01': 'elegant', 'chef-female-01': 'elegant', 'business-female-01': 'elegant',
  'male-adult-03': 'grandpa', 'gardener-male-01': 'grandpa',
  'male-adult-01': 'eager', 'male-adult-06': 'eager', 'male-adult-09': 'eager', 'male-adult-12': 'eager', 'male-adult-18': 'eager', 'fire-male-01': 'eager', 'construction-male-01': 'eager',
  'male-adult-15': 'business', 'medical-male-01': 'business', 'police-male-01': 'business', 'business-male-02': 'business', 'pilot-male-01': 'business',
};
export const voiceOfBody = (body: string | undefined): RiderVoice => BODY_VOICE[body ?? ''] ?? (/female/.test(body ?? '') ? 'tourist' : 'eager');

/** Seconds to read a subtitle. */
export const readTime = (text: string): number => 0.9 + text.length / 17;

interface Plan { take: Take; at: number; until: number }

export class VoiceDirector {
  /** Seconds on the clock of whoever plays the sound. */
  now = 0;
  /** What is being said. */
  current: Take | null = null;
  /** How long the current one is expected to last from its start, and when it began. */
  private ends = 0;
  private began = 0;
  private next: Plan | null = null;
  private answer: Plan | null = null;
  private later: Plan | null = null;
  /** The voice of the passenger in the cab (or the one just out of it, or hailing). */
  rider: RiderVoice = 'tourist';
  /** Nobody hears it (muted): only words, no gasps. */
  silent = false;
  /** Sentences and sounds since the last reset, for the tests. */
  readonly said: Record<string, number> = {};
  spoken = 0;
  sounds = 0;

  private quietFrom = -99;
  private budget: number = BUDGET.burst;
  /** Things happening a minute, lately. */
  private heat = 0;
  private readonly rests = new Map<string, number>();
  private readonly bag = new Map<string, Set<string>>();
  private readonly lastSaid = new Map<string, number>();
  private lastSound = -99;
  private seed: number;

  constructor(private readonly stage: Stage, seed = Date.now()) {
    // (stirred: with a small seed the first throws of this generator are all low)
    this.seed = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) | 1;
    for (let i = 0; i < 12; i++) this.dice();
  }

  private dice(): number { let s = this.seed; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.seed = s; return (s >>> 0) / 4294967296; }
  private between(r: readonly [number, number]): number { return r[0] + (r[1] - r[0]) * this.dice(); }

  /** Is the mouth taken (or about to be)? */
  get busy(): boolean { return !!this.current || !!this.next || !!this.answer || !!this.later; }

  reset(): void {
    this.hush(0.05);
    this.budget = BUDGET.burst; this.heat = 0; this.quietFrom = -99; this.lastSound = -99; this.spoken = 0; this.sounds = 0;
    this.rests.clear(); this.lastSaid.clear(); // (the shuffled lines stay as they were: a new shift does not begin with the same ones)
    for (const k in this.said) delete this.said[k];
  }

  /** Everybody quiet, now. */
  hush(fade = 0.12): void {
    this.next = null; this.answer = null; this.later = null;
    const t = this.current;
    if (t) { this.current = null; this.quietFrom = this.now; this.stage.cut(t, fade); }
  }

  /**
   * Words the phone reads by itself (the passenger's clue, the way): they wait for their turn like
   * everybody else, and are dropped if it does not come within `wait` seconds.
   */
  read(text: string, es: string, who: Speaker, rank: number, wait: number): void {
    const take: Take = { id: '', who, persona: who === 'rider' ? this.rider : 'driver', event: null, text, es, sound: null, emotion: 'neutral', intensity: 1, rank, seconds: readTime(text) };
    if (this.next && this.next.take.rank > rank) return;
    this.answer = null; this.later = null;
    this.next = { take, at: this.now + 0.1, until: this.now + wait };
  }

  /** What the passenger says in the card that is open: read once they have finished saying hello. */
  after(text: string, wait: number): void {
    this.answer = null;
    this.later = { take: { id: '', who: 'rider', persona: this.rider, event: null, text, es: '', sound: null, emotion: 'neutral', intensity: 1, rank: 3, seconds: readTime(text), card: true }, at: this.now + 0.45, until: this.now + wait };
  }

  /** Something has happened. */
  hear(r: Reaction): void {
    const R = RULES[r.type];
    if (!R) return;
    this.heat += 60 / BUDGET.memory;
    const riding = r.aboard || AFTER.has(r.type);
    // whatever was about to be said about something lesser can wait for ever
    if (R.rank >= 4) { this.answer = null; if (this.next && this.next.take.rank < R.rank) this.next = null; this.startle(R.rank); }
    if (this.next && this.next.take.rank > R.rank) return;
    if (this.current && this.current.rank >= R.rank && R.wait < 0.8) return; // (it will be old news by then)
    const take = this.words(r, R, riding) ?? this.gasp(r, R, riding);
    if (!take) return;
    const fast = R.rank >= 3 && !SERVICE.has(r.type);
    const at = this.now + this.between(fast ? REACT.start : REACT.remark);
    this.answer = null;
    this.next = { take, at, until: at + R.wait };
    this.replyRule = R;
    this.replyTo = r.type; this.riding = riding;
    this.replyFear = r.mood.fear;
    this.other = (take.who === 'driver' ? r.rider : r.driver)?.emotion ?? 'neutral';
  }
  private replyRule: Rule | null = null;
  private replyTo: TaxiEventType = 'horn';
  private replyFear = 0;
  private riding = false;
  private other: VoiceEmotion = 'neutral';

  /** A knock takes the words out of anybody's mouth. */
  private startle(rank: number): void {
    const c = this.current;
    if (c && c.rank < rank) { this.current = null; this.stage.cut(c, 0.09); this.quietFrom = this.now; }
  }

  /** A sentence for it, or null: not everything is worth one. */
  private words(r: Reaction, R: Rule, riding: boolean): Take | null {
    const event = voiceFor(r.type);
    if (!event) return null;
    const service = SERVICE.has(r.type), scare = R.rank >= 4;
    // on their own, drivers do not talk to themselves much; a frightened or a delighted passenger talks more
    const mood = riding ? TALK[this.rider] * (1 + Math.max(r.mood.fear, r.mood.fun) * 0.25) : 0.4;
    if (this.dice() > R.say * (service || scare ? Math.max(0.9, mood) : mood) * (r.type === 'comboUp' && (r.data as { count: number }).count < 4 ? 0 : 1)) return null;
    if (r.type === 'idleChat' && r.mood.fear > 0.55) return null; // (still recovering)
    if ((this.rests.get(VOICE_COOLDOWN_GROUP[event]) ?? -99) > this.now) return null;
    if (this.budget < (scare || service ? BUDGET.debt + 1 : 1)) return null;
    if (R.rank <= HUSH.rank && !service && this.now - this.quietFrom < HUSH.seconds && !AFTER.has(r.type)) return null;
    if (R.rank === 3 && !service && this.now - this.quietFrom < HUSH.middle) return null;
    let who: Who = riding && this.dice() < R.rider ? 'rider' : 'driver';
    let line = this.line(who, event, r);
    if (!line && riding && r.type !== 'tip' && r.type !== 'noTip') { who = who === 'driver' ? 'rider' : 'driver'; line = this.line(who, event, r); }
    return line ? this.take(line, who, r.type, R.rank) : null;
  }

  private take(l: VoiceLine, who: Who, event: TaxiEventType, rank: number): Take {
    return { id: l.id, who, persona: l.persona, event, text: l.text, es: VOICE_ES[l.id] ?? '', sound: null, emotion: l.emotion, intensity: l.intensity, rank, seconds: 0 };
  }

  /** The line of this person that suits how they feel, among those not said yet. */
  private line(who: Who, event: VoiceEvent, r: Reaction | null, emotion: VoiceEmotion = 'neutral'): VoiceLine | null {
    const persona = who === 'driver' ? 'driver' : this.rider, key = persona + '|' + event, all = BOOK.get(key);
    if (!all) return null;
    // "my map says to go the other way" is no answer to a lorry coming at you
    if (r?.type === 'oncoming' && persona === 'tourist') return null;
    const feel = (r ? (who === 'driver' ? r.driver : r.rider) : null) ?? (r ? CALM : { ...CALM, emotion });
    let used = this.bag.get(key);
    if (!used) this.bag.set(key, (used = new Set()));
    if (used.size >= all.length) used.clear();
    let best: VoiceLine | null = null, score = -1;
    for (const l of all) {
      if (used.has(l.id) || this.now - (this.lastSaid.get(l.id) ?? -999) < AGAIN) continue;
      const s = (l.emotion === feel.emotion ? 1.6 : KIN[feel.emotion].includes(l.emotion) ? 0.8 : 0) - Math.abs(l.intensity / 3 - feel.intensity) * 0.6 + this.dice() * 1.1 + 1;
      if (s > score) { score = s; best = l; }
    }
    return best;
  }

  /** A gasp, a laugh, a scream: what most things get. */
  private gasp(r: Reaction, R: Rule, riding: boolean): Take | null {
    if (this.silent || this.now - this.lastSound < SOUND_REST) return null;
    const least = this.current ? 0 : HUSH.breath;
    if (this.now - this.quietFrom < least || this.dice() > R.sound * (riding ? 1 : 0.4)) return null;
    let who: Who = riding && this.dice() < R.rider ? 'rider' : 'driver';
    if (r.type === 'brake' || r.type === 'scrape' || r.type === 'relief') { if (!riding) return null; who = 'rider'; }
    const feel = (who === 'driver' ? r.driver : r.rider) ?? CALM;
    const sound = this.noise(r.type, feel.emotion, who);
    if (!sound) return null;
    const persona = who === 'driver' ? 'driver' : this.rider, id = `${persona}-nv-${sound}`;
    if (this.now - (this.lastSaid.get(id) ?? -99) < SOUND_AGAIN) return null;
    return { id, who, persona, event: r.type, text: '', es: '', sound, emotion: feel.emotion, intensity: Math.max(1, Math.round(feel.intensity * 3)), rank: Math.min(R.rank, 3), seconds: 0 };
  }

  /** The same jump makes one shout for joy and another scream. */
  private noise(type: TaxiEventType, e: VoiceEmotion, who: Who): VoiceSound | null {
    const s = soundFor(type);
    if (type === 'crash') return who === 'driver' ? 'gasp' : e === 'angry' ? 'sigh' : 'gasp';
    if (type === 'crashHard') return who === 'driver' ? 'gasp' : 'scream';
    if (type === 'dodge') return 'gasp';
    if (type === 'jump' || type === 'bigAir') return e === 'scared' ? 'scream' : 'woohoo';
    if (type === 'boost') return e === 'excited' ? 'woohoo' : 'gasp';
    if (type === 'land') return e === 'excited' || e === 'happy' ? 'laugh' : 'sigh';
    if (type === 'nearMiss') return e === 'excited' || e === 'happy' ? 'laugh' : 'gasp';
    if (type === 'driftEnd') return e === 'relieved' ? 'sigh' : 'woohoo';
    return s;
  }

  /** The other one has something to say about it (or just laughs). */
  private planAnswer(t: Take): void {
    const R = this.replyRule, type = this.replyTo;
    this.replyRule = null;
    if (!R || !t.text || !this.riding || t.event !== type || this.dice() > R.reply || this.budget < BUDGET.debt + 0.6) return;
    const who: Who = t.who === 'driver' ? 'rider' : 'driver', event = voiceFor(type);
    const happy = this.other === 'happy' || this.other === 'excited';
    let take: Take | null = null;
    if (event && (this.dice() < 0.62 || !happy)) { const l = this.line(who, event, null, this.other); if (l) take = this.take(l, who, type, Math.max(0, R.rank - 1)); }
    if (!take && happy && this.replyFear < 0.6 && !this.silent && this.now - this.lastSound > SOUND_REST) {
      const persona = who === 'driver' ? 'driver' : this.rider, id = `${persona}-nv-laugh`;
      if (this.now - (this.lastSaid.get(id) ?? -99) > SOUND_AGAIN) take = { id, who, persona, event: type, text: '', es: '', sound: 'laugh', emotion: 'happy', intensity: 2, rank: 0, seconds: 0 };
    }
    if (take) { const at = this.now + this.between(REACT.answer); this.answer = { take, at, until: at + 0.6 }; }
  }

  /** Once a frame, with the clock of the sound. */
  update(now: number): void {
    const dt = Math.max(0, now - this.now);
    this.now = now;
    this.heat -= this.heat * Math.min(1, dt / BUDGET.memory);
    this.budget = Math.min(BUDGET.burst, this.budget + (dt * (BUDGET.calm + (BUDGET.lively - BUDGET.calm) * Math.min(1, this.heat / BUDGET.wild))) / 60);
    const c = this.current;
    if (c) {
      const t = now - this.began;
      // the phone's voice says when it has done; a recording has its length
      if (c.id === '' ? t > 0.45 && (!this.stage.reading() || t > c.seconds * 2 + 1.5) : t >= this.ends) {
        this.current = null; this.quietFrom = now;
        this.stage.over(c);
        this.planAnswer(c);
      }
    }
    const n = this.next;
    if (n && now >= n.at) {
      const cur = this.current;
      if (cur) {
        // it waits for its turn, unless it matters much more
        if (n.take.rank >= 3 && cur.rank <= 1 && cur.id !== '') { this.current = null; this.stage.cut(cur, 0.16); this.quietFrom = now; this.start(n.take); this.next = null; }
        else if (now > n.until) this.next = null;
      } else if (now > n.until + 0.4) this.next = null;
      else if (now - this.quietFrom >= HUSH.breath || n.take.rank >= 4) { this.next = null; this.start(n.take); }
    }
    const l = this.later;
    if (l && !this.next && !this.current && now >= l.at && now - this.quietFrom >= 0.25) { this.later = null; this.start(l.take); }
    else if (l && now > l.until) this.later = null;
    const a = this.answer;
    if (a && !this.next && now >= a.at && !this.current) { this.answer = null; this.start(a.take); }
    else if (a && now > a.until) this.answer = null;
  }

  private start(t: Take): void {
    const len = t.id ? this.stage.length(t.id) : 0;
    if (t.sound && !len) return; // (a gasp nobody hears is nothing)
    // (long enough to be read, too, when nobody hears it)
    t.seconds = len > 0 && !this.silent ? len : readTime(t.text);
    this.current = t; this.began = this.now; this.ends = t.seconds;
    if (t.id) {
      this.lastSaid.set(t.id, this.now);
      this.said[t.id] = (this.said[t.id] ?? 0) + 1;
      if (t.sound) { this.lastSound = this.now; this.sounds++; this.budget -= 0.15; }
      else {
        this.spoken++; this.budget -= 1;
        const ev = voiceFor(t.event!)!, g = VOICE_COOLDOWN_GROUP[ev];
        this.rests.set(g, this.now + t.seconds + (REST[g] ?? 6));
        this.bag.get(t.persona + '|' + ev)?.add(t.id);
      }
    }
    this.stage.play(t);
  }
}
