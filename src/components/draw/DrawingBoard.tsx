import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, Download, ImagePlus, Redo2, Trash2, Undo2, X, Blend, FlipHorizontal2, FlipVertical2, Asterisk, Ban } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';
import {
  CLOSED_SHAPES,
  FREEHAND,
  SHAPES,
  STAMPS,
  TEXTURED,
  UNITS,
  applyStrokeStyle,
  composite,
  drawDot,
  drawSegment,
  drawShape,
  drawStamp,
  drawText,
  drawTextured,
  exportCompressed,
  floodFill,
  hexToRgb,
  loadImage,
  paintBackground,
  rgbToHex,
  toPixelRect,
  unionRect,
  widthAt,
  withMirror,
  type Background,
  type Mirror,
  type Pt,
  type Rect,
  type StrokeStyle,
  type Tool,
} from './engine';
import {
  BACKGROUNDS,
  COMPACT_PALETTE,
  COMPACT_SIZES,
  COMPACT_TOOLS,
  KEY_TO_TOOL,
  PALETTE,
  QuickArrow,
  SIZE_MAX,
  SIZE_MIN,
  TEXT_MAX,
  TEXT_MIN,
  TOOLS,
  TOOL_GROUPS,
} from './tools';
import { QUICK_SHAPES, TAP_PX, isOpenShape, isQuickShape, snapEnd, tapShape } from './quickShapes';
import { CustomColor, FilledIcon, Group, RANGE_CSS, Slider, Swatch, ToolButton } from './parts';
import type { DeskKit } from '@/components/doodlelab/ui/DrawDesk';
import { StampOverlay, TextEditor, type StampDraft, type TextDraft } from './overlays';

export type { Background, Tool } from './engine';

export interface DrawingBoardProps {
  /** Shows a primary button that hands back the drawing as a compressed image data URL (webp/png, ≤ ~300 KB). */
  onDone?: (dataUrl: string) => void;
  doneLabel?: string;
  /** Compact board: adds the short set of shapes (drag to size, tap to drop). */
  shapes?: boolean;
  /** Image to start from (data URL or same-origin URL). */
  initial?: string;
  /** Width / height of the drawing surface (default 4/3). */
  aspect?: number;
  /** Fewer tools, bigger buttons (widgets, phones). */
  compact?: boolean;
  className?: string;
  /** Paper to start with (default 'white'). */
  defaultBackground?: Background;
  /** Tallest the drawing surface may get, as CSS length (default '72dvh', compact '60dvh'). */
  maxHeight?: string;
  /** Hide the “Descargar PNG” button. */
  hideDownload?: boolean;
  /** Called after every change with whether the board has any ink. */
  onChange?: (hasInk: boolean) => void;
  /**
   * Fill the parent's width AND height (the parent needs a definite height, e.g. a resizable
   * widget). The surface is contain-fitted, keeping `aspect`; `maxHeight` is ignored.
   */
  fill?: boolean;
  /** Export size limits (default 1200 px / 300 KB); live games keep it under the relay's 64 KB. */
  exportMax?: { side: number; bytes: number };
  /** Filled with a function that exports the current drawing (for time-outs without “Done”). */
  exportRef?: React.MutableRefObject<(() => string | null) | null>;
  /** Draw the controls elsewhere: receives them and the bare surface, which fills its parent (the parent keeps
      `aspect`). No toolbar nor “Done” of its own. */
  desk?: (kit: DeskKit, surface: ReactNode) => ReactNode;
}

interface HistoryEntry {
  x: number;
  y: number;
  before: ImageData;
  after: ImageData;
}

const MAX_HISTORY = 40;
const MAX_HISTORY_BYTES = 280 * 1024 * 1024;

/* Only one board on the page answers keyboard shortcuts: the last one touched. */
let activeBoard: symbol | null = null;

type Stroke = {
  pointerId: number;
  tool: Tool;
  pts: Pt[];
  start: { x: number; y: number };
  pen: boolean;
  bounds: Rect | null;
  /** Shapes: the finger has left the spot it touched, so it is not a tap. */
  far?: boolean;
  at?: { x: number; y: number };
  style: StrokeStyle;
  mirror: Mirror;
};

