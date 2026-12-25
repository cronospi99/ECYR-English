import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPE, type PointerEventHandler, type RefObject } from 'react';
import { Move3d, LocateFixed, ZoomIn, ZoomOut } from 'lucide-react';
import { t, useGameLang } from '@/lib/gameLang';
import { vocabArt } from '@/content/vocabArt';
import type { AnchorDef, ObjectDef, SceneDef } from './engine';
import { getThumb, isMobile, onThumbs, reducedMotion } from './gfx/support';
import type { PeopleSpec, ViewHandle, ViewObj, HeldObj } from './gfx/view';

export const ASPECT = 16 / 10;
export interface Rect { x: number; y: number; w: number; h: number }
const zi = (z: number) => Math.round(z * 10) + 100;

/** Picture of a loose object until the engine has drawn its own thumbnail. */
function Pic({ word, art, emoji, crop }: { word: string; art: string | null; emoji?: string; crop?: number[] }) {
  const src = art && /[/.]/.test(art) ? art : vocabArt(art ?? word) ?? undefined;
  const [bad, setBad] = useState(false);
  if (src && !bad) {
    if (crop) {
      // the drawing's opaque area fills the box exactly (the source is a padded square)
      const bw = crop[2] - crop[0], bh = crop[3] - crop[1];
      return (
        <span className="pointer-events-none relative block h-full w-full overflow-hidden">
          <img src={src} alt="" draggable={false} onError={() => setBad(true)} className="absolute max-w-none select-none" style={{ width: `${100 / bw}%`, height: `${100 / bh}%`, left: `${(-crop[0] / bw) * 100}%`, top: `${(-crop[1] / bh) * 100}%` }} />
        </span>
      );
    }
    return <img src={src} alt="" draggable={false} onError={() => setBad(true)} className="pointer-events-none h-full w-full object-contain select-none" />;
  }
  return <span aria-hidden className="pointer-events-none grid h-full w-full place-items-center text-[30px] leading-none select-none">{emoji}</span>;
}

export interface DrawObject {
  def: ObjectDef; x: number; y: number; z: number; hidden?: boolean; glide?: boolean;
  onPointerDown?: PointerEventHandler; onPointerMove?: PointerEventHandler; onPointerUp?: PointerEventHandler; onPointerCancel?: PointerEventHandler; selected?: boolean;
  /** the relation this position shows (the correction): the 3D view draws it unambiguously */
  hint?: { rel: string; anchors: string[] };
  /** placed in an earlier item of the round: stays put and can't be picked up */
  settled?: boolean;
}
/** The object being dragged: its (snapped) drop box and whether the pointer is over the scene. */
export type HeldDraw = HeldObj;

/** how many times a view that dies (context lost, a failed start) is mounted again before giving up */
const RETRIES = 3;

/** Mounts the shared 3D renderer (lazy chunk) behind the DOM layers; `on` turns true once a 3D frame is on screen and
 *  false if the device takes the graphics context away: the view is then mounted again on its own, and `onFail` is
 *  called when that does not work either. `turned` is true while the pupil has rotated the view from its resting pose. */
