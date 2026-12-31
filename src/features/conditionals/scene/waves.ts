/* The river surface. One table of waves drives both the CPU (so the raft floats)
   and the GLSL generated from it (so the drawn water is the same water).
   Metres, seconds, Y up, river running towards +Z, mean surface y = 0.

   `flow` goes from 0 (gate closed, calm) to 1 (gate open, strong). It blends two
   sets of waves with fixed frequencies, so it can change at any speed without the
   surface jumping. Every frequency is a whole number of cycles per WAVE_PERIOD:
   the clock can be wrapped there with no seam and floats keep their precision. */

export const WAVE_PERIOD = 600;
const G = 9.81;
const TAU = Math.PI * 2;

interface Wave { kx: number; kz: number; w: number; a: number; p: number }
/** length (m), heading from +Z (rad), amplitude (m), phase, drift with the current (m/s). */
function wave(length: number, heading: number, a: number, p: number, drift: number): Wave {
  const k = TAU / length;
  const kx = +(Math.sin(heading) * k).toFixed(5), kz = +(Math.cos(heading) * k).toFixed(5);
  const cycles = Math.round(((Math.sqrt(G * k) + drift * kz) * WAVE_PERIOD) / TAU);
  return { kx, kz, w: (cycles * TAU) / WAVE_PERIOD, a, p };
}
const CALM: Wave[] = [
  wave(5.6, 0.35, 0.026, 0.4, 0.25), wave(3.7, -0.8, 0.019, 2.1, 0.25), wave(2.5, 1.25, 0.012, 4.0, 0.25),
  wave(1.7, -0.25, 0.008, 1.2, 0.25), wave(1.15, 2.3, 0.004, 5.2, 0.25),
];
const STRONG: Wave[] = [
  wave(6.8, 0.16, 0.062, 1.0, 2.1), wave(4.6, -0.42, 0.048, 3.3, 2.1), wave(3.1, 0.58, 0.036, 0.2, 2.1),
  wave(2.2, -0.75, 0.024, 5.0, 2.1), wave(1.5, 0.3, 0.015, 2.6, 2.1), wave(1.05, -1.1, 0.008, 4.4, 2.1),
];
/** Waves that stay in place where the current meets the gate, the bridge and the net. */
interface Standing { z: number; width: number; k: number; a: number; p: number; bend: number }
const STANDING: Standing[] = [
  { z: -13.6, width: 2.0, k: 2.9, a: 0.11, p: 0.6, bend: 0.5 },
  { z: -6.6, width: 1.7, k: 2.6, a: 0.085, p: 0.0, bend: 0.9 },
  { z: 8.1, width: 1.3, k: 3.4, a: 0.075, p: 1.1, bend: 1.3 },
];
/** The surface never leaves ±WAVE_MAX around its level. */
export const WAVE_MAX = Math.max(CALM.reduce((s, w) => s + w.a, 0), STRONG.reduce((s, w) => s + w.a, 0) + 0.11);

export const waveTime = (t: number) => ((t % WAVE_PERIOD) + WAVE_PERIOD) % WAVE_PERIOD;

/** Fills [height, dh/dx, dh/dz]. */
export function waveSample(x: number, z: number, t: number, flow: number, out: [number, number, number] | number[] = [0, 0, 0]) {
  const T = waveTime(t);
  let h = 0, dx = 0, dz = 0;
  const run = (set: Wave[], gain: number) => {
    if (gain <= 0) return;
    for (const q of set) {
      const f = q.kx * x + q.kz * z - q.w * T + q.p;
      const c = Math.cos(f) * q.a * gain;
      h += Math.sin(f) * q.a * gain;
      dx += c * q.kx;
      dz += c * q.kz;
    }
  };
  run(CALM, 1 - flow);
  run(STRONG, flow);
  if (flow > 0) for (const s of STANDING) {
    const u = (z - s.z) / s.width;
    const env = Math.exp(-u * u) * s.a * flow;
    const f = s.k * z + s.bend * Math.cos(x * 0.8) + s.p;
    h += env * Math.sin(f);
    dx -= env * Math.cos(f) * s.bend * 0.8 * Math.sin(x * 0.8);
    dz += env * (Math.cos(f) * s.k - (Math.sin(f) * 2 * u) / s.width);
  }
  out[0] = h; out[1] = dx; out[2] = dz;
  return out;
}
const scratch = [0, 0, 0];
/** Height of the water over its mean level, in metres. */
export const waveHeight = (x: number, z: number, t: number, flow: number) => waveSample(x, z, t, flow, scratch)[0];
/** Unit normal of the water. */
export function waveNormal(x: number, z: number, t: number, flow: number): { x: number; y: number; z: number } {
  const s = waveSample(x, z, t, flow, scratch);
  const l = 1 / Math.hypot(s[1], 1, s[2]);
  return { x: -s[1] * l, y: l, z: -s[2] * l };
}

const n = (v: number) => { const s = String(+v.toFixed(8)); return /[.e]/.test(s) ? s : `${s}.`; };
const add = (q: Wave) => `f=(${n(q.kx)})*x+(${n(q.kz)})*z-(${n(q.w)})*T+(${n(q.p)}); c=cos(f)*${n(q.a)}; g+=vec3(sin(f)*${n(q.a)},c*(${n(q.kx)}),c*(${n(q.kz)}));`;
/** The same surface for shaders: `waveSample` gives height and both slopes. Needs highp. */
export const WAVE_GLSL = /* glsl */ `
vec3 waveSample(float x, float z, float t, float flow){
  float T=mod(t,${n(WAVE_PERIOD)}), f, c; vec3 g=vec3(0.), sum;
  ${CALM.map(add).join('\n  ')}
  sum=g*(1.-flow); g=vec3(0.);
  ${STRONG.map(add).join('\n  ')}
  sum+=g*flow;
  float u, e;
  ${STANDING.map((s) => `u=(z-(${n(s.z)}))/${n(s.width)}; e=exp(-u*u)*${n(s.a)}*flow; f=${n(s.k)}*z+${n(s.bend)}*cos(x*.8)+${n(s.p)};
  sum+=vec3(e*sin(f), -e*cos(f)*${n(s.bend * 0.8)}*sin(x*.8), e*(cos(f)*${n(s.k)}-sin(f)*2.*u/${n(s.width)}));`).join('\n  ')}
  return sum;
}
float waveHeight(float x, float z, float t, float flow){ return waveSample(x,z,t,flow).x; }
vec3 waveNormal(float x, float z, float t, float flow){ vec3 s=waveSample(x,z,t,flow); return normalize(vec3(-s.y,1.,-s.z)); }
`;
