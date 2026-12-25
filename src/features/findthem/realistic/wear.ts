/**
 * Find Them! realista · modo apariencia: gorros y gafas de Wear Them! puestos sobre la gente de la multitud.
 *
 * Usa las mismas piezas 3D (outfit3d.ts → headWear) y las mismas telas (fabrics.ts) que Wear Them!. Las
 * geometrías se calculan una vez por personaje (rígidas, colgadas del hueso de la cabeza) y se comparten entre
 * todas sus copias; los materiales se comparten por personaje, tela y color. Bajo un gorro, el pelo de esa
 * persona se aplasta (copia propia de la geometría del pelo, como en Wear Them!). Sin sombra: son piezas chicas.
 */
import * as T from 'three/webgpu';
import { ROCKETBOX_CATALOG, type Character, type CharacterLibrary } from '@/lib/characters';
import { indexBody, section, type BodyIndex } from '@/lib/characters/garments';
import { disposeBody, headWear } from '../wear/real/outfit3d';
import { makeFabric, type FabricMaterial } from '../wear/real/fabrics';
import type { BodyMeasure, Look } from './looks';

type Marks = { frontZ: number; hipY: number; neckY: number; waistY: number };
interface Body { index: BodyIndex; marks: Marks; lod: 0 | 1 }

/** Malla de cuerpo o pelo de un modelo, del LOD pedido (el pelo va en un material propio "<id>_hair"). */
function findMesh(root: T.Object3D, part: 'body' | 'hair', lod: 0 | 1): T.SkinnedMesh | null {
  let out: T.SkinnedMesh | null = null;
  const re = new RegExp(`_LOD${lod}`);
  root.traverse((x) => {
    const m = x as T.SkinnedMesh;
    if (out || !m.isSkinnedMesh) return;
    if (re.test(m.name + (m.parent?.name ?? '')) && new RegExp(`_${part}`).test((m.material as T.Material).name)) out = m;
  });
  return out;
}

/**
 * Medio ancho más medio fondo (m) del tronco a una altura: el corte de verdad de la malla con ese plano. Mirar solo
 * los vértices cercanos fallaba en las ropas con triángulos largos (batas, trajes, chaquetas): a esa altura casi no
 * hay vértices, la cintura salía de la mitad o de cero, y a esa persona se la ensanchaba hasta 2,7 veces.
 */
