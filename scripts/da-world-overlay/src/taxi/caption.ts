/**
 * Taxi Rush — the words of whoever is speaking (ECYR, Dec 2026): exactly what is heard, in English,
 * and what it means under it, small. It never covers the cab or the street ahead:
 *
 *   a big screen     beside the cab, at its height, on the side of whoever speaks (the driver on the
 *                    left, the passenger on the right), pointing at them; or beside a passenger who
 *                    has got out
 *   a phone          in the column on the left, under the name and the combo, over the fronts of the
 *                    houses: on a small screen the cab is all there is between the map and the pedals
 *   a phone upright  the same, but that column is the middle of the screen: the arrow over the cab
 *                    makes room for it (`bottom`), and the combo too if there is not enough
 *
 * On a phone it is placed once; beside the cab it follows it without making garbage.
 */
import { Vector3, type PerspectiveCamera } from 'three';

export type Speaker = 'driver' | 'rider';

export class Caption {
  private box: HTMLElement | null = null;
  private left = 0;
  private w = 0;
  private h = 0;
  private side = 1;
  private small = false;
  private below = 0;
  private readonly v = new Vector3();
  /** Top of the free part of the left column, and where the touch controls begin (px; mode.ts measures them). */
  column = 110;
  floor = 9999;
  /** What the combo takes of that column while it shows (px), and how low the words may go before they reach the arrow at its smallest. */
  combo = 0; ceiling = 9999;
  /** Where the words end, px from the top (0: none, or not on a phone): the arrow keeps below. */
  bottom = 0;
  /** The words have taken the combo's place. */
  over = false;
  who: Speaker = 'rider';

  constructor(private readonly host: HTMLElement) {}

  get text(): string { return this.box?.querySelector('b')?.textContent ?? ''; }
  get on(): boolean { return !!this.box; }

  /** `side`: +1 to the right of what it points at, -1 to its left. */
  show(text: string, es: string, who: Speaker, secs: number, side: number): void {
    this.hide();
    const b = document.createElement('div');
    this.small = innerWidth < 900 || innerHeight < 480;
    this.side = side < 0 ? -1 : 1; this.who = who;
    b.className = `tx-bubble ${who} ${this.small ? 'corner' : this.side > 0 ? 'right' : 'left'}`;
    b.setAttribute('role', 'status');
    const en = document.createElement('b'); en.textContent = text; en.lang = 'en'; b.appendChild(en);
    if (es) { const s = document.createElement('small'); s.textContent = es; s.lang = 'es'; b.appendChild(s); }
    this.host.appendChild(b);
    this.box = b; this.left = secs;
    this.w = b.offsetWidth; this.h = b.offsetHeight;
    this.below = -1;
  }

  hide(): void { this.box?.remove(); this.box = null; this.bottom = 0; this.over = false; }
  /** Whoever was speaking has finished: a moment more to finish reading. */
  linger(secs: number): void { this.left = Math.min(this.left, secs); }

  /** The panels have moved. */
  refit(): void { this.below = -1; this.small = innerWidth < 900 || innerHeight < 480; if (this.box) { this.w = this.box.offsetWidth; this.h = this.box.offsetHeight; } }

  /**
   * Once a frame. The point it speaks from (the middle of the cab, or somebody on the pavement) and
   * half its width in metres; `under`: where the big words end (px), which it keeps clear of, and
   * `from` and `top`: where they begin, from the left and from above.
   */
  update(dt: number, cam: PerspectiveCamera, x: number, y: number, z: number, half: number, under: number, from = 0, top = 0): void {
    const b = this.box; if (!b) return;
    if ((this.left -= dt) <= 0) { this.hide(); return; }
    if (this.left < 0.2) b.style.opacity = String(Math.max(0, this.left / 0.2));
    if (this.small) {
      const key = under + from + this.combo * 7;
      if (key === this.below) return;
      this.below = key;
      const wide = under > 0 && b.offsetLeft + this.w + 10 > from, col = this.column, h = this.h + 6;
      // over the big words if it fits, under them if not; and in the combo's place before reaching the arrow
      const at = (y: number): number => (wide && y + h > top ? Math.max(y, under + 10) : y);
      this.over = this.combo > 0 && at(col + this.combo) + h > this.ceiling;
      const y = Math.round(Math.max(8, Math.min(at(col + (this.over ? 0 : this.combo)), this.floor - h)));
      this.bottom = y + this.h;
      b.style.transform = `translate(0px, ${y}px)`;
      return;
    }
    const v = this.v.set(x, y, z), far = v.distanceTo(cam.position);
    v.project(cam);
    const W = innerWidth, H = innerHeight, ppm = H / (2 * Math.tan((cam.fov * Math.PI) / 360) * Math.max(1, far));
    const gap = half * ppm + 18, sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
    if (v.z > 1) { b.style.opacity = '0'; return; }
    // no room on that side: the other one
    let s = this.side;
    if (s > 0 ? sx + gap + this.w > W - 16 : sx - gap - this.w < 16) s = -s;
    if (s !== this.side) { this.side = s; b.classList.toggle('right', s > 0); b.classList.toggle('left', s < 0); }
    const px = Math.max(12, Math.min(W - this.w - 12, s > 0 ? sx + gap : sx - gap - this.w));
    const py = Math.max(Math.max(H * 0.34, under + 12), Math.min(H - this.h - 96, sy - this.h * 0.5));
    b.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
  }
}
