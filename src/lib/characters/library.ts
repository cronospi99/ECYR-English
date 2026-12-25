/**
 * Biblioteca de personajes de una partida: descarga (perezosa, al entrar al juego) los .glb pedidos y el de
 * animaciones compartido, prepara las plantillas y crea instancias. `dispose()` al salir libera todo.
 */
import * as T from 'three/webgpu';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { loadGLTF, releaseGLTF } from './loader';
import { Character, type CharacterTemplate, type ClipMeta } from './character';

export const ROCKETBOX_BASE = '/models/rocketbox/';
/** Súbelo al regenerar los modelos (npm run models:rocketbox): el service worker los guarda "cache first". */
export const ROCKETBOX_VERSION = '4';

export interface LibraryOptions {
  /** Solo LOD1 con texturas a 512 (dispositivos lentos / calidad adaptativa baja). */
  lite?: boolean;
  base?: string;
  onProgress?: (fraction: number) => void;
}

type AnyRenderer = Parameters<typeof loadGLTF>[1];

export class CharacterLibrary {
  private templates = new Map<string, CharacterTemplate>();
  private urls: string[] = [];
  private live = new Set<Character>();
  private disposed = false;

  private constructor(readonly lite: boolean) {}

  static async load(renderer: AnyRenderer, ids: string[], o: LibraryOptions = {}): Promise<CharacterLibrary> {
    const base = o.base ?? ROCKETBOX_BASE;
    const lib = new CharacterLibrary(!!o.lite);
    const v = `?v=${ROCKETBOX_VERSION}`;
    const files = [...ids.map((id) => `${base}${id}${o.lite ? '.lite' : ''}.glb${v}`), `${base}animations.glb${v}`];
    const progress = new Map<string, [number, number]>();
    const report = () => {
      if (!o.onProgress) return;
      let l = 0, t = 0;
      for (const [a, b] of progress.values()) { l += a; t += b || a || 1; }
      o.onProgress(t ? Math.min(1, l / t) : 0);
    };
    lib.urls = files;
    let gltfs: GLTF[];
    try {
      gltfs = await Promise.all(files.map((f) => loadGLTF(f, renderer, (a, b) => { progress.set(f, [a, b]); report(); })));
    } catch (e) {
      lib.dispose();
      throw e;
    }
    const anim = gltfs.pop()!;
    const clipMeta = (anim.scene.userData.rocketboxClips ?? {}) as Record<string, ClipMeta>;
    ids.forEach((id, i) => {
      const g = gltfs[i];
      const info = (g.scene.userData.rocketbox ?? {}) as { gender?: 'f' | 'm'; hipsY?: number };
      const gender = info.gender ?? 'f';
      const hipsY = info.hipsY ?? 0.92;
      const clips = new Map<string, T.AnimationClip>();
      const meta = new Map<string, ClipMeta>();
      const refY = clipMeta[`${gender}_idle`]?.rootY ?? hipsY;
      const ratio = hipsY / refY;
      for (const clip of anim.animations) {
        if (!clip.name.startsWith(`${gender}_`)) continue;
        const short = clip.name.slice(2);
        const m = clipMeta[clip.name];
        if (m) meta.set(short, m);
        clips.set(short, Math.abs(ratio - 1) < 0.004 ? clip : scaleRoot(clip, ratio));
      }
      lib.templates.set(id, { id, scene: g.scene, gender, hipsY, lite: !!o.lite, clips, meta, ratio });
    });
    o.onProgress?.(1);
    return lib;
  }

  get ids() { return [...this.templates.keys()]; }

  /** Plantilla cargada (sin animar: sirve para medir el cuerpo en la pose de unión). */
  template(id: string): CharacterTemplate | undefined { return this.templates.get(id); }

  create(id: string, opts?: ConstructorParameters<typeof Character>[1]): Character {
    const t = this.templates.get(id);
    if (!t) throw new Error(`Personaje no cargado: ${id}`);
    const c = new Character(t, opts);
    this.live.add(c);
    return c;
  }

  release(c: Character) { c.dispose(); this.live.delete(c); }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const c of this.live) c.dispose();
    this.live.clear();
    this.templates.clear();
    for (const u of this.urls) releaseGLTF(u);
  }
}

/** Copia del clip con la traslación de la raíz (Bip01) escalada a la altura de cadera del personaje. */
function scaleRoot(clip: T.AnimationClip, ratio: number): T.AnimationClip {
  const tracks = clip.tracks.map((t) => {
    if (t.name !== 'Bip01.position') return t;
    const c = t.clone();
    for (let i = 0; i < c.values.length; i++) c.values[i] *= ratio;
    return c;
  });
  return new T.AnimationClip(clip.name, clip.duration, tracks);
}
