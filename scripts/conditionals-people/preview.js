/** Página de prueba (solo desarrollo): las personas dentro de la escena real del juego.
 *  npx vite y abrir /scripts/conditionals-people/preview.html[?q=low]. Las capturas la manejan con window.show(). */
import * as THREE from 'three';
import { createRiverScene } from '/src/features/conditionals/scene/index.ts';
import { PEOPLE_SPOTS } from '/src/features/conditionals/scene/layout.ts';
import { loadPeople } from '/src/features/conditionals/people/index.ts';
const q = new URLSearchParams(location.search), tier = q.get('q') || 'medium', lite = tier === 'low';
const world = createRiverScene(document.getElementById('c'), { quality: tier });
const size = () => world.resize({ width: innerWidth, height: innerHeight }); size(); addEventListener('resize', size);
const kit = await loadPeople(world.renderer, { lite }); await world.loading;
let people = [], halo = [];
const clear = () => { people.forEach((p) => p.dispose()); people = []; halo.forEach((l) => l.removeFromParent()); halo = []; };
const add = ({ k, look = 0, at: [x, y, z], yaw = 0, clip = 'idle', t = 0, lod = lite ? 1 : 0 }) => { const p = kit.create(k, look); p.root.position.set(x, y, z); p.root.rotation.y = yaw; p.setLod(lod); p.play(clip, { fade: 0, at: t }); p.update(0); world.scene.add(p.root); people.push(p); return p; };
const spots = () => { for (const side of ['near']) for (const k of ['X', 'Y', 'Z']) PEOPLE_SPOTS[side][k].forEach(([x, y, z, a], i) => add({ k, look: i, at: [x, y, z], yaw: a, t: i * .37 })); };
window.show = ({ who, cam, flow = .4, light = true, hide = false }) => {
  clear(); world.setFlow(flow, true); if (who) who.forEach(add); else if (!hide) spots(); size();
  if (light) for (const p of people) { const v = p.lampPosition(new THREE.Vector3()); if (v) { const l = new THREE.PointLight('#ffb25a', 1.6, 5, 1.6); l.position.copy(v); l.layers.enableAll(); world.scene.add(l); halo.push(l); } }
  // la escena recoloca su cámara en cada fotograma: para ver de cerca, la nuestra se impone al actualizarla
  const c = world.camera; delete c.updateMatrixWorld;
  if (cam) c.updateMatrixWorld = function (f) { c.position.set(...cam.pos); c.near = .2; c.far = 160; c.fov = cam.fov; c.aspect = innerWidth / innerHeight; c.scale.setScalar(1); c.lookAt(...cam.at); c.updateProjectionMatrix(); THREE.PerspectiveCamera.prototype.updateMatrixWorld.call(c, f); };
  for (let i = 0; i < 2; i++) world.render(1 / 60); return world.stats();
};
window.lab = { world, kit, THREE, get people() { return people; } }; window.ready = true;
if (!q.has('still')) { spots(); let last = 0; const loop = (t) => { const dt = Math.min(.05, (t - last) / 1000); last = t; people.forEach((p) => p.update(dt)); world.render(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
