/**
 * Taxi Rush — one sky for everything (ECYR, Dec 2026).
 *
 * The method comes from the example game of the game-creator skill, "Doce pedidos": a single function
 * says how much light arrives from a direction, and the dome, the haze, the wet street and the rain
 * all ask it, so what is far melts into the sky right behind it and whatever is added belongs to the
 * picture. Rewritten here for this city, for three.js r185 and for the two ways it draws a frame.
 *
 * Parts adapted from game-creator (skyLight, haze):
 * Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - MIT
 *
 * `installSky()` teaches three's own shader chunks two things, once, before anything is compiled:
 *  - haze: distance takes the colour of the sky behind (it used to be one flat colour);
 *  - lamp light: every lit material reads the light of the street from one small map of the town
 *    seen from above (lamps.ts), with no real light behind it.
 * Only the taxi's own page calls it: the walking city keeps its shaders as they were.
 */
import * as THREE from 'three';
import { graded, GRADED_END } from '../../core/grade';

/** Ten vec4 shared by reference by every program:
 *  0 zenith · 1 horizon, how high it reaches · 2 glow, clouds · 3 towards the glow, how wet the street is ·
 *  4 below the horizon, seconds · 5 the lamp map: x0, z0, 1/width, 1/depth · 6 lamp strength, where the haze
 *  is full (m), how thick it gets (0..1), its curve · 7 rain on the ground, storm flash, motion (0 calm), windows ·
 *  8 the cab's headlights: where, how strong · 9 which way */
export const skyData = new Float32Array(40);
export const skyUniform = { value: skyData };

export const LAMP_MAP = 512;
/** Metres of ground height that alpha 255 stands for. */
export const LAMP_HILL = 24;
/** The town's lamps from above: rgb the light on the ground, a its height. Filled in by lamps.ts. */
export const lampMap = ((): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Uint8Array(LAMP_MAP * LAMP_MAP * 4), LAMP_MAP, LAMP_MAP, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter;
  t.clone = () => t as never; // (three copies a program's uniforms, textures too: there is only one of this)
  t.needsUpdate = true;
  return t;
})();
export const lampUniform = { value: lampMap };

/** True once the taxi's page has installed the new sky; without it nothing in the game changes. */
export const look = { on: false };

/** The light of the sky in direction d. Everything asks this one function. */
export const SKY_GLSL = /* glsl */ `
#ifndef LK_SKY
#define LK_SKY
uniform vec4 lkS[10];
vec3 lkSky( vec3 d ) {
  float y = max( d.y, 0.0 ), s = max( dot( d, lkS[3].xyz ), 0.0 ), s2 = s * s, s4 = s2 * s2;
  vec3 c = mix( lkS[0].rgb, lkS[1].rgb, exp( - y * lkS[1].w ) );
  return c + lkS[2].rgb * ( 0.35 * s4 * s + 0.6 * s4 * s4 * s4 * s4 ) * mix( 0.4, 1.0, exp( - y * 3.0 ) );
}
// how much of the sky has come between the eye and something d metres away
float lkVeil( float d ) { return lkS[6].z * ( 1.0 - exp( - pow( d / lkS[6].y, lkS[6].w ) * 3.6 ) ); }
#endif
`;

