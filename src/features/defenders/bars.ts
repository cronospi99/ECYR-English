/* Language Defenders — small life bars over whoever has been hit, all of them in one draw. */
import * as THREE from 'three';

const MAX = 96;
export class Bars {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private at: THREE.InstancedBufferAttribute;
  private v: THREE.InstancedBufferAttribute;
  private n = 0;
  constructor() {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.v = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    g.setAttribute('at', this.at); g.setAttribute('v', this.v); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'attribute vec3 at, v; varying vec2 u; varying vec3 d; void main(){ u = uv; d = v; vec4 p = viewMatrix * vec4(at, 1.0); p.xy += position.xy * vec2(v.z, 0.1); gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec2 u; varying vec3 d; void main(){
        vec2 q = (u - 0.5) * vec2(d.z / 0.1, 1.0), b = vec2(d.z / 0.1 * 0.5 - 0.5, 0.0); float r = length(max(abs(q) - b, 0.0));
        if (r > 0.5) discard;
        vec3 full = d.y > 0.5 ? mix(vec3(0.8, 0.02, 0.05), vec3(0.85, 0.06, 0.32), d.x) : mix(vec3(0.9, 0.22, 0.02), vec3(0.06, 0.7, 0.26), d.x);
        vec3 c = r > 0.3 || u.x > d.x ? vec3(0.03, 0.01, 0.06) : full * (0.85 + 0.4 * u.y);
        gl_FragColor = vec4(c, r > 0.3 || u.x > d.x ? 0.72 : 0.95);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 28;
  }
  begin() { this.n = 0; }
  put(x: number, y: number, z: number, frac: number, enemy: boolean, w = 0.62) {
    if (this.n >= MAX) return;
    this.at.setXYZ(this.n, x, y, z); this.v.setXYZ(this.n, Math.max(0, Math.min(1, frac)), enemy ? 1 : 0, w); this.n++;
  }
  end() {
    const g = this.mesh.geometry;
    if (!this.n && !g.instanceCount) return;
    g.instanceCount = this.n; this.at.needsUpdate = this.v.needsUpdate = true;
  }
}
