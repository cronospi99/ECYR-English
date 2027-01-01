/* Pause, settings, notebook and the confirmation panel. */
import type { ReactNode } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../feedback';
import * as S from '../session';
import { Btn, Dialog, LangSwitch } from './bits';
import type { Confirm } from './flow';
import { setSettings, useSettings, type Quality, type Settings } from './settings';

export function Pause({ onResume, onRestart, onSettings, onNotebook, onLevels }: { onResume: () => void; onRestart: () => void; onSettings: () => void; onNotebook: () => void; onLevels: () => void }) {
  return (
    <Dialog label={t('Paused', 'En pausa')} className="cnd-pause">
      <h2 className="cnd-heading">{t('Paused', 'En pausa')}</h2>
      <Btn lit data-autofocus data-testid="resume" onClick={onResume}>{t('Resume', 'Continuar')}</Btn>
      <Btn data-testid="restart" onClick={onRestart}>{t('Restart', 'Reiniciar')}</Btn>
      <Btn data-testid="settings" onClick={onSettings}>{t('Settings', 'Ajustes')}</Btn>
      <Btn data-testid="pause-notebook" onClick={onNotebook}>{t('Notebook', 'Cuaderno')}</Btn>
      <Btn data-testid="levels" onClick={onLevels}>{t('Levels', 'Niveles')}</Btn>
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
        <input type="range" min={0} max={100} step={5} value={value} aria-labelledby={`cnd-${name}`} data-set={name} disabled={!on}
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
      <Btn lit data-autofocus data-testid="close" onClick={onClose}>{t('Close', 'Cerrar')}</Btn>
    </Dialog>
  );
}

export function ReviewList({ s }: { s: S.Session }) {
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

export function Notebook({ s, onClose }: { s: S.Session; onClose: () => void }): ReactNode {
  return (
    <Dialog label={t('Notebook', 'Cuaderno')} className="cnd-notes">
      <h2 className="cnd-heading">{t('Notebook', 'Cuaderno')}</h2>
      <h3>{t('Laws', 'Leyes')}</h3>
      {s.laws.length === 0 && <p>{t('No laws yet: try things out.', 'Aún no hay leyes: experimenta.')}</p>}
      <ul>{S.notebook(s).map((l) => <li key={l.en} lang="en">{l.en}<details><summary>ES</summary><span lang="es">{l.es}</span></details></li>)}</ul>
      <h3>{t('Corrected sentences', 'Oraciones corregidas')}</h3>
      <ReviewList s={s} />
      <Btn lit data-autofocus data-testid="close" onClick={onClose}>{t('Close', 'Cerrar')}</Btn>
    </Dialog>
  );
}
