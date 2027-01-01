/* Panels over the lock: the case file, the notebook, the pause and the question before losing a plan. */
import { useState, type ReactNode } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Gauge, TideBar } from '../../../ui/Art';
import { Btn, Dialog, LangSwitch } from '../../../ui/bits';
import { Icon } from '../../../ui/Deco';
import { LEVELS, CASES } from '../cases';
import type { Connector } from '../plan';
import * as S from '../session';
import { faultLine, LOCK_RULES, NOTEBOOK, reasonLine, storyOf } from '../story';
import { brokenLine, CONNECTOR_WORDS, orderOf, sequenceLine } from '../text';
import { found } from './progress';
import { Meaning, Say } from './Say';

const HelpKey = ({ on, flip }: { on: boolean; flip: () => void }) => <Btn className="cnd-help" aria-pressed={on} onClick={flip}>{on ? 'Ocultar ayuda' : 'Ayuda en español'}</Btn>;

/** The facts of this lock, and what is true in every lock. */
function Facts({ id, help }: { id: string; help: boolean }) {
  const [word, setWord] = useState<string | null>(null), c = storyOf(id);
  return (
    <>
      <p className="ded-question"><Say line={c.story} help={help} onWord={setWord} /></p>
      <h4>{t('What we know', 'Lo que sabemos')}</h4>
      <ul className="ded-facts">{Object.entries(c.known).map(([k, l]) => <li key={k}><Say line={l} help={help} onWord={setWord} /></li>)}</ul>
      <h4>{t('In every lock', 'En toda esclusa')}</h4>
      <ul className="ded-facts">{LOCK_RULES.map((l) => <li key={l.en}><Say line={l} help={help} onWord={setWord} /></li>)}</ul>
      <Meaning word={word} help={help} />
    </>
  );
}

export function CaseFile({ id, onStart, onCases }: { id: string; onStart: () => void; onCases: () => void }) {
  const [help, setHelp] = useState(false), c = storyOf(id);
  return (
    <Dialog label={c.title.en} className="cnd-notes ded-file">
      <h2 className="cnd-heading">{c.title.en}{help && <span className="cnd-sub" lang="es">{c.title.es}</span>}</h2>
      <div className="cnd-book"><div className="cnd-page">
        <Facts id={id} help={help} />
        <p className="seq-voice"><Say line={c.start} help={help} /></p>
      </div></div>
      <div className="cnd-actions ded-foot">
        <Btn onClick={onCases}>{t('Cases', 'Casos')}</Btn>
        <HelpKey on={help} flip={() => setHelp((h) => !h)} />
        <Btn lit data-autofocus data-testid="start" onClick={onStart}>{t('Make a plan', 'Hacer un plan')}</Btn>
      </div>
    </Dialog>
  );
}

export function ReviewList({ s, help = false }: { s: S.Session; help?: boolean }): ReactNode {
  if (!s.review.length) return <p>{t('Nothing to review. Well done!', 'Nada para repasar. ¡Muy bien!')}</p>;
  return (
    <ul className="ded-review">
      {s.review.map((r) => {
        const k = JSON.stringify(r);
        if (r.type === 'form') { const l = brokenLine(s.caseId, r.line, r.slip, orderOf(r.line)); return <li key={k}><s lang="en">{l.en}</s> <strong lang="en">{l.fix.en}</strong><small>{t(l.why[0], l.why[1])}</small></li>; }
        return <li key={k}>{r.fault && <><Say line={faultLine(s.caseId, r.fault)} help={help} /> </>}<strong><Say line={reasonLine(s.caseId, r.reason)} help={help} /></strong></li>;
      })}
    </ul>
  );
}

/** The plan as a list, for the ending. */
export function Plan({ s, help }: { s: S.Session; help: boolean }) {
  return <ol className="ded-lines-said">{s.plan.map((x) => <li key={x}><strong><Say line={sequenceLine(s.caseId, x, orderOf(x))} help={help} /></strong></li>)}</ol>;
}

