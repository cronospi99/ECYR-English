/**
 * "Where Is It?" 3D — materiales de nodos (TSL). Un único material PBR "uber" para todo lo opaco: lee color,
 * rugosidad, metalicidad y un id de patrón por vértice y genera en el fragment shader la veta de la madera, las
 * tablas del suelo, el tejido, la hierba, los ladrillos, azulejos, adoquines, el agua... sin ninguna textura.
 * Así la escena estática entera es 1 draw call (+ vidrio, emisivos y frentes de contenedores).
 */
import { BackSide, CustomBlending, DoubleSide, GreaterDepth, OneFactor, OneMinusSrcAlphaFactor, SrcAlphaFactor, ZeroFactor, MeshBasicNodeMaterial, MeshStandardNodeMaterial, type Node, type UniformNode } from 'three/webgpu';
import {
  bumpMap, Fn, If, abs, attribute, clamp, dot, exp, float, floor, fract, fwidth, hash, interleavedGradientNoise, length, mix, mx_noise_float, normalLocal,
  normalView, oneMinus, positionLocal, positionViewDirection, positionWorld, pow, reference, screenCoordinate, sin, smoothstep, texture, uniform,
  uv, vec2, vec3, vogelDiskSample, max, min,
} from 'three/tsl';

type N = Node;
const nz = mx_noise_float;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const col = (): any => attribute('color', 'vec3');
const pbr = () => attribute('pbr', 'vec3') as unknown as N;

type Branch = [number, () => void];

/** Every pattern id the shared materials know (the yard's lawn, stone, hedge, siding and bark come in per scene). */
export const BASE_PATTERNS: readonly number[] = Array.from({ length: 18 }, (_, i) => i);

/**
 * Emits the pattern switch for just the ids a mesh actually uses. The full switch made the shader too big for weak
 * GPUs (and for the software renderer Chrome falls back to), so each material only carries the branches it needs.
 * Branches are sorted, so `id < k + 0.5` after the earlier tests failed means "this is pattern k".
 */
function chain(id: any, all: Branch[], ids: readonly number[]) {
  const list = all.filter(([k]) => ids.includes(k));
  if (!list.length) return;
  if (list.length === 1) { list[0]![1](); return; }
  let c: any = If(id.lessThan(list[0]![0] + 0.5), list[0]![1]);
  for (let i = 1; i < list.length - 1; i++) c = c.ElseIf(id.lessThan(list[i]![0] + 0.5), list[i]![1]);
  c.Else(list[list.length - 1]![1]);
}

/**
 * Procedural surface colour for the vertex's pattern id, with only the branches for `ids`. `cheap` (quality 'low'):
 * the same layouts (boards, tiles, bricks, pavers...) from hashes and filtered lines only, without the noise grain
 * (the costly part), so a weak GPU still shows a legible, clean room.
 * The fine detail fades out where it would be smaller than a pixel (`px`: pattern units per pixel, from screen
 * derivatives taken before any branch), so distant floors and fabrics do not shimmer or moiré: a procedural stand-in
 * for mipmaps + anisotropic filtering.
 */
