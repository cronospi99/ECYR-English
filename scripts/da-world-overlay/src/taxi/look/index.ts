/**
 * Taxi Rush — the look, "a night of rain" (ECYR, Dec 2026). This is all the game has to know of it:
 *
 *   installLook()          once, on the taxi's page, before anything is drawn (boot.ts)
 *   new StreetLook(...)      the sky, the horizon, the rain and the lights on the street (mode.ts)
 *   .enter() / .leave()    with the shift
 *   .sky(sample) .light() .grade() .frame()   every frame
 *
 * The rest hangs from the builders of the town (town.ts, facades.ts) and from the shaders of the
 * ground and the walls (street.ts). Where it is not installed the game draws as it always did.
 */
import * as THREE from 'three';
import type { SkySample } from '../../city/daynight';
import type { GradeValues } from '../../core/grade';
import { hillAt } from '../grid';
import { Glints } from './glints';
import { buildHorizon } from './horizon';
import { dressMenus } from './menus';
import { MOODS, now, sampleMood, setMood, type MoodName } from './moods';
import { Rain } from './rain';
import { interiorUniforms } from '../../city/pbr';
import { Umbrellas, type Walker } from './umbrellas';
import { installSky, look, skyData, skyMaterial } from './sky';

export { look };
export { Garage } from './menus';
export const AMBER = '#ffb21c';

export type Weather = 'rainy' | 'dusk' | 'clear';
const KEY = 'taxi.weather';
export function loadWeather(): Weather { try { const v = localStorage.getItem(KEY); return v === 'dusk' || v === 'clear' ? v : 'rainy'; } catch { return 'rainy'; } }
export function saveWeather(w: Weather): void { dressMenus(w); try { localStorage.setItem(KEY, w); } catch { /* lasts for this visit */ } }
/** The career tells a day of rain: dawn, dusk, blue hour, night, storm. */
const SHIFT: Record<number, MoodName> = { 1: 'dawn', 2: 'dusk', 3: 'blue', 4: 'rainy', 5: 'storm' };
export const moodFor = (shift: number): MoodName => {
  const asked = new URLSearchParams(location.search).get('sky');
  return asked && asked in MOODS ? (asked as MoodName) : SHIFT[shift] ?? loadWeather();
};

let route: MoodName[] = [], wish: MoodName | null = null;
/** The hours the test route goes through (testdrive.ts), and the one it is at. */
export function tour(m: MoodName[]): void { route = m; }
export function wishMood(m: MoodName): void { if (m !== now.name && !new URLSearchParams(location.search).get('sky')) wish = m; }

export function installLook(): void { installSky(); setMood(moodFor(0)); dressMenus(loadWeather()); }

/** The row of the Customize panel (mode.ts gives its own way of drawing a chip). */
export function weatherRow(chip: (attr: string, val: string, on: boolean, label: string) => string): string {
  const w = loadWeather();
  return `<div class="tx-row"><span class="tx-lbl">Weather · Clima (free ride and class)</span>${chip('sky', 'rainy', w === 'rainy', '🌧️ Rainy night')}${chip('sky', 'dusk', w === 'dusk', '🌇 Dusk')}${chip('sky', 'clear', w === 'clear', '☀️ Clear day')}</div>`;
}

interface Street { x: number; z: number; yaw: number; len: number; wid: number; flying: boolean; speed: number }
interface Light { x: number; y: number; z: number; red: boolean }
interface Env { sky: THREE.Mesh; apply(s: SkySample): void }
export interface Cab { x: number; y: number; z: number; yaw: number; speed: number; vx: number; vz: number; ground: number; braking: boolean }
const RAIN: Record<string, number> = { low: 1100, medium: 2200, high: 3400, ultra: 4200 };

