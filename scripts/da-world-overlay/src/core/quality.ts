/**
 * How hard the renderer is allowed to work.
 *
 * Da World runs on a classroom laptop, a phone and a desktop with a real GPU,
 * and the same settings cannot serve all three: the phone wants to finish a
 * frame, the desktop wants the city to look like the screenshots. So the
 * expensive knobs are gathered here as four tiers, chosen once at boot by
 * measuring the device (core/gpu.ts) and changeable from the menu at any time.
 *
 * What each tier actually buys:
 *
 * - **direct** is the big one (Dec 2026): no off-screen target, no passes.
 * - **samples** is multi-sample anti-aliasing. This is the one that matters
 *   most in a city of hard silhouettes against a pale sky.
 * - **pixelRatio** and **maxMP** are how much of a retina screen is really drawn. It
 *   costs quadratically and is the first thing to give up on a weak device.
 * - **shadowMap** is the sun's resolution over the block you are standing in.
 * - **anisotropy** is how sharp the road stays as it recedes; a long straight
 *   street is the worst case for it, and this city is nine of them.
 */

export type QualityName = "low" | "medium" | "high" | "ultra";

export interface QualityTier {
  name: QualityName;
  label: string;
  /** Dec 2026: draw straight into the canvas, with no off-screen target and no full-screen pass
   *  (core/post.ts). The others go through a half-float target, a light bloom and one composite. */
  direct: boolean;
  /** MSAA samples: of the canvas when `direct`, of the off-screen target otherwise. 0 disables it. */
  samples: number;
  /** Cap on `devicePixelRatio`. */
  pixelRatio: number;
  /** What really limits the resolution: megapixels drawn, on a computer and on a phone. */
  maxMP: number;
  maxMPPhone: number;
  /** Width of the sun's shadow map, in texels. 0 turns shadows off. */
  shadowMap: number;
  /** Anisotropic filtering on the ground textures. */
  anisotropy: number;
  /** Softness of the shadow edge, in texels. */
  shadowRadius: number;
  /** ECYR rebuild: ambient occlusion (gone) and bloom. */
  ao: boolean;
  bloom: boolean;
  /** ECYR rebuild: cube size of the live reflection probe; 0 keeps the painted sky. */
  reflections: number;
}

export const QUALITY: Record<QualityName, QualityTier> = {
  low: {
    name: "low",
    label: "Low — for older phones",
    direct: true,
    samples: 0,
    pixelRatio: 2,
    maxMP: 1.4,
    maxMPPhone: 0.6,
    shadowMap: 0,
    anisotropy: 1,
    shadowRadius: 1,
    ao: false,
    bloom: false,
    reflections: 0,
  },
  // the main one: an integrated GPU at 1080p, a mid-range phone
  medium: {
    name: "medium",
    label: "Medium",
    direct: true,
    samples: 4,
    pixelRatio: 2,
    maxMP: 2.1,
    maxMPPhone: 0.9,
    shadowMap: 1024,
    anisotropy: 4,
    shadowRadius: 2,
    ao: false,
    bloom: false,
    reflections: 0,
  },
  high: {
    name: "high",
    label: "High",
    direct: false,
    samples: 4,
    pixelRatio: 2,
    maxMP: 3.7,
    maxMPPhone: 1.6,
    shadowMap: 2048,
    anisotropy: 8,
    shadowRadius: 3,
    ao: false,
    bloom: true,
    reflections: 128,
  },
  ultra: {
    name: "ultra",
    label: "Ultra — maximum quality",
    direct: false,
    samples: 4,
    pixelRatio: 2,
    maxMP: 8.3,
    maxMPPhone: 2.5,
    shadowMap: 4096,
    anisotropy: 16,
    shadowRadius: 4,
    ao: false,
    bloom: true,
    reflections: 256,
  },
};

const isPhone = (): boolean => isIOS() || /Android|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 600);

/** Canvas pixels per CSS pixel: the screen's own, within the tier's cap and its budget of megapixels. */
export function pixelRatioFor(t: QualityTier, w: number, h: number, dpr: number, phone = isPhone()): number {
  return Math.min(dpr || 1, t.pixelRatio, Math.max(0.5, Math.sqrt(((phone ? t.maxMPPhone : t.maxMP) * 1e6) / Math.max(1, w * h))));
}

const STORAGE_KEY = "da-world:quality";

/** The tier chosen by hand in the menu, if any. Who decides otherwise: `core/gpu.ts`. */
export function readStored(): QualityName | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw && raw in QUALITY ? (raw as QualityName) : null;
  } catch {
    return null;
  }
}

/** Keep a choice made by hand; null goes back to the automatic one. */
export function rememberQuality(name: QualityName | null): void {
  try {
    if (name) localStorage.setItem(STORAGE_KEY, name);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private browsing: the choice lasts for this session only. */
  }
}

/** iPhone / iPad (iPadOS reports itself as a Mac with a touch screen). */
export function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