function patternColor(scale: number, ids: readonly number[], cheap = false) {
  return Fn(() => {
    const id = (pbr() as any).z;
    const p = (positionLocal as any).mul(scale);
    const base = (col() as any).toVar();
    const fw: any = fwidth(p).toVar();
    const px = length(fw).toVar();
    /** 1 while a feature of `size` pattern units spans a few pixels, 0 once it is sub-pixel */
    const keep = (size: number) => (cheap ? float(1) : clamp(float(size).div(px.mul(3.0).add(1e-5)).sub(1.0), 0, 1));
    /**
     * A filtered joint line (grout, seam, mortar) every `period` units along coordinate `c`, `w` wide; `f` is how many
     * units one pixel covers along `c`. Wide enough: a crisp line with a 1-pixel soft edge. Thinner than a pixel: a
     * 1-pixel line whose strength is its coverage, so it neither flickers nor vanishes with distance.
     */
    const line = (c: any, period: number, w: number, f: any) => {
      const t = fract(c.div(period));
      const d = min(t, oneMinus(t)).mul(period);
      const ff = max(f, float(1e-5));
      const W = max(float(w), ff).mul(0.5);
      return clamp(float(w).div(ff), 0, 1).mul(oneMinus(smoothstep(W.sub(ff.mul(0.5)), W.add(ff.mul(0.5)), d)));
    };
    const mx_noise_float = (v: any) => (cheap ? float(0) : nz(v));
    const branches: Branch[] = [
      [0, () => {
        // plain: a whisper of large-scale variation so flat colours do not look like plastic
        base.mulAssign(float(0.97).add(mx_noise_float(p.mul(1.3)).mul(0.03)));
      }],
      [1, () => {
        // wood grain
        const n = mx_noise_float(p.mul(vec3(0.7, 5.0, 5.0)));
        const ring = sin(p.x.mul(3.0).add(n.mul(4.0)).mul(6.0)).mul(0.5).add(0.5);
        base.mulAssign(mix(float(0.82), float(1.06), ring).mul(float(0.95).add(mx_noise_float(p.mul(vec3(0.4, 30, 30))).mul(keep(0.03).mul(0.05)))));
      }],
      [2, () => {
        // floor planks (x-z): narrow oak boards, each with its own tone, long grain and fine dark seams
        const row = floor(p.z.div(0.18));
        const off = hash(row).mul(5.0);
        const along = p.x.add(off).div(1.45);
        const board = hash(row.add(floor(along).mul(17.0)));
        const seamZ = line(p.z, 0.18, 0.006, fw.z);
        const seamX = line(p.x.add(off), 1.45, 0.008, fw.x);
        const tone = float(0.86).add(board.mul(0.2));
        const n = mx_noise_float(p.mul(vec3(0.5, 3, 9)).add(board.mul(7.0)));
        const grain = sin(p.x.mul(14.0).add(n.mul(6.0))).mul(keep(0.07).mul(0.04)).add(0.98).mul(float(0.97).add(mx_noise_float(p.mul(vec3(0.3, 40, 40))).mul(keep(0.025).mul(0.03))));
        base.mulAssign(tone.mul(grain).mul(oneMinus(max(seamZ, seamX).mul(0.55))));
      }],
      [3, () => {
        // woven fabric
        const w = cheap ? float(0) : sin(p.x.mul(160)).mul(sin(p.y.add(p.z).mul(160))).mul(keep(0.02));
        base.mulAssign(float(0.94).add(w.mul(0.05)).add(mx_noise_float(p.mul(2.5)).mul(0.05)));
      }],
      [4, () => {
        // grass
        const n = mx_noise_float(p.mul(vec3(0.35, 0.35, 0.35)));
        const fine = mx_noise_float(p.mul(9.0));
        base.mulAssign(vec3(float(0.85).add(n.mul(0.18)), float(0.9).add(n.mul(0.14)), float(0.86).add(n.mul(0.1))).mul(float(0.93).add(fine.mul(0.08))));
      }],
      [5, () => {
        // asphalt / concrete
        const n = mx_noise_float(p.mul(14.0));
        const big = mx_noise_float(p.mul(0.5));
        base.mulAssign(float(0.9).add(n.mul(0.1)).add(big.mul(0.06)));
      }],
      [6, () => {
        // bricks on a facade (x-y)
        const row = floor(p.y.div(0.22));
        const bx = p.x.add(p.z).div(0.48).add(row.mod(2).mul(0.5));
        const mortar = max(line(p.y, 0.22, 0.022, fw.y), line(p.x.add(p.z).add(row.mod(2).mul(0.24)), 0.48, 0.024, fw.x.add(fw.z)));
        const tone = float(0.86).add(hash(floor(bx).add(row.mul(31))).mul(0.24));
        base.assign(mix(base.mul(tone), vec3(0.85, 0.83, 0.8), mortar.mul(0.8)));
      }],
      [7, () => {
        // wall tiles (x-y)
        const g = max(line(p.x.add(p.z), 0.16, 0.008, fw.x.add(fw.z)), line(p.y, 0.16, 0.008, fw.y));
        base.assign(mix(base, base.mul(0.82), g));
      }],
      [8, () => {
        // pavers (x-z)
        const row = floor(p.z.div(0.6));
        const g = max(line(p.z, 0.6, 0.024, fw.z), line(p.x.add(row.mod(2).mul(0.3)), 0.6, 0.024, fw.x));
        const tone = float(0.92).add(hash(floor(p.x.div(0.6)).add(row.mul(13))).mul(0.12));
        base.assign(mix(base.mul(tone), base.mul(0.7), g));
      }],
      [9, () => {
        // checker floor (x-z)
        const c = fract(floor(p.x.div(0.45)).add(floor(p.z.div(0.45))).mul(0.5)).mul(2.0);
        base.assign(mix(base, base.mul(0.62), c));
      }],
      [10, () => {
        // foliage
        const n = mx_noise_float(p.mul(2.2));
        const n2 = mx_noise_float(p.mul(7.0));
        base.mulAssign(vec3(float(0.85).add(n.mul(0.2)), float(0.88).add(n.mul(0.18)), float(0.8).add(n.mul(0.1))).mul(float(0.9).add(n2.mul(0.12))));
      }],
      [11, () => {
        // water: still ripples
        const n = mx_noise_float(p.mul(vec3(0.9, 0.9, 2.2)));
        base.mulAssign(float(0.88).add(n.mul(0.16)));
      }],
      [12, () => {
        // striped wallpaper
        const s = smoothstep(0.45, 0.55, abs(fract(p.x.div(0.34)).sub(0.5)).mul(2.0));
        base.assign(mix(base, base.mul(0.9), s));
      }],
      [13, () => {
        // brushed metal
        base.mulAssign(float(0.94).add(mx_noise_float(p.mul(vec3(2, 60, 60))).mul(keep(0.02).mul(0.06))));
      }],
      [14, () => {
        // soil
        base.mulAssign(float(0.8).add(mx_noise_float(p.mul(10.0)).mul(0.25)));
      }],
      [15, () => {
        // fur
        base.mulAssign(float(0.92).add(mx_noise_float(p.mul(vec3(18, 34, 18))).mul(keep(0.03).mul(0.1))));
      }],
      [16, () => {
        // subway tiles on a wall (x-y): 20 x 10 cm, staggered rows, soft grey grout and a slight glaze variation
        const row = floor(p.y.div(0.1));
        const bx = p.x.add(p.z).div(0.2).add(row.mod(2).mul(0.5));
        const g = max(line(p.y, 0.1, 0.008, fw.y), line(p.x.add(p.z).add(row.mod(2).mul(0.1)), 0.2, 0.008, fw.x.add(fw.z)));
        const tone = float(0.96).add(hash(floor(bx).add(row.mul(29))).mul(0.05));
        base.assign(mix(base.mul(tone), base.mul(vec3(0.76, 0.77, 0.78)), g));
      }],
      [17, () => {
        // large porcelain floor tiles (x-z): 60 cm squares, thin grout, soft stone veining
        const tx = floor(p.x.div(0.6)), tz = floor(p.z.div(0.6));
        const g = max(line(p.x, 0.6, 0.007, fw.x), line(p.z, 0.6, 0.007, fw.z));
        const vein = mx_noise_float(p.mul(vec3(1.6, 1, 3.2)).add(hash(tx.add(tz.mul(7))).mul(9.0)));
        const tone = float(0.95).add(hash(tx.add(tz.mul(13))).mul(0.06)).add(vein.mul(0.035));
        base.assign(mix(base.mul(tone), base.mul(0.72), g));
      }],
      [18, () => {
        // well-kept lawn (x-z): mowing stripes, broad patches of fresher / drier grass, clover-dark spots and fine blades
        // (two noise lookups only: the uber shader has to stay light enough to compile fast on weak GPUs)
        const big = mx_noise_float(p.mul(vec3(0.16, 0.16, 0.16)));
        const mid = sin(p.x.mul(0.83).add(big.mul(4.0))).mul(sin(p.z.mul(0.71).sub(big.mul(3.0))));
        const fine = mx_noise_float(p.mul(vec3(7.0, 7.0, 14.0)));
        const stripe = smoothstep(-0.35, 0.35, sin(p.x.mul(2.85)).add(big.mul(0.4)));
        const dry = smoothstep(0.25, 0.85, big.add(mid.mul(0.35)));
        const lush = smoothstep(0.2, 0.7, mid.negate());
        const tint = mix(mix(vec3(1, 1, 1), vec3(1.16, 1.06, 0.62), dry.mul(0.55)), vec3(0.8, 0.9, 0.78), lush.mul(0.45));
        base.assign(base.mul(tint).mul(mix(float(0.9), float(1.07), stripe)).mul(float(0.9).add(fine.mul(keep(0.04).mul(0.11)))));
      }],
      [19, () => {
        // flagstone: weathered sandstone with darker veins, mineral speckles and a little lichen
        const n = mx_noise_float(p.mul(2.6));
        const v = abs(sin(dot(p, vec3(4.1, 9.3, 6.7)).add(n.mul(5.0))));
        // the 1.4 cm speckles fade out once they are sub-pixel (they would only sparkle)
        const sp = smoothstep(0.89, 0.91, hash(dot(floor(p.mul(70.0)) as any, vec3(1, 57, 113)) as any)).mul(keep(0.014));
        const lichen = smoothstep(0.3, 0.65, n.negate()).mul(hash(dot(floor(p.mul(9.0)) as any, vec3(7, 31, 3)) as any));
        const tone = float(0.86).add(n.mul(0.1)).sub(smoothstep(0.12, 0.0, v).mul(0.16));
        base.assign(mix(mix(base.mul(tone), base.mul(0.62), sp.mul(0.5)), vec3(0.55, 0.6, 0.42), lichen.mul(0.25)));
      }],
      [20, () => {
        // clipped hedge: clumps of small leaves (cells) with deep dark gaps between them and sunlit yellow-green tips
        // ridged value noise: its zero lines are the dark crevices between clumps (far cheaper than cellular noise)
        // 'low': without the noise the clumps would collapse into a regular grid of dark diamonds, so it keeps only the
        // tint, the broad variation and the average darkening of the gaps
        if (cheap) {
          const nb = sin(p.x.mul(1.3)).mul(sin(p.y.mul(1.1).add(p.z.mul(1.7))));
          base.assign(base.mul(vec3(1.12, 1.15, 0.9)).mul(float(0.84).add(nb.mul(0.12))));
          return;
        }
        const c = abs(mx_noise_float(p.mul(9.0)));
        // the leaf-scale ripple (about 5 cm) fades out with distance instead of turning into moiré
        const c2 = abs(sin(p.x.mul(61.0).add(c.mul(9.0))).mul(sin(p.y.mul(57.0).sub(c.mul(7.0)))).mul(sin(p.z.mul(53.0)))).mul(keep(0.05));
        const n = sin(p.x.mul(1.3)).mul(sin(p.y.mul(1.1).add(p.z.mul(1.7))));
        const gap = smoothstep(0.16, 0.0, c.mul(0.75).add(c2.mul(0.35)));
        const tip = smoothstep(0.3, 0.6, c2);
        base.assign(mix(base.mul(vec3(1.12, 1.15, 0.9)).mul(float(0.92).add(n.mul(0.12))), base.mul(0.32), gap).add(vec3(0.05, 0.07, 0.0).mul(tip)));
      }],
      [21, () => {
        // painted clapboard siding (x-y): 18 cm boards, each with a shadow line under its lap (averaged out once the
        // boards are only a few pixels tall, so a distant facade does not band)
        const f = fract(p.y.div(0.18));
        const lap = mix(float(0.97), mix(float(0.62), float(1.0), smoothstep(0.0, 0.14, f)), keep(0.03));
        base.assign(base.mul(lap).mul(float(0.97).add(hash(floor(p.y.div(0.18))).mul(0.05))));
      }],
      [22, () => {
        // bark: vertical furrows and plates
        const n = mx_noise_float(p.mul(vec3(9.0, 1.6, 9.0)));
        const f = abs(sin(p.x.add(p.z).mul(26.0).add(n.mul(3.0))));
        base.assign(base.mul(mix(float(0.55), float(1.08), smoothstep(0.0, 0.6, f))).mul(float(0.94).add(n.mul(0.08))));
      }],
    ];
    chain(id, branches, ids);
    return base;
  });
}

