/**
 * "Find Them!" 3D — biblioteca de materiales PBR compartidos por rol (cacheados por clave).
 * Piel con sheen + clearcoat sutil, telas con normal procedural y sheen, pelo con bandas de brillo
 * (Kajiya-Kay en onBeforeCompile), metales, pasta y cristales.
 */
import * as THREE from 'three';
import type { BottomColor, ClothColor, HairColor, Pattern, Skin } from '../traits';
import { ACCENT, BOTTOM_ALBEDO, CLOTH_ALBEDO, HAIR_ALBEDO, mixHex, SKIN_ALBEDO } from './palette';
import {
  fabricDetail, fabricNormal, hairDetail, hairNormal, patternMap, stubbleAlpha, tattooMap, type Fabric, type HairTex,
} from './textures';

const mats = new Map<string, THREE.Material>();
function get<T extends THREE.Material>(key: string, make: () => T): T {
  let m = mats.get(key) as T | undefined;
  if (!m) {
    m = make();
    m.name = key;
    mats.set(key, m);
  }
  return m;
}
export function disposeMaterials(): void {
  mats.forEach((m) => m.dispose());
  mats.clear();
}
export function materialCount(): number { return mats.size; }

const v2 = (x: number, y = x) => new THREE.Vector2(x, y);

// ───────────────────────── piel ─────────────────────────

export function skinMat(s: Skin): THREE.MeshPhysicalMaterial {
  return get(`skin:${s}`, () => new THREE.MeshPhysicalMaterial({
    color: SKIN_ALBEDO[s], roughness: 0.55, metalness: 0,
    sheen: 0.18, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ff8a6a'),
    clearcoat: 0.08, clearcoatRoughness: 0.5, envMapIntensity: 0.6,
  }));
}
/** Piel más oscura (arrugas, pecas, labios ligeros). */
export function skinShade(s: Skin, t: number, key = 'shade'): THREE.MeshStandardMaterial {
  return get(`skin-${key}:${s}:${t}`, () => new THREE.MeshStandardMaterial({
    color: mixHex(SKIN_ALBEDO[s], '#3a1a10', t), roughness: 0.6,
  }));
}
/** Labios: la piel tirando a rosa (más en mujeres), satinados. */
export function lipMat(s: Skin, k: number): THREE.MeshPhysicalMaterial {
  return get(`lips:${s}:${k}`, () => new THREE.MeshPhysicalMaterial({
    color: mixHex(SKIN_ALBEDO[s], ACCENT.lips, k), roughness: 0.42, metalness: 0,
    sheen: 0.2, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9a8a'), clearcoat: 0.25, clearcoatRoughness: 0.35,
  }));
}
export function blushMat(): THREE.MeshBasicMaterial {
  return get('blush', () => new THREE.MeshBasicMaterial({ color: '#ff6b6b', transparent: true, opacity: 0.16, depthWrite: false }));
}

// ───────────────────────── telas ─────────────────────────

export interface ClothSpec {
  fabric: Fabric;
  /** Color con nombre de la prenda (o de pantalón). */
  color: ClothColor | BottomColor;
  bottom?: boolean;
  pattern?: Pattern;
  /** Oscurecer (puños, cuellos, bandas): 0–1 hacia negro. */
  shade?: number;
  /** Tinta de estampado distinta (bufanda a rayas). */
  ink?: string;
}

const FABRIC_PROPS: Record<Fabric, { rough: number; sheen: number; normal: number; detail: 'denim' | 'plain' | 'knit' }> = {
  cotton: { rough: 0.86, sheen: 0.55, normal: 0.45, detail: 'plain' },
  twill: { rough: 0.72, sheen: 0.4, normal: 0.4, detail: 'plain' },
  denim: { rough: 0.84, sheen: 0.3, normal: 0.7, detail: 'denim' },
  knit: { rough: 0.95, sheen: 0.8, normal: 0.9, detail: 'knit' },
  rib: { rough: 0.95, sheen: 0.7, normal: 0.8, detail: 'knit' },
  fleece: { rough: 0.97, sheen: 0.9, normal: 0.5, detail: 'knit' },
  leather: { rough: 0.42, sheen: 0, normal: 0.35, detail: 'plain' },
  straw: { rough: 0.8, sheen: 0.2, normal: 0.8, detail: 'plain' },
  nylon: { rough: 0.38, sheen: 0.25, normal: 0.2, detail: 'plain' },
};