function use3D(host: RefObject<HTMLDivElement | null>, frame: Rect, scene: SceneDef, objects: DrawObject[], held: HeldDraw | null | undefined, people?: PeopleSpec | null, onView?: (v: ViewHandle | null) => void, onFail?: () => void) {
  const [on, setOn] = useState(false);
  const [turned, setTurned] = useState(false);
  const [life, setLife] = useState(0);
  const handle = useRef<ViewHandle | null>(null);
  const latest = useRef({ scene, objects, held, frame, onFail });
  latest.current = { scene, objects, held, frame, onFail };
  const toView = (os: DrawObject[]): ViewObj[] => os.map((o) => ({ def: o.def, x: o.x, y: o.y, z: o.z, hidden: o.hidden, selected: o.selected, glide: o.glide, hint: o.hint }));
  useEffect(() => {
    if (!host.current) return;
    let dead = false, timer = 0;
    const el = host.current;
    const again = () => {
      if (dead) return;
      setOn(false); setTurned(false);
      if (life >= RETRIES) latest.current.onFail?.(); else timer = window.setTimeout(() => setLife((n) => n + 1), 400 * (life + 1));
    };
    import('./gfx/view')
      .then((m) => m.mountView(el, () => { if (!dead) setOn(true); }, () => { console.warn('[wii3d] contexto perdido'); handle.current?.release(); handle.current = null; onView?.(null); again(); }))
      .then((h) => {
        if (dead) { h.release(); return; }
        handle.current = h;
        h.onOrbit((v) => { if (!dead) setTurned(v); });
        const l = latest.current;
        h.frame(l.frame.x, l.frame.y, l.frame.w, l.frame.h);
        h.update(l.scene, toView(l.objects), l.held ?? null);
        onView?.(h);
      })
      .catch((e) => { console.warn('[wii3d] no se pudo montar la escena', e); again(); });
    return () => { dead = true; window.clearTimeout(timer); handle.current?.release(); handle.current = null; onView?.(null); };
  }, [host, life]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { handle.current?.frame(frame.x, frame.y, frame.w, frame.h); }, [frame.x, frame.y, frame.w, frame.h]);
  useEffect(() => { handle.current?.update(scene, toView(objects), held ?? null); if (people) handle.current?.people(people); });
  return { on, turned, view: handle };
}

/** Zoom window: z (1 = whole scene, up to ZMAX) and the top-left corner (x, y) of what is visible, as shares of the frame. */
export interface Zoom { z: number; x: number; y: number }
const ZMAX = 3;
const clampZoom = ({ z, x, y }: Zoom): Zoom => {
  const zz = Math.max(1, Math.min(ZMAX, z)), m = 1 - 1 / zz;
  return zz <= 1.001 ? { z: 1, x: 0, y: 0 } : { z: zz, x: Math.max(0, Math.min(m, x)), y: Math.max(0, Math.min(m, y)) };
};
/** Zoom about a point (fx, fy) of the visible frame (0…1): the spot under it stays put. */
const zoomAbout = (q: Zoom, z: number, fx: number, fy: number): Zoom => {
  const px = q.x + fx / q.z, py = q.y + fy / q.z, zz = Math.max(1, Math.min(ZMAX, z));
  return clampZoom({ z: zz, x: px - fx / zz, y: py - fy / zz });
};

/**
 * Where a pointer falls on the scene: `r` is the box of the whole (maybe zoomed) room, for the 0…1 maths of a drop;
 * `inside` says whether the point is on the picture at all (the wall and floor around the room count: the drop slides
 * to the nearest edge) and not on the shelf, the note or a button, which puts the object back.
 */
export function sceneRect(el: HTMLElement) {
  return { r: el.getBoundingClientRect(), inside: (x: number, y: number) => !!document.elementFromPoint(x, y)?.closest('[data-wii-area]') };
}

/**
 * Zoom on the scene: wheel (about the cursor), two-finger pinch (about the fingers, and they pan too) and + / −
 * buttons. It never zooms out past the whole scene nor in past ZMAX, and the window never leaves the picture.
 */
