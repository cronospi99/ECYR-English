/* Copy of src/lib/soundtrack/tunes.ts, written by scripts/build-pulse.mjs: edit that file, not this one. */
/* The tune box: small original tunes for the games that are read and listened to calmly, played live with Web Audio
   (no files). One tune for each game, always the same: "fair" (a fairground organ, Find Them!), "catwalk" (soft disco,
   Wear Them!), "house" (a music box, Where Is It?) and "stroll" (a walking bass and a vibraphone, Da World).
   Each is played in three ways: `menu` whole, `think` only its bass and a few notes far away, so a sentence can be
   read, and `end` as a closing. While a voice speaks it nearly disappears.
   Effects answer at once in the key of the tune, the rest of their notes fall on the beat (pulse.ts).
   scripts/build-pulse.mjs copies this file to Da World. */
import { Curtain, Pulse, hz, rung, tune as toKey } from './pulse';

export type TuneId = 'fair' | 'catwalk' | 'house' | 'stroll';
export type Scene = 'menu' | 'think' | 'end';
export type Fx = 'go' | 'tap' | 'drop' | 'right' | 'wrong' | 'win' | 'step';
type Voice = 'organ' | 'vibes' | 'box' | 'flute' | 'piano' | 'tuba' | 'pizz' | 'funk';

