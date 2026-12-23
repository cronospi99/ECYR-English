import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { joinRoomChannel, cleanRoom, saveVote, savedVote, shortId, roomEmpty, type PickState, type PollState, type RoomChannel, type RoomState, type TimerState } from './classroom';

type Data = Record<string, unknown>;

interface Saved {
  poll: Omit<PollState, 'counts'> | null;
  votes: Record<string, number>;
  timer: Data;
  wheel: Data;
}

const roomKey = (boardId: string) => `ecyr-board-room:${boardId}`;
function load(boardId: string): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(roomKey(boardId)) ?? 'null') as Partial<Saved> | null;
    if (raw && typeof raw === 'object') return { poll: raw.poll ?? null, votes: raw.votes ?? {}, timer: raw.timer ?? {}, wheel: raw.wheel ?? {} };
  } catch {
    /* a broken copy starts fresh */
  }
  return { poll: null, votes: {}, timer: {}, wheel: {} };
}

/** The timer widget's data as the students' phones need it (null while it is not started). */
function timerOf(d: Data): TimerState | null {
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const total = num(d.total) ?? 300;
  const endAt = num(d.endAt);
  const running = endAt !== null;
  const left = running ? Math.max(0, endAt - Date.now()) : (num(d.left) ?? total * 1000);
  const done = !!d.done;
  // `span` differs after adding or taking time: then it is in use even if `left` matches the start.
  const idle = !running && !done && left === total * 1000 && (num(d.span) ?? total * 1000) === total * 1000;
  return idle ? null : { left, total, running, done };
}

const PICK_MS = 9000;
const RESEND_MS = 10_000;
/** After the tools are cleared, the empty state is repeated this many times, in case it got lost. */
const EMPTY_REPEATS = 3;
const THROTTLE_MS = 300;

/**
 * Teacher side of the classroom tools: holds the poll (with one vote per person), the timer and
 * the wheel, and sends their state to the registered students (Supabase broadcast). The board
 * also hands `room` to the guest room, which sends it to the guests.
 */
