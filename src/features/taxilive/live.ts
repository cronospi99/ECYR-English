/* Taxi Rush LIVE — class mode over the shared relay, the same experience as English Racers Live.
   The teacher's projector (TaxiHost) opens a room with a code and a QR; the students join from their
   phones (TaxiClient) with a name and a taxi colour. A session is 1–5 timed rounds (3/5/8 minutes): every
   phone drives its own taxi in the city (the Taxi Rush module in an iframe), delivers passengers and answers
   the traffic-light questions; money is the score. Results after every round, a countdown to the next one
   and a podium with the money added up.

   Network (the relay, never Supabase): protocol like Racers — envelope {f, d} with d.k:
     host → all   pub (lobby, players, settings), go {cfg}, end {r}, res {r, rows}, pod {totals}
     host → one   kick, full
     student → host  hi {name, color, fresh}, st {r, s} (volatile, ~1/s), fin {r, ...totals}
   The iframe never talks to the relay: this class does, and bridges to the game with postMessage
   (see scripts/da-world-overlay/src/taxi/live.ts). A student who reloads the page asks again with
   `hi {fresh}` and the teacher hands the running round back with the time left and the money so far. */
import { Relay, type Envelope, type NetStatus } from '@/lib/relay';

export const MAX_STUDENTS = 30;
const TICK_MS = 250;
/** Seconds on the results before the next round (and before the final podium). */
export const NEXT_S = 20, PODIUM_S = 15;
/** Seconds the phones get on top of the round to load, count 3-2-1 and report before the teacher closes it. */
export const GRACE_S = 10;
export const MINUTES = [3, 5, 8] as const;
export const PACES = ['relaxed', 'normal', 'crazy'] as const;
export type Pace = (typeof PACES)[number];
/** The cab paints of the game (taxi/car.ts PAINTS). */
export const PAINTS = ['#ffcc1a', '#f06b1f', '#e8384f', '#2bb673', '#2f7de1', '#8f5be8', '#ff6fb5', '#f2f2f2', '#1f2329'];

export type Phase = 'lobby' | 'round' | 'results' | 'podium';
export interface TaxiSettings { minutes: number; pace: Pace; rounds: number }
/** The session being played: which round of how many. */
export interface Series { round: number; rounds: number }
export interface TaxiPlayer { peer: string; name: string; color: string; online: boolean; total: number }
export interface TaxiRow { peer: string; name: string; color: string; money: number; delivered: number; right: number; asked: number; total: number; place: number; done: boolean }
export interface TaxiPub { ph: Phase; set: TaxiSettings; players: TaxiPlayer[]; round: number; series: Series | null; left: number; next: number; roster: string[] }
/** What a phone gets to start a round. `left` < `secs` and `base` when the round is handed back after a reload. */
export interface TaxiGo { r: number; round: number; rounds: number; secs: number; left: number; pace: Pace; roster: string[]; base?: { m: number; d: number; c: number; a: number } }
export interface Stat { m: number; d: number; c: number; a: number }

type Wire = { k: string; [x: string]: unknown };
const num = (v: unknown, lo = 0, hi = 1e6) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : 0; };
export const cleanName = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 18);
const cleanColor = (c: unknown) => (typeof c === 'string' && PAINTS.includes(c.toLowerCase()) ? c.toLowerCase() : PAINTS[0]);
const stat = (v: unknown): Stat => { const a = Array.isArray(v) ? v : []; return { m: num(a[0], 0, 999999) | 0, d: num(a[1], 0, 999) | 0, c: num(a[2], 0, 999) | 0, a: num(a[3], 0, 999) | 0 }; };

/* ------------------------------------------------------------------ teacher */
interface P extends TaxiPlayer { joinedAt: number }

export class TaxiHost {
  readonly relay: Relay;
  readonly code: string;
  phase: Phase = 'lobby';
  set: TaxiSettings = { minutes: 5, pace: 'normal', rounds: 3 };
  series: Series | null = null;
  /** When the next round (or the podium) starts by itself (ms epoch, 0 = it waits for the teacher). */
  nextAt = 0;
  players = new Map<string, P>();
  round = 0;
  roster: string[] = [];
  secs = 0;
  results: TaxiRow[] | null = null;
  /** When the round is closed by the teacher's clock (ms epoch, 0 = no round). */
  endsAt = 0;
  net: NetStatus = 'connecting';
  private states = new Map<string, Stat>();
  private fins = new Map<string, Stat>();
  private ending: ReturnType<typeof setTimeout> | null = null;
  private dirty = true;
  private listeners = new Set<() => void>();
  private offs: (() => void)[] = [];
  private loop: ReturnType<typeof setInterval>;

