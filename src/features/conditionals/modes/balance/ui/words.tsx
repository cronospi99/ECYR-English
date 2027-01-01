/* English text whose hard words can be tapped, with the small glossary of this room. */
import { WORDS } from '../story';

const FORMS: Record<string, string> = { barrels: 'barrel', crates: 'crate', shelves: 'shelf', leans: 'lean' };
const finder = new RegExp(`\\b(${[...WORDS.map((w) => w.en), ...Object.keys(FORMS)].sort((a, b) => b.length - a.length).join('|')})\\b`, 'i');
const rootOf = (w: string) => FORMS[w.toLowerCase()] ?? w.toLowerCase();
export function Read({ text, onWord }: { text: string; onWord: (w: string) => void }) {
  return <span lang="en">{text.split(finder).map((part, i) => (i % 2 ? <span key={i} className="cnd-word" role="button" tabIndex={0} onClick={() => onWord(rootOf(part))} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onWord(rootOf(part)); } }}>{part}</span> : part))}</span>;
}
export function Meaning({ word }: { word: string | null }) { const w = WORDS.find((x) => x.en === word); return w ? <p className="cnd-gloss" role="status"><strong lang="en">{w.en}</strong>: <span lang="es">{w.es}</span></p> : null; }
