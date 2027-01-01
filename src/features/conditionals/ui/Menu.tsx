/* Title and level screens over the bronze door. Choosing a level opens it. */
import { useEffect, useRef, useState } from 'react';
import { t, tx, type Tx } from '@/lib/gameLang';
import { feedback } from '../feedback';
import { MAPS, type MapId } from '../maps';
import type { DifficultyId } from '../rules';
import * as S from '../session';
import { MODES, type ModeId } from '../modes';
import TutorialButton from '../tutorial/Button';
import type { DoorPlan } from '../audio';
import type { Quality } from '../view';
import Door from './Door';
import { Emblem, Star } from './Art';
import { Btn, LangSwitch } from './bits';
import { Icon, Lock, ModeMark, Rig } from './Deco';
import type { Screen } from './flow';
import { lastTarget } from './progress';
import { read, starsKey, waysKey } from './storage';

/** The only place the provisional name is written. */
export const GAME_TITLE = 'Consequence Engine';
export const GAME_SUBTITLE = 'Every sentence moves the machine';

export const DIFFICULTY: Record<DifficultyId, { name: Tx; cefr: string; text: Tx }> = {
  easy: { name: ['Easy', 'Fácil'], cefr: 'A2', text: ['Zero and first conditionals', 'Zero y first conditional'] },
  medium: { name: ['Medium', 'Medio'], cefr: 'A2–B1', text: ['+ second, unless, provided that', '+ second, unless, provided that'] },
  hard: { name: ['Hard', 'Difícil'], cefr: 'B1–C1', text: ['+ third, mixed, inversions', '+ third, mixed, inversiones'] },
};

const Stars = ({ n }: { n: number }) => (
  <span className="cnd-ministars" role="img" aria-label={`${n}/3 ${t('stars', 'estrellas')}`}>
    {[0, 1, 2].map((i) => <Star key={i} on={i < n} />)}
  </span>
);

interface Props {
  screen: Screen;
  cases: boolean;
  still: boolean;
  paused: boolean;
  quality: Quality;
  /** Opening from the level screen: the short film. */
  quick: boolean;
  doorPlan: (fast: boolean) => DoorPlan;
  /** Straight to the next level to finish. */
  onStart: () => void;
  onMode: (id: ModeId) => void;
  onPlay: () => void;
  onHard: () => void;
  onChoose: (mapId: MapId, d: DifficultyId, variant: number) => void;
  onBack: () => void;
  onSettings: () => void;
  onDoorDone: () => void;
  onExit?: () => void;
}

