/**
 * Taxi Rush — tow-truck ramps in the streets (Dec 2026).
 *
 * Flatbed tow trucks parked down the middle of a street with the bed tilted
 * all the way down: a steel ramp that rises from the road to the top of the
 * cab, painted with yellow and black chevrons. Drive up the bed at speed and
 * the cab flies off the front, clean over the truck's cab and the junction
 * beyond. They stand between the two traffic lanes, mid-block, on east-west
 * streets that are nearly level and that the tram does not use.
 *
 * Physics asks two things: `heightAt` (the bed's surface, 0 off it: the same
 * contract as the beach ramps, so the cab launches off the lip) and `solidTop`
 * (how tall the truck is at a point: the cab and the bed's sides are solid to
 * a car on the road, so you cannot drive through the truck, only up it).
 * All the trucks are one merged mesh (one draw call).
 */
import { Mesh, MeshStandardMaterial } from 'three';
import { Kit, hex } from './meshkit';
import { HZ, J_MAX, J_MIN, K_MAX, K_MIN, ROAD_W, VX, hillAt } from './grid';

/** Bed length, cab length, the lip's height, half widths (m). */
const BED = 7.6, CAB = 2.5, LIP = 2.25, HALF_BED = 1.12, HALF_CAB = 1.15, CAB_TOP = 2.0;

interface Tow { x: number; z: number; yaw: number; fx: number; fz: number; y: number; minX: number; maxX: number; minZ: number; maxZ: number }

export class TowRamps {
  readonly list: Tow[] = [];
  readonly mesh: Mesh;

  /** `avoid(k, j, axis)`: streets / avenues to leave alone (the tram's line). */
  constructor(avoid: (axis: 'h' | 'v', index: number) => boolean, drivable: (x: number, z: number) => boolean) {
    // candidates: mid-block on streets (east-west) and avenues (north-south), spread over the map
    const cands: { x: number; z: number; yaw: number; score: number }[] = [];
    for (let j = J_MIN + 1; j <= J_MAX - 1; j++) {
      if (avoid('h', j)) continue;
      for (let k = K_MIN; k < K_MAX - 1; k++) {
        const x0 = VX(k) + ROAD_W, x1 = VX(k + 1), z = HZ(j) + ROAD_W / 2;
        if (((k * 7 + j * 5) % 5 + 5) % 5 !== 0) continue;
        const grade = Math.abs(hillAt(x1 - 0.5, z) - hillAt(x0 + 0.5, z)) / (x1 - x0);
        if (grade > 0.025) continue;
        let ok = true;
        for (let x = x0 - 1; x <= x1 + 1 && ok; x += 1) for (const dz of [-3.6, 0, 3.6]) if (!drivable(x, z + dz)) { ok = false; break; }
        if (!ok) continue;
        cands.push({ x: (x0 + x1) / 2, z, yaw: ((k + j) & 1) ? Math.PI / 2 : -Math.PI / 2, score: grade });
      }
    }
    // keep them apart (at least 70 m) so one is never in sight of the next landing
    for (const c of cands) {
      if (this.list.some((t) => Math.hypot(t.x - c.x, t.z - c.z) < 70)) continue;
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      // the truck's rear (the foot of the bed) is half its length behind the middle
      const L = BED + CAB;
      const rx = c.x - fx * L / 2, rz = c.z - fz * L / 2;
      const y = hillAt(rx, rz);
      const ex = Math.abs(fx) * L / 2 + Math.abs(fz) * HALF_CAB, ez = Math.abs(fz) * L / 2 + Math.abs(fx) * HALF_CAB;
      this.list.push({ x: rx, z: rz, yaw: c.yaw, fx, fz, y, minX: c.x - ex - 0.2, maxX: c.x + ex + 0.2, minZ: c.z - ez - 0.2, maxZ: c.z + ez + 0.2 });
      if (this.list.length >= 14) break;
    }
    this.mesh = new Mesh(build(this.list), new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 }));
    this.mesh.name = 'taxi-towtrucks';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.updateMatrix();
  }

  /** Local coordinates of (x, z) for truck t: a from the bed's foot forward, b sideways. */
  private local(t: Tow, x: number, z: number): [number, number] {
    const dx = x - t.x, dz = z - t.z;
    return [dx * t.fx + dz * t.fz, dx * t.fz - dz * t.fx];
  }

  /** Height of the bed's surface above the road at (x, z); 0 off every bed. */
  heightAt(x: number, z: number): number {
    for (const t of this.list) {
      if (x < t.minX || x > t.maxX || z < t.minZ || z > t.maxZ) continue;
      const [a, b] = this.local(t, x, z);
      if (a < 0 || a > BED + CAB) continue;
      if (a <= BED) { if (Math.abs(b) <= HALF_BED) return Math.max(0, 0.04 + (LIP - 0.04) * (a / BED) + (t.y - hillAt(x, z))); continue; }
      if (Math.abs(b) <= HALF_CAB) return Math.max(0, CAB_TOP + (t.y - hillAt(x, z))); // the cab's roof: roll over it slowly, fly off it fast
    }
    return 0;
  }

  /**
   * The world height of the truck's top at (x, z) (-Infinity: nothing): the cab and the bed,
   * which stop a car that comes at the truck from the side down on the road.
   */
  solidTop(x: number, z: number): number {
    for (const t of this.list) {
      if (x < t.minX || x > t.maxX || z < t.minZ || z > t.maxZ) continue;
      const [a, b] = this.local(t, x, z);
      if (a >= BED && a <= BED + CAB && Math.abs(b) <= HALF_CAB) return t.y + CAB_TOP;
      // the bed: solid to a car well below its surface (one coming from the side); a car that
      // drives up it from the foot is always level with it
      if (a > 0 && a < BED && Math.abs(b) <= HALF_BED + 0.05) return t.y + 0.04 + (LIP - 0.04) * (a / BED);
    }
    return -Infinity;
  }

  /** World positions (minimap). */
  points(): { x: number; z: number }[] {
    return this.list.map((t) => ({ x: t.x + t.fx * (BED + CAB) / 2, z: t.z + t.fz * (BED + CAB) / 2 }));
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshStandardMaterial).dispose();
  }
}

