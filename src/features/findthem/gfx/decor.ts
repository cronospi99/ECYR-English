/**
 * "Find Them!" 3D — atrezo decorativo de los escenarios (no son anclas de la lección). Se hornea en el fondo
 * con instancias (una llamada por malla del modelo, no por copia). Unidades = las de las personas (≈ 1,75 de alto).
 * Ninguno de estos modelos es uno de los 14 tipos de ancla, salvo los que el escenario coloca solo en el fondo lejano.
 */
import * as THREE from 'three';
import { mulberry32 } from '../traits';
import { ANCHOR_KINDS, type AnchorType } from '../anchors';
import { anchorFrame, buildAnchor, Kit, labelTex, V, type PropModel } from './props';
import { plankMap, stripeMap } from './textures';

export type DecorKind =
  | 'bike_rack' | 'ice_cream_cart' | 'drinking_fountain' | 'planter' | 'signpost' | 'swings'
  | 'vending' | 'departures' | 'luggage_cart' | 'extinguisher' | 'platform_sign'
  | 'food_truck' | 'recycling' | 'hay' | 'toilets' | 'arch' | 'balloons' | 'light_tower'
  | 'shower' | 'lifeguard' | 'volley_net' | 'surfboards' | 'sandcastle' | 'cooler' | 'kayak';

const wheel = (K: Kit, mat: THREE.Material, p: THREE.Vector3, r: number, t = 0.03) => K.add(K.g(new THREE.TorusGeometry(r, t, 6, 18)), mat, p);

function bikeRack(K: Kit): void {
  const steel = K.std({ color: '#9aa3a8', metalness: 0.8, roughness: 0.35 });
  const tyre = K.std({ color: '#1b1b1b', roughness: 0.8 });
  for (let i = 0; i < 4; i++) K.add(K.g(new THREE.TorusGeometry(0.28, 0.02, 6, 16, Math.PI)), steel, V(-0.75 + i * 0.5, 0, 0), [0, Math.PI / 2, 0]);
  const cols = ['#d8553f', '#3d9ad1', '#5bb26a'];
  for (let b = 0; b < 3; b++) {
    const x = -0.5 + b * 0.5;
    const frame = K.std({ color: cols[b] as string, metalness: 0.4, roughness: 0.4 });
    for (const dz of [-0.42, 0.42]) wheel(K, tyre, V(x, 0.33, dz), 0.3);
    const tubes: [THREE.Vector3, THREE.Vector3][] = [[V(x, 0.33, -0.42), V(x, 0.62, -0.05)], [V(x, 0.62, -0.05), V(x, 0.33, 0.42)], [V(x, 0.62, -0.05), V(x, 0.7, 0.3)], [V(x, 0.33, -0.42), V(x, 0.33, 0.0)]];
    for (const [a, c] of tubes) {
      const d = c.clone().sub(a);
      const m = K.add(K.g(new THREE.CylinderGeometry(0.02, 0.02, d.length(), 6)), frame, a.clone().lerp(c, 0.5));
      m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    }
    K.box(0.05, 0.03, 0.14, K.std({ color: '#222' }), V(x, 0.7, -0.08));
    K.box(0.4, 0.03, 0.03, steel, V(x, 0.78, 0.32));
  }
}

function iceCreamCart(K: Kit): void {
  const body = K.std({ color: '#f5e6d0', roughness: 0.5 });
  K.box(1.2, 0.7, 0.6, body, V(0, 0.65, 0), undefined, 0.06);
  K.box(1.22, 0.12, 0.62, K.std({ color: '#e47bb0', roughness: 0.5 }), V(0, 0.95, 0), undefined, 0.03);
  for (const sx of [-1, 1]) wheel(K, K.std({ color: '#333' }), V(sx * 0.45, 0.22, 0.31), 0.2, 0.05);
  K.cyl(0.02, 0.02, 1.2, K.std({ color: '#ddd', metalness: 0.5 }), V(0, 1.55, 0), 8);
  K.add(K.g(new THREE.ConeGeometry(0.85, 0.35, 12, 1, true)), K.std({ map: stripeMap('#e47bb0', '#ffffff', 8), side: THREE.DoubleSide }), V(0, 2.1, 0));
  const scoop = ['#f7c6d9', '#fff3c4', '#9c6b4a'];
  for (let i = 0; i < 3; i++) {
    K.add(K.g(new THREE.ConeGeometry(0.06, 0.18, 8)), K.std({ color: '#d9a35c' }), V(-0.3 + i * 0.3, 1.1, 0.1), [Math.PI, 0, 0]);
    K.add(K.g(new THREE.SphereGeometry(0.07, 8, 6)), K.std({ color: scoop[i] as string }), V(-0.3 + i * 0.3, 1.24, 0.1));
  }
}

