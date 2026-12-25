/**
 * Low-poly character rig — shared by the player and by all citizens.
 *
 * Still no skeleton and no animation files, but a good deal more of a person
 * than the six boxes it started as: shoes, hips, a collar, a neck, hands, a
 * painted face and a wardrobe of accessories (cap, sun hat, helmet, apron,
 * backpack, glasses). Every geometry is created once at module load and shared
 * by all thirty-odd citizens, and every colour goes through the material cache,
 * so the whole crowd still costs a handful of materials.
 *
 * The walk cycle drives hips, shoulders, torso bob, a forward lean when
 * running and a small counter-rotation of the chest, which is most of what
 * makes a walk read as a walk rather than as a slide.
 */

import { CanvasTexture, CapsuleGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat } from './palette';
import type { Outfit } from './npcData';
import { Human, figureFor, humansAllowed, humansReady, loadHumans, onHumansReady, type Figure, type SeatPose } from './humans';
import { acquirePerson, onRocketboxFail, releasePerson, rocketboxLite, rocketboxOK, warmPerson } from '../people/rocketbox';
import { RbPerson, type Emotion, type Gesture } from '../people/person';
import { bodyFor } from '../people/cast';

export interface CharacterColors {
  shirt: string;
  pants: string;
  skin: string;
  hair: string;
  outfit?: Outfit;
  /** The player's chosen body ("human" is the man, "woman" the woman); citizens leave it out. */
  kind?: string;
  /** ECYR: a Rocketbox character by name (people/rocketbox.ts) instead of one chosen by the colours. */
  body?: string;
  /** With `body`: wear the colours above over the character's own clothes (default: only without `body`). */
  dyed?: boolean;
}

export interface CharacterOptions {
  /** 'full' has a face that moves and sharper textures; 'lite' is for people seen from a few metres. */
  detail?: 'full' | 'lite';
  /** Do not load the body until `stream(distance)` says somebody is close enough to see it. */
  stream?: boolean;
  shadows?: boolean;
}

/**
 * How tall a person stands, in world units.
 *
 * One tile of the city is about a metre and a half. A shop's ground floor is
 * 2.3 tall and its door is a shade under two, so a person has to be around 1.2
 * for a doorway to look like something you walk through rather than duck
 * under. Everybody in the city is this tall — the player included — because a
 * crowd the player is visibly a different species from is the fastest way to
 * make a city read as a diorama.
 */
export const PERSON_HEIGHT = 1.2;

/**
 * The rig above is modelled a shade over 1.58 units tall (the top of the hair,
 * not the top of a hat), so this is the scale that brings it to `PERSON_HEIGHT`.
 */
export const PERSON_SCALE = PERSON_HEIGHT / 1.58;

const geo = {
  torso: new RoundedBoxGeometry(0.52, 0.5, 0.34, 6, 0.15),
  collar: new RoundedBoxGeometry(0.55, 0.09, 0.37, 5, 0.04),
  hips: new RoundedBoxGeometry(0.44, 0.16, 0.3, 5, 0.075),
  neck: new RoundedBoxGeometry(0.17, 0.11, 0.17, 5, 0.04),
  head: new RoundedBoxGeometry(0.4, 0.38, 0.36, 6, 0.13),
  hair: new RoundedBoxGeometry(0.44, 0.17, 0.4, 5, 0.08),
  hairBack: new RoundedBoxGeometry(0.42, 0.3, 0.16, 5, 0.07),
  ear: new RoundedBoxGeometry(0.06, 0.11, 0.09, 5, 0.03),
  leg: new CapsuleGeometry(0.08, 0.25, 6, 16),
  shoe: new RoundedBoxGeometry(0.19, 0.11, 0.27, 5, 0.045),
  arm: new CapsuleGeometry(0.07, 0.25, 6, 14),
  hand: new SphereGeometry(0.078, 16, 12),
  peak: new RoundedBoxGeometry(0.34, 0.05, 0.22, 5, 0.02),
  brim: new RoundedBoxGeometry(0.66, 0.06, 0.62, 5, 0.03),
  crown: new RoundedBoxGeometry(0.36, 0.2, 0.34, 5, 0.08),
  helmet: new RoundedBoxGeometry(0.45, 0.26, 0.43, 5, 0.15),
  pack: new RoundedBoxGeometry(0.36, 0.42, 0.18, 5, 0.07),
  strap: new RoundedBoxGeometry(0.07, 0.34, 0.05, 5, 0.02),
  apron: new RoundedBoxGeometry(0.42, 0.46, 0.06, 5, 0.04),
  glasses: new RoundedBoxGeometry(0.38, 0.08, 0.05, 5, 0.02),
  face: new PlaneGeometry(0.34, 0.3),
};

