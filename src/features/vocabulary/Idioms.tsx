/** Idioms by theme: flip cards, idiom of the day, search, level filter, two quizzes and PDF. */
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCw } from 'lucide-react';
import { Chip, PageLoader } from '@/components/ui/Misc';
import { SpeakButton } from '@/components/learning/SpeakButton';
import { PdfButton } from '@/components/learning/PdfButton';
import { AppIcon } from '@/components/icons';
import { useAsync } from '@/hooks/useAsync';
import { loadIdioms, type IdiomCategory, type LibQuestion } from '@/content/library';
import { vocabArt } from '@/content/vocabArt';
import { cn } from '@/lib/cn';
import { ink } from '@/lib/color';
import { exampleQuiz, meaningQuiz } from './quizzes';
import { ChipFilter, LEVELS, Marked, Quiz, SearchBox, SeeMore, matches, sheet, tintCard, type Word } from './shared';

type Idiom = IdiomCategory['items'][number] & { color: string };

const toWord = (x: Idiom): Word => ({ w: x.w, es: x.es, ex: x.ex, level: x.level, note: x.note_es });

/** Both faces share one grid cell, so the card is as tall as its longer side. */
function FlipCard({ item, big }: { item: Idiom; big?: boolean }) {
  const [flipped, setFlipped] = useState(false);
  const art = item.art ? (item.art.startsWith('/') ? item.art : vocabArt(item.art)) : undefined;
  const flip = () => setFlipped((f) => !f);
  const face = 'col-start-1 row-start-1 flex min-w-0 flex-col rounded-[18px] p-4 shadow-card bg-card [backface-visibility:hidden]';
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      aria-label={flipped ? `${item.w}: hide the meaning` : `${item.w}: show the meaning`}
      onClick={flip}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && (e.preventDefault(), flip())}
      className="grid min-w-0 cursor-pointer [perspective:1200px]"
      data-testid="idiom-card"
    >
      <div className={cn('grid min-w-0 grid-cols-[minmax(0,1fr)] transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none', flipped && '[transform:rotateY(180deg)]')}>
        <div className={cn(face, 'items-center justify-center text-center', big ? 'min-h-[220px]' : 'min-h-[190px]')} style={tintCard(item.color)} aria-hidden={flipped} inert={flipped}>
          <span className="text-label-2 self-end text-[10.5px] font-bold">{item.level}</span>
          {art ? (
            <img src={art} alt="" className="h-24 w-full object-contain" loading="lazy" />
          ) : (
            <span className={cn('leading-none', big ? 'text-[68px]' : 'text-[52px]')} aria-hidden>
              {item.emoji}
            </span>
          )}
          <span className={cn('mt-3 leading-tight font-extrabold', big ? 'text-[26px]' : 'text-[19px]')}>{item.w}</span>
          <span className="text-label-2 mt-2 inline-flex items-center gap-1 text-[12px]">
            <RotateCw size={12} aria-hidden /> Tap to flip
          </span>
        </div>
        <div className={cn(face, 'gap-2 text-[14px] [transform:rotateY(180deg)]')} style={{ ...tintCard(item.color), boxShadow: `0 0 0 2px ${item.color}` }} aria-hidden={!flipped} inert={!flipped}>
          <div className="text-[15px] font-extrabold" style={{ color: ink(item.color) }}>
            {item.w}
          </div>
          <p className="text-[15px] leading-snug">{item.def}</p>
          <p className="leading-snug">
            <b>En español:</b> {item.es}
          </p>
          <p className="text-label-2 leading-snug">
            <b>Literal:</b> “{item.lit_es}” {item.emoji}
          </p>
          <div className="flex items-start gap-1 rounded-[12px] px-2.5 py-2 leading-snug" style={{ background: `color-mix(in srgb, ${item.color} 8%, transparent)` }}>
            <span className="min-w-0 flex-1">
              <Marked text={item.ex} term={item.w} color={item.color} loose />
            </span>
            <SpeakButton text={item.ex} size={15} />
          </div>
          <div className="flex flex-wrap gap-1">
            {[item.register, item.variety ? `${item.variety} English` : '', item.level].filter(Boolean).map((b) => (
              <span key={b} className="bg-fill-2 rounded-full px-2 py-0.5 text-[11px] font-semibold">
                {b}
              </span>
            ))}
          </div>
          {item.note_es && (
            <p className="text-ink-orange text-[12.5px]">
              <AppIcon name="warning" /> {item.note_es}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);

export default function Idioms() {
  const { data, loading } = useAsync(loadIdioms, []);
  const [params] = useSearchParams();
  const [sel, setSel] = useState(params.get('cat') ?? 'all');
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('all');
  const [limit, setLimit] = useState(48);
  if (loading || !data) return <PageLoader />;
  if (!data.length) return <p className="text-label-2">The idioms are being prepared.</p>;
  const all: Idiom[] = data.flatMap((c) => c.items.map((x) => ({ ...x, color: c.color })));
  const cat = data.find((c) => c.id === sel);
  const color = cat?.color ?? 'var(--purple)';
  const searching = !!q.trim();
  const list: Idiom[] = (cat && !searching ? cat.items.map((x) => ({ ...x, color: cat.color })) : all).filter(
    (x) => (level === 'all' || x.level === level) && matches(q, x.w, x.es, x.def, x.lit_es),
  );
  const daily = all[today() % all.length]!;
  const name = cat && !searching ? cat.en : 'all';
  const pool = list.length >= 4 ? list : all;
  const intro = cat?.tip_es ?? 'Aprende cada expresión como un bloque: su significado no es la suma de las palabras.';
  const pdf = (qs: LibQuestion[]) => sheet(cat ? `Idioms: ${cat.en}` : 'Idioms', cat?.es ?? 'Expresiones idiomáticas', intro, list.slice(0, 40).map(toWord), qs);
  const key = `${sel}:${level}:${q}`;
  const pick = (id: string) => {
    setSel(id);
    setQ('');
    setLimit(48);
  };
  return (
    <div>
      <section aria-label="Idiom of the day" className="mb-4">
        <h2 className="mb-2 text-center text-[17px] font-bold">Idiom of the day</h2>
        <div className="mx-auto max-w-md">
          <FlipCard key={daily.w} item={daily} big />
        </div>
      </section>
      <div className="mb-3 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox
            value={q}
            onChange={(v) => {
              setQ(v);
              setLimit(48);
            }}
            placeholder={`Search ${all.length} idioms in English or Spanish…`}
          />
          <PdfButton build={() => pdf(meaningQuiz(pool, all, 10))} />
        </div>
        <ChipFilter
          label="Level"
          value={level}
          onChange={(v) => {
            setLevel(v);
            setLimit(48);
          }}
          options={LEVELS.filter((l) => all.some((x) => x.level === l))}
        />
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1 sm:flex-wrap" role="group" aria-label="Category">
          <Chip active={sel === 'all'} onClick={() => pick('all')}>
            All · {all.length}
          </Chip>
          {data.map((c) => (
            <Chip key={c.id} active={sel === c.id} onClick={() => pick(c.id)}>
              {c.emoji} {c.en} · {c.items.length}
            </Chip>
          ))}
        </div>
      </div>
      {searching && (
        <p className="text-label-2 mb-3 text-[14px]" role="status">
          {list.length} results in all categories
        </p>
      )}
      {cat && !searching && (
        <p className="text-label-2 mb-3 text-[14px]">
          <AppIcon name="bulb" className="text-ink-yellow" /> {cat.tip_es}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.slice(0, limit).map((x) => (
          <FlipCard key={x.w} item={x} />
        ))}
      </div>
      <SeeMore total={list.length} limit={limit} onMore={() => setLimit((l) => l + 96)} />
      {!list.length && <p className="text-label-2 py-8 text-center">No idioms with that search.</p>}
      <Quiz key={`m:${key}`} title={`Meaning and idiom · ${name}`} color={color} refId={`idioms-meaning:${cat?.id ?? 'all'}`} make={() => meaningQuiz(pool, all)} pdf={pdf} />
      <Quiz key={`e:${key}`} title={`Complete the example · ${name}`} color={color} refId={`idioms-example:${cat?.id ?? 'all'}`} make={() => exampleQuiz(pool, all)} pdf={pdf} />
    </div>
  );
}
