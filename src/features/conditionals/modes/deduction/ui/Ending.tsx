/* The case is closed: stars, what really happened and what next. */
import { useEffect, useState, type CSSProperties } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Star } from '../../../ui/Art';
import { Btn } from '../../../ui/bits';
import { Rig } from '../../../ui/Deco';
import { En, Gloss } from '../../../ui/text';
import * as S from '../session';
import { caseText, endingLine } from '../sentences';
import { Lines, ReviewList } from './Panels';
import { caseAfter } from './progress';

interface Props { s: S.Session; stars: 1 | 2 | 3; still: boolean; lamps: number[] | null; onCase: (id: string) => void; onCases: () => void }
export default function Ending({ s, stars, still, lamps, onCase, onCases }: Props) {
  const c = caseText(s.caseId), best = S.rules(s).optimum, next = caseAfter(s.caseId), said = endingLine(s.caseId, 0);
  const [help, setHelp] = useState(false), [word, setWord] = useState<string | null>(null);
  useEffect(() => {
    const timers = Array.from({ length: stars }, (_, i) => setTimeout(() => feedback.emit('star', { n: i + 1 }), still ? 0 : 450 + i * 380));
    return () => timers.forEach(clearTimeout);
  }, [stars, still]);
  useEffect(() => { document.querySelector<HTMLElement>('.cnd-end h2')?.focus({ preventScroll: true }); }, []);
  return (
    <main className="cnd-screen cnd-victory ded-ending">
      <Rig className="cnd-rig-end">
        <div className="cnd-panel cnd-end">
          <div className="cnd-lamps" aria-hidden>{Array.from({ length: 6 }, (_, i) => <i key={i} style={{ animationDelay: `${lamps?.[i] ?? i * 220}ms` }} />)}</div>
          <p className="cnd-stars" role="img" aria-label={`${stars} / 3 ${t('stars', 'estrellas')}`}>{[0, 1, 2].map((i) => <span key={i} style={{ animationDelay: `${0.45 + i * 0.38}s` }}><Star on={i < stars} /></span>)}</p>
          <h2 tabIndex={-1}><span className="cnd-deco">{t('Case closed!', '¡Caso cerrado!')}</span></h2>
          <div className="cnd-fill" style={{ '--v': stars / 3 } as CSSProperties} aria-hidden><i /></div>
          <div className="cnd-epilogue">
            <h3>{c.title.en}</h3>
            <p className="cnd-sentence"><En text={said.en} onWord={setWord} />{help && <span className="cnd-sub" lang="es">{said.es}</span>}</p>
            <p><En text={c.closing.en} onWord={setWord} />{help && <span className="cnd-sub" lang="es">{c.closing.es}</span>}</p>
            <Btn className="cnd-help" aria-pressed={help} onClick={() => setHelp((h) => !h)}>{help ? 'Ocultar ayuda' : 'Ayuda en español'}</Btn>
            {word && <Gloss word={word} help={help} />}
          </div>
          <p className="cnd-sr" data-testid="result">{t(`Tides used: ${s.state.tides}. Best possible: ${best}.`, `Mareas usadas: ${s.state.tides}. Mejor posible: ${best}.`)}</p>
          <div className="cnd-score" aria-hidden>
            <div><b>{s.state.tides}</b><span>{t('tides', 'mareas')}</span></div>
            <div><b>{best}</b><span>{t('best', 'mejor')}</span></div>
          </div>
          <p>{t(`Right first time: ${s.firstTry}/${s.sentences} sentences.`, `Bien al primer intento: ${s.firstTry}/${s.sentences} oraciones.`)}</p>
          <div className="cnd-actions cnd-stack">
            {next && <Btn lit data-testid="next" onClick={() => onCase(next)}>{t('Next case', 'Siguiente caso')}</Btn>}
            <Btn data-testid="again" onClick={() => onCase(s.caseId)}>{t('Play it again', 'Jugarlo otra vez')}</Btn>
            <Btn lit={!next} data-testid="cases" onClick={onCases}>{t('Cases', 'Casos')}</Btn>
          </div>
          <details><summary>{t('To review', 'Para repasar')}</summary><ReviewList s={s} /></details>
          <details><summary>{t('Your notebook', 'Tu cuaderno')}</summary><Lines s={s} help={help} /></details>
        </div>
      </Rig>
    </main>
  );
}
