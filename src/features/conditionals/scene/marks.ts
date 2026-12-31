/* Outlines and holograms: extra skins over an object that share its geometry. */
import * as THREE from 'three';

const VERT = (grow: string) => `uniform float uGrow; varying vec3 vN,vV,vW; void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
  #ifdef USE_INSTANCING
    p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
  #endif
  vW=(modelMatrix*p).xyz; vec4 m=modelViewMatrix*p; vN=normalize(normalMatrix*n); ${grow} vV=-m.xyz; gl_Position=projectionMatrix*m; }`;
export function createMarks(uTime: { value: number }) {
  const uGlow = { value: 1 };
  // rim: a shell that grows along the normals, seen from inside
  const rim = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uGrow: { value: 0.0021 }, uGlow }, vertexShader: VERT('m.xyz+=normalize(vN+vec3(0.,0.,.2))*uGrow*-m.z;'), fragmentShader: 'uniform float uGlow; void main(){ gl_FragColor=vec4(vec3(1.55,.98,.34)*uGlow,1.); }' });
  const tint = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uGrow: { value: 0 }, uGlow }, vertexShader: VERT(''), fragmentShader: 'uniform float uGlow; varying vec3 vN,vV; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(vec3(.52,.33,.11)*(.10+.75*f*f)*uGlow,1.); }' });
  const holo = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uGrow: { value: 0 }, uTime }, vertexShader: VERT(''), fragmentShader: 'uniform float uTime; varying vec3 vN,vV,vW; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))), l=.55+.45*sin(vW.y*70.-uTime*5.), s=smoothstep(.96,1.,sin(vW.y*2.2-uTime*1.6)); gl_FragColor=vec4(vec3(.10,.95,.80)*(.10+.95*f*f+.5*s)*l*(.9+.1*sin(uTime*13.)),1.); }' });
  const skins = new Map<string, THREE.Object3D[]>();
  const skin = (root: THREE.Object3D, mats: THREE.Material[], out: THREE.Object3D[]) => {
    const found: THREE.Mesh[] = [];
    root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.skin && (o as THREE.Mesh).material !== undefined && o.name !== 'glow') found.push(o as THREE.Mesh); });
    for (const m of found) for (const mat of mats) {
      let s: THREE.Mesh;
      if ((m as THREE.InstancedMesh).isInstancedMesh) { const i = m as THREE.InstancedMesh, k = new THREE.InstancedMesh(i.geometry, mat, i.count); k.instanceMatrix = i.instanceMatrix; s = k; } else s = new THREE.Mesh(m.geometry, mat);
      s.userData.skin = true; s.frustumCulled = false; s.layers.set(1); s.renderOrder = 3;
      m.add(s);
      out.push(s);
    }
  };
  const clear = (key: string) => { skins.get(key)?.forEach((s) => s.removeFromParent()); skins.delete(key); };
  return {
    uGlow,
    outline(key: string, root: THREE.Object3D) { if (skins.has(key)) return; const l: THREE.Object3D[] = []; skin(root, [rim, tint], l); skins.set(key, l); },
    clear, clearAll() { for (const k of [...skins.keys()]) if (!k.startsWith('holo:')) clear(k); },
    /** Material for ghosts that show what would happen. */
    holo, dispose() { for (const k of [...skins.keys()]) clear(k); [rim, tint, holo].forEach((m) => m.dispose()); },
  };
}
