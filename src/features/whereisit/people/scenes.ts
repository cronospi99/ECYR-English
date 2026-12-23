/**
 * "Where Is It?" · Buscar personas — los mismos lugares del juego, amueblados a ESCALA HUMANA (metros reales).
 *
 * En los modos de objetos cada mueble se deduce de su dibujo 2D y mide lo que haga falta para encajar en él (una banca
 * de parque con el asiento a 1,26 m, una puerta de 1,65 m, un sofá de 86 cm): al lado de una persona se vería falso.
 * Aquí cada pieza se escribe con sus medidas reales y se dibuja con los MISMOS constructores (anchors3d.ts / env3d.ts),
 * así que los otros modos no cambian. Las cajas 2D (etiquetas) se obtienen proyectando estas piezas.
 *
 * Mundo: cámara en (0, h, 0) mirando hacia -z; x a la derecha del jugador; suelo en y = 0. Todos los muebles miran a
 * la cámara. Sin three.js.
 */
import { TYPE, makeCamera, project, type AnchorType, type Cam, type Frame, type Kind, type World } from '../gfx/layout';
import type { AnchorDef, SceneDef } from '../engine';

/** What can be said about a piece (which relations make sense with it) and how its seat works. */
export interface PieceInfo {
  id: string; word: string;
  /** people can really stand behind it / at it / on it (a rug, the crossing) */
  behind?: boolean; at?: boolean; standOn?: boolean; under?: boolean; opposite?: boolean;
  /** seat: x offsets (from its centre) where somebody can sit, and the word that goes with it */
  seats?: number[]; seatPrep?: 'on' | 'in' | 'at';
  /** distance from the front edge of the seat to its back rest (where the back leans) */
  seatDepth?: number;
  /** only grown-ups / only children fit this seat */
  sit?: 'adult' | 'child';
  /** the piece named when somebody sits here ("sitting at the desk" on the desk's chair) */
  seatOf?: string;
  /** not used in sentences (it only furnishes the scene) */
  mute?: boolean;
}
export interface PeopleScene {
  id: string; world: World; info: Record<string, PieceInfo>;
  /** area where people may stand: [x0, z0 (far), x1, z1 (near)] */
  area: [number, number, number, number];
  /** who fits here */
  cast: string[];
  /** most people at once (by level: A1, A2, B1, B2) */
  crowd: [number, number, number, number];
  /** the two back corners of the room are in view: "in the corner" */
  corners?: boolean;
  /** pavements of the street, for "opposite" (z of the near edge of the far one and of the far edge of the near one) */
  road?: [number, number];
  scale: number;
}

/** Every seat of these scenes is this high, so the sitting pose fits all of them. */
export const SEAT_H = 0.46;

type Opt = Partial<PieceInfo> & { y0?: number; top?: number; wall?: boolean };
interface Made { frame: Frame; info: PieceInfo }

function piece(cam: Cam, type: AnchorType, id: string, word: string, cx: number, zf: number, w: number, h: number, d: number, o: Opt = {}): Made {
  const t = TYPE[type], y0 = o.y0 ?? 0, y1 = y0 + h, x0 = cx - w / 2, x1 = cx + w / 2;
  const { y0: _y, top, wall, ...info } = o;
  const seat = !!t.seat;
  const flat = !!t.flat;
  const f: Frame = {
    id, type, mount: wall ? 'wall' : flat ? 'flat' : 'floor', box: { x: 0, y: 0, w: 0, h: 0, z: 1 }, z2d: 1,
    x0, x1, zf, zb: zf - d, y0, y1, top: top ?? (seat ? SEAT_H : y1), solid: !!t.solid, clear: (t.clear ?? 0) * h, foot: t.foot ?? 1,
    surface: false, container: false, fade: false, water: !!t.water,
    shelves: type === 'building' ? Array.from({ length: Math.max(1, Math.round(h / 3)) }, (_, i, ) => (i * h) / Math.max(1, Math.round(h / 3)) + 0.08) : (t.shelves ?? []).map((s) => y0 + s * h),
    topZ: t.topZ ? [zf - d + t.topZ[0] * d, zf - d + t.topZ[1] * d] : undefined, human: true,
  };
  // the 2D box is the projection of the piece: labels and the camera close-up use it
  const pts = [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [zf, zf - d].map((z) => project(cam, [x, y, z]))));
  const sx = pts.map((p) => p.sx), sy = pts.map((p) => p.sy);
  const X0 = Math.max(0, Math.min(...sx)), X1 = Math.min(1, Math.max(...sx)), Y0 = Math.max(0, Math.min(...sy)), Y1 = Math.min(1, Math.max(...sy));
  f.box = { x: X0, y: Y0, w: Math.max(0.02, X1 - X0), h: Math.max(0.02, Y1 - Y0), z: 1 };
  return { frame: f, info: { id, word, ...info } };
}

