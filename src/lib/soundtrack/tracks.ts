/* Tracks: plays the recorded songs of a game (MP3) by bars, so that one song has a part for each moment, and
   gives its effects the clock and the chord of what is sounding. Language Defenders uses it, and English Defenders
   too (scripts/build-pulse.mjs writes the copy that public/modules needs).

   - A song is a file with a known tempo. Each scene is a list of stretches of bars that go round; a change of scene
     waits for the next bar and may enter through a build-up (`enter`).
   - `marching`: drums played live on top, for songs that have no quiet and loud halves of their own.
   - The effects come from here (`fx`): what the player does sounds at once; shots and prizes fall on the sixteenths. */
import { BAR, Curtain, Pulse, hz, rung, tune } from './pulse';

export type Scene = 'menu' | 'calm' | 'battle' | 'final';
type Cut = [number, number];
export interface Track {
  title: string; emoji: string; src: string; bpm: number;
  /** Bars in the file and seconds before the first one. */
  bars: number; lead?: number;
  /** Notes (pitch classes) of the chord in each bar, and the home chord. */
  chords: number[][]; home: number[];
  cuts: Partial<Record<Scene, Cut[]>>; enter?: Partial<Record<Scene, Cut>>;
  marching?: boolean; gain?: number;
}
interface Voice { src: AudioBufferSourceNode; g: GainNode; t: number; end: number; bar: number; v: number }

const FADE = 0.012;

export class TrackBand {
  readonly tracks: Track[];
  pulse = new Pulse(120);
  private c: AudioContext | null = null;
  private out!: GainNode; private bus!: GainNode; private duckG!: GainNode; private curtain!: Curtain; private fxBus!: GainNode; private kit!: GainNode; private noiseB!: AudioBuffer;
  private bufs = new Map<number, AudioBuffer>();
  private loading = new Map<number, Promise<AudioBuffer | null>>();
  private bad = new Set<number>();
  private voices: Voice[] = [];
  private idx = -1; private next: number | null = null;
  private queue: Cut[] = []; private pos = 0; private edge = 0;
  private wantScene: Scene = 'menu'; private scene: Scene = 'menu';
  private timer: ReturnType<typeof setInterval> | null = null;
  private vol = 0.5; private read = false; private step = 0;
  /** All songs failed to load. */
  onFail: () => void = () => {};
  constructor(tracks: Track[]) { this.tracks = tracks; }

