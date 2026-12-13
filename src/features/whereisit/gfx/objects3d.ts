/**
 * "Where Is It?" 3D — objetos sueltos (los que el alumno mueve). Todos se modelan con 1 unidad de alto, base en
 * y = 0, centrados en x/z y mirando a +z (hacia la cámara); el motor los escala a su caja 2D.
 */
import { SphereGeometry } from 'three/webgpu';
import type { Builder, Mat } from './mesh';
import { P } from './mesh';
import type { Dims } from './layout';

const fur = (c: number): Mat => ({ c, r: 0.85, p: P.fur });
const pl = (c: number, r = 0.35): Mat => ({ c, r });
const mt = (c: number, r = 0.3): Mat => ({ c, r, m: 0.9 });
const EYE = 0x15161a, WHITE = 0xffffff;

export type ObjType =
  | 'cat' | 'dog' | 'ball' | 'cup' | 'key' | 'hat' | 'book' | 'teddy' | 'plate' | 'apple' | 'bread' | 'milk' | 'egg' | 'cheese'
  | 'pencil' | 'backpack' | 'ruler' | 'scissors' | 'frog' | 'bicycle' | 'car' | 'umbrella' | 'kite' | 'duck'
  | 'basket' | 'banana' | 'kettle' | 'spoon' | 'glasses' | 'phone' | 'suitcase' | 'letter' | 'coffee' | 'gift'
  | 'toothbrush' | 'soap' | 'sponge' | 'shampoo' | 'toiletroll' | 'slippers' | 'socks' | 'shoes' | 'watch' | 'bone' | 'hen' | 'rabbit'
  | 'bucket' | 'laptop';

export function objType(o: { id: string; word: string }): ObjType {
  const w = `${o.id} ${o.word}`.toLowerCase();
  const T: [RegExp, ObjType][] = [
    [/toothbrush/, 'toothbrush'], [/\bsoap/, 'soap'], [/sponge/, 'sponge'], [/shampoo/, 'shampoo'], [/toilet ?roll|toilet ?paper|toiletroll/, 'toiletroll'],
    [/slipper/, 'slippers'], [/\bsocks?\b/, 'socks'], [/\bshoes?\b|sneaker|trainer|boots?\b/, 'shoes'], [/watch/, 'watch'], [/\bbone/, 'bone'],
    [/\bhen\b|chicken/, 'hen'], [/rabbit|bunny/, 'rabbit'], [/bucket|\bpail/, 'bucket'], [/laptop|computer/, 'laptop'],
    [/basket/, 'basket'], [/banana/, 'banana'], [/kettle|teapot/, 'kettle'], [/spoon|\bfork\b/, 'spoon'], [/glasses|spectacles/, 'glasses'],
    [/phone|mobile/, 'phone'], [/suitcase|luggage/, 'suitcase'], [/letter|envelope/, 'letter'], [/coffee/, 'coffee'],
    [/\bcat\b|kitten/, 'cat'], [/\bdog\b|puppy/, 'dog'], [/ball/, 'ball'], [/\bcup\b|mug/, 'cup'], [/\bkey/, 'key'], [/\bhat\b|\bcap\b/, 'hat'],
    [/teddy/, 'teddy'], [/\bbook/, 'book'], [/plate|dish/, 'plate'], [/apple/, 'apple'], [/bread|loaf|baguette/, 'bread'], [/milk/, 'milk'],
    [/\begg/, 'egg'], [/cheese/, 'cheese'], [/pencil|\bpen\b|crayon/, 'pencil'], [/backpack|school ?bag|\bbag\b/, 'backpack'], [/ruler/, 'ruler'],
    [/scissor/, 'scissors'], [/frog/, 'frog'], [/bike|bicycle/, 'bicycle'], [/\bcar\b|taxi|bus/, 'car'], [/umbrella/, 'umbrella'], [/kite/, 'kite'],
    [/duck|bird/, 'duck'],
  ];
  for (const [re, t] of T) if (re.test(w)) return t;
  return 'gift';
}

export const DIMS: Record<ObjType, Dims> = {
  cat: { w: 0.62, d: 0.62 }, dog: { w: 0.66, d: 0.7 }, ball: { w: 1, d: 1 }, cup: { w: 1.15, d: 0.85 }, key: { w: 0.5, d: 0.12 },
  hat: { w: 1.45, d: 1.45 }, book: { w: 0.78, d: 0.28 }, teddy: { w: 0.78, d: 0.6 }, plate: { w: 0.92, d: 0.35 }, apple: { w: 0.95, d: 0.95 },
  bread: { w: 0.7, d: 0.55 }, milk: { w: 0.5, d: 0.5 }, egg: { w: 0.5, d: 0.5 }, cheese: { w: 0.85, d: 0.5 }, pencil: { w: 0.16, d: 0.16 },
  backpack: { w: 0.72, d: 0.45 }, ruler: { w: 0.22, d: 0.06 }, scissors: { w: 0.45, d: 0.08 }, frog: { w: 0.9, d: 0.8 }, bicycle: { w: 1.7, d: 0.3 },
  car: { w: 2.1, d: 0.95 }, umbrella: { w: 1.15, d: 1.15 }, kite: { w: 0.75, d: 0.12 }, duck: { w: 0.95, d: 0.6 },
  basket: { w: 1.25, d: 0.85 }, banana: { w: 1.6, d: 0.5 }, kettle: { w: 1.15, d: 0.8 }, spoon: { w: 0.22, d: 0.08 }, glasses: { w: 2.6, d: 0.9 },
  phone: { w: 0.52, d: 0.1 }, suitcase: { w: 0.85, d: 0.38 }, letter: { w: 1.45, d: 0.06 }, coffee: { w: 0.62, d: 0.62 }, gift: { w: 0.9, d: 0.9 },
  toothbrush: { w: 0.5, d: 0.5 }, soap: { w: 1.6, d: 1.1 }, sponge: { w: 1.5, d: 1 }, shampoo: { w: 0.56, d: 0.4 }, toiletroll: { w: 1.05, d: 1.05 },
  slippers: { w: 1.7, d: 1.9 }, socks: { w: 1.1, d: 0.7 }, shoes: { w: 1.6, d: 1.9 }, watch: { w: 0.9, d: 0.4 }, bone: { w: 2.3, d: 0.8 },
  hen: { w: 0.85, d: 0.7 }, rabbit: { w: 0.62, d: 0.7 }, bucket: { w: 1.05, d: 1.05 }, laptop: { w: 1.5, d: 1.1 },
};

function eyes(b: Builder, y: number, z: number, sep: number, r: number) {
  for (const s of [-1, 1]) {
    b.sphere(r, { x: s * sep, y, z }, pl(EYE, 0.15), 12, 8);
    b.sphere(r * 0.3, { x: s * sep + r * 0.3, y: y + r * 0.35, z: z + r * 0.75 }, { c: WHITE, b: 'glow' }, 6, 4);
  }
}

