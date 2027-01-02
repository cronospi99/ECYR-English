/* The Records Room, ready to be driven by the game: it is told who is in each booth, what is in the drawers and which cords are
   in, and it moves everything there. Same shape of API as the other maps. No React here. */
import * as THREE from 'three';
import { loadPeople, type Person } from '../../../people';
import { Governor, type Quality, type SceneReaction, type Tier } from '../../../scene';
import { Shot, applyShot, shapeOf, solveShot, type Frame } from '../../../scene/camera';
import { MapView, handsOf, sameFrame } from '../../../scene/orbit';
import { createMarks } from '../../../scene/marks';
import { createEnvironment, glowMaterial, loadTextures } from '../../../scene/materials';
import { Post } from '../../../scene/post';
import { assemble } from '../../../scene/props';
import { seaCalm, seaMaterial } from '../../../scene/sea';
import { indexOf, kindOf, type Who } from '../people';
import { ROOM, freeArea, look, room, type Focus } from './camera';
import { Cords, buildCapsule, buildCarriage, buildDesk, buildDrawer, buildKeys, buildLamp, buildPlate, buildPressWheel, buildRam, buildShutter } from './desk';
import { buildHall } from './hall';
import { BANK, BOOTH, CEILING, CELL, DESK, LAMP, LAMPS, LIT, PERSON_SIZE, PRESS, SIDE, WALL, drawerAt, isDrawer } from './layout';
import { buildSecond, createDust, createSigns, puffs } from './life';
import { boothGlass, createRoomMats, createRoomUniforms, lightWitness, pipeMaterial } from './materials';
import { pipeGeometry, runs } from './tubes';

interface Preset { fine: boolean; dpr: number; pixels: number; shadow: number; refract: boolean; mips: number; lamps: number }
const TIERS: Record<Tier, Preset> = {
  low: { fine: false, dpr: 1.25, pixels: 0.8e6, shadow: 1024, refract: false, mips: 3, lamps: 3 },
  medium: { fine: true, dpr: 1.5, pixels: 1.6e6, shadow: 1536, refract: false, mips: 4, lamps: 5 },
  high: { fine: true, dpr: 2, pixels: 3e6, shadow: 2048, refract: false, mips: 5, lamps: 5 },
};
const ORDER: Tier[] = ['low', 'medium', 'high'];
/** What the lamp of a booth says. `shut`: this person does not speak yet. */
export type Signal = 'shut' | 'open' | 'heard' | 'honest' | 'liar' | 'slow';
/** What the room has to show. */
export interface Room {
  /** Who is in each booth, from left to right. */
  who: readonly Who[];
  signals: readonly Signal[];
  /** The booth that is speaking now. */
  speaking: number | null;
  /** How many records there are in the drawers, and which ones are picked. */
  records: number; picked: readonly number[];
  /** Cords between booths. */
  cords: readonly (readonly [number, number])[];
  /** There is a plate in the typewriter. */
  plate: boolean;
}
const IDLE: Room = { who: [], signals: [], speaking: null, records: 0, picked: [], cords: [], plate: false };
const SIGNAL: Record<Signal, [number, number, number]> = { shut: [0.07, 0.05, 0.03], open: [1.5, 0.72, 0.2], heard: [0.5, 0.28, 0.1], honest: [0.06, 1.9, 0.62], liar: [2.5, 0.15, 0.06], slow: [2.6, 1.25, 0.08] };
export interface RecordsOptions { quality?: Quality; reducedMotion?: boolean; onReady?: () => void }
type Act = { k: 'file' | 'jam'; entry: number; side: -1 | 1; end: number; t: number; done?: () => void } | { k: 'seal' | 'dud'; t: number; done?: () => void };
const ease = (t: number) => { const q = Math.min(1, Math.max(0, t)); return q * q * (3 - 2 * q); };