/** Every connector that some case uses, easiest first. */
const TAUGHT = [...new Set(LEVELS.flatMap((l) => CASES.filter((c) => c.level === l).flatMap((c) => c.says)))] as Connector[];
function Rules({ help }: { help: boolean }) {
  const f = found();
  return (
    <>
      <h4>{t('What each word promises', 'Lo que promete cada palabra')}</h4>
      {!f.length && <p>{t('Each rule is written here the first time you use it well.', 'Cada regla se escribe aquí la primera vez que la usas bien.')}</p>}
      <ul className="ded-rules seq-rules">
        {TAUGHT.map((k) => {
          const on = f.includes(k), n = NOTEBOOK[k];
          return <li key={k} data-found={on}><b lang="en">{CONNECTOR_WORDS[k].en}</b><span>{on ? <><Say line={n.rule} help={help} /><em><Say line={n.contrast} help={help} /></em></> : t('not discovered yet', 'sin descubrir')}</span></li>;
        })}
      </ul>
    </>
  );
}

const TABS = ['case', 'rules', 'review'] as const;
export function Notebook({ s, onClose }: { s: S.Session; onClose: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('case'), [help, setHelp] = useState(false);
  const name = { case: t('The case', 'El caso'), rules: t('Rules', 'Reglas'), review: t('To review', 'Para repasar') };
  return (
    <Dialog label={t('Notebook', 'Cuaderno')} className="cnd-notes ded-notes">
      <div className="cnd-tabs" role="tablist" aria-label={t('Notebook', 'Cuaderno')} onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        const next = TABS[(TABS.indexOf(tab) + d + TABS.length) % TABS.length];
        setTab(next);
        document.getElementById(`seq-tab-${next}`)?.focus();
      }}>
        {TABS.map((k) => <button key={k} id={`seq-tab-${k}`} type="button" role="tab" aria-selected={tab === k} aria-controls="seq-page" tabIndex={tab === k ? 0 : -1} data-autofocus={tab === k || undefined} onClick={() => { feedback.emit('select'); setTab(k); }}>{name[k]}{k === 'review' && s.review.length > 0 && <> <b>{s.review.length}</b></>}</button>)}
      </div>
      <div className="cnd-book" id="seq-page" role="tabpanel" aria-labelledby={`seq-tab-${tab}`}>
        <div className="cnd-page">
          {tab === 'case' && <Facts id={s.caseId} help={help} />}
          {tab === 'rules' && <Rules help={help} />}
          {tab === 'review' && <ReviewList s={s} help={help} />}
        </div>
      </div>
      <div className="cnd-actions ded-foot"><HelpKey on={help} flip={() => setHelp((h) => !h)} /><Btn lit data-testid="close" onClick={onClose}>{t('Back to the lock', 'Volver a la esclusa')}</Btn></div>
    </Dialog>
  );
}

export function Pause({ s, onResume, onRestart, onSettings, onNotebook, onCases }: { s: S.Session; onResume: () => void; onRestart: () => void; onSettings: () => void; onNotebook: () => void; onCases: () => void }) {
  const best = S.rules(s).optimum, n = S.tidesOf(s);
  return (
    <Dialog label={t('Pause', 'Pausa')} className="cnd-pause">
      <h2 className="cnd-heading">{t('Pause', 'Pausa')}</h2>
      <div className="cnd-readout">
        <span className="cnd-readout-dial"><Gauge tides={n} best={best} /></span>
        <p><span>{storyOf(s.caseId).title.en}</span><span>{t('Turns', 'Turnos')} <b>{n}</b></span><span>{t('Best possible', 'Mejor posible')} <b>{best}</b></span></p>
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
      <p>{t('You will lose your plan.', 'Perderás tu plan.')}</p>
      <div className="cnd-actions"><Btn data-autofocus onClick={onNo}>{t('Keep playing', 'Seguir jugando')}</Btn><Btn lit data-testid="yes" onClick={onYes}>{what === 'restart' ? t('Start again', 'Empezar de nuevo') : t('Leave', 'Salir')}</Btn></div>
    </Dialog>
  );
}