export function clothMat(sp: ClothSpec): THREE.MeshPhysicalMaterial {
  const pat = sp.pattern && sp.pattern !== 'plain' ? sp.pattern : 'plain';
  const key = `cloth:${sp.fabric}:${sp.bottom ? 'b' : 'c'}:${sp.color}:${pat}:${sp.shade ?? 0}:${sp.ink ?? ''}`;
  return get(key, () => {
    const p = FABRIC_PROPS[sp.fabric];
    const baseHex = sp.bottom ? BOTTOM_ALBEDO[sp.color as BottomColor] : CLOTH_ALBEDO[sp.color as ClothColor];
    const shaded = sp.shade ? mixHex(baseHex, '#000000', sp.shade) : baseHex;
    const m = new THREE.MeshPhysicalMaterial({
      roughness: p.rough, metalness: 0,
      normalMap: fabricNormal(sp.fabric), normalScale: v2(p.normal),
      sheen: p.sheen, sheenRoughness: 0.5, sheenColor: new THREE.Color(mixHex(shaded, '#ffffff', 0.35)),
      envMapIntensity: 0.6, side: THREE.DoubleSide,
    });
    if (pat !== 'plain' && !sp.bottom) {
      m.map = patternMap(pat, sp.color as ClothColor, sp.ink);
      if (sp.shade) m.color.set(mixHex('#ffffff', '#000000', sp.shade));
    } else {
      m.map = fabricDetail(p.detail);
      m.color.set(shaded);
    }
    if (sp.fabric === 'leather') { m.clearcoat = 0.35; m.clearcoatRoughness = 0.35; }
    return m;
  });
}

// ───────────────────────── pelo (Kajiya-Kay) ─────────────────────────

/** Dirección de la luz principal en espacio de vista (la fija el motor por cámara). */
export const hairLight = { value: new THREE.Vector3(-0.4, 0.6, 0.7).normalize() };

