/* Bingo by QR — host (authoritative, projector) and client (phone). Same shape as Clue Hunt's live.ts.
   The host generates each card, decides which items were called and accepts a mark ONLY if the item has
   already been called. Marks, false-mark counters and winners live on the host (persisted in localStorage). */
import { Relay, makeCode, type Envelope, type NetStatus } from '@/lib/relay';
import { AUTO_CHOICES, DEFAULT_SETTINGS, MAX_PLAYERS, REVEAL_MS, canMark, cleanName, isBingo, makeCard, shuffle, type BPack, type CardSize, type Phase, type Pub, type PubPlayer, type Settings } from '@/lib/eventBingo/types';

interface Player { peer: string; name: string; online: boolean; joinedAt: number; card: string[]; marks: string[]; fake: number; place: number }
interface Saved {
  code: string; set: Settings; phase: Phase; called: string[]; current: string | null; calledAt: number; revealed: boolean;
  players: Omit<Player, 'online'>[]; winners: string[]; winQueue: string[]; winner: string | null; lastCallAt: number;
}
const KEY = (slug: string) => `bingo:host:${slug}`;
type Wire = { k: string; [x: string]: unknown };

export class BingoHost {
  readonly relay: Relay;
  readonly code: string;
  readonly pack: BPack;
  set: Settings = { ...DEFAULT_SETTINGS };
  phase: Phase = 'lobby';
  net: NetStatus = 'connecting';
  players = new Map<string, Player>();
  called: string[] = [];
  current: string | null = null;
  calledAt = 0;
  revealed = false;
  winners: string[] = [];
  /** Peer whose BINGO is on the big screen right now. */
  winner: string | null = null;
  private winQueue: string[] = [];
  private lastCallAt = 0;
  private dirty = true;
  private listeners = new Set<() => void>();
  private offs: (() => void)[] = [];
  private loop: ReturnType<typeof setInterval>;
  /** UI hooks (sounds). */
  onCall: ((id: string) => void) | null = null;
  onWinner: ((peer: string) => void) | null = null;
  onFake: ((peer: string) => void) | null = null;

  constructor(pack: BPack, saved?: Saved | null) {
    this.pack = pack;
    this.code = saved?.code ?? makeCode();
    if (saved) {
      this.set = { ...DEFAULT_SETTINGS, ...saved.set };
      this.phase = saved.phase; this.called = saved.called ?? []; this.current = saved.current; this.calledAt = saved.calledAt; this.revealed = saved.revealed;
      this.winners = saved.winners ?? []; this.winQueue = saved.winQueue ?? []; this.winner = saved.winner ?? null; this.lastCallAt = saved.lastCallAt ?? 0;
      for (const p of saved.players) this.players.set(p.peer, { ...p, online: false });
    }
    this.relay = new Relay(this.code, 'host-' + this.code, 'host');
    this.offs.push(this.relay.on((e) => this.onMsg(e)));
    this.offs.push(this.relay.onStatus((s) => { this.net = s; this.bump(); }));
    this.loop = setInterval(() => this.tick(), 160);
    this.persist();
  }
  static restore(slug: string): Saved | null {
    try { const v = JSON.parse(localStorage.getItem(KEY(slug)) ?? 'null') as Saved | null; return v && typeof v.code === 'string' ? v : null; } catch { return null; }
  }
  static forget(slug: string) { try { localStorage.removeItem(KEY(slug)); } catch { /* ignore */ } }

