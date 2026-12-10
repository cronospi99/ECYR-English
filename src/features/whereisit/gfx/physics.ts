/**
 * "Where Is It?" 3D — física ligera y cosmética (sin librerías). Cada objeto suelto es un cuerpo con posición,
 * velocidad, inclinación (balanceo) y aplastamiento. Al soltarlo cae con gravedad sobre su superficie de reposo,
 * rebota un poco, frena por fricción y se balancea hasta asentarse EXACTAMENTE en la pose que resolvió layout.ts
 * (la que valida relations.ts): la física nunca cambia el resultado. La corrección viaja en arco balístico.
 */
import type { Rest, Support } from './layout';

export type V = [number, number, number];
export type Mode = 'rest' | 'fall' | 'arc' | 'held' | 'hover';
export interface Body {
  p: V; v: V;
  /** tilt about x and z (radians) and their angular velocities */
  tx: number; tz: number; wx: number; wz: number;
  /** squash (1 = none) and its rate */
  sq: number; sv: number;
  mode: Mode; target: Rest;
  /** arc state */
  arc?: { from: V; v0: V; T: number; t: number; g: number };
  /** where the held object should be (pointer) */
  hold?: V;
  t: number;
  bounces: number;
}

const supportFloats = (s: Support) => s === 'air' || s === 'water';

export function newBody(target: Rest, from?: V): Body {
  return { p: from ? [...from] : [target.x, target.y, target.z], v: [0, 0, 0], tx: 0, tz: 0, wx: 0, wz: 0, sq: 1, sv: 0, mode: from ? 'fall' : 'rest', target, t: 0, bounces: 0 };
}

/** Gravity scaled to the object's size so a cat and a car fall with the same snappy feel. */
const gOf = (b: Body) => 26 * Math.max(0.15, b.target.s);

/** Start falling from the current position onto a (new) target. */
export function drop(b: Body, target: Rest) {
  b.target = target;
  b.mode = supportFloats(target.support) ? 'hover' : 'fall';
  b.arc = undefined;
  b.hold = undefined;
  b.bounces = 0;
}

/** Ballistic hop from where it is to a new target (the correction "glide", toggling behind / in front). */
export function arcTo(b: Body, target: Rest, reduced: boolean) {
  b.target = target;
  b.hold = undefined;
  const from: V = [...b.p];
  const d = Math.hypot(target.x - from[0], target.z - from[2], target.y - from[1]);
  const T = reduced ? 0.28 : Math.max(0.45, Math.min(0.95, 0.4 + (d / Math.max(0.2, target.s)) * 0.08));
  const g = reduced ? 0 : gOf(b) * 0.55;
  // v0 so that p(T) = target with constant gravity on y
  const v0: V = [(target.x - from[0]) / T, (target.y - from[1] + 0.5 * g * T * T) / T, (target.z - from[2]) / T];
  b.arc = { from, v0, T, t: 0, g };
  b.mode = 'arc';
  b.bounces = 0;
}

export function hold(b: Body, at: V) {
  b.hold = at;
  b.mode = 'held';
}

const spring = (x: number, v: number, k: number, c: number, dt: number) => {
  const a = -k * x - c * v;
  const nv = v + a * dt;
  return [x + nv * dt, nv] as const;
};