function drinkingFountain(K: Kit): void {
  const stone = K.std({ color: '#b9b3a8', roughness: 0.8 });
  K.cyl(0.14, 0.18, 0.9, stone, V(0, 0.45, 0), 12);
  K.cyl(0.26, 0.18, 0.12, stone, V(0, 0.95, 0), 16);
  K.cyl(0.02, 0.02, 0.12, K.std({ color: '#aab', metalness: 0.9, roughness: 0.2 }), V(0, 1.05, 0.1), 6);
}

function planter(K: Kit): void {
  const rng = mulberry32(5);
  K.box(1.2, 0.45, 0.5, K.std({ color: '#a8673f', roughness: 0.8 }), V(0, 0.225, 0), undefined, 0.04);
  K.box(1.1, 0.06, 0.42, K.std({ color: '#3b2a1e' }), V(0, 0.43, 0));
  const leaf = K.std({ color: '#3f7f38', roughness: 0.8 });
  const FL = ['#e79ab4', '#efd36a', '#d8553f', '#b49ad8'];
  for (let i = 0; i < 9; i++) {
    const x = -0.48 + i * 0.12;
    K.add(K.g(new THREE.SphereGeometry(0.1, 8, 6)), leaf, V(x, 0.52, (rng() - 0.5) * 0.2));
    K.add(K.g(new THREE.SphereGeometry(0.05, 6, 5)), K.std({ color: FL[i % 4] as string }), V(x, 0.62, (rng() - 0.5) * 0.2));
  }
}

function signpost(K: Kit): void {
  const wood = K.std({ map: plankMap([0.55, 0.4, 0.28]), roughness: 0.7 });
  K.box(0.1, 2.1, 0.1, wood, V(0, 1.05, 0));
  const B = ['#2f6b4f', '#2f6fb6', '#8a5c34'];
  for (let i = 0; i < 3; i++) {
    const s = i % 2 ? -1 : 1;
    K.box(0.75, 0.18, 0.04, K.std({ color: B[i] as string, roughness: 0.6 }), V(s * 0.32, 1.85 - i * 0.26, 0.06), [0, 0, s * 0.04]);
    K.add(K.g(new THREE.ConeGeometry(0.1, 0.12, 3)), K.std({ color: B[i] as string }), V(s * 0.75, 1.85 - i * 0.26, 0.06), [0, 0, -s * Math.PI / 2]);
  }
}

