/* Class Wars — host-authoritative simulation. Runs only in the teacher's (host's) browser at a
   fixed 30 Hz step. Clients send input + their predicted position; the host validates moves,
   resolves every hit, KO, pickup, box and power, and emits compact events that go out with the
   10 Hz snapshot. */
import {
  BASE_SPEED, BOX_COOLDOWN_MS, BURROW_COOLDOWN, COMBAT_LOCK_MS, FLAG, FX_FLAG, HEAL_ON_CORRECT, KO_LOSS, MAX_HP, MAX_SHIELD,
  KB_SPEED, PAINT_CELL, PAINT_R, PLAYER_R, SHIELD_REGEN, SHIELD_REGEN_DELAY, SPAWN_INVULN_MS, SPLAT_R, START_ENERGY, TICK_MS,
  ANSWER_ENERGY, BOX_CAP, KB_ANSWER, KB_LAUNCH, KEYS_MAX, KEYS_PER_ANSWER, KEYS_START, OVERTIME_MS, RACE_ANSWER, RACE_LOOT, stepCost, wrongPause,
  BELL_DIA, BUCKET_STREAK, RACE_LAST_MS, RACE_STATIONS, ROOM_LOCK_MS, ROOM_REST_MS, WANTED_FROM, WANTED_X,
  BOT_LEVELS, MAX_EXTRA_JUMPS, PED_MS, TILE, aimToByte, respawnMs, sideView, type Fx, type Game,
} from './constants';
import { BLASTER, BOX_EFFECTS, CHAR_IDS, DIA_OUTCOMES, INF, PIXEL, PIXEL_PJ, PJ, blasterTier, POWERS, UPGRADES, WEAPONS, answerGain, energyMul, freshUps, scaled, upCost, upValue, upsToArr, type UpKey, type Ups } from './defs';
import { freeSpot, generateMap, hitsWall, moveCircle, paintCols, paintMask, paintRooms, paintRows, resolve, type GameMap } from './map';
import { CLIMB_MAX_JUMPS, JUMP_ENERGY, STOREY_H, SUMMIT_ENDS, metres, platAt, storeyOf, support } from './climb';
import { RECESS_R, WARN, dayGain, inside, planDay, type DayEvent } from './day';
import { kbStep, newBody, onGround, outOfStage, standOn, type Body } from './kb';

export type Ev = (string | number)[];

export interface SimPlayer {
  idx: number;
  peer: string | null;
  name: string;
  char: number;
  uid: string | null;
  guest: boolean;
  bot: boolean;
  connected: boolean;
  x: number; y: number; px: number; py: number;
  /** Walking velocity of the last tick (px/s), for aim leading. */
  wvx: number; wvy: number;
  vx: number; vy: number;
  tx: number; ty: number; hasT: boolean; lastAcceptT: number;
  mx: number; my: number;
  aim: number; ad: number;
  hp: number; sh: number; dia: number; en: number;
  alive: boolean; respawnAt: number;
  weapon: number; ammo: number; weaponUntil: number; nextFire: number;
  attackHeld: boolean; atkC: number; powC: number; bonC: number; pendingShot: boolean;
  powerReadyAt: number; borrowed: number; bCharges: number; bonusReadyAt: number;
  costume: number; costumeUntil: number;
  fx: Partial<Record<Fx, number>>;
  fv: number;
  lastDmgAt: number; lastCombatAt: number; lastHitBy: number;
  inQuiz: boolean;
  streak: number; bestStreak: number; correct: number; wrong: number; kos: number; deaths: number; boxes: number;
  ups: Ups;
  burrowReadyAt: number;
  /** Color Clash team (−1 = none). */
  team: number;
  /** Knockback damage %. */
  pct: number;
  /** Knockback physics body (bots only; phones simulate their own). */
  body: Body | null;
  /** Bot input for knockback: a jump / drop request this tick. */
  jumpQ: boolean; downQ: boolean;
  lastHitAt: number;
  /** Color Clash: extra air jumps from boxes (until KO). */
  jumps: number;
  /** The weapon a box gadget returns to; knockback: pixel blaster tier (0–4) and reload end (0 = not reloading). */
  main: number; lvl: number; reloadAt: number;
  /** Keys for mystery boxes; Race: diamonds that did not come from answers. */
  keys: number; loot: number; keyHintAt: number;
  /** Questions: when the current one came up, wrong answers in a row, no answers accepted until. */
  qAt: number; misses: number; ansLock: number;
  /** Side view: a phone that went quiet in mid-air keeps falling here until it reports again. */
  ghost: Body | null; ghostAt: number; pedUntil: number;
  /** Race and tower: order of arrival (0 = still on the way). Tower: jumps already paid for. */
  fin: number; jumpN: number;
  /** Sent out by the teacher during the match. */
  out: boolean;
  /* bot brain scratch */
  brain?: Record<string, number>;
}

interface Proj { id: number; kind: number; x: number; y: number; vx: number; vy: number; owner: number; dist: number; range: number; dmg: number; kb: number; r: number; hit: Set<number>; pierce: boolean; explode: number; homing?: boolean; bounces?: number }
interface Gem { id: number; x: number; y: number; v: number; lock: number; lockUntil: number }
interface Box { id: number; x: number; y: number; readyAt: number }
interface Zone { id: number; x: number; y: number; r: number; until: number; owner: number }
interface Strike { x: number; y: number; r: number; at: number; dmg: number; kb: number; owner: number; stun: number; kind: string }

export interface SimSettings {
  durationMs: number; goal: number; portals?: number; startEnergy?: number;
  /** Energy a correct answer gives (before upgrades). */
  answerEnergy?: number;
  /** Map size step (mapSize). */
  size?: number;
  game?: Game;
  /** Color Clash: number of teams (2–4). */
  teams?: number;
  /** Bot difficulty: index into BOT_LEVELS. */
  botLevel?: number;
  /** The school day: timetable of moments (see day.ts). */
  day?: boolean;
}
interface RoomLock { cells: number[]; team: number; until: number; rest: number }

/** Color Clash team bases: one portal per team, in opposite corners. */
const TEAM_BASE = [0, 5, 2, 3];

/** How long a launched phone has to confirm the launch before the host flies it. */
const GHOST_WAIT = 350;

export class Sim {
  map: GameMap;
  now = 0;
  tick = 0;
  players: SimPlayer[] = [];
  projs: Proj[] = [];
  gems = new Map<number, Gem>();
  boxes = new Map<number, Box>();
  zones: Zone[] = [];
  strikes: Strike[] = [];
  events: Ev[] = [];
  urgent = false;
  ended = false;
  winner = -1;
  private nextId = 1;
  rand = Math.random;
  settings: SimSettings;
  game: Game;
  teams: number;
  /* Color Clash: cell owner (0 = none, team + 1), which cells count, changes since the last flush. */
  paint: Uint8Array | null = null;
  paintable: Uint8Array | null = null;
  teamCells: number[] = [];
  private paintDirty = new Map<number, number>();
  private teamsSent = '';
  winnerTeam = -1;
  /** The clock was extended because the leading teams were level. */
  overtime = false;
  /** Energy per correct answer in this match. */
  per: number;
  /** The timetable, what is going on now, and a pop quiz waiting for the host to run it. */
  agenda: DayEvent[] = [];
  day: DayEvent | null = null;
  examDue = false;
  /** How many have arrived (race, tower), and when the race's last call ends. */
  fins = 0;
  private lastCall = false;
  /** Sky Detention: who is wanted (−1 nobody). */
  wanted = -1;
  /** Splash Recess: classrooms. */
  locks: RoomLock[] = [];
  private roomOf: Int16Array | null = null;

  constructor(seed: number, settings: SimSettings) {
    this.game = settings.game ?? 'arena';
    this.teams = this.game === 'paint' ? Math.max(2, Math.min(4, settings.teams ?? 2)) : 0;
    this.map = generateMap(seed, settings.portals, this.game, settings.size);
    this.settings = settings;
    this.per = settings.answerEnergy ?? ANSWER_ENERGY;
    if (this.game === 'paint') {
      this.paintable = paintMask(this.map);
      this.paint = new Uint8Array(this.paintable.length);
      this.teamCells = Array(this.teams).fill(0);
      this.buildRooms();
    }
    if (settings.day) this.agenda = planDay(this.game, settings.durationMs);
  }

  /** Splash Recess: split the level into classrooms (their paintable cells). */
  private buildRooms() {
    const rooms = paintRooms(this.map);
    this.locks = Array.from({ length: rooms.count }, () => ({ cells: [], team: -1, until: 0, rest: 0 }));
    this.roomOf = new Int16Array(this.paintable!.length).fill(-1);
    this.paintable!.forEach((ok, i) => {
      if (!ok) return;
      const r = rooms.of(i);
      this.locks[r].cells.push(i);
      this.roomOf![i] = r;
    });
  }

  get side() { return sideView(this.game); }
  /** Top-down shots fly 18 px above the ground; side-view shots are where they are drawn. */
  get lift() { return this.side ? 0 : 18; }
  get bot() { return BOT_LEVELS[Math.max(0, Math.min(2, this.settings.botLevel ?? 0))]; }
  /** Rivals: not yourself and not your team. */
  foe(p: SimPlayer, q: SimPlayer) { return q !== p && q.alive && q.connected && (!this.teams || q.team !== p.team); }
  base(team: number) { return this.map.burrows[(this.map.tiles || this.map.kind === 'kb' ? team : TEAM_BASE[team]) % this.map.burrows.length]; }

  get remainingMs() { return Math.max(0, this.settings.durationMs - this.now); }

  id() { return this.nextId++; }
  ev(e: Ev, urgent = false) { this.events.push(e); if (urgent) this.urgent = true; }

