/* Class Wars — a player's session (phone / laptop). Predicts its own movement, sends input only
   when it changes (≤ 12.5 msg/s), and draws everyone else ~110 ms in the past by interpolating
   the host's 10 Hz snapshots. */
import { Relay, type Envelope, type NetStatus } from '@/lib/relay';
import {
  ANSWER_ENERGY, HASTY_MS, wrongPause,
  BASE_SPEED, FLAG, PED_MS, INPUT_MS, INTERP_MS, aimToByte, byteToAim, lerp, lerpAngle, sideView, speedFromFlags, type Game,
} from './constants';
import { CHAR_IDS, PIXEL, PIXEL_PJ, POWERS, UPGRADES, WEAPONS, answerGain, freshUps, upsFromArr, type Ups } from './defs';
import { generateMap, moveCircle, type GameMap } from './map';
import { paintSpeed, type Ev } from './sim';
import { kbStep, newBody, standOn, type Body } from './kb';
import { savedPick, savePick, shuffle, type Pick } from './questions';
import { VisualWorld } from './vis';
import { dayGain } from './day';
import { decAnswer, type Result } from './host';

export interface RosterEntry { idx: number; peer: string; name: string; char: number; guest: boolean; bot: boolean; team: number }
/** One player as drawn this frame. */
export interface RP {
  idx: number; x: number; y: number; aim: number; hp: number; sh: number; dia: number; en: number; flags: number; look: number;
  weapon: number; ammo: number; maxHp: number; borrowed: number; charges: number; name: string; me: boolean; bot: boolean;
  /** Color Clash team (−1 none), Knockback damage % and pixel blaster tier. */
  team: number; pct: number; lvl: number;
  /** Keys for mystery boxes; order of arrival (race, tower), 0 = still going. */
  keys: number; fin: number;
}
/** A question on the phone. `again`: missed before; `order`: its options were reshuffled for this try. */
export interface ServedQ { id: number; q: string; o: string[]; a: number; again?: number; order?: number[] }
/** The correction on screen after a wrong answer: it stays until `until`, even if the screen is closed. */
export interface Review { q: ServedQ; choice: number; from: number; until: number; hasty: boolean }

/** The class pop quiz on this phone: the question, what you chose and, at the end, how it went. */
export interface Exam { q: string; o: string[]; a: number; from: number; until: number; choice: number; result: null | { right: number; total: number; prize: boolean } }

type SnapRow = number[];
interface Snap { t: number; p: Map<number, SnapRow>; r: number }

export interface RenderSource {
  map: GameMap;
  vis: VisualWorld;
  myIdx: number;
  players(): RP[];
  remainingMs(): number;
  paused(): boolean;
  /** Match clock in ms (what moving ledges follow). */
  clock(): number;
}

export class ClientSession implements RenderSource {
  relay: Relay;
  peer: string;
  code: string;
  name: string;
  char: number;
  uid: string | null;
  phase: 'connecting' | 'lobby' | 'playing' | 'ended' | 'kicked' | 'full' = 'connecting';
  net: NetStatus = 'connecting';
  lobby: { peer: string; name: string; char: number; guest: boolean }[] = [];
  maxPlayers = 0;
  map!: GameMap;
  vis!: VisualWorld;
  roster = new Map<number, RosterEntry>();
  myIdx = -1;
  salt = 0;
  durMs = 0;
  /** Energy everyone started with (the HUD bar's full mark). */
  startEnergy = 1500;
  /** Energy a correct answer gives in this match (before upgrades). */
  per: number = ANSWER_ENERGY;
  goal = 0;
  game: Game = 'arena';
  teams = 0;
  /** This student's question level + unit (sent to the host; the teacher may change it). */
  unit: Pick | null = savedPick();
  /** The teacher lets each student choose their level + unit. */
  perStudent = false;
  teamCellsEnd: number[] = [];
  /** Winning team at the end (−1 = draw or no teams). */
  winnerTeam = -1;
  isPaused = false;
  /** Pop quiz for the whole class (the match stops meanwhile). */
  exam: Exam | null = null;
  /** Host time when we received 'start' (0 = we were there from the beginning). */
  joinedAtMs = 0;
  results: Result[] = [];
  winner = -1;
  version = 0;
  private listeners = new Set<() => void>();
  private snaps: Snap[] = [];
  /** performance.now() of the last snapshot (host-lost detection). */
  lastSnapLocal = 0;
  private offset = 0; // host time − local time
  private offsetReady = false;
  private off: () => void;
  private offStatus: () => void;

