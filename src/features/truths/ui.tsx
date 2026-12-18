/* Two Truths & a Lie — shared look: deep-space background, frosted glass, neon accents.
   Truth = green, lie = red (the phone's fields and the reveal); the three voting cards use
   cyan / amber / violet so nobody reads the answer from a colour before the reveal. */
import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import '@fontsource/bungee/latin-400.css';
import '@fontsource/vt323/latin-400.css';

export const TRUTH = '#4ef28b', LIE = '#ff5b3a';
export const OPT = [
  { letter: 'A', c: '#3fd6cf', glow: 'rgba(63,214,207,.45)' },
  { letter: 'B', c: '#ffb627', glow: 'rgba(255,182,39,.45)' },
  { letter: 'C', c: '#a9b8ff', glow: 'rgba(169,184,255,.45)' },
];

/* Look: a 1950s "atomic age" broadcast. Riveted gunmetal plates, green phosphor CRT screens,
   cream poster lettering with a hard red shadow, chunky press buttons. High contrast on purpose:
   every panel is dark and opaque, so names and codes stay readable over the glowing sphere. */
export const CSS = `
.tt{font-family:Inter,ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased;color:#f4ead0;background:#0b0f0c;letter-spacing:-.005em}
.tt *{box-sizing:border-box}
.tt-space{background:radial-gradient(90% 70% at 18% 0%,rgba(255,170,60,.16),transparent 60%),radial-gradient(80% 70% at 100% 100%,rgba(40,180,150,.16),transparent 60%),radial-gradient(60% 50% at 90% 8%,rgba(255,90,58,.10),transparent 60%),#0b0f0c}
.tt-space::before{content:'';position:absolute;inset:0;pointer-events:none;opacity:.07;background-image:radial-gradient(#f4ead0 1px,transparent 1.2px);background-size:6px 6px}
.tt-stars{position:absolute;inset:0;pointer-events:none;background-image:radial-gradient(1.5px 1.5px at 20% 30%,#ffe9b880,transparent),radial-gradient(1px 1px at 70% 20%,#fff9,transparent),radial-gradient(1.2px 1.2px at 40% 80%,#ffe9b870,transparent),radial-gradient(1px 1px at 85% 65%,#fff8,transparent),radial-gradient(1.4px 1.4px at 10% 75%,#ffe9b860,transparent);background-size:340px 340px;animation:tt-drift 80s linear infinite}
.tt-scan{position:absolute;inset:0;pointer-events:none;z-index:60;background:repeating-linear-gradient(180deg,rgba(0,0,0,0) 0 2px,rgba(0,0,0,.09) 2px 3px);mix-blend-mode:multiply}
/* riveted metal plate */
.tt-glass{position:relative;border-radius:14px;color:#f4ead0;border:2px solid #575c4a;
  background:radial-gradient(circle at 10px 10px,#9aa08a 0 2.2px,#2e3229 2.6px,transparent 3.4px),radial-gradient(circle at calc(100% - 10px) 10px,#9aa08a 0 2.2px,#2e3229 2.6px,transparent 3.4px),radial-gradient(circle at 10px calc(100% - 10px),#9aa08a 0 2.2px,#2e3229 2.6px,transparent 3.4px),radial-gradient(circle at calc(100% - 10px) calc(100% - 10px),#9aa08a 0 2.2px,#2e3229 2.6px,transparent 3.4px),linear-gradient(170deg,#2d3128 0%,#1c1f19 60%,#171a15 100%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.10),inset 0 -3px 0 rgba(0,0,0,.45),0 0 0 1px #0a0c09,0 14px 34px rgba(0,0,0,.6)}
/* green phosphor screen */
.tt-crt{position:relative;border-radius:10px;color:#b6ffc8;background:radial-gradient(120% 90% at 50% 40%,#0f2a18,#06130b 70%);border:2px solid #0a0c09;box-shadow:inset 0 0 0 2px #3a3f33,inset 0 0 24px rgba(0,0,0,.85),0 1px 0 rgba(255,255,255,.08);text-shadow:0 0 6px rgba(90,255,140,.55);overflow:hidden}
.tt-crt::after{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(180deg,rgba(0,0,0,0) 0 2px,rgba(0,0,0,.28) 2px 3px),radial-gradient(120% 100% at 50% 0%,rgba(255,255,255,.07),transparent 45%)}
.tt-mono{font-family:'VT323',ui-monospace,monospace;letter-spacing:.04em}
.tt-label{font-family:'VT323',ui-monospace,monospace;font-size:19px;line-height:1;letter-spacing:.08em;text-transform:uppercase;color:#d9c79a}
.tt-btn{display:inline-flex;align-items:center;justify-content:center;gap:.55rem;border-radius:12px;font-family:'Bungee',Inter,sans-serif;font-weight:400;letter-spacing:.02em;text-transform:uppercase;border:2.5px solid #14120c;transition:transform .08s,box-shadow .08s,filter .2s;white-space:nowrap;position:relative;top:0}
.tt-btn:active:not(:disabled){transform:translateY(4px)}
.tt-btn:disabled{opacity:.45;cursor:not-allowed}
.tt-btn-main{color:#1d160a;background:linear-gradient(180deg,#ffd36b,#ffb627 55%,#f29a12);box-shadow:inset 0 2px 0 rgba(255,255,255,.55),0 5px 0 #8a5300,0 10px 22px rgba(0,0,0,.5)}
.tt-btn-main:active:not(:disabled){box-shadow:inset 0 2px 0 rgba(255,255,255,.55),0 1px 0 #8a5300}
.tt-btn-main:hover:not(:disabled){filter:brightness(1.06)}
.tt-btn-green{color:#062211;background:linear-gradient(180deg,#9dffbd,#4ef28b 55%,#25c463);box-shadow:inset 0 2px 0 rgba(255,255,255,.55),0 5px 0 #136b34,0 10px 22px rgba(0,0,0,.5)}
.tt-btn-green:active:not(:disabled){box-shadow:inset 0 2px 0 rgba(255,255,255,.55),0 1px 0 #136b34}
.tt-btn-ghost{color:#f4ead0;background:linear-gradient(180deg,#4a4f42,#33372e);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 4px 0 #15170f,0 8px 18px rgba(0,0,0,.45)}
.tt-btn-ghost:hover:not(:disabled){filter:brightness(1.12)}
.tt-btn-ghost:active:not(:disabled){box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 1px 0 #15170f}
.tt-title{font-family:'Bungee',Inter,sans-serif;font-weight:400;letter-spacing:.01em;line-height:1;text-transform:uppercase}
/* poster lettering: cream with a hard red drop and a dark outline, readable on anything */
.tt-grad{color:#f7e9c3;text-shadow:-1.5px -1.5px 0 #14120c,1.5px -1.5px 0 #14120c,-1.5px 1.5px 0 #14120c,1.5px 1.5px 0 #14120c,.09em .09em 0 #c8371f,.11em .11em 0 #14120c}
.tt-ink{text-shadow:0 2px 0 #000,0 0 14px rgba(0,0,0,.9)}
.tt-in{animation:tt-in .55s cubic-bezier(.2,.8,.2,1) both}
.tt-pop{animation:tt-pop .5s cubic-bezier(.2,1.4,.4,1) both}
.tt-card{position:relative;border-radius:16px;overflow:hidden;transform-style:preserve-3d}
.tt-card-in{animation:tt-card .7s cubic-bezier(.16,1,.3,1) both}
.tt-stamp{animation:tt-stamp .45s cubic-bezier(.2,1.6,.4,1) both}
.tt-float{animation:tt-float 5s ease-in-out infinite}
.tt-scroll{overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(244,234,208,.25) transparent}
.tt-field{width:100%;border-radius:12px;padding:14px 16px;font-size:17px;font-weight:700;color:#f4ead0;outline:none;resize:none;line-height:1.3;transition:box-shadow .2s,border-color .2s,background .2s;background:#0d130e}
.tt-field::placeholder{color:rgba(244,234,208,.4);font-weight:600}
.tt-truth{background:linear-gradient(180deg,#0f2416,#0b170e);border:2.5px solid rgba(78,242,139,.7);box-shadow:inset 0 0 18px rgba(0,0,0,.6)}
.tt-truth:focus{border-color:#4ef28b;box-shadow:inset 0 0 18px rgba(0,0,0,.6),0 0 0 4px rgba(78,242,139,.22)}
.tt-lie{background:linear-gradient(180deg,#2a120c,#1a0c08);border:2.5px solid rgba(255,91,58,.75);box-shadow:inset 0 0 18px rgba(0,0,0,.6)}
.tt-lie:focus{border-color:#ff5b3a;box-shadow:inset 0 0 18px rgba(0,0,0,.6),0 0 0 4px rgba(255,91,58,.22)}
.tt-orb{border-radius:50%;background:conic-gradient(from 0deg,#ff5b3a,#ffb627,#f9f871,#4ef28b,#3fd6cf,#a9b8ff,#ff8fb1,#ff5b3a);box-shadow:0 0 40px rgba(255,182,39,.35);animation:tt-spin 6s linear infinite}
.tt-orb::after{content:'';position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.6),rgba(255,255,255,0) 30%),radial-gradient(circle at 50% 50%,transparent 45%,rgba(5,6,10,.55) 100%)}
.tt-bubble{position:relative;background:#f7e9c3;color:#1a160d;border:2.5px solid #14120c;border-radius:14px;box-shadow:4px 4px 0 #14120c;font-weight:800;line-height:1.2}
.tt-bubble::after{content:'';position:absolute;left:-12px;bottom:16px;border:7px solid transparent;border-right:9px solid #14120c}
.tt-bubble::before{content:'';position:absolute;left:-7px;bottom:18px;border:5px solid transparent;border-right:7px solid #f7e9c3;z-index:1}
.tt-bot{animation:tt-bob 3.2s ease-in-out infinite;transform-origin:50% 100%}
.tt-bot .eye{animation:tt-blink 4.5s infinite;transform-box:fill-box;transform-origin:center}
.tt-bot .bulb{animation:tt-bulb 1.6s ease-in-out infinite}
.tt-bot .arm-wave{animation:tt-wave 1.1s ease-in-out infinite;transform-box:fill-box;transform-origin:85% 85%}
.tt-bot .arm-up{animation:tt-cheer .6s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:85% 85%}
.tt-bot .flame{animation:tt-flame .18s steps(2) infinite}
.tt-bot.excited{animation:tt-shake .22s linear infinite}
@keyframes tt-in{from{opacity:0;transform:translateY(16px) scale(.98)}to{opacity:1;transform:none}}
@keyframes tt-pop{0%{opacity:0;transform:scale(.6)}100%{opacity:1;transform:scale(1)}}
@keyframes tt-card{0%{opacity:0;transform:perspective(900px) translateY(60px) rotateX(35deg) scale(.85)}100%{opacity:1;transform:none}}
@keyframes tt-stamp{0%{opacity:0;transform:scale(2.4) rotate(-14deg)}100%{opacity:1;transform:scale(1) rotate(-8deg)}}
@keyframes tt-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes tt-spin{to{transform:rotate(360deg)}}
@keyframes tt-drift{to{background-position:340px 680px}}
@keyframes tt-pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.06);opacity:.85}}
@keyframes tt-fall{0%{transform:translate3d(0,-10vh,0) rotate(0)}100%{transform:translate3d(var(--dx),110vh,0) rotate(var(--r))}}
@keyframes tt-burst{0%{transform:scale(.4);opacity:0}30%{opacity:1}100%{transform:scale(1.6);opacity:0}}
@keyframes tt-bob{0%,100%{transform:translateY(0) rotate(-1.5deg)}50%{transform:translateY(-7px) rotate(1.5deg)}}
@keyframes tt-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@keyframes tt-bulb{0%,100%{opacity:1}50%{opacity:.45}}
@keyframes tt-wave{0%,100%{transform:rotate(0)}50%{transform:rotate(-28deg)}}
@keyframes tt-cheer{from{transform:rotate(-8deg)}to{transform:rotate(-32deg)}}
@keyframes tt-flame{0%{opacity:1}50%{opacity:.55}}
@keyframes tt-shake{0%,100%{transform:translate(0,0)}25%{transform:translate(-1.5px,1px)}75%{transform:translate(1.5px,-1px)}}
@keyframes tt-toast{0%{opacity:0;transform:translate(-50%,-20px)}12%,85%{opacity:1;transform:translate(-50%,0)}100%{opacity:0;transform:translate(-50%,-10px)}}
@media (prefers-reduced-motion:reduce){.tt *{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
`;

