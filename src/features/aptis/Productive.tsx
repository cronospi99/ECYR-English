/**
 * APTIS Writing and Speaking: the task specs for the AI examiner, the 0–50
 * score, the pictures of the speaking parts, the short-answer form of Writing
 * Part 1 and the answer boxes used in the full test.
 */
import type { ReactNode } from 'react';
import { aptisBand, type AptisPicture, type AptisSpeakingSet, type AptisWritingSet } from '@/content/aptis';
import { SPEAKING_APTIS, WRITING_APTIS, type CriteriaMark } from '@/lib/examiner';
import type { WritingSpec } from '@/features/examkit/WritingTask';
import { WordMeter, countWords } from '@/features/examkit/WritingTask';
import type { SpeakStep, SpeakingSpec } from '@/features/examkit/SpeakingTask';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { ink, tint } from '@/lib/color';

export const W_COLOR = 'var(--orange)';
export const S_COLOR = 'var(--pink)';

export const SCALE_NOTE = 'Bandas de 0 a 5 por criterio frente al MCER; el puntaje de 0 a 50 sale de la banda general. Es una estimación de práctica, no un resultado oficial.';

/** Band 0–5 → 0–50 (APTIS reports each skill out of 50). */
export const aptisScore = (m: CriteriaMark) => Math.max(0, Math.min(50, Math.round((m.band / 5) * 50)));

export const aptisHeadline = (m: CriteriaMark) => {
  const s = aptisScore(m);
  const b = aptisBand(s);
  return (
    <>
      {s}/50{' '}
      <span className="text-[15px] font-semibold" style={{ color: ink(b.color) }}>
        · {b.cefr}
      </span>
    </>
  );
};

// ------------------------------------------------------------ writing --

export const W_LIMITS = {
  p1: { min: 1, max: 5 },
  p2: { min: 20, max: 30 },
  p3: { min: 30, max: 40 },
  informal: { min: 40, max: 50 },
  formal: { min: 120, max: 150 },
} as const;

export interface WritingAnswers {
  p1: string[];
  p2: string;
  p3: string[];
  informal: string;
  formal: string;
}

export const emptyWriting = (): WritingAnswers => ({ p1: ['', '', '', '', ''], p2: '', p3: ['', '', ''], informal: '', formal: '' });

/** The whole writing paper as plain text, for the examiner. */
export function writingTaskText(w: AptisWritingSet) {
  return [
    `APTIS Writing. Context: the candidate has joined ${w.club}.`,
    `Part 1 (word-level writing, 1–5 words each):\n${w.part1.questions.map((q, i) => `${i + 1}. ${q}`).join('\n')}`,
    `Part 2 (short text, 20–30 words, full sentences): ${w.part2.prompt}`,
    `Part 3 (social network, 30–40 words each):\n${w.part3.questions.map((q, i) => `${i + 1}. ${q.from}: ${q.text}`).join('\n')}`,
    `Part 4 (emails). Situation: ${w.part4.situation}\nInformal email to a friend (40–50 words): ${w.part4.informal.prompt}\nFormal email (120–150 words): ${w.part4.formal.prompt}`,
  ].join('\n\n');
}

export function writingAnswerText(a: WritingAnswers) {
  return [
    `Part 1:\n${a.p1.map((x, i) => `${i + 1}. ${x.trim() || '(no answer)'}`).join('\n')}`,
    `Part 2:\n${a.p2.trim() || '(no answer)'}`,
    `Part 3:\n${a.p3.map((x, i) => `${i + 1}. ${x.trim() || '(no answer)'}`).join('\n')}`,
    `Part 4, informal email:\n${a.informal.trim() || '(no answer)'}`,
    `Part 4, formal email:\n${a.formal.trim() || '(no answer)'}`,
  ].join('\n\n');
}

export const writingWords = (a: WritingAnswers) => a.p1.concat(a.p2, a.p3, a.informal, a.formal).reduce((n, t) => n + countWords(t), 0);

export const writingModel = (w: AptisWritingSet) =>
  [
    `Part 1\n${w.part1.questions.map((q, i) => `${q} → ${w.part1.models[i] ?? ''}`).join('\n')}`,
    `Part 2\n${w.part2.model}`,
    `Part 3\n${w.part3.questions.map((q, i) => `${q.from}: ${w.part3.models[i] ?? ''}`).join('\n\n')}`,
    `Part 4 · informal\n${w.part4.informal.model}`,
    `Part 4 · formal\n${w.part4.formal.model}`,
  ].join('\n\n');

