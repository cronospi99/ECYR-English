/* The people of the final scene: who stands on which bank, who is on the raft and
   how they get from one place to the other. The rules only count people; which ones
   they are comes from the play-through (roster.ts).
   They walk on what is there (people/walk.ts): quay, flight of steps, landing, gangway and deck, a foot on each tread.
   Every move can be cut short and always ends in the pose of the state. */
import * as THREE from 'three';
import { loadPeople, type ClipName, type Person } from '../people';
import { finish, still, stroll, Walk, type Footfall, type Place } from '../people/walk';
import { LANDING, treadY } from '../physics/layout';
import { KINDS, type Counts, type Kind } from '../rules';
import type { RiverScene } from '../scene';
import { boardingOf, idOf, sideOf, type Order, type PersonId } from '../roster';
import { groundAt, PEOPLE_SPOTS } from '../scene/layout';

export interface Crowd { people: Counts; far: Counts; raftSide: 0 | 1; order?: Order }
/** "X0", "Z1"… of whoever gets on with that load: those chosen, and the next in order where nobody was. */
export const boarding = (c: Crowd, load: Counts, chosen?: readonly PersonId[]): PersonId[] => boardingOf(c, load, { order: c.order, aboard: chosen });

type Bank = 'near' | 'far';
type Where = Bank | 'raft';
/** A point of the ground; on the deck, a third number: the height to stand at with both feet. */
type XZ = readonly [x: number, z: number, y?: number];
/** A footfall that remembers where it is: a step between quay and deck (`node`), or a point of the deck. */
interface Fall extends Footfall { node?: number; deck?: XZ; spot?: XZ }
interface One {
  person: Person; walk: Walk; kind: Kind; index: number;
  /** Where the state wants them, and where they stand or come from. */
  where: Where | null; home: Where | null;
  seat: XZ; /** The place they still have while they wait to move to another. */ standing: XZ | null; wait: number; way: Fall[] | null; small?: boolean; plain?: boolean; lean: number; face: number;
  /** Rowing, or ready to. */ rows?: boolean; oar?: { bone: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; lent: boolean };
}

/** Their pace (1.4 m/s, how anybody walks), and the one of somebody the raft is waiting for: hardly quicker, nobody trots. */
const HURRY = 1.2, RUSH = 1.25;
/** Seconds between two people on the steps. */
const GAP = 1.15;
/** Where they travel, looking ahead: [forward, to the right]. Who rows stands by the right-hand side, where the oar
 *  reaches the water (further out when the planks are on); who does not, on the other one. */
const ROWERS: readonly (readonly number[])[] = [[], [-0.25], [-0.85, 0.35], [-0.98, -0.2, 0.6]];
const GUESTS: readonly (readonly (readonly [number, number])[])[] = [[], [[0.3, -0.5]], [[-0.35, -0.6], [0.7, -0.5]], [[-0.6, -0.75], [0.6, -0.6], [0, 0.3]]];
const ROW_Z = { bare: 1.15, planked: 1.45 };
const LANTERN = 0.7;
const SIGN = { near: -1, far: 1 } as const;
const L = LANDING, TOP = L.top + 0.22, MOUTH = L.top + 0.6;
/** Bends on the way from the steps to each place, so that nobody goes through the rails, the rope or the upper landing. */
const VIA: Record<Bank, Partial<Record<Kind, readonly XZ[]>>> = {
  near: { X: [[-8.5, -0.9], [-8.15, -2.7], [-8.6, -5.5], [-9.9, -5.85]], Y: [[-8.5, -0.7]] },
  far: { Y: [[8.5, -0.7]] },
};

