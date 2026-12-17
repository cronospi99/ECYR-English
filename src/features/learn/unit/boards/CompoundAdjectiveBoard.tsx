import { Fragment, useRef, useSyncExternalStore } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Ban, Hash, Link2, Volume2 } from 'lucide-react';
import { canSpeak, getSpeechState, speak, stopSpeaking, subscribeSpeech } from '@/lib/speech';
import { useSettings } from '@/store/settings';
import { SpeakButton } from '@/components/learning/SpeakButton';
import { deep, ink, tint } from '@/lib/color';
import { Es } from '../Es';

/**
 * B2-3-3 "Compound adjectives with hyphens": the recipe board.
 * Every word class has its own colour, used both on the formula blocks (A + B) and on the matching half of
 * each example word, so the learner sees which piece is which. The rows are grouped by the LAST piece,
 * because that piece decides what kind of compound it is. Examples are tap-to-hear.
 * All examples are ECYR's own.
 */

type Cls = 'num' | 'adj' | 'noun' | 'adv' | 'ing' | 'pp' | 'ed';

const CLS: Record<Cls, { en: string; es: string; color: string }> = {
  num: { en: 'Number', es: 'número', color: 'var(--indigo)' },
  adj: { en: 'Adjective', es: 'adjetivo', color: 'var(--orange)' },
  noun: { en: 'Noun', es: 'sustantivo', color: 'var(--blue)' },
  adv: { en: 'Adverb', es: 'adverbio', color: 'var(--pink)' },
  ing: { en: 'Verb + -ing', es: 'participio presente', color: 'var(--green)' },
  pp: { en: 'Past participle', es: 'participio pasado', color: 'var(--teal)' },
  ed: { en: '-ed', es: 'terminación', color: 'var(--purple)' },
};

interface Recipe {
  parts: Cls[];
  /** Small tag on one block, e.g. "singular!" on the noun after a number. */
  tag?: { at: number; text: string };
  /** Each example split into the same pieces as `parts`. */
  words: string[][];
  model: string;
  note_es?: string;
}

interface Group {
  title: string;
  es: string;
  ends: Cls;
  recipes: Recipe[];
}

const GROUPS: Group[] = [
  {
    title: 'Ends in a noun',
    es: 'Termina en sustantivo',
    ends: 'noun',
    recipes: [
      {
        parts: ['num', 'noun'],
        tag: { at: 1, text: 'singular!' },
        words: [['three', 'day'], ['two', 'storey'], ['24', 'hour'], ['four', 'lane']],
        model: 'a three-day trip',
        note_es: 'El sustantivo nunca lleva -s: a three-day trip, no “a three-days trip”.',
      },
      {
        parts: ['adj', 'noun'],
        words: [['long', 'haul'], ['low', 'cost'], ['high', 'speed'], ['open', 'air']],
        model: 'an open-air concert',
      },
    ],
  },
  {
    title: 'Ends in -ing',
    es: 'Termina en -ing',
    ends: 'ing',
    recipes: [
      {
        parts: ['adj', 'ing'],
        words: [['slow', 'moving'], ['sweet', 'smelling'], ['hard', 'working'], ['fast', 'flowing']],
        model: 'a slow-moving queue',
      },
      {
        parts: ['noun', 'ing'],
        words: [['eye', 'catching'], ['award', 'winning'], ['heart', 'warming'], ['Spanish', 'speaking']],
        model: 'an award-winning restaurant',
      },
    ],
  },
  {
    title: 'Ends in an adjective',
    es: 'Termina en adjetivo',
    ends: 'adj',
    recipes: [
      {
        parts: ['noun', 'adj'],
        words: [['car', 'free'], ['pet', 'friendly'], ['crystal', 'clear'], ['duty', 'free']],
        model: 'a pet-friendly hostel',
      },
    ],
  },
  {
    title: 'Ends in a past participle',
    es: 'Termina en participio pasado',
    ends: 'pp',
    recipes: [
      {
        parts: ['noun', 'pp'],
        words: [['tree', 'lined'], ['family', 'run'], ['hand', 'painted'], ['solar', 'powered']],
        model: 'a family-run hotel',
      },
      {
        parts: ['adv', 'pp'],
        words: [['well', 'preserved'], ['much', 'loved'], ['best', 'known'], ['ill', 'equipped']],
        model: 'a well-preserved fort',
        note_es: 'Si el adverbio termina en -ly, no hay guion: a beautifully restored church.',
      },
      {
        parts: ['adj', 'pp'],
        words: [['old', 'fashioned'], ['deep', 'fried'], ['low', 'paid'], ['ready', 'cooked']],
        model: 'an old-fashioned café',
      },
      {
        parts: ['adj', 'noun', 'ed'],
        words: [['red', 'roof', 'ed'], ['high', 'ceiling', 'ed'], ['open', 'mind', 'ed'], ['blue', 'ey', 'ed']],
        model: 'a red-roofed village',
        note_es: 'Adjetivo + sustantivo + -ed describe lo que algo tiene: a village with red roofs.',
      },
    ],
  },
];

