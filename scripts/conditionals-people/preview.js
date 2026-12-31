/** Página de prueba (solo desarrollo): npm run dev y abrir /scripts/conditionals-people/preview.html[?lite=1&bare=1] */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadPerson, Person } from './person.js';
const q = new URLSearchParams(location.search), $ = (i) => document.getElementById(i), lite = q.has('lite');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: q.has('bare') }); renderer.setPixelRatio(q.has('bare') ? 1 : Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; document.body.prepend(renderer.domElement);
if (q.has('bare')) $('ui').style.display = $('info').style.display = 'none';
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, .1, 80); scene.fog = new THREE.Fog('#2a403d', 9, 34);
// fondo en degradado #223431 → #415750, como la galería
const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256; const cx = cv.getContext('2d'), gr = cx.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#415750'); gr.addColorStop(.6, '#2b413d'); gr.addColorStop(1, '#223431'); cx.fillStyle = gr; cx.fillRect(0, 0, 4, 256); scene.background = new THREE.CanvasTexture(cv); scene.background.colorSpace = THREE.SRGBColorSpace;
// reflejos: ventanales fríos arriba y al fondo, lámparas ámbar pequeñas
const env = new THREE.Scene(), box = (c, k, s, p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); env.add(m); };
box('#1c2a27', .5, [24, 14, 24], [0, 5, 0]); for (let i = -2; i <= 2; i++) box('#5d999f', 3.2, [2.6, 5, .2], [i * 3.4, 6, -11]); box('#4c9d9e', 1.8, [14, .2, 9], [0, 11.5, -2]); for (const [x, z] of [[-9, 3], [9, 1], [-6, 9]]) box('#d6a45c', 22, [.7, 1, .7], [x, 3.2, z]);
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .02).texture; scene.environmentIntensity = .62; pm.dispose();
const cold = new THREE.DirectionalLight('#b4d8d6', 1.9); cold.position.set(2.5, 7, -5.5); cold.castShadow = true; cold.shadow.mapSize.set(1024, 1024); Object.assign(cold.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 18 }); cold.shadow.bias = -.0006; cold.shadow.normalBias = .02;
const amber = new THREE.SpotLight('#ffc684', 44, 12, .8, .7, 1.8); amber.position.set(-3.1, 3.2, 3.0); amber.target.position.set(0, .9, 0); amber.castShadow = true; amber.shadow.mapSize.set(1024, 1024); amber.shadow.bias = -.0008; amber.shadow.normalBias = .02; scene.add(cold, amber, amber.target, new THREE.HemisphereLight('#6f9c9c', '#3a3a30', .9));
const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#26332f', roughness: .34, metalness: .1 })); floor.receiveShadow = true; scene.add(floor);
const kit = await loadPerson(renderer, q.get('id') ?? 'watchman-y', { lite });
const people = [new Person(kit, { lod: lite ? 1 : 0 }), new Person(kit, { coat: '#b7a650', height: .955, lod: lite ? 1 : 0 })]; people[1].root.position.set(1.15, 0, -.25); people[1].root.rotation.y = -.25; people.forEach((p) => scene.add(p.root)); people[1].mixer.update(2.1);
for (const n of kit.clips.keys()) $('clip').add(new Option(n)); $('clip').onchange = (e) => people.forEach((p) => p.play(e.target.value)); $('lod').onchange = (e) => people.forEach((p) => p.setLod(+e.target.value)); $('two').onchange = (e) => { people[1].root.visible = e.target.checked; };
const ctl = new OrbitControls(cam, renderer.domElement); cam.position.set(-1.6, 2.1, 5.2); ctl.target.set(.4, .95, 0); ctl.update();
addEventListener('resize', () => { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
/** Para las capturas: fija clip, instante, cámara (azimut y elevación en grados) y devuelve las cifras del fotograma. */
window.__show = ({ clip = 'idle', t = 0, az = 0, el = 8, dist = 4.6, fov = 28, at = [0, .93, 0], two = false, lod = 0, expr = 0, second = 1.15 }) => {
  scene.fog.near = dist + 3; scene.fog.far = dist + 26; people.forEach((p, i) => { p.pose(clip, (t + i * .37) % 1 * kit.clips.get(clip).duration); p.setLod(lod); }); people[1].root.visible = two; people[1].root.position.x = second; const a = az * Math.PI / 180, e = el * Math.PI / 180; cam.fov = fov; cam.position.set(at[0] + Math.sin(a) * Math.cos(e) * dist, at[1] + Math.sin(e) * dist, at[2] + Math.cos(a) * Math.cos(e) * dist); cam.lookAt(...at); cam.updateProjectionMatrix();
  for (const m of people[0].meshes) if (m.morphTargetDictionary) m.morphTargetInfluences[m.morphTargetDictionary.smile] = expr;
  renderer.shadowMap.autoUpdate = true; renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, cam); const i = renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, textures: i.memory.textures, geometries: i.memory.geometries, programs: i.programs.length };
};
window.__people = people; window.__ready = true;
if (!q.has('bare')) { const clk = new THREE.Timer(); renderer.setAnimationLoop((ms) => { clk.update(ms); const dt = Math.min(clk.getDelta(), .05); people.forEach((p) => p.update(dt)); ctl.update(); renderer.render(scene, cam); $('info').textContent = `${renderer.info.render.calls} llamadas · ${renderer.info.render.triangles.toLocaleString('es')} triángulos (con sombras)`; }); }
