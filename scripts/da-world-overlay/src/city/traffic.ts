/**
 * Traffic — the vehicles and the lights they obey.
 *
 * The simulation is the one from the 2D prototype, kept because it is
 * *teachable*: cars drive on the right, stop on red, queue behind each other
 * and brake for pedestrians, so "cross at the crosswalk when the light is red
 * for the cars" is a rule the student can actually observe.
 *
 * The vehicles are everyday cars plus the Kenney Car Kit's working ones, all drawn
 * in one batch (city/fleet.ts). Their lamps are gameplay — a queue at a red light
 * with its hazards on is the whole point — so brake lights, indicators and beacons
 * are switched per vehicle, in the batch.
 *
 * A car's length is read from its model rather than declared, because the
 * following distance, the stop line and the wrap-around all measure in tiles.
 */

import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GH, GW, HROADS, INTERSECTIONS, ROAD_OVERRUN, ROAD_W, VROADS, laneOffsets } from './layout';
import { PALETTE, mat } from './palette';
import { kitPalette, localGeometry, model } from './kits';
import { mulberry32 } from '../core/rng';
import { CURB } from './city';
import { carPackReady, carTemplates, CAR_COLOURS } from './carpack';
import { Fleet, LAMP, packModel, paletteModel, type FleetModel } from './fleet';
import { Blobs } from '../world/blobs';
import { interiorUniforms } from './pbr';

export type LightColor = 'g' | 'y' | 'r';

const CYCLE = 9;
const LENS: Record<LightColor, Color> = { r: new Color('#ff4d4d'), y: new Color('#ffc633'), g: new Color('#3fdc73') };

export function lightPhase(time: number, vi: number, hi: number): number {
  return (time + (vi * 2 + hi) * 1.45) % CYCLE;
}

export function lightState(time: number, vi: number, hi: number, axis: 'h' | 'v'): LightColor {
  const p = lightPhase(time, vi, hi);
  if (axis === 'h') return p < 3.8 ? 'g' : p < 4.5 ? 'y' : 'r';
  return p < 4.5 ? 'r' : p < 8.3 ? 'g' : 'y';
}

type VehicleKind = 'car' | 'large' | 'police' | 'taxi';

interface Vehicle {
  kind: VehicleKind;
  axis: 'h' | 'v';
  /** Centre of the lane, in tiles (not a tile index — roads are ROAD_W wide). */
  lane: number;
  dir: 1 | -1;
  /** Position along the axis, in tiles. */
  pos: number;
  speed: number;
  len: number;
  hi: number;
  vi: number;
  /** Where it is and how it is turned; what is drawn is its entry in the fleet (city/fleet.ts). */
  mesh: Object3D;
  model: FleetModel;
  color: string;
  stopped: boolean;
  /** ECYR rebuild: what Taxi Rush sees of this car, and the flight after a hit. */
  view: StreetCar;
  fly: { y: number; vx: number; vy: number; vz: number; rx: number; rz: number; wx: number; wy: number; wz: number; t: number } | null;
}

/** A car as the taxi sees it: where it is, how big, and whether it is airborne. */
export interface StreetCar { x: number; z: number; yaw: number; len: number; wid: number; flying: boolean; grazed: number }

/** ECYR rebuild: an everyday car from the car pack, painted, with a roof sign for taxis. */
function buildPackCar(kind: VehicleKind, rand: () => number): VehicleBuild {
  const tpls = carTemplates();
  const t = tpls[Math.floor(rand() * tpls.length)];
  const color = kind === 'taxi' ? '#ffcc1a' : CAR_COLOURS[Math.floor(rand() * CAR_COLOURS.length)];
  return { model: packModel(t, kind === 'taxi'), color };
}

/**
 * Which model plays which part.
 *
 * The car kit has no bus, so the heavy vehicles that used to be one yellow box
 * are a delivery van, a bin lorry, an ambulance and a fire engine — which is
 * both more honest about a city street and better vocabulary for a class.
 */
const MODELS: Record<VehicleKind, string[]> = {
  car: ['sedan', 'sedan-sports', 'suv', 'suv-luxury', 'hatchback-sports', 'van', 'truck'],
  large: ['delivery', 'garbage-truck', 'ambulance', 'firetruck'],
  police: ['police'],
  taxi: ['taxi'],
};

/** Vehicles that run a light bar: the kit models have the bar, not the flash. */
const HAS_BEACONS = new Set(['police', 'ambulance', 'firetruck']);

/**
 * Kit cars are 1.5 units across; a lane here is a shade under two tiles. 0.63
 * puts a saloon at 0.95 tiles wide and 1.6 long — the size the old boxes were,
 * so every following distance in the simulation still means what it meant.
 */
const CAR_SCALE = 0.63;

interface VehicleBuild { model: FleetModel; color: string }

