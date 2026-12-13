import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { renderCharacterSVG } from './render';
import { BAND_Y, CHAR_H, type Placed, type World } from './layout';
import { mulberry32 } from './traits';
import type { Anchor } from './anchors';
import { SceneBg, SceneFg, type SceneId } from './Scenes';
import { crowdSpriteRes, useAnchorSprites, useCrowdSprites, useSceneImage } from './gfx/hooks';
import { canRender3D, dropCelebrations, peekCelebration, prepareCelebration, spriteResFor, type Celebration, type SpriteRes, type WalkSheet } from './gfx/engine';
import { planWalkers, useWalkerLoop, useWalkSheets } from './Walkers';
import { anchorFrame, PX_PER_UNIT } from './gfx/props';
import { BAND_DECOR, decorFrame, isAnchorKind, type DecorKind, type PropKind } from './gfx/decor';
import { anchorSVG } from './gfx/anchorSvg';
import { groundScale, lookOf, type SceneLook } from './gfx/ground';
import { displayItems, feetFor, FeetOverlay, FOOT, LITE, ShadowLayer, useGroundSampler, WalkerShadow, type Caster, type FeetSpec } from './Ground';
import { LifeCanvas, useLife } from './Life';

/**
 * Perspectiva aérea: la gente del fondo se ve un poco más clara y con menos contraste (como el aire real),
 * lo que separa los tres planos de profundidad sin que la ropa deje de leerse.
 */
const AERIAL = ['saturate(0.9) contrast(0.93) brightness(1.04)', 'saturate(0.96) contrast(0.97) brightness(1.015)', ''] as const;
function gradeOf(look: SceneLook | null | undefined, band: 0 | 1 | 2): string | undefined {
  if (!look) return undefined;
  return `${look.grade} ${AERIAL[band]}`.trim();
}

const CSS = `
@keyframes ft-bob{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.012)}}
.ft-bob{animation:ft-bob var(--ft-bd) ease-in-out infinite;animation-delay:var(--ft-bl);transform-origin:50% 100%}
@keyframes ft-jump{0%{transform:translateY(0) scale(1,1)}12%{transform:translateY(0) scale(1.07,.9)}34%{transform:translateY(-18%) scale(.96,1.05)}54%{transform:translateY(0) scale(1.06,.93)}68%{transform:translateY(-6%) scale(.99,1.01)}82%,100%{transform:translateY(0) scale(1,1)}}
.ft-jump{animation:ft-jump .85s cubic-bezier(.3,.7,.4,1) 2;transform-origin:50% 100%}
@keyframes ft-shake{0%,100%{transform:translateX(0) rotate(0)}18%{transform:translateX(-8%) rotate(-3deg)}38%{transform:translateX(7%) rotate(3deg)}58%{transform:translateX(-4%) rotate(-1.5deg)}78%{transform:translateX(2%) rotate(.5deg)}}
.ft-shake{animation:ft-shake .5s ease-in-out 1;transform-origin:50% 100%}
@keyframes ft-ring{0%{transform:scale(.3);opacity:0}45%{opacity:1}70%{transform:scale(1.08)}100%{transform:scale(1);opacity:1}}
.ft-ring{animation:ft-ring .5s cubic-bezier(.2,.8,.3,1.2) both}
@keyframes ft-ripple{0%{transform:scale(.7);opacity:.85}100%{transform:scale(1.9);opacity:0}}
.ft-ripple{animation:ft-ripple 1.3s ease-out infinite}
@keyframes ft-spark{0%{transform:translate(-50%,-50%) scale(.3) rotate(0);opacity:0}25%{opacity:1}100%{transform:translate(calc(-50% + var(--sx)),calc(-50% + var(--sy))) scale(1) rotate(160deg);opacity:0}}
.ft-spark{animation:ft-spark .9s ease-out both}
@keyframes ft-dim{to{opacity:.42}}
.ft-dim{animation:ft-dim .3s ease-out .45s both}
@media (prefers-reduced-motion: reduce){.ft-bob,.ft-jump,.ft-shake,.ft-ripple,.ft-ring,.ft-spark{animation:none}.ft-dim{animation:none;opacity:.42}.ft-spark{display:none}}
`;

const SPARKS = [[-1, -0.55], [1, -0.6], [-0.75, -1], [0.8, -1.05], [-1.15, -0.15], [1.2, -0.2], [0, -1.25], [-0.35, -1.15]] as const;

