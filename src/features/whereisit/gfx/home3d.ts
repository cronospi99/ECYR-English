/**
 * "Where Is It?" 3D — muebles del baño, el cuarto, la oficina y el patio. Mismo marco local que anchors3d.ts:
 * x ∈ [-W/2, W/2], y ∈ [0, H], z ∈ [-D, 0] (0 = cara frontal). Las puertas giran sobre su bisagra y los cajones se
 * deslizan hacia delante (Builder.door con eje 'z'); el motor los abre cuando algo entra o con un toque.
 */
import type { Mat } from './mesh';
import { P } from './mesh';
import type { Ctx } from './anchors3d';

const wood = (c = 0xa8703f, r = 0.55): Mat => ({ c, r, p: P.wood });
const paint = (c: number, r = 0.7): Mat => ({ c, r });
const metal = (c = 0xa7afb7, r = 0.35): Mat => ({ c, r, m: 0.9, p: P.metal });
const fabric = (c: number): Mat => ({ c, r: 0.92, p: P.fabric });
const ceramic = (c = 0xf7f7f4): Mat => ({ c, r: 0.12 });
const glow = (c: number): Mat => ({ c, b: 'glow' });
const glass = (c = 0xcfe8ff): Mat => ({ c, b: 'glass' });
const front = (m: Mat): Mat => ({ ...m, b: 'front' });
const hinged = (m: Mat): Mat => ({ ...m, b: 'door' });
const leaves = (c: number): Mat => ({ c, r: 0.85, p: P.leaves });
const CHROME = (): Mat => ({ c: 0xdfe5ea, r: 0.12, m: 1 });

// --------------------------------------------------------------------------------------------- drawers
/** One drawer that slides out along z: front panel, handle, low sides and bottom. `y0..y1` local height it covers. */
function drawer({ b, W, D, f }: Ctx, y0: number, y1: number, col: Mat, handle: Mat, inset = 0.02) {
  const h = y1 - y0, dw = W - 2 * inset;
  b.door(f.id, [0, y0, 0], 'z', D * 0.58, [y0 - 0.02, y1 + 0.02]);
  const m = hinged(col);
  b.box(dw, h - 0.012, 0.024, { y: y0 + h / 2, z: -0.012 }, m, 0.006);
  b.box(Math.min(0.16, dw * 0.4), 0.018, 0.022, { y: y0 + h * 0.62, z: 0.014 }, hinged(handle), 0.006);
  const inner = hinged({ c: 0xd8c3a0, r: 0.8, p: P.wood });
  const bd = D - 0.06;
  b.box(dw - 0.03, 0.012, bd, { y: y0 + 0.006, z: -0.024 - bd / 2 }, inner);
  for (const s of [-1, 1]) b.box(0.012, h * 0.45, bd, { x: s * (dw / 2 - 0.02), y: y0 + h * 0.225, z: -0.024 - bd / 2 }, inner);
  b.box(dw - 0.03, h * 0.35, 0.012, { y: y0 + h * 0.175, z: -0.024 - bd }, inner);
}

