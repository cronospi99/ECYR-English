/**
 * Microsoft Rocketbox people for classic three.js (WebGLRenderer) — the loader (ECYR, Dec 2026).
 *
 * The same twenty-five characters Find Them! and Wear Them! use (src/lib/characters in the
 * platform, written for three/webgpu). The files are NOT copied into this module: they are
 * read from the platform's own /models/rocketbox/ and /vendor/basis/, with the same `?v=`,
 * so a browser that has played either game already has them in its cache.
 *
 * What this file does: one GLTFLoader (KTX2 + meshopt), one shared animations.glb, a cache
 * with reference counts and a short grace period (a passenger who gets off and another who
 * gets on wearing the same body do not download or upload anything), and the catalogue.
 *
 * Nothing here throws at the game: `rocketboxOK()` says whether the people can be used, and
 * `onRocketboxFail` fires once if the files are not there (the module served on its own, a
 * school proxy...). Character then falls back to the older bodies of city/humans.ts.
 */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Same number as ROCKETBOX_VERSION in the platform's src/lib/characters/library.ts. */
export const ROCKETBOX_VERSION = '4';
const MODELS = '/models/rocketbox/';
const BASIS = '/vendor/basis/';

export type Role = 'doctor' | 'police' | 'chef' | 'construction' | 'firefighter' | 'gardener' | 'business' | 'pilot' | 'nurse';
export interface PersonInfo {
  id: string;
  g: 'f' | 'm';
  role?: Role;
  child?: boolean;
  /** Skin (0 = lightest … 4 = darkest) and hair colour of the original textures. */
  skin: number;
  hair: string;
  /** Good for the driver / the player: plain clothes that take a tint well, hair a cap fits on. */
  plain?: boolean;
}

export const PEOPLE: readonly PersonInfo[] = [
  { id: 'female-adult-01', g: 'f', skin: 0, hair: '#b98d52' },
  { id: 'female-adult-03', g: 'f', skin: 1, hair: '#1d1512' },
  { id: 'female-adult-05', g: 'f', skin: 0, hair: '#2a1c17' },
  { id: 'female-adult-08', g: 'f', skin: 0, hair: '#2b1f1a', plain: true },
  { id: 'female-adult-11', g: 'f', skin: 2, hair: '#1b1310' },
  { id: 'female-adult-14', g: 'f', skin: 1, hair: '#5b4032' },
  { id: 'male-adult-01', g: 'm', skin: 0, hair: '#2e2019' },
  { id: 'male-adult-03', g: 'm', skin: 0, hair: '#8f8a84' },
  { id: 'male-adult-06', g: 'm', skin: 0, hair: '#54382a', plain: true },
  { id: 'male-adult-09', g: 'm', skin: 1, hair: '#17120f' },
  { id: 'male-adult-12', g: 'm', skin: 4, hair: '#120d0b', plain: true },
  { id: 'male-adult-15', g: 'm', skin: 3, hair: '#1a1310' },
  { id: 'male-adult-18', g: 'm', skin: 4, hair: '#120d0b' },
  { id: 'female-child-01', g: 'f', child: true, skin: 0, hair: '#b5894f' },
  { id: 'male-child-01', g: 'm', child: true, skin: 0, hair: '#2e1b16' },
  { id: 'medical-female-01', g: 'f', role: 'doctor', skin: 2, hair: '#1b1310' },
  { id: 'medical-male-01', g: 'm', role: 'nurse', skin: 0, hair: '#1f1714' },
  { id: 'police-male-01', g: 'm', role: 'police', skin: 3, hair: '#17110e' },
  { id: 'chef-female-01', g: 'f', role: 'chef', skin: 1, hair: '#15110f' },
  { id: 'construction-male-01', g: 'm', role: 'construction', skin: 1, hair: '#3a2a20' },
  { id: 'fire-male-01', g: 'm', role: 'firefighter', skin: 0, hair: '#2a1c16' },
  { id: 'gardener-male-01', g: 'm', role: 'gardener', skin: 1, hair: '#4a4038' },
  { id: 'business-female-01', g: 'f', role: 'business', skin: 3, hair: '#1a1412' },
  { id: 'business-male-02', g: 'm', role: 'business', skin: 1, hair: '#17120f' },
  { id: 'pilot-male-01', g: 'm', role: 'pilot', skin: 0, hair: '#2a1d17' },
];
const INFO = new Map(PEOPLE.map((p) => [p.id, p]));
export const personInfo = (id: string): PersonInfo | undefined => INFO.get(id);
/** Whether part of the hair is made of see-through cards, which take a material of their own (the others have it painted on). */
export const hairCards = (id?: string): boolean => !!id && !/^(chef|fire|pilot|police|sports|(fe)?male-child|male-adult-1[258])/.test(id);

