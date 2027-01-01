/* Pause, settings, notebook and the confirmation panel. */
import { useState, type CSSProperties, type ReactNode } from 'react';
import { t, tx } from '@/lib/gameLang';
import { feedback } from '../feedback';
import * as S from '../session';
import { KINDS } from '../rules';
import { Gauge, TideBar } from './Art';
import { Btn, Dialog, LangSwitch } from './bits';
import { Icon, Needle } from './Deco';
import type { Confirm } from './flow';
import { DIFFICULTY } from './Menu';
import { setSettings, useSettings, type Quality, type Settings } from './settings';

interface PauseProps { s: S.AnySession; onResume: () => void; onRestart: () => void; onSettings: () => void; onNotebook: () => void; onLevels: () => void }
export function Pause({ s, onResume, onRestart, onSettings, onNotebook, onLevels }: PauseProps) {
  const rules = S.rules(s);
  const across = KINDS.reduce((a, k) => a + s.state.far[k], 0), everyone = KINDS.reduce((a, k) => a + rules.def.people[k], 0);
  return (
    <Dialog label={t('Paused', 'En pausa')} className="cnd-pause">
      <h2 className="cnd-heading">{t('Paused', 'En pausa')}</h2>
      <div className="cnd-readout">
        <span className="cnd-readout-dial" aria-hidden><Gauge tides={s.state.tides} best={rules.optimum} /></span>
        <p>
          <b>{t(...DIFFICULTY[s.difficulty].name)}</b>
          <span>{t('Tides', 'Mareas')}: {s.state.tides}</span>
          <span>{tx(S.packFor(s).ui.done)}: {across}/{everyone}</span>
        </p>
        <TideBar tides={s.state.tides} best={rules.optimum} />
      </div>
      <Btn lit data-autofocus data-testid="resume" onClick={onResume}><Icon name="resume" />{t('Resume', 'Continuar')}</Btn>
      <div className="cnd-keys">
        <Btn data-testid="restart" onClick={onRestart}><Icon name="restart" />{t('Restart', 'Reiniciar')}</Btn>
        <Btn data-testid="settings" onClick={onSettings}><Icon name="settings" />{t('Settings', 'Ajustes')}</Btn>
        <Btn data-testid="pause-notebook" onClick={onNotebook}><Icon name="book" />{t('Notebook', 'Cuaderno')}</Btn>
        <Btn data-testid="levels" onClick={onLevels}><Icon name="banner" />{t('Levels', 'Niveles')}</Btn>
      </div>
    </Dialog>
  );
}

export function ConfirmPanel({ what, onYes, onNo }: { what: Confirm; onYes: () => void; onNo: () => void }) {
  const title = what === 'restart' ? t('Restart this level?', '¿Reiniciar este nivel?') : t('Leave this level?', '¿Salir de este nivel?');
  return (
    <Dialog label={title} className="cnd-confirm">
      <h2 className="cnd-heading">{title}</h2>
      <p>{t('Your progress in this game will be lost.', 'Perderás el progreso de esta partida.')}</p>
      <div className="cnd-actions">
        <Btn data-autofocus data-testid="confirm-no" onClick={onNo}>{t('Keep playing', 'Seguir jugando')}</Btn>
        <Btn lit data-testid="confirm-yes" onClick={onYes}>{what === 'restart' ? t('Restart', 'Reiniciar') : t('Leave', 'Salir')}</Btn>
      </div>
    </Dialog>
  );
}

function Switch({ label, on, onChange, name }: { label: string; on: boolean; onChange: (v: boolean) => void; name: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} data-set={name} className="cnd-switch" onClick={() => { feedback.emit('select'); onChange(!on); }}>
      <i />{on ? t('On', 'Sí') : t('Off', 'No')}
    </button>
  );
}

function Volume({ label, name, on, value }: { label: string; name: 'music' | 'sfx'; on: boolean; value: number }) {
  const flag = name === 'music' ? 'musicOn' : 'sfxOn';
  return (
    <div className="cnd-set">
      <span id={`cnd-${name}`}>{label}</span>
      <div className="cnd-volume">
        <Needle value={on ? value / 100 : 0} />
        <input type="range" style={{ '--v': `${value}%` } as CSSProperties} min={0} max={100} step={5} value={value} aria-labelledby={`cnd-${name}`} data-set={name} disabled={!on}
          onChange={(e) => setSettings({ [name]: Number(e.target.value) } as Partial<Settings>)}
          onPointerUp={() => { if (name === 'sfx') feedback.emit('slot'); }} />
        <output>{value}</output>
        <Switch name={flag} label={label} on={on} onChange={(v) => setSettings({ [flag]: v } as Partial<Settings>)} />
      </div>
    </div>
  );
}

