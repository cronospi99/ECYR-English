/* The machine of the Deduction mode. Each step fills the same plate: a place, what to talk about, how sure
   you are, what the clues answer, and at the end the whole story. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import type { Line } from '../../../sentences';
import { Lock } from '../../../ui/Deco';
import { Btn } from '../../../ui/bits';
import { En, Gloss, Heading, Plate, Why } from '../../../ui/text';
import type { World } from '../../worlds';
import * as S from '../session';
import { caseText, claimLine, endingLine, MESSAGES, slipLine } from '../sentences';
import Grid from './Grid';
import { placeOf, topicLine } from './words';

export type Hint = { look: string; prop: string } | 'conclude' | null;
interface Props {
  s: S.Session;
  set: (s: S.Session) => void;
  hint: Hint;
  onHint: (h: Hint) => void;
  /** First case: one line says what to do in each step. */
  coach: boolean;
  /** A panel is over the game: keys 1-5 are off. */
  blocked: boolean;
}

export default function Board({ s, set, hint, onHint, coach, blocked }: Props) {
  const [help, setHelp] = useState(false);
  const [word, setWord] = useState<string | null>(null);
  const box = useRef<HTMLElement>(null), scroller = useRef<HTMLDivElement>(null);
  const p = s.phase, text = caseText(s.caseId), book = S.notebook(s), r = S.rules(s);
  const ready = S.canConclude(s);
  const step = `${p.k}:${'clue' in p ? p.clue : ''}:${'prop' in p ? p.prop : ''}:${s.history.length}`;

  // a new step: top of the plate, focus on its title, Spanish help closed again
  useEffect(() => {
    setHelp(false);
    setWord(null);
    scroller.current?.scrollTo({ top: 0 });
    box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }, [step]);
  // what the machine answers must be in sight
  const jam = p.k === 'claim' || p.k === 'conclude' ? p.slip : undefined, wrong = p.k === 'conclude' ? p.wrong : undefined;
  useEffect(() => { if (jam || wrong) scroller.current?.scrollTo({ top: 0, behavior: 'smooth' }); }, [jam, wrong]);

  useEffect(() => {
    if (blocked) return;
    // back from a panel: the keyboard goes on from the machine
    if (document.activeElement === document.body) box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !/^[1-5]$/.test(e.key)) return;
      box.current?.querySelectorAll<HTMLButtonElement>('[data-card]')[Number(e.key) - 1]?.click();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [blocked]);

  const es = (l: Line) => help && <span className="cnd-sub" lang="es">{l.es}</span>;
  const says = (line: Line) => <p className="cnd-sentence"><En text={line.en} onWord={setWord} />{es(line)}</p>;
  const proof = (ids: readonly string[], title: string) => ids.length > 0 && (
    <div className="ded-proof"><h3>{title}</h3><ul>{ids.map((c) => <li key={c}><span lang="en">{text.clues[c].en}</span>{es(text.clues[c])}</li>)}</ul></div>
  );
  const close = <Btn data-testid="back" onClick={() => set(S.back(s))}>{t('Look around', 'Mirar alrededor')}</Btn>;
  const solve = <Btn lit data-testid="solve" onClick={() => set(S.openConclusion(s))}>{t('Solve the case', 'Resolver el caso')}</Btn>;

  let tip = '', body: ReactNode = null;
  if (p.k === 'look') {
    tip = t('Touch a place on the dock to see what is there.', 'Toca un lugar del muelle para ver qué hay.');
    body = (
      <>
        {says(text.question)}
        <div className="ded-head"><Heading>{t('Where do you want to look?', '¿Dónde quieres mirar?')}</Heading>{ready && solve}</div>
        <div className="cnd-rack ded-places">
          {r.def.clues.map((c, i) => {
            const locked = book.locked.includes(c.id), seen = book.seen.includes(c.id), name = placeOf(s.caseId, c.id), spent = seen && !r.topics(s.state, c.id).length;
            return (
              <button key={c.id} type="button" data-card data-clue={c.id} className={`cnd-btn cnd-plate${hint && hint !== 'conclude' && hint.look === c.id ? ' ded-glow' : ''}${spent ? ' spent' : ''}`}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); }} onClick={() => { feedback.emit('select'); set(S.look(s, c.id)); }}>
                <b aria-hidden>{i + 1}</b>
                <span>{t(name.en, name.es)}
                  <span className="cnd-known">{locked ? t('out of sight', 'no se ve desde aquí') : spent ? t('nothing more here', 'ya no dice más') : seen ? t('seen', 'visto') : ''}</span>
                </span>
                {locked && <Lock />}
              </button>
            );
          })}
        </div>
      </>
    );
  } else if (p.k === 'clue') {
    tip = p.locked ? t('Is it possible? Then there is a reason to go and look.', '¿Es posible? Entonces hay una razón para ir a mirar.') : t('Choose what this clue can tell you.', 'Elige qué te puede decir esta pista.');
    const name = placeOf(s.caseId, p.clue);
    body = (
      <>
        {p.locked ? <p className="cnd-sentence"><Lock /> {t(`${name.en}: you can’t see it from here. Find a reason to go there.`, `${name.es}: no se ve desde aquí. Busca una razón para ir.`)}</p> : says(text.clues[p.clue])}
        {p.topics.length > 0 ? (
          <>
            <div className="ded-head"><Heading>{t('What do you want to talk about?', '¿De qué quieres hablar?')}</Heading></div>
            <div className="cnd-rack">
              {p.topics.map((id, i) => <Plate key={id} n={i + 1} help={help} line={topicLine(s.caseId, id)} data-action={id} className={hint && hint !== 'conclude' && hint.look === p.clue && hint.prop === id ? 'ded-glow' : ''} onClick={() => set(S.choose(s, id))} />)}
            </div>
          </>
        ) : (
          <div className="ded-head"><Heading>{t(MESSAGES.spent.en, MESSAGES.spent.es)}</Heading>{ready && solve}</div>
        )}
      </>
    );
  } else if (p.k === 'claim') {
    tip = t('Watch out: one plate has a grammar mistake.', 'Ojo: una placa tiene un error de gramática.');
    body = (
      <>
        {r.isOpen(s.state, r.clue(p.clue)) && says(text.clues[p.clue])}
        {p.slip && <Why why={slipLine(s.caseId, p.prop, p.cards.find((c) => c.slip)!.say, p.slip).why} />}
        {!p.slip && <Heading>{t('How sure are you?', '¿Qué tan seguro es?')}</Heading>}
        <div className="cnd-rack ded-cards" data-testid="cards">
          {p.cards.map((c, i) => {
            const bad = c.slip && slipLine(s.caseId, p.prop, c.say, c.slip);
            return <Plate key={`${c.say}${c.slip ?? ''}`} n={i + 1} help={help} line={bad || claimLine(s.caseId, p.prop, c.say)} data-kind={c.slip ? 'slip' : c.say} className={c.slip && p.slip ? 'ded-jammed' : ''} onClick={() => set(S.answer(s, i))} />;
          })}
        </div>
      </>
    );
  } else if (p.k === 'result') {
    const v = p.verdict, good = v.kind === 'right';
    const msg = MESSAGES[good ? (v.gain === 'fact' ? 'right' : v.gain === 'lead' ? 'new-place' : 'dead-end') : v.kind as 'under' | 'over' | 'against'];
    const more = r.topics(s.state, p.clue).length > 0;
    body = (
      <>
        <div className={`ded-verdict ${good ? 'good' : 'bad'}`} role="alert">
          <p className="cnd-slotted"><span lang="en">{claimLine(s.caseId, p.prop, v.said).en}{es(claimLine(s.caseId, p.prop, v.said))}</span></p>
          <Heading>{msg.en}{help && <span className="cnd-sub" lang="es">{msg.es}</span>}</Heading>
        </div>
        {v.opens && says(text.leads[v.opens])}
        {v.world && <Possible s={s} world={v.world} />}
        {proof(v.proof, good ? t('Because', 'Porque') : t('Look again', 'Mira otra vez'))}
        <div className="cnd-actions">
          {ready ? solve : v.opens ? <Btn lit data-testid="go" onClick={() => set(S.look(s, v.opens!))}>{t('Look there', 'Mirar allí')}</Btn>
            : more && <Btn lit data-testid="more" onClick={() => set(S.look(s, p.clue))}>{t('Keep thinking about this clue', 'Seguir con esta pista')}</Btn>}
          {close}
        </div>
      </>
    );
  } else if (p.k === 'conclude') {
    tip = t('Only one story fits everything in your notebook.', 'Solo una historia encaja con todo tu cuaderno.');
    body = (
      <>
        {!p.slip && !p.wrong && says(text.question)}
        {p.slip && <Why why={slipLine(s.caseId, null, 'must', p.slip).why} />}
        {p.wrong && <div className="ded-verdict bad" role="alert"><p>{MESSAGES['wrong-conclusion'].en}{es(MESSAGES['wrong-conclusion'])}</p>{proof(p.wrong.proof, t('Look again', 'Mira otra vez'))}</div>}
        {!p.slip && !p.wrong && <Heading>{t('What is the whole story?', '¿Cuál es la historia completa?')}</Heading>}
        <div className="cnd-rack ded-cards" data-testid="endings">
          {p.cards.map((c, i) => {
            const bad = c.slip && slipLine(s.caseId, null, 'must', c.slip);
            return <Plate key={`${c.ending}${c.slip ?? ''}`} n={i + 1} help={help} line={bad || endingLine(s.caseId, c.ending)} data-kind={c.slip ? 'slip' : String(c.ending)} className={(c.slip && p.slip) || p.wrong?.ending === c.ending ? 'ded-jammed' : ''} onClick={() => set(S.conclude(s, i))} />;
          })}
        </div>
      </>
    );
  }
  if (hint) {
    tip = hint === 'conclude' ? t('Your notebook leaves one answer only. Solve the case.', 'Tu cuaderno deja una sola respuesta. Resuelve el caso.')
      : p.k === 'clue' && p.clue === hint.look ? t(`Think about this: ${topicLine(s.caseId, hint.prop).en}`, `Piensa en esto: ${topicLine(s.caseId, hint.prop).es}`)
        : t(`Look here: ${placeOf(s.caseId, hint.look).en.toLowerCase()}.`, `Mira aquí: ${placeOf(s.caseId, hint.look).es.toLowerCase()}.`);
  } else if (!coach) tip = '';
  const canUndo = S.canUndo(s);

  return (
    <section ref={box} className={`cnd-console ded-console p-${p.k}${jam || wrong ? ' flow-cut' : ready ? ' flow-amber' : ''}`} aria-label={t('Deductions', 'Deducciones')} data-phase={p.k}>
      <span className="cnd-side l" aria-hidden><i /></span>
      <span className="cnd-side r" aria-hidden><i /></span>
      <div className="cnd-top">
        <div className="cnd-utils">
          {p.k !== 'look' && p.k !== 'end' && <button type="button" className="cnd-util" data-testid="leave" disabled={!!jam} aria-label={t('Look around', 'Mirar alrededor')} onClick={() => { feedback.emit('select'); set(S.back(s)); }}><b aria-hidden>‹</b><span className="ded-wide"> {t('Look around', 'Mirar alrededor')}</span></button>}
          <button type="button" className="cnd-util" data-testid="help" aria-pressed={help} onClick={() => { feedback.emit('select'); setHelp((h) => !h); }}>{help ? 'Ocultar español' : <><span className="ded-wide">Ayuda en español</span><span className="ded-tight" aria-hidden>Español</span></>}</button>
          <button type="button" className="cnd-util" data-testid="hint" disabled={p.k === 'claim' || p.k === 'conclude'} aria-pressed={!!hint} onClick={() => { feedback.emit('select'); onHint(hint ? null : S.hint(s)); }}>{t('Hint', 'Pista')}</button>
          <button type="button" className="cnd-util" data-testid="undo" disabled={!canUndo} onClick={() => { feedback.emit('select'); set(S.undo(s)); }}>{t('Undo', 'Deshacer')}{s.undosLeft !== null && ` (${s.undosLeft})`}</button>
        </div>
        {tip && <p className="cnd-tip" role="status">{tip}</p>}
      </div>
      <div className="ded-desk">
        <div ref={scroller} className="cnd-scroll"><div className="cnd-body">{body}{word && <Gloss word={word} help={help} />}</div></div>
        <aside className="ded-board" aria-label={t('What your notebook says', 'Lo que dice tu cuaderno')}><h3>{t('Your notebook', 'Tu cuaderno')}</h3><Grid s={s} /></aside>
      </div>
    </section>
  );
}

/** Too sure: a night that fits everything seen and where the sentence is not true. */
function Possible({ s, world }: { s: S.Session; world: World }) {
  const vars = caseText(s.caseId).vars;
  return (
    <div className="ded-world" data-testid="world"><h3>{t('This is possible too', 'Esto también es posible')}</h3>
      <ul>{Object.entries(world).map(([k, v]) => <li key={k}><span>{t(vars[k].name.en, vars[k].name.es)}:</span> <strong>{t(vars[k].values[v].en, vars[k].values[v].es)}</strong></li>)}</ul>
    </div>
  );
}
