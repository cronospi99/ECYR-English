/* Two Truths & a Lie — shared look: deep-space background, frosted glass, neon accents.
   Truth = green, lie = red (the phone's fields and the reveal); the three voting cards use
   cyan / amber / violet so nobody reads the answer from a colour before the reveal. */
import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export const TRUTH = '#2ee59d', LIE = '#ff4d6d';
export const OPT = [
  { letter: 'A', c: '#4cc9ff', glow: 'rgba(76,201,255,.45)' },
  { letter: 'B', c: '#ffb020', glow: 'rgba(255,176,32,.45)' },
  { letter: 'C', c: '#b388ff', glow: 'rgba(179,136,255,.45)' },
];

export const CSS = `
.tt{font-family:var(--font-rounded,ui-rounded,'SF Pro Rounded',Inter,system-ui,sans-serif);-webkit-font-smoothing:antialiased;color:#f4f2ff;background:#05061a;letter-spacing:-.01em}
.tt *{box-sizing:border-box}
.tt-space{background:radial-gradient(120% 80% at 15% 0%,rgba(120,60,255,.35),transparent 55%),radial-gradient(90% 70% at 100% 100%,rgba(0,170,255,.28),transparent 55%),radial-gradient(70% 60% at 85% 10%,rgba(255,60,160,.22),transparent 60%),#05061a}
.tt-stars{position:absolute;inset:0;pointer-events:none;background-image:radial-gradient(1.5px 1.5px at 20% 30%,#fff8,transparent),radial-gradient(1px 1px at 70% 20%,#fff9,transparent),radial-gradient(1.2px 1.2px at 40% 80%,#fff7,transparent),radial-gradient(1px 1px at 85% 65%,#fff8,transparent),radial-gradient(1.4px 1.4px at 10% 75%,#fff6,transparent),radial-gradient(1px 1px at 55% 50%,#fff5,transparent);background-size:340px 340px;animation:tt-drift 80s linear infinite}
.tt-glass{background:linear-gradient(160deg,rgba(255,255,255,.10),rgba(255,255,255,.035));backdrop-filter:blur(18px) saturate(1.3);-webkit-backdrop-filter:blur(18px) saturate(1.3);border:1px solid rgba(255,255,255,.13);box-shadow:0 20px 50px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.14);border-radius:26px}
.tt-btn{display:inline-flex;align-items:center;justify-content:center;gap:.55rem;border-radius:18px;font-weight:800;letter-spacing:-.01em;transition:transform .12s cubic-bezier(.2,.8,.2,1),filter .2s,box-shadow .2s;white-space:nowrap}
.tt-btn:active:not(:disabled){transform:scale(.965)}
.tt-btn:disabled{opacity:.45;cursor:not-allowed}
.tt-btn-main{color:#fff;background:linear-gradient(135deg,#7c4dff 0%,#e040fb 55%,#ff4d8d 100%);box-shadow:0 10px 30px rgba(224,64,251,.38),inset 0 1px 0 rgba(255,255,255,.35)}
.tt-btn-main:hover:not(:disabled){filter:brightness(1.08);box-shadow:0 14px 38px rgba(224,64,251,.5),inset 0 1px 0 rgba(255,255,255,.35)}
.tt-btn-green{color:#032217;background:linear-gradient(135deg,#7dffc4,#2ee59d);box-shadow:0 10px 28px rgba(46,229,157,.35),inset 0 1px 0 rgba(255,255,255,.5)}
.tt-btn-ghost{color:#fff;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.14)}
.tt-btn-ghost:hover:not(:disabled){background:rgba(255,255,255,.15)}
.tt-title{font-weight:900;letter-spacing:-.035em;line-height:.95}
.tt-grad{background:linear-gradient(100deg,#fff 0%,#d6c8ff 40%,#ffb3d9 70%,#fff 100%);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:tt-shine 6s ease-in-out infinite}
.tt-in{animation:tt-in .55s cubic-bezier(.2,.8,.2,1) both}
.tt-pop{animation:tt-pop .5s cubic-bezier(.2,1.4,.4,1) both}
.tt-card{position:relative;border-radius:28px;overflow:hidden;transform-style:preserve-3d}
.tt-card-in{animation:tt-card .7s cubic-bezier(.16,1,.3,1) both}
.tt-stamp{animation:tt-stamp .45s cubic-bezier(.2,1.6,.4,1) both}
.tt-float{animation:tt-float 5s ease-in-out infinite}
.tt-scroll{overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.2) transparent}
.tt-field{width:100%;border-radius:18px;padding:14px 16px;font-size:17px;font-weight:700;color:#fff;outline:none;resize:none;line-height:1.3;transition:box-shadow .2s,border-color .2s,background .2s}
.tt-field::placeholder{color:rgba(255,255,255,.38);font-weight:600}
.tt-truth{background:linear-gradient(160deg,rgba(46,229,157,.16),rgba(46,229,157,.06));border:2px solid rgba(46,229,157,.55)}
.tt-truth:focus{border-color:#2ee59d;box-shadow:0 0 0 4px rgba(46,229,157,.22),0 0 24px rgba(46,229,157,.25)}
.tt-lie{background:linear-gradient(160deg,rgba(255,77,109,.17),rgba(255,77,109,.06));border:2px solid rgba(255,77,109,.6)}
.tt-lie:focus{border-color:#ff4d6d;box-shadow:0 0 0 4px rgba(255,77,109,.22),0 0 24px rgba(255,77,109,.25)}
.tt-orb{border-radius:50%;background:conic-gradient(from 0deg,#ff4d8d,#ffb020,#f9f871,#3ddc97,#4cc9ff,#a66bff,#ff5ec4,#ff4d8d);filter:saturate(1.2);box-shadow:0 0 60px rgba(166,107,255,.6),0 0 140px rgba(76,201,255,.35);animation:tt-spin 6s linear infinite}
.tt-orb::after{content:'';position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.85),rgba(255,255,255,0) 30%),radial-gradient(circle at 50% 50%,transparent 45%,rgba(5,6,26,.55) 100%)}
@keyframes tt-in{from{opacity:0;transform:translateY(16px) scale(.98)}to{opacity:1;transform:none}}
@keyframes tt-pop{0%{opacity:0;transform:scale(.6)}100%{opacity:1;transform:scale(1)}}
@keyframes tt-card{0%{opacity:0;transform:perspective(900px) translateY(60px) rotateX(35deg) scale(.85)}100%{opacity:1;transform:none}}
@keyframes tt-stamp{0%{opacity:0;transform:scale(2.4) rotate(-14deg)}100%{opacity:1;transform:scale(1) rotate(-8deg)}}
@keyframes tt-shine{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
@keyframes tt-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes tt-spin{to{transform:rotate(360deg)}}
@keyframes tt-drift{to{background-position:340px 680px}}
@keyframes tt-pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.06);opacity:.85}}
@keyframes tt-fall{0%{transform:translate3d(0,-10vh,0) rotate(0)}100%{transform:translate3d(var(--dx),110vh,0) rotate(var(--r))}}
@keyframes tt-burst{0%{transform:scale(.4);opacity:0}30%{opacity:1}100%{transform:scale(1.6);opacity:0}}
@media (prefers-reduced-motion:reduce){.tt *{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
`;

