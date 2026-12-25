/** Taxi Rush — the breath of light round every lamp and neon sign (ECYR, Dec 2026): soft discs that
 * face the eye, one draw for the town. Their depth is taken a little nearer, so the wall a lamp hangs from does not cut its glow.  */
import * as THREE from 'three';
import { graded, picture } from '../../core/grade';
import { SKY_GLSL, skyUniform } from './sky';

export class Glows {
  readonly mesh: THREE.Mesh;
  private readonly u = { uAdd: { value: 1 } };
  /** x, y, z, half width, half height, r, g, b: eight numbers a sign. */
  constructor(list: readonly number[]) {
    const g = new THREE.InstancedBufferGeometry(), n = list.length / 8, a = new Float32Array(n * 4), b = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { a.set(list.slice(i * 8, i * 8 + 4), i * 4); b.set([list[i * 8 + 5], list[i * 8 + 6], list[i * 8 + 7], list[i * 8 + 4]], i * 4); }
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('ga', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('gb', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: graded({ lkS: skyUniform, ...this.u }),
      vertexShader: /* glsl */ `
        attribute vec4 ga; attribute vec4 gb; varying vec2 q; varying vec3 c; uniform float uAdd; ${SKY_GLSL}
        void main() {
          q = position.xy; vec4 v = viewMatrix * vec4( ga.xyz, 1.0 ); float d = length( v.xyz );
          c = gb.rgb * uAdd * lkS[7].w * ( 1.0 - lkVeil( d ) ) * smoothstep( 2.0, 9.0, d ) * mix( 1.0, 0.3, smoothstep( 14.0, 60.0, d ) ) * ( 1.0 - smoothstep( 85.0, 115.0, d ) );
          v.xy += q * vec2( ga.w, gb.w ); gl_Position = projectionMatrix * v;
          { vec4 z = projectionMatrix * vec4( v.xyz * max( 0.05, 1.0 - 1.9 / d ), 1.0 ); gl_Position.z = z.z / z.w * gl_Position.w; }
          if ( d > 115.0 || lkS[7].w < 0.05 ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
        }`,
      fragmentShader: 'varying vec2 q; varying vec3 c; void main() { float k = max( 1.0 - length( q ), 0.0 ), k2 = k * k; gl_FragColor = vec4( c * ( k2 + 1.6 * k2 * k2 * k2 ), 1.0 ); }',
    }));
    this.mesh.name = 'sign-glow'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.matrixAutoUpdate = false;
  }
  update(): void { this.u.uAdd.value = picture.direct ? 0.34 : 0.16; this.mesh.visible = skyData7() > 0.05; }
}
import { skyData } from './sky';
const skyData7 = (): number => skyData[31];