  /* own prediction */
  me = { x: 0, y: 0, vx: 0, vy: 0, fv: 0, alive: true };
  /** Knockback: our own physics body. */
  body: Body = newBody(0, 0);
  input = { mx: 0, my: 0, aim: 0, ad: 200, held: false, atkC: 0, powC: 0, bonC: 0, jumpC: 0, target: null as null | { x: number; y: number } };
  private jumpSeen = 0;
  private lastSent = { x: -1, y: -1, a: -1, ad: -1, b: -1, c: -1, w: -1, u: -1, fv: -1 };
  private lastSendAt = 0;
  quizOpen = false;
  /* questions */
  queue: ServedQ[] = [];
  private askedMore = false;
  review: Review | null = null;
  /** When the question on screen came up, and wrong answers in a row. */
  private shownAt = 0;
  private shownQ: ServedQ | null = null;
  private misses = 0;
  private lastHere = 0;
  streak = 0;
  ups: Ups = freshUps();
  /** Local cooldown bookkeeping for the power slot. */
  powerReadyAt = 0;
  bonusReadyAt = 0;
  lastFireAt = 0;
  /** Counts for the HUD's diamond bump. */
  stats = { correct: 0, wrong: 0 };

  constructor(code: string, peer: string, name: string, char: number, uid: string | null) {
    this.code = code;
    this.peer = peer;
    this.name = name;
    this.char = char;
    this.uid = uid;
    this.relay = new Relay(code, peer, 'player');
    this.off = this.relay.on((e) => this.onMessage(e));
    this.offStatus = this.relay.onStatus((s) => {
      const was = this.net;
      this.net = s;
      if (s === 'open' && was !== 'open') this.hello();
      this.bump();
    });
    if (this.relay.status === 'open') this.hello();
  }

  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private bump() { this.version++; this.listeners.forEach((f) => f()); }
  close() { this.off(); this.offStatus(); this.relay.close(); }

  hello() { this.relay.send({ k: 'hello', name: this.name, char: this.char, uid: this.uid, pick: this.unit }, 'host'); }
  setUnit(p: Pick) { this.unit = p; savePick(p); this.relay.send({ k: 'unit', ...p }, 'host'); this.bump(); }
  jumpPress() { this.input.jumpC++; }
  pick(char: number) { this.char = char; this.relay.send({ k: 'pick', char }, 'host'); this.bump(); }

