/**
 * Reparto de la multitud de un escenario (sin three.js ni modelos: recibe una fábrica de personajes). Lo usa el
 * mundo 3D y también la prueba de evasión sin render (scripts/test-findthem-avoidance.mjs).
 *
 * Orden: conversaciones, sentados en asientos que existen (bancas, mesas de picnic), personas de pie en sitios con
 * nombre (con una acción que tiene sentido allí), de pie en cualquier parte y, por último, caminantes y corredores.
 */
import type { Character } from '@/lib/characters';
import { ROCKETBOX_CATALOG, type CharacterInfo } from '@/lib/characters/catalog';
import { Crowd, type Action, type Agent, type POI } from './crowd';
import { BASE_LOOKS, LOOK_TINTS, baseLook, dressLook, type ColorWord, type Look } from './looks';
import type { MapSpec } from './world/types';

/** Colores de ropa para repetir un personaje sin que parezca el mismo. */
export const TINTS = [0x2f5d8a, 0x8a2f3c, 0x3d7a4a, 0x6b4c8a, 0xb8862f, 0x2f7a7a, 0x8a5a2f, 0x4a4a52, 0xa0485e, 0x5a7a2f];

/** Acciones de pie para sitios sin lista propia. */
export const STAND_ACTIONS: Action[] = ['phone', 'waiting', 'waving', 'lookingAround', 'laughing', 'clapping', 'stretching', 'photo', 'dancing', 'coffee', 'reading', 'umbrella', 'pointing', 'cheering'];

export interface Person { info: CharacterInfo; tint: number | null; /** Modo apariencia: rasgos y lo que lleva puesto. */ look?: Look | null }

export interface PopulateOptions {
  lite: boolean;
  reducedMotion: boolean;
  /** Crea el personaje (y lo agrega a la escena). */
  make: (p: Person) => Character;
  /** Suelta un personaje que no cupo. */
  discard: (c: Character) => void;
  /** Modo "What do they look like?": repeticiones teñidas con colores con nombre, gorros y gafas de Wear Them!. */
  looks?: boolean;
}

