/**
 * "Where Is It?" 3D — niveles de calidad (low / medium / high / ultra), su detección automática y el regulador que
 * sube o baja un nivel según el tiempo real por cuadro. SIN three.js: la página lo importa para el selector del menú.
 *
 * Detección (sin congelar la carga):
 *  1. Antes de crear el renderer: GPU (WEBGL_debug_renderer_info, o adapterInfo de WebGPU cuando el motor ya existe),
 *     núcleos, memoria, tamaño de pantalla y si es táctil → nivel de partida y techo.
 *  2. Con la primera escena ya en pantalla: micro-prueba de ~1.5 s de cuadros seguidos; si va sobrada sube, si no
 *     llega baja (y lo valida otra vez).
 *  3. Durante el juego (solo mientras algo se mueve: el render es bajo demanda) el regulador mide ventanas de ~0.75 s:
 *     por debajo de ~50 fps sostenidos baja un nivel; sobrado varios segundos sube uno, con histéresis.
 *  El nivel alcanzado se guarda por dispositivo en localStorage.
 */
export type Tier = 'low' | 'medium' | 'high' | 'ultra';
export type QualityPref = 'auto' | Tier;
export const TIERS: Tier[] = ['low', 'medium', 'high', 'ultra'];
const rank = (t: Tier) => TIERS.indexOf(t);

export interface Profile {
  tier: Tier;
  /** pixel ratio cap and pixel budget of the canvas (megapixels); the ratio never goes under `dprMin`. The budget is
   *  what really limits it: a phone's small scene gets a sharp ratio even on 'low', a big desktop window does not */
  dpr: number; maxMP: number; dprMin: number;
  /** `dprMin` holds only up to this many megapixels: the scene fills the whole screen, so a 1080p one would go well over */
  floorMP?: number;
  /** MSAA on the colour pass (never on iOS: half-float + MSAA is the unsafe path there; phones keep it on 'low' too,
   *  their tiled GPUs resolve it almost for free) */
  msaa: boolean;
  /** sun shadow map: off (contact shadows only), static (drawn when the furniture changes) or live (also follows the
   *  loose objects); size in texels, blur radius in texels and taps of the soft filter */
  shadow: 'off' | 'static' | 'live'; shadowSize: number; shadowRadius: number; shadowTaps: number;
  /** ambient occlusion (GTAO) + vignette; resolution scale of the AO buffer and samples */
  ao: false | { scale: number; samples: number };
  /** surface shading: 0 flat-ish (cheap patterns, no noise) · 1 full procedural patterns · 2 patterns + bump relief */
  shading: 0 | 1 | 2;
  /** prefiltered environment (reflections + soft fill): 0 = none (the hemisphere light makes up for it) */
  envSize: number;
  /** geometry: segment multiplier for round parts, grass tufts on lawns, flower heads in flower beds */
  detail: number; meadow: number; flowers: 0 | 1 | 2;
  /** loose objects cast into the shadow map (else they keep their soft contact shadow) */
  objShadow: boolean;
  /** physics sub-step (seconds) */
  physDt: number;
}

export const PROFILES: Record<Tier, Profile> = {
  low: {
    tier: 'low', dpr: 2, maxMP: 0.5, dprMin: 0.75, floorMP: 0.65, msaa: false,
    shadow: 'off', shadowSize: 0, shadowRadius: 0, shadowTaps: 0, ao: false, shading: 0, envSize: 0,
    detail: 0.6, meadow: 0, flowers: 0, objShadow: false, physDt: 1 / 30,
  },
  medium: {
    tier: 'medium', dpr: 2, maxMP: 1.6, dprMin: 1, floorMP: 1.6, msaa: true,
    shadow: 'static', shadowSize: 1024, shadowRadius: 3, shadowTaps: 5, ao: false, shading: 1, envSize: 128,
    detail: 0.8, meadow: 160, flowers: 1, objShadow: false, physDt: 1 / 60,
  },
  high: {
    tier: 'high', dpr: 2.5, maxMP: 4, dprMin: 1, msaa: true,
    shadow: 'live', shadowSize: 2048, shadowRadius: 4, shadowTaps: 12, ao: { scale: 0.5, samples: 12 }, shading: 2, envSize: 256,
    detail: 1, meadow: 650, flowers: 2, objShadow: true, physDt: 1 / 120,
  },
  ultra: {
    tier: 'ultra', dpr: 3, maxMP: 8.3, dprMin: 1, msaa: true,
    shadow: 'live', shadowSize: 4096, shadowRadius: 5, shadowTaps: 16, ao: { scale: 0.75, samples: 16 }, shading: 2, envSize: 256,
    detail: 1.25, meadow: 1000, flowers: 2, objShadow: true, physDt: 1 / 240,
  },
};