  private onMessage(env: Envelope) {
    const d = env.d;
    if (env.f === '_sys') {
      if (d?.type === 'peer-join' && d.role === 'host') this.hello();
      return;
    }
    if (!d || typeof d !== 'object') return;
    switch (d.k) {
      case 'lobby':
        if (this.phase === 'connecting' || this.phase === 'lobby' || this.phase === 'ended' || this.phase === 'full') { this.phase = 'lobby'; this.myIdx = -1; }
        this.lobby = (d.players as [string, string, number, number][]).map(([peer, name, char, guest]) => ({ peer, name, char, guest: !!guest }));
        this.maxPlayers = d.max;
        this.perStudent = !!d.ps;
        this.bump();
        break;
      case 'kick': this.phase = 'kicked'; this.bump(); break;
      case 'unit': this.unit = { lv: d.lv, un: d.un }; savePick(this.unit); this.bump(); break;
      case 'full': if (this.phase === 'connecting') { this.phase = 'full'; this.bump(); } break;
      case 'start': this.onStart(d); break;
      case 'roster': this.setRoster(d.r); this.bump(); break;
      case 'qs':
        for (const [id, q, o, e] of d.items as [number, string, string[], number][]) if (!this.queue.some((x) => x.id === id)) this.queue.push({ id, q, o, a: decAnswer(e, id, this.salt) });
        this.askedMore = false;
        this.bump();
        break;
      case 's': this.onSnap(d); break;
      case 'pause': this.isPaused = !!d.on; this.bump(); break;
      case 'exam': this.setExam(d); this.bump(); break;
      case 'xr': if (this.exam) { this.exam.result = { right: d.right, total: d.total, prize: !!d.prize }; this.bump(); } break;
      case 'xe': this.exam = null; this.lastSnapLocal = performance.now(); this.bump(); break;
      case 'end':
        this.results = d.res;
        this.winner = d.winner;
        this.teamCellsEnd = d.teams ?? [];
        this.winnerTeam = d.wt ?? -1;
        this.quizOpen = false;
        this.review = null;
        this.exam = null;
        this.phase = 'ended';
        this.bump();
        break;
    }
  }

  private setExam(d: { q: string; o: string[]; e: number; left: number }) {
    const now = performance.now();
    this.exam = { q: d.q, o: d.o, a: decAnswer(d.e, 0, this.salt), from: now, until: now + d.left, choice: -1, result: null };
    this.input.held = false;
  }
  /** Answer the class pop quiz (once). */
  examAnswer(choice: number) {
    if (!this.exam || this.exam.choice >= 0 || this.exam.result) return;
    this.exam.choice = choice;
    this.relay.send({ k: 'xa', c: choice }, 'host');
    this.bump();
  }

  private setRoster(r: (string | number)[][]) {
    for (const [idx, peer, name, char, guest, bot, team] of r as [number, string, string, number, number, number, number?][]) this.roster.set(idx, { idx, peer, name, char, guest: !!guest, bot: !!bot, team: team ?? -1 });
  }

  private onStart(d: { seed: number; exam?: { q: string; o: string[]; e: number; left: number } | null; game?: Game; teams?: number; portals?: number; size?: number; en0?: number; per?: number; salt: number; dur: number; goal: number; roster: (string | number)[][]; you: number; full: { t: number; boxes: number[][]; gems: number[][]; zones: number[][]; ups: number[][]; streaks: number[]; cds: number[]; paint?: number[] | null; ts?: number[] }; paused: boolean }) {
    const game = d.game ?? 'arena';
    if (!this.map || this.map.seed !== d.seed || this.map.kind !== game || this.map.size !== (d.size ?? 2) || (game !== 'kb' && this.map.burrows.length !== (d.portals ?? 7))) {
      this.map = generateMap(d.seed, d.portals ?? 7, game, d.size ?? 2);
      this.vis = new VisualWorld(this.map);
    }
    this.game = game;
    this.teams = d.teams ?? 0;
    this.salt = d.salt;
    if (d.en0) this.startEnergy = d.en0;
    if (d.per) this.per = d.per;
    this.joinedAtMs = d.full.t;
    this.durMs = d.dur;
    this.goal = d.goal;
    this.isPaused = d.paused;
    this.setRoster(d.roster);
    this.myIdx = d.you;
    this.vis.myIdx = d.you;
    this.vis.nameOf = (i) => this.roster.get(i)?.name ?? '?';
    this.vis.loadFull(d.full);
    const u = d.full.ups[d.you];
    if (u) this.ups = upsFromArr(u);
    this.streak = d.full.streaks[d.you] ?? 0;
    this.powerReadyAt = performance.now() + (d.full.cds[d.you] ?? 0);
    this.exam = null;
    if (d.exam) this.setExam(d.exam);
    this.snaps = [];
    this.offsetReady = false;
    this.me.fv = -1; // adopt the host position from the first snapshot
    this.lastSnapLocal = performance.now();
    this.phase = 'playing';
    // back after a cut while answering: the host dropped our study bubble, ask for it again
    if (this.quizOpen) this.relay.send({ k: 'qz', on: 1 }, 'host');
    this.bump();
  }

