/**
 * What this machine can take (Dec 2026).
 *
 * The first guess used to be "eight cores or more: high", which put every laptop with an
 * integrated GPU on a tier it could not hold. A browser will not say how fast its GPU is, and the
 * name it gives may be hidden, generic ("ANGLE (AMD Radeon(TM) Graphics)") or made up, so the name
 * decides nothing here. In order:
 *
 *   1. `?q=low|medium|high|ultra` in the address, or a choice made in the menu: always wins
 *      (`?q=auto` ignores the menu's).
 *   2. A micro-benchmark, once per device: a shader like the city's (four texture reads, light, fog,
 *      tone curve) blended in layers over a multisampled megapixel, timed with a GPU timer query or
 *      a fence. Under half a second, in small batches that never block the page, the first ones
 *      thrown away. What is kept is the raw time; the tier is worked out from it on every load.
 *   3. The limits the browser declares (texture size, memory, cores, touch, real pixels), as caps
 *      and as the answer when the benchmark cannot run.
 *   The GPU's name only breaks ties, and only when it is recognisable.
 */
import { pixelRatioFor, QUALITY, readStored, type QualityName } from "./quality";

export interface Caps {
  gpu: string;
  /** The name says something we recognise. */
  hint: "software" | "weak" | "integrated" | "dedicated" | "";
  maxTexture: number; maxSamples: number; maxVarying: number; vertexTextures: number;
  compressed: string[]; timerQuery: boolean; halfFloat: boolean; anisotropy: number;
  cores: number; memory: number; touch: boolean; phone: boolean; ios: boolean;
  screen: [number, number]; dpr: number; pixels: number;
}
export interface Bench {
  /** Milliseconds of GPU to shade one megapixel, once, with the city's kind of shader. */
  msPerMP: number;
  /** Milliseconds of JavaScript to send a thousand draw calls. */
  msPerKCalls: number;
  method: "timer" | "fence"; samples: number; tookMs: number;
}
export interface Choice {
  tier: QualityName;
  source: "url" | "menu" | "benchmark" | "benchmark (saved)" | "capabilities";
  why: string; caps: Caps; bench: Bench | null;
}

/** All the numbers of the decision, together (to be adjusted with real machines' `?perf=1` reports). */
export const RULES = {
  /** Bump when the benchmark itself changes: old results are then thrown away. */
  version: 1,
  /** ms per megapixel below which a desktop starts on "high" for sure, and the grey zone above it. */
  high: 0.13, highMaybe: 0.2,
  /** Layers a frame of the city paints over each pixel, and how much dearer it is than its shading alone. */
  layers: 2.6, extra: 3,
  /** ms the estimate may take on "medium": desktop, phone. */
  mediumDesktop: 16, mediumPhone: 8,
  /** ms of JavaScript per thousand draw calls past which the processor is the limit. */
  slowCalls: 9,
} as const;

const SOFTWARE = /swiftshader|llvmpipe|softpipe|lavapipe|basic render|software/i;
const WEAK = /mali-(4\d\d|t\d{3})|mali-g(31|51|52|57)\b|adreno[^0-9]*([2-5]\d\d|61\d)\b|powervr|sgx|videocore|hd graphics [2-6]\d\d\b/i;
const DEDICATED = /\b(rtx|gtx)\b|geforce(?!.*\bmx\s?\d)|quadro|radeon (rx [4-9]\d\d\d?|pro [w5]|vii|vega (56|64))|\barc\b.*\ba\d{3}/i;
const INTEGRATED = /vega ([3-9]|1[01])\b|radeon\(tm\) graphics|radeon graphics|radeon \d{3}m|\buhd\b|\biris\b|\bhd graphics\b|intel|adreno|mali|apple/i;
export const nameHint = (n: string): Caps["hint"] =>
  !n || /unknown|or similar/i.test(n) ? "" : SOFTWARE.test(n) ? "software" : WEAK.test(n) ? "weak" : DEDICATED.test(n) ? "dedicated" : INTEGRATED.test(n) ? "integrated" : "";

