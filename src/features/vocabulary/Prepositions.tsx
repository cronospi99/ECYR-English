/** Prepositions by type: rule, contrast tables, picture cards, gap-fill and "which picture?" quizzes, PDF. */
import { useMemo, useState, type ComponentType } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Card } from '@/components/ui/Card';
import { PageLoader } from '@/components/ui/Misc';
import { SpeakButton } from '@/components/learning/SpeakButton';
import { PdfButton } from '@/components/learning/PdfButton';
import { AppIcon } from '@/components/icons';
import { useAsync } from '@/hooks/useAsync';
import { loadPrepositions, type PrepositionType } from '@/content/library';
import { vocabArt } from '@/content/vocabArt';
import { useSettings } from '@/store/settings';
import { cn } from '@/lib/cn';
import { ink } from '@/lib/color';
import { extraPrep, findPhrase, gapSpan } from './phrase';
import { needsQuiz, prepGapQuiz, sameMeaning, similar, type PrepItem } from './prepQuiz';
import { ChipFilter, GroupHeader, GroupTiles, LEVELS, Marked, Quiz, QuizCard, SearchBox, SeeMore, matches, sheet, shuffle, tintCard, useQuizAward, type Word } from './shared';

interface SceneModule {
  PrepositionScene: ComponentType<{ id: string; animate?: boolean; className?: string }>;
  SCENE_IDS: ReadonlySet<string>;
}
// A glob, so the tab still works (with emojis) if the drawings are not there.
const sceneFiles = import.meta.glob<SceneModule>('../../components/visuals/PrepositionScene.tsx');
const loadScenes = () => Object.values(sceneFiles)[0]?.() ?? Promise.resolve(null);

/** The item's own illustration: `art`, or the drawing of its head word when there is a fitting one. */
function artOf(x: PrepItem) {
  if (x.art) return x.art.startsWith('/') ? x.art : vocabArt(x.art);
  const head = x.head?.toLowerCase();
  return head ? (vocabArt(head, 'feelings') ?? vocabArt(head, 'verbs')) : undefined;
}

function Picture({ item, scenes, animate, className }: { item: PrepItem; scenes: SceneModule | null; animate?: boolean; className?: string }) {
  const scene = item.scene && scenes?.SCENE_IDS.has(item.scene) ? item.scene : null;
  const art = scene ? undefined : artOf(item);
  return (
    <span className={cn('grid place-items-center overflow-hidden', className)} aria-hidden>
      {scene && scenes ? (
        <scenes.PrepositionScene id={scene} animate={!!animate} className="h-full w-full" />
      ) : art ? (
        <img src={art} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
      ) : (
        <span className="text-[40px] leading-none">{item.emoji ?? '📍'}</span>
      )}
    </span>
  );
}

/** "go in the school (como alumno)" → the wrong sentence and its aside, shown apart. */
function splitAside(s: string) {
  const m = s.match(/^(.*?)\s*\((.*)\)\s*$/);
  return m ? { main: m[1]!, aside: m[2]! } : { main: s, aside: '' };
}