export function DrawingBoard({
  onDone,
  doneLabel = 'Ready',
  initial,
  aspect = 4 / 3,
  compact = false,
  shapes = false,
  className,
  defaultBackground = 'white',
  maxHeight,
  hideDownload = false,
  onChange,
  fill = false,
  exportMax,
  exportRef,
  desk,
}: DrawingBoardProps) {
  const boardH = UNITS / aspect;
  const id = useMemo(() => Symbol('board'), []);

  /* ---------------------------------------------------------------- state */
  const [tool, setToolState] = useState<Tool>('pencil');
  const [color, setColor] = useState('#111111');
  const [sizes, setSizes] = useState<Record<Tool, number>>(
    () => Object.fromEntries(Object.values(TOOLS).map((t) => [t.id, t.size])) as Record<Tool, number>,
  );
  const [textSize, setTextSize] = useState(44);
  const [opacity, setOpacity] = useState(1);
  const [filled, setFilled] = useState(false);
  const [mirror, setMirror] = useState<Mirror>('off');
  const [sticker, setSticker] = useState(STAMPS[0]!);
  const [tolerance, setTolerance] = useState(24);
  const [bg, setBg] = useState<Background>(defaultBackground);
  const [hist, setHist] = useState({ u: 0, r: 0 });
  const [text, setText] = useState<TextDraft | null>(null);
  const [stamp, setStamp] = useState<StampDraft | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scale, setScale] = useState(0.5); // css px per board unit

  const [fit, setFit] = useState<{ w: number; h: number } | null>(null);

  /* ---------------------------------------------------------------- refs */
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLCanvasElement>(null);
  const inkRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const committed = useRef<HTMLCanvasElement | null>(null);
  const kRef = useRef(1);
  const undoStack = useRef<HistoryEntry[]>([]);
  const redoStack = useRef<HistoryEntry[]>([]);
  const stroke = useRef<Stroke | null>(null);
  const prevTool = useRef<Tool>('pencil');
  const hasBase = useRef(false);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const sizeTool: Tool = TOOLS[tool].size > 0 ? tool : prevTool.current;
  const size = sizes[sizeTool] ?? 6;

  const setTool = useCallback((t: Tool) => {
    setToolState((cur) => {
      if (TOOLS[cur].size > 0 && cur !== 'eraser') prevTool.current = cur;
      return t;
    });
  }, []);

  /* ---------------------------------------------------------------- setup */
  const ctxOf = (c: HTMLCanvasElement | null, read = false) =>
    c?.getContext('2d', read ? { willReadFrequently: true } : undefined) ?? null;

  /** Units transform on the ink + preview contexts. */
  const resetTransforms = useCallback(() => {
    const k = kRef.current;
    ctxOf(inkRef.current)?.setTransform(k, 0, 0, k, 0, 0);
    ctxOf(previewRef.current)?.setTransform(k, 0, 0, k, 0, 0);
  }, []);

  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    const ink = inkRef.current;
    const prev = previewRef.current;
    const bgc = bgRef.current;
    if (!surface || !ink || !prev || !bgc) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cssW = Math.max(surface.clientWidth, Math.min(window.innerWidth, 1100));
    const W = Math.round(Math.min(2048, Math.max(900, cssW * dpr)));
    const H = Math.round(W / aspect);
    for (const c of [ink, prev, bgc]) {
      c.width = W;
      c.height = H;
    }
    const cm = document.createElement('canvas');
    cm.width = W;
    cm.height = H;
    committed.current = cm;
    kRef.current = W / UNITS;
    resetTransforms();
    undoStack.current = [];
    redoStack.current = [];
    setHist({ u: 0, r: 0 });
    hasBase.current = false;
  }, [aspect, resetTransforms]);

  // Paper
  useEffect(() => {
    const c = bgRef.current;
    const ctx = ctxOf(c);
    if (c && ctx) paintBackground(ctx, c.width, c.height, bg);
  }, [bg, aspect]);

  // Starting image (contain-fit, under any ink already there; not undoable)
  useEffect(() => {
    if (!initial) return;
    let live = true;
    loadImage(initial)
      .then((img) => {
        const ink = inkRef.current;
        const ctx = ctxOf(ink);
        const cm = committed.current;
        if (!live || !ink || !ctx || !cm) return;
        const s = Math.min(ink.width / img.width, ink.height / img.height);
        const w = img.width * s;
        const h = img.height * s;
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'destination-over';
        ctx.drawImage(img, (ink.width - w) / 2, (ink.height - h) / 2, w, h);
        ctx.restore();
        const cctx = ctxOf(cm, true)!;
        cctx.clearRect(0, 0, cm.width, cm.height);
        cctx.drawImage(ink, 0, 0);
        hasBase.current = true;
        onChangeRef.current?.(true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [initial, aspect]);

  // Display scale (css px per unit) for overlays, cursor and the size preview
  useEffect(() => {
    const el = surfaceRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / UNITS || 0.5));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // fill mode: contain-fit the surface inside the stage (the space left under the toolbar)
  useEffect(() => {
    const el = stageRef.current;
    if (!fill || !el) return;
    const ro = new ResizeObserver(() => {
      const sw = el.clientWidth;
      const sh = el.clientHeight;
      if (!sw || !sh) return setFit(null);
      const w = Math.floor(Math.min(sw, sh * aspect));
      setFit({ w, h: Math.floor(w / aspect) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fill, aspect]);

  // Active-board bookkeeping for shortcuts
  useEffect(() => {
    if (!activeBoard) activeBoard = id;
    return () => {
      if (activeBoard === id) activeBoard = null;
    };
  }, [id]);

  /* ---------------------------------------------------------------- history */
  const notify = () => onChangeRef.current?.(undoStack.current.length > 0 || hasBase.current);

  /** Records the change inside `px` (pixel rect) as one undo step. */
  const commit = useCallback((px: Rect | null) => {
    const ink = inkRef.current;
    const cm = committed.current;
    if (!px || !ink || !cm) return;
    const ctx = ctxOf(ink)!;
    const cctx = ctxOf(cm, true)!;
    const before = cctx.getImageData(px.x, px.y, px.w, px.h);
    const after = ctx.getImageData(px.x, px.y, px.w, px.h);
    cctx.putImageData(after, px.x, px.y);
    const u = undoStack.current;
    u.push({ x: px.x, y: px.y, before, after });
    let bytes = u.reduce((n, e) => n + e.before.data.length * 2, 0);
    while (u.length > MAX_HISTORY || (bytes > MAX_HISTORY_BYTES && u.length > 1)) {
      bytes -= u.shift()!.before.data.length * 2;
    }
    redoStack.current = [];
    setHist({ u: u.length, r: 0 });
    notify();
  }, []);

  const undo = useCallback(() => {
    const e = undoStack.current.pop();
    if (!e) return;
    ctxOf(inkRef.current)?.putImageData(e.before, e.x, e.y);
    ctxOf(committed.current, true)?.putImageData(e.before, e.x, e.y);
    redoStack.current.push(e);
    setHist({ u: undoStack.current.length, r: redoStack.current.length });
    notify();
  }, []);

  const redo = useCallback(() => {
    const e = redoStack.current.pop();
    if (!e) return;
    ctxOf(inkRef.current)?.putImageData(e.after, e.x, e.y);
    ctxOf(committed.current, true)?.putImageData(e.after, e.x, e.y);
    undoStack.current.push(e);
    setHist({ u: undoStack.current.length, r: redoStack.current.length });
    notify();
  }, []);

  const clearAll = useCallback(() => {
    const ink = inkRef.current;
    if (!ink) return;
    const ctx = ctxOf(ink)!;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ink.width, ink.height);
    ctx.restore();
    commit({ x: 0, y: 0, w: ink.width, h: ink.height });
    setConfirmClear(false);
  }, [commit]);

  useEffect(() => {
    if (!confirmClear) return;
    const t = setTimeout(() => setConfirmClear(false), 4000);
    return () => clearTimeout(t);
  }, [confirmClear]);

  /* ---------------------------------------------------------------- helpers */
  const toUnits = (e: { clientX: number; clientY: number }) => {
    const r = surfaceRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * UNITS, y: ((e.clientY - r.top) / r.height) * boardH };
  };

  const clearPreview = () => {
    const c = previewRef.current;
    const ctx = ctxOf(c);
    if (!c || !ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.restore();
  };

  const toPx = (r: Rect | null) => {
    const ink = inkRef.current;
    return r && ink ? toPixelRect(r, kRef.current, ink.width, ink.height) : null;
  };

  const pickColor = (u: { x: number; y: number }) => {
    const ink = inkRef.current;
    const ctx = ctxOf(ink);
    if (!ink || !ctx) return;
    const k = kRef.current;
    const px = Math.min(ink.width - 1, Math.max(0, Math.floor(u.x * k)));
    const py = Math.min(ink.height - 1, Math.max(0, Math.floor(u.y * k)));
    const d = ctx.getImageData(px, py, 1, 1).data;
    const a = d[3] / 255;
    // Over white paper (what you see), so semi-transparent ink picks its visible colour.
    setColor(rgbToHex(d[0] * a + 255 * (1 - a), d[1] * a + 255 * (1 - a), d[2] * a + 255 * (1 - a)));
    setTool(prevTool.current);
  };

  const textRef = useRef<TextDraft | null>(null);
  const editText = (t: TextDraft | null) => {
    textRef.current = t;
    setText(t);
  };

  const commitText = () => {
    const t = textRef.current;
    if (!t) return;
    editText(null);
    if (!t.value.trim()) return;
    const ctx = ctxOf(inkRef.current);
    if (!ctx) return;
    ctx.save();
    ctx.globalAlpha = opacity;
    const b = drawText(ctx, t.value.replace(/\s+$/, ''), t.x, t.y, textSize, color);
    ctx.restore();
    commit(toPx(b));
  };

  const commitStamp = () => {
    if (!stamp) return;
    const ctx = ctxOf(inkRef.current);
    if (ctx) {
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(stamp.img, stamp.x, stamp.y, stamp.w, stamp.h);
      ctx.restore();
      commit(toPx({ x: stamp.x, y: stamp.y, w: stamp.w, h: stamp.h }));
    }
    setStamp(null);
  };

  const onFile = async (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const src = await new Promise<string>((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result));
      fr.onerror = rej;
      fr.readAsDataURL(file);
    });
    const img = await loadImage(src).catch(() => null);
    if (!img) return;
    const s = Math.min((UNITS * 0.6) / img.width, (boardH * 0.6) / img.height);
    const w = img.width * s;
    const h = img.height * s;
    setStamp({ src, img, x: (UNITS - w) / 2, y: (boardH - h) / 2, w, h });
  };

  /* ---------------------------------------------------------------- pointer */
  const updateCursor = (e: React.PointerEvent, show: boolean) => {
    const el = cursorRef.current;
    if (!el) return;
    const visible = show && e.pointerType !== 'touch' && (FREEHAND.includes(tool) || tool === 'eraser');
    el.style.opacity = visible ? '1' : '0';
    if (!visible) return;
    const r = surfaceRef.current!.getBoundingClientRect();
    const d = Math.max(4, (tool === 'brush' ? size * 1.15 : size) * scale);
    el.style.width = el.style.height = `${d}px`;
    el.style.transform = `translate(${e.clientX - r.left - d / 2}px, ${e.clientY - r.top - d / 2}px)`;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activeBoard = id;
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (text) {
      e.preventDefault();
      commitText();
      return;
    }
    if (stamp) return;
    const u = toUnits(e);
    const ink = inkRef.current;
    const k = kRef.current;
    if (!ink) return;

    if (tool === 'eyedropper') return pickColor(u);
    if (tool === 'fill') {
      const ctx = ctxOf(ink)!;
      const [r, g, b] = hexToRgb(color);
      const rect = floodFill(ctx, u.x * k, u.y * k, [r, g, b, Math.round(opacity * 255)], tolerance, k > 1.6 ? 2 : 1);
      commit(rect);
      return;
    }
    if (tool === 'text') {
      e.preventDefault();
      editText({ x: u.x, y: Math.max(0, u.y - textSize * 0.6), value: '' });
      return;
    }
    if (tool === 'stamp') {
      const ctx = ctxOf(ink)!;
      let r: Rect = { x: 0, y: 0, w: 0, h: 0 };
      withMirror(ctx, mirror, boardH, () => (r = unionRect(r.w ? r : null, drawStamp(ctx, sticker, u.x, u.y, textSize))));
      commit(toPx(mirror === 'off' ? r : { x: 0, y: 0, w: UNITS, h: boardH }));
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const pen = e.pointerType === 'pen';
    const style: StrokeStyle = { tool, color, size, k, hue: Math.random() * 360 };
    const pt: Pt = { ...u, p: pen ? e.pressure || 0.5 : 0.5 };
    stroke.current = { pointerId: e.pointerId, tool, pts: [pt], start: u, pen, bounds: null, at: { x: e.clientX, y: e.clientY }, style, mirror: FREEHAND.includes(tool) ? mirror : 'off' };

    const prev = previewRef.current!;
    prev.style.opacity = String(tool === 'highlighter' ? opacity * 0.42 : opacity);
    prev.style.mixBlendMode = tool === 'highlighter' ? 'multiply' : 'normal';

    if (FREEHAND.includes(tool)) {
      const ctx = ctxOf(tool === 'eraser' ? ink : prev)!;
      ctx.save();
      applyStrokeStyle(ctx, style);
      const w = widthAt(style, pt.p, pen);
      withMirror(ctx, stroke.current.mirror, boardH, () => drawDot(ctx, style, pt, w));
      ctx.restore();
      const pad = size * 1.4 + 4;
      stroke.current.bounds = { x: u.x - pad, y: u.y - pad, w: pad * 2, h: pad * 2 };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    updateCursor(e, true);
    const s = stroke.current;
    if (!s || e.pointerId !== s.pointerId) return;
    const events = typeof e.nativeEvent.getCoalescedEvents === 'function' ? e.nativeEvent.getCoalescedEvents() : [];
    const list = events.length ? events : [e.nativeEvent];

    if (FREEHAND.includes(s.tool)) {
      const ctx = ctxOf(s.tool === 'eraser' ? inkRef.current : previewRef.current)!;
      ctx.save();
      applyStrokeStyle(ctx, s.style);
      const pad = s.style.size * 1.4 + 4;
      for (const ev of list) {
        const u = toUnits(ev);
        const last = s.pts[s.pts.length - 1];
        if (Math.hypot(u.x - last.x, u.y - last.y) < 0.6) continue;
        const pt: Pt = { ...u, p: s.pen ? ev.pressure || 0.5 : 0.5 };
        s.pts.push(pt);
        if (TEXTURED.includes(s.tool)) {
          const w = widthAt(s.style, pt.p, s.pen);
          // Spray: skip tiny moves so the paint doesn't pile up into a solid blob.
          if (s.tool === 'spray' && Math.hypot(pt.x - last.x, pt.y - last.y) < w * 0.25) {
            s.pts.pop();
            continue;
          }
          withMirror(ctx, s.mirror, boardH, () => drawTextured(ctx, s.style, last, pt, w));
          if (s.tool === 'rainbow') s.style.hue = (s.style.hue ?? 0) + Math.hypot(pt.x - last.x, pt.y - last.y) * 0.9;
        } else withMirror(ctx, s.mirror, boardH, () => drawSegment(ctx, s.style, s.pts, s.pen));
        s.bounds = unionRect(s.bounds, { x: u.x - pad, y: u.y - pad, w: pad * 2, h: pad * 2 });
      }
      ctx.restore();
    } else if (SHAPES.includes(s.tool)) {
      clearPreview();
      const ctx = ctxOf(previewRef.current)!;
      let end = toUnits(e);
      if (shapes && isQuickShape(s.tool)) {
        // back at the start: nothing to draw, and lifting the finger there cancels it
        if (Math.hypot(e.clientX - s.at!.x, e.clientY - s.at!.y) < TAP_PX) { s.bounds = null; return; }
        s.far = true;
        if (!e.shiftKey) end = snapEnd(s.tool, s.start, end, UNITS, boardH);
      }
      s.bounds = drawShape(ctx, { tool: s.tool, color: s.style.color, size: s.style.size, filled, constrain: e.shiftKey }, s.start, end);
    }
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>, cancelled = false) => {
    const s = stroke.current;
    if (!s || e.pointerId !== s.pointerId) return;
    stroke.current = null;
    const ink = inkRef.current!;
    const prev = previewRef.current!;
    if (shapes && isQuickShape(s.tool)) {
      if (cancelled) { clearPreview(); return; }
      if (!s.far) s.bounds = drawShape(ctxOf(prev)!, { tool: s.tool, color: s.style.color, size: s.style.size, filled, constrain: false }, ...tapShape(s.tool, s.start, UNITS, boardH));
    }
    if (FREEHAND.includes(s.tool) && !TEXTURED.includes(s.tool) && s.pts.length > 1) {
      const ctx = ctxOf(s.tool === 'eraser' ? ink : prev)!;
      ctx.save();
      applyStrokeStyle(ctx, s.style);
      withMirror(ctx, s.mirror, boardH, () => drawSegment(ctx, s.style, s.pts, s.pen, true));
      ctx.restore();
    }
    if (s.mirror !== 'off') s.bounds = { x: 0, y: 0, w: UNITS, h: boardH };
    if (s.tool !== 'eraser' && !cancelled) {
      const ctx = ctxOf(ink)!;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = Number(prev.style.opacity || 1);
      ctx.globalCompositeOperation = s.tool === 'highlighter' ? 'multiply' : 'source-over';
      ctx.drawImage(prev, 0, 0);
      ctx.restore();
    }
    clearPreview();
    prev.style.mixBlendMode = 'normal';
    commit(toPx(s.bounds));
  };

  /* ---------------------------------------------------------------- export */
  const flushPending = () => {
    if (text) commitText();
    if (stamp) commitStamp();
  };

  const download = () => {
    flushPending();
    requestAnimationFrame(() => {
      const ink = inkRef.current;
      if (!ink) return;
      composite(ink, bg).toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        const d = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        a.download = `pizarra-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.png`;
        a.href = URL.createObjectURL(blob);
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }, 'image/png');
    });
  };

  const done = () => {
    if (!onDone) return;
    flushPending();
    setBusy(true);
    // Let the commit paint and the spinner show before the (sync) encode.
    setTimeout(() => {
      const ink = inkRef.current;
      try {
        if (ink) onDone(exportCompressed(ink, bg, exportMax?.side, exportMax?.bytes));
      } finally {
        setBusy(false);
      }
    }, 30);
  };

  if (exportRef) exportRef.current = () => { flushPending(); const ink = inkRef.current; return ink ? exportCompressed(ink, bg, exportMax?.side, exportMax?.bytes) : null; };

  /* ---------------------------------------------------------------- keyboard */
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  useLayoutEffect(() => {
    keyHandler.current = (e: KeyboardEvent) => {
      if (activeBoard !== id) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) {
        if (!(t instanceof HTMLInputElement && t.type === 'range')) return;
      }
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (stamp) {
        if (e.key === 'Enter') commitStamp();
        if (e.key === 'Escape') setStamp(null);
        return;
      }
      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (mod || e.altKey) return;
      if (e.key === '[' || e.key === ']') {
        e.preventDefault();
        const dir = e.key === ']' ? 1 : -1;
        if (tool === 'text' || tool === 'stamp') setTextSize((v) => Math.min(TEXT_MAX, Math.max(TEXT_MIN, v + dir * 4)));
        else
          setSizes((s) => {
            const v = s[sizeTool];
            const step = v < 10 ? 1 : v < 30 ? 2 : 4;
            return { ...s, [sizeTool]: Math.min(SIZE_MAX, Math.max(SIZE_MIN, v + dir * step)) };
          });
        return;
      }
      const next = KEY_TO_TOOL[key];
      if (next && (!compact || COMPACT_TOOLS.includes(next) || (shapes && isQuickShape(next)))) {
        e.preventDefault();
        if (shapes && isQuickShape(next)) pickShape(next);
        else setTool(next);
      }
    };
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  /* ---------------------------------------------------------------- ui bits */
  const chooseColor = (hex: string) => {
    setColor(hex);
    if (tool === 'eraser' || tool === 'eyedropper') setTool(prevTool.current);
  };

  /** The shapes of a drawing game keep the thickness in use, as every other tool there. */
  const pickShape = (t: Tool) => {
    const v = tool === 'eraser' ? sizes[prevTool.current] : size;
    setSizes((s) => ({ ...s, [t]: v }));
    setTool(t);
  };

  const setSize = (v: number) => {
    if (tool === 'text' || tool === 'stamp') setTextSize(v);
    else setSizes((s) => ({ ...s, [sizeTool]: v }));
  };

  const palette = compact ? COMPACT_PALETTE.map((hex) => ({ hex, name: PALETTE.find((p) => p.hex === hex)?.name ?? hex })) : PALETTE;
  const inPalette = palette.some((p) => p.hex === color);
  const toolList = compact ? [COMPACT_TOOLS] : TOOL_GROUPS;
  const showSize = FREEHAND.includes(tool) || SHAPES.includes(tool) || tool === 'text' || tool === 'stamp';
  const big = tool === 'text' || tool === 'stamp';
  const ShapeIcon = TOOLS[tool].icon;
  const mirrorControl = FREEHAND.includes(tool) && (
    <div className="bg-fill-2 flex items-center gap-0.5 rounded-[11px] p-0.5" role="group" aria-label="Symmetry">
      {(
        [
          ['off', Ban, 'No symmetry'],
          ['x', FlipHorizontal2, 'Mirror left ↔ right'],
          ['y', FlipVertical2, 'Mirror top ↕ bottom'],
          ['xy', Asterisk, '4-way mirror'],
        ] as const
      ).map(([m, Icon, label]) => (
        <button
          key={m}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={mirror === m}
          onClick={() => setMirror(m)}
          className={cn(
            'grid place-items-center rounded-[9px] transition-colors',
            compact ? 'h-10 w-10' : 'h-8 w-8',
            mirror === m ? 'bg-card text-label shadow-[0_2px_6px_-2px_rgb(0_0_0/0.25)]' : 'text-label-2 hover:text-label',
          )}
        >
          <Icon size={16} strokeWidth={2.3} />
        </button>
      ))}
    </div>
  );
  const stickerPicker = tool === 'stamp' && (
    <div className="flex w-full flex-wrap gap-1" role="group" aria-label="Stickers">
      {STAMPS.map((e) => (
        <button
          key={e}
          type="button"
          aria-label={`Sticker ${e}`}
          aria-pressed={sticker === e}
          onClick={() => setSticker(e)}
          className={cn(
            'grid place-items-center rounded-[10px] transition-transform active:scale-90',
            compact ? 'h-10 w-10 text-[22px]' : 'h-9 w-9 text-[20px]',
            sticker === e ? 'bg-[color-mix(in_srgb,var(--blue)_18%,transparent)] ring-2 ring-[var(--blue)]' : 'hover:bg-fill-2',
          )}
        >
          {e}
        </button>
      ))}
    </div>
  );
  const dot = Math.max(3, Math.min(30, size * scale * (tool === 'brush' ? 1.15 : 1)));
  const mh = maxHeight ?? (compact ? '60dvh' : '72dvh');
  const cursor =
    tool === 'text' ? 'text' : tool === 'eyedropper' || tool === 'fill' ? 'crosshair' : FREEHAND.includes(tool) ? 'none' : 'crosshair';

  const sizePreview = (
    <span className="grid h-8 w-8 shrink-0 place-items-center" aria-hidden>
      <span
        className="block rounded-full"
        style={{
          width: dot,
          height: dot,
          background: tool === 'eraser' ? 'transparent' : color,
          opacity: tool === 'highlighter' ? opacity * 0.5 : opacity,
          boxShadow: tool === 'eraser' || color === '#ffffff' ? 'inset 0 0 0 1.5px var(--label-3)' : '0 0 0 1px color-mix(in srgb, var(--label) 14%, transparent)',
          filter: tool === 'brush' ? `blur(${Math.min(4, dot * 0.15)}px)` : undefined,
        }}
      />
    </span>
  );

  const historyButtons = (
    <Group className={compact ? 'ml-auto' : 'order-2 sm:order-5'}>
      <ToolButton big={compact} label="Undo (Ctrl+Z)" onClick={undo} disabled={hist.u === 0}>
        <Undo2 size={compact ? 22 : 19} strokeWidth={2.2} />
      </ToolButton>
      <ToolButton big={compact} label="Redo (Ctrl+Shift+Z)" onClick={redo} disabled={hist.r === 0}>
        <Redo2 size={compact ? 22 : 19} strokeWidth={2.2} />
      </ToolButton>
    </Group>
  );

  const clearButton = confirmClear ? (
    <Group className={cn('bg-[color-mix(in_srgb,var(--red)_14%,transparent)]', !compact && 'order-3 sm:order-7')}>
      <button
        type="button"
        onClick={clearAll}
        className={cn('bg-ios-red rounded-[12px] px-3 text-[14px] font-semibold text-white', compact ? 'h-11' : 'h-9 sm:h-10')}
      >
        Clear everything?
      </button>
      <ToolButton big={compact} label="Cancel" onClick={() => setConfirmClear(false)}>
        <X size={18} strokeWidth={2.4} />
      </ToolButton>
    </Group>
  ) : (
    <Group className={compact ? undefined : 'order-3 sm:order-7'}>
      <ToolButton big={compact} label="Clear all" onClick={() => setConfirmClear(true)} disabled={hist.u === 0 && !hasBase.current}>
        <Trash2 size={compact ? 22 : 19} strokeWidth={2.1} />
      </ToolButton>
    </Group>
  );

  const layers = (
    <>
      <canvas ref={bgRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <canvas ref={inkRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <canvas
        ref={previewRef}
        className="absolute inset-0 h-full w-full touch-none"
        style={{ cursor }}
        aria-label="Drawing canvas"
        role="img"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finishStroke(e)}
        onPointerCancel={(e) => finishStroke(e, true)}
        onPointerLeave={(e) => updateCursor(e, false)}
        onLostPointerCapture={(e) => finishStroke(e, shapes && SHAPES.includes(tool))}
      />
      {mirror !== 'off' && FREEHAND.includes(tool) && (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {mirror !== 'y' && <div className="absolute inset-y-0 left-1/2 border-l-2 border-dashed border-[color-mix(in_srgb,var(--blue)_45%,transparent)]" />}
          {mirror !== 'x' && <div className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-[color-mix(in_srgb,var(--blue)_45%,transparent)]" />}
        </div>
      )}
      <div
        ref={cursorRef}
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 rounded-full opacity-0"
        style={{ boxShadow: '0 0 0 1px rgb(0 0 0 / 0.65), inset 0 0 0 1px rgb(255 255 255 / 0.9)' }}
      />
      {text && (
        <TextEditor
          draft={text}
          boardH={boardH}
          scale={scale}
          size={textSize}
          color={color}
          opacity={opacity}
          onChange={(value) => textRef.current && editText({ ...textRef.current, value })}
          onCommit={commitText}
          onCancel={() => editText(null)}
        />
      )}
      {stamp && (
        <StampOverlay
          stamp={stamp}
          boardH={boardH}
          scale={scale}
          onChange={setStamp}
          onCommit={commitStamp}
          onCancel={() => setStamp(null)}
        />
      )}
    </>
  );

  if (desk) {
    return desk(
      {
        tool, pick: (x) => (isQuickShape(x) ? pickShape(x) : setTool(x)),
        filled, canFill: true, onFilled: () => { setFilled(!filled); if (!filled && !CLOSED_SHAPES.includes(tool)) pickShape('rect'); },
        colors: palette.map((p) => ({ hex: p.hex, name: `Color ${p.name}` })), color, onColor: chooseColor, custom: <CustomColor value={color} onChange={chooseColor} big active={!inPalette} />,
        sizes: COMPACT_SIZES.map((v) => ({ v, dot: 4 + v * 0.8 })), size, onSize: setSize,
        stamps: STAMPS, stamp: sticker, onStamp: setSticker,
        undo, redo, clear: clearAll, canUndo: hist.u > 0, canRedo: hist.r > 0, canClear: hist.u > 0 || hasBase.current,
        extra: mirrorControl, blank: !hist.u && !hasBase.current,
      },
      <div ref={surfaceRef} className="relative h-full w-full touch-none overflow-hidden rounded-[14px] bg-white select-none" onContextMenu={(e) => e.preventDefault()}>{layers}</div>,
    );
  }

  return (
    <div
      ref={rootRef}
      className={cn('flex w-full min-w-0 flex-col gap-2.5', fill && 'h-full min-h-0', className)}
      onPointerDownCapture={() => (activeBoard = id)}
      onFocusCapture={() => (activeBoard = id)}
    >
      <style>{RANGE_CSS}</style>

      {/* ------------------------------------------------ toolbar */}
      <div className="bg-card shadow-card flex flex-col gap-2 rounded-[18px] p-2">
        <div className={cn('flex flex-wrap items-center', compact ? 'gap-1' : 'gap-1.5')}>
          {toolList.map((group, gi) => (
            <Group key={gi} className={compact ? undefined : ['order-1', 'order-4 sm:order-2', 'order-5 sm:order-3', 'order-5 sm:order-3'][gi]}>
              {group.map((t) => {
                const M = TOOLS[t];
                const Icon = M.icon;
                return (
                  <ToolButton key={t} big={compact} label={`${M.label} (${M.key})`} active={tool === t} onClick={() => setTool(t)}>
                    <Icon size={compact ? 23 : 19} strokeWidth={2.1} />
                  </ToolButton>
                );
              })}
            </Group>
          ))}
          {compact && shapes && (
            <Group>
              {QUICK_SHAPES.map((s) => {
                const Icon = s === 'arrow' ? QuickArrow : TOOLS[s].icon;
                return (
                  <ToolButton key={s} big label={`${TOOLS[s].label} (${TOOLS[s].key})`} active={tool === s} onClick={() => pickShape(s)}>
                    <Icon size={23} strokeWidth={2.1} fill={filled && !isOpenShape(s) ? 'currentColor' : 'none'} />
                  </ToolButton>
                );
              })}
              <ToolButton big label="Filled shapes" active={filled} onClick={() => { setFilled(!filled); if (!filled && !CLOSED_SHAPES.includes(tool)) pickShape('rect'); }}>
                <FilledIcon size={23} on={filled} />
              </ToolButton>
            </Group>
          )}
          {compact && (
            <Group>
              {COMPACT_SIZES.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-label={`Grosor ${s}`}
                  title={`Grosor ${s}`}
                  aria-pressed={size === s}
                  onClick={() => setSize(s)}
                  className={cn(
                    'grid h-9 w-10 shrink-0 place-items-center rounded-[12px] transition-colors',
                    size === s ? 'bg-card shadow-[0_2px_8px_-2px_rgb(0_0_0/0.2)]' : 'hover:bg-fill-2',
                  )}
                >
                  <span className="bg-label block rounded-full" style={{ width: 4 + s * 0.6, height: 4 + s * 0.6 }} />
                </button>
              ))}
            </Group>
          )}
          {!compact && <div className="hidden flex-1 sm:order-4 sm:block" />}
          {historyButtons}
          {!compact && (
            <Group className="order-6">
              <ToolButton label="Insert image" onClick={() => fileRef.current?.click()}>
                <ImagePlus size={19} strokeWidth={2.1} />
              </ToolButton>
              {!hideDownload && (
                <ToolButton label="Download PNG" onClick={download}>
                  <Download size={19} strokeWidth={2.1} />
                </ToolButton>
              )}
            </Group>
          )}
          {clearButton}
        </div>

        {/* ------------------------------------------------ properties */}
        <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2', compact ? 'px-0.5' : 'px-1', shapes && 'gap-x-1.5')}>
          <div className={cn(shapes ? 'contents' : 'flex flex-wrap items-center', compact ? 'gap-2' : 'gap-1.5')} role="group" aria-label="Colours">
            {palette.map((p) => (
              <Swatch key={p.hex} hex={p.hex} name={p.name} big={compact} active={color === p.hex} onClick={() => chooseColor(p.hex)} />
            ))}
            <CustomColor value={color} onChange={chooseColor} big={compact} active={!inPalette} />
          </div>
          {mirrorControl}
          {stickerPicker}
          {!compact && (
            <div className="flex min-w-[260px] flex-1 flex-wrap items-center gap-x-4 gap-y-2">
              {showSize && (
                <Slider
                  className="min-w-[180px] flex-1"
                  label={tool === 'text' ? 'Brush size ([ ])' : tool === 'stamp' ? 'Sticker size ([ ])' : 'Thickness ([ ])'}
                  value={big ? textSize : size}
                  min={big ? TEXT_MIN : SIZE_MIN}
                  max={big ? TEXT_MAX : SIZE_MAX}
                  onChange={setSize}
                  preview={
                    tool === 'stamp' ? (
                      <span className="grid h-8 w-8 shrink-0 place-items-center text-[20px]" aria-hidden>
                        {sticker}
                      </span>
                    ) : tool === 'text' ? (
                      <span className="text-label relative grid h-8 w-8 shrink-0 place-items-center text-[17px] font-bold" aria-hidden>
                        Aa
                        <span className="absolute inset-x-1.5 bottom-0.5 h-[3px] rounded-full" style={{ background: color }} />
                      </span>
                    ) : (
                      sizePreview
                    )
                  }
                />
              )}
              {CLOSED_SHAPES.includes(tool) && (
                <div className="bg-fill-2 flex items-center gap-0.5 rounded-[11px] p-0.5" role="group" aria-label="Shape style">
                  {[false, true].map((f) => (
                    <button
                      key={String(f)}
                      type="button"
                      title={f ? 'Fill' : 'Outline'}
                      aria-label={f ? 'Fill' : 'Outline'}
                      aria-pressed={filled === f}
                      onClick={() => setFilled(f)}
                      className={cn(
                        'flex h-8 items-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-semibold transition-colors',
                        filled === f ? 'bg-card text-label shadow-[0_2px_6px_-2px_rgb(0_0_0/0.25)]' : 'text-label-2 hover:text-label',
                      )}
                    >
                      <ShapeIcon size={15} strokeWidth={2.4} fill={f ? 'currentColor' : 'none'} />
                      {f ? 'Fill' : 'Outline'}
                    </button>
                  ))}
                </div>
              )}
              {tool === 'fill' && (
                <Slider
                  className="min-w-[180px] flex-1"
                  label="Fill tolerance"
                  value={tolerance}
                  min={0}
                  max={100}
                  onChange={setTolerance}
                  display={`${tolerance}%`}
                  preview={
                    <span className="text-label-2 grid h-8 w-8 shrink-0 place-items-center" aria-hidden>
                      <Blend size={18} />
                    </span>
                  }
                />
              )}
              {tool !== 'eraser' && tool !== 'eyedropper' && (
                <Slider
                  className="min-w-[150px] flex-1"
                  label="Opacity"
                  value={Math.round(opacity * 100)}
                  min={10}
                  max={100}
                  step={5}
                  onChange={(v) => setOpacity(v / 100)}
                  display={`${Math.round(opacity * 100)}%`}
                  preview={
                    <span className="grid h-8 w-8 shrink-0 place-items-center" aria-hidden>
                      <span
                        className="relative block h-6 w-6 overflow-hidden rounded-full"
                        style={{
                          background: 'repeating-conic-gradient(#c7cad1 0 25%, #fff 0 50%) 50% / 8px 8px',
                          boxShadow: '0 0 0 1px color-mix(in srgb, var(--label) 14%, transparent)',
                        }}
                      >
                        <span className="absolute inset-0" style={{ background: color, opacity }} />
                      </span>
                    </span>
                  }
                />
              )}
              <div className="ml-auto flex items-center gap-0.5" role="group" aria-label="Background">
                {BACKGROUNDS.map((b) => {
                  const Icon = b.icon;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      title={`Fondo: ${b.label}`}
                      aria-label={`Fondo: ${b.label}`}
                      aria-pressed={bg === b.id}
                      onClick={() => setBg(b.id)}
                      className={cn(
                        'grid h-8 w-8 place-items-center rounded-[9px] transition-colors',
                        bg === b.id ? 'bg-label text-bg' : 'text-label-2 hover:bg-fill-2',
                      )}
                    >
                      <Icon size={16} strokeWidth={2.2} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ------------------------------------------------ surface */}
      <div
        ref={stageRef}
        className={cn(fill ? 'relative grid min-h-[120px] flex-1 place-items-center' : 'contents')}
      >
      <div
        ref={surfaceRef}
        className="relative mx-auto touch-none overflow-hidden rounded-[16px] shadow-[0_1px_2px_rgb(0_0_0/0.06),0_10px_30px_-14px_rgb(0_0_0/0.3),0_0_0_0.5px_var(--separator)] select-none"
        style={{
          aspectRatio: String(aspect),
          ...(fill
            ? fit
              ? { width: fit.w, height: fit.h }
              : { width: '100%', maxHeight: '100%' }
            : { width: `min(100%, calc(${mh} * ${aspect}))` }),
          background:
            bg === 'none'
              ? 'repeating-conic-gradient(#e9ebef 0 25%, #f8f9fa 0 50%) 0 0 / 20px 20px'
              : '#fff',
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {layers}
      </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {onDone && (
        <div className="flex justify-end">
          <Button variant="brand" size={compact && !fill ? 'lg' : 'md'} onClick={done} disabled={busy} className={cn(compact && 'w-full sm:w-auto')}>
            <Check size={19} strokeWidth={2.6} />
            {busy ? 'Saving…' : doneLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

export default DrawingBoard;
