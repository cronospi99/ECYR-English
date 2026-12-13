import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Clock, Eye, FileText, Headphones, Loader2, RotateCcw, Send, Square, Trophy, Volume2 } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageLoader } from '@/components/ui/Misc';
import { ProgressBar } from '@/components/ui/Progress';
import { QuestionList, grade, type Answer } from '@/components/learning/QuestionSet';
import { useAsync } from '@/hooks/useAsync';
import {
  EXAM_SECTIONS,
  PASS_PCT,
  examLabel,
  levelName,
  levelPath,
  loadExam,
  questionsOfParts,
  sectionShares,
  toGrade,
  wordCount,
  type Exam,
  type ExamPart,
  type ExamSection,
  type ListeningPart,
  type ReadingPart,
  type ReadingText as ReadingTextData,
  type WritingTask as WritingTaskData,
} from '@/content/exams';
import { speakSequence, stopSpeaking } from '@/lib/speech';
import { bandsLine, markMarkdown, markSpeaking, markSpeakingParts, markWriting, markWritingBands, type ExamMark } from '@/lib/examAi';
import { saveWork } from '@/lib/work';
import { useExamResults, type ExamResult } from '@/store/exams';
import { useProgress } from '@/store/progress';
import { useSettings } from '@/store/settings';
import { cn } from '@/lib/cn';
import { ink, tint } from '@/lib/color';
import { KeyPic } from '@/components/learning/QuestionSet';
import { SpeakingSection, type Take } from './SpeakingParts';
import NotFound from '../NotFound';
import { UiIcon } from '@/components/icons';

type Objective = 'listening' | 'reading' | 'grammar' | 'vocabulary';
const OBJECTIVE: Objective[] = ['listening', 'reading', 'grammar', 'vocabulary'];
const DEFAULT_PLAYS = 2;

interface Draft {
  answers: Record<Objective, Answer[]>;
  /** One text per writing task. */
  writing: string[];
  /** Live transcripts of the spoken parts (the audio itself is not stored). */
  spoken: string[];
  /** Plays used per listening clip ("l1:0"). */
  plays: Record<string, number>;
  startedAt: number;
}

const draftKey = (id: string) => `ecyr:exam-draft:${id}`;
const partsOf = (e: Exam, s: Objective): ExamPart[] => e[s].parts;
const questionsOf = (e: Exam, s: Objective) => questionsOfParts(partsOf(e, s));
const blankDraft = (e: Exam): Draft => ({
  answers: Object.fromEntries(OBJECTIVE.map((s) => [s, questionsOf(e, s).map(() => undefined)])) as Draft['answers'],
  writing: e.writing.tasks.map(() => ''),
  spoken: e.speaking.parts.map(() => ''),
  plays: {},
  startedAt: Date.now(),
});
function readDraft(e: Exam): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(e.id)) ?? 'null') as Draft | null;
    // A draft saved by an older layout of the exam is dropped, not guessed at.
    const ok =
      d &&
      d.answers &&
      Array.isArray(d.writing) &&
      d.writing.length === e.writing.tasks.length &&
      Array.isArray(d.spoken) &&
      d.spoken.length === e.speaking.parts.length &&
      d.plays &&
      typeof d.plays === 'object' &&
      OBJECTIVE.every((s) => Array.isArray(d.answers[s]) && d.answers[s].length === questionsOf(e, s).length);
    return ok ? d : null;
  } catch {
    return null;
  }
}

const answered = (a: Answer[]) => a.filter((x) => x !== undefined && x !== '' && !(Array.isArray(x) && !x.length)).length;
const objectiveScore = (e: Exam, s: Objective, a: Answer[]) => {
  const qs = questionsOf(e, s);
  return qs.length ? Math.round((qs.filter((q, i) => grade(q, a[i]) !== 'wrong').length / qs.length) * 100) : 0;
};

export default function ExamPage() {
  const { examId = '' } = useParams();
  const { data: exam, loading } = useAsync(() => loadExam(examId), [examId]);
  if (loading) return <PageLoader />;
  if (!exam) return <NotFound />;
  return <ExamRunner key={exam.id} exam={exam} />;
}

type Phase = 'intro' | 'taking' | 'marking' | 'done';
interface Outcome {
  result: ExamResult;
  writing: (ExamMark | null)[];
  speaking: (ExamMark | null)[];
  errors: string[];
}

const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);

