/**
 * Taxi Rush — people on the pavements (ECYR).
 *
 * A crowd that lives around the taxi, the way the traffic does: every walker follows the
 * loop round one city block (TaxiWorld.walks), along the middle of the pavement, at their
 * own pace, some of them standing about. Busy downtown and in the markets, quiet in the
 * suburbs. They leap out of the way of a cab that comes at them (Crazy-style: nobody is
 * ever hit), and a walker the taxi has left far behind is dealt again on a block ahead.
 *
 * Seven instanced meshes (torso, head, hair, two legs, two arms) for the whole crowd, no
 * shadows, nothing allocated per frame. Bodies stand on the hills (grid.ts hillAt).
 */
import * as THREE from 'three';
import { hillAt } from './grid';
import { TRAFFIC_LAYER } from './traffic';

export interface Walk { x0: number; x1: number; z0: number; z1: number; busy: number }

interface Walker {
  walk: number;
  /** Position along the loop, metres from its north-west corner, clockwise. */
  p: number;
  speed: number;
  dir: 1 | -1;
  phase: number;
  scale: number;
  /** Seconds left of a dodge, and which way. */
  dodge: number; dx: number; dz: number;
  x: number; z: number; yaw: number;
  live: boolean;
}

const SHIRTS = ['#e2516a', '#3fa7d6', '#f2c14e', '#7bc96f', '#8f5be8', '#f08a3c', '#f5f2e8', '#2c2f3a', '#d94f3a', '#2f7d6d', '#c7c2b8', '#506fa8'];
const PANTS = ['#2d3a5a', '#3b3b40', '#6b5a44', '#20262f', '#8a8577', '#4a5d7a'];
const SKINS = ['#f1c7a3', '#e0ac85', '#c58c62', '#8d5a3b', '#5c3a24'];
const HAIRS = ['#2b1a10', '#4a2b1d', '#c0662f', '#e5c27a', '#111111', '#8a8a8a'];

/** Walkers live within this distance of the taxi. */
const RANGE = 78;
/** Dealt again at least this far away (initial fill: anywhere in range). */
const RESPAWN_MIN = 34;
const DODGE_T = 0.85;

const OFF = new THREE.Matrix4().makeScale(0, 0, 0);

