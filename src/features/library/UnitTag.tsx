import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { sentenceCase, unitLink, type PracticeUnit } from '@/content/practiceIndex';
import type { CefrLevel } from '@/content/types';
import { cn } from '@/lib/cn';

/** Where a text belongs in the course, with the names of the grammar it shows. */
export interface TextTag {
  level: CefrLevel;
  unit: number;
  unitTitle: string;
  /** Main point first: the unit's points, or the text's own grammar. */
  points: string[];
  /** Quotes from the text that show the main point. */
  ev: string[];
}

export function textTag(x: { level: CefrLevel; unit: number; grammar: number[]; own?: string }, u: PracticeUnit | undefined, ev: string[] = []): TextTag {
  return {
    level: x.level,
    unit: x.unit,
    unitTitle: sentenceCase(u?.title ?? ''),
    points: x.own ? [x.own] : x.grammar.map((i) => u?.grammar[i]).filter((g): g is string => !!g),
    ev,
  };
}

export const tagTitle = (t: TextTag) => `Unit ${t.unit} · ${t.points[0] ?? t.unitTitle}`;

/** The quote as it stands in the text (without the "…" of a cut one). */
export const bareQuote = (q: string) => q.replace(/^…\s*|\s*…$/g, '');

/** A quote that starts or stops inside a sentence is shown with "…". */
export const prettyQuote = (q: string) => `${/^[a-z]/.test(q) ? '…' : ''}${q}${/[.!?…'"”’)]$/.test(q) ? '' : '…'}`;

/** "Unit 12 · Past continuous vs simple past", linking to the unit, with the other points after it. */
export function UnitTagLine({ tag, onColor, className }: { tag: TextTag; onColor?: boolean; className?: string }) {
  return (
    <span className={cn('block text-[12.5px] leading-snug', className)}>
      <Link
        to={unitLink(tag.level, tag.unit)}
        title={`Open ${tag.level} unit ${tag.unit}: ${tag.unitTitle}`}
        className={cn(
          'relative z-10 inline rounded-[8px] px-1.5 py-0.5 font-semibold [box-decoration-break:clone] hover:underline',
          onColor ? 'bg-white/20 text-white' : 'text-ink-indigo bg-[color-mix(in_srgb,var(--indigo)_12%,transparent)]',
        )}
      >
        <GraduationCap size={13} className="mr-1 inline align-[-0.15em]" aria-hidden />
        {tagTitle(tag)}
      </Link>
      {tag.points.length > 1 && <span className={cn('mt-1 block', onColor ? 'opacity-90' : 'text-label-2')}>Also: {tag.points.slice(1).join(' · ')}</span>}
    </span>
  );
}

/** The worksheet block for a text's grammar (quotes only when asked: they can give a listening away). */
export function grammarSection(tag: TextTag, quotes: boolean) {
  return {
    kind: 'rules' as const,
    title: 'Grammar in this text',
    rules: [
      {
        h: `${tag.level} · ${tagTitle(tag)}`,
        ...(tag.points.length > 1 ? { body: `Also: ${tag.points.slice(1).join(' · ')}` } : {}),
        ...(quotes && tag.ev.length ? { examples: tag.ev.map(prettyQuote) } : {}),
      },
    ],
  };
}
