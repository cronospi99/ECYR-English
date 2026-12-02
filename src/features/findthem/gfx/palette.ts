/**
 * "Find Them!" 3D — paleta de materiales.
 *
 * `TARGET` es el color que el alumno debe PERCIBIR (sRGB en pantalla) sobre una superficie de tela
 * iluminada de frente por el rig de sprites. `ALBEDO` es el color base (sRGB) que hay que dar al
 * material para que, tras luz + IBL + tone mapping ACES, se vea como `TARGET`. Se obtuvo con
 * `window.__ft3d.calibrate()` (ver engine.ts) y se pega aquí; si cambias el rig de luces, recalibra.
 */
import type { BottomColor, ClothColor, HairColor, Skin } from '../traits';

export const CLOTH_TARGET: Record<ClothColor, string> = {
  red: '#d0352f', orange: '#f08a2c', yellow: '#f4cf3a', green: '#3aa65a', blue: '#2f63c8',
  purple: '#8a5cd0', pink: '#f29cc2', white: '#f2f2ec', black: '#2b2b33',
};
export const BOTTOM_TARGET: Record<BottomColor, string> = {
  blue: '#4a76b8', black: '#2e2e36', grey: '#8e9199', brown: '#7c5332', khaki: '#c4b07a', navy: '#273b63',
};

/** Albedo calibrado (sRGB) de cada color de tela con nombre (calibrate(10), rig de sprites, ACES 1.0).
 *  Error residual en pantalla (0–255): rojo 6, naranja 22, amarillo 43, verde 5, azul 1, morado 0,
 *  rosa 1, blanco 7, negro 15; pantalón: gris 1, marrón 13, caqui 0, marino 22, vaquero 1.
 *  Amarillo/naranja: ACES aclara los amarillos muy saturados (se siguen leyendo como amarillo). */
export const CLOTH_ALBEDO: Record<ClothColor, string> = {
  red: '#9d0a02', orange: '#d15602', yellow: '#f9a702', green: '#037934', blue: '#0242a5',
  purple: '#5d3ab1', pink: '#e26399', white: '#f9f9f9', black: '#08080f',
};
export const BOTTOM_ALBEDO: Record<BottomColor, string> = {
  blue: '#12498d', black: '#070708', grey: '#5b606a', brown: '#4f2802', khaki: '#937d44', navy: '#030a3d',
};

export const SKIN_ALBEDO: Record<Skin, string> = {
  fair: '#e9c2a6', light: '#dcab80', olive: '#bf8a5a', tan: '#a86d42', brown: '#7e4c30', dark: '#52311f',
};
export const HAIR_ALBEDO: Record<HairColor, string> = {
  black: '#2a221e', brown: '#6b4024', blond: '#e2b75c', red: '#bb4a1e', grey: '#a5a19c', white: '#efebe5',
};

/** Tinta de estampado: blanca sobre colores oscuros/saturados, oscura sobre claros. */
export function inkFor(c: ClothColor): string {
  return c === 'white' || c === 'yellow' || c === 'pink' || c === 'orange' ? '#2b2b33' : '#f6f6f0';
}

export const ACCENT = {
  sneakerStripe: '#2f63c8',
  leatherBrown: '#5a3a24',
  leatherTan: '#9a6a40',
  sole: '#d9d6cf',
  bootSole: '#2a1d15',
  gold: '#e2b04a',
  silver: '#c9ccd2',
  gunmetal: '#3a3d44',
  acetate: '#1c1a1d',
  mouth: '#7a2a26',
  lips: '#b8544c',
  tattooInk: '#23476a',
  scar: '#a8463e',
  eyeIris: '#4a2e1c',
  umbrellaWood: '#4b2f1e',
  denimStitch: '#e0a83e',
} as const;

/** sRGB hex → componentes lineales. */
export function hexToLinear(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)];
}
export function linearToHex(c: readonly number[]): string {
  const f = (v: number) => {
    const x = Math.min(1, Math.max(0, v));
    const s = x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
    return Math.round(s * 255).toString(16).padStart(2, '0');
  };
  return '#' + c.slice(0, 3).map(f).join('');
}
/** Mezcla dos hex sRGB en espacio lineal. */
export function mixHex(a: string, b: string, t: number): string {
  const x = hexToLinear(a), y = hexToLinear(b);
  return linearToHex(x.map((v, i) => v + ((y[i] as number) - v) * t));
}
