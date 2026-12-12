/**
 * Border Hop — el planeta 3D. Mismo enfoque que el globo de Earth Modals Explorer
 * (public/modules/earth-modals): three.js WebGLRenderer, una esfera con una textura equirectangular
 * pintada en un <canvas> con d3-geo a partir del mapa vectorial, atmósfera aditiva, estrellas y giro
 * con inercia. Aquí la textura se vuelve a pintar con los colores de la ruta en cada intento.
 *
 * Se carga perezosamente (import('./globe')). Render bajo demanda: el bucle solo corre mientras algo se
 * mueve (giro, inercia, enfoque, pulso del último país). dispose() libera todo.
 */
import * as THREE from 'three';
import { geoEquirectangular, geoGraticule10, geoPath } from 'd3-geo';
import type { World } from './graph';
import type { Mark } from './game';

export const MARK_COLOR: Record<Mark, string> = {
  start: '#3b82f6',
  end: '#f43f5e',
  green: '#22c55e',
  yellow: '#facc15',
  gray: '#94a3b8',
};

/** Pinta el mapa plano (equirectangular) con los colores de la ruta. Lo usan el globo y la vista 2D. */
export function paintMap(canvas: HTMLCanvasElement, world: World, marks: ReadonlyMap<string, Mark>, focus?: string | null) {
  const W = canvas.width, H = canvas.height, k = W / 2048;
  const ctx = canvas.getContext('2d')!;
  const sea = ctx.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#070c17'); sea.addColorStop(0.5, '#0b1529'); sea.addColorStop(1, '#070c17');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, W, H);
  const proj = geoEquirectangular().fitSize([W, H], { type: 'Sphere' });
  const path = geoPath(proj, ctx);

  ctx.beginPath(); path(geoGraticule10());
  ctx.strokeStyle = 'rgba(90,125,185,0.09)'; ctx.lineWidth = 1 * k; ctx.stroke();

  for (const s of world.shapes) {
    ctx.beginPath(); path(s.feature);
    const m = s.code ? marks.get(s.code) : undefined;
    ctx.fillStyle = m ? MARK_COLOR[m] : s.code ? '#1d2c4a' : '#141d31';
    ctx.fill();
  }
  ctx.beginPath();
  for (const s of world.shapes) path(s.feature);
  ctx.strokeStyle = 'rgba(130,175,255,0.5)'; ctx.lineWidth = 0.9 * k; ctx.stroke();
  // white outline on the countries in play, thicker on the newest one
  for (const s of world.shapes) {
    if (!s.code || !marks.has(s.code)) continue;
    ctx.beginPath(); path(s.feature);
    ctx.strokeStyle = s.code === focus ? '#ffffff' : 'rgba(255,255,255,0.75)';
    ctx.lineWidth = (s.code === focus ? 3 : 1.4) * k;
    ctx.stroke();
  }
}

/** lat/lng → punto en la esfera (misma convención que Earth Modals, coincide con la textura). */
function latLng(lat: number, lng: number, r: number) {
  const phi = ((90 - lat) * Math.PI) / 180, theta = ((lng + 180) * Math.PI) / 180;
  return new THREE.Vector3(-(r * Math.sin(phi) * Math.cos(theta)), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}

/** Giro del planeta que pone (lat, lng) de frente a la cámara con el norte arriba. */
function facing(lat: number, lng: number) {
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (-(lng + 90) * Math.PI) / 180);
  const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (lat * Math.PI) / 180);
  return qx.multiply(qy);
}

export interface GlobeOptions { lite: boolean; reduced: boolean }

export class Globe {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  private earth = new THREE.Group();
  private canvas = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  private glowTex: THREE.CanvasTexture;
  private markers = new THREE.Group();
  private arcs = new THREE.Group();
  private disposables: { dispose(): void }[] = [];
  private raf = 0;
  private target: THREE.Quaternion | null = null;
  private zoomTarget: number | null = null;
  private vel = { x: 0, y: 0 };
  private pulseUntil = 0;
  private newest: THREE.Sprite | null = null;
  private ro: ResizeObserver;
  private off: (() => void)[] = [];
  private dead = false;