/**
 * One face for the whole city, drawn once. Eyes with a highlight and a small
 * smile is all it takes: at the game's camera distance a mouth that curves is
 * the difference between a citizen and a mannequin.
 */
let faceMaterial: MeshBasicMaterial | null = null;
function face(): MeshBasicMaterial {
  if (faceMaterial) return faceMaterial;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 112;
  const c = cv.getContext('2d')!;

  const eye = (x: number) => {
    c.fillStyle = '#241a2e';
    c.beginPath();
    c.ellipse(x, 44, 9, 11, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(x + 3, 39, 3.2, 0, Math.PI * 2);
    c.fill();
  };
  eye(44);
  eye(84);

  // Brows, a smile and a hint of blush.
  c.strokeStyle = 'rgba(36,26,46,.75)';
  c.lineWidth = 5;
  c.lineCap = 'round';
  for (const x of [44, 84]) {
    c.beginPath();
    c.moveTo(x - 10, 27);
    c.lineTo(x + 10, 25);
    c.stroke();
  }
  c.strokeStyle = '#3a2334';
  c.lineWidth = 5.5;
  c.beginPath();
  c.arc(64, 62, 15, 0.28 * Math.PI, 0.72 * Math.PI);
  c.stroke();
  c.fillStyle = 'rgba(226,120,120,.32)';
  for (const x of [28, 100]) {
    c.beginPath();
    c.ellipse(x, 58, 10, 6, 0, 0, Math.PI * 2);
    c.fill();
  }

  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  faceMaterial = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  return faceMaterial;
}

export class Character {
  readonly group = new Group();
  private legL = new Group();
  private legR = new Group();
  private armL = new Group();
  private armR = new Group();
  private upper = new Group();
  private chest = new Group();
  private head = new Group();
  private phase = 0;
  /**
   * The procedural rig: only built when neither the Rocketbox people nor the older bodies can
   * be had (ECYR Dec 2026: it used to stand in while they loaded; now nobody is shown as a
   * toy for a second first).
   */
  private readonly procedural = new Group();
  private hasProcedural = false;
  private human: Human | null = null;
  private person: RbPerson | null = null;
  private seated = false;
  private seatPose: SeatPose | null = null;
  private unsubscribe: (() => void) | null = null;
  private readonly colors: CharacterColors;
  /** The Rocketbox reference this person holds. */
  private held: { id: string; lite: boolean } | null = null;
  private coming: { id: string; lite: boolean } | null = null;
  /** Near enough to talk to (streamed people only): the full model, with a face that moves. */
  private close = false;
  private wanted = true;
  private disposed = false;
  private drives = false;
  private gripPose: RbPerson['grip'] = null;
  private readonly readyFns: (() => void)[] = [];

  constructor(colors: CharacterColors, scale = 1, private readonly opts: CharacterOptions = {}) {
    this.colors = { ...colors };
    this.group.scale.setScalar(scale);
    this.group.add(this.procedural);
    if (rocketboxOK()) {
      this.unsubscribe = onRocketboxFail(() => this.fallBack());
      if (opts.stream) this.wanted = false; else this.fetchBody();
    } else this.fallBack();
  }

  /** The body is on screen (whichever it is). */
  get ready(): boolean { return !!(this.person || this.human || this.hasProcedural); }
  /** Which Rocketbox character this is ('' for the older bodies). */
  get bodyId(): string { return this.person?.id ?? ''; }
  onReady(fn: () => void): void { if (this.ready) fn(); else this.readyFns.push(fn); }

  private fetchBody(): void {
    if (this.disposed) return;
    const pick = bodyFor(this.colors);
    // somebody who comes and goes with the distance is the light model until a conversation away
    const lite = rocketboxLite() || this.opts.detail === 'lite' || (!!this.opts.stream && !this.close);
    if (this.held && this.held.id === pick.id && this.held.lite === lite) return;
    if (this.coming) return;
    const want = (this.coming = { id: pick.id, lite });
    acquirePerson(pick.id, lite).then(async (tpl) => {
      let p: RbPerson | null = null;
      // (its shaders are built before it is seen, not in the frame that first draws it)
      if (!this.disposed && this.wanted) { p = new RbPerson(tpl, { dye: pick.dye, outfit: this.colors.outfit, shirt: this.colors.shirt, shadows: this.opts.shadows }); await warmPerson(p.root); }
      this.coming = null;
      if (!p || this.disposed || !this.wanted) { p?.dispose(); releasePerson(want.id, want.lite); return; }
      const old = this.person;
      this.person = p;
      if (this.held) releasePerson(this.held.id, this.held.lite);
      this.held = want;
      old?.dispose();
      p.driving = this.drives;
      p.grip = this.gripPose;
      p.setSeated(this.seated, this.seatPose);
      p.setShadow(this.shadow);
      this.group.add(p.root);
      p.update(1 / 60, 0);
      for (const fn of this.readyFns.splice(0)) fn();
      if (this.opts.stream) this.fetchBody(); // they came closer (or went away) meanwhile
    }, () => { this.coming = null; });
  }

  private dropBody(): void {
    this.person?.dispose();
    this.person = null;
    if (this.held) releasePerson(this.held.id, this.held.lite);
    this.held = null;
  }

  /**
   * How far away the viewer is (world units): the body is loaded inside `near` and let go
   * outside `far`, so a city of thirty-odd people only pays for the ones in sight.
   */
  stream(distance: number, near = 40, far = 52): void {
    if (!rocketboxOK()) return;
    if (!this.wanted && distance < near) { this.wanted = true; this.fetchBody(); }
    else if (this.wanted && distance > far) { this.wanted = false; this.dropBody(); }
    const close = distance < (this.close ? 9 : 6.5);
    if (close !== this.close) { this.close = close; if (this.wanted) this.fetchBody(); }
  }

  /** A real shadow or none (people down the street): see world/blobs.ts. True when it is real. */
  setShadow(on: boolean): boolean { this.person?.setShadow(on); this.shadow = on; return on || !this.person; }
  private shadow = true;

  /** No Rocketbox: the older realistic bodies, or the procedural rig until (or unless) they come. */
  private fallBack(): void {
    this.unsubscribe = null;
    if (this.disposed || this.person) return;
    this.held = null;
    this.buildProcedural();
    if (humansAllowed()) void loadHumans().catch(() => {});
    if (humansReady()) this.becomeHuman();
    else this.unsubscribe = onHumansReady(() => this.becomeHuman());
    for (const fn of this.readyFns.splice(0)) fn();
  }

  private buildProcedural(): void {
    if (this.hasProcedural) return;
    this.hasProcedural = true;
    const colors = this.colors;
    const shirt = mat(colors.shirt, { roughness: 0.86 });
    const pants = mat(colors.pants, { roughness: 0.8 });
    const skin = mat(colors.skin, { roughness: 0.52 });
    const hair = mat(colors.hair, { roughness: 0.6 });
    const shoe = mat('#33303a', { roughness: 0.38, metalness: 0.05 });

    /* ---- legs, hinged at the hip ---- */
    for (const [limb, side] of [
      [this.legL, -1],
      [this.legR, 1],
    ] as const) {
      const thigh = new Mesh(geo.leg, pants);
      thigh.position.y = -0.2;
      const foot = new Mesh(geo.shoe, shoe);
      foot.position.set(0, -0.42, 0.045);
      limb.add(thigh, foot);
      limb.position.set(side * 0.13, 0.46, 0);
      this.procedural.add(limb);
    }

    /* ---- torso ---- */
    const hips = new Mesh(geo.hips, pants);
    hips.position.y = 0.52;
    const torso = new Mesh(geo.torso, shirt);
    torso.position.y = 0.83;
    const collar = new Mesh(geo.collar, shirt);
    collar.position.y = 1.06;
    const neck = new Mesh(geo.neck, skin);
    neck.position.y = 1.13;
    this.chest.add(torso, collar, neck);

    /* ---- arms, hinged at the shoulder ---- */
    for (const [limb, side] of [
      [this.armL, -1],
      [this.armR, 1],
    ] as const) {
      const upperArm = new Mesh(geo.arm, shirt);
      upperArm.position.y = -0.19;
      const hand = new Mesh(geo.hand, skin);
      hand.position.y = -0.43;
      limb.add(upperArm, hand);
      limb.position.set(side * 0.33, 1.0, 0);
      this.chest.add(limb);
    }

    /* ---- head ---- */
    const skull = new Mesh(geo.head, skin);
    const cap = new Mesh(geo.hair, hair);
    cap.position.y = 0.16;
    const back = new Mesh(geo.hairBack, hair);
    back.position.set(0, 0.02, -0.13);
    const faceMesh = new Mesh(geo.face, face());
    faceMesh.position.set(0, 0.0, 0.187);
    this.head.add(skull, cap, back, faceMesh);
    for (const s of [-1, 1]) {
      const ear = new Mesh(geo.ear, skin);
      ear.position.set(s * 0.205, -0.01, 0);
      this.head.add(ear);
    }
    this.head.position.y = 1.36;
    this.chest.add(this.head);

    this.addOutfit(colors, shirt);

    this.upper.add(hips, this.chest);
    this.procedural.add(this.upper);

    this.procedural.traverse((o) => {
      if (o instanceof Mesh && o.material !== faceMaterial) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    if (this.seated) this.setSeated(true, this.seatPose);
  }

  /** Which body a person gets: the player's choice, or one fixed by their colours. */
  private figure(): Figure {
    const k = this.colors.kind;
    if (k === 'woman') return 'woman';
    if (k === 'human' || k === 'man') return 'man';
    const c = this.colors;
    return figureFor(c.shirt + c.pants + c.skin + c.hair + (c.outfit ?? ''));
  }

  private becomeHuman(): void {
    this.unsubscribe = null;
    if (this.human || this.person || this.disposed || !humansReady()) return;
    const c = this.colors;
    const figure = this.figure();
    const seed = c.shirt + c.hair + c.skin;
    let h = 7;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    const HATS = ['#5b3b22', '#2a2622', '#6d6a62', '#8a6a3c'];
    const SHOES = ['#2b2622', '#3b2a1e', '#e9e6df', '#1f2a3f', '#5a2d24'];
    try {
      this.human = new Human(
        figure,
        { shirt: c.shirt, pants: c.pants, skin: c.skin, hair: c.hair, hat: HATS[h % HATS.length], shoes: SHOES[(h >> 3) % SHOES.length] },
        { hat: figure === 'man' && c.outfit === 'hat', outfit: c.outfit, hairStyle: (h >> 6) % 5 === 0 ? 0 : 1 },
      );
    } catch (e) {
      console.warn('[Da World] person stays procedural:', e);
      return;
    }
    this.human.setSeated(this.seated, this.seatPose);
    this.procedural.visible = false;
    this.group.add(this.human.root);
  }

  /**
   * A driver sits; everybody else stands. With a `pose` (in this character's own
   * units, see SeatPose) the hips go onto the seat and the hands and feet onto
   * the wheel and the pedals — the realistic body by IK, the procedural one by
   * folding its hinges.
   */
  setSeated(on: boolean, pose: SeatPose | null = null): void {
    this.seated = on;
    this.seatPose = on ? pose : null;
    this.human?.setSeated(on, this.seatPose);
    this.person?.setSeated(on, this.seatPose);
    // the procedural rig: hips (0.52 up) onto the seat, legs forward, arms to the wheel
    if (on && pose) {
      this.procedural.position.set(pose.hips.x, pose.hips.y - 0.52, pose.hips.z);
      // lean back about the hips, not about the soles
      const r = pose.recline;
      this.upper.rotation.x = -r;
      this.upper.position.set(0, 0.52 * (1 - Math.cos(r)), 0.52 * Math.sin(r));
    } else {
      this.procedural.position.set(0, 0, 0);
      this.upper.rotation.x = 0;
      this.upper.position.set(0, 0, 0);
    }
  }

  /** This one is at the wheel: the hands stay on it (the right one may leave for a gesture). */
  setDriving(on: boolean): void { this.drives = on; if (this.person) this.person.driving = on; }
  /** Where the hands go to hold on tight (left, right; this character's own units). */
  setGrip(grip: RbPerson['grip']): void { this.gripPose = grip; if (this.person) this.person.grip = grip; }

  /** A gesture. The older bodies only know how to nod and shake their head. */
  gesture(move: Gesture): void {
    if (this.person) this.person.play(move);
    else this.human?.play(move === 'headShake' ? 'headShake' : 'agree');
  }

  /**
   * Feel something: the face and the body (see people/person.ts). `intensity` 0..1, `seconds`
   * until they calm down. On the older bodies it becomes a nod or a shake of the head.
   */
  setEmotion(name: Emotion, intensity = 1, seconds = 2): void {
    if (this.person) this.person.setEmotion(name, intensity, seconds);
    else if (intensity > 0.3 && name !== 'neutral') this.human?.play(name === 'angry' || name === 'scared' ? 'headShake' : 'agree');
  }
  /** 0..1, every frame while a voice plays (0 when it stops). */
  setTalking(level: number): void { this.person?.setTalking(level); }
  /** Talk for a while with no voice to follow (a speech bubble is up). */
  chat(seconds: number): void { this.person?.chat(seconds); }
  /** What the car does to them, in shares of full: sideways, front to back, up. */
  setSway(lat: number, long: number, lift: number): void { this.person?.setSway(lat, long, lift); }
  /** Look somewhere (radians from straight ahead; + = to their left). */
  lookAt(yaw: number, pitch = 0, seconds = 0.4): void { this.person?.lookAt(yaw, pitch, seconds); }
  setLod(l: number): void { this.person?.setLod(l); }
  get feeling(): Emotion { return this.person?.feeling ?? 'neutral'; }

  dispose(): void {
    this.disposed = true;
    this.unsubscribe?.();
    this.human?.dispose();
    this.dropBody();
  }

  /** The one accessory that says at a glance who this citizen is. */
  private addOutfit(colors: CharacterColors, shirt: ReturnType<typeof mat>): void {
    switch (colors.outfit) {
      case 'cap': {
        const crown = new Mesh(geo.crown, shirt);
        crown.position.y = 0.21;
        const peak = new Mesh(geo.peak, shirt);
        peak.position.set(0, 0.15, 0.2);
        this.head.add(crown, peak);
        break;
      }
      case 'hat': {
        const crown = new Mesh(geo.crown, mat('#d8c191'));
        crown.position.y = 0.23;
        const brim = new Mesh(geo.brim, mat('#c9ad78'));
        brim.position.y = 0.15;
        this.head.add(crown, brim);
        break;
      }
      case 'helmet': {
        const shell = new Mesh(geo.helmet, mat('#f0f0f0'));
        shell.position.y = 0.16;
        this.head.add(shell);
        break;
      }
      case 'glasses': {
        const frames = new Mesh(geo.glasses, mat('#2b2b38'));
        frames.position.set(0, 0.0, 0.18);
        this.head.add(frames);
        break;
      }
      case 'backpack': {
        const pack = new Mesh(geo.pack, mat('#3f4a6b'));
        pack.position.set(0, 0.84, -0.26);
        this.chest.add(pack);
        for (const s of [-1, 1]) {
          const strap = new Mesh(geo.strap, mat('#2c3550'));
          strap.position.set(s * 0.17, 0.86, 0.16);
          this.chest.add(strap);
        }
        break;
      }
      case 'apron': {
        const apron = new Mesh(geo.apron, mat('#f4f1e6'));
        apron.position.set(0, 0.78, 0.19);
        this.chest.add(apron);
        break;
      }
      default:
        break;
    }
  }

  /** `speed01` is 0 when idle and 1 at full walking speed. */
  update(dt: number, speed01: number): void {
    if (this.person) { this.person.update(dt, speed01); return; }
    if (!this.hasProcedural) return;
    if (this.human) {
      this.human.update(dt, speed01);
      return;
    }
    if (this.seated && this.seatPose) {
      this.legL.rotation.set(-1.4, 0, 0.06);
      this.legR.rotation.set(-1.4, 0, -0.06);
      this.armL.rotation.set(-1.05, 0, -0.12);
      this.armR.rotation.set(-1.05, 0, 0.12);
      this.chest.rotation.set(0, 0, 0);
      this.head.rotation.x = this.seatPose.recline * 0.6;
      return;
    }
    this.phase += dt * (4 + speed01 * 7);
    const swing = Math.sin(this.phase) * (0.15 + speed01 * 0.8);
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    this.armL.rotation.x = -swing * 0.9;
    this.armR.rotation.x = swing * 0.9;
    // Arms swing out a little as they come forward, which reads as effort.
    this.armL.rotation.z = -0.06 - Math.abs(swing) * 0.12;
    this.armR.rotation.z = 0.06 + Math.abs(swing) * 0.12;

    // Idle characters breathe; walking characters bounce, lean into the walk
    // and counter-rotate their shoulders against their hips.
    this.upper.position.y = Math.abs(Math.sin(this.phase)) * (0.015 + speed01 * 0.05);
    this.chest.rotation.y = -swing * 0.16;
    this.chest.rotation.x = speed01 * 0.14;
    this.head.rotation.x = -speed01 * 0.1 + Math.sin(this.phase * 2) * 0.02;
    this.group.position.y = Math.abs(Math.sin(this.phase)) * speed01 * 0.045;
  }

  /** Turn smoothly towards a heading in radians. */
  faceTowards(angle: number, dt: number): void {
    let diff = angle - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, dt * 12);
  }
}
