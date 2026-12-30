#!/usr/bin/env node
/** The shared 3D savings (src/lib/gfx): what is on screen is always sent, and cutting a mesh changes nothing in it. npm run test:gfx */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from 'three';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.location ??= { search: '' };
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const { Swarm, lookFrom } = await jiti.import(path.join(ROOT, 'src/lib/gfx/swarm.ts'));
const { detail, faceOut, zoneInstances, zoneMesh } = await jiti.import(path.join(ROOT, 'src/lib/gfx/zones.ts'));
let seed = 7, pass = 0, fail = 0;
const rnd = (k = 1) => ((seed = (seed * 16807) % 2147483647) / 2147483647) * k;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const o = new T.Object3D(), v = new T.Vector3(), m4 = new T.Matrix4(), fr = new T.Frustum(), ball = new T.Sphere();

// 1. things on the move: from any camera, whatever touches the picture is sent, each with its own colour
let lost = 0, wrong = 0;
for (let k = 0; k < 150; k++) {
  const n = 60, m = new T.InstancedMesh(new T.BoxGeometry(2, 3, 10), new T.MeshBasicMaterial(), n), cam = new T.PerspectiveCamera(50 + rnd(25), 0.5 + rnd(2), 0.1, 2600);
  for (let i = 0; i < n; i++) m.setColorAt(i, new T.Color().setRGB(i / n, 0, 0));
  const s = new Swarm([m], 6);
  for (let step = 0; step < 3; step++) {
    cam.position.set(rnd(400), rnd(30), rnd(400)); cam.lookAt(rnd(400), rnd(20), rnd(400)); cam.rotateZ(rnd(6)); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); lookFrom(cam);
    fr.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const need = new Set(), xs = [];
    for (let i = 0; i < n; i++) { o.position.set(rnd(400), 0, rnd(400)); o.updateMatrix(); xs.push(o.position.x); if (fr.intersectsSphere(ball.set(o.position, 5.3))) need.add(i); s.put(i, o.matrix); }
    s.done();
    for (let j = 0; j < m.count; j++) { const x = m.instanceMatrix.array[j * 16 + 12], i = xs.findIndex((q) => Math.abs(q - x) < 1e-4); if (Math.abs(m.instanceColor.array[j * 3] - i / n) > 1e-5) wrong++; need.delete(i); }
    lost += need.size;
  }
}
lookFrom(null);
ok(lost === 0, `${lost} things on screen were not sent`); ok(wrong === 0, `${wrong} things changed colour`);

// 2. a mesh in zones: the same triangles, once each, and every one inside its zone's sphere
const tri = (g, a, b) => { const P = g.attributes.position, U = g.attributes.uv, ix = g.index, out = []; for (let t = a; t < b; t += 3) { let k = ''; for (let j = 0; j < 3; j++) { const i = ix ? ix.getX(t + j) : t + j; k += [P.getX(i), P.getY(i), P.getZ(i), U.getX(i), U.getY(i)].map((x) => x.toFixed(4)).join() + ';'; } out.push(k); } return out; };
for (const g of [new T.TorusKnotGeometry(300, 60, 400, 24), new T.TorusKnotGeometry(300, 60, 400, 24).toNonIndexed()]) {
  const n = g.index ? g.index.count : g.attributes.position.count, before = tri(g, 0, n).sort().join(), z = zoneMesh(new T.Mesh(g, new T.MeshBasicMaterial()), { size: 90, tris: 500 });
  ok(z.length > 10, 'it is cut'); ok(z.flatMap((m) => tri(m.geometry, m.geometry.drawRange.start, m.geometry.drawRange.start + m.geometry.drawRange.count)).sort().join() === before, 'same triangles');
  let out = 0;
  for (const m of z) { const q = m.geometry, r = q.drawRange; for (let i = r.start; i < r.start + r.count; i++) if (v.fromBufferAttribute(q.attributes.position, q.index ? q.index.getX(i) : i).distanceTo(q.boundingSphere.center) > q.boundingSphere.radius + 1e-3) out++; }
  ok(out === 0, `${out} corners outside their zone`);
}

// 3. a crowd in zones: everybody is there once, and far zones take the simpler shape and come back
const n = 900, crowd = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), new T.MeshBasicMaterial(), n), ph = new Float32Array(n);
for (let i = 0; i < n; i++) { o.position.set(rnd(600), 0, rnd(60)); o.updateMatrix(); crowd.setMatrixAt(i, o.matrix); crowd.setColorAt(i, new T.Color(i / n, 0, 0)); ph[i] = i; }
crowd.geometry.setAttribute('aPh', new T.InstancedBufferAttribute(ph, 1));
const low = new T.SphereGeometry(1, 6, 5), zs = zoneInstances(crowd, { size: 45, pad: 1, min: 24, far: [{ at: 45, shape: low }] }), who = [];
for (const z of zs) for (let i = 0; i < z.count; i++) { const a = z.geometry.attributes.aPh.array[i]; who.push(a); z.getMatrixAt(i, m4); crowd.getMatrixAt(a, o.matrix); if (!m4.equals(o.matrix) || Math.abs(z.instanceColor.array[i * 3] - crowd.instanceColor.array[a * 3]) > 1e-6) wrong++; }
ok(zs.length > 8 && who.sort((a, b) => a - b).every((a, i) => a === i), 'everybody once'); ok(wrong === 0, 'each with their place and colour');
const look = detail(zs), near = zs.map((z) => z.geometry), tris = () => zs.reduce((s, z) => s + z.geometry.index.count, 0), all = tris();
look(new T.Vector3(0, 2, 30)); ok(tris() < all * 0.6, 'far ones are simpler'); ok(zs.every((z, i) => z.geometry === near[i] || z.boundingSphere.center.distanceTo(new T.Vector3(0, 2, 30)) - z.boundingSphere.radius >= 45), 'near ones are not');
ok(zs.every((z) => z.geometry.attributes.aPh.count === z.count), 'each keeps its own rhythm');
look(new T.Vector3(1e6, 0, 0)); ok(zs.every((z, i) => z.geometry !== near[i]), 'all simple from afar');

// 4. turned to face out: every normal flips, nothing moves
const box = new T.BoxGeometry(2, 2, 2).toNonIndexed(); for (const a of Object.values(box.attributes)) void a; faceOut(box).computeVertexNormals();
let inn = 0; for (let i = 0; i < box.attributes.position.count; i++) if (v.fromBufferAttribute(box.attributes.position, i).dot(new T.Vector3().fromBufferAttribute(box.attributes.normal, i)) < 0) inn++;
ok(inn === box.attributes.position.count, 'faceOut turns every face');

console.log(`3D compartido: ${pass} comprobaciones correctas, ${fail} fallos`);
process.exit(fail ? 1 : 0);
