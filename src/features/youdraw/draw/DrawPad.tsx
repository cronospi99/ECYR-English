/* The drawer's pad: paper and tools. */
import { useRef, useState } from 'react';
import { Brush, Eraser, PaintBucket, Pencil, Rainbow, Redo2, Smile, SprayCan, Trash2, Undo2 } from 'lucide-react';
import { t } from '@/features/classwars/i18n';
import { QuickArrow, TOOLS } from '@/components/draw/tools';
import { FilledIcon } from '@/components/draw/parts';
import { QUICK_SHAPES, TAP_PX, isOpenShape, isQuickShape, shapePoints, snapEnd, tapShape, type QuickShape } from '@/components/draw/quickShapes';
import { INK_COLORS, INK_H, INK_SIZES, INK_STAMPS, INK_W, inkTool, inkW, type InkTool, type Stroke, type YdClient } from '../game';
import { InkCanvas } from './InkCanvas';

const PAD_TOOLS: { id: InkTool | 'eraser'; icon: typeof Pencil; en: string; es: string }[] = [
  { id: 'pencil', icon: Pencil, en: 'Pencil', es: 'Lápiz' },
  { id: 'brush', icon: Brush, en: 'Soft brush', es: 'Pincel suave' },
  { id: 'spray', icon: SprayCan, en: 'Spray', es: 'Aerosol' },
  { id: 'rainbow', icon: Rainbow, en: 'Rainbow', es: 'Arcoíris' },
  { id: 'eraser', icon: Eraser, en: 'Eraser', es: 'Borrador' },
  { id: 'fill', icon: PaintBucket, en: 'Fill bucket', es: 'Balde de pintura' },
  { id: 'stamp', icon: Smile, en: 'Stickers', es: 'Stickers' },
];
const SHAPE_NAMES: Record<QuickShape, [string, string]> = {
  line: ['Line', 'Línea'], arrow: ['Arrow', 'Flecha'], rect: ['Rectangle', 'Rectángulo'], ellipse: ['Circle', 'Círculo'], triangle: ['Triangle', 'Triángulo'], star: ['Star', 'Estrella'],
};

