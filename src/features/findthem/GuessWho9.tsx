/** "Guess who" del preset A1 · Clases 37–38: 8–12 personas, 6 preguntas, ojos solo en el retrato "Look closer". */
import { useMemo, useState } from 'react';
import { RotateCcw, Search, Volume2, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { speak } from '@/lib/speech';
import { Character } from './Character';
import { Glossary } from './Glossary';
import { renderCharacterSVG } from './render';
import { usePortrait } from './gfx/hooks';
import type { Traits } from './traits';
import { ES9, GOOD_LOOKING_REPLY, GUESS_QUESTIONS, answerText9, chips9, dealGuess9, questionText9, type Chip9, type Known } from './unit9';
import { AppIcon } from '@/components/icons';

const GROUP_ES: Record<Chip9['group'], string> = { Body: 'Cuerpo', Hair: 'Pelo', Face: 'Cara', Clothes: 'Ropa' };
interface Asked { chip: Chip9; yes: boolean; q: string; a: string }

export default function GuessWho9({ onExit }: { onExit: () => void }) {
  const [seed, setSeed] = useState(() => (Math.random() * 1e9) | 0);
  const chips = useMemo(() => chips9(), []);
  const { cards, secret } = useMemo(() => dealGuess9(seed), [seed]);
  const [crossed, setCrossed] = useState<Set<number>>(new Set());
  const [asked, setAsked] = useState<Asked[]>([]);
  const [guessing, setGuessing] = useState(false);
  const [wrong, setWrong] = useState(0);
  const [won, setWon] = useState(false);
  const [group, setGroup] = useState<Chip9['group']>('Body');
  const [closer, setCloser] = useState<number | null>(null);
  const [trap, setTrap] = useState(false);
  const sec = cards[secret] as Traits;
  const left = GUESS_QUESTIONS - asked.length;
  const known: Known = null;

  const ask = (c: Chip9) => {
    if (won || left <= 0 || asked.some((a) => a.chip.id === c.id)) return;
    const yes = c.test(sec);
    const q = questionText9(c, known);
    setAsked((x) => [{ chip: c, yes, q, a: answerText9(c, yes, known) }, ...x]);
    setCrossed((s) => {
      const n = new Set(s);
      cards.forEach((card, i) => { if (c.test(card) !== yes) n.add(i); });
      return n;
    });
    try { speak(q, { rate: 0.92 }); } catch { /* sin voz */ }
  };
  const pick = (i: number) => {
    if (won || !guessing) return;
    if (i === secret) { setWon(true); setGuessing(false); return; }
    setWrong((n) => n + 1);
    setCrossed((s) => new Set(s).add(i));
    setGuessing(false);
  };
  const score = Math.max(10, 100 - asked.length * 8 - wrong * 20);
  const restart = () => { setSeed((Math.random() * 1e9) | 0); setCrossed(new Set()); setAsked([]); setGuessing(false); setWrong(0); setWon(false); setTrap(false); setCloser(null); };
  const shown = chips.filter((c) => c.group === group);
  // retrato 3D (cabeza y hombros, iris de color) con el mismo motor; SVG si no hay WebGL
  const p3d = usePortrait(closer == null ? null : (cards[closer] as Traits), 520);
  const portrait = useMemo(() => (closer == null || !p3d.svg ? '' : renderCharacterSVG(cards[closer] as Traits, { id: 'portrait', portrait: true, fit: true, title: 'Close-up' })), [closer, cards, p3d.svg]);

  return (
    <div className="space-y-4" data-testid="gw-root">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#10204a] px-4 py-3 text-white">
        <div className="text-[15px] font-bold">{t('Guess who: ask up to 6 yes/no questions. Use “Look closer” to see the eyes!', 'Adivina quién: haz hasta 6 preguntas de sí o no. ¡Usa “Look closer” para ver los ojos!')}</div>
        <div className="ml-auto flex items-center gap-3 text-[14px] font-black">
          <span data-testid="gw-asked">{t('Questions left', 'Preguntas')}: {left}/{GUESS_QUESTIONS}</span>
          <span data-testid="gw-left">{t('Left', 'Quedan')}: {cards.length - crossed.size}</span>
          <span>{t('Score', 'Puntos')}: {score}</span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6" data-testid="gw-cards">
        {cards.map((c, i) => {
          const out = crossed.has(i);
          const win = won && i === secret;
          return (
            <div key={i} className="relative">
              <button type="button" data-testid={`gw-card-${i}`} onClick={() => pick(i)} aria-label={`Card ${i + 1}${out ? ' (crossed out)' : ''}`}
                className={cn('relative flex h-[150px] w-full items-end justify-center overflow-hidden rounded-xl border-2 bg-gradient-to-b from-sky-50 to-white p-1 transition-all sm:h-[170px]',
                  win ? 'border-[#ffd23f] ring-4 ring-[#ffd23f]' : guessing && !out ? 'border-[#2f7df0] hover:scale-[1.03]' : 'border-black/10')}>
                <div style={{ opacity: out ? 0.28 : 1 }}><Character traits={c} id={`gw9${seed}-${i}`} height={132} /></div>
                {out && <svg viewBox="0 0 10 10" className="absolute inset-3" aria-hidden="true"><path d="M1 1L9 9M9 1L1 9" stroke="#d33" strokeWidth={0.9} strokeLinecap="round" /></svg>}
                <span className="absolute left-1 top-0.5 text-[11px] font-black text-black/40">{i + 1}</span>
              </button>
              <button type="button" data-testid={`gw-closer-${i}`} onClick={() => setCloser(i)} aria-label={`Look closer at card ${i + 1}`}
                className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-[#10204a] shadow ring-1 ring-black/15"><Search size={14} /></button>
            </div>
          );
        })}
      </div>

      {closer != null && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-label="Look closer" data-testid="gw-portrait" onClick={() => setCloser(null)}>
          <div className="relative w-[min(360px,90vw)] rounded-2xl bg-white p-4 text-center" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Close" onClick={() => setCloser(null)} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/8"><X size={16} /></button>
            <h3 className="text-[17px] font-black text-[#10204a]">Look closer · {closer + 1}</h3>
            {p3d.svg ? (
              <div className="mx-auto mt-2 h-[260px] w-[260px]" dangerouslySetInnerHTML={{ __html: portrait }} />
            ) : (
              <div className="mx-auto mt-2 grid h-[260px] w-[260px] place-items-center overflow-hidden rounded-xl bg-gradient-to-b from-sky-100 to-sky-50" data-portrait="3d">
                {p3d.url ? <img src={p3d.url} alt="Close-up" draggable={false} className="h-full w-full" /> : <span className="text-[13px] font-bold opacity-60" role="status">…</span>}
              </div>
            )}
            <p className="mt-1 text-[13px] opacity-70">{t('Eyes are only clear here.', 'Los ojos solo se ven bien aquí.')}</p>
          </div>
        </div>
      )}

      {won ? (
        <div className="rounded-2xl bg-emerald-50 p-4 text-[#10204a]" data-testid="gw-won">
          <div className="text-[20px] font-black">{t('You got it!', '¡Lo lograste!')} <AppIcon name="party" className="text-[#e0a800]" /> {t(`${asked.length} questions · ${score} points`, `${asked.length} preguntas · ${score} puntos`)}</div>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={restart} className="h-11 rounded-2xl bg-[#ffd23f] px-5 text-[15px] font-black"><RotateCcw size={16} className="mr-1 inline" />{t('Play again', 'Jugar otra vez')}</button>
            <button type="button" onClick={onExit} className="h-11 rounded-2xl bg-black/8 px-5 text-[15px] font-black">{t('Menu', 'Menú')}</button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <section className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/10">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {(Object.keys(GROUP_ES) as Chip9['group'][]).map((g) => (
                <button key={g} type="button" onClick={() => setGroup(g)} aria-pressed={group === g}
                  className={cn('h-9 rounded-xl px-3 text-[14px] font-black', group === g ? 'bg-[#2f7df0] text-white' : 'bg-black/8 text-[#10204a]')}>{t(g, GROUP_ES[g])}</button>
              ))}
              <button type="button" data-testid="gw-guess" onClick={() => setGuessing((g) => !g)} aria-pressed={guessing}
                className={cn('ml-auto h-9 rounded-xl px-4 text-[14px] font-black', guessing ? 'bg-[#d33] text-white' : 'bg-[#ffd23f] text-[#10204a]')}>
                {guessing ? t('Tap the card!', '¡Toca la carta!') : t('I know who it is!', '¡Ya sé quién es!')}
              </button>
            </div>
            <div className="flex flex-wrap gap-2" data-testid="gw-chips">
              {shown.map((c) => {
                const done = asked.find((a) => a.chip.id === c.id);
                return (
                  <button key={c.id} type="button" data-testid={`chip-${c.id}`} onClick={() => ask(c)} disabled={!!done || left <= 0}
                    className={cn('rounded-xl px-3 py-1.5 text-left text-[14px] font-bold ring-1 disabled:opacity-60', done ? (done.yes ? 'bg-emerald-100 ring-emerald-300' : 'bg-rose-100 ring-rose-300') : 'bg-white ring-black/15 hover:bg-sky-50')}>
                    {questionText9(c, known)}
                  </button>
                );
              })}
              <button type="button" data-testid="gw-trap" onClick={() => setTrap(true)}
                className="rounded-xl bg-white px-3 py-1.5 text-left text-[14px] font-bold italic ring-1 ring-black/15 hover:bg-amber-50">Is this person good-looking?</button>
            </div>
            {trap && <p className="mt-2 rounded-xl bg-amber-50 p-2 text-[14px] font-bold text-amber-900" data-testid="gw-trap-reply">{GOOD_LOOKING_REPLY} <span className="font-semibold opacity-80">({t('good-looking = attractive: an opinion, not a description. No question used.', 'good-looking = atractivo(a): es una opinión, no una descripción. No gastó pregunta.')})</span></p>}
            {left <= 0 && <p className="mt-2 text-[14px] font-black text-rose-800">{t('No questions left: now guess!', 'Sin preguntas: ¡ahora adivina!')}</p>}
          </section>
          <section className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/10" aria-live="polite" data-testid="gw-log">
            <div className="mb-1 flex items-center gap-2 text-[14px] font-black text-[#10204a]"><Volume2 size={15} />{t('Your questions', 'Tus preguntas')}</div>
            {asked.length === 0 && <p className="text-[13px] opacity-60">{t('Tap a question to ask it.', 'Toca una pregunta para hacerla.')}</p>}
            <ul className="max-h-52 space-y-1 overflow-auto text-[14px]">
              {asked.map((a, i) => (<li key={i}><span className="font-bold">{a.q}</span> <span className={a.yes ? 'text-emerald-700' : 'text-rose-700'}>{a.a}</span></li>))}
            </ul>
          </section>
        </div>
      )}
      <Glossary words={[...new Set([...asked.flatMap((a) => a.chip.words), 'eyes', 'good-looking'])]} dict={ES9} title={t('Words in your questions', 'Palabras de tus preguntas')} allWords={[...new Set(chips.flatMap((c) => c.words))]} />
      {wrong > 0 && !won && <p className="text-[13px] font-bold text-rose-700">{t('Not that one! Keep asking.', '¡Esa no! Sigue preguntando.')}</p>}
      {!won && <button type="button" onClick={onExit} className="text-[13px] font-bold underline opacity-70">{t('Back to menu', 'Volver al menú')}</button>}
    </div>
  );
}
