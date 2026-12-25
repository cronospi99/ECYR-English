/* The word on split-flap tiles, like the board of an airport: a dash for each hidden letter, and the
   letter flips in when it is revealed. The tiles take the biggest size that fits in the box. */
import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

const W = 0.86, GAP = 0.07, WORD = 0.52, ROW = 1.34; // tile, gap between tiles, gap between words, row height (em)
const isTile = (c: string) => c === '_' || /[\p{L}\p{N}]/u.test(c);
const wide = (c: string) => /[MW]/i.test(c);
const wordW = (w: string) => [...w].reduce((s, c) => s + (isTile(c) ? (wide(c) ? 1.04 : W) : 0.36) + GAP, -GAP);

/** Rows needed at a font size (Infinity when a word is wider than the box). */
function rows(words: number[], extra: number, em: number, w: number) {
  let n = 1, x = 0;
  for (const k of words) { const ww = k * em; if (ww > w) return Infinity; if (x && x + WORD * em + ww > w) { n++; x = ww; } else x += (x ? WORD * em : 0) + ww; }
  return x && x + extra * em > w ? Infinity : n; // the count never goes alone to a new row
}

export function FlapWord({ mask, max, height, count = true, className }: { mask: string; max: number; height: number; count?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!, set = () => setW(el.clientWidth);
    set();
    const ro = new ResizeObserver(set); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const words = mask.split(' '), ws = words.map(wordW), letters = [...mask].filter((c) => c !== ' ' && c !== '-' && c !== "'").length;
  let fs = Math.floor(max);
  while (fs > 11 && rows(ws, count ? 1.1 : 0, fs, w - 2) * ROW * fs > height + 0.18 * fs) fs--;
  let k = 0;
  return (
    <div ref={ref} className={cn('yd-word', className)} style={{ ['--fs' as string]: `${fs}px`, visibility: w ? undefined : 'hidden' }} role="text" aria-label={mask.replace(/_/g, '?')}>
      {words.map((word, wi) => (
        <span key={wi} className="w" aria-hidden>
          {[...word].map((ch, i) => { const n = k++; return isTile(ch) ? <i key={`${i}${ch}`} className={cn(ch === '_' ? 'no' : 'yes', wide(ch) && 'w2')} style={{ ['--i' as string]: count ? 0 : n }}>{ch === '_' ? '' : ch}</i> : <b key={i}>{ch}</b>; })}
        </span>
      ))}
      {count && <span className="n" aria-hidden>{letters}</span>}
    </div>
  );
}
