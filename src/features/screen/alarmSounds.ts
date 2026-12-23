import { audio } from './util';

/**
 * Loud, looping alarm sounds for the classroom timer, synthesized with Web Audio
 * (no audio files, so nothing to license or download). Each sound runs through a
 * soft clipper and a compressor so it is as loud as the device allows without
 * harsh digital overload.
 */
export type AlarmSound = 'bell' | 'siren' | 'beep' | 'nuke' | 'sizzle' | 'launch' | 'pop' | 'popcorn';
export type AlarmVolume = 'normal' | 'loud' | 'max';

export const ALARM_SOUNDS: { value: AlarmSound; label: string }[] = [
  { value: 'bell', label: 'Alarm bell' },
  { value: 'siren', label: 'Siren' },
  { value: 'beep', label: 'Digital beep' },
  { value: 'nuke', label: 'Nuclear blast' },
  { value: 'sizzle', label: 'Frying egg' },
  { value: 'launch', label: 'Rocket launch' },
  { value: 'pop', label: 'Balloon pop' },
  { value: 'popcorn', label: 'Popcorn' },
];

export const ALARM_VOLUMES: { value: AlarmVolume; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'loud', label: 'Loud' },
  { value: 'max', label: 'Max' },
];

const GAIN: Record<AlarmVolume, number> = { normal: 0.4, loud: 0.7, max: 1 };
/** Seconds one cycle of each sound lasts (sound + pause). */
const PERIOD: Record<AlarmSound, number> = { bell: 1.6, siren: 1.2, beep: 1, nuke: 8, sizzle: 4, launch: 5.2, pop: 2.6, popcorn: 2.8 };
/** Story sounds (one big ending) play a few times, not for the full 45 s. */
const MAX_CYCLES: Partial<Record<AlarmSound, number>> = { nuke: 2, sizzle: 3, launch: 2, pop: 4, popcorn: 4 };
/** True for the sound effects of the story timers (they are long, so a test plays one round). */
export const isStorySound = (s: AlarmSound) => s in MAX_CYCLES;
/** The alarm stops by itself after this long if nobody silences it. */
const MAX_SECONDS = 45;

function softClip(c: BaseAudioContext) {
  const shaper = c.createWaveShaper();
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(2.2 * x) / Math.tanh(2.2);
  }
  shaper.curve = curve;
  return shaper;
}

const noiseCache = new WeakMap<BaseAudioContext, { white: AudioBuffer; brown: AudioBuffer }>();
/** Three seconds of white and brown (deep, rumbling) noise, made once per audio context. */
function noiseBuffers(c: BaseAudioContext) {
  let n = noiseCache.get(c);
  if (!n) {
    const len = Math.floor(c.sampleRate * 3);
    const white = c.createBuffer(1, len, c.sampleRate);
    const brown = c.createBuffer(1, len, c.sampleRate);
    const w = white.getChannelData(0);
    const b = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const r = Math.random() * 2 - 1;
      w[i] = r;
      last = (last + 0.02 * r) / 1.02;
      b[i] = last * 3.5;
    }
    n = { white, brown };
    noiseCache.set(c, n);
  }
  return n;
}

/** Gain node with an envelope: points are [time offset, level]; levels ramp exponentially. */
function envelope(c: AudioContext, out: AudioNode, t: number, points: [number, number][]) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  for (const [dt, v] of points) g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), t + dt);
  g.connect(out);
  return g;
}

