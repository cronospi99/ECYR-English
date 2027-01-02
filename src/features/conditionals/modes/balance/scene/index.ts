/* The Ballast Room, ready to be driven by the game: it is told what there is on the pans, what the scale shows and where each
   piece goes, and it moves everything there. Same shape of API as the other maps. No React here. */
import * as THREE from 'three';
import { loadPeople, type Person } from '../../../people';
import { Governor, type Quality, type SceneReaction, type Tier } from '../../../scene';
import { Builder } from '../../../scene/builder';
import { Shot, applyShot, shapeOf, solveShot, type Frame } from '../../../scene/camera';
import { MapView, handsOf, sameFrame } from '../../../scene/orbit';
import { createMarks } from '../../../scene/marks';
import { createEnvironment, glowMaterial, lightPerson, loadTextures, type Uniforms } from '../../../scene/materials';
import { Post } from '../../../scene/post';
import { assemble } from '../../../scene/props';
import { seaCalm, seaMaterial } from '../../../scene/sea';
import { glassMaterial } from '../../../scene-lift/water';
import { buildHandwheel } from '../../../scene-lock/moving';
import { sheet } from '../../../scene/builder';
import { BRONZE, IRON } from '../../../scene/kit';
import { along, turned } from '../../../vault/solids';
import { caseOf, type Case } from '../cases';
import { Beam, DIVE, Dive, LASTS, type Fate } from '../physics/motion';
import type { Loading, PieceId, PlaceId } from '../room';
import { ROOM, freeArea, look, room, type Focus } from './camera';
import { buildHall, buildScale } from './hall';
import { CEILING, COUNTER, CREW, CREW_SIZE, LAMPS, LIT, SCALE, SIDE, SUB, TANK, TRIAL, WALL, berthSpot, berths, counterSpot, panSpot, reachOf, sizeOfPiece, spots, type Berth } from './layout';
import { createRoomMats, createRoomUniforms } from './materials';
import { bolt } from './solids';
import { createFx } from './fx';
import { Links, type Run } from './links';
import { buildPiece } from './pieces';
import { Puppet, skinnedGlow } from './puppet';
import { SHEAVE, YOKE, buildBlock, buildEye, buildFrame, buildSheave, buildSub, buildTray, buildTrolley, corners, hoistOf } from './rig';
import { SHAFT, buildBeam, buildCounter, buildNeedle, buildPan, buildTrial, buildWheels, needleOf, slings, trainOf } from './scale';
import { bedAt } from './tank';
import { createTankWater, tankFace, tankMaterial, tankTop } from './water';

interface Preset { fine: boolean; dpr: number; pixels: number; shadow: number; refract: boolean; mips: number; lamps: number; life: number }
const TIERS: Record<Tier, Preset> = {
  low: { fine: false, dpr: 1.25, pixels: 0.8e6, shadow: 1024, refract: false, mips: 3, lamps: 3, life: 0.45 },
  medium: { fine: true, dpr: 1.5, pixels: 1.6e6, shadow: 1536, refract: true, mips: 4, lamps: 5, life: 1 },
  high: { fine: true, dpr: 2, pixels: 3e6, shadow: 2048, refract: true, mips: 5, lamps: 5, life: 1 },
};
const ORDER: Tier[] = ['low', 'medium', 'high'];
/** What the room has to show. */
export interface Scene0 {
  mode: 'bench' | 'load';
  left: readonly PieceId[]; right: readonly PieceId[];
  long?: boolean;
  /** The pieces of `left` are on a shelf of the frame, not on the scale. */
  trial?: PlaceId | null;
  /** -1..1 once it has been weighed; the clamp holds the beam until then. */
  lean: number | null;
  /** What the gauge of the shelf says. */
  gauge?: 'yes' | 'no' | null;
  loading: Loading;
  lit?: PlaceId | null;
}
const IDLE: Scene0 = { mode: 'bench', left: [], right: [], lean: null, loading: {} };
export interface BallastOptions { quality?: Quality; reducedMotion?: boolean; onReady?: () => void; onBeam?: () => void }
interface Item { id: PieceId; o: THREE.Group; from: THREE.Vector3; seat: string; t: number; to: THREE.Vector3; now: THREE.Vector3 }