const W_TIPS: Record<'2' | '3' | 'informal' | 'formal', string[]> = {
  '2': ['Escribe oraciones completas, con sujeto y verbo.', 'Responde exactamente lo que te preguntan; 20 a 30 palabras.', 'Une ideas con and, because, so o but.'],
  '3': ['Responde a cada persona en su propio párrafo.', 'Una idea, una razón y un ejemplo: así llegas a 30–40 palabras.', 'Tono amable e informal, como en un chat del club.'],
  informal: ['Saluda con Hi o Hey y el nombre de tu amigo.', 'Di cómo te sientes con el cambio y por qué.', 'Usa contracciones (I’m, it’s) y una despedida cercana.'],
  formal: ['Empieza con Dear Sir or Madam y termina con Yours faithfully, o Dear Mr/Ms… y Yours sincerely.', 'Organiza en párrafos: motivo, problema, sugerencia.', 'Sin contracciones; usa I would like to…, I believe…, I would be grateful if…'],
};

/** Practice spec for Part 2, 3 or one of the Part 4 emails. */
export function aptisWritingSpec(w: AptisWritingSet, part: '2' | '3' | 'informal' | 'formal', seconds = 0): WritingSpec {
  const base = { exam: 'APTIS Writing', criteria: WRITING_APTIS, scale: 'cefr' as const, useful: w.useful, tips: W_TIPS[part], seconds };
  const ctx = `You have joined ${w.club}.`;
  if (part === '2')
    return {
      ...base,
      eyebrow: 'Writing · Part 2 · 20–30 palabras',
      title: 'Short text writing',
      prompt: `${ctx}\n\n${w.part2.prompt}`,
      minWords: W_LIMITS.p2.min,
      maxWords: W_LIMITS.p2.max,
      model: w.part2.model,
      taskText: `APTIS Writing Part 2. ${ctx} ${w.part2.prompt} Write 20–30 words in full sentences.`,
      workTask: `aptis:writing-2:${w.id}`,
    };
  if (part === '3')
    return {
      ...base,
      eyebrow: 'Writing · Part 3 · 3 × 30–40 palabras',
      title: 'Social network answers',
      input: <ChatPosts posts={w.part3.questions} club={w.club} />,
      prompt: 'Answer each member’s question in a separate paragraph. Write 30–40 words for each answer.',
      minWords: W_LIMITS.p3.min * 3,
      maxWords: W_LIMITS.p3.max * 3,
      model: w.part3.questions.map((q, i) => `${q.from}: ${w.part3.models[i] ?? ''}`).join('\n\n'),
      taskText: `APTIS Writing Part 3. ${ctx} Answer three questions from other members, 30–40 words each:\n${w.part3.questions.map((q, i) => `${i + 1}. ${q.from}: ${q.text}`).join('\n')}`,
      workTask: `aptis:writing-3:${w.id}`,
    };
  const formal = part === 'formal';
  const e = formal ? w.part4.formal : w.part4.informal;
  const lim = formal ? W_LIMITS.formal : W_LIMITS.informal;
  return {
    ...base,
    eyebrow: `Writing · Part 4 · email ${formal ? 'formal' : 'informal'} · ${lim.min}–${lim.max} palabras`,
    title: formal ? 'Formal email' : 'Informal email',
    input: <Situation text={w.part4.situation} />,
    prompt: e.prompt,
    minWords: lim.min,
    maxWords: lim.max,
    model: e.model,
    taskText: `APTIS Writing Part 4 (${formal ? 'formal' : 'informal'} email, ${lim.min}–${lim.max} words). ${ctx} Situation: ${w.part4.situation} Task: ${e.prompt}`,
    workTask: `aptis:writing-4-${part}:${w.id}`,
  };
}

export function Situation({ text }: { text: string }) {
  return (
    <div className="rounded-[14px] px-4 py-3 text-[15.5px] leading-relaxed" style={{ background: tint(W_COLOR, 10) }}>
      <p className="mb-1 text-[11.5px] font-bold tracking-wide uppercase" style={{ color: ink(W_COLOR) }}>
        Email from the club
      </p>
      <p className="whitespace-pre-line">{text}</p>
    </div>
  );
}

