/**
 * Taxi Rush — the hands: keyboard, the touch controls and a gamepad (ECYR, Dec 2026).
 *
 * All three end up in one DriveInput, filled in place. The keys are on or off (the wheel ramps in
 * car.ts); the touch strip and the stick are analog. The strip is one wide piece: press an arrow at
 * its end for full lock, as on the old two buttons, or slide along it for less. Once the thumb is
 * down it may wander anywhere on the screen: only how far it is to the side counts, and past the end
 * it stays hard over instead of letting go.
 *
 * Gamepad (standard mapping): left stick or d-pad steers; RT or A is the gas, LT or B the brake and
 * reverse; X or LB drifts; Y or RB is the turbo; the left stick pressed is the horn; Start opens the
 * exit card. With a card or a menu open, up and down choose and A accepts. It is only read while one
 * is connected.
 */
import type { DriveInput } from './car';
import { HANDS } from './tuning';

export const KEYS = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd', 'shift', 'h'];

type Hold = 'gas' | 'brake' | 'drift' | 'boost';
const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

/** Where on the strip (px from its middle, right positive) is how much wheel. */
export function stripSteer(px: number): number {
  const a = Math.abs(px);
  return a <= HANDS.stripDead ? 0 : Math.sign(px) * Math.min(1, (a - HANDS.stripDead) / (HANDS.stripFull - HANDS.stripDead));
}
export function stickSteer(v: number): number {
  const a = Math.abs(v);
  return a <= HANDS.stickDead ? 0 : Math.sign(v) * Math.min(1, ((a - HANDS.stickDead) / (HANDS.stickFull - HANDS.stickDead)) ** HANDS.stickCurve);
}

export class Hands {
  readonly keys = new Set<string>();
  /** The touch controls: what is held, and the strip (-1..1). */
  readonly touch = { gas: false, brake: false, drift: false, boost: false, steer: 0 };
  onHorn: (() => void) | null = null;
  onStart: (() => void) | null = null;
  private readonly inp: DriveInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
  /** A gamepad has shown up (nothing is polled before). */
  private pads = 0;
  private readonly down: boolean[] = [];
  private readonly was: boolean[] = [];
  private menu: Element | null = null;
  private menuT = 0;
  private nav = 0;

  constructor() {
    addEventListener('gamepadconnected', () => { this.pads++; });
    addEventListener('gamepaddisconnected', () => { this.pads = Math.max(0, this.pads - 1); });
  }

  /** Let go of everything (a card, a hidden tab, a new shift). The touch buttons still pressed stay so when `keep`. */
  release(keep = false): void {
    this.keys.clear();
    if (keep) return;
    const t = this.touch; t.gas = false; t.brake = false; t.drift = false; t.boost = false; t.steer = 0;
  }