/** A carcass with one drawer per shelf (chest of drawers, nightstand, filing cabinet). */
export function drawerChest(ctx: Ctx, o: { body: number; front: number; top: number; legs?: boolean; metal?: boolean; plinth?: number }) {
  const { b, W, H, D, f } = ctx;
  const body: Mat = o.metal ? { c: o.body, r: 0.35, m: 0.6 } : wood(o.body, 0.5);
  const t = 0.025, base = o.legs ? H * 0.08 : (o.plinth ?? 0.04);
  if (o.legs) for (const x of [-1, 1]) for (const z of [-1, 1]) b.cylB(0.025, 0.02, base, { x: x * (W / 2 - 0.05), z: -D / 2 + z * (D / 2 - 0.05) }, wood(0x5c3a20), 8);
  else b.boxB(W - 0.02, base, D - 0.04, { z: -D / 2 - 0.02 }, paint(0x3a3a3a, 0.6));
  b.boxB(t, H - base, D, { x: -W / 2 + t / 2, y: base, z: -D / 2 }, body);
  b.boxB(t, H - base, D, { x: W / 2 - t / 2, y: base, z: -D / 2 }, body);
  b.boxB(W, H - base, 0.02, { y: base, z: -D + 0.01 }, body);
  b.boxB(W - 2 * t, 0.02, D, { y: base, z: -D / 2 }, body);
  b.boxB(W + (o.metal ? 0 : 0.04), t * 1.3, D + (o.metal ? 0 : 0.03), { y: H - t * 1.3, z: -D / 2 + 0.01 }, o.metal ? body : wood(o.top, 0.45), 0.01);
  const sh = f.shelves.map((y) => y - f.y0);
  const handle = o.metal ? metal(0x8c949c, 0.25) : metal(0xd4af37, 0.3);
  sh.forEach((y, i) => {
    const top = (sh[i + 1] ?? H - t * 1.3) - 0.004;
    const yy = Math.max(base + 0.004, y - 0.01);
    drawer(ctx, yy, top, o.metal ? { c: o.front, r: 0.35, m: 0.6 } : wood(o.front, 0.45), handle, t);
    if (o.metal) b.box(0.07, 0.035, 0.006, { y: yy + (top - yy) * 0.82, z: 0.004 }, hinged(paint(0xfdfcf5, 0.6)));
  });
}

export function nightstand(ctx: Ctx) {
  drawerChest(ctx, { body: 0x9b6a3d, front: 0xb98250, top: 0x87582f, plinth: ctx.H * 0.1 });
}

export function filing(ctx: Ctx) {
  drawerChest(ctx, { body: 0x8d99a6, front: 0x9eabb8, top: 0x8d99a6, metal: true });
}

// --------------------------------------------------------------------------------------------- bathroom
export function mirror({ b, W, H, D }: Ctx) {
  const R = H / 2, sx = W / H;
  b.cyl(R, R, D * 0.8, { y: R, z: -D * 0.6, rx: Math.PI / 2, sx }, wood(0xc07a2c, 0.35), 40);
  b.cyl(R * 0.86, R * 0.86, D * 0.3, { y: R, z: -D * 0.12, rx: Math.PI / 2, sx }, { c: 0xe6f1f7, r: 0.02, m: 1 }, 40);
  b.box(W * 0.5, 0.012, 0.006, { x: -W * 0.08, y: R * 1.15, z: D * 0.05, rz: 0.7 }, glow(0xffffff));
  b.sphere(Math.min(W, H) * 0.06, { y: H * 1.01, z: -D * 0.4 }, wood(0xd08a36, 0.35), 12, 8);
}

export function bathtub({ b, W, H, D, f }: Ctx) {
  const rim = H * 0.76, leg = H * 0.14, t = 0.05;
  const shell = ceramic(0xfbfbf9);
  const floor = (f.shelves[0] ?? leg + 0.05) - f.y0;
  // claw feet
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.sphere(leg * 0.55, { x: x * (W / 2 - 0.12), y: leg * 0.5, z: -D / 2 + z * (D / 2 - 0.1), sy: 1.3 }, metal(0xd4af37, 0.25), 10, 8);
  b.boxB(W - 0.06, floor - leg, D - 0.06, { y: leg, z: -D / 2 }, shell, 0.12);
  b.boxB(W - 0.02, rim - floor, t, { y: floor, z: -t / 2 }, shell, 0.02);
  b.boxB(W - 0.02, rim - floor, t, { y: floor, z: -D + t / 2 }, shell, 0.02);
  for (const s of [-1, 1]) b.boxB(t, rim - floor, D, { x: s * (W / 2 - 0.01 - t / 2), y: floor, z: -D / 2 }, shell, 0.02);
  b.boxB(W - 2 * t, 0.01, D - 2 * t, { y: floor - 0.01, z: -D / 2 }, ceramic(0xeef4f7));
  // rolled rim
  b.box(W + 0.03, 0.05, 0.07, { y: rim, z: 0.005 }, shell, 0.024);
  b.box(W + 0.03, 0.05, 0.07, { y: rim, z: -D - 0.005 }, shell, 0.024);
  for (const s of [-1, 1]) b.box(0.07, 0.05, D + 0.03, { x: s * (W / 2 + 0.005), y: rim, z: -D / 2 }, shell, 0.024);
  // foam in the far corners and a tap at the back
  for (let i = 0; i < 6; i++) b.sphere(0.05 + (i % 3) * 0.015, { x: -W / 2 + 0.14 + (i % 3) * 0.07, y: floor + 0.03, z: -D + 0.12 + Math.floor(i / 3) * 0.06 }, paint(0xffffff, 0.6), 10, 8);
  const ch = CHROME();
  b.cylB(0.022, 0.022, H - rim, { y: rim, z: -D - 0.02 }, ch, 10);
  b.rod([0, H - 0.02, -D - 0.02], [0, H - 0.02, -D + 0.16], 0.02, ch, 10);
  b.rod([0, H - 0.02, -D + 0.16], [0, H - 0.08, -D + 0.2], 0.018, ch, 10);
  for (const s of [-1, 1]) {
    b.cylB(0.025, 0.025, 0.06, { x: s * 0.1, y: H - 0.06, z: -D - 0.02 }, ch, 10);
    b.sphere(0.028, { x: s * 0.1, y: H, z: -D - 0.02 }, paint(s < 0 ? 0xd64541 : 0x2e86de, 0.3), 10, 8);
  }
}

