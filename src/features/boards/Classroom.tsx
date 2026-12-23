/* Live board — the teacher's classroom tools (timer, name wheel, quick poll) and what the
   students' screens show of them. State and transport: useClassroom.ts / classroom.ts. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChartColumnBig, Check, ChevronDown, ChevronUp, Eye, EyeOff, Lock, Minus, Plus, RotateCcw, Settings2, Shuffle, Timer as TimerIcon, Users, X } from 'lucide-react';
import { Spinner } from '@/components/ui/Misc';
import { cn } from '@/lib/cn';
import { HEX, useNow } from '@/features/screen/util';
import type { BoardBundle } from '@/lib/boards';
import { POLL_MAX_OPTIONS, POLL_OPT_MAX, POLL_Q_MAX, type PollState } from './classroom';
import type { RoomHost, RoomLink } from './useClassroom';

// The classroom screen's own widgets, loaded the first time the teacher opens one.
const TimerWidget = lazy(() => import('@/features/screen/widgets/Timer'));
const WheelWidget = lazy(() => import('@/features/screen/widgets/Random'));

export type ToolKind = 'timer' | 'wheel' | 'poll';
export type OpenTools = Record<ToolKind, boolean>;
export const NO_TOOLS: OpenTools = { timer: false, wheel: false, poll: false };

const TOOLS: { kind: ToolKind; label: string; hint: string; color: string; ink: string; Icon: typeof TimerIcon }[] = [
  { kind: 'timer', label: 'Timer', hint: 'Timer: the students see it on their phones too', color: 'var(--orange)', ink: 'text-ink-orange', Icon: TimerIcon },
  { kind: 'wheel', label: 'Name wheel', hint: 'Name wheel: picks a student at random', color: 'var(--pink)', ink: 'text-ink-pink', Icon: Shuffle },
  { kind: 'poll', label: 'Quick poll', hint: 'Quick poll: the class votes from their phones', color: 'var(--green)', ink: 'text-ink-green', Icon: ChartColumnBig },
];

/* ------------------------------------------------------------ the dock ---- */
/** The teacher's second pill on the right edge, under the translator and the Verb Lab. */
export function ClassroomDock({ open, toggle, presenting, live }: { open: OpenTools; toggle: (k: ToolKind) => void; presenting?: boolean; live: { poll: boolean; timer: boolean } }) {
  const size = presenting ? 'h-12 w-12' : 'h-10 w-10 sm:h-11 sm:w-11';
  const icon = presenting ? 24 : 21;
  return (
    <motion.div
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28, delay: 0.05 }}
      role="toolbar"
      aria-label="Classroom tools"
      className="material-strong shadow-float border-separator flex flex-col gap-1 rounded-full border p-1"
    >
      {TOOLS.map((t) => {
        const on = open[t.kind];
        const dot = (t.kind === 'poll' && live.poll) || (t.kind === 'timer' && live.timer);
        return (
          <button
            key={t.kind}
            type="button"
            onClick={() => toggle(t.kind)}
            aria-pressed={on}
            aria-label={t.label}
            title={t.hint}
            className={cn(
              'relative inline-flex items-center justify-center rounded-full transition-[transform,background-color] hover:bg-fill-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)] active:scale-90',
              size,
              t.ink,
            )}
            style={on ? { background: `color-mix(in srgb, ${t.color} 17%, transparent)` } : undefined}
          >
            <t.Icon size={icon} strokeWidth={2.1} />
            {dot && <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full ring-2 ring-[var(--card)]" style={{ background: t.color }} aria-hidden />}
          </button>
        );
      })}
    </motion.div>
  );
}

/* ------------------------------------------------------ floating panel ---- */
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
const GAP = 8;
const rectKey = (k: ToolKind) => `ecyr-board-panel:${k}`;

function defaultRect(k: ToolKind): Rect {
  const W = typeof window === 'undefined' ? 1200 : window.innerWidth;
  const H = typeof window === 'undefined' ? 800 : window.innerHeight;
  const base: Record<ToolKind, Rect> = {
    timer: { x: 24, y: 84, w: 340, h: 320 },
    wheel: { x: 24, y: 84 + 340, w: 360, h: 420 },
    poll: { x: W - 80 - 400, y: 84, w: 400, h: 460 },
  };
  const r = base[k];
  return clamp({ ...r, y: Math.min(r.y, H - r.h - GAP) }, { w: 280, h: 220 });
}

