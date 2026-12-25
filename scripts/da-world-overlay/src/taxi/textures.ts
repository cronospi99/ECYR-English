/**
 * Taxi Rush — procedural textures for the city.
 *
 * One atlas of 8x4 cells (128 px each; 256 px on the high tiers, see setCityDetail) holds every wall, window, shopfront, roof
 * and a few solid cells for props. A second canvas with the same layout is the
 * emissive map: the lit windows. The whole city (buildings, lamp posts, trees,
 * traffic-light steel) is drawn with ONE material that uses this pair, so the
 * city costs a draw call per map cell, and `registerGlow('window', ...)` turns
 * every lit window on at dusk in one assignment.
 *
 * The walls are painted light and neutral; each building multiplies them by a
 * vertex colour, so one mosaic cell becomes brick, plaster, glass or concrete.
 * Walls are laid out as one quad per floor and bay, each quad showing one cell
 * (UV in mosaic), which is what lets ground floors be shopfronts and upper
 * floors windows without a texture per building.
 */
import { CanvasTexture, Color, MeshStandardMaterial, SRGBColorSpace, LinearMipmapLinearFilter, LinearFilter } from 'three';
import { mulberry32 } from '../core/rng';
import { registerGlow } from '../city/palette';
import { SURFACE, injectSurface } from '../city/surfaces';
import { look } from './look/sky';
import { portraits } from './look/facades';
import { nightWalls, wetStreet } from './look/street';
import { SHOP_OF, homeWindow, shopWindow, type Shop } from './look/signs';

const CELL_PX = 128;
const COLS = 8, ROWS = 4;
const W = CELL_PX * COLS, H = CELL_PX * ROWS;

/**
 * How much the city's materials do (ECYR, Dec 2026). Set once, before the city is built:
 *   0 low:    the plain atlas;
 *   1 medium: rooms behind the windows, wear on the streets;
 *   2 high:   the same with a sharper atlas (256 px cells: the lettering on doors reads).
 */
let detail = 0;
export const cityDetail = (): number => detail;
export function setCityDetail(quality: string): void {
  detail = quality === 'low' ? 0 : quality === 'medium' ? 1 : 2;
  for (const m of [material, ground]) if (m) m.needsUpdate = true;
}

/** [column, row] of every cell; `a`/`b` variants differ only in which windows are lit. */
export const CELL = {
  officeStripA: [0, 0], officeStripB: [1, 0],
  officeGridA: [2, 0], officeGridB: [3, 0],
  resiA: [4, 0], resiB: [5, 0],
  tallA: [6, 0], tallB: [7, 0],
  shopA: [0, 1], shopB: [1, 1],
  indA: [2, 1], indB: [3, 1],
  shutter: [4, 1],
  wall: [5, 1],
  roof: [6, 1],
  door: [7, 1],
  tiles: [0, 2],
  /** Striped canvas, drawn by the shader (look/street.ts). */
  awning: [7, 2],
  /** A balcony's railing: bars over dark glass, a rail on top (taxi look). */
  railing: [6, 3],
  solid: [1, 2],
  lamp: [2, 2],
  plate: [3, 2],
  stripes: [4, 2],
  pitch: [5, 2],
  planks: [6, 2],
  shopC: [0, 3], shopD: [1, 3],
  loftA: [2, 3], loftB: [3, 3],
  ribA: [4, 3], ribB: [5, 3],
} as const;
export type CellName = keyof typeof CELL;

/** UV rectangle [u0, v0, u1, v1] of a cell, inset a hair so mip levels do not bleed. */
export function cellUV(name: CellName): [number, number, number, number] {
  const [c, r] = CELL[name];
  // a cell of one colour is read at its middle: the edge of a thin post must never reach the cell beside it
  if (look.on && (name === 'solid' || name === 'lamp')) { const u = (c + 0.5) / COLS, v = 1 - (r + 0.5) / ROWS; return [u, v, u, v]; }
  const pad = 2.5;
  return [(c * CELL_PX + pad) / W, 1 - ((r + 1) * CELL_PX - pad) / H, ((c + 1) * CELL_PX - pad) / W, 1 - (r * CELL_PX + pad) / H];
}

