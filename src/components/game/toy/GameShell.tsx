import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { FullscreenButton, useGameFullscreen, useScrollLock } from '@/components/game/GameStage';
import { GameLangToggle } from '@/components/GameLangToggle';
import { RewardToast } from '@/components/layout/RewardToast';
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { askDisplayFont } from './font';
import './toy.css';

export type ToyTheme = 'home' | 'fair';

/** Decorado del tema: también sirve de fondo a LoadingScreen. */
export function ToyBackdrop({ theme }: { theme: ToyTheme }) {
  return (
    <div className="ty-bg" aria-hidden>
      {theme === 'home' ? (
        <><div className="ty-wall" /><div className="ty-ray" style={{ left: '8%' }} /><div className="ty-ray" style={{ left: '27%', width: '7vw' }} /><div className="ty-floor" /><div className="ty-skirt" /></>
      ) : (
        <><div className="ty-sky" /><div className="ty-cloud" style={{ left: '12%', top: '18%' }} /><div className="ty-cloud" style={{ right: '16%', top: '30%', scale: '.7' }} /><div className="ty-hill" /><div className="ty-cobble" /><div className="ty-bunt" /><div className="ty-awn" /></>
      )}
    </div>
  );
}

/**
 * Raíz de un juego a pantalla completa, para rutas fuera de AppShell. Se monta una sola vez y contiene menú y partida:
 * así el paso de uno a otra no cierra la pantalla completa. `playing` la pide al empezar (además del
 * enterFullscreen() del toque en Jugar) y se cierra solo al salir del juego. Hace también lo que AppShell daba a estas
 * páginas: el aviso app:ready, el título del documento y el "+XP".
 */
export function GameShell({ theme, title, playing = false, bare = false, testId, className, children }: {
  theme: ToyTheme; title: string; playing?: boolean; /** sin decorado (la partida pinta el suyo) */ bare?: boolean; testId?: string; className?: string; children: ReactNode;
}) {
  const [started, setStarted] = useState(false);
  if (playing && !started) setStarted(true);
  useGameFullscreen(started);
  useScrollLock(true);
  askDisplayFont();
  useEffect(() => { requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready'))); }, []);
  useEffect(() => {
    const prev = document.title;
    document.title = `${title} · ECYR English`;
    return () => { document.title = prev; };
  }, [title]);
  return createPortal(
    <div data-testid={testId} className={cn('ty', `ty-${theme}`, className)}>
      {!bare && <ToyBackdrop theme={theme} />}
      {children}
      <RewardToast bare />
    </div>,
    document.body,
  );
}

/** Salir, centro libre, `right` (marcador), idioma y pantalla completa. */
export function TopBar({ onQuit, quitTestId, quitLabel, center, right }: { onQuit: () => void; quitTestId?: string; quitLabel?: string; center?: ReactNode; right?: ReactNode }) {
  return (
    <div className="ty-top">
      <button type="button" data-testid={quitTestId} aria-label={quitLabel ?? t('Leave the game', 'Salir del juego')} title={quitLabel ?? t('Leave the game', 'Salir del juego')} onClick={onQuit} className="ty-round"><span><X size={26} strokeWidth={3.2} aria-hidden /></span></button>
      <div className="ty-top-mid">{center}</div>
      {right}
      <GameLangToggle dark={false} className="ty-lang" />
      <FullscreenButton bare className="ty-round" size={24} />
    </div>
  );
}