/** The drawer's pad: draw with finger, pen or mouse. Same tools as Pass the Doodle: pencil, soft brush, spray, rainbow, eraser, fill bucket, stickers and shapes (drag to size, tap to drop), plus colours, sizes, undo, redo and clear. */
export function DrawPad({ client }: { client: YdClient }) {
  const [c, setC] = useState(0);
  const [w, setW] = useState(1);
  const [tool, setTool] = useState<InkTool | 'eraser' | QuickShape>('pencil');
  const [solid, setSolid] = useState(false);
  const [stamp, setStamp] = useState(0);
  const [, bump] = useState(0);
  const redo = useRef<Stroke[]>([]);
  const id = useRef(Math.floor(Date.now() / 7) % 1_000_000_000);
  const cur = useRef<{ id: number; x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  /** The shape being dragged. It is drawn over the paper until the finger lifts; then it travels as one stroke. */
  const drag = useRef<{ pointer: number; a: { x: number; y: number }; cx: number; cy: number; far: boolean; p: number[] | null } | null>(null);
  const ghost = useRef<SVGPolygonElement>(null);
  const pt = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * INK_W), Math.round(((e.clientY - r.top) / r.height) * INK_H)];
  };
  // the eraser is a white pencil
  const col = tool === 'eraser' ? 1 : tool === 'stamp' ? stamp : c;
  const shape = isQuickShape(tool) ? tool : null, paint = solid && !!client.st?.solid;
  const wv = inkW(w, shape ? (paint && !isOpenShape(shape) ? 'solid' : 'pencil') : tool === 'eraser' ? 'pencil' : (tool as InkTool));
  const show = (p: number[] | null) => {
    const el = ghost.current;
    if (!el) return;
    el.setAttribute('points', p ? p.join(' ') : '');
    el.setAttribute('stroke', INK_COLORS[c]!); el.setAttribute('stroke-width', String(inkTool(wv) === 'solid' ? 0 : INK_SIZES[w]));
    el.setAttribute('fill', inkTool(wv) === 'solid' ? INK_COLORS[c]! : 'none');
  };
  const down = (e: React.PointerEvent) => {
    if (e.button > 0) return;
    e.preventDefault();
    const [x, y] = pt(e);
    if (shape) {
      if (drag.current) return; // a second finger
      (e.target as Element).setPointerCapture?.(e.pointerId);
      drag.current = { pointer: e.pointerId, a: { x, y }, cx: e.clientX, cy: e.clientY, far: false, p: null };
      return;
    }
    const sid = ++id.current;
    if (redo.current.length) { redo.current = []; bump((n) => n + 1); }
    client.draw(sid, col, wv, [x, y]);
    if (tool === 'fill' || tool === 'stamp') return; // one tap, no stroke
    (e.target as Element).setPointerCapture?.(e.pointerId);
    cur.current = { id: sid, x, y };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d) {
      if (e.pointerId !== d.pointer || !shape) return;
      const near = Math.hypot(e.clientX - d.cx, e.clientY - d.cy) < TAP_PX;
      d.far ||= !near;
      const [x, y] = pt(e);
      d.p = near ? null : shapePoints(shape, d.a, snapEnd(shape, d.a, { x, y }, INK_W, INK_H), INK_SIZES[w]!);
      show(d.p);
      return;
    }
    const s = cur.current;
    if (!s) return;
    const evs = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [e.nativeEvent];
    const pts: number[] = [];
    for (const ev of evs.length ? evs : [e.nativeEvent]) {
      const [x, y] = pt(ev);
      if ((x - s.x) ** 2 + (y - s.y) ** 2 < 6) continue;
      // light smoothing: halfway to the finger
      const sx = Math.round((s.x + x) / 2 * 0.4 + x * 0.6), sy = Math.round((s.y + y) / 2 * 0.4 + y * 0.6);
      pts.push(sx, sy);
      s.x = sx; s.y = sy;
    }
    if (pts.length) client.draw(s.id, col, wv, pts);
  };
  /** The finger lifts: a tap drops a shape of a good size; going back to the start cancels it. */
  const drop = (e: React.PointerEvent, keep: boolean) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    drag.current = null;
    show(null);
    const p = !shape || !keep ? null : d.far ? d.p : shapePoints(shape, ...tapShape(shape, d.a, INK_W, INK_H), INK_SIZES[w]!);
    if (!p) return;
    redo.current = [];
    client.draw(++id.current, c, wv, p);
    bump((n) => n + 1);
  };
  const up = (e: React.PointerEvent) => {
    if (drag.current) return drop(e, true);
    const s = cur.current;
    if (s) { const [x, y] = pt(e); if ((x - s.x) ** 2 + (y - s.y) ** 2 >= 4) client.draw(s.id, col, wv, [x, y]); }
    cur.current = null;
  };
  const undo = () => {
    const last = client.ink.strokes[client.ink.strokes.length - 1];
    if (!last) return;
    redo.current.push({ ...last, p: [...last.p] });
    client.undo();
    bump((n) => n + 1);
  };
  const again = () => {
    const s = redo.current.pop();
    if (!s) return;
    const sid = ++id.current;
    for (let i = 0; i < s.p.length; i += 800) client.draw(sid, s.c, s.w, s.p.slice(i, i + 800));
    bump((n) => n + 1);
  };
  return (
    <>
      <div ref={box} className="yd-paper touch-none select-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => (drag.current ? drop(e, false) : up(e))} onLostPointerCapture={(e) => { drop(e, false); cur.current = null; }} onContextMenu={(e) => e.preventDefault()}>
        <InkCanvas ink={client.ink} className={tool === 'fill' || tool === 'stamp' ? 'cursor-pointer rounded-[14px]' : 'cursor-crosshair rounded-[14px]'}>
          <svg viewBox={`0 0 ${INK_W} ${INK_H}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden data-testid="yd-ghost"><polygon ref={ghost} strokeLinecap="round" strokeLinejoin="round" /></svg>
        </InkCanvas>
      </div>
      <div className="yd-tools" data-testid="yd-tools">
        {PAD_TOOLS.map((x) => (
          <button key={x.id} type="button" onClick={() => setTool(x.id)} aria-label={t(x.en, x.es)} title={t(x.en, x.es)} aria-pressed={tool === x.id}><x.icon size={22} /></button>
        ))}
        {QUICK_SHAPES.map((s) => {
          const Icon = s === 'arrow' ? QuickArrow : TOOLS[s].icon;
          return <button key={s} type="button" onClick={() => setTool(s)} aria-label={t(...SHAPE_NAMES[s])} title={t(...SHAPE_NAMES[s])} aria-pressed={tool === s}><Icon size={22} fill={paint && !isOpenShape(s) ? 'currentColor' : 'none'} /></button>;
        })}
        <button type="button" className="f" onClick={() => { setSolid(!paint); if (!paint && (!shape || isOpenShape(shape))) setTool('rect'); }} disabled={!client.st?.solid} aria-label={t('Filled shapes', 'Formas rellenas')} title={t('Filled shapes', 'Formas rellenas')} aria-pressed={paint}><FilledIcon size={22} on={paint} /></button>
        {INK_SIZES.map((s, i) => (
          <button key={s} type="button" className="s" onClick={() => setW(i)} aria-label={`${t('Size', 'Tamaño')} ${i + 1}`} aria-pressed={w === i}>
            <span className="rounded-full bg-current" style={{ width: 5 + i * 6, height: 5 + i * 6 }} />
          </button>
        ))}
        <button type="button" className="s" onClick={undo} disabled={!client.ink.strokes.length} aria-label={t('Undo', 'Deshacer')}><Undo2 size={22} /></button>
        <button type="button" className="s" onClick={again} disabled={!redo.current.length} aria-label={t('Redo', 'Rehacer')}><Redo2 size={22} /></button>
        <button type="button" className="s" onClick={() => { if (client.ink.strokes.length && confirm(t('Clear the drawing?', '¿Borrar todo el dibujo?'))) { redo.current = []; client.clearInk(); bump((n) => n + 1); } }} aria-label={t('Clear', 'Borrar todo')}><Trash2 size={22} /></button>
        {tool === 'stamp'
          ? INK_STAMPS.map((em, i) => <button key={em} type="button" onClick={() => setStamp(i)} aria-label={`Sticker ${em}`} aria-pressed={stamp === i} className="text-[23px]">{em}</button>)
          : INK_COLORS.map((hex, i) => (
            <button key={hex} type="button" className="c" onClick={() => { setC(i); if (tool === 'eraser') setTool('pencil'); }} aria-label={`${t('Colour', 'Color')} ${i + 1}`} aria-pressed={tool !== 'eraser' && c === i}>
              <span style={{ background: hex, opacity: tool === 'rainbow' ? 0.4 : 1 }} />
            </button>
          ))}
      </div>
    </>
  );
}
