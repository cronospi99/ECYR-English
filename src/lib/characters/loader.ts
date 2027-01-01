/**
 * Carga y caché de personajes glTF (Rocketbox u otros): GLTFLoader + KTX2Loader (transcodificador local en
 * /vendor/basis/) + MeshoptDecoder. Cada URL se descarga UNA vez; las instancias se clonan con
 * SkeletonUtils.clone y comparten geometría y texturas. Cuenta referencias: al soltar la última se liberan
 * geometrías, materiales y texturas de la GPU.
 *
 * Funciona con WebGPURenderer (backend WebGPU o WebGL2) y con WebGLRenderer: `detectSupport` se llama con el
 * renderer real (ya inicializado con `await renderer.init()`), para que KTX2 elija el formato comprimido que
 * esa GPU soporta (ASTC, ETC2, BC7…).
 */
import type * as T from 'three/webgpu';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const BASIS_PATH = `${import.meta.env.BASE_URL}vendor/basis/`;

type AnyRenderer = Parameters<KTX2Loader['detectSupport']>[0];

interface Entry { refs: number; promise: Promise<GLTF>; gltf?: GLTF }

let ktx2: KTX2Loader | null = null;
let ktx2Renderer: AnyRenderer | null = null;
let gltfLoader: GLTFLoader | null = null;
const cache = new Map<string, Entry>();

function loaderFor(renderer: AnyRenderer): GLTFLoader {
  if (!ktx2 || ktx2Renderer !== renderer) {
    ktx2?.dispose();
    ktx2 = new KTX2Loader().setTranscoderPath(BASIS_PATH).setWorkerLimit(2).detectSupport(renderer);
    ktx2Renderer = renderer;
    gltfLoader = null;
  }
  if (!gltfLoader) gltfLoader = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
  return gltfLoader;
}

/** Descarga (o reutiliza) un .glb y suma una referencia. Llama a `releaseGLTF(url)` una vez por cada `loadGLTF`. */
export function loadGLTF(url: string, renderer: AnyRenderer, onProgress?: (loaded: number, total: number) => void): Promise<GLTF> {
  let e = cache.get(url);
  if (!e) {
    const loader = loaderFor(renderer);
    const promise = new Promise<GLTF>((resolve, reject) => {
      loader.load(url, resolve, (ev) => onProgress?.(ev.loaded, ev.total || 0), reject);
    });
    e = { refs: 0, promise };
    const entry = e;
    promise.then((g) => { entry.gltf = g; }, () => { cache.delete(url); });
    cache.set(url, e);
  }
  e.refs++;
  return e.promise;
}

/** Suelta una referencia; con la última, libera la GPU. */
export function releaseGLTF(url: string) {
  const e = cache.get(url);
  if (!e) return;
  if (--e.refs > 0) return;
  cache.delete(url);
  const free = (g: GLTF) => disposeObject(g.scene);
  if (e.gltf) free(e.gltf); else e.promise.then(free, () => {});
  if (cache.size === 0) { ktx2?.dispose(); ktx2 = null; ktx2Renderer = null; gltfLoader = null; }
}

/** Libera geometrías, materiales y texturas de un árbol (no toca los compartidos con otros árboles vivos). */
export function disposeObject(root: T.Object3D) {
  const textures = new Set<T.Texture>();
  root.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh) return;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      if (!mat) continue;
      for (const v of Object.values(mat as unknown as Record<string, unknown>)) {
        if (v && (v as T.Texture).isTexture) textures.add(v as T.Texture);
      }
      mat.dispose();
    }
  });
  textures.forEach((t) => t.dispose());
}

/** Estado de la caché (para pruebas). */
export const cacheStats = () => ({ entries: cache.size, refs: [...cache.values()].reduce((s, e) => s + e.refs, 0), ktx2: !!ktx2 });