  private onSnap(d: { t: number; p: SnapRow[]; r: number; e: Ev[] }) {
    if (this.phase !== 'playing' || !this.map) return;
    const local = performance.now();
    this.lastSnapLocal = local;
    const off = d.t - local;
    if (!this.offsetReady) { this.offset = off; this.offsetReady = true; }
    else this.offset = off > this.offset ? lerp(this.offset, off, 0.05) : lerp(this.offset, off, 0.25);
    const p = new Map<number, SnapRow>();
    for (const row of d.p) p.set(row[0], row);
    this.snaps.push({ t: d.t, p, r: d.r });
    if (this.snaps.length > 30) this.snaps.shift();
    const mine = p.get(this.myIdx);
    if (mine) {
      if (this.me.fv === -1) { this.me.x = mine[1]; this.me.y = mine[2]; this.me.fv = 0; this.body = newBody(mine[1], mine[2]); if (this.game === 'kb') { standOn(this.body, PED_MS / 1000); Object.assign(this.vis.st(this.myIdx), { spawnAt: local, spawnX: mine[1], spawnY: mine[2] }); } }
      this.me.alive = !!(mine[7] & FLAG.alive);
    }
    this.handleOwnEvents(d.e);
    this.vis.apply(d.e);
    if (d.e.length) this.bump();
  }

  private handleOwnEvents(events: Ev[]) {
    for (const e of events) {
      const k = e[0];
      if (e[1] !== this.myIdx) continue;
      if (k === 'kb') {
        if (sideView(this.game)) { this.body.vx += e[2] as number; this.body.vy = Math.min(this.body.vy, 0) + (e[3] as number); this.body.ground = false; }
        else { this.me.vx += e[2] as number; this.me.vy += e[3] as number; }
        this.me.fv = e[4] as number;
      } else if (k === 'tp') {
        this.me.x = e[2] as number;
        this.me.y = e[3] as number;
        this.me.vx = this.me.vy = 0;
        Object.assign(this.body, { x: this.me.x, y: this.me.y, vx: 0, vy: 0 });
        if (e[5] === 'spawn' && this.game === 'kb') standOn(this.body, PED_MS / 1000);
        this.me.fv = e[4] as number;
        this.input.target = null;
      } else if (k === 'an') {
        const gain = e[2] as number;
        this.streak = e[3] as number;
        if (gain > 0) this.stats.correct++; else this.stats.wrong++;
      } else if (k === 'by') {
        const u = UPGRADES[e[2] as number];
        if (u) this.ups = { ...this.ups, [u.id]: e[3] as number };
      } else if (k === 'pw') {
        const ci = e[2] as number;
        if (e[3]) this.bonusReadyAt = performance.now() + 1200;
        else this.powerReadyAt = performance.now() + (powerCd(ci) * 1000);
      } else if (k === 'ko') {
        this.streak = 0;
        this.input.target = null;
      }
    }
  }

  /* ---------------------------------------------------------- per frame */
  hostNow() { return performance.now() + this.offset; }
  private frozen = 0;
  clock() {
    // stops while the match is stopped (pause, pop quiz)
    if (!this.paused()) this.frozen = this.hostNow();
    return this.frozen;
  }
  remainingMs() {
    const last = this.snaps[this.snaps.length - 1];
    if (!last) return this.durMs;
    return Math.max(0, last.r - (this.paused() ? 0 : this.hostNow() - last.t));
  }
  paused() { return this.isPaused || !!this.exam; }

  myRow(): SnapRow | undefined { return this.snaps[this.snaps.length - 1]?.p.get(this.myIdx); }

