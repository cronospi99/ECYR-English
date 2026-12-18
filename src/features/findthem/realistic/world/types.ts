import type * as T from 'three/webgpu';
import type { Action, Area } from '../crowd';
import type { Obstacle } from './kit';

export interface Place { id: string; en: string; es: string }

/** Sitio para una persona quieta: de pie (con acciones posibles) o sentada (banca). */
export interface Spot {
  x: number; z: number; yaw: number;
  kind: 'stand' | 'seat';
  place: string | null;
  /** Acciones que tienen sentido aquí (de pie). */
  actions?: Action[];
}

export interface MapSpec {
  id: string;
  name: { en: string; es: string };
  root: T.Group;
  obstacles: Obstacle[];
  area: Area;
  spots: Spot[];
  /** Parejas que conversan (una habla y la otra escucha). */
  pairs: [Spot, Spot][];
  places: Place[];
  /** Encuadre: centro, radio que debe verse entero y límites del paneo. */
  view: { center: [number, number]; radius: number; bounds: [number, number, number, number] };
  sky: 'day' | 'golden';
  animate(dt: number, t: number): void;
}
