/* English sentences with tappable words, choice plates and the jam message. */
import type { ReactNode } from 'react';
import { t, tx } from '@/lib/gameLang';
import { feedback } from '../feedback';
import { GLOSSARY, type Line } from '../sentences';

export const rootOf = (w: string) => {
  const x = w.toLowerCase();
  if (x in GLOSSARY) return x;
  return x === 'drifted' ? 'drift' : x.replace(/s$/, '');
};

/** A sentence whose hard words can be tapped for a short meaning. */
export function En({ text, onWord }: { text: string; onWord: (w: string) => void }) {
  return (
    <span lang="en">
      {text.split(/\b(gates?|cranks?|rafts?|planks|banks?|current|drifts?|drifted|nets?|tides?)\b/i).map((part, i) =>
        i % 2 ? (
          <span key={i} className="cnd-word" role="button" tabIndex={0} onClick={() => onWord(rootOf(part))}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onWord(rootOf(part)); } }}>{part}</span>
        ) : part,
      )}
    </span>
  );
}

export function Gloss({ word, help }: { word: string; help: boolean }) {
  const g = GLOSSARY[word];
  if (!g) return null;
  return <p className="cnd-gloss" role="status"><strong lang="en">{word}</strong>: <span lang="en">{g.en}</span>{help && ` · ${g.es}`}</p>;
}

type PlateProps = {
  n: number; line: Line; help: boolean; onClick: () => void; tag?: string; className?: string;
  'data-kind'?: string; 'data-action'?: string;
  onMouseEnter?: () => void; onMouseLeave?: () => void; onFocus?: () => void; onBlur?: () => void;
};
/** One metal plate to slot into the machine; 1-4 on the keyboard. */
export function Plate({ n, line, help, onClick, tag, className = '', ...rest }: PlateProps) {
  return (
    <button type="button" className={`cnd-btn cnd-plate ${className}`} data-card
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); }}
      onClick={() => { feedback.emit('select'); onClick(); }} {...rest}>
      <b aria-hidden>{n}</b>
      <span>
        <span lang="en">{line.en}</span>
        {help && line.es && <span className="cnd-sub" lang="es">{line.es}</span>}
        {tag && <span className="cnd-known">{tag}</span>}
      </span>
    </button>
  );
}

export function Why({ why, title }: { why?: readonly [string, string]; title?: string }) {
  if (!why) return null;
  return <p className="cnd-why" role="alert"><strong>{title ?? t('The machine jams.', 'La máquina se atasca.')}</strong> {tx(why)}</p>;
}

export const Heading = ({ children }: { children: ReactNode }) => <h2 className="cnd-ask" tabIndex={-1}>{children}</h2>;
