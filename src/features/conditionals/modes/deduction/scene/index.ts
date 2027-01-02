/* The dock at night for the Deduction mode: the river's own scene (scene/), dressed for each case, with its own lens.
   It only draws: what is open, seen or solved comes from the rules. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyShot, solveShot, shapeOf, Shot, type Frame } from '../../../scene/camera';
import { createRiverScene } from '../../../scene';
import { MapView, handsOf } from '../../../scene/orbit';
import { Builder } from '../../../scene/builder';
import { LAMPS } from '../../../scene/materials';
import { loadPeople, type Person } from '../../../people';
import type { Cue } from '../../../feedback';
import type { MapHands } from '../../../ui/mapView';
import type { Quality } from '../../../view';
import type { CaseId } from '../sentences';
import { assemble, createMats, fuelCan } from './kit';
import { createHold, type Hold } from './hold';
import { STAGE_LAMP } from '../../../scene/landing';
import { dockLamp, LAMP_AT, lampPanes, SETS, type Actor, type CaseSet, type Look } from './sets';

export interface SpotPoint { x: number; y: number; visible: boolean }
export interface DeductionScene {
  /** Dresses the dock. `opened` = clues that were out of sight and can be seen now. */
  set(caseId: string, opened: readonly string[], ended: boolean): void;
  /** Looks closely at a clue, or at the whole dock. */
  focus(clue: string | null): void;
  /** Where the marker of a clue goes, in CSS pixels. */
  project(clue: string): SpotPoint | null;
  react(cue: Cue): void;
  /** The view in the hands of the player. */
  hands: MapHands;
  /** For the tests. */
  scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  setReducedMotion(on: boolean): void;
  setQuality(q: Quality): void;
  /** `safe` = the part the interface leaves free. */
  resize(frame: Frame): void;
  frame(dt: number): void;
  stats(): { tier: string; size: number[]; calls: number; triangles: number };
  dispose(): void;
}

const small = () => window.innerWidth < 700 || window.innerHeight < 500;
const TRAVEL = 0.75;

