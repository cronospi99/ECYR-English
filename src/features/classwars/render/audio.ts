/* Class Wars — all sound is synthesized live with WebAudio (no audio files to download).
   Mix: sfx bus + music bus → glue compressor → limiter, with a shared convolution reverb and a
   ping-pong delay. The soundtrack is a small sequencer (lookahead scheduling) playing an
   arranged loop: drums, side-chained bass and pads, plucked arpeggios and a lead melody.

   One song for the whole game, and a way of playing it for each moment: the menu, each of the four modes,
   the last thirty seconds, the last ten (they end exactly at zero), the pop quiz and the podium. Effects
   share its clock (lib/soundtrack/pulse) and its key: what the player does sounds at once, on a note of the
   chord that is playing; what the game announces waits for the beat. */
import { Curtain, Pulse, rung, tune } from '@/lib/soundtrack/pulse';
import type { Game } from '../game/constants';

let ctx: AudioContext | null = null;
let out: GainNode | null = null; // master (mute)
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let duck: GainNode | null = null; // side-chain target (pads + bass)
let verbSend: GainNode | null = null;
let delaySend: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
let muted = read('cw:mute') === '1';
let musicOn = read('cw:music') !== '0';
const lastAt: Record<string, number> = {};
let curtain: Curtain | null = null; // the music steps back while somebody reads a question

const MASTER = 0.8, MUSIC = 0.34;

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  write('cw:mute', m ? '1' : '0');
  if (out && ctx) out.gain.setTargetAtTime(m ? 0 : MASTER, ctx.currentTime, 0.03);
}
export const isMusicOn = () => musicOn;
export function setMusicOn(on: boolean) {
  musicOn = on;
  write('cw:music', on ? '1' : '0');
  if (musicBus && ctx) musicBus.gain.setTargetAtTime(on ? MUSIC : 0, ctx.currentTime, 0.2);
}

function impulse(c: AudioContext, seconds: number, decay: number) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

/** Call from a user gesture (click / key) so browsers allow sound. */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const c = new AC();
      ctx = c;
      out = c.createGain();
      out.gain.value = muted ? 0 : MASTER;
      const glue = c.createDynamicsCompressor();
      glue.threshold.value = -18; glue.ratio.value = 3; glue.attack.value = 0.01; glue.release.value = 0.2;
      const limit = c.createDynamicsCompressor();
      limit.threshold.value = -3; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.1;
      out.connect(glue); glue.connect(limit); limit.connect(c.destination);
      sfxBus = c.createGain(); sfxBus.gain.value = 0.75; sfxBus.connect(out);
      musicBus = c.createGain(); musicBus.gain.value = musicOn ? MUSIC : 0;
      curtain = new Curtain(c, out); musicBus.connect(curtain.in); if (reading) curtain.close(true);
      duck = c.createGain(); duck.connect(musicBus);
      // shared reverb + ping-pong delay
      const verb = c.createConvolver(); verb.buffer = impulse(c, 2.4, 3.2);
      verbSend = c.createGain(); verbSend.gain.value = 0.9; verbSend.connect(verb);
      const verbOut = c.createGain(); verbOut.gain.value = 0.35; verb.connect(verbOut); verbOut.connect(out);
      delaySend = c.createGain(); delaySend.gain.value = 1;
      const dl = c.createDelay(1), dr = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter();
      dl.delayTime.value = dr.delayTime.value = 60 / BPM * 0.75;
      fb.gain.value = 0.38; lp.type = 'lowpass'; lp.frequency.value = 3200;
      const pl = c.createStereoPanner(), pr = c.createStereoPanner(); pl.pan.value = -0.7; pr.pan.value = 0.7;
      delaySend.connect(dl); dl.connect(lp); lp.connect(dr); dr.connect(fb); fb.connect(dl);
      dl.connect(pl); dr.connect(pr); pl.connect(musicBus); pr.connect(musicBus);
      noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const nd = noiseBuf.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
    if (wantMusic && !timer) startLoop();
  } catch { /* no audio */ }
}

/* ------------------------------------------------------------ voices */
interface VoiceOpt { at?: number; dest?: AudioNode | null; verb?: number; pan?: number }