/** Roughness: the vertex value, glossier tiles / water and rougher plank seams (cheap: no noise). */
function patternRough(scale: number, ids: readonly number[]) {
  return Fn(() => {
    const id = (pbr() as any).z;
    const p = (positionLocal as any).mul(scale);
    const r = (pbr() as any).x.toVar();
    const branches: Branch[] = ([
      [2, () => r.addAssign(smoothstep(0.07, 0.0, fract(p.z.div(0.22))).mul(0.2))],
      [7, () => r.subAssign(0.2)],
      [9, () => r.subAssign(0.2)],
      [11, () => r.assign(0.08)],
      [16, () => r.subAssign(0.25)],
      [17, () => r.subAssign(0.12)],
      // lawn: the mowing stripes differ in sheen as well as in colour
      [18, () => r.addAssign(sin(p.x.mul(2.85)).mul(0.05))],
      [19, () => r.addAssign(hash(dot(floor(p.mul(3.0)) as any, vec3(1, 57, 113)) as any).mul(0.08))],
    ] as Branch[]).filter(([k]) => ids.includes(k));
    // only the listed ids change the value: each one is tested on its own range (the others keep the vertex value)
    let c: any = null;
    for (const [k, f] of branches) {
      const cond = id.greaterThan(k - 0.5).and(id.lessThan(k + 0.5));
      c = c ? c.ElseIf(cond, f) : If(cond, f);
    }
    return r;
  });
}

