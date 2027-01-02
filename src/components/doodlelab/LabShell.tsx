/* Frame of every game of the Doodle Lab: the sky canvas behind, the page in the middle, and the layer
   for transitions and confetti on top. It also sets the document title and honours reduced motion. */
import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode, type SyntheticEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { cn } from '@/lib/cn';
import './theme.css';
import { Cosmos, type SkyMode } from './fx/cosmos';
import { mountOverlay, overlayBusy, wipe } from './fx/overlay';
import { useCalm } from './hooks';
import { MASCOT_CSS } from './Mascot';
import { SkyCtx, useSky } from './sky';

export const Sky = ({ m, children }: { m: SkyMode; children: ReactNode }) => { useSky(m); return children; };

export function LabShell({ title, sky, className, onTap, children }: { title: string; sky: SkyMode; className?: string; /** First taps, in the events that let phones and browsers turn the sound on. */ onTap?: (e: SyntheticEvent) => void; children: ReactNode }) {
  const calm = useCalm();
  const root = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const cosmos = useRef<Cosmos | null>(null), mode = useRef<SkyMode>(sky);
  const setSky = useCallback((m: SkyMode) => { mode.current = m; cosmos.current?.setMode(m); if (root.current) root.current.dataset.sky = m; }, []);
  useEffect(() => {
    requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready')));
    const prev = document.title;
    document.title = `${title} · ECYR English`;
    return () => { document.title = prev; };
  }, [title]);
  useEffect(() => {
    const c = new Cosmos(cv.current!, calm);
    c.setMode(mode.current);
    cosmos.current = c;
    if (import.meta.env.DEV) (window as unknown as { __ddfx: unknown }).__ddfx = { cosmos: c, overlayBusy };
    return () => { c.dispose(); cosmos.current = null; };
  }, [calm]);
  useLayoutEffect(() => mountOverlay(root.current!, calm), [calm]);
  const path = useLocation().pathname, was = useRef(path);
  useLayoutEffect(() => { if (was.current !== path) { was.current = path; wipe('iris', 640); } }, [path]);
  return (
    <MotionConfig reducedMotion={calm ? 'always' : 'never'}>
      <SkyCtx.Provider value={setSky}>
        <div ref={root} className={cn('dd-root', calm && 'dd-calm', className)} onPointerDown={onTap} onTouchEnd={onTap} onClick={onTap}>
          <style>{MASCOT_CSS}</style>
          <canvas key={String(calm)} ref={cv} className="dd-bg" aria-hidden />
          {children}
          <div className="dd-grain" aria-hidden />
        </div>
      </SkyCtx.Provider>
    </MotionConfig>
  );
}
