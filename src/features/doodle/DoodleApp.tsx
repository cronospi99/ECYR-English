/* Pass the Doodle (route /doodle/*, full screen): write → draw → describe → … then reveal the chains.
   /doodle            home
   /doodle/create     create a room (this device hosts; play too or just show it on the projector)
   /doodle/join       enter a code
   /doodle/play/CODE  play on a phone
   Look: "Doodle Lab", a 1960s space studio (theme.css). Rules and network live in game.ts; screens in
   scenes/, shared pieces in ui/, sky, transitions and sound in fx/. */
import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { useLang } from '@/features/classwars/i18n';
import './theme.css';
import { Cosmos, type SkyMode } from './fx/cosmos';
import { mountOverlay, overlayBusy, wipe } from './fx/overlay';
import { useCalm } from './hooks';
import { MASCOT_CSS } from './Mascot';
import { Create, Join } from './scenes/Forms';
import { Home } from './scenes/Home';
import { PlayRoute } from './scenes/Play';
import { SkyCtx, useSky } from './sky';

const Sky = ({ m, children }: { m: SkyMode; children: ReactNode }) => { useSky(m); return children; };

export default function DoodleApp() {
  useLang();
  const calm = useCalm();
  const root = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const cosmos = useRef<Cosmos | null>(null), mode = useRef<SkyMode>('dawn');
  const setSky = useCallback((m: SkyMode) => { mode.current = m; cosmos.current?.setMode(m); }, []);
  useEffect(() => {
    requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready')));
    const prev = document.title;
    document.title = 'Pass the Doodle · ECYR English';
    return () => { document.title = prev; };
  }, []);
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
        <div ref={root} className={calm ? 'dd-root dd-calm' : 'dd-root'}>
          <style>{MASCOT_CSS}</style>
          <canvas key={String(calm)} ref={cv} className="dd-bg" aria-hidden />
          <Routes>
            <Route index element={<Sky m="dawn"><Home /></Sky>} />
            <Route path="create" element={<Sky m="deep"><Create /></Sky>} />
            <Route path="join" element={<Sky m="deep"><Join /></Sky>} />
            <Route path="join/:code" element={<Sky m="deep"><Join /></Sky>} />
            <Route path="play/:code" element={<PlayRoute />} />
          </Routes>
          <div className="dd-grain" aria-hidden />
        </div>
      </SkyCtx.Provider>
    </MotionConfig>
  );
}
