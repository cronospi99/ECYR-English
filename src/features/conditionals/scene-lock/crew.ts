/* The people of the lock: the two operators on their platforms, who turn the wheels, point at what moves and hold on to
   the rail when it shakes, and the two divers of the last case. The clips only know how to stand, walk and cheer: the
   arms are bent here, after the clip, towards a point in the world. */
import * as THREE from 'three';
import type { StepId } from '../modes/sequence/machine';
import type { PeopleKit, Person } from '../people';
import { CREW, CREW_SIZE, DECK_Y, QUAY } from '../physics/lock/layout';
import { lightPerson } from '../scene/materials';
import type { Mats } from '../scene/props';
import { buildBlanket } from './loads';
import { WHEELS } from './plant';

const S = new THREE.Vector3(), E = new THREE.Vector3(), H = new THREE.Vector3(), D = new THREE.Vector3(), P = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), elbow = new THREE.Vector3();
const Q = new THREE.Quaternion(), W = new THREE.Quaternion(), U = new THREE.Quaternion(), K = new THREE.Quaternion();
/** Turns a bone so that the direction `from` (world) goes `k` of the way to `to`. */
function turn(bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, k: number) {
  Q.setFromUnitVectors(A.copy(from).normalize(), B.copy(to).normalize());
  if (k < 1) Q.slerp(K.identity(), 1 - k);
  bone.getWorldQuaternion(W).premultiply(Q);
  bone.parent!.getWorldQuaternion(U).invert();
  bone.quaternion.copy(U.multiply(W));
  bone.updateMatrixWorld(true);
}
interface Arm { upper: THREE.Object3D; fore: THREE.Object3D; hand: THREE.Object3D; side: 1 | -1 }
const bone = (root: THREE.Object3D, n: string) => root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n));
const armOf = (root: THREE.Object3D, s: 'L' | 'R'): Arm => ({ upper: bone(root, `Bip01 ${s} UpperArm`)!, fore: bone(root, `Bip01 ${s} Forearm`)!, hand: bone(root, `Bip01 ${s} Hand`)!, side: s === 'L' ? 1 : -1 });
/** Hand to a point of the world, elbow out and down. */
function reach(root: THREE.Object3D, { upper, fore, hand, side }: Arm, to: THREE.Vector3, k: number) {
  if (k <= 0.001) return;
  upper.getWorldPosition(S); fore.getWorldPosition(E); hand.getWorldPosition(H);
  const a = S.distanceTo(E), b = E.distanceTo(H);
  D.copy(to).sub(S); const d = Math.min(D.length(), (a + b) * 0.995); D.normalize();
  root.localToWorld(P.set(side * 0.75, 0.6, -0.25)).sub(S); P.addScaledVector(D, -P.dot(D)).normalize();
  const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
  elbow.copy(S).addScaledVector(D, along).addScaledVector(P, out);
  turn(upper, E.sub(S), P.copy(elbow).sub(S), k);
  fore.getWorldPosition(E); hand.getWorldPosition(H);
  turn(fore, H.sub(E), P.copy(to).sub(E), k);
}
const ease = (k: number) => k * k * (3 - 2 * k);
/** Who does what, and on which wheel. */
const LEFT: readonly StepId[] = ['close-inner', 'open-inner', 'open-vent', 'close-vent', 'drain', 'hook', 'release', 'charge', 'heat'];
const WHEEL: Partial<Record<StepId, 'vent' | 'outer'>> = { 'close-inner': 'vent', 'open-inner': 'vent', 'open-vent': 'vent', 'close-vent': 'vent', 'close-outer': 'outer', 'open-outer': 'outer' };

export interface CrewCue { step: StepId | null; /** What they look at and point to. */ target: THREE.Vector3; /** 0..1: it shakes, hold on. */ hold: number; /** Seconds, for what repeats. */ clock: number }

