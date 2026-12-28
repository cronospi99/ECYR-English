/* Copy of src/lib/soundtrack (conductor.ts, spin.ts and scores), written by scripts/soundtrack/build-standalone.mjs: edit those files, not this one. */
(function () {
'use strict';
try {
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
                   
/** The score as a student's phone needs it: its own effects and no music (the projector has it). */
const pocketOf = (s ) => (s.pocket ? { ...s, ...s.pocket, cues: {} } : s);
const BAR = 4;
/** Subdivisions this close behind (seconds) still count as "now": the ear forgives them, a late hit it doesn't. */
const LATE = 0.045;
/** One player for every conductor made with `share`: games with a soundtrack per theme change bands without opening
    another AudioContext each time (browsers allow only a few). */
let pool = null, poolUsers = 0;
class Conductor {
           beat ;
          C = null;
          music ; low ; duck ; fx ;
          files = new Map ();
          ready = new Map ();
          voices = [];
          wants = [];
          stings = [];
          slots = new Map ();
          on = { music: true, fx: true };
          users = 0;
          score ; base ; vol ;
          share ; rest ; lowTo = 1;
  constructor(score , base , vol = { music: 0.6, fx: 0.75 }, o = {}) { this.score = score; this.base = base; this.vol = { ...vol }; this.share = !!o.share; this.rest = !!o.rest; this.beat = 60_000 / score.bpm; }
  /* ---------------------------------------------------------------- sound on and off */
  /** Keep the band available while a screen is mounted. `loud` ignores the mute switch of iPhones (projector). */
  open(loud = false) {
    this.users++; if (this.share) poolUsers++;
    const wake = () => { this.unlock(); };
    const evs = ['pointerdown', 'touchend', 'keydown'] ;
    evs.forEach((e) => addEventListener(e, wake, { passive: true, capture: true }));
    const vis = () => { if (!this.C) return; if (!document.hidden) this.unlock(); else if (this.rest) void this.C.suspend().catch(() => {}); };
    document.addEventListener('visibilitychange', vis);
    if (loud) try { const s = (navigator ).audioSession; if (s) s.type = 'playback'; } catch { /* not supported */ }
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
        const c = this.C = (this.share && pool) || new AudioContext({ latencyHint: 'interactive' }), lim = c.createDynamicsCompressor(), g = () => c.createGain();
        lim.threshold.value = -4; lim.knee.value = 3; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.12;
        if (this.share) pool = c;
        this.music = g(); this.low = g(); this.duck = g(); this.fx = g(); this.low.gain.value = this.lowTo;
        this.music.gain.value = this.on.music ? this.vol.music : 0; this.fx.gain.value = this.on.fx ? this.vol.fx : 0;
        this.music.connect(this.low); this.low.connect(this.duck); this.duck.connect(lim); this.fx.connect(lim); lim.connect(c.destination);
        const woke = () => { if (c.state === 'running') this.resync(); };
        if (this.share) c.addEventListener('statechange', woke); else c.onstatechange = woke;
      }
      if (this.C.state !== 'running') void this.C.resume().catch(() => {});
    } catch { this.C = null; /* no Web Audio: the game works in silence */ }
  }
  get running() { return this.C?.state === 'running'; }
  setMusic(on ) { this.on.music = on; this.fade(this.music, on ? this.vol.music : 0); if (on) { this.wants.forEach((w) => void this.load(w.cue)); this.resync(); } else if (this.C) this.leave(this.C.currentTime + 0.12, 0.06); }
  setFx(on ) { this.on.fx = on; this.fade(this.fx, on ? this.vol.fx : 0); }
  /** Volumes of the player (a game with its own sliders). */
  setVol(v ) { Object.assign(this.vol, v); if (this.on.music) this.fade(this.music, this.vol.music); if (this.on.fx) this.fade(this.fx, this.vol.fx); }
  /** Keeps the music at a level until told otherwise (1 = normal): somebody reads aloud, a voice says a word. */
  dip(level , s = 0.12) { this.lowTo = level; this.fade(this.low, level, s); }
          fade(g , v , s = 0.04) { if (g && this.C) { g.gain.cancelScheduledValues(this.C.currentTime); g.gain.setTargetAtTime(v, this.C.currentTime, s); } }
  /* ---------------------------------------------------------------- files */
  /** Downloads cues (and always the effects) ahead of time. */
  load(...cues ) { return Promise.all(['', ...cues].map((c) => this.file(c))); }
          file(cue ) {
    const had = this.files.get(cue);
    if (had) return had;
    const p = (async () => {
      try {
        const r = await fetch(this.base + (cue ? this.score.cues[cue] .src : this.score.effects));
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
          findMark(b ) {
    const d = b.getChannelData(0), n = Math.min(d.length, Math.round((this.score.head - 0.03) * b.sampleRate));
    let at = 0, top = 0;
    for (let i = 0; i < n; i++) { const v = Math.abs(d[i] ); if (v > top) { top = v; at = i; } }
    return top > 0.2 ? at / b.sampleRate : this.score.mark;
  }
  /* ---------------------------------------------------------------- clocks */
  /** Player time at which a sound must start to be heard at `perf`. */
          when(perf ) { const c = this.C ; return c.currentTime + (perf - performance.now()) / 1000 - Math.min(0.3, c.outputLatency || c.baseLatency || 0); }
  /** Moment (performance.now()) of the next multiple of `grid` beats, at least `wait` ms from now. */
  next(grid , wait = 0) {
    const t = performance.now() + wait, v = this.sounding(), z = v?.perf;
    if (z == null) return t;
    const g = grid * this.beat;
    return z + Math.ceil((t - z) / g - 1e-6) * g;
  }
  /** The cue that sounds now (or should: the clock keeps going with the music off). */
          sounding() { const now = performance.now(); let w = null; for (const x of this.wants) if (x.at <= now + 5) w = x; return w ? { cue: w.cue, perf: w.at - w.beat * this.beat } : null; }
  get playing() { return this.sounding()?.cue ?? null; }
  /* ---------------------------------------------------------------- music */
  play(cue , o = {}) {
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
    const w = { cue, at, beat };
    this.wants.push(w);
    if (this.on.music) void this.load(cue);
    this.enter(w);
  }
  /** Changes to a version of the same music with more or fewer players, on the next multiple of `grid` beats and without
      losing its place: both cues must have the same length and tune. */
  swap(cue , grid = 4) {
    const z = this.sounding(), last = this.wants[this.wants.length - 1]; if (last?.cue === cue) return;
    if (!z) { this.play(cue); return; }
    const at = this.next(grid), b = Math.round(((at - z.perf) / this.beat) * 1000) / 1000;
    this.play(cue, { at, from: b % this.score.cues[cue] .beats });
  }
          enter(w ) {
    const c = this.C, f = this.ready.get(w.cue);
    if (!c || c.state !== 'running' || !this.on.music || !f || !this.wants.includes(w)) return;
    const def = this.score.cues[w.cue] , spb = this.beat / 1000, t = this.when(w.at), now = c.currentTime + 0.012, late = Math.max(0, now - t), start = Math.max(now, t);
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
    const v = { cue: w.cue, src, gain, start, zero: start - pos, perf: w.at, until: Infinity };
    this.voices.push(v);
    src.onended = () => { this.voices = this.voices.filter((x) => x !== v); src.disconnect(); gain.disconnect(); };
    if (heir) this.leave(this.when(heir.at), 0.09, v);
  }
  /** Voices give way at time `t`; the ones planned for later are cancelled. A finished piece keeps its last echo. */
          leave(t , tau , only ) {
    for (const v of only ? [only] : this.voices) {
      const def = this.score.cues[v.cue] ;
      if (v.start >= t - 0.001) { try { v.src.stop(); } catch { /* not started */ } v.gain.disconnect(); continue; }
      if (def.shot && t >= v.zero + def.beats * this.beat / 1000 - 0.05) continue;
      v.until = Math.min(v.until, t); v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, tau / 3); try { v.src.stop(t + tau * 2.5); } catch { /* already ending */ }
    }
  }
  /** Fades the music out and forgets what was planned. */
  stop(fade = 0.15) { this.wants = []; if (this.C) { this.leave(this.C.currentTime + 0.001, fade); } }
  /** After an interruption (locked sound, a phone call, sleep) every cue enters again at its right place. */
          resync() {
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
  hit(name , o = {}) {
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
    if (skip >= s[1] - 0.03) return null;
    const src = c.createBufferSource(), gain = c.createGain(), len = s[1] - skip;
    src.buffer = f.b; gain.gain.setValueAtTime(o.vol ?? 1, t); src.connect(gain); gain.connect(this.fx);
    src.start(t, f.head + s[0] + skip, len);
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
const perfOf = (date ) => performance.now() + (date - Date.now());

/* The last pins of a wheel fall on the beat. Every wheel of the class games thins out in the same way: a roll, and then
   ten pins that take longer and longer, until it stops on the hit of the music. Here is the path that takes a wheel
   exactly past those pins; the music has the same list (PINS in scripts/soundtrack/class-games/kit.py). */
/** Beats before the stop at which each of the last ten pins passes under the pointer. */
const PINS = [-4, -3.75, -3.5, -3.25, -3, -8 / 3, -7 / 3, -2, -1.5, -1];
const STEPS = 48;
/** Position of the wheel over time, measured in slices: it leaves `from`, arrives at `to` in `ms` and crosses a boundary
    between slices (a whole number) at each of the last ten pins. `beat` is what a beat of the music lasts. `soft`: it was
    almost still and picks up speed little by little. */
function pinCurve(from , to , ms , beat , soft = false) {
  const last = Math.floor(to - 0.02); // the last boundary that it crosses
  const ts = [0, ...PINS.map((p) => ms + p * beat), ms], ys = [from, ...PINS.map((_, i) => last - (PINS.length - 1 - i)), to];
  if (ts[1] <= 0 || ys[1] <= from) { // too short to fit them: a plain, soft stop
    return (t) => { const u = Math.min(1, Math.max(0, t / ms)); return from + (to - from) * (1 - (1 - u) ** 3); };
  }
  // monotone cubic (Fritsch and Carlson): it passes through every pin without ever going back
  const n = ts.length, d = [], m = new Array (n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i] ) / (ts[i + 1] - ts[i] ));
  for (let i = 1; i < n - 1; i++) { const a = ts[i] - ts[i - 1] , b = ts[i + 1] - ts[i] , p = 2 * b + a, q = b + 2 * a; m[i] = (p + q) / (p / d[i - 1] + q / d[i] ); }
  m[0] = soft ? 0 : d[0] * 1.6; m[n - 1] = 0; // it leaves fast and arrives without a jolt
  return (t) => {
    if (t <= 0) return from; if (t >= ms) return to;
    let i = 0; while (t > ts[i + 1] ) i++;
    const h = ts[i + 1] - ts[i] , u = (t - ts[i] ) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h * m[i + 1] ;
  };
}
/** The same path as a CSS timing function (for wheels that turn with a transition), for a wheel whose slices all measure the same. */
function pinEasing(from , to , ms , beat ) {
  // browsers from before 2023 do not know linear(): they keep the smooth stop, on the same hit
  if (typeof CSS === 'undefined' || !CSS.supports('transition-timing-function', 'linear(0, 1)')) return 'cubic-bezier(.16,.86,.24,1)';
  const y = pinCurve(from, to, ms, beat), head = ms + PINS[0] * beat, at = [...Array.from({ length: STEPS / 2 }, (_, i) => (head * i) / (STEPS / 2)), ...Array.from({ length: STEPS + 1 }, (_, i) => head + ((ms - head) * i) / STEPS)];
  return `linear(${at.map((t) => `${((y(t) - from) / (to - from)).toFixed(5)} ${((t / ms) * 100).toFixed(2)}%`).join(', ')})`;
}

window.Soundtrack = { Conductor, perfOf, pinCurve, pinEasing, scores: {"would-you-rather": {"bpm": 120, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.094c125a.mp3", "beats": 96}, "think": {"src": "think.c28ffbb1.mp3", "beats": 64}, "talk": {"src": "talk.fc99c8de.mp3", "beats": 32}, "hurry": {"src": "hurry.ba6eb6e4.mp3", "beats": 10, "shot": true}}, "sheet": {"freeze": [0.0, 2.8], "pop": [2.85, 1.2], "spin": [4.1, 3.9967], "thwip": [8.15, 1.0999], "tick": [9.3, 0.9981], "whoosh": [10.35, 1.492]}, "effects": "sheet.5c50d799.mp3", "end": 4}, "too-good": {"bpm": 120, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.ba987add.mp3", "beats": 64}, "play": {"src": "play.0cd8d873.mp3", "beats": 32}, "hurry": {"src": "hurry.6a518bac.mp3", "beats": 10, "shot": true}, "podium": {"src": "podium.6a00ce42.mp3", "beats": 32}}, "sheet": {"blast": [0.0, 2.7998], "caught": [2.85, 2.6], "fanfare": [5.5, 5.9996], "real": [11.55, 2.3992], "swap": [14.0, 1.9971], "tap": [16.05, 0.7984], "tick": [16.9, 0.8971], "timeup": [17.85, 2.1986], "turn": [20.1, 1.3985]}, "effects": "sheet.98aaea5b.mp3"}, "spelling-bee": {"bpm": 120, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.c17e9772.mp3", "beats": 96}, "play": {"src": "play.b38a5bb2.mp3", "beats": 64}}, "sheet": {"bad": [0.0, 1.4975], "bee": [1.55, 2.0985], "combo": [3.7, 1.8986], "count1": [5.65, 1.2976], "count2": [7.0, 1.2976], "count3": [8.35, 1.2976], "go": [9.7, 2.5989], "lose": [12.35, 3.7988], "ok1": [16.2, 1.6964], "ok2": [17.95, 1.6968], "ok3": [19.7, 1.6976], "ok4": [21.45, 1.6969], "ok5": [23.2, 1.6961], "place1": [24.95, 1.3965], "place2": [26.4, 1.3972], "place3": [27.85, 1.3971], "place4": [29.3, 1.3968], "place5": [30.75, 1.3963], "place6": [32.2, 1.3963], "place7": [33.65, 1.3962], "place8": [35.1, 1.3974], "tap": [36.55, 0.8959], "tick": [37.5, 0.8971], "win": [38.45, 3.9983]}, "effects": "sheet.2fbfd3bd.mp3"}, "cards": {"bpm": 120, "mark": 0.05, "head": 0.25, "cues": {}, "sheet": {"bronze": [0.0, 2.5987], "diamond": [2.65, 5.5972], "gold": [8.3, 4.1965], "silver": [12.55, 3.3978], "tick": [16.0, 0.9]}, "effects": "sheet.147ba539.mp3"}, "sentence-builder": {"bpm": 120, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.ba5bbe09.mp3", "beats": 96}, "play": {"src": "play.3ae67d48.mp3", "beats": 64}}, "sheet": {"bad": [0.0, 1.5], "combo": [1.55, 1.8998], "count1": [3.5, 1.2999], "count2": [4.85, 1.2999], "count3": [6.2, 1.2999], "drop": [7.55, 2.2856], "go": [9.9, 2.5995], "lose": [12.55, 3.8], "ok1": [16.4, 1.6987], "ok2": [18.15, 1.6993], "ok3": [19.9, 1.7], "ok4": [21.65, 1.6991], "ok5": [23.4, 1.6997], "place1": [25.15, 1.3988], "place2": [26.6, 1.3998], "place3": [28.05, 1.3994], "place4": [29.5, 1.3989], "place5": [30.95, 1.4], "place6": [32.4, 1.3995], "place7": [33.85, 1.399], "place8": [35.3, 1.4], "tap": [36.75, 0.8996], "tick": [37.7, 0.8971], "win": [38.65, 3.9998]}, "effects": "sheet.c30f91f7.mp3"}, "pop": {"bpm": 90, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.407a1af5.mp3", "beats": 128}, "calm": {"src": "calm.4781667d.mp3", "beats": 64}, "party": {"src": "party.a5ea5c31.mp3", "beats": 32}}, "sheet": {"bad": [0.0, 1.4637], "ball": [1.55, 2.9307], "bingo": [4.55, 2.932], "boom": [7.55, 1.5667], "join1": [9.2, 1.666], "join2": [10.95, 1.6667], "join3": [12.7, 1.6666], "land": [14.45, 2.666], "lit": [17.2, 3.3324], "mark": [20.6, 1.4667], "ok1": [22.15, 1.9656], "ok2": [24.2, 1.9661], "ok3": [26.25, 1.9665], "ok4": [28.2999, 1.9667], "pop": [30.3499, 1.1667], "spin": [31.5999, 7.5333], "tap": [39.1999, 0.8667], "tick": [40.1499, 1.0667], "unlock": [41.2999, 3.1333], "whoosh": [44.4999, 1.0443], "win": [45.5999, 7.7318]}, "effects": "sheet.5441dd42.mp3", "end": 8}, "bhangra": {"bpm": 100, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.d54f850d.mp3", "beats": 128}, "calm": {"src": "calm.377f7529.mp3", "beats": 64}, "party": {"src": "party.76266459.mp3", "beats": 32}}, "sheet": {"bad": [0.0, 1.3983], "ball": [1.45, 2.7974], "bingo": [4.3, 2.798], "boom": [7.15, 1.5], "join1": [8.7, 1.6], "join2": [10.35, 1.5984], "join3": [12.0, 1.598], "land": [13.65, 2.6], "lit": [16.3, 3.1975], "mark": [19.55, 1.4], "ok1": [21.0, 1.8985], "ok2": [22.95, 1.8987], "ok3": [24.9, 1.8993], "ok4": [26.85, 1.8983], "pop": [28.8, 1.1], "spin": [29.95, 9.4], "tap": [39.4, 0.8], "tick": [40.25, 0.9977], "unlock": [41.3, 2.9987], "whoosh": [44.35, 0.9777], "win": [45.4, 7.2]}, "effects": "sheet.8a84be90.mp3", "end": 12}, "check-up": {"bpm": 116, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.60c7a0a7.mp3", "beats": 128}, "calm": {"src": "calm.8f35cdae.mp3", "beats": 64}, "party": {"src": "party.b7162b33.mp3", "beats": 32}}, "sheet": {"bad": [0.0, 1.314], "ball": [1.4, 2.6318], "bingo": [4.1, 2.6335], "boom": [6.8, 1.4172], "join1": [8.3, 1.5166], "join2": [9.9, 1.5157], "join3": [11.5, 1.5166], "land": [13.1, 2.5166], "lit": [15.7, 3.0331], "mark": [18.8, 1.3172], "ok1": [20.2, 1.8165], "ok2": [22.1, 1.816], "ok3": [24.0, 1.8166], "ok4": [25.9, 1.8158], "pop": [27.8, 1.0172], "spin": [28.9, 8.4069], "tap": [37.4, 0.7168], "tick": [38.2, 0.9162], "unlock": [39.2, 2.8342], "whoosh": [42.1, 0.8949], "win": [43.05, 6.5373]}, "effects": "sheet.8dffc916.mp3", "end": 12}, "word-rain": {"bpm": 120, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.a60124ad.mp3", "beats": 96}, "rain1": {"src": "rain1.2c3162c1.mp3", "beats": 32}, "rain2": {"src": "rain2.f8988c6a.mp3", "beats": 32}, "rain3": {"src": "rain3.f47c6cd7.mp3", "beats": 32}}, "sheet": {"bad": [0.0, 1.5], "combo": [1.55, 1.8997], "count1": [3.5, 1.2997], "count2": [4.85, 1.2997], "count3": [6.2, 1.2997], "drop": [7.55, 1.9], "go": [9.5, 2.5994], "lose": [12.15, 3.7991], "ok1": [16.0, 1.6987], "ok2": [17.75, 1.6993], "ok3": [19.5, 1.7], "ok4": [21.25, 1.6991], "ok5": [23.0, 1.6996], "place1": [24.75, 1.3988], "place2": [26.2, 1.3998], "place3": [27.65, 1.3994], "place4": [29.1, 1.3989], "place5": [30.55, 1.3999], "place6": [32.0, 1.3993], "place7": [33.45, 1.3989], "place8": [34.9, 1.4], "tap": [36.35, 0.8995], "tick": [37.3, 0.8971], "wave": [38.25, 2.7997], "win": [41.1, 3.9988]}, "effects": "sheet.6027bf67.mp3"}, "fast-match": {"bpm": 120, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.13961cfe.mp3", "beats": 96}, "play1": {"src": "play1.79a946bc.mp3", "beats": 32}, "play2": {"src": "play2.4f150994.mp3", "beats": 32}, "play3": {"src": "play3.64c20f9e.mp3", "beats": 32}, "play4": {"src": "play4.3bcb5f96.mp3", "beats": 32}, "hurry": {"src": "hurry.7fa55d29.mp3", "beats": 20, "shot": true}}, "sheet": {"bad": [0.0, 1.5], "combo": [1.55, 1.9], "count1": [3.5, 1.3], "count2": [4.85, 1.3], "count3": [6.2, 1.3], "go": [7.55, 2.6], "lose": [10.2, 3.8], "ok1": [14.05, 1.7], "ok2": [15.8, 1.7], "ok3": [17.55, 1.7], "ok4": [19.3, 1.6997], "ok5": [21.05, 1.6998], "place1": [22.8, 1.4], "place2": [24.25, 1.4], "place3": [25.7, 1.4], "place4": [27.15, 1.4], "place5": [28.6, 1.4], "place6": [30.05, 1.4], "place7": [31.5, 1.4], "place8": [32.95, 1.4], "tap": [34.4, 0.9], "tick": [35.35, 0.8971], "win": [36.3, 4.0]}, "effects": "sheet.385c2a09.mp3"}, "circuit": {"bpm": 112, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.3b731ffc.mp3", "beats": 128}, "calm": {"src": "calm.2608c61f.mp3", "beats": 64}, "party": {"src": "party.67461086.mp3", "beats": 32}}, "sheet": {"bad": [0.0, 1.3357], "ball": [1.4, 2.6684], "bingo": [4.15, 2.6709], "boom": [6.9, 1.4357], "join1": [8.4, 1.5357], "join2": [10.0, 1.5354], "join3": [11.6, 1.5355], "land": [13.2, 2.5357], "lit": [15.8, 3.0705], "mark": [18.95, 1.3357], "ok1": [20.35, 1.8354], "ok2": [22.25, 1.8354], "ok3": [24.15, 1.8355], "ok4": [26.05, 1.8355], "pop": [27.95, 1.0357], "spin": [29.05, 8.6286], "tap": [37.7499, 0.7357], "tick": [38.5499, 0.9357], "unlock": [39.5499, 2.8712], "whoosh": [42.4999, 0.9134], "win": [43.4999, 6.6857]}, "effects": "sheet.89898a2d.mp3", "end": 12}, "roulette": {"bpm": 180, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.0a725ec3.mp3", "beats": 160}, "board": {"src": "board.99721905.mp3", "beats": 32}, "think": {"src": "think.463bb6f7.mp3", "beats": 48}, "hurry": {"src": "hurry.21cd7252.mp3", "beats": 15, "shot": true}, "results": {"src": "results.917c2564.mp3", "beats": 32}, "prize": {"src": "prize.f31a30e5.mp3", "beats": 56, "intro": 24}}, "sheet": {"aid": [0.0, 1.1333], "click": [1.2, 0.4833], "coin": [1.75, 1.3333], "jackpot": [3.15, 1.8667], "pass_": [5.1, 1.1333], "spin": [6.3, 6.0], "start": [12.35, 1.3333], "tick": [13.75, 0.6333], "time": [14.4499, 1.1333], "wrong": [15.6499, 1.3333]}, "effects": "sheet.d7915c0e.mp3", "end": 12}, "glitch-hop": {"bpm": 110, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.084b126e.mp3", "beats": 128}, "calm": {"src": "calm.baefd351.mp3", "beats": 64}, "party": {"src": "party.fd903611.mp3", "beats": 32}}, "sheet": {"bad": [0.0, 1.3454], "ball": [1.4, 2.6875], "bingo": [4.15, 2.6909], "boom": [6.9, 1.4454], "join1": [8.4, 1.5454], "join2": [10.0, 1.5454], "join3": [11.6, 1.5454], "land": [13.2, 2.5454], "lit": [15.8, 3.0909], "mark": [18.95, 1.3454], "ok1": [20.35, 1.8454], "ok2": [22.25, 1.8454], "ok3": [24.15, 1.8454], "ok4": [26.05, 1.8454], "pop": [27.95, 1.0454], "spin": [29.05, 8.7454], "tap": [37.85, 0.7454], "tick": [38.65, 0.9454], "unlock": [39.65, 2.8909], "whoosh": [42.6, 0.9231], "win": [43.6, 6.7636]}, "effects": "sheet.e374eb45.mp3", "end": 12}, "royal": {"bpm": 104, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.f1ffcb86.mp3", "beats": 128}, "calm": {"src": "calm.885daa8f.mp3", "beats": 64}, "party": {"src": "party.2c847f10.mp3", "beats": 32}}, "sheet": {"bad": [0.0, 1.3752], "ball": [1.45, 2.7514], "bingo": [4.3, 2.7534], "boom": [7.15, 1.4769], "join1": [8.7, 1.5757], "join2": [10.35, 1.5767], "join3": [12.0, 1.5762], "land": [13.65, 2.5755], "lit": [16.3, 3.1529], "mark": [19.55, 1.3769], "ok1": [21.0, 1.8764], "ok2": [22.95, 1.876], "ok3": [24.9, 1.8766], "ok4": [26.85, 1.8764], "pop": [28.8, 1.0769], "spin": [29.95, 9.1231], "tap": [39.15, 0.7769], "tick": [40.0, 0.9758], "unlock": [41.05, 2.9535], "whoosh": [44.1, 0.9546], "win": [45.15, 7.0134]}, "effects": "sheet.1a706078.mp3", "end": 12}, "diwali": {"bpm": 124, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.060e2139.mp3", "beats": 128}, "calm": {"src": "calm.a7c12977.mp3", "beats": 48}, "party": {"src": "party.e609a6f4.mp3", "beats": 32}}, "sheet": {"bad": [0.0, 1.2821], "ball": [1.35, 2.5651], "bingo": [4.0, 2.5658], "boom": [6.65, 1.3839], "join1": [8.1, 1.483], "join2": [9.65, 1.4821], "join3": [11.2, 1.4827], "land": [12.75, 2.4839], "lit": [15.3, 2.9658], "mark": [18.35, 1.2839], "ok1": [19.7, 1.7813], "ok2": [21.55, 1.7819], "ok3": [23.4, 1.7826], "ok4": [25.25, 1.782], "pop": [27.1, 0.9839], "spin": [28.15, 9.9419], "tap": [38.15, 0.6838], "tick": [38.9, 0.883], "unlock": [39.85, 2.7677], "whoosh": [42.7, 0.8615], "win": [43.65, 6.271]}, "effects": "sheet.11f2f8d3.mp3", "end": 16}, "two-truths": {"bpm": 120, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.49a026df.mp3", "beats": 96}, "write": {"src": "write.c11c9414.mp3", "beats": 32}, "vote": {"src": "vote.7876221d.mp3", "beats": 64}, "hurry": {"src": "hurry.c7a1924f.mp3", "beats": 20, "shot": true}, "reveal": {"src": "reveal.b990e62b.mp3", "beats": 16}, "talk": {"src": "talk.d7369b79.mp3", "beats": 16}, "podium": {"src": "podium.c3bdb162.mp3", "beats": 32}}, "sheet": {"cards": [0.0, 2.1998], "charge": [2.25, 8.1987], "discuss": [10.5, 2.5996], "fanfare": [13.15, 6.1987], "join1": [19.4, 1.497], "join2": [20.95, 1.4975], "join3": [22.5, 1.498], "lose": [24.05, 2.1988], "piece1": [26.3, 1.5], "piece2": [27.85, 1.5], "piece3": [29.4, 1.5], "piece4": [30.95, 1.5], "piece5": [32.5, 1.5], "reveal": [34.05, 2.7986], "sent": [36.9, 1.6965], "tap": [38.65, 0.7999], "tick": [39.5, 0.8971], "vote_in": [40.45, 1.0983], "win": [41.6, 1.6954]}, "effects": "sheet.7b971baf.mp3"}, "garden-party": {"bpm": 132, "mark": 0.05, "head": 0.25, "cues": {"theme": {"src": "theme.f734cf9a.mp3", "beats": 128}, "calm": {"src": "calm.52726c79.mp3", "beats": 64}, "party": {"src": "party.97cc617d.mp3", "beats": 32}}, "sheet": {"bad": [0.0, 1.2519], "ball": [1.35, 2.5061], "bingo": [3.95, 2.5071], "boom": [6.55, 1.3545], "join1": [8.0, 1.4537], "join2": [9.55, 1.4532], "join3": [11.1, 1.4522], "land": [12.65, 2.4538], "lit": [15.2, 2.899], "mark": [18.15, 1.2545], "ok1": [19.5, 1.7537], "ok2": [21.35, 1.7537], "ok3": [23.2, 1.7538], "ok4": [25.05, 1.7537], "pop": [26.9, 0.9545], "spin": [27.95, 9.4727], "tap": [37.5, 0.6543], "tick": [38.25, 0.8541], "unlock": [39.2, 2.7085], "whoosh": [42.0, 0.8322], "win": [42.9, 6.0356]}, "effects": "sheet.6bde1249.mp3", "end": 16}} };
} catch (e) { /* an old browser: the games keep their first sounds */ }
})();
