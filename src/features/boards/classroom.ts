/*
 * Live board — the teacher's classroom tools that reach the students' screens:
 * the quick poll, the timer and the name the wheel picked.
 *
 * No database: the teacher's open board holds the state and sends it to everyone.
 *   registered students  Supabase Realtime broadcast on `boardroom:<board id>` (like the
 *                        board's own "changed" ping; nothing is stored)
 *   guests (QR)          the live-game relay the guest room already uses (see guestHost.ts)
 * Students send their vote back the same way; the teacher's board counts one vote per person
 * (their account id, or the guest's tag) and sends the totals. If the teacher closes the board,
 * the poll ends with it, which is what a quick poll in class needs.
 */
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export const POLL_MAX_OPTIONS = 6;
export const POLL_Q_MAX = 140;
export const POLL_OPT_MAX = 40;

export interface PollState {
  id: string;
  q: string;
  options: string[];
  counts: number[];
  /** Students may vote (false once the teacher closes the vote). */
  open: boolean;
  /** Students see the bars. */
  show: boolean;
}

export interface TimerState {
  /** Milliseconds left when the message was sent. */
  left: number;
  total: number;
  running: boolean;
  done: boolean;
}

export interface PickState {
  name: string;
  at: number;
}

export interface RoomState {
  poll: PollState | null;
  timer: TimerState | null;
  pick: PickState | null;
}

export const EMPTY_ROOM: RoomState = { poll: null, timer: null, pick: null };
export const roomEmpty = (r: RoomState | null | undefined) => !r || (!r.poll && !r.timer && !r.pick);

/* -------------------------------------------------------------- checks ---- */
const str = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const num = (v: unknown, lo: number, hi: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;
};

/** A room state as it may arrive from the network (anything odd is dropped). */
export function cleanRoom(raw: unknown): RoomState {
  const r = (raw ?? {}) as Record<string, unknown>;
  let poll: PollState | null = null;
  const p = r.poll as Record<string, unknown> | null | undefined;
  if (p && typeof p === 'object') {
    const options = Array.isArray(p.options) ? p.options.slice(0, POLL_MAX_OPTIONS).map((o) => str(o, POLL_OPT_MAX)) : [];
    const counts = options.map((_, i) => Math.round(num(Array.isArray(p.counts) ? p.counts[i] : 0, 0, 10_000)));
    if (options.length >= 2) poll = { id: str(p.id, 24), q: str(p.q, POLL_Q_MAX), options, counts, open: !!p.open, show: !!p.show };
  }
  let timer: TimerState | null = null;
  const t = r.timer as Record<string, unknown> | null | undefined;
  if (t && typeof t === 'object') timer = { left: num(t.left, 0, 6_000_000), total: num(t.total, 0, 6000), running: !!t.running, done: !!t.done };
  let pick: PickState | null = null;
  const k = r.pick as Record<string, unknown> | null | undefined;
  if (k && typeof k === 'object' && str(k.name, 40)) pick = { name: str(k.name, 40), at: num(k.at, 0, 1e15) };
  return { poll, timer, pick };
}

/* -------------------------------------------------------- my own vote ---- */
const voteKey = (boardId: string) => `ecyr-board-vote:${boardId}`;
export function savedVote(boardId: string, pollId: string): number | null {
  try {
    const v = JSON.parse(localStorage.getItem(voteKey(boardId)) ?? 'null') as { p?: string; c?: number } | null;
    return v && v.p === pollId && Number.isInteger(v.c) ? v.c! : null;
  } catch {
    return null;
  }
}
export function saveVote(boardId: string, pollId: string, choice: number) {
  try {
    localStorage.setItem(voteKey(boardId), JSON.stringify({ p: pollId, c: choice }));
  } catch {
    /* private mode: the vote still counts, it is only forgotten after a reload */
  }
}

/* ---------------------------------------------------- Supabase channel ---- */
export interface RoomChannel {
  /** Teacher: send the state to everyone. */
  publish: (s: RoomState) => void;
  /** Student: send a vote. */
  vote: (pollId: string, choice: number) => void;
  close: () => void;
}

/**
 * The room channel of a board. The teacher answers every "hello" with the state; students
 * say hello when they join, so a phone that arrives late sees the poll that is on.
 */
export function joinRoomChannel(
  boardId: string,
  role: 'teacher' | 'student',
  on: { state?: (s: RoomState) => void; vote?: (voter: string, pollId: string, choice: number) => void; hello?: () => void },
  voter?: string,
): RoomChannel {
  if (!supabase) return { publish: () => {}, vote: () => {}, close: () => {} };
  const client = supabase;
  let ch: RealtimeChannel | null = null;
  let joined = false;
  let pending: RoomState | null = null;
  const send = (event: string, payload: Record<string, unknown>) => {
    if (joined && ch) void ch.send({ type: 'broadcast', event, payload }).catch(() => {});
  };
  try {
    ch = client.channel(`boardroom:${boardId}`, { config: { broadcast: { self: false } } });
    if (role === 'student') ch.on('broadcast', { event: 'state' }, (m) => on.state?.(cleanRoom((m.payload as { s?: unknown })?.s)));
    else {
      ch.on('broadcast', { event: 'hello' }, () => on.hello?.());
      ch.on('broadcast', { event: 'vote' }, (m) => {
        const p = (m.payload ?? {}) as { v?: unknown; p?: unknown; c?: unknown };
        const who = String(p.v ?? '').slice(0, 64);
        const c = Number(p.c);
        if (who && Number.isInteger(c) && c >= 0 && c < POLL_MAX_OPTIONS) on.vote?.(who, String(p.p ?? '').slice(0, 24), c);
      });
    }
    ch.subscribe((status) => {
      joined = status === 'SUBSCRIBED';
      if (!joined) return;
      if (role === 'student') send('hello', {});
      else if (pending) {
        send('state', { s: pending });
        pending = null;
      }
    });
  } catch {
    ch = null;
  }
  return {
    publish: (s) => {
      if (joined) send('state', { s });
      else pending = s;
    },
    vote: (pollId, choice) => send('vote', { v: voter ?? '', p: pollId, c: choice }),
    close: () => {
      if (ch) void client.removeChannel(ch).catch(() => {});
      ch = null;
      joined = false;
    },
  };
}

/** Short random id (polls). */
export const shortId = () => Math.random().toString(36).slice(2, 10);