  /** Move our own character (prediction) and send input when it changed. */
  update(dt: number) {
    if (this.phase !== 'playing' || !this.map) return;
    const row = this.myRow();
    const flags = row ? row[7] : FLAG.alive;
    if (flags & FLAG.away && performance.now() - this.lastHere > 1500) {
      // the host thinks we left (an old connection closed late): tell it we are still here
      this.lastHere = performance.now();
      this.relay.send({ k: 'here', on: this.quizOpen ? 1 : 0 }, 'host');
    }
    const alive = !!(flags & FLAG.alive);
    if (alive && !this.paused() && this.me.fv !== -1 && sideView(this.game)) {
      // Side view: walk left/right, jump (double jump in the air), down drops through ledges (not in
      // knockback: there you only get off a platform by walking off its edge).
      let mx = this.quizOpen ? 0 : this.input.mx;
      if (flags & FLAG.confuse) mx = -mx;
      const jump = this.input.jumpC !== this.jumpSeen && !this.quizOpen;
      this.jumpSeen = this.input.jumpC;
      this.body.airMax = 1 + (row?.[17] ?? 0);
      const team = row?.[15] ?? -1;
      const mul = speedFromFlags(flags) * (this.vis.paint && team >= 0 ? paintSpeed(this.vis.paint, this.map, team, this.me.x, this.me.y) : 1);
      kbStep(this.map, this.body, Math.abs(mx) > 0.2 ? Math.sign(mx) * Math.min(1, Math.abs(mx) * 1.4) : 0, jump, this.input.my > 0.6 && !this.quizOpen && this.game !== 'kb', mul, dt, this.clock());
      if (this.body.boing === this.body.t) this.vis.fx.push({ t: 'boing', x: this.body.x, y: this.body.y });
      this.me.x = this.body.x; this.me.y = this.body.y;
    } else if (alive && !this.paused() && this.me.fv !== -1) {
      let mx = this.input.mx, my = this.input.my;
      if (this.input.target) {
        const dx = this.input.target.x - this.me.x, dy = this.input.target.y - this.me.y, d = Math.hypot(dx, dy);
        if (d < 10 || Math.abs(mx) + Math.abs(my) > 0) this.input.target = null;
        else { mx = dx / d; my = dy / d; }
      }
      if (this.quizOpen) { mx = 0; my = 0; }
      if (flags & FLAG.confuse) { mx = -mx; my = -my; }
      const l = Math.hypot(mx, my);
      const team = row?.[15] ?? -1;
      const sp = BASE_SPEED * speedFromFlags(flags) * (this.vis.paint && team >= 0 ? paintSpeed(this.vis.paint, this.map, team, this.me.x, this.me.y) : 1);
      let dx = 0, dy = 0;
      if (l > 0.05 && sp > 0) { dx = (mx / Math.max(1, l)) * sp * dt; dy = (my / Math.max(1, l)) * sp * dt; }
      if (Math.abs(this.me.vx) + Math.abs(this.me.vy) > 1) {
        dx += this.me.vx * dt;
        dy += this.me.vy * dt;
        const k = Math.exp(-dt * 7);
        this.me.vx *= k;
        this.me.vy *= k;
      } else { this.me.vx = this.me.vy = 0; }
      if (dx || dy) {
        [this.me.x, this.me.y] = moveCircle(this.map, this.me.x, this.me.y, dx, dy);
      }
    }
    this.vis.update(dt);
    this.maybeSend();
    if (this.queue.length < 4 && !this.askedMore) {
      this.askedMore = true;
      this.relay.send({ k: 'more' }, 'host');
    }
  }