function swings(K: Kit): void {
  const frame = K.std({ color: '#d8553f', metalness: 0.4, roughness: 0.45 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl(0.04, 0.04, 2.3, frame, V(sx * 1.1, 1.1, sz * 0.45), 8, [sz * 0.2, 0, 0]);
  K.cyl(0.05, 0.05, 2.3, frame, V(0, 2.2, 0), 8, [0, 0, Math.PI / 2]);
  const chain = K.std({ color: '#888', metalness: 0.9 });
  for (const x of [-0.5, 0.5]) {
    for (const dx of [-0.18, 0.18]) K.cyl(0.01, 0.01, 1.6, chain, V(x + dx, 1.4, 0), 4);
    K.box(0.45, 0.04, 0.18, K.std({ color: '#3d9ad1' }), V(x, 0.6, 0));
  }
}

function vending(K: Kit): void {
  K.box(0.9, 1.9, 0.7, K.std({ color: '#2f6fb6', metalness: 0.3, roughness: 0.4 }), V(0, 0.95, 0), undefined, 0.04);
  K.box(0.6, 1.3, 0.02, K.m(new THREE.MeshPhysicalMaterial({ color: '#1d2a33', roughness: 0.05, clearcoat: 1 })), V(-0.08, 1.1, 0.36));
  const C = ['#f0c24c', '#3d9ad1', '#5bb26a', '#e47bb0'];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) K.box(0.1, 0.18, 0.05, K.std({ color: C[(r + c) % 4] as string, emissive: C[(r + c) % 4] as string, emissiveIntensity: 0.2 }), V(-0.3 + c * 0.14, 0.62 + r * 0.3, 0.33));
  K.box(0.14, 0.5, 0.03, K.std({ color: '#eee', emissive: '#ffffff', emissiveIntensity: 0.3 }), V(0.33, 1.2, 0.36));
}

function departures(K: Kit): void {
  const frame = K.std({ color: '#2b3034', metalness: 0.5, roughness: 0.4 });
  for (const sx of [-1, 1]) K.cyl(0.05, 0.05, 2.6, frame, V(sx * 0.9, 1.3, 0), 8);
  K.box(2.1, 1.0, 0.15, frame, V(0, 2.3, 0), undefined, 0.03);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#0b0f12'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#ffb53a'; g.font = '700 17px monospace';
  ['10:15  LONDON     2', '10:24  OXFORD     1', '10:32  BRIGHTON   3', '10:45  YORK       2', '10:58  BATH       1'].forEach((l, i) => g.fillText(l, 8, 22 + i * 23));
  const t = K.t(new THREE.CanvasTexture(c));
  t.colorSpace = THREE.SRGBColorSpace;
  K.add(K.g(new THREE.PlaneGeometry(1.95, 0.88)), K.m(new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.8, roughness: 0.4 })), V(0, 2.3, 0.08));
}

function luggageCart(K: Kit): void {
  const steel = K.std({ color: '#9aa3a8', metalness: 0.8, roughness: 0.35 });
  K.box(1.4, 0.05, 0.7, steel, V(0, 0.35, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) wheel(K, K.std({ color: '#222' }), V(sx * 0.6, 0.15, sz * 0.3), 0.12, 0.04);
  K.cyl(0.025, 0.025, 0.7, steel, V(-0.72, 0.7, 0), 6);
  const C = ['#2f6fb6', '#d8553f', '#3b3b3b', '#f0c24c'];
  const S: [number, number, number, number][] = [[-0.3, 0.6, 0.5, 0.25], [0.3, 0.5, 0.45, 0.3], [-0.25, 0.3, 0.4, 0.25], [0.3, 0.3, 0.35, 0.25]];
  let y = 0.38;
  S.forEach(([x, w, h, d], i) => { K.box(w, h, d * 1.6, K.std({ color: C[i] as string, roughness: 0.5 }), V(x, (i < 2 ? y : y + 0.5) + h / 2, 0), undefined, 0.04); if (i === 1) y = 0.38; });
}

function extinguisher(K: Kit): void {
  K.box(0.5, 0.9, 0.3, K.std({ color: '#e9e4da', roughness: 0.6 }), V(0, 0.95, 0), undefined, 0.03);
  K.cyl(0.12, 0.12, 0.6, K.std({ color: '#d32f2f', metalness: 0.3, roughness: 0.35 }), V(0, 0.85, 0.12), 14);
  K.box(0.5, 0.12, 0.02, K.std({ color: '#d32f2f' }), V(0, 1.45, 0.16));
}

function platformSign(K: Kit): void {
  const frame = K.std({ color: '#2b3034', metalness: 0.5 });
  K.cyl(0.05, 0.05, 2.8, frame, V(0, 1.4, 0), 8);
  K.box(0.9, 0.55, 0.06, frame, V(0, 2.6, 0));
  K.add(K.g(new THREE.PlaneGeometry(0.84, 0.5)), K.m(new THREE.MeshStandardMaterial({ map: K.t(labelTex('2', '#2f6fb6', '#ffffff', 128, 80)), roughness: 0.5 })), V(0, 2.6, 0.035));
}

function foodTruck(K: Kit): void {
  const body = K.std({ color: '#f0c24c', roughness: 0.45, metalness: 0.2 });
  K.box(3.2, 1.9, 1.7, body, V(0, 1.35, 0), undefined, 0.15);
  K.box(1.0, 1.3, 1.6, body, V(1.95, 1.05, 0), undefined, 0.15);
  K.box(0.05, 0.6, 1.3, K.m(new THREE.MeshPhysicalMaterial({ color: '#33424d', roughness: 0.05, clearcoat: 1 })), V(2.45, 1.3, 0));
  K.box(2.0, 0.8, 0.04, K.std({ color: '#2a1d16' }), V(-0.2, 1.55, 0.86));
  K.box(2.2, 0.08, 0.35, K.std({ color: '#ffffff' }), V(-0.2, 1.15, 0.95));
  K.add(K.g(new THREE.PlaneGeometry(2.3, 0.5)), K.std({ map: stripeMap('#d8553f', '#ffffff', 10), side: THREE.DoubleSide }), V(-0.2, 2.05, 1.05), [-0.7, 0, 0]);
  K.add(K.g(new THREE.PlaneGeometry(1.8, 0.3)), K.m(new THREE.MeshStandardMaterial({ map: K.t(labelTex('TACOS', '#d8553f', '#fff4cf', 320, 64)), emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0.1 })), V(-0.2, 2.42, 0.86));
  for (const x of [-1.0, 1.6]) for (const z of [-0.85, 0.85]) K.add(K.g(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 14)), K.std({ color: '#222' }), V(x, 0.32, z), [Math.PI / 2, 0, 0]);
}

