import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Library } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useAsync } from '@/hooks/useAsync';
import { bankLessonsForUnit, bankLevels, loadBankLessons, resolveBankLevel, type Cefr } from '@/content/vocabBank';
import { useProgress } from '@/store/progress';
import { bankPath, BANK_PASS, lessonPath } from './util';
import { AppIcon } from '@/components/icons';

/** "Vocabulary Bank · Study with this unit": the bank lessons linked to a unit. Renders nothing if there are none. */
export function UnitBankCard({ level, unit }: { level: Cefr; unit: number }) {
  const { data } = useAsync(async () => {
    const ls = await bankLessonsForUnit(level, unit);
    const sizes = new Map<string, number>();
    for (const c of new Set(ls.map((l) => l.cefr))) for (const [id, r] of await resolveBankLevel(c)) sizes.set(id, r.words.length);
    return { ls, sizes };
  }, [level, unit]);
  const bank = useProgress((s) => s.bank ?? {});
  if (!data?.ls.length) return null;
  return (
    <Card className="overflow-hidden" data-testid="unit-bank-card">
      <div className="flex items-center gap-2 px-4 pt-4 pb-2">
        <Library size={18} className="text-ink-blue" />
        <h3 className="text-title-3">Vocabulary Bank · Study with this unit</h3>
      </div>
      <ul>
        {data.ls.map((l) => (
          <li key={l.id} className="[&:not(:last-child)]:shadow-[inset_0_-0.5px_0_var(--separator)]">
            <Link to={lessonPath(l)} className="hover:bg-fill-2/60 flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{l.title.en}</span>
                <span className="text-label-2 block truncate text-[13px]">{l.title.es} · {data.sizes.get(l.id) ?? l.size} words</span>
              </span>
              {(bank[l.id]?.score ?? 0) >= BANK_PASS && <CheckCircle2 size={20} className="text-ink-green shrink-0" />}
              <ChevronRight size={18} className="text-label-3 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** One card per level that has a bank (Practice › Vocabulary). Nothing if no level has a file yet. */
export function BankLevelCards() {
  const levels = bankLevels();
  if (!levels.length) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="bank-levels">
      {levels.map((c) => (
        <BankLevelCard key={c} level={c} />
      ))}
    </div>
  );
}

function BankLevelCard({ level }: { level: Cefr }) {
  const { data } = useAsync(() => loadBankLessons(level), [level]);
  const bank = useProgress((s) => s.bank ?? {});
  const done = data?.filter((l) => (bank[l.id]?.score ?? 0) >= BANK_PASS).length ?? 0;
  return (
    <Link to={bankPath(level)} className="bg-card shadow-card hover:bg-fill-2/60 flex items-center gap-3 rounded-[14px] p-4">
      <AppIcon name="bank" size={28} className="text-ink-green" />
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-bold">{level} Vocabulary Bank</span>
        <span className="text-label-2 block text-[13px]">{data ? `${done}/${data.length} lessons` : ' '}</span>
      </span>
      <ChevronRight size={18} className="text-label-3" />
    </Link>
  );
}

/** Compact link row for the Pre-A1 Foundations page. Hidden when Pre-A1 has no bank. */
export function PreA1BankLink() {
  if (!bankLevels().includes('Pre-A1')) return null;
  return (
    <div className="mt-8">
      <h2 className="text-title-3">Vocabulary Bank</h2>
      <p className="text-label-2 mt-1 mb-3 text-[15px]">Animals, food, body, house, colours, numbers… with pictures, audio and a quick quiz.</p>
      <BankLevelCard level="Pre-A1" />
    </div>
  );
}