const RULES: { icon: typeof Link2; color: string; en: string; ex: string }[] = [
  { icon: Link2, color: 'var(--blue)', en: 'Before a noun → hyphen', ex: 'a well-known square · the square is well known' },
  { icon: Hash, color: 'var(--indigo)', en: 'Number + noun → singular', ex: 'a ten-minute walk · two ten-minute walks' },
  { icon: Ban, color: 'var(--pink)', en: '-ly adverb → no hyphen', ex: 'a densely populated city' },
];

// ------------------------------------------------------------------ pieces --

function Block({ cls, tag }: { cls: Cls; tag?: string }) {
  const c = CLS[cls];
  return (
    <span
      className="relative inline-flex min-h-[46px] min-w-0 flex-1 flex-col items-center justify-center rounded-[12px] px-2.5 py-1.5 text-center sm:min-w-[104px]"
      style={{ background: tint(c.color, 17), boxShadow: `inset 0 0 0 1px ${tint(c.color, 34)}, inset 0 -2px 0 ${tint(c.color, 30)}` }}
    >
      <span className="text-[15px] leading-tight font-bold" style={{ color: ink(c.color, 72) }}>
        {c.en}
      </span>
      <Es part="label">
        <span className="text-[11.5px] leading-tight font-medium" style={{ color: ink(c.color, 48) }}>
          {c.es}
        </span>
      </Es>
      {tag && (
        <span
          className="absolute -top-2 right-1.5 rounded-full px-1.5 py-px text-[10.5px] font-bold tracking-wide text-white uppercase"
          style={{ background: deep(c.color, 70) }}
        >
          {tag}
        </span>
      )}
    </span>
  );
}

const PlusSign = () => (
  <span className="bg-fill-2 text-label-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[15px] font-bold" aria-hidden>
    +
  </span>
);

/** One example word, each piece tinted in its class colour, hyphen drawn as a dark link. Tap to hear it. */
function WordChip({ pieces, parts }: { pieces: string[]; parts: Cls[] }) {
  const { accent, speechRate } = useSettings();
  const mine = useRef(-1);
  const now = useSyncExternalStore(subscribeSpeech, getSpeechState);
  const playing = now.id === mine.current && now.phase !== 'idle';
  const word = pieces.reduce((s, p, i) => (i === 0 ? p : parts[i] === 'ed' ? s + p : `${s}-${p}`), '');
  const body = (
    <>
      {pieces.map((p, i) => {
        const c = CLS[parts[i]].color;
        const hyphen = i > 0 && parts[i] !== 'ed';
        return (
          <Fragment key={i}>
            {hyphen && (
              <span className="text-label px-px font-black" aria-hidden>
                -
              </span>
            )}
            <span
              className={i === 0 ? 'rounded-l-[6px] pl-1' : i === pieces.length - 1 ? 'rounded-r-[6px] pr-1' : ''}
              style={{ background: tint(c, 14), color: ink(c, 70) }}
              aria-hidden
            >
              {p}
            </span>
          </Fragment>
        );
      })}
      <span className="sr-only">{word}</span>
    </>
  );
  const cls =
    'inline-flex items-center rounded-[9px] bg-card px-1 py-1 text-[15px] leading-none font-semibold shadow-[0_0.5px_0_var(--separator),0_0_0_0.5px_var(--separator)]';
  if (!canSpeak()) return <span className={cls}>{body}</span>;
  return (
    <button
      type="button"
      aria-label={`Escuchar: ${word}`}
      onClick={() => {
        if (playing) return stopSpeaking();
        mine.current = speak(word, { accent, rate: speechRate });
      }}
      className={`${cls} transition-transform active:scale-[0.96] ${playing ? 'ring-2 ring-[var(--blue)]' : ''}`}
    >
      {body}
    </button>
  );
}

