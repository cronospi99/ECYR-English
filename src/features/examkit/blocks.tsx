/**
 * Objective task blocks shared by the exam simulators: questions on a text or a
 * recording, gap-fills (multiple choice or open), texts with missing sentences
 * or paragraphs, and matching. Every block is answered through one array of
 * answers (a number = option index, a string = typed answer), graded by
 * `gradeBlock`, and shows its key and Spanish explanations once `checked`.
 */
import { Fragment, type ReactNode } from 'react';
import { Reorder, motion, useDragControls, type DragControls } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { ArrowDown, ArrowUp, CheckCircle2, GripVertical, XCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { ListenPlayer, Mcq } from '@/features/toefl/parts';
import type { ListeningLine } from '@/content/toefl/types';
import { cn } from '@/lib/cn';
import { deep, ink, tint } from '@/lib/color';

export interface Q {
  q: string;
  options: string[];
  answer: number;
  explain_es: string;
}

export interface Audio {
  context?: string;
  lines: ListeningLine[];
}

export type Block =
  | {
      kind: 'mcq';
      id: string;
      level?: string;
      title?: string;
      /** Notice, label, message… shown as a card. */
      notice?: { kind: string; text: string };
      passage?: { title?: string; genre?: string; paragraphs: string[] };
      audio?: Audio;
      questions: Q[];
    }
  | {
      kind: 'cloze';
      id: string;
      level?: string;
      title?: string;
      /** Gaps {1}…{n}; "\n" breaks a line. */
      text: string;
      audio?: Audio;
      /** prefix: letters shown before a typed gap ("Complete the Words": "accord" + ___). */
      gaps: { options?: string[]; answer?: number; answers?: string[]; prefix?: string; explain_es: string }[];
    }
  | {
      kind: 'gapped';
      id: string;
      level?: string;
      title: string;
      mode: 'sentence' | 'paragraph';
      paragraphs: string[];
      options: string[];
      answers: number[];
      explain_es: string[];
    }
  | {
      kind: 'match';
      id: string;
      level?: string;
      title?: string;
      instructions: string;
      sources?: { label: string; title?: string; text: string }[];
      audio?: Audio;
      rows: { label: string; group?: string; options: string[]; answer: number; explain_es: string }[];
    }
  | {
      /** Put sentences in order (APTIS Reading Part 2): the first stays, the rest are reordered. */
      kind: 'order';
      id: string;
      level?: string;
      title?: string;
      first: string;
      /** The other sentences as shown at the start (jumbled). */
      options: string[];
      /** For each position after the first, the index in options of the sentence that goes there. */
      answers: number[];
      explain_es: string;
    }
  | {
      /** Build a sentence from word blocks (TOEFL Writing): one point; the answer is the placed bank indices, "2,0,1". */
      kind: 'build';
      id: string;
      level?: string;
      title?: string;
      /** What the other person says. */
      prompt: string;
      /** Fixed words before the blanks. */
      start?: string;
      /** The blocks as shown (may include one that does not belong). */
      bank: string[];
      /** The blocks in the right order. */
      answer: string[];
      /** Closing punctuation. */
      end: string;
      explain_es: string;
    };

export type Answer = number | string | undefined;

export const LETTERS = 'ABCDEFGHIJ'.split('');

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9' ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function pointsOf(b: Block): number {
  switch (b.kind) {
    case 'mcq':
      return b.questions.length;
    case 'cloze':
      return b.gaps.length;
    case 'gapped':
      return b.answers.length;
    case 'match':
      return b.rows.length;
    case 'order':
      return b.answers.length;
    case 'build':
      return 1;
  }
}

/** Is the answer to point i right? */
export function isRight(b: Block, i: number, a: Answer): boolean {
  if (a === undefined || a === '') return false;
  switch (b.kind) {
    case 'mcq':
      return a === b.questions[i]?.answer;
    case 'cloze': {
      const g = b.gaps[i];
      if (!g) return false;
      if (g.options) return a === g.answer;
      return typeof a === 'string' && (g.answers ?? []).some((x) => norm(x) === norm(a));
    }
    case 'gapped':
      return a === b.answers[i];
    case 'match':
      return a === b.rows[i]?.answer;
    case 'order':
      return a === b.answers[i];
    case 'build':
      return i === 0 && typeof a === 'string' && placedOf(a).map((k) => b.bank[k]).join(' ') === b.answer.join(' ');
  }
}

