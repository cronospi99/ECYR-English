import { useId, type CSSProperties } from 'react';
import type { BItem, BPack } from '@/lib/eventBingo/types';
import { colsOf } from '@/lib/eventBingo/types';

/** The five great-grandchildren have no photo in the family tree: they are drawn in code. */
const NO_PHOTO = new Set(['george', 'charlotte', 'louis', 'archie', 'lilibet']);
export const royalPhoto = (id: string) => (NO_PHOTO.has(id) ? null : `/modules/events/royal/${id}.webp`);

const KID: Record<string, { hair: string; long: boolean; bow?: string; boy: boolean }> = {
  george: { hair: '#7a5230', long: false, boy: true }, charlotte: { hair: '#8a6035', long: true, bow: '#C9A54A', boy: false },
  louis: { hair: '#9a7440', long: false, boy: true }, archie: { hair: '#b8581f', long: false, boy: true }, lilibet: { hair: '#c0692a', long: true, bow: '#8C1D2F', boy: false },
};
function KidPortrait({ id }: { id: string }) {
  const k = KID[id] ?? KID.george!;
  const u = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 130 100" className="bc-photo" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs><linearGradient id={`kb${u}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6d8fb8" /><stop offset="1" stopColor="#1F3A63" /></linearGradient></defs>
      <rect width="130" height="100" fill={`url(#kb${u})`} />
      <ellipse cx="65" cy="52" rx="46" ry="44" fill="#fff" opacity=".12" />
      {k.long && <path d="M40,46 C36,80 44,92 52,94 L78,94 C86,92 94,80 90,46 Z" fill={k.hair} />}
      <path d="M26,100 C28,78 46,72 65,72 C84,72 102,78 104,100Z" fill={k.boy ? '#1F4E8C' : '#8C1D2F'} />
      <path d="M52,72 L65,86 L78,72Z" fill="#FFFDF7" />
      <rect x="58" y="62" width="14" height="14" rx="5" fill="#f0c9a4" />
      <ellipse cx="65" cy="46" rx="24" ry="26" fill="#f6d3b3" />
      <path d={k.long ? 'M41,44 C40,22 56,18 65,19 C76,18 90,24 89,44 C84,34 74,30 65,30 C56,30 46,34 41,44Z' : 'M41,44 C39,22 54,17 66,18 C80,18 91,26 89,44 C86,34 80,28 68,30 C58,28 46,32 41,44Z'} fill={k.hair} />
      <circle cx="56" cy="48" r="3" fill="#1D2433" /><circle cx="74" cy="48" r="3" fill="#1D2433" />
      <circle cx="57" cy="47" r="1" fill="#fff" /><circle cx="75" cy="47" r="1" fill="#fff" />
      <ellipse cx="50" cy="56" rx="5" ry="3" fill="#e8908a" opacity=".5" /><ellipse cx="80" cy="56" rx="5" ry="3" fill="#e8908a" opacity=".5" />
      <path d="M58,59 C62,64 68,64 72,59" stroke="#8a3b3b" strokeWidth="2" fill="none" strokeLinecap="round" />
      {k.bow && <g><path d="M62,22 L50,16 L50,28Z M68,22 L80,16 L80,28Z" fill={k.bow} /><circle cx="65" cy="22" r="3.5" fill={k.bow} /></g>}
    </svg>
  );
}
export function Portrait({ item, className }: { item: BItem; className?: string }) {
  const src = royalPhoto(item.id);
  return src ? <img src={src} alt="" className={`bc-photo ${className ?? ''}`} draggable={false} loading="lazy" /> : <KidPortrait id={item.id} />;
}