function girth(b: BodyIndex, y: number): number | null {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const { pos, index, armS } = b;
  for (let t = 0; t < index.length; t += 3) {
    const v = [index[t]!, index[t + 1]!, index[t + 2]!] as const;
    if (v.some((i) => armS[i]! > -0.5)) continue;
    for (let e = 0; e < 3; e++) {
      const p = v[e]! * 3, q = v[(e + 1) % 3]! * 3, py = pos[p + 1]!, qy = pos[q + 1]!;
      if (py > y === qy > y) continue;
      const k = (y - py) / (qy - py), x = pos[p]! + (pos[q]! - pos[p]!) * k, z = pos[p + 2]! + (pos[q + 2]! - pos[p + 2]!) * k;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
  }
  return maxX > minX ? (maxX - minX + maxZ - minZ) / 2 : null;
}

export class LookWear {
  private bodies = new Map<string, Body | null>();
  private mats = new Map<string, FabricMaterial>();
  /** Copias de pelo aplastado (por persona) de este mapa. */
  private hairs: T.BufferGeometry[] = [];
  /** Piezas puestas en el mapa actual. */
  pieces = 0;

  private medians = new Map<'f' | 'm', BodyMeasure | null>();

  constructor(private lib: CharacterLibrary) {}

  private body(c: Character): Body | null { return this.bodyOf(c.id); }

  private bodyOf(id: string): Body | null {
    if (this.bodies.has(id)) return this.bodies.get(id)!;
    let b: Body | null = null;
    try {
      const tpl = this.lib.template(id)?.scene;
      if (!tpl) throw new Error('sin plantilla');
      const lod: 0 | 1 = findMesh(tpl, 'body', 0) ? 0 : 1;
      const body = findMesh(tpl, 'body', lod);
      if (body) {
        const index = indexBody(id, body, findMesh(tpl, 'hair', lod));
        const m = index.marks;
        b = { index, lod, marks: { frontZ: section(index, m.chestY, 0.03, false).cz, hipY: m.hipY, neckY: m.neckY, waistY: m.waistY } };
      }
    } catch (e) {
      console.warn('[find-them] no se pudo medir el cuerpo de', id, e);
    }
    this.bodies.set(id, b);
    return b;
  }

  /**
   * Altura (m) y ancho de cintura relativo a la altura de esta persona, ya con su talla puesta. Para decir quién es
   * "tall", "short", "slim" o "heavy" comparando con los demás (looks.ts → classifyBodies).
   */
  measure(c: Character): BodyMeasure | null {
    const m = this.baseMeasure(c.id);
    return m && { height: m.height * c.heightScale, width: m.width * c.widthScale };
  }

  /** Medidas del cuerpo base de un personaje (sin talla puesta). */
  baseMeasure(id: string): BodyMeasure | null {
    const b = this.bodyOf(id);
    if (!b) return null;
    const m = b.index.marks;
    if (!(m.height > 0.5)) return null;
    const w = girth(b.index, m.waistY);
    return w === null ? null : { height: m.height, width: w / m.height };
  }

  /** Mediana de altura y ancho de los adultos de un género (todos los del catálogo, oficios incluidos). */
  median(g: 'f' | 'm'): BodyMeasure | null {
    if (this.medians.has(g)) return this.medians.get(g)!;
    const ms = ROCKETBOX_CATALOG.filter((c) => !c.child && c.gender === g).map((c) => this.baseMeasure(c.id)).filter((m): m is BodyMeasure => !!m);
    const med = (xs: number[]) => { const v = [...xs].sort((p, q) => p - q); return v[Math.floor(v.length / 2)]!; };
    const out = ms.length >= 3 ? { height: med(ms.map((m) => m.height)), width: med(ms.map((m) => m.width)) } : null;
    this.medians.set(g, out);
    return out;
  }

  /** Pone el gorro y las gafas de `look` a esta persona. Devuelve cuántas piezas se agregaron. */
  apply(c: Character, look: Look): number {
    const hat = look.hat && look.hat !== 'own' ? look.hat : 'none';
    if (hat === 'none' && look.glasses === 'none') return 0;
    const b = this.body(c);
    if (!b) return 0;
    const parts = headWear(b.index, { hat, hatColor: look.hatColor, glasses: look.glasses });
    const body = findMesh(c.model, 'body', b.lod);
    if (!body || !parts.length) return 0;
    let n = 0;
    for (const part of parts) {
      if (part.hang) continue; // la cabeza no lleva piezas colgadas de la mano
      const key = `${c.id}|${part.fabric}|${part.color}|${JSON.stringify(part.detail ?? {})}`;
      let fm = this.mats.get(key);
      if (!fm) {
        fm = makeFabric({ fabric: part.fabric, color: part.color, detail: part.detail, body: b.marks });
        this.mats.set(key, fm);
      }
      const sm = new T.SkinnedMesh(part.geo, fm.material);
      sm.name = `look:${part.fabric}`;
      sm.position.copy(body.position); sm.quaternion.copy(body.quaternion); sm.scale.copy(body.scale);
      body.parent!.add(sm);
      sm.bind(body.skeleton, body.bindMatrix);
      sm.frustumCulled = false; // el personaje entero se descarta con su esfera
      sm.castShadow = false;
      sm.receiveShadow = false;
      sm.renderOrder = part.order ?? 0;
      n++;
      this.pieces++;
      // bajo el gorro el pelo no asoma
      const sq = part.geo.userData.hairSquash as { idx: Uint32Array; raw: Float32Array } | undefined;
      if (sq?.idx.length) this.squashHair(c, b.lod, sq);
    }
    return n;
  }

  private squashHair(c: Character, lod: 0 | 1, sq: { idx: Uint32Array; raw: Float32Array }) {
    const hair = findMesh(c.model, 'hair', lod);
    if (!hair) return;
    const g = hair.geometry.clone();
    hair.geometry = g;
    this.hairs.push(g);
    const attr = g.attributes.position as T.BufferAttribute;
    // en el espacio de la geometría (cuantizada o no), como en Wear Them!
    const p = attr.array as unknown as { [i: number]: number };
    for (let i = 0; i < sq.idx.length; i++) {
      const j = sq.idx[i]! * 3;
      p[j] = sq.raw[i * 3]!; p[j + 1] = sq.raw[i * 3 + 1]!; p[j + 2] = sq.raw[i * 3 + 2]!;
    }
    attr.needsUpdate = true;
  }

  /** Al cambiar de mapa: suelta los pelos aplastados (las piezas y telas se reutilizan). */
  clear() {
    this.hairs.forEach((g) => g.dispose());
    this.hairs = [];
    this.pieces = 0;
  }

  dispose() {
    this.clear();
    this.mats.forEach((m) => m.material.dispose());
    this.mats.clear();
    for (const b of this.bodies.values()) if (b) disposeBody(b.index);
    this.bodies.clear();
    this.medians.clear();
  }
}