function useZoom(frame: RefObject<HTMLDivElement | null>, host: RefObject<HTMLDivElement | null>, view: RefObject<ViewHandle | null>, key: string) {
  const [zoom, setZoomS] = useState<Zoom>({ z: 1, x: 0, y: 0 });
  const cur = useRef(zoom);
  const anim = useRef(0);
  const set = (q: Zoom) => { cur.current = q; setZoomS(q); view.current?.zoom(q.z, q.x, q.y); };
  const glide = (to: Zoom, ms = 180) => {
    cancelAnimationFrame(anim.current);
    if (reducedMotion()) { set(to); return; }
    const from = cur.current, t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3;
      set({ z: from.z + (to.z - from.z) * e, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e });
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  // a new scene starts with the whole picture in view
  useEffect(() => { cancelAnimationFrame(anim.current); set({ z: 1, x: 0, y: 0 }); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cancelAnimationFrame(anim.current), []);
  // wheel: a non-passive listener so the page does not scroll while zooming the scene
  useEffect(() => {
    const el = frame.current, area = host.current?.parentElement;
    if (!el || !area) return;
    const onWheel = (e: WheelEvent) => {
      const q = cur.current;
      const k = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018));
      if ((k < 1 && q.z <= 1.001) || (k > 1 && q.z >= ZMAX - 0.001)) return; // at a limit: let the page scroll
      e.preventDefault();
      cancelAnimationFrame(anim.current);
      const r = el.getBoundingClientRect();
      set(zoomAbout(q, q.z * k, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height));
    };
    area.addEventListener('wheel', onWheel, { passive: false });
    return () => area.removeEventListener('wheel', onWheel);
  }, [frame, host]); // eslint-disable-line react-hooks/exhaustive-deps
  // pinch with two fingers (not on an object being dragged)
  const pts = useRef(new Map<number, [number, number]>());
  const pinch = useRef<{ d: number; mx: number; my: number } | null>(null);
  const two = () => { const [a, b] = [...pts.current.values()]; return { d: Math.hypot(a![0] - b![0], a![1] - b![1]), mx: (a![0] + b![0]) / 2, my: (a![1] + b![1]) / 2 }; };
  return {
    zoom,
    zoomed: zoom.z > 1.001,
    pinching: () => !!pinch.current,
    by(f: number) {
      const q = cur.current;
      glide(f > 1 && q.z * f > ZMAX - 0.05 ? zoomAbout(q, ZMAX, 0.5, 0.5) : zoomAbout(q, q.z * f, 0.5, 0.5));
    },
    reset() { glide({ z: 1, x: 0, y: 0 }); },
    /** glide to a window of the picture (people mode: whoever the answer is about) */
    to(q: Zoom | null) { glide(clampZoom(q ?? { z: 1, x: 0, y: 0 }), 650); },
    /** pan by a drag of (dx, dy) pixels of the frame */
    panBy(dx: number, dy: number) {
      const el = frame.current, q = cur.current;
      if (!el || q.z <= 1.001) return;
      set(clampZoom({ z: q.z, x: q.x - dx / (el.clientWidth * q.z), y: q.y - dy / (el.clientHeight * q.z) }));
    },
    down(e: RPE) {
      if ((e.target as Element).closest('[data-grab],button,a,input')) return;
      pts.current.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.current.size === 2) { cancelAnimationFrame(anim.current); pinch.current = two(); }
    },
    move(e: RPE) {
      if (!pts.current.has(e.pointerId)) return;
      pts.current.set(e.pointerId, [e.clientX, e.clientY]);
      const p = pinch.current, el = frame.current;
      if (!p || pts.current.size < 2 || !el) return;
      const n = two(), r = el.getBoundingClientRect(), q = cur.current;
      let z = zoomAbout(q, q.z * (n.d / Math.max(1, p.d)), (n.mx - r.left) / r.width, (n.my - r.top) / r.height);
      z = clampZoom({ z: z.z, x: z.x - (n.mx - p.mx) / (r.width * z.z), y: z.y - (n.my - p.my) / (r.height * z.z) });
      set(z);
      pinch.current = n;
    },
    up(e: RPE) {
      pts.current.delete(e.pointerId);
      if (pts.current.size < 2) pinch.current = null;
    },
  };
}

const HINT_KEY = 'wii:orbit-hint:v1';

/**
 * Drag on the scene (not on an object) to turn the 3D room and look behind things; it keeps spinning a little after
 * the finger lifts and springs back from the edges. A tap without moving opens or shuts what is under it (fridge,
 * drawers, doors...) from any angle.
 */
