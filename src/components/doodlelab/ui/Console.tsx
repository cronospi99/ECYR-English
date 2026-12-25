import { useEffect, useRef, useState, type ReactNode } from 'react';

/** The host's screen: the game, and a console floating at the bottom. Pages leave room for its real height (--dd-bar). */
export function ConsoleScreen({ bar, testid, children }: { bar: ReactNode; testid?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(74);
  useEffect(() => { const ro = new ResizeObserver(() => setH(ref.current?.offsetHeight ?? 74)); ro.observe(ref.current!); return () => ro.disconnect(); }, []);
  return (
    <div className="relative h-full" style={{ ['--dd-bar' as string]: `${h + 14}px` }}>
      {children}
      <div className="pointer-events-none absolute inset-x-0 bottom-[max(10px,env(safe-area-inset-bottom))] z-40 flex justify-center px-2">
        <div ref={ref} data-testid={testid} className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-[30px] bg-[#0b2a3f] px-3 py-2 shadow-[inset_0_0_0_2px_#d9a441,0_16px_34px_-10px_rgba(3,16,26,.9)]">
          {bar}
        </div>
      </div>
    </div>
  );
}
