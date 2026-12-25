/**
 * "Where Is It?" 3D — puente entre las vistas de React (SceneView) y el motor compartido. Este módulo es el punto
 * de entrada del chunk perezoso. Varias vistas pueden estar montadas: la última se queda el lienzo y, al
 * desmontarse, se lo devuelve a la anterior.
 */
import type { SceneDef } from '../engine';
import type { PeopleSpec } from '../people/stage';
import { acquire, engineStats, forceTier, hidePeople, release, setTimeScale, type Engine, type HeldObj, type ViewObj } from './engine';

export type { HeldObj, PeopleSpec, ViewObj };
export interface ViewHandle {
  update(scene: SceneDef, objs: ViewObj[], held: HeldObj | null): void; release(): void; toggleDoor(anchor: string): boolean;
  /** turn the view by a drag of (dx, dy) pixels; release with the finger's speed (px/s) for inertia */
  orbitBy(dx: number, dy: number): void; orbitRelease(vx?: number, vy?: number): void; home(): void;
  /** where the 16:10 room sits inside the host (CSS pixels): the canvas shows more wall and floor around it */
  frame(x: number, y: number, w: number, h: number): void;
  /** tap at (0…1, 0…1) of the host: opens / shuts what is there; the anchor it toggled or null */
  tap(sx: number, sy: number): string | null;
  /** told when the view leaves / comes back to its resting pose */
  onOrbit(cb: (turned: boolean) => void): void;
  /** zoom `z` (1 = whole scene) showing the window that starts at (x, y), as shares of the frame */
  zoom(z: number, x: number, y: number): void;
  /** people mode: download the characters of a round, then keep them where `people` says (null = nobody) */
  loadPeople(ids: string[], onProgress?: (f: number) => void): Promise<void>;
  people(spec: PeopleSpec): void;
  /** once the next frame is on screen (shaders compiled) */
  afterFrame(cb: () => void): void;
  /** the person under a point of the host (0…1), with a generous finger area */
  pickPerson(sx: number, sy: number): number | null;
}

interface View { zoom: [number, number, number]; frame: [number, number, number, number]; orbit?: (t: boolean) => void; host: HTMLElement; scene: SceneDef | null; objs: ViewObj[]; held: HeldObj | null; onLost: () => void; onReady: () => void; ready: boolean }
const stack: View[] = [];

function show(e: Engine, v: View) {
  e.attach(v.host);
  e.onOrbit = (t) => v.orbit?.(t);
  e.setFrame(...v.frame);
  e.setZoom(...v.zoom);
  if (!v.scene) return;
  e.setScene(v.scene);
  e.sync(v.objs, v.held);
  e.thumbs(v.scene.objects);
  if (!v.ready) e.afterFrame(() => { if (!v.ready) { v.ready = true; v.onReady(); } });
}

export async function mountView(host: HTMLElement, onReady: () => void, onLost: () => void): Promise<ViewHandle> {
  const e = await acquire();
  const v: View = { zoom: [1, 0, 0], frame: [0, 0, 0, 0], host, scene: null, objs: [], held: null, onLost, onReady, ready: false };
  stack.push(v);
  e.onLost = () => [...stack].forEach((x) => x.onLost());
  e.attach(host);
  e.onOrbit = (t) => v.orbit?.(t);
  let gone = false;
  let orbitCb: ((t: boolean) => void) | null = null;
  const live = () => !gone && stack[stack.length - 1] === v && !e.lost;
  v.orbit = (t) => orbitCb?.(t);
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
    orbitBy(dx, dy) { if (live()) e.orbitBy(dx, dy); },
    orbitRelease(vx, vy) { if (live()) e.orbitRelease(vx, vy); },
    home() { if (live()) e.home(); },
    async loadPeople(ids, onProgress) {
      if (!live()) throw new Error('sin escena 3D');
      await e.loadPeople(ids, onProgress);
      if (!live()) { e.dropPeople(); throw new Error('vista cerrada'); }
    },
    afterFrame(cb) { if (live()) e.afterFrame(cb); },
    people(spec) { if (live()) e.syncPeople(spec); },
    pickPerson(sx, sy) { return live() ? e.pickPerson(sx, sy) : null; },
    tap(sx, sy) {
      if (!live() || e.hasPeople) return null; // with people around, doors stay shut: nobody gets one through the body
      const id = e.pick(sx, sy);
      return id && e.toggleDoor(id) ? id : null;
    },
    onOrbit(cb) { orbitCb = cb; },
    frame(x, y, w, h) { v.frame = [x, y, w, h]; if (live()) e.setFrame(x, y, w, h); },
    zoom(z, x, y) { v.zoom = [z, x, y]; if (live()) e.setZoom(z, x, y); },
    release() {
      if (gone) return;
      gone = true;
      const i = stack.indexOf(v);
      const top = i === stack.length - 1;
      if (i >= 0) stack.splice(i, 1);
      if (top) {
        e.dropPeople();
        e.detach();
        const next = stack[stack.length - 1];
        if (next && !e.lost) show(e, next);
      }
      release();
    },
  };
}

declare global { interface Window { __wii3d?: { stats: typeof engineStats; slowmo: typeof setTimeScale; tier: typeof forceTier; hidePeople: typeof hidePeople } } }
if (typeof window !== 'undefined') window.__wii3d = { stats: engineStats, slowmo: setTimeScale, tier: forceTier, hidePeople };
