/**
 * "Where Is It?" 3D — puente entre las vistas de React (SceneView) y el motor compartido. Este módulo es el punto
 * de entrada del chunk perezoso. Varias vistas pueden estar montadas: la última se queda el lienzo y, al
 * desmontarse, se lo devuelve a la anterior.
 */
import type { SceneDef } from '../engine';
import { acquire, engineStats, release, setTimeScale, type Engine, type HeldObj, type ViewObj } from './engine';

export type { HeldObj, ViewObj };
export interface ViewHandle { update(scene: SceneDef, objs: ViewObj[], held: HeldObj | null): void; release(): void; toggleDoor(anchor: string): boolean }

interface View { host: HTMLElement; scene: SceneDef | null; objs: ViewObj[]; held: HeldObj | null; onLost: () => void; onReady: () => void; ready: boolean }
const stack: View[] = [];

function show(e: Engine, v: View) {
  e.attach(v.host);
  if (!v.scene) return;
  e.setScene(v.scene);
  e.sync(v.objs, v.held);
  e.thumbs(v.scene.objects);
  if (!v.ready) e.afterFrame(() => { if (!v.ready) { v.ready = true; v.onReady(); } });
}

export async function mountView(host: HTMLElement, onReady: () => void, onLost: () => void): Promise<ViewHandle> {
  const e = await acquire();
  const v: View = { host, scene: null, objs: [], held: null, onLost, onReady, ready: false };
  stack.push(v);
  e.onLost = () => [...stack].forEach((x) => x.onLost());
  e.attach(host);
  let gone = false;
  return {
    update(scene, objs, held) {
      if (gone) return;
      const first = !v.scene;
      v.scene = scene; v.objs = objs; v.held = held;
      if (stack[stack.length - 1] !== v || e.lost) return;
      if (first) { show(e, v); return; }
      e.setScene(scene);
      e.sync(objs, held);
      e.thumbs(scene.objects);
    },
    toggleDoor(anchor) {
      if (gone || stack[stack.length - 1] !== v || e.lost) return false;
      return e.toggleDoor(anchor);
    },
    release() {
      if (gone) return;
      gone = true;
      const i = stack.indexOf(v);
      const top = i === stack.length - 1;
      if (i >= 0) stack.splice(i, 1);
      if (top) {
        e.detach();
        const next = stack[stack.length - 1];
        if (next && !e.lost) show(e, next);
      }
      release();
    },
  };
}

declare global { interface Window { __wii3d?: { stats: typeof engineStats; slowmo: typeof setTimeScale } } }
if (typeof window !== 'undefined') window.__wii3d = { stats: engineStats, slowmo: setTimeScale };