export interface ClipMeta { duration: number; speed: number; loop: boolean; root: string; rootY: number }

/** What every copy of one character shares. */
export interface Template {
  id: string;
  /** Only the light mesh, with textures at 512. */
  lite: boolean;
  scene: THREE.Object3D;
  gender: 'f' | 'm';
  hipsY: number;
  /** Hip height of this body over the clips' own: scales their root and their pace. */
  ratio: number;
  clips: Map<string, THREE.AnimationClip>;
  meta: Map<string, ClipMeta>;
}

/* --------------------------------------------------------------- state -- */

let renderer: THREE.WebGLRenderer | null = null;
let ktx2: KTX2Loader | null = null;
let gltf: GLTFLoader | null = null;
let enabled = false;
let failed = false;
let liteOnly = true;
let plain = false;
const failFns = new Set<() => void>();

/**
 * Turn the Rocketbox people on. `detail`: 'full' (LOD0 + 1024 textures for whoever is close),
 * 'lite' (the light mesh and 512 textures for everybody) or 'plain' (light mesh, colour map
 * only: what the lowest graphics tier can afford).
 */
export function enableRocketbox(r: THREE.WebGLRenderer, detail: 'full' | 'lite' | 'plain'): void {
  renderer = r;
  liteOnly = detail !== 'full';
  plain = detail === 'plain';
  enabled = true;
  anims().catch(() => {});
}
/** Builds the shaders of a body before it is shown (Engine.precompile): set by whoever owns the engine. */
let warm: ((root: THREE.Object3D) => Promise<unknown>) | null = null;
export function setPersonWarmup(fn: (root: THREE.Object3D) => Promise<unknown>): void { warm = fn; }
export const warmPerson = (root: THREE.Object3D): Promise<unknown> => (warm ? warm(root) : Promise.resolve());
/** The people can be used (or are still expected to arrive). */
export const rocketboxOK = (): boolean => enabled && !failed;
export const rocketboxLite = (): boolean => liteOnly;
export const rocketboxPlain = (): boolean => plain;
/** Called once if the files cannot be had (at once if that is already known). */
export function onRocketboxFail(fn: () => void): () => void {
  if (failed) { fn(); return () => {}; }
  failFns.add(fn);
  return () => failFns.delete(fn);
}
function fail(e: unknown): void {
  if (failed) return;
  failed = true;
  console.warn('[Da World] Rocketbox people unavailable, using the older bodies:', e);
  for (const fn of [...failFns]) fn();
  failFns.clear();
}

function loader(): GLTFLoader {
  if (gltf) return gltf;
  if (!renderer) throw new Error('enableRocketbox() first');
  ktx2 = new KTX2Loader().setTranscoderPath(BASIS).setWorkerLimit(2).detectSupport(renderer);
  gltf = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
  return gltf;
}
const url = (file: string): string => `${MODELS}${file}?v=${ROCKETBOX_VERSION}`;

let animPromise: Promise<{ clips: THREE.AnimationClip[]; meta: Record<string, ClipMeta> }> | null = null;
function anims(): Promise<{ clips: THREE.AnimationClip[]; meta: Record<string, ClipMeta> }> {
  animPromise ??= loader().loadAsync(url('animations.glb')).then(
    (g) => ({ clips: g.animations, meta: (g.scene.userData.rocketboxClips ?? {}) as Record<string, ClipMeta> }),
    (e) => { fail(e); throw e; },
  );
  return animPromise;
}

/** The clothes mask (ORM texture) of a template's material, for whoever is dyed. */
const masks = new WeakMap<THREE.Material, THREE.Texture>();
export const clothesMask = (m: THREE.Material): THREE.Texture | null => masks.get(m) ?? null;

