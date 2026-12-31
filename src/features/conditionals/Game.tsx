/* Screens of the conditionals prototype. No router and no login: the route page
   and the stand-alone file both mount this component. */
import { Component, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { setGameLang, t, tx, useGameLang } from '@/lib/gameLang';
import { KINDS, total, wayKey, zero, type DifficultyId } from './rules';
import { experiments, GLOSSARY, PEOPLE, whatIf, type Line } from './sentences';
import * as S from './session';
import { LIGHTS, toScene, touches, type Pick, type ViewProps } from './view';
import View2D from './View2D';
import './conditionals.css';

const View3D = lazy(() => import('./View3D'));

const read = <T,>(key: string, fallback: T): T => {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? fallback; } catch { return fallback; }
};
const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
};

function hasWebGL() {
  try {
    if (new URLSearchParams(location.search).get('view') === '2d') return false;
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/** If the 3D file cannot be loaded or crashes, the game goes on with the sketch. */
class Fallback extends Component<{ to: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.to : this.props.children; }
}

function Scene(props: ViewProps) {
  const [webgl, setWebgl] = useState(hasWebGL);
  const sketch = <View2D {...props} />;
  if (!webgl) return sketch;
  return (
    <Fallback to={sketch}>
      <Suspense fallback={sketch}>
        <View3D {...props} onFail={() => setWebgl(false)} />
      </Suspense>
    </Fallback>
  );
}

const DIFFICULTY: Record<DifficultyId, { name: [string, string]; level: string; text: [string, string] }> = {
  easy: { name: ['Easy', 'Fácil'], level: 'A2', text: ['4 people. Zero and first conditionals. You can undo crossings.', '4 personas. Zero y first conditional. Puedes deshacer viajes.'] },
  medium: { name: ['Medium', 'Medio'], level: 'A2–B1', text: ['6 people. Adds "What if…?" (second), "unless" and "provided that".', '6 personas. Añade "What if…?" (second), "unless" y "provided that".'] },
  hard: { name: ['Hard', 'Difícil'], level: 'B1–C1', text: ['Three cases, one rope. Going back in time (third), mixed, inversions and a safety rule on both banks.', 'Tres casos, una sola cuerda. Volver en el tiempo (third), mixed, inversiones y una regla en las dos orillas.'] },
};
const waysKey = (d: DifficultyId, variant: number) => `conditionals:ways:${d}${d === 'hard' ? `:${variant}` : ''}`;
const knownKey = (d: DifficultyId) => `conditionals:known:${d}`;
const wayName = (w: string, d: DifficultyId) => {
  const guide = w[1] === 'G' ? t('guide rope', 'cuerda guía') : t('no guide rope', 'sin cuerda guía');
  return d === 'easy' ? guide : `${w[0] === 'R' ? t('strong raft', 'balsa reforzada') : t('basic raft', 'balsa sin reforzar')} + ${guide}`;
};
const open_ = (d: DifficultyId, variant: number, quick: boolean) =>
  S.newSession(d, Math.random, { variant, quick, known: read<string[]>(knownKey(d), []) });

export default function Game({ onExit }: { onExit?: () => void }) {
  useGameLang();
  const [session, setSession] = useState<S.Session | null>(null);
  const [run, setRun] = useState(0);
  const start = (d: DifficultyId, variant = 0, quick = false) => {
    setRun((n) => n + 1);
    setSession(open_(d, variant, quick));
  };
  return session
    ? <Play key={run} session={session} setSession={setSession} restart={start} />
    : <Menu start={start} onExit={onExit} />;
}

function LangSwitch() {
  const lang = useGameLang();
  return (
    <div role="group" aria-label={t('Interface language', 'Idioma de la interfaz')} className="cnd-lang">
      {(['en', 'es'] as const).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => setGameLang(l)}>{l.toUpperCase()}</button>
      ))}
    </div>
  );
}

