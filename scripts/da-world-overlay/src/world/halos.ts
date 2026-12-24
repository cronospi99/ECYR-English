import * as THREE from "three";
import { graded, GRADED_END, picture } from "../core/grade";

/**
 * The glow around the lamps (Dec 2026). It used to come from the bloom pass, which only the
 * strong machines keep; here it is a soft additive dot on every lamp, all of them in one draw
 * call, so a phone's night glows too. By day the whole thing is switched off.
 */
export class Halos {
  readonly points: THREE.Points;
  private readonly m: THREE.ShaderMaterial;

  /** `spots`: x, y, z and radius in metres, four numbers a lamp. */
  constructor(spots: readonly number[], color = "#ffb05a", strength = 0.9) {
    const g = new THREE.BufferGeometry(), n = spots.length / 4, pos = new Float32Array(n * 3), r = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = spots[i * 4]; pos[i * 3 + 1] = spots[i * 4 + 1]; pos[i * 3 + 2] = spots[i * 4 + 2]; r[i] = spots[i * 4 + 3]; }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("radius", new THREE.BufferAttribute(r, 1));
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: graded({ uNight: { value: 0 }, uColor: { value: new THREE.Color(color).multiplyScalar(1.2) }, uStrength: { value: strength } }),
      vertexShader: /* glsl */ `
        attribute float radius; uniform float uNight; uniform float uStrength; varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4( position, 1.0 );
          float d = -mv.z;
          mv.xyz *= max( 0.0, 1.0 - 0.5 / max( d, 0.5 ) ); // half a metre nearer: the lamp's own box must not cut it
          gl_Position = projectionMatrix * mv;
          // (projection[1][1] is 1 / tan(half fov), dwG[6].y one over the picture's height)
          gl_PointSize = clamp( radius * projectionMatrix[1][1] / max( d, 0.5 ) / dwG[6].y, 2.0, 320.0 );
          // far lamps line up at the end of a street and add up: each one gives less
          vA = uNight * uStrength * smoothstep( 1.0, 5.0, d ) * mix( 1.0, 0.1, smoothstep( 12.0, 55.0, d ) ) * ( 1.0 - smoothstep( 70.0, 130.0, d ) );
          if ( vA < 0.004 || dwG[6].z < 0.5 ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); // not drawn at all
        }`.replace("attribute float radius;", "attribute float radius; uniform vec4 dwG[7];"),
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vA;
        void main() {
          float r = length( gl_PointCoord - 0.5 ) * 2.0, f = max( 0.0, 1.0 - r );
          gl_FragColor = vec4( uColor, vA * ( f * f * 0.6 + f * f * f * f * f * 0.4 ) );
          ${GRADED_END}
        }`,
    });
    this.points = new THREE.Points(g, this.m);
    this.points.name = "halos"; this.points.frustumCulled = false; this.points.renderOrder = 4;
    this.points.matrixAutoUpdate = false; this.points.visible = false;
  }

  setNight(night: number): void {
    const k = Math.max(0, Math.min(1, (night - 0.15) / 0.6));
    this.m.uniforms.uNight.value = picture.direct ? k : k * 0.16; // (added to light, with a bloom on top, a little goes a long way)
    this.points.visible = k > 0.02;
  }

  dispose(): void { this.points.geometry.dispose(); this.m.dispose(); this.points.removeFromParent(); }
}