function recycling(K: Kit): void {
  const C = ['#2f6fb6', '#f0c24c', '#5bb26a'];
  C.forEach((c, i) => {
    K.box(0.55, 0.95, 0.55, K.std({ color: c, roughness: 0.5 }), V(-0.62 + i * 0.62, 0.475, 0), undefined, 0.05);
    K.box(0.6, 0.08, 0.6, K.std({ color: '#2b3034' }), V(-0.62 + i * 0.62, 0.98, 0), undefined, 0.03);
  });
}

function hay(K: Kit): void {
  const straw = K.std({ color: '#d9b45a', roughness: 0.95 });
  for (let i = 0; i < 3; i++) K.box(1.0, 0.5, 0.55, straw, V(-0.55 + i * 0.55 + (i === 2 ? -0.27 : 0), i === 2 ? 0.75 : 0.25, 0), [0, i * 0.1, 0], 0.08);
  K.box(1.0, 0.5, 0.55, straw, V(0.8, 0.25, 0.3), [0, 0.6, 0], 0.08);
}

function toilets(K: Kit): void {
  const C = ['#2f6fb6', '#2f6fb6', '#5bb26a'];
  C.forEach((c, i) => {
    const x = -0.85 + i * 0.85;
    K.box(0.8, 2.2, 0.8, K.std({ color: c, roughness: 0.5 }), V(x, 1.1, 0), undefined, 0.04);
    K.box(0.84, 0.1, 0.84, K.std({ color: '#e9eef2' }), V(x, 2.25, 0), undefined, 0.04);
    K.box(0.5, 1.7, 0.02, K.std({ color: '#e9eef2' }), V(x, 0.95, 0.41));
  });
}