function env(g: GainNode, t: number, a: number, peak: number, d: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function route(node: AudioNode, o: VoiceOpt) {
  let n = node;
  if (o.pan && ctx) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; node.connect(p); n = p; }
  n.connect(o.dest ?? sfxBus!);
  if (o.verb && verbSend && ctx) { const s = ctx.createGain(); s.gain.value = o.verb; n.connect(s); s.connect(verbSend); }
}

/** A note of an effect: like `tone`, moved to the closest note of the chord that is playing. */
const note: typeof tone = (freq, dur, type, vol, slideTo, delay, o) => { const c = chordNow(); tone(tune(freq, c), dur, type, vol, slideTo && tune(slideTo, c), delay, o); };
function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, slideTo?: number, delay = 0, o: VoiceOpt = {}) {
  if (!ctx || muted) return;
  const t = (o.at ?? ctx.currentTime) + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  env(g, t, 0.008, vol, dur);
  osc.connect(g); route(g, { verb: 0.12, ...o });
  osc.start(t); osc.stop(t + dur + 0.05);
}

function noise(dur: number, vol = 0.3, freq = 1200, type: BiquadFilterType = 'lowpass', delay = 0, o: VoiceOpt = {}) {
  if (!ctx || muted || !noiseBuf) return;
  const t = (o.at ?? ctx.currentTime) + delay;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ctx.createGain(); env(g, t, 0.003, vol, dur);
  src.connect(f); f.connect(g); route(g, { verb: 0.1, ...o });
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
}

const throttle = (k: string, ms: number) => {
  const now = performance.now();
  if ((lastAt[k] ?? 0) > now - ms) return false;
  lastAt[k] = now;
  return true;
};
/** The chord that is playing, note by note from `from` (MIDI) up: the first note now, the rest on the sixteenths of
    the music. `wait`: the whole run waits for the next beat (the game announces it, nobody touched anything). */
function run(from: number, count: number, dur: number, type: OscillatorType, vol: number, { grid = 1, wait = 0, notes = chordNow() } = {}) {
  if (!ctx) return;
  pulse.run(wait ? pulse.snap(ctx.currentTime, wait) : ctx.currentTime, count, grid).forEach((at, i) => tone(rung(i, from, notes), dur, type, vol, undefined, 0, { at, verb: 0.3 }));
}
/** When the next beat falls (`grid` sixteenths). */
const onBeat = (grid: number) => (ctx ? pulse.snap(ctx.currentTime, grid) : 0);

