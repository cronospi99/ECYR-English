/* Pieces of the drawing: plates, sockets, gauge, ribbons. Everything takes its place
   and its look from numbers worked out from the second of the tutorial. */
import type { CSSProperties, ReactNode } from 'react';
import { bump, clamp01, easeInOut, easeOut, lerp, pop } from '@/features/tutorials/kit';
import { t } from '@/lib/gameLang';
import { Fan, Gauge, Medallion } from '../ui/Art';
import { RIVER } from '../maps/river';
import { crewSkill, crewTitle } from '../ui/crewText';
import type { Kind } from '../rules';

export interface Box { x: number; y: number; w: number; h: number }
export const box = (r: Box, extra?: CSSProperties): CSSProperties => ({ left: r.x, top: r.y, width: r.w, height: r.h, ...extra });
export const middle = (r: Box) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
export const between = (a: Box, b: Box, k: number): Box => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) });

/** The three shapes of the drawing: computer and projector, a phone on its side, a phone held upright. */
export interface Lay {
  kind: 'wide' | 'short' | 'tall';
  W: number; H: number;
  /** Where the film is drawn. */
  film: Box;
  machine: Box;
  /** Sizes of the letters: plates, headings, small words. */
  f: number; fh: number; fs: number;
  cond: Box; result: Box;
  head: Box;
  /** The plates on the table, for a question with n answers. */
  rack: (n: number) => Box[];
  ribbon: Box;
}
export function layoutFor(wide: boolean, short: boolean, W: number, H: number): Lay {
  const kind = !wide ? 'tall' : short ? 'short' : 'wide';
  const film = wide ? { x: 0, y: 0, w: W, h: H } : { x: 0, y: 0, w: W, h: 470 };
  const machine = kind === 'wide' ? { x: 46, y: 486, w: 1508, h: 394 } : kind === 'short' ? { x: 24, y: 268, w: 1552, h: 612 } : { x: 8, y: 446, w: 704, h: 546 };
  const f = kind === 'short' ? 42 : kind === 'wide' ? 31 : 29;
  const inner = { x: machine.x + (kind === 'tall' ? 50 : 66), w: machine.w - (kind === 'tall' ? 100 : 132) };
  const gap = kind === 'tall' ? 56 : 120, sw = (inner.w - gap) / 2, sh = kind === 'short' ? 132 : kind === 'wide' ? 96 : 122;
  const sy = machine.y + (kind === 'short' ? 74 : 64);
  const headY = sy + sh + (kind === 'short' ? 18 : 14), fh = kind === 'short' ? 40 : kind === 'wide' ? 34 : 31, rackY = headY + fh + (kind === 'short' ? 18 : 14);
  const room = machine.y + machine.h - (kind === 'short' ? 32 : 34) - rackY, g = kind === 'short' ? 14 : kind === 'wide' ? 12 : 8;
  const rack = (n: number): Box[] => {
    const cols = kind === 'tall' ? 1 : n > 3 ? 2 : n, rows = Math.ceil(n / cols), w = (inner.w - g * (cols - 1)) / cols, h = (room - g * (rows - 1)) / rows;
    return Array.from({ length: n }, (_, i) => ({ x: inner.x + (i % cols) * (w + g), y: rackY + Math.floor(i / cols) * (h + g), w, h }));
  };
  const ribbon = kind === 'wide' ? { x: 190, y: 724, w: 1220, h: 124 } : kind === 'short' ? { x: 80, y: 690, w: 1440, h: 176 } : { x: 14, y: 510, w: 692, h: 150 };
  return {
    kind, W, H, film, machine, f, fh, fs: Math.round(f * 0.8), rack, ribbon,
    cond: { x: inner.x, y: sy, w: sw, h: sh }, result: { x: inner.x + sw + gap, y: sy, w: sw, h: sh }, head: { x: inner.x, y: headY, w: inner.w, h: fh },
  };
}

/* ------------------------------------------------------------------ plates */
export const cond = (en: string) => `${en},\u00a0…`;
export const res = (en: string) => `…\u00a0${en}.`;

export function Plate({ r, n, children, f, tone, k = 1, press = 0, glow = 0, dim = 0, z }: { r: Box; n?: number; children: ReactNode; f: number; tone?: 'lit' | 'red'; k?: number; press?: number; glow?: number; dim?: number; z?: number }) {
  if (k <= 0.004) return null;
  return (
    <div className={`cet-plate${tone ? ` ${tone}` : ''}`} lang="en" style={box(r, {
      fontSize: f, zIndex: z, opacity: clamp01(k * 1.8) * (1 - 0.62 * dim), transform: `translateY(${(1 - easeOut(k)) * 46 + 4 * bump(press)}px) scale(${(1 + 0.025 * glow) * (1 - 0.035 * bump(press))})`,
      filter: glow > 0.02 ? `drop-shadow(0 0 ${16 * glow}px rgba(255, 213, 140, .9))` : undefined,
    })}>
      {n !== undefined && <b>{n}</b>}
      <span>{children}</span>
    </div>
  );
}

