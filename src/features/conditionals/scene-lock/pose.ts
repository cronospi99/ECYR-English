/* One instant of the reel (modes/sequence/reel.ts) as numbers to draw. Pure: the same instant is always the same picture. */
import type { Moment } from '../modes/sequence/reel';

export interface Pose {
  water: number; air: number;
  /** 0 shut .. 1 open. */
  inner: number; outer: number; vent: number;
  held: number;
  fill: boolean; drain: boolean; charge: boolean; heat: boolean;
  bell: boolean; green: boolean;
  /** It has got to the sea, or to the city. */
  out: boolean; home: boolean;
  net: number; warmth: number;
}
const ease = (k: number) => k * k * (3 - 2 * k);
export function poseOf(m: Moment): Pose {
  const { lock: l, hand } = m, k = hand?.k === 'start' ? ease(hand.progress) : 0, on = (s: string) => (hand?.step === s ? k : 0);
  const to = (now: number, open: string, shut: string) => now + (1 - now) * on(open) - now * on(shut);
  const held = to(l.held, 'hook', 'release'), runs = (s: 'fill' | 'drain' | 'charge' | 'heat') => m.running.includes(s);
  return {
    water: m.water, air: m.air, inner: to(l.inner, 'open-inner', 'close-inner'), outer: to(l.outer, 'open-outer', 'close-outer'), vent: to(l.vent === 1 ? 1 : 0, 'open-vent', 'close-vent'),
    held, fill: runs('fill'), drain: runs('drain'), charge: runs('charge'), heat: runs('heat'),
    bell: m.told.includes('bell'), green: m.told.includes('light') || m.told.includes('needle'), out: l.load === 'sea', home: l.load === 'city', net: Math.max(l.net, on('set-net')), warmth: l.warmth,
  };
}
