/* The three groups of people, for a WebGLRenderer scene.

     const kit = await loadPeople(renderer, { lite: tier === 'low' });
     const a = kit.create('X', 0), b = kit.create('X', 1);   // the number picks the look: no twins
     scene.add(a.root, b.root);
     a.play('walk');  a.update(dt);  a.lampPosition(v)        // lantern flame in world space (X only)
     a.dispose();  kit.dispose();

   Every person is 2 draw calls (body, garment) plus 2 in the shadow pass. Copies share geometry and
   textures; people with the same look also share materials. Front is +Z, feet at y = 0, metres.
   Bodies and base clips: Microsoft Rocketbox (MIT). Wardrobe made in scripts/conditionals-people. */
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadGLTF, releaseGLTF } from '@/lib/characters/loader';
import type { Kind } from '../rules';
import { GROUPS, type Look } from './looks';

export type { Look } from './looks';
/** 'row' exists for X and Y; 'rest' (can on the floor) only for Z, and it is how Z's 'step' ends. */
export type ClipName = 'idle' | 'walk' | 'step' | 'row' | 'cheer' | 'rest';
export interface ClipInfo {
  duration: number;
  loop: boolean;
  /** Metres per second the feet walk at ('walk'). */
  speed: number;
  /** Metres the clip itself moves forward ('step'): move `root` there when it ends. */
  travel: number;
  /** Second at which the can touches the floor (Z, 'step'). */
  contact?: number;
}
export interface PlayOptions { fade?: number; /** 0..1 of the clip, to start out of step. */ at?: number; speed?: number; onEnd?: () => void }
export interface LoadOptions { kinds?: readonly Kind[]; /** The small file: LOD1 only, 512 px textures. */ lite?: boolean; base?: string }

interface Template { scene: THREE.Object3D; clips: Map<string, THREE.AnimationClip>; info: Map<string, ClipInfo>; lite: boolean; body: THREE.MeshStandardMaterial; coat: THREE.MeshStandardMaterial }
interface Dressed { body: THREE.MeshStandardMaterial; coat: THREE.MeshStandardMaterial }
const KINDS: readonly Kind[] = ['X', 'Y', 'Z'];
const HIDDEN = 1e-4; // a bone this small folds its piece to a point: no extra draw call, no shader

export class Person {
  readonly root: THREE.Object3D;
  private meshes: THREE.SkinnedMesh[] = [];
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  private onEnd?: () => void;
  private hand?: THREE.Object3D;
  private lamp?: THREE.Object3D;
  private lod = -1;

  /** Use `kit.create`. */
  constructor(readonly kind: Kind, readonly look: Look, private t: Template, mats: Dressed, private forget: (p: Person) => void) {
    this.root = clone(t.scene);
    this.root.scale.setScalar(look.height);
    this.root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) { if (o.name === 'VarA' || o.name === 'VarB') o.scale.setScalar(o.name === (look.variant === 'a' ? 'VarA' : 'VarB') ? 1 : HIDDEN); return; }
      m.material = m.name.includes('_coat_') ? mats.coat : mats.body;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false; // the bind-pose sphere does not follow the clips
      this.meshes.push(m);
    });
    this.hand = this.root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName('Bip01 R Hand'));
    this.lamp = this.root.getObjectByName('LanternLight');
    this.mixer = new THREE.AnimationMixer(this.root);
    this.mixer.addEventListener('finished', () => { const f = this.onEnd; this.onEnd = undefined; f?.(); });
    this.setLod(0);
    this.play('idle', { fade: 0 });
  }
  /** 0 = close up, 1 = far (the 'lite' file only has 1). */
  setLod(level: 0 | 1) {
    const want = this.t.lite ? 1 : level;
    if (want === this.lod) return;
    this.lod = want;
    for (const m of this.meshes) m.visible = m.name.endsWith(`LOD${want}`);
  }
  has(name: ClipName) { return this.t.clips.has(name); }
  info(name: ClipName) { return this.t.info.get(name); }
  /** Fades into a clip. Asking for the one already playing does nothing; an unknown one falls back to 'idle'. */
  play(name: ClipName, { fade = 0.3, at, speed = 1, onEnd }: PlayOptions = {}) {
    const key = this.has(name) ? name : 'idle', clip = this.t.clips.get(key);
    if (!clip) return;
    let a = this.actions.get(key);
    if (!a) {
      a = this.mixer.clipAction(clip);
      if (!this.t.info.get(key)?.loop) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(key, a);
    }
    this.onEnd = onEnd;
    a.timeScale = speed;
    if (a === this.current && a.isRunning()) return;
    a.reset().setEffectiveWeight(1).play();
    if (at !== undefined) a.time = (((at % 1) + 1) % 1) * clip.duration;
    if (this.current && this.current !== a) { if (fade > 0) this.current.crossFadeTo(a, fade, false); else this.current.stop(); }
    this.current = a;
  }
  update(dt: number) { this.mixer.update(dt); }
  /** Puts the clip that is playing at a point of it (0..1): whoever moves the feet sets the pace (walk.ts). */
  seek(at: number) { const a = this.current; if (a) a.time = (((at % 1) + 1) % 1) * a.getClip().duration; }
  /** Poses the body at a point of a clip without touching what it plays; only to measure it. */
  measure(name: ClipName, at: readonly number[], each: (at: number) => void) {
    const clip = this.t.clips.get(name);
    if (!clip) return;
    const mixer = new THREE.AnimationMixer(this.root), action = mixer.clipAction(clip);
    action.play();
    for (const u of at) { mixer.setTime(u * clip.duration); this.root.updateMatrixWorld(true); each(u); }
    action.stop();
    mixer.uncacheAction(clip, this.root);
  }
  bone(name: string) { return this.root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name)); }
  /** World position of the right hand (where the oar, the lantern or the can is held). */
  handPosition(out: THREE.Vector3) { return this.hand ? this.hand.getWorldPosition(out) : this.root.getWorldPosition(out); }
  /** World position of the lantern's flame; null for Y and Z. */
  lampPosition(out: THREE.Vector3) { return this.lamp ? this.lamp.getWorldPosition(out) : null; }
  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    const skeletons = new Set(this.meshes.map((m) => m.skeleton));
    skeletons.forEach((s) => s.dispose());
    this.root.removeFromParent();
    this.forget(this);
  }
}

