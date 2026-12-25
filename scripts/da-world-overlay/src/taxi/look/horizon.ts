/**
 * Taxi Rush — what is huge and far (ECYR, Dec 2026): the towers of the business district across the
 * bay at one end of the streets, a hill of lights with its mast at the other, a hanging bridge over
 * the sea. One mesh at no distance at all (it goes with the camera, like the sky, and is painted just
 * before it), so it only shows where a street opens and it gives the town its size.
 */
import * as THREE from 'three';
import { graded, GRADED_END } from '../../core/grade';
import { SKY_GLSL, skyUniform } from './sky';

export function buildHorizon(): THREE.Mesh {
  const pos: number[] = [], uvk: number[] = [], idx: number[] = []; let s = 77;
  const r = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  /** A flat silhouette seen from the middle: `az` its heading (0 = +x, quarter turns towards +z), widths and heights in degrees. kind 0 land, 1 tower, 2 steel, 3 red lamp. */
  const D = Math.PI / 180, at = (az: number, el: number): void => { const a = az * D, e = el * D; pos.push(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); };
  const quad = (a0: number, a1: number, e0: number, e1: number, kind: number, near: number, seed: number): void => {
    const i = pos.length / 3; at(a0, e0); at(a1, e0); at(a1, e1); at(a0, e1);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) uvk.push(u * (a1 - a0) + seed * 40, v * (e1 - e0) + e0, kind, near);
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  // land: low hills all round, higher to the west
  const hill = (a: number): number => 1.6 + 1.1 * Math.sin(a * D * 3 + 1) + 0.6 * Math.sin(a * D * 11) + 9 * Math.exp(-(((a - 180) / 17) ** 2)) + 3.5 * Math.exp(-(((a - 92) / 20) ** 2));
  for (let a = -180; a < 180; a += 2) { if (a > -128 && a < -52) continue; const a1 = a + 2, i = pos.length / 3, w = (v: number) => (v < 0 ? v + 360 : v); at(a, -4); at(a1, -4); at(a1, hill(w(a1))); at(a, hill(w(a))); for (const [u, e] of [[a, -4], [a1, -4], [a1, hill(w(a1))], [a, hill(w(a))]]) uvk.push(u, e, 0, 0.55); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  // the towers, to the east (and a few to the south)
  const towers = (c: number, spread: number, n: number, tall: number): void => {
    for (let i = 0; i < n; i++) { const a = c + (r() + r() - 1) * spread, w = 0.55 + r() * 0.8, k = Math.exp(-(((a - c) / (spread * 0.55)) ** 2)), h = 2.5 + (tall * (0.35 + 0.65 * r())) * k; quad(a - w, a + w, -2, h, 1, 0.45 + r() * 0.3, i + c); if (r() < 0.3) quad(a - w * 0.55, a + w * 0.55, h, h * 1.12, 1, 0.5, i + 3); }
  };
  towers(0, 17, 46, 12); towers(90, 22, 26, 7); towers(178, 26, 14, 4);
  // the one that crowns them: a stepped tower with a spire, right down the middle of the streets
  quad(-1.5, 1.5, -2, 13, 1, 0.8, 91); quad(-1.0, 1.0, 13, 17, 1, 0.8, 92); quad(-0.5, 0.5, 17, 19.2, 1, 0.8, 93); quad(-0.07, 0.07, 19.2, 24, 2, 0.8, 0); quad(-0.16, 0.16, 23.8, 24.2, 3, 1, 0);
  // the mast on the hill, to the west
  for (const o of [-0.9, 0, 0.9]) { const i = pos.length / 3; at(180 + o - 0.12, 8); at(180 + o + 0.12, 8); at(180 + o * 0.25 + 0.08, 20); at(180 + o * 0.25 - 0.08, 20); for (let q = 0; q < 4; q++) uvk.push(0, 0, 2, 0.8); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  for (const e of [12, 16, 20]) { quad(180 - 0.6, 180 + 0.6, e - 0.07, e + 0.07, 2, 0.8, 0); quad(180 - 0.17, 180 + 0.17, e - 0.17, e + 0.17, 3, 1, 0); }
  // the bridge, to the north, over the sea
  for (const c of [-101, -79]) { for (const o of [-0.5, 0.5]) quad(c + o - 0.14, c + o + 0.14, -1, 11, 2, 0.75, 0); for (const e of [3.5, 6.5, 9.5, 11]) quad(c - 0.6, c + 0.6, e - 0.12, e + 0.12, 2, 0.75, 0); quad(c - 0.15, c + 0.15, 11.1, 11.4, 3, 1, 0); }
  quad(-128, -52, 1.3, 1.65, 4, 0.8, 0);
  const cable = (a: number): number => (a < -101 ? 1.7 + 9.3 * ((a + 128) / 27) ** 2 : a > -79 ? 1.7 + 9.3 * ((-52 - a) / 27) ** 2 : 2.1 + 8.9 * ((a + 90) / 11) ** 2);
  for (let a = -128; a < -52; a += 1) { const i = pos.length / 3; at(a, cable(a) - 0.05); at(a + 1, cable(a + 1) - 0.05); at(a + 1, cable(a + 1) + 0.05); at(a, cable(a) + 0.05); for (let q = 0; q < 4; q++) uvk.push(a, 0, 4, 0.8); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uvk', new THREE.Float32BufferAttribute(uvk, 4)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthWrite: false, fog: false, uniforms: graded({ lkS: skyUniform }),
    vertexShader: /* glsl */ `
      attribute vec4 uvk; varying vec4 k; varying vec3 vD;
      void main() { k = uvk; vD = position; gl_Position = ( projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ) ).xyww; gl_Position.z *= 0.99999; }`,
    fragmentShader: /* glsl */ `
      varying vec4 k; varying vec3 vD; ${SKY_GLSL}
      float h3( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
      void main() {
        vec3 sky = lkSky( normalize( vec3( vD.x, max( vD.y, 0.02 ), vD.z ) ) ); float night = lkS[7].w;
        vec3 c = sky * mix( 0.60, 0.26, k.w );
        if ( k.z < 1.5 ) {
          // windows and street lamps: points of light, a few degrees across the whole hill
          vec2 g = k.z > 0.5 ? k.xy * vec2( 5.0, 4.0 ) : k.xy * vec2( 3.0, 3.4 ), i = floor( g ), w = abs( fract( g ) - 0.5 ); float h = h3( i );
          float on = step( k.z > 0.5 ? 0.52 : 0.62, h ) * smoothstep( k.z > 0.5 ? 0.42 : 0.2, k.z > 0.5 ? 0.28 : 0.05, max( w.x, w.y ) );
          vec3 t = h3( i + 9.0 ) > 0.22 ? vec3( 1.0, 0.62, 0.28 ) : vec3( 0.55, 0.80, 1.0 );
          c += t * on * ( 0.10 + 0.75 * h3( i + 5.0 ) * h3( i + 5.0 ) ) * night * ( k.z > 0.5 ? 1.3 : 0.8 ) * smoothstep( -0.5, 1.5, k.y );
        } else if ( k.z > 3.5 ) c += vec3( 1.0, 0.66, 0.32 ) * night * 0.55 * smoothstep( 0.3, 0.1, abs( fract( k.x * 1.2 ) - 0.5 ) );
        else if ( k.z > 2.5 ) c = vec3( 1.0, 0.07, 0.03 ) * ( 0.25 + 1.6 * night * ( 0.65 + 0.35 * sin( lkS[4].w * 1.4 ) ) );
        gl_FragColor = vec4( mix( c, sky, 0.18 ), 1.0 );
        ${GRADED_END}
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'horizon'; mesh.frustumCulled = false; mesh.renderOrder = 999; mesh.matrixAutoUpdate = false;
  return mesh;
}
