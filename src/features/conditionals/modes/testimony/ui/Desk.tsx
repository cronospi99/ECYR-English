/* The desk under the room. What it shows is what can be done now: ask, write down, tie two records, mark and seal, or read why it
   did not hold. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { t, tx } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Btn } from '../../../ui/bits';
import { Heading, Plate, Why } from '../../../ui/text';
import type { Line } from '../../../sentences';
import { nameOf, type Label } from '../people';
import * as S from '../session';
import { LABEL, SHORT, brokenLine, factLine, hintLine, recordLine, soLine, storyOf, twistLine, whyLine, worldLabels } from '../story';
import type { Speaking } from './voice';
import File from './File';
import { Ear, Face, Knot, Lock, Mark, Reel } from './Icons';
import { Meaning, Read } from './words';

interface Props {
  s: S.Session; set: (s: S.Session) => void; onSeal: () => void;
  /** The press is coming down: wait. */
  sealing: boolean;
  speaking: Speaking | null; onListen: (line: string) => void;
  hint: S.Hint | null; onHint: (on: boolean) => void;
  coach: boolean; blocked: boolean;
}
const L = (l: Line) => t(l.en, l.es), P = (w: readonly [string, string]): Line => ({ en: w[0], es: w[1] });

export default function Desk({ s, set, onSeal, sealing, speaking, onListen, hint, onHint, coach, blocked }: Props) {
  const [help, setHelp] = useState(false), [word, setWord] = useState<string | null>(null), box = useRef<HTMLElement>(null), scroller = useRef<HTMLDivElement>(null), desk = useRef<HTMLDivElement>(null);
  const p = s.phase, r = S.rules(s), c = r.def, story = storyOf(s.caseId), step = `${p.k}:${p.k === 'file' ? p.entry : ''}`, jam = p.k === 'file' ? p.slip : undefined;
  useEffect(() => { setWord(null); scroller.current?.scrollTo({ top: 0 }); desk.current?.scrollTo({ top: 0 }); box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }, [step]);
  useEffect(() => { if (jam) { scroller.current?.scrollTo({ top: 0, behavior: 'smooth' }); desk.current?.scrollTo({ top: 0, behavior: 'smooth' }); } }, [jam]);
  useEffect(() => {
    if (blocked) return;
    if (document.activeElement === document.body) box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key)) box.current?.querySelectorAll<HTMLButtonElement>('[data-card]')[Number(e.key) - 1]?.click(); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [blocked]);

  /** On a small screen the questions and the file are one long page: this goes to one or the other. */
  const jump = (k: 0 | 1) => { feedback.emit('hover'); const d = desk.current, f = d?.querySelector<HTMLElement>('.tes-folder'); d?.scrollTo({ top: k && f ? f.offsetTop - d.offsetTop - 2 : 0, behavior: 'smooth' }); };
  const first = p.k === 'desk' && !s.threads.length && s.entries.filter((e) => e.claim).length > 1;
  useEffect(() => { if (!first) return; const late = setTimeout(() => { const d = desk.current, f = d?.querySelector<HTMLElement>('.tes-folder'); if (d && f) d.scrollTo({ top: f.offsetTop - d.offsetTop - 2, behavior: 'smooth' }); }, 250); return () => clearTimeout(late); }, [first, s.entries]);

  const es = (l: Line) => help && <span className="cnd-sub" lang="es">{l.es}</span>, says = (l: Line, cls = '') => <p className={`cnd-sentence ${cls}`}><Read text={l.en} onWord={setWord} />{es(l)}</p>;
  const toDesk = (lit = true) => <Btn lit={lit} data-testid="to-desk" onClick={() => set(S.back(s))}>{t('Back to the desk', 'Volver al escritorio')}</Btn>, toJudge = (lit = false) => <Btn lit={lit} data-testid="to-judge" onClick={() => set(S.toJudge(s))}>{t('Change the marks', 'Cambiar las marcas')}</Btn>;
  /** What was really said in a record, next to what was written. */
  const wrongs = (list: readonly number[]) => <ul className="tes-wrong">{list.map((i) => { const e = s.entries[i], l = r.line(e.line); return (
    <li key={i}><Face who={l.by} /><div><p><b>{t(`Record ${i + 1}`, `Ficha ${i + 1}`)}</b> <s lang="en">{recordLine(s.caseId, e.claim!).en}</s></p><p><small>{t(`What ${nameOf(l.by)} really said:`, `Lo que ${nameOf(l.by)} dijo de verdad:`)}</small> <q lang="en">{l.quote[0]}</q>{es(P(l.quote))}</p><p className="tes-look">{L(twistLine(s.caseId, e.claim!))}</p></div><Btn data-testid="fix" data-fix={i} onClick={() => set(S.open(s, i))}>{t('Write again', 'Volver a escribir')} <small>{t('1 tide', '1 marea')}</small></Btn></li>); })}</ul>;
  const pairOf = (q: S.Pair) => <div className="tes-pair">{q.map((i, k) => { const e = s.entries[i]; return <div key={i} className="tes-card"><Face who={r.line(e.line).by} /><p><b lang="en">{recordLine(s.caseId, e.claim!).en}</b>{es(recordLine(s.caseId, e.claim!))}</p>{k === 0 && <Knot />}</div>; })}</div>;

  let tip = '', body: ReactNode = null, bar: ReactNode = null, aside = true;
  if (p.k === 'desk') {
    const pair = S.pairOf(s), done = pair && S.tied(s, ...pair), any = s.entries.some((e) => e.claim), two = s.entries.filter((e) => e.claim).length > 1;
    tip = !s.entries.length ? t('Touch a question to open that speaking tube. Listen well.', 'Toca una pregunta para abrir ese tubo. Escucha bien.') : two && !s.threads.length ? t('If two records can’t both be true, touch them in the file and tie them. New questions open.', 'Si dos fichas no pueden ser verdad a la vez, tócalas en el expediente y átalas. Se abren preguntas nuevas.') : s.threads.length ? t('Keep asking. When the file proves who lied, mark the witnesses.', 'Sigue preguntando. Cuando el expediente pruebe quién mintió, marca a los testigos.') : t('Ask somebody else. Maybe the stories don’t fit.', 'Pregúntale a otra persona. Quizá las historias no encajan.');
    body = (
      <div className={`tes-booths n${c.who.length}`}>
        {c.who.map((w) => { const lines = c.lines.filter((l) => l.by === w), seen = lines.filter((l) => S.stateOf(s, l) !== 'shut'), shut = lines.length - seen.length; return (
          <section key={w} className="tes-booth" data-booth={w} aria-label={nameOf(w)}>
            <h3><Face who={w} />{nameOf(w)}</h3>
            {seen.map((l) => { const heard = S.stateOf(s, l) === 'heard'; return (
              <button key={l.id} type="button" data-card={heard ? undefined : ''} data-ask={l.id} className={`tes-ask ${l.kind}${heard ? ' heard' : ''}`} disabled={sealing || heard} onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !heard) feedback.emit('hover'); }} onClick={() => { feedback.emit('select'); set(S.call(s, l.id)); }}>
                {l.kind === 'tape' && <Reel />}<span><span lang="en">{l.ask[0]}</span>{es(P(l.ask))}{heard ? <small>{t(`record ${s.entries.findIndex((e) => e.line === l.id) + 1}`, `ficha ${s.entries.findIndex((e) => e.line === l.id) + 1}`)}</small> : <small>{t('1 tide', '1 marea')}</small>}</span>
              </button>); })}
            {shut > 0 && <p className="tes-shut"><Lock />{seen.length ? t(`${shut} more, after a knot`, `${shut} más, tras un nudo`) : t('Opens after a knot', 'Se abre tras un nudo')}</p>}
          </section>); })}
      </div>
    );
    bar = <><div className="tes-jump" role="group" aria-label={t('Go to', 'Ir a')}><button type="button" className="cnd-util" onClick={() => jump(0)}>{t('Questions', 'Preguntas')}</button><button type="button" className="cnd-util" data-testid="jump-file" onClick={() => jump(1)}>{t('The file', 'El expediente')} ({s.entries.length})</button></div><Heading>{pair ? t(`Records ${pair[0] + 1} and ${pair[1] + 1}`, `Fichas ${pair[0] + 1} y ${pair[1] + 1}`) : L(story.goal)}</Heading><Btn lit={!!pair && !done} data-testid="tie" disabled={!pair || !!done} onClick={() => set(S.tie(s))}><Knot />{done ? t('Already tied', 'Ya están atadas') : t('Can’t both be true', 'No pueden ser verdad las dos')}</Btn><Btn data-testid="judge" lit={hint?.k === 'judge'} disabled={!any} onClick={() => set(S.toJudge(s))}>{t('Mark the witnesses', 'Marcar a los testigos')}</Btn></>;
  } else if (p.k === 'file') {
    const e = s.entries[p.entry], l = r.line(e.line), bad = p.slip ? brokenLine(s.caseId, p.cards[p.tried!]) : null, on = speaking?.line === l.id, away = c.known.includes('friday-dock');
    tip = t('What does the file have to say? One card has a grammar mistake, and only one of the others says the same as the witness.', '¿Qué debe decir el expediente? Una placa tiene un error de gramática, y solo una de las demás dice lo mismo que el testigo.');
    body = (
      <>
        <figure className={`tes-quote${on ? ' on' : ''}${l.kind === 'tape' ? ' tape' : ''}`} data-testid="quote"><Face who={l.by} big /><figcaption>{l.kind === 'tape' ? <><Reel /><span lang="en">{l.ask[0]}</span></> : <b>{nameOf(l.by)}</b>}{away && <em>{t('last Friday, at the dock', 'el viernes pasado, en el muelle')}</em>}</figcaption><blockquote><Read text={`“${l.quote[0]}”`} onWord={setWord} />{es(P(l.quote))}</blockquote><Btn className="tes-listen" silent data-testid="listen" aria-pressed={on} aria-label={t('Listen again', 'Oír otra vez')} onClick={() => onListen(l.id)}><Ear /><span>{t('Listen', 'Oír')}</span></Btn></figure>
        {bad ? <Why title={t('The typewriter jams.', 'La máquina de escribir se atasca.')} why={bad.why} /> : <div className="tes-asked"><Heading>{t('Write it in the file:', 'Escríbelo en el expediente:')}</Heading>{away && <span>{t('You write today, Monday, in the Records Room.', 'Tú escribes hoy, lunes, en la sala de archivos.')}</span>}{!e.due && <em>{t('A different record costs 1 tide.', 'Una ficha distinta cuesta 1 marea.')}</em>}<button type="button" className="cnd-util tes-later" data-testid="later" onClick={() => { feedback.emit('select'); set(S.back(s)); }}>{e.claim ? t('Leave it as it is', 'Dejarla como está') : t('Leave it for later', 'Dejarlo para después')}</button></div>}
        <div className="cnd-rack tes-cards" data-testid="cards">{p.cards.map((k, i) => <Plate key={`${k.told}:${k.form}:${k.slip ?? ''}`} n={i + 1} help={help} line={k.slip ? brokenLine(s.caseId, k) : recordLine(s.caseId, k)} data-kind={k.slip ? 'slip' : 'said'} data-action={String(k.told)} className={k.slip && p.slip ? 'tes-jammed' : ''} onClick={() => set(S.answer(s, i))} />)}</div>
      </>
    );
  } else if (p.k === 'clash') {
    const [a, b] = p.pair.map((i) => s.entries[i].line), open = p.opened.map((id) => r.line(id)); aside = false;
    body = <><div className="tes-verdict good"><Heading>{t('A contradiction!', '¡Una contradicción!')}</Heading>{says(whyLine(s.caseId, a, b))}{says(soLine(s.caseId, a, b), 'so')}</div>{pairOf(p.pair)}{open.length > 0 && <p className="tes-opened">{t('New questions:', 'Preguntas nuevas:')} {open.map((l) => <span key={l.id}><Face who={l.by} /><span lang="en">{l.ask[0]}</span></span>)}</p>}<div className="cnd-actions">{toDesk()}</div></>;
  } else if (p.k === 'loose') {
    aside = false; body = <><div className="tes-verdict bad" role="alert"><Heading>{t('The cord falls. Both can be true.', 'El cordón se suelta. Las dos pueden ser verdad.')}</Heading><p>{t('For example, this could have happened:', 'Por ejemplo, pudo pasar esto:')}</p>{says(factLine(s.caseId, p.world), 'so')}</div>{pairOf(p.pair)}<div className="cnd-actions">{toDesk()}</div></>;
  } else if (p.k === 'objection') {
    aside = false; body = <><div className="tes-verdict bad" role="alert"><Heading>{t('“Objection! I never said that!”', '«¡Protesto! ¡Yo nunca dije eso!»')}</Heading><p>{t('The drawer sticks: the file says it, but nobody said it.', 'El cajón se atasca: lo dice el expediente, pero nadie lo dijo.')}</p></div>{wrongs(p.wrong)}<div className="cnd-actions">{toDesk(false)}</div></>;
  } else if (p.k === 'judge') {
    const ok = S.allowed(s), full = S.complete(s);
    tip = t('Read the knots: who is in them? Then mark every witness.', 'Lee los nudos: ¿quién está en ellos? Después marca a cada testigo.');
    body = <div className="tes-marks"><Heading>{t('Who told the truth?', '¿Quién dijo la verdad?')}</Heading>{c.who.map((w) => <div key={w} role="group" aria-label={nameOf(w)} className="tes-judged" data-witness={w} style={{ '--n': c.labels.length } as CSSProperties}><span><Face who={w} /><b>{nameOf(w)}</b></span>{c.labels.map((k: Label) => <button key={k} type="button" data-mark={k} className={`tes-label ${k}`} aria-pressed={s.marks[w] === k} disabled={sealing} onClick={() => { feedback.emit('select'); set(S.mark(s, w, k)); }}><Mark label={k} />{L(SHORT[k])}</button>)}</div>)}</div>;
    bar = <><p className={`tes-note${ok ? '' : ' bad'}`} role="status">{ok ? '' : c.labels.includes('slow') ? t('Only one is lying and only one has the slow watch.', 'Solo una persona miente y solo una tiene el reloj atrasado.') : t('Only one of them is lying.', 'Solo una persona miente.')}</p><Btn data-testid="to-desk" disabled={sealing} onClick={() => set(S.back(s))}>{t('Back to the desk', 'Volver al escritorio')}</Btn><Btn lit={full && ok} silent data-testid="seal" disabled={!full || !ok || sealing} onClick={onSeal}>{t('Seal the file', 'Sellar el expediente')}</Btn></>;
  } else if (p.k === 'refused') {
    aside = false; body = <><div className="tes-verdict bad" role="alert"><Heading>{t('Wait. The file doesn’t prove it yet.', 'Espera. El expediente todavía no lo prueba.')}</Heading><p>{t('Everything you wrote could be true and this could still be the story:', 'Todo lo que escribiste puede ser verdad y aun así la historia podría ser esta:')}</p></div><div className="tes-world" data-testid="world"><ul>{worldLabels(s.caseId, p.world).map((x) => <li key={x.who} className={x.label}><Mark label={x.label} /><Face who={x.who} /><span lang="en">{nameOf(x.who)} {LABEL[x.label].en}</span>{es({ en: '', es: `${nameOf(x.who)} ${LABEL[x.label].es}` })}</li>)}</ul>{says(factLine(s.caseId, p.world))}</div><div className="cnd-actions">{toJudge()}{toDesk()}</div></>;
  } else if (p.k === 'against') {
    aside = false; body = <><div className="tes-verdict bad" role="alert"><Heading>{p.marked ? t('With these marks, this can’t be.', 'Con estas marcas, esto no puede ser.') : t('These records can’t all be right, whoever lied.', 'Estas fichas no pueden estar todas bien, mienta quien mienta.')}</Heading><p>{p.marked ? t('Read these records again. Which mark is wrong?', 'Lee otra vez estas fichas. ¿Qué marca está mal?') : t('One of them doesn’t say what the witness said. Listen again: it’s free.', 'Una de ellas no dice lo que dijo el testigo. Escucha otra vez: es gratis.')}</p></div>{p.marked && <p className="tes-marked">{c.who.map((w) => <span key={w} className={s.marks[w]}><Mark label={s.marks[w]!} />{nameOf(w)}</span>)}</p>}<File s={s} help={help} set={set} only={p.lines} /><div className="cnd-actions">{toJudge(p.marked)}{toDesk(!p.marked)}</div></>;
  } else if (p.k === 'sink') {
    aside = false; body = <><div className="tes-verdict bad" role="alert"><Heading>{t('The seal stops half way.', 'El sello se queda a medio camino.')}</Heading><p>{t('The marks are right, but the file says something that nobody said.', 'Las marcas están bien, pero el expediente dice algo que nadie dijo.')}</p></div>{wrongs(p.lines)}<div className="cnd-actions">{toDesk(false)}</div></>;
  }
  if (sealing) { body = <Heading>{t('The press comes down…', 'Baja la prensa…')}</Heading>; bar = null; aside = false; }
  if (hint && !sealing) tip = tx([hintLine(hint).en, hintLine(hint).es]); else if (!coach && p.k !== 'file' || sealing) tip = '';
  const canUndo = S.canUndo(s) && !sealing, mark = hint && 'entry' in hint ? [hint.entry] : [];

  return (
    <section ref={box} className={`cnd-console tes-console p-${p.k}${jam || ['refused', 'against', 'sink', 'objection', 'loose'].includes(p.k) ? ' flow-cut' : p.k === 'judge' && S.complete(s) ? ' flow-amber' : ''}`} aria-label={t('The desk', 'El escritorio')} data-phase={p.k} data-moving={sealing || undefined}>
      <span className="cnd-side l" aria-hidden><i /></span><span className="cnd-side r" aria-hidden><i /></span>
      <div className="cnd-top">
        <div className="cnd-utils">
          <button type="button" className="cnd-util" data-testid="help" aria-pressed={help} onClick={() => { feedback.emit('select'); setHelp((h) => !h); }}><span className="tes-wide">{help ? 'Ocultar español' : 'Ayuda en español'}</span><span className="tes-tight">Español</span></button>
          <button type="button" className="cnd-util" data-testid="hint" disabled={p.k === 'file' || p.k === 'end' || sealing} aria-pressed={!!hint} onClick={() => { feedback.emit('select'); onHint(!hint); }}>{t('Hint', 'Pista')}</button>
          <button type="button" className="cnd-util" data-testid="undo" disabled={!canUndo} onClick={() => { feedback.emit('select'); set(S.undo(s)); }}>{t('Undo', 'Deshacer')}{s.undosLeft !== null && ` (${s.undosLeft})`}</button>
        </div>
        {tip && <p className={`cnd-tip${hint ? ' hint' : ''}`} role="status">{tip}</p>}
      </div>
      <div ref={desk} className={`tes-desk${aside ? '' : ' one'}`}>
        <div ref={scroller} className="cnd-scroll"><div className="cnd-body">{body}<Meaning word={word} /></div></div>
        {aside && <aside className="tes-folder" aria-label={t('The file', 'El expediente')}><h3>{t('The file', 'El expediente')}</h3><File s={s} help={help} set={set} mark={mark} /></aside>}
      </div>
      {bar && <div className="tes-bar">{bar}</div>}
    </section>
  );
}
