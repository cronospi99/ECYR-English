/* Panels over the dock: the case file, the notebook, the pause and the question before losing a game. */
import { useState, type ReactNode } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Gauge, TideBar } from '../../../ui/Art';
import { Btn, Dialog, LangSwitch } from '../../../ui/bits';
import { Icon } from '../../../ui/Deco';
import { En, Gloss } from '../../../ui/text';
import type { Certainty } from '../../worlds';
import type { Grammar } from '../cases';
import * as S from '../session';
import { caseText, claimLine, endingLine, slipLine } from '../sentences';
import Grid from './Grid';
import { found } from './progress';
import { SHAPE, SURE } from './words';

const HelpKey = ({ on, flip }: { on: boolean; flip: () => void }) => <Btn className="cnd-help" aria-pressed={on} onClick={flip}>{on ? 'Ocultar ayuda' : 'Ayuda en español'}</Btn>;

/** What the player is told: the question and the facts that everybody on the dock knows. */
function Facts({ id, help }: { id: string; help: boolean }) {
  const [word, setWord] = useState<string | null>(null);
  const c = caseText(id);
  return (
    <>
      <p className="ded-question"><En text={c.question.en} onWord={setWord} />{help && <span className="cnd-sub" lang="es">{c.question.es}</span>}</p>
      <h4>{t('What everybody knows', 'Lo que todos saben')}</h4>
      <ul className="ded-facts">{Object.entries(c.known).map(([k, l]) => <li key={k}><En text={l.en} onWord={setWord} />{help && <span className="cnd-sub" lang="es">{l.es}</span>}</li>)}</ul>
      {word && <Gloss word={word} help={help} />}
    </>
  );
}

export function CaseFile({ id, onStart, onCases }: { id: string; onStart: () => void; onCases: () => void }) {
  const [help, setHelp] = useState(false);
  const c = caseText(id);
  return (
    <Dialog label={c.title.en} className="cnd-notes ded-file">
      <h2 className="cnd-heading">{c.title.en}{help && <span className="cnd-sub" lang="es">{c.title.es}</span>}</h2>
      <div className="cnd-book"><div className="cnd-page"><Facts id={id} help={help} /></div></div>
      <div className="cnd-actions ded-foot">
        <Btn onClick={onCases}>{t('Cases', 'Casos')}</Btn>
        <HelpKey on={help} flip={() => setHelp((h) => !h)} />
        <Btn lit data-autofocus data-testid="start" onClick={onStart}>{t('Start looking', 'Empezar a mirar')}</Btn>
      </div>
    </Dialog>
  );
}

export function ReviewList({ s }: { s: S.Session }): ReactNode {
  if (!s.review.length) return <p>{t('Nothing to review. Well done!', 'Nada para repasar. ¡Muy bien!')}</p>;
  return (
    <ul className="ded-review">
      {s.review.map((r) => {
        if (r.type === 'form') { const l = slipLine(s.caseId, r.prop, r.say, r.slip); return <li key={JSON.stringify(r)}><s lang="en">{l.en}</s> <strong lang="en">{l.fix.en}</strong><small>{t(l.why[0], l.why[1])}</small></li>; }
        if (r.type === 'certainty') return <li key={JSON.stringify(r)}><s lang="en">{claimLine(s.caseId, r.prop, r.said).en}</s> <strong lang="en">{claimLine(s.caseId, r.prop, r.right).en}</strong><small>{t(SURE[r.right].means.en, SURE[r.right].means.es)}</small></li>;
        return <li key={JSON.stringify(r)}><s lang="en">{endingLine(s.caseId, r.ending).en}</s> <small>{t('A clue didn’t fit that story.', 'Una pista no encajaba con esa historia.')}</small></li>;
      })}
    </ul>
  );
}

/** The lines written so far, each with the clues that prove it. */
export function Lines({ s, help }: { s: S.Session; help: boolean }): ReactNode {
  const lines = S.notebook(s).lines, c = caseText(s.caseId);
  if (!lines.length) return <p>{t('Nothing yet. Say something you can be sure about.', 'Nada todavía. Di algo de lo que se pueda estar seguro.')}</p>;
  return (
    <ol className="ded-lines-said">
      {lines.map((l) => {
        const said = claimLine(s.caseId, l.prop, l.is);
        return <li key={l.prop}><strong lang="en">{said.en}</strong>{help && <span className="cnd-sub" lang="es">{said.es}</span>}<small lang="en">{l.proof.map((id) => c.clues[id].en).join(' ')}</small></li>;
      })}
    </ol>
  );
}

function Rules() {
  const f = found(), none = !f.sure.length;
  return (
    <>
      <h4>{t('How sure are you?', '¿Qué tan seguro es?')}</h4>
      {none && <p>{t('Each rule is written here the first time you use it well.', 'Cada regla se escribe aquí la primera vez que la usas bien.')}</p>}
      <ul className="ded-rules">{(['must', 'might', 'cant'] as Certainty[]).map((k) => <li key={k} data-found={f.sure.includes(k)}><b lang="en">{f.sure.includes(k) ? SURE[k].word : '?'}</b> <span>{f.sure.includes(k) ? t(SURE[k].means.en, SURE[k].means.es) : t('not discovered yet', 'sin descubrir')}</span></li>)}</ul>
      {f.shapes.length > 0 && <h4>{t('How to build it', 'Cómo se forma')}</h4>}
      <ul className="ded-rules">{(['present', 'past', 'continuous', 'passive'] as Grammar[]).filter((k) => f.shapes.includes(k)).map((k) => <li key={k} data-found><b>{t(SHAPE[k].name.en, SHAPE[k].name.es)}</b> <span lang="en">{SHAPE[k].shape}<em>{SHAPE[k].example.en}</em></span></li>)}</ul>
    </>
  );
}