const FOG_PARS = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vLkR; // from the eye to the point, in the world
  uniform float fogNear;
  uniform float fogFar;
  uniform sampler2D lkLamps;
  ${SKY_GLSL}
  vec3 lkHaze( vec3 c ) {
    float d = length( vLkR ); vec3 r = vLkR / max( d, 1e-3 );
    return mix( c, lkSky( normalize( vec3( r.x, max( r.y, 0.02 ), r.z ) ) ), lkVeil( d ) );
  }
  // what the lamps, the shop windows and the signs of the street throw on a point
  vec3 lkLamp( vec3 p, vec3 n ) {
    vec4 m = texture2D( lkLamps, ( p.xz - lkS[5].xy ) * lkS[5].zw );
    float h = max( p.y - m.a * ${LAMP_HILL.toFixed(1)}, 0.0 );
    vec3 e = m.rgb * lkS[6].x * exp( - h * 0.30 ) * ( 0.62 + 0.38 * n.y );
    // and the cab's own headlights
    vec3 b = p - lkS[8].xyz; float d2 = dot( b, b ) + 0.05; b /= sqrt( d2 );
    float k = smoothstep( 0.86, 0.985, dot( b, lkS[9].xyz ) ) * 150.0 / ( d2 + 40.0 ) * lkS[8].w;
    // (and a soft pool of its own all round it, so that it is never a dark shape on a dark road)
    return e + vec3( 1.0, 0.90, 0.74 ) * k * ( 0.35 + 0.65 * max( - dot( n, b ), 0.0 ) ) * ( 1.0 + 3.6 * max( n.y, 0.0 ) ) + vec3( 1.0, 0.86, 0.66 ) * 1.7 * lkS[7].w * exp( - d2 * 0.16 );
  }
#endif
`;

let installed = false;
/** Call once, after the engine exists and before anything is drawn. */
export function installSky(): void {
  if (installed) return;
  installed = true; look.on = true;
  const C = THREE.ShaderChunk as Record<string, string>;
  C.fog_pars_vertex = '#ifdef USE_FOG\n  varying float vFogDepth;\n  varying vec3 vLkR;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n  vFogDepth = - mvPosition.z;\n  vLkR = mvPosition.xyz * mat3( viewMatrix );\n#endif';
  C.fog_pars_fragment = FOG_PARS;
  C.fog_fragment = '#if defined( USE_FOG ) && ! defined( TONE_MAPPING )\n  gl_FragColor.rgb = lkHaze( gl_FragColor.rgb );\n#endif';
  C.tonemapping_fragment = '#ifdef TONE_MAPPING\n  #ifdef USE_FOG\n    gl_FragColor.rgb = lkHaze( gl_FragColor.rgb );\n  #endif\n  gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );\n#endif';
  C.lights_fragment_end = `#if defined( USE_FOG ) && defined( RE_IndirectDiffuse )
    irradiance += lkLamp( cameraPosition + vLkR, inverseTransformDirection( normal, viewMatrix ) );
  #endif\n` + C.lights_fragment_end;
  for (const lib of Object.values(THREE.ShaderLib)) Object.assign(lib.uniforms as Record<string, THREE.IUniform>, { lkS: skyUniform, lkLamps: lampUniform });
}

/** The dome: the same function, with low cloud that the town lights from below. */
export function skyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: graded({ lkS: skyUniform, uTime: { value: 0 } }),
    vertexShader: /* glsl */ `
      varying vec3 vD;
      void main() { vD = position; gl_Position = ( projectionMatrix * modelViewMatrix * vec4( position, 1.0 ) ).xyww; gl_Position.z *= 0.999999; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vD; ${SKY_GLSL}
      float h2( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
      float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + 1.0 ), f.x ), f.y ); }
      void main() {
        vec3 d = normalize( vD ), c = lkSky( d );
        vec2 q = d.xz / ( max( d.y, 0.0 ) + 0.2 ) * 1.3; q += lkS[4].w * vec2( 0.006, 0.004 );
        float n = n2( q ) * 0.55 + n2( q * 2.3 + 7.0 ) * 0.3 + n2( q * 5.1 ) * 0.15, k = smoothstep( 0.38, 0.72, n ) * smoothstep( 0.02, 0.25, d.y ) * lkS[2].w;
        c = mix( c, lkS[1].rgb * 1.15 + lkS[2].rgb * 0.18, k * 0.6 ) + vec3( 0.55, 0.65, 0.9 ) * lkS[7].y * ( 0.25 + k );
        gl_FragColor = vec4( c, 1.0 );
        ${GRADED_END}
        gl_FragColor.rgb += ( h2( gl_FragCoord.xy ) - 0.5 ) / 255.0;
      }`,
  });
}