function Menu({ start, onExit }: { start: (d: DifficultyId, variant?: number) => void; onExit?: () => void }) {
  const found = (d: DifficultyId, v: number) => read<string[]>(waysKey(d, v), []).length;
  return (
    <main className="cnd cnd-menu">
      <div className="cnd-menu-box">
        <div className="cnd-row cnd-spread">
          {onExit ? <button type="button" className="cnd-btn" onClick={onExit}>{t('Exit', 'Salir')}</button> : <span />}
          <LangSwitch />
        </div>
        <h1>Conditionals prototype</h1>
        <p>{t('A broken bridge, a fast river and people who must get across. The world obeys your sentences: spend as few tides as you can.',
          'Un puente roto, un río con fuerza y gente que tiene que cruzar. El mundo obedece tus oraciones: gasta las menos mareas posibles.')}</p>
        <div className="cnd-levels">
          {(Object.keys(DIFFICULTY) as DifficultyId[]).map((d) => {
            const head = (
              <span>
                <strong>{tx(DIFFICULTY[d].name)}</strong> <small>{DIFFICULTY[d].level}</small>
                <span className="cnd-sub">{tx(DIFFICULTY[d].text)}</span>
                {S.caseCount(d) === 1 && <span className="cnd-sub">{t('Ways found', 'Formas encontradas')}: {found(d, 0)}/{S.rulesFor(d).ways().length}</span>}
              </span>
            );
            if (S.caseCount(d) === 1)
              return <button key={d} type="button" className="cnd-card" data-level={d} onClick={() => start(d)}>{head}</button>;
            return (
              <div key={d} className="cnd-card cnd-group" data-level={d}>
                {head}
                <div className="cnd-row">
                  {Array.from({ length: S.caseCount(d) }, (_, v) => (
                    <button key={v} type="button" className="cnd-btn" data-case={v} onClick={() => start(d, v)}>
                      {t('Case', 'Caso')} {v + 1}{found(d, v) > 0 && ' ✓'}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}

/** A sentence whose hard words can be tapped for a short meaning. */
function En({ text, onWord }: { text: string; onWord: (w: string) => void }) {
  return (
    <span lang="en">
      {text.split(/\b(gates?|cranks?|rafts?|planks|banks?|current|drifts?|drifted|nets?|tides?)\b/i).map((part, i) =>
        i % 2 ? (
          <span key={i} className="cnd-word" role="button" tabIndex={0} onClick={() => onWord(rootOf(part))}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onWord(rootOf(part)); } }}>{part}</span>
        ) : part,
      )}
    </span>
  );
}
const rootOf = (w: string) => {
  const x = w.toLowerCase();
  if (x in GLOSSARY) return x;
  return x === 'drifted' ? 'drift' : x.replace(/s$/, '');
};

interface PlayProps {
  session: S.Session;
  setSession: (s: S.Session | null) => void;
  restart: (d: DifficultyId, variant?: number, quick?: boolean) => void;
}

function Play({ session: s, setSession, restart }: PlayProps) {
  const rules = S.rules(s);
  const [help, setHelp] = useState(false);
  const [pointed, setPointed] = useState<S.Session['offered'][number] | 'board' | null>(null);
  const [word, setWord] = useState<string | null>(null);
  const [words, setWords] = useState<string[]>([]);
  const [coach, setCoach] = useState(() => !read('conditionals:tutorial', false));
  const notes = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const phaseKey = `${s.phase.k}:${'i' in s.phase ? s.phase.i : ''}:${s.history.length}:${s.phase.k === 'cross' && s.phase.prompt ? 'q' : ''}:${s.phase.k === 'whatif' ? s.phase.pick ?? '' : ''}`;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('reduce-motion');

  // New question: top of the panel, focus on its title, Spanish help closed again.
  useEffect(() => {
    setHelp(false);
    setPointed(null);
    setWord(null);
    panel.current?.scrollTo({ top: 0 });
    panel.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }, [phaseKey]);

  // Keys 1-4 pick the cards.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || notes.current?.open || !/^[1-4]$/.test(e.key)) return;
      panel.current?.querySelectorAll<HTMLButtonElement>('[data-card]')[Number(e.key) - 1]?.click();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The words of this screen that have a short meaning, offered as buttons.
  useLayoutEffect(() => {
    const text = [...(panel.current?.querySelectorAll('[lang="en"]') ?? [])].map((e) => e.textContent).join(' ').toLowerCase();
    const found = Object.keys(GLOSSARY).filter((w) => new RegExp(`\\b${w}(s|ed)?\\b`).test(text));
    setWords((old) => (old.join() === found.join() ? old : found));
  });

  useEffect(() => { write(knownKey(s.difficulty), s.known); }, [s.known, s.difficulty]);

  const firstFeedback = s.phase.k === 'feedback';
  useEffect(() => {
    if (firstFeedback) write('conditionals:tutorial', true);
  }, [firstFeedback]);
  useEffect(() => {
    if (coach && s.history.length > 1) setCoach(false);
  }, [coach, s.history.length]);

  const ended = s.phase.k === 'end';
  useEffect(() => {
    if (!ended) return;
    const key = waysKey(s.difficulty, s.variant);
    const found = read<string[]>(key, []);
    const now = wayKey(s.state);
    if (!found.includes(now)) write(key, [...found, now]);
  }, [ended, s.difficulty, s.variant, s.state]);

  const tip = !coach || (s.phase.k === 'predict' && s.phase.failed) ? null
    : s.phase.k === 'plan' ? t('1/3 · Pick a condition: what will you try?', '1/3 · Elige una condición: ¿qué vas a intentar?')
    : s.phase.k === 'predict' ? t('2/3 · Predict the result. Watch the verb form.', '2/3 · Predice el resultado. Cuida la forma del verbo.')
    : s.phase.k === 'feedback' ? t('3/3 · Each action costs tides (turns) and the water rises. Fewer tides, more stars.', '3/3 · Cada acción gasta mareas (turnos) y el agua sube. Menos mareas, más estrellas.')
    : null;

  const lights = pointed ? LIGHTS[pointed] : s.phase.k === 'predict' ? LIGHTS[s.phase.action] : [];
  const load = s.phase.k === 'cross' ? s.phase.load : zero();
  const onPick = (pick: Pick) => {
    if (pick.type === 'person') {
      const { kind, index } = pick;
      const side = index < s.state.far[kind] ? 1 : 0;
      if (s.phase.k === 'cross' && side === s.state.raftSide) setSession(S.toggleRider(s, kind, side ? index : index - s.state.far[kind]));
      return;
    }
    if (s.phase.k !== 'plan') return;
    const options = [...s.offered, ...(rules.canBoard(s.state) ? ['board' as const] : [])].filter((o) => touches(o, pick.target));
    if (!options.length) return;
    const card = panel.current?.querySelector<HTMLButtonElement>(`[data-action="${options[0]}"]`);
    if (options.length === 1) card?.click();
    else card?.focus();
  };

  return (
    <main className="cnd cnd-play">
      <header className="cnd-bar">
        <button type="button" className="cnd-btn" onClick={() => setSession(null)}>{t('Menu', 'Menú')}</button>
        <div className="cnd-title">
          <h1>Conditionals prototype</h1>
          <span>{tx(DIFFICULTY[s.difficulty].name)}{s.difficulty === 'hard' && ` · ${t('Case', 'Caso')} ${s.variant + 1}`}</span>
        </div>
        <div className="cnd-tides" aria-live="polite" title={t('Tides used', 'Mareas gastadas')}>
          <strong data-testid="tides">{s.state.tides}</strong> {s.state.tides === 1 ? t('tide', 'marea') : t('tides', 'mareas')}
        </div>
        <button type="button" className="cnd-btn" onClick={() => notes.current?.showModal()}>
          {t('Notebook', 'Cuaderno')} ({s.laws.length + s.review.length})
        </button>
        <LangSwitch />
      </header>

      <section className="cnd-stage">
        <Scene scene={toScene(s.state, rules.def.people, rules.seats(s.state), load)} event={s.event} holo={s.holo} reducedMotion={reducedMotion} lights={lights} onPick={onPick} />
        <div className="cnd-legend">
          {KINDS.map((k) => <span key={k}><i className={`cnd-dot cnd-${k}`} />{tx(PEOPLE[k].chip)}</span>)}
        </div>
      </section>

      <section className="cnd-panel" ref={panel}>
        {tip && <p className="cnd-tip">{tip}</p>}
        <Panel s={s} set={setSession} help={help} toggleHelp={() => setHelp((h) => !h)} restart={restart} point={setPointed} onWord={setWord} pointed={pointed} />
        {words.length > 0 && (
          <div className="cnd-words" aria-label={t('Words', 'Palabras')}>
            {words.map((w) => <button key={w} type="button" aria-pressed={word === w} onClick={() => setWord(word === w ? null : w)}>{w}</button>)}
          </div>
        )}
        {word && GLOSSARY[word] && (
          <p className="cnd-gloss" role="status"><strong lang="en">{word}</strong>: <span lang="en">{GLOSSARY[word].en}</span>{help && ` · ${GLOSSARY[word].es}`}</p>
        )}
      </section>

      <dialog ref={notes} className="cnd-notes" aria-labelledby="cnd-notes-title">
        <h2 id="cnd-notes-title">{t('Notebook', 'Cuaderno')}</h2>
        <h3>Laws</h3>
        {s.laws.length === 0 && <p>{t('No laws yet: try things out.', 'Aún no hay leyes: experimenta.')}</p>}
        <ul>{S.notebook(s).map((l) => <li key={l.en} lang="en">{l.en}<details><summary>ES</summary>{l.es}</details></li>)}</ul>
        <h3>{t('Corrected sentences', 'Oraciones corregidas')}</h3>
        <ReviewList s={s} />
        <form method="dialog"><button className="cnd-btn cnd-primary">{t('Close', 'Cerrar')}</button></form>
      </dialog>
    </main>
  );
}

function ReviewList({ s }: { s: S.Session }) {
  if (!s.review.length) return <p>{t('Nothing to review so far.', 'Nada que repasar por ahora.')}</p>;
  return (
    <>
      {(['form', 'prediction'] as const).map((type) => {
        const list = s.review.filter((r) => r.type === type);
        if (!list.length) return null;
        return (
          <div key={type} data-review={type}>
            <h4>{type === 'form' ? t('Verb form', 'Forma del verbo') : t('Prediction', 'Predicción')}</h4>
            <ul>
              {list.map((r) => (
                <li key={r.said} lang="en"><s>{r.said}</s><br />{r.right}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}

interface PanelProps {
  s: S.Session;
  set: (s: S.Session | null) => void;
  help: boolean;
  toggleHelp: () => void;
  restart: (d: DifficultyId, variant?: number, quick?: boolean) => void;
  point: (o: S.Session['offered'][number] | 'board' | null) => void;
  pointed: S.Session['offered'][number] | 'board' | null;
  onWord: (w: string) => void;
}

const Title = ({ children }: { children: ReactNode }) => <h2 tabIndex={-1}>{children}</h2>;

type CardProps = { n: number; line: Line; help: boolean; onClick: () => void; tag?: string; 'data-kind'?: string; 'data-action'?: string; onMouseEnter?: () => void; onMouseLeave?: () => void; onFocus?: () => void; onBlur?: () => void };
function Card({ n, line, help, onClick, tag, ...rest }: CardProps) {
  return (
    <button type="button" className="cnd-card" data-card onClick={onClick} {...rest}>
      <b aria-hidden>{n}</b>
      <span>
        <span lang="en">{line.en}</span>
        {help && line.es && <span className="cnd-sub" lang="es">{line.es}</span>}
        {tag && <span className="cnd-tag">{tag}</span>}
      </span>
    </button>
  );
}

function Why({ why }: { why?: readonly [string, string] }) {
  if (!why) return null;
  return <p className="cnd-why" role="alert"><strong>{t('The machine jams.', 'La máquina se atasca.')}</strong> {tx(why)}</p>;
}

function Panel({ s, set, help, toggleHelp, restart, point, pointed, onWord }: PanelProps) {
  const rules = S.rules(s);
  const p = s.phase;
  const aim = (o: S.Session['offered'][number] | 'board') => ({
    onMouseEnter: () => point(o), onMouseLeave: () => point(null), onFocus: () => point(o), onBlur: () => point(null),
  });
  const helpButton = (
    <button type="button" className="cnd-link" aria-pressed={help} onClick={toggleHelp}>
      {help ? 'Ocultar ayuda' : 'Ayuda en español'}
    </button>
  );

  if (p.k === 'plan') {
    const board = rules.canBoard(s.state);
    return (
      <>
        {p.last && <p className="cnd-sentence cnd-small"><En text={p.last.en} onWord={onWord} />{help && <span className="cnd-sub" lang="es">{p.last.es}</span>}</p>}
        {p.note && <p className="cnd-sub">{tx(p.note)}</p>}
        <Title>{s.offered.length ? t('What will you try?', '¿Qué vas a intentar?') : t('Ready to cross', 'Listos para cruzar')}</Title>
        <div className="cnd-cards">
          {s.offered.map((id, i) => {
            const c = S.condOf(s.difficulty, id);
            return <Card key={id} n={i + 1} help={help} data-action={id} {...aim(id)} line={{ en: `${c.en}, …`, es: `${c.es}, …` }}
              tag={S.isKnown(s, id) ? t('✓ you know this one: one tap does it', '✓ ya la sabes: se hace con un toque') : undefined} onClick={() => set(S.chooseCondition(s, id))} />;
          })}
          {board && (
            <button type="button" className="cnd-card cnd-raft" data-card data-action="board" data-aim={pointed === 'board'} {...aim('board')} onClick={() => set(S.goToRaft(s))}>
              <b aria-hidden>{s.offered.length + 1}</b>
              <span>{t('Go to the raft and start crossing', 'Ir a la balsa y empezar a cruzar')}</span>
            </button>
          )}
        </div>
        <div className="cnd-row">
          {rules.def.whatIfs > 0 && (
            <button type="button" className="cnd-btn cnd-whatif" disabled={!S.canAsk(s)} onClick={() => set(S.openWhatIf(s))}>
              What if…? ({s.whatIfs})
            </button>
          )}
          {helpButton}
        </div>
      </>
    );
  }

  if (p.k === 'predict') {
    return (
      <>
        <Title><En text={`${p.cond.en}, …`} onWord={onWord} /></Title>
        {help && <p className="cnd-sub">{p.cond.es}, …</p>}
        <Why why={p.why} />
        <div className="cnd-cards">
          {p.cards.map((c, i) => (
            <Card key={c.line.en} n={i + 1} help={help} data-kind={c.kind} line={{ en: `… ${c.line.en}.`, es: `… ${c.line.es}.` }} onClick={() => set(S.predict(s, i))} />
          ))}
        </div>
        <div className="cnd-row">
          {!p.failed && <button type="button" className="cnd-btn" onClick={() => set(S.cancelCondition(s))}>{t('Back', 'Volver')}</button>}
          {helpButton}
        </div>
      </>
    );
  }

  if (p.k === 'feedback') {
    return (
      <>
        <Title>{p.crossed ? t('That’s not what happened', 'Eso no fue lo que pasó') : p.stumble ? t('Something went wrong', 'Algo salió mal') : t('Done', 'Hecho')}</Title>
        {p.crossed && <p className="cnd-crossed" lang="en"><s>{p.crossed}</s></p>}
        {p.sentence && <p className="cnd-sentence"><En text={p.sentence.en} onWord={onWord} /></p>}
        {help && p.sentence && <p className="cnd-sub">{p.sentence.es}</p>}
        {p.note && <p>{tx(p.note)}</p>}
        <div className="cnd-row">
          {S.canExplain(s) && (
            <button type="button" className="cnd-btn cnd-whatif" data-testid="explain" onClick={() => set(S.explain(s))}>
              {t('Explain why and go back', 'Explicar la causa y volver')}
            </button>
          )}
          <button type="button" className="cnd-btn cnd-primary" data-testid="continue" onClick={() => set(S.proceed(s))}>{t('Continue', 'Continuar')}</button>
          {p.sentence && helpButton}
        </div>
      </>
    );
  }

  if (p.k === 'cause') {
    return (
      <>
        <Title>{t('Why did it happen?', '¿Por qué pasó?')}</Title>
        {p.why && (
          <p className="cnd-why" role="alert">
            <strong>{t('Not quite.', 'No del todo.')}</strong> {tx(p.why)}
          </p>
        )}
        <div className="cnd-cards">
          {p.cards.map((c, i) => <Card key={c.line.en} n={i + 1} help={help} data-kind={c.kind} line={c.line} onClick={() => set(S.answerCause(s, i))} />)}
        </div>
        <div className="cnd-row">
          <button type="button" className="cnd-btn" onClick={() => set(S.skipCause(s))}>{t('Leave it and go on', 'Dejarlo así y seguir')}</button>
          {helpButton}
        </div>
      </>
    );
  }

  if (p.k === 'experiment') {
    const e = experimentsOf(s)[p.i];
    const yes = p.cards.find((c) => c.kind === 'yes')!.line.en;
    return (
      <>
        <Title>{t('Before the trip: find the law', 'Antes del viaje: descubre la ley')} ({p.i + 1}/{experimentsOf(s).length})</Title>
        {!p.ran ? (
          <button type="button" className="cnd-btn cnd-primary" data-testid="experiment" onClick={() => set(S.runExperiment(s))}>{tx(e.button)}</button>
        ) : (
          <>
            {e.note && <p>{tx(e.note)}</p>}
            <p className="cnd-sentence"><En text={e.frame.en.replace('___', p.solved ? yes : '___')} onWord={onWord} /></p>
            {help && <p className="cnd-sub">{e.frame.es}</p>}
            <Why why={p.why} />
            {p.solved ? (
              <div className="cnd-row">
                <button type="button" className="cnd-btn cnd-primary" data-testid="continue" onClick={() => set(S.nextExperiment(s))}>{t('Write it down and go on', 'Anotar y seguir')}</button>
              </div>
            ) : (
              <div className="cnd-cards">
                {p.cards.map((c, i) => <Card key={c.line.en} n={i + 1} help={false} data-kind={c.kind} line={c.line} onClick={() => set(S.answerExperiment(s, i))} />)}
              </div>
            )}
            {helpButton}
          </>
        )}
      </>
    );
  }

  if (p.k === 'cross') return <Crossing s={s} set={set} help={help} helpButton={helpButton} onWord={onWord} />;

  if (p.k === 'whatif') {
    const slow = s.state.vars.current === 'slow';
    const picked = p.pick ? whatIf(p.pick, slow) : null;
    return (
      <>
        <Title><En text={picked ? `${picked.cond.en}, …` : 'What if…?'} onWord={onWord} /></Title>
        {help && picked && <p className="cnd-sub">{picked.cond.es}, …</p>}
        {!picked && (
          <div className="cnd-cards">
            {S.whatIfChoices(s).slice(0, 4).map((id, i) => {
              const c = whatIf(id, slow).cond;
              return <Card key={id} n={i + 1} help={help} line={{ en: `${c.en}, …`, es: `${c.es}, …` }} onClick={() => set(S.pickWhatIf(s, id))} />;
            })}
          </div>
        )}
        {picked && !p.shown && (
          <>
            <Why why={p.why} />
            <div className="cnd-cards">
              {p.cards!.map((c, i) => <Card key={c.line.en} n={i + 1} help={help} data-kind={c.kind} line={{ en: `… ${c.line.en}.`, es: `… ${c.line.es}.` }} onClick={() => set(S.answerWhatIf(s, i))} />)}
            </div>
          </>
        )}
        {picked && p.shown && (
          <>
            <p className="cnd-sentence cnd-holo"><En text={`${picked.cond.en}, ${picked.yes.en}.`} onWord={onWord} /></p>
            {help && <p className="cnd-sub">{picked.cond.es}, {picked.yes.es}.</p>}
            <p>{tx(S.whatIfFacts(s, p.pick!))}</p>
            <p className="cnd-sub">{t('This is only imaginary: it didn’t cost any tides.', 'Es solo imaginario: no costó mareas.')}</p>
          </>
        )}
        <div className="cnd-row">
          <button type="button" className="cnd-btn" data-testid="close-whatif" onClick={() => set(S.closeWhatIf(s))}>{t('Back to reality', 'Volver a la realidad')}</button>
          {helpButton}
        </div>
      </>
    );
  }

  return <End s={s} set={set} restart={restart} help={help} onWord={onWord} />;
}

const experimentsOf = (s: S.Session) => experiments(s.difficulty);

function Crossing({ s, set, help, helpButton, onWord }: { s: S.Session; set: (s: S.Session) => void; help: boolean; helpButton: ReactNode; onWord: (w: string) => void }) {
  const rules = S.rules(s);
  const p = s.phase as Extract<S.Phase, { k: 'cross' }>;
  const bank = rules.here(s.state);
  const seats = rules.seats(s.state);
  const cost = rules.tripCost(s.state);
  const full = total(p.load) >= seats;
  const hint = S.hint(s);

  if (p.prompt) {
    const q = p.prompt;
    return (
      <>
        <Title>{t('New situation: complete the sentence', 'Situación nueva: completa la oración')}</Title>
        <p className="cnd-sentence"><En text={q.frame.en} onWord={onWord} /></p>
        {help && <p className="cnd-sub">{q.frame.es}</p>}
        <Why why={q.why} />
        <div className="cnd-cards">
          {q.cards.map((c, i) => <Card key={c.line.en} n={i + 1} help={false} data-kind={c.kind} line={c.line} onClick={() => set(S.answerTrip(s, i))} />)}
        </div>
        {helpButton}
      </>
    );
  }
  return (
    <>
      <Title>{s.state.raftSide === 0 ? t('Who crosses?', '¿Quién cruza?') : t('Who goes back?', '¿Quién vuelve?')}</Title>
      <p className="cnd-sub">
        {t(`Far bank: ${total(s.state.far)}/${total(rules.def.people)} · seats: ${seats} · this crossing: ${cost} tide${cost > 1 ? 's' : ''}`,
          `Otra orilla: ${total(s.state.far)}/${total(rules.def.people)} · puestos: ${seats} · este viaje: ${cost} marea${cost > 1 ? 's' : ''}`)}
      </p>
      {p.message && (
        <p className="cnd-sentence cnd-small">
          <En text={p.message.en} onWord={onWord} />
          {help && <span className="cnd-sub" lang="es">{p.message.es}</span>}
        </p>
      )}
      {p.note && <p className="cnd-why" role="status">{tx(p.note)}</p>}
      {hint && <p className="cnd-tip" data-testid="hint"><En text={hint.en} onWord={onWord} />{help && <span className="cnd-sub" lang="es">{hint.es}</span>}</p>}
      <div className="cnd-chips" role="group" aria-label={t('People on this bank', 'Personas en esta orilla')}>
        {KINDS.flatMap((k) =>
          Array.from({ length: bank[k] }, (_, i) => (
            <button key={`${k}${i}`} type="button" className="cnd-chip" data-kind-person={k} aria-pressed={i < p.load[k]}
              disabled={i >= p.load[k] && full} onClick={() => set(S.toggleRider(s, k, i))}>
              <i className={`cnd-dot cnd-${k}`} />{tx(PEOPLE[k].chip)}
            </button>
          )),
        )}
      </div>
      <div className="cnd-row">
        <button type="button" className="cnd-btn cnd-primary" data-testid="cross" disabled={total(p.load) === 0} onClick={() => set(S.cross(s))}>
          {s.state.raftSide === 0 ? t('Cross', 'Cruzar') : t('Go back', 'Volver a cruzar')} ({total(p.load)}/{seats})
        </button>
        {rules.def.undoTrips && (
          <button type="button" className="cnd-btn" data-testid="undo" disabled={!S.canUndoTrip(s)} onClick={() => set(S.undoTrip(s))}>{t('Undo last trip', 'Deshacer viaje')}</button>
        )}
        {S.canRush(s) && (
          <button type="button" className="cnd-btn cnd-whatif" data-testid="rush" onClick={() => set(S.rush(s))}>{t('Let them finish', 'Que terminen solos')}</button>
        )}
        {S.canRecall(s) && (
          <button type="button" className="cnd-btn cnd-recall" data-testid="recall" onClick={() => set(S.recall(s))}>{t('Call everyone back (you get the crossing tides back)', 'Traer a todos de vuelta (recuperas las mareas del cruce)')}</button>
        )}
        {rules.inPreparation(s.state) && (
          <button type="button" className="cnd-btn" data-testid="prepare" onClick={() => set(S.backToPlan(s))}>{t('Prepare more', 'Seguir preparando')}</button>
        )}
        {(p.message || hint) && helpButton}
      </div>
    </>
  );
}

interface EndProps {
  s: S.Session;
  set: (s: S.Session | null) => void;
  restart: PanelProps['restart'];
  help: boolean;
  onWord: (w: string) => void;
}

function End({ s, set, restart, help, onWord }: EndProps) {
  const rules = S.rules(s);
  const stars = rules.stars(s.state.tides);
  const way = wayKey(s.state);
  const all = rules.ways();
  const found = new Set([...read<string[]>(waysKey(s.difficulty, s.variant), []), way]);
  const e = s.phase.k === 'end' ? s.phase.epilogue : undefined;
  const cases = S.caseCount(s.difficulty);
  const nextCase = (s.variant + 1) % cases;
  return (
    <>
      <Title>{t('Everybody got across!', '¡Todos cruzaron!')}</Title>
      <p className="cnd-stars" aria-label={`${stars} / 3 ${t('stars', 'estrellas')}`}>{'★'.repeat(stars)}<span>{'★'.repeat(3 - stars)}</span></p>
      <p data-testid="result">
        {t(`Tides used: ${s.state.tides}. Best possible: ${rules.optimum}.`, `Mareas usadas: ${s.state.tides}. Mejor posible: ${rules.optimum}.`)}
        <br />{t(`Right first time: ${s.firstTry}/${s.sentences} sentences.`, `Bien al primer intento: ${s.firstTry}/${s.sentences} oraciones.`)}
      </p>
      {e && (
        <div className="cnd-epilogue">
          <h3>{t('Looking back (mixed conditionals)', 'Mirando atrás (mixed conditionals)')}</h3>
          {e.gaps.map((g, i) => (i !== e.ask || e.solved) && (
            <p key={g.frame.en} className="cnd-sentence cnd-small">
              <En text={g.frame.en.replace('___', g.yes)} onWord={onWord} />
              {help && <span className="cnd-sub" lang="es">{g.frame.es}</span>}
            </p>
          ))}
          {!e.solved && (
            <>
              <p className="cnd-sentence"><En text={e.gaps[e.ask].frame.en} onWord={onWord} /></p>
              {help && <p className="cnd-sub">{e.gaps[e.ask].frame.es}</p>}
              <Why why={e.why} />
              <div className="cnd-cards" data-testid="epilogue">
                {e.cards.map((c, i) => <Card key={c.line.en} n={i + 1} help={false} data-kind={c.kind} line={c.line} onClick={() => set(S.answerEpilogue(s, i))} />)}
              </div>
            </>
          )}
        </div>
      )}
      <div className="cnd-row">
        <button type="button" className="cnd-btn cnd-primary" data-testid="again" onClick={() => restart(s.difficulty, nextCase, true)}>
          {cases > 1 ? t(`Try another way: case ${nextCase + 1}`, `Probar otra forma: caso ${nextCase + 1}`) : t('Try another way', 'Probar otra forma')}
        </button>
        <button type="button" className="cnd-btn" onClick={() => set(null)}>{t('Change level', 'Cambiar nivel')}</button>
      </div>
      <h3>{t('Ways to win', 'Formas de ganar')} ({all.filter((w) => found.has(w)).length}/{all.length})</h3>
      <ul className="cnd-ways">
        {all.map((w) => <li key={w} data-found={found.has(w)}>{found.has(w) ? `✓ ${wayName(w, s.difficulty)}` : `? ${t('not found yet', 'sin descubrir')}`}{w === way && ` (${t('this time', 'esta vez')})`}</li>)}
      </ul>
      <h3>{t('To review', 'Para repasar')}</h3>
      <ReviewList s={s} />
      <h3>{t('Your path', 'Tu camino')}</h3>
      <ol>{s.path.map((x, i) => <li key={i}>{tx(x.text)} <small>({x.tides > 0 ? '+' : ''}{x.tides})</small></li>)}</ol>
      <details><summary>{t('Laws you found', 'Leyes que descubriste')}</summary><ul>{S.notebook(s).map((l) => <li key={l.en} lang="en">{l.en}</li>)}</ul></details>
    </>
  );
}