const probe = (): { gl: WebGL2RenderingContext; canvas: HTMLCanvasElement } | null => {
  try {
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 4;
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
    return gl ? { gl, canvas } : null;
  } catch { return null; }
};

function readCaps(gl: WebGL2RenderingContext | null): Caps {
  const n = navigator as Navigator & { deviceMemory?: number };
  const touch = (n.maxTouchPoints ?? 0) > 0, ua = n.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && n.maxTouchPoints > 1);
  const phone = ios || /Android|Mobile/i.test(ua) || (touch && Math.min(screen.width, screen.height) < 600);
  const get = (p: number): number => { try { return Number(gl?.getParameter(p)) || 0; } catch { return 0; } };
  const ext = (e: string): unknown => { try { return gl?.getExtension(e) ?? null; } catch { return null; } };
  let gpu = "";
  try { const d = ext("WEBGL_debug_renderer_info") as { UNMASKED_RENDERER_WEBGL: number } | null; gpu = String(gl?.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ""); } catch { /* hidden */ }
  return {
    gpu, hint: nameHint(gpu),
    maxTexture: get(0x0d33), maxSamples: get(0x8d57), maxVarying: get(0x8dfc), vertexTextures: get(0x8b4c),
    compressed: ([["astc", "WEBGL_compressed_texture_astc"], ["bc7", "EXT_texture_compression_bptc"], ["s3tc", "WEBGL_compressed_texture_s3tc"], ["etc2", "WEBGL_compressed_texture_etc"]] as const).filter(([, e]) => ext(e)).map(([k]) => k),
    timerQuery: !!ext("EXT_disjoint_timer_query_webgl2"), halfFloat: !!(ext("EXT_color_buffer_float") || ext("EXT_color_buffer_half_float")),
    anisotropy: ext("EXT_texture_filter_anisotropic") ? get(0x84ff) : 1,
    cores: n.hardwareConcurrency || 4, memory: n.deviceMemory || (phone ? 4 : 8), touch, phone, ios,
    screen: [screen.width, screen.height], dpr: +(window.devicePixelRatio || 1).toFixed(2), pixels: Math.round(innerWidth * innerHeight * (window.devicePixelRatio || 1) ** 2),
  };
}

const VERT = `#version 300 es
in vec2 p; out vec2 uv; uniform float uk; void main() { uv = p * 3.0 + float(gl_InstanceID) * 0.37 + uk; gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 o; uniform sampler2D a, b;
void main() {
  vec3 base = texture(a, uv).rgb * texture(a, uv * 0.13).rgb; vec4 m = texture(b, uv * 1.7), s = texture(b, uv * 0.31);
  vec3 n = normalize(vec3(m.xy * 2.0 - 1.0, 1.0)), l = normalize(vec3(0.4, 0.8, 0.45)), v = normalize(vec3(uv * 0.02, 1.0)), h = normalize(l + v);
  float r = 0.3 + s.x * 0.6, r2 = r * r, nh = max(dot(n, h), 0.0), nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.001), d = nh * nh * (r2 * r2 - 1.0) + 1.0, k = r2 * 0.5;
  float spec = r2 * r2 / (3.14 * d * d) * 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k)); vec3 f = vec3(0.04) + 0.96 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  vec3 c = (base * 0.9 + spec * f) * nl * (0.4 + 0.6 * s.y) * 2.4 + base * mix(vec3(0.3, 0.27, 0.22), vec3(0.5, 0.6, 0.8), n.y * 0.5 + 0.5);
  c = mix(c, vec3(0.7, 0.8, 0.9), smoothstep(0.2, 1.0, fract(uv.x * 0.05)));
  c *= 1.6; c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081); c = pow(max(c, 0.0), vec3(0.4545));
  o = vec4(c, 0.5); // blended, so no GPU may skip the layers underneath
}`;

const yieldOnce = (): Promise<void> => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

