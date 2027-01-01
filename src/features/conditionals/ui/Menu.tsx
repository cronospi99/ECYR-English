/* Title and level screens over the bronze door. Choosing a level opens it. */
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { t, tx, type Tx } from '@/lib/gameLang';
import { feedback } from '../feedback';
import type { DifficultyId } from '../rules';
import * as S from '../session';
import { MODES } from '../modes';
import { art } from './assets';
import { Emblem, Star } from './Art';
import { Btn, LangSwitch } from './bits';
import { Lock, ModeMark, Rig } from './Deco';
import type { Screen } from './flow';
import { read, starsKey, waysKey } from './storage';

/** The only place the provisional name is written. */
export const GAME_TITLE = 'Consequence Engine';
export const GAME_SUBTITLE = 'Every sentence moves the machine';

export const DIFFICULTY: Record<DifficultyId, { name: Tx; cefr: string; text: Tx }> = {
  easy: { name: ['Easy', 'Fácil'], cefr: 'A2', text: ['Zero and first conditionals', 'Zero y first conditional'] },
  medium: { name: ['Medium', 'Medio'], cefr: 'A2–B1', text: ['+ second, unless, provided that', '+ second, unless, provided that'] },
  hard: { name: ['Hard', 'Difícil'], cefr: 'B1–C1', text: ['+ third, mixed, inversions', '+ third, mixed, inversiones'] },
};

