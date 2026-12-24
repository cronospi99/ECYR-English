import * as THREE from "three";

/**
 * The picture's last step — tone mapping, sRGB and the colour grade — in one place, used by
 * both ways of drawing a frame (Dec 2026, low-budget pipeline):
 *
 *  - **direct** (low, medium): the scene goes straight to the canvas and every material ends
 *    with this very code. No off-screen target, no full-screen pass, the canvas' own MSAA.
 *  - **hdr** (high, ultra): the scene goes to a half-float target and one composite pass runs
 *    the same code over it, with a light bloom added.
 *
 * It happens exactly once per pixel either way: three.js defines `TONE_MAPPING` only for what is
 * drawn into the canvas, and everything here hangs from that define. Built-in materials get it
 * through their own chunks (`tonemapping_fragment`, `colorspace_fragment`, `fog_fragment`);
 * a ShaderMaterial has to include the first two and list `gradeUniform` among its uniforms —
 * see `graded()`.
 *
 * The order matters and is the one the picture always had: fog in linear light, then the filmic
 * curve, then sRGB, then the grade in display space (three's stock chunks fog *after* the tone
 * mapping, which would wash the haze out).
 */

/** Seven vec4, shared by reference by every material of the page:
 *  0-2 rows of the affine half of the grade (contrast, saturation, warmth, paper wash);
 *  3 lift.rgb, vignette · 4 gain.rgb, how much of it all (0 = off) · 5 linear fog colour, transition ·
 *  6 1/width, 1/height, paper */
export const gradeData = new Float32Array(28);
export const gradeUniform = { value: gradeData };

/** Declared in every program that tone-maps; also used as is by the composite pass. */
export const GRADE_GLSL = /* glsl */ `
uniform vec4 dwG[7];
vec3 dwGrade( vec3 c ) {
  if ( dwG[4].w <= 0.0 ) return c;
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  // shadows drift towards a cool violet, highlights towards warm cream
  c += dwG[3].rgb * ( 1.0 - smoothstep( 0.0, 0.55, l ) );
  c *= mix( vec3( 1.0 ), dwG[4].rgb, smoothstep( 0.35, 1.0, l ) );
  vec4 h = vec4( c, 1.0 );
  c = vec3( dot( dwG[0], h ), dot( dwG[1], h ), dot( dwG[2], h ) );
  vec2 p = ( gl_FragCoord.xy * dwG[6].xy - 0.5 ) * vec2( 1.25, 1.0 );
  c *= 1.0 - dwG[3].w * ( 1.0 - smoothstep( 0.95, 0.25, length( p ) ) );
  return clamp( mix( vec3( 1.0, 0.9473, 0.8550 ), c, dwG[5].w ), 0.0, 1.0 );
}
`;

/** True while the scene goes straight to the canvas: what is blended there is added to display
 *  values, not to light, so faint additive glows need more strength to look the same. */
export const picture = { direct: false };

let patched = false;
/** Teach three's own chunks the order above. Call before the first material is compiled. */
export function installGrade(): void {
  if (patched) return;
  patched = true;
  const C = THREE.ShaderChunk as Record<string, string>;
  C.tonemapping_pars_fragment += GRADE_GLSL;
  C.tonemapping_fragment = /* glsl */ `
#ifdef TONE_MAPPING
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float dwFog = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
    #else
      float dwFog = smoothstep( fogNear, fogFar, vFogDepth );
    #endif
    gl_FragColor.rgb = mix( gl_FragColor.rgb, dwG[4].w > 0.0 ? dwG[5].rgb : fogColor, dwFog );
  #endif
  gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif
`;
  C.colorspace_fragment = /* glsl */ `
gl_FragColor = linearToOutputTexel( gl_FragColor );
#ifdef TONE_MAPPING
  gl_FragColor.rgb = dwGrade( gl_FragColor.rgb );
#endif
`;
  C.fog_fragment = `#ifndef TONE_MAPPING\n${C.fog_fragment}\n#endif\n`;
  // (cloning uniforms copies plain values but keeps a typed array by reference: one write a frame
  // reaches every material)
  for (const lib of Object.values(THREE.ShaderLib)) (lib.uniforms as Record<string, THREE.IUniform>).dwG = gradeUniform;
}

/** A ShaderMaterial's uniforms with the grade among them. */
export const graded = <T extends Record<string, THREE.IUniform>>(uniforms: T): T & { dwG: THREE.IUniform } =>
  Object.assign(uniforms, { dwG: gradeUniform });

/** Goes at the end of a ShaderMaterial's main(). */
export const GRADED_END = "#include <tonemapping_fragment>\n#include <colorspace_fragment>";

/** Draw something that is not the game's own view (the garage's turntable) with the plain curve. */
export function ungraded(draw: () => void): void {
  const on = gradeData[19];
  gradeData[19] = 0;
  try { draw(); } finally { gradeData[19] = on; }
}

export interface GradeValues {
  uLift: { value: THREE.Color }; uLiftAmount: { value: number };
  uGain: { value: THREE.Color };
  uOverlayAmount: { value: number };
  uSaturation: { value: number }; uContrast: { value: number }; uWarmth: { value: number };
  uTransition: { value: number }; uVignette: { value: number };
}

const OVERLAY = [1, 0.9473, 0.8550]; // #fff9ee
const LUMA = [0.2126, 0.7152, 0.0722];

/** Pack the grade for the shaders: numbers only, nothing allocated. */
export function packGrade(v: GradeValues, fog: THREE.Color | null, width: number, height: number): void {
  const d = gradeData, k = v.uContrast.value, s = v.uSaturation.value, w = v.uWarmth.value, o = v.uOverlayAmount.value;
  const off = 0.5 - 0.5 * k;
  for (let r = 0; r < 3; r++) {
    // contrast, then saturation, then warmth, then the paper wash: one row of a 3x4 matrix
    const warm = (r === 0 ? 1 + w : r === 1 ? 1 + w * 0.25 : 1 - w * 0.9) * (1 - o);
    for (let c = 0; c < 3; c++) d[r * 4 + c] = ((1 - s) * LUMA[c] + (r === c ? s : 0)) * k * warm;
    d[r * 4 + 3] = off * warm + OVERLAY[r] * o;
  }
  // (the colours are linear numbers used in display space, as they always were: the look was tuned on that)
  const lift = v.uLift.value, a = v.uLiftAmount.value, gain = v.uGain.value;
  d[12] = lift.r * a; d[13] = lift.g * a; d[14] = lift.b * a; d[15] = v.uVignette.value;
  d[16] = gain.r; d[17] = gain.g; d[18] = gain.b; d[19] = 1;
  if (fog) { d[20] = fog.r; d[21] = fog.g; d[22] = fog.b; }
  d[23] = v.uTransition.value;
  d[24] = 1 / Math.max(1, width); d[25] = 1 / Math.max(1, height); d[26] = 1; d[27] = 0;
}
