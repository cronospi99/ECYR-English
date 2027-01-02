/* The view in the hands of whoever plays: closer, further and to the sides, over the camera that the game moves by itself.
   It looks from where the widest picture is taken and only chooses which part of it fills the canvas, and how big. So it can
   never go through a wall or the water, nor show what there is not behind the scenery: the widest picture is the limit
   (and the corners of the scenery, when that picture is wider).
   It knows nothing of rivers, lifts or the DOM (../ui/mapView.ts has the gestures): any scene with a Shot can use it.

     const hands = new MapView();
     hands.wide(frame, shotOfEverything);      // when the canvas changes
     camera <- hands.over(automaticShot, dt);  // every frame
     hands.release();                          // something has to be seen: back to the automatic camera, smoothly */
import * as THREE from 'three';
import type { MapHands } from '../ui/mapView';
import { Shot, type Frame } from './camera';

const TAKE = 0.35, GIVE = 1.1;
const clamp = THREE.MathUtils.clamp;

export class MapView {
  private all = new Shot(); private mine = new Shot(); private out = new Shot();
  private width = 1; private height = 1; private most = 6;
  /** Where the window wants to be and where it is: times closer than the widest, and its centre on the lens. */
  private want = { zoom: 1, x: 0, y: 0 }; private at = { zoom: 1, x: 0, y: 0 };
  /** What there is to see on that lens (left, right, bottom, top) and the least zoom that stays inside. */
  private edge = [-9, 9, -9, 9]; private least = 1;
  private speed = { x: 0, y: 0 }; private held = false;
  private on = false; private weight = 0; private last = new Shot();
  /** Metres of the scene from top to bottom at the closest: somebody fills half of it. */
  close = 3.6;
  /** No inertia and no flights. */
  calm = false;
  /** The view is the player's. */
  get moved() { return this.on; }
  get zoom() { return this.on ? this.at.zoom / this.least : 1; }
  /** Something is still travelling. */
  get busy() { return (this.on ? this.weight < 1 : this.weight > 0) || Math.abs(this.want.zoom / this.at.zoom - 1) > 0.002 || Math.hypot(this.want.x - this.at.x, this.want.y - this.at.y) > this.all.perPx * 0.2 || !!(this.speed.x || this.speed.y); }

