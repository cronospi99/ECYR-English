/* Piezas reutilizables de las escenas de preposiciones (viewBox 160×120). */
import type { ReactNode } from 'react';

/** Una escena recibe `play`: true si debe animarse. */
export type Scene = (play: boolean) => ReactNode;
export type Pt = [number, number];

const mix = (p: number) => `color-mix(in srgb, var(--label) ${p}%, var(--card))`;

/** Contorno de los objetos de referencia (≥ 3:1 en tarjeta clara y oscura). */
export const LINE = mix(62);
/** Caras de los objetos: opacas para que oculten bien al personaje. */
export const FACE = mix(9);
export const SIDE = mix(20);
export const DEEP = mix(36);
/** Color de la parte clave y de las flechas. */
export const KEY = 'var(--blue)';
export const SOFT = 'color-mix(in srgb, var(--blue) 22%, var(--card))';

/** El gatito. (x, y) es el punto donde apoya; mide unos 33 × s de alto. */
export function Cat({ x, y, s = 1, flip = false, tilt = 0, grey = false }: { x: number; y: number; s?: number; flip?: boolean; tilt?: number; grey?: boolean }) {
  const fur = grey ? DEEP : 'var(--orange)';
  const ink = grey ? LINE : 'var(--orange-ink)';
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${flip ? -s : s} ${s})`}>
      <path d="M7 -4 C19 -2 20 -12 15 -18" fill="none" stroke={ink} strokeWidth={6} />
      <path d="M7 -4 C19 -2 20 -12 15 -18" fill="none" stroke={fur} strokeWidth={3} />
      <g fill={fur} stroke={ink} strokeWidth={1.6}>
        <ellipse cx={0} cy={-8} rx={10} ry={8} />
        <path d="M-9 -23 L-9 -33 L-1 -28 L1 -28 L9 -33 L9 -23 Z" />
        <circle cx={0} cy={-20} r={9.5} />
      </g>
      <g fill="#fff">
        <circle cx={-3.6} cy={-21} r={2.7} />
        <circle cx={3.6} cy={-21} r={2.7} />
      </g>
      <g fill="#1c1c1e">
        <circle cx={-3.3} cy={-20.7} r={1.5} />
        <circle cx={3.3} cy={-20.7} r={1.5} />
        <path d="M-1.6 -17.4 h3.2 L0 -15.6 Z" />
      </g>
      <path d="M-4 -1 v-3 M4 -1 v-3" stroke={ink} strokeWidth={1.6} />
    </g>
  );
}

export function Floor({ y = 102, x1 = 8, x2 = 152 }: { y?: number; x1?: number; x2?: number }) {
  return <path d={`M${x1} ${y} H${x2}`} stroke={LINE} strokeWidth={2} fill="none" />;
}

/** Caja cerrada; (x, y) esquina superior izquierda de la cara frontal. */
export function Crate({ x, y, w, h, d = 8, top = SIDE }: { x: number; y: number; w: number; h: number; d?: number; top?: string }) {
  return (
    <g stroke={LINE} strokeWidth={2}>
      <path d={`M${x} ${y} l${d} ${-d} h${w} l${-d} ${d} Z`} fill={top} />
      <path d={`M${x + w} ${y} l${d} ${-d} v${h} l${-d} ${d} Z`} fill={DEEP} />
      <rect x={x} y={y} width={w} height={h} fill={FACE} />
    </g>
  );
}

/** Interior de una caja abierta: se dibuja ANTES del personaje. */
export function BoxBack({ x, y, w }: { x: number; y: number; w: number }) {
  return <path d={`M${x} ${y} l7 -11 h${w - 14} l7 11 Z`} fill={DEEP} stroke={LINE} strokeWidth={2} />;
}

/** Pared delantera de la caja abierta: se dibuja DESPUÉS del personaje. */
export function BoxFront({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={2} fill={SIDE} stroke={LINE} strokeWidth={2} />
      <path d={`M${x} ${y} h${w}`} stroke={KEY} strokeWidth={3.5} />
    </g>
  );
}

/** Mesa; `y` es la superficie del tablero. */
export function Table({ x, y, w, floor = 102 }: { x: number; y: number; w: number; floor?: number }) {
  return (
    <g fill={SIDE} stroke={LINE} strokeWidth={2}>
      <rect x={x + 5} y={y + 5} width={6} height={floor - y - 5} />
      <rect x={x + w - 11} y={y + 5} width={6} height={floor - y - 5} />
      <rect x={x} y={y} width={w} height={7} rx={2} />
    </g>
  );
}

/** Casita con puerta; (x, y) centro de su base. */
export function House({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={LINE} strokeWidth={2}>
      <rect x={-19} y={-30} width={38} height={30} fill={FACE} />
      <path d="M-24 -28 L0 -50 L24 -28 Z" fill={SIDE} />
      <rect x={-6} y={-18} width={12} height={18} fill={DEEP} />
    </g>
  );
}

export function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={LINE} strokeWidth={2}>
      <rect x={-4} y={-20} width={8} height={20} fill={DEEP} />
      <circle cx={0} cy={-32} r={17} fill={SIDE} />
    </g>
  );
}

/** Banderín de destino u origen. */
export function Flag({ x, y, h = 30, color = KEY }: { x: number; y: number; h?: number; color?: string }) {
  return (
    <g>
      <path d={`M${x} ${y} v${-h}`} stroke={LINE} strokeWidth={2.5} />
      <path d={`M${x} ${y - h} l15 5 l-15 6 Z`} fill={color} />
    </g>
  );
}

/** Zona o punto del suelo resaltado. */
export function Spot({ x, y, rx = 16, ry = 5 }: { x: number; y: number; rx?: number; ry?: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={SOFT} stroke={KEY} strokeWidth={2} />;
}

/** Punta de flecha en (x, y); `a` en grados (0 = derecha, 90 = abajo). */
export function Head({ x, y, a }: { x: number; y: number; a: number }) {
  return <path d="M3 0 L-7 -5.5 L-7 5.5 Z" transform={`translate(${x} ${y}) rotate(${a})`} fill={KEY} />;
}

/** Flecha discontinua de movimiento. */
export function Arrow({ d, tip, a }: { d: string; tip: Pt; a: number }) {
  return (
    <g>
      <path d={d} fill="none" stroke={KEY} strokeWidth={2.5} strokeDasharray="5 5" />
      <Head x={tip[0]} y={tip[1]} a={a} />
    </g>
  );
}

/** Cota de distancia con dos puntas. */
export function Measure({ from, to }: { from: Pt; to: Pt }) {
  const a = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
  return (
    <g>
      <path d={`M${from[0]} ${from[1]} L${to[0]} ${to[1]}`} stroke={KEY} strokeWidth={2} strokeDasharray="4 3" />
      <Head x={from[0]} y={from[1]} a={a + 180} />
      <Head x={to[0]} y={to[1]} a={a} />
    </g>
  );
}

/**
 * Lleva al gatito por `path` (coordenadas de su centro). Parado se queda en `at`,
 * que es la posición que explica la preposición.
 */
export function Mover({ play, path, at, s = 0.75, flip = false, dur = 3 }: { play: boolean; path: string; at: Pt; s?: number; flip?: boolean; dur?: number }) {
  const cat = <Cat x={0} y={16 * s} s={s} flip={flip} />;
  if (!play) return <g transform={`translate(${at[0]} ${at[1]})`}>{cat}</g>;
  return (
    <g>
      <animateMotion path={path} dur={`${dur}s`} repeatCount="indefinite" calcMode="linear" keyPoints="0;1;1" keyTimes="0;0.8;1" />
      <animate attributeName="opacity" dur={`${dur}s`} repeatCount="indefinite" values="0;1;1;0" keyTimes="0;0.1;0.9;1" />
      {cat}
    </g>
  );
}
