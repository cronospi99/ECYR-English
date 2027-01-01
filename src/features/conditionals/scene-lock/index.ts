/* The Tidal Lock, the map of the Sequence mode, ready to be driven by its reel (modes/sequence/reel.ts): same shape of
   API as ../scene-lift, same lens, same picture chain. No React here. Measures: ../physics/lock/layout.ts. */
import * as THREE from 'three';
import type { Plant } from '../modes/sequence/machine';
import type { Moment } from '../modes/sequence/reel';
import { loadPeople, type Person } from '../people';
import { BELL, CHAMBER, CRAFT, CRANE, CREW, CREW_SIZE, GATE, GAUGE, LOADS, atGate, facing, heightOf, type Side } from '../physics/lock/layout';
import { Governor, type Quality, type SceneReaction, type Tier } from '../scene';
import { Builder, lathe } from '../scene/builder';
import { Shot, applyShot, shapeOf, solveShot, type Frame } from '../scene/camera';
import { createMarks } from '../scene/marks';
import { createEnvironment, glowMaterial, lightPerson, loadTextures } from '../scene/materials';
import { Post } from '../scene/post';
import { assemble } from '../scene/props';
import { seaCalm } from '../scene/sea';
import { WAVE_PERIOD } from '../scene/waves';
import { glassMaterial } from '../scene-lift/water';
import { plate, slice } from '../vault/solids';
import { buildLockHall } from './building';
import { freeArea, look } from './camera';
import { buildCraft } from './craft';
import { CEILING, LAMPS, LIT, SIDE, WALL } from './layout';
import { cityMaterial, createLockMats, createLockUniforms, deepMaterial } from './materials';
import { Chains, buildBell, buildFlywheel, buildHandwheel, buildHook, buildNeedle, buildPiston, buildSheave, buildWeight } from './moving';
import { FLYWHEEL, PISTONS, SIGNAL, WHEELS, gaugeAngle } from './plant';
import { poseOf, type Pose } from './pose';
import { PILOT, PILOT_R, buildLeaf } from './gates';
import { Crates, PILE, buildCabin, buildRings, cabinPanes } from './loads';
import { BOATS, buildBoat, buildNet, shoal, weed } from './outside';
import { AWAY } from './ways';
import { createLockWater, seaFace, seaTop, towerFace, towerTop, waterMaterial } from './water';

interface Preset { fine: boolean; dpr: number; pixels: number; shadow: number; refract: boolean; mips: number; lamps: number }
const TIERS: Record<Tier, Preset> = {
  low: { fine: false, dpr: 1.25, pixels: 0.8e6, shadow: 1024, refract: false, mips: 3, lamps: 3 },
  medium: { fine: true, dpr: 1.5, pixels: 1.6e6, shadow: 1536, refract: true, mips: 4, lamps: 5 },
  high: { fine: true, dpr: 2, pixels: 3e6, shadow: 2048, refract: true, mips: 5, lamps: 5 },
};
const ORDER: Tier[] = ['low', 'medium', 'high'];
const REST: Pose = { water: 0, air: 0, inner: 1, outer: 0, vent: 0, held: 1, y: LOADS.bathyscaphe.hang, fill: false, drain: false, charge: false, heat: false, bell: false, green: false, out: false, net: 0, warmth: 0 };
const SIDES: readonly Side[] = ['inner', 'outer'];
export interface LockSceneOptions { quality?: Quality; reducedMotion?: boolean; onReady?: () => void }

