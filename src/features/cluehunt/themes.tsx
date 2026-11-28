/* Per-pack themes: vocabulary, fonts and code-drawn SVG art. Colors come from CSS tokens (cluehunt.css,
   [data-theme=...]); here only structure. The Diwali theme keeps its webp art (art.ts). */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Bi, CheckpointIcon, HuntPack, ThemeId } from '@/lib/clueHunt/types';
import { usesFr } from '@/lib/clueHunt/progress';
import { EMBLEMS, ICON_IMG, img } from './art';

export const themeOf = (p?: { theme?: string } | null): ThemeId => (p?.theme === 'short-circuit' || p?.theme === 'cellphone-case' ? p.theme : 'diwali');

export interface ThemeCfg {
  fonts: string;
  /** What "a checkpoint is complete" is called. */
  lit: (n: number) => Bi;
  litMsg: Bi;
  feedLit: Bi;
  endTitle: Bi;
  mark: string;
  hero: Bi;
}
const gf = (q: string) => `https://fonts.googleapis.com/css2?${q}&display=swap`;
export const THEMES: Record<ThemeId, ThemeCfg> = {
  diwali: {
    fonts: '',
    lit: (n) => ({ en: n === 1 ? 'diya lit' : 'diyas lit', fr: n < 2 ? 'diya allumé' : 'diyas allumés' }),
    litMsg: { en: '🪔 Diya lit!', fr: 'Diya allumé !' },
    feedLit: { en: 'lit a diya', fr: 'a allumé un diya' },
    endTitle: { en: 'Light up the celebration', fr: 'Allumons la fête' },
    mark: '🪔',
    hero: { en: 'Diwali Treasure & Clue Hunt', fr: 'Chasse au Trésor et Énigmes' },
  },
  'short-circuit': {
    fonts: gf('family=Space+Grotesk:wght@600;700&family=Source+Serif+4:ital,wght@0,400;0,600;1,400&family=IBM+Plex+Mono:wght@500'),
    lit: (n) => ({ en: n === 1 ? 'node lit' : 'nodes lit', fr: n < 2 ? 'nœud allumé' : 'nœuds allumés' }),
    litMsg: { en: '💡 Node lit!', fr: 'Nœud allumé !' },
    feedLit: { en: 'lit a node', fr: 'a allumé un nœud' },
    endTitle: { en: 'Circuit complete!', fr: 'Circuit complet !' },
    mark: '💡',
    hero: { en: 'Treasure & Clue Hunt', fr: 'Chasse au Trésor et Énigmes' },
  },
  'cellphone-case': {
    fonts: gf('family=Instrument+Serif:ital@0;1&family=Newsreader:ital,wght@0,400;0,600;1,400&family=JetBrains+Mono:wght@400;600'),
    lit: (n) => ({ en: n === 1 ? 'chat read' : 'chats read', fr: n < 2 ? 'chat lu' : 'chats lus' }),
    litMsg: { en: '✓✓ Message read!', fr: 'Message lu !' },
    feedLit: { en: 'got the blue ticks on', fr: 'a eu les deux coches bleues pour' },
    endTitle: { en: 'Seen ✓✓', fr: 'Vu ✓✓' },
    mark: '💬',
    hero: { en: 'Treasure & Clue Hunt', fr: 'Chasse au Trésor et Énigmes' },
  },
};

/* ------------------------------------------------------------------ context: theme + language */
interface Ctx { theme: ThemeId; fr: boolean; neutral?: boolean }
const HuntCtx = createContext<Ctx>({ theme: 'diwali', fr: true });
export const useTheme = () => useContext(HuntCtx).theme;
export const useFr = () => useContext(HuntCtx).fr;
/** "English · Français" or just English, depending on the pack's languages (for aria-labels, titles). */
export function useBi() { const fr = useFr(); return (en: string, f?: string) => (fr && f ? `${en} · ${f}` : en); }

let fontUsers = new Map<string, number>();
function useThemeFonts(theme: ThemeId) {
  useEffect(() => {
    const href = THEMES[theme].fonts;
    if (!href) return;
    fontUsers.set(href, (fontUsers.get(href) ?? 0) + 1);
    let link = Array.from(document.querySelectorAll<HTMLLinkElement>('link[data-hunt-theme-fonts]')).find((l) => l.href === href);
    if (!link) { link = document.createElement('link'); link.rel = 'stylesheet'; link.href = href; link.dataset.huntThemeFonts = '1'; document.head.appendChild(link); }
    return () => { fontUsers.set(href, (fontUsers.get(href) ?? 1) - 1); };
  }, [theme]);
}

