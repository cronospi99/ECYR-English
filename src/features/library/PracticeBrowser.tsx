import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, MessagesSquare, Search } from 'lucide-react';
import { Chip, LoadError, PageLoader } from '@/components/ui/Misc';
import { Segmented } from '@/components/ui/Segmented';
import { Button } from '@/components/ui/Button';
import { useAsync } from '@/hooks/useAsync';
import { loadPracticeIndex, sentenceCase, unitLink, type PracticeItem, type PracticeKind, type PracticeUnit } from '@/content/practiceIndex';
import { levelMeta } from '@/content/levels';
import { CEFR_LEVELS, type CefrLevel } from '@/content/types';
import { ink, tint } from '@/lib/color';
import { cn } from '@/lib/cn';
import { PracticeCard, useDone } from './PracticeCard';
import { OpenText } from './OpenText';
import { typeLabel } from './labels';

const LEVEL_KEY = 'ecyr:practice:level';
const lastLevel = (): CefrLevel => {
  try {
    return levelMeta(localStorage.getItem(LEVEL_KEY) ?? '')?.id ?? 'A1';
  } catch {
    return 'A1';
  }
};
const PAGE = 60;

/**
 * The Reading or Listening library: the course units of a level with their
 * texts grouped by grammar point, or all the texts in one grid. Everything
 * (level, view, filters, open text) lives in the URL, so "back" keeps it.
 */
