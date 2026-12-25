import { Group, type Camera } from "three";
import { Character, PERSON_HEIGHT, PERSON_SCALE } from "./character";
import { CURB } from "./city";
import { NameTags, type Tag } from "./nametags";
import { interiorUniforms } from "./pbr";
import { Blobs } from "../world/blobs";
import { ClassCrowd, type ClassDetail, type Kid } from "../people/classcrowd";
import { rocketboxLite, rocketboxOK } from "../people/rocketbox";
import { mulberry32 } from "../core/rng";
import { CharacterModel } from "../game/characterModel";
import type { Outfit } from "./npcData";
import type { Peer } from "../net/protocol";

/**
 * The other students, drawn in your city.
 *
 * A classmate is the same low-poly person as everybody else, in colours dealt
 * from their name so the same student looks the same on every screen in the
 * room, with their name on a small tag above them. The name tag is the one
 * place in this game where floating text is right: the whole point of the mode
 * is that the person crossing the road is somebody you know, and a nameless
 * body on the pavement is indistinguishable from a citizen.
 *
 * Since students choose their character, a classmate is drawn as whoever they
 * made: their own colours, their own hat, and the rigged robot if that is what
 * they picked. The colours dealt from a name are still there as the fallback,
 * for anybody on an older version who joins without saying what they look like.
 *
 * Positions arrive ten times a second, which is a fifth of a frame rate, so
 * every classmate is eased towards the last thing the server said rather than
 * snapped to it. The alternative is a room full of people teleporting, which
 * looks broken even though the data is perfect.
 *
 * Dec 2026: the bodies are one instanced crowd (people/classcrowd.ts) and the
 * names one picture (nametags.ts), so thirty students cost about as much as
 * three did. On the tiers that have faces that move, whoever comes within a few
 * metres steps out of the crowd and gets their full model. If the people cannot
 * be had at all, everybody gets the older bodies one by one, as before.
 */

/** How fast a classmate catches up with where the server last put them. */
const SMOOTHING = 9;

/** A classmate is not simulated once they are this far away. */
const SIM_RANGE = 70;

/** Ground speed the low-poly walk cycle runs at full tilt. */
const WALK_CYCLE_SPEED = 2.5;

/** Ease an angle towards another the short way round. */
function turnTowards(from: number, to: number, dt: number): number {
  let delta = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return from + delta * Math.min(1, 10 * dt);
}

/** Clothes dealt from a name, so a student looks the same on every screen. */
function colours(name: string): { shirt: string; pants: string; skin: string; hair: string } {
  let seed = 0;
  for (let i = 0; i < name.length; i++) seed = (seed * 31 + name.charCodeAt(i)) | 0;
  const rand = mulberry32(seed || 1);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  return {
    shirt: pick(["#e8637c", "#4fbf8f", "#54a8e8", "#f0d060", "#8f5be8", "#e8a33f", "#3fc4c4"]),
    pants: pick(["#3f4a6b", "#33384a", "#5a4a7a", "#7a5f3a", "#2f3542"]),
    skin: pick(["#f0c39a", "#e8b98d", "#d8a273", "#c78a5c", "#8a5a33", "#b3764a"]),
    hair: pick(["#241a12", "#5a3a20", "#a8462c", "#dcdcdc", "#1a1410", "#6a3ad0"]),
  };
}

/** How many of the full models at once, and how close they have to be. */
const FULL = 5, FULL_NEAR = 6.5, FULL_FAR = 9;
/** Most people in a class that can be drawn (the protocol stops at twelve). */
const MOST = 40;
const DETAIL: Record<"low" | "medium" | "high", ClassDetail> = { low: { near: 4, dist: 6 }, medium: { near: 10, dist: 11 }, high: { near: MOST, dist: 40 } };

interface View {
  peer: Peer;
  /** Their place in the crowd. */
  kid: Kid | null;
  /** A model of their own: next to you, or when there is no crowd to be in. */
  character: Character | null;
  /** The rigged robot, only without a crowd. */
  robot: CharacterModel | null;
  tag: Tag | null;
  group: Group;
  far: number;
  /** Where the server last said they were; the body eases towards it. */
  target: { x: number; z: number; facing: number };
}