function cat(b: Builder) {
  const c = 0xf0a04b, m = fur(c), w = fur(0xfff3e0);
  b.sphere(0.24, { y: 0.27, z: -0.02, sy: 1.15, sz: 1.05 }, m);
  b.sphere(0.15, { y: 0.24, z: 0.12, sx: 0.9, sy: 1.1, sz: 0.6 }, w);
  for (const s of [-1, 1]) {
    b.sphere(0.07, { x: s * 0.1, y: 0.05, z: 0.15, sz: 1.4, sy: 0.7 }, w, 10, 8);
    b.sphere(0.1, { x: s * 0.16, y: 0.12, z: -0.05, sz: 1.5, sy: 0.9 }, m, 10, 8);
  }
  b.sphere(0.2, { y: 0.66, z: 0.04, sx: 1.12, sy: 0.95 }, m);
  for (const s of [-1, 1]) {
    b.cyl(0.0, 0.075, 0.15, { x: s * 0.13, y: 0.85, z: 0.02, rz: -s * 0.3 }, m, 8);
    b.cyl(0.0, 0.045, 0.1, { x: s * 0.13, y: 0.84, z: 0.045, rz: -s * 0.3 }, pl(0xf7a8b8, 0.6), 8);
  }
  b.sphere(0.085, { y: 0.6, z: 0.18, sx: 1.25, sy: 0.75 }, w, 12, 8);
  b.sphere(0.022, { y: 0.63, z: 0.255 }, pl(0xe56b8a, 0.4), 8, 6);
  eyes(b, 0.7, 0.19, 0.075, 0.03);
  for (const s of [-1, 1]) for (const k of [0, 1]) b.rod([s * 0.06, 0.6 + k * 0.02, 0.22], [s * 0.2, 0.62 + k * 0.05, 0.22], 0.003, pl(0xffffff, 0.5), 3);
  for (let i = 0; i < 3; i++) b.box(0.04, 0.012, 0.01, { x: (i - 1) * 0.05, y: 0.82, z: 0.17, rx: -0.4 }, fur(0xc97a2c));
  b.torus(0.17, 0.035, { x: 0.12, y: 0.06, z: -0.12, rx: Math.PI / 2, rz: 0.4 }, m, Math.PI * 1.25, 8, 16);
}

function dog(b: Builder) {
  const m = fur(0xc58b54), w = fur(0xf4e3cc), dark = fur(0x6b4225);
  b.sphere(0.23, { y: 0.28, z: -0.06, sy: 1.15, sz: 1.2 }, m);
  b.sphere(0.13, { y: 0.27, z: 0.1, sx: 0.9, sy: 1.2, sz: 0.6 }, w);
  for (const s of [-1, 1]) {
    b.cylB(0.05, 0.045, 0.3, { x: s * 0.09, z: 0.1 }, m, 10);
    b.sphere(0.06, { x: s * 0.09, y: 0.03, z: 0.14, sz: 1.4, sy: 0.6 }, w, 10, 8);
    b.sphere(0.11, { x: s * 0.16, y: 0.11, z: -0.12, sz: 1.5, sy: 0.9 }, m, 10, 8);
  }
  b.sphere(0.19, { y: 0.66, z: 0.05 }, m);
  b.sphere(0.1, { y: 0.6, z: 0.2, sx: 1.0, sy: 0.75, sz: 1.2 }, w, 12, 8);
  b.sphere(0.035, { y: 0.65, z: 0.31 }, pl(EYE, 0.2), 8, 6);
  b.sphere(0.035, { y: 0.53, z: 0.27, sx: 1.2, sy: 0.5, sz: 0.6 }, pl(0xe56b6b, 0.4), 8, 6);
  eyes(b, 0.71, 0.2, 0.075, 0.03);
  for (const s of [-1, 1]) b.sphere(0.1, { x: s * 0.18, y: 0.62, z: 0.0, sx: 0.45, sy: 1.3, rz: s * 0.35 }, dark, 10, 8);
  b.torus(0.13, 0.025, { y: 0.48, z: 0.04, rx: Math.PI / 2 + 0.3 }, pl(0xd63a3a, 0.4), Math.PI * 2, 6, 18);
  b.sphere(0.03, { y: 0.4, z: 0.15 }, mt(0xf2c14e), 8, 6);
  b.rod([0, 0.18, -0.32], [0.05, 0.36, -0.42], 0.035, m, 6);
}

function ball(b: Builder) {
  const cols = [0xff4d4d, 0xffffff, 0x2f7df0, 0xffd23f, 0x2fd27a, 0xffffff];
  for (let i = 0; i < 6; i++) b.add(new SphereGeometry(0.5, 6, 16, (i / 6) * Math.PI * 2, Math.PI / 3), pl(cols[i] as number, 0.3), { y: 0.5, rz: 0.25, rx: 0.2 });
  b.sphere(0.09, { y: 0.5, rz: 0.25, rx: 0.2, sy: 1, z: 0 }, pl(0xffffff, 0.3), 10, 6);
}

function cup(b: Builder) {
  const m = pl(0x2f7df0, 0.25);
  b.lathe([[0.001, 0], [0.33, 0], [0.36, 0.05], [0.37, 0.85], [0.34, 0.85], [0.33, 0.12], [0.001, 0.12]], {}, m, 28);
  b.cyl(0.33, 0.33, 0.01, { y: 0.72 }, pl(0x6b3e1f, 0.15), 24);
  b.torus(0.2, 0.055, { x: 0.38, y: 0.44, rz: -Math.PI / 2 }, m, Math.PI, 8, 16);
  b.cyl(0.371, 0.371, 0.12, { y: 0.45 }, pl(0xffffff, 0.3), 28, true);
  for (let i = 0; i < 3; i++) b.rod([-0.08 + i * 0.08, 0.9, 0], [-0.06 + i * 0.08 + (i - 1) * 0.04, 1.0, 0], 0.012, { c: 0xffffff, b: 'glass' }, 4);
}

function key(b: Builder) {
  const g = mt(0xe2b33c, 0.28);
  b.torus(0.17, 0.055, { y: 0.78 }, g, Math.PI * 2, 10, 24);
  b.cylB(0.045, 0.045, 0.62, { y: 0.03 }, g, 10);
  b.box(0.14, 0.06, 0.05, { x: 0.07, y: 0.12 }, g);
  b.box(0.1, 0.05, 0.05, { x: 0.05, y: 0.24 }, g);
  b.cyl(0.06, 0.06, 0.04, { y: 0.6 }, g, 10);
  b.cylB(0.06, 0.04, 0.03, {}, g, 10);
}

function hat(b: Builder) {
  const m = { c: 0xe9c46a, r: 0.9, p: P.fabric };
  b.cyl(0.7, 0.72, 0.05, { y: 0.06 }, m, 32);
  b.lathe([[0.42, 0.06], [0.4, 0.5], [0.33, 0.7], [0.001, 0.74]], {}, m, 28);
  b.cyl(0.425, 0.425, 0.14, { y: 0.17 }, pl(0xd63a3a, 0.6), 28, true);
  b.sphere(0.09, { x: 0.38, y: 0.24, z: 0.16 }, pl(0xff8fb1, 0.6), 10, 8);
}