interface Worker { person: Person; i: 0 | 1; arms: [Arm, Arm]; work: number; point: number; hold: number; at: number; yaw: number }
const shade = (list: readonly { person: Person }[], on: boolean) => { for (const { person } of list) person.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) o.castShadow = on; }); };
export class Operators {
  private list: Worker[] = []; private v = new THREE.Vector3();
  constructor(kit: PeopleKit, scene: THREE.Scene) {
    // the watchman's yellow, a little deeper: he stands right under a lamp
    for (const i of [0, 1] as const) {
      const person = i ? kit.create('X', 1) : kit.create('Y', { variant: 'a', coat: '#a87a22', skin: '#d9c3b4', height: 1 }), [x, y, z, a] = CREW[i];
      person.root.position.set(x, y, z); person.root.rotation.y = a; person.root.scale.multiplyScalar(CREW_SIZE); lightPerson(person.root);
      scene.add(person.root);
      this.list.push({ person, i, arms: [armOf(person.root, 'L'), armOf(person.root, 'R')], work: 0, point: 0, hold: 0, at: x, yaw: a });
    }
  }
  get people() { return this.list.map((w) => w.person); }
  update(dt: number, c: CrewCue, calm: boolean) {
    for (const w of this.list) {
      const { person, i, arms } = w, root = person.root, mine = c.step !== null && LEFT.includes(c.step) === (i === 0), wheel = mine ? WHEEL[c.step!] : undefined, near = 1 - Math.exp(-dt * 6);
      w.hold += ((c.hold > 0.12 ? 1 : 0) - w.hold) * (1 - Math.exp(-dt * (c.hold > 0.12 ? 12 : 1.6)));
      w.work += ((wheel && w.hold < 0.3 ? 1 : 0) - w.work) * near; w.point += ((mine && !wheel && w.hold < 0.3 ? 1 : 0) - w.point) * near;
      const [hx, , , ha] = CREW[i], s = i ? 1 : -1, want = Math.max(w.work, 0), k = ease(Math.min(1, want * 1.05));
      w.at = hx - s * 0.36 * k; w.yaw = ha + (-s * 1.05 - ha) * k;
      root.position.x = w.at; root.rotation.y = w.yaw; root.position.y = DECK_Y - 0.05 * ease(w.hold);
      person.update(dt); bone(root, 'Oar')?.scale.setScalar(1e-4);
      if (w.work + w.point + w.hold < 0.01) continue;
      root.updateMatrixWorld(true);
      if (w.work > 0.01) { // both hands on the rim, pulling down and going back for more
        const [x, y, z, r] = WHEELS[i ? 'outer' : 'vent'], phase = calm ? 0.35 : (c.clock * 1.4) % 1, pull = phase < 0.7 ? 1 - phase / 0.35 : -1 + ((phase - 0.7) / 0.3) * 2;
        for (const a of arms) { if (i && a.side < 0) continue; const t = (a.side * s < 0 ? 1.95 : 1.05) + pull * 0.32 * a.side; reach(root, a, this.v.set(x + Math.cos(t) * r * 0.95, y + Math.sin(t) * r * 0.95, z + 0.05), ease(w.work)); }
      }
      if (w.point > 0.01) { arms[0].upper.getWorldPosition(this.v); this.v.add(D.copy(c.target).sub(this.v).normalize().multiplyScalar(0.9)); this.v.y += calm ? 0 : Math.sin(c.clock * 5) * 0.03; reach(root, arms[0], this.v, ease(w.point)); }
      if (w.hold > 0.01) for (const a of arms) { if (i && a.side < 0) continue; reach(root, a, this.v.set(w.at + a.side * 0.3, DECK_Y + 1.02, 1.56), ease(w.hold)); }
    }
  }
  play(name: 'idle' | 'cheer') { for (const { person } of this.list) person.play(name, name === 'cheer' ? { onEnd: () => person.play('idle') } : {}); }
  lod(n: 0 | 1) { for (const { person } of this.list) person.setLod(n); }
  shadows(on: boolean) { shade(this.list, on); }
}

