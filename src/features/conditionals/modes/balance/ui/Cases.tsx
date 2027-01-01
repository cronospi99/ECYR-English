/* The six loads, two for each level. */
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Emblem, Star } from '../../../ui/Art';
import { Btn, LangSwitch } from '../../../ui/bits';
import { casesOf, type BalanceLevel } from '../cases';
import { storyOf } from '../story';
import { nextCase, starsOf } from './progress';

const LEVELS: { id: BalanceLevel; name: [string, string]; cefr: string; shape: string }[] = [
  { id: 'easy', name: ['Easy', 'Fácil'], cefr: 'A2', shape: 'heavier than · the heaviest' },
  { id: 'medium', name: ['Medium', 'Medio'], cefr: 'A2–B1', shape: 'as heavy as · too · enough' },
  { id: 'hard', name: ['Hard', 'Difícil'], cefr: 'B1', shape: 'slightly · far · twice as' },
];
export const picture = (name: string) => new URL(`${import.meta.env.BASE_URL}images/conditionals/balance/${name}.webp`, document.baseURI).href;
export default function Cases({ onChoose, onExit, onSettings }: { onChoose: (id: string) => void; onExit: () => void; onSettings: () => void }) {
  const next = nextCase(); let n = 0;
  return (
    <main className="bal-cases">
      <header><h1 className="cnd-deco">{t('Balance', 'Equilibrio')}</h1><p>{t('Weigh it, say what the scale showed, and load the submarine so that it goes down straight.', 'Pesa, di qué mostró la balanza y carga el submarino para que baje derecho.')}</p></header>
      <div className="bal-levels">
        {LEVELS.map((l) => (
          <section key={l.id} aria-label={`${t(...l.name)} ${l.cefr}`}>
            <h2><Emblem level={l.id} /><span>{t(...l.name)} <em>{l.cefr}</em></span><small lang="en">{l.shape}</small></h2>
            {casesOf(l.id).map((id) => { const c = storyOf(id), stars = starsOf(id); n++; return (
              <button key={id} type="button" data-case={id} className={`bal-case${id === next ? ' next' : ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); }} onClick={() => { feedback.emit('select'); onChoose(id); }}>
                <img src={picture(id)} alt="" width={768} height={512} loading="eager" /><span className="bal-case-name"><small>{t('Case', 'Caso')} {n}</small><b lang="en">{c.title.en}</b></span>
                <span className="cnd-ministars" role="img" aria-label={`${stars} / 3 ${t('stars', 'estrellas')}`}>{[0, 1, 2].map((i) => <Star key={i} on={i < stars} />)}</span>
              </button>); })}
          </section>
        ))}
      </div>
      <footer className="cnd-menu-screen"><Btn data-testid="exit" onClick={onExit}>{t('Modes', 'Modos')}</Btn><Btn onClick={onSettings}>{t('Settings', 'Ajustes')}</Btn><LangSwitch /></footer>
    </main>
  );
}
