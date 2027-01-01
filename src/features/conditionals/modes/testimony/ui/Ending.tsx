/* The file is sealed: stars, the truth about each witness, and what next. */
import { useEffect, useState, type CSSProperties } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Star } from '../../../ui/Art';
import { Btn } from '../../../ui/bits';
import { Rig } from '../../../ui/Deco';
import { nameOf } from '../people';
import * as S from '../session';
import { LABEL, storyOf, worldLabels } from '../story';
import File from './File';
import { Face, Mark } from './Icons';
import { ReviewList } from './Panels';
import { caseAfter } from './progress';

interface Props { s: S.Session; stars: 1 | 2 | 3; still: boolean; lamps: number[] | null; onCase: (id: string) => void; onCases: () => void }
export default function Ending({ s, stars, still, lamps, onCase, onCases }: Props) {
  const c = storyOf(s.caseId), best = S.rules(s).optimum, next = caseAfter(s.caseId), [help, setHelp] = useState(false), world = s.phase.k === 'end' ? worldLabels(s.caseId, s.phase.world) : [];
  useEffect(() => { const timers = Array.from({ length: stars }, (_, i) => setTimeout(() => feedback.emit('star', { n: i + 1 }), still ? 0 : 450 + i * 380)); return () => timers.forEach(clearTimeout); }, [stars, still]);
  useEffect(() => { document.querySelector<HTMLElement>('.cnd-end h2')?.focus({ preventScroll: true }); }, []);
  return (
    <main className="cnd-screen cnd-victory tes-ending">
      <Rig className="cnd-rig-end">
        <div className="cnd-panel cnd-end">
          <div className="cnd-lamps" aria-hidden>{Array.from({ length: 6 }, (_, i) => <i key={i} style={{ animationDelay: `${lamps?.[i] ?? i * 220}ms` }} />)}</div>
          <p className="cnd-stars" role="img" aria-label={`${stars} / 3 ${t('stars', 'estrellas')}`}>{[0, 1, 2].map((i) => <span key={i} style={{ animationDelay: `${0.45 + i * 0.38}s` }}><Star on={i < stars} /></span>)}</p>
          <h2 tabIndex={-1}><span className="cnd-deco">{t('File sealed!', '¡Expediente sellado!')}</span></h2>
          <div className="cnd-fill" style={{ '--v': stars / 3 } as CSSProperties} aria-hidden><i /></div>
          <div className="cnd-epilogue"><h3>{c.title.en}</h3><p className="cnd-sentence" lang="en">{c.truth.en}{help && <span className="cnd-sub" lang="es">{c.truth.es}</span>}</p>
            <ul className="tes-truth">{world.map((x) => <li key={x.who} className={x.label}><Face who={x.who} /><Mark label={x.label} /><span>{nameOf(x.who)} <b>{t(LABEL[x.label].en, LABEL[x.label].es)}</b></span></li>)}</ul>
            <p className="cnd-sentence" lang="en">{c.won.en}{help && <span className="cnd-sub" lang="es">{c.won.es}</span>}</p>
            <Btn className="cnd-help" aria-pressed={help} onClick={() => setHelp((h) => !h)}>{help ? 'Ocultar ayuda' : 'Ayuda en español'}</Btn></div>
          <p className="cnd-sr" data-testid="result">{t(`Tides used: ${s.spent}. Best possible: ${best}.`, `Mareas usadas: ${s.spent}. Mejor posible: ${best}.`)}</p>
          <div className="cnd-score" aria-hidden><div><b>{s.spent}</b><span>{t('tides', 'mareas')}</span></div><div><b>{best}</b><span>{t('best', 'mejor')}</span></div></div>
          <p>{t(`Right first time: ${s.firstTry}/${s.sentences} sentences.`, `Sin errores de gramática al primer intento: ${s.firstTry}/${s.sentences} oraciones.`)}</p>
          <div className="cnd-actions cnd-stack">{next && <Btn lit data-testid="next" onClick={() => onCase(next)}>{t('Next case', 'Siguiente caso')}</Btn>}<Btn data-testid="again" onClick={() => onCase(s.caseId)}>{t('Play it again', 'Jugarlo otra vez')}</Btn><Btn lit={!next} data-testid="cases" onClick={onCases}>{t('Files', 'Expedientes')}</Btn></div>
          <details><summary>{t('To review', 'Para repasar')}</summary><ReviewList s={s} /></details>
          <details><summary>{t('The file', 'El expediente')}</summary><File s={s} help={help} /></details>
        </div>
      </Rig>
    </main>
  );
}
