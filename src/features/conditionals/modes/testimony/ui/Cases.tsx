/* The six files, two for each level. */
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Emblem, Star } from '../../../ui/Art';
import { Btn, LangSwitch } from '../../../ui/bits';
import { casesOf, type TestimonyLevel } from '../cases';
import { storyOf } from '../story';
import { nextCase, starsOf } from './progress';

const LEVELS: { id: TestimonyLevel; name: [string, string]; cefr: string; shape: string }[] = [
  { id: 'easy', name: ['Easy', 'Fácil'], cefr: 'B1', shape: 'said · told me · had been' },
  { id: 'medium', name: ['Medium', 'Medio'], cefr: 'B1', shape: 'asked whether · told him to' },
  { id: 'hard', name: ['Hard', 'Difícil'], cefr: 'B2', shape: 'admitted · denied · warned · offered' },
];
export const picture = (name: string) => new URL(`${import.meta.env.BASE_URL}images/conditionals/testimony/${name}.webp`, document.baseURI).href;
export default function Cases({ onChoose, onExit, onSettings, onGuide }: { onChoose: (id: string) => void; onExit: () => void; onSettings: () => void; onGuide: () => void }) {
  const next = nextCase(); let n = 0;
  return (
    <main className="tes-cases">
      <header><h1 className="cnd-deco">{t('Testimony', 'Testimonios')}</h1><p>{t('Listen to each witness, write down what they said, and find out who is lying.', 'Escucha a cada testigo, escribe lo que dijo y averigua quién miente.')}</p></header>
      <div className="tes-levels">
        {LEVELS.map((l) => (
          <section key={l.id} aria-label={`${t(...l.name)} ${l.cefr}`}>
            <h2><Emblem level={l.id} /><span>{t(...l.name)} <em>{l.cefr}</em></span><small lang="en">{l.shape}</small></h2>
            {casesOf(l.id).map((id) => { const c = storyOf(id), stars = starsOf(id); n++; return (
              <button key={id} type="button" data-case={id} className={`tes-case${id === next ? ' next' : ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); }} onClick={() => { feedback.emit('select'); onChoose(id); }}>
                <img src={picture(id)} alt="" width={768} height={512} loading="eager" /><span className="tes-case-name"><small>{t('File', 'Expediente')} {n}</small><b lang="en">{c.title.en}</b></span>
                <span className="cnd-ministars" role="img" aria-label={`${stars} / 3 ${t('stars', 'estrellas')}`}>{[0, 1, 2].map((i) => <Star key={i} on={i < stars} />)}</span>
              </button>); })}
          </section>
        ))}
      </div>
      <footer className="cnd-menu-screen"><Btn data-testid="exit" onClick={onExit}>{t('Modes', 'Modos')}</Btn><Btn data-testid="guide" onClick={onGuide}>{t('How to play', 'Cómo se juega')}</Btn><Btn onClick={onSettings}>{t('Settings', 'Ajustes')}</Btn><LangSwitch /></footer>
    </main>
  );
}
