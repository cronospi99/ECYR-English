/* The copper machine: condition and result sockets, and a rack of plates. */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { t, tx } from '@/lib/gameLang';
import { feedback } from '../feedback';
import { total, type RiverWorld, type World } from '../rules';
import type { Line } from '../sentences';
import * as S from '../session';
import { Dials, Fan, Hub, Nixie } from './Art';
import { Btn } from './bits';
import Crossing from './Crossing';
import LiftBoard, { LiftScale, useDesk } from './LiftBoard';
import { En, Gloss, Heading, Plate, Why } from './text';

export type Aim<W extends World = RiverWorld> = W['action'] | 'board' | null;
interface Props<W extends World> {
  s: S.Session<W>;
  set: (s: S.Session<W>) => void;
  point: (o: Aim<W>) => void;
  pointed: Aim<W>;
  /** First game: a three-step coach. */
  coach: boolean;
  still: boolean;
  /** A panel is over the game: keys 1-4 are off. */
  blocked: boolean;
  /** People are crossing: nothing to choose until they get there. */
  away?: boolean;
}

export default function Console<W extends World>({ s, set, point, pointed, coach, still, blocked, away = false }: Props<W>) {
  const [help, setHelp] = useState(false);
  const [word, setWord] = useState<string | null>(null);
  const [words, setWords] = useState<string[]>([]);
  const [showWords, setShowWords] = useState(false);
  const [rejected, setRejected] = useState<string | null>(null);
  const [showGauges, setShowGauges] = useState(false);
  const box = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const from = useRef<DOMRect | null>(null);
  const cond = useRef('');
  const rules = S.rules(s), map = S.packFor(s);
  const p = s.phase;
  const phaseKey = `${p.k}:${'i' in p ? p.i : ''}:${s.history.length}:${p.k === 'cross' && p.prompt ? 'q' : ''}:${p.k === 'whatif' ? p.pick ?? '' : ''}:${away ? 'away' : ''}`;
  if (p.k === 'predict') cond.current = p.cond.en;

  // New question: top of the machine, focus on its title, Spanish help closed again.
  useEffect(() => {
    setHelp(false);
    setWord(null);
    setShowWords(false);
    setRejected(null);
    point(null);
    scroller.current?.scrollTo({ top: 0 });
    box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }, [phaseKey, point]);

  // The plate that was chosen travels to its socket and lands with a knock.
  useLayoutEffect(() => {
    const plate = box.current?.querySelector<HTMLElement>('[data-slot="new"]');
    const start = from.current;
    from.current = null;
    if (!plate || !start) return;
    feedback.emit('slot');
    if (still) return;
    const end = plate.getBoundingClientRect();
    plate.animate(
      [
        { transform: `translate(${start.left - end.left}px, ${start.top - end.top}px)` },
        { transform: 'translate(0, 3px)', offset: 0.82 },
        { transform: 'none' },
      ],
      { duration: 340, easing: 'cubic-bezier(.45, 0, .25, 1)' },
    );
  }, [phaseKey, rejected, still]);

  // the machine keeps its size while they cross, so that the scene above does not move
  const tall = useRef(0);
  useLayoutEffect(() => { if (!away && box.current) tall.current = box.current.offsetHeight; });

  // Keys 1-4 pick the plates.
  useEffect(() => {
    if (blocked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !/^[1-4]$/.test(e.key)) return;
      box.current?.querySelectorAll<HTMLButtonElement>('[data-card]')[Number(e.key) - 1]?.click();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [blocked]);

  // The words of this screen that have a short meaning.
  useLayoutEffect(() => {
    const text = [...(box.current?.querySelectorAll('[lang="en"]') ?? [])].map((e) => e.textContent).join(' ').toLowerCase();
    const found = Object.keys(map.glossary).filter((w) => new RegExp(`\\b${w}(s|ed)?\\b`).test(text));
    setWords((old) => (old.join() === found.join() ? old : found));
  });

  const aim = (o: Aim<W>) => ({ onMouseEnter: () => point(o), onMouseLeave: () => point(null), onFocus: () => point(o), onBlur: () => point(null) });

  const tip = away || !coach || (p.k === 'predict' && p.failed) ? null
    : p.k === 'plan' ? t('1/3 · Pick a condition: what will you try?', '1/3 · Elige una condición: ¿qué vas a intentar?')
    : p.k === 'predict' ? t('2/3 · Predict the result. Watch the verb form.', '2/3 · Predice el resultado. Cuida la forma del verbo.')
    : p.k === 'feedback' ? t('3/3 · Each action costs tides (turns) and the water rises. Fewer tides, more stars.', '3/3 · Cada acción gasta mareas (turnos) y el agua sube. Menos mareas, más estrellas.')
    : null;

  /* ---------- the two sockets ---------- */
  let sockets: { cond: ReactNode; res: ReactNode; alarm: boolean; lit: boolean } | null = null;
  const filled = (text: string, extra: { fresh?: boolean; red?: boolean } = {}) => (
    <p key={text} className={`cnd-slotted${extra.red ? ' red' : ''}`} data-slot={extra.fresh ? 'new' : undefined}><En text={text} onWord={setWord} /></p>
  );
  const empty = (text: string, waiting: boolean) => <p className={`cnd-empty${waiting ? ' waiting' : ''}`}>{text}</p>;
  /** "If…, result." as the two halves of the machine. */
  const split = (l: Line): [string, string] => {
    const at = cond.current && l.en.startsWith(`${cond.current}, `) ? cond.current.length : l.en.indexOf(', ');
    return at < 0 ? [l.en, ''] : [l.en.slice(0, at + 1), l.en.slice(at + 2)];
  };
  const choose = t('Choose a plate', 'Elige una placa');
  if (p.k === 'plan') {
    const last = p.last && split(p.last);
    sockets = { cond: last ? filled(last[0]) : empty(s.offered.length ? choose : '—', s.offered.length > 0), res: last ? filled(last[1]) : empty('—', false), alarm: false, lit: !!last };
  } else if (p.k === 'predict') {
    const bad = p.why ? p.cards.find((c) => c.kind === 'bad' && c.line.en === rejected) : undefined;
    sockets = { cond: filled(`${p.cond.en},\u00a0…`, { fresh: !rejected }), res: bad ? filled(`…\u00a0${bad.line.en}.`, { fresh: true, red: true }) : empty(choose, true), alarm: !!p.why, lit: false };
  } else if (p.k === 'feedback' && p.sentence) {
    const [a, b] = split(p.sentence);
    sockets = b ? { cond: filled(a), res: filled(b, { fresh: true }), alarm: !!p.stumble, lit: !p.stumble } : null;
  } else if (p.k === 'whatif' && p.pick) {
    const w = S.whatIfOf(s, p.pick);
    sockets = { cond: filled(`${w.cond.en},\u00a0…`, { fresh: !p.cards }), res: p.shown ? filled(`${w.yes.en}.`, { fresh: true }) : empty(choose, true), alarm: !!p.why, lit: p.shown };
  }

  /* ---------- what is under them ---------- */
  let body: ReactNode = null;
  if (away) {
    const said = p.k === 'cross' ? p.message : p.k === 'feedback' ? p.sentence : undefined;
    sockets = null;
    body = (
      <div className="cnd-body cnd-away" data-testid="away">
        <Heading>{s.state.raftSide === 1 ? t('On the way over…', 'De camino al otro lado…') : t('On the way back…', 'De regreso…')}</Heading>
        {said && <p className="cnd-sentence"><En text={said.en} onWord={setWord} />{help && <span className="cnd-sub" lang="es">{said.es}</span>}</p>}
      </div>
    );
  } else if (p.k === 'plan') {
    const board = rules.canBoard(s.state);
    body = (
      <div className="cnd-body">
        <Heading>{s.offered.length ? t('What will you try?', '¿Qué vas a intentar?') : tx(map.ui.ready)}</Heading>
        {p.note && <p className="cnd-note">{tx(p.note)}</p>}
        {help && p.last && <p className="cnd-sub" lang="es">{p.last.es}</p>}
        <div className="cnd-rack">
          {s.offered.map((id, i) => {
            const c = S.condFor(s, id);
            return <Plate key={id} n={i + 1} help={help} data-action={id} {...aim(id)} line={{ en: `${c.en},\u00a0…`, es: `${c.es},\u00a0…` }}
              tag={S.isKnown(s, id) ? t('✓ you know this one: one tap does it', '✓ ya la sabes: se hace con un toque') : undefined} onClick={() => set(S.chooseCondition(s, id))} />;
          })}
          {board && (
            <button type="button" className={`cnd-btn cnd-plate cnd-to-raft${pointed === 'board' ? ' lit' : ''}`} data-card data-action="board" {...aim('board')}
              onClick={() => { feedback.emit('select'); set(S.goToRaft(s)); }}>
              <b aria-hidden>{s.offered.length + 1}</b>
              <span>{tx(map.ui.board)}</span>
            </button>
          )}
        </div>
      </div>
    );
  } else if (p.k === 'predict') {
    body = (
      <div className="cnd-body">
        <Heading><span className="cnd-sr">{p.cond.en}, … </span>{t('What will happen?', '¿Qué pasará?')}</Heading>
        <div className="cnd-actions">
          {!p.failed && <Btn data-testid="cancel" onClick={() => set(S.cancelCondition(s))}>{t('Back', 'Volver')}</Btn>}
        </div>
        {help && <p className="cnd-sub">{p.cond.es},{'\u00a0'}…</p>}
        <div className="cnd-rack">
          {p.cards.map((c, i) => (p.why && c.kind === 'bad' && c.line.en === rejected
            ? <Why key={c.line.en} why={p.why} />
            : <Plate key={c.line.en} n={i + 1} help={help} data-kind={c.kind} line={{ en: `…\u00a0${c.line.en}.`, es: `…\u00a0${c.line.es}.` }}
              onClick={() => { setRejected(c.kind === 'bad' ? c.line.en : null); set(S.predict(s, i)); }} />))}
          {p.why && !rejected && <Why why={p.why} />}
        </div>
      </div>
    );
  } else if (p.k === 'feedback') {
    body = (
      <div className="cnd-body">
        <Heading>{p.crossed ? t('That’s not what happened', 'Eso no fue lo que pasó') : p.stumble ? t('Something went wrong', 'Algo salió mal') : t('Done', 'Hecho')}</Heading>
        <div className="cnd-actions">
          {S.canExplain(s) && <Btn data-testid="explain" onClick={() => set(S.explain(s))}>{t('Explain why and go back', 'Explicar la causa y volver')}</Btn>}
          <Btn lit className="cnd-go" data-testid="continue" onClick={() => set(S.proceed(s))}>{t('Continue', 'Continuar')}</Btn>
        </div>
        {p.crossed && <p className="cnd-crossed" lang="en"><s>{p.crossed}</s></p>}
        {p.sentence && !sockets && <p className="cnd-sentence"><En text={p.sentence.en} onWord={setWord} /></p>}
        {help && p.sentence && <p className="cnd-sub">{p.sentence.es}</p>}
        {p.note && <p className="cnd-note">{tx(p.note)}</p>}
      </div>
    );
  } else if (p.k === 'cause') {
    body = (
      <div className="cnd-body">
        <Heading>{t('Why did it happen?', '¿Por qué pasó?')}</Heading>
        <div className="cnd-actions">
          <Btn data-testid="skip" onClick={() => set(S.skipCause(s))}>{t('Leave it and go on', 'Dejarlo así y seguir')}</Btn>
        </div>
        <Why why={p.why} title={t('Not quite.', 'No del todo.')} />
        <div className="cnd-rack">
          {p.cards.map((c, i) => <Plate key={c.line.en} n={i + 1} help={help} data-kind={c.kind} line={c.line} onClick={() => set(S.answerCause(s, i))} />)}
        </div>
      </div>
    );
  } else if (p.k === 'experiment') {
    const all = map.experiments(s.difficulty);
    const e = all[p.i];
    const yes = p.cards.find((c) => c.kind === 'yes')!.line.en;
    body = (
      <div className="cnd-body">
        <Heading>{tx(map.ui.experiment)} ({p.i + 1}/{all.length})</Heading>
        {!p.ran ? (
          <div className="cnd-actions"><Btn lit className="cnd-go" data-testid="experiment" onClick={() => set(S.runExperiment(s))}>{tx(e.button)}</Btn></div>
        ) : (
          <>
            <div className="cnd-actions">
              {p.solved && <Btn lit className="cnd-go" data-testid="continue" onClick={() => set(S.nextExperiment(s))}>{t('Write it down and go on', 'Anotar y seguir')}</Btn>}
            </div>
            {e.note && <p className="cnd-note">{tx(e.note)}</p>}
            <p className="cnd-sentence"><En text={e.frame.en.replace('___', p.solved ? yes : '___')} onWord={setWord} /></p>
            {help && <p className="cnd-sub">{e.frame.es}</p>}
            <Why why={p.why} />
            {!p.solved && (
              <div className="cnd-rack">
                {p.cards.map((c, i) => <Plate key={c.line.en} n={i + 1} help={false} data-kind={c.kind} line={c.line} onClick={() => set(S.answerExperiment(s, i))} />)}
              </div>
            )}
          </>
        )}
      </div>
    );
  } else if (p.k === 'cross') {
    body = <Crossing s={s} set={set} help={help} onWord={setWord} />;
  } else if (p.k === 'whatif') {
    const picked = p.pick ? S.whatIfOf(s, p.pick) : null;
    body = (
      <div className="cnd-body">
        <Heading>{picked && <span className="cnd-sr">{picked.cond.en}, … </span>}What if…?</Heading>
        <div className="cnd-actions">
          <Btn data-testid="close-whatif" onClick={() => set(S.closeWhatIf(s))}>{t('Back to reality', 'Volver a la realidad')}</Btn>
        </div>
        {help && picked && <p className="cnd-sub">{picked.cond.es}, …{p.shown && ` ${picked.yes.es}.`}</p>}
        {!picked && (
          <div className="cnd-rack">
            {S.whatIfChoices(s).slice(0, 4).map((id, i) => {
              const c = S.whatIfOf(s, id).cond;
              return <Plate key={id} n={i + 1} help={help} line={{ en: `${c.en},\u00a0…`, es: `${c.es},\u00a0…` }} onClick={() => set(S.pickWhatIf(s, id))} />;
            })}
          </div>
        )}
        {picked && !p.shown && (
          <>
            <Why why={p.why} />
            <div className="cnd-rack">
              {p.cards!.map((c, i) => <Plate key={c.line.en} n={i + 1} help={help} data-kind={c.kind} line={{ en: `…\u00a0${c.line.en}.`, es: `…\u00a0${c.line.es}.` }} onClick={() => set(S.answerWhatIf(s, i))} />)}
            </div>
          </>
        )}
        {picked && p.shown && (
          <>
            <p className="cnd-note cnd-holo">{tx(S.whatIfFacts(s, p.pick!))}</p>
            <p className="cnd-sub">{t('This is only imaginary: it didn’t cost any tides.', 'Es solo imaginario: no costó mareas.')}</p>
          </>
        )}
      </div>
    );
  }

  // the gauges of the lift: under the plates on a phone; on a wide screen a summary on the copper plate and a key that opens them all
  const desk = useDesk(), lift = S.onMap(s, 'lift') && p.k !== 'end' ? s : null, plate = !!lift && desk;
  const gauges = lift && !away && (!desk || showGauges) ? <LiftBoard s={lift} /> : null;
  const flow = sockets?.alarm ? 'cut' : sockets?.lit ? 'amber' : 'green';
  return (
    <section
      className={`cnd-console k-${away ? 'sail' : p.k} flow-${flow}${plate && showGauges ? ' gauges' : ''}`} ref={box} aria-label={t('Machine', 'Máquina')} style={away ? { '--tall': `${tall.current}px` } as CSSProperties : undefined}
      onClickCapture={(e) => {
        const card = (e.target as HTMLElement).closest('[data-card]');
        if (card) from.current = card.getBoundingClientRect();
      }}
    >
      <div className="cnd-top">
        <div className="cnd-utils">
          <button type="button" className="cnd-util cnd-help" aria-pressed={help} onClick={() => { feedback.emit('select'); setHelp((h) => !h); }}>{help ? 'Ocultar ayuda' : 'Ayuda en español'}</button>
          {words.length > 0 && (
            <button type="button" className="cnd-util cnd-words-toggle" aria-expanded={showWords || !!word} onClick={() => { setShowWords(!(showWords || word)); setWord(null); }}>{t('Words', 'Palabras')} ({words.length})</button>
          )}
          {plate && <button type="button" className="cnd-util" data-testid="gauges" aria-expanded={showGauges} onClick={() => { feedback.emit('select'); setShowGauges((g) => !g); scroller.current?.scrollTo({ top: 0 }); }}>{t('Gauges', 'Medidores')}</button>}
        </div>
        <div className="cnd-finial" aria-hidden><Fan /></div>
        {tip && <p className="cnd-tip">{tip}</p>}
        {plate && !tip && !showGauges && p.k !== 'cross' && <LiftScale s={lift} mini />}
        <div className="cnd-meters">
          <Dials a={s.history.length / 14} b={total(s.state.far) / total(rules.def.people)} c={s.sentences ? s.firstTry / s.sentences : 0} />
          <Nixie value={s.state.tides} label={t('Tides used', 'Mareas gastadas')} />
        </div>
      </div>
      <span className="cnd-side l" aria-hidden><i /></span>
      <span className="cnd-side r" aria-hidden><i /></span>
      <div className="cnd-scroll" ref={scroller}>
        {words.length > 0 && (showWords || word) && (
          <div className="cnd-words">
            {words.map((w) => <button key={w} type="button" lang="en" aria-pressed={word === w} onClick={() => setWord(word === w ? null : w)}>{w}</button>)}
            {word && <Gloss word={word} help={help} />}
          </div>
        )}
        {/* choosing who rides, the scale stays in sight: it is what the choice is about */}
        {p.k === 'cross' && !away && S.onMap(s, 'lift') && <LiftScale s={s} strip />}
        {plate && gauges}
        {sockets && (
          <div className="cnd-sockets">
            <div className="cnd-socket"><span className="cnd-label">{t('Condition', 'Condición')}</span><div className="cnd-bed">{sockets.cond}</div></div>
            <Hub alarm={sockets.alarm} lit={sockets.lit} turns={s.history.length + s.sentences} />
            <div className="cnd-socket"><span className="cnd-label">{t('Result', 'Resultado')}</span><div className="cnd-bed">{sockets.res}</div></div>
          </div>
        )}
        {body}
        {!plate && gauges}
      </div>
    </section>
  );
}