/**
 * Micro-relief height for the pattern (0..1, recessed = 0): the grout between tiles, brick mortar, paver joints, plank
 * seams, grass blades, bark/grain, weave, soil and fur. Fed to a bump node so the light catches real relief instead of
 * painted lines. Desktop only (mobile keeps the cheaper flat normals).
 */
function patternHeight(scale: number, ids: readonly number[]) {
  return Fn(() => {
    const id = (pbr() as any).z;
    const p = (positionLocal as any).mul(scale);
    const px = length(fwidth(p)).toVar();
    const h = float(0.5).toVar();
    const branches: Branch[] = [
      [0, () => {
        h.assign(0.5);
      }],
      [1, () => {
        h.assign(mx_noise_float(p.mul(vec3(0.5, 22, 22))).mul(0.5).add(0.5));
      }],
      [2, () => {
        const seamZ = smoothstep(0.0, 0.04, fract(p.z.div(0.18)));
        const along = p.x.add(hash(floor(p.z.div(0.18))).mul(5.0)).div(1.45);
        h.assign(seamZ.mul(smoothstep(0.0, 0.012, fract(along))).mul(0.85).add(mx_noise_float(p.mul(vec3(0.6, 4, 30))).mul(0.08)));
      }],
      [3, () => {
        h.assign(sin(p.x.mul(160)).mul(sin(p.y.add(p.z).mul(160))).mul(0.5).add(0.5));
      }],
      [4, () => {
        const blades = mx_noise_float(p.mul(vec3(26, 6, 26)));
        h.assign(blades.mul(0.5).add(0.5).add(mx_noise_float(p.mul(1.2)).mul(0.25)));
      }],
      [5, () => {
        h.assign(mx_noise_float(p.mul(28.0)).mul(0.5).add(0.5));
      }],
      [6, () => {
        const row = floor(p.y.div(0.22));
        const bx = p.x.add(p.z).div(0.48).add(row.mod(2).mul(0.5));
        const brick = smoothstep(0.08, 0.14, fract(p.y.div(0.22))).mul(smoothstep(0.03, 0.07, fract(bx)));
        h.assign(brick.mul(float(0.85).add(mx_noise_float(p.mul(18)).mul(0.15))));
      }],
      [7, () => {
        h.assign(smoothstep(0.03, 0.06, fract(p.x.add(p.z).div(0.16))).mul(smoothstep(0.03, 0.06, fract(p.y.div(0.16)))));
      }],
      [8, () => {
        const row = floor(p.z.div(0.6));
        const j = smoothstep(0.02, 0.06, fract(p.z.div(0.6))).mul(smoothstep(0.02, 0.06, fract(p.x.div(0.6).add(row.mod(2).mul(0.5)))));
        h.assign(j.mul(float(0.85).add(mx_noise_float(p.mul(9)).mul(0.15))));
      }],
      [9, () => {
        h.assign(0.5);
      }],
      [10, () => {
        h.assign(mx_noise_float(p.mul(9.0)).mul(0.5).add(0.5));
      }],
      [11, () => {
        h.assign(mx_noise_float(p.mul(vec3(2.5, 2.5, 5))).mul(0.5).add(0.5));
      }],
      [12, () => {
        h.assign(0.5);
      }],
      [13, () => {
        h.assign(mx_noise_float(p.mul(vec3(2, 90, 90))).mul(0.5).add(0.5));
      }],
      [14, () => {
        h.assign(mx_noise_float(p.mul(16.0)).mul(0.5).add(0.5));
      }],
      [15, () => {
        h.assign(mx_noise_float(p.mul(vec3(30, 60, 30))).mul(0.5).add(0.5));
      }],
      [16, () => {
        const row = floor(p.y.div(0.1));
        const bx = p.x.add(p.z).div(0.2).add(row.mod(2).mul(0.5));
        h.assign(smoothstep(0.05, 0.11, fract(p.y.div(0.1))).mul(smoothstep(0.025, 0.055, fract(bx))));
      }],
      [17, () => {
        h.assign(smoothstep(0.004, 0.014, fract(p.x.div(0.6))).mul(smoothstep(0.004, 0.014, fract(p.z.div(0.6)))));
      }],
      [18, () => {
        // lawn: thatch of blades lying the way the mower went, over a gentle unevenness
        h.assign(mx_noise_float(p.mul(vec3(34, 10, 11))).mul(0.5).add(0.5));
      }],
      [19, () => {
        const n = mx_noise_float(p.mul(2.6));
        const v = abs(sin(dot(p, vec3(4.1, 9.3, 6.7)).add(n.mul(5.0))));
        h.assign(smoothstep(0.0, 0.14, v).mul(0.6).add(hash(dot(floor(p.mul(60.0)) as any, vec3(1, 57, 113)) as any).mul(0.15)).add(n.mul(0.25)));
      }],
      [20, () => {
        const c = abs(mx_noise_float(p.mul(9.0)));
        h.assign(smoothstep(0.0, 0.35, c).mul(0.7).add(abs(sin(p.x.mul(61.0).add(c.mul(9.0))).mul(sin(p.y.mul(57.0).sub(c.mul(7.0))))).mul(0.5)));
      }],
      [21, () => {
        h.assign(smoothstep(0.0, 0.14, fract(p.y.div(0.18))).mul(fract(p.y.div(0.18)).mul(0.3).add(0.7)));
      }],
      [22, () => {
        h.assign(smoothstep(0.0, 0.6, abs(sin(p.x.add(p.z).mul(26.0).add(mx_noise_float(p.mul(vec3(9.0, 1.6, 9.0))).mul(3.0))))));
      }],
    ];
    chain(id, branches, ids);
    // sub-pixel relief (weave, brushed metal, fur, wood pores) would only sparkle: flatten it with distance
    const fineIds = [1, 3, 13, 15].filter((k) => ids.includes(k));
    if (!fineIds.length) return h;
    let fine: any = null;
    for (const k of fineIds) {
      const c = id.greaterThan(k - 0.5).and(id.lessThan(k + 0.5));
      fine = fine ? fine.or(c) : c;
    }
    const k = clamp(float(0.03).div(px.mul(3.0).add(1e-5)).sub(1.0), 0, 1);
    return mix(float(0.5), h, fine.select(k, float(1)));
  });
}

