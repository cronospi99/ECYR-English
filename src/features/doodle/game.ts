/* Pass the Doodle — a drawing-telephone game for English class. Everyone writes a sentence, the
   next person draws it, the next one describes the drawing in English, and so on; at the end the
   chains are revealed one step at a time on every screen.

   Network: the room creator's browser runs DoodleHost (authoritative) and talks to every player
   (DoodleClient, including the creator's own) through the shared relay. Drawings travel as
   compressed WebP data URLs under the relay's 64 KB message limit.

   Late students: with enough time left they get a turn at once, else from the next step (or the next
   round, while the stories are being shown). While everybody writes, they write a story of their own;
   later they get a copy of a story in progress and take it somewhere else, so nobody loses a turn or a
   drawing and all the stories have the same steps. The teacher can make the stories longer on the way
   and, at the end, play another round with everybody who is in the room; the album keeps all of them. */
import { cleanAv } from '@/features/games/pet';
import { Away, nameKey } from '@/components/doodlelab/seat';
import { Relay, type Envelope, type NetStatus } from '@/lib/relay';
import { route } from './route';

export type Kind = 'write' | 'draw' | 'describe';
export interface Item { kind: Kind; by: string; v: string | null }
/** `from`: this story is a copy of another one (`root`) that a late student continued from that step on. */
export interface Chain { owner: string; items: Item[]; from?: number; root?: number; guest?: string }
export interface LobbyP { peer: string; name: string; av: number }

export const SPEEDS = { slow: { write: 90, draw: 150, describe: 80 }, normal: { write: 70, draw: 110, describe: 60 }, fast: { write: 45, draw: 75, describe: 40 } } as const;
export type Speed = keyof typeof SPEEDS;
export const MAX_DRAWING = { side: 720, bytes: 46_000 };
export const TEXT_MAX = 120;
const GRACE_MS = 4000;
export const MIN_STEPS = 2, MAX_STEPS = 10;
const MAX_CREW = 40;
/** A late student gets a turn in the step being played if this share of its time is still left. */
const ENOUGH = 0.45;

export const kindOf = (s: number): Kind => (s === 0 ? 'write' : s % 2 ? 'draw' : 'describe');

/* ------------------------------------------------------------------ host */
export class DoodleHost {
  relay: Relay;
  code: string;
  phase: 'lobby' | 'play' | 'reveal' | 'end' = 'lobby';
  lobby = new Map<string, LobbyP>();
  order: string[] = [];
  chains: Chain[] = [];
  step = 0;
  steps = 0;
  speed: Speed = 'normal';
  maxSteps = 6;
  endsAt = 0;
  /** Reveal cursor: chain, item. */
  rc = 0; ri = -1;
  /** Rounds of this game so far, and the stories of the ones before. */
  round = 0; told = 0;
  /** Story of each player (by their place in `order`) in this step. */
  private hands: number[] = [];
  /** Somebody joined with the stories under way: from then on `route` shares them out. */
  private mixed = false;
  private away = new Away((id) => this.relay.send({ k: 'hey', all: this.phase === 'lobby' }, id), (id) => { this.gone.add(id); this.checkStep(); this.bump(); });
  /** Somebody came in with the game started (`now`: they already have a turn). */
  onLate: ((p: { name: string; av: number; now: boolean }) => void) | null = null;
  private done = new Set<string>();
  private gone = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<() => void>();
  private off: () => void;