const portrait = '(orientation: portrait)';
const watch = (f: () => void) => { const m = matchMedia(portrait); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
const usePortrait = () => useSyncExternalStore(watch, () => matchMedia(portrait).matches, () => false);

/** A box on the door picture, from pixels of the 1920x1080 original. */
function at(tall: boolean, x: number, y: number, w: number, h: number): CSSProperties {
  const [ox, W] = tall ? [720, 1170] : [0, 1920];
  return { left: `${((x - ox) / W) * 100}%`, top: `${(y / 1080) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / 1080) * 100}%` };
}

const OPEN_MS = 1550;

function Door({ opening, still, onOpened }: { opening: boolean; still: boolean; onOpened: () => void }) {
  const tall = usePortrait();
  const done = useRef(onOpened);
  useEffect(() => { done.current = onOpened; });
  useEffect(() => {
    if (!opening) return;
    feedback.emit('doorWheel');
    const swing = setTimeout(() => feedback.emit('doorOpen'), still ? 0 : 620);
    const end = setTimeout(() => done.current(), still ? 250 : OPEN_MS);
    const skip = () => done.current();
    // armed a moment later, so the tap that chose the level does not skip
    const arm = setTimeout(() => { addEventListener('pointerdown', skip); addEventListener('keydown', skip); }, 120);
    return () => {
      clearTimeout(swing); clearTimeout(end); clearTimeout(arm);
      removeEventListener('pointerdown', skip); removeEventListener('keydown', skip);
    };
  }, [opening, still]);
  return (
    <div className={`cnd-door${opening ? ' opening' : ''}`} aria-hidden>
      <div className="cnd-door-pic">
        <img className="cnd-door-bg" src={art(tall ? 'menu-tall' : 'menu-wide')} alt="" />
        <img className="cnd-beyond" src={art('beyond')} alt="" style={at(tall, 978, 113, 656, 656)} />
        <div className="cnd-leaf" style={at(tall, 968, 103, 676, 676)}>
          <img src={art('door')} alt="" />
          <img className="cnd-wheel" src={art('wheel')} alt="" />
        </div>
        <img className="cnd-bolt l" src={art('bolt-l')} alt="" style={at(tall, 964, 440, 230, 54)} />
        <img className="cnd-bolt r" src={art('bolt-r')} alt="" style={at(tall, 1416, 440, 246, 54)} />
      </div>
    </div>
  );
}

const Stars = ({ n }: { n: number }) => (
  <span className="cnd-ministars" role="img" aria-label={`${n}/3 ${t('stars', 'estrellas')}`}>
    {[0, 1, 2].map((i) => <Star key={i} on={i < n} />)}
  </span>
);

interface Props {
  screen: Screen;
  cases: boolean;
  still: boolean;
  onPlay: () => void;
  onHard: () => void;
  onChoose: (d: DifficultyId, variant: number) => void;
  onBack: () => void;
  onSettings: () => void;
  onDoorDone: () => void;
  onExit?: () => void;
}

export default function Menu({ screen, cases, still, onPlay, onHard, onChoose, onBack, onSettings, onDoorDone, onExit }: Props) {
  const [picked, setPicked] = useState<DifficultyId>('easy');
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (screen === 'levels') head.current?.focus({ preventScroll: true });
    if (screen === 'title') document.querySelector<HTMLElement>('[data-testid="play"]')?.focus({ preventScroll: true });
  }, [screen]);
  const found = (d: DifficultyId) => Array.from({ length: S.caseCount(d) }, (_, v) => read<string[]>(waysKey(d, v), []).length).reduce((a, b) => a + b, 0);
  const ways = (d: DifficultyId) => Array.from({ length: S.caseCount(d) }, (_, v) => S.rulesFor(d, v).ways().length).reduce((a, b) => a + b, 0);
  const stars = (d: DifficultyId, v: number) => read<number>(starsKey(d, v), 0);
  // a level with several cases shows their average: three only when all are perfect
  const levelStars = (d: DifficultyId) => Math.floor(Array.from({ length: S.caseCount(d) }, (_, v) => stars(d, v)).reduce((a, b) => a + b, 0) / S.caseCount(d));
  return (
    <main className={`cnd-screen cnd-menu-screen ${screen}`}>
      <Door opening={screen === 'opening'} still={still} onOpened={onDoorDone} />
      {screen === 'title' && (
        <Rig className="cnd-menu">
        <div className="cnd-panel">
          <header className="cnd-title">
            <div className="cnd-nameplate">
              <h1 aria-label={GAME_TITLE}>{GAME_TITLE.split(/ (.*)/).filter(Boolean).map((line) => <span key={line} className="cnd-deco cnd-big" aria-hidden>{line}</span>)}</h1>
            </div>
            <p className="cnd-subtitle">{GAME_SUBTITLE}</p>
            <div className="cnd-filament" aria-hidden><i /></div>
          </header>
          <p className="cnd-lead">{t('A broken bridge, a fast river and people who must get across. The world obeys your sentences: spend as few tides as you can.',
            'Un puente roto, un río con fuerza y gente que tiene que cruzar. El mundo obedece tus oraciones: gasta las menos mareas posibles.')}</p>
          <Btn lit className="cnd-wide cnd-play-btn" data-testid="play" onClick={onPlay}>{t('Play', 'Jugar')}</Btn>
          <div className="cnd-menu-foot">
            <Btn data-testid="settings" onClick={onSettings}>{t('Settings', 'Ajustes')}</Btn>
            {onExit && <Btn onClick={onExit}>{t('Exit', 'Salir')}</Btn>}
            <LangSwitch />
          </div>
        </div>
        </Rig>
      )}
      {screen === 'levels' && (
        <div className="cnd-panel cnd-menu levels">
          <ul className="cnd-modes" aria-label={t('Game modes', 'Modos de juego')}>
            {MODES.map((mode) => {
              const soon = mode.state === 'soon';
              return (
                <li key={mode.id}>
                  <button type="button" data-mode={mode.id} aria-pressed={!soon} aria-disabled={soon || undefined}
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
          <div className="cnd-banners">
            <span className="cnd-rod" aria-hidden />
            {(Object.keys(DIFFICULTY) as DifficultyId[]).map((d) => (
              <button key={d} type="button" className={`cnd-banner${(cases ? d === 'hard' : d === picked) ? ' lit' : ''}`} data-level={d}
                aria-expanded={d === 'hard' ? cases : undefined}
                onFocus={() => setPicked(d)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') { setPicked(d); feedback.emit('hover'); } }}
                onClick={() => { feedback.emit('select'); if (d === 'hard') onHard(); else onChoose(d, 0); }}>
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
              {Array.from({ length: S.caseCount('hard') }, (_, v) => (
                <Btn key={v} data-case={v} autoFocus={v === 0} onClick={() => onChoose('hard', v)}>
                  <span>{t('Case', 'Caso')} {v + 1}</span><Stars n={stars('hard', v)} />
                </Btn>
              ))}
            </div>
          )}
          <div className="cnd-menu-foot">
            <Btn data-testid="back" onClick={onBack}>{t('Back', 'Volver')}</Btn>
            <Btn data-testid="settings" onClick={onSettings}>{t('Settings', 'Ajustes')}</Btn>
            <LangSwitch />
          </div>
        </div>
      )}
    </main>
  );
}
