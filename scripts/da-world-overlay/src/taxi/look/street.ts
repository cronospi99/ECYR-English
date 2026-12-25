/**
 * Taxi Rush — the wet street (ECYR, Dec 2026): the signature of the look.
 *
 * Nothing is drawn twice. Every point of the street follows its reflected ray through the grid of
 * blocks, finds the wall it runs into and reads it from the portraits (facades.ts); a ray that gets
 * away reads the sky. Rough tarmac smears what it shows down towards the eye; puddles, spread by the
 * same noise that darkens the street, keep it sharp, with the rings of the drops in them.
 *
 * The rings are adapted from game-creator's example "Doce pedidos":
 * Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - MIT
 */
import type * as THREE from 'three';
import { STRIPS as S, TALL, portraits } from './facades';
import { PITCH_X, PITCH_Z } from '../grid';

const f = (n: number): string => n.toFixed(4);

const PARS = (detail: number): string => /* glsl */ `
  uniform sampler2D lkWalls; uniform sampler2D lkSlopes;
  float lkH( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
  float lkN( vec2 p ) { vec2 i = floor( p ), w = fract( p ); w = w * w * ( 3.0 - 2.0 * w ); return mix( mix( lkH( i ), lkH( i + vec2( 1, 0 ) ), w.x ), mix( lkH( i + vec2( 0, 1 ) ), lkH( i + 1.0 ), w.x ), w.y ); }
  // the rings of the rain, one drop at a time in every cell
  vec2 lkRing( vec2 p, float size, float speed ) {
    vec2 q = p / size, i = floor( q ), w = fract( q ) - 0.5; float h = lkH( i ), t = fract( lkS[4].w * speed + h * 7.0 );
    vec2 d = w - ( vec2( lkH( i + 3.1 ), lkH( i + 8.7 ) ) - 0.5 ) * 0.5; float r = length( d ), a = r - t * 0.42;
    return d / max( r, 0.01 ) * sin( a * 60.0 ) * smoothstep( 0.08, 0.0, abs( a ) ) * ( 1.0 - t );
  }
  // the street's walls along a ray that leaves the ground at P. slope: metres of height a metre of ray.
  vec4 lkStreet( vec3 P, vec2 dir, float slope, float lod, out float far ) {
    const vec2 pitch = vec2( ${f(PITCH_X)}, ${f(PITCH_Z)} ), org = vec2( ${f(S.ox)}, ${f(S.oz)} ), lo = vec2( ${f(S.inX)}, ${f(S.inZ)} ), len = vec2( ${f(S.lx)}, ${f(S.lz)} );
    vec2 q = P.xz - org, cell = floor( q / pitch ), inv = 1.0 / ( dir + vec2( 1e-5 ) ); vec4 got = vec4( 0.0 ); far = 60.0;
    for ( int i = 0; i < ${detail > 0 ? 5 : 3}; i ++ ) {
      vec2 o = q - cell * pitch, a = ( lo - o ) * inv, b = ( lo + len - o ) * inv, tn = min( a, b ), tf = max( a, b );
      float t = max( tn.x, tn.y );
      if ( t > 0.0 && t < min( tf.x, tf.y ) ) {
        bool sideX = tn.x > tn.y; vec2 h = ( o + dir * t - lo ) / len;
        float side = sideX ? ( dir.x > 0.0 ? 0.0 : 1.0 ) : ( dir.y > 0.0 ? 2.0 : 3.0 ), up = slope * t / ${f(TALL)};
        vec2 tile = cell - vec2( ${f(S.K0)}, ${f(S.J0)} );
        if ( up > 1.0 || tile.x < 0.0 || tile.y < 0.0 || tile.x > ${f(S.NK - 0.5)} || tile.y > ${f(S.NJ - 0.5)} ) break;
        float e = 0.5 * exp2( lod );
        vec2 uv = vec2( ( tile.x * 4.0 + side ) + clamp( sideX ? h.y : h.x, e / 16.0, 1.0 - e / 16.0 ), 0.0 ) / ${f(S.NK * 4)};
        vec4 w = vec4( 0.0 );
        ${detail > 0
    ? `for ( int k = 0; k < 3; k ++ ) { float v = up * ( 0.62 + 0.38 * float( k ) ); uv.y = ( tile.y + 1.0 - clamp( v, e / 32.0, 1.0 - e / 32.0 ) ) / ${f(S.NJ)}; w += textureLod( lkWalls, uv, lod ) * ( k == 1 ? 0.42 : 0.29 ); }`
    : `uv.y = ( tile.y + 1.0 - clamp( up, e / 32.0, 1.0 - e / 32.0 ) ) / ${f(S.NJ)}; w = textureLod( lkWalls, uv, lod );`}
        float s_ = sideX ? h.y : h.x; w *= smoothstep( 0.0, 0.05, s_ ) * smoothstep( 1.0, 0.95, s_ );
        got += w * ( 1.0 - got.a ); far = min( far, t );
        if ( got.a > 0.85 ) break;
      }
      vec2 x = ( step( 0.0, dir ) * pitch - o ) * inv;
      if ( x.x < x.y ) cell.x += sign( dir.x ); else cell.y += sign( dir.y );
    }
    return got;
  }
`;

