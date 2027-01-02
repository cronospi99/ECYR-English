/* The conductor: one Web Audio player for a game's music and effects, so both share a clock.

   - Music comes in "cues" (loops, or one-off pieces) composed at a fixed tempo. `play` starts a cue at an
     exact moment of the page clock (performance.now()), now or later, and the one before gives way there.
     Whatever starts late (file still loading, sound just unlocked, computer asleep) enters at the point where
     it should already be, so music and screen stay together.
   - Effects are slices of one file (the sheet). `hit` plays one at an exact moment, or on the next
     subdivision of the beat that is sounding.
   - The delay of the speakers (when the browser reports it) is taken off, so what is heard lands on what is seen.
   - Browsers only allow sound after a tap: call `unlock` from one. Nothing is downloaded before `load`.

   The files and their map (score.json) are written by scripts/soundtrack (see the README there). */
export interface Score {
  bpm: number;
  /** Seconds: a click that marks the real start of each file (never heard), and where the music begins. */
  mark: number; head: number;
  cues: Record<string, { src: string; beats: number; intro?: number; shot?: boolean }>;
  effects: string;
  /** Effect name → [start, length] in seconds inside the sheet. */
  sheet: Record<string, number[]>;
  /** The few effects that a student's phone needs, in a small file of their own. */
  pocket?: { effects: string; sheet: Record<string, number[]> };
}
/** The score as a student's phone needs it: its own effects and no music (the projector has it). */
export const pocketOf = (s: Score): Score => (s.pocket ? { ...s, ...s.pocket, cues: {} } : s);
export interface PlayOpts {
  /** When beat 0 (or `from`) sounds, in performance.now() time. Default: now. */
  at?: number;
  /** Start on another beat: 4 skips the first bar, -1 begins with the pick-up at the end of the loop. */
  from?: number;
  /** A later moment that must fall on the first beat of a bar: the cue starts on the beat that makes it so. */
  barAt?: number;
  /** Nothing on screen depends on it (a cover): it waits for the sound to be allowed and then begins at its first note,
      instead of entering where it should be. Only its own file is downloaded. */
  fresh?: boolean;
}
export interface HitOpts {
  at?: number;
  /** Wait for the next multiple of this many beats of the music (0.25 = sixteenths). Ignored without music. */
  grid?: number;
  vol?: number;
  /** Seconds skipped at the start of the effect. */
  skip?: number;
  /** Music level while it sounds (0 = silence, 1 = untouched). Such effects can be cut short with `hush`. */
  duck?: number;
}
interface Voice { cue: string; src: AudioBufferSourceNode; gain: GainNode; start: number; zero: number; perf: number; /** Player time at which it starts to leave. */ until: number }
type Want = { cue: string; at: number; beat: number; fresh?: boolean };

const BAR = 4;
/** Subdivisions this close behind (seconds) still count as "now": the ear forgives them, a late hit it doesn't. */
const LATE = 0.045;
/** One player for every conductor made with `share`: games with a soundtrack per theme change bands without opening
    another AudioContext each time (browsers allow only a few). */
let pool: AudioContext | null = null, poolUsers = 0;

export class Conductor {
  readonly beat: number;
  private C: AudioContext | null = null;
  private music!: GainNode; private low!: GainNode; private duck!: GainNode; private fx!: GainNode;
  private files = new Map<string, Promise<{ b: AudioBuffer; head: number } | null>>();
  private ready = new Map<string, { b: AudioBuffer; head: number }>();
  private voices: Voice[] = [];
  private wants: Want[] = [];
  private stings: { src: AudioBufferSourceNode; gain: GainNode; end: number }[] = [];
  private slots = new Map<string, number>();
  private on = { music: true, fx: true };
  private users = 0;
  private subs = new Set<() => void>();
  private score: Score; private base: string; private vol: { music: number; fx: number };
  private share: boolean; private rest: boolean; private lowTo = 1; private warm?: () => AudioContext | null;

  constructor(score: Score, base: string, vol = { music: 0.6, fx: 0.75 }, o: { share?: boolean; /** Silence while the page is hidden. */ rest?: boolean; /** A player already allowed to sound by the tap that opened the game (prime.ts). */ warm?: () => AudioContext | null } = {}) { this.score = score; this.base = base; this.vol = { ...vol }; this.share = !!o.share; this.rest = !!o.rest; this.warm = o.warm; this.beat = 60_000 / score.bpm; }