function book(b: Builder) {
  const cv = { c: 0x2f6fd0, r: 0.6 };
  b.box(0.05, 1, 0.28, { x: -0.36, y: 0.5 }, cv, 0.02);
  b.box(0.7, 0.96, 0.24, { y: 0.5, z: 0 }, pl(0xfaf6ea, 0.9));
  b.box(0.74, 1, 0.025, { y: 0.5, z: 0.13 }, cv, 0.01);
  b.box(0.74, 1, 0.025, { y: 0.5, z: -0.13 }, cv, 0.01);
  b.box(0.4, 0.12, 0.01, { y: 0.72, z: 0.145 }, pl(0xffd23f, 0.5));
  b.box(0.3, 0.05, 0.01, { y: 0.58, z: 0.145 }, pl(0xffffff, 0.5));
  b.sphere(0.1, { x: 0.05, y: 0.35, z: 0.145, sz: 0.1 }, pl(0xffd23f, 0.5), 12, 8);
}

function teddy(b: Builder) {
  const m = fur(0xa86b3c), l = fur(0xe3b98a);
  b.sphere(0.24, { y: 0.3, sy: 1.1 }, m);
  b.sphere(0.15, { y: 0.28, z: 0.12, sx: 0.9, sy: 1.0, sz: 0.5 }, l);
  for (const s of [-1, 1]) {
    b.sphere(0.1, { x: s * 0.15, y: 0.08, z: 0.12, sz: 1.5, sy: 0.75 }, m, 10, 8);
    b.sphere(0.05, { x: s * 0.15, y: 0.08, z: 0.25, sz: 0.4 }, l, 8, 6);
    b.sphere(0.08, { x: s * 0.26, y: 0.36, z: 0.04, sy: 1.5, rz: s * 0.5 }, m, 10, 8);
    b.sphere(0.075, { x: s * 0.16, y: 0.88, z: 0.0 }, m, 10, 8);
    b.sphere(0.045, { x: s * 0.16, y: 0.88, z: 0.04, sz: 0.4 }, l, 8, 6);
  }
  b.sphere(0.2, { y: 0.7 }, m);
  b.sphere(0.09, { y: 0.64, z: 0.16, sx: 1.1, sy: 0.8 }, l, 12, 8);
  b.sphere(0.035, { y: 0.67, z: 0.24, sx: 1.3 }, pl(EYE, 0.2), 8, 6);
  eyes(b, 0.76, 0.17, 0.075, 0.028);
  b.sphere(0.06, { x: -0.07, y: 0.5, z: 0.16, sx: 1.4, sy: 0.8, sz: 0.5 }, pl(0xd63a3a, 0.5), 8, 6);
  b.sphere(0.06, { x: 0.07, y: 0.5, z: 0.16, sx: 1.4, sy: 0.8, sz: 0.5 }, pl(0xd63a3a, 0.5), 8, 6);
}

function plate(b: Builder) {
  const m = pl(0xfdfbf6, 0.2);
  b.with({ y: 0.52, rx: Math.PI / 2 - 0.25 }, () => {
    b.lathe([[0.001, 0.0], [0.3, 0.0], [0.46, 0.05], [0.46, 0.07], [0.3, 0.03], [0.001, 0.03]], { ry: 0 }, m, 32);
    b.torus(0.4, 0.012, { y: 0.06, rx: Math.PI / 2 }, pl(0x2f7df0, 0.3), Math.PI * 2, 6, 32);
    b.sphere(0.13, { y: 0.06, sy: 0.5, x: -0.08 }, pl(0xff6b4a, 0.5), 12, 8);
    b.sphere(0.1, { y: 0.06, sy: 0.5, x: 0.12, z: 0.06 }, pl(0x4cb056, 0.6), 12, 8);
  });
  b.rod([-0.15, 0, 0.05], [-0.12, 0.2, -0.1], 0.015, mt(0x8a8f96), 5);
  b.rod([0.15, 0, 0.05], [0.12, 0.2, -0.1], 0.015, mt(0x8a8f96), 5);
  b.box(0.4, 0.02, 0.2, { y: 0.01, z: 0.02 }, mt(0x8a8f96));
}

function apple(b: Builder) {
  b.lathe([[0.001, 0.02], [0.22, 0.0], [0.42, 0.18], [0.47, 0.42], [0.4, 0.7], [0.2, 0.8], [0.06, 0.74], [0.001, 0.7]], {}, { c: 0xd8322f, r: 0.25 }, 28);
  b.rod([0, 0.7, 0], [0.04, 0.95, 0], 0.025, { c: 0x6b4225, r: 0.8 }, 6);
  b.sphere(0.13, { x: 0.13, y: 0.88, sx: 1.2, sy: 0.15, sz: 0.55, rz: 0.4 }, { c: 0x4cb056, r: 0.6 }, 10, 6);
  b.sphere(0.08, { x: -0.18, y: 0.55, z: 0.3, sy: 1.4, sz: 0.4 }, { c: 0xffffff, r: 0.1, b: 'glass' }, 8, 6);
}

function bread(b: Builder) {
  const bag = { c: 0xd9b27c, r: 0.95, p: P.fabric };
  b.lathe([[0.001, 0], [0.3, 0], [0.32, 0.55], [0.3, 0.55], [0.28, 0.02], [0.001, 0.02]], { sz: 0.75 }, bag, 6);
  const crust = { c: 0xc98a3d, r: 0.7, p: P.fur };
  b.sphere(0.1, { x: -0.08, y: 0.62, z: 0.02, sy: 4.0, rz: 0.2 }, crust, 12, 10);
  b.sphere(0.09, { x: 0.1, y: 0.6, z: -0.03, sy: 3.6, rz: -0.25 }, crust, 12, 10);
  for (let i = 0; i < 3; i++) b.box(0.06, 0.012, 0.03, { x: -0.13 + i * 0.012, y: 0.75 + i * 0.09, z: 0.11, rz: 0.6 }, pl(0xf3d59c, 0.8));
  b.box(0.2, 0.12, 0.005, { y: 0.3, z: 0.24 }, pl(0xd63a3a, 0.6));
}

function milk(b: Builder) {
  const wm = pl(0xf9fafb, 0.5);
  b.boxB(0.46, 0.7, 0.46, {}, wm, 0.02);
  b.boxB(0.46, 0.22, 0.465, { y: 0.22 }, pl(0x2f7df0, 0.5));
  b.extrude([[-0.23, 0], [0.23, 0], [0, 0.2]], 0.46, { y: 0.7 }, wm);
  b.boxB(0.04, 0.08, 0.46, { y: 0.85 }, wm);
  b.cylB(0.06, 0.06, 0.06, { x: 0.1, y: 0.78, z: 0.12, rx: 0.45 }, pl(0x2f7df0, 0.4), 12);
  b.sphere(0.07, { x: -0.08, y: 0.52, z: 0.23, sz: 0.1 }, pl(EYE, 0.6), 10, 6);
  b.sphere(0.05, { x: 0.1, y: 0.45, z: 0.23, sz: 0.1 }, pl(EYE, 0.6), 10, 6);
}

