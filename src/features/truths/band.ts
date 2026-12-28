/* The band of Two Truths & a Lie: "sunny", the tune the game always had, played by whistles, ukulele, piano and tuba,
   with a version for each moment (scripts/soundtrack/class-games/truths.py). 120 beats per minute: a second is two
   beats, so the sphere turns for three bars and bursts on the hit, and the last ten seconds of the vote are five bars
   that end on zero. The projector plays the show; each phone only its own effects. */
import { Conductor, perfOf, pocketOf, type Score } from '@/lib/soundtrack/conductor';
import score from '@/lib/soundtrack/scores/two-truths.json';

const S = score as unknown as Score, DIR = '/audio/two-truths/', BEAT = 60_000 / S.bpm, HURRY = 10_000, VOL = { music: 0.55, fx: 0.75 };
const con = new Conductor(S, DIR, VOL, { share: true, rest: true }), pocket = new Conductor(pocketOf(S), DIR, VOL, { share: true, rest: true });
let on: Conductor | null = null, ok = true, music = false, n = 0, landed = 0;

/** The band is here (without its files, the first soundtrack plays: audio.ts). */
export const banded = () => ok && !!on;
export function openBand(phone: boolean, prefs: { music: boolean; sfx: boolean }, onFail: () => void) {
  const b = on = phone ? pocket : con, close = b.open(!phone);
  music = prefs.music; b.setMusic(!phone && prefs.music); b.setFx(prefs.sfx);
  void b.load(...(phone || !prefs.music ? [] : ['theme'])).then((r) => {
    if (r.some((x) => !x)) { ok = false; b.stop(0); onFail(); return; }
    if (!phone && prefs.music) void b.load('write', 'vote', 'hurry').then(() => b.load('reveal', 'talk', 'podium'));
  });
  return () => { close(); if (on === b) on = null; };
}
export const bandPrefs = (p: { music: boolean; sfx: boolean }) => { music = p.music; con.setMusic(p.music); con.setFx(p.sfx); pocket.setFx(p.sfx); };
export const unlockBand = () => on?.unlock();
/** Silence for the voice of the tutorial. */
export const hushBand = (quiet: boolean) => con.dip(quiet ? 0 : 1, 0.15);

/** The small effects, on the next sixteenth. */
export function hit(kind: string) {
  if (!on) return;
  const name = on === pocket ? ({ podium: 'win', reveal: 'cards' } as Record<string, string>)[kind] ?? kind : kind === 'piece' ? `piece${(n++ % 5) + 1}` : kind === 'join' ? `join${(n++ % 3) + 1}` : kind === 'vote' ? 'vote_in' : kind;
  if (name === 'tick' && music) return; // the last ten seconds of the music already count them
  on.hit(name, { grid: 0.25 });
}
export const show = {
  lobby: () => con.play('theme'),
  write: () => con.play('write', { at: con.next(4) }),
  /** Six seconds of sphere: the hit is the moment it bursts. */
  spin: (endsAt: number) => { const end = perfOf(endsAt); landed = end; con.hush(); con.hit('charge', { at: end - 12 * BEAT, duck: 0 }); con.play('vote', { at: end }); },
  /** The cards come out one by one and the clock starts: its last ten seconds end on zero. */
  vote: (endsAt: number) => { con.hit('cards', { at: Math.max(performance.now(), landed + BEAT) }); show.clock(endsAt); },
  clock: (endsAt: number) => {
    const end = perfOf(endsAt), now = performance.now(), from = end - HURRY;
    if (from > now + 40) { con.play('vote', { at: landed && now - landed < 1500 && landed <= now + 300 ? landed : now, barAt: from }); con.play('hurry', { at: from }); }
    else con.play('hurry', { at: now, from: (now - from) / BEAT }); // everybody voted: straight to the last beats
    landed = end;
  },
  /** With the music, the last note of the clock is already the hit of the answer. */
  reveal: () => { const now = performance.now(), onTime = music && Math.abs(now - landed) < 260; if (!onTime) { con.hit('reveal', { duck: 0 }); con.play('reveal', { at: now + 4 * BEAT }); } else con.play('reveal', { at: landed + 4 * BEAT }); },
  talk: () => { con.hit('discuss', { grid: 0.5 }); con.play('talk', { at: con.next(4) }); },
  podium: () => { const at = performance.now() + 20; con.hush(); con.hit('fanfare', { at, duck: 0 }); con.play('podium', { at: at + 8 * BEAT }); },
};