export function PracticeBrowser({ kind }: { kind: PracticeKind }) {
  const { data, loading } = useAsync(() => loadPracticeIndex(kind), [kind]);
  const [params, setParams] = useSearchParams();
  const done = useDone(kind);
  const openParam = kind === 'reading' ? (params.get('lib') ?? params.get('ur')) : params.get('track');
  const open = data?.items.find((x) => x.id === openParam);

  const view = params.get('view') === 'all' ? 'all' : 'units';
  const asked = params.get('lvl');
  const level: CefrLevel | 'all' = view === 'all' && (!asked || asked === 'all') ? 'all' : (levelMeta(asked ?? '')?.id ?? lastLevel());
  useEffect(() => {
    if (level === 'all') return;
    try {
      localStorage.setItem(LEVEL_KEY, level);
    } catch {
      /* storage unavailable */
    }
  }, [level]);

  // The search box keeps its own text (typing must not wait for the router); the URL follows.
  const [q, setQ] = useState(() => params.get('q') ?? '');

  const set = (changes: Record<string, string | null>, replace = false) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        if (q && !('q' in changes)) next.set('q', q);
        for (const [k, v] of Object.entries(changes)) v ? next.set(k, v) : next.delete(k);
        return next;
      },
      { replace },
    );

  if (loading || !data) return loading ? <PageLoader /> : <LoadError />;

  const openKey = kind === 'reading' ? 'lib' : 'track';
  const show = (x: PracticeItem) => set({ [openKey]: x.id, ...(view === 'units' ? { lvl: x.level, u: String(x.unit) } : {}) });
  if (open) return <OpenText kind={kind} item={open} units={data.units} onBack={() => set({ [openKey]: null, ur: null })} backLabel="Library" />;

  const type = params.get('type') ?? 'all';
  const g = params.get('g') ?? '';
  // "12.0" is a point of a unit; "own:…" a grammar label that texts carry themselves.
  const own = g.startsWith('own:') ? g.slice(4) : '';
  const [gUnit, gPoint] = own ? [] : g.split('.').map(Number);
  const inLevel = data.items.filter((x) => level === 'all' || x.level === level);
  const types = [...new Set(inLevel.map((x) => x.type))];
  const needle = q.trim().toLowerCase();
  const matches = (x: PracticeItem) => {
    const u = data.units[`${x.level}-${x.unit}`];
    if (type !== 'all' && x.type !== type) return false;
    if (g && level !== 'all' && (own ? x.own !== own : x.unit !== gUnit || !x.grammar.includes(gPoint!))) return false;
    return !needle || `${x.title} ${x.topic} unit ${x.unit} ${x.own ?? x.grammar.map((i) => u?.grammar[i]).join(' ')} ${u?.title ?? ''}`.toLowerCase().includes(needle);
  };
  const list = inLevel.filter(matches);
  const filtered = type !== 'all' || !!g || !!needle;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Segmented
          size="sm"
          value={view}
          onChange={(v) => set({ view: v === 'all' ? 'all' : null, lvl: level === 'all' ? null : level, g: null, type: null })}
          options={[
            { value: 'units', label: 'By unit' },
            { value: 'all', label: 'All' },
          ]}
        />
        <span className="text-label-2 text-[13px]" data-testid="total-done">
          {inLevel.filter((x) => done(x.id)).length}/{inLevel.length} done
        </span>
      </div>
      <div className="no-scrollbar -mx-1 mb-2 flex gap-2 overflow-x-auto px-1 py-1" role="group" aria-label="Level">
        {view === 'all' && (
          <Chip active={level === 'all'} onClick={() => set({ lvl: null, g: null, type: null })}>
            Todos · {data.items.length}
          </Chip>
        )}
        {CEFR_LEVELS.map((l) => (
          <Chip key={l} active={level === l} onClick={() => set({ lvl: l, g: null, type: null, u: null })}>
            {l}
          </Chip>
        ))}
      </div>
      <div className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="bg-card shadow-card flex h-10 items-center gap-2 rounded-[12px] px-3">
          <Search size={16} className="text-label-2 shrink-0" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              set({ q: e.target.value || null }, true);
            }}
            placeholder="Search by title, topic or grammar"
            aria-label="Search"
            className="placeholder:text-label-3 w-full min-w-0 bg-transparent text-[15px] outline-none"
          />
        </label>
        {level !== 'all' && (
          <select value={g} onChange={(e) => set({ g: e.target.value || null })} aria-label="Grammar point" className="bg-card shadow-card h-10 w-full min-w-0 rounded-[12px] px-3 text-[14px] sm:w-64">
            <option value="">All grammar points</option>
            {inLevel.some((x) => x.own) && (
              <optgroup label="More grammar in these texts">
                {[...new Set(inLevel.map((x) => x.own).filter((x): x is string => !!x))].sort().map((label) => (
                  <option key={label} value={`own:${label}`}>
                    {label}
                  </option>
                ))}
              </optgroup>
            )}
            {Object.entries(data.units)
              .filter(([key]) => key.startsWith(`${level}-`))
              .map(([key, u]) => (
                <optgroup key={key} label={`Unit ${key.split('-')[1]} · ${sentenceCase(u.title)}`}>
                  {u.grammar.map((name, i) => (
                    <option key={i} value={`${key.split('-')[1]}.${i}`}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              ))}
          </select>
        )}
        <select value={type} onChange={(e) => set({ type: e.target.value === 'all' ? null : e.target.value })} aria-label="Type" className="bg-card shadow-card h-10 w-full min-w-0 rounded-[12px] px-3 text-[14px] sm:w-44">
          <option value="all">All types</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {typeLabel(kind, t)}
            </option>
          ))}
        </select>
      </div>
      {kind === 'reading' && (
        <p className="text-label-2 mb-3 text-[12.5px]">
          Original texts by ECYR English. The people, companies, studies and figures in the news, reports and stories are fictional, except in the biographies and historical topics.
        </p>
      )}
      {!list.length ? (
        <p className="text-label-2" role="status">
          Nothing matches these filters.
        </p>
      ) : view === 'all' || level === 'all' ? (
        <Grid key={`${level}|${type}|${q}`} kind={kind} list={list} units={data.units} done={done} onOpen={show} />
      ) : (
        <Units kind={kind} level={level} all={inLevel} list={list} units={data.units} done={done} onOpen={show} filtered={filtered} focus={params.get('u')} point={g && !own ? gPoint! : null} />
      )}
    </div>
  );
}

type Shared = { kind: PracticeKind; list: PracticeItem[]; units: Record<string, PracticeUnit>; done: ReturnType<typeof useDone>; onOpen: (x: PracticeItem) => void };