const WALL = '#e9e5db';
const GLASS = '#3d566d';
const GLASS_HI = '#6f8fa8';
const LIT = ['#ffd58a', '#ffe7b0', '#ffc46b', '#fff0c8', '#b7dcff'];
/** The rainy city's: warmer and lower, so that they glow instead of burning out. */
const LIT_NIGHT = ['#f2b866', '#e89f48', '#ffc878', '#d98f42', '#f0b060', '#8fb4cc'];


function makeAtlas(): { map: CanvasTexture; emissive: CanvasTexture } {
  const cv = document.createElement('canvas');
  const S = detail > 1 ? 2 : 1;
  cv.width = W * S; cv.height = H * S;
  const ev = document.createElement('canvas');
  ev.width = W; ev.height = H; // (only the lit panes: it never needs to be sharp)
  const c = cv.getContext('2d')!;
  c.scale(S, S);
  const e = ev.getContext('2d')!;
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  const rand = mulberry32(777);

  const cellAt = (name: CellName): [number, number] => [CELL[name][0] * CELL_PX, CELL[name][1] * CELL_PX];
  const fill = (name: CellName, color: string): void => {
    const [x, y] = cellAt(name);
    c.fillStyle = color; c.fillRect(x, y, CELL_PX, CELL_PX);
  };
  /** One window pane: glass with a lighter top edge; lit panes glow in the emissive map. */
  const pane = (x: number, y: number, w: number, h: number, lit: boolean, goods?: Shop): void => {
    c.fillStyle = GLASS; c.fillRect(x, y, w, h);
    c.fillStyle = GLASS_HI; c.fillRect(x, y, w, Math.max(2, h * 0.18));
    if (lit) { const L = look.on ? LIT_NIGHT : LIT; e.fillStyle = L[Math.floor(rand() * L.length)]; e.fillRect(x, y, w, h); if (look.on && !goods) homeWindow(e, x, y, w, h, rand); if (goods && look.on) shopWindow(e, x, y, w, h, rand, goods); }
  };
  const frame = (x: number, y: number, w: number, h: number): void => {
    c.strokeStyle = '#b8b2a4'; c.lineWidth = 3; c.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
  };
  const speckle = (x: number, y: number, w: number, h: number, n: number, dark = true): void => {
    for (let i = 0; i < n; i++) {
      c.fillStyle = dark ? `rgba(0,0,0,${0.04 + rand() * 0.06})` : `rgba(255,255,255,${0.05 + rand() * 0.08})`;
      c.fillRect(x + rand() * w, y + rand() * h, 1 + rand() * 3, 1 + rand() * 3);
    }
  };

  const strip = (name: CellName, lit: number): void => {
    const [x, y] = cellAt(name);
    fill(name, WALL);
    c.fillStyle = '#d3cdbf'; c.fillRect(x, y + 12, CELL_PX, 8); c.fillRect(x, y + 100, CELL_PX, 8);
    for (let i = 0; i < 4; i++) pane(x + 2 + i * 31, y + 28, 29, 64, rand() < lit);
    c.fillStyle = '#c8c2b4'; for (let i = 1; i < 4; i++) c.fillRect(x + i * 31, y + 28, 2, 64);
  };
  const grid = (name: CellName, lit: number): void => {
    const [x, y] = cellAt(name);
    fill(name, '#d6d1c5');
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) pane(x + 6 + q * 39, y + 8 + r * 39, 36, 36, rand() < lit);
  };
  const resi = (name: CellName, lit: number): void => {
    const [x, y] = cellAt(name);
    fill(name, WALL); speckle(x, y, CELL_PX, CELL_PX, 30);
    for (const wx of [16, 72]) {
      pane(x + wx, y + 26, 40, 60, rand() < lit); frame(x + wx, y + 26, 40, 60);
      c.fillStyle = '#c9c3b5'; c.fillRect(x + wx - 5, y + 88, 50, 6);
      c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x + wx + 19, y + 26, 2, 60);
    }
  };
  const tall = (name: CellName, lit: number): void => {
    const [x, y] = cellAt(name);
    fill(name, WALL); speckle(x, y, CELL_PX, CELL_PX, 30);
    for (const wx of [18, 76]) {
      pane(x + wx, y + 20, 34, 86, rand() < lit); frame(x + wx, y + 20, 34, 86);
      c.fillStyle = '#c4bdae'; c.fillRect(x + wx - 4, y + 12, 42, 6); c.fillRect(x + wx - 4, y + 108, 42, 5);
      c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(x + wx + 16, y + 20, 2, 86);
    }
  };
  const shop = (name: CellName, lit: number): void => {
    const [x, y] = cellAt(name);
    fill(name, WALL);
    // awning: alternating stripes over a deep glass window
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#c96a4f'; c.fillRect(x + i * 16, y + 8, 16, 26); }
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, y + 34, CELL_PX, 5);
    pane(x + 8, y + 46, 76, 72, look.on || rand() < lit, SHOP_OF[name]); frame(x + 8, y + 46, 76, 72);
    c.fillStyle = '#6c4b34'; c.fillRect(x + 94, y + 46, 26, 82);
    pane(x + 98, y + 52, 18, 40, rand() < lit);
    // a card in the door and one in the window: words a learner meets on every street
    card(x + 99, y + 62, 16, 9, name === 'shopA' ? 'OPEN' : 'PULL', '#ffffff', '#b3261e');
    if (name === 'shopB') card(x + 14, y + 98, 30, 14, 'SALE', '#b3261e', '#ffffff');
  };
  const card = (x: number, y: number, w: number, h: number, text: string, bg: string, fg: string): void => {
    c.fillStyle = bg; c.fillRect(x, y, w, h);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${h * 0.78}px Arial,sans-serif`;
    c.fillText(text, x + w / 2, y + h / 2 + 0.5, w - 2);
  };
  /** Two more shopfronts: a painted timber front with small panes, and a wide modern one. */
  const shopTimber = (lit: number): void => {
    const [x, y] = cellAt('shopC');
    fill('shopC', WALL);
    c.fillStyle = '#2f4f45'; c.fillRect(x, y + 8, CELL_PX, 120);
    c.fillStyle = '#3d6457'; c.fillRect(x + 3, y + 11, CELL_PX - 6, 22);
    for (let q = 0; q < 3; q++) for (let r = 0; r < 2; r++) pane(x + 8 + q * 26, y + 42 + r * 32, 24, 30, look.on || rand() < lit, look.on ? undefined : 'cafe');
    if (look.on) { shopWindow(e, x + 8, y + 42, 76, 62, rand, 'cafe'); e.fillStyle = '#000'; for (let q = 1; q < 3; q++) e.fillRect(x + 6 + q * 26, y + 42, 2, 62); e.fillRect(x + 8, y + 72, 76, 2); }
    c.fillStyle = '#27423a'; c.fillRect(x + 8, y + 108, 76, 16);
    c.fillStyle = '#6b2f2a'; c.fillRect(x + 92, y + 40, 28, 88);
    pane(x + 97, y + 46, 18, 44, rand() < lit);
    card(x + 98, y + 60, 16, 9, 'OPEN', '#ffffff', '#1f6b3a');
    c.fillStyle = '#d8b84a'; c.fillRect(x + 95, y + 96, 3, 7);
  };
  const shopWide = (lit: number): void => {
    const [x, y] = cellAt('shopD');
    fill('shopD', '#cfcac0');
    c.fillStyle = '#2b2f36'; c.fillRect(x, y + 10, CELL_PX, 22); c.fillRect(x, y + 122, CELL_PX, 6);
    pane(x + 4, y + 36, 58, 86, look.on || rand() < lit, 'service'); pane(x + 66, y + 36, 27, 86, true); pane(x + 97, y + 36, 27, 86, true);
    c.fillStyle = '#2b2f36'; c.fillRect(x + 62, y + 32, 4, 90); c.fillRect(x + 93, y + 32, 4, 90);
    c.fillStyle = '#c9ced4'; c.fillRect(x + 89, y + 76, 2, 18); c.fillRect(x + 99, y + 76, 2, 18);
    card(x + 70, y + 58, 19, 10, 'PUSH', '#2b2f36', '#ffffff');
    card(x + 10, y + 100, 46, 14, 'NEW IN!', '#ffcf3a', '#23262c');
  };
  /** Warehouse lofts: big gridded windows under a flat arch. */
  const loft = (name: CellName, lit: number): void => {
    const [x, y] = cellAt(name);
    fill(name, WALL); speckle(x, y, CELL_PX, CELL_PX, 30);
    c.fillStyle = '#c9c1b0'; c.fillRect(x + 12, y + 14, 104, 9); c.fillRect(x + 10, y + 110, 108, 6);
    c.fillStyle = '#34383d'; c.fillRect(x + 16, y + 23, 96, 87);
    const on = rand() < lit;
    for (let q = 0; q < 4; q++) for (let r = 0; r < 3; r++) pane(x + 18.5 + q * 23.2, y + 25.5 + r * 28.2, 21, 26, on && rand() < 0.85);
  };
  /** Curtain wall with fins: glass from floor to floor between bright ribs. */
  const rib = (name: CellName, lit: number): void => {
    const [x, y] = cellAt(name);
    fill(name, '#dedbd2');
    for (let i = 0; i < 3; i++) pane(x + 5 + i * 41.5, y + 4, 34, 98, rand() < lit);
    c.fillStyle = '#8b98a3'; c.fillRect(x, y + 104, CELL_PX, 20);
    c.fillStyle = '#f4f2ec'; for (let i = 0; i < 3; i++) c.fillRect(x + i * 41.5, y, 4, CELL_PX);
  };
  const ind = (name: CellName, lit: number): void => {
    const [x, y] = cellAt(name);
    for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#dad7cd' : '#cfcbc0'; c.fillRect(x + i * 8, y, 8, CELL_PX); }
    c.fillStyle = '#a9a69c'; c.fillRect(x, y + 14, CELL_PX, 6);
    for (let i = 0; i < 3; i++) pane(x + 6 + i * 40, y + 24, 34, 18, rand() < lit);
    c.fillStyle = '#b8b5aa'; c.fillRect(x, y + 120, CELL_PX, 8);
  };

  strip('officeStripA', 0.5); strip('officeStripB', 0.35);
  grid('officeGridA', 0.5); grid('officeGridB', 0.3);
  resi('resiA', 0.45); resi('resiB', 0.3);
  tall('tallA', 0.45); tall('tallB', 0.3);
  shop('shopA', 0.8); shop('shopB', 0.55);
  shopTimber(0.8); shopWide(0.8);
  loft('loftA', 0.5); loft('loftB', 0.3);
  rib('ribA', 0.5); rib('ribB', 0.35);
  ind('indA', 0.4); ind('indB', 0.25);

  { // roller shutter + wall
    const [x, y] = cellAt('shutter');
    fill('shutter', '#dad7cd');
    c.fillStyle = '#a7aeb4'; c.fillRect(x + 14, y + 22, 100, 106);
    for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#9aa1a7' : '#b4bbc0'; c.fillRect(x + 14, y + 22 + i * 7.6, 100, 4); }
    c.fillStyle = '#7c8388'; c.fillRect(x + 8, y + 16, 112, 7);
  }
  { fill('wall', WALL); const [x, y] = cellAt('wall'); speckle(x, y, CELL_PX, CELL_PX, 80); speckle(x, y, CELL_PX, CELL_PX, 30, false); }
  { fill('roof', '#a4a39d'); const [x, y] = cellAt('roof'); speckle(x, y, CELL_PX, CELL_PX, 160); speckle(x, y, CELL_PX, CELL_PX, 60, false); }
  { // house front: door and a window
    const [x, y] = cellAt('door');
    fill('door', WALL); speckle(x, y, CELL_PX, CELL_PX, 30);
    c.fillStyle = '#6c4b34'; c.fillRect(x + 12, y + 40, 38, 88);
    c.fillStyle = '#d8b84a'; c.fillRect(x + 42, y + 86, 4, 4);
    c.fillStyle = '#c9c3b5'; c.fillRect(x + 8, y + 34, 46, 6);
    pane(x + 74, y + 40, 40, 48, true); frame(x + 74, y + 40, 40, 48);
  }
  { // roof tiles
    const [x, y] = cellAt('tiles');
    fill('tiles', '#cfcfcf');
    for (let r = 0; r < 8; r++) { c.fillStyle = r % 2 ? '#bdbdbd' : '#dadada'; c.fillRect(x, y + r * 16, CELL_PX, 11); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, y + r * 16 + 12, CELL_PX, 3); }
  }
  fill('solid', '#ffffff');
  { // lamp head: pale in daylight, warm light at night
    fill('lamp', '#fff6dc');
    const [x, y] = cellAt('lamp'); e.fillStyle = '#ffe2a0'; e.fillRect(x, y, CELL_PX, CELL_PX);
  }
  { // signal-head back plate: black with a yellow border
    const [x, y] = cellAt('plate');
    fill('plate', '#111214'); c.strokeStyle = '#ffd21a'; c.lineWidth = 14; c.strokeRect(x + 8, y + 8, CELL_PX - 16, CELL_PX - 16);
  }
  if (look.on) { // a balcony: bars, a rail, somebody's plants
    const [x, y] = cellAt('railing');
    fill('railing', '#2c3a4a'); c.fillStyle = '#46586b'; c.fillRect(x, y + 14, CELL_PX, 40);
    c.fillStyle = '#8b98a6'; for (let i = 0; i < 16; i++) c.fillRect(x + i * 8 + 2, y, 3, CELL_PX);
    c.fillStyle = '#b9c4cf'; c.fillRect(x, y, CELL_PX, 12); c.fillRect(x, y + 116, CELL_PX, 12);
    for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#4f8a4a' : '#6aa050'; c.beginPath(); c.arc(x + 20 + i * 22, y + 98, 10 + rand() * 5, 0, 7); c.fill(); }
  }
  { // striped canopy
    const [x, y] = cellAt('stripes');
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#d8d2c4'; c.fillRect(x + i * 16, y, 16, CELL_PX); }
  }
  { // ECYR v2: boardwalk boards, eight across the cell (0.6 each on a 4.8 run)
    const [x, y] = cellAt('planks');
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#e6dccb' : '#efe6d6'; c.fillRect(x + i * 16, y, 16, CELL_PX);
      c.fillStyle = 'rgba(60,40,20,0.35)'; c.fillRect(x + i * 16 + 15, y, 1, CELL_PX);
      for (let k = 0; k < 3; k++) { c.fillStyle = 'rgba(90,60,30,0.10)'; c.fillRect(x + i * 16 + 2 + rand() * 11, y + rand() * CELL_PX, 1, 10 + rand() * 30); }
    }
  }
  { // the stadium's pitch
    const [x, y] = cellAt('pitch');
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#5aa04f' : '#63ab57'; c.fillRect(x + i * 16, y, 16, CELL_PX); }
    c.strokeStyle = '#e8f0e0'; c.lineWidth = 3; c.strokeRect(x + 10, y + 10, CELL_PX - 20, CELL_PX - 20);
  }

  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  const emissive = new CanvasTexture(ev);
  emissive.colorSpace = SRGBColorSpace;
  emissive.anisotropy = 4;
  portraits.lit = ev;
  return { map, emissive };
}

/**
 * Rooms behind the glass, without a triangle more (interior mapping): the view ray is followed
 * into a box the size of the bay, and what it meets (back wall, side walls, floor, ceiling, a
 * piece of furniture, a blind, or shelves full of goods in a shop) is computed on the spot.
 * The bay's size in metres comes from the derivatives of the atlas coordinate, so it works for
 * any bay without another attribute; it fades to plain glass where a room would be a few pixels.
 */
const ROOMS = /* glsl */ `
  vec2 txDq; vec2 txDp;
  void txMeasure() {
    vec3 n = normalize( vDwSN ); vec3 t = vec3( n.z, 0.0, -n.x );
    vec2 g = vMapUv * vec2( 8.0, 4.0 ), p = vec2( dot( vDwSW, t ), vDwSW.y );
    txDq = abs( dFdx( g ) ) + abs( dFdy( g ) ); txDp = abs( dFdx( p ) ) + abs( dFdy( p ) );
  }
  vec3 txRoom( out float shop ) {
    vec3 n = normalize( vDwSN ); vec3 t = vec3( n.z, 0.0, -n.x );
    vec3 V = normalize( vDwSW - cameraPosition );
    vec2 g = vMapUv * vec2( 8.0, 4.0 ), cell = floor( g ), q = fract( g );
    vec2 S = clamp( txDp / max( txDq, vec2( 1e-6 ) ), vec2( 1.2 ), vec2( 7.0 ) );
    shop = cell.x < 1.5 && ( abs( cell.y - 2.0 ) < 0.5 || cell.y < 0.5 ) ? 1.0 : 0.0;
    vec3 c = vDwSW - t * ( q.x - 0.5 ) * S.x - vec3( 0.0, ( q.y - 0.5 ) * S.y, 0.0 );
    float h1 = 0.5 + 0.5 * sin( dot( c, vec3( 2.9, 1.7, 2.3 ) ) ), h2 = 0.5 + 0.5 * sin( dot( c, vec3( 1.3, 3.1, 1.9 ) ) + 1.7 );
    float D = shop > 0.5 ? 4.2 : 3.2;
    vec2 p = q * S;
    vec3 d = vec3( dot( V, t ), V.y, max( 1e-3, -dot( V, n ) ) );
    float tx = abs( d.x ) < 1e-4 ? 1e4 : ( ( d.x > 0.0 ? S.x : 0.0 ) - p.x ) / d.x;
    float ty = abs( d.y ) < 1e-4 ? 1e4 : ( ( d.y > 0.0 ? S.y : 0.0 ) - p.y ) / d.y;
    float tz = D / d.z, tm = min( tz, min( tx, ty ) );
    vec3 h = vec3( p + d.xy * tm, d.z * tm );
    vec3 wall = mix( vec3( 0.62, 0.50, 0.36 ), vec3( 0.42, 0.50, 0.52 ), h1 );
    vec3 col;
    if ( tm == tz ) {
      col = wall * 0.75;
      if ( shop > 0.5 ) {
        // shelves of coloured goods
        float row = h.y / 0.52; vec2 id = vec2( floor( h.x / 0.21 ), floor( row ) );
        vec3 goods = 0.34 + 0.34 * cos( vec3( 0.0, 2.1, 4.2 ) + dot( id, vec2( 2.4, 5.1 ) ) + h1 * 6.0 );
        float in1 = step( 0.12, fract( row ) ) * step( fract( row ), 0.72 ) * step( 0.1, fract( h.x / 0.21 ) ) * step( h.y, 2.6 );
        col = mix( wall * 0.45, goods, in1 );
      } else {
        vec2 a = abs( h.xy - S * vec2( 0.28 + 0.4 * h2, 0.58 ) ) - vec2( 0.34, 0.26 );
        if ( max( a.x, a.y ) < 0.0 ) col = max( a.x, a.y ) > -0.05 ? vec3( 0.12 ) : 0.3 + 0.3 * cos( vec3( 0.0, 1.7, 3.6 ) + h1 * 9.0 + h.y * 3.0 );
      }
    } else if ( tm == ty ) {
      col = d.y > 0.0 ? wall * 1.15 + 1.6 * smoothstep( 0.42, 0.3, length( h.xz - vec2( S.x * 0.5, D * 0.45 ) ) ) : vec3( 0.21, 0.13, 0.08 ) * ( 0.8 + 0.4 * step( 0.5, fract( h.x * 2.2 ) ) );
    } else col = wall * 0.55;
    col *= mix( 1.0, 0.5, h.z / D );
    // one piece of furniture half way in (a counter in a shop)
    float tf = D * 0.42 / d.z;
    if ( tf < tm ) {
      vec2 f = p + d.xy * tf;
      float top = shop > 0.5 ? 0.95 : 0.55 + 0.6 * h2, a = S.x * ( shop > 0.5 ? 0.12 : 0.5 * h1 ), b = a + S.x * 0.45;
      if ( f.y < top && f.x > a && f.x < b ) col = mix( vec3( 0.2, 0.11, 0.06 ), vec3( 0.1, 0.13, 0.17 ), h1 ) * ( f.y > top - 0.07 ? 2.2 : 1.0 );
    }
    // a blind part of the way down
    if ( shop < 0.5 && h2 > 0.45 ) {
      float edge = 1.0 - 0.62 * h1;
      if ( q.y > edge ) col = vec3( 0.55, 0.52, 0.45 ) * ( 0.8 + 0.2 * step( 0.4, fract( p.y * 11.0 ) ) );
    }
    return col;
  }
`;

let material: MeshStandardMaterial | null = null;

/**
 * The one material every building, lamp, tree and piece of street furniture shares.
 * Vertex colours tint the neutral atlas; the emissive map carries the lit windows
 * and lamp heads, driven by the day/night glow bank.
 */
export function cityMaterial(): MeshStandardMaterial {
  if (material) return material;
  const { map, emissive } = makeAtlas();
  material = new MeshStandardMaterial({
    map,
    emissiveMap: emissive,
    emissive: new Color('#ffffff'),
    emissiveIntensity: 0,
    vertexColors: true,
    roughness: 0.82,
    metalness: 0,
  });
  // ECYR quality: the facades get the real PBR surfaces (surfaces.ts) and the windows
  // become glass. The atlas is painted neutral, so its own texel says what it is: light
  // and grey is wall (brick where the building's tint is a strong red-brown, render on
  // the other walls, roofing on what faces up, leaves on green props), dark blue is a
  // window pane (smooth and half-metallic, so it reflects the sky and the street).
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'float dwCityLayer = -1.0;\nfloat dwGlass = 0.0;\nvoid main() {')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          vec3 tx = sampledDiffuseColor.rgb;
          float mx = max(tx.r, max(tx.g, tx.b)), mn = min(tx.r, min(tx.g, tx.b));
          float lum = dot(tx, vec3(0.2126, 0.7152, 0.0722));
          dwGlass = step(tx.r * 1.6, tx.b) * step(0.035, tx.b) * (1.0 - step(0.5, tx.b));
          float wall = step(0.3, lum) * step((mx - mn) / max(mx, 1e-3), 0.28) * (1.0 - dwGlass);
          vec3 tint = vColor.rgb;
          float warm = (tint.r - tint.b) / max(tint.r, 1e-3);
          float layer = warm > 0.62 ? 4.0 : 3.0;
          if (tint.g > tint.r * 1.08 && tint.g > tint.b * 1.15) layer = 8.0;
          if (normalize(vDwSN).y > 0.7) layer = warm > 0.62 ? 6.0 : 5.0;
          dwCityLayer = wall > 0.5 ? layer : -1.0;
        }`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.55, dwGlass);
        roughnessFactor = mix(roughnessFactor, 0.07, dwGlass);`,
      );
    if (detail > 0) {
      shader.fragmentShader = shader.fragmentShader
        // glass is glass whatever colour the building is painted
        .replace('#include <color_fragment>', '#include <color_fragment>\n        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.19, 0.24), dwGlass);\n        txMeasure();')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (dwGlass > 0.5) {
          float k = 1.0 - smoothstep(34.0, 62.0, length(vViewPosition));
          if (k > 0.0) {
            float shop; vec3 room = txRoom(shop);
            float night = clamp(emissive.r, 0.0, 1.0);
            // by day the rooms are dimmer than the street; by night only the lit ones show
            ${look.on ? 'k *= 1.0 - shop * night; // (by night a shop shows what was painted for its trade)' : ''}
            totalEmissiveRadiance = mix(totalEmissiveRadiance, totalEmissiveRadiance * (0.25 + room * 1.7) + room * (1.0 - night) * mix(0.15, 0.24, shop), k);
          }
        }`);
    }
    injectSurface(shader, 'dwCityLayer', '0.85');
    if (detail > 0) shader.fragmentShader = shader.fragmentShader.replace('\nvoid main() {', ROOMS + '\nvoid main() {');
    if (look.on) nightWalls(shader);
  };
  material.customProgramCacheKey = () => 'taxi-city-pbr' + (detail > 0 ? '-rooms' : '') + (look.on ? '-lk' : '');
  registerGlow('window', material);
  return material;
}

