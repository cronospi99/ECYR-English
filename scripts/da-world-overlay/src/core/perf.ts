/**
 * `?perf=1`: a measuring overlay for Da World and Taxi Rush, only downloaded when asked for.
 *
 * It reads what a real machine does — frame times (average, 1 % low, p99), milliseconds of
 * JavaScript and, where the browser allows it, of GPU, draw calls and triangles over all passes,
 * memory — next to why the machine got its quality tier, and puts it all in a JSON to copy. "Run
 * test" plays the same sixty seconds everywhere, so two machines' numbers can be compared.
 * The JSON holds the machine, the settings and the numbers; nothing about who is playing.
 */
import type { Engine } from "./engine";
import { lastChoice, RULES } from "./gpu";

declare const __DW_BUILD__: string;

/** The fixed route of a game (taxi/testdrive.ts, game/testwalk.ts). */
export interface PerfRun { name: string; start(): void; ready(): boolean; tick(t: number, dt: number): void; stop(): void }

/* ---------------------------------------------------------------- GPU memory, counted at the source */
const mem = { tex: new Map<WebGLTexture, Map<string, number>>(), rb: new Map<WebGLRenderbuffer, number>(), buf: new Map<WebGLBuffer, number>(), rt: new Set<WebGLTexture>() };
let tracking = false;
const BPP: Record<number, number> = { 0x8229: 1, 0x822b: 2, 0x81a5: 2, 0x822d: 2, 0x881a: 8, 0x8814: 16, 0x88f0: 4, 0x8cad: 8 };
const packedBytes = (f: number): number => // bytes per texel of the block-compressed formats
  f === 0x83f0 || f === 0x83f1 || f === 0x8c4c || f === 0x8c4d || (f >= 0x9274 && f <= 0x9277) ? 0.5
    : (f >= 0x83f2 && f <= 0x83f3) || (f >= 0x8c4e && f <= 0x8c4f) || (f >= 0x9278 && f <= 0x9279) || (f >= 0x8e8c && f <= 0x8e8f) || f === 0x93b0 || f === 0x93d0 ? 1 : 0;