function arch(K: Kit): void {
  const C = ['#d8553f', '#f0c24c', '#2f6fb6', '#5bb26a', '#e47bb0'];
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) K.box(0.5, 0.6, 0.5, K.std({ color: C[(i + (sx > 0 ? 2 : 0)) % 5] as string, roughness: 0.6 }), V(sx * 2.2, 0.3 + i * 0.6, 0), undefined, 0.06);
  K.box(4.9, 0.7, 0.3, K.std({ color: '#5b3f7a' }), V(0, 3.35, 0), undefined, 0.06);
  K.add(K.g(new THREE.PlaneGeometry(4.6, 0.55)), K.m(new THREE.MeshStandardMaterial({ map: K.t(labelTex('FESTIVAL', '#5b3f7a', '#ffd977', 512, 64)), roughness: 0.6 })), V(0, 3.35, 0.16));
}

function balloons(K: Kit): void {
  const rng = mulberry32(9);
  const C = ['#ff5fa2', '#4fd6ff', '#ffc14d', '#9d7bff', '#7ddc5a', '#ff7a45'];
  K.cyl(0.03, 0.04, 1.2, K.std({ color: '#ddd' }), V(0, 0.6, 0), 6);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const p = V(Math.cos(a) * 0.3 * rng(), 1.9 + rng() * 0.7, Math.sin(a) * 0.3 * rng());
    K.add(K.g(new THREE.SphereGeometry(0.2, 12, 10)), K.std({ color: C[i % 6] as string, roughness: 0.25, metalness: 0.1 }), p, undefined, V(1, 1.2, 1));
    const d = p.clone().sub(V(0, 1.2, 0));
    const m = K.add(K.g(new THREE.CylinderGeometry(0.004, 0.004, d.length(), 3)), K.std({ color: '#eee' }), V(0, 1.2, 0).lerp(p, 0.5));
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  }
}

