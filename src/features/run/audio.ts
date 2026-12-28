/* English Run — synthesized sound effects and a song played live (Web Audio, no files).
   The song has a part for each moment: the run (it gains instruments and tempo with the speed), the question after a
   fall and the end. What the player does sounds at once, on a note of the chord that is playing, and the notes that
   follow fall on the beat (lib/soundtrack/pulse). It steps back while a gate has to be read and while a word is said. */
import { Curtain, Pulse, hz, rung, tune } from '@/lib/soundtrack/pulse';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let curtain: Curtain | null = null;
const load = (k: string, d: boolean) => { try { const v = localStorage.getItem(k); return v === null ? d : v === '1'; } catch { return d; } };
const save = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* ignore */ } };
export const prefs = { sfx: load('run:sfx', true), music: load('run:music', true), voice: load('run:voice', true) };
export function setPref(k: keyof typeof prefs, v: boolean) {
  prefs[k] = v;
  save('run:' + k, v);
  if (k === 'music') { if (v) { if (wanted) startMusic(wanted); } else halt(); }
}

function ac() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.8;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.32; curtain = new Curtain(ctx, master); musicBus.connect(curtain.in);
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return ctx;
  } catch { return null; }
}
export function unlock() { ac(); }

function tone(f: number, at: number, dur: number, type: OscillatorType, vol: number, slide = 0, out?: AudioNode) {
  const c = ac(); if (!c || !master) return;
  const t = Math.max(c.currentTime, at);
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out ?? master);
  o.start(t); o.stop(t + dur + 0.03);
}
let noiseBuf: AudioBuffer | null = null;
function noise(at: number, dur: number, vol: number, freq: number, type: BiquadFilterType = 'highpass', out?: AudioNode) {
  const c = ac(); if (!c || !master) return;
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = Math.max(c.currentTime, at);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out ?? master);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
const now = () => ac()?.currentTime ?? 0;

/** Pitch classes of the chord that is playing. */
const chord = () => (pulse.on ? CHORDS[chordIdx]! : CHORDS[2]!).map((m) => m % 12);
/** The chord from `from` (MIDI) up: the first note now, the rest on the sixteenths of the song. */
function run(from: number, count: number, dur: number, type: OscillatorType, vol: number, grid = 1) { pulse.run(now(), count, grid).forEach((t, i) => tone(rung(i, from, chord()), t, dur, type, vol)); }

let coinStreak = 0, coinAt = 0;
export const sfx = {
  /** A row of coins climbs the scale. */
  coin() {
    if (!prefs.sfx) return;
    const t = now();
    coinStreak = t - coinAt < 0.35 ? Math.min(coinStreak + 1, 10) : 0;
    coinAt = t;
    const f = rung(coinStreak, 84, PENTA);
    tone(f, t, 0.09, 'square', 0.05); tone(f * 1.5, t + 0.05, 0.14, 'square', 0.045);
  },
  jump() { if (prefs.sfx) { tone(tune(330, chord()), now(), 0.18, 'triangle', 0.14, 2); noise(now(), 0.12, 0.05, 2000); } },
  slide() { if (prefs.sfx) noise(now(), 0.35, 0.12, 900, 'bandpass'); },
  land() { if (prefs.sfx) { noise(now(), 0.08, 0.08, 400, 'lowpass'); tone(110, now(), 0.08, 'sine', 0.12, 0.6); } },
  lane() { if (prefs.sfx) noise(now(), 0.12, 0.05, 3000, 'bandpass'); },
  crash() { if (prefs.sfx) { noise(now(), 0.6, 0.35, 300, 'lowpass'); tone(tune(160, chord()), now(), 0.5, 'sawtooth', 0.12, 0.3); } },
  bump() { if (prefs.sfx) { tone(220, now(), 0.14, 'square', 0.1, 0.6); noise(now(), 0.1, 0.12, 600, 'lowpass'); } },
  power() { if (prefs.sfx) run(72, 5, 0.18, 'triangle', 0.1); },
  shield() { if (prefs.sfx) { tone(tune(1200, chord()), now(), 0.4, 'sine', 0.12, 0.5); noise(now(), 0.3, 0.12, 1500); } },
  good() { if (prefs.sfx) run(79, 4, 0.26, 'triangle', 0.13); },
  bad() { if (prefs.sfx) { const [a, b] = pulse.run(now(), 2, 2); tone(tune(330, chord()), a!, 0.22, 'sawtooth', 0.08, 0.7); tone(tune(247, chord()), b!, 0.3, 'sawtooth', 0.08, 0.7); } },
  horn() { if (prefs.sfx) { const t = pulse.snap(now(), 2); tone(rung(0, 67, chord()), t, 0.5, 'sawtooth', 0.05); tone(rung(1, 67, chord()), t, 0.5, 'sawtooth', 0.04); } },
  tick() { if (prefs.sfx) tone(1568, now(), 0.04, 'square', 0.04); },
  go() { if (prefs.sfx) [392, 523, 659].forEach((f, i) => tone(f, now() + i * STEP, 0.2, 'triangle', 0.12)); },
};

