/**
 * Taxi Rush — sound (rebuilt Dec 2026). Everything is made here with Web Audio, except the voices.
 *
 *   music   an original French-electro track played live (music.ts)
 *   effects one-shots (`play`) and the sounds that never stop (`drive`): the engine with its gears,
 *           the tyres, the bodywork along a wall, the turbo, the wind and the city around
 *   voices  one clip at a time (`speak`): voices.ts decides, voicebank.ts brings the samples
 *
 * Three buses with a volume each, saved apart for playing alone and for a class, and a limiter at
 * the end. The music steps back under an effect, and further under a voice; the effects a little.
 *
 *   effects ─ under a voice ─┐
 *   music ─ under effects ─ under a voice ─┼─ limiter ─ out
 *   voices ─ rumble filter ─┘
 *
 * Since December 28 2026 music and effects share a clock (tune/pulse.ts) and a key (D minor): what the player does
 * sounds at once and the rest of its notes fall on the beat, in the chord of that moment; what the game does by
 * itself waits for the beat; GO! and the end of the clock fall on the first beat of a bar.
 *
 * The dice are its own: the game's Math.random is never touched from here.
 */
import { BPM, Soundtrack } from './music';
import { Curtain, Pulse, rung, tune } from '../tune/pulse';
import { STEP as LOUD_STEP, type Clip } from './voicebank';

export type Sfx =
  | 'pickup' | 'cash' | 'coin' | 'right' | 'wrong' | 'red' | 'go' | 'count' | 'tick' | 'combo' | 'star'
  | 'crash' | 'bump' | 'land' | 'launch' | 'dash' | 'kick' | 'turbo' | 'swish' | 'horn' | 'doorOpen' | 'doorShut' | 'bell';

/** Volumes 0..1 as the player sees them. */
export interface Mix { voices: number; effects: number; music: number; mute: boolean }
export type Bus = 'voices' | 'effects' | 'music';

/**
 * Alone, everything on. In a class there are thirty cabs in one room: the voices start off (their
 * words are on the screen all the same) and whoever has headphones turns them on; that choice is
 * remembered apart from the one for playing alone.
 */
export const MIX_ALONE: Readonly<Mix> = { voices: 1, effects: 0.9, music: 0.8, mute: false };
export const MIX_CLASS: Readonly<Mix> = { voices: 0, effects: 0.7, music: 0.6, mute: false };
const KEY = { alone: 'taxi.mix', class: 'taxi.mix.class' } as const;

/** What each bus is worth at full volume, and how far it steps back. */
export const LEVELS = {
  out: 0.86, voices: 1.18, effects: 0.95, music: 0.56,
  /** Under a voice: the music and the effects; under an effect: the music. */
  musicTalk: 0.36, effectsTalk: 0.68, musicHit: 0.3,
  /** Gasps and sighs were recorded 9 dB under the words. */
  breath: 2.1,
} as const;

/** The sounds that never stop. Speeds in m/s. */
export const BEDS = {
  /** Engine: where each gear ends, its pitch from the bottom to the top of a gear (Hz), idle, and how loud (idle, + load, + speed). */
  gears: [7, 13, 20, 28, 42], low: 52, high: 118, idle: 38, engine: [0.035, 0.055, 0.03],
  /** Tyres: from this much sideways slide (m/s) to all of it, and how loud; braking hard counts as this much. */
  slipFrom: 2.2, slipFull: 9, tyres: 0.2, brake: 0.55,
  /** Bodywork on a wall, the turbo's hiss and whine, the wheels rolling (silent in the air: that hush is half of a jump), the wind at full speed, the city. */
  scrape: 0.3, turbo: 0.1, whine: 0.012, roll: 0.16, wind: 0.06, windFull: 36, city: 0.03,
} as const;

const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);

function load(key: string, base: Readonly<Mix>): Mix {
  const m: Mix = { ...base };
  try {
    const s = localStorage.getItem(key);
    if (s) {
      const v = JSON.parse(s) as Partial<Mix>;
      for (const k of ['voices', 'effects', 'music'] as const) if (Number.isFinite(v[k])) m[k] = clamp(v[k]!);
      m.mute = v.mute === true;
    } else if (key === KEY.alone && localStorage.getItem('taxi.music') === '0') m.music = 0; // (the old on/off button)
  } catch { /* ignore */ }
  return m;
}

/** A value of the sound card that is only told when it changes. */
class Knob {
  private last = NaN;
  constructor(private readonly p: AudioParam) {}
  to(v: number, t: number, tc: number): void {
    if (Math.abs(v - this.last) <= Math.abs(this.last) * 0.012 + 1e-5) return;
    this.last = v; this.p.setTargetAtTime(v, t, tc);
  }
}