export function toilet({ b, W, H, D }: Ctx) {
  const c = ceramic(), tankD = D * 0.3, tw = W * 0.8;
  b.boxB(tw, H * 0.5, tankD, { y: H * 0.48, z: -D + tankD / 2 }, c, 0.04);
  b.boxB(tw + 0.03, 0.04, tankD + 0.03, { y: H - 0.04, z: -D + tankD / 2 }, c, 0.015);
  b.cyl(0.035, 0.035, 0.012, { y: H + 0.004, z: -D + tankD / 2 }, CHROME(), 14);
  const bz = -D + tankD + (D - tankD) * 0.45, br = Math.min(W * 0.42, (D - tankD) * 0.5);
  b.lathe([[br * 0.45, 0], [br * 0.55, H * 0.1], [br * 0.7, H * 0.3], [br * 0.98, H * 0.44], [br, H * 0.48]], { z: bz, sz: 1.25 }, c, 24);
  b.boxB(br * 0.9, H * 0.45, tankD * 0.7, { y: 0, z: bz - br * 0.9 }, c, 0.03);
  b.cyl(br * 1.02, br * 1.02, 0.035, { y: H * 0.5, z: bz, sz: 1.25 }, paint(0xfdfdfb, 0.25), 24);
  b.cyl(br * 1.0, br * 1.0, 0.03, { y: H * 0.535, z: bz, sz: 1.25 }, paint(0xf4f4f1, 0.3), 24);
}

export function washer({ b, W, H, D, f }: Ctx) {
  const body = paint(0xf6f7f8, 0.28);
  b.boxB(W, H, D - 0.03, { z: -D / 2 - 0.015 }, body, 0.03);
  const R = Math.min(W, H) * 0.3, cy = H * 0.45;
  // the drum (dark, open towards the front)
  b.cyl(R * 0.95, R * 0.95, D * 0.7, { y: cy, z: -D * 0.4, rx: Math.PI / 2 }, metal(0x6f7a84, 0.3), 24, true);
  b.cyl(R * 0.95, R * 0.95, 0.01, { y: cy, z: -D * 0.74, rx: Math.PI / 2 }, metal(0x58626b, 0.4), 24);
  // front panel around the porthole fades when something is inside
  b.frontKey = f.id;
  const fz = -0.012, side = (W - 2 * R) / 2;
  b.box(W, H - (cy + R), 0.024, { y: (cy + R + H) / 2, z: fz }, front(body));
  b.box(W, cy - R, 0.024, { y: (cy - R) / 2, z: fz }, front(body));
  for (const s of [-1, 1]) b.box(side, 2 * R, 0.024, { x: s * (R + side / 2), y: cy, z: fz }, front(body));
  // control strip
  b.box(W * 0.9, H * 0.12, 0.01, { y: H * 0.9, z: 0.004 }, paint(0xdfe3e7, 0.4));
  b.box(W * 0.25, H * 0.06, 0.006, { x: W * 0.15, y: H * 0.9, z: 0.01 }, glow(0x58d68d));
  b.cyl(H * 0.04, H * 0.04, 0.03, { x: -W * 0.28, y: H * 0.9, z: 0.012, rx: Math.PI / 2 }, metal(0xb8c0c8, 0.3), 16);
  // round glass door on a hinge at its left edge
  b.door(f.id, [-R * 1.08, cy, 0.01], 'y', -1.9);
  b.torus(R * 1.02, R * 0.12, { y: cy, z: 0.02 }, hinged(metal(0xc5ccd2, 0.25)), Math.PI * 2, 10, 32);
  b.cyl(R * 0.92, R * 0.92, 0.012, { y: cy, z: 0.02, rx: Math.PI / 2 }, hinged({ c: 0x9fd0ef, r: 0.05, m: 0.2 }), 28);
  b.box(0.05, R * 0.4, 0.04, { x: R * 1.05, y: cy, z: 0.035 }, hinged(paint(0x8a949d, 0.4)), 0.01);
}

