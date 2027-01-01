/* The hatch behind the menus: a 3D room loaded on the side. Until it is ready a
   still of that same room stands in. Pressing Play runs the film and ends in
   black; without WebGL (or if it fails) the still simply fades to black. */
import { useEffect, useRef, useState } from 'react';
import { t } from '@/lib/gameLang';
import type { DoorPlan } from '../audio';
import { feedback } from '../feedback';
import type { Quality } from '../view';
import type { VaultView } from '../vault';
import { art } from './assets';

/** The longest an early Play waits for the room before going on without it. */
const PATIENCE = 4000;

const webgl = () => {
  try {
    if (new URLSearchParams(location.search).get('view') === '2d') return false;
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
};

/** The part of the screen the menu panel leaves free; undefined when it covers everything. */
function free(W: number, H: number) {
  const panel = document.querySelector('.cnd-menu:not(.levels)')?.getBoundingClientRect();
  if (!panel) return undefined;
  return H > W ? { x: 0, y: 0, w: W, h: Math.max(H * 0.3, panel.top) } : { x: panel.right, y: 0, w: Math.max(W * 0.3, W - panel.right), h: H };
}

interface Props {
  opening: boolean;
  /** From the level screen: the short film. */
  quick: boolean;
  still: boolean;
  paused: boolean;
  hover: boolean;
  quality: Quality;
  doorPlan: (fast: boolean) => DoorPlan;
  /** The screen is black: the map may be put up. */
  onOpened: () => void;
}

export default function Door(props: Props) {
  const { opening, quick, still, paused, hover } = props;
  const host = useRef<HTMLDivElement>(null);
  const vault = useRef<VaultView | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'none'>(() => (webgl() ? 'loading' : 'none'));
  const [waited, setWaited] = useState(false);
  const skip = useRef<() => void>(() => {});
  const latest = useRef(props);
  useEffect(() => { latest.current = props; });

  useEffect(() => {
    if (!webgl()) return;
    const el = host.current!;
    const canvas = document.createElement('canvas');
    el.appendChild(canvas);
    let gone = false, view: VaultView | null = null;
    const drop = () => {
      const v = view;
      view = null;
      vault.current = null;
      if (v) { v.dispose(); v.renderer.forceContextLoss(); }
      canvas.remove();
    };
    const size = () => view?.resize({ width: el.clientWidth, height: el.clientHeight, free: free(el.clientWidth, el.clientHeight) });
    const observer = new ResizeObserver(size);
    void import('../vault').then(async ({ createVaultView }) => {
      if (gone) return;
      const q = latest.current.quality;
      view = createVaultView(canvas, { tier: q === 'low' || Math.min(innerWidth, innerHeight) < 500 ? 'low' : q === 'high' ? 'high' : 'medium', reduced: latest.current.still });
      size();
      await view.ready;
      if (gone || !view) return;
      vault.current = view;
      observer.observe(el);
      size();
      setState('ready');
      (window as unknown as { __cndVault?: () => unknown }).__cndVault = view.stats;
    }).catch((why) => {
      console.info('Conditionals: the 3D hatch is not available.', why);
      if (!gone) setState('none');
      drop();
    });
    return () => { gone = true; observer.disconnect(); drop(); };
  }, []);

  // under a panel or the tutorial the hatch stands still
  const [covered, setCovered] = useState(false);
  useEffect(() => feedback.on(({ name }) => { if (name === 'pause' || name === 'resume') setCovered(name === 'pause'); }), []);
  useEffect(() => { vault.current?.setPaused(paused || covered); }, [paused, covered, state]);
  useEffect(() => { vault.current?.setReduced(still); }, [still, state]);
  useEffect(() => { vault.current?.hover(hover); }, [hover, state]);

  // Play before the room is there: wait for it, but not for long
  useEffect(() => {
    if (!opening || state !== 'loading') return;
    const late = setTimeout(() => setWaited(true), PATIENCE);
    return () => clearTimeout(late);
  }, [opening, state]);
  const go = opening && (state !== 'loading' || waited);

  useEffect(() => {
    if (!opening) return;
    let done = false, timer: ReturnType<typeof setTimeout> | undefined;
    let bolts = 0;
    const cue = (name: 'wheel' | 'bolt' | 'leak' | 'unseal' | 'flood' | 'submerged' | 'black') => {
      if (name === 'wheel' || name === 'flood') feedback.emit(name, { fast: quick });
      else if (name === 'bolt') feedback.emit(name, { index: Math.min(3, bolts++) as 0 | 1 | 2 | 3 });
      else feedback.emit(name);
    };
    const end = () => { if (!done) { done = true; latest.current.onOpened(); } };
    const black = () => { cue('black'); end(); };
    const v = go ? vault.current : null;
    if (v) {
      void v.open({ quick, plan: latest.current.doorPlan(quick), onCue: cue }).then(end);
      skip.current = () => v.skip();
    } else if (go) {
      cue('wheel');
      timer = setTimeout(black, 900);
      skip.current = () => { clearTimeout(timer); black(); };
    } else skip.current = black; // still loading: skipping goes straight to the map
    const press = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (!done) skip.current();
    };
    // armed a moment later, so the press (or double press) that started it does not skip
    const arm = setTimeout(() => { addEventListener('pointerdown', press); addEventListener('keydown', press); }, 450);
    return () => {
      clearTimeout(arm); clearTimeout(timer);
      removeEventListener('pointerdown', press); removeEventListener('keydown', press);
    };
  }, [opening, quick, go]);

  return (
    <>
      <div className={`cnd-door${state === 'ready' ? ' live' : ''}${go && state !== 'ready' ? ' closing' : ''}`} aria-hidden>
        <picture>
          <source media="(orientation: portrait)" srcSet={art('vault-tall')} />
          <img className="cnd-still" src={art('vault-wide')} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
        </picture>
        <div ref={host} className="cnd-vault" />
      </div>
      {opening && (
        <div className="cnd-opening">
          {!go && <span className="cnd-wait" role="status"><i aria-hidden />{t('Opening', 'Abriendo')}</span>}
          <button type="button" className="cnd-skip" data-testid="skip" onPointerDown={(e) => { e.stopPropagation(); skip.current(); }} onClick={() => skip.current()}>{t('Skip', 'Saltar')}</button>
        </div>
      )}
    </>
  );
}
