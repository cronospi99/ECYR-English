/**
 * Taxi Rush — neon (ECYR, Dec 2026). The names of the city's places as lit tubes on dark boxes, and
 * beside each door a blade that says, letter under letter, what the place is: BANK, BAKERY, HOTEL.
 * They are the words the game teaches, so they are drawn to be read first and to glow second: solid
 * letters with a dark edge, never only an outline. Amber is not among the colours: it belongs to the
 * taxi, its arrow and its destination.
 */
export type Neon = readonly [tube: string, letters: string, r: number, g: number, b: number];
const NEON: readonly Neon[] = [
  ['#ff4436', '#ffe3dc', 1.0, 0.13, 0.08], ['#2fdcff', '#e6fbff', 0.10, 0.70, 1.0], ['#ff56a8', '#ffe6f2', 1.0, 0.16, 0.42],
  ['#3df0a0', '#e4fff3', 0.10, 0.86, 0.42], ['#a98cff', '#f0eaff', 0.40, 0.28, 1.0], ['#fff0d8', '#ffffff', 0.85, 0.72, 0.52],
];
export const neonOf = (hue: number): Neon => NEON[Math.floor(hue / 360 * NEON.length) % NEON.length];

/** "a coffee shop" -> COFFEE, "an art gallery" -> GALLERY: at most nine letters, one word. */
export function bladeWord(type: string): string {
  const t = type.toLowerCase().replace(/\\?'s$/, '').replace(/^(a|an|the) /, '');
  // (the word of the trade, never half of its name: "a flea market" is a MARKET, not a FLEA; "a bowling alley", BOWLING)
  const own: Record<string, string> = {
    'ice cream shop': 'ICE CREAM', 'coffee shop': 'COFFEE', 'gas station': 'GAS', 'fish and chip shop': 'FISH', 'art gallery': 'ART', 'shoe store': 'SHOES', 'flower shop': 'FLOWERS', 'post office': 'POST',
    'police station': 'POLICE', 'fire station': 'FIRE', 'dental clinic': 'DENTIST', 'vet clinic': 'VET', 'barber shop': 'BARBER', 'sushi bar': 'SUSHI', 'book store': 'BOOKS', bookstore: 'BOOKS', 'hair salon': 'HAIR',
    'nail salon': 'NAILS', 'toy store': 'TOYS', 'record shop': 'RECORDS', 'pet shop': 'PETS', 'music store': 'MUSIC', 'jewelry store': 'JEWELRY', 'surf shop': 'SURF', 'tea house': 'TEA', 'juice bar': 'JUICE',
    'shopping mall': 'MALL', 'office tower': 'OFFICES', 'health centre': 'HEALTH', 'bowling alley': 'BOWLING', 'ferry dock': 'FERRY', 'farmers market': 'MARKET', 'flea market': 'MARKET', 'bus terminal': 'BUSES',
    'train station': 'TRAINS', 'bike rental': 'BIKES', 'bike shop': 'BIKES', 'boat rental': 'BOATS', 'car rental': 'CAR HIRE', 'car wash': 'CAR WASH', 'city hall': 'CITY HALL', 'concert hall': 'CONCERTS',
    'burger place': 'BURGERS', 'fast food restaurant': 'FAST FOOD', 'empanada shop': 'EMPANADAS', 'travel agency': 'TRAVEL', 'tourist office': 'INFO', 'repair shop': 'REPAIRS', 'copy shop': 'COPIES',
    'photo studio': 'PHOTOS', 'comic shop': 'COMICS', 'spice shop': 'SPICES', 'science lab': 'SCIENCE', 'ice rink': 'ICE RINK', laundromat: 'LAUNDRY', delicatessen: 'DELI', steakhouse: 'STEAK', pizzeria: 'PIZZA',
    courthouse: 'COURT', newsstand: 'NEWS', watchmaker: 'WATCHES', 'outdoor store': 'OUTDOORS', 'electronics store': 'TECH',
  };
  if (own[t]) return own[t];
  const words = t.split(' '), last = words[words.length - 1], pick = /^(shop|store|station|centre|center|studio|office|house|bar|clinic|market)$/.test(last) && words.length > 1 ? words[words.length - 2] : last;
  return pick.toUpperCase().slice(0, 10);
}

/** The board over a door, in its cell of the signs' picture. */
export function neonBoard(c: CanvasRenderingContext2D, x: number, y: number, W: number, H: number, name: string, emoji: string, n: Neon): void {
  c.save(); c.beginPath(); c.rect(x, y, W, H); c.clip();
  c.fillStyle = '#0b0d14'; c.fillRect(x, y, W, H);
  const g = c.createLinearGradient(x, y, x, y + H); g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x, y, W, H);
  c.lineJoin = 'round'; c.shadowColor = n[0]; c.shadowBlur = 9; c.strokeStyle = n[0]; c.lineWidth = 4; c.strokeRect(x + 6, y + 6, W - 12, H - 12);
  c.shadowBlur = 0; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.2; c.strokeRect(x + 6, y + 6, W - 12, H - 12);
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '34px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.fillStyle = '#fff'; c.fillText(emoji, x + 14, y + H / 2 + 2);
  let size = 33; const font = () => `800 ${size}px "Trebuchet MS",Arial,sans-serif`; c.font = font();
  while (c.measureText(name).width > W - 80 && size > 13) { size -= 1; c.font = font(); }
  const tx = x + 62 + Math.max(0, (W - 78 - c.measureText(name).width) / 2), ty = y + H / 2 + 1;
  c.shadowColor = n[0]; c.shadowBlur = 12; c.fillStyle = n[0]; c.fillText(name, tx, ty);
  c.shadowBlur = 0; c.fillStyle = n[1]; c.fillText(name, tx, ty);
  c.restore();
}