export const sfx = {
  shoot(kind: number, vol = 1) {
    if (!throttle('shoot' + kind, 45)) return;
    if (kind === 1) { noise(0.12, 0.28 * vol, 900, 'bandpass'); tone(160, 0.1, 'triangle', 0.14 * vol, 90); }
    else if (kind === 2) { note(620, 0.08, 'sine', 0.13 * vol, 1100); note(900, 0.05, 'sine', 0.06 * vol, 1400, 0.03); }
    else if (kind === 3) { note(220, 0.16, 'square', 0.08 * vol, 110); noise(0.12, 0.14 * vol, 700); }
    else if (kind === 4) { note(1400, 0.14, 'sawtooth', 0.06 * vol, 400); note(700, 0.14, 'sine', 0.06 * vol, 300); }
    else if (kind === 6) note(400, 0.22, 'triangle', 0.1 * vol, 760);
    else if (kind === 7 || (kind >= 40 && kind < 45)) { note(1250, 0.07, 'square', 0.055 * vol, 330); tone(2500, 0.04, 'square', 0.025 * vol, 900, 0.01); noise(0.03, 0.05 * vol, 4000, 'highpass'); }
    else { noise(0.05, 0.12 * vol, 3000, 'highpass'); note(880, 0.06, 'triangle', 0.08 * vol, 520); }
  },
  /** Pixel blaster: magazine out, then back in. */
  reload() { note(300, 0.05, 'square', 0.06, 200); noise(0.04, 0.1, 2500, 'bandpass'); note(520, 0.06, 'square', 0.06, 760, 0.18); noise(0.04, 0.12, 3000, 'bandpass', 0.2); },
  /** Knockback: a high-% launch. */
  launch(vol = 1) { if (throttle('launch', 90)) { noise(0.35, 0.3 * vol, 1400, 'bandpass', 0, { verb: 0.3 }); tone(260, 0.3, 'sawtooth', 0.08 * vol, 900); } },
  hit(vol = 1) { if (throttle('hit', 40)) { noise(0.09, 0.32 * vol, 2200, 'bandpass'); tone(220, 0.09, 'square', 0.07 * vol, 110); } },
  hurt() { if (throttle('hurt', 80)) { tone(320, 0.16, 'sawtooth', 0.12, 140); noise(0.1, 0.2, 1500); } },
  block() { if (throttle('block', 80)) { note(1500, 0.12, 'sine', 0.12, 1900); note(2250, 0.1, 'sine', 0.05, 2600, 0.02); } },
  ko() { note(520, 0.12, 'square', 0.1, 260); note(260, 0.38, 'sawtooth', 0.1, 60, 0.1); noise(0.4, 0.28, 900, 'lowpass', 0.05, { verb: 0.4 }); },
  koMe() { dip(1.2); note(400, 0.32, 'triangle', 0.18, 90, 0, { verb: 0.4 }); note(200, 0.65, 'sine', 0.18, 50, 0.2, { verb: 0.4 }); },
  boom(vol = 1) { if (throttle('boom', 60)) { noise(0.5, 0.5 * vol, 520, 'lowpass', 0, { verb: 0.35 }); tone(110, 0.45, 'sine', 0.34 * vol, 38); } },
  gem(n = 0) { if (throttle('gem', 30)) { const f = rung(Math.min(n, 12), 85, PENTA); tone(f, 0.09, 'triangle', 0.11, f * 1.5); tone(f * 2, 0.12, 'sine', 0.04, undefined, 0.02, { verb: 0.4 }); } },
  box() { run(71, 4, 0.2, 'triangle', 0.1); noise(0.25, 0.08, 5000, 'highpass', 0, { verb: 0.5 }); },
  trap() { note(300, 0.32, 'sawtooth', 0.13, 80); noise(0.3, 0.2, 400); },
  /** Every right answer in a row starts one step higher on the same ladder. */
  correct(streak = 0) {
    if (!ctx) return;
    const k = Math.min(streak, 8), [a, b, c] = pulse.run(ctx.currentTime, 3), f = (i: number) => rung(k + i, 74, PENTA);
    tone(f(0), 0.12, 'triangle', 0.15, undefined, 0, { at: a, verb: 0.3 }); tone(f(2), 0.16, 'triangle', 0.14, undefined, 0, { at: b, verb: 0.35 });
    tone(f(4), 0.3, 'triangle', 0.15, undefined, 0, { at: c, verb: 0.35 }); tone(f(4) * 2, 0.24, 'sine', 0.05, undefined, 0, { at: c, verb: 0.5 });
  },
  wrong() { if (!ctx) return; const [a, b] = pulse.run(ctx.currentTime, 2); note(220, 0.18, 'square', 0.09, 180, 0, { at: a }); note(160, 0.32, 'square', 0.09, 120, 0, { at: b }); },
  buy() { run(79, 4, 0.18, 'sine', 0.12); },
  tick() { tone(1174.7, 0.05, 'square', 0.07); }, // D: the note the song rests on
  go() { run(74, 3, 0.35, 'sawtooth', 0.07, { notes: HOME }); noise(0.4, 0.12, 6000, 'highpass', 0.1, { verb: 0.6 }); },
  spawn() { note(300, 0.28, 'sine', 0.12, 900, 0, { verb: 0.4 }); },
  teleport() { note(900, 0.22, 'sine', 0.1, 300, 0, { verb: 0.5 }); note(300, 0.28, 'sine', 0.1, 900, 0.12, { verb: 0.5 }); },
  power(ci: number) {
    if (!throttle('power', 60)) return;
    const f = 300 + (ci % 7) * 60;
    note(f, 0.26, 'sawtooth', 0.07, f * 2.2, 0, { verb: 0.35 });
    note(f * 1.5, 0.32, 'triangle', 0.09, f * 3, 0.05, { verb: 0.35 });
    noise(0.25, 0.08, 4000, 'highpass', 0.02, { verb: 0.4 });
  },
  /** Signature sounds for some teacher powers; false = use the generic one. */
  special(id: string): boolean {
    switch (id) {
      case 'freddy': sfx.whistle(); return true;
      case 'norvey': sfx.laser(); return true;
      case 'andres': { const c = chordNow(); [196, 247, 294, 392, 494].forEach((f, i) => tone(tune(f, c), 0.6, 'triangle', 0.1, undefined, i * 0.018, { verb: 0.3 })); } noise(0.08, 0.15, 2500, 'bandpass'); return true;
      case 'sebastian': note(620, 0.14, 'sawtooth', 0.06, 1150, 0, { verb: 0.2 }); note(1150, 0.24, 'triangle', 0.07, 520, 0.12, { verb: 0.3 }); return true;
      case 'esteban': for (let i = 0; i < 7; i++) note(300 + Math.random() * 1500, 0.04, 'square', 0.05, undefined, i * 0.045); return true;
      case 'sander': tone(250, 0.55, 'sawtooth', 0.09, 210, 0, { verb: 0.45 }); tone(375, 0.55, 'sawtooth', 0.05, 320, 0, { verb: 0.45 }); noise(0.4, 0.12, 1100, 'bandpass'); return true;
      case 'gabriel': case 'nataly': case 'julian': case 'valentina': case 'javier': case 'anny': case 'estephania': case 'liliana':
        noise(0.22, 0.2, 1400, 'bandpass'); tone(500, 0.18, 'sine', 0.06, 900); return true;
    }
    return false;
  },
  /** School bell: a moment of the day starts. Eight strikes at two per sixteenth, from the next beat on. */
  bell() {
    if (!ctx || !throttle('bell', 900)) return;
    const at = onBeat(4), g = pulse.d / 2; dip(1);
    for (let i = 0; i < 9; i++) { tone(1318.5, 0.09, 'triangle', 0.09, 1300, i * g, { at, verb: 0.25 }); tone(1760, 0.07, 'sine', 0.045, 1740, i * g + 0.02, { at }); }
  },
  boing() { if (throttle('boing', 80)) tone(190, 0.26, 'sine', 0.2, 620); },
  whistle() { note(2400, 0.35, 'sine', 0.12, 2600); note(2600, 0.22, 'sine', 0.08, 2400, 0.1); },
  laser() { note(1800, 0.32, 'sawtooth', 0.07, 300, 0, { verb: 0.3 }); },
  status() { if (throttle('status', 100)) note(700, 0.18, 'triangle', 0.08, 350); },
  /** Somebody made it: from the next beat, one note every eighth. */
  end() { run(74, 5, 0.5, 'triangle', 0.12, { grid: 2, wait: 2, notes: HOME }); },
  click() { tone(820, 0.04, 'triangle', 0.06); },
};

