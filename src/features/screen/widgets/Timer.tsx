import { useCallback, useEffect, useRef, useState } from 'react';
import { BellOff, ChevronDown, ChevronUp, Pause, Play, RotateCcw, Palette, Bell, Volume2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { audio, useNow, useSpace, type WidgetProps } from '../util';
import { ALARM_SOUNDS, ALARM_VOLUMES, isStorySound, startAlarm, type AlarmSound, type AlarmVolume } from '../alarmSounds';
import { Act, Label, Panel, Pills } from './ui';
import { TIMER_CSS, TIMER_STYLES, TimerFace, type TimerStyle } from './timerFaces';

interface D {
  total: number; // seconds
  left: number; // ms remaining while paused
  endAt: number | null;
  /** Legacy flag (before styles existed): true = pie. */
  visual: boolean;
  done: boolean;
  style: TimerStyle;
  sound: AlarmSound;
  volume: AlarmVolume;
  /** Length (ms) the progress graphic measures against; grows when time is added. */
  span: number;
}

const PRESETS = [1, 3, 5, 10];
const MAX_MS = (99 * 60 + 59) * 1000;
/** Quick adjustments while the timer runs, is paused or has finished (seconds). */
const ADJUST: [number, string][] = [
  [-60, '−1′'],
  [-30, '−30″'],
  [30, '+30″'],
  [60, '+1′'],
  [300, '+5′'],
];
const RING_MS = 45_000;
/** A countdown that ended this recently still rings when the widget comes back (it was minimised or on another screen). */
export const LATE_RING_MS = 90_000;
const finite = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
/** Story timers come with their own sound; picking one switches the alarm to it. */
const THEME_SOUND: Partial<Record<TimerStyle, AlarmSound>> = { bomb: 'nuke', egg: 'sizzle', rocket: 'launch', balloon: 'pop', popcorn: 'popcorn' };

export default function Timer({ id, data, set, focused, editing, setEditing }: WidgetProps<D>) {
  // Saved data may be damaged or from an older version: anything odd falls back to a usable value.
  const total = Math.max(0, Math.min(MAX_MS / 1000, finite(data.total, 300)));
  const endAt = typeof data.endAt === 'number' && Number.isFinite(data.endAt) ? data.endAt : null;
  const running = endAt !== null;
  const now = useNow(running, 100);
  const left = Math.max(0, Math.min(MAX_MS, running ? endAt - now : finite(data.left, total * 1000)));
  const span = Math.max(1, finite(data.span, total * 1000));
  const idle = !running && !data.done && left === total * 1000 && span === total * 1000;
  const frac = total ? Math.min(1, left / span) : 0;
  const style: TimerStyle = TIMER_STYLES.find((t) => t.value === data.style)?.value ?? (data.visual ? 'pie' : 'ring');
  const sound = ALARM_SOUNDS.find((a) => a.value === data.sound)?.value ?? 'bell';
  const volume = ALARM_VOLUMES.find((a) => a.value === data.volume)?.value ?? 'max';
  const uid = `tm${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  // ── Alarm ────────────────────────────────────────────────
  const stopRef = useRef<(() => void) | null>(null);
  const ringTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [ringing, setRinging] = useState(false);
  const silence = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    clearTimeout(ringTimer.current);
    setRinging(false);
  }, []);
  const ring = useCallback(() => {
    stopRef.current?.();
    const stop = startAlarm(sound, volume, Infinity, () => {
      if (stopRef.current === stop) stopRef.current = null;
      setRinging(false);
    });
    stopRef.current = stop;
    setRinging(true);
    clearTimeout(ringTimer.current);
    ringTimer.current = setTimeout(() => setRinging(false), RING_MS);
  }, [sound, volume]);
  useEffect(() => silence, [silence]);
  useEffect(() => {
    if (!data.done) silence();
  }, [data.done, silence]);

  /* Rings only for a countdown that ended while this screen was open (not a stale one after a reload),
     even if a background tab noticed the end late, or the widget was not shown at that moment. */
  const mountedAt = useRef(Date.now());
  useEffect(() => {
    if (running && endAt <= now) {
      set({ endAt: null, left: 0, done: true });
      if (endAt > mountedAt.current || (endAt > performance.timeOrigin && Date.now() - endAt < LATE_RING_MS)) {
        setEditing(false); // the settings view has no Stop button
        ring();
      }
    }
  }, [running, endAt, now, set, ring, setEditing]);

  const start = () => {
    audio(); // unlock sound during the tap (iOS/Safari keep audio muted otherwise)
    if (left <= 0) return;
    set({ endAt: Date.now() + left, done: false, total, span });
  };
  const pause = () => set({ endAt: null, left });
  const reset = () => {
    silence();
    set({ endAt: null, left: total * 1000, total, done: false, span: undefined });
  };
  const toggle = () => (ringing ? silence() : running ? pause() : data.done ? reset() : start());
  useSpace(focused, toggle);

  /** Adds (or takes away) seconds from a running, paused or finished timer. */
  const adjust = (sec: number) => {
    audio();
    silence();
    const base = data.done ? 0 : left;
    const nl = Math.max(0, Math.min(MAX_MS, base + sec * 1000));
    const nspan = Math.max(data.done ? 0 : span, nl);
    if (nl <= 0) {
      set({ endAt: null, left: 0, done: true, span: nspan || span });
      ring();
      return;
    }
    // After "Time's up!", adding time keeps the class going straight away.
    if (running || data.done) set({ endAt: Date.now() + nl, done: false, span: nspan });
    else set({ left: nl, span: nspan });
  };

  const setTotal = (s: number) => {
    const v = Math.max(0, Math.min(99 * 60 + 59, s));
    set({ total: v, left: v * 1000, endAt: null, done: false, span: undefined });
  };

  const m = Math.floor(total / 60);
  const s = total % 60;
  // [value, step in seconds, max digit]
  const digits: [number, number, number][] = [
    [Math.floor(m / 10), 600, 9],
    [m % 10, 60, 9],
    [Math.floor(s / 10), 10, 5],
    [s % 10, 1, 9],
  ];
  const bump = (i: number, dir: 1 | -1) => {
    const [v, step, max] = digits[i]!;
    const nv = (v + dir + max + 1) % (max + 1);
    setTotal(total + (nv - v) * step);
  };

  const color = data.done ? 'var(--red)' : frac < 0.1 ? 'var(--red)' : frac < 0.25 ? 'var(--orange)' : 'var(--blue)';
  const warn = !data.done && (frac < 0.1 || left < 10_000);
  const styleLabel = TIMER_STYLES.find((t) => t.value === style)?.label ?? '';
  /** New style; a story style brings its sound, and leaving one goes back to the bell. */
  const pickStyle = (v: TimerStyle) => set({ style: v, sound: THEME_SOUND[v] ?? (isStorySound(sound) ? 'bell' : sound) });
  const cycleStyle = () => {
    const i = TIMER_STYLES.findIndex((t) => t.value === style);
    pickStyle(TIMER_STYLES[(i + 1) % TIMER_STYLES.length]!.value);
  };

  if (editing)
    return (
      <Panel>
        <style>{TIMER_CSS}</style>
        <Label>Timer style</Label>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2">
          {TIMER_STYLES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => pickStyle(t.value)}
              aria-pressed={style === t.value}
              className={cn('bg-fill-2 hover:bg-fill flex flex-col items-center gap-1 rounded-[14px] p-2 transition-colors', style === t.value && 'ring-2 ring-[var(--blue)]')}
            >
              <div className="pointer-events-none h-20 w-full [container-type:size]" aria-hidden>
                <TimerFace style={t.value} frac={0.62} left={125_000} running={false} done={false} warn={false} color="var(--blue)" uid={`${uid}pv${t.value}`} />
              </div>
              <span className="text-[13px] font-semibold">{t.label}</span>
            </button>
          ))}
        </div>
        <Label>Alarm sound</Label>
        <Pills value={sound} options={ALARM_SOUNDS} onChange={(v) => set({ sound: v })} />
        <Label>Volume</Label>
        <Pills value={volume} options={ALARM_VOLUMES} onChange={(v) => set({ volume: v })} />
        <div className="flex flex-wrap gap-2 pt-1">
          <Act
            color="var(--orange)"
            onClick={() => {
              silence();
              stopRef.current = startAlarm(sound, volume, isStorySound(sound) ? 1 : 2);
            }}
          >
            <Volume2 size={18} /> Test sound
          </Act>
          <Act solid onClick={() => setEditing(false)}>
            Done
          </Act>
        </div>
      </Panel>
    );

  return (
    <div className={cn('flex h-full flex-col', data.done && 'scr-flash')}>
      <style>{TIMER_CSS}</style>
      <div className="relative min-h-0 flex-1 [container-type:size]" onClick={ringing ? silence : undefined}>
        {idle ? (
          <div className="flex h-full items-center justify-center gap-[1cqw]">
            {digits.map(([v], i) => (
              <div key={i} className="contents">
                {i === 2 && <span className="text-label-3 font-bold" style={{ fontSize: 'min(30cqh, 18cqw)' }}>:</span>}
                <div className="flex flex-col items-center">
                  <button type="button" aria-label="Up" onClick={() => bump(i, 1)} className="text-label-2 hover:bg-fill-2 grid place-items-center rounded-full active:scale-90" style={{ width: 'min(16cqw,22cqh)', height: 'min(11cqw,16cqh)' }}>
                    <ChevronUp style={{ width: '70%', height: '70%' }} />
                  </button>
                  <span className="font-rounded leading-none font-bold tabular-nums" style={{ fontSize: 'min(40cqh, 22cqw)' }}>
                    {v}
                  </span>
                  <button type="button" aria-label="Down" onClick={() => bump(i, -1)} className="text-label-2 hover:bg-fill-2 grid place-items-center rounded-full active:scale-90" style={{ width: 'min(16cqw,22cqh)', height: 'min(11cqw,16cqh)' }}>
                    <ChevronDown style={{ width: '70%', height: '70%' }} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <TimerFace style={style} frac={frac} left={left} running={running} done={!!data.done} warn={warn} color={color} uid={uid} />
        )}
      </div>
      {!idle && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 px-3 pt-1">
          {ADJUST.map(([sec, txt]) => (
            <button
              key={sec}
              type="button"
              onClick={() => adjust(sec)}
              disabled={sec < 0 && (!!data.done || left <= 0)}
              aria-label={sec < 0 ? `Subtract ${Math.abs(sec)} seconds` : `Add ${sec} seconds`}
              className={cn(
                'h-9 min-w-12 rounded-full px-2.5 text-[14px] font-bold tabular-nums transition-[transform,opacity] active:scale-95 disabled:opacity-35',
                sec < 0 ? 'bg-[color-mix(in_srgb,var(--red)_14%,transparent)] text-[color-mix(in_srgb,var(--red)_75%,var(--label))]' : 'bg-[color-mix(in_srgb,var(--green)_16%,transparent)] text-[color-mix(in_srgb,var(--green)_70%,var(--label))]',
              )}
            >
              {txt}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2 px-3 pt-1.5 pb-3">
        {idle &&
          PRESETS.map((p) => (
            <button key={p} type="button" onClick={() => setTotal(p * 60)} className={cn('h-9 rounded-full px-3 text-[14px] font-bold', total === p * 60 ? 'bg-label text-bg' : 'bg-fill-2 hover:bg-fill')}>
              {p}′
            </button>
          ))}
        {ringing ? (
          <Act solid color="var(--red)" onClick={silence} aria-label="Stop alarm" className="px-5">
            <BellOff size={20} />
            <span className="hidden sm:inline">Stop</span>
          </Act>
        ) : (
          <Act solid color={running ? 'var(--orange)' : 'var(--green)'} onClick={toggle} disabled={!running && !data.done && left <= 0} aria-label={running ? 'Pause' : 'Start'} className="px-5">
            {running ? <Pause size={20} fill="currentColor" /> : data.done ? <Bell size={20} /> : <Play size={20} fill="currentColor" />}
            <span className="hidden sm:inline">{running ? 'Pause' : data.done ? 'OK' : 'Start'}</span>
          </Act>
        )}
        {!idle && (
          <Act color="var(--label)" onClick={reset} aria-label="Restart" title="Restart">
            <RotateCcw size={18} />
          </Act>
        )}
        <Act color="var(--purple)" onClick={cycleStyle} aria-label={`Timer style: ${styleLabel}. Next style`} title={`Style: ${styleLabel}`}>
          <Palette size={18} />
        </Act>
      </div>
    </div>
  );
}
