/**
 * Taxi Rush — the rain (ECYR, Dec 2026): one box of threads that goes where the camera goes. All of
 * it happens on the card: a thread falls, wraps round the box, leans with the cab's speed and takes
 * its colour from the lamps it falls past. Nothing is written per frame but a speed.
 *
 * The travelling box is adapted from game-creator's example "Doce pedidos":
 * Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - MIT
 */
import * as THREE from 'three';
import { graded, picture } from '../../core/grade';
import { LAMP_HILL, SKY_GLSL, lampUniform, skyData, skyUniform } from './sky';

export class Rain {
  readonly mesh: THREE.LineSegments;
  private readonly vel = new THREE.Vector3();
  private readonly u = { uVel: { value: this.vel }, uAdd: { value: 1 } };
  constructor(private readonly most: number) {
    const p = new Float32Array(most * 6), e = new Float32Array(most * 2); let s = 8;
    const r = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < most; i++) { const a = [r(), r(), r()]; p.set(a, i * 6); p.set(a, i * 6 + 3); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1));
    this.mesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: graded({ lkS: skyUniform, lkLamps: lampUniform, ...this.u }),
      vertexShader: /* glsl */ `
        attribute float end; uniform vec3 uVel; uniform sampler2D lkLamps; uniform float uAdd; varying vec3 c; ${SKY_GLSL}
        void main() {
          const vec3 B = vec3( 30.0, 15.0, 30.0 );
          vec3 fall = vec3( 1.4, -17.0, 1.0 ) * ( 1.0 + 0.2 * position.y ), q = position * B + fall * lkS[4].w;
          vec3 w = mod( q - cameraPosition, B ) - B * 0.5 + vec3( 0.0, 1.5, 0.0 ) + cameraPosition;
          w -= ( fall - uVel ) * 0.018 * end;
          float d = distance( w, cameraPosition ); vec4 m = textureLod( lkLamps, ( w.xz - lkS[5].xy ) * lkS[5].zw, 0.0 );
          c = ( m.rgb * lkS[6].x * exp( - abs( w.y - m.a * ${LAMP_HILL.toFixed(1)} - 2.5 ) * 0.25 ) * 0.5 + lkS[1].rgb * 0.8 + vec3( 0.02, 0.026, 0.034 ) )
            * uAdd * smoothstep( 1.0, 4.5, d ) * smoothstep( 15.0, 8.0, d ) * ( 1.0 - 0.75 * end );
          gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
        }`,
      fragmentShader: 'varying vec3 c; void main() { gl_FragColor = vec4( c, 1.0 ); }',
    }));
    this.mesh.name = 'rain'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  /** `calm` ("Reduce motion" in the Profile): a third of it. */
  update(vx: number, vz: number, calm: boolean): void {
    const k = skyData[28]; this.mesh.visible = k > 0.03;
    this.vel.set(vx * 0.55, 0, vz * 0.55); this.u.uAdd.value = picture.direct ? 0.95 : 0.6;
    this.mesh.geometry.setDrawRange(0, 2 * Math.round(this.most * Math.min(1, k) * (calm ? 0.33 : 1)));
  }
}
