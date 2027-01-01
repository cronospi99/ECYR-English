/* 3D for every game — draw only the part of a place that can be seen.
   three.js culls whole meshes: a city merged into a few big ones is always "on screen", so all of it goes through the
   graphics card for the picture, again for the shadows and again for the reflections. zoneMesh() cuts such a mesh into
   compact zones (the same triangles, vertices and material: the picture does not change), each with its own bounding
   sphere, and three then skips the zones behind the camera, outside the shadow map or out of reach by itself.
   Costs nothing per frame; the price is one draw call per visible zone, so small meshes are left whole. */
import * as THREE from 'three';

export interface ZoneOpts {
  /** A zone stops being cut when it is this small (m, its longest side) … */
  size?: number;
  /** … or has this few triangles. */
  tris?: number;
  /** Room for what the vertex shader moves (m), added to every bounding sphere. */
  pad?: number;
}

/** `?opt=0` leaves the scenes as they were built: to compare the picture and the meter with and without. */
export const optimize = (): boolean => { try { return new URLSearchParams(location.search).get('opt') !== '0'; } catch { return true; } };

type Attr = THREE.BufferAttribute & { array: THREE.TypedArray };

/** Runs of numbers (triangles, segments, things standing at cx cy cz), one per zone: split in two at the middle of the longest side until each is small enough. */
export function cut(cx: Float32Array, cy: Float32Array, cz: Float32Array, size: number, tris: number): { order: Uint32Array; runs: [number, number][] } {
  const n = cx.length, order = new Uint32Array(n), runs: [number, number][] = [];
  for (let i = 0; i < n; i++) order[i] = i;
  const go = (a: number, b: number) => {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = a; i < b; i++) {
      const t = order[i]!, x = cx[t]!, y = cy[t]!, z = cz[t]!;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, long = Math.max(dx, dy, dz);
    if (b - a <= tris || long <= size) { runs.push([a, b]); return; }
    const key = long === dx ? cx : long === dz ? cz : cy, mid = (long === dx ? x0 + x1 : long === dz ? z0 + z1 : y0 + y1) / 2;
    let i = a, j = b - 1;
    while (i <= j) { if (key[order[i]!]! < mid) i++; else { const t = order[i]!; order[i] = order[j]!; order[j] = t; j--; } }
    if (i === a || i === b) { runs.push([a, b]); return; }
    go(a, i); go(i, b);
  };
  go(0, n);
  return { order, runs };
}

/** The mesh in zones, or itself when cutting it would not pay. The caller swaps it in the scene. */
export function zoneMesh(mesh: THREE.Mesh, o: ZoneOpts = {}): THREE.Mesh[] {
  const { size = 90, tris = 1500, pad = 0 } = o, g = mesh.geometry, P = g.getAttribute('position') as Attr | undefined, ix = g.getIndex();
  const whole = [mesh];
  if (!P || Array.isArray(mesh.material) || (mesh as THREE.InstancedMesh).isInstancedMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || g.groups.length || Object.keys(g.morphAttributes).length) return whole;
  const n = Math.floor((ix ? ix.count : P.count) / 3);
  if (n < tris * 2 || g.drawRange.start !== 0 || Number.isFinite(g.drawRange.count)) return whole;
  if (Object.values(g.attributes).some((a) => (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute || (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute)) return whole;
  const at = (t: number, k: number) => (ix ? ix.getX(t * 3 + k) : t * 3 + k);
  const cx = new Float32Array(n), cy = new Float32Array(n), cz = new Float32Array(n);
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const v = at(t, k); cx[t]! += P.getX(v) / 3; cy[t]! += P.getY(v) / 3; cz[t]! += P.getZ(v) / 3; }
  const { order, runs } = cut(cx, cy, cz, size, tris);
  if (runs.length < 2) return whole;

  // the same triangles, sorted by zone: only their order changes
  if (ix) {
    const from = ix.array.slice(), to = ix.array;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) to[i * 3 + k] = from[order[i]! * 3 + k]!;
    ix.needsUpdate = true;
  } else for (const a of Object.values(g.attributes) as Attr[]) {
    const w = a.itemSize * 3, from = a.array.slice(), to = a.array;
    for (let i = 0; i < n; i++) { const s = order[i]! * w, d = i * w; for (let k = 0; k < w; k++) to[d + k] = from[s + k]!; }
    a.needsUpdate = true;
  }
  const box = new THREE.Box3(), p = new THREE.Vector3();
  return runs.map(([a, b]) => {
    const z = new THREE.BufferGeometry();
    for (const [k, v] of Object.entries(g.attributes)) z.setAttribute(k, v); // shared: one copy on the graphics card
    if (ix) z.setIndex(ix);
    z.setDrawRange(a * 3, (b - a) * 3);
    box.makeEmpty();
    for (let t = a; t < b; t++) for (let k = 0; k < 3; k++) box.expandByPoint(p.fromBufferAttribute(P, at(t, k)));
    const s = box.getBoundingSphere(new THREE.Sphere()); s.radius = 0;
    for (let t = a; t < b; t++) for (let k = 0; k < 3; k++) s.radius = Math.max(s.radius, s.center.distanceToSquared(p.fromBufferAttribute(P, at(t, k))));
    s.radius = Math.sqrt(s.radius) + pad;
    z.boundingSphere = s; z.boundingBox = box.clone();
    const m = new THREE.Mesh(z, mesh.material);
    m.name = mesh.name; m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.renderOrder = mesh.renderOrder; m.visible = mesh.visible;
    m.layers.mask = mesh.layers.mask; m.customDepthMaterial = mesh.customDepthMaterial; m.onBeforeRender = mesh.onBeforeRender;
    Object.assign(m.userData, mesh.userData);
    m.matrixAutoUpdate = mesh.matrixAutoUpdate; mesh.updateMatrix(); m.matrix.copy(mesh.matrix); m.matrix.decompose(m.position, m.quaternion, m.scale);
    return m;
  });
}

