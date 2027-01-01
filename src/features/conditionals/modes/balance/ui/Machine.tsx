/* The machine under the room. What it shows is what can be done now: fill the scale and weigh, say what it showed, load the
   sub, or read why it went wrong. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { t, tx } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Btn } from '../../../ui/bits';
import { Heading, Plate, Why } from '../../../ui/text';
import type { Line } from '../../../sentences';
import { inPlace, type PieceId, type PlaceId } from '../room';
import * as S from '../session';
import { LOAD_TITLE, hintLine, plateOf, storyOf, toolLine, troubleLine, worldLines } from '../story';
import { balanceLine, brokenLine, pieceName } from '../text';
import { PieceIcon } from './Icons';
import Slate, { measureText } from './Slate';
import { Meaning, Read } from './words';

interface Props {
  s: S.Session; set: (s: S.Session) => void;
  onWeigh: () => void; onPull: () => void;
  /** The scale swings or the sub goes down: wait. */
  moving: 'swing' | 'dive' | null;
  hint: S.Hint | null; onHint: (on: boolean) => void;
  coach: boolean; blocked: boolean;
}
const same = (a: S.Tool, b: S.Tool) => a.k === b.k && (a.k !== 'load' || (b.k === 'load' && a.place === b.place));
const L = (l: Line) => t(l.en, l.es);