/** Time the GPU on the city's kind of work. Never longer than `budget` ms, never blocking. */
async function runBench(gl: WebGL2RenderingContext, caps: Caps, budget = 460): Promise<Bench | null> {
  const t0 = performance.now(), left = () => budget - (performance.now() - t0);
  const S = 1024, samples = Math.min(4, caps.maxSamples);
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const p = gl.createProgram()!; gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p);
  await yieldOnce();
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const noise = new Uint32Array(512 * 512); let seed = 7; for (let i = 0; i < noise.length; i++) { seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x297a2d39; noise[i] = seed; }
  const bytes = new Uint8Array(noise.buffer);
  for (let u = 0; u < 2; u++) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
  gl.uniform1i(gl.getUniformLocation(p, "a"), 0); gl.uniform1i(gl.getUniformLocation(p, "b"), 1);
  const uk = gl.getUniformLocation(p, "uk");
  const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, S, S);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer()); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const T = gl.getExtension("EXT_disjoint_timer_query_webgl2") as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  const query = T ? gl.createQuery() : null;
  let fences = !T;

  /** One batch: `side`² pixels, `layers` deep. ms, or -1 if it did not answer in time. */
  const batch = async (side: number, layers: number): Promise<number> => {
    gl.viewport(0, 0, side, side);
    const start = performance.now();
    if (!fences) {
      gl.beginQuery(T!.TIME_ELAPSED_EXT, query!); gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, layers); gl.endQuery(T!.TIME_ELAPSED_EXT); gl.flush();
      while (!gl.getQueryParameter(query!, gl.QUERY_RESULT_AVAILABLE)) { if (left() < 0) return -1; await yieldOnce(); }
      if (gl.getParameter(T!.GPU_DISJOINT_EXT)) return -1;
      const ms = gl.getQueryParameter(query!, gl.QUERY_RESULT) / 1e6;
      if (ms > 0) return ms;
      fences = true; // (some drivers answer 0: time it from outside)
    }
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, layers);
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    if (!f) return -1;
    while (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED) { if (left() < 0) { gl.deleteSync(f); return -1; } await yieldOnce(); }
    gl.deleteSync(f);
    return performance.now() - start;
  };

  // the first ones compile, upload and wake the GPU up: they only say how big the next may be
  let side = 256, layers = 1, last = 0, worst = 0;
  const kept: number[] = [];
  for (let i = 0; left() > 0 && kept.length < 7; i++) {
    const at = performance.now(), ms = await batch(side, layers);
    if (ms < 0) { worst = Math.max(worst, (performance.now() - at) / ((side * side * layers) / 1e6)); break; }
    const perMP = ms / ((side * side * layers) / 1e6);
    last = perMP;
    if (i >= 4 && (ms > 4 || layers >= 200) && side === S) kept.push(perMP);
    // aim at ~9 ms a batch: long enough to measure, short enough not to be noticed
    const mp = Math.min(200, 9 / Math.max(perMP, 1e-4));
    side = mp < 1.05 ? Math.max(128, Math.min(S, Math.round(Math.sqrt(mp * 1e6)))) : S; layers = Math.max(1, Math.min(200, Math.floor((mp * 1e6) / (side * side))));
  }
  const ms = kept.length ? kept.sort((x, y) => x - y)[kept.length >> 1] : last || worst;
  if (!(ms > 0)) return null;

  // how dear a draw call is for this processor: the same tiny triangle, with something to change each time
  gl.viewport(0, 0, 1, 1);
  let calls = 0; const c0 = performance.now();
  while (calls < 1500 && performance.now() - c0 < 12) { for (let i = 0; i < 50; i++) { gl.uniform1f(uk, i); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); } calls += 50; }
  const cpu = ((performance.now() - c0) / calls) * 1000;
  return { msPerMP: +ms.toFixed(4), msPerKCalls: +cpu.toFixed(2), method: fences ? "fence" : "timer", samples: kept.length, tookMs: Math.round(performance.now() - t0) };
}