  /** The widest picture for this canvas. A view already moved stays where it was: the machine under it only opens or closes. */
  wide(f: Frame, shot: Shot, /** Corners of the scenery, for a picture wider than it: the view stops there. */ corners?: readonly (readonly [number, number, number])[]) {
    const was = [this.want, this.at].map((w) => { const m = new Shot().copy(this.all); m.perPx /= w.zoom; m.ox = w.x; m.oy = w.y + (f.width === this.width ? ((this.height - f.height) / 2) * m.perPx : 0); return m; });
    const moved = this.on || this.weight > 0;
    this.all.copy(shot); this.width = f.width; this.height = f.height;
    this.most = Math.max(1.5, (shot.perPx * f.height * shot.dist) / this.close);
    const { ox, oy, perPx } = shot, w = (f.width * perPx) / 2, h = (f.height * perPx) / 2, e = this.edge = [ox - w, ox + w, oy - h, oy + h];
    if (corners) {
      const back = shot.quat.clone().invert(), at = corners.map((c) => new THREE.Vector3(...c).sub(shot.pos).applyQuaternion(back)).map((p) => [p.x / -p.z, p.y / -p.z]);
      for (const i of [0, 1]) {
        const mid = (e[i * 2] + e[i * 2 + 1]) / 2;
        e[i * 2] = Math.max(e[i * 2], ...at.map((p) => p[i]).filter((v) => v < mid)); e[i * 2 + 1] = Math.min(e[i * 2 + 1], ...at.map((p) => p[i]).filter((v) => v >= mid));
      }
    }
    this.fit();
    if (moved) { this.seat(was[0], this.want); this.seat(was[1], this.at); } else { this.keep(this.want); this.keep(this.at); }
  }
  private fit() {
    const e = this.edge, px = this.all.perPx;
    this.least = Math.max(1, (px * this.width) / (e[1] - e[0]), (px * this.height) / (e[3] - e[2])); this.most = Math.max(this.most, this.least * 1.5);
  }
  /** Never out of the widest picture. */
  private keep(w: { zoom: number; x: number; y: number }) {
    w.zoom = clamp(w.zoom, this.least, this.most);
    const k = this.all.perPx / w.zoom / 2, [l, r, b, t] = this.edge;
    w.x = clamp(w.x, l + k * this.width, r - k * this.width);
    w.y = clamp(w.y, b + k * this.height, t - k * this.height);
  }
  /** The part of the widest picture that shows what `a` shows: the same point in the middle, and as near. */
  private seat(a: Shot, to: { zoom: number; x: number; y: number }, inside = true) {
    const w = this.all, p = new THREE.Vector3(a.ox, a.oy, -1).multiplyScalar(a.dist).applyQuaternion(a.quat).add(a.pos).sub(w.pos).applyQuaternion(w.quat.clone().invert());
    const far = Math.max(1, -p.z);
    to.zoom = (w.perPx * far) / (a.perPx * a.dist); to.x = p.x / far; to.y = p.y / far;
    if (inside) this.keep(to);
  }
  /** Takes over from what is on screen: the same point in the middle, and as near. */
  private take() {
    if (this.on) return;
    // the camera of the game may show a little more than the corners allow: nothing jumps because of it
    const w = this.want, e = this.edge;
    this.seat(this.last, w, false);
    const k = this.all.perPx / Math.max(1, w.zoom) / 2, i = k * this.width, j = k * this.height;
    e[0] = Math.min(e[0], w.x - i); e[1] = Math.max(e[1], w.x + i); e[2] = Math.min(e[2], w.y - j); e[3] = Math.max(e[3], w.y + j);
    this.fit(); this.most = Math.max(this.most, w.zoom); this.keep(w); Object.assign(this.at, w); // (a close look of the game may be nearer than the limit)
    this.speed.x = this.speed.y = 0;
    this.on = true;
    if (this.calm) this.weight = 1;
  }
  /** `factor` times closer, with the point (x, y) of the canvas still under the cursor. */
  zoomAt(factor: number, x = this.width / 2, y = this.height / 2) {
    this.take();
    const w = this.want, px = this.all.perPx, tx = w.x + ((x - this.width / 2) * px) / w.zoom, ty = w.y + ((this.height / 2 - y) * px) / w.zoom;
    w.zoom = clamp(w.zoom * factor, this.least, this.most);
    w.x = tx - ((x - this.width / 2) * px) / w.zoom; w.y = ty - ((this.height / 2 - y) * px) / w.zoom;
    this.speed.x = this.speed.y = 0;
    this.keep(w);
  }
  /** The scene goes with the finger: pixels to the right and down. */
  drag(dx: number, dy: number) {
    this.take();
    this.held = true;
    const k = this.all.perPx / this.want.zoom;
    this.want.x -= dx * k; this.want.y += dy * k; this.speed.x = this.speed.y = 0;
    this.keep(this.want);
  }
  /** The finger lets go at that speed (pixels a second). */
  fling(vx = 0, vy = 0) {
    this.held = false;
    if (this.calm || !this.on || Math.hypot(vx, vy) < 60) return;
    const k = this.all.perPx / this.want.zoom, top = 2200 / Math.max(2200, Math.hypot(vx, vy));
    this.speed.x = -vx * k * top; this.speed.y = vy * k * top;
  }
  /** Back to the camera of the game. */
  release() { if (!this.on) return; this.on = false; this.held = false; this.speed.x = this.speed.y = 0; if (this.calm) this.weight = 0; }

  /** What to look through now, given where the camera of the game is. */
  over(auto: Shot, dt: number): Shot {
    const { want, at, speed, all } = this;
    this.weight = this.calm ? +this.on : clamp(this.weight + (this.on ? dt / TAKE : -dt / GIVE), 0, 1);
    if (this.weight <= 0) { this.last.copy(auto); return auto; }
    if (speed.x || speed.y) {
      want.x += speed.x * dt; want.y += speed.y * dt; this.keep(want);
      const k = Math.exp(-4.5 * dt); speed.x *= k; speed.y *= k;
      if (Math.hypot(speed.x, speed.y) < (all.perPx / want.zoom) * 12) speed.x = speed.y = 0;
    }
    const e = this.calm ? 1 : 1 - Math.exp(-(this.held ? 30 : 13) * dt);
    at.zoom *= (want.zoom / at.zoom) ** e; at.x += (want.x - at.x) * e; at.y += (want.y - at.y) * e;
    this.keep(at);
    const m = this.mine.copy(all);
    m.perPx = all.perPx / at.zoom; m.ox = at.x; m.oy = at.y;
    const w = this.weight * this.weight * (3 - 2 * this.weight);
    return this.last.copy(w >= 1 ? m : this.out.mix(auto, m, w));
  }
}

/** The view as the interface holds it. `touched` = something changed: the scene has to draw again. */
export const handsOf = (view: MapView, touched: () => void): MapHands => ({
  zoomAt(factor, x, y) { view.zoomAt(factor, x, y); touched(); },
  drag(dx, dy) { view.drag(dx, dy); touched(); },
  fling(vx, vy) { view.fling(vx, vy); touched(); },
  release() { view.release(); touched(); },
  get moved() { return view.moved; },
  get zoom() { return view.zoom; },
});
/** Another frame that asks for the same picture: nothing to solve again. */
export const sameFrame = (a: Frame, b: Frame) => a.width === b.width && a.height === b.height && JSON.stringify(a.safe) === JSON.stringify(b.safe);
