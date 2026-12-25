/**
 * The names over the class (ECYR, Dec 2026): every tag in one picture and one draw, facing the
 * camera. Each used to be a texture and a draw call of its own.
 */
import * as THREE from 'three';

const W = 512, H = 96, COLS = 2;
export interface Tag { cell: number; x: number; y: number; z: number; d: number }

export class NameTags {
  readonly mesh: THREE.InstancedMesh;
  private readonly tags = new Set<Tag>();
  private readonly order: Tag[] = [];
  private readonly rows: number;
  private readonly cv = document.createElement('canvas');
  private readonly tex: THREE.CanvasTexture;
  private readonly cells: THREE.InstancedBufferAttribute;

  constructor(private readonly max: number) {
    this.rows = Math.ceil(max / COLS);
    this.cv.width = W * COLS; this.cv.height = H * this.rows;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.PlaneGeometry(1.5, 0.28);
    this.cells = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); this.cells.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aCell', this.cells);
    // drawn over everything, like the marks of the citizens: the point is to find each other
    const m = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false });
    m.name = 'name tags';
    const size = `vec2( ${(1 / COLS).toFixed(6)}, ${(1 / this.rows).toFixed(6)} )`;
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec2 aCell;\nvoid main() {')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n vMapUv = ( aCell + uv ) * ${size};`)
        .replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4( instanceMatrix[3].xyz, 1.0 ); mvPosition.xy += position.xy; gl_Position = projectionMatrix * mvPosition;');
    };
    m.customProgramCacheKey = () => 'name-tags';
    this.mesh = new THREE.InstancedMesh(g, m, max);
    this.mesh.name = 'name tags'; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.count = 0; this.mesh.visible = false;
  }

  add(name: string, teacher: boolean): Tag | null {
    const used = new Set([...this.tags].map((t) => t.cell)); let cell = 0; while (used.has(cell)) cell++;
    if (cell >= this.max) return null;
    const tag: Tag = { cell, x: 0, y: 0, z: 0, d: 0 };
    this.tags.add(tag); this.paint(cell, name, teacher); this.tex.needsUpdate = true;
    return tag;
  }
  remove(tag: Tag | null): void { if (tag) this.tags.delete(tag); }

  private paint(cell: number, name: string, teacher: boolean): void {
    const c = this.cv.getContext('2d')!;
    c.save(); c.translate((cell % COLS) * W, ((cell / COLS) | 0) * H); c.clearRect(0, 0, W, H);
    c.fillStyle = teacher ? 'rgba(217, 143, 90, 0.94)' : 'rgba(255, 246, 227, 0.94)';
    const r = 26;
    c.beginPath(); c.moveTo(10 + r, 10); c.arcTo(502, 10, 502, 86, r); c.arcTo(502, 86, 10, 86, r); c.arcTo(10, 86, 10, 10, r); c.arcTo(10, 10, 502, 10, r); c.closePath(); c.fill();
    c.lineWidth = 5; c.strokeStyle = teacher ? '#8d3f2e' : '#b5a997'; c.stroke();
    c.fillStyle = teacher ? '#fff8ec' : '#6f6a63';
    c.font = '600 44px ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(teacher ? `👩‍🏫 ${name}` : name, 256, 50, 470);
    c.restore();
  }

  /** `d` is the distance to the camera, negative for whoever is not to be labelled. */
  draw(): void {
    const l = this.order; let n = 0;
    for (const t of this.tags) if (t.d >= 0) l[n++] = t;
    l.length = n;
    // the furthest first: they are blended
    for (let a = 1; a < n; a++) { const v = l[a]; let b = a - 1; while (b >= 0 && l[b].d < v.d) { l[b + 1] = l[b]; b--; } l[b + 1] = v; }
    const M = this.mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < n; i++) {
      const t = l[i], o = i * 16; M[o] = M[o + 5] = M[o + 10] = M[o + 15] = 1; M[o + 12] = t.x; M[o + 13] = t.y; M[o + 14] = t.z;
      this.cells.setXY(i, t.cell % COLS, this.rows - 1 - ((t.cell / COLS) | 0));
    }
    this.mesh.count = n; this.mesh.visible = n > 0;
    if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.cells.needsUpdate = true; }
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.tex.dispose(); this.mesh.dispose(); }
}