function useOrbit(view: RefObject<ViewHandle | null>, is3D: boolean, zoom: { zoomed: boolean; pinching: () => boolean; panBy: (dx: number, dy: number) => void }, onPerson?: (i: number) => void) {
  const enabled = is3D || zoom.zoomed;
  const g = useRef<{ id: number; x: number; y: number; lx: number; ly: number; moved: boolean; samples: [number, number, number][] } | null>(null);
  const [hint, setHint] = useState(() => { try { return !localStorage.getItem(HINT_KEY); } catch { return false; } });
  const seen = () => { if (!hint) return; setHint(false); try { localStorage.setItem(HINT_KEY, '1'); } catch { /* ignore */ } };
  useEffect(() => { if (!hint || !enabled) return; const id = setTimeout(seen, 7000); return () => clearTimeout(id); }, [hint, enabled]); // eslint-disable-line react-hooks/exhaustive-deps
  const skip = (e: RPE) => !enabled || (is3D && !view.current) || e.button > 0 || !!(e.target as Element).closest('[data-grab],button,a,input');
  return {
    hint: hint && is3D,
    onPointerDown(e: RPE<HTMLDivElement>) {
      if (skip(e) || g.current) return;
      g.current = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, samples: [[e.clientX, e.clientY, e.timeStamp]] };
    },
    onPointerMove(e: RPE<HTMLDivElement>) {
      const s = g.current;
      if (!s || s.id !== e.pointerId) return;
      if (!s.moved && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 6) {
        s.moved = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        seen();
      }
      if (!s.moved) return;
      // two fingers zoom (useZoom); one finger pans a zoomed-in scene, or turns the room when it shows all of it
      if (zoom.pinching()) { s.lx = e.clientX; s.ly = e.clientY; s.samples = []; return; }
      if (zoom.zoomed) zoom.panBy(e.clientX - s.lx, e.clientY - s.ly);
      else view.current?.orbitBy(e.clientX - s.lx, e.clientY - s.ly);
      s.lx = e.clientX; s.ly = e.clientY;
      s.samples.push([e.clientX, e.clientY, e.timeStamp]);
      if (s.samples.length > 6) s.samples.shift();
    },
    onPointerUp(e: RPE<HTMLDivElement>) {
      const s = g.current;
      if (!s || s.id !== e.pointerId) return;
      g.current = null;
      if (s.moved) {
        if (zoom.zoomed || s.samples.length < 2) { view.current?.orbitRelease(0, 0); return; }
        const a = s.samples[0]!, b = s.samples[s.samples.length - 1]!;
        const dt = (b[2] - a[2]) / 1000;
        const recent = e.timeStamp - b[2] < 80 && dt > 0.01;
        view.current?.orbitRelease(recent ? (b[0] - a[0]) / dt : 0, recent ? (b[1] - a[1]) / dt : 0);
        return;
      }
      if (e.type !== 'pointerup' || !is3D) return;
      const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      if (onPerson) {
        const i = view.current?.pickPerson(x, y);
        if (i !== null && i !== undefined) onPerson(i);
        return;
      }
      view.current?.tap(x, y);
    },
  };
}

/**
 * After layout: no anchor label may sit under the scene's own controls (zoom buttons, "Centre view", the turn hint).
 * It measures the real boxes (so it holds for any font, language, phone width or zoom) and slides each covered label
 * the shortest way out — up, left, right or down — staying inside the frame. The nudge is a CSS `transform` (Tailwind's centring uses the separate `translate` property), divided
 * by the zoom so it is in screen pixels. With the picture enlarged the names travel all over the screen, so they also keep
 * off the pieces of the game (note, trail, buttons, result); the ones with no free spot are hidden.
 */
const HUD = '.wp-hud :is(.ty-say,.ty-track,.ty-score,.ty-sign,.ty-lang,.ty-round,.wp-count,.wp-shelf,.wp-tap,.wp-side button,.wp-pair,.ty-res)';
function useLabelsClear(frame: RefObject<HTMLDivElement | null>, z: number) {
  useLayoutEffect(() => {
    const f = frame.current;
    if (!f) return;
    const labels = [...f.querySelectorAll<HTMLElement>('[data-wii-label]')];
    labels.forEach((l) => { l.style.transform = ''; });
    const box = f.getBoundingClientRect();
    // enlarged, or looking at the answer: the pieces of the screen may stand over the room
    const zoomed = z > 1.01 || !!f.closest('.wp-done'), out = (r: DOMRect) => { const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; return x < box.left || x > box.right || y < box.top || y > box.bottom; };
    const avoid = [...(f.closest('[data-wii-area]') ?? f).querySelectorAll<HTMLElement>('[data-wii-avoid]'), ...(f.closest('.wp')?.querySelectorAll<HTMLElement>(zoomed ? HUD : '.wp-count') ?? [])].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 2);
    for (const l of labels) l.style.visibility = zoomed && out(l.getBoundingClientRect()) ? 'hidden' : '';
    if (!avoid.length) return;
    const pad = 3;
    const hits = (r: { left: number; right: number; top: number; bottom: number }) =>
      avoid.some((a) => r.left < a.right + pad && r.right > a.left - pad && r.top < a.bottom + pad && r.bottom > a.top - pad);
    for (const l of labels) {
      const r = l.getBoundingClientRect();
      if (!r.width || !hits(r)) continue;
      const moves: [number, number][] = [];
      for (const a of avoid) {
        moves.push([0, a.top - pad - r.bottom], [a.left - pad - r.right, 0], [a.right + pad - r.left, 0], [0, a.bottom + pad - r.top]);
      }
      const fits = ([dx, dy]: [number, number]) => {
        const m = { left: r.left + dx, right: r.right + dx, top: r.top + dy, bottom: r.bottom + dy };
        return m.left >= box.left + 1 && m.right <= box.right - 1 && m.top >= box.top + 1 && m.bottom <= box.bottom - 1 && !hits(m);
      };
      const best = moves.filter(fits).sort((p, q) => Math.hypot(...p) - Math.hypot(...q))[0];
      // enlarged, a name pushed far away would point at another thing
      if (best && (!zoomed || Math.hypot(...best) < 60)) l.style.transform = `translate(${best[0] / z}px, ${best[1] / z}px)`;
      else if (zoomed) l.style.visibility = 'hidden';
    }
  });
}

