/**
 * Who plays whom (ECYR): from the game's own descriptions of people (shirt, skin, hair, job)
 * to a Rocketbox character and the dyes that make it theirs.
 */
import { PEOPLE, personInfo, type Role } from './rocketbox';
import type { Dye } from './rbmaterial';

interface Look { shirt: string; pants: string; skin: string; hair: string; outfit?: string; kind?: string; body?: string; dyed?: boolean }

const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const lum = (hex: string): number => { const n = parseInt(hex.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };

/** The body and the dyes for somebody described by colours (the player, the driver, classmates). */
export function bodyFor(c: Look): { id: string; dye?: Dye } {
  const all: Dye = { top: c.shirt, bottom: c.pants, hair: c.hair, skin: c.skin };
  if (c.body && personInfo(c.body)) return { id: c.body, dye: c.dyed ? { ...all, skin: null } : undefined };
  const woman = c.kind === 'woman' || (c.kind !== 'human' && c.kind !== 'man' && hash(c.shirt + c.pants + c.skin + c.hair + (c.outfit ?? '')) % 2 === 1);
  const dark = lum(c.skin) < 0.5;
  // plain clothes, so the chosen colours read as chosen; the skin is dyed from the nearest tone
  if (woman) return { id: 'female-adult-08', dye: all };
  return { id: dark ? 'male-adult-12' : 'male-adult-06', dye: all };
}

/** Characters of the pavement crowd (lite, instanced), most useful first: a lower tier takes fewer. */
export const CROWD = ['male-adult-01', 'female-adult-14', 'male-adult-09', 'female-adult-01', 'male-adult-12', 'female-adult-05', 'business-male-02'] as const;
/** ...and whoever is not in it first, so a passenger is not the twin of a passer-by. */
const RIDERS = PEOPLE.filter((p) => !p.child && p.id !== 'construction-male-01' && !(CROWD as readonly string[]).includes(p.id)).map((p) => p.id);

/** Which job goes with a destination or what a passenger says. */
const JOBS: [RegExp, Role][] = [
  [/hospital|clinic|doctor|pharmac|medicine|dentist|sick|nurse/i, 'doctor'],
  [/police|thief|stolen/i, 'police'],
  [/fire ?station|firefighter|smoke/i, 'firefighter'],
  [/restaurant|kitchen|bakery|bake|cook|chef|pizz|caf[eé]|bread/i, 'chef'],
  [/airport|plane|flight|fly\b|pilot/i, 'pilot'],
  [/bank|office|business|meeting|work downtown|company/i, 'business'],
  [/park\b|garden|plants?|flowers?|florist|farm/i, 'gardener'],
  [/construct|build(ing)? site|hardware|tools|repair/i, 'construction'],
];

/**
 * A passenger's body: somebody whose job fits the trip when there is one, else anybody, and
 * never two alike among the people already waiting or riding (`taken`).
 */
export function castPassenger(seed: number, trip: string, taken: ReadonlySet<string>): string {
  const role = JOBS.find(([re]) => re.test(trip))?.[1];
  // two trips in three: a pilot now and then takes the taxi to the cinema too
  if (role && seed % 3 !== 0) {
    const fit = PEOPLE.filter((p) => (p.role === role || (role === 'doctor' && p.role === 'nurse')) && !taken.has(p.id));
    if (fit.length) return fit[seed % fit.length].id;
  }
  for (let i = 0; i < RIDERS.length; i++) { const id = RIDERS[(seed * 7 + i * 5) % RIDERS.length]; if (!taken.has(id)) return id; }
  return RIDERS[seed % RIDERS.length];
}

/** The citizens of Da World, by name: a body, and whether they wear their own colours over it. */
export const CITIZENS: Record<string, { body: string; dyed?: boolean; outfit?: string }> = {
  'Sofía': { body: 'female-adult-05' },
  'Don Pepe': { body: 'male-adult-03' },
  'Farmer Joe': { body: 'gardener-male-01', outfit: 'none' },
  'Valery': { body: 'female-child-01' },
  'Lucía': { body: 'medical-female-01' },
  'Rosa': { body: 'female-adult-14' },
  'Beto': { body: 'male-adult-15' },
  'Ramírez': { body: 'police-male-01', outfit: 'none' },
  'Mike': { body: 'male-adult-09' },
  'Diego': { body: 'male-adult-12', dyed: true },
  'Andrés': { body: 'male-adult-01', dyed: true },
  'Karol': { body: 'female-adult-01' },
  'Naty': { body: 'female-adult-11' },
  'Samuel': { body: 'fire-male-01', outfit: 'none' },
  'Nico': { body: 'male-adult-06', dyed: true },
  'Marta': { body: 'business-female-01' },
  'Ms. Lee': { body: 'female-adult-14', dyed: true },
  'Lina': { body: 'female-adult-03' },
  'Tommy': { body: 'male-child-01' },
  'Camila': { body: 'female-adult-03', dyed: true },
  'Ariel': { body: 'pilot-male-01', outfit: 'none' },
  'Mateo': { body: 'construction-male-01', outfit: 'none' },
  'Yuli': { body: 'female-adult-05', dyed: true },
  'Pablo': { body: 'male-adult-06', dyed: true },
  'Paula': { body: 'chef-female-01', outfit: 'none' },
  'Coach Óscar': { body: 'male-adult-12', dyed: true },
  'Iván': { body: 'business-male-02' },
  'Abuela Inés': { body: 'female-adult-08', dyed: true },
  'Elena': { body: 'female-adult-01', dyed: true },
  'Sara': { body: 'female-adult-11', dyed: true },
  'Hugo': { body: 'male-adult-03', dyed: true },
  'Kevin': { body: 'male-child-01', dyed: true },
};
