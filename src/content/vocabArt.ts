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
  adjectives: ['big', 'small', 'hot', 'cold', 'fast', 'slow', 'old', 'young', 'tall', 'strong', 'heavy', 'new', 'clean', 'wet', 'dry', 'beautiful', 'scary', 'rich', 'loud', 'quiet', 'sweet', 'sour', 'sharp', 'dark', 'bright', 'broken', 'spicy', 'round', 'soft', 'expensive'],
  body: ['eye', 'ear', 'nose', 'mouth', 'tongue', 'tooth', 'hand', 'foot', 'leg', 'arm', 'brain', 'heart', 'bone', 'finger', 'thumb', 'nail', 'face', 'skull', 'blood', 'beard', 'fist', 'lungs'],
  clothes: ['t-shirt', 'shirt-and-tie', 'dress', 'pants', 'socks', 'coat', 'scarf', 'gloves', 'top-hat', 'cap', 'shoes', 'sneakers', 'boots', 'sandals', 'high-heels', 'swimsuit', 'glasses', 'sunglasses', 'handbag', 'backpack', 'ring', 'watch', 'shorts', 'lab-coat', 'crown', 'beanie', 'earrings', 'necklace', 'face-mask', 'polo-shirt', 'blouse', 'shirt', 'tank-top', 'jacket', 'jeans', 'joggers', 'skirt', 'denim-shorts', 'flip-flops', 'slippers', 'loafers', 'suit'],
  feelings: ['happy', 'sad', 'angry', 'scared', 'surprised', 'tired', 'sleepy', 'bored', 'sick', 'worried', 'excited', 'nervous', 'confused', 'embarrassed', 'relaxed', 'in-love', 'cold', 'hot', 'disgusted', 'silly', 'thoughtful', 'furious', 'disappointed'],
  house: ['bed', 'chair', 'door', 'window', 'sofa', 'bathtub', 'shower', 'toilet', 'key', 'light-bulb', 'clock', 'mirror', 'television', 'candle', 'broom', 'soap', 'basket', 'plate', 'cup', 'telephone', 'computer', 'scissors', 'bucket', 'sponge', 'box', 'picture', 'house', 'wardrobe', 'table', 'desk', 'bookshelf', 'nightstand', 'coffee-table', 'chest-of-drawers', 'refrigerator', 'washing-machine', 'microwave', 'oven', 'vacuum-cleaner', 'air-conditioner', 'blender', 'kettle', 'toaster'],
  jobs: ['doctor', 'teacher', 'police-officer', 'firefighter', 'cook', 'farmer', 'pilot', 'astronaut', 'mechanic', 'scientist', 'painter', 'singer', 'judge', 'builder', 'waiter', 'dentist', 'photographer', 'programmer', 'mail-carrier', 'hairdresser', 'detective', 'guard', 'vet', 'taxi-driver', 'fisherman', 'cashier'],
  travel: ['plane', 'train', 'bus', 'ship', 'bicycle', 'car', 'airport', 'passport', 'ticket', 'suitcase', 'map', 'beach', 'mountain', 'tent', 'camera', 'compass', 'island', 'bridge', 'motorcycle', 'helicopter', 'station', 'traffic-light', 'gas-station', 'volcano', 'castle', 'desert'],
  verbs: ['drive', 'cry', 'laugh', 'climb', 'ride-a-bike', 'paint', 'listen', 'look', 'think', 'call', 'buy', 'walk', 'study', 'play', 'surf', 'lift', 'fish', 'clean', 'wave', 'hug', 'pray', 'run', 'swim', 'read', 'write', 'sleep', 'cook', 'dance', 'sing', 'drink'],
  alphabet: ['ball', 'hat', 'jam', 'kite', 'moon', 'nest', 'orange', 'pencil', 'queen', 'rainbow', 'sun', 'umbrella', 'violin', 'water', 'x-ray', 'yellow', 'juice', 'pizza', 'fox', 'box'],
  city: ['bakery', 'coffee-shop', 'bookstore', 'pharmacy', 'supermarket', 'clothing-store', 'house', 'building', 'road', 'sidewalk', 'park', 'traffic-light', 'crosswalk', 'street-light', 'bus-stop', 'school', 'hospital', 'police-station', 'fire-station', 'library', 'bank', 'post-office', 'restaurant', 'hotel', 'airport', 'train-station', 'stadium'],
  health: ['backache', 'muscle-ache', 'earache', 'doctor', 'medicine', 'stay-hydrated', 'clinic', 'rest', 'get-better', 'headache', 'fever', 'sore-throat', 'cough', 'runny-nose', 'stomachache', 'nauseous', 'dizzy', 'tired'],
  weather: ['spring', 'summer', 'autumn', 'winter', 'hot', 'warm', 'cool', 'cold', 'sunny', 'cloudy', 'rainy', 'windy', 'snowy', 'foggy', 'stormy', 'drizzly', 'clear', 'freezing', 'breezy', 'misty', 'verb-rain', 'verb-snow', 'verb-hail', 'verb-shine', 'verb-blow', 'verb-heat', 'lightning', 'raindrops', 'sunlight', 'snowflakes', 'thunder', 'wind', 'degrees', 'high-low', 'humid', 'forecast', 'chance-of-rain'],
  problems: ['traffic-jam', 'rush-hour', 'pothole', 'overcrowded', 'air-pollution', 'noise', 'litter', 'green-spaces', 'graffiti', 'crime', 'homelessness', 'high-rents', 'power-cut', 'water-shortage', 'bike-lane', 'pedestrian-zone', 'recycling', 'public-transport'],
  extreme: ['thunderstorm', 'tornado', 'hurricane', 'hailstorm', 'blizzard', 'gale', 'flood', 'landslide', 'downpour', 'drought', 'heatwave', 'wildfire', 'earthquake', 'volcanic-eruption', 'avalanche', 'tsunami', 'northern-lights', 'rainbow'],
};

