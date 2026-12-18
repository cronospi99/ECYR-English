/* Two Truths & a Lie — live class game over the shared relay (the same server as English Racers LIVE).
   TruthsHost (projector, authoritative) and TruthsClient (phone). Plain classes with subscribe(), no React.

   Flow: lobby → write (every phone writes N truths and M lies; each one sent becomes a piece of the
   sphere) → for every round: spin (the sphere lights up, spins ~6 s and breaks apart) → vote (three
   sentences of one student, two true and one lie; the class votes on their phones) → reveal
   (+100 to everybody who found the lie, −50 to the rest) → … → podium.
   The lie is only sent to the phones at the reveal. Late joiners can still write: their sentences
   join the sphere and add rounds at the end of the queue. */
import { Relay, makeCode, type Envelope, type NetStatus } from '@/lib/relay';

export const MAX_PLAYERS = 60;
/** How long the sphere glows and spins before it breaks apart (ms). */
export const SPIN_MS = 6000;
/** Seconds on the reveal before the next round starts by itself. */
export const NEXT_S = 12;
export const WIN = 100, LOSE = -50;
export const SENT_MIN = 8, SENT_MAX = 140;

/** One colour per student (the sphere's pieces, name chips, avatars). Bright on a dark stage. */
export const PALETTE = ['#ff4d8d', '#ffb020', '#3ddc97', '#4cc9ff', '#a66bff', '#ff7a45', '#f9f871', '#00e0c6', '#ff5ec4', '#7cf27a', '#5b8cff', '#ffd166', '#ef476f', '#06d6a0', '#c77dff', '#48cae4'];
export const colorOf = (i: number) => PALETTE[((i % PALETTE.length) + PALETTE.length) % PALETTE.length]!;

export type Phase = 'lobby' | 'write' | 'spin' | 'vote' | 'reveal' | 'podium';
export interface Settings { truths: number; lies: number; voteS: number }
export const LIMITS = { truths: [2, 6], lies: [1, 3], voteS: [10, 90] } as const;
export const VOTE_CHOICES = [20, 30, 45, 60];

export interface PubPlayer { peer: string; name: string; color: number; online: boolean; score: number; sent: boolean; /** points of the last reveal */ delta: number }
export interface PubRound {
  /** 1-based number and how many rounds there are now (late joiners add more). */
  n: number; of: number;
  author: string; authorName: string; color: number;
  /** The three sentences in the order shown (A, B, C); empty while the sphere spins. */
  sents: string[];
  /** Index of the lie, only at the reveal. */
  lie: number;
  /** Votes per option, only at the reveal. */
  votes: number[];
  /** Who voted each option, only at the reveal. */
  who: string[][];
}
export interface Pub {
  ph: Phase; set: Settings; players: PubPlayer[]; round: PubRound | null;
  /** ms left on the current clock (spin, vote or the reveal's auto-next) when this was sent; 0 = none. */
  left: number;
  /** Votes in so far and how many can vote. */
  voted: number; voters: number;
  /** Sentences sent so far and how many are expected (for the sphere). */
  filled: number; expected: number;
  /** The reveal's auto-next is on hold. */
  hold: boolean;
}
/** What only one phone gets. */
export interface Me { sent: boolean; vote: number; delta: number; author: boolean; truths: string[]; lies: string[]; err: string }