  constructor(code: string) {
    this.code = code;
    this.relay = new Relay(code, 'host-' + code, 'host');
    this.off = this.relay.on((e) => this.onMsg(e));
  }
  subscribe(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private bump() { this.listeners.forEach((f) => f()); }
  close() { if (this.timer) clearTimeout(this.timer); this.away.clear(); this.off(); this.relay.close(); }

  private lobbyMsg() { return { k: 'lobby', players: [...this.lobby.values()].map((p) => [p.peer, p.name, p.av]), phase: this.phase, order: this.order, done: [...this.done] }; }
  /** In the room now. */
  get crew() { return [...this.lobby.values()].filter((p) => !this.gone.has(p.peer)); }

  private onMsg(env: Envelope) {
    const d = env.d, peer = env.f;
    if (peer === '_sys') {
      if (d?.type === 'peer-leave') {
        if (!this.lobby.has(d.id)) return;
        if (this.phase === 'lobby') { this.lobby.delete(d.id); this.relay.send(this.lobbyMsg()); this.relay.send({ k: 'hey', all: true }, d.id); }
        else this.away.drop(d.id);
        this.bump();
      }
      return;
    }
    if (!d || typeof d !== 'object') return;
    this.away.back(peer);
    this.gone.delete(peer);
    switch (d.k) {
      case 'watch': this.relay.send(this.lobbyMsg(), peer); if (this.phase !== 'play') this.sendShow(peer); break;
      case 'hello': {
        const name = String(d.name ?? '').trim().slice(0, 20) || 'Player';
        const av = cleanAv(d.av);
        if (this.phase !== 'lobby' && !this.lobby.has(peer)) {
          // the name of somebody who dropped: is it them again? Their phone asks
          const old = [...this.lobby.values()].find((x) => (this.gone.has(x.peer) || this.away.has(x.peer)) && nameKey(x.name) === nameKey(name));
          if (old && d.as === undefined) { if (this.away.has(old.peer)) this.away.drop(old.peer); /* time to answer */ this.relay.send({ k: 'same', name: old.name, av: old.av }, peer); return; }
          if (old && d.as === true) this.moveSeat(old.peer, peer);
        }
        if (this.phase === 'lobby') {
          if (this.lobby.size >= MAX_CREW && !this.lobby.has(peer)) { this.relay.send({ k: 'full' }, peer); return; }
          this.lobby.set(peer, { peer, name, av });
          this.relay.send(this.lobbyMsg());
        } else {
          const fresh = !this.lobby.has(peer);
          if (fresh && this.lobby.size >= MAX_CREW) { this.relay.send({ k: 'full' }, peer); return; }
          this.lobby.set(peer, { peer, name, av });
          // a newcomer plays now if there is time for it; a reconnect gets the current step again
          const seated = fresh && this.phase === 'play' && this.endsAt - Date.now() >= SPEEDS[this.speed][kindOf(this.step)] * 1000 * ENOUGH;
          if (seated) this.hands.push(this.seat(peer));
          if (fresh) this.relay.send(this.lobbyMsg()); else this.relay.send(this.lobbyMsg(), peer);
          if (this.phase === 'play') { if (this.order.includes(peer)) this.sendTask(peer); }
          else this.sendShow(peer);
          if (fresh) this.onLate?.({ name, av, now: seated });
        }
        this.bump();
        break;
      }
      case 'sub': {
        if (this.phase !== 'play' || Number(d.s) !== this.step) return;
        const pi = this.order.indexOf(peer);
        if (pi < 0) return;
        const c = this.hands[pi]!;
        const kind = kindOf(this.step);
        let v: string | null = typeof d.v === 'string' ? d.v : null;
        if (v && kind === 'draw' && !/^data:image\/(webp|png|jpeg);base64,/.test(v)) v = null;
        if (v && kind !== 'draw') v = v.replace(/\s+/g, ' ').trim().slice(0, TEXT_MAX) || null;
        this.chains[c].items[this.step] = { kind, by: peer, v };
        this.done.add(peer);
        this.sendProgress();
        this.checkStep();
        this.bump();
        break;
      }
      case 'edit': {
        // the player reopened their answer to change it: the step waits for them again
        if (this.phase !== 'play' || Number(d.s) !== this.step || !this.order.includes(peer) || !this.done.delete(peer)) return;
        this.sendProgress();
        this.bump();
        break;
      }
    }
  }

  /** Shares the stories out for this step: each one visits a different player every time. */
  private deal() {
    const n = this.order.length, s = this.step;
    this.hands = this.mixed ? route(this.order, this.chains.map((c) => c.items.slice(0, s).map((it) => it.by)), s) : this.order.map((_, pi) => (((pi - s) % n) + n) % n);
  }
  /** A place for a late student. Returns their story: a new one while everybody writes; later, a copy of the
      story in progress that has been copied the least. */
  private seat(peer: string) {
    const s = this.step, guest = this.name(peer);
    if (s === 0) this.chains.push({ owner: peer, items: [] });
    else {
      const copies = (i: number) => this.chains.filter((c) => c.root === i).length;
      const from = this.chains.map((c, i) => ({ c, i })).filter(({ c }) => c.root === undefined)
        .sort((a, b) => copies(a.i) - copies(b.i) || Number(!a.c.items[s - 1]?.v) - Number(!b.c.items[s - 1]?.v))[0]!;
      this.chains.push({ owner: from.c.owner, items: from.c.items.slice(0, s), from: s, root: from.i, guest });
      this.mixed = true;
    }
    this.order.push(peer);
    return this.chains.length - 1;
  }
  /** The same student on another phone or browser: their place in the game goes with them. */
  private moveSeat(from: string, to: string) {
    this.away.back(from); this.gone.delete(from);
    this.lobby = new Map([...this.lobby].map(([k, p]) => (k === from ? [to, { ...p, peer: to }] : [k, p])));
    this.order = this.order.map((p) => (p === from ? to : p));
    if (this.done.delete(from)) this.done.add(to);
    for (const c of this.chains) { if (c.owner === from) c.owner = to; for (const it of c.items) if (it?.by === from) it.by = to; }
    this.relay.send(this.lobbyMsg());
  }
  private sendProgress() { this.relay.send({ k: 'prog', done: [...this.done] }); }
  name(peer: string) { return this.lobby.get(peer)?.name ?? '?'; }

  start(speed: Speed, maxSteps: number) {
    if (this.phase !== 'lobby' || this.lobby.size < 2) return;
    this.speed = speed;
    this.maxSteps = maxSteps;
    this.round = 0; this.told = 0;
    this.open();
  }
  /** At the end: another round of new stories with everybody who is in the room now. */
  another() {
    if (this.phase !== 'end' || this.crew.length < 2) return;
    this.told += this.chains.length;
    this.round++;
    for (const p of this.gone) this.lobby.delete(p);
    this.gone.clear();
    this.open();
  }
  private open() {
    this.order = this.crew.map((p) => p.peer);
    this.steps = Math.max(MIN_STEPS, Math.min(this.order.length, this.maxSteps));
    this.chains = this.order.map((p) => ({ owner: p, items: [] }));
    this.mixed = false;
    this.done.clear();
    this.phase = 'play';
    this.relay.send({ k: 'start', order: this.order, steps: this.steps, keep: this.round > 0 });
    this.relay.send(this.lobbyMsg());
    this.beginStep(0);
  }
  /** Longer (or shorter) stories with the game on: never fewer steps than the one being played. */
  addSteps(n: number) {
    if (this.phase !== 'play') return;
    this.steps = Math.max(MIN_STEPS, this.step + 1, Math.min(MAX_STEPS, this.steps + n));
    this.relay.send({ k: 'steps', steps: this.steps });
    this.bump();
  }

  private beginStep(s: number) {
    this.step = s;
    this.done.clear();
    const late = this.crew.filter((p) => !this.order.includes(p.peer));
    late.forEach((p) => this.seat(p.peer));
    if (late.length) this.relay.send(this.lobbyMsg());
    this.deal();
    const secs = SPEEDS[this.speed][kindOf(s)];
    this.endsAt = Date.now() + secs * 1000;
    for (const p of this.order) this.sendTask(p);
    this.sendProgress();
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.timeUp(), secs * 1000);
    this.bump();
  }