/** Wax seal: irregular burgundy disc with an engraved crown. */
export function Seal({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden className="bc-seal-svg">
      <path d="M24,2 C30,1 33,5 38,6 C43,9 42,14 45,19 C47,25 44,29 43,34 C41,40 36,41 31,44 C26,47 21,46 16,44 C10,42 7,38 5,33 C2,27 4,22 5,17 C7,11 11,8 16,6 C19,4 21,2 24,2Z" fill="#8C1D2F" stroke="#5E111F" strokeWidth="1.5" />
      <circle cx="24" cy="24" r="16" fill="none" stroke="#5E111F" strokeWidth="1.5" opacity=".8" />
      <path d="M14,31 L16,19 L20,25 L24,16 L28,25 L32,19 L34,31Z" fill="#5E111F" /><rect x="14" y="32" width="20" height="3" rx="1" fill="#5E111F" />
      <ellipse cx="15" cy="12" rx="6" ry="3" fill="#fff" opacity=".18" transform="rotate(-30 15 12)" />
    </svg>
  );
}
export function Crown({ size = 24, color = '#C9A54A' }: { size?: number; color?: string }) {
  return <svg viewBox="0 0 32 24" width={size} height={size * 0.75} aria-hidden><path d="M2,20 L4,6 L11,13 L16,3 L21,13 L28,6 L30,20Z" fill={color} stroke="#9C7A2B" strokeWidth="1.2" strokeLinejoin="round" /><rect x="2" y="20" width="28" height="3" rx="1" fill={color} stroke="#9C7A2B" strokeWidth="1" /><circle cx="4" cy="5" r="1.6" fill="#8C1D2F" /><circle cx="16" cy="2.5" r="1.8" fill="#8C1D2F" /><circle cx="28" cy="5" r="1.6" fill="#8C1D2F" /></svg>;
}
/** Heraldic shield with two simplified supporters (lion and unicorn silhouettes). */
export function Shield({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 80 60" width={size * 1.33} height={size} aria-hidden>
      <path d="M12,50 C10,40 14,30 20,26 L18,16 L24,20 C27,16 30,18 31,22 C27,28 26,38 28,50Z" fill="#C9A54A" opacity=".9" />
      <path d="M68,50 C70,40 66,28 62,22 L66,8 L58,14 C54,10 52,14 52,20 C56,28 55,38 52,50Z" fill="#E5C878" opacity=".9" />
      <path d="M28,10 L52,10 L52,34 C52,42 46,48 40,52 C34,48 28,42 28,34Z" fill="#14213D" stroke="#C9A54A" strokeWidth="2" />
      <path d="M40,10 L40,52 M28,28 L52,28" stroke="#FFFDF7" strokeWidth="3" /><path d="M40,10 L40,52 M28,28 L52,28" stroke="#8C1D2F" strokeWidth="1.4" />
      <path d="M33,2 L35,8 L40,4 L45,8 L47,2 L47,10 L33,10Z" fill="#C9A54A" />
    </svg>
  );
}
export function Bunting({ n = 9 }: { n?: number }) {
  const cols = ['#14213D', '#8C1D2F', '#FFFDF7'];
  return (
    <svg className="bc-bunting" viewBox="0 0 360 26" preserveAspectRatio="none" aria-hidden>
      <path d="M0,2 Q180,16 360,2" stroke="#C9A54A" strokeWidth="1.5" fill="none" />
      {Array.from({ length: n }, (_, i) => { const x = 14 + (i * (332)) / (n - 1), y = 2 + 14 * Math.sin((x / 360) * Math.PI) * 0.78; return <path key={i} d={`M${x - 11},${y} L${x + 11},${y} L${x},${y + 14}Z`} fill={cols[i % 3]} stroke="#C9A54A" strokeWidth=".6" opacity=".6" />; })}
    </svg>
  );
}
export function Corner({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={`bc-corner ${className ?? ''}`} aria-hidden><path d="M2,2 L22,2 M2,2 L2,22 M6,6 C10,6 12,8 12,12 C8,12 6,10 6,6Z" stroke="#C9A54A" strokeWidth="1.6" fill="#E5C878" strokeLinecap="round" /></svg>;
}

/** Short label for small cards: before the comma; the Queen Mother keeps her title. */
export const shortName = (it: BItem) => (it.name.en.includes('Queen Mother') ? 'The Queen Mother' : it.name.en.split(',')[0]!);
const clean = (s: string) => s.replace(/\s*\/\s*.*$/, '');

interface CellProps { item: BItem; theme: BPack['theme']; marked: boolean; rej: boolean; onTap?: (id: string) => void; disabled?: boolean }
export function Cell({ item, theme, marked, rej, onTap, disabled }: CellProps) {
  const royal = theme === 'british-royal';
  return (
    <button type="button" className={`bc-cell ${marked ? 'is-marked' : ''} ${rej ? 'is-rej' : ''}`} onClick={() => onTap?.(item.id)} disabled={disabled} aria-pressed={marked}
      aria-label={`${item.name.en}${item.name.fr ? ` / ${item.name.fr}` : ''}${marked ? ', marked' : ''}`}>
      {royal ? (
        <>
          <span className="bc-frame"><Portrait item={item} /></span>
          <span className="bc-name">{shortName(item)}</span>
        </>
      ) : (
        <>
          <span className="bc-disc">{item.img && <img src={item.img} alt="" draggable={false} />}</span>
          <span className="bc-word"><span>{clean(item.name.en)}</span>{item.name.fr && <em>{clean(item.name.fr)}</em>}</span>
        </>
      )}
      {marked && (royal ? <span className="bc-stamp"><Seal /></span> : <span className="bc-stamp"><img src="/modules/diwali/img/diya.webp" alt="" draggable={false} /></span>)}
      {marked && <span className="bc-tick" aria-hidden>✓</span>}
      {rej && <span className="bc-x" aria-hidden>×</span>}
      {rej && royal && <span className="bc-not">Not on the list</span>}
    </button>
  );
}

export function BingoCard({ pack, ids, marks, rej, onTap, disabled, className }: { pack: BPack; ids: string[]; marks: readonly string[]; rej?: string | null; onTap?: (id: string) => void; disabled?: boolean; className?: string }) {
  const cols = colsOf(ids.length);
  return (
    <div className={`bc-grid ${className ?? ''}`} data-cols={cols} style={{ '--cols': cols } as CSSProperties} role="group" aria-label="Your bingo card">
      {ids.map((id) => { const it = pack.items.find((i) => i.id === id); return it ? <Cell key={id} item={it} theme={pack.theme} marked={marks.includes(id)} rej={rej === id} onTap={onTap} disabled={disabled} /> : null; })}
    </div>
  );
}