  private maybeSend() {
    const now = performance.now();
    if (now - this.lastSendAt < INPUT_MS) return;
    const i = this.input;
    const m = {
      x: Math.round(this.me.x), y: Math.round(this.me.y), a: aimToByte(i.aim), ad: Math.round(i.ad / 4) * 4,
      b: i.held && !this.quizOpen ? 1 : 0, c: i.atkC, w: i.powC, u: i.bonC, fv: this.me.fv,
      ...(this.map.tower ? { j: this.body.jumps } : {}),
    };
    const s = this.lastSent;
    if (m.x === s.x && m.y === s.y && m.a === s.a && m.ad === s.ad && m.b === s.b && m.c === s.c && m.w === s.w && m.u === s.u && m.fv === s.fv) return;
    if (m.x === s.x && m.y === s.y && m.b === s.b && m.c === s.c && m.w === s.w && m.u === s.u && m.fv === s.fv && Math.abs(m.a - s.a) < 3 && Math.abs(m.ad - s.ad) < 40) return;
    this.lastSent = m;
    this.lastSendAt = now;
    this.relay.send({ k: 'in', ...m }, 'host', true);
  }

  /** Attack press (counter) — also shows a cosmetic projectile right away. */
  attackPress() {
    this.input.atkC++;
    const row = this.myRow();
    if (!row || this.quizOpen || row[7] & (FLAG.tired | FLAG.reload)) return;
    const w = WEAPONS[row[9]] ?? WEAPONS[0];
    const now = performance.now();
    if (now - this.lastFireAt < w.cd * 0.9) return;
    this.lastFireAt = now;
    this.cosmeticShot(row);
  }
  /** Called each frame while the attack is held, for auto-fire visuals. */
  holdFire() {
    const row = this.myRow();
    if (!row || !this.input.held || this.quizOpen) return;
    const flags = row[7];
    if (!(flags & FLAG.alive) || flags & (FLAG.stun | FLAG.hacked | FLAG.charm | FLAG.tired | FLAG.reload)) return;
    const w = WEAPONS[row[9]] ?? WEAPONS[0];
    const cd = w.cd * (flags & FLAG.rapid ? 0.6 : 1);
    const now = performance.now();
    if (now - this.lastFireAt < cd) return;
    this.lastFireAt = now;
    this.cosmeticShot(row);
  }
  private cosmeticShot(row: SnapRow) {
    const w = WEAPONS[row[9]] ?? WEAPONS[0];
    const a = this.input.aim;
    if (w.kind === 'melee') { const s = this.vis.st(this.myIdx); s.swingAt = performance.now(); s.swingAim = a; }
    else this.vis.localShot(w.id === PIXEL ? PIXEL_PJ + (row[18] ?? 0) : w.id, this.me.x + Math.cos(a) * 32, this.me.y - 18 + Math.sin(a) * 32, a, this.myIdx);
    this.vis.fx.push({ t: 'shoot', idx: this.myIdx, kind: w.id });
  }
  powerPress() { this.input.powC++; this.maybeSendSoon(); }
  bonusPress() { this.input.bonC++; this.maybeSendSoon(); }
  private maybeSendSoon() { setTimeout(() => this.maybeSend(), INPUT_MS); }

  setQuiz(on: boolean) {
    if (this.quizOpen === on) return;
    this.quizOpen = on;
    if (on) { this.input.held = false; this.input.target = null; }
    this.relay.send({ k: 'qz', on: on ? 1 : 0 }, 'host');
    this.bump();
  }

  /** The quiz screen calls this when a question appears (to tell reading from guessing). */
  showing(q: ServedQ) { if (this.shownQ !== q) { this.shownQ = q; this.shownAt = performance.now(); } }

  /** What the moment going on multiplies a right answer by (recess, final bell). */
  times() { return this.vis.day && this.vis.day.from <= performance.now() ? dayGain({ ...this.vis.day, at: 0, ms: 0 }, this.me.x, this.me.y) : 1; }

  answer(q: ServedQ, choice: number): { ok: boolean; gain: number } {
    const now = performance.now();
    if (this.review && now < this.review.until) return { ok: false, gain: 0 };
    const ok = choice === q.a;
    const row = this.myRow();
    const gain = ok ? answerGain(this.ups, this.streak, !!(row && row[7] & FLAG.genius), this.per) * this.times() : 0;
    this.relay.send({ k: 'ans', q: q.id, c: q.order ? q.order[choice] : choice }, 'host');
    this.queue = this.queue.filter((x) => x !== q);
    if (ok) { this.streak++; this.misses = 0; this.review = null; }
    else {
      this.streak = 0;
      const pause = wrongPause(now - this.shownAt, ++this.misses);
      this.review = { q, choice, from: now, until: now + pause, hasty: pause === HASTY_MS };
      // it comes back a few questions later, with its options in another order
      if ((q.again ?? 0) < 2) this.queue.splice(Math.min(3, this.queue.length), 0, reshuffled(q));
    }
    this.bump();
    return { ok, gain };
  }