function ExamRunner({ exam }: { exam: Exam }) {
  const saved = useMemo(() => readDraft(exam), [exam]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [draft, setDraft] = useState<Draft>(() => saved ?? blankDraft(exam));
  const [sec, setSec] = useState<ExamSection>('listening');
  const [takes, setTakes] = useState<Take[]>(() => exam.speaking.parts.map(() => ({})));
  const takesRef = useRef(takes);
  takesRef.current = takes;
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [confirm, setConfirm] = useState(false);
  const best = useExamResults((s) => s.results[exam.id]);
  const record = useExamResults((s) => s.record);
  const award = useProgress((s) => s.award);
  const sandbox = useSettings((s) => s.practiceSandbox);
  const shares = sectionShares(exam);

  useEffect(() => {
    if (phase !== 'taking') return;
    try {
      localStorage.setItem(draftKey(exam.id), JSON.stringify(draft));
    } catch {
      /* storage full or blocked: the exam still works */
    }
  }, [draft, phase, exam.id]);
  useEffect(() => () => void stopSpeaking(), []);
  useEffect(() => () => takesRef.current.forEach((t) => t.url && URL.revokeObjectURL(t.url)), []);

  const setTake = (i: number, t: Take) =>
    setTakes((all) =>
      all.map((x, k) => {
        if (k !== i) return x;
        if (x.url && x.url !== t.url) URL.revokeObjectURL(x.url);
        return t;
      }),
    );
  const setAnswer = (s: Objective) => (i: number, a: Answer) => setDraft((d) => ({ ...d, answers: { ...d.answers, [s]: d.answers[s].map((x, k) => (k === i ? a : x)) } }));
  const start = (fresh: boolean) => {
    if (fresh) setDraft(blankDraft(exam));
    setSec('listening');
    setPhase('taking');
    window.scrollTo({ top: 0 });
  };

  const progressOf = (s: ExamSection): [number, number] =>
    s === 'writing'
      ? [draft.writing.filter((t) => t.trim()).length, exam.writing.tasks.length]
      : s === 'speaking'
        ? [exam.speaking.parts.filter((_, i) => takes[i]?.blob || draft.spoken[i]?.trim()).length, exam.speaking.parts.length]
        : [answered(draft.answers[s]), questionsOf(exam, s).length];

  const submit = async () => {
    stopSpeaking();
    setConfirm(false);
    setPhase('marking');
    window.scrollTo({ top: 0 });
    const errors: string[] = [];
    const sections: ExamResult['sections'] = {};
    for (const s of OBJECTIVE) sections[s] = objectiveScore(exam, s, draft.answers[s]);

    const level = levelName(exam.level) === 'Pre-A1' ? 'Pre-A1 (absolute beginner)' : exam.level;

    // Writing: every task is marked on its own; an empty one scores 0, one the AI could not mark leaves the section to the teacher.
    const tasks = exam.writing.tasks;
    const written = await Promise.all(
      tasks.map(async (t, k): Promise<{ score: number | null; mark: ExamMark | null }> => {
        const text = draft.writing[k]?.trim() ?? '';
        if (!text) return { score: 0, mark: null };
        try {
          const mark = exam.legacyWriting
            ? await markWriting({ text, prompt: t.prompt, level, criteria: t.criteria, minWords: t.minWords, maxWords: t.maxWords })
            : await markWritingBands({ text, task: t, level });
          return { score: mark.score, mark };
        } catch (e) {
          errors.push(`Writing${tasks.length > 1 ? ` ${k + 1}` : ''}: ${(e as Error).message}`);
          return { score: null, mark: null };
        }
      }),
    );
    const writing = written.map((w) => w.mark);
    sections.writing = !tasks.length ? 0 : written.some((w) => w.score === null) ? null : mean(written.map((w) => w.score!));

    // Speaking.
    const sparts = exam.speaking.parts;
    const given = sparts.map((part, i) => ({ part, audio: takes[i]?.blob, transcript: draft.spoken[i]?.trim() || undefined }));
    const has = (i: number) => !!(given[i]!.audio || given[i]!.transcript);
    let speaking: (ExamMark | null | undefined)[]; // null = not answered, undefined = AI failed
    if (exam.legacySpeaking) {
      speaking = await Promise.all(
        given.map(async (g, i) => {
          if (!has(i)) return null;
          try {
            return await markSpeaking({ audio: g.audio, transcript: g.transcript, prompt: g.part.instructions, level, seconds: g.part.seconds });
          } catch (e) {
            errors.push(`Speaking ${i + 1}: ${(e as Error).message}`);
            return undefined;
          }
        }),
      );
    } else {
      speaking = sparts.map(() => null);
      const idx = sparts.map((_, i) => i).filter(has);
      if (idx.length) {
        try {
          // One call for every part (the blueprint's batch).
          const marks = await markSpeakingParts({ level, items: idx.map((i) => given[i]!) });
          idx.forEach((i, k) => (speaking[i] = marks[k]!));
        } catch (e) {
          errors.push(`Speaking: ${(e as Error).message}`);
          idx.forEach((i) => (speaking[i] = undefined));
        }
      }
    }
    if (!sparts.length) sections.speaking = 0;
    else if (speaking.some((m) => m === undefined)) sections.speaking = null;
    else if (exam.legacySpeaking) sections.speaking = mean(speaking.map((m) => m?.score ?? 0));
    else {
      const wsum = sparts.reduce((n, p) => n + p.weight, 0) || 1;
      sections.speaking = Math.round(sparts.reduce((n, p, i) => n + p.weight * (speaking[i]?.score ?? 0), 0) / wsum);
    }

    // Weighted grade over the sections that are marked (the others wait for the teacher).
    const marked = EXAM_SECTIONS.filter((s) => typeof sections[s.id] === 'number');
    const wsum = marked.reduce((n, s) => n + shares[s.id], 0);
    const pct = Math.round(marked.reduce((n, s) => n + shares[s.id] * (sections[s.id] as number), 0) / (wsum || 1));

    // Average band per rubric criterion, for the student's profile.
    const bands: Record<string, number> = {};
    const add = (prefix: string, marks: (ExamMark | null | undefined)[]) => {
      const acc: Record<string, number[]> = {};
      for (const m of marks) for (const [k, v] of Object.entries(m?.bands ?? {})) (acc[k] ??= []).push(v);
      for (const [k, v] of Object.entries(acc)) bands[`${prefix}.${k}`] = Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
    };
    add('writing', writing);
    add('speaking', speaking);

    const result: ExamResult = { pct, grade: toGrade(pct), sections, at: new Date().toISOString(), ...(Object.keys(bands).length ? { bands } : {}) };
    const speakingMarks = speaking.map((m) => m ?? null);
    if (!sandbox) record(exam.id, result);
    award({ kind: 'exam', title: `${exam.title} · ${levelName(exam.level)}`, skill: 'grammar', xp: 30 + Math.round(pct / 4), score: pct, level: exam.level === 'PreA1' ? 'A1' : exam.level, ref: `exam:${exam.id}` });
    void sendToTeacher(exam, draft, result, writing, speakingMarks);
    try {
      localStorage.removeItem(draftKey(exam.id));
    } catch {
      /* ignore */
    }
    setOutcome({ result, writing, speaking: speakingMarks, errors });
    setPhase('done');
  };

  const idx = EXAM_SECTIONS.findIndex((s) => s.id === sec);
  const meta = EXAM_SECTIONS[idx]!;
  const back = { to: levelPath(exam.level), label: levelName(exam.level) };
  const eyebrow = `${levelName(exam.level)} · ${examLabel(exam)}`;
  const range = exam.covers ?? [exam.units[0], exam.units[exam.units.length - 1]];

  if (phase === 'intro')
    return (
      <Page back={back} eyebrow={eyebrow} title={exam.title} subtitle={exam.intro_es}>
        <div className="mx-auto max-w-2xl space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap gap-4 text-[15px]">
              <span className="inline-flex items-center gap-1.5">
                <Clock size={17} className="text-ink-blue" /> {exam.minutes} suggested minutes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileText size={17} className="text-ink-blue" /> Units {range[0]}–{range[1]}
                {exam.classes ? ` · Classes ${exam.classes}` : ''}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {EXAM_SECTIONS.map((s) => (
                <div key={s.id} className="rounded-[14px] p-3" style={{ background: tint(s.color, 12) }}>
                  <div className="text-[20px]" style={{ color: ink(s.color) }}><UiIcon e={s.emoji} /></div>
                  <div className="flex items-center justify-between text-[14px] font-bold" style={{ color: ink(s.color) }}>
                    <span>{s.label}</span>
                    <span className="tabular-nums">{Math.round(shares[s.id] * 100)}%</span>
                  </div>
                  <div className="text-label-2 text-[12px]">{sectionSize(exam, s.id)}</div>
                </div>
              ))}
            </div>
            <ul className="text-label-2 mt-4 list-disc space-y-1 pl-5 text-[14px]">
              <li>
                {exam.weights ? 'Each section counts for the percentage shown above.' : 'Each skill is worth the same (1/6 of the grade).'} Grade out of 5.0: you pass with 3.0 ({PASS_PCT}%).
              </li>
              <li>Each listening recording can be played {Math.max(...exam.listening.parts.map((p) => p.plays ?? DEFAULT_PLAYS), DEFAULT_PLAYS)} times, as in a real exam.</li>
              <li>Writing and speaking are graded by the AI on submit (when signed in); your teacher receives your answers.</li>
              <li>Your answers are saved in this browser while you take the exam.</li>
            </ul>
            {sandbox && <p className="text-ink-orange mt-3 text-[13px] font-semibold">Teacher practice mode: the result is not recorded.</p>}
          </Card>
          {best && (
            <Card className="flex items-center gap-3 p-4">
              <Trophy size={22} className="text-ink-orange" />
              <span className="text-[15px]">
                Best result: <b>{best.best.grade.toFixed(1)}</b> ({best.best.pct}%) · {best.attempts} {best.attempts === 1 ? 'attempt' : 'attempts'}
              </span>
            </Card>
          )}
          <div className="flex flex-wrap gap-3">
            {saved ? (
              <>
                <Button onClick={() => start(false)}>Continue where you left off</Button>
                <Button variant="gray" onClick={() => start(true)}>
                  Start over
                </Button>
              </>
            ) : (
              <Button onClick={() => start(true)}>Start the exam</Button>
            )}
          </div>
        </div>
      </Page>
    );

  if (phase === 'marking')
    return (
      <Page back={back} title={exam.title}>
        <Card className="mx-auto flex max-w-md flex-col items-center gap-3 p-8 text-center">
          <Loader2 size={34} className="text-ink-blue animate-spin" />
          <div className="text-headline">Grading your exam…</div>
          <p className="text-label-2 text-[14px]">The AI is reading your writing and listening to your speaking answers. It may take a minute.</p>
        </Card>
      </Page>
    );

  if (phase === 'done' && outcome) return <Results exam={exam} draft={draft} outcome={outcome} back={back} onRetry={() => (setOutcome(null), setTakes(exam.speaking.parts.map(() => ({}))), start(true))} />;

  return (
    <Page back={back} eyebrow={eyebrow} title={exam.title}>
      <div className="material sticky top-12 z-20 -mx-4 mb-5 px-4 py-2 sm:-mx-6 sm:px-6 lg:top-0 lg:mx-0 lg:rounded-[14px] lg:px-2">
        <div className="flex items-center gap-2">
          <div className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
            {EXAM_SECTIONS.map((s) => {
              const [d, t] = progressOf(s.id);
              const on = s.id === sec;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => (stopSpeaking(), setSec(s.id))}
                  className={cn('shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors', on ? 'text-white' : 'bg-fill-2')}
                  style={on ? { background: s.color } : undefined}
                >
                  <UiIcon e={s.emoji} /> {s.label} <span className={cn('tabular-nums', on ? 'opacity-85' : 'text-label-2')}>{d}/{t}</span>
                </button>
              );
            })}
          </div>
          <Timer startedAt={draft.startedAt} minutes={exam.minutes} />
        </div>
      </div>

      <motion.div key={sec} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-3xl">
        <h2 className="text-title-2 mb-3 flex items-center gap-2" style={{ color: ink(meta.color) }}>
          <UiIcon e={meta.emoji} /> {meta.label}
        </h2>
        {OBJECTIVE.includes(sec as Objective) && (
          <ObjectiveParts
            exam={exam}
            sec={sec as Objective}
            answers={draft.answers[sec as Objective]}
            onAnswer={setAnswer(sec as Objective)}
            checked={false}
            color={meta.color}
            plays={draft.plays}
            onPlay={(key) => setDraft((d) => ({ ...d, plays: { ...d.plays, [key]: (d.plays[key] ?? 0) + 1 } }))}
          />
        )}
        {sec === 'writing' && (
          <div className="space-y-4">
            {exam.writing.tasks.map((t, k) => (
              <WritingTask
                key={t.id}
                task={t}
                heading={exam.writing.tasks.length > 1 ? `Task ${k + 1}` : undefined}
                text={draft.writing[k] ?? ''}
                onChange={(text) => setDraft((d) => ({ ...d, writing: d.writing.map((x, j) => (j === k ? text : x)) }))}
              />
            ))}
          </div>
        )}
        {sec === 'speaking' && (
          <SpeakingSection
            parts={exam.speaking.parts}
            takes={takes}
            spoken={draft.spoken}
            onTake={setTake}
            onTranscript={(i, text) => setDraft((d) => ({ ...d, spoken: d.spoken.map((x, k) => (k === i ? text : x)) }))}
          />
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          {idx > 0 ? (
            <Button variant="gray" onClick={() => (stopSpeaking(), setSec(EXAM_SECTIONS[idx - 1]!.id), window.scrollTo({ top: 0 }))}>
              <ChevronLeft size={17} /> {EXAM_SECTIONS[idx - 1]!.label}
            </Button>
          ) : (
            <span />
          )}
          {idx < EXAM_SECTIONS.length - 1 ? (
            <Button onClick={() => (stopSpeaking(), setSec(EXAM_SECTIONS[idx + 1]!.id), window.scrollTo({ top: 0 }))}>
              {EXAM_SECTIONS[idx + 1]!.label} <ChevronRight size={17} />
            </Button>
          ) : (
            <Button onClick={() => setConfirm(true)}>
              <Send size={16} /> Submit exam
            </Button>
          )}
        </div>
        {confirm && (
          <Card className="mt-4 p-5">
            {(() => {
              const missing = EXAM_SECTIONS.filter((s) => {
                const [d, t] = progressOf(s.id);
                return d < t;
              });
              return (
                <>
                  <div className="text-headline flex items-center gap-2">
                    <AlertTriangle size={18} className="text-ink-orange" /> Submit the exam?
                  </div>
                  <p className="text-label-2 mt-1 text-[14px]">
                    {missing.length
                      ? `You still need to complete: ${missing.map((s) => s.label).join(', ')}. Anything you don’t answer counts as wrong.`
                      : 'You answered every section. After submitting you’ll see your grade and the correct answers.'}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Button onClick={submit}>Yes, submit</Button>
                    <Button variant="gray" onClick={() => setConfirm(false)}>
                      Keep reviewing
                    </Button>
                  </div>
                </>
              );
            })()}
          </Card>
        )}
      </motion.div>
    </Page>
  );
}

function sectionSize(e: Exam, s: ExamSection) {
  switch (s) {
    case 'listening':
    case 'reading':
    case 'grammar':
    case 'vocabulary':
      return `${questionsOf(e, s).length} questions`;
    case 'writing': {
      const t = e.writing.tasks;
      return t.length > 1 ? `${t.length} tasks` : t[0] ? `${t[0].minWords}–${t[0].maxWords} words` : '—';
    }
    case 'speaking':
      return e.speaking.parts.length > 1 || !e.legacySpeaking ? `${e.speaking.parts.length} ${e.legacySpeaking ? 'respuestas orales' : 'speaking parts'}` : '1 respuesta oral';
  }
}

/** The parts of a listening / reading / grammar / vocabulary section: instructions header, media, questions. */
function ObjectiveParts({
  exam,
  sec,
  answers,
  onAnswer,
  checked,
  color,
  plays,
  onPlay,
}: {
  exam: Exam;
  sec: Objective;
  answers: Answer[];
  onAnswer: (i: number, a: Answer) => void;
  checked: boolean;
  color?: string;
  plays: Record<string, number>;
  onPlay?: (key: string) => void;
}) {
  let off = 0;
  return (
    <div className="space-y-8">
      {partsOf(exam, sec).map((part) => {
        const start = off;
        off += part.questions.length;
        const text = sec === 'reading' ? (part as ReadingPart).text : undefined;
        return (
          <section key={part.id} data-testid={`part-${part.id}`}>
            {part.title && <h3 className="text-title-3 mb-1">{part.title}</h3>}
            {part.instructions && <p className="text-[15px] leading-snug font-semibold">{part.instructions}</p>}
            {part.instructions_es && <p className="text-label-2 mb-3 text-[13.5px]">{part.instructions_es}</p>}
            {(part.title || part.instructions) && !part.instructions_es && <div className="mb-3" />}
            {sec === 'listening' && <ListeningPlayer part={part as ListeningPart} plays={plays} onPlay={onPlay} reveal={checked} />}
            {text && <ReadingText text={text} />}
            <QuestionList
              questions={part.questions}
              answers={answers.slice(start, off)}
              onAnswer={(i, a) => onAnswer(start + i, a)}
              checked={checked}
              color={color}
              numberFrom={start + 1}
            />
          </section>
        );
      })}
    </div>
  );
}

function Timer({ startedAt, minutes }: { startedAt: number; minutes: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.round(minutes * 60 - (now - startedAt) / 1000);
  const m = Math.floor(Math.abs(left) / 60);
  const s = Math.abs(left) % 60;
  return (
    <span className={cn('bg-fill-2 inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[13px] font-semibold tabular-nums', left < 0 && 'text-ink-red')} title="Suggested time left">
      <Clock size={13} /> {left < 0 ? '+' : ''}
      {m}:{String(s).padStart(2, '0')}
    </span>
  );
}

function ListeningPlayer({ part, plays, onPlay, reveal = false }: { part: ListeningPart; plays: Record<string, number>; onPlay?: (key: string) => void; reveal?: boolean }) {
  const [playing, setPlaying] = useState<number | null>(null);
  const [line, setLine] = useState<[number, number]>([-1, -1]);
  const max = part.plays ?? DEFAULT_PLAYS;
  const key = (ci: number) => `${part.id}:${ci}`;
  const left = (ci: number) => max - (plays[key(ci)] ?? 0);
  const clips = part.clips;
  const play = (ci: number) => {
    if (playing === ci) {
      stopSpeaking();
      setPlaying(null);
      setLine([-1, -1]);
      return;
    }
    if (!reveal && left(ci) <= 0) return;
    stopSpeaking();
    const c = clips[ci];
    if (!c) return;
    onPlay?.(key(ci));
    setPlaying(ci);
    speakSequence(
      c.lines.map((l) => ({ text: l.text, speaker: c.speakers[l.s] ?? c.speakers[0]! })),
      { gapMs: 320, onLine: (n) => setLine([ci, n]), onEnd: () => (setPlaying(null), setLine([-1, -1])) },
    );
  };
  const btn = (ci: number, label: string) => (
    <Button key={ci} onClick={() => play(ci)} disabled={playing !== ci && !reveal && left(ci) <= 0} variant={playing === ci ? 'gray' : 'filled'}>
      {playing === ci ? <Square size={15} fill="currentColor" /> : <Volume2 size={17} />} {playing === ci ? 'Stop' : reveal ? label : left(ci) > 0 ? `${label} (${left(ci)})` : 'No plays'}
    </Button>
  );
  const single = clips.length === 1;
  return (
    <Card className="mb-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-[13px]" style={{ background: tint('var(--purple)', 14), color: ink('var(--purple)') }}>
          <Headphones size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-headline">{(single && clips[0]?.title) || part.title || 'Listening'}</div>
          <div className="text-label-2 text-[13px]">{single ? clips[0]!.speakers.map((s) => s.name).join(' · ') : `${clips.length} recordings`}</div>
        </div>
        {single && btn(0, reveal ? 'Listen' : 'Escuchar')}
      </div>
      {!single && <div className="mt-3 flex flex-wrap gap-2">{clips.map((_, ci) => btn(ci, `Recording ${ci + 1}`))}</div>}
      {!reveal && <p className="text-label-2 mt-3 text-[13px]">Read the questions before listening. You can play {single ? 'the audio' : 'each recording'} {max} times; stopping it counts as a play.</p>}
      {reveal && (
        <div className="mt-4 space-y-3">
          {clips.map((c, ci) => (
            <div key={ci} className="space-y-1.5">
              {!single && <div className="text-label-2 text-[12px] font-bold uppercase">Recording {ci + 1}</div>}
              {c.lines.map((l, i) => (
                <p key={i} className={cn('rounded-[10px] px-2 py-1 text-[15px]', line[0] === ci && line[1] === i && 'bg-[color-mix(in_srgb,var(--purple)_10%,transparent)]')}>
                  <b>{c.speakers[l.s]?.name}:</b> {l.text}
                </p>
              ))}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function ReadingText({ text: R }: { text: ReadingTextData }) {
  return (
    <Card className="mb-4 p-5 sm:p-6">
      <div className="text-label-2 text-[12px] font-bold tracking-wide uppercase">{R.genre}</div>
      <h3 className="mt-1 text-[22px] leading-tight font-extrabold">{R.title}</h3>
      <div className="mt-3 space-y-3">
        {R.paragraphs.map((p, i) =>
          p.startsWith('## ') ? (
            <h4 key={i} className="border-separator mt-6 border-t pt-4 text-[18px] leading-tight font-extrabold">
              {p.slice(3)}
            </h4>
          ) : (
            <p key={i} className="text-[16.5px] leading-[1.7]">
              {p}
            </p>
          ),
        )}
      </div>
      {R.glossary.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {R.glossary.map(([en, es]) => (
            <span key={en} className="bg-fill-2 rounded-full px-2.5 py-1 text-[13px]">
              <b>{en}</b> <span className="text-label-2">· {es}</span>
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}

function WritingTask({ task: W, heading, text, onChange }: { task: WritingTaskData; heading?: string; text: string; onChange: (t: string) => void }) {
  const n = wordCount(text);
  const inRange = n >= W.minWords && n <= W.maxWords;
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        {heading && <span className="text-headline">{heading}</span>}
        <span className="rounded-full px-2 py-0.5 text-[12px] font-bold" style={{ background: tint('var(--orange)', 14), color: ink('var(--orange)') }}>
          {W.genre_es}
        </span>
      </div>
      <p className="mt-2 text-[16px] leading-snug font-semibold whitespace-pre-line text-pretty">{W.prompt}</p>
      <p className="text-label-2 mt-1 text-[14px]">{W.prompt_es}</p>
      {W.images && W.images.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {W.images.map((k, i) => (
            <div key={k + i} className="text-center">
              <KeyPic k={k} className="aspect-square w-full" />
              <span className="text-label-2 text-[12px] font-bold">{i + 1}</span>
            </div>
          ))}
        </div>
      )}
      {W.contentPoints.length > 0 && (
        <div className="mt-3 text-[14px]">
          <div className="text-label-2 text-[12px] font-bold tracking-wide uppercase">Write about</div>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5">
            {W.contentPoints.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ol>
        </div>
      )}
      <ul className="mt-3 space-y-1 text-[14px]">
        {W.criteria.map((c) => (
          <li key={c} className="flex gap-2">
            <CheckCircle2 size={15} className="text-ink-green mt-0.5 shrink-0" /> {c}
          </li>
        ))}
      </ul>
      <textarea
        value={text}
        onChange={(e) => onChange(e.target.value)}
        rows={W.maxWords > 80 ? 12 : 8}
        spellCheck={false}
        autoCorrect="off"
        placeholder="Write your answer here…"
        className="bg-fill-2 placeholder:text-label-3 mt-4 w-full rounded-[14px] p-4 text-[16px] leading-relaxed outline-none focus:ring-2"
      />
      <div className={cn('mt-1 text-right text-[13px] font-semibold tabular-nums', inRange ? 'text-ink-green' : 'text-label-2')}>
        {n} words · target {W.minWords}–{W.maxWords}
      </div>
      <p className="text-label-2 mt-2 text-[12.5px]">There is no translator or spell-checker in the exam: write with what you know.</p>
    </Card>
  );
}

// ------------------------------------------------------------------ results --

function Results({ exam, draft, outcome, back, onRetry }: { exam: Exam; draft: Draft; outcome: Outcome; back: { to: string; label: string }; onRetry: () => void }) {
  const { result, writing, speaking, errors } = outcome;
  const passed = result.pct >= PASS_PCT;
  const [review, setReview] = useState<ExamSection | null>(null);
  return (
    <Page back={back} eyebrow={`${levelName(exam.level)} · Resultados`} title={exam.title}>
      <div className="mx-auto max-w-3xl space-y-4">
        <Card className="overflow-hidden">
          <div className={cn('p-6 text-white', passed ? 'bg-[linear-gradient(135deg,#1f8a3d,#1a7f92)]' : 'bg-[linear-gradient(135deg,#c2410c,#be185d)]')}>
            <div className="text-[14px] font-semibold opacity-90">{passed ? 'You passed!' : 'You haven’t reached 3.0 yet'}</div>
            <div className="mt-1 flex items-end gap-3">
              <span className="text-[56px] leading-none font-extrabold tabular-nums">{result.grade.toFixed(1)}</span>
              <span className="mb-1.5 text-[18px] font-semibold opacity-90">/ 5,0 · {result.pct}%</span>
            </div>
            {Object.values(result.sections).some((v) => v === null) && (
              <p className="mt-2 text-[13px] opacity-90">One part is pending grading by your teacher: the grade was calculated with the other sections.</p>
            )}
          </div>
          <div className="space-y-3 p-5">
            {EXAM_SECTIONS.map((s) => {
              const v = result.sections[s.id];
              return (
                <button key={s.id} type="button" onClick={() => setReview((r) => (r === s.id ? null : s.id))} className="block w-full text-left">
                  <div className="flex items-center justify-between text-[15px]">
                    <span className="font-semibold">
                      <UiIcon e={s.emoji} style={{ color: ink(s.color) }} /> {s.label}
                    </span>
                    <span className="text-label-2 inline-flex items-center gap-1.5 tabular-nums">
                      {v === null || v === undefined ? 'Pending (teacher)' : `${v}%`} <Eye size={14} />
                    </span>
                  </div>
                  <ProgressBar value={(v ?? 0) / 100} color={s.color} className="mt-1.5" height={7} />
                </button>
              );
            })}
          </div>
        </Card>

        {errors.length > 0 && (
          <Card className="p-4 text-[13.5px]">
            <div className="text-ink-orange font-semibold">The AI could not grade some parts</div>
            <ul className="text-label-2 mt-1 list-disc pl-5">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </Card>
        )}

        {review && OBJECTIVE.includes(review as Objective) && (
          <div>
            <h3 className="text-title-3 mb-2">Review · {EXAM_SECTIONS.find((s) => s.id === review)!.label}</h3>
            <ObjectiveParts exam={exam} sec={review as Objective} answers={draft.answers[review as Objective]} onAnswer={() => undefined} checked plays={{}} />
          </div>
        )}
        {review === 'writing' && (
          <div className="space-y-3">
            {exam.writing.tasks.map((t, k) => (
              <Card key={t.id} className="space-y-3 p-5">
                <h3 className="text-title-3">{exam.writing.tasks.length > 1 ? `Your writing · Task ${k + 1}` : 'Your writing'}</h3>
                <p className="bg-fill-2 rounded-[12px] p-3 text-[15px] whitespace-pre-wrap">{draft.writing[k] || '— (sin respuesta)'}</p>
                {writing[k] && <Feedback m={writing[k]!} />}
                <details>
                  <summary className="text-ink-blue cursor-pointer text-[14px] font-semibold">See a model answer</summary>
                  <p className="mt-2 text-[15px] whitespace-pre-wrap">{t.model}</p>
                </details>
              </Card>
            ))}
          </div>
        )}
        {review === 'speaking' && (
          <div className="space-y-3">
            {exam.speaking.parts.map((p, i) => (
              <Card key={p.id} className="space-y-2 p-5">
                <div className="text-headline">
                  {i + 1}. {p.title}
                </div>
                <p className="bg-fill-2 rounded-[12px] p-3 text-[14.5px] italic">{speaking[i]?.transcript || draft.spoken[i] || '— (sin respuesta)'}</p>
                {speaking[i] && <Feedback m={speaking[i]!} />}
              </Card>
            ))}
          </div>
        )}
        {!review && <p className="text-label-2 text-center text-[13.5px]">Tap a section to review your answers and the explanations.</p>}

        <div className="flex flex-wrap gap-3">
          <Button variant="gray" onClick={onRetry}>
            <RotateCcw size={16} /> Take it again
          </Button>
          <Link to={back.to} className="text-ink-blue inline-flex items-center px-2 text-[15px] font-semibold">
            Volver a {back.label}
          </Link>
        </div>
      </div>
    </Page>
  );
}

function Feedback({ m }: { m: ExamMark }) {
  return (
    <div className="text-[14px]">
      <div className="font-semibold">
        AI: {m.score}/100{m.level ? ` · nivel estimado ${m.level}` : ''}
      </div>
      {m.bands && <div className="text-label-2 mt-0.5 text-[13px]">{bandsLine(m.bands)}</div>}
      {m.summary && <p className="text-label-2 mt-1">{m.summary}</p>}
      {m.corrections.length > 0 && (
        <ul className="mt-2 space-y-1">
          {m.corrections.map((c, i) => (
            <li key={i}>
              <span className="text-ink-red line-through">{c.original}</span> → <b className="text-ink-green">{c.correction}</b>
              {c.why && <span className="text-label-2"> — {c.why}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The attempt for the teacher: each writing task (the first with the whole score sheet) and each spoken part. */
async function sendToTeacher(exam: Exam, draft: Draft, result: ExamResult, writing: (ExamMark | null)[], speaking: (ExamMark | null)[]) {
  const sheet = [
    `## ${exam.title} · ${levelName(exam.level)}`,
    `**Grade:** ${result.grade.toFixed(1)} / 5,0 (${result.pct}%)`,
    ...EXAM_SECTIONS.map((s) => {
      const v = result.sections[s.id];
      return `- ${s.label}: ${v === null || v === undefined ? 'pending grading' : `${v}%`}`;
    }),
    ...(result.bands ? ['', ...Object.entries(result.bands).map(([k, v]) => `- ${k}: ${v}/5`)] : []),
  ].join('\n');
  const report = { exam: exam.id, level: exam.level, pct: result.pct, grade: result.grade, sections: result.sections, bands: result.bands };
  const tasks = exam.writing.tasks;
  for (const [k, t] of tasks.entries()) {
    await saveWork({
      module: 'writing',
      task: k === 0 ? `exam:${exam.id}` : `exam:${exam.id}:writing-${k + 1}`,
      prompt: `${exam.title} — Writing${tasks.length > 1 ? ` ${k + 1}` : ''}: ${t.prompt}`,
      content: draft.writing[k]?.trim() || '(The student did not write the writing.)',
      report: { ...report, feedback: [k === 0 ? sheet : '', writing[k] ? `### Writing${tasks.length > 1 ? ` ${k + 1}` : ''}\n${markMarkdown(writing[k]!)}` : ''].filter(Boolean).join('\n\n') },
    });
  }
  for (const [i, p] of exam.speaking.parts.entries()) {
    const text = speaking[i]?.transcript?.trim() || draft.spoken[i]?.trim();
    if (!text) continue;
    await saveWork({
      module: 'speaking',
      task: `exam:${exam.id}:speaking-${i + 1}`,
      prompt: `${exam.title} — Speaking ${i + 1}: ${p.title ? `${p.title}. ` : ''}${p.instructions}`,
      content: text,
      report: { ...report, feedback: speaking[i] ? markMarkdown(speaking[i]!) : undefined },
    });
  }
}
