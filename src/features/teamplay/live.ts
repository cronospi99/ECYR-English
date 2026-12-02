/* Team mode over the shared relay — same shape as Bingo / Clue Hunt (host = authoritative big screen,
   client = a team's phone, registered by peer id, reconnects by itself). One generic host/client pair
   serves every round-based game: a game only supplies how to plan rounds, parse + judge an answer. */
import { Relay, makeCode, type Envelope, type NetStatus } from '@/lib/relay';
import { MAX_TEAMS, cleanName, everyoneAnswered, scoreRound, type Phase, type Scored, type Scoring, type TeamGameId } from './core';

export interface TeamGame<S, Q, A> {
  id: TeamGameId;
  scoring: Scoring;
  /** Time to answer a round, in ms. */
  limitMs: (q: Q) => number;
  /** All rounds of a match (public data: the phones need it to draw the round). */
  plan: (set: S) => Q[];
  /** Validates the wire payload; null = rejected. */
  parse: (raw: unknown, q: Q) => A | null;
  judge: (q: Q, a: A) => boolean;
  /** Public data shown when the round closes (right answers). */
  reveal: (q: Q) => unknown;
}

export interface PubTeam { peer: string; name: string; online: boolean; score: number; answered: boolean }
export interface TeamResult { peer: string; name: string; /** null = no answer in time */ ans: unknown; ok: boolean; pts: number; ms: number; rank: number }
export interface Pub {
  game: TeamGameId; phase: Phase; set: unknown; round: number; total: number; q: unknown; limitMs: number;
  /** ms left in the round at the moment this message was sent */
  left: number; teams: PubTeam[]; res: TeamResult[]; rev: unknown;
}
interface Team { peer: string; name: string; online: boolean; score: number; joinedAt: number }
interface Got { ans: unknown; ok: boolean; ms: number }
type Wire = { k: string; [x: string]: unknown };
const KEY = (g: string) => `teams:host:${g}`;
/** Everything the host needs to resume after a reload (localStorage, like Bingo / Clue Hunt). */
export interface Saved<S, Q> {
  code: string; set: S; phase: Phase; plan: Q[]; round: number; startedAt: number;
  teams: Omit<Team, 'online'>[]; answers: [string, Got][]; res: TeamResult[]; rev: unknown;
}

export class TeamHost<S, Q, A> {
  readonly relay: Relay;
  readonly code: string;
  net: NetStatus = 'connecting';
  phase: Phase = 'lobby';
  set: S;
  plan: Q[] = [];
  round = 0;
  teams = new Map<string, Team>();
  res: TeamResult[] = [];
  rev: unknown = null;
  private startedAt = 0;
  private answers = new Map<string, Got>();
  private dirty = true;
  private listeners = new Set<() => void>();
  private offs: (() => void)[] = [];
  private loop: ReturnType<typeof setInterval>;
  /** UI hooks (sounds, speech). */
  onRound: ((q: Q) => void) | null = null;
  onClose: (() => void) | null = null;

  constructor(readonly game: TeamGame<S, Q, A>, set: S, saved?: Saved<S, Q> | null) {
    this.set = set;
    this.code = saved?.code ?? makeCode();
    if (saved) {
      this.set = saved.set; this.phase = saved.phase; this.plan = saved.plan ?? []; this.round = saved.round ?? 0; this.startedAt = saved.startedAt ?? 0;
      for (const t of saved.teams) this.teams.set(t.peer, { ...t, online: false });
      this.answers = new Map(saved.answers ?? []); this.res = saved.res ?? []; this.rev = saved.rev ?? null;
    }
    this.persist();
    this.relay = new Relay(this.code, 'host-' + this.code, 'host');
    this.offs.push(this.relay.on((e) => this.onMsg(e)));
    this.offs.push(this.relay.onStatus((s) => { this.net = s; if (s === 'open') this.relay.send({ k: 'hello' }); this.bump(); }));
    this.loop = setInterval(() => this.tick(), 200);
  }
  /** Saved match after a reload: same room (the phones re-register by themselves), teams, scores, round, phase, answers and clock. */
  static restore<S, Q>(gameId: string): Saved<S, Q> | null {
    try { const v = JSON.parse(localStorage.getItem(KEY(gameId)) ?? 'null') as Saved<S, Q> | null; return v && /^[A-Z0-9]{4,8}$/.test(v.code ?? '') ? v : null; } catch { return null; }
  }
  private persist() {
    const s: Saved<S, Q> = {
      code: this.code, set: this.set, phase: this.phase, plan: this.plan, round: this.round, startedAt: this.startedAt,
      teams: this.list.map(({ online: _o, ...t }) => t), answers: [...this.answers], res: this.res, rev: this.rev,
    };
    try { localStorage.setItem(KEY(this.game.id), JSON.stringify(s)); } catch { /* ignore */ }
  }
  static forget(gameId: string) { try { localStorage.removeItem(KEY(gameId)); } catch { /* ignore */ } }