export class Pedestrians {
  readonly group = new THREE.Group();
  private readonly walkers: Walker[] = [];
  private readonly parts: THREE.InstancedMesh[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mat: THREE.MeshStandardMaterial;
  private seed = 11;
  private filled = false;
  private readonly cand: number[] = [];
  private readonly candW: number[] = [];
  // scratch
  private readonly base = new THREE.Matrix4();
  private readonly local = new THREE.Matrix4();
  private readonly out = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(private readonly walks: Walk[], count: number) {
    this.group.name = 'taxi-pedestrians';
    this.mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, metalness: 0 });
    // body parts, each built with its pivot at the origin (legs and arms hang from it)
    const torso = new THREE.CapsuleGeometry(0.17, 0.34, 3, 8).scale(1.2, 1, 0.72);
    const head = new THREE.SphereGeometry(0.12, 10, 8);
    const hair = new THREE.SphereGeometry(0.128, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, 0.012, -0.012);
    const leg = new THREE.CapsuleGeometry(0.075, 0.68, 3, 6).translate(0, -0.41, 0);
    const arm = new THREE.CapsuleGeometry(0.055, 0.5, 3, 6).translate(0, -0.3, 0);
    this.geos.push(torso, head, hair, leg, arm);
    const make = (g: THREE.BufferGeometry) => {
      const m = new THREE.InstancedMesh(g, this.mat, count);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.castShadow = false; m.receiveShadow = false;
      m.frustumCulled = false;
      m.layers.set(TRAFFIC_LAYER);
      this.group.add(m);
      this.parts.push(m);
      return m;
    };
    // 0 torso, 1 head, 2 hair, 3 left leg, 4 right leg, 5 left arm, 6 right arm
    make(torso); make(head); make(hair); make(leg); make(leg); make(arm); make(arm);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const shirt = SHIRTS[this.rnd(SHIRTS.length)], pants = PANTS[this.rnd(PANTS.length)];
      const skin = SKINS[this.rnd(SKINS.length)], hairC = HAIRS[this.rnd(HAIRS.length)];
      this.parts[0].setColorAt(i, c.set(shirt));
      this.parts[1].setColorAt(i, c.set(skin));
      this.parts[2].setColorAt(i, c.set(hairC));
      this.parts[3].setColorAt(i, c.set(pants));
      this.parts[4].setColorAt(i, c.set(pants));
      // short sleeves on some: skin-coloured arms
      const sleeve = this.rand() < 0.35 ? skin : shirt;
      this.parts[5].setColorAt(i, c.set(sleeve));
      this.parts[6].setColorAt(i, c.set(sleeve));
      for (const m of this.parts) m.setMatrixAt(i, OFF);
      const standing = this.rand() < 0.16;
      this.walkers.push({
        walk: 0, p: 0, speed: standing ? 0 : 1.05 + this.rand() * 0.6, dir: this.rand() < 0.5 ? 1 : -1,
        phase: this.rand() * 6.28, scale: 0.92 + this.rand() * 0.16,
        dodge: 0, dx: 0, dz: 0, x: 0, z: 0, yaw: 0, live: false,
      });
    }
    for (const m of this.parts) { if (m.instanceColor) m.instanceColor.needsUpdate = true; m.instanceMatrix.needsUpdate = true; }
  }

  private rand(): number { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647; }
  private rnd(n: number): number { return Math.floor(this.rand() * n) % n; }

  private perimeter(w: Walk): number { return 2 * (w.x1 - w.x0) + 2 * (w.z1 - w.z0); }

  /** Where on its loop a walker is, and which way it faces. */
  private place(k: Walker): void {
    const w = this.walks[k.walk];
    const a = w.x1 - w.x0, b = w.z1 - w.z0, per = 2 * (a + b);
    let p = k.p % per; if (p < 0) p += per;
    let x: number, z: number, hx: number, hz: number;
    if (p < a) { x = w.x0 + p; z = w.z0; hx = 1; hz = 0; }
    else if (p < a + b) { x = w.x1; z = w.z0 + (p - a); hx = 0; hz = 1; }
    else if (p < 2 * a + b) { x = w.x1 - (p - a - b); z = w.z1; hx = -1; hz = 0; }
    else { x = w.x0; z = w.z1 - (p - 2 * a - b); hx = 0; hz = -1; }
    k.x = x; k.z = z;
    if (k.speed > 0) k.yaw = Math.atan2(hx * k.dir, hz * k.dir);
  }

  /** Deal a walker onto a block near the taxi (ahead of it when `ahead` is given). */
  private spawn(k: Walker, tx: number, tz: number, minD: number, fx: number, fz: number, ahead: boolean): void {
    const cand = this.cand, candW = this.candW;
    cand.length = 0; candW.length = 0;
    let total = 0;
    for (let i = 0; i < this.walks.length; i++) {
      const w = this.walks[i];
      const cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2;
      const dx = cx - tx, dz = cz - tz, d = Math.hypot(dx, dz);
      if (d > RANGE - 10 || d < minD) continue;
      if (ahead && dx * fx + dz * fz < -8) continue;
      const wt = w.busy * w.busy;
      cand.push(i); candW.push(wt); total += wt;
    }
    if (!cand.length) { k.live = false; return; }
    let r = this.rand() * total, pick = cand[0];
    for (let i = 0; i < cand.length; i++) { r -= candW[i]; if (r <= 0) { pick = cand[i]; break; } }
    k.walk = pick;
    k.p = this.rand() * this.perimeter(this.walks[pick]);
    k.dodge = 0;
    k.live = true;
    if (k.speed === 0) k.yaw = this.rand() * Math.PI * 2;
    this.place(k);
  }

  update(dt: number, taxi: { x: number; z: number; yaw: number; speed: number }, time: number): void {
    if (!this.walks.length) return;
    const tx = taxi.x, tz = taxi.z, fx = Math.sin(taxi.yaw), fz = Math.cos(taxi.yaw);
    const sp = Math.abs(taxi.speed);
    let spawns = this.filled ? 4 : this.walkers.length;
    for (let i = 0; i < this.walkers.length; i++) {
      const k = this.walkers[i];
      if (k.live) {
        const dx = k.x - tx, dz = k.z - tz, d2 = dx * dx + dz * dz;
        const behind = d2 > 30 * 30 && dx * fx + dz * fz < 0;
        if (d2 > RANGE * RANGE || behind) k.live = false;
      }
      if (!k.live) {
        if (spawns > 0) { spawns--; this.spawn(k, tx, tz, this.filled ? RESPAWN_MIN : 0, fx, fz, this.filled); }
        if (!k.live) { for (const m of this.parts) m.setMatrixAt(i, OFF); continue; }
      }
      // walk on (a dodging walker stops to leap)
      if (k.dodge <= 0) { k.p += k.speed * k.dir * dt; this.place(k); }
      // a cab coming at them: jump clear, sideways from its path
      const rx = k.x - tx, rz = k.z - tz;
      const along = rx * fx + rz * fz, side = rx * fz - rz * fx;
      if (k.dodge <= 0 && sp > 3 && along > -1 && along < 2.5 + sp * 0.32 && Math.abs(side) < 2.4) {
        const sg = side >= 0 ? 1 : -1;
        k.dodge = DODGE_T; k.dx = fz * sg; k.dz = -fx * sg;
      }
      if (k.dodge > 0) k.dodge = Math.max(0, k.dodge - dt);
      this.draw(i, k, time);
    }
    this.filled = true;
    for (const m of this.parts) m.instanceMatrix.needsUpdate = true;
  }

  private draw(i: number, k: Walker, time: number): void {
    // the leap: out and back in an arc, arms up
    let ox = 0, oz = 0, hop = 0, panic = 0;
    if (k.dodge > 0) {
      const t = 1 - k.dodge / DODGE_T, e = Math.sin(Math.PI * Math.min(1, t * 1.6));
      const out = Math.min(1, t * 3) * (1 - Math.max(0, t - 0.6) / 0.4);
      ox = k.dx * 2.3 * out; oz = k.dz * 2.3 * out;
      hop = 0.45 * e;
      panic = 1 - t;
    }
    const x = k.x + ox, z = k.z + oz;
    const y = hillAt(x, z) + 0.16 + hop;
    const ph = time * k.speed * 4.2 + k.phase;
    const stride = k.speed > 0 && k.dodge <= 0 ? 0.5 : 0;
    const swing = Math.sin(ph) * stride;
    const bob = k.speed > 0 ? Math.abs(Math.cos(ph)) * 0.035 : Math.sin(time * 1.3 + k.phase) * 0.008;
    const yaw = k.dodge > 0 ? Math.atan2(k.dx, k.dz) : k.yaw;
    this.q.setFromAxisAngle(this.up, yaw);
    this.base.compose(this.v.set(x, y + bob, z), this.q, this.s.set(k.scale, k.scale, k.scale));
    const put = (part: number, px: number, py: number, pz: number, rx: number, rz = 0) => {
      this.local.makeRotationFromEuler(E.set(rx, 0, rz));
      this.local.setPosition(px, py, pz);
      this.out.multiplyMatrices(this.base, this.local);
      this.parts[part].setMatrixAt(i, this.out);
    };
    put(0, 0, 1.13, 0, 0);
    put(1, 0, 1.6, 0.01, 0);
    put(2, 0, 1.6, 0.01, 0);
    put(3, -0.095, 0.86, 0, swing);
    put(4, 0.095, 0.86, 0, -swing);
    const armUp = panic * 2.6;
    put(5, -0.235, 1.4, 0, -swing * 0.9 - armUp, -0.08 - panic * 0.5);
    put(6, 0.235, 1.4, 0, swing * 0.9 - armUp, 0.08 + panic * 0.5);
  }

  /** How many walkers are out right now (tests). */
  get live(): number { let n = 0; for (const k of this.walkers) if (k.live) n++; return n; }

  setVisible(v: boolean): void { this.group.visible = v; }

  dispose(): void {
    this.group.parent?.remove(this.group);
    for (const m of this.parts) m.dispose();
    for (const g of this.geos) g.dispose();
    this.mat.dispose();
  }
}

const E = new THREE.Euler();
