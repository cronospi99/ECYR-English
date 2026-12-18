import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { normalizePack } from '@/lib/eventBingo/packs';
import type { BItem } from '@/lib/eventBingo/types';
import { speak, stopSpeaking } from '@/lib/tts';
import { FONTS_ROYAL, useAppReady, useFonts } from '../ui';
import { Bunting, Crown, Portrait, shortName } from './Card';
import './bingo.css';
import './tree.css';

/* /bingo/royal-family-tree — the British royal family as a tree, with the bingo portraits, and the same tree
   inside the A1 "Family" vocabulary lesson (embedded). Queen Elizabeth II is the centre: every card says what that
   person is to her in English (son, granddaughter…). Names, dates, relations and sentences come from the Royal
   Family Bingo packs (all levels), so nothing is rewritten here. */

const raw = import.meta.glob('/src/content/event-bingo/british-family*.json', { eager: true, import: 'default' });
const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

interface Person { item: BItem; facts: { level: string; text: string }[] }

function collect(): Map<string, Person> {
  const packs = Object.entries(raw)
    .map(([k, v]) => normalizePack(k.replace(/^.*\//, '').replace(/\.json$/, ''), v))
    .filter((p): p is NonNullable<typeof p> => !!p)
    .sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));
  const out = new Map<string, Person>();
  for (const pk of packs) {
    for (const it of pk.items) {
      let p = out.get(it.id);
      if (!p) { p = { item: it, facts: [] }; out.set(it.id, p); }
      for (const t of [it.extra?.en, it.call.en]) {
        const s = (t ?? '').trim();
        if (s && !p.facts.some((f) => f.text === s)) p.facts.push({ level: pk.level, text: s });
      }
    }
  }
  // Andrew has a portrait but is in no pack: name, dates and relation only.
  if (!out.has('andrew')) out.set('andrew', { item: { id: 'andrew', name: { en: 'Andrew Mountbatten Windsor' }, years: '1960 – present', rel: 'Son', call: { en: '' } }, facts: [] });
  return out;
}

/* Layout: x is the centre of a card in columns, row is the generation. */
const U = 136, ROW = 292, CW = 116, CH = 208, PH = 124, PAD = 64, GUT = 40;
const POS: Record<string, [number, number]> = {
  'henry-viii': [0.6, 0], 'elizabeth-i': [0.6, 1],
  victoria: [4.7, 0], albert: [5.7, 0],
  'george-v': [4.7, 1], 'queen-mary': [5.7, 1],
  'edward-viii': [3.4, 2], 'wallis-simpson': [4.4, 2], 'george-vi': [6.9, 2], 'queen-mother': [7.9, 2],
  'elizabeth-ii': [5.75, 3], philip: [6.75, 3], margaret: [9.1, 3],
  diana: [1, 4], 'charles-iii': [2, 4], camilla: [3, 4], 'mark-phillips': [4.5, 4], anne: [5.5, 4], 'timothy-laurence': [6.5, 4],
  andrew: [8, 4], sarah: [9, 4], edward: [10.5, 4], sophie: [11.5, 4],
  william: [1, 5], catherine: [2, 5], harry: [3, 5], meghan: [4, 5], peter: [5.2, 5], zara: [6.2, 5],
  beatrice: [7.8, 5], eugenie: [8.8, 5], louise: [10.5, 5], james: [11.5, 5],
  'prince-george': [0.5, 6], 'princess-charlotte': [1.5, 6], 'prince-louis': [2.5, 6],
};
/** [a, b, divorced] */
const COUPLES: [string, string, boolean?][] = [
  ['victoria', 'albert'], ['george-v', 'queen-mary'], ['edward-viii', 'wallis-simpson'], ['george-vi', 'queen-mother'],
  ['elizabeth-ii', 'philip'], ['diana', 'charles-iii', true], ['charles-iii', 'camilla'], ['mark-phillips', 'anne', true], ['anne', 'timothy-laurence'],
  ['andrew', 'sarah', true], ['edward', 'sophie'], ['william', 'catherine'], ['harry', 'meghan'],
];
/** parents (one or a couple) → children */
const FAMILIES: [string[], string[]][] = [
  [['henry-viii'], ['elizabeth-i']],
  [['george-v', 'queen-mary'], ['edward-viii', 'george-vi']],
  [['george-vi', 'queen-mother'], ['elizabeth-ii', 'margaret']],
  [['elizabeth-ii', 'philip'], ['charles-iii', 'anne', 'andrew', 'edward']],
  [['diana', 'charles-iii'], ['william', 'harry']],
  [['mark-phillips', 'anne'], ['peter', 'zara']],
  [['andrew', 'sarah'], ['beatrice', 'eugenie']],
  [['edward', 'sophie'], ['louise', 'james']],
  [['william', 'catherine'], ['prince-george', 'princess-charlotte', 'prince-louis']],
];
/** Generations, named from the Queen's point of view. */
const GENS = ['Great-great-grandparents', 'Her grandparents', 'Her parents', 'The Queen', 'Her children', 'Her grandchildren', 'Great-grandchildren'];

const QUEEN = 'elizabeth-ii';
const DIVORCED = new Set(COUPLES.filter((c) => c[2]).flatMap((c) => [c[0], c[1]]).filter((id) => id !== 'charles-iii' && id !== 'anne' && id !== 'andrew'));
/** What this person is to the Queen, as a family word ("son", "granddaughter-in-law"…), from the bingo's relation. */
function kinWord(it: BItem): string {
  if (it.id === QUEEN) return 'the Queen';
  const r = (it.rel ?? '').trim().toLowerCase();
  return r === 'earlier monarch' ? 'distant relative' : r;
}
/** A model sentence: "King Charles III is Queen Elizabeth II's son." */
function kinSentence(it: BItem): string {
  const name = it.name.en, alive = /present/.test(it.years ?? '');
  const subj = name.includes(',') ? `${name},` : name;
  if (it.id === QUEEN) return 'Queen Elizabeth II is the centre of this family tree.';
  const w = kinWord(it);
  if (w === 'distant relative') return `${name} ruled England long before Queen Elizabeth II. They are distant relatives.`;
  return `${subj} ${alive ? 'is' : 'was'} Queen Elizabeth II's ${DIVORCED.has(it.id) ? 'former ' : ''}${w.replace(/\s*\((by marriage)\)/, ' $1')}.`;
}
/** Family words in the order of the tree, oldest generation first. */
const WORD_ORDER = ['great-great-grandmother', 'great-great-grandfather', 'grandmother', 'grandfather', 'mother', 'father', 'uncle', 'aunt (by marriage)',
  'the Queen', 'husband', 'sister', 'son', 'daughter', 'son-in-law', 'daughter-in-law', 'grandson', 'granddaughter', 'granddaughter-in-law',
  'great-grandson', 'great-granddaughter', 'distant relative'];

const cx = (id: string) => GUT + PAD + POS[id]![0] * U;
const top = (id: string) => PAD + POS[id]![1] * ROW;
const W = GUT + PAD + 11.5 * U + CW / 2 + 24;
const H = PAD + 6 * ROW + CH + PAD;
const MIN_Z = 0.42, MAX_Z = 1.6;

function Lines() {
  const segs: ReactElement[] = [];
  COUPLES.forEach(([a, b, div], i) => {
    const y = top(a) + PH / 2 + 6;
    const x1 = cx(a) + CW / 2, x2 = cx(b) - CW / 2;
    segs.push(<line key={`c${i}`} x1={x1} y1={y} x2={x2} y2={y} className={`rt-wed ${div ? 'div' : ''}`} />);
    segs.push(<g key={`r${i}`} className="rt-rings" transform={`translate(${(x1 + x2) / 2} ${y})`}><circle cx="-3.5" r="4.5" /><circle cx="3.5" r="4.5" /></g>);
  });
  FAMILIES.forEach(([par, kids], i) => {
    const from = par.length === 2 ? (cx(par[0]!) + cx(par[1]!)) / 2 : cx(par[0]!);
    const y0 = par.length === 2 ? top(par[0]!) + PH / 2 + 6 + 5 : top(par[0]!) + CH;
    const yBar = top(kids[0]!) - (ROW - CH) / 2;
    const xs = kids.map(cx);
    const lo = Math.min(from, ...xs), hi = Math.max(from, ...xs);
    segs.push(<path key={`f${i}`} className="rt-kin" d={`M${from},${y0} V${yBar} M${lo},${yBar} H${hi} ${xs.map((x) => `M${x},${yBar} V${top(kids[0]!)}`).join(' ')}`} />);
  });
  // Victoria & Albert → George V: two generations (their son Edward VII), not in the bingo
  const vx = (cx('victoria') + cx('albert')) / 2, vy = top('victoria') + PH / 2 + 11;
  const gy = top('george-v');
  segs.push(<path key="v7" className="rt-kin skip" d={`M${vx},${vy} V${gy - 40} H${cx('george-v')} V${gy}`} />);
  segs.push(<text key="v7t" className="rt-note" x={vx + 10} y={gy - 50}>their son Edward VII → his son</text>);
  return <svg className="rt-lines" width={W} height={H} aria-hidden>{segs}</svg>;
}

export default function RoyalTree() {
  const [params] = useSearchParams();
  const fromVocab = params.get('from') === 'vocab';
  return <RoyalTreeView back={fromVocab ? { to: '/practice/vocabulary?tab=visual&level=A1&topic=family', label: '← Family words' } : { to: '/events', label: '← Events' }} />;
}

/** The interactive tree. `embedded` fits it inside a lesson card instead of filling the screen. */
export function RoyalTreeView({ embedded = false, back }: { embedded?: boolean; back?: { to: string; label: string } }) {
  useFonts('royal', FONTS_ROYAL); useAppReady();
  const people = useMemo(collect, []);
  const [sel, setSel] = useState<string | null>(null);
  const [word, setWord] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number | null>(null); // null = fit to width
  const [fit, setFit] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setFit(Math.max(MIN_Z, Math.min(1.25, (el.clientWidth - 8) / W))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const scale = zoom ?? fit;
  /** Scrolls so the Queen sits in the middle of the view. */
  const toQueen = (smooth = true) => {
    const el = box.current; if (!el) return;
    el.scrollTo({ left: cx(QUEEN) * scale - el.clientWidth / 2, top: (top(QUEEN) + CH / 2) * scale - el.clientHeight / 2 + 8, behavior: smooth ? 'smooth' : 'auto' });
  };
  const centred = useRef(false);
  useLayoutEffect(() => { if (!centred.current && fit !== 1) { centred.current = true; toQueen(false); } });
  const close = () => { stopSpeaking(); setSel(null); requestAnimationFrame(() => opener.current?.focus()); };
  useEffect(() => { if (!sel) return; const f = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); });
  useEffect(() => () => stopSpeaking(), []);
  const person = sel ? people.get(sel) : undefined;
  const kin = useMemo(() => new Map(Object.keys(POS).flatMap((id) => { const p = people.get(id); return p ? [[id, kinWord(p.item)] as const] : []; })), [people]);
  const words = useMemo(() => { const c = new Map<string, number>(); kin.forEach((w) => c.set(w, (c.get(w) ?? 0) + 1)); return [...c].sort((a, b) => WORD_ORDER.indexOf(a[0]) - WORD_ORDER.indexOf(b[0])); }, [kin]);
  const pickWord = (w: string) => { const next = word === w ? null : w; setWord(next); if (next) speak(next === 'the Queen' ? 'the Queen' : `her ${next.replace(/\s*\(.*\)/, '')}`, { accent: 'en-GB' }); };

  const sheetEl = (person: Person) => (
        <div className="rt-sheet-bg" onClick={close}>
          <aside className="rt-sheet" role="dialog" aria-modal="true" aria-labelledby="rt-pn" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="rt-x" aria-label="Close" autoFocus onClick={close}>×</button>
            <div className="rt-big"><Portrait item={person.item} /></div>
            <div className="rt-info">
              <h2 id="rt-pn">{person.item.name.en}</h2>
              {person.item.years && <p className="rt-yr">{person.item.years}</p>}
              <p className="rt-rel">{person.item.id === QUEEN ? 'The centre of this tree' : <>To Queen Elizabeth II: <b>her {DIVORCED.has(person.item.id) ? 'former ' : ''}{kinWord(person.item)}</b></>}</p>
              <p className="rt-model"><button type="button" className="rt-play" aria-label={`Listen: ${kinSentence(person.item)}`} onClick={() => speak(kinSentence(person.item), { accent: 'en-GB' })}>▶</button><span>{kinSentence(person.item)}</span></p>
              <button type="button" className="bg-btn rt-say" onClick={() => speak(person.item.name.en, { accent: 'en-GB' })}>▶ Say the name</button>
              {person.facts.length > 0 && <ul className="rt-facts">
                {person.facts.map((f) => (
                  <li key={f.text}>
                    <button type="button" className="rt-play" aria-label={`Listen: ${f.text}`} onClick={() => speak(f.text, { accent: 'en-GB' })}>▶</button>
                    <span>{f.text}</span>
                    <em title={`From the ${f.level} bingo`}>{f.level}</em>
                  </li>
                ))}
              </ul>}
            </div>
          </aside>
        </div>
  );

  return (
    <div className={`bg rt ${embedded ? 'rt-embed' : ''}`} data-theme="british-royal">
      <header className="rt-head">
        {back ? <Link to={back.to} className="bg-btn alt rt-back">{back.label}</Link> : <span />}
        <div className="rt-title">
          <Crown size={embedded ? 26 : 34} />
          {embedded ? <h2>The Royal Family Tree</h2> : <h1>The Royal Family Tree</h1>}
          <p>Queen Elizabeth II is in the centre. Each card says what that person is to her.</p>
        </div>
        <div className="rt-zoom" role="group" aria-label="Zoom">
          <button type="button" className="bg-btn alt" aria-label="Zoom out" onClick={() => setZoom(Math.max(MIN_Z, +(scale - 0.15).toFixed(2)))}>−</button>
          <button type="button" className="bg-btn alt" aria-pressed={zoom === null} onClick={() => setZoom(null)}>Fit</button>
          <button type="button" className="bg-btn alt" aria-label="Zoom in" onClick={() => setZoom(Math.min(MAX_Z, +(scale + 0.15).toFixed(2)))}>+</button>
          <button type="button" className="bg-btn alt rt-find" onClick={() => toQueen()}><Crown size={18} color="#F1DC97" /> The Queen</button>
          {embedded && <Link to="/bingo/royal-family-tree?from=vocab" className="bg-btn alt">Full screen</Link>}
        </div>
      </header>
      {!embedded && <Bunting n={13} />}
      <div className="rt-words" role="group" aria-label="Family words: tap one to find those people">
        <span className="rt-words-lbl">Family words</span>
        {words.map(([w, n]) => (
          <button key={w} type="button" className="rt-word" aria-pressed={word === w} onClick={() => pickWord(w)}>
            {w === 'the Queen' ? w : `her ${w}`}{n > 1 && <b>{n}</b>}
          </button>
        ))}
      </div>
      <ul className="rt-key" aria-label="Key">
        <li><svg width="34" height="10" aria-hidden><line x1="0" y1="5" x2="34" y2="5" className="rt-wed" /></svg> married</li>
        <li><svg width="34" height="10" aria-hidden><line x1="0" y1="5" x2="34" y2="5" className="rt-wed div" /></svg> divorced</li>
        <li><svg width="34" height="14" aria-hidden><path d="M17,0 V14 M2,7 H32" className="rt-kin" /></svg> children</li>
      </ul>

      <div className={`rt-scroll ${word ? 'lens' : ''}`} ref={box}>
        <div className="rt-stage" style={{ width: W * scale, height: H * scale }}>
          <div className="rt-canvas" style={{ width: W, height: H, transform: `scale(${scale})` }}>
            <div className="rt-glow" style={{ left: cx(QUEEN) - 210, top: top(QUEEN) + CH / 2 - 210 }} aria-hidden />
            {GENS.map((g, r) => <div key={g} className={`rt-gen ${r === 3 ? 'q' : ''}`} style={{ top: PAD + r * ROW - 24, height: CH + 48 }} aria-hidden><span>{g}</span></div>)}
            <div className="rt-tudor" style={{ left: cx('henry-viii') - CW / 2 - 14, top: PAD - 14, width: CW + 28, height: ROW + CH + 28 }} aria-hidden><span>Tudor monarchs</span></div>
            <Lines />
            {Object.keys(POS).map((id) => {
              const p = people.get(id); if (!p) return null;
              const it = p.item, k = kin.get(id) ?? '';
              const lit = !word || k === word;
              return (
                <button key={id} type="button" className={`rt-card ${id === QUEEN ? 'star' : ''} ${word ? (lit ? 'hl' : 'dim') : ''}`} style={{ left: cx(id) - CW / 2, top: top(id), width: CW, height: CH } as CSSProperties}
                  aria-label={`${it.name.en}${it.years ? `, ${it.years}` : ''}. ${id === QUEEN ? 'The Queen, centre of the tree' : `Her ${k}`}. More about this person`} aria-haspopup="dialog"
                  onClick={(e) => { opener.current = e.currentTarget; setSel(id); }}>
                  {id === QUEEN && <span className="rt-crown"><Crown size={30} color="#F1DC97" /></span>}
                  <span className="rt-frame"><Portrait item={it} /></span>
                  <span className="rt-name">{shortName(it)}</span>
                  {it.years && <span className="rt-years">{it.years.replace(' – present', ' –')}</span>}
                  <span className={`rt-tag ${id === QUEEN ? 'q' : ''}`}>{id === QUEEN ? 'The Queen' : `her ${k.replace(' (by marriage)', '')}`}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {person && (embedded
        ? createPortal(<div className="bg rt-portal" data-theme="british-royal">{sheetEl(person)}</div>, document.body)
        : sheetEl(person))}
    </div>
  );
}
