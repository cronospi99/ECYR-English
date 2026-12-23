import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Expand, ExternalLink, LayoutGrid, Minus, RotateCw, Shrink } from 'lucide-react';
import { Spinner } from '@/components/ui/Misc';
import { cn } from '@/lib/cn';
import { track, setActiveFeature, clearActiveFeature } from '@/lib/usage';
import { featureForModuleSrc } from '@/lib/usageFeatures';
import { watchFrame } from '@/lib/errorLog';

/**
 * Full-viewport player for the legacy interactive modules (served from
 * /public as same-origin pages). A floating glass bar keeps the platform's
 * navigation one tap away without stealing space from the game.
 */
/** Class mode in embedded games (Taxi Rush) talks to the platform's relay: hand them its URL. */
function withRelay(src: string): string {
  const relay = (import.meta.env.VITE_RELAY_URL as string | undefined)?.trim();
  if (!relay || !src.includes('/modules/') || /[?&]relay=/.test(src)) return src;
  return src + (src.includes('?') ? '&' : '?') + 'relay=' + encodeURIComponent(relay);
}

export function ModuleFrame({
  src,
  title,
  backTo,
  accent = 'var(--blue)',
  immersive = false,
  landscape = false,
  onGameMessage,
  onTutorial,
  postRef,
}: {
  src: string;
  title: string;
  backTo: string;
  accent?: string;
  /** Games draw their own "back to Games" and full-screen buttons: no platform bar over them. */
  immersive?: boolean;
  /** Built as a 16:9 stage (projector games, the books): on a phone held upright it turns sideways to fill the screen. */
  landscape?: boolean;
  /** Live class games (Taxi Rush LIVE): messages the game sends with `source: 'ecyr-taxi-live'` (same origin only). */
  onGameMessage?: (data: Record<string, unknown>) => void;
  /** The game's "Show tutorial" button: what it sent, and what to call when the tutorial closes. */
  onTutorial?: (data: Record<string, unknown>, closed: () => void) => void;
  /** Filled with a function that posts a message to the game (`{ source: 'ecyr-taxi-live', ... }`); null while unmounted. */
  postRef?: React.MutableRefObject<((msg: Record<string, unknown>) => void) | null>;
}) {
  const navigate = useNavigate();
  const frame = useRef<HTMLIFrameElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  // Error log: errors inside the game (same origin) are reported like the app's own.
  const unwatch = useRef<() => void>(() => {});
  useEffect(() => () => unwatch.current(), []);
  const [full, setFull] = useState(false);
  // The bar tucks itself away so it never covers the module's own header.
  const [collapsed, setCollapsed] = useState(false);
  // Usage stats: the module was opened, and its visible time counts for it (no need to touch each game).
  useEffect(() => {
    const feature = featureForModuleSrc(src);
    if (!feature) return;
    track(feature, 'open');
    setActiveFeature(feature);
    return () => clearActiveFeature(feature);
  }, [src]);

  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => setCollapsed(true), 3500);
    return () => clearTimeout(t);
  }, [loaded]);

  useEffect(() => {
    window.dispatchEvent(new Event('app:ready'));
    document.title = `${title} · ECYR English`;
    const onFs = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.title = 'ECYR English';
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, [title]);

  // A game asks to leave through its own back button (public/modules/_bridge/ecyr-fx.js), to open
  // another page of the platform (`navigate`), or, in the live class games, talks to the page.
  const onGameMsg = useRef(onGameMessage);
  onGameMsg.current = onGameMessage;
  const onTut = useRef(onTutorial);
  onTut.current = onTutorial;
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const d = e.data as { source?: string; type?: string; to?: unknown } | null;
      if (d?.source === 'ecyr-taxi-live') { onGameMsg.current?.(d as Record<string, unknown>); return; }
      if (d?.source !== 'ecyr-game') return;
      if (d.type === 'navigate' && typeof d.to === 'string' && /^\/[a-z0-9/_-]*$/i.test(d.to)) {
        if (document.fullscreenElement) void document.exitFullscreen();
        navigate(d.to);
        return;
      }
      if (d.type === 'tutorial') {
        onTut.current?.(d as Record<string, unknown>, () => {
          frame.current?.focus();
          frame.current?.contentWindow?.postMessage({ source: 'ecyr-app', type: 'tutorial-closed' }, window.location.origin);
        });
        return;
      }
      if (d.type !== 'exit') return;
      if (document.fullscreenElement) void document.exitFullscreen();
      navigate(backTo);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [navigate, backTo]);
  useEffect(() => {
    if (!postRef) return;
    postRef.current = (msg) => { try { frame.current?.contentWindow?.postMessage({ source: 'ecyr-taxi-live', ...msg }, window.location.origin); } catch { /* ignore */ } };
    return () => { postRef.current = null; };
  }, [postRef]);

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void shell.current?.requestFullscreen?.();
  };

  return (
    <div ref={shell} className="fixed inset-0 overflow-hidden bg-black">
      {!loaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/80">
          <Spinner className="h-8 w-8" />
          <span className="text-[15px]">Loading {title}…</span>
        </div>
      )}
      <iframe
        ref={frame}
        src={withRelay(src)}
        title={title}
        onLoad={() => {
          setLoaded(true);
          unwatch.current();
          unwatch.current = watchFrame(frame.current, src.split(/[?#]/)[0]!.replace(/^\/modules\//, ''));
        }}
        allow="microphone; autoplay; fullscreen; clipboard-write; speaker-selection"
        className={cn('h-full w-full border-0 transition-opacity duration-500', landscape && 'frame-landscape', loaded ? 'opacity-100' : 'opacity-0')}
      />
      {immersive ? null : collapsed ? (
        <FloatingHandle onOpen={() => setCollapsed(false)} />
      ) : (
        <div className="pb-safe pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-4">
          <div className="material-strong pointer-events-auto flex items-center gap-1 rounded-full p-1 shadow-float">
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(backTo))}
              className="text-label flex h-9 items-center gap-0.5 rounded-full pr-3 pl-1.5 text-[15px] font-semibold hover:bg-fill-2"
            >
              <ChevronLeft size={22} strokeWidth={2.5} /> Exit
            </button>
            <span className="bg-separator h-5 w-px" />
            <span className="flex items-center gap-2 px-3 text-[14px] font-semibold">
              <span className="h-2 w-2 rounded-full" style={{ background: accent }} />
              <span className="max-w-[34vw] truncate">{title}</span>
            </span>
            <span className="bg-separator h-5 w-px" />
            <IconBtn label="Reload" onClick={() => frame.current?.contentWindow?.location.reload()}>
              <RotateCw size={17} />
            </IconBtn>
            <IconBtn label={full ? 'Exit full screen' : 'Full screen'} onClick={toggleFull}>
              {full ? <Shrink size={17} /> : <Expand size={17} />}
            </IconBtn>
            <IconBtn label="Open in a new tab" onClick={() => window.open(src, '_blank', 'noopener')}>
              <ExternalLink size={17} />
            </IconBtn>
            <IconBtn label="Hide controls" onClick={() => setCollapsed(true)}>
              <Minus size={17} />
            </IconBtn>
          </div>
        </div>
      )}
    </div>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="text-label flex h-9 w-9 items-center justify-center rounded-full hover:bg-fill-2">
      {children}
    </button>
  );
}