  get q(): Q | null { return this.plan[this.round] ?? null; }
  get list(): Team[] { return [...this.teams.values()].sort((a, b) => a.joinedAt - b.joinedAt); }
  get limitMs(): number { return this.q ? this.game.limitMs(this.q) : 0; }
  /** ms left in the running round (0 outside it). */
  left(): number { return this.phase === 'round' ? Math.max(0, this.startedAt + this.limitMs - Date.now()) : 0; }
  get answeredCount() { return this.answers.size; }
  subscribe(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private bump() { this.dirty = true; this.persist(); this.listeners.forEach((f) => f()); }
  close() { clearInterval(this.loop); this.offs.forEach((f) => f()); this.relay.close(); }

  pubTeams(): PubTeam[] {
    return this.list.map((t) => ({ peer: t.peer, name: t.name, online: t.online, score: t.score, answered: this.answers.has(t.peer) }));
  }
  pub(): Pub {
    return {
      game: this.game.id, phase: this.phase, set: this.set, round: this.round, total: this.plan.length,
      // the answers of the running round are never sent before the reveal, but the round itself is public
      q: this.phase === 'lobby' ? null : this.q, limitMs: this.limitMs, left: this.left(),
      teams: this.pubTeams(), res: this.phase === 'reveal' || this.phase === 'ended' ? this.res : [], rev: this.phase === 'reveal' ? this.rev : null,
    };
  }

  configure(set: S) { if (this.phase === 'lobby') { this.set = set; this.bump(); } }
  start() {
    if (this.phase !== 'lobby' || this.teams.size === 0) return;
    this.plan = this.game.plan(this.set);
    if (!this.plan.length) return;
    for (const t of this.teams.values()) t.score = 0;
    this.round = 0;
    this.openRound();
  }
  private openRound() {
    this.phase = 'round'; this.answers.clear(); this.res = []; this.rev = null; this.startedAt = Date.now();
    const q = this.q;
    if (q) this.onRound?.(q);
    this.bump();
  }
  /** Scores the round and shows the right answers (timer, everybody answered, or the teacher). */
  closeRound() {
    if (this.phase !== 'round' || !this.q) return;
    const q = this.q;
    const scored = scoreRound(this.game.scoring, [...this.answers].map(([peer, g]) => ({ peer, ok: g.ok, ms: g.ms })), this.game.limitMs(q));
    const by = new Map<string, Scored>(scored.map((s) => [s.peer, s] as const));
    this.res = this.list.map((t) => {
      const s = by.get(t.peer), g = this.answers.get(t.peer);
      if (s) t.score += s.pts;
      return { peer: t.peer, name: t.name, ans: g?.ans ?? null, ok: s?.ok ?? false, pts: s?.pts ?? 0, ms: s?.ms ?? 0, rank: s?.rank ?? 0 };
    });
    this.rev = this.game.reveal(q);
    this.phase = 'reveal';
    this.onClose?.();
    this.bump();
  }
  /** "Siguiente ronda": next round, or the podium after the last one. */
  next() {
    if (this.phase !== 'reveal') return;
    if (this.round + 1 >= this.plan.length) { this.phase = 'ended'; this.bump(); return; }
    this.round++;
    this.openRound();
  }
  playAgain() {
    this.phase = 'lobby'; this.plan = []; this.round = 0; this.answers.clear(); this.res = []; this.rev = null;
    for (const t of this.teams.values()) t.score = 0;
    this.bump();
  }
  kick(peer: string) { this.relay.send({ k: 'kick' }, peer); this.teams.delete(peer); this.answers.delete(peer); this.bump(); }

  private tick() {
    if (this.phase === 'round') {
      if (this.left() <= 0) this.closeRound();
      else this.listeners.forEach((f) => f());
    }
    if (this.dirty) { this.dirty = false; this.relay.send({ k: 'pub', st: this.pub() }); }
  }

  private onMsg(env: Envelope) {
    const d = env.d as Wire, peer = env.f;
    if (peer === '_sys') {
      if (d?.type === 'peer-leave') { const t = this.teams.get(d.id as string); if (t) { t.online = false; this.bump(); } }
      return;
    }
    if (!d || typeof d.k !== 'string') return;
    switch (d.k) {
      case 'hi': {
        const name = cleanName(d.name);
        if (name.length < 2) return;
        let t = this.teams.get(peer);
        if (!t && this.teams.size >= MAX_TEAMS) { this.relay.send({ k: 'full' }, peer); return; }
        if (t) { t.name = name; t.online = true; } else { t = { peer, name, online: true, score: 0, joinedAt: Date.now() }; this.teams.set(peer, t); }
        this.relay.send({ k: 'pub', st: this.pub() }, peer);
        this.bump();
        break;
      }
      case 'ans': {
        const q = this.q;
        if (!q || this.phase !== 'round' || !this.teams.has(peer) || this.answers.has(peer) || Number(d.r) !== this.round) return;
        const a = this.game.parse(d.a, q);
        if (a === null) { this.relay.send({ k: 'bad', r: this.round }, peer); return; }
        this.answers.set(peer, { ans: a, ok: this.game.judge(q, a), ms: Math.min(Date.now() - this.startedAt, this.limitMs) });
        this.relay.send({ k: 'ack', r: this.round }, peer);
        this.bump();
        if (everyoneAnswered(this.pubTeams())) this.closeRound();
        break;
      }
    }
  }
}

/* ------------------------------------------------------------------ phone */
export type ClientStatus = 'ok' | 'kicked' | 'full';
export class TeamClient<A> {
  readonly relay: Relay;
  net: NetStatus = 'connecting';
  status: ClientStatus = 'ok';
  pub: Pub | null = null;
  /** performance.now-style receive time of `pub`, to run the countdown locally */
  pubAt = 0;
  /** Round index this phone already sent (survives re-renders; the host also reports `answered`). */
  sentRound = -1;
  sentAns: A | null = null;
  rejected = false;
  private listeners = new Set<() => void>();
  private offs: (() => void)[] = [];