  constructor(code: string) {
    this.code = code;
    this.relay = new Relay(code, 'host-' + code, 'host');
    this.offs.push(this.relay.on((e) => this.onMsg(e)));
    this.offs.push(this.relay.onStatus((s) => { this.net = s; this.bump(); }));
    this.loop = setInterval(() => this.tick(), TICK_MS);
  }
  subscribe(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private bump() { this.dirty = true; this.listeners.forEach((f) => f()); }
  close() { clearInterval(this.loop); if (this.ending) clearTimeout(this.ending); this.offs.forEach((f) => f()); this.relay.close(); }

  get list() { return [...this.players.values()].sort((a, b) => a.joinedAt - b.joinedAt); }
  get online() { return this.list.filter((p) => p.online); }
  /** Milliseconds of driving left (the round clock without the grace). */
  get left() { return this.endsAt ? Math.max(0, this.endsAt - GRACE_S * 1000 - Date.now()) : 0; }
  get nextIn() { return this.nextAt ? Math.max(0, this.nextAt - Date.now()) : 0; }
  /** The session has more rounds to go. */
  get more() { return !!this.series && this.series.round < this.series.rounds; }
  pub(): TaxiPub {
    return { ph: this.phase, set: this.set, players: this.list.map(({ peer, name, color, online, total }) => ({ peer, name, color, online, total })), round: this.round, series: this.series, left: this.left, next: this.nextIn, roster: this.roster };
  }
  /** Live scoreboard during the round (best first). */
  live(): TaxiRow[] {
    return this.roster.map((peer) => {
      const p = this.players.get(peer), f = this.fins.get(peer), s = f ?? this.states.get(peer) ?? { m: 0, d: 0, c: 0, a: 0 };
      return { peer, name: p?.name ?? '?', color: p?.color ?? PAINTS[0], money: s.m, delivered: s.d, right: s.c, asked: s.a, total: p?.total ?? 0, place: 0, done: !!f && true };
    }).sort((a, b) => b.money - a.money || b.delivered - a.delivered).map((r, i) => ({ ...r, place: i + 1 }));
  }

  configure(p: Partial<TaxiSettings>) {
    if (this.phase === 'round') return;
    this.set = { ...this.set, ...p };
    this.bump();
  }
  kick(peer: string) { this.relay.send({ k: 'kick' }, peer); this.players.delete(peer); this.bump(); }

  start() {
    if (this.phase === 'round') return;
    const roster = this.online.slice(0, MAX_STUDENTS).map((p) => p.peer);
    if (!roster.length) return;
    // a new session: everybody starts from $0
    if (!this.more) { this.series = { round: 0, rounds: this.set.rounds }; for (const p of this.players.values()) p.total = 0; }
    this.series!.round++;
    this.nextAt = 0;
    this.round++;
    this.roster = roster;
    this.secs = this.set.minutes * 60;
    this.states.clear(); this.fins.clear();
    this.results = null;
    this.endsAt = Date.now() + (this.secs + GRACE_S) * 1000;
    this.phase = 'round';
    this.relay.send({ k: 'go', cfg: this.goFor(false) });
    this.bump();
  }
  private goFor(resume: boolean, peer?: string): TaxiGo {
    const left = resume ? Math.max(1, Math.min(this.secs, Math.round(this.left / 1000))) : this.secs;
    const s = peer ? this.states.get(peer) : undefined;
    return { r: this.round, round: this.series?.round ?? 1, rounds: this.series?.rounds ?? 1, secs: this.secs, left, pace: this.set.pace, roster: this.roster, base: resume && s ? { m: s.m, d: s.d, c: s.c, a: s.a } : undefined };
  }
  /** Stop the round now: everyone still driving reports what they did, then the results. */
  endRound() {
    if (this.phase !== 'round' || this.ending) return;
    this.relay.send({ k: 'end', r: this.round });
    this.ending = setTimeout(() => this.finishRound(), 2500);
    this.bump();
  }
  private finishRound() {
    if (this.ending) { clearTimeout(this.ending); this.ending = null; }
    if (this.phase !== 'round') return;
    const rows: TaxiRow[] = this.roster.map((peer) => {
      const p = this.players.get(peer), f = this.fins.get(peer), s = f ?? this.states.get(peer) ?? { m: 0, d: 0, c: 0, a: 0 };
      if (p) p.total += s.m;
      return { peer, name: p?.name ?? '?', color: p?.color ?? PAINTS[0], money: s.m, delivered: s.d, right: s.c, asked: s.a, total: p?.total ?? s.m, place: 0, done: !!f };
    });
    rows.sort((a, b) => b.money - a.money || b.delivered - a.delivered);
    rows.forEach((r, i) => { r.place = i + 1; });
    this.results = rows;
    this.phase = 'results';
    this.endsAt = 0;
    // the session goes on by itself: the next round, or the podium after the last one
    this.nextAt = Date.now() + (this.more ? NEXT_S : PODIUM_S) * 1000;
    this.relay.send({ k: 'res', r: this.round, rows });
    this.bump();
  }
  /** Results: on with the session now (next round, or the podium after the last one). */
  next() { if (this.phase !== 'results') return; this.nextAt = 0; if (this.more) this.start(); else this.podium(); }
  /** Results: stop the clock (the teacher wants to talk about the answers). */
  hold() { this.nextAt = 0; this.bump(); }
  toLobby() {
    if (this.phase === 'round') return;
    this.phase = 'lobby'; this.results = null; this.nextAt = 0; this.series = null;
    this.bump();
  }
  podium() {
    if (this.phase === 'round') return;
    this.nextAt = 0;
    const totals: Record<string, number> = {};
    for (const p of this.players.values()) totals[p.peer] = p.total;
    this.phase = 'podium';
    this.relay.send({ k: 'pod', totals });
    this.bump();
  }
  /** Session ranking by total money. */
  ranking() { return this.list.sort((a, b) => b.total - a.total); }

  private tick() {
    if (this.phase === 'round') {
      if (this.endsAt && Date.now() >= this.endsAt) this.endRound();
      this.listeners.forEach((f) => f());
    }
    if (this.phase === 'results' && this.nextAt) {
      if (Date.now() >= this.nextAt) this.next();
      else this.listeners.forEach((f) => f());
    }
    if (this.dirty) { this.dirty = false; this.relay.send({ k: 'pub', st: this.pub() }); }
  }

  private onMsg(env: Envelope) {
    const d = env.d as Wire, peer = env.f;
    if (peer === '_sys') {
      if (d?.type === 'peer-leave') {
        const p = this.players.get(d.id as string);
        if (!p) return;
        if (this.phase === 'lobby') this.players.delete(p.peer); else p.online = false;
        this.bump();
      }
      return;
    }
    if (!d || typeof d.k !== 'string') return;
    switch (d.k) {
      case 'hi': {
        const name = cleanName(d.name);
        if (name.length < 2) return;
        const color = cleanColor(d.color);
        const p = this.players.get(peer);
        if (!p && this.players.size >= MAX_STUDENTS + 10) { this.relay.send({ k: 'full' }, peer); return; }
        if (p) Object.assign(p, { name, color, online: true });
        else this.players.set(peer, { peer, name, color, online: true, total: 0, joinedAt: Date.now() });
        this.relay.send({ k: 'pub', st: this.pub() }, peer);
        // back after a reload: hand over the round in progress with the time left and the money so far
        if (this.phase === 'round' && d.fresh && this.roster.includes(peer) && !this.fins.has(peer)) this.relay.send({ k: 'go', cfg: this.goFor(true, peer) }, peer);
        this.bump();
        break;
      }
      case 'st': {
        if (this.phase !== 'round' || d.r !== this.round || !this.roster.includes(peer)) return;
        this.states.set(peer, stat(d.s));
        break;
      }
      case 'fin': {
        if (this.phase !== 'round' || d.r !== this.round || !this.roster.includes(peer)) return;
        this.fins.set(peer, stat([d.m, d.d, d.c, d.a]));
        if (this.roster.filter((x) => this.players.get(x)?.online).every((x) => this.fins.has(x))) this.finishRound();
        this.bump();
        break;
      }
    }
  }
}

/* ------------------------------------------------------------------ student */
export type ClientStatus = 'ok' | 'kicked' | 'full';

export class TaxiClient {
  readonly relay: Relay;
  readonly code: string;
  readonly peer: string;
  name: string;
  color: string;
  net: NetStatus = 'connecting';
  status: ClientStatus = 'ok';
  pub: TaxiPub | null = null;
  /** The round this phone is driving (null = waiting for the next one). */
  cfg: TaxiGo | null = null;
  /** When `cfg` arrived (this phone's clock), to know how much of it is left after an iframe reload. */
  private goAt = 0;
  /** This phone has reported its round (waiting for the others). */
  finished = false;
  last: Stat = { m: 0, d: 0, c: 0, a: 0 };
  results: TaxiRow[] | null = null;
  totals: Record<string, number> | null = null;
  /** When the teacher's next round starts by itself (this phone's clock, 0 = not scheduled). */
  nextAt = 0;
  private fresh = true;
  private listeners = new Set<() => void>();
  private offs: (() => void)[] = [];
  /** The game (iframe) must start / stop a round. */
  onGo: ((cfg: TaxiGo) => void) | null = null;
  onEnd: ((r: number) => void) | null = null;