  addPlayer(o: { peer: string | null; name: string; char: number; uid: string | null; guest: boolean; bot: boolean }): SimPlayer {
    const idx = this.players.length;
    let team = -1;
    if (this.teams) {
      const n = Array(this.teams).fill(0);
      for (const q of this.players) if (q.team >= 0 && q.connected) n[q.team]++;
      team = n.indexOf(Math.min(...n));
    }
    const b = team >= 0 ? this.base(team) : this.map.burrows[idx % this.map.burrows.length];
    const p: SimPlayer = {
      idx, ...o, connected: true, team, pct: 0, body: null, jumpQ: false, downQ: false, lastHitAt: -1e9, jumps: 0, main: 0, lvl: 0, reloadAt: 0,
      keys: KEYS_START, loot: 0, keyHintAt: -1e9, qAt: 0, misses: 0, ansLock: 0, ghost: null, ghostAt: 0, pedUntil: 0, fin: 0, jumpN: -1, out: false,
      x: b.x, y: b.y + 60, px: b.x, py: b.y + 60, wvx: 0, wvy: 0, vx: 0, vy: 0, tx: b.x, ty: b.y + 60, hasT: false, lastAcceptT: 0,
      mx: 0, my: 0, aim: Math.PI / 2, ad: 200,
      hp: MAX_HP, sh: MAX_SHIELD, dia: 0, en: this.settings.startEnergy ?? START_ENERGY, alive: true, respawnAt: 0,
      weapon: 0, ammo: INF, weaponUntil: 0, nextFire: 0, attackHeld: false, atkC: 0, powC: 0, bonC: 0, pendingShot: false,
      powerReadyAt: 3000, borrowed: -1, bCharges: 0, bonusReadyAt: 0, costume: -1, costumeUntil: 0,
      fx: { invuln: this.now + SPAWN_INVULN_MS }, fv: 0, lastDmgAt: -1e9, lastCombatAt: -1e9, lastHitBy: -1,
      inQuiz: false, streak: 0, bestStreak: 0, correct: 0, wrong: 0, kos: 0, deaths: 0, boxes: 0, ups: freshUps(),
      burrowReadyAt: this.now + BURROW_COOLDOWN,
    };
    if (this.game === 'kb') { p.weapon = p.main = PIXEL; p.ammo = BLASTER[0].mag; }
    if (this.side) {
      p.y = p.py = p.ty = b.y;
      if (o.bot || !o.peer) p.body = newBody(p.x, p.y);
      // Sky Detention: everybody starts on a pedestal that vanishes, like after a launch
      if (this.game === 'kb') { p.pedUntil = this.now + PED_MS + 500; if (p.body) standOn(p.body, PED_MS / 1000); }
    }
    this.players.push(p);
    if (this.now > 45000) this.catchUp(p);
    return p;
  }

  /** Somebody who arrives late gets the class's average upgrades and one answer's worth of energy
      (never points); in the tower they start on the floor of the last climbers. */
  private catchUp(p: SimPlayer) {
    const rest = this.players.filter((q) => q !== p && q.connected && !q.bot);
    p.en = Math.max(p.en, this.per);
    if (!rest.length) return;
    for (const u of UPGRADES) p.ups[u.id] = Math.floor(rest.reduce((s, q) => s + q.ups[u.id], 0) / rest.length);
    p.hp = this.maxHp(p);
    if (this.game === 'kb') p.lvl = Math.floor(rest.reduce((s, q) => s + q.lvl, 0) / rest.length);
    const t = this.map.tower;
    if (t) {
      const s = Math.min(...rest.map((q) => storeyOf(t, q.y)));
      p.y = p.py = p.ty = t.ground - Math.min(s, t.floors - 1) * STOREY_H - 2;
      if (p.body) p.body.y = p.y;
      p.dia = metres(t, p.y);
    }
  }

  /** Order on the board: arrivals first, then points, then right answers. */
  rank(a: SimPlayer, b: SimPlayer) { return (a.fin || 1e9) - (b.fin || 1e9) || b.dia - a.dia || b.correct - a.correct || b.kos - a.kos; }

  maxHp(p: SimPlayer) { return upValue('hp', p.ups.hp); }
  has(p: SimPlayer, f: Fx) { return (p.fx[f] ?? 0) > this.now; }
  give(p: SimPlayer, f: Fx, ms: number) { p.fx[f] = Math.max(p.fx[f] ?? 0, this.now + ms); }
  lookChar(p: SimPlayer) { return p.costume >= 0 ? p.costume : p.char; }
  tired(p: SimPlayer) { return p.en <= 0; }
  /** Can shoot and use powers (hacked players can still walk). */
  canAct(p: SimPlayer) { return this.game !== 'climb' && p.alive && !p.inQuiz && !this.tired(p) && !this.has(p, 'stun') && !this.has(p, 'hacked'); }
  speedMul(p: SimPlayer) {
    if (this.tired(p) || this.has(p, 'stun') || this.has(p, 'root')) return 0;
    let m = 1;
    if (this.has(p, 'speed')) m *= 1.55;
    if (this.has(p, 'slow')) m *= 0.55;
    if (this.has(p, 'charm')) m *= 0.5;
    if (p.bot) m *= this.bot.speed;
    if (this.paint && p.team >= 0) m *= paintSpeed(this.paint, this.map, p.team, p.x, p.y);
    return m;
  }
  hitR(_p: SimPlayer) { return PLAYER_R; }

  flags(p: SimPlayer): number {
    let f = 0;
    if (p.alive) f |= FLAG.alive;
    if (p.inQuiz) f |= FLAG.quiz;
    if (p.bot) f |= FLAG.bot;
    if (!p.connected) f |= FLAG.away;
    if (this.now - p.lastCombatAt < COMBAT_LOCK_MS) f |= FLAG.combat;
    if (p.sh > MAX_SHIELD) f |= FLAG.overshield;
    if (p.en <= 0) f |= FLAG.tired;
    if (p.reloadAt) f |= FLAG.reload;
    for (const k in p.fx) {
      const fl = FX_FLAG[k as Fx];
      if (fl && (p.fx[k as Fx] ?? 0) > this.now) f |= fl;
    }
    return f;
  }

  /* ------------------------------------------------------------------ tick */
  step() {
    if (this.ended) return;
    const dt = TICK_MS / 1000;
    this.now += TICK_MS;
    this.tick++;
    const now = this.now;
    this.runDay();

    for (const p of this.players) {
      p.px = p.x;
      p.py = p.y;
      if (!p.connected) continue;
      if (!p.alive) {
        if (now >= p.respawnAt) this.respawn(p);
        continue;
      }
      // Expiring things.
      if (p.costume >= 0 && now > p.costumeUntil) { p.costume = -1; this.ev(['cs', p.idx, -1]); }
      if (p.weapon !== 0 && p.weaponUntil && now > p.weaponUntil) this.setWeapon(p, 0);
      if (p.weapon === PIXEL) {
        // the magazine refills after the reload, or by itself after ~1.6 s without shooting
        if (p.reloadAt && now >= p.reloadAt) { p.reloadAt = 0; p.ammo = blasterTier(p.lvl).mag; }
        else if (!p.reloadAt && p.ammo < blasterTier(p.lvl).mag && now > p.nextFire + 1600) this.reload(p);
      }

      // Movement.
      const mul = this.speedMul(p);
      const speed = BASE_SPEED * mul;
      if (this.side) { this.moveKb(p, mul, dt); }
      else {
      let nx = p.x, ny = p.y;
      if (p.peer && !p.bot) {
        if (p.hasT && mul > 0) {
          const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
          const maxStep = speed * dt * 1.4 + 1;
          if (d > 0.5) {
            const s = Math.min(1, maxStep / d);
            nx += dx * s;
            ny += dy * s;
          }
        }
      } else if (mul > 0) {
        let mx = p.mx, my = p.my;
        if (this.has(p, 'confuse')) { mx = -mx; my = -my; }
        const l = Math.hypot(mx, my);
        if (l > 0.01) {
          nx += (mx / Math.max(1, l)) * speed * dt;
          ny += (my / Math.max(1, l)) * speed * dt;
        }
      }
      // Walking spends energy (knockback and jumps do not).
      const walked = Math.hypot(nx - p.x, ny - p.y);
      if (walked > 0.2) {
        if (!this.onBreak(p)) this.spend(p, walked * stepCost(false));
        if (p.en <= 0) { nx = p.x; ny = p.y; } // ran dry: this step does not happen (the phone was pinned here)
      }
      if (Math.abs(p.vx) + Math.abs(p.vy) > 1) {
        nx += p.vx * dt;
        ny += p.vy * dt;
        const k = Math.exp(-dt * 7);
        p.vx *= k;
        p.vy *= k;
      } else { p.vx = 0; p.vy = 0; }
      [p.x, p.y] = moveCircle(this.map, p.x, p.y, nx - p.x, ny - p.y);
      }
      p.wvx = (p.x - p.px) / dt; p.wvy = (p.y - p.py) / dt;
      if (!p.alive) continue; // knocked off the stage this tick
      if (this.paint && !p.inQuiz) this.paintAt(p.x, p.y + TILE / 2, PAINT_R, p.team, p); // the block under your feet

      // Regeneration.
      const maxHp = this.maxHp(p);
      if (this.has(p, 'regen') && p.hp < maxHp) p.hp = Math.min(maxHp, p.hp + 5 * dt);
      if (now - p.lastDmgAt > SHIELD_REGEN_DELAY && p.sh < MAX_SHIELD) p.sh = Math.min(MAX_SHIELD, p.sh + SHIELD_REGEN * dt);
      if (p.sh > MAX_SHIELD) p.sh = Math.max(MAX_SHIELD, p.sh - 2 * dt);

      // Attacks and powers.
      if (p.pendingShot || p.attackHeld) this.fire(p);

      // Burrows.
      if (!this.side && now >= p.burrowReadyAt) {
        for (const b of this.map.burrows) {
          if (Math.hypot(b.x - p.x, b.y - p.y) < 34) {
            const others = this.map.burrows.filter((o) => o.id !== b.id);
            const to = others[Math.floor(this.rand() * others.length)];
            this.teleport(p, to.x, to.y + 62, 'burrow', b.id);
            p.burrowReadyAt = now + BURROW_COOLDOWN;
            break;
          }
        }
      }

      // Pickups.
      const magnet = this.has(p, 'magnet');
      for (const g of this.gems.values()) {
        if (g.lock === p.idx && now < g.lockUntil) continue;
        const d2 = (g.x - p.x) ** 2 + (g.y - p.y) ** 2;
        if (d2 < (magnet ? 230 * 230 : 40 * 40)) {
          this.gems.delete(g.id);
          this.ev(['gc', g.id, p.idx, this.addLoot(p, g.v)]);
        }
      }
      for (const b of this.boxes.values()) {
        if (now >= b.readyAt && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 42 * 42) {
          if (p.keys > 0) this.openBox(p, b);
          else if (now > p.keyHintAt) { p.keyHintAt = now + 2500; this.ev(['nk', p.idx]); }
        }
      }
    }

    // Player–player separation (soft), so crowds do not stack on one pixel.
    for (let i = 0; i < (this.side ? 0 : this.players.length); i++) {
      const a = this.players[i];
      if (!a.alive || !a.connected) continue;
      for (let j = i + 1; j < this.players.length; j++) {
        const b = this.players[j];
        if (!b.alive || !b.connected) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d > 0 && d < PLAYER_R * 1.4) {
          const push = (PLAYER_R * 1.4 - d) / 2;
          if (!a.peer || a.bot) { a.x -= (dx / d) * push; a.y -= (dy / d) * push; }
          if (!b.peer || b.bot) { b.x += (dx / d) * push; b.y += (dy / d) * push; }
        }
      }
    }

