/**
 * Taxi Rush — the city tram (Dec 2026).
 *
 * A loop of street-running track down the middle of two avenues and two streets
 * (grid.ts TRAM_K / TRAM_J), with rounded corners, embedded rails, an overhead
 * wire on poles and two articulated trams of three cars each that run it all
 * shift long: cream and red, a raked windscreen at each end, doors, a pantograph
 * on the middle car. They ease round the corners, stop at four stops for a few
 * seconds, ring the bell and brake for the taxi or a car on the track, and climb
 * the hills like a San Francisco cable car.
 *
 * The taxi can hit them: `collide` pushes the cab out of the tram (bouncing it
 * off the tram's own motion) and reports how hard it hit; a hard hit rocks the
 * tram on its springs and stops it for a few seconds while the bell rings.
 * `blockers` are points along every tram, for the street traffic to give way to.
 */
import { BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial } from 'three';
import { Kit, hex } from './meshkit';
import { HZ, ROAD_W, TRAM_J, TRAM_K, VX, hillAt } from './grid';

/** Car length, gap between cars, half width, roof height, bogie half spacing (m). */
const SEG = 7.4, GAP = 0.5, PITCH = SEG + GAP, HALF_W = 1.18, TOP = 3.25, BOGIE = 2.7;
const NOSE = 0.42;
/** Cars per tram, trams on the loop. */
const CARS = 3, TRAMS = 2;
/** Cruise and corner speeds, acceleration and braking (m/s, m/s²). */
const CRUISE = 9.5, CORNER = 4.2, ACCEL = 1.5, BRAKE = 3.2;
/** Corner radius and the sampling step of the track (m). */
const R = 6, STEP = 0.5;
const WIRE_H = 4.75, DWELL = 5.5;

interface Piece { len: number; at(t: number): [number, number] }

export interface TramCar { mesh: Mesh; x: number; y: number; z: number; fx: number; fz: number; half: number }

interface TramState {
  s: number; v: number; dwell: number;
  /** After a hard hit: seconds stopped, and the body's sway (roll) on its springs. */
  hitT: number; roll: number; rollV: number;
  bellT: number;
  /** The stop it last waited at (not braked for again until it has left it behind). */
  done: number;
  cars: TramCar[];
}

export class Tram {
  readonly group = new Group();
  /** Points along every tram (every half car), for the street traffic to give way to. */
  readonly blockers: { x: number; z: number }[] = [];
  /** The trams' cars, placed each frame (collisions, tests). */
  readonly trams: TramState[] = [];
  /** Set when a tram rang its bell this frame (the mode plays it near the taxi). */
  bell: { x: number; z: number } | null = null;

  private readonly px: Float32Array;
  private readonly pz: Float32Array;
  private readonly py: Float32Array;
  readonly length: number;
  /** Arc-length ranges of the four corners, and the four stops. */
  private readonly corners: [number, number][] = [];
  private readonly stops: number[] = [];
  private readonly mats: { dispose(): void }[] = [];
  private readonly geos: BufferGeometry[] = [];