  constructor(readonly code: string, readonly peer: string, public name: string) {
    this.relay = new Relay(code, peer, 'player');
    this.offs.push(this.relay.on((e) => this.onMsg(e)));
    this.offs.push(this.relay.onStatus((s) => { const was = this.net; this.net = s; if (s === 'open' && was !== 'open') this.hi(); this.bump(); }));
  }
  private hi() { this.relay.send({ k: 'hi', name: this.name }, 'host'); }
  subscribe(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private bump() { this.listeners.forEach((f) => f()); }
  close() { this.offs.forEach((f) => f()); this.relay.close(); }

  get phase(): Phase { return this.pub?.phase ?? 'lobby'; }
  get me() { return this.pub?.teams.find((t) => t.peer === this.peer) ?? null; }
  /** Has this team sent its answer for the current round? */
  get answered(): boolean { return !!this.me?.answered || this.sentRound === this.pub?.round; }
  /** ms left in the round, counted down from the last message. */
  left(): number { return this.pub && this.pub.phase === 'round' ? Math.max(0, this.pub.left - (Date.now() - this.pubAt)) : 0; }

  submit(a: A) {
    if (!this.pub || this.pub.phase !== 'round' || this.answered) return;
    this.sentRound = this.pub.round; this.sentAns = a;
    this.relay.send({ k: 'ans', r: this.pub.round, a }, 'host');
    this.bump();
  }
  private onMsg(env: Envelope) {
    const d = env.d as Wire;
    if (!d || typeof d.k !== 'string' || !env.f.startsWith('host-')) return;
    switch (d.k) {
      case 'hello': this.hi(); break;
      case 'pub': this.pub = d.st as Pub; this.pubAt = Date.now(); this.bump(); break;
      case 'bad': this.sentRound = -1; this.rejected = true; this.bump(); break;
      case 'kick': this.status = 'kicked'; this.relay.close(); this.bump(); break;
      case 'full': this.status = 'full'; this.relay.close(); this.bump(); break;
    }
  }
}
