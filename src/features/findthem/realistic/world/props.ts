/**
 * Mobiliario y piezas reutilizables de los escenarios. Cada función añade geometría al Batch (se funde por
 * material) y devuelve su obstáculo para las colisiones y, si aplica, los asientos o sitios para personas.
 */
import * as T from 'three/webgpu';
import { bumpMap, float, mx_noise_float, positionWorld, time, uv, vec2, vec3, mix, color } from 'three/tsl';
import { bar, box, curbRing, cyl, local, roundBox, v3, type Batch, type Kit, type Obstacle } from './kit';
import * as TX from './tex';


export interface Seat { x: number; z: number; yaw: number }
export interface Built { obs: Obstacle[]; seats?: Seat[] }

const circle = (x: number, z: number, r: number): Obstacle => ({ kind: 'circle', x, z, r });
const rect = (x: number, z: number, hx: number, hz: number, rot: number): Obstacle => ({ kind: 'box', x, z, hx, hz, rot });

/** Pone una geometría local (x, y, z en el sistema del objeto) en el mundo. */
function put(b: Batch, g: T.BufferGeometry, mat: string | T.Material, ox: number, oz: number, rot: number, lx = 0, ly = 0, lz = 0, extraRot: [number, number, number] = [0, 0, 0], o: { shadow?: boolean } = {}) {
  const [x, z] = local(ox, oz, rot, lx, lz);
  b.add(g, mat, [x, ly, z], [extraRot[0], rot + extraRot[1], extraRot[2]], 1, o);
}

/** Banca de parque: listones de madera y patas de hierro fundido. Mira hacia +z local. */
export function bench(b: Batch, x: number, z: number, rot: number, len = 1.8): Built {
  const half = len / 2;
  for (let i = 0; i < 4; i++) put(b, roundBox(len, 0.04, 0.1, 0.012, 1), 'wood', x, z, rot, 0, 0.46, -0.2 + i * 0.13);
  for (let i = 0; i < 3; i++) put(b, roundBox(len, 0.1, 0.035, 0.01, 1), 'wood', x, z, rot, 0, 0.64 + i * 0.135, -0.31 - i * 0.03, [-0.22, 0, 0]);
  for (const lx of [-half + 0.12, half - 0.12]) {
    put(b, box(0.05, 0.46, 0.05), 'iron', x, z, rot, lx, 0, 0.14);
    put(b, box(0.05, 0.95, 0.05), 'iron', x, z, rot, lx, 0, -0.28, [-0.12, 0, 0]);
    put(b, box(0.05, 0.04, 0.56), 'iron', x, z, rot, lx, 0.42, -0.06);
    put(b, bar(v3(0, 0.62, 0.2), v3(0, 0.62, -0.2), 0.022, 6), 'iron', x, z, rot, lx, 0, 0); // apoyabrazos
    put(b, box(0.05, 0.16, 0.05), 'iron', x, z, rot, lx, 0.46, 0.18);
  }
  const seats: Seat[] = [];
  const n = len > 1.6 ? 2 : 1;
  for (let k = 0; k < n; k++) {
    const lx = n === 1 ? 0 : (k === 0 ? -0.42 : 0.42);
    const [sx, sz] = local(x, z, rot, lx, 0.05);
    seats.push({ x: sx, z: sz, yaw: rot });
  }
  const [cx, cz] = local(x, z, rot, 0, -0.06);
  return { obs: [rect(cx, cz, half, 0.36, rot)], seats };
}

/** Farol clásico (poste de hierro, brazo y linterna). */
export function lamp(b: Batch, x: number, z: number, rot = 0, h = 3.6): Built {
  b.add(cyl(0.13, 0.16, 0.35, 12), 'iron', [x, 0, z]);
  b.add(cyl(0.045, 0.07, h, 10), 'iron', [x, 0, z]);
  b.add(new T.TorusGeometry(0.06, 0.015, 6, 12).rotateX(Math.PI / 2), 'iron', [x, h * 0.55, z]);
  put(b, bar(v3(0, h, 0), v3(0, h + 0.15, 0.45), 0.025, 6), 'iron', x, z, rot);
  put(b, cyl(0.09, 0.17, 0.32, 8), 'glass', x, z, rot, 0, h - 0.17, 0.45, [Math.PI, 0, 0]);
  put(b, new T.SphereGeometry(0.075, 10, 6), 'bulb', x, z, rot, 0, h - 0.06, 0.45, [0, 0, 0], { shadow: false });
  put(b, new T.ConeGeometry(0.22, 0.14, 8).translate(0, 0.07, 0), 'iron', x, z, rot, 0, h, 0.45);
  return { obs: [circle(x, z, 0.14)] };
}