export function shower({ b, W, H, D, f }: Ctx) {
  b.boxB(W, 0.08, D, { z: -D / 2 }, ceramic(0xf2f4f5), 0.02);
  b.cyl(0.04, 0.04, 0.01, { y: 0.082, z: -D / 2 }, CHROME(), 14);
  b.boxB(W, H, 0.03, { z: -D + 0.015 }, { c: 0xf1f2f0, r: 0.25, p: P.subway });
  b.boxB(0.03, H, D, { x: -W / 2 + 0.015, z: -D / 2 }, { c: 0xf1f2f0, r: 0.25, p: P.subway });
  const ch = CHROME();
  b.cylB(0.018, 0.018, H * 0.82, { x: -W * 0.2, y: H * 0.1, z: -D + 0.05 }, ch, 10);
  b.rod([-W * 0.2, H * 0.92, -D + 0.05], [-W * 0.2, H * 0.92, -D + 0.25], 0.016, ch, 10);
  b.cyl(0.09, 0.06, 0.04, { x: -W * 0.2, y: H * 0.89, z: -D + 0.27 }, ch, 20);
  b.cyl(0.035, 0.035, 0.05, { x: -W * 0.2, y: H * 0.45, z: -D + 0.04, rx: Math.PI / 2 }, ch, 12);
  // a little shelf with bottles in the corner
  b.boxB(0.18, 0.015, 0.14, { x: W / 2 - 0.13, y: H * 0.55, z: -D + 0.08 }, ch);
  [0x2e86de, 0xf39c12, 0xe84393].forEach((c, i) => b.cylB(0.022, 0.022, 0.09 + i * 0.02, { x: W / 2 - 0.19 + i * 0.05, y: H * 0.55 + 0.015, z: -D + 0.08 }, paint(c, 0.3), 10));
  // fixed glass on the right and a glass door that swings open on the left
  b.box(0.012, H * 0.92, D - 0.04, { x: W / 2 - 0.01, y: H * 0.46 + 0.08, z: -D / 2 }, glass(0xdff2f8));
  b.box(0.025, H * 0.92, 0.025, { x: W / 2 - 0.01, y: H * 0.46 + 0.08, z: -0.012 }, ch);
  b.door(f.id, [-W / 2 + 0.02, 0, -0.02], 'y', -1.6);
  b.box(W - 0.05, H * 0.9, 0.01, { x: 0.005, y: H * 0.45 + 0.09, z: -0.02 }, hinged({ c: 0xd7eef6, r: 0.04, m: 0.15 }));
  for (const y of [0.09, H * 0.99]) b.box(W - 0.05, 0.02, 0.02, { x: 0.005, y, z: -0.02 }, hinged(ch));
  b.box(0.02, H * 0.3, 0.03, { x: W / 2 - 0.08, y: H * 0.5, z: 0 }, hinged(ch), 0.008);
}

