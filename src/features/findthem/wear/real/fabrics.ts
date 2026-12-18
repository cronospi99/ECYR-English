/**
 * Materiales de tela para las prendas 3D de Wear Them! (nodos TSL, WebGPU con respaldo WebGL2).
 *
 * Las prendas no tienen UV: el dibujo de la tela (punto de lana, sarga del jean, trama del sombrero de paja…)
 * se calcula con la posición de reposo de cada vértice (`bind`, metros), así no se estira al animar. El atributo
 * `edge` (metros hasta el dobladillo) da las costuras de remate y los puños de canalé. Cada material tiene su
 * propio color. La prenda aparece al instante (sin fundidos), como en un probador real.
 */
import * as T from 'three/webgpu';
import {
  abs, atan, attribute, bumpMap, clamp, float, fract, mix, mx_fractal_noise_float, mx_noise_float, positionLocal,
  select, sin, smoothstep, step, texture, uniform, vec2, vec3,
} from 'three/tsl';
import type { Detail, Fabric } from './outfit3d';

// Los tipos de TSL cambian de clase en cada operación (ConstNode → OperatorNode…): aquí se trata todo como nodo.
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
type V3 = any;

export interface FabricOpts {
  fabric: Fabric;
  color: number;
  detail?: Detail;
  /** Pieza sin piel (bolso, paraguas): usa la posición local en vez de `bind`. */
  hang?: boolean;
  /** Medidas del cuerpo para botonera y cremallera (z del pecho, altura de cadera y de cuello). */
  body: { frontZ: number; hipY: number; neckY: number; waistY: number; /** z de la puntera y del talón (paneles del tenis) */ toeZ?: number; heelZ?: number };
  /** Muestras de la textura del cuerpo para el tono de piel. */
  skin?: { map: T.Texture; uvs: [number, number][] } | null;
}

export interface FabricMaterial {
  material: T.MeshPhysicalNodeMaterial;
  color: { value: T.Color };
  /** 0 = invisible, 1 = entera (el borde que se teje brilla un poco). */
  progress: { value: number };
}

/** smoothstep que acepta bordes al revés (a > b = baja de 1 a 0); WGSL/GLSL no definen smoothstep con low >= high. */
const ss = (a: number, b: number, x: N): N => (a > b ? float(1).sub(smoothstep(b, a, x)) : smoothstep(a, b, x));

const lin = (hex: number) => new T.Color().setHex(hex, T.SRGBColorSpace);

/** Rugosidad, brillo de tela (sheen) y otros valores por tipo. */
const LOOK: Record<Fabric, { rough: number; sheen?: number; sheenRough?: number; metal?: number; clear?: number; clearRough?: number; bump?: number }> = {
  cotton: { rough: 0.86, sheen: 0.55, sheenRough: 0.55, bump: 0.6 },
  knit: { rough: 0.95, sheen: 0.9, sheenRough: 0.5, bump: 1.4 },
  denim: { rough: 0.88, sheen: 0.35, sheenRough: 0.6, bump: 1 },
  twill: { rough: 0.8, sheen: 0.45, sheenRough: 0.5, bump: 0.6 },
  wool: { rough: 0.97, sheen: 1, sheenRough: 0.6, bump: 1 },
  nylon: { rough: 0.34, sheen: 0.2, sheenRough: 0.3, clear: 0.25, clearRough: 0.35, bump: 0.3 },
  rain: { rough: 0.22, clear: 0.9, clearRough: 0.12, bump: 0.2 },
  leather: { rough: 0.42, clear: 0.35, clearRough: 0.3, bump: 0.5 },
  suede: { rough: 1, sheen: 0.35, sheenRough: 0.8, bump: 0.8 },
  boot: { rough: 0.5, clear: 0.22, clearRough: 0.38, bump: 0.6 },
  sneaker: { rough: 0.6, sheen: 0.3, sheenRough: 0.5, bump: 0.6 },
  sole: { rough: 0.85, bump: 0.6 },
  rubber: { rough: 0.8, bump: 0.3 },
  fur: { rough: 1, sheen: 1, sheenRough: 0.8, bump: 2.2 },
  straw: { rough: 0.78, sheen: 0.3, bump: 1.6 },
  gold: { rough: 0.22, metal: 1 },
  silver: { rough: 0.2, metal: 1 },
  plastic: { rough: 0.3, clear: 0.6, clearRough: 0.1 },
  lens: { rough: 0.04, metal: 0.25, clear: 1, clearRough: 0.02 },
  glass: { rough: 0.02, clear: 1, clearRough: 0.02 },
  skin: { rough: 0.55, sheen: 0.25, sheenRough: 0.4, bump: 0.15 },
  silk: { rough: 0.32, sheen: 1, sheenRough: 0.28, bump: 0.2 },
  canvas: { rough: 0.84, sheen: 0.4, sheenRough: 0.5, bump: 0.7 },
};