export function hairMat(c: HairColor, kind: 'hair' | 'beard' = 'hair', tex: HairTex = 'straight'): THREE.MeshPhysicalMaterial {
  return get(`${kind}:${c}:${tex}`, () => {
    // la barba gris/blanca se oscurece un poco para no fundirse con la piel clara
    const base = kind === 'beard' && (c === 'grey' || c === 'white') ? mixHex(HAIR_ALBEDO[c], '#2c2a28', c === 'grey' ? 0.3 : 0.12) : HAIR_ALBEDO[c];
    const light = c === 'white' || c === 'grey' || c === 'blond';
    const m = new THREE.MeshPhysicalMaterial({
      color: base, roughness: kind === 'beard' ? 0.75 : 0.5, metalness: 0,
      map: hairDetail(), normalMap: hairNormal(tex), normalScale: v2(kind === 'beard' ? 0.6 : tex === 'curly' ? 1.4 : 0.9),
      sheen: 0.5, sheenRoughness: 0.4, sheenColor: new THREE.Color(mixHex(base, '#ffffff', 0.4)),
      envMapIntensity: 0.7, side: THREE.DoubleSide, vertexColors: kind === 'hair',
    });
    const spec = new THREE.Color(mixHex(base, '#fff4e0', light ? 0.35 : 0.6));
    const strength = kind === 'beard' ? 0.0 : light ? 0.32 : 0.55;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uHairL = hairLight;
      sh.uniforms.uHairSpec = { value: spec };
      sh.uniforms.uHairK = { value: strength };
      sh.fragmentShader = 'uniform vec3 uHairL;\nuniform vec3 uHairSpec;\nuniform float uHairK;\n' + sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 Nh = normalize(normal + vec3(1e-5));
          vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 T = normalize(upV - Nh * dot(upV, Nh) + vec3(1e-5));
          vec3 Vh = normalize(vViewPosition + vec3(1e-5));
          vec3 Hh = normalize(uHairL + Vh);
          float th1 = dot(T, Hh) + 0.12;
          float th2 = dot(T, Hh) - 0.18;
          float s1 = pow(max(0.0001, sqrt(max(0.0, 1.0 - th1 * th1))), 90.0);
          float s2 = pow(max(0.0001, sqrt(max(0.0, 1.0 - th2 * th2))), 22.0);
          float lit = clamp(dot(Nh, uHairL) * 0.5 + 0.5, 0.0, 1.0);
          totalEmissiveRadiance += (uHairSpec * s1 * 0.9 + diffuseColor.rgb * s2 * 0.35) * uHairK * lit;
        }`,
      );
    };
    m.customProgramCacheKey = () => 'ft-hair-kk';
    return m;
  });
}
export function stubbleMat(c: HairColor): THREE.MeshStandardMaterial {
  return get(`stubble:${c}`, () => new THREE.MeshStandardMaterial({
    color: mixHex(HAIR_ALBEDO[c], '#000000', 0.25), roughness: 0.9, transparent: true, opacity: 0.6,
    alphaMap: stubbleAlpha(), depthWrite: false,
  }));
}

// ───────────────────────── rasgos de la cara ─────────────────────────

export function eyeWhiteMat(): THREE.MeshPhysicalMaterial {
  return get('eye-white', () => new THREE.MeshPhysicalMaterial({ color: '#f7f5f0', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }));
}
export function irisMat(color = '#2a1a12'): THREE.MeshPhysicalMaterial {
  return get(color === '#2a1a12' ? 'iris' : `iris:${color}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }));
}
export function glintMat(): THREE.MeshBasicMaterial {
  return get('glint', () => new THREE.MeshBasicMaterial({ color: '#ffffff' }));
}
export function flatMat(hex: string, rough = 0.6): THREE.MeshStandardMaterial {
  return get(`flat:${hex}:${rough}`, () => new THREE.MeshStandardMaterial({ color: hex, roughness: rough }));
}
export function mouthMat(): THREE.MeshStandardMaterial { return flatMat(ACCENT.mouth, 0.5); }
export function tattooMat(): THREE.MeshStandardMaterial {
  return get('tattoo', () => new THREE.MeshStandardMaterial({
    map: tattooMap(), transparent: true, roughness: 0.55, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
}

// ───────────────────────── metal, pasta, cristal ─────────────────────────

export function metalMat(kind: 'gold' | 'silver' | 'gunmetal'): THREE.MeshStandardMaterial {
  const hex = kind === 'gold' ? ACCENT.gold : kind === 'silver' ? ACCENT.silver : ACCENT.gunmetal;
  return get(`metal:${kind}`, () => new THREE.MeshStandardMaterial({ color: hex, metalness: 1, roughness: kind === 'gunmetal' ? 0.4 : 0.26, envMapIntensity: 1.3 }));
}
export function acetateMat(): THREE.MeshPhysicalMaterial {
  return get('acetate', () => new THREE.MeshPhysicalMaterial({ color: ACCENT.acetate, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.2 }));
}
export function lensMat(dark: boolean): THREE.MeshPhysicalMaterial {
  return get(`lens:${dark}`, () => new THREE.MeshPhysicalMaterial(dark
    ? { color: '#141418', roughness: 0.04, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.94, envMapIntensity: 2.2 }
    : { color: '#e6f2ff', roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 2.0 }));
}
export function rubberMat(hex: string): THREE.MeshStandardMaterial {
  return get(`rubber:${hex}`, () => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, envMapIntensity: 0.4 }));
}
export function leatherMat(hex: string): THREE.MeshPhysicalMaterial {
  return get(`leather:${hex}`, () => new THREE.MeshPhysicalMaterial({
    color: hex, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3,
    normalMap: fabricNormal('leather'), normalScale: v2(0.4), envMapIntensity: 0.8,
  }));
}
/** Cuero/lona blanca de zapatilla. */
export function sneakerMat(): THREE.MeshPhysicalMaterial {
  return get('sneaker', () => new THREE.MeshPhysicalMaterial({
    color: '#f2f1ec', roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.4,
    normalMap: fabricNormal('leather'), normalScale: v2(0.25), envMapIntensity: 0.7,
  }));
}