  constructor(code: string, peer: string, name: string, color: string) {
    this.code = code; this.peer = peer; this.name = name; this.color = color;
    this.relay = new Relay(code, peer, 'player');
    this.offs.push(this.relay.on((e) => this.onMsg(e)));
    this.offs.push(this.relay.onStatus((s) => { const was = this.net; this.net = s; if (s === 'open' && was !== 'open') this.hello(); this.bump(); }));
  }
  subscribe(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private bump() { this.listeners.forEach((f) => f()); }
  close() { this.offs.forEach((f) => f()); this.relay.close(); }
  private hello() { this.relay.send({ k: 'hi', name: this.name, color: this.color, fresh: this.fresh }, 'host'); this.fresh = false; }
  /** In the round the teacher is running now (and this phone has not reported yet). */
  get racing() { return !!this.cfg && this.pub?.ph === 'round' && this.pub.round === this.cfg.r && !this.finished; }
  /** The round as the game needs it right now (after an iframe reload: the time that is left, the money so far). */
  goNow(): TaxiGo | null {
    if (!this.cfg || this.finished) return null;
    const used = (Date.now() - this.goAt) / 1000;
    const left = Math.max(1, Math.min(this.cfg.secs, Math.round(this.cfg.left - used)));
    const base = used > 2 ? { m: this.last.m, d: this.last.d, c: this.last.c, a: this.last.a } : this.cfg.base;
    return { ...this.cfg, left, base };
  }

  /** What the game reports. */
  readonly out = {
    state: (r: number, s: Stat) => { this.last = s; if (this.cfg && this.cfg.r === r) this.relay.send({ k: 'st', r, s: [s.m, s.d, s.c, s.a] }, 'host', true); },
    finish: (r: number, s: Stat) => { this.last = s; if (this.cfg && this.cfg.r === r) { this.finished = true; this.relay.send({ k: 'fin', r, m: s.m, d: s.d, c: s.c, a: s.a }, 'host'); this.bump(); } },
  };

  private onMsg(env: Envelope) {
    const d = env.d as Wire, from = env.f;
    if (!d || typeof d.k !== 'string' || !from.startsWith('host-')) return;
    switch (d.k) {
      case 'pub': {
        this.pub = d.st as TaxiPub;
        this.nextAt = this.pub.next > 0 ? Date.now() + num(this.pub.next, 0, 120000) : 0;
        if (this.pub.ph === 'lobby') { this.results = null; this.totals = null; this.cfg = null; this.finished = false; }
        this.bump();
        break;
      }
      case 'go': {
        const cfg = d.cfg as TaxiGo;
        if (!cfg || !Array.isArray(cfg.roster) || !cfg.roster.includes(this.peer) || !Number.isFinite(cfg.secs)) return;
        const same = this.cfg?.r === cfg.r;
        if (same && this.finished) return; // (already reported this round)
        if (!same) { this.finished = false; this.last = { m: 0, d: 0, c: 0, a: 0 }; }
        this.cfg = cfg; this.goAt = Date.now(); this.results = null; this.totals = null;
        this.onGo?.(this.goNow() ?? cfg);
        this.bump();
        break;
      }
      case 'end': if (this.cfg && d.r === this.cfg.r) this.onEnd?.(this.cfg.r); break;
      case 'res': if (this.cfg && d.r === this.cfg.r) { this.results = d.rows as TaxiRow[]; this.finished = true; this.onEnd?.(this.cfg.r); this.bump(); } break;
      case 'pod': this.totals = d.totals as Record<string, number>; this.bump(); break;
      case 'kick': this.status = 'kicked'; this.relay.close(); this.bump(); break;
      case 'full': this.status = 'full'; this.relay.close(); this.bump(); break;
    }
  }
}