const DARK = new THREE.Color('#0c1614'), axis = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export class StreetLook {
  private readonly horizon = buildHorizon();
  private readonly glints = new Glints();
  private readonly rain: Rain;
  private readonly umbrellas = new Umbrellas();
  private readonly dome = skyMaterial();
  private readonly envs = new Map<MoodName, THREE.WebGLRenderTarget>();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** The endless lawn round the city (coast.ts), and its colour by day. */
  private lawn: { m: THREE.MeshStandardMaterial; day: THREE.Color } | null = null;
  private flash = 0; private nextFlash = 9;

  constructor(private readonly scene: THREE.Scene, private readonly renderer: THREE.WebGLRenderer, environment: Env, private readonly tier: () => { name: string; reflections: number }) {
    this.rain = new Rain(RAIN[tier().name] ?? RAIN.medium);
    environment.sky.material = this.dome;
    // a lost context takes the reflections with it (textures and buffers three sends again by itself)
    renderer.domElement.addEventListener('webglcontextrestored', () => { this.envs.clear(); this.reflect(); });
  }

  enter(mood: MoodName): void {
    if (!this.lawn) this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.customProgramCacheKey?.() === 'taxi-land') this.lawn = { m, day: m.color.clone() }; });
    // (the test route crosses three hours: their reflections are ready before it starts)
    for (const m of route) { setMood(m); this.reflect(); }
    setMood(route[0] ?? mood); this.reflect(); this.scene.add(this.horizon, this.glints.mesh, this.rain.mesh, this.umbrellas.mesh);
  }
  leave(): void { this.scene.remove(this.horizon, this.glints.mesh, this.rain.mesh, this.umbrellas.mesh); this.lawn?.m.color.copy(this.lawn.day); }

  /** Another hour, while driving. */
  turn(mood: MoodName): void { if (mood !== now.name) { setMood(mood); this.reflect(); } }

  /** What paint and glass mirror when nobody photographs the street (low and medium): this very sky, over a street with its lamps on. */
  private reflect(): void {
    if (this.tier().reflections) return;
    let t = this.envs.get(now.name);
    if (!t) {
      const p = new THREE.PMREMGenerator(this.renderer), s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1), junk: { dispose(): void }[] = [box, p], m = now.mood;
      const add = (g: THREE.BufferGeometry, c: THREE.Color, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0): void => { const k = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: false }), o = new THREE.Mesh(g, k); junk.push(k); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.y = ry; s.add(o); };
      const ball = new THREE.SphereGeometry(40, 32, 20), dome = new THREE.Mesh(ball, this.dome); junk.push(ball); s.add(dome);
      add(box, new THREE.Color(...m.below).multiplyScalar(1.4), 0, -6, 0, 70, 4, 70);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + 0.2, h = 6 + ((i * 7) % 5) * 2.4, c = Math.cos(a), z = Math.sin(a);
        add(box, new THREE.Color(...m.horizon).multiplyScalar(0.35), c * 24, h / 2 - 2, z * 24, 8, h, 8, -a);
        if (m.night > 0.1) for (let q = 0; q < 3; q++) add(box, (i + q) % 5 ? new THREE.Color(1, 0.56, 0.22).multiplyScalar(m.night * 1.6) : new THREE.Color(0.3, 0.7, 1).multiplyScalar(m.night), c * 19.6, -0.5 + q * 2.6, z * 19.6 + ((i + q) % 3) - 1, 0.4, 1, 1.5 + (q === 0 ? 2.5 : 0), -a);
      }
      t = p.fromScene(s, 0.02, 1, 100); for (const j of junk) j.dispose();
      if (!route.length) { for (const old of this.envs.values()) old.dispose(); this.envs.clear(); } // (one hour at a time: nine megabytes each)
      this.envs.set(now.name, t);
    }
    this.scene.environment = t.texture;
  }

  /** The hour, in the shape the game's lights and lamps ask for. */
  sky(s: SkySample): SkySample { if (wish) { this.turn(wish); wish = null; } return sampleMood(s); }
  /** The sun, the hemisphere and the rest. (The night's own colours are in the mood already: the environment is told it is day so that it adds none.) */
  light(environment: Env, s: SkySample): void { const n = s.night; s.night = 0; environment.apply(s); s.night = n; interiorUniforms.uDwNight.value = n; this.lawn?.m.color.copy(this.lawn.day).lerp(DARK, n * 0.86); }

  /** The arrow leans towards whoever looks at it, wherever it points: from the side it was a bar. */
  tilt(arrow: THREE.Object3D, cam: THREE.Camera): void {
    const e = cam.matrixWorld.elements, a = arrow.rotation.y; axis.set(e[0], 0, e[2]).normalize().applyAxisAngle(UP, -a);
    arrow.children[0].quaternion.setFromAxisAngle(axis, 0.8);
  }

  grade(u: GradeValues): void {
    const m = now.mood;
    u.uSaturation.value = m.sat; u.uContrast.value = m.con; u.uWarmth.value = m.warm; u.uVignette.value = m.vig; u.uOverlayAmount.value = 0.004;
    u.uLift.value.setRGB(0.10, 0.16, 0.30); u.uLiftAmount.value = 0.035; u.uGain.value.setRGB(1, 0.97, 0.93);
  }

  private shade(x: number, y: number, z: number, yaw: number, half: number, wide: number): void {
    const sx = Math.sin(yaw) * half, cz = Math.cos(yaw) * half; this.glints.shade(x, y, z, half + 0.45, wide + 0.35, yaw, (hillAt(x + sx, z + cz) - hillAt(x - sx, z - cz)) / (2 * half), 0.72);
  }

  frame(dt: number, elapsed: number, cab: Cab, cars: readonly Street[] | null, lights: readonly Light[], goal: { x: number; y: number; z: number } | null, eye: THREE.Vector3, people: readonly Walker[] | null = null): void {
    this.umbrellas.update(people, skyData[28] > 0.2);
    skyData[19] = elapsed % 3600; skyData[30] = this.calm.matches ? 0 : 1;
    // the storm: the clouds light up from inside, slowly and seldom; never with reduced motion
    if (now.name === 'storm' && !this.calm.matches) { this.nextFlash -= dt; if (this.nextFlash < 0) { this.nextFlash = 11 + Math.random() * 14; this.flash = 1; } this.flash = Math.max(0, this.flash - dt * 0.7); } else this.flash = 0;
    skyData[29] = 0.07 * Math.sin(Math.min(1, 1 - this.flash) * Math.PI) * (this.flash > 0 ? 1 : 0);
    this.rain.update(cab.vx, cab.vz, this.calm.matches);
    const g = this.glints, wet = skyData[15] > 0.05, night = skyData[31]; g.begin();
    if (cab.y - cab.ground < 1.2) this.shade(cab.x, cab.ground, cab.z, cab.yaw, 1.9, 0.85);
    const fx = Math.sin(cab.yaw), fz = Math.cos(cab.yaw);
    // the headlights: a cone every lit thing feels (sky.ts), from the bumper, a little down
const L = skyData; L[32] = cab.x + fx * 0.6; L[33] = cab.y + 0.75; L[34] = cab.z + fz * 0.6; L[35] = 1.5 * night;
    L[36] = fx * 0.995; L[37] = -0.1 - (cab.ground - hillAt(cab.x + fx * 8, cab.z + fz * 8)) / 8; L[38] = fz * 0.995;
    if (wet) for (const s of [-0.55, 0.55]) g.light(cab.x - fx * 2 + fz * s, cab.ground, cab.z - fz * 2 - fx * s, 0.72, cab.braking ? 1.0 : 0.62, 0.05, 0.03, 0.3);
    if (cars) for (const c of cars) {
      if (c.flying || c.x < -9e4) continue;
      const dx = c.x - eye.x, dz = c.z - eye.z, d2 = dx * dx + dz * dz; if (d2 > 5200) continue;
      const y = hillAt(c.x, c.z), sx = Math.sin(c.yaw), cz = Math.cos(c.yaw), half = c.len / 2; this.shade(c.x, y, c.z, c.yaw, half, c.wid / 2);
      if (!wet || night < 0.15) continue;
      const away = sx * dx + cz * dz > 0, o = away ? -half : half;
      if (away) g.light(c.x + sx * o, y, c.z + cz * o, 0.8, c.speed < 2 ? 0.75 : 0.42, 0.03, 0.02, 0.62); else g.light(c.x + sx * o, y, c.z + cz * o, 0.7, 0.42, 0.40, 0.36, 0.6);
    }
    if (wet) for (const l of lights) { const dx = l.x - eye.x, dz = l.z - eye.z; if (dx * dx + dz * dz < 4200) g.light(l.x, l.y, l.z, 5, l.red ? 0.55 : 0.02, l.red ? 0.03 : 0.42, l.red ? 0.02 : 0.18, 0.4); }
    if (goal && wet) g.light(goal.x, goal.y, goal.z, 4, 0.75, 0.42, 0.05, 1.3);
    g.end();
  }
}

/** A dark edge round the arrow: it reads over lamps, signs and sky alike. */
export function outline(g: THREE.BufferGeometry): THREE.Mesh {
  const m = new THREE.MeshBasicMaterial({ color: '#0a0c14', side: THREE.BackSide, fog: false }), o = new THREE.Mesh(g, m);
  o.scale.set(1.16, 1.5, 1.13); o.position.y = -0.02;
  return o;
}
