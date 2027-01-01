/* Who is who. Two people of the same group never look like twins: same download, but another
   garment colour, skin tone, height and one different piece (beret, full beard, knitted cap). */
import type { Kind } from '../rules';

export interface Look {
  /** Which optional piece shows: 'a' or 'b' (what it is, beside each group). */
  variant: 'a' | 'b';
  /** Colour of the garment that can be dyed (sRGB). Without it, the original. */
  coat?: string;
  /** Multiplies skin and the clothes under the garment (sRGB). */
  skin?: string;
  /** 1 = as modelled (X 1.74 m, Y 1.80 m, Z 1.82 m). */
  height: number;
}
export interface Group { file: string; fill: number; looks: readonly Look[] }

export const GROUPS: Record<Kind, Group> = {
  // lantern woman. a: hair in a bun · b: felt beret. The cape is dark (the guide): the lantern is the bright thing
  X: { file: 'lantern-x', fill: 0.10, looks: [
    { variant: 'a', coat: '#2c3f49', height: 1 }, { variant: 'b', coat: '#3b4544', skin: '#f2dfd3', height: 0.97 },
    { variant: 'b', coat: '#2a4650', height: 1.02 }, { variant: 'a', coat: '#344236', skin: '#e3cbbb', height: 0.96 } ] },
  // watchman. a: clean cheeks, short goatee · b: full dark beard
  Y: { file: 'watchman-y', fill: 0.15, looks: [
    { variant: 'a', height: 1 }, { variant: 'b', coat: '#d6b356', skin: '#ecd6c8', height: 0.955 },
    { variant: 'b', height: 1.02 }, { variant: 'a', coat: '#dcbc66', skin: '#dcc0ae', height: 0.94 } ] },
  // fuel carrier. a: flat cap · b: knitted cap
  Z: { file: 'fuel-z', fill: 0.06, looks: [
    { variant: 'a', height: 1 }, { variant: 'b', coat: '#84805f', skin: '#e0c4b2', height: 0.965 },
    { variant: 'b', height: 1.01 }, { variant: 'a', coat: '#7d665c', skin: '#cfad98', height: 0.95 } ] },
};
