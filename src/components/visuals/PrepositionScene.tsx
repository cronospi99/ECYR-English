/* Dibujos SVG para enseñar preposiciones (Vocabulary). Sin texto que revele la respuesta. */
import { useReducedMotion } from 'motion/react';
import { MOVEMENT } from './prepositions/movement';
import type { Scene } from './prepositions/pieces';
import { PLACE } from './prepositions/place';
import { TIME } from './prepositions/time';

const SCENES: Record<string, Scene> = { ...PLACE, ...MOVEMENT, ...TIME };

export const SCENE_IDS: ReadonlySet<string> = new Set(Object.keys(SCENES));

export function PrepositionScene({ id, animate = true, className }: { id: string; animate?: boolean; className?: string }) {
  const reduced = useReducedMotion();
  const scene = SCENE_IDS.has(id) ? SCENES[id] : undefined;
  if (!scene) return null;
  const play = animate && !reduced;
  return (
    <svg
      viewBox="0 0 160 120"
      className={className}
      role="img"
      aria-label="Picture of a preposition"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* La clave obliga a remontar: las animaciones SMIL arrancan limpias. */}
      <g key={`${id}-${play}`}>{scene(play)}</g>
    </svg>
  );
}
