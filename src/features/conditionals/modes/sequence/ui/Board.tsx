/* The machine of the Sequence mode. Left: the jobs, the four sentences about one of them, or the machine at work and
   why it went wrong. Right: the plan on its strip, and the lever. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import type { Line } from '../../../sentences';
import { Btn } from '../../../ui/bits';
import { Heading, Plate, Why } from '../../../ui/text';
import type { StepId } from '../machine';
import { readSentence } from '../plan';
import type { Cue, Reel } from '../reel';
import * as S from '../session';
import { faultLine, hintLine, reasonLine, stepLabel, storyOf, UI } from '../story';
import { brokenLine, orderOf, sequenceLine } from '../text';
import Deck from './Deck';
import Lever from './Lever';
import { Meaning, Say } from './Say';
import Tape from './Tape';
import type { Player } from './usePlayer';

interface Props {
  s: S.Session;
  set: (s: S.Session) => void;
  hint: S.Hint | null;
  onHint: (h: S.Hint | null) => void;
  /** The job under the pointer. */
  onPoint: (step: StepId | null) => void;
  reel: Reel | null;
  cues: readonly Cue[];
  play: Player;
  /** Turns that the last accident has cost. */
  fine: number;
  onFix: () => void;
  /** First case: one line says what to do in each step. */
  coach: boolean;
  still: boolean;
  /** A panel is over the game: keys 1-6 are off. */
  blocked: boolean;
}
const ui = (k: keyof typeof UI) => t(UI[k].en, UI[k].es);

