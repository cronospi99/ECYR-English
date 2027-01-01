/* Everything that moves as a stiff piece, sewn into a handful of draws. The groups stay as they are (they are still what one
   moves, points at and outlines), but what the card draws is one skin per material with a bone in each group. */
import * as THREE from 'three';
import { glowMaterial, type Uniforms } from '../../../scene/materials';
import type { Mats } from '../../../scene/props';

/** The lit glass of the other maps, able to follow bones. */
export function skinnedGlow(u: Uniforms, gain: { value: number[] }) {
  const m = glowMaterial(u, gain), from = m.vertexShader;
  m.vertexShader = from.replace('attribute vec2 aSurf;', '#include <common>\n#include <skinning_pars_vertex>\nattribute vec2 aSurf;').replace('void main(){', 'void main(){ vec3 at=position, no=normal;\n#ifdef USE_SKINNING\n mat4 bone=getBoneMatrix(skinIndex.x); at=(bone*vec4(position,1.)).xyz; no=mat3(bone)*normal;\n#endif\n')
    .replace(/vec4\(position,1\.\)\)\.xyz; vC/, 'vec4(at,1.)).xyz; vC').replace('modelViewMatrix*vec4(position,1.)', 'modelViewMatrix*vec4(at,1.)').replace('normalMatrix*normal', 'normalMatrix*no');
  if (m.vertexShader.split('vec4(at,1.)').length !== 3 || !m.vertexShader.includes('normalMatrix*no')) throw new Error('the lit glass changed: it cannot follow bones');
  return m;
}
interface Piece { mesh: THREE.Mesh; bone: number }
const NAMES = ['position', 'normal', 'uv', 'color', 'aSurf'] as const;
export class Puppet {
  group = new THREE.Group();
  private bones: THREE.Object3D[] = []; private skeleton: THREE.Skeleton;
  /** `sphere`: where all of it is, to skip it when it is out of the picture; without it, it is always drawn. */
  constructor(roots: readonly THREE.Object3D[], mats: Mats, glow: THREE.ShaderMaterial, sphere?: THREE.Sphere) {
    const sets = new Map<string, Piece[]>();
    for (const r of roots) r.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh || m.userData.skin || !m.geometry.attributes.aSurf || !m.geometry.index?.count) return;
      let bone = this.bones.indexOf(m.parent!); if (bone < 0) bone = this.bones.push(m.parent!) - 1;
      const key = `${m.name === 'trim' ? 'metal' : m.name}|${m.castShadow ? 1 : 0}`; if (!sets.has(key)) sets.set(key, []); sets.get(key)!.push({ mesh: m, bone });
      m.layers.mask = 0; // it is no longer drawn by itself; what hangs from it (its outline) is
    });
    if (this.bones.length > 255) throw new Error('too many bones');
    this.skeleton = new THREE.Skeleton(this.bones as THREE.Bone[], this.bones.map(() => new THREE.Matrix4()));
    for (const [key, list] of sets) {
      const [name, shadow] = key.split('|'), g = Puppet.join(list), m = new THREE.SkinnedMesh(g, name === 'glow' ? glow : mats[name as keyof Mats]);
      m.name = `puppet-${name}`; m.userData.skin = true; m.castShadow = shadow === '1'; m.receiveShadow = name !== 'glow'; m.bind(this.skeleton, new THREE.Matrix4());
      if (sphere) m.boundingSphere = sphere.clone(); else m.frustumCulled = false; this.group.add(m);
    }
    this.group.name = 'puppet';
  }
  private static join(list: readonly Piece[]) {
    const g = new THREE.BufferGeometry(), n = list.reduce((s, p) => s + p.mesh.geometry.attributes.position.count, 0), index = new Uint32Array(list.reduce((s, p) => s + p.mesh.geometry.index!.count, 0)), bone = new Uint8Array(n * 4), weight = new Uint8Array(n * 4);
    for (const name of NAMES) { const a = list[0].mesh.geometry.attributes[name] as THREE.BufferAttribute, all = new (a.array.constructor as Float32ArrayConstructor)(n * a.itemSize); let at = 0; for (const p of list) { const q = p.mesh.geometry.attributes[name].array as Float32Array; all.set(q, at); at += q.length; } g.setAttribute(name, new THREE.BufferAttribute(all, a.itemSize, a.normalized)); }
    let v = 0, i = 0;
    for (const p of list) { const q = p.mesh.geometry.index!.array, c = p.mesh.geometry.attributes.position.count; for (let k = 0; k < q.length; k++) index[i + k] = q[k] + v; for (let k = v; k < v + c; k++) { bone[k * 4] = p.bone; weight[k * 4] = 255; } i += q.length; v += c; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? index : Uint16Array.from(index), 1));
    return g;
  }
  dispose() { for (const m of this.group.children) (m as THREE.Mesh).geometry.dispose(); this.skeleton.dispose(); this.group.clear(); this.group.removeFromParent(); }
}
