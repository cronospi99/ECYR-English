/**
 * The ring, the beam and the soft patch under everybody who waits for a taxi, and the green column
 * over the destination (ECYR, Dec 2026). They were four draw calls per passenger, with up to six of
 * them waiting; now it is one mesh for all, coloured per person. The beam's two walls are the same
 * colour, so it does not matter which one is blended first.
 */
import * as THREE from 'three';
import { AMBER, look } from './look';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** A part with its strength in the vertices: white takes the marker's colour, black stays black. */
function part(g: THREE.BufferGeometry, shade: number, alpha: number, y: number, top = alpha): THREE.BufferGeometry {
  const n = g.getAttribute('position').count, c = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = shade; c[i * 4 + 3] = g.getAttribute('position').getY(i) > 0 ? top : alpha; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 4));
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  return g.translate(0, y, 0);
}
const glow = (color = '#ffffff'): THREE.MeshBasicMaterial => {
  const m = new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  // (a column of light, not a wall: it thins out as one drives through it)
  if (look.on) { m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nif ( transformed.y > 0.0 && color.a < 0.5 ) vColor.a *= smoothstep( 11.0, 30.0, - mvPosition.z );'); }; m.customProgramCacheKey = () => 'taxi-beam'; }
  return m;
};

/** The destination: a column and a ring on the ground. */
export function destinationMark(): THREE.Mesh {
  const g = mergeGeometries([
    part(new THREE.CylinderGeometry(2.4, 2.4, 14, 32, 1, true), 1, look.on ? 0.42 : 0.22, 7, look.on ? 0 : 0.22),
    part(new THREE.RingGeometry(2.2, 2.9, 40).rotateX(-Math.PI / 2), 1, 0.85, 0.25),
  ])!;
  return new THREE.Mesh(g, glow(look.on ? AMBER : '#7dff6a'));
}

const _m = new THREE.Matrix4(), _c = new THREE.Color();

export class FareMarks {
  readonly mesh: THREE.InstancedMesh;
  constructor(private readonly max = 16) {
    const g = mergeGeometries([
      part(new THREE.RingGeometry(0, 0.5, 20).rotateX(-Math.PI / 2), 0, 0.3, 0.18),
      part(new THREE.RingGeometry(2.4, 3.1, 40).rotateX(-Math.PI / 2), 1, 0.9, 0.22),
      part(new THREE.CylinderGeometry(0.5, 0.5, 9, 16, 1, true), 1, look.on ? 0.12 : 0.18, 4.5, look.on ? 0 : 0.18),
    ])!;
    this.mesh = new THREE.InstancedMesh(g, glow(), max);
    this.mesh.name = 'fare-marks'; this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false;
    this.mesh.setColorAt(0, _c.set('#ffffff')); // (so its shader is the coloured one from the start)
  }
  /** Who is waiting, where and in which colour. Only when that changes. */
  set(list: Iterable<{ x: number; y: number; z: number; color: string }>): void {
    let n = 0;
    for (const p of list) { if (n >= this.max) break; this.mesh.setMatrixAt(n, _m.makeTranslation(p.x, p.y, p.z)); this.mesh.setColorAt(n++, _c.set(p.color)); }
    this.mesh.count = n; this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
