/* Class Wars — the host session (teacher's projector browser, or the demo tab). Owns the
   simulation, the lobby and the questions; talks to players only through the relay:
   one broadcast snapshot every 100 ms (+ urgent events), question batches on demand. */
import { Relay, type Envelope } from '@/lib/relay';
import { awardGamePoints, type Award } from '@/features/cards/api';
import { ANSWER_ENERGY, SNAP_EVERY, TICK_MS, byteToAim, BASE_SPEED, boxCount, lerp, mapSize, portalCount, sideView, type Game } from './constants';
import type { RenderSource, RP } from './client';
import { CHAR_IDS, UPGRADES } from './defs';
import { Sim, type Ev, type SimPlayer, type SimSettings } from './sim';
import { botThink, BOT_NAMES } from './bots';
import { VisualWorld } from './vis';
import { curriculumQuestions, pickKey, seeded, shuffle, shuffleOptions, validPick, type Pick, type Q } from './questions';
import { resolve } from './map';
import { climbFloors } from './climb';
import { EXAM_GOAL, EXAM_MS } from './day';
import { choose, hardness, loadPast, makeReport, mood, note, remember, savePast, type Past, type QStat, type Recent, type Report } from './learn';
import { saveReport } from './reports';
import { clearMatch, writeMatch, writeQuestions } from './save';

export interface HostConfig {
  code: string;
  matchId: string;
  durationMin: number;
  /** Energy every player starts with. */
  startEnergy: number;
  /** Energy every correct answer gives (before upgrades). */
  answerEnergy?: number;
  goal: number;
  maxPlayers: number;
  questions: Q[];
  source: string;
  bots: number;
  demo: boolean;
  hostName: string;
  game?: Game;
  teams?: number;
  botLevel?: number;
  /** School-day moments (recess, pop quiz, class change, final bell). On unless the teacher turns it off. */
  day?: boolean;
  /** The teacher's account (their unfinished match is kept in this browser). */
  owner?: string;
  /** Course questions: each student answers only the level + unit they (or the teacher) chose. */
  perStudent?: boolean;
}

export interface LobbyPlayer { peer: string; name: string; char: number; guest: boolean; uid: string | null; pick: Pick | null }
export interface Result {
  idx: number; name: string; char: number; dia: number; correct: number; wrong: number; kos: number; deaths: number;
  boxes: number; streak: number; place: number; points: number; bot: boolean; guest: boolean; peer: string | null; team: number;
}

/** The pop quiz on the projector. */
export interface HostExam { q: Q; until: number; ms: number; answers: Map<number, boolean>; bots: Map<number, number>; result: null | { right: number; total: number; prize: boolean; resumeAt: number } }
interface Bag { order: number[]; pos: number; served: number[] }
/** What a reload of the teacher's page needs to go on with the match. */
export interface HostState {
  seed: number; salt: number; settings: SimSettings; portals: number; size: number; sim: ReturnType<Sim['dump']>;
  peers: [string, number][]; picks: [number, Pick][]; bags: [number, Bag][]; barred: string[]; stats: QStat[]; recent: [number, Recent][];
}
const SAVE_EVERY = 5000;

/** How long the pop quiz's result stays before the match goes on. */
const EXAM_SHOW_MS = 5000;

const BATCH = 8;
const salt = () => Math.floor(Math.random() * 1000);
export const encAnswer = (a: number, qid: number, s: number) => (a + ((qid * 5 + s) % 4)) % 4;
export const decAnswer = (e: number, qid: number, s: number) => (e - ((qid * 5 + s) % 4) + 8) % 4;

function ticker(ms: number, fn: () => void): () => void {
  // A worker keeps ticking when the projector tab is in the background (timers there get throttled).
  try {
    const src = `let t=setInterval(()=>postMessage(0),${ms});onmessage=()=>{clearInterval(t);close()}`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const w = new Worker(url);
    w.onmessage = fn;
    return () => { w.postMessage(0); w.terminate(); URL.revokeObjectURL(url); };
  } catch {
    const t = setInterval(fn, ms);
    return () => clearInterval(t);
  }
}