// --------------------------------------------------------------------------------------------- bedroom
export function bed({ b, W, H, D, S, f }: Ctx) {
  const wm = wood(0xa47e58, 0.5), clear = f.clear;
  const legW = 0.07;
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.boxB(legW, clear + 0.02, legW, { x: x * (W / 2 - legW / 2), z: -D / 2 + z * (D / 2 - legW / 2) }, wm);
  // slim frame on four legs: the space underneath stays open so things can go under the bed
  const fr = 0.07;
  b.boxB(W, fr, D, { y: clear, z: -D / 2 }, wm, 0.02);
  const mt = S - (clear + fr);
  b.boxB(W - 0.08, mt, D - 0.1, { y: clear + fr, z: -D / 2 - 0.02 }, fabric(0xf6efe2), 0.05);
  // headboard (back) and footboard (front, low)
  b.boxB(W, H - 0.02, 0.07, { y: 0, z: -D + 0.035 }, wm, 0.025);
  for (const s of [-1, 1]) b.cylB(0.045, 0.045, H + 0.04, { x: s * (W / 2 - 0.02), z: -D + 0.035 }, wood(0x8f6c4a, 0.45), 12);
  b.boxB(W, S + 0.05 - clear, 0.05, { y: clear, z: -0.025 }, wm, 0.02);
  // pillow and a duvet over the front two thirds
  // two pillows on a wide bed, one on a narrow one; crisp white bedding with a folded throw at the foot
  const np = W > 1.2 ? 2 : 1, pw = (W - 0.16) / np - 0.04;
  for (let i = 0; i < np; i++) b.box(pw, 0.12, 0.34, { x: -W / 2 + 0.08 + (pw + 0.04) * (i + 0.5) + 0.02, y: S + 0.05, z: -D + 0.3, rx: -0.12 }, fabric(0xfbfaf7), 0.05);
  const dv = (D - 0.2) * 0.68;
  b.boxB(W - 0.04, 0.06, dv, { y: S - 0.03, z: -0.08 - dv / 2 }, fabric(0xebe8e2), 0.03);
  b.boxB(W - 0.04, 0.03, 0.18, { y: S + 0.02, z: -0.08 - dv + 0.09 }, fabric(0xfbfaf7), 0.015);
  for (const s of [-1, 1]) b.box(0.04, mt * 0.9, dv, { x: s * (W / 2 - 0.02), y: S - mt * 0.45, z: -0.08 - dv / 2 }, fabric(0xebe8e2), 0.015);
  b.boxB(W + 0.02, 0.045, dv * 0.32, { y: S + 0.01, z: -0.08 - dv * 0.2 }, fabric(0x9c8169), 0.02);
  b.box(W + 0.02, mt * 0.75, 0.035, { y: S - mt * 0.35, z: -0.06 }, fabric(0x9c8169), 0.012);
}

// --------------------------------------------------------------------------------------------- office
export function printer({ b, W, H, D }: Ctx) {
  const st = H * 0.55;
  b.boxB(W, st, D, { z: -D / 2 }, wood(0x7f8c8d, 0.5), 0.015);
  b.box(W * 0.44, st * 0.8, 0.02, { x: -W * 0.24, y: st * 0.5, z: 0.004 }, wood(0x95a5a6, 0.45), 0.006);
  b.box(W * 0.44, st * 0.8, 0.02, { x: W * 0.24, y: st * 0.5, z: 0.004 }, wood(0x95a5a6, 0.45), 0.006);
  const pw = W * 0.92, ph = H - st, pd = D * 0.85;
  b.boxB(pw, ph * 0.94, pd, { y: st, z: -D / 2 }, paint(0xe9ecef, 0.35), 0.03);
  b.boxB(pw * 1.0, ph * 0.06, pd, { y: st + ph * 0.94, z: -D / 2 }, paint(0xd5d9de, 0.35), 0.01);
  b.box(pw * 0.6, 0.008, pd * 0.4, { y: st + ph * 0.55, z: -D / 2 + pd / 2 + 0.05, rx: 0.15 }, paint(0x5b6470, 0.5));
  b.box(pw * 0.55, 0.004, pd * 0.35, { y: st + ph * 0.56, z: -D / 2 + pd / 2 + 0.05, rx: 0.15 }, paint(0xffffff, 0.8));
  b.box(pw * 0.25, ph * 0.12, 0.006, { x: pw * 0.28, y: st + ph * 0.8, z: -D / 2 + pd / 2 + 0.002 }, glow(0x5dade2));
  b.sphere(0.012, { x: pw * 0.42, y: st + ph * 0.8, z: -D / 2 + pd / 2 + 0.004 }, glow(0x2ecc71), 8, 6);
}

