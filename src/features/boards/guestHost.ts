/*
 * Live board — guest QR (no account).
 *
 * The normal QR opens /board/:id, which needs an account in the class (Supabase RPCs check it).
 * The guest QR opens /board-guest/:code instead: the phone joins a room on the same live-game
 * relay as English Racers (relay/ on Cloudflare, `@/lib/relay`), never Supabase. The teacher's
 * open board is the host of that room:
 *
 *   teacher → guests  the board (a sanitized copy, in chunks: the relay drops messages > 64 KB),
 *                     small copies of the drawings, answers to the guests' posts
 *   guests → teacher  hello (nickname), new card, edit / move / delete one of their own cards
 *
 * The teacher's browser writes the guests' cards to Supabase with its own session (see
 * `guestText` in lib/boards: the nickname rides in front of the text), so guests never touch the
 * database. That means guest mode works only while the teacher has the board open.
 */
import { Relay, makeCode, type Envelope, type NetStatus } from '@/lib/relay';
import {
  CARD_COLORS,
  CARD_SHAPES,
  CANVAS_H,
  CANVAS_W,
  MAX_GUEST_TEXT,
  cleanGuestName,
  guestTag,
  type BoardBundle,
  type CardColor,
  type CardDraft,
  type CardPatch,
  type CardShape,
  type LiveCard,
} from '@/lib/boards';

/** What a guest's phone receives: the board as a student with names as the board allows. */
export interface GuestSnap {
  bundle: BoardBundle;
  /** The class code, so the sign-up invitation can bring the guest into the class. */
  classCode: string | null;
  /** Guests connected now. */
  guests: number;
}

export const MAX_GUESTS = 60;
/** Cards one guest may post in a session. */
export const GUEST_CARDS = 20;
/** Seconds between two posts of one guest. */
const POST_GAP_MS = 2500;
const CHUNK = 40_000;
/** Drawings are sent smaller (the relay's limit is 64 KB a message). */
const IMG_MAX = 56_000;
const SEND_MS = 80;
const SNAP_THROTTLE_MS = 350;

type Wire = { k: string; [x: string]: unknown };

/* --------------------------------------------------------- room code ---- */
const codeKey = (boardId: string) => `ecyr-board-guest:${boardId}`;

/** The guest room of a board: the same code after a reload, so phones reconnect by themselves. */
export function guestRoomCode(boardId: string): string {
  try {
    const saved = localStorage.getItem(codeKey(boardId));
    if (saved && /^[A-Z0-9]{4,8}$/.test(saved)) return saved;
    const code = makeCode();
    localStorage.setItem(codeKey(boardId), code);
    return code;
  } catch {
    return makeCode();
  }
}

/** Is the guest QR on for this board (on this device)? */
export function guestModeSaved(boardId: string): boolean {
  try {
    return localStorage.getItem(codeKey(boardId) + ':on') === '1';
  } catch {
    return false;
  }
}
export function saveGuestMode(boardId: string, on: boolean) {
  try {
    if (on) localStorage.setItem(codeKey(boardId) + ':on', '1');
    else localStorage.removeItem(codeKey(boardId) + ':on');
  } catch {
    /* private mode */
  }
}

export function guestJoinUrl(code: string, boardId: string) {
  return `${location.origin}/board-guest/${code}?b=${encodeURIComponent(boardId)}`;
}

/* -------------------------------------------------------- sanitizing ---- */
/** The board as a guest may see it: no ids, no likes of the teacher, names only when shown. */
export function guestView(bundle: BoardBundle): BoardBundle {
  const names = bundle.board.show_names;
  return {
    role: 'student',
    v2: bundle.v2,
    authors: bundle.authors,
    board: { ...bundle.board, members: null, member_count: null },
    cards: bundle.cards
      .filter((c) => !c.pending)
      .map(
        (c): LiveCard => ({
          ...c,
          author_id: null,
          liked: false,
          mine: false,
          pending: undefined,
          author_name: c.by_teacher ? null : names ? c.author_name : null,
          guest: names ? (c.guest ?? null) : null,
          guest_tag: c.guest_tag ?? null,
        }),
      ),
    links: bundle.links.map((l) => ({ ...l, mine: false, pending: undefined })),
  };
}

const isColor = (c: unknown): c is CardColor => (CARD_COLORS as readonly string[]).includes(String(c));
const isShape = (s: unknown): s is CardShape => (CARD_SHAPES as readonly string[]).includes(String(s));
const clampNum = (v: unknown, lo: number, hi: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : null;
};
const cleanText = (t: unknown) =>
  String(t ?? '')
    .replace(/[\u2063\u2064]/g, '')
    .slice(0, MAX_GUEST_TEXT);

