/* The house band of Impostor: original tunes, synthesized live with Web Audio (no audio files).
   "sneak": the classic mode — a tiptoeing spy walk in E minor. "arcade": the videogame mode — a driving chiptune in D minor.
   Each tune has one way of being played for each moment of the game (who is the impostor, clues, discussion, vote,
   alarm…), and when a moment has a clock the music reaches zero with it. The effects (game/sfx.ts) use the same
   clock and the same key: see lib/soundtrack/pulse. */
import { Curtain, Pulse } from "@/lib/soundtrack/pulse";

export type Tune = "sneak" | "arcade";
/** full: the whole tune · hush: for thinking and talking · dark: roles and secrets · vote: a heartbeat · alarm · win / lose: how it ends */
export type Moment = "full" | "hush" | "dark" | "vote" | "alarm" | "win" | "lose";
const seq = (s: string) => s.trim().split(/\s+/);
const rep = (s: string, n: number) => Array.from({ length: n }, () => s).join(" ");

/* 16th-note grids, 64 steps (4 bars). "-" rest, "." hold. Drums: k kick, s snare/snap, h hat. */
const TUNES: Record<Tune, { bpm: number; lead: string[]; arp?: string[]; bass: string[]; drums: string[]; leadWave: OscillatorType; bassWave: OscillatorType; short?: boolean }> = {
  sneak: {
    bpm: 104,
    lead: seq(
      "- - - - E4 - - - - - G4 - E4 - - - " +
      "- - - - B4 - A#4 - A4 - - - G4 - - - " +
      "- - - - E4 - - - - - G4 - A4 - - - " +
      "B4 - - - D5 - B4 - - - A4 - G4 . . -"),
    bass: seq(
      "E2 - - - G2 - - - A2 - - - A#2 - - - " +
      "B2 - - - A#2 - - - A2 - - - G2 - - - " +
      "E2 - - - G2 - - - A2 - - - A#2 - - - " +
      "B2 - - - D3 - - - B2 - A2 - G2 - F#2 -"),
    drums: seq(rep("- - h - s - h - - - h - s - h -", 3) + " k - h - s - h - k - h - s - s h"),
    leadWave: "triangle", bassWave: "sine", short: true,
  },
  arcade: {
    bpm: 128,
    lead: seq(
      "D5 . . . - - F5 . E5 . D5 . - - A4 . " +
      "A#4 . . . - - D5 . C5 . A#4 . - - F4 . " +
      "C5 . . . - - E5 . D5 . C5 . - - G4 . " +
      "A4 . . . C#5 . . . E5 . . . A5 . . -"),
    arp: seq(
      "D4 F4 A4 D5 A4 F4 D4 F4 A4 D5 A4 F4 D4 F4 A4 F4 " +
      "A#3 D4 F4 A#4 F4 D4 A#3 D4 F4 A#4 F4 D4 A#3 D4 F4 D4 " +
      "C4 E4 G4 C5 G4 E4 C4 E4 G4 C5 G4 E4 C4 E4 G4 E4 " +
      "A3 C#4 E4 A4 E4 C#4 A3 C#4 E4 A4 E4 C#4 A4 G4 F4 E4"),
    bass: seq(
      "D2 - D2 - D2 - D2 - D2 - D2 - D2 - D3 - " +
      "A#1 - A#1 - A#1 - A#1 - A#1 - A#1 - A#1 - A#2 - " +
      "C2 - C2 - C2 - C2 - C2 - C2 - C2 - C3 - " +
      "A1 - A1 - A1 - A1 - A1 - A1 - A2 - E2 -"),
    drums: seq(rep("k - h - s - h - k - h - s - h h", 3) + " k - h - s - h - k k h - s s s s"),
    leadWave: "square", bassWave: "sawtooth",
  },
};