/** Schedules one cycle of `sound` starting at `t` into `out`. */
function cycle(c: AudioContext, out: AudioNode, sound: AlarmSound, t: number) {
  const nodes: AudioScheduledSourceNode[] = [];
  const osc = (type: OscillatorType, freq: number, g: AudioNode, start: number, end: number) => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    o.connect(g);
    o.start(start);
    o.stop(end);
    nodes.push(o);
    return o;
  };

  if (sound === 'bell') {
    // A mechanical alarm clock: a hammer striking two bells ~18 times a second.
    const ring = 1.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    const hits = Math.round(ring * 18);
    for (let i = 0; i < hits; i++) {
      const h = t + i / 18;
      g.gain.setValueAtTime(0.55, h);
      g.gain.exponentialRampToValueAtTime(0.08, h + 1 / 18 - 0.004);
    }
    g.gain.setValueAtTime(0, t + ring);
    g.connect(out);
    osc('square', 1046, g, t, t + ring + 0.02);
    osc('square', 1568, g, t, t + ring + 0.02);
    osc('triangle', 2637, g, t, t + ring + 0.02);
  } else if (sound === 'siren') {
    // Rising and falling siren.
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.6, t + 0.04);
    g.gain.setValueAtTime(0.6, t + 1.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.18);
    g.connect(out);
    const a = osc('sawtooth', 620, g, t, t + 1.2);
    a.frequency.linearRampToValueAtTime(1450, t + 0.6);
    a.frequency.linearRampToValueAtTime(620, t + 1.2);
    const b = osc('square', 310, g, t, t + 1.2);
    b.frequency.linearRampToValueAtTime(725, t + 0.6);
    b.frequency.linearRampToValueAtTime(310, t + 1.2);
  } else if (sound === 'nuke' || sound === 'sizzle' || sound === 'launch' || sound === 'pop' || sound === 'popcorn') {
    nodes.push(...story(c, out, sound, t, osc));
  } else {
    // Digital watch: four sharp beeps, then a pause.
    for (let i = 0; i < 4; i++) {
      const s = t + i * 0.14;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.7, s + 0.005);
      g.gain.setValueAtTime(0.7, s + 0.085);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.095);
      g.connect(out);
      osc('square', 2093, g, s, s + 0.1);
      osc('square', 1046, g, s, s + 0.1);
    }
  }
  return nodes;
}

type Osc = (type: OscillatorType, freq: number, g: AudioNode, start: number, end: number) => OscillatorNode;