/** Wrap the calls that allocate (never the ones of every frame). Before the first texture. */
export function trackMemory(): void {
  if (tracking) return;
  tracking = true;
  const P = WebGL2RenderingContext.prototype as unknown as Record<string, (...a: never[]) => unknown>;
  const pre = (name: string, fn: (gl: WebGL2RenderingContext, a: number[] & unknown[]) => void): void => {
    const o = P[name];
    P[name] = function (this: WebGL2RenderingContext, ...a: never[]) { try { fn(this, a as unknown as number[] & unknown[]); } catch { /* only bookkeeping */ } return o.apply(this, a); };
  };
  const bound = (gl: WebGL2RenderingContext, t: number): WebGLTexture | null => gl.getParameter(t === 0x0de1 ? 0x8069 : t === 0x806f ? 0x806a : t === 0x8c1a ? 0x8c1d : 0x8514) as WebGLTexture | null;
  const put = (x: WebGLTexture | null, k: string, v: number): void => { if (!x) return; let m = mem.tex.get(x); if (!m) mem.tex.set(x, (m = new Map())); m.set(k, v); };
  const all = (f: number, w: number, h: number, levels: number, depth: number): number => { let b = 0; const k = packedBytes(f) || BPP[f] || 4; for (let i = 0; i < levels; i++) b += Math.max(1, w >> i) * Math.max(1, h >> i) * depth * k; return b; };
  pre("texStorage2D", (gl, [t, l, f, w, h]) => put(bound(gl, t), "all", all(f, w, h, l, t === 0x8513 ? 6 : 1)));
  pre("texStorage3D", (gl, [t, l, f, w, h, d]) => put(bound(gl, t), "all", all(f, w, h, l, d)));
  pre("texImage2D", (gl, a) => { const img = a[a.length - 1] as unknown as { width: number; height: number }; const w = a.length >= 9 ? a[3] : img.width, h = a.length >= 9 ? a[4] : img.height; put(bound(gl, a[0]), a[0] + ":" + a[1], w * h * (BPP[a[2]] || 4)); });
  pre("deleteTexture", (_gl, [x]) => { mem.tex.delete(x as unknown as WebGLTexture); mem.rt.delete(x as unknown as WebGLTexture); });
  pre("framebufferTexture2D", (_gl, a) => { if (a[3]) mem.rt.add(a[3] as unknown as WebGLTexture); });
  const rb = (gl: WebGL2RenderingContext): WebGLRenderbuffer | null => gl.getParameter(0x8ca7) as WebGLRenderbuffer | null;
  pre("renderbufferStorage", (gl, [, f, w, h]) => { const r = rb(gl); if (r) mem.rb.set(r, w * h * (BPP[f] || 4)); });
  pre("renderbufferStorageMultisample", (gl, [, n, f, w, h]) => { const r = rb(gl); if (r) mem.rb.set(r, w * h * (BPP[f] || 4) * Math.max(1, n)); });
  pre("deleteRenderbuffer", (_gl, [r]) => { mem.rb.delete(r as unknown as WebGLRenderbuffer); });
  pre("bufferData", (gl, a) => { const b = gl.getParameter(a[0] === 0x8892 ? 0x8894 : a[0] === 0x8893 ? 0x8895 : 0x8a28) as WebGLBuffer | null; const d = a[1] as unknown as number | ArrayBufferView; if (b) mem.buf.set(b, typeof d === "number" ? d : d?.byteLength ?? 0); });
  pre("deleteBuffer", (_gl, [b]) => { mem.buf.delete(b as unknown as WebGLBuffer); });
}
const mb = (v: number): number => +(v / 1048576).toFixed(1);
function memory(): { texturesMB: number; renderTargetsMB: number; buffersMB: number } {
  let t = 0, r = 0, b = 0;
  for (const [x, m] of mem.tex) for (const v of m.values()) if (mem.rt.has(x)) r += v; else t += v;
  for (const v of mem.rb.values()) r += v;
  for (const v of mem.buf.values()) b += v;
  return { texturesMB: mb(t), renderTargetsMB: mb(r), buffersMB: mb(b) };
}

/* ---------------------------------------------------------------- numbers, without an object a frame */
/** A tenth of a millisecond per bin up to 100 ms, five from there to three seconds. */
const FINE = 1000, BINS = FINE + 580;
const binOf = (ms: number): number => (ms < 100 ? (ms * 10) | 0 : Math.min(BINS - 1, FINE + (((ms - 100) / 5) | 0)));
const msOf = (bin: number): number => (bin < FINE ? (bin + 0.5) / 10 : 102.5 + (bin - FINE) * 5);
class Tally {
  frames = 0; ms = 0; max = 0; over33 = 0; over50 = 0;
  cpu = 0; cpuMax = 0; logic = 0; gpu = 0; gpuN = 0; gpuMax = 0;
  calls = 0; callsMax = 0; tris = 0; trisMax = 0;
  readonly bins = new Uint32Array(BINS);
  reset(): void { this.frames = this.ms = this.max = this.over33 = this.over50 = this.cpu = this.cpuMax = this.logic = this.gpu = this.gpuN = this.gpuMax = this.calls = this.callsMax = this.tris = this.trisMax = 0; this.bins.fill(0); }
  add(ms: number, cpu: number, logic: number, calls: number, tris: number): void {
    this.frames++; this.ms += ms; if (ms > this.max) this.max = ms; if (ms > 33.4) this.over33++; if (ms > 50) this.over50++;
    this.bins[binOf(ms)]++;
    this.cpu += cpu; if (cpu > this.cpuMax) this.cpuMax = cpu; this.logic += logic;
    this.calls += calls; if (calls > this.callsMax) this.callsMax = calls; this.tris += tris; if (tris > this.trisMax) this.trisMax = tris;
  }
  /** The frame time that `q` of the frames stay under. */
  quantile(q: number): number { let n = Math.ceil(this.frames * q); for (let i = 0; i < BINS; i++) if ((n -= this.bins[i]) <= 0) return Math.min(this.max, msOf(i)); return this.max; }
  /** Average fps of the slowest hundredth of the frames. */
  low1(): number { let n = Math.max(1, Math.round(this.frames / 100)); const want = n; let sum = 0; for (let i = BINS - 1; i >= 0 && n > 0; i--) { const k = Math.min(n, this.bins[i]); sum += k * msOf(i); n -= k; } return this.frames ? (1000 * want) / sum : 0; }
  report(): Record<string, number | null> {
    const n = Math.max(1, this.frames), r = (v: number, d = 2): number => +v.toFixed(d);
    return {
      seconds: r(this.ms / 1000, 1), frames: this.frames, fpsAverage: r(this.ms ? (1000 * this.frames) / this.ms : 0, 1), fps1PercentLow: r(this.low1(), 1), fpsP1: r(this.frames ? 1000 / this.quantile(0.99) : 0, 1),
      frameMsAverage: r(this.ms / n), frameMsP50: r(this.quantile(0.5)), frameMsP99: r(this.quantile(0.99)), frameMsMax: r(this.max), framesOver33ms: this.over33, framesOver50ms: this.over50,
      cpuMsAverage: r(this.cpu / n), cpuMsMax: r(this.cpuMax), cpuLogicMsAverage: r(this.logic / n), gpuMsAverage: this.gpuN ? r(this.gpu / this.gpuN) : null, gpuMsMax: this.gpuN ? r(this.gpuMax) : null,
      drawCallsAverage: Math.round(this.calls / n), drawCallsMax: this.callsMax, trianglesAverage: Math.round(this.tris / n), trianglesMax: Math.round(this.trisMax),
    };
  }
}

