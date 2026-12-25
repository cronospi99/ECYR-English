/**
 * Personaje 3D de Wear Them! (Rocketbox con prendas 3D). Mientras carga, o si el dispositivo no puede, se ve
 * `fallback`; cuando el 3D está listo aparece con un fundido suave.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Traits } from '../traits';
import { castFor, WearStage, type Focus, type Who } from './stage';

interface Props {
  who: Who;
  traits: Traits;
  focus: Focus;
  seed: number;
  /** Cambia en cada acierto (dispara el gesto de alegría). */
  cheer: string | null;
  /** Cambia en cada error. */
  oops: number;
  label: string;
  fallback: ReactNode;
  /** Avisa cuando el 3D está listo (true) o no se pudo (false). */
  onState?: (ok: boolean) => void;
  /** Descarga del personaje, de 0 a 1. */
  onProgress?: (f: number) => void;
  /** Entrega el escenario cuando está listo (los iconos de las tarjetas usan sus mismos cuerpos). */
  onStage?: (s: WearStage | null) => void;
}

type St = 'loading' | 'ready' | 'failed';
/** Veces que se vuelve a montar solo si el dispositivo pierde la GPU, antes de ofrecer "Reintentar". */
const MAX_REBOOTS = 3;

export function RealHero({ who, traits, focus, seed, cheer, oops, label, fallback, onState, onProgress, onStage }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<WearStage | null>(null);
  const shown = useRef<Who | null>(null);
  const [st, setSt] = useState<St>('loading');
  const [pct, setPct] = useState(0);
  const latest = useRef({ who, traits, focus });
  latest.current = { who, traits, focus };
  const seed0 = useRef(seed);
  const notify = useRef(onState);
  notify.current = onState;
  const load = useRef(onProgress);
  load.current = onProgress;
  const give = useRef(onStage);
  give.current = onStage;

  // el escenario se crea una vez por partida (los dos personajes de la partida se descargan juntos)
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let live = true;
    let lost = 0;
    let unwait: (() => void) | null = null;
    const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = Math.min(window.innerWidth, window.innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4;
    const s0 = seed0.current;
    // WebGPU primero; si el dispositivo falla al crear la escena o se pierde (drivers de móvil inestables), se
    // vuelve a montar una vez con WebGL2 antes de rendirse
    const boot = (forceWebGL: boolean) => WearStage.create({
      container: el,
      cast: { man: castFor('man', s0), woman: castFor('woman', s0 + 1) },
      lite: small,
      reducedMotion: reduced,
      forceWebGL,
      onProgress: (f) => { if (live) { setPct(f); load.current?.(f); } },
    }).then(async (s) => {
      if (!live) { s.dispose(); return; }
      try { await s.prepare(latest.current.who, latest.current.traits); } catch (e) { s.dispose(); throw e; }
      if (!live) { s.dispose(); return; }
      if (s.lost) { s.dispose(); throw new Error('GPU perdida al preparar'); }
      stage.current = s;
      const l = latest.current;
      s.dress(l.who, l.traits);
      s.setFocus(l.focus);
      shown.current = l.who;
      // el navegador quitó la GPU (celular en segundo plano, controlador reiniciado): se monta otra vez, siempre
      // con WebGL2, cuando la página vuelva a verse
      s.onLost = () => {
        if (!live) return;
        give.current?.(null);
        if (stage.current === s) stage.current = null;
        s.dispose();
        if (++lost > MAX_REBOOTS) { setSt('failed'); notify.current?.(false); return; }
        console.warn('[wear] GPU perdida: se vuelve a montar con WebGL2');
        setSt('loading');
        if (!document.hidden) { boot(true); return; }
        const onShow = () => { if (!document.hidden) { unwait?.(); boot(true); } };
        document.addEventListener('visibilitychange', onShow);
        unwait = () => { document.removeEventListener('visibilitychange', onShow); unwait = null; };
      };
      if (typeof window !== 'undefined') (window as unknown as { __wearStage?: WearStage }).__wearStage = s;
      setSt('ready');
      notify.current?.(true);
      give.current?.(s);
    }).catch((e) => {
      if (!live) return;
      if (!forceWebGL && typeof navigator !== 'undefined' && 'gpu' in navigator) {
        console.warn('[wear] WebGPU no disponible, se intenta con WebGL2', e);
        // el lienzo del intento fallido ya no sirve
        el.querySelectorAll('canvas').forEach((c) => c.remove());
        boot(true);
        return;
      }
      console.warn('[wear] 3D no disponible', e);
      setSt('failed');
      notify.current?.(false);
    });
    boot(false);
    return () => {
      live = false;
      unwait?.();
      if (stage.current) give.current?.(null);
      stage.current?.dispose();
      stage.current = null;
      shown.current = null;
    };
  }, []);

  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    const same = shown.current === who;
    s.dress(who, traits, { animate: same });
    shown.current = who;
  }, [who, traits, st]);

  useEffect(() => { stage.current?.setFocus(focus); }, [focus, st]);
  useEffect(() => { if (cheer) stage.current?.celebrate(); }, [cheer]);
  useEffect(() => { if (oops) stage.current?.shrug(); }, [oops]);

  return (
    <div className="relative h-full w-full" role="img" aria-label={label} data-wt-hero={st === 'ready' ? 'ready' : 'pending'} data-wt-3d={st}>
      {st !== 'ready' && <div className="absolute inset-0">{fallback}</div>}
      <div ref={box} className="absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none" style={{ opacity: st === 'ready' ? 1 : 0, visibility: st === 'failed' ? 'hidden' : 'visible' }} />
      {st === 'loading' && pct > 0 && pct < 1 && (
        <div className="wt-pct" aria-hidden><i style={{ transform: `scaleX(${pct})` }} /></div>
      )}
    </div>
  );
}

/** Zona del cuerpo que mira la cámara para cada prenda. */
export function focusFor(key: string, slot: string): Focus {
  switch (key) {
    case 'earmuffs': case 'earrings': return 'ears';
    case 'glasses': case 'sunglasses': return 'eyes';
    case 'necklace': case 'scarf': return 'neck';
    case 'tie': case 'bowTie': return key === 'bowTie' ? 'neck' : 'top';
    case 'watch': return 'watch';
    case 'bracelet': return 'bracelet';
    case 'headband': return 'head';
    case 'backpack': return 'back';
    case 'handbag': case 'umbrella': return 'carry';
  }
  switch (slot) {
    case 'head': return 'head';
    case 'eyes': return 'eyes';
    case 'neck': return 'neck';
    case 'top': return 'top';
    case 'outer': return 'outer';
    case 'bottoms': return 'bottoms';
    case 'feet': return 'feet';
    case 'hands': return 'hands';
    case 'carry': return 'carry';
    default: return 'full';
  }
}
