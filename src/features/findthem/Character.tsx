import { memo, useMemo } from 'react';
import { renderCharacterSVG } from './render';
import type { Traits } from './traits';
import { useSprite } from './gfx/hooks';

interface Props {
  traits: Traits;
  /** Id único por personaje en la página (prefija patrones y máscaras del SVG de respaldo). */
  id: string;
  /** Alto en px (el ancho sigue la proporción 100:236). */
  height?: number;
  title?: string;
  className?: string;
}

/** Contacto con el suelo (CSS, fuera del sprite para que no se mueva con el balanceo). */
export const groundShadow = (wPct = 62): React.CSSProperties => ({
  position: 'absolute', left: `${(100 - wPct) / 2}%`, width: `${wPct}%`, bottom: '0.6%', height: '4.5%',
  borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(30,24,18,.42), rgba(30,24,18,0))', pointerEvents: 'none',
});

/** Persona 3D (sprite PBR prerenderizado). Sin WebGL usa el SVG por capas de `renderCharacterSVG`. */
export const Character = memo(function Character({ traits, id, height = 120, title, className }: Props) {
  const { url, svg } = useSprite(traits, height > 200 ? 'hi' : 'std');
  const html = useMemo(() => (svg ? renderCharacterSVG(traits, { id, title, fit: true }) : ''), [svg, traits, id, title]);
  const box: React.CSSProperties = { height, width: (height * 100) / 236, flex: 'none', position: 'relative' };
  if (svg) return <div className={className} style={box} dangerouslySetInnerHTML={{ __html: html }} />;
  return (
    <div className={className} style={box} role={title ? 'img' : undefined} aria-label={title} data-ft-pending={url ? undefined : ''}>
      <div style={groundShadow()} />
      {url ? (
        <img src={url} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', objectPosition: '50% 100%' }} />
      ) : (
        <div className="ft-ph" style={{ position: 'absolute', left: '30%', right: '30%', top: '18%', bottom: '2%', borderRadius: '40% 40% 12% 12%', background: 'linear-gradient(90deg,rgba(16,32,74,.07),rgba(16,32,74,.14),rgba(16,32,74,.07))', backgroundSize: '200% 100%', animation: 'ft-ph 1.1s linear infinite' }} />
      )}
      <style>{'@keyframes ft-ph{to{background-position:-200% 0}}@media (prefers-reduced-motion: reduce){.ft-ph{animation:none!important}}'}</style>
    </div>
  );
});