export function Gear({ x, y, size, turn }: { x: number; y: number; size: number; turn: number }) {
  return (
    <svg className="cet-gear" viewBox="0 0 44 44" style={{ left: x, top: y, width: size, height: size, transform: `rotate(${turn * 360}deg)` }}>
      <circle cx="22" cy="22" r="17" fill="none" stroke="#a57b38" strokeWidth="6" strokeDasharray="6 4.68" />
      <circle cx="22" cy="22" r="14" fill="#0a1d21" stroke="#c4964a" strokeWidth="3" />
      <path d="M22 9v26M9 22h26" stroke="#c4964a" strokeWidth="3" />
      <circle cx="22" cy="22" r="5" fill="url(#g-brass)" stroke="#1c1105" />
    </svg>
  );
}

/** The copper machine: two sockets, a lamp and a gear between them, liquid at the sides. */
export function Machine({ l, up, alarm = 0, lit = 0, turn = 0, shake = 0, sockets = true, waiting = 'cond', children }: { l: Lay; up: number; alarm?: number; lit?: number; turn?: number; shake?: number; sockets?: boolean; waiting?: 'cond' | 'result' | 'none'; children?: ReactNode }) {
  if (up <= 0.002) return null;
  const m = l.machine, pad = l.kind === 'tall' ? 36 : 44, size = l.kind === 'short' ? 64 : l.kind === 'wide' ? 52 : 38;
  const hub = { x: l.cond.x + l.cond.w, y: l.cond.y + l.cond.h / 2, w: l.result.x - l.cond.x - l.cond.w };
  const lamp = size * (l.kind === 'tall' ? 0.9 : 0.8), both = l.kind !== 'tall';
  const colour = alarm > 0.5 ? 'radial-gradient(circle at 38% 30%, #ffe4dc, #ff5a48 35%, #6e0d08 75%)' : lit > 0.5 ? 'radial-gradient(circle at 38% 30%, #fff6d8, #ffc766 35%, #8c5a1c 75%)' : 'radial-gradient(circle at 38% 30%, #e9f2ea, #4f7772 40%, #1a2521 80%)';
  return (
    <div className="absolute inset-0" style={{ transform: `translate(${shake}px, ${(1 - easeOut(up)) * (l.H - m.y + 110)}px)`, zIndex: 20 }}>
      <div className="cet-machine" style={box(m)}>
        <div className="cet-fan" style={l.kind === 'tall' ? { width: 170, marginLeft: -85, top: -64 } : undefined}><Fan /></div>
        {[0, 1].map((side) => (
          <span key={side} className="cet-tube" style={{ top: 6, bottom: 6, width: l.kind === 'tall' ? 15 : 22, [side ? 'right' : 'left']: l.kind === 'tall' ? -5 : -1 }}>
            <i style={{ clipPath: `inset(${62 * alarm}% 0 0 0)` }} /><i style={{ opacity: lit }} />
          </span>
        ))}
      </div>
      <div className="cet-bed" style={box({ x: m.x + pad, y: m.y + 26, w: m.w - pad * 2, h: m.h - 48 })} />
      {sockets && (
        <>
          <span className="cet-pipe" style={{ left: hub.x - 4, width: hub.w + 8, top: hub.y - 9 }} />
          <span className="cet-lamp" style={{ left: hub.x + (both ? hub.w / 2 - lamp - 5 : (hub.w - lamp) / 2), top: hub.y - lamp / 2, width: lamp, height: lamp, background: colour, boxShadow: `0 0 0 3px #161913${alarm > 0.5 ? ', 0 0 40px 12px rgba(255, 90, 70, .7)' : lit > 0.5 ? ', 0 0 36px 10px rgba(255, 190, 90, .6)' : ''}` }} />
          {both && <Gear x={hub.x + hub.w / 2 + 3} y={hub.y - size / 2} size={size} turn={turn} />}
          {([['cond', l.cond, t('Condition', 'Condición')], ['result', l.result, t('Result', 'Resultado')]] as const).map(([id, r, name]) => (
            <div key={id}>
              <span className="cet-label" style={{ left: r.x, width: r.w, top: r.y - l.fs - 5, fontSize: l.fs }}>{name}</span>
              <div className="cet-socket" style={box(r)}>
                <div className="cet-empty" style={{ fontSize: l.fs, ...(waiting === id ? { borderColor: '#d2a971', color: '#ffe0a8', boxShadow: 'inset 0 0 26px rgba(210, 169, 113, .45)' } : undefined) }}>{waiting === id ? t('Choose a plate', 'Elige una placa') : '—'}</div>
              </div>
            </div>
          ))}
        </>
      )}
      {children}
    </div>
  );
}

/** A plate on its way from the table to its socket, or already there. */
export function Slotted({ from, to, k, children, f, tone }: { from: Box; to: Box; k: number; children: ReactNode; f: number; tone?: 'lit' | 'red' }) {
  if (k <= 0) return null;
  const e = easeInOut(k), r = between(from, { x: to.x + 14, y: to.y + 4, w: to.w - 28, h: to.h - 8 }, e), lift = bump(k) * 26;
  return <Plate r={{ ...r, y: r.y - lift + (k > 0.86 && k < 1 ? 5 * bump((k - 0.86) / 0.14) : 0) }} f={f} tone={tone} z={30}>{children}</Plate>;
}