export default function Board({ s, set, hint, onHint, onPoint, reel, cues, play, fine, onFix, coach, still, blocked }: Props) {
  const [help, setHelp] = useState(false), [word, setWord] = useState<string | null>(null);
  const box = useRef<HTMLElement>(null), scroller = useRef<HTMLDivElement>(null);
  const p = s.phase, def = S.rules(s).def, story = storyOf(s.caseId), work = p.k === 'run' || p.k === 'end';
  const step = `${p.k}:${p.k === 'say' ? p.step : ''}:${s.history.length}`, over = p.k === 'run' && play.done;

  // a new step: top of the plate and focus on its title
  useEffect(() => {
    setWord(null);
    scroller.current?.scrollTo({ top: 0 });
    box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }, [step]);
  // what the machine answers must be in sight
  const jam = p.k === 'say' ? p.slip : undefined;
  useEffect(() => { if (jam) scroller.current?.scrollTo({ top: 0, behavior: 'smooth' }); }, [jam]);
  useEffect(() => { if (over) { scroller.current?.scrollTo({ top: 0 }); box.current?.querySelector<HTMLElement>('.ded-verdict h2')?.focus({ preventScroll: true }); } }, [over]);

  useEffect(() => {
    if (blocked) return;
    if (document.activeElement === document.body) box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !/^[1-6]$/.test(e.key)) return;
      box.current?.querySelectorAll<HTMLButtonElement>('[data-card]')[Number(e.key) - 1]?.click();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [blocked]);

  const named = new Set(s.plan.flatMap((x) => { const r = readSentence(x); return [r.step as string, r.of as string]; }));
  const point = (x: StepId | null) => ({ onMouseEnter: () => onPoint(x), onMouseLeave: () => onPoint(null), onFocus: () => onPoint(x), onBlur: () => onPoint(null) });
  const facts = (
    <div className="seq-facts">
      <h3>{t('What we know', 'Lo que sabemos')}</h3>
      <ul>{def.known.map((k) => <li key={k}><Say line={story.known[k]} help={help} onWord={setWord} /></li>)}</ul>
    </div>
  );

  let tip = '', body: ReactNode = null;
  if (p.k === 'plan') {
    tip = ui('touch');
    body = (
      <>
        <Heading>{t('The jobs', 'Las tareas')}</Heading>
        <div className="cnd-rack seq-jobs" data-testid="jobs">
          {def.steps.map((x, i) => (
            <Plate key={x} n={i + 1} help={help} line={stepLabel(s.caseId, x)} data-action={x} className={`seq-job${hint && hint.k !== 'pull' && hint.step === x ? ' ded-glow' : ''}`} tag={named.has(x) ? t('in your plan', 'en tu plan') : undefined} onClick={() => set(S.touch(s, x))} {...point(x)} />
          ))}
        </div>
        {facts}
      </>
    );
  } else if (p.k === 'say') {
    const job = stepLabel(s.caseId, p.step), slip = p.slip && p.tried !== undefined ? brokenLine(s.caseId, p.cards[p.tried].line, p.slip, orderOf(p.cards[p.tried].line)) : null;
    tip = ui('choose');
    body = (
      <>
        {slip ? <Why why={slip.why} title={t('The machine jams.', 'La máquina se atasca.')} /> : <Heading>{job.en}{help && <span className="cnd-sub" lang="es">{job.es}</span>}</Heading>}
        <div className="cnd-rack ded-cards" data-testid="cards">
          {p.cards.map((c, i) => {
            const text: Line = c.slip ? brokenLine(s.caseId, c.line, c.slip, orderOf(c.line)) : sequenceLine(s.caseId, c.line, orderOf(c.line));
            return <Plate key={`${c.line}${c.slip ?? ''}`} n={i + 1} help={help} line={text} data-kind={c.slip ? 'slip' : c.line} className={c.slip && p.slip ? 'ded-jammed' : ''} onClick={() => set(S.answer(s, i))} />;
          })}
        </div>
        {!p.cards.length && <p>{t('Your plan already says everything about this job.', 'Tu plan ya dice todo sobre esta tarea.')}</p>}
        <div className="seq-more">{facts}</div>
      </>
    );
  } else if (reel) {
    const fault = p.k === 'run' ? (p.verdict.kind === 'fault' ? p.verdict.fault : p.verdict.run.fault) : undefined, why = p.k === 'run' && p.reason ? reasonLine(s.caseId, p.reason) : null;
    const seen = fault ? faultLine(s.caseId, fault) : { en: 'The machine stops. It can’t follow this plan.', es: 'La máquina se detiene. No puede cumplir este plan.' };
    body = (
      <>
        {!over && <Heading>{t('The machine follows your plan', 'La máquina sigue tu plan')}</Heading>}
        {over && (
          <div className="ded-verdict bad seq-verdict" role="alert">
            <h2 className="cnd-ask" tabIndex={-1}><Say line={seen} help={help} /></h2>
            {why && <p className="seq-why" data-testid="why"><Say line={why} help={help} onWord={setWord} /></p>}
          </div>
        )}
        <Deck s={s} reel={reel} cues={cues} play={play} help={help}>
          {over && <>{fine > 0 && <span className="seq-fine">{t(`+${fine} turns`, `+${fine} turnos`)}</span>}<Btn lit data-testid="fix" disabled={play.rewinding} onClick={onFix}>{ui('fix')}</Btn></>}
        </Deck>
      </>
    );
  }
  if (hint) { const h = hintLine(s.caseId, hint); tip = t(h.en, h.es); } else if (!coach || work) tip = '';
  const canUndo = S.canUndo(s) && !work, bad = over && p.k === 'run' && p.reason && p.reason.why !== 'unsaid' ? p.reason.lines : [];

  return (
    <section ref={box} className={`cnd-console ded-console seq-console p-${p.k}${jam || over ? ' flow-cut' : work ? ' flow-amber' : ''}${help ? ' helped' : ''}`} aria-label={t('The machine', 'La máquina')} data-phase={p.k} data-over={over || undefined}>
      <span className="cnd-side l" aria-hidden><i /></span>
      <span className="cnd-side r" aria-hidden><i /></span>
      <div className="cnd-top">
        <div className="cnd-utils">
          {p.k === 'say' && <button type="button" className="cnd-util" data-testid="leave" disabled={!!jam} aria-label={t('Back to the jobs', 'Volver a las tareas')} onClick={() => { feedback.emit('select'); set(S.back(s)); }}><b aria-hidden>‹</b><span className="ded-wide"> {t('The jobs', 'Las tareas')}</span></button>}
          <button type="button" className="cnd-util" data-testid="help" aria-pressed={help} onClick={() => { feedback.emit('select'); setHelp((h) => !h); }}><span className="ded-wide">{help ? 'Ocultar español' : 'Ayuda en español'}</span><span className="ded-tight">Español</span></button>
          <button type="button" className="cnd-util" data-testid="hint" disabled={p.k !== 'plan'} aria-pressed={!!hint} onClick={() => { feedback.emit('select'); onHint(hint ? null : S.hint(s)); }}>{t('Hint', 'Pista')}</button>
          <button type="button" className="cnd-util" data-testid="undo" disabled={!canUndo} title={s.undosLeft === 0 ? ui('no-undo') : undefined} onClick={() => { feedback.emit('select'); set(S.undo(s)); }}>{ui('undo')}{s.undosLeft !== null && ` (${s.undosLeft})`}</button>
        </div>
        {tip && <p className="cnd-tip" role="status">{tip}</p>}
      </div>
      <div className="seq-desk">
        <div ref={scroller} className="cnd-scroll"><div className="cnd-body">{body}<Meaning word={word} help={help} /></div></div>
        <Tape s={s} help={help} bad={bad} onWord={setWord} onStrike={!work && !jam ? (x) => set(S.strike(s, x)) : undefined} />
        <Lever off={work || !!jam} still={still} glow={hint?.k === 'pull'} onPull={() => set(S.pull(s))} />
      </div>
    </section>
  );
}