/** Geometry settings read by the builders (mesh.ts, env3d.ts, anchors3d.ts) while a scene is built. */
export const GEO = { detail: 1, meadow: 650, flowers: 2 as 0 | 1 | 2 };
export function setGeo(p: Profile) { GEO.detail = p.detail; GEO.meadow = p.meadow; GEO.flowers = p.flowers; }

export const wantMsaa = (p: Profile, d: DeviceInfo) => (p.msaa || d.phone) && !isIOSUA();

// ------------------------------------------------------------------------------------------- environment
const nav = (): Navigator | null => (typeof navigator === 'undefined' ? null : navigator);
export const isMobileUA = () => { const n = nav(); return !!n && /Android|iPhone|iPad|iPod|Mobile/i.test(n.userAgent); };
export const isIOSUA = () => { const n = nav(); return !!n && (/iPhone|iPad|iPod/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1)); };

export interface DeviceInfo {
  gpu: string; backend: 'WebGPU' | 'WebGL2' | '?'; maxTex: number;
  cores: number; memory: number; phone: boolean; touch: boolean; screen: [number, number]; dpr: number;
}

let glInfo: { gpu: string; maxTex: number } | null = null;
/** GPU name through WEBGL_debug_renderer_info (a throwaway WebGL2 context, released at once). Cached. */
export function probeGL(): { gpu: string; maxTex: number } {
  if (glInfo) return glInfo;
  glInfo = { gpu: '', maxTex: 0 };
  try {
    if (typeof document === 'undefined') return glInfo;
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') as WebGL2RenderingContext | null;
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      glInfo = { gpu: String(name ?? ''), maxTex: Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0 };
      (gl.getExtension('WEBGL_lose_context') as { loseContext(): void } | null)?.loseContext();
    }
  } catch { /* ignore */ }
  return glInfo;
}

export function deviceInfo(extra?: { gpu?: string; backend?: 'WebGPU' | 'WebGL2'; maxTex?: number }): DeviceInfo {
  const n = nav();
  const g = extra?.gpu ? { gpu: extra.gpu, maxTex: extra.maxTex ?? 0 } : probeGL();
  const sw = typeof screen !== 'undefined' ? [screen.width, screen.height] as [number, number] : [1280, 800] as [number, number];
  const touch = !!n && (n.maxTouchPoints ?? 0) > 0;
  const phone = isMobileUA() || (touch && Math.min(sw[0], sw[1]) < 600);
  return {
    gpu: g.gpu, backend: extra?.backend ?? '?', maxTex: extra?.maxTex || g.maxTex,
    cores: n?.hardwareConcurrency || 4,
    memory: (n as Navigator & { deviceMemory?: number } | null)?.deviceMemory || (phone ? 4 : 8),
    phone, touch, screen: sw, dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  };
}

const SOFTWARE = /swiftshader|llvmpipe|softpipe|lavapipe|basic render|microsoft basic|software/i;
const WEAK = /mali-(4\d\d|t[6-8]\d\d)|mali-g(31|51|52|57)\b|adreno[^0-9]*([2-4]\d\d|50\d|51\d)\b|powervr|sgx|videocore|intel.*(hd graphics( [2-5]\d\d)?\b|gma)|mesa intel.*hd/i;
const STRONG_PHONE = /adreno[^0-9]*(6[4-9]\d|7\d\d|8\d\d)\b|mali-g(7[1-9]|7\d\d|6[1-9]\d|9\d\d)|immortalis|xclipse|apple (a1[5-9]|a[2-9]\d|m\d) gpu/i;
const STRONG_DESKTOP = /nvidia|geforce|quadro|rtx|gtx|radeon (rx|pro|r9)|radeon\(tm\) rx|amd radeon(?!.*vega [3-8]\b)|apple m\d|intel.*arc\b/i;