const TABS = ['notes', 'case', 'rules', 'review'] as const;
export function Notebook({ s, onClose }: { s: S.Session; onClose: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('notes'), [help, setHelp] = useState(false);
  const name = { notes: t('Notes', 'Notas'), case: t('The case', 'El caso'), rules: t('Rules', 'Reglas'), review: t('To review', 'Para repasar') };
  return (
    <Dialog label={t('Notebook', 'Cuaderno')} className="cnd-notes ded-notes">
      <div className="cnd-tabs" role="tablist" aria-label={t('Notebook', 'Cuaderno')} onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        const next = TABS[(TABS.indexOf(tab) + d + TABS.length) % TABS.length];
        setTab(next);
        document.getElementById(`ded-tab-${next}`)?.focus();
      }}>
        {TABS.map((k) => <button key={k} id={`ded-tab-${k}`} type="button" role="tab" aria-selected={tab === k} aria-controls="ded-page" tabIndex={tab === k ? 0 : -1} data-autofocus={tab === k || undefined} onClick={() => { feedback.emit('select'); setTab(k); }}>{name[k]}{k === 'review' && s.review.length > 0 && <> <b>{s.review.length}</b></>}</button>)}
      </div>
      <div className="cnd-book" id="ded-page" role="tabpanel" aria-labelledby={`ded-tab-${tab}`}>
        <div className="cnd-page">
          {tab === 'notes' && <><Lines s={s} help={help} /><h4>{t('What is still possible', 'Lo que todavía es posible')}</h4><Grid s={s} /></>}
          {tab === 'case' && <Facts id={s.caseId} help={help} />}
          {tab === 'rules' && <Rules />}
          {tab === 'review' && <ReviewList s={s} />}
        </div>
      </div>
      <div className="cnd-actions ded-foot">{(tab === 'notes' || tab === 'case') && <HelpKey on={help} flip={() => setHelp((h) => !h)} />}<Btn lit data-testid="close" onClick={onClose}>{t('Back to the dock', 'Volver al muelle')}</Btn></div>
    </Dialog>
  );
}

export function Pause({ s, onResume, onRestart, onSettings, onNotebook, onCases }: { s: S.Session; onResume: () => void; onRestart: () => void; onSettings: () => void; onNotebook: () => void; onCases: () => void }) {
  const best = S.rules(s).optimum, n = s.state.tides;
  return (
    <Dialog label={t('Pause', 'Pausa')} className="cnd-pause">
      <h2 className="cnd-heading">{t('Pause', 'Pausa')}</h2>
      <div className="cnd-readout">
        <span className="cnd-readout-dial"><Gauge tides={n} best={best} /></span>
        <p><span>{caseText(s.caseId).title.en}</span><span>{t('Tides', 'Mareas')} <b>{n}</b></span><span>{t('Best possible', 'Mejor posible')} <b>{best}</b></span></p>
        <TideBar tides={n} best={best} />
      </div>
      <Btn lit data-autofocus data-testid="resume" onClick={onResume}><Icon name="resume" /><span>{t('Continue', 'Continuar')}</span></Btn>
      <div className="cnd-keys">
        <Btn data-testid="restart" onClick={onRestart}><Icon name="restart" /><span>{t('Start again', 'Empezar de nuevo')}</span></Btn>
        <Btn onClick={onNotebook}><Icon name="book" /><span>{t('Notebook', 'Cuaderno')}</span></Btn>
        <Btn onClick={onSettings}><Icon name="settings" /><span>{t('Settings', 'Ajustes')}</span></Btn>
        <Btn data-testid="to-cases" onClick={onCases}><Icon name="banner" /><span>{t('Cases', 'Casos')}</span></Btn>
      </div>
      <div className="cnd-menu-foot"><LangSwitch /></div>
    </Dialog>
  );
}

export function Confirm({ what, onYes, onNo }: { what: 'restart' | 'cases'; onYes: () => void; onNo: () => void }) {
  return (
    <Dialog label={t('Are you sure?', '¿Seguro?')} className="cnd-confirm">
      <h2 className="cnd-heading">{what === 'restart' ? t('Start again?', '¿Empezar de nuevo?') : t('Leave this case?', '¿Dejar este caso?')}</h2>
      <p>{t('You will lose the notes of this case.', 'Perderás las notas de este caso.')}</p>
      <div className="cnd-actions"><Btn data-autofocus onClick={onNo}>{t('Keep playing', 'Seguir jugando')}</Btn><Btn lit data-testid="yes" onClick={onYes}>{what === 'restart' ? t('Start again', 'Empezar de nuevo') : t('Leave', 'Salir')}</Btn></div>
    </Dialog>
  );
}