  /** What the player is asking for, this frame. */
  read(): DriveInput {
    const k = this.keys, t = this.touch, o = this.inp;
    o.throttle = k.has('w') || k.has('arrowup') || t.gas ? 1 : 0;
    o.brake = k.has('s') || k.has('arrowdown') || t.brake ? 1 : 0;
    o.steer = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0) || t.steer;
    o.handbrake = k.has(' ') || t.drift; o.boost = k.has('shift') || t.boost;
    const p = this.pads ? this.pad() : null;
    if (p) {
      const b = p.buttons, v = (i: number): number => (b[i] ? b[i].value || (b[i].pressed ? 1 : 0) : 0);
      const gas = Math.max(v(7), v(0)), brake = Math.max(v(6), v(1)), st = v(15) > 0.5 ? 1 : v(14) > 0.5 ? -1 : stickSteer(p.axes[0] ?? 0);
      if (gas > 0.08) o.throttle = Math.max(o.throttle, gas);
      if (brake > 0.08) o.brake = Math.max(o.brake, brake);
      if (st) o.steer = clamp(st);
      if (v(2) > 0.5 || v(4) > 0.5) o.handbrake = true;
      if (v(3) > 0.5 || v(5) > 0.5) o.boost = true;
      this.edges(p);
      if (this.hit(10)) this.onHorn?.();
      if (this.hit(9)) this.onStart?.();
    }
    return o;
  }

  /** With a card or a menu on the screen: choose and accept with the gamepad. */
  menus(root: HTMLElement, now: number): void {
    const p = this.pads ? this.pad() : null;
    if (!p) return;
    const box = [...root.querySelectorAll('.tx-modal, .tx-res, .tx-title, .tx-setup')].pop() ?? null;
    if (box !== this.menu) { this.menu = box; this.menuT = now; }
    this.edges(p);
    if (!box || now - this.menuT < 400) return; // (the A that was the gas is not an answer)
    const y = p.axes[1] ?? 0, x = p.axes[0] ?? 0, go = this.hit(13) || this.hit(15) ? 1 : this.hit(12) || this.hit(14) ? -1 : 0;
    const lean = Math.abs(y) > 0.6 ? Math.sign(y) : Math.abs(x) > 0.6 ? Math.sign(x) : 0;
    const move = go || (lean && now - this.nav > 260 ? lean : 0);
    if (!lean) this.nav = 0;
    const list = [...box.querySelectorAll<HTMLElement>('button:not([aria-disabled=true])')].filter((b) => b.offsetParent);
    if (!list.length) return;
    let i = list.indexOf(document.activeElement as HTMLElement);
    if (move) {
      if (lean && !go) this.nav = now;
      i = i < 0 ? 0 : (i + move + list.length) % list.length;
      list[i].focus(); list[i].classList.add('tx-focus');
      for (const b of list) if (b !== list[i]) b.classList.remove('tx-focus');
    }
    if (this.hit(0)) { if (i < 0) { list[0].focus(); list[0].classList.add('tx-focus'); } else list[i].click(); }
  }

  private pad(): Gamepad | null {
    for (const p of navigator.getGamepads?.() ?? []) if (p && p.connected && p.buttons.length >= 10) return p;
    return null;
  }
  private edges(p: Gamepad): void { for (let i = 0; i < 16; i++) { this.was[i] = this.down[i] ?? false; this.down[i] = !!p.buttons[i]?.pressed; } }
  private hit(i: number): boolean { return this.down[i] && !this.was[i]; }

  /** The touch controls: a steering strip on the left; gas, reverse, drift and turbo on the right. */
  buildTouch(host: HTMLElement, wake: () => void): void {
    this.strip(host, wake);
    const pads: [Hold, string, string, string][] = [
      ['brake', 'R', 'pv rv', 'Brake / reverse'], ['gas', 'D', 'pd d', 'Accelerate'],
      ['drift', 'DRIFT', 'small pdr', 'Drift (handbrake)'], ['boost', 'TURBO', 'small pbo', 'Turbo'],
    ];
    for (const [k, label, cls, aria] of pads) {
      const b = document.createElement('button');
      b.className = 'tx-pad ' + cls; b.textContent = label;
      b.setAttribute('aria-label', aria);
      const active = new Set<number>();
      const set = (): void => { const v = active.size > 0; this.touch[k] = v; b.classList.toggle('on', v); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); wake(); active.add(e.pointerId); capture(b, e.pointerId); set(); });
      // a thumb that slides from one pedal to the other presses the other (and not both)
      b.addEventListener('pointermove', (e) => {
        if (!active.has(e.pointerId) || (k !== 'gas' && k !== 'brake')) return;
        const r = b.getBoundingClientRect(), off = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) - r.width / 2;
        const o = this.pedals[k === 'gas' ? 'brake' : 'gas'], q = o?.b.getBoundingClientRect();
        const over = !!q && off > 6 && e.clientX > q.left && e.clientX < q.right && e.clientY > q.top - 20 && e.clientY < q.bottom + 20;
        this.touch[k] = !over; b.classList.toggle('on', !over);
        if (o && !o.held()) { this.touch[o.k] = over; o.b.classList.toggle('on', over); }
      });
      const up = (e: PointerEvent): void => {
        if (!active.delete(e.pointerId)) return;
        set();
        const o = k === 'gas' ? this.pedals.brake : k === 'brake' ? this.pedals.gas : undefined;
        if (o && !o.held()) { this.touch[o.k] = false; o.b.classList.remove('on'); }
      };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      if (k === 'gas' || k === 'brake') this.pedals[k] = { k, b, held: () => active.size > 0 };
      host.appendChild(b);
    }
  }
  private pedals: Partial<Record<'gas' | 'brake', { k: 'gas' | 'brake'; b: HTMLElement; held(): boolean }>> = {};

  private strip(host: HTMLElement, wake: () => void): void {
    const s = document.createElement('div');
    s.className = 'tx-pad tx-strip';
    s.setAttribute('role', 'slider'); s.setAttribute('aria-label', 'Steer'); s.setAttribute('aria-valuemin', '-1'); s.setAttribute('aria-valuemax', '1'); s.setAttribute('aria-valuenow', '0');
    s.innerHTML = '<b class="l">◀</b><i></i><b class="r">▶</b>';
    const knob = s.querySelector('i') as HTMLElement;
    let id = -1, mid = 0, room = 40;
    const set = (v: number): void => {
      if (v === this.touch.steer && v !== 0) return;
      this.touch.steer = v;
      knob.style.transform = `translate(-50%, -50%) translateX(${(v * room).toFixed(1)}px)`;
      s.classList.toggle('lf', v < -0.3); s.classList.toggle('rt', v > 0.3);
    };
    s.addEventListener('pointerdown', (e) => {
      e.preventDefault(); wake();
      if (id >= 0) return; // the first thumb has it
      const r = s.getBoundingClientRect();
      id = e.pointerId; mid = r.left + r.width / 2; room = r.width / 2 - r.height * 0.36;
      capture(s, id); s.classList.add('on'); set(stripSteer(e.clientX - mid));
    });
    s.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(stripSteer(e.clientX - mid)); });
    const up = (e: PointerEvent): void => { if (e.pointerId !== id) return; id = -1; s.classList.remove('on'); set(0); };
    s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up); s.addEventListener('lostpointercapture', up);
    s.addEventListener('contextmenu', (e) => e.preventDefault());
    host.appendChild(s);
  }
}
function capture(e: Element, id: number): void { try { e.setPointerCapture(id); } catch { /* gone already */ } }
