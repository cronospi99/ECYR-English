/* 3D for every game — leave nothing behind.
   `renderer.dispose()` alone keeps the graphics card's memory until the browser decides to clean up, and a browser only
   allows a few 3D canvases at a time: after some games in one class the first ones go black. closeScene() frees what a
   game made and gives its canvas back at once. Things shared with other screens (the teachers' models, a cached texture)
   may be freed too: whoever still draws them uploads them again by itself. */
import type * as THREE from 'three';

type Free = { dispose?: () => void };
const isTex = (v: unknown): v is THREE.Texture => !!v && (v as THREE.Texture).isTexture === true;

/** Every texture a material holds: its own slots and the uniforms of a shader. */
function texturesOf(m: THREE.Material, out: Set<Free>) {
  for (const v of Object.values(m)) if (isTex(v)) out.add(v);
  const u = (m as THREE.ShaderMaterial).uniforms;
  if (u) for (const x of Object.values(u)) { if (isTex(x?.value)) out.add(x.value); else if (Array.isArray(x?.value)) x.value.filter(isTex).forEach((t: THREE.Texture) => out.add(t)); }
}

/** Geometries, materials, textures, skeletons, instances and shadow maps under `root`, each once. `keep`: what someone else owns. */
export function freeTree(root: THREE.Object3D, keep: (x: object) => boolean = () => false) {
  const all = new Set<Free>();
  root.traverse((o) => {
    const m = o as THREE.Mesh & THREE.InstancedMesh & THREE.SkinnedMesh & THREE.Light & { shadow?: THREE.LightShadow };
    if (m.geometry) all.add(m.geometry);
    for (const f of (m.userData.detail as { shape: THREE.BufferGeometry }[] | undefined) ?? []) all.add(f.shape); // (zones.ts: its other shapes)
    for (const x of [m.material, m.customDepthMaterial, m.customDistanceMaterial].flat()) if (x) { all.add(x); if (!keep(x)) texturesOf(x, all); }
    if (m.isInstancedMesh) all.add(m as unknown as Free);
    if (m.isSkinnedMesh) all.add(m.skeleton as unknown as Free);
    if (m.isLight) all.add(m as unknown as Free); // (and its shadow map)
  });
  const s = root as THREE.Scene;
  if (s.isScene) { for (const t of [s.background, s.environment]) if (isTex(t)) all.add(t); s.environment = null; s.background = null; }
  for (const x of all) if (!keep(x)) try { x.dispose?.(); } catch { /* already gone */ }
}

/** The texture of a one-off target (surroundings baked with PMREM). Disposing just the texture leaves the target on the
    graphics card, several MB each time a place is loaded: this one takes its target with it. */
export function ownTexture(rt: THREE.WebGLRenderTarget): THREE.Texture {
  const t = rt.texture, gone = () => { t.removeEventListener('dispose', gone); rt.dispose(); };
  t.addEventListener('dispose', gone);
  return t;
}

/** three's EffectComposer frees its own two targets, not the passes: bloom alone keeps eleven more. */
export function freeComposer(c: { passes: { dispose?: () => void }[]; dispose(): void } | null | undefined) {
  if (!c) return;
  c.passes.forEach((p) => p.dispose?.());
  c.dispose();
}

/** The end of a game: its scenes, then the renderer, then the canvas's place on the graphics card. */
export function closeScene(r: THREE.WebGLRenderer, scenes: THREE.Object3D[] = [], keep?: (x: object) => boolean) {
  for (const s of scenes) freeTree(s, keep);
  r.setAnimationLoop(null);
  r.dispose();
  r.forceContextLoss(); // (a game that listens for a lost graphics card must stop listening before this)
  r.domElement.remove();
}
