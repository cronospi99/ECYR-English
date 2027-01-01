/* The hatch behind the menus. The 3D vault is loaded on the side; until it is
   ready (or without WebGL) the painted door stands in. Pressing Play runs the
   film on whichever is up, with the same cues, and ends in black. */
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import type { DoorPlan } from '../audio';
import { feedback } from '../feedback';
import type { Quality } from '../view';
import type { VaultView } from '../vault';
import { art } from './assets';

const portrait = '(orientation: portrait)';
const watch = (f: () => void) => { const m = matchMedia(portrait); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
const usePortrait = () => useSyncExternalStore(watch, () => matchMedia(portrait).matches, () => false);

/** A box on the door picture, from pixels of the 1920x1080 original. */
function at(tall: boolean, x: number, y: number, w: number, h: number): CSSProperties {
  const [ox, W] = tall ? [720, 1170] : [0, 1920];
  return { left: `${((x - ox) / W) * 100}%`, top: `${(y / 1080) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / 1080) * 100}%` };
}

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
  return H > W ? { x: 0, y: 0, w: W, h: Math.max(H * 0.35, panel.top) } : { x: panel.right, y: 0, w: Math.max(W * 0.35, W - panel.right), h: H };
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
  const tall = usePortrait();
  const host = useRef<HTMLDivElement>(null);
  const vault = useRef<VaultView | null>(null);
  const [ready, setReady] = useState(false);
  const [film, setFilm] = useState<DoorPlan | null>(null);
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
      setReady(true);
      (window as unknown as { __cndVault?: () => unknown }).__cndVault = view.stats;
    }).catch((why) => {
      console.info('Conditionals: the 3D hatch is not available.', why);
      setReady(false);
      drop();
    });
    return () => { gone = true; observer.disconnect(); drop(); };
  }, []);

  useEffect(() => { vault.current?.setPaused(paused); }, [paused, ready]);
  useEffect(() => { vault.current?.setReduced(still); }, [still, ready]);
  useEffect(() => { vault.current?.hover(hover); }, [hover, ready]);

  useEffect(() => {
    if (!opening) return;
    const plan = latest.current.doorPlan(quick);
    const v = vault.current;
    let bolts = 0, done = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const cue = (name: 'wheel' | 'bolt' | 'leak' | 'unseal' | 'flood' | 'submerged' | 'black') => {
      if (name === 'wheel' || name === 'flood') feedback.emit(name, { fast: quick });
      else if (name === 'bolt') feedback.emit(name, { index: Math.min(3, bolts++) as 0 | 1 | 2 | 3 });
      else feedback.emit(name);
    };
    const end = () => { if (!done) { done = true; latest.current.onOpened(); } };
    let skip: () => void;
    if (v) {
      void v.open({ quick, plan, onCue: cue }).then(end);
      skip = () => v.skip();
    } else {
      // the painted door: the same cues on the same beat
      const calm = latest.current.still;
      setFilm(plan);
      const later = (ms: number, f: () => void) => timers.push(setTimeout(f, ms));
      const black = () => { cue('black'); end(); };
      if (calm) { cue('wheel'); later(600, black); }
      else {
        later(plan.wheel, () => cue('wheel'));
        plan.bolts.forEach((ms) => later(ms, () => cue('bolt')));
        (['leak', 'unseal', 'flood', 'submerged'] as const).forEach((n) => later(plan[n], () => cue(n)));
        later(plan.black, black);
      }
      skip = () => { timers.forEach(clearTimeout); black(); };
    }
    const press = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (!done) skip();
    };
    // armed a moment later, so the press (or double press) that started it does not skip
    const arm = setTimeout(() => { addEventListener('pointerdown', press); addEventListener('keydown', press); }, 450);
    return () => {
      clearTimeout(arm); timers.forEach(clearTimeout);
      removeEventListener('pointerdown', press); removeEventListener('keydown', press);
    };
  }, [opening, quick]);

  const vars = film ? ({ '--wheel': `${film.spin}ms`, '--bolt': `${film.bolts[0]}ms`, '--swing': `${film.unseal}ms`, '--flood': `${film.flood}ms`, '--rise': `${film.black - film.flood}ms` } as CSSProperties) : undefined;
  return (
    <div className={`cnd-door${opening && film ? ' opening' : ''}${ready ? ' live' : ''}`} style={vars} aria-hidden>
      <div className="cnd-door-pic">
        <img className="cnd-door-bg" src={art(tall ? 'menu-tall' : 'menu-wide')} alt="" />
        <img className="cnd-beyond" src={art('beyond')} alt="" style={at(tall, 978, 113, 656, 656)} />
        <div className="cnd-leaf" style={at(tall, 968, 103, 676, 676)}>
          <img src={art('door')} alt="" />
          <img className="cnd-wheel" src={art('wheel')} alt="" />
        </div>
        <img className="cnd-bolt l" src={art('bolt-l')} alt="" style={at(tall, 964, 440, 230, 54)} />
        <img className="cnd-bolt r" src={art('bolt-r')} alt="" style={at(tall, 1416, 440, 246, 54)} />
      </div>
      <div className="cnd-flood" />
      <div ref={host} className="cnd-vault" />
    </div>
  );
}
