import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref, type RefObject } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Bold, Heading1, Highlighter, Italic, List, ListOrdered, RemoveFormatting, Strikethrough, Underline } from 'lucide-react';
import { cn } from '@/lib/cn';
import { ALIGNS, HIGHLIGHTS, TEXT_COLORS, TEXT_SWATCH, segments, segStyle, stripHighlights, type HighlightColor, type Segment } from '@/lib/highlights';
import type { FormatState, RichEditorHandle } from '@/features/notes/RichNoteEditor';

/**
 * Formatted text on board cards. A card's text uses the same invisible marks
 * as "Mis notas" (src/lib/highlights.ts): bold, italics, underline,
 * strikethrough, highlighter, text colour, title size, alignment and lists.
 * Old cards are plain text and render exactly as before; the database and
 * the RPCs see an ordinary string (the marks count toward the 280 limit).
 */

/** The card's words without formatting (exports, aria labels, previews). */
export const cardPlain = (text: string) => stripHighlights(text);

/** Text colours on the pastel paper: the paper stays light in dark mode, so the fixed dark inks. */
const PAPER_FG = TEXT_COLORS.map((c) => c.hex || null);

function paperStyle(g: Segment): CSSProperties {
  const st = segStyle({ ...g, font: 0 });
  if (g.fg) st.color = PAPER_FG[g.fg] ?? undefined;
  return st;
}

interface Line {
  align: number;
  parts: Segment[];
}

/** Segments split into lines; a line's alignment is that of the character starting it. */
function toLines(text: string): Line[] {
  const segs = segments(text);
  const lines: Line[] = [{ align: segs[0]?.align ?? 0, parts: [] }];
  for (const g of segs) {
    const bits = g.text.split('\n');
    bits.forEach((bit, i) => {
      if (i > 0) lines.push({ align: g.align, parts: [] });
      if (bit) lines[lines.length - 1]!.parts.push({ ...g, text: bit });
    });
  }
  return lines;
}

const hasMarks = (text: string) => stripHighlights(text).length !== text.length;

