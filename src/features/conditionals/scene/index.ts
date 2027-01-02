/* The first map of the conditionals game, ready to be driven by the rules and the
   physics. No React here. Units, axes and positions: ./layout.ts. */
import * as THREE from 'three';
import { LEAKS, buildDock, glassGeometry } from './dock';
import { assemble, buildCrank, buildGate, buildNet, buildRaft, buildRing, createMats, Frays, Planks, Rope } from './props';
import { LAMPS, MOON, createEnvironment, createUniforms, glowMaterial, lightPerson, loadTextures } from './materials';
import { Gangways } from './landing';
import { MAX_FLOATERS, chuteGrid, createWaterUniforms, riverGrid, waterMaterial } from './water';
import { seaCalm, seaMaterial } from './sea';
import { Post } from './post';
import { createFx, type Fx } from './fx';
import { createMarks } from './marks';
import { Shot, applyShot, focusPoints, shapeOf, solveShot, type Frame } from './camera';
import { MapView } from './orbit';
import { CRANK } from './layout';
import { WAVE_PERIOD, waveHeight } from './waves';
import { BODIES, BODY, BREAK, BRIDGE_Z, NODES, PLANKS, STRIDE, raftPose, raftSpot, restPose, type Phys } from '../physics/layout';

export type Tier = 'low' | 'medium' | 'high';
export type Quality = Tier | 'auto';
export type SceneReaction = 'success' | 'error' | 'select' | 'splash' | 'flare' | 'hologram' | 'win';
export type { Frame } from './camera';

interface Preset { fine: boolean; dpr: number; pixels: number; shadow: number; refract: boolean; mips: number; lamps: number; particles: number; grid: [number, number] }
const TIERS: Record<Tier, Preset> = {
  low: { fine: false, dpr: 1.25, pixels: 0.8e6, shadow: 1024, refract: false, mips: 3, lamps: 3, particles: 0.35, grid: [40, 104] },
  medium: { fine: true, dpr: 1.5, pixels: 1.6e6, shadow: 1536, refract: true, mips: 4, lamps: 5, particles: 1, grid: [84, 220] },
  high: { fine: true, dpr: 2, pixels: 3e6, shadow: 2048, refract: true, mips: 5, lamps: 5, particles: 1, grid: [84, 220] },
};
const ORDER: Tier[] = ['low', 'medium', 'high'];

/** Which resolution the 'auto' mode uses: steps down fast, up slowly, and remembers what was too much. */
export class Governor {
  scale = 1;
  private sum = 0; private n = 0; private good = 0; private ceiling = 1; private wait = 0;
  /** Milliseconds between two frames in a row. Returns -1/0/+1: tier change wanted. */
  frame(ms: number): -1 | 0 | 1 {
    if (ms > 250 || ms <= 0) return 0; // back from a pause
    this.sum += ms; this.n++;
    if (this.sum < 1000) return 0;
    const mean = this.sum / this.n;
    this.sum = this.n = 0;
    this.wait = Math.max(0, this.wait - 1);
    if (mean > 19.5) {
      this.good = 0;
      if (this.wait) return 0;
      this.ceiling = Math.max(0.6, this.scale - 0.1); this.wait = 2;
      if (this.scale > 0.61) { this.scale = Math.max(0.6, this.scale - (mean > 28 ? 0.2 : 0.1)); return 0; }
      return -1;
    }
    if (mean < 17.4) {
      this.good++;
      if (this.good >= 8 && this.scale < this.ceiling - 0.01) { this.scale = Math.min(this.ceiling, this.scale + 0.1); this.good = 0; this.wait = 2; }
      else if (this.good >= 40) { this.ceiling = Math.min(1, this.ceiling + 0.1); this.good = 0; } // try again later
    } else this.good = 0;
    return 0;
  }
  reset() { this.scale = this.ceiling = 1; this.good = this.sum = this.n = 0; this.wait = 3; }
}

export interface RiverSceneOptions { quality?: Quality; reducedMotion?: boolean; onReady?: () => void }