export default function Machine({ s, set, onWeigh, onPull, moving, hint, onHint, coach, blocked }: Props) {
  const [help, setHelp] = useState(false), [word, setWord] = useState<string | null>(null), box = useRef<HTMLElement>(null), scroller = useRef<HTMLDivElement>(null);
  const p = s.phase, r = S.rules(s), c = r.def, story = storyOf(s.caseId), step = `${p.k}:${p.k === 'say' ? p.entry : ''}:${moving ?? ''}`, jam = p.k === 'say' ? p.slip : undefined;
  useEffect(() => { setWord(null); scroller.current?.scrollTo({ top: 0 }); box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }, [step]);
  useEffect(() => { if (jam) scroller.current?.scrollTo({ top: 0, behavior: 'smooth' }); }, [jam]);
  useEffect(() => {
    if (blocked) return;
    if (document.activeElement === document.body) box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key)) box.current?.querySelectorAll<HTMLButtonElement>('[data-card]')[Number(e.key) - 1]?.click(); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [blocked]);

  const es = (l: Line) => help && <span className="cnd-sub" lang="es">{l.es}</span>, says = (l: Line) => <p className="cnd-sentence"><Read text={l.en} onWord={setWord} />{es(l)}</p>;
  /** One button for each piece; the number on it is its key. */
  const rack = (on: (id: PieceId) => void, state: (id: PieceId) => ReactNode, cls: (id: PieceId) => string) => (
    <div className={`bal-rack n${c.room.pieces.length}`}>
      {c.room.pieces.map((id, i) => { const at = state(id); return (
        <button key={id} type="button" data-card data-piece={id} className={`cnd-btn bal-piece ${cls(id)}`} disabled={!!moving} aria-label={`${L(pieceName(s.caseId, id))}${at ? `: ${at}` : ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); }} onClick={() => { feedback.emit('select'); on(id); }}>
          <PieceIcon id={id} /><span>{/^n\d$/.test(id) ? null : <b>{L(pieceName(s.caseId, id))}</b>}<small>{at || (/^n\d$/.test(id) ? L(pieceName(s.caseId, id)).replace(/ \d$/, '') : i + 1)}</small></span>
        </button>); })}
    </div>
  );
  const toBench = <Btn lit data-testid="to-bench" onClick={() => set(S.back(s))}>{t('Back to the scale', 'Volver a la balanza')}</Btn>, toLoad = <Btn data-testid="to-load" onClick={() => set(S.toLoad(s))}>{t('Change the load', 'Cambiar la carga')}</Btn>;
  const board = (o: { mark?: readonly number[]; only?: boolean } = {}) => <Slate s={s} help={help} set={o.only ? undefined : set} mark={o.mark} busy={!!moving} />;

  let tip = '', body: ReactNode = null;
  if (p.k === 'bench') {
    const tools = S.toolsOf(c), m = S.measureOf(s), was = S.already(s), load = s.tool.k === 'load', names = (g: readonly PieceId[]) => g.length ? g.map((id) => <span key={id} className="bal-chip"><PieceIcon id={id} /><em>{/^n\d$/.test(id) ? '' : L(pieceName(s.caseId, id))}</em></span>) : <span className="bal-none">{t('empty', 'vacío')}</span>;
    tip = load ? t('Put one or two pieces on the shelf and test it.', 'Pon una o dos piezas en el estante y pruébalo.') : s.entries.length ? t('Weigh something else, or load the sub when the board says enough.', 'Pesa algo más, o carga el submarino cuando el tablero ya lo diga todo.') : t('Touch a piece: it goes to the left pan, then to the right pan, then back.', 'Toca una pieza: va al plato izquierdo, luego al derecho y luego vuelve.');
    body = (
      <>
        {tools.length > 1 && <div className="bal-tools" role="group" aria-label={t('What to use', 'Qué usar')}>{tools.map((x) => <button key={x.k + ('place' in x ? x.place : '')} type="button" className="cnd-util" data-tool={x.k === 'load' ? x.place : x.k} aria-pressed={same(x, s.tool)} disabled={!!moving} onClick={() => { feedback.emit('select'); set(S.choose(s, x)); }}>{L(toolLine(x))}</button>)}</div>}
        <div className={`bal-pans${load ? ' one' : ''}`}>
          <div className="bal-pan" data-pan="left"><small>{load ? L(LOAD_TITLE[(s.tool as { place: PlaceId }).place]) : t('Left pan', 'Plato izquierdo')}</small>{names(s.left)}</div>
          {!load && <div className="bal-pan" data-pan="right"><small>{s.tool.k === 'long' ? t('Long hook', 'Gancho largo') : t('Right pan', 'Plato derecho')}</small>{names(s.right)}</div>}
          <Btn lit={!!m && was < 0} data-testid="weigh" disabled={!m || was >= 0 || !!moving} silent onClick={onWeigh}>{was >= 0 ? t(`Line ${was + 1} says it`, `Ya está en la línea ${was + 1}`) : <>{load ? t('Test', 'Probar') : t('Weigh', 'Pesar')} <small>{t('1 tide', '1 marea')}</small></>}</Btn>
        </div>
        {rack((id) => set(S.touch(s, id)), (id) => (s.left.includes(id) ? (load ? t('on the shelf', 'en el estante') : t('left', 'izquierda')) : s.right.includes(id) ? t('right', 'derecha') : ''), (id) => (s.left.includes(id) ? 'on l' : s.right.includes(id) ? 'on r' : ''))}
        <div className="cnd-actions bal-foot"><Heading>{t('What do you want to weigh?', '¿Qué quieres pesar?')}</Heading>{(s.left.length > 0 || s.right.length > 0) && <Btn data-testid="empty" disabled={!!moving} onClick={() => set(S.empty(s))}>{t('Empty', 'Vaciar')}</Btn>}<Btn data-testid="load" disabled={!!moving} lit={hint?.k === 'load'} onClick={() => set(S.toLoad(s))}>{t('Load the sub', 'Cargar el submarino')}</Btn></div>
      </>
    );
  } else if (p.k === 'say') {
    const e = s.entries[p.entry], m = e.seen.k === 'measure' ? e.seen.m : null, wait = moving === 'swing', bad = p.slip ? brokenLine(s.caseId, p.cards[p.tried!].claim, p.slip) : null;
    tip = wait ? '' : t('Say what it showed. One card has a grammar mistake, and not all the others are true.', 'Di qué mostró. Una placa tiene un error de gramática y no todas las demás son verdad.');
    body = wait ? <Heading>{m?.k === 'load' ? t('The shelf takes the weight…', 'El estante recibe el peso…') : t('The scale is moving…', 'La balanza se mueve…')}</Heading> : (
      <>
        {bad ? <Why why={bad.why} /> : <div className="bal-asked"><Heading>{m?.k === 'load' ? t('What did the test show?', '¿Qué mostró la prueba?') : t('What did the scale show?', '¿Qué mostró la balanza?')}</Heading><span>{m && measureText(s.caseId, m)}</span>{!e.due && <em>{t('Writing it again costs 1 tide.', 'Volver a escribir cuesta 1 marea.')}</em>}</div>}
        <div className="cnd-rack bal-cards" data-testid="cards">
          {p.cards.map((k, i) => <Plate key={`${k.claim}${k.slip ?? ''}`} n={i + 1} help={help} line={k.slip ? brokenLine(s.caseId, k.claim, k.slip) : balanceLine(s.caseId, k.claim)} data-kind={k.slip ? 'slip' : 'said'} data-action={k.claim} className={k.slip && p.slip ? 'bal-jammed' : ''} onClick={() => set(S.answer(s, i))} />)}
        </div>
        {!p.slip && <div className="cnd-actions"><Btn data-testid="later" onClick={() => set(S.back(s))}>{t('Leave it for later', 'Dejarlo para después')}</Btn></div>}
      </>
    );
  } else if (p.k === 'load') {
    const whole = S.whole(s);
    tip = c.only ? t('Touch the piece that goes there. Then pull the lever.', 'Toca la pieza que va ahí. Luego tira de la palanca.') : t('Touch a place and then the pieces that go there.', 'Toca un lugar y luego las piezas que van ahí.');
    body = (
      <>
        <div className="bal-places">
          {r.open.map((id) => { const on = inPlace(c.room, s.loading, id); return (
            <button key={id} type="button" data-place={id} aria-pressed={s.lit === id} disabled={!!moving} className={`bal-place${s.lit === id ? ' lit' : ''}`} onClick={() => { feedback.emit('select'); set(S.light(s, id)); }}>
              <b>{L(LOAD_TITLE[id])}</b><small>{L(plateOf(s.caseId, id))}</small><span>{Array.from({ length: c.room.places.find((x) => x.id === id)!.slots[1] }, (_, i) => <i key={i} className={on[i] ? 'full' : ''}>{on[i] && <PieceIcon id={on[i]} />}</i>)}</span>
            </button>); })}
        </div>
        {rack((id) => set(S.stow(s, id)), (id) => (s.loading[id] ? L(LOAD_TITLE[s.loading[id]]) : ''), (id) => (s.loading[id] ? 'on l' : ''))}
        <div className="cnd-actions bal-foot"><Heading>{L(story.goal)}</Heading><Btn data-testid="to-bench" disabled={!!moving} onClick={() => set(S.back(s))}>{t('Back to the scale', 'Volver a la balanza')}</Btn><Btn lit={!!whole} data-testid="pull" disabled={!whole || !!moving} silent onClick={onPull}>{t('Pull the lever', 'Tirar de la palanca')}</Btn></div>
      </>
    );
  } else if (p.k === 'refused') {
    const rows = worldLines(s.caseId, p.world), after = troubleLine(p.trouble);
    body = (
      <>
        <div className="bal-verdict bad" role="alert"><Heading>{t('Wait. The board doesn’t prove it yet.', 'Espera. El tablero todavía no lo prueba.')}</Heading><p>{t('Everything you wrote could be true and this could still happen:', 'Todo lo que escribiste puede ser verdad y aun así podría pasar esto:')}</p></div>
        <div className="bal-world" data-testid="world"><ul>{rows.map((x) => <li key={x.piece}><PieceIcon id={x.piece} /><span>{L(x.name)}</span> <strong>{L(x.kg)}</strong></li>)}</ul>{says(after)}</div>
        <div className="cnd-actions">{toLoad}{toBench}</div>
      </>
    );
  } else if (p.k === 'clash') {
    body = (
      <>
        <div className="bal-verdict bad" role="alert"><Heading>{p.lines.length > 1 ? t('These lines can’t all be true.', 'Estas líneas no pueden ser todas verdad.') : t('This line can’t be true.', 'Esta línea no puede ser verdad.')}</Heading><p>{p.lines.length > 1 ? t('Look at the scale next to each one. Cross one out or write it again.', 'Mira la balanza al lado de cada una. Tacha una o vuelve a escribirla.') : t('Look at the scale next to it. Cross it out or write it again.', 'Mira la balanza que tiene al lado. Táchala o vuelve a escribirla.')}</p></div>
        {board({ mark: p.lines })}<div className="cnd-actions">{toBench}</div>
      </>
    );
  } else if (p.k === 'sink') {
    const wrong = p.lines.map((i) => ({ i, said: s.entries[i].claim!, seen: s.review.find((x) => x.type === 'sense' && x.said === s.entries[i].claim) as { seen: string } | undefined }));
    body = moving === 'dive' ? <Heading>{t('Down it goes…', 'Allá va…')}</Heading> : (
      <>
        <div className="bal-verdict bad" role="alert">{says(troubleLine(p.trouble))}</div>
        <ul className="bal-wrong">{wrong.map((x) => <li key={x.i}><p><b>{t(`Line ${x.i + 1}`, `Línea ${x.i + 1}`)}</b> <s lang="en">{balanceLine(s.caseId, x.said).en}</s>{es(balanceLine(s.caseId, x.said))}</p>{x.seen && <p><small>{t('What you saw:', 'Lo que se vio:')}</small> <strong lang="en">{balanceLine(s.caseId, x.seen.seen).en}</strong>{es(balanceLine(s.caseId, x.seen.seen))}</p>}</li>)}</ul>
        <div className="cnd-actions">{toLoad}{toBench}</div>
      </>
    );
  }
  if (hint && !moving) tip = tx([hintLine(hint).en, hintLine(hint).es]); else if (!coach && !(p.k === 'say')) tip = '';
  const canUndo = S.canUndo(s) && !moving, ready = p.k === 'load' && !!S.whole(s);

  return (
    <section ref={box} className={`cnd-console bal-console p-${p.k}${jam || p.k === 'refused' || p.k === 'clash' || (p.k === 'sink' && !moving) ? ' flow-cut' : ready ? ' flow-amber' : ''}`} aria-label={t('The machine', 'La máquina')} data-phase={p.k} data-moving={moving ?? undefined}>
      <span className="cnd-side l" aria-hidden><i /></span><span className="cnd-side r" aria-hidden><i /></span>
      <div className="cnd-top">
        <div className="cnd-utils">
          <button type="button" className="cnd-util" data-testid="help" aria-pressed={help} onClick={() => { feedback.emit('select'); setHelp((h) => !h); }}><span className="bal-wide">{help ? 'Ocultar español' : 'Ayuda en español'}</span><span className="bal-tight">Español</span></button>
          <button type="button" className="cnd-util" data-testid="hint" disabled={p.k === 'say' || p.k === 'end' || !!moving} aria-pressed={!!hint} onClick={() => { feedback.emit('select'); onHint(!hint); }}>{t('Hint', 'Pista')}</button>
          <button type="button" className="cnd-util" data-testid="undo" disabled={!canUndo} onClick={() => { feedback.emit('select'); set(S.undo(s)); }}>{t('Undo', 'Deshacer')}{s.undosLeft !== null && ` (${s.undosLeft})`}</button>
        </div>
        {tip && <p className={`cnd-tip${hint ? ' hint' : ''}`} role="status">{tip}</p>}
      </div>
      <div className="bal-desk">
        <div ref={scroller} className="cnd-scroll"><div className="cnd-body">{body}<Meaning word={word} /></div></div>
        {p.k !== 'clash' && <aside className="bal-board" aria-label={t('The board', 'El tablero')}><h3>{t('The board', 'El tablero')}</h3>{board({ mark: p.k === 'sink' ? p.lines : hint && 'entry' in hint ? [hint.entry] : [] })}</aside>}
      </div>
    </section>
  );
}