/**
 * Soft occlusion where the room's planes meet: the floor darkens along the walls, the walls along the floor and in
 * the corners, and the wall fades a little towards the ceiling (the light comes from the room, not from above).
 * It is analytic (no extra pass), so phones get it too. `on` is 0 outdoors; set per scene by the engine.
 */
export const roomU = { wallZ: uniform(0), side: uniform(5), on: uniform(0) };
function roomOcclusion() {
  return Fn(() => {
    const p = positionWorld as any;
    const fall = (d: any) => exp(max(d, 0).div(0.42).negate());
    const fy = fall(p.y), fz = fall(p.z.sub(roomU.wallZ)), fx = fall(roomU.side.sub(abs(p.x)));
    const corner = fy.mul(fz).add(fy.mul(fx)).add(fz.mul(fx)).add(fx.mul(fy).mul(fz).mul(0.5));
    const top = smoothstep(1.7, 3.8, p.y).mul(fz).mul(0.14);
    return oneMinus(clamp(corner.mul(0.36).add(top), 0, 0.45).mul(roomU.on));
  })();
}

/**
 * Opaque PBR material for merged geometry. `scale` converts local units to pattern units (1 for the static scene in
 * metres; objects are modelled 1 unit tall). `opacity` (uniform) is used by the fading container fronts.
 */
