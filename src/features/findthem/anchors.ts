/**
 * "Find Them!" preset A1 · Clases 37–38 — anclas (objetos de escena) y posturas. Datos puros, sin three.js.
 * Contrato para layout (layout.ts) y para el 3D (docs/spec-find-them-unit9.md §4 y §9).
 *
 * - `x` es la fracción del ANCHO del mundo (0–1) del centro del ancla; `y` la fracción del ALTO del mundo de su
 *   línea de suelo (siempre dentro de la franja 1 o 2 de `BAND_Y` en layout.ts).
 * - `width/height` están en unidades del mundo a escala 1 (el layout las multiplica por `BAND_SCALE[band]`; la
 *   vista 3D dibuja el objeto con la escala continua de la perspectiva, gfx/ground.ts → ≈ 0,75 en yf 0,70). Las
 *   alturas garantizan ≥ 48 px en la vista por defecto (zoom ≈ 0,42–0,48) también en la franja media.
 * - `slots[i].dx` es el desplazamiento horizontal (unidades a escala 1) del centro de la persona respecto al centro
 *   del ancla; `facing` hacia dónde mira (1 = derecha, -1 = izquierda).
 */
import type { Posture } from './traits';
import type { SceneId } from './sceneList';

export type AnchorType =
  | 'bench' | 'tree' | 'lamppost' | 'bin' | 'fountain' | 'bus_stop' | 'ticket_machine' | 'kiosk'
  | 'stage' | 'flag' | 'table' | 'sun_lounger' | 'beach_umbrella' | 'palm_tree';

export interface AnchorSlot { dx: number; facing: 1 | -1 }

export interface AnchorKind {
  type: AnchorType;
  en: string;
  es: string;
  /** Posturas admitidas (las únicas que el generador asigna junto a este tipo). */
  postures: Posture[];
  width: number;
  height: number;
  /** Personas que caben a la vez (sitting_on: sentadas; resto: de pie a los lados). */
  slotsFor: (facing: 1 | -1) => AnchorSlot[];
}

const sideSlots = (w: number) => (f: 1 | -1): AnchorSlot[] => [{ dx: -(w / 2 + 42), facing: f }, { dx: w / 2 + 42, facing: (-f) as 1 | -1 }];
const frontSlots = (f: 1 | -1): AnchorSlot[] => [{ dx: -34, facing: f }, { dx: 34, facing: f }];

export const ANCHOR_KINDS: Record<AnchorType, AnchorKind> = {
  bench: { type: 'bench', en: 'bench', es: 'banca', postures: ['sitting_on'], width: 190, height: 136, slotsFor: (f) => [{ dx: -38, facing: f }, { dx: 38, facing: f }] },
  sun_lounger: { type: 'sun_lounger', en: 'sun lounger', es: 'silla de playa', postures: ['sitting_on'], width: 130, height: 136, slotsFor: (f) => [{ dx: 0, facing: f }] },
  tree: { type: 'tree', en: 'tree', es: 'árbol', postures: ['standing_next_to'], width: 120, height: 260, slotsFor: sideSlots(120) },
  lamppost: { type: 'lamppost', en: 'lamppost', es: 'poste de luz', postures: ['standing_next_to'], width: 40, height: 240, slotsFor: sideSlots(40) },
  bin: { type: 'bin', en: 'bin', es: 'bote de basura', postures: ['standing_next_to'], width: 64, height: 136, slotsFor: sideSlots(64) },
  fountain: { type: 'fountain', en: 'fountain', es: 'fuente', postures: ['standing_next_to', 'standing_in_front_of'], width: 220, height: 150, slotsFor: (f) => [{ dx: -150, facing: f }, { dx: 150, facing: (-f) as 1 | -1 }] },
  bus_stop: { type: 'bus_stop', en: 'bus stop', es: 'parada de autobús', postures: ['waiting_at'], width: 160, height: 230, slotsFor: (f) => [{ dx: -40, facing: f }, { dx: 40, facing: f }] },
  ticket_machine: { type: 'ticket_machine', en: 'ticket machine', es: 'máquina de boletos', postures: ['standing_in_front_of'], width: 70, height: 160, slotsFor: frontSlots },
  kiosk: { type: 'kiosk', en: 'kiosk', es: 'quiosco', postures: ['standing_next_to'], width: 150, height: 190, slotsFor: sideSlots(150) },
  stage: { type: 'stage', en: 'stage', es: 'escenario', postures: ['standing_in_front_of'], width: 420, height: 160, slotsFor: (f) => [{ dx: -70, facing: f }, { dx: 70, facing: f }] },
  flag: { type: 'flag', en: 'flag', es: 'bandera', postures: ['standing_next_to'], width: 40, height: 260, slotsFor: sideSlots(40) },
  table: { type: 'table', en: 'table', es: 'mesa', postures: ['standing_in_front_of', 'standing_next_to'], width: 170, height: 136, slotsFor: (f) => [{ dx: -70, facing: f }, { dx: 70, facing: f }] },
  beach_umbrella: { type: 'beach_umbrella', en: 'beach umbrella', es: 'sombrilla de playa', postures: ['standing_next_to'], width: 170, height: 230, slotsFor: sideSlots(60) },
  palm_tree: { type: 'palm_tree', en: 'palm tree', es: 'palmera', postures: ['standing_next_to'], width: 110, height: 280, slotsFor: sideSlots(60) },
};