/** Starting tier and the highest tier the automatic mode may climb to, from what is known before the first frame. */
export function detectTier(d: DeviceInfo): { tier: Tier; max: Tier; why: string } {
  const g = d.gpu;
  if (SOFTWARE.test(g)) return { tier: 'low', max: 'medium', why: `software (${g})` };
  const weakMem = d.memory <= 2 || d.cores <= 2;
  const midMem = d.memory <= 4 || d.cores <= 4;
  if (d.phone) {
    if (weakMem || WEAK.test(g)) return { tier: 'low', max: 'medium', why: 'teléfono modesto' };
    // iPhones report just "Apple GPU": recent ones are strong, start high and let the frame test decide
    const strong = STRONG_PHONE.test(g) || /apple gpu/i.test(g);
    if (strong && !midMem) return { tier: 'high', max: 'ultra', why: 'teléfono potente' };
    if (strong) return { tier: 'medium', max: 'high', why: 'teléfono potente, poca memoria' };
    return { tier: 'medium', max: 'high', why: 'teléfono' };
  }
  if (weakMem) return { tier: 'low', max: 'medium', why: 'equipo modesto' };
  if (WEAK.test(g)) return { tier: 'medium', max: 'high', why: 'GPU integrada antigua' };
  if (STRONG_DESKTOP.test(g) && !midMem) return { tier: 'high', max: 'ultra', why: 'GPU dedicada' };
  if (midMem) return { tier: 'medium', max: 'high', why: 'pocos núcleos / memoria' };
  return { tier: 'high', max: 'ultra', why: 'computador' };
}

// ------------------------------------------------------------------------------------------- persistence
const PREF_KEY = 'wii:quality';
const AUTO_KEY = 'wii:quality:auto:v1';
const subs = new Set<(p: QualityPref) => void>();
export function getQualityPref(): QualityPref {
  try { const v = localStorage.getItem(PREF_KEY); return v && (v === 'auto' || TIERS.includes(v as Tier)) ? v as QualityPref : 'auto'; } catch { return 'auto'; }
}
export function setQualityPref(p: QualityPref) {
  try { localStorage.setItem(PREF_KEY, p); } catch { /* private mode */ }
  subs.forEach((f) => f(p));
}
export function onQualityPref(f: (p: QualityPref) => void) { subs.add(f); return () => { subs.delete(f); }; }
/** `?wiiq=low|medium|high|ultra` forces a tier (tests, captures); it is not saved. */
export function urlTier(): Tier | null {
  try { const v = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('wiiq'); return v && TIERS.includes(v as Tier) ? v as Tier : null; } catch { return null; }
}
export const deviceKey = (d: DeviceInfo) => `${d.gpu}|${d.screen[0]}x${d.screen[1]}@${d.dpr}|${d.cores}`;
interface Saved { key: string; tier: Tier; ceil: Tier; at: number }
export function loadAuto(key: string): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(AUTO_KEY) || 'null') as Saved | null;
    // a month later the device (drivers, browser) may have changed: measure again
    return s && s.key === key && TIERS.includes(s.tier) && TIERS.includes(s.ceil) && Date.now() - s.at < 30 * 864e5 ? s : null;
  } catch { return null; }
}
export function saveAuto(s: Omit<Saved, 'at'>) { try { localStorage.setItem(AUTO_KEY, JSON.stringify({ ...s, at: Date.now() })); } catch { /* ignore */ } }