const WET = (detail: number): string => /* glsl */ `
  if ( vTxLayer > 1.5 && vTxLayer < 2.5 ) outgoingLight = mix( outgoingLight, vec3( dot( outgoingLight, vec3( 0.3, 0.6, 0.1 ) ) ), 0.55 * lkS[7].w ) * ( 1.0 - 0.45 * lkS[7].w ); // grass by night
  if ( lkS[3].w > 0.0 ) {
    float wet = lkS[3].w, dist = length( vLkR ), near = 1.0 - smoothstep( 9.0, ${detail > 0 ? '30.0' : '20.0'}, dist );
    vec3 V = vLkR / dist, up; { vec2 g_ = ( texture2D( lkSlopes, ( vDwSW.xz - lkS[5].xy ) * lkS[5].zw ).rg - 0.50196 ) / 1.4; up = normalize( vec3( - g_.x, 1.0, - g_.y ) ); } vec2 p = vDwSW.xz;
    near *= smoothstep( 2.0, 9.0, dist );
    float road = vTxLayer < 0.5 || vTxLayer > 2.5 ? 1.0 : 0.55; // tarmac and paint; the pavements drain better
    float pool = lkN( p * 0.19 + 3.0 ) * 0.62 + lkN( p * 0.61 ) * 0.38;
    float pud = smoothstep( 0.42, 0.62, pool ) * ( vTxLayer > 1.5 && vTxLayer < 2.5 ? 0.0 : 1.0 ) * ( vTxLayer < -0.5 ? 0.6 : 1.0 );
    vec2 b = ( vec2( lkN( p * 5.0 ), lkN( p * 5.0 + 40.0 ) ) - 0.5 ) * 0.055 * ( 1.0 - pud ) * near;
    b += lkRing( p, 0.62, 1.3 ) * ( 0.03 + 0.12 * pud ) * near * lkS[7].x;
    ${detail > 0 ? 'b += lkRing( p + 7.3, 0.41, 1.7 ) * ( 0.03 + 0.12 * pud ) * near * lkS[7].x;' : ''}
    b += ( vec2( lkN( p * 1.1 + lkS[4].w * 0.5 ), lkN( p * 1.1 + 30.0 - lkS[4].w * 0.4 ) ) - 0.5 ) * mix( 0.05, 0.025, pud ) * mix( 0.45, 1.0, smoothstep( 4.0, 14.0, dist ) );
    // the street's grain, drawn out across the way one looks: it breaks what it mirrors into bars
    { vec2 f_ = normalize( V.xz ), a_ = vec2( dot( p, vec2( - f_.y, f_.x ) ) * 0.55, dot( p, f_ ) * 3.2 ); b += f_ * ( lkN( a_ + lkS[4].w * vec2( 0.1, 0.35 ) ) - 0.5 ) * mix( 0.075, 0.02, pud ) * ( 1.0 - smoothstep( 14.0, 45.0, dist ) ) * smoothstep( 3.0, 13.0, dist ); }
    vec3 n = normalize( up + vec3( b.x, 0.0, b.y ) ), R = reflect( V, n );
    float rise = max( dot( R, up ), 0.015 ), flat_ = max( length( R.xz ), 1e-3 ), hit;
    vec4 w = lkStreet( vDwSW, R.xz / flat_, rise / flat_, mix( 1.05, 0.0, pud ) + 0.6 * smoothstep( 25.0, 60.0, dist ), hit );
    vec3 sky = lkSky( normalize( vec3( R.x, max( R.y, 0.03 ), R.z ) ) );
    vec3 show = mix( sky, ( w.rgb * 1.5 - dot( w.rgb, vec3( 0.3, 0.6, 0.1 ) ) * 0.35 ) * ( 0.5 + 1.0 * lkS[7].w ) * mix( 0.9, 1.1, pud ), w.a );
    show = max( show, 0.0 ); show = mix( show, sky, lkVeil( dist + hit ) * w.a );
    float c = max( - dot( V, up ), 0.0 ), F = mix( 0.16, 1.0, pow( 1.0 - c, 2.4 ) ) * mix( 0.66, 1.0, pud ) * road * wet;
    outgoingLight = mix( outgoingLight, vec3( dot( outgoingLight, vec3( 0.3, 0.6, 0.1 ) ) ), 0.35 * lkS[7].w * step( -0.5, vTxLayer ) ) * mix( 1.0, mix( 0.44, 0.24, pud ) * ( vTxLayer < -0.5 ? 1.9 : 1.0 ), wet ) * ( 1.0 - F * 0.8 ) + show * F;
  } else if ( vTxLayer > -0.5 && vTxLayer < 0.5 ) outgoingLight *= 0.68; // dry tarmac: dark, so that the paint on it reads
`;

