/**
 * Taxi Rush — light and shade lying on the street (ECYR, Dec 2026), all in one draw call: the dark
 * patch under every car, and the long smear that every light leaves on wet tarmac towards the eye.
 *
 * A light at height H, seen from an eye at height C, shines in the ground H/(H+C) of the way back:
 * the vertex shader puts its smear there, so the cars only say where their lights are.
 */
import * as THREE from 'three';
import { graded, GRADED_END, picture } from '../../core/grade';
import { LAMP_HILL, SKY_GLSL, lampUniform, skyUniform } from './sky';

const MAX = 150;
export class Glints {
  readonly mesh: THREE.Mesh;
  private readonly g = new THREE.InstancedBufferGeometry();
  private readonly a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private readonly b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private n = 0;
  private readonly u = { uAdd: { value: 1 } };

  constructor() {
    const g = this.g;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('ga', this.a); g.setAttribute('gb', this.b); g.instanceCount = 0;
    this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      uniforms: graded({ lkS: skyUniform, lkLamps: lampUniform, ...this.u }),
      // ga: x, ground, z, and the light's height (or, for a patch of shade, minus its half length)
      // gb: colour and half width (for the shade: darkness, half width, slope, heading + 10)
      vertexShader: /* glsl */ `
        attribute vec4 ga; attribute vec4 gb; varying vec2 q; varying vec4 c; uniform sampler2D lkLamps; ${SKY_GLSL}
        void main() {
          q = position.xy; vec3 p; float d = distance( cameraPosition, ga.xyz ), fade = 1.0 - lkVeil( d );
          if ( ga.w < 0.0 ) {
            float s = sin( gb.w ), k = cos( gb.w ), l = q.y * - ga.w; vec2 o = vec2( q.x * gb.y, l );
            p = ga.xyz + vec3( o.x * k + o.y * s, 0.04 + gb.z * l, - o.x * s + o.y * k ); c = vec4( 0.0, 0.0, 0.0, gb.x * fade );
          } else {
            vec2 to = cameraPosition.xz - ga.xz; float D = max( length( to ), 0.1 ), C = max( cameraPosition.y - ga.y, 0.5 ); to /= D;
            float at = D * ga.w / ( ga.w + C ), len = min( 0.6 + at * 1.25, min( 15.0, max( D * 0.8 - at, 0.0 ) ) );
            vec2 ahead = - vec2( viewMatrix[0].z, viewMatrix[2].z );
            vec2 o = ga.xz + to * ( at + q.y * len ) + vec2( to.y, - to.x ) * q.x * gb.w * ( 1.0 + 0.012 * D );
            // (it lies on the street, which climbs and falls between the light and the eye)
            p = vec3( o.x, textureLod( lkLamps, ( o - lkS[5].xy ) * lkS[5].zw, 0.0 ).a * ${LAMP_HILL.toFixed(1)} + 0.16, o.y ); c = vec4( gb.rgb * lkS[3].w * fade * smoothstep( 4.0, 9.0, D ) * smoothstep( 0.35, 0.6, dot( - to, normalize( ahead ) ) ), 0.0 );
          }
          gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 q; varying vec4 c; uniform float uAdd; ${SKY_GLSL}
        void main() {
          if ( c.a > 0.0 ) { vec2 e = smoothstep( vec2( 1.0 ), vec2( 0.35 ), abs( q ) ); gl_FragColor = vec4( 0.0, 0.0, 0.0, c.a * e.x * e.y ); }
          else {
            float w = 1.0 - q.x * q.x, l = 1.0 - q.y * q.y, r = 0.84 + 0.16 * sin( q.y * 13.0 + lkS[4].w * 7.0 + sin( q.y * 5.3 + q.x * 2.0 ) * 2.4 );
            gl_FragColor = vec4( c.rgb * w * w * l * r * uAdd, 0.0 );
          }
        }`,
    });
    void GRADED_END;
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'glints'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  begin(): void { this.n = 0; }
  /** Shade under something: half length, half width, heading, and how much the ground climbs along it. */
  shade(x: number, y: number, z: number, long: number, wide: number, yaw: number, slope: number, dark: number): void {
    if (this.n >= MAX) return;
    this.a.setXYZW(this.n, x, y, z, -long); this.b.setXYZW(this.n++, dark, wide, slope, yaw);
  }
  /** A light `h` metres over the ground at (x, y, z). */
  light(x: number, y: number, z: number, h: number, r: number, g: number, b: number, wide: number): void {
    if (this.n >= MAX) return;
    this.a.setXYZW(this.n, x, y, z, h); this.b.setXYZW(this.n++, r, g, b, wide);
  }
  end(): void {
    this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; this.u.uAdd.value = picture.direct ? 1 : 0.85;
    for (const t of [this.a, this.b]) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * 4); t.needsUpdate = true; }
  }
}
