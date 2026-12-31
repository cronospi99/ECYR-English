/* Grey-box test page of the river physics. Development only. ?engine=kinematic for the fallback. */
import * as THREE from 'three';
import { RIVER } from '../maps/river';
import type { Vars } from '../rules';
import { waveHeight } from '../scene/waves';
import { BODIES, BODY, BREAK, createRiverPhysics, NODES, PLANK_SIZE, PLANKS, POSTS, RAFT_SIZE, SEATS, STRIDE, type Impact, type RiverState } from './index';

const ask = new URLSearchParams(location.search);
let flow = 1;
const heightAt = (x: number, z: number, t: number) => waveHeight(x, z, t, flow);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a3440);
const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 100);
camera.position.set(-9, 11.5, 15);
camera.lookAt(-0.3, 0, -0.3);
const sun = new THREE.DirectionalLight(0xffffff, 2.4);
sun.position.set(-6, 12, 5);
scene.add(sun, new THREE.HemisphereLight(0xcfe0ff, 0x554433, 1.3));

const grey = (c: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o });
const solid = (w: number, h: number, d: number, c: number, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), grey(c));
  m.position.set(x, y, z);
  scene.add(m);
  return m;
};
solid(4, 3, 30, 0x777777, -8, -0.3, 0); solid(4, 3, 30, 0x777777, 8, -0.3, 0); solid(12, 3, 0.4, 0x5b6470, 0, 0.2, -16);
for (const p of Object.values(POSTS).flat()) solid(0.16, p[1] - 1.1, 0.16, 0x444444, p[0], (p[1] + 1.2) / 2, p[2]);
const water = new THREE.Mesh(new THREE.PlaneGeometry(12, 27, 36, 80).rotateX(-Math.PI / 2), grey(0x3f6f86, { transparent: true, opacity: 0.8, flatShading: true }));
water.position.z = -2.5;
const mesh = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.PlaneGeometry(12, 2, 24, 4)), new THREE.LineBasicMaterial({ color: 0xcccccc }));
mesh.position.set(0, 0, 9);
scene.add(water, mesh);
const raft = solid(RAFT_SIZE[0], RAFT_SIZE[1], RAFT_SIZE[2], 0xa8a8a8, 0, 0, 0);
const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(PLANK_SIZE[0], PLANK_SIZE[1], PLANK_SIZE[2]), grey(0xd2d2d2), PLANKS * 2);
planks.frustumCulled = false;
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 16).rotateY(Math.PI / 2), grey(0xffd060));
const lineMat = new THREE.LineBasicMaterial({ color: 0xffe2a0 }), lineMat2 = new THREE.LineBasicMaterial({ color: 0xbbbbbb });
const line = (n: number, m: THREE.LineBasicMaterial) => {
  const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)), m);
  l.frustumCulled = false;
  scene.add(l);
  return l;
};
const rope = line(NODES, lineMat), left = line(BREAK, lineMat2), right = line(NODES - BREAK, lineMat2), bridge = line(2, lineMat2), tether = line(2, lineMat);
const people = [0, 1, 2].map(() => { const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1), grey(0x8fa0b5)); p.position.y = 0.9; p.visible = false; raft.add(p); return p; });
const marks = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })); m.visible = false; scene.add(m); return m; });
scene.add(planks, ring);

const river = await createRiverPhysics({ heightAt, engine: ask.get('engine') === 'kinematic' ? 'kinematic' : 'jolt', watchdog: false, seed: 4 });
const log = document.getElementById('log')!, counts: Record<string, number> = {};
let mark = 0;
const COLOR = { splash: 0xaee8ff, wood: 0xffb060, rope: 0xffff80, net: 0xff80c0, dock: 0x90ff90 };
river.onImpact((i: Impact) => {
  counts[i.tipo] = (counts[i.tipo] ?? 0) + 1;
  const m = marks[mark++ % marks.length];
  m.position.set(i.x, i.y, i.z); m.scale.setScalar(0.5 + i.fuerza); m.visible = true; m.userData.life = 0.35;
  (m.material as THREE.MeshBasicMaterial).color.set(COLOR[i.tipo]);
});