/** Papelera. */
export function bin(b: Batch, x: number, z: number): Built {
  b.add(cyl(0.22, 0.2, 0.75, 14, true), 'greenPaint', [x, 0.05, z]);
  b.add(new T.TorusGeometry(0.22, 0.02, 6, 14).rotateX(Math.PI / 2), 'iron', [x, 0.8, z]);
  b.add(cyl(0.05, 0.05, 0.05, 8), 'iron', [x, 0, z]);
  return { obs: [circle(x, z, 0.26)] };
}

/** Bolardo / poste bajo. */
export function bollard(b: Batch, x: number, z: number): Built {
  b.add(cyl(0.08, 0.1, 0.8, 10), 'iron', [x, 0, z]);
  b.add(new T.SphereGeometry(0.085, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 'iron', [x, 0.8, z]);
  return { obs: [circle(x, z, 0.12)] };
}

/** Agua animada: ondas en la normal (TSL), reflejos del entorno. */
export function waterMaterial(kit: Kit, tint = 0x2f6f93): T.Material {
  const m = kit.own(new T.MeshStandardNodeMaterial({ roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.88 }));
  const p = positionWorld.xz;
  const t = time.mul(0.6);
  const height = mx_noise_float(p.mul(1.6).add(vec2(t, t.mul(0.7)))).add(mx_noise_float(p.mul(3.7).sub(vec2(t.mul(0.8), t))).mul(0.5));
  m.normalNode = bumpMap(height, float(0.035));
  m.colorNode = mix(color(tint), color(0x6fb4cf), mx_noise_float(p.mul(0.7).add(t.mul(0.2))).mul(0.5).add(0.5).mul(0.35));
  return m;
}

/** Fuente de piedra con dos platos y chorro animado. Devuelve el agua para animarla. */
export function fountain(b: Batch, kit: Kit, parent: T.Object3D, x: number, z: number, r = 2.2): Built {
  b.add(curbRing(r, 0.55, 0.32, 72), 'stone', [x, 0, z]);
  b.add(new T.CylinderGeometry(r + 0.16, r + 0.2, 0.55, 72, 1, true).translate(0, 0.275, 0), 'stone', [x, 0, z]);
  b.add(new T.TorusGeometry(r, 0.16, 8, 72).rotateX(Math.PI / 2), 'stone', [x, 0.56, z]);
  b.add(cyl(0.28, 0.4, 1.5, 20), 'stone', [x, 0, z]);
  b.add(new T.LatheGeometry([new T.Vector2(0, 0), new T.Vector2(0.9, 0.08), new T.Vector2(1.05, 0.22), new T.Vector2(0.98, 0.26), new T.Vector2(0.2, 0.12)], 40), 'stone', [x, 1.45, z]);
  b.add(cyl(0.12, 0.18, 0.7, 14), 'stone', [x, 1.6, z]);
  b.add(new T.LatheGeometry([new T.Vector2(0, 0), new T.Vector2(0.45, 0.05), new T.Vector2(0.52, 0.16), new T.Vector2(0.1, 0.08)], 32), 'stone', [x, 2.25, z]);
  const wm = waterMaterial(kit);
  const pool = new T.Mesh(new T.CircleGeometry(r - 0.02, 72).rotateX(-Math.PI / 2), wm);
  pool.position.set(x, 0.42, z);
  pool.receiveShadow = true;
  const top = new T.Mesh(new T.CircleGeometry(0.94, 40).rotateX(-Math.PI / 2), wm);
  top.position.set(x, 1.66, z);
  // chorros: cilindros abiertos con material de agua translúcida que "corre" (UV animada)
  const jetMat = kit.own(new T.MeshStandardNodeMaterial({ transparent: true, roughness: 0.05, depthWrite: false, side: T.DoubleSide }));
  const flow = mx_noise_float(vec2(uv().x.mul(12), uv().y.mul(6).add(time.mul(3)))).mul(0.5).add(0.5);
  jetMat.colorNode = vec3(0.82, 0.92, 1);
  jetMat.opacityNode = flow.mul(0.45).add(0.2);
  const jet = new T.Mesh(new T.CylinderGeometry(0.05, 0.09, 0.9, 10, 1, true).translate(0, 0.45, 0), jetMat);
  jet.position.set(x, 2.3, z);
  const curtain = new T.Mesh(new T.CylinderGeometry(1.02, 1.35, 1.2, 40, 1, true).translate(0, -0.6, 0), jetMat);
  curtain.position.set(x, 1.68, z);
  const curtain2 = new T.Mesh(new T.CylinderGeometry(0.5, 0.95, 0.6, 32, 1, true).translate(0, -0.3, 0), jetMat);
  curtain2.position.set(x, 2.38, z);
  parent.add(pool, top, jet, curtain, curtain2);
  for (const m of [pool, top, jet, curtain, curtain2]) kit.ownGeo(m.geometry);
  return { obs: [circle(x, z, r + 0.24)] };
}

/** Jardinera rectangular con bordillo, tierra y flores (instancias de color). */
export function flowerBed(b: Batch, kit: Kit, parent: T.Object3D, x: number, z: number, w: number, d: number, rot: number, palette = [0xe63946, 0xf4a261, 0xffd166, 0xf1faee, 0xc77dff], seed = 1): Built {
  const t = 0.14;
  put(b, box(w, 0.32, t), 'stone', x, z, rot, 0, 0, d / 2 - t / 2);
  put(b, box(w, 0.32, t), 'stone', x, z, rot, 0, 0, -d / 2 + t / 2);
  put(b, box(t, 0.32, d - 2 * t), 'stone', x, z, rot, w / 2 - t / 2, 0, 0);
  put(b, box(t, 0.32, d - 2 * t), 'stone', x, z, rot, -w / 2 + t / 2, 0, 0);
  put(b, box(w - 2 * t, 0.26, d - 2 * t), 'soil', x, z, rot);
  const R = TX.rng(seed * 7 + 3);
  const lite = kit.q.lite;
  const count = Math.round(w * d * (lite ? 14 : 30));
  const stems = new T.InstancedMesh(kit.sharedGeo('flowerLeaf', () => new T.ConeGeometry(0.06, 0.22, 5).translate(0, 0.11, 0)), kit.mat('hedge'), count);
  const heads = new T.InstancedMesh(kit.sharedGeo('flowerHead', () => new T.IcosahedronGeometry(0.045, 1)), kit.mat('whitePaint'), count);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), col = new T.Color();
  const headMat = kit.flowerMat();
  heads.material = headMat;
  for (let i = 0; i < count; i++) {
    const lx = (R() - 0.5) * (w - 0.35), lz = (R() - 0.5) * (d - 0.35);
    const [wx, wz] = local(x, z, rot, lx, lz);
    const sc = 0.8 + R() * 0.6;
    m4.compose(p.set(wx, 0.24, wz), q.setFromEuler(new T.Euler((R() - 0.5) * 0.3, R() * 6, (R() - 0.5) * 0.3)), s.setScalar(sc));
    stems.setMatrixAt(i, m4);
    m4.compose(p.set(wx, 0.24 + 0.22 * sc, wz), q, s.setScalar(sc * (0.8 + R() * 0.5)));
    heads.setMatrixAt(i, m4);
    heads.setColorAt(i, col.setHex(palette[Math.floor(R() * palette.length)]));
  }
  for (const m of [stems, heads]) { m.castShadow = false; m.receiveShadow = true; m.computeBoundingSphere(); parent.add(m); }
  return { obs: [rect(x, z, w / 2, d / 2, rot)] };
}

