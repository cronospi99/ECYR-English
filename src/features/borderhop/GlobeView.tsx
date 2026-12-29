/**
 * Border Hop — el planeta dentro de la pantalla de juego: planeta 3D (o mapa plano si no hay WebGL), burbuja del último país,
 * brújula y nombre de los países ya revelados al pasar el cursor (o con toque largo). Lo usan las rutas y el modo "Travel rules".
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { usePrefersReduced } from '@/features/events/ui';
import { t } from '@/lib/gameLang';
import { useRetry3d } from '@/lib/graphics';
import { BY_CODE, countryAt, type World } from './graph';
import { MODAL_ONLY } from './data/links';
import { MODAL_BY_CODE } from './data/modals';
import type { Mark } from './game';
import type { Globe, GlobeLink, PinPos } from './globe';

const isMobile = () => typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

/** Países que se pueden nombrar: los del juego y los que solo salen en "Travel rules". */
export function countryName(code: string): { name: string; es: string } | null {
  const c = BY_CODE.get(code);
  if (c) return { name: c.name, es: c.es };
  const m = MODAL_BY_CODE.get(code);
  return m ? { name: m.name, es: m.nameEs } : null;
}

/** Función de prueba: dónde se ve un país en pantalla (px de la ventana). Solo se usa desde scripts/test-border-hop-ui.mjs. */
export type LocateFn = (code: string) => { x: number; y: number; front: boolean } | null;

export interface Pin { code: string; node: ReactNode }