/** What the cab is doing, for the sounds that never stop (reused every frame). */
export interface Drive { speed: number; throttle: number; slide: number; brake: boolean; scrape: boolean; turbo: boolean; air: boolean }

interface Beds { f1: Knob; f2: Knob; f3: Knob; roll: Knob; cut: Knob; engine: Knob; intake: Knob; intakeF: Knob; tyre: Knob; tyreF: Knob; tyreF2: Knob; scrape: Knob; turbo: Knob; whine: Knob; whineF: Knob; wind: Knob; windF: Knob; stop(): void }

export class TaxiAudio {
  private ac: AudioContext | null = null;
  private out!: GainNode;
  private music!: GainNode;
  private duckG!: GainNode;
  private musicTalk!: GainNode;
  private sfx!: GainNode;
  private sfxTalk!: GainNode;
  private voice!: GainNode;
  private voiceIn!: AudioNode;
  private noise!: AudioBuffer;
  private beds: Beds | null = null;
  private timer = 0;
  /** The clock music and effects share. */
  private readonly pulse = new Pulse(BPM);
  private curtain: Curtain | null = null;
  private reading = false;
  /** Whose moment the music is heading for: GO!, the end of the shift, the end of this fare. */
  private aim: '' | 'go' | 'shift' | 'fare' = '';
  private ticked = -1;
  private endedAt = -9;
  private track: Soundtrack | null = null;
  private lastCrash = -9;
  private paused = false;
  private mixKey: 'alone' | 'class' = 'alone';
  mix: Mix = load(KEY.alone, MIX_ALONE);
  /** Da World's own mute button, when there is one. */
  mutedOutside: () => boolean = () => false;

  /* the voice that is speaking */
  private src: AudioBufferSourceNode | null = null;
  private srcG: GainNode | null = null;
  private loud: Uint8Array | null = null;
  private began = 0;
  private pace = 1;

  /* ------------------------------------------------------- the device -- */

  /** Call from a tap or a key press: phones (iOS above all) only start sound inside a user gesture. A call or Siri "interrupts" it: the next tap brings it back. */
  unlock(): void { this.wake(this.ctx()); }

  private wake(ac: AudioContext | null): void {
    if (!ac || this.paused) return;
    const s = ac.state as string;
    if (s === 'suspended' || s === 'interrupted') void ac.resume().catch(() => undefined);
  }

  /** The tab went to the background: silence everything (and let the phone sleep the audio). */
  pause(): void {
    this.paused = true;
    if (this.ac && this.ac.state === 'running') void this.ac.suspend().catch(() => undefined);
  }

  resume(): void { this.paused = false; this.wake(this.ac); }

  get running(): boolean { return !!this.ac && this.ac.state === 'running' && !this.paused; }

  /** Seconds on a clock that goes with the sound while there is sound and with the wall when there is not; it stops in a hidden tab. */
  clock(): number {
    const ac = this.running ? this.ac!.currentTime : -1, wall = performance.now() / 1000;
    if (ac >= 0 && this.clockAc >= 0) this.time += Math.max(0, ac - this.clockAc);
    else if (!this.paused && this.clockWall > 0) this.time += clamp(wall - this.clockWall, 0, 0.25);
    this.clockAc = ac; this.clockWall = this.paused ? 0 : wall;
    return this.time;
  }
  private time = 0;
  private clockAc = -1;
  private clockWall = 0;

  get context(): AudioContext | null { return this.ac; }

  private ctx(): AudioContext | null {
    if (this.ac) { this.wake(this.ac); return this.ac; }
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    let ac: AudioContext;
    try { ac = this.ac = new C(); } catch { return null; }
    this.out = ac.createGain();
    // the limiter: whatever comes together, it never tears
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.16;
    const trim = ac.createGain(); trim.gain.value = 0.8; // (the node makes up the gain it takes)
    this.out.connect(lim); lim.connect(trim); trim.connect(ac.destination);
    this.music = ac.createGain(); this.duckG = ac.createGain(); this.musicTalk = ac.createGain();
    this.music.connect(this.duckG); this.duckG.connect(this.musicTalk); this.musicTalk.connect(this.out);
    this.curtain = new Curtain(ac, this.music); this.track = new Soundtrack(ac, this.curtain.in);
    this.sfx = ac.createGain(); this.sfxTalk = ac.createGain();
    this.sfx.connect(this.sfxTalk); this.sfxTalk.connect(this.out);
    this.voice = ac.createGain();
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 120;
    const air = ac.createBiquadFilter(); air.type = 'peaking'; air.frequency.value = 2900; air.Q.value = 0.8; air.gain.value = 2.5;
    hp.connect(air); air.connect(this.voice); this.voice.connect(this.out); this.voiceIn = hp;
    const len = Math.floor(ac.sampleRate * 2.3);
    this.noise = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = this.dice() * 2 - 1;
    this.applyMix(0);
    return ac;
  }