/** Root of every hunt screen: `.ch` + data-theme + language context. `pack` unknown yet -> diwali / bilingual. */
export function Shell({ pack, className = '', unknownFr = true, neutral, children, style }: { pack?: HuntPack | null; className?: string; unknownFr?: boolean; neutral?: boolean; children: ReactNode; style?: React.CSSProperties }) {
  const theme = themeOf(pack);
  const fr = neutral ? false : pack ? usesFr(pack) : unknownFr;
  useThemeFonts(theme);
  const [mode, setMode] = useState<'' | 'light' | 'dark'>(() => { try { const m = localStorage.getItem('hunt:mode'); return m === 'light' || m === 'dark' ? m : ''; } catch { return ''; } });
  const flip = () => {
    const dark = mode ? mode === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    const n = dark ? 'light' : 'dark'; setMode(n); try { localStorage.setItem('hunt:mode', n); } catch { /* ignore */ }
  };
  return (
    <HuntCtx.Provider value={{ theme, fr, neutral }}>
      <div className={`ch ${className}`} data-theme={neutral ? 'neutral' : theme} data-mode={theme === 'cellphone-case' && mode ? mode : undefined} style={style}>
        {children}
        {theme === 'cellphone-case' && <button type="button" className="ch-modebtn" onClick={flip} aria-label={fr ? 'Light / dark mode · Mode clair / sombre' : 'Light / dark mode'}>◐</button>}
      </div>
    </HuntCtx.Provider>
  );
}