    this.stepProjectiles(dt);
    this.stepStrikes();
    this.stepZones();

    if (this.settings.goal > 0) {
      for (const p of this.players) if (!p.fin && p.dia >= this.settings.goal) this.arrive(p);
    }
    if (this.fins) {
      const racing = this.players.filter((p) => p.connected && !p.fin).length;
      if (!racing || (this.map.tower && this.fins >= SUMMIT_ENDS)) this.ended = true;
    }
    if (this.game === 'kb' && this.tick % 30 === 0) {
      const top = [...this.players].filter((p) => p.connected).sort((a, b) => b.dia - a.dia);
      const w = top.length > 2 && top[0].dia >= WANTED_FROM && top[0].dia > top[1].dia ? top[0].idx : -1;
      if (w !== this.wanted) { this.wanted = w; this.ev(['wd', w]); }
    }
    if (now >= this.settings.durationMs) this.timeUp();
    if (this.ended && this.teams) this.winnerTeam = this.leadingTeam();
  }

  /** Somebody reached the goal (race) or the summit (tower). */
  private arrive(p: SimPlayer) {
    p.fin = ++this.fins;
    if (this.winner < 0) this.winner = p.idx;
    if (this.settings.goal > 0) {
      p.dia = this.settings.goal;
      if (!this.lastCall) {
        // the first one starts the last call for everybody else
        this.lastCall = true;
        this.settings.durationMs = Math.min(this.settings.durationMs, this.now + RACE_LAST_MS);
      }
    }
    this.ev(['fi', p.idx, p.fin, this.settings.goal > 0 ? Math.round(this.settings.durationMs - this.now) : 0], true);
  }

  /** The timetable: announce what is coming, start it and end it. */
  private runDay() {
    if (this.day && this.now >= this.day.at + this.day.ms) this.day = null;
    for (const e of this.agenda) {
      if (!e.told && this.now >= e.at - WARN[e.k]) {
        e.told = true;
        if (e.k === 'recess' && this.game === 'arena') {
          const spots = [...this.map.rooms.map((r) => [r.x + r.w / 2, r.y + r.h / 2]), ...this.map.burrows.map((b) => [b.x, b.y + 40])];
          const near = this.map.rooms.length && this.rand() < 0.7 ? this.map.rooms.length : spots.length;
          [e.x, e.y] = spots[Math.floor(this.rand() * near)].map(Math.round);
          e.r = RECESS_R;
        }
        this.ev(['sd', e.k, Math.max(0, Math.round(e.at - this.now)), e.ms, e.x, e.y, e.r], true);
      }
      if (e.told && !e.begun && this.now >= e.at) {
        e.begun = true;
        this.day = e;
        if (e.k === 'exam') this.examDue = true;
        if (e.k === 'swap') this.classChange();
      }
    }
  }

  /** Class change: everybody moves to another place and the boxes fill up again. */
  private classChange() {
    const spots = [...this.map.burrows];
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    let k = 0;
    for (const p of this.players) {
      if (!p.alive || !p.connected) continue;
      const b = spots[k++ % spots.length];
      this.teleport(p, b.x + (this.rand() - 0.5) * 30, b.y + 62, 'spawn', b.id);
      this.give(p, 'invuln', SPAWN_INVULN_MS);
      p.burrowReadyAt = this.now + BURROW_COOLDOWN;
    }
    for (const b of this.boxes.values()) if (b.readyAt > this.now) { b.readyAt = 0; this.ev(['bx', b.id, Math.round(b.x), Math.round(b.y)]); }
  }

  /** Recess: walking is free (in its place on the lawn, everywhere in the side-view modes). */
  onBreak(p: SimPlayer) { return this.day?.k === 'recess' && inside(this.day, p.x, p.y); }

  /** Race: the last station you passed; you never go back behind it. */
  station(p: SimPlayer) {
    const step = this.settings.goal / RACE_STATIONS;
    return this.settings.goal > 0 ? Math.floor(p.dia / step) * step : 0;
  }

  /** One minute more (the teacher's button). */
  addTime(ms: number) {
    this.settings.durationMs += ms;
    for (const e of this.agenda) if (e.k === 'bell') { if (this.day === e) this.day = null; e.at += ms; e.told = e.begun = false; }
    this.ev(['mt', ms], true);
  }

  /** The teacher sends somebody out: they leave the board and cannot come back in this match. */
  expel(p: SimPlayer) {
    p.out = true; p.connected = false; p.attackHeld = false; p.dia = 0; p.loot = 0; p.fin = 0;
    this.setQuiz(p, false);
  }

  /** Everything a match needs to go on after the teacher's page reloads (plain JSON). The map is not
      here: it comes out of the seed again. Shots in the air are dropped. */
  dump() {
    return {
      now: this.now, tick: this.tick, nextId: this.nextId, dur: this.settings.durationMs, winnerTeam: this.winnerTeam, overtime: this.overtime,
      players: this.players.map((p) => ({ ...p, body: null, ghost: null })),
      gems: [...this.gems.values()], boxes: [...this.boxes.values()], zones: this.zones,
      paint: this.paint ? rle(this.paint) : null, teamCells: this.teamCells,
      agenda: this.agenda, day: this.day ? this.agenda.indexOf(this.day) : -1, examDue: this.examDue, fins: this.fins, lastCall: this.lastCall, wanted: this.wanted,
      locks: this.locks.map((l) => [l.team, l.until, l.rest]),
    };
  }
  /** Put a saved match into a simulation just made with the same seed and settings. */
  restore(d: ReturnType<Sim['dump']>) {
    this.now = d.now; this.tick = d.tick; this.nextId = d.nextId; this.settings.durationMs = d.dur; this.winnerTeam = d.winnerTeam; this.overtime = d.overtime;
    this.players = d.players.map((p) => ({ ...p, body: this.side && (p.bot || !p.peer) ? newBody(p.x, p.y) : null, pendingShot: false, attackHeld: false }));
    this.gems = new Map(d.gems.map((g) => [g.id, g]));
    this.boxes = new Map(d.boxes.map((b) => [b.id, b]));
    this.zones = d.zones;
    if (this.paint && d.paint) unrle(d.paint, this.paint);
    this.teamCells = d.teamCells;
    this.agenda = d.agenda; this.day = d.agenda[d.day] ?? null; this.examDue = d.examDue; this.fins = d.fins; this.lastCall = d.lastCall; this.wanted = d.wanted;
    d.locks.forEach(([team, until, rest], i) => { if (this.locks[i]) Object.assign(this.locks[i], { team, until, rest }); });
  }

  /** The clock ran out: level teams get one overtime, otherwise the match is over. */
  private timeUp() {
    if (this.teams && !this.overtime) {
      const top = Math.max(...this.teamCells);
      if (this.teamCells.filter((c) => c === top).length > 1) {
        this.overtime = true;
        this.settings.durationMs += OVERTIME_MS;
        this.ev(['ot', OVERTIME_MS], true);
        return;
      }
    }
    this.ended = true;
  }

  /** The winning team: most cells, then most correct answers; −1 = a real draw. */
  leadingTeam() {
    const right = this.teamCells.map((_, t) => this.players.reduce((s, p) => s + (p.team === t ? p.correct : 0), 0));
    const order = this.teamCells.map((_, t) => t).sort((a, b) => this.teamCells[b] - this.teamCells[a] || right[b] - right[a]);
    const [a, b] = order;
    return b !== undefined && this.teamCells[a] === this.teamCells[b] && right[a] === right[b] ? -1 : a;
  }

  /** Diamonds from boxes, gems and knock-outs. In a Race they only cover part of the goal. */
  addLoot(p: SimPlayer, v: number) {
    if (this.settings.goal > 0) {
      v = Math.max(0, Math.min(v, Math.floor(this.settings.goal * RACE_LOOT) - p.loot));
      p.loot += v;
    }
    p.dia += v;
    return v;
  }
  loseDia(p: SimPlayer, v: number) {
    v = Math.min(v, p.dia - this.station(p));
    p.dia -= v;
    p.loot = Math.max(0, p.loot - v);
    return v;
  }

  /** Knockback movement: phones report their own physics, bots run it here. Off the stage = out. */
  private moveKb(p: SimPlayer, mul: number, dt: number) {
    const ox = p.x;
    if (p.body) {
      const b = p.body;
      const jump = p.jumpQ, down = p.downQ && this.game !== 'kb'; // knockback: no dropping through ledges
      p.jumpQ = p.downQ = false;
      b.airMax = 1 + p.jumps;
      kbStep(this.map, b, Math.max(-1, Math.min(1, p.mx)), jump, down, mul, dt, this.now);
      if (this.map.tower) this.payJumps(p, b.jumps);
      p.x = b.x; p.y = b.y;
    } else {
      // A phone that was launched, or that went quiet in mid-air, and does not report back (locked
      // screen, lost signal): the host keeps its body falling until the phone answers again.
      if (!this.map.tower && !p.ghost && p.hasT && this.now > p.pedUntil && this.now - p.lastAcceptT > 1500 && !onGround(this.map, p.x, p.y, this.now)) { p.ghost = newBody(p.x, p.y); p.ghostAt = 0; }
      if (p.ghost && this.now >= p.ghostAt) {
        kbStep(this.map, p.ghost, 0, false, false, 1, dt, this.now);
        p.x = p.tx = p.ghost.x; p.y = p.ty = p.ghost.y;
      } else if (p.hasT) { p.x = p.tx; p.y = p.ty; }
    }
    // walking spends energy (flying from a hit does not)
    let dx = p.x - ox;
    if (this.map.moving || this.map.tower) {
      const on = support(this.map, p.x, p.y, this.now);
      if (on?.mv) dx -= platAt(on, this.now).x - platAt(on, this.now - dt * 1000).x; // carried, not walked
      if (on && this.map.tower) this.climbed(p);
    }
    const walked = Math.min(Math.abs(dx), KB_SPEED * mul * dt * 1.2);
    if (walked > 0.2 && !p.ghost && !p.inQuiz && !this.onBreak(p)) this.spend(p, walked * stepCost(true));
    if (this.game === 'kb' ? outOfStage(this.map, p.x, p.y) : p.y > this.map.h + 200 || p.y < -400) {
      const by = this.now - p.lastHitAt < 7000 ? this.players[p.lastHitBy] : undefined;
      this.ko(p, by);
    }
  }

  /** Tower: jumps are counted by the phone's body (or the bot's) and paid here. */
  payJumps(p: SimPlayer, n: number) {
    const d = p.jumpN < 0 || n < p.jumpN ? 0 : Math.min(4, n - p.jumpN);
    p.jumpN = n;
    if (d > 0 && !this.onBreak(p)) this.spend(p, d * JUMP_ENERGY);
  }
  /** Tower: standing on something: your best height counts, and the summit is the end. */
  private climbed(p: SimPlayer) {
    const t = this.map.tower!, m = metres(t, p.y);
    if (m > p.dia) p.dia = m;
    if (!p.fin && p.y <= t.summit + 3) this.arrive(p);
  }

  /* ---------------------------------------------------------- Color Clash */
  /** Paint the cells within r of (x, y) for a team; the painter scores one point per cell taken. */
  paintAt(x: number, y: number, r: number, team: number, by: SimPlayer | null) {
    const grid = this.paint, mask = this.paintable;
    if (!grid || !mask || team < 0) return 0;
    const cols = paintCols(this.map), rows = paintRows(this.map), v = team + 1;
    const c0 = Math.max(0, Math.floor((x - r) / PAINT_CELL)), c1 = Math.min(cols - 1, Math.floor((x + r) / PAINT_CELL));
    const r0 = Math.max(0, Math.floor((y - r) / PAINT_CELL)), r1 = Math.min(rows - 1, Math.floor((y + r) / PAINT_CELL));
    let n = 0;
    for (let cy = r0; cy <= r1; cy++)
      for (let cx = c0; cx <= c1; cx++) {
        const i = cy * cols + cx;
        if (!mask[i] || grid[i] === v) continue;
        const rm = this.roomOf ? this.locks[this.roomOf[i]] : null;
        if (rm && rm.until > this.now) continue; // a locked classroom keeps its colour
        const dx = (cx + 0.5) * PAINT_CELL - x, dy = (cy + 0.5) * PAINT_CELL - y;
        if (dx * dx + dy * dy > r * r) continue;
        if (grid[i]) this.teamCells[grid[i] - 1]--;
        grid[i] = v;
        this.teamCells[team]++;
        this.paintDirty.set(i, v);
        n++;
      }
    if (by) by.dia += n;
    if (n && this.roomOf) this.checkRooms(team, c0, c1, r0, r1, cols);
    return n;
  }

  /** A classroom painted whole by one team locks for a while. */
  private checkRooms(team: number, c0: number, c1: number, r0: number, r1: number, cols: number) {
    const seen = new Set<number>();
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) { const r = this.roomOf![cy * cols + cx]; if (r >= 0) seen.add(r); }
    for (const r of seen) {
      const L = this.locks[r];
      if (L.until > this.now || L.rest > this.now || L.cells.length < 4 || L.cells.some((i) => this.paint![i] !== team + 1)) continue;
      L.team = team; L.until = this.now + ROOM_LOCK_MS; L.rest = L.until + ROOM_REST_MS;
      this.ev(['lk', r, team, ROOM_LOCK_MS], true);
    }
  }

  /** Paint changes since the last call, as events for the snapshot. */
  takePaint(): Ev[] {
    if (!this.paint) return [];
    const out: Ev[] = [];
    if (this.paintDirty.size) {
      const e: Ev = ['pd'];
      for (const [i, v] of this.paintDirty) e.push(i, v);
      this.paintDirty.clear();
      out.push(e);
    }
    const ts = this.teamCells.join(',');
    if (ts !== this.teamsSent) { this.teamsSent = ts; out.push(['ts', ...this.teamCells]); }
    return out;
  }

  /** Aim help: if a rival is within a small angle of where you aim and in range, aim where they
      will be when the shot arrives (speed 0 = instant / thrown to a point). */
  assist(p: SimPlayer, speed: number, range: number, cone = 0.16): number {
    const sx = p.x, sy = p.y - 18;
    let best: SimPlayer | null = null, bestErr = cone;
    for (const q of this.players) {
      if (!this.foe(p, q) || this.has(q, 'invis')) continue;
      const dx = q.x - sx, dy = q.y - 22 - sy, d = Math.hypot(dx, dy);
      if (d > range + 40 || d < 1) continue;
      let err = Math.atan2(dy, dx) - p.aim;
      while (err > Math.PI) err -= Math.PI * 2;
      while (err < -Math.PI) err += Math.PI * 2;
      // a wider cone up close, where a few degrees miss by little anyway
      if (Math.abs(err) < bestErr * (d < 180 ? 1.6 : 1)) { bestErr = Math.abs(err); best = q; }
    }
    if (!best) return p.aim;
    let tx = best.x, ty = best.y - 22;
    if (speed > 0) {
      for (let i = 0; i < 2; i++) {
        const tt = Math.min(0.9, Math.hypot(tx - sx, ty - sy) / speed);
        tx = best.x + best.wvx * tt; ty = best.y - 22 + best.wvy * tt;
      }
    }
    return Math.atan2(ty - sy, tx - sx);
  }

  /* ------------------------------------------------------------- weapons */
  setWeapon(p: SimPlayer, w: number, keep = false) {
    if (w === 0 && p.main) { w = p.main; keep = true; } // a box gadget ran out: back to your own
    const def = WEAPONS[w];
    p.weapon = w;
    p.reloadAt = 0;
    p.ammo = w === PIXEL ? blasterTier(p.lvl).mag : keep ? INF : def.ammo;
    p.weaponUntil = !keep && def.lasts ? this.now + def.lasts * 1000 : 0;
    p.nextFire = Math.min(p.nextFire, this.now + 150);
    this.ev(['wp', p.idx, w]);
  }

  /** Pixel blaster: start reloading (the bolts stop until the magazine is full again). */
  reload(p: SimPlayer) {
    if (p.reloadAt || p.weapon !== PIXEL) return;
    p.reloadAt = this.now + blasterTier(p.lvl).reload * 1000;
    this.ev(['rl', p.idx]);
  }

  fire(p: SimPlayer) {
    if (!this.canAct(p) || this.has(p, 'charm')) { p.pendingShot = false; return; }
    if (this.now < p.nextFire) return;
    if (p.weapon === PIXEL && (p.reloadAt || p.ammo <= 0)) { p.pendingShot = false; return; }
    p.pendingShot = false;
    const def = WEAPONS[p.weapon];
    const cd = def.cd * (this.has(p, 'rapid') ? 0.6 : 1);
    p.nextFire = this.now + cd;
    this.spend(p, def.en);
    if (def.kind !== 'melee') p.aim = this.assist(p, def.kind === 'grenade' ? 0 : def.speed, def.range);
    if (p.fx.invis && this.has(p, 'invis')) { p.fx.invis = 0; this.ev(['rv', p.idx]); }
    p.lastCombatAt = this.now;
    const a = p.aim, cx = Math.cos(a), cy = Math.sin(a);
    const dmgMul = 1;
    const sx = p.x + cx * (PLAYER_R + 12), sy = p.y - 18 + cy * (PLAYER_R + 12);
    switch (def.kind) {
      case 'melee': {
        this.ev(['sw', p.idx, aimToByte(a)]);
        for (const q of this.players) {
          if (!this.foe(p, q)) continue;
          const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
          if (d > def.range + this.hitR(q)) continue;
          let da = Math.atan2(dy, dx) - a;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          if (Math.abs(da) > 1.0 && d > PLAYER_R * 1.5) continue;
          this.damage(q, def.dmg * dmgMul, p, (dx / (d || 1)) * def.kb, (dy / (d || 1)) * def.kb);
        }
        break;
      }
      case 'spread':
        for (const off of [-0.22, 0, 0.22]) this.spawnProj(p, def.id, sx, sy, a + off, def.speed, def.range, def.dmg * dmgMul, def.kb, def.radius, false, 0);
        break;
      case 'grenade': {
        const dist = Math.min(def.range, Math.max(80, p.ad));
        const tx = p.x + cx * dist, ty = p.y + cy * dist;
        this.ev(['gr', p.idx, Math.round(sx), Math.round(sy), Math.round(tx), Math.round(ty)]);
        this.strikes.push({ x: tx, y: ty, r: def.radius, at: this.now + 700, dmg: def.dmg * dmgMul, kb: def.kb, owner: p.idx, stun: 0, kind: 'glitter' });
        break;
      }
      default:
        if (def.id === PIXEL) { this.spawnProj(p, PIXEL_PJ + Math.min(p.lvl, BLASTER.length - 1), sx, sy, a, def.speed, def.range, blasterTier(p.lvl).dmg, def.kb, def.radius, false, 0); break; }
        this.spawnProj(p, def.id, sx, sy, a, def.speed, def.range, def.dmg * dmgMul, def.kb, def.radius, def.kind === 'pierce', def.kind === 'explosive' ? def.radius : 0);
    }
    if (def.id === PIXEL) { if (--p.ammo <= 0) this.reload(p); }
    else if (def.ammo !== INF) {
      p.ammo--;
      if (p.ammo <= 0) this.setWeapon(p, 0);
    }
  }

  spawnProj(p: SimPlayer, kind: number, x: number, y: number, a: number, speed: number, range: number, dmg: number, kb: number, r: number, pierce: boolean, explode: number) {
    const pr: Proj = { id: this.id(), kind, x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, owner: p.idx, dist: 0, range, dmg, kb, r, hit: new Set(), pierce, explode };
    this.projs.push(pr);
    this.ev(['pj', pr.id, kind, Math.round(x), Math.round(y), aimToByte(a), p.idx, speed, range]);
  }

  stepProjectiles(dt: number) {
    const keep: Proj[] = [];
    for (const pr of this.projs) {
      if (pr.homing) this.steer(pr, dt);
      const steps = 2;
      let dead = false;
      for (let s = 0; s < steps && !dead; s++) {
        const ox = pr.x, oy = pr.y;
        pr.x += (pr.vx * dt) / steps;
        pr.y += (pr.vy * dt) / steps;
        pr.dist += (Math.hypot(pr.vx, pr.vy) * dt) / steps;
        if (hitsWall(this.map, pr.x, pr.y + this.lift, pr.r)) {
          if (!pr.bounces) { dead = true; break; }
          // Bounce: flip the axis that hit the wall.
          pr.bounces--;
          if (hitsWall(this.map, pr.x, oy + this.lift, pr.r)) pr.vx = -pr.vx;
          if (hitsWall(this.map, ox, pr.y + this.lift, pr.r)) pr.vy = -pr.vy;
          pr.x = ox; pr.y = oy; pr.hit.clear();
          this.ev(['rf', pr.id, Math.round(pr.x), Math.round(pr.y), aimToByte(Math.atan2(pr.vy, pr.vx))]);
          continue;
        }
        const ow = this.players[pr.owner];
        for (const q of this.players) {
          if (pr.hit.has(q.idx) || !(ow ? this.foe(ow, q) : q.alive && q.connected)) continue;
          const rr = this.hitR(q) + pr.r;
          if ((q.x - pr.x) ** 2 + (q.y - 22 - pr.y) ** 2 > (rr + 8) ** 2) continue;
          if (pr.explode) { dead = true; break; }
          const owner = this.players[pr.owner];
          const l = Math.hypot(pr.vx, pr.vy) || 1;
          this.damage(q, pr.dmg, owner, (pr.vx / l) * pr.kb, (pr.vy / l) * pr.kb);
          if (q.alive) this.onProjHit(pr, q, owner);
          pr.hit.add(q.idx);
          if (!pr.pierce) { dead = true; break; }
        }
        if (pr.dist >= pr.range) dead = true;
      }
      if (dead) {
        if (pr.explode) this.explode(pr.x, pr.y, pr.explode, pr.dmg, pr.kb, this.players[pr.owner], pr.kind === PJ.mic ? 'mic' : 'eraser', 0);
        else if (this.paint) this.paintAt(pr.x + Math.sign(pr.vx) * 8, pr.y + Math.sign(pr.vy) * 8, SPLAT_R, this.players[pr.owner]?.team ?? -1, this.players[pr.owner] ?? null);
        this.ev(['ph', pr.id, Math.round(pr.x), Math.round(pr.y)]);
      } else keep.push(pr);
    }
    this.projs = keep;
  }

  /** Homing projectiles (cats) turn toward the nearest rival in front of them. */
  private steer(pr: Proj, dt: number) {
    let best: SimPlayer | null = null, bd = 340 * 340;
    for (const q of this.players) {
      const ow = this.players[pr.owner];
      if (pr.hit.has(q.idx) || !ow || !this.foe(ow, q) || this.has(q, 'invis')) continue;
      const d = (q.x - pr.x) ** 2 + (q.y - 22 - pr.y) ** 2;
      if (d < bd) { bd = d; best = q; }
    }
    if (!best) return;
    const sp = Math.hypot(pr.vx, pr.vy);
    let da = Math.atan2(best.y - 22 - pr.y, best.x - pr.x) - Math.atan2(pr.vy, pr.vx);
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const a = Math.atan2(pr.vy, pr.vx) + Math.max(-4 * dt, Math.min(4 * dt, da));
    pr.vx = Math.cos(a) * sp; pr.vy = Math.sin(a) * sp;
  }

  /** Extra effect of a power projectile on the rival it hit. */
  private onProjHit(pr: Proj, q: SimPlayer, owner: SimPlayer | undefined) {
    switch (pr.kind) {
      case PJ.clipboard: this.status(q, 'root', 2500); break;
      case PJ.curl: this.status(q, 'slow', 3000); break;
      case PJ.pad: this.status(q, 'stun', 1500); break;
      case PJ.choco:
        if (owner?.alive) { owner.hp = Math.min(this.maxHp(owner), owner.hp + 15); this.give(owner, 'speed', 3000); }
        break;
    }
  }

  explode(x: number, y: number, r: number, dmg: number, kb: number, owner: SimPlayer | undefined, kind: string, stun: number) {
    this.ev(['ex', Math.round(x), Math.round(y), r, kind], true);
    if (this.paint && owner) this.paintAt(x, y, r * 1.1, owner.team, owner);
    const slow = kind === 'mic';
    for (const q of this.players) {
      if (owner ? !this.foe(owner, q) : !q.alive || !q.connected) continue;
      const dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy);
      if (d > r + this.hitR(q)) continue;
      const f = 1 - Math.min(1, d / (r + PLAYER_R)) * 0.5;
      this.damage(q, dmg * f, owner, (dx / (d || 1)) * kb, (dy / (d || 1)) * kb);
      if (stun && q.alive) this.status(q, 'stun', stun);
      if (slow && q.alive) this.status(q, 'slow', 2000);
    }
  }

  stepStrikes() {
    const keep: Strike[] = [];
    for (const s of this.strikes) {
      if (this.now >= s.at) this.explode(s.x, s.y, s.r, s.dmg, s.kb, this.players[s.owner], s.kind, s.stun);
      else keep.push(s);
    }
    this.strikes = keep;
  }

  /* -------------------------------------------------------------- damage */
  protectedNow(q: SimPlayer) {
    if (this.day?.k === 'entry') return true;
    if (this.has(q, 'invuln') || this.has(q, 'barrier')) return true;
    if (q.inQuiz && this.now - q.lastCombatAt > COMBAT_LOCK_MS) return true;
    return false;
  }

  damage(q: SimPlayer, amount: number, src: SimPlayer | undefined, kbx: number, kby: number) {
    if (!q.alive) return;
    if (this.protectedNow(q)) {
      this.ev(['bk', q.idx]);
      return;
    }
    if (src && !this.foe(src, q) && src !== q) return;
    const dmg = Math.max(1, Math.round(amount * (src?.bot ? this.bot.dmg : 1)));
    q.lastDmgAt = this.now;
    q.lastCombatAt = this.now;
    if (src) { src.lastCombatAt = this.now; q.lastHitBy = src.idx; q.lastHitAt = this.now; }
    let absorbed = 0;
    if (this.game === 'kb') {
      // Knockback: no health. Damage raises your % one to one, and the % (counting this hit)
      // multiplies the push: a nudge you can walk against at 0 %, a short hop near 50 %, and from
      // 100 % on a single bolt sends you flying (×3 at 100 %, ×4.7 at 150 %, ×6.8 at 200 %).
      q.pct = Math.min(999, q.pct + dmg);
      const l = Math.hypot(kbx, kby);
      let dx = l ? kbx / l : 0, dy = l ? kby / l : 0;
      if (!l && src) { const sl = Math.hypot(q.x - src.x, q.y - src.y) || 1; dx = (q.x - src.x) / sl; dy = (q.y - src.y) / sl; }
      const f = q.pct / 100, grow = 1 + f * 1.1 + f * f * 0.9;
      // heavier (the "Max Health" upgrade) = flies less far
      const mag = Math.min(2600, (170 + l * 0.6 + dmg * 4) * grow * (100 / this.maxHp(q)));
      const lift = 0.42 + 0.58 * Math.min(1, q.pct / 120); // the higher the %, the steeper the launch (45° from 120 %)
      kbx = dx * mag;
      kby = dy * mag * 0.55 - mag * lift;
    } else {
      absorbed = Math.min(q.sh, dmg);
      q.sh -= absorbed;
      q.hp -= dmg - absorbed;
    }
    if (kbx || kby) {
      if (q.body) { q.body.vx += kbx; q.body.vy = Math.min(q.body.vy, 0) + kby; q.body.ground = false; }
      else if (!this.side) { q.vx += kbx; q.vy += kby; }
      else {
        q.ghost ??= newBody(q.x, q.y);
        q.ghost.vx += kbx; q.ghost.vy = Math.min(q.ghost.vy, 0) + kby;
        q.ghostAt = this.now + GHOST_WAIT;
      }
      q.fv++;
      this.ev(['kb', q.idx, Math.round(kbx), Math.round(kby), q.fv], true);
    }
    this.ev(['dm', q.idx, dmg, src ? src.idx : -1, absorbed >= dmg ? 1 : 0]);
    if (q.hp <= 0) this.ko(q, src);
  }

  ko(q: SimPlayer, killer: SimPlayer | undefined) {
    q.hp = 0;
    q.alive = false;
    q.deaths++;
    q.respawnAt = this.now + respawnMs(this.game);
    q.pct = 0;
    q.jumps = 0;
    q.streak = 0;
    q.vx = q.vy = 0;
    q.borrowed = -1;
    q.bCharges = 0;
    q.costume = -1;
    q.fx = {};
    q.inQuiz = false;
    q.attackHeld = false;
    q.pendingShot = false;
    if (q.weapon !== q.main || q.main === PIXEL) { q.weapon = q.main; q.ammo = q.main === PIXEL ? blasterTier(q.lvl).mag : INF; q.weaponUntil = 0; q.reloadAt = 0; }
    const keep = upValue('ins', q.ups.ins) / 100;
    // Side-view modes: your number is what you painted or whom you launched, a KO does not take it.
    let lost = this.side ? 0 : Math.floor(q.dia * KO_LOSS * (1 - keep));
    if (lost) lost = this.loseDia(q, lost);
    q.ghost = null;
    if (killer && killer !== q) killer.kos++;
    this.ev(['ko', q.idx, killer ? killer.idx : -1, lost], true);
    if (lost > 0) this.burstGems(q.x, q.y, lost, q.idx, 900); // they spill as gems anyone can grab
    if (this.game === 'kb' && killer && killer !== q) {
      const pay = KB_LAUNCH * (q.idx === this.wanted ? WANTED_X : 1);
      killer.dia += pay;
      this.ev(['gc', 0, killer.idx, pay]);
    }
  }

  respawn(p: SimPlayer) {
    const b = p.team >= 0 ? this.base(p.team) : this.map.burrows[Math.floor(this.rand() * this.map.burrows.length)];
    p.alive = true;
    p.hp = this.maxHp(p);
    p.sh = MAX_SHIELD;
    p.fx = { invuln: this.now + SPAWN_INVULN_MS };
    p.burrowReadyAt = this.now + BURROW_COOLDOWN;
    this.teleport(p, b.x, b.y + 62, 'spawn', b.id);
  }

  teleport(p: SimPlayer, x: number, y: number, kind: string, extra = -1) {
    const fx = p.x, fy = p.y;
    [p.x, p.y] = resolve(this.map, x, y);
    p.px = p.x; p.py = p.y;
    if (p.body) { p.body.x = p.x; p.body.y = p.y; p.body.vx = p.body.vy = 0; if (kind === 'spawn' && this.game === 'kb') standOn(p.body, PED_MS / 1000); }
    p.vx = p.vy = 0;
    p.tx = p.x; p.ty = p.y; p.hasT = false;
    p.ghost = null;
    if (kind === 'spawn') p.pedUntil = this.now + PED_MS + 500;
    p.fv++;
    this.ev(['tp', p.idx, Math.round(p.x), Math.round(p.y), p.fv, kind, Math.round(fx), Math.round(fy), extra], true);
  }

  /* -------------------------------------------------------------- pickups */
  burstGems(x: number, y: number, total: number, lock: number, lockMs: number) {
    const parts: number[] = [];
    let left = total;
    for (const v of [50, 25, 10, 5, 1]) while (left >= v && parts.length < 14) { parts.push(v); left -= v; }
    if (left > 0 && parts.length) parts[parts.length - 1] += left;
    parts.forEach((v, i) => {
      const a = (i / parts.length) * Math.PI * 2 + this.rand() * 0.6;
      const dist = 50 + this.rand() * 80;
      const [gx, gy] = resolve(this.map, x + Math.cos(a) * dist, y + Math.sin(a) * dist, 10);
      const g: Gem = { id: this.id(), x: gx, y: gy, v, lock, lockUntil: this.now + lockMs };
      this.gems.set(g.id, g);
      this.ev(['gm', g.id, Math.round(gx), Math.round(gy), v, Math.round(x), Math.round(y)]);
    });
  }

  /* Energy: spent by walking and shooting, refilled only by correct answers. */
  spend(p: SimPlayer, amount: number) {
    if (p.en <= 0) return;
    p.en = Math.max(0, p.en - amount * energyMul(p.ups));
    if (p.en <= 0) {
      p.attackHeld = false;
      p.pendingShot = false;
      this.ev(['ne', p.idx], true);
      // Pin a phone's character where the host has it, so its prediction stops too.
      if (p.peer && !p.bot && !this.side) this.teleport(p, p.x, p.y, 'hold');
    }
  }

  /** Fixed mystery boxes spread over the map. Call again with a bigger number to add more. */
  setupBoxes(count: number) {
    const spots = [...this.boxes.values()];
    if (this.game === 'kb') count = Math.min(count, Math.round(this.map.plats.length * 2.5));
    if (this.map.tower) count = this.map.tower.floors * 3;
    if (this.map.tiles) count = Math.min(count, [10, 14, 18, 24][this.map.size] ?? 18);
    for (let tries = 0; this.boxes.size < count && tries < count * 40; tries++) {
      const [x, y] = this.side ? this.ledgeSpot() : freeSpot(this.map, this.rand, 110);
      const gap = tries < count * 25 ? 190 : 120;
      if (spots.some((o) => (o.x - x) ** 2 + (o.y - y) ** 2 < gap * gap)) continue;
      const b: Box = { id: this.id(), x, y, readyAt: 0 };
      this.boxes.set(b.id, b);
      spots.push(b);
      this.ev(['bx', b.id, Math.round(x), Math.round(y)]);
    }
  }

  /** A spot standing on a random platform (knockback boxes). */
  private ledgeSpot(): [number, number] {
    if (this.map.tiles) {
      // Color Clash: on top of a block with two free blocks above it, away from the outer walls
      const { cols, rows, grid } = this.map.tiles;
      for (let k = 0; k < 60; k++) {
        const c = 3 + Math.floor(this.rand() * (cols - 6)), r = 3 + Math.floor(this.rand() * (rows - 4));
        if (grid[r * cols + c] && !grid[(r - 1) * cols + c] && !grid[(r - 2) * cols + c]) return [(c + 0.5) * TILE, r * TILE];
      }
    }
    const t = this.map.tower;
    if (t) {
      // tower: spread over the storeys, on ledges that stay put
      const s = this.boxes.size % t.floors, top = t.ground - s * STOREY_H - 40;
      const all = this.map.plats.filter((q) => !q.mv && !q.bounce && !q.floor && q.y < top && q.y > top - STOREY_H + 60);
      if (all.length) { const q = all[Math.floor(this.rand() * all.length)]; return [q.x + q.w * (0.3 + this.rand() * 0.4), q.y]; }
    }
    const still = this.map.plats.filter((q) => !q.mv);
    const pl = still[Math.floor(this.rand() * still.length)];
    return [pl.x + 50 + this.rand() * Math.max(1, pl.w - 100), pl.y];
  }

  openBox(p: SimPlayer, b: Box) {
    b.readyAt = this.now + BOX_COOLDOWN_MS;
    p.boxes++;
    p.keys--;
    if (this.paint) {
      // Color Clash: every box is a paint bomb, and half of them also hold an item.
      // …and a spring: one more jump in the air (stacks)
      const n = this.paintAt(b.x, b.y, TILE * 3.2, p.team, p);
      if (p.jumps < MAX_EXTRA_JUMPS) p.jumps++;
      this.ev(['ex', Math.round(b.x), Math.round(b.y), 150, 'paint'], true);
      this.boxItem(p, b, -1, n);
      return;
    }
    if (this.map.tower) {
      // Tower: a spring (one more jump in the air), quick feet or double energy for a while
      const r = this.rand(), spring = r < 0.45 && p.jumps < CLIMB_MAX_JUMPS;
      if (spring) p.jumps++;
      else if (r < 0.75) this.give(p, 'speed', 12000);
      else this.give(p, 'genius', 30000);
      this.ev(['bo', b.id, p.idx, spring ? -1 : BOX_EFFECTS.findIndex((e) => e.id === (r < 0.75 ? 'speed' : 'happy')), 0, 0, -3], true);
      return;
    }
    if (this.game === 'kb') { this.boxItem(p, b, -2, 0); return; } // Knockback: boxes are tools, points come from launches
    // 1) Diamonds: every box adds, multiplies or cuts them, up to BOX_CAP.
    const oi = this.pick(DIA_OUTCOMES);
    const o = DIA_OUTCOMES[oi];
    let dia: number;
    const more = upValue('box', p.ups.box) * (this.onBreak(p) ? 2 : 1); // recess doubles; the "Box Diamonds" upgrade also raises the cap
    if (o.kind === 'add') dia = Math.round(o.v * more);
    else if (o.kind === 'mul') dia = Math.min(Math.round(BOX_CAP * more), Math.round(p.dia * (o.v - 1)));
    else dia = -Math.min(BOX_CAP, Math.floor(p.dia * (o.v / 100) * (1 - upValue('ins', p.ups.ins) / 100)));
    if (dia >= 0) dia = this.addLoot(p, dia); else dia = -this.loseDia(p, -dia);
    if (dia < 0) {
      // what you lose spills out as gems anyone can grab (you can pick them back after 1.5 s)
      this.burstGems(p.x, p.y, -dia, p.idx, 1500);
      this.ev(['ex', Math.round(p.x), Math.round(p.y), 60, 'trap'], true);
    }
    this.boxItem(p, b, oi, dia);
  }

  /** Half of the boxes also hold an item (all of them in Knockback); then tell everyone what came out. */
  private boxItem(p: SimPlayer, b: Box, oi: number, dia: number) {
    let ei = -1, param = 0;
    if (this.game === 'kb' || this.rand() < 0.5) {
      // Knockback has one weapon only; and there are no loose diamonds to attract in the side-view modes
      do ei = this.pick(BOX_EFFECTS); while ((this.game === 'kb' && BOX_EFFECTS[ei].id === 'gadget') || (this.side && BOX_EFFECTS[ei].id === 'magnet'));
      switch (BOX_EFFECTS[ei].id) {
        case 'gadget': {
          const options = [1, 2, 3, 4, 5, 6].filter((w) => w !== p.weapon);
          param = options[Math.floor(this.rand() * options.length)];
          this.setWeapon(p, param);
          break;
        }
        case 'power': {
          const mine = this.lookChar(p);
          do param = Math.floor(this.rand() * CHAR_IDS.length); while (param === mine);
          p.borrowed = param;
          p.bCharges = 3;
          break;
        }
        case 'costume': {
          do param = Math.floor(this.rand() * CHAR_IDS.length); while (param === p.char);
          p.costume = param;
          p.costumeUntil = this.now + 40000;
          this.ev(['cs', p.idx, param]);
          break;
        }
        case 'healer': if (this.game === 'kb') p.pct = Math.max(0, p.pct - 60); else this.give(p, 'regen', 15000); break;
        case 'shield': if (this.game === 'kb') this.give(p, 'barrier', 6000); else p.sh = MAX_SHIELD + 50; break;
        case 'speed': this.give(p, 'speed', 12000); break;
        case 'magnet': this.give(p, 'magnet', 15000); break;
        case 'happy': this.give(p, 'genius', 30000); break;
      }
    }
    this.ev(['bo', b.id, p.idx, ei, param, dia, oi], true);
  }

  /** Weighted random index. */
  private pick(list: { w: number }[]) {
    let r = this.rand() * list.reduce((s, e) => s + e.w, 0);
    for (let i = 0; i < list.length; i++) { r -= list[i].w; if (r <= 0) return i; }
    return list.length - 1;
  }

  /* --------------------------------------------------------------- zones */
  stepZones() {
    const now = this.now;
    this.zones = this.zones.filter((z) => z.until > now);
    for (const z of this.zones) {
      for (const q of this.players) {
        const ow = this.players[z.owner];
        if (ow ? !this.foe(ow, q) : !q.alive || !q.connected) continue;
        if ((q.x - z.x) ** 2 + (q.y - z.y) ** 2 > z.r * z.r) continue;
        this.give(q, 'slow', 300);
        if (this.tick % 10 === 0) this.damage(q, 2.4, this.players[z.owner], 0, 0);
      }
    }
  }

  /* -------------------------------------------------------------- powers */
  enemiesIn(p: SimPlayer, x: number, y: number, r: number) {
    return this.players.filter((q) => this.foe(p, q) && (q.x - x) ** 2 + (q.y - y) ** 2 < (r + this.hitR(q)) ** 2);
  }
  inCone(p: SimPlayer, range: number, half: number) {
    return this.players.filter((q) => {
      if (!this.foe(p, q)) return false;
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
      if (d > range + PLAYER_R) return false;
      let da = Math.atan2(dy, dx) - p.aim;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      return Math.abs(da) < half || d < PLAYER_R * 2;
    });
  }
  status(q: SimPlayer, f: Fx, ms: number) {
    if (this.protectedNow(q)) { this.ev(['bk', q.idx]); return; }
    this.give(q, f, ms);
    this.ev(['st', q.idx, f]);
    // Movement locks: pin the player where the host has them, so the phone stops predicting.
    if ((f === 'root' || f === 'stun') && q.peer && !q.bot && !this.side) this.teleport(q, q.x, q.y, 'hold');
  }

  /** Character power (own: cooldown; borrowed: charges). */
  usePower(p: SimPlayer, borrowed: boolean) {
    if (!this.canAct(p)) return;
    let ci: number;
    if (borrowed) {
      if (p.borrowed < 0 || p.bCharges <= 0 || this.now < p.bonusReadyAt) return;
      ci = p.borrowed;
    } else {
      if (this.now < p.powerReadyAt) return;
      ci = this.lookChar(p);
    }
    const id = CHAR_IDS[ci];
    if (POWERS[id]?.aimed) p.aim = this.assist(p, 700, 560, 0.22);
    const ok = this.runPower(p, id);
    if (!ok) { if (!borrowed) p.powerReadyAt = this.now + 1500; return; }
    if (borrowed) {
      p.bCharges--;
      p.bonusReadyAt = this.now + 1200;
      if (p.bCharges <= 0) p.borrowed = -1;
    } else {
      const cd = POWERS[id]?.cd ?? 12;
      p.powerReadyAt = this.now + cd * 1000;
    }
    this.ev(['pw', p.idx, ci, borrowed ? 1 : 0, aimToByte(p.aim)], true);
  }

  private runPower(p: SimPlayer, id: string): boolean {
    const a = p.aim, cx = Math.cos(a), cy = Math.sin(a);
    const at = (dist: number) => resolve(this.map, p.x + cx * dist, p.y + cy * dist);
    const sx = p.x + cx * 30, sy = p.y - 18 + cy * 30;
    const throwIt = (kind: number, speed: number, range: number, dmg: number, kb: number, r: number, o: Partial<Proj> = {}, off = 0) => {
      this.spawnProj(p, kind, sx, sy, a + off, speed, range, dmg, kb, r, !!o.pierce, o.explode ?? 0);
      Object.assign(this.projs[this.projs.length - 1], o);
    };
    const cone = (range: number, half: number, kind: number) => { this.ev(['cone', p.idx, aimToByte(a), range, kind]); return this.inCone(p, range, half); };
    switch (id) {
      case 'camila':
        for (const q of this.enemiesIn(p, p.x, p.y, 175)) this.status(q, 'charm', 2500);
        this.ev(['wave', Math.round(p.x), Math.round(p.y), 175, 0]);
        return true;
      case 'sofia':
        for (const q of cone(250, 0.62, 0)) this.status(q, 'blind', 3000);
        return true;
      case 'gabriel':
        for (const off of [-0.18, 0, 0.18]) throwIt(PJ.card, 900, 520, 14, 120, 10, { pierce: true }, off);
        return true;
      case 'sander':
        for (const q of cone(240, 0.75, 2)) {
          const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
          this.damage(q, 10, p, (dx / d) * 420, (dy / d) * 420);
          if (q.alive) this.status(q, 'stun', 1000);
        }
        return true;
      case 'nataly':
      case 'julian':
        throwIt(PJ.laptop, 620, 480, 28, 520, 14);
        return true;
      case 'anyela':
        for (let i = -2; i <= 2; i++) throwIt(PJ.book, 620, 470, 14, 280, 12, {}, i * 0.2);
        return true;
      case 'freddy':
        this.give(p, 'speed', 3500);
        for (const q of this.enemiesIn(p, p.x, p.y, 160)) {
          const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
          this.damage(q, 4, p, (dx / d) * 420, (dy / d) * 420);
        }
        this.ev(['wave', Math.round(p.x), Math.round(p.y), 160, 2]);
        return true;
      case 'andres':
        for (const q of cone(125, 1.1, 3)) {
          const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
          this.damage(q, 26, p, (dx / d) * 320, (dy / d) * 320);
          if (q.alive) this.status(q, 'stun', 1000);
        }
        return true;
      case 'angie': {
        const [tx, ty] = at(Math.min(420, Math.max(90, p.ad)));
        this.strikes.push({ x: tx, y: ty, r: 92, at: this.now + 650, dmg: 35, kb: 220, owner: p.idx, stun: 900, kind: 'bulb' });
        this.ev(['tg', Math.round(tx), Math.round(ty), 92, 650, 0]);
        return true;
      }
      case 'lina':
        if (p.weapon === PIXEL) { p.ammo = blasterTier(p.lvl).mag; p.reloadAt = 0; }
        else if (WEAPONS[p.weapon].ammo !== INF) p.ammo = WEAPONS[p.weapon].ammo;
        p.nextFire = this.now;
        p.sh = Math.min(MAX_SHIELD + 50, p.sh + 40);
        this.give(p, 'rapid', 6000);
        return true;
      case 'valentina':
        throwIt(PJ.curl, 760, 560, 16, 90, 12, { pierce: true });
        return true;
      case 'esteban':
        for (const q of this.enemiesIn(p, p.x, p.y, 320)) {
          this.damage(q, 12, p, 0, 0);
          if (q.alive) { this.status(q, 'hacked', 3000); q.attackHeld = false; }
        }
        this.ev(['wave', Math.round(p.x), Math.round(p.y), 320, 3]);
        return true;
      case 'sebastian':
        for (const off of [-0.35, 0, 0.35]) throwIt(PJ.cat, 430, 700, 12, 160, 13, { homing: true }, off);
        return true;
      case 'javier':
        throwIt(PJ.pad, 700, 520, 18, 160, 12);
        return true;
      case 'anny':
        throwIt(PJ.choco, 720, 520, 22, 200, 12);
        return true;
      case 'estephania':
        throwIt(PJ.ball, 640, 1400, 18, 260, 13, { pierce: true, bounces: 4 });
        return true;
      case 'dager': this.give(p, 'barrier', 4000); p.sh = Math.max(p.sh, MAX_SHIELD); return true;
      case 'liliana':
        throwIt(PJ.mic, 600, 440, 24, 260, 13, { explode: 105 });
        return true;
      case 'norvey': {
        let ex = p.x, ey = p.y - 20;
        for (let s = 0; s < 52; s++) {
          const nx = ex + cx * 12, ny = ey + cy * 12;
          if (hitsWall(this.map, nx, ny + 20, 3)) break;
          ex = nx; ey = ny;
        }
        for (const q of this.players) {
          if (!this.foe(p, q)) continue;
          const t = Math.max(0, Math.min(1, ((q.x - p.x) * (ex - p.x) + (q.y - p.y) * (ey - p.y + 20)) / (((ex - p.x) ** 2 + (ey - p.y + 20) ** 2) || 1)));
          const d = Math.hypot(p.x + (ex - p.x) * t - q.x, p.y - 20 + (ey - p.y + 20) * t - (q.y - 20));
          if (d < this.hitR(q) + 14) this.damage(q, 30, p, cx * 160, cy * 160);
        }
        this.ev(['lz', Math.round(p.x), Math.round(p.y - 20), Math.round(ex), Math.round(ey)], true);
        return true;
      }
      case 'mafe': {
        const [ex, ey] = moveCircle(this.map, p.x, p.y, cx * 230, cy * 230);
        this.teleport(p, ex, ey, 'shadow');
        this.give(p, 'invis', 4000);
        return true;
      }
      case 'jhonathan':
        for (const q of cone(250, 0.7, 1)) this.status(q, 'confuse', 3000);
        return true;
      case 'jalbleidy':
        throwIt(PJ.clipboard, 720, 540, 8, 60, 14);
        return true;
      case 'juanpablo': {
        const [tx, ty] = at(Math.min(360, Math.max(80, p.ad)));
        const z: Zone = { id: this.id(), x: tx, y: ty, r: 108, until: this.now + 5000, owner: p.idx };
        this.zones.push(z);
        this.ev(['zn', z.id, 1, Math.round(tx), Math.round(ty), 108, 5000, p.idx]);
        return true;
      }
      case 'vanessa': {
        let best: SimPlayer | null = null, bd = 420;
        for (const q of this.players) {
          if (!this.foe(p, q) || this.has(q, 'invis')) continue;
          const d = Math.hypot(q.x - p.x, q.y - p.y);
          if (d < bd) { bd = d; best = q; }
        }
        if (!best) return false;
        const ax = p.x, ay = p.y;
        this.teleport(p, best.x, best.y, 'swap');
        if (!this.protectedNow(best)) {
          this.teleport(best, ax, ay, 'swap');
          this.status(best, 'confuse', 1600);
        }
        return true;
      }
    }
    return false;
  }

  /* ------------------------------------------------------- answers + shop */
  /** An answer. False = not taken: the player is still reading the correction of the last one. */
  answer(p: SimPlayer, correct: boolean): boolean {
    const now = this.now;
    if (now < p.ansLock) return false;
    const took = now - p.qAt + 250; // network slack in the player's favour
    if (correct) {
      const x2 = dayGain(this.day, p.x, p.y), bell = this.day?.k === 'bell';
      const gain = answerGain(p.ups, p.streak, this.has(p, 'genius'), this.per) * x2;
      p.en += gain;
      p.misses = 0;
      p.qAt = now + 700;
      p.keys = Math.min(KEYS_MAX, p.keys + KEYS_PER_ANSWER);
      if (this.settings.goal > 0) { if (!p.fin) p.dia += RACE_ANSWER * x2; }
      else if (this.game === 'kb') p.dia += KB_ANSWER * (bell ? 2 : 1);
      else if (this.game === 'arena' && bell) p.dia += BELL_DIA;
      p.streak++;
      if (this.paint && p.alive && (p.streak % BUCKET_STREAK === 0 || bell)) {
        // a run of right answers empties a bucket of paint around you
        const big = p.streak % BUCKET_STREAK === 0;
        const n = this.paintAt(p.x, p.y, TILE * (big ? 4.6 : 2.6), p.team, p);
        this.ev(['ex', Math.round(p.x), Math.round(p.y), big ? 220 : 125, 'paint'], true);
        if (big) this.ev(['bk2', p.idx, n]);
      }
      p.bestStreak = Math.max(p.bestStreak, p.streak);
      p.correct++;
      if (p.alive) p.hp = Math.min(this.maxHp(p), p.hp + HEAL_ON_CORRECT);
      this.ev(['an', p.idx, gain, p.streak]);
    } else {
      p.streak = 0;
      p.wrong++;
      const pause = wrongPause(took, ++p.misses);
      p.ansLock = now + pause - 700;
      p.qAt = now + pause;
      this.ev(['an', p.idx, 0, 0]);
    }
    return true;
  }

  /** Knockback: upgrade the pixel blaster to its next tier with energy (refills the magazine). */
  upgradeBlaster(p: SimPlayer): boolean {
    const next = BLASTER[p.lvl + 1];
    const cost = next ? scaled(next.cost, this.per) : 0;
    if (this.game !== 'kb' || !next || !p.alive || p.en < cost) return false;
    p.en -= cost;
    p.lvl++;
    this.setWeapon(p, PIXEL, true);
    this.ev(['wb', p.idx, p.lvl, cost]);
    return true;
  }

  buy(p: SimPlayer, k: UpKey): boolean {
    const u = UPGRADES.find((x) => x.id === k);
    if (!u) return false;
    const next = p.ups[k] + 1;
    if (next >= u.values.length) return false;
    const cost = upCost(k, next, this.per);
    if (p.en < cost) return false;
    p.en -= cost;
    const oldMax = this.maxHp(p);
    p.ups[k] = next;
    if (k === 'hp') p.hp += this.maxHp(p) - oldMax;
    this.ev(['by', p.idx, UPGRADES.indexOf(u), next, cost]);
    return true;
  }

  /** The class pop quiz is over: whoever got it right is paid like a normal answer, and if enough of
      the class did, everybody gets an answer's worth of energy and two keys. */
  examDone(right: number[], prize: boolean) {
    this.examDue = false;
    for (const p of this.players) {
      if (!p.connected) continue;
      const ok = right.includes(p.idx);
      if (ok) {
        p.correct++; p.streak++; p.bestStreak = Math.max(p.bestStreak, p.streak); p.misses = 0;
        if (this.settings.goal > 0) { if (!p.fin) p.dia += RACE_ANSWER; } else if (this.game === 'kb') p.dia += KB_ANSWER; else if (this.game === 'arena') p.dia += BELL_DIA;
      }
      const n = (ok ? 1 : 0) + (prize ? 1 : 0);
      p.en += this.per * n;
      p.keys = Math.min(KEYS_MAX, p.keys + KEYS_PER_ANSWER * n);
    }
  }

  setQuiz(p: SimPlayer, on: boolean) {
    if (p.inQuiz === on) return;
    p.inQuiz = on;
    if (on) p.qAt = Math.max(this.now, p.ansLock);
    if (on) { p.attackHeld = false; p.pendingShot = false; p.hasT = false; p.mx = p.my = 0; }
  }

  /* -------------------------------------------------------------- network */
  /** Compact snapshot: one array per player (see net.ts for the layout). */
  snapshot() {
    const p = this.players.map((q) => [
      q.idx, Math.round(q.x), Math.round(q.y), aimToByte(q.aim), Math.ceil(q.hp), Math.ceil(q.sh), q.dia, this.flags(q),
      this.lookChar(q), q.weapon, q.ammo, this.maxHp(q), q.borrowed, q.bCharges, Math.ceil(q.en), q.team, Math.round(q.pct), q.jumps, q.lvl, q.keys, q.fin,
    ]);
    return { t: Math.round(this.now), p, r: Math.round(this.remainingMs) };
  }

  full() {
    return {
      t: Math.round(this.now),
      boxes: [...this.boxes.values()].map((b) => [b.id, Math.round(b.x), Math.round(b.y), Math.max(0, Math.round(b.readyAt - this.now))]),
      gems: [...this.gems.values()].map((g) => [g.id, Math.round(g.x), Math.round(g.y), g.v]),
      zones: this.zones.map((z) => [z.id, 1, Math.round(z.x), Math.round(z.y), z.r, Math.round(z.until - this.now), z.owner]),
      ups: this.players.map((q) => upsToArr(q.ups)),
      streaks: this.players.map((q) => q.streak),
      cds: this.players.map((q) => Math.max(0, Math.round(q.powerReadyAt - this.now))),
      paint: this.paint ? rle(this.paint) : null,
      ts: this.teamCells,
      day: this.day && this.day.k !== 'exam' ? [this.day.k, Math.max(0, Math.round(this.day.at + this.day.ms - this.now)), this.day.x, this.day.y, this.day.r] : null,
      locks: this.locks.map((l) => (l.until > this.now ? [l.team, Math.round(l.until - this.now)] : 0)),
      wanted: this.wanted,
    };
  }
}

/** Color Clash speed: a bit faster on your colour, slower on a rival's (the phones use it too). */
export function paintSpeed(grid: Uint8Array, map: GameMap, team: number, x: number, y: number) {
  const cols = paintCols(map);
  if (map.tiles) y += TILE / 2; // side view: the block you stand on
  const v = grid[Math.floor(y / PAINT_CELL) * cols + Math.floor(x / PAINT_CELL)] ?? 0;
  return !v ? 1 : v === team + 1 ? 1.18 : 0.85;
}

/** Run-length encoding [value, count, value, count…] for the full paint grid. */
export function rle(a: Uint8Array): number[] {
  const out: number[] = [];
  for (let i = 0; i < a.length;) {
    let j = i;
    while (j < a.length && a[j] === a[i]) j++;
    out.push(a[i], j - i);
    i = j;
  }
  return out;
}
export function unrle(r: number[], into: Uint8Array) {
  let k = 0;
  for (let i = 0; i + 1 < r.length; i += 2) { into.fill(r[i], k, k + r[i + 1]); k += r[i + 1]; }
}
