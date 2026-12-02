import { memo, useMemo } from 'react';
import { renderCharacterSVG } from './render';
import type { Traits } from './traits';

interface Props {
  traits: Traits;
  /** Id único por personaje en la página (prefija patrones y máscaras). */
  id: string;
  /** Alto en px (el ancho sigue la proporción 100:220). */
  height?: number;
  title?: string;
  className?: string;
}

/** Personaje SVG por capas, dibujado con `renderCharacterSVG`. */
export const Character = memo(function Character({ traits, id, height = 120, title, className }: Props) {
  const html = useMemo(() => renderCharacterSVG(traits, { id, title, fit: true }), [traits, id, title]);
  return (
    <div
      className={className}
      style={{ height, width: (height * 100) / 236, flex: 'none' }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});
