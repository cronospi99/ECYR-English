/* Flat-colour 3D table-top of map 1, behind the SceneController contract. It only
   draws the state it receives and animates towards it; the final art replaces it. */
import * as THREE from 'three';
import { KINDS, type Kind } from './rules';
import type { Pick, SceneController, SceneEvent, SceneFactory, SceneState, Target } from './view';
import type { WhatIfId } from './sentences';

import { crewName } from './crew';
const COLOR: Record<Kind, number> = { X: 0xd98a1f, Y: 0xd9c23a, Z: 0xc9402f };

interface Props {
  scene: SceneState;
  event: SceneEvent | null;
  holo: WhatIfId | null;
  reducedMotion: boolean;
  lights: readonly Target[];
  flow: number;
  gate: number;
}
const BANK_X = 3.5;
const RAFT_Z = 1.5;
const raftX = (side: number) => (side === 0 ? -2.35 : 2.35);
const bankSpot = (side: number, k: Kind, i: number) =>
  new THREE.Vector3((side === 0 ? -1 : 1) * (4.35 + i * 0.95), 0.25, -0.1 + KINDS.indexOf(k) * 1.45);
const SEATS: [number, number][] = [[-0.45, -0.32], [0.45, 0.32], [0.45, -0.4]];

const mat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  return b;
}
function rope(points: [number, number, number][], color = 0xe6d3a3) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.05, 6), mat(color));
}
function label(text: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0a1d21';
  g.beginPath();
  g.arc(32, 32, 30, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f6ecd2';
  g.font = "700 40px 'Alegreya Sans', system-ui, sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 32, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
  s.scale.set(0.52, 0.52, 1);
  return s;
}
function person(k: Kind, index = 0) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.45, 4, 12), mat(COLOR[k]));
  body.position.y = 0.48;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), mat(0xc9a27e));
  head.position.y = 1.05;
  const tag = label(crewName(k, index)[0]);
  tag.position.y = 1.55;
  g.add(body, head, tag);
  if (k === 'X') {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), mat(0xffc45c, { emissive: 0xffa21f, emissiveIntensity: 1 }));
    lamp.position.set(0.38, 0.55, 0.1);
    g.add(lamp);
  } else if (k === 'Y') {
    const oar = new THREE.Group();
    oar.add(box(0.07, 1.2, 0.07, mat(0x8a6036), 0, 0, 0), box(0.24, 0.36, 0.05, mat(0x8a6036), 0, 0.7, 0));
    oar.position.set(0.4, 0.7, 0);
    oar.rotation.z = -0.25;
    g.add(oar);
  } else {
    g.add(box(0.28, 0.4, 0.22, mat(0xc4231c), 0.42, 0.38, 0.05), box(0.1, 0.08, 0.1, mat(0x222222), 0.42, 0.62, 0.05));
  }
  return g;
}