  constructor() {
    this.group.name = 'taxi-tram';
    const xW = VX(TRAM_K[0]) + ROAD_W / 2, xE = VX(TRAM_K[1]) + ROAD_W / 2;
    const zN = HZ(TRAM_J[0]) + ROAD_W / 2, zS = HZ(TRAM_J[1]) + ROAD_W / 2;
    // the loop, clockwise seen from above: N street eastwards, E avenue southwards, S street westwards, W avenue northwards
    const C: [number, number][] = [[xE, zN], [xE, zS], [xW, zS], [xW, zN]];
    const pieces: Piece[] = [];
    for (let i = 0; i < 4; i++) {
      const a = C[(i + 3) % 4], b = C[i], c = C[(i + 1) % 4];
      const din = norm(b[0] - a[0], b[1] - a[1]), dout = norm(c[0] - b[0], c[1] - b[1]);
      const s0: [number, number] = [a[0] + din[0] * R, a[1] + din[1] * R];
      const s1: [number, number] = [b[0] - din[0] * R, b[1] - din[1] * R];
      const L = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]);
      pieces.push({ len: L, at: (t) => [s0[0] + din[0] * t, s0[1] + din[1] * t] });
      // the corner: a quarter circle round (b - din R + dout R)
      const cx = b[0] - din[0] * R + dout[0] * R, cz = b[1] - din[1] * R + dout[1] * R;
      const a0 = Math.atan2(s1[1] - cz, s1[0] - cx);
      const cross = din[0] * dout[1] - din[1] * dout[0];
      pieces.push({ len: (Math.PI / 2) * R, at: (t) => { const th = a0 + Math.sign(cross) * (t / R); return [cx + Math.cos(th) * R, cz + Math.sin(th) * R]; } });
    }
    let total = 0;
    for (const p of pieces) total += p.len;
    const n = Math.floor(total / STEP);
    this.length = n * STEP;
    this.px = new Float32Array(n + 1); this.pz = new Float32Array(n + 1); this.py = new Float32Array(n + 1);
    let pi = 0, base = 0;
    for (let i = 0; i <= n; i++) {
      let s = (i * STEP * total) / this.length;
      while (pi < pieces.length - 1 && s > base + pieces[pi].len) { base += pieces[pi].len; pi++; }
      s = Math.min(s - base, pieces[pi].len);
      const [x, z] = pieces[pi].at(s);
      this.px[i] = x; this.pz[i] = z; this.py[i] = hillAt(x, z);
    }
    // corners and stops in arc length
    let acc = 0;
    for (let i = 0; i < pieces.length; i++) {
      const L = pieces[i].len * (this.length / total);
      if (i % 2) this.corners.push([acc, acc + L]);
      else this.stops.push(acc + L / 2);
      acc += L;
    }

    this.buildTrack();
    const body = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.18 });
    this.mats.push(body);
    const end = carGeometry(true, false), mid = carGeometry(false, true);
    this.geos.push(end, mid);
    for (let t = 0; t < TRAMS; t++) {
      const st: TramState = { s: (t * this.length) / TRAMS + 12, v: CRUISE * 0.6, dwell: 0, hitT: 0, roll: 0, rollV: 0, bellT: 0, done: -1, cars: [] };
      for (let i = 0; i < CARS; i++) {
        const mesh = new Mesh(i === 1 ? mid : end, body);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.rotation.order = 'YXZ';
        this.group.add(mesh);
        st.cars.push({ mesh, x: 0, y: 0, z: 0, fx: 0, fz: 1, half: SEG / 2 + (i === 1 ? 0 : NOSE) });
      }
      this.trams.push(st);
      for (let i = 0; i < CARS * 3; i++) this.blockers.push({ x: 0, z: 0 });
    }
    this.update(0, null, []);
  }

  /** Position on the loop at arc length s (wrapped). */
  at(s: number, out: { x: number; y: number; z: number }): void {
    s = ((s % this.length) + this.length) % this.length;
    const f = s / STEP, i = Math.floor(f), t = f - i;
    out.x = this.px[i] + (this.px[i + 1] - this.px[i]) * t;
    out.y = this.py[i] + (this.py[i + 1] - this.py[i]) * t;
    out.z = this.pz[i] + (this.pz[i + 1] - this.pz[i]) * t;
  }

  /** Run the trams. `taxi` (null: none) and `cars` are what they brake for. */
  update(dt: number, taxi: { x: number; z: number; y: number; ground: number } | null, cars: readonly { x: number; z: number; flying: boolean }[]): void {
    this.bell = null;
    const A = P0, B = P1;
    let bi = 0;
    for (let ti = 0; ti < this.trams.length; ti++) {
      const st = this.trams[ti];
      const ahead = this.trams[(ti + 1) % this.trams.length];
      // how fast it wants to go: slow round the corners (the whole tram), braking into them
      let want = CRUISE;
      const s = st.s, front = s + SEG / 2 + NOSE, rear = s - (CARS - 1) * PITCH - SEG / 2 - NOSE;
      for (const [c0, c1] of this.corners) {
        const into = dist(front, c0, this.length); // metres from the nose to the corner (negative: in it)
        if (into <= 0 && dist(rear, c1, this.length) >= 0) want = Math.min(want, CORNER);
        else if (into > 0 && into < 40) want = Math.min(want, Math.sqrt(CORNER * CORNER + 2 * BRAKE * into));
      }
      // stops: brake into each, wait, ring, go
      if (st.dwell > 0) {
        st.dwell -= dt; want = 0;
        if (st.dwell <= 0) { st.dwell = 0; st.bellT = 2; this.bell = { x: st.cars[0].x, z: st.cars[0].z }; }
      } else {
        for (let i = 0; i < this.stops.length; i++) {
          const d = dist(s, this.stops[i], this.length);
          if (i === st.done) { if (d < -12 || d > 40) st.done = -1; continue; }
          if (d > -0.8 && d < 1.2 && st.v < 1.8) { st.dwell = DWELL; st.done = i; st.v = Math.min(st.v, 0.6); want = 0; break; }
          if (d >= 1.2 && d < 30) want = Math.min(want, Math.max(1.2, Math.sqrt(2 * BRAKE * 0.8 * (d - 1))));
        }
      }
      // the tram in front
      const L = this.length, gap = ((((ahead.s - (CARS - 1) * PITCH - SEG - s) % L) + L) % L); // always forwards
      if (ahead !== st && gap < 60) want = Math.min(want, Math.sqrt(Math.max(0, 2 * BRAKE * 0.7 * (gap - 12))));
      // the taxi or a car on the track ahead: brake, and ring for the taxi
      this.at(s + SEG / 2, A); this.at(s + SEG / 2 + 4, B);
      const fx = B.x - A.x, fz = B.z - A.z, fl = Math.hypot(fx, fz) || 1;
      const ux = fx / fl, uz = fz / fl;
      const block = (x: number, z: number): number => {
        const dx = x - A.x, dz = z - A.z;
        const al = dx * ux + dz * uz, side = Math.abs(dx * uz - dz * ux);
        return al > -1 && al < 16 && side < 2.0 ? al : Infinity;
      };
      let near = Infinity;
      for (const c of cars) if (!c.flying) near = Math.min(near, block(c.x, c.z));
      if (taxi && taxi.y - taxi.ground < 2) {
        const d = block(taxi.x, taxi.z);
        if (d < near) near = d;
        if (d < 14 && st.bellT <= 0 && st.v > 1) { st.bellT = 4; this.bell = { x: A.x, z: A.z }; }
      }
      if (near < Infinity) want = Math.min(want, Math.sqrt(Math.max(0, 2 * BRAKE * 1.4 * (near - 3.5))));
      // after a hard hit: stopped, swaying
      if (st.hitT > 0) { st.hitT -= dt; want = 0; if (st.bellT <= 0) { st.bellT = 1.2; this.bell = { x: A.x, z: A.z }; } }
      if (st.bellT > 0) st.bellT -= dt;
      st.v += Math.max(-BRAKE * (st.hitT > 0 ? 3 : 1.6) * dt, Math.min(ACCEL * dt, want - st.v));
      if (st.v < 0) st.v = 0;
      st.s = (st.s + st.v * dt) % this.length;
      // the sway: a damped spring
      st.rollV += (-st.roll * 26 - st.rollV * 2.4) * dt;
      st.roll += st.rollV * dt;
      // place the cars: each between its two bogies on the track
      for (let i = 0; i < CARS; i++) {
        const car = st.cars[i];
        const c = st.s - i * PITCH;
        this.at(c + BOGIE, A); this.at(c - BOGIE, B);
        const dx = A.x - B.x, dz = A.z - B.z, dh = Math.hypot(dx, dz) || 1;
        car.x = (A.x + B.x) / 2; car.z = (A.z + B.z) / 2; car.y = (A.y + B.y) / 2;
        car.fx = dx / dh; car.fz = dz / dh;
        const m = car.mesh;
        m.position.set(car.x, car.y, car.z);
        // the last car runs backwards (its cab faces the other way)
        const back = i === CARS - 1;
        m.rotation.y = Math.atan2(dx, dz) + (back ? Math.PI : 0);
        const pitch = Math.atan2(A.y - B.y, dh);
        m.rotation.x = back ? pitch : -pitch;
        m.rotation.z = st.roll * (back ? -1 : 1) * (1 - i * 0.15);
        for (let k = -1; k <= 1; k++) { const p = this.blockers[bi++]; p.x = car.x + car.fx * k * SEG * 0.45; p.z = car.z + car.fz * k * SEG * 0.45; }
      }
    }
  }

  /**
   * The taxi against the trams: the deepest overlap of its nose, middle and tail (as small
   * circles) with any tram car's box. Fills `hit` and returns true when there is one.
   */
  collide(taxi: { x: number; z: number; y: number; ground: number; yaw: number }, hit: TramHit): boolean {
    if (taxi.y - taxi.ground > TOP + 0.1) return false; // flying over it
    const hx = Math.sin(taxi.yaw), hz = Math.cos(taxi.yaw);
    let best = 0;
    for (let ti = 0; ti < this.trams.length; ti++) {
      const st = this.trams[ti];
      for (const car of st.cars) {
        if (Math.abs(taxi.x - car.x) > 9 || Math.abs(taxi.z - car.z) > 9) continue;
        if (taxi.y < car.y - 1.2 || taxi.y > car.y + TOP + 0.1) continue;
        const rx = car.fz, rz = -car.fx;
        for (let p = -1; p <= 1; p++) {
          const r = p === 0 ? 1.0 : 0.85;
          const qx = taxi.x + hx * p * 1.35, qz = taxi.z + hz * p * 1.35;
          const dx = qx - car.x, dz = qz - car.z;
          const la = dx * car.fx + dz * car.fz, lb = dx * rx + dz * rz;
          const pa = car.half + r - Math.abs(la), pb = HALF_W + r - Math.abs(lb);
          if (pa <= 0 || pb <= 0) continue;
          const depth = Math.min(pa, pb);
          if (depth <= best) continue;
          best = depth;
          if (pb <= pa) { const sg = lb >= 0 ? 1 : -1; hit.nx = rx * sg; hit.nz = rz * sg; hit.lat = -sg; }
          else { const sg = la >= 0 ? 1 : -1; hit.nx = car.fx * sg; hit.nz = car.fz * sg; hit.lat = 0; }
          hit.depth = depth;
          hit.tram = ti;
          hit.vx = car.fx * st.v; hit.vz = car.fz * st.v;
          hit.x = qx - hit.nx * r; hit.z = qz - hit.nz * r; hit.y = car.y;
        }
      }
    }
    return best > 0;
  }

  /** A hard hit on tram `ti`: it stops for a few seconds, rocking on its springs. */
  knock(ti: number, power: number, side: number): void {
    const st = this.trams[ti];
    if (!st) return;
    st.hitT = Math.max(st.hitT, 2 + Math.min(3, power * 0.12));
    st.rollV += side * Math.min(0.9, power * 0.04);
  }

  setVisible(v: boolean): void { this.group.visible = v; }

  dispose(): void {
    this.group.traverse((o) => { if ((o as Mesh).isMesh || (o as LineSegments).isLineSegments) { const g = (o as Mesh).geometry; if (!this.geos.includes(g)) g.dispose(); } });
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
  }

  /** The rails and the strip of concrete they sit in, the wire and its poles. */
  private buildTrack(): void {
    const n = this.px.length - 1;
    const pos: number[] = [], nor: number[] = [], col: number[] = [];
    const bed = hex('#6d6a66'), rail = hex('#b9bcc0'), groove = hex('#2a2a2c');
    const strip = (o0: number, o1: number, h: number, c: readonly [number, number, number]) => {
      for (let i = 0; i < n; i++) {
        const j = i + 1;
        const ax = this.px[j] - this.px[i], az = this.pz[j] - this.pz[i], al = Math.hypot(ax, az) || 1;
        const rx = az / al, rz = -ax / al;
        const P = (k: number, o: number) => [this.px[k] + rx * o, this.py[k] + h, this.pz[k] + rz * o];
        const a = P(i, o0), b = P(i, o1), cc = P(j, o1), d = P(j, o0);
        pos.push(...a, ...cc, ...b, ...a, ...d, ...cc);
        for (let q = 0; q < 6; q++) { nor.push(0, 1, 0); col.push(c[0], c[1], c[2]); }
      }
    };
    strip(-1.3, 1.3, 0.012, bed);
    for (const g of [-0.72, 0.72]) { strip(g - 0.09, g - 0.03, 0.02, groove); strip(g - 0.03, g + 0.05, 0.022, rail); }
    const tg = new BufferGeometry();
    tg.setAttribute('position', new Float32BufferAttribute(pos, 3));
    tg.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    tg.setAttribute('color', new Float32BufferAttribute(col, 3));
    tg.computeBoundingSphere();
    const tm = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.35, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.mats.push(tm); this.geos.push(tg);
    const track = new Mesh(tg, tm);
    track.receiveShadow = true;
    track.matrixAutoUpdate = false; track.updateMatrix();
    this.group.add(track);

    // the wire: one line over the track, poles every 30 m on alternate sides with an arm across
    const wire: number[] = [];
    const every = Math.round(4 / STEP);
    for (let i = 0; i + every <= n; i += every) wire.push(this.px[i], this.py[i] + WIRE_H, this.pz[i], this.px[i + every], this.py[i + every] + WIRE_H, this.pz[i + every]);
    const wg = new BufferGeometry();
    wg.setAttribute('position', new Float32BufferAttribute(wire, 3));
    const wm = new LineBasicMaterial({ color: 0x24272b });
    this.geos.push(wg);
    const lines = new LineSegments(wg, wm);
    lines.matrixAutoUpdate = false; lines.updateMatrix();
    this.group.add(lines);
    this.mats.push(wm);
    const k = new Kit();
    const pole = hex('#3b4046'), cap = hex('#20242a');
    const gapS = Math.round(30 / STEP);
    for (let i = 0, side = 1; i < n; i += gapS, side = -side) {
      const s = i * STEP;
      if (this.corners.some(([c0, c1]) => s > c0 - 6 && s < c1 + 6)) continue;
      const j = Math.min(n, i + 1);
      const yaw = Math.atan2(this.px[j] - this.px[i], this.pz[j] - this.pz[i]);
      const off = side * (ROAD_W / 2 + 0.55);
      k.frame(this.px[i], hillAt(this.px[i] + Math.cos(yaw) * off, this.pz[i] - Math.sin(yaw) * off), this.pz[i], yaw);
      k.box(-0.12, 0.12, off - 0.12, off + 0.12, 0, WIRE_H + 0.5, pole, cap);
      const b0 = Math.min(off, 0) - 0.2, b1 = Math.max(off, 0) + 0.2;
      k.box(-0.05, 0.05, b0, b1, WIRE_H + 0.12, WIRE_H + 0.22, pole);
      k.box(-0.08, 0.08, -0.08, 0.08, WIRE_H + 0.02, WIRE_H + 0.14, cap);
    }
    const pg = k.geometry();
    const pm = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6 });
    this.geos.push(pg); this.mats.push(pm);
    const poles = new Mesh(pg, pm);
    poles.castShadow = true;
    poles.matrixAutoUpdate = false; poles.updateMatrix();
    this.group.add(poles);
  }
}

