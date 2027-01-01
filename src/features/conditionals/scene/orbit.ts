/* The view in the hands of whoever plays: closer, further and to the sides, over the camera that the game moves by itself.
   It looks from where the widest picture is taken and only chooses which part of it fills the canvas, and how big. So it can
   never go through a wall or the water, nor show what there is not behind the scenery: the widest picture is the limit.
   It knows nothing of rivers, lifts or the DOM (../ui/mapView.ts has the gestures): any scene with a Shot can use it.

     const hands = new MapView();
     hands.wide(frame, shotOfEverything);      // when the canvas changes
     camera <- hands.over(automaticShot, dt);  // every frame
     hands.release();                          // something has to be seen: back to the automatic camera, smoothly */
import * as THREE from 'three';
import { Shot, type Frame } from './camera';

/** Metres of the scene from top to bottom at the closest: somebody fills half of it. */
const CLOSE = 3.6;
const TAKE = 0.35, GIVE = 1.1;
const clamp = THREE.MathUtils.clamp;

export class MapView {
  private all = new Shot(); private mine = new Shot(); private out = new Shot();
  private width = 1; private height = 1; private most = 6;
  /** Where the window wants to be and where it is: times closer than the widest, and its centre on the lens. */
  private want = { zoom: 1, x: 0, y: 0 }; private at = { zoom: 1, x: 0, y: 0 };
  private speed = { x: 0, y: 0 }; private held = false;
  private on = false; private weight = 0; private last = new Shot();
  /** No inertia and no flights. */
  calm = false;
  /** The view is the player's. */
  get moved() { return this.on; }
  get zoom() { return this.on ? this.at.zoom : 1; }
  /** Something is still travelling. */
  get busy() { return (this.on ? this.weight < 1 : this.weight > 0) || Math.abs(this.want.zoom / this.at.zoom - 1) > 0.002 || Math.hypot(this.want.x - this.at.x, this.want.y - this.at.y) > this.all.perPx * 0.2 || !!(this.speed.x || this.speed.y); }

  /** The widest picture for this canvas. A view already moved stays where it was: the machine under it only opens or closes. */
  wide(f: Frame, shot: Shot) {
    const was = [this.want, this.at].map((w) => { const m = new Shot().copy(this.all); m.perPx /= w.zoom; m.ox = w.x; m.oy = w.y + (f.width === this.width ? ((this.height - f.height) / 2) * m.perPx : 0); return m; });
    const moved = this.on || this.weight > 0;
    this.all.copy(shot); this.width = f.width; this.height = f.height;
    this.most = Math.max(1.5, (shot.perPx * f.height * shot.dist) / CLOSE);
    if (moved) { this.seat(was[0], this.want); this.seat(was[1], this.at); } else { this.keep(this.want); this.keep(this.at); }
  }
  /** Never out of the widest picture. */
  private keep(w: { zoom: number; x: number; y: number }) {
    w.zoom = clamp(w.zoom, 1, this.most);
    const { ox, oy, perPx } = this.all, free = (1 - 1 / w.zoom) * perPx * 0.5;
    w.x = clamp(w.x, ox - free * this.width, ox + free * this.width);
    w.y = clamp(w.y, oy - free * this.height, oy + free * this.height);
  }
  /** The part of the widest picture that shows what `a` shows: the same point in the middle, and as near. */
  private seat(a: Shot, to: { zoom: number; x: number; y: number }) {
    const w = this.all, p = new THREE.Vector3(a.ox, a.oy, -1).multiplyScalar(a.dist).applyQuaternion(a.quat).add(a.pos).sub(w.pos).applyQuaternion(w.quat.clone().invert());
    const far = Math.max(1, -p.z);
    to.zoom = (w.perPx * far) / (a.perPx * a.dist); to.x = p.x / far; to.y = p.y / far;
    this.keep(to);
  }
  /** Takes over from what is on screen: the same point in the middle, and as near. */
  private take() {
    if (this.on) return;
    this.seat(this.last, this.want); Object.assign(this.at, this.want);
    this.speed.x = this.speed.y = 0;
    this.on = true;
    if (this.calm) this.weight = 1;
  }
  /** `factor` times closer, with the point (x, y) of the canvas still under the cursor. */
  zoomAt(factor: number, x = this.width / 2, y = this.height / 2) {
    this.take();
    const w = this.want, px = this.all.perPx, tx = w.x + ((x - this.width / 2) * px) / w.zoom, ty = w.y + ((this.height / 2 - y) * px) / w.zoom;
    w.zoom = clamp(w.zoom * factor, 1, this.most);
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