const BASE: Record<string, number> = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
const hz = (n: string) => {
  const m = /^([A-G]#?)(\d)$/.exec(n);
  return m ? 440 * 2 ** ((12 * (Number(m[2]) + 1) + BASE[m[1]!]! - 69) / 12) : 0;
};

/** Notes of each tune's home chord, and its scale without the notes that can clash (pitch classes, C = 0). */
const KEYS: Record<Tune, { home: number[]; ladder: number[] }> = { sneak: { home: [4, 7, 11], ladder: [4, 7, 9, 11, 2] }, arcade: { home: [2, 5, 9], ladder: [2, 5, 7, 9, 0] } };

export const pulse = new Pulse(128);
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let duck: GainNode | null = null;
let curtain: Curtain | null = null;
let noiseBuf: AudioBuffer | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let current: Tune | null = null;
let moment: Moment = "full";
let from = 0;            // step at which the moment began
let ends = 0;            // when it ends (performance.now()), 0 without a clock
let landed = false;      // its clock already reached zero
let hitAt = -1;          // step on which an answer is shown

export const keyOf = () => KEYS[current ?? "arcade"];
export function context(): AudioContext | null {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.15; duck = ctx.createGain();
      curtain = new Curtain(ctx, duck); master.connect(curtain.in); duck.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      veil();
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    return ctx;
  } catch { return null; }
}
const latency = () => Math.min(0.3, ctx?.outputLatency || ctx?.baseLatency || 0);

function note(f: number, t: number, dur: number, wave: OscillatorType, vol: number, slide = 0) {
  if (!ctx || !master || !f) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = wave; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(t: number, dur: number, vol: number, hp: number) {
  if (!ctx || !master || !noiseBuf) return;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = dur > 0.3; f.type = "highpass"; f.frequency.value = hp;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur);
}
function kick(t: number, vol = 0.8) {
  if (!ctx || !master) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2);
}
const held = (a: string[], i: number) => { let n = 1; while (a[(i + n) % a.length] === ".") n++; return n; };

function step(n: number, t: number, d: number) {
  if (!current) return;
  const tn = TUNES[current], root = current === "sneak" ? "E" : "D", short = tn.short;
  const i = (((n - from) % 64) + 64) % 64, beat = i % 4 === 0, togo = pulse.goal ? pulse.goalN - n : Infinity, last = togo <= 16;
  if (togo === 0) { landing(t); landed = true; return; }
  if (moment === "win" || moment === "lose") { if (ending(n - from, t, d)) return; }
  if (n === hitAt) { landing(t); hitAt = -1; }
  const m = moment === "win" || moment === "lose" ? "hush" : moment;
  const l = tn.lead[i]!, b = tn.bass[i]!, a = tn.arp?.[i], dr = tn.drums[i];
  const lead = m === "full" && togo > 0, bass = m !== "vote", drums = m === "full" || m === "alarm";
  if (lead && hz(l)) note(hz(l), t, short ? 0.16 : d * held(tn.lead, i) * 0.95, tn.leadWave, short ? 0.16 : 0.08);
  if (a && hz(a) && (m === "full" || m === "alarm" || (m === "dark" && i % 2 === 0))) note(hz(a), t, d * 0.9, "triangle", m === "dark" ? 0.07 : 0.05);
  if (bass && hz(b) && (m !== "dark" || i % 8 === 0) && (m !== "hush" || short || i % 8 === 0)) note(hz(b), t, short ? 0.3 : d * (m === "hush" || m === "dark" ? 6 : 1.6), m === "hush" || m === "dark" ? "sine" : tn.bassWave, short ? 0.34 : m === "hush" || m === "dark" ? 0.3 : 0.12);
  if (drums) {
    if (dr === "k") kick(t);
    else if (dr === "s") noise(t, short ? 0.05 : 0.13, short ? 0.22 : 0.3, short ? 2400 : 1200);
    else if (dr === "h") noise(t, 0.035, 0.09, 7000);
  } else if (m === "hush" && i % 8 === 4) noise(t, 0.04, 0.1, 5000);
  // roles and secrets: one low note that trembles, and a bell far away
  if (m === "dark" && i % 32 === 0) for (const x of [2, 3]) note(hz(root + x), t, d * 30, "sine", 0.16);
  if (m === "dark" && i % 16 === 12) note(hz(root + "6"), t, 0.5, "sine", 0.05);
  // the vote: a heartbeat, faster at the end, under a note that does not move
  if (m === "vote") {
    if (i % 16 === 0) { note(hz(root + "2"), t, d * 15, "triangle", 0.2); note(hz(root + "4"), t, d * 15, "sine", 0.05); }
    const every = togo <= 80 ? 8 : 16; if (i % every === 0) kick(t, 1); if (i % every === 3) kick(t, 0.6);
  }
  // the alarm: two notes that take turns on the beat
  if (m === "alarm" && i % 8 === 0) { const hi = i % 16 === 0; note(hz(hi ? "A5" : "F5"), t, d * 7.5, "square", 0.05, hz(hi ? "G5" : "E5")); }
  // the clock of the last ten seconds: two ticks a second, and a roll into zero
  if (togo <= 80 && m !== "dark" && beat) note(togo % 8 === 0 ? 1760 : 1175, t, 0.04, "square", togo % 8 === 0 ? 0.16 : 0.07);
  if (last) noise(t, 0.05, 0.05 + (16 - togo) * 0.014, 1600);
}
/** The clock reaches zero: one chord, open and dry. */
function landing(t: number) {
  kick(t, 1); noise(t, 0.9, 0.22, 4500);
  const sneak = current === "sneak";
  for (const n of sneak ? ["E2", "E3", "B3", "G4", "D5"] : ["D2", "D3", "A3", "F4", "D5"]) note(hz(n), t, 1.1, sneak ? "triangle" : "square", n[1] === "2" ? 0.3 : 0.07);
}
/** The end of the match: two bars that go up (the crew wins) or fall (the impostor does). True while they play. */
function ending(k: number, t: number, d: number) {
  if (k >= 40) return false;
  const up: Record<number, string[]> = { 0: ["D5"], 2: ["F#5"], 4: ["A5"], 6: ["D6"], 10: ["A5"], 12: ["D3", "A3", "D5", "F#5", "D6"] };
  const down: Record<number, string[]> = { 0: ["A4", "F4"], 4: ["G#4", "D4"], 8: ["G4", "C#4"], 12: ["D2", "D3", "F3", "A3", "D4"] };
  const win = moment === "win", now = (win ? up : down)[k];
  if (now) for (const n of now) note(hz(n), t, k === 12 ? d * 20 : d * (win ? 2.4 : 4), win ? "square" : "sawtooth", k === 12 ? 0.08 : 0.12);
  if (win ? k < 12 && k % 2 === 0 : k < 12 && k % 4 === 0) noise(t, 0.06, 0.16, 1800);
  if (k === 12) { kick(t, 1); noise(t, 1.2, 0.2, 4500); }
  return true;
}