function clamp(r: Rect, min: { w: number; h: number }): Rect {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const w = Math.max(Math.min(min.w, W - GAP * 2), Math.min(r.w, W - GAP * 2));
  const h = Math.max(Math.min(min.h, H - GAP * 2), Math.min(r.h, H - GAP * 2));
  return { w, h, x: Math.round(Math.min(Math.max(GAP, r.x), W - w - GAP)), y: Math.round(Math.min(Math.max(GAP, r.y), H - h - GAP)) };
}

function loadRect(k: ToolKind): Rect {
  try {
    const r = JSON.parse(localStorage.getItem(rectKey(k)) ?? 'null') as Rect | null;
    if (r && [r.x, r.y, r.w, r.h].every((n) => typeof n === 'number' && Number.isFinite(n))) return clamp(r, { w: 280, h: 220 });
  } catch {
    /* default place */
  }
  return defaultRect(k);
}

/**
 * A card that floats over the board, as on the classroom screen: drag it by its title bar,
 * resize it by the corner, fold it to its title. It stays where the teacher left it.
 */
function FloatPanel({
  kind,
  z,
  onFront,
  onClose,
  actions,
  children,
  minW = 280,
  minH = 220,
  keepMounted,
  reveal,
  onFold,
}: {
  kind: ToolKind;
  z: number;
  onFront: () => void;
  onClose: () => void;
  actions?: ReactNode;
  children: ReactNode;
  minW?: number;
  minH?: number;
  /** Folding only hides the tool, so it keeps working (a countdown still ends and rings). */
  keepMounted?: boolean;
  /** Unfolds the panel when it turns true. */
  reveal?: boolean;
  onFold?: (folded: boolean) => void;
}) {
  const tool = TOOLS.find((t) => t.kind === kind)!;
  const [rect, setRect] = useState<Rect>(() => loadRect(kind));
  const [folded, setFolded] = useState(false);
  const drag = useRef<{ px: number; py: number; r: Rect; mode: 'move' | 'size' } | null>(null);
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    if (reveal) setFolded(false);
  }, [reveal]);
  useEffect(() => onFold?.(folded), [folded, onFold]);

  useEffect(() => {
    const onResize = () => setRect((r) => clamp(r, { w: minW, h: minH }));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [minW, minH]);

  const down = (e: RPointerEvent<HTMLElement>, mode: 'move' | 'size') => {
    if (e.button !== 0) return;
    if (mode === 'move' && (e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, r: rect, mode };
    setDragging(true);
  };
  const move = (e: RPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    setRect(clamp(d.mode === 'move' ? { ...d.r, x: d.r.x + dx, y: d.r.y + dy } : { ...d.r, w: Math.max(minW, d.r.w + dx), h: Math.max(minH, d.r.h + dy) }, { w: minW, h: minH }));
  };
  const up = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    setRect((r) => {
      try {
        localStorage.setItem(rectKey(kind), JSON.stringify(r));
      } catch {
        /* private mode */
      }
      return r;
    });
  };

  return (
    <motion.section
      aria-label={tool.label}
      data-board-panel={kind}
      onPointerDownCapture={onFront}
      initial={{ opacity: 0, scale: 0.92, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, y: 6 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className="bg-card text-label fixed flex flex-col overflow-hidden rounded-[20px] shadow-[0_22px_60px_-16px_rgb(0_0_0/0.5),0_0_0_0.5px_rgb(0_0_0/0.1)]"
      style={{ left: rect.x, top: rect.y, width: rect.w, height: folded ? 48 : rect.h, zIndex: 40 + z }}
    >
      <header
        onPointerDown={(e) => down(e, 'move')}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDoubleClick={(e) => !(e.target as HTMLElement).closest('button') && setFolded((f) => !f)}
        className={cn('flex h-12 shrink-0 touch-none items-center gap-2 pr-1.5 pl-3 select-none', dragging ? 'cursor-grabbing' : 'cursor-grab', !folded && 'hairline-b')}
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] text-white" style={{ background: tool.color }}>
          <tool.Icon size={16} strokeWidth={2.4} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{tool.label}</span>
        {!folded && actions}
        <button type="button" aria-label={folded ? 'Unfold' : 'Fold'} onClick={() => setFolded((f) => !f)} className="text-label-2 hover:bg-fill-2 grid h-8 w-8 place-items-center rounded-full">
          {folded ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
        </button>
        <button type="button" aria-label={`Close ${tool.label}`} onClick={onClose} className="text-label-2 hover:text-ink-red grid h-8 w-8 place-items-center rounded-full hover:bg-[color-mix(in_srgb,var(--red)_14%,transparent)]">
          <X size={18} />
        </button>
      </header>
      {(!folded || keepMounted) && (
        <div className="relative min-h-0 flex-1" hidden={folded}>
          <Suspense
            fallback={
              <div className="grid h-full place-items-center">
                <Spinner className="h-6 w-6" />
              </div>
            }
          >
            {children}
          </Suspense>
        </div>
      )}
      {!folded && (
        <div onPointerDown={(e) => down(e, 'size')} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-hidden className="absolute right-0 bottom-0 h-6 w-6 cursor-nwse-resize touch-none" title="Resize">
          <svg viewBox="0 0 24 24" className="text-label-3 absolute right-1 bottom-1 h-3.5 w-3.5">
            <path d="M20 8 8 20M20 14l-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </motion.section>
  );
}

function HeadBtn({ label, onClick, active, children }: { label: string; onClick: () => void; active?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn('grid h-8 w-8 place-items-center rounded-full transition-colors', active ? 'bg-label text-bg' : 'text-label-2 hover:bg-fill-2')}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------ teacher panels ---- */
/** The names on the board (students and guests who posted), for the wheel. */
export function boardNames(bundle: BoardBundle): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of bundle.cards) {
    const n = (c.guest ?? (c.by_teacher ? null : c.author_name))?.trim();
    if (n && !seen.has(n.toLowerCase())) {
      seen.add(n.toLowerCase());
      out.push(n);
    }
  }
  return out;
}

export function ClassroomPanels({ host, open, setOpen, names }: { host: RoomHost; open: OpenTools; setOpen: (k: ToolKind, v: boolean) => void; names: string[] }) {
  const [order, setOrder] = useState<ToolKind[]>(['timer', 'wheel', 'poll']);
  // The panel touched last takes the space bar (start / pause, spin) until the teacher touches the board.
  const [active, setActive] = useState<ToolKind | null>(null);
  const front = (k: ToolKind) => {
    setActive(k);
    setOrder((o) => (o[o.length - 1] === k ? o : [...o.filter((x) => x !== k), k]));
  };
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement | null)?.closest?.('[data-board-panel]')) setActive(null);
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, []);
  const top = active;
  const [timerEdit, setTimerEdit] = useState(false);
  const [timerFolded, setTimerFolded] = useState(false);
  const [wheelEdit, setWheelEdit] = useState(false);

  // The students' phones show the timer only while its panel is open.
  const { setTimerOn } = host;
  useEffect(() => setTimerOn(open.timer), [open.timer, setTimerOn]);

  return (
    <AnimatePresence>
      {open.timer && (
        <FloatPanel
          key="timer"
          kind="timer"
          z={order.indexOf('timer')}
          onFront={() => front('timer')}
          onClose={() => setOpen('timer', false)}
          minH={260}
          keepMounted
          reveal={host.timer.done === true}
          onFold={setTimerFolded}
          actions={
            <HeadBtn label="Timer settings" active={timerEdit} onClick={() => setTimerEdit((v) => !v)}>
              <Settings2 size={17} />
            </HeadBtn>
          }
        >
          <TimerWidget id="board-timer" data={host.timer} set={host.setTimer} focused={top === 'timer' && !timerEdit && !timerFolded} editing={timerEdit} setEditing={setTimerEdit} />
        </FloatPanel>
      )}
      {open.wheel && (
        <FloatPanel
          key="wheel"
          kind="wheel"
          z={order.indexOf('wheel')}
          onFront={() => front('wheel')}
          onClose={() => setOpen('wheel', false)}
          minH={300}
          actions={
            <>
              {names.length > 1 && (
                <HeadBtn
                  label={`Use the ${names.length} names on this board`}
                  onClick={() => {
                    host.setWheel({ mode: 'name', source: 'custom', custom: names.join('\n'), removed: [] });
                    setWheelEdit(false);
                  }}
                >
                  <Users size={17} />
                </HeadBtn>
              )}
              <HeadBtn label="Wheel settings" active={wheelEdit} onClick={() => setWheelEdit((v) => !v)}>
                <Settings2 size={17} />
              </HeadBtn>
            </>
          }
        >
          <WheelWidget id="board-wheel" data={host.wheel} set={host.setWheel} focused={top === 'wheel' && !wheelEdit} editing={wheelEdit} setEditing={setWheelEdit} />
        </FloatPanel>
      )}
      {open.poll && (
        <FloatPanel key="poll" kind="poll" z={order.indexOf('poll')} onFront={() => front('poll')} onClose={() => setOpen('poll', false)} minW={300} minH={320}>
          <PollPanel host={host} />
        </FloatPanel>
      )}
    </AnimatePresence>
  );
}

