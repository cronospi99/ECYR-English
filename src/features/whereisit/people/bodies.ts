/**
 * "Where Is It?" · personas — siluetas medidas de cada personaje (bodies.json, lo genera
 * scripts/test-where-is-it-people-bake.mjs con las mallas reales). La silueta de un clip es el contorno, por rodajas de
 * 10 cm de alto y en 16 direcciones, de todo lo que ocupa el cuerpo durante TODO el clip (brazos incluidos).
 */
/** Standing clips that may be used in this mode. */
export const CLIPS = ['idle', 'idle2', 'wait', 'listen', 'talk', 'phone', 'laugh', 'clap', 'wave'] as const;
export type StandClip = (typeof CLIPS)[number];
/** The most a standing person turns the head (radians): measured with it. */
export const LOOK_MAX = 0.55;

export interface Bodies {
  /** character → height of its soles over its own floor (metres, usually a few millimetres under) */
  sole: Record<string, number>;
  env: Record<string, Partial<Record<StandClip | 'seat', string>>>;
  /** place|piece|seat → character → [z, how far the hips go down, how far the feet go forward, can also look around, how far aside of the middle of the place] */
  seats: Record<string, Record<string, [number, number, number, 0 | 1, number]>>;
}