type Wire = { k: string; [x: string]: unknown };
export const cleanName = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 18);
export const cleanSentence = (s: unknown) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, SENT_MAX);
export const words = (s: string) => s.split(' ').filter((w) => /[A-Za-z]/.test(w)).length;
/** '' when the sentence is fine, else a short reason (English, the phone translates it). */
export function sentenceProblem(s: string): string {
  if (s.length < SENT_MIN || words(s) < 3) return 'short';
  if (!/[A-Za-z]{2}/.test(s)) return 'english';
  return '';
}
function shuffle<T>(a: T[]): T[] { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; }
const clampInt = (v: unknown, lo: number, hi: number, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

/* ------------------------------------------------------------------ teacher */
interface Player { peer: string; name: string; color: number; online: boolean; joinedAt: number; score: number; delta: number; truths: string[]; lies: string[]; sentAt: number }
interface Round { author: string; sents: string[]; lie: number; votes: Map<string, number>; eligible: Set<string>; done: boolean }
interface Saved { code: string; at: number; set: Settings; phase: Phase; idx: number; players: Omit<Player, 'online'>[]; rounds: { author: string; sents: string[]; lie: number; done: boolean }[] }
const SAVE_KEY = 'truths:host';

export class TruthsHost {
  readonly relay: Relay;
  readonly code: string;
  set: Settings = { truths: 2, lies: 1, voteS: 30 };
  phase: Phase = 'lobby';
  net: NetStatus = 'connecting';
  players = new Map<string, Player>();
  rounds: Round[] = [];
  /** Index of the current round in `rounds` (-1 before the first). */
  idx = -1;
  /** When the current clock ends (ms epoch, 0 = none). */
  endsAt = 0;
  hold = false;
  /** Sentences in the order they were sent: the sphere's pieces. */
  pieces: { peer: string; color: number }[] = [];
  private dirty = true;
  private listeners = new Set<() => void>();
  private offs: (() => void)[] = [];
  private loop: ReturnType<typeof setInterval>;
  private autoIgnite = 0;
  /** The projector's sphere and sounds. */
  onPiece: ((color: number) => void) | null = null;
  onSpin: ((first: boolean) => void) | null = null;
  onVote: (() => void) | null = null;
  onReveal: (() => void) | null = null;
  onPodium: (() => void) | null = null;
  onVoteIn: (() => void) | null = null;
  onJoin: ((name: string) => void) | null = null;

  constructor(saved?: Saved | null) {
    this.code = saved?.code ?? makeCode();
    if (saved) this.restore(saved);
    this.relay = new Relay(this.code, 'host-' + this.code, 'host');
    this.offs.push(this.relay.on((e) => this.onMsg(e)));
    this.offs.push(this.relay.onStatus((s) => { this.net = s; this.bump(); }));
    this.loop = setInterval(() => this.tick(), 150);
  }
  static saved(): Saved | null {
    try {
      const v = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Saved | null;
      if (!v || typeof v.code !== 'string' || !Array.isArray(v.players) || !Array.isArray(v.rounds) || Date.now() - v.at > 6 * 3600_000) return null;
      if (v.phase === 'lobby' && v.players.length === 0) return null;
      return v;
    } catch { return null; }
  }
  static forget() { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } }
  private restore(s: Saved) {
    this.set = { truths: clampInt(s.set?.truths, 2, 6, 2), lies: clampInt(s.set?.lies, 1, 3, 1), voteS: clampInt(s.set?.voteS, 10, 90, 30) };
    for (const p of s.players) this.players.set(p.peer, { ...p, online: false });
    this.rounds = s.rounds.map((r) => ({ ...r, votes: new Map(), eligible: new Set() }));
    this.idx = Math.min(s.idx, this.rounds.length - 1);
    this.pieces = [...this.players.values()].filter((p) => p.sentAt).sort((a, b) => a.sentAt - b.sentAt).flatMap((p) => Array.from({ length: p.truths.length + p.lies.length }, () => ({ peer: p.peer, color: p.color })));
    // A round cut in the middle starts again from the sphere; the reveal and the podium stay.
    this.phase = s.phase === 'vote' || s.phase === 'spin' ? 'reveal' : s.phase;
    if (this.phase === 'reveal') { const r = this.cur; if (r && !r.done) r.done = true; this.hold = true; }
  }
  private persist() {
    const s: Saved = {
      code: this.code, at: Date.now(), set: this.set, phase: this.phase, idx: this.idx,
      players: this.list.map(({ online: _o, ...p }) => p),
      rounds: this.rounds.map((r) => ({ author: r.author, sents: r.sents, lie: r.lie, done: r.done })),
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
  }

  subscribe(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private bump() { this.dirty = true; this.persist(); this.listeners.forEach((f) => f()); }
  close() { clearInterval(this.loop); this.offs.forEach((f) => f()); this.relay.close(); }

  get list() { return [...this.players.values()].sort((a, b) => a.joinedAt - b.joinedAt); }
  get online() { return this.list.filter((p) => p.online); }
  get ranking() { return [...this.players.values()].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt); }
  get cur(): Round | null { return this.idx >= 0 ? this.rounds[this.idx] ?? null : null; }
  get left() { return this.endsAt ? Math.max(0, this.endsAt - Date.now()) : 0; }
  get filled() { return this.pieces.length; }
  /** Pieces the sphere waits for: everybody online writes, plus what is already in. */
  get expected() {
    const per = this.set.truths + this.set.lies;
    const waiting = this.online.filter((p) => !p.sentAt).length;
    return Math.max(1, this.filled + waiting * per);
  }
  get authors() { return this.list.filter((p) => p.sentAt); }
  get isLast() { return this.idx >= this.rounds.length - 1; }
  /** Online students who can vote now (everybody but the author). */
  voters(r = this.cur) { return r ? this.online.filter((p) => p.peer !== r.author) : []; }
  votedCount(r = this.cur) { if (!r) return 0; const v = this.voters(r); return v.filter((p) => r.votes.has(p.peer)).length; }
  /** Rounds one author gives: pairs of truths with one lie each. */
  private perAuthor() { return Math.max(1, Math.min(Math.floor(this.set.truths / 2), this.set.lies)); }

  pub(): Pub {
    const r = this.cur;
    const revealing = this.phase === 'reveal' && !!r;
    const author = r ? this.players.get(r.author) : undefined;
    return {
      ph: this.phase, set: this.set, hold: this.hold,
      players: this.list.map((p) => ({ peer: p.peer, name: p.name, color: p.color, online: p.online, score: p.score, sent: !!p.sentAt, delta: p.delta })),
      round: r && this.phase !== 'write' && this.phase !== 'lobby' ? {
        n: this.idx + 1, of: this.rounds.length, author: r.author, authorName: author?.name ?? '?', color: author?.color ?? 0,
        sents: this.phase === 'spin' ? [] : r.sents, lie: revealing ? r.lie : -1,
        votes: revealing ? [0, 1, 2].map((i) => [...r.votes.values()].filter((v) => v === i).length) : [],
        who: revealing ? [0, 1, 2].map((i) => [...r.votes.entries()].filter(([, v]) => v === i).map(([peer]) => this.players.get(peer)?.name ?? '?')) : [],
      } : null,
      left: this.left, voted: this.votedCount(), voters: this.voters().length, filled: this.filled, expected: this.expected,
    };
  }

  configure(p: Partial<Settings>) {
    if (this.phase !== 'lobby' && this.phase !== 'write' && !(p.voteS !== undefined && Object.keys(p).length === 1)) return;
    const changesForm = (p.truths !== undefined && p.truths !== this.set.truths) || (p.lies !== undefined && p.lies !== this.set.lies);
    if (changesForm && this.phase === 'write' && this.filled > 0) return; // the forms are out: no changes once somebody sent
    this.set = {
      truths: clampInt(p.truths ?? this.set.truths, LIMITS.truths[0], LIMITS.truths[1], 2),
      lies: clampInt(p.lies ?? this.set.lies, LIMITS.lies[0], LIMITS.lies[1], 1),
      voteS: clampInt(p.voteS ?? this.set.voteS, LIMITS.voteS[0], LIMITS.voteS[1], 30),
    };
    this.bump();
  }
  /** Lobby → the phones get their forms. */
  openWriting() { if (this.phase !== 'lobby') return; this.phase = 'write'; this.bump(); }
  /** Everybody (or the teacher) is done writing: build the rounds and light the sphere up. */
  ignite() {
    if (this.phase !== 'write' || this.authors.length === 0) return;
    this.autoIgnite = 0;
    const per = this.perAuthor();
    const decks = new Map(this.authors.map((p) => [p.peer, { t: shuffle([...p.truths]), l: shuffle([...p.lies]) }]));
    const rounds: Round[] = [];
    for (let lap = 0; lap < per; lap++) {
      const order = shuffle(this.authors.map((p) => p.peer));
      // no student twice in a row across laps
      if (rounds.length && order.length > 1 && order[0] === rounds[rounds.length - 1]!.author) order.push(order.shift()!);
      for (const peer of order) { const d = decks.get(peer)!; const r = this.makeRound(peer, d.t.slice(lap * 2, lap * 2 + 2), d.l[lap]); if (r) rounds.push(r); }
    }
    this.rounds = rounds;
    this.idx = -1;
    this.startRound(true);
  }
  private makeRound(author: string, truths: string[], lie: string | undefined): Round | null {
    if (truths.length < 2 || !lie) return null;
    const sents = shuffle([truths[0]!, truths[1]!, lie]);
    return { author, sents, lie: sents.indexOf(lie), votes: new Map(), eligible: new Set(), done: false };
  }
  /** A late student's sentences: their rounds go to the end of the queue. */
  private addRoundsFor(p: Player) {
    const t = shuffle([...p.truths]), l = shuffle([...p.lies]);
    for (let lap = 0; lap < this.perAuthor(); lap++) { const r = this.makeRound(p.peer, t.slice(lap * 2, lap * 2 + 2), l[lap]); if (r) this.rounds.push(r); }
  }
  private startRound(first = false) {
    this.idx++;
    if (this.idx >= this.rounds.length) { this.podium(); return; }
    this.phase = 'spin'; this.hold = false;
    this.endsAt = Date.now() + SPIN_MS;
    this.players.forEach((p) => { p.delta = 0; });
    this.bump();
    this.sendAllMe();
    this.onSpin?.(first);
  }
  private startVote() {
    const r = this.cur; if (!r) return;
    this.phase = 'vote';
    this.endsAt = Date.now() + this.set.voteS * 1000;
    r.eligible = new Set(this.voters(r).map((p) => p.peer));
    this.bump();
    this.onVote?.();
  }
  /** Ends the vote now (teacher) or when the clock or the class is done. */
  reveal() {
    const r = this.cur; if (!r || this.phase !== 'vote') return;
    for (const p of this.players.values()) {
      if (p.peer === r.author) { p.delta = 0; continue; }
      const v = r.votes.get(p.peer);
      p.delta = v === r.lie ? WIN : v !== undefined || (r.eligible.has(p.peer) && p.online) ? LOSE : 0;
      p.score += p.delta;
    }
    r.done = true;
    this.phase = 'reveal';
    this.endsAt = Date.now() + NEXT_S * 1000;
    this.hold = false;
    this.bump();
    this.sendAllMe();
    this.onReveal?.();
  }
  /** Next round (or the podium after the last one). */
  next() { if (this.phase !== 'reveal') return; if (this.isLast) this.podium(); else this.startRound(); }
  toggleHold() { if (this.phase !== 'reveal') return; this.hold = !this.hold; if (!this.hold) this.endsAt = Date.now() + NEXT_S * 1000; this.bump(); }
  /** Skip the current round without points (e.g. an unsuitable sentence). */
  skip() {
    const r = this.cur; if (!r || (this.phase !== 'vote' && this.phase !== 'spin')) return;
    r.done = true; this.players.forEach((p) => { p.delta = 0; });
    if (this.isLast) this.podium(); else this.startRound();
  }
  podium() {
    if (this.phase === 'podium' || this.phase === 'lobby' || this.phase === 'write') return;
    this.phase = 'podium'; this.endsAt = 0; this.bump(); this.sendAllMe(); this.onPodium?.();
  }
  /** Same students, new sentences, scores back to 0. */
  again() {
    this.players.forEach((p) => { p.score = 0; p.delta = 0; p.truths = []; p.lies = []; p.sentAt = 0; });
    for (const [k, p] of this.players) if (!p.online) this.players.delete(k);
    this.rounds = []; this.idx = -1; this.pieces = []; this.endsAt = 0; this.hold = false;
    this.phase = 'write';
    this.bump(); this.sendAllMe();
  }
  kick(peer: string) {
    this.relay.send({ k: 'kick' }, peer);
    this.players.delete(peer);
    this.pieces = this.pieces.filter((x) => x.peer !== peer);
    this.rounds = this.rounds.filter((r, i) => i <= this.idx || r.author !== peer);
    this.bump();
  }

  private me(p: Player): Me {
    const r = this.cur;
    const active = r && (this.phase === 'vote' || this.phase === 'reveal' || this.phase === 'spin');
    return { sent: !!p.sentAt, vote: active ? r!.votes.get(p.peer) ?? -1 : -1, delta: p.delta, author: !!active && r!.author === p.peer, truths: p.truths, lies: p.lies, err: '' };
  }
  private sendMe(peer: string, err = '') { const p = this.players.get(peer); if (p) this.relay.send({ k: 'me', me: { ...this.me(p), err } }, peer); }
  private sendAllMe() { for (const p of this.players.values()) if (p.online) this.sendMe(p.peer); }

  private tick() {
    const now = Date.now();
    if (this.phase === 'spin' && now >= this.endsAt) this.startVote();
    else if (this.phase === 'vote') {
      const v = this.voters();
      const all = v.length > 0 && v.every((p) => this.cur!.votes.has(p.peer));
      if (now >= this.endsAt) this.reveal();
      else if (all && this.endsAt - now > 1500) { this.endsAt = now + 1500; this.bump(); } // everybody voted: a short beat, then the reveal
    } else if (this.phase === 'reveal' && !this.hold && now >= this.endsAt) this.next();
    else if (this.phase === 'write' && this.autoIgnite && now >= this.autoIgnite) this.ignite();
    if (this.phase === 'write') {
      const on = this.online;
      const ready = on.length >= 2 && on.every((p) => p.sentAt);
      if (ready && !this.autoIgnite) this.autoIgnite = now + 3500;
      if (!ready) this.autoIgnite = 0;
    }
    if (this.phase === 'spin' || this.phase === 'vote' || this.phase === 'reveal' || this.autoIgnite) this.listeners.forEach((f) => f());
    if (this.dirty) { this.dirty = false; this.relay.send({ k: 'pub', st: this.pub() }); }
  }
  /** ms until the sphere lights up by itself (everybody sent), 0 = not scheduled. */
  get igniteIn() { return this.autoIgnite ? Math.max(0, this.autoIgnite - Date.now()) : 0; }

  private freeColor() {
    const used = new Map<number, number>();
    this.players.forEach((p) => used.set(p.color % PALETTE.length, (used.get(p.color % PALETTE.length) ?? 0) + 1));
    let best = 0, n = Infinity;
    for (let i = 0; i < PALETTE.length; i++) { const u = used.get(i) ?? 0; if (u < n) { n = u; best = i; } }
    return best;
  }

  private onMsg(env: Envelope) {
    const d = env.d as Wire, peer = env.f;
    if (peer === '_sys') {
      if (d?.type === 'peer-leave') { const p = this.players.get(d.id as string); if (p) { p.online = false; this.bump(); } }
      return;
    }
    if (!d || typeof d.k !== 'string') return;
    switch (d.k) {
      case 'hi': {
        const name = cleanName(d.name);
        if (name.length < 2) return;
        let p = this.players.get(peer);
        if (!p && this.players.size >= MAX_PLAYERS) { this.relay.send({ k: 'full' }, peer); return; }
        if (p) { p.name = name; p.online = true; }
        else { p = { peer, name, color: this.freeColor(), online: true, joinedAt: Date.now(), score: 0, delta: 0, truths: [], lies: [], sentAt: 0 }; this.players.set(peer, p); this.onJoin?.(name); }
        this.relay.send({ k: 'pub', st: this.pub() }, peer);
        this.sendMe(peer);
        this.bump();
        break;
      }
      case 'send': {
        const p = this.players.get(peer);
        if (!p || this.phase === 'lobby' || this.phase === 'podium') return;
        const after = this.phase !== 'write';
        if (after && p.sentAt) { this.sendMe(peer, 'locked'); return; } // the game has started: no changes
        const tr = Array.isArray(d.truths) ? d.truths.map(cleanSentence) : [], li = Array.isArray(d.lies) ? d.lies.map(cleanSentence) : [];
        if (tr.length !== this.set.truths || li.length !== this.set.lies || [...tr, ...li].some((s) => sentenceProblem(s))) { this.sendMe(peer, 'invalid'); return; }
        if (new Set([...tr, ...li].map((s) => s.toLowerCase())).size < tr.length + li.length) { this.sendMe(peer, 'repeat'); return; }
        const firstTime = !p.sentAt;
        p.truths = tr; p.lies = li;
        if (firstTime) {
          p.sentAt = Date.now();
          for (let i = 0; i < tr.length + li.length; i++) { this.pieces.push({ peer, color: p.color }); setTimeout(() => this.onPiece?.(p!.color), i * 260); }
          if (after) this.addRoundsFor(p);
        }
        this.sendMe(peer);
        this.bump();
        break;
      }
      case 'vote': {
        const r = this.cur, p = this.players.get(peer);
        if (!r || !p || this.phase !== 'vote' || peer === r.author) return;
        const v = clampInt(d.v, 0, 2, -1);
        if (v < 0) return;
        const first = !r.votes.has(peer);
        r.votes.set(peer, v);
        if (first) this.onVoteIn?.();
        this.sendMe(peer);
        this.bump();
        break;
      }
    }
  }
}

/* ------------------------------------------------------------------ phone */
export type ClientStatus = 'ok' | 'kicked' | 'full';
export class TruthsClient {
  readonly relay: Relay;
  readonly code: string;
  readonly peer: string;
  name: string;
  net: NetStatus = 'connecting';
  status: ClientStatus = 'ok';
  pub: Pub | null = null;
  me: Me = { sent: false, vote: -1, delta: 0, author: false, truths: [], lies: [], err: '' };
  private pubAt = 0;
  private listeners = new Set<() => void>();
  private offs: (() => void)[] = [];
  private hiTimer: ReturnType<typeof setInterval> | null = null;
  /** Fired when a new phase arrives (sounds, vibration). */
  onPhase: ((ph: Phase, prev: Phase | null) => void) | null = null;

  constructor(code: string, peer: string, name: string) {
    this.code = code; this.peer = peer; this.name = name;
    this.relay = new Relay(code, peer, 'player');
    this.offs.push(this.relay.on((e) => this.onMsg(e)));
    this.offs.push(this.relay.onStatus((s) => { const was = this.net; this.net = s; if (s === 'open' && was !== 'open') this.hello(); this.bump(); }));
    // Until the host answers (it may open after the phone), say hi again every 2 s.
    this.hiTimer = setInterval(() => { if (!this.pub && this.net === 'open') this.hello(); }, 2000);
  }
  subscribe(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private bump() { this.listeners.forEach((f) => f()); }
  close() { if (this.hiTimer) clearInterval(this.hiTimer); this.offs.forEach((f) => f()); this.relay.close(); }
  private hello() { this.relay.send({ k: 'hi', name: this.name }, 'host'); }
  get phase(): Phase { return this.pub?.ph ?? 'lobby'; }
  get mine() { return this.pub?.players.find((p) => p.peer === this.peer) ?? null; }
  /** ms left now on the host's clock (counts down locally between messages). */
  left() { return this.pub ? Math.max(0, this.pub.left - (Date.now() - this.pubAt)) : 0; }
  rank() { const ps = [...(this.pub?.players ?? [])].sort((a, b) => b.score - a.score); const i = ps.findIndex((p) => p.peer === this.peer); return i < 0 ? 0 : i + 1; }

  send(truths: string[], lies: string[]) { this.me = { ...this.me, err: '' }; this.relay.send({ k: 'send', truths: truths.map(cleanSentence), lies: lies.map(cleanSentence) }, 'host'); this.bump(); }
  vote(i: number) { if (this.phase !== 'vote' || this.me.author) return; this.me = { ...this.me, vote: i }; this.relay.send({ k: 'vote', v: i }, 'host'); this.bump(); }

  private onMsg(env: Envelope) {
    const d = env.d as Wire;
    if (!d || typeof d.k !== 'string' || !env.f.startsWith('host-')) return;
    switch (d.k) {
      case 'pub': {
        const prev = this.pub?.ph ?? null;
        this.pub = d.st as Pub; this.pubAt = Date.now();
        if (prev !== this.pub.ph) this.onPhase?.(this.pub.ph, prev);
        this.bump();
        break;
      }
      case 'me': {
        const m = d.me as Me;
        if (m && typeof m === 'object') this.me = { sent: !!m.sent, vote: Number(m.vote ?? -1), delta: Number(m.delta ?? 0), author: !!m.author, truths: Array.isArray(m.truths) ? m.truths.map(String) : [], lies: Array.isArray(m.lies) ? m.lies.map(String) : [], err: String(m.err ?? '') };
        this.bump();
        break;
      }
      case 'kick': this.status = 'kicked'; this.close(); this.bump(); break;
      case 'full': this.status = 'full'; this.close(); this.bump(); break;
    }
  }
}