/* ------------------------------------------------------------ soundtrack */
const BPM = 116;
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
// vi–IV–I–V in D major (Bm, G, D, A): energetic and bright; each chord lasts one bar.
const PROG = [[59, 62, 66], [55, 59, 62], [50, 54, 57], [57, 61, 64]];
const BASS = [35, 31, 38, 33];
/** The last five bars before zero: G A Bm G A, and home to D on the zero. */
const LAST = [1, 3, 0, 1, 3];
const HOME = [2, 6, 9]; // D
const PENTA = [2, 4, 6, 9, 11]; // D major without the notes that can clash
// Lead hook (16 steps per bar, -1 = rest), two bars repeated with variations.
const HOOK = [
  [78, -1, 76, -1, 74, -1, 71, -1, -1, 74, -1, 76, -1, -1, 78, -1],
  [79, -1, 78, -1, 74, -1, -1, 71, -1, -1, 74, -1, 71, -1, 69, -1],
  [74, -1, 76, -1, 78, -1, 81, -1, -1, 78, -1, 76, -1, -1, 74, -1],
  [76, -1, -1, 73, -1, -1, 69, -1, 71, -1, 73, -1, 76, -1, -1, -1],
];
/** Seconds of a beat: the podium rises on it (ui/Podium). */
export const BEAT = 60 / BPM;

