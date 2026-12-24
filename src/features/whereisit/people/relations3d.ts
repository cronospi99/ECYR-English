/**
 * "Where Is It?" · personas — ¿es verdad "the chef is next to the fridge"? Se responde con la geometría real (metros) y
 * TRES valores: 'y' (sí, cualquiera lo diría), 'n' (no, nadie lo diría) y 'm' (discutible). La respuesta correcta de una
 * pregunta siempre es 'y' y las demás siempre 'n'; lo discutible nunca se usa. Además de los metros cuenta lo que VE el
 * jugador: si en la imagen parece que está al lado, delante o en medio, ya no puede ser un 'no'.
 * Izquierda y derecha son las del jugador. Sin three.js.
 */
import { project, type Frame } from '../gfx/layout';
import type { PeopleScene } from './scenes';

export type Truth = 'y' | 'n' | 'm';
export type Rel =
  | 'next to' | 'beside' | 'by' | 'alongside' | 'near' | 'in front of' | 'behind' | 'between' | 'opposite' | 'at' | 'on' | 'under'
  | 'left' | 'right' | 'corner' | 'back' | 'sitting' | 'talking';
export interface Clause { rel: Rel; /** pieces (ids) or people ("@2") */ a: string[] }
export interface Body {
  x: number; z: number; /** top of the head */ h: number; child: boolean;
  /** seat piece it sits on */ seat?: string; /** index of who they talk to */ partner?: number;
}
/** Half the width of somebody standing with the arms down. */
export const R = 0.27;

interface Rect { x0: number; x1: number; zb: number; zf: number }
const rectOf = (f: Frame): Rect => ({ x0: f.x0, x1: f.x1, zb: f.zb, zf: f.zf });
const bodyRect = (b: Body): Rect => ({ x0: b.x - R, x1: b.x + R, zb: b.z - 0.18, zf: b.z + 0.18 });

export class Judge {
  /** 1 indoors; outdoors people judge "next to" and "near" more generously */
  private k: number;
  constructor(readonly s: PeopleScene, readonly people: Body[]) { this.k = s.world.kind === 'room' ? 1 : 1.35; }

  frame(id: string) { return this.s.world.frames.find((f) => f.id === id)!; }
  private rect(id: string): Rect { return id[0] === '@' ? bodyRect(this.people[+id.slice(1)]!) : rectOf(this.frame(id)); }
  /** What a piece or a person covers on the screen. */
  screen(id: string): { x0: number; x1: number; y0: number; y1: number } {
    if (id[0] !== '@') { const b = this.frame(id).box; return { x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h }; }
    return this.screenOf(this.people[+id.slice(1)]!);
  }
  screenOf(b: Body) {
    const c = this.s.world.cam, f = project(c, [b.x, 0, b.z]), t = project(c, [b.x, b.h, b.z]);
    const w = (0.5 * R) / (f.depth * c.tanH);
    return { x0: f.sx - w, x1: f.sx + w, y0: t.sy, y1: f.sy };
  }
  /** Gap between a body and a rectangle on the floor (0 = touching or over it). */
  private gap(b: Body, r: Rect) {
    const dx = Math.max(r.x0 - b.x, b.x - r.x1, 0), dz = Math.max(r.zb - b.z, b.z - r.zf, 0);
    return Math.max(0, Math.hypot(dx, dz) - R);
  }
  /** Something else (a piece on the floor or a person) stands in the way between a body and its reference. */
  private blocked(i: number, b: Body, ids: string[], tx: number, tz: number) {
    const L = Math.hypot(tx - b.x, tz - b.z);
    if (L < 0.05) return false;
    const inWay = (r: Rect) => {
      for (let t = 0.15; t < 0.95; t += 0.1) { const x = b.x + (tx - b.x) * t, z = b.z + (tz - b.z) * t; if (x > r.x0 - 0.02 && x < r.x1 + 0.02 && z > r.zb - 0.02 && z < r.zf + 0.02) return true; }
      return false;
    };
    return this.s.world.frames.some((f) => !ids.includes(f.id) && f.mount === 'floor' && f.id !== b.seat && f.type !== 'tree' && inWay(rectOf(f)))
      || this.people.some((p, j) => j !== i && !ids.includes(`@${j}`) && inWay(bodyRect(p)));
  }

