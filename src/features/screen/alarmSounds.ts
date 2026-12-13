import { audio } from './util';

/**
 * Loud, looping alarm sounds for the classroom timer, synthesized with Web Audio
 * (no audio files, so nothing to license or download). Each sound runs through a
 * soft clipper and a compressor so it is as loud as the device allows without
 * harsh digital overload.
 */
export type AlarmSound = 'bell' | 'siren' | 'beep';
export type AlarmVolume = 'normal' | 'loud' | 'max';

export const ALARM_SOUNDS: { value: AlarmSound; label: string }[] = [
  { value: 'bell', label: 'Alarm bell' },
  { value: 'siren', label: 'Siren' },
  { value: 'beep', label: 'Digital beep' },
];

export const ALARM_VOLUMES: { value: AlarmVolume; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'loud', label: 'Loud' },
  { value: 'max', label: 'Max' },
];

const GAIN: Record<AlarmVolume, number> = { normal: 0.4, loud: 0.7, max: 1 };
/** Seconds one cycle of each sound lasts (sound + pause). */
const PERIOD: Record<AlarmSound, number> = { bell: 1.6, siren: 1.2, beep: 1 };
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

/**
 * Starts a looping alarm. Returns a function that stops it.
 * `cycles` limits how many repetitions play (used for the preview button).
 */
export function startAlarm(sound: AlarmSound = 'bell', volume: AlarmVolume = 'max', cycles = Infinity): () => void {
  const c = audio();
  if (!c) return () => {};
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
    const maxCycles = Math.min(cycles, Math.ceil(MAX_SECONDS / period));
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
        timer = setTimeout(stop, Math.max(0, (next - c.currentTime) * 1000) + 100);
        return;
      }
      timer = setTimeout(pump, (period * 1000) / 2);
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
      const t = c!.currentTime;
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