  buy(k: string) { this.relay.send({ k: 'buy', u: k }, 'host'); }
  /** Knockback: upgrade the pixel blaster to its next tier. */
  upgradeBlaster() { this.relay.send({ k: 'wb' }, 'host'); }

  /* ------------------------------------------------------------ render */
  players(): RP[] {
    const out: RP[] = [];
    const n = this.snaps.length;
    if (!n) return out;
    const rt = this.hostNow() - INTERP_MS;
    let a = this.snaps[0], b = this.snaps[0];
    for (let i = n - 1; i >= 0; i--) {
      if (this.snaps[i].t <= rt) { a = this.snaps[i]; b = this.snaps[Math.min(n - 1, i + 1)]; break; }
    }
    if (rt > this.snaps[n - 1].t) { a = b = this.snaps[n - 1]; }
    const span = b.t - a.t;
    const t = span > 0 ? Math.max(0, Math.min(1, (rt - a.t) / span)) : 1;
    const latest = this.snaps[n - 1];
    for (const [idx, rb] of b.p) {
      const ra = a.p.get(idx) ?? rb;
      const r = this.roster.get(idx);
      const me = idx === this.myIdx;
      const live = me ? latest.p.get(idx) ?? rb : rb;
      const tp = (ra[7] & FLAG.alive) !== (rb[7] & FLAG.alive) || Math.hypot(rb[1] - ra[1], rb[2] - ra[2]) > 260;
      out.push({
        idx,
        x: me ? this.me.x : tp ? rb[1] : lerp(ra[1], rb[1], t),
        y: me ? this.me.y : tp ? rb[2] : lerp(ra[2], rb[2], t),
        aim: me ? this.input.aim : lerpAngle(byteToAim(ra[3]), byteToAim(rb[3]), t),
        hp: live[4], sh: live[5], dia: live[6], en: live[14] ?? 0, flags: live[7], look: live[8], weapon: live[9], ammo: live[10], maxHp: live[11], borrowed: live[12], charges: live[13],
        name: r?.name ?? '?', me, bot: !!r?.bot, team: live[15] ?? -1, pct: live[16] ?? 0, lvl: live[18] ?? 0, keys: live[19] ?? 0, fin: live[20] ?? 0,
      });
    }
    return out;
  }

  leaderboard() {
    const last = this.snaps[this.snaps.length - 1];
    if (!last) return [];
    return [...last.p.values()]
      .filter((r) => !(r[7] & FLAG.away) || r[6] > 0)
      .map((r) => ({ idx: r[0], name: this.roster.get(r[0])?.name ?? '?', char: r[8], dia: r[6], alive: !!(r[7] & FLAG.alive), bot: !!this.roster.get(r[0])?.bot, kos: 0, team: r[15] ?? -1, fin: r[20] ?? 0 }))
      .sort((x, y) => (x.fin || 1e9) - (y.fin || 1e9) || y.dia - x.dia);
  }
}

/** The same question for another try: options in a new order (`order` maps back to the host's). */
function reshuffled(q: ServedQ): ServedQ {
  const order = shuffle(q.o.map((_, i) => i));
  return { id: q.id, q: q.q, o: order.map((i) => q.o[i]), a: order.indexOf(q.a), again: (q.again ?? 0) + 1, order: order.map((i) => (q.order ? q.order[i] : i)) };
}

function powerCd(ci: number) { return POWERS[CHAR_IDS[ci]]?.cd ?? 12; }
