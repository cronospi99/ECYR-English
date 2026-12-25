/* The three kinds of step of the game (write, draw, describe): words, colour, icon and the route of the round. */
import { cn } from '@/lib/cn';
import { t } from '@/features/classwars/i18n';
import { kindOf, type Kind } from '../game';

export const KIND: Record<Kind, { title: [string, string]; hint: [string, string]; verb: [string, string]; color: string; pose: 'think' | 'draw' | 'idle' }> = {
  write: { title: ['Write a sentence', 'Escribe una frase'], hint: ['In English! Something fun that can be drawn.', '¡En inglés! Algo divertido que se pueda dibujar.'], verb: ['wrote', 'escribió'], color: '#ee6c2b', pose: 'think' },
  draw: { title: ['Draw this sentence', 'Dibuja esta frase'], hint: ['No letters or words in your drawing!', '¡Sin letras ni palabras en el dibujo!'], verb: ['drew', 'dibujó'], color: '#4fa9c4', pose: 'draw' },
  describe: { title: ['What is happening?', '¿Qué está pasando?'], hint: ['Describe the drawing in one English sentence.', 'Describe el dibujo en una frase en inglés.'], verb: ['described', 'describió'], color: '#d9a441', pose: 'idle' },
};

/** Own icons, same stroke: pencil line, brush blob, speech screen. */
export function KindIcon({ kind, size = 22 }: { kind: Kind; size?: number | string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {kind === 'write' && <><path d="M4 20l1.200-5L16 4.200q2-1.500 3.600.2T19.800 8L9 18.800z" /><path d="M14 6.500l3.500 3.500M13 20h7" /></>}
      {kind === 'draw' && <><path d="M12 3.500c-5.500 0-9 3.600-9 8.300 0 5 3.800 8.700 8.500 8.700 2.300 0 2-2 1.500-3-.6-1.500.3-3 2.200-3H18c2 0 3-1.300 3-3.300 0-4.200-3.800-7.700-9-7.700z" /><path d="M7.500 12h.01M10 7.800h.01M15 7.800h.01" strokeWidth="3" /></>}
      {kind === 'describe' && <><path d="M5 5.500Q12 3.500 19 5.500q2 .6 2 3V13q0 2.400-2 3-2.500.7-5 .8L9.500 21v-4.200Q7 16.600 5 16q-2-.6-2-3V8.500q0-2.400 2-3z" /><path d="M8 9.200h8M8 12.500h5" /></>}
    </svg>
  );
}

/** The route of the round: one station per step. */
export function StepRail({ step, steps, compact }: { step: number; steps: number; compact?: boolean }) {
  return (
    <div className="flex items-center" role="img" aria-label={`${t('Round', 'Ronda')} ${step + 1}/${steps}`}>
      {Array.from({ length: steps }, (_, i) => {
        const on = i === step, past = i < step, k = kindOf(i);
        return (
          <span key={i} className="flex items-center">
            {i > 0 && <span style={{ width: compact ? 7 : 20, height: 3, background: past || on ? '#d9a441' : 'rgba(244,233,211,.3)' }} />}
            <span className={cn('grid place-items-center rounded-full', on && 'dd-pop')} style={{ width: on ? (compact ? 28 : 44) : compact ? 12 : 26, height: on ? (compact ? 28 : 44) : compact ? 12 : 26, background: on ? KIND[k].color : past ? '#d9a441' : 'transparent', color: '#0b2a3f', boxShadow: on || past ? undefined : 'inset 0 0 0 2px rgba(244,233,211,.45)' }}>
              {on ? <KindIcon kind={k} size={compact ? 17 : 26} /> : !compact && <span style={{ color: past ? '#0b2a3f' : 'rgba(244,233,211,.7)' }}><KindIcon kind={k} size={14} /></span>}
            </span>
          </span>
        );
      })}
    </div>
  );
}
