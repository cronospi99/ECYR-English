/* The Tidal Lock, the map of the Sequence mode, ready to be driven by its reel (modes/sequence/reel.ts): same shape of
   API as ../scene-lift, same lens, same picture chain. No React here. Measures: ../physics/lock/layout.ts. */
import * as THREE from 'three';
import { startOf, type Plant } from '../modes/sequence/machine';
import type { Moment } from '../modes/sequence/reel';
import { loadPeople } from '../people';
import { BELL, CHAMBER, CRAFT, GATE, GAUGE, SEA_Y, VENT_MOUTH, atGate, facing, type Side } from '../physics/lock/layout';
import { Governor, type Quality, type SceneReaction, type Tier } from '../scene';
import { Builder, lathe } from '../scene/builder';
import { Shot, applyShot, shapeOf, solveShot, type Frame } from '../scene/camera';
import { MapView, handsOf } from '../scene/orbit';
import { createMarks } from '../scene/marks';
import { createEnvironment, glowMaterial, loadTextures } from '../scene/materials';
import { Post } from '../scene/post';
import { assemble } from '../scene/props';
import { seaCalm } from '../scene/sea';
import { WAVE_PERIOD } from '../scene/waves';
import { glassMaterial } from '../scene-lift/water';
import { plate, slice } from '../vault/solids';
import { buildLockHall } from './building';
import { HALL, freeArea, look, section } from './camera';
import { buildCraft } from './craft';
import { Divers, Operators } from './crew';
import { buildBeams, buildGag, buildHole, buildLid, createPing } from './details';
import { createLockFx } from './fx';
import { CEILING, LAMPS, LIT, SIDE, WALL } from './layout';
import { cityMaterial, createLockMats, createLockUniforms, deepMaterial } from './materials';
import { Chains, buildBell, buildFlywheel, buildHandwheel, buildHook, buildNeedle, buildPiston, buildSheave, buildWeight } from './moving';
import { FLYWHEEL, PISTONS, SIGNAL, WHEELS } from './plant';
import { buildLeaf } from './gates';
import { Crates, Hose, buildCabin, buildCradle, buildRings, cabinPanes } from './loads';
import { BOATS, buildBoat, buildNet, shoal, weed } from './outside';
import { LAMP_COUNT, createShow, type LockImpact } from './show';
import { createLockWater, seaFace, seaTop, spillFloor, spillMaterial, towerFace, towerTop, waterMaterial } from './water';

interface Preset { fine: boolean; dpr: number; pixels: number; shadow: number; refract: boolean; mips: number; lamps: number }
const TIERS: Record<Tier, Preset> = {
  low: { fine: false, dpr: 1.25, pixels: 0.8e6, shadow: 1024, refract: false, mips: 3, lamps: 3 },
  medium: { fine: true, dpr: 1.5, pixels: 1.6e6, shadow: 1536, refract: true, mips: 4, lamps: 5 },
  high: { fine: true, dpr: 2, pixels: 3e6, shadow: 2048, refract: true, mips: 5, lamps: 5 },
};
const CHAMBER_HAZE = LAMPS.findIndex((l) => l.group === 'chamber');
const ORDER: Tier[] = ['low', 'medium', 'high'];
/** What can be touched. */
const NAMES = ['load', 'craft', 'hook', 'inner', 'outer', 'bell', 'gauge', 'signal', 'fill', 'vent', 'pump', 'net'] as const;
const SIDES: readonly Side[] = ['inner', 'outer'];
export interface LockSceneOptions { quality?: Quality; reducedMotion?: boolean; onReady?: () => void; /** Blows, splashes and bursts of steam, for sound and vibration: read it, do not keep it. */ onImpact?: (hit: LockImpact) => void }
export type { LockImpact } from './show';

