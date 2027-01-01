/* English sentences with tappable words, choice plates and the jam message. */
import { createContext, useContext, type ReactNode } from 'react';
import { t, tx } from '@/lib/gameLang';
import { feedback } from '../feedback';
import { mapOf, type MapId } from '../maps';
import type { Line } from '../sentences';

/** The map whose words can be tapped. Around the whole game: <Words value={session.mapId}>. */
const Here = createContext<MapId>('river');
export const Words = Here.Provider;
/** The entry of the glossary for a word as written: "drifted" -> "drift". */
export const rootOf = (w: string, map: MapId = 'river') => mapOf(map).forms[w.toLowerCase()] ?? w.toLowerCase();

const finders: Partial<Record<MapId, RegExp>> = {};
// the longest first, so that "cables" is not found as "cable"
const finder = (map: MapId) => (finders[map] ??= new RegExp(`\\b(${[...Object.keys(mapOf(map).glossary), ...Object.keys(mapOf(map).forms)].sort((a, b) => b.length - a.length).join('|')})\\b`, 'i'));

/** A sentence whose hard words can be tapped for a short meaning. */
export function En({ text, onWord }: { text: string; onWord: (w: string) => void }) {
  const map = useContext(Here);
  return (
    <span lang="en">
      {text.split(finder(map)).map((part, i) =>
        i % 2 ? (
          <span key={i} className="cnd-word" role="button" tabIndex={0} onClick={() => onWord(rootOf(part, map))}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onWord(rootOf(part, map)); } }}>{part}</span>
        ) : part,
      )}
    </span>
  );
}

export function Gloss({ word, help }: { word: string; help: boolean }) {
  const g = mapOf(useContext(Here)).glossary[word];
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