export class Classmates {
  readonly group = new Group();
  private readonly views = new Map<string, View>();
  private readonly list: View[] = [];
  private crowd: ClassCrowd | null = null;
  private tags: NameTags | null = null;
  private readonly blobs = new Blobs(MOST);
  /** The sun draws shadows at all on this tier. */
  shadows = true;
  private detail: ClassDetail = { ...DETAIL.medium };

  constructor() { this.group.add(this.blobs.mesh); }

  /** What a quality tier can afford; `k` is the governor's share of it. */
  setDetail(tier: "low" | "medium" | "high", k = 1): void {
    const d = DETAIL[tier];
    this.detail.near = Math.max(3, Math.round(d.near * k)); this.detail.dist = Math.max(DETAIL.low.dist, d.dist * k);
  }

  private looks(peer: Peer) {
    const look = peer.look;
    return look
      ? { shirt: look.shirt, pants: look.pants, skin: look.skin, hair: look.hair, outfit: look.outfit as Outfit, kind: look.kind as string }
      : { ...colours(peer.name), outfit: (peer.role === "teacher" ? "glasses" : "backpack") as Outfit };
  }

  add(peer: Peer): void {
    if (this.views.has(peer.id)) return;
    const holder = new Group();
    holder.position.set(peer.x, CURB, peer.z);
    holder.rotation.y = 0;
    this.group.add(holder);
    if (!this.tags) { this.tags = new NameTags(MOST); this.group.add(this.tags.mesh); }
    const view: View = { peer, kid: null, character: null, robot: null, tag: this.tags.add(peer.name, peer.role === "teacher"), group: holder, far: 0, target: { x: peer.x, z: peer.z, facing: peer.facing } };
    this.views.set(peer.id, view); this.list.push(view);
    if (rocketboxOK() && this.views.size <= MOST) this.join(view); else this.alone(view);
  }

  /** Into the crowd. */
  private join(view: View): void {
    if (!this.crowd) { this.crowd = new ClassCrowd(MOST, this.detail); this.group.add(this.crowd.group); }
    const kid = (view.kid = this.crowd.add(this.looks(view.peer)));
    kid.yaw = view.peer.facing; kid.x = view.peer.x; kid.y = CURB; kid.z = view.peer.z;
  }

  /** A body each, from the older ones. */
  private alone(view: View): void {
    view.character = new Character(this.looks(view.peer), PERSON_SCALE, { stream: true });
    view.group.add(view.character.group);
    // The robot arrives late and may never arrive at all; the person it
    // replaces is already walking around, so nothing has to wait for it.
    if (view.peer.look?.kind === "robot") {
      void CharacterModel.load(view.peer.look.shirt)
        .then((robot) => {
          if (this.views.get(view.peer.id) !== view || !view.character) return;
          view.robot = robot;
          view.group.remove(view.character.group);
          view.group.add(robot.object);
        })
        .catch(() => {
          /* they stay a person, which is what they already look like. */
        });
    }
  }

  remove(id: string): void {
    const view = this.views.get(id);
    if (!view) return;
    this.group.remove(view.group);
    view.robot?.dispose();
    view.character?.dispose();
    if (view.kid) this.crowd?.remove(view.kid);
    this.tags?.remove(view.tag);
    this.views.delete(id); this.list.splice(this.list.indexOf(view), 1);
    if (!this.list.length) { this.crowd?.dispose(); this.crowd = null; this.tags?.dispose(); this.tags = null; this.blobs.begin(0); this.blobs.end(); }
  }

  clear(): void {
    for (const id of [...this.views.keys()]) this.remove(id);
  }

  /** The people currently in the room, for the teacher's panel. */
  peers(): Peer[] {
    return [...this.views.values()].map((v) => v.peer);
  }

