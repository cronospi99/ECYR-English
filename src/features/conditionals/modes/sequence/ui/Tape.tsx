/* The plan, written on the punched strip that the machine reads: one line for each sentence. */
import { useEffect, useRef } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { UI } from '../story';
import { orderOf, sequenceLine } from '../text';
import * as S from '../session';
import { Say } from './Say';

/** The holes of a line: always the same for the same sentence. */
function holes(line: string) {
  let n = 11;
  for (let i = 0; i < line.length; i++) n = (n * 33 + line.charCodeAt(i)) | 0;
  return Array.from({ length: 10 }, (_, i) => ((n >>> (i * 2)) & 3) > 1);
}

interface Props {
  s: S.Session;
  help: boolean;
  /** Lines that went wrong, to be looked at. */
  bad: readonly string[];
  onStrike?: (line: string) => void;
  onWord?: (w: string) => void;
}
export default function Tape({ s, help, bad, onStrike, onWord }: Props) {
  const box = useRef<HTMLDivElement>(null), n = s.plan.length, was = useRef(n);
  // what has just been written, or what went wrong, in sight
  useEffect(() => {
    const el = box.current;
    if (el && n > was.current) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    was.current = n;
  }, [n]);
  const first = bad[0];
  useEffect(() => { if (first) box.current?.querySelector('.bad')?.scrollIntoView({ block: 'nearest' }); }, [first]);
  return (
    <aside className="seq-tape" aria-label={t(UI.said.en, UI.said.es)}>
      <h3>{t(UI.said.en, UI.said.es)}{n > 0 && <b aria-label={t(`${n} sentences`, `${n} oraciones`)}>{n}</b>}</h3>
      <div ref={box} className="seq-strip">
        {n === 0 && <p className="seq-blank"><Say line={{ en: 'Nothing yet. Anything you don’t say can happen in any order, and the machine picks the worst one.', es: 'Nada todavía. Lo que no digas puede pasar en cualquier orden, y la máquina elige el peor.' }} help={help} /></p>}
        <ol data-testid="plan">
          {s.plan.map((line) => {
            const text = sequenceLine(s.caseId, line, orderOf(line));
            return (
              <li key={line} data-line={line} className={bad.includes(line) ? 'bad' : undefined}>
                <i aria-hidden>{holes(line).map((h, i) => <u key={i} className={h ? 'on' : undefined} />)}</i>
                <p><Say line={text} help={help} onWord={onWord} /></p>
                {onStrike && <button type="button" data-testid="strike" title={t(UI.strike.en, UI.strike.es)} aria-label={`${t(UI.strike.en, UI.strike.es)}: ${text.en}`} onClick={() => { feedback.emit('select'); onStrike(line); }}><svg viewBox="0 0 24 24" aria-hidden><path d="M5 5 19 19M19 5 5 19" /></svg></button>}
              </li>
            );
          })}
        </ol>
      </div>
    </aside>
  );
}