/* ------------------------------------------------------------------ SVG art (viewBox 48) */
type P = { size?: number; className?: string };
const S = (props: P & { children: ReactNode; label?: string }) => (
  <svg viewBox="0 0 48 48" width={props.size ?? 48} height={props.size ?? 48} className={props.className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{props.children}</svg>
);
const ART: Record<string, (p: P) => ReactNode> = {
  'node-led': (p) => <S {...p}><circle cx="24" cy="24" r="16" /><circle cx="24" cy="24" r="7" fill="var(--ok)" stroke="none" /><path d="M24 4v4M24 40v4M4 24h4M40 24h4" /></S>,
  spark: (p) => <S {...p}>{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M24 24 24 6" stroke="var(--amber,#e0c36a)" transform={`rotate(${a} 24 24)`} />)}<circle cx="24" cy="24" r="3" fill="var(--amber,#e0c36a)" stroke="none" /></S>,
  'zigzag-arc': (p) => <S {...p}><path d="M6 36 18 18 24 28 32 10 42 30" stroke="var(--bad)" /><circle cx="6" cy="36" r="2.5" fill="currentColor" /><circle cx="42" cy="30" r="2.5" fill="currentColor" /></S>,
  'pcb-trace': (p) => <S {...p}><path d="M6 40H18L30 28H42M6 24H14L22 16H42M6 10H24L30 4" stroke="var(--accent)" /><circle cx="42" cy="28" r="3" fill="currentColor" /><circle cx="42" cy="16" r="3" fill="currentColor" /><circle cx="6" cy="40" r="3" fill="currentColor" /></S>,
  'chip-IC': (p) => <S {...p}><rect x="12" y="12" width="24" height="24" rx="3" fill="var(--accent)" fillOpacity=".25" /><circle cx="18" cy="18" r="2" fill="currentColor" stroke="none" />{[16, 24, 32].map((v) => <path key={v} d={`M${v} 12V5M${v} 36v7M12 ${v}H5M36 ${v}h7`} />)}</S>,
  screw: (p) => <S {...p}><circle cx="24" cy="24" r="16" fill="var(--accent)" fillOpacity=".25" /><path d="M14 34 34 14" /></S>,
  'smoke-puff': (p) => <S {...p}><circle cx="16" cy="32" r="8" /><circle cx="29" cy="26" r="9" /><circle cx="22" cy="14" r="6" /></S>,
  switch: (p) => <S {...p}><path d="M4 34H14M34 34H44" /><circle cx="14" cy="34" r="3" fill="currentColor" /><circle cx="34" cy="34" r="3" fill="currentColor" /><path d="M14 34 32 14" stroke="var(--ok)" /></S>,
  'chat-bubble': (p) => <S {...p}><path d="M8 10h32a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H22l-10 8v-8H8a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4Z" fill="var(--accent)" fillOpacity=".2" /></S>,
  'check-single': (p) => <S {...p}><path d="m10 25 9 9 19-20" strokeWidth="4" /></S>,
  'check-double': (p) => <S {...p}><path d="m4 26 9 8 17-20M20 30l4 4 18-21" strokeWidth="3.6" /></S>,
  'phone-frame': (p) => <S {...p}><rect x="12" y="3" width="24" height="42" rx="5" /><path d="M21 8h6" /></S>,
  'notification-banner': (p) => <S {...p}><rect x="4" y="12" width="40" height="24" rx="6" fill="var(--accent)" fillOpacity=".2" /><circle cx="14" cy="24" r="4" fill="currentColor" stroke="none" /><path d="M23 20h14M23 28h9" /></S>,
  'heart-broken': (p) => <S {...p}><path d="M24 42S5 30 5 17a9 9 0 0 1 17-4l-4 8 8 4-5 8" fill="var(--bad)" fillOpacity=".25" /><path d="M24 42S43 30 43 17a9 9 0 0 0-17-4l-4 8 8 4-5 8" /></S>,
  'heart-full': (p) => <S {...p}><path d="M24 42S5 30 5 17a9 9 0 0 1 19-3 9 9 0 0 1 19 3c0 13-19 25-19 25Z" fill="var(--accent)" /></S>,
  'screenshot-corners': (p) => <S {...p}><path d="M6 16V8a2 2 0 0 1 2-2h8M32 6h8a2 2 0 0 1 2 2v8M42 32v8a2 2 0 0 1-2 2h-8M16 42H8a2 2 0 0 1-2-2v-8" /><circle cx="24" cy="24" r="5" /></S>,
  'typing-dots': (p) => <S {...p}><rect x="4" y="14" width="40" height="20" rx="10" /><circle cx="15" cy="24" r="2.6" fill="currentColor" stroke="none" /><circle cx="24" cy="24" r="2.6" fill="currentColor" stroke="none" /><circle cx="33" cy="24" r="2.6" fill="currentColor" stroke="none" /></S>,
  'lock-screen': (p) => <S {...p}><rect x="11" y="21" width="26" height="20" rx="4" fill="var(--accent)" fillOpacity=".2" /><path d="M17 21v-5a7 7 0 0 1 14 0v5" /></S>,
};
const FALLBACK: Record<ThemeId, string[]> = {
  diwali: [],
  'short-circuit': ['node-led', 'spark', 'zigzag-arc', 'pcb-trace', 'chip-IC', 'screw', 'smoke-puff', 'switch'],
  'cellphone-case': ['chat-bubble', 'check-single', 'check-double', 'phone-frame', 'notification-banner', 'heart-broken', 'heart-full', 'screenshot-corners', 'typing-dots', 'lock-screen'],
};
export const ThemeIcon = ({ name, theme, index = 0, size = 48, className }: { name: string; theme: ThemeId; index?: number; size?: number; className?: string }) => {
  const f = FALLBACK[theme], key = ART[name] ? name : (f[index % Math.max(1, f.length)] ?? 'spark');
  return <>{ART[key]!({ size, className })}</>;
};

const CP_ORDER: Record<ThemeId, string[]> = {
  diwali: [],
  'short-circuit': ['switch', 'spark', 'chip-IC', 'zigzag-arc', 'pcb-trace', 'node-led', 'screw', 'smoke-puff'],
  'cellphone-case': ['chat-bubble', 'lock-screen', 'heart-broken', 'notification-banner', 'phone-frame', 'screenshot-corners', 'check-double', 'heart-full'],
};
/** Checkpoint icon: Diwali -> the webp; other themes -> code-drawn SVG (falls back by position). */
export function CpIcon({ icon, index, locked, size = 52 }: { icon: CheckpointIcon; index: number; locked?: boolean; size?: number }) {
  const theme = useTheme();
  const lock = locked ? { filter: 'grayscale(1) brightness(.5)', opacity: 0.7 } : undefined;
  if (theme === 'diwali') return <img className="ico" src={img(ICON_IMG[icon] ?? 'diya')} alt="" style={{ width: size, height: size, objectFit: 'contain', ...lock }} />;
  // other themes ignore the pack's placeholder icon: pick by theme + checkpoint position
  return <span className="ico ch-svgico" style={{ width: size, height: size, ...lock }}><ThemeIcon name={CP_ORDER[theme][index % CP_ORDER[theme].length] ?? ''} theme={theme} index={index} size={size} /></span>;
}

/** The "meter" per checkpoint: diya (Diwali), LED node (short-circuit), double check (cellphone). */
export function Meter({ lit, size = 44, className }: { lit: boolean; size?: number; className?: string }) {
  const theme = useTheme();
  if (theme === 'diwali') return <img src={img('diya')} alt="" aria-hidden width={size} height={size} className={`ch-flame ${lit ? 'on' : 'off'} ${className ?? ''}`} style={{ width: size, height: size * 0.82, objectFit: 'contain' }} />;
  if (theme === 'short-circuit') {
    return (
      <svg viewBox="0 0 40 40" width={size} height={size * 0.82} aria-hidden className={`ch-led ${lit ? 'on' : 'off'} ${className ?? ''}`}>
        <path d="M0 20H9M31 20h9" stroke="var(--accent)" strokeWidth="2.5" />
        <circle cx="20" cy="20" r="11" fill="none" stroke={lit ? 'var(--ok)' : 'var(--line, #2a3742)'} strokeWidth="2.5" />
        <circle cx="20" cy="20" r="6" fill={lit ? 'var(--ok)' : '#223039'} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 32" width={size} height={size * 0.67} aria-hidden className={`ch-dc ${lit ? 'on' : 'off'} ${className ?? ''}`}>
      <path d="m4 18 8 8 16-18" /><path d="m18 22 4 4 22-20" />
    </svg>
  );
}

/** Team emblem: Diwali -> webp from the Bingo; other themes -> glyph of the theme. */
export function Emb({ id, size, className = 'ch-emb', style }: { id: string; size?: number; className?: string; style?: React.CSSProperties }) {
  const theme = useTheme();
  const i = Math.max(0, EMBLEMS.findIndex((e) => e.id === id));
  const e = EMBLEMS[i]!;
  const st = size ? { width: size, height: size, ...style } : style;
  if (theme === 'diwali') return <img className={className} src={img(e.img)} alt="" style={st} />;
  return <span className={`${className} ch-embsvg`} style={st}><ThemeIcon name="" theme={theme} index={i} size={64} className="ch-embsvg-i" /></span>;
}

/** Decorative mark for the hubs/heroes. */
export function HeroMark({ size = 64 }: { size?: number }) {
  const theme = useTheme();
  if (theme === 'diwali') return <img className="orn" src={img('x_lotusorn')} alt="" />;
  return <span className="ch-heromark"><ThemeIcon name={theme === 'short-circuit' ? 'chip-IC' : 'chat-bubble'} theme={theme} size={size} /></span>;
}

/* ------------------------------------------------------------------ backdrop & effects */
const BOKEH = Array.from({ length: 16 }, (_, i) => ({ l: (i * 37 + 7) % 100, s: 10 + ((i * 13) % 26), d: 9 + ((i * 7) % 11), de: -((i * 5) % 14) }));
export function Backdrop({ lanterns = true }: { lanterns?: boolean }) {
  const theme = useTheme();
  if (useContext(HuntCtx).neutral) return null;
  if (theme === 'short-circuit') {
    return (
      <div className="ch-pcb" aria-hidden>
        <svg width="100%" height="100%" preserveAspectRatio="xMidYMid slice" viewBox="0 0 800 600">
          <defs><pattern id="pcbp" width="200" height="200" patternUnits="userSpaceOnUse">
            <path d="M0 40H60L90 70H200M0 120H40L70 150H130L160 120H200M100 0V30L130 60M30 200V170L60 140M160 200V180L180 160" stroke="#2a3742" strokeWidth="1.2" fill="none" />
            {[[0, 40], [90, 70], [0, 120], [160, 120], [100, 0], [30, 200], [160, 200]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="none" stroke="#2a3742" strokeWidth="1.2" />)}
          </pattern></defs>
          <rect width="800" height="600" fill="url(#pcbp)" />
        </svg>
        <i className="pulse a" /><i className="pulse b" /><i className="pulse c" />
      </div>
    );
  }
  if (theme === 'cellphone-case') {
    return <div className="ch-chatbg" aria-hidden><i className="b1" /><i className="b2" /><i className="b3" /><i className="b4" /></div>;
  }
  return (
    <>
      <div className="ch-bokeh" aria-hidden>{BOKEH.map((b, i) => <i key={i} style={{ left: `${b.l}%`, width: b.s, height: b.s, animationDuration: `${b.d}s`, animationDelay: `${b.de}s` } as React.CSSProperties} />)}</div>
      {lanterns && <><div className="ch-lantern l" aria-hidden><img src={img('x_lanternG')} alt="" /></div><div className="ch-lantern r" aria-hidden><img src={img('x_lanternP')} alt="" /></div></>}
    </>
  );
}

/** Feedback burst on the phone (spark / short circuit / hearts / cracked heart). Diwali has none. */
export function Fx({ fx }: { fx: { kind: 'ok' | 'bad'; n: number } | null }) {
  const theme = useTheme();
  if (!fx || theme === 'diwali') return null;
  if (theme === 'short-circuit') {
    return fx.kind === 'ok'
      ? <div key={fx.n} className="ch-fx sc-spark" aria-hidden><ThemeIcon name="spark" theme={theme} size={140} /></div>
      : <div key={fx.n} className="ch-fx sc-short" aria-hidden><ThemeIcon name="zigzag-arc" theme={theme} size={150} /><span className="sm1"><ThemeIcon name="smoke-puff" theme={theme} size={50} /></span></div>;
  }
  return fx.kind === 'ok'
    ? <div key={fx.n} className="ch-fx cp-hearts" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ left: `${18 + i * 16}%`, animationDelay: `${i * 70}ms` }}><ThemeIcon name="heart-full" theme={theme} size={36} /></span>)}</div>
    : <div key={fx.n} className="ch-fx cp-broken" aria-hidden><ThemeIcon name="heart-broken" theme={theme} size={90} /></div>;
}