export class HostSession {
  cfg: HostConfig;
  relay: Relay;
  phase: 'lobby' | 'playing' | 'paused' | 'ended' = 'lobby';
  lobby = new Map<string, LobbyPlayer>();
  sim: Sim | null = null;
  vis: VisualWorld | null = null;
  seed = Math.floor(Math.random() * 1e9);
  salt = salt();
  results: Result[] = [];
  exam: HostExam | null = null;
  private examUsed = new Set<Q>();
  winner = -1;
  version = 0;
  private listeners = new Set<() => void>();
  private peerIdx = new Map<string, number>();
  private qBags = new Map<number, { qs: Q[]; order: number[]; pos: number; served: Set<number> }>();
  /** Question pools per level:unit (loaded on demand) and the pick of each player in the match. */
  private pools = new Map<string, Promise<Q[]>>();
  private picks = new Map<number, Pick>();
  /** Phones the teacher sent out during the match. */
  private barred = new Set<string>();
  /** Bags of a match that was picked up again, until their questions are loaded. */
  private oldBags = new Map<number, Bag>();
  /** How the class is doing with every question, and each student's last answers. */
  stats = new Map<string, QStat>();
  private recent = new Map<number, Recent>();
  private past: Past = {};
  report: Report | null = null;
  private savedAt = 0;
  private onHide = () => this.save();
  private stopTick: (() => void) | null = null;
  private acc = 0;
  private last = 0;
  private lastSnapAt = 0;
  private lobbyTimer: ReturnType<typeof setTimeout> | null = null;
  private off: () => void;
  saved: 'idle' | 'saving' | 'saved' | 'error' | 'skipped' = 'idle';
  /** Events of the last flush, for the projector's own visual world. */
  constructor(cfg: HostConfig) {
    this.cfg = cfg;
    this.relay = new Relay(cfg.code, 'host-' + cfg.matchId.slice(0, 8), 'host');
    this.off = this.relay.on((e) => this.onMessage(e));
  }

  /** Pick up a match saved by this browser. It comes back paused, and the phones join by themselves. */
  static resume(cfg: HostConfig, st: HostState): HostSession {
    const h = new HostSession(cfg);
    h.seed = st.seed; h.salt = st.salt;
    const sim = new Sim(st.seed, st.settings);
    sim.restore(st.sim);
    for (const p of sim.players) if (!p.bot) { p.connected = false; p.inQuiz = false; }
    h.sim = sim;
    h.peerIdx = new Map(st.peers);
    h.picks = new Map(st.picks);
    h.oldBags = new Map(st.bags);
    h.barred = new Set(st.barred);
    h.stats = new Map(st.stats.map((x) => [x.q, x]));
    h.recent = new Map(st.recent);
    h.begin();
    h.phase = 'paused';
    for (const peer of h.peerIdx.keys()) h.sendStart(peer);
    return h;
  }

  /** The match as it is now, for `resume`. */
  state(): HostState {
    const sim = this.sim!;
    const bags = new Map(this.oldBags);
    for (const [i, b] of this.qBags) bags.set(i, { order: b.order, pos: b.pos, served: [...b.served] });
    return { seed: this.seed, salt: this.salt, settings: sim.settings, portals: sim.map.burrows.length, size: sim.map.size, sim: sim.dump(), peers: [...this.peerIdx], picks: [...this.picks], bags: [...bags], barred: [...this.barred], stats: [...this.stats.values()], recent: [...this.recent] };
  }
  private save() {
    if (this.cfg.demo || !this.cfg.owner || !this.sim || (this.phase !== 'playing' && this.phase !== 'paused')) return;
    this.savedAt = performance.now();
    const { questions: _, ...cfg } = this.cfg;
    void _;
    writeMatch({ v: 1, at: Date.now(), owner: this.cfg.owner, cfg, state: this.state() });
  }

  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private bump() { this.version++; this.listeners.forEach((f) => f()); }

  close() {
    this.save();
    if (typeof removeEventListener === 'function') removeEventListener('pagehide', this.onHide);
    this.stopTick?.();
    this.off();
    this.relay.close();
  }