export function Btn({ tone = 'main', className, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'main' | 'green' | 'ghost' }) {
  return <button type="button" {...rest} className={cn('tt-btn h-12 px-5 text-[16px]', `tt-btn-${tone}`, className)}>{children}</button>;
}

/** The game's wordmark: poster lettering, with two green bulbs and one red one. */
export function Logo({ size = 44, className }: { size?: number; className?: string }) {
  return (
    <div className={cn('select-none', className)}>
      <div className="tt-title tt-grad" style={{ fontSize: size }}>Two Truths <span style={{ color: '#ffb627' }}>&amp;</span> a <span style={{ color: LIE }}>Lie</span></div>
      <div className="mt-[0.35em] flex gap-[0.35em]" aria-hidden style={{ fontSize: size * 0.24 }}>
        {[TRUTH, TRUTH, LIE].map((c, i) => <span key={i} className="h-[0.8em] w-[0.8em] rounded-full border-2 border-[#14120c]" style={{ background: `radial-gradient(circle at 35% 30%, #fff8, ${c} 45%)`, boxShadow: `0 0 10px ${c}` }} />)}
      </div>
    </div>
  );
}

export function Avatar({ name, color, size = 34, dim }: { name: string; color: string; size?: number; dim?: boolean }) {
  return (
    <span className="relative inline-grid shrink-0 place-items-center rounded-full font-black text-[#0b0b22]" aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.44, background: `radial-gradient(circle at 30% 25%, #fff9, transparent 45%), ${color}`, boxShadow: dim ? 'none' : '0 0 0 2px #14120c, 0 0 0 4px rgba(244,234,208,.35)', opacity: dim ? 0.4 : 1 }}>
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
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(0,0,0,.55)" strokeWidth={7} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={late ? LIE : color} strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - k)} style={{ transition: 'stroke-dashoffset .2s linear, stroke .3s', filter: `drop-shadow(0 0 6px ${late ? LIE : color})` }} />
      </svg>
      <span className="font-black tabular-nums" style={{ fontSize: size * 0.5, color: late ? LIE : '#f4ead0', fontFamily: 'VT323, monospace', animation: late ? 'tt-pulse 1s infinite' : undefined }}>{s}</span>
    </div>
  );
}

/** Falling confetti (podium, a correct vote). */
export function Confetti({ n = 70 }: { n?: number }) {
  const [bits] = useState(() => Array.from({ length: n }, (_, i) => ({
    left: Math.random() * 100, dx: `${(Math.random() - 0.5) * 30}vw`, r: `${(Math.random() - 0.5) * 1080}deg`,
    d: 2.6 + Math.random() * 2.6, delay: Math.random() * 1.4, w: 6 + Math.random() * 8, h: 8 + Math.random() * 12,
    c: ['#ff5b3a', '#ffb627', '#f7e9c3', '#4ef28b', '#3fd6cf', '#a9b8ff', '#ff8fb1'][i % 7],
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
      <div className="tt-scan" aria-hidden />
    </div>
  );
}