/** The bank indices placed in a build block's answer ("2,0,1" → [2, 0, 1]). */
export const placedOf = (a: Answer): number[] => (typeof a === 'string' && a ? a.split(',').map(Number).filter((n) => Number.isInteger(n) && n >= 0) : []);

export const gradeBlock = (b: Block, answers: Answer[]) => Array.from({ length: pointsOf(b) }, (_, i) => isRight(b, i, answers[i])).filter(Boolean).length;
export const answeredIn = (answers: Answer[]) => answers.filter((a) => a !== undefined && a !== '').length;

// ------------------------------------------------------------------ view --

export function BlockView({ block, answers, onChange, checked, color, plays = 2, n0 = 1, playsNote, bare }: { block: Block; answers: Answer[]; onChange: (i: number, a: Answer) => void; checked: boolean; color: string; plays?: number; n0?: number; /** Shown when the plays are used up. */ playsNote?: string; /** No card around it (the exam runner draws its own). */ bare?: boolean }) {
  const audio = 'audio' in block ? block.audio : undefined;
  const Wrap = bare ? 'div' : Card;
  return (
    <Wrap className={bare ? undefined : 'p-4 sm:p-6'}>
      {(block.title || block.level) && (
        <div className="mb-3 flex items-center gap-2">
          {block.title && <h3 className="min-w-0 flex-1 text-[17.5px] leading-snug font-bold">{block.title}</h3>}
          {block.level && (
            <span className="rounded-full px-2.5 py-0.5 text-[12px] font-bold" style={{ background: tint(color, 14), color: ink(color) }}>
              {block.level}
            </span>
          )}
        </div>
      )}
      {audio && (
        <div className="mb-4 space-y-2.5">
          {audio.context && <p className="text-label-2 text-[15px] leading-relaxed italic">{audio.context}</p>}
          <ListenPlayer key={block.id} lines={audio.lines} color={color} maxPlays={plays} exhausted={playsNote} />
          {checked && <Transcript lines={audio.lines} color={color} />}
        </div>
      )}
      {block.kind === 'mcq' && <McqBlock block={block} answers={answers} onChange={onChange} checked={checked} color={color} n0={n0} />}
      {block.kind === 'cloze' && <ClozeBlock block={block} answers={answers} onChange={onChange} checked={checked} color={color} n0={n0} />}
      {block.kind === 'gapped' && <GappedBlock block={block} answers={answers} onChange={onChange} checked={checked} color={color} n0={n0} />}
      {block.kind === 'match' && <MatchBlock block={block} answers={answers} onChange={onChange} checked={checked} color={color} n0={n0} />}
      {block.kind === 'order' && <OrderBlock block={block} answers={answers} onChange={onChange} checked={checked} color={color} n0={n0} />}
      {block.kind === 'build' && <BuildBlock block={block} answers={answers} onChange={onChange} checked={checked} color={color} n0={n0} />}
    </Wrap>
  );
}

function Transcript({ lines, color }: { lines: ListeningLine[]; color: string }) {
  return (
    <details className="rounded-[14px] px-4 py-2.5" style={{ background: tint(color, 7) }}>
      <summary className="cursor-pointer text-[14px] font-semibold" style={{ color: ink(color) }}>
        Ver la transcripción
      </summary>
      <div className="mt-2 space-y-1.5 text-[14.5px] leading-relaxed">
        {lines.map((l, i) => (
          <p key={i}>
            {l.speaker && <b className="text-label-2">{l.speaker}: </b>}
            {l.text}
          </p>
        ))}
      </div>
    </details>
  );
}

type Props<K extends Block['kind']> = { block: Extract<Block, { kind: K }>; answers: Answer[]; onChange: (i: number, a: Answer) => void; checked: boolean; color: string; n0: number };