function egg(b: Builder) {
  b.lathe([[0.001, 0], [0.2, 0], [0.12, 0.08], [0.14, 0.2], [0.24, 0.33], [0.25, 0.36], [0.001, 0.36]], {}, pl(0x2f9e8f, 0.3), 24);
  b.lathe([[0.001, 0.3], [0.17, 0.33], [0.23, 0.5], [0.22, 0.7], [0.14, 0.92], [0.001, 1.0]], {}, { c: 0xf5e6cc, r: 0.55 }, 24);
}

function cheese(b: Builder) {
  const m = { c: 0xf6c443, r: 0.5 };
  b.extrude([[-0.42, 0], [0.42, 0], [-0.42, 0.95]], 0.45, {}, m, 0.02);
  for (const [x, y, r] of [[-0.25, 0.3, 0.08], [0.05, 0.15, 0.06], [-0.3, 0.65, 0.05], [-0.12, 0.45, 0.04]]) {
    b.sphere(r as number, { x: x as number, y: y as number, z: 0.235, sz: 0.25 }, { c: 0xd49a1e, r: 0.6 }, 10, 6);
  }
}

function pencil(b: Builder) {
  b.cylB(0.07, 0.07, 0.1, {}, pl(0xff8fa3, 0.7), 12);
  b.cylB(0.075, 0.075, 0.08, { y: 0.1 }, mt(0xc0c4c9), 12);
  b.cylB(0.075, 0.075, 0.6, { y: 0.18 }, pl(0xf4c22f, 0.4), 6);
  b.cylB(0.0, 0.075, 0.17, { y: 0.78, ry: Math.PI }, { c: 0xe7c595, r: 0.8, p: P.wood }, 6);
  b.cylB(0.0, 0.025, 0.06, { y: 0.94 }, pl(0x333333, 0.5), 6);
}

function backpack(b: Builder) {
  const m = { c: 0xd63a3a, r: 0.85, p: P.fabric }, d = { c: 0xb52c2c, r: 0.85, p: P.fabric };
  b.boxB(0.66, 0.85, 0.38, {}, m, 0.14);
  b.boxB(0.5, 0.38, 0.12, { y: 0.08, z: 0.22 }, d, 0.06);
  b.torus(0.12, 0.025, { y: 0.88, rx: 0 }, pl(0x2b2b2b, 0.6), Math.PI, 6, 12);
  b.box(0.42, 0.012, 0.02, { y: 0.47, z: 0.285 }, mt(0xd9d9d9));
  b.box(0.6, 0.012, 0.02, { y: 0.72, z: 0.19, rx: -0.2 }, mt(0xd9d9d9));
  b.box(0.08, 0.05, 0.03, { x: 0.15, y: 0.47, z: 0.29 }, mt(0xf2c14e));
  for (const s of [-1, 1]) b.box(0.07, 0.6, 0.04, { x: s * 0.2, y: 0.45, z: -0.21 }, pl(0x2b2b2b, 0.7), 0.02);
  b.sphere(0.06, { x: 0.18, y: 0.65, z: 0.2, sz: 0.3 }, pl(0xffd23f, 0.5), 10, 6);
}

function ruler(b: Builder) {
  b.boxB(0.2, 1, 0.04, {}, { c: 0xf4d35e, r: 0.35 }, 0.01);
  for (let i = 1; i < 20; i++) b.box(i % 5 ? 0.05 : 0.09, 0.008, 0.005, { x: -0.1 + (i % 5 ? 0.025 : 0.045), y: i * 0.05, z: 0.022 }, pl(0x222222, 0.6));
}

function scissors(b: Builder) {
  const blade = mt(0xd5dbe0, 0.2), hand = pl(0xff6b4a, 0.4);
  b.torus(0.1, 0.035, { x: -0.11, y: 0.13 }, hand, Math.PI * 2, 8, 18);
  b.torus(0.1, 0.035, { x: 0.11, y: 0.13 }, hand, Math.PI * 2, 8, 18);
  b.extrude([[-0.03, 0], [0.03, 0], [0.0, 0.7]], 0.02, { x: -0.04, y: 0.25, z: 0.012, rz: -0.12 }, blade);
  b.extrude([[-0.03, 0], [0.03, 0], [0.0, 0.7]], 0.02, { x: 0.04, y: 0.25, z: -0.012, rz: 0.12 }, blade);
  b.cyl(0.03, 0.03, 0.06, { y: 0.32, rx: Math.PI / 2 }, mt(0x777777), 10);
}

function frog(b: Builder) {
  const g = { c: 0x4cb84a, r: 0.35 }, belly = { c: 0xc9ef8a, r: 0.45 };
  b.sphere(0.36, { y: 0.32, sy: 0.75, sz: 0.95 }, g);
  b.sphere(0.24, { y: 0.28, z: 0.16, sx: 1.1, sy: 0.7, sz: 0.6 }, belly);
  for (const s of [-1, 1]) {
    b.sphere(0.16, { x: s * 0.28, y: 0.14, z: -0.05, sz: 1.6, sy: 0.8 }, g, 12, 8);
    b.sphere(0.07, { x: s * 0.33, y: 0.03, z: 0.22, sx: 1.6, sy: 0.4, sz: 1.2 }, g, 10, 6);
    b.sphere(0.06, { x: s * 0.16, y: 0.06, z: 0.3, sx: 1.4, sy: 0.4 }, g, 10, 6);
    b.sphere(0.13, { x: s * 0.16, y: 0.62, z: 0.1 }, g, 12, 8);
    b.sphere(0.09, { x: s * 0.16, y: 0.65, z: 0.17 }, pl(0xffffff, 0.2), 12, 8);
    b.sphere(0.05, { x: s * 0.16, y: 0.66, z: 0.25 }, pl(EYE, 0.1), 8, 6);
    b.sphere(0.03, { x: s * 0.2, y: 0.42, z: 0.32 }, pl(0xff8fa3, 0.6), 6, 4);
  }
  b.torus(0.17, 0.012, { y: 0.42, z: 0.3, rz: Math.PI, rx: 0.2 }, pl(0x2b5d2a, 0.5), Math.PI, 4, 14);
  b.cyl(0.11, 0.0, 0.1, { y: 0.88, z: 0.06 }, mt(0xf2c14e, 0.3), 5);
}

