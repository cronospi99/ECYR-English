import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Maximize, Minimize } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Escenario de juego inmersivo: ocupa toda la pantalla (por encima de las barras de la app), bloquea el
 * scroll de la página y, donde el navegador lo permite, activa la pantalla completa real del dispositivo.
 * Los menús, marcadores y botones del juego van DENTRO de este escenario, flotando sobre la escena.
 *
 * - Se monta en un portal sobre <body>, así ningún contenedor con transform de la app lo recorta.
 * - La pantalla completa se pide en el mismo toque que abre el juego (enterFullscreen en el botón
 *   Jugar); si el navegador no la permite (iPhone), el escenario igual cubre todo con 100dvh.
 * - Al salir del juego se cierra la pantalla completa solo si la abrió el juego.
 */

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

let ownFullscreen = false;
let asking = false; // una petición a la vez: la segunda se rechaza y borraba que la abrió el juego
let leave = false; // se salió del juego antes de que la petición terminara: al llegar se cierra

export function fullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as FsEl;
  return !!(el.requestFullscreen || el.webkitRequestFullscreen);
}
export function isFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const d = document as FsDoc;
  return !!(d.fullscreenElement || d.webkitFullscreenElement);
}

/** Pide la pantalla completa del documento. Llamar dentro de un toque o clic del usuario. */
export function enterFullscreen(): void {
  leave = false;
  if (asking || !fullscreenSupported() || isFullscreen()) return;
  const el = document.documentElement as FsEl;
  try {
    const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen?.();
    ownFullscreen = true;
    if (p && typeof (p as Promise<void>).then === 'function') {
      asking = true;
      (p as Promise<void>).then(() => { asking = false; if (leave) { leave = false; exitFullscreen(); } }, () => { asking = false; leave = false; ownFullscreen = false; });
    }
  } catch { asking = false; ownFullscreen = false; }
}
export function exitFullscreen(): void {
  if (!isFullscreen()) return;
  const d = document as FsDoc;
  try {
    const p = d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.();
    if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => {});
  } catch { /* nada que cerrar */ }
  ownFullscreen = false;
}

export function useFullscreenState(): boolean {
  const [full, setFull] = useState(isFullscreen);
  useEffect(() => {
    const on = () => setFull(isFullscreen());
    document.addEventListener('fullscreenchange', on);
    document.addEventListener('webkitfullscreenchange', on);
    return () => { document.removeEventListener('fullscreenchange', on); document.removeEventListener('webkitfullscreenchange', on); };
  }, []);
  return full;
}

/** Bloquea el scroll del documento mientras el juego está abierto. */
export function useScrollLock(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const html = document.documentElement;
    const prev = { o: html.style.overflow, b: document.body.style.overflow };
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    html.classList.add('game-open');
    return () => {
      html.style.overflow = prev.o;
      document.body.style.overflow = prev.b;
      html.classList.remove('game-open');
    };
  }, [on]);
}

/** Pide la pantalla completa al abrir el juego y la cierra al salir (solo si la abrió el juego). */
export function useGameFullscreen(on = true) {
  useEffect(() => {
    if (!on) return;
    // si el toque que abrió el juego no alcanzó a pedirla, se intenta otra vez (sigue dentro de la activación)
    enterFullscreen();
    return () => { if (asking) leave = true; else if (ownFullscreen) exitFullscreen(); };
  }, [on]);
}

export function GameStage({ children, className, style, testId = 'game-stage', portal = true }: {
  children: ReactNode; className?: string; style?: CSSProperties; testId?: string; portal?: boolean;
}) {
  useScrollLock(true);
  useGameFullscreen();
  const node = (
    <div
      data-testid={testId}
      className={cn('game-stage fixed inset-0 z-[60] overflow-hidden overscroll-none text-white', className)}
      style={{ height: '100dvh', ...style }}
    >
      {children}
    </div>
  );
  return portal && typeof document !== 'undefined' ? createPortal(node, document.body) : node;
}

/** Botón para entrar o salir de la pantalla completa; no aparece donde el navegador no la permite. */
export function FullscreenButton({ className, dark = true, bare = false, size = 18 }: { className?: string; dark?: boolean; bare?: boolean; size?: number }) {
  const full = useFullscreenState();
  if (!fullscreenSupported()) return null;
  return (
    <button
      type="button"
      data-testid="game-fullscreen"
      aria-label={full ? 'Salir de pantalla completa' : 'Pantalla completa'}
      aria-pressed={full}
      onClick={() => (full ? exitFullscreen() : enterFullscreen())}
      className={bare ? className : cn(
        'grid h-10 w-10 shrink-0 place-items-center rounded-full backdrop-blur-md transition active:scale-95',
        dark ? 'bg-black/35 text-white ring-1 ring-white/25 hover:bg-black/50' : 'bg-white/85 text-[#10204a] ring-1 ring-black/10',
        className,
      )}
    >
      {full ? <Minimize size={size} aria-hidden /> : <Maximize size={size} aria-hidden />}
    </button>
  );
}

/** Píldora de vidrio para los marcadores y botones que flotan sobre la escena. */
export const glass = 'bg-[#0b1736]/60 text-white ring-1 ring-white/15 backdrop-blur-md shadow-[0_6px_24px_rgb(0_0_0/0.28)]';