const uniforms = { lkWalls: { value: portraits.texture }, lkSlopes: { value: portraits.slopes } };

/** Adds the rain to the ground's shader (textures.ts calls it from its own hook, after everything else). */
export function wetStreet(shader: THREE.WebGLProgramParametersWithUniforms, detail: number): void {
  Object.assign(shader.uniforms, uniforms);
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', () => PARS(detail) + '\nvoid main() {')
    .replace('#include <opaque_fragment>', WET(detail) + '\n#include <opaque_fragment>');
}

/** The walls: how alive each window is comes with the length of its normal; the canvas over a shop gets its stripes. */
export function nightWalls(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying float vLkLit;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLkLit = length( normal );');
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', 'varying float vLkLit;\nvoid main() {')
    .replace('#include <color_fragment>', `#include <color_fragment>
      { // a striped awning: the cell nobody else uses
        vec2 g = vMapUv * vec2( 8.0, 4.0 );
        if ( g.x > 7.0 && g.y > 1.0 && g.y < 2.0 ) { float s = fract( g.x * 5.0 ), w = max( fwidth( g.x * 5.0 ), 1e-3 ); float k = smoothstep( 0.5 - w, 0.5 + w, abs( s - 0.5 ) * 2.0 ); diffuseColor.rgb = mix( vColor.rgb * 1.5, vec3( 0.95, 0.88, 0.74 ), mix( k, 0.5, smoothstep( 0.3, 0.9, w ) ) ); }
        // by night the walls go down to dark blues and ochres: the windows are what one sees
        float dk = lkS[7].w; diffuseColor.rgb = max( mix( vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ), diffuseColor.rgb, 1.0 + 0.45 * dk ), 0.0 ) * ( 1.0 - 0.58 * dk );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.075, 0.11, 0.16 ), dwGlass * dk );
      }`)
    .replace('#include <opaque_fragment>', '{ vec3 v_ = vLkR / max( length( vLkR ), 1e-3 ), n_ = inverseTransformDirection( normal, viewMatrix ); outgoingLight += dwGlass * lkS[7].w * lkSky( normalize( reflect( v_, n_ ) + vec3( 0.0, 0.1, 0.0 ) ) ) * ( 0.25 + 0.75 * pow( 1.0 - max( - dot( v_, n_ ), 0.0 ), 3.0 ) ); }\noutgoingLight -= totalEmissiveRadiance * ( 1.0 - clamp( vLkLit, 0.0, 1.6 ) ) * step( 0.01, abs( vLkLit - 1.0 ) );\noutgoingLight = min( outgoingLight, vec3( 2.4 ) ); // (the sun on a pane is a glint, not a lamp)\n#include <opaque_fragment>');
}
