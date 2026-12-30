/* Drawing on a phone, the same in You Draw and Pass the Doodle: the sheet takes the screen and one bar holds the
   tools. What there are several of (brushes, shapes, stickers, colours) sits in a group that opens over the bar
   and folds away as soon as you draw; the last key opens everything at once. On tall phones, where there is room
   to spare under the sheet, the open group stays there without covering the drawing.
   Computers, tablets and the projector keep their own layouts. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Brush, ChevronDown, ChevronUp, Eraser, PaintBucket, Pencil, Rainbow, Redo2, Smile, SprayCan, Trash2, Undo2, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { t } from '@/features/classwars/i18n';
import { FilledIcon } from '@/components/draw/parts';
import { QUICK_SHAPES, isOpenShape, isQuickShape, type QuickShape } from '@/components/draw/quickShapes';
import { QuickArrow, TOOLS } from '@/components/draw/tools';
import { useMedia } from '../hooks';
import './desk.css';

export type DeskTool = 'pencil' | 'brush' | 'spray' | 'rainbow' | 'fill' | 'eraser' | 'stamp' | QuickShape;
/** Everything the bar needs from a drawing pad, whoever keeps the drawing. */
export interface DeskKit {
  tool: string; pick: (t: DeskTool) => void;
  filled: boolean; canFill: boolean; onFilled: () => void;
  colors: { hex: string; name: string }[]; color: string; onColor: (hex: string) => void;
  /** Any other colour (a native picker). */ custom?: ReactNode;
  sizes: { v: number; dot: number }[]; size: number; onSize: (v: number) => void;
  stamps: string[]; stamp: string; onStamp: (s: string) => void;
  undo: () => void; redo: () => void; clear: () => void; canUndo: boolean; canRedo: boolean; canClear: boolean;
  /** Symmetry, where the pad has it. */ extra?: ReactNode;
  /** Nothing drawn yet. */ blank: boolean;
}

const BRUSHES: { id: DeskTool; icon: LucideIcon; en: string; es: string }[] = [
  { id: 'pencil', icon: Pencil, en: 'Pencil', es: 'Lápiz' },
  { id: 'brush', icon: Brush, en: 'Soft brush', es: 'Pincel suave' },
  { id: 'spray', icon: SprayCan, en: 'Spray', es: 'Aerosol' },
  { id: 'rainbow', icon: Rainbow, en: 'Rainbow', es: 'Arcoíris' },
  { id: 'fill', icon: PaintBucket, en: 'Fill bucket', es: 'Balde de pintura' },
];
export const SHAPE_NAMES: Record<QuickShape, [string, string]> = {
  line: ['Line', 'Línea'], arrow: ['Arrow', 'Flecha'], rect: ['Rectangle', 'Rectángulo'], ellipse: ['Circle', 'Círculo'], triangle: ['Triangle', 'Triángulo'], star: ['Star', 'Estrella'],
};
const shapeIcon = (s: QuickShape) => (s === 'arrow' ? QuickArrow : TOOLS[s].icon);
type Group = 'brush' | 'shape' | 'stamp' | 'color' | 'all';
/** Room (px) needed under the sheet for a group to stay open without covering it. */
const DOCK = 164, BAR = 64;