export function ChatPosts({ posts, club }: { posts: { from: string; text: string }[]; club: string }) {
  return (
    <div className="space-y-2">
      <p className="text-label-2 text-[12.5px] font-semibold">{club} · chat</p>
      {posts.map((p, i) => (
        <div key={i} className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white" style={{ background: ['var(--blue)', 'var(--teal)', 'var(--purple)'][i % 3] }} aria-hidden>
            {p.from.slice(0, 1)}
          </span>
          <div className="bg-fill/70 min-w-0 rounded-[16px] rounded-tl-[6px] px-3.5 py-2">
            <p className="text-[12.5px] font-bold">{p.from}</p>
            <p className="text-[15px] leading-snug">{p.text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Writing Part 1: five questions, one to five words each. */
export function ShortAnswers({ w, values, onChange, checked }: { w: AptisWritingSet; values: string[]; onChange: (v: string[]) => void; checked?: boolean }) {
  return (
    <div className="space-y-2.5">
      {w.part1.questions.map((q, i) => {
        const n = countWords(values[i] ?? '');
        const over = n > W_LIMITS.p1.max;
        return (
          <div key={i} className="rounded-[14px] p-3 sm:p-3.5" style={{ background: tint(W_COLOR, 7) }}>
            <label className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
              <span className="flex min-w-0 flex-1 gap-2.5 text-[15.5px] leading-snug">
                <span className="mt-[1px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: W_COLOR }}>
                  {i + 1}
                </span>
                {q}
              </span>
              <span className="flex items-center gap-2 sm:w-[260px]">
                <input
                  value={values[i] ?? ''}
                  onChange={(e) => onChange(values.map((v, k) => (k === i ? e.target.value : v)))}
                  readOnly={checked}
                  maxLength={60}
                  autoComplete="off"
                  spellCheck={false}
                  className={cn('bg-card min-w-0 flex-1 rounded-[11px] px-3 py-2 text-[15.5px] outline-none focus:shadow-[inset_0_0_0_2px_var(--blue)]', over && 'shadow-[inset_0_0_0_1.5px_var(--orange)]')}
                  aria-label={`Respuesta ${i + 1}`}
                />
                <span className={cn('w-9 text-right text-[12.5px] tabular-nums', over ? 'text-ink-orange font-semibold' : 'text-label-3')}>{n}/5</span>
              </span>
            </label>
            {checked && (
              <p className="text-label-2 mt-2 pl-[30px] text-[14px]">
                Ejemplo: <span className="text-label font-semibold">{w.part1.models[i]}</span>
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Answer box of the full test: prompt, textarea and word meter. */
export function AnswerBox({ label, prompt, value, onChange, min, max, rows = 4, children }: { label: string; prompt?: ReactNode; value: string; onChange: (t: string) => void; min: number; max: number; rows?: number; children?: ReactNode }) {
  const words = countWords(value);
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-[12px] font-bold tracking-wide uppercase" style={{ color: ink(W_COLOR) }}>
        {label}
      </p>
      {children && <div className="mt-2">{children}</div>}
      {prompt && <div className="mt-2 text-[15.5px] leading-relaxed">{prompt}</div>}
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        spellCheck={false}
        className="bg-fill/60 mt-3 w-full resize-y rounded-[14px] p-3.5 text-[16px] leading-relaxed outline-none focus:shadow-[inset_0_0_0_2px_var(--blue)]"
        autoCorrect="off"
        placeholder="Start writing here…"
        aria-label={label}
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <WordMeter words={words} min={min} max={max} target={Math.round((min + max) / 2)} color={W_COLOR} />
        <span className="text-label-3 text-[12.5px]">
          {min}–{max} palabras
        </span>
      </div>
    </Card>
  );
}

// ------------------------------------------------------------ speaking --

export function Picture({ p, className }: { p: AptisPicture; className?: string }) {
  return (
    <figure className={cn('bg-fill relative overflow-hidden rounded-[16px] shadow-card', className)}>
      <img src={p.image} alt={p.alt} loading="lazy" decoding="async" className="aspect-[4/3] h-full w-full object-cover" />
    </figure>
  );
}

const Q = ({ n, children }: { n?: number; children: ReactNode }) => (
  <p className="flex gap-2 font-semibold">
    {n !== undefined && <span className="text-label-3 tabular-nums">{n}.</span>}
    <span>{children}</span>
  </p>
);

type SpeakPart = 1 | 2 | 3 | 4;

/** The steps of one speaking part (APTIS times: 30 s; 45 s; 45 s; 1 min + 2 min). */
export function speakingSteps(s: AptisSpeakingSet, part: SpeakPart): SpeakStep[] {
  if (part === 1)
    return s.part1.questions.map((q, i) => ({ id: `p1-${i}`, label: `Part 1 · Question ${i + 1} of 3`, say: q, showText: q, show: <Q>{q}</Q>, prep: 0, talk: 30 }));
  if (part === 2)
    return s.part2.questions.map((q, i) => ({
      id: `p2-${i}`,
      label: `Part 2 · Question ${i + 1} of 3`,
      say: q,
      showText: `[Picture: ${s.part2.alt}] ${q}`,
      show: (
        <div className="space-y-3">
          <Picture p={s.part2} className="max-w-[420px]" />
          <Q>{q}</Q>
        </div>
      ),
      prep: 0,
      talk: 45,
    }));
  if (part === 3)
    return s.part3.questions.map((q, i) => ({
      id: `p3-${i}`,
      label: `Part 3 · Question ${i + 1} of 3`,
      say: q,
      showText: `[Picture A: ${s.part3.pictures[0]?.alt ?? ''}] [Picture B: ${s.part3.pictures[1]?.alt ?? ''}] ${q}`,
      show: (
        <div className="space-y-3">
          <div className="grid max-w-[520px] grid-cols-2 gap-2">
            {s.part3.pictures.map((p, k) => (
              <div key={k} className="relative">
                <Picture p={p} />
                <span className="material absolute top-2 left-2 rounded-full px-2 py-0.5 text-[12px] font-bold">{k === 0 ? 'A' : 'B'}</span>
              </div>
            ))}
          </div>
          <Q>{q}</Q>
        </div>
      ),
      prep: 0,
      talk: 45,
    }));
  const qs = s.part4.questions;
  return [
    {
      id: 'p4',
      label: 'Part 4 · Discuss a topic',
      say: `Look at the picture and answer these three questions. ${qs.join(' ')} You have one minute to prepare and two minutes to talk.`,
      showText: `[Picture: ${s.part4.alt}] ${qs.join(' ')}`,
      show: (
        <div className="space-y-3">
          <Picture p={s.part4} className="max-w-[340px]" />
          <div className="space-y-1.5">
            {qs.map((q, i) => (
              <Q key={i} n={i + 1}>
                {q}
              </Q>
            ))}
          </div>
        </div>
      ),
      prep: 60,
      talk: 120,
    },
  ];
}

const S_TIPS: Record<SpeakPart, string[]> = {
  1: ['Responde con dos o tres oraciones: la respuesta, una razón y un detalle.', 'No memorices: suena natural y usa los 30 segundos.'],
  2: ['Describe de lo general a lo particular: In this picture I can see…, in the background…', 'En las preguntas de opinión da razones y un ejemplo propio.'],
  3: ['Compara, no describas por separado: both pictures show…, whereas…', 'Elige y justifica: I would prefer… because…'],
  4: ['Usa el minuto de preparación para anotar ideas de las tres preguntas.', 'Responde en orden: una experiencia, cómo te sentiste y una opinión general.', 'Habla los dos minutos completos.'],
};

const partModel = (s: AptisSpeakingSet, part: SpeakPart) =>
  part === 1 ? s.part1.questions.map((q, i) => `${q}\n${s.part1.models[i] ?? ''}`).join('\n\n') : part === 2 ? s.part2.model : part === 3 ? s.part3.model : s.part4.model;

/** A spec for one part (practice) or the whole test (parts = [1, 2, 3, 4]). */
export function aptisSpeakingSpec(s: AptisSpeakingSet, parts: SpeakPart[] = [1, 2, 3, 4]): SpeakingSpec {
  const one = parts.length === 1;
  return {
    exam: 'APTIS Speaking',
    title: one ? `APTIS · Speaking Part ${parts[0]}` : 'APTIS · Speaking',
    steps: parts.flatMap((p) => speakingSteps(s, p)),
    tips: parts.flatMap((p) => S_TIPS[p]).slice(0, one ? 4 : 6),
    useful: s.useful,
    model: parts.map((p) => `Part ${p}\n${partModel(s, p)}`).join('\n\n'),
    criteria: SPEAKING_APTIS,
    scale: 'cefr',
    workTask: `aptis:speaking${one ? `-${parts[0]}` : ''}:${s.id}`,
    stepsLabel: one ? (parts[0] === 4 ? '1 tarea' : '3 preguntas') : `${parts.length} partes · ${parts.reduce((n, p) => n + speakingSteps(s, p).length, 0)} respuestas grabadas`,
  };
}