/** Say the word (English voice) when a gate is answered. */
export function say(text: string) {
  if (!prefs.voice || typeof speechSynthesis === 'undefined') return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = 1.0; u.volume = 0.9;
    const v = (speechSynthesis.getVoices() ?? []).find((x) => x.lang.startsWith('en'));
    if (v) u.voice = v;
    talking = true; veil();
    u.onend = u.onerror = () => { talking = false; veil(); };
    setTimeout(() => { talking = false; veil(); }, 2500); // (some phones never say that they finished)
    speechSynthesis.speak(u);
  } catch { /* ignore */ }
}

/* ---------------------------------------------------------------- music */
// 128 BPM, 4 chords (vi–IV–I–V in C), drums + bass + plucked arpeggio, and the tune on top; scheduled a bit ahead.
const BPM = 128, STEP = 60 / BPM / 4;
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
const PENTA = [0, 2, 4, 7, 9];
/** The tune: eight bars, two for each breath. 0 = rest. */
const TUNE = [
  [76, 0, 0, 74, 0, 72, 0, 0, 69, 0, 0, 0, 72, 0, 74, 0], [77, 0, 0, 76, 0, 72, 0, 0, 69, 0, 0, 0, 0, 0, 69, 71],
  [72, 0, 0, 76, 0, 79, 0, 0, 76, 0, 0, 0, 74, 0, 72, 0], [74, 0, 0, 71, 0, 67, 0, 0, 71, 0, 0, 0, 74, 0, 0, 0],
  [76, 0, 0, 74, 0, 72, 0, 0, 76, 0, 0, 0, 79, 0, 81, 0], [81, 0, 0, 79, 0, 77, 0, 0, 72, 0, 0, 0, 77, 0, 76, 0],
  [79, 0, 0, 76, 0, 72, 0, 0, 76, 0, 0, 0, 74, 0, 76, 0], [74, 0, 0, 0, 71, 0, 0, 0, 74, 0, 0, 0, 79, 0, 0, 0],
];
/** run · ask: the question after a fall · over: the last chords, and then a calm version while the result is read */
type Part = 'run' | 'ask' | 'over';
const pulse = new Pulse(BPM);
let timer: ReturnType<typeof setInterval> | null = null;
let part: Part = 'run', wanted: Part | null = null, chordIdx = 2;
let talking = false, gate = false;
export let musicRate = 1;
export function setMusicIntensity(k: number) { musicRate = k; }
/** A gate with a question is coming: the song makes room for reading it. */
export function setReading(on: boolean) { if (on !== gate) { gate = on; veil(); } }
function veil() { curtain?.close(talking || gate, talking ? 0.45 : 0.62, talking ? 1200 : 2600); }

