/**
 * Objective task blocks shared by the exam simulators: questions on a text or a
 * recording, gap-fills (multiple choice or open), texts with missing sentences
 * or paragraphs, and matching. Every block is answered through one array of
 * answers (a number = option index, a string = typed answer), graded by
 * `gradeBlock`, and shows its key and Spanish explanations once `checked`.
 */
import { Fragment, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, XCircle } from 'lucide-react';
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
      gaps: { options?: string[]; answer?: number; answers?: string[]; explain_es: string }[];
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
  }
}

export const gradeBlock = (b: Block, answers: Answer[]) => Array.from({ length: pointsOf(b) }, (_, i) => isRight(b, i, answers[i])).filter(Boolean).length;
export const answeredIn = (answers: Answer[]) => answers.filter((a) => a !== undefined && a !== '').length;

// ------------------------------------------------------------------ view --

export function BlockView({ block, answers, onChange, checked, color, plays = 2, n0 = 1 }: { block: Block; answers: Answer[]; onChange: (i: number, a: Answer) => void; checked: boolean; color: string; plays?: number; n0?: number }) {
  const audio = 'audio' in block ? block.audio : undefined;
  return (
    <Card className="p-4 sm:p-6">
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
          <ListenPlayer key={block.id} lines={audio.lines} color={color} maxPlays={plays} />
          {checked && <Transcript lines={audio.lines} color={color} />}
        </div>
      )}
      {block.kind === 'mcq' && <McqBlock block={block} answers={answers} onChange={onChange} checked={checked} color={color} n0={n0} />}
      {block.kind === 'cloze' && <ClozeBlock block={block} answers={answers} onChange={onChange} checked={checked} color={color} n0={n0} />}
      {block.kind === 'gapped' && <GappedBlock block={block} answers={answers} onChange={onChange} checked={checked} color={color} n0={n0} />}
      {block.kind === 'match' && <MatchBlock block={block} answers={answers} onChange={onChange} checked={checked} color={color} n0={n0} />}
    </Card>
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

const NOTICE_ICON: Record<string, string> = { notice: '📌', label: '🏷️', message: '💬', email: '✉️', sign: '🪧', note: '📝' };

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
                <input
                  value={typeof a === 'string' ? a : ''}
                  readOnly={checked}
                  onChange={(e) => onChange(i, e.target.value)}
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label={`Hueco ${n0 + i}`}
                  className="bg-card h-9 w-[132px] rounded-[10px] px-2.5 text-[15px] font-semibold outline-none"
                  style={{ boxShadow: `inset 0 0 0 1.5px ${ring}` }}
                />
              )}
              <GapMark right={right} checked={checked} />
            </span>
          );
        })}
      </div>
      {checked && <Explanations color={color} items={block.gaps.map((g, i) => ({ n: n0 + i, right: isRight(block, i, answers[i]), key: g.options ? `${LETTERS[g.answer ?? 0]}. ${g.options[g.answer ?? 0]}` : (g.answers ?? [])[0] ?? '', why: g.explain_es }))} />}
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
