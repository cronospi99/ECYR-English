import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { normalizePack } from '@/lib/eventBingo/packs';
import type { BItem } from '@/lib/eventBingo/types';
import { speak, stopSpeaking } from '@/lib/tts';
import { FONTS_ROYAL, useAppReady, useFonts } from '../ui';
import { Bunting, Crown, Portrait, shortName } from './Card';
import './bingo.css';
import './tree.css';

/* /bingo/royal-family-tree — the British royal family as a tree, with the bingo portraits.
   Names, dates and sentences come from the Royal Family Bingo packs (all levels), so nothing is rewritten here. */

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
const U = 136, ROW = 262, CW = 116, CH = 176, PH = 124, PAD = 56, GUT = 40;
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
const GENS = ['Tudors & Victorians', 'Early 1900s', '1930s', 'The late Queen', 'Her children', 'Grandchildren', 'Great-grandchildren'];

const cx = (id: string) => GUT + PAD + POS[id]![0] * U;
const top = (id: string) => PAD + POS[id]![1] * ROW;
const W = GUT + PAD + 11.5 * U + CW / 2 + 24;
const H = PAD + 6 * ROW + CH + PAD;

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
  useFonts('royal', FONTS_ROYAL); useAppReady();
  const people = useMemo(collect, []);
  const [sel, setSel] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number | null>(null); // null = fit to width
  const [fit, setFit] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setFit(Math.max(0.42, Math.min(1.25, (el.clientWidth - 8) / W))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const scale = zoom ?? fit;
  const close = () => { stopSpeaking(); setSel(null); requestAnimationFrame(() => opener.current?.focus()); };
  useEffect(() => { if (!sel) return; const f = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); });
  useEffect(() => () => stopSpeaking(), []);
  const person = sel ? people.get(sel) : undefined;

  return (
    <div className="bg rt" data-theme="british-royal">
      <header className="rt-head">
        <Link to="/events" className="bg-btn alt rt-back">← Events</Link>
        <div className="rt-title">
          <Crown size={34} />
          <h1>The Royal Family Tree</h1>
          <p>Tap a portrait to learn about each person.</p>
        </div>
        <div className="rt-zoom" role="group" aria-label="Zoom">
          <button type="button" className="bg-btn alt" aria-label="Zoom out" onClick={() => setZoom(Math.max(0.42, +(scale - 0.15).toFixed(2)))}>−</button>
          <button type="button" className="bg-btn alt" aria-pressed={zoom === null} onClick={() => setZoom(null)}>Fit</button>
          <button type="button" className="bg-btn alt" aria-label="Zoom in" onClick={() => setZoom(Math.min(1.6, +(scale + 0.15).toFixed(2)))}>+</button>
        </div>
      </header>
      <Bunting n={13} />
      <ul className="rt-key" aria-label="Key">
        <li><svg width="34" height="10" aria-hidden><line x1="0" y1="5" x2="34" y2="5" className="rt-wed" /></svg> married</li>
        <li><svg width="34" height="10" aria-hidden><line x1="0" y1="5" x2="34" y2="5" className="rt-wed div" /></svg> divorced</li>
        <li><svg width="34" height="14" aria-hidden><path d="M17,0 V14 M2,7 H32" className="rt-kin" /></svg> children</li>
      </ul>

      <div className="rt-scroll" ref={box}>
        <div className="rt-stage" style={{ width: W * scale, height: H * scale }}>
          <div className="rt-canvas" style={{ width: W, height: H, transform: `scale(${scale})` }}>
            {GENS.map((g, r) => <div key={g} className="rt-gen" style={{ top: PAD + r * ROW, height: CH }} aria-hidden><span>{g}</span></div>)}
            <div className="rt-tudor" style={{ left: cx('henry-viii') - CW / 2 - 14, top: PAD - 14, width: CW + 28, height: ROW + CH + 28 }} aria-hidden><span>Tudor monarchs</span></div>
            <Lines />
            {Object.keys(POS).map((id) => {
              const p = people.get(id); if (!p) return null;
              const it = p.item;
              return (
                <button key={id} type="button" className={`rt-card ${id === 'elizabeth-ii' ? 'star' : ''}`} style={{ left: cx(id) - CW / 2, top: top(id), width: CW, height: CH } as CSSProperties}
                  aria-label={`${it.name.en}${it.years ? `, ${it.years}` : ''}. More about this person`} aria-haspopup="dialog"
                  onClick={(e) => { opener.current = e.currentTarget; setSel(id); }}>
                  <span className="rt-frame"><Portrait item={it} /></span>
                  <span className="rt-name">{shortName(it)}</span>
                  {it.years && <span className="rt-years">{it.years.replace(' – present', ' –')}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {person && (
        <div className="rt-sheet-bg" onClick={close}>
          <aside className="rt-sheet" role="dialog" aria-modal="true" aria-labelledby="rt-pn" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="rt-x" aria-label="Close" autoFocus onClick={close}>×</button>
            <div className="rt-big"><Portrait item={person.item} /></div>
            <div className="rt-info">
              <h2 id="rt-pn">{person.item.name.en}</h2>
              {person.item.years && <p className="rt-yr">{person.item.years}</p>}
              {person.item.rel && <p className="rt-rel">{person.item.rel === 'Central figure' ? 'The centre of this tree' : <>Relation to Queen Elizabeth II: <b>{person.item.rel}</b></>}</p>}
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
      )}
    </div>
  );
}