/** Seto recortado (caja redondeada con textura de hojas por ruido). */
export function hedge(b: Batch, x: number, z: number, w: number, d: number, rot: number, h = 0.9): Built {
  put(b, roundBox(w, h, d, 0.12, 2), 'hedgeLeaf', x, z, rot);
  return { obs: [rect(x, z, w / 2, d / 2, rot)] };
}

/** Valla de barrotes metálicos entre dos puntos (solo decoración del borde; su obstáculo lo da el área). */
export function fence(b: Batch, ax: number, az: number, bx: number, bz: number, h = 1.1, mat = 'iron') {
  const len = Math.hypot(bx - ax, bz - az);
  const n = Math.max(2, Math.round(len / 0.16));
  for (const y of [0.12, h - 0.06]) b.add(bar(v3(ax, y, az), v3(bx, y, bz), 0.018, 5), mat);
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    b.add(cyl(0.011, 0.011, h, 5), mat, [x, 0, z], 0, 1, { shadow: i % 3 === 0 });
    if (i % 12 === 0) b.add(cyl(0.035, 0.035, h + 0.12, 8), mat, [x, 0, z]);
  }
}

/** Sombrilla con mesa (puestos de helado, cafés). */
export function umbrellaTable(b: Batch, kit: Kit, x: number, z: number, cloth: T.Material, chairs = 2, seed = 0): Built {
  b.add(cyl(0.035, 0.035, 2.3, 8), 'chrome', [x, 0, z]);
  b.add(new T.ConeGeometry(1.25, 0.42, 8, 1, true).translate(0, 2.3, 0), cloth, [x, 0, z], seed);
  b.add(cyl(0.45, 0.45, 0.04, 20), 'whitePaint', [x, 0.72, z]);
  b.add(cyl(0.05, 0.25, 0.72, 10), 'iron', [x, 0, z]);
  const obs: Obstacle[] = [circle(x, z, 0.5)];
  for (let i = 0; i < chairs; i++) {
    const a = seed + (i / chairs) * Math.PI * 2;
    const cx = x + Math.sin(a) * 0.85, cz = z + Math.cos(a) * 0.85;
    put(b, box(0.42, 0.04, 0.42), 'whitePaint', cx, cz, a + Math.PI, 0, 0.44);
    put(b, box(0.42, 0.42, 0.04), 'whitePaint', cx, cz, a + Math.PI, 0, 0.46, -0.2);
    for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) put(b, box(0.03, 0.44, 0.03), 'chrome', cx, cz, a + Math.PI, lx, 0, lz);
    obs.push(circle(cx, cz, 0.3));
  }
  void kit;
  return { obs };
}