function McqBlock({ block, answers, onChange, checked, color, n0 }: Props<'mcq'>) {
  const { notice, passage } = block;
  const body = (
    <div className="space-y-5">
      {block.questions.map((q, i) => (
        <Mcq key={i} q={q} n={n0 + i} value={answers[i] as number | undefined} onChange={(v) => onChange(i, v)} checked={checked} color={color} />
      ))}
    </div>
  );
  if (!notice && !passage) return body;
  return (
    <div className={cn('grid gap-5', passage && passage.paragraphs.join(' ').length > 600 && 'lg:grid-cols-[1.1fr_1fr] lg:items-start')}>
      {notice && <NoticeCard kind={notice.kind} text={notice.text} color={color} />}
      {passage && (
        <article className={cn('rounded-[16px] p-4 sm:p-5', passage.paragraphs.join(' ').length > 600 && 'lg:sticky lg:top-20 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto')} style={{ background: tint(color, 6), boxShadow: 'inset 0 0 0 0.5px var(--separator)' }}>
          {passage.genre && <p className="text-[11.5px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>{passage.genre}</p>}
          {passage.title && <h4 className="font-display mb-2 text-[18px] leading-snug font-bold">{passage.title}</h4>}
          <div className="space-y-3 text-[16px] leading-[1.7]">
            {passage.paragraphs.map((p, i) => (
              <p key={i} className="whitespace-pre-line">
                {p}
              </p>
            ))}
          </div>
        </article>
      )}
      {body}
    </div>
  );
}

const NOTICE_ICON: Record<string, string> = { notice: '📌', label: '🏷️', message: '💬', email: '✉️', sign: '🪧', note: '📝', ad: '📣', schedule: '🗓️', menu: '🍽️', web: '🌐', form: '🧾' };

export function NoticeCard({ kind, text, color }: { kind: string; text: string; color: string }) {
  const email = kind === 'email' || kind === 'message';
  return (
    <div
      className={cn('relative mx-auto w-full max-w-[520px] rounded-[16px] p-4 text-[15.5px] leading-relaxed whitespace-pre-line sm:p-5', kind === 'sign' && 'text-center font-semibold', kind === 'note' && 'rotate-[-0.6deg]')}
      style={{
        background: kind === 'note' ? 'color-mix(in srgb, var(--yellow) 22%, var(--card))' : kind === 'sign' ? tint(color, 12) : 'var(--card)',
        boxShadow: email ? 'inset 0 0 0 1px var(--separator), 0 10px 24px -18px rgb(0 0 0 / 0.5)' : kind === 'sign' ? `inset 0 0 0 2px ${color}` : '0 10px 26px -16px rgb(0 0 0 / 0.45), inset 0 0 0 0.5px var(--separator)',
      }}
    >
      <span className="absolute -top-3 left-4 rounded-full px-2 py-0.5 text-[11.5px] font-bold tracking-wide uppercase" style={{ background: deep(color, 70), color: '#fff' }}>
        {NOTICE_ICON[kind] ?? '📄'} {kind}
      </span>
      {text}
    </div>
  );
}

/** Splits "…{1}…{2}…" into text and gap numbers. */
function splitGaps(text: string): (string | number)[] {
  return text.split(/\{(\d+)\}/).map((s, i) => (i % 2 ? Number(s) : s));
}

function GapMark({ right, checked }: { right: boolean; checked: boolean }) {
  if (!checked) return null;
  return right ? <CheckCircle2 size={15} className="text-ink-green inline align-[-2px]" /> : <XCircle size={15} className="text-ink-red inline align-[-2px]" />;
}

function ClozeBlock({ block, answers, onChange, checked, color, n0 }: Props<'cloze'>) {
  const pieces = splitGaps(block.text);
  return (
    <>
      <div className="rounded-[16px] p-4 text-[16.5px] leading-[2.2] sm:p-5" style={{ background: tint(color, 5), boxShadow: 'inset 0 0 0 0.5px var(--separator)' }}>
        {pieces.map((p, k) => {
          if (typeof p === 'string')
            return (
              <Fragment key={k}>
                {p.split('\n').map((line, j) => (
                  <Fragment key={j}>
                    {j > 0 && <br />}
                    {line}
                  </Fragment>
                ))}
              </Fragment>
            );
          const i = p - 1;
          const g = block.gaps[i];
          if (!g) return <b key={k}>({p})</b>;
          const a = answers[i];
          const right = isRight(block, i, a);
          const ring = checked ? (right ? 'var(--green)' : 'var(--red)') : a !== undefined && a !== '' ? color : 'var(--separator)';
          return (
            <span key={k} className="mx-0.5 inline-flex items-center gap-1 align-baseline whitespace-nowrap">
              <span className="text-[11px] font-bold tabular-nums" style={{ color: ink(color) }}>
                {n0 + i}
              </span>
              {g.options ? (
                <select
                  value={typeof a === 'number' ? a : ''}
                  disabled={checked}
                  onChange={(e) => onChange(i, e.target.value === '' ? undefined : Number(e.target.value))}
                  aria-label={`Hueco ${n0 + i}`}
                  className="bg-card h-9 max-w-[220px] rounded-[10px] px-2 text-[15px] font-semibold outline-none"
                  style={{ boxShadow: `inset 0 0 0 1.5px ${ring}` }}
                >
                  <option value="">…</option>
                  {g.options.map((o, j) => (
                    <option key={j} value={j}>
                      {LETTERS[j]}. {o}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="inline-flex items-baseline">
                {g.prefix && <span className="font-semibold">{g.prefix}</span>}
                <input
                  value={typeof a === 'string' ? a : ''}
                  readOnly={checked}
                  onChange={(e) => onChange(i, e.target.value)}
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label={`Hueco ${n0 + i}`}
                  className={cn('bg-card h-9 rounded-[10px] px-2.5 text-[15px] font-semibold outline-none', g.prefix ? 'ml-0.5 w-[92px]' : 'w-[132px]')}
                  style={{ boxShadow: `inset 0 0 0 1.5px ${ring}` }}
                />
                </span>
              )}
              <GapMark right={right} checked={checked} />
            </span>
          );
        })}
      </div>
      {checked && <Explanations color={color} items={block.gaps.map((g, i) => ({ n: n0 + i, right: isRight(block, i, answers[i]), key: g.options ? `${LETTERS[g.answer ?? 0]}. ${g.options[g.answer ?? 0]}` : `${g.prefix ?? ''}${(g.answers ?? [])[0] ?? ''}`, why: g.explain_es }))} />}
    </>
  );
}

function GappedBlock({ block, answers, onChange, checked, color, n0 }: Props<'gapped'>) {
  const used = new Set(answers.filter((a): a is number => typeof a === 'number'));
  const select = (i: number) => {
    const a = answers[i];
    const right = isRight(block, i, a);
    const ring = checked ? (right ? 'var(--green)' : 'var(--red)') : typeof a === 'number' ? color : 'var(--separator)';
    return (
      <span className="my-1 flex items-center gap-2">
        <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full text-[12.5px] font-bold text-white" style={{ background: deep(color) }}>
          {n0 + i}
        </span>
        <select
          value={typeof a === 'number' ? a : ''}
          disabled={checked}
          onChange={(e) => onChange(i, e.target.value === '' ? undefined : Number(e.target.value))}
          aria-label={`Hueco ${n0 + i}`}
          className="bg-card h-10 w-full min-w-0 rounded-[10px] px-2.5 text-[14.5px] font-semibold outline-none"
          style={{ boxShadow: `inset 0 0 0 1.5px ${ring}` }}
        >
          <option value="">Elige {block.mode === 'sentence' ? 'la oración' : 'el párrafo'}…</option>
          {block.options.map((_, j) => (
            <option key={j} value={j}>
              {LETTERS[j]}
              {used.has(j) && a !== j ? ' (ya usada)' : ''}
            </option>
          ))}
        </select>
        <GapMark right={right} checked={checked} />
      </span>
    );
  };
  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr] lg:items-start">
      <article className="space-y-3 rounded-[16px] p-4 text-[16px] leading-[1.7] sm:p-5" style={{ background: tint(color, 5), boxShadow: 'inset 0 0 0 0.5px var(--separator)' }}>
        {block.paragraphs.map((p, k) => {
          const pieces = splitGaps(p);
          if (pieces.length === 3 && !pieces[0]!.toString().trim() && !pieces[2]!.toString().trim()) return <div key={k}>{select((pieces[1] as number) - 1)}</div>;
          return (
            <p key={k}>
              {pieces.map((x, j) =>
                typeof x === 'string' ? (
                  <Fragment key={j}>{x}</Fragment>
                ) : (
                  <span key={j} className="mx-1 inline-block min-w-[170px] align-middle">
                    {select(x - 1)}
                  </span>
                ),
              )}
            </p>
          );
        })}
      </article>
      <div className="space-y-2 lg:sticky lg:top-20">
        <p className="text-label-2 text-[13px] font-bold tracking-wide uppercase">{block.mode === 'sentence' ? 'Oraciones (sobran tres)' : 'Párrafos (sobra uno)'}</p>
        {block.options.map((o, j) => {
          const isKey = checked && block.answers.includes(j);
          return (
            <div key={j} className={cn('flex gap-2.5 rounded-[12px] p-3 text-[14.5px] leading-relaxed', used.has(j) && !checked && 'opacity-55')} style={{ background: isKey ? tint('var(--green)', 12) : 'var(--fill)' }}>
              <b style={{ color: ink(color) }}>{LETTERS[j]}</b>
              <span>{o}</span>
            </div>
          );
        })}
      </div>
      {checked && (
        <div className="lg:col-span-2">
          <Explanations color={color} items={block.answers.map((k, i) => ({ n: n0 + i, right: isRight(block, i, answers[i]), key: LETTERS[k]!, why: block.explain_es[i] ?? '' }))} />
        </div>
      )}
    </div>
  );
}

function MatchBlock({ block, answers, onChange, checked, color, n0 }: Props<'match'>) {
  let lastGroup: string | undefined;
  return (
    <div className="space-y-4">
      <p className="text-[15.5px] leading-relaxed font-semibold">{block.instructions}</p>
      {block.sources && (
        <div className="grid gap-3 sm:grid-cols-2">
          {block.sources.map((s) => (
            <article key={s.label} className="rounded-[16px] p-4 text-[15px] leading-relaxed" style={{ background: tint(color, 6), boxShadow: 'inset 0 0 0 0.5px var(--separator)' }}>
              <p className="mb-1 flex items-center gap-2 font-bold">
                <span className="flex h-6 w-6 items-center justify-center rounded-full text-[12px] text-white" style={{ background: deep(color) }}>
                  {s.label}
                </span>
                {s.title}
              </p>
              <p className="whitespace-pre-line">{s.text}</p>
            </article>
          ))}
        </div>
      )}
      <ol className="space-y-2.5">
        {block.rows.map((r, i) => {
          const a = answers[i];
          const right = isRight(block, i, a);
          const head = r.group && r.group !== lastGroup ? r.group : null;
          lastGroup = r.group;
          return (
            <li key={i}>
              {head && <p className="mt-3 mb-1.5 text-[14.5px] font-bold" style={{ color: ink(color) }}>{head}</p>}
              <div className="bg-fill/60 flex flex-wrap items-center gap-2.5 rounded-[14px] p-3">
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[12.5px] font-bold text-white" style={{ background: deep(color) }}>
                  {n0 + i}
                </span>
                <span className="min-w-[160px] flex-1 text-[15px] leading-snug">{r.label}</span>
                <select
                  value={typeof a === 'number' ? a : ''}
                  disabled={checked}
                  onChange={(e) => onChange(i, e.target.value === '' ? undefined : Number(e.target.value))}
                  aria-label={`Respuesta ${n0 + i}`}
                  className="bg-card h-10 max-w-full min-w-[150px] rounded-[10px] px-2.5 text-[14.5px] font-semibold outline-none sm:max-w-[320px]"
                  style={{ boxShadow: `inset 0 0 0 1.5px ${checked ? (right ? 'var(--green)' : 'var(--red)') : typeof a === 'number' ? color : 'var(--separator)'}` }}
                >
                  <option value="">Elige…</option>
                  {r.options.map((o, j) => (
                    <option key={j} value={j}>
                      {LETTERS[j]}. {o}
                    </option>
                  ))}
                </select>
                <GapMark right={right} checked={checked} />
              </div>
            </li>
          );
        })}
      </ol>
      {checked && <Explanations color={color} items={block.rows.map((r, i) => ({ n: n0 + i, right: isRight(block, i, answers[i]), key: `${LETTERS[r.answer]}. ${r.options[r.answer]}`, why: r.explain_es }))} />}
    </div>
  );
}

/** Current order of an order block: the learner's if complete, else as shown. */
export function orderOf(block: Extract<Block, { kind: 'order' }>, answers: Answer[]): number[] {
  const n = block.options.length;
  const a = answers.slice(0, n);
  const ok = a.length === n && a.every((x) => typeof x === 'number') && new Set(a).size === n;
  return ok ? (a as number[]) : block.options.map((_, i) => i);
}

function OrderBlock({ block, answers, onChange, checked, color, n0 }: Props<'order'>) {
  const reduce = useReducedMotion();
  const order = orderOf(block, answers);
  const set = (next: number[]) => next.forEach((v, i) => onChange(i, v));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x!);
    set(next);
  };
  const row = (i: number, k: number, right?: boolean, drag?: DragControls) => (
    <div className="flex min-h-[56px] items-center gap-2.5 rounded-[14px] p-2.5 pl-3" style={{ background: checked ? tint(right ? 'var(--green)' : 'var(--red)', 12) : 'var(--card)', boxShadow: checked ? `inset 0 0 0 1.5px ${right ? 'var(--green)' : 'var(--red)'}` : 'inset 0 0 0 0.5px var(--separator), 0 6px 16px -12px rgb(0 0 0 / 0.4)' }}>
      {!checked && (
        <span className="text-label-3 -my-2 -ml-1 flex shrink-0 cursor-grab touch-none items-center self-stretch px-1 active:cursor-grabbing" onPointerDown={(e) => drag?.start(e)} aria-hidden>
          <GripVertical size={18} />
        </span>
      )}
      <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full text-[12.5px] font-bold text-white" style={{ background: deep(color) }}>
        {n0 + k}
      </span>
      <span className="min-w-0 flex-1 text-[15.5px] leading-snug">{block.options[i]}</span>
      {checked ? (
        <GapMark right={!!right} checked />
      ) : (
        <span className="flex shrink-0 flex-col gap-1">
          <button type="button" className="bg-fill text-label-2 flex h-7 w-8 items-center justify-center rounded-[8px] disabled:opacity-30" disabled={k === 0} onClick={() => move(k, k - 1)} aria-label={`Subir la oración ${n0 + k}`}>
            <ArrowUp size={15} />
          </button>
          <button type="button" className="bg-fill text-label-2 flex h-7 w-8 items-center justify-center rounded-[8px] disabled:opacity-30" disabled={k === order.length - 1} onClick={() => move(k, k + 1)} aria-label={`Bajar la oración ${n0 + k}`}>
            <ArrowDown size={15} />
          </button>
        </span>
      )}
    </div>
  );
  return (
    <div className="space-y-2.5">
      <p className="text-label-2 text-[14.5px]">{checked ? 'Tu orden. Abajo está el orden correcto.' : 'La primera oración está fija. Arrastra las demás o usa las flechas para ordenarlas.'}</p>
      <div className="rounded-[14px] p-3 pl-3.5 text-[15.5px] leading-snug font-semibold" style={{ background: tint(color, 12), boxShadow: `inset 0 0 0 1.5px ${tint(color, 40)}` }}>
        <span className="mr-2 text-[12px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
          Inicio
        </span>
        {block.first}
      </div>
      {checked ? (
        <div className="space-y-2">{order.map((i, k) => <div key={i}>{row(i, k, isRight(block, k, answers[k]))}</div>)}</div>
      ) : (
        <Reorder.Group axis="y" values={order} onReorder={set} className="space-y-2">
          {order.map((i, k) => (
            <OrderItem key={i} value={i} reduce={!!reduce}>
              {(drag) => row(i, k, undefined, drag)}
            </OrderItem>
          ))}
        </Reorder.Group>
      )}
      {checked && (
        <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 rounded-[14px] p-3.5" style={{ background: tint('var(--green)', 9) }}>
          <p className="text-ink-green text-[13px] font-bold tracking-wide uppercase">Orden correcto</p>
          <ol className="mt-1.5 space-y-1 text-[14.5px] leading-snug">
            <li className="text-label-2">{block.first}</li>
            {block.answers.map((k, j) => (
              <li key={j}>
                <b className="tabular-nums">{n0 + j}.</b> {block.options[k]}
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[14px] leading-relaxed">{block.explain_es}</p>
        </motion.div>
      )}
    </div>
  );
}

function BuildBlock({ block, answers, onChange, checked, color }: Props<'build'>) {
  const reduce = useReducedMotion();
  const placed = placedOf(answers[0]);
  const full = placed.length >= block.answer.length;
  const right = isRight(block, 0, answers[0]);
  const set = (next: number[]) => onChange(0, next.length ? next.join(',') : undefined);
  const sentence = [block.start, block.answer.join(' ')].filter(Boolean).join(' ') + block.end;
  return (
    <div>
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[18px]" style={{ background: tint(color, 15) }} aria-hidden>
          🙂
        </span>
        <p className="bg-fill rounded-[18px] rounded-tl-[6px] px-4 py-2.5 text-[16px] leading-snug">{block.prompt}</p>
      </div>
      <div className="flex items-start justify-end gap-3">
        <div className="min-h-[64px] flex-1 rounded-[18px] rounded-tr-[6px] p-3 text-[16px]" style={{ background: tint(color, 10), boxShadow: checked ? `inset 0 0 0 1.5px ${right ? 'var(--green)' : 'var(--red)'}` : undefined }}>
          <div className="flex flex-wrap items-center gap-1.5">
            {block.start && <span className="px-1 font-medium">{block.start}</span>}
            {placed.map((k, n) => (
              <motion.button
                layout={!reduce}
                key={`p${k}`}
                type="button"
                disabled={checked}
                onClick={() => set(placed.filter((_, x) => x !== n))}
                className="bg-card rounded-[10px] px-2.5 py-1.5 font-medium shadow-[0_1px_2px_rgb(0_0_0/0.12),inset_0_0_0_0.5px_var(--separator)]"
                aria-label={`Quitar «${block.bank[k]}»`}
              >
                {block.bank[k]}
              </motion.button>
            ))}
            {Array.from({ length: Math.max(0, block.answer.length - placed.length) }).map((_, n) => (
              <span key={`e${n}`} className="h-8 w-12 rounded-[10px] border-2 border-dashed" style={{ borderColor: tint(color, 40) }} aria-hidden />
            ))}
            <span className="font-medium">{block.end}</span>
          </div>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[18px]" style={{ background: tint('var(--blue)', 15) }} aria-hidden>
          🧑‍🎓
        </span>
      </div>
      {!checked && (
        <>
          <div className="mt-5 flex flex-wrap gap-2" aria-label="Bloques disponibles">
            {block.bank.map((w, k) => {
              const used = placed.includes(k);
              return (
                <motion.button
                  layout={!reduce}
                  key={k}
                  type="button"
                  disabled={used || full}
                  onClick={() => set([...placed, k])}
                  className={cn('rounded-[12px] px-3.5 py-2 text-[15.5px] font-semibold transition-opacity', used ? 'pointer-events-none opacity-0' : 'bg-fill active:scale-95 disabled:opacity-40')}
                >
                  {w}
                </motion.button>
              );
            })}
          </div>
          <p className="text-label-2 mt-3 text-[13.5px]">Toca los bloques en orden; toca uno de la respuesta para quitarlo.{block.bank.length > block.answer.length ? ' Sobra un bloque.' : ''}</p>
        </>
      )}
      {checked && (
        <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-[14px] p-3.5 text-[14.5px] leading-relaxed" style={{ background: tint(right ? 'var(--green)' : 'var(--orange)', 11) }}>
          <p className="font-semibold">{right ? 'Correcto' : 'La respuesta es:'}</p>
          {!right && <p className="mt-0.5 text-[16px] font-semibold">{sentence}</p>}
          <p className="text-label-2 mt-1.5">{block.explain_es}</p>
        </motion.div>
      )}
    </div>
  );
}

function OrderItem({ value, reduce, children }: { value: number; reduce: boolean; children: (drag: DragControls) => ReactNode }) {
  const drag = useDragControls();
  return (
    <Reorder.Item value={value} dragListener={false} dragControls={drag} className="relative select-none" whileDrag={reduce ? undefined : { scale: 1.02, zIndex: 5 }}>
      {children(drag)}
    </Reorder.Item>
  );
}

function Explanations({ items }: { items: { n: number; right: boolean; key: string; why: string }[]; color: string }) {
  return (
    <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-2">
      {items.map((x) => (
        <li key={x.n} className="rounded-[12px] px-3.5 py-2.5 text-[14px] leading-relaxed" style={{ background: tint(x.right ? 'var(--green)' : 'var(--orange)', 10) }}>
          <b className={x.right ? 'text-ink-green' : 'text-ink-orange'}>
            {x.n}. {x.key}.{' '}
          </b>
          <span>{x.why}</span>
        </li>
      ))}
    </motion.ul>
  );
}

/** A labelled group of blocks with running question numbers. */
export function BlockList({ blocks, answers, setAnswer, checked, color, plays, header }: { blocks: Block[]; answers: Answer[][]; setAnswer: (b: number, i: number, a: Answer) => void; checked: boolean; color: string; plays?: number; header?: (b: Block, k: number) => ReactNode }) {
  let n = 1;
  return (
    <div className="space-y-4">
      {blocks.map((b, k) => {
        const n0 = n;
        n += pointsOf(b);
        return (
          <div key={b.id}>
            {header?.(b, k)}
            <BlockView block={b} answers={answers[k] ?? []} onChange={(i, a) => setAnswer(k, i, a)} checked={checked} color={color} plays={plays} n0={n0} />
          </div>
        );
      })}
    </div>
  );
}