function schedule() {
  if (!ctx || !current) return;
  if (pulse.t < ctx.currentTime - 0.3) pulse.skip(ctx.currentTime + 0.05);
  while (pulse.t < ctx.currentTime + 0.12) { const { n, t, d } = pulse.take(); if (n >= from && !(landed && ends && performance.now() < ends + 1500)) step(n, t, d); }
}

/** Which tune plays, or silence. */
export function playTune(tune: Tune | null) {
  if (!tune) { if (timer != null) { clearInterval(timer); timer = null; } current = null; pulse.stop(); return; }
  if (!context() || !ctx) return;
  if (current !== tune) { current = tune; pulse.bpm = TUNES[tune].bpm; pulse.start(ctx.currentTime + 0.06); from = 0; head(); }
  if (timer == null) { if (!pulse.on) pulse.start(ctx.currentTime + 0.06); timer = setInterval(schedule, 40); }
}
/** The moment of the game, and when its clock reaches zero (performance.now(), 0 = no clock). */
export function setMoment(m: Moment, end = 0) {
  const fresh = m !== moment || (end && Math.abs(end - ends) > 1500) || (!end && !!ends);
  const shown = fresh && m === "full" && moment === "vote"; // the vote is over: the answer comes in with the band
  moment = m; ends = end; landed = landed && !fresh;
  veil();
  if (fresh && ctx && pulse.on) {
    pulse.free();
    // the new part comes in on the next beat; an ending does not wait
    if (m === "win" || m === "lose") { pulse.start(ctx.currentTime + 0.04); from = 0; } else from = Math.ceil(pulse.n / 4) * 4;
    if (shown) hitAt = from;
  }
  head();
}
/** Point the music at the end of the moment. */
function head() {
  if (!ctx || !pulse.on || !ends) return;
  const left = (ends - performance.now()) / 1000;
  if (left > 1.2) pulse.land(ctx.currentTime + left - latency(), { slack: 0.12 });
}
/** People talk or read: the music goes to the back of the room. */
function veil() { curtain?.close(moment === "hush" || moment === "vote", moment === "vote" ? 0.8 : 0.6, moment === "vote" ? 2500 : 1400); }
/** A big effect: the music steps back for a moment. */
export function dip(secs: number) {
  if (!ctx || !duck) return;
  const g = duck.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.3, t, 0.03); g.setTargetAtTime(1, t + secs, 0.25);
}