/** Carrito de helados con sombrilla a rayas. */
export function iceCreamCart(b: Batch, kit: Kit, x: number, z: number, rot: number): Built {
  const stripe = kit.pictureMat(stripeTex(kit, ['#ffffff', '#ff6fa3']), { roughness: 0.7, side: T.DoubleSide });
  put(b, roundBox(1.4, 0.8, 0.7, 0.06), 'whitePaint', x, z, rot, 0, 0.3, 0);
  put(b, roundBox(1.42, 0.14, 0.72, 0.04), 'pinkPaint', x, z, rot, 0, 0.82, 0);
  put(b, box(1.2, 0.04, 0.5), 'glass', x, z, rot, 0, 0.96, 0);
  for (const sx of [-0.55, 0.55]) put(b, new T.TorusGeometry(0.22, 0.05, 8, 18).rotateY(Math.PI / 2), 'rubber', x, z, rot, sx, 0.22, 0.38);
  put(b, cyl(0.025, 0.025, 1.9, 6), 'chrome', x, z, rot, 0.4, 0.3, 0);
  put(b, new T.ConeGeometry(1.0, 0.35, 10, 1, true).translate(0, 0.17, 0), stripe, x, z, rot, 0.4, 2.15, 0);
  return { obs: [rect(x, z, 0.8, 0.5, rot)] };
}

export function stripeTex(kit: Kit, colors: string[], count = 8): T.CanvasTexture {
  const t = TX.stripes(colors, 256, count);
  kit.ownTex(t);
  return t;
}

/** Caja con UV por módulo (ventanas por piso) para fachadas: u = ancho/vano, v = alto/piso. */
export function wallBox(w: number, h: number, d: number, bay: number, floor: number): T.BufferGeometry {
  const g = new T.BoxGeometry(w, h, d).translate(0, h / 2, 0);
  const uvA = g.attributes.uv as T.BufferAttribute;
  // caras: +x, -x, +y, -y, +z, -z (4 vértices cada una)
  const span = [d, d, w, w, w, w];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    if (f === 2 || f === 3) { uvA.setXY(i, 0.01, 0.01); continue; }
    uvA.setXY(i, uvA.getX(i) * (span[f] / bay), uvA.getY(i) * (h / floor));
  }
  return g;
}