// --------------------------------------------------------------------------------------------- yard
export function fence({ b, W, H, D }: Ctx) {
  const post = wood(0xa8784a, 0.75), pick = paint(0xf8f4ea, 0.7);
  const n = Math.max(2, Math.round(W / 1.4));
  for (let i = 0; i <= n; i++) b.boxB(0.1, H * 1.05, 0.1, { x: -W / 2 + (i * W) / n, z: -D / 2 }, post, 0.015);
  for (const y of [0.28, 0.72]) b.box(W, 0.07, 0.04, { y: H * y, z: -D / 2 + 0.05 }, post);
  const pw = 0.11, gap = 0.05;
  for (let x = -W / 2 + 0.08; x < W / 2 - 0.05; x += pw + gap) {
    b.boxB(pw, H * 0.92, 0.025, { x: x + pw / 2, z: -D / 2 + 0.085 }, pick);
    b.box(pw * 0.72, pw * 0.72, 0.025, { x: x + pw / 2, y: H * 0.92, z: -D / 2 + 0.085, rz: Math.PI / 4 }, pick);
  }
}

export function shed({ b, W, H, D, f }: Ctx) {
  const wall = { c: 0x7a9a5b, r: 0.8, p: P.planks }, trim = paint(0xf3efe4, 0.6);
  const eave = H * 0.68, t = 0.06;
  b.boxB(W, 0.08, D, { z: -D / 2 }, paint(0x8d8d86, 0.9));
  b.boxB(t, eave, D, { x: -W / 2 + t / 2, y: 0.08, z: -D / 2 }, wall);
  b.boxB(t, eave, D, { x: W / 2 - t / 2, y: 0.08, z: -D / 2 }, wall);
  b.boxB(W, eave, t, { y: 0.08, z: -D + t / 2 }, wall);
  b.boxB(W - 2 * t, 0.02, D - t, { y: 0.08, z: -D / 2 }, { c: 0x6b5139, r: 0.9, p: P.planks });
  // gable ends and roof
  const g = H - eave;
  b.extrude([[-W / 2, 0], [W / 2, 0], [0, g]], t, { y: eave + 0.08, z: -t / 2 }, wall);
  b.extrude([[-W / 2, 0], [W / 2, 0], [0, g]], t, { y: eave + 0.08, z: -D + t / 2 }, wall);
  const slope = Math.atan2(g, W / 2), len = Math.hypot(W / 2, g) + 0.15;
  for (const s of [-1, 1]) b.box(len, 0.06, D + 0.25, { x: (s * W) / 4, y: eave + 0.08 + g / 2 + 0.03, z: -D / 2, rz: -s * slope }, { c: 0x8b3a2b, r: 0.7, p: P.tiles });
  // front: frame around a wide double door (barn doors on hinges at both sides)
  const dw = W * 0.78, dh = eave * 0.92, side = (W - dw) / 2;
  for (const s of [-1, 1]) b.boxB(side, eave, t, { x: s * (dw / 2 + side / 2), y: 0.08, z: -t / 2 }, wall);
  b.boxB(dw, eave - dh, t, { y: 0.08 + dh, z: -t / 2 }, wall);
  b.box(dw + 0.08, 0.06, t + 0.02, { y: 0.08 + dh, z: -t / 2 }, trim);
  b.box(W * 0.16, W * 0.16, 0.02, { y: eave + 0.08 + g * 0.35, z: 0.005 }, glass(0xcfe8ff));
  for (const s of [-1, 1]) {
    b.door(f.id, [s * dw / 2, 0, 0], 'y', s * 1.7);
    const cx = (s * dw) / 4;
    b.boxB(dw / 2 - 0.01, dh, 0.04, { x: cx, y: 0.08, z: -0.02 }, hinged({ c: 0x6f8f50, r: 0.75, p: P.planks }));
    b.rod([cx - s * (dw / 4 - 0.05), 0.15, 0.005], [cx + s * (dw / 4 - 0.05), 0.08 + dh - 0.08, 0.005], 0.025, hinged(trim));
    b.box(dw / 2 - 0.02, 0.06, 0.02, { x: cx, y: 0.08 + dh * 0.5, z: 0.005 }, hinged(trim));
    b.cyl(0.02, 0.02, 0.05, { x: -s * 0.06, y: 0.08 + dh * 0.5, z: 0.03, rx: Math.PI / 2 }, hinged(metal(0x3d3d3d)), 8);
  }
  // a few tools leaning inside at the back
  b.rod([-W * 0.3, 0.1, -D + 0.12], [-W * 0.34, eave * 0.8, -D + 0.08], 0.018, wood(0x9a6438));
  b.box(0.18, 0.22, 0.02, { x: -W * 0.3, y: 0.2, z: -D + 0.13 }, metal(0x9aa3ab));
}