export function Btn({ tone = 'main', className, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'main' | 'green' | 'ghost' }) {
  return <button type="button" {...rest} className={cn('tt-btn h-12 px-5 text-[16px]', `tt-btn-${tone}`, className)}>{children}</button>;
}

/** The game's wordmark: two green pills and one red one under the title. */
export function Logo({ size = 44, className }: { size?: number; className?: string }) {
  return (
    <div className={cn('select-none', className)}>
      <div className="tt-title tt-grad" style={{ fontSize: size }}>Two Truths <span style={{ opacity: 0.6 }}>&amp;</span> a Lie</div>
      <div className="mt-[0.35em] flex gap-[0.3em]" aria-hidden style={{ fontSize: size * 0.24 }}>
        <span className="h-[0.7em] w-[2.6em] rounded-full" style={{ background: TRUTH, boxShadow: `0 0 14px ${TRUTH}` }} />
        <span className="h-[0.7em] w-[2.6em] rounded-full" style={{ background: TRUTH, boxShadow: `0 0 14px ${TRUTH}` }} />
        <span className="h-[0.7em] w-[2.6em] rounded-full" style={{ background: LIE, boxShadow: `0 0 14px ${LIE}` }} />
      </div>
    </div>
  );
}

export function Avatar({ name, color, size = 34, dim }: { name: string; color: string; size?: number; dim?: boolean }) {
  return (
    <span className="relative inline-grid shrink-0 place-items-center rounded-full font-black text-[#0b0b22]" aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.44, background: `radial-gradient(circle at 30% 25%, #fff9, transparent 45%), ${color}`, boxShadow: dim ? 'none' : `0 0 0 2px rgba(255,255,255,.18), 0 0 16px ${color}88`, opacity: dim ? 0.4 : 1 }}>
      {(name.trim()[0] ?? '?').toUpperCase()}
    </span>
  );
}

