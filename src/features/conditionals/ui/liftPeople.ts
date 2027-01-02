/* The people of the lift: who waits in the lobby, who rides in the cabin, who is already upstairs, and how
   they walk from one place to the other. Same shape as scenePeople.ts (the river). Who is who comes from
   ../roster.ts: the person who was touched is the one who walks.
   Every move can be cut short and always ends in the pose of the state. */
import * as THREE from 'three';
import { loadPeople, type Person } from '../people';
import { CABIN, DOOR, FLOOR, PEOPLE, SEATS } from '../physics/lift/layout';
import { idOf, sideOf, type Order, type Whereabouts } from '../roster';
import { KINDS, type Kind } from '../rules';
import type { LiftScene } from '../scene-lift';

export interface LiftCrowd extends Whereabouts { order?: Order }
type Where = 'lobby' | 'deck' | 'cabin';
type Spot = readonly [x: number, y: number, z: number, facing: number];
interface One { person: Person; kind: Kind; index: number; where: Where | null; spot: Spot | null; legs: (() => THREE.Vector3)[]; seat: number; wait: number; face: number; cheers: boolean; plain?: boolean }

const SOLE = 0.03; // the carpet of the cabin
const LANE = 2.65, SILL = DOOR.z - 0.15;
const LANTERN = 0.7;
/** Their pace (1.4 m/s, how anybody walks), the one of somebody the cabin waits for, and the seconds between two people at the door. */
const HURRY = 1.2, RUSH = 1.25, GAP = 0.9;

