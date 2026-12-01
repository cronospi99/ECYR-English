/**
 * Registry of our own vocabulary illustrations: English word -> image URL.
 * One drawing serves every screen (visual vocabulary, lessons, games). Anything not listed
 * keeps its emoji. New batches: run scripts/slice-vocab-sheet.py, add the names to GROUPS/ALIASES
 * below, then run `npm run vocab:art`. That regenerates public/visuals/vocab/art-map.js
 * (window.VOCAB_ART), the single map used by every standalone HTML game in public/modules/*.
 * Keep GROUPS/ALIASES one-array-per-group / one-alias-per-line: the script parses this file.
 */
const BASE = '/visuals/vocab';

const GROUPS: Record<string, string[]> = {
  family: ['mother', 'father', 'parents', 'son', 'daughter', 'baby', 'brother', 'sister', 'twins', 'grandmother', 'grandfather', 'grandchildren', 'aunt', 'uncle', 'cousin', 'husband', 'wife', 'pet'],
  shops: ['hairdresser', 'barber', 'dry-cleaner', 'laundromat', 'optician', 'dentist', 'butcher', 'greengrocer', 'fishmonger', 'corner-shop', 'hardware-store', 'stationery', 'florist', 'jeweller', 'toy-shop', 'gas-station', 'garage', 'atm', 'gym', 'vet'],
  animals: ['dog', 'cat', 'horse', 'cow', 'pig', 'sheep', 'chicken', 'duck', 'rabbit', 'mouse', 'lion', 'tiger', 'elephant', 'monkey', 'bear', 'snake', 'frog', 'fish', 'whale', 'shark', 'turtle', 'bee', 'butterfly', 'spider', 'owl', 'giraffe', 'zebra', 'camel', 'penguin', 'octopus'],
  food: ['apple', 'banana', 'grapes', 'strawberry', 'watermelon', 'pineapple', 'lemon', 'carrot', 'tomato', 'potato', 'corn', 'bread', 'cheese', 'egg', 'rice', 'meat', 'soup', 'cake', 'ice-cream', 'cookie', 'milk', 'coffee', 'salad', 'honey', 'mushroom', 'onion', 'avocado', 'cherries', 'pear', 'peach'],
};

/** Extra spellings that point at an existing drawing. */
const ALIASES: Record<string, string> = {
  hen: 'chicken',
  'ice cream': 'ice-cream',
  icecream: 'ice-cream',
  'gas station': 'gas-station',
  'petrol station': 'gas-station',
  'dry cleaner': 'dry-cleaner',
  'dry cleaners': 'dry-cleaner',
  'dry cleaner’s': 'dry-cleaner',
  launderette: 'laundromat',
  'cash machine': 'atm',
  'cash point': 'atm',
  newsagent: 'corner-shop',
  'convenience store': 'corner-shop',
  'corner shop': 'corner-shop',
  'hardware store': 'hardware-store',
  'toy shop': 'toy-shop',
  'toy store': 'toy-shop',
  'stationery shop': 'stationery',
  'stationery store': 'stationery',
  jeweler: 'jeweller',
  jewellers: 'jeweller',
  'car repair shop': 'garage',
  'mechanic’s': 'garage',
  veterinarian: 'vet',
  'veterinary clinic': 'vet',
  gymnasium: 'gym',
  grandma: 'grandmother',
  grandpa: 'grandfather',
  mom: 'mother',
  mum: 'mother',
  dad: 'father',
  mommy: 'mother',
  mummy: 'mother',
  grandchild: 'grandchildren',
  twin: 'twins',
  puppy: 'dog',
  kitten: 'cat',
  cattle: 'cow',
  sheeps: 'sheep',
  grape: 'grapes',
  apples: 'apple',
  bananas: 'banana',
  dogs: 'dog',
  cats: 'cat',
  cherry: 'cherries',
  potatoes: 'potato',
  tomatoes: 'tomato',
  eggs: 'egg',
  cookies: 'cookie',
  biscuit: 'cookie',
  corn: 'corn',
  maize: 'corn',
  beef: 'meat',
  mice: 'mouse',
  'butcher’s': 'butcher',
  'florist’s': 'florist',
  'optician’s': 'optician',
  'barber’s': 'barber',
  'hairdresser’s': 'hairdresser',
  'fishmonger’s': 'fishmonger',
  'greengrocer’s': 'greengrocer',
  'jeweller’s': 'jeweller',
  'dentist’s': 'dentist',
};

const ART: Record<string, string> = {};
for (const [group, names] of Object.entries(GROUPS)) {
  for (const n of names) ART[n] = `${BASE}/${group}/${n}.webp`;
}
for (const [alias, target] of Object.entries(ALIASES)) {
  const url = ART[target];
  if (url) ART[alias] = url;
}

const norm = (w: string) =>
  w
    .toLowerCase()
    .replace(/[’']s\b/g, '')
    .replace(/\s*\(.*?\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** The registry image for an English word, or undefined (keep the emoji). */
export function vocabArt(word?: string): string | undefined {
  if (!word) return undefined;
  const w = word.toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return ART[w] ?? ART[norm(word)] ?? ART[norm(word).replace(/ /g, '-')];
}

export { ART as VOCAB_ART };
