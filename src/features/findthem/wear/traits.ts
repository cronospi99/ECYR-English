/**
 * Wear Them!: qué lleva puesto la persona. Lo escribe `wearData.ts` (cada prenda cambia lo suyo) y lo lee
 * `real/outfit3d.ts`, que lo convierte en prendas 3D. El cuerpo, la cara y el pelo son los del personaje Rocketbox.
 */
export const CLOTH_COLORS = [
  'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'white', 'black',
] as const;
export const WEAR_COLORS = [...CLOTH_COLORS, 'brown', 'grey', 'navy', 'beige'] as const;

export type ClothColor = (typeof CLOTH_COLORS)[number];
export type WearColor = (typeof WEAR_COLORS)[number];
export type BottomColor = 'blue' | 'black' | 'grey' | 'brown' | 'khaki' | 'navy';

/** Parte del cuerpo o tipo de complemento que ocupa una prenda (sirve para aislar su icono). */
export type WearLayer = 'top' | 'outer' | 'bottoms' | 'shoes' | 'hat' | 'ears' | 'hands' | 'scarf' | 'glasses' | 'umbrella' | 'backpack' | 'jewel' | 'watch' | 'earrings' | 'necklace' | 'tie' | 'bag';

export interface Traits {
  gender: 'female' | 'male';
  glasses: 'none' | 'round' | 'square' | 'sun';
  hat: 'none' | 'cap' | 'beanie' | 'sunhat';
  hatColor: ClothColor | null;
  top: 'tshirt' | 'shirt' | 'hoodie' | 'jacket' | 'dress' | 'sweater';
  topColor: ClothColor;
  /** Con `top: 'tshirt'`: camiseta sin mangas (tank top). */
  sleeveless?: boolean;
  /** `'none'` solo con vestido. */
  bottoms: 'jeans' | 'trousers' | 'shorts' | 'skirt' | 'none';
  bottomsColor: BottomColor | null;
  shoes: 'sneakers' | 'boots' | 'sandals';
  /** Color de las botas (por defecto, marrón). */
  bootsColor?: WearColor;
  /** Botas de invierno (cuello de borreguito y cordones) en vez de botines. */
  winterBoots?: boolean;
  accessories: ('scarf' | 'umbrella')[];
  /** Color de la bufanda. */
  accessoryColor: ClothColor;
  /** Color del paraguas (por defecto, `accessoryColor`). */
  umbrellaColor?: ClothColor;
  /** Prenda exterior sobre la superior: abrigo, impermeable con capucha o chaqueta acolchada. */
  outer?: 'coat' | 'raincoat' | 'puffer';
  outerColor?: WearColor;
  /** Guantes (con dedos) o mitones. */
  handwear?: 'gloves' | 'mittens';
  handwearColor?: WearColor;
  /** Orejeras: su color (ausente = sin orejeras). */
  earmuffs?: WearColor;
  earrings: boolean;
  watch: boolean;
  watchColor?: 'gold' | 'silver';
  necklace?: 'gold' | 'silver';
  bracelet?: 'gold' | 'silver';
  /** Corbata o corbatín: solo sobre camisa y sin prenda exterior. */
  tie?: ClothColor;
  bowTie?: ClothColor;
  /** Bolso en la mano. */
  handbag?: WearColor;
  /** Diadema (balaca) sobre el pelo. */
  headband?: WearColor;
  /** Mochila a la espalda (sin prenda exterior). */
  backpack?: ClothColor;
}

/** Azar reproducible de 32 bits: la misma semilla da siempre la misma partida (devuelve [0,1)). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