  /* ---------------------------------------------------------------- lobby */
  private lobbyChanged() {
    this.bump();
    if (this.lobbyTimer) return;
    this.lobbyTimer = setTimeout(() => {
      this.lobbyTimer = null;
      this.relay.send({ k: 'lobby', players: [...this.lobby.values()].map((p) => [p.peer, p.name, p.char, p.guest ? 1 : 0]), max: this.cfg.maxPlayers, ps: this.cfg.perStudent ? 1 : 0 });
    }, 150);
  }

  /** Teacher changes a student's level/unit from the lobby. */
  setPick(peer: string, pick: Pick) {
    const lp = this.lobby.get(peer);
    if (!lp) return;
    lp.pick = pick;
    this.relay.send({ k: 'unit', ...pick }, peer);
    this.bump();
  }

  kick(peer: string) {
    this.lobby.delete(peer);
    this.relay.send({ k: 'kick' }, peer);
    this.lobbyChanged();
  }

  /** Send a player out in the middle of the match; that phone (or account) stays out. */
  expel(idx: number) {
    const p = this.sim?.players[idx];
    if (!p || p.bot || p.out) return;
    this.sim!.expel(p);
    for (const [peer, i] of this.peerIdx) if (i === idx) { this.barred.add(peer); this.relay.send({ k: 'kick' }, peer); }
    this.bump();
  }

  /** Teacher's "+1 minute". */
  addMinute() {
    if (!this.sim || this.phase === 'ended') return;
    this.sim.addTime(60000);
    this.flush();
  }

  private onMessage(env: Envelope) {
    const d = env.d;
    if (env.f === '_sys') {
      if (d?.type === 'peer-leave') {
        if (this.phase === 'lobby') { this.lobby.delete(d.id); this.lobbyChanged(); }
        const i = this.peerIdx.get(d.id);
        if (i !== undefined && this.sim) {
          const p = this.sim.players[i];
          p.connected = false;
          p.attackHeld = false;
          this.sim.setQuiz(p, false);
          this.bump();
        }
      }
      return;
    }
    if (!d || typeof d !== 'object') return;
    const peer = env.f;
    // Any message proves the player is here (a late "left" notice from an old connection may have
    // arrived after they came back).
    const here = this.player(peer);
    if (here?.out) return void (d.k === 'hello' && this.relay.send({ k: 'kick' }, peer));
    if (here && !here.connected && d.k !== 'hello') { here.connected = true; this.bump(); }
    switch (d.k) {
      case 'hello': {
        const name = String(d.name ?? '').trim().slice(0, 24) || 'Jugador';
        const char = Math.max(0, Math.min(CHAR_IDS.length - 1, Number(d.char) | 0));
        const lp: LobbyPlayer = { peer, name, char, guest: !d.uid, uid: typeof d.uid === 'string' ? d.uid : null, pick: validPick(d.pick) };
        if (this.phase === 'lobby') {
          if (!this.lobby.has(peer) && this.lobby.size >= this.cfg.maxPlayers) { this.relay.send({ k: 'full' }, peer); return; }
          this.lobby.set(peer, lp);
          this.lobbyChanged();
          this.relay.send({ k: 'lobby', players: [...this.lobby.values()].map((p) => [p.peer, p.name, p.char, p.guest ? 1 : 0]), max: this.cfg.maxPlayers, ps: this.cfg.perStudent ? 1 : 0 }, peer);
        } else if (this.sim) {
          if (this.barred.has(peer) || (lp.uid && this.sim.players.some((p) => p.out && p.uid === lp.uid))) { this.relay.send({ k: 'kick' }, peer); return; }
          let idx = this.peerIdx.get(peer) ?? this.comeback(peer, lp);
          if (idx === undefined) {
            if (this.sim.players.filter((p) => !p.bot).length >= this.cfg.maxPlayers) { this.relay.send({ k: 'full' }, peer); return; }
            const p = this.sim.addPlayer({ peer, name, char, uid: lp.uid, guest: lp.guest, bot: false });
            idx = p.idx;
            this.peerIdx.set(peer, idx);
            if (lp.pick) this.picks.set(idx, lp.pick);
            this.sim.setupBoxes(boxCount(this.sim.players.length));
            this.relay.send({ k: 'roster', r: this.roster() });
          } else {
            const p = this.sim.players[idx];
            p.connected = true;
          }
          this.sendStart(peer);
          this.bump();
        }
        break;
      }
      case 'unit': {
        const lp = this.lobby.get(peer), pk = validPick(d);
        if (lp && pk && this.phase === 'lobby') { lp.pick = pk; this.bump(); }
        break;
      }
      case 'pick': {
        const lp = this.lobby.get(peer);
        if (lp && this.phase === 'lobby') { lp.char = Math.max(0, Math.min(CHAR_IDS.length - 1, Number(d.char) | 0)); this.lobbyChanged(); }
        break;
      }
      case 'in': this.onInput(peer, d); break;
      case 'here':
      case 'qz': { const p = this.player(peer); if (p && this.sim) this.sim.setQuiz(p, !!d.on); break; }
      case 'more': { const p = this.player(peer); if (p) this.sendQuestions(peer, p.idx); break; }
      case 'ans': {
        const p = this.player(peer);
        if (!p || !this.sim || this.phase !== 'playing') return;
        const bag = this.qBags.get(p.idx);
        const qid = Number(d.q) | 0;
        if (!bag || !bag.served.has(qid)) return;
        const q = bag.qs[qid];
        const ok = !!q && Number(d.c) === q.a;
        if (!q || !this.sim.answer(p, ok)) return;
        note(this.stats, q, Number(d.c) | 0, p.idx);
        let last = this.recent.get(p.idx);
        if (!last) this.recent.set(p.idx, (last = []));
        remember(last, ok);
        // a missed question stays open: the player gets it again a few questions later
        if (ok) bag.served.delete(qid);
        break;
      }
      case 'xa': {
        const p = this.player(peer);
        if (p && this.exam && !this.exam.result && !this.exam.answers.has(p.idx)) { this.exam.answers.set(p.idx, Number(d.c) === this.exam.q.a); note(this.stats, this.exam.q, Number(d.c) | 0, p.idx); this.bump(); }
        break;
      }
      case 'wb': {
        const p = this.player(peer);
        if (p && this.sim && this.phase === 'playing') this.sim.upgradeBlaster(p);
        break;
      }
      case 'buy': {
        const p = this.player(peer);
        if (p && this.sim && this.phase === 'playing') this.sim.buy(p, d.u);
        break;
      }
    }
  }

