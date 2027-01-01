/* Plays a reel (../reel.ts): its clock, pause, slow motion, jumps and the way back to the start.
   One beat of the machine lasts half a bar of its music. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { LOCK_BEAT } from '../../../audio/lock-time';
import type { Cue, Reel } from '../reel';

const SLOW = 0.4, BACK = 0.7;
export interface Player {
  /** The time of the reel, in beats, for whoever draws every frame. */
  t: { readonly current: number };
  /** Cues already passed. */
  passed: number;
  done: boolean;
  held: boolean;
  slow: boolean;
  /** Everything runs back to the start. */
  rewinding: boolean;
  hold: (on: boolean) => void;
  setSlow: (on: boolean) => void;
  seek: (t: number) => void;
  restart: () => void;
  skip: () => void;
  rewind: (then: () => void) => void;
}

export function usePlayer(reel: Reel | null, cues: readonly Cue[], paused: boolean, onCue: (c: Cue) => void): Player {
  const t = useRef(0), from = useRef(0), then = useRef<(() => void) | null>(null), tell = useRef(onCue);
  const [passed, setPassed] = useState(0), [done, setDone] = useState(false), [held, hold] = useState(false), [slow, setSlow] = useState(false), [rewinding, setRewinding] = useState(false), [jumps, setJumps] = useState(0);
  const length = reel?.length ?? 0;
  useEffect(() => { tell.current = onCue; });

  const at = useCallback((to: number) => {
    t.current = to;
    setPassed(cues.filter((c) => c.at < to + 1e-6).length);
    setDone(to >= length);
    setJumps((n) => n + 1);
  }, [cues, length]);

  // a new reel starts by itself
  useEffect(() => { t.current = 0; setPassed(0); setDone(false); hold(false); setRewinding(false); then.current = null; }, [reel]);

  useEffect(() => {
    if (!reel || paused || (!rewinding && (held || done))) return;
    let raf = 0, last = performance.now(), n = cues.filter((c) => c.at < t.current - 1e-6).length;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (rewinding) {
        t.current = Math.max(0, t.current - (dt / BACK) * from.current);
        if (t.current > 0) { raf = requestAnimationFrame(loop); return; }
        setRewinding(false);
        const go = then.current;
        then.current = null;
        go?.();
        return;
      }
      t.current = Math.min(reel.length, t.current + (dt / LOCK_BEAT) * (slow ? SLOW : 1));
      const before = n;
      while (n < cues.length && cues[n].at <= t.current + 1e-6) tell.current(cues[n++]);
      if (n !== before) setPassed(n);
      if (t.current >= reel.length) setDone(true); else raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [reel, cues, paused, held, slow, done, rewinding, jumps]);

  return {
    t, passed, done, held, slow, rewinding, hold, setSlow,
    seek: (to) => { at(Math.max(0, Math.min(length, to))); },
    restart: () => { at(0); hold(false); },
    /** To the end at once: only how it ends is heard. */
    skip: () => { if (done) return; at(length); const end = cues[cues.length - 1]; if (end) tell.current(end); },
    rewind: (next) => { if (rewinding) return; from.current = Math.max(0.5, t.current); then.current = next; setRewinding(true); },
  };
}