/** The sound effects that go with the story timers (bomb, egg, rocket, balloon, popcorn). */
function story(c: AudioContext, out: AudioNode, sound: AlarmSound, t: number, osc: Osc) {
  const nodes: AudioScheduledSourceNode[] = [];
  const { white, brown } = noiseBuffers(c);
  /** Plays looping noise from `start` to `end` into `to`. */
  const noise = (buf: AudioBuffer, to: AudioNode, start: number, end: number) => {
    const s = c.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.connect(to);
    s.start(start, Math.random() * 2);
    s.stop(end);
    nodes.push(s);
    return s;
  };
  const filter = (type: BiquadFilterType, freq: number, to: AudioNode, q = 0.7) => {
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.connect(to);
    return f;
  };
  /** A short burst of noise (a crack, a click, a pop). */
  const burst = (at: number, dur: number, freq: number, vol: number, type: BiquadFilterType = 'bandpass', q = 1.2) => {
    const g = envelope(c, out, at, [
      [0.003, vol],
      [dur, 0.0005],
    ]);
    noise(white, filter(type, freq, g, q), at, at + dur + 0.02);
  };

  if (sound === 'nuke') {
    // Nuclear blast: a sharp crack, a deep falling boom, then a long rolling rumble.
    burst(t, 0.35, 900, 1, 'highpass', 0.5);
    const boom = envelope(c, out, t, [
      [0.02, 1],
      [0.6, 0.7],
      [3, 0.001],
    ]);
    const b1 = osc('sine', 95, boom, t, t + 3.1);
    b1.frequency.exponentialRampToValueAtTime(26, t + 1.8);
    const b2 = osc('triangle', 62, boom, t, t + 3.1);
    b2.frequency.exponentialRampToValueAtTime(22, t + 2);
    const roar = envelope(c, out, t, [
      [0.06, 0.95],
      [1.2, 0.7],
      [6.8, 0.001],
    ]);
    const lp = filter('lowpass', 1800, roar);
    lp.frequency.setValueAtTime(1800, t);
    lp.frequency.exponentialRampToValueAtTime(160, t + 4.5);
    noise(brown, lp, t, t + 7);
    const rumble = envelope(c, out, t, [
      [0.7, 0.75],
      [2.5, 0.6],
      [7.5, 0.001],
    ]);
    noise(brown, filter('lowpass', 140, rumble), t, t + 7.6);
    // Rolling tremolo whose depth follows the rumble, so it fades out with it.
    const lfoGain = c.createGain();
    lfoGain.gain.setValueAtTime(0, t);
    lfoGain.gain.linearRampToValueAtTime(0.3, t + 0.7);
    lfoGain.gain.exponentialRampToValueAtTime(0.0001, t + 7.4);
    lfoGain.connect(rumble.gain);
    osc('sine', 6.5, lfoGain, t, t + 7.6);
    for (let i = 0; i < 9; i++) burst(t + 0.5 + Math.random() * 2.4, 0.05 + Math.random() * 0.06, 1800 + Math.random() * 2200, 0.25);
  } else if (sound === 'sizzle') {
    // Egg: crack, crack, a kitchen-timer "ding", then a sizzling pan.
    burst(t, 0.03, 3200, 0.9, 'bandpass', 2);
    burst(t + 0.1, 0.04, 2600, 0.9, 'bandpass', 2);
    const knock = envelope(c, out, t, [
      [0.004, 0.5],
      [0.08, 0.001],
    ]);
    osc('sine', 420, knock, t, t + 0.1).frequency.exponentialRampToValueAtTime(150, t + 0.08);
    const dt = t + 0.3;
    const ding = envelope(c, out, dt, [
      [0.004, 0.55],
      [1.5, 0.001],
    ]);
    osc('sine', 1568, ding, dt, dt + 1.6);
    osc('sine', 3136, ding, dt, dt + 0.6);
    osc('sine', 2349, ding, dt, dt + 1);
    const st = t + 0.45;
    const sizz = c.createGain();
    sizz.gain.setValueAtTime(0.0001, st);
    sizz.gain.exponentialRampToValueAtTime(0.4, st + 0.25);
    for (let x = st + 0.3; x < t + 3.5; x += 0.035) sizz.gain.setValueAtTime(0.22 + Math.random() * 0.3, x);
    sizz.gain.exponentialRampToValueAtTime(0.0001, t + 3.85);
    sizz.connect(out);
    noise(white, filter('highpass', 2600, sizz), st, t + 3.9);
    for (let i = 0; i < 22; i++) burst(st + Math.random() * 3.1, 0.008 + Math.random() * 0.012, 3000 + Math.random() * 3500, 0.55);
  } else if (sound === 'launch') {
    // Rocket: ignition thump, then a roar that sweeps up as it climbs away.
    const thump = envelope(c, out, t, [
      [0.02, 0.9],
      [0.6, 0.001],
    ]);
    osc('sine', 75, thump, t, t + 0.65).frequency.exponentialRampToValueAtTime(34, t + 0.55);
    const rumble = envelope(c, out, t, [
      [0.9, 0.9],
      [3.4, 0.75],
      [4.8, 0.001],
    ]);
    const lp = filter('lowpass', 280, rumble);
    lp.frequency.setValueAtTime(280, t);
    lp.frequency.exponentialRampToValueAtTime(700, t + 3.4);
    noise(brown, lp, t, t + 4.9);
    const whoosh = envelope(c, out, t + 0.6, [
      [1.2, 0.5],
      [3.2, 0.35],
      [4.2, 0.001],
    ]);
    const bp = filter('bandpass', 300, whoosh, 0.8);
    bp.frequency.setValueAtTime(300, t + 0.6);
    bp.frequency.exponentialRampToValueAtTime(2600, t + 4.2);
    noise(white, bp, t + 0.6, t + 4.9);
  } else if (sound === 'pop') {
    // Balloon: a loud pop, a party horn and a sprinkle of confetti twinkles.
    burst(t, 0.07, 500, 1, 'highpass', 0.6);
    const thump = envelope(c, out, t, [
      [0.003, 0.8],
      [0.14, 0.001],
    ]);
    osc('sine', 170, thump, t, t + 0.16).frequency.exponentialRampToValueAtTime(60, t + 0.14);
    const ht = t + 0.22;
    const horn = envelope(c, out, ht, [
      [0.04, 0.34],
      [0.7, 0.28],
      [0.9, 0.001],
    ]);
    const lp = filter('lowpass', 2400, horn);
    const a = osc('sawtooth', 466, lp, ht, ht + 0.95);
    a.frequency.setValueAtTime(466, ht);
    a.frequency.linearRampToValueAtTime(523, ht + 0.12);
    const b = osc('square', 262, lp, ht, ht + 0.95);
    b.frequency.setValueAtTime(233, ht);
    b.frequency.linearRampToValueAtTime(262, ht + 0.12);
    const vib = c.createGain();
    vib.gain.value = 10;
    vib.connect(a.frequency);
    osc('sine', 9, vib, ht, ht + 0.95);
    for (let i = 0; i < 7; i++) {
      const at = t + 0.35 + i * 0.13 + Math.random() * 0.05;
      const g = envelope(c, out, at, [
        [0.004, 0.14],
        [0.12, 0.001],
      ]);
      osc('sine', 2000 + Math.random() * 2200, g, at, at + 0.14);
    }
  } else {
    // Popcorn: pops that start slowly and speed up, then a cheerful "ding".
    const n = 24;
    for (let i = 0; i < n; i++) {
      const at = t + 2.2 * Math.sqrt((i + Math.random() * 0.8) / n);
      burst(at, 0.018 + Math.random() * 0.02, 1100 + Math.random() * 2200, 0.6 + Math.random() * 0.4, 'bandpass', 1.5);
      const g = envelope(c, out, at, [
        [0.002, 0.22],
        [0.03, 0.001],
      ]);
      osc('sine', 600 + Math.random() * 350, g, at, at + 0.035);
    }
    const dt = t + 2.35;
    const ding = envelope(c, out, dt, [
      [0.004, 0.4],
      [0.4, 0.001],
    ]);
    osc('triangle', 1319, ding, dt, dt + 0.45);
  }
  return nodes;
}