  setProgress(id: string, score: number, helped: number, missions: number): void {
    const view = this.views.get(id);
    if (!view) return;
    view.peer.score = score;
    view.peer.helped = helped;
    view.peer.missions = missions;
  }

  /** A tick of positions from the server. */
  setPositions(peers: { id: string; x: number; z: number; facing: number }[]): void {
    for (const p of peers) {
      const view = this.views.get(p.id);
      if (!view) continue;
      view.target.x = p.x;
      view.target.z = p.z;
      view.target.facing = p.facing;
    }
  }

  update(dt: number, playerX: number, playerZ: number, camera: Camera): void {
    if (!this.list.length) return;
    // the files of the people could not be had after all: a body each, from the older ones
    if (this.crowd && !rocketboxOK()) { for (const v of this.list) { v.kid = null; if (!v.character) this.alone(v); } this.crowd.dispose(); this.crowd = null; }
    const ease = Math.min(1, SMOOTHING * dt), full = !rocketboxLite();
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    this.blobs.begin(interiorUniforms.uDwNight.value);
    let whole = 0;
    if (full) for (const v of this.list) if (v.kid && v.character) whole++;
    for (const view of this.list) {
      const position = view.group.position, kid = view.kid, tag = view.tag;
      const dx = view.target.x - position.x;
      const dz = view.target.z - position.z;
      const far = (view.far = Math.hypot(position.x - playerX, position.z - playerZ));
      const inRange = far <= SIM_RANGE;
      view.group.visible = inRange;
      if (tag) tag.d = inRange ? Math.hypot(position.x - e[12], position.z - e[14]) : -1;
      if (!inRange) { if (kid) kid.hidden = true; view.character?.stream(far); continue; }

      position.x += dx * ease;
      position.z += dz * ease;
      position.y = CURB;
      if (tag) { tag.x = position.x; tag.y = CURB + PERSON_HEIGHT + 0.3; tag.z = position.z; }

      // The walk cycle is driven by how fast they are actually closing on the
      // target, so somebody standing still stands still and somebody running
      // across a junction runs.
      const speed = Math.hypot(dx, dz) / Math.max(dt, 1e-4), speed01 = Math.min(1, speed / WALK_CYCLE_SPEED);
      if (kid) {
        kid.x = position.x; kid.y = CURB; kid.z = position.z;
        kid.yaw = turnTowards(kid.yaw, view.target.facing, dt);
        kid.speed01 += (speed01 - kid.speed01) * (1 - Math.exp(-dt * 10)); kid.speed = speed;
        // next to you: the model with a face that moves, where the tier has it
        if (full && view.peer.look?.kind !== "robot") {
          if (!view.character && far < FULL_NEAR && whole < FULL) {
            whole++; view.character = new Character(this.looks(view.peer), PERSON_SCALE, { stream: true });
            view.character.group.rotation.y = kid.yaw; view.group.add(view.character.group);
          } else if (view.character && far > FULL_FAR) { view.group.remove(view.character.group); view.character.dispose(); view.character = null; whole--; }
        }
        kid.hidden = !!view.character?.ready;
        if (!this.shadows && !kid.hidden && kid.rig) this.blobs.add(position.x, CURB + 0.035, position.z, 0.8, 0.8);
      }
      if (view.robot) {
        // A classmate has no physics here — only where they were and where
        // they are going — so the state is read off that closing speed.
        view.robot.update(dt, speed > 0.25 ? "run" : "idle", speed);
        view.robot.object.rotation.y = turnTowards(
          view.robot.object.rotation.y,
          view.target.facing,
          dt,
        );
      } else if (view.character) {
        view.character.stream(far);
        if (!view.character.setShadow(this.shadows && far < 20) && view.character.ready) this.blobs.add(position.x, CURB + 0.035, position.z, 0.8, 0.8);
        view.character.update(dt, speed01);
        view.character.faceTowards(view.target.facing, dt);
      }
    }
    this.crowd?.draw(dt, camera, this.shadows);
    this.tags?.draw();
    this.blobs.end();
  }
}