// ------------------------------------------------------------------------------------------- governor
/**
 * Frame-time regulator. `frame()` gets the interval between two consecutive frames of a continuous run (the loop only
 * runs while something moves). Windows of ~0.75 s: two slow windows in a row (average over 20 ms, i.e. under ~50 fps)
 * → one tier down; good windows (average ≤ 17.4 ms and no long hitch) accumulate time and after `upAfter` seconds →
 * one tier up. A tier that failed this session needs much longer before it is tried again, and the tier right above
 * the one that failed right after a promotion becomes the ceiling (saved), so it never oscillates.
 */
export class Governor {
  tier: Tier; ceil: Tier;
  private win = { n: 0, sum: 0, max: 0 };
  private slow = 0;
  private good = 0;
  private warm = 0;
  private failed = new Map<Tier, number>();
  private promotedAt = -1;
  private probe: { until: number; n: number; sum: number } | null = null;
  /** a micro-test finished (the engine saves the result even when the tier stays) */
  measured = false;
  constructor(tier: Tier, ceil: Tier, readonly auto: boolean) { this.tier = tier; this.ceil = rank(ceil) < rank(tier) ? tier : ceil; }

  /** Starts the micro-test: the engine keeps drawing for `ms` while it is on. */
  startProbe(now: number, ms = 1500) { if (this.auto) this.probe = { until: now + ms, n: 0, sum: 0 }; }
  probing(now: number) { return !!this.probe && now < this.probe.until + 400; }
  /** After a tier change the next frames compile shaders: they do not count. */
  settle(frames = 10) { this.warm = frames; this.win = { n: 0, sum: 0, max: 0 }; this.slow = 0; }

  /** Feeds one frame interval (ms). Returns the new tier when it changes. */
  frame(ms: number, now: number): Tier | null {
    if (!this.auto || ms <= 0) return null;
    if (ms > 250) { this.win = { n: 0, sum: 0, max: 0 }; return null; } // a hitch or a background tab: not the GPU
    if (this.warm > 0) { this.warm--; return null; }
    if (this.probe) {
      this.probe.n++; this.probe.sum += ms;
      if (now < this.probe.until) return null;
      const avg = this.probe.sum / Math.max(1, this.probe.n);
      this.probe = null;
      this.measured = true;
      if (avg > 21) return this.down(now, true);
      if (avg <= 17.4 && rank(this.tier) < rank(this.ceil)) return this.up(now, true);
      return null;
    }
    const w = this.win;
    w.n++; w.sum += ms; w.max = Math.max(w.max, ms);
    if (w.sum < 750) return null;
    const avg = w.sum / w.n, hitch = w.max > 50;
    this.win = { n: 0, sum: 0, max: 0 };
    if (avg > 20) {
      this.good = 0;
      if (++this.slow >= 2) return this.down(now, false);
      return null;
    }
    this.slow = 0;
    if (avg <= 17.4 && !hitch) {
      this.good += avg * (w.n) / 1000;
      const next = TIERS[rank(this.tier) + 1];
      if (next && rank(next) <= rank(this.ceil)) {
        const need = this.failed.has(next) ? 30 : 6;
        if (this.good >= need) return this.up(now, false);
      }
    } else this.good = Math.max(0, this.good - 1);
    return null;
  }

  private down(now: number, probe: boolean): Tier | null {
    const i = rank(this.tier);
    if (i <= 0) return null;
    this.failed.set(this.tier, now);
    // it could not hold the tier it was just promoted to: that tier is too much for this device
    if (probe || (this.promotedAt >= 0 && now - this.promotedAt < 20000)) this.ceil = TIERS[i - 1]!;
    this.tier = TIERS[i - 1]!;
    this.good = 0; this.promotedAt = -1;
    this.settle();
    if (probe) this.startProbe(now, 1200);
    return this.tier;
  }
  private up(now: number, probe: boolean): Tier | null {
    const i = rank(this.tier);
    if (i >= TIERS.length - 1 || i >= rank(this.ceil)) return null;
    this.tier = TIERS[i + 1]!;
    this.good = 0; this.promotedAt = now;
    this.settle();
    // validate the new tier straight away
    if (probe) this.startProbe(now, 1200);
    return this.tier;
  }
}