const CSS = `
#dwPerf{position:fixed;z-index:99999;left:calc(6px + env(safe-area-inset-left));top:max(33vh,96px);font:600 12px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#e9f2ff;pointer-events:none;-webkit-user-select:none;user-select:none;text-align:left}
#dwPerf button{font:inherit;color:inherit;pointer-events:auto;touch-action:manipulation;cursor:pointer;border:1px solid #4a5a78;background:#1b2740;border-radius:9px;min-height:44px;padding:6px 12px}
#dwPerf .pill{display:block;opacity:.86;font-size:11px;min-height:30px;padding:4px 12px;background:rgba(10,16,30,.82);border-radius:15px;white-space:nowrap}
#dwPerf .box{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:auto;width:min(94vw,520px);max-height:calc(100dvh - 12px);overflow:auto;background:rgba(10,16,30,.94);border:1px solid #33415e;border-radius:12px;padding:10px 12px;box-sizing:border-box}
#dwPerf .box[hidden]{display:none} #dwPerf pre{margin:0 0 8px;font:inherit;white-space:pre-wrap;word-break:break-word}
#dwPerf .row{display:flex;gap:8px;flex-wrap:wrap} #dwPerf .go{background:#ffcf26;color:#10131a;border-color:#ffcf26;flex:1 1 100%;font-size:15px}
#dwPerf textarea{width:100%;height:130px;box-sizing:border-box;margin-top:8px;font:11px ui-monospace,monospace;background:#0b1220;color:#cfe1ff;border:1px solid #33415e;border-radius:8px;pointer-events:auto;-webkit-user-select:text;user-select:text}`;

const WARM = 5, LONG = 60;