/** Anillo dorado en el suelo bajo la persona (acierto o "Show me"), con onda que se expande. */
function GroundRing({ w, ripple }: { w: number; ripple: boolean }) {
  const bw = Math.max(3, w * 0.045);
  const ring: React.CSSProperties = {
    position: 'absolute', left: '-24%', right: '-24%', bottom: '-6%', height: '15%', borderRadius: '50%',
    border: `${bw}px solid #ffd23f`, pointerEvents: 'none',
  };
  return (
    <>
      <div className="ft-ring" style={{ ...ring, background: 'radial-gradient(closest-side, rgba(255,226,110,.55), rgba(255,210,63,0))', boxShadow: `0 0 ${bw * 3}px ${bw}px rgba(255,210,63,.75), inset 0 0 ${bw * 2}px rgba(255,236,160,.8)` }} />
      {ripple && <div className="ft-ripple" style={{ ...ring, borderWidth: bw * 0.7, borderColor: '#fff3b0' }} />}
    </>
  );
}

/** Reproduce la hoja de fotogramas de la celebración 3D sobre la persona (2D, sin WebGL en el DOM). */
function CelebCanvas({ c, onDone }: { c: Celebration; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) { done.current(); return; }
    let raf = 0, last = -1;
    const t0 = performance.now();
    // QA: window.__ft3dCelebHold = n congela el fotograma n (capturas deterministas en headless)
    const qa = window as Window & { __ft3dCelebHold?: number | null };
    const tick = (now: number) => {
      const hold = qa.__ft3dCelebHold;
      const el = typeof hold === 'number' ? 0 : now - t0;
      const k = typeof hold === 'number' ? Math.min(c.frames - 1, hold) : Math.min(c.frames - 1, Math.floor((el / c.durMs) * c.frames));
      if (k !== last) {
        last = k;
        if (!c.sheet.width) { done.current(); return; } // hoja liberada (salida de la partida)
        (ref.current as HTMLCanvasElement).dataset.frame = String(k);
        g.clearRect(0, 0, c.fw, c.fh);
        g.drawImage(c.sheet, (k % c.cols) * c.fw, Math.floor(k / c.cols) * c.fh, c.fw, c.fh, 0, 0, c.fw, c.fh);
      }
      if (typeof hold === 'number' || el < c.durMs) raf = requestAnimationFrame(tick);
      else done.current();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [c]);
  return (
    <canvas
      ref={ref} width={c.fw} height={c.fh} data-celebrate="3d"
      style={{ position: 'absolute', left: `${c.box.x * 100}%`, top: `${c.box.y * 100}%`, width: `${c.box.w * 100}%`, height: `${c.box.h * 100}%`, pointerEvents: 'none' }}
    />
  );
}

/** Estado de la celebración 3D de una persona: reproduciéndose o ya terminada (sin repetir con CSS). */
type Celeb = { c: Celebration; done: boolean };

