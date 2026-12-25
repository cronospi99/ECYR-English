/** Los tres juegos, cada uno en su puesto de feria con toldo. El elegido abre el toldo y enciende el letrero. */
import type { CSSProperties } from 'react';
import { Check } from 'lucide-react';
import { radioKeys } from '@/components/game/toy';
import { t } from '@/lib/gameLang';
import { FairArt } from './FairArt';

export type Game = 'do' | 'look' | 'wear';
const BOOTHS: { id: Game; testId: string; color: string; en: string; es: string; den: string; des: string }[] = [
  { id: 'do', testId: 'ft-realistic', color: '#c62f3a', en: 'What are they doing?', es: '¿Qué están haciendo?', den: 'Find the woman who is taking a photo near the fountain.', des: 'Acciones y lugares: "Find the woman who is taking a photo."' },
  { id: 'look', testId: 'ft-realistic-look', color: '#2b55b0', en: 'What do they look like?', es: '¿Cómo son?', den: 'Find the tall man with a beard who is wearing a cap.', des: 'Cuerpo, pelo y ropa: "Find the tall man with a beard."' },
  { id: 'wear', testId: 'ft-wear-main', color: '#1f7a3d', en: 'Wear Them!', es: 'Wear Them!', den: 'Listen and dress a person for each season.', des: 'Escucha y viste a una persona para cada estación.' },
];

export function Booths({ value, onChange }: { value: Game; onChange: (g: Game) => void }) {
  return (
    <div role="radiogroup" aria-label={t('Game', 'Juego')} onKeyDown={radioKeys} className="fb">
      {BOOTHS.map((b) => {
        const on = b.id === value;
        return (
          <button key={b.id} type="button" role="radio" aria-checked={on} data-testid={b.testId} onClick={() => onChange(b.id)} className="fb-b" style={{ '--c': b.color } as CSSProperties}>
            <span className="fb-awn" aria-hidden>{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span>
            <span className="fb-in">
              <span className="fb-art"><FairArt id={b.id} fill /></span>
              <span className="fb-t">{t(b.en, b.es)}</span>
              <span className="fb-d">{t(b.den, b.des)}</span>
            </span>
            {on && <span className="ty-tick" aria-hidden><Check size={16} strokeWidth={4} /></span>}
          </button>
        );
      })}
    </div>
  );
}