/**
 * A vehicle: the kit model, plus the lamps the model does not have.
 *
 * Everything is built in the model's own frame — the kit exports its cars
 * facing +Z — and the group is turned to face down its lane at spawn time.
 */
function buildVehicle(name: string): VehicleBuild {
  const kitModel = model('cars', name);
  // `origin` keeps the model centred on its own axle line and drops the wheels
  // onto y = 0, which is where the road is.
  const geo = localGeometry(kitModel, 'origin');
  geo.scale(CAR_SCALE, CAR_SCALE, CAR_SCALE);
  const len = kitModel.size.z * CAR_SCALE;
  const halfW = (kitModel.size.x / 2) * CAR_SCALE;
  const nose = kitModel.max.z * CAR_SCALE;
  const tailZ = kitModel.min.z * CAR_SCALE;
  const roofY = (kitModel.max.y - kitModel.min.y) * CAR_SCALE;
  const lampY = roofY * 0.36;

  const lamps: Parameters<typeof paletteModel>[3] = [];
  const lampGeo = () => new BoxGeometry(0.16, 0.1, 0.07);
  for (const s of [-1, 1]) {
    lamps.push({ kind: 'head', geometry: lampGeo().translate(s * halfW * 0.62, lampY, nose - 0.03) });
    lamps.push({ kind: 'tail', geometry: lampGeo().translate(s * halfW * 0.62, lampY, tailZ + 0.03) });
    // Indicators sit outboard of the lamps, at both ends.
    for (const z of [nose - 0.12, tailZ + 0.12]) lamps.push({ kind: 'amber', geometry: new BoxGeometry(0.08, 0.09, 0.09).translate(s * halfW * 0.93, lampY, z) });
  }
  // A two-lamp bar above the cabin, the halves out of phase with each other.
  if (HAS_BEACONS.has(name)) for (const s of [-1, 1]) lamps.push({ kind: s < 0 ? 'beaconRed' : 'beaconBlue', geometry: new BoxGeometry(0.2, 0.1, 0.2).translate(s * 0.16, roofY + 0.05, len * 0.05) });
  if (name === 'taxi') lamps.push({ kind: 'sign', geometry: new BoxGeometry(0.4, 0.14, 0.18).translate(0, roofY + 0.05, 0) });
  return { model: paletteModel(name, geo, kitPalette('cars'), lamps, { length: len, width: halfW * 2, height: roofY }), color: '#ffffff' };
}

export class Traffic {
  readonly group = new Group();
  private vehicles: Vehicle[] = [];
  private readonly fleet: Fleet;
  private lamps: { vi: number; hi: number; axis: 'h' | 'v'; at: Object3D; shows: LightColor | '' }[] = [];
  /** Every lens of every light, one draw call; a change of light is a change of instance colour. */
  private readonly lenses: InstancedMesh;

