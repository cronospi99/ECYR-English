/* A short note on computers whose browser has graphics acceleration off: the 3D games look plain or run slowly there, and
   only that switch can bring the effects back. It shows in the 3D games, once per visit, and never blocks the game. */
import { useEffect, useState } from 'react';
import { MonitorCog, X } from 'lucide-react';
import { t, useGameLang } from '@/lib/gameLang';
import { readGraphics } from '@/lib/graphics';

const GAMES_3D = /^\/(run|racers|taxi|defenders|truths|border-hop|games\/(where-is-it|find-them)|play\/(da-world|taxi-rush|jeopardy|english-defenders))(\/|$)/;
const KEY = 'ecyr:gfx-notice';
const seen = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } };
/** Phones have no such switch. `?gfxnotice=1` shows it for a test. */
const asked = () => new URLSearchParams(location.search).get('gfxnotice') === '1';
const computer = () => matchMedia('(pointer: fine)').matches && !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) && !navigator.webdriver;

interface RouterLike { state: { location: { pathname: string } }; subscribe: (f: (s: { location: { pathname: string } }) => void) => () => void }

export function GraphicsNotice({ router }: { router: RouterLike }) {
  useGameLang();
  const [path, setPath] = useState(router.state.location.pathname);
  const [bad, setBad] = useState(false);
  useEffect(() => router.subscribe((s) => setPath(s.location.pathname)), [router]);
  const here = GAMES_3D.test(path);
  useEffect(() => {
    if (!here || bad || seen() || !(asked() || computer())) return;
    const id = setTimeout(() => setBad(asked() || readGraphics() !== 'ok'), 2500); // after the game has its own context
    return () => clearTimeout(id);
  }, [here, bad]);
  if (!here || !bad) return null;
  const close = () => { try { sessionStorage.setItem(KEY, '1'); } catch { /* private mode */ } setBad(false); };
  return (
    <div role="status" data-testid="graphics-notice" className="bg-card text-label shadow-float fixed bottom-4 left-4 z-[2000] flex max-w-[min(420px,calc(100vw-32px))] items-start gap-3 rounded-[18px] p-4 text-[15px] leading-snug">
      <MonitorCog size={24} className="text-ios-blue mt-0.5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t('This browser is not using the graphics card', 'Este navegador no está usando la tarjeta gráfica')}</p>
        <p className="text-label-2 mt-1">{t('3D effects may be missing or slow. In Chrome or Edge open Settings › System, turn on graphics acceleration and restart the browser.', 'Los efectos 3D pueden faltar o ir lentos. En Chrome o Edge abre Configuración › Sistema, enciende la aceleración de gráficos y reinicia el navegador.')}</p>
      </div>
      <button type="button" onClick={close} aria-label={t('Close', 'Cerrar')} className="hover:bg-fill-2 -mt-1 -mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-full"><X size={18} /></button>
    </div>
  );
}
