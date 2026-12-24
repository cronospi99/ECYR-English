import { useRef, useState } from 'react';
import { BookOpen, Headphones } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { useAsync } from '@/hooks/useAsync';
import { loadPracticeIndex, type PracticeKind } from '@/content/practiceIndex';
import type { CefrLevel } from '@/content/types';
import { PracticeCard, useDone } from './PracticeCard';
import { OpenText } from './OpenText';

/** Library readings that also belong in another unit, by id (the stories with tense highlighting). */
const ALSO_IN: Record<string, string[]> = {
  'A2-1': ['r4-a2-cellphone-case-past'],
  'A2-12': ['r4-b1-cellphone-case-four-tenses'],
  'B1-4': ['r4-b1-cellphone-case-four-tenses'],
  'B2-6': ['r4-b2-short-circuit', 'r4-b1-cellphone-case-four-tenses'],
  'C1-1': ['r4-b2-short-circuit'],
};
const FIRST = 6;

/**
 * Every reading or listening of one course unit (its own first, then the
 * library's) as compact cards; one opens in place.
 */
export function UnitTexts({ kind, level, unit }: { kind: PracticeKind; level: CefrLevel; unit: number }) {
  const { data } = useAsync(() => loadPracticeIndex(kind), [kind]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const done = useDone(kind);
  const top = useRef<HTMLDivElement>(null);
  if (!data) return null;

  const also = kind === 'reading' ? (ALSO_IN[`${level}-${unit}`] ?? []) : [];
  const own = data.items.filter((x) => x.level === level && x.unit === unit).sort((a, b) => Number(a.src === 'library') - Number(b.src === 'library') || Number(!!a.own) - Number(!!b.own) || (a.grammar[0] ?? 0) - (b.grammar[0] ?? 0));
  const list = [...own, ...data.items.filter((x) => also.includes(x.id) && !own.includes(x))];
  const Icon = kind === 'reading' ? BookOpen : Headphones;
  const what = kind === 'reading' ? 'readings' : 'listenings';
  if (!list.length)
    return (
      <Card className="flex flex-col items-start gap-3 p-6">
        <p className="text-label-2 text-[15px]">This unit has no {what} yet. Practise with the library for your level.</p>
        <ButtonLink to={`/practice/${kind}?lvl=${level}`} variant="tinted">
          <Icon size={17} /> Go to the {kind} library
        </ButtonLink>
      </Card>
    );

  const open = list.find((x) => x.id === openId);
  const go = (id: string | null) => {
    setOpenId(id);
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <section ref={top} className="scroll-mt-20 lg:scroll-mt-4">
      {open ? (
        <OpenText kind={kind} item={open} units={data.units} onBack={() => go(null)} backLabel={`Unit ${what}`} />
      ) : (
        <>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h3 className="flex items-center gap-2 text-[20px] font-bold">
              <Icon size={19} className="text-ink-blue" /> Unit {what}
            </h3>
            <span className="text-label-2 text-[13px]">
              {list.filter((x) => done(x.id)).length}/{list.length} done
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(more ? list : list.slice(0, FIRST)).map((x, i) => (
              <PracticeCard key={x.id} kind={kind} x={x} unit={data.units[`${x.level}-${x.unit}`]} done={done(x.id)} i={i} onOpen={() => go(x.id)} />
            ))}
          </div>
          {list.length > FIRST && (
            <Button variant="gray" className="mt-3" aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? 'View less' : `View more (${list.length - FIRST})`}
            </Button>
          )}
        </>
      )}
    </section>
  );
}