interface Tune {
  bpm: number; /** how loud the whole is */ gain: number;
  /** One chord for each half bar: root (MIDI) and its notes above it. */ chords: string;
  /** Eighths; "-" rest, "." hold. */ song: string[];
  lead: Voice; back: Voice; low: Voice;
}
const TUNES: Record<TuneId, Tune> = {
  fair: {
    bpm: 112, gain: 0.62, lead: 'organ', back: 'organ', low: 'tuba',
    chords: 'G G G G C C G G D7 D7 G Em D7 D7 G G',
    song: ['D5 . B4 D5 G5 . D5 .', 'B4 . D5 . G4 . - -', 'E5 . C5 E5 G5 . E5 .', 'D5 . B4 . G4 . - -', 'A4 . C5 D5 F#5 . D5 .', 'G5 . D5 . B4 . E5 .', 'C5 E5 D5 C5 A4 . F#4 .', 'G4 . B4 D5 G5 . - -'],
  },
  catwalk: {
    bpm: 116, gain: 0.9, lead: 'flute', back: 'piano', low: 'funk',
    chords: 'Am7 Am7 D7 D7 Am7 Am7 D7 D7 F F G G Em7 Em7 Am7 Am7',
    song: ['- E5 - E5 G5 . E5 -', 'D5 . - F#5 . E5 D5 -', '- C5 - E5 A5 . G5 -', 'F#5 . - D5 . - - -', '- A4 C5 - F5 . C5 -', 'D5 . - B4 . G4 B4 -', '- B4 D5 - G5 . E5 -', 'A4 . . - - - E5 G5'],
  },
  house: {
    bpm: 96, gain: 1.3, lead: 'box', back: 'pizz', low: 'pizz',
    chords: 'F F Dm Dm Bb Bb C C F F Dm Dm Bb C F F',
    song: ['C5 . F5 . A5 . F5 .', 'D5 . F5 . A5 . - -', 'A#4 D5 F5 . D5 . A#4 .', 'C5 . E5 . G5 . - -', 'A5 . F5 . C5 . F5 .', 'A5 G5 F5 . D5 . - -', 'A#4 . D5 . E5 . G5 .', 'F5 . . . - - - -'],
  },
  stroll: {
    bpm: 104, gain: 1.15, lead: 'vibes', back: 'piano', low: 'pizz',
    chords: 'D D Bm Bm G G A7 A7 D D Bm Bm Em A7 D D',
    song: ['F#5 . - A5 . F#5 D5 .', 'F#5 . - D5 . B4 - -', 'G5 . - B5 . G5 D5 .', 'E5 . C#5 . A4 . - -', 'F#5 . - A5 . F#5 D5 .', 'B4 . D5 . F#5 . - -', 'E5 . G5 . C#5 . E5 .', 'D5 . . . - - - -'],
  },
};
const PC: Record<string, number> = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const KIND: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10] };
interface Chord { root: number; notes: number[] }
const chord = (s: string): Chord => { const m = /^([A-G][#b]?)(m7|m|7)?$/.exec(s)!, root = PC[m[1]!]!; return { root, notes: KIND[m[2] ?? '']!.map((x) => (root + x) % 12) }; };
const midi = (s: string) => { const m = /^([A-G]#?)(\d)$/.exec(s)!; return PC[m[1]!]! + 12 * (Number(m[2]) + 1); };

interface Score { t: Tune; chords: Chord[]; lead: (null | { m: number; len: number })[] }
const scores = new Map<TuneId, Score>();
function score(id: TuneId): Score {
  let s = scores.get(id); if (s) return s;
  const t = TUNES[id], cells = t.song.join(' ').split(' ');
  s = { t, chords: t.chords.split(' ').map(chord), lead: cells.map((c, i) => { if (c === '-' || c === '.') return null; let len = 1; while (cells[i + len] === '.') len++; return { m: midi(c), len }; }) };
  scores.set(id, s); return s;
}
/** The note of pitch class `pc` nearest above MIDI note `from`. */
const above = (pc: number, from: number) => from + ((((pc - from) % 12) + 12) % 12);
/** The song: eight bars, twice (the second time the tune rests and lets the chords speak). */
const LOOP = 256, EIGHT = 128;
/** How loud each way of playing is. */
const LEVEL: Record<Scene, number> = { menu: 1.5, think: 0.95, end: 1.3 };

export class TuneBox {
  readonly pulse = new Pulse(112);
  private c: AudioContext | null = null;
  private out!: GainNode; private bus!: GainNode; private sfx!: GainNode; private duck!: GainNode; private curtain!: Curtain; private room!: GainNode;
  private noise!: AudioBuffer;
  private timer: ReturnType<typeof setInterval> | null = null;
  private id: TuneId | null = null; private coming: { id: TuneId; n: number } | null = null;
  private scene: Scene = 'menu'; private from = 0; private close = -1; private talking = false;
  /** Music on (its switch); the effects have their own. */
  music = true; effects = true;
  private seed = 5;
  private dice() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  /** The sound card, awake if the browser lets it be (inside a tap). */
  context(): AudioContext | null {
    try {
      if (!this.c) {
        const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!C) return null;
        const c = this.c = new C();
        const lim = c.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 10; lim.attack.value = 0.003; lim.release.value = 0.15; lim.connect(c.destination);
        this.out = c.createGain(); this.out.connect(lim);
        this.duck = c.createGain(); this.duck.connect(this.out);
        this.curtain = new Curtain(c, this.duck);
        this.bus = c.createGain(); this.bus.gain.value = LEVEL[this.scene]; this.bus.connect(this.curtain.in);
        this.sfx = c.createGain(); this.sfx.gain.value = 0.72; this.sfx.connect(this.out);
        this.noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate);
        const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = this.dice() * 2 - 1;
        // a small room: two short echoes, one on each side
        this.room = c.createGain(); this.room.gain.value = 0.22;
        for (const [secs, side] of [[0.083, -0.7], [0.127, 0.7]] as const) {
          const e = c.createDelay(0.3), back = c.createGain(), low = c.createBiquadFilter(); e.delayTime.value = secs; back.gain.value = 0.32; low.type = 'lowpass'; low.frequency.value = 2600;
          this.room.connect(e); e.connect(low); low.connect(back); back.connect(e);
          if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = side; low.connect(p); p.connect(this.bus); } else low.connect(this.bus);
        }
      }
      if (this.c.state !== 'running') void this.c.resume().catch(() => {});
      return this.c;
    } catch { return null; }
  }

  /** This game's tune (it comes in on the next bar if another was playing), or none. */
  play(id: TuneId | null) {
    if (!id) { this.halt(); this.id = null; this.coming = null; return; }
    if (this.id === id && this.timer) { this.coming = null; return; }
    const was = this.timer && this.id;
    if (!this.music) { this.id = id; this.coming = null; return; }
    const c = this.context(); if (!c) return;
    if (was) { this.coming = { id, n: Math.ceil(this.pulse.n / 16) * 16 }; return; }
    this.id = id; this.pulse.bpm = TUNES[id].bpm; this.pulse.start(c.currentTime + 0.08); this.from = 0; this.close = -1;
    const o = this.out.gain, t = c.currentTime; o.cancelScheduledValues(t); o.setValueAtTime(1, t);
    this.timer = setInterval(() => this.pump(), 40);
  }
  private halt() {
    if (this.timer) clearInterval(this.timer); this.timer = null; this.pulse.stop();
    if (this.c && this.out) { const t = this.c.currentTime; this.duck.gain.cancelScheduledValues(t); this.duck.gain.setTargetAtTime(0, t, 0.05); this.duck.gain.setTargetAtTime(1, t + 0.5, 0.05); }
  }
  setMusic(on: boolean) { if (on === this.music) return; this.music = on; const id = this.coming?.id ?? this.id; if (!on) { this.halt(); this.id = id; this.coming = null; } else if (id) { this.id = null; this.play(id); } }
  sleep(on: boolean) { if (!this.c) return; if (on) void this.c.suspend().catch(() => {}); else if (this.timer) void this.c.resume().catch(() => {}); }

  /** What is on screen: the change is heard on the next beat. */
  setScene(s: Scene) {
    if (s === this.scene) return;
    const was = this.scene; this.scene = s; if (!this.c) return;
    const t = this.pulse.on ? this.pulse.snap(this.c.currentTime, 4) : this.c.currentTime;
    this.bus.gain.cancelScheduledValues(t); this.bus.gain.setTargetAtTime(LEVEL[s], t, s === 'end' ? 0.06 : 0.25);
    if (s === 'end' && this.pulse.on) this.close = Math.ceil(this.pulse.n / 4) * 4;
    else if (was === 'end' && s === 'menu' && this.pulse.on) this.from = Math.ceil(this.pulse.n / 16) * 16;
  }
  /** A voice is speaking: the music goes behind a curtain. */
  setTalking(on: boolean) { if (on === this.talking) return; this.talking = on; if (this.c) this.curtain.close(on, 0.32, 900); }

  /* ------------------------------------------------------------- the band -- */

  private pump() {
    const c = this.c; if (!c || c.state !== 'running' || !this.pulse.on) return;
    if (this.pulse.t < c.currentTime - 0.3) this.pulse.skip(c.currentTime + 0.05);
    while (this.pulse.t < c.currentTime + 0.14) {
      const { n, t, d } = this.pulse.take();
      if (this.coming && n >= this.coming.n) { this.id = this.coming.id; this.from = n; this.coming = null; this.pulse.tempo(TUNES[this.id].bpm); }
      if (this.id) this.step(n, t, d);
    }
  }
  private step(n: number, t: number, d: number) {
    const s = score(this.id!), g = s.t.gain;
    // the closing: the chord of five and home, one bar, then the tune goes on
    if (this.close >= 0) {
      const k = n - this.close; if (k < 0) return;
      const home = s.chords[0]!, five = (home.root + 7) % 12;
      if (k === 0 || k === 2 || k === 4) this.chordOf(k === 0 ? home.notes : [five, (five + 4) % 12, (five + 7) % 12], t, d * 2, s.t.lead, 0.1 * g);
      if (k === 6 || k === 8) this.chordOf(home.notes, t, k === 8 ? d * 12 : d * 1.6, s.t.lead, 0.12 * g);
      if (k === 0 || k === 4 || k === 8) this.note(hz(above(k === 4 ? five : home.root, 40)), t, d * 3, s.t.low, 0.34 * g);
      if (k === 8) { this.brush(t, 0.5, 0.09, 6000); this.bell(hz(above(home.root, 84)), t); }
      if (k >= 24) { this.close = -1; this.from = n; } else return;
    }
    const k = ((((n - this.from) % LOOP) + LOOP) % LOOP), i = k % EIGHT, ch = s.chords[Math.floor(i / 8)]!, beat = i % 4 === 0, second = k >= EIGHT, think = this.scene === 'think', id = this.id!;
    // the tune: whole the first time; while somebody thinks, only its first notes, now and then
    if (i % 2 === 0) {
      const l = s.lead[i / 2];
      if (l && (think ? second && Math.floor(i / 16) % 4 === 3 : !second || Math.floor(i / 16) % 4 === 3)) this.note(hz(l.m + (second && !think ? 12 : 0)), t, d * 2 * l.len * 0.95, s.t.lead, (think ? 0.09 : 0.15) * g, true);
      else if (!think && second && i % 4 === 2) this.note(rung(Math.floor((i % 16) / 4), 72, ch.notes), t, d * 1.8, s.t.lead, 0.06 * g, true);
    }
    const low = (m: number, len: number, v = 0.3) => this.note(hz(m), t, d * len, s.t.low, v * g * (think ? 0.8 : 1));
    if (id === 'fair') {
      if (i % 16 === 0) low(above(ch.root, 36), 3); if (i % 16 === 8) low(above((ch.root + 7) % 12, 36), 3);
      if (i % 8 === 4) { this.chordOf(ch.notes, t, d * 1.6, 'organ', (think ? 0.035 : 0.05) * g); this.brush(t, 0.05, think ? 0.02 : 0.05, 5000); }
      if (!think && i % 16 === 14) this.brush(t, 0.04, 0.035, 7000);
    } else if (id === 'catwalk') {
      const b = FUNK[i % 16]; if (b !== null && b !== undefined && (!think || i % 8 === 0)) low(above(ch.root, 33) + b, think ? 4 : 1.7, 0.26);
      if (i % 16 === 6 || i % 16 === 10) this.chordOf(ch.notes, t, d * (think ? 5 : 1.8), 'piano', (think ? 0.03 : 0.05) * g);
      if (beat) this.thump(t, think ? 0.16 : 0.36); if (i % 4 === 2) this.brush(t, 0.05, think ? 0.022 : 0.055, 7500); if (!think && i % 8 === 4) this.brush(t, 0.12, 0.09, 1900);
    } else if (id === 'house') {
      if (i % 8 === 0) low(above(ch.root, 41), 4); if (i % 8 === 4) this.chordOf(ch.notes, t, d * 2, 'pizz', (think ? 0.05 : 0.08) * g);
      if (!think && i % 8 === 6) this.note(rung(1, 72, ch.notes), t, d * 2, 'box', 0.04 * g, true);
      if (!think && i % 16 === 12) this.brush(t, 0.04, 0.03, 6000);
    } else {
      // a bass that walks: root, third, fifth, and a step towards the next chord
      if (beat) { const q = (i / 4) % 4, next = s.chords[(Math.floor(i / 16) * 2 + 2) % 16]!; low(q === 3 ? above(next.root, 38) + (above(next.root, 38) > 41 ? -2 : 2) : above(q === 0 ? s.chords[Math.floor(i / 16) * 2]!.root : ch.notes[q]!, 38), 3); }
      if (i % 16 === 6) this.chordOf(ch.notes, t, d * 2, 'piano', (think ? 0.03 : 0.045) * g);
      if (i % 8 === 4) this.brush(t, 0.05, think ? 0.05 : 0.11, 2600); // the snap of two fingers
    }
  }

  /* ----------------------------------------------------------- the effects -- */

  /** The notes of the tune now. */
  private now(at = 0): number[] { const id = this.id ?? 'house', s = score(id); if (!this.pulse.on || !this.c || this.close >= 0) return s.chords[0]!.notes; const n = Math.floor(this.pulse.step(this.c.currentTime + at) + 0.02) - this.from; return s.chords[Math.floor((((n % EIGHT) + EIGHT) % EIGHT) / 8)]!.notes; }
  /** `level`: the streak, or how many stars. */
  fx(kind: Fx, level = 0) {
    if (!this.effects) return; const c = this.context(); if (!c || !this.sfx) return;
    const t = c.currentTime + 0.005, id = this.id ?? 'house', v: Voice = id === 'fair' ? 'organ' : id === 'catwalk' ? 'vibes' : id === 'house' ? 'box' : 'vibes', chord = this.now();
    const run = (count: number, grid = 1) => this.pulse.run(t, count, grid);
    switch (kind) {
      case 'tap': this.note(toKey(660, chord), t, 0.12, 'pizz', 0.3, false, this.sfx); break;
      case 'step': this.note(toKey(990, chord), t, 0.18, v, 0.16, false, this.sfx); break;
      case 'drop': this.note(toKey(392, chord), t, 0.2, 'pizz', 0.5, false, this.sfx); this.brush(t, 0.05, 0.16, 900, this.sfx); break;
      case 'right': { const up = Math.min(5, Math.max(0, level - 1)); run(3).forEach((x, i) => this.note(rung(up + i, 72, chord), x, i === 2 ? 0.6 : 0.2, v, 0.26, false, this.sfx)); break; }
      case 'wrong': { const [, b] = run(2, 2); this.note(toKey(262, chord), t, 0.22, 'pizz', 0.42, false, this.sfx); this.note(toKey(196, chord), b!, 0.4, 'pizz', 0.42, false, this.sfx); break; }
      case 'go': run(5).forEach((x, i) => this.note(rung(i, 67, chord), x, i === 4 ? 0.7 : 0.18, v, 0.22, false, this.sfx)); break;
      // a star on every beat after the closing chord
      case 'win': { const at = this.pulse.on ? this.pulse.snap(t, 4) : t, d = this.pulse.d, home = score(id).chords[0]!.notes; for (let i = 0; i < Math.max(1, level); i++) this.note(rung(i, 79, home), at + d * (8 + i * 4), 0.7, v, 0.24, false, this.sfx); break; }
    }
  }

  /* ---------------------------------------------------------- the instruments -- */

  private chordOf(pcs: number[], t: number, dur: number, v: Voice, vol: number) { for (const pc of pcs) this.note(hz(above(pc, 60)), t, dur, v, vol); }
  private osc(type: OscillatorType, f: number, t: number, end: number, vol: number, to: AudioNode, det = 0) { const o = this.c!.createOscillator(), g = this.c!.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; g.gain.value = vol; o.connect(g); g.connect(to); o.start(t); o.stop(end); }
  private note(f: number, t: number, dur: number, v: Voice, vol: number, room = false, to: AudioNode = this.bus) {
    const c = this.c!, g = c.createGain(), k = g.gain; let end = t + dur + 0.03;
    k.setValueAtTime(0.0001, t);
    if (v === 'organ' || v === 'flute' || v === 'tuba') {
      const a = v === 'organ' ? 0.012 : v === 'tuba' ? 0.02 : 0.04, r = Math.min(0.06, dur * 0.4);
      k.linearRampToValueAtTime(vol, t + a); k.setValueAtTime(vol * 0.85, t + Math.max(a, dur - r)); k.linearRampToValueAtTime(0.0001, t + dur);
      if (v === 'organ') { this.osc('sine', f, t, end, 0.6, g); this.osc('sine', f * 2, t, end, 0.32, g, 3); this.osc('sine', f * 3, t, end, 0.12, g); this.osc('sine', f * 4, t, end, 0.1, g, -4); }
      else if (v === 'flute') { this.osc('sine', f, t, end, 0.8, g); this.osc('triangle', f, t, end, 0.25, g, 6); this.osc('sine', f * 2, t, end, 0.1, g); }
      else { this.osc('triangle', f, t, end, 0.9, g); this.osc('sine', f * 2, t, end, 0.3, g); }
    } else {
      const len = v === 'vibes' ? Math.max(0.9, dur) : v === 'box' ? Math.max(0.8, dur) : v === 'piano' ? Math.max(0.4, dur) : v === 'pizz' ? Math.max(0.24, Math.min(0.5, dur)) : dur; end = t + len + 0.03;
      k.linearRampToValueAtTime(vol, t + 0.004); k.exponentialRampToValueAtTime(0.0001, t + len);
      if (v === 'vibes') { this.osc('sine', f, t, end, 1, g); this.osc('sine', f * 4, t, t + 0.18, 0.14, g); }
      else if (v === 'box') { this.osc('sine', f, t, end, 0.9, g); this.osc('sine', f * 3, t, t + 0.3, 0.16, g); this.osc('sine', f * 5.4, t, t + 0.08, 0.08, g); }
      else if (v === 'piano') { this.osc('sine', f, t, end, 0.8, g); this.osc('triangle', f, t, end, 0.35, g, 5); this.osc('sine', f * 2, t, end, 0.18, g, -5); }
      else if (v === 'pizz') { this.osc('triangle', f, t, end, 1, g); this.osc('sine', f * 2, t, t + 0.1, 0.3, g); }
      else { const w = c.createBiquadFilter(); w.type = 'lowpass'; w.Q.value = 5; w.frequency.setValueAtTime(1100, t); w.frequency.exponentialRampToValueAtTime(260, t + 0.16); this.osc('sawtooth', f, t, end, 0.6, w); this.osc('sine', f, t, end, 0.6, g); w.connect(g); }
    }
    g.connect(to); if (room) g.connect(this.room);
  }
  private bell(f: number, t: number) { this.note(f, t, 1.2, 'box', 0.08, true); }
  private brush(t: number, dur: number, vol: number, freq: number, to: AudioNode = this.bus) { const c = this.c!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = freq < 4000 ? 'bandpass' : 'highpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(to); s.start(t, this.dice() * 0.3, dur + 0.02); }
  private thump(t: number, vol: number) { const c = this.c!, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.09); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.2); }
}
/** The bass of the catwalk over a bar, in semitones from the root. */
const FUNK: (number | null)[] = [0, null, null, 0, null, null, 12, null, 0, null, 7, null, null, 10, 12, null];