export class PeopleKit {
  private people = new Set<Person>();
  private wardrobe = new Map<string, Dressed>();
  private glow = 1;
  constructor(private templates: Map<Kind, Template>, private urls: string[]) {}
  has(kind: Kind) { return this.templates.has(kind); }
  /** `look`: number of the person inside its group (0, 1, 2…) or a look of your own. */
  create(kind: Kind, look: number | Look = 0): Person {
    const t = this.templates.get(kind);
    if (!t) throw new Error(`People of group ${kind} are not loaded`);
    const all = GROUPS[kind].looks, l = typeof look === 'number' ? all[look % all.length] : look;
    const p = new Person(kind, l, t, this.dress(kind, t, l), (x) => this.people.delete(x));
    this.people.add(p);
    return p;
  }
  private dress(kind: Kind, t: Template, l: Look): Dressed {
    const key = `${kind}|${l.coat ?? ''}|${l.skin ?? ''}`, old = this.wardrobe.get(key);
    if (old) return old;
    const body = t.body.clone(), coat = t.coat.clone();
    if (l.skin) body.color.set(l.skin);
    // the stored texture is divided by the original colour times a margin: a new colour keeps that margin
    if (l.coat) coat.color.set(l.coat).multiplyScalar((t.scene.userData.person as { gain: number }).gain);
    coat.emissiveMap = coat.map; // a hint of its own light, so cold shadows do not eat the colour
    coat.emissive.copy(coat.color).multiplyScalar(GROUPS[kind].fill);
    if (body.emissiveMap) body.emissiveIntensity = this.glow * LAMP_GLOW;
    else { body.emissiveMap = body.map; body.emissive.copy(body.color).multiplyScalar(0.05); }
    const d = { body, coat };
    this.wardrobe.set(key, d);
    return d;
  }
  /** Brightness of every lantern's glass (1 = lit, 0 = out). */
  setLamps(k: number) { this.glow = k; for (const { body } of this.wardrobe.values()) if (body.emissiveMap !== body.map) body.emissiveIntensity = k * LAMP_GLOW; }
  dispose() {
    for (const p of [...this.people]) p.dispose();
    for (const { body, coat } of this.wardrobe.values()) { body.dispose(); coat.dispose(); }
    this.wardrobe.clear(); this.templates.clear();
    this.urls.splice(0).forEach(releaseGLTF);
  }
}
const LAMP_GLOW = 5;

/** Loads the chosen groups (all by default). Each file is downloaded once, however many people there are. */
export async function loadPeople(renderer: THREE.WebGLRenderer, { kinds = KINDS, lite = false, base = `${import.meta.env.BASE_URL}models/conditionals/` }: LoadOptions = {}): Promise<PeopleKit> {
  const urls: string[] = [], templates = new Map<Kind, Template>();
  const get = (file: string) => { const url = base + file; urls.push(url); return loadGLTF(url, renderer as never); };
  const done = await Promise.allSettled(kinds.map(async (kind) => {
    const file = GROUPS[kind].file, [model, anim] = await Promise.all([get(`${file}${lite ? '.lite' : ''}.glb`), get(`${file}.clips.glb`)]);
    const scene = model.scene as unknown as THREE.Object3D, found: Partial<Dressed> = {};
    scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) found[m.name.includes('_coat_') ? 'coat' : 'body'] ??= m.material as THREE.MeshStandardMaterial; });
    if (!found.body || !found.coat) throw new Error(`${file}: incomplete model`);
    const meta = (anim.scene.userData.clips ?? {}) as Record<string, Partial<ClipInfo>>;
    templates.set(kind, {
      scene, lite, body: found.body, coat: found.coat,
      clips: new Map(anim.animations.map((c) => [c.name.slice(2), c as unknown as THREE.AnimationClip])),
      info: new Map(Object.entries(meta).map(([n, c]) => [n.slice(2), { duration: 1, loop: true, speed: 0, travel: 0, ...c }])),
    });
  }));
  const failed = done.find((r) => r.status === 'rejected');
  if (failed) { urls.forEach(releaseGLTF); throw (failed as PromiseRejectedResult).reason; }
  return new PeopleKit(templates, urls);
}