export default function Menu({ screen, cases, still, paused, quality, quick, doorPlan, onStart, onMode, onPlay, onHard, onChoose, onBack, onSettings, onDoorDone, onExit }: Props) {
  const [picked, setPicked] = useState<DifficultyId>('easy');
  const [hover, setHover] = useState(false);
  // each map has its own levels and stars; opens on the last one played
  const open = MAPS.filter((m) => m.enabled);
  const [map, setMap] = useState<MapId>(() => lastTarget().mapId ?? 'river');
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (screen === 'levels') head.current?.focus({ preventScroll: true });
    if (screen === 'title') document.querySelector<HTMLElement>('[data-testid="play"]')?.focus({ preventScroll: true });
  }, [screen]);
  const total = (d: DifficultyId, of: (variant: number) => number) => Array.from({ length: S.caseCount(d, map) }, (_, v) => of(v)).reduce((a, b) => a + b, 0);
  const found = (d: DifficultyId) => total(d, (v) => read<string[]>(waysKey(d, v, map), []).length);
  const ways = (d: DifficultyId) => total(d, (v) => S.rulesFor(d, v, map).ways().length);
  const stars = (d: DifficultyId, v: number) => read<number>(starsKey(d, v, map), 0);
  // a level with several cases shows their average: three only when all are perfect
  const levelStars = (d: DifficultyId) => Math.floor(total(d, (v) => stars(d, v)) / S.caseCount(d, map));
  return (
    <main className={`cnd-screen cnd-menu-screen ${screen}`}>
      <Door opening={screen === 'opening'} quick={quick} still={still} paused={paused} hover={hover} quality={quality} doorPlan={doorPlan} onOpened={onDoorDone} />
      {(screen === 'title' || (screen === 'opening' && !quick)) && (
        <Rig className="cnd-menu">
        <div className="cnd-panel" inert={screen === 'opening'}>
          <header className="cnd-title">
            <div className="cnd-nameplate">
              <h1 aria-label={GAME_TITLE}>{GAME_TITLE.split(/ (.*)/).filter(Boolean).map((line) => <span key={line} className="cnd-deco cnd-big" aria-hidden>{line}</span>)}</h1>
            </div>
            <p className="cnd-subtitle">{GAME_SUBTITLE}</p>
            <div className="cnd-filament" aria-hidden><i /></div>
          </header>
          <p className="cnd-lead">{t('A drowned city, old machines and people who must get out. The world obeys your sentences: spend as few tides as you can.',
            'Una ciudad hundida, máquinas viejas y gente que tiene que salir. El mundo obedece tus oraciones: gasta las menos mareas que puedas.')}</p>
          <Btn lit className="cnd-wide cnd-play-btn" data-testid="play" onClick={onStart} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}>{t('Play', 'Jugar')}</Btn>
          <div className="cnd-menu-foot">
            <TutorialButton />
            <Btn data-testid="levels-open" onClick={onPlay}><Icon name="banner" />{t('Levels', 'Niveles')}</Btn>
            <Btn data-testid="settings" onClick={onSettings}><Icon name="settings" />{t('Settings', 'Ajustes')}</Btn>
            {onExit && <Btn onClick={onExit}><Icon name="exit" />{t('Exit', 'Salir')}</Btn>}
            <LangSwitch />
          </div>
        </div>
        </Rig>
      )}
      {(screen === 'levels' || (screen === 'opening' && quick)) && (
        <div className="cnd-panel cnd-menu levels" inert={screen === 'opening'}>
          <ul className="cnd-modes" aria-label={t('Game modes', 'Modos de juego')}>
            {MODES.map((mode) => {
              const soon = mode.state === 'soon';
              return (
                <li key={mode.id}>
                  <button type="button" data-mode={mode.id} aria-pressed={mode.id === 'conditions'} aria-disabled={soon || undefined}
                    onClick={() => { if (mode.load) { feedback.emit('select'); onMode(mode.id); } }}
                    title={`${mode.topic} · ${mode.level}`}
                    aria-label={`${tx(mode.title)}: ${mode.topic}, ${mode.level}${soon ? `. ${t('Coming soon', 'Muy pronto')}` : ''}`}>
                    <ModeMark id={mode.id} />
                    <span><b>{tx(mode.title)}</b><small>{soon ? t('Coming soon', 'Muy pronto') : mode.level}</small></span>
                    {soon && <Lock />}
                    <i aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
          <h2 className="cnd-heading" tabIndex={-1} ref={head}>{t('Choose a level', 'Elige un nivel')}</h2>
          {open.length > 1 && (
            <div className="cnd-maps" role="group" aria-label={t('Map', 'Mapa')}>
              {open.map((m, i) => (
                <button key={m.id} type="button" data-map={m.id} aria-pressed={m.id === map} onClick={() => { feedback.emit('select'); setMap(m.id); }}>
                  <small>{t('Map', 'Mapa')} {i + 1}</small>
                  <b>{tx([m.title.en, m.title.es])}</b>
                </button>
              ))}
            </div>
          )}
          <div className="cnd-banners">
            <span className="cnd-rod" aria-hidden />
            {(Object.keys(DIFFICULTY) as DifficultyId[]).map((d) => (
              <button key={d} type="button" className={`cnd-banner${(cases ? d === 'hard' : d === picked) ? ' lit' : ''}`} data-level={d}
                aria-expanded={d === 'hard' ? cases : undefined}
                onFocus={() => setPicked(d)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') { setPicked(d); feedback.emit('hover'); } }}
                onClick={() => { feedback.emit('select'); if (d === 'hard') onHard(); else onChoose(map, d, 0); }}>
                <span className="cnd-rings" aria-hidden><i /><i /></span>
                <span className="cnd-cloth">
                  <span className={`cnd-bulb${found(d) > 0 || (cases ? d === 'hard' : d === picked) ? ' on' : ''}`} aria-hidden />
                  <Emblem level={d} />
                  <b>{tx(DIFFICULTY[d].name)}</b>
                  <em>{DIFFICULTY[d].cefr}</em>
                  <small>{tx(DIFFICULTY[d].text)}</small>
                  <small className="cnd-record">
                    <Stars n={levelStars(d)} />
                    <span>{t('Ways found', 'Formas encontradas')}: {found(d)}/{ways(d)}</span>
                  </small>
                </span>
              </button>
            ))}
          </div>
          {cases && (
            <div className="cnd-cases" role="group" aria-label={t('Case', 'Caso')}>
              {Array.from({ length: S.caseCount('hard', map) }, (_, v) => (
                <Btn key={v} data-case={v} autoFocus={v === 0} onClick={() => onChoose(map, 'hard', v)}>
                  <span>{t('Case', 'Caso')} {v + 1}</span><Stars n={stars('hard', v)} />
                </Btn>
              ))}
            </div>
          )}
          <div className="cnd-menu-foot">
            <Btn data-testid="back" onClick={onBack}><Icon name="back" />{t('Back', 'Volver')}</Btn>
            <Btn data-testid="settings" onClick={onSettings}><Icon name="settings" />{t('Settings', 'Ajustes')}</Btn>
            <LangSwitch />
          </div>
        </div>
      )}
    </main>
  );
}