function PrepCard({ item, color, scenes, type }: { item: PrepItem; color: string; scenes: SceneModule | null; type?: string }) {
  const [open, setOpen] = useState(false);
  const showEs = useSettings((s) => s.spanishHints);
  const more = !!(item.note_es || item.wrong);
  const wrong = item.wrong ? splitAside(item.wrong) : null;
  // The verb itself for "enter", "discuss"…; the whole combination, or just its preposition, for the rest.
  const spans = findPhrase(item.ex, item.w, !!item.head) ?? gapSpan(item);
  return (
    <article className="bg-card shadow-card flex min-w-0 flex-col rounded-[18px] p-3" style={tintCard(color)} data-testid="prep-card">
      <div className="flex gap-3">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-label={`Picture of ${item.w}`} aria-pressed={open} className="bg-card h-[78px] w-[104px] shrink-0 overflow-hidden rounded-[12px]">
          <Picture item={item} scenes={scenes} animate={open} className="h-full w-full" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 text-[18px] leading-tight font-bold break-words" style={{ color: ink(color) }}>
              {item.w}
            </h3>
            <span className="text-label-2 text-[10.5px] font-bold">{item.level}</span>
          </div>
          {(showEs || open) && <p className="text-label-2 text-[12.5px] leading-snug">{item.es}</p>}
          {extraPrep(item) && <p className="text-ink-orange mt-1 text-[11.5px] font-bold">No preposition</p>}
          {type && <p className="text-label-2 mt-1 text-[11px] font-semibold">{type}</p>}
        </div>
      </div>
      <div className="mt-2 flex items-start gap-1 text-[14.5px] leading-snug">
        <p className="min-w-0 flex-1">
          <Marked text={item.ex} term={item.w} spans={spans} color={color} />
        </p>
        <SpeakButton text={item.ex} size={15} />
      </div>
      {more && (
        <>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="text-label-2 mt-1.5 self-start text-[12.5px] font-semibold underline-offset-2 hover:underline">
            {open ? 'Hide tip' : item.wrong ? 'Common mistake' : 'Tip'}
          </button>
          {open && (
            <div className="mt-1 space-y-1 text-[13.5px]">
              {wrong && item.right && (
                <>
                  <p className="text-ink-red">
                    <span aria-label="Incorrect">✗</span> <s>{wrong.main}</s>
                  </p>
                  <p className="text-ink-green font-semibold">
                    <span aria-label="Correct">✓</span> {item.right}
                  </p>
                  {wrong.aside && <p className="text-label-2 text-[12.5px]">{wrong.aside}</p>}
                </>
              )}
              {item.note_es && (
                <p className="text-ink-orange">
                  <AppIcon name="warning" /> {item.note_es}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </article>
  );
}

function Cards({ list, scenes }: { list: { item: PrepItem; color: string; type?: string }[]; scenes: SceneModule | null }) {
  const [limit, setLimit] = useState(48);
  return (
    <>
      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {list.slice(0, limit).map((x, i) => (
          <PrepCard key={`${x.item.w}|${x.item.ex}|${i}`} {...x} scenes={scenes} />
        ))}
      </div>
      <SeeMore total={list.length} limit={limit} onMore={() => setLimit((l) => l + 96)} />
    </>
  );
}

function Contrasts({ type }: { type: PrepositionType }) {
  if (!type.contrasts?.length) return null;
  return (
    <div className="mb-4 grid gap-3 lg:grid-cols-2">
      {type.contrasts.map((c) => (
        <Card key={c.title} className="min-w-0 overflow-hidden p-4">
          <h3 className="mb-2 text-[16px] font-bold">{c.title}</h3>
          <table className="w-full table-fixed text-left text-[13.5px]">
            <colgroup>
              <col className="w-[27%]" />
              <col className="w-[31%]" />
              <col />
            </colgroup>
            <thead className="sr-only">
              <tr>
                <th>Preposition</th>
                <th>Use</th>
                <th>Example</th>
              </tr>
            </thead>
            <tbody>
              {c.rows.map((r, i) => (
                <tr key={r.p + i} className="border-separator border-t align-top">
                  <th scope="row" className="py-2 pr-2 text-[14px] font-extrabold break-words" style={{ color: ink(type.color) }}>
                    {r.p}
                  </th>
                  <td className="text-label-2 py-2 pr-2 break-words">{r.use_es}</td>
                  <td className="py-2 break-words">
                    <Marked text={r.ex} term={r.p} color={type.color} /> <SpeakButton text={r.ex} size={13} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ))}
    </div>
  );
}

// ------------------------------------------------------- which picture? quiz --

interface PictureRound {
  item: PrepItem;
  options: PrepItem[];
}

/** Place, movement and clock drawings can be told apart; abstract time cannot. */
const CLOCK = new Set(['at-time', 'past-hour', 'to-hour', 'around-time']);
const pictureItems = (type: PrepositionType, scenes: SceneModule) =>
  type.items.filter((x) => x.scene && scenes.SCENE_IDS.has(x.scene) && (type.id === 'place' || type.id === 'movement' || CLOCK.has(x.scene)));

/** Rounds where no other option's drawing could also show the asked preposition. */
function pictureRounds(items: PrepItem[], n = 6): PictureRound[] {
  const out: PictureRound[] = [];
  for (const item of shuffle(items)) {
    if (out.length >= n) break;
    const options = [item];
    for (const other of shuffle(items)) {
      if (options.length === 4) break;
      if (options.every((o) => o.scene !== other.scene && !similar(o.w, other.w) && !sameMeaning(o, other))) options.push(other);
    }
    if (options.length === 4 && !out.some((r) => r.item.scene === item.scene)) out.push({ item, options: shuffle(options) });
  }
  return out;
}

function PictureQuiz({ type, scenes }: { type: PrepositionType; scenes: SceneModule }) {
  const [round, setRound] = useState(0);
  const rounds = useMemo(() => pictureRounds(pictureItems(type, scenes)), [type, scenes, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [picked, setPicked] = useState<number[]>([]);
  const award = useQuizAward();
  if (rounds.length < 3) return null;
  const i = picked.length;
  const last = i > 0 ? rounds[i - 1]! : null;
  const score = (list: number[]) => list.filter((p, k) => rounds[k]!.options[p] === rounds[k]!.item).length;
  const chosen = last ? last.options[picked[i - 1]!]! : null;
  const r = rounds[i];
  const choose = (k: number) => {
    const next = [...picked, k];
    setPicked(next);
    if (next.length === rounds.length) award(`Which picture? · ${type.en}`, `prepositions-picture:${type.id}`, score(next), rounds.length);
  };
  return (
    <QuizCard
      title="Which picture is it?"
      color={type.color}
      onAgain={() => {
        setPicked([]);
        setRound((x) => x + 1);
      }}
    >
      <div data-testid="picture-quiz">
        {r ? (
          <>
            <p className="mb-3 flex flex-wrap items-center gap-2 text-[15px]">
              <span className="text-label-2 tabular-nums">
                {i + 1}/{rounds.length}
              </span>
              <b className="text-[24px]" style={{ color: ink(type.color) }}>
                {r.item.w}
              </b>
              {type.id === 'time' && <span className="text-label-2 text-[13px]">{r.item.es}</span>}
              <SpeakButton text={r.item.w} size={16} />
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {r.options.map((o, k) => (
                <button key={`${round}:${i}:${o.scene}`} type="button" onClick={() => choose(k)} aria-label={`Picture ${k + 1}`} className="bg-fill-2 hover:bg-fill aspect-[4/3] min-w-0 overflow-hidden rounded-[14px] p-1">
                  <Picture item={o} scenes={scenes} className="h-full w-full" />
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="text-title-3 py-4 text-center">
            {score(picked)}/{rounds.length} correct
          </p>
        )}
        {last && chosen && (
          <p className={cn('mt-3 text-[14px] font-semibold', chosen === last.item ? 'text-ink-green' : 'text-ink-red')} role="status">
            {chosen === last.item ? '✓ Correct: ' : `✗ That was “${chosen.w}”. `}
            {last.item.w} = {last.item.es}
          </p>
        )}
      </div>
    </QuizCard>
  );
}

// ------------------------------------------------------------------- the tab --

const toWord = (x: PrepItem): Word => ({ w: x.w, es: x.es, ex: x.ex, level: x.level, note: x.note_es });

export default function Prepositions() {
  const { data, loading } = useAsync(loadPrepositions, []);
  const { data: scenes, loading: loadingScenes } = useAsync(loadScenes, []);
  const [params] = useSearchParams();
  const [sel, setSel] = useState(params.get('cat') ?? 'place');
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('all');
  if (loading || loadingScenes || !data) return <PageLoader />;
  if (!data.length) return <p className="text-label-2">The prepositions are being prepared.</p>;
  const t = data.find((x) => x.id === sel) ?? data[0]!;
  const keep = (x: PrepItem) => level === 'all' || x.level === level;
  const searching = !!q.trim();
  const items = t.items.filter(keep);
  const found = searching ? data.flatMap((c) => c.items.filter((x) => keep(x) && matches(q, x.w, x.es, x.head)).map((item) => ({ item, color: c.color, type: c.en }))) : [];
  const total = data.reduce((n, c) => n + c.items.length, 0);
  const quiz = (n: number) => prepGapQuiz(data, t, items, n);
  const needs = (n: number) => needsQuiz(data, items, n);
  const pdf = (qs: ReturnType<typeof quiz>) => sheet(t.en, `${t.es} · preposiciones`, t.rule_es, items.map(toWord), qs);
  const filterKey = `${t.id}:${level}`;
  return (
    <div>
      <div className="mb-3 space-y-1.5">
        <div className="flex">
          <SearchBox value={q} onChange={setQ} placeholder={`Search ${total} prepositions and combinations…`} />
        </div>
        <ChipFilter label="Level" value={level} onChange={setLevel} options={LEVELS.filter((l) => data.some((c) => c.items.some((x) => x.level === l)))} />
      </div>
      {searching ? (
        <>
          <p className="text-label-2 mb-3 text-[14px]" role="status">
            {found.length} results in all types
          </p>
          <Cards key={`q:${q}:${level}`} list={found} scenes={scenes ?? null} />
        </>
      ) : (
        <>
          <GroupTiles groups={data} value={t.id} onChange={setSel} sub={(c) => `${c.es} · ${c.items.filter(keep).length}`} />
          <AnimatePresence mode="wait">
            <motion.div key={t.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5">
              <GroupHeader color={t.color} emoji={t.emoji} en={t.en} es={t.es} action={<PdfButton build={() => pdf(quiz(10))} />}>
                <p className="mt-1 text-[15px]">{t.rule_es}</p>
                {t.tip_es && (
                  <p className="text-label-2 mt-2 text-[13.5px]">
                    <AppIcon name="bulb" className="text-ink-yellow" /> {t.tip_es}
                  </p>
                )}
              </GroupHeader>
              <Contrasts type={t} />
              {items.length ? (
                <Cards key={`c:${filterKey}`} list={items.map((item) => ({ item, color: t.color }))} scenes={scenes ?? null} />
              ) : (
                <p className="text-label-2 py-8 text-center">Nothing at that level in this type.</p>
              )}
              <Quiz key={`g:${filterKey}`} title={`Fill the gap · ${t.en}`} color={t.color} refId={`prepositions:${t.id}`} make={() => quiz(8)} pdf={pdf} />
              <Quiz key={`n:${filterKey}`} title="Does it need a preposition?" color={t.color} refId={`prepositions-needs:${t.id}`} make={() => needs(9)} pdf={pdf} />
              {scenes && <PictureQuiz key={`p:${t.id}`} type={t} scenes={scenes} />}
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