export function uberMaterial(opts: { scale?: number; lite?: boolean; cheap?: boolean; bump?: number; room?: boolean; opacity?: UniformNode<'float', number>; ids?: readonly number[] } = {}) {
  const m = new MeshStandardNodeMaterial();
  const sc = opts.scale ?? 1;
  const ids = opts.ids ?? BASE_PATTERNS;
  if (opts.bump && !opts.lite && !opts.cheap) m.normalNode = bumpMap(patternHeight(sc, ids)(), float(opts.bump));
  const base = opts.lite ? col() : patternColor(sc, ids, !!opts.cheap)();
  m.colorNode = opts.room ? (base as any).mul(roomOcclusion()) : base;
  m.roughnessNode = clamp(opts.lite ? (pbr() as any).x : patternRough(sc, ids)(), 0.04, 1);
  // 'low' has no environment map: a metal would only mirror black, so it reads as satin paint there
  m.metalnessNode = opts.cheap ? (pbr() as any).y.mul(0.3) : (pbr() as any).y;
  if (opts.opacity) {
    m.transparent = true;
    m.opacityNode = opts.opacity;
    m.side = DoubleSide;
  }
  return m;
}

/**
 * Soft sun shadows for the higher tiers: `taps` hardware-filtered (2x2 PCF each) depth comparisons on a Vogel disk,
 * rotated per pixel by interleaved gradient noise, over `shadow.radius` texels. Twelve to sixteen taps give a smooth
 * penumbra without the grain of the 5-tap default (used on 'medium').
 */
