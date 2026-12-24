/* Class Wars — shared numbers for the host simulation, the clients and the renderer. */

export const WORLD_W = 3200;
export const WORLD_H = 2400;

/** Game modes: the lawn arena (classic / race), team paint, the side-view knockback stage and the tower. */
export type Game = 'arena' | 'paint' | 'kb' | 'climb';
export const GAMES: readonly Game[] = ['arena', 'paint', 'kb', 'climb'];
/** What the side-view modes are called on screen (their code names stay paint / kb). */
export const GAME_NAMES = { paint: ['Splash Recess', 'Splash Recess'], kb: ['Sky Detention', 'Sky Detention'], climb: ['Top of the Class', 'Top of the Class'] } as const;
/** These modes are side-view platformers (left / right + jump). */
export const sideView = (g: Game | string) => g === 'kb' || g === 'paint' || g === 'climb';
/** Color Clash block size (the level is a grid of blocks you paint by standing on them). */
export const TILE = 48;
/** Extra air jumps a Color Clash player can stack from boxes. */
export const MAX_EXTRA_JUMPS = 3;

/* Color Clash (paint): every block takes the colour of the team that stands on it (or splashes it). */
export const PAINT_CELL = TILE;
export const PAINT_R = 30; // the block(s) under your feet
export const SPLAT_R = 60; // where a shot lands
export const TEAM_COLORS = ['#ff4f7b', '#2f8cff', '#ffc21a', '#2fd17a'] as const;
export const TEAM_DARK = ['#b81f4c', '#1557c0', '#b88400', '#14894c'] as const;
export const TEAM_NAMES: readonly (readonly [string, string])[] = [['Pink', 'Rosado'], ['Blue', 'Azul'], ['Yellow', 'Amarillo'], ['Green', 'Verde']];

/* Knockback: side view with gravity. Hits raise your damage %; the higher it is, the farther you
   fly. Leave the stage (fall or get launched off a side) and you are out. */
export const KB_W = 4800;
export const KB_H = 1700;
export const GRAVITY = 2300;
export const JUMP_V = 860;
export const KB_SPEED = 300;
export const KB_HW = 16; // body half width
export const KB_HH = 58; // body height (feet at y)
/** Out of the stage beyond these margins. */
export const KB_OUT = { x: 160, top: 1000, bottom: 200 } as const;

/** Bot difficulty presets (the teacher picks one per match). */
export const BOT_LEVELS = [
  { id: 'easy', aggro: 0.12, range: 300, aimErr: 0.75, acc: [0.45, 0.65], dmg: 0.55, fire: 0.45, speed: 0.78, power: 0.006, rest: [900, 2300] },
  { id: 'normal', aggro: 0.35, range: 400, aimErr: 0.42, acc: [0.55, 0.8], dmg: 0.8, fire: 0.75, speed: 0.9, power: 0.015, rest: [400, 1300] },
  { id: 'hard', aggro: 0.65, range: 460, aimErr: 0.2, acc: [0.65, 0.92], dmg: 1, fire: 1, speed: 1, power: 0.03, rest: [80, 500] },
] as const;

/** Host simulation rate (fixed step) and snapshot cadence. */
export const TICK_HZ = 30;
export const TICK_MS = 1000 / TICK_HZ;
export const SNAP_EVERY = 3; // 30 / 3 = 10 snapshots per second
/** Others are drawn this far in the past, between two snapshots. */
export const INTERP_MS = 110;
/** Players send input at most this often, and only while it changes. */
export const INPUT_MS = 80;

export const PLAYER_R = 20;
export const BASE_SPEED = 235; // px / s
export const MAX_HP = 100;
export const MAX_SHIELD = 100;
export const SHIELD_REGEN_DELAY = 5000;
export const SHIELD_REGEN = 12; // per second
export const RESPAWN_MS = 3500;
export const KB_RESPAWN_MS = 2200;
/** Knockback: how long the spawn pedestal holds you up. */
export const PED_MS = 3000;
export const respawnMs = (g: Game) => (g === 'kb' ? KB_RESPAWN_MS : RESPAWN_MS);
export const SPAWN_INVULN_MS = 2500;
/** Damage taken or dealt within this window keeps you vulnerable while answering. */
export const COMBAT_LOCK_MS = 3000;
export const KO_LOSS = 0.3; // share of diamonds dropped on a KO (before insurance)
export const HEAL_ON_CORRECT = 5;
export const BURROW_COOLDOWN = 3500;

export const CHAR_SCALE = 0.56; // TeacherToon units → world px

/* Energy: everyone starts with it, every step and every shot spends it, and only correct answers
   refill it. At 0 you cannot move, shoot or use powers until you answer. */
export const START_ENERGY = 1500; // default; the teacher picks it per match (ENERGY_RANGE)
export const ENERGY_RANGE = { min: 200, max: 6000, step: 100 } as const;
/** Energy a correct answer gives (before upgrades); the teacher picks it per match. */
export const ANSWER_ENERGY = 1500;
export const ANSWER_RANGE = { min: 500, max: 5000, step: 100 } as const;
/** Every step costs this much: a non-stop run empties one answer in about 20 seconds. */
export const STEP_ENERGY = 10;
/** Length of one step: a stride on the lawn, one block in the side-view modes. */
export const STEP_PX = 32;
export const STEP_PX_SIDE = 48;
export const stepCost = (side: boolean) => STEP_ENERGY / (side ? STEP_PX_SIDE : STEP_PX);