  private sendTask(peer: string) {
    const pi = this.order.indexOf(peer);
    const c = this.hands[pi]!;
    const prev = this.step > 0 ? this.chains[c].items[this.step - 1] : null;
    this.relay.send({ k: 'task', s: this.step, steps: this.steps, kind: kindOf(this.step), left: Math.max(0, this.endsAt - Date.now()), prompt: prev?.v ?? null, done: this.done.has(peer) }, peer);
  }

  private timeUp() {
    // ask everyone still working to hand in what they have, then close the step
    this.relay.send({ k: 'due', s: this.step });
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.closeStep(), GRACE_MS);
  }

  private checkStep() {
    if (this.phase !== 'play') return;
    if (this.order.every((p) => this.done.has(p) || this.gone.has(p))) this.closeStep();
  }

  private closeStep() {
    if (this.phase !== 'play') return;
    if (this.timer) clearTimeout(this.timer);
    const kind = kindOf(this.step);
    this.order.forEach((p, pi) => {
      const c = this.hands[pi]!;
      if (!this.chains[c].items[this.step]) this.chains[c].items[this.step] = { kind, by: p, v: null };
    });
    if (this.step + 1 < this.steps) this.beginStep(this.step + 1);
    else { this.gather(); this.phase = 'reveal'; this.rc = 0; this.ri = -1; this.relay.send(this.lobbyMsg()); this.next(); }
  }

  /* ---------------------------------------------------------------- reveal */
  /** The stories in the order they are shown: each copy right after the one it comes from. */
  private gather() {
    if (!this.mixed) return;
    const all = this.chains, roots = all.map((c, i) => ({ c, i })).filter(({ c }) => c.root === undefined);
    this.chains = roots.flatMap(({ c, i }) => [c, ...all.filter((x) => x.root === i)]);
    this.mixed = false;
  }
  /** Show the next item of the album on every screen. */
  next() {
    if (this.phase !== 'reveal') return;
    const ch = this.chains[this.rc];
    if (this.ri + 1 < ch.items.length) this.ri++;
    else if (this.rc + 1 < this.chains.length) { this.rc++; this.ri = this.chains[this.rc]!.from ?? 0; }
    else { this.phase = 'end'; }
    this.sendShow();
    this.bump();
  }

  private sendShow(to?: string) {
    if (this.phase === 'end') { this.relay.send({ k: 'end' }, to); return; }
    if (this.phase !== 'reveal' || this.ri < 0) return;
    const ch = this.chains[this.rc], n = this.told + this.chains.length;
    const owner = ch.guest ? `${this.name(ch.owner)} + ${ch.guest}` : this.name(ch.owner);
    const page = (i: number) => { const it = ch.items[i]; return { c: this.told + this.rc, n, i, of: ch.items.length, r: this.round, owner, by: this.name(it.by), byAv: this.lobby.get(it.by)?.av ?? 0, kind: it.kind, v: it.v }; };
    // a copied story opens where it goes its own way; the steps before travel first, for the album
    if (this.ri === ch.from) for (let i = 0; i < this.ri; i++) this.relay.send({ k: 'past', ...page(i) }, to);
    this.relay.send({ k: 'show', ...page(this.ri) }, to);
  }

  /** Back to the lobby with the same players (play again). */
  again() {
    this.phase = 'lobby';
    this.chains = [];
    this.order = [];
    this.round = 0; this.told = 0; this.mixed = false;
    for (const p of this.lobby.keys()) if (this.away.has(p)) this.gone.add(p);
    this.away.clear();
    for (const p of this.gone) this.lobby.delete(p);
    this.gone.clear();
    this.relay.send(this.lobbyMsg());
    this.bump();
  }
}