export function softShadowFilter(taps: number) {
  return Fn(({ depthTexture, shadowCoord, shadow }: { depthTexture: any; shadowCoord: any; shadow: any }) => {
    const size = reference('mapSize', 'vec2', shadow);
    const radius = reference('radius', 'float', shadow);
    const r = vec2(radius, radius).div(size);
    const phi = interleavedGradientNoise(screenCoordinate.xy).mul(6.28318530718);
    let sum: any = float(0);
    for (let i = 0; i < taps; i++) {
      const o = (vogelDiskSample(float(i) as any, float(taps) as any, phi) as any).mul(r);
      sum = sum.add((texture(depthTexture, shadowCoord.xy.add(o)) as any).compare(shadowCoord.z));
    }
    return sum.mul(1 / taps);
  });
}

/** Unlit vertex-coloured material (lamp bulbs, screens, the sky seen through windows). */
export function glowMaterial() {
  const m = new MeshBasicNodeMaterial();
  m.colorNode = col();
  return m;
}

/** Window glass: tinted, more opaque at grazing angles (Fresnel), picks up the environment reflection. */
export function glassMaterial() {
  const m = new MeshStandardNodeMaterial();
  m.transparent = true;
  m.depthWrite = false;
  m.side = DoubleSide;
  m.colorNode = col();
  m.roughnessNode = float(0.05);
  m.metalnessNode = float(0.1);
  const fres = pow(oneMinus(clamp(abs(dot(normalView, positionViewDirection)), 0, 1)), 3);
  m.opacityNode = float(0.22).add(fres.mul(0.5));
  return m;
}