  constructor() {
    const rand = mulberry32(2026);

    const spawn = (
      axis: 'h' | 'v',
      lane: number,
      dir: 1 | -1,
      kind: VehicleKind,
      hi: number,
      vi: number,
      span: number,
    ): void => {
      const pool = MODELS[kind];
      const pack = (kind === 'car' || kind === 'taxi') && carPackReady();
      const build = pack ? buildPackCar(kind, rand) : buildVehicle(pool[Math.floor(rand() * pool.length)]);
      const mesh = new Object3D();
      this.vehicles.push({
        view: { x: 0, z: 0, yaw: 0, len: build.model.length, wid: pack ? build.model.width : 1, flying: false, grazed: -99 },
        fly: null,
        kind,
        axis,
        lane,
        dir,
        pos: rand() * span,
        speed: (kind === 'large' ? 1.7 : 2.0) + rand() * 1.3,
        len: build.model.length,
        hi,
        vi,
        mesh,
        model: build.model,
        color: build.color,
        stopped: false,
      });
    };

    HROADS.forEach((r, hi) => {
      for (let k = 0; k < 5; k++) {
        const east = k % 2 === 0;
        const kind: VehicleKind = k === 3 ? 'large' : k === 4 && hi % 2 === 0 ? 'taxi' : 'car';
        spawn('h', r.rows[0] + (east ? laneOffsets[1] : laneOffsets[0]), east ? 1 : -1, kind, hi, -1, GW);
      }
    });

    VROADS.forEach((r, vi) => {
      for (let k = 0; k < 4; k++) {
        const south = k % 2 === 0;
        const kind: VehicleKind =
          vi === 1 && k === 2 ? 'large' : vi === 2 && k === 3 ? 'police' : 'car';
        spawn('v', r.cols[0] + (south ? laneOffsets[0] : laneOffsets[1]), south ? 1 : -1, kind, -1, vi, GH);
      }
    });

    this.fleet = new Fleet(this.vehicles);
    this.group.add(this.fleet.mesh, this.blobs.mesh);

    /* ---- traffic lights ---- */
    const poles: BufferGeometry[] = [];
    const heads: BufferGeometry[] = [];
    const lampGeo = new CylinderGeometry(0.13, 0.13, 0.1, 8);
    lampGeo.rotateZ(Math.PI / 2);

    for (const it of INTERSECTIONS) {
      const specs: { x: number; z: number; axis: 'h' | 'v'; rot: number }[] = [
        { x: it.cx + ROAD_W / 2 + 0.4, z: it.cy - ROAD_W / 2 - 0.4, axis: 'h', rot: 0 },
        { x: it.cx - ROAD_W / 2 - 0.4, z: it.cy + ROAD_W / 2 + 0.4, axis: 'v', rot: Math.PI / 2 },
      ];
      for (const s of specs) {
        const pole = new CylinderGeometry(0.07, 0.07, 2.9, 6);
        pole.translate(s.x, CURB + 1.45, s.z);
        poles.push(pole);
        const head = new BoxGeometry(0.3, 0.78, 0.3);
        head.translate(s.x, CURB + 3.05, s.z);
        heads.push(head);
        const lamp = new Object3D();
        lamp.position.set(s.x + 0.16, CURB + 3.05, s.z);
        lamp.rotation.y = s.rot;
        if (s.rot) lamp.position.set(s.x, CURB + 3.05, s.z + 0.16);
        lamp.updateMatrix();
        this.lamps.push({ at: lamp, vi: it.vi, hi: it.hi, axis: s.axis, shows: '' });
      }
    }
    this.lenses = new InstancedMesh(lampGeo, new MeshBasicMaterial(), this.lamps.length);
    this.lamps.forEach((l, i) => { this.lenses.setMatrixAt(i, l.at.matrix); this.lenses.setColorAt(i, LENS.g); });
    this.lenses.frustumCulled = false;
    this.group.add(this.lenses);
    const poleMesh = new Mesh(mergeGeometries(poles, false)!, mat(PALETTE.darkMetal));
    poleMesh.castShadow = true;
    this.group.add(poleMesh);
    const headMesh = new Mesh(mergeGeometries(heads, false)!, new MeshLambertMaterial({ color: '#2b2f38' }));
    headMesh.castShadow = true;
    this.group.add(headMesh);
  }

  /** Distance to the next red/amber stop line ahead, in tiles. */
  private stopLineDist(v: Vehicle, time: number): number {
    let best = Infinity;
    if (v.axis === 'h') {
      for (let vi = 0; vi < VROADS.length; vi++) {
        const c = VROADS[vi].cols;
        const line = v.dir > 0 ? c[0] - 0.55 : c[0] + ROAD_W + 0.55;
        const d = (line - v.pos) * v.dir;
        if (d > -0.15 && d < best && lightState(time, vi, v.hi, 'h') !== 'g') best = d;
      }
    } else {
      for (let hi = 0; hi < HROADS.length; hi++) {
        const rows = HROADS[hi].rows;
        const line = v.dir > 0 ? rows[0] - 0.55 : rows[0] + ROAD_W + 0.55;
        const d = (line - v.pos) * v.dir;
        if (d > -0.15 && d < best && lightState(time, v.vi, hi, 'v') !== 'g') best = d;
      }
    }
    return best;
  }

  /** ECYR rebuild: where every car is (Taxi Rush bumps into them). */
  carPositions(): { x: number; z: number }[] {
    return this.vehicles.filter((v) => !v.fly).map((v) => ({ x: v.mesh.position.x, z: v.mesh.position.z }));
  }

  /** ECYR rebuild: every car, for collisions and near misses. */
  cars(): StreetCar[] {
    return this.vehicles.map((v) => v.view);
  }

  /** ECYR rebuild: a taxi hit this car at speed — send it flying. */
  knock(view: StreetCar, vx: number, vz: number): void {
    const v = this.vehicles.find((x) => x.view === view);
    if (!v || v.fly) return;
    const sp = Math.hypot(vx, vz);
    v.fly = { y: 0, vx, vy: 3 + sp * 0.28, vz, rx: 0, rz: 0, wx: (Math.random() - 0.5) * 9, wy: (Math.random() - 0.5) * 10, wz: (Math.random() - 0.5) * 9, t: 4.5 };
    v.view.flying = true;
  }

