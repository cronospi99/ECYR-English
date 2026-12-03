/** "Find Them!" 3D — hooks de React sobre el motor de sprites y los fondos horneados. */
import { useEffect, useMemo, useState } from 'react';
import type { Traits } from '../traits';
import type { SceneId } from '../sceneList';
import { acquire, canRender3D, peekAnchor, peekPortrait, peekSprite, release, requestAnchor, requestPortrait, requestSprite, spriteResFor, type SpriteRes } from './engine';
import type { PropKind as AnchorType } from './decor';
import { CHAR_H, type World } from '../layout';
import { groundScale } from './ground';
import { bakeScene, has3DScene, peekScene, type BakedScene } from './scenes3d';

/** Sprite de una persona: `url` cuando está listo, `svg` si hay que usar el fallback SVG. */
export function useSprite(t: Traits, res: SpriteRes = 'std'): { url?: string; svg: boolean } {
  const can = useMemo(() => canRender3D(), []);
  const [url, setUrl] = useState<string | undefined>(() => (can ? peekSprite(t, res) : undefined));
  const [svg, setSvg] = useState(!can);
  useEffect(() => {
    if (!can) return;
    acquire();
    let live = true;
    const hit = peekSprite(t, res);
    if (hit) setUrl(hit);
    else {
      setUrl(undefined);
      requestSprite(t, res).then((u) => live && setUrl(u)).catch(() => live && setSvg(true));
    }
    return () => { live = false; release(); };
  }, [t, res, can]);
  return { url, svg };
}

/** Resolución de sprite por persona de la multitud (según su alto en pantalla con la escala continua). */
export function crowdSpriteRes(world: World): SpriteRes[] {
  return world.items.map((p) => spriteResFor(CHAR_H * groundScale((p.y + p.h) / world.h, world.h)));
}

export interface CrowdSprites { urls: (string | undefined)[]; done: number; total: number; ready: boolean; svg: boolean }

/** Sprites de toda una multitud (con progreso para el indicador de carga). */
export function useCrowdSprites(list: Traits[], res?: SpriteRes[]): CrowdSprites {
  const can = useMemo(() => canRender3D(), []);
  const resOf = (i: number): SpriteRes => res?.[i] ?? 'std';
  const initial = useMemo(() => (can ? list.map((t, i) => peekSprite(t, res?.[i] ?? 'std')) : []), [list, res, can]);
  const [urls, setUrls] = useState<(string | undefined)[]>(initial);
  const [svg, setSvg] = useState(!can);
  useEffect(() => {
    if (!can) return;
    acquire();
    let live = true;
    const cur = list.map((t, i) => peekSprite(t, resOf(i)));
    setUrls(cur);
    let pend = cur.filter((u) => !u).length;
    if (pend) {
      list.forEach((t, i) => {
        if (cur[i]) return;
        requestSprite(t, resOf(i)).then((u) => {
          if (!live) return;
          cur[i] = u;
          pend--;
          // agrupa actualizaciones para no re-renderizar 100 veces
          if (pend === 0 || pend % 6 === 0) setUrls([...cur]);
        }).catch(() => live && setSvg(true));
      });
    }
    return () => { live = false; release(); };
  }, [list, res, can]);
  const done = urls.filter(Boolean).length;
  return { urls, done, total: list.length, ready: svg || done === list.length, svg };
}

/** Fondo 3D horneado (o `null` → usar el SVG). `pending` mientras se genera. */
export function useSceneImage(scene: SceneId, w: number, h: number, seed: number): { img: BakedScene | null; pending: boolean } {
  const want = useMemo(() => has3DScene(scene) && canRender3D(), [scene]);
  const [img, setImg] = useState<BakedScene | null>(() => (want ? peekScene(scene, w, h, seed) ?? null : null));
  const [pending, setPending] = useState(want && !img);
  useEffect(() => {
    if (!want) { setImg(null); setPending(false); return; }
    acquire();
    let live = true;
    const hit = peekScene(scene, w, h, seed);
    if (hit) { setImg(hit); setPending(false); }
    else {
      setPending(true);
      bakeScene(scene, w, h, seed).then((r) => { if (live) { setImg(r); setPending(false); } });
    }
    return () => { live = false; release(); };
  }, [want, scene, w, h, seed]);
  return { img, pending };
}

/** Sprites 3D de los objetos ancla (uno por tipo y resolución). `svg` → usar los iconos de anchorSvg.ts. */
export function useAnchorSprites(want: { type: AnchorType; res: SpriteRes }[]): { urls: Record<string, string>; ready: boolean; svg: boolean } {
  const can = useMemo(() => canRender3D(), []);
  const keys = useMemo(() => [...new Set(want.map((w) => `${w.type}@${w.res}`))], [want]);
  const peek = () => {
    const o: Record<string, string> = {};
    for (const k of keys) { const [t, r] = k.split('@') as [AnchorType, SpriteRes]; const u = peekAnchor(t, r); if (u) o[k] = u; }
    return o;
  };
  const [urls, setUrls] = useState<Record<string, string>>(() => (can ? peek() : {}));
  const [svg, setSvg] = useState(!can);
  useEffect(() => {
    if (!can || !keys.length) return;
    acquire();
    let live = true;
    const cur = peek();
    setUrls(cur);
    const miss = keys.filter((k) => !cur[k]);
    Promise.all(miss.map((k) => {
      const [t, r] = k.split('@') as [AnchorType, SpriteRes];
      return requestAnchor(t, r).then((u) => { cur[k] = u; });
    })).then(() => live && setUrls({ ...cur })).catch(() => live && setSvg(true));
    return () => { live = false; release(); };
  }, [keys, can]); // eslint-disable-line react-hooks/exhaustive-deps
  return { urls, ready: svg || keys.every((k) => urls[k]), svg };
}

/** Retrato 3D (cabeza y hombros) para "Look closer"; `svg` → usar el retrato SVG. */
export function usePortrait(t: Traits | null, px = 512): { url?: string; svg: boolean } {
  const can = useMemo(() => canRender3D(), []);
  const [url, setUrl] = useState<string | undefined>(() => (can && t ? peekPortrait(t, px) : undefined));
  const [svg, setSvg] = useState(!can);
  useEffect(() => {
    if (!can || !t) { setUrl(undefined); return; }
    acquire();
    let live = true;
    const hit = peekPortrait(t, px);
    if (hit) setUrl(hit);
    else {
      setUrl(undefined);
      requestPortrait(t, px).then((u) => live && setUrl(u)).catch(() => live && setSvg(true));
    }
    return () => { live = false; release(); };
  }, [t, px, can]);
  return { url, svg };
}