const ORANGE = hex('#f29a1c'), ORANGE_D = hex('#b8650f'), GLASS = hex('#1b2633'), STEEL = hex('#8d939b'), DARK = hex('#23262b');
const YELLOW = hex('#ffcc14'), BLACK = hex('#141416'), TYRE = hex('#151515'), HUB = hex('#c9ccd1'), AMBER = hex('#ffb31a'), WHITE = hex('#f2f2ee'), RED = hex('#d11f2a');

function build(list: Tow[]): import('three').BufferGeometry {
  const k = new Kit();
  for (const t of list) {
    k.frame(t.x, t.y, t.z, t.yaw);
    const s = (LIP - 0.04) / BED; // the bed's slope
    // the tilted bed: chevron stripes on top, steel sides, a white edge line
    const N = 8;
    for (let i = 0; i < N; i++) {
      const a0 = (BED * i) / N, a1 = (BED * (i + 1)) / N;
      const y0 = 0.04 + s * a0;
      k.box(a0, a1, -HALF_BED, HALF_BED, y0 - 0.2, y0, STEEL, i % 2 ? BLACK : YELLOW, s, s, i ? 'k' : '');
    }
    for (const b of [-HALF_BED, HALF_BED - 0.1]) k.box(0.2, BED, b, b + 0.1, 0.06 + s * 0.2, 0.12 + s * 0.2, WHITE, WHITE, s, s);
    // the chassis under the bed's top half
    k.box(BED * 0.45, BED + CAB - 0.2, -0.55, 0.55, 0.42, 0.78, DARK);
    // the cab: orange, a windscreen, side windows, a light bar and lamps
    const c0 = BED, c1 = BED + CAB;
    k.box(c0, c1, -HALF_CAB, HALF_CAB, 0.55, 1.25, ORANGE);
    k.box(c0 + 0.1, c1 - 0.45, -HALF_CAB + 0.05, HALF_CAB - 0.05, 1.25, CAB_TOP, ORANGE, ORANGE_D);
    k.box(c1 - 0.48, c1 - 0.08, -HALF_CAB + 0.12, HALF_CAB - 0.12, 1.3, CAB_TOP - 0.1, GLASS, GLASS, 0, -0.6);
    for (const b of [-HALF_CAB - 0.01, HALF_CAB - 0.01]) k.box(c0 + 0.5, c1 - 0.6, b, b + 0.02, 1.35, CAB_TOP - 0.15, GLASS);
    k.box(c0 + 0.5, c0 + 0.85, -0.7, 0.7, CAB_TOP, CAB_TOP + 0.14, AMBER);
    k.box(c1 - 0.02, c1 + 0.04, -0.95, -0.6, 0.75, 0.95, WHITE);
    k.box(c1 - 0.02, c1 + 0.04, 0.6, 0.95, 0.75, 0.95, WHITE);
    k.box(c1 - 0.05, c1 + 0.06, -1.05, 1.05, 0.5, 0.62, DARK); // bumper
    k.box(c0 + 0.02, c0 + 0.12, -HALF_CAB, HALF_CAB, 0.5, 0.62, RED); // rear reflector bar under the lip
    // wheels: two axles under the cab and the bed's raised end
    for (const a of [BED * 0.62, BED + CAB * 0.55]) for (const b of [-1.0, 1.0]) k.wheel(a, b, 0.46, 0.46, 0.32, TYRE, HUB);
  }
  return k.geometry();
}

export { BED as TOW_BED, LIP as TOW_LIP };