export function kennel({ b, W, H, D, f }: Ctx) {
  const wall = { c: 0xc0392b, r: 0.75, p: P.planks }, t = 0.04, eave = H * 0.62;
  b.boxB(W, 0.05, D, { z: -D / 2 }, wood(0x6b4220));
  for (const s of [-1, 1]) b.boxB(t, eave, D, { x: s * (W / 2 - t / 2), y: 0.05, z: -D / 2 }, wall);
  b.boxB(W, eave, t, { y: 0.05, z: -D + t / 2 }, wall);
  const g = H - eave - 0.05;
  b.extrude([[-W / 2, 0], [W / 2, 0], [0, g]], t, { y: eave + 0.05, z: -D + t / 2 }, wall);
  const slope = Math.atan2(g, W / 2), len = Math.hypot(W / 2, g) + 0.1;
  for (const s of [-1, 1]) b.box(len, 0.05, D + 0.16, { x: (s * W) / 4, y: eave + 0.05 + g / 2 + 0.025, z: -D / 2, rz: -s * slope }, wood(0x5a3a22, 0.7));
  // front wall with an arched doorway: fades when the dog (or anything) is inside
  b.frontKey = f.id;
  const fr = front(wall), aw = W * 0.5, ah = eave * 0.75;
  for (const s of [-1, 1]) b.boxB((W - aw) / 2, eave, t, { x: s * (aw / 2 + (W - aw) / 4), y: 0.05, z: -t / 2 }, fr);
  b.boxB(aw, eave - ah, t, { y: 0.05 + ah, z: -t / 2 }, fr);
  b.extrude([[-W / 2, 0], [W / 2, 0], [0, g]], t, { y: eave + 0.05, z: -t / 2 }, fr);
  b.torus(aw / 2, 0.025, { y: 0.05 + ah, z: 0.01 }, front(paint(0xf3efe4, 0.6)), Math.PI, 6, 16);
  b.box(W * 0.3, 0.07, 0.01, { y: eave + 0.05 + g * 0.3, z: 0.02 }, front(paint(0xf3efe4, 0.6)));
  b.boxB(aw * 0.9, 0.04, D * 0.6, { y: 0.05, z: -D * 0.55 }, fabric(0x7f8c8d));
}