/**
 * Group = Fast Match pack id = scope. The folder defaults to the group name; these live elsewhere
 * because public/visuals/vocab/<name>/ already holds older stock photos.
 */
const FOLDERS: Record<string, string> = {
  clothes: 'clothes-art',
  house: 'house-art',
  alphabet: 'alphabet-art', // the ABC keyword drawings (A is for apple...); "alphabet:hat" is the brown hat, not the top hat
  city: 'city-art',
  health: 'health-art',
  weather: 'weather-art',
  problems: 'city-problems',
  extreme: 'extreme-weather',
};

/**
 * Every word is registered as "<group>:<word>" (e.g. "verbs:fish", "jobs:dentist") and ALSO globally
 * ("fish"), the first group in GROUPS order winning so the older meaning stays (shop dentist, animal
 * fish, shop gas station, adjective hot/cold/clean). The SCOPED_ONLY groups skip the global key
 * (a bare "look" or "happy" is too ambiguous outside its own pack).
 */
const SCOPED_ONLY = ['verbs', 'feelings', 'weather', 'health'];
/** With one of these scopes only the scoped key counts: never fall back to a drawing of another meaning. */
const STRICT_SCOPES = ['verbs', 'adjectives', 'feelings'];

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
  policeman: 'police-officer',
  policewoman: 'police-officer',
  'police man': 'police-officer',
  postman: 'mail-carrier',
  mailman: 'mail-carrier',
  'cab driver': 'taxi-driver',
  fireman: 'firefighter',
  chef: 'cook',
  tshirt: 't-shirt',
  'tee shirt': 't-shirt',
  trousers: 'pants',
  trainers: 'sneakers',
  heels: 'high-heels',
  shoe: 'shoes',
  sock: 'socks',
  glove: 'gloves',
  boot: 'boots',
  sandal: 'sandals',
  sneaker: 'sneakers',
  tv: 'television',
  lightbulb: 'light-bulb',
  phone: 'telephone',
  bike: 'bicycle',
  airplane: 'plane',
  aeroplane: 'plane',
  eyes: 'eye',
  ears: 'ear',
  hands: 'hand',
  legs: 'leg',
  arms: 'arm',
  fingers: 'finger',
  nails: 'nail',
  bones: 'bone',
  teeth: 'tooth',
  feet: 'foot',
  lung: 'lungs',
  trafficlight: 'traffic-light',
  fridge: 'refrigerator',
  cooker: 'oven',
  couch: 'sofa',
  hoover: 'vacuum-cleaner',
  'xray': 'x-ray',
};

const ART: Record<string, string> = {};
/** "ride-a-bike" is also reachable as "ride a bike". */
const variants = (n: string) => (n.includes('-') ? [n, n.replace(/-/g, ' ')] : [n]);
for (const [group, names] of Object.entries(GROUPS)) {
  for (const n of names) {
    const url = `${BASE}/${FOLDERS[group] ?? group}/${n}.webp`;
    for (const v of variants(n)) {
      ART[`${group}:${v}`] = url;
      if (!SCOPED_ONLY.includes(group) && !ART[v]) ART[v] = url;
    }
  }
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

/**
 * The registry image for an English word, or undefined (keep the emoji).
 * `scope` is the pack/topic the word is shown in (jobs, verbs, feelings...): the scoped key wins, so
 * "fish" in verbs is the action and "dentist" in jobs is the person. verbs/adjectives/feelings are strict.
 */
export function vocabArt(word?: string, scope?: string): string | undefined {
  if (!word) return undefined;
  const w = word.toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const keys = [w, norm(word), norm(word).replace(/ /g, '-')];
  if (scope) {
    for (const k of keys) if (ART[`${scope}:${k}`]) return ART[`${scope}:${k}`];
    if (STRICT_SCOPES.includes(scope)) return undefined;
  }
  for (const k of keys) if (ART[k]) return ART[k];
  return undefined;
}

export { ART as VOCAB_ART };
