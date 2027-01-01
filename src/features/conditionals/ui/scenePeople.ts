/* The people of the final scene: who stands on which bank, who is on the raft and
   how they get from one place to the other. The rules only count people; which ones
   they are comes from the play-through (roster.ts).
   Every move can be cut short and always ends in the pose of the state. */
import * as THREE from 'three';
import { loadPeople, type ClipName, type Person } from '../people';
import { SEATS } from '../physics';
import { KINDS, type Counts, type Kind } from '../rules';
import type { RiverScene } from '../scene';
import { boardingOf, idOf, sideOf, type Order, type PersonId } from '../roster';
import { PEOPLE_SPOTS } from '../scene/layout';

export interface Crowd { people: Counts; far: Counts; raftSide: 0 | 1; order?: Order }
/** "X0", "Z1"… of whoever gets on with that load: those chosen, and the next in order where nobody was. */
export const boarding = (c: Crowd, load: Counts, chosen?: readonly PersonId[]): PersonId[] => boardingOf(c, load, { order: c.order, aboard: chosen });

type Where = 'near' | 'far' | 'raft';
type Leg = { walk: () => THREE.Vector3 } | { step: number; toY: number };
interface One { person: Person; kind: Kind; index: number; where: Where | null; legs: Leg[]; t: number; fromY: number; seat: number; wait: number }

const DECK = 0.15, QUAY = 1.2, LANE = 7.6;
/** Where the step between quay and deck starts, on each side. */
const QUAY_EDGE = 5.95, RAFT_EDGE = 5.15;
const LANTERN = 0.7;
const HURRY = 1.9; // walking at life speed would keep the class waiting
const SIGN = { near: -1, far: 1 } as const;

