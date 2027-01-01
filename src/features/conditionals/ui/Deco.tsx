/* Copper hardware around the menus: crown with lit bulbs, liquid tubes, gears,
   key icons, mode emblems. Original drawings, plain SVG over Art.tsx's gradients. */
import type { CSSProperties, ReactNode } from 'react';
import type { ModeId } from '../modes';

const BULBS = [[22, 40], [48, 24], [80, 16], [112, 24], [138, 40]];
/** A stepped fan with five amber bulbs. */
export function Crown() {
  return (
    <svg className="cnd-crown" viewBox="0 0 160 56" aria-hidden focusable="false">
      <path d="M8 54 18 38 32 36 38 24 60 20 66 10H94L100 20 122 24 128 36 142 38 152 54Z" fill="url(#g-copper)" stroke="#2a130b" strokeWidth="2" />
      <path d="M80 52V13M80 52 46 26M80 52 114 26M80 52 24 44M80 52 136 44M80 52 62 18M80 52 98 18" stroke="#3d1f14" strokeWidth="2.5" />
      <path d="M60 54a20 18 0 0 1 40 0Z" fill="#1f6b58" stroke="#f2b98a" strokeWidth="2" />
      <path d="M12 52h40M108 52h40" stroke="#6fc2ae" strokeWidth="2" opacity=".6" />
      {BULBS.map(([x, y], i) => (
        <g key={x} className="cnd-glow" style={{ animationDelay: `${i * 90}ms` }}>
          <circle cx={x} cy={y} r="9" fill="url(#g-ember)" />
          <circle cx={x} cy={y} r="3.2" fill="#fff1cf" />
        </g>
      ))}
    </svg>
  );
}

export function Gear({ className = '' }: { className?: string }) {
  return (
    <svg className={`cnd-cog ${className}`} viewBox="0 0 48 48" aria-hidden focusable="false">
      <circle cx="24" cy="24" r="19" fill="none" stroke="url(#g-copper)" strokeWidth="8" strokeDasharray="7.5 4.45" />
      <circle cx="24" cy="24" r="15" fill="#12443a" stroke="url(#g-copper)" strokeWidth="4" />
      <path d="M24 10v28M10 24h28" stroke="url(#g-copper)" strokeWidth="4" />
      <circle cx="24" cy="24" r="5" fill="url(#g-brass)" stroke="#1c1105" />
    </svg>
  );
}

/** The frame a panel hangs in: crown, two tubes of green liquid, two gears and a puff of steam. */
export function Rig({ className = '', crown = true, children }: { className?: string; crown?: boolean; children: ReactNode }) {
  return (
    <div className={`cnd-rig${crown ? ' crowned' : ''} ${className}`}>
      <span className="cnd-side l" aria-hidden><i /></span>
      <span className="cnd-side r" aria-hidden><i /></span>
      {children}
      {crown && <Crown />}
      <Gear className="a" />
      <Gear className="b" />
      <span className="cnd-steam" aria-hidden><i /><i /><i /></span>
    </div>
  );
}

/** A small dial whose needle shows a value from 0 to 1. */
export function Needle({ value }: { value: number }) {
  return (
    <svg className="cnd-meter" viewBox="0 0 40 40" aria-hidden focusable="false">
      <circle cx="20" cy="20" r="19" fill="url(#g-copper)" stroke="#1c0d07" />
      <circle cx="20" cy="20" r="14" fill="#cac8a2" />
      <path d="M9 24a12 12 0 1 1 22 0" fill="none" stroke="#3d1f14" strokeWidth="2" strokeDasharray="1.5 3.6" />
      <g className="cnd-hand" style={{ '--a': `${-110 + value * 220}deg` } as CSSProperties}><path d="M18.6 22 20 7.5 21.4 22Z" fill="#8e1b14" /></g>
      <circle cx="20" cy="20" r="2.6" fill="#1c0d07" />
    </svg>
  );
}

const ICON = {
  resume: <path d="M8 5l12 7-12 7Z" />,
  restart: <><path d="M13 5.2a7.4 7.4 0 1 1-7.9 5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /><path d="M14 .6v9.2L6.4 5.2Z" /></>,
  settings: <path fillRule="evenodd" d="M10 2h4l.5 2.7 1.7.7 2.3-1.5 2.8 2.8-1.5 2.3.7 1.7 2.7.5v4l-2.7.5-.7 1.7 1.5 2.3-2.8 2.8-2.3-1.5-1.7.7-.5 2.7h-4l-.5-2.7-1.7-.7-2.3 1.5-2.8-2.8 1.5-2.3-.7-1.7L1 14v-4l2.7-.5.7-1.7-1.5-2.3 2.8-2.8 2.3 1.5 1.7-.7ZM12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Z" />,
  book: <path d="M3 4c3-1.6 6-1.4 8.3.6V21C9 19.2 6 19 3 20.4ZM21 4c-3-1.6-6-1.4-8.3.6V21c2.3-1.8 5.3-2 8.3-.6Z" />,
  banner: <path d="M3 3h18v2.5H3ZM6 7h12v14l-6-4.5L6 21Z" />,
  film: <path fillRule="evenodd" d="M2 4h20v16H2ZM4 6v2.4h2V6ZM4 10.8v2.4h2v-2.4ZM4 15.6V18h2v-2.4ZM18 6v2.4h2V6ZM18 10.8v2.4h2v-2.4ZM18 15.6V18h2v-2.4ZM9.5 8v8l6.5-4Z" />,
  back: <path d="M11 4v5h10v6H11v5L2 12Z" />,
  close: <path d="M5.6 3 12 9.4 18.4 3 21 5.6 14.6 12l6.4 6.4-2.6 2.6-6.4-6.4L5.6 21 3 18.4 9.4 12 3 5.6Z" />,
  exit: <path d="M3 3h10v3H6v12h7v3H3ZM14 7l7 5-7 5v-3.4H9v-3.2h5Z" />,
};
export const Icon = ({ name }: { name: keyof typeof ICON }) => (
  <svg className="cnd-key" viewBox="0 0 24 24" aria-hidden focusable="false">{ICON[name]}</svg>
);

export const Lock = () => (
  <svg className="cnd-lock" viewBox="0 0 24 24" aria-hidden focusable="false">
    <path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="url(#g-brass)" strokeWidth="2.6" />
    <rect x="4.5" y="10.5" width="15" height="11" rx="2.5" fill="url(#g-brass)" stroke="#1c1105" />
    <path d="M12 14v4" stroke="#1c1105" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

const MARK: Record<ModeId, ReactNode> = {
  conditions: <><path d="M16 28V18M16 18 7 8M16 18l9-10" /><circle cx="7" cy="7" r="3" /><circle cx="25" cy="7" r="3" /></>,
  deduction: <><circle cx="13" cy="13" r="8.5" /><path d="M20 20l8 8M10 13h6" /></>,
  sequence: <><path d="M8 4h16M8 28h16M10 4q0 8 6 12-6 4-6 12M22 4q0 8-6 12 6 4 6 12" /></>,
  balance: <><path d="M16 5v23M9 28h14M5 9h22M5 9l-3 9h7ZM27 9l-3 9h7Z" /></>,
  testimony: <><path d="M4 6h18v13H12l-6 6v-6H4Z" /><path d="M25 11h3v12h-2v4l-5-4h-5" /></>,
};
export const ModeMark = ({ id }: { id: ModeId }) => (
  <svg className="cnd-mark" viewBox="0 0 32 32" aria-hidden focusable="false" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">{MARK[id]}</svg>
);