/** Material de fachada (ventanas repetidas). */
export function facadeMat(kit: Kit, seed: number, o: Parameters<typeof TX.facade>[2]): T.Material {
  const f = TX.facade(kit.q.lite ? 256 : 512, seed, o);
  [f.map, f.roughnessMap, f.normalMap, f.emissiveMap].forEach((t) => kit.ownTex(t));
  return kit.own(new T.MeshStandardMaterial({ map: f.map, roughnessMap: f.roughnessMap, normalMap: f.normalMap, emissiveMap: f.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 1, metalness: 0 }));
}

/** Edificio: muros con ventanas, zócalo, cornisa y azotea con detalles. Devuelve su obstáculo. */
export function building(b: Batch, _kit: Kit, x: number, z: number, w: number, d: number, floors: number, rot: number, facade: T.Material, o: { floorH?: number; bay?: number; trim?: string; roof?: string } = {}): Built {
  const fh = o.floorH ?? 3.2, bay = o.bay ?? 2.2, h = floors * fh;
  put(b, wallBox(w, h - 0.6, d, bay, fh), facade, x, z, rot, 0, 0.6, 0);
  put(b, box(w + 0.1, 0.6, d + 0.1), o.trim ?? 'concrete', x, z, rot);
  put(b, box(w + 0.5, 0.3, d + 0.5), o.trim ?? 'concrete', x, z, rot, 0, h, 0);
  put(b, box(w, 0.06, d), o.roof ?? 'concrete', x, z, rot, 0, h + 0.3, 0);
  // parapeto y equipos en la azotea
  put(b, box(w + 0.5, 0.5, 0.15), o.trim ?? 'concrete', x, z, rot, 0, h + 0.3, d / 2 + 0.17);
  put(b, box(w + 0.5, 0.5, 0.15), o.trim ?? 'concrete', x, z, rot, 0, h + 0.3, -d / 2 - 0.17);
  put(b, box(1.6, 0.9, 1.2), 'steel', x, z, rot, -w * 0.25, h + 0.3, 0);
  put(b, box(0.9, 0.7, 0.9), 'steel', x, z, rot, w * 0.22, h + 0.3, d * 0.15);
  // cornisas por piso
  for (let f = 1; f < floors; f++) put(b, box(w + 0.12, 0.08, d + 0.12), o.trim ?? 'concrete', x, z, rot, 0, f * fh + 0.02, 0, [0, 0, 0], { shadow: false });
  return { obs: [rect(x, z, w / 2 + 0.1, d / 2 + 0.1, rot)] };
}

/** Letrero luminoso o pintado sobre una fachada. */
export function sign(b: Batch, kit: Kit, text: string, x: number, z: number, rot: number, w: number, h: number, y: number, o: Parameters<typeof TX.signTexture>[1]) {
  const tex = TX.signTexture(text, o);
  const m = kit.pictureMat(tex, { roughness: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18 });
  put(b, new T.PlaneGeometry(w, h), m, x, z, rot, 0, y, 0, [0, 0, 0], { shadow: false });
  put(b, box(w + 0.12, h + 0.12, 0.08).translate(0, -(h + 0.12) / 2, -0.05), 'whitePaint', x, z, rot, 0, y + (h + 0.12) / 2, 0);
}

