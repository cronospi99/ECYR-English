import { CheckCircle2, MonitorPlay } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { ListGroup, ListRow } from '@/components/ui/List';
import { ButtonLink } from '@/components/ui/Button';
import { PageLoader } from '@/components/ui/Misc';
import { ProgressRing } from '@/components/ui/Progress';
import { Card } from '@/components/ui/Card';
import { useAsync } from '@/hooks/useAsync';
import { loadFoundations, loadPreA1 } from '@/content/levels';
import { useProgress } from '@/store/progress';
import { deep } from '@/lib/color';
import { PreA1BankLink } from '@/features/vocabbank/BankEntry';
import { cn } from '@/lib/cn';
import { FOUNDATION_MAP, PREA1, unitPath } from './meta';
import { ExamRow, useLevelExams } from '@/features/exams/ExamCards';

export default function FoundationsPage() {
  const { data, loading } = useAsync(() => Promise.all([loadPreA1(), loadFoundations()]), []);
  const topics = useProgress((s) => s.topics);
  const exams = useLevelExams('PreA1');
  const course = data?.[0];
  const total = course?.reduce((n, u) => n + u.topics.length, 0) ?? 0;
  const done = course?.reduce((n, u) => n + u.topics.filter((t) => topics[t.id]).length, 0) ?? 0;

  // Old course topics, grouped by the A1/A2 unit they live in now.
  const moved = new Map<string, { id: string; title: string; point: number }[]>();
  for (const u of data?.[1] ?? [])
    for (const t of u.topics) {
      const p = FOUNDATION_MAP[t.id];
      if (!p) continue;
      moved.set(p.unitKey, [...(moved.get(p.unitKey) ?? []), { id: t.id, title: t.title, point: p.point }]);
    }
  for (const l of moved.values()) l.sort((a, b) => a.point - b.point);
  const movedUnits = [...moved.entries()].sort(([a], [b]) => {
    const [la, na] = a.split('-');
    const [lb, nb] = b.split('-');
    return la === lb ? Number(na) - Number(nb) : la! < lb! ? -1 : 1;
  });

  return (
    <Page
      back={{ to: '/learn', label: 'Learn' }}
      eyebrow="Pre-A1 · Before starting A1"
      title="Foundations"
      subtitle="English basics explained in Spanish: alphabet, greetings, to be, possessives, numbers, signs, demonstratives, questions, clothes and the Saxon genitive."
      actions={
        <ButtonLink to="/play/a1-foundations" variant="tinted">
          <MonitorPlay size={17} /> Comic version
        </ButtonLink>
      }
    >
      {loading || !course ? (
        <PageLoader />
      ) : (
        <>
          <Card className="mb-6 overflow-hidden">
            <div className={cn('flex items-center gap-4 bg-gradient-to-br p-5 text-white', PREA1.tint)}>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold tracking-wide uppercase opacity-90">Course progress</div>
                <div className="text-[28px] leading-tight font-extrabold tabular-nums">
                  {done}/{total} temas
                </div>
                <p className="mt-1 text-[14px] opacity-90">{PREA1.description}</p>
              </div>
              <ProgressRing value={total ? done / total : 0} size={64} stroke={6} color="#fff" className="[&_circle:first-child]:stroke-white/25">
                <span className="text-[14px] font-bold">{Math.round((total ? done / total : 0) * 100)}%</span>
              </ProgressRing>
            </div>
          </Card>
          <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
            {course.map((u) => (
              <ListGroup key={u.id} header={`Unidad ${Number(u.n)} · ${u.title} — ${u.es}`} footer={u.blurb}>
                {u.topics.map((t, k) => (
                  <ListRow
                    key={t.id}
                    to={`/learn/foundations/${t.id}`}
                    leading={
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-[10px] text-[13px] font-extrabold text-white"
                        style={{ background: deep(u.color) }}
                        aria-label={`Tema ${(Number(u.n) - 1) * 2 + k + 1}`}
                      >
                        {t.icon}
                      </span>
                    }
                    title={t.title}
                    subtitle={t.kicker}
                    trailing={topics[t.id] ? <CheckCircle2 size={20} className="text-ink-green" /> : undefined}
                  />
                ))}
              </ListGroup>
            ))}
          </div>

          <PreA1BankLink />

          {exams.all.length > 0 && (
            <div className="mt-8">
              <h2 className="text-title-3">Evaluaciones Pre-A1</h2>
              <p className="text-label-2 mt-1 mb-3 text-[15px]">A midterm after unit 4 and the level’s final exam: listening, reading, writing, speaking, grammar and vocabulary.</p>
              <div className="grid gap-3 md:grid-cols-2">
                {exams.all.map((e) => (
                  <ExamRow key={e.id} exam={e} color="var(--green)" />
                ))}
              </div>
            </div>
          )}

          {movedUnits.length > 0 && (
            <div className="mt-8">
              <h2 className="text-title-3">And the other topics from the old course?</h2>
              <p className="text-label-2 mt-1 mb-4 text-[15px] text-pretty">
                Present simple, past, comparatives, can, there is… are now inside the A1 or A2 grammar lesson where they are studied, as “Interactive practice”.
              </p>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
                {movedUnits.map(([key, list]) => (
                  <ListGroup key={key} header={key.replace('-', ' · Unidad ')}>
                    {list.map((t) => (
                      <ListRow
                        key={t.id}
                        to={unitPath(key)}
                        title={t.title}
                        subtitle={`Grammar lesson ${t.point + 1}`}
                        trailing={topics[t.id] ? <CheckCircle2 size={18} className="text-ink-green" /> : undefined}
                      />
                    ))}
                  </ListGroup>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </Page>
  );
}
