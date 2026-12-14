/**
 * Real-life logic for "Where Is It?": which contact prepositions make sense for an object and a piece of furniture.
 * The geometry in relations.ts says whether a placement is true; this module says whether it is something a person
 * would really say about a real room ("the teddy bear is ON the sofa", never IN it). Items whose answer is illogical
 * are skipped in a round and illogical wrong options are swapped for logical ones; the content itself is not changed.
 */
export type Group = 'in' | 'on' | 'under' | 'behind' | 'above';

/** Relations that touch or depend on the shape of the furniture. Every other relation (next to, near, in front of,
 *  between, opposite, against...) works with any object and anchor. */
export function groupOf(rel: string): Group | null {
  switch (rel) {
    case 'in': case 'inside': case 'within': case 'in the corner of': case 'in the middle of': case 'at the back of': case 'at the front of':
      return 'in';
    case 'on': case 'on top of': return 'on';
    case 'under': case 'beneath': case 'underneath': case 'below': return 'under';
    case 'behind': return 'behind';
    case 'above': case 'over': return 'above';
    default: return null;
  }
}

const A = (...g: Group[]) => new Set<Group>(g);
const WALL = A('under'); // window, picture, clock, whiteboard, mirror: things go under them, never in, on or behind
const SEAT = A('on', 'under', 'behind'); // sofa, armchair, chairs, bench: ON the seat, never IN it
const TABLE = A('on', 'under', 'behind');
const BUILDING = A('in', 'behind');

/** What each anchor allows, by anchor id; `scene:id` overrides when the same word is a different piece of furniture. */
const ANCHOR: Record<string, Set<Group>> = {
  window: WALL, picture: WALL, clock: WALL, whiteboard: WALL, mirror: WALL,
  door: A('behind'),
  cabinet: A('in', 'under'), // bathroom wall cabinet
  cupboard: A('in', 'on'), 'kitchen:cupboard': A('in', 'under'), // classroom cupboard stands on the floor; the kitchen one hangs on the wall
  bookshelf: A('in', 'on'), chest: A('in', 'on'), nightstand: A('in', 'on'), wardrobe: A('in', 'on'), filing: A('in', 'on'),
  sofa: SEAT, armchair: SEAT, tchair: SEAT, 'chair-l': SEAT, 'chair-r': SEAT, bench: SEAT,
  table: TABLE, desk: TABLE, tdesk: TABLE, ldesk: TABLE, rdesk: TABLE, 'picnic-table': TABLE,
  bed: A('on', 'under'), box: A('in', 'on', 'behind'), tv: A(), lamp: A(), plant: A('behind'),
  bathtub: A('in'), shower: A('in'), sink: A('in', 'on', 'under'), 'kitchen:sink': A('in', 'under'),
  washer: A('in', 'on'), toilet: A('on'), bin: A('in', 'behind'),
  fridge: A('in'), cooker: A('on'), counter: A('on'), printer: A('on'),
  'big-tree': A('under', 'behind'), 'small-tree': A('under', 'behind'), tree: A('under', 'behind'),
  'flower-bed': A('in', 'behind'), pond: A('in'), pool: A('in'), kennel: A('in', 'on', 'behind'), shed: A('in', 'behind'),
  tent: A('in', 'behind'), fence: A('on', 'behind'), slide: A('on', 'under'), swings: A('on', 'under'),
  kiosk: BUILDING, bakery: BUILDING, bank: BUILDING, school: BUILDING, supermarket: BUILDING, hotel: BUILDING,
  library: BUILDING, cafe: BUILDING, 'post-office': BUILDING, 'bus-stop': A('behind'),
  'street-light': A('under', 'behind'), 'traffic-light': A('under', 'behind'),
};

/** Objects that only make sense on or in a few things (by object id; `scene:id` for a different meaning). */
const ON_ONLY: Record<string, string[]> = {
  cat: ['sofa', 'armchair', 'bed', 'bench', 'kennel'], dog: ['sofa', 'armchair', 'bed'],
  rabbit: [], frog: [], 'park:duck': [], hen: ['fence'], bone: [], kite: [], bicycle: [], car: [], suitcase: [],
  shoes: [], slippers: [], socks: ['bed', 'chest', 'washer'],
  umbrella: ['bench', 'picnic-table', 'table', 'desk', 'tdesk'],
};
const IN_ONLY: Record<string, string[]> = {
  cat: ['tent', 'box'], dog: ['kennel'], rabbit: ['flower-bed'], frog: ['pool', 'pond'], 'park:duck': ['pond'], hen: [],
  bicycle: ['shed'], car: [], slippers: ['wardrobe', 'box'], shoes: ['wardrobe', 'box'], socks: ['wardrobe', 'chest', 'washer', 'box'],
};
const FLYERS = new Set(['kite']);

const key = (m: Record<string, unknown>, scene: string, id: string) => (`${scene}:${id}` in m ? `${scene}:${id}` : id in m ? id : null);
const sceneKey = (scene: string) => scene.replace(/-room$/, '');

/** True when "the <object> is <rel> the <anchor>" is something you would really say in that room. */
export function logical(scene: string, object: string, rel: string, anchor: string | undefined): boolean {
  const g = groupOf(rel);
  if (!g || !anchor || anchor === 'room') return true;
  const sc = sceneKey(scene);
  if (g === 'above') return FLYERS.has(object);
  const ak = key(ANCHOR, sc, anchor);
  if (ak && !ANCHOR[ak].has(g)) return false;
  if (g === 'on') { const k = key(ON_ONLY, sc, object); if (k && !ON_ONLY[k].includes(anchor)) return false; }
  if (g === 'in') { const k = key(IN_ONLY, sc, object); if (k && !IN_ONLY[k].includes(anchor)) return false; }
  return true;
}