function schedule() {
  const c = ac(); const bus = musicBus; if (!c || !bus) return;
  if (pulse.t < c.currentTime - 0.3) pulse.skip(c.currentTime + 0.05); // the tab slept
  while (pulse.t < c.currentTime + 0.15) {
    // the faster the run, the faster the song (up to 140), a bar at a time
    if (pulse.n % 16 === 0) pulse.tempo(part === 'run' ? BPM + Math.round(Math.max(0, Math.min(1, musicRate - 0.8)) * 12) : BPM);
    const { n, t, d } = pulse.take();
    const togo = pulse.goal ? pulse.goalN - n : Infinity;
    if (togo === 0) { noise(t, 0.6, 0.2, 3500, 'highpass', bus); tone(110, t, 0.5, 'sine', 0.5, 0.4, bus); }
    if (togo > 0 && togo <= 16) noise(t, 0.05, 0.05 + (16 - togo) * 0.01, 1600, 'highpass', bus); // the roll into zero
    play(n, t, d, bus);
  }
}
function play(n: number, t: number, d: number, bus: GainNode) {
  const s = n % 16, bar = Math.floor(n / 16), k = part === 'over' ? n : -1;
  if (k >= 0 && k < 32) { // the end of the run: F, G and home
    const hits: Record<number, [number, number[]]> = { 0: [1, [53, 65, 69, 72]], 6: [3, [55, 67, 71, 74]], 12: [2, [36, 48, 60, 64, 67, 72, 76]] }, h = hits[k];
    if (h) { chordIdx = h[0]; h[1].forEach((m) => tone(hz(m), t, k === 12 ? 1.6 : 0.4, m < 50 ? 'triangle' : 'square', m < 50 ? 0.2 : 0.04, 0, bus)); tone(150, t, 0.18, 'sine', 0.5, 0.33, bus); noise(t, k === 12 ? 1 : 0.16, 0.16, 3500, 'highpass', bus); }
    return;
  }
  const ci = bar % 4, ch = CHORDS[ci]!; chordIdx = ci;
  const calm = part !== 'run';
  if (s === 0) ch.forEach((m) => tone(hz(m + 12), t, d * 14, 'sine', calm ? 0.045 : 0.025, 0, bus));
  if (calm) {
    if (s % 8 === 0) tone(hz(ch[0]! - 24), t, d * 7, 'triangle', 0.2, 0, bus);
    if (part === 'ask') { if (s % 4 === 0) tone(s % 8 ? 1047 : 1319, t, 0.05, 'triangle', 0.07, 0, bus); if (s === 0 || s === 3) tone(120, t, 0.16, 'sine', 0.4, 0.4, bus); }
    else if (s % 4 === 2) tone(hz(ch[(s >> 2) % 3]! + 12), t, d * 3, 'triangle', 0.05, 0, bus);
    return;
  }
  const chorus = bar % 16 >= 8, first = bar < 4;
  if (s === 0 && bar % 8 === 0 && bar) noise(t, 0.9, 0.12, 5000, 'highpass', bus);
  if (s % 4 === 0) tone(150, t, 0.18, 'sine', 0.5, 0.33, bus);
  if (s === 4 || s === 12) noise(t, 0.16, 0.22, 1800, 'highpass', bus);
  if (bar % 8 === 7 && s >= 12) noise(t, 0.08, 0.1 + (s - 12) * 0.03, 1500, 'highpass', bus); // a roll into the next part
  if (s % 2 === 0) noise(t, 0.04, s % 4 === 2 ? 0.08 : 0.04, 8000, 'highpass', bus);
  if (chorus && s % 2 === 1) noise(t, 0.02, 0.03, 9500, 'highpass', bus);
  if (s % 4 === 2 || s === 0) tone(hz(ch[0]! - 24), t, d * 1.8, 'triangle', 0.22, 0, bus);
  if (chorus && s % 4 === 0 && s) tone(hz(ch[0]! - 12), t, d * 1.2, 'triangle', 0.14, 0, bus);
  if (musicRate > 0.5) { const m = ch[[0, 1, 2, 1][s % 4]!]! + (s >= 8 ? 12 : 0); tone(hz(m), t, d * 1.4, 'square', chorus ? 0.022 : 0.035, 0, bus); }
  // the tune: first alone, then doubled in the chorus
  const m = TUNE[bar % 8]![s]!;
  if (m && !first) { let len = 1; while (s + len < 16 && !TUNE[bar % 8]![s + len]) len++; tone(hz(m), t, d * Math.min(len, 5), 'square', chorus ? 0.055 : 0.04, 0, bus); if (chorus) tone(hz(m - 12), t, d * Math.min(len, 5), 'sawtooth', 0.025, 0, bus); }
}
/** `endsIn`: seconds of a clock that the part has to reach with its last beat. */
export function startMusic(p: Part = 'run', endsIn = 0) {
  wanted = p;
  if (!prefs.music) return;
  const c = ac(); if (!c) return;
  part = p; gate = false; veil();
  pulse.bpm = BPM; pulse.start(c.currentTime + 0.05); held = 0;
  if (endsIn) pulse.land(c.currentTime + endsIn);
  if (!timer) timer = setInterval(schedule, 40);
}
function halt() { if (timer) { clearInterval(timer); timer = null; } pulse.stop(); }
export function stopMusic() { wanted = null; halt(); }
/** Pause: the song waits where it is. */
export function holdMusic(on: boolean) {
  if (!timer && !held) return;
  if (on && timer) { clearInterval(timer); timer = null; held = pulse.n; pulse.stop(); }
  else if (!on && held) { const c = ac(), n = held; held = 0; if (c && wanted && prefs.music) { pulse.start(c.currentTime + 0.05, n - (n % 4)); timer = setInterval(schedule, 40); } }
}
let held = 0;