/** A hit: the push-out direction and depth, the tram's velocity, the contact point, and `lat` (±1 a side hit and which side, 0 an end). */
export interface TramHit { nx: number; nz: number; depth: number; tram: number; vx: number; vz: number; x: number; y: number; z: number; lat: number }
export const newTramHit = (): TramHit => ({ nx: 0, nz: 0, depth: 0, tram: 0, vx: 0, vz: 0, x: 0, y: 0, z: 0, lat: 0 });

const P0 = { x: 0, y: 0, z: 0 }, P1 = { x: 0, y: 0, z: 0 };
const norm = (x: number, z: number): [number, number] => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
/** Signed distance along the loop from a to b (-L/2..L/2). */
function dist(a: number, b: number, L: number): number {
  let d = (b - a) % L;
  if (d > L / 2) d -= L;
  if (d < -L / 2) d += L;
  return d;
}

const CREAM = hex('#f1e6cf'), RED = hex('#c8202e'), RED_D = hex('#8f1520'), GLASS = hex('#1d2a36'), DOOR = hex('#33475a');
const ROOF = hex('#c9ccd0'), DARK = hex('#2a2d31'), STEEL = hex('#7f858c'), LAMP = hex('#fff6d8'), TAIL = hex('#ff3a2a'), SIGN = hex('#ffb21e');

