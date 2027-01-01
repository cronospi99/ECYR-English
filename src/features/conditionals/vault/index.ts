/* The vault of the main menu: a whole 3D scene that opens and floods when the player presses Play.
   No React here. Everything it takes from the GPU is given back by `dispose`. */
import * as THREE from 'three';
import { createUniforms, glowMaterial, loadTextures } from '../scene/materials';
import { assemble, createMats } from '../scene/props';
import { Post } from '../scene/post';
import { Governor } from '../scene/index';
import { BOLTS, CALM_MS, LONG, SHORT, calmAt, cues, poseAt, rest, type Cue, type Plan } from './timeline';
import { BOLT_ANGLE, LAY, REACH, layOf, mainOf, pulled } from './gears';
import { AXIS, PENDANTS, buildBolt, buildLay, buildLeaf, buildMain, buildPendant, buildTunnel, buildWheel } from './machine';
import { BULBS, C, DIALS, EYES, HINGE, SCONCES, TUBES, TUBE_H, buildNeedle, buildWall } from './model';
import { LOW_LIGHT, TUBE_LIGHT, createWet, agedMetal, bulbs, burst, city, eyes, flood, floor, jets, lens, liquid, mist, roomLight, specks, veined } from './wet';

export type { Cue, Plan } from './timeline';
export type VaultTier = 'low' | 'medium' | 'high';
export interface VaultOptions { tier?: VaultTier | 'auto'; reduced?: boolean }
/** `free` is the part of the canvas the panel leaves uncovered, in CSS pixels. Without it the usual layout is assumed. */
export interface VaultFrame { width: number; height: number; free?: { x: number; y: number; w: number; h: number } }
export interface OpenOptions { quick?: boolean; plan?: Plan; onCue?: (name: Cue, seconds: number) => void }

const TIERS = {
  low: { fine: false, dpr: 1.25, pixels: 0.8e6, shadow: 1024, mips: 3, mirror: 0, points: 0.4, jets: 16, grid: [32, 30], round: [30, 20] },
  medium: { fine: true, dpr: 1.5, pixels: 1.6e6, shadow: 1536, mips: 4, mirror: 0.42, points: 1, jets: 34, grid: [60, 54], round: [52, 38] },
  high: { fine: true, dpr: 2, pixels: 3e6, shadow: 2048, mips: 5, mirror: 0.5, points: 1, jets: 34, grid: [84, 76], round: [80, 60] },
} as const;
/** Distance and height of the eye; the picture is moved with the lens so walls stay upright. */
const EYE = { x: -0.9, y: 2.25, z: 12 };
/** Where each bolt strikes, in the order they are pulled. */
const BOLT_AT = BOLT_ANGLE.map((a): [number, number, number] => [C.x + Math.cos(a) * 3.0 - Math.sin(a) * AXIS, C.y + Math.sin(a) * 3.0 + Math.cos(a) * AXIS, 0.6]);