export function startPerf(engine: Engine, app: string, run: PerfRun): void {
  const r = engine.renderer, gl = r.getContext() as WebGL2RenderingContext;
  r.info.autoReset = false; // the sum of every pass of the frame, not the last one's
  const session = new Tally(), test = new Tally(), choice = lastChoice(), born = performance.now();
  let testDone = false, testing = 0 /* 0 no, 1 getting ready, 2 warming up, 3 measuring */, testT = 0;

  /* ---- the last ten seconds ---- */
  const RING = 1500, ring = new Float32Array(RING), scratch = new Float32Array(RING);
  let head = 0, held = 0, ringMs = 0;
  /* ---- GPU timer ---- */
  const T = gl.getExtension("EXT_disjoint_timer_query_webgl2") as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  const free: WebGLQuery[] = [], busy: WebGLQuery[] = [];
  if (T) for (let i = 0; i < 6; i++) free.push(gl.createQuery()!);
  // (a lost context takes its queries with it)
  r.domElement.addEventListener("webglcontextrestored", () => { free.length = busy.length = 0; if (T) for (let i = 0; i < 6; i++) free.push(gl.createQuery()!); });
  // Real time between frames. The game's own step is cut at 1/20 s, so a test on that clock would
  // take minutes on a phone at 8 fps; and a tab that was hidden, or a phone asleep, is not a slow frame.
  let step = 0, lost = true, away = false;
  document.addEventListener("visibilitychange", () => { away = true; });
  let gpuNow = 0, last = 0, t0 = 0, tDraw = 0, own = 0, ownN = 0, programs = r.info.programs?.length ?? 0;
  /* ---- heap: how fast it fills, and when it is emptied ---- */
  const heapOf = (): number => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0;
  let heapLast = 0, heapGrown = 0, heapFrames = 0, collections = 0, longAfterGc = 0;

  const pollGpu = (): void => {
    if (!T || !busy.length) return;
    const q = busy[0];
    if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return;
    busy.shift(); free.push(q);
    if (gl.getParameter(T.GPU_DISJOINT_EXT)) return;
    gpuNow = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
    for (const k of testing === 3 ? [session, test] : [session]) { k.gpu += gpuNow; k.gpuN++; if (gpuNow > k.gpuMax) k.gpuMax = gpuNow; }
  };
  engine.meter = {
    begin(now) { t0 = now; step = t0 - last; lost = !last || away || step > 5000; last = t0; away = false; r.info.reset(); },
    render(draw) {
      tDraw = performance.now();
      const q = T && free.length ? free.pop()! : null;
      if (q) gl.beginQuery(T!.TIME_ELAPSED_EXT, q);
      draw();
      if (q) { gl.endQuery(T!.TIME_ELAPSED_EXT); busy.push(q); }
    },
    end() {
      const t1 = performance.now(), frame = step;
      if (lost) return;
      const calls = r.info.render.calls, tris = r.info.render.triangles, cpu = t1 - t0, logic = tDraw - t0;
      session.add(frame, cpu, logic, calls, tris);
      if (testing === 3) test.add(frame, cpu, logic, calls, tris);
      ringMs += frame - (held === RING ? ring[head] : 0); ring[head] = frame; head = (head + 1) % RING; if (held < RING) held++;
      while (held > 1 && ringMs > 10000) { ringMs -= ring[(head - held + RING) % RING]; held--; }
      const h = heapOf();
      if (h) { if (h < heapLast - 5e5) { collections++; if (frame > 33.4) longAfterGc++; } else if (h > heapLast && heapLast) { heapGrown += h - heapLast; heapFrames++; } heapLast = h; }
      const n = r.info.programs?.length ?? 0;
      if (n !== programs) { engine.note(`shaders ${programs} -> ${n}`); programs = n; }
      pollGpu();
      own += performance.now() - t1; ownN++;
    },
  };

  /* ---- the face ---- */
  const css = document.createElement("style"); css.textContent = CSS; document.head.append(css);
  const root = document.createElement("div"); root.id = "dwPerf";
  root.innerHTML = '<button class="pill" type="button" aria-label="Performance panel"></button><div class="box"><pre></pre><div class="row"><button class="go" type="button" data-a="run"></button><button type="button" data-a="copy">Copy JSON</button><button type="button" data-a="save">Download</button><button type="button" data-a="reset">Reset</button><button type="button" data-a="close">Hide</button></div></div>';
  document.body.append(root);
  const pill = root.querySelector<HTMLButtonElement>(".pill")!, box = root.querySelector<HTMLElement>(".box")!, text = root.querySelector("pre")!, go = root.querySelector<HTMLButtonElement>(".go")!;
  for (const e of ["pointerdown", "touchstart", "keydown", "click"]) root.addEventListener(e, (x) => x.stopPropagation()); // the game must not hear it

  const now10 = (): { fps: number; low: number; p99: number; ms: number } => {
    for (let i = 0; i < held; i++) scratch[i] = ring[(head - held + i + RING) % RING];
    const s = scratch.subarray(0, held).sort(), worst = Math.max(1, Math.round(held / 100)); let sum = 0;
    for (let i = held - worst; i < held; i++) sum += s[i] ?? 0;
    return { fps: ringMs ? (held * 1000) / ringMs : 0, low: sum ? (1000 * worst) / sum : 0, p99: s[Math.min(held - 1, Math.floor(held * 0.99))] ?? 0, ms: held ? ringMs / held : 0 };
  };
  const report = (): Record<string, unknown> => {
    const c = choice?.caps, w = now10(), info = r.info, ua = navigator.userAgent;
    return {
      app, build: typeof __DW_BUILD__ === "string" ? __DW_BUILD__ : "dev", date: new Date().toISOString(),
      device: c ? { gpu: c.gpu || "(hidden)", gpuHint: c.hint || "(none)", browser: ua, cores: c.cores, memoryGB: c.memory, touch: c.touch, phone: c.phone, screen: c.screen.join("x"), limits: { texture: c.maxTexture, samples: c.maxSamples, varyings: c.maxVarying, vertexTextures: c.vertexTextures, anisotropy: c.anisotropy, compressed: c.compressed, halfFloat: c.halfFloat, timerQuery: c.timerQuery } } : null,
      quality: { tier: engine.quality.name, chosenBy: choice?.source, why: choice?.why, benchmark: choice?.bench ?? null, rules: RULES },
      picture: { css: `${innerWidth}x${innerHeight}`, canvas: `${r.domElement.width}x${r.domElement.height}`, megapixels: +((r.domElement.width * r.domElement.height) / 1e6).toFixed(2), devicePixelRatio: +devicePixelRatio.toFixed(2), pixelRatio: +r.getPixelRatio().toFixed(2), resolutionScale: engine.pixelScale, path: engine.post.direct ? "direct" : "hdr", canvasSamples: gl.getParameter(gl.SAMPLES), shadowMap: engine.quality.shadowMap },
      memory: { ...memory(), geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs?.length ?? 0, jsHeapMB: heapOf() ? mb(heapOf()) : null, jsKBPerFrame: heapFrames ? +(heapGrown / Math.max(1, session.frames) / 1024).toFixed(1) : null, collections, longFramesAtCollection: longAfterGc },
      last10s: { fpsAverage: +w.fps.toFixed(1), fps1PercentLow: +w.low.toFixed(1), frameMsAverage: +w.ms.toFixed(2), frameMsP99: +w.p99.toFixed(2) },
      session: session.report(), test: testDone ? { name: run.name, governor: "off during the test", ...test.report() } : null,
      overlayMsPerFrame: ownN ? +(own / ownN).toFixed(3) : 0,
      changes: engine.log.map((l) => ({ second: +((l.t - born) / 1000).toFixed(1), what: l.what })),
    };
  };
  const json = (): string => JSON.stringify(report(), null, 1);
  const flash = (s: string): void => { pill.textContent = s; hold = performance.now() + 2200; };
  let hold = 0;
  const byHand = (s: string): void => { // no clipboard (an iframe, http, an old phone): select it for them
    let a = box.querySelector("textarea");
    if (!a) { a = document.createElement("textarea"); a.readOnly = true; box.append(a); }
    a.value = s; a.focus(); a.select(); a.setSelectionRange(0, s.length);
    let ok = false; try { ok = document.execCommand("copy"); } catch { /* selected at least */ }
    flash(ok ? "Copied" : "Select all and copy");
  };
  const save = (): void => { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([json()], { type: "application/json" })); a.href = u; a.download = `perf-${app.toLowerCase().replace(/ /g, "-")}-${engine.quality.name}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };

  const show = (open: boolean): void => { box.hidden = !open; paint(); };
  const paint = (): void => {
    const s0 = performance.now(), w = now10();
    if (s0 > hold) pill.textContent = testing === 3 ? `TEST ${Math.ceil(LONG - testT)} s · ${w.fps.toFixed(0)} fps` : testing ? "TEST: getting ready…" : `${w.fps.toFixed(0)} fps · ${w.ms.toFixed(1)} ms · ${r.info.render.calls} dc · ${engine.quality.name}`;
    go.textContent = testing ? "Stop the test" : testDone ? "▶ Run the test again (60 s)" : "▶ Run test (60 s)";
    if (!box.hidden) {
      const s = (testDone ? test : session).report(), m = memory(), c = choice?.caps;
      text.textContent = `${testDone ? "TEST, 60 s on the fixed route" : "SESSION"}\nfps ${s.fpsAverage} avg · ${s.fps1PercentLow} low 1% · p99 ${s.frameMsP99} ms · max ${s.frameMsMax} ms\nCPU ${s.cpuMsAverage} ms (logic ${s.cpuLogicMsAverage}) · GPU ${s.gpuMsAverage ?? "n/a"} ms\ndraw calls ${s.drawCallsAverage} (max ${s.drawCallsMax}) · triangles ${Math.round(Number(s.trianglesAverage) / 1000)}k (max ${Math.round(Number(s.trianglesMax) / 1000)}k)\nlast 10 s: ${w.fps.toFixed(0)} fps · ${w.low.toFixed(0)} low · ${w.ms.toFixed(1)} ms\n${engine.quality.name} · ${engine.post.direct ? "direct" : "hdr"} · ${r.domElement.width}x${r.domElement.height} (x${r.getPixelRatio().toFixed(2)} of ${devicePixelRatio.toFixed(2)})\ntextures ${m.texturesMB} MB · targets ${m.renderTargetsMB} MB · buffers ${m.buffersMB} MB · ${r.info.programs?.length ?? 0} shaders${heapLast ? ` · heap ${mb(heapLast)} MB` : ""}\n${c?.gpu || "GPU name hidden"}\n${choice?.source}: ${choice?.why}\n${choice?.bench ? `benchmark ${choice.bench.msPerMP} ms/MP (${choice.bench.method}, ${choice.bench.tookMs} ms)` : "no benchmark"}${engine.log.length > 1 ? `\nlast change: ${engine.log[engine.log.length - 1].what}` : ""}`;
    }
    own += performance.now() - s0;
  };
  const stop = (done: boolean): void => {
    testing = 0; testDone = done; run.stop(); engine.note(done ? "test done" : "test stopped"); show(true);
  };
  const begin = (): void => { testDone = false; test.reset(); testT = 0; testing = 1; engine.note("test"); box.querySelector("textarea")?.remove(); box.hidden = true; run.start(); paint(); };
  engine.onUpdate((dt) => {
    if (!testing) return;
    if (testing === 1) { if (!run.ready()) return; testing = 2; testT = -WARM; }
    testT += lost ? dt : step / 1000;
    if (testing === 2 && testT >= 0) testing = 3;
    run.tick(Math.max(0, testT), dt);
    if (testT >= LONG) stop(true);
  });

  pill.addEventListener("click", () => show(box.hidden));
  box.addEventListener("click", (e) => {
    const a = (e.target as HTMLElement).dataset.a;
    if (a === "run") { if (testing) stop(false); else begin(); }
    else if (a === "copy") { const s = json(); if (navigator.clipboard?.writeText) navigator.clipboard.writeText(s).then(() => flash("Copied"), () => byHand(s)); else byHand(s); }
    else if (a === "save") save();
    else if (a === "reset") { session.reset(); test.reset(); testDone = false; held = 0; ringMs = 0; heapGrown = heapFrames = collections = longAfterGc = 0; own = ownN = 0; paint(); }
    else if (a === "close") show(false);
  });
  setInterval(paint, 500);
  show(true);
  (window as unknown as Record<string, unknown>).__perf = { report, begin, get testing() { return testing; }, get done() { return testDone; } };
}