  get list(): Player[] { return [...this.players.values()].sort((a, b) => a.joinedAt - b.joinedAt); }
  get items() { return this.pack.items; }
  itemOf(id: string) { return this.pack.items.find((i) => i.id === id); }
  get pool() { return this.pack.items.filter((i) => !this.called.includes(i.id)); }
  subscribe(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private bump() { this.dirty = true; this.persist(); this.listeners.forEach((f) => f()); }
  close() { clearInterval(this.loop); this.offs.forEach((f) => f()); this.relay.close(); }

  private persist() {
    const s: Saved = {
      code: this.code, set: this.set, phase: this.phase, called: this.called, current: this.current, calledAt: this.calledAt, revealed: this.revealed,
      players: this.list.map(({ online: _o, ...p }) => p), winners: this.winners, winQueue: this.winQueue, winner: this.winner, lastCallAt: this.lastCallAt,
    };
    try { localStorage.setItem(KEY(this.pack.slug), JSON.stringify(s)); } catch { /* ignore */ }
  }

  pub(): Pub {
    const nm = (p: string) => this.players.get(p)?.name ?? '';
    const players: PubPlayer[] = this.list.map((p) => ({ peer: p.peer, name: p.name, online: p.online, n: p.marks.length, fake: p.fake, place: p.place }));
    return {
      pack: this.pack.slug, phase: this.phase, set: this.set,
      current: this.current ? { id: this.current, no: this.called.length, revealed: this.revealed, at: this.calledAt } : null,
      called: this.called, total: this.pack.items.length, players,
      winner: this.winner, winners: this.winners.map((p, i) => ({ peer: p, name: nm(p), place: i + 1 })),
    };
  }
  /** Players ranked for the list: bingo place first, then marks. */
  ranking(): PubPlayer[] { return this.pub().players.sort((a, b) => (a.place || 99) - (b.place || 99) || b.n - a.n || a.name.localeCompare(b.name)); }

  private takenKeys() { return new Set(this.list.map((p) => [...p.card].sort().join('|'))); }
  private deal(p: Player) { p.card = makeCard(this.pack.items.map((i) => i.id), this.set.size, this.takenKeys()); p.marks = []; p.fake = 0; p.place = 0; }
  private sendMe(peer: string) {
    const p = this.players.get(peer);
    if (p) this.relay.send({ k: 'me', card: p.card, marks: p.marks, fake: p.fake, place: p.place }, peer);
  }

  configure(c: Partial<Settings>) {
    const was = this.set.size;
    this.set = { ...this.set, ...c };
    if (!AUTO_CHOICES.includes(this.set.auto as (typeof AUTO_CHOICES)[number])) this.set.auto = 0;
    if (this.phase === 'lobby' && this.set.size !== was) { for (const p of this.players.values()) { this.deal(p); this.sendMe(p.peer); } }
    this.bump();
  }
  start() {
    if (this.phase !== 'lobby') return;
    this.phase = 'live'; this.lastCallAt = Date.now(); this.bump();
  }
  /** `forceId`: the Classic big screen picks the card itself (the spin lands on it); it must still be in the pool. */
  callNext(forceId?: string): string | null {
    if (this.phase !== 'live') return null;
    const pool = this.pool;
    if (!pool.length) return null;
    const it = (forceId ? pool.find((i) => i.id === forceId) : undefined) ?? shuffle(pool)[0]!;
    this.called.push(it.id); this.current = it.id; this.calledAt = Date.now(); this.lastCallAt = this.calledAt;
    this.revealed = this.set.showNow || (this.pack.theme === 'diwali' && this.set.mode === 'word');
    this.onCall?.(it.id);
    this.bump();
    return it.id;
  }
  reveal() { if (this.current && !this.revealed) { this.revealed = true; this.bump(); } }
  /** Hides the winner screen; shows the next queued claim, or the podium after 3 places. */
  dismissWinner() {
    this.winner = this.winQueue.shift() ?? null;
    if (this.winner) this.onWinner?.(this.winner);
    else if (this.winners.length >= 3) this.end();
    this.lastCallAt = Date.now();
    this.bump();
  }
  end() { if (this.phase !== 'live') return; this.phase = 'ended'; this.winner = null; this.bump(); }
  /** New round in the same room: same players, fresh cards. */
  playAgain() {
    this.phase = 'lobby'; this.called = []; this.current = null; this.revealed = false; this.winners = []; this.winQueue = []; this.winner = null;
    for (const p of this.players.values()) { this.deal(p); this.sendMe(p.peer); }
    this.bump();
  }
  kick(peer: string) { this.relay.send({ k: 'kick' }, peer); this.players.delete(peer); this.winners = this.winners.filter((p) => p !== peer); this.winQueue = this.winQueue.filter((p) => p !== peer); if (this.winner === peer) this.winner = null; this.bump(); }

  private tick() {
    if (this.phase === 'live') {
      const now = Date.now();
      if (this.current && !this.revealed && now - this.calledAt >= REVEAL_MS) this.reveal();
      if (this.set.auto > 0 && !this.winner && now - this.lastCallAt >= this.set.auto * 1000) { if (!this.callNext()) this.set.auto = 0; }
      this.listeners.forEach((f) => f());
    }
    if (this.dirty) { this.dirty = false; this.relay.send({ k: 'pub', st: this.pub() }); }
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
        else { p = { peer, name, online: true, joinedAt: Date.now(), card: [], marks: [], fake: 0, place: 0 }; this.deal(p); this.players.set(peer, p); }
        this.relay.send({ k: 'pub', st: this.pub() }, peer);
        this.sendMe(peer);
        this.bump();
        break;
      }
      case 'mark': {
        const p = this.players.get(peer);
        if (!p || this.phase !== 'live') return;
        const id = String(d.item);
        const r = canMark(p.card, p.marks, this.called, id);
        if (r === 'ok') { p.marks.push(id); this.relay.send({ k: 'ack', item: id, ok: true }, peer); }
        else if (r === 'already') this.relay.send({ k: 'ack', item: id, ok: true }, peer);
        else { p.fake++; this.onFake?.(peer); this.relay.send({ k: 'ack', item: id, ok: false, why: r }, peer); }
        this.sendMe(peer); this.bump();
        break;
      }
      case 'bingo': {
        const p = this.players.get(peer);
        if (!p || this.phase !== 'live' || p.place) return;
        if (isBingo(p.card, p.marks, this.called)) {
          this.winners.push(peer); p.place = this.winners.length;
          if (this.winner) this.winQueue.push(peer); else { this.winner = peer; this.onWinner?.(peer); }
          this.relay.send({ k: 'won', place: p.place }, peer);
        } else { p.fake++; this.onFake?.(peer); this.relay.send({ k: 'nobingo' }, peer); }
        this.sendMe(peer); this.bump();
        break;
      }
    }
  }
}

