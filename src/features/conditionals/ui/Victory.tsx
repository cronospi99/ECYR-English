/* Everybody is across: stars, score, the mixed-conditional epilogue and what next. */
import { useEffect, useState, type CSSProperties } from 'react';
import { t, tx } from '@/lib/gameLang';
import { feedback } from '../feedback';
import { wayKey, type DifficultyId } from '../rules';
import * as S from '../session';
import { Star } from './Art';
import { Btn } from './bits';
import { Rig } from './Deco';
import type { Target } from './flow';
import { ReviewList } from './Overlays';
import { read, starsKey, waysKey, write } from './storage';
import { En, Gloss, Plate, Why } from './text';

const wayName = (w: string, d: DifficultyId) => {
  const guide = w[1] === 'G' ? t('guide rope', 'cuerda guía') : t('no guide rope', 'sin cuerda guía');
  return d === 'easy' ? guide : `${w[0] === 'R' ? t('strong raft', 'balsa reforzada') : t('basic raft', 'balsa sin reforzar')} + ${guide}`;
};

/** The step after this one, or null at the very end. */
export function nextTarget(s: S.Session): Target | null {
  if (s.difficulty === 'easy') return { difficulty: 'medium', variant: 0, quick: false };
  if (s.difficulty === 'medium') return { difficulty: 'hard', variant: 0, quick: false };
  return s.variant + 1 < S.caseCount('hard') ? { difficulty: 'hard', variant: s.variant + 1, quick: true } : null;
}

interface Props {
  s: S.Session;
  set: (s: S.Session) => void;
  still: boolean;
  /** Delays in ms from the music; without sound, a fixed rhythm. */
  lamps: number[] | null;
  onAgain: (t: Target) => void;
  onLevels: () => void;
  /** The map is done. */
  onFinish: () => void;
}