const CLOTH: ReadonlySet<Fabric> = new Set(['cotton', 'knit', 'denim', 'twill', 'wool', 'nylon', 'rain', 'silk', 'canvas', 'suede']);

export function makeFabric(o: FabricOpts): FabricMaterial {
  const look = LOOK[o.fabric];
  const m = new T.MeshPhysicalNodeMaterial();
  m.name = `wear-${o.fabric}`;
  const colorU = uniform(lin(o.color));
  const progU = uniform(1);
  const p = (o.hang ? positionLocal : attribute('bind', 'vec3')) as unknown as V3;
  const e = (o.hang ? float(1) : attribute('edge', 'float')) as unknown as N;
  const d = o.detail ?? {};
  const { frontZ, hipY, neckY } = o.body;
  const front = step(float(frontZ), p.z) as N;
  // columnas que rodean el cuerpo (no dependen del lado): x + z da un patrón continuo por delante y por detrás
  const around = p.x.add(p.z.mul(0.85)) as N;

  let base: V3 = colorU as unknown as V3;
  let height: N = float(0);
  let rough: N = float(look.rough);
  let metal: N = float(look.metal ?? 0);
  // mezcla de color suave (tintado irregular de la tela)
  const mottle = mx_noise_float(p.mul(38)) as N;

  switch (o.fabric) {
    case 'cotton': case 'canvas': {
      height = mx_noise_float(p.mul(vec3(140, 260, 140))).mul(0.35) as N;
      base = base.mul(float(1).add(mottle.mul(0.05))) as V3;
      break;
    }
    case 'knit': {
      if (d.ribAll) {
        // gorro de canalé: columnas verticales alrededor de la cabeza (por ángulo, iguales por todos los lados)
        const ang = atan(p.x.sub(d.ribAll[0]), p.z.sub(d.ribAll[1])) as N;
        const rib = sin(ang.mul(110)) as N;
        const stitch = sin(p.y.mul(1100)).abs() as N;
        height = rib.mul(0.9).add(stitch.mul(0.25)) as N;
        base = base.mul(float(0.84).add(rib.mul(0.5).add(0.5).mul(0.18)).add(mottle.mul(0.04))) as V3;
        break;
      }
      // punto jersey: filas de "V" (cadenetas) en columnas
      const col = fract(around.mul(240)).sub(0.5).abs() as N;
      const row = sin(p.y.mul(950).add(col.mul(5.5))) as N;
      height = row.abs().mul(0.6).add(col.mul(0.6)) as N;
      base = base.mul(float(0.92).add(row.abs().mul(0.12)).add(mottle.mul(0.04))) as V3;
      break;
    }
    case 'denim': {
      // sarga 3/1 en diagonal, trama clara que asoma y desgaste en relieves
      const tw = fract(p.y.add(around.mul(0.75)).mul(230)) as N;
      const weft = ss(0.62, 0.9, tw) as N;
      const wear = clamp(mx_fractal_noise_float(p.mul(9)).mul(0.9).add(0.15), 0, 1) as N;
      base = mix(base.mul(0.86), base.mul(1.35).add(vec3(0.05, 0.06, 0.08)), weft.mul(0.45).add(wear.mul(0.18))) as V3;
      height = tw.mul(0.6).add(mx_noise_float(p.mul(300)).mul(0.25)) as N;
      break;
    }
    case 'twill': {
      const tw = fract(p.y.sub(around.mul(0.7)).mul(260)) as N;
      height = tw.mul(0.5) as N;
      base = base.mul(float(0.95).add(tw.mul(0.07)).add(mottle.mul(0.04))) as V3;
      break;
    }
    case 'wool': {
      const fuzz = mx_fractal_noise_float(p.mul(180)) as N;
      height = fuzz.mul(0.8).add(sin(p.y.add(around).mul(700)).mul(0.15)) as N;
      base = base.mul(float(0.94).add(fuzz.mul(0.1)).add(mottle.mul(0.05))) as V3;
      break;
    }
    case 'nylon': {
      height = mx_noise_float(p.mul(160)).mul(0.25) as N;
      // costuras del acolchado: cada 8,5 cm en el tronco
      if (d.quilt) {
        const s = abs(fract(p.y.div(0.085)).sub(0.5)) as N;
        const seam = ss(0.48, 0.5, s) as N;
        base = base.mul(float(1).sub(seam.mul(0.35))) as V3;
        height = height.sub(seam.mul(1.5)) as N;
      }
      break;
    }
    case 'rain': {
      height = mx_noise_float(p.mul(90)).mul(0.15) as N;
      break;
    }
    case 'leather': case 'boot': {
      const grain = mx_fractal_noise_float(p.mul(160)) as N;
      height = grain.mul(0.5) as N;
      rough = rough.add(grain.mul(0.12)) as N;
      base = base.mul(float(0.92).add(grain.mul(0.1)).add(mottle.mul(0.08))) as V3;
      break;
    }
    case 'suede': {
      const nap = mx_fractal_noise_float(p.mul(200)) as N;
      height = nap.mul(0.6) as N;
      base = base.mul(float(0.9).add(nap.mul(0.14))) as V3;
      break;
    }
    case 'sneaker': {
      // suela de goma (borde inferior), puntera y malla del empeine
      const sole = ss(0.034, 0.028, p.y) as N;
      const mesh = sin(p.x.mul(900)).mul(sin(p.z.mul(900))).abs() as N;
      const stripe = ss(0.004, 0.002, abs(p.y.sub(0.05).sub(p.z.mul(0.25)))) as N;
      base = mix(mix(base, base.mul(0.82), mesh.mul(0.25)), vec3(0.86, 0.85, 0.82), sole) as V3;
      base = mix(base, vec3(0.06, 0.18, 0.42), stripe.mul(float(1).sub(sole))) as V3;
      height = mesh.mul(0.5).sub(sole.mul(0.3)) as N;
      if (o.body.toeZ !== undefined && o.body.heelZ !== undefined) {
        // puntera de piel lisa (gris claro) y contrafuerte del talón (azul marino), con su pespunte
        const tz = o.body.toeZ - 0.055, hz = o.body.heelZ + 0.06;
        const toe = ss(tz - 0.003, tz + 0.003, p.z).mul(float(1).sub(sole)) as N;
        const heel = ss(hz + 0.003, hz - 0.003, p.z).mul(float(1).sub(sole)) as N;
        const seam = ss(0.0014, 0.0005, abs(p.z.sub(tz - 0.004))).add(ss(0.0014, 0.0005, abs(p.z.sub(hz + 0.004)))).mul(float(1).sub(sole)) as N;
        base = mix(base, vec3(0.8, 0.8, 0.79), toe) as V3;
        base = mix(base, vec3(0.08, 0.13, 0.27), heel) as V3;
        base = base.mul(float(1).sub(seam.mul(0.35))) as V3;
        height = mix(height, float(0.1), toe.add(heel).min(1)).sub(seam.mul(0.6)) as N;
        rough = mix(rough, float(0.45), toe.add(heel).min(1)) as N;
      }
      rough = mix(rough, float(0.85), sole) as N;
      break;
    }
    case 'sole': case 'rubber': {
      // canto de goma más oscuro abajo (la suela que pisa), una ranura a media altura y dibujo en la pisada
      const outsole = ss(0.009, 0.006, p.y) as N;
      const groove = ss(0.0012, 0.0004, abs(p.y.sub(0.015))) as N;
      const tread = sin(p.z.mul(500)).abs().mul(outsole) as N;
      base = mix(base, base.mul(0.42).add(vec3(0.05, 0.045, 0.04)), outsole.mul(0.85)) as V3;
      base = base.mul(float(1).sub(groove.mul(0.25))) as V3;
      height = tread.mul(0.6).sub(groove.mul(0.8)) as N;
      break;
    }
    case 'fur': {
      const strands = mx_fractal_noise_float(p.mul(vec3(260, 520, 260))) as N;
      height = strands as N;
      base = base.mul(float(0.85).add(strands.mul(0.25))) as V3;
      break;
    }
    case 'straw': {
      // trama de paja: dos direcciones que se cruzan
      const a = sin(around.mul(820)) as N, b = sin(p.y.mul(820).add(around.mul(80))) as N;
      const weave = select(a.mul(b).greaterThan(0), a.abs(), b.abs()) as unknown as N;
      height = weave.mul(0.8) as N;
      base = base.mul(float(0.82).add(weave.mul(0.22)).add(mx_noise_float(p.mul(60)).mul(0.08))) as V3;
      break;
    }
    case 'silk': {
      height = mx_noise_float(p.mul(120)).mul(0.1) as N;
      if (d.stripe) {
        // corbata: franjas en diagonal
        const st = ss(0.42, 0.5, abs(fract(p.y.add(p.x.mul(1.2)).mul(28)).sub(0.5))) as N;
        base = mix(base, base.mul(0.55).add(vec3(0.25, 0.22, 0.16)), st.mul(0.6)) as V3;
      }
      break;
    }
    case 'skin': {
      if (o.skin?.map && o.skin.uvs.length) {
        let acc: V3 = vec3(0, 0, 0) as V3;
        for (const [u, v] of o.skin.uvs) acc = acc.add(texture(o.skin.map, vec2(u, v)).level(float(4)).rgb) as V3;
        base = acc.div(o.skin.uvs.length) as V3;
      }
      height = mx_noise_float(p.mul(200)).mul(0.2) as N;
      break;
    }
    default: break;
  }

  // ── detalles ──
  if (d.rib && !d.ribAll) {
    // puños, cintura y cuello de canalé: columnas en relieve cerca del borde
    const ribZone = ss(0.05, 0.035, e) as N;
    const ribs = sin(around.mul(1300)).abs() as N;
    height = mix(height, ribs.mul(1.2), ribZone) as N;
    base = base.mul(float(1).sub(ribZone.mul(0.05))) as V3;
  }
  if (CLOTH.has(o.fabric) && !o.hang) {
    // pespunte del dobladillo: línea de puntadas a 1 cm del borde
    const stitchLine = ss(0.0018, 0.0006, abs(e.sub(0.011))) as N;
    const dash = step(0.45, fract(p.x.add(p.y).add(p.z).mul(220))) as N;
    const thread = d.jeans ? vec3(0.75, 0.48, 0.16) : base.mul(0.72);
    base = mix(base, thread as V3, stitchLine.mul(dash).mul(0.9)) as V3;
    height = height.sub(stitchLine.mul(0.6)) as N;
    // doblez del dobladillo: banda algo más clara y abultada
    const hem = ss(0.02, 0.012, e) as N;
    height = height.add(hem.mul(0.3)) as N;
  }
  if (d.placket) {
    const band = ss(0.016, 0.013, abs(p.x)).mul(front).mul(step(hipY - 0.25, p.y)) as N;
    const edgeL = ss(0.0018, 0.0006, abs(abs(p.x).sub(0.0145))).mul(front) as N;
    height = height.add(band.mul(0.5)).sub(edgeL.mul(0.8)) as N;
    base = base.mul(float(1).sub(edgeL.mul(0.25))) as V3;
  }
  if (d.buttons || d.snaps) {
    const gap = d.snaps ? 0.11 : 0.085;
    const by = fract(p.y.div(gap).add(0.5)).sub(0.5).mul(gap) as N;
    const dist = vec2(p.x, by).length() as N;
    const r = d.snaps ? 0.0075 : 0.0058;
    const btn = ss(r, r - 0.0012, dist).mul(front).mul(step(hipY - 0.2, p.y)).mul(step(p.y, neckY - 0.06)) as N;
    const ring = ss(0.0012, 0.0, abs(dist.sub(r * 0.55))).mul(btn) as N;
    const btnColor = d.snaps ? vec3(0.7, 0.72, 0.75) : base.mul(0.45).add(vec3(0.12, 0.1, 0.08));
    base = mix(base, btnColor as V3, btn) as V3;
    height = height.add(btn.mul(1.4)).sub(ring.mul(0.8)) as N;
    rough = mix(rough, float(d.snaps ? 0.25 : 0.35), btn) as N;
    if (d.snaps) metal = mix(metal, float(1), btn) as N;
  }
  if (d.zipper) {
    const z = ss(0.0055, 0.004, abs(p.x)).mul(front).mul(step(hipY - 0.2, p.y)) as N;
    const teeth = step(0.5, fract(p.y.mul(240))) as N;
    base = mix(base, mix(vec3(0.55, 0.56, 0.58), vec3(0.32, 0.33, 0.35), teeth), z) as V3;
    metal = mix(metal, float(1), z) as N;
    rough = mix(rough, float(0.3), z) as N;
    height = height.add(z.mul(teeth.mul(0.8).add(0.6))) as N;
  }
  if (d.pocket) {
    // bolsillo canguro de la sudadera: contorno cosido
    const inY = step(hipY + 0.02, p.y).mul(step(p.y, hipY + 0.17)) as N;
    const outline = ss(0.0025, 0.001, abs(abs(p.x).sub(float(0.14).sub(p.y.sub(hipY).mul(0.25))))).mul(inY).mul(front) as N;
    const top = ss(0.0025, 0.001, abs(p.y.sub(hipY + 0.17))).mul(step(abs(p.x), 0.1)).mul(front) as N;
    const seam = clamp(outline.add(top), 0, 1) as N;
    base = base.mul(float(1).sub(seam.mul(0.22))) as V3;
    height = height.sub(seam.mul(0.8)) as N;
  }
  if (d.jeans) {
    // costura lateral exterior doble (naranja) y bolsillos traseros no: solo la costura lateral
    const side = ss(0.003, 0.0012, abs(abs(p.z.sub(frontZ - 0.04)).sub(0.0))).mul(step(0.12, abs(p.x))) as N;
    base = mix(base, vec3(0.7, 0.45, 0.16), side.mul(0.5)) as V3;
  }
  if (d.furTop) {
    const fz = ss(d.furTop, d.furTop - 0.008, e) as N;
    const strands = mx_fractal_noise_float(p.mul(vec3(300, 600, 300))) as N;
    base = mix(base, vec3(0.86, 0.8, 0.7).mul(float(0.85).add(strands.mul(0.25))), fz) as V3;
    height = mix(height, strands.mul(2), fz) as N;
    rough = mix(rough, float(1), fz) as N;
  }

  m.colorNode = base;
  m.roughnessNode = clamp(rough, 0.02, 1);
  m.metalnessNode = metal;
  if (look.bump) m.normalNode = bumpMap(height.mul(look.bump * 0.0006), float(1));
  if (look.sheen) {
    m.sheen = look.sheen;
    m.sheenRoughness = look.sheenRough ?? 0.5;
    m.sheenNode = mix(base, vec3(1, 1, 1), 0.35).mul(look.sheen);
  }
  if (look.clear) { m.clearcoat = look.clear; m.clearcoatRoughness = look.clearRough ?? 0.1; }
  if (o.fabric === 'lens' || o.fabric === 'glass') {
    m.transparent = true;
    m.depthWrite = false;
    m.opacity = o.fabric === 'lens' ? 0.88 : 0.14;
    m.side = T.DoubleSide;
  }
  if (o.fabric === 'straw' || o.fabric === 'canvas' || o.fabric === 'silk') m.side = T.DoubleSide;

  return { material: m, color: colorU as unknown as { value: T.Color }, progress: progU as unknown as { value: number } };
}