  /** The player; only a tap may create it. */
  ctx(): AudioContext | null {
    try {
      if (!this.c) {
        const W = window as unknown as { AudioContext: typeof AudioContext; webkitAudioContext: typeof AudioContext }, c = this.c = new (W.AudioContext || W.webkitAudioContext)(), g = () => c.createGain();
        try { const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) s.type = 'playback'; } catch { /* not supported */ }
        const lim = c.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.14;
        this.out = g(); this.out.gain.value = 0.85; this.out.connect(lim); lim.connect(c.destination);
        this.bus = g(); this.bus.gain.value = this.vol; this.duckG = g(); this.duckG.connect(this.out); this.curtain = new Curtain(c, this.duckG); this.bus.connect(this.curtain.in);
        this.kit = g(); this.kit.gain.value = 0; this.kit.connect(this.bus);
        this.fxBus = g(); this.fxBus.connect(this.out);
        this.noiseB = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        if (this.read) this.curtain.close(true, 0.5, 1000);
      }
      if (this.c.state === 'suspended') void this.c.resume().catch(() => {});
      return this.c;
    } catch { return null; }
  }
  sleep() { if (this.c && this.c.state === 'running') void this.c.suspend().catch(() => {}); }

  /* ---------------------------------------------------------------- files */
  private load(i: number): Promise<AudioBuffer | null> {
    const had = this.loading.get(i); if (had) return had;
    const p = (async () => {
      try {
        const r = await fetch(this.tracks[i]!.src); if (!r.ok) throw new Error(String(r.status));
        const b = await this.c!.decodeAudioData(await r.arrayBuffer());
        this.bufs.set(i, b); return b;
      } catch { this.loading.delete(i); this.bad.add(i); return null; }
    })();
    this.loading.set(i, p); return p;
  }
  /** Only the song that plays and the next one stay in memory (each one takes about 25 MB once open). */
  private tidy() { for (const i of [...this.bufs.keys()]) if (i !== this.idx && i !== this.next) { this.bufs.delete(i); this.loading.delete(i); } }
  /** Seconds before bar 0 in what the browser decoded: some leave the 1105 samples that the MP3 encoder adds. */
  private lead(i: number) { const T = this.tracks[i]!, b = this.bufs.get(i)!; if (T.lead) return T.lead; return b.duration > (T.bars * 240) / T.bpm + 0.013 ? 1105 / 44100 : 0; }

  /* ---------------------------------------------------------------- playing */
  get playing() { return !!this.timer; }
  get current() { return this.idx; }
  /** Plays song `i` from the top of its scene (on the next bar, if another one is sounding). */
  play(i: number) {
    if (!this.ctx()) return;
    if (this.bad.size >= this.tracks.length) { this.onFail(); return; }
    this.next = i;
    void this.load(i).then((b) => {
      if (this.next !== i) return;
      if (!b) { if (this.bad.size >= this.tracks.length) this.onFail(); else { let k = i; do k = (k + 1) % this.tracks.length; while (this.bad.has(k)); this.play(k); } return; }
      if (this.timer && this.voices.length) return; // `pump` takes it at the bar
      this.begin(i, this.c!.currentTime + 0.06);
    });
    if (!this.timer) this.timer = setInterval(() => this.pump(), 60);
  }
  /** Have a song ready for later. */
  prepare(i: number) { if (this.c && !this.bufs.has(i)) void this.load(i); }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; this.next = null; this.cut(this.c?.currentTime ?? 0, 0.12); this.pulse.stop(); this.idx = -1; }
  setVolume(v: number) { this.vol = v; if (this.c) this.bus.gain.setTargetAtTime(v, this.c.currentTime, 0.05); }
  /** A question is on the screen. */
  reading(on: boolean) { if (on === this.read) return; this.read = on; if (this.c) this.curtain.close(on, 0.5, 1000); }
  /** The moment of the game; it changes on the next bar. */
  setScene(s: Scene) { this.wantScene = s; }

  private begin(i: number, t: number) {
    const T = this.tracks[i]!; this.idx = i; this.next = null;
    this.pulse = new Pulse(T.bpm); this.pulse.start(t); this.step = 0;
    this.scene = this.wantScene; this.queue = this.cutsOf(this.scene); this.pos = 0; this.edge = t;
    this.tidy(); this.pump();
  }
  private cutsOf(s: Scene, enter = false): Cut[] {
    const T = this.tracks[this.idx]!, c = T.cuts[s] ?? T.cuts.battle ?? [[0, T.bars]], e = enter ? T.enter?.[s] : undefined;
    this.loopFrom = e ? 1 : 0; return e ? [e, ...c] : c;
  }
  private loopFrom = 0;
  private pump() {
    const c = this.c; if (!c || this.idx < 0) return;
    const now = c.currentTime, bar = 240 / this.tracks[this.idx]!.bpm;
    if (this.edge < now - 1) { this.edge = now + 0.05; this.pulse.start(this.edge); this.step = 0; } // the tab slept
    // another song or another scene: from the next bar
    const swap = this.next !== null && this.next !== this.idx && this.bufs.has(this.next), scene = this.wantScene !== this.scene;
    if (swap || scene) {
      const at = this.pulse.time(Math.ceil((this.pulse.step(now + 0.08)) / BAR - 1e-6) * BAR);
      this.cut(at, FADE);
      if (swap) { this.begin(this.next!, at); return; }
      this.scene = this.wantScene; this.queue = this.cutsOf(this.scene, true); this.pos = 0; this.edge = at;
    }
    while (this.edge < now + 0.35) {
      if (this.pos >= this.queue.length) this.pos = this.loopFrom;
      const [a, b] = this.queue[this.pos++]!, len = (b - a) * bar;
      this.voice(a, this.edge, len); this.edge += len;
    }
    this.march(now);
  }
  private voice(bar: number, t: number, len: number) {
    const c = this.c!, T = this.tracks[this.idx]!, src = c.createBufferSource(), g = c.createGain(), v = this.level();
    src.buffer = this.bufs.get(this.idx)!;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.setValueAtTime(v, t + len); g.gain.linearRampToValueAtTime(0.0001, t + len + FADE);
    src.connect(g); g.connect(this.bus); src.start(t, this.lead(this.idx) + (bar * 240) / T.bpm); src.stop(t + len + FADE + 0.01);
    const x: Voice = { src, g, t, end: t + len, bar, v }; this.voices.push(x);
    src.onended = () => { this.voices = this.voices.filter((y) => y !== x); src.disconnect(); g.disconnect(); };
  }
  /** Songs without a quiet half are played softer in the quiet scenes. */
  private level() { const T = this.tracks[this.idx]!; return (T.gain ?? 1) * (T.marching && this.scene === 'calm' ? 0.68 : 1); }
  private cut(t: number, fade: number) {
    for (const v of this.voices) { v.end = Math.min(v.end, t); if (v.t >= t - 0.001) { try { v.src.stop(); } catch { /* not started */ } v.g.gain.cancelScheduledValues(0); v.g.gain.value = 0; } else { v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.v, t); v.g.gain.linearRampToValueAtTime(0.0001, t + fade); try { v.src.stop(t + fade + 0.01); } catch { /* ended */ } } }
  }
  /** Live drums over the song, louder as the fight grows. */
  private march(now: number) {
    const T = this.tracks[this.idx]!; if (!T.marching) { this.step = Math.ceil(this.pulse.step(now)); return; }
    const level = this.scene === 'final' ? 1.5 : this.scene === 'battle' ? 1 : 0; this.kit.gain.setTargetAtTime(level, now, 0.05);
    for (; this.pulse.time(this.step) < now + 0.2; this.step++) {
      const t = this.pulse.time(this.step), i = this.step % BAR; if (!level || t < now) continue;
      if (i % 8 === 0) this.boom(t, 130, 0.6); if (level > 1 && i === 14) this.boom(t, 130, 0.4);
      if (i === 4 || i === 12) this.hiss(t, 0.14, 0.3, 1700); if (i % 2 === 0) this.hiss(t, 0.03, i % 4 ? 0.09 : 0.05, 8000);
      if (level > 1 && (i === 7 || i === 10 || i >= 13)) this.hiss(t, 0.06, 0.16, 2100);
    }
  }
  private boom(t: number, f: number, v: number) { const c = this.c!, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24); o.connect(g); g.connect(this.kit); o.start(t); o.stop(t + 0.26); }
  private hiss(t: number, d: number, v: number, f: number) { const c = this.c!, s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseB; h.type = f > 5000 ? 'highpass' : 'bandpass'; h.frequency.value = f; h.Q.value = 0.7; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(h); h.connect(g); g.connect(this.kit); s.start(t, Math.random() * 0.8); s.stop(t + d + 0.01); }

  /* ---------------------------------------------------------------- effects */
  /** Pitch classes of the chord that is sounding. */
  chord(): number[] {
    const T = this.tracks[this.idx], now = this.c?.currentTime ?? 0; if (!T) return [0, 4, 7];
    const v = this.voices.find((x) => x.t <= now + 0.02 && x.end > now); if (!v) return T.home;
    return T.chords[(v.bar + Math.floor(((now + 0.02 - v.t) * T.bpm) / 240)) % T.chords.length]!;
  }
  get home() { return this.tracks[this.idx]?.home ?? [0, 4, 7]; }
  /** The music under a big effect. */
  duck(level: number, secs: number) { if (!this.c) return; const g = this.duckG.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(level, t, 0.025); g.setTargetAtTime(1, t + secs, 0.22); }
  /** Where the effects go. */
  get fx() { return this.fxBus; }
  note(m: number) { return hz(m); }
  tune(f: number) { return tune(f, this.chord()); }
  /** Note i of the chord from MIDI note `from` up. */
  rung(i: number, from: number, home = false) { return rung(i, from, home ? this.home : this.chord()); }
}