function Choice<T extends string>({ label, name, value, options, onChange }: { label: string; name: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="cnd-set">
      <span id={`cnd-${name}`}>{label}</span>
      <div className="cnd-choice" role="group" aria-labelledby={`cnd-${name}`}>
        {options.map(([v, text]) => (
          <button key={v} type="button" data-set={name} data-value={v} aria-pressed={v === value} onClick={() => { feedback.emit('select'); onChange(v); }}>{text}</button>
        ))}
      </div>
    </div>
  );
}

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const s = useSettings();
  return (
    <Dialog label={t('Settings', 'Ajustes')} className="cnd-settings">
      <h2 className="cnd-heading">{t('Settings', 'Ajustes')}</h2>
      <div className="cnd-sets">
        <Volume label={t('Music', 'Música')} name="music" on={s.musicOn} value={s.music} />
        <Volume label={t('Sound effects', 'Efectos de sonido')} name="sfx" on={s.sfxOn} value={s.sfx} />
        <div className="cnd-set">
          <span>{t('Vibration', 'Vibración')}</span>
          <Switch name="vibration" label={t('Vibration', 'Vibración')} on={s.vibration} onChange={(v) => setSettings({ vibration: v })} />
        </div>
        <div className="cnd-set">
          <span>{t('Less motion', 'Menos movimiento')}</span>
          <Switch name="lessMotion" label={t('Less motion', 'Menos movimiento')} on={s.lessMotion} onChange={(v) => setSettings({ lessMotion: v })} />
        </div>
        <div className="cnd-set">
          <span>Show FPS</span>
          <Switch name="fps" label="Show FPS" on={s.fps} onChange={(v) => setSettings({ fps: v })} />
        </div>
        <Choice<Quality> label={t('Quality', 'Calidad')} name="quality" value={s.quality} onChange={(quality) => setSettings({ quality })}
          options={[['auto', 'Auto'], ['high', t('High', 'Alta')], ['medium', t('Medium', 'Media')], ['low', t('Low', 'Baja')]]} />
        <Choice<Settings['textSize']> label={t('Text size', 'Tamaño de texto')} name="textSize" value={s.textSize} onChange={(textSize) => setSettings({ textSize })}
          options={[['normal', t('Normal', 'Normal')], ['large', t('Large', 'Grande')]]} />
        <div className="cnd-set"><span>{t('Language', 'Idioma')}</span><LangSwitch /></div>
      </div>
      <Btn lit data-autofocus data-testid="close" onClick={onClose}><Icon name="close" />{t('Close', 'Cerrar')}</Btn>
    </Dialog>
  );
}

export function ReviewList({ s }: { s: S.AnySession }) {
  if (!s.review.length) return <p>{t('Nothing to review so far.', 'Nada que repasar por ahora.')}</p>;
  return (
    <>
      {(['form', 'prediction'] as const).map((type) => {
        const list = s.review.filter((r) => r.type === type);
        if (!list.length) return null;
        return (
          <div key={type} data-review={type}>
            <h4>{type === 'form' ? t('Verb form', 'Forma del verbo') : t('Prediction', 'Predicción')}</h4>
            <ul>{list.map((r) => <li key={r.said} lang="en"><s>{r.said}</s><br />{r.right}</li>)}</ul>
          </div>
        );
      })}
    </>
  );
}

const TABS = ['laws', 'fixed'] as const;

export function Notebook({ s, onClose }: { s: S.AnySession; onClose: () => void }): ReactNode {
  const [tab, setTab] = useState<(typeof TABS)[number]>('laws');
  const names = { laws: t('Laws', 'Leyes'), fixed: t('Corrected', 'Corregidas') };
  const pick = (next: (typeof TABS)[number]) => { if (next !== tab) { feedback.emit('select'); setTab(next); } };
  return (
    <Dialog label={t('Notebook', 'Cuaderno')} className="cnd-notes">
      <h2 className="cnd-heading">{t('Logbook', 'Bitácora')}</h2>
      <div className="cnd-tabs" role="tablist" aria-label={t('Notebook', 'Cuaderno')}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          const next = TABS[1 - TABS.indexOf(tab)];
          pick(next);
          e.currentTarget.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus();
        }}>
        {TABS.map((id) => (
          <button key={id} type="button" role="tab" data-tab={id} id={`cnd-tab-${id}`} aria-selected={tab === id} aria-controls={`cnd-page-${id}`} tabIndex={tab === id ? 0 : -1} onClick={() => pick(id)}>
            {names[id]} <b>{id === 'laws' ? s.laws.length : s.review.length}</b>
          </button>
        ))}
      </div>
      <div className="cnd-book">
        <div className="cnd-page" role="tabpanel" id="cnd-page-laws" aria-labelledby="cnd-tab-laws" hidden={tab !== 'laws'} tabIndex={0}>
          {s.laws.length === 0 ? (
            <>
              <p>{t('No laws yet: try things out. A law will look like this:', 'Aún no hay leyes: experimenta. Una ley se verá así:')}</p>
              <p className="cnd-example" lang="en"><small>{t('Example', 'Ejemplo')}</small>If you heat ice, it melts.</p>
            </>
          ) : <ul>{S.notebook(s).map((l) => <li key={l.en} lang="en">{l.en}<details><summary>ES</summary><span lang="es">{l.es}</span></details></li>)}</ul>}
        </div>
        <div className="cnd-page" role="tabpanel" id="cnd-page-fixed" aria-labelledby="cnd-tab-fixed" hidden={tab !== 'fixed'} tabIndex={0}>
          <ReviewList s={s} />
          {!s.review.length && <p className="cnd-example" lang="en"><small>{t('Example', 'Ejemplo')}</small><s>If it will rain, we will stay.</s><br />If it rains, we will stay.</p>}
        </div>
      </div>
      <Btn lit data-autofocus data-testid="close" onClick={onClose}><Icon name="close" />{t('Close', 'Cerrar')}</Btn>
    </Dialog>
  );
}