/** Re-encodes a drawing small enough for one relay message (null = could not). */
async function shrink(url: string): Promise<string | null> {
  if (url.length <= IMG_MAX) return url;
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(url)) return null;
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    for (const [side, type, q] of [
      [640, 'image/webp', 0.8],
      [520, 'image/webp', 0.72],
      [420, 'image/jpeg', 0.7],
      [320, 'image/jpeg', 0.6],
    ] as const) {
      const k = Math.min(1, side / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round((img.naturalWidth || side) * k));
      cv.height = Math.max(1, Math.round((img.naturalHeight || side) * k));
      const ctx = cv.getContext('2d');
      if (!ctx) return null;
      ctx.imageSmoothingQuality = 'high';
      // Drawings are made on white: keep it so the JPEG step does not turn it black.
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      const out = cv.toDataURL(type, q);
      if (out.length <= IMG_MAX && out.startsWith('data:image/')) return out;
    }
  } catch {
    /* a drawing that cannot be decoded stays a placeholder */
  }
  return null;
}

/* ------------------------------------------------------------- teacher ---- */
export interface GuestInfo {
  peer: string;
  tag: string;
  name: string;
  online: boolean;
  posts: number;
  lastPost: number;
}

export interface GuestHostHooks {
  /** The board now (null while it loads). */
  bundle: () => BoardBundle | null;
  images: () => Record<string, { rev: string; url: string }>;
  classCode: () => string | null;
  /** Writes a guest's new card (with the mark); resolves to its id. */
  add: (guest: GuestInfo, d: CardDraft) => Promise<string | undefined>;
  patch: (cardId: string, guest: GuestInfo, p: CardPatch) => Promise<unknown>;
  remove: (cardId: string) => Promise<unknown>;
}

type Out = { key?: string; to?: string; d: Wire };

export class GuestHost {
  readonly code: string;
  readonly relay: Relay;
  net: NetStatus = 'connecting';
  guests = new Map<string, GuestInfo>();
  private hooks: GuestHostHooks;
  private queue: Out[] = [];
  private pump: ReturnType<typeof setInterval>;
  private snapTimer: ReturnType<typeof setTimeout> | null = null;
  private lastSnap = 0;
  private snapVer = 0;
  /** Small copies of the drawings: card id → { rev, url | null }. */
  private small = new Map<string, { rev: string; url: string | null }>();
  private shrinking = new Set<string>();
  private listeners = new Set<() => void>();
  private offs: (() => void)[] = [];

  constructor(code: string, hooks: GuestHostHooks) {
    this.code = code;
    this.hooks = hooks;
    this.relay = new Relay(code, 'host-' + code, 'host');
    this.offs.push(this.relay.on((e) => this.onMsg(e)));
    this.offs.push(
      this.relay.onStatus((s) => {
        const was = this.net;
        this.net = s;
        // (Re)connected: ask the phones already in the room to say hello again.
        if (s === 'open' && was !== 'open') {
          this.queue.push({ key: 'who', d: { k: 'who' } });
          this.update(true);
        }
        this.bump();
      }),
    );
    this.pump = setInterval(() => this.flush(), SEND_MS);
  }

  subscribe(f: () => void) {
    this.listeners.add(f);
    return () => {
      this.listeners.delete(f);
    };
  }
  private bump() {
    this.listeners.forEach((f) => f());
  }
  get online() {
    return [...this.guests.values()].filter((g) => g.online).length;
  }

  /** Tells the guests that guest access is over, then leaves the room. */
  close(tellGuests = true) {
    if (tellGuests && this.net === 'open') this.relay.send({ k: 'off' });
    clearInterval(this.pump);
    if (this.snapTimer) clearTimeout(this.snapTimer);
    this.offs.forEach((f) => f());
    // Give the last message a moment to leave before the socket closes.
    setTimeout(() => this.relay.close(), tellGuests ? 250 : 0);
  }

  /** The board changed: send it to the guests (throttled). */
  update(now = false) {
    if (now) {
      if (this.snapTimer) clearTimeout(this.snapTimer);
      this.snapTimer = null;
      this.sendSnap();
      return;
    }
    if (this.snapTimer) return;
    const wait = Math.max(0, SNAP_THROTTLE_MS - (Date.now() - this.lastSnap));
    this.snapTimer = setTimeout(() => {
      this.snapTimer = null;
      this.sendSnap();
    }, wait);
  }