/**
 * Small draggable handle shown while the controls are tucked away. It starts
 * on the right edge (the area these modules use least); drag it anywhere, tap
 * to bring the controls back. Its position is remembered per browser.
 */
function FloatingHandle({ onOpen }: { onOpen: () => void }) {
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ecyr:handle') ?? 'null') as { x: number; y: number } | null;
      if (saved) return saved;
    } catch {
      /* ignore */
    }
    return { x: window.innerWidth - 52, y: Math.round(window.innerHeight / 2) - 22 };
  });
  const drag = useRef<{ dx: number; dy: number; moved: boolean } | null>(null);
  const clamp = (x: number, y: number) => ({
    x: Math.min(window.innerWidth - 48, Math.max(4, x)),
    y: Math.min(window.innerHeight - 48, Math.max(4, y)),
  });
  return (
    <button
      type="button"
      aria-label="Show controls"
      title="Show controls (drag to move)"
      style={{ left: clamp(pos.x, pos.y).x, top: clamp(pos.x, pos.y).y }}
      className="material-strong text-label absolute flex h-11 w-11 touch-none items-center justify-center rounded-full opacity-70 shadow-float transition-opacity hover:opacity-100"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y, moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const next = clamp(e.clientX - d.dx, e.clientY - d.dy);
        if (Math.abs(next.x - pos.x) + Math.abs(next.y - pos.y) > 3) d.moved = true;
        setPos(next);
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (d?.moved) {
          try {
            localStorage.setItem('ecyr:handle', JSON.stringify(pos));
          } catch {
            /* ignore */
          }
        } else onOpen();
      }}
    >
      <LayoutGrid size={19} />
    </button>
  );
}