/** The tier for these numbers. No browser in here: the tests feed it made-up machines. */
export function decideTier(caps: Caps, bench: Bench | null, view: [number, number, number] = [innerWidth, innerHeight, devicePixelRatio]): { tier: QualityName; why: string } {
  if (caps.maxTexture && caps.maxTexture < 4096) return { tier: "low", why: `textures only up to ${caps.maxTexture}` };
  if (caps.memory <= 2 || caps.cores <= 2) return { tier: "low", why: `${caps.cores} cores, ${caps.memory} GB` };
  if (!bench) {
    if (caps.hint === "software" || caps.hint === "weak") return { tier: "low", why: `no benchmark; the name says ${caps.hint}` };
    if (caps.hint === "dedicated" && !caps.phone) return { tier: "high", why: "no benchmark; the name says dedicated" };
    return { tier: "medium", why: "no benchmark: the middle one" };
  }
  const mp = (view[0] * view[1] * pixelRatioFor(QUALITY.medium, view[0], view[1], view[2], caps.phone) ** 2) / 1e6;
  const est = mp * RULES.layers * RULES.extra * bench.msPerMP, most = caps.phone ? RULES.mediumPhone : RULES.mediumDesktop;
  const said = `${bench.msPerMP} ms/MP, about ${est.toFixed(1)} ms on medium (${mp.toFixed(1)} MP, up to ${most})`;
  if (est > most) return { tier: "low", why: said };
  if (bench.msPerKCalls > RULES.slowCalls) return { tier: "low", why: `slow draw calls: ${bench.msPerKCalls} ms per thousand` };
  if (caps.phone) return { tier: "medium", why: said + "; phones stop here" };
  if (bench.msPerMP <= RULES.high) return { tier: "high", why: said };
  if (bench.msPerMP <= RULES.highMaybe && caps.hint === "dedicated") return { tier: "high", why: said + "; close call, the name says dedicated" };
  return { tier: "medium", why: said };
}

const KEY = "da-world:gpu";
const deviceKey = (c: Caps): string => [RULES.version, c.gpu, c.maxTexture, c.maxSamples, c.compressed.join("+"), c.cores, c.memory, c.screen.join("x"), c.dpr].join("|");
function saved(c: Caps): Bench | null {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); return s && s.key === deviceKey(c) && s.bench?.msPerMP > 0 ? s.bench : null; } catch { return null; }
}

let chosen: Choice | null = null;
/** What `chooseQuality` answered (for `?perf=1`). */
export const lastChoice = (): Choice | null => chosen;

/** The tier this machine gets when nobody chooses (what "Auto" in the menus stands for). */
export const autoTier = (): QualityName => (chosen ? decideTier(chosen.caps, chosen.bench).tier : "medium");

export async function chooseQuality(): Promise<Choice> {
  const query = new URLSearchParams(location.search), asked = query.get("q");
  const url = asked && asked in QUALITY ? (asked as QualityName) : null, menu = asked === "auto" ? null : readStored();
  const p = probe(), caps = readCaps(p?.gl ?? null);
  let bench = saved(caps), fresh = false;
  // (a measuring session wants the number even when the tier is already decided)
  if (!bench && p && caps.hint !== "software" && ((!url && !menu) || query.has("perf"))) {
    try { bench = await runBench(p.gl, caps); fresh = !!bench; } catch { bench = null; }
    if (bench) try { localStorage.setItem(KEY, JSON.stringify({ key: deviceKey(caps), at: new Date().toISOString().slice(0, 10), bench })); } catch { /* it will run again */ }
  }
  (p?.gl.getExtension("WEBGL_lose_context") as { loseContext(): void } | null)?.loseContext();
  const auto = decideTier(caps, bench);
  chosen = url ? { tier: url, source: "url", why: `?q=${url} (auto: ${auto.tier})`, caps, bench }
    : menu ? { tier: menu, source: "menu", why: `chosen in the menu (auto: ${auto.tier}, ${auto.why})`, caps, bench }
      : { tier: auto.tier, source: bench ? (fresh ? "benchmark" : "benchmark (saved)") : "capabilities", why: auto.why, caps, bench };
  (window as unknown as Record<string, unknown>).__gfx = { choice: chosen, decideTier, nameHint, RULES };
  return chosen;
}
