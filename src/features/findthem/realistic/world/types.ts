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
  /** Escenario chico (fiesta en una sala): cuánta gente cabe y qué oficios tienen sentido allí. */
  crowd?: { full: number; lite: number; movers: [number, number]; runners: [number, number]; roles: string[] };
  /** Luz propia: sol más alto (menos sombra de las paredes dentro de una sala) y más luz de relleno. */
  light?: { sunPos?: [number, number, number]; hemi?: number };
  /** Puntos de interés propios (en una sala, huecos libres junto a lo interesante); si no, salen de los lugares. */
  pois?: { x: number; z: number; r: number }[];
  /** Asientos blandos por lugar: borde del cojín delante del sitio, altura del cojín y frente de la base (m).
   *  Quien se sienta allí se corre hacia delante o sube lo justo para no meter muslos ni pies en el mueble. */
  seatFit?: Record<string, { edge: number; top: number; base: number }>;
  /** Cada fotograma, con la posición de la cámara (paredes que se bajan para ver adentro). */
  onView?(x: number, y: number, z: number): void;
}
