/**
 * Materials for the Rocketbox people (classic three.js, GLSL through onBeforeCompile).
 *
 * The atlas of every character is laid out the same way (scripts/rocketbox/characters.mjs):
 * the body top left, the head top right, the hair cards bottom left; the red channel of the
 * ORM texture marks the clothes. So one patch can dye the top, the trousers, the hair and the
 * skin separately, keeping every fold of the original:
 *
 *   clothes  the mask; above the waist it is the top, below it the trousers (the split is the
 *            vertex's height in the bind pose, so a lifted arm keeps its sleeve's colour)
 *   skin     the lit part of the head and of the bare body
 *   hair     the dark part of the head's texture, and the hair cards
 *
 * The hair cards also get their edges cleaned: the atlas is grey where nothing is drawn, and
 * mip-mapping mixes that grey into the strands (white streaks at a distance). The amount of
 * grey is known from the alpha, so it can be taken out again.
 */
import * as THREE from 'three';

export interface Dye {
  /** null leaves the original colour alone. */
  top?: string | null;
  bottom?: string | null;
  hair?: string | null;
  skin?: string | null;
}

/** The average skin of the head textures, by the catalogue's skin index (linear luminance reference). */
const SKIN_REF = ['#d9ab92', '#cf9f82', '#b98863', '#8f6348', '#4a332a'].map((c) => new THREE.Color(c));

const lum = (c: THREE.Color): number => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

const CLEAN = /* glsl */ `
  // the grey of the empty atlas (0.5 sRGB), out of the blended strand
  diffuseColor.rgb = max( vec3( 0.0 ), ( diffuseColor.rgb - 0.2159 * ( 1.0 - diffuseColor.a ) ) / max( diffuseColor.a, 0.3 ) );
`;

/** The hair cards of a template: only the clean-up (shared by everybody who is not dyed). */
export function cleanHair(m: THREE.MeshStandardMaterial): void {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + CLEAN); };
  m.customProgramCacheKey = () => 'rb-hair';
}

/**
 * A dyed copy of one of a template's two materials.
 * `plane` is (up axis, waist) in the mesh's own space; see `waistPlane`.
 */
export function dyed(src: THREE.MeshStandardMaterial, hairCards: boolean, dye: Dye, skinIndex: number, hairRef: string, plane: THREE.Vector4, plain: boolean, mask: THREE.Texture | null): THREE.MeshStandardMaterial {
  const m = src.clone();
  const on = (c?: string | null): number => (c ? 1 : 0);
  const col = (c?: string | null): THREE.Color => new THREE.Color(c ?? '#ffffff');
  const hr = Math.max(0.012, lum(new THREE.Color(hairRef)));
  if (hairCards) {
    const u = { rbHair: { value: col(dye.hair) }, rbHairK: { value: new THREE.Vector2(on(dye.hair), hr) } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader
        .replace('void main() {', 'uniform vec3 rbHair; uniform vec2 rbHairK;\nvoid main() {')
        .replace('#include <map_fragment>', `#include <map_fragment>\n${CLEAN}
          { float l = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
            diffuseColor.rgb = mix( diffuseColor.rgb, rbHair * clamp( 0.35 + 0.65 * l / rbHairK.y, 0.35, 1.7 ), rbHairK.x ); }`);
    };
    m.customProgramCacheKey = () => 'rb-hair-dye';
    return m;
  }
  const ref = SKIN_REF[skinIndex] ?? SKIN_REF[1];
  const ratio = col(dye.skin);
  if (dye.skin) ratio.setRGB(ratio.r / ref.r, ratio.g / ref.g, ratio.b / ref.b);
  const u = {
    rbTop: { value: col(dye.top) }, rbBottom: { value: col(dye.bottom) }, rbHair: { value: col(dye.hair) }, rbSkin: { value: ratio },
    rbOn: { value: new THREE.Vector4(on(dye.top), on(dye.bottom), on(dye.hair), on(dye.skin)) },
    rbRef: { value: new THREE.Vector2(lum(ref), hr) },
    rbPlane: { value: plane },
    rbMask: { value: mask },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('void main() {', 'uniform vec4 rbPlane; varying float vRbUp;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vRbUp = dot( position, rbPlane.xyz ) - rbPlane.w;');
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `uniform vec3 rbTop, rbBottom, rbHair, rbSkin; uniform vec4 rbOn; uniform vec2 rbRef; uniform sampler2D rbMask; varying float vRbUp;\nvoid main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 c = diffuseColor.rgb;
          float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
          float head = step( 0.5, vMapUv.x ) * step( vMapUv.y, 0.5 );
          float body = step( vMapUv.x, 0.5 ) * step( vMapUv.y, 0.5 );
          float cloth = texture2D( rbMask, vMapUv ).r * body;
          float up = smoothstep( -0.012, 0.012, vRbUp );
          // the dye keeps the cloth's own light and shade (white print, seams, folds)
          float shade = clamp( 0.3 + 1.7 * sqrt( l ), 0.32, 1.25 );
          c = mix( c, rbTop * shade, cloth * up * rbOn.x );
          c = mix( c, rbBottom * shade, cloth * ( 1.0 - up ) * rbOn.y );
          float eyes = head * step( vMapUv.x, 0.64 ) * step( 0.36, vMapUv.y );
          float lit = smoothstep( 0.1, 0.27, l / rbRef.x ); // (lips and lids are skin: only hair is darker than this)
          float bare = ( head * ( 1.0 - eyes ) + body * ( 1.0 - cloth ) ) * lit;
          c = mix( c, c * rbSkin, bare * rbOn.w );
          float scalp = head * ( 1.0 - eyes ) * ( 1.0 - lit ) * step( vMapUv.y, 0.32 );
          c = mix( c, rbHair * clamp( 0.35 + 0.65 * l / rbRef.y, 0.35, 1.7 ), scalp * rbOn.z );
          diffuseColor.rgb = c;
        }`);
  };
  m.customProgramCacheKey = () => 'rb-dye' + (plain ? '-p' : '');
  return m;
}

/** Up axis and waist of a skinned mesh in its own (quantised) space, from the bind pose of its bones. */
export function waistPlane(mesh: THREE.SkinnedMesh): THREE.Vector4 {
  const at = (re: RegExp): THREE.Vector3 | null => {
    const i = mesh.skeleton.bones.findIndex((b) => re.test(b.name));
    if (i < 0) return null;
    // bone's bind position in the space the vertices are in after bindMatrix; undo bindMatrix too
    return new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(mesh.skeleton.boneInverses[i]).invert()).applyMatrix4(new THREE.Matrix4().copy(mesh.bindMatrix).invert());
  };
  const hips = at(/Pelvis$/), head = at(/_Head$/);
  if (!hips || !head) return new THREE.Vector4(0, 1, 0, 0);
  const up = head.clone().sub(hips), len = up.length();
  up.divideScalar(len * len); // so that 1 unit along it is the pelvis-to-head distance
  return new THREE.Vector4(up.x, up.y, up.z, hips.dot(up) + 0.1);
}
