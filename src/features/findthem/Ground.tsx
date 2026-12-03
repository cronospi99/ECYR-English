/**
 * "Find Them!" — anclaje de las personas al suelo del fondo 3D:
 *  - escala continua según la perspectiva de la cámara del horneado (en vez de 3 escalones por franja);
 *  - capa de sombras (contacto + sombra proyectada con la silueta de cada sprite según el sol de la escena);
 *  - hierba delante de los pies (parque, festival), pies algo hundidos en la arena (playa);
 *  - sombra CSS que acompaña a quien camina.
 * La disposición (`layout.ts`) no cambia: se conserva la base (línea de suelo) y el centro de cada persona.
 */
import { memo, useEffect, useMemo, useState } from 'react';
import { BAND_SCALE, CHAR_H, CHAR_RATIO, type Placed, type World } from './layout';
import type { Anchor } from './anchors';
import { mulberry32 } from './traits';
import { groundScale, groundTilt, shadowVector, type SceneLook } from './gfx/ground';

/** El suelo (y = 0) queda a 0,04 de 2,36 unidades sobre el borde inferior del encuadre del sprite. */
export const FOOT = 0.04 / 2.36;
export const LITE = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

/** Cajas en pantalla con escala continua: misma base y mismo centro (o misma posición relativa al ancla). */
export function displayItems(world: World, anchors?: Anchor[]): Placed[] {
  const W = world.w, H = world.h;
  return world.items.map((p) => {
    const base = p.y + p.h;
    const s = groundScale(base / H, H);
    const h = CHAR_H * s, w = h * CHAR_RATIO * 1.05;
    let cx = p.x + p.w / 2;
    const a = p.anchorId ? anchors?.find((q) => q.id === p.anchorId) : undefined;
    if (a) { const ax = a.x * W; cx = ax + (cx - ax) * (s / BAND_SCALE[a.band]); }
    return { ...p, x: cx - w / 2, y: base - h, w, h };
  });
}

// ───────────────────────── muestreo del suelo del fondo ─────────────────────────

export type Rgb = [number, number, number];
export type Sampler = (x: number, y: number, r?: number) => Rgb | null;
const SAMPLE_K = 0.25;

/** Lee una vez el fondo horneado a ¼ de resolución para saber qué suelo hay bajo cada persona. */
export function useGroundSampler(url: string | undefined, W: number, H: number): Sampler | null {
  const [fn, setFn] = useState<Sampler | null>(null);
  useEffect(() => {
    setFn(null);
    if (!url) return;
    let live = true;
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    img.decode().then(() => {
      if (!live) return;
      const cw = Math.max(1, Math.round(W * SAMPLE_K)), ch = Math.max(1, Math.round(H * SAMPLE_K));
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) return;
      g.drawImage(img, 0, 0, cw, ch);
      let data: Uint8ClampedArray;
      try { data = g.getImageData(0, 0, cw, ch).data; } catch { return; }
      c.width = 0; c.height = 0;
      const s: Sampler = (x, y, r = 2) => {
        const px = Math.round(x * SAMPLE_K), py = Math.round(y * SAMPLE_K);
        let R = 0, G = 0, B = 0, n = 0;
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
          const qx = px + i, qy = py + j;
          if (qx < 0 || qy < 0 || qx >= cw || qy >= ch) continue;
          const o = (qy * cw + qx) * 4;
          R += data[o] as number; G += data[o + 1] as number; B += data[o + 2] as number; n++;
        }
        return n ? [R / n, G / n, B / n] : null;
      };
      setFn(() => s);
    }).catch(() => {});
    return () => { live = false; };
  }, [url, W, H]);
  return fn;
}