  /** `counting`: a 3-2-1 comes first. */
  start(counting = false): void {
    const ac = this.ctx(); if (!ac) return;
    if (!this.beds) this.beds = this.makeBeds(ac);
    this.aim = ''; this.ticked = -1; this.setReading(false);
    if (this.timer) window.clearInterval(this.timer);
    this.pulse.start(ac.currentTime + 0.1); this.track?.play(counting ? 'count' : 'drive', 0); if (counting) this.aim = 'go';
    this.timer = window.setInterval(() => this.pump(), 25);
  }

  stop(): void {
    window.clearInterval(this.timer); this.timer = 0; this.pulse.stop(); this.aim = '';
    this.hushVoice(0.1);
    if (this.beds && this.ac) { this.beds.stop(); this.beds = null; }
  }

  close(): void {
    this.stop();
    this.track?.dispose(); this.track = null;
    void this.ac?.close().catch(() => undefined);
    this.ac = null;
  }

  /* -------------------------------------------------------- the mixer -- */

  /** Playing alone or in a class: each has its own volumes. */
  setClass(on: boolean): void {
    const k = on ? 'class' : 'alone';
    if (k !== this.mixKey) { this.mixKey = k; this.mix = load(KEY[k], on ? MIX_CLASS : MIX_ALONE); }
    this.applyMix(0.05);
  }
  get inClass(): boolean { return this.mixKey === 'class'; }

  setVolume(bus: Bus, v: number): void { this.mix[bus] = clamp(v); if (v > 0) this.mix.mute = false; this.saveMix(); }
  setMute(on: boolean): void { this.mix.mute = on; this.saveMix(); }
  private saveMix(): void {
    try { localStorage.setItem(KEY[this.mixKey], JSON.stringify(this.mix)); } catch { /* ignore */ }
    this.applyMix(0.06);
  }

  get muted(): boolean { return this.mix.mute || this.mutedOutside(); }
  /** How loud people may speak now (0: nobody does). */
  get voices(): number { return this.muted ? 0 : this.mix.voices; }

  applyMix(tc: number): void {
    const ac = this.ac; if (!ac) return;
    const t = ac.currentTime, set = (g: GainNode, v: number): void => { if (tc > 0) g.gain.setTargetAtTime(v, t, tc); else g.gain.value = v; };
    // (a slider at half sounds like half: the ear is not linear)
    const curve = (v: number): number => Math.pow(v, 1.6);
    set(this.out, this.muted ? 0 : LEVELS.out);
    set(this.voice, LEVELS.voices * curve(this.mix.voices));
    set(this.sfx, LEVELS.effects * curve(this.mix.effects));
    set(this.music, LEVELS.music * curve(this.mix.music));
  }

  /** Somebody speaks (a recording or the phone's own voice): the rest steps back until they have finished. */
  talking(on: boolean): void {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    this.musicTalk.gain.cancelScheduledValues(t); this.sfxTalk.gain.cancelScheduledValues(t);
    this.musicTalk.gain.setTargetAtTime(on ? LEVELS.musicTalk : 1, t, on ? 0.05 : 0.32);
    this.sfxTalk.gain.setTargetAtTime(on ? LEVELS.effectsTalk : 1, t, on ? 0.05 : 0.25);
  }