/** Seconds ring for the vote. */
export function Ring({ ms, total, size = 92, color = '#fff' }: { ms: number; total: number; size?: number; color?: string }) {
  const s = Math.ceil(ms / 1000), k = total > 0 ? Math.max(0, Math.min(1, ms / total)) : 0, r = size / 2 - 7, c = 2 * Math.PI * r;
  const late = s <= 5;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }} role="timer" aria-label={`${s}`}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.12)" strokeWidth={7} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={late ? LIE : color} strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - k)} style={{ transition: 'stroke-dashoffset .2s linear, stroke .3s', filter: `drop-shadow(0 0 6px ${late ? LIE : color})` }} />
      </svg>
      <span className="font-black tabular-nums" style={{ fontSize: size * 0.36, color: late ? LIE : '#fff', animation: late ? 'tt-pulse 1s infinite' : undefined }}>{s}</span>
    </div>
  );
}

/** Falling confetti (podium, a correct vote). */
export function Confetti({ n = 70 }: { n?: number }) {
  const [bits] = useState(() => Array.from({ length: n }, (_, i) => ({
    left: Math.random() * 100, dx: `${(Math.random() - 0.5) * 30}vw`, r: `${(Math.random() - 0.5) * 1080}deg`,
    d: 2.6 + Math.random() * 2.6, delay: Math.random() * 1.4, w: 6 + Math.random() * 8, h: 8 + Math.random() * 12,
    c: ['#ff4d8d', '#ffb020', '#f9f871', '#2ee59d', '#4cc9ff', '#b388ff', '#ff5ec4'][i % 7],
  })));
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden>
      {bits.map((b, i) => <span key={i} className="absolute top-0 rounded-[2px]" style={{ left: `${b.left}%`, width: b.w, height: b.h, background: b.c, ['--dx' as string]: b.dx, ['--r' as string]: b.r, animation: `tt-fall ${b.d}s cubic-bezier(.25,.5,.5,1) ${b.delay}s both` }} />)}
    </div>
  );
}

/** Re-render every `ms` while mounted (count-downs). */
export function useTicker(ms = 200, on = true) {
  const [, f] = useState(0);
  useEffect(() => { if (!on) return; const id = setInterval(() => f((n) => n + 1), ms); return () => clearInterval(id); }, [ms, on]);
}

export function Shell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('tt tt-space relative h-dvh w-full overflow-hidden', className)}>
      <style>{CSS}</style>
      <div className="tt-stars" />
      {children}
    </div>
  );
}