export function createBallastScene(canvas: HTMLCanvasElement, { quality = 'auto', reducedMotion = false, onReady }: BallastOptions = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.info.autoReset = false; renderer.setClearColor(0x000000, 1);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), u = createRoomUniforms(), w = createTankWater(), gain = { value: [1, 1, 1, 1, 1, 1, 1, 0.05] };
  const mats = createRoomMats(u, glowMaterial(u, gain)), glowing = skinnedGlow(u, gain), marks = createMarks(u.uTime), governor = new Governor();
  let auto = quality === 'auto', tier: Tier = quality === 'auto' ? 'medium' : quality, T = TIERS[tier];

  // ---------------------------------------------------------------- the place
  const hall = assemble(buildHall(T.fine), mats); hall.name = 'hall';
  const city = new THREE.Mesh(new THREE.PlaneGeometry(SIDE * 2, CEILING), cityMaterial(u, T.fine));
  city.position.set(0, CEILING / 2, WALL - 0.5);
  const needle = buildNeedle(mats), sub = buildSub(mats, T.fine), wheels = buildWheels(mats, T.fine), eye = buildEye(u), cart = new THREE.Group(), pans = new THREE.Group(), lever = new THREE.Group();
  needle.position.set(SCALE.x, SCALE.dial, SCALE.z + 0.15);
  wheels.position.set(SCALE.x, SHAFT, SCALE.z); sub.add(eye);
  let links = new Links(mats, T.fine, 620), life = createFx(u, T.life, seaCalm, w.uStir); scene.add(hall, city, needle, wheels, sub, links.mesh, life.group, cart, lever);
  // the lever of the props: a wheel on a stand, where the one of the crew is
  const wheel = new THREE.Group(); wheel.position.set(0, 1.02, 0.34); wheel.scale.setScalar(0.4); lever.position.set(1.95, 0, 1.75); lever.name = 'lever';
  function buildLever(fine: boolean) {
    for (const o of [...lever.children, ...wheel.children]) if (o !== wheel) clear(o); wheel.add(...buildHandwheel(mats, fine).children); const b = new Builder(fine), n = fine ? 18 : 10;
    b.add('metal', along('y', turned([[0.34, 0], [0.34, 0.06], [0.28, 0.09], [0.28, 0.14], [0.14, 0.2], [0.1, 0.3], [0.085, 0.82], [0.14, 0.88], [0.14, 0.94], [0.17, 0.96], [0.17, 1.12], [0.1, 1.17], [0, 1.19]], n, 0.012)), { color: [0.66, 0.40, 0.145], kind: -0.1 }); b.add('metal', turned([[0.1, 0], [0.1, 0.18], [0, 0.2]], 12, 0.01), { at: [0, 1.02, 0.08], color: IRON });
    for (let k = 0; k < 6; k++) bolt(b, 'metal', [Math.cos(k * 1.047) * 0.31, 0.065, Math.sin(k * 1.047) * 0.31], [0, 1, 0], 0.028, BRONZE); lever.add(wheel, ...assemble(b, mats).children);
  }
  // lamps of the gauge of the shelves
  const lamp0 = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 10), new THREE.MeshBasicMaterial()), CALM = new THREE.Color(0.16, 0.12, 0.05), YES = new THREE.Color(0.08, 2.4, 0.8), NO = new THREE.Color(2.6, 0.16, 0.06); lamp0.visible = false; scene.add(lamp0);
  const top = new THREE.Mesh(tankTop()), front = new THREE.Mesh(tankFace()), pane = new THREE.Mesh(tankPane());
  [top, front, pane].forEach((m, i) => { m.layers.set(1); m.renderOrder = i; m.frustumCulled = false; m.userData.skin = true; scene.add(m); });
  pane.renderOrder = 5;

  // ---------------------------------------------------------------- lights
  const key = new THREE.DirectionalLight(new THREE.Color(0.80, 0.93, 0.84), 1.0); key.position.copy(u.uMoon.value).multiplyScalar(30).add(new THREE.Vector3(1, 4, 0)); key.target.position.set(1, 4, 0); key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 6, far: 54 }); key.shadow.bias = -0.0006;
  const fill = new THREE.DirectionalLight(new THREE.Color(1, 0.9, 0.74), 0.36); fill.position.set(-3, 9, 24);
  const lamp = (x: number, y: number, z: number, c: [number, number, number], power: number, far: number) => { const l = new THREE.PointLight(new THREE.Color(...c), power, far, 2); l.position.set(x, y, z); return l; }, WARM: [number, number, number] = [1, 0.58, 0.24];
  const lamps = [lamp(-7.9, 7.9, 1.2, WARM, 42, 14), lamp(-2.1, 7.9, 1.2, WARM, 42, 14), lamp(12.5, 10, 10, [1, 0.74, 0.46], 112, 24), lamp(7, 3.4, -0.6, [0.42, 0.95, 0.80], 46, 11), lamp(-9.4, 3.9, -2.6, WARM, 30, 11)];
  scene.add(key, key.target, fill, ...lamps); scene.traverse((o) => { if ((o as THREE.Light).isLight) o.layers.enableAll(); }); scene.environmentIntensity = 0.44;
  let env = createEnvironment(renderer); scene.environment = env.texture;

  // ---------------------------------------------------------------- state
  const V = new THREE.Vector3(), A = new THREE.Vector3(), beam0 = new Beam(), dive = new Dive();
  let post: Post, frame: Frame = { width: canvas.clientWidth || 960, height: canvas.clientHeight || 540 };
  let time = 40, last = 0, paused = false, dirty = true, ready = false, lost = false, disposed = false, calm = reducedMotion, warm = 0, alarm = 0, chosen = 0, cartX: number = SCALE.x, turned0 = 0, splash = false;
  let c: Case | null = null, show: Scene0 = IDLE, list: Berth[] = [], items: Item[] = [], onEnd: (() => void) | null = null, sunk: PlaceId | null = null, flat = false;
  /** What belongs to the case: scale, trays, counter, pieces. Built again when the case or the detail changes. */
  let own = new THREE.Group(), beam = new THREE.Group(), hang: { o: THREE.Group; at: number; held: ReturnType<typeof slings> }[] = [], trays: { id: PlaceId; o: THREE.Group; q: Berth }[] = [], sheaves: THREE.Group[] = [], puppets: Puppet[] = [];
  seaCalm.value = +calm; sub.add(pans);
  const objects: Record<string, THREE.Object3D> = { sub, lever, needle };

  function clear(g: THREE.Object3D) { g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !m.userData.skin) m.geometry.dispose(); }); g.removeFromParent(); }
  function build() {
    if (!c) return;
    marks.clearAll(); const fine = T.fine, reach = reachOf(c), long = !!c.room.longArm, kind = c.id === 'odd' ? 'crate' : 'barrel', width = Math.max(4.6, Math.abs(counterSpot(c, c.room.pieces[0])[0]) * 2 + 1.0);
    for (const p of puppets) p.dispose(); puppets = []; buildLever(fine);
    clear(own); own = new THREE.Group(); scene.add(own); clear(pans); pans.clear(); sub.add(pans); for (const o of [...cart.children]) clear(o);
    const column = assemble(buildScale(fine, c.room.dial === 'colours'), mats); column.position.set(SCALE.x, 0, SCALE.z); own.add(column);
    beam = buildBeam(mats, fine, reach, long); beam.position.set(SCALE.x, SCALE.pivot, SCALE.z); own.add(beam);
    const r = long ? 0.92 : c.room.pan > 2 ? SCALE.pan : 1.02; hang = [[-reach, r], [reach, r], ...(long ? [[reach * 2, 0.62]] : [])].map(([at, q], i) => ({ o: buildPan(mats, fine, q, SCALE.drop, i ? (i > 1 ? [1.3, 0.5, 0.06] : [0.9, 0.62, 0.2]) : [0.9, 0.62, 0.2]), at, held: slings(q, SCALE.drop) })); own.add(...hang.map((h) => h.o));
    const most = Object.fromEntries(c.room.places.flatMap((p) => (c!.room.trial && (p.most ?? p.least) ? [[p.id, `${(p.most ?? p.least)! * 10}`]] : []))); if (c.room.trial) { const t = buildTrial(mats, fine, most); t.position.set(TRIAL.x, 0, TRIAL.z); own.add(t); objects.trial = t; }
    lamp0.visible = !!c.room.trial;
    list = berths(c); pans.add(buildFrame(mats, fine, list)); trays = list.map((q) => { const o = buildTray(mats, fine, q.w, most[q.id]); o.position.set(q.x, q.y, q.z); o.name = `at-${q.id}`; o.userData.anchor = new THREE.Vector3(0, 0.2, 0.6); pans.add(o); objects[`at-${q.id}`] = o; return { id: q.id, o, q }; });
    const roof = c.room.places.some((p) => p.part === 'shelf'), hoist = hoistOf(roof); if (!roof) pans.add(buildBlock(mats, fine));
    const trolley = buildTrolley(mats, fine, hoist.x + SHEAVE); trolley.position.set(SUB.x, HOIST, SUB.z + hoist.z); own.add(trolley); sheaves = [-1, 1].map((e) => { const o = buildSheave(mats, fine); o.position.set(SUB.x + e * (hoist.x + SHEAVE), HOIST, SUB.z + hoist.z); own.add(o); return o; });
    cart.add(buildCounter(mats, fine, width));
    const old = new Map(items.map((i) => [i.id, i])); items.forEach((i) => clear(i.o));
    items = c.room.pieces.map((id) => { const o = buildPiece(mats, fine, id, kind), was = old.get(id); scene.add(o); objects[id] = o; return { id, o, from: new THREE.Vector3(), seat: was?.seat ?? '', t: 1, to: new THREE.Vector3(), now: was?.now ?? new THREE.Vector3() }; });
    for (const i of items) o3(i.o, (m) => { m.castShadow = fine && m.name !== 'trim'; }); // low: the soft shade on the floor is enough
    for (const t of trays) o3(t.o, (m) => { m.castShadow = fine && m.name === 'wood'; }); for (const o of [needle, wheels, wheel, trolley, ...sheaves, ...(fine ? [] : [cart])]) o3(o, (m) => { m.castShadow = false; });
    if (!fine) for (const o of [sub, beam!]) o3(o, (m) => { m.castShadow = false; });
    puppets = [new Puppet([own, needle, wheels, lever, cart, ...items.map((i) => i.o)], mats, glowing), new Puppet([sub], mats, glowing, AROUND)]; scene.add(...puppets.map((p) => p.group));
    dirty = true;
  }
  const o3 = (o: THREE.Object3D, f: (m: THREE.Mesh) => void) => o.traverse((m) => { if ((m as THREE.Mesh).isMesh && !m.userData.skin && m.name !== 'glow') f(m as THREE.Mesh); });

  // ---------------------------------------------------------------- quality
  /** Other meshes for the same thing, when the detail changes. */
  const refill = (to: THREE.Object3D, fresh: THREE.Object3D, old = [...to.children]) => { old.forEach(clear); to.add(...fresh.children); };
  let built = T.fine;
  function applyTier(next: Tier) {
    tier = next; T = TIERS[tier]; const fine = T.fine;
    if (built !== fine) { marks.clearAll(); refill(hall, assemble(buildHall(fine), mats)); refill(sub, buildSub(mats, fine), sub.children.filter((o) => o !== eye && o !== pans)); refill(wheels, buildWheels(mats, fine)); links.dispose(); links = new Links(mats, fine, 620); scene.add(links.mesh); (city.material as THREE.Material).dispose(); city.material = cityMaterial(u, fine); built = fine; build(); dropFx(); life = createFx(u, T.life, seaCalm, w.uStir); life.still(calm); scene.add(life.group); }
    post?.dispose(); post = new Post(renderer, u, T.mips, T.refract, fine); post['final'].uniforms.uHaze.value = LAMPS.map((l) => l.haze);
    for (const [m, face] of [[top, false], [front, true]] as const) { (m.material as THREE.Material).dispose(); m.material = tankMaterial(u, w, face, T.refract); } (pane.material as THREE.Material).dispose(); pane.material = glassMaterial(u, fine);
    lamps.forEach((l, i) => { l.visible = i < T.lamps; }); for (const p of crew) p.setLod(fine ? 0 : 1);
    key.shadow.mapSize.setScalar(T.shadow); key.shadow.normalBias = 110 / T.shadow; key.shadow.map?.dispose(); key.shadow.map = null;
    resize(frame);
  }
  function dropFx() { life.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); }); life.group.removeFromParent(); }
  const crew: Person[] = []; let kit: Awaited<ReturnType<typeof loadPeople>> | null = null;
  const people = loadPeople(renderer, { lite: !T.fine }).then((k) => {
    if (disposed) { k.dispose(); return; }
    kit = k; CREW.forEach(([x, y, z, a, who], i) => { const p = k.create(who, i); p.root.position.set(x, y, z); p.root.rotation.y = a; p.root.scale.multiplyScalar(CREW_SIZE); lightPerson(p.root); p.setLod(T.fine ? 0 : 1); scene.add(p.root); crew.push(p); }); dirty = true;
  });

  // ---------------------------------------------------------------- lens
  const shot = new Shot(), from = new Shot(), to = new Shot(); let focus: string = 'all', travel = 1;
  const fit = () => { const reach = c ? reachOf(c) : SCALE.reach, long = !!c?.room.longArm, n = c ? Math.abs(counterSpot(c, c.room.pieces[0])[0]) + 0.5 : 3.6; return { left: reach + 1.25, right: (long ? reach * 2 + 0.7 : reach + 1.25), counter: n, boom: !!c?.room.boom, roof: !!c?.room.places.some((p) => p.part === 'shelf') }; };
  const solve = () => solveShot({ ...frame, safe: freeArea(frame) }, look(focus, frame, fit(), (n) => pointOf(n, V)), to);
  const view = new MapView(), widest = new Shot(), hands = handsOf(view, () => { dirty = true; });
  view.close = 2.4; // small things to look at
  function aim(cut = false, dt = 0) { if (cut) solve(); travel = cut ? 1 : Math.min(1, travel + dt / 0.8); if (travel >= 1) shot.copy(to); else shot.mix(from, to, travel * travel * (3 - 2 * travel)); applyShot(camera, view.over(shot, cut ? 0 : dt), frame); }
  function setFocus(name: Focus | string, now = false) { if (name === focus && !now) return; focus = name; view.release(); from.copy(shot); solve(); travel = 0; dirty = true; if (now || calm || paused) aim(true); }
  function resize(f: Frame) {
    if (f !== frame && sameFrame(f, frame)) return;
    frame = f; view.wide(f, solveShot({ width: f.width, height: f.height }, room(f), widest), ROOM); const area = f.width * f.height, dpr = Math.min(window.devicePixelRatio || 1, T.dpr, Math.sqrt(T.pixels / area)) * (auto ? governor.scale : 1);
    renderer.setPixelRatio(1); renderer.setSize(Math.max(2, Math.round(f.width * dpr)), Math.max(2, Math.round(f.height * dpr)), false); post.setSize(canvas.width, canvas.height); w.uScreen.value.set(canvas.width, canvas.height); aim(true); life.uPx.value = canvas.height * 0.5 * camera.projectionMatrix.elements[5];
    const shape = shapeOf(f.width, f.height); post.look.vignette = shape === 'wide' ? 0.45 : 0.2; post.look.exposure = shape === 'short' ? 0.8 : 0.74; dirty = true;
  }

  // ---------------------------------------------------------------- where each piece is
  function seatOf(id: PieceId): string {
    if (show.mode === 'load') return show.loading[id] && list.some((b) => b.id === show.loading[id]) ? `at:${show.loading[id]}` : 'cart';
    const l = show.left.indexOf(id), r = show.right.indexOf(id);
    if (show.trial && l >= 0) return `try:${show.trial}`; if (l >= 0) return 'left'; if (r >= 0) return show.long ? 'long' : 'right'; return 'cart';
  }
  function spotOf(id: PieceId, seat: string, out: THREE.Vector3) {
    if (seat === 'cart') { const [x, y, z] = counterSpot(c!, id); return out.set(cartX + x, y, z); }
    if (seat.startsWith('try:')) { const k = show.left.indexOf(id), [x] = spots(Math.max(1, show.left.length), 2, 0.9)[Math.max(0, k)]; return out.set(TRIAL.x + x, TRIAL[seat.slice(4) as 'top'] ?? 0, TRIAL.z + 0.1); }
    if (seat.startsWith('at:')) { const s = berthSpot(c!, list, show.loading, id) ?? [0, 0, 0]; out.set(...s); if (sunk === seat.slice(3) && dive.fold > 0) { const f = dive.fold, t = Math.min(1, Math.max(0, dive.t - 0.7) / 1.1), dir = dive.side; out.x += dir * (f * 0.5 + t * 1.5); out.y -= f * 0.25 + t * t * 2.6; if (dive.t > 2.4) out.y = Math.max(out.y, -6); out.applyAxisAngle(Z, -sub.rotation.z * 0); } return out.applyAxisAngle(Z, sub.rotation.z).add(sub.position); }
    const side = seat === 'left' ? 0 : seat === 'right' ? 1 : 2, g = side ? show.right : show.left, [x, y, z] = panSpot(Math.max(0, g.indexOf(id)), g.length); return out.copy(hang[side].o.position).add(A.set(x * (c!.room.longArm ? 0.85 : 1), y - SCALE.drop, z));
  }
  const Z = new THREE.Vector3(0, 0, 1);

  function pointOf(name: string, out: THREE.Vector3) { const o = objects[name]; if (!o) return null; o.updateWorldMatrix(true, false); const a = o.userData.anchor as THREE.Vector3 | undefined; return a ? out.copy(a).applyMatrix4(o.matrixWorld) : out.setFromMatrixPosition(o.matrixWorld); }
  function highlight(name: string | readonly string[] | null) { marks.clearAll(); for (const n of typeof name === 'string' ? [name] : name ?? []) if (objects[n]) marks.outline(n, objects[n]); dirty = true; }
  function react(event: SceneReaction, target?: string) {
    dirty = true;
    if (event === 'success') { warm = 1; if (target) { highlight(target); chosen = 1.1; } } if (event === 'select' && target) { highlight(target); chosen = 0.45; }
    if (event === 'error') { alarm = 1; for (const p of crew) p.play('idle'); } if (event === 'win') for (const p of crew) p.play('cheer', { onEnd: () => p.play('idle') });
  }

  // ---------------------------------------------------------------- frame
  const runs: Run[] = [], ends: THREE.Vector3[] = [], end = (k: number) => (ends[k] ??= new THREE.Vector3());
  /** Every chain from where it hangs to what it holds. */
  function lay() {
    let n = 0; runs.length = 0; const run = (s: number, sag = 0) => { const a = end(n++), b = end(n++); runs.push({ a, b, s, sag }); return [a, b] as const; };
    for (const h of hang) { h.o.updateMatrix(); for (const [p, q] of h.held) { const [a, b] = run(0.8); a.copy(p).applyMatrix4(h.o.matrix); b.copy(q).applyMatrix4(h.o.matrix); } }
    sub.updateMatrix(); const roof = fit().roof, k = hoistOf(roof);
    for (const t of trays) if (t.q.x) { t.o.updateMatrix(); for (const q of corners(t.q.w)) { if (sunk === t.id && dive.fold > 0.05 && Math.sign(q.x) === dive.side) continue; const [a, b] = run(0.8); a.set(t.q.x + q.x, YOKE.y - 0.1, YOKE.z + (q.z > 0 ? 0.09 : 0)).applyMatrix4(sub.matrix); b.copy(q).applyMatrix4(t.o.matrix).applyMatrix4(sub.matrix); } }
    if (!roof) for (const e of [-1, 1]) { const [a, b] = run(1.05); a.set(e * 0.04, k.y - 0.36, k.z).applyMatrix4(sub.matrix); b.set(e * 1.0, YOKE.y + 0.12, YOKE.z).applyMatrix4(sub.matrix); }
    for (const e of [-1, 1]) { const [a, b] = run(1.15); a.set(SUB.x + e * k.x, HOIST, SUB.z + k.z); b.set(e * k.x, k.y, k.z).applyMatrix4(sub.matrix); } sheaves.forEach((o, i) => { o.rotation.z = (i ? -1 : 1) * ((DIVE.hold - sub.position.y) / SHEAVE); });
    for (const [x, dx, dz] of MOORINGS) { const [a, b] = run(1.1, 0.12); a.set(x, 0.82, TANK.z0 + 0.36); b.set(x + dx, bedAt(x + dx, TANK.z0 + 0.36 + dz) + 0.05, TANK.z0 + 0.36 + dz); }
    links.set(runs);
  }
  function put(dt: number) {
    const angle = beam0.step(dt), s = Math.sin(angle), k = Math.cos(angle); beam.rotation.z = -angle;
    hang.forEach((h) => { h.o.position.set(SCALE.x + h.at * k - 0.27 * s, SCALE.pivot - h.at * s - 0.27 * k, SCALE.z); h.o.rotation.z = calm ? 0 : -beam0.speed * 0.10; });
    needle.rotation.z = -needleOf(angle / 0.2); wheels.rotation.z = trainOf(-needle.rotation.z);
    const goal = show.mode === 'load' && !dive.running && !dive.done ? TANK.x : SCALE.x; cartX += (goal - cartX) * (flat ? 1 : 1 - Math.exp(-dt * 3.2)); cart.position.set(cartX, 0, COUNTER.z);
    const was = dive.y; dive.step(dt); sub.position.set(SUB.x, dive.y + (calm || dive.running ? 0 : Math.sin(time * 0.8) * 0.012), SUB.z); sub.rotation.z = -dive.roll;
    for (const t of trays) { const f = sunk === t.id ? dive.fold : 0; t.o.rotation.z = -f * 0.55 * dive.side; t.o.position.y = t.q.y - f * 0.18; }
    if (!splash && was > DIVE.water + 1.0 && dive.y <= DIVE.water + 1.0) { splash = true; w.uRing.value.set(SUB.x, SUB.z, 0, 1); } w.uRing.value.z += dt; w.uStir.value += ((dive.running ? Math.min(1, Math.abs(dive.vy) * 0.9 + 0.25) : 0) - w.uStir.value) * (1 - Math.exp(-dt * 2.4));
    lay(); turned0 += ((dive.t >= 0 ? 5 : 0) - turned0) * (1 - Math.exp(-dt * 3)); wheel.rotation.z = turned0;
    for (const i of items) {
      const seat = seatOf(i.id); if (seat !== i.seat) { const first = !i.seat; i.from.copy(i.now); i.seat = seat; i.t = first || flat ? 1 : 0; }
      spotOf(i.id, seat, i.to); i.t = Math.min(1, i.t + dt / 0.5);
      if (i.t >= 1) i.now.copy(i.to); else { const q = i.t * i.t * (3 - 2 * i.t); i.now.lerpVectors(i.from, i.to, q); i.now.y += Math.sin(q * Math.PI) * (0.5 + 0.06 * i.from.distanceTo(i.to)); i.now.z += Math.sin(q * Math.PI) * 0.5; }
      i.o.position.copy(i.now); i.o.rotation.z = i.seat.startsWith('at:') && i.t >= 1 ? sub.rotation.z + (sunk === i.seat.slice(3) ? -dive.fold * 0.8 * dive.side : 0) : 0;
    }
    if (c?.room.trial) { const y = show.trial ? TRIAL[show.trial as 'top'] ?? TRIAL.middle : TRIAL.middle; lamp0.position.set(TRIAL.x + TRIAL.width / 2 + 0.16, y - 0.2, TRIAL.z + 0.5); (lamp0.material as THREE.MeshBasicMaterial).color.copy(show.trial ? (show.gauge === 'yes' ? YES : show.gauge === 'no' ? NO : CALM) : CALM); }
    if (dive.done && onEnd) { const f = onEnd; onEnd = null; f(); }
    aim(false, dt); flat = false;
  }
  function step(dt: number, clock?: number) {
    time = clock ?? (time + dt) % 600; put(dt); u.uTime.value = time; warm = Math.max(0, warm - dt * 1.15); alarm = Math.max(0, alarm - dt * 1.7); if (chosen > 0) { chosen -= dt; if (chosen <= 0) marks.clearAll(); }
    marks.uGlow.value = calm ? 1 : 0.82 + 0.18 * Math.sin(time * 5); gain.value[LIT.tank] = 0.8 + 0.5 * w.uStir.value; gain.value[LIT.craft] = dive.t >= 0 ? 1 : 0.5; for (const p of crew) p.update(dt);
    post.look.warm = 0.5 * Math.sin(Math.min(1, warm) * Math.PI) * (calm ? 0.5 : 1); post.look.alarm = 0.8 * Math.sin(Math.min(1, alarm) * Math.PI) * (calm ? 0.6 : 1);
  }
  function draw() {
    renderer.info.reset(); renderer.shadowMap.needsUpdate = true; camera.layers.set(0); renderer.setRenderTarget(post.main); renderer.clear(); renderer.render(scene, camera); post.takeGrab(camera); w.uGrab.value = post.grab?.texture ?? null;
    camera.layers.set(1); renderer.setRenderTarget(post.main); renderer.render(scene, camera); post.finish(camera);
  }
  function render(dt: number, clock?: number) {
    if (disposed || lost || !ready || document.hidden || (paused && !dirty)) { last = 0; return false; }
    const now = performance.now();
    if (auto && !paused && last) { const before = governor.scale, move = governor.frame(now - last); if (move < 0 && tier !== 'low') { governor.reset(); applyTier(ORDER[ORDER.indexOf(tier) - 1]); } else if (governor.scale !== before) resize(frame); }
    last = paused ? 0 : now; step(paused ? 0 : Math.min(dt, 0.1), clock); draw(); dirty = false; return true;
  }
  const onLost = (e: Event) => { e.preventDefault(); lost = true; }, onRestored = () => { lost = false; env.dispose(); env = createEnvironment(renderer); scene.environment = env.texture; dirty = true; };
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onRestored);

  applyTier(tier);
  let textures: THREE.Texture[] = [];
  const loading = Promise.all([people, loadTextures(u, Math.min(8, renderer.capabilities.getMaxAnisotropy())).then((t) => { if (disposed) t.forEach((x) => x.dispose()); else textures = t; })]).then(() => { if (disposed) return; ready = true; dirty = true; onReady?.(); });

  return {
    scene, camera, renderer, objects, loading,
    get tier() { return tier; }, get time() { return time; }, get focus() { return focus; }, get diving() { return dive.running; },
    setQuality(q: Quality) { auto = q === 'auto'; governor.reset(); const next = auto ? tier : (q as Tier); if (next !== tier) applyTier(next); else resize(frame); },
    setReducedMotion(on: boolean) { calm = view.calm = on; seaCalm.value = +on; life.still(on); dirty = true; },
    setPaused(on: boolean) { paused = on; dirty = true; },
    /** Another case: its pieces, its scale and its trays. */
    setCase(id: string) { view.release(); c = caseOf(id); show = IDLE; items.forEach((i) => clear(i.o)); items = []; for (const k of Object.keys(objects)) if (!['sub', 'lever', 'needle'].includes(k)) delete objects[k]; dive.reset(); beam0.lean(0); beam0.rest(); cartX = SCALE.x; sunk = null; onEnd = null; build(); aim(true); flat = true; dirty = true; },
    /** What there is to see now. `now` = without travelling. */
    set(next: Scene0, now = false) {
      show = next; beam0.lean(next.trial ? 0 : next.lean ?? 0); if (now || calm) { beam0.rest(); flat = true; }
      if (next.mode === 'bench' && dive.t >= 0) { dive.reset(); splash = false; sunk = null; } dirty = true;
    },
    /** Lets the sub go. `side`: -1 left, 1 right. */
    dive(fate: Fate, { side = 1, place = null, onDone }: { side?: number; place?: PlaceId | null; onDone?: () => void } = {}) { view.release(); splash = false; sunk = fate === 'gives-way' ? place : null; dive.go(fate, side); onEnd = onDone ?? null; if (calm) dive.t = Math.max(0, LASTS[fate] - 1.9); dirty = true; },
    /** The sub back in its chains. */
    hoist() { dive.reset(); sunk = null; splash = false; onEnd = null; dirty = true; },
    resize, setFocus, hands,
    project(name: string | THREE.Vector3) { const p = typeof name === 'string' ? pointOf(name, V) : V.copy(name); if (!p) return null; p.project(camera); return { x: (p.x * 0.5 + 0.5) * frame.width, y: (0.5 - p.y * 0.5) * frame.height, visible: Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1 }; },
    /** The piece under a point of the canvas, in CSS pixels, with some room for a finger. */
    pick(x: number, y: number, room = 10): PieceId | null {
      let best: PieceId | null = null, d = 1e9; if (!c) return null;
      for (const i of items) { const [pw, ph] = sizeOfPiece(i.id); V.copy(i.now).setY(i.now.y + ph / 2).project(camera); const cx = (V.x * 0.5 + 0.5) * frame.width, cy = (0.5 - V.y * 0.5) * frame.height; A.copy(i.now).add(new THREE.Vector3(pw / 2, ph, 0)).project(camera); const hw = Math.abs((A.x * 0.5 + 0.5) * frame.width - cx) + room, hh = Math.abs((0.5 - A.y * 0.5) * frame.height - cy) + room, q = Math.hypot((x - cx) / hw, (y - cy) / hh); if (Math.abs(x - cx) < hw && Math.abs(y - cy) < hh && q < d) { d = q; best = i.id; } }
      return best;
    },
    highlight, react, render,
    /** Time goes by without drawing: for pictures and tests. */
    skip(seconds: number) { for (let t = 0; t < seconds; t += 1 / 30) step(1 / 30); dirty = true; },
    stats: () => ({ tier, scale: governor.scale, size: [canvas.width, canvas.height], calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ...renderer.info.memory, programs: renderer.info.programs?.length ?? 0 }),
    dispose() {
      disposed = true; canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onRestored); marks.dispose(); post.dispose(); env.dispose(); kit?.dispose(); for (const p of puppets) p.dispose(); links.dispose(); glowing.dispose(); textures.forEach((t) => t.dispose());
      const gone = new Set<{ dispose(): void }>(); scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) gone.add(m.geometry); if (m.material) for (const q of Array.isArray(m.material) ? m.material : [m.material]) gone.add(q); }); Object.values(mats).forEach((m) => gone.add(m)); gone.forEach((x) => x.dispose());
      key.shadow.map?.dispose(); key.dispose(); scene.clear(); renderer.renderLists.dispose(); renderer.dispose();
    },
  };
}
/** Axle of the trolley of the crane; where all of the sub is, on its way up and down; the chains of the back wall of the tank. */
const HOIST = 10.34, AROUND = new THREE.Sphere(new THREE.Vector3(SUB.x + 0.6, 6.4, SUB.z), 6.8), MOORINGS = [[4.7, 0.62, 0.5], [9.4, -0.5, 0.6]] as const;
/** The city stays behind the glass: the scale and the sub are the brightest things here. */
function cityMaterial(u: Uniforms, fine: boolean) { const m = seaMaterial(u, fine); m.fragmentShader = m.fragmentShader.replace(/}\s*$/, ' gl_FragColor.rgb *= 0.64; }'); return m; }
function tankPane() { const r = sheet(3, TANK.x0 + 0.1, TANK.x1 - 0.1, TANK.floor + 0.1, TANK.top, TANK.z1, 30), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(r.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(r.n, 3)); g.setIndex(r.i); return g; }
export type BallastScene = ReturnType<typeof createBallastScene>;
