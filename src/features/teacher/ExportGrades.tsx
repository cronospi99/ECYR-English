import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Misc';
import type { StudentData } from '@/lib/teacher';
import { loadClassUsage } from '@/lib/teacher';
import { gradeSheets, studentInsight, type TaskExportRow } from '@/lib/classInsights';
import { downloadXlsx } from '@/lib/xlsx';
import { dayKey } from '@/lib/date';
import { audienceOf, classStatus, effectiveStatus, listMyAssignments, type EffectiveStatus } from '@/lib/assignments';

const STATUS_TEXT: Record<EffectiveStatus, string> = {
  pending: 'Pending',
  overdue: 'Overdue',
  done: 'Done',
  late: 'Done late',
  excused: 'Excused',
};

/** Tasks sheet rows; empty when tasks are not enabled in this deployment. */
async function taskRows(students: StudentData[]): Promise<TaskExportRow[]> {
  try {
    const assignments = await listMyAssignments();
    if (!assignments.length) return [];
    const rows = await classStatus(assignments.map((a) => a.id));
    const st = new Map(rows.map((r) => [`${r.assignment_id}:${r.student_id}`, r]));
    const names = new Map(students.map((s) => [s.profile.id, s.profile.full_name || s.profile.email || 'Student']));
    const out: TaskExportRow[] = [];
    for (const a of assignments)
      for (const id of audienceOf(a, students.map((s) => s.profile.id))) {
        const r = st.get(`${a.id}:${id}`);
        out.push({ student: names.get(id) ?? 'Student', task: a.title, due: a.due_at, status: STATUS_TEXT[effectiveStatus(a, r)], score: r?.score ?? null, doneAt: r?.done_at ?? null });
      }
    return out.sort((x, y) => x.student.localeCompare(y.student) || x.task.localeCompare(y.task));
  } catch {
    return [];
  }
}

/** Downloads the class grades as .xlsx (summary, scores by item, skills and tasks). */
export function ExportGrades({ students, size = 'sm', variant = 'gray' }: { students: StudentData[] | null; size?: 'sm' | 'md'; variant?: 'gray' | 'tinted' }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async () => {
    if (!students?.length || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const [usage, tasks] = await Promise.all([loadClassUsage(30), taskRows(students)]);
      const insights = students.map((s) => studentInsight(s, usage?.get(s.profile.id) ?? null));
      downloadXlsx(`ECYR-notas-${dayKey()}.xlsx`, gradeSheets(students, insights, tasks));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="inline-flex items-center gap-2">
      <Button variant={variant} size={size} onClick={() => void run()} disabled={!students?.length || busy} aria-label="Export grades to Excel" title="Download an Excel file with every student’s scores">
        {busy ? <Spinner className="h-4 w-4" /> : <Download size={15} />} <span>Excel</span>
      </Button>
      {err && <span className="text-ink-red text-[12px]">{err}</span>}
    </span>
  );
}