/** Advances one body. Returns true while it still moves (the render loop keeps running). */
export function step(b: Body, dt: number, reduced: boolean): boolean {
  b.t += dt;
  const tg = b.target;
  const s = Math.max(0.05, tg.s);
  switch (b.mode) {
    case 'rest':
      b.p = [tg.x, tg.y, tg.z]; b.tx = b.tz = b.wx = b.wz = 0; b.sq = 1; b.sv = 0;
      return false;
    case 'held': {
      const h = b.hold ?? [tg.x, tg.y, tg.z];
      const k = reduced ? 1 : 1 - Math.exp(-dt * 22);
      const nv: V = [(h[0] - b.p[0]) * k / Math.max(dt, 1e-3), (h[1] - b.p[1]) * k / Math.max(dt, 1e-3), (h[2] - b.p[2]) * k / Math.max(dt, 1e-3)];
      b.p = [b.p[0] + (h[0] - b.p[0]) * k, b.p[1] + (h[1] - b.p[1]) * k, b.p[2] + (h[2] - b.p[2]) * k];
      b.v = nv;
      // inertia: lean into the movement
      const lean = reduced ? 0 : 0.045 / s;
      const wantZ = Math.max(-0.5, Math.min(0.5, -nv[0] * lean)), wantX = Math.max(-0.5, Math.min(0.5, nv[2] * lean * 0.6 - nv[1] * lean * 0.2));
      [b.tz, b.wz] = spring(b.tz - wantZ, b.wz, 160, 14, dt); b.tz += wantZ;
      [b.tx, b.wx] = spring(b.tx - wantX, b.wx, 160, 14, dt); b.tx += wantX;
      b.sq = 1; b.sv = 0;
      return true;
    }
    case 'arc': {
      const a = b.arc!;
      a.t = Math.min(a.T, a.t + dt);
      const t = a.t;
      b.p = [a.from[0] + a.v0[0] * t, a.from[1] + a.v0[1] * t - 0.5 * a.g * t * t, a.from[2] + a.v0[2] * t];
      b.v = [a.v0[0], a.v0[1] - a.g * t, a.v0[2]];
      if (!reduced) { b.tz = -Math.sin((t / a.T) * Math.PI) * 0.35 * Math.sign(a.v0[0] || 1); b.tx = 0; }
      if (t >= a.T) {
        b.arc = undefined;
        if (reduced) { b.mode = 'rest'; return step(b, 0, reduced); }
        b.p = [tg.x, tg.y, tg.z];
        b.mode = supportFloats(tg.support) ? 'hover' : 'fall';
        b.wz = -b.tz * 6; // keep spinning a little after landing
      }
      return true;
    }
    case 'fall':
    case 'hover': {
      const floats = b.mode === 'hover';
      if (reduced) {
        const k = 1 - Math.exp(-dt * 18);
        b.p = [b.p[0] + (tg.x - b.p[0]) * k, b.p[1] + (tg.y - b.p[1]) * k, b.p[2] + (tg.z - b.p[2]) * k];
        b.tx = b.tz = 0; b.sq = 1;
        if (Math.hypot(tg.x - b.p[0], tg.y - b.p[1], tg.z - b.p[2]) < s * 0.004) { b.mode = 'rest'; return step(b, 0, reduced); }
        return true;
      }
      // horizontal: critically damped spring (friction) towards the rest spot
      const w = 13;
      for (const i of [0, 2] as const) {
        const x = b.p[i] - [tg.x, tg.y, tg.z][i]!;
        const [nx, nv] = spring(x, b.v[i], w * w, 2 * w, dt);
        b.p[i] = [tg.x, tg.y, tg.z][i]! + nx;
        b.v[i] = nv;
      }
      if (floats) {
        const [ny, nv] = spring(b.p[1] - tg.y, b.v[1], 120, 12, dt);
        b.p[1] = tg.y + ny; b.v[1] = nv;
      } else {
        const g = gOf(b);
        if (b.p[1] > tg.y || b.v[1] > 0) {
          b.v[1] -= g * dt;
          b.p[1] += b.v[1] * dt;
        }
        if (b.p[1] <= tg.y) {
          b.p[1] = tg.y;
          const impact = -b.v[1];
          if (impact > s * 1.2 && b.bounces < 3) {
            b.v[1] = impact * 0.36; // restitution
            b.bounces++;
            b.sv -= impact / s * 0.9; // squash on impact
            b.wz += (Math.random() - 0.5) * impact / s * 0.9 + b.v[0] / s * 0.4;
            b.wx += (Math.random() - 0.5) * impact / s * 0.6 - b.v[2] / s * 0.3;
          } else b.v[1] = 0;
        }
      }
      // wobble and squash springs
      [b.tx, b.wx] = spring(b.tx, b.wx, 220, 9, dt);
      [b.tz, b.wz] = spring(b.tz, b.wz, 220, 9, dt);
      [b.sq, b.sv] = ((): [number, number] => { const [x, v] = spring(b.sq - 1, b.sv, 420, 16, dt); return [1 + x, v]; })();
      const settled = Math.hypot(b.p[0] - tg.x, b.p[2] - tg.z) < s * 0.003 && Math.abs(b.p[1] - tg.y) < s * 0.003 && Math.abs(b.v[1]) < s * 0.05
        && Math.abs(b.tx) + Math.abs(b.tz) < 0.004 && Math.abs(b.wx) + Math.abs(b.wz) < 0.05 && Math.abs(b.sq - 1) < 0.004 && Math.abs(b.sv) < 0.05;
      if (settled && !floats) { b.mode = 'rest'; return step(b, 0, reduced); }
      if (settled && floats) { b.p = [tg.x, tg.y, tg.z]; b.v = [0, 0, 0]; b.tx = b.tz = 0; return false; }
      return true;
    }
  }
}