export function createRecordsScene(canvas: HTMLCanvasElement, { quality = 'auto', reducedMotion = false, onReady }: RecordsOptions = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.info.autoReset = false; renderer.setClearColor(0x000000, 1);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), u = createRoomUniforms(), gain = { value: [1, 0.3, 0.3, 0.3, 1, 1, 0.3, 1] }, open = { value: [0, 0, 0, 0] }, booths = { value: [0.2, 0.2, 0.2, 0.2] }, pulse = { value: new THREE.Vector4(0, -50, 0, 0) };
  const mats = createRoomMats(u, glowMaterial(u, gain), booths), marks = createMarks(u.uTime), governor = new Governor();
  let auto = quality === 'auto', tier: Tier = quality === 'auto' ? 'medium' : quality, T = TIERS[tier];

  // ---------------------------------------------------------------- the place
  const city = new THREE.Mesh(new THREE.PlaneGeometry(SIDE * 2, CEILING), seaMaterial(u, T.fine)); const dim = () => { const m = city.material; m.fragmentShader = m.fragmentShader.replace(/}\s*$/, ' gl_FragColor.rgb *= 0.8; }'); }; dim(); city.position.set(0, CEILING / 2, WALL - 0.55);
  const hall = assemble(buildHall(T.fine), mats), pulley = new THREE.Group(), type = new THREE.Group(), press = new THREE.Group(); hall.name = 'hall'; pulley.position.set(LAMP.x, LAMP.hang, LAMP.z);
  const tx = DESK.type, tz = DESK.z - 0.05, top = DESK.y + 0.016; type.position.set(tx, top, tz); press.position.set(DESK.press, top, tz);
  interface Parts { desk: THREE.Group; keys: THREE.Group[]; carriage: THREE.Group; plate: THREE.Group; ram: THREE.Group; wheel: THREE.Group; capsule: THREE.Group; drawer: THREE.Group; lamp: THREE.Group; shutter: THREE.Group; cords: Cords }
  let P!: Parts;
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(CELL.w - 0.07, CELL.h - 0.07), new THREE.MeshBasicMaterial({ color: 0x050302 })); hole.visible = false;
  const pipes = new THREE.Mesh(pipeGeometry(T.fine), pipeMaterial(u, pulse)), flutes = new THREE.Mesh(glassGeometry(), boothGlass(u, open));
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.155, 20, 14), new THREE.MeshBasicMaterial(), 4), tags = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.29, 0.074), new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), BANK.cols * BANK.rows * 2), steam = puffs(), dust = createDust(u, 150), signs = createSigns(), second = buildSecond(mats);
  for (const [i, m] of [pipes, flutes, steam.mesh].entries()) { m.layers.set(1); m.renderOrder = [3, 1, 4][i]; m.frustumCulled = false; }
  { const M = new THREE.Matrix4(), K = new THREE.Color(0, 0, 0); BOOTH.xs.forEach((x, i) => { bulbs.setMatrixAt(i, M.makeTranslation(x, BOOTH.lampY, BOOTH.front + 0.24)); bulbs.setColorAt(i, K); }); for (let s = 0; s < 2; s++) for (let i = 0; i < BANK.cols; i++) for (let j = 0; j < BANK.rows; j++) { const k = (s * BANK.cols + i) * BANK.rows + j; tags.setMatrixAt(k, !isDrawer(s ? 1 : -1, i, j) ? M.makeScale(0, 0, 0) : M.makeTranslation((s ? 1 : -1) * (BANK.x0 + (i + 0.5) * CELL.w), BANK.y0 + (j + 0.5) * CELL.h + 0.095, BANK.z + 0.062)); tags.setColorAt(k, K); } bulbs.frustumCulled = tags.frustumCulled = false; }
  const tagOf = (entry: number) => { const [x, y] = drawerAt(entry), i = Math.floor((Math.abs(x) - BANK.x0) / CELL.w), j = Math.floor((y - BANK.y0) / CELL.h); return ((x > 0 ? 1 : 0) * BANK.cols + i) * BANK.rows + j; };
  scene.add(city, hall, pulley, type, press, hole, pipes, flutes, bulbs, tags, steam.mesh, dust.mesh, signs.room, second);
  const objects: Record<string, THREE.Object3D> = { type, press }; type.userData.anchor = new THREE.Vector3(0, 0.6, 0); press.userData.anchor = new THREE.Vector3(0, 0.8, 0);
  BOOTH.xs.forEach((x, i) => { const o = new THREE.Object3D(); o.position.set(x, BOOTH.sill + 0.2, BOOTH.front + 0.2); objects[`booth:${i}`] = o; scene.add(o); });
  const o3 = (o: THREE.Object3D, f: (m: THREE.Mesh) => void) => o.traverse((m) => { if ((m as THREE.Mesh).isMesh) f(m as THREE.Mesh); });
  const wipe = (g: THREE.Object3D) => { o3(g, (m) => m.geometry.dispose()); g.removeFromParent(); };
  function furnish() {
    marks.clearAll(); if (P) for (const g of [P.desk, ...P.keys, P.carriage, P.plate, P.ram, P.wheel, P.capsule, P.drawer, P.lamp, P.shutter, P.cords.group]) wipe(g);
    const f = T.fine; P = { desk: buildDesk(mats, f), keys: [buildKeys(mats, f, 0), buildKeys(mats, f, 1)], carriage: buildCarriage(mats, f), plate: buildPlate(mats), ram: buildRam(mats, f), wheel: buildPressWheel(mats, f), capsule: buildCapsule(mats, f), drawer: buildDrawer(mats, f), lamp: buildLamp(mats, f), shutter: buildShutter(mats, f), cords: new Cords(mats, f) };
    P.shutter.add(signs.closed()); type.add(...P.keys, P.carriage); P.carriage.add(P.plate); P.plate.position.set(0, 0.02, -0.085); P.plate.rotation.x = -0.16; P.carriage.position.set(0, 0.52, -0.25); press.add(P.ram, P.wheel); P.ram.position.set(0, PRESS.rest, 0); P.wheel.position.set(0, PRESS.wheel, 0); pulley.add(P.lamp); P.shutter.position.set(BOOTH.xs[3], 0, BOOTH.front + 0.02); P.shutter.visible = show.who.length === 3; P.capsule.visible = P.drawer.visible = false;
    scene.add(P.desk, P.capsule, P.drawer, P.shutter, P.cords.group); for (const o of [...P.keys, P.carriage, P.capsule, P.drawer, P.shutter, P.lamp, P.ram, P.wheel]) o3(o, (m) => { m.castShadow = false; }); o3(hall, (m) => { if (m.name === 'rope' || (!f && m.name === 'wood')) m.castShadow = false; }); o3(P.desk, (m) => { if (m.name === 'rope') m.castShadow = false; }); P.cords.set(show.cords, true);
  }

  // ---------------------------------------------------------------- lights
  const key = new THREE.DirectionalLight(new THREE.Color(0.80, 0.93, 0.84), 0.95); key.position.copy(u.uMoon.value).multiplyScalar(30).add(new THREE.Vector3(0, 4, 0)); key.target.position.set(0, 4, 0); key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -14.5, right: 14.5, top: 10, bottom: -10, near: 6, far: 54 }); key.shadow.bias = -0.0006;
  const fill = new THREE.DirectionalLight(new THREE.Color(1, 0.9, 0.74), 0.34); fill.position.set(-3, 8, 24);
  const lamp = (x: number, y: number, z: number, c: [number, number, number], power: number, far: number) => { const l = new THREE.PointLight(new THREE.Color(...c), power, far, 2); l.position.set(x, y, z); return l; }, WARM: [number, number, number] = [1, 0.6, 0.27];
  const swing = lamp(LAMP.x, LAMP.hang - LAMP.length - 0.5, LAMP.z, [1, 0.74, 0.42], 62, 12), voice = lamp(0, 2.9, -2.1, [1, 0.72, 0.4], 0, 6), lamps = [lamp(-7.9, 3.5, 1.5, WARM, 46, 13), lamp(7.9, 3.5, 1.5, WARM, 46, 13), swing, voice, lamp(0, 8.6, 4.2, WARM, 52, 16)];
  scene.add(key, key.target, fill, ...lamps); scene.traverse((o) => { if ((o as THREE.Light).isLight) o.layers.enableAll(); }); scene.environmentIntensity = 0.44; let env = createEnvironment(renderer); scene.environment = env.texture;

  // ---------------------------------------------------------------- state
  const V = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), K = new THREE.Color(), UP = new THREE.Vector3(0, 0, 1), HUE = new THREE.Color();
  const wayOf = (s: -1 | 1) => runs(s).c;
  let post: Post, frame: Frame = { width: canvas.clientWidth || 960, height: canvas.clientHeight || 540 }, show: Room = IDLE, act: Act | null = null, crew: (Person | null)[] = [], kit: Awaited<ReturnType<typeof loadPeople>> | null = null;
  let time = 40, last = 0, paused = false, dirty = true, ready = false, lost = false, disposed = false, calm = reducedMotion, warm = 0, alarm = 0, chosen = 0, shake = 0, struck = [0, 0], rise = 0, slide = 0, mail = 9, mailSide: -1 | 1 = 1, strokes = 0, wave = -1, flash = -1, kick = 0, say = 0;
  const glow = new Float32Array(tags.count), blink = [0, 0, 0, 0]; seaCalm.value = +calm; dust.mesh.visible = !calm;

  function people() {
    for (const p of crew) p?.dispose(); crew = []; if (!kit) return;
    crew = show.who.map((w, i) => { const p = kit!.create(kindOf(w), indexOf(w)); p.root.position.set(BOOTH.xs[i], BOOTH.floor, BOOTH.front - 0.72); p.root.rotation.y = -BOOTH.xs[i] * 0.045; p.root.scale.multiplyScalar(PERSON_SIZE); lightWitness(p.root, booths); p.setLod(T.fine ? 0 : 1); o3(p.root, (m) => { m.castShadow = false; }); p.play('idle', { at: i * 0.27, fade: 0 }); scene.add(p.root); return p; }); dirty = true;
  }
  const loadingPeople = loadPeople(renderer, { lite: !T.fine }).then((k) => { if (disposed) { k.dispose(); return; } kit = k; people(); });

  // ---------------------------------------------------------------- quality
  const swap = (to: THREE.Object3D, from: THREE.Object3D) => from.children.forEach((q, i) => { const t = to.children[i]; if (!t) return; if ((q as THREE.Mesh).isMesh && (t as THREE.Mesh).isMesh) { (t as THREE.Mesh).geometry.dispose(); (t as THREE.Mesh).geometry = (q as THREE.Mesh).geometry; } swap(t, q); });
  let built = T.fine; furnish();
  function applyTier(next: Tier) {
    tier = next; T = TIERS[tier]; const fine = T.fine;
    if (built !== fine) { swap(hall, assemble(buildHall(fine), mats)); pipes.geometry.dispose(); pipes.geometry = pipeGeometry(fine); (city.material as THREE.Material).dispose(); city.material = seaMaterial(u, fine); dim(); built = fine; furnish(); }
    post?.dispose(); post = new Post(renderer, u, T.mips, T.refract, fine); post['final'].uniforms.uHaze.value = LAMPS.map((l) => l.haze); [0, 1, 2, 3, 4].forEach((i) => { lamps[i].visible = i < T.lamps; }); if (T.lamps < 4) { voice.visible = true; lamps[1].visible = true; swing.visible = false; }
    key.shadow.mapSize.setScalar(T.shadow); key.shadow.normalBias = 110 / T.shadow; key.shadow.map?.dispose(); key.shadow.map = null; resize(frame);
  }

  // ---------------------------------------------------------------- lens
  const shot = new Shot(), from = new Shot(), to = new Shot(); let focus: string = 'all', travel = 1;
  const solve = () => solveShot({ ...frame, safe: freeArea(frame) }, look(focus, frame), to);
  const view = new MapView(), widest = new Shot(), hands = handsOf(view, () => { dirty = true; });
  view.close = 2.4; // small things to look at
  function aim(cut = false, dt = 0) { if (cut) solve(); travel = cut ? 1 : Math.min(1, travel + dt / 0.9); if (travel >= 1) shot.copy(to); else shot.mix(from, to, ease(travel)); applyShot(camera, view.over(shot, cut ? 0 : dt), frame); }
  function setFocus(name: Focus | string, now = false) { if (name === focus && !now) return; focus = name; view.release(); from.copy(shot); solve(); travel = 0; dirty = true; if (now || calm || paused) aim(true); }
  function resize(f: Frame) {
    if (f !== frame && sameFrame(f, frame)) return;
    frame = f; view.wide(f, solveShot({ width: f.width, height: f.height }, room(f), widest), ROOM); const area = f.width * f.height, dpr = Math.min(window.devicePixelRatio || 1, T.dpr, Math.sqrt(T.pixels / area)) * (auto ? governor.scale : 1);
    renderer.setPixelRatio(1); renderer.setSize(Math.max(2, Math.round(f.width * dpr)), Math.max(2, Math.round(f.height * dpr)), false); post.setSize(canvas.width, canvas.height); dust.uPx.value = canvas.height * 1.6; aim(true);
    const shape = shapeOf(f.width, f.height); post.look.vignette = shape === 'wide' ? 0.42 : 0.2; post.look.exposure = shape === 'short' ? 0.82 : 0.76; dirty = true;
  }
  function pointOf(name: string, out: THREE.Vector3) { if (name.startsWith('drawer:')) return out.set(...drawerAt(Number(name.slice(7)))); const o = objects[name]; if (!o) return null; o.updateWorldMatrix(true, false); const a = o.userData.anchor as THREE.Vector3 | undefined; return a ? out.copy(a).applyMatrix4(o.matrixWorld) : out.setFromMatrixPosition(o.matrixWorld); }
  function highlight(name: string | readonly string[] | null) { marks.clearAll(); for (const n of typeof name === 'string' ? [name] : name ?? []) if (objects[n]?.children.length) marks.outline(n, objects[n]); dirty = true; }
  function react(event: SceneReaction, target?: string) {
    dirty = true; if (event === 'select' && target) { highlight(target); chosen = 0.45; } if (event === 'success') warm = 1; if (event === 'error') { alarm = 1; shake = 1; }
    if (event === 'win') { wave = 0; for (const p of crew) p?.play('cheer', { onEnd: () => p.play('idle') }); }
  }

  // ---------------------------------------------------------------- what moves
  function start(a: Act) { finish(); view.release(); act = a; if ('entry' in a) { const end = Math.abs(drawerAt(a.entry)[0]), way = wayOf(a.side); let q = 0.5; while (q < 1 && Math.abs(way.getPointAt(q, V).x) < end) q += 0.004; a.end = Math.min(1, q); } if (calm) a.t = LENGTH[a.k] - 0.05; dirty = true; }
  /** When nothing is going on, now and then somebody else's post comes down from the far end to a station, and is gone. It says nothing of the case. */
  function courier(dt: number) {
    if (act || calm) { mail = 9; return; }
    mail += dt; const t = mail - 14; if (t < 0) return; const way = runs(mailSide), q = 0.985 + (way.glass[0][1] - 0.985) * (t / 5.2);
    if (t > 5.2) { mail = 0; mailSide = mailSide > 0 ? -1 : 1; P.capsule.visible = false; pulse.value.w = 0; return; }
    P.capsule.visible = true; way.c.getPointAt(q, V); P.capsule.position.copy(V); P.capsule.quaternion.setFromUnitVectors(UP, way.c.getTangentAt(q, B)); pulse.value.set(V.x, V.y, V.z, 0.6);
  }
  /** What was going on ends at once. */
  function finish() { const a = act; act = null; P.capsule.visible = P.drawer.visible = hole.visible = false; pulse.value.w = 0; a?.done?.(); }
  function moveAct(dt: number) {
    const a = act; P.ram.position.y = PRESS.rest; P.wheel.position.y = PRESS.wheel; P.wheel.rotation.y *= 1 - Math.min(1, dt * 2); if (!a) return; const t = (a.t += dt);
    if (a.k === 'file' || a.k === 'jam') {
      const [dx, dy, dz] = drawerAt(a.entry), way = wayOf(a.side), q = ease(t / 1.35) * a.end, hop = Math.min(1, Math.max(0, (t - 1.3) / 0.35)), ok = a.k === 'file'; P.capsule.visible = hop < 1;
      way.getPointAt(Math.min(1, q), V); way.getTangentAt(Math.min(1, q), B); P.capsule.quaternion.setFromUnitVectors(UP, B); A.set(dx, dy + 0.05, dz + 0.55); if (hop) { V.lerp(A, hop); V.y += Math.sin(hop * Math.PI) * 0.12; P.capsule.rotation.x += hop * 1.2; } P.capsule.position.copy(V); pulse.value.set(V.x, V.y, V.z, hop ? 1 - hop : 1);
      const out = ok ? ease((t - 0.9) / 0.35) * (1 - ease((t - 1.8) / 0.4)) : ease((t - 0.9) / 0.35) * (0.62 + 0.38 * (1 - ease((t - 1.65) / 0.12))) * (1 - ease((t - 2.75) / 0.35)), rattle = !ok && t > 1.75 && t < 2.75 ? Math.sin(t * 74) * 0.014 * (calm ? 0 : 1) : 0;
      P.drawer.visible = hole.visible = out > 0.01; P.drawer.position.set(dx + rattle, dy + rattle * 0.7, dz + 0.03 + out * 0.72); P.drawer.rotation.z = rattle * 1.6 + (ok ? 0 : 0.035 * ease((t - 1.65) / 0.15) * (1 - ease((t - 2.7) / 0.2))); hole.position.set(dx, dy, dz + 0.06);
      if (ok && t > 1.9 && flash !== a.entry) { flash = a.entry; glow[tagOf(a.entry)] = 5.5; } if (!ok && t > 1.72 && t - dt <= 1.72) { steam.at(dx, dy + 0.1, dz + 0.5); alarm = 1; }
    } else { const good = a.k === 'seal', down = good ? ease((t - 0.25) / 0.28) * (1 - ease((t - 1.0) / 0.4)) : 0.55 * ease((t - 0.25) / 0.2) * (1 - ease((t - 1.3) / 0.3)); P.ram.position.y = PRESS.rest - down * PRESS.drop + (good || t < 0.45 || t > 1.25 ? 0 : Math.sin(t * 70) * 0.006); P.wheel.position.y = PRESS.wheel + P.ram.position.y - PRESS.rest; P.wheel.rotation.y = -down * 4.6; if (t > 0.5 && t - dt <= 0.5) { kick = 1; if (good) warm = 1; else { alarm = 1; steam.at(DESK.press, top + 0.5, tz + 0.2); } } }
    if (act === a && t >= LENGTH[a.k]) finish();
  }
  function put(dt: number) {
    const k = (r: number) => 1 - Math.exp(-dt * r);
    say += ((show.speaking === null ? 0 : 1) - say) * k(7);
    for (let i = 0; i < 4; i++) { const on = show.speaking === i, s = show.signals[i] ?? 'shut'; open.value[i] += ((on ? 1 : s === 'shut' || !show.who[i] ? 0 : s === 'open' ? 0.42 : 0.58) - open.value[i]) * k(6); const g = LIT.booth[i]; gain.value[g] += ((on ? 1.25 : !show.who[i] ? 0.05 : s === 'shut' ? 0.16 : 0.5) - gain.value[g]) * k(6); booths.value[i] += ((on ? 1 : !show.who[i] ? 0.04 : s === 'shut' ? 0.24 : 0.48) - booths.value[i]) * k(6); blink[i] = on && !calm ? 0.8 + 0.2 * Math.sin(time * 9) : 1; const c = on && s !== 'honest' && s !== 'liar' && s !== 'slow' ? [3.2, 1.7, 0.6] : SIGNAL[show.who[i] ? s : 'shut']; bulbs.getColorAt(i, K); bulbs.setColorAt(i, K.lerp(HUE.setRGB(...(c as [number, number, number])).multiplyScalar(blink[i]), k(9))); if (on) voice.position.x = BOOTH.xs[i]; }
    bulbs.instanceColor!.needsUpdate = true; voice.intensity = 3.5 * say;
    if (wave >= 0) { wave += dt; if (wave > 4) wave = -1; } const lit = new Set(Array.from({ length: show.records }, (_, e) => tagOf(e))), hot = new Set(show.picked.map(tagOf));
    for (let q = 0; q < tags.count; q++) { const col = Math.floor(q / BANK.rows) % BANK.cols, goal = hot.has(q) ? 2.6 : lit.has(q) ? 3 : wave >= 0 ? 2.4 * Math.exp(-(((wave * 4 - col - (q % BANK.rows) * 0.16) / 1.4) ** 2)) + 0.5 * ease((wave * 4 - col) / 3) : 0; glow[q] += (goal - glow[q]) * k(wave >= 0 ? 14 : 4); const pick = hot.has(q); tags.setColorAt(q, K.setRGB(glow[q] * (pick ? 0.3 : 1), glow[q] * (pick ? 1 : 0.52), glow[q] * (pick ? 0.75 : 0.14))); } tags.instanceColor!.needsUpdate = true;
    for (const h of [0, 1]) { struck[h] = Math.max(0, struck[h] - dt * 9); P.keys[h].position.y = -0.02 * struck[h]; P.keys[h].rotation.x = 0.03 * struck[h]; }
    rise += ((show.plate ? 1 : 0) - rise) * k(5); P.plate.visible = rise > 0.02; P.plate.position.y = -0.3 + 0.32 * rise; slide += (-(strokes % 12) * 0.028 + 0.14 - slide) * k(16); P.carriage.position.x = slide * (show.plate ? 1 : 0.3);
    shake = Math.max(0, shake - dt * 1.6); kick = Math.max(0, kick - dt * 3); const w = calm ? 0 : 1; pulley.rotation.z = w * (0.035 * Math.sin(time * 1.1) + 0.05 * shake * Math.sin(time * 7)); pulley.rotation.x = w * 0.02 * Math.sin(time * 0.83); swing.position.x = LAMP.x + Math.sin(pulley.rotation.z) * LAMP.length;
    const flick = calm ? 1 : 1 - 0.045 * Math.max(0, Math.sin(time * 2.3) * Math.sin(time * 5.9 + 1)) - 0.10 * Math.max(0, Math.sin(time * 41) * (Math.sin(time * 0.31) > 0.985 ? 1 : 0)); gain.value[LIT.warm] = flick; lamps[0].intensity = lamps[1].intensity = 46 * flick;
    second.rotation.z = -(calm ? 0.35 : Math.floor(time) + ease(((time % 1) - 0.86) / 0.14)) * (Math.PI / 30);
    P.desk.position.y = -0.006 * kick; P.cords.update(dt, time); moveAct(dt); courier(dt); steam.step(dt); aim(false, dt);
  }
  function step(dt: number, clock?: number) {
    time = clock ?? (time + dt) % 600; put(dt); u.uTime.value = time; warm = Math.max(0, warm - dt * 1.15); alarm = Math.max(0, alarm - dt * 1.7); if (chosen > 0) { chosen -= dt; if (chosen <= 0) marks.clearAll(); } marks.uGlow.value = calm ? 1 : 0.82 + 0.18 * Math.sin(time * 5); for (const p of crew) p?.update(dt);
    post.look.warm = 0.5 * Math.sin(Math.min(1, warm) * Math.PI) * (calm ? 0.5 : 1); post.look.alarm = 0.45 * Math.sin(Math.min(1, alarm) * Math.PI) * (calm ? 0.6 : 1);
  }
  function draw() { renderer.info.reset(); renderer.shadowMap.needsUpdate = true; camera.layers.set(0); renderer.setRenderTarget(post.main); renderer.clear(); renderer.render(scene, camera); post.takeGrab(camera); camera.layers.set(1); renderer.setRenderTarget(post.main); renderer.render(scene, camera); post.finish(camera); }
  function render(dt: number, clock?: number) {
    if (disposed || lost || !ready || document.hidden || (paused && !dirty)) { last = 0; return false; }
    const now = performance.now();
    if (auto && !paused && last) { const before = governor.scale, move = governor.frame(now - last); if (move < 0 && tier !== 'low') { governor.reset(); applyTier(ORDER[ORDER.indexOf(tier) - 1]); } else if (governor.scale !== before) resize(frame); }
    last = paused ? 0 : now; step(paused ? 0 : Math.min(dt, 0.1), clock); draw(); dirty = false; return true;
  }
  const onLost = (e: Event) => { e.preventDefault(); lost = true; }, onRestored = () => { lost = false; env.dispose(); env = createEnvironment(renderer); scene.environment = env.texture; dirty = true; };
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onRestored);
  applyTier(tier); let textures: THREE.Texture[] = [];
  const loading = Promise.all([loadingPeople, loadTextures(u, Math.min(8, renderer.capabilities.getMaxAnisotropy())).then((t) => { if (disposed) t.forEach((x) => x.dispose()); else textures = t; })]).then(() => { if (disposed) return; ready = true; dirty = true; onReady?.(); });

  return {
    scene, camera, renderer, objects, loading,
    get tier() { return tier; }, get time() { return time; }, get focus() { return focus; }, get busy() { return !!act; },
    setQuality(q: Quality) { auto = q === 'auto'; governor.reset(); const next = auto ? tier : (q as Tier); if (next !== tier) applyTier(next); else resize(frame); },
    setReducedMotion(on: boolean) { calm = view.calm = on; dust.mesh.visible = !on; if (on && !act) { P.capsule.visible = false; pulse.value.w = 0; } seaCalm.value = +on; dirty = true; },
    setPaused(on: boolean) { paused = on; dirty = true; },
    /** What there is to see now. `now` = without travelling. */
    set(next: Room, now = false) { const other = next.who.join() !== show.who.join(); show = next; if (other || now) view.release(); if (other) { act = null; finish(); wave = -1; flash = -1; strokes = 0; people(); P.shutter.visible = next.who.length === 3; } P.cords.set(next.cords, now || other || calm); if (now || calm) rise = +next.plate; dirty = true; },
    /** A key of the typewriter goes down. */
    key() { const h = strokes++ % 2; struck[h] = 1; dirty = true; },
    /** A capsule takes a record to its drawer; `jam`: to the wrong one, which sticks. */
    file(entry: number, done?: () => void) { start({ k: 'file', entry, side: drawerAt(entry)[0] < 0 ? -1 : 1, end: 1, t: 0, done }); }, jam(entry: number, done?: () => void) { start({ k: 'jam', entry, side: drawerAt(entry)[0] < 0 ? -1 : 1, end: 1, t: 0, done }); },
    /** The cord between two booths lets go. */
    drop(pair: readonly [number, number]) { view.release(); P.cords.drop(pair); dirty = true; },
    /** The press comes down: with the seal, or stuck half way. */
    seal(good: boolean, done?: () => void) { start({ k: good ? 'seal' : 'dud', t: 0, done }); },
    finish, resize, setFocus, hands, highlight, react, render,
    project(name: string | THREE.Vector3) { const p = typeof name === 'string' ? pointOf(name, V) : V.copy(name); if (!p) return null; p.project(camera); return { x: (p.x * 0.5 + 0.5) * frame.width, y: (0.5 - p.y * 0.5) * frame.height, visible: Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1 }; },
    /** What is under a point of the canvas, in CSS pixels: a booth or the drawer of a record. */
    pick(x: number, y: number): string | null {
      const inside = (cx: number, cy: number, z: number, hw: number, hh: number, room: number) => { V.set(cx - hw, cy + hh, z).project(camera); const l = (V.x * 0.5 + 0.5) * frame.width, t = (0.5 - V.y * 0.5) * frame.height; V.set(cx + hw, cy - hh, z).project(camera); return x > l - room && x < (V.x * 0.5 + 0.5) * frame.width + room && y > t - room && y < (0.5 - V.y * 0.5) * frame.height + room; };
      for (let e = 0; e < show.records; e++) { const [dx, dy, dz] = drawerAt(e); if (inside(dx, dy, dz, CELL.w / 2, CELL.h / 2, 8)) return `drawer:${e}`; }
      for (let i = 0; i < show.who.length; i++) if (inside(BOOTH.xs[i], 2.1, BOOTH.front, BOOTH.w / 2, 2.0, 0)) return `booth:${i}`; return null;
    },
    /** Time goes by without drawing: for pictures and tests. */
    skip(seconds: number) { for (let t = 0; t < seconds; t += 1 / 30) step(1 / 30); dirty = true; },
    stats: () => ({ tier, scale: governor.scale, size: [canvas.width, canvas.height], calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ...renderer.info.memory, programs: renderer.info.programs?.length ?? 0 }),
    dispose() {
      disposed = true; canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onRestored); marks.dispose(); post.dispose(); env.dispose(); for (const p of crew) p?.dispose(); kit?.dispose(); textures.forEach((t) => t.dispose()); signs.dispose(); bulbs.dispose(); tags.dispose(); P.cords.plugs.dispose();
      const gone = new Set<{ dispose(): void }>(); scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) gone.add(m.geometry); if (m.material) for (const q of Array.isArray(m.material) ? m.material : [m.material]) gone.add(q); }); Object.values(mats).forEach((m) => gone.add(m)); gone.forEach((x) => x.dispose()); key.shadow.map?.dispose(); key.dispose(); scene.clear(); renderer.renderLists.dispose(); renderer.dispose();
    },
  };
}
const LENGTH: Record<Act['k'], number> = { file: 2.3, jam: 3.15, seal: 1.6, dud: 1.75 };
function glassGeometry() {
  const g = new THREE.BufferGeometry(), p: number[] = [], uv: number[] = [], a: number[] = [], idx: number[] = [], hw = BOOTH.w / 2, c = 0.42, z = BOOTH.front + 0.03;
  BOOTH.xs.forEach((x, i) => { const o = p.length / 3, pts = [[-hw, BOOTH.sill], [hw, BOOTH.sill], [hw, BOOTH.top - c], [hw - c, BOOTH.top], [-hw + c, BOOTH.top], [-hw, BOOTH.top - c]]; for (const [q, y] of pts) { p.push(x + q, y, z); uv.push((q + hw) / BOOTH.w, (y - BOOTH.sill) / (BOOTH.top - BOOTH.sill)); a.push(i); } for (let k = 1; k < 5; k++) idx.push(o, o + k, o + k + 1); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aBooth', new THREE.Float32BufferAttribute(a, 1)); g.setIndex(idx); return g;
}
export type RecordsScene = ReturnType<typeof createRecordsScene>;