/** Renders a card's text (formatted when it has marks). */
export function CardText({ text, className, ref }: { text: string; className?: string; ref?: Ref<HTMLDivElement> }) {
  if (!hasMarks(text)) {
    return (
      <div ref={ref} className={className}>
        {text}
      </div>
    );
  }
  return (
    <div ref={ref} className={className}>
      {toLines(text).map((l, i) => (
        <div key={i} style={l.align ? { textAlign: ALIGNS[l.align] } : undefined}>
          {l.parts.length ? l.parts.map((g, j) => (
            <span key={j} style={paperStyle(g)}>
              {g.text}
            </span>
          )) : '​'}
        </div>
      ))}
    </div>
  );
}

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
const cssOf = (st: CSSProperties) =>
  Object.entries(st)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}:${typeof v === 'number' && k !== 'fontWeight' ? `${v}px` : v}`)
    .join(';');

/** Escaped HTML of a card's text, with its formatting (print / PDF export). */
export function cardHtml(text: string): string {
  if (!hasMarks(text)) return esc(text);
  return toLines(text)
    .map((l) => {
      const inner = l.parts.map((g) => {
        const st = cssOf(paperStyle(g));
        return st ? `<span style="${esc(st)}">${esc(g.text)}</span>` : esc(g.text);
      });
      return `<span style="display:block${l.align ? `;text-align:${ALIGNS[l.align]}` : ''}">${inner.join('') || '&#8203;'}</span>`;
    })
    .join('');
}

// ------------------------------------------------------------- toolbar ----

const PENS: HighlightColor[] = ['yellow', 'green', 'blue', 'pink', 'orange'];
/** Text colours offered on cards (indexes in TEXT_COLORS). */
const INKS = [0, 1, 4, 3, 5, 6];

function Tool({ label, pressed, onClick, children, className }: { label: string; pressed?: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        'inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-[10px] px-1.5 transition-colors',
        pressed ? 'bg-label text-bg' : 'text-label hover:bg-fill',
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * The compact formatting bar above the card being written. Buttons keep the
 * editor's selection (mousedown is cancelled), like the notes toolbar.
 */
export function CardFormatBar({ editor, fmt }: { editor: RefObject<RichEditorHandle | null>; fmt: FormatState }) {
  const [menu, setMenu] = useState<'hl' | 'fg' | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [pen, setPen] = useState<HighlightColor>('yellow');
  const bar = useRef<HTMLDivElement>(null);
  const ed = () => editor.current;
  useEffect(() => {
    if (fmt.range) setHint(null);
  }, [fmt.range]);
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      if (!bar.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [menu]);

  const paint = (c: HighlightColor | null) => {
    setMenu(null);
    if (c) setPen(c);
    if (!ed()?.highlight(c)) {
      setHint('Select the words you want to highlight first.');
      ed()?.focus();
    }
  };
  const clear = () => {
    if (!ed()?.clearFormat()) {
      setHint('Select the words to remove their formatting.');
      ed()?.focus();
    }
  };
  const sep = <span className="bg-separator mx-0.5 h-5 w-px shrink-0" aria-hidden />;
  const penBg = HIGHLIGHTS.find((h) => h.id === pen)!.bg;
  const fgCss = fmt.fg ? TEXT_SWATCH[fmt.fg] : 'var(--label)';

  return (
    <div ref={bar} role="toolbar" aria-label="Text formatting" className="bg-card shadow-card relative mx-auto w-full max-w-[440px] rounded-[14px] p-1">
      <div className="flex flex-wrap items-center gap-0.5">
        <Tool label="Bold (Ctrl+B)" pressed={fmt.bold} onClick={() => ed()?.toggle('bold')}>
          <Bold size={17} strokeWidth={2.8} />
        </Tool>
        <Tool label="Italic (Ctrl+I)" pressed={fmt.italic} onClick={() => ed()?.toggle('italic')}>
          <Italic size={17} strokeWidth={2.4} />
        </Tool>
        <Tool label="Underline (Ctrl+U)" pressed={fmt.underline} onClick={() => ed()?.toggle('underline')}>
          <Underline size={17} strokeWidth={2.4} />
        </Tool>
        <Tool label="Strikethrough" pressed={fmt.strike} onClick={() => ed()?.toggle('strike')}>
          <Strikethrough size={17} strokeWidth={2.4} />
        </Tool>
        {sep}
        <Tool label="Highlighter" pressed={menu === 'hl'} onClick={() => setMenu(menu === 'hl' ? null : 'hl')}>
          <span className="flex flex-col items-center leading-none" aria-hidden>
            <Highlighter size={15} />
            <span className="mt-[2px] h-[3px] w-4 rounded-full" style={{ background: penBg }} />
          </span>
        </Tool>
        <Tool label="Text colour" pressed={menu === 'fg'} onClick={() => setMenu(menu === 'fg' ? null : 'fg')}>
          <span className="flex flex-col items-center leading-none" aria-hidden>
            <span className="text-[16px] font-bold">A</span>
            <span className="mt-[2px] h-[3px] w-4 rounded-full" style={{ background: fgCss }} />
          </span>
        </Tool>
        <Tool label="Title" pressed={fmt.block === 'title'} onClick={() => ed()?.setBlock(fmt.block === 'title' ? 'normal' : 'title')}>
          <Heading1 size={18} />
        </Tool>
        {sep}
        <Tool label="Bullets" pressed={fmt.list === 'bullet'} onClick={() => ed()?.toggleList('bullet')}>
          <List size={18} />
        </Tool>
        <Tool label="Numbered list" pressed={fmt.list === 'num'} onClick={() => ed()?.toggleList('num')}>
          <ListOrdered size={18} />
        </Tool>
        {sep}
        {[
          { i: 0, Icon: AlignLeft, label: 'Align left' },
          { i: 1, Icon: AlignCenter, label: 'Centre' },
          { i: 2, Icon: AlignRight, label: 'Align right' },
        ].map(({ i, Icon, label }) => (
          <Tool key={i} label={label} pressed={fmt.align === i} onClick={() => ed()?.setAlign(i)}>
            <Icon size={17} />
          </Tool>
        ))}
        <Tool label="Clear formatting" onClick={clear}>
          <RemoveFormatting size={17} />
        </Tool>
      </div>
      {menu === 'hl' && (
        <div className="flex flex-wrap items-center gap-1.5 px-1.5 pt-1.5 pb-1" role="group" aria-label="Highlighter colours">
          {PENS.map((id) => {
            const h = HIGHLIGHTS.find((x) => x.id === id)!;
            return (
              <button
                key={id}
                type="button"
                aria-label={h.label}
                title={h.label}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => paint(id)}
                className={cn('h-8 w-8 rounded-full ring-offset-2 ring-offset-[var(--card)] transition-transform active:scale-90', pen === id && 'ring-2 ring-[var(--label)]')}
                style={{ background: h.bg }}
              />
            );
          })}
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => paint(null)} className="text-label-2 hover:bg-fill h-8 rounded-full px-3 text-[13px] font-semibold">
            No highlight
          </button>
        </div>
      )}
      {menu === 'fg' && (
        <div className="flex flex-wrap items-center gap-1.5 px-1.5 pt-1.5 pb-1" role="group" aria-label="Text colours">
          {INKS.map((i) => (
            <button
              key={i}
              type="button"
              aria-label={TEXT_COLORS[i]!.label}
              title={TEXT_COLORS[i]!.label}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setMenu(null);
                ed()?.setColor(i);
              }}
              className={cn('flex h-8 w-8 items-center justify-center rounded-full ring-offset-2 ring-offset-[var(--card)] transition-transform active:scale-90', fmt.fg === i && 'ring-2 ring-[var(--label)]')}
              style={{ background: i ? TEXT_SWATCH[i] : 'var(--fill-2, #e5e5ea)' }}
            >
              {!i && <span className="text-label text-[13px] font-bold">A</span>}
            </button>
          ))}
        </div>
      )}
      {hint && (
        <p className="text-label-2 px-2 pt-1 pb-0.5 text-[12px]" role="status">
          {hint}
        </p>
      )}
    </div>
  );
}