export async function createDeductionScene(canvas: HTMLCanvasElement, onLost: () => void): Promise<DeductionScene> {
  const view = createRiverScene(canvas, { quality: 'auto' });
  let kit: Awaited<ReturnType<typeof loadPeople>>;
  try {
    kit = await loadPeople(view.renderer, { lite: small() || view.tier === 'low' });
    await view.loading;
  } catch (e) {
    view.dispose();
    view.renderer.forceContextLoss();
    throw e;
  }
  const lost = (e: Event) => { e.preventDefault(); onLost(); };
  canvas.addEventListener('webglcontextlost', lost);
  const { mats, own } = createMats(view.scene);
  view.setFlow(0.12, true);

  /* ---------- lens: the river solves its own; ours is put in its place each time it is used ---------- */
  const shot = new Shot(), from = new Shot(), to = new Shot();
  const mapView = new MapView(), widest = new Shot(), hands = handsOf(mapView, () => { /* it draws every frame */ });
  mapView.close = 2.4; // clues are small
  let eyes: Shot = shot;
  let frame: Frame = { width: canvas.clientWidth || 960, height: canvas.clientHeight || 540 }, travel = 1, still = false, mine = false;
  const camera = view.camera, update = camera.updateMatrixWorld.bind(camera);
  camera.updateMatrixWorld = (force?: boolean) => {
    if (mine) return update(force);
    mine = true;
    applyShot(camera, eyes, frame);
    mine = false;
  };

  /* ---------- lights: the dock lamp, X's lamp and the one that follows the eye ---------- */
  const light = (color: number, far: number) => { const l = new THREE.PointLight(color, 0, far, 2); l.layers.enableAll(); view.scene.add(l); return l; };
  const post = light(0xffb25a, 11), held = light(0xffb25a, 5), eye = light(0xffd9a0, 6);
  post.position.set(LAMP_AT[0], LAMP_AT[1] + 2.05, LAMP_AT[2]);
  let eyeTo = 0;

  /* ---------- the night: what has to go dark at the gate ---------- */
  const dockGlow = (view.scene.getObjectByName('dock')!.children.find((c) => c.name === 'glow') as THREE.Mesh).geometry;
  const river = view.scene.children.find((o) => ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms?.uLampC) as THREE.Mesh;
  const lampColours = (river.material as THREE.ShaderMaterial).uniforms.uLampC.value as THREE.Vector3[];
  const high = view.scene.children.find((o) => (o as THREE.PointLight).isPointLight && o.position.z < -10 && o !== eye) as THREE.PointLight;
  const highPower = high.intensity;
  let dark = false, glowOf: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | null = null, glowWas: Float32Array | null = null;
  function darkGate(on: boolean) {
    dark = on;
    const c = dockGlow.attributes.color as THREE.BufferAttribute, p = dockGlow.attributes.position;
    if (glowOf !== c) { glowOf = c; glowWas = Float32Array.from(c.array); } // another quality rebuilds it
    for (let i = 0; i < c.count; i++) {
      // the lamp of the landing stage is out in every case: the one to look at is the lamp of the dock
      const stage = Math.abs(Math.abs(p.getX(i)) - STAGE_LAMP.x) < 0.3 && Math.abs(p.getZ(i) - STAGE_LAMP.z) < 0.3, k = stage ? 0.03 : on && p.getZ(i) < -13 ? 0.04 : 1;
      c.setXYZ(i, glowWas![i * 3] * k, glowWas![i * 3 + 1] * k, glowWas![i * 3 + 2] * k);
    }
    c.needsUpdate = true;
    LAMPS.forEach((l, i) => { if (l.group === 'warm' && l.z < -13) lampColours[i].set(...l.c).multiplyScalar(on ? 0.01 : 1); });
    high.intensity = on ? 2 : highPower;
  }

  /* ---------- the set ---------- */
  let caseId = '', def: CaseSet = SETS.crank, ended = false, opened: readonly string[] = [], key = '', lit = false;
  let parts: { root: THREE.Object3D; clue?: string; end?: boolean }[] = [];
  const anchors = new Map<string, THREE.Object3D>(), trash: { dispose(): void }[] = [];
  let people: { person: Person; actor: Actor; hold?: Hold }[] = [];
  /** The raft only takes its place when the scene draws: the lens is solved again after it. */
  let unsettled = 0;
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10).scale(0.8, 1.7, 0.8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.4, 1.3) }));
  flame.position.set(LAMP_AT[0], LAMP_AT[1] + 2.0, LAMP_AT[2]);
  view.scene.add(flame);

  function clear() {
    for (const p of people) p.person.dispose();
    people = [];
    for (const p of parts) { p.root.removeFromParent(); p.root.traverse((o) => { (o as THREE.Mesh).geometry?.dispose(); }); }
    parts = [];
    anchors.forEach((a) => a.removeFromParent());
    anchors.clear();
    trash.splice(0).forEach((t) => t.dispose());
  }
  function cast(list: readonly Actor[]) {
    for (const p of people) p.person.dispose();
    people = list.map((actor, i) => {
      const person = kit.create(actor.kind, 0);
      view.lightPerson(person.root);
      // on the plainest pictures the coat gives the shadow for the whole person, as in the game of the river
      if (view.tier === 'low') person.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh && !o.name.includes('_coat_')) o.castShadow = false; });
      person.root.position.set(actor.at[0], actor.at[1], actor.at[2]);
      person.root.rotation.y = actor.at[3];
      person.play(actor.clip ?? 'idle', { fade: 0, at: i * 0.37 });
      view.scene.add(person.root);
      if (!actor.both) return { person, actor };
      const b = new Builder(true);
      fuelCan(b, 0, 0, 0);
      const can = assemble(b, mats);
      trash.push({ dispose() { can.traverse((o) => { (o as THREE.Mesh).geometry?.dispose(); }); } });
      return { person, actor, hold: createHold(person.root, can) };
    });
  }
  function build(id: CaseId) {
    clear();
    def = SETS[id];
    const fine = view.tier !== 'low';
    const builders: { b: Builder; on?: 'raft'; clue?: string; end?: boolean }[] = [];
    const part = (o: { on?: 'raft'; clue?: string; end?: boolean } = {}) => {
      let it = builders.find((x) => x.on === o.on && x.clue === o.clue && !!x.end === !!o.end);
      if (!it) builders.push((it = { b: new Builder(fine), ...o }));
      return it.b;
    };
    dockLamp(part(), LAMP_AT);
    def.build(part);
    for (const { b, on, clue, end } of builders) {
      if (!b.buckets.size) continue;
      b.shade(1.2, 10);
      const root = assemble(b, mats);
      (on === 'raft' ? view.objects.raft : view.scene).add(root);
      parts.push({ root, clue, end });
    }
    // panes of the dock lamp
    const sheets = lampPanes(LAMP_AT).map(([x, y, z, w, h, turned]) => { const g = new THREE.PlaneGeometry(w, h); if (turned) g.rotateY(Math.PI / 2); return g.translate(x, y, z); });
    const panes = new THREE.Mesh(mergeGeometries(sheets), mats.glass);
    sheets.forEach((g) => g.dispose());
    panes.layers.set(1);
    view.scene.add(panes);
    parts.push({ root: panes });
    // dust or moss: a second skin over the boards of the bridge, moving with them
    if (def.film) {
      const group = new THREE.Group(), film = mats.film(def.film.kind);
      view.scene.traverse((o) => {
        const src = o as THREE.InstancedMesh;
        if (!src.isInstancedMesh || !/^planks-\d$/.test(src.name) || src.userData.skin) return;
        const m = new THREE.InstancedMesh(src.geometry.clone(), film, src.count);
        m.instanceMatrix = src.instanceMatrix;
        m.frustumCulled = false;
        m.layers.set(1);
        m.userData.skin = true; // outlines skip it
        group.add(m);
      });
      view.scene.add(group);
      parts.push({ root: group, clue: def.film.clue });
    }
    if (def.puddle) parts.push({ root: puddle(def.puddle) });
    if (def.webs) {
      const group = new THREE.Group();
      for (const [x, y, z, w, h, tilt] of [[-6.05, 2.1, -8, 2.1, 1.72, 0], [-5.55, 1.6, -7.75, 1.5, 1.1, 0.5], [-5.2, 1.35, -8.35, 1.25, 0.95, -0.45]] as const) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 12, 10), mats.web);
        m.position.set(x, y, z);
        m.rotation.y = -Math.PI / 2 + tilt;
        m.layers.set(1);
        m.renderOrder = 4;
        group.add(m);
      }
      view.scene.add(group);
      parts.push({ root: group, clue: def.webs });
    }
    for (const [clue, l] of Object.entries(def.spots)) {
      const a = new THREE.Object3D();
      a.position.set(...l.at);
      (l.on ? view.objects.raft : view.scene).add(a);
      anchors.set(clue, a);
    }
    view.setState({ bridge: 'hanging', rope: 'bridge', planks: 'bridge', drift: 'net', raft: 'shore', side: 0, ...def.phys });
    cast(def.actors);
  }
  /** Standing water with a dry circle where a can stood. */
  function puddle([x, y, z]: readonly [number, number, number]) {
    const s = new THREE.Shape(), n = 40, edge = (a: number) => 0.92 + 0.1 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5 + 2) + 0.04 * Math.sin(a * 9);
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, r = edge(a); if (i) s.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r * 1.25, Math.sin(a) * r); }
    s.holes.push(new THREE.Path().absarc(0, 0, 0.27, 0, Math.PI * 2, true) as unknown as THREE.Path);
    const wet = new THREE.MeshStandardMaterial({ color: 0x10201d, roughness: 0.2, metalness: 0.55, transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const dry = new THREE.MeshStandardMaterial({ color: 0xa79a78, roughness: 1, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    trash.push(wet, dry);
    const g = new THREE.Group(), a = new THREE.Mesh(new THREE.ShapeGeometry(s, 24).rotateX(-Math.PI / 2), wet), b = new THREE.Mesh(new THREE.CircleGeometry(0.265, 36).rotateX(-Math.PI / 2), dry);
    a.position.set(x, y + 0.01, z); b.position.set(x, y + 0.012, z);
    for (const m of [a, b]) { m.layers.set(1); g.add(m); }
    view.scene.add(g);
    return g;
  }
  function show() {
    const crank = ended && def.end.crank ? def.end.crank : def.crank;
    view.objects.crank.visible = crank !== 'none';
    if (crank !== 'none') view.setCrank(crank);
    lit = ended && def.end.lit !== undefined ? def.end.lit : def.lit;
    flame.visible = lit;
    darkGate(!!def.darkGate && !ended);
    view.setGate(ended ? def.end.gate ?? 0 : 0);
    for (const p of parts) p.root.visible = p.end ? ended : !p.clue || ended || opened.includes(p.clue);
  }

  /* ---------- where to look ---------- */
  let looking: string | null = null;
  const at = new THREE.Vector3();
  const around = (l: Look, p: THREE.Vector3): [number, number, number][] => {
    const a = THREE.MathUtils.degToRad(l.yaw), c = Math.cos(a) * l.r, s = Math.sin(a) * l.r;
    return [[p.x - c, p.y - l.r * 0.62, p.z + s], [p.x + c, p.y - l.r * 0.62, p.z - s], [p.x - c, p.y + l.r * 0.62, p.z + s], [p.x + c, p.y + l.r * 0.62, p.z - s]];
  };
  /** The whole dock in a part of the canvas: what this case has to show. */
  function whole(f: Frame, out: Shot) {
    const points: [number, number, number][] = [];
    for (const a of anchors.values()) { a.getWorldPosition(at); points.push([at.x - 0.9, at.y - 0.5, at.z], [at.x + 0.9, at.y + 0.9, at.z]); }
    for (const { actor } of people) points.push([actor.at[0] - 0.5, actor.at[1], actor.at[2]], [actor.at[0] + 0.5, actor.at[1] + 1.95, actor.at[2]]);
    for (const p of def.also ?? []) points.push([...p]);
    points.push([-9.6, 1.2, 4], [-1.2, 0.2, 1.8], [-4, 4.6, -16]);
    const shape = shapeOf(f.width, f.height);
    return solveShot(f, { points, pitch: shape === 'tall' ? 25 : 16, yaw: shape === 'tall' ? -3 : -7, fov: shape === 'tall' ? 34 : 27 }, out);
  }
  function solve() {
    const l = ended ? def.end.look : looking ? def.spots[looking] : null;
    if (l) {
      if (looking && !ended) anchors.get(looking)!.getWorldPosition(at); else at.set(...l.at);
      // about nine metres away whatever its size: a long lens, never through the wall
      solveShot(frame, { points: around(l, at), pitch: l.pitch, yaw: l.yaw, fov: Math.max(5, THREE.MathUtils.radToDeg(2 * Math.atan((l.r * 0.72) / 9.5))) }, to);
      return;
    }
    whole(frame, to);
  }
  function aim(cut = false) {
    from.copy(shot);
    solve();
    travel = cut || still ? 1 : 0;
    if (travel === 1) shot.copy(to);
    if (cut) mapView.wide(frame, whole({ width: frame.width, height: frame.height }, widest));
    eyes = mapView.over(shot, 0);
    eyeTo = looking && !ended && !def.spots[looking].dark ? 1 : 0;
    if (looking && !ended) {
      const l = def.spots[looking], a = THREE.MathUtils.degToRad(l.yaw);
      anchors.get(looking)!.getWorldPosition(at);
      eye.position.set(at.x + Math.sin(a) * 1.7 - 0.7, at.y + (l.pitch < 0 ? -1.5 : 1.3), at.z + Math.cos(a) * 1.9);
    }
  }

  const v = new THREE.Vector3();
  let time = 0, flash = 0;
  return {
    set(id, open, end) {
      const next = `${id}|${[...open].sort()}|${end}`;
      if (next === key) return;
      const fresh = id !== caseId, closing = end !== ended;
      key = next;
      opened = open;
      if (fresh) { caseId = id; build(id as CaseId); looking = null; }
      if (fresh || closing) { ended = end; if (!fresh) cast(end ? def.end.actors : def.actors); else if (end) cast(def.end.actors); }
      show();
      view.objects.raft.updateWorldMatrix(true, true);
      if (fresh || closing) { mapView.release(); aim(fresh); }
      if (fresh) unsettled = 2;
      if (end && closing) for (const { person } of people) person.play('cheer', { onEnd: () => person.play('idle') });
    },
    focus(clue) {
      const want = clue && anchors.has(clue) ? clue : null;
      if (want === looking) return;
      looking = want;
      mapView.release();
      aim();
    },
    project(clue) {
      const a = anchors.get(clue);
      if (!a) return null;
      return view.project(a.getWorldPosition(v));
    },
    react(cue) {
      if (cue.name === 'actionOk' || cue.name === 'whatIf') view.react('success');
      else if (cue.name === 'jam') { view.react('error'); flash = 1; } else if (cue.name === 'predictFalse') view.react('error');
      else if (cue.name === 'win') view.react('win');
    },
    hands, scene: view.scene, camera,
    setReducedMotion(on) { still = mapView.calm = on; view.setReducedMotion(on); },
    setQuality(q) {
      const before = view.tier;
      view.setQuality(q);
      if (view.tier !== before && caseId) { glowOf = null; build(caseId as CaseId); unsettled = 2; if (ended) cast(def.end.actors); show(); aim(true); }
    },
    resize(next) {
      const { width, height, safe } = frame;
      if (next.width === width && next.height === height && JSON.stringify(next.safe) === JSON.stringify(safe)) return;
      const same = next.width === width && next.height === height;
      frame = next;
      if (!same) view.resize({ width: next.width, height: next.height });
      aim(!same);
    },
    frame(dt) {
      view.setPaused(dt === 0);
      time += dt;
      if (travel < 1) {
        travel = Math.min(1, travel + dt / TRAVEL);
        shot.mix(from, to, travel * travel * (3 - 2 * travel));
      }
      eyes = mapView.over(shot, dt);
      const sway = 0.94 + 0.06 * Math.sin(time * 9.3) * Math.sin(time * 5.1);
      post.intensity = lit && view.tier !== 'low' ? 15 * sway : 0;
      flame.scale.setScalar(sway * (view.tier === 'low' ? 2.1 : 1)); // without its light, a bigger flame
      eye.intensity += ((eyeTo ? 5.5 : 0) - eye.intensity) * Math.min(1, dt * 5);
      flash = Math.max(0, flash - dt);
      mats.web.uniforms.uTime.value = time;
      held.intensity = 0;
      for (const { person, actor, hold } of people) {
        person.update(dt);
        // after the clip, which also moves the props
        if (actor.without) person.root.getObjectByName(actor.without)?.scale.setScalar(1e-4);
        hold?.update();
        if (actor.kind === 'X' && actor.without !== 'Lantern' && view.tier !== 'low') {
          person.root.updateMatrixWorld();
          person.lampPosition(held.position);
          v.copy(held.position).sub(person.root.position).setY(0).normalize();
          held.position.addScaledVector(v, 0.45).y -= 0.25;
          held.intensity = 0.9;
        }
      }
      if (!view.render(dt)) return;
      if (unsettled && --unsettled === 0) { aim(true); view.render(0); }
    },
    stats: () => view.stats(),
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost);
      if (dark) darkGate(false);
      clear();
      kit.dispose();
      own.forEach((m) => m.dispose());
      view.dispose();
      view.renderer.forceContextLoss();
    },
  };
}
