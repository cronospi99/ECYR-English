/* Instruments and the mix. Everything is synthesized; works on a live or an offline context. */
import { mtof, rng } from './harmony';

export type Bus = 'music' | 'sfx';
export type Inst = 'strings' | 'viola' | 'upright' | 'pizz' | 'bass' | 'celesta' | 'vibes' | 'piano' | 'brass' | 'trumpet' | 'clarinet' | 'pluck' | 'prepared' | 'marimba';
export type Drum = 'ride' | 'tap' | 'hat' | 'kick' | 'rim' | 'block' | 'gear' | 'anvil';

interface Voice { start: number; end: number; bus: Bus; sustain: boolean; tag: string; kill: (t: number) => void }

/** Ceiling of the soft clipper: about -1.4 dBFS, whatever the game throws at it. */
const CEIL = 0.85;

export function createRig(c: BaseAudioContext, dest: AudioNode, seed: number) {
  const rand = rng(seed ^ 0x5eed);
  const made: AudioNode[] = [], loops: AudioScheduledSourceNode[] = [];
  const keep = <T extends AudioNode>(n: T) => { made.push(n); return n; };
  const gain = (v: number, to?: AudioNode) => { const g = keep(c.createGain()); g.gain.value = v; if (to) g.connect(to); return g; };
  const filter = (type: BiquadFilterType, f: number, q: number, to?: AudioNode) => {
    const n = keep(c.createBiquadFilter()); n.type = type; n.frequency.value = f; n.Q.value = q; if (to) n.connect(to); return n;
  };

  // master: rumble filter -> glue -> limiter -> soft ceiling
  const clip = keep(c.createWaveShaper());
  const curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 512) - 1, a = Math.abs(x), k = 0.6;
    curve[i] = Math.sign(x) * (a < k ? a : k + (CEIL - k) * Math.tanh((a - k) / (CEIL - k)));
  }
  clip.curve = curve;
  clip.connect(dest);
  const out = gain(1, gain(0.84, clip)); // output level: the game mix sits near -17 LUFS
  const limit = keep(c.createDynamicsCompressor());
  limit.threshold.value = -6; limit.knee.value = 3; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.12;
  limit.connect(out);
  const glue = keep(c.createDynamicsCompressor());
  glue.threshold.value = -20; glue.knee.value = 10; glue.ratio.value = 2.5; glue.attack.value = 0.012; glue.release.value = 0.25;
  glue.connect(limit);
  // less weight below 200 Hz, a touch more presence: room for reading and for phone speakers
  const air = filter('highshelf', 2400, 0.7, glue); air.gain.value = -4; // presence without edge
  const low = filter('lowshelf', 210, 0.7, air); low.gain.value = -4;
  const boom = filter('peaking', 175, 0.9, low); boom.gain.value = -3;
  const master = gain(0.9, filter('highpass', 48, 0.7, filter('highpass', 48, 0.7, boom)));

  // music: in -> tone filter -> gate (flare) -> duck -> volume
  const musicVol = gain(1, master);
  const duck = gain(1, musicVol);
  const gate = gain(1, duck);
  const tone = filter('lowpass', 5200, 0.5, gate);
  // the camera under water muffles music and effects alike
  const wetMusic = filter('lowpass', 18000, 0.4, tone);
  const musicIn = gain(1, wetMusic);
  const sfxVol = gain(1, master);
  const wetSfx = filter('lowpass', 18000, 0.4, sfxVol);
  const sfxIn = gain(1, wetSfx);

  // two marble rooms from seeded, darkened impulses: the great hall of the game, a closer one behind the menu door
  function room(seconds: number) {
    const L = Math.floor(c.sampleRate * seconds), ir = c.createBuffer(2, L, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < L; i++) { lp += 0.35 * (rand() * 2 - 1 - lp); d[i] = lp * (1 - i / L) ** 3; }
    }
    const v = keep(c.createConvolver());
    v.buffer = ir;
    v.connect(gain(0.5, master));
    return v;
  }
  const hall = room(2.3), closed = room(1.1);
  const musicHigh = filter('highpass', 180, 0.5);
  const toHall = gain(0, hall), toClosed = gain(0.3, closed);
  musicHigh.connect(toHall); musicHigh.connect(toClosed);
  musicVol.connect(musicHigh);
  const sfxSend = gain(0.18, hall);
  sfxVol.connect(sfxSend);

  const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1; }

  const lfo = (hz: number, depth: number) => {
    const o = c.createOscillator(), g = gain(depth);
    o.frequency.value = hz; o.connect(g); o.start(); loops.push(o); made.push(o);
    return g;
  };
  const vibrato = lfo(5.1, 7); // cents
  const tremolo = lfo(4.6, 0.28);

  const wave = (partials: number[]) => c.createPeriodicWave(new Float32Array(partials.length + 1), new Float32Array([0, ...partials]));
  const PIANO = wave([1, 0.45, 0.22, 0.1, 0.06, 0.03]);
  // bass and bass clarinet carry strong upper partials: a phone speaker cannot play the fundamental, the ear rebuilds it
  const BASS = wave([0.6, 0.7, 0.55, 0.5, 0.48, 0.42, 0.34, 0.26, 0.19, 0.13, 0.09, 0.06]);
  const REED = wave([0.65, 0.05, 0.6, 0.04, 0.62, 0.03, 0.48, 0.02, 0.34, 0.01, 0.22, 0, 0.12]);

  // looping beds: water, record crackle
  function loop(buffer: AudioBuffer, type: BiquadFilterType, f: number, q: number, level: number, to: AudioNode) {
    const s = keep(c.createBufferSource()), g = gain(level, to);
    s.buffer = buffer; s.loop = true; s.connect(filter(type, f, q, g)); s.start(); loops.push(s);
    return g;
  }
  const water = loop(noise, 'bandpass', 430, 0.8, 0, musicIn);
  const dust = c.createBuffer(1, c.sampleRate * 7, c.sampleRate);
  {
    const d = dust.getChannelData(0);
    for (let n = 0; n < 90; n++) { const at = Math.floor(rand() * (d.length - 40)), a = rand() ** 3; for (let i = 0; i < 24; i++) d[at + i] = a * (rand() * 2 - 1) * (1 - i / 24); }
  }
  const crackle = loop(dust, 'bandpass', 1700, 0.6, 0, musicIn);

  // the lamps of the gallery hum on D and A, barely there
  const hum = gain(0, musicIn);
  for (const [hz, level] of [[146.83, 1], [220, 0.5], [293.66, 0.18]] as const) {
    const o = keep(c.createOscillator());
    o.frequency.value = hz; o.connect(gain(level, hum)); o.start(); loops.push(o);
  }

  /* Plucked strings (Karplus-Strong), one buffer per note: a finger noise, then the string. */
  const strings = new Map<string, AudioBuffer>();
  function string(midi: number, secs: number, damp: number, soft: number) {
    const key = `${midi}|${secs}`;
    let b = strings.get(key);
    if (b) return b;
    const sr = c.sampleRate, N = Math.max(2, Math.round(sr / mtof(midi) - 0.5)), len = Math.floor(sr * secs);
    b = c.createBuffer(1, len, sr);
    const d = b.getChannelData(0), line = new Float32Array(N), pick = Math.max(1, Math.floor(N * 0.17));
    let lp = 0, mean = 0;
    for (let i = 0; i < N; i++) { lp += soft * (rand() * 2 - 1 - lp); line[i] = lp; }
    const raw = line.slice();
    for (let i = 0; i < N; i++) { line[i] = raw[i]! - raw[(i + N - pick) % N]!; mean += line[i]! / N; }
    let peak = 1e-6;
    for (let i = 0; i < N; i++) { line[i]! -= mean; peak = Math.max(peak, Math.abs(line[i]!)); }
    for (let i = 0, p = 0; i < len; i++, p = (p + 1) % N) {
      const v = line[p]!;
      line[p] = damp * 0.5 * (v + line[(p + 1) % N]!);
      d[i] = (v / peak) * 0.9 * Math.min(1, (len - i) / (sr * 0.03)) + (i < sr * 0.012 ? (rand() * 2 - 1) * 0.05 * (1 - i / (sr * 0.012)) : 0);
    }
    strings.set(key, b);
    return b;
  }
  function render(secs: number, f: (t: number, noise: number, high: number) => number) {
    const sr = c.sampleRate, b = c.createBuffer(1, Math.floor(sr * secs), sr), d = b.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < d.length; i++) { const n = rand() * 2 - 1; d[i] = f(i / sr, n, (n - prev) / 2) * Math.min(1, i / (sr * 0.001), (d.length - i) / (sr * 0.01)); prev = n; }
    return b;
  }
  const ring = (t: number, hz: number[]) => hz.reduce((a, f, i) => a + Math.sin(2 * Math.PI * f * t + i) / hz.length, 0);
  const kit: Record<Drum, AudioBuffer> = {
    ride: render(0.9, (t, _n, h) => (ring(t, [3120, 4370, 5230, 6640, 8120]) * 0.7 + h * 0.5) * Math.exp(-t * 5) + h * Math.exp(-t * 90)),
    tap: render(0.16, (t, n, h) => (h * 0.6 + n * 0.3) * Math.exp(-t * 34) + Math.sin(2 * Math.PI * 190 * t) * 0.35 * Math.exp(-t * 45)),
    hat: render(0.06, (t, _n, h) => h * Math.exp(-t * 90)),
    kick: render(0.22, (t) => Math.sin(2 * Math.PI * (52 * t + (60 / 35) * (1 - Math.exp(-t * 35)))) * Math.exp(-t * 17)),
    rim: render(0.07, (t, n) => (ring(t, [430, 1710]) * 1.4 + n * 0.3) * Math.exp(-t * 80)),
    block: render(0.11, (t) => ring(t, [610, 940]) * 1.6 * Math.exp(-t * 48)),
    gear: render(0.05, (t, n) => (ring(t, [1870, 2940]) + n * 0.5) * Math.exp(-t * 150)),
    anvil: render(0.35, (t, _n, h) => ring(t, [587, 1486, 2217, 3391]) * 1.3 * Math.exp(-t * 14) + h * Math.exp(-t * 200)),
  };

  const voices = new Set<Voice>();
  let tag = ''; // voices made while it is set can be let go together
  /** Voices overlapping the instant `t`. */
  const sounding = (t = c.currentTime, ahead = 0.01) => { let n = 0; for (const v of voices) if (v.start <= t + ahead && v.end > t + 0.01) n++; return n; };
  /** Music gives way first, so an answer to the player is never dropped. */
  const full = (bus: Bus, t: number) => sounding(t, 0.12) >= (bus === 'sfx' ? 38 : 30); // counts what starts just after, too

  /** Registers a voice; its nodes are disconnected when the last source ends. */
  function voice(bus: Bus, start: number, end: number, sustain: boolean, sources: AudioScheduledSourceNode[], nodes: AudioNode[], out: GainNode, untie?: () => void) {
    const v: Voice = {
      start, end, bus, sustain, tag,
      kill(t) {
        out.gain.setTargetAtTime(0, t, 0.06);
        const stop = t + 0.4;
        if (stop < v.end) { v.end = stop; sources.forEach((s) => s.stop(stop)); }
      },
    };
    voices.add(v);
    sources[0]!.onended = () => {
      voices.delete(v);
      untie?.();
      sources.forEach((s) => s.disconnect());
      nodes.forEach((n) => n.disconnect());
    };
    sources.forEach((s) => s.stop(end));
  }
  const node = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
  const osc = (t: number, type: OscillatorType | PeriodicWave, f: number, to: AudioNode, detune = 0) => {
    const o = c.createOscillator();
    if (typeof type === 'string') o.type = type as OscillatorType; else o.setPeriodicWave(type);
    o.frequency.value = f; o.detune.value = detune; o.connect(to); o.start(t);
    return o;
  };
  const flt = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => {
    const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n;
  };
  const percussive = (g: AudioParam, t: number, a: number, peak: number, dec: number) => {
    g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak, t + a);
    g.exponentialRampToValueAtTime(peak * 0.001, t + a + dec); g.linearRampToValueAtTime(0, t + a + dec + 0.02);
  };
  const held = (g: AudioParam, t: number, a: number, peak: number, dur: number, rel: number) => {
    g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak, t + Math.min(a, dur));
    g.setValueAtTime(peak, t + Math.max(dur, a)); g.linearRampToValueAtTime(0, t + Math.max(dur, a) + rel);
  };

  /** One tonal note. `dur` in seconds, `vel` 0..1, `pan` -1..1. */
  function note(inst: Inst, t: number, midi: number, dur: number, vel: number, bus: Bus = 'music', pan = 0) {
    if (full(bus, t) || vel <= 0) return;
    const f = mtof(midi);
    let into: AudioNode = bus === 'music' ? musicIn : sfxIn;
    const nodes: AudioNode[] = [];
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; p.connect(into); nodes.push(p); into = p; }
    const kill = node(1, into), amp = node(0, kill);
    nodes.push(kill, amp);
    const sources: AudioScheduledSourceNode[] = [];
    let end = t + dur, sustain = false, untie: (() => void) | undefined;
    const add = <T extends AudioNode>(n: T) => { nodes.push(n); return n; };
    const part = (type: OscillatorType | PeriodicWave, hz: number, level: number, decay: number) => {
      const g = add(node(0, amp));
      percussive(g.gain, t, 0.004, level, decay);
      sources.push(osc(t, type, hz, g));
    };
    switch (inst) {
      case 'strings': case 'viola': {
        const lp = add(flt('lowpass', inst === 'viola' ? 1800 : 1350, 0.4, amp));
        const a = inst === 'viola' ? 0.35 : 0.55;
        held(amp.gain, t, a, vel * 0.5, dur, 0.5);
        sources.push(osc(t, 'sawtooth', f, lp, -6), osc(t, 'sawtooth', f, lp, 6));
        const tied = sources.map((s) => (s as OscillatorNode).detune);
        tied.forEach((d) => vibrato.connect(d));
        untie = () => tied.forEach((d) => vibrato.disconnect(d));
        end = t + Math.max(dur, a) + 0.55; sustain = true;
        break;
      }
      case 'upright': case 'pizz': {
        const bass = inst === 'upright', lp = add(flt('lowpass', bass ? 1500 : 2400, 0.5, amp));
        lp.frequency.setValueAtTime(bass ? 1500 : 2400, t); lp.frequency.setTargetAtTime(bass ? 750 : 1100, t + 0.02, 0.12);
        const len = Math.min(dur, bass ? 1.1 : 0.5);
        held(amp.gain, t, 0.004, vel * (bass ? 1.05 : 0.6), len, 0.09);
        const s = c.createBufferSource();
        s.buffer = string(midi, bass ? 1.3 : 0.7, bass ? 0.996 : 0.993, bass ? 0.55 : 0.75);
        s.connect(lp); s.start(t); sources.push(s);
        end = t + len + 0.1;
        break;
      }
      case 'trumpet': {
        // harmon mute: two narrow formants, a scoop into the note and vibrato that arrives late
        const out2 = add(node(1, amp)), lp = add(flt('lowpass', 2300, 0.7, out2));
        const f1 = add(flt('bandpass', 1250, 3.5, lp)), f2 = add(flt('bandpass', 1900, 5, lp)), dry = add(node(0.08, lp));
        held(amp.gain, t, 0.025, vel * 2.4, dur, 0.07);
        const o = osc(t, 'sawtooth', f, f1);
        o.connect(f2); o.connect(dry);
        o.detune.setValueAtTime(-70, t); o.detune.linearRampToValueAtTime(0, t + 0.06);
        sources.push(o);
        const late = add(node(0, amp));
        late.disconnect();
        late.gain.setValueAtTime(0, t + 0.18); late.gain.linearRampToValueAtTime(2.2, t + 0.45);
        vibrato.connect(late); late.connect(o.detune);
        untie = () => vibrato.disconnect(late);
        end = t + Math.max(dur, 0.03) + 0.09;
        break;
      }
      case 'brass': case 'clarinet': {
        const lp = add(flt('lowpass', inst === 'brass' ? 1500 : 1900, 0.7, amp));
        const src = inst === 'brass' ? add(flt('bandpass', 1100, 1.1, lp)) : lp;
        held(amp.gain, t, 0.09, vel * (inst === 'brass' ? 1.1 : 0.7), dur, 0.25);
        sources.push(osc(t, inst === 'brass' ? ('sawtooth' as const) : REED, f, src));
        end = t + Math.max(dur, 0.09) + 0.3; sustain = true;
        break;
      }
      case 'bass': {
        const lp = add(flt('lowpass', 1300, 0.6, amp));
        const dec = Math.max(0.5, dur);
        percussive(amp.gain, t, 0.03, vel, dec);
        sources.push(osc(t, BASS, f, lp));
        end = t + dec + 0.08;
        break;
      }
      case 'celesta': {
        const dec = Math.min(2.2, 0.7 + dur);
        percussive(amp.gain, t, 0.003, vel, dec);
        part('sine', f, 0.8, dec); part('sine', f * 2, 0.16, dec * 0.5); part('sine', f * 4, 0.12, 0.12);
        end = t + dec + 0.08;
        break;
      }
      case 'vibes': {
        const dec = Math.min(2.8, 0.9 + dur);
        percussive(amp.gain, t, 0.008, vel, dec);
        const am = add(node(1, amp));
        tremolo.connect(am.gain);
        untie = () => { try { tremolo.disconnect(am.gain); } catch { /* already gone: the score was closed mid-note */ } };
        sources.push(osc(t, 'sine', f, am));
        part('sine', f * 4, 0.1, 0.18);
        end = t + dec + 0.08;
        break;
      }
      case 'piano': {
        const dec = Math.min(1.6, 0.35 + dur), lp = add(flt('lowpass', Math.min(4200, f * 9), 0.5, amp));
        percussive(amp.gain, t, 0.004, vel, dec);
        sources.push(osc(t, PIANO, f, lp));
        part('sine', f * 2.004, 0.28, dec * 0.5); part('sine', f * 3.014, 0.14, dec * 0.3); part('sine', f * 5.07, 0.07, 0.07);
        end = t + dec + 0.08;
        break;
      }
      case 'prepared': {
        // a piano with felt and screws on the strings: a short knock, partials out of true
        const dec = Math.min(0.7, 0.18 + dur), lp = add(flt('lowpass', 3400, 0.8, amp));
        percussive(amp.gain, t, 0.003, vel, dec);
        sources.push(osc(t, PIANO, f, lp));
        part('sine', f * 2.76, 0.3, 0.09); part('sine', f * 5.4, 0.16, 0.04); part('triangle', f * 1.006, 0.35, dec * 0.5);
        end = t + dec + 0.08;
        break;
      }
      case 'marimba': {
        // rosewood: the bar, its tuned fourth partial and the knock of the mallet; low bars ring longer
        const dec = Math.min(1.1, 0.34 + 26 / f + dur * 0.3);
        percussive(amp.gain, t, 0.002, vel, dec);
        part('sine', f, 1, dec); part('sine', f * 3.93, 0.2, dec * 0.28); part('sine', f * 9.2, 0.06, 0.03); part('triangle', f * 0.5, 0.1, 0.05);
        end = t + dec + 0.08;
        break;
      }
      case 'pluck': {
        percussive(amp.gain, t, 0.003, vel, 0.5);
        const lp = add(flt('lowpass', 2000, 0.8, amp));
        sources.push(osc(t, 'triangle', f, lp));
        end = t + 0.58;
        break;
      }
    }
    voice(bus, t, end, sustain, sources, nodes, kill, untie);
  }

  /** A hit of the band's percussion. */
  function drum(t: number, kind: Drum, vel: number, rate = 1, pan = 0) {
    if (full('music', t) || vel <= 0) return;
    const s = c.createBufferSource(), kill = node(vel, musicIn), nodes: AudioNode[] = [kill];
    s.buffer = kit[kind]; s.playbackRate.value = rate;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; p.connect(kill); s.connect(p); nodes.push(p); } else s.connect(kill);
    s.start(t);
    voice('music', t, t + kit[kind].duration / rate + 0.01, false, [s], nodes, kill);
  }

  /** Non-tonal event: filtered noise, optionally gliding. Below about 20 ms it is the "touch" of every answer. */
  function hit(t: number, type: BiquadFilterType, f0: number, q: number, peak: number, dec: number, bus: Bus = 'sfx', f1 = 0, a = 0.002) {
    if (full(bus, t) || peak <= 0) return;
    const s = c.createBufferSource(), kill = node(1, bus === 'music' ? musicIn : sfxIn), amp = node(0, kill), f = flt(type, f0, q, amp);
    s.buffer = noise; s.loop = true;
    if (f1) { f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + dec); }
    percussive(amp.gain, t, a, peak, dec);
    s.connect(f); s.start(t, rand() * 1.5);
    voice(bus, t, t + a + dec + 0.04, false, [s], [f, amp, kill], kill);
  }
  /** A body blow: a sine that falls in pitch, too short and bent to read as a note. */
  function thud(t: number, f0: number, f1: number, peak: number, dec: number, bus: Bus = 'sfx') {
    if (full(bus, t) || peak <= 0) return;
    const kill = node(1, bus === 'music' ? musicIn : sfxIn), amp = node(0, kill), o = osc(t, 'sine', f0, amp);
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dec * 0.5);
    percussive(amp.gain, t, 0.004, peak, dec);
    voice(bus, t, t + dec + 0.05, false, [o], [amp, kill], kill);
  }

  /** A drop into the channel: a tiny chirp that lands on `midi`. Ambience, far to one side. */
  function drip(t: number, midi: number, peak: number) {
    if (full('music', t)) return;
    const f = mtof(midi), kill = node(1, musicIn), amp = node(0, kill), o = osc(t, 'sine', f * 0.8, amp);
    o.frequency.setValueAtTime(f * 0.8, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.025);
    percussive(amp.gain, t, 0.003, peak, 0.12);
    voice('music', t, t + 0.16, false, [o], [amp, kill], kill);
  }

  /* The cabin on the move: motor, cable and air, built the first time a lift rides (the river never pays for it). */
  let works: { motor: AudioParam; motorGain: AudioParam; tone: AudioParam; cable: AudioParam; cableGain: AudioParam; air: AudioParam; run: AudioScheduledSourceNode[] } | null = null;
  function motor(speed: number, runaway: boolean, t: number) {
    if (!works) {
      if (speed <= 0) return;
      const o = keep(c.createOscillator()), lp = filter('lowpass', 300, 1.5), og = gain(0, sfxIn);
      o.type = 'sawtooth'; o.frequency.value = 55; o.connect(lp); lp.connect(og); o.start();
      const s = keep(c.createBufferSource()), bp = filter('bandpass', 300, 3), cg = gain(0, sfxIn);
      s.buffer = noise; s.loop = true; s.connect(bp); bp.connect(cg);
      const hp = filter('bandpass', 1500, 0.8), ag = gain(0, sfxIn);
      s.connect(hp); hp.connect(ag); s.start();
      loops.push(o, s);
      works = { motor: o.frequency, motorGain: og.gain, tone: lp.frequency, cable: bp.frequency, cableGain: cg.gain, air: ag.gain, run: [o, s] };
    }
    const v = Math.max(0, Math.min(1.6, speed)), on = v > 0.02 ? 1 : 0, to = (p: AudioParam, x: number) => p.setTargetAtTime(x, t, 0.07);
    // from D1-and-a-bit up two octaves: the motor is in the key of the tune
    to(works.motor, 55 * 2 ** (v * 1.4));
    to(works.tone, 220 + 420 * v);
    to(works.motorGain, on * (0.035 + 0.05 * Math.min(1, v)));
    to(works.cable, 220 + 520 * v);
    to(works.cableGain, on * 0.16 * Math.min(1, v));
    to(works.air, runaway ? 0.11 * Math.min(1, v) : 0);
  }

  const ramp = (p: AudioParam, v: number, t: number, tc: number) => p.setTargetAtTime(v, t, tc);

  return {
    c, note, drum, hit, thud, drip, motor, ramp, rand,
    water: water.gain, crackle: crackle.gain, hum: hum.gain,
    /** 0 = closed room (menu), 1 = the great hall. */
    space(open: boolean, t: number) { toHall.gain.setTargetAtTime(open ? 0.32 : 0, t, 0.3); toClosed.gain.setTargetAtTime(open ? 0 : 0.3, t, 0.3); },
    musicVol: musicVol.gain, sfxVol: sfxVol.gain, tone: tone.frequency, gate: gate.gain, duck: duck.gain, out: out.gain,
    sounding: () => sounding(),
    /** Runs `make` marking its voices, for `drop`. */
    tagged(name: string, make: () => void) { tag = name; try { make(); } finally { tag = ''; } },
    /** Fades out (or cancels) every voice of a tag. */
    drop(name: string, t: number) { for (const v of voices) if (v.tag === name) v.kill(t); },
    /** Cuts the highs of both buses, as heard from under water. */
    under(hz: number, t: number, tc: number) { for (const f of [wetMusic, wetSfx]) f.frequency.setTargetAtTime(hz, t, tc); },
    /** Lets go of held music notes and cancels the ones not yet started (`all`: every voice). */
    release(t: number, all = false) { for (const v of voices) if (all || (v.bus === 'music' && (v.sustain || v.start > t))) v.kill(t); },
    dispose() {
      for (const v of voices) v.kill(c.currentTime);
      loops.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } });
      made.forEach((n) => n.disconnect());
    },
  };
}
export type Rig = ReturnType<typeof createRig>;
