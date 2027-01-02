/* The second map, the Pressure Lift, ready to be driven by the rules and the physics: same shape of API as
   ../scene (createRiverScene), same lens, same picture chain. No React here. Measures: ../physics/lift/layout.ts. */
import * as THREE from 'three';
import { Governor, type Quality, type SceneReaction, type Tier } from '../scene';
import { Builder } from '../scene/builder';
import { Shot, applyShot, shapeOf, solveShot, type Frame } from '../scene/camera';
import { MapView } from '../scene/orbit';
import { createMarks } from '../scene/marks';
import { createEnvironment, glowMaterial, lightPerson, loadTextures } from '../scene/materials';
import { Post } from '../scene/post';
import { assemble } from '../scene/props';
import { seaCalm } from '../scene/sea';
import { WAVE_PERIOD } from '../scene/waves';
import { BODIES, BODY, BRAKE, DECK_THICKNESS, DOOR, FLOOR, LEVEL, LEVELS, PLANT, SHAFT, STRIDE, TANK, WHEEL, canonicalPose, type Shown } from '../physics/lift/layout';
import type { LiftVars } from '../maps/lift';
import { buildHotel } from './building';
import { ALIAS, freeArea, HOUSE, look } from './camera';
import { createLiftFx, type LiftFx } from './fx';
import { CABIN_LAMP, DRAIN, EXIT, INLET, LAMPS, LIT, SLAB, WALL } from './layout';
import { beamMaterial, beams, createLiftMats, createLiftUniforms, outsideMaterial } from './materials';
import { BRAKE_SIZE, Cable, brakeLamps, buildBrake, buildCabin, buildCase, buildGear, buildLeaf, buildLever, buildTangle, buildTank, buildWheel } from './moving';
import { PARTS, buildPart, type Part } from './plant';
import { CABIN_BOX, TANK_BOX, createLiftWater, glassMaterial, liquidBox, liquidMaterial, lobbyGrid, lobbyHeight, lobbyMaterial, shaftPanes, swell, tankPanes } from './water';

interface Preset { fine: boolean; dpr: number; pixels: number; shadow: number; refract: boolean; mips: number; lamps: number; particles: number; grid: number }
const TIERS: Record<Tier, Preset> = {
  low: { fine: false, dpr: 1.25, pixels: 0.8e6, shadow: 1024, refract: false, mips: 3, lamps: 3, particles: 0.35, grid: 0.8 },
  medium: { fine: true, dpr: 1.5, pixels: 1.6e6, shadow: 1536, refract: true, mips: 4, lamps: 5, particles: 1, grid: 0.34 },
  high: { fine: true, dpr: 2, pixels: 3e6, shadow: 2048, refract: true, mips: 5, lamps: 5, particles: 1, grid: 0.3 },
};
const ORDER: Tier[] = ['low', 'medium', 'high'];
const START: LiftVars = { cable: 'jammed', power: 'off', lobby: 'high', doors: 'top', tank: 'empty', brake: 'rusted', cabin: 'dry' };
export interface LiftSceneOptions { quality?: Quality; reducedMotion?: boolean; onReady?: () => void }

