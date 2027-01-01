/* The sub is down: stars, what each piece weighed and what next. */
import { useEffect, useState, type CSSProperties } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Star } from '../../../ui/Art';
import { Btn } from '../../../ui/bits';
import { Rig } from '../../../ui/Deco';
import * as S from '../session';
import { storyOf, worldLines } from '../story';
import { PieceIcon } from './Icons';
import { ReviewList } from './Panels';
import { caseAfter } from './progress';
import Slate from './Slate';

interface Props { s: S.Session; stars: 1 | 2 | 3; still: boolean; lamps: number[] | null; onCase: (id: string) => void; onCases: () => void }
export default function Ending({ s, stars, still, lamps, onCase, onCases }: Props) {
  const c = storyOf(s.caseId), best = S.rules(s).optimum, next = caseAfter(s.caseId), [help, setHelp] = useState(false), world = s.phase.k === 'end' ? worldLines(s.caseId, s.phase.world) : [];
  useEffect(() => { const timers = Array.from({ length: stars }, (_, i) => setTimeout(() => feedback.emit('star', { n: i + 1 }), still ? 0 : 450 + i * 380)); return () => timers.forEach(clearTimeout); }, [stars, still]);
  useEffect(() => { document.querySelector<HTMLElement>('.cnd-end h2')?.focus({ preventScroll: true }); }, []);
  return (
    <main className="cnd-screen cnd-victory bal-ending">
      <Rig className="cnd-rig-end">
        <div className="cnd-panel cnd-end">
          <div className="cnd-lamps" aria-hidden>{Array.from({ length: 6 }, (_, i) => <i key={i} style={{ animationDelay: `${lamps?.[i] ?? i * 220}ms` }} />)}</div>
          <p className="cnd-stars" role="img" aria-label={`${stars} / 3 ${t('stars', 'estrellas')}`}>{[0, 1, 2].map((i) => <span key={i} style={{ animationDelay: `${0.45 + i * 0.38}s` }}><Star on={i < stars} /></span>)}</p>
          <h2 tabIndex={-1}><span className="cnd-deco">{t('Perfect balance!', '¡Equilibrio perfecto!')}</span></h2>
          <div className="cnd-fill" style={{ '--v': stars / 3 } as CSSProperties} aria-hidden><i /></div>
          <div className="cnd-epilogue"><h3>{c.title.en}</h3><p className="cnd-sentence" lang="en">{c.won.en}{help && <span className="cnd-sub" lang="es">{c.won.es}</span>}</p>
            <ul className="bal-weights">{world.map((x) => <li key={x.piece}><PieceIcon id={x.piece} /><span>{t(x.name.en, x.name.es)}</span> <strong>{t(x.kg.en, x.kg.es)}</strong></li>)}</ul>
            <Btn className="cnd-help" aria-pressed={help} onClick={() => setHelp((h) => !h)}>{help ? 'Ocultar ayuda' : 'Ayuda en español'}</Btn></div>
          <p className="cnd-sr" data-testid="result">{t(`Tides used: ${s.spent}. Best possible: ${best}.`, `Mareas usadas: ${s.spent}. Mejor posible: ${best}.`)}</p>
          <div className="cnd-score" aria-hidden><div><b>{s.spent}</b><span>{t('tides', 'mareas')}</span></div><div><b>{best}</b><span>{t('best', 'mejor')}</span></div></div>
          <p>{t(`Right first time: ${s.firstTry}/${s.sentences} sentences.`, `Sin errores de gramática al primer intento: ${s.firstTry}/${s.sentences} oraciones.`)}</p>
          <div className="cnd-actions cnd-stack">{next && <Btn lit data-testid="next" onClick={() => onCase(next)}>{t('Next case', 'Siguiente caso')}</Btn>}<Btn data-testid="again" onClick={() => onCase(s.caseId)}>{t('Play it again', 'Jugarlo otra vez')}</Btn><Btn lit={!next} data-testid="cases" onClick={onCases}>{t('Cases', 'Casos')}</Btn></div>
          <details><summary>{t('To review', 'Para repasar')}</summary><ReviewList s={s} /></details>
          <details><summary>{t('The board', 'El tablero')}</summary><Slate s={s} help={help} /></details>
        </div>
      </Rig>
    </main>
  );
}