export function tent({ b, W, H, D, f }: Ctx) {
  const cloth: Mat = { c: 0xf5b82e, r: 0.85, p: P.fabric }, inner = fabric(0xe59f12);
  b.quad(W * 1.1, D * 1.1, { y: 0.006, z: -D / 2 }, fabric(0x4a6b8a));
  const slope = Math.atan2(H, W / 2), len = Math.hypot(W / 2, H);
  for (const s of [-1, 1]) b.box(len, 0.02, D, { x: (s * W) / 4, y: H / 2, z: -D / 2, rz: -s * slope }, cloth);
  b.extrude([[-W / 2, 0], [W / 2, 0], [0, H]], 0.02, { z: -D + 0.01 }, inner);
  b.rod([0, H, 0.05], [0, H, -D - 0.05], 0.02, metal(0x7f8c8d, 0.3));
  for (const s of [-1, 1]) {
    b.rod([s * W * 0.2, H * 0.6, 0], [s * (W / 2 + 0.35), 0, 0.25], 0.006, paint(0xffffff, 0.8), 4);
    b.cylB(0.012, 0.012, 0.08, { x: s * (W / 2 + 0.35), z: 0.25 }, metal(0x5d6d7e), 6);
  }
  // two front flaps on hinges at the bottom corners: they fold open like the art
  for (const s of [-1, 1]) {
    b.door(f.id, [s * W / 2, 0, 0.01], 'y', s * 1.35);
    b.extrude([[0, 0], [s * W / 2, 0], [0, H]].map(([x, y]) => [x as number, y as number]), 0.015, { x: 0, z: 0.01 }, hinged(cloth));
  }
  b.box(0.04, H * 0.98, 0.03, { y: H * 0.49, z: 0.02 }, paint(0x2e86de, 0.5));
}

export function pool({ b, W, D, r }: Ctx) {
  const rx = W / 2, rz = D / 2;
  b.cyl(1, 1, 0.02, { y: 0.01, z: -rz, sx: rx * 0.96, sz: rz * 0.96 }, paint(0x2e86de, 0.6), 40);
  b.cyl(1, 1, 0.02, { y: 0.19, z: -rz, sx: rx * 0.9, sz: rz * 0.9 }, { c: 0x45b3e7, r: 0.05, p: P.water }, 40);
  b.torus(1, 0.085, { y: 0.085, z: -rz, rx: Math.PI / 2, sx: rx * 0.97, sy: rz * 0.97 }, paint(0x2e86de, 0.35), Math.PI * 2, 12, 48);
  b.torus(1, 0.085, { y: 0.23, z: -rz, rx: Math.PI / 2, sx: rx * 0.97, sy: rz * 0.97 }, { c: 0xffffff, r: 0.35, p: P.stripes }, Math.PI * 2, 12, 48);
  for (let i = 0; i < 3; i++) b.sphere(0.05, { x: (r() - 0.5) * rx, y: 0.2, z: -rz + (r() - 0.5) * rz, sy: 0.3 }, glow(0xe8f8ff), 8, 6);
  b.sphere(0.012, { x: rx * 0.9, y: 0.25, z: -rz, sy: 1 }, leaves(0x2e86de), 6, 4);
}

/** Painted wooden toy chest whose lid lifts on a hinge at the back. */
export function toyBox({ b, W, H, D, f }: Ctx) {
  const body: Mat = { c: 0x3fa7d6, r: 0.6, p: P.wood }, trim = paint(0xffd23f, 0.5), t = 0.03;
  b.boxB(W, t, D, { z: -D / 2 }, body);
  for (const s of [-1, 1]) b.boxB(t, H * 0.9, D, { x: s * (W / 2 - t / 2), z: -D / 2 }, body);
  b.boxB(W, H * 0.9, t, { z: -D + t / 2 }, body);
  b.frontKey = f.id;
  b.boxB(W, H * 0.9, t, { z: -t / 2 }, front(body));
  for (const [i, c] of [0xff6b6b, 0x2fd27a, 0xffd23f].entries()) b.box(W * 0.16, W * 0.16, 0.01, { x: (i - 1) * W * 0.28, y: H * 0.45, z: 0.006 }, front(paint(c, 0.5)), 0.01);
  b.box(W + 0.01, 0.04, t + 0.01, { y: H * 0.88, z: -t / 2 }, front(trim));
  for (const s of [-1, 1]) b.box(0.05, 0.03, D * 0.4, { x: s * (W / 2 + 0.02), y: H * 0.6, z: -D / 2 }, metal(0x8a8f98, 0.35));
  // the lid
  b.door(f.id, [0, H * 0.9, -D], 'x', -1.85);
  b.boxB(W + 0.03, H * 0.1, D + 0.02, { y: H * 0.9, z: -D / 2 + 0.01 }, hinged(body), 0.015);
  b.box(W + 0.035, 0.035, D * 0.2, { y: H * 0.97, z: -D * 0.15 }, hinged(trim));
}