  /** The music under an effect (one in the key of the song needs less room than a crash). */
  private duck(secs: number, to: number = LEVELS.musicHit): void {
    const g = this.duckG.gain, t = this.ac!.currentTime;
    g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.02); g.setTargetAtTime(1, t + secs, 0.2);
  }

  /* -------------------------------------------------------- the voice -- */

  /** Say a clip. `pan`: -1 left … 1 right; `pace`: a hair faster or slower, so the same line is never quite the same. False: it cannot be heard. */
  speak(c: Clip, gain = 1, pan = 0, pace = 1): boolean {
    const ac = this.ac;
    if (!ac || !this.running || this.voices <= 0) return false;
    this.hushVoice(0.03);
    const buf = ac.createBuffer(1, c.pcm.length, c.rate), d = buf.getChannelData(0), p = c.pcm;
    for (let i = 0; i < p.length; i++) d[i] = p[i] / 32768;
    const src = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + 0.01;
    src.buffer = buf; src.playbackRate.value = pace;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.012);
    src.connect(g); this.place(g, pan, this.voiceIn);
    src.start(t);
    src.onended = () => { src.disconnect(); g.disconnect(); if (this.src === src) { this.src = this.srcG = null; this.loud = null; } };
    this.src = src; this.srcG = g; this.loud = c.loud; this.began = t; this.pace = pace;
    return true;
  }

  /** Cut whoever is speaking, with a short fade. */
  hushVoice(fade: number): void {
    const s = this.src, g = this.srcG;
    if (!s || !g || !this.ac) return;
    const t = this.ac.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, fade / 3);
    try { s.stop(t + fade + 0.02); } catch { /* it had finished */ }
    this.src = this.srcG = null; this.loud = null;
  }

  /** How open the mouth is, 0..1, from the loudness of the very words being heard. */
  mouth(): number {
    if (!this.loud || !this.ac) return 0;
    const i = Math.floor(((this.ac.currentTime - this.began) * this.pace) / LOUD_STEP);
    return i >= 0 && i < this.loud.length ? this.loud[i] / 255 : 0;
  }
  get speaking(): boolean { return !!this.src; }

  /* ---------------------------------------- the sounds that never stop -- */

  private makeBeds(ac: AudioContext): Beds {
    const all = ac.createGain(); all.gain.value = 0; all.gain.setTargetAtTime(1, ac.currentTime, 0.4); all.connect(this.sfx);
    const src = ac.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const gain = (v = 0): GainNode => { const g = ac.createGain(); g.gain.value = v; g.connect(all); return g; };
    const band = (type: BiquadFilterType, f: number, q: number, to: AudioNode): BiquadFilterNode => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); src.connect(b); return b; };
    // engine: a sawtooth, another a hair off it (they beat, like cylinders) and a square an octave down, through a filter that opens with the load; and the air going in
    const eng = gain(), cut = ac.createBiquadFilter(); cut.type = 'lowpass'; cut.frequency.value = 400; cut.Q.value = 1.2; cut.connect(eng);
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), o4 = ac.createOscillator(); o1.type = o4.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = o4.frequency.value = 40; o2.frequency.value = 20;
    const half = ac.createGain(); half.gain.value = 0.6; o1.connect(half); o4.connect(half); const sub = ac.createGain(); sub.gain.value = 0.7; o2.connect(sub); sub.connect(cut); half.connect(cut);
    const intake = gain(), intakeB = band('bandpass', 300, 0.9, intake);
    // tyres: two narrow bands of the same noise, a squeal and its overtone
    const tyre = gain(), t1 = band('bandpass', 950, 16, tyre), t2 = band('bandpass', 1900, 22, tyre);
    const scrape = gain(), sc = band('bandpass', 3100, 1.1, scrape); void sc;
    const turbo = gain(), tb = band('bandpass', 2600, 0.8, turbo); void tb;
    const whine = gain(), o3 = ac.createOscillator(); o3.type = 'sine'; o3.frequency.value = 900; o3.connect(whine);
    const wind = gain(), wf = band('lowpass', 500, 0.4, wind);
    const roll = gain(); band('bandpass', 230, 0.7, roll);
    const city = gain(BEDS.city); band('lowpass', 210, 0.3, city);
    for (const n of [src, o1, o2, o3, o4]) n.start();
    const K = (p: AudioParam): Knob => new Knob(p);
    return {
      f1: K(o1.frequency), f2: K(o2.frequency), f3: K(o4.frequency), roll: K(roll.gain), cut: K(cut.frequency), engine: K(eng.gain), intake: K(intake.gain), intakeF: K(intakeB.frequency),
      tyre: K(tyre.gain), tyreF: K(t1.frequency), tyreF2: K(t2.frequency), scrape: K(scrape.gain), turbo: K(turbo.gain), whine: K(whine.gain), whineF: K(o3.frequency), wind: K(wind.gain), windF: K(wf.frequency),
      stop: () => { const t = ac.currentTime; all.gain.cancelScheduledValues(t); all.gain.setTargetAtTime(0, t, 0.05); for (const n of [src, o1, o2, o3, o4]) n.stop(t + 0.4); src.onended = () => all.disconnect(); },
    };
  }

  private gear = 0;
  private rubT = 0;
  private turboOn = false;
  private bedT = 0;
  private farT = 12;

  /** Once a frame: the engine, the tyres, the wall, the turbo, the wind. Thirty times a second is enough for the ear. */
  drive(d: Drive, dt: number): void {
    if (d.scrape) this.rubT = 0.12; else if (this.rubT > 0) this.rubT -= dt;
    if ((this.bedT += dt) < 0.032) return;
    const wait = this.bedT; this.bedT = 0;
    const b = this.beds; if (!b || !this.ac || this.paused) return;
    const t = this.ac.currentTime, v = Math.abs(d.speed), G = BEDS.gears;
    // gears: up when the revs run out, down well below, so that it does not hunt
    while (this.gear < G.length - 1 && v > G[this.gear]) this.gear++;
    while (this.gear > 0 && v < G[this.gear - 1] * 0.8) this.gear--;
    const from = this.gear ? G[this.gear - 1] * 0.62 : 0, rev = clamp((v - from) / (G[this.gear] - from)), load = d.air ? 0.5 : d.throttle;
    const f = v < 0.6 && !load ? BEDS.idle : BEDS.low + (BEDS.high - BEDS.low) * (d.air ? Math.max(rev, 0.85) : rev) + this.gear * 5 + load * 5;
    b.f1.to(f, t, 0.045); b.f3.to(f * 1.013 + 0.6, t, 0.045); b.f2.to(f / 2, t, 0.045);
    b.cut.to(260 + rev * 620 + load * 900, t, 0.07);
    b.engine.to(BEDS.engine[0] + load * BEDS.engine[1] + clamp(v / 32) * BEDS.engine[2], t, 0.07);
    b.intake.to(load * (0.02 + rev * 0.035), t, 0.07); b.intakeF.to(f * 5.5, t, 0.07);
    // tyres: they sing higher the faster they are dragged
    const slip = d.air ? 0 : Math.max(clamp((Math.abs(d.slide) - BEDS.slipFrom) / (BEDS.slipFull - BEDS.slipFrom)), d.brake && v > 8 ? BEDS.brake * clamp(v / 20) : 0);
    b.tyre.to(slip * BEDS.tyres * 6, t, slip > 0 ? 0.04 : 0.09);
    const song = 760 + clamp(v / 30) * 360 + this.dice() * 70; b.tyreF.to(song, t, 0.05); b.tyreF2.to(song * 2.03, t, 0.05);
    b.scrape.to(this.rubT > 0 ? BEDS.scrape * clamp(v / 18, 0.2) : 0, t, this.rubT > 0 ? 0.02 : 0.07);
    b.turbo.to(d.turbo ? BEDS.turbo : 0, t, d.turbo ? 0.08 : 0.05); b.whine.to(d.turbo ? BEDS.whine : 0, t, d.turbo ? 0.25 : 0.12); b.whineF.to(d.turbo ? 1500 + v * 26 : 800, t, d.turbo ? 0.3 : 0.18);
    const w = clamp(v / BEDS.windFull); b.wind.to(w * w * BEDS.wind, t, 0.12); b.roll.to(d.air ? 0 : w * BEDS.roll, t, d.air ? 0.03 : 0.05); b.windF.to(360 + w * 900, t, 0.12);
    if (this.turboOn && !d.turbo) this.blowOff();
    this.turboOn = d.turbo;
    // the city goes on somewhere else: now and then a horn, far away
    if ((this.farT -= wait) <= 0) { this.farT = 13 + this.dice() * 22; this.farHorn(); }
  }

  /** The cab stands still under a card, or the shift is over. */
  idle(): void { if (this.beds) this.drive(STILL, 1); }

  /* -------------------------------------------------------- one-shots -- */

  private seed = 7;
  private dice(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  private place(node: AudioNode, pan: number, to: AudioNode): void {
    const ac = this.ac!;
    if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); node.connect(p); p.connect(to); } else node.connect(to);
  }

  /** A note that dies away. */
  private tone(f: number, dur: number, type: OscillatorType, vol: number, delay = 0, f1 = 0, pan = 0): void {
    const ac = this.ac!, t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); this.place(g, pan, this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }

  /** A held note (a horn): in, on, out. */
  private hold(f: number, dur: number, type: OscillatorType, vol: number, low: number, delay = 0, f1 = 0, pan = 0): void {
    const ac = this.ac!, t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(), b = ac.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.linearRampToValueAtTime(f1, t + dur);
    b.type = 'lowpass'; b.frequency.value = low;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.setValueAtTime(vol, t + dur - 0.07); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(b); b.connect(g); this.place(g, pan, this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }

  /** A burst of noise through a filter that may slide. */
  private hit(vol: number, dur: number, type: BiquadFilterType, freq: number, delay = 0, f1 = 0, q = 0.8, pan = 0, rise = 0): void {
    const ac = this.ac!, t = ac.currentTime + delay, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    if (rise) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + rise); } else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); this.place(g, pan, this.sfx); src.start(t, this.dice() * 1.2); src.stop(t + dur + 0.02);
  }

  /** The notes (pitch classes) that go with the music now, or in `delay` seconds. */
  private chord(delay = 0): number[] {
    const n = this.pulse.on ? Math.floor(this.pulse.step(this.ac!.currentTime + delay) + 0.02) : 0;
    return this.track?.notes(n, this.aim === 'shift' && this.pulse.goal ? this.pulse.goalN - n : 999) ?? [2, 5, 9];
  }
  /** How long from now to each note of an answer: the first at once, the rest on the beat. */
  private run(count: number, grid = 1): number[] { const t = this.ac!.currentTime; return this.pulse.run(t, count, grid).map((x) => x - t); }
  /** How long until the next beat (4), half (2) or sixteenth (1). */
  private wait(grid: number): number { const t = this.ac!.currentTime; return this.pulse.snap(t, grid) - t; }
  /** Notes up the chord of the moment, from MIDI note `from`. */
  private climb(count: number, from: number, dur: number, type: OscillatorType, vol: number, grid = 1): void {
    this.run(count, grid).forEach((d, i) => this.tone(rung(i, from, this.chord(d)), i === count - 1 ? dur * 2.2 : dur, type, vol, d));
  }

  private blowOff(): void { if (this.mix.effects > 0) this.hit(0.16, 0.26, 'highpass', 5200, 0, 2400); }
  private farHorn(): void { const f = tune(330 + this.dice() * 160, this.chord()), p = this.dice() * 1.6 - 0.8, d = 0.18 + this.dice() * 0.4; this.hold(f, d, 'sawtooth', 0.012, 700, 0, 0, p); this.hold(tune(f * 1.26, this.chord()), d, 'sawtooth', 0.01, 700, 0, 0, p); }

  /** `level`: how hard (0..1.5) or which step; `side`: +1 the cab's left, -1 its right. */
  play(kind: Sfx, level = 0, side = 0): void {
    if (this.paused || !this.ctx() || this.muted) return;
    const now = this.ac!.currentTime, pan = -side;
    // one crash sound per knock, not one per frame of scraping
    if (kind === 'crash' || kind === 'bump') { if (now - this.lastCrash < 0.22) return; this.lastCrash = now; }
    switch (kind) {
      case 'crash': {
        const k = clamp(level || 0.6, 0.25, 1);
        this.tone(105 - k * 20, 0.2 + k * 0.2, 'sine', 0.35 + k * 0.4, 0, 36);
        this.hit(0.25 + k * 0.45, 0.16 + k * 0.32, 'lowpass', 900 + k * 2400, 0, 260);
        // sheet metal: notes that do not belong together
        for (const [i, f] of METAL.entries()) this.tone(f * (0.94 + this.dice() * 0.12), 0.12 + k * 0.16 - i * 0.015, 'triangle', 0.05 + k * 0.05, 0.004 * i);
        // and, if it was a bad one, bits of glass and a hubcap
        if (k > 0.6) for (let i = 0; i < 6; i++) this.hit(0.07 * k, 0.05, 'bandpass', 3800 + this.dice() * 4200, 0.06 + this.dice() * 0.32, 0, 6);
        this.duck(0.15 + k * 0.35); break;
      }
      case 'bump': this.tone(120, 0.14, 'sine', 0.35, 0, 58); this.hit(0.22, 0.09, 'lowpass', 850); break;
      case 'land': {
        const k = clamp(level || 0.5, 0.2, 1.4);
        this.tone(96, 0.2 + k * 0.08, 'sine', 0.3 + k * 0.28, 0, 40); this.hit(0.16 + k * 0.2, 0.2, 'lowpass', 520);
        if (k > 0.45) { this.hit(0.1 * k, 0.16, 'bandpass', 1100, 0.02, 800, 9); this.tone(720, 0.09, 'triangle', 0.025, 0.13, 560); } // the tyres chirp, the springs creak
        break;
      }
      case 'swish': {
        // a car goes by: the air first, then it, from in front to behind
        this.hit(0.42, 0.42, 'bandpass', 2300, 0, 420, 1.1, pan * 0.8, 0.09); this.hold(150, 0.32, 'sawtooth', 0.06, 620, 0.02, 96, pan * 0.9);
        if (level > 0) { const a = tune(466, this.chord()), b = tune(a * 1.26, this.chord()); this.hold(a, 0.42, 'square', 0.035, 1900, 0.1, a * 0.875, pan); this.hold(b, 0.42, 'square', 0.03, 1900, 0.1, b * 0.875, pan); }
        break;
      }
      case 'turbo': this.hit(0.26, 0.5, 'bandpass', 600, 0, 3400, 0.9, 0, 0.1); this.tone(tune(170, this.chord()), 0.45, 'sawtooth', 0.07, 0, tune(520, this.chord())); break;
      case 'dash': this.tone(tune(180, this.chord()), 0.32, 'sawtooth', 0.12, 0, tune(900, this.chord())); this.hit(0.28, 0.32, 'bandpass', 1300, 0, 2600); this.duck(0.2, 0.55); break;
      case 'kick': this.tone(tune(300, this.chord()), 0.18, 'square', 0.06, 0, tune(1200, this.chord())); break;
      case 'launch': this.tone(tune(220, this.chord()), 0.45, 'triangle', 0.14, 0, tune(660, this.chord())); this.hit(0.24, 0.42, 'highpass', 2500); break;
      case 'horn': { const a = tune(415, this.chord()); this.hold(a, 0.36, 'sawtooth', 0.12, 2400); this.hold(tune(a * 1.26, this.chord()), 0.36, 'sawtooth', 0.1, 2400); break; }
      case 'doorOpen': this.hit(0.22, 0.03, 'highpass', 2600); this.tone(190, 0.06, 'triangle', 0.16, 0.012, 130); break;
      case 'doorShut': this.tone(128, 0.15, 'sine', 0.5, 0, 58); this.hit(0.34, 0.07, 'lowpass', 950); this.hit(0.12, 0.025, 'highpass', 2200, 0.028); break;
      case 'coin': { const [, d] = this.run(2); this.tone(rung(0, 93, this.chord()), 0.09, 'triangle', 0.14); const f = rung(1, 95, this.chord(d)); this.tone(f, 0.42, 'triangle', 0.14, d); this.tone(f * 2, 0.16, 'sine', 0.03, d); break; }
      case 'cash': {
        const [, a, b] = this.run(3);
        this.tone(rung(0, 89, this.chord()), 0.08, 'square', 0.1); this.tone(rung(1, 91, this.chord(a)), 0.3, 'square', 0.1, a);
        this.hit(0.18, 0.15, 'highpass', 5000); this.tone(rung(2, 96, this.chord(b)), 0.7, 'sine', 0.06, b); this.duck(0.4, 0.55); break;
      }
      // time runs out: tick, tock, and louder over the last three (the root and the fifth of the song)
      case 'tick': this.tick(level, 0); break;
      case 'pickup': this.climb(4, 72, 0.12, 'square', 0.09); this.duck(0.5, 0.55); break;
      case 'right': this.climb(3, 76, 0.14, 'triangle', 0.17); this.duck(0.5, 0.55); break;
      case 'wrong': { const [, d] = this.run(2, 2); this.tone(tune(233, this.chord()), 0.2, 'sawtooth', 0.12); this.tone(tune(155, this.chord(d)), 0.35, 'sawtooth', 0.12, d); this.duck(0.5, 0.45); break; }
      case 'red': { const [, d] = this.run(2, 2); for (const x of [0, d]) this.tone(880, 0.1, 'square', 0.09, x); break; }
      case 'go': this.go(0); break;
      case 'combo': { const [, d] = this.run(2); this.tone(rung(Math.min(9, level), 74, this.chord()), 0.08, 'square', 0.07); this.tone(rung(Math.min(9, level) + 1, 74, this.chord(d)), 0.12, 'square', 0.055, d); break; }
      // a prize waits for the beat and goes up in halves
      case 'star': { const w = this.wait(2); [0, 1, 2, 3].forEach((i) => this.tone(rung(i, 79, [2, 5, 9]), i === 3 ? 0.7 : 0.22, 'triangle', 0.14, w + i * this.pulse.d * 2)); this.duck(1, 0.6); break; }
      // the tram's bell: two bright strikes with a long, ringing tail
      case 'bell': { const w = this.wait(1), f = tune(1318, [2, 9]); [0, this.pulse.d * 2].forEach((d) => { this.tone(f, 0.9, 'sine', 0.1, w + d); this.tone(f * 2, 0.5, 'sine', 0.04, w + d); this.tone(f * 2.67, 0.25, 'triangle', 0.02, w + d); }); break; }
      case 'count': this.tone(level ? 1175 : 587, level ? 0.4 : 0.14, 'square', 0.12); break;
    }
  }

  /* -------------------------------------------------------- the music -- */

  private tick(sec: number, delay: number): void {
    const odd = Math.round(sec) % 2 === 1, k = sec <= 3 ? 1.5 : 1;
    this.tone(odd ? 1760 : 1175, 0.045, 'triangle', 0.13 * k, delay); this.hit(0.05 * k, 0.018, 'highpass', 4200, delay);
  }
  /** GO!: the whole chord of the song, on its first beat. */
  private go(delay: number): void {
    [62, 69, 74, 77].forEach((m, i) => this.tone(440 * Math.pow(2, (m - 69) / 12), 0.5, 'square', i ? 0.075 : 0.09, delay));
    this.tone(1175, 0.32, 'square', 0.06, delay + this.pulse.d * 2); this.tone(1760, 0.5, 'square', 0.05, delay + this.pulse.d * 4);
  }

  /** While a card is up the music goes behind a curtain, so that it can be read. */
  setReading(on: boolean): void { if (on === this.reading || !this.curtain) return; this.reading = on; this.curtain.close(on, 0.5, 1000); }

  /**
   * Once a frame, seconds left of each clock that is running (0: none): the 3-2-1 (-1: held by a card), the shift, this fare.
   * The music bends a hair to be on the first beat of a bar when the nearest one ends, and the seconds are told on the beat.
   */
  clocks(go: number, shift: number, fare: number): void {
    const ac = this.ac, tr = this.track; if (!ac || !tr || !this.timer || !this.running) return;
    const t = ac.currentTime, p = this.pulse;
    if (go < 0) { p.free(); return; } // (a card over the 3-2-1)
    if (tr.part === 'lost' && shift > 0.4) tr.play('drive', p.n); // (a delivery on the last tenth: the clock goes on)
    if (go > 0) {
      if (tr.part !== 'count' && go > 0.5 && this.aim === '') { tr.play('count', p.n); this.aim = 'go'; }
      if (this.aim === 'go') p.land(t + go, { secs: 3, bpm: 120 });
    } else if (this.aim === 'go') { if (tr.part === 'count') tr.play('drive', p.n); this.aim = ''; this.ticked = -1; } // (the clock jumped: do not wait for a GO! that has passed)
    else if (tr.part === 'drive') {
      const aim = shift > 0 && shift < 30 ? 'shift' : fare > 0 && fare < 25 ? 'fare' : '';
      if (aim !== this.aim) { this.aim = aim; this.ticked = -1; if (!aim) p.free(); }
      if (aim === 'shift') p.land(t + shift, { secs: 10, bpm: 120 }); else if (aim === 'fare') p.land(t + fare, { secs: 5, bpm: 120 });
    }
    // the seconds, told a moment ahead to the sound card: they do not depend on when the frame falls
    const left = go > 0 ? go : this.aim === 'shift' ? shift : this.aim === 'fare' ? fare : 0, from = this.aim === 'shift' ? 10 : this.aim === 'fare' ? 5 : 3;
    const s = Math.ceil(left) - 1;
    if (left > 0 && s <= from && left - s < 0.11 && s !== this.ticked && !this.muted && this.aim) {
      this.ticked = s; const wait = p.goal ? Math.max(0, p.goal - s - t) : left - s;
      if (this.aim === 'go') { if (s > 0) this.tone(587, 0.14, 'square', 0.12, wait); else { this.go(wait); this.duck(0.3, 0.7); } } else if (s > 0) this.tick(s, wait);
    }
  }

  /** The shift is over: a chord on the next beat (or on the one that was coming, at the end of the clock) and the music of the results. */
  over(won: boolean): void {
    const tr = this.track; if (!tr || !this.ac || !this.timer) return;
    const p = this.pulse; this.aim = ''; this.setReading(false);
    if (tr.part === 'lost' && this.ac.currentTime - this.endedAt < 0.8) { if (won) tr.part = 'won'; return; } // (that chord has just sounded)
    p.free(); tr.play(won ? 'won' : 'lost', Math.ceil(p.n / 4) * 4);
  }

  private pump(): void {
    const ac = this.ac, p = this.pulse, tr = this.track; if (!ac || !tr || !this.running || !p.on) return;
    // back from a hidden tab or a stall: skip the missed beats instead of playing them all at once
    if (p.t < ac.currentTime - 0.05) p.skip(ac.currentTime + 0.05);
    while (p.t < ac.currentTime + 0.2) {
      const goal = p.goalN, { n, t, d } = p.take(), left = goal >= 0 ? goal - n : 999;
      if (tr.part === 'count' && left <= 0) tr.play('drive', n);
      // time up: the results card is about to say how it went, on the chord that this beat was asking for
      else if (this.aim === 'shift' && left === 0) { tr.play('lost', n); this.endedAt = t; this.aim = ''; }
      if (this.mix.music > 0 && !this.muted) tr.step(n, t, d, left, this.aim === 'shift');
    }
  }
}

const METAL = [311, 497, 683, 1129, 1733];
const STILL: Drive = { speed: 0, throttle: 0, slide: 0, brake: false, scrape: false, turbo: false, air: false };