function RecipeRow({ r, index }: { r: Recipe; index: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 8 }}
      whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-20px' }}
      transition={{ duration: 0.32, delay: Math.min(index, 6) * 0.04, ease: [0.2, 0.8, 0.2, 1] }}
      className="bg-card rounded-[16px] p-3 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_0_0_0.5px_var(--separator)] sm:grid sm:grid-cols-[minmax(0,44%)_minmax(0,1fr)] sm:items-center sm:gap-4"
    >
      <div className="flex items-center gap-1.5" aria-label={r.parts.map((p) => CLS[p].en).join(' + ')}>
        {r.parts.map((p, i) => (
          <Fragment key={i}>
            {i > 0 && <PlusSign />}
            <Block cls={p} tag={r.tag?.at === i ? r.tag.text : undefined} />
          </Fragment>
        ))}
      </div>
      <div className="mt-2.5 min-w-0 sm:mt-0">
        <div className="flex flex-wrap gap-1.5">
          {r.words.map((w) => (
            <WordChip key={w.join('')} pieces={w} parts={r.parts} />
          ))}
        </div>
        <div className="mt-2 flex items-center gap-1 text-[14.5px]">
          <span className="text-label-3 text-[12px] font-bold tracking-wide uppercase">e.g.</span>
          <span className="font-semibold">{r.model}</span>
          <SpeakButton text={r.model} size={15} className="-my-1" />
        </div>
        {r.note_es && (
          <Es part="extra">
            <p className="text-label-2 mt-1 text-[13px] leading-snug text-pretty">{r.note_es}</p>
          </Es>
        )}
      </div>
    </motion.li>
  );
}

// ------------------------------------------------------------------- board --

export function CompoundAdjectiveBoard({ color }: { color: string }) {
  let n = 0;
  return (
    <section
      className="overflow-hidden rounded-[22px]"
      style={{ background: `linear-gradient(180deg, ${tint(color, 10)}, ${tint(color, 3)})`, boxShadow: `inset 0 0 0 1px ${tint(color, 22)}` }}
      aria-labelledby="ca-board-title"
    >
      <header className="px-4 pt-4 pb-2">
        <div className="text-[11px] font-bold tracking-[0.08em] uppercase" style={{ color: ink(color) }}>
          9 recipes · A + B
        </div>
        <h4 id="ca-board-title" className="mt-0.5 text-[20px] leading-tight font-bold text-balance">
          Build a compound adjective
        </h4>
        <Es part="idea">
          <p className="text-label-2 mt-1 text-[14px] leading-snug text-pretty">
            Cada color es una clase de palabra. Mira la última pieza: ella decide el tipo de adjetivo. Toca un ejemplo para oírlo.
          </p>
        </Es>
        <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5" aria-label="Colores">
          {(Object.keys(CLS) as Cls[]).map((k) => (
            <li key={k} className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold">
              <span className="h-3 w-3 rounded-[4px]" style={{ background: CLS[k].color }} aria-hidden />
              {CLS[k].en}
            </li>
          ))}
        </ul>
      </header>

      <div className="space-y-4 px-2.5 pt-2 pb-3 sm:px-3.5">
        {GROUPS.map((g) => {
          const c = CLS[g.ends].color;
          return (
            <section key={g.title} aria-label={g.title}>
              <div className="mb-2 flex items-center gap-2 px-1.5">
                <span className="h-5 w-1.5 rounded-full" style={{ background: c }} aria-hidden />
                <h5 className="text-[14px] font-bold" style={{ color: ink(c, 70) }}>
                  {g.title}
                </h5>
                <Es part="label">
                  <span className="text-label-2 text-[12.5px]">· {g.es}</span>
                </Es>
              </div>
              <ul className="space-y-2">
                {g.recipes.map((r) => (
                  <RecipeRow key={r.parts.join('+')} r={r} index={n++} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="grid gap-2 px-2.5 pb-3.5 sm:grid-cols-3 sm:px-3.5">
        {RULES.map((rule) => (
          <div key={rule.en} className="flex items-start gap-2.5 rounded-[14px] p-3" style={{ background: tint(rule.color, 11) }}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-white" style={{ background: deep(rule.color) }} aria-hidden>
              <rule.icon size={16} />
            </span>
            <div className="min-w-0">
              <div className="text-[14px] leading-snug font-bold" style={{ color: ink(rule.color, 72) }}>
                {rule.en}
              </div>
              <div className="text-label-2 mt-0.5 text-[13px] leading-snug">{rule.ex}</div>
            </div>
          </div>
        ))}
      </div>
      <p className="text-label-3 flex items-center justify-center gap-1 px-4 pb-3 text-[12px]">
        <Volume2 size={12} aria-hidden /> Tap any word to hear it
      </p>
    </section>
  );
}