export function Heading({ l, children, k = 1, y }: { l: Lay; children: ReactNode; k?: number; y?: number }) {
  return <div className="cet-head" style={{ left: l.head.x, top: y ?? l.head.y, fontSize: l.fh, opacity: clamp01(k * 2), transform: `translateX(${(1 - easeOut(k)) * -40}px)` }}>{children}</div>;
}

/** A sentence over the film, on its own brass plate. */
export function Ribbon({ l, k, children, tone, r = l.ribbon, f = l.f + (l.kind === 'short' ? 12 : l.kind === 'wide' ? 6 : 5) }: { l: Lay; k: number; children: ReactNode; tone?: 'lit' | 'red'; r?: Box; f?: number }) {
  if (k <= 0.004) return null;
  return <div className={`cet-ribbon${tone ? ` ${tone}` : ''}`} lang="en" style={box(r, { fontSize: f, opacity: clamp01(k * 1.8), transform: `translateY(${(1 - easeOut(k)) * 70}px)`, zIndex: 24 })}><span>{children}</span></div>;
}

export function Chip({ x, y, f, k, colour = '#f4eedb', border, children, z = 40 }: { x: number; y: number; f: number; k: number; colour?: string; border?: string; children: ReactNode; z?: number }) {
  if (k <= 0.004) return null;
  return <div className="absolute" style={{ left: x, top: y, width: 0, height: 0, zIndex: z }}><div className="cet-chip" style={{ fontSize: f, color: colour, borderColor: border, translate: '-50% -50%', ...pop(k, 0.4) }}>{children}</div></div>;
}

/** The brass label of a thing, hung over its place in the film. */
export function Tag({ x, y, f, k, children }: { x: number; y: number; f: number; k: number; children: ReactNode }) {
  if (k <= 0.004) return null;
  return <div className="absolute" style={{ left: x, top: y, width: 0, height: 0, zIndex: 15 }}><div className="cet-tag" style={{ bottom: 0, left: 0, fontSize: f, translate: '-50% 0', transformOrigin: '50% 100%', ...pop(k, 0.5) }}><span lang="en">{children}</span><i /></div></div>;
}

/** The tides used so far, as at the top of the game. */
export function Tides({ value, best, x, y, size, f, k, beat = 0 }: { value: number; best: number; x: number; y: number; size: number; f: number; k: number; beat?: number }) {
  if (k <= 0.004) return null;
  const n = Math.round(value);
  return (
    <div className="cet-gauge" style={{ left: x, top: y, zIndex: 26, opacity: clamp01(k * 1.6), transform: `translateX(${(1 - easeOut(k)) * -160}px) scale(${1 + 0.1 * bump(beat)})`, transformOrigin: '0 0' }}>
      <span style={{ display: 'block', width: size, height: size, position: 'relative', zIndex: 1, flex: 'none' }}><Gauge tides={value} best={best} /></span>
      <p style={{ fontSize: f }}><strong>{n}</strong> {n === 1 ? t('tide', 'marea') : t('tides', 'mareas')}</p>
    </div>
  );
}

/** How many of each group there are in the level that is told here. */
const CAST = RIVER.difficulties.easy.people;
/** One group: medallion, names, what it carries and if it rows. */
export function CrewCard({ kind, r, f, k, dim = 0, mark, ring = 0 }: { kind: Kind; r: Box; f: number; k: number; dim?: number; mark?: { ok: boolean; k: number }; ring?: number }) {
  if (k <= 0.004) return null;
  const tall = r.h > r.w * 0.8, m = tall ? Math.min(r.w * 0.62, r.h * 0.5) : Math.min(r.h * 0.8, r.w * 0.36);
  return (
    <div className="cet-card" style={box(r, {
      fontSize: f, flexDirection: tall ? 'column' : 'row', justifyContent: tall ? 'center' : 'flex-start', textAlign: tall ? 'center' : 'left', gap: tall ? 8 : 18, padding: tall ? 8 : '0 20px', zIndex: 22,
      opacity: clamp01(k * 1.7) * (1 - 0.55 * dim), transform: `translateY(${(1 - easeOut(k)) * 90}px)`, boxShadow: ring > 0.02 ? `0 0 0 4px #161913, 0 0 ${40 * ring}px ${10 * ring}px rgba(255, 190, 90, .65)` : undefined,
    })}>
      <span style={{ width: m, height: m, flex: 'none', position: 'relative' }}>
        <Medallion kind={kind} />
        {mark && mark.k > 0 && <span className="cet-mark" style={{ right: -m * 0.12, bottom: -m * 0.08, width: m * 0.5, height: m * 0.5, fontSize: m * 0.34, background: mark.ok ? '#62cfbb' : '#ff7562', color: '#10201c', ...pop(mark.k, 0.3) }}>{mark.ok ? '✓' : '✕'}</span>}
      </span>
      <span><strong>{crewTitle(kind, 0, CAST[kind])}</strong><small>{crewSkill(kind, CAST[kind])}</small></span>
    </div>
  );
}