/** Builds the whole board once; `frame` moves things towards the latest props. */
function createStage(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b2327);
  scene.fog = new THREE.Fog(0x0b2327, 24, 52);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  const sun = new THREE.DirectionalLight(0xffdfae, 2.1);
  sun.position.set(4, 10, 6);
  scene.add(new THREE.HemisphereLight(0x9fd8d0, 0x1c1408, 1.7), sun);

  const wood = mat(0x7a5230), stone = mat(0x3f5054), ground = mat(0x24383c, { roughness: 0.55 });
  const brass = mat(0xb8893e, { metalness: 0.45, roughness: 0.45 });
  // banks and river run well past the frame, so the scene fills its panel at any shape
  for (const side of [-1, 1]) scene.add(box(30, 1.4, 60, ground, side * (BANK_X + 15), -0.55, 0));
  scene.add(box(BANK_X * 2, 0.2, 60, mat(0x07191c), 0, -1.3, 0));

  const water = new THREE.Mesh(new THREE.PlaneGeometry(BANK_X * 2, 60), mat(0x10525c, { transparent: true, opacity: 0.9, roughness: 0.2, metalness: 0.2 }));
  water.rotation.x = -Math.PI / 2;
  scene.add(water);
  const foam = Array.from({ length: 70 }, (_, i) => {
    const f = box(0.06, 0.02, 0.5, mat(0x8fc4c0), ((i * 2.39) % 6.4) - 3.2, 0, ((i * 3.71) % 22) - 11);
    scene.add(f);
    return f;
  });

  // gate upstream with its crank
  for (const x of [-BANK_X, BANK_X]) scene.add(box(0.45, 2.4, 0.6, stone, x, 0.6, -3.5));
  scene.add(box(BANK_X * 2, 0.25, 0.3, stone, 0, 1.85, -3.5));
  const door = box(BANK_X * 2 - 0.5, 1.3, 0.18, mat(0x6a4a26, { metalness: 0.35, roughness: 0.55 }), 0, 1.3, -3.5);
  scene.add(door);
  const wheel = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.07, 8, 20), brass);
  wheel.add(ring, box(0.72, 0.07, 0.07, brass), box(0.07, 0.72, 0.07, brass));
  scene.add(wheel);
  // where the brass labels of the interface hang
  const tags = Object.fromEntries((['gate', 'net', 'crank', 'raft', 'planks', 'rope'] as const).map((n) => [n, new THREE.Object3D()])) as Record<'gate' | 'net' | 'crank' | 'raft' | 'planks' | 'rope', THREE.Object3D>;
  tags.gate.position.set(0, 2.1, -3.5);
  tags.net.position.set(0, 0.6, 4.75);
  scene.add(...Object.values(tags));

  // broken bridge: two halves hinged on the banks
  const bridge = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.set(side * BANK_X, 0.45, -1.4);
    for (let i = 0; i < 6; i++) hinge.add(box(0.5, 0.12, 1.1, wood, -side * (0.3 + i * 0.57), 0, 0));
    scene.add(hinge);
    scene.add(box(0.2, 0.7, 0.2, wood, side * (BANK_X + 0.1), 0.5, -1.9), box(0.2, 0.7, 0.2, wood, side * (BANK_X + 0.1), 0.5, -0.9));
    return hinge;
  });

  for (const side of [-1, 1]) {
    scene.add(box(0.14, 0.08, 14, brass, side * (BANK_X + 0.08), 0.19, 1));
    for (let z = -5; z <= 7; z += 2) scene.add(box(0.22, 0.34, 0.22, brass, side * (BANK_X + 0.08), 0.3, z));
  }

  // net downstream
  const net = new THREE.Group();
  const netMat = mat(0xcfc9ae);
  for (let x = -3.2; x <= 3.2; x += 0.4) net.add(box(0.03, 0.8, 0.03, netMat, x, 0, 0));
  for (let y = -0.4; y <= 0.4; y += 0.2) net.add(box(6.5, 0.03, 0.03, netMat, 0, y, 0));
  net.position.set(0, 0.05, 4.7);
  scene.add(net);

  for (const x of [-BANK_X - 0.15, BANK_X + 0.15]) scene.add(box(0.18, 1.1, 0.18, wood, x, 0.6, RAFT_Z + 0.9));
  const ropes = {
    bridge: rope([[-3.6, 1.1, -0.9], [-1.5, 0.75, -0.9], [0, 0.6, -0.9], [1.5, 0.75, -0.9], [3.6, 1.1, -0.9]]),
    water: rope([[-1.9, 0, 0], [-1, 0, -0.5], [-0.2, 0, 0.2], [0.8, 0, -0.3], [1.5, 0, 0.2]]),
    hand: rope([[-4.1, 0.2, -1], [-3.8, 0.2, -0.8], [-4.1, 0.2, -0.6], [-4.4, 0.2, -0.8], [-4.1, 0.25, -1], [-3.8, 0.3, -0.8], [-4.2, 0.3, -0.6]]),
    guide: rope([[-BANK_X - 0.15, 1.05, RAFT_Z + 0.9], [0, 0.75, RAFT_Z + 0.75], [BANK_X + 0.15, 1.05, RAFT_Z + 0.9]]),
  };
  Object.values(ropes).forEach((r) => scene.add(r));

  const stack = (n: number) => {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) g.add(box(0.22, 0.1, 1.3, mat(0xc08a4e), (i % 3) * 0.3 - 0.3, Math.floor(i / 3) * 0.12, 0));
    return g;
  };
  const planks = stack(5);
  scene.add(planks);

  const raft = new THREE.Group();
  const hull = new THREE.Group();
  for (let i = 0; i < 5; i++) hull.add(box(0.34, 0.22, 1.5, wood, -0.72 + i * 0.36, 0, 0));
  const extra = new THREE.Group();
  const light = mat(0xc08a4e);
  extra.add(box(2.3, 0.16, 0.24, light, 0, 0.06, 0.85), box(2.3, 0.16, 0.24, light, 0, 0.06, -0.85), box(0.24, 0.16, 1.9, light, 1.05, 0.06, 0), box(0.24, 0.16, 1.9, light, -1.05, 0.06, 0));
  const lashing = new THREE.Group();
  for (const x of [-0.75, 0.75]) lashing.add(box(0.09, 0.06, 1.62, mat(0xe6d3a3), x, 0.16, 0));
  raft.add(hull, extra, lashing);
  raft.position.set(raftX(0), 0, RAFT_Z);
  scene.add(raft);

  const people = new Map<string, THREE.Group>();

  // imagined changes, drawn as pale ghosts
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0x9ae8ff, fog: false, transparent: true, opacity: 0.42, depthWrite: false });
  const ghost = (build: (g: THREE.Group) => void) => {
    const g = new THREE.Group();
    build(g);
    g.traverse((o) => { if (o instanceof THREE.Mesh) o.material = ghostMat; });
    g.visible = false;
    scene.add(g);
    return g;
  };
  const holos = {
    stronger: ghost((g) => {
      const e = extra.clone(true);
      e.position.y = 0.05;
      e.visible = true;
      const p = [person('X'), person('Y'), person('X')];
      p.forEach((m, i) => { m.position.set(SEATS[i][0], 0.1, SEATS[i][1]); m.children.filter((c) => c instanceof THREE.Sprite).forEach((c) => m.remove(c)); });
      g.add(e, ...p);
      g.position.set(raftX(0), 0.1, RAFT_Z);
    }),
    rope: ghost((g) => g.add(rope([[-3.65, 1.05, RAFT_Z + 0.9], [0, 0.75, RAFT_Z + 0.75], [3.65, 1.05, RAFT_Z + 0.9]]))),
    gate: ghost((g) => g.add(box(6.5, 1.3, 0.3, ghostMat, 0, 0.35, -3.4))),
    bridge: ghost((g) => g.add(stack(5))),
  };

  const flame = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb02e : 0xff5722 }));
    flame.add(p);
  }
  const drops = new THREE.Group();
  for (let i = 0; i < 24; i++) drops.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0xd5f4ff })));
  const swimmer = person('Y');
  flame.visible = drops.visible = swimmer.visible = false;
  scene.add(flame, drops, swimmer);

  // generous invisible boxes, so things are easy to touch
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  const proxy = (w: number, h: number, d: number, target: Target) => {
    const b = box(w, h, d, unseen);
    b.userData.pick = { type: 'thing', target } satisfies Pick;
    scene.add(b);
    return b;
  };
  const proxies: Record<Target, THREE.Mesh> = {
    bridge: proxy(7, 0.5, 1.1, 'bridge'), rope: proxy(6.6, 0.45, 0.45, 'rope'), crank: proxy(1.1, 1.1, 1, 'crank'),
    gate: proxy(6.6, 1.6, 0.6, 'gate'), planks: proxy(1.3, 0.8, 1.5, 'planks'), raft: proxy(2.4, 0.8, 1.9, 'raft'), net: proxy(6.6, 1, 0.6, 'net'),
  };
  // outlines around what the pointed condition is about
  const outlines = Array.from({ length: 2 }, () => {
    const h = new THREE.Box3Helper(new THREE.Box3(), 0xffb648);
    (h.material as THREE.LineBasicMaterial).depthTest = false;
    h.visible = false;
    scene.add(h);
    return h;
  });
  const rays = new THREE.Raycaster();

  let eventId = 0;
  let event: SceneEvent | null = null;
  let start = 0;
  let level = -0.3;
  let time = 0;

  let skipped = false;
  const lasts: Record<SceneEvent['type'], number> = { trip: 1.2, rush: 1.2, mishap: 1.2, splash: 1.2, jam: 0.6, spark: 0.9, nobody: 0.8 };

  function frame(props: Props, dt: number) {
    const { scene: s } = props;
    time += dt;
    if (props.event && props.event.id !== eventId) {
      eventId = props.event.id;
      event = props.event;
      start = time;
    }
    if (skipped) {
      start = -99;
      dt = 10; // everything jumps to where it was going
      skipped = false;
    }
    const k = props.reducedMotion ? 1 : 1 - Math.exp(-dt * 8);
    if (!props.event) event = null;
    const age = event ? (props.reducedMotion ? 99 : time - start) : 99;

    level += (-0.3 + Math.min(s.tides, 24) * 0.02 - level) * k;
    water.position.y = level;
    const speed = 0.45 + 2.75 * props.flow;
    foam.forEach((f, i) => {
      f.position.z += speed * dt * (props.reducedMotion ? 0 : 1) * (0.8 + (i % 5) * 0.1);
      if (f.position.z > 11) f.position.z -= 22;
      f.position.y = level + 0.02;
      f.scale.z = s.vars.current === 'strong' ? 1.6 : 0.5;
    });

    door.position.y += (0.15 + 1.2 * props.gate - door.position.y) * k;
    if (s.vars.crank === 'fitted') {
      wheel.position.set(-BANK_X - 0.05, 1.0, -3.05);
      wheel.rotation.set(0, 0, door.position.y * 4 + (event?.type === 'jam' && age < 0.6 ? Math.sin(age * 45) * 0.3 : 0));
    } else {
      wheel.position.set(-4.9, 0.22, -2.4);
      wheel.rotation.set(-Math.PI / 2, 0, 0);
    }
    tags.crank.position.set(wheel.position.x - 0.5, wheel.position.y + 0.45, wheel.position.z);
    bridge.forEach((h, i) => {
      const side = i ? 1 : -1;
      const want = side * (s.vars.bridge === 'fallen' ? 1.05 : 0.07);
      h.rotation.z += (want - h.rotation.z) * k;
    });
    for (const [name, mesh] of Object.entries(ropes)) mesh.visible = s.vars.rope === name;
    ropes.water.position.y = level + 0.05;

    // raft, with the little animation of the latest event
    let rx = s.vars.raft === 'net' ? 0 : raftX(s.raftSide);
    const rz = s.vars.raft === 'net' ? 4.15 : RAFT_Z;
    let riding: Record<Kind, number> | null = null;
    let ridingSide: number = s.raftSide;
    let direct = false;
    if (event?.type === 'trip' && age < lasts.trip) {
      riding = event.load;
      ridingSide = event.from;
      const t = THREE.MathUtils.smoothstep(age, 0.2, 1.1);
      rx = THREE.MathUtils.lerp(raftX(event.from), raftX(1 - event.from), t);
      direct = age >= 0.2;
    }
    if (event?.type === 'mishap' && event.load && age < lasts.mishap) {
      riding = event.load;
      ridingSide = event.from;
      const t = age < 0.2 ? 0 : Math.sin(Math.min(1, (age - 0.2) / 1) * Math.PI);
      rx = raftX(event.from) + (raftX(1 - event.from) - raftX(event.from)) * t * 0.45;
      direct = age >= 0.2;
    }
    if (event?.type === 'rush' && age < lasts.rush) {
      // the raft shuttles to and fro, quickly
      const step = (age / lasts.rush) * event.trips;
      const side = (event.from + Math.floor(step)) % 2;
      rx = THREE.MathUtils.lerp(raftX(side), raftX(1 - side), step % 1);
      direct = true;
    }
    if (!riding && s.vars.raft === 'shore') riding = s.load;
    if (event?.type === 'nobody' && age < 0.8) rx += Math.sin(age * 22) * 0.12;
    const bob = props.reducedMotion ? 0 : Math.sin(time * 2) * (s.vars.current === 'strong' ? 0.05 : 0.02);
    if (direct) raft.position.set(rx, level + 0.14 + bob, rz);
    else raft.position.lerp(new THREE.Vector3(rx, level + 0.14 + bob, rz), k);
    extra.visible = s.vars.planks === 'raft';
    lashing.visible = s.vars.rope === 'raft';

    const p = s.vars.planks;
    planks.visible = p !== 'raft' && p !== 'none';
    const where = p === 'bridge' ? [-1.7, 0.55, -1.4] : p === 'floating' ? [-2.2, level + 0.08 + bob, 0] : p === 'net' ? [0.9, level + 0.1, 4.45] : [-4.5, 0.24, -1.4];
    planks.position.lerp(new THREE.Vector3(where[0], where[1], where[2]), k);

    const travelling = event?.type === 'trip' && age < lasts.trip;
    let seatNo = 0;
    for (const kind of KINDS) {
      const onBoard = riding ? riding[kind] : 0;
      for (let i = 0; i < s.people[kind]; i++) {
        const id = `${kind}${i}`;
        let m = people.get(id);
        const far = i < s.far[kind];
        const target = bankSpot(far ? 1 : 0, kind, i);
        if (!m) {
          m = person(kind, i);
          m.position.copy(target);
          m.userData.pick = { type: 'person', kind, index: i } satisfies Pick;
          scene.add(m);
          people.set(id, m);
        }
        // on a finished trip the riders already count on the other bank
        const rank = travelling
          ? (ridingSide === 0 ? i - (s.far[kind] - onBoard) : i - s.far[kind])
          : (ridingSide === 0 ? i - s.far[kind] : far ? s.far[kind] - 1 - i : -1);
        if (riding && rank >= 0 && rank < onBoard) {
          const seat = SEATS[seatNo++ % SEATS.length];
          const on = new THREE.Vector3(raft.position.x + seat[0], raft.position.y + 0.1, raft.position.z + seat[1]);
          if (direct) m.position.copy(on);
          else m.position.lerp(on, props.reducedMotion ? 1 : 1 - Math.exp(-dt * 14));
        } else m.position.lerp(target, k);
      }
    }
    for (const [id, m] of people) if (Number(id.slice(1)) >= s.people[id[0] as Kind]) { scene.remove(m); people.delete(id); }

    const burning = !!event && ((event.type === 'mishap' && (event.kind === 'flare' || event.kind === 'bankfire') && age > 0.35 && age < 1.2) || (event.type === 'spark' && age < 0.9));
    flame.visible = burning;
    if (burning && event) {
      const at = event.type === 'spark' ? new THREE.Vector3(-4.2, 0.3, 3.9)
        : event.type === 'mishap' && event.kind === 'bankfire' ? new THREE.Vector3((event.from ? 1 : -1) * 4.8, 0.4, 1.4) : raft.position;
      const size = event.type === 'spark' ? 0.5 : 1;
      flame.position.copy(at);
      flame.children.forEach((c, i) => {
        const t = (time * 1.6 + i / 14) % 1;
        c.position.set(Math.sin(i * 2.1) * 0.6 * size, t * 1.8 * size, Math.cos(i * 1.3) * 0.5 * size);
        c.scale.setScalar((1.3 - t) * size * 1.4);
      });
    }
    const splashing = event?.type === 'splash' && age < lasts.splash;
    drops.visible = swimmer.visible = !!splashing;
    if (splashing) {
      drops.children.forEach((c, i) => {
        const t = Math.min(1, age / 0.6);
        c.position.set(Math.cos(i) * t * (1 + (i % 3) * 0.3), level + Math.max(0, Math.sin(t * Math.PI)) * (0.8 + (i % 4) * 0.25), -1.4 + Math.sin(i) * t);
      });
      swimmer.position.set(THREE.MathUtils.lerp(0, -3.3, age / lasts.splash), level - 0.75 + Math.sin(time * 9) * 0.07, -0.5);
    }

    for (const [name, g] of Object.entries(holos)) g.visible = props.holo === name;
    ghostMat.opacity = 0.34 + Math.sin(time * 4) * 0.1;
    holos.stronger.position.y = level + 0.2;
    holos.bridge.position.set(s.vars.current === 'slow' ? -2.2 : 0.9, level + 0.15, s.vars.current === 'slow' ? 0 : 4.4);

    // name tags, touch boxes and outlines follow what they belong to
    tags.raft.position.set(raft.position.x, raft.position.y + 0.3, raft.position.z + 1.1);
    tags.planks.visible = planks.visible;
    tags.planks.position.set(planks.position.x, planks.position.y + 0.55, planks.position.z - 0.5);
    tags.rope.visible = s.vars.rope !== 'raft';
    const ropeAt = { bridge: [1.6, 1.3, -0.9], water: [0.6, 0.5, 0], hand: [-4.9, 0.6, -0.9], guide: [1.2, 1.35, RAFT_Z + 0.8], raft: [0, -5, 0] }[s.vars.rope];
    tags.rope.position.set(ropeAt[0], ropeAt[1], ropeAt[2]);
    proxies.bridge.position.set(0, 0.4, -1.4);
    proxies.bridge.userData.off = s.vars.bridge === 'fallen';
    if (s.vars.rope === 'bridge') proxies.rope.position.set(0, 0.85, -0.7);
    else if (s.vars.rope === 'guide') proxies.rope.position.set(0, 0.95, RAFT_Z + 0.85);
    else if (s.vars.rope === 'water') proxies.rope.position.set(0, level + 0.15, 0);
    else proxies.rope.position.set(-4.1, 0.35, -0.8);
    proxies.rope.scale.x = s.vars.rope === 'hand' ? 0.2 : 1;
    proxies.rope.userData.off = s.vars.rope === 'raft';
    proxies.crank.position.copy(wheel.position);
    proxies.gate.position.copy(door.position);
    proxies.planks.position.copy(planks.position);
    proxies.planks.userData.off = !planks.visible;
    proxies.raft.position.copy(raft.position);
    proxies.net.position.copy(net.position);
    outlines.forEach((o, i) => {
      const t = props.lights[i];
      o.visible = !!t && !proxies[t].userData.off;
      if (o.visible) {
        proxies[t].updateMatrixWorld();
        o.box.setFromObject(proxies[t]);
      }
    });

    renderer.render(scene, camera);
  }

  /** A tap skips the running animation; otherwise it chooses what was touched. */
  function tap(x: number, y: number, reduced: boolean): Pick | null {
    if (!reduced && event && time - start < lasts[event.type]) {
      skipped = true;
      return null;
    }
    rays.setFromCamera(new THREE.Vector2(x, y), camera);
    const things = [...people.values(), ...Object.values(proxies).filter((p) => !p.userData.off)];
    for (const hit of rays.intersectObjects(things, true)) {
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) if (o.userData.pick) return o.userData.pick as Pick;
    }
    return null;
  }

  let size = { w: 1, h: 1 };
  // What must always be in view: both groups, the gate, the net and their name tags.
  const frameBox = [
    [-6, 0, -1], [-6, 0, 4.2], [6, 0, -1], [6, 0, 4.2], [-5.6, 1.8, -0.1], [5.6, 1.8, -0.1],
    [-3.8, 2.6, -3.5], [3.8, 2.6, -3.5], [-4.8, 0.3, 4.9], [4.8, 0, 4.9], [-5.6, 0.6, -2.6],
  ].map((p) => new THREE.Vector3(...(p as [number, number, number])));

  function resize(w: number, h: number) {
    if (!w || !h) return;
    size = { w, h };
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // a taller panel looks down more steeply, so the board keeps filling it
    const tilt = THREE.MathUtils.degToRad(camera.aspect > 1.5 ? 46 : camera.aspect > 1.1 ? 56 : 64);
    const away = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt));
    const look = new THREE.Vector3(0, 0, 0.6);
    let dist = 20;
    const extent = () => {
      camera.position.copy(look).addScaledVector(away, dist);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      const e = { x: 0, lo: Infinity, hi: -Infinity };
      for (const p of frameBox) {
        const q = p.clone().project(camera);
        e.x = Math.max(e.x, Math.abs(q.x));
        e.lo = Math.min(e.lo, q.y);
        e.hi = Math.max(e.hi, q.y);
      }
      return e;
    };
    for (let pass = 0; pass < 4; pass++) {
      let near = 5, far = 80;
      for (let i = 0; i < 24; i++) {
        dist = (near + far) / 2;
        const e = extent();
        if (e.x > 0.97 || e.hi - e.lo > 1.9) near = dist;
        else far = dist;
      }
      dist = far;
      const e = extent();
      // centre the board vertically
      look.z -= ((e.hi + e.lo) / 2) * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.sin(tilt);
    }
    extent();
  }

  function dispose() {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const materials = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const x of materials) {
        (x as THREE.SpriteMaterial).map?.dispose();
        x.dispose();
      }
    });
    renderer.dispose();
  }

  const where = new THREE.Vector3();
  function project(name: Target) {
    if (name === 'bridge') return null;
    const tag = tags[name];
    where.copy(tag.position).project(camera);
    const shown = name === 'planks' ? planks.visible : name === 'rope' ? !proxies.rope.userData.off : true;
    return { x: ((where.x + 1) / 2) * size.w, y: ((1 - where.y) / 2) * size.h, visible: shown && where.z < 1 };
  }

  return { renderer, frame, resize, tap, dispose, project };
}