/** One tram car: `cab` puts a raked windscreen on the +a end, `panto` a pantograph on the roof. */
function carGeometry(cab: boolean, panto: boolean): BufferGeometry {
  const k = new Kit();
  k.frame(0, 0, 0, 0);
  const a0 = -SEG / 2, a1 = SEG / 2, W = HALF_W;
  // bogies and wheels, under the skirt
  for (const a of [-BOGIE, BOGIE]) {
    k.box(a - 1.0, a + 1.0, -0.95, 0.95, 0.12, 0.42, DARK);
    for (const d of [-0.6, 0.6]) for (const b of [-0.72, 0.72]) k.wheel(a + d, b, 0.33, 0.33, 0.12, DARK, STEEL, 10);
  }
  // the body: red skirt, cream waist, the window band, cream top, a grey roof
  k.box(a0, a1, -W, W, 0.3, 0.85, RED, RED, 0, 0, 'd');
  k.box(a0, a1, -W, W, 0.85, 1.12, CREAM, CREAM, 0, 0, 'td');
  k.box(a0 + 0.02, a1 - 0.02, -W + 0.03, W - 0.03, 1.12, 2.4, GLASS, GLASS, 0, 0, 'td');
  k.box(a0, a1, -W, W, 2.4, 2.98, CREAM, CREAM, 0, 0, 'd');
  k.box(a0 + 0.1, a1 - 0.1, -W + 0.12, W - 0.12, 2.98, TOP, ROOF);
  k.box(a0, a1, -W - 0.01, W + 0.01, 0.82, 0.9, RED_D, RED_D, 0, 0, 'td'); // a pin stripe
  // window pillars and two doors a side
  for (let a = a0 + 0.25; a < a1 - 0.1; a += 1.24) k.box(a, a + 0.12, -W - 0.005, W + 0.005, 1.12, 2.4, CREAM, CREAM, 0, 0, 'td');
  for (const a of [-2.1, 1.3]) for (const b of [-W - 0.012, W - 0.008]) k.box(a, a + 0.85, b, b + 0.02, 0.36, 2.36, DOOR, DOOR);
  // the end walls (bellows side) or the cab
  if (cab) {
    // the nose: a raked windscreen falling from the roof line to the waist, lamps low down
    k.box(a1, a1 + NOSE, -W + 0.06, W - 0.06, 0.3, 2.98, RED, GLASS, 0, -(2.98 - 1.1) / NOSE);
    k.box(a1, a1 + NOSE * 0.55, -W + 0.06, W - 0.06, 0.3, 0.9, RED);
    for (const b of [-0.78, 0.6]) k.box(a1 + NOSE * 0.55, a1 + NOSE * 0.55 + 0.04, b, b + 0.18, 0.62, 0.78, LAMP);
    k.box(a1 - 0.2, a1 + 0.05, -0.75, 0.75, 2.98, 3.22, SIGN, DARK); // the destination sign
    for (const b of [-0.95, 0.8]) k.box(a1 + 0.02, a1 + 0.06, b, b + 0.15, 2.75, 2.88, TAIL); // marker lamps by the windscreen
  } else {
    k.box(a1 - 0.05, a1 + 0.25, -0.9, 0.9, 0.5, 2.8, DARK); // bellows
  }
  k.box(a0 - 0.25, a0 + 0.05, -0.9, 0.9, 0.5, 2.8, DARK);
  // roof gear: boxes, and the pantograph reaching up to the wire
  k.box(-1.6, 0.2, -0.6, 0.6, TOP, TOP + 0.28, STEEL, ROOF);
  if (panto) {
    k.box(1.2, 2.2, -0.45, 0.45, TOP, TOP + 0.12, DARK);
    const rise = WIRE_H - TOP - 0.2;
    k.box(1.3, 1.3 + rise * 0.6, -0.04, 0.04, TOP + 0.1, TOP + 0.16, DARK, DARK, 1 / 0.6, 1 / 0.6);
    k.box(1.3 + rise * 0.6 - 0.04, 1.3 + rise * 0.6 + 0.04, -0.04, 0.04, TOP + 0.1, WIRE_H - 0.05, DARK);
    k.box(1.3 + rise * 0.6 - 0.08, 1.3 + rise * 0.6 + 0.08, -0.85, 0.85, WIRE_H - 0.08, WIRE_H - 0.02, STEEL);
  }
  return k.geometry();
}