/** Cuántas unidades de cada tipo hay por escena (spec §9). */
export const SCENE_ANCHOR_COUNTS: Record<SceneId, Partial<Record<AnchorType, number>>> = {
  park: { bench: 4, tree: 4, lamppost: 3, bin: 2, fountain: 1 },
  station: { bus_stop: 1, ticket_machine: 2, kiosk: 1, bench: 3, lamppost: 2 },
  festival: { stage: 1, flag: 3, table: 2, tree: 2, lamppost: 2 },
  beach: { sun_lounger: 4, beach_umbrella: 3, palm_tree: 2, bin: 1 },
};

export interface Anchor {
  /** Instancia única en la escena: `<tipo>-<n>` (p. ej. `bench-2`). */
  id: string;
  type: AnchorType;
  en: string;
  es: string;
  postures: Posture[];
  /** Fracción del ancho del mundo (0–1), centro del ancla. */
  x: number;
  /** Fracción del alto del mundo de la línea de suelo; dentro de BAND_Y[band]. */
  y: number;
  /** Franja de profundidad (1 = media, 2 = cercana). */
  band: 1 | 2;
  /** 1 = mira a la derecha, -1 = a la izquierda (hacia el centro del mundo). */
  facing: 1 | -1;
  /** Unidades del mundo a escala 1. */
  width: number;
  height: number;
  slots: AnchorSlot[];
}

const BAND_GROUND_Y = { 1: 0.7, 2: 0.88 } as const;

/** Orden fijo y bien repartido (los tipos iguales no quedan contiguos). */
function buildScene(scene: SceneId): Anchor[] {
  const counts = SCENE_ANCHOR_COUNTS[scene];
  const lists = (Object.keys(counts) as AnchorType[]).map((tp) => Array.from({ length: counts[tp] ?? 0 }, (_, i) => `${tp}-${i}`));
  const order: string[] = [];
  for (let round = 0; order.length < lists.reduce((a, l) => a + l.length, 0); round++) for (const l of lists) if (l[round]) order.push(l[round] as string);
  const n = order.length;
  const rowN = [Math.ceil(n / 2), Math.floor(n / 2)];
  return order.map((id, k) => {
    const row = k % 2 as 0 | 1;
    const idx = Math.floor(k / 2);
    const type = id.replace(/-\d+$/, '') as AnchorType;
    const kind = ANCHOR_KINDS[type];
    const x = 0.07 + 0.86 * ((idx + (row ? 0.5 : 0.1)) / Math.max(1, rowN[row] as number));
    const facing: 1 | -1 = x < 0.5 ? 1 : -1;
    return {
      id, type, en: kind.en, es: kind.es, postures: kind.postures, x: Math.round(Math.min(0.94, x) * 1000) / 1000,
      y: BAND_GROUND_Y[(row + 1) as 1 | 2], band: (row + 1) as 1 | 2, facing,
      width: kind.width, height: kind.height, slots: kind.slotsFor(facing),
    };
  });
}

export const SCENE_ANCHORS: Record<SceneId, Anchor[]> = {
  park: buildScene('park'), station: buildScene('station'), festival: buildScene('festival'), beach: buildScene('beach'),
};

export const anchorTypeOf = (anchorId: string): AnchorType => anchorId.replace(/-\d+$/, '') as AnchorType;
export const anchorsOf = (scene: SceneId): Anchor[] => SCENE_ANCHORS[scene];
export const anchorById = (scene: SceneId, id: string): Anchor | undefined => SCENE_ANCHORS[scene].find((a) => a.id === id);

/** Pares (tipo, postura) admitidos en la escena (sin repetir) — para elegir la postura de una persona. */
export function posturePairs(scene: SceneId): { type: AnchorType; posture: Posture }[] {
  const out: { type: AnchorType; posture: Posture }[] = [];
  for (const tp of Object.keys(SCENE_ANCHOR_COUNTS[scene]) as AnchorType[]) for (const po of ANCHOR_KINDS[tp].postures) out.push({ type: tp, posture: po });
  return out;
}

/** Frase inglesa: "sitting on the bench", "waiting at the bus stop"... */
export function posturePhrase(posture: Posture, type: AnchorType): string {
  const n = `the ${ANCHOR_KINDS[type].en}`;
  switch (posture) {
    case 'sitting_on': return `sitting on ${n}`;
    case 'standing_next_to': return `standing next to ${n}`;
    case 'waiting_at': return `waiting at ${n}`;
    case 'standing_in_front_of': return `standing in front of ${n}`;
    default: return 'standing';
  }
}
const ART_ES: Record<AnchorType, string> = {
  bench: 'la banca', tree: 'el árbol', lamppost: 'el poste de luz', bin: 'el bote de basura', fountain: 'la fuente',
  bus_stop: 'la parada de autobús', ticket_machine: 'la máquina de boletos', kiosk: 'el quiosco', stage: 'el escenario',
  flag: 'la bandera', table: 'la mesa', sun_lounger: 'la silla de playa', beach_umbrella: 'la sombrilla de playa', palm_tree: 'la palmera',
};
/** "sentado en la banca", "de pie junto al árbol"... (glosa ES de la postura). */
export function posturePhraseEs(posture: Posture, type: AnchorType, female: boolean): string {
  const n = ART_ES[type];
  const to = (pre: string) => (n.startsWith('el ') ? `${pre} al ${n.slice(3)}` : `${pre} a ${n}`);
  switch (posture) {
    case 'sitting_on': return `${female ? 'sentada' : 'sentado'} en ${n}`;
    case 'standing_next_to': return `de pie ${to('junto')}`;
    case 'waiting_at': return `esperando en ${n}`;
    case 'standing_in_front_of': return `de pie frente a ${n}`;
    default: return 'de pie';
  }
}

/** Preposiciones que el preset puede usar (spec §4); cualquier otra es un error de contenido. */
export const ALLOWED_PREPOSITIONS = ['next to', 'near', 'on', 'under', 'in front of', 'at'] as const;
