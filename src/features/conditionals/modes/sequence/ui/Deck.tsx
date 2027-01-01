/* The machine at work: what it does, in order, with pause, slow motion and jumps. */
import { useEffect, useRef, type ReactNode } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Btn } from '../../../ui/bits';
import type { Cue, Reel } from '../reel';
import { rules, type Session } from '../session';
import { UI } from '../story';
import { caption } from './words';
import type { Player } from './usePlayer';

export default function Deck({ s, reel, cues, play, help, children }: { s: Session; reel: Reel; cues: readonly Cue[]; play: Player; help: boolean; children?: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null), list = useRef<HTMLOListElement>(null), plant = rules(s).def.plant, { passed, done } = play, clock = play.t;
  useEffect(() => {
    let raf = 0;
    const loop = () => { raf = requestAnimationFrame(loop); bar.current?.style.setProperty('--p', String(reel.length ? clock.current / reel.length : 1)); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [reel, clock]);
  // the strip follows the machine
  useEffect(() => {
    const el = list.current, now = el?.children[Math.max(0, passed - 1)] as HTMLElement | undefined;
    if (el && now) el.scrollTo({ left: now.offsetLeft - el.clientWidth / 2 + now.offsetWidth / 2, behavior: 'smooth' });
  }, [passed]);
  return (
    <div className="seq-deck">
      <div className="seq-line">
        <div ref={bar} className="seq-bar" aria-hidden><i /></div>
        <ol ref={list} aria-label={t('What the machine does', 'Lo que hace la máquina')} data-testid="reel">
          {cues.map((c, i) => {
            const text = caption(s.caseId, plant, c), k = i >= passed ? 'next' : i === passed - 1 && !done ? 'now' : 'past';
            return (
              <li key={i} className={`${c.k} ${k}`}>
                <button type="button" tabIndex={done || play.held ? 0 : -1} aria-current={k === 'now' || undefined} onClick={() => { feedback.emit('select'); play.hold(true); play.seek(c.at); }}>
                  <span lang="en">{text.en}</span>{help && <span className="cnd-sub" lang="es">{text.es}</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="seq-keys" role="group" aria-label={t('Replay controls', 'Controles de la repetición')}>
        {done ? <button type="button" className="cnd-util" data-testid="replay" disabled={play.rewinding} onClick={() => { feedback.emit('select'); play.restart(); }}>↻ {t(UI.replay.en, UI.replay.es)}</button> : (
          <button type="button" className="cnd-util" data-testid="hold" aria-pressed={play.held} onClick={() => { feedback.emit('select'); play.hold(!play.held); }}>{play.held ? `▶ ${t('Go on', 'Seguir')}` : `❚❚ ${t('Pause', 'Pausa')}`}</button>
        )}
        <button type="button" className="cnd-util" data-testid="slow" aria-pressed={play.slow} onClick={() => { feedback.emit('select'); play.setSlow(!play.slow); }}>{t('Slow', 'Lento')}</button>
        {!done && <Btn className="seq-skip" data-testid="skip" onClick={play.skip}>{t('Skip to the end', 'Ir al final')}</Btn>}
        {children && <span className="seq-next">{children}</span>}
      </div>
    </div>
  );
}