const Person = memo(function Person({ p, mark, glow, url, svg, celeb, onCelebDone, pending, look, feet, H, walker, walk }: { p: Placed; mark?: 'wrong' | 'right'; glow: boolean; url?: string; svg: boolean; celeb?: Celeb; onCelebDone?: (id: number) => void; pending?: boolean; look?: SceneLook | null; feet?: FeetSpec; H: number; walker?: boolean; walk?: WalkSheet }) {
  const html = useMemo(() => (svg ? renderCharacterSVG(p.traits, { id: `c${p.id}`, fit: true }) : ''), [svg, p.traits, p.id]);
  // `pending`: selección aún sin confirmar (modo equipos) → solo el anillo, sin salto ni celebración
  const found = mark === 'right' && !glow && !pending;
  const c3d = found && !!celeb; // celebración 3D (sustituye al salto y las chispas CSS)
  const playing = c3d && !celeb.done;
  const bob: React.CSSProperties = { width: '100%', height: '100%', ['--ft-bd' as string]: `${p.bobDur}s`, ['--ft-bl' as string]: `-${p.bobDelay}s`, pointerEvents: 'none' };
  // sprite 3D: las suelas en la línea de suelo (el encuadre deja 1,7 % bajo los pies) y algo hundidas en la arena
  const drop = svg ? 0 : FOOT + (feet?.sink ?? 0);
  const walk3d = !svg && !!walker && !!look;
  const sw = walk ? (p.h * walk.fw) / walk.fh / p.w : 1; // ancho del fotograma de caminata respecto a la caja
  return (
    <div
      data-cid={p.id}
      data-mark={mark}
      data-posture={p.posture}
      data-on={p.anchorId}
      data-walk={walker ? (walk ? '1' : '0') : undefined}
      style={{
        position: 'absolute', left: p.x, top: p.y, width: p.w, height: p.h, cursor: 'pointer',
        filter: glow ? 'drop-shadow(0 0 14px #ffd23f) drop-shadow(0 0 6px #fff)' : undefined,
      }}
    >
      {walk3d && look && <WalkerShadow look={look} p={p} H={H} />}
      {(mark === 'right' || glow) && <GroundRing w={p.w} ripple={!pending || glow} />}
      <div style={{ position: 'absolute', left: 0, width: '100%', top: `${drop * 100}%`, height: '100%', pointerEvents: 'none' }}>
      <div className={mark === 'wrong' ? 'ft-shake' : found && !c3d ? 'ft-jump' : undefined} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', visibility: playing ? 'hidden' : undefined }}>
        <div className={mark === 'wrong' ? 'ft-dim' : undefined} style={{ width: '100%', height: '100%' }}>
          {svg ? (
            <div className={p.posture === 'sitting_on' ? undefined : 'ft-bob'} style={bob} dangerouslySetInnerHTML={{ __html: html }} />
          ) : (
            <div className={p.posture === 'sitting_on' ? undefined : 'ft-bob'} style={bob} data-walk-static="">
              {url && <img src={url} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: '50% 100%', display: 'block', filter: gradeOf(look, p.band) }} />}
            </div>
          )}
          {!svg && walk && (
            <div
              data-walk-sheet=""
              style={{
                position: 'absolute', bottom: 0, height: '100%', width: `${sw * 100}%`, left: `${((1 - sw) / 2) * 100}%`, pointerEvents: 'none', visibility: 'hidden',
                backgroundImage: `url(${walk.url})`, backgroundSize: `${(walk.frames + 1) * 100}% 100%`, backgroundRepeat: 'no-repeat', filter: gradeOf(look, p.band),
              }}
            />
          )}
        </div>
      </div>
      {playing && celeb && <CelebCanvas c={celeb.c} onDone={() => onCelebDone?.(p.id)} />}
      </div>
      {!svg && feet && feet.kind !== 'none' && !walker && <FeetOverlay f={feet} w={p.w} h={p.h} id={p.id} />}
      {found && !c3d && SPARKS.map(([sx, sy], i) => (
        <span
          key={i}
          className="ft-spark"
          style={{
            position: 'absolute', left: '50%', top: '42%', width: p.w * 0.22, height: p.w * 0.22, pointerEvents: 'none', filter: 'drop-shadow(0 0 3px rgba(255,200,60,.9))',
            ['--sx' as string]: `${sx * p.w * 0.9}px`, ['--sy' as string]: `${sy * p.w * 0.9}px`, animationDelay: `${0.15 + (i % 4) * 0.06}s`,
            background: i % 2 ? '#ffd23f' : '#fff6c8', clipPath: 'polygon(50% 0,61% 39%,100% 50%,61% 61%,50% 100%,39% 61%,0 50%,39% 39%)',
          }}
        />
      ))}
      {mark === 'wrong' && (
        <svg viewBox="0 0 10 10" className="ft-ring" style={{ position: 'absolute', inset: '25% 10%', pointerEvents: 'none', animationDelay: '.35s' }}>
          <path d="M1 1L9 9M9 1L1 9" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" />
          <path d="M1 1L9 9M9 1L1 9" stroke="#e0383e" strokeWidth={1.6} strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
});

/** Ancla colocada en el mundo: caja del sprite (encuadre de anchorFrame), suelo y caja opaca aproximada. */
interface PlacedAnchor {
  id: string; kind: PropKind; band: number; decor: boolean;
  x: number; y: number; w: number; h: number; ground: number; body: { x: number; y: number; w: number; h: number }; res: SpriteRes;
}

function placeAnchor(a: Anchor, W: number, H: number): PlacedAnchor {
  const sc = groundScale(a.y, H); // misma escala continua que las personas ancladas (mismo suelo, dy = 0)
  const K = PX_PER_UNIT * sc;
  const fr = anchorFrame(a.type);
  const ground = a.y * H, cx = a.x * W;
  const w = fr.w * K, h = fr.h * K;
  const bw = a.width * sc, bh = a.height * sc;
  return { id: a.id, kind: a.type, band: a.band, decor: false, x: cx - w / 2, y: ground - (fr.h - fr.m) * K, w, h, ground, body: { x: cx - bw / 2, y: ground - bh, w: bw, h: bh }, res: spriteResFor(CHAR_H * sc) };
}

const boxHit = (a: PlacedAnchor['body'], b: PlacedAnchor['body'], pad = 0) => a.x - pad < b.x + b.w && b.x - pad < a.x + a.w && a.y - pad < b.y + b.h && b.y - pad < a.y + a.h;
/**
 * Atrezo dentro de las bandas (bicis, carrito de helados, jardineras, tablas de surf…): sprites ordenados por
 * profundidad como las personas, colocados en huecos (sin chocar con nadie a su misma profundidad, sin tapar al
 * objetivo ni a otra persona más de un 20 %, sin solaparse con anclas). Determinista por semilla.
 */
function placeDecor(world: World, scene: SceneId, seed: number, taken: PlacedAnchor[]): PlacedAnchor[] {
  const kinds = BAND_DECOR[scene as keyof typeof BAND_DECOR];
  if (!kinds) return [];
  const rng = mulberry32((seed ^ 0x5eedc0de) >>> 0);
  const W = world.w, H = world.h;
  const n = Math.round(W / (LITE ? 420 : 290));
  const out: PlacedAnchor[] = [];
  const all = [...taken];
  for (let i = 0; i < n; i++) {
    const kind = kinds[(i + Math.floor(rng() * 2)) % kinds.length] as DecorKind;
    const fr = decorFrame(kind);
    for (let att = 0; att < 40; att++) {
      const band = rng() < 0.3 ? 0 : rng() < 0.5 ? 1 : 2;
      const [y0, y1] = BAND_Y[band] as readonly [number, number];
      const ground = (y0 + rng() * (y1 - y0)) * H, cx = 60 + rng() * (W - 120);
      const sc = groundScale(ground / H, H);
      const K = PX_PER_UNIT * sc;
      const body = { x: cx - (fr.bw * K) / 2, y: ground - fr.bh * K, w: fr.bw * K, h: fr.bh * K };
      if (body.x < 10 || body.x + body.w > W - 10) continue;
      const clash = world.items.some((p) => {
        const pb = p.y + p.h;
        const ix = Math.min(p.x + p.w * 0.85, body.x + body.w) - Math.max(p.x + p.w * 0.15, body.x);
        if (ix <= -12) return false;
        if (Math.abs(pb - ground) < p.h * 0.3) return true; // a la misma profundidad: chocaría
        if (pb < ground) { const c = coverFrac(p, body); return p.id === 0 ? c > 0.01 : c > 0.2; }
        return false;
      }) || all.some((o) => boxHit(o.body, body, 24));
      if (clash) continue;
      const w = fr.w * K, h = fr.h * K;
      const pd: PlacedAnchor = { id: `decor-${i}`, kind, band, decor: true, x: cx - w / 2, y: ground - (fr.h - fr.m) * K, w, h, ground, body, res: spriteResFor(CHAR_H * sc) };
      out.push(pd);
      all.push(pd);
      break;
    }
  }
  return out;
}

const coverFrac = (p: Placed, b: PlacedAnchor['body']): number => {
  const ix = Math.min(p.x + p.w * 0.85, b.x + b.w) - Math.max(p.x + p.w * 0.15, b.x);
  const iy = Math.min(p.y + p.h, b.y + b.h) - Math.max(p.y, b.y);
  return ix <= 0 || iy <= 0 ? 0 : (ix * iy) / (p.w * 0.7 * p.h);
};

/** Objeto ancla (sprite 3D o icono SVG). Sin eventos: los toques pasan a las personas de detrás. */
const AnchorSprite = memo(function AnchorSprite({ pa, url, svg, fade, grade, shadowed }: { pa: PlacedAnchor; url?: string; svg: boolean; fade: boolean; grade?: string; shadowed: boolean }) {
  const html = useMemo(() => (svg && isAnchorKind(pa.kind) ? anchorSVG(pa.kind) : ''), [svg, pa.kind]);
  if (svg && pa.decor) return null; // sin WebGL el atrezo de las bandas se omite (solo cuentan las anclas)
  return (
    <div
      data-anchor={pa.decor ? undefined : pa.id} data-decor={pa.decor ? pa.kind : undefined} data-type={pa.kind} data-band={pa.band} data-ground={((pa.ground - pa.y) / pa.h).toFixed(4)} data-objh={(pa.body.h / pa.h).toFixed(4)}
      style={{ position: 'absolute', left: pa.x, top: pa.y, width: pa.w, height: pa.h, pointerEvents: 'none', opacity: fade ? 0.35 : 1, transition: 'opacity .3s' }}
    >
      {!svg && !shadowed && <div style={{ position: 'absolute', left: pa.body.x - pa.x - pa.body.w * 0.05, width: pa.body.w * 1.1, top: pa.ground - pa.y - Math.max(6, pa.body.w * 0.07), height: Math.max(12, pa.body.w * 0.14), borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(30,24,18,.34), rgba(30,24,18,0))' }} />}
      {svg ? <div style={{ position: 'absolute', inset: 0 }} dangerouslySetInnerHTML={{ __html: html }} />
        : url && <img src={url} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', filter: grade }} />}
    </div>
  );
});

/** Copia translúcida de una persona tapada por un ancla (rayos X): se ve sin romper el orden de profundidad. */
const XRay = memo(function XRay({ p, url, svg, drop = 0 }: { p: Placed; url?: string; svg: boolean; drop?: number }) {
  const html = useMemo(() => (svg ? renderCharacterSVG(p.traits, { id: `x${p.id}`, fit: true }) : ''), [svg, p.traits, p.id]);
  const bob: React.CSSProperties = { width: '100%', height: '100%', ['--ft-bd' as string]: `${p.bobDur}s`, ['--ft-bl' as string]: `-${p.bobDelay}s` };
  return (
    <div data-xray={p.id} style={{ position: 'absolute', left: p.x, top: p.y + drop * p.h, width: p.w, height: p.h, pointerEvents: 'none', opacity: 0.5 }}>
      {svg ? <div className={p.posture === 'sitting_on' ? undefined : 'ft-bob'} style={bob} dangerouslySetInnerHTML={{ __html: html }} />
        : <div className={p.posture === 'sitting_on' ? undefined : 'ft-bob'} style={bob}>{url && <img src={url} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: '50% 100%', display: 'block' }} />}</div>}
    </div>
  );
});

interface Props {
  world: World;
  scene: SceneId;
  seed: number;
  onPick: (id: number) => void;
  marks: Record<number, 'wrong' | 'right'>;
  highlightId?: number | null;
  disabled?: boolean;
  /** Se llama una vez cuando la escena y todos los sprites están listos (para arrancar el reloj). */
  onReady?: () => void;
  /** Objetos de escena de la lección (preset A1-9): se ordenan por profundidad con las personas. */
  anchors?: Anchor[];
  /** false → las marcas 'right' son una selección sin confirmar (modo equipos): sin celebración. */
  celebrate?: boolean;
  /** Parte de la multitud que camina (deslizador de dificultad). */
  walkShare?: number;
  /** Pantalla completa: la multitud llena todo el contenedor (sin marco) y el zoom va al costado. */
  fill?: boolean;
}

/** Escena con zoom (rueda / pellizco) y arrastre. Los toques sin movimiento eligen al personaje. */
export function CrowdView({ world, scene, seed, onPick, marks, highlightId, disabled, onReady, anchors, celebrate = true, walkShare, fill = false }: Props) {
  const traitsList = useMemo(() => world.items.map((p) => p.traits), [world]);
  const resList = useMemo(() => crowdSpriteRes(world), [world]);
  const sprites = useCrowdSprites(traitsList, resList);
  const bg3d = useSceneImage(scene, world.w, world.h, seed);
  // escala continua según la perspectiva del fondo (misma base y centro que la disposición)
  const items = useMemo(() => displayItems(world, anchors), [world, anchors]);
  const dworld = useMemo<World>(() => ({ ...world, items }), [world, items]);
  const placedAnchors = useMemo(() => {
    const an = (anchors ?? []).map((a) => placeAnchor(a, world.w, world.h));
    return canRender3D() ? [...an, ...placeDecor(dworld, scene, seed, an)] : an;
  }, [anchors, world, dworld, scene, seed]);
  const anchorWant = useMemo(() => placedAnchors.map((pa) => ({ type: pa.kind, res: pa.res })), [placedAnchors]);
  const anc = useAnchorSprites(anchorWant);
  const ready = sprites.ready && !bg3d.pending && anc.ready;
  /**
   * Orden de dibujo por línea de suelo (más lejos primero). En empate el ancla va antes: quien se sienta en
   * la banca queda encima. Cada ancla lleva la lista de personas de detrás que tapa (se pintan con rayos X).
   */
  const drawList = useMemo(() => {
    type D = { k: 'p'; i: number; base: number } | { k: 'a'; pa: PlacedAnchor; base: number; covers: number[] };
    const list: D[] = items.map((p, i) => ({ k: 'p' as const, i, base: p.y + p.h }));
    for (const pa of placedAnchors) list.push({ k: 'a', pa, base: pa.ground - 0.5, covers: [] });
    list.sort((a, b) => a.base - b.base);
    list.forEach((d, j) => {
      if (d.k !== 'a') return;
      for (let q = 0; q < j; q++) {
        const e = list[q] as D;
        if (e.k === 'p' && coverFrac(items[e.i] as Placed, d.pa.body) > 0.06) d.covers.push(e.i);
      }
    });
    return list;
  }, [items, placedAnchors]);
  // caminantes: tramos libres sobre su línea de suelo; sin movimiento reducido ni fallback SVG
  const reduced = useMemo(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const plans = useMemo(
    () => (reduced || !canRender3D() ? [] : planWalkers(items, world.w, seed, placedAnchors.map((pa) => ({ body: pa.body, anchor: !pa.decor })), walkShare)),
    [reduced, items, world.w, seed, placedAnchors, walkShare],
  );
  const walkerIdx = useMemo(() => new Set(plans.map((pl) => pl.i)), [plans]);
  const sheets = useWalkSheets(plans, items, resList, ready && !sprites.svg);
  const hold = useRef<(id: number) => boolean>(() => false);
  hold.current = (id: number) => !!marks[id] || highlightId === id;
  const wd = useRef<HTMLDivElement>(null);
  useWalkerLoop(wd, plans, items, sheets, hold, ready && !sprites.svg);
  // suelo: sombras, hierba/arena en los pies y gradación de color por escena (solo con fondo 3D)
  const look = bg3d.img && !sprites.svg ? lookOf(scene) : null;
  const sample = useGroundSampler(look ? bg3d.img?.bg : undefined, world.w, world.h);
  // vida: pájaros, pelota, hojas, globos y confeti con física ligera (solo decoración)
  const life = useLife(ready && !!look && !reduced, scene, world.w, world.h, items, LITE);
  const feet = useMemo(() => items.map((p) => feetFor(look, sample, p)), [items, look, sample]);
  const casters = useMemo<Caster[]>(() => {
    if (!look || !ready) return [];
    const out: Caster[] = [];
    items.forEach((p, i) => {
      const url = sprites.urls[i];
      if (!url || walkerIdx.has(i)) return;
      const sink = feet[i]?.sink ?? 0;
      out.push({ url, x: p.x, y: p.y, w: p.w, h: p.h, fit: 'contain', dy: (FOOT + sink) * p.h, gy: p.y + p.h, cx: p.x + p.w / 2, rx: p.h * (p.posture === 'sitting_on' ? 0.13 : 0.12), sand: feet[i]?.kind === 'sand' });
    });
    for (const pa of placedAnchors) {
      const url = anc.urls[`${pa.kind}@${pa.res}`];
      if (!url) continue;
      out.push({ url, x: pa.x, y: pa.y, w: pa.w, h: pa.h, fit: 'fill', dy: 0, gy: pa.ground, cx: pa.body.x + pa.body.w / 2, rx: pa.body.w * 0.5 });
    }
    return out;
  }, [look, ready, items, sprites.urls, feet, placedAnchors, anc.urls, walkerIdx]);
  // celebración 3D: se prepara en reposo la de la persona objetivo (id 0) y se usa al acertar
  const [celebs, setCelebs] = useState<Record<number, Celeb>>({});
  const seen = useRef(new Set<number>());
  useEffect(() => { seen.current.clear(); setCelebs({}); }, [world]);
  useEffect(() => () => dropCelebrations(), []);
  useEffect(() => {
    if (!ready || sprites.svg || reduced) return;
    const i = world.items.findIndex((q) => q.id === 0);
    const target = world.items[i];
    if (!target) return;
    const run = () => { prepareCelebration(target.traits, resList[i]).catch(() => {}); };
    const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (h: number) => void };
    if (w.requestIdleCallback) { const h = w.requestIdleCallback(run, { timeout: 1500 }); return () => w.cancelIdleCallback?.(h); }
    const h = setTimeout(run, 300);
    return () => clearTimeout(h);
  }, [ready, sprites.svg, reduced, world, resList]);
  useLayoutEffect(() => {
    if (reduced || sprites.svg || !celebrate) return;
    const add: Record<number, Celeb> = {};
    for (const [k, m] of Object.entries(marks)) {
      const id = Number(k);
      if (m !== 'right' || highlightId === id || seen.current.has(id)) continue;
      seen.current.add(id);
      const it = world.items.find((q) => q.id === id);
      const c = it && peekCelebration(it.traits);
      if (c) add[id] = { c, done: false };
    }
    if (Object.keys(add).length) setCelebs((s) => ({ ...s, ...add }));
  }, [marks, highlightId, world, reduced, sprites.svg, celebrate]);
  // confeti con física sobre cada persona encontrada
  const burstSeen = useRef(new Set<number>());
  useEffect(() => { burstSeen.current.clear(); }, [world, life.sim]);
  useEffect(() => {
    const sim = life.sim;
    if (!sim || !celebrate) return;
    for (const [k, m] of Object.entries(marks)) {
      const id = Number(k);
      if (m !== 'right' || burstSeen.current.has(id)) continue;
      burstSeen.current.add(id);
      const p = items.find((q) => q.id === id);
      if (p) sim.burst(p.x + p.w / 2, p.y + p.h * 0.12, 46);
    }
  }, [marks, items, life.sim, celebrate]);
  const onCelebDone = useCallback((id: number) => setCelebs((s) => (s[id] ? { ...s, [id]: { ...(s[id] as Celeb), done: true } } : s)), []);
  const readyFired = useRef(false);
  useEffect(() => {
    if (ready && !readyFired.current) { readyFired.current = true; onReady?.(); }
  }, [ready, onReady]);
  const vp = useRef<HTMLDivElement>(null);
  const view = useRef({ x: 0, y: 0, k: 1 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const gest = useRef<{ moved: boolean; sx: number; sy: number; cid: string | null; dist0: number; k0: number } | null>(null);

  const limits = useCallback(() => {
    const { w, h } = size;
    return { min: Math.min(w / world.w, h / world.h), max: 1.6 };
  }, [size, world.w, world.h]);

  const apply = useCallback(() => {
    const v = view.current;
    const { w, h } = size;
    const ww = world.w * v.k, wh = world.h * v.k;
    v.x = ww <= w ? (w - ww) / 2 : Math.min(0, Math.max(w - ww, v.x));
    v.y = wh <= h ? (h - wh) / 2 : Math.min(0, Math.max(h - wh, v.y));
    if (wd.current) wd.current.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.k})`;
    life.setView(v.x, v.y, v.k, w, h);
  }, [size, world.w, world.h, life.setView]);

  const fit = useCallback(() => {
    const { w, h } = size;
    if (!w) return;
    // a pantalla completa la escena cubre todo (se recorre arrastrando); en el marco se ve entera
    const k = fill ? Math.min(limits().max, Math.max(w / world.w, h / world.h))
      : Math.min(limits().max, limits().min * (w < 700 ? 2.6 : 1));
    view.current = { x: 0, y: 0, k };
    apply();
  }, [size, world.w, world.h, limits, apply, fill]);

  useLayoutEffect(() => {
    const el = vp.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  useEffect(() => { fit(); }, [fit, world]);

  const zoomAt = (cx: number, cy: number, nk: number) => {
    const v = view.current;
    const { min, max } = limits();
    const k = Math.min(max, Math.max(min, nk));
    v.x = cx - ((cx - v.x) / v.k) * k;
    v.y = cy - ((cy - v.y) / v.k) * k;
    v.k = k;
    apply();
  };
  const rel = (e: { clientX: number; clientY: number }) => {
    const r = vp.current?.getBoundingClientRect();
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
  };

  useEffect(() => {
    const el = vp.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = rel(e);
      zoomAt(p.x, p.y, view.current.k * Math.exp(-e.deltaY * 0.0016));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const down = (e: React.PointerEvent) => {
    pts.current.set(e.pointerId, rel(e));
    const cid = (e.target as HTMLElement).closest?.('[data-cid]')?.getAttribute('data-cid') ?? null;
    if (pts.current.size === 1) gest.current = { moved: false, sx: e.clientX, sy: e.clientY, cid, dist0: 0, k0: view.current.k };
    else if (gest.current) {
      const [a, b] = [...pts.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      gest.current = { ...gest.current, moved: true, dist0: Math.hypot(a.x - b.x, a.y - b.y), k0: view.current.k };
    }
  };
  const move = (e: React.PointerEvent) => {
    const prev = pts.current.get(e.pointerId);
    if (!prev || !gest.current) return;
    const cur = rel(e);
    pts.current.set(e.pointerId, cur);
    if (pts.current.size >= 2) {
      const [a, b] = [...pts.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (gest.current.dist0 > 0) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, gest.current.k0 * (d / gest.current.dist0));
      return;
    }
    if (!gest.current.moved && Math.hypot(e.clientX - gest.current.sx, e.clientY - gest.current.sy) > 7) {
      gest.current.moved = true;
      try { vp.current?.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    if (gest.current.moved) {
      view.current.x += cur.x - prev.x;
      view.current.y += cur.y - prev.y;
      apply();
    }
  };
  const up = (e: React.PointerEvent) => {
    const g = gest.current;
    pts.current.delete(e.pointerId);
    if (pts.current.size === 0) {
      if (g && !g.moved) {
        const p = rel(e), v = view.current;
        life.sim?.tap((p.x - v.x) / v.k, (p.y - v.y) / v.k);
      }
      if (g && !g.moved && g.cid !== null && !disabled) onPick(Number(g.cid));
      gest.current = null;
    }
  };

  const center = () => ({ x: size.w / 2, y: size.h / 2 });
  return (
    <div className={fill ? 'absolute inset-0 overflow-hidden bg-[#9cc7e6] select-none' : 'relative overflow-hidden rounded-2xl border border-black/10 bg-sky-100 select-none'}
      style={fill ? undefined : { aspectRatio: `${world.w} / ${world.h}`, maxHeight: 'min(74dvh, calc(100dvh - 240px))', width: '100%', minHeight: 300 }}>
      <style>{CSS}</style>
      <div
        ref={vp}
        data-testid="ft-viewport"
        className="absolute inset-0"
        style={{ touchAction: 'none', cursor: 'grab' }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      >
        <div ref={wd} style={{ position: 'absolute', left: 0, top: 0, width: world.w, height: world.h, transformOrigin: '0 0' }}>
          {bg3d.img ? (
            <img src={bg3d.img.bg} alt="" draggable={false} style={{ position: 'absolute', left: 0, top: 0, width: world.w, height: world.h, pointerEvents: 'none' }} />
          ) : !bg3d.pending && <SceneBg scene={scene} w={world.w} h={world.h} seed={seed} />}
          {ready && look && <ShadowLayer W={world.w} H={world.h} look={look} casters={casters} />}
          {life.sim && <LifeCanvas cref={life.back} testId="ft-life-back" />}
          {ready && drawList.map((d) => {
            if (d.k === 'p') {
              const p = items[d.i] as Placed;
              return <Person key={p.id} p={p} mark={marks[p.id]} glow={highlightId === p.id} url={sprites.urls[d.i]} svg={sprites.svg} celeb={celebs[p.id]} onCelebDone={onCelebDone} pending={!celebrate} look={look} feet={feet[d.i]} H={world.h} walker={walkerIdx.has(d.i)} walk={sheets[p.id]} />;
            }
            // un ancla nunca tapa a una persona resaltada o encontrada (se atenúa) y deja ver a las demás con rayos X
            const fade = d.covers.some((i) => { const q = items[i] as Placed; return highlightId === q.id || marks[q.id] === 'right'; });
            return (
              <div key={`a-${d.pa.id}`} style={{ display: 'contents' }}>
                <AnchorSprite pa={d.pa} url={anc.urls[`${d.pa.kind}@${d.pa.res}`]} svg={anc.svg} fade={fade} grade={look?.grade} shadowed={!!look} />
                {!fade && d.covers.filter((i) => !marks[(items[i] as Placed).id]).map((i) => <XRay key={`x${i}`} p={items[i] as Placed} url={sprites.urls[i]} svg={sprites.svg} drop={sprites.svg ? 0 : FOOT + (feet[i]?.sink ?? 0)} />)}
              </div>
            );
          })}
          {bg3d.img ? (
            bg3d.img.fg && <img src={bg3d.img.fg} alt="" draggable={false} style={{ position: 'absolute', left: 0, top: world.h * bg3d.img.fgTop, width: world.w, height: world.h * (1 - bg3d.img.fgTop), pointerEvents: 'none' }} />
          ) : !bg3d.pending && <SceneFg scene={scene} w={world.w} h={world.h} />}
          {life.sim && <LifeCanvas cref={life.front} testId="ft-life-front" />}
        </div>
      </div>
      {!ready && (
        <div data-testid="ft-loading" role="status" aria-live="polite" className="absolute inset-0 grid place-items-center bg-[#dbe9f3]">
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-white/95 px-5 py-4 text-[#10204a] shadow-md">
            <div className="text-[15px] font-black">Preparing the crowd… <span className="tabular-nums">{sprites.done}/{sprites.total}</span></div>
            <div className="h-2 w-48 overflow-hidden rounded-full bg-black/10"><div className="h-full rounded-full bg-[#2f7df0] transition-[width] duration-200" style={{ width: `${Math.round((100 * (sprites.done + (bg3d.pending ? 0 : 4) + (anc.ready ? 2 : 0))) / (sprites.total + 6))}%` }} /></div>
          </div>
        </div>
      )}
      <div className={fill ? 'absolute right-[max(10px,env(safe-area-inset-right))] top-1/2 z-[5] flex -translate-y-1/2 flex-col gap-2' : 'absolute right-2 top-2 flex flex-col gap-1.5'} data-testid="ft-zoom">
        {[
          { l: 'Zoom in', i: <Plus size={18} />, f: () => zoomAt(center().x, center().y, view.current.k * 1.4) },
          { l: 'Zoom out', i: <Minus size={18} />, f: () => zoomAt(center().x, center().y, view.current.k / 1.4) },
          { l: 'Fit', i: <Maximize2 size={16} />, f: fit },
        ].map((b) => (
          <button key={b.l} type="button" aria-label={b.l} onClick={b.f} className={fill ? 'grid h-11 w-11 place-items-center rounded-full bg-[#0b1736]/60 text-white shadow-md ring-1 ring-white/20 backdrop-blur-md active:scale-95' : 'grid h-10 w-10 place-items-center rounded-full bg-white/90 text-[#10204a] shadow-md ring-1 ring-black/10 active:scale-95'}>
            {b.i}
          </button>
        ))}
      </div>
    </div>
  );
}