export function GlobeView({ world, marks, newest, links, focus, pin, reveal, onPick, unknown }: {
  world: World; marks: ReadonlyMap<string, Mark>; newest: string | null; links: readonly GlobeLink[]; focus: string[]; pin: Pin | null;
  /** Países ya revelados: solo ellos muestran su nombre al pasar el cursor. */
  reveal: ReadonlySet<string>;
  /** Clic o toque sobre un país revelado: abre su ficha. */
  onPick?: (code: string) => void;
  /** Un toque sobre un país todavía oculto responde "Not discovered yet" (sin decir cuál es). */
  unknown?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const pinEl = useRef<HTMLDivElement | null>(null);
  // last place seen for the current country, so the bubble can be placed again whenever it mounts or changes size
  // (the planet only reports positions while it moves, and a still planet must not leave the bubble hidden)
  const pinLast = useRef<{ code: string; p: PinPos | null } | null>(null);
  const pinNow = useRef<string | null>(null);
  pinNow.current = pin?.code ?? null;
  const pinRO = useRef<ResizeObserver | null>(null);
  const pinRef = useCallback((el: HTMLDivElement | null) => {
    pinEl.current = el;
    pinRO.current?.disconnect();
    pinRO.current = null;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const again = () => {
      const last = pinLast.current;
      if (last && last.code === pinNow.current && box.current && pinEl.current) placePin(box.current, pinEl.current, last.p);
    };
    pinRO.current = new ResizeObserver(again);
    pinRO.current.observe(el);
    if (box.current) pinRO.current.observe(box.current);
  }, []);
  useEffect(() => () => pinRO.current?.disconnect(), []);
  const globe = useRef<Globe | null>(null);
  const flat = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReduced();
  const [mode, setMode] = useState<'loading' | '3d' | '2d'>('loading');
  const { boot, again } = useRetry3d();
  const latest = useRef({ marks, newest, links, focus });
  latest.current = { marks, newest, links, focus };
  const focusKey = focus.join(',');

  useEffect(() => {
    let alive = true;
    import('./globe')
      .then(({ Globe }) => {
        if (!alive || !host.current) return;
        try {
          const g = new Globe(host.current, world, { lite: isMobile(), reduced });
          globe.current = g;
          const l = latest.current;
          g.setMarks(l.marks, l.newest, l.links);
          g.focus(l.focus);
          setMode('3d');
        } catch {
          setMode('2d'); // the flat map meanwhile
          again();
        }
      })
      .catch(() => { if (alive) { setMode('2d'); again(); } });
    return () => { alive = false; globe.current?.dispose(); globe.current = null; };
  }, [world, boot]); // eslint-disable-line react-hooks/exhaustive-deps

  // a new route: look at both ends again
  useEffect(() => { if (mode === '3d') globe.current?.focus(focusKey.split(',')); }, [focusKey, mode]);

  useEffect(() => {
    if (mode === '3d' && globe.current) {
      globe.current.setMarks(marks, newest, links);
      if (newest) globe.current.focus([...focus, newest]);
    }
    if (mode === '2d' && flat.current) import('./globe').then(({ paintMap }) => flat.current && paintMap(flat.current, world, marks, newest));
  }, [mode, marks, newest, links]); // eslint-disable-line react-hooks/exhaustive-deps

  // the bubble follows its country while the planet turns; on the far side it waits at the bottom of the view
  const pinCode = pin?.code ?? null;
  useEffect(() => {
    if (!pinCode) return;
    const place = (p: PinPos | null) => {
      pinLast.current = { code: pinCode, p };
      if (box.current && pinEl.current) placePin(box.current, pinEl.current, p);
    };
    if (mode === '3d' && globe.current) {
      const g = globe.current;
      g.track(pinCode, place);
      return () => g.track(null);
    }
    // flat map (no WebGL): same projection as paintMap, drawn with object-fit: contain
    const flatPos = (): PinPos | null => {
      const a = world.anchor.get(pinCode), el = box.current;
      if (mode !== '2d' || !a || !el) return null;
      const w = el.clientWidth, h = el.clientHeight, dw = Math.min(w, h * 2), dh = dw / 2;
      return { x: (w - dw) / 2 + ((a[0] + 180) / 360) * dw, y: (h - dh) / 2 + ((90 - a[1]) / 180) * dh, front: true };
    };
    const f = () => place(flatPos());
    f();
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, [pinCode, mode, world]);

  // compass: back to the route, north up and the normal distance; it sits in the lower right corner of the free planet area
  const compass = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = compass.current, hostEl = box.current;
    if (mode !== '3d' || !el || !hostEl) return;
    const put = () => {
      const { top0, bottom0 } = safeBand(hostEl);
      el.style.top = `${Math.max(top0, bottom0 - el.offsetHeight)}px`;
    };
    put();
    const ro = new ResizeObserver(put);
    ro.observe(hostEl);
    const play = hostEl.closest('.bx-play');
    for (const sel of ['.bx-side', '.bx-legend-bar', '.bx-hud']) { const n = play?.querySelector(sel); if (n) ro.observe(n); }
    return () => ro.disconnect();
  }, [mode]);
  const recenter = () => {
    const codes = [...focus, ...[...marks].filter(([, m]) => m !== 'gray').map(([c]) => c)];
    globe.current?.focus([...new Set(codes)]);
  };

  // ---- name of a revealed country under the cursor (hover), or after a long press / tap on touch screens
  /* code null = a country that has not been discovered */
  const [tip, setTip] = useState<{ code: string | null; x: number; y: number } | null>(null);
  const latestPick = useRef({ reveal, onPick, mode });
  latestPick.current = { reveal, onPick, mode };
  const downAt = useRef<{ id: number; x: number; y: number; t: number; touch: boolean; held: boolean } | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moveRaf = useRef(0);
  const clearTimers = () => { if (holdTimer.current) clearTimeout(holdTimer.current); holdTimer.current = null; };
  useEffect(() => () => { clearTimers(); if (tipTimer.current) clearTimeout(tipTimer.current); cancelAnimationFrame(moveRaf.current); }, []);

  /** Country of the game under a screen point, revealed or not, or null (sea, back of the planet). */
  const countryUnder = useCallback((cx: number, cy: number): string | null => {
    const el = box.current;
    const { reveal: rv, mode: md } = latestPick.current;
    if (!el) return null;
    let ll: [number, number] | null = null;
    const r = el.getBoundingClientRect();
    if (md === '3d') ll = globe.current?.lngLatAt(cx, cy) ?? null;
    else if (md === '2d') {
      // flat map: object-fit contain, 2:1
      const w = r.width, h = r.height, dw = Math.min(w, h * 2), dh = dw / 2;
      const x = cx - r.left - (w - dw) / 2, y = cy - r.top - (h - dh) / 2;
      if (x >= 0 && y >= 0 && x <= dw && y <= dh) ll = [(x / dw) * 360 - 180, 90 - (y / dh) * 180];
    }
    if (!ll) return null;
    return countryAt(world, ll[0], ll[1], Object.keys(MODAL_ONLY).filter((c) => rv.has(c)));
  }, [world]);
  /** Revealed country under a screen point, or null (sea, hidden country, back of the planet). */
  const revealedAt = useCallback((cx: number, cy: number): string | null => {
    const code = countryUnder(cx, cy);
    return code && latestPick.current.reveal.has(code) ? code : null;
  }, [countryUnder]);

  const showTip = (code: string | null, cx: number, cy: number, ms = 0) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setTip({ code, x: Math.min(Math.max(cx - r.left, 70), r.width - 70), y: cy - r.top });
    if (tipTimer.current) clearTimeout(tipTimer.current);
    if (ms) tipTimer.current = setTimeout(() => setTip(null), ms);
  };
  const skip = (e: ReactPointerEvent) => !!(e.target as HTMLElement).closest('.bx-pin, .bx-compass');

  const onDown = (e: ReactPointerEvent) => {
    if (skip(e)) return;
    const touch = e.pointerType !== 'mouse';
    if (!touch) setTip(null);
    // a second finger (pinch) cancels everything
    if (downAt.current && downAt.current.id !== e.pointerId) { clearTimers(); downAt.current = null; return; }
    const d = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), touch, held: false };
    downAt.current = d;
    clearTimers();
    if (touch) holdTimer.current = setTimeout(() => {
      if (downAt.current !== d) return;
      const c = revealedAt(d.x, d.y);
      if (c) { d.held = true; showTip(c, d.x, d.y, 3000); }
    }, 450);
  };
  const onMove = (e: ReactPointerEvent) => {
    const d = downAt.current;
    if (d && d.id === e.pointerId && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) { clearTimers(); downAt.current = { ...d, t: -1e9 }; if (!d.touch) setTip(null); }
    if (e.pointerType !== 'mouse' || e.buttons || skip(e)) { if (e.pointerType === 'mouse' && e.buttons) setTip(null); return; }
    const x = e.clientX, y = e.clientY;
    cancelAnimationFrame(moveRaf.current);
    moveRaf.current = requestAnimationFrame(() => {
      const c = revealedAt(x, y);
      if (c) showTip(c, x, y); else setTip(null);
      if (box.current) box.current.style.cursor = c && latestPick.current.onPick ? 'pointer' : '';
    });
  };
  const onUp = (e: ReactPointerEvent) => {
    clearTimers();
    cancelAnimationFrame(moveRaf.current); // a hover still waiting for its frame must not erase the answer to this tap
    const d = downAt.current;
    downAt.current = null;
    if (!d || d.id !== e.pointerId || skip(e)) return;
    if (d.held) return;
    if (performance.now() - d.t > 500 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
    const c = revealedAt(e.clientX, e.clientY);
    if (!c) {
      if (unknown && countryUnder(e.clientX, e.clientY)) showTip(null, e.clientX, e.clientY, 1800);
      else if (d.touch) setTip(null);
      return;
    }
    if (latestPick.current.onPick) { setTip(null); latestPick.current.onPick(c); }
    else if (d.touch) showTip(c, e.clientX, e.clientY, 2600);
  };
  // a finger that lifts also "leaves": its tooltip stays until its timer ends; only the mouse leaving hides it
  const onLeave = (e: ReactPointerEvent) => { clearTimers(); cancelAnimationFrame(moveRaf.current); if (e.pointerType === 'mouse') setTip(null); };
  // a card or overlay opens on top: no stale tooltip
  useEffect(() => { setTip(null); }, [reveal]);

  // test hook: where a country is on screen (window px)
  useEffect(() => {
    const el = box.current as (HTMLDivElement & { __locate?: LocateFn }) | null;
    if (!el) return;
    el.__locate = (code) => {
      const r = el.getBoundingClientRect();
      if (mode === '3d' && globe.current) { const p = globe.current.project(code); return p && { x: r.left + p.x, y: r.top + p.y, front: p.front }; }
      const a = world.anchor.get(code);
      if (mode !== '2d' || !a) return null;
      const w = r.width, h = r.height, dw = Math.min(w, h * 2), dh = dw / 2;
      return { x: r.left + (w - dw) / 2 + ((a[0] + 180) / 360) * dw, y: r.top + (h - dh) / 2 + ((90 - a[1]) / 180) * dh, front: true };
    };
  }, [mode, world]);
  const tipInfo = tip?.code ? countryName(tip.code) : null;

  return (
    <div className="host" data-testid="bh-globe" data-mode={mode} ref={box}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onLeave} onPointerLeave={onLeave}>
      <div ref={host} style={{ position: 'absolute', inset: 0, display: mode === '2d' ? 'none' : undefined }} />
      {mode === '2d' && <canvas ref={flat} width={2048} height={1024} className="flat" aria-hidden />}
      {mode === 'loading' && <p className="loading">{t('Loading the planet…', 'Cargando el planeta…')}</p>}
      {mode === '3d' && (
        <button ref={compass} type="button" className="bx-compass" onClick={recenter} data-testid="bh-compass"
          aria-label={t('Center the planet with north up', 'Centrar el planeta con el norte arriba')} title={t('Center the planet with north up', 'Centrar el planeta con el norte arriba')}>
          <svg viewBox="0 0 48 48" aria-hidden>
            <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="2 4.4" opacity=".45" />
            <path d="M24 7 L30 24 L18 24 Z" fill="var(--red)" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
            <path d="M24 41 L18 24 L30 24 Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="24" cy="24" r="3" fill="var(--ink)" />
          </svg>
          <span className="n" aria-hidden>N</span>
        </button>
      )}
      {tip && tipInfo && (
        <div className="bx-hover" role="tooltip" data-testid="bh-hover" data-code={tip.code} style={{ left: tip.x, top: tip.y }}>
          <b>{tipInfo.name}</b>{tipInfo.es !== tipInfo.name && <small>{tipInfo.es}</small>}
        </div>
      )}
      {tip && !tip.code && (
        <div className="bx-hover none" role="status" data-testid="bh-unknown" style={{ left: tip.x, top: tip.y }}><small>{t('Not discovered yet', 'Aún sin descubrir')}</small></div>
      )}
      {pin && <div ref={pinRef} className="bx-pin" data-at="dock">{pin.node}</div>}
    </div>
  );
}