export type Scene = 'menu' | 'game' | 'exam' | 'podium';
const pulse = new Pulse(BPM);
let wantMusic = false;
let timer: ReturnType<typeof setInterval> | null = null;
let scene: Scene = 'menu', mode: Game = 'arena';
let hot = false; // the last thirty seconds
let height = 0; // the tower: how high this student is (0..1); the band grows with it
let reading = false;
let from = 0; // step at which the scene began
let rest = 0; // the music is silent until this moment (after the hit on zero)
let chordIdx = 2;

/** Notes (pitch classes) of the chord that is playing. */
function chordNow() { return pulse.on ? PROG[chordIdx]!.map((m) => m % 12) : HOME; }

/** Which piece plays. The change waits for the beat, so it never trips. */
export function playMusic(next: Scene, game: Game = mode) {
  const same = wantMusic && scene === next && mode === game;
  wantMusic = true; mode = game;
  if (ctx && !timer) { scene = next; startLoop(); return; }
  if (same) return;
  scene = next; hot = false; height = 0; rest = 0;
  if (!ctx) return;
  if (next === 'podium') { pulse.start(ctx.currentTime + 0.03); from = 0; } else { pulse.free(); from = Math.ceil(pulse.n / 4) * 4; }
}
export function stopMusic() {
  wantMusic = false; pulse.stop();
  if (timer) { clearInterval(timer); timer = null; }
}
/** Somebody is reading a question: the music goes behind a curtain, still on the beat. */
export function setReading(on: boolean) { if (on === reading) return; reading = on; curtain?.close(on, 0.45, 850); }
/** The match clock (or the pop quiz's), in milliseconds left; call it as it changes. The last ten seconds have two beats a second and end on zero. */
export function setClock(left: number, paused = false, of: Scene = 'game') {
  if (!ctx || !pulse.on || of !== scene) return;
  if (paused) { pulse.free(); return; }
  if (left < 30_000 !== hot) hot = scene === 'game' && left < 30_000;
  if (left < 1500) return;
  if (rest && left > 2500) rest = 0; // overtime: the band comes back
  pulse.land(ctx.currentTime + left / 1000 - Math.min(0.3, ctx.outputLatency || ctx.baseLatency || 0), { slack: left < 12_000 ? 0.15 : 0.09 });
}
export function setHeight(v: number) { height = v; }

/** 3, 2, 1, GO: one number a beat, and the song starts on GO. Returns the moment of GO (performance.now()). */
export function countIn(game: Game) {
  wantMusic = true; scene = 'game'; mode = game; hot = false; rest = 0; from = 0; height = 0;
  if (!ctx) return performance.now() + 3 * BEAT * 1000;
  if (!timer) startLoop();
  const t = ctx.currentTime + 0.04;
  pulse.start(t, -12);
  for (let i = 0; i < 3; i++) tone(i === 2 ? 1174.7 : 880, 0.07, 'square', 0.08, undefined, 0, { at: t + i * BEAT });
  const go = t + 3 * BEAT;
  [74, 78, 81].forEach((m, i) => tone(mtof(m), 0.4, 'sawtooth', 0.07, undefined, 0, { at: go + i * pulse.d, verb: 0.3 })); noise(0.4, 0.12, 6000, 'highpass', 0, { at: go, verb: 0.6 });
  return performance.now() + (go - ctx.currentTime + Math.min(0.3, ctx.outputLatency || ctx.baseLatency || 0)) * 1000;
}

function startLoop() {
  if (!ctx) return;
  pulse.start(ctx.currentTime + 0.12); from = 0;
  timer = setInterval(schedule, 25);
}

function schedule() {
  if (!ctx) return;
  if (pulse.t < ctx.currentTime - 0.3) pulse.skip(ctx.currentTime + 0.05); // the tab slept
  while (pulse.t < ctx.currentTime + 0.12) {
    const { n, t, d } = pulse.take(), togo = pulse.goal ? pulse.goalN - n : Infinity;
    // the clock is heard even with the music off
    if (!muted && togo > 0 && togo <= 80 && togo % 8 === 0) tone(togo <= 24 ? 1174.7 : 880, togo <= 24 ? 0.09 : 0.05, 'square', togo <= 24 ? 0.09 : 0.06, undefined, 0, { at: t });
    if (togo === 0) { if (musicOn && !muted) landing(t); rest = t + 6; }
    // light swing on off-beat 16ths
    if (musicOn && !muted && t >= rest) playStep(n, t + (n % 2 ? d * 0.08 : 0), d, togo);
  }
}