function Grid({ kind, list, units, done, onOpen }: Shared) {
  const [n, setN] = useState(PAGE);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.slice(0, n).map((x, i) => (
          <PracticeCard key={x.id} kind={kind} x={x} unit={units[`${x.level}-${x.unit}`]} done={done(x.id)} i={i % PAGE} onOpen={() => onOpen(x)} />
        ))}
      </div>
      {n < list.length && (
        <Button variant="gray" className="mx-auto mt-4 flex" onClick={() => setN(n + PAGE)}>
          Show more ({list.length - n})
        </Button>
      )}
    </>
  );
}

function Units({ kind, level, all, list, units, done, onOpen, filtered, focus, point }: Shared & { level: CefrLevel; all: PracticeItem[]; filtered: boolean; focus: string | null; point: number | null }) {
  const color = levelMeta(level)!.color;
  const numbers = useMemo(
    () =>
      Object.keys(units)
        .filter((k) => k.startsWith(`${level}-`))
        .map((k) => Number(k.split('-')[1])),
    [units, level],
  );
  const pending = numbers.find((n) => all.some((x) => x.unit === n && !done(x.id)));
  // What the student opened or closed; units not listed follow the default.
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (focus) requestAnimationFrame(() => document.getElementById(`unit-${focus}`)?.scrollIntoView({ block: 'start' }));
    // Only on arrival: opening or closing units must not jump.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-3">
      {numbers.map((n) => {
        const u = units[`${level}-${n}`]!;
        const mine = list.filter((x) => x.unit === n);
        if (!mine.length) return null;
        const total = all.filter((x) => x.unit === n);
        const finished = total.filter((x) => done(x.id)).length;
        const open = chosen[`${level}-${n}`] ?? (filtered || (focus ? focus === String(n) : n === pending));
        // By main grammar point (or the filtered one); texts with their own grammar come last.
        const groups = [...u.grammar.keys(), -1]
          .map((i) => ({ i, items: mine.filter((x) => (x.own ? -1 : (point ?? x.grammar[0])) === i) }))
          .filter((x) => x.items.length);
        return (
          <section key={n} id={`unit-${n}`} className="scroll-mt-20 lg:scroll-mt-4">
            <h3>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={`unit-${n}-texts`}
                onClick={() => setChosen((c) => ({ ...c, [`${level}-${n}`]: !open }))}
                className="bg-card shadow-card focus-visible:ring-ios-blue flex w-full items-center gap-3 rounded-[16px] p-3 text-left focus-visible:ring-2 focus-visible:outline-none"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] text-[15px] font-bold" style={{ background: tint(color), color: ink(color) }}>
                  {n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] leading-tight font-bold">
                    <span className="sr-only">Unit {n}: </span>
                    {sentenceCase(u.title)}
                  </span>
                  <span className="text-label-2 mt-0.5 block text-[12.5px] leading-snug">{u.grammar.join(' · ')}</span>
                </span>
                <span className={cn('shrink-0 text-[13px] font-semibold tabular-nums', finished === total.length ? 'text-ink-green' : 'text-label-2')}>
                  {finished}/{total.length}
                </span>
                <ChevronDown size={18} className={cn('text-label-3 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
              </button>
            </h3>
            {open && (
              <div id={`unit-${n}-texts`} className="space-y-4 px-0.5 pt-3 pb-2">
                <Link to={unitLink(level, n)} className="text-ink-blue inline-block text-[13px] font-semibold">
                  Go to {level} unit {n} ›
                </Link>
                {groups.map(({ i, items }) => (
                  <div key={i}>
                    <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h4 className="text-[14px] font-bold">{i < 0 ? `More ${kind} for this topic` : u.grammar[i]}</h4>
                      {kind === 'listening' && u.dialogues[i] && (
                        <Link to={`?tab=dialogues&lvl=${level}&d=${u.dialogues[i]}`} className="text-ink-blue inline-flex items-center gap-1 text-[13px] font-semibold">
                          <MessagesSquare size={14} aria-hidden /> Dialogue and dictation
                        </Link>
                      )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((x, k) => (
                        <PracticeCard key={x.id} kind={kind} x={x} unit={u} done={done(x.id)} i={k} onOpen={() => onOpen(x)} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
