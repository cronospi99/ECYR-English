/* The board of the room: one line for each measure, with what it showed and what was said about it. */
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import type { Measure, PieceId } from '../room';
import * as S from '../session';
import { KG, LOAD_TITLE } from '../story';
import { balanceLine, pieceName } from '../text';
import { Mini } from './Icons';
import { numbered } from './view';

const short = (caseId: string, g: readonly PieceId[]) => g.map((p) => (numbered(p) ? p.slice(1) : t(pieceName(caseId, p).en, pieceName(caseId, p).es))).join(g.every(numbered) ? ', ' : ' + ');
export function measureText(caseId: string, m: Measure) {
  if (m.k === 'scale') return `${short(caseId, m.left)} | ${short(caseId, m.right)}${m.long ? ` (${t('long hook', 'gancho largo')})` : ''}`;
  const at = S.caseRules(caseId).def.room.places.find((p) => p.id === m.place)!; return `${short(caseId, m.pieces)} → ${t(LOAD_TITLE[m.place].en, LOAD_TITLE[m.place].es)} (${(at.most ?? at.least)! * KG} kg)`;
}
interface Props { s: S.Session; help: boolean; set?: (s: S.Session) => void; /** Lines to look at. */ mark?: readonly number[]; busy?: boolean }
export default function Slate({ s, help, set, mark = [], busy }: Props) {
  if (!s.entries.length) return <p className="bal-empty">{t('Nothing here yet. Every measure leaves a line.', 'Todavía no hay nada. Cada medida deja una línea.')}</p>;
  const open = s.phase.k === 'say' ? s.phase.entry : -1, jammed = s.phase.k === 'say' && !!s.phase.slip;
  return (
    <ol className="bal-lines">
      {s.entries.map((e, i) => {
        const line = e.claim ? balanceLine(s.caseId, e.claim) : null, m = e.seen.k === 'measure' ? e.seen : null, price = S.priceOf(e);
        const inside = <>{m ? <Mini reading={m.reading} /> : <svg className="bal-mini no" viewBox="0 0 44 30" aria-hidden><path d="M22 3l17 24H5z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" /><path d="M22 12v7M22 22.500v1" stroke="currentColor" strokeWidth="3.400" strokeLinecap="round" /></svg>}
          <span>{line ? <b lang="en">{line.en}</b> : <b className="blank">{t('Say what it showed', 'Di qué mostró')}</b>}{help && line && <span className="cnd-sub" lang="es">{line.es}</span>}<small>{m ? measureText(s.caseId, m.m) : t('accident', 'accidente')}{m && price > 0 && set && <em> · {t('write again: 1 tide', 'volver a escribir: 1 marea')}</em>}</small></span></>;
        return (
          <li key={i} className={`${mark.includes(i) ? 'mark ' : ''}${open === i ? 'open ' : ''}${line ? '' : 'due'}`} data-line={i}>
            <i aria-hidden>{i + 1}</i>
            {set && m ? <button type="button" className="bal-line" data-write={i} disabled={busy || jammed || open === i} onClick={() => { feedback.emit('select'); set(S.open(s, i)); }}>{inside}</button> : <div className="bal-line">{inside}</div>}
            {set && m && line && <button type="button" className="bal-strike" data-strike={i} disabled={busy || jammed} aria-label={t(`Cross out line ${i + 1}`, `Tachar la línea ${i + 1}`)} onClick={() => { feedback.emit('select'); set(S.strike(s, i)); }}>×</button>}
          </li>
        );
      })}
    </ol>
  );
}