export function createLockScene(canvas: HTMLCanvasElement, { quality = 'auto', reducedMotion = false, onReady }: LockSceneOptions = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  renderer.setClearColor(0x000000, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const u = createLockUniforms(), w = createLockWater(), uOut = { value: 0 }, gain = { value: [1, 1, 1, 1, 1, 1, 1, 0.03] };
  const mats = createLockMats(u, glowMaterial(u, gain)), marks = createMarks(u.uTime);
  let auto = quality === 'auto', tier: Tier = quality === 'auto' ? 'medium' : quality, T = TIERS[tier];
  const governor = new Governor();

  // ---------------------------------------------------------------- the place
  const hall = assemble(buildLockHall(T.fine), mats); hall.name = 'hall';
  const city = new THREE.Mesh(new THREE.PlaneGeometry(SIDE * 2, CEILING), cityMaterial(u, T.fine)); city.position.set(0, CEILING / 2, WALL - 0.62);
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(SIDE + 4, 6.6), deepMaterial(u, uOut)); deep.position.set(SIDE / 2 + 2.4, 2.4, WALL - 0.05);
  const craft = buildCraft(mats, T.fine), hook = buildHook(mats, T.fine), chains = new Chains(mats, T.fine), bell = buildBell(mats, T.fine), needle = buildNeedle(mats), fly = buildFlywheel(mats, T.fine);
  hook.rotation.y = CRAFT.yaw; craft.scale.setScalar(CRAFT.scale);
  // the other loads, and what lives outside
  const crates = new Crates(mats, T.fine), rings = buildRings(mats), cabin = buildCabin(mats, T.fine), uWarm = { value: 0 }, uSmoke = { value: 0 }, uFlow = { value: 0.5 }, uOpen = { value: 0 }, uFull = { value: 0 };
  const boats = BOATS.map((at, i) => { const b = buildBoat(mats, T.fine); b.position.set(...at); b.rotation.y = i ? 0.5 : 0.2; return b; }), net = buildNet(u, uOpen, uFull, T.fine);
  rings.position.y = CHAMBER.floor; cabin.add(cabinPanes(u, uWarm, uSmoke));
  const Q = new THREE.Quaternion(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  PILE.forEach(([x, y, z, a], k) => crates.put(k, P.set(x, y, z), Q.setFromAxisAngle(UP, a)));
  for (const o of [crates.group, rings, cabin, net, ...boats]) o.visible = false;
  scene.add(crates.group, rings, cabin, net, ...boats, weed(u, uFlow, T.fine), shoal(u, T.fine));
  const leaves = SIDES.map((s) => buildLeaf(mats, T.fine, s)), weights = SIDES.map(() => [buildWeight(mats, T.fine), buildWeight(mats, T.fine)]), sheaves = SIDES.map(() => [buildSheave(mats, T.fine), buildSheave(mats, T.fine)]);
  const wheels = { fill: buildHandwheel(mats, T.fine), vent: buildHandwheel(mats, T.fine), outer: buildHandwheel(mats, T.fine) }, pistons = PISTONS.map(() => buildPiston(mats, T.fine));
  for (const k of ['fill', 'vent', 'outer'] as const) { const [x, y, z, r, a] = WHEELS[k]; wheels[k].position.set(x, y, z); wheels[k].rotation.set(0, a, 0, 'YXZ'); wheels[k].scale.setScalar(r); }
  SIDES.forEach((s, i) => { leaves[i].rotation.y = facing(s); for (const k of [0, 1]) { const q = k ? 1 : -1; for (const g of [weights[i][k], sheaves[i][k]]) g.rotation.y = facing(s); sheaves[i][k].position.set(...atGate(s, q * 1.05, GATE.head, -0.3)); } });
  bell.position.set(BELL.x, BELL.y, BELL.z); needle.position.set(GAUGE.x, GAUGE.y, GAUGE.z + 0.06); needle.scale.setScalar(GAUGE.r); fly.position.set(...FLYWHEEL); fly.rotation.y = 0.35;
  // the green line of the gauge, and the lamp: they belong to the case
  const band = new Builder(false); band.add('glow', plate(slice(GAUGE.r * 0.70, GAUGE.r * 0.93, -0.11, 0.11, 3), 0.016, 0.004), { color: [0.05, 1.5, 0.5], kind: LIT.vial });
  const mark = assemble(band, mats); mark.position.set(GAUGE.x, GAUGE.y, GAUGE.z + 0.035);
  const bulb = new Builder(T.fine); bulb.add('glow', lathe([[0.12, -0.16], [0.16, -0.05], [0.16, 0.12], [0.1, 0.22], [0, 0.24]], 14), { color: [0.12, 2.6, 0.85], kind: LIT.signal });
  const signal = assemble(bulb, mats); signal.position.set(...SIGNAL);
  scene.add(hall, city, deep, craft, hook, chains.mesh, bell, needle, fly, mark, signal, ...leaves, ...weights.flat(), ...sheaves.flat(), ...Object.values(wheels), ...pistons);
  // a lamp on the rim of the tower for each gate: green when it is open, an ember when it is shut
  const pilots = new THREE.InstancedMesh(new THREE.SphereGeometry(PILOT_R, 18, 12), new THREE.MeshBasicMaterial(), 2), OPEN = new THREE.Color(0.06, 1.9, 0.65), SHUT = new THREE.Color(0.55, 0.11, 0.02), tint = new THREE.Color();
  SIDES.forEach((_, i) => { pilots.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...PILOT[i ? 'outer' : 'inner'])); pilots.setColorAt(i, SHUT); });
  scene.add(pilots);
  /** Small things whose shadow nobody misses. */
  const tiny = [hook, bell, needle, fly, mark, signal, ...sheaves.flat(), ...Object.values(wheels), ...pistons];

  const seaFront = new THREE.Mesh(seaFace()), seaUp = new THREE.Mesh(seaTop()), towerFront = new THREE.Mesh(towerFace()), towerUp = new THREE.Mesh(towerTop()), pane = new THREE.Mesh(towerFace());
  const waters = [seaUp, towerUp, seaFront, towerFront];
  waters.forEach((m, i) => { m.layers.set(1); m.renderOrder = i; m.frustumCulled = false; m.userData.skin = true; scene.add(m); });
  pane.layers.set(1); pane.renderOrder = 5; pane.userData.skin = true; pane.scale.set(1.004, CHAMBER.top - 0.6, 1.004); pane.position.y = 0.5;
  pane.geometry.computeVertexNormals(); scene.add(pane);

  // ---------------------------------------------------------------- lights
  const key = new THREE.DirectionalLight(new THREE.Color(0.74, 0.92, 0.84), 0.9);
  key.position.copy(u.uMoon.value).multiplyScalar(30).add(new THREE.Vector3(0, 4, 0)); key.target.position.set(0, 4, 0);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 11, bottom: -11, near: 6, far: 54 });
  key.shadow.bias = -0.0006;
  const fill = new THREE.DirectionalLight(new THREE.Color(1, 0.9, 0.74), 0.32); fill.position.set(-4, 9, 24);
  const lamp = (x: number, y: number, z: number, c: [number, number, number], power: number, far: number) => { const l = new THREE.PointLight(new THREE.Color(...c), power, far, 2); l.position.set(x, y, z); return l; };
  const WARM: [number, number, number] = [1, 0.58, 0.24];
  // in order of importance: 'low' keeps the first three
  const lamps = [lamp(-7.4, 4.1, -2.2, WARM, 62, 14), lamp(0, 5.3, 0.9, [1, 0.72, 0.42], 30, 11), lamp(8.2, 4.4, -2.2, [0.30, 0.95, 0.86], 46, 14), lamp(-5.2, 9.2, 2.0, WARM, 26, 11), lamp(5.2, 9.2, 2.0, WARM, 26, 11)];
  const head = new THREE.SpotLight(new THREE.Color(1, 0.86, 0.52), 0, 16, 0.5, 0.7, 1.4); head.position.set(1.5, 0.6, 0); head.target.position.set(8, 0, 0); craft.add(head, head.target);
  scene.add(key, key.target, fill, ...lamps);
  scene.traverse((o) => { if ((o as THREE.Light).isLight) o.layers.enableAll(); });
  scene.environmentIntensity = 0.42;
  let env = createEnvironment(renderer);
  scene.environment = env.texture;

  // ---------------------------------------------------------------- state
  const V = new THREE.Vector3();
  let post: Post;
  let frame: Frame = { width: canvas.clientWidth || 960, height: canvas.clientHeight || 540 };
  let time = 40, last = 0, paused = false, dirty = true, ready = false, lost = false, disposed = false, calm = reducedMotion;
  let warm = 0, alarm = 0, chosen = 0, away = 0, turned = 0, level = 0, flow = 0;
  let plant: Plant | undefined, load: Plant['load'] = 'bathyscaphe';
  let pose: Pose = { ...REST }, green: number | undefined;
  seaCalm.value = +calm;
  const objects: Record<string, THREE.Object3D> = { craft, load: craft, net, inner: leaves[0], outer: leaves[1], hook, bell, gauge: needle, signal, fill: wheels.fill, vent: wheels.vent, pump: fly };

  // ---------------------------------------------------------------- quality
  const swap = (to: THREE.Object3D, from: THREE.Object3D) => from.children.forEach((c, i) => {
    const t = to.children[i];
    if (!t) return;
    if ((c as THREE.Mesh).isMesh && (t as THREE.Mesh).isMesh) { (t as THREE.Mesh).geometry.dispose(); (t as THREE.Mesh).geometry = (c as THREE.Mesh).geometry; }
    swap(t, c);
  });
  let built = T.fine;
  function applyTier(next: Tier) {
    tier = next; T = TIERS[tier];
    const fine = T.fine;
    if (built !== fine) { // same objects, other detail
      marks.clearAll();
      swap(hall, assemble(buildLockHall(fine), mats)); swap(craft, buildCraft(mats, fine)); swap(hook, buildHook(mats, fine)); swap(bell, buildBell(mats, fine)); swap(fly, buildFlywheel(mats, fine));
      SIDES.forEach((s, i) => { swap(leaves[i], buildLeaf(mats, fine, s)); for (const k of [0, 1]) { swap(weights[i][k], buildWeight(mats, fine)); swap(sheaves[i][k], buildSheave(mats, fine)); } });
      Object.values(wheels).forEach((g) => swap(g, buildHandwheel(mats, fine))); pistons.forEach((g) => swap(g, buildPiston(mats, fine)));
      (city.material as THREE.Material).dispose(); city.material = cityMaterial(u, fine);
      built = fine;
    }
    post?.dispose();
    post = new Post(renderer, u, T.mips, T.refract, fine);
    post['final'].uniforms.uHaze.value = LAMPS.map((l) => l.haze);
    waters.forEach((m, i) => { (m.material as THREE.Material).dispose(); m.material = waterMaterial(u, w, i > 1, i % 2 === 1, fine, T.refract); });
    (pane.material as THREE.Material).dispose(); pane.material = glassMaterial(u, fine);
    lamps.forEach((l, i) => { l.visible = i < T.lamps; });
    head.visible = fine;
    for (const o of [...tiny, ...weights.flat()]) o.traverse((m) => { if ((m as THREE.Mesh).isMesh && !m.userData.skin && m.name !== 'glow') m.castShadow = false; });
    for (const o of leaves) o.traverse((m) => { if ((m as THREE.Mesh).isMesh && !m.userData.skin) m.castShadow = fine; });
    for (const p of crew) p.setLod(fine ? 0 : 1);
    key.shadow.mapSize.setScalar(T.shadow); key.shadow.normalBias = 110 / T.shadow;
    key.shadow.map?.dispose(); key.shadow.map = null;
    resize(frame);
  }
  // ---------------------------------------------------------------- operators
  const crew: Person[] = [];
  let kit: Awaited<ReturnType<typeof loadPeople>> | null = null;
  const people = loadPeople(renderer, { lite: !T.fine }).then((k) => {
    if (disposed) { k.dispose(); return; }
    kit = k;
    CREW.forEach(([x, y, z, a], i) => { const p = k.create(i ? 'X' : 'Y', i); p.root.position.set(x, y, z); p.root.rotation.y = a; p.root.scale.multiplyScalar(CREW_SIZE); lightPerson(p.root); p.setLod(T.fine ? 0 : 1); scene.add(p.root); crew.push(p); });
    dirty = true;
  });

  // ---------------------------------------------------------------- lens
  const shot = new Shot(), from = new Shot(), to = new Shot(), seen = new THREE.Vector3(0, -99, 0);
  let focus = 'all', travel = 1;
  const where = (name: string) => pointOf(name, V);
  function solve() { solveShot({ ...frame, safe: freeArea(frame) }, look(focus, frame, () => (where(focus) ? V.copy(seen) : null)), to); }
  /** Solves where the lens should be now and moves it there; `cut` = without travelling. */
  function aim(cut = false, dt = 0) {
    const at = where(focus); // follows what moves a little late, without its shakes
    if (cut) { if (at) seen.copy(at); solve(); } else if (at && at.distanceTo(seen) > 0.01) { seen.lerp(at, 1 - Math.exp(-dt * 5)); solve(); }
    travel = cut ? 1 : Math.min(1, travel + dt / 0.55);
    if (travel >= 1) shot.copy(to); else shot.mix(from, to, travel * travel * (3 - 2 * travel));
    applyShot(camera, shot, frame);
  }
  function setFocus(name: string, now = false) {
    const next = look(name, frame, where) ? name : 'all';
    if (next === focus) return;
    const at = where(next); if (at) seen.copy(at);
    focus = next; from.copy(shot); solve(); travel = 0; dirty = true;
    if (now || calm || paused) aim(true);
  }
  function resize(f: Frame) {
    frame = f;
    const area = f.width * f.height, dpr = Math.min(window.devicePixelRatio || 1, T.dpr, Math.sqrt(T.pixels / area)) * (auto ? governor.scale : 1);
    renderer.setPixelRatio(1);
    renderer.setSize(Math.max(2, Math.round(f.width * dpr)), Math.max(2, Math.round(f.height * dpr)), false);
    post.setSize(canvas.width, canvas.height);
    w.uScreen.value.set(canvas.width, canvas.height);
    aim(true);
    const shape = shapeOf(f.width, f.height);
    post.look.vignette = shape === 'wide' ? 0.45 : 0.2;
    post.look.exposure = shape === 'short' ? 0.8 : 0.72;
    dirty = true;
  }

  // ---------------------------------------------------------------- reactions
  /** World point the labels and the effects use for an object. */
  function pointOf(name: string, out: THREE.Vector3) {
    const o = objects[name];
    if (!o) return null;
    o.updateWorldMatrix(true, false);
    const a = o.userData.anchor as THREE.Vector3 | undefined;
    return a ? out.copy(a).applyMatrix4(o.matrixWorld) : out.setFromMatrixPosition(o.matrixWorld);
  }
  function highlight(name: string | readonly string[] | null) {
    marks.clearAll();
    for (const n of typeof name === 'string' ? [name] : name ?? []) if (objects[n]) marks.outline(n, objects[n]);
    dirty = true;
  }
  /** Visual answer to something that happened. `target` is the name of an object. */
  function react(event: SceneReaction, target?: string) {
    dirty = true;
    if (event === 'success') { warm = 1; if (target) { highlight(target); chosen = 1.1; } }
    if (event === 'select' && target) { highlight(target); chosen = 0.45; }
    if (event === 'error') { alarm = 1; for (const p of crew) p.play('idle'); }
    if (event === 'win') for (const p of crew) p.play('cheer', { onEnd: () => p.play('idle') });
  }

  // ---------------------------------------------------------------- frame
  function put(dt: number) {
    level = heightOf(pose.water);
    const moving = pose.fill || pose.drain ? 1 : 0; flow += (moving - flow) * (1 - Math.exp(-dt * 4)); turned += dt * flow;
    for (const m of [towerFront, towerUp]) (m.material as THREE.ShaderMaterial).uniforms.uTop.value = level;
    towerFront.visible = towerUp.visible = pose.water > 0.01;
    w.uStir.value = flow * 0.8;
    SIDES.forEach((s, i) => {
      const open = pose[s], rise = open * GATE.lift;
      leaves[i].position.set(...atGate(s, 0, GATE.sill - 0.08 + rise, 0));
      for (const k of [0, 1]) { const q = k ? 1 : -1; weights[i][k].position.set(...atGate(s, q * 2.07, 8.3 - open * 3.4, -0.05)); sheaves[i][k].rotation.z = -q * rise * 2; }
      pilots.setColorAt(i, tint.lerpColors(SHUT, OPEN, open)); pilots.instanceColor!.needsUpdate = true;
    });
    // the load: in its chains, afloat, or on its way
    if (pose.out) away = Math.min(1, away + dt / 7); else away = 0;
    const bob = calm ? 0 : (1 - pose.held) * Math.sin(time * 1.1) * 0.035, sway = calm ? 0 : Math.sin(time * 0.7) * 0.012 * pose.held;
    if (away > 0) { const t = away * away * (3 - 2 * away) * 0.9 + away * 0.1; AWAY.getPoint(t, craft.position); AWAY.getTangent(t, V); craft.position.y += (1 - Math.min(1, t * 8)) * (pose.y - 2.5) + bob; const turn = Math.min(1, t * 9); craft.rotation.set(0, CRAFT.yaw + (Math.atan2(-V.z, V.x) - CRAFT.yaw) * turn * turn * (3 - 2 * turn), 0); } else { craft.position.set(0, pose.y + bob, 0); craft.rotation.set(sway, CRAFT.yaw, sway); }
    craft.userData.screw.rotation.x = time * (away > 0 ? 14 : 0);
    head.intensity = 34 * Math.min(1, away * 6); uOut.value = Math.min(1, away * 3);
    const c = Math.cos(CRAFT.yaw), n = Math.sin(CRAFT.yaw), q0 = LOADS[load], eyes = pose.y + q0.eye, grip = eyes + (1 - pose.held) * (8.0 - eyes);
    crates.group.position.y = cabin.position.y = pose.y; cabin.position.y += bob; uOpen.value = pose.net; uWarm.value = Math.min(1, pose.warmth / 3);
    hook.position.set(0, grip, 0); hook.rotation.x = sway;
    const runs: [number, number, number, number][] = (load === 'cargo' ? [] : [-q0.eyes, q0.eyes]).map((x) => [x * c, -x * n, CRANE.y - 0.2, grip + 0.78]);
    SIDES.forEach((s, i) => { for (const q of [-1, 1]) { const [x, , z] = atGate(s, q * 1.05, 0, 0), a = atGate(s, q * 2.07, 0, -0.05); runs.push([x, z, GATE.head - 0.1, leaves[i].position.y + GATE.height + 0.6], [a[0], a[2], GATE.head + 0.1, weights[i][0].position.y + 1.3]); } });
    chains.set(runs);
    needle.rotation.z = gaugeAngle(pose.water) + (calm ? 0 : Math.sin(time * 23) * 0.012 * flow);
    mark.visible = green !== undefined; if (green !== undefined) mark.rotation.z = gaugeAngle(green);
    const ring = pose.bell && !calm ? Math.sin(time * 7) * 0.16 : 0; bell.rotation.z = ring;
    wheels.fill.rotation.z = turned * 1.4; wheels.vent.rotation.z = pose.vent * 5; wheels.outer.rotation.z = -pose.outer * 7;
    fly.rotation.z = -turned * 5; pistons.forEach((g, k) => { const [x, y, z] = PISTONS[k]; g.position.set(x, y + 0.24 + Math.sin(turned * 5 + k * Math.PI) * 0.24, z); });
    aim(false, dt);
  }
  function step(dt: number, clock?: number) {
    time = clock ?? (time + dt) % WAVE_PERIOD;
    put(dt);
    u.uTime.value = time; w.uRing.value.z += dt;
    warm = Math.max(0, warm - dt * 1.15); alarm = Math.max(0, alarm - dt * 1.7);
    if (chosen > 0) { chosen -= dt; if (chosen <= 0) marks.clearAll(); }
    marks.uGlow.value = calm ? 1 : 0.82 + 0.18 * Math.sin(time * 5);
    const g = gain.value; g[LIT.signal] = pose.green ? 1 : 0.03; g[LIT.craft] = 1 + 1.1 * Math.min(1, away * 4);
    for (const p of crew) p.update(dt);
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
  /** One frame. Does nothing while paused or hidden, unless something changed. `clock` is an outside time. */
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
  const loading = Promise.all([people, loadTextures(u, Math.min(8, renderer.capabilities.getMaxAnisotropy())).then((t) => {
    if (disposed) t.forEach((x) => x.dispose()); else textures = t;
  })]).then(() => { if (disposed) return; ready = true; dirty = true; onReady?.(); });

  return {
    scene, camera, renderer, objects, loading,
    get tier() { return tier; },
    get time() { return time; },
    setQuality(q: Quality) { auto = q === 'auto'; governor.reset(); const next = auto ? tier : (q as Tier); if (next !== tier) applyTier(next); else resize(frame); },
    setReducedMotion(on: boolean) { calm = on; seaCalm.value = +on; dirty = true; },
    setPaused(on: boolean) { paused = on; dirty = true; },
    /** How this case is fitted out: what the gauge and the lamp are for. */
    setPlant(p: Plant) { plant = p; load = p.load; green = p.needle; craft.visible = load === 'bathyscaphe'; crates.group.visible = rings.visible = net.visible = load === 'cargo'; hook.visible = load !== 'cargo'; boats.forEach((b) => { b.visible = load === 'cargo'; }); cabin.visible = load === 'divers'; objects.load = load === 'cargo' ? crates.group : load === 'divers' ? cabin : craft; dirty = true; },
    /** One instant of the reel (momentAt): the whole machine goes there. */
    setMoment(m: Moment) { pose = poseOf(m, plant); dirty = true; },
    resize, setFocus,
    get focus() { return focus; },
    /** Where the label of an object goes, in CSS pixels of the canvas. */
    project(name: string | THREE.Vector3) {
      const p = typeof name === 'string' ? pointOf(name, V) : V.copy(name);
      if (!p) return null;
      p.project(camera);
      return { x: (p.x * 0.5 + 0.5) * frame.width, y: (0.5 - p.y * 0.5) * frame.height, visible: Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1 };
    },
    highlight, react, render,
    stats: () => ({ tier, scale: governor.scale, size: [canvas.width, canvas.height], calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ...renderer.info.memory, programs: renderer.info.programs?.length ?? 0 }),
    dispose() {
      disposed = true;
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      marks.dispose(); post.dispose(); env.dispose(); kit?.dispose(); chains.dispose(); pilots.dispose();
      textures.forEach((t) => t.dispose());
      const gone = new Set<{ dispose(): void }>();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) gone.add(m.geometry); if (m.material) for (const q of Array.isArray(m.material) ? m.material : [m.material]) gone.add(q); });
      Object.values(mats).forEach((m) => gone.add(m));
      gone.forEach((x) => x.dispose());
      key.shadow.map?.dispose(); key.dispose(); head.dispose();
      scene.clear();
      renderer.renderLists.dispose();
      renderer.dispose();
    },
  };
}
export type LockScene = ReturnType<typeof createLockScene>;