export const createScene: SceneFactory = (canvas, onLost): SceneController => {
  const stage = createStage(canvas);
  const lost = (e: Event) => { e.preventDefault(); onLost(); };
  canvas.addEventListener('webglcontextlost', lost);
  let props: Props | null = null;
  const next = { event: null as SceneEvent | null, holo: null as WhatIfId | null, reducedMotion: false, lights: [] as readonly Target[], flow: 1, gate: 1 };
  return {
    applyState: (scene) => { props = { ...next, scene }; },
    play: (event) => { next.event = event; if (props) props.event = event; },
    setFlow: (flow) => { next.flow = flow; if (props) props.flow = flow; },
    setGate: (gate) => { next.gate = gate; if (props) props.gate = gate; },
    highlight: (lights) => { next.lights = lights; if (props) props.lights = lights; },
    setHolo: (holo) => { next.holo = holo; if (props) props.holo = holo; },
    setReducedMotion: (reducedMotion) => { next.reducedMotion = reducedMotion; if (props) props.reducedMotion = reducedMotion; },
    setQuality: (q) => stage.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.25 : 1)),
    project: stage.project,
    react: () => { /* the grey board only shows what the state and events say */ },
    frame: (dt) => { if (props) stage.frame(props, dt); },
    resize: stage.resize,
    tap: (x, y) => stage.tap((x / Math.max(1, canvas.clientWidth)) * 2 - 1, 1 - (y / Math.max(1, canvas.clientHeight)) * 2, next.reducedMotion),
    dispose: () => {
      canvas.removeEventListener('webglcontextlost', lost);
      stage.dispose();
    },
  };
};
