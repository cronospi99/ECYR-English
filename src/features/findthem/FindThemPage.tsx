/**
 * Find Them! a pantalla completa: el inicio (la feria) y sus tres juegos. Gente realista por lo que hace ("What are they
 * doing?"), gente realista por cómo es ("What do they look like?") y Wear Them!, vestir a una persona para cada estación.
 * Nada de three.js en esta página: cada juego lo descarga al empezar. GameShell se monta una sola vez y abraza menú y
 * partida, así el paso de uno a otra no cierra la pantalla completa.
 */
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { GameShell, LoadingScreen, TopBar, toyFx, useTune } from '@/components/game/toy';
import { enterFullscreen } from '@/components/game/GameStage';
import { retryImport } from '@/lib/chunks';
import { t, useGameLang } from '@/lib/gameLang';
import { can3D } from './device';
import { Boarding } from './menu/Boarding';
import type { Game } from './menu/Booths';
import { Home } from './menu/Home';
import { MAP_ORDER, type MapId } from './realistic/places';
import { usePlayEntry } from './usePlayEntry';
import { SEASONS, type Season } from './wear/wearData';
import './menu/fair.css';

const People = lazy(retryImport(() => import('./realistic/Play')));
const WearThem = lazy(retryImport(() => import('./wear/WearThem')));

/** `direct`: la ruta /realistic, donde `?map=` empieza la partida sin pasar por el inicio. */
export default function FindThemPage({ direct = false }: { direct?: boolean }) {
  useGameLang();
  const nav = useNavigate();
  const { search } = useLocation();
  const { playing, open, close } = usePlayEntry();
  const q = new URLSearchParams(search);
  const askedMap = MAP_ORDER.find((m) => m === q.get('map'));
  const askedSeason = q.get('season');
  // la dirección guarda el juego elegido: se puede compartir o volver a él
  const mode = q.get('mode');
  const game: Game = mode === 'look' ? 'look' : mode === 'wear' || (askedSeason && !mode && !direct) ? 'wear' : 'do';
  useTune(game === 'wear' ? 'catwalk' : 'fair');
  const [place, setPlace] = useState<MapId | undefined>(askedMap);
  const [season, setSeason] = useState<Season | 'all'>(() => (askedSeason === 'all' || (SEASONS as readonly string[]).includes(askedSeason ?? '') ? (askedSeason as Season | 'all') : 'winter'));
  const here = place ?? (game === 'look' ? 'livingRoom' : MAP_ORDER[0]!);
  const [ok3D] = useState(can3D);
  const setGame = (g: Game) => {
    const next = new URLSearchParams(search);
    if (g === 'do') next.delete('mode'); else next.set('mode', g);
    next.delete('season');
    nav({ search: next.toString() }, { replace: true });
  };

  // subirse a la cabina: su ventana crece sobre el inicio y, cuando ya llena la pantalla, aparece la partida
  const [ride, setRide] = useState<{ id: string; from?: DOMRect; inside: boolean } | null>(null);
  useEffect(() => { if (!playing) setRide(null); }, [playing]);
  const start = (from?: DOMRect) => { enterFullscreen(); toyFx('go'); setRide({ id: game === 'wear' ? season : here, from, inside: false }); open(); };

  const auto = useRef(direct && !!askedMap && game !== 'wear' && ok3D);
  useEffect(() => { if (auto.current) { auto.current = false; open(); } }, [open]);

  const aboard = playing && ride && !ride.inside;
  return (
    <GameShell theme="fair" title="Find Them!" playing={playing} testId="ft-shell">
      {(!playing || aboard) && (
        <Home game={game} onGame={setGame} place={here} onPlace={setPlace} season={season} onSeason={setSeason} onStart={start} onQuit={() => nav('/games')} frozen={playing} can3D={ok3D} />
      )}
      {playing && (
        <div className={aboard ? 'fm-stage wait' : 'fm-stage'} data-testid="ft-stage">
          <Suspense fallback={<><LoadingScreen theme="fair" label={t('Opening the fair…', 'Abriendo la feria…')} /><TopBar onQuit={close} /></>}>
            {game === 'wear' ? <WearThem season={season} onExit={close} /> : <People first={here} mode={game} onExit={close} />}
          </Suspense>
        </div>
      )}
      {playing && ride && <Boarding id={ride.id} from={ride.from} onIn={() => setRide((r) => r && { ...r, inside: true })} onGone={() => setRide(null)} />}
    </GameShell>
  );
}