/** Pone la burbuja sobre su país (o debajo si no cabe arriba), sin taparse con el título, la leyenda ni el panel. */
/** Franja libre del planeta, en px del host: debajo del título y encima de la leyenda o del panel que lo tapen. */
function safeBand(host: HTMLElement) {
  const h = host.clientHeight;
  const hb = host.getBoundingClientRect();
  const rect = (sel: string) => host.closest('.bx-play')?.querySelector(sel)?.getBoundingClientRect();
  const hud = rect('.bx-hud'), legend = rect('.bx-legend-bar'), side = rect('.bx-side');
  let top0 = 10, bottom0 = h - 10;
  if (hud && hud.bottom > hb.top) top0 = Math.max(top0, hud.bottom - hb.top + 10);
  for (const r of [legend, side]) {
    // only what really covers the planet's box (on a computer the panel sits beside it)
    if (r && r.height > 0 && r.top < hb.bottom && r.top > hb.top && r.left < hb.right - 20 && r.right > hb.left + 20) bottom0 = Math.min(bottom0, r.top - hb.top - 10);
  }
  return { top0, bottom0 };
}

function placePin(host: HTMLElement, el: HTMLElement, p: PinPos | null) {
  const w = host.clientWidth, h = host.clientHeight;
  const bw = el.offsetWidth, bh = el.offsetHeight;
  if (!w || !h || !bw) {
    // not laid out yet: try again on the next frame instead of leaving the bubble hidden
    if (el.isConnected && !el.dataset.retry) {
      el.dataset.retry = '1';
      requestAnimationFrame(() => { delete el.dataset.retry; if (el.isConnected && host.isConnected && el.offsetWidth) placePin(host, el, p); });
    }
    return;
  }
  let { top0, bottom0 } = safeBand(host);
  if (bottom0 - top0 < bh) { top0 = 10; bottom0 = h - 10; }
  const gap = 16;
  let at: 'above' | 'below' | 'dock';
  let x: number, y: number;
  if (!p || !p.front) {
    at = 'dock';
    x = (w - bw) / 2;
    y = bottom0 - bh;
  } else {
    at = p.y - gap - bh >= top0 ? 'above' : 'below';
    x = Math.min(Math.max(p.x - bw / 2, 8), w - bw - 8);
    y = at === 'above' ? p.y - gap - bh : p.y + gap;
    y = Math.min(Math.max(y, top0), bottom0 - bh);
  }
  // never on top of the compass button
  const cp = host.querySelector<HTMLElement>('.bx-compass');
  if (cp) {
    const cx = cp.offsetLeft, cy = cp.offsetTop, cw = cp.offsetWidth, ch = cp.offsetHeight;
    if (x < cx + cw + 8 && x + bw > cx - 8 && y < cy + ch + 8 && y + bh > cy - 8) {
      if (at === 'dock' || cx - bw - 10 < 8) y = Math.max(top0, cy - bh - 12);
      else x = cx - bw - 10;
    }
  }
  if (p && at !== 'dock') el.style.setProperty('--tx', `${Math.min(Math.max(p.x - x, 22), bw - 22)}px`);
  if (el.dataset.at !== at) el.dataset.at = at;
  el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  el.dataset.ready = '1';
}