export function createRiverScene(canvas: HTMLCanvasElement, { quality = 'auto', reducedMotion = false, onReady }: RiverSceneOptions = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  renderer.setClearColor(0x000000, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const u = createUniforms(), w = createWaterUniforms(), gain = { value: [1, 1, 1, 0.05, 1, 1, 0.55, 0.35] };
  const mats = createMats(u, glowMaterial(u, gain)), marks = createMarks(u.uTime);

  let auto = quality === 'auto', tier: Tier = quality === 'auto' ? 'medium' : quality, T = TIERS[tier];
  const governor = new Governor();

  // ---------------------------------------------------------------- the place
  const still = assemble(buildDock(T.fine), mats);
  still.name = 'dock';
  const glass = new THREE.Mesh(glassGeometry(), seaMaterial(u, T.fine));
  const uHit = { value: new THREE.Vector2() };
  const gate = buildGate(mats, T.fine), crank = buildCrank(mats, T.fine), raft = buildRaft(mats, T.fine), net = buildNet(mats, u, T.fine, uHit), ring = buildRing(mats, T.fine);
  const planks = new Planks(mats.wood, PLANKS * 2);
  const rope = new Rope(mats.rope, 0.05, 80, 7), spare = new Rope(mats.rope, 0.05, 80, 6), line = new Rope(mats.rope, 0.036, 14, 5), frays = new Frays(mats.rope);
  const gangways = new Gangways(mats, T.fine, raft, planks.mesh);
  scene.add(still, glass, gangways.group, gate, crank, planks.mesh, raft, net, ring, rope.mesh, spare.mesh, line.mesh, frays.mesh);

  const river = new THREE.Mesh(riverGrid(...T.grid)), lake = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.4, 8, 4).rotateX(-Math.PI / 2).translate(0, 2.2, -19.8)), chute = new THREE.Mesh(chuteGrid());
  for (const m of [river, lake, chute]) { m.layers.set(1); m.frustumCulled = false; scene.add(m); }

  // ---------------------------------------------------------------- lights
  const sea = new THREE.DirectionalLight(new THREE.Color(0.84, 0.88, 0.7), 1.0);
  sea.position.copy(MOON).multiplyScalar(34).add(new THREE.Vector3(0, 0, -2));
  sea.target.position.set(0, 0, -2);
  sea.castShadow = true;
  Object.assign(sea.shadow.camera, { left: -14.5, right: 14.5, top: 14, bottom: -13, near: 8, far: 60 });
  sea.shadow.bias = -0.0006;
  const fill = new THREE.DirectionalLight(new THREE.Color(1, 0.9, 0.74), 0.3);
  fill.position.set(-3, 12, 22);
  const lamp = (x: number, y: number, z: number, c: [number, number, number], power: number, far: number) => { const l = new THREE.PointLight(new THREE.Color(...c), power, far, 2); l.position.set(x, y, z); return l; };
  const WARM: [number, number, number] = [1, 0.56, 0.22], SEA: [number, number, number] = [0.34, 0.8, 0.82];
  // in order of importance: 'low' keeps the first three
  const lamps = [lamp(-11.1, 4.4, -2.1, WARM, 62, 17), lamp(10.9, 3.2, -5.5, [1, 0.66, 0.32], 52, 16), lamp(0, 6.4, -10.6, [1, 0.62, 0.28], 40, 14), lamp(-10.7, 4.8, 4.6, SEA, 12, 15), lamp(10.7, 4.8, 1.0, SEA, 12, 15)];
  const flash = lamp(0, 2, 0, [1, 0.45, 0.12], 0, 12); // flames, sparks and the ending
  scene.add(sea, sea.target, fill, ...lamps, flash);
  scene.traverse((o) => { if ((o as THREE.Light).isLight) o.layers.enableAll(); });
  scene.environmentIntensity = 0.42;

  let env = createEnvironment(renderer);
  scene.environment = env.texture;

  // ---------------------------------------------------------------- state
  const V = new THREE.Vector3();
  let post: Post, fx: Fx;
  let frame: Frame = { width: canvas.clientWidth || 960, height: canvas.clientHeight || 540 };
  let time = 40, flow = 1, flowTo = 1, gateAt = 0, gateTo = 0, level = 0, levelTo = 0, last = 0;
  let paused = false, dirty = true, ready = false, lost = false, disposed = false, calm = reducedMotion;
  seaCalm.value = +calm;
  let warm = 0, alarm = 0, flame = 0, wonAt = -1, chosen = 0;
  /** Poses of everything that floats or hangs. Ours while nobody sends others. */
  const rows = new Float32Array(BODIES * STRIDE), spot = new Float64Array(3), ghost = new Float32Array(BODIES * STRIDE);
  const phys: Phys = { bridge: 'hanging', rope: 'bridge', planks: 'bridge', drift: 'net', raft: 'shore', side: 0 };
  let foreign = 0;
  const heightAt = (x: number, z: number, t: number) => level + waveHeight(x, z, t, flow);
  const holograms = new Map<string, { root: THREE.Object3D; step?: () => void }>();
  const anchors: Record<string, THREE.Object3D> = {};
  const anchor = (name: string, x: number, y: number, z: number) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); scene.add(o); anchors[name] = o; return o; };
  anchor('departure', -8.6, 1.4, 1.6); anchor('arrival', 9.4, 1.4, 1.4); anchor('door', 12.6, 4.6, -5.5);

  const bridge = anchor('bridge', 0, 1.0, BRIDGE_Z), pile = anchor('planks', 0, 0, 0), ropeAt = anchor('rope', 0, 0, 0);
  /** Everything the game may ask for, by name. */
  const objects: Record<string, THREE.Object3D> = { gate, crank, raft, net, ring, bridge, planks: pile, rope: ropeAt, ...anchors };
  for (let k = 0; k < PLANKS; k++) objects[`plank-${String(k).padStart(2, '0')}`] = new THREE.Object3D();
  const boards = Array.from({ length: PLANKS }, (_, k) => objects[`plank-${String(k).padStart(2, '0')}`]);

  const setCrank = (where: 'loose' | 'fitted') => { const c = CRANK[where]; crank.position.set(c.p[0], c.p[1], c.p[2]); crank.rotation.set(c.r[0], c.r[1], c.r[2]); crank.userData.fitted = where === 'fitted'; dirty = true; };
  setCrank('loose');

  // ---------------------------------------------------------------- quality
  const swapGeometry = (to: THREE.Object3D, from: THREE.Object3D) => {
    for (const c of from.children) {
      const t = to.children.find((o) => o.name === c.name);
      if (!t) continue;
      if ((c as THREE.Mesh).isMesh && (t as THREE.Mesh).isMesh) { (t as THREE.Mesh).geometry.dispose(); (t as THREE.Mesh).geometry = (c as THREE.Mesh).geometry; }
      swapGeometry(t, c);
    }
  };
  let built = T.fine;
  function applyTier(next: Tier) {
    tier = next; T = TIERS[tier];
    if (built !== T.fine) { // same objects, other detail
      marks.clearAll();
      swapGeometry(still, assemble(buildDock(T.fine), mats)); swapGeometry(gate, buildGate(mats, T.fine)); swapGeometry(crank, buildCrank(mats, T.fine));
      swapGeometry(raft, buildRaft(mats, T.fine)); swapGeometry(net, buildNet(mats, u, T.fine)); swapGeometry(ring, buildRing(mats, T.fine)); gangways.rebuild(T.fine);
      (glass.material as THREE.Material).dispose(); glass.material = seaMaterial(u, T.fine);
      river.geometry.dispose(); river.geometry = riverGrid(...T.grid);
      built = T.fine;
    }
    post?.dispose();
    post = new Post(renderer, u, T.mips, T.refract, T.fine);
    const base: Record<string, string> = { ...(T.fine ? { FINE: '' } : {}), ...(T.refract ? { REFRACT: '' } : {}) };
    for (const [m, extra] of [[river, {}], [lake, { LAKE: '' }], [chute, { CHUTE: '' }]] as const) { (m.material as THREE.Material).dispose(); m.material = waterMaterial(u, w, { ...base, ...extra }); }
    fx?.dispose();
    fx = createFx(u, T.particles);
    fx.group.traverse((o) => o.layers.set(1));
    w.uDrip.value.forEach((v, i) => { v.z = i < fx.leaks ? Math.min(1, LEAKS[i][4] * 5) : 0; });
    fx.calm(calm);
    scene.add(fx.group);
    lamps.forEach((l, i) => { l.visible = i < T.lamps; });
    lamps[0].intensity = T.fine ? 62 : 72;
    // ropes, the iron of the raft, the crank and the ribs of the gate: their shadows are only worth it with the finer map
    for (const m of [rope.mesh, spare.mesh, line.mesh, ...[net, crank].flatMap((g) => g.children), ...[raft.children[0], gate].flatMap((g) => g.children.filter((c) => c.name === 'metal'))]) if (m.name === 'rope' || m.name === 'metal' || !m.name) m.castShadow = T.fine;
    sea.shadow.mapSize.setScalar(T.shadow);
    sea.shadow.normalBias = 110 / T.shadow;
    sea.shadow.map?.dispose(); sea.shadow.map = null;
    resize(frame);
  }
  // ---------------------------------------------------------------- lens
  const shot = new Shot(), from = new Shot(), to = new Shot(), seen = new THREE.Vector3(1e9, 0, 0);
  let focus = 'all', travel = 1, pace = 0.55;
  /** Where the eyes are on the raft that crosses: behind it, and never with a jerk. */
  const eyes = [0, 0];
  const hands = new MapView(), widest = new Shot();
  /** Solves where the lens should be now and moves it there; `cut` = without travelling. */
  function aim(cut = false, dt = 0) {
    const sails = focus === 'sail', moving = focus === 'all' ? null : pointOf(sails ? 'raft' : focus, V);
    if (sails) {
      const k = cut ? 1 : 1 - Math.exp(-6 * dt);
      eyes[0] += (moving!.x - eyes[0]) * k; eyes[1] += (eyes[0] - eyes[1]) * k;
      solveShot(frame, focusPoints(focus, () => V.set(eyes[1], 0, 0)), to);
    } else if (cut || (moving && Math.hypot(moving.x - seen.x, moving.z - seen.z) > 0.02)) { // follow what drifts, not what bobs
      if (moving) seen.copy(moving).setY(seen.y > -50 && seen.y < 50 && !cut ? seen.y : moving.y);
      solveShot(frame, focusPoints(focus, () => (moving ? V.copy(seen) : null)), to);
    }
    travel = cut ? 1 : Math.min(1, travel + dt / pace);
    if (travel >= 1) shot.copy(to); else shot.mix(from, to, travel * travel * (3 - 2 * travel));
    const seenFrom = hands.over(shot, cut ? 0 : dt);
    applyShot(camera, seenFrom, frame);
    fx.uPx.value = (1.3 * canvas.height) / (frame.height * seenFrom.perPx);
  }
  function setFocus(name: string, now = false) {
    const next = name === 'all' || focusPoints(name, (n) => pointOf(n === 'sail' ? 'raft' : n, V)) ? name : 'all';
    if (next === focus) return;
    pace = next === 'sail' || focus === 'sail' ? 1.6 : 0.55;
    focus = next; from.copy(shot); seen.set(1e9, 1e9, 0);
    const p = pointOf(focus === 'sail' ? 'raft' : focus, V); if (p) { seen.copy(p); eyes.fill(p.x); if (focus === 'sail') seen.set(p.x, 0, 0); }
    solveShot(frame, focusPoints(focus, () => (p ? V.copy(seen) : null)), to);
    travel = 0; dirty = true;
    if (now || calm || paused) aim(true);
  }
  function resize(f: Frame) {
    const old = frame, soft = !!f.ease && ready && !calm && f.width === old.width;
    frame = f;
    hands.wide(f, solveShot({ width: f.width, height: f.height }, null, widest));
    const area = f.width * f.height, dpr = Math.min(window.devicePixelRatio || 1, T.dpr, Math.sqrt(T.pixels / area)) * (auto ? governor.scale : 1);
    renderer.setPixelRatio(1);
    renderer.setSize(Math.max(2, Math.round(f.width * dpr)), Math.max(2, Math.round(f.height * dpr)), false);
    post.setSize(canvas.width, canvas.height);
    w.uScreen.value.set(canvas.width, canvas.height);
    if (soft) { // the top edge stays: what changes is how much there is below it
      shot.oy += ((old.height - f.height) / 2) * shot.perPx;
      from.copy(shot); travel = 0;
      const p = pointOf(focus === 'sail' ? 'raft' : focus, V);
      solveShot(frame, focusPoints(focus, () => (!p ? null : focus === 'sail' ? V.set(eyes[1], 0, 0) : V.copy(seen))), to);
      aim();
    } else aim(true);
    const shape = shapeOf(f.width, f.height); // small screens see more dark wall: open the light a little
    post.look.vignette = shape === 'wide' ? 0.5 : 0.2;
    post.look.exposure = shape === 'short' ? 0.9 : shape === 'tall' ? 0.84 : 0.82;
    dirty = true;
  }

  // ---------------------------------------------------------------- reactions
  const P = new THREE.Vector3(), box = new THREE.Box3();
  /** World point the labels and the effects use for an object. */
  function pointOf(name: string, out = P) {
    const o = objects[name];
    if (!o) return null;
    o.updateWorldMatrix(true, false);
    const a = o.userData.anchor as THREE.Vector3 | undefined;
    return a ? out.copy(a).applyMatrix4(o.matrixWorld) : out.setFromMatrixPosition(o.matrixWorld);
  }
  const rootOf = (name: string): THREE.Object3D | undefined => (name === 'bridge' || name === 'planks' || boards.includes(objects[name]) ? planks.mesh : name === 'rope' ? rope.mesh : name in anchors ? undefined : objects[name]);
  function highlight(name: string | readonly string[] | null) {
    marks.clearAll();
    for (const n of typeof name === 'string' ? [name] : name ?? []) { const r = rootOf(n); if (r) marks.outline(n, r); }
    dirty = true;
  }
  /** Ghost of how something would be: 'raft' or 'planks' = reinforced raft, 'bridge' = whole bridge, 'rope' = guide rope, 'gate' = closed gate. */
  function hologram(on: boolean, name = 'raft') {
    const old = holograms.get(name);
    if (old) { old.root.removeFromParent(); old.root.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); if (o.userData.own) (o as THREE.Mesh).geometry.dispose(); }); holograms.delete(name); }
    dirty = true;
    if (!on || !objects[name]) return;
    const root = new THREE.Group();
    let step: (() => void) | undefined;
    const pose = (change: Partial<Phys>) => { ghost.set(rows); restPose(ghost, { ...phys, ...change }, time, heightAt); };
    if (name === 'raft' || name === 'planks' || name === 'bridge') {
      const p = new Planks(marks.holo, PLANKS, name !== 'bridge'), change: Partial<Phys> = name === 'bridge' ? { bridge: 'hanging', rope: 'bridge', planks: 'bridge' } : { planks: 'raft' };
      root.add(p.mesh); p.mesh.children.forEach((m) => { m.userData.own = true; });
      step = () => { pose(change); p.setRows(ghost, BODY.plank); };
      if (name === 'bridge') root.position.y = 0.02;
    } else if (name === 'rope') {
      const r = new Rope(marks.holo, 0.075, 80, 6); r.mesh.userData.own = true; root.add(r.mesh);
      step = () => { pose({ rope: 'guide' }); r.setRows(ghost, BODY.rope, NODES); };
    } else {
      const src = objects[name];
      src.updateWorldMatrix(true, true);
      src.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.skin) { const m = new THREE.Mesh((o as THREE.Mesh).geometry, marks.holo); m.applyMatrix4(o.matrixWorld); root.add(m); } });
      if (name === 'gate') root.position.set(0, 0.02 - gate.position.y, 0.12);
    }
    root.traverse((o) => { o.layers.set(1); o.renderOrder = 4; o.frustumCulled = false; o.castShadow = false; o.userData.skin = true; });
    scene.add(root);
    holograms.set(name, { root, step });
  }
  /** Visual answer to something that happened. `target` is an object name or a point. */
  function react(event: SceneReaction, target?: string | { x: number; y?: number; z: number; /** Of a splash, 1 = a plank that falls. */ size?: number }, on = true) {
    const at = typeof target === 'string' ? pointOf(target, new THREE.Vector3()) : target ? new THREE.Vector3(target.x, target.y ?? level, target.z) : null;
    const name = typeof target === 'string' ? target : null;
    dirty = true;
    if (event === 'hologram') { hologram(on, name ?? undefined); return; }
    if (event === 'success') { warm = 1; if (name) { highlight(name); chosen = 1.1; } }
    if (event === 'select' && name) { highlight(name); chosen = 0.45; }
    if (event === 'error') { alarm = 1; if (at && !calm) fx.fire('spark', at); }
    if (event === 'splash') { const p = at ?? new THREE.Vector3(0, level, -4), size = (typeof target === 'object' && target.size) || 1; w.uRing.value.set(p.x, p.z, 0, size); if (!calm) fx.fire('splash', p.setY(level + 0.05), size); }
    if (event === 'flare') { flame = 1; const p = at ?? pointOf('raft', new THREE.Vector3())!; flash.position.copy(p).setY(p.y + 1.3); if (!calm) fx.fire('flare', p); }
    if (event === 'win') wonAt = on ? time : -1;
  }

  // ---------------------------------------------------------------- frame
  const corner = new THREE.Vector3(), seg = new Float32Array(4 * STRIDE);
  const ease = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
  const place = (o: THREE.Object3D, i: number) => { const k = i * STRIDE; o.position.set(rows[k], rows[k + 1], rows[k + 2]); o.quaternion.set(rows[k + 3], rows[k + 4], rows[k + 5], rows[k + 6]); };
  /** Puts the picture where the rows say. */
  let moved = 0, wasX = 1e9;
  function pose() {
    if (foreign > 0) foreign--;
    else { // nobody moves things: rest poses on our own waves
      raftSpot(phys, time, spot); raftPose(rows, spot, [], time, heightAt); restPose(rows, phys, time, heightAt);
    }
    place(raft, BODY.raft); place(ring, BODY.ring);
    ring.visible = rows[BODY.ring * STRIDE + 7] > 0;
    gangways.step(rows, paused ? 0 : moved, calm);
    planks.setRows(rows, BODY.plank);
    frays.setRows(rows);
    let x = 0, y = 0, z = 0, n = 0;
    boards.forEach((b, k) => { place(b, BODY.plank + k); b.visible = rows[(BODY.plank + k) * STRIDE + 7] > 0; if (b.visible && k >= 3 && k < 7) { x += b.position.x; y += b.position.y; z += b.position.z; n++; } });
    if (n) pile.position.set(x / n, y / n + 0.1, z / n);
    rope.mesh.visible = rows[(BODY.rope + 1) * STRIDE + 7] > 0;
    if (rope.mesh.visible) rope.setRows(rows, BODY.rope, NODES);
    const m = (BODY.rope + Math.round(NODES * 0.68)) * STRIDE; ropeAt.position.set(rows[m], rows[m + 1] + 0.05, rows[m + 2]);
    spare.mesh.visible = rows[(BODY.spare + 1) * STRIDE + 7] > 0;
    if (spare.mesh.visible) spare.setRows(rows, BODY.spare, NODES, BREAK);
    // short line from the raft: to the ring on the guide rope (rows ring -> cleat), or to the quay beside it
    const side = raft.position.x < 0 ? -1 : 1, c = BODY.cleat * STRIDE, near = 6.4 - Math.abs(raft.position.x) < 2.8 && Math.abs(raft.position.z) < 1.2;
    line.mesh.visible = ring.visible || (near && side < 0);
    if (line.mesh.visible) {
      const ex = ring.visible ? ring.position.x : -6.45, ey = ring.visible ? ring.position.y - 0.13 : 1.25, ez = ring.visible ? ring.position.z : -2.75;
      if (ring.visible) corner.set(rows[c], rows[c + 1], rows[c + 2]); else corner.set(-1.36, 0.55, -1.56).applyMatrix4(raft.matrix.compose(raft.position, raft.quaternion, raft.scale));
      const slack = ring.visible ? 0.1 : 0.42;
      for (let k = 0; k < 4; k++) { const t = k / 3, o = k * STRIDE; seg[o] = ex + (corner.x - ex) * t; seg[o + 1] = ey + (corner.y - ey) * t - slack * 4 * t * (1 - t); seg[o + 2] = ez + (corner.z - ez) * t; }
      line.setRows(seg, 0, 4);
    }
    for (const h of holograms.values()) h.step?.();
    aim(false, moved);
  }
  function step(dt: number, waterTime?: number) {
    moved = paused ? 1 : dt;
    time = waterTime ?? (time + dt) % WAVE_PERIOD;
    flow = ease(flow, flowTo, 1.1, dt); level = ease(level, levelTo, 0.9, dt);
    const g0 = gateAt; gateAt += THREE.MathUtils.clamp(gateTo - gateAt, -dt * 0.55, dt * 0.55);
    gate.position.y = (1 - gateAt) * 1.5;
    if (crank.userData.fitted) crank.rotation.z -= (gateAt - g0) * Math.PI * 5;
    u.uTime.value = time; u.uFlow.value = flow; u.uLevel.value = level;
    u.uRun.value += dt * (0.22 + 2.5 * flow);
    if (u.uRun.value > 4000) u.uRun.value -= 4000;
    chute.visible = gateAt < 0.97;
    pose();
    const o0 = rows, yaw = Math.atan2(2 * (o0[3] * o0[5] + o0[6] * o0[4]), 1 - 2 * (o0[3] * o0[3] + o0[4] * o0[4]));
    w.uRaft.value.set(raft.position.x, raft.position.z, Math.cos(yaw), Math.sin(yaw));
    // the wake: only behind a raft that goes over, and as strong as it is quick
    const gone = raft.position.x - wasX, speed = dt > 0 && Math.abs(gone) < 0.5 && Math.abs(raft.position.z) < 1.6 ? THREE.MathUtils.clamp(gone / dt / 2.2, -1, 1) : 0;
    wasX = raft.position.x; w.uWake.value = ease(w.uWake.value, speed, 3, dt);
    w.uRing.value.z += dt;
    let n = 0;
    for (let k = 0; k < PLANKS && n < MAX_FLOATERS; k++) { // foam around what floats or hangs into the water
      const b = boards[(k * 5) % PLANKS], q = 1 - THREE.MathUtils.smoothstep(Math.abs(b.position.y - level), 0.12, 0.42);
      if (b.visible && q > 0) w.uFloat.value[n++].set(b.position.x, b.position.z, 0.5, q * 0.7);
    }
    w.uFoamAt.value.set(n ? 1 : 0.4, 1, 1 - gateAt, 0);
    for (; n < MAX_FLOATERS; n++) w.uFloat.value[n].w = 0;
    // reactions fade out
    warm = Math.max(0, warm - dt * 1.15); alarm = Math.max(0, alarm - dt * 1.7); flame = Math.max(0, flame - dt / 1.7);
    if (chosen > 0) { chosen -= dt; if (chosen <= 0) marks.clearAll(); }
    marks.uGlow.value = calm ? 1 : 0.82 + 0.18 * Math.sin(time * 5);
    fx.step(dt);
    // the arrival lights up one piece after another
    const since = wonAt < 0 ? -1 : (time - wonAt + WAVE_PERIOD) % WAVE_PERIOD, on = (d: number) => (since < 0 ? 0 : calm ? 1 : THREE.MathUtils.smoothstep(since, d, d + 0.45));
    const sway = 0.97 + 0.03 * Math.sin(time * 9.3) * Math.sin(time * 5.1);
    gain.value[0] = sway; gain.value[1] = 1 + 0.45 * on(0); gain.value[3] = 0.05 + 0.95 * on(1.4); gain.value[6] = 0.55 + 0.75 * on(0.9); gain.value[7] = 0.35 + 0.95 * on(0.45);
    LAMPS.forEach((l, i) => { if (l.group === 'win') u.uLampC.value[i].set(...l.c).multiplyScalar(0.03 + 0.97 * on(1.4)); });
    lamps[1].intensity = 52 + 60 * on(0.45);
    if (since >= 0 && flame <= 0) { flash.position.set(10.9, 4.6, 2.6); flash.color.setRGB(1, 0.62, 0.28); flash.intensity = 80 * on(1.4); }
    else { flash.color.setRGB(1, 0.45, 0.12); flash.intensity = flame > 0 ? 55 * Math.min(1, flame * 1.6) * (0.85 + 0.15 * Math.sin(time * 23)) : 0; }
    post.look.warm = 0.5 * Math.sin(Math.min(1, warm) * Math.PI) * (calm ? 0.5 : 1);
    post.look.alarm = 0.8 * Math.sin(Math.min(1, alarm) * Math.PI) * (calm ? 0.6 : 1);
  }
  function draw() {
    renderer.info.reset();
    renderer.shadowMap.needsUpdate = true;
    camera.layers.set(0);
    renderer.setRenderTarget(post.main);
    renderer.clear();
    renderer.render(scene, camera);
    post.takeGrab(camera);
    w.uGrab.value = post.grab?.texture ?? null;
    camera.layers.set(1);
    renderer.setRenderTarget(post.main);
    renderer.render(scene, camera);
    post.finish(camera);
  }
  /** One frame. Does nothing while paused or hidden, unless something changed.
   *  `waterTime` is the clock of the physics; without it the scene keeps its own. */
  function render(dt: number, waterTime?: number) {
    if (disposed || lost || !ready || document.hidden || (paused && !dirty)) { last = 0; return false; }
    const now = performance.now();
    if (auto && !paused && last) {
      const before = governor.scale, move = governor.frame(now - last);
      if (move < 0 && tier !== 'low') { governor.reset(); applyTier(ORDER[ORDER.indexOf(tier) - 1]); } else if (governor.scale !== before) resize(frame);
    }
    last = paused ? 0 : now;
    step(paused ? 0 : Math.min(dt, 0.1), waterTime);
    draw();
    dirty = false;
    return true;
  }

  const onLost = (e: Event) => { e.preventDefault(); lost = true; };
  const onRestored = () => { // targets lost their contents: bake the reflections again, the rest is redrawn
    lost = false; env.dispose(); env = createEnvironment(renderer); scene.environment = env.texture; dirty = true;
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  applyTier(tier);
  let textures: THREE.Texture[] = [];
  const loading = loadTextures(u, Math.min(8, renderer.capabilities.getMaxAnisotropy())).then((t) => {
    if (disposed) { t.forEach((x) => x.dispose()); return; }
    textures = t; ready = true; dirty = true; onReady?.();
  });

  return {
    scene, camera, renderer, objects,
    /** The view in the hands of the player (orbit.ts). */
    hands: {
      zoomAt(factor: number, x?: number, y?: number) { hands.zoomAt(factor, x, y); dirty = true; },
      drag(dx: number, dy: number) { hands.drag(dx, dy); dirty = true; },
      fling(vx?: number, vy?: number) { hands.fling(vx, vy); dirty = true; },
      release() { hands.release(); dirty = true; },
      get moved() { return hands.moved; },
      get zoom() { return hands.zoom; },
    },
    /** The two gangways: where people step between the quay and the raft. */
    gangways,
    /** Poses being drawn (rows of the physics). */
    rows,
    /** Lights the characters may borrow: `flash` follows flames. */
    loading,
    get tier() { return tier; },
    get time() { return time; },
    get flow() { return flow; },
    get level() { return level; },
    /** 0 = calm river, 1 = strong current. It gets there in a couple of seconds. */
    setFlow(v: number, now = false) { flowTo = THREE.MathUtils.clamp(v, 0, 1); if (now) flow = flowTo; dirty = true; },
    /** 0 = open (raised), 1 = closed. */
    setGate(v: number, now = false) { gateTo = THREE.MathUtils.clamp(v, 0, 1); if (now) gateAt = gateTo; dirty = true; },
    /** Metres the river rises over its normal height (tides). Stays under the quay. */
    setLevel(v: number, now = false) { levelTo = THREE.MathUtils.clamp(v, -0.4, 0.55); if (now) level = levelTo; dirty = true; },
    setQuality(q: Quality) { auto = q === 'auto'; governor.reset(); const next = auto ? tier : (q as Tier); if (next !== tier) applyTier(next); else resize(frame); },
    setReducedMotion(on: boolean) { calm = hands.calm = on; seaCalm.value = +on; fx.calm(on); dirty = true; },
    setPaused(on: boolean) { paused = on; dirty = true; },
    setCrank,
    /** Where things rest when no physics is running (same names as the physics uses). */
    setState(next: Partial<Phys>) { Object.assign(phys, next); dirty = true; },
    /** Poses from the physics: BODIES rows of 8 numbers (see ../physics/layout BODY). Copied, no garbage.
     *  If they stop coming for half a second of frames, the scene goes back to its rest poses. */
    applyTransforms(f32: Float32Array) { rows.set(f32); foreign = 30; dirty = true; },
    /** Height of the drawn water, for the physics. */
    heightAt,
    /** Something pushes the net: where (x) and how deep (m). */
    setNetHit(x: number, depth: number) { uHit.value.set(x, depth); },
    resize,
    /** Where to look: 'all', 'near', 'raft', 'far' or the name of an object. Travels in about half a second; at once with less motion. */
    setFocus,
    get focus() { return focus; },
    /** Where the label of an object goes, in CSS pixels of the canvas. */
    project(name: string | THREE.Vector3) {
      const p = typeof name === 'string' ? pointOf(name, V) : V.copy(name);
      if (!p) return null;
      p.project(camera);
      return { x: (p.x * 0.5 + 0.5) * frame.width, y: (0.5 - p.y * 0.5) * frame.height, visible: Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1 };
    },
    /** Object names under a point of the canvas (CSS pixels), nearest first. */
    pick(x: number, y: number) {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2((x / frame.width) * 2 - 1, 1 - (y / frame.height) * 2), camera);
      const hits: { n: string; d: number }[] = [];
      for (const n of ['raft', 'crank', 'gate', 'net', 'planks', 'rope', 'bridge']) {
        if (n === 'planks' || n === 'rope') { // rows of small boxes
          const first = n === 'rope' ? BODY.rope : BODY.plank, count = n === 'rope' ? NODES : PLANKS, r = n === 'rope' ? 0.45 : 0.55;
          let best = Infinity;
          for (let k = 0; k < count; k++) { const o = (first + k) * STRIDE; if (!rows[o + 7]) continue; box.min.set(rows[o] - r, rows[o + 1] - r * 0.6, rows[o + 2] - r); box.max.set(rows[o] + r, rows[o + 1] + r * 0.6, rows[o + 2] + r); const h = ray.ray.intersectBox(box, V); if (h) best = Math.min(best, h.distanceTo(ray.ray.origin)); }
          if (best < Infinity) hits.push({ n, d: best });
          continue;
        }
        if (n === 'bridge') { if (phys.bridge === 'fallen') continue; box.min.set(-6, 0.1, BRIDGE_Z - 1); box.max.set(6, 1.5, BRIDGE_Z + 1); } else { box.setFromObject(objects[n]); if (n === 'crank') box.expandByScalar(0.35); }
        const h = ray.ray.intersectBox(box, V);
        if (h) hits.push({ n, d: h.distanceTo(ray.ray.origin) });
      }
      return hits.sort((p, q) => p.d - q.d).map((h) => h.n);
    },
    /** Soft fill and a cold edge for a character, so it reads over the dark floor. Once per character. */
    lightPerson,
    highlight, react, render,
    stats: () => ({ tier, scale: governor.scale, size: [canvas.width, canvas.height], calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ...renderer.info.memory, programs: renderer.info.programs?.length ?? 0 }),
    dispose() {
      disposed = true;
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      for (const k of [...holograms.keys()]) hologram(false, k);
      marks.dispose(); fx.dispose(); post.dispose(); env.dispose();
      textures.forEach((t) => t.dispose());
      const seen = new Set<{ dispose(): void }>();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) seen.add(m.geometry); if (m.material) for (const q of Array.isArray(m.material) ? m.material : [m.material]) seen.add(q); if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); });
      Object.values(mats).forEach((m) => seen.add(m));
      seen.forEach((x) => x.dispose());
      sea.shadow.map?.dispose(); sea.dispose();
      scene.clear();
      renderer.renderLists.dispose();
      renderer.dispose();
    },
  };
}
export type RiverScene = ReturnType<typeof createRiverScene>;