/** Puesto de feria: mostrador, techo de lona a rayas, banderines y letrero. Mira hacia +z local. */
export function stall(b: Batch, kit: Kit, x: number, z: number, rot: number, colors: [string, string], label: string, goods: string): Built {
  const cloth = kit.pictureMat(stripeTex(kit, colors, 10), { roughness: 0.8, side: T.DoubleSide });
  const w = 2.6, d = 1.8;
  for (const [lx, lz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) put(b, cyl(0.04, 0.04, 2.4, 8), 'woodLight', x, z, rot, lx, 0, lz);
  put(b, box(w, 1.0, 0.5), 'woodLight', x, z, rot, 0, 0, d / 2 - 0.25);
  put(b, box(w + 0.1, 0.05, 0.6), 'wood', x, z, rot, 0, 1.0, d / 2 - 0.25);
  put(b, box(w, 2.4, 0.05), 'woodLight', x, z, rot, 0, 0, -d / 2);
  // techo a dos aguas de lona
  const roof = new T.PlaneGeometry(w + 0.4, 1.25, 1, 1);
  put(b, roof.clone(), cloth, x, z, rot, 0, 2.62, 0.47, [-Math.PI / 2 + 0.42, 0, 0], {});
  put(b, roof, cloth, x, z, rot, 0, 2.62, -0.47, [-Math.PI / 2 - 0.42, 0, 0], {});
  // faldón festoneado del frente
  const valance = new T.PlaneGeometry(w + 0.4, 0.28);
  put(b, valance, cloth, x, z, rot, 0, 2.2, 1.05);
  sign(b, kit, label, ...local(x, z, rot, 0, 1.07), rot, 2.0, 0.42, 2.38, { bg: colors[1], fg: '#ffffff', w: 1024, h: 220, border: '#ffffff' });
  // mercancía sobre el mostrador
  const R = TX.rng(label.length * 13);
  const goodsMat = goods === 'fruit' ? ['orangePaint', 'redPaint', 'yellowPaint', 'greenPaint'] : goods === 'toys' ? ['bluePaint', 'redPaint', 'yellowPaint', 'purplePaint'] : ['pinkPaint', 'whitePaint', 'orangePaint', 'yellowPaint'];
  for (let i = 0; i < 14; i++) {
    const lx = -w / 2 + 0.25 + (i % 7) * ((w - 0.5) / 6), lz = d / 2 - 0.35 + Math.floor(i / 7) * 0.2;
    const g = goods === 'toys' ? new T.BoxGeometry(0.14, 0.14 + R() * 0.12, 0.12).translate(0, 0.08, 0) : new T.SphereGeometry(0.07 + R() * 0.03, 10, 8).translate(0, 0.07, 0);
    put(b, g, goodsMat[i % 4], x, z, rot, lx, 1.03, lz, [0, R(), 0], { shadow: false });
  }
  const [cx, cz] = local(x, z, rot, 0, 0);
  return { obs: [rect(cx, cz, w / 2 + 0.1, d / 2 + 0.1, rot)] };
}

/** Cadena de bombillos entre postes (feria): catenaria con bombillos de colores. */
export function stringLights(b: Batch, pts: [number, number, number][], sag = 0.5) {
  const colors = ['bulb', 'bulbColor'];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1];
    const n = 14;
    let prev = v3(ax, ay, az);
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const p = v3(ax + (bx - ax) * t, ay + (by - ay) * t - Math.sin(t * Math.PI) * sag, az + (bz - az) * t);
      b.add(bar(prev, p, 0.008, 4), 'blackPlastic', [0, 0, 0], 0, 1, { shadow: false });
      if (k < n) b.add(new T.SphereGeometry(0.05, 8, 6), colors[k % 2], [p.x, p.y - 0.06, p.z], 0, 1, { shadow: false });
      prev = p;
    }
  }
}

/** Banderines triangulares de colores entre dos puntos. */
export function bunting(b: Batch, kit: Kit, a: [number, number, number], c: [number, number, number], sag = 0.4) {
  const mats = ['redPaint', 'yellowPaint', 'bluePaint', 'greenPaint', 'orangePaint', 'purplePaint'];
  const n = Math.max(4, Math.round(Math.hypot(c[0] - a[0], c[2] - a[2]) / 0.45));
  const yaw = Math.atan2(c[0] - a[0], c[2] - a[2]) + Math.PI / 2;
  let prev = v3(a[0], a[1], a[2]);
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    const p = v3(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (c[2] - a[2]) * t);
    b.add(bar(prev, p, 0.006, 3), 'blackPlastic', [0, 0, 0], 0, 1, { shadow: false });
    const tri = new T.BufferGeometry();
    tri.setAttribute('position', new T.Float32BufferAttribute([-0.15, 0, 0, 0.15, 0, 0, 0, -0.32, 0], 3));
    tri.computeVertexNormals();
    const mid = prev.clone().lerp(p, 0.5);
    b.add(tri, kit.doubleSided(mats[k % mats.length]), [mid.x, mid.y, mid.z], yaw, 1, { shadow: false });
    prev = p;
  }
}
