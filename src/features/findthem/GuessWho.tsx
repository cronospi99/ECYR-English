import { useMemo, useState } from 'react';
import { RotateCcw, Volume2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { speak } from '@/lib/speech';
import { Character } from './Character';
import { ALL_CLAUSES, ES, rankOf, type Clause, type Level } from './describe';
import { mulberry32, randomTraits, type Traits } from './traits';
import { Glossary } from './Glossary';
import { AppIcon } from '@/components/icons';

interface Chip { id: string; slot: string; words: string[]; kind: 'has' | 'is' | 'wearing'; text: string; test: (t: Traits) => boolean; group: string }

const GROUPS: Record<string, string> = {
  height: 'Body', age: 'Body', build: 'Body', skin: 'Body',
  hairStyle: 'Hair', hairColor: 'Hair', facial: 'Face', glasses: 'Face', freckles: 'Face', scar: 'Face', earrings: 'Face',
  hat: 'Clothes', topType: 'Clothes', topColor: 'Clothes', topPattern: 'Clothes', bottoms: 'Clothes',
  scarf: 'Extras', backpack: 'Extras', umbrella: 'Extras', tattoo: 'Extras', watch: 'Extras',
};
const GROUP_ES: Record<string, string> = { Body: 'Cuerpo', Hair: 'Pelo', Face: 'Cara', Clothes: 'Ropa', Extras: 'Extras' };

export function chipsFor(level: Level): Chip[] {
  const lr = rankOf(level);
  const chips: Chip[] = [
    { id: 'gender:f', slot: 'gender', words: ['woman'], kind: 'is', text: 'a woman', test: (x) => x.gender === 'female', group: 'Body' },
    { id: 'gender:m', slot: 'gender', words: ['man'], kind: 'is', text: 'a man', test: (x) => x.gender === 'male', group: 'Body' },
  ];
  for (const c of ALL_CLAUSES as readonly Clause[]) {
    if (!c.simple || c.neg || c.rank > lr || !GROUPS[c.slot]) continue;
    chips.push({ id: c.id, slot: c.slot, words: c.words, kind: c.q.kind, text: c.q.text, test: c.test, group: GROUPS[c.slot] as string });
  }
  return chips;
}

type Known = 'female' | 'male' | null;
export function questionText(c: Chip, known: Known): string {
  const s = known === 'female' ? 'she' : known === 'male' ? 'he' : 'this person';
  if (c.id.startsWith('gender')) return `Is it ${c.text}?`;
  if (c.kind === 'has') return `Has ${s} got ${c.text}?`;
  if (c.kind === 'wearing') return `Is ${s} wearing ${c.text}?`;
  return `Is ${s} ${c.text}?`;
}
export function answerText(c: Chip, yes: boolean, known: Known): string {
  const plural = known === null;
  const s = known === 'female' ? 'she' : known === 'male' ? 'he' : 'they';
  if (c.id.startsWith('gender')) return yes ? 'Yes, it is.' : 'No, it isn\'t.';
  if (c.kind === 'has') return yes ? `Yes, ${s} ${plural ? 'have' : 'has'}.` : `No, ${s} ${plural ? 'haven\'t' : 'hasn\'t'}.`;
  return yes ? `Yes, ${s} ${plural ? 'are' : 'is'}.` : `No, ${s} ${plural ? 'aren\'t' : 'isn\'t'}.`;
}

function dealCards(seed: number, chips: Chip[]): Traits[] {
  const rng = mulberry32(seed);
  let best: Traits[] = [];
  for (let att = 0; att < 300; att++) {
    const cards = Array.from({ length: 16 }, () => randomTraits(rng));
    const sig = cards.map((c) => chips.map((x) => (x.test(c) ? '1' : '0')).join(''));
    if (new Set(sig).size === 16) return cards;
    best = cards;
  }
  return best;
}

interface Asked { chip: Chip; yes: boolean; q: string; a: string }

export default function GuessWho({ level, onExit }: { level: Level; onExit: () => void }) {
  const [seed, setSeed] = useState(() => (Math.random() * 1e9) | 0);
  const chips = useMemo(() => chipsFor(level), [level]);
  const cards = useMemo(() => dealCards(seed, chips), [seed, chips]);
  const secret = useMemo(() => Math.floor(mulberry32(seed + 1)() * 16), [seed]);
  const [crossed, setCrossed] = useState<Set<number>>(new Set());
  const [asked, setAsked] = useState<Asked[]>([]);
  const [guessing, setGuessing] = useState(false);
  const [wrongGuesses, setWrongGuesses] = useState(0);
  const [won, setWon] = useState(false);
  const [group, setGroup] = useState('Body');
  const known: Known = asked.some((a) => a.chip.id === 'gender:f') ? (cards[secret]?.gender === 'female' ? 'female' : 'male') : asked.some((a) => a.chip.id === 'gender:m') ? (cards[secret]?.gender === 'male' ? 'male' : 'female') : null;
  const sec = cards[secret] as Traits;

  const ask = (c: Chip) => {
    if (won || asked.some((a) => a.chip.id === c.id)) return;
    const yes = c.test(sec);
    const q = questionText(c, known);
    const a = answerText(c, yes, known);
    setAsked((x) => [{ chip: c, yes, q, a }, ...x]);
    setCrossed((s) => {
      const n = new Set(s);
      cards.forEach((card, i) => { if (c.test(card) !== yes) n.add(i); });
      return n;
    });
    try { speak(q, { rate: 0.92 }); } catch { /* sin voz */ }
  };
  const pick = (i: number) => {
    if (won) return;
    if (!guessing) return;
    if (i === secret) { setWon(true); setGuessing(false); return; }
    setWrongGuesses((n) => n + 1);
    setCrossed((s) => new Set(s).add(i));
    setGuessing(false);
  };
  const score = Math.max(10, 100 - asked.length * 4 - wrongGuesses * 20);
  const left = cards.length - crossed.size;
  const restart = () => { setSeed((Math.random() * 1e9) | 0); setCrossed(new Set()); setAsked([]); setGuessing(false); setWrongGuesses(0); setWon(false); };
  const askedWords = asked.flatMap((a) => a.chip.words);
  const shownChips = chips.filter((c) => c.group === group);

  return (
    <div className="space-y-4" data-testid="gw-root">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#10204a] px-4 py-3 text-white">
        <div className="text-[15px] font-bold">{t('Guess who: I have hidden one person. Ask yes/no questions!', 'Adivina quién: he escondido a una persona. ¡Haz preguntas de sí o no!')}</div>
        <div className="ml-auto flex items-center gap-3 text-[14px] font-black">
          <span data-testid="gw-asked">{t('Questions', 'Preguntas')}: {asked.length}</span>
          <span data-testid="gw-left">{t('Left', 'Quedan')}: {left}</span>
          <span>{t('Score', 'Puntos')}: {score}</span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8" data-testid="gw-cards">
        {cards.map((c, i) => {
          const out = crossed.has(i);
          const win = won && i === secret;
          return (
            <button
              key={i} type="button" data-testid={`gw-card-${i}`} onClick={() => pick(i)} aria-label={`Card ${i + 1}${out ? ' (crossed out)' : ''}`}
              className={cn('relative flex h-[150px] items-end justify-center overflow-hidden rounded-xl border-2 bg-gradient-to-b from-sky-50 to-white p-1 transition-all sm:h-[170px]',
                win ? 'border-[#ffd23f] ring-4 ring-[#ffd23f]' : guessing && !out ? 'border-[#2f7df0] hover:scale-[1.03]' : 'border-black/10')}
            >
              <div style={{ opacity: out ? 0.28 : 1 }}><Character traits={c} id={`gw${seed}-${i}`} height={132} /></div>
              {out && (
                <svg viewBox="0 0 10 10" className="absolute inset-3" aria-hidden="true"><path d="M1 1L9 9M9 1L1 9" stroke="#d33" strokeWidth={0.9} strokeLinecap="round" /></svg>
              )}
              <span className="absolute left-1 top-0.5 text-[11px] font-black text-black/40">{i + 1}</span>
            </button>
          );
        })}
      </div>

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
              {Object.keys(GROUP_ES).map((g) => (
                <button key={g} type="button" onClick={() => setGroup(g)} aria-pressed={group === g}
                  className={cn('h-9 rounded-xl px-3 text-[14px] font-black', group === g ? 'bg-[#2f7df0] text-white' : 'bg-black/8 text-[#10204a]')}>{t(g, GROUP_ES[g] as string)}</button>
              ))}
              <button type="button" data-testid="gw-guess" onClick={() => setGuessing((g) => !g)} aria-pressed={guessing}
                className={cn('ml-auto h-9 rounded-xl px-4 text-[14px] font-black', guessing ? 'bg-[#d33] text-white' : 'bg-[#ffd23f] text-[#10204a]')}>
                {guessing ? t('Tap the card!', '¡Toca la carta!') : t('I know who it is!', '¡Ya sé quién es!')}
              </button>
            </div>
            <div className="flex flex-wrap gap-2" data-testid="gw-chips">
              {shownChips.map((c) => {
                const done = asked.find((a) => a.chip.id === c.id);
                return (
                  <button key={c.id} type="button" data-testid={`chip-${c.id}`} onClick={() => ask(c)} disabled={!!done}
                    className={cn('rounded-xl px-3 py-1.5 text-left text-[14px] font-bold ring-1', done ? (done.yes ? 'bg-emerald-100 ring-emerald-300' : 'bg-rose-100 ring-rose-300') : 'bg-white ring-black/15 hover:bg-sky-50')}>
                    {questionText(c, known)}
                  </button>
                );
              })}
            </div>
          </section>
          <section className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/10" aria-live="polite" data-testid="gw-log">
            <div className="mb-1 flex items-center gap-2 text-[14px] font-black text-[#10204a]"><Volume2 size={15} />{t('Your questions', 'Tus preguntas')}</div>
            {asked.length === 0 && <p className="text-[13px] opacity-60">{t('Tap a question to ask it.', 'Toca una pregunta para hacerla.')}</p>}
            <ul className="max-h-52 space-y-1 overflow-auto text-[14px]">
              {asked.map((a, i) => (
                <li key={i}><span className="font-bold">{a.q}</span> <span className={a.yes ? 'text-emerald-700' : 'text-rose-700'}>{a.a}</span></li>
              ))}
            </ul>
          </section>
        </div>
      )}
      <Glossary words={[...new Set(askedWords.length ? askedWords : chips.slice(0, 0).flatMap((c) => c.words))]} title={t('Words in your questions', 'Palabras de tus preguntas')} allWords={[...new Set(chips.flatMap((c) => c.words))]} />
      {wrongGuesses > 0 && !won && <p className="text-[13px] font-bold text-rose-700">{t('Not that one! Keep asking.', '¡Esa no! Sigue preguntando.')}</p>}
      {!won && <button type="button" onClick={onExit} className="text-[13px] font-bold underline opacity-70">{t('Back to menu', 'Volver al menú')}</button>}
      {void ES}
    </div>
  );
}