/* ------------------------------------------------------------------ phone */
export type ClientStatus = 'ok' | 'kicked' | 'full';
export type ClientEvent = { type: 'ok' | 'bad' | 'won' | 'nobingo'; item?: string; place?: number };
export class BingoClient {
  readonly relay: Relay;
  readonly code: string;
  readonly peer: string;
  name: string;
  net: NetStatus = 'connecting';
  status: ClientStatus = 'ok';
  pub: Pub | null = null;
  card: string[] = [];
  marks: string[] = [];
  fake = 0;
  place = 0;
  private listeners = new Set<() => void>();
  private evs = new Set<(e: ClientEvent) => void>();
  private offs: (() => void)[] = [];

  constructor(code: string, peer: string, name: string) {
    this.code = code; this.peer = peer; this.name = name;
    this.relay = new Relay(code, peer, 'player');
    this.offs.push(this.relay.on((e) => this.onMsg(e)));
    this.offs.push(this.relay.onStatus((s) => { const was = this.net; this.net = s; if (s === 'open' && was !== 'open') this.relay.send({ k: 'hi', name: this.name }, 'host'); this.bump(); }));
  }
  subscribe(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  onEvent(f: (e: ClientEvent) => void) { this.evs.add(f); return () => { this.evs.delete(f); }; }
  private bump() { this.listeners.forEach((f) => f()); }
  close() { this.offs.forEach((f) => f()); this.relay.close(); }
  get phase(): Phase { return this.pub?.phase ?? 'lobby'; }
  /** All N squares marked (the host still verifies). */
  get complete() { return this.card.length > 0 && this.card.every((i) => this.marks.includes(i)); }
  mark(item: string) { this.relay.send({ k: 'mark', item }, 'host'); }
  claim() { this.relay.send({ k: 'bingo' }, 'host'); }
  private emit(e: ClientEvent) { this.evs.forEach((f) => f(e)); }
  private onMsg(env: Envelope) {
    const d = env.d as Wire;
    if (!d || typeof d.k !== 'string' || !env.f.startsWith('host-')) return;
    switch (d.k) {
      case 'pub': this.pub = d.st as Pub; this.bump(); break;
      case 'me': this.card = (d.card as string[]) ?? []; this.marks = (d.marks as string[]) ?? []; this.fake = Number(d.fake) || 0; this.place = Number(d.place) || 0; this.bump(); break;
      case 'ack': this.emit({ type: d.ok ? 'ok' : 'bad', item: String(d.item) }); break;
      case 'won': this.emit({ type: 'won', place: Number(d.place) }); break;
      case 'nobingo': this.emit({ type: 'nobingo' }); break;
      case 'kick': this.status = 'kicked'; this.relay.close(); this.bump(); break;
      case 'full': this.status = 'full'; this.relay.close(); this.bump(); break;
    }
  }
}
export type { CardSize };