export function DrawDesk({ kit, ratio, hint, children }: { kit: DeskKit; /** Width / height of the sheet. */ ratio: number; hint: string; children: ReactNode }) {
  const flat = useMedia('(orientation: landscape)');
  const root = useRef<HTMLDivElement>(null), [spare, setSpare] = useState(0);
  const [open, setOpen] = useState<Group | null | undefined>(undefined), [ask, setAsk] = useState(false);
  /** The reminder on the paper leaves with the first touch. */
  const [begun, setBegun] = useState(false);
  const last = useRef<{ brush: DeskTool; shape: DeskTool }>({ brush: 'pencil', shape: 'rect' });
  if (isQuickShape(kit.tool)) last.current.shape = kit.tool;
  else if (BRUSHES.some((b) => b.id === kit.tool)) last.current.brush = kit.tool as DeskTool;
  useEffect(() => {
    const el = root.current!;
    const ro = new ResizeObserver(() => { const h = el.clientHeight - BAR; setSpare(flat ? 0 : Math.floor(h - Math.min(h, el.clientWidth / ratio))); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ratio, flat]);
  const dock = spare >= DOCK;
  // with room to spare the colours start open; without it, the sheet starts clear
  const now: Group | null = open === undefined ? (dock ? 'color' : null) : open;
  const show = (g: Group | null) => { setOpen(g); setAsk(false); };
  const toggle = (g: Group) => show(now === g ? null : g);
  /** A tool chosen: a group folds away by itself, unless it isn't in the way. */
  const pick = (x: DeskTool) => { kit.pick(x); if (!dock && now !== 'all') show(null); };
  const enter = (g: 'brush' | 'shape' | 'stamp') => { const in_ = g === 'stamp' ? kit.tool === 'stamp' : g === 'shape' ? isQuickShape(kit.tool) : BRUSHES.some((b) => b.id === kit.tool); if (!in_) kit.pick(g === 'stamp' ? 'stamp' : last.current[g]); toggle(g); };
  const BrushNow = BRUSHES.find((b) => b.id === last.current.brush)!, ShapeNow = shapeIcon(last.current.shape as QuickShape);
  const dot = kit.sizes.find((s) => s.v === kit.size)?.dot ?? 12;

  const brushes = <div className="dk-grid" role="group" aria-label={t('Brushes', 'Pinceles')}>{BRUSHES.map((b) => <button key={b.id} type="button" onClick={() => pick(b.id)} aria-label={t(b.en, b.es)} aria-pressed={kit.tool === b.id}><b.icon size={23} /></button>)}</div>;
  const shapes = (
    <div className="dk-grid" role="group" aria-label={t('Shapes', 'Formas')}>
      {QUICK_SHAPES.map((s) => { const Icon = shapeIcon(s); return <button key={s} type="button" onClick={() => pick(s)} aria-label={t(...SHAPE_NAMES[s])} aria-pressed={kit.tool === s}><Icon size={23} fill={kit.filled && !isOpenShape(s) ? 'currentColor' : 'none'} /></button>; })}
      <button type="button" className="f" onClick={kit.onFilled} disabled={!kit.canFill} aria-label={t('Filled shapes', 'Formas rellenas')} aria-pressed={kit.filled}><FilledIcon size={23} on={kit.filled} /></button>
    </div>
  );
  const stamps = <div className="dk-grid dk-stamps" role="group" aria-label="Stickers">{kit.stamps.map((s) => <button key={s} type="button" onClick={() => { kit.onStamp(s); pick('stamp'); }} aria-label={`Sticker ${s}`} aria-pressed={kit.tool === 'stamp' && kit.stamp === s}>{s}</button>)}</div>;
  const sizes = <div className="dk-grid" role="group" aria-label={t('Sizes', 'Tamaños')}>{kit.sizes.map((s, i) => <button key={s.v} type="button" onClick={() => kit.onSize(s.v)} aria-label={`${t('Size', 'Tamaño')} ${i + 1}`} aria-pressed={kit.size === s.v}><i className="dk-dot" style={{ width: s.dot, height: s.dot }} /></button>)}</div>;
  const colors = (
    <div className="dk-grid" role="group" aria-label={t('Colours', 'Colores')}>
      {kit.colors.map((c) => <button key={c.hex} type="button" className="c" onClick={() => { kit.onColor(c.hex); if (now === 'color' && !dock) show(null); }} aria-label={c.name} aria-pressed={kit.tool !== 'eraser' && kit.color === c.hex}><span style={{ background: c.hex, opacity: kit.tool === 'rainbow' ? 0.4 : 1 }} /></button>)}
      {kit.custom && <span className="c">{kit.custom}</span>}
    </div>
  );
  const undo = <button type="button" onClick={kit.undo} disabled={!kit.canUndo} aria-label={t('Undo', 'Deshacer')}><Undo2 size={23} /></button>;
  const redo = <button type="button" className="dk-redo" onClick={kit.redo} disabled={!kit.canRedo} aria-label={t('Redo', 'Rehacer')}><Redo2 size={23} /></button>;
  const wipe = ask ? (
    <div className="dk-ask" role="alertdialog" aria-label={t('Clear the drawing?', '¿Borrar todo el dibujo?')}>
      <b>{t('Clear the drawing?', '¿Borrar todo el dibujo?')}</b>
      <button type="button" className="go" onClick={() => { kit.clear(); show(null); }}>{t('Yes, clear', 'Sí, borrar')}</button>
      <button type="button" onClick={() => setAsk(false)}>{t('No', 'No')}</button>
    </div>
  ) : (
    <div className="dk-grid" role="group" aria-label={t('Drawing', 'Dibujo')}>
      {undo}{redo}
      <button type="button" className="dk-wide" onClick={() => setAsk(true)} disabled={!kit.canClear}><Trash2 size={21} /> {t('Clear all', 'Borrar todo')}</button>
    </div>
  );
  const h = (en: string, es: string) => <h3>{t(en, es)}</h3>;
  const panel = now && (
    <div key={now} className={cn('dk-panel', dock ? 'dock' : 'over')} style={dock ? { maxHeight: spare - 8 } : undefined} data-testid="dk-panel" data-group={now}>
      {now === 'brush' && <>{brushes}{kit.extra}</>}
      {now === 'shape' && shapes}
      {now === 'stamp' && stamps}
      {now === 'color' && <>{sizes}{colors}</>}
      {now === 'all' && <>{wipe}{h('Brushes', 'Pinceles')}{brushes}{kit.extra}{h('Shapes', 'Formas')}{shapes}{h('Size and colour', 'Tamaño y color')}{sizes}{colors}{h('Stickers', 'Stickers')}{stamps}</>}
    </div>
  );
  /** A key that opens a group: the little corner says there is more inside. */
  const key = (g: Group, on: boolean, en: string, es: string, icon: ReactNode, act: () => void) => <button type="button" className="g" onClick={act} aria-label={t(en, es)} aria-pressed={on} aria-expanded={now === g}>{icon}</button>;
  return (
    <div ref={root} className={cn('dk', flat && 'flat', dock && 'roomy')} style={{ ['--ar' as string]: ratio }} data-testid="dk">
      <div className="dk-stage">
        {/* drawing puts the open group away, in the same gesture */}
        <div className="dk-paper" data-testid="dk-paper" onPointerDownCapture={() => { setBegun(true); if (now && !dock) show(null); }}>
          {children}
          {kit.blank && !begun && <p className="dk-hint" aria-hidden>{hint}</p>}
        </div>
      </div>
      {panel}
      <div className="dk-bar" role="toolbar" aria-label={t('Drawing tools', 'Herramientas de dibujo')} data-testid="dk-bar">
        {key('brush', BRUSHES.some((b) => b.id === kit.tool), 'Brushes', 'Pinceles', <BrushNow.icon size={24} />, () => enter('brush'))}
        <button type="button" onClick={() => { kit.pick('eraser'); if (!dock) show(null); }} aria-label={t('Eraser', 'Borrador')} aria-pressed={kit.tool === 'eraser'}><Eraser size={24} /></button>
        {key('shape', isQuickShape(kit.tool), 'Shapes', 'Formas', <ShapeNow size={24} fill={kit.filled && !isOpenShape(last.current.shape as QuickShape) ? 'currentColor' : 'none'} />, () => enter('shape'))}
        {key('stamp', kit.tool === 'stamp', 'Stickers', 'Stickers', <Smile size={24} />, () => enter('stamp'))}
        {key('color', false, 'Size and colour', 'Tamaño y color', <span className="dk-ink" style={{ background: kit.color }}><i style={{ width: Math.min(20, dot), height: Math.min(20, dot) }} /></span>, () => toggle('color'))}
        {undo}{redo}
        <button type="button" className="all" onClick={() => toggle('all')} aria-label={now === 'all' ? t('Fewer tools', 'Menos herramientas') : t('All tools', 'Todas las herramientas')} aria-expanded={now === 'all'}>{now === 'all' ? <ChevronDown size={26} /> : <ChevronUp size={26} />}</button>
      </div>
    </div>
  );
}
