/* The six case files, two for each level, over the dock. */
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Emblem, Star } from '../../../ui/Art';
import { Btn, LangSwitch } from '../../../ui/bits';
import type { DeductionLevel } from '../cases';
import { casesOf } from '../session';
import { caseText } from '../sentences';
import { picture } from './picture';
import { nextCase, starsOf } from './progress';

const LEVELS: { id: DeductionLevel; name: [string, string]; cefr: string; shape: string }[] = [
  { id: 'easy', name: ['Easy', 'Fácil'], cefr: 'B1', shape: 'must be · might be · can’t be' },
  { id: 'medium', name: ['Medium', 'Medio'], cefr: 'B2', shape: 'must have + participle' },
  { id: 'hard', name: ['Hard', 'Difícil'], cefr: 'C1', shape: 'must have been + -ing / participle' },
];

/** What each cover shows: something that can be seen from the start. */
const COVER: Record<string, string> = { crank: 'full-hands', lamp: 'dry-glass', raft: 'lamp-on-raft', oar: 'hidden-hook', rope: 'frayed-end', can: 'wrapped-bell' };

export default function Cases({ onChoose, onExit, onSettings }: { onChoose: (id: string) => void; onExit: () => void; onSettings: () => void }) {
  const next = nextCase();
  let n = 0;
  return (
    <main className="ded-cases">
      <header>
        <h1 className="cnd-deco">{t('Deduction', 'Deducción')}</h1>
        <p>{t('Something odd happened on the dock last night. Look around and say what you can be sure about.', 'Anoche pasó algo raro en el muelle. Mira bien y di de qué se puede estar seguro.')}</p>
      </header>
      <div className="ded-levels">
        {LEVELS.map((l) => (
          <section key={l.id} aria-label={`${t(...l.name)} ${l.cefr}`}>
            <h2><Emblem level={l.id} /><span>{t(...l.name)} <em>{l.cefr}</em></span><small lang="en">{l.shape}</small></h2>
            {casesOf(l.id).map((id) => {
              const c = caseText(id), stars = starsOf(id);
              n++;
              return (
                <button key={id} type="button" data-case={id} className={`ded-case${id === next ? ' next' : ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); }} onClick={() => { feedback.emit('select'); onChoose(id); }}>
                  <img src={picture(`${id}-${COVER[id]}`)} alt="" width={768} height={512} loading="eager" />
                  <span className="ded-case-name"><small>{t('Case', 'Caso')} {n}</small><b lang="en">{c.title.en}</b></span>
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