export async function createPeople(view: RiverScene, lite: boolean) {
  const kit = await loadPeople(view.renderer, { lite });
  const all = new Map<string, One>();
  const lanterns: THREE.PointLight[] = [];
  const v = new THREE.Vector3();
  let aboard: string[] = [], rowing = false, side: 0 | 1 = 0;

  const restClip = (o: One): ClipName => (o.where === 'raft' && o.kind === 'Z' ? 'rest' : 'idle');
  const seatPoint = (o: One) => {
    const at = SEATS[Math.min(3, aboard.length)][o.seat] ?? [0, 0];
    return view.objects.raft.localToWorld(new THREE.Vector3(at[0], DECK, at[1]));
  };
  const spotOf = (o: One, bank: 'near' | 'far') => {
    const spots = PEOPLE_SPOTS[bank][o.kind];
    return spots[o.index % spots.length];
  };
  const onRaft = (o: One) => {
    o.person.root.position.copy(seatPoint(o));
    o.person.root.quaternion.copy(view.objects.raft.quaternion);
    o.person.root.rotateY(side ? -Math.PI / 2 : Math.PI / 2);
  };
  /** The pose the state asks for, at once. */
  function settle(o: One) {
    o.legs = [];
    o.t = 0;
    if (o.where === 'raft') onRaft(o);
    else if (o.where) {
      const [x, y, z, facing] = spotOf(o, o.where);
      o.person.root.position.set(x, y, z);
      o.person.root.rotation.set(0, facing, 0);
    }
    o.person.play(rowing && o.where === 'raft' && o.kind !== 'Z' ? 'row' : restClip(o), { fade: 0.15 });
  }
  /* Barrels sit behind x = 11 and the bollards outside |z| < 3: the lane at |x| = 7.6, in
     line with the raft, is free on both banks. */
  const at = (x: number, y: number, z: number) => () => new THREE.Vector3(x, y, z);
  function route(o: One, from: Where, to: Where) {
    const root = o.person.root, lane = () => view.objects.raft.position.z + (o.seat - 1) * 0.85;
    if (to === 'raft' && from !== 'raft') {
      const s = SIGN[from], z = lane();
      o.legs = [{ walk: at(s * LANE, QUAY, z) }, { walk: at(s * QUAY_EDGE, QUAY, z) }, { step: -s, toY: DECK }, { walk: () => seatPoint(o) }];
    } else if (from === 'raft' && to !== 'raft') {
      const s = SIGN[to], [x, y, zz] = spotOf(o, to), z = lane();
      o.legs = [{ walk: () => new THREE.Vector3(s * RAFT_EDGE, DECK, root.position.z) }, { step: s, toY: QUAY }, { walk: at(s * LANE, QUAY, z) }, { walk: at(x, y, zz) }];
    } else return settle(o); // across the river without the raft: the story skips there
    o.t = 0;
    o.wait = o.seat * 0.45; // one after another, not through each other
  }
  const turn = (root: THREE.Object3D, yaw: number, dt: number) => {
    const d = Math.atan2(Math.sin(yaw - root.rotation.y), Math.cos(yaw - root.rotation.y));
    root.rotation.set(0, root.rotation.y + d * Math.min(1, dt * 12), 0);
  };
  function advance(o: One, dt: number) {
    const leg = o.legs[0], root = o.person.root;
    if (o.wait > 0) { o.wait -= dt; return; }
    if ('walk' in leg) {
      const to = leg.walk(), speed = (o.person.info('walk')?.speed || 1.3) * root.scale.x * HURRY; // feet and ground agree
      v.copy(to).sub(root.position);
      const far = Math.hypot(v.x, v.z), go = speed * dt;
      if (far > 0.05) turn(root, Math.atan2(v.x, v.z), dt);
      o.person.play('walk', { fade: 0.15, speed: HURRY });
      if (far <= go) { root.position.copy(to); o.legs.shift(); o.t = 0; } else root.position.lerp(to, go / far);
    } else {
      const info = o.person.info('step'), length = (info?.duration || 1) / 1.5;
      if (o.t === 0) {
        o.fromY = root.position.y;
        root.rotation.set(0, leg.step * Math.PI / 2, 0);
        o.person.play('step', { fade: 0.1, speed: 1.5 });
      }
      o.t += dt;
      const k = Math.min(1, o.t / length);
      root.position.y = THREE.MathUtils.lerp(o.fromY, leg.toY, k * k * (3 - 2 * k));
      if (k >= 1) {
        // the clip walked forward on its bones: the root catches up
        root.position.x += leg.step * (info?.travel ?? 0.8);
        o.person.play('walk', { fade: 0, speed: HURRY });
        o.legs.shift();
        o.t = 0;
      }
    }
    if (o.legs.length) return;
    const arrived = o.where === 'far';
    settle(o);
    if (arrived) o.person.play('cheer', { onEnd: () => o.person.play('idle') });
  }

  function place(c: Crowd, ids: readonly string[], now = false) {
    aboard = [...ids];
    side = c.raftSide;
    view.objects.raft.updateMatrixWorld();
    for (const kind of KINDS as readonly Kind[]) {
      for (let i = 0; i < c.people[kind]; i++) {
        const id = `${kind}${i}`;
        let o = all.get(id);
        if (!o) {
          const person = kit.create(kind, i);
          view.lightPerson(person.root); // without it they read dark against the floor
          view.scene.add(person.root);
          o = { person, kind, index: i, where: null, legs: [], t: 0, fromY: 0, seat: 0, wait: 0 };
          all.set(id, o);
          if (kind === 'X' && !lite && lanterns.length < 2) {
            const light = new THREE.PointLight(0xffb25a, LANTERN, 5);
            light.layers.enableAll();
            light.userData.holder = person;
            view.scene.add(light);
            lanterns.push(light);
          }
        }
        const from = o.where, to: Where = aboard.includes(id) ? 'raft' : sideOf(c, idOf(kind, i), c.order) ? 'far' : 'near';
        o.seat = Math.max(0, aboard.indexOf(id));
        o.where = to;
        if (!from || now) settle(o);
        else if (from !== to) route(o, from, to);
        else if (o.legs.length === 0 && to === 'raft') onRaft(o);
      }
    }
    for (const [id, o] of all) if (o.index >= c.people[o.kind]) { o.person.dispose(); all.delete(id); }
  }

  return {
    place,
    cheer() { for (const o of all.values()) o.person.play('cheer', { onEnd: () => o.person.play('idle') }); },
    /** Where the head of everybody is drawn, for the little medallions. */
    heads() {
      return [...all].flatMap(([id, o]) => {
        const p = view.project(v.copy(o.person.root.position).setY(o.person.root.position.y + 2.05 * o.person.root.scale.y));
        return p?.visible ? [{ id, kind: o.kind, index: o.index, x: p.x, y: p.y }] : [];
      });
    },
    get busy() { return [...all.values()].some((o) => o.legs.length > 0); },
    /** Everybody at once where they were going. */
    finish() { for (const o of all.values()) if (o.legs.length) settle(o); },
    /** Every frame: the riders follow the raft, which the physics moves. */
    update(dt: number, sailing: boolean) {
      view.objects.raft.updateMatrixWorld();
      if (sailing !== rowing) {
        rowing = sailing;
        for (const o of all.values()) if (o.where === 'raft') o.person.play(sailing && o.kind !== 'Z' ? 'row' : restClip(o));
      }
      for (const o of all.values()) {
        if (o.legs.length) { if (dt > 0) advance(o, dt); } else if (o.where === 'raft') onRaft(o);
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
        const p = view.project(v.copy(o.person.root.position).setY(o.person.root.position.y + 1));
        const d = p?.visible ? Math.hypot(p.x - x, p.y - y) : Infinity;
        if (d < near) { near = d; best = o; }
      }
      return best && { kind: best.kind, index: best.index };
    },
    dispose() {
      lanterns.forEach((l) => { l.removeFromParent(); l.dispose(); });
      kit.dispose();
      all.clear();
    },
  };
}
export type RiverPeople = Awaited<ReturnType<typeof createPeople>>;