/** Surface layers of the ground material (-1: flat paint, no surface detail). */
export const GROUND_LAYER = { asphalt: SURFACE.asphalt, paving: SURFACE.paving, grass: SURFACE.grass, paint: -1 } as const;

let ground: MeshStandardMaterial | null = null;

/**
 * Asphalt, pavement, lawn and road paint in ONE material. The colour of each
 * piece is its vertex colour; the real world-space surface (surfaces.ts: asphalt,
 * paving, grass) is picked per vertex by the `aLayer` attribute, and paint is
 * layer -1. One draw call per map cell for the whole ground instead of four.
 */
export function groundMaterial(): MeshStandardMaterial {
  if (ground) return ground;
  const m = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLayer;\nvarying float vTxLayer;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTxLayer = aLayer;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTxLayer;');
    injectSurface(shader, 'vTxLayer', '1.0');
    if (detail > 0) {
      // years of use: tar patches, oil and tyre polish on the roads, damp stains on the pavement
      shader.fragmentShader = shader.fragmentShader
        .replace('\nvoid main() {', `
          float txH( vec2 p ) { p = fract( p * vec2( 0.1031, 0.1130 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
          float txN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( txH( i ), txH( i + vec2( 1.0, 0.0 ) ), f.x ), mix( txH( i + vec2( 0.0, 1.0 ) ), txH( i + vec2( 1.0 ) ), f.x ), f.y ); }
          void main() {`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          if ( vTxLayer > -0.5 && ( vTxLayer < 1.5 || vTxLayer > 2.5 ) ) {
            float far = 1.0 - smoothstep( 40.0, 95.0, length( vViewPosition ) );
            float big = txN( vDwSW.xz * 0.21 ), mid = txN( vDwSW.xz * 0.9 + 7.0 );
            float road = vTxLayer < 0.5 || vTxLayer > 2.5 ? 1.0 : 0.0;
            diffuseColor.rgb *= 1.0 - far * ( 0.20 * smoothstep( 0.35, 0.8, big ) + 0.12 * smoothstep( 0.55, 0.9, mid ) );
            // a repair: an L of fresher, darker tar now and then
            vec2 cell = floor( vDwSW.xz / 5.3 ), in5 = fract( vDwSW.xz / 5.3 );
            float r = txH( cell + 3.1 );
            if ( road > 0.5 && r > 0.8 ) {
              vec2 e = min( in5, vec2( 0.32 + r * 0.5, 0.75 ) - in5 );
              float patchK = smoothstep( 0.0, 0.012, min( e.x, e.y ) );
              diffuseColor.rgb *= 1.0 - 0.24 * patchK * far;
              roughnessFactor -= 0.12 * patchK * far;
            }
            roughnessFactor = clamp( roughnessFactor - 0.16 * road * smoothstep( 0.62, 0.85, big ), 0.05, 1.0 );
          }`);
    }
    if (look.on) wetStreet(shader, detail);
  };
  m.customProgramCacheKey = () => 'taxi-ground' + (detail > 0 ? '-worn' : '') + (look.on ? '-wet' : '');
  ground = m;
  return m;
}

let lens: MeshStandardMaterial | null = null;

/**
 * Every traffic-light lens in the city in one material. A lens carries its bright
 * colour as vertex colour and its glow as the `aLayer` float; a light changing
 * from red to green rewrites a few floats instead of owning a material.
 */
export function lensMaterial(): MeshStandardMaterial {
  if (lens) return lens;
  const m = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.15, vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLayer;\nvarying float vTxGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTxGlow = aLayer;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTxGlow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.12;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = vColor.rgb * vTxGlow;');
  };
  m.customProgramCacheKey = () => 'taxi-lens';
  lens = m;
  return m;
}
