/* Background music for Impostor: which tune and moment each screen asks for, and the ♪ switch in the header.
   The band itself is in band.ts. It plays only on the screens that ask for it (the projector). */
import { useEffect, useState } from "react";
import { AppIcon } from '@/components/icons';
import { context, playTune, setMoment, type Moment, type Tune } from "./band";

export type { Moment, Tune };
const KEY = "impostor.music";
let on = (() => { try { return localStorage.getItem(KEY) !== "0"; } catch { return true; } })();
let hushed = false;
const users: Tune[] = [];
const subs = new Set<() => void>();

function apply() { playTune(on && !hushed ? users[users.length - 1] ?? null : null); }

export function setImpostorMusic(v: boolean) {
  on = v;
  try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* ignore */ }
  apply(); subs.forEach((f) => f());
}

/** Plays the tune while the calling screen is mounted. The first tap starts it if the browser blocked autoplay. */
export function useImpostorMusic(tune: Tune) {
  useEffect(() => {
    users.push(tune); apply(); subs.forEach((f) => f());
    const retry = () => apply();
    window.addEventListener("pointerdown", retry);
    const vis = () => { if (!users.length) return; const c = on && !hushed ? context() : null; if (c) { if (document.hidden) void c.suspend(); else void c.resume(); } };
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("pointerdown", retry);
      document.removeEventListener("visibilitychange", vis);
      users.splice(users.lastIndexOf(tune), 1); apply(); subs.forEach((f) => f());
    };
  }, [tune]);
}

/** Tells the band which moment of the game this is, and when its clock reaches zero: `end` in the time of Date.now()
    (0 without a clock). The part changes on the beat and the last ten seconds land on zero. */
export function useImpostorMoment(moment: Moment, end = 0) {
  useEffect(() => { setMoment(moment, end ? performance.now() + (end - Date.now()) : 0); }, [moment, end]);
  useEffect(() => () => setMoment("full"), []);
}

/** Keeps the tune quiet while something else has to be heard (the tutorial's narrator). */
export function useImpostorMusicHush(quiet: boolean) {
  useEffect(() => {
    if (!quiet) return;
    hushed = true; apply();
    return () => { hushed = false; apply(); };
  }, [quiet]);
}

/** ♪ on/off, shown in the header only on screens that have music. */
export function MusicToggle() {
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  if (!users.length) return null;
  return (
    <button type="button" className="btn btn-s btn-hdr" onClick={() => setImpostorMusic(!on)} aria-pressed={on} title={on ? "Music: on" : "Music: off"} style={{ opacity: on ? 1 : 0.6 }}>
      <AppIcon name={on ? "music" : "mute"} /> {on ? "ON" : "OFF"}
    </button>
  );
}