  private enqueue(o: Out) {
    if (o.key) this.queue = this.queue.filter((q) => q.key !== o.key);
    this.queue.push(o);
  }

  private flush() {
    if (this.net !== 'open') return;
    // ~12 messages a second: well under the relay's 30/s per socket.
    const o = this.queue.shift();
    if (o) this.relay.send(o.d, o.to);
  }

  private sendSnap(to?: string) {
    const b = this.hooks.bundle();
    if (!b) return;
    this.lastSnap = Date.now();
    const snap: GuestSnap = { bundle: guestView(b), classCode: this.hooks.classCode(), guests: this.online };
    const json = JSON.stringify(snap);
    const v = ++this.snapVer;
    const n = Math.max(1, Math.ceil(json.length / CHUNK));
    for (let i = 0; i < n; i++) {
      this.enqueue({ key: `snap:${to ?? '*'}:${i}`, to, d: { k: 'snap', v, i, n, p: json.slice(i * CHUNK, (i + 1) * CHUNK) } });
    }
    this.syncImages(b, to);
  }

  /** Sends the drawings the guests do not have yet (or that changed). */
  private syncImages(b: BoardBundle, to?: string) {
    const imgs = this.hooks.images();
    for (const c of b.cards) {
      if (!c.has_image || c.pending) continue;
      const full = imgs[c.id];
      if (!full) continue;
      const have = this.small.get(c.id);
      if (have && have.rev === c.rev) {
        if (to && have.url) this.enqueue({ key: `img:${to}:${c.id}`, to, d: { k: 'img', id: c.id, rev: c.rev, url: have.url } });
        continue;
      }
      const job = c.id + c.rev;
      if (this.shrinking.has(job)) continue;
      this.shrinking.add(job);
      void shrink(full.url).then((url) => {
        this.shrinking.delete(job);
        this.small.set(c.id, { rev: c.rev, url });
        if (url) this.enqueue({ key: `img:*:${c.id}`, d: { k: 'img', id: c.id, rev: c.rev, url } });
      });
    }
  }

  private reply(peer: string, d: Wire) {
    this.enqueue({ to: peer, d });
  }

  private onMsg(e: Envelope) {
    const peer = e.f;
    const d = e.d as Wire | undefined;
    if (peer === '_sys') {
      const s = e.d as { type?: string; id?: string };
      if (s?.type === 'peer-leave' && s.id) {
        const g = this.guests.get(s.id);
        if (g) {
          g.online = false;
          this.bump();
          this.update();
        }
      }
      return;
    }
    if (!d || typeof d.k !== 'string' || peer.startsWith('host-')) return;
    const g = this.guests.get(peer);

    if (d.k === 'hi') {
      const name = cleanGuestName(d.name);
      if (!name) return;
      if (!g && this.guests.size >= MAX_GUESTS) {
        this.reply(peer, { k: 'full' });
        return;
      }
      this.guests.set(peer, { peer, tag: guestTag(peer), name, online: true, posts: g?.posts ?? 0, lastPost: g?.lastPost ?? 0 });
      this.bump();
      this.sendSnap(peer);
      this.update();
      return;
    }
    if (!g) {
      // A phone the host does not know (the teacher reloaded): ask it to say hello.
      this.reply(peer, { k: 'who' });
      return;
    }
    g.online = true;
    const nonce = String(d.nonce ?? '').slice(0, 20);
    const b = this.hooks.bundle();
    const fail = (msg: string) => this.reply(peer, { k: 'res', nonce, ok: false, msg });
    if (!b) return fail('The board is loading. Try again.');
    if (b.board.closed_at) return fail('The board is closed.');
    if (b.board.locked) return fail('The teacher locked the board.');

    if (d.k === 'add') {
      const raw = (d.d ?? {}) as Record<string, unknown>;
      const text = cleanText(raw.text);
      if (!text.trim()) return fail('Write something first.');
      if (g.posts >= GUEST_CARDS) return fail(`Guests can post up to ${GUEST_CARDS} cards. Create a free account to post more.`);
      if (Date.now() - g.lastPost < POST_GAP_MS) return fail('Wait a moment before posting again.');
      if (b.cards.length >= 400) return fail('The board is full (400 cards).');
      g.posts++;
      g.lastPost = Date.now();
      const col = clampNum(raw.col, 0, Math.max(0, b.board.columns.length - 1)) ?? 0;
      const draft: CardDraft = {
        text,
        color: isColor(raw.color) ? raw.color : 'yellow',
        col: b.board.layout === 'columns' ? col : 0,
        shape: b.v2 && isShape(raw.shape) ? raw.shape : undefined,
      };
      void this.hooks.add(g, draft).then((id) => {
        if (id) this.reply(peer, { k: 'res', nonce, ok: true, id });
        else {
          g.posts = Math.max(0, g.posts - 1);
          fail('Could not post. Try again.');
        }
        this.bump();
      });
      return;
    }

    if (d.k === 'edit' || d.k === 'del') {
      const card = b.cards.find((c) => c.id === String(d.card ?? ''));
      if (!card || card.guest_tag !== g.tag) return fail('You can only change your own cards.');
      if (d.k === 'del') {
        void this.hooks.remove(card.id).then(() => this.reply(peer, { k: 'res', nonce, ok: true }));
        return;
      }
      const raw = (d.p ?? {}) as Record<string, unknown>;
      const p: CardPatch = {};
      if ('text' in raw) {
        const text = cleanText(raw.text);
        if (!text.trim()) return fail('Write something first.');
        p.text = text;
      }
      if (isColor(raw.color)) p.color = raw.color;
      if ('x' in raw && 'y' in raw) {
        const x = clampNum(raw.x, 0, CANVAS_W), y = clampNum(raw.y, 0, CANVAS_H);
        if (x !== null && y !== null) Object.assign(p, { x, y });
      }
      if ('col' in raw && b.board.layout === 'columns') {
        const col = clampNum(raw.col, 0, Math.max(0, b.board.columns.length - 1));
        if (col !== null) p.col = col;
      }
      if (!Object.keys(p).length) return;
      void this.hooks.patch(card.id, g, p).then(() => this.reply(peer, { k: 'res', nonce, ok: true }));
    }
  }
}

