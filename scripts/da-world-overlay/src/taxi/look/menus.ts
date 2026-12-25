/**
 * Taxi Rush — the title and the garage in the same city (ECYR, Dec 2026). Behind them there is a
 * photograph of the game's own streets at the chosen hour (public/tex/look-*.webp, taken from the
 * game itself), and the cab stands on a wet floor that mirrors it: the cab drawn twice, only here.
 */
import * as THREE from 'three';

type Hour = 'rainy' | 'dusk' | 'clear';
const TINT: Record<Hour, string> = { rainy: '6,10,20', dusk: '24,14,34', clear: '16,34,58' };
let style: HTMLStyleElement | null = null, hour: Hour = 'rainy';

/** The menus' dress, over ui.css.ts. */
export function dressMenus(h: Hour): void {
  hour = h;
  document.documentElement.classList.add('tx-look');
  if (!style) { style = document.createElement('style'); document.head.append(style); }
  const pic = `url("${import.meta.env.BASE_URL}tex/look-${h}.webp")`, t = TINT[h], rain = h !== 'clear';
  style.textContent = `
.tx-look .tx-title { background: linear-gradient(90deg, rgba(${t},.78) 0%, rgba(${t},.34) 42%, transparent 62%), linear-gradient(0deg, rgba(${t},.82), transparent 34%), ${pic} 50% 62% / cover no-repeat #060a14; }
.tx-look .tt-sun, .tx-look .tt-stars, .tx-look .tt-city, .tx-look .tt-road, .tx-look .tt-cab::after { display: none; }
.tx-look .tt-cab canvas { -webkit-mask: radial-gradient(56% 62% at 50% 46%, #000 72%, transparent); mask: radial-gradient(56% 62% at 50% 46%, #000 72%, transparent); }
.tx-look .tt-tip, .tx-look .tt-foot { text-shadow: 0 1px 3px #000, 0 0 10px #000; }
.tx-look .tx-setup { background: linear-gradient(180deg, rgba(${t},.80), rgba(${t},.62) 45%, rgba(${t},.94)), ${pic} 50% 40% / cover no-repeat #060a14; }
.tx-look .tx-setup .tx-preview { background: radial-gradient(75% 60% at 50% 46%, rgba(255,170,90,.10), transparent 70%), linear-gradient(180deg, rgba(${t},.25), rgba(${t},.72)); }
.tx-look .tx-view > .tx-card { background: rgba(${t},.45); border-color: rgba(255,210,31,.85); box-shadow: 0 10px 30px rgba(0,0,0,.5); }
${rain ? `
.tx-look .tx-title::before { content: ''; position: absolute; inset: -10% -10%; z-index: 0; pointer-events: none; opacity: .5; transform: rotate(5deg);
  background: linear-gradient(180deg, transparent 0 40%, rgba(190,215,255,.55) 98%, transparent) 0 0 / 74px 190px, linear-gradient(180deg, transparent 0 50%, rgba(255,205,150,.45) 98%, transparent) 31px 60px / 118px 260px;
  -webkit-mask: repeating-linear-gradient(90deg, #000 0 1px, transparent 1px 37px); mask: repeating-linear-gradient(90deg, #000 0 1px, transparent 1px 37px); animation: lkRain .62s linear infinite; }
@keyframes lkRain { to { background-position: 0 190px, 31px 320px; } }
@media (prefers-reduced-motion: reduce) { .tx-look .tx-title::before { animation: none; opacity: .22; } }` : ''}
@media (orientation: portrait) { .tx-look .tx-title { background: linear-gradient(0deg, rgba(${t},.9) 8%, rgba(${t},.3) 55%, rgba(${t},.45)), ${pic} 50% 50% / cover no-repeat #060a14; } }`;
}

/** The light of each hour in the garage: key, its strength, the back rim, sky, floor. */
const LIGHT: Record<Hour, [string, number, string, string, string]> = {
  rainy: ['#ffd9b0', 1.7, '#5fb4ff', '#8fb2e8', '#2a2430'], dusk: ['#ffc08a', 1.9, '#ff7fb0', '#c0b4e8', '#3a2a34'], clear: ['#fff0d6', 2.6, '#cfe8ff', '#dfefff', '#4a5264'],
};
export class Garage {
  private readonly rim = new THREE.DirectionalLight('#5fb4ff', 1.6);
  private readonly hemi: THREE.HemisphereLight | undefined;
  private readonly tex: THREE.CanvasTexture;
  private readonly floor: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private at: Hour | null = null;
  private primed = false;
  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scene: THREE.Scene, private readonly disc: THREE.Mesh, private readonly sun: THREE.DirectionalLight) {
    this.hemi = scene.children.find((o) => (o as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight | undefined;
    this.rim.position.set(-4, 2.6, -4); scene.add(this.rim);
    // a wet floor: dark, thinning out towards the edges, a little clearer in the puddles
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!, r = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    r.addColorStop(0, 'rgba(9,13,22,.74)'); r.addColorStop(0.55, 'rgba(9,13,22,.6)'); r.addColorStop(1, 'rgba(9,13,22,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    g.globalCompositeOperation = 'source-atop'; let s = 5; const k = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 700; i++) { g.fillStyle = k() < 0.5 ? 'rgba(120,150,190,.05)' : 'rgba(0,0,0,.08)'; g.fillRect(k() * 256, k() * 256, 2 + k() * 16, 1); }
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false }));
    this.floor.position.y = 0.004; this.floor.renderOrder = -1; scene.add(this.floor);
    const m = disc.material as THREE.MeshStandardMaterial; m.transparent = true; m.opacity = 0.72; m.color.set('#0e1524'); m.roughness = 0.22; m.metalness = 0.6;
  }
  private light(): void {
    this.at = hour; const [key, n, rim, sky, ground] = LIGHT[hour];
    this.sun.color.set(key); this.sun.intensity = n; this.rim.color.set(rim); this.hemi?.color.set(sky); this.hemi?.groundColor.set(ground);
    this.scene.environmentIntensity = hour === 'clear' ? 1 : 0.55; this.renderer.toneMappingExposure = hour === 'clear' ? 1 : 1.12;
  }
  /** The cab upside down first, then the wet floor over it, then the cab. */
  draw(cab: THREE.Group, cam: THREE.PerspectiveCamera, title: boolean, _dt: number): void {
    if (this.at !== hour) this.light();
    // a narrow window sees the whole cab too, with room for its reflection
    const fov = 2 * Math.atan(Math.tan(Math.PI / 11.25) * Math.max(1, 1.2 / cam.aspect)) * 180 / Math.PI; if (Math.abs(cam.fov - fov) > 0.1) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const r = this.renderer, y = cab.position.y, show = this.disc.visible && !title;
    this.disc.visible = false; this.floor.visible = false;
    // (the first time there is no shadow map yet: an ordinary picture makes it)
    if (!this.primed) { this.primed = true; r.render(this.scene, cam); }
    cab.scale.y = -1; cab.position.y = -y; r.shadowMap.autoUpdate = false; r.autoClear = true; r.render(this.scene, cam);
    cab.scale.y = 1; cab.position.y = y; this.floor.visible = true; this.disc.visible = show;
    r.shadowMap.autoUpdate = true; r.autoClear = false; r.clearDepth(); r.render(this.scene, cam); r.autoClear = true;
  }
  dispose(): void { this.tex.dispose(); this.rim.dispose(); }
}
