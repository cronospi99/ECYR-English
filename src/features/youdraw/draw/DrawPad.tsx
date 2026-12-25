/* The drawer's pad: paper and tools. */
import { useRef, useState } from 'react';
import { Brush, Eraser, PaintBucket, Pencil, Rainbow, Redo2, Smile, SprayCan, Trash2, Undo2 } from 'lucide-react';
import { t } from '@/features/classwars/i18n';
import { INK_COLORS, INK_H, INK_SIZES, INK_STAMPS, INK_W, inkW, type InkTool, type Stroke, type YdClient } from '../game';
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

/** The drawer's pad: draw with finger, pen or mouse. Same tools as Pass the Doodle: pencil, soft brush, spray, rainbow, eraser, fill bucket and stickers, plus colours, sizes, undo, redo and clear. */
export function DrawPad({ client }: { client: YdClient }) {
  const [c, setC] = useState(0);
  const [w, setW] = useState(1);
  const [tool, setTool] = useState<InkTool | 'eraser'>('pencil');
  const [stamp, setStamp] = useState(0);
  const [, bump] = useState(0);
  const redo = useRef<Stroke[]>([]);
  const id = useRef(Math.floor(Date.now() / 7) % 1_000_000_000);
  const cur = useRef<{ id: number; x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const pt = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * INK_W), Math.round(((e.clientY - r.top) / r.height) * INK_H)];
  };
  // the eraser is a white pencil
  const col = tool === 'eraser' ? 1 : tool === 'stamp' ? stamp : c;
  const wv = inkW(w, tool === 'eraser' ? 'pencil' : tool);
  const down = (e: React.PointerEvent) => {
    if (e.button > 0) return;
    e.preventDefault();
    const [x, y] = pt(e);
    const sid = ++id.current;
    if (redo.current.length) { redo.current = []; bump((n) => n + 1); }
    client.draw(sid, col, wv, [x, y]);
    if (tool === 'fill' || tool === 'stamp') return; // one tap, no stroke
    (e.target as Element).setPointerCapture?.(e.pointerId);
    cur.current = { id: sid, x, y };
  };
  const move = (e: React.PointerEvent) => {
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
  const up = (e: React.PointerEvent) => {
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
      <div ref={box} className="yd-paper touch-none select-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={() => { cur.current = null; }}>
        <InkCanvas ink={client.ink} className={tool === 'fill' || tool === 'stamp' ? 'cursor-pointer rounded-[14px]' : 'cursor-crosshair rounded-[14px]'} />
      </div>
      <div className="yd-tools" data-testid="yd-tools">
        {PAD_TOOLS.map((x) => (
          <button key={x.id} type="button" onClick={() => setTool(x.id)} aria-label={t(x.en, x.es)} title={t(x.en, x.es)} aria-pressed={tool === x.id}><x.icon size={22} /></button>
        ))}
        {INK_SIZES.map((s, i) => (
          <button key={s} type="button" onClick={() => setW(i)} aria-label={`${t('Size', 'Tamaño')} ${i + 1}`} aria-pressed={w === i}>
            <span className="rounded-full bg-current" style={{ width: 5 + i * 6, height: 5 + i * 6 }} />
          </button>
        ))}
        <button type="button" onClick={undo} disabled={!client.ink.strokes.length} aria-label={t('Undo', 'Deshacer')}><Undo2 size={22} /></button>
        <button type="button" onClick={again} disabled={!redo.current.length} aria-label={t('Redo', 'Rehacer')}><Redo2 size={22} /></button>
        <button type="button" onClick={() => { if (client.ink.strokes.length && confirm(t('Clear the drawing?', '¿Borrar todo el dibujo?'))) { redo.current = []; client.clearInk(); bump((n) => n + 1); } }} aria-label={t('Clear', 'Borrar todo')}><Trash2 size={22} /></button>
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