export function createLockScene(canvas: HTMLCanvasElement, { quality = 'auto', reducedMotion = false, onReady, onImpact }: LockSceneOptions = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  renderer.setClearColor(0x000000, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const u = createLockUniforms(), w = createLockWater(), uOut = { value: 0 }, uBeam = { value: 0 }, level = { tower: { value: 0.3 }, sea: { value: SEA_Y } }, gain = { value: [1, 1, 1, 1, 1, 1, 1, 0.03] };
  const mats = createLockMats(u, glowMaterial(u, gain)), marks = createMarks(u.uTime);
  let auto = quality === 'auto', tier: Tier = quality === 'auto' ? 'medium' : quality, T = TIERS[tier];
  const governor = new Governor();

  // ---------------------------------------------------------------- the place
  const hall = assemble(buildLockHall(T.fine), mats); hall.name = 'hall';
  const city = new THREE.Mesh(new THREE.PlaneGeometry(SIDE * 2, CEILING), cityMaterial(u, T.fine)); city.position.set(0, CEILING / 2, WALL - 0.62);
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(40, 6.6), deepMaterial(u, uOut)); deep.position.set(20.4, 2.4, WALL - 0.05);
  const craft = buildCraft(mats, T.fine), hook = buildHook(mats, T.fine), chains = new Chains(mats, T.fine), bell = buildBell(mats, T.fine), needle = buildNeedle(mats), fly = buildFlywheel(mats, T.fine);
  hook.rotation.y = CRAFT.yaw; craft.scale.setScalar(CRAFT.scale);
  // the other loads, and what lives outside
  const crates = new Crates(mats, T.fine), rings = buildRings(mats), cabin = buildCabin(mats, T.fine), uWarm = { value: 0 }, uSmoke = { value: 0 }, uFlow = { value: 0.5 }, uOpen = { value: 0 }, uFull = { value: 0 };
  const boats = BOATS.map((at, i) => { const b = buildBoat(mats, T.fine); b.position.set(...at); b.rotation.y = i ? 0.5 : 0.2; return b; }), net = buildNet(u, uOpen, uFull, T.fine);
  rings.position.y = CHAMBER.floor; cabin.add(cabinPanes(u, uWarm, uSmoke));
  const cradle = buildCradle(mats, T.fine), hole = buildHole(mats), beams = buildBeams(u, uBeam), gag = buildGag(mats), lid = buildLid(mats), ping = createPing();
  const ropes: [Hose, Hose] = [new Hose(mats.rope, [0.62, 0.42, 0.2], 0.045), new Hose(mats.rope, [0.62, 0.42, 0.2], 0.045)], hose = new Hose(mats.metal, [0.05, 0.035, 0.028], 0.06), spill = new THREE.Mesh(spillFloor());
  craft.add(hole, beams); spill.renderOrder = 4; spill.userData.skin = true; spill.frustumCulled = false; spill.visible = false; lid.position.set(VENT_MOUTH.x, VENT_MOUTH.y - 0.02, VENT_MOUTH.z - 0.26);
  for (const o of [crates.group, rings, cabin, net, cradle, gag, hole, beams, hose.mesh, ropes[0].mesh, ropes[1].mesh, ...boats]) o.visible = false;
  scene.add(cradle, lid, ping.mesh, spill, hose.mesh, ropes[0].mesh, ropes[1].mesh, crates.group, rings, cabin, net, ...boats, weed(u, uFlow, T.fine), shoal(u, T.fine));
  const leaves = SIDES.map((s) => buildLeaf(mats, T.fine, s)), weights = SIDES.map(() => [buildWeight(mats, T.fine), buildWeight(mats, T.fine)]), sheaves = SIDES.map(() => [buildSheave(mats, T.fine), buildSheave(mats, T.fine)]);
  const wheels = { fill: buildHandwheel(mats, T.fine), vent: buildHandwheel(mats, T.fine), outer: buildHandwheel(mats, T.fine) }, pistons = PISTONS.map(() => buildPiston(mats, T.fine));
  for (const k of ['fill', 'vent', 'outer'] as const) { const [x, y, z, r, a] = WHEELS[k]; wheels[k].position.set(x, y, z); wheels[k].rotation.set(0, a, 0, 'YXZ'); wheels[k].scale.setScalar(r); }
  SIDES.forEach((s, i) => { leaves[i].rotation.y = facing(s); for (const k of [0, 1]) { const q = k ? 1 : -1; for (const g of [weights[i][k], sheaves[i][k]]) g.rotation.y = facing(s); sheaves[i][k].position.set(...atGate(s, q * 1.05, GATE.head, -0.3)); } });
  bell.add(gag); bell.position.set(BELL.x, BELL.y, BELL.z); needle.position.set(GAUGE.x, GAUGE.y, GAUGE.z + 0.06); needle.scale.setScalar(GAUGE.r); fly.position.set(...FLYWHEEL); fly.rotation.y = 0.35;
  // the green line of the gauge, and the lamp: they belong to the case
  const band = new Builder(false); band.add('glow', plate(slice(GAUGE.r * 0.70, GAUGE.r * 0.93, -0.11, 0.11, 3), 0.016, 0.004), { color: [0.05, 1.5, 0.5], kind: LIT.vial });
  const mark = assemble(band, mats); mark.position.set(GAUGE.x, GAUGE.y, GAUGE.z + 0.035);
  const bulb = new Builder(T.fine); bulb.add('glow', lathe([[0.12, -0.16], [0.16, -0.05], [0.16, 0.12], [0.1, 0.22], [0, 0.24]], 14), { color: [0.12, 2.6, 0.85], kind: LIT.signal });
  const signal = assemble(bulb, mats); signal.position.set(...SIGNAL);
  scene.add(hall, city, deep, craft, hook, chains.mesh, bell, needle, fly, mark, signal, ...leaves, ...weights.flat(), ...sheaves.flat(), ...Object.values(wheels), ...pistons);
  // a lamp on the rim of the tower for each gate (green when it is open, an ember when it is shut) and the small ones that count
  const pilots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial(), LAMP_COUNT);
  pilots.frustumCulled = false; pilots.setColorAt(0, new THREE.Color(0));
  scene.add(pilots);
  /** Small things whose shadow nobody misses. */
  const tiny = [hook, lid, hole, gag, cradle, bell, needle, fly, mark, signal, ...sheaves.flat(), ...Object.values(wheels), ...pistons];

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
  const lamps = [lamp(-7.4, 4.1, -2.2, WARM, 62, 14), lamp(0, 5.3, 0.9, [1, 0.72, 0.42], 30, 11), lamp(8.2, 4.4, -2.2, [0.30, 0.95, 0.86], 46, 14), lamp(-6.6, 9.7, 3.0, WARM, 15, 11), lamp(6.4, 9.7, 3.0, WARM, 17, 11)], CHAMBER_LAMP = lamps[1].position.clone();
  const head = new THREE.SpotLight(new THREE.Color(1, 0.86, 0.52), 0, 16, 0.5, 0.7, 1.4); head.position.set(1.5, 0.6, 0); head.target.position.set(8, 0, 0); craft.add(head, head.target);
  scene.add(key, key.target, fill, ...lamps);
  scene.traverse((o) => { if ((o as THREE.Light).isLight) o.layers.enableAll(); });
  scene.environmentIntensity = 0.42;
  let env = createEnvironment(renderer);
  scene.environment = env.texture;

  // ---------------------------------------------------------------- state
  const V = new THREE.Vector3(), P = new THREE.Vector3(), box = new THREE.Box3();
  let post: Post;
  let frame: Frame = { width: canvas.clientWidth || 960, height: canvas.clientHeight || 540 };
  let time = 40, last = 0, paused = false, dirty = true, ready = false, lost = false, disposed = false, calm = reducedMotion;
  let warm = 0, alarm = 0, chosen = 0;
  let load: Plant['load'] = 'bathyscaphe';
  seaCalm.value = +calm;
  const cast = { craft, hole, beams, cabin, crates, cradle, hook, chains, leaves, weights, sheaves, wheels, pistons, fly, needle, mark, signal, bell, gag, lid, lamps: pilots, ropes, hose, boats, net, spill, pane, ping, water: w, level, gain: gain.value, fx: createLockFx(u, 1), u: { warm: uWarm, smoke: uSmoke, flow: uFlow, open: uOpen, full: uFull, out: uOut, beam: uBeam } };
  scene.add(cast.fx.group);
  const show = createShow(cast, (hit) => onImpact?.(hit));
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
    waters.forEach((m, i) => { (m.material as THREE.Material).dispose(); m.material = waterMaterial(u, w, i > 1, i % 2 === 1, fine, T.refract, i % 2 ? level.tower : level.sea); });
    (spill.material as THREE.Material).dispose(); spill.material = spillMaterial(u, w);
    (pane.material as THREE.Material).dispose(); pane.material = glassMaterial(u, fine);
    lamps.forEach((l, i) => { l.visible = i < T.lamps; });
    head.visible = fine;
    cast.fx.dispose(); cast.fx = createLockFx(u, fine ? 1 : 0.5); cast.fx.calm(calm); scene.add(cast.fx.group);
    for (const o of [...tiny, ...weights.flat()]) o.traverse((m) => { if ((m as THREE.Mesh).isMesh && !m.userData.skin && m.name !== 'glow') m.castShadow = false; });
    for (const o of [...leaves, ...boats]) o.traverse((m) => { if ((m as THREE.Mesh).isMesh && !m.userData.skin) m.castShadow = fine; });
    rings.traverse((m) => { m.castShadow = false; }); crates.group.traverse((m) => { if (m.name === 'metal') m.castShadow = fine; });
    operators?.lod(fine ? 0 : 1); operators?.shadows(fine); divers?.lod(1); divers?.shadows(fine);
    key.shadow.mapSize.setScalar(T.shadow); key.shadow.normalBias = 110 / T.shadow;
    key.shadow.map?.dispose(); key.shadow.map = null;
    resize(frame);
  }
  // ---------------------------------------------------------------- operators
  let operators: Operators | null = null, divers: Divers | null = null;
  let kit: Awaited<ReturnType<typeof loadPeople>> | null = null;
  const people = loadPeople(renderer, { lite: !T.fine }).then((k) => {
    if (disposed) { k.dispose(); return; }
    kit = k;
    operators = new Operators(k, scene); operators.lod(T.fine ? 0 : 1); operators.shadows(T.fine); if (load === 'divers') board();
    dirty = true;
  });

  /** The two divers get into the cabin the first time their case is set. */
  function board() { if (kit && !divers) { divers = new Divers(kit, cabin, scene, mats); divers.lod(1); divers.shadows(T.fine); } }

  // ---------------------------------------------------------------- lens
  const shot = new Shot(), from = new Shot(), to = new Shot(), seen = new THREE.Vector3(0, -99, 0);
  let focus = 'all', lens = 'all', travel = 1, haste = 0.55;
  const view = new MapView(), widest = new Shot(), hands = handsOf(view, () => { dirty = true; });
  view.close = 2.8;
  const where = (name: string) => pointOf(name === 'ride' ? 'load' : name, V);
  function solve() { solveShot({ ...frame, safe: freeArea(frame) }, look(lens, frame, () => (where(lens) ? V.copy(seen) : null)), to); }
  /** Solves where the lens should be now and moves it there; `cut` = without travelling. */
  function aim(cut = false, dt = 0) {
    const at = where(lens); // follows what moves a little late, without its shakes
    if (cut) { if (at) seen.copy(at); solve(); } else if (at && at.distanceTo(seen) > 0.01) { seen.lerp(at, 1 - Math.exp(-dt * 5)); solve(); }
    travel = cut ? 1 : Math.min(1, travel + dt / haste);
    if (travel >= 1) shot.copy(to); else shot.mix(from, to, travel * travel * (3 - 2 * travel));
    applyShot(camera, view.over(shot, cut ? 0 : dt), frame);
  }
  function turnTo(next: string, seconds: number) { view.release(); const at = where(next); if (at) seen.copy(at); lens = next; haste = seconds; from.copy(shot); solve(); travel = 0; }
  /** While the load leaves, the wide view goes with it. A close view chosen by the interface stays where it is. */
  function ride(on: boolean) { const next = on && focus === 'all' ? 'ride' : focus; if (next !== lens && look(next, frame, where)) turnTo(next, on ? 2.2 : 1.1); }
  function setFocus(name: string, now = false) {
    const next = look(name, frame, where) ? name : 'all';
    if (next === focus) return;
    focus = next; turnTo(next, 0.55); dirty = true;
    if (now || calm || paused) aim(true);
  }
  function resize(f: Frame) {
    frame = f;
    view.wide(f, solveShot({ width: f.width, height: f.height }, section(f), widest), HALL);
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
    if (event === 'error') alarm = 1;
    if (event === 'win') { operators?.play('cheer'); divers?.cheer(); }
  }

  // ---------------------------------------------------------------- frame
  function step(dt: number, clock?: number) {
    time = clock ?? (time + dt) % WAVE_PERIOD;
    const go = show.step(dt, time, calm);
    u.uTime.value = time;
    // the lamp of the chamber goes with the load: the copper keeps its colour out at sea and in the hall
    const gone = Math.min(1, Math.max(go.leaving, go.homing) * 5); lamps[1].position.copy(CHAMBER_LAMP).lerp(P.copy(go.craft).add(V.set(0.9, 1.7, 2.7)), gone);
    // and it steps back when the load comes up to it on the water, so that nothing burns
    const near = Math.min(1, Math.max(0, (level.tower.value - 2.2) / 2.2)) * (1 - gone); lamps[1].position.y += near * 1.9; lamps[1].position.z += near * 1.6; lamps[1].intensity = 30 - 9 * near + (go.homing > 0 ? -21 : 34) * gone; // out in the sea it needs more; the hall has lamps of its own
    const back = (1 - 0.6 * near) * (1 - 0.6 * show.act.smoke); u.uLampC.value[CHAMBER_HAZE].fromArray(LAMPS[CHAMBER_HAZE].c).multiplyScalar(back);
    gain.value[LIT.chamber] = 1 - 0.55 * near; post['final'].uniforms.uHaze.value[CHAMBER_HAZE] = LAMPS[CHAMBER_HAZE].haze * (1 - 0.85 * near);
    ride(go.leaving > 0 || go.homing > 0);
    aim(false, dt);
    if (go.shake.x || go.shake.y) { camera.position.add(go.shake); camera.updateMatrixWorld(true); }
    cast.fx.uPx.value = canvas.height * 0.5 * camera.projectionMatrix.elements[5];
    warm = Math.max(0, warm - dt * 1.15); alarm = Math.max(0, alarm - dt * 1.7);
    if (chosen > 0) { chosen -= dt; if (chosen <= 0) marks.clearAll(); }
    marks.uGlow.value = calm ? 1 : 0.82 + 0.18 * Math.sin(time * 5);
    operators?.update(dt, show.cue(), calm);
    if (load === 'divers') { const f = show.fault; divers?.update(dt, f === 'cold' ? show.faultTime : -1, f === 'smoke' ? Math.min(1, Math.max(0, (show.faultTime - 3) * 2)) : 0, show.warmth, calm); }
    if (show.arrived()) react('win');
    post.look.warm = 0.5 * Math.sin(Math.min(1, warm) * Math.PI) * (calm ? 0.5 : 1);
    post.look.alarm = 0.8 * Math.max(Math.sin(Math.min(1, alarm) * Math.PI), 0.3 * show.act.alarm) * (calm ? 0.6 : 1);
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
    setReducedMotion(on: boolean) { calm = view.calm = on; seaCalm.value = +on; cast.fx.calm(on); dirty = true; },
    setPaused(on: boolean) { paused = on; dirty = true; },
    /** How this case is fitted out: what the gauge and the lamp are for. */
    setPlant(p: Plant) {
      view.release();
      load = p.load; show.setPlant(p); rings.visible = load === 'cargo';
      objects.load = load === 'cargo' ? crates.group : load === 'divers' ? cabin : craft;
      if (load === 'divers') board();
      const l = startOf(p); show.setMoment({ lock: l, water: l.water, air: l.air, running: [], hand: null, told: [], done: [] }); dirty = true;
    },
    /** One instant of the reel (momentAt): the whole machine goes there. */
    setMoment(m: Moment) { const went = !show.fault && !!m.fault; if (went) view.release(); /* an accident is there to be seen */ show.setMoment(m); dirty = true; },
    /** Seconds since the accident of this reel began, or since the load set off; -1 if neither. */
    get since() { return show.fault ? show.faultTime : Math.max(show.leaving, show.coming); },
    /** Names of what is under a point of the canvas (CSS pixels), from near to far. */
    pick(x: number, y: number) {
      const ray = new THREE.Raycaster(), hits: { n: string; d: number }[] = [];
      ray.setFromCamera(new THREE.Vector2((x / frame.width) * 2 - 1, 1 - (y / frame.height) * 2), camera);
      for (const n of NAMES) {
        const o = objects[n];
        if (!o || !o.visible || (n === 'craft' && objects.load !== craft) || (n === 'hook' && !hook.visible)) continue;
        if (n === 'net') box.setFromCenterAndSize(V.set(12, SEA_Y - 1.2, -2.3), P.set(5, 3.2, 3)); else if (n === 'inner' || n === 'outer') box.setFromObject(o).expandByPoint(V.set(...atGate(n, 0, GATE.sill, 0))); // the opening and its leaf, wherever it is
        else { box.setFromObject(o); box.expandByScalar(n === 'load' || n === 'craft' ? 0 : 0.18); }
        const at = ray.ray.intersectBox(box, V); if (at) hits.push({ n, d: at.distanceTo(ray.ray.origin) + (n === 'inner' || n === 'outer' ? 0 : -2.5) });
      }
      return hits.sort((p, q) => p.d - q.d).map((h) => h.n);
    },
    resize, setFocus, hands,
    get focus() { return focus; },
    /** Where the label of an object goes, in CSS pixels of the canvas. */
    project(name: string | THREE.Vector3) {
      const p = typeof name === 'string' ? pointOf(name, V) : V.copy(name);
      if (!p) return null;
      p.project(camera);
      return { x: (p.x * 0.5 + 0.5) * frame.width, y: (0.5 - p.y * 0.5) * frame.height, visible: Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1 };
    },
    highlight, react, render,
    /** Moves everything on without drawing: to skip, or to take stills. */
    advance(dt: number) { for (let left = dt; left > 1e-4 && ready; left -= 1 / 30) step(Math.min(left, 1 / 30)); dirty = true; },
    stats: () => ({ tier, scale: governor.scale, size: [canvas.width, canvas.height], calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ...renderer.info.memory, programs: renderer.info.programs?.length ?? 0 }),
    dispose() {
      disposed = true;
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      cast.fx.dispose(); marks.dispose(); post.dispose(); env.dispose(); kit?.dispose(); chains.dispose(); pilots.dispose();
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