/** Zoom window the page asks for (people mode). */
export type Focus = Zoom;
interface Avoid { x0: number; x1: number; y0: number; y1: number; /** top of the arrow over the head, if there is one */ top?: number }

/**
 * People mode: where each label goes so that it never covers a face, and a body only if there is no other way. Tries
 * the top edge of the piece, its foot and a few places in between and to the sides; labels keep off one another too.
 */
function labelsAround(scene: SceneDef, avoid: Avoid[], W0: number, H: number, k: number) {
  const out = new Map<string, { dx: number; dy: number }>();
  const done: { l: number; r: number; t: number; b: number }[] = [];
  const hit = (a: { l: number; r: number; t: number; b: number }, b: { l: number; r: number; t: number; b: number }) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  const bodies = avoid.map((p) => ({ l: p.x0 * W0, r: p.x1 * W0, t: p.y0 * H, b: p.y1 * H }));
  const faces = bodies.map((p, i) => { const h = (p.b - p.t) * 0.24, m = (p.l + p.r) / 2; return { l: m - h * 0.62, r: m + h * 0.62, t: Math.min(p.t - 14, (avoid[i]!.top ?? 1) * H), b: p.t + h }; });
  const nearer = (a: AnchorDef, q: { l: number; r: number; t: number; b: number }) => scene.anchors.reduce((s, o) => (o.y + o.h > a.y + a.h + 0.02 && o.id !== a.id && hit(q, { l: o.x * W0, r: (o.x + o.w) * W0, t: o.y * H, b: (o.y + o.h) * H }) > 40 ? 15 : s), 0);
  for (const a of scene.anchors) {
    const half = (a.word.length * 3.1 + 8) * k, cx = (a.x + a.w / 2) * W0, top = Math.max(a.y * H, 11), h = a.h * H, w = a.w * W0;
    let best = { cost: Infinity, dx: 0, dy: 0 }, box = done[0];
    for (const fy of [0, 1, 0.25, 0.5, 0.75]) for (const fx of [0, -0.3, 0.3, -0.5, 0.5, -0.8, 0.8]) {
      const x = Math.max(half + 3, Math.min(W0 - half - 3, cx + fx * w)), y = Math.min(H - 11, top + fy * Math.max(0, h - (top - a.y * H)));
      const q = { l: x - half, r: x + half, t: y - 8 * k, b: y + 8 * k };
      const cost = (fy ? 6 + fy * 10 : 0) + Math.abs(fx) * 26 + (Math.abs(fx) > 0.5 ? 150 : 0) + nearer(a, q) + faces.reduce((s, f) => s + (hit(q, f) ? 260 + hit(q, f) : 0), 0) + bodies.reduce((s, f) => s + hit(q, f) * 0.12, 0) + done.reduce((s, f) => s + (hit(q, f) > 12 ? 420 : 0), 0);
      if (cost < best.cost) { best = { cost, dx: x - cx, dy: y - a.y * H }; box = q; }
    }
    out.set(a.id, best);
    done.push(box!);
  }
  return out;
}