/* ---------------------------------------------------------- quick poll ---- */
const PRESETS: { label: string; opts: string[] }[] = [
  { label: 'Yes / No', opts: ['Yes', 'No'] },
  { label: 'Yes / No / Not sure', opts: ['Yes', 'No', 'Not sure'] },
  { label: 'True / False', opts: ['True', 'False'] },
  { label: 'A B C D', opts: ['A', 'B', 'C', 'D'] },
  { label: 'Easy / OK / Hard', opts: ['Easy', 'OK', 'Hard'] },
];

const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

/** One option's bar (teacher panel and students' results). */
function Bar({ i, label, count, total, lead, big, mine }: { i: number; label: string; count: number; total: number; lead: boolean; big?: boolean; mine?: boolean }) {
  const p = pct(count, total);
  const color = HEX[i % HEX.length]!;
  return (
    <div className={cn('bg-fill-2 relative overflow-hidden rounded-[14px]', big ? 'h-12' : 'h-11')}>
      <motion.div
        className="absolute inset-y-0 left-0 rounded-[14px]"
        style={{ background: `color-mix(in srgb, ${color} ${lead ? 88 : 62}%, transparent)` }}
        initial={false}
        animate={{ width: `${Math.max(p, count ? 4 : 0)}%` }}
        transition={{ type: 'spring', stiffness: 160, damping: 24 }}
      />
      <div className="relative flex h-full items-center gap-2 px-3.5">
        <span className={cn('min-w-0 flex-1 truncate font-semibold', big ? 'text-[17px]' : 'text-[15px]')}>
          {mine && <Check size={16} strokeWidth={3} className="mr-1 inline -translate-y-px" />}
          {label}
        </span>
        <span className="text-[14px] font-bold tabular-nums">
          {count} <span className="text-label-2 font-semibold">· {p}%</span>
        </span>
      </div>
    </div>
  );
}

