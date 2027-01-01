/* The file: one record for each thing that was heard, with what was written about it. The records are picked here to be tied. */
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import * as S from '../session';
import { recordLine } from '../story';
import { Ear, Face, Knot } from './Icons';
import { CORDS } from './view';

interface Props { s: S.Session; help: boolean; set?: (s: S.Session) => void; /** Records to look at. */ mark?: readonly number[]; /** Only these. */ only?: readonly number[] }
export default function File({ s, help, set, mark = [], only }: Props) {
  if (!s.entries.length) return <p className="tes-empty">{t('The file is empty. Ask somebody something.', 'El expediente está vacío. Pregúntale algo a alguien.')}</p>;
  const r = S.rules(s), desk = s.phase.k === 'desk', from = Math.max(0, s.threads.length - CORDS), writing = s.phase.k === 'file' ? s.phase.entry : -1, free = !!set && !(s.phase.k === 'file' && s.phase.slip);
  return (
    <ol className="tes-file">
      {s.entries.map((e, i) => {
        if (only && !only.includes(i)) return null;
        const line = e.claim ? recordLine(s.caseId, e.claim) : null, on = s.picked.includes(i), knots = s.threads.flatMap((p, n) => (p.includes(i) ? [{ n, c: n >= from ? n - from : -1 }] : [])), by = r.line(e.line).by, tape = r.line(e.line).kind === 'tape';
        const body = <><Face who={by} /><span>{line ? <b lang="en">{line.en}</b> : <b className="blank">{t('Write down what you heard', 'Escribe lo que oíste')}</b>}{help && line && <span className="cnd-sub" lang="es">{line.es}</span>}{knots.length > 0 && <em className="tes-knots">{knots.map((k) => <i key={k.n} className={`c${k.c}`}><Knot />{k.n + 1}</i>)}</em>}</span></>;
        return (
          <li key={e.line} data-record={i} className={`${mark.includes(i) ? 'mark ' : ''}${on ? 'on ' : ''}${writing === i ? 'open ' : ''}${line ? '' : 'due'}`}>
            <i aria-hidden>{i + 1}</i>
            {set && desk ? <button type="button" className="tes-record" data-pick={i} aria-pressed={line ? on : undefined} onClick={() => { feedback.emit('select'); set(line ? S.pick(s, i) : S.open(s, i)); }}>{body}</button> : <div className="tes-record">{body}</div>}
            {set && <button type="button" className="tes-again" data-write={i} disabled={!free || writing === i} aria-label={tape ? t(`Listen to recording ${i + 1} again`, `Oír otra vez la grabación ${i + 1}`) : t(`Listen to record ${i + 1} again`, `Oír otra vez la ficha ${i + 1}`)} title={t('Listen again: free', 'Oír otra vez: gratis')} onClick={() => { feedback.emit('select'); set(S.open(s, i)); }}><Ear /></button>}
          </li>
        );
      })}
    </ol>
  );
}