export async function createPeople(view: LiftScene, lite: boolean) {
  const kit = await loadPeople(view.renderer, { lite });
  const all = new Map<string, One>();
  const lanterns: THREE.PointLight[] = [];
  const v = new THREE.Vector3(), cabin = view.objects.cabin;
  let aboard: string[] = [], rush = false;

  const places = () => SEATS[Math.min(3, aboard.length)];
  const seatPoint = (o: One) => { const [x, z] = places()[o.seat] ?? [0, 0]; return cabin.localToWorld(new THREE.Vector3(x, SOLE, z)); };
  /** The last guard left in the lobby takes the lever. */
  const spotOf = (o: One, c: LiftCrowd): Spot => {
    if (o.where === 'lobby' && o.kind === 'Y') {
      const left = Array.from({ length: c.people.Y }, (_, i) => idOf('Y', i)).filter((id) => !aboard.includes(id) && sideOf(c, id, c.order) === 0);
      if (left.length === 1) return PEOPLE.lobby.Y[0];
    }
    const spots = PEOPLE[o.where === 'deck' ? 'deck' : 'lobby'][o.kind];
    return spots[o.index % spots.length];
  };
  const rest = (o: One) => o.person.play(o.where === 'cabin' && o.kind === 'Z' ? 'rest' : 'idle', { fade: 0.2 });
  /** The place the state asks for, at once; the body turns to the front by itself unless `now`. */
  function settle(o: One, now = true) {
    o.legs = [];
    o.wait = 0;
    const root = o.person.root;
    if (o.where === 'cabin') {
      root.position.copy(seatPoint(o));
      o.face = -(places()[o.seat]?.[0] ?? 0) * 0.35;
    } else if (o.spot) { root.position.set(o.spot[0], o.spot[1], o.spot[2]); o.face = o.spot[3]; }
    if (now) root.rotation.set(0, o.face, 0);
    rest(o);
  }
  const at = (x: number, y: number, z: number) => () => new THREE.Vector3(x, y, z);
  /* The lane in front of the doors passes before the lever and the winch. Inside the cabin the floor moves, so
     its points are asked for again in every frame. */
  function route(o: One, from: Where, to: Where) {
    const wide = (places()[o.seat]?.[0] ?? 0) * 0.6, x = THREE.MathUtils.clamp(wide, -0.4, 0.4);
    if (to === 'cabin' && from !== 'cabin') {
      const y = FLOOR[from];
      o.legs = [at(x, y, LANE), at(x, y, SILL), () => seatPoint(o)];
      o.wait = (aboard.length - 1 - o.seat) * GAP; // the one at the back goes in first
    } else if (from === 'cabin' && o.spot) {
      const y = FLOOR[to as 'lobby' | 'deck'], s = o.spot, door = THREE.MathUtils.clamp(o.person.root.position.x * 0.6, -0.4, 0.4);
      o.legs = [at(door, y, SILL), at(door, y, LANE), at(s[0], s[1], s[2])];
      o.wait = o.seat * GAP;
    } else if (from === to && o.spot) { const s = o.spot; o.legs = [at(s[0], s[1], s[2])]; o.wait = 0.3; }
    else settle(o); // from one floor to the other without the cabin: the story skips there
  }
  const turn = (root: THREE.Object3D, yaw: number, dt: number, rate = 12) => {
    const d = Math.atan2(Math.sin(yaw - root.rotation.y), Math.cos(yaw - root.rotation.y));
    root.rotation.set(0, root.rotation.y + d * Math.min(1, dt * rate), 0);
  };
  function advance(o: One, dt: number) {
    const root = o.person.root;
    if (o.wait > 0) { o.wait -= dt; return; }
    let go = (o.person.info('walk')?.speed || 1.3) * root.scale.x * (rush ? RUSH : HURRY) * dt; // feet and ground agree
    o.person.play('walk', { fade: 0.15, speed: rush ? RUSH : HURRY });
    while (o.legs.length) {
      const to = o.legs[0]();
      v.copy(to).sub(root.position);
      const far = Math.hypot(v.x, v.z);
      if (far > 0.05) turn(root, Math.atan2(v.x, v.z), dt);
      if (far > go) { root.position.lerp(to, go / far); return; }
      root.position.copy(to);
      go -= far;
      o.legs.shift();
    }
    settle(o, false);
    if (o.cheers) { o.cheers = false; o.person.play('cheer', { onEnd: () => rest(o) }); }
  }

  function place(c: LiftCrowd, ids: readonly string[], now = false) {
    aboard = [...ids];
    cabin.updateMatrixWorld();
    for (const kind of KINDS) {
      for (let i = 0; i < c.people[kind]; i++) {
        const id = idOf(kind, i);
        let o = all.get(id);
        if (!o) {
          const person = kit.create(kind, i);
          view.lightPerson(person.root);
          view.scene.add(person.root);
          o = { person, kind, index: i, where: null, spot: null, legs: [], seat: 0, wait: 0, face: 0, cheers: false };
          all.set(id, o);
          if (kind === 'X' && !lite && lanterns.length < 2) {
            const light = new THREE.PointLight(0xffb25a, LANTERN, 5);
            light.layers.enableAll();
            light.userData.holder = person;
            view.scene.add(light);
            lanterns.push(light);
          }
        }
        const from = o.where, seat = o.seat, spot = o.spot;
        o.seat = Math.max(0, aboard.indexOf(id));
        o.where = aboard.includes(id) ? 'cabin' : sideOf(c, id, c.order) ? 'deck' : 'lobby';
        o.spot = o.where === 'cabin' ? null : spotOf(o, c);
        if (from !== o.where) o.cheers = from === 'cabin' && o.where === 'deck';
        if (!from || now) { o.cheers = false; settle(o); }
        else if (from !== o.where) route(o, from, o.where);
        else if (o.where === 'cabin' ? !o.legs.length : spot !== o.spot) {
          if (o.where !== 'cabin') route(o, from, from);
          // somebody else got on or off: make room with a short step
          else if (seatPoint(o).distanceTo(o.person.root.position) > 0.15 || seat !== o.seat) { const me = o; o.legs = [() => seatPoint(me)]; }
        }
      }
    }
    for (const [id, o] of all) if (o.index >= c.people[o.kind]) { o.person.dispose(); all.delete(id); }
  }

  return {
    place,
    cheer() { for (const o of all.values()) o.person.play('cheer', { onEnd: () => rest(o) }); },
    /** Where the head of everybody is drawn, for the little medallions. */
    heads() {
      return [...all].flatMap(([id, o]) => {
        const p = view.project(v.copy(o.person.root.position).setY(o.person.root.position.y + 2.05 * o.person.root.scale.y));
        return p?.visible ? [{ id, kind: o.kind, index: o.index, x: p.x, y: p.y }] : [];
      });
    },
    get busy() { for (const o of all.values()) if (o.legs.length) return true; return false; },
    /** Everybody at once where they were going. */
    finish() { for (const o of all.values()) if (o.legs.length) { o.cheers = false; settle(o); } },
    /** The cabin is waiting for them. */
    hurry(on: boolean) { rush = on; },
    /** Every frame: the riders go up and down with the cabin, which the physics moves. */
    update(dt: number) {
      cabin.updateMatrixWorld();
      for (const o of all.values()) {
        o.person.setLod(view.tier === 'low' ? 1 : 0);
        // on the plainest pictures the coat gives the shadow for the whole person, as in the river
        if (o.plain !== (view.tier === 'low')) { o.plain = view.tier === 'low'; o.person.root.traverse((m) => { const k = m as THREE.SkinnedMesh; if (k.isSkinnedMesh && !k.name.includes('_coat_')) k.castShadow = !o.plain; }); }
        if (o.legs.length) { if (dt > 0) advance(o, dt); } else {
          if (o.where === 'cabin') o.person.root.position.copy(seatPoint(o));
          if (dt > 0) turn(o.person.root, o.face, dt, 7);
        }
        o.person.update(dt);
      }
      for (const light of lanterns) {
        const holder = light.userData.holder as Person;
        light.visible = view.tier !== 'low';
        holder.root.updateMatrixWorld();
        holder.lampPosition(light.position);
        // pushed away from her own body: a point light a hand's width from cloth burns it white
        v.copy(light.position).sub(holder.root.position).setY(0).normalize();
        light.position.addScaledVector(v, 0.45).y -= 0.25;
      }
    },
    /** Who is under a point of the canvas, by how close the chest is drawn. */
    pick(x: number, y: number): { kind: Kind; index: number } | null {
      let best: One | null = null, near = 34;
      for (const o of all.values()) {
        const p = view.project(v.copy(o.person.root.position).setY(o.person.root.position.y + 1.1));
        const d = p?.visible ? Math.hypot(p.x - x, p.y - y) : Infinity;
        if (d < near) { near = d; best = o; }
      }
      return best && { kind: best.kind, index: best.index };
    },
    /** For the tests: where everybody is and whether they are in the cabin. */
    where: () => Object.fromEntries([...all].map(([id, o]) => {
      const p = o.person.root.position, local = cabin.worldToLocal(v.copy(p));
      return [id, { at: o.where, x: p.x, y: p.y, z: p.z, inside: (Math.abs(local.x) < CABIN.width / 2 && Math.abs(local.z) < CABIN.depth / 2 && Math.abs(local.y) < 0.2) }];
    })),
    dispose() {
      lanterns.forEach((l) => { l.removeFromParent(); l.dispose(); });
      kit.dispose();
      all.clear();
    },
  };
}
export type LiftPeople = Awaited<ReturnType<typeof createPeople>>;