interface Draft { id: string; kind: Kind; cam: { fov: number; pitch: number; h: number }; wallZ: number; side?: number; make: (p: P) => void; area: PeopleScene['area']; cast: string[]; crowd: PeopleScene['crowd']; road?: [number, number]; scale?: number }
type P = (type: AnchorType, id: string, word: string, cx: number, zf: number, w: number, h: number, d: number, o?: Opt) => void;

const ROOM_CAM = { fov: 24, pitch: 15, h: 3.3 };
const OUT_CAM = { fov: 26, pitch: 10, h: 3.3 };
const WZ = -10.6, SIDE = 3.35;
/** things on the back wall */
const hung = (y0: number): Opt => ({ wall: true, y0 });

const DRAFTS: Draft[] = [
  {
    id: 'living-room', kind: 'room', cam: ROOM_CAM, wallZ: WZ, side: SIDE, area: [-3.0, WZ + 0.25, 3.0, -6.95], crowd: [4, 4, 5, 5],
    cast: ['female-adult-01', 'female-adult-03', 'female-adult-08', 'male-adult-06', 'male-adult-12', 'male-adult-18', 'female-child-01', 'male-child-01', 'business-male-02', 'business-female-01', 'pilot-male-01', 'police-male-01', 'medical-female-01'],
    make(p) {
      p('window', 'window', 'window', -2.0, WZ + 0.08, 1.2, 1.15, 0.08, { ...hung(0.98), at: true });
      p('picture', 'picture', 'picture', -0.15, WZ + 0.05, 0.9, 0.62, 0.05, hung(1.4));
      p('bookshelf', 'bookshelf', 'bookshelf', 2.35, WZ + 0.38, 1.05, 1.85, 0.36, {});
      p('sofa', 'sofa', 'sofa', -0.35, -8.62, 1.95, 0.76, 0.92, { behind: true, seats: [-0.4, 0.4], seatPrep: 'on', seatDepth: 0.55 });
      p('armchair', 'armchair', 'armchair', -2.35, -7.75, 0.92, 0.76, 0.86, { behind: true, seats: [0], seatPrep: 'in', seatDepth: 0.5 });
      p('lamp', 'lamp', 'lamp', 1.62, -9.15, 0.36, 1.55, 0.36, { behind: false });
      p('table', 'table', 'coffee table', -0.35, -7.25, 1.0, 0.42, 0.52, {});
      p('tv', 'tv', 'TV', 2.35, -7.75, 1.05, 1.02, 0.45, { behind: true });
      p('plant', 'plant', 'plant', 1.42, -7.0, 0.42, 0.85, 0.4, {});
    },
  },
  {
    id: 'bedroom', kind: 'room', cam: ROOM_CAM, wallZ: WZ, side: SIDE, area: [-3.0, WZ + 0.25, 3.0, -6.95], crowd: [3, 3, 4, 4],
    cast: ['female-adult-05', 'female-adult-08', 'male-adult-01', 'male-adult-06', 'female-child-01', 'male-child-01', 'medical-female-01', 'medical-male-01'],
    make(p) {
      p('cupboard', 'wardrobe', 'wardrobe', -2.45, WZ + 0.62, 1.3, 2.0, 0.58, { at: false });
      p('window', 'window', 'window', -0.75, WZ + 0.08, 1.05, 1.0, 0.08, { ...hung(1.1), at: true });
      p('bed', 'bed', 'bed', 0.75, -8.35, 1.45, 0.95, 2.05, { seats: [0], seatPrep: 'on', seatDepth: 0.46, top: SEAT_H });
      p('nightstand', 'nightstand', 'nightstand', 1.78, WZ + 0.5, 0.46, 0.52, 0.42, {});
      p('clock', 'clock', 'clock', 0.75, WZ + 0.06, 0.34, 0.34, 0.06, hung(1.75));
      p('desk', 'desk', 'desk', 2.55, -8.35, 1.05, 0.75, 0.58, { at: true });
      p('chest', 'chest', 'chest of drawers', -2.72, -8.2, 0.85, 0.85, 0.5, {});
      p('box', 'box', 'toy box', -0.95, -7.05, 0.72, 0.42, 0.45, {});
    },
  },
  {
    id: 'park', kind: 'garden', cam: OUT_CAM, wallZ: -24, area: [-5.6, -15.8, 5.6, -8.75], crowd: [4, 5, 5, 6],
    cast: ['female-adult-01', 'female-adult-11', 'male-adult-01', 'male-adult-09', 'male-adult-12', 'female-child-01', 'male-child-01', 'gardener-male-01', 'police-male-01', 'medical-male-01', 'business-female-01', 'chef-female-01'],
    make(p) {
      p('kiosk', 'kiosk', 'kiosk', 0.55, -16.4, 2.5, 2.7, 1.9, { at: true });
      p('tree', 'big-tree', 'big tree', -4.5, -13.2, 3.2, 5.0, 2.8, { under: true });
      p('tree', 'small-tree', 'small tree', 5.0, -14.6, 2.1, 3.9, 1.9, {});
      p('bench', 'bench', 'bench', -1.95, -13.35, 1.7, 0.86, 0.58, { behind: true, seats: [-0.36, 0.36], seatPrep: 'on', seatDepth: 0.5 });
      p('bin', 'bin', 'bin', -0.35, -13.3, 0.55, 0.85, 0.55, {});
      p('flowerbed', 'flower-bed', 'flower bed', 2.75, -13.0, 1.9, 0.5, 0.95, { behind: true });
      p('swings', 'swings', 'swings', -3.05, -9.9, 2.3, 2.1, 1.3, {});
      p('pond', 'pond', 'pond', -0.05, -9.9, 2.2, 0.12, 1.35, { behind: true });
      p('picnic', 'picnic-table', 'picnic table', 2.7, -9.85, 1.75, 0.79, 1.5, { behind: true });
    },
  },
  {
    id: 'yard', kind: 'garden', cam: OUT_CAM, wallZ: -20, area: [-5.4, -16.2, 5.4, -8.75], crowd: [4, 4, 5, 6],
    cast: ['female-adult-05', 'female-adult-14', 'male-adult-03', 'male-adult-06', 'male-adult-15', 'female-child-01', 'male-child-01', 'gardener-male-01', 'construction-male-01', 'fire-male-01', 'police-male-01'],
    make(p) {
      p('fence', 'fence', 'fence', 1.1, -16.8, 9.4, 1.15, 0.12, {});
      p('shed', 'shed', 'shed', -4.6, -14.4, 2.3, 2.6, 2.0, {});
      p('tree', 'tree', 'tree', 4.75, -13.6, 2.9, 4.8, 2.6, { under: true });
      p('kennel', 'kennel', 'dog house', -1.55, -13.9, 0.95, 1.0, 1.05, { behind: true });
      p('flowerbed', 'flower-bed', 'flower bed', 1.55, -13.6, 1.9, 0.5, 0.95, { behind: true });
      p('tent', 'tent', 'tent', -2.95, -9.8, 1.9, 1.3, 1.9, { behind: true });
      p('pool', 'pool', 'paddling pool', 0.35, -9.75, 1.9, 0.3, 1.5, { behind: true });
      p('bench', 'bench', 'bench', 3.05, -10.35, 1.6, 0.86, 0.58, { behind: true, seats: [-0.34, 0.34], seatPrep: 'on', seatDepth: 0.5 });
      p('bin', 'bin', 'bin', 4.35, -10.35, 0.5, 0.8, 0.5, {});
    },
  },
  {
    id: 'classroom', kind: 'room', cam: ROOM_CAM, wallZ: WZ, side: SIDE, area: [-3.0, WZ + 0.25, 3.0, -6.95], crowd: [4, 4, 5, 5],
    cast: ['female-adult-03', 'female-adult-08', 'male-adult-01', 'male-adult-18', 'female-child-01', 'male-child-01', 'fire-male-01', 'medical-female-01', 'chef-female-01', 'pilot-male-01', 'police-male-01', 'construction-male-01'],
    make(p) {
      p('door', 'door', 'door', -2.65, WZ + 0.08, 0.98, 2.1, 0.08, { wall: true, at: true });
      p('whiteboard', 'whiteboard', 'whiteboard', -0.55, WZ + 0.08, 2.3, 1.15, 0.08, { ...hung(1.0), at: true });
      p('clock', 'clock', 'clock', 1.1, WZ + 0.06, 0.36, 0.36, 0.06, hung(1.85));
      p('window', 'window', 'window', 2.1, WZ + 0.08, 1.05, 1.1, 0.08, { ...hung(1.0), at: true });
      p('chair', 'tchair', 'chair', -0.55, -9.3, 0.5, 0.86, 0.5, { seats: [0], seatPrep: 'at', seatDepth: 0.43, seatOf: 'tdesk', mute: true, sit: 'adult' });
      p('desk', 'tdesk', "teacher's desk", -0.55, -8.35, 1.35, 0.75, 0.62, { behind: true, at: true });
      p('bookshelf', 'bookshelf', 'bookshelf', 2.75, -8.55, 0.95, 1.45, 0.38, {});
      p('desk', 'ldesk', 'left desk', -1.95, -7.15, 0.78, 0.7, 0.5, { behind: true, at: true });
      p('desk', 'rdesk', 'right desk', 1.05, -7.15, 0.78, 0.7, 0.5, { behind: true, at: true });
      p('bin', 'bin', 'bin', 2.35, -7.35, 0.4, 0.48, 0.4, {});
    },
  },
  {
    id: 'office', kind: 'room', cam: ROOM_CAM, wallZ: WZ, side: SIDE, area: [-3.0, WZ + 0.25, 3.0, -6.95], crowd: [4, 4, 5, 5],
    cast: ['female-adult-03', 'female-adult-11', 'male-adult-03', 'male-adult-12', 'business-female-01', 'business-male-02', 'construction-male-01', 'police-male-01', 'pilot-male-01', 'medical-female-01', 'fire-male-01'],
    make(p) {
      p('door', 'door', 'door', -2.65, WZ + 0.08, 0.98, 2.1, 0.08, { wall: true, at: true });
      p('whiteboard', 'whiteboard', 'whiteboard', -0.9, WZ + 0.08, 1.7, 1.05, 0.08, { ...hung(1.05), at: true });
      p('window', 'window', 'window', 1.0, WZ + 0.08, 1.05, 1.1, 0.08, { ...hung(1.0), at: true });
      p('bookshelf', 'bookshelf', 'bookshelf', 2.55, WZ + 0.38, 1.05, 1.85, 0.36, {});
      p('chair', 'chair', 'chair', -0.9, -9.0, 0.5, 0.86, 0.5, { seats: [0], seatPrep: 'at', seatDepth: 0.43, seatOf: 'desk', mute: true, sit: 'adult' });
      p('desk', 'desk', 'desk', -0.9, -8.05, 1.45, 0.75, 0.65, { behind: true, at: true });
      p('filing', 'filing', 'filing cabinet', 0.75, -8.75, 0.5, 1.12, 0.55, { behind: true });
      p('printer', 'printer', 'printer', -2.75, -8.35, 0.7, 0.98, 0.5, { at: true });
      p('sofa', 'sofa', 'sofa', 2.0, -7.3, 1.6, 0.76, 0.92, { behind: true, seats: [0], seatPrep: 'on', seatDepth: 0.55 });
      p('plant', 'plant', 'plant', -2.05, -6.95, 0.42, 0.85, 0.4, {});
    },
  },
  {
    id: 'kitchen', kind: 'room', cam: ROOM_CAM, wallZ: WZ, side: SIDE, area: [-3.0, WZ + 0.25, 3.0, -6.95], crowd: [4, 4, 5, 5],
    cast: ['female-adult-01', 'female-adult-14', 'male-adult-09', 'male-adult-15', 'chef-female-01', 'female-child-01', 'male-child-01', 'construction-male-01', 'gardener-male-01', 'fire-male-01', 'business-male-02'],
    make(p) {
      p('cupboard', 'cupboard', 'cupboard', -2.2, WZ + 0.36, 1.35, 0.72, 0.36, hung(1.5));
      p('window', 'window', 'window', 0.42, WZ + 0.08, 1.1, 1.0, 0.08, hung(1.2));
      p('clock', 'clock', 'clock', 1.5, WZ + 0.06, 0.34, 0.34, 0.06, hung(1.85));
      p('counter', 'counter', 'counter', -2.2, WZ + 0.64, 1.5, 0.9, 0.62, { at: true });
      p('oven', 'cooker', 'cooker', -1.1, WZ + 0.64, 0.62, 0.9, 0.62, { at: true });
      p('sink', 'sink', 'sink', 0.42, WZ + 0.64, 1.1, 0.9, 0.62, { at: true });
      p('fridge', 'fridge', 'fridge', 2.6, WZ + 0.78, 0.92, 1.85, 0.74, {});
      p('table', 'table', 'table', -0.3, -7.3, 1.5, 0.75, 0.8, { behind: true, at: true });
      p('chair', 'chair-l', 'left chair', -1.75, -7.45, 0.48, 0.86, 0.5, { behind: true, seats: [0], seatPrep: 'on', seatDepth: 0.43 });
      p('chair', 'chair-r', 'right chair', 1.15, -7.45, 0.48, 0.86, 0.5, { behind: true, seats: [0], seatPrep: 'on', seatDepth: 0.43 });
      p('bin', 'bin', 'bin', 1.55, WZ + 0.5, 0.42, 0.62, 0.42, {});
    },
  },
  {
    id: 'street', kind: 'street', cam: { fov: 26, pitch: 10, h: 3.5 }, wallZ: -17.4, area: [-5.8, -17.0, 5.8, -8.9], crowd: [4, 5, 5, 6], road: [-14.75, -11.1],
    cast: ['female-adult-08', 'female-adult-11', 'male-adult-01', 'male-adult-18', 'female-child-01', 'male-child-01', 'police-male-01', 'fire-male-01', 'construction-male-01', 'business-female-01', 'business-male-02', 'chef-female-01', 'medical-female-01', 'pilot-male-01'],
    make(p) {
      p('building', 'bank', 'bank', -4.15, -17.4, 3.9, 6.0, 2.6, { opposite: true, at: false });
      p('building', 'bakery', 'bakery', 0.0, -17.4, 3.9, 6.0, 2.6, { opposite: true, at: false });
      p('building', 'post-office', 'post office', 4.15, -17.4, 3.9, 6.0, 2.6, { opposite: true, at: false });
      p('crosswalk', 'crosswalk', 'zebra crossing', -0.3, -11.7, 2.6, 0.012, 2.65, { standOn: true });
      p('trafficlight', 'traffic-light', 'traffic light', 1.65, -10.45, 0.62, 2.55, 0.4, {});
      p('streetlight', 'street-light', 'street light', -2.35, -15.25, 0.95, 3.6, 0.42, {});
      p('busstop', 'bus-stop', 'bus stop', 3.35, -15.2, 2.3, 2.45, 1.2, { at: true, seats: [-0.32, 0.32], seatPrep: 'at', seatDepth: 0.42 });
      p('bench', 'bench', 'bench', -2.75, -9.75, 1.6, 0.86, 0.58, { behind: true, seats: [-0.34, 0.34], seatPrep: 'on', seatDepth: 0.5 });
      p('bin', 'bin', 'bin', 3.05, -9.75, 0.5, 0.85, 0.5, {});
    },
  },
];