/* --------------------------------------------------------------- guest ---- */
const PEER_KEY = 'ecyr-guest-peer';
const NAME_KEY = 'ecyr-guest-name';

/** This device's guest id (kept, so a reload keeps the guest's own cards theirs). */
export function guestPeer(): string {
  try {
    const saved = localStorage.getItem(PEER_KEY);
    if (saved && /^[\w-]{8,40}$/.test(saved)) return saved;
    const b = new Uint8Array(9);
    crypto.getRandomValues(b);
    const id = 'g' + Array.from(b, (x) => x.toString(36).padStart(2, '0')).join('').slice(0, 13);
    localStorage.setItem(PEER_KEY, id);
    return id;
  } catch {
    return 'g' + Math.random().toString(36).slice(2, 14);
  }
}
export function savedGuestName(): string {
  try {
    return cleanGuestName(localStorage.getItem(NAME_KEY) ?? '');
  } catch {
    return '';
  }
}
export function saveGuestName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, cleanGuestName(name));
  } catch {
    /* private mode */
  }
}

export type GuestStatus = 'joining' | 'waiting' | 'on' | 'off' | 'full';

/** A guest's phone: the board as the teacher's screen sends it. */
export class GuestClient {
  readonly relay: Relay;
  readonly peer: string;
  readonly tag: string;
  readonly name: string;
  net: NetStatus = 'connecting';
  status: GuestStatus = 'joining';
  snap: GuestSnap | null = null;
  images: Record<string, { rev: string; url: string }> = {};
  private parts = new Map<number, { n: number; got: Map<number, string> }>();
  private pending = new Map<string, (r: { ok: boolean; id?: string; msg?: string }) => void>();
  private listeners = new Set<() => void>();
  private offs: (() => void)[] = [];
  private waitTimer: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;

  constructor(code: string, name: string) {
    this.peer = guestPeer();
    this.tag = guestTag(this.peer);
    this.name = cleanGuestName(name) || 'Guest';
    this.relay = new Relay(code, this.peer, 'player');
    this.offs.push(this.relay.on((e) => this.onMsg(e)));
    this.offs.push(
      this.relay.onStatus((s) => {
        const was = this.net;
        this.net = s;
        if (s === 'open' && was !== 'open') this.hello();
        this.bump();
      }),
    );
  }

  subscribe(f: () => void) {
    this.listeners.add(f);
    return () => {
      this.listeners.delete(f);
    };
  }
  private bump() {
    this.listeners.forEach((f) => f());
  }
  close() {
    if (this.waitTimer) clearTimeout(this.waitTimer);
    this.offs.forEach((f) => f());
    this.relay.close();
    this.pending.forEach((r) => r({ ok: false, msg: 'Disconnected.' }));
    this.pending.clear();
  }