export function useRoomHost(boardId: string, enabled: boolean) {
  const [saved] = useState(() => load(boardId));
  const [poll, setPoll] = useState(saved.poll);
  const [votes, setVotes] = useState<Record<string, number>>(saved.votes);
  const [timer, setTimerData] = useState<Data>(saved.timer);
  const [wheel, setWheelData] = useState<Data>(saved.wheel);
  const [pick, setPick] = useState<PickState | null>(null);
  const [timerOn, setTimerOn] = useState(false);

  // Keep a copy, so a reload of the teacher's tab keeps the poll and its votes.
  useEffect(() => {
    if (!enabled) return;
    try {
      localStorage.setItem(roomKey(boardId), JSON.stringify({ poll, votes, timer, wheel } satisfies Saved));
    } catch {
      /* private mode */
    }
  }, [enabled, boardId, poll, votes, timer, wheel]);

  const counts = useMemo(() => {
    const c = (poll?.options ?? []).map(() => 0);
    for (const v of Object.values(votes)) if (v >= 0 && v < c.length) c[v]!++;
    return c;
  }, [poll, votes]);

  const timerState = timerOn ? timerOf(timer) : null;
  // The timer's shape changes only on start / pause / adjust; the seconds are worked out on each phone.
  const timerSig = timerState ? `${timerState.running}|${timerState.done}|${timerState.total}|${timer.endAt ?? ''}|${timer.left ?? ''}|${timer.span ?? ''}` : '';
  const room: RoomState = useMemo(
    () => ({ poll: poll ? { ...poll, counts } : null, timer: timerOn ? timerOf(timer) : null, pick }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [poll, counts, timerSig, pick, timerOn],
  );
  const roomRef = useRef(room);
  roomRef.current = room;

  const chan = useRef<RoomChannel | null>(null);
  const lastSent = useRef(0);
  const sendTimer = useRef<number | undefined>(undefined);
  const sentEmpty = useRef(true);
  const emptyRepeats = useRef(0);
  const send = useCallback(() => {
    window.clearTimeout(sendTimer.current);
    sendTimer.current = undefined;
    lastSent.current = Date.now();
    // Fresh "seconds left" at the moment of sending.
    const r = roomRef.current;
    chan.current?.publish(r.timer ? { ...r, timer: timerOf(timerRef.current) } : r);
    sentEmpty.current = roomEmpty(r);
    if (!sentEmpty.current) emptyRepeats.current = EMPTY_REPEATS;
  }, []);
  const timerRef = useRef(timer);
  timerRef.current = timer;

  useEffect(() => {
    if (!enabled || !boardId) return;
    const c = joinRoomChannel(boardId, 'teacher', {
      hello: () => send(),
      vote: (voter, pollId, choice) => vote(voter, pollId, choice),
    });
    chan.current = c;
    send();
    return () => {
      // Leaving the board: the students' poll and timer go away.
      c.publish({ poll: null, timer: null, pick: null });
      window.setTimeout(() => c.close(), 300);
      chan.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, boardId]);

  // Every change goes out (a burst of votes, at most ~3 times a second).
  useEffect(() => {
    if (!enabled) return;
    if (roomEmpty(room) && sentEmpty.current) return;
    const wait = Math.max(0, THROTTLE_MS - (Date.now() - lastSent.current));
    window.clearTimeout(sendTimer.current);
    sendTimer.current = window.setTimeout(send, wait);
  }, [enabled, room, send]);

  // And again now and then, in case a message got lost.
  useEffect(() => {
    if (!enabled) return;
    const t = window.setInterval(() => {
      if (!roomEmpty(roomRef.current)) send();
      else if (emptyRepeats.current > 0) {
        emptyRepeats.current--;
        send();
      }
    }, RESEND_MS);
    return () => window.clearInterval(t);
  }, [enabled, send]);

  // The wheel's pick shows on the phones for a few seconds.
  const lastWheel = useRef(wheel.last);
  useEffect(() => {
    const last = typeof wheel.last === 'string' ? wheel.last : null;
    if (last === lastWheel.current) return;
    lastWheel.current = last;
    if (!last || wheel.mode === 'number') return;
    setPick({ name: last, at: Date.now() });
  }, [wheel.last, wheel.mode]);
  useEffect(() => {
    if (!pick) return;
    const t = window.setTimeout(() => setPick((p) => (p === pick ? null : p)), PICK_MS);
    return () => window.clearTimeout(t);
  }, [pick]);

  const pollRef = useRef(poll);
  pollRef.current = poll;
  const vote = useCallback((voter: string, pollId: string, choice: number) => {
    const p = pollRef.current;
    if (!p || p.id !== pollId || !p.open || choice < 0 || choice >= p.options.length) return;
    setVotes((v) => (v[voter] === choice ? v : { ...v, [voter]: choice }));
  }, []);

  return {
    room,
    poll: room.poll,
    voters: Object.keys(votes).length,
    launch: (q: string, options: string[]) => {
      setVotes({});
      setPoll({ id: shortId(), q, options, open: true, show: false });
    },
    patchPoll: (p: Partial<Pick<PollState, 'open' | 'show'>>) => setPoll((cur) => (cur ? { ...cur, ...p } : cur)),
    endPoll: () => {
      setPoll(null);
      setVotes({});
    },
    vote,
    timer,
    setTimer: (d: Data) => setTimerData((cur) => ({ ...cur, ...d })),
    setTimerOn,
    wheel,
    setWheel: (d: Data) => setWheelData((cur) => ({ ...cur, ...d })),
  };
}

export type RoomHost = ReturnType<typeof useRoomHost>;

/** What a student's board needs: the state the teacher sends, and their vote. */
export interface RoomLink {
  state: RoomState | null;
  /** When the state arrived (the timer counts down from there). */
  at: number;
  vote: (pollId: string, choice: number) => void;
  mine: number | null;
}

/** Student side, registered students (Supabase broadcast). Guests get theirs from useGuestBoard. */
export function useRoomClient(boardId: string, enabled: boolean, voter: string | null): RoomLink {
  const [state, setState] = useState<{ s: RoomState | null; at: number }>({ s: null, at: 0 });
  const chan = useRef<RoomChannel | null>(null);
  useEffect(() => {
    if (!enabled || !boardId || !voter) return;
    const c = joinRoomChannel(boardId, 'student', { state: (s) => setState({ s: cleanRoom(s), at: Date.now() }) }, voter);
    chan.current = c;
    return () => {
      c.close();
      chan.current = null;
    };
  }, [enabled, boardId, voter]);
  return useVoteMemory(boardId, state.s, state.at, (p, c) => chan.current?.vote(p, c));
}

/** Guests: the state arrives through the guest room. */
export function useGuestRoom(boardId: string, room: { state: RoomState | null; vote: (p: string, c: number) => void } | undefined): RoomLink | null {
  const s = room?.state ?? null;
  const [at, setAt] = useState(0);
  useEffect(() => setAt(Date.now()), [s]);
  const link = useVoteMemory(boardId, s, at, (p, c) => room?.vote(p, c));
  return room ? link : null;
}

/** Keeps "my vote" for the poll that is on (also after a reload). */
function useVoteMemory(boardId: string, s: RoomState | null, at: number, send: (p: string, c: number) => void): RoomLink {
  const pollId = s?.poll?.id ?? '';
  const [mine, setMine] = useState<{ p: string; c: number | null }>({ p: '', c: null });
  useEffect(() => {
    if (pollId) setMine({ p: pollId, c: savedVote(boardId, pollId) });
  }, [boardId, pollId]);
  const sendRef = useRef(send);
  sendRef.current = send;
  // Say my saved vote again when the poll (re)appears: a reload of the teacher's board keeps it, but a lost message would not.
  useEffect(() => {
    if (pollId && s?.poll?.open) {
      const c = savedVote(boardId, pollId);
      if (c !== null) sendRef.current(pollId, c);
    }
  }, [boardId, pollId, s?.poll?.open]);
  const vote = useCallback(
    (p: string, c: number) => {
      saveVote(boardId, p, c);
      setMine({ p, c });
      sendRef.current(p, c);
    },
    [boardId],
  );
  return { state: s, at, vote, mine: mine.p === pollId ? mine.c : null };
}
