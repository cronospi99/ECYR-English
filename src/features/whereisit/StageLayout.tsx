import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronRight, Smartphone } from 'lucide-react';
import { RoundTrack, ScoreTag, ToyButton, TopBar, TuneButton } from '@/components/game/toy';
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { speak } from '@/lib/speech';
import type { RoundState } from './engine';
import { ASPECT, type Rect } from './Scene';
import './stage.css';

export const say = (text: string) => { try { speak(text, { rate: 0.92 }); } catch { /* no voice available */ } };

/** Long sentences go in smaller letters. */
export const noteSize = (text: string) => (text.length > 75 ? 'long longer' : text.length > 50 ? 'long' : undefined);

interface Spots { /** the room inside the scene */ room: Rect; /** height of the scene (upright: it ends at the deck) */ h: number; cam: CSSProperties | null; /** free spot for a hint */ tip: CSSProperties | null; /** a phone held upright: turning it helps */ turn: boolean }
/** Room left under the picture for the camera buttons (upright screens). */
const STRIP = 58;

/**
 * The game screen: the 3D scene goes from edge to edge and the pieces (note, trail, shelf, buttons) stand around the
 * room, never on it. The room keeps its proportions inside the free rectangle (`.wp-slot`) and the scene is told where
 * that is. Wide screens: shelf | room | buttons; upright ones: note / room / deck; see stage.css.
 */
export function Layout({ item, title, round, onQuit, note, tray, side, scene, people, done }: {
  item: string; title: string; round: RoundState | null; onQuit: () => void; note: ReactNode; tray?: ReactNode; side: ReactNode; people?: boolean; /** the answer is on screen */ done: boolean;
  scene: (room: Rect, cam: CSSProperties | null, tip: CSSProperties | null) => ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null), slot = useRef<HTMLDivElement>(null);
  const [m, setM] = useState<Spots | null>(null);
  useLayoutEffect(() => {
    const a = root.current, b = slot.current;
    if (!a || !b) return;
    const read = () => {
      const A = a.getBoundingClientRect(), S = b.getBoundingClientRect();
      if (A.width < 40 || S.width < 40 || S.height < 40) return;
      const w = Math.floor(Math.min(S.width, S.height * ASPECT)), h = Math.floor(w / ASPECT), spare = S.height - h;
      const tall = getComputedStyle(b).getPropertyValue('--tall').trim() === '1', up = Number(getComputedStyle(b).getPropertyValue('--up')) || 0, strip = tall && A.width < 700 && spare >= STRIP;
      const x = Math.round(S.left - A.left + (S.width - w) / 2), y = Math.round(S.top - A.top + (tall ? Math.min(people ? 26 : Infinity, Math.max(0, spare - (strip ? STRIP : 0)) / 2) : spare / 2));
      const top = Math.round(S.top - A.top), beside = tall && A.width >= 700;
      const deck = tall && !people ? S.bottom - A.top + 24 : A.height;
      const n: Spots = {
        room: { x, y, w, h }, h: Math.ceil(deck),
        // upright: in the strip under the room, or beside the trail when that row is wide; a small phone has no free spot
        cam: strip ? { top: y + h + 8, right: 10 } : beside ? { top: top - 50, right: 18 } : tall ? null : { top: top - up, right: 'max(16px, env(safe-area-inset-right))' },
        tip: strip ? { top: y + h + 14, left: 10 } : beside ? { top: top - 44, left: 18 } : tall ? null : { top: top + 56 - up, right: 'max(16px, env(safe-area-inset-right))' },
        turn: strip && A.width < 600,
      };
      // only a real change renders, so a resize can never feed itself
      setM((p) => (p && JSON.stringify(p) === JSON.stringify(n) ? p : n));
    };
    const ro = new ResizeObserver(read);
    ro.observe(a); ro.observe(b); read();
    return () => ro.disconnect();
  }, [people]);
  return (
    <div ref={root} className={cn('wp', people && 'wp-people', done && 'wp-done', (people || round?.items.some((i) => (i.text?.length ?? 0) > 50)) && 'wp-longs')} data-item={item} data-testid="wii-stage">
      <div className="wp-scene" style={{ height: m?.h }}>
        {m && scene(m.room, m.cam, m.tip)}
        {m?.turn && m.tip && !done && <span className="wp-chip wp-turn" style={m.tip}><Smartphone size={16} className="rotate-90" />{t('Turn your phone to see it bigger', 'Gira el celular para agrandar')}</span>}
      </div>
      <div className="wp-hud">
        <div className="wp-top" data-testid="wii-hud">
          <TopBar onQuit={onQuit} quitTestId="wii-quit" center={<span className="wp-sign"><span data-testid="wii-round" className="ty-sign">{title}</span></span>}
            right={<>{round && <ScoreTag score={round.score} streak={round.streak} scoreTestId="wii-score" streakTestId="wii-streak" />}<TuneButton className="play" /></>} />
        </div>
        <div className="wp-note">{note}</div>
        {round && <div className="wp-track"><RoundTrack index={round.index} total={round.items.length} results={round.results} label={`${t('Question', 'Pregunta')} ${round.index + 1} / ${round.items.length}`} /></div>}
        {round && <span className="wp-count" data-testid="wii-progress">{round.index + 1} / {round.items.length}</span>}
        <div ref={slot} className="wp-slot" data-testid="wii-slot" />
        {tray && <div className="wp-deck" aria-hidden />}
        {tray && <div className="wp-tray">{tray}</div>}
        <div className="wp-side" data-testid="wii-dock">{side}</div>
      </div>
    </div>
  );
}

/** "Next" stands where "Check" was: it wakes up a moment later, so a double tap never skips the explanation. */
export function NextButton({ last, onNext }: { last: boolean; onNext: () => void }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const id = setTimeout(() => setOn(true), 450); return () => clearTimeout(id); }, []);
  return <ToyButton tone="ink" testId="wii-next" disabled={!on} onClick={onNext} className="wp-go wp-next" iconEnd={<ChevronRight size={24} strokeWidth={3} aria-hidden />}>{last ? t('Finish', 'Terminar') : t('Next', 'Siguiente')}</ToyButton>;
}
