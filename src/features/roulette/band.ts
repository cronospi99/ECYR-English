/* The band of Phrasal Verb Roulette: its own chiptune, now with a piece for every moment of the match and effects in its
   key (scripts/soundtrack/class-games/roulette.py). 180 beats per minute: a second is three beats, so the last five
   seconds are fifteen and end on the hit, and the wheel stops on beat twelve. If the files cannot be loaded the game
   plays its first soundtrack (music.ts and the beeps of the engine). */
import { Conductor, type Score } from '@/lib/soundtrack/conductor';
import { pinEasing } from '@/lib/soundtrack/spin';
import score from '@/lib/soundtrack/scores/roulette.json';

const BEAT = 60_000 / score.bpm;
/** The wheel turns for twelve beats. */
export const SPIN_MS = score.end * BEAT;
const HURRY = score.cues.hurry.beats * BEAT;
const SOUND: Record<string, string> = { pass: 'pass_', stop: '', over: '', spin: '' };

export class RouletteBand {
  readonly con = new Conductor(score as unknown as Score, '/audio/roulette/', undefined, { rest: true });
  /** The files are there: until then (or if they fail) the first soundtrack plays. */
  ok = true;
  private close: (() => void) | null = null;
  private now = '';

  open(onFail: () => void) {
    this.close = this.con.open(true);
    void this.con.load('theme').then((r) => {
      if (r.some((x) => !x)) { this.ok = false; this.con.stop(0); onFail(); return; }
      return this.con.load('board', 'think', 'hurry').then(() => this.con.load('results', 'prize'));
    });
  }
  shut() { this.close?.(); this.close = null; this.now = ''; }
  /** Sliders of the game (0 to 100; 80 and 55 are the usual ones). */
  volumes(fx: boolean, fxVol: number, music: boolean, musicVol: number) {
    this.con.setVol({ music: Math.min(1, 0.6 * Math.pow(musicVol / 55, 1.4)), fx: Math.min(1.1, 0.78 * Math.pow(fxVol / 80, 1.6)) });
    this.con.setFx(fx); this.con.setMusic(music);
  }
  /** The piece of this moment. It changes on the next bar, unless the moment itself has a time (`at`). */
  scene(cue: string, at?: number) {
    if (this.now === cue && at == null) return;
    const first = !this.now; this.now = cue;
    this.con.play(cue, { at: at ?? (first ? performance.now() : this.con.next(4)) });
  }
  /** Seconds are running: the thinking music goes on and its last five seconds climb to zero. */
  timer(left: number) {
    const t = performance.now(), end = t + left * 1000, from = Math.max(t, end - HURRY); this.now = 'hurry';
    if (from > t + 50) this.con.play('think', { at: t, barAt: from });
    this.con.play('hurry', { at: from, from: Math.max(0, (from - (end - HURRY)) / BEAT) });
    this.con.play('think', { at: end + 4 * BEAT });
  }
  hit(kind: string, grid = 0.25) { const n = SOUND[kind] ?? kind; if (n) this.con.hit(n, { grid, duck: ['jackpot', 'wrong', 'coin'].includes(kind) ? 0.5 : undefined }); }
  /** The wheel leaves now and stops on the hit; the piece to think comes out of it. */
  spin() { const at = performance.now() + 30; this.con.hit('spin', { at, duck: 0 }); this.now = 'think'; this.con.play('think', { at: at + SPIN_MS + 4 * BEAT }); return at + SPIN_MS; }
}
/** Path of the wheel, in slices: its last ten pins go by on the beat. */
export const spinEasing = (from: number, to: number) => pinEasing(from, to, SPIN_MS, BEAT);