  /** Back from another tab or phone: the same account, or a guest with the same name who had left,
      gets their character back with everything they had. */
  private comeback(peer: string, lp: LobbyPlayer): number | undefined {
    const same = (a: string) => a.trim().toLowerCase();
    const p = this.sim!.players.find((q) => !q.bot && !q.connected && !q.out && (lp.uid ? q.uid === lp.uid : !q.uid && same(q.name) === same(lp.name)));
    if (!p) return undefined;
    if (p.peer) this.peerIdx.delete(p.peer);
    p.peer = peer; p.connected = true;
    this.peerIdx.set(peer, p.idx);
    this.relay.send({ k: 'roster', r: this.roster() });
    return p.idx;
  }

  private player(peer: string): SimPlayer | null {
    const i = this.peerIdx.get(peer);
    return i === undefined || !this.sim ? null : this.sim.players[i];
  }

  private onInput(peer: string, d: { x: number; y: number; a: number; ad: number; b: number; c: number; w: number; u: number; fv: number; j?: number }) {
    const p = this.player(peer);
    const sim = this.sim;
    if (!p || !sim || this.phase !== 'playing' || this.exam) return;
    if (sim.map.tower && Number.isFinite(d.j)) sim.payJumps(p, Number(d.j) | 0);
    p.aim = byteToAim(Number(d.a) & 255);
    p.ad = Math.max(0, Math.min(600, Number(d.ad) || 0));
    p.attackHeld = !!d.b && !p.inQuiz;
    if (d.c !== p.atkC) { p.atkC = d.c; if (!p.inQuiz) p.pendingShot = true; }
    if (d.w !== p.powC) { p.powC = d.w; sim.usePower(p, false); }
    if (d.u !== p.bonC) { p.bonC = d.u; sim.usePower(p, true); }
    if (!p.alive || d.fv !== p.fv || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return;
    if (sideView(sim.game)) {
      // Side view: the phone runs its own physics (falls and launches are fast); only reject teleports.
      const elapsed = Math.min(1200, sim.now - p.lastAcceptT);
      if (Math.hypot(d.x - p.x, d.y - p.y) > 3000 * (elapsed / 1000) + 160) { sim.teleport(p, p.x, p.y, 'fix'); return; }
      p.tx = d.x; p.ty = d.y; p.hasT = true; p.lastAcceptT = sim.now; p.ghost = null;
      return;
    }
    if (sim.speedMul(p) === 0) return;
    // Validate the reported position: no faster than the best speed buffs allow, plus slack.
    const from = p.hasT ? [p.tx, p.ty] : [p.x, p.y];
    const elapsed = Math.min(1200, sim.now - p.lastAcceptT);
    const allowed = BASE_SPEED * 2.6 * (elapsed / 1000) * 1.35 + 70;
    const dist = Math.hypot(d.x - from[0], d.y - from[1]);
    if (dist > allowed) {
      sim.teleport(p, p.x, p.y, 'fix');
      return;
    }
    [p.tx, p.ty] = resolve(sim.map, d.x, d.y);
    p.hasT = true;
    p.lastAcceptT = sim.now;
  }

  /* ------------------------------------------------------------- questions */
  /** The questions a player answers: their own level + unit, or the match's set. */
  private poolFor(idx: number): Promise<Q[]> {
    const pk = this.cfg.perStudent ? this.picks.get(idx) : undefined;
    if (!pk) return Promise.resolve(this.cfg.questions);
    const key = pickKey(pk);
    let pr = this.pools.get(key);
    if (!pr) {
      pr = curriculumQuestions(pk.lv, pk.un ? [pk.un] : []).then((q) => (q.length ? shuffleOptions(q, seeded(this.seed)) : this.cfg.questions)).catch(() => this.cfg.questions);
      this.pools.set(key, pr);
    }
    return pr;
  }

  private sendQuestions(peer: string | null, idx: number) {
    void this.poolFor(idx).then((qs) => this.sendBatch(peer, idx, qs));
  }

  private sendBatch(peer: string | null, idx: number, qs: Q[]) {
    if (!qs.length) return;
    let bag = this.qBags.get(idx);
    if (!bag || bag.qs !== qs) {
      const old = this.oldBags.get(idx);
      this.oldBags.delete(idx);
      bag = old && old.order.length === qs.length ? { qs, order: old.order, pos: old.pos, served: new Set(old.served) } : { qs, order: shuffle(qs.map((_, i) => i)), pos: 0, served: new Set() };
      this.qBags.set(idx, bag);
    }
    for (const old of bag.served) { if (bag.served.size <= 40) break; bag.served.delete(old); }
    const items: (string | number | string[])[][] = [];
    choose(bag.order, bag.pos, BATCH, mood(this.recent.get(idx) ?? []), (i) => hardness(qs[i], this.stats, this.past));
    for (let i = 0; i < BATCH; i++) {
      if (bag.pos >= bag.order.length) { bag.order = shuffle(bag.order); bag.pos = 0; }
      const qid = bag.order[bag.pos++];
      bag.served.add(qid);
      const q = qs[qid];
      items.push([qid, q.q, q.o, encAnswer(q.a, qid, this.salt)]);
    }
    if (peer) this.relay.send({ k: 'qs', items }, peer);
  }

  /* --------------------------------------------------------------- match */
  roster() {
    return this.sim ? this.sim.players.map((p) => [p.idx, p.peer ?? '', p.name, p.char, p.guest ? 1 : 0, p.bot ? 1 : 0, p.team]) : [];
  }

  private sendStart(peer: string) {
    if (!this.sim) return;
    const idx = this.peerIdx.get(peer) ?? -1;
    this.relay.send({
      k: 'start', seed: this.seed, game: this.sim.game, teams: this.sim.teams, portals: this.sim.map.burrows.length, size: this.sim.map.size, en0: this.cfg.startEnergy, per: this.sim.per, salt: this.salt, dur: this.sim.settings.durationMs, goal: this.cfg.goal, roster: this.roster(), you: idx,
      full: this.sim.full(), paused: this.phase === 'paused', exam: this.exam && !this.exam.result ? { q: this.exam.q.q, o: this.exam.q.o, e: encAnswer(this.exam.q.a, 0, this.salt), left: Math.max(0, Math.round(this.exam.until - performance.now())) } : null,
    }, peer);
    if (idx >= 0) {
      this.sendQuestions(peer, idx);
      // (re)sync the player's position + force version with a no-op teleport
      const p = this.sim.players[idx];
      if (this.sim.now > 0) this.sim.teleport(p, p.x, p.y, 'fix');
    }
  }

  start() {
    if (this.phase !== 'lobby') return;
    const people = this.lobby.size + this.cfg.bots;
    const game = this.cfg.game ?? 'arena';
    const sim = new Sim(this.seed, {
      durationMs: this.cfg.durationMin * 60000, goal: game === 'arena' ? this.cfg.goal : 0, portals: portalCount(people), startEnergy: this.cfg.startEnergy, answerEnergy: this.cfg.answerEnergy ?? ANSWER_ENERGY,
      game, teams: this.cfg.teams, botLevel: this.cfg.botLevel, size: game === 'climb' ? climbFloors(this.cfg.durationMin) : mapSize(people), day: this.cfg.day ?? true,
    });
    this.sim = sim;
    // teams: deal the players out by the level they chose, so every team gets a similar mix
    const lv = (p: LobbyPlayer) => (sim.teams && p.pick ? p.pick.lv : '');
    for (const lp of [...this.lobby.values()].sort((a, b) => lv(a).localeCompare(lv(b)))) {
      const p = sim.addPlayer({ peer: lp.peer, name: lp.name, char: lp.char, uid: lp.uid, guest: lp.guest, bot: false });
      this.peerIdx.set(lp.peer, p.idx);
      if (lp.pick) this.picks.set(p.idx, lp.pick);
    }
    const names = shuffle(BOT_NAMES);
    for (let i = 0; i < this.cfg.bots; i++) {
      sim.addPlayer({ peer: null, name: names[i % names.length], char: Math.floor(Math.random() * CHAR_IDS.length), uid: null, guest: true, bot: true });
    }
    // Fixed mystery boxes all over the map (more for bigger classes).
    sim.setupBoxes(boxCount(people));
    this.begin();
    for (const peer of this.peerIdx.keys()) this.sendStart(peer);
    if (this.cfg.owner && !this.cfg.demo) writeQuestions(this.cfg.questions);
    this.save();
    this.bump();
  }

  /** The simulation is ready (new or picked up again): show it and start the clock. */
  private begin() {
    const sim = this.sim!;
    this.vis = new VisualWorld(sim.map);
    this.vis.nameOf = (i) => sim.players[i]?.name ?? '?';
    this.vis.loadFull(sim.full());
    sim.events = [];
    this.phase = 'playing';
    this.last = performance.now();
    this.stopTick = ticker(TICK_MS, () => this.tick());
    this.past = this.cfg.demo ? {} : loadPast();
    if (typeof addEventListener === 'function') addEventListener('pagehide', this.onHide);
  }

  setPaused(on: boolean) {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.phase = on ? 'paused' : 'playing';
    this.last = performance.now();
    this.relay.send({ k: 'pause', on: on ? 1 : 0 });
    this.bump();
  }

  endNow() { if (this.sim) { this.exam = null; this.sim.ended = true; this.tick(); } }

  /** Interpolation factor between the previous and current tick (for the projector view). */
  get alpha() { return Math.min(1, this.acc / TICK_MS); }

  private tick() {
    const sim = this.sim;
    if (!sim) return;
    const now = performance.now();
    if (this.phase === 'paused') { this.last = now; return; }
    if (this.phase !== 'playing') return;
    if (now - this.savedAt > SAVE_EVERY) this.save();
    if (this.exam) { this.last = now; this.runExam(now); return; }
    if (sim.examDue && !sim.ended) { this.startExam(now); return; }
    this.acc += Math.min(250, now - this.last);
    this.last = now;
    let steps = 0;
    while (this.acc >= TICK_MS && steps < 8) {
      for (const p of sim.players) if (p.bot) botThink(sim, p);
      sim.step();
      this.acc -= TICK_MS;
      steps++;
      const since = performance.now() - this.lastSnapAt;
      if ((sim.tick % SNAP_EVERY === 0 && since > 60) || (sim.urgent && since > 75) || since > 140) this.flush();
      if (sim.ended) break;
    }
    if (steps >= 8) this.acc = 0;
    if (sim.ended) this.finish();
  }

  /** Pop quiz: the match stops and everybody gets the same question, also on the projector. */
  private startExam(now: number) {
    const sim = this.sim!;
    const fit = this.cfg.questions.filter((q) => q.q.length < 130 && q.o.every((o) => o.length < 60));
    const fresh = fit.filter((q) => !this.examUsed.has(q));
    const q = (fresh.length ? fresh : fit)[Math.floor(Math.random() * (fresh.length || fit.length))];
    if (!q) { sim.examDue = false; return; }
    this.examUsed.add(q);
    this.flush();
    const bots = new Map(sim.players.filter((p) => p.bot).map((p) => [p.idx, now + 3000 + Math.random() * 9000]));
    this.exam = { q, until: now + EXAM_MS, ms: EXAM_MS, answers: new Map(), bots, result: null };
    this.relay.send({ k: 'exam', q: q.q, o: q.o, e: encAnswer(q.a, 0, this.salt), left: EXAM_MS });
    this.bump();
  }
  private runExam(now: number) {
    const sim = this.sim!, x = this.exam!;
    if (x.result) {
      if (now < x.result.resumeAt) return;
      this.exam = null;
      this.acc = 0;
      this.relay.send({ k: 'xe' });
      this.flush();
      return;
    }
    for (const [i, at] of x.bots) if (now >= at) { x.bots.delete(i); x.answers.set(i, Math.random() < (sim.players[i].brain?.acc ?? 0.6)); this.bump(); }
    const here = sim.players.filter((p) => p.connected);
    if (now < x.until + 600 && here.some((p) => !x.answers.has(p.idx))) return;
    const right = here.filter((p) => x.answers.get(p.idx)).map((p) => p.idx);
    const prize = here.length > 0 && right.length / here.length >= EXAM_GOAL;
    sim.examDone(right, prize);
    x.result = { right: right.length, total: here.length, prize, resumeAt: now + EXAM_SHOW_MS };
    this.relay.send({ k: 'xr', right: right.length, total: here.length, prize: prize ? 1 : 0 });
    this.bump();
  }

  private flush() {
    const sim = this.sim!;
    const events: Ev[] = sim.events;
    sim.events = [];
    for (const e of sim.takePaint()) events.push(e);
    sim.urgent = false;
    this.lastSnapAt = performance.now();
    const snap = sim.snapshot();
    this.relay.send({ k: 's', ...snap, e: events });
    this.vis?.apply(events);
    if (events.length) this.bump();
  }

  private finish() {
    const sim = this.sim!;
    if (this.phase === 'ended') return;
    this.flush();
    this.phase = 'ended';
    if (this.cfg.owner && !this.cfg.demo) clearMatch();
    this.stopTick?.();
    this.stopTick = null;
    // Color Clash: the winning team first, then by paint points.
    const teamRank = (t: number) => (!sim.teams || t === sim.winnerTeam ? 0 : (sim.winnerTeam < 0 ? 0 : 1) + sim.teamCells.filter((c) => c > sim.teamCells[t]).length);
    const ranked = sim.players.filter((p) => !p.out).sort((a, b) => teamRank(a.team) - teamRank(b.team) || sim.rank(a, b));
    this.winner = sim.winner >= 0 ? sim.winner : ranked[0]?.idx ?? -1;
    const placeBonus = [10, 7, 5];
    this.results = ranked.map((p, i) => {
      const half = i < Math.ceil(ranked.length / 2);
      const points = 3 + Math.min(10, Math.floor(p.correct / 3)) + Math.min(5, p.kos) + (placeBonus[i] ?? (half ? 2 : 0));
      return {
        idx: p.idx, name: p.name, char: p.char, dia: p.dia, correct: p.correct, wrong: p.wrong, kos: p.kos, deaths: p.deaths,
        boxes: p.boxes, streak: p.bestStreak, place: i + 1, points: p.bot ? 0 : points + (sim.teams && teamRank(p.team) === 0 ? 3 : 0), bot: p.bot, guest: p.guest, peer: p.peer, team: p.team,
      };
    });
    this.report = makeReport(ranked.filter((p) => !p.bot).map((p) => { const pk = this.picks.get(p.idx); return { idx: p.idx, name: p.name, correct: p.correct, wrong: p.wrong, unit: this.cfg.perStudent && pk ? `${pk.lv}${pk.un ? ` U${pk.un}` : ''}` : '' }; }), this.stats.values());
    if (!this.cfg.demo && this.stats.size) savePast(this.past, this.stats.values());
    if (this.cfg.owner && !this.cfg.demo && this.report.answers > 0) {
      const rp = this.report, game = this.cfg.game ?? 'arena';
      void saveReport(this.cfg.owner, { id: this.cfg.matchId, at: new Date().toISOString(), mode: game === 'arena' ? (this.cfg.goal ? 'race' : 'classic') : game, source: this.cfg.source, players: rp.players.length, answers: rp.answers, pct: rp.pct, report: rp });
    }
    this.relay.send({ k: 'end', res: this.results, winner: this.winner, teams: sim.teamCells, wt: sim.winnerTeam });
    this.bump();
    void this.saveAwards();
  }

  private async saveAwards() {
    if (this.cfg.demo) { this.saved = 'skipped'; this.bump(); return; }
    const sim = this.sim!;
    const awards: Award[] = this.results
      .filter((r) => !r.bot)
      .map((r) => ({ userId: sim.players[r.idx].uid, cardId: CHAR_IDS[r.char], points: r.points }));
    this.saved = 'saving';
    this.bump();
    try {
      await awardGamePoints('classwars', this.cfg.matchId, awards);
      this.saved = 'saved';
    } catch {
      this.saved = 'error';
    }
    this.bump();
  }

  /** Stats for the projector (leaderboard etc.). */
  leaderboard() {
    if (!this.sim) return [];
    return [...this.sim.players].filter((p) => !p.out && (p.connected || p.dia > 0)).sort((a, b) => this.sim!.rank(a, b)).map((p) => ({ idx: p.idx, name: p.name, char: p.costume >= 0 ? p.costume : p.char, dia: p.dia, alive: p.alive, bot: p.bot, kos: p.kos, team: p.team }));
  }

  upgradeName(i: number) { return UPGRADES[i]?.name ?? ''; }
}

/** The projector's view of the match: drawn straight from the simulation (no network delay). */
export function hostSource(h: HostSession): RenderSource {
  const sim = h.sim!;
  return {
    map: sim.map,
    vis: h.vis!,
    myIdx: -1,
    players(): RP[] {
      const a = h.phase === 'playing' ? h.alpha : 1;
      const out: RP[] = [];
      for (const p of sim.players) {
        if (!p.connected) continue;
        out.push({
          idx: p.idx, x: lerp(p.px, p.x, a), y: lerp(p.py, p.y, a), aim: p.aim, hp: Math.ceil(p.hp), sh: Math.ceil(p.sh), dia: p.dia, en: Math.ceil(p.en), flags: sim.flags(p),
          look: sim.lookChar(p), weapon: p.weapon, ammo: p.ammo, maxHp: sim.maxHp(p), borrowed: p.borrowed, charges: p.bCharges, name: p.name, me: false, bot: p.bot,
          team: p.team, pct: Math.round(p.pct), lvl: p.lvl, keys: p.keys, fin: p.fin,
        });
      }
      return out;
    },
    remainingMs: () => sim.remainingMs,
    paused: () => h.phase === 'paused' || !!h.exam,
    clock: () => (h.phase === 'playing' && !h.exam ? sim.now + (h.alpha - 1) * TICK_MS : sim.now),
  };
}