export default function Victory({ s, set, still, lamps, onAgain, onLevels, onFinish }: Props) {
  const rules = S.rules(s);
  const stars = rules.stars(s.state.tides);
  const way = wayKey(s.state);
  const all = rules.ways();
  const found = new Set([...read<string[]>(waysKey(s.difficulty, s.variant), []), way]);
  const e = s.phase.k === 'end' ? s.phase.epilogue : undefined;
  const next = nextTarget(s);
  const [word, setWord] = useState<string | null>(null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const wk = waysKey(s.difficulty, s.variant), sk = starsKey(s.difficulty, s.variant);
    const known = read<string[]>(wk, []);
    if (!known.includes(way)) write(wk, [...known, way]);
    if (stars > read<number>(sk, 0)) write(sk, stars);
  }, [s.difficulty, s.variant, way, stars]);

  // the stars come down one at a time
  useEffect(() => {
    const timers = Array.from({ length: stars }, (_, i) => setTimeout(() => feedback.emit('star', { n: i + 1 }), still ? 0 : 450 + i * 380));
    return () => timers.forEach(clearTimeout);
  }, [stars, still]);

  useEffect(() => { document.querySelector<HTMLElement>('.cnd-end h2')?.focus({ preventScroll: true }); }, []);

  return (
    <main className="cnd-screen cnd-victory">
      <Rig className="cnd-rig-end">
      <div className="cnd-panel cnd-end">
        <div className="cnd-lamps" aria-hidden>{Array.from({ length: 6 }, (_, i) => <i key={i} style={{ animationDelay: `${lamps?.[i] ?? i * 220}ms` }} />)}</div>
        <p className="cnd-stars" role="img" aria-label={`${stars} / 3 ${t('stars', 'estrellas')}`}>
          {[0, 1, 2].map((i) => <span key={i} style={{ animationDelay: `${0.45 + i * 0.38}s` }}><Star on={i < stars} /></span>)}
        </p>
        <h2 tabIndex={-1}><span className="cnd-deco">{t('Everybody got across!', '¡Todos cruzaron!')}</span></h2>
        <div className="cnd-fill" style={{ '--v': stars / 3 } as CSSProperties} aria-hidden><i /></div>
        <p className="cnd-sr" data-testid="result">{t(`Tides used: ${s.state.tides}. Best possible: ${rules.optimum}.`, `Mareas usadas: ${s.state.tides}. Mejor posible: ${rules.optimum}.`)}</p>
        <div className="cnd-score" aria-hidden>
          <div><b>{s.state.tides}</b><span>{t('tides', 'mareas')}</span></div>
          <div><b>{rules.optimum}</b><span>{t('best', 'mejor')}</span></div>
        </div>
        <p>{t(`Right first time: ${s.firstTry}/${s.sentences} sentences.`, `Bien al primer intento: ${s.firstTry}/${s.sentences} oraciones.`)}</p>
        {e && (
          <div className="cnd-epilogue">
            <h3>{t('Epilogue · mixed conditionals', 'Epílogo · mixed conditionals')}</h3>
            {e.gaps.map((g, i) => (i !== e.ask || e.solved) && (
              <p key={g.frame.en}>
                <En text={g.frame.en.replace('___', g.yes)} onWord={setWord} />
                {help && <span className="cnd-sub" lang="es">{g.frame.es}</span>}
              </p>
            ))}
            {!e.solved && (
              <>
                <p className="cnd-sentence"><En text={e.gaps[e.ask].frame.en} onWord={setWord} /></p>
                {help && <p className="cnd-sub">{e.gaps[e.ask].frame.es}</p>}
                <Why why={e.why} />
                <div className="cnd-rack" data-testid="epilogue">
                  {e.cards.map((c, i) => <Plate key={c.line.en} n={i + 1} help={false} data-kind={c.kind} line={c.line} onClick={() => set(S.answerEpilogue(s, i))} />)}
                </div>
              </>
            )}
            <Btn className="cnd-help" aria-pressed={help} onClick={() => setHelp((h) => !h)}>{help ? 'Ocultar ayuda' : 'Ayuda en español'}</Btn>
            {word && <Gloss word={word} help={help} />}
          </div>
        )}
        <div className="cnd-actions cnd-stack">
          {next && <Btn lit data-testid="next" onClick={() => onAgain(next)}>{s.difficulty === 'hard' ? t('Next case', 'Siguiente caso') : t('Next level', 'Siguiente nivel')}</Btn>}
          {!next && <Btn lit data-testid="finish" onClick={onFinish}>{t('Continue', 'Continuar')}</Btn>}
          <Btn data-testid="again" onClick={() => onAgain({ difficulty: s.difficulty, variant: s.variant, quick: true })}>{t('Try another way', 'Probar otra forma')}</Btn>
          <Btn data-testid="levels" onClick={onLevels}>{t('Levels', 'Niveles')}</Btn>
        </div>
        <h3>{t('Ways to win', 'Formas de ganar')} ({all.filter((w) => found.has(w)).length}/{all.length})</h3>
        <ul className="cnd-ways">
          {all.map((w) => <li key={w} data-found={found.has(w)}>{found.has(w) ? `✓ ${wayName(w, s.difficulty)}` : `? ${t('not found yet', 'sin descubrir')}`}{w === way && ` (${t('this time', 'esta vez')})`}</li>)}
        </ul>
        <details><summary>{t('To review', 'Para repasar')}</summary><ReviewList s={s} /></details>
        <details><summary>{t('Your path', 'Tu camino')}</summary><ol>{s.path.map((x, i) => <li key={i}>{tx(x.text)} <small>({x.tides > 0 ? '+' : ''}{x.tides})</small></li>)}</ol></details>
        <details><summary>{t('Laws you found', 'Leyes que descubriste')}</summary><ul>{S.notebook(s).map((l) => <li key={l.en} lang="en">{l.en}</li>)}</ul></details>
      </div>
      </Rig>
    </main>
  );
}