/**
 * Starts a looping alarm. Returns a function that stops it.
 * `cycles` limits how many repetitions play (used for the preview button).
 */
export function startAlarm(sound: AlarmSound = 'bell', volume: AlarmVolume = 'max', cycles = Infinity, onEnd?: () => void): () => void {
  // A broken audio device must never break the timer: without sound, the alarm is silent.
  try {
    const c = audio();
    if (c) return play(c, sound, volume, cycles, onEnd);
  } catch {
    /* no audio */
  }
  return () => {};
}

function play(c: AudioContext, sound: AlarmSound, volume: AlarmVolume, cycles: number, onEnd?: () => void): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const live: AudioScheduledSourceNode[] = [];

  const master = c.createGain();
  const comp = c.createDynamicsCompressor();
  try {
    comp.threshold.value = -14;
    comp.knee.value = 4;
    comp.ratio.value = 12;
    comp.attack.value = 0.002;
    comp.release.value = 0.12;
    master.gain.value = GAIN[volume];
    const clip = softClip(c);
    clip.connect(comp).connect(master).connect(c.destination);

    const period = PERIOD[sound];
    const maxCycles = Math.min(cycles, MAX_CYCLES[sound] ?? Infinity, Math.ceil(MAX_SECONDS / period));
    let n = 0;
    let next = c.currentTime + 0.05;
    const pump = () => {
      if (stopped) return;
      // Keep about one cycle scheduled ahead of the clock.
      while (n < maxCycles && next < c.currentTime + period + 0.1) {
        live.push(...cycle(c, clip, sound, next));
        next += period;
        n++;
      }
      if (n >= maxCycles) {
        timer = setTimeout(() => {
          stop();
          onEnd?.();
        }, Math.max(0, (next - c.currentTime) * 1000) + 100);
        return;
      }
      timer = setTimeout(() => {
        try {
          pump();
        } catch {
          /* the audio device went away mid-alarm */
        }
      }, (period * 1000) / 2);
    };
    pump();
  } catch {
    /* no audio */
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    if (timer) clearTimeout(timer);
    try {
      const t = c.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0, t + 0.05);
      for (const s of live) {
        try {
          s.stop(t + 0.06);
        } catch {
          /* already stopped */
        }
      }
      setTimeout(() => master.disconnect(), 200);
    } catch {
      /* no audio */
    }
  }
  return stop;
}