function PollPanel({ host }: { host: RoomHost }) {
  const poll = host.poll;
  const [q, setQ] = useState('');
  const [opts, setOpts] = useState<string[]>(['Yes', 'No']);
  const clean = opts.map((o) => o.trim()).filter(Boolean);
  const canLaunch = clean.length >= 2;

  if (poll) {
    const total = poll.counts.reduce((a, b) => a + b, 0);
    const max = Math.max(...poll.counts);
    return (
      <div className="flex h-full flex-col gap-3 overflow-y-auto p-4">
        <div className="flex items-start gap-2">
          <p className="font-rounded min-w-0 flex-1 text-[19px] leading-snug font-bold break-words">{poll.q || 'Quick poll'}</p>
          <span
            className={cn('mt-0.5 shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold', poll.open ? 'text-ink-green bg-[color-mix(in_srgb,var(--green)_16%,transparent)]' : 'text-label-2 bg-fill-2')}
          >
            {poll.open ? 'Voting' : 'Closed'}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {poll.options.map((o, i) => (
            <Bar key={i} i={i} label={o} count={poll.counts[i] ?? 0} total={total} lead={total > 0 && poll.counts[i] === max} />
          ))}
        </div>
        <p className="text-label-2 text-center text-[14px] font-medium">
          {total === 1 ? '1 vote' : `${total} votes`}
          {poll.show ? ' · the class sees the results' : ' · only you see the results'}
        </p>
        <div className="mt-auto flex flex-wrap justify-center gap-2">
          <PollBtn onClick={() => host.patchPoll({ show: !poll.show })} tone={poll.show ? 'var(--label)' : 'var(--blue)'}>
            {poll.show ? <EyeOff size={17} /> : <Eye size={17} />} {poll.show ? 'Hide results' : 'Show results'}
          </PollBtn>
          <PollBtn onClick={() => host.patchPoll({ open: !poll.open })} tone={poll.open ? 'var(--orange)' : 'var(--green)'}>
            {poll.open ? <Lock size={17} /> : <ChartColumnBig size={17} />} {poll.open ? 'Close voting' : 'Reopen'}
          </PollBtn>
          <PollBtn onClick={() => host.endPoll()} tone="var(--label)">
            <RotateCcw size={17} /> New poll
          </PollBtn>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-label-2 text-[12px] font-semibold tracking-wide uppercase">Question</span>
        <textarea
          value={q}
          onChange={(e) => setQ(e.target.value.slice(0, POLL_Q_MAX))}
          rows={2}
          placeholder="Ask the class something…"
          className="bg-fill-2 placeholder:text-label-3 w-full resize-none rounded-[12px] px-3 py-2.5 text-[16px] outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--green)_45%,transparent)]"
        />
      </label>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => {
          const on = p.opts.join('|') === opts.join('|');
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => setOpts(p.opts)}
              className={cn('h-8 rounded-full px-3 text-[13px] font-semibold transition-colors', on ? 'bg-label text-bg' : 'bg-fill-2 hover:bg-fill')}
            >
              {p.label}
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-label-2 text-[12px] font-semibold tracking-wide uppercase">Answers</span>
        {opts.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: HEX[i % HEX.length] }} aria-hidden />
            <input
              value={o}
              onChange={(e) => setOpts((cur) => cur.map((x, j) => (j === i ? e.target.value.slice(0, POLL_OPT_MAX) : x)))}
              placeholder={`Answer ${i + 1}`}
              aria-label={`Answer ${i + 1}`}
              className="bg-fill-2 placeholder:text-label-3 min-w-0 flex-1 rounded-[10px] px-3 py-2 text-[15px] outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--green)_45%,transparent)]"
            />
            <button
              type="button"
              aria-label={`Remove answer ${i + 1}`}
              disabled={opts.length <= 2}
              onClick={() => setOpts((cur) => cur.filter((_, j) => j !== i))}
              className="text-label-2 hover:bg-fill-2 grid h-8 w-8 shrink-0 place-items-center rounded-full disabled:opacity-30"
            >
              <Minus size={16} />
            </button>
          </div>
        ))}
        {opts.length < POLL_MAX_OPTIONS && (
          <button type="button" onClick={() => setOpts((cur) => [...cur, ''])} className="text-ink-green hover:bg-fill-2 inline-flex h-9 items-center gap-1.5 self-start rounded-full px-3 text-[14px] font-semibold">
            <Plus size={16} /> Add an answer
          </button>
        )}
      </div>
      <button
        type="button"
        disabled={!canLaunch}
        onClick={() => host.launch(q.trim(), clean.slice(0, POLL_MAX_OPTIONS))}
        className="mt-auto inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--green)] px-5 text-[16px] font-bold text-white transition-[transform,opacity] active:scale-95 disabled:opacity-40"
      >
        <ChartColumnBig size={19} /> Launch the poll
      </button>
    </div>
  );
}

