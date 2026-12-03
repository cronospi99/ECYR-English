/**
 * "Find Them!" 3D — anclaje de las personas al suelo del fondo horneado (sin three.js: lo usan la vista y las
 * pruebas). La escala de una persona sale de la MISMA cámara del horneado (scenes3d.ts, makeRig): alto en
 * pantalla del encuadre de 2,36 unidades apoyado en la línea de suelo `yf` (fracción del alto del mundo).
 * También: dirección/longitud de la sombra según el sol de cada escena, tipo de suelo y gradación de color.
 */
import { CHAR_H } from '../layout';
import type { SceneId } from '../sceneList';

/** Cámara del horneado (la importa scenes3d.ts: una sola fuente de verdad). */
export const RIG = { YH: 0.12, Y_NEAR: 0.86, FOV: 35, BOX_UNITS: 2.36 } as const;

function rigParams(H: number) {
  const F = H / 2 / Math.tan(((RIG.FOV / 2) * Math.PI) / 180);
  const tanT = ((0.5 - RIG.YH) * H) / F;
  const th = Math.atan(tanT);
  const z1 = (RIG.BOX_UNITS * F) / CHAR_H;
  const c = (F * tanT + (RIG.Y_NEAR - 0.5) * H) * Math.cos(th) * (z1 / F);
  return { F, th, c };
}

/** Punto de suelo bajo la fila de píxeles `yf` (centro horizontal) y su profundidad, en unidades de mundo. */
function groundZ(yf: number, H: number): { z: number; F: number; th: number; c: number } {
  const p = rigParams(H);
  const v = (yf - 0.5) * H;
  const dy = -p.F * Math.sin(p.th) - v * Math.cos(p.th);
  const dz = -p.F * Math.cos(p.th) + v * Math.sin(p.th);
  const t = p.c / Math.max(1e-6, -dy);
  return { ...p, z: t * dz };
}

/** Desplazamiento vertical en píxeles (hacia abajo +) del punto (0, y, z) respecto al centro de la imagen. */
function projV(y: number, z: number, F: number, th: number, c: number): number {
  const vert = (y - c) * Math.cos(th) - z * Math.sin(th);
  const dep = (c - y) * Math.sin(th) - z * Math.cos(th);
  return (-F * vert) / dep;
}

const memo = new Map<string, number>();
/**
 * Escala continua de una persona con los pies en `yf`: alto proyectado del encuadre del sprite (2,36 unidades)
 * dividido por CHAR_H. Crece de forma monótona hacia la cámara (≈ 0,38 en yf 0,40 → ≈ 1,07 en yf 0,97).
 */
export function groundScale(yf: number, H: number): number {
  const k = `${Math.round(yf * 4000)}|${H}`;
  const hit = memo.get(k);
  if (hit !== undefined) return hit;
  const g = groundZ(yf, H);
  const s = (projV(0, g.z, g.F, g.th, g.c) - projV(RIG.BOX_UNITS, g.z, g.F, g.th, g.c)) / CHAR_H;
  if (memo.size > 20000) memo.clear();
  memo.set(k, s);
  return s;
}

/**
 * Inclinación del rayo de vista respecto al suelo en `yf` (tan): un tramo de suelo en profundidad se ve
 * acortado por este factor frente a uno vertical (para proyectar la sombra en pantalla).
 */
export function groundTilt(yf: number, H: number): number {
  const p = rigParams(H);
  const a = p.th + Math.atan(((yf - 0.5) * H) / p.F);
  return Math.tan(a);
}

export type FeetKind = 'grass' | 'sand' | 'pave';
export interface SceneLook {
  /** Sol relativo al centro del suelo (mismo vector que addSun en scenes3d.ts). */
  sun: [number, number, number];
  /** Opacidad de la sombra proyectada y del contacto. */
  shadow: number; contact: number;
  feet: FeetKind;
  /** Colores de la hierba / arena de los pies (si no se puede muestrear el fondo). */
  tint: [string, string];
  /** Color de las sombras (no negro puro: toma el tono del suelo y del cielo). */
  shade: string;
  /** Gradación de los sprites (sutil: los colores de ropa siguen leyéndose igual). */
  grade: string;
}

export const SCENE_LOOK: Record<'park' | 'station' | 'festival' | 'beach', SceneLook> = {
  park: { sun: [-60, 90, 30], shadow: 0.34, contact: 0.62, feet: 'grass', tint: ['#4d7a35', '#6d9a45'], shade: '#17260f', grade: 'saturate(1.03) brightness(1.01)' },
  station: { sun: [-55, 95, 35], shadow: 0.28, contact: 0.6, feet: 'pave', tint: ['#9a978f', '#b8b4aa'], shade: '#1f2228', grade: 'brightness(0.97) saturate(0.93) contrast(1.03)' },
  festival: { sun: [-110, 34, -60], shadow: 0.3, contact: 0.58, feet: 'grass', tint: ['#5f6a2c', '#8d8a3e'], shade: '#231a22', grade: 'sepia(0.14) saturate(1.1) brightness(0.95) hue-rotate(-4deg)' },
  beach: { sun: [-45, 110, 30], shadow: 0.3, contact: 0.52, feet: 'sand', tint: ['#d9c49a', '#efe0bd'], shade: '#3a3446', grade: 'brightness(1.03) saturate(1.05)' },
};
export const lookOf = (scene: SceneId): SceneLook | null => (SCENE_LOOK as Record<string, SceneLook>)[scene] ?? null;

/**
 * Sombra proyectada en pantalla por unidad de alto: (kx, ky) con x a la derecha e y hacia arriba (lejos).
 * La sombra va en sentido contrario al sol; su largo = alto / tan(elevación); el tramo en profundidad se
 * acorta por la inclinación de la vista en esa fila.
 */
export function shadowVector(look: SceneLook, yf: number, H: number): { kx: number; ky: number } {
  const [ox, oy, oz] = look.sun;
  const hor = Math.hypot(ox, oz) || 1;
  const len = Math.min(1.6, hor / Math.max(1e-3, oy));
  const dx = -ox / hor, dz = -oz / hor; // dz < 0 → se aleja de la cámara (sube en pantalla)
  return { kx: dx * len, ky: -dz * len * groundTilt(yf, H) };
}