  /** In the picture, somebody else stands between a person and the thing (even if a little nearer or farther). */
  private between(i: number, b: Body, id: string) {
    const me = this.screenOf(b), it = this.screen(id), mx = (me.x0 + me.x1) / 2, ex = mx < it.x0 ? it.x0 : mx > it.x1 ? it.x1 : mx;
    return this.people.some((p, j) => {
      if (j === i || id === `@${j}`) return false;
      const s = this.screenOf(p), x = (s.x0 + s.x1) / 2;
      return x > Math.min(mx, ex) && x < Math.max(mx, ex) && Math.abs(p.z - b.z) < 1.6 && s.y1 > me.y0 && s.y0 < me.y1;
    });
  }

  truth(i: number, c: Clause): Truth {
    const b = this.people[i]!, info = this.s.info, k = this.k, id = c.a[0] ?? '';
    const near = 1.55 * k, w = this.s.world;
    if (id === `@${i}`) return 'm';
    switch (c.rel) {
      case 'sitting': return b.seat ? 'y' : 'n';
      case 'talking': return b.partner === +id.slice(1) ? 'y' : 'n';
      case 'corner': {
        const side = w.side ?? 99, d = side - Math.abs(b.x), back = b.z - w.wallZ;
        return d < 0.95 && back < 1.0 ? 'y' : d > 1.9 || back > 2.0 ? 'n' : 'm';
      }
      case 'back': { const d = b.z - w.wallZ; return d < 0.95 ? 'y' : d > 2.3 ? 'n' : 'm'; }
      case 'between': {
        const [A, B] = c.a.map((q) => this.rect(q)) as [Rect, Rect];
        const a = [(A.x0 + A.x1) / 2, (A.zb + A.zf) / 2] as const, e = [(B.x0 + B.x1) / 2, (B.zb + B.zf) / 2] as const;
        const vx = e[0] - a[0], vz = e[1] - a[1], L2 = vx * vx + vz * vz, t = ((b.x - a[0]) * vx + (b.z - a[1]) * vz) / L2;
        const perp = Math.abs((b.x - a[0]) * vz - (b.z - a[1]) * vx) / Math.sqrt(L2);
        const [l, r] = A.x0 < B.x0 ? [A, B] : [B, A];
        const gl = b.x - R - l.x1, gr = r.x0 - b.x - R;
        const [sl, sr] = c.a.map((q) => this.screen(q)).sort((p, q) => p.x0 - q.x0), me = this.screenOf(b);
        const mid = (me.x0 + me.x1) / 2, seen = mid > sl!.x1 && mid < sr!.x0;
        if (gl >= -0.02 && gr >= -0.02 && gl < 1.0 * k && gr < 1.0 * k && t > 0.2 && t < 0.8 && perp < 0.45 && seen && !c.a.some((q) => this.between(i, b, q)) && !this.blocked(i, b, c.a, l.x1, b.z) && !this.blocked(i, b, c.a, r.x0, b.z)) return 'y';
        const midX = (me.x0 + me.x1) / 2;
        const looks = midX > sl!.x0 && midX < sr!.x1;
        return (t < 0 || t > 1 || perp > 1.6) && !looks ? 'n' : 'm';
      }
      default:
    }
    const own = b.seat === id, of = b.seat ? info[b.seat]?.seatOf === id : false;
    // on a chair at one side of the table: at the table, and nobody would say "next to the table"
    const side = b.seat ? info[b.seat]?.sideOf === id : false;
    // "at the bus stop" is not only for who sits there: whoever stands by it is at the bus stop too
    const rel = c.rel === 'on' && info[id]?.seatPrep === 'at' ? 'at' : c.rel;
    const F = this.rect(id), f = id[0] === '@' ? null : this.frame(id), gap = this.gap(b, F);
    const me = this.screenOf(b), it = this.screen(id), mid = (me.x0 + me.x1) / 2;
    const overlap = Math.min(me.x1, it.x1) - Math.max(me.x0, it.x0);
    // looks close to it in the picture (sideways), whatever the real depth
    const looksBeside = overlap > -0.045 && me.y1 > it.y0 && me.y0 < it.y1;
    const dx = Math.max(F.x0 - b.x, b.x - F.x1, 0);
    const inDepth = b.z > F.zb - 0.3 && b.z < F.zf + 0.35;
    switch (rel) {
      case 'on': {
        if (own) return 'y';
        if (info[id]?.standOn) { const inside = b.x > F.x0 + 0.1 && b.x < F.x1 - 0.1 && b.z > F.zb + 0.05 && b.z < F.zf - 0.05; return inside ? 'y' : gap > 0.25 ? 'n' : 'm'; }
        return 'n';
      }
      case 'at': {
        if (own || of || side) return 'y';
        if (!f) return 'm';
        const d = f.mount === 'wall' ? 0.75 : 0.45;
        if (dx < 0.05 && b.z > F.zf && b.z - F.zf - 0.2 < d && !this.blocked(i, b, c.a, b.x, F.zf)) return 'y';
        if (f.type === 'busstop' && gap === 0) return 'y';
        return gap > near * 1.15 && !looksBeside ? 'n' : 'm';
      }
      case 'under': {
        const cx = (F.x0 + F.x1) / 2, cz = (F.zb + F.zf) / 2, d = Math.hypot(b.x - cx, b.z - cz), crown = (F.x1 - F.x0) / 2;
        return d < crown * 0.85 ? 'y' : d > crown + 0.9 && Math.abs(mid - (it.x0 + it.x1) / 2) > (it.x1 - it.x0) / 2 + 0.03 ? 'n' : 'm';
      }
      case 'opposite': {
        const road = this.s.road!;
        const across = b.z > road[1];
        if (across && b.x > F.x0 + 0.1 && b.x < F.x1 - 0.1) return 'y';
        return !across && b.z < road[0] ? 'n' : dx > 0.9 ? 'n' : 'm';
      }
      case 'near': {
        if (own || of || side) return 'm';
        return gap < 0.8 * k && !this.between(i, b, id) && !this.blocked(i, b, c.a, Math.max(F.x0, Math.min(F.x1, b.x)), Math.max(F.zb, Math.min(F.zf, b.z))) ? 'y' : gap > 1.9 * k && !looksBeside ? 'n' : 'm';
      }
      case 'next to': case 'beside': case 'by': case 'alongside': {
        if (own) return 'n';
        if (of || side) return 'm';
        const g = dx - R;
        // for something on the wall, beside means along that wall
        const row = f?.mount === 'wall' ? b.z - w.wallZ < 0.95 : f ? inDepth : Math.abs(b.z - (F.zb + F.zf) / 2) < 0.4;
        if (g > -0.12 && g < 0.5 * k && row && !this.blocked(i, b, c.a, b.x < F.x0 ? F.x0 : F.x1, b.z) && !this.between(i, b, id)) return 'y';
        return gap > near && !looksBeside ? 'n' : 'm';
      }
      case 'left': case 'right': {
        const s = c.rel === 'left' ? -1 : 1, cx = (F.x0 + F.x1) / 2;
        // on the right half of the sofa: some would say "on the right"
        if (own || of) return s * (b.x - cx) > 0.05 ? 'm' : 'n';
        const g = s > 0 ? b.x - R - F.x1 : F.x0 - b.x - R;
        const c2 = (it.x0 + it.x1) / 2;
        if (g > -0.1 && g < 0.9 * k && inDepth && !this.between(i, b, id) && (s > 0 ? mid > it.x1 : mid < it.x0) && !this.blocked(i, b, c.a, s > 0 ? F.x1 : F.x0, b.z)) return 'y';
        return s * (b.x - cx) < -0.1 && s * (mid - c2) < -0.01 ? 'n' : 'm';
      }
      case 'in front of': {
        if (own || of) return 'n';
        const d = b.z - F.zf - 0.15, reach = f?.type === 'building' ? 2.3 : f?.mount === 'wall' ? 1.15 : 1.0 * k;
        if (dx < 0.08 && d > 0 && d < reach && overlap > 0 && !this.blocked(i, b, c.a, b.x, F.zf)) return 'y';
        if (b.z < (F.zb + F.zf) / 2 - 0.1 && f?.mount !== 'wall') return 'n';
        return overlap < -0.03 && dx > 0.5 ? 'n' : 'm';
      }
      case 'behind': {
        if (own) return 'n';
        if (of) return 'y';
        const d = F.zb - b.z - 0.15;
        if (dx < 0.02 && d > -0.02 && d < 0.95 * k && overlap > 0 && !this.blocked(i, b, c.a, b.x, F.zb)) return 'y';
        if (b.z > (F.zb + F.zf) / 2 + 0.1) return 'n';
        return overlap < -0.03 && dx > 0.5 ? 'n' : 'm';
      }
      default: return 'm';
    }
  }
  /** Truth of several clauses said together ("next to the lamp, at the back of the room"). */
  all(i: number, cs: Clause[]): Truth {
    const t = cs.map((c) => this.truth(i, c));
    return t.includes('n') ? 'n' : t.includes('m') ? 'm' : 'y';
  }
}