function bicycle(b: Builder) {
  const fr = pl(0x2f7df0, 0.3), tire = pl(0x1d1f23, 0.8), steel = mt(0xc8ccd0, 0.25);
  const R = 0.34;
  for (const x of [-0.5, 0.5]) {
    b.torus(R, 0.045, { x, y: R + 0.02 }, tire, Math.PI * 2, 8, 28);
    b.torus(R - 0.04, 0.012, { x, y: R + 0.02 }, steel, Math.PI * 2, 4, 28);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI; b.rod([x + Math.cos(a) * (R - 0.04), R + 0.02 + Math.sin(a) * (R - 0.04), 0], [x - Math.cos(a) * (R - 0.04), R + 0.02 - Math.sin(a) * (R - 0.04), 0], 0.005, steel, 3); }
    b.cyl(0.04, 0.04, 0.12, { x, y: R + 0.02, rx: Math.PI / 2 }, steel, 8);
  }
  const bb: [number, number, number] = [-0.05, R + 0.02, 0], seat: [number, number, number] = [-0.15, 0.78, 0], head: [number, number, number] = [0.38, 0.8, 0];
  b.rod([-0.5, R + 0.02, 0], bb, 0.025, fr); b.rod([-0.5, R + 0.02, 0], seat, 0.025, fr); b.rod(bb, seat, 0.03, fr);
  b.rod(seat, head, 0.03, fr); b.rod(bb, head, 0.03, fr); b.rod(head, [0.5, R + 0.02, 0], 0.025, fr);
  b.rod(head, [0.36, 0.94, 0], 0.02, steel);
  b.cyl(0.02, 0.02, 0.4, { x: 0.36, y: 0.95, rx: Math.PI / 2 }, steel, 8);
  for (const z of [-0.2, 0.2]) b.cyl(0.03, 0.03, 0.09, { x: 0.36, y: 0.95, z, rx: Math.PI / 2 }, pl(0x2b2b2b, 0.8), 8);
  b.box(0.2, 0.05, 0.1, { x: -0.16, y: 0.82 }, pl(0x2b2b2b, 0.7), 0.02);
  b.cyl(0.07, 0.07, 0.03, { x: -0.05, y: R + 0.02, rx: Math.PI / 2 }, steel, 12);
  b.box(0.1, 0.02, 0.05, { x: -0.05, y: R - 0.05, z: 0.08 }, pl(0x2b2b2b));
  b.box(0.08, 0.06, 0.05, { x: 0.42, y: 0.72 }, { c: 0xfff6c4, b: 'glow' });
}

function car(b: Builder) {
  const body = { c: 0xe63946, r: 0.25, m: 0.4 }, tire = pl(0x1d1f23, 0.8);
  b.box(2.0, 0.42, 0.86, { y: 0.4 }, body, 0.14);
  b.box(1.15, 0.38, 0.8, { x: -0.1, y: 0.75 }, body, 0.14);
  b.box(1.0, 0.3, 0.82, { x: -0.1, y: 0.76 }, { c: 0x9fd0f0, r: 0.05, m: 0.2 }, 0.1);
  b.box(0.05, 0.32, 0.84, { x: -0.1, y: 0.76 }, body);
  for (const x of [-0.65, 0.65]) for (const z of [-0.4, 0.4]) {
    b.cyl(0.2, 0.2, 0.14, { x, y: 0.2, z, rx: Math.PI / 2 }, tire, 18);
    b.cyl(0.1, 0.1, 0.15, { x, y: 0.2, z, rx: Math.PI / 2 }, mt(0xcfd4d8), 12);
  }
  for (const z of [-0.28, 0.28]) {
    b.box(0.04, 0.09, 0.16, { x: 1.0, y: 0.45, z }, { c: 0xfff6c4, b: 'glow' });
    b.box(0.04, 0.08, 0.14, { x: -1.0, y: 0.45, z }, { c: 0xff3b3b, b: 'glow' });
  }
  b.box(0.06, 0.08, 0.7, { x: 1.0, y: 0.28 }, mt(0xcfd4d8));
  b.box(0.06, 0.08, 0.7, { x: -1.0, y: 0.28 }, mt(0xcfd4d8));
  b.box(0.1, 0.02, 0.02, { x: 0.15, y: 0.5, z: 0.44 }, mt(0xcfd4d8));
}

function umbrella(b: Builder) {
  const cols = [0xff4d6d, 0xffd23f];
  for (let i = 0; i < 8; i++) b.add(new SphereGeometry(0.55, 4, 8, (i / 8) * Math.PI * 2, Math.PI / 4, 0, Math.PI / 2), { c: cols[i % 2] as number, r: 0.7, p: P.fabric }, { y: 0.55, sy: 0.65 });
  b.cylB(0.022, 0.022, 0.95, { y: 0.05 }, mt(0x4a4f55), 8);
  b.torus(0.08, 0.025, { x: 0.08, y: 0.08 }, pl(0x6b4225, 0.6), Math.PI, 6, 12);
  b.sphere(0.03, { y: 0.92 }, mt(0x4a4f55), 6, 4);
}

function kite(b: Builder) {
  const cols = [0xff4d6d, 0x2f7df0, 0xffd23f, 0x2fd27a];
  const tri: [number, number][][] = [[[0, 1], [-0.36, 0.62], [0, 0.62]], [[0, 1], [0.36, 0.62], [0, 0.62]], [[-0.36, 0.62], [0, 0.1], [0, 0.62]], [[0.36, 0.62], [0, 0.1], [0, 0.62]]];
  tri.forEach((t, i) => b.extrude(t, 0.015, {}, { c: cols[i] as number, r: 0.6, p: P.fabric }));
  b.rod([0, 1, 0.012], [0, 0.1, 0.012], 0.01, pl(0x6b4225, 0.7), 4);
  b.rod([-0.36, 0.62, 0.012], [0.36, 0.62, 0.012], 0.01, pl(0x6b4225, 0.7), 4);
  for (let i = 0; i < 4; i++) {
    b.rod([Math.sin(i) * 0.04, 0.1 - i * 0.03, 0], [Math.sin(i + 1) * 0.04, 0.07 - i * 0.03, 0], 0.005, pl(0x333333), 3);
    b.sphere(0.03, { x: Math.sin(i + 1) * 0.04, y: 0.07 - i * 0.03, sx: 1.8, sz: 0.4 }, pl(cols[i] as number, 0.6), 6, 4);
  }
}

function duck(b: Builder) {
  const y = { c: 0xffd23f, r: 0.3 };
  b.sphere(0.36, { y: 0.3, sx: 1.25, sy: 0.75, sz: 0.85 }, y);
  b.sphere(0.12, { x: -0.4, y: 0.42, sx: 1.2, sy: 0.6, rz: 0.6 }, y, 10, 8);
  b.sphere(0.22, { x: 0.22, y: 0.7 }, y);
  b.sphere(0.1, { x: 0.43, y: 0.66, sx: 1.2, sy: 0.4, sz: 0.9 }, pl(0xff8a3d, 0.4), 12, 8);
  for (const s of [-1, 1]) {
    b.sphere(0.035, { x: 0.32, y: 0.77, z: s * 0.15 }, pl(EYE, 0.1), 8, 6);
    b.sphere(0.12, { x: -0.05, y: 0.36, z: s * 0.27, sx: 1.4, sy: 0.6, sz: 0.4 }, { c: 0xf4c12a, r: 0.35 }, 10, 8);
  }
}

