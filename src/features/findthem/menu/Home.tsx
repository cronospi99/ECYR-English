/** Inicio de Find Them!: la portada, los tres puestos (juegos), la noria (lugares o estaciones) y Jugar. */
import { useRef, useState, type CSSProperties } from 'react';
import { CircleHelp, BookOpen, Play as PlayIcon } from 'lucide-react';
import { ToyButton, TopBar, TuneButton, toyFx } from '@/components/game/toy';
import { AppIcon } from '@/components/icons';
import { t } from '@/lib/gameLang';
import { LOOK_WORDS, MAP_INFO, MAP_ORDER, PER_MAP, type MapId } from '../realistic/places';
import { WearWords } from '../wear/WearWords';
import { SEASONS, SEASON_META, seasonItems, type Season } from '../wear/wearData';
import { Booths, type Game } from './Booths';
import { Sheet } from './Sheet';
import { Wheel, type Cabin } from './Wheel';

const n = (i: number) => ({ '--n': i }) as CSSProperties;
const SEASON_COLOR: Record<Season | 'all', string> = { winter: '#2b55b0', spring: '#c8438a', summer: '#e0703a', autumn: '#8a4b1f', all: '#1f7a3d' };

export function Home({ game, onGame, place, onPlace, season, onSeason, onStart, onQuit, frozen, can3D }: {
  game: Game; onGame: (g: Game) => void; place: MapId; onPlace: (m: MapId) => void; season: Season | 'all'; onSeason: (s: Season | 'all') => void;
  /** recibe dónde está la ventana de la cabina elegida, para que la partida se abra desde ahí */ onStart: (from?: DOMRect) => void; onQuit: () => void;
  /** solo de fondo mientras el jugador se sube */ frozen?: boolean; can3D: boolean;
}) {
  const root = useRef<HTMLElement>(null);
  const [sheet, setSheet] = useState<'how' | 'words' | null>(null);
  const wear = game === 'wear';
  const start = () => { if (can3D) onStart(root.current?.querySelector('.fc[aria-checked="true"] .fc-win')?.getBoundingClientRect()); };
  const cabins: Cabin[] = wear
    ? [...SEASONS, 'all' as const].map((s) => ({ id: s, name: s === 'all' ? t('All', 'Todas') : t(SEASON_META[s].en, SEASON_META[s].es), color: SEASON_COLOR[s], testId: `wt-main-season-${s}` }))
    : MAP_ORDER.map((id) => ({ id, name: t(...MAP_INFO[id].name), color: MAP_INFO[id].color, testId: `rb-map-${id}` }));
  const here = wear ? (season === 'all' ? t('All seasons', 'Todas las estaciones') : t(SEASON_META[season].en, SEASON_META[season].es)) : t(MAP_INFO[place].en, MAP_INFO[place].es);
  const list = wear ? [...new Map((season === 'all' ? SEASONS : [season]).flatMap((s) => seasonItems(s).filter((_, i) => season !== 'all' || i % 5 === 0).slice(0, 7)).map((it) => [it.key, it.en])).values()].join(' · ') : game === 'look' ? LOOK_WORDS : MAP_INFO[place].words;
  const line = t('Describe people and find them in the crowd.', 'Describe personas y encuéntralas entre la multitud.');
  return (
    <div className={frozen ? 'fm-all frozen' : 'fm-all'} inert={frozen} data-testid="ft-menu">
      <TopBar onQuit={onQuit} quitTestId="ft-menu-quit" quitLabel={t('Back to Games', 'Volver a Juegos')} center={<p className="ty-sign fm-line">{line}</p>}
        right={<><span className="fm-help">{/* en celular y tableta, el letrero de abajo se vuelve estos botones */}
          {wear && <button type="button" className="ty-round" aria-label={t('Words', 'Palabras')} data-testid="wt-words-top" onClick={() => setSheet('words')}><span><BookOpen size={23} strokeWidth={2.75} aria-hidden /></span></button>}
          <button type="button" className="ty-round" aria-label={t('How to play', 'Cómo se juega')} data-testid="ft-how-top" onClick={() => setSheet('how')}><span><CircleHelp size={25} strokeWidth={2.75} aria-hidden /></span></button>
        </span><TuneButton /></>} />
      <h1 className="ty-sr">Find Them!</h1>
      <main ref={root} className="fm">
        <button type="button" data-testid="ft-main" aria-label={t('Play', 'Jugar')} onClick={start} disabled={!can3D} className="fm-cover ty-in" style={n(0)}>
          <span><img src="/covers/find-them.webp?v=2" width={960} height={600} alt="" draggable={false} decoding="async" /><span className="fm-go"><PlayIcon size={34} fill="currentColor" strokeWidth={2.75} aria-hidden /></span></span>
        </button>
        <section className="fm-booths ty-in" style={n(1)}><Booths value={game} onChange={(g) => { toyFx('tap'); onGame(g); }} /></section>
        <section className="fm-wheel ty-in" style={n(2)}>
          <Wheel key={wear ? 'seasons' : 'places'} cabins={cabins} value={wear ? season : place} onChange={(id) => { toyFx('step'); if (wear) onSeason(id as Season | 'all'); else onPlace(id as MapId); }} label={wear ? t('Season', 'Estación') : t('Place', 'Lugar')} testId={wear ? 'wt-seasons' : 'rb-maps'} />
        </section>
        <section className="fm-info ty-in" style={n(3)}>
          <p data-testid="ft-words"><b>{t('You will hear:', 'Vas a oír:')}</b> {list}</p>
          <div>
            <ToyButton size="sm" testId="ft-how" onClick={() => setSheet('how')} icon={<AppIcon name="bulb" size={22} />}>{t('How to play', 'Cómo se juega')}</ToyButton>
            {wear && <ToyButton size="sm" testId="wt-words-toggle" onClick={() => setSheet('words')} icon={<AppIcon name="book" size={22} />}>{t('Words', 'Palabras')}</ToyButton>}
          </div>
        </section>
        <div className="fm-play ty-in" style={n(4)}>
          {can3D
            ? <ToyButton tone="sun" size="xl" className="fm-tick" testId={wear ? 'wt-main-start' : 'rb-start'} onClick={start}>{wear ? t(`Dress them · ${here}`, `Vestir · ${here}`) : t(`Play · ${here}`, `Jugar · ${here}`)}</ToyButton>
            : <p className="fm-off" data-testid="ft-no3d">{t('This device cannot show 3D scenes. Try another browser or device.', 'Este dispositivo no puede mostrar escenas 3D. Prueba con otro navegador o dispositivo.')}</p>}
        </div>
      </main>
      {sheet === 'how' && (
        <Sheet title={t('How to play', 'Cómo se juega')} testId="ft-how-sheet" onClose={() => setSheet(null)}>
          {wear ? (
            <ol className="fs-steps">
              <li>{t('Listen to the sentence and tap the right clothes. The person puts them on.', 'Escucha la frase y toca la prenda correcta. La persona se la pone.')}</li>
              <li>{t('You have 3 tries for each piece. The sooner you get it, the more points you win.', 'Tienes 3 intentos por prenda. Cuanto antes aciertes, más puntos ganas.')}</li>
              <li>{t('Drag the person to look from any side.', 'Arrastra a la persona para verla desde cualquier lado.')}</li>
            </ol>
          ) : (
            <ol className="fs-steps">
              <li>{t('Listen, look carefully at the crowd and tap the right person. Drag to move and pinch to zoom.', 'Escucha, mira con cuidado a la multitud y toca a la persona correcta. Arrastra para moverte y pellizca para acercar.')}</li>
              <li>{t('To look from any side, tap "Drag: move" so it says "Drag: turn", then drag in any direction: left and right turn around, up and down tilt the view. You can also twist two fingers, or right-click and drag on a computer.', 'Para mirar desde cualquier lado, toca "Arrastrar: mover" para que diga "Arrastrar: girar" y arrastra en cualquier dirección: a los lados das la vuelta y hacia arriba o abajo inclinas la vista. También puedes girar dos dedos, o en computador arrastrar con clic derecho.')}</li>
              <li>{t(`${MAP_ORDER.length} places · ${PER_MAP} questions in each place. After two misses, "Show me" takes you to the person.`, `${MAP_ORDER.length} lugares · ${PER_MAP} preguntas en cada lugar. Después de dos fallos, "Muéstrame" te lleva hasta la persona.`)}</li>
            </ol>
          )}
          <p className="fs-hear"><b>{t('You will hear:', 'Vas a oír:')}</b> {list}</p>
          <p className="fs-note">{t('3D people: Microsoft Rocketbox (MIT licence).', 'Personas 3D: Microsoft Rocketbox (licencia MIT).')}</p>
        </Sheet>
      )}
      {sheet === 'words' && <Sheet title={t('Words you will hear', 'Palabras que vas a oír')} testId="wt-words" onClose={() => setSheet(null)}><WearWords season={season} /></Sheet>}
    </div>
  );
}
