import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Smartphone } from 'lucide-react';
import { t } from '@/lib/gameLang';
import { speak } from '@/lib/speech';
import { ASPECT } from './Scene';

export const say = (text: string) => { try { speak(text, { rate: 0.92 }); } catch { /* no voice available */ } };

/** Size of an element, kept up to date (the slot the room has to fit in). */
function useBox(ref: RefObject<HTMLElement | null>) {
  const [b, setB] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // only a real change re-renders, so a resize can never feed itself
    const read = () => setB((p) => (p.w === el.clientWidth && p.h === el.clientHeight ? p : { w: el.clientWidth, h: el.clientHeight }));
    const ro = new ResizeObserver(read);
    ro.observe(el); read();
    return () => ro.disconnect();
  }, [ref]);
  return b;
}

/** The room as big as it fits (keeping its proportions), with the text and the dock around it. */
export function Layout({ text, scene, dock, item }: { text: ReactNode; scene: ReactNode; dock: ReactNode; item: string }) {
  const slot = useRef<HTMLDivElement>(null);
  const box = useBox(slot);
  const w = Math.floor(Math.min(box.w, box.h * ASPECT));
  return (
    <div className="wii-play" data-item={item}>
      <div className="wii-text">{text}</div>
      <div ref={slot} className="wii-slot" data-testid="wii-slot">
        {/* the room sits on its own layer, so its size can never push the slot around */}
        <div className="absolute inset-0 grid place-items-center">
          <div style={{ width: w > 40 ? w : '100%' }}>{scene}</div>
        </div>
      </div>
      <div className="wii-dock @container" data-testid="wii-dock">{dock}</div>
    </div>
  );
}

/** Tip shown on upright phones: the room is wide, so turning the phone makes it bigger. */
export const TurnTip = () => (
  <span className="wii-turn mt-2 items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[12px] font-bold text-white/80 ring-1 ring-white/15">
    <Smartphone size={14} className="rotate-90" />{t('Turn your phone to see this place bigger', 'Gira el celular para ver este lugar más grande')}
  </span>
);
