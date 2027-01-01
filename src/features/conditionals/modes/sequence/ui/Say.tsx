/* English lines with the words of the lock that can be tapped. */
import { GLOSSARY, HARD, rootOf } from './words';
import type { Line } from '../../../sentences';

export function Say({ line, help, onWord }: { line: Line; help?: boolean; onWord?: (w: string) => void }) {
  return (
    <>
      <span lang="en">
        {line.en.split(HARD).map((part, i) => (i % 2 && onWord ? (
          <span key={i} className="cnd-word" role="button" tabIndex={0} onClick={() => onWord(rootOf(part))}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onWord(rootOf(part)); } }}>{part}</span>
        ) : part))}
      </span>
      {help && <span className="cnd-sub" lang="es">{line.es}</span>}
    </>
  );
}
export function Meaning({ word, help }: { word: string | null; help: boolean }) {
  const g = word ? GLOSSARY[word] : undefined;
  if (!g) return null;
  return <p className="cnd-gloss" role="status"><strong lang="en">{word}</strong>: <span lang="en">{g.en}</span>{help && ` · ${g.es}`}</p>;
}