  /** Only the cars that matter are drawn; past this the haze has them. */
  drawRadius = 110;
  /** Dec 2026: the sun draws shadows at all on this tier; the cars it does not reach get a soft patch. */
  shadows = true;
  private readonly blobs = new Blobs(64);
  private draw(x: number, z: number): void {
    this.blobs.begin(interiorUniforms.uDwNight.value);
    for (let k = 0; k < this.vehicles.length; k++) {
      const m = this.vehicles[k].mesh, d = Math.hypot(m.position.x - x, m.position.z - z);
      if (d > this.drawRadius) { this.fleet.hide(k); continue; }
      m.updateMatrix();
      const shadow = this.shadows && d < 30;
      this.fleet.place(k, m.matrix, d, shadow);
      if (!shadow && d < 80 && !this.vehicles[k].fly) this.blobs.add(m.position.x, 0.03, m.position.z, this.vehicles[k].model.width * 1.5, this.vehicles[k].len * 1.25, m.rotation.y);
    }
    this.blobs.end();
  }

  update(dt: number, time: number, playerX: number, playerZ: number): void {
    // One phase for the whole city, so a row of waiting cars blinks together —
    // which is exactly what a real queue at a red light looks like.
    const blinkOn = time % 0.9 < 0.45;
    const beaconOn = time % 0.6 < 0.3;

    for (let k = 0; k < this.vehicles.length; k++) {
      const v = this.vehicles[k];
      if (v.fly) {
        const f = v.fly;
        f.vy -= 22 * dt;
        v.mesh.position.x += f.vx * dt; v.mesh.position.z += f.vz * dt; f.y += f.vy * dt;
        f.rx += f.wx * dt; f.rz += f.wz * dt; v.mesh.rotation.y += f.wy * dt;
        if (f.y < 0) { f.y = 0; f.vy = Math.abs(f.vy) * 0.35; f.vx *= 0.7; f.vz *= 0.7; f.wx *= 0.6; f.wy *= 0.7; f.wz *= 0.6; f.rx *= 0.5; f.rz *= 0.5; }
        v.mesh.position.y = f.y;
        v.mesh.rotation.x = f.rx; v.mesh.rotation.z = f.rz;
        v.view.x = v.mesh.position.x; v.view.z = v.mesh.position.z;
        f.t -= dt;
        if (f.t <= 0) {
          v.fly = null; v.view.flying = false;
          v.mesh.position.y = 0; v.mesh.rotation.x = 0; v.mesh.rotation.z = 0;
          const span = (v.axis === 'h' ? GW : GH) + ROAD_OVERRUN;
          v.pos = (v.pos + span / 2) % span;
        }
        continue;
      }
      let stop = this.stopLineDist(v, time) < 0.75;

      if (!stop) {
        for (const o of this.vehicles) {
          if (o === v || o.axis !== v.axis || o.lane !== v.lane || o.dir !== v.dir) continue;
          const gap = (o.pos - v.pos) * v.dir;
          if (gap > 0 && gap < (v.len + o.len) / 2 + 0.4) {
            stop = true;
            break;
          }
        }
      }
      if (!stop) {
        // Brake for a pedestrian standing in the lane.
        const perp = v.axis === 'h' ? playerZ : playerX;
        const along = v.axis === 'h' ? playerX : playerZ;
        const ahead = (along - v.pos) * v.dir;
        if (Math.abs(perp - v.lane) < 0.7 && ahead > 0 && ahead < 1.8) stop = true;
      }
      if (!stop) {
        v.pos += v.speed * v.dir * dt;
        // Wrap out where the carriageway does, so traffic arrives from the
        // haze rather than popping into existence on the grass.
        const span = (v.axis === 'h' ? GW : GH) + ROAD_OVERRUN;
        if (v.pos > span) v.pos = -ROAD_OVERRUN;
        if (v.pos < -ROAD_OVERRUN) v.pos = span;
      }

      v.stopped = stop;
      // Brakes while held, hazards blinking with them; the light bars never rest.
      this.fleet.lamps(k, (stop ? LAMP.brake | (blinkOn ? LAMP.amber : 0) : 0) | (beaconOn ? LAMP.beacon : LAMP.beaconOther));

      // The kit exports its cars nose-first along +Z, so a vehicle heading east
      // is turned a quarter turn and one heading south is left alone.
      if (v.axis === 'h') {
        v.mesh.position.set(v.pos, 0, v.lane);
        v.mesh.rotation.y = v.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        v.mesh.position.set(v.lane, 0, v.pos);
        v.mesh.rotation.y = v.dir > 0 ? 0 : Math.PI;
      }
      v.view.x = v.mesh.position.x; v.view.z = v.mesh.position.z; v.view.yaw = v.mesh.rotation.y;
    }

    this.draw(playerX, playerZ);

    for (let i = 0; i < this.lamps.length; i++) {
      const l = this.lamps[i], now = lightState(time, l.vi, l.hi, l.axis);
      if (now === l.shows) continue;
      l.shows = now;
      this.lenses.setColorAt(i, LENS[now]);
      this.lenses.instanceColor!.needsUpdate = true;
    }
  }
}