/** Zero: the whole band on D, and silence. */
function landing(t: number) {
  chordIdx = 2;
  const o = { at: t, dest: musicBus };
  kick(t); noise(1.4, 0.3, 5200, 'highpass', 0, { ...o, verb: 0.7 }); bass(mtof(26), t, 0.9);
  for (const m of [62, 66, 69, 74, 78]) { tone(mtof(m), 1.1, 'sawtooth', 0.05, undefined, 0, { ...o, verb: 0.6 }); tone(mtof(m), 0.5, 'square', 0.03, undefined, 0, { ...o, verb: 0.4 }); }
}

function playStep(s: number, t: number, d: number, togo: number) {
  const i = ((s % 16) + 16) % 16;
  if (scene === 'podium') { podium(s, i, t, d); return; }
  if (s < from) { if (s < 0) { if (i % 4 === 0) kick(t); if (s >= -4) noise(0.07, 0.12 + (s + 4) * 0.04, 2000, 'bandpass', 0, { at: t, dest: musicBus, verb: 0.2 }); } return; } // the count-in
  const bar = Math.floor((s - from) / 16) & 15, rush = togo <= 80;
  const ch = rush ? LAST[5 - Math.ceil(togo / 16)]! : ((bar % 4) + 4) % 4;
  chordIdx = ch;
  const o = { at: t, dest: musicBus };
  if (scene === 'exam') { exam(ch, i, t, d, togo); return; }
  const play = scene === 'game', section = Math.floor(bar / 4); // 0 intro, 1 verse, 2 chorus, 3 chorus+
  const climb = play && mode === 'climb';
  // in the tower the band grows with the height of each student; in the other modes, with the song
  const lvl = !play ? 0 : hot || rush ? 3 : climb ? Math.max(1, Math.min(3, 1 + Math.floor(height * 3))) : section === 0 ? 1 : section === 1 ? 2 : 3;
  const full = lvl >= 2, big = lvl >= 3;

  // drums
  if (play || i % 4 === 0) {
    const kb = mode === 'kb', paint = mode === 'paint';
    if (!play || !full ? i % 4 === 0 && (!play || i === 0) : kb ? i === 0 || i === 6 || i === 10 : i % 4 === 0) kick(t);
    if (full && (i === 4 || i === 12)) {
      noise(0.16, 0.32, paint ? 1400 : 1800, 'bandpass', 0, { ...o, verb: 0.25 }); tone(190, 0.08, 'triangle', 0.12, 140, 0, o);
      if (paint) for (const w of [0.011, 0.023]) noise(0.07, 0.2, 1500, 'bandpass', w, { ...o, verb: 0.2 }); // hands clapping
    }
    if (play && i % 2 === 0) noise(0.035, i % 4 === 2 ? 0.1 : 0.05, 8000, 'highpass', 0, { ...o, pan: 0.25 });
    if (big && i % 2 === 1) noise(0.02, 0.035, 9500, 'highpass', 0, { ...o, pan: -0.3 });
    if (kb && full && (i === 7 || i === 15)) noise(0.05, 0.1, 2200, 'bandpass', 0, o); // ghost snares
    if (paint && full && i % 4 === 3) { tone(big ? 1480 : 1175, 0.05, 'sine', 0.05, big ? 1100 : 900, 0, { ...o, pan: 0.4 }); } // drops of paint
    if (big && !rush && i === 14 && bar % 4 === 3) noise(0.5, 0.12, 7000, 'highpass', 0, { ...o, verb: 0.6 }); // crash into next phrase
    if (rush && togo <= 16) noise(0.07, 0.1 + (16 - togo) * 0.014, 2000, 'bandpass', 0, { ...o, verb: 0.2 }); // the roll into zero
    if (rush && togo <= 32) noise(d * 1.1, 0.02 + (32 - togo) * 0.0022, 900 + (32 - togo) * 190, 'bandpass', 0, o); // a riser under it
  }
  // pad: a held chord per bar (side-chained)
  if (i === 0) PROG[ch]!.forEach((m, k) => pad(mtof(m + 12), t, d * 16, k));
  // bass: driving 8ths; in Knockback it jumps
  if (play && lvl >= (climb ? 2 : 2)) {
    if (mode === 'kb' && !rush) { if ([0, 3, 6, 8, 11, 14].includes(i)) bass(mtof(BASS[ch]! + (i === 3 || i === 11 ? 12 : i === 14 ? 10 : 0)), t); }
    else if (i % 2 === 0) bass(mtof(BASS[ch]! + (i % 8 === 6 ? 12 : 0)), t);
  }
  // arp: chord tones in 16ths, through the delay; up and up in the tower
  if (i % (big ? 1 : 2) === 0) {
    const notes = PROG[ch]!, k = i / (big ? 1 : 2);
    pluck(mtof(climb ? notes[k % 3]! + 12 * (1 + Math.floor(((k % 8) + 1) / 3)) : notes[k % 3]! + 24 + (i >= 8 ? 12 : 0)), t, 0.05);
  }
  // Paint War: chords on the off-beats, like a splash
  if (play && mode === 'paint' && full && i % 4 === 2) for (const m of PROG[ch]!) tone(mtof(m + 12), 0.09, 'square', 0.028, undefined, 0, { ...o, verb: 0.2 });
  // lead hook in the chorus; the menu hums it, so the tune is known before playing
  const m = HOOK[ch]![i]!;
  if (m > 0) { if (big) lead(mtof(m), t, d); else if (!play && section >= 2) pluck(mtof(m), t, 0.07); }
}