export async function createPeople(view: RiverScene, lite: boolean) {
  const kit = await loadPeople(view.renderer, { lite });
  const all = new Map<string, One>();
  const lanterns: THREE.PointLight[] = [];
  const v = new THREE.Vector3(), under = new THREE.Vector3(), q = new THREE.Quaternion(), under2 = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0);
  const raft = view.objects.raft, stage = view.gangways, deck = stage.deck;
  let aboard: string[] = [], side: 0 | 1 = 0, clock = 0, rush = false;
  /** When the last one took the steps, going down and coming up: each way has its own side. */
  const taken = [-9, -9];

  const restClip = (o: One): ClipName => (o.where === 'raft' && o.kind === 'Z' ? 'rest' : 'idle');
  const facing = () => (side ? -Math.PI / 2 : Math.PI / 2);
  const spotOf = (o: One, bank: Bank) => {
    const spots = PEOPLE_SPOTS[bank][o.kind];
    return spots[o.index % spots.length];
  };
  const onRaft = (o: One) => {
    const root = o.person.root;
    const at = o.standing ?? o.seat;
    raft.localToWorld(root.position.set(at[0], at[2] ?? deck.shoe(at[0], at[1], Math.PI / 2), at[1]));
    root.quaternion.setFromAxisAngle(yAxis, o.face);
    root.quaternion.premultiply(q.identity().slerp(raft.quaternion, o.lean)); // gets used to the swell little by little
  };
  /** The pose the state asks for, at once. */
  function settle(o: One, walked = false) {
    o.walk.stop(walked);
    o.way = null;
    o.standing = null;
    o.wait = 0;
    o.home = o.where;
    if (o.where === 'raft') { o.face = facing(); o.lean = walked ? 0 : 1; onRaft(o); }
    else if (o.where) {
      const [x, , z, yaw] = spotOf(o, o.where);
      o.person.root.position.set(x, groundAt(x, z), z);
      o.person.root.rotation.set(0, yaw, 0);
    }
    if (o.where !== 'raft') o.rows = false;
    o.person.play(o.rows ? 'row' : restClip(o), { fade: o.rows ? 0.35 : 0.2, speed: o.rows ? 0 : 1 });
  }

  /* ---------- ways ---------- */
  const deckPlace = (at: XZ): Place => {
    const found = new Map<string, [number, number, number]>(); // chosen once: a foot on the ground does not look for another place
    let y = at[2]; // the body goes as high as the foot that carries it
    return {
      at(out, up) { raft.localToWorld(out.set(at[0], y ??= deck.firm(at[0], at[1], Math.PI / 2)[2], at[1])); up.set(0, 1, 0).applyQuaternion(raft.quaternion); },
      // the shoe starts at the ankle, 5 cm behind its middle
      lay(p, yaw, foot) {
        const key = `${foot} ${yaw.toFixed(2)}`, dx = Math.sin(yaw) * 0.05, dz = Math.cos(yaw) * 0.05;
        let spot = found.get(key);
        if (!spot) { raft.worldToLocal(p); found.set(key, spot = deck.firm(p.x + dx, p.z + dz, yaw)); y = at[2] ?? spot[2]; }
        raft.localToWorld(p.set(spot[0] - dx, spot[2], spot[1] - dz));
      },
      over(p, yaw) { const { x, y: h, z } = raft.worldToLocal(under.copy(p)); return p.y + deck.shoe(x + Math.sin(yaw) * 0.05, z + Math.cos(yaw) * 0.05, yaw) - h; },
    };
  };
  const rampPlace = (bank: Bank, along: number, z: number): Place => {
    const ramp = stage.ramps[bank === 'near' ? 0 : 1], across = bank === 'near' ? z - L.ramp.z : L.ramp.z - z;
    return { at(out, up) { ramp.localToWorld(out.set(along, 0.005, across)); up.set(0, 1, 0).applyQuaternion(ramp.quaternion); } };
  };
  /** From the quay to the deck, a footfall each: the last step of the quay, the treads, the landing, the gangway, the deck. */
  function steps(o: One, bank: Bank, down: boolean): Fall[] {
    const s = SIGN[bank], z = L.lanes[down ? 0 : 1], back = (down ? 1 : -1) * o.walk.behind, yaw = (down ? -s : s) * (Math.PI / 2), beat = o.walk.beat * 0.84;
    const list: (Place & { deck?: XZ; rough?: boolean })[] = [still(s * (TOP + back), L.quay, z)];
    for (let k = 0; k < L.treads; k++) list.push({ ...still(s * (L.top - L.tread * (k + 0.5) + back), treadY(k), z), rough: true });
    list.push({ ...still(s * (L.edge + 0.36 + back), L.y, z), rough: true });
    for (const d of [0.2, 0.66]) list.push(rampPlace(bank, d - back, down ? z + 0.12 : z + 0.05));
    const point: XZ = [s * (0.97 + back), down ? z + 0.25 : z + 0.1];
    list.push({ ...deckPlace(point), deck: point, rough: true });
    return list.map(({ rough, ...p }, node) => ({ ...p, yaw, time: beat * (node > L.treads + 1 || !node ? 1.05 : 1), stair: rough, tag: node ? 'steps' : 'bank', node }));
  }
  /** Over the deck to a point of it. */
  function overDeck(from: XZ, to: XZ, o: One, yaw0: number): Fall[] {
    const far = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.ceil(far / 0.5 - 0.1), yaw = far > 0.25 ? Math.atan2(to[0] - from[0], to[1] - from[1]) : yaw0;
    return Array.from({ length: n }, (_, k): Fall => { const t = (k + 1) / n, deck: XZ = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]; return { ...deckPlace(deck), deck, yaw, time: o.walk.beat * 0.85, tag: 'deck' }; });
  }
  /** The bends between a point of the bank and the steps, in order from the steps. */
  function bends(o: One, bank: Bank): XZ[] {
    const s = SIGN[bank], spot = spotOf(o, bank);
    return [[s * MOUTH, NaN], ...(VIA[bank][o.kind] ?? []), [spot[0], spot[2]]];
  }
  const onBank = (o: One, points: XZ[], end?: number): Fall[] =>
    stroll(points.map((p) => [p[0], p[1]] as const), groundAt, { stride: o.walk.stride, beat: o.walk.beat, behind: o.walk.behind, end }).map((f) => { f.at(v, new THREE.Vector3()); return { ...f, spot: [v.x, v.z] as XZ }; });
  /** What is left of a way of bends from where somebody is on it. */
  function rest(list: XZ[], p: XZ): XZ[] {
    let best = 1, near = Infinity, foot: XZ = p; // the first corner still ahead
    for (let k = 1; k < list.length; k++) {
      const [a, b] = [list[k - 1], list[k]], dx = b[0] - a[0], dz = b[1] - a[1], t = THREE.MathUtils.clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const d = Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]);
      if (d < near - 1e-6) { near = d; best = t > 0 ? k : k - 1; foot = [a[0] + dx * t, a[1] + dz * t]; }
    }
    const joins: XZ[] = near > 0.2 && best ? [foot] : [];
    return [p, ...joins, ...list.slice(best).filter((w) => Math.hypot(w[0] - p[0], w[1] - p[1]) > 0.15)];
  }
  const bankOf = (x: number): Bank => (x < 0 ? 'near' : 'far');
  /** The way from a footfall (standing, or the step being taken) to where the state wants them; null = it cannot be walked. */
  function plan(o: One, from: Fall): Fall[] | null {
    const to = o.where as Where, out: Fall[] = [];
    if (to === 'raft') {
      const bank: Bank = side ? 'far' : 'near', z = L.lanes[0];
      let deck = from.deck, yaw = from.yaw;
      if (from.node === undefined && !deck) {
        from.at(v, new THREE.Vector3());
        if (bankOf(v.x) !== bank) return null;
        const list = bends(o, bank).map((w): XZ => (Number.isNaN(w[1]) ? [w[0], z] : w)), chain = steps(o, bank, true);
        chain[0].at(v, new THREE.Vector3());
        out.push(...onBank(o, [...rest([...list].reverse(), from.spot!), [v.x, v.z]]));
        out.pop();
        out.push(...chain); deck = chain.at(-1)!.deck!; yaw = chain.at(-1)!.yaw;
      } else if (from.node !== undefined) {
        const chain = steps(o, bank, true).slice(from.node + 1);
        out.push(...chain); deck = chain.at(-1)?.deck ?? from.deck!; yaw = chain.at(-1)?.yaw ?? yaw;
      }
      out.push(...overDeck(deck!, o.seat, o, yaw));
      finish(out, deckPlace(o.seat), out.at(-1)?.yaw ?? yaw, facing(), o.walk.beat, 'deck');
      for (let k = out.length - 1; k >= 0 && out[k].deck === undefined && out[k].tag === 'deck'; k--) out[k].deck = o.seat;
      return out;
    }
    const z = L.lanes[1], list = bends(o, to).map((w): XZ => (Number.isNaN(w[1]) ? [w[0], z] : w)), end = spotOf(o, to)[3];
    let start = from.spot;
    if (from.deck || from.node !== undefined) {
      if (!stage.docked(view.rows, to === 'near' ? 0 : 1)) return null;
      const chain = steps(o, to, false);
      if (from.node === undefined) out.push(...overDeck(from.deck!, chain.at(-1)!.deck!, o, from.yaw));
      const up = chain.slice(0, from.node ?? chain.length - 1).reverse();
      // the height changes between a footfall and the one below it: both are steps
      out.push(...up);
      (out.at(-1) ?? from).at(v, new THREE.Vector3());
      start = [v.x, v.z];
    } else { from.at(v, new THREE.Vector3()); if (bankOf(v.x) !== to) return null; }
    out.push(...onBank(o, rest(list, start!), end));
    return out;
  }
  const length = (way: readonly Fall[], until?: (f: Fall) => boolean) => { let t = 0; for (const f of way) { t += f.time; if (until?.(f)) return t; } return until ? -1 : t; };
  /** Sends somebody to where the state wants them. */
  function route(o: One) {
    const root = o.person.root, going = o.walk.busy;
    if (o.way && !going) o.way = null; // had not started yet
    const here: Fall = going ? (o.walk.next as Fall)
      : o.home === 'raft' ? { ...deckPlace(o.standing ?? o.seat), deck: o.standing ?? o.seat, yaw: o.face, time: 0, tag: 'deck' }
        : { ...still(root.position.x, root.position.y, root.position.z), spot: [root.position.x, root.position.z], yaw: 2 * Math.atan2(root.quaternion.y, root.quaternion.w), time: 0, tag: 'bank' };
    const way = plan(o, here);
    if (!way) return settle(o);
    if (going) { o.walk.change(way, restClip(o)); return; }
    const down = o.where === 'raft' ? 0 : 1, steep = (f: Fall) => f.node !== undefined && f.node > 0, t = o.home === o.where ? -1 : length(way, steep) / HURRY;
    o.wait = 0;
    o.rows = false;
    if (t >= 0) {
      const ready = down ? (1 - stage.down[o.where === 'near' ? 0 : 1]) * L.ramp.seconds : 0;
      const enter = Math.max(clock + t, taken[down] + GAP, clock + t + ready);
      taken[down] = enter;
      o.wait = enter - clock - t;
    }
    o.way = [here, ...way];
  }
  /** Who takes which place of the deck: those already there move as little as they can. */
  function seats() {
    const who = aboard.slice(0, 3).map((id) => all.get(id)!), entry = (side ? 1 : -1) * 1.1, ahead = side ? -1 : 1, rower = (o: One) => o.kind !== 'Z', n = who.filter(rower).length;
    const places = [...ROWERS[n].map((x) => [x, stage.planked ? ROW_Z.planked : ROW_Z.bare] as const), ...GUESTS[who.length - n]].map(([x, z]) => [x * ahead, z * ahead] as const);
    let best: number[] = [], least = Infinity;
    const go = (order: number[]) => {
      if (order.length === who.length) {
        const cost = order.reduce((sum, p, n) => sum + (who[n].home === 'raft' || who[n].walk.busy ? Math.hypot(places[p][0] - who[n].seat[0], places[p][1] - who[n].seat[1]) : 0.3 * Math.hypot(places[p][0] - entry, places[p][1] - 0.2)), 0);
        if (cost < least - 1e-6) { least = cost; best = order; }
        return;
      }
      for (let p = 0; p < places.length; p++) if (!order.includes(p) && p < n === rower(who[order.length])) go([...order, p]);
    };
    go([]);
    return who.map((_, n): XZ => { const [x, z] = places[best[n]], o = who[n]; return deck.level(x, z, facing(), o.walk.stance(o.kind === 'Z' ? 'rest' : 'idle'), n > 2 ? 2 : 8); });
  }
  /** Who rows takes the stance, in two short steps, and waits with the blade over the water. */
  function ready() {
    for (const o of all.values()) {
      if (o.where !== 'raft' || o.kind === 'Z' || o.way) continue;
      const here: Fall = { ...deckPlace(o.seat), deck: o.seat, yaw: o.face, time: 0, tag: 'deck' }, way: Fall[] = [];
      finish(way, deckPlace(o.seat), undefined, o.face, o.walk.beat * 1.15, 'deck');
      way.push({ ...way[0] });
      for (const f of way) f.deck = o.seat;
      o.rows = true;
      o.way = [here, ...way];
      o.wait = 0;
    }
  }
  /** The clip rows on an empty floor: here the oar goes down and out until the blade is in the water. */
  function dip(o: One) {
    const bone = o.person.bone('Oar');
    if (!bone) return;
    const oar = (o.oar ??= { bone, p: new THREE.Vector3(), q: new THREE.Quaternion(), lent: false }), k = o.person.root.scale.y;
    oar.lent = true; oar.p.copy(bone.position); oar.q.copy(bone.quaternion);
    o.person.root.updateMatrixWorld(true);
    const at = bone.getWorldPosition(new THREE.Vector3()), turn = bone.getWorldQuaternion(new THREE.Quaternion()), down = v.set(0, -1, 0).applyQuaternion(turn).clone();
    const roll = q.setFromAxisAngle(new THREE.Vector3(Math.sin(o.face), 0, Math.cos(o.face)), stage.planked ? -0.17 : -0.05), hands = at.clone().addScaledVector(down, -0.24);
    at.sub(hands).applyQuaternion(roll).add(hands).addScaledVector(down.applyQuaternion(roll), Math.max(0, (o.seat[2] ?? 0.15) + 0.22 - 0.29 * k) / 0.9 + (stage.planked ? 0.12 : 0));
    bone.parent!.getWorldQuaternion(under2).invert();
    bone.position.copy(bone.parent!.worldToLocal(at));
    bone.quaternion.copy(under2.multiply(roll.multiply(turn)));
  }
  const undip = (o: One) => { const a = o.oar; if (a?.lent) { a.lent = false; a.bone.position.copy(a.p); a.bone.quaternion.copy(a.q); } };

  function place(c: Crowd, ids: readonly string[], now = false) {
    aboard = [...ids];
    for (const o of all.values()) if (o.rows) { o.rows = false; if (!o.way) o.person.play(restClip(o)); }
    side = c.raftSide;
    raft.updateMatrixWorld();
    const moved: One[] = [];
    for (const kind of KINDS as readonly Kind[]) {
      for (let i = 0; i < c.people[kind]; i++) {
        const id = `${kind}${i}`;
        let o = all.get(id);
        if (!o) {
          const person = kit.create(kind, i);
          view.lightPerson(person.root); // without it they read dark against the floor
          view.scene.add(person.root);
          o = { person, walk: new Walk(person), kind, index: i, where: null, home: null, seat: [0, 0.3], standing: null, wait: 0, way: null, lean: 1, face: 0 };
          all.set(id, o);
          if (kind === 'X' && !lite && lanterns.length < 2) {
            const light = new THREE.PointLight(0xffb25a, LANTERN, 5);
            light.layers.enableAll();
            light.userData.holder = person;
            view.scene.add(light);
            lanterns.push(light);
          }
        }
      }
    }
    stage.survey();
    const spots = seats();
    for (const [id, o] of all) {
      if (o.index >= c.people[o.kind]) { o.person.dispose(); all.delete(id); continue; }
      const from = o.where, to: Where = aboard.includes(id) ? 'raft' : sideOf(c, idOf(o.kind, o.index), c.order) ? 'far' : 'near', seat = to === 'raft' ? spots[aboard.indexOf(id)] ?? [0, 0] : o.seat;
      const shifted = to === 'raft' && from === 'raft' && (seat[0] !== o.seat[0] || seat[1] !== o.seat[1]);
      o.standing = o.home === 'raft' && !o.walk.busy ? o.standing ?? o.seat : null;
      o.seat = seat;
      o.where = to;
      if (!from || now) { o.standing = null; settle(o); } else if (from !== to || shifted) moved.push(o);
    }
    // the nearest to the steps goes first
    const far = (o: One) => (o.home === 'raft' ? -Math.abs(o.person.root.position.x) : Math.abs(o.person.root.position.x) + Math.abs(o.person.root.position.z) * 0.8);
    for (const o of moved.sort((a, b) => far(a) - far(b))) {
      if (o.way && !o.walk.busy && o.home === o.where && o.where !== 'raft') settle(o); // changed their mind before the first step
      else route(o);
    }
  }
  function advance(o: One, dt: number) {
    if (o.wait > 0) { o.wait -= dt * (rush ? RUSH / HURRY : 1); if (o.home === 'raft') onRaft(o); return; }
    if (!o.walk.busy) { o.walk.start(o.way!, o.rows ? 'row' : restClip(o)); o.standing = null; }
    if (o.walk.advance(dt, rush ? RUSH : HURRY)) {
      const arrived = o.where === 'far' && o.home !== 'far';
      settle(o, true);
      if (arrived) o.person.play('cheer', { onEnd: () => o.person.play('idle') });
    } else o.walk.body();
  }

  /** Drawn small (most of the time) they need fewer triangles; the best pictures always have them all. */
  function detail() {
    const { camera } = view, tall = camera.projectionMatrix.elements[5] * 1.8 * 0.5 * view.renderer.domElement.clientHeight;
    for (const o of all.values()) {
      const px = tall / Math.max(1, camera.position.distanceTo(o.person.root.position));
      o.small = view.tier !== 'high' && px < (o.small ? 170 : 150);
      o.person.setLod(o.small ? 1 : 0);
      // on the plainest pictures the coat gives the shadow for the whole person
      if (o.plain !== (view.tier === 'low')) { o.plain = view.tier === 'low'; o.person.root.traverse((m) => { const k = m as THREE.SkinnedMesh; if (k.isSkinnedMesh && !k.name.includes('_coat_')) k.castShadow = !o.plain; }); }
    }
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
    get busy() { return [...all.values()].some((o) => !!o.way); },
    /** Everybody at once where they were going. */
    finish() { for (const o of all.values()) if (o.way) settle(o); },
    /** The raft is waiting for them. */
    hurry(on: boolean) { rush = on; },
    ready,
    /** For the tests: the soles of everybody, the ground each one is on, and where the bodies are. */
    trace: () => [...all].map(([id, o]) => ({ id, walking: o.walk.busy, where: o.where, at: o.person.root.position.toArray(), feet: o.walk.soles() })),
    /** Every frame: the riders follow the raft, which the physics moves. `stroke` = how far into which stroke they are. */
    update(dt: number, stroke: number) {
      clock += dt;
      raft.updateMatrixWorld();
      for (const o of all.values()) {
        if (o.way) { if (dt > 0) advance(o, dt); } else if (o.where === 'raft') { o.lean = Math.min(1, o.lean + dt * 3); onRaft(o); }
        const pulls = o.rows && !o.walk.busy;
        o.walk.free(); undip(o);
        if (pulls) o.person.seek(Math.max(0, stroke)); // the clip goes with the raft, not with the clock
        o.person.update(dt);
        o.walk.plant(dt);
        if (stage.planked && o.home === 'raft' && !o.walk.busy) o.walk.stand(dt || 1, (p, yaw) => { const top = (o.standing ?? o.seat)[2] ?? 0, { x, z } = raft.worldToLocal(p); return deck.shoe(x + Math.sin(yaw) * 0.05, z + Math.cos(yaw) * 0.05, yaw) - top; });
        if (pulls) dip(o);
      }
      detail();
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