/** A blade: the word stacked, painted lying down so that its quad can stand up. */
export function neonBlade(c: CanvasRenderingContext2D, x: number, y: number, W: number, H: number, word: string, n: Neon): void {
  c.save(); c.beginPath(); c.rect(x, y, W, H); c.clip();
  c.fillStyle = '#0b0d14'; c.fillRect(x, y, W, H);
  c.shadowColor = n[0]; c.shadowBlur = 9; c.strokeStyle = n[0]; c.lineWidth = 4; c.strokeRect(x + 6, y + 6, W - 12, H - 12); c.shadowBlur = 0;
  c.translate(x, y); c.rotate(-Math.PI / 2); // now "down the blade" is +y from the right end... (x runs up the cell)
  const letters = [...word], step = (W - 26) / letters.length, size = Math.min(44, step * 1.12); c.font = `900 ${size}px "Trebuchet MS",Arial,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  letters.forEach((ch, i) => { const px = -H / 2, py = 13 + step * (i + 0.5) + 1; c.shadowColor = n[0]; c.shadowBlur = 12; c.fillStyle = n[0]; c.fillText(ch, px, py); c.shadowBlur = 0; c.fillStyle = n[1]; c.fillText(ch, px, py); });
  c.restore();
}

export type Shop = 'food' | 'clothes' | 'cafe' | 'service';
/** What a door sells decides its front (the four shop cells of the atlas). */
export function shopFront(type: string | undefined, seed: number): 'shopA' | 'shopB' | 'shopC' | 'shopD' {
  const t = (type ?? '').toLowerCase();
  if (/coffee|restaurant|pizzeria|tea|sushi|steak|bar\b|diner|ice cream|juice|empanada|hotel|hostel|theatre|cinema/.test(t)) return 'shopC';
  if (/cloth|shoe|surf|jewel|toy|gift|book|music|record|flower|mall|outdoor|museum|gallery|art\b/.test(t)) return 'shopB';
  if (/bakery|grocer|super|market|store|shop|newsstand|spice|fish|deli/.test(t)) return 'shopA';
  if (t) return 'shopD';
  return (['shopA', 'shopB', 'shopC', 'shopD'] as const)[(seed >>> 3) % 4];
}
export const SHOP_OF: Record<string, Shop> = { shopA: 'food', shopB: 'clothes', shopC: 'cafe', shopD: 'service' };

/** What one sees through a lit window from across the street: four trades, painted. */
export function shopWindow(e: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rand: () => number, kind: Shop): void {
  const box = (c: string, a: number, b: number, cw: number, ch: number): void => { e.fillStyle = c; e.fillRect(x + a * w, y + b * h, cw * w, ch * h); };
  e.save(); e.beginPath(); e.rect(x, y, w, h); e.clip();
  if (kind === 'food') { // tiles above, shelves of bottles, tins and loaves, a counter
    box('#8a6236', 0, 0, 1, 1); box('#ffdc9a', 0, 0, 1, 0.09);
    for (let i = 0; i * 7 < w; i++) for (let j = 0; j < 3; j++) { e.fillStyle = (i + j) % 2 ? '#d9b070' : '#4f9a86'; e.fillRect(x + i * 7, y + h * 0.11 + j * 7, 7, 7); }
    const G = ['#e8543a', '#f2e2c0', '#3aa88a', '#d98a3a', '#5a8fd0', '#c8406a', '#8ec04a', '#f0c070'];
    for (let r = 0; r < 3; r++) { const sy = y + h * (0.48 + r * 0.16); e.fillStyle = '#2a1c12'; e.fillRect(x, sy, w, 2); for (let q = x + 1; q < x + w - 3;) { const gw = 3 + rand() * 4, gh = h * (0.05 + rand() * 0.07); e.fillStyle = G[Math.floor(rand() * G.length)]; e.fillRect(q, sy - gh, gw, gh); q += gw + 1; } }
    box('#3a2415', 0, 0.85, 1, 0.15); box('#c99a58', 0, 0.85, 1, 0.02);
  } else if (kind === 'clothes') { // a pale room, a rail of clothes, two figures in the window
    box('#7d6a86', 0, 0, 1, 1); box('#ffe9d2', 0, 0, 1, 0.1); box('#9a86a0', 0, 0.1, 1, 0.3); box('#4a3c48', 0, 0.86, 1, 0.14);
    const C = ['#d8486a', '#f0e6d8', '#3a7fc0', '#e8a050', '#2c9a84', '#7a4ab0']; box('#2a2028', 0, 0.36, 1, 0.012);
    for (let q = 0.03; q < 0.95; q += 0.075) box(C[Math.floor(rand() * C.length)], q, 0.375, 0.055, 0.2 + rand() * 0.08);
    for (const m of w > 40 ? [0.24, 0.7] : [0.5]) { const c = C[Math.floor(rand() * C.length)]; e.fillStyle = '#f0dcc8'; e.beginPath(); e.arc(x + m * w, y + h * 0.42, h * 0.045, 0, 7); e.fill(); e.fillStyle = c; e.beginPath(); e.moveTo(x + m * w - h * 0.07, y + h * 0.48); e.lineTo(x + m * w + h * 0.07, y + h * 0.48); e.lineTo(x + m * w + h * 0.11, y + h * 0.78); e.lineTo(x + m * w - h * 0.11, y + h * 0.78); e.fill(); box('#1c161c', m - 0.02, 0.78, 0.04, 0.1); }
  } else if (kind === 'cafe') { // low lamps over tables, people sitting, a dark warm wall
    box('#5a2f1c', 0, 0, 1, 1); box('#7a4324', 0, 0.3, 1, 0.35); box('#24140c', 0, 0.84, 1, 0.16);
    for (const m of w > 40 ? [0.2, 0.52, 0.84] : [0.5]) {
      const cx = x + m * w, g = e.createRadialGradient(cx, y + h * 0.3, 0, cx, y + h * 0.3, h * 0.34); g.addColorStop(0, '#ffe2a0'); g.addColorStop(0.25, 'rgba(255,186,96,.75)'); g.addColorStop(1, 'rgba(255,160,70,0)'); e.fillStyle = g; e.fillRect(x, y, w, h);
      e.fillStyle = '#1c100a'; e.fillRect(cx - 0.5, y, 1, h * 0.25); e.fillRect(cx - h * 0.12, y + h * 0.7, h * 0.24, 2); e.fillRect(cx - 1, y + h * 0.7, 2, h * 0.16);
      if (rand() < 0.8) { e.beginPath(); e.arc(cx + h * 0.13, y + h * 0.5, h * 0.05, 0, 7); e.fill(); e.fillRect(cx + h * 0.075, y + h * 0.55, h * 0.12, h * 0.28); }
    }
  } else { // a clean front: white light, a desk, a screen, a plant
    box('#7fa2ac', 0, 0, 1, 1); box('#eafaff', 0, 0, 1, 0.07); box('#eafaff', 0.1, 0.12, 0.3, 0.03); box('#eafaff', 0.6, 0.12, 0.3, 0.03); box('#a4c4cc', 0, 0.2, 1, 0.42); box('#3c5058', 0, 0.86, 1, 0.14);
    box('#1f4a78', 0.3, 0.28, 0.4, 0.17); box('#8fd0ff', 0.33, 0.31, 0.34, 0.03); box('#8fd0ff', 0.33, 0.37, 0.22, 0.03); box('#f2f6f4', 0.18, 0.64, 0.64, 0.24); box('#2f8f8a', 0.18, 0.64, 0.64, 0.03);
    e.fillStyle = '#2f7a44'; e.beginPath(); e.arc(x + w * 0.9, y + h * 0.66, h * 0.08, 0, 7); e.fill(); box('#23323a', 0.44, 0.5, 0.12, 0.14);
  }
  e.restore();
}

/** A lit room from the street: the lamp's light falls off the ceiling, a curtain, now and then somebody's shelf. */
export function homeWindow(e: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rand: () => number): void {
  const g = e.createLinearGradient(x, y, x, y + h); g.addColorStop(0, 'rgba(255,240,205,0.35)'); g.addColorStop(0.35, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,8,0,0.62)'); e.fillStyle = g; e.fillRect(x, y, w, h);
  const r = rand();
  if (r < 0.45) { e.fillStyle = 'rgba(40,16,4,0.45)'; e.fillRect(x, y, w * 0.2, h); e.fillRect(x + w * 0.8, y, w * 0.2, h); }
  else if (r < 0.65) { e.fillStyle = 'rgba(30,14,6,0.5)'; for (let q = y; q < y + h * 0.6; q += 4) e.fillRect(x, q, w, 1.6); }
  if (rand() < 0.5) { e.fillStyle = 'rgba(28,12,4,0.7)'; const a = x + w * (0.1 + rand() * 0.4); e.fillRect(a, y + h * 0.62, w * 0.35, h * 0.38); }
  e.fillStyle = 'rgba(12,8,6,0.8)'; e.fillRect(x + w / 2 - 0.8, y, 1.6, h);
}