function basket(b: Builder) {
  const wick = { c: 0xb5814a, r: 0.85, p: P.fabric }, dark = pl(0x7a5230, 0.8);
  b.boxB(0.98, 0.5, 0.64, {}, wick, 0.04);
  for (let i = 0; i < 4; i++) b.boxB(1.0, 0.025, 0.66, { y: 0.08 + i * 0.12 }, dark);
  b.boxB(1.02, 0.05, 0.68, { y: 0.48 }, dark, 0.015);
  b.boxB(0.94, 0.12, 0.6, { y: 0.44 }, { c: 0xe8434f, r: 0.8, p: P.checker });
  b.torus(0.38, 0.03, { y: 0.52 }, dark, Math.PI, 6, 18);
  b.sphere(0.1, { x: 0.22, y: 0.55, z: 0.1 }, pl(0xd9343b, 0.3), 10, 8);
}

function banana(b: Builder) {
  const y = { c: 0xf7d33c, r: 0.45 };
  b.with({ y: 0.12 }, () => {
    for (const [z, rot] of [[-0.1, 0.12], [0, 0], [0.1, -0.12]] as const)
      b.torus(0.6, 0.11, { y: 0.62, z, rz: Math.PI * 1.22 + rot, sz: 0.85 }, y, Math.PI * 0.55, 10, 18);
  });
  b.cyl(0.04, 0.035, 0.14, { x: 0.02, y: 0.88, rz: -0.25 }, pl(0x7a5a2a, 0.8), 6);
  for (const s of [-1, 1]) b.sphere(0.03, { x: s * 0.62, y: 0.27, z: 0 }, pl(0x4a3a20, 0.8), 6, 4);
}

function kettle(b: Builder) {
  const m = mt(0xd8dde3, 0.22), blk = pl(0x23262b, 0.5);
  b.lathe([[0.001, 0], [0.3, 0], [0.37, 0.12], [0.38, 0.42], [0.3, 0.62], [0.12, 0.7], [0.001, 0.7]], {}, m, 28);
  b.cylB(0.3, 0.3, 0.03, {}, blk, 24);
  b.cylB(0.06, 0.08, 0.06, { y: 0.69 }, blk, 12);
  b.rod([0.3, 0.22, 0], [0.55, 0.52, 0], 0.045, m, 10);
  b.cyl(0.055, 0.045, 0.06, { x: 0.57, y: 0.55, rz: -0.6 }, m, 10);
  b.torus(0.28, 0.04, { y: 0.66, rx: Math.PI / 2, sz: 1, ry: Math.PI / 2, sx: 0.85 }, blk, Math.PI, 8, 16);
}

function spoon(b: Builder) {
  const m = mt(0xd9dee4, 0.18);
  b.sphere(0.1, { y: 0.84, sx: 0.85, sy: 1.5, sz: 0.25 }, m, 14, 10);
  b.box(0.045, 0.66, 0.02, { y: 0.36 }, m);
  b.sphere(0.04, { y: 0.03, sx: 1.2, sy: 0.9, sz: 0.4 }, m, 8, 6);
}

function glasses(b: Builder) {
  const f = pl(0x1f2328, 0.35), lens = { c: 0xbfe3ff, b: 'glass' as const };
  for (const s of [-1, 1]) {
    b.torus(0.21, 0.035, { x: s * 0.26, y: 0.32, sy: 0.8 }, f, Math.PI * 2, 8, 24);
    b.cyl(0.2, 0.2, 0.01, { x: s * 0.26, y: 0.32, rx: Math.PI / 2, sz: 0.8 }, lens, 24);
    b.rod([s * 0.47, 0.36, 0], [s * 0.5, 0.36, -0.42], 0.022, f, 6);
  }
  b.torus(0.07, 0.025, { y: 0.36 }, f, Math.PI, 6, 10);
}

function phone(b: Builder) {
  b.boxB(0.48, 0.96, 0.07, {}, pl(0x23262b, 0.3), 0.04);
  b.box(0.42, 0.84, 0.005, { y: 0.49, z: 0.037 }, { c: 0x5aa9ff, b: 'glow' });
  b.box(0.1, 0.018, 0.005, { y: 0.93, z: 0.037 }, pl(0x111111, 0.3));
  for (let i = 0; i < 3; i++) b.box(0.08, 0.08, 0.004, { x: -0.12 + i * 0.12, y: 0.74, z: 0.04 }, pl([0xffd23f, 0x2fd27a, 0xff4d6d][i] as number, 0.4));
}

function suitcase(b: Builder) {
  const m = { c: 0x3d7ad6, r: 0.45 }, blk = pl(0x23262b, 0.5);
  b.boxB(0.8, 0.82, 0.34, { y: 0.06 }, m, 0.05);
  for (const x of [-0.2, 0.2]) b.boxB(0.04, 0.82, 0.35, { x, y: 0.06 }, pl(0x2a5ea8, 0.5));
  b.box(0.06, 0.14, 0.04, { x: -0.18, y: 0.95 }, blk);
  b.box(0.06, 0.14, 0.04, { x: 0.18, y: 0.95 }, blk);
  b.box(0.42, 0.04, 0.04, { y: 1.0 }, blk);
  for (const x of [-0.32, 0.32]) b.sphere(0.045, { x, y: 0.045, z: 0.1 }, blk, 8, 6);
  b.box(0.16, 0.1, 0.01, { x: 0.22, y: 0.62, z: 0.175 }, pl(0xffd23f, 0.5));
}

function letter(b: Builder) {
  const paper = { c: 0xfaf6ec, r: 0.8 }, line = pl(0xd9cfb8, 0.8);
  b.boxB(1.4, 1.0, 0.04, {}, paper);
  b.extrude([[-0.7, 1.0], [0.7, 1.0], [0, 0.45]], 0.005, { z: 0.022 }, line);
  b.extrude([[-0.7, 0], [0, 0.48], [-0.7, 0.95]], 0.004, { z: 0.021 }, { c: 0xf1eadb, r: 0.8 });
  b.extrude([[0.7, 0], [0, 0.48], [0.7, 0.95]], 0.004, { z: 0.021 }, { c: 0xf1eadb, r: 0.8 });
  b.box(0.22, 0.26, 0.006, { x: 0.5, y: 0.78, z: 0.026 }, pl(0xe8434f, 0.5));
  b.cyl(0.1, 0.1, 0.01, { y: 0.47, z: 0.03, rx: Math.PI / 2 }, pl(0xb3262e, 0.4), 16);
}

function coffee(b: Builder) {
  b.lathe([[0.001, 0], [0.22, 0], [0.3, 0.86], [0.001, 0.86]], {}, { c: 0xf5efe6, r: 0.6 }, 24);
  b.lathe([[0.25, 0.3], [0.285, 0.62], [0.282, 0.62], [0.247, 0.3]], {}, { c: 0x8a5a33, r: 0.9, p: P.fabric }, 24);
  b.cylB(0.32, 0.32, 0.07, { y: 0.85 }, pl(0x3a2a20, 0.4), 24);
  b.cylB(0.25, 0.3, 0.06, { y: 0.92 }, pl(0x3a2a20, 0.4), 24);
  b.cyl(0.04, 0.04, 0.02, { x: 0.12, y: 0.99 }, pl(0x111111, 0.4), 8);
}