/** Things with doors or drawers: a tap opens / shuts them (they also open by themselves when something goes in). */
const OPENS_RE = /fridge|refrigerator|cupboard|cabinet|chest|drawers|nightstand|bedside|filing|wardrobe|washing|washer|shower|shed|tent|toy box/i;

/**
 * The 3D scene from edge to edge: the canvas fills its parent and the 16:10 room stands in `frame` (what the game
 * measures); the DOM layers with the names and the things to grab match that rectangle.
 */
export const SceneView = forwardRef<HTMLDivElement, { scene: SceneDef; objects: DrawObject[]; frame: Rect; /** where the camera buttons go; null hides them */ cam: CSSProperties | null; /** free spot for the "drag to turn" hint; null: there is none */ tip: CSSProperties | null; held?: HeldDraw | null; on3D?: (on: boolean) => void; onFail?: () => void;
  /** people mode: who is in the scene, what they cover, who is tapped, and the window the camera should show */
  people?: PeopleSpec | null; avoid?: Avoid[]; onPerson?: (i: number) => void; focus?: Focus | null; onView?: (v: ViewHandle | null) => void;
}>(function SceneView({ scene, objects, frame: box, cam, tip, held, on3D, onFail, people, avoid, onPerson, focus, onView }, ref) {
  const width = box.w, H = box.h;
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  useGameLang();
  const { on: is3D, turned, view } = use3D(host, box, scene, objects, held, people, onView, onFail);
  const zoom = useZoom(frame, host, view, scene.id);
  const orbit = useOrbit(view, is3D, zoom, onPerson);
  const inPeople = !!scene.world;
  const fkey = focus ? `${focus.z.toFixed(3)},${focus.x.toFixed(3)},${focus.y.toFixed(3)}` : '';
  const focused = useRef(false);
  useEffect(() => {
    if (focus) { focused.current = true; view.current?.home(); zoom.to(focus); } else if (focused.current) { focused.current = false; zoom.to(null); }
  }, [fkey]); // eslint-disable-line react-hooks/exhaustive-deps
  const { z, x: zx, y: zy } = zoom.zoom;
  useLabelsClear(frame, z);
  useEffect(() => { on3D?.(is3D); }, [is3D, on3D]);
  const pad = isMobile() ? '-inset-3' : '-inset-1';
  const opens = (a: AnchorDef) => !inPeople && OPENS_RE.test(a.word);
  // labels sit on each piece's top edge; two neighbours at the same height would cover each other, so the later one moves down a line
  // and a label at the room's left / right edge slides inwards
  const drop = new Map<string, number>();
  const shift = new Map<string, number>();
  // they grow with the room
  const labelK = Math.max(1, Math.min(1.6, width / (inPeople ? 820 : 640)));
  const around = inPeople ? labelsAround(scene, avoid ?? [], width, H, labelK) : null;
  if (!around) {
    const placed: { cx: number; y: number; half: number }[] = [];
    for (const a of scene.anchors) {
      const half = (a.word.length * 3.1 + 8) * labelK;
      let cx = (a.x + a.w / 2) * width;
      const dx = Math.max(0, half + 3 - cx) - Math.max(0, cx + half - (width - 3));
      if (dx) { shift.set(a.id, dx); cx += dx; }
      const line = 18 * labelK;
      let y = a.y * H, d = 0;
      while (d < 3 && placed.some((p) => Math.abs(p.cx - cx) < p.half + half + 2 && Math.abs(p.y - y) < line - 1)) { d++; y += line; }
      drop.set(a.id, d * line);
      placed.push({ cx, y, half });
    }
  }
  const round = 'ty-round wp-cam-b';
  return (
    <div data-wii-area className={`absolute inset-0 touch-none overflow-hidden select-none ${is3D || zoom.zoomed ? 'cursor-move' : ''}`}
      onPointerDown={(e) => { zoom.down(e); orbit.onPointerDown(e); }} onPointerMove={(e) => { zoom.move(e); orbit.onPointerMove(e); }}
      onPointerUp={(e) => { zoom.up(e); orbit.onPointerUp(e); }} onPointerCancel={(e) => { zoom.up(e); orbit.onPointerUp(e); }}>
      <div ref={host} className="absolute inset-0" aria-hidden />
      <div ref={frame} data-testid="wii-scene" data-3d={is3D ? '1' : '0'} data-turned={turned ? '1' : '0'} data-zoom={z.toFixed(2)} className="absolute" style={{ left: box.x, top: box.y, width: box.w, height: box.h }}>
        {/* the DOM layers zoom with the same window as the 3D camera (Engine.setZoom), so drops and labels stay on target */}
        <div ref={ref} data-testid="wii-room" className="absolute inset-0 origin-top-left" style={z > 1.001 ? { transform: `translate(${-zx * z * 100}%, ${-zy * z * 100}%) scale(${z})` } : undefined}>
          {scene.anchors.map((a: AnchorDef) => (
            <div key={a.id} data-anchor={a.id} className={`absolute transition-opacity duration-200 ${opens(a) ? 'cursor-pointer' : ''} ${turned || !is3D ? 'opacity-0' : ''}`}
              title={opens(a) ? t(`Tap to open / close the ${a.word}`, `Toca para abrir o cerrar: ${a.word}`) : undefined}
              style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, height: `${a.h * 100}%`, zIndex: zi(a.z) }}>
              <span data-wii-label={a.id} className="wp-label" style={{ marginTop: around?.get(a.id)?.dy ?? drop.get(a.id), marginLeft: around?.get(a.id)?.dx ?? shift.get(a.id), scale: `${labelK / Math.sqrt(z)}` }}>{a.word}</span>
            </div>
          ))}
          {objects.map((o) => (
            <div key={o.def.id} data-obj={o.def.id} data-grab={o.onPointerDown && !o.settled ? '1' : undefined}
              onPointerDown={o.onPointerDown} onPointerMove={o.onPointerMove} onPointerUp={o.onPointerUp} onPointerCancel={o.onPointerCancel}
              className={`absolute touch-none ${o.onPointerDown ? 'cursor-grab' : ''} ${o.settled || turned ? 'pointer-events-none' : ''}`}
              style={{ left: `${o.x * 100}%`, top: `${o.y * 100}%`, width: `${o.def.w * 100}%`, height: `${o.def.h * 100}%`, zIndex: zi(o.z) + 1 }}>
              {o.onPointerDown && <span aria-hidden className={`absolute ${pad} rounded-xl`} />}
            </div>
          ))}
        </div>
      </div>
      {cam && !focus && (
        <div className="wp-cam" style={cam} data-wii-avoid="zoom">
          {(turned || zoom.zoomed) && (
            <button type="button" data-testid="wii-recenter" aria-label={t('Centre view', 'Centrar vista')} title={t('Centre view', 'Centrar vista')} onClick={() => { view.current?.home(); zoom.reset(); }} className={`${round} on`}><LocateFixed /></button>
          )}
          <button type="button" data-testid="wii-zoom-out" aria-label={t('Zoom out', 'Alejar')} title={t('Zoom out', 'Alejar')} disabled={!zoom.zoomed} onClick={() => zoom.by(1 / 1.45)} className={round}><ZoomOut /></button>
          <button type="button" data-testid="wii-zoom-in" aria-label={t('Zoom in', 'Acercar')} title={t('Zoom in', 'Acercar')} disabled={z >= ZMAX - 0.01} onClick={() => zoom.by(1.45)} className={round}><ZoomIn /></button>
        </div>
      )}
      {orbit.hint && tip && !turned && !inPeople && (
        <span data-wii-avoid="hint" data-testid="wii-orbit-hint" className="wp-chip wp-hint" style={tip}><Move3d size={16} />{t('Drag the room to turn it', 'Arrastra para girar')}</span>
      )}
    </div>
  );
});

/** Icon of a loose object: its 3D render once the engine has made it, the drawing until then. */
export function ObjIcon({ def }: { def: ObjectDef }) {
  const [url, setUrl] = useState(() => getThumb(def));
  useEffect(() => { setUrl(getThumb(def)); return onThumbs(() => setUrl(getThumb(def))); }, [def]);
  if (url) return <img src={url} alt="" draggable={false} data-thumb3d="1" className="pointer-events-none h-full w-full object-contain select-none" />;
  return <Pic word={def.word} art={def.art} emoji={def.emoji} crop={def.crop} />;
}