/** Soft contact shadow under things (a radial falloff on a quad); `strength` fades it while an object is lifted. */
export function blobMaterial(strength: UniformNode<'float', number> | number) {
  const m = new MeshBasicNodeMaterial();
  m.transparent = true;
  m.depthWrite = false;
  m.colorNode = vec3(0.05, 0.04, 0.06);
  const d = length((uv() as any).mul(2).sub(1));
  m.opacityNode = oneMinus(smoothstep(0.15, 1.0, d)).mul(typeof strength === 'number' ? float(strength) : strength);
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  m.polygonOffsetUnits = -2;
  return m;
}

/** Outline shell (inverted hull grown along the normals) for the selected / pulsing object. */
export function haloMaterial(color: UniformNode<'color', unknown>, width: UniformNode<'float', number>, alpha: UniformNode<'float', number>) {
  const m = new MeshBasicNodeMaterial();
  m.side = BackSide;
  m.transparent = true;
  m.depthWrite = false;
  m.positionNode = (positionLocal as any).add((normalLocal as any).mul(width));
  m.colorNode = color;
  m.opacityNode = alpha;
  return m;
}

/**
 * X-ray: the parts of a loose object hidden behind furniture show as a soft, smooth silhouette (brighter at the rim)
 * so it can still be found. It stays in the opaque pass (transparent false, so its renderOrder puts it BEFORE the
 * object itself and it only shows where the scene hides the object) but blends smoothly: no dithering, no "static".
 */
export function ghostMaterial(color: UniformNode<'color', unknown>) {
  const m = new MeshBasicNodeMaterial();
  m.depthWrite = false;
  m.depthFunc = GreaterDepth;
  m.transparent = false;
  m.blending = CustomBlending;
  m.blendSrc = SrcAlphaFactor;
  m.blendDst = OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = ZeroFactor;
  m.blendDstAlpha = OneFactor;
  const fres = pow(oneMinus(clamp(abs(dot(normalView, positionViewDirection)), 0, 1)), 2);
  m.colorNode = color;
  m.opacityNode = fres.mul(0.5).add(0.2);
  return m;
}

export { uniform };
