/* Panels over the room: the case, the notebook, the pause and the question before losing a game. */
import { useState, type ReactNode } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Gauge, TideBar } from '../../../ui/Art';
import { Btn, Dialog, LangSwitch } from '../../../ui/bits';
import { Icon } from '../../../ui/Deco';
import type { Line } from '../../../sentences';
import { caseOf } from '../cases';
import { nameOf } from '../people';
import * as S from '../session';
import { RULES, WORDS, brokenLine, recordLine, rightLine, storyOf, type Rule } from '../story';
import File from './File';
import { Face } from './Icons';
import { found } from './progress';
import { Meaning, Read } from './words';

const HelpKey = ({ on, flip }: { on: boolean; flip: () => void }) => <Btn className="cnd-help" aria-pressed={on} onClick={flip}>{on ? 'Ocultar ayuda' : 'Ayuda en español'}</Btn>;
function Facts({ id, help }: { id: string; help: boolean }) {
  const [word, setWord] = useState<string | null>(null), c = storyOf(id), line = (l: Line) => <><Read text={l.en} onWord={setWord} />{help && <span className="cnd-sub" lang="es">{l.es}</span>}</>;
  return (
    <>
      <p>{line(c.story)}</p><p className="tes-goal">{line(c.goal)}</p><p className="tes-cast">{caseOf(id).who.map((w) => <span key={w}><Face who={w} /><b>{nameOf(w)}</b></span>)}</p>
      <h4>{t('What everybody knows', 'Lo que todos saben')}</h4><ul className="tes-facts">{Object.entries(c.known).map(([k, l]) => <li key={k}>{line(l)}</li>)}</ul><Meaning word={word} />
    </>
  );
}
export function CaseFile({ id, onStart, onCases }: { id: string; onStart: () => void; onCases: () => void }) {
  const [help, setHelp] = useState(false), c = storyOf(id);
  return (
    <Dialog label={c.title.en} className="cnd-notes tes-casefile">
      <h2 className="cnd-heading">{c.title.en}{help && <span className="cnd-sub" lang="es">{c.title.es}</span>}</h2>
      <div className="cnd-book"><div className="cnd-page"><Facts id={id} help={help} /></div></div>
      <div className="cnd-actions tes-keys"><Btn onClick={onCases}>{t('Files', 'Expedientes')}</Btn><HelpKey on={help} flip={() => setHelp((h) => !h)} /><Btn lit data-autofocus data-testid="start" onClick={onStart}>{t('Call the witnesses', 'Llamar a los testigos')}</Btn></div>
    </Dialog>
  );
}
export function ReviewList({ s }: { s: S.Session }): ReactNode {
  if (!s.review.length) return <p>{t('Nothing to review. Well done!', 'Nada para repasar. ¡Muy bien!')}</p>;
  return (
    <ul className="tes-review">
      {s.review.map((r) => { if (r.type === 'form') { const l = brokenLine(s.caseId, r.claim); return <li key={JSON.stringify(r)}><s lang="en">{l.en}</s> <strong lang="en">{l.fix.en}</strong><small>{t(l.why[0], l.why[1])}</small></li>; }
        const q = S.rules(s).line(r.line); return <li key={JSON.stringify(r)}><s lang="en">{recordLine(s.caseId, r.said).en}</s> <strong lang="en">{rightLine(s.caseId, r.line).en}</strong><small>{t('What was said:', 'Lo que se dijo:')} <q lang="en">{q.quote[0]}</q></small></li>; })}
    </ul>
  );
}
function Rules({ help }: { help: boolean }) {
  const f = found();
  return (
    <>
      {!f.length && <p>{t('Each rule is written here the first time you use it well.', 'Cada regla se escribe aquí la primera vez que la usas bien.')}</p>}
      <ul className="tes-rules">{(Object.keys(RULES) as Rule[]).map((k) => { const r = RULES[k], on = f.includes(k); return <li key={k} data-found={on}><b lang="en">{on ? r.shape : '?'}</b> <span>{on ? t(r.means.en, r.means.es) : t('not discovered yet', 'sin descubrir')}{on && <em lang="en">{r.example.en}</em>}{on && help && <em lang="es">{r.example.es}</em>}</span></li>; })}</ul>
      <h4>{t('Words', 'Palabras')}</h4><dl className="tes-words">{WORDS.map((w) => <div key={w.en}><dt lang="en">{w.en}</dt><dd lang="es">{w.es}</dd></div>)}</dl>
    </>
  );
}
const TABS = ['file', 'case', 'rules', 'review'] as const;
export function Notebook({ s, onClose, onGuide }: { s: S.Session; onClose: () => void; onGuide: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('case'), [help, setHelp] = useState(false), name = { file: t('File', 'Expediente'), case: t('The case', 'El caso'), rules: t('Rules', 'Reglas'), review: t('To review', 'Para repasar') };
  return (
    <Dialog label={t('Notebook', 'Cuaderno')} className="cnd-notes tes-notes">
      <div className="cnd-tabs" role="tablist" aria-label={t('Notebook', 'Cuaderno')} onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; const next = TABS[(TABS.indexOf(tab) + d + TABS.length) % TABS.length]; setTab(next); document.getElementById(`tes-tab-${next}`)?.focus(); }}>
        {TABS.map((k) => <button key={k} id={`tes-tab-${k}`} type="button" role="tab" aria-selected={tab === k} aria-controls="tes-page" tabIndex={tab === k ? 0 : -1} data-autofocus={tab === k || undefined} onClick={() => { feedback.emit('select'); setTab(k); }}>{name[k]}{k === 'review' && s.review.length > 0 && <> <b>{s.review.length}</b></>}</button>)}
      </div>
      <div className="cnd-book" id="tes-page" role="tabpanel" aria-labelledby={`tes-tab-${tab}`}><div className="cnd-page">{tab === 'file' && <File s={s} help={help} />}{tab === 'case' && <Facts id={s.caseId} help={help} />}{tab === 'rules' && <Rules help={help} />}{tab === 'review' && <ReviewList s={s} />}</div></div>
      <div className="cnd-actions tes-keys"><Btn data-testid="guide" onClick={onGuide}>{t('How to play', 'Cómo se juega')}</Btn>{tab !== 'review' && <HelpKey on={help} flip={() => setHelp((h) => !h)} />}<Btn lit data-testid="close" onClick={onClose}>{t('Back to the room', 'Volver a la sala')}</Btn></div>
    </Dialog>
  );
}
export function Pause({ s, onResume, onRestart, onSettings, onNotebook, onCases }: { s: S.Session; onResume: () => void; onRestart: () => void; onSettings: () => void; onNotebook: () => void; onCases: () => void }) {
  const best = S.rules(s).optimum, n = s.spent;
  return (
    <Dialog label={t('Pause', 'Pausa')} className="cnd-pause">
      <h2 className="cnd-heading">{t('Pause', 'Pausa')}</h2>
      <div className="cnd-readout"><span className="cnd-readout-dial"><Gauge tides={n} best={best} /></span><p><span>{storyOf(s.caseId).title.en}</span><span>{t('Tides', 'Mareas')} <b>{n}</b></span><span>{t('Best possible', 'Mejor posible')} <b>{best}</b></span></p><TideBar tides={n} best={best} /></div>
      <Btn lit data-autofocus data-testid="resume" onClick={onResume}><Icon name="resume" /><span>{t('Continue', 'Continuar')}</span></Btn>
      <div className="cnd-keys"><Btn data-testid="restart" onClick={onRestart}><Icon name="restart" /><span>{t('Start again', 'Empezar de nuevo')}</span></Btn><Btn onClick={onNotebook}><Icon name="book" /><span>{t('Notebook', 'Cuaderno')}</span></Btn><Btn onClick={onSettings}><Icon name="settings" /><span>{t('Settings', 'Ajustes')}</span></Btn><Btn data-testid="to-cases" onClick={onCases}><Icon name="banner" /><span>{t('Files', 'Expedientes')}</span></Btn></div>
      <div className="cnd-menu-foot"><LangSwitch /></div>
    </Dialog>
  );
}
export function Confirm({ what, onYes, onNo }: { what: 'restart' | 'cases'; onYes: () => void; onNo: () => void }) {
  return (
    <Dialog label={t('Are you sure?', '¿Seguro?')} className="cnd-confirm">
      <h2 className="cnd-heading">{what === 'restart' ? t('Start again?', '¿Empezar de nuevo?') : t('Leave this case?', '¿Dejar este caso?')}</h2><p>{t('You will lose the records of this file.', 'Perderás las fichas de este expediente.')}</p>
      <div className="cnd-actions"><Btn data-autofocus onClick={onNo}>{t('Keep playing', 'Seguir jugando')}</Btn><Btn lit data-testid="yes" onClick={onYes}>{what === 'restart' ? t('Start again', 'Empezar de nuevo') : t('Leave', 'Salir')}</Btn></div>
    </Dialog>
  );
}