/* Keys: mystery boxes open with one key, and keys come from correct answers. */
export const KEYS_START = 3;
export const KEYS_PER_ANSWER = 2;
export const KEYS_MAX = 8;
/** One box can never add or take more diamonds than this (no jackpots, no ruin). */
export const BOX_CAP = 150;

/* Race: every correct answer moves you this many diamonds toward the goal, and boxes and knock-outs
   together can only cover half of it, so nobody wins without answering. */
export const RACE_ANSWER = 50;
export const RACE_LOOT = 0.5;
/** The goal is walked in this many stations: once you reach one you never fall behind it. */
export const RACE_STATIONS = 4;
/** Final bell in the Classic: diamonds every right answer adds. */
export const BELL_DIA = 25;
/** When the first one arrives, everybody else has this long to finish. */
export const RACE_LAST_MS = 60000;

/* Knockback score: launching a rival, and half as much for every correct answer. */
export const KB_LAUNCH = 100;
export const KB_ANSWER = 50;
/** From this score on, whoever leads is "wanted": launching them pays this many times more. */
export const WANTED_FROM = 200;
export const WANTED_X = 2;

/* Splash Recess: classrooms (blocks of the level) lock for the team that paints them whole, and
   every few right answers in a row empty a paint bucket around you. */
export const ROOM_COLS = 11;
export const ROOM_ROWS = 8;
export const ROOM_LOCK_MS = 20000;
export const ROOM_REST_MS = 25000;
export const BUCKET_STREAK = 3;

/** Extra time when the leading teams are level at the end (Color Clash). */
export const OVERTIME_MS = 30000;

/* Wrong answers: time to read the right one. Answering in a blink (or missing three in a row)
   waits longer, so guessing pays less than reading. */
export const WRONG_MS = 3000;
export const HASTY_MS = 7000;
export const HASTY_UNDER = 1500;
export const wrongPause = (tookMs: number, missesInARow: number) => (tookMs < HASTY_UNDER || missesInARow >= 3 ? HASTY_MS : WRONG_MS);
/** A touched mystery box stays grey this long, then it can be opened again. */
export const BOX_COOLDOWN_MS = 10000;

/** Map size step for a group: 0 small, 1 medium, 2 normal, 3 large (so a class of 8 meets as often
    as one of 35). */
export const mapSize = (people: number) => (people <= 8 ? 0 : people <= 16 ? 1 : people <= 28 ? 2 : 3);
export const SIZE_K = [0.74, 0.87, 1, 1.18] as const;

/** Portals (teleport + spawn) grow with the number of people in the match. */
export const portalCount = (players: number) => clamp(7 + Math.ceil(Math.max(0, players - 6) / 3), 7, 17);
/** Fixed mystery boxes on the map, more for bigger classes. */
export const boxCount = (players: number) => clamp(Math.round(26 + players * 1.5), 26, 72);

export type Fx =
  | 'speed' | 'slow' | 'root' | 'stun' | 'confuse' | 'blind' | 'charm'
  | 'invis' | 'invuln' | 'barrier' | 'regen' | 'genius' | 'magnet' | 'rapid' | 'hacked';

/** Bit per status flag in snapshots. */
export const FLAG = {
  alive: 1 << 0,
  invuln: 1 << 1,
  quiz: 1 << 2,
  invis: 1 << 3,
  stun: 1 << 4,
  root: 1 << 5,
  confuse: 1 << 6,
  slow: 1 << 7,
  speed: 1 << 8,
  barrier: 1 << 9,
  /** Knockback: the pixel blaster is reloading. */
  reload: 1 << 10,
  regen: 1 << 12,
  charm: 1 << 14,
  blind: 1 << 15,
  genius: 1 << 17,
  magnet: 1 << 18,
  rapid: 1 << 19,
  bot: 1 << 22,
  away: 1 << 23,
  combat: 1 << 24,
  overshield: 1 << 25,
  tired: 1 << 26,
  hacked: 1 << 27,
} as const;

export const FX_FLAG: Partial<Record<Fx, number>> = {
  speed: FLAG.speed, slow: FLAG.slow, root: FLAG.root, stun: FLAG.stun, confuse: FLAG.confuse, blind: FLAG.blind, charm: FLAG.charm,
  invis: FLAG.invis, invuln: FLAG.invuln, barrier: FLAG.barrier, regen: FLAG.regen, genius: FLAG.genius, magnet: FLAG.magnet,
  rapid: FLAG.rapid, hacked: FLAG.hacked,
};

/** Speed multiplier from status flags (client prediction uses the same rule as the host). */
export function speedFromFlags(f: number): number {
  if (f & (FLAG.stun | FLAG.root | FLAG.tired)) return 0;
  let m = 1;
  if (f & FLAG.speed) m *= 1.55;
  if (f & FLAG.slow) m *= 0.55;
  if (f & FLAG.charm) m *= 0.5;
  return m;
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function lerpAngle(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
export const aimToByte = (a: number) => Math.round(((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2) * 255) & 255;
export const byteToAim = (b: number) => (b / 255) * Math.PI * 2;

/** Small deterministic PRNG (map generation must match on every device). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