export function createVaultView(canvas: HTMLCanvasElement, { tier: wanted = 'medium', reduced = false }: VaultOptions = {}) {
  const tier: VaultTier = wanted === 'auto' ? 'medium' : wanted, T = TIERS[tier], governor = new Governor();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x010202, 1);

  const scene = new THREE.Scene(), u = createUniforms(), w = createWet(), glow = { value: [1, 1, 1, 1, 1, 1, 1, 1] };
  const mats = createMats(u, glowMaterial(u, glow)), camera = new THREE.PerspectiveCamera(40, 1, 0.3, 60), back = new THREE.PerspectiveCamera();
  mats.metal.dispose(); mats.metal = agedMetal(u); mats.stone.dispose(); mats.stone = veined(u);
  let env = roomLight(renderer);
  scene.environment = env.texture; scene.environmentIntensity = 1;
  u.uLevel.value = -0.3;

  // ---------------------------------------------------------------- pieces
  const wall = assemble(buildWall(T.fine), mats), tunnel = assemble(buildTunnel(T.fine), mats), ground = floor(u, w, T.mirror > 0);
  tunnel.visible = false; tunnel.traverse((o) => { o.castShadow = false; });
  const leaf = new THREE.Group(), body = new THREE.Group(), works = new THREE.Group(), wheel = assemble(buildWheel(T.fine), mats), lay = [0, 1].map((k) => assemble(buildLay(T.fine, k), mats)), mainGear = assemble(buildMain(T.fine), mats);
  leaf.position.set(HINGE.x, 0, HINGE.z); body.position.set(-HINGE.x, 0, -HINGE.z); works.position.set(C.x, C.y, 0); leaf.add(body);
  if (!T.fine) [...lay, mainGear].forEach((o) => o.traverse((m) => { m.castShadow = false; }));
  lay.forEach((o, k) => o.position.set(Math.cos(LAY[k]) * REACH, Math.sin(LAY[k]) * REACH, 0));
  const bolts = new THREE.InstancedMesh(buildBolt(T.fine).geometry('metal'), mats.metal, BOLTS);
  bolts.castShadow = bolts.receiveShadow = true; bolts.frustumCulled = false; bolts.name = 'bolts';
  works.add(wheel, ...lay, mainGear, bolts);
  body.add(assemble(buildLeaf(T.fine), mats), works, eyes(u));
  const row = bulbs(T.fine ? 10 : 7), tubes = liquid(u, w, T.fine ? 24 : 12), lanterns = assemble(buildPendant(T.fine), mats), pendants = PENDANTS.map(([x, y, z], k) => { const o = k ? lanterns.clone() : lanterns; o.position.set(x, y, z); return o; });
  const needles = new THREE.InstancedMesh(buildNeedle().geometry('metal'), mats.metal, DIALS.length);
  needles.frustumCulled = false; needles.name = 'needles';
  const fog = mist(u, w), water = flood(u, w, T.grid[0], T.grid[1], T.mirror > 0), mass = burst(u, w, T.round[0], T.round[1], T.mirror > 0), spouts = jets(u, w, T.jets), dust = specks(u, w, T.points, BOLT_AT), under = lens(u, w);
  scene.add(wall, tunnel, ground, leaf, needles, city(u, T.fine), row.mesh, tubes, ...pendants, fog, water, mass, spouts, dust, under);

  // ---------------------------------------------------------------- light: one that draws shadows, the rest are lamps
  const key = new THREE.SpotLight(0xf3ebdc, 300, 30, 0.5, 0.75, 1.9);
  key.position.set(-5.2, 9.2, 9.5); key.target.position.set(0.3, 3.2, 0);
  key.castShadow = true; key.shadow.mapSize.set(T.shadow, T.shadow); key.shadow.camera.near = 4; key.shadow.camera.far = 20; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
  const lampLights: [THREE.PointLight, number][] = [];
  const lamp = (p: THREE.Vector3, c: number, power: number, reach: number) => { const l = new THREE.PointLight(c, power, reach, 1.8); l.position.copy(p); l.layers.enableAll(); scene.add(l); lampLights.push([l, power]); };
  SCONCES.forEach(([x, y, z]) => lamp(new THREE.Vector3(x * 0.95, y + 0.1, z + 1.5), 0xffa458, 11, 8));
  if (T.fine) { LOW_LIGHT.forEach((p) => lamp(p, 0xffab6b, 4.2, 5.5)); TUBE_LIGHT.forEach((p) => lamp(p, 0x3cc896, 3.4, 4.5)); } else lamp(new THREE.Vector3(0, 0.5, BULBS.z + 0.5), 0xffab6b, 7, 7);
  const deep = new THREE.PointLight(0xffab62, 0, 14, 1.5); deep.position.set(0, C.y + 0.9, -3.4); deep.layers.enableAll(); scene.add(deep); // the lamps of the passage
  const cold = new THREE.DirectionalLight(0x58c4c0, 1.15); cold.position.set(-9, 8, 5); cold.target.position.set(-3, 2, 0); cold.layers.enableAll(); // the sea, somewhere up to the left
  key.layers.enableAll(); scene.add(key, key.target, cold, cold.target);
  // the same lamps as the shaders see them
  const set = (i: number, x: number, y0: number, z: number, r: number, y1: number, c: [number, number, number]) => { u.uLampA.value[i].set(x, y0, z, r); u.uLampB.value[i] = y1; u.uLampC.value[i].set(...c); };
  SCONCES.forEach(([x, y, z], i) => set(i, x, y - 0.5, z, 0.3, y + 0.6, [3.6, 1.65, 0.5]));
  TUBES.forEach(([x, y, z], i) => set(i + 4, x, y, z, 0.16, y + TUBE_H, [0.05, 0.95, 0.42]));
  for (const [i, s] of [[2, -1], [3, 1]]) set(i, s * 1.6, 0.14, BULBS.z, 0.5, 0.26, [1.5, 0.6, 0.14]);
  EYES.forEach(([x, y], i) => set(i + 7, x, y - 0.4, 0.25, 0.5, y + 0.4, [0.02, 0.13, 0.12]));
  set(6, 0, C.y, -4, 0.6, C.y + 0.9, [1.6, 0.75, 0.22]); set(9, 0, 3, -5, 0.5, 4, [0, 0, 0]);
  const lampBase = u.uLampC.value.map((v) => v.clone()), hazeOf = [1, 1, 0.5, 0.5, 0.7, 0.7];

  const post = new Post(renderer, u, T.mips, true, T.fine), mirror = T.mirror ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: false }) : null;
  w.grab.value = post.grab!.texture; w.mirror.value = mirror?.texture ?? null; w.near.value.set(camera.near, camera.far);
  Object.assign(post.look, { exposure: 1.04, bloom: 0.42, haze: 1, vignette: 0.62, grain: 0.026 });

  // ---------------------------------------------------------------- state
  const pose = rest(), M = new THREE.Matrix4(), N = new THREE.Matrix4();
  let frame: VaultFrame = { width: canvas.clientWidth || 2, height: canvas.clientHeight || 2 }, size = { S: 100, sx: 0, sy: 0 };
  let paused = false, disposed = false, lost = false, ready = false, raf = 0, last = 0, clock = 0, over = false, hint = 0, hintSpeed = 0, mx = 0, my = 0, px = 0, py = 0;
  let run: { start: number; total: number; plan: Plan; next: number; list: [number, Cue][]; onCue?: OpenOptions['onCue']; done: () => void; promise: Promise<void>; skip: number; film: number } | null = null, black = false, watchdog = 0;

  function resize(f: VaultFrame) {
    frame = f;
    const W = Math.max(2, f.width), H = Math.max(2, f.height), dpr = Math.min(window.devicePixelRatio || 1, T.dpr, Math.sqrt(T.pixels / (W * H))) * governor.scale;
    renderer.setPixelRatio(1); renderer.setSize(Math.max(2, Math.round(W * dpr)), Math.max(2, Math.round(H * dpr)), false);
    post.setSize(canvas.width, canvas.height); mirror?.setSize(Math.ceil(canvas.width * T.mirror), Math.ceil(canvas.height * T.mirror));
    w.res.value.set(canvas.width, canvas.height);
    const tall = W / H < 0.85, left = Math.min(W * 0.5, 620 + W * 0.066), free = f.free ?? (tall ? { x: 0, y: 0, w: W, h: H * 0.5 } : { x: left, y: 0, w: W - left, h: H });
    // pixels per metre at the wall: the ring, its posts and lamps in the free part; the floor always shows
    const S = tall ? Math.min(free.w / 8.6, free.h / 7.4) : Math.min(H * 0.102, free.w / 9.6), cx = tall ? free.x + free.w / 2 : free.x + free.w - Math.min(5.5 * S, free.w * 0.58), cy = tall ? free.y + free.h * 0.5 : Math.min(H * 0.4, H * 0.5);
    size = { S, sx: cx, sy: cy };
  }
  function place() {
    const W = frame.width, H = frame.height, sway = reduced ? 0 : 1, t = clock, k = pose.shake * sway, z = EYE.z + pose.back * sway * (pose.back < 0 && W < H ? 0.45 : 1); // a narrow screen would lose the side bolts
    camera.position.set(EYE.x + px * 0.28 * sway + Math.sin(t * 0.23) * 0.05 * sway + k * 0.05 * Math.sin(t * 31), EYE.y + py * 0.14 * sway + Math.sin(t * 0.31) * 0.03 * sway + k * 0.06 * Math.sin(t * 37 + 1), z);
    camera.rotation.set(k * 0.004 * Math.sin(t * 29), k * 0.004 * Math.sin(t * 23 + 2), k * 0.007 * Math.sin(t * 19));
    // the door's centre stays where the layout wants it while the eye moves a little
    const f = size.S * EYE.z, e = camera.projectionMatrix.elements, x = (2 * size.sx) / W - 1, y = 1 - (2 * size.sy) / H, n = camera.near, far = camera.far;
    e.fill(0); e[0] = (2 * f) / W; e[5] = (2 * f) / H; e[8] = (e[0] * (C.x - camera.position.x)) / z - x; e[9] = (e[5] * (C.y - camera.position.y)) / z - y; e[10] = -(far + n) / (far - n); e[11] = -1; e[14] = (-2 * far * n) / (far - n);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    w.px.value = (f / H) * canvas.height;
  }
  function apply() {
    const t = clock, turn = pose.wheel + hint;
    wheel.rotation.z = turn; mainGear.rotation.z = mainOf(turn); lay.forEach((o, k) => { o.rotation.z = layOf(turn, k); }); leaf.rotation.y = -pose.leaf;
    for (let i = 0; i < BOLTS; i++) { // the sector pulls it; at the end it knocks on its bracket and comes back a little
      const since = pose.struck[i], knock = since < 1 ? 0.03 * Math.exp(-since * 13) * Math.abs(Math.sin(since * 34)) : 0;
      M.makeRotationZ(BOLT_ANGLE[i]).multiply(N.makeTranslation(knock - pulled(turn, i), 0, 0)); bolts.setMatrixAt(i, M);
    }
    pendants.forEach((o, k) => { o.rotation.set(pose.sway[1] * (k ? 0.8 : 1) + 0.006 * Math.sin(t * 1.3 + k), 0, pose.sway[0] * (k ? 1 : 0.85) + 0.008 * Math.sin(t * 1.1 + k * 2)); });
    bolts.instanceMatrix.needsUpdate = true;
    DIALS.forEach(([x, y, z, r], i) => { const v = Math.max(0, Math.min(1.04, pose.dials * (1.05 - 0.04 * (i % 3)))), a = -2.05 + 4.1 * v + 0.035 * Math.sin(t * (7 + i) + i) * (0.35 + v) + hint * 0.9; M.makeRotationZ(-a).setPosition(x, y, z).multiply(N.makeScale(r, r, 0.14)); needles.setMatrixAt(i, M); });
    needles.instanceMatrix.needsUpdate = true;
    // living light: slow breathing and a rare tremble, far below anything that flashes
    const live = (q: number) => 1 - 0.05 * (0.5 + 0.5 * Math.sin(t * 2.1 + q * 4)) - 0.05 * Math.max(0, Math.sin(t * 0.7 + q * 9)) * (0.5 + 0.5 * Math.sin(t * 6.3 + q));
    const dim = pose.lights, half = Math.ceil(BULBS.n / 2), lit = (k: number) => { const a = k < 0 ? pose.bulbs : k ? pose.bulbs.slice(-half) : pose.bulbs.slice(0, half); return a.reduce((x, y) => x + y, 0) / a.length; };
    lampLights.forEach(([l, p], i) => { const green = i > 3; l.intensity = p * (green ? (0.55 + 0.45 * dim) * (1 + 0.25 * pose.steam) : dim) * live(i) * (i === 2 || i === 3 ? lit(T.fine ? i - 2 : -1) : 1); });
    const out = 1 - pose.tunnel, wash = out * (0.35 + 0.65 * dim); // first the lamps of the passage, then what the water throws back on the leaf
    deep.intensity = pose.leaf > 0.001 ? 46 * pose.tunnel + 11 * wash : 0; deep.color.setRGB(1 - 0.55 * out, 0.41 + 0.5 * out, 0.13 + 0.72 * out); deep.position.set(1.2 * out, C.y + 0.9 - 0.5 * out, -3.4 + 5.6 * out); row.on.array.set(pose.bulbs); row.on.needsUpdate = true; (tubes.material as THREE.ShaderMaterial).uniforms.uGain.value = 0.7 + 0.3 * dim + 0.35 * pose.steam;
    key.intensity = 300 * (0.45 + 0.55 * dim);
    glow.value = [dim * live(0), dim * live(2), 1, pose.tunnel, 0.55 + 0.45 * dim, 0.62 + 0.3 * dim, 1, 1];
    u.uLampC.value.forEach((v, i) => v.copy(lampBase[i]).multiplyScalar((i < 4 ? dim : 0.6 + 0.4 * dim) * live(i) * (i < 6 ? hazeOf[i] : i === 6 ? (pose.leaf > 0.05 ? pose.tunnel * Math.min(1, pose.leaf) : 0) : 1) * (i === 2 || i === 3 ? lit(i - 2) : 1)));
    w.front.value = pose.front; w.level.value = pose.level; w.nose.value.set(...pose.nose); w.fill.value.set(...pose.fill); w.speed.value.set(...pose.speed); w.body.value.set(...pose.body); w.shock.value = pose.shock; w.steam.value = pose.steam; w.boil.value = pose.boil; w.power.value = pose.power; w.leaf.value = pose.leaf; w.leak.value = pose.leak; w.line.value = pose.line; w.struck.value = pose.struck;
    u.uTime.value = t; w.film.value = t; u.uLevel.value = -0.3 + Math.min(2.6, pose.level * 1.2);
    tunnel.visible = pose.leaf > 0.002 || warming; water.visible = pose.front > 0 || warming; mass.visible = pose.body[0] + pose.body[1] > 0.01 || warming; spouts.visible = pose.leak > 0.01 || pose.power > 0.05 || warming; under.visible = pose.line > 0.02 || warming;
    post.look.exposure = 1.04 * (1 - pose.black); post.look.grain = 0.026 * (1 - pose.black); post.look.haze = 1 + 1.3 * pose.power; post.look.bloom = 0.42;
  }
  let warming = false;
  function draw() {
    place(); apply();
    renderer.info.reset(); scene.updateMatrixWorld();
    const R = renderer;
    R.shadowMap.needsUpdate = true;
    camera.updateMatrixWorld(); camera.layers.set(0);
    if (mirror) { // the room as the wet floor sees it: same eye under the floor, upside down
      const e = camera.projectionMatrix.elements;
      back.position.set(camera.position.x, -camera.position.y, camera.position.z); back.rotation.set(-camera.rotation.x, camera.rotation.y, Math.PI - camera.rotation.z, 'YXZ');
      back.projectionMatrix.copy(camera.projectionMatrix); back.projectionMatrix.elements[8] = -e[8]; back.projectionMatrixInverse.copy(back.projectionMatrix).invert(); back.updateMatrixWorld();
      ground.visible = false; const held = tunnel.visible; tunnel.visible = false;
      const small = [...lay, mainGear]; small.forEach((o) => { o.visible = false; }); // too fine to be told apart on wet stone
      R.setRenderTarget(mirror); R.clear(); R.render(scene, back); small.forEach((o) => { o.visible = true; });
      ground.visible = true; tunnel.visible = held;
    }
    R.setRenderTarget(post.main); R.clear(); R.render(scene, camera);
    if (water.visible || spouts.visible || mass.visible) post.takeGrab(camera);
    R.setRenderTarget(post.main); camera.layers.set(1); R.render(scene, camera);
    if (under.visible) { post.takeGrab(camera); R.setRenderTarget(post.main); camera.layers.set(2); R.render(scene, camera); }
    post.finish(camera);
  }
  function finish() {
    if (!run) return;
    const r = run; run = null; black = true; clearTimeout(watchdog);
    pose.black = 1;
    if (!disposed && !lost && ready) draw();
    for (const [t, name] of r.list.slice(r.next)) if (name === 'black') r.onCue?.(name, t);
    r.done();
  }
  /** Moves the film to second s and sends the cues that were passed. */
  function film(s: number) {
    if (!run) return;
    run.film = s;
    while (run && run.next < run.list.length && run.list[run.next][0] <= s && run.list[run.next][1] !== 'black') { const [t, name] = run.list[run.next++]; run.onCue?.(name, t); }
    if (!run) return;
    if (reduced) calmAt(s, pose); else poseAt(s, run.plan, pose);
    if (run.skip) pose.black = Math.max(pose.black, Math.min(1, (performance.now() - run.skip) / 220));
    if (s >= run.total || (run.skip && pose.black >= 1)) finish();
  }
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (disposed || lost || !ready || document.hidden || (paused && !run) || black) { last = 0; return; }
    const ms = last ? now - last : 16; last = now;
    if (!run && wanted === 'auto') { const before = governor.scale; governor.frame(ms); if (governor.scale !== before) resize(frame); }
    step(Math.min(0.05, ms / 1000));
    if (run) film((performance.now() - run.start) / 1000);
    if (!black) draw();
  };
  function step(dt: number) {
    clock = (clock + dt) % 3600;
    const a = 1 - Math.exp(-dt * 3); px += (mx - px) * a; py += (my - py) * a;
    hintSpeed += ((over && !run ? 0.17 : 0) - hint) * 90 * dt - hintSpeed * 11 * dt; hint += hintSpeed * dt;
  }
  const onMove = (e: PointerEvent) => { if (e.pointerType === 'touch') return; mx = (e.clientX / innerWidth) * 2 - 1; my = 1 - (e.clientY / innerHeight) * 2; };
  const onHide = () => { if (document.hidden && run) finish(); };
  const onLost = (e: Event) => { e.preventDefault(); lost = true; if (run) finish(); };
  const onBack = () => { if (disposed) return; lost = false; env.dispose(); env = roomLight(renderer); scene.environment = env.texture; if (black) draw(); };
  addEventListener('pointermove', onMove, { passive: true }); document.addEventListener('visibilitychange', onHide);
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack);

  let textures: THREE.Texture[] = [];
  resize(frame);
  const loading = loadTextures(u, T.fine ? 8 : 4).then(async (t) => {
    if (disposed) { t.forEach((x) => x.dispose()); return; }
    textures = t;
    // every shader of the film is compiled and drawn once, in the dark, before anything is shown
    warming = true; apply(); camera.layers.enableAll();
    if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera).catch(() => undefined);
    if (disposed) return;
    if (!lost) { pose.black = 1; draw(); pose.black = 0; }
    warming = false; ready = true;
    if (!lost) draw();
  });
  raf = requestAnimationFrame(tick);

  return {
    /** Resolves when everything is loaded, compiled and the first picture is on the canvas. */
    ready: loading,
    renderer, scene, camera, post,
    resize(f: VaultFrame) { resize(f); if (ready && !lost && !disposed) draw(); },
    /** The pointer is over Play: the wheel leans a little. */
    hover(on: boolean) { over = on; },
    /** Plays the film. Resolves in total black. Called twice, it returns the same promise. */
    open({ quick = false, plan, onCue }: OpenOptions = {}): Promise<void> {
      if (run) return run.promise;
      if (black || disposed) return Promise.resolve();
      const p = plan ?? (quick ? SHORT : LONG), total = reduced ? CALM_MS / 1000 : p.black / 1000, list = reduced ? ([[0, 'wheel'], [total, 'black']] as [number, Cue][]) : cues(p).filter(([t, c]) => t <= total || c === 'black');
      let done = () => {}; const promise = new Promise<void>((r) => { done = r; });
      run = { start: performance.now(), total, plan: p, next: 0, list, onCue, done, promise, skip: 0, film: 0 };
      if (lost || !ready || document.hidden) finish(); else watchdog = window.setTimeout(finish, total * 1000 + 1500); // a stuck tab never traps the player
      return promise;
    },
    /** Cuts to black from wherever the film is (0.2 s). */
    skip() { if (run && !run.skip) { run.skip = performance.now(); clearTimeout(watchdog); watchdog = window.setTimeout(finish, 500); } },
    /** Back to the closed door, for a menu that returns without being rebuilt. */
    reset() { if (run) finish(); black = false; Object.assign(pose, rest()); hint = hintSpeed = 0; },
    setPaused(on: boolean) { paused = on; last = 0; },
    setReduced(on: boolean) { reduced = on; },
    /** One still picture at second s of the film (tests and captures). */
    still(s: number, plan: Plan = LONG, time = clock) { clock = time; Object.assign(pose, rest()); if (s > 0) poseAt(s, plan, pose); draw(); },
    stats: () => ({ tier, size: [canvas.width, canvas.height], calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ...renderer.info.memory, programs: renderer.info.programs?.length ?? 0 }),
    dispose() {
      if (disposed) return;
      if (run) finish();
      disposed = true; cancelAnimationFrame(raf); clearTimeout(watchdog);
      removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onHide);
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack);
      post.dispose(); mirror?.dispose(); env.dispose(); textures.forEach((t) => t.dispose());
      const seen = new Set<{ dispose(): void }>([...Object.values(mats)]);
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) seen.add(m.geometry); if (m.material) for (const q of Array.isArray(m.material) ? m.material : [m.material]) seen.add(q); if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
      seen.forEach((x) => x.dispose());
      key.shadow.map?.dispose(); key.dispose(); lampLights.forEach(([l]) => l.dispose());
      scene.clear(); scene.environment = null;
      renderer.renderLists.dispose(); renderer.dispose();
    },
  };
}
export type VaultView = ReturnType<typeof createVaultView>;