/** Pop quiz: the drums stop; a clock and a held chord while everybody thinks, and the roll at the end. */
function exam(ch: number, i: number, t: number, d: number, togo: number) {
  const o = { at: t, dest: musicBus };
  if (i === 0) PROG[ch]!.forEach((m, k) => pad(mtof(m + 12), t, d * 16, k));
  if (i % 8 === 0) bass(mtof(BASS[ch]!), t);
  if (i % 4 === 0) tone(i % 8 ? 740 : 988, 0.05, 'triangle', 0.09, undefined, 0, { ...o, verb: 0.3 });
  if (i % 4 === 2) pluck(mtof(PROG[ch]![(i >> 2) % 3]! + 24), t, 0.045);
  if (togo <= 40 && i % 4 === 0) kick(t);
  if (togo <= 16) noise(0.07, 0.08 + (16 - togo) * 0.012, 2000, 'bandpass', 0, { ...o, verb: 0.2 });
}

/** Podium: third, second and first go up on three hits (steps 2, 4 and 8), a fanfare with the hook, and then the menu's music. */
function podium(s: number, i: number, t: number, d: number) {
  const o = { at: t, dest: musicBus }, hit = (ms: number[], len: number, v: number) => { for (const m of ms) { tone(mtof(m), len, 'sawtooth', v, undefined, 0, { ...o, verb: 0.45 }); tone(mtof(m), len * 0.7, 'square', v * 0.5, undefined, 0, { ...o, verb: 0.3 }); } };
  if (s === 0) noise(0.5, 0.12, 2000, 'bandpass', 0, { ...o, verb: 0.3 });
  if (s === 2) { chordIdx = 1; hit([55, 62, 67], 0.28, 0.06); kick(t); }
  if (s === 4) { chordIdx = 3; hit([57, 64, 69, 73], 0.4, 0.06); kick(t); }
  if (s > 4 && s < 8) noise(0.08, 0.14 + (s - 4) * 0.05, 2000, 'bandpass', 0, { ...o, verb: 0.2 });
  if (s === 8) { chordIdx = 2; hit([50, 62, 66, 69, 74, 78], 1.5, 0.055); kick(t); noise(1.8, 0.28, 5200, 'highpass', 0, { ...o, verb: 0.7 }); }
  if (s < 16) return;
  // four bars of the hook with the whole band
  const bar = Math.floor(s / 16) - 1;
  if (bar >= 4) { scene = 'menu'; from = s; return playStep(s, t, d, Infinity); }
  const ch = bar % 4; chordIdx = ch;
  if (i % 4 === 0) kick(t);
  if (i === 4 || i === 12) noise(0.16, 0.3, 1600, 'bandpass', 0, { ...o, verb: 0.25 });
  if (i % 4 === 2) noise(0.05, 0.1, 8000, 'highpass', 0, { ...o, pan: 0.25 });
  if (i === 0) PROG[ch]!.forEach((m, k) => pad(mtof(m + 12), t, d * 16, k));
  if (i % 2 === 0) { bass(mtof(BASS[ch]! + (i % 8 === 6 ? 12 : 0)), t); pluck(mtof(PROG[ch]![(i / 2) % 3]! + 24), t, 0.05); }
  const m = HOOK[ch]![i]!; if (m > 0) lead(mtof(m), t, d);
}