export function shuffle<X>(a: X[], R: () => number): X[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Puntos de interés: el centro de los sitios de cada lugar con nombre (la fuente, un puesto, la taquilla…). */
export function placePOIs(map: MapSpec): POI[] {
  const groups = new Map<string, { x: number; z: number }[]>();
  for (const s of [...map.spots, ...map.pairs.flat()]) {
    if (!s.place) continue;
    let g = groups.get(s.place);
    if (!g) groups.set(s.place, (g = []));
    g.push(s);
  }
  const out: POI[] = [];
  for (const g of groups.values()) {
    const x = g.reduce((s, p) => s + p.x, 0) / g.length, z = g.reduce((s, p) => s + p.z, 0) / g.length;
    const mean = g.reduce((s, p) => s + Math.hypot(p.x - x, p.z - z), 0) / g.length;
    out.push({ x, z, r: Math.max(0.4, mean - 0.8) });
  }
  return out;
}

export function populate(map: MapSpec, R: () => number, o: PopulateOptions): Crowd {
  const { lite } = o;
  const cr = map.crowd;
  const total = cr ? (lite ? cr.lite : cr.full) : lite ? 34 : 56;
  const rm = o.reducedMotion;
  // más gente en movimiento: la plaza se siente viva (antes 12/20 caminantes y 2/4 corredores)
  const movers = rm ? 0 : cr ? cr.movers[lite ? 1 : 0] : lite ? 14 : 24;
  const runners = rm ? 0 : cr ? cr.runners[lite ? 1 : 0] : lite ? 2 : 5;
  // quién: los 26 una vez (barajados) y luego repeticiones con otro color de ropa (adultos sin oficio y algún niño),
  // así cada oficio aparece una sola vez y "the chef" siempre es una persona
  // en una sala solo los oficios que tienen sentido allí (gente de negocios en una fiesta sí; bomberos no)
  const cast = (ROCKETBOX_CATALOG as readonly CharacterInfo[]).filter((c) => !cr || !c.role || cr.roles.includes(c.role));
  const order = shuffle([...cast], R).slice(0, total);
  const generic = ROCKETBOX_CATALOG.filter((c) => !c.role && !c.child) as readonly CharacterInfo[];
  const kids = ROCKETBOX_CATALOG.filter((c) => c.child) as readonly CharacterInfo[];
  let tintI = Math.floor(R() * TINTS.length);
  const people: Person[] = order.map((info) => ({ info, tint: null }));
  if (o.looks) addLookRepeats(people, total, R, lite);
  else for (let i = people.length; i < total; i++) {
    const info = i % 6 === 0 ? kids[i % kids.length] : generic[Math.floor(R() * generic.length)];
    people.push({ info, tint: TINTS[tintI++ % TINTS.length] });
  }
  shuffle(people, R);
  /** Agrega la persona y le pasa su apariencia (modo apariencia). */
  const keep = <A extends Agent | null>(a: A, p: Person): A => { if (a && p.look) a.appearance = p.look; return a; };
  const crowd = new Crowd(map.obstacles, map.area, R, rm);
  crowd.setPOIs(map.pois ?? placePOIs(map));
  const queue = [...people];
  const take = (pred: (i: CharacterInfo) => boolean = () => true) => {
    const k = queue.findIndex((p) => pred(p.info));
    return k < 0 ? null : queue.splice(k, 1)[0];
  };
  // 1. conversaciones (parejas de adultos)
  for (const [a, b] of shuffle([...map.pairs], R).slice(0, lite ? 1 : 2)) {
    if (!crowd.free(a.x, a.z, 0.3, 0) || !crowd.free(b.x, b.z, 0.3, 0)) continue;
    const pa = take((i) => !i.child), pb = take((i) => !i.child);
    if (!pa || !pb) break;
    keep(crowd.addStill(o.make(pa), pa.info, a.x, a.z, a.yaw, 'talking', a.place, pa.tint), pa);
    keep(crowd.addStill(o.make(pb), pb.info, b.x, b.z, b.yaw, 'listening', b.place, pb.tint), pb);
  }
  // 2. sentados: el asiento está dentro de la caja de su banca, así que solo se comprueba que no haya nadie
  const seats = shuffle(map.spots.filter((s) => s.kind === 'seat'), R);
  let sat = 0;
  for (const s of seats) {
    if (sat >= (lite ? 6 : 9)) break;
    if (!crowd.freeOfPeople(s.x, s.z, 0.24, 0.05)) continue;
    // la bata del médico atraviesa el banco al sentarse: él va de pie
    const p = take((i) => i.id !== 'medical-male-01');
    if (!p) break;
    keep(crowd.addStill(o.make(p), p.info, s.x, s.z, s.yaw, 'sitting', s.place, p.tint), p);
    sat++;
  }
  // 3. de pie en sitios con lugar (lo que más sirve a las preguntas)
  const stillLeft = total - movers - crowd.agents.length;
  let placed = 0;
  for (const s of shuffle(map.spots.filter((x) => x.kind === 'stand'), R)) {
    if (placed >= stillLeft) break;
    if (!crowd.free(s.x, s.z, 0.3, 0.02)) continue;
    const p = take();
    if (!p) break;
    const acts = s.actions?.length ? s.actions : STAND_ACTIONS;
    keep(crowd.addStill(o.make(p), p.info, s.x, s.z, s.yaw, acts[Math.floor(R() * acts.length)], s.place, p.tint), p);
    placed++;
  }
  // 4. de pie en cualquier parte (sin lugar con nombre); el paraguas abierto necesita más sitio
  let guard = 0;
  while (placed < stillLeft && queue.length && guard++ < 300) {
    const [x, z] = map.area.sample(R);
    if (!crowd.free(x, z, 0.3, 0.35)) continue;
    let act = STAND_ACTIONS[Math.floor(R() * STAND_ACTIONS.length)];
    if (act === 'umbrella' && !crowd.free(x, z, 0.3, 0.6)) act = 'waiting';
    const p = take()!;
    keep(crowd.addStill(o.make(p), p.info, x, z, R() * Math.PI * 2, act, null, p.tint), p);
    placed++;
  }
  // 5. caminantes y corredores (corren adultos; los niños solo caminan)
  let run = runners;
  while (queue.length) {
    const p = take()!;
    const running = run > 0 && !p.info.child;
    const c = o.make(p);
    if (!keep(crowd.addMover(c, p.info, running, p.tint), p)) { o.discard(c); continue; } // no cupo (mapa lleno)
    if (running) run--;
  }
  return crowd;
}

/**
 * Modo apariencia: las repeticiones son sobre todo de ropa clara (el tinte se lee con su nombre: "a green top"),
 * sin repetir la misma pareja personaje + color, y cada persona puede llevar gorro o gafas (Wear Them!).
 */
function addLookRepeats(people: Person[], total: number, R: () => number, lite: boolean) {
  const tints = Object.keys(LOOK_TINTS) as ColorWord[];
  const generic = ROCKETBOX_CATALOG.filter((c) => !c.role && !c.child && !BASE_LOOKS[c.id]?.ownHat) as readonly CharacterInfo[];
  const light = generic.filter((c) => BASE_LOOKS[c.id]?.light);
  const kids = ROCKETBOX_CATALOG.filter((c) => c.child) as readonly CharacterInfo[];
  const used = new Set<string>();
  const tintWord = new Map<Person, ColorWord>();
  for (let i = people.length, guard = 0; i < total && guard < 400; guard++) {
    const pool = i % 6 === 0 ? kids : R() < 0.7 ? light : generic;
    const info = pool[Math.floor(R() * pool.length)];
    const c = tints[Math.floor(R() * tints.length)];
    if (used.has(`${info.id}|${c}`) && guard < 300) continue;
    used.add(`${info.id}|${c}`);
    const p: Person = { info, tint: LOOK_TINTS[c]! };
    tintWord.set(p, c);
    people.push(p);
    i++;
  }
  for (const p of people) p.look = dressLook(baseLook(p.info, tintWord.get(p) ?? null), p.info, R, lite);
}