export function createLiftScene(canvas: HTMLCanvasElement, { quality = 'auto', reducedMotion = false, onReady }: LiftSceneOptions = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  renderer.setClearColor(0x000000, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const u = createLiftUniforms(), w = createLiftWater(), gain = { value: [1, 1, 0.03, 0.03, 1, 1, 0.03, 1] };
  const mats = createLiftMats(u, glowMaterial(u, gain)), marks = createMarks(u.uTime);
  let auto = quality === 'auto', tier: Tier = quality === 'auto' ? 'medium' : quality, T = TIERS[tier];
  const governor = new Governor();

  // ---------------------------------------------------------------- the place
  const hotel = assemble(brakeLamps(buildHotel(T.fine)), mats); hotel.name = 'hotel';
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(SLAB.side * 2 + 6, 14.5).translate(0, 6.2, WALL - 1.1), outsideMaterial(u, T.fine));
  const cabin = buildCabin(mats, T.fine), tank = buildTank(mats, T.fine), wheel = buildWheel(mats, T.fine), cog = buildGear(mats, T.fine), lever = buildLever(mats, T.fine);
  const leaves = [-1, 1, -1, 1].map((s) => buildLeaf(mats, T.fine, s));
  const doors = [0, 1].map((k) => { const g = new THREE.Group(); g.add(leaves[k * 2], leaves[k * 2 + 1]); return g; });
  const cable = new Cable(mats.rope), brake = buildBrake(mats, T.fine), tangle = buildTangle(mats, T.fine);
  brake.position.set(BRAKE.x, BRAKE.y, BRAKE.z); brake.scale.setScalar(BRAKE_SIZE);
  const cases = [buildCase(mats, T.fine, 0.95, [0.16, 0.085, 0.04]), buildCase(mats, T.fine, 0.72, [0.05, 0.115, 0.1]), buildCase(mats, T.fine, 0.8, [0.14, 0.1, 0.055])];
  // a pair of pilot lights over each door: green when it is open, a dim ember when it is shut
  const pilots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.105, 12, 8), new THREE.MeshBasicMaterial(), 4), OPEN = new THREE.Color(0.06, 1.7, 0.6), SHUT = new THREE.Color(0.34, 0.09, 0.02), tint = new THREE.Color();
  for (let i = 0; i < 4; i++) { pilots.setMatrixAt(i, new THREE.Matrix4().makeTranslation((i % 2 ? 1 : -1) * (DOOR.width / 2 + 0.2), (i < 2 ? FLOOR.lobby : FLOOR.deck) + DOOR.height + 0.36, DOOR.z + 0.16)); pilots.setColorAt(i, SHUT); }
  scene.add(pilots);
  const AFLOAT = [[-7.6, 3.9, 0.5], [7.4, 4.0, -0.5], [-1.0, 4.9, 1.2]] as const;
  scene.add(hotel, outside, cabin, tank, wheel, cog, lever, ...doors, cable.root, brake, tangle, ...cases);

  const lobby = new THREE.Mesh(lobbyGrid(T.grid)), panes = new THREE.Mesh(shaftPanes(), glassMaterial(u, T.fine)), vat = new THREE.Mesh(tankPanes(), panes.material);
  const green = new THREE.Mesh(liquidBox(...TANK_BOX), liquidMaterial(u, 1)), puddle = new THREE.Mesh(liquidBox(...CABIN_BOX), liquidMaterial(u, 0.55));
  const shafts = new THREE.Mesh(beams(), beamMaterial(u)); scene.add(shafts);
  tank.add(vat, green); cabin.add(puddle); green.position.y = 0.16; puddle.position.y = 0.03;
  scene.add(lobby, panes);
  for (const [m, order] of [[shafts, 4], [lobby, 0], [green, 1], [puddle, 1], [vat, 2], [panes, 3]] as const) { m.layers.set(1); m.renderOrder = order; m.userData.skin = true; m.frustumCulled = m !== lobby; }

  // ---------------------------------------------------------------- lights
  const key = new THREE.DirectionalLight(new THREE.Color(0.74, 0.92, 0.84), 0.95);
  key.position.copy(u.uMoon.value).multiplyScalar(30).add(new THREE.Vector3(0, 5, 1)); key.target.position.set(0, 5, 1);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -15, right: 15, top: 10, bottom: -10, near: 8, far: 52 });
  key.shadow.bias = -0.0006;
  const fill = new THREE.DirectionalLight(new THREE.Color(1, 0.9, 0.74), 0.34);
  fill.position.set(3, 10, 24);
  const lamp = (x: number, y: number, z: number, c: [number, number, number], power: number, far: number) => { const l = new THREE.PointLight(new THREE.Color(...c), power, far, 2); l.position.set(x, y, z); return l; };
  const WARM: [number, number, number] = [1, 0.56, 0.22];
  // in order of importance: 'low' keeps the first three
  const lamps = [lamp(-5.4, 3.7, 0.6, WARM, 46, 13), lamp(-3.6, 9.5, 1.6, WARM, 58, 15), lamp(0, 2.1, 2.3, [1, 0.74, 0.46], 9, 7), lamp(7.4, 3.9, 0.8, WARM, 34, 13), lamp(EXIT.x, 8.4, 0.2, [1, 0.66, 0.32], 44, 13)];
  const flash = lamp(0, 9, 1, [1, 0.45, 0.12], 0, 9); // sparks and the ending
  scene.add(key, key.target, fill, ...lamps, flash);
  scene.traverse((o) => { if ((o as THREE.Light).isLight) o.layers.enableAll(); });
  scene.environmentIntensity = 0.42;
  let env = createEnvironment(renderer);
  scene.environment = env.texture;

  // ---------------------------------------------------------------- state
  const V = new THREE.Vector3();
  let post: Post, fx: LiftFx;
  let frame: Frame = { width: canvas.clientWidth || 960, height: canvas.clientHeight || 540 };
  let time = 40, last = 0, paused = false, dirty = true, ready = false, lost = false, disposed = false, calm = reducedMotion;
  let warm = 0, alarm = 0, flame = 0, wonAt = -1, chosen = 0, foreign = 0, wasLobby = 0.95, sink = 0;
  seaCalm.value = +calm;
  const shown: Shown = { vars: { ...START }, raftSide: 0, tides: 0 };
  const rows = new Float32Array(BODIES * STRIDE), levels = new Float32Array(LEVELS);
  canonicalPose(shown, rows, levels);
  const heightAt = (x: number, z: number, t: number) => lobbyHeight(x, z, t, levels[LEVEL.lobby]);

  const anchors: Record<string, THREE.Object3D> = {};
  const anchor = (name: string, x: number, y: number, z: number) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); scene.add(o); anchors[name] = o; return o; };
  const [px, py, pz] = PLANT.panel, [ux, , uz] = PLANT.pump, [sx, sy, sz] = PLANT.sea, [wx, wy, wz] = PLANT.winch, [gx, , gz] = PLANT.generator;
  anchor('panel', px, py + 1.3, pz); anchor('generator', gx, 2.2, gz); anchor('pump', ux, 1.9, uz + 0.4); anchor('sea', sx, sy + 0.9, sz + 0.2); anchor('winch', wx, wy + 0.5, wz);
  anchor('drain', DRAIN.x, 0.3, DRAIN.z); anchor('exit', EXIT.x, FLOOR.deck + 2.4, EXIT.z + 0.4); anchor('departure', -3.4, 1.6, 2.6); anchor('arrival', -3.2, FLOOR.deck + 1.6, 2.8);
  const line = anchor('cable', BRAKE.x, 7, 0.1); anchor('light', -6.9, 3.5, -2.2); const surface = anchor('lobby', -2.4, 1, 4.4);
  doors[0].userData.anchor = new THREE.Vector3(0, DOOR.height * 0.7, DOOR.z); doors[1].userData.anchor = new THREE.Vector3(0, FLOOR.deck + DOOR.height * 0.7, DOOR.z);
  /** Everything the game may ask for, by name. `raft` is the cabin, as in the rules. */
  const objects: Record<string, THREE.Object3D> = { cabin, raft: cabin, tank, wheel, gear: cog, lever, brake, tangle, 'door-bottom': doors[0], 'door-top': doors[1], ...anchors };

  // ---------------------------------------------------------------- quality
  const swap = (to: THREE.Object3D, from: THREE.Object3D) => {
    from.children.forEach((c, i) => {
      const t = to.children[i];
      if (!t) return;
      if ((c as THREE.Mesh).isMesh && (t as THREE.Mesh).isMesh) { (t as THREE.Mesh).geometry.dispose(); (t as THREE.Mesh).geometry = (c as THREE.Mesh).geometry; }
      swap(t, c);
    });
  };
  let built = T.fine;
  function applyTier(next: Tier) {
    tier = next; T = TIERS[tier];
    if (built !== T.fine) { // same objects, other detail
      marks.clearAll(); dropProxies();
      swap(hotel, assemble(brakeLamps(buildHotel(T.fine)), mats)); swap(cabin, buildCabin(mats, T.fine)); swap(tank, buildTank(mats, T.fine)); swap(wheel, buildWheel(mats, T.fine)); swap(cog, buildGear(mats, T.fine)); swap(lever, buildLever(mats, T.fine));
      leaves.forEach((l, i) => swap(l, buildLeaf(mats, T.fine, i % 2 ? 1 : -1))); swap(brake, buildBrake(mats, T.fine)); swap(tangle, buildTangle(mats, T.fine));
      (outside.material as THREE.Material).dispose(); outside.material = outsideMaterial(u, T.fine);
      (panes.material as THREE.Material).dispose(); panes.material = vat.material = glassMaterial(u, T.fine);
      lobby.geometry.dispose(); lobby.geometry = lobbyGrid(T.grid);
      built = T.fine;
    }
    post?.dispose();
    post = new Post(renderer, u, T.mips, T.refract, T.fine);
    post['final'].uniforms.uHaze.value = LAMPS.map((l) => l.haze);
    (lobby.material as THREE.Material).dispose(); lobby.material = lobbyMaterial(u, w, T.fine, T.refract);
    fx?.dispose();
    fx = createLiftFx(u, T.particles);
    fx.group.traverse((o) => o.layers.set(1));
    fx.calm(calm);
    scene.add(fx.group);
    lamps.forEach((l, i) => { l.visible = i < T.lamps; });
    for (const o of [...leaves, ...cases, brake, tangle, lever, cog]) o.traverse((m) => { if ((m as THREE.Mesh).isMesh && !m.userData.skin && m.name !== 'glow') m.castShadow = T.fine; }); // small things
    // thin ropes, the wheel under the roof, the floor inside the frame of the cabin: their shadows are only worth it with the finer map
    for (const m of [...cable.root.children, ...wheel.children, ...[cabin, hotel].flatMap((g) => g.children.filter((c) => c.name === 'wood')), ...cabin.children.filter((c) => c.name === 'stone')]) if (m.name !== 'glow') m.castShadow = T.fine;
    key.shadow.mapSize.setScalar(T.shadow); key.shadow.normalBias = 110 / T.shadow;
    key.shadow.map?.dispose(); key.shadow.map = null;
    resize(frame);
  }
  // ---------------------------------------------------------------- lens
  const shot = new Shot(), from = new Shot(), to = new Shot(), seen = new THREE.Vector3(0, -99, 0);
  let focus = 'all', travel = 1, pace = 0.55;
  /** Where the eyes are on the cabin: behind it, and never with a jerk. */
  const eyes = [0, 0];
  const hands = new MapView(), widest = new Shot();
  const where = (name: string) => (name === 'cabin' ? V.copy(cabin.position) : pointOf(name, V));
  function solve() { solveShot({ ...frame, safe: freeArea(frame) }, look(focus, frame, () => (where(focus) ? V.copy(seen) : null)), to); }
  /** Solves where the lens should be now and moves it there; `cut` = without travelling. */
  function aim(cut = false, dt = 0) {
    const at = where(focus); // follows what moves a little late, without its shakes
    if (focus === 'cabin') {
      const k = cut ? 1 : 1 - Math.exp(-7 * dt);
      eyes[0] += (at!.y - eyes[0]) * k; eyes[1] += (eyes[0] - eyes[1]) * k;
      seen.copy(at!).setY(eyes[1]); solve();
    } else if (cut) { if (at) seen.copy(at); solve(); } else if (at && Math.abs(at.y - seen.y) > 0.01) { seen.lerp(at, 1 - Math.exp(-dt * 5)); solve(); }
    travel = cut ? 1 : Math.min(1, travel + dt / pace);
    if (travel >= 1) shot.copy(to); else shot.mix(from, to, travel * travel * (3 - 2 * travel));
    const seenFrom = hands.over(shot, cut ? 0 : dt);
    applyShot(camera, seenFrom, frame);
    fx.uPx.value = (1.3 * canvas.height) / (frame.height * seenFrom.perPx);
  }
  function setFocus(name: string, now = false) {
    const asked = ALIAS[name] ?? name;
    const next = look(asked, frame, where) ? asked : 'all';
    if (next === focus) return;
    const at = where(next); if (at) { seen.copy(at); eyes.fill(at.y); }
    pace = next === 'cabin' || focus === 'cabin' ? 1.4 : 0.55;
    focus = next; from.copy(shot); solve(); travel = 0; dirty = true;
    if (now || calm || paused) aim(true);
  }
  function resize(f: Frame) {
    const old = frame, soft = !!f.ease && ready && !calm && f.width === old.width;
    frame = f;
    const bare = { width: f.width, height: f.height };
    hands.wide(f, solveShot({ ...bare, safe: freeArea(bare) }, look('all', bare, () => null), widest), HOUSE);
    const area = f.width * f.height, dpr = Math.min(window.devicePixelRatio || 1, T.dpr, Math.sqrt(T.pixels / area)) * (auto ? governor.scale : 1);
    renderer.setPixelRatio(1);
    renderer.setSize(Math.max(2, Math.round(f.width * dpr)), Math.max(2, Math.round(f.height * dpr)), false);
    post.setSize(canvas.width, canvas.height);
    w.uScreen.value.set(canvas.width, canvas.height);
    if (soft) { // the top edge stays: what changes is how much there is below it
      shot.oy += ((old.height - f.height) / 2) * shot.perPx;
      from.copy(shot); travel = 0; solve(); aim();
    } else aim(true);
    const shape = shapeOf(f.width, f.height);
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
  /** The machines live in the big meshes; to outline one, it is built again alone (unseen) and kept. */
  const proxies = new Map<string, THREE.Object3D>(), unseen = new THREE.MeshBasicMaterial({ visible: false });
  function proxy(name: string) {
    let g = proxies.get(name);
    if (!g) {
      const b = new Builder(false);
      if (name in PARTS) buildPart(b, name as Part, false);
      else if (name === 'drain') b.box('metal', DRAIN.x, 0.05, DRAIN.z, DRAIN.w + 0.3, 0.14, DRAIN.d + 0.3);
      else if (name === 'exit') for (const s of [-1, 1]) { b.box('metal', EXIT.x + s * (EXIT.w / 2 + 0.2), FLOOR.deck + 1.4, EXIT.z + 0.2, 0.4, 2.8, 0.5); b.box('metal', EXIT.x + s * 0.5, FLOOR.deck + EXIT.h + 0.1, EXIT.z + 0.2, 1.1, 0.4, 0.5); }
      else return undefined;
      g = new THREE.Group();
      for (const k of b.buckets.keys()) if (k !== 'glow') g.add(new THREE.Mesh(b.geometry(k), unseen));
      proxies.set(name, g); scene.add(g);
    }
    return g;
  }
  function dropProxies() { for (const g of proxies.values()) { g.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); g.removeFromParent(); } proxies.clear(); }
  const rootOf = (name: string) => (name === 'cable' ? cable.root : name === 'lever' ? lever : name in anchors ? proxy(name) : objects[name]);
  function highlight(name: string | readonly string[] | null) {
    marks.clearAll();
    for (const n of typeof name === 'string' ? [name] : name ?? []) { const r = rootOf(n); if (r) marks.outline(n, r); }
    dirty = true;
  }
  const ghosts = new Map<string, THREE.Object3D>();
  /** Ghost of how something would be: 'cabin' and 'tank' at the other end of the trip; anything else, lit where it is. */
  function hologram(on: boolean, name = 'cabin') {
    ghosts.get(name)?.removeFromParent(); ghosts.delete(name);
    dirty = true;
    const src = on ? rootOf(name) : undefined;
    if (!src) return;
    const root = new THREE.Group();
    src.updateWorldMatrix(true, true);
    src.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.skin) { const m = new THREE.Mesh((o as THREE.Mesh).geometry, marks.holo); m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); root.add(m); } });
    if (src === cabin) root.position.y = cabin.position.y > 3 ? -FLOOR.deck : FLOOR.deck;
    if (src === tank) root.position.y = tank.position.y > 3 ? -FLOOR.deck : FLOOR.deck;
    root.traverse((o) => { o.layers.set(1); o.renderOrder = 4; o.frustumCulled = false; o.userData.skin = true; });
    scene.add(root); ghosts.set(name, root);
  }
  /** Visual answer to something that happened. `target` is an object name or a point. */
  function react(event: SceneReaction, target?: string | { x: number; y?: number; z: number }, on = true) {
    const at = typeof target === 'string' ? pointOf(target, new THREE.Vector3()) : target ? new THREE.Vector3(target.x, target.y ?? levels[LEVEL.lobby], target.z) : null;
    const name = typeof target === 'string' ? target : null;
    dirty = true;
    if (event === 'hologram') { hologram(on, name ?? undefined); return; }
    if (event === 'success') { warm = 1; if (name) { highlight(name); chosen = 1.1; } }
    if (event === 'select' && name) { highlight(name); chosen = 0.45; }
    if (event === 'error') { alarm = 1; if (at) { flame = 0.5; flash.position.copy(at).z += 0.6; if (!calm) fx.fire('spark', at); } }
    if (event === 'splash') { const p = at ?? new THREE.Vector3(INLET.x, 0, 1); w.uRing.value.set(p.x, p.z, 0, 1); if (!calm) fx.fire('splash', p.setY(levels[LEVEL.lobby] + 0.05)); }
    if (event === 'flare') { flame = 1; const p = at ?? new THREE.Vector3(BRAKE.x, BRAKE.y, BRAKE.z); flash.position.copy(p).z += 0.8; if (!calm) fx.fire('spark', p); }
    if (event === 'win') wonAt = on ? time : -1;
  }

  // ---------------------------------------------------------------- frame
  const place = (o: THREE.Object3D, i: number) => { const k = i * STRIDE; o.position.set(rows[k], rows[k + 1], rows[k + 2]); o.quaternion.set(rows[k + 3], rows[k + 4], rows[k + 5], rows[k + 6]); o.visible = rows[k + 7] > 0; };
  /** Puts the picture where the rows say. */
  function pose(dt: number) {
    if (foreign > 0) foreign--; else canonicalPose(shown, rows, levels);
    place(cabin, BODY.cabin); place(tank, BODY.tank); place(wheel, BODY.wheel); place(cog, BODY.gear); place(lever, BODY.lever);
    leaves.forEach((l, i) => place(l, BODY.lowerLeft + i));
    const c = BODY.cabinHook * STRIDE, t = BODY.tankHook * STRIDE;
    cable.set(rows[c], rows[c + 1], rows[t], rows[t + 1]);
    for (let i = 0; i < 4; i++) { const at = rows[(i < 2 ? BODY.lowerRight : BODY.upperRight) * STRIDE]; pilots.setColorAt(i, tint.lerpColors(SHUT, OPEN, THREE.MathUtils.clamp((at - DOOR.leaf / 2) / DOOR.slide, 0, 1))); }
    pilots.instanceColor!.needsUpdate = true;
    brake.show(shown.vars.brake); brake.grip(levels[LEVEL.grip]);
    tangle.visible = shown.vars.cable === 'jammed';
    line.position.y = (rows[c + 1] + WHEEL.y) / 2;
    const level = levels[LEVEL.lobby], rise = level - wasLobby; wasLobby = level;
    if (dt > 0) sink += ((rise < -1e-5 ? 1 : 0) - sink) * (1 - Math.exp(-dt * 3));
    surface.position.y = level;
    cases.forEach((o, i) => { const [x, z, a] = AFLOAT[i], h = heightAt(x, z, time), f = THREE.MathUtils.smoothstep(h, 0.1, 0.35), q = calm ? 0 : f; o.position.set(x + Math.sin(time * 0.17 + i * 2) * 0.3 * q, Math.max(0.01, h - 0.19), z + Math.cos(time * 0.13 + i) * 0.2 * q); o.rotation.set(Math.sin(time * 1.1 + i) * 0.06 * q, a + Math.sin(time * 0.1 + i) * 0.3 * q, Math.sin(time * 0.9 + i * 2) * 0.07 * q); });
    // liquids
    const full = Math.max(0.02, levels[LEVEL.tank] * TANK.water), wet = levels[LEVEL.cabin];
    green.scale.y = full; (green.material as THREE.ShaderMaterial).uniforms.uDeep.value = full;
    (green.material as THREE.ShaderMaterial).uniforms.uStirred.value = Math.min(1, levels[LEVEL.fill] + levels[LEVEL.spill]);
    puddle.visible = wet > 0.015; puddle.scale.y = Math.max(0.01, wet); (puddle.material as THREE.ShaderMaterial).uniforms.uDeep.value = Math.max(0.01, wet);
    // what falls
    const leak = 0.16 + 0.84 * THREE.MathUtils.smoothstep(level, 0.1, 0.42), ty = tank.position.y, cy = cabin.position.y, pit = SHAFT.bottom + 0.05, spill = levels[LEVEL.spill], drip = wet > 0.02 ? Math.min(0.55, 0.2 + wet) : 0;
    fx.stream(0, INLET.x, INLET.y, INLET.z, 0.42, INLET.x, level, INLET.z + INLET.reach, leak);
    fx.stream(1, sx + 1.05, sy + 0.75, sz + 0.05, 0.16, sx + 1.3, level, sz + 0.8, leak * 0.7);
    fx.stream(2, TANK.x, ty - 0.32, 0, 0.17, TANK.x, pit, 0, spill);
    fx.stream(3, 2.5, 9.05, -0.55, 0.12, TANK.x, ty + 0.16 + full, -0.15, levels[LEVEL.fill]);
    fx.stream(4, -0.95, cy - 0.16, 1.24, 0.07, -0.95, Math.min(cy - 0.2, Math.max(level, 0)), 1.3, drip); fx.stream(6, 0.8, cy + 0.02, 1.26, 0.1, 0.8, cy < 0.5 ? pit : 0, 1.3, drip);
    fx.stream(5, -9.95, FLOOR.deck - DECK_THICKNESS - 0.2, 2.2, 0.035, -9.95, level, 2.2, 0.3);
    fx.grind(calm ? 0 : levels[LEVEL.sparks], BRAKE.x, BRAKE.y - 0.1, BRAKE.z + 0.1);
    w.uStir.value.set(leak, spill, sink);
    aim(false, dt);
  }
  function step(dt: number, clock?: number) {
    time = clock ?? (time + dt) % WAVE_PERIOD;
    pose(paused ? 1 : dt);
    u.uTime.value = time; u.uLevel.value = levels[LEVEL.lobby]; w.uSwell.value = swell(levels[LEVEL.lobby]); w.uRing.value.z += dt;
    // reactions fade out
    warm = Math.max(0, warm - dt * 1.15); alarm = Math.max(0, alarm - dt * 1.7); flame = Math.max(0, flame - dt / 1.2);
    if (chosen > 0) { chosen -= dt; if (chosen <= 0) marks.clearAll(); }
    marks.uGlow.value = calm ? 1 : 0.82 + 0.18 * Math.sin(time * 5);
    fx.step(dt);
    const since = wonAt < 0 ? -1 : (time - wonAt + WAVE_PERIOD) % WAVE_PERIOD, won = (d: number) => (since < 0 ? 0 : calm ? 1 : THREE.MathUtils.smoothstep(since, d, d + 0.5));
    // electricity: the lobby and the cabin live on the light circuit; upstairs has its own
    const sway = calm ? 1 : 0.97 + 0.03 * Math.sin(time * 9.3) * Math.sin(time * 5.1), low = 0.2 + 0.05 * (calm ? 0 : Math.sin(time * 13) * Math.sin(time * 3.7)), lit = (low + (1 - low) * levels[LEVEL.light]) * sway;
    const g = gain.value, flow = calm ? 1 : 0.88 + 0.12 * Math.sin(time * 4);
    g[LIT.lobby] = lit; g[LIT.exit] = 0.9 + 0.7 * won(0); g[LIT.deck] = 1 + 0.35 * won(0.4);
    g[LIT.pump] = 0.025 + levels[LEVEL.pump] * flow; g[LIT.brake] = 0.025 + levels[LEVEL.brake] * flow; g[LIT.light] = 0.025 + levels[LEVEL.light];
    LAMPS.forEach((l, i) => { if (l.group !== 'sea') u.uLampC.value[i].set(...l.c as [number, number, number]).multiplyScalar(l.group === 'lobby' || l.group === 'cabin' ? lit : l.group === 'exit' ? g[LIT.exit] : g[LIT.deck]); });
    const y = cabin.position.y; u.uLampA.value[CABIN_LAMP].y = y + 2.2; u.uLampB.value[CABIN_LAMP] = y + 2.5;
    lamps[0].intensity = 62 * (0.35 + 0.65 * lit); lamps[3].intensity = 44 * (0.35 + 0.65 * lit); lamps[2].position.y = y + 2.1; lamps[2].intensity = 9 * (0.5 + 0.5 * lit); lamps[4].intensity = 46 + 50 * won(0);
    const grind = levels[LEVEL.sparks];
    if (flame <= 0) flash.position.set(BRAKE.x, BRAKE.y - 0.2, 1.1);
    flash.intensity = (flame > 0 ? 45 * Math.min(1, flame * 1.6) : 15 * grind) * (calm ? 1 : 0.8 + 0.2 * Math.sin(time * 37));
    post.look.warm = Math.max(0.5 * Math.sin(Math.min(1, warm) * Math.PI) * (calm ? 0.5 : 1), 0.3 * won(0));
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
  /** One frame. Does nothing while paused or hidden, unless something changed. `clock` is the time of the physics. */
  function render(dt: number, clock?: number) {
    if (disposed || lost || !ready || document.hidden || (paused && !dirty)) { last = 0; return false; }
    const now = performance.now();
    if (auto && !paused && last) {
      const before = governor.scale, move = governor.frame(now - last);
      if (move < 0 && tier !== 'low') { governor.reset(); applyTier(ORDER[ORDER.indexOf(tier) - 1]); } else if (governor.scale !== before) resize(frame);
    }
    last = paused ? 0 : now;
    step(paused ? 0 : Math.min(dt, 0.1), clock);
    draw();
    dirty = false;
    return true;
  }
  const onLost = (e: Event) => { e.preventDefault(); lost = true; };
  const onRestored = () => { lost = false; env.dispose(); env = createEnvironment(renderer); scene.environment = env.texture; dirty = true; };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  applyTier(tier);
  let textures: THREE.Texture[] = [];
  const loading = loadTextures(u, Math.min(8, renderer.capabilities.getMaxAnisotropy())).then((t) => {
    if (disposed) { t.forEach((x) => x.dispose()); return; }
    textures = t; ready = true; dirty = true; onReady?.();
  });

  return {
    scene, camera, renderer, objects, loading,
    get tier() { return tier; },
    get time() { return time; },
    get level() { return levels[LEVEL.lobby]; },
    setQuality(q: Quality) { auto = q === 'auto'; governor.reset(); const next = auto ? tier : (q as Tier); if (next !== tier) applyTier(next); else resize(frame); },
    setReducedMotion(on: boolean) { calm = hands.calm = on; seaCalm.value = +on; fx.calm(on); dirty = true; },
    setPaused(on: boolean) { paused = on; dirty = true; },
    /** State of the rules. The look of the brake and the jam always come from here; the rest, only while no physics is running. */
    setState(next: { vars?: Partial<LiftVars>; raftSide?: 0 | 1; tides?: number }) { if (next.vars) shown.vars = { ...shown.vars, ...next.vars }; shown.raftSide = next.raftSide ?? shown.raftSide; shown.tides = next.tides ?? shown.tides; dirty = true; },
    /** Poses and levels from the physics (../physics/lift: transforms(), levels()). Copied, no garbage.
     *  If they stop coming for half a second of frames, the scene goes back to the state at rest. */
    applyTransforms(f32: Float32Array, lv?: Float32Array) { rows.set(f32); if (lv) levels.set(lv); foreign = 30; dirty = true; },
    /** Height of the drawn water of the lobby. */
    heightAt,
    resize,
    /** 'all', 'bottom', 'cabin', 'top' (or 'near', 'raft', 'far') or the name of an object. Travels in about half a second. */
    setFocus,
    /** The view in the hands of the player (orbit.ts). */
    hands: {
      zoomAt(factor: number, x?: number, y?: number) { hands.zoomAt(factor, x, y); dirty = true; },
      drag(dx: number, dy: number) { hands.drag(dx, dy); dirty = true; },
      fling(vx?: number, vy?: number) { hands.fling(vx, vy); dirty = true; },
      release() { hands.release(); dirty = true; },
      get moved() { return hands.moved; },
      get zoom() { return hands.zoom; },
    },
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
      const ray = new THREE.Raycaster(), hits: { n: string; d: number }[] = [];
      ray.setFromCamera(new THREE.Vector2((x / frame.width) * 2 - 1, 1 - (y / frame.height) * 2), camera);
      for (const n of ['cabin', 'tank', 'brake', 'lever', 'wheel', 'door-bottom', 'door-top', 'panel', 'generator', 'pump', 'sea', 'winch', 'drain', 'exit', 'cable']) {
        const o = n in anchors ? null : objects[n];
        if (o) { box.setFromObject(o); if (n === 'lever' || n === 'brake') box.expandByScalar(0.25); } else if (n === 'cable') { box.min.set(-0.3, cabin.position.y + 3.3, -0.3); box.max.set(0.3, WHEEL.y, 0.3); } else { const r = n === 'sea' || n === 'exit' ? 1.5 : 0.95; box.setFromCenterAndSize(pointOf(n, P)!, V.set(r * 2, r * 1.9, 1)); if (n === 'drain') box.max.y = 0.2; }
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
      for (const k of [...ghosts.keys()]) hologram(false, k);
      marks.dispose(); dropProxies(); unseen.dispose(); fx.dispose(); post.dispose(); env.dispose();
      textures.forEach((t) => t.dispose());
      const gone = new Set<{ dispose(): void }>();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) gone.add(m.geometry); if (m.material) for (const q of Array.isArray(m.material) ? m.material : [m.material]) gone.add(q); });
      Object.values(mats).forEach((m) => gone.add(m)); pilots.dispose();
      gone.forEach((x) => x.dispose());
      key.shadow.map?.dispose(); key.dispose();
      scene.clear();
      renderer.renderLists.dispose();
      renderer.dispose();
    },
  };
}
export type LiftScene = ReturnType<typeof createLiftScene>;