const row = new THREE.Matrix4(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3(0, 0, 0);
function points(l: THREE.Line, first: number, n: number, a: Float32Array) {
  const p = l.geometry.attributes.position as THREE.BufferAttribute;
  for (let k = 0; k < n; k++) p.setXYZ(k, a[(first + k) * STRIDE], a[(first + k) * STRIDE + 1], a[(first + k) * STRIDE + 2]);
  p.needsUpdate = true;
}
let riders = 0, state: RiverState = { vars: { ...RIVER.start }, raftSide: 0 };
function draw(dt: number) {
  river.update(dt);
  const a = river.transforms(), t = river.time;
  raft.position.set(a[0], a[1], a[2]); raft.quaternion.set(a[3], a[4], a[5], a[6]);
  for (let i = 0; i < PLANKS * 2; i++) {
    const o = (BODY.plank + i) * STRIDE;
    planks.setMatrixAt(i, row.compose(at.set(a[o], a[o + 1], a[o + 2]), turn.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]), a[o + 7] ? one : none));
  }
  planks.instanceMatrix.needsUpdate = true;
  const r = BODY.ring * STRIDE;
  ring.position.set(a[r], a[r + 1], a[r + 2]); ring.visible = a[r + 7] > 0;
  points(rope, BODY.rope, NODES, a); points(left, BODY.spare, BREAK, a); points(right, BODY.spare + BREAK, NODES - BREAK, a); points(bridge, BODY.spare + BREAK - 1, 2, a);
  const c = BODY.cleat * STRIDE, line2 = tether.geometry.attributes.position as THREE.BufferAttribute;
  line2.setXYZ(0, a[r], a[r + 1], a[r + 2]); line2.setXYZ(1, a[c], a[c + 1], a[c + 2]); line2.needsUpdate = true;
  tether.visible = ring.visible;
  bridge.visible = state.vars.bridge === 'hanging';
  const p = water.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i) - 2.5, t));
  p.needsUpdate = true;
  const m = mesh.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < m.count; i++) m.setZ(i, river.net[1] * Math.exp(-(((m.getX(i) - river.net[0]) / 1.8) ** 2)));
  m.needsUpdate = true;
  people.forEach((q, i) => { const at = SEATS[riders][i]; q.visible = !!at; if (at) { q.position.x = at[0]; q.position.z = at[1]; } });
  for (const q of marks) if (q.visible && (q.userData.life -= dt) < 0) q.visible = false;
  log.textContent = `${river.engine}  t ${t.toFixed(2)}  ${river.busy ? 'playing' : 'rest'}\n${JSON.stringify(counts)}\n${BODIES} bodies`;
  renderer.render(scene, camera);
}

function go(vars: Partial<Vars>, side: 0 | 1 = state.raftSide, n = 0) {
  state = { vars: { ...state.vars, ...vars }, raftSide: side };
  flow = state.vars.current === 'strong' ? 1 : 0;
  riders = n;
  return river.playTo(state, { riders: n }).then((how) => { riders = 0; return how; });
}
function set(vars: Partial<Vars>, side: 0 | 1 = 0) {
  state = { vars: { ...RIVER.start, ...vars }, raftSide: side };
  flow = state.vars.current === 'strong' ? 1 : 0;
  river.applyState(state, 0);
}
const buttons: Record<string, () => void> = {
  reset: () => set({}), 'cross bridge': () => go({ bridge: 'fallen', rope: 'water', planks: flow ? 'net' : 'floating' }),
  'untie rope': () => go({ bridge: 'fallen', rope: 'hand', planks: flow ? 'net' : 'floating' }),
  'close gate': () => go({ current: 'slow' }), 'recover rope': () => go({ rope: 'hand' }), 'collect planks': () => go({ planks: 'hand' }),
  reinforce: () => go({ planks: 'raft' }), 'tie guide': () => go({ rope: 'guide' }), launch: () => go({ raft: 'net', rope: state.vars.rope === 'guide' ? 'hand' : state.vars.rope }),
  'fetch raft': () => go({ raft: 'shore' }), 'cross 2': () => go({}, state.raftSide ? 0 : 1, 2), 'cross 3': () => go({}, state.raftSide ? 0 : 1, 3),
  skip: () => river.skip(), 'pause/resume': () => (river.paused ? river.resume() : river.pause()),
};
for (const [name, run] of Object.entries(buttons)) {
  const b = document.createElement('button');
  b.textContent = name;
  b.onclick = run;
  document.getElementById('ui')!.append(b);
}
Object.assign(window, { river, go, set, draw });
if (!ask.has('manual')) {
  let last = performance.now();
  renderer.setAnimationLoop((now) => { draw((now - last) / 1000); last = now; });
} else draw(1 / 60);
document.body.dataset.ready = river.engine;