function gift(b: Builder) {
  b.boxB(0.82, 0.75, 0.82, {}, pl(0x8b7cf6, 0.5), 0.04);
  b.boxB(0.84, 0.75, 0.12, { y: 0.0 }, pl(0xffd23f, 0.4));
  b.boxB(0.12, 0.75, 0.84, { y: 0.0 }, pl(0xffd23f, 0.4));
  b.torus(0.12, 0.04, { x: -0.1, y: 0.82, ry: 0.4 }, pl(0xffd23f, 0.4), Math.PI * 2, 6, 14);
  b.torus(0.12, 0.04, { x: 0.1, y: 0.82, ry: -0.4 }, pl(0xffd23f, 0.4), Math.PI * 2, 6, 14);
}


// ------------------------------------------------------------------------------------------- bathroom / bedroom / yard / office
function toothbrush(b: Builder) {
  b.lathe([[0.16, 0], [0.2, 0.05], [0.21, 0.42], [0.19, 0.45]], {}, pl(0x7ec8e3, 0.15), 18);
  b.cylB(0.15, 0.15, 0.02, { y: 0.02 }, pl(0x5aa7c4, 0.2), 16);
  const brush = (x: number, c: number, tilt: number) => {
    b.push({ x, y: 0.1, rz: tilt });
    b.cylB(0.028, 0.035, 0.75, {}, pl(c, 0.25), 8);
    b.box(0.07, 0.1, 0.05, { y: 0.8, z: 0.035 }, pl(0xffffff, 0.6));
    b.box(0.07, 0.04, 0.05, { y: 0.8, z: 0.035 }, pl(0x7ec8e3, 0.6));
    b.pop();
  };
  brush(-0.05, 0xff6b6b, 0.18);
  brush(0.06, 0x2fd27a, -0.2);
}
function soap(b: Builder) {
  b.boxB(1.3, 0.45, 0.85, {}, pl(0xf7a8c8, 0.25), 0.18);
  b.box(0.7, 0.02, 0.35, { y: 0.45, z: 0 }, pl(0xfac3da, 0.3), 0.08);
  for (const [x, y, z, r] of [[0.3, 0.62, 0.05, 0.16], [0.05, 0.72, -0.1, 0.12], [-0.3, 0.58, 0.12, 0.1], [0.15, 0.88, 0.1, 0.09]] as const) b.sphere(r, { x, y, z }, { c: 0xdff4ff, b: 'glass' }, 10, 8);
}
function sponge(b: Builder) {
  b.boxB(1.4, 0.7, 0.9, {}, { c: 0xffd23f, r: 0.95, p: P.fabric }, 0.08);
  b.boxB(1.4, 0.28, 0.9, { y: 0.7 }, { c: 0x2fae5a, r: 0.95, p: P.fabric }, 0.06);
  for (let i = 0; i < 7; i++) b.sphere(0.05, { x: -0.5 + i * 0.17, y: 0.35 + (i % 2) * 0.15, z: 0.45 }, pl(0xd9a90f, 0.9), 6, 4);
}
function shampoo(b: Builder) {
  b.boxB(0.5, 0.68, 0.34, {}, pl(0x2e86de, 0.2), 0.12);
  b.box(0.36, 0.28, 0.01, { y: 0.34, z: 0.17 }, pl(0xffffff, 0.6));
  b.box(0.22, 0.05, 0.01, { y: 0.4, z: 0.178 }, pl(0x2e86de, 0.4));
  b.cylB(0.11, 0.13, 0.12, { y: 0.68 }, pl(0xffffff, 0.3), 14);
  b.cylB(0.06, 0.06, 0.12, { y: 0.8 }, pl(0xffffff, 0.3), 10);
  b.box(0.06, 0.05, 0.16, { y: 0.9, z: 0.06 }, pl(0xffffff, 0.3), 0.02);
}
function toiletroll(b: Builder) {
  b.cyl(0.5, 0.5, 0.92, { y: 0.46, rx: 0 }, { c: 0xfbfbf7, r: 0.95, p: P.fabric }, 28);
  b.cyl(0.17, 0.17, 0.94, { y: 0.46 }, pl(0xb08a5a, 0.8), 16, true);
  b.cyl(0.165, 0.165, 0.01, { y: 0.93 }, pl(0x3b2a18, 0.9), 16);
  b.box(0.4, 0.5, 0.012, { x: 0.15, y: 0.25, z: 0.5, ry: 0.15 }, { c: 0xfbfbf7, r: 0.95, p: P.fabric });
}
function slippers(b: Builder) {
  const fluff = { c: 0xff9ec4, r: 0.95, p: P.fur };
  for (const s of [-1, 1]) {
    b.push({ x: s * 0.42, ry: s * 0.12 });
    b.sphere(0.36, { y: 0.16, sy: 0.45, sz: 2.2 }, pl(0xf0f0f0, 0.8), 14, 10);
    b.sphere(0.34, { y: 0.32, z: 0.28, sy: 0.75, sz: 1.2 }, fluff, 14, 10);
    b.sphere(0.12, { y: 0.66, z: 0.42 }, { c: 0xffffff, r: 0.95, p: P.fur }, 10, 8);
    b.pop();
  }
}
function socks(b: Builder) {
  for (const [s, c] of [[-1, 0xff6b6b], [1, 0x2f7df0]] as const) {
    b.push({ x: s * 0.24, ry: s * 0.1 });
    b.cylB(0.15, 0.15, 0.78, { y: 0.18 }, { c, r: 0.95, p: P.fabric }, 14);
    b.cylB(0.155, 0.155, 0.12, { y: 0.86 }, { c: 0xffffff, r: 0.95, p: P.fabric }, 14);
    for (const y of [0.38, 0.58]) b.cylB(0.153, 0.153, 0.06, { y }, { c: 0xffffff, r: 0.95, p: P.fabric }, 14);
    b.sphere(0.16, { y: 0.16, z: 0.12, sz: 1.9, sy: 0.95 }, { c, r: 0.95, p: P.fabric }, 12, 8);
    b.sphere(0.13, { y: 0.15, z: 0.38 }, { c: 0xffffff, r: 0.95, p: P.fabric }, 10, 8);
    b.pop();
  }
}
function shoes(b: Builder) {
  for (const s of [-1, 1]) {
    b.push({ x: s * 0.42, ry: s * 0.1 });
    b.boxB(0.6, 0.16, 1.7, { z: 0.05 }, pl(0xffffff, 0.6), 0.07);
    b.sphere(0.32, { y: 0.32, z: 0.42, sy: 0.6, sz: 1.3 }, pl(0xe74c3c, 0.45), 14, 10);
    b.boxB(0.56, 0.75, 0.7, { y: 0.14, z: -0.42 }, pl(0xe74c3c, 0.45), 0.2);
    b.cyl(0.25, 0.25, 0.08, { y: 0.9, z: -0.42, sz: 1.3 }, pl(0x2b2b2b, 0.7), 16);
    for (let i = 0; i < 3; i++) b.box(0.4, 0.03, 0.05, { y: 0.45 + i * 0.1, z: 0.2 - i * 0.12, rx: -0.6 }, pl(0xffffff, 0.6));
    b.pop();
  }
}
function watch(b: Builder) {
  b.torus(0.38, 0.06, { y: 0.48 }, pl(0x2b2b2b, 0.7), Math.PI * 2, 8, 24);
  b.cyl(0.24, 0.24, 0.12, { y: 0.48, z: 0.14, rx: Math.PI / 2 }, mt(0xd4af37, 0.2), 24);
  b.cyl(0.2, 0.2, 0.01, { y: 0.48, z: 0.205, rx: Math.PI / 2 }, pl(0xffffff, 0.3), 24);
  b.box(0.02, 0.15, 0.01, { y: 0.54, z: 0.212 }, pl(EYE, 0.3));
  b.box(0.11, 0.02, 0.01, { x: 0.05, y: 0.48, z: 0.212 }, pl(EYE, 0.3));
  b.cyl(0.035, 0.035, 0.06, { x: 0.26, y: 0.48, z: 0.14, rz: Math.PI / 2 }, mt(0xd4af37, 0.2), 8);
}
function bone(b: Builder) {
  const m = pl(0xf7efdc, 0.55);
  b.cyl(0.2, 0.2, 1.4, { y: 0.32, rz: Math.PI / 2 }, m, 16);
  for (const s of [-1, 1]) for (const z of [-0.16, 0.16]) b.sphere(0.27, { x: s * 0.78, y: 0.32, z }, m, 14, 10);
}
function hen(b: Builder) {
  const w = pl(0xfdfaf2, 0.7);
  b.sphere(0.33, { y: 0.4, z: -0.04, sy: 0.95, sz: 1.15 }, w);
  b.sphere(0.2, { y: 0.4, z: -0.35, sx: 0.8, sy: 1.4, rx: -0.5 }, w, 12, 8);
  b.sphere(0.18, { y: 0.78, z: 0.18 }, w);
  for (let i = 0; i < 3; i++) b.sphere(0.06, { y: 0.97 + (i === 1 ? 0.03 : 0), z: 0.1 + i * 0.07 }, pl(0xe53935, 0.4), 8, 6);
  b.sphere(0.05, { y: 0.66, z: 0.33, sy: 1.4 }, pl(0xe53935, 0.4), 8, 6);
  b.cyl(0, 0.06, 0.13, { y: 0.77, z: 0.38, rx: Math.PI / 2 }, pl(0xffb300, 0.4), 8);
  eyes(b, 0.83, 0.3, 0.09, 0.028);
  for (const s of [-1, 1]) {
    b.sphere(0.16, { x: s * 0.28, y: 0.42, z: -0.05, sx: 0.4, sz: 1.3 }, pl(0xf1e6cf, 0.7), 10, 8);
    b.cylB(0.022, 0.022, 0.16, { x: s * 0.1, z: 0.02 }, pl(0xffb300, 0.4), 6);
    b.box(0.12, 0.02, 0.1, { x: s * 0.1, y: 0.01, z: 0.06 }, pl(0xffb300, 0.4));
  }
}
function rabbit(b: Builder) {
  const m = fur(0xcfc6bd), w = fur(0xfaf6f0);
  b.sphere(0.25, { y: 0.26, z: -0.06, sy: 0.95, sz: 1.2 }, m);
  b.sphere(0.12, { y: 0.24, z: -0.35 }, w, 10, 8);
  b.sphere(0.17, { y: 0.52, z: 0.12 }, m);
  for (const s of [-1, 1]) {
    b.sphere(0.06, { x: s * 0.07, y: 0.88, z: 0.06, sy: 3.2, sx: 0.9, sz: 0.5, rz: -s * 0.15 }, m, 10, 8);
    b.sphere(0.035, { x: s * 0.07, y: 0.87, z: 0.085, sy: 3.4, sz: 0.3, rz: -s * 0.15 }, pl(0xf7a8b8, 0.6), 8, 6);
    b.sphere(0.07, { x: s * 0.12, y: 0.05, z: 0.12, sz: 1.6, sy: 0.6 }, w, 8, 6);
  }
  b.sphere(0.07, { y: 0.47, z: 0.26, sx: 1.4, sy: 0.8 }, w, 10, 8);
  b.sphere(0.022, { y: 0.5, z: 0.31 }, pl(0xe56b8a, 0.4), 6, 4);
  eyes(b, 0.58, 0.24, 0.08, 0.026);
}
function bucket(b: Builder) {
  b.lathe([[0.36, 0], [0.47, 0.82], [0.5, 0.84], [0.49, 0.86], [0.44, 0.84], [0.33, 0.04], [0, 0.04]], {}, pl(0x2fd27a, 0.35), 24);
  b.cyl(0.41, 0.41, 0.01, { y: 0.66 }, { c: 0x45b3e7, r: 0.05, p: P.water }, 24);
  b.torus(0.48, 0.018, { y: 0.84, rx: -1.2 }, pl(0x8a97a3, 0.3), Math.PI, 6, 16);
}
function laptop(b: Builder) {
  b.boxB(1.4, 0.06, 0.95, { z: 0.05 }, mt(0xb8c0c8, 0.3), 0.03);
  b.box(1.24, 0.005, 0.5, { y: 0.062, z: -0.04 }, pl(0x2b2f36, 0.6));
  b.box(0.42, 0.005, 0.25, { y: 0.062, z: 0.33 }, pl(0x9aa3ab, 0.4));
  b.push({ y: 0.05, z: -0.42, rx: -0.22 });
  b.boxB(1.4, 0.92, 0.04, {}, mt(0xb8c0c8, 0.3), 0.03);
  b.box(1.28, 0.78, 0.005, { y: 0.47, z: 0.022 }, { c: 0x5dade2, b: 'glow' });
  b.box(0.6, 0.06, 0.006, { x: -0.2, y: 0.66, z: 0.026 }, { c: 0xffffff, b: 'glow' });
  b.box(0.8, 0.04, 0.006, { x: -0.1, y: 0.52, z: 0.026 }, { c: 0xd6eaf8, b: 'glow' });
  b.box(0.5, 0.04, 0.006, { x: -0.25, y: 0.42, z: 0.026 }, { c: 0xd6eaf8, b: 'glow' });
  b.pop();
}

const BUILD: Record<ObjType, (b: Builder) => void> = {
  cat, dog, ball, cup, key, hat, book, teddy, plate, apple, bread, milk, egg, cheese, pencil, backpack, ruler, scissors, frog, bicycle, car, umbrella, kite, duck,
  basket, banana, kettle, spoon, glasses, phone, suitcase, letter, coffee, gift,
  toothbrush, soap, sponge, shampoo, toiletroll, slippers, socks, shoes, watch, bone, hen, rabbit, bucket, laptop,
};
export const buildObject = (b: Builder, t: ObjType) => BUILD[t](b);
/** Objects that naturally float / swim. */
export const FLOATS = new Set<ObjType>(['kite']);
/** Objects modelled side-on (long in x): they turn less to face the camera. */
export const SIDEWAYS = new Set<ObjType>(['bicycle', 'car', 'duck', 'banana', 'glasses', 'letter', 'bone']);