/** A simpler shape from `at` metres on. */
export interface Far { at: number; shape: THREE.BufferGeometry }

/** Triangles (not indexed) wound the wrong way, turned to face out: a closed thing can then skip its inner faces. A
    two-sided material mirrors its relief on the back faces, so the look stays the same with normalScale negated. */
export function faceOut(g: THREE.BufferGeometry) {
  for (const a of Object.values(g.attributes) as Attr[]) {
    const w = a.itemSize, d = a.array;
    for (let t = 0; t < a.count; t += 3) for (let k = 0; k < w; k++) { const i = (t + 1) * w + k, j = (t + 2) * w + k, x = d[i]!; d[i] = d[j]!; d[j] = x; }
  }
  return g;
}

/** Gives every zone the shape its distance asks for (the nearest of its things counts), with some slack so it does not
    flicker between two. A look at the distance of each zone, once a frame. */
export function detail(zones: THREE.InstancedMesh[]) {
  const list = zones.filter((z) => z.userData.detail).map((m) => ({ m, steps: m.userData.detail as Far[], now: 0, s: m.boundingSphere! }));
  return (eye: THREE.Vector3) => {
    for (const z of list) {
      const d = z.s.center.distanceTo(eye) - z.s.radius;
      let k = z.steps.length - 1;
      while (k > 0 && d < z.steps[k]!.at + (k > z.now ? 6 : 0)) k--;
      if (k !== z.now) { z.now = k; z.m.geometry = z.steps[k]!.shape; }
    }
  };
}

/** Instances that stay put, in zones: what stands together is drawn, or skipped, together. */
export function zoneInstances(mesh: THREE.InstancedMesh, o: ZoneOpts & { min?: number; far?: Far[] } = {}): THREE.InstancedMesh[] {
  const { size = 90, pad = 0, min = 12, far = [] } = o, n = mesh.count, g = mesh.geometry;
  if (!optimize()) return [mesh];
  const m4 = new THREE.Matrix4(), cx = new Float32Array(n), cy = new Float32Array(n), cz = new Float32Array(n);
  for (let i = 0; i < n; i++) { mesh.getMatrixAt(i, m4); cx[i] = m4.elements[12]; cy[i] = m4.elements[13]; cz[i] = m4.elements[14]; }
  const { order, runs } = cut(cx, cy, cz, size, min);
  const own = Object.entries(g.attributes).filter(([, a]) => (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) as [string, THREE.InstancedBufferAttribute][];
  const part = (a: THREE.InstancedBufferAttribute, r: [number, number]) => {
    const k = a.itemSize, src = a.array as Float32Array, out = new (src.constructor as Float32ArrayConstructor)((r[1] - r[0]) * k);
    for (let i = r[0]; i < r[1]; i++) for (let j = 0; j < k; j++) out[(i - r[0]) * k + j] = src[order[i]! * k + j]!;
    return new THREE.InstancedBufferAttribute(out, k, a.normalized);
  };
  return runs.map((r) => {
    const mine = own.map(([k, v]) => [k, part(v, r)] as const);
    const shape = (from: THREE.BufferGeometry) => {
      if (!mine.length) return from;
      const q = new THREE.BufferGeometry(); q.setIndex(from.getIndex());
      for (const [k, v] of Object.entries(from.attributes)) q.setAttribute(k, v);
      for (const [k, v] of mine) q.setAttribute(k, v);
      return q;
    };
    const geo = shape(g);
    const z = new THREE.InstancedMesh(geo, mesh.material, r[1] - r[0]);
    z.instanceMatrix = part(mesh.instanceMatrix, r); if (mesh.instanceColor) z.instanceColor = part(mesh.instanceColor, r);
    z.name = mesh.name; z.castShadow = mesh.castShadow; z.receiveShadow = mesh.receiveShadow; z.renderOrder = mesh.renderOrder; Object.assign(z.userData, mesh.userData);
    z.computeBoundingSphere(); z.boundingSphere!.radius += pad;
    if (far.length) (z.userData as { detail?: Far[] }).detail = [{ at: 0, shape: geo }, ...far.map((f) => ({ at: f.at, shape: shape(f.shape) }))];
    return z;
  });
}

/** Cuts every big still mesh under `root` (not what `skip` names) and says how many there were and how many there are. */
export function zoneTree(root: THREE.Object3D, o: ZoneOpts = {}, skip: (m: THREE.Mesh) => boolean = () => false): { meshes: number; zones: number } {
  const r = { meshes: 0, zones: 0 };
  if (!optimize()) return r;
  const list: THREE.Mesh[] = [];
  root.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && !m.children.length && !skip(m)) list.push(m); });
  for (const m of list) {
    const z = zoneMesh(m, o);
    if (z.length < 2) continue;
    r.meshes++; r.zones += z.length;
    const up = m.parent!; up.remove(m); up.add(...z);
  }
  return r;
}
