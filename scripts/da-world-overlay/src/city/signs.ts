/**
 * Every painted sign of the walking city in one picture (ECYR, Dec 2026): the board over each
 * shop, the street blades, the park boards and the street names on the pavement. They were a
 * hundred and ten canvases, a texture and a draw each. Here they are painted as before (signage.ts),
 * copied into one sheet, and drawn with two meshes: what hangs on walls, and what lies on the
 * ground, which goes dark at night.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Share of its painted size each kind of sign keeps, by how close one gets to it. */
const KEEP = { low: { wall: 0.5, floor: 0.45 }, medium: { wall: 0.656, floor: 0.6 }, high: { wall: 1, floor: 0.9 } } as const;
let detail: keyof typeof KEEP = 'medium';
/** Before the city is built. */
export function setSignDetail(d: keyof typeof KEEP): void { detail = d; }

const GAP = 6;
type Place = 'wall' | 'floor';
interface Rect { image: HTMLCanvasElement; x: number; y: number; w: number; h: number }

export class Signs {
  private readonly rects = new Map<string, Rect>();
  private readonly quads: Record<Place, { g: THREE.PlaneGeometry; r: Rect }[]> = { wall: [], floor: [] };

  /** Put a sign on a plane already in its place; the same `name` is painted once. */
  add(name: string, place: Place, paint: () => THREE.CanvasTexture, g: THREE.PlaneGeometry): void {
    let r = this.rects.get(name);
    if (!r) {
      const t = paint(), image = t.image as HTMLCanvasElement, k = KEEP[detail][place];
      t.dispose();
      this.rects.set(name, (r = { image, x: 0, y: 0, w: Math.round(image.width * k), h: Math.round(image.height * k) }));
    }
    this.quads[place].push({ g, r });
  }

  build(parent: THREE.Object3D): { wall: THREE.MeshBasicMaterial; floor: THREE.MeshBasicMaterial } {
    const W = detail === 'high' ? 4096 : 2048, cv = document.createElement('canvas');
    let x = GAP, y = GAP, row = 0;
    for (const r of [...this.rects.values()].sort((a, b) => b.h - a.h || b.w - a.w)) {
      if (x + r.w + GAP > W) { x = GAP; y += row + GAP; row = 0; }
      r.x = x; r.y = y; x += r.w + GAP; row = Math.max(row, r.h);
    }
    cv.width = W; cv.height = Math.ceil((y + row + GAP) / 4) * 4;
    const c = cv.getContext('2d')!;
    c.imageSmoothingQuality = 'high';
    for (const r of this.rects.values()) { c.drawImage(r.image, r.x, r.y, r.w, r.h); r.image.width = r.image.height = 0; }
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = detail === 'low' ? 2 : 8;
    const make = (place: Place, m: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial => {
      const list = this.quads[place];
      for (const { g, r } of list) {
        const uv = g.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (r.x + uv.getX(i) * r.w) / W, 1 - (r.y + (1 - uv.getY(i)) * r.h) / cv.height);
      }
      const mesh = new THREE.Mesh(mergeGeometries(list.map((q) => q.g), false)!, m);
      for (const q of list) q.g.dispose();
      mesh.name = `signs ${place}`; mesh.matrixAutoUpdate = false;
      if (place === 'floor') mesh.renderOrder = 0.5; // under people's shadows (crowd.ts: 1), not over them
      parent.add(mesh);
      return m;
    };
    return {
      wall: make('wall', new THREE.MeshBasicMaterial({ map, transparent: true })),
      floor: make('floor', new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })),
    };
  }
}