  private hello() {
    this.relay.send({ k: 'hi', name: this.name }, 'host');
    // Nobody answered: the teacher's board is not open (or guest access is off).
    if (this.waitTimer) clearTimeout(this.waitTimer);
    this.waitTimer = setTimeout(() => {
      if (!this.snap && this.status === 'joining') {
        this.status = 'waiting';
        this.bump();
      }
    }, 6000);
  }

  /** Sends a request to the teacher's board and waits for its answer. */
  private ask(d: Wire): Promise<{ ok: boolean; id?: string; msg?: string }> {
    const nonce = `${Date.now().toString(36)}${(this.seq++).toString(36)}`;
    return new Promise((resolve) => {
      if (this.status !== 'on') return resolve({ ok: false, msg: 'The board is not connected.' });
      const t = setTimeout(() => {
        this.pending.delete(nonce);
        resolve({ ok: false, msg: 'No answer from the board. Try again.' });
      }, 10_000);
      this.pending.set(nonce, (r) => {
        clearTimeout(t);
        resolve(r);
      });
      this.relay.send({ ...d, nonce }, 'host');
    });
  }

  add(d: CardDraft) {
    return this.ask({ k: 'add', d: { text: d.text, color: d.color, col: d.col ?? 0, shape: d.shape } });
  }
  edit(card: string, p: CardPatch) {
    const keep: Record<string, unknown> = {};
    for (const k of ['text', 'color', 'x', 'y', 'col'] as const) if (p[k] !== undefined) keep[k] = p[k];
    return this.ask({ k: 'edit', card, p: keep });
  }
  remove(card: string) {
    return this.ask({ k: 'del', card });
  }

  private onMsg(e: Envelope) {
    const d = e.d as Wire | undefined;
    if (e.f === '_sys') {
      const s = e.d as { type?: string; role?: string };
      // The teacher's board (re)joined the room: say hello so it sends the board.
      if (s?.type === 'peer-join' && s.role === 'host') this.hello();
      // The teacher's board left (closed the tab, reload, lost Wi-Fi): wait for it to come back.
      if (s?.type === 'peer-leave' && s.role === 'host' && this.status === 'on') {
        this.status = 'waiting';
        this.bump();
      }
      return;
    }
    if (!e.f.startsWith('host-') || !d || typeof d.k !== 'string') return;
    switch (d.k) {
      case 'who':
        this.hello();
        break;
      case 'snap': {
        const v = Number(d.v), i = Number(d.i), n = Number(d.n);
        if (!Number.isInteger(v) || !Number.isInteger(i) || !Number.isInteger(n) || n < 1 || n > 40 || i < 0 || i >= n) return;
        const part = this.parts.get(v) ?? { n, got: new Map<number, string>() };
        part.got.set(i, String(d.p ?? ''));
        this.parts.set(v, part);
        if (part.got.size < part.n) return;
        let json = '';
        for (let k = 0; k < part.n; k++) json += part.got.get(k) ?? '';
        // Drop this and any older, unfinished versions.
        for (const key of [...this.parts.keys()]) if (key <= v) this.parts.delete(key);
        try {
          const snap = JSON.parse(json) as GuestSnap;
          if (!snap?.bundle?.board) return;
          snap.bundle.cards = snap.bundle.cards.map((c) => ({ ...c, mine: !!c.guest_tag && c.guest_tag === this.tag }));
          this.snap = snap;
          this.status = 'on';
          this.bump();
        } catch {
          /* a broken snapshot: the next one fixes it */
        }
        break;
      }
      case 'img': {
        const id = String(d.id ?? ''), rev = String(d.rev ?? ''), url = String(d.url ?? '');
        if (!id || !/^data:image\/(png|jpeg|webp);base64,/.test(url)) return;
        this.images = { ...this.images, [id]: { rev, url } };
        this.bump();
        break;
      }
      case 'res': {
        const r = this.pending.get(String(d.nonce ?? ''));
        if (r) {
          this.pending.delete(String(d.nonce ?? ''));
          r({ ok: !!d.ok, id: d.id ? String(d.id) : undefined, msg: d.msg ? String(d.msg) : undefined });
        }
        break;
      }
      case 'off':
        this.status = 'off';
        this.bump();
        break;
      case 'full':
        this.status = 'full';
        this.bump();
        break;
    }
  }
}
