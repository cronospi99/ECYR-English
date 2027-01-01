/* Top of the game screen: tides gauge, "What if…?" tubes, notebook and pause,
   all plumbed to the edges of the screen. */
import { t, tx } from '@/lib/gameLang';
import { feedback } from '../feedback';
import type { World } from '../rules';
import * as S from '../session';
import { BookIcon, Gauge, PauseIcon, Plumbing, TideBar, Tube } from './Art';
import { Btn } from './bits';
import { DIFFICULTY, GAME_SUBTITLE } from './Menu';

export default function Hud<W extends World>({ s, set, away, onNotebook, onPause }: { s: S.Session<W>; /** People are crossing. */ away?: boolean; set: (s: S.Session<W>) => void; onNotebook: () => void; onPause: () => void }) {
  const rules = S.rules(s);
  const notes = s.laws.length + s.review.length;
  const tides = s.state.tides;
  return (
    <header className="cnd-hud">
      <div className="cnd-gauge" role="group" aria-label={t('Tides used', 'Mareas gastadas')}>
        <Plumbing />
        <Gauge tides={tides} best={rules.optimum} />
        <p className="cnd-gauge-disc" aria-live="polite">
          <strong data-testid="tides">{tides}</strong> <span>{tides === 1 ? t('tide', 'marea') : t('tides', 'mareas')}</span>
        </p>
        <TideBar tides={tides} best={rules.optimum} />
      </div>
      {rules.def.whatIfs > 0 && (
        <button type="button" className="cnd-tubes" data-testid="whatif" disabled={away || !S.canAsk(s)}
          aria-label={t(`What if…? (${s.whatIfs} left)`, `What if…? (quedan ${s.whatIfs})`)}
          onClick={() => { feedback.emit('select'); set(S.openWhatIf(s)); }}>
          <span className="cnd-rackbars">{Array.from({ length: rules.def.whatIfs }, (_, i) => <Tube key={i} full={i < s.whatIfs} />)}</span>
          <span className="cnd-tubes-name">What if…?</span>
        </button>
      )}
      <div className="cnd-where">
        <h1 className="cnd-sr">{GAME_SUBTITLE}</h1>
        <span>{tx(DIFFICULTY[s.difficulty].name)}{s.difficulty === 'hard' && ` · ${t('Case', 'Caso')} ${s.variant + 1}`}</span>
      </div>
      <Btn className="cnd-tool" data-testid="notebook" aria-label={`${t('Notebook', 'Cuaderno')} (${notes})`} onClick={onNotebook}><BookIcon /><span>{t('Notebook', 'Cuaderno')}</span></Btn>
      <Btn className="cnd-tool" data-testid="pause" aria-label={t('Pause', 'Pausa')} onClick={onPause}><PauseIcon /><span>{t('Pause', 'Pausa')}</span></Btn>
    </header>
  );
}
