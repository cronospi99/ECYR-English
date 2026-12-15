import type { CSSProperties, ReactNode } from 'react';
import type { BItem, BPack } from '@/lib/eventBingo/types';
import { colsOf, rowsOf } from '@/lib/eventBingo/types';

export const royalPhoto = (id: string) => `/modules/events/royal/${id}.webp`;

export function Portrait({ item, className }: { item: BItem; className?: string }) {
  return <img src={royalPhoto(item.id)} alt="" className={`bc-photo ${className ?? ''}`} draggable={false} loading="lazy" />;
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
/** Clinic mark: red cross on a white disc (medical theme). */
export function MedCross({ size = 24 }: { size?: number }) {
  return <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden><circle cx="16" cy="16" r="15" fill="#fff" stroke="#0F8B8D" strokeWidth="2" /><path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6z" fill="#D9485A" /></svg>;
}
/** Little glyph (viewBox 32) of each picture-card theme, drawn on a white disc like MedCross: [ring colour, glyph colour, paths]. */
const MARKS: Partial<Record<BPack['theme'], { ring: string; ink: string; d: ReactNode }>> = {
  food: { ring: '#E4702B', ink: '#C2410C', d: <><path d="M10 6v7a3 3 0 0 0 2 2.8V26h2V15.8A3 3 0 0 0 16 13V6h-1.6v6h-1V6h-1.4v6h-1V6z" /><path d="M22 6c-2.4 1.2-3.4 4-3.4 7 0 1.7 1 2.6 2.2 2.8V26h2z" /></> },
  travel: { ring: '#1E88E5', ink: '#1565C0', d: <path d="M16 4c1 0 1.8.9 1.8 2v6.2L27 18v2.6l-9.2-2.4v5.4l2.6 2v1.6L16 26.8l-4.4 1.4v-1.6l2.6-2v-5.4L5 20.6V18l9.2-5.8V6c0-1.1.8-2 1.8-2z" /> },
  jobs: { ring: '#7C5CCF', ink: '#5B3FB0', d: <><path fillRule="evenodd" d="M12 8V6.5C12 5.7 12.7 5 13.5 5h5c.8 0 1.5.7 1.5 1.5V8h4.5C25.9 8 27 9.1 27 10.5V14H5v-3.5C5 9.1 6.1 8 7.5 8zm2 0h4V7h-4z" /><path d="M5 15.5h9V18h4v-2.5h9v8c0 1.4-1.1 2.5-2.5 2.5h-17A2.5 2.5 0 0 1 5 23.5z" /></> },
  animals: { ring: '#3E9B4F', ink: '#2F7A3E', d: <><ellipse cx="16" cy="21" rx="6" ry="5" /><ellipse cx="8.5" cy="14.5" rx="2.6" ry="3.4" /><ellipse cx="13.2" cy="9.6" rx="2.6" ry="3.4" /><ellipse cx="18.8" cy="9.6" rx="2.6" ry="3.4" /><ellipse cx="23.5" cy="14.5" rx="2.6" ry="3.4" /></> },
};
export function ThemeMark({ theme, size = 24 }: { theme: BPack['theme']; size?: number }) {
  const m = MARKS[theme];
  if (!m) return <MedCross size={size} />;
  return <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden><circle cx="16" cy="16" r="15" fill="#fff" stroke={m.ring} strokeWidth="2" /><g fill={m.ink}>{m.d}</g></svg>;
}
/** The pack's little logo: crown, diya, cross or the theme's mark. */
export function ThemeIcon({ theme, size = 24 }: { theme: BPack['theme']; size?: number }) {
  if (theme === 'british-royal') return <Crown size={size} />;
  if (theme === 'medical') return <MedCross size={size} />;
  if (MARKS[theme]) return <ThemeMark theme={theme} size={size} />;
  return <img src="/modules/diwali/img/diya.webp" alt="" width={Math.round(size * 1.18)} height={size} />;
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
      {marked && (royal ? <span className="bc-stamp"><Seal /></span> : <span className="bc-stamp">{theme === 'medical' ? <MedCross size={26} /> : MARKS[theme] ? <ThemeMark theme={theme} size={26} /> : <img src="/modules/diwali/img/diya.webp" alt="" draggable={false} />}</span>)}
      {marked && <span className="bc-tick" aria-hidden>✓</span>}
      {rej && <span className="bc-x" aria-hidden>×</span>}
      {rej && royal && <span className="bc-not">Not on the list</span>}
    </button>
  );
}

export function BingoCard({ pack, ids, marks, rej, onTap, disabled, className }: { pack: BPack; ids: string[]; marks: readonly string[]; rej?: string | null; onTap?: (id: string) => void; disabled?: boolean; className?: string }) {
  const cols = colsOf(ids.length);
  return (
    <div className={`bc-grid ${className ?? ''}`} data-cols={cols} style={{ '--cols': cols, '--rows': rowsOf(ids.length) } as CSSProperties} role="group" aria-label="Your bingo card">
      {ids.map((id) => { const it = pack.items.find((i) => i.id === id); return it ? <Cell key={id} item={it} theme={pack.theme} marked={marks.includes(id)} rej={rej === id} onTap={onTap} disabled={disabled} /> : null; })}
    </div>
  );
}