/** Inside the cabin, in its own frame: x, z, facing. */
const SEATS = [[-0.36, 0.22, 0.35], [0.38, 0.18, -0.3]] as const, FLOOR = -0.9;
const HIDE = ['Oar', 'Can', 'Lantern', 'LanternLight'];
export class Divers {
  private list: { person: Person; arms: [Arm, Arm]; blanket: THREE.Object3D }[] = []; private v = new THREE.Vector3(); private out = -1;
  constructor(kit: PeopleKit, private cabin: THREE.Object3D, private scene: THREE.Scene, mats: Mats) {
    for (const i of [0, 1]) {
      const person = i ? kit.create('X', { variant: 'a', coat: '#54707a', height: 0.93 }) : kit.create('Z', { variant: 'b', coat: '#8a7a4c', skin: '#e0c4b2', height: 0.92 }), blanket = buildBlanket(mats);
      lightPerson(person.root); person.root.add(blanket); blanket.visible = false; cabin.add(person.root);
      for (const n of HIDE) bone(person.root, n)?.scale.setScalar(1e-4);
      this.list.push({ person, arms: [armOf(person.root, 'L'), armOf(person.root, 'R')], blanket });
    }
    this.seat();
  }
  get people() { return this.list.map((d) => d.person); }
  private seat() { this.out = -1; this.list.forEach(({ person, blanket }, i) => { if (person.root.parent !== this.cabin) this.cabin.add(person.root); person.root.position.set(SEATS[i][0], FLOOR, SEATS[i][1]); person.root.rotation.y = SEATS[i][2]; blanket.visible = false; person.play('idle', { at: i * 0.4 }); }); }
  /** `cold`: seconds since they stepped out shivering (-1 = they are inside); `wave`: they greet from the window. */
  update(dt: number, cold: number, wave: number, warmth: number, calm: boolean) {
    if (cold < 0 && this.out >= 0) this.seat();
    this.list.forEach(({ person, arms, blanket }, i) => {
      const root = person.root;
      if (cold >= 0) { // through the city gate to the quay, one after the other, and there they get their blankets
        if (root.parent !== this.scene) this.scene.add(root);
        const way = [[-2.0, -2.1], [-3.5, -3.75], [-5.9, -3.3], [-8.9, -0.6], [-7.5, 2.0], QUAY[i]] as const, t = Math.max(0, cold - 0.25 - i * 0.7) / 4.2, k = Math.min(1, t) * (way.length - 1), q = Math.min(way.length - 2, Math.floor(k)), f = k - q, [a, b] = [way[q], way[q + 1]], there = t >= 1;
        const shiver = calm ? 0 : Math.sin(cold * 47 + i) * 0.006 * Math.min(1, cold);
        root.position.set(a[0] + (b[0] - a[0]) * f + shiver, q ? 0.02 : 0.3 - 0.28 * f, a[1] + (b[1] - a[1]) * f);
        const yaw = there ? 0.25 - i * 0.5 : Math.atan2(b[0] - a[0], b[1] - a[1]), d = Math.atan2(Math.sin(yaw - root.rotation.y), Math.cos(yaw - root.rotation.y)); root.rotation.set(there ? 0.07 : 0, root.rotation.y + d * Math.min(1, dt * 9), 0);
        root.visible = t > 0; blanket.visible = there; person.play(there ? 'idle' : 'walk', { speed: 1.5 }); this.out = cold;
      } else root.visible = true;
      person.update(dt);
      for (const n of HIDE) bone(root, n)?.scale.setScalar(1e-4);
      const hug = cold >= 0 ? Math.min(1, cold) : Math.max(0, 1 - warmth * 1.6) * (1 - wave);
      if (hug < 0.01 && wave < 0.01) return;
      root.updateMatrixWorld(true);
      // arms crossed while it is cold; a hand up when all is well
      if (hug > 0.01) for (const a of arms) reach(root, a, root.localToWorld(this.v.set(-a.side * 0.13, 1.18 + a.side * 0.05, 0.24)), hug * 0.95);
      if (wave > 0.01) reach(root, arms[i], root.localToWorld(this.v.set(arms[i].side * (0.42 + (calm ? 0 : 0.10 * Math.sin(root.userData.wave as number))), 1.74, 0.22)), wave);
      root.userData.wave = ((root.userData.wave as number | undefined) ?? i) + dt * 9;
    });
  }
  /** Out of the cabin and glad: the end of the case. */
  cheer() { for (const { person } of this.list) person.play('cheer', { onEnd: () => person.play('idle') }); }
  lod(n: 0 | 1) { for (const { person } of this.list) person.setLod(n); }
  shadows(on: boolean) { shade(this.list, on); }
}
