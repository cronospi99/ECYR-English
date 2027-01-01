/* How to play, in five short steps with a drawing each. It opens by itself the first time. */
import { useState } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { Btn, Dialog } from '../../../ui/bits';
import type { Line } from '../../../sentences';
import { nameOf } from '../people';
import { Face, Knot, Mark } from './Icons';

const L = (en: string, es: string): Line => ({ en, es }), P = nameOf('Y1');
const STEPS: readonly { title: Line; text: Line; why: Line }[] = [
  { title: L('Ask', 'Pregunta'), text: L('Touch a question. The witness answers through the speaking tube. Each call costs 1 tide. Listening again is free.', 'Toca una pregunta. El testigo responde por el tubo. Cada llamada cuesta 1 marea. Oír otra vez es gratis.'), why: L('A witness who lies never says anything true.', 'Un testigo que miente nunca dice nada que sea verdad.') },
  { title: L('Write it down', 'Escríbelo'), text: L('You tell it later, so the sentence changes: “I was in bed” → He said he had been in bed.', 'Tú lo cuentas después, así que la oración cambia: «Estaba en la cama» → Dijo que había estado en la cama.'), why: L('Who spoke? About whom? When? If you change that, the file says something else.', '¿Quién habló? ¿De quién? ¿Cuándo? Si cambias eso, el expediente dice otra cosa.') },
  { title: L('Tie two records', 'Ata dos fichas'), text: L('Touch two records that can’t both be true, and tie them. New questions open.', 'Toca dos fichas que no puedan ser verdad a la vez y átalas. Se abren preguntas nuevas.'), why: L('A knot says “one of these two is lying”. It doesn’t say who.', 'Un nudo dice «una de estas dos personas miente». No dice quién.') },
  { title: L('Mark every witness', 'Marca a cada testigo'), text: L('Truth or lie? Two stories that fit together are strong against one that doesn’t.', '¿Verdad o mentira? Dos historias que encajan pesan más que una que no encaja.'), why: L('If it could still be another person, the clerk will show you how.', 'Si todavía pudo ser otra persona, el archivista te muestra cómo.') },
  { title: L('Seal the file', 'Sella el expediente'), text: L('The seal only goes down when the file proves who lied and every record is right.', 'El sello solo baja cuando el expediente prueba quién mintió y todas las fichas están bien.'), why: L('Fewer tides, more stars.', 'Menos mareas, más estrellas.') },
];
const Lips = () => <path d="M44 36c8-7 14-7 20 0M44 36c8 6 14 6 20 0M70 26c5 5 5 15 0 20M77 20c9 9 9 23 0 32" />;
const DRAW = [
  <div key="0" className="tes-step-art"><Face who="X1" big /><svg viewBox="40 14 50 44" aria-hidden><g fill="none" stroke="currentColor" strokeWidth="3.400" strokeLinecap="round"><Lips /></g></svg></div>,
  <div key="1" className="tes-step-art said"><q lang="en">I was in bed.</q><i>→</i><b lang="en">{P} said he <u>had been</u> in bed.</b></div>,
  <div key="2" className="tes-step-art"><Face who="X1" big /><Knot /><Face who="Y1" big /></div>,
  <div key="3" className="tes-step-art"><Mark label="honest" /><Mark label="liar" /></div>,
  <div key="4" className="tes-step-art seal"><svg viewBox="0 0 60 60" aria-hidden><circle cx="30" cy="30" r="24" fill="currentColor" fillOpacity=".2" stroke="currentColor" strokeWidth="3" /><path d="M30 12v36M14 22l32 16M46 22L14 38" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" /><circle cx="30" cy="30" r="9" fill="#2a1508" stroke="currentColor" strokeWidth="3" /></svg></div>,
];
export default function Guide({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0), s = STEPS[i], last = i === STEPS.length - 1, go = (d: number) => { feedback.emit('select'); setI((n) => Math.max(0, Math.min(STEPS.length - 1, n + d))); };
  return (
    <Dialog label={t('How to play', 'Cómo se juega')} className="cnd-notes tes-guide">
      <h2 className="cnd-heading">{t('How to play', 'Cómo se juega')}</h2>
      <div className="cnd-book" data-step={i} onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }}><div className="cnd-page" aria-live="polite">
        {DRAW[i]}<h3><b>{i + 1}</b> {t(s.title.en, s.title.es)}</h3><p>{t(s.text.en, s.text.es)}</p><p className="tes-why">{t(s.why.en, s.why.es)}</p>
      </div></div>
      <p className="tes-dots" aria-hidden>{STEPS.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</p>
      <div className="cnd-actions tes-keys"><Btn silent disabled={!i} data-testid="guide-back" onClick={() => go(-1)}>{t('Back', 'Atrás')}</Btn>{last ? <Btn lit data-testid="guide-done" onClick={onClose}>{t('Got it', 'Entendido')}</Btn> : <><Btn onClick={onClose} data-testid="guide-skip">{t('Skip', 'Saltar')}</Btn><Btn lit silent data-autofocus data-testid="guide-next" onClick={() => go(1)}>{t('Next', 'Siguiente')}</Btn></>}</div>
    </Dialog>
  );
}