/* ---------------------------------------------------------------- client */
export interface Task { s: number; steps: number; kind: Kind; endsAt: number; prompt: string | null; done: boolean }
/** `c` counts the stories of the whole game and `r` is their round (0, 1…). */
export interface Shown { c: number; n: number; i: number; of: number; r?: number; owner: string; by: string; byAv: number; kind: Kind; v: string | null }

export class DoodleClient {
  relay: Relay;
  peer: string;
  name: string;
  av: number;
  net: NetStatus = 'connecting';
  phase: 'connecting' | 'lobby' | 'play' | 'reveal' | 'end' | 'full' = 'connecting';
  players: LobbyP[] = [];
  order: string[] = [];
  task: Task | null = null;
  progress: string[] = [];
  /** The album so far, as shown (kept to scroll back at the end). */
  album: Shown[] = [];
  /** Somebody with my name dropped from this game: the host asks if it was me. */
  same: { name: string; av: number } | null = null;
  /** Set by the screen: hand in whatever is there now (called on time-out). */
  flush: (() => void) | null = null;
  private listeners = new Set<() => void>();
  private offs: (() => void)[] = [];

  /** Projector only: receives the broadcasts but does not play. */
  watch: boolean;

  constructor(code: string, peer: string, name: string, av: number, watch = false) {
    this.peer = peer; this.name = name; this.av = av; this.watch = watch;
    this.relay = new Relay(code, peer, 'player');
    this.offs.push(this.relay.on((e) => this.onMsg(e)));
    this.offs.push(this.relay.onStatus((s) => { const was = this.net; this.net = s; if (s === 'open' && was !== 'open') this.hello(); this.bump(); }));
  }
  subscribe(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private bump() { this.listeners.forEach((f) => f()); }
  close() { this.offs.forEach((f) => f()); this.relay.close(); }
  hello(as?: boolean) { this.relay.send(this.watch ? { k: 'watch' } : { k: 'hello', name: this.name, av: this.av, ...(as === undefined ? {} : { as }) }, 'host'); }
  /** The answer to `same`: take that place, or join as somebody new. */
  answer(me: boolean) { this.same = null; this.hello(me); this.bump(); }
  /** Joined late and still without a turn. */
  get queued() { return !this.watch && this.phase === 'play' && !this.task && this.order.length > 0 && !this.order.includes(this.peer); }
  setAvatar(av: number) { this.av = av; this.hello(); this.bump(); }

  submit(v: string | null) {
    if (!this.task || this.task.done) return;
    this.task = { ...this.task, done: true };
    this.relay.send({ k: 'sub', s: this.task.s, v }, 'host');
    this.bump();
  }

  /** Reopen the answer already handed in (only while the step is still open). */
  edit() {
    if (!this.task || !this.task.done || this.task.endsAt - Date.now() < 1500) return;
    this.task = { ...this.task, done: false };
    this.relay.send({ k: 'edit', s: this.task.s }, 'host');
    this.bump();
  }

  private onMsg(env: Envelope) {
    const d = env.d;
    if (env.f === '_sys') { if (d?.type === 'peer-join' && d.role === 'host') this.hello(); return; }
    if (!d || typeof d !== 'object') return;
    switch (d.k) {
      case 'lobby':
        this.players = (d.players as [string, string, number][]).map(([peer, name, av]) => ({ peer, name, av }));
        if (Array.isArray(d.order)) this.order = d.order;
        if (Array.isArray(d.done)) this.progress = d.done;
        if (d.phase === 'lobby') { this.phase = 'lobby'; this.task = null; this.album = []; }
        else if (this.phase === 'connecting') this.phase = d.phase === 'play' ? 'play' : d.phase;
        break;
      case 'full': this.phase = 'full'; break;
      case 'start': this.order = d.order; if (!d.keep) this.album = []; this.task = null; this.progress = []; this.phase = 'play'; break;
      case 'steps': if (this.task) this.task = { ...this.task, steps: d.steps }; break;
      case 'same': this.same = { name: String(d.name ?? ''), av: cleanAv(d.av) }; break;
      case 'hey': if (d.all) this.hello(); else this.relay.send({ k: 'here' }, 'host'); return;
      case 'task':
        this.phase = 'play';
        this.task = { s: d.s, steps: d.steps, kind: d.kind, endsAt: Date.now() + d.left, prompt: d.prompt, done: !!d.done };
        break;
      case 'prog': this.progress = d.done; break;
      case 'due': if (this.task && this.task.s === d.s && !this.task.done) this.flush?.(); break;
      case 'past': case 'show': {
        const s = d as Shown;
        if (!this.album.some((a) => a.c === s.c && a.i === s.i)) this.album.push(s);
        if (d.k === 'past') return; // the screen changes with the step that follows
        this.phase = 'reveal';
        break;
      }
      case 'end': this.phase = 'end'; break;
    }
    this.bump();
  }
}

/** Sentence ideas for "Give me an idea" (own, simple classroom-friendly English). */
export const IDEAS: Record<'easy' | 'mid' | 'hard', string[]> = {
  easy: [
    'A cat is sleeping on a red car.', 'My teacher has a big green umbrella.', 'Two dogs are eating pizza.', 'A boy is flying a yellow kite.',
    'The sun is wearing sunglasses.', 'A fish is reading a book.', 'My grandma is riding a bike.', 'There is a monkey in the kitchen.',
    'A girl is singing in the rain.', 'The elephant is very small.', 'A robot is drinking coffee.', 'Three birds are on a bus.',
  ],
  mid: [
    'A chef is cooking spaghetti on the moon.', 'The students are dancing because there is no homework.', 'A dinosaur is waiting for the bus in Medellín.',
    'My best friend lost his shoes at the beach.', 'A giraffe is trying to take a selfie.', 'The football player scored a goal with his head.',
    'A ghost is afraid of a small mouse.', 'Somebody stole the last piece of cake!', 'The superhero forgot his cape at home.', 'A penguin is selling ice cream in the desert.',
  ],
  hard: [
    'If I had wings, I would fly to school every morning.', 'The detective has just found a clue under the sofa.', 'Although it was raining, the band kept playing.',
    'A pirate who is scared of water is looking for treasure.', 'By the time we arrived, the party had already finished.', 'The teacher was surprised when the robot passed the exam.',
    'A tired astronaut is being chased by a friendly alien.', 'The city has been covered in chocolate since yesterday.',
  ],
};
