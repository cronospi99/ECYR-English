/** Inicio de Where Is It?: portada, modo (llaveros), nivel (cubos), casa de muñecas (rondas), calidad gráfica y Jugar. */
import { useRef, type CSSProperties } from 'react';
import { Play as PlayIcon } from 'lucide-react';
import { ChoiceGroup, ToyButton, TopBar, TuneButton, radioKeys, toyFx } from '@/components/game/toy';
import { AppIcon } from '@/components/icons';
import { t } from '@/lib/gameLang';
import { LEVELS, type Mode } from '../engine';
import type { QualityPref } from '../gfx/quality';
import { Dollhouse } from './Dollhouse';
import { ModeArt } from './RoomArt';
import './menu.css';

const QUALITY = [['auto', 'Auto', 'Auto'], ['low', 'Low', 'Baja'], ['medium', 'Medium', 'Media'], ['high', 'High', 'Alta'], ['ultra', 'Ultra', 'Ultra']] as const;
const n = (i: number) => ({ '--n': i }) as CSSProperties;

export function Menu({ level, onLevel, mode, onMode, rooms, room, onRoom, best, nameOf, quality, onQuality, onStart, onQuit, frozen }: {
  /** solo de fondo mientras se entra al cuarto */ frozen?: boolean;
  level: string; onLevel: (l: string) => void; mode: Mode; onMode: (m: Mode) => void; rooms: readonly string[]; room: string; onRoom: (r: string) => void;
  best: (r: string) => number | undefined; nameOf: (r: string) => string; quality: QualityPref; onQuality: (q: QualityPref) => void;
  /** recibe dónde está el cuarto elegido, para que la partida se abra desde ahí */ onStart: (from?: DOMRect) => void; onQuit: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const start = () => onStart(root.current?.querySelector('.rm[aria-checked="true"] .rm-in')?.getBoundingClientRect());
  const no = rooms.indexOf(room) + 1;
  const modes = [
    { id: 'follow' as const, testId: 'mode-follow', label: t('Follow the instructions', 'Sigue las instrucciones'), desc: t('Read or listen, then drag the object to the right place.', 'Lee o escucha y arrastra el objeto al lugar correcto.'), art: <ModeArt mode="follow" /> },
    { id: 'people' as const, testId: 'mode-people', label: t('Find the people', 'Buscar personas'), desc: t('Find each person in the place, or say where they are.', 'Encuentra a cada persona en el lugar, o di dónde está.'), art: <ModeArt mode="people" /> },
  ];
  const line = t('Prepositions of place: put things where they belong.', 'Preposiciones de lugar: pon cada cosa en su sitio.');
  const qText = quality === 'auto'
    ? t('Auto picks the best quality your device can keep smooth, and adjusts it while you play.', 'Auto elige la mejor calidad que tu equipo mueve con fluidez y la ajusta mientras juegas.')
    : t('Fixed quality. Choose Auto if the game feels slow.', 'Calidad fija. Elige Auto si el juego va lento.');
  return (
    <div className={frozen ? 'wm-all frozen' : 'wm-all'} inert={frozen}>
      <TopBar onQuit={onQuit} quitTestId="wii-menu-quit" quitLabel={t('Back to Games', 'Volver a Juegos')} center={<p className="ty-sign wm-sign">{line}</p>} right={<TuneButton />} />
      <h1 className="ty-sr">Where Is It?</h1>
      <main ref={root} className="wm" data-testid="wii-menu">
        <button type="button" data-testid="wii-start-cover" aria-label={t('Play', 'Jugar')} onClick={start} className="wm-cover ty-in" style={n(0)}>
          <span data-testid="wii-cover"><img src="/covers/where-is-it.webp?v=2" width={960} height={600} alt="" draggable={false} decoding="async" /><span className="wm-go"><PlayIcon size={34} fill="currentColor" strokeWidth={2.75} aria-hidden /></span></span>
        </button>
        <section className="wm-level ty-in" style={n(1)}>
          <h2 className="ty-h">{t('Level', 'Nivel')}</h2>
          <ChoiceGroup variant="block" label={t('Level', 'Nivel')} value={level} onChange={(l) => { toyFx('tap'); onLevel(l); }} options={LEVELS.map((l) => ({ id: l as string, label: l, testId: `lvl-${l}` }))} />
        </section>
        <section className="wm-modes ty-in" style={n(2)}>
          <ChoiceGroup variant="tag" label={t('Game mode', 'Modo de juego')} value={mode} onChange={(m) => { toyFx('tap'); onMode(m); }} options={modes} />
        </section>
        <p className="wm-mode-d ty-in" style={n(2)} aria-hidden>{modes.find((m) => m.id === mode)?.desc}</p>
        <section className="wm-house ty-in" style={n(3)}>
          <Dollhouse key={rooms.length} rooms={rooms} value={room} onChange={(r) => { toyFx('step'); onRoom(r); }} best={best} nameOf={nameOf} label={t('Room', 'Habitación')} />
        </section>
        <section className="wm-rug ty-in" style={n(4)}>
          <p className="wm-sub">{line}</p>
          <p>{mode === 'people' ? t('One place per round: 10 questions about the people there. Pass with 7 or more. (No bathroom or bedroom here: they are private!)', 'Un lugar por ronda: 10 preguntas sobre las personas que hay ahí. Pasas con 7 o más. (Aquí no hay baño ni dormitorio: ¡son privados!)') : t('One room per round: place its 10 objects. Pass with 7 or more to unlock the path.', 'Una habitación por ronda: ubica sus 10 objetos. Con 7 o más pasas a la siguiente.')}</p>
          <div data-testid="wii-quality">
            <div className="wm-q">
              <AppIcon name="gear" size={26} />
              <div className="wm-seg" role="radiogroup" aria-label={t('Graphics quality', 'Calidad gráfica')} aria-describedby="wm-qn" title={qText} onKeyDown={radioKeys}>
                {QUALITY.map(([q, en, es]) => <button key={q} type="button" role="radio" data-testid={`wii-q-${q}`} aria-checked={quality === q} onClick={() => onQuality(q)}>{t(en, es)}</button>)}
              </div>
            </div>
            <p id="wm-qn" className="wm-qn">{t('Graphics quality', 'Calidad gráfica')}: {qText}</p>
          </div>
        </section>
        <div className="wm-play ty-in" style={n(5)}>
          <ToyButton tone="sun" size="xl" studs testId="wii-start" onClick={start}>{t(`Play round ${no} · ${nameOf(room)}`, `Jugar ronda ${no} · ${nameOf(room)}`)}</ToyButton>
        </div>
      </main>
    </div>
  );
}