/** Something big happens: the band steps back for a moment and returns. */
function dip(secs: number) {
  if (!ctx || !musicBus || !musicOn) return;
  const g = musicBus.gain, t = ctx.currentTime;
  g.cancelScheduledValues(t); g.setTargetAtTime(MUSIC * 0.45, t, 0.03); g.setTargetAtTime(MUSIC, t + secs * 0.6, 0.25);
}

function kick(t: number) {
  if (!ctx || !musicBus || !duck) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  env(g, t, 0.002, 0.9, 0.28);
  o.connect(g); g.connect(musicBus);
  o.start(t); o.stop(t + 0.35);
  noise(0.012, 0.25, 4000, 'highpass', 0, { at: t, dest: musicBus });
  // side-chain: dip pads + bass on every kick
  duck.gain.cancelScheduledValues(t);
  duck.gain.setValueAtTime(0.35, t);
  duck.gain.linearRampToValueAtTime(1, t + 0.22);
}

function pad(f: number, t: number, dur: number, k: number) {
  if (!ctx || !duck) return;
  const g = ctx.createGain(), lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(hot ? 3200 : 2000, t + dur * 0.5);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045, t + 0.25); g.gain.setValueAtTime(0.045, t + dur - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  for (const det of [-9, 0, 9]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det + k * 2;
    o.connect(lp); o.start(t); o.stop(t + dur + 0.05);
  }
  lp.connect(g); g.connect(duck);
  const s = ctx.createGain(); s.gain.value = 0.6; g.connect(s); s.connect(verbSend!);
}

function bass(f: number, t: number, dur = 0.2) {
  if (!ctx || !duck) return;
  const o = ctx.createOscillator(), sub = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.value = f; sub.type = 'sine'; sub.frequency.value = f / 2;
  lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(220, t + 0.16);
  env(g, t, 0.005, 0.22, dur);
  o.connect(lp); sub.connect(lp); lp.connect(g); g.connect(duck);
  o.start(t); sub.start(t); o.stop(t + dur + 0.1); sub.stop(t + dur + 0.1);
}

function pluck(f: number, t: number, vol: number) {
  if (!ctx || !musicBus) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  o.type = 'square'; o.frequency.value = f;
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(5000, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.15);
  env(g, t, 0.003, vol, 0.17);
  o.connect(lp); lp.connect(g); g.connect(musicBus);
  const s = ctx.createGain(); s.gain.value = 0.5; g.connect(s); s.connect(delaySend!);
  o.start(t); o.stop(t + 0.25);
}

function lead(f: number, t: number, d: number) {
  if (!ctx || !musicBus) return;
  const g = ctx.createGain(), lp = ctx.createBiquadFilter(), vib = ctx.createOscillator(), vg = ctx.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 3600;
  vib.frequency.value = 5.5; vg.gain.value = 6; vib.connect(vg);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d * 3.2);
  for (const [type, det] of [['sawtooth', -6], ['square', 6]] as const) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; vg.connect(o.detune);
    o.connect(lp); o.start(t); o.stop(t + d * 3.4);
  }
  vib.start(t); vib.stop(t + d * 3.4);
  lp.connect(g); g.connect(musicBus);
  const s1 = ctx.createGain(); s1.gain.value = 0.35; g.connect(s1); s1.connect(delaySend!);
  const s2 = ctx.createGain(); s2.gain.value = 0.4; g.connect(s2); s2.connect(verbSend!);
}
