import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

/** Loads a Google Fonts stylesheet only while a screen that needs it is open. */
export function useFonts(id: string, href: string) {
  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>(`link[data-ev-font="${id}"]`);
    if (!link) { link = document.createElement('link'); link.rel = 'stylesheet'; link.href = href; link.dataset.evFont = id; document.head.appendChild(link); }
  }, [id, href]);
}
export const FONTS_MENU = 'https://fonts.googleapis.com/css2?family=Chango&family=Fredoka:wght@500;600;700&family=Special+Elite&display=swap';
export const FONTS_ROYAL = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Chango&display=swap';
export const FONTS_DIWALI = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,700;0,9..144,800;1,9..144,500&family=Barlow:wght@400;500;600;700&family=Chango&display=swap';

export function useAppReady() { useEffect(() => { requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready'))); }, []); }

export function useLive(o: { subscribe: (f: () => void) => () => void } | null | undefined) {
  const v = useRef(0);
  useSyncExternalStore((f) => (o ? o.subscribe(() => { v.current++; f(); }) : () => {}), () => v.current);
}
export function useTick(ms = 500) { const [, s] = useState(0); useEffect(() => { const i = setInterval(() => s((n) => n + 1), ms); return () => clearInterval(i); }, [ms]); }

const RM = '(prefers-reduced-motion: reduce)';
export function usePrefersReduced() {
  return useSyncExternalStore(
    (f) => { const m = window.matchMedia(RM); m.addEventListener('change', f); return () => m.removeEventListener('change', f); },
    () => window.matchMedia(RM).matches,
    () => false,
  );
}

/** Text that types itself (25 ms/char). Instant with reduced motion. */
export function useTyped(text: string, ms = 25) {
  const reduced = usePrefersReduced();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduced) return;
    setN(0);
    let i = 0;
    const t = setInterval(() => { i++; setN(i); if (i >= text.length) clearInterval(t); }, ms);
    return () => clearInterval(t);
  }, [text, ms, reduced]);
  return reduced ? text : text.slice(0, n);
}

const CONF = ['#C4412F', '#E8B93C', '#5B7C99', '#6E9C8F', '#FBF6E6'];
/** One-shot confetti burst on a fixed canvas (rectangles and streamers). Nothing with reduced motion. */
export function Confetti({ count = 40, seconds = 4, colors = CONF, burst = false }: { count?: number; seconds?: number; colors?: string[]; burst?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReduced();
  const cols = useRef(colors);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || reduced) return;
    const c = cv.getContext('2d')!;
    const W = (cv.width = window.innerWidth), H = (cv.height = window.innerHeight);
    const ps = Array.from({ length: count }, (_, i) => ({
      x: burst ? W / 2 + (Math.random() - 0.5) * 200 : Math.random() * W, y: burst ? H * 0.55 : -20 - Math.random() * H * 0.4,
      vx: burst ? (Math.random() - 0.5) * 900 : (Math.random() - 0.5) * 60, vy: burst ? -300 - Math.random() * 700 : 120 + Math.random() * 160,
      w: 10, h: i % 3 === 0 ? 26 : 18, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 9, col: cols.current[i % cols.current.length]!,
    }));
    let raf = 0, last = performance.now(); const t0 = last;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      c.clearRect(0, 0, W, H);
      for (const p of ps) {
        if (burst) { p.vy += 900 * dt; p.vx *= 0.99; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        c.save(); c.translate(p.x, p.y); c.rotate(Math.floor(p.rot * 4) / 4 * 1.2); c.scale(Math.cos(p.rot * 2) * 0.6 + 0.4, 1);
        c.fillStyle = p.col; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.strokeStyle = '#14100C'; c.lineWidth = 1.5; c.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
        c.restore();
      }
      if (now - t0 < seconds * 1000) raf = requestAnimationFrame(frame); else c.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [count, seconds, burst, reduced]);
  return <canvas ref={ref} aria-hidden style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 60 }} />;
}