function lightTower(K: Kit): void {
  const truss = K.std({ color: '#c7c9cc', metalness: 0.8, roughness: 0.35 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl(0.03, 0.03, 5.5, truss, V(sx * 0.2, 2.75, sz * 0.2), 6);
  for (let i = 0; i < 6; i++) K.box(0.44, 0.03, 0.44, truss, V(0, 0.5 + i * 0.95, 0));
  K.box(1.4, 0.12, 0.2, truss, V(0, 5.5, 0.1));
  for (let i = 0; i < 4; i++) K.add(K.g(new THREE.CircleGeometry(0.12, 12)), K.std({ color: '#fff', emissive: '#fff1c4', emissiveIntensity: 1.4 }), V(-0.5 + i * 0.33, 5.35, 0.25), [0.3, 0, 0]);
}

function shower(K: Kit): void {
  const steel = K.std({ color: '#c9d1d6', metalness: 0.85, roughness: 0.25 });
  K.box(0.9, 0.08, 0.9, K.std({ map: plankMap([0.7, 0.55, 0.4]) }), V(0, 0.04, 0));
  K.cyl(0.05, 0.05, 2.4, steel, V(0, 1.2, -0.3), 10);
  K.cyl(0.03, 0.03, 0.5, steel, V(0, 2.35, -0.08), 8, [Math.PI / 2, 0, 0]);
  K.cyl(0.12, 0.06, 0.08, steel, V(0, 2.3, 0.16), 12);
}

function lifeguard(K: Kit): void {
  const wood = K.std({ color: '#f2efe6', roughness: 0.6 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl(0.06, 0.06, 2.0, wood, V(sx * 0.7, 1.0, sz * 0.6), 8, [0, 0, -sx * 0.08]);
  K.box(1.8, 1.2, 1.5, K.std({ color: '#d8553f', roughness: 0.5 }), V(0, 2.6, 0), undefined, 0.05);
  K.box(1.2, 0.5, 0.03, K.m(new THREE.MeshPhysicalMaterial({ color: '#33424d', roughness: 0.05, clearcoat: 1 })), V(0, 2.75, 0.76));
  K.add(K.g(new THREE.ConeGeometry(1.4, 0.5, 4)), K.std({ color: '#f2efe6' }), V(0, 3.45, 0), [0, Math.PI / 4, 0]);
  for (let i = 0; i < 5; i++) K.box(0.8, 0.05, 0.12, wood, V(0, 0.3 + i * 0.4, 1.0 + i * 0.12), [0.3, 0, 0]);
  K.add(K.g(new THREE.TorusGeometry(0.22, 0.06, 8, 16)), K.std({ color: '#ff7a45' }), V(0.6, 2.4, 0.77));
}

function volleyNet(K: Kit): void {
  const pole = K.std({ color: '#e9eef2', metalness: 0.4 });
  for (const sx of [-1, 1]) K.cyl(0.05, 0.05, 2.5, pole, V(sx * 3.2, 1.25, 0), 8);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.strokeStyle = '#ffffff'; g.lineWidth = 3;
  for (let i = 0; i <= 64; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
  const t = K.t(new THREE.CanvasTexture(c));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(24, 3);
  K.add(K.g(new THREE.PlaneGeometry(6.4, 0.9)), K.m(new THREE.MeshStandardMaterial({ map: t, alphaMap: t, transparent: true, side: THREE.DoubleSide, color: '#ffffff' })), V(0, 2.0, 0));
  K.box(6.4, 0.08, 0.02, K.std({ color: '#ffffff' }), V(0, 2.45, 0));
  K.add(K.g(new THREE.SphereGeometry(0.11, 12, 10)), K.std({ color: '#f6efe2' }), V(1.2, 0.11, 0.8));
}

function surfboards(K: Kit): void {
  const C = [['#3d9ad1', '#ffffff'], ['#f0c24c', '#d8553f'], ['#5bb26a', '#ffffff']];
  C.forEach(([a, b], i) => {
    const m = K.add(K.g(new THREE.CapsuleGeometry(0.22, 1.5, 4, 12)), K.std({ map: stripeMap(a as string, b as string, 3), roughness: 0.3 }), V(-0.5 + i * 0.5, 0.95, 0), [0.15, 0, (i - 1) * 0.12], V(1, 1, 0.18));
    m.castShadow = true;
  });
}

function sandcastle(K: Kit): void {
  K.root.scale.setScalar(0.62); // castillo de niño (≈ 0,6 de alto), no una torre
  const sand = K.std({ color: '#e2c48e', roughness: 0.95 });
  K.cyl(0.5, 0.6, 0.35, sand, V(0, 0.175, 0), 16);
  for (const [x, z] of [[-0.35, 0.2], [0.35, 0.2], [0, -0.3]]) {
    K.cyl(0.13, 0.15, 0.45, sand, V(x, 0.5, z), 10);
    K.add(K.g(new THREE.ConeGeometry(0.14, 0.2, 10)), sand, V(x, 0.82, z));
  }
  K.cyl(0.2, 0.25, 0.4, sand, V(0, 0.55, 0), 12);
  K.box(0.12, 0.08, 0.01, K.std({ color: '#d8553f' }), V(0.06, 0.95, 0));
  K.cyl(0.006, 0.006, 0.25, K.std({ color: '#ddd' }), V(0, 0.85, 0), 4);
}

function cooler(K: Kit): void {
  K.box(0.7, 0.45, 0.42, K.std({ color: '#2f6fb6', roughness: 0.4 }), V(0, 0.225, 0), undefined, 0.05);
  K.box(0.72, 0.1, 0.44, K.std({ color: '#f2efe6', roughness: 0.4 }), V(0, 0.48, 0), undefined, 0.04);
  K.box(0.95, 0.04, 1.8, K.std({ map: stripeMap('#e47bb0', '#ffffff', 6), roughness: 0.95 }), V(0.9, 0.02, 0.2), [0, 0.3, 0]);
}

function kayak(K: Kit): void {
  K.add(K.g(new THREE.CapsuleGeometry(0.3, 2.6, 4, 14)), K.std({ color: '#ff7a45', roughness: 0.35 }), V(0, 0.22, 0), [0, 0, Math.PI / 2], V(1, 0.55, 1));
  K.add(K.g(new THREE.TorusGeometry(0.24, 0.04, 6, 14)), K.std({ color: '#222' }), V(0, 0.4, 0), [Math.PI / 2, 0, 0]);
  const paddle = K.add(K.g(new THREE.CylinderGeometry(0.02, 0.02, 2.0, 6)), K.std({ color: '#ddd' }), V(0.2, 0.45, 0.45), [0, 0, Math.PI / 2 - 0.1]);
  paddle.castShadow = true;
}

const BUILD: Record<DecorKind, (K: Kit) => void> = {
  bike_rack: bikeRack, ice_cream_cart: iceCreamCart, drinking_fountain: drinkingFountain, planter, signpost, swings,
  vending, departures, luggage_cart: luggageCart, extinguisher, platform_sign: platformSign,
  food_truck: foodTruck, recycling, hay, toilets, arch, balloons, light_tower: lightTower,
  shower, lifeguard, volley_net: volleyNet, surfboards, sandcastle, cooler, kayak,
};

export function buildDecor(kind: DecorKind): PropModel {
  const K = new Kit();
  BUILD[kind](K);
  return K.done();
}

/** Lo que usa cada escenario (para la prueba de cobertura). */
export const SCENE_DECOR: Record<'park' | 'station' | 'festival' | 'beach', DecorKind[]> = {
  park: ['bike_rack', 'ice_cream_cart', 'drinking_fountain', 'planter', 'signpost', 'swings'],
  station: ['vending', 'departures', 'luggage_cart', 'extinguisher', 'platform_sign', 'planter'],
  festival: ['food_truck', 'recycling', 'hay', 'toilets', 'arch', 'balloons', 'light_tower'],
  beach: ['shower', 'lifeguard', 'volley_net', 'surfboards', 'sandcastle', 'cooler', 'kayak'],
};

// ───────────────────────── atrezo como sprite (bandas de personas) ─────────────────────────


/**
 * Atrezo que puede ir DENTRO de las bandas de personas: pequeño/mediano y que no se confunda con un tipo de ancla
 * (fuera: bebedero ≈ fuente, máquina expendedora ≈ máquina de boletos, señal de andén ≈ parada, reciclaje ≈ caneca).
 */
export const BAND_DECOR: Record<'park' | 'station' | 'festival' | 'beach', DecorKind[]> = {
  park: ['bike_rack', 'ice_cream_cart', 'planter', 'signpost'],
  station: ['luggage_cart', 'planter'],
  festival: ['hay', 'balloons', 'planter'],
  beach: ['surfboards', 'sandcastle', 'cooler', 'kayak', 'shower'],
};

export type PropKind = AnchorType | DecorKind;
export const isAnchorKind = (k: PropKind): k is AnchorType => k in ANCHOR_KINDS;

const SPRITE_YAW = 0.2, SPRITE_PITCH = (7 * Math.PI) / 180;
const frames = new Map<DecorKind, { w: number; h: number; m: number; bw: number; bh: number }>();
/**
 * Encuadre (unidades) del sprite de un atrezo, medido sobre el modelo girado como en el render: ancho simétrico
 * respecto al punto de apoyo, alto y margen inferior (lo que asoma por delante baja al proyectar). `bw/bh` es la
 * caja opaca aproximada (para no tapar ni chocar con personas).
 */
export function decorFrame(kind: DecorKind): { w: number; h: number; m: number; bw: number; bh: number } {
  const hit = frames.get(kind);
  if (hit) return hit;
  const model = buildDecor(kind);
  model.root.rotation.y = SPRITE_YAW;
  model.root.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(model.root);
  model.dispose();
  const half = Math.max(Math.abs(b.min.x), Math.abs(b.max.x));
  const f = { w: half * 2 + 0.3, h: b.max.y + 0.3, m: Math.max(0.12, b.max.z * Math.sin(SPRITE_PITCH) + 0.08), bw: b.max.x - b.min.x, bh: b.max.y };
  frames.set(kind, f);
  return f;
}
export function propFrame(kind: PropKind): { w: number; h: number; m: number } {
  return isAnchorKind(kind) ? anchorFrame(kind) : decorFrame(kind);
}
export function buildProp(kind: PropKind): PropModel {
  return isAnchorKind(kind) ? buildAnchor(kind) : buildDecor(kind);
}