function PollBtn({ onClick, tone, children }: { onClick: () => void; tone: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition-transform active:scale-95"
      style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, color: `color-mix(in srgb, ${tone} 75%, var(--label))` }}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------- the students' side ---- */
const mmss = (ms: number) => {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** What a student (or guest) sees of the teacher's tools: the timer, the poll and the wheel's pick. */
export function StudentRoom({ link, me }: { link: RoomLink; me: string | null }) {
  const s = link.state;
  return (
    <>
      <AnimatePresence>{s?.timer && <TimerPill key="timer" t={s.timer} at={link.at} />}</AnimatePresence>
      <AnimatePresence>{s?.poll && <StudentPoll key={s.poll.id} poll={s.poll} mine={link.mine} onVote={(c) => link.vote(s.poll!.id, c)} />}</AnimatePresence>
      <PickToast pick={s?.pick ?? null} me={me} />
    </>
  );
}

function TimerPill({ t, at }: { t: NonNullable<RoomLink['state']>['timer'] & object; at: number }) {
  const now = useNow(t.running, 250);
  const left = t.running ? Math.max(0, t.left - Math.max(0, now - at)) : t.left;
  const over = t.done || (t.running && left <= 0);
  const frac = t.total ? left / (t.total * 1000) : 0;
  const tone = over || frac < 0.1 ? 'var(--red)' : frac < 0.25 ? 'var(--orange)' : 'var(--blue)';
  return (
    <motion.div
      role="timer"
      aria-live="off"
      aria-label={over ? 'Time is up' : `Time left ${mmss(left)}`}
      initial={{ opacity: 0, y: -12, x: '-50%' }}
      animate={{ opacity: 1, y: 0, x: '-50%' }}
      exit={{ opacity: 0, y: -12, x: '-50%' }}
      className={cn('material-strong shadow-float border-separator fixed top-[64px] left-1/2 z-[30] flex items-center gap-2 rounded-full border py-1.5 pr-4 pl-2', over && 'animate-pulse')}
    >
      <span className="grid h-8 w-8 place-items-center rounded-full text-white" style={{ background: tone }}>
        <TimerIcon size={17} strokeWidth={2.4} />
      </span>
      <span className="font-rounded text-[20px] font-bold tabular-nums" style={{ color: over ? 'var(--red)' : undefined }}>
        {over ? 'Time’s up!' : mmss(left)}
      </span>
      {!t.running && !over && <span className="text-label-2 text-[13px] font-semibold">paused</span>}
    </motion.div>
  );
}

function StudentPoll({ poll, mine, onVote }: { poll: PollState; mine: number | null; onVote: (c: number) => void }) {
  const [folded, setFolded] = useState(false);
  const total = poll.counts.reduce((a, b) => a + b, 0);
  const max = Math.max(...poll.counts);
  // A poll that just opened (or closed, or showed its results) unfolds by itself.
  const sig = `${poll.open}|${poll.show}`;
  useEffect(() => setFolded(false), [sig]);

  if (folded)
    return (
      <motion.button
        type="button"
        onClick={() => setFolded(false)}
        initial={{ opacity: 0, y: 16, x: '-50%' }}
        animate={{ opacity: 1, y: 0, x: '-50%' }}
        exit={{ opacity: 0, y: 16, x: '-50%' }}
        className="material-strong shadow-float border-separator fixed bottom-[calc(max(env(safe-area-inset-bottom),20px)+84px)] left-1/2 z-[30] flex h-11 items-center gap-2 rounded-full border px-4 text-[15px] font-semibold sm:bottom-8"
      >
        <ChartColumnBig size={18} className="text-ink-green" />
        {mine === null && poll.open ? 'Vote in the poll' : 'Poll'}
        <ChevronUp size={18} className="text-label-2" />
      </motion.button>
    );

  return (
    <motion.section
      aria-label="Quick poll"
      initial={{ opacity: 0, y: 30, x: '-50%' }}
      animate={{ opacity: 1, y: 0, x: '-50%' }}
      exit={{ opacity: 0, y: 30, x: '-50%' }}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      className="bg-card text-label fixed bottom-[calc(max(env(safe-area-inset-bottom),20px)+84px)] left-1/2 z-[30] flex max-h-[60dvh] w-[min(92vw,420px)] flex-col overflow-hidden rounded-[22px] shadow-[0_22px_60px_-16px_rgb(0_0_0/0.5),0_0_0_0.5px_rgb(0_0_0/0.1)] sm:bottom-8"
    >
      <header className="hairline-b flex h-11 shrink-0 items-center gap-2 pr-1.5 pl-3.5">
        <ChartColumnBig size={18} className="text-ink-green" />
        <span className="flex-1 text-[14px] font-semibold">Quick poll</span>
        {!poll.open && <span className="text-label-2 text-[12px] font-semibold">Voting closed</span>}
        <button type="button" aria-label="Fold the poll" onClick={() => setFolded(true)} className="text-label-2 hover:bg-fill-2 grid h-8 w-8 place-items-center rounded-full">
          <ChevronDown size={18} />
        </button>
      </header>
      <div className="flex flex-col gap-2.5 overflow-y-auto p-4">
        {poll.q && <p className="font-rounded text-[19px] leading-snug font-bold break-words">{poll.q}</p>}
        {poll.show ? (
          poll.options.map((o, i) => (
            <button key={i} type="button" disabled={!poll.open} onClick={() => onVote(i)} className="text-left disabled:cursor-default" aria-pressed={mine === i}>
              <Bar i={i} label={o} count={poll.counts[i] ?? 0} total={total} lead={total > 0 && poll.counts[i] === max} big mine={mine === i} />
            </button>
          ))
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {poll.options.map((o, i) => {
              const on = mine === i;
              const color = HEX[i % HEX.length]!;
              return (
                <motion.button
                  key={i}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  disabled={!poll.open}
                  onClick={() => onVote(i)}
                  aria-pressed={on}
                  className={cn(
                    'flex min-h-14 items-center justify-center gap-1.5 rounded-[16px] px-3 py-2 text-center text-[17px] font-bold break-words transition-colors disabled:opacity-60',
                    poll.options.length % 2 === 1 && i === poll.options.length - 1 && 'col-span-2',
                  )}
                  style={on ? { background: color, color: '#fff' } : { background: `color-mix(in srgb, ${color} 14%, transparent)`, color: `color-mix(in srgb, ${color} 70%, var(--label))` }}
                >
                  {on && <Check size={18} strokeWidth={3} />}
                  {o}
                </motion.button>
              );
            })}
          </div>
        )}
        <p className="text-label-2 text-center text-[13px] font-medium">
          {!poll.open
            ? mine !== null
              ? 'Your vote counted. Voting is closed.'
              : 'Voting is closed.'
            : mine !== null
              ? 'Your vote is in. You can change it while the poll is open.'
              : 'Tap an answer to vote.'}
        </p>
      </div>
    </motion.section>
  );
}

function PickToast({ pick, me }: { pick: { name: string; at: number } | null; me: string | null }) {
  const [shown, setShown] = useState<{ name: string; at: number } | null>(null);
  const seen = useRef(0);
  useEffect(() => {
    if (!pick || pick.at === seen.current) return;
    seen.current = pick.at;
    setShown(pick);
    const t = window.setTimeout(() => setShown((s) => (s === pick ? null : s)), 5000);
    return () => window.clearTimeout(t);
  }, [pick]);
  const isMe = useMemo(() => !!shown && !!me && shown.name.trim().toLowerCase() === me.trim().toLowerCase(), [shown, me]);
  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          key={shown.at}
          role="status"
          initial={{ opacity: 0, scale: 0.7, x: '-50%' }}
          animate={{ opacity: 1, scale: 1, x: '-50%' }}
          exit={{ opacity: 0, scale: 0.9, x: '-50%' }}
          transition={{ type: 'spring', stiffness: 380, damping: 22 }}
          onClick={() => setShown(null)}
          className="bg-card fixed top-[120px] left-1/2 z-[31] flex max-w-[88vw] flex-col items-center gap-0.5 rounded-[24px] px-7 py-4 text-center shadow-[0_24px_70px_-14px_rgb(0_0_0/0.55)]"
        >
          <span className="text-ink-pink inline-flex items-center gap-1.5 text-[13px] font-bold tracking-wide uppercase">
            <Shuffle size={15} /> {isMe ? 'It’s your turn!' : 'The wheel picked'}
          </span>
          <span className="font-rounded text-[30px] leading-tight font-black break-words">{shown.name}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
