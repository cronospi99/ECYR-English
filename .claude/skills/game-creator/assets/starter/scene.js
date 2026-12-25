// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha)
// SPDX-License-Identifier: MIT
// id: er-5c360d91
// The smallest complete use of engine.js: a place, some things in it, weather and a slow camera. Start here for art, a title scene or a new game.
import { THREE, createWorld, createTerrain, groundMaterial, createParticles, noise, fbm, hash, random, lerp, smooth } from './engine.js';
const world = createWorld(document.getElementById('view'), { palette: 'night' }), { scene, camera, uniforms } = world, home = [0, -30];
const height = (x, z) => { const d = Math.hypot(x, z + 30), far = smooth(60, 900, d); return fbm(x * .006 + 7, z * .006 + 3) * 34 * smooth(10, 160, d) + far * far * 250 * (.25 + Math.pow(1 - Math.abs(fbm(x * .0016 + 20, z * .0016, 5) * 2 - .95), 2)) + noise(x * .05, z * .05) * .9; };
const snow = groundMaterial(world, { base: [.80, .84, .90], shade: [.72, .77, .86], ripples: .16, grain: .4, glint: 1.6, soft: .6, roughness: .8 }), land = createTerrain(world, { height, mat: snow });

const firs = (() => { // one fir: skirts of drooping boughs, snow where they face up
  const g = new THREE.BufferGeometry(), v = [], c = [], ix = [], R = random(4); let n = 0;
  for (let k = 0; k < 11; k++) { const t = k / 10, y = lerp(.12, .93, t), r = lerp(.30, .035, t), A = 22; for (let i = 0; i <= A; i++) { const a = i / A * 6.283 + k, tip = r * (i % 2 ? 1 : .60) * (.85 + .3 * R()); v.push(Math.cos(a) * .012, y + .14 * (1 - t) + .035, Math.sin(a) * .012, Math.cos(a) * tip, y - .05 * (1 - t), Math.sin(a) * tip); c.push(.9, .9, .9, .1, .1, .1); if (i < A) ix.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); n += 2; } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  const m = world.material(new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide, vertexColors: true }), { vertex: 'transformed.x+=sin(uTime*1.3+instanceMatrix[3].x)*.006*position.y*position.y;', color: 'float load=smoothstep(.25,.75,vColor.r+.35*(vnoise(vWP.xz*3.+vWP.y*4.)-.5)); diffuseColor.rgb=mix(vec3(.018,.035,.032),vec3(.72,.78,.86),load);' });
  const mesh = new THREE.InstancedMesh(g, m, 2600), o = new THREE.Object3D(); let q = 0; for (let i = 0; q < 2600 && i < 20000; i++) { const x = (hash(i, 1) - .5) * 900, z = (hash(i, 2) - .5) * 900 - 60; if (Math.hypot(x - home[0], z - home[1]) < 17 || (Math.abs(x) < 9 + z * .1 && z > -30) || noise(x * .014, z * .014) < .5 - .25 * smooth(400, 80, Math.hypot(x, z))) continue; const s = 5 + 11 * hash(i, 3); o.position.set(x, height(x, z) - .5, z); o.rotation.y = i; o.scale.set(s, s * (1.1 + .3 * hash(i, 4)), s); o.updateMatrix(); mesh.setMatrixAt(q++, o.matrix); }
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); return mesh; })();

{ // a cabin with a light on: one warm thing in a cold picture
  const g = new THREE.Group(), y = height(...home); g.position.set(home[0], y - .2, home[1]); g.rotation.y = -.5; scene.add(g);
  const wood = world.material(new THREE.MeshStandardMaterial({ color: new THREE.Color(.10, .055, .035), roughness: .9 }), { normal: 'normal=normalize(normal-(viewMatrix*vec4(0.,cos(vWP.y*21.)*.5,0.,0.)).xyz);' }), white = world.material(new THREE.MeshStandardMaterial({ color: new THREE.Color(.78, .83, .9), roughness: .85 })), lit = world.material(new THREE.MeshStandardMaterial({ color: 0, emissive: new THREE.Color(1, .50, .17), emissiveIntensity: 5 }));
  const put = (geo, m, x, h, z, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, h, z); o.rotation.z = rz; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const s = new THREE.Shape([[-3, 0], [3, 0], [3, 2.5], [0, 5], [-3, 2.5]].map(p => new THREE.Vector2(...p))); put(new THREE.ExtrudeGeometry(s, { depth: 7, bevelEnabled: false }), wood, 0, 0, -3.5); for (const k of [-1, 1]) put(new THREE.BoxGeometry(4.7, .42, 8.2, 1, 1, 1), white, k * 1.83, 3.95, 0, -k * .695); put(new THREE.BoxGeometry(.8, 2.6, .8), wood, 1.5, 4.8, -1.5); put(new THREE.BoxGeometry(1, .25, 1), white, 1.5, 6.2, -1.5);
  for (const x of [-1.6, 1.6]) put(new THREE.BoxGeometry(1.1, 1.1, .1), lit, x, 1.6, 3.5); for (const z of [-1.5, 1.5]) put(new THREE.BoxGeometry(.1, 1.1, 1.2), lit, 3, 1.6, z); const lamp = new THREE.PointLight(new THREE.Color(1, .48, .17), 160, 45, 1.8); lamp.position.set(1.5, 1.9, 6); g.add(lamp);
}
const flakes = createParticles(world, { max: 4000, color: [.8, .88, 1], gravity: .8, drag: 1.2, wind: [.8, -.6, .4], opacity: .8, blur: .8 }), smoke = createParticles(world, { max: 400, color: [.5, .55, .68], gravity: -.9, drag: .8, wind: [1.1, .3, .5], opacity: .16 }), at = new THREE.Vector3(); let t = 0;
function frame(dt) { t += dt; const a = Math.sin(t * .05) * .45, d = 30, x = home[0] + Math.sin(a) * d, z = home[1] + Math.cos(a) * d; camera.fov = camera.aspect < 1 ? 66 : 46; camera.updateProjectionMatrix(); camera.position.set(x, height(x, z) + 2.4, z); camera.lookAt(at.set(home[0], height(...home) + 8.5, home[1])); world.shadowAt(at); land.update(x, z);
  for (let i = 0; i < 9; i++) flakes.emit(x + (Math.random() - .5) * 46, camera.position.y + 9 * Math.random() + 2, z - Math.random() * 40 + 4, 0, -1, 0, .035 + Math.random() * .05, 9); if (Math.random() < dt * 7) smoke.emit(home[0] + 2, height(...home) + 6.6, home[1] - .6, 0, 1.2, 0, .8, 6); flakes.update(); smoke.update(); }
frame(1 / 60); land.update(0, 0, 1e9); world.run({ frame }); const w = document.getElementById('wait'); w.style.opacity = 0; w.style.pointerEvents = 'none';