function hsl([r, g, b]: Rgb): [number, number, number] {
  const R = r / 255, G = g / 255, B = b / 255;
  const mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn;
  if (d < 1e-6) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
const hex = (c: Rgb, k = 1): string => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0')).join('')}`;
const parseHex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** Qué hay a los pies de una persona: hierba (matas delante de los pies), arena (hundidos) o nada. */
export interface FeetSpec { kind: 'grass' | 'sand' | 'none'; c: [string, string, string]; sink: number; seed: number }
const NO_FEET: FeetSpec = { kind: 'none', c: ['#000', '#000', '#000'], sink: 0, seed: 0 };

export function feetFor(look: SceneLook | null, sample: Sampler | null, p: Placed): FeetSpec {
  if (!look || !sample || look.feet === 'pave') return NO_FEET;
  const base = p.y + p.h;
  const rgb = sample(p.x + p.w / 2, base + p.h * 0.012, 2);
  if (!rgb) return NO_FEET;
  const [h, s, l] = hsl(rgb);
  const seed = (p.id * 2654435761) >>> 0;
  if (look.feet === 'grass' && h >= 52 && h <= 165 && s > 0.14 && l > 0.1 && l < 0.72) {
    return { kind: 'grass', c: [hex(rgb, 0.6), hex(rgb, 1.02), hex(rgb, 1.38)], sink: 0, seed };
  }
  if (look.feet === 'sand' && h >= 18 && h <= 62 && l > 0.45) {
    return { kind: 'sand', c: [hex(rgb, 0.9), hex(rgb, 0.8), hex(rgb, 1.0)], sink: 0.008, seed };
  }
  return NO_FEET;
}

// ───────────────────────── hierba y arena delante de los pies ─────────────────────────

/**
 * Matas de hierba finas delante de las suelas (tapan parte de la suela, el zapato se sigue distinguiendo) o
 * un reborde de arena sobre los pies hundidos. SVG en coordenadas de la caja de la persona.
 */
export const FeetOverlay = memo(function FeetOverlay({ f, w, h, id }: { f: FeetSpec; w: number; h: number; id: number }) {
  const el = useMemo(() => {
    if (f.kind === 'none') return null;
    const rnd = mulberry32(f.seed || 1);
    const sh = h * 0.07, gy = sh - h * 0.012; // franja: 7 % del alto, suelo a 1,2 % del borde inferior
    const cx = w / 2;
    if (f.kind === 'grass') {
      // matas en abanico: una delante de cada pie (desplazada) y alguna a los lados; briznas finas con huecos
      const paths: { d: string; c: string }[] = [];
      const spots = [cx - h * 0.062 + (rnd() * 2 - 1) * h * 0.018, cx + h * 0.062 + (rnd() * 2 - 1) * h * 0.018, cx + (rnd() < 0.5 ? -1 : 1) * h * (0.11 + rnd() * 0.04)];
      if (!LITE) spots.push(cx + (rnd() * 2 - 1) * h * 0.02);
      for (const x0 of spots) {
        const nb = 5 + Math.floor(rnd() * 3);
        const y0 = gy + h * (0.002 + rnd() * 0.004);
        for (let b = 0; b < nb; b++) {
          const ang = ((b / (nb - 1)) * 2 - 1) * 0.6 + (rnd() * 2 - 1) * 0.15; // rad desde la vertical
          const ht = h * (0.032 + rnd() * 0.028) * (1 - Math.abs(ang) * 0.3);
          const bw = h * (0.007 + rnd() * 0.004);
          const x = x0 + (b - (nb - 1) / 2) * bw * 0.5;
          const tx = x + Math.sin(ang) * ht, ty = y0 - Math.cos(ang) * ht;
          const mx = x + Math.sin(ang) * ht * 0.45, my = y0 - Math.cos(ang) * ht * 0.6;
          paths.push({
            d: `M${(x - bw / 2).toFixed(2)} ${y0.toFixed(2)}Q${(mx - bw * 0.15).toFixed(2)} ${my.toFixed(2)} ${tx.toFixed(2)} ${ty.toFixed(2)}Q${(mx + bw * 0.25).toFixed(2)} ${my.toFixed(2)} ${(x + bw / 2).toFixed(2)} ${y0.toFixed(2)}Z`,
            c: f.c[b === 0 || b === nb - 1 ? 0 : b % 2 ? 1 : 2] as string,
          });
        }
      }
      return { sh, gy, body: paths.map((p, i) => <path key={i} d={p.d} fill={p.c} />) };
    }
    // arena: un montículo difuminado sobre cada pie (las suelas quedan hundidas), del color de la arena de ese punto
    const gid = `ftsand${id}`;
    const mounds = [-1, 1].map((sd) => ({ x: cx + sd * h * 0.062 + (rnd() * 2 - 1) * h * 0.006, rx: h * (0.032 + rnd() * 0.008), ry: h * (0.012 + rnd() * 0.003) }));
    return {
      sh, gy,
      body: (
        <>
          <defs>
            <radialGradient id={gid}>
              <stop offset="0" stopColor={f.c[0]} stopOpacity="1" />
              <stop offset="0.55" stopColor={f.c[0]} stopOpacity="0.92" />
              <stop offset="1" stopColor={f.c[0]} stopOpacity="0" />
            </radialGradient>
          </defs>
          {mounds.map((m, i) => <ellipse key={i} cx={m.x} cy={gy + m.ry * 0.25} rx={m.rx} ry={m.ry} fill={`url(#${gid})`} />)}
        </>
      ),
    };
  }, [f, w, h, id]);
  if (!el) return null;
  return (
    <svg
      data-feet={f.kind} width={w} height={el.sh} viewBox={`0 0 ${w.toFixed(2)} ${el.sh.toFixed(2)}`}
      style={{ position: 'absolute', left: 0, top: h - el.gy, pointerEvents: 'none', overflow: 'visible' }}
    >
      {el.body}
    </svg>
  );
});

// ───────────────────────── sombras ─────────────────────────

/** Proporción alto/ancho con que se ve un círculo en el suelo en la fila `yf`. */
export function groundSquash(yf: number, H: number): number {
  const t = groundTilt(yf, H);
  return Math.max(0.14, Math.min(0.6, t / Math.sqrt(1 + t * t)));
}

/**
 * Hacia dónde se extiende en pantalla el ANCHO del cuerpo dentro de la sombra: perpendicular a la luz sobre el
 * suelo (acortado en profundidad), con un mínimo horizontal para que la sombra no se reduzca a una raya.
 */
export function widthVector(look: SceneLook, yf: number, H: number): { a: number; b: number } {
  const [ox, , oz] = look.sun;
  const hor = Math.hypot(ox, oz) || 1;
  const dx = -ox / hor, dz = -oz / hor;
  const sq = groundSquash(yf, H);
  let a = -dz, b = dx * sq; // perpendicular (−dz, dx) en el suelo → pantalla (x, y hacia abajo)
  if (a < 0) { a = -a; b = -b; }
  const m = Math.hypot(a, b) || 1;
  a /= m; b /= m;
  return { a: Math.max(0.45, a), b: b * 0.9 };
}

/** Sombra de quien camina (acompaña al sprite): contacto + mancha alargada en la dirección de la sombra. */
export function WalkerShadow({ look, p, H }: { look: SceneLook; p: Placed; H: number }) {
  const yf = (p.y + p.h) / H;
  const { kx, ky } = shadowVector(look, yf, H);
  const wv = widthVector(look, yf, H);
  const sq = groundSquash(yf, H);
  const rx = p.h * 0.12;
  const [r, g, b] = parseHex(look.shade);
  const col = (a: number) => `rgba(${r},${g},${b},${a})`;
  return (
    <>
      <div
        data-wshadow="cast"
        style={{
          position: 'absolute', left: p.w / 2 - p.h * 0.1, width: p.h * 0.2, top: 0, height: p.h * 0.94, pointerEvents: 'none',
          transformOrigin: '50% 100%', transform: `matrix(${wv.a.toFixed(3)},${wv.b.toFixed(3)},${(-kx).toFixed(3)},${ky.toFixed(3)},0,0)`,
          background: `radial-gradient(closest-side, ${col(look.shadow)}, ${col(look.shadow * 0.55)} 60%, ${col(0)})`,
        }}
      />
      <div
        data-wshadow="contact"
        style={{
          position: 'absolute', left: p.w / 2 - rx, width: rx * 2, top: p.h - rx * sq, height: rx * sq * 2, borderRadius: '50%', pointerEvents: 'none',
          background: `radial-gradient(closest-side, ${col(look.contact)}, ${col(look.contact * 0.35)} 55%, ${col(0)})`,
        }}
      />
    </>
  );
}

/** Algo que proyecta sombra: rectángulo de la imagen en el mundo, línea de suelo y ancho de contacto. */
export interface Caster {
  url: string;
  /** Caja donde se dibuja la imagen; `fit` 'contain' = persona (alto completo, centrada, apoyada abajo). */
  x: number; y: number; w: number; h: number; fit: 'contain' | 'fill';
  /** Suelo (y) y centro (x) del contacto, y su semiancho. */
  gy: number; cx: number; rx: number;
  /** Desplazamiento vertical extra de la imagen (pies en la línea de suelo / hundidos en la arena). */
  dy: number;
  sand?: boolean;
}

const loadImg = (url: string): Promise<HTMLImageElement | null> => new Promise((res) => {
  const im = new Image();
  im.decoding = 'async';
  im.onload = () => res(im);
  im.onerror = () => res(null);
  im.src = url;
});

/**
 * Capa de sombras bajo las personas y objetos (un único lienzo 2D a ½ — o ⅓ en móvil — de la resolución del
 * mundo, sin WebGL): contacto oscuro en los pies + sombra proyectada con la silueta del sprite, cizallada según
 * el sol de la escena, que se difumina hacia la cabeza. Las sombras no se suman entre sí (se componen en un
 * lienzo aparte y se aplican con una sola opacidad).
 */
export const ShadowLayer = memo(function ShadowLayer({ W, H, look, casters }: { W: number; H: number; look: SceneLook; casters: Caster[] }) {
  const [out, setOut] = useState<{ url: string; n: number; ms: number } | null>(null);
  useEffect(() => {
    let live = true;
    let made: string | null = null;
    const t0 = performance.now();
    const S = LITE ? 1 / 3 : 1 / 2;
    const cw = Math.round(W * S), ch = Math.round(H * S);
    const canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const urls = [...new Set(casters.map((c) => c.url))];
    Promise.all(urls.map(loadImg)).then((imgs) => {
      if (!live) return;
      const byUrl = new Map(urls.map((u, i) => [u, imgs[i]]));
      const cast = document.createElement('canvas');
      cast.width = cw; cast.height = ch;
      const cg = cast.getContext('2d') as CanvasRenderingContext2D;
      const scr = document.createElement('canvas');
      const sg = scr.getContext('2d') as CanvasRenderingContext2D;
      let n = 0;
      for (const c of casters) {
        const im = byUrl.get(c.url);
        if (!im || !im.naturalWidth) continue;
        // rectángulo real de la imagen (object-fit: contain + apoyada abajo para personas)
        let dw = c.w, dh = c.h, dx = c.x, dy = c.y + c.dy;
        if (c.fit === 'contain') {
          const ar = im.naturalWidth / im.naturalHeight;
          if (c.w / c.h > ar) { dw = c.h * ar; dx = c.x + (c.w - dw) / 2; } else { dh = c.w / ar; dy = c.y + c.h - dh + c.dy; }
        }
        const above = Math.max(0, Math.min(dh, c.gy - dy)); // solo lo que queda por encima del suelo
        if (above < 2) continue;
        const sw = Math.max(1, Math.ceil(dw * S)), shh = Math.max(1, Math.ceil(above * S));
        scr.width = sw; scr.height = shh;
        sg.globalCompositeOperation = 'source-over';
        sg.drawImage(im, 0, 0, im.naturalWidth, (above / dh) * im.naturalHeight, 0, 0, sw, shh);
        // silueta del color de sombra, más densa en los pies y más tenue hacia la cabeza
        sg.globalCompositeOperation = 'source-in';
        const gr = sg.createLinearGradient(0, shh, 0, 0);
        gr.addColorStop(0, 'rgba(0,0,0,1)');
        gr.addColorStop(1, 'rgba(0,0,0,0.38)');
        sg.fillStyle = gr;
        sg.fillRect(0, 0, sw, shh);
        const yf = c.gy / H;
        const { kx, ky } = shadowVector(look, yf, H);
        const wv = widthVector(look, yf, H);
        cg.setTransform(S * wv.a, S * wv.b, -S * kx, S * ky, S * c.cx, S * c.gy);
        cg.drawImage(scr, dx - c.cx, -above, dw, above);
        n++;
      }
      scr.width = 0; scr.height = 0;
      cg.setTransform(1, 0, 0, 1, 0, 0);
      // una sola opacidad para todas las sombras proyectadas (no se oscurecen al cruzarse)
      ctx.clearRect(0, 0, cw, ch);
      ctx.save();
      ctx.globalAlpha = look.shadow;
      if ('filter' in ctx) ctx.filter = `blur(${LITE ? 1 : 1.5}px)`;
      ctx.drawImage(cast, 0, 0);
      ctx.restore();
      cast.width = 0; cast.height = 0;
      // contacto: núcleo oscuro bajo las suelas + halo suave
      ctx.save();
      ctx.scale(S, S);
      ctx.fillStyle = look.shade;
      for (const c of casters) {
        const sq = groundSquash(c.gy / H, H);
        for (const [k, a] of [[1.8, 0.5], [1, 1]] as const) {
          const rx = c.rx * k, ry = Math.max(2, rx * Math.max(0.3, sq));
          ctx.save();
          ctx.translate(c.cx, c.gy - ry * 0.15);
          ctx.scale(1, ry / rx);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
          g.addColorStop(0, look.shade);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = Math.min(1, look.contact * a);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (c.sand) {
          // huellas en la arena alrededor de quien está quieto
          const rnd = mulberry32(Math.round(c.cx * 7 + c.gy));
          ctx.globalAlpha = look.contact * 0.35;
          for (let i = 0; i < 4; i++) {
            const fx = c.cx + (rnd() * 2 - 1) * c.rx * 2.6, fy = c.gy + (rnd() * 2 - 1) * c.rx * sq * 1.6;
            ctx.beginPath();
            ctx.ellipse(fx, fy, c.rx * 0.16, c.rx * 0.16 * sq * 1.6, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
      // se muestra como imagen (el lienzo se libera): estable al hacer zoom y sin memoria de lienzo viva
      canvas.toBlob((b) => {
        canvas.width = 0; canvas.height = 0;
        if (!b || !live) return;
        made = URL.createObjectURL(b);
        setOut({ url: made, n, ms: Math.round(performance.now() - t0) });
      }, 'image/png');
    });
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [W, H, look, casters]);
  if (!out) return null;
  return (
    <img
      src={out.url} alt="" draggable={false} data-testid="ft-shadows" data-n={out.n} data-casters={casters.length} data-ms={out.ms}
      style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, pointerEvents: 'none' }}
    />
  );
});