const cache = new Map<string, PeopleScene>();
/** The human-scale version of a place (null when the place is not in this mode). */
export function peopleScene(id: string): PeopleScene | null {
  const hit = cache.get(id);
  if (hit) return hit;
  const d = DRAFTS.find((x) => x.id === id);
  if (!d) return null;
  const cam = makeCamera(d.cam);
  const made: Made[] = [];
  d.make((type, pid, word, cx, zf, w, h, dd, o) => { made.push(piece(cam, type, pid, word, cx, zf, w, h, dd, o)); });
  const wallSy = project(cam, [0, 0, d.wallZ]).sy;
  const world: World = { kind: d.kind, cam, wallZ: d.wallZ, backLine: wallSy, frames: made.map((m) => m.frame), nearZ: d.area[3] + 0.6, side: d.side };
  const s: PeopleScene = { id, world, info: Object.fromEntries(made.map((m) => [m.info.id, m.info])), area: d.area, cast: d.cast, crowd: d.crowd, corners: d.kind === 'room', road: d.road, scale: d.scale ?? 1 };
  cache.set(id, s);
  return s;
}
/** Places of this mode, in the game's own order. The bathroom is left out: nobody shares a bathroom with four people. */
export const PEOPLE_ROOMS = DRAFTS.map((d) => d.id);

/** A SceneDef for SceneView (labels, title): same id, so the backdrop and the colours are the place's own. */
export function sceneDefOf(s: PeopleScene, base: SceneDef): SceneDef {
  const anchors: AnchorDef[] = s.world.frames.filter((f) => !s.info[f.id]!.mute).map((f) => {
    const b = f.box;
    return { id: f.id, word: s.info[f.id]!.word, art: null, x: b.x, y: b.y, w: b.w, h: b.h, z: 1, surface: false, container: false };
  });
  return { ...base, anchors, objects: [], world: () => ({ ...s.world, rugs: undefined }) };
}
