import { useMemo, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, CloudSun, PawPrint, Shirt } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { ListGroup, ListRow } from '@/components/ui/List';
import { PageLoader, EmptyState } from '@/components/ui/Misc';
import { ProgressBar } from '@/components/ui/Progress';
import { Card } from '@/components/ui/Card';
import { useAsync } from '@/hooks/useAsync';
import { cefrFromSlug, loadBankLessons, resolveBankLevel, type BankLesson, type Cefr } from '@/content/vocabBank';
import { loadLevel, loadPreA1 } from '@/content/levels';
import type { CefrLevel } from '@/content/types';
import { useProgress } from '@/store/progress';
import { BANK_PASS, lessonPath, unitTitleCase } from './util';
import { AppIcon } from '@/components/icons';

async function loadUnitTitles(c: Cefr): Promise<Record<number, string>> {
  if (c === 'Pre-A1') return Object.fromEntries((await loadPreA1()).map((u) => [Number(u.n), u.title]));
  const book = await loadLevel(c as CefrLevel);
  return Object.fromEntries(book.units.map((u) => [Number(u.n), unitTitleCase(u.title)]));
}

export default function BankListPage() {
  const { level = '' } = useParams();
  const cefr = cefrFromSlug(level);
  const { data, loading } = useAsync(
    async () => (cefr ? { lessons: await loadBankLessons(cefr), titles: await loadUnitTitles(cefr), sizes: await resolveBankLevel(cefr) } : null),
    [cefr],
  );
  const bank = useProgress((s) => s.bank ?? {});
  const groups = useMemo(() => {
    const m = new Map<string, BankLesson[]>();
    for (const l of data?.lessons ?? []) {
      const k = `${l.unit.level}|${l.unit.n}`;
      m.set(k, [...(m.get(k) ?? []), l]);
    }
    return [...m.entries()].sort(([a], [b]) => Number(a.split('|')[1]) - Number(b.split('|')[1]));
  }, [data]);

  const total = data?.lessons.length ?? 0;
  const done = data?.lessons.filter((l) => (bank[l.id]?.score ?? 0) >= BANK_PASS).length ?? 0;

  return (
    <Page
      back={{ to: cefr === 'Pre-A1' ? '/learn/foundations' : `/learn/${level}`, label: cefr ?? 'Learn' }}
      eyebrow={`${cefr ?? ''} · Vocabulary Bank`}
      title="Vocabulary Bank"
      subtitle="Short lessons with pictures, audio, matching, gap-fill, speaking and a mini quiz. Each one is linked to a unit: study them together."
    >
      {loading ? (
        <PageLoader />
      ) : !cefr || !data || total === 0 ? (
        <EmptyState icon={<AppIcon name="bank" size={40} />} title="No Vocabulary Bank for this level yet" body="Lessons will appear here soon." />
      ) : (
        <>
          <Card className="mb-6 flex items-center gap-4 p-4">
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-bold tabular-nums">{done}/{total} lessons completed</div>
              <ProgressBar value={total ? done / total : 0} className="mt-2" color="var(--green)" />
            </div>
          </Card>
          <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
            {groups.map(([k, lessons]) => {
              const n = Number(k.split('|')[1]);
              return (
                <ListGroup key={k} header={`Unit ${n} · ${data.titles[n] ?? ''}`}>
                  {lessons.map((l) => {
                    const ok = (bank[l.id]?.score ?? 0) >= BANK_PASS;
                    return (
                      <ListRow
                        key={l.id}
                        to={lessonPath(l)}
                        leading={<span className="flex h-9 w-9 items-center justify-center text-[22px]" aria-hidden>{themeEmoji(l)}</span>}
                        title={l.title.en}
                        subtitle={`${l.title.es} · ${data.sizes.get(l.id)?.words.length ?? l.size} words`}
                        trailing={ok ? <CheckCircle2 size={20} className="text-ink-green" aria-label="Done" /> : bank[l.id] ? <span className="text-[13px]">{bank[l.id]!.score}%</span> : undefined}
                      />
                    );
                  })}
                </ListGroup>
              );
            })}
          </div>
        </>
      )}
    </Page>
  );
}

const themeEmoji = (l: BankLesson) => THEME_ICON[l.theme] ?? <AppIcon name="book" className="text-ink-blue" />;
const THEME_ICON: Record<string, ReactNode> = {
  animals: <PawPrint size={22} className="text-ink-orange" />,
  food: <AppIcon name="apple" className="text-ink-red" />,
  body: <AppIcon name="user" className="text-ink-teal" />,
  house: <AppIcon name="home" className="text-ink-orange" />,
  clothes: <Shirt size={22} className="text-ink-pink" />,
  jobs: <AppIcon name="suitcase" className="text-ink-indigo" />,
  travel: <AppIcon name="plane" className="text-ink-blue" />,
  weather: <CloudSun size={22} className="text-ink-yellow" />,
  feelings: <AppIcon name="smile" className="text-ink-yellow" />,
};