  /* ---------------------------------------------------------------- sound on and off */
  /** Keep the band available while a screen is mounted. `loud` ignores the mute switch of iPhones (projector).
      `skip` names the taps that must not wake it. */
  open(loud = false, skip?: (e: Event) => boolean) {
    this.users++; if (this.share) poolUsers++;
    const wake = (e: Event) => { if (!skip?.(e)) this.unlock(); };
    const evs = ['pointerdown', 'touchend', 'keydown'] as const;
    evs.forEach((e) => addEventListener(e, wake, { passive: true, capture: true }));
    const vis = () => { if (!this.C) return; if (!document.hidden) this.unlock(); else if (this.rest) void this.C.suspend().catch(() => {}); };
    document.addEventListener('visibilitychange', vis);
    if (loud) try { const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) s.type = 'playback'; } catch { /* not supported */ }
    this.unlock();
    return () => {
      evs.forEach((e) => removeEventListener(e, wake, { capture: true }));
      document.removeEventListener('visibilitychange', vis);
      if (this.share) poolUsers--;
      if (--this.users > 0) return;
      this.stop(0.25); this.hush();
      setTimeout(() => { if (this.share ? !poolUsers : !this.users) void this.C?.suspend().catch(() => {}); }, 400);
    };
  }
  /** Creates or resumes the player; it only succeeds after a tap, and then the music enters where it should be. */
  unlock() {
    try {
      if (!this.C) {
        const c = this.C = (this.share ? pool : this.warm?.()) || new AudioContext({ latencyHint: 'interactive' }), lim = c.createDynamicsCompressor(), g = () => c.createGain();
        lim.threshold.value = -4; lim.knee.value = 3; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.12;
        if (this.share) pool = c;
        this.music = g(); this.low = g(); this.duck = g(); this.fx = g(); this.low.gain.value = this.lowTo;
        this.music.gain.value = this.on.music ? this.vol.music : 0; this.fx.gain.value = this.on.fx ? this.vol.fx : 0;
        this.music.connect(this.low); this.low.connect(this.duck); this.duck.connect(lim); this.fx.connect(lim); lim.connect(c.destination);
        const woke = () => { if (c.state === 'running') this.resync(); this.subs.forEach((f) => f()); };
        if (this.share) c.addEventListener('statechange', woke); else c.onstatechange = woke;
      }
      if (this.C.state !== 'running') void this.C.resume().catch(() => {});
    } catch { this.C = null; /* no Web Audio: the game works in silence */ }
  }
  get running() { return this.C?.state === 'running'; }
  /** Tells when the browser allows the sound or takes it away. */
  watch(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f); }; }
  setMusic(on: boolean) { this.on.music = on; this.fade(this.music, on ? this.vol.music : 0); if (on) { this.wants.forEach((w) => void this.load(w.cue)); this.resync(); } else if (this.C) this.leave(this.C.currentTime + 0.12, 0.06); }
  setFx(on: boolean) { this.on.fx = on; this.fade(this.fx, on ? this.vol.fx : 0); }
  /** Volumes of the player (a game with its own sliders). */
  setVol(v: { music?: number; fx?: number }) { Object.assign(this.vol, v); if (this.on.music) this.fade(this.music, this.vol.music); if (this.on.fx) this.fade(this.fx, this.vol.fx); }
  /** Keeps the music at a level until told otherwise (1 = normal): somebody reads aloud, a voice says a word. */
  dip(level: number, s = 0.12) { this.lowTo = level; this.fade(this.low, level, s); }
  private fade(g: GainNode | undefined, v: number, s = 0.04) { if (g && this.C) { g.gain.cancelScheduledValues(this.C.currentTime); g.gain.setTargetAtTime(v, this.C.currentTime, s); } }

  /* ---------------------------------------------------------------- files */
  /** Downloads cues (and always the effects) ahead of time. */
  load(...cues: string[]) { return Promise.all(['', ...cues].map((c) => this.file(c))); }
  private file(cue: string) {
    const had = this.files.get(cue);
    if (had) return had;
    const p = (async () => {
      try {
        const r = await fetch(this.base + (cue ? this.score.cues[cue]!.src : this.score.effects));
        if (!r.ok) throw new Error(String(r.status));
        const data = await r.arrayBuffer();
        // decoding needs no tap; an offline context works even before the player exists
        const b = await (this.C ?? new OfflineAudioContext(2, 1, 44100)).decodeAudioData(data), f = { b, head: this.findMark(b) + this.score.head - this.score.mark };
        this.ready.set(cue, f);
        if (cue) this.wants.filter((w) => w.cue === cue).forEach((w) => this.enter(w));
        return f;
      } catch { this.files.delete(cue); return null; /* offline: tried again next time */ }
    })();
    this.files.set(cue, p);
    return p;
  }
  /** Where the click is: decoders add 0 to 50 ms of silence of their own. */
  private findMark(b: AudioBuffer) {
    const d = b.getChannelData(0), n = Math.min(d.length, Math.round((this.score.head - 0.03) * b.sampleRate));
    let at = 0, top = 0;
    for (let i = 0; i < n; i++) { const v = Math.abs(d[i]!); if (v > top) { top = v; at = i; } }
    return top > 0.2 ? at / b.sampleRate : this.score.mark;
  }

  /* ---------------------------------------------------------------- clocks */
  /** Player time at which a sound must start to be heard at `perf`. */
  private when(perf: number) { const c = this.C!; return c.currentTime + (perf - performance.now()) / 1000 - Math.min(0.3, c.outputLatency || c.baseLatency || 0); }
  /** Moment (performance.now()) of the next multiple of `grid` beats, at least `wait` ms from now. */
  next(grid: number, wait = 0) {
    const t = performance.now() + wait, v = this.sounding(), z = v?.perf;
    if (z == null) return t;
    const g = grid * this.beat;
    return z + Math.ceil((t - z) / g - 1e-6) * g;
  }
  /** The cue that sounds now (or should: the clock keeps going with the music off). */
  private sounding() { const now = performance.now(); let w: Want | null = null; for (const x of this.wants) if (x.at <= now + 5) w = x; return w ? { cue: w.cue, perf: w.at - w.beat * this.beat } : null; }
  get playing() { return this.sounding()?.cue ?? null; }
  /** The last cue asked for, whether it sounds already, waits for its moment or for the first tap. */
  get due() { return this.wants[this.wants.length - 1]?.cue ?? null; }

  /* ---------------------------------------------------------------- music */
  play(cue: string, o: PlayOpts = {}) {
    const def = this.score.cues[cue]; if (!def) return;
    const at = o.at ?? performance.now();
    let beat = o.from ?? 0;
    if (beat < 0) beat += def.beats;
    if (o.barAt != null) { const gap = (o.barAt - at) / this.beat; beat += (((-gap) % BAR) + BAR) % BAR; if (BAR - (beat % BAR) < 0.02) beat = Math.round(beat); }
    if (this.wants.some((w) => w.cue === cue && Math.abs(w.at - at) < 25 && w.beat === beat)) return; // already playing or planned
    // everything planned from this moment on is replaced
    this.wants = this.wants.filter((w) => w.at < at - 1);
    const now = performance.now(), past = this.wants.filter((w) => w.at <= now);
    this.wants = [...past.slice(-1), ...this.wants.filter((w) => w.at > now)];
    const w: Want = { cue, at, beat, fresh: o.fresh };
    this.wants.push(w);
    if (this.on.music) void (o.fresh ? this.file(cue) : this.load(cue));
    this.enter(w);
  }
  /** Changes to a version of the same music with more or fewer players, on the next multiple of `grid` beats and without
      losing its place: both cues must have the same length and tune. */
  swap(cue: string, grid = 4) {
    const z = this.sounding(), last = this.wants[this.wants.length - 1]; if (last?.cue === cue) return;
    if (!z) { this.play(cue); return; }
    const at = this.next(grid), b = Math.round(((at - z.perf) / this.beat) * 1000) / 1000;
    this.play(cue, { at, from: b % this.score.cues[cue]!.beats });
  }
  private enter(w: Want) {
    const c = this.C, f = this.ready.get(w.cue);
    if (!c || c.state !== 'running' || !this.on.music || !f || !this.wants.includes(w)) return;
    if (w.fresh) { w.fresh = false; w.at = performance.now() + 30 + Math.min(0.3, c.outputLatency || c.baseLatency || 0) * 1000; }
    const def = this.score.cues[w.cue]!, spb = this.beat / 1000, t = this.when(w.at), now = c.currentTime + 0.012, late = Math.max(0, now - t), start = Math.max(now, t);
    const i = this.wants.indexOf(w), heir = this.wants[i + 1];
    if (heir && this.when(heir.at) <= now) return; // its time is over
    let pos = w.beat * spb + late;
    const intro = (def.intro ?? 0) * spb, end = def.beats * spb;
    if (def.shot) { if (pos > f.b.duration - f.head - 0.1) { this.leave(start, 0.15); return; } }
    else if (pos >= end) pos = intro + ((pos - intro) % (end - intro));
    this.leave(start, 0.09);
    const src = c.createBufferSource(), gain = c.createGain();
    src.buffer = f.b;
    if (!def.shot) { src.loop = true; src.loopStart = f.head + intro; src.loopEnd = f.head + end; }
    // on the beat it enters at once; in the middle of a phrase it fades in
    gain.gain.setValueAtTime(0.0001, start); gain.gain.exponentialRampToValueAtTime(1, start + (late > 0.08 ? 0.35 : 0.006));
    src.connect(gain); gain.connect(this.music); src.start(start, f.head + pos);
    const v: Voice = { cue: w.cue, src, gain, start, zero: start - pos, perf: w.at, until: Infinity };
    this.voices.push(v);
    src.onended = () => { this.voices = this.voices.filter((x) => x !== v); src.disconnect(); gain.disconnect(); };
    if (heir) this.leave(this.when(heir.at), 0.09, v);
  }
  /** Voices give way at time `t`; the ones planned for later are cancelled. A finished piece keeps its last echo. */
  private leave(t: number, tau: number, only?: Voice) {
    for (const v of only ? [only] : this.voices) {
      const def = this.score.cues[v.cue]!;
      if (v.start >= t - 0.001) { try { v.src.stop(); } catch { /* not started */ } v.gain.disconnect(); continue; }
      if (def.shot && t >= v.zero + def.beats * this.beat / 1000 - 0.05) continue;
      v.until = Math.min(v.until, t); v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, tau / 3); try { v.src.stop(t + tau * 2.5); } catch { /* already ending */ }
    }
  }
  /** Fades the music out and forgets what was planned. */
  stop(fade = 0.15) { this.wants = []; if (this.C) { this.leave(this.C.currentTime + 0.001, fade); } }
  /** After an interruption (locked sound, a phone call, sleep) every cue enters again at its right place. */
  private resync() {
    const c = this.C; if (!c || c.state !== 'running' || !this.on.music) return;
    const now = performance.now(), cur = this.wants.filter((w) => w.at <= now + 5).slice(-1).concat(this.wants.filter((w) => w.at > now + 5));
    for (const w of cur) {
      const v = this.voices.find((x) => x.cue === w.cue && x.perf === w.at && x.until > c.currentTime + 0.2);
      if (v && Math.abs(v.zero + w.beat * this.beat / 1000 - this.when(w.at)) < 0.03) continue;
      if (v) { try { v.src.stop(); } catch { /* not started */ } v.gain.disconnect(); this.voices = this.voices.filter((x) => x !== v); }
      this.enter(w);
    }
  }

  /* ---------------------------------------------------------------- effects */
  /** Plays an effect; returns the moment it is heard, or null if it could not sound. */
  hit(name: string, o: HitOpts = {}): number | null {
    const c = this.C, s = this.score.sheet[name], f = this.ready.get('');
    if (!s) return null;
    if (!f) { void this.load(); return null; }
    if (!c || c.state !== 'running' || !this.on.fx || document.hidden) return null;
    const now = performance.now(); let at = o.at ?? now;
    if (o.grid) {
      const v = this.sounding();
      if (v) { const g = o.grid * this.beat, k = (at - v.perf) / g; at = v.perf + (k - Math.floor(k) < (LATE * 1000) / g ? Math.floor(k) : Math.ceil(k)) * g; }
      if (this.slots.get(name.replace(/\d+$/, '')) === Math.round(at)) return at; // one of each kind per slot
      this.slots.set(name.replace(/\d+$/, ''), Math.round(at));
    }
    let t = this.when(at), skip = o.skip ?? 0;
    const first = c.currentTime + 0.004;
    if (t < first) { const l = first - t; if (o.at != null && !o.grid && l > 0.06) skip += l; t = first; } // too late for its moment: join it on the way
    if (skip >= s[1]! - 0.03) return null;
    const src = c.createBufferSource(), gain = c.createGain(), len = s[1]! - skip;
    src.buffer = f.b; gain.gain.setValueAtTime(o.vol ?? 1, t); src.connect(gain); gain.connect(this.fx);
    src.start(t, f.head + s[0]! + skip, len);
    const st = { src, gain, end: t + len };
    src.onended = () => { this.stings = this.stings.filter((x) => x !== st); src.disconnect(); gain.disconnect(); };
    if (o.duck != null) {
      this.stings.push(st);
      const d = this.duck.gain; d.cancelScheduledValues(t); d.setTargetAtTime(o.duck, t, 0.015); d.setTargetAtTime(1, t + Math.max(0.2, len - 1.6), 0.22);
    }
    return at;
  }
  /** Cuts the big effects that are still sounding (the host skipped ahead) and brings the music back. */
  hush() {
    const c = this.C; if (!c || !this.stings.length) return;
    for (const s of this.stings) { s.gain.gain.setTargetAtTime(0, c.currentTime, 0.04); try { s.src.stop(c.currentTime + 0.25); } catch { /* ended */ } }
    this.stings = [];
    this.duck.gain.cancelScheduledValues(c.currentTime); this.duck.gain.setTargetAtTime(1, c.currentTime, 0.06);
  }
  /** For tests: what is sounding or planned. */
  debug() { return { state: this.C?.state ?? 'none', cur: this.C?.currentTime ?? 0, playing: this.playing, voices: this.voices.map((v) => ({ cue: v.cue, start: v.start, zero: v.zero })), wants: this.wants.map((w) => ({ ...w })), ready: [...this.ready.keys()] }; }
}
/** Date.now() moments (what the network uses) on the page clock. */
export const perfOf = (date: number) => performance.now() + (date - Date.now());
