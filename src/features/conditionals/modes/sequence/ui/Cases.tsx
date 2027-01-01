/* The six cases, two for each level, over the lock. */
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Emblem, Star } from '../../../ui/Art';
import { Btn, LangSwitch } from '../../../ui/bits';
import type { SequenceLevel } from '../cases';
import { casesOf } from '../session';
import { storyOf } from '../story';
import { picture } from './picture';
import { nextCase, starsOf } from './progress';

const LEVELS: { id: SequenceLevel; name: [string, string]; cefr: string; shape: string }[] = [
  { id: 'easy', name: ['Easy', 'Fácil'], cefr: 'A2', shape: 'before · after · when' },
  { id: 'medium', name: ['Medium', 'Medio'], cefr: 'B1', shape: 'until · as soon as' },
  { id: 'hard', name: ['Hard', 'Difícil'], cefr: 'B2', shape: 'by the time + will have done' },
];

export default function Cases({ onChoose, onExit, onSettings }: { onChoose: (id: string) => void; onExit: () => void; onSettings: () => void }) {
  const next = nextCase();
  let n = 0;
  return (
    <main className="ded-cases seq-cases">
      <header>
        <h1 className="cnd-deco">{t('Sequence', 'Secuencia')}</h1>
        <p>{t('The Tidal Lock joins the city and the sea. Say what happens before, after or until something else, then pull the lever.', 'La esclusa une la ciudad y el mar. Di qué pasa antes, después o hasta que pase otra cosa, y tira de la palanca.')}</p>
      </header>
      <div className="ded-levels">
        {LEVELS.map((l) => (
          <section key={l.id} aria-label={`${t(...l.name)} ${l.cefr}`}>
            <h2><Emblem level={l.id} /><span>{t(...l.name)} <em>{l.cefr}</em></span><small lang="en">{l.shape}</small></h2>
            {casesOf(l.id).map((id) => {
              const stars = starsOf(id);
              n++;
              return (
                <button key={id} type="button" data-case={id} className={`ded-case${id === next ? ' next' : ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); }} onClick={() => { feedback.emit('select'); onChoose(id); }}>
                  <img src={picture(id)} alt="" width={768} height={432} loading="eager" />
                  <span className="ded-case-name"><small>{t('Case', 'Caso')} {n}</small><b lang="en">{storyOf(id).title.en}</b></span>
                  <span className="cnd-ministars" role="img" aria-label={`${stars} / 3 ${t('stars', 'estrellas')}`}>{[0, 1, 2].map((i) => <Star key={i} on={i < stars} />)}</span>
                </button>
              );
            })}
          </section>
        ))}
      </div>
      <footer className="cnd-menu-screen">
        <Btn data-testid="exit" onClick={onExit}>{t('Modes', 'Modos')}</Btn>
        <Btn onClick={onSettings}>{t('Settings', 'Ajustes')}</Btn>
        <LangSwitch />
      </footer>
    </main>
  );
}