  constructor(private host: HTMLElement, private world: World, private opts: GlobeOptions) {
    this.renderer = new THREE.WebGLRenderer({ antialias: !opts.lite, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, opts.lite ? 2 : 2));
    const el = this.renderer.domElement;
    el.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';
    el.setAttribute('aria-hidden', 'true');
    host.appendChild(el);

    this.camera.position.set(0, 0, 3);
    this.scene.add(new THREE.AmbientLight(0x9fb4d8, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(-2.6, 1.2, 3.2);
    const rim = new THREE.DirectionalLight(0x4f7bd0, 0.5);
    rim.position.set(3, -1, -2);
    this.scene.add(key, rim, this.earth);

    // planet
    this.canvas.width = opts.lite ? 2048 : 4096;
    this.canvas.height = this.canvas.width / 2;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const seg = opts.lite ? 64 : 128;
    const sphere = new THREE.SphereGeometry(1, seg, seg);
    const mat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.92, metalness: 0, emissive: new THREE.Color(0x0a1730), emissiveIntensity: 0.45 });
    this.earth.add(new THREE.Mesh(sphere, mat), this.markers, this.arcs);

    // atmosphere
    const atmoGeo = new THREE.SphereGeometry(1.18, 48, 48);
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vN; void main(){ float i = pow(0.68 - dot(vN, vec3(0.,0.,1.)), 3.0); gl_FragColor = vec4(0.30,0.55,1.0,1.0) * i; }',
      blending: THREE.AdditiveBlending, side: THREE.BackSide, transparent: true,
    });
    this.scene.add(new THREE.Mesh(atmoGeo, atmoMat));

    // stars
    const sp: number[] = [];
    for (let i = 0; i < (opts.lite ? 1200 : 2400); i++) {
      const r = 22 + Math.random() * 45, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      sp.push(r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph));
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.11, sizeAttenuation: true, transparent: true, opacity: 0.8 });
    this.scene.add(new THREE.Points(starGeo, starMat));

    // marker glow
    const gc = document.createElement('canvas');
    gc.width = gc.height = 128;
    const gx = gc.getContext('2d')!;
    const grd = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.3, 'rgba(255,255,255,0.85)');
    grd.addColorStop(0.6, 'rgba(255,255,255,0.25)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    gx.fillStyle = grd; gx.fillRect(0, 0, 128, 128);
    this.glowTex = new THREE.CanvasTexture(gc);

    this.disposables.push(sphere, mat, this.tex, atmoGeo, atmoMat, starGeo, starMat, this.glowTex);
    this.earth.quaternion.copy(facing(10, -40));

    this.bindInput(el);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  /** Vuelve a pintar el planeta con los colores de la ruta y pone los marcadores. */
  setMarks(marks: ReadonlyMap<string, Mark>, newest: string | null, links: [string, string][]) {
    if (this.dead) return;
    paintMap(this.canvas, this.world, marks, newest);
    this.tex.needsUpdate = true;

    this.clearGroup(this.markers);
    this.newest = null;
    for (const [code, m] of marks) {
      const a = this.world.anchor.get(code);
      if (!a) continue;
      const smat = new THREE.SpriteMaterial({ map: this.glowTex, color: new THREE.Color(MARK_COLOR[m]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const s = new THREE.Sprite(smat);
      const big = m === 'start' || m === 'end';
      s.scale.setScalar(big ? 0.11 : 0.075);
      s.position.copy(latLng(a[1], a[0], 1.012));
      s.userData.base = s.scale.x;
      this.markers.add(s);
      if (code === newest) this.newest = s;
    }

    this.clearGroup(this.arcs);
    for (const [x, y] of links) {
      const a = this.world.anchor.get(x), b = this.world.anchor.get(y);
      if (!a || !b) continue;
      const va = latLng(a[1], a[0], 1), vb = latLng(b[1], b[0], 1);
      const angle = va.angleTo(vb);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const p = va.clone().lerp(vb, t).normalize();
        pts.push(p.multiplyScalar(1.006 + Math.sin(Math.PI * t) * Math.min(0.12, angle * 0.18)));
      }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0045, 5, false);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
      this.arcs.add(new THREE.Mesh(geo, mat));
    }
    if (newest && !this.opts.reduced) this.pulseUntil = performance.now() + 2600;
    this.kick();
  }

  /** Gira el planeta para ver estos países (y ajusta la distancia según lo separados que estén). */
  focus(codes: string[]) {
    const vs = codes.map((c) => this.world.anchor.get(c)).filter((a): a is [number, number] => !!a).map((a) => latLng(a[1], a[0], 1));
    if (!vs.length) return;
    const mid = vs.reduce((s, v) => s.add(v), new THREE.Vector3()).normalize();
    if (mid.lengthSq() < 0.5) mid.copy(vs[0]);
    const spread = Math.max(...vs.map((v) => v.angleTo(mid)));
    // back from vector to lat/lng (inverse of latLng)
    const lat = 90 - (Math.acos(THREE.MathUtils.clamp(mid.y, -1, 1)) * 180) / Math.PI;
    let lng = (Math.atan2(mid.z, -mid.x) * 180) / Math.PI - 180;
    if (lng < -180) lng += 360;
    const q = facing(lat, lng);
    const z = THREE.MathUtils.clamp(2.25 + spread * 1.5, 2.25, 3.6);
    this.vel.x = this.vel.y = 0;
    if (this.opts.reduced) { this.earth.quaternion.copy(q); this.camera.position.z = z; this.target = null; this.zoomTarget = null; }
    else { this.target = q; this.zoomTarget = z; }
    this.kick();
  }

  dispose() {
    if (this.dead) return;
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.off.forEach((f) => f());
    this.clearGroup(this.markers);
    this.clearGroup(this.arcs);
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  // ------------------------------------------------------------------------------------ internals

  private clearGroup(g: THREE.Group) {
    for (const o of [...g.children]) {
      g.remove(o);
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
      else if (o instanceof THREE.Sprite) o.material.dispose();
    }
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    // keep the whole planet visible on narrow (portrait) screens
    this.camera.fov = w < h ? 40 + (h / w - 1) * 22 : 40;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.kick();
  }

  private rotate(ry: number, rx: number) {
    const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), rx);
    this.earth.quaternion.premultiply(qx).premultiply(qy);
  }

  private bindInput(el: HTMLCanvasElement) {
    const pts = new Map<number, { x: number; y: number }>();
    let last = 0, pinch = 0;
    const on = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      el.addEventListener(t, f as EventListener, o);
      this.off.push(() => el.removeEventListener(t, f as EventListener));
    };
    on('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.target = null; this.zoomTarget = null; this.vel.x = this.vel.y = 0; last = performance.now();
      el.style.cursor = 'grabbing';
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    on('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      if (pts.size === 2) {
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.zoom((pinch - d) * 0.006);
        pinch = d;
        return;
      }
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const s = 0.0045 * (this.camera.position.z / 3);
      this.rotate(dx * s, dy * s);
      const now = performance.now(), dt = Math.max(16, now - last);
      this.vel.x = dx * s * (16 / dt); this.vel.y = dy * s * (16 / dt);
      last = now;
      this.render();
    });
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = 0;
      el.style.cursor = 'grab';
      if (performance.now() - last > 80) this.vel.x = this.vel.y = 0;
      this.kick();
    };
    on('pointerup', up);
    on('pointercancel', up);
    on('wheel', (e) => { e.preventDefault(); this.zoomTarget = null; this.zoom(e.deltaY * 0.0015); }, { passive: false });
  }

  private zoom(dz: number) {
    this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z + dz, 1.6, 4.4);
    this.render();
  }

  private render() { if (!this.dead) this.renderer.render(this.scene, this.camera); }

  /** Arranca el bucle si no está corriendo; se detiene solo cuando nada se mueve. */
  private kick() {
    if (this.raf || this.dead) return;
    const loop = () => {
      this.raf = 0;
      let moving = false;
      if (this.target) {
        this.earth.quaternion.slerp(this.target, 0.08);
        if (this.earth.quaternion.angleTo(this.target) < 0.002) { this.earth.quaternion.copy(this.target); this.target = null; } else moving = true;
      } else if (Math.abs(this.vel.x) > 0.0002 || Math.abs(this.vel.y) > 0.0002) {
        this.rotate(this.vel.x, this.vel.y);
        this.vel.x *= 0.94; this.vel.y *= 0.94;
        moving = true;
      }
      if (this.zoomTarget != null) {
        const z = this.camera.position.z;
        this.camera.position.z = z + (this.zoomTarget - z) * 0.08;
        if (Math.abs(this.zoomTarget - z) < 0.003) this.zoomTarget = null; else moving = true;
      }
      const now = performance.now();
      if (this.newest) {
        const base = this.newest.userData.base as number;
        if (now < this.pulseUntil) { this.newest.scale.setScalar(base * (1.25 + Math.sin(now / 140) * 0.35)); moving = true; }
        else this.newest.scale.setScalar(base * 1.25);
      }
      this.render();
      if (moving) this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
}
