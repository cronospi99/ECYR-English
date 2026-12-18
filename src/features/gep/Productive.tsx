/**
 * GEP Writing and Speaking practice with the AI examiner, marked against the
 * CEFR descriptors of the level being taken (3 of 5 = the level is reached).
 */
import { Page } from '@/components/ui/Page';
import { useProgress } from '@/store/progress';
import { gepBand, gepName, gepPath, gepRef, type GepTest, type GepTestNo, type GepWriting } from '@/content/gep';
import { SPEAKING_GEP, WRITING_GEP, type CriteriaMark } from '@/lib/examiner';
import { WritingTask, type WritingSpec } from '@/features/examkit/WritingTask';
import { SpeakingTask, type SpeakingSpec } from '@/features/examkit/SpeakingTask';
import { asCefr, recordAttempt } from '@/features/examkit/ui';
import { ink } from '@/lib/color';
import { speakingSteps, writingTaskText } from './convert';

export const SCALE_NOTE = 'Bandas de 0 a 5 por criterio frente a los descriptores del nivel elegido: 3 significa que alcanzas el nivel (70 de 100, la nota para aprobar). El puntaje es una estimación.';

/** Band 0–5 against the level's descriptors → 0–100, with 3 (level reached) = 70, the pass mark. */
export const gepScore = (m: CriteriaMark) => Math.round(m.band <= 3 ? (m.band / 3) * 70 : 70 + (m.band - 3) * 15);

export const gepHeadline = (m: CriteriaMark) => {
  const pct = gepScore(m);
  const band = gepBand(pct);
  return (
    <>
      {pct}/100{' '}
      <span className="text-[15px] font-semibold" style={{ color: ink(band.color) }}>
        · {band.label}
      </span>
    </>
  );
};

export function gepWritingSpec(test: GepTest, w: GepWriting, inExam = false, n: GepTestNo = 1): WritingSpec {
  return {
    exam: `GEP ${test.level} Writing`,
    eyebrow: `Writing · tarea ${w.task} · ${w.genre}`,
    title: w.title,
    prompt: w.prompt,
    points: w.points,
    minWords: w.minWords,
    maxWords: w.maxWords,
    seconds: inExam ? 0 : w.minutes * 60,
    tips: w.tips_es,
    useful: w.useful,
    model: w.model,
    criteria: WRITING_GEP,
    scale: { level: test.level },
    taskText: writingTaskText(w),
    workTask: gepRef(test.level, `writing-${w.task}`, n),
  };
}

export function gepSpeakingSpec(test: GepTest, n: GepTestNo = 1): SpeakingSpec {
  const steps = speakingSteps(test.speaking).map((s) => ({
    id: s.id,
    label: s.label,
    say: s.say,
    showText: s.showText,
    prep: s.prep,
    talk: s.talk,
    show: (
      <div className="space-y-2 text-[15.5px] leading-relaxed">
        <p className="font-semibold">{s.topic}</p>
        {s.bullets.length > 0 && (
          <ul className="list-disc pl-5">
            {s.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        )}
      </div>
    ),
  }));
  return {
    exam: `GEP ${test.level} Speaking`,
    title: `GEP ${test.level} · Speaking`,
    steps,
    tips: test.speaking.flatMap((p) => p.tips_es.slice(0, 2)),
    useful: test.speaking.flatMap((p) => p.useful.slice(0, 4)),
    model: test.speaking.map((p) => `Part ${p.part} · ${p.title}\n${p.model}`).join('\n\n'),
    criteria: SPEAKING_GEP,
    scale: { level: test.level },
    workTask: gepRef(test.level, 'speaking', n),
  };
}

export function GepWritingPart({ test, task, n = 1 }: { test: GepTest; task: 0 | 1; n?: GepTestNo }) {
  const w = test.writing[task]!;
  const l = test.level;
  const part = `writing-${task + 1}`;
  return (
    <Page eyebrow={`Simulador GEP ${l} · Examen ${n} · Writing`} title={`Tarea ${task + 1} · ${w.title}`} back={{ to: gepPath(l, n), label: gepName(l, n) }} wide>
      <WritingTask
        spec={gepWritingSpec(test, w, false, n)}
        color="var(--orange)"
        headline={gepHeadline}
        scaleNote={SCALE_NOTE}
        onSubmitted={(_, words) => useProgress.getState().award({ kind: 'exam', title: `${gepName(l, n)} · Writing ${task + 1}`, skill: 'writing', xp: words >= w.minWords ? 12 : 8, ref: gepRef(l, part, n) })}
        onMarked={(m) => {
          const pct = gepScore(m);
          recordAttempt({ entry: { exam: 'gep', kind: 'writing', skill: 'writing', title: `${gepName(l, n)} · Writing ${task + 1}`, pct, score: `${pct}/100`, cefr: pct >= 70 ? l : undefined }, xp: 0, skill: 'writing', ref: gepRef(l, part, n), level: asCefr(l) });
        }}
      />
    </Page>
  );
}

export function GepSpeaking({ test, n = 1 }: { test: GepTest; n?: GepTestNo }) {
  const l = test.level;
  return (
    <Page eyebrow={`Simulador GEP ${l} · Examen ${n} · Speaking`} title="Speaking · tres partes" subtitle={test.speaking.map((p) => `${p.part}. ${p.title}: ${p.instructions_es}`).join(' ')} back={{ to: gepPath(l, n), label: gepName(l, n) }} wide>
      <SpeakingTask
        spec={gepSpeakingSpec(test, n)}
        color="var(--pink)"
        headline={gepHeadline}
        scaleNote={SCALE_NOTE}
        onFinished={() => useProgress.getState().award({ kind: 'exam', title: `${gepName(l, n)} · Speaking`, skill: 'speaking', xp: 12, ref: gepRef(l, 'speaking', n) })}
        onMarked={(m) => {
          const pct = gepScore(m);
          recordAttempt({ entry: { exam: 'gep', kind: 'speaking', skill: 'speaking', title: `${gepName(l, n)} · Speaking`, pct, score: `${pct}/100`, cefr: pct >= 70 ? l : undefined }, xp: 0, skill: 'speaking', ref: gepRef(l, 'speaking', n), level: asCefr(l) });
        }}
      />
    </Page>
  );
}