/* --------------------------------------------------------------- cache -- */

interface Entry { refs: number; promise: Promise<Template>; tpl: Template | null; timer: number }
const cache = new Map<string, Entry>();
/** A body nobody wears any more stays this long, in case the next person wears it. */
const GRACE = 20000;

/** Take a character (one reference; give it back with `releasePerson`). */
export function acquirePerson(id: string, lite = liteOnly): Promise<Template> {
  const key = id + (lite ? '.lite' : '');
  let e = cache.get(key);
  if (!e) {
    const promise = Promise.all([loader().loadAsync(url(`${key}.glb`)), anims()]).then(([g, a]) => template(id, lite, g, a));
    const entry: Entry = { refs: 0, promise, tpl: null, timer: 0 };
    promise.then((t) => { entry.tpl = t; }, (err) => { cache.delete(key); fail(err); });
    cache.set(key, (e = entry));
  }
  clearTimeout(e.timer);
  e.refs++;
  return e.promise;
}

export function releasePerson(id: string, lite: boolean): void {
  const key = id + (lite ? '.lite' : '');
  const e = cache.get(key);
  if (!e || --e.refs > 0) return;
  clearTimeout(e.timer);
  e.timer = window.setTimeout(() => {
    if (e.refs > 0) return;
    cache.delete(key);
    const free = (t: Template) => disposeTemplate(t.scene);
    if (e.tpl) free(e.tpl); else e.promise.then(free, () => {});
  }, GRACE);
}

/** For the tests: what is loaded and how many people wear it. */
export const rocketboxStats = (): { loaded: string[]; refs: number } => ({ loaded: [...cache.keys()], refs: [...cache.values()].reduce((n, e) => n + e.refs, 0) });

export function disposeTemplate(root: THREE.Object3D): void {
  const tex = new Set<THREE.Texture>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    for (const mat of [m.material].flat()) {
      for (const v of [...Object.values(mat), masks.get(mat)]) if (v && (v as THREE.Texture).isTexture) tex.add(v as THREE.Texture);
      mat.dispose();
    }
  });
  tex.forEach((t) => t.dispose());
}

function template(id: string, lite: boolean, g: GLTF, a: { clips: THREE.AnimationClip[]; meta: Record<string, ClipMeta> }): Template {
  const info = (g.scene.userData.rocketbox ?? {}) as { gender?: 'f' | 'm'; hipsY?: number };
  const gender = info.gender ?? personInfo(id)?.g ?? 'f';
  const hipsY = info.hipsY ?? 0.92;
  const ratio = hipsY / (a.meta[`${gender}_idle`]?.rootY ?? hipsY);
  const clips = new Map<string, THREE.AnimationClip>(), meta = new Map<string, ClipMeta>();
  for (const clip of a.clips) {
    if (!clip.name.startsWith(`${gender}_`)) continue;
    const short = clip.name.slice(2);
    if (a.meta[clip.name]) meta.set(short, a.meta[clip.name]);
    clips.set(short, Math.abs(ratio - 1) < 0.004 ? clip : scaleRoot(clip, ratio));
  }
  g.scene.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    mat.envMapIntensity = 0.75;
    if (mat.map) mat.map.anisotropy = plain ? 1 : 2;
    // the clothes mask stays at hand for whoever is dyed, even when the material itself does without it
    if (mat.metalnessMap) masks.set(mat, mat.metalnessMap);
    if (plain) { mat.normalMap = null; mat.roughnessMap = null; mat.metalnessMap = null; mat.metalness = 0; mat.roughness = 0.8; }
  });
  g.scene.updateMatrixWorld(true);
  return { id, lite, scene: g.scene, gender, hipsY, ratio, clips, meta };
}

/** Copy of a clip with the root's height scaled to this body's hips. */
function scaleRoot(clip: THREE.AnimationClip, ratio: number): THREE.AnimationClip {
  const tracks = clip.tracks.map((t) => {
    if (t.name !== 'Bip01.position') return t;
    const c = t.clone();
    for (let i = 0; i < c.values.length; i++) c.values[i] *= ratio;
    return c;
  });
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}
